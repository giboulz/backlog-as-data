---
id: SKILL-261
title: mature : amener sa sortie jusqu'à main (commit, cross-repo, poussée) sans passer par send
type: ticket
status: maturing
priority: should
---

# SKILL-261

## Problème

Ouvert par `/reflect` le 2026-11-23. `/mature` ne commite pas, alors que
`/sdd-run-ticket` exige la maturation sur `main`. Entre les deux, l'utilisateur
dit « /send », qui veut dire « amène-le sur main » ; or en cross-repo `/mature`
a écrit directement sur le `main` du dépôt cible et il n'y a aucun worktree à
envoyer. Une procédure sous verrou existe (`commands/sdd-run-lot.md`, Étape 2,
point 4) mais elle ne vaut que dans une passe de lot, et elle ne pousse pas
même sur un dépôt déclaré en livraison par push. Trois candidats, vingt-six
occurrences cumulées, la dernière le 2026-11-20.

À confronter, à la maturation, à ce que SKILL-233 à SKILL-238 ont déjà passé
en code.

Candidats porteurs : `candidate-mature-cross-repo-puis-send-inapplicable`
(n=12), `candidate-send-type-commit-fermeture-escalade` (n=9),
`candidate-pont-mature-vers-sdd-run-ticket-non-ecrit` (n=5).

Ajout du 2026-11-25 — même trou vu depuis `/sdd-run-lot` : ses Étapes 0 et 2
lisent comme une anomalie l'arbre sali ou les commits préparatoires de la
même conversation (ticket ouvert, maquette, maturation pas encore sur `main`),
et l'agrégat du backlog couple le commit à la spec non suivie d'une session
voisine. Candidats : `candidate-mature-ne-dit-pas-que-sa-sortie-doit-atteindre-main`
(n=3), `candidate-run-lot-refuse-la-maturation-de-la-meme-conversation` (n=2),
`candidate-run-lot-commits-preparatoires-hors-maturation` (n=3),
`candidate_mature_fraicheur_arbre_sale_par_maturation_en_cours` (n=2),
`candidate-agregat-backlog-ramasse-spec-voisine-non-suivie` (n=2).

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
