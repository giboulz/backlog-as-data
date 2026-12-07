---
id: SKILL-182
title: /sdd-run-ticket consomme freshness : l'implémenteur ne lit plus une spec périmée du worktree de session
type: ticket
status: maturing
priority: should
---

# SKILL-182

## Problème

Suite de SKILL-179 (§ Hors-scope, choix de l'utilisateur du 2026-10-18).
`/sdd-run-ticket` passe à l'implémenteur `Spec (absolu) : <ABSOLUTE_SPEC_PATH>`,
c'est-à-dire l'`absoluteSpecPath` de `preflight resolve` calculé sur la racine de
la session (`commands/sdd-run-ticket.md`, blocs `APPEL:impl-same` /
`APPEL:impl-cross`). `prompts/impl-same.md` lui dit d'ouvrir ce chemin tel quel,
parce que l'homonyme de son propre worktree « peut être périmé ». Mais quand c'est
le worktree **de session** qui est en retard sur `main` (une spec amendée sur
`main` entre la maturation et le lancement, ou un ticket frère livré entre-temps),
l'implémenteur lit une spec périmée. Constaté avant `/reflect` du 2026-10-18
(candidats « spec amendée invisible à l'implémenteur », 2026-08-29, et « spec
périmée par un ticket frère entre maturation et lancement », 2026-10-17).

SKILL-179 ajoute à `resolve` le champ `freshness` (`behindMain`) : ce ticket le
fait consommer par `/sdd-run-ticket`. Le fichier est à son plafond de taille
(`PLAFOND_SKILL`) : la maturation dira quoi retirer ou relever.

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
