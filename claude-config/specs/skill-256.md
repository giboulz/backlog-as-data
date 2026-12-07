---
id: SKILL-256
title: réglages : refuser l'outil wrap_up (encadré de fin de tour), la règle mémoire ne tient pas
type: ticket
status: maturing
priority: should
---

# SKILL-256

## Problème

Ouvert par `/reflect` le 2026-11-23. L'utilisateur refuse l'encadré de fin de
tour (`memory/feedback_pas_d_encadre.md`) ; l'outil est appelé quand même, six
candidats le relèvent entre le 2026-11-05 et le 2026-11-15. Deux causes
écrites : les instructions de l'application le prescrivent à chaque tour, et la
mémoire globale n'est chargée que dans les projets dont l'index pointe dessus.
La sortie est un refus de l'outil par les réglages, qui vaut dans tous les
projets sans dépendre d'une mémoire chargée.

Candidats porteurs : `2026-11-05-boite-wrap-up-contre-pas-d-encadres`,
`2026-11-15-memoire-globale-non-chargee-encadre`,
`candidate-wrap-up-appele-malgre-regle-memoire` (n=2),
`candidate_wrap_up_malgre_feedback`, `candidate_wrap_up_malgre_interdit`.
Voisin : SKILL-239 (candidats hors de l'index chargé).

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
