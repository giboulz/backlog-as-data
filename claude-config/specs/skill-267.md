---
id: SKILL-267
title: sync : ne pas échouer quand une session voisine avance main au même instant
type: ticket
status: maturing
priority: should
---

# SKILL-267

## Problème

Ouvert par `/reflect` le 2026-11-25. L'Étape 1 de `/sync` joue un `pull` de
`main` dans le checkout principal et s'arrête sur tout code non nul. Quand une
session voisine avance `main` au même instant, le `pull` échoue alors qu'il n'y
avait rien à tirer ou qu'un rejeu immédiat suffisait. Trois occurrences, la
dernière le 2026-11-15. La fraîcheur de `/mature` fait la même tentative
unique.

Candidats porteurs : `candidate-sync-pull-course-avec-ff-voisin` (n=3),
`candidate-push-worktree-laisse-main-local-en-retard`,
`send-push-refuse-main-simplement-en-retard`.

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
