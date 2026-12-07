---
id: SKILL-259
title: cloture roots : dériver les dépôts touchés de l'état git, pas du transcript
type: ticket
status: maturing
priority: should
---

# SKILL-259

## Problème

Ouvert par `/reflect` le 2026-11-23. Le verbe `roots` de
`tools/cloture/cloture.mjs` dérive les dépôts touchés par la conversation en
lisant son transcript (`rootsFromTranscript`). Il rate donc tout dépôt écrit
sans passer par `preflight resolve`, ou dont la sortie de `resolve` a été
filtrée : onze occurrences, dont `$HOME/.claude` commité en direct à cinq
reprises. Un worktree sale ou un commit non poussé y serait invisible au
volet 2 de `/cloture`. À dériver de l'état git plutôt que du texte.

Candidat porteur : `candidate-cloture-roots-omet-des-worktrees-du-transcript`
(n=11). Voisin : SKILL-232 (tâches en arrière-plan de `/cloture`).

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
