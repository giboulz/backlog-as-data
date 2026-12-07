---
id: SKILL-240
title: cloture : rappel de lancer reflect au-delà d'un seuil de candidats non minés
type: ticket
status: maturing
priority: should
kind: feature
---

# SKILL-240

## Problème

Le palier `candidate` capture de la friction en continu ; `/reflect` est le seul
geste qui la promeut ou la jette, et il est manuel par décision écrite
(`commands/reflect.md` : « Manuel/volontaire, jamais automatique »). État constaté
le 2026-11-19 : 375 candidats dans le pool global, une seule passe tracée
(`ls memory/_mines` : un dossier, daté 2026-10-24). `reflect.md` nomme ce risque
dans son en-tête : sans passe périodique, « un dépotoir write-only ».

Le même fichier admet la sortie : « un nudge est acceptable quand le nombre de
candidats non minés franchit un seuil — mais le déclenchement reste toujours un
geste explicite ». Ce nudge n'existe pas.

Arbitré avec l'utilisateur le 2026-11-19 (revue du workflow SDD, proposition 4c) :
un rappel en fin de `/cloture` quand le pool dépasse un seuil. Le rappel
n'exécute rien ; lancer `/reflect` reste un geste de l'utilisateur.

À trancher à la maturation, avec l'utilisateur : la valeur du seuil, et ce que
« non miné » veut dire (postérieur à la dernière entrée de `memory/_mines`, ou
simple taille du pool). La passe de `/reflect` prévue avant ce ticket donnera
l'ordre de grandeur.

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
