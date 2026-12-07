---
id: SKILL-270
title: skills : garder par le code l'ordre des étapes (bandeau avant écritures, maillon lancé par l'outil, commande décisive sans pipe, findings verbatim)
type: ticket
status: maturing
priority: should
---

# SKILL-270

## Problème

Ouvert par `/reflect` le 2026-11-25. Plusieurs ordres prescrits par les skills
ne tiennent que par la discipline de l'orchestrateur, et sont franchis alors
même que la règle est en contexte :

- `/mature` : corps de spec écrit avant le rendu du bandeau du récap (six
  occurrences sur deux candidats) ;
- `/sdd-run-lot` : un maillon (`/sdd-run-ticket`, `/send`) rejoué de mémoire
  au lieu d'être lancé par l'outil ; une étape d'un skill imbriqué sautée ;
- constat de suite complète lancé derrière un pipe, dont le code de sortie lu
  est celui du filtre (trois occurrences) ;
- findings transmis au correcteur reformulés au lieu du verbatim ;
- relecteurs et challengers lancés un par un au lieu d'un seul message
  (quatre sessions).

Le ticket cherche ce qui peut passer de la prose au code ou à un refus de
l'outil, dans la suite de SKILL-233 à SKILL-238.

Candidats porteurs : `candidate-mature-bandeau-apres-mutations` (n=3),
`candidate-mature-ecriture-avant-bandeau` (n=3),
`candidate-maillon-de-passe-execute-de-memoire` (n=2),
`candidate-pipe-sur-commande-decisive-regle-chargee` (n=3),
`candidate-findings-reformules-au-correcteur` (n=2),
`candidate-challengers-mature-non-groupes`, et, dans la mémoire du projet
backlog-cli, `candidate-relecteurs-serialises` (n=4) et
`candidate-etape-sautee-skill-execute-a-la-main` (n=3).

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
