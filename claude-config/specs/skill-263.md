---
id: SKILL-263
title: sdd-run-ticket : reprendre un ticket resté wip, finir le tour sur la notification d'un relecteur, lire la clé verify avant de lancer
type: ticket
status: maturing
priority: should
---

# SKILL-263

## Problème

Ouvert par `/reflect` le 2026-11-25. Trois trous de `/sdd-run-ticket`, relevés
dans le texte du 2026-11-23 et à rejouer à la maturation :

- **Reprise d'un ticket resté `wip`** (Étape 1.5, `commands/sdd-run-ticket.md`
  autour de la ligne 253) : le skill dit seulement « demander confirmation »,
  sans constat de ce que le cycle interrompu a laissé (commit du ticket,
  worktree, agent encore vivant).
- **Relecteur lancé en arrière-plan malgré le drapeau** (Étape 6.3) : le
  harnais ignore `run_in_background: false`, et la liste fermée des fins de
  tour ne prévoit pas l'attente de la notification d'un relecteur.
- **Vérification déclarée** (Étape 6.6.6) : `verify.mjs` est lancé sur la
  seule présence de `flow.json`, sans lire la clé `verify` ; le code 10 coûte
  un aller-retour d'arrière-plan.

Candidats porteurs : `candidate_sdd_orphan_cycle_resume` (n=2),
`candidate-relecteur-run-in-background-false-ignore` (n=2),
`candidate-relecteur-lance-en-arriere-plan-malgre-le-drapeau`,
`candidate-send-delegation-constat-fichier-sans-cle` (n=2),
`candidate_implementeur_sans_commit_laisse_wip_hors_lot`,
`candidate_arbitrage_e1_cycle_ouvert_sans_chemin`.

## Décision

_(à remplir)_

## Portée

_(à remplir)_

## Hors-scope

_(à remplir)_

## Tests

_(à remplir)_

## Vérification

_(à remplir)_
