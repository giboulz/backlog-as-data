---
id: SKILL-75
title: send.md : remplacer la justification chiffree < 5 s par une formulation non chiffree
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: low
  review: light
  matured: 2026-08-25
---

# SKILL-75

## Symptôme

`commands/send.md` justifie deux fois son exception à la règle « no tests in
`/send` » par un chiffre devenu faux sur `claude-config` :

- § Étape 0 : « Rapides (**< 5 s**), sans DB ni dev server » ;
- § Étape 3.5 : « en cas de doute, le relancer systématiquement (coût
  **< 5 s**) ».

SKILL-65 a fait passer la sélection de 4 à 23 fichiers, puis SKILL-64 et
SKILL-67 l'ont portée à 25. Mesuré sur les cycles du 2026-08-25 :
`npm test -- coherence --passWithNoTests` prend **~10 s** — et le coût est payé
**deux fois** par `/send` (Étape 0, puis Étape 3.5).

⚠️ Re-mesurer avant de commencer : ce chiffre bouge à chaque ticket qui ajoute
un fichier au filet. Ne pas recopier « ~10 s » de cette spec dans le livrable.

## Cause racine

La **D4** de `specs/skill-65.md` interdisait explicitement de modifier
`commands/send.md`, sans exception pour la prose. L'implémenteur ne pouvait donc
pas corriger un énoncé que son propre ticket rendait faux ; il a escaladé (E1,
finding 10).

Arbitrage rendu par l'utilisateur le 2026-08-25 : **issue 1, en formulation non
chiffrée**.

Motif — et c'est le cœur du ticket : **le coût lui-même n'est pas le problème**.
20 s sur quelques `/send` par jour est acceptable, et l'issue 3 (sortir
`sdd-preflight-coherence.test.js` du filet, ~90 % du coût) a été écartée parce
qu'elle retirerait du filet précisément le test qui garde l'outil de préflight —
contre l'objet de SKILL-65. Le problème est l'**énoncé** : `commands/send.md`
est un artefact **global** (whereismycard, pathexilemarket, cockpitLean…), où
« < 5 s » reste vrai sur un dépôt à 4 fichiers et faux ici. Un chiffre
qu'aucun test ne garde est condamné à mentir, tôt ou tard, sur au moins un
dépôt.

## Correction attendue

Remplacer les deux occurrences chiffrées par une justification **qualitative**,
vraie sur tous les dépôts qui consomment ce skill : ce qui fonde l'exception
n'est pas une durée, c'est la **nature** de ces tests — ils vérifient
l'intégrité de sources typées, sans DB ni dev server, donc sans le coût et les
dépendances d'une suite comportementale.

Contrainte de rédaction : ne remplacer un chiffre par aucun autre chiffre, ni
par une fourchette. Le § Étape 3.5 s'appuie sur ce chiffre pour conseiller de
relancer « en cas de doute » — cette recommandation doit survivre à la
reformulation, portée par autre chose qu'une durée.

⛔ Ne pas modifier le **comportement** de `/send` : ni la sélection, ni le
nombre d'exécutions, ni les trois issues de son contrat. Ce ticket est
éditorial.

⚠️ `commands/send.md` est consommé par plusieurs dépôts. Vérifier qu'aucun test
d'un autre dépôt n'assert sur la chaîne `< 5 s` avant de la retirer — un test de
forme qui la cite deviendrait rouge ailleurs, hors de portée de ce cycle.

## Portée

| Fichier | Geste |
|---|---|
| `commands/send.md` | les deux énoncés chiffrés, reformulés — **rien d'autre** |
| `specs/skill-65.md` | marquer l'escalade « finding 10 » traitée, **par l'outil** (`backlog escalations close SKILL-65 --which "E1 (finding 10)" --by SKILL-75 --date <jour>`) |

⛔ Hors portée : la D4 de `specs/skill-65.md` (spec livrée, non réécrite — cette
spec-ci porte la levée), la composition du filet, et l'exclusion éventuelle de
`sdd-preflight-coherence.test.js`.

## Tests

1. `commands/send.md` ne contient plus la chaîne `< 5 s` (ni variante chiffrée
   équivalente) dans les deux passages visés. Mutation qui doit rougir :
   réintroduire un chiffre de durée.
2. La justification qualitative est présente aux **deux** endroits (Étape 0 et
   Étape 3.5) — pas seulement au premier. Mutation qui doit rougir : n'en
   corriger qu'un.
3. Non-régression de comportement : le contrat à **trois issues** de l'Étape 0
   (verte / sélection vide / rouge) et celui de l'Étape 3.5 sont intacts. Ce
   ticket ne touche qu'à la prose de justification.

⚠️ Un test de forme sur `commands/send.md` existe déjà
(`__tests__/commands-shape-coherence.test.js`) : l'étendre plutôt que d'ouvrir
un fichier. Le suffixe `-coherence` est requis (garde de symétrie de SKILL-65).

## Vérification

1. `npm test` entièrement vert.
2. `git diff` sur `commands/send.md` : seules les lignes de justification ont
   bougé — aucune commande, aucun bloc de code.
3. Le texte livré est vrai **sur un dépôt à 4 fichiers comme sur celui-ci** : le
   dire explicitement dans le rapport, c'est le critère qui a motivé l'arbitrage.
4. `node tools/backlog/backlog.mjs escalations` : « finding 10 » de SKILL-65
   n'est plus listée parmi les ouvertes.
