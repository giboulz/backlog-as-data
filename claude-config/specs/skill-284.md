---
id: SKILL-284
title: Verrou de main : une marge de tolérance avant de juger un PID réattribué, contre les corrections d'horloge
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-12-05
---

# SKILL-284

Ticket traitant de l'escalade **E1 (finding 1)** de [SKILL-282](skill-282.md)
(§ Escalades (D10)), arbitrée le 2026-12-05 par l'utilisateur : issue 1, une
marge nommée. Chaîne : SKILL-280 (attente sans borne derrière un vivant) →
SKILL-282 (identité par l'heure de démarrage) → ce ticket. § Inventaire en fin
de corps.

## Symptôme

`jugerOrphelin` (`tools/flow/verrou.mjs`) juge `pid-reattribue` un détenteur
lisible, sans bail, au PID vivant, dès que l'heure de démarrage de son processus
est **strictement** postérieure au `ts` du verrou (`depart > detenteur.ts` —
moyen : `grep -n "depart > detenteur.ts" tools/flow/verrou.mjs`). Les deux heures
sont des heures murales lues à des moments différents : toute correction
d'horloge qui les décale l'une par rapport à l'autre fait passer le **vrai**
détenteur pour un PID réattribué. Son verrou est retiré en pleine section
critique, et deux écrivains se retrouvent sur `main`.

Deux sources de correction, **hypothèses non constatées sur cette machine**,
reprises de l'escalade E1 de SKILL-282 (elle-même « déduite du code, non
reproduite ») : sous Windows, un recul de l'horloge entre le démarrage du
détenteur et sa prise du verrou (`CreationDate` est figée, constaté à la
maturation de SKILL-282 ; la cause du recul — sortie de veille, synchronisation
W32Time — est supposée) ; hors Windows, `ps -o lstart=` recalculé à chaque appel
sur l'horloge courante (lu dans le fonctionnement de procps par les relecteurs,
non rejoué). Un saut d'horloge ne se provoque pas sur la machine de l'utilisateur
sans droits d'administration.

## Cause racine

C1 de SKILL-282 sépare « démarré avant » et « démarré après » par une frontière
**exacte**, alors que les deux heures comparées n'ont pas de référence commune
stable. Un PID réattribué démarre après la **mort** du détenteur ; tant que cette
mort survient plus de quelques secondes après la prise du verrou, une frontière
exacte n'est pas nécessaire pour le reconnaître — et c'est elle qui expose le
détenteur légitime. (Le cas où la mort survient dans ces quelques secondes est
traité au § Inventaire, chemin 9.)

## Correction attendue

- **C1 — la marge.** Une constante exportée de `tools/flow/verrou.mjs`,
  `VERROU_IDENTITE_MARGE_MS = 5_000` (5 s). Le jugement devient : orphelin
  (`pid-reattribue`) seulement si `depart > ts + VERROU_IDENTITE_MARGE_MS` ;
  démarrage dans la marge (bornes incluses), antérieur, ou inconnu → vivant
  (repli D3 de SKILL-280, inchangé).
- **C2 — rien d'autre ne change** : le cache de 60 s (`VERROU_IDENTITE_MS`), la
  lecture de l'heure (`heureDemarrage`), le régime des détenteurs à bail et des
  contenus illisibles restent ceux de SKILL-282 et SKILL-280.
- **C3 — les limites sont écrites** dans le commentaire de la constante : (a) une
  correction d'horloge **plus grande** que la marge peut encore faire juger un
  vivant réattribué — hors Windows (pas en avant), comme sous Windows (recul à la
  prise du verrou) ; (b) un détenteur mort dans les 5 s qui suivent sa prise, dont
  le PID est réattribué dans la même fenêtre, est jugé vivant : la file attend, et
  la ligne de rappel guide le retrait manuel (risque accepté par l'utilisateur le
  2026-12-05, § Challenge, item 1).

## Portée

1. `tools/flow/verrou.mjs` — C1 (constante, comparaison) ; C3 (commentaire de la
   constante) ; le paragraphe du commentaire de tête qui décrit `pid-reattribue` ;
   la JSDoc de `jugerOrphelin` qui énonce la règle stricte (« postérieure au `ts`
   … → orphelin », « antérieure ou égale … → non orphelin » — moyen : `grep -n
   "postérieure\|antérieure ou égale" tools/flow/verrou.mjs`).
2. `commands/send.md` — la phrase SKILL-282 sur la reconnaissance automatique
   d'un PID réattribué dit « démarré plus de cinq secondes après la prise du
   verrou » — en lettres : la garde P1 de SKILL-75 interdit une durée chiffrée
   dans ce fichier (amendé le 2026-12-05, escalade E1 ci-dessous).
   Moyen : `grep -n "réattribué" commands/send.md`.
3. `specs/skill-282.md` — bandeau d'amendement d'une ligne en tête de
   § Correction attendue : « C1 amendée par SKILL-284 : orphelin seulement au-delà
   d'une marge de 5 s. »
