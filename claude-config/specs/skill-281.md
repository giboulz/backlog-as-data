---
id: SKILL-281
title: Un snapshot de deploy laissé par un run tué, retiré à la main, vide un paquet du node_modules partagé par la jonction de .next/node_modules
type: ticket
status: shipped
priority: should
kind: bug
blockedBy: SKILL-280
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-12-05
---

# SKILL-281

## Symptôme

Le 2026-12-05 au matin, `/deploy` de whereismycard a échoué à l'étape `build` :
module `prettier` introuvable. La session de deploy l'a réparé par un `npm install`
dans le checkout principal, qui a rendu « changed 1 package » — un seul paquet
manquait. Moyen : le transcript
`~/.claude/projects/D--whereismycard/76bef37b-dfb2-4512-b91c-d270aef49d29.jsonl`
(commande `cd /d/whereismycard && npm install --no-audit --no-fund` à
2026-12-05T08:25, et son résultat).

Le rapport transmis à cette maturation attribuait l'échec à « une autre session
[qui] réinstallait `node_modules` ». Ce n'est **pas** ce que montre le transcript :
le seul `npm install` de la matinée dans le checkout principal est la
**réparation** elle-même ; et le `npm install` de préflight de `send.mjs` se joue
dans le worktree (`cwd` du worktree, qui porte son propre `package.json`), pas
dans le `node_modules` partagé. Le titre initial de ce ticket, écrit sur cette
hypothèse, a été corrigé par `set title=`.

## Cause racine

La même que SKILL-198 (shipped le 2026-10-25), par un autre chemin.

1. **Constaté** : `next build` crée sous `.next/node_modules/` une **jonction**
   Windows vers le paquet externe dans le `node_modules` résolu — dans le checkout
   principal : `.next/node_modules/prettier-3c69a91af3bc4731` → `Junction` →
   `D:\whereismycard\node_modules\prettier` (moyen : `Get-ChildItem
   D:\whereismycard\.next\node_modules | select Name,LinkType,Target`).
   **Hypothèse, à constater au codage** (§ Vérification) : dans un snapshot de
   `deploy.mjs` (worktree imbriqué sous `.claude/worktrees/`, sans `node_modules`
   propre), la résolution remonte au `node_modules` du checkout principal, et la
   jonction du snapshot vise ce même `prettier`. SKILL-198 a été ouvert sur le même
   mécanisme dans un snapshot (moyen : `specs/skill-198.md`, titre et § Problème).
