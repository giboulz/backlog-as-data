---
id: SKILL-269
title: implémenteur : refus mécanique des gestes git destructeurs ou partagés (checkout --, stash nu, écriture hors worktree)
type: ticket
status: maturing
priority: should
---

# SKILL-269

## Problème

Ouvert par `/reflect` le 2026-11-25. Le mode d'emploi des implémenteurs et des
correcteurs interdit plusieurs gestes git ; l'interdit n'est tenu que par leur
propre déclaration, et il est franchi :

- restaurer une mutation-témoin par un `checkout` du fichier, qui efface le
  travail non commité (trois fois : correcteur, implémenteur, correcteur) ;
- un `stash` nu, alors que la pile est partagée entre worktrees et sessions ;
- écrire dans le checkout principal en cross-repo, puis y réparer par un
  `checkout` (trois fois dans une même session) ;
- écrire un fichier hors de son worktree, que le garde-fou refuse ensuite de
  supprimer.

Une ligne de consigne de plus ne changera rien : la sortie est un refus par
l'outil (hook ou permissions des agents).

Candidats porteurs : `candidate-implementeur-ecrit-dans-le-checkout-live`
(n=3), `candidate-impl-git-checkout-efface-travail` (n=3),
`candidate-impl-git-stash-nu-pile-partagee` (n=2),
`candidate-impl-fichier-hors-worktree` (n=2).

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
