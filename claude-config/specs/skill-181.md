---
id: SKILL-181
title: Correcteur de l'Étape 6.5 : suite complète rejouée sur le SHA livré avant intégration
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-10-18
---

# SKILL-181

## Problème

Après un finding de la gate, le correcteur neuf de l'Étape 6.5 de
`/sdd-run-ticket` ne rejoue qu'une partie de la suite (le fichier touché, un
dossier, plus le typecheck), et l'orchestrateur intègre sur `main` sans que la suite
complète ait tourné sur le SHA livré : aucune étape de `/sdd-run-ticket` ni de
`/send` ne l'exige, et les garde-fous de cohérence de `/send` ne sont pas la suite.
De plus, `/send` rebase la branche sur `main` : quand `main` a avancé (cas nominal
sur un checkout partagé), le SHA intégré n'est plus celui qui a été testé.

Constaté par `/reflect` le 2026-10-18 — whereismycard : DECK-PAGE-44 (2026-09-30),
PILOTAGE-09 et DECK-VIEW-48 (2026-10-11), PUBLIC-18 (2026-10-17, rattrapé à la main
par l'orchestrateur), TRACKING-15 (2026-10-18). Dans les mêmes lots, d'autres
correcteurs (PILOTAGE-10, DECK-VIEW-49) ont relancé la suite complète : c'est
faisable, juste pas exigé.

## Décision

> ⚠️ **Supersédé par SKILL-278** — En mode `verifyCible` (SKILL-278), supersédée : D1 et D2 — le correcteur joue la vérification ciblée de son mode d'emploi (étape 4) et l'atteste par une ligne `Vérification ciblée :` ; la seule suite complète du ticket est la re-vérification de `send.mjs`, sous verrou.

- **D1 — Le correcteur rejoue la suite complète.** Le bloc commun
  `COMMUN:tri-findings` des deux modes d'emploi (point 2, « Puis relance tests +
  typecheck — ils doivent être verts ») devient : relancer **toutes** les
  commandes de vérification de « Discipline SDD » étape 4 (typiquement `npm test`
  **et** `npm run typecheck`, cf. le `CLAUDE.md` du projet), **après son dernier
  commit ou amend** — jamais un sous-ensemble, quelle que soit la taille de la
  correction. Le bloc d'appel `APPEL:impl-fix` de `sdd-run-ticket.md` (« relance
  tests + typecheck ») dit la même chose : « relance la suite complète ».
- **D2 — Il l'atteste.** Sous sa table de dispositions, le correcteur rend une
  ligne `Suite complète : <commande(s)> → <compte vert> sur <sha>`, où `<sha>` est
  le HEAD **au moment du run** — qui doit être celui qu'il laisse.
