---
id: SKILL-264
title: send : re-vérifier selon ce que le rebase a ramené (rien si doc seule, la suite si du code)
type: ticket
status: maturing
priority: should
---

# SKILL-264

## Problème

Ouvert par `/reflect` le 2026-11-25. Après le rebase de `/send`, la
re-vérification ne regarde pas ce que `main` a ramené, et se trompe dans les
deux sens (relevé du 2026-11-23, à rejouer à la maturation) :

- sous `/sdd-run-ticket`, `tools/flow/send.mjs` rejoue la suite complète dès
  que HEAD diffère du dernier SHA vérifié, même quand l'écart de `main` ne
  porte que des artefacts de backlog ou des specs ; sous charge, des délais de
  test dépassés différents à chaque passage ont bloqué une intégration ;
- `/send` lancé seul ne rejoue que la cohérence : un rebase sans conflit a
  laissé `main` rouge deux fois (prop requise ajoutée par un ticket parallèle,
  fixture d'un autre ticket).

Candidats porteurs : `candidate-rejeu-suite-complete-a-chaque-re-rebase`
(n=4), `candidate-send-rebase-propre-main-rouge` (n=2),
`candidate-suite-complete-rejouee-sous-charge`,
`candidate-coherence-et-suite-jouees-deux-fois`,
`candidate-verif-avant-rebase-ignore-correctif-main`.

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
