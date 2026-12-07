---
id: SKILL-285
title: preflight deps ignore un id de ticket à plusieurs tirets (DECK-VERSION-WIZARD-76) : « aucun souci » à tort
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-12-05
---

# SKILL-285

## Symptôme

`preflight deps` (`tools/sdd/preflight.mjs`) ne voit pas la dépendance d'un ticket dont l'id a plusieurs segments : il rend `dependances: []` et `soucis: []`, en code 0, comme si le ticket ne dépendait de rien.

Constaté le 2026-12-05 dans whereismycard, `/sdd-run-lot DECK-VERSION-WIZARD-69` : le frontmatter porte `blockedBy: DECK-VERSION-WIZARD-62, DECK-VERSION-WIZARD-65, DECK-VERSION-WIZARD-76`, avec DECK-VERSION-WIZARD-76 en `wip`. L'Étape 2.5 de `/sdd-run-lot` aurait dû poser « Lancer le lot quand même ? » ; elle a reçu « aucun souci » et serait partie en silence. L'Étape 4 de `/sdd-run-ticket`, qui appelle le même lecteur, a le même angle mort.

Moyen de rejouer : `node "$HOME/.claude/tools/sdd/preflight.mjs" deps --ticket DECK-VERSION-WIZARD-69 --session-root D:/whereismycard`, ou appeler `lireDependances('D:/whereismycard', 'DECK-VERSION-WIZARD-69')` (exporté), qui rend `[]`.

## Cause racine

La grammaire d'id du lecteur de dépendances n'admet qu'un tiret : `const ID_SOURCE = '[A-Z][A-Z0-9]*-[0-9]+'` (`tools/sdd/preflight.mjs`, l. 787 au constat). Elle alimente :
- `ID_SEUL` (l. 788), qui filtre chaque valeur de `blockedBy` dans `lireDependances` (l. 860) : `DECK-VERSION-WIZARD-76` n'y passe pas, et il est jeté sans rien dire ;
- `ID_PARTOUT` (l. 789) et `MOTIF_CORPS` (l. 793), qui lisent « Dépend de » / « Bloqué par » dans le corps : ils n'attrapent que le suffixe `WIZARD-76` d'un id à plusieurs segments, ou rien.

Un id de ticket a pourtant plusieurs segments dans le dépôt qui l'emploie (`DECK-VERSION-WIZARD-NN`, `PERF-CPU-NN`, `DECK-PAGE-NN`). La grammaire d'id que `/send` emploie pour le scope (`^[A-Z][A-Z0-9]*(?:-[A-Za-z0-9]+)+$`, `commands/send.md`) les admet. Moyen : `grep -n "ID_SOURCE\|ID_SEUL\|ID_PARTOUT" "$HOME/.claude/tools/sdd/preflight.mjs"`.

## Correction attendue

La grammaire d'id du lecteur de dépendances admet **un ou plusieurs segments** avant le numéro : `ID_SOURCE` devient `[A-Z][A-Z0-9]*(?:-[A-Z][A-Z0-9]*)*-[0-9]+` — chaque segment commence par une majuscule, le dernier est numérique. Décision de conception : un segment intermédiaire commence par une lettre, pour qu'une suite `BAR-02-03` ne se lise pas comme un seul id et que la grammaire reste celle d'un ticket (`SCOPE-NN`, `SCOPE-SOUS-SCOPE-NN`), pas celle, plus large, du scope de `/send`.

Ce qui reste vrai : un placeholder ne matche toujours pas, à un segment (`SKILL-NN`, `TICKET-X`) comme à plusieurs (`DECK-VERSION-WIZARD-NN`) — le dernier segment doit être numérique ; un span de code et un bloc clôturé restent retirés avant la lecture. Rien d'autre ne change : `ID_SEUL`, `ID_PARTOUT` et `MOTIF_CORPS` se dérivent d'`ID_SOURCE` et héritent de la grammaire sans être réécrits.

## Portée

Un seul fichier de code, un seul fichier de test, dans `claude-config` (`$HOME/.claude`) :

