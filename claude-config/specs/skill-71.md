---
id: SKILL-71
title: SKILL-67 : retirer les 2 tests permanents qui rougissent au premier escalations close
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-08-25
---

# SKILL-71

## Symptôme

`__tests__/escalation-tag-position-coherence.test.js` porte deux familles
d'assertions permanentes qui rougissent au **premier arbitrage légitime** d'une
des escalades qu'il surveille :

- « l'escalade visée ne porte pas de marqueur `→ Traitée par` » ;
- « le nombre de lignes du fichier est inchangé » (294 pour `specs/skill-62.md`,
  385 pour `specs/skill-65.md`).

`backlog escalations close` insère le marqueur **dans** le paragraphe de
l'escalade close, et ajoute donc une ligne au fichier (`insertClosureMarker`,
`tools/backlog/backlog.mjs`). Les deux assertions tombent ensemble, et
l'opérateur qui vient d'arbitrer n'a aucun geste légal pour remettre la suite
au vert.

Mesuré par la gate de SKILL-67, sur une copie du corpus :
`escalations close SKILL-62 --by SKILL-99 --date 2026-09-01` → fichier à 295
lignes, deux `it` rouges.

⚠️ **Une de ces clôtures a déjà eu lieu** : l'escalade de `specs/skill-62.md` a
été close le 2026-08-25 (caduque, traitée de fait par SKILL-65). Re-mesurer
l'état réel avant de commencer — la suite est peut-être **déjà rouge**, auquel
cas le premier geste du cycle est de le constater, pas de s'en étonner.

## Cause racine

Le § Tests de `specs/skill-67.md` (points 3 et 4) demandait explicitement ces
assertions, en ne prescrivant que de les **borner** aux entrées visées. Le
bornage ne suffit pas : le marqueur atterrit précisément dans la zone bornée.

Le même fichier de test porte pourtant déjà, en en-tête (écrit par SKILL-64),
l'interdiction inverse : « aucune assertion "aucun marqueur → Traitée par" : ce
marqueur est écrit plus tard, légitimement, par `backlog escalations close` —
en faire un invariant PERMANENT casserait `npm test` au premier arbitrage. » La
spec de SKILL-67 a demandé, dans ce fichier, ce que ce fichier interdit.

C'est l'escalade E1 de `specs/skill-67.md`, arbitrée par l'utilisateur le
2026-08-25 en faveur de l'issue 1 (retirer).

## Correction attendue

Retirer ces deux familles d'assertions **en tant que tests permanents**.

Motif de l'arbitrage, à consigner en commentaire dans le fichier : ce sont des
contrôles de **livraison** (« ce ticket n'a rien arbitré au passage »), pas des
invariants — un test permanent ne sait pas dire « à la date de livraison ».
L'attestation existe déjà ailleurs : le registre de revue du cycle et le
`git diff --stat` du § Vérification de `specs/skill-67.md`.

Ce qui **reste** et n'est pas touché : le balayage du corpus (§ Tests point 2
de SKILL-67), qui porte le seul invariant réellement durable — *tout titre
d'escalade sous conteneur commence par son tag* — et qui, lui, **survit** à une
clôture puisqu'il ne regarde que les titres.

⛔ Ne pas remplacer par une assertion « tolérant la forme exacte de l'outil » :
cette issue a été examinée à l'arbitrage et écartée — elle ne sauve que la
moitié du problème, le compte de lignes cassant de toute façon.

## Portée

| Fichier | Geste |
|---|---|
| `__tests__/escalation-tag-position-coherence.test.js` | retrait des assertions « marqueur » et « compte de lignes » pour `specs/skill-62.md` et `specs/skill-65.md` ; l'en-tête du fichier redevient vrai |
| `specs/skill-67.md` | marquer l'escalade E1 comme traitée — **par l'outil** (`backlog escalations close SKILL-67 --by SKILL-71 --date <jour>`), jamais à la main |

⛔ Hors portée : le balayage du corpus, les assertions de conformité des titres,
`commands/sdd-run-ticket.md`, et les specs `skill-62` / `skill-65` elles-mêmes.

## Tests

1. Le fichier ne contient plus aucune assertion sur `→ Traitée par` ni sur un
   compte de lignes en dur — vérifié par lecture du fichier livré, pas par un
   commentaire qui l'affirmerait.
2. Non-régression : les assertions de conformité des titres (les quatre de
   SKILL-67 + celle de SKILL-56) et le balayage du corpus sont **intacts** —
   même nombre de cas, mêmes cibles.
3. Preuve que le motif est fermé, et non déplacé : sur une copie jetable du
   corpus où l'on a inséré un marqueur de clôture (donc +1 ligne), la suite
   reste **verte**. C'est ce test qui atteste l'objet du ticket.

Chaque assertion porte en commentaire la mutation qui doit la faire rougir, et
cette mutation vise le texte que **ce** ticket produit — pas un texte
préexistant qui la rendrait verte d'avance.

## Vérification

1. `npm test` entièrement vert.
2. `node tools/backlog/backlog.mjs escalations` : l'escalade de SKILL-67
   n'apparaît plus parmi les ouvertes, et aucun avertissement stderr n'est émis.
3. Le motif est rejouable : clore une seconde escalade, sur une copie, ne
   rougit rien.
