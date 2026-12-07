---
id: SKILL-271
title: suivi : voies parallèles sur fichiers partagés, blockedBy et parked ignorés
type: ticket
status: maturing
priority: should
---

# SKILL-271

## Problème

Ouvert par `/reflect` le 2026-11-25. Trois défauts de découpage de `/suivi` :

- des voies déclarées parallèles touchent les mêmes fichiers partagés, d'où
  des conflits de rebase assez gros pour relancer un cycle SDD complet ;
  l'analyse de disjonction se fait parfois sur des tickets sans § Portée ;
- une « voie libre » est annoncée alors que son premier ticket attend un
  `blockedBy` non livré ;
- un ticket passé en `parked` reste dans sa voie, qui ne peut plus finir et
  bloque les vagues suivantes.

À rapprocher du plan de suivi « revue du workflow SDD » avant maturation.

Candidats porteurs : `candidate-suivi-parallele-sur-hubs-conflits-relances`
(n=2), `candidate-suivi-ticket-parked-bloque-vagues-aval` (n=2),
`candidate-suivi-voies-libres-ignorent-blockedby` (n=2),
`candidate-suivi-disjonction-sur-tickets-non-matures`.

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
