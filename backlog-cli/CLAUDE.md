# backlog-cli — instructions du projet

Ce dépôt est la **source canonique** du CLI de backlog global. Le bundle installé en
`~/.claude/tools/backlog/backlog.mjs` en est un artefact **généré** (`npm run
backlog:install`), jamais une copie à éditer.

Les instructions globales (`~/.claude/CLAUDE.md`) s'appliquent intégralement — SDD,
backlog-as-data, identifiants `SCOPE-NN`, règles de test. Ce fichier ne porte que ce
qui est **propre à ce dépôt** et qu'un rédacteur de spec ne peut pas deviner.

## Où vivent les choses

| Ce qu'on ajoute | Où | Piège |
|---|---|---|
| La **ligne d'aide** d'un verbe | `lib/backlog/adoption-readme.ts` (`CHEATSHEET`) | ⛔ **pas** dans `lib/backlog/cli.ts` : `cli.ts` ne fait qu'`import { CHEATSHEET }` et la rendre. Une spec qui écrit « `cli.ts` (`help`) » dans son § Portée est fausse — c'est l'escalade E1 (finding 5) de [BLG-08](specs/blg-08.md) |
| Le **câblage** d'un verbe (parsing des drapeaux, dispatch) | un `lib/backlog/<verbe>-cli.ts` dédié | `cli.ts` dépasse déjà les 800 lignes du `CLAUDE.md` global : la règle « découper **avant** d'y ajouter » s'applique dès le prochain verbe. Modèles en place : `epic-cli.ts`, `self-update-cli.ts`, `escalations-cli.ts` |
| La **logique** d'un verbe (pure, sans I/O de CLI) | un `lib/backlog/<verbe>.ts` | son `__tests__/backlog/<verbe>.test.ts` dans le **même commit** |
| L'**ordre** des ids | `byCodeUnit` (`lib/backlog/snapshot.ts`) | point unique, pour des diffs git stables cross-OS. Ne pas recoder un comparateur inline |
| La lecture d'un **frontmatter** | `parseTicketFile` / `discoverTickets` (`lib/backlog/ticket-frontmatter.ts`) | ⛔ pas de regex ad-hoc sur `id:` : le parseur partagé applique `stripQuotes` et filtre `type: ticket`. Contourner les deux a déjà produit deux régressions (BLG-03 finding 4, BLG-08 findings 3 et 6) |

## Invariants du CLI

- **Le script n'invente jamais une date.** Tout verbe qui écrit une date la reçoit d'un
  `--date <YYYY-MM-DD>` explicite (`mature`, `escalations close`). Jamais de
  `new Date()`.
- **Un drapeau inconnu, un drapeau valué sans valeur, ou un positionnel superflu font
  échouer la commande** — jamais de valeur inventée ni de token avalé en silence
  (INFRA-33, BLG-05, BLG-06).

## Tests

`__tests__/backlog/coherence.test.ts` est **exclu du run par défaut** — voir le
commentaire de `vitest.config.ts`. Ce n'est pas un test du CLI mais un test de
cohérence propriétaire d'un repo **hôte** : il lit `process.cwd()/specs` et
`process.cwd()/backlog.json`, qui n'existent pas ici sous la forme attendue. Un
`npm test -- coherence` rend donc « No test files found » et **exit 1** : ce n'est pas
un échec de cohérence, c'est l'absence de fichier à jouer.

## Déploiement

`.claude/deploy.md` déclare `## Deploy: push` — `/send` est la livraison complète
(hooks `merge` + `ship` puis `git push`). Il n'y a **pas** de `/deploy` sur ce projet.
