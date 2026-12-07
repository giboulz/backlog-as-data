---
id: SKILL-249
title: marqueur-fermeture : fixtures sans bloc exec, ignorées par le bundle durci (BLG-19)
type: ticket
status: shipped
priority: must
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-11-19
---

# SKILL-249

## Problème

Depuis `7b49cc4 chore(backlog): self-update bundle` (2026-11-19), quatre cas de
`__tests__/marqueur-fermeture-coherence.test.js` rougissent sur `main` : MF1,
MF2, MF3 et MF5. Constat : `npx vitest run marqueur-fermeture` sur `main`.

Le test lance le bundle commité (`tools/backlog/backlog.mjs escalations close`)
sur une fixture montée dans un dossier temporaire. Le bundle mis à jour (BLG-19,
validation de `--by`) refuse en code 1, avec le message « --by FIXT-02 : aucun
ticket « FIXT-02 » … 2 fichier(s) ticket invalide(s) ignoré(s) : fixt-02.md,
fixt-01.md ». Les deux specs de fixture (`specFixture`, `status: merged` ;
`specTraitant`, `status: wip`) n'ont pas de bloc `exec:`. Or l'invariant `exec`
du backlog-as-data l'exige pour `todo`/`wip`/`merged` (`commands/sdd-run-ticket.md`,
§ Étape 2). Le bundle les juge donc invalides, et le ticket traitant n'existe
plus pour `--by`.

Ce rouge bloque toute intégration dans `claude-config` : le constat de suite
complète de `/sdd-run-ticket` (Étape 6.6.6) et le rejeu après rebase de `/send`
tombent dessus (SKILL-233 et SKILL-234 arrêtés le 2026-11-19).

## Décision

Rendre les fixtures **valides** au sens du backlog, plutôt que d'assouplir le
bundle : la validation de BLG-19 est voulue. Chaque spec de fixture reçoit un
bloc `exec:` complet, de la même forme que celui que pose le verbe `mature`
(`model`, `effort`, `review`, `matured`), avec des valeurs fixes et une date fixe
(la constante `DATE_FIXTURE` du fichier, jamais une date calculée).

## Portée

1. `__tests__/marqueur-fermeture-coherence.test.js` : `specFixture()` et
   `specTraitant()` portent un bloc `exec:` valide. Rien d'autre ne change dans
   le fichier, ni les assertions MF1 à MF5, ni `ligneProduite`.
2. Aucun autre fichier. Constat qu'aucun autre test n'est rouge pour cette cause
   sur `main` : `npm test` sur `main` rend 4 échecs, tous dans ce fichier
   (constaté le 2026-11-19 dans les worktrees de SKILL-233 et SKILL-234, basés
   sur `main`).

## Hors-scope

- Le bundle backlog et sa validation (dépôt `backlog-cli`, BLG-19).
- Tout autre fichier de test qui monterait une fixture sans `exec` sans lancer
  le bundle : il ne rougit pas aujourd'hui.

## Tests

Le test existant est le garde : MF1, MF2, MF3 et MF5 repassent au vert sans que
leurs assertions changent. Run rouge : `npx vitest run marqueur-fermeture` sur le
commit de base (4 échecs). Mutation-témoin : retirer le bloc `exec:` de
`specTraitant()` seul fait rougir MF1 (le `--by` ne trouve plus le traitant).

## Vérification

```bash
npx vitest run marqueur-fermeture
npm test
```

`npm test` rend 0 échec.
