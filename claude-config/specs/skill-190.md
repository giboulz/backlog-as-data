---
id: SKILL-190
title: Push vers main de /fastship et /deploy : limite de temps longue (hook pre-push)
type: ticket
status: maturing
priority: should
---

# SKILL-190

## Problème

> Relire SKILL-196 (mode snapshot de `deploy.mjs`) avant de maturer : le push y est `X:refs/heads/main` et non `HEAD:main`.

Ouvert le 2026-10-20 par la maturation de `whereismycard` CICD-01, qui pose un
hook git `pre-push` bloquant : sur tout push vers `main`, il joue
`npm run lint:ratchet` puis `npm run build` — ≈ 2 min en CI (cliquet 58 s,
build 65 s ; `gh run view <id> --json jobs` dans `whereismycard`), sans doute
plus sous Windows. Le hook s'exécute **dans** l'appel `git push`.

Or `/fastship`, `/deploywithchangelog` et l'Étape 4.1 de `/deploy` (pipeline
historique, sans `flow.json`) lancent `git push origin HEAD:main` dans un appel
shell au premier plan, au plafond par défaut de 120 s. Le hook le dépasse :
l'appel est tué pendant le hook et le push avorte. `commands/deploy.md`,
Étape 0.2, reconnaît déjà que build + E2E « dépasse le plafond d'un appel
shell au premier plan ». Moyen de constat :
`grep -n "git push" ~/.claude/commands/fastship.md ~/.claude/commands/deploywithchangelog.md ~/.claude/commands/deploy.md`.

Sous `flow.json` (CICD-04), `/deploy` délègue à `tools/flow/deploy.mjs`, lancé en
`run_in_background` : non concerné.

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
