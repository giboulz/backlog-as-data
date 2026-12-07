---
id: SKILL-265
title: escalade écrite sur une branche non intégrée : la rendre visible à mature
type: ticket
status: maturing
priority: should
---

# SKILL-265

## Problème

Ouvert par `/reflect` le 2026-11-25. Quand un cycle `/sdd-run-ticket` s'arrête
avant `/send`, l'escalade qu'il a écrite reste sur la branche de
l'implémenteur, hors de `main`. `/mature`, qui lit les escalades dans le dépôt
cible sur `main`, ne la voit pas et ne peut ni la traiter ni la refermer ; les
messages d'arrêt de `/sdd-run-ticket` ne disent pas que l'escalade est restée
hors de `main`. Trois occurrences en octobre, une en novembre.

Deux pistes relevées, à trancher à la maturation : sonder les branches
d'agent d'un ticket `wip`, ou dire dans l'arrêt où vit l'escalade et comment
l'amener sur `main`.

Candidats porteurs :
`candidate-escalade-sur-branche-non-integree-invisible-a-mature` (n=3),
`2026-11-19-escalade-sur-branche-non-integree-invisible`,
`candidate-escalade-annoncee-comme-arret-du-cycle`.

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
