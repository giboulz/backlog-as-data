---
id: SKILL-138
title: decidedAt extrait par la premiere date du corps, pas la date de decision (extractDecidedAt)
type: ticket
status: maturing
priority: should
kind: bug
---

# SKILL-138

## Symptôme

Constaté le 2026-09-17 en relisant SKILL-136 : `backlog.json` porte
`decision.decidedAt: "2026-09-16"` pour `SKILL-137`, alors que
`specs/skill-137.md` § Caduc date l'arbitrage réel du **2026-09-17**
(« traité sur place le 2026-09-17 »).

Cause mécanique : `extractDecidedAt` (générée dans
`tools/backlog/backlog.mjs`, source `lib/backlog/decision-extract.ts` du
dépôt `backlog-cli`) rend la **première** date `YYYY-MM-DD` trouvée dans le
corps de la spec — pas nécessairement celle de la décision. Le corps de
`specs/skill-137.md` s'ouvre sur « Constaté le 2026-09-16 en implémentant
SKILL-136 », une date d'**observation du symptôme**, antérieure à la date
de l'arbitrage écrite plus bas dans le même fichier.

⚠️ **Cross-repo.** Le correctif de `extractDecidedAt` vit dans
`lib/backlog/decision-extract.ts`, source canonique du dépôt `backlog-cli` —
`tools/backlog/backlog.mjs`, ici, n'en est que le bundle **généré**
(`npm run backlog:install`), jamais une copie à éditer. Ce ticket est ouvert
dans `claude-config` parce que c'est ici que le symptôme et la donnée
(`backlog.json`, `specs/skill-137.md`) ont été observés, mais le livrable
attendu (la fonction corrigée) n'atterrira jamais sur le main de ce dépôt :
la maturation devra le router vers un `BLG-NN` dans `backlog-cli`, ou a
minima confirmer explicitement que le correctif reste ici (peu probable, vu
que la fonction n'y est pas source).

## Cause racine

_(à remplir)_

## Correction attendue

_(à remplir)_

## Portée

_(à remplir)_

## Tests

_(à remplir)_

## Vérification

_(à remplir)_
