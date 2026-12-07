---
id: SKILL-180
title: Implémenteur SDD : constater et attester le run rouge des tests (étape 2 du SDD)
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-10-18
---

# SKILL-180

## Problème

L'étape 2 du SDD (« écrire les tests — ils doivent rater ») n'est ni constatée ni
attestée. L'implémenteur écrit tests et code ensemble, ne voit jamais les tests
rouges, le déclare parfois lui-même dans son rapport, et le cycle est intégré quand
même : la gate de revue ne relit que le diff final.

Constaté par `/reflect` le 2026-10-18 — 8 occurrences, la dernière le jour même
(whereismycard : DECK-PAGE-44, ADMIN-16 côté correcteur, DECK-PAGE-74, DECK-EXPORT-01,
DECK-PAGE-77, PILOTAGE-09…), surtout en sonnet/medium. Dégât constaté sur
DECK-EXPORT-01 : un test d'aller-retour vrai par construction (il comparait la liste
exportée à elle-même) — un test vu rouge l'aurait révélé.

## Décision

- **D1 — Pas de commit de tests séparé, pas de rejeu sur le parent.** Le
  `CLAUDE.md` global (§ Règles de test) et l'étape Tests des deux modes d'emploi
  exigent qu'un nouveau fichier de `lib/` ou `db/repo/` soit livré avec son test
  **dans le même commit**. Il n'existe donc, dans l'historique, **aucun état
  « tests présents, code absent »** que l'orchestrateur pourrait rejouer : le
  parent du commit n'a ni l'un ni l'autre. Le seul moment où cet état existe est
  dans le worktree de l'implémenteur, avant qu'il écrive le code — c'est là que
  le rouge se constate.
- **D2 — L'implémenteur joue les tests neufs avant le code, et les voit rouges.**
  L'étape 2 de « Discipline SDD » de `prompts/impl-same.md` et
  `prompts/impl-cross.md` dit : une fois les tests neufs écrits et **avant** tout
  code de production, les lancer avec le runner du projet ; ils doivent
  **échouer pour la raison attendue** : une assertion sur le comportement absent,
  ou l'absence du module que le ticket crée (import d'un fichier qui n'existe pas
  encore). Ne comptent **pas** comme rouge attendu : une erreur de syntaxe du
  test, l'import mal nommé d'un module existant. Un test comportemental qui passe
  avant le code ne teste rien : le réécrire.
- **D3 — Les gardes vertes par construction.** Un test de garde négative
  (« aucun fichier ne prescrit X ») ou d'identité (« deux blocs restent
  identiques ») ajouté au même ticket peut être vert avant le code. Il n'est pas
  réécrit : il est **listé à part** dans l'attestation (D4).
- **D4 — L'attestation, dans le rapport.** § Rapport final attendu des deux modes
  d'emploi gagne une puce **obligatoire**, placée juste après « Tests ajoutés et
  leur compte » : `Run rouge :`, sous l'une de deux formes, et seulement deux :
  - `<commande> → <n> en échec avant le code : <noms> ; verts par construction : <noms> (garde)` ;
  - `non applicable : <motif>` — motifs admis : aucun test neuf (doc-only sans
    test de cohérence ajouté), test de non-régression d'un comportement déjà
    présent.
  « Écrit en même temps que le code » n'est pas un motif : c'est l'écart que la
  puce rend visible.
- **D5 — Le correcteur aussi.** Le bloc commun `COMMUN:tri-findings` (point 2,
  « test d'abord si la correction change un comportement ») dit « et vois-le rouge
  avant de corriger » ; sous sa table de dispositions, le correcteur rend la même
  puce `Run rouge :` pour les tests qu'il ajoute (ou `non applicable : <motif>`).
- **D6 — Le relecteur juge la vraisemblance.** `prompts/reviewer.md`, § « Axes de
  relecture », axe **1 (Conformité à la spec)** — sans créer de cinquième axe, le
  compte « les quatre » reste vrai : un test vrai par construction (qui compare
  une valeur à elle-même, n'appelle pas le code testé, ou ne peut échouer pour
  aucune implémentation) est un finding.
- **D7 — L'orchestrateur relaie.** À l'Étape 7 de `/sdd-run-ticket`, le récap
  final reprend verbatim la puce `Run rouge` de l'implémenteur et, s'il y a eu
  correction, celle du correcteur ; puce absente → `⚠️ run rouge non attesté`.
  Pas d'arrêt : la constatation est rendue visible, la sanction reste la revue
  (D6).

## Portée

- `prompts/impl-same.md` et `prompts/impl-cross.md` — « Discipline SDD » étape 2
  (D2, D3), « Rapport final attendu » (D4), bloc `COMMUN:tri-findings` point 2
  et puce sous la table de dispositions (D5) ; ce bloc est vérifié identique
  entre les deux fichiers (`impl-fix-wiring-coherence.test.js`) : même texte dans
  les deux.
- `prompts/reviewer.md` — § « Axes de relecture », axe 1 (D6).
- `commands/sdd-run-ticket.md` — Étape 7, récap final (D7).
- **Plafonds** (`__tests__/skill-size-ceiling-coherence.test.js`, octets UTF-8
  après CRLF→LF) : `PLAFOND_PROMPTS` (somme de `prompts/*.md`) et `PLAFOND_SKILL`
  (`sdd-run-ticket.md`) sont **à zéro de marge** au moment de la maturation
  (constat : `npx vitest run skill-size-ceiling`). Ce ticket **autorise** leur
  relèvement au nouvel octet mesuré, chacun avec le commentaire daté et attribué
  prescrit, pour les seuls ajouts D2-D7.
- `tools/sdd/points-d-arret.json` — seulement si une phrase ajoutée matche le
  filtre de `points-d-arret-coherence.test.js`.
- **Ordre du lot** : 177 → 178 → 179 → 180 → 181, séquentiel. SKILL-177 relève
  `PLAFOND_SKILL` juste avant : partir de la valeur qu'il laisse sur `main`.
  SKILL-181 amende ensuite le **même** point 2 de `COMMUN:tri-findings` et relève
  les mêmes constantes.

## Hors-scope

- **Bloquer l'intégration** d'un cycle dont le run rouge n'est pas attesté :
  rendu visible (D7), pas sanctionné mécaniquement. Ticket suivant si la récidive
  survit.
- La suite complète rejouée par le correcteur : **SKILL-181**.
- Les définitions d'agents `agents/sdd-impl-*.md` (générées, simple pointeur vers
  le prompt) : inchangées.

