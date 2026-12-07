---
id: SKILL-239
title: mémoire : sortir les candidats de l'index MEMORY.md chargé en contexte
type: ticket
status: maturing
priority: should
kind: feature
---

# SKILL-239

## Problème

Le `CLAUDE.md` global prescrit d'indexer chaque mémoire dans `MEMORY.md`, qui est
chargé en contexte à chaque session. Les candidats (`metadata.type: candidate`) y
sont indexés comme les mémoires durables. État constaté le 2026-11-19 :

- pool global : 375 fichiers dans `$HOME/.claude/memory/candidates/`
  (`ls memory/candidates | wc -l`), pour 3 mémoires `feedback` durables ;
- index du projet backlog-cli : 60 lignes de candidats sur 63
  (`grep -c -i candidat` sur son `MEMORY.md`) ; 54 sur 148 et 38 sur 111 dans les
  deux dossiers whereismycard.

Un candidat chargé n'est pas une règle suivie. L'index le dit lui-même :
« relecteurs sérialisés », n=4, « malgré ce candidat chargé en contexte » ;
« fichier assemblé en shell malgré la règle », n=11.

Arbitré avec l'utilisateur le 2026-11-19 (revue du workflow SDD, proposition 4b) :
les candidats restent sur disque pour `/reflect`, mais `MEMORY.md` ne liste plus
que les mémoires durables.

Point de conception à trancher : l'index sert aujourd'hui à retrouver un candidat
existant pour l'incrémenter plutôt qu'à en créer un doublon. Sans lui, la capture
doit chercher dans le pool avant d'écrire.

Ordre convenu : après la passe de `/reflect` sur le pool (geste de session, sans
ticket), elle-même après les tickets de réduction de prose — une partie des
candidats devient caduque avec le texte qu'ils visent.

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