2. **Constaté** : le deploy précédent a été **tué** en cours de `test` (arrêt de
   la tâche demandé par l'utilisateur pour relancer). Un processus tué ne joue pas
   son `finally` : le snapshot `flow-deploy-63c1c23f102d-1796388185433-4728`,
   build fait, est resté (même transcript : sortie de `git worktree list | grep
   flow-deploy`).
3. **Constaté** : `deploy.mjs` relancé **signale** les snapshots restants sans les
   retirer (étape 3, `snapshotsPresents` : « Signalés, jamais retirés — un
   balayage retirerait celui d'un run en cours »), sans dire comment les retirer
   sans danger.
4. **Constaté** : la session a alors joué `git worktree remove --force
   .claude/worktrees/flow-deploy-63c1c23f102d-1796388185433-4728` (même
   transcript, la commande précède la relance du deploy). Cette commande
   **traverse une jonction** et vide sa cible (SKILL-198, commentaire de
   `retirerSnapshot` dans `deploy.mjs`). Le deploy suivant échoue sur `prettier`.

La protection de SKILL-198 (`retirerLiens` avant `git worktree remove`) ne couvre
que le retrait que `deploy.mjs` fait **lui-même**. Un snapshot laissé par un run
tué n'a pas d'autre issue qu'un retrait à la main, que rien ne guide.

## Correction attendue

> ⚠️ C1 et C2 supersédées par SKILL-283 : sous le verrou de SKILL-280, tout reste est retiré, sans jugement de PID.

- **C1 — `deploy.mjs` retire lui-même les restes d'un run mort.** À l'étape 3,
  pour chaque worktree `flow-deploy-*` enregistré : le PID est le dernier segment
  numérique de son nom (suffixe par défaut `` `${Date.now()}-${process.pid}` ``,
  moyen : `grep -n "deps.suffix" tools/flow/deploy.mjs`). PID **mort** →
  `retirerSnapshot` (liens d'abord, SKILL-198), avec une ligne qui le dit. PID
  **vivant** ou illisible → signalé comme aujourd'hui (un run concurrent n'est
  jamais touché ; un PID réutilisé tombe du côté sûr).
- **C2 — un reste signalé l'est avec son retrait sûr.** La ligne qui signale un
  snapshot non retiré dit : « relancer `/deploy` une fois ce run terminé : il
  retire les restes d'un run mort ». Elle ne contient **aucune** commande
  `git worktree remove`. Les messages de `retirerSnapshot` qui proposent `git
  worktree remove --force` **après** le retrait des liens restent tels quels :
  c'est le retrait sûr.
- **C3 — l'interdit est écrit là où l'agent le lit.** `commands/deploy.md` :
  ⛔ ne jamais lancer `git worktree remove` sur un worktree `flow-deploy-*` sans
  avoir d'abord retiré ses liens (`.next/node_modules/*`) — la voie normale est de
  relancer `/deploy`, qui retire les restes d'un run mort (C1) ; la commande qu'un
  message de `deploy.mjs` donne après le retrait des liens est la seule autre.
- **C4 — `/worktree-clean`, même mécanisme.** Son Étape 5.0 ne retire que la
  jonction `node_modules` racine d'un worktree (moyen : `grep -n "5.0\|jonction"
  commands/worktree-clean.md`). Un worktree d'implémenteur de whereismycard qui a
  joué `next build` porte des jonctions sous `.next/node_modules/` vers le
  `node_modules` du checkout principal. L'Étape 5.0 retire aussi ces liens, sans
  suivre leur cible, avant le `git worktree remove`.

## Portée

1. `tools/flow/deploy.mjs` — C1 (étape 3 du mode snapshot : jugement du PID par
   la vivacité injectée, `pidVivant` de `verrou.mjs`) et C2 (texte de la ligne de
   signalement). Commentaire de `snapshotsPresents` mis à jour (« jamais retirés »
   devient « retirés quand leur run est mort »).
2. `commands/deploy.md` — C3, dans la section du mode snapshot (moyen : `grep -n
   "snapshot" commands/deploy.md`).
3. `commands/worktree-clean.md` — C4 (Étape 5.0), et la phrase de l'Étape 1 « S'il
   reste d'un run interrompu, `/deploy` le signale lui-même » (moyen : `grep -n
   "le signale lui-même" commands/worktree-clean.md`), qui devient « le retire
   lui-même si son run est mort, le signale sinon ».
4. `specs/skill-196.md` — bandeaux de supersession d'une ligne, nommant SKILL-281,
   en tête des deux sections qui portent la décision contraire : « Ils ne sont pas
   retirés » et, au § Hors-scope, « Balayage automatique des snapshots orphelins :
   écarté » (moyen : `grep -n "ne sont pas retirés\|Balayage automatique"
   specs/skill-196.md`).
5. Tests : `__tests__/flow-deploy-coherence.test.js` (C1, C2, et le cas existant
   D19), `__tests__/flow-deploy-wiring-coherence.test.js` (C3), et la garde de
   `commands/worktree-clean.md` (moyen : `grep -ln "worktree-clean" __tests__`)
   pour C4.

Dépend de SKILL-280 (`blockedBy`) : les trois tickets 279, 280 et 281 modifient
`deploy.mjs` (mode snapshot), `commands/deploy.md` et
`flow-deploy-coherence.test.js` ; celui-ci se code sur l'état livré par SKILL-280.

## Tests

`flow-deploy-coherence` (I/O injectées : `git`, `fs`, `pidVivant`) :
- reste `flow-deploy-<sha>-<ts>-<pid>` avec PID mort → `retirerSnapshot` appelé
  pour lui, liens retirés **avant** `git worktree remove` (ordre des appels
  constaté sur le `spawnSync` et le `fs` injectés), ligne de retrait émise ;
- reste avec PID vivant → non retiré, signalé, la ligne de signalement ne
  contient pas `git worktree remove` ;
- reste dont le nom n'a pas de PID lisible → non retiré, signalé ;
- reste avec PID mort et un lien qui résiste → non retiré ; la ligne nomme le
  lien et la commande de `retirerSnapshot` (liens d'abord) ;
- **D19 existant** (« aucun retrait », mutation « les retirer → rouge ») : reste
  vert parce que son banc injecte `pidVivant: () => true` ; son commentaire est
  amendé pour dire qu'il garde le cas « run vivant » de C1 ;
- non-régression : le retrait du snapshot du run courant (SKILL-198) est
  inchangé.
- Mutation-témoin : appeler `git worktree remove` avant `retirerLiens` pour un
  reste → le premier cas rougit.

`flow-deploy-wiring-coherence` : `commands/deploy.md` porte l'interdit de C3
(`git worktree remove`, `flow-deploy-` et le retrait des liens dans la même
phrase).

Garde de `worktree-clean` : l'Étape 5.0 nomme `.next/node_modules` ; l'Étape 1 ne
dit plus « le signale lui-même » seul.

## Vérification

- `npm test` dans le worktree de `claude-config` (après `npm install`) : vert.
- Constat de l'hypothèse de la Cause racine, point 1, à rejouer au codage et à
  citer dans le rapport : pendant un `/deploy` de whereismycard en mode snapshot,
  après l'étape `build`, `Get-ChildItem <snapshot>\.next\node_modules | select
  Name,LinkType,Target` montre une jonction dont la cible est dans
  `D:\whereismycard\node_modules`. Si la cible est ailleurs, l'implémenteur
  escalade (E1) : C1 à C4 resteraient utiles, mais la cause racine serait à
  reprendre.

## Challenge

Dosage : cas 2 (lentilles archi et sceptique), 2026-12-05. Issues pour ce
ticket :

- **22 — point 4 de la Cause racine sans moyen ; jonction du snapshot supposée** :
  révisé — moyen cité (point 4), hypothèse étiquetée et constat prescrit (point 1,
  § Vérification). Préco non contestée.
- **23 — C3 contredit les messages de `retirerSnapshot` ; « nu » non défini** :
  révisé, C2 et C3 (l'interdit vise le retrait sans retrait préalable des liens).
  Préco non contestée.
- **24 — bandeau sur une clause introuvable** : révisé, Portée 4 (les vraies
  clauses de `specs/skill-196.md`). Préco non contestée.
- **25 — `commands/worktree-clean.md` porteur oublié, même mécanisme non
  couvert** : révisé, C4 et Portée 3. Préco non contestée.
- **26 — cas D19 non nommé** : révisé, § Tests. Préco non contestée.
- **27 — ordre du lot** : révisé, `blockedBy` SKILL-280. Préco non contestée.

## Escalades (D10)

### E1 (finding 3) — sous le verrou de SKILL-280, un reste « vivant » n'est jamais un run concurrent, et la ligne de signalement n'offre aucun retrait sûr
→ Traitée par SKILL-283 (2026-12-05).

- **Finding** : n° 3 du registre de l'Étape 6.6 (cycle du 2026-12-05), type E1,
  sévérité bloquant, relecteur unique (dosage `light`).
- **Ce que la gate a trouvé** : l'étape 3 du mode snapshot tourne dans
  `jouerDansSnapshot`, donc sous la tenue du verrou de `main` que SKILL-280 fait
  prendre au deploy de bout en bout (`tools/flow/deploy.mjs`, `sousVerrou`, vers
  la ligne 650 au commit relu). Tout snapshot `flow-deploy-*` est créé sous ce
  même verrou : un reste que l'étape 3 voit **ne peut pas** appartenir à un
  deploy en cours. S'il est jugé « vivant », c'est que son PID a été réattribué à
  un processus étranger (ou que `kill(pid, 0)` a rendu une erreur autre que
  `ESRCH`). Or C1 pose « un run concurrent n'est jamais touché », et C2 impose la
  ligne « relancer `/deploy` une fois ce run terminé : il retire les restes d'un
  run mort », sans aucune commande `git worktree remove`. Ce run n'existe pas :
  chaque `/deploy` redonne le même avertissement tant que le processus étranger
  vit, et ni la sortie ni `commands/deploy.md` (C3) ne donnent de retrait sûr pour
  ce reste. Le seul geste qui reste à l'opérateur est le `git worktree remove` à la
  main que C3 interdit — le geste de l'incident du 2026-12-05.
- **Pourquoi l'implémenteur ne pouvait pas le corriger** : toute correction touche
  C1 (la prémisse « run concurrent »), C2 (le texte imposé de la ligne) ou C3
  (les voies autorisées) ; c'est une décision de *quoi*.
- **Issues possibles, non tranchées** :
  1. **La ligne donne le retrait sûr** : pour un reste signalé, le script affiche
     les commandes de retrait des liens seuls (format de `retirerSnapshot`) puis le
     `git worktree remove --force` qui suit — C2 et C3 amendés.
  2. **Le deploy retire aussi un reste au PID vivant** : sous le verrou, aucun
     reste ne peut être un run en cours ; `/deploy` le retire donc (liens d'abord)
     quel que soit son PID, et ne signale que les restes dont les liens résistent —
     C1 amendé.
  3. **Juger l'identité du PID** comme SKILL-282 le fait pour le verrou (heure de
     démarrage du processus contre l'horodatage du nom du snapshot) : un PID
     réattribué est traité comme mort — C1 précisé, dépend de SKILL-282.
- **Diagnostic de méthode** : **1** — « Grep le nom, pas seulement ses porteurs
  connus » : la spec d'un ticket `todo` du même lot (SKILL-280, `blockedBy` de ce
  ticket) changeait la tenue du verrou de `deploy.mjs` et rendait fausse, avant le
  codage, la prémisse « un run concurrent » de C1 ; elle n'a été ni nommée dans la
  clause ni prise en compte.
- **Arbitrage (2026-12-05, tranché par l'utilisateur)** : issue **2** — sous le
  verrou de `main`, aucun reste ne peut être un run en cours ; `/deploy` retire
  donc tout reste `flow-deploy-*` (liens d'abord), quel que soit son PID, et ne
  signale que les restes dont un lien résiste. Écartées : l'issue 1 laisse le
  retrait à la main ; l'issue 3 ajoute un jugement d'identité que le verrou rend
  inutile. Travail porté par un ticket traitant, SKILL-281 étant livré.
