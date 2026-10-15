---
id: SKILL-172
title: sdd-run-ticket : séparer le quoi du pourquoi dans les sections du tronc
type: ticket
status: maturing
priority: could
blockedBy: SKILL-171
---

# SKILL-172

## Problème

Après SKILL-170 et SKILL-171, le tronc de `commands/sdd-run-ticket.md` reste l'essentiel
du fichier, et ses plus grosses sections servent à chaque cycle : `## Étape 6.6 —
Registre de revue` (15,9 Ko), `## Étape 6 — Phase 1` (10,8 Ko), `## Règles strictes`
(9,9 Ko), `## Étape 6.3` (7,8 Ko), `## Étape 6.8 — Mesure` (7,5 Ko).

Ces sections entremêlent la **règle** et sa **justification**. Exemple constaté dans
6.6 : un paragraphe entier justifie que la colonne Sévérité suive Disposition, un
autre que le gabarit croise exprès sévérité et disposition. Le fichier porte au moins
24 lignes de références historiques (`grep -c "SKILL-[0-9]\|vécu\|constaté\|finding
[0-9]"`, 2026-10-14).

## Décision

À trancher à la maturation ; orientation discutée le 2026-10-14 :

- garder dans le tronc la règle à l'impératif ; déplacer l'argumentaire dans la spec
  du ticket qui l'a posée, avec un lien ;
- **au jugement, section par section, pas mécaniquement** : ces justifications
  existent souvent pour empêcher un agent de « simplifier » une règle. Une coupe qui
  retire le garde-fou d'une règle est une régression, pas un gain ;
- commencer par 6.6, puis 6.8 ; mesurer `cacheRead` par cycle avant/après.

Gain non chiffré : il demande un inventaire préalable des passages « pourquoi »
(c'est le premier livrable attendu de la maturation). Potentiellement le plus gros
gain de la série, et le plus risqué.

## Portée

_(à remplir)_

## Hors-scope

_(à remplir)_

## Tests

_(à remplir)_

## Vérification

_(à remplir)_