4. Tests : `__tests__/flow-verrou-coherence.test.js` — les **deux** `describe`
   de SKILL-282 qui jugent une identité : « C1 » (le cas qui injecte un démarrage
   à `T0 + 500` et attend l'orphelin) et « C1/C3 : prendreVerrou devant un PID
   réattribué » (les cas qui injectent `T0 + 5_000` — verrou et réservation
   « retirés puis pris sans attendre » — et le cas de re-vérification après
   `VERROU_IDENTITE_MS`, qui bascule sur `T0 + 1`). Moyen : `grep -n "T0 + 500\|T0
   + 5_000\|T0 + 1\b" __tests__/flow-verrou-coherence.test.js`. Chacun garde son
   intention en déplaçant le démarrage injecté au-delà de la marge, ou devient un
   cas « dans la marge → vivant ».
5. Un test de cohérence (dans `flow-verrou-coherence` ou le test de `send.md` qui
   existe déjà, au choix de l'implémenteur) lie la durée écrite dans
   `commands/send.md` à `VERROU_IDENTITE_MARGE_MS`.

## Hors-scope

- **Une source d'heure stable hors Windows** (`/proc/<pid>/stat` et l'heure de
  boot relevée une fois) : issue 2 de l'escalade, écartée par l'arbitrage. On ne
  touche pas à `heureDemarrage`.
- **Le cache d'identité** (60 s) : inchangé.
- **Le retrait manuel** d'un verrou au PID réattribué quand l'heure de démarrage
  est illisible, ou dans la marge (C3 b) : reste manuel, guidé par la ligne de
  rappel.

## Tests

`flow-verrou-coherence` (`heureDemarrage` injectée) :
- démarrage = `ts` + 500 ms → **vivant** (dans la marge) : c'est le cas existant
  qui affirmait l'orphelin sous SKILL-282, amendé, son nom nomme SKILL-284 ;
- démarrage = `ts` + `VERROU_IDENTITE_MARGE_MS` → vivant (borne incluse) ;
- démarrage = `ts` + `VERROU_IDENTITE_MARGE_MS` + 1 → orphelin, motif
  `pid-reattribue` ;
- `prendreVerrou` : les cas « réattribué → retiré puis pris » (verrou et
  réservation) et « re-vérification après `VERROU_IDENTITE_MS` » restent verts
  avec un démarrage injecté au-delà de la marge ;
- démarrage < `ts`, démarrage `null`, PID mort, détenteur à bail : inchangés
  (non-régression des cas SKILL-282) ;
- `VERROU_IDENTITE_MARGE_MS` vaut 5 000 ; la durée écrite dans `commands/send.md`
  lui correspond (Portée 5).
- Mutation-témoin : retirer la marge (`depart > ts`) → les deux cas « dans la
  marge » (`ts` + 500 ms et `ts` + `VERROU_IDENTITE_MARGE_MS`) rougissent.

## Vérification

- `npm test` dans le worktree de `claude-config` (après `npm install`) : vert.
- Moyen de constat, à rejouer au codage et à citer : la ligne de comparaison
  avant et après (`grep -n "VERROU_IDENTITE_MARGE_MS\|depart >"
  tools/flow/verrou.mjs`).

## Inventaire

- **Mécanisme en cause** : le jugement « ce détenteur du verrou de `main` est-il
  encore là ? » (`jugerOrphelin`, `tools/flow/verrou.mjs`), sur lequel la chaîne
  SKILL-280 → SKILL-282 → SKILL-284 revient.
- **Ses chemins**, un par un :
  1. contenu illisible → jugé sur son âge (`mtime`) et borné par `attenteMaxMs` ;
  2. détenteur à bail (`verrou-cli.mjs`) → jugé sur son bail ;
  3. détenteur lisible sans bail, PID mort → orphelin ;
  4. détenteur lisible sans bail, PID vivant, processus d'origine → vivant,
     attente sans borne avec rappel (SKILL-280) ;
  5. détenteur lisible sans bail, PID vivant mais réattribué au-delà de la marge,
     heure de démarrage lisible → orphelin `pid-reattribue` (SKILL-282, SKILL-284) ;
  6. même cas, heure de démarrage illisible → vivant, rappel qui guide le retrait
     manuel ;
  7. détenteur vivant d'origine, correction d'horloge **≤ 5 s** → vivant (ce
     ticket) ;
  8. détenteur vivant d'origine, correction d'horloge **> 5 s** → jugé réattribué
     à tort (Windows comme hors Windows) ;
  9. détenteur mort dans les 5 s qui suivent sa prise, PID réattribué dans la
     même fenêtre → jugé vivant, attente avec rappel ;
  10. réservation `/deploy` → mêmes jugements que 3 à 9 (SKILL-280, SKILL-282).
- **Fermés à ce jour** : 1, 2, 3, 4, 5, 7, 10 ; 6 par une intervention guidée.
- **Ouverts, nommés et acceptés** : 8 (limite de la marge, C3 a) ; 9 (risque
  accepté par l'utilisateur, C3 b), qui se ramène à une intervention guidée comme
  le chemin 6.

## Challenge

Dosage : cas 1 (archi + sceptique combinées), plancher de profondeur (chaîne
SKILL-280 → SKILL-282 → SKILL-284), 2026-12-05. Issues :

- **1 — la marge rouvre la réattribution dans les 5 s** (« à regarder ») :
  **tranchée par l'utilisateur** — risque accepté et écrit (C3 b, Inventaire
  chemin 9).
- **2 — `describe` C1/C3 de `prendreVerrou` hors Portée** : révisé, Portée 4.
  Préco non contestée.
- **3 — « et lui seul » faux sous la mutation-témoin** : révisé, § Tests. Préco
  non contestée.
- **4 — test amendé mal désigné (`+1 s` au lieu de `+500 ms`)** : révisé,
  § Tests et Portée 4. Préco non contestée.
- **5 — limite Windows au-delà de 5 s non nommée** : révisé, C3 a et Inventaire
  chemin 8. Préco non contestée.
- **6 — comportements d'horloge énoncés sans moyen** : révisé, § Symptôme
  (étiquetés hypothèses, source citée). Préco non contestée.
- **7 — § Hors-scope absent** : révisé, section ajoutée. Préco non contestée.
- **8 — JSDoc de `jugerOrphelin` hors Portée** : révisé, Portée 1. Préco non
  contestée.
- **9 — durée de `send.md` non liée à la constante** : révisé, Portée 5 et
  § Tests. Préco non contestée.
- **10 — triplet absent** : défendue — posé à la clôture de la maturation, comme
  pour tout ticket `maturing`.

## Escalades (D10)

### E1 (déclaration première passe) — la Portée 2 prescrit « 5 s » dans `send.md`, que la garde P1 de SKILL-75 interdit
→ Traitée sur place (2026-12-05).

- **La contradiction** : § Portée 2 (ligne 79-80) prescrit que `commands/send.md`
  dise « démarré plus de 5 s après la prise du verrou ». La garde P1 de SKILL-75,
  `__tests__/commands-shape-coherence.test.js:4830`
  (`DUREE_CHIFFREE_RE = /\b\d+(?:[.,]\d+)?\s*(?:s\b|secondes?\b)/i`), test vert
  existant, interdit toute durée chiffrée dans `commands/send.md` : le libellé
  prescrit la fait rougir.
- **Le choix de l'implémenteur** : la durée écrite en lettres,
  « démarré plus de cinq secondes après la prise du verrou »
  (`commands/send.md:215`). Le plus conservatif : P1 reste intacte, l'information
  est la même, et le test de cohérence de la Portée 5
  (`__tests__/flow-verrou-coherence.test.js`) lit le mot, le convertit, et
  vérifie qu'il vaut `VERROU_IDENTITE_MARGE_MS / 1000`.
- **Issues possibles, non tranchées** : (a) ratifier « cinq secondes » et amender
  la Portée 2 sur place ; (b) écrire « 5 s » et assouplir P1 (amender SKILL-75,
  ou une exception pour cette phrase) — un ticket à part.
- **Diagnostic de méthode** : contrôle **2**, le même que l'entrée suivante (même
  cause).
