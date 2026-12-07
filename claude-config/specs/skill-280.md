---
id: SKILL-280
title: Le deploy prend le verrou de main de bout en bout, prioritaire dans la file, et la file attend sans limite derrière un détenteur vivant
type: ticket
status: shipped
priority: must
kind: feature
blockedBy: SKILL-279
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-12-05
---

# SKILL-280

## Problème

Le 2026-12-05 au matin, deux `/deploy` de whereismycard ont été coupés à 600 s
pendant les E2E, avec des tests unitaires à 827 s puis 428 s et le processeur à
94 % : plusieurs `vitest run` d'autres conversations tournaient en même temps
(rapport de la session « Stabiliser les tests instables » ; le run réussi qui a
suivi a joué `test` en 324 s et `e2e:deploy` en 453 s — moyen : le transcript
`~/.claude/projects/D--whereismycard/76bef37b-dfb2-4512-b91c-d270aef49d29.jsonl`,
sortie de `deploy.mjs`).

Aujourd'hui `deploy.mjs` ne prend le verrou de `main` que **autour du ship** (et du
`pull --rebase` en mode live), avec une attente courte de 60 s
(`VERROU_ATTENTE_SHIP_MS`, `prendreVerrouShip` — moyen : `grep -n
"VERROU_ATTENTE_SHIP_MS\|prendreVerrouShip" tools/flow/deploy.mjs`). Ses
vérifications (lint, typecheck, build, `test`, E2E : ~16 min sur whereismycard)
tournent hors verrou, en même temps que les re-vérifications de `send.mjs` qui,
elles, tiennent le verrou.

