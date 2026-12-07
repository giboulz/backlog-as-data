---
id: SKILL-257
title: implémenteur : refus mécanique d'un commit qui porte la sonde .agent_worktree_probe_
type: ticket
status: maturing
priority: should
---

# SKILL-257

## Problème

Ouvert par `/reflect` le 2026-11-23. L'Étape 0 de `prompts/impl-same.md` fait
créer à l'implémenteur un fichier sonde à la racine de son worktree, puis le
lui fait supprimer. La suppression est sautée régulièrement et la sonde part
dans le livrable : six occurrences relevées, la dernière le 2026-11-22, et
plusieurs déjà présentes sur le `main` de dépôts hôtes. La consigne existe ;
il manque un refus mécanique (au commit, à la gate, ou par un motif ignoré).

Candidats porteurs : `candidate-impl-commite-fichier-sonde-worktree` (n=6),
`candidate-sonde-worktree-commitee-par-implementeur`,
`candidate_sonde_worktree_commitee`, `implementeur-sonde-worktree-commitee`.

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
