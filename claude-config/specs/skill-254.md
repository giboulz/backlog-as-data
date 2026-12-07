---
id: SKILL-254
title: maturation : chaque cas de test nomme le geste qui le fait rougir (contrôle manquant)
type: ticket
status: maturing
priority: should
---

# SKILL-254

## Problème

Ouvert par `/reflect` le 2026-11-23. Aucun des sept contrôles de
`rules/maturation.md` n'exige de dire, pour chaque cas d'un § Tests, le geste
précis qui le fait rougir. Résultat récurrent : un garde-fou qui ne peut pas
rougir, ou une mutation-témoin qui rougit pour une autre raison que le cas
gardé. Le défaut naît à la maturation et survit à la relecture, parce que
l'intention écrite est correcte.

Candidats porteurs : `candidate-clause-de-garde-fou-non-probante` (n=6),
`candidate-mutation-temoin-prescrite-sans-isoler-le-cas` (n=3),
`test-non-falsifiable-sur-fixture-vide`, `candidate-spec-annonce-rouge-impossible`.
Un huitième titre de contrôle toucherait aussi le noyau projeté dans
`CLAUDE.md` et son plafond.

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
