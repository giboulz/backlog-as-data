---
id: SKILL-252
title: décision : frontière light / deep et lentille du relecteur 3, après observation
type: ticket
status: maturing
priority: should
blockedBy: SKILL-250, SKILL-251
---

# SKILL-252

## Problème

Ticket de **décision**, ouvert le 2026-11-20 à la suite de l'analyse SKILL-241
(note `$HOME/sdd-metrics/analyses/2026-11-20-relecteurs-et-dosage.md`). Deux
questions y restent ouvertes, faute de mesure :

1. **La frontière `light` / `deep`** (`commands/backlog.md`, « Quand choisir
   `deep` ») est-elle au bon endroit ? Le relecteur unique de `light` manque-t-il
   autant de bloquants qu'un relecteur `deep` pris seul (38 % sur le corpus du
   2026-11-20) ?
2. **La lentille du relecteur de rang 3** : la rendre (simplification), lui en
   donner une autre, ou la laisser absente ?

SKILL-250 lance le relecteur de rang 3 sans lentille, témoin du relecteur `light` ;
SKILL-251 enregistre l'axe de chaque finding. Ce ticket lit les cycles `deep`
produits **après** leur livraison et tranche les deux questions.

**Quand le maturer.** Pas avant **quatre semaines** après la livraison de
SKILL-250 — date lue dans l'historique de `main` (le commit `chore(backlog): ship`
qui le porte), pas fixée ici. Et seulement si la période contient assez de cycles
`deep` à bloquants pour que les taux se lisent ; sinon, prolonger l'observation et
le dire. Jusque-là il reste `maturing` : on sait vouloir le faire, il n'est pas
faisable aujourd'hui.

**Livrable attendu** : une note datée sous `$HOME/sdd-metrics/analyses/`, au
format de celle du 2026-11-20 (données figées, scripts jetables), puis la
décision, et, si elle change un skill, le ou les tickets qui la portent. Comme
SKILL-241, l'analyse se fait hors de `/sdd-run-ticket`, dont l'implémenteur
n'écrit que dans `claude-config`.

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