Le verrou n'a ni file ni priorité : « l'ordre d'arrivée n'est pas garanti »
(`tools/flow/verrou.mjs`, commentaire de tête ; retente toutes les 5 s, le premier
qui crée le fichier gagne). Ses deux bornes sont calibrées sur une suite de
~240 s (`VERROU_PEREMPTION_MS`, commentaire) : un preneur attend au plus 30 min
(`VERROU_ATTENTE_MAX_MS`, puis code 12), et un verrou de plus de 60 min est jugé
orphelin **même si son détenteur est vivant** (`jugerOrphelin`, règle d'âge). Avec
SKILL-278 (une suite complète par `/send`, sous verrou) et le deploy de bout en
bout ci-dessous, une vague de tickets dépasse ces bornes : codes 12 en série, et
un deploy long dont le verrou est volé en plein push.

Ce ticket ne réduit pas, à lui seul, la charge des implémenteurs : leurs suites
tournent hors verrou. Ce gain vient de SKILL-278 (mode `verifyCible`). Ici, le
deploy cesse de tourner **en même temps** que les re-vérifications de `/send`, et
la file cesse d'échouer par impatience.

## Décision

- **D1 — le deploy tient le verrou de bout en bout.** `deploy.mjs` prend
  `<git-common-dir>/flow-send.lock` (branche `'/deploy'`) avant tout relevé ou
  vérification — mode live : avant l'étape 3 ; mode snapshot : **avant de relever
  `X`** (étape 2), pour qu'une attente ne fasse jamais pousser un `X` périmé — et
  le relâche dans un `finally` après push, ship, `pull` et retrait du snapshot.
  Le ship se joue dans cette tenue : `prendreVerrouShip`, son attente de 60 s et
  le libellé `'/deploy ship'` disparaissent.
- **D2 — priorité par réservation.** Un deploy qui trouve le verrou tenu écrit une
  **réservation** `<git-common-dir>/flow-send.lock.deploy` (`{ pid, ts }`, création
  exclusive) puis attend. Tant qu'une réservation **vivante** existe, aucun autre
  preneur (`send.mjs`, `verrou-cli.mjs`, `backlog-transition.mjs`) ne prend un
  verrou libre. Le deploy retire sa réservation dès qu'il tient le verrou, et dans
  son `finally`. Réservation orpheline (PID mort) → jugée et retirée comme un
  verrou orphelin, avec la même relecture avant retrait. Un second deploy qui
  trouve la réservation prise (`EEXIST`) retente de réserver à chaque tour : il
  passe devant les preneurs ordinaires dès que le premier a pris le verrou.
- **D3 — la file attend sans limite derrière un détenteur vivant** (arbitrage du
  challenge, item 1, tranché par l'utilisateur, option A).
  - ⚠️ **Amendée par [[SKILL-282]]** : un PID vivant mais réattribué (processus démarré après le `ts`) est orphelin.
  - Un verrou au contenu lisible, **sans bail**, dont le PID est vivant, n'est
    **jamais** orphelin, quel que soit son âge : la règle d'âge de
    `jugerOrphelin` ne s'applique plus qu'aux contenus illisibles (âge sur
    `mtime`). Un verrou **à bail** (`verrou-cli.mjs`) garde sa règle :
    orphelin à `min(bail, VERROU_PEREMPTION_MS)`.
  - Un preneur attend **sans borne** tant que le détenteur courant (verrou ou
    réservation) est vivant ; `attenteMaxMs` ne borne plus que l'attente derrière
    un contenu illisible. Le code 12 de `send.mjs` ne sort donc plus que dans ce
    cas.
  - Pour qu'un détenteur figé ne bloque pas en silence, la ligne d'attente est
    réémise toutes les 10 min (« toujours en attente depuis <n> min, détenteur
    <PID, branche> vivant ») : l'utilisateur sait quel processus arrêter.
- **D4 — l'attente du deploy** suit D3 (sans borne derrière un détenteur vivant).
  Nouveau code de sortie **12 « verrou non obtenu »** pour le seul cas borné
  (contenu illisible au-delà de `attenteMaxMs`) : rien n'est vérifié ni poussé,
  réservation retirée.
- **D5 — un seul prédicat « ce détenteur est un deploy ».** Une fonction
  exportée de `verrou.mjs` (`estDeploy(detenteur)`), seule à lire le libellé
  `'/deploy'` ; aucun preneur ne compare la chaîne lui-même.

## Portée

1. `tools/flow/verrou.mjs` — D2 (réservation : prise, respect, orphelins), D3
   (`jugerOrphelin` sans règle d'âge pour un détenteur lisible vivant sans bail ;
   attente sans borne derrière un vivant ; ligne réémise toutes les 10 min), D5.
   Le nom du fichier de réservation est résolu **ici**, à côté de `fichierVerrou`
   (une seule résolution du protocole ; `__tests__/flow-verrou-coherence.test.js`
   garde qu'aucun preneur ne la recopie). Commentaire de tête et commentaires de
   `VERROU_ATTENTE_MAX_MS` / `VERROU_PEREMPTION_MS` réécrits selon D3.
2. `tools/flow/deploy.mjs` — D1 dans les deux modes, D4 (code 12 dans
   `EXIT_CODES`, liste fermée), suppression de `prendreVerrouShip` et de
   `VERROU_ATTENTE_SHIP_MS`. Commentaire de tête (« 4 et 5 sous UNE tenue du
   verrou », mode snapshot « sous le verrou de `main` ») mis à jour.
3. `tools/flow/send.mjs` — le message du code 12 (« verrou non obtenu après
   30 min ») dit désormais le seul cas où il sort (détenteur illisible) ;
   `EXIT_CODES` inchangé.
4. `commands/deploy.md` — Étape 0.2 : le code 12 et sa conduite (stopper,
   relayer, rien n'a été poussé) ; le deploy tient le verrou pendant toute la
   séquence.
5. `commands/send.md` — l'attente du verrou est sans borne tant que le détenteur
   est vivant ; la ligne réémise dit lequel arrêter s'il est figé.
6. `commands/sdd-run-lot.md` — la procédure de commit de maturation (prise des
   verrous `verrou-cli` à bail de 10 min, « une nouvelle attente dans cette
   reprise → anomalie ») : une phrase qui dit qu'un deploy en cours fait attendre
   la reprise, donc arrête la passe en anomalie sans commit ; la règle elle-même
   est inchangée.
7. `specs/skill-230.md` et `specs/skill-203.md` — bandeaux de supersession d'une
   ligne en tête des sections qui bornent le ship à 60 s (230) et qui posent
   l'orphelin par l'âge d'un détenteur vivant (203).
8. Tests (§ Tests) : `flow-verrou-coherence`, `flow-verrou-cli-coherence`,
   `flow-deploy-coherence`, `flow-deploy-wiring-coherence`,
   `flow-send-coherence` (code 12), et le test de `backlog-transition.mjs` (moyen :
   `grep -ln "backlog-transition" __tests__`).

Porteurs du nom à reprendre ou laisser vrais (moyen : `grep -rn
"VERROU_ATTENTE_SHIP_MS\|prendreVerrouShip\|/deploy ship\|VERROU_ATTENTE_MAX_MS\|VERROU_PEREMPTION_MS\|30 min" tools commands __tests__`).

Dépend de SKILL-279 (`blockedBy`) : les deux modifient `deploy.mjs` (son appel à
`runSteps`) ; ce ticket se code sur l'état livré par SKILL-279.

## Hors-scope

- **Le `/deploy` sans `flow.json`** (Étapes 0.4 et suivantes de
  `commands/deploy.md`, en bash) : ne prend aucun verrou aujourd'hui, inchangé.
- **Une file ordonnée entre `/send`** : l'ordre d'arrivée reste non garanti entre
  preneurs ordinaires ; seule la priorité du deploy est ajoutée.
- **La durée du deploy lui-même** (E2E coupés à 600 s, build de production) :
  côté projet (INFRA-122 de whereismycard).
- **Coûts acceptés** :
  - un processus figé qui tient le verrou bloque toute la file jusqu'à ce que
    l'utilisateur l'arrête (D3 : la ligne réémise le nomme) ;
  - pendant un deploy (~16 min), les `/send`, les commits `start`/`unstart` de
    `/sdd-run-ticket` et les commits de maturation attendent ;
  - une maturation multi-dépôts de `/sdd-run-lot` qui croise un deploy s'arrête
    en anomalie, sans commit (Portée 6) : arrêt sûr, à relancer.

## Tests

`flow-verrou-coherence` (horloge, `sleep`, `pidVivant` et `fs` injectés) :
- `jugerOrphelin` : détenteur lisible, sans bail, PID vivant, âge 3 h → **non**
  orphelin ; PID mort → orphelin ; bail échu → orphelin ; contenu illisible,
  `mtime` > péremption → orphelin ;
- preneur ordinaire derrière un détenteur vivant pendant 2 h → toujours en
  attente, pas de `{ ok: false }` ; ligne réémise à 10, 20, 30… min ; prend à la
  libération ;
- preneur derrière un contenu illisible au-delà de `attenteMaxMs` → `{ ok: false }` ;
- preneur ordinaire, verrou libre, réservation vivante → ne prend pas ;
  réservation retirée → prend au tour suivant ; réservation orpheline (PID mort)
  → retirée avec une ligne `[flow]`, le preneur prend ;
- preneur deploy, verrou tenu → crée la réservation, prend à la libération, la
  retire ;
- deux deploys : le second retente la réservation, la prend quand le premier
  tient le verrou, passe devant un `/send` en attente ;
- `estDeploy` : `'/deploy'` → vrai ; `'/send'`, branche quelconque, détenteur
  illisible → faux ; aucun fichier de `tools/flow/` autre que `verrou.mjs` ne
  contient la chaîne `'/deploy'` en comparaison.
- Mutation-témoin : rétablir la règle d'âge pour un détenteur vivant → le cas
  « âge 3 h » rougit.

`flow-verrou-cli-coherence` et le test de `backlog-transition.mjs` : chacun, avec
une réservation vivante et un verrou libre → ne prend pas.

`flow-deploy-coherence` (I/O injectées) :
- mode live : verrou pris avant la première étape, relâché après le `pull`, une
  seule prise dans le run ; étape rouge (code 3) et exception → relâché ;
- mode snapshot : verrou pris **avant** le relevé de `X`, relâché après ship et
  retrait du snapshot, sur chaque sortie (3, 4, 7, 9, exception) ;
- détenteur illisible au-delà de l'attente → code 12, aucune étape jouée,
  réservation retirée ;
- ship joué dans la tenue (aucune seconde prise, plus de ligne « ship non posé —
  verrou de main non obtenu »).

`flow-deploy-wiring-coherence` : `commands/deploy.md` nomme le code 12 ;
`EXIT_CODES` de `deploy.mjs` et la prose concordent.

`flow-send-coherence` : le message du code 12 nomme le cas « détenteur
illisible ».

## Vérification

- `npm test` dans le worktree de `claude-config` (après `npm install`) : vert.
- Après livraison, constat sur whereismycard au premier `/deploy` lancé pendant
  un `/send` : la ligne d'attente du `/send` nomme `'/deploy'` comme détenteur, et
  le `/send` reprend après le deploy sans code 12.

## Challenge

Dosage : cas 2 (lentilles archi et sceptique), 2026-12-05. Issues pour ce
ticket :

- **1 — file d'attente : abandon à 30 min, vol par l'âge à 60 min** (« à
  trancher ») : **tranchée par l'utilisateur**, option A — révisé, D3, D4,
  Hors-scope « coûts acceptés ». Remplace l'ancien D3 (attente non décomptée
  pendant un deploy seulement), qui ne couvrait ni les vagues de `/send` ni la
  péremption d'un deploy long.
- **17 — `X` relevé avant l'attente du verrou (snapshot)** : révisé, D1. Préco
  non contestée.
- **18 — prédicat « détenteur = deploy » dispersé, libellé `'/deploy ship'`** :
  révisé, D5. Préco non contestée.
- **19 — respect de la réservation non gardé pour deux preneurs sur trois ; deux
  deploys rapprochés** : révisé, D2 et § Tests. Préco non contestée.
- **20 — la charge des implémenteurs n'est pas sous verrou** : révisé, § Problème
  (le gain de charge vient de SKILL-278). Préco non contestée.
- **21 — garantie « aucun échec » fausse pour la maturation de `/sdd-run-lot`** :
  révisé, Portée 6 et Hors-scope. Préco non contestée.

## Escalades (D10)

### E1 (finding 5) — un PID réattribué rend « vivant » un verrou abandonné, et la file attend sans fin
→ Traitée par SKILL-282 (2026-12-05).

- **Finding** : n° 5 du registre de l'Étape 6.6 (cycle du 2026-12-05), type E1,
  sévérité bloquant, remonté par le relecteur B.
- **Ce que la gate a trouvé** : D3 dit qu'« un verrou au contenu lisible, **sans
  bail**, dont le PID est vivant, n'est **jamais** orphelin, quel que soit son
  âge » (§ Décision, D3), et `jugerOrphelin` l'applique (`tools/flow/verrou.mjs`,
  jugement d'un détenteur lisible sans bail). La vivacité ne se juge que sur le
  PID. Un preneur tué sans passer par son `finally` (session fermée, tâche
  d'arrière-plan tuée — un `/deploy` tient désormais le verrou ~16 min, contre
  ~1 min avant) laisse `{"pid":N,…}` ; une réservation de même. Une fois N
  réattribué par Windows à un autre processus, plus rien ne juge le fichier
  orphelin : la règle d'âge de 60 min, seul filet jusqu'ici, ne vaut plus pour un
  contenu lisible. La file attend alors sans borne derrière un détenteur qui
  n'existe plus.
- **Ce qui a été corrigé sans toucher la spec** (commit `fix(SKILL-280)` du
  correcteur) : la ligne de rappel ne pousse plus à arrêter le PID à l'aveugle —
  elle fait vérifier qu'il s'agit bien d'un `/send` ou d'un `/deploy`, et dit de
  retirer le fichier nommé si le PID a été réattribué. Le blocage reste à lever à
  la main.
- **Pourquoi l'implémenteur ne pouvait pas le corriger** : détecter seul un PID
  recyclé suppose de rétablir une règle d'âge pour un détenteur vivant, ou
  d'ajouter un critère d'identité du processus — deux changements de D3, que
  l'utilisateur a tranché (option A) et que le correcteur n'a pas autorité pour
  réécrire.
- **Issues possibles, non tranchées** :
  1. **Statu quo** (D3 tel quel, rappel corrigé) : rien n'échoue par impatience ;
     un PID recyclé bloque la file jusqu'à ce que l'utilisateur retire le fichier,
     guidé par la ligne de rappel.
  2. **Plafond d'âge long pour un détenteur vivant** (par exemple 3 h, bien
     au-delà d'un deploy ou d'une vague de `/send`) : le blocage se lève seul,
     au prix d'un vol possible d'un détenteur réellement vivant mais très long.
  3. **Contrôle d'identité du processus** : le détenteur n'est vivant que si le
     PID existe **et** que l'heure de démarrage du processus précède le `ts` du
     verrou (un PID recyclé a démarré après). Ferme le trou sans plafond d'âge ;
     coût : lire l'heure de démarrage d'un processus sous Windows (aucune API Node
     native), injectable et testable, mais à constater sur la machine.
- **Diagnostic de méthode** : **3** — « Énumérer les branches et les régimes du
  mécanisme touché » : D3 a énuméré vivant / mort / bail / illisible, sans le
  régime « PID vivant mais réattribué », que le jugement par PID seul confond avec
  « vivant ».
- **Arbitrage (2026-12-05, tranché par l'utilisateur)** : issue **3**, le contrôle
  d'identité du processus — un détenteur n'est vivant que si son PID existe et que
  son processus a démarré avant le `ts` du verrou ; heure de démarrage illisible →
  retour au régime de D3 (attente, ligne de rappel). Écartées : l'issue 1 laisse la
  file bloquée jusqu'à une intervention manuelle ; l'issue 2 revient sur « ne jamais
  voler un détenteur vivant ». Travail porté par un ticket traitant, SKILL-280 étant
  livré.