- **D3 — Le constat de l'orchestrateur, avant le rebase.** Après l'Étape 6.6.5
  (les escalades sont écrites, donc le HEAD ne bougera plus avant l'intégration)
  et avant l'Étape 6.7, s'il y a eu un correcteur :
  - ligne D2 présente, **toutes** les commandes de vérification (une seule des
    deux = partielle), `<sha>` égal au HEAD du worktree → suite ;
  - absente, partielle, ou `<sha>` différent du HEAD (un commit d'escalade
    6.6.5 compris) → l'orchestrateur **joue lui-même** les commandes de
    vérification du projet dans le worktree de l'implémenteur
    (`cd "<chemin_worktree>" && npm test`, puis le typecheck — ou ce que nomme le
    `CLAUDE.md` du projet), chacune dans son propre appel shell ;
  - rouge → **anomalie**, arrêt avant l'Étape 6.7 : le ticket reste `wip`, les
    escalades déjà écrites en 6.6.5 restent, le récap nomme la commande et les
    tests rouges.
  Sans correcteur (gate sans finding à corriger), le SHA de l'implémenteur a été
  vérifié par lui (étape 4) ; s'il a bougé depuis (commit 6.6.5), la même règle
  s'applique : `<sha>` vérifié ≠ HEAD → l'orchestrateur rejoue.
- **D4 — Le constat après le rebase (choix de l'utilisateur, 2026-10-18).**
  Pendant l'Étape 6.7, l'orchestrateur relève le SHA de la branche **avant** et
  **après** le `git rebase main` de `/send` (Étape 3). S'ils diffèrent (`main` a
  avancé), il rejoue les commandes de vérification complètes sur le SHA rebasé,
  **après** l'Étape 3.5 et **avant** le fast-forward de l'Étape 4 ; rouge →
  anomalie, pas de fast-forward, ticket `wip`. S'ils sont égaux, le constat de D3
  couvre le SHA livré. Quand le fast-forward de l'Étape 4 reboucle sur un nouveau
  rebase (`main` a encore avancé), le constat se rejoue sur le nouveau SHA.
- **D5 — `/send` reste inchangé.** Sa règle « jamais de tests autres que les
  garde-fous structurels » (`commands/send.md`, § Règles strictes) tient : D3 et
  D4 sont des gestes de `/sdd-run-ticket`, joués par l'orchestrateur entre les
  commandes de `/send` qu'il exécute lui-même à l'Étape 6.7, pas des étapes de
  `/send`.

## Portée

- `prompts/impl-same.md` et `prompts/impl-cross.md` — bloc
  `COMMUN:tri-findings`, point 2 (D1) et la ligne d'attestation sous la table de
  dispositions (D2) ; texte identique dans les deux fichiers.
- `commands/sdd-run-ticket.md` :
  - bloc `APPEL:impl-fix` (Étape 6.5) — « relance la suite complète » (D1), sans
    changer la liste fermée de ses jetons (`impl-templates-coherence.test.js`) ;
  - constat D3, placé entre la fin de l'Étape 6.6.5 et le début de l'Étape 6.7 ;
  - constat D4, dans l'Étape 6.7.
- `tools/sdd/points-d-arret.json` — les deux arrêts « rouge » (D3, D4) classés
  `anomalie`, comme `points-d-arret-coherence.test.js` l'exige.
- **Plafonds** : `PLAFOND_PROMPTS` et `PLAFOND_SKILL` sont à zéro de marge au
  moment de la maturation : ce ticket **autorise** leur relèvement au nouvel
  octet mesuré, avec le commentaire daté et attribué prescrit, pour les seuls
  ajouts D1-D4.
- **Ordre du lot** : 177 → 178 → 179 → 180 → 181, séquentiel. SKILL-180 amende le
  **même** point 2 de `COMMUN:tri-findings` (« vois-le rouge », puce `Run rouge`)
  et relève les mêmes constantes juste avant : partir du texte et des valeurs
  qu'il laisse sur `main`. SKILL-177 pose la règle « un appel shell par étape
  décisive », que D3 et D4 appliquent.

## Hors-scope

- **Un champ « commande de vérification » déclaré par projet** : la commande
  reste celle que nomme le `CLAUDE.md` du projet (« typiquement `npm test` »),
  comme pour l'implémenteur.
- **`gate.mjs` qui exécuterait la suite** : sa frontière (il énonce des faits,
  n'exécute pas de tests) est inchangée ; l'orchestrateur joue la commande
  lui-même.
- Le run rouge (étape 2 du SDD) : **SKILL-180**.

## Tests

**`__tests__/impl-fix-wiring-coherence.test.js`** — cas neufs :

1. **IF-S1** — `COMMUN:tri-findings` point 2 prescrit **toutes** les commandes de
   vérification de « Discipline SDD » étape 4, après le dernier commit ou amend,
   et interdit le sous-ensemble.
2. **IF-S2** — la ligne `Suite complète :` (commande(s), compte, `sha` au moment
   du run) est prescrite sous la table de dispositions.
3. Le test d'identité existant du bloc entre les deux fichiers : vert.

**Fichier neuf `__tests__/corrector-full-suite-coherence.test.js`** :

4. **CFS1** — `commands/sdd-run-ticket.md`, bloc `APPEL:impl-fix` : « relance la
   suite complète », et plus « relance tests + typecheck ».
5. **CFS2** — entre la fin de `## Étape 6.6.5` et `## Étape 6.7` : le constat D3
   et ses trois branches (complète au bon `sha` → suite ; absente/partielle/autre
   `sha` → l'orchestrateur rejoue dans le worktree ; rouge → arrêt avant 6.7,
   ticket `wip`), et « une seule des deux commandes = partielle ».
6. **CFS3** — `## Étape 6.7` : le relevé du SHA avant/après le rebase, le rejeu
   quand ils diffèrent, placé après l'Étape 3.5 et avant le fast-forward, et le
   rejeu sur reboucle.
7. **CFS4** — `commands/send.md`, § Règles strictes, garde « Ne jamais lancer de
   tests autres que les garde-fous structurels » (D5).
8. **CFS5** — `tools/sdd/points-d-arret.json` classe les deux arrêts rouges en
   `anomalie`.

Mutation-témoin rejouée : supprimer la branche « absente/partielle » de D3 rougit
CFS2 ; supprimer le rejeu après rebase rougit CFS3.

Tests existants touchés : `skill-size-ceiling-coherence.test.js` (relèvements) ;
`impl-templates-coherence.test.js` (jetons d'`APPEL:impl-fix`, vert) ;
`dispositions-control-coherence.test.js` (contenu du bloc `impl-fix` — mis à jour
si une assertion y épingle « relance tests + typecheck ») ;
`sha-final-timing-coherence.test.js` (section 6.7 → 6.8, vert) ;
`send-empty-selection-coherence.test.js` et `test-selection-coherence.test.js`
(`/send` ne joue que les garde-fous, inchangé, verts).

## Vérification

Dans le worktree de l'implémenteur (`npm install` préalable) :

```bash
npx vitest run impl-fix-wiring corrector-full-suite impl-templates dispositions-control sha-final-timing skill-size-ceiling points-d-arret
```

```bash
npm test
```

## Challenge

Dosage cas 2 (archi, sceptique), 2026-10-18. Issues :

- **C2** (archi) — le SHA livré après le rebase de `/send` n'est pas celui qui a
  été testé → **tranchée par l'utilisateur** (option A) : rejeu après le rebase
  quand la branche a bougé, avant le fast-forward (D4).
- **C33** (archi + sceptique) — le bloc `APPEL:impl-fix` gardait « relance tests +
  typecheck », lu avant le mode d'emploi → **révisée** (D1, CFS1). Préco non
  contestée.
- **C34** (archi) — une seule des deux commandes rejouée : non classé →
  **révisée** (= partielle). Préco non contestée.
- **C35** (sceptique) — `<sha>` attesté pas forcément celui du run →
  **révisée** (run après le dernier commit, `sha` au moment du run). Préco non
  contestée.
- **C36** (archi + sceptique) — placement du constat par rapport à 6.6.5, et
  sort des escalades sur rouge → **révisée** (après 6.6.5, escalades conservées).
  Préco non contestée.
- **C37** (lot) — ordre et plafonds partagés → **révisée**. Préco non contestée.
