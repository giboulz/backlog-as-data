---
id: SKILL-167
title: Le CLI backlog sait poser ou retirer le champ epic: d'un ticket existant
type: ticket
status: wont
priority: should
---

# SKILL-167

## Problème

Le rattachement d'un ticket à un épic, c'est-à-dire le champ `epic:` de son
frontmatter, ne peut être posé qu'à la création (`new <ID> --epic <e>`). Le verbe
`set` n'accepte que `status`, `title` et `blockedBy`. Or le frontmatter ne se mute
que par l'outil, jamais à la main : un ticket créé sans `--epic` reste donc
**orphelin pour toujours**.

Constaté le 2026-10-02 sur whereismycard, à la revue du backlog : les tickets
ROLES-29 à ROLES-38 (en maturation, plan « couverture du mapping ») n'ont pas
`epic: ROLES`. L'état d'un épic dans `/admin/planning` est calculé à partir de ses
seuls membres déclarés par `epic:` (`lib/admin/roadmap-status.ts`, `resolveEpics`).
L'épic ROLES, démarré le 2026-10-01, s'affiche donc « Terminée » alors que
10 tickets restent à faire.

Pour le constater, filtrer `tickets[]` de `backlog.json` sur `epic === "ROLES"`,
puis comparer avec les ids préfixés `ROLES-`.

Le même trou empêche de **détacher** un ticket d'un épic, ou de le déplacer vers
un autre.

Note de domicile : le livrable est le CLI backlog. Sa source vit dans `backlog-cli`
(github.com/giboulz/backlog-cli), et son bundle est installé dans
`~/.claude/tools/backlog/`. Ticket ouvert ici sur demande de l'utilisateur ; le
domicile est à confirmer à la maturation.

## Décision

Ticket **déménagé** le 2026-10-02 : le livrable est le CLI backlog, dont la source
canonique est `backlog-cli`. Repris là-bas en **BLG-14** (`specs/blg-14.md`), seul
ticket vivant sur ce sujet. Celui-ci passe en `wont` : aucun commit
`feat(SKILL-167)` n'atterrirait jamais sur le `main` de ce dépôt.

## Portée

_(à remplir)_

## Hors-scope

_(à remplir)_

## Tests

_(à remplir)_

## Vérification

_(à remplir)_