1. `tools/sdd/preflight.mjs` — la constante `ID_SOURCE` (section « SKILL-234 : dépendances (D2) », l. 787 au constat), et le commentaire qui la précède (l. 783 au constat : « Grammaire d'un id capturé : `[A-Z][A-Z0-9]*-[0-9]+` »), qui énonce la grammaire et deviendrait faux. Ses trois dérivés — `ID_SEUL` (filtre de `blockedBy`), `ID_PARTOUT` et `MOTIF_CORPS` (motifs de corps) — ne sont pas réécrits : ils interpolent `ID_SOURCE`.
2. `__tests__/sdd-preflight-coherence.test.js` — les cas du § Tests, dans le `describe` de `lireDependances` et celui de `constatDeps` existants.

Porteurs constatés (contrôle 1) — moyen : `grep -rn "ID_SOURCE\|ID_SEUL\|ID_PARTOUT\|MOTIF_CORPS\|lireDependances" "$HOME/.claude/tools" "$HOME/.claude/__tests__" "$HOME/.claude/specs"` et `grep -rn "\[A-Z\]\[A-Z0-9\]\*-\[0-9\]+" "$HOME/.claude/tools" "$HOME/.claude/commands" "$HOME/.claude/steps" "$HOME/.claude/prompts" "$HOME/.claude/docs" "$HOME/.claude/rules"` : le code et le commentaire de `preflight.mjs`, le test de cohérence, et deux specs — `specs/skill-234.md` (livrée : compte rendu daté, non réécrite) et celle-ci. Aucune prose de `commands/` ne recopie la grammaire. Aucune spec `todo`/`wip` ne cite `preflight.mjs` (moyen : `grep -ln "preflight.mjs" specs/*.md | xargs grep -l "^status: \(todo\|wip\)"`, vide au constat) : pas de porteur futur.

Effet de bord (contrôle 2) : `lireDependances` sert les deux appelants du verbe `deps` (`/sdd-run-lot` § Étape 2.5, `/sdd-run-ticket` § Étape 4) — c'est le but : ils verront désormais les bloqueurs à plusieurs segments. La recherche du statut d'un bloqueur (`constatDeps`, par `resolveTicket`) compare l'id du frontmatter en chaîne exacte : elle n'a pas de grammaire, et trouve déjà un id à plusieurs segments.

Hors portée : la section `## Dépend de` générée par `ticket-brief.ts` (backlog-cli), qui reste un non-motif (commentaire de `preflight.mjs`, l. 780 au constat).

## Tests

Dans `__tests__/sdd-preflight-coherence.test.js`, `describe('lireDependances(root, id) …')` — mêmes helpers (`depsDuCorps`) que les cas DEP-M/DEP-N existants :

- **DEP-M (multi-segments, frontmatter)** — `blockedBy: DECK-VERSION-WIZARD-62, PERF-CPU-03` → `['DECK-VERSION-WIZARD-62', 'PERF-CPU-03']`. C'est le cas du symptôme. ⚠️ Mutation témoin : remettre `ID_SOURCE` à `[A-Z][A-Z0-9]*-[0-9]+` → rouge (`[]`).
- **DEP-M (multi-segments, corps, liste)** — `**Dépend de** : DECK-VERSION-WIZARD-76 et BAR-02.` → `['DECK-VERSION-WIZARD-76', 'BAR-02']`, l'id entier et non son suffixe `WIZARD-76`. Même mutation témoin → rouge (rend `['WIZARD-76', 'BAR-02']` ou moins).
- **DEP-N (placeholder multi-segments)** — `Dépend de DECK-VERSION-WIZARD-NN` → `[]`. ⚠️ Mutation témoin : relâcher le dernier segment en `[A-Z0-9]+` → rouge.
- Les cas DEP-M et DEP-N existants restent verts sans retouche, chacun nommé : les quatre motifs de corps, `blockedBy: A, B`, l'ordre sans doublon, les négatifs span de code / span double / bloc clôturé / `SKILL-NN` / `TICKET-X` / titre sans id, l'id introuvable → `null`. Aucun n'emploie un id à plusieurs segments, aucun n'est invalidé.

Dans le `describe` de `constatDeps` (helper `depotAvec`), un cas de bout en bout :

- **DEPS (bloqueur multi-segments non livré)** — `FOO-01` `todo` avec `blockedBy: DECK-VERSION-WIZARD-76`, et `DECK-VERSION-WIZARD-76` présent en `wip` → `soucis` porte une ligne `{ ticket: 'FOO-01', bloqueur: 'DECK-VERSION-WIZARD-76', motif: 'non-livre', statut: 'wip' }`. Mutation témoin identique → rouge (`soucis: []`).

## Vérification

1. Dans le worktree de l'implémenteur (`claude-config`) : `npm install` d'abord (préalable explicite du `CLAUDE.md` global pour les worktrees de ce dépôt), puis `npm test` — suite complète verte, lue sur son propre code de sortie, sans pipe.
2. Rejeu du symptôme, après livraison sur `main` : `node "$HOME/.claude/tools/sdd/preflight.mjs" deps --ticket DECK-VERSION-WIZARD-69 --session-root D:/whereismycard` rend `DECK-VERSION-WIZARD-76` dans les `dependances` de l'id (et dans `soucis` tant qu'il n'est pas `merged`/`shipped`). Constat à faire hors du cycle si whereismycard n'est pas accessible depuis le worktree : il dépend de l'état de ce dépôt-là au moment du rejeu.

## Origine

/sdd-run-lot DECK-VERSION-WIZARD-69 (whereismycard, 2026-12-05), Étape 2.5. La dépendance réelle sur DECK-VERSION-WIZARD-76 (wip) a été vue à la main et remontée à l'utilisateur. Candidat : `memory/candidates/candidate_preflight_deps_id_multi_tirets.md`.