## Tests

**`__tests__/impl-templates-coherence.test.js`** — cas neufs :

1. **IT-R1** — dans les deux modes d'emploi, « Discipline SDD » étape 2 contient :
   lancer les tests neufs **avant** le code, « échouer », la raison attendue (dont
   le module absent), et ce qui ne compte pas (syntaxe, import mal nommé).
2. **IT-R2** — « Rapport final attendu » des deux fichiers contient la puce
   `Run rouge :` **après** « Tests ajoutés et leur compte », ses deux formes, la
   mention `verts par construction`, et la phrase qui exclut « écrit en même temps
   que le code » comme motif.
3. **IT-R3** — la puce est identique entre les deux fichiers (extraction : la
   puce `Run rouge :` jusqu'à la puce suivante).

**`__tests__/impl-fix-wiring-coherence.test.js`** :

4. **IF-R1** — `COMMUN:tri-findings` point 2 contient « vois-le rouge », et la
   puce `Run rouge :` du correcteur est prescrite sous la table de dispositions ;
   le test d'identité existant du bloc entre les deux fichiers reste vert.

**Fichier neuf `__tests__/red-run-attestation-coherence.test.js`** :

5. **RR1** — `prompts/reviewer.md`, axe 1 des « Axes de relecture », porte D6 ; la
   phrase « les quatre » reste vraie (quatre axes numérotés).
6. **RR2** — `commands/sdd-run-ticket.md`, Étape 7, reprend la puce `Run rouge`
   de l'implémenteur et du correcteur, et porte la variante
   `⚠️ run rouge non attesté`.
7. **RR3** — aucun de ces quatre fichiers — `prompts/impl-same.md`,
   `prompts/impl-cross.md`, `prompts/reviewer.md`, `commands/sdd-run-ticket.md`
   — ne prescrit un commit de tests séparé (garde de D1). Garde négative : verte
   par construction, listée comme telle dans l'attestation du ticket.

Mutation-témoin rejouée : retirer `Run rouge :` de `impl-cross.md` rougit IT-R2
et IT-R3.

Tests existants touchés : `skill-size-ceiling-coherence.test.js` (relèvements) ;
`impl-templates-coherence.test.js` (sections et ancres communes, verts) ;
`sdd-reviewer-wiring-coherence.test.js` (« quatre » axes, vert) ;
`effort-mapping-coherence.test.js` (agent-defs sans « ## Discipline SDD », vert).

## Vérification

Dans le worktree de l'implémenteur (`npm install` préalable) :

```bash
npx vitest run impl-templates impl-fix-wiring red-run-attestation sdd-reviewer-wiring skill-size-ceiling points-d-arret
```

```bash
npm test
```

Le ticket s'applique à lui-même : le rapport de l'implémenteur porte un
`Run rouge :` de la première forme, citant IT-R1, IT-R2, IF-R1, RR1 et RR2 en
échec avant l'édition des prompts, et RR3 en « verts par construction ».

## Challenge

Dosage cas 2 (archi, sceptique), 2026-10-18. Issues :

- **C26** (sceptique) — « pas d'erreur d'import » interdisait le seul rouge
  possible d'un test qui importe un module neuf → **révisée** (D2). Préco non
  contestée.
- **C27** (sceptique) — gardes négatives / d'identité vertes avant le code →
  **révisée** (D3, listées à part). Préco non contestée.
- **C28** (sceptique) — l'argument « aucune infrastructure » de D1 contredit
  SKILL-181, où l'orchestrateur joue la suite → **défendue**, argument
  reformulé : la vraie raison est qu'aucun état « tests sans code » n'existe dans
  l'historique (D1). Préco non contestée.
- **C29** (archi + sceptique) — emplacement du critère du relecteur → **révisée**
  (axe 1, pas de cinquième axe). Préco non contestée.
- **C30** (sceptique) — emplacement de la puce dans le rapport → **révisée** (D4).
  Préco non contestée.
- **C31** (archi) — run rouge du correcteur non relayé → **révisée** (D5, D7).
  Préco non contestée.
- **C32** (archi + sceptique) — RR3 « trois fichiers » ambigu → **révisée** (les
  quatre nommés). Préco non contestée.
- **C37** (lot) — ordre et plafonds partagés → **révisée**. Préco non contestée.