- **Arbitrage (2026-12-05, tranché par l'utilisateur)** : issue (a) — « cinq
  secondes » est ratifié, et la Portée 2 est amendée sur place. Écartée : (b),
  un cycle pour assouplir une garde dont la règle reste juste, sans gain
  d'information.

### E1 (finding 2) — la spec affirme un libellé de `send.md` que le dépôt ne porte pas
→ Traitée sur place (2026-12-05).

- **Finding** : n° 2 du registre de l'Étape 6.6 (cycle du 2026-12-05), type E1,
  sévérité mineur, relecteur A. Même objet que l'entrée de première passe
  ci-dessus, vu depuis la spec.
- **Ce que la gate a trouvé** : `specs/skill-284.md:79-81` (Portée 2) prescrit
  « démarré plus de 5 s après la prise du verrou » ; `commands/send.md:215` écrit
  « démarré plus de cinq secondes après la prise du verrou ». L'écart n'est
  justifié que dans le message du commit 747173b : la spec affirme un état du
  dépôt qui est faux. Moyen : `grep -n "cinq secondes" commands/send.md`.
- **Pourquoi l'implémenteur ne pouvait pas le corriger** : la correction demandée
  est d'amender la spec, qui lui est interdite ; l'autre issue (écrire « 5 s »)
  fait rougir P1, un test vert existant (E3). Les deux sont des décisions de
  *quoi*.
- **Issues possibles, non tranchées** : celles de l'entrée ci-dessus.
- **Diagnostic de méthode** : contrôle **2** (« Dérouler l'effet de bord du geste
  prescrit ») — la Portée 2 prescrit d'écrire une durée chiffrée dans
  `commands/send.md` sans dérouler ce que ce geste rencontre dans le dépôt : la
  garde P1 de SKILL-75, qui l'interdit.
- **Arbitrage (2026-12-05, tranché par l'utilisateur)** : celui de l'entrée
  ci-dessus — issue (a), Portée 2 amendée sur place.
