---
id: SKILL-23
title: Gate de revue épinglée à un modèle/effort fort et fixe (agent-def sdd-reviewer indépendant de la session)
type: ticket
status: shipped
priority: should
kind: feature
exec:
  model: sonnet
  effort: think
  review: light
  matured: 2026-07-31
---

# SKILL-23 — Gate de revue épinglée à un modèle/effort fort et fixe

## Problème

La gate de revue de `/sdd-run-ticket` (Étape 6.3) spawne les relecteurs vierges en
`subagent_type: general-purpose` **sans paramètre `model`** → ils **héritent du
modèle et de l'effort de la session orchestratrice**. La **puissance** de la revue
est donc un **effet de bord** d'un réglage sans rapport (le modèle de la session au
moment où la gate tourne), pas une décision.

Mesuré sur les 127 agents de revue de juillet : 69 % opus / 22 % sonnet / 9 % fable —
`meta.model` absent sur 108/127 (85 % héritent). Ça « marche » aujourd'hui **parce
que** les sessions tournent surtout sur opus. Le jour où `/send` est lancé depuis une
session sonnet, une revue `deep` tombe **silencieusement** à sonnet. Rien ne le
rattrape.

## Décision

**Épingler les relecteurs à un réglage fort FIXE, indépendant de la session.**

- Un agent-def `agents/sdd-reviewer.md` figé : `model: opus`, `effort: high`, émis par
  le **même générateur** que SKILL-22 (une entrée « spéciale » dans la liste générée,
  même sentinel + test de cohérence).
- Étape 6.3 de `commands/sdd-run-ticket.md` : spawner `subagent_type: "sdd-reviewer"`
  au lieu de `general-purpose` sans modèle → la puissance de revue ne dépend plus de
  la session.
- **Le dosage reste le NOMBRE d'yeux** (`review: none|light|deep` → 0/1/3),
  **inchangé**. On dose le volume, pas le QI. **Pas** de champ `review.model` /
  `review.effort` par ticket : la revue vierge a intérêt à être *systématiquement*
  forte.

## Portée

- **Modifié** : `tools/agent-defs/generate.mjs` (SKILL-22) — ajouter l'entrée
  `sdd-reviewer` (`model: opus`, `effort: high`) à la liste générée.
- **Généré** : `agents/sdd-reviewer.md`.
- **Modifié** : `commands/sdd-run-ticket.md` — Étape 6.3 : `subagent_type:
  "sdd-reviewer"` ; retirer l'héritage implicite (le relecteur ne prend plus le
  modèle de session).
- **Test** : le test de cohérence de SKILL-22 couvre aussi `agents/sdd-reviewer.md`.

## Hors-scope

- Champs `review.model` / `review.effort` par ticket : **rejetés par design** (la
  revue se dose en nombre, pas en puissance).
- Toute la mécanique implémenteur (paliers `sdd-impl-*`, mapping effort) → **SKILL-22**
  (dont ce ticket dépend : le générateur doit exister).

## Tests

- **Générateur** : émet `agents/sdd-reviewer.md` avec `model: opus`, `effort: high`,
  le sentinel ; idempotent.
- **Cohérence** : le test `agent-defs-coherence` inclut `sdd-reviewer.md` (disque ==
  sortie générateur).
- **Non-régression du dosage** : `review: light` → 1 relecteur, `deep` → 3, `none` →
  0 (inchangé) — vérifié au niveau de la lecture du dosage, indépendamment du type
  d'agent spawné.

## Vérification

- `npm install` puis `npm test` (vitest) **vert**.
- Relecture manuelle : Étape 6.3 de `commands/sdd-run-ticket.md` spawne bien
  `sdd-reviewer` et ne lit plus le modèle de session ; le dosage (nombre) est
  intact.
- **Dépend de SKILL-22 mergé** (le générateur + les agent-defs doivent exister sur
  `main` avant de lancer ce ticket).
