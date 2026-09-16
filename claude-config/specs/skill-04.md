---
id: SKILL-04
title: Durcir le test de forme : portee F1, exclusions F2, minuscules F3, vocabulaires F4, et personne ne lance npm test
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: think-hard
  review: deep
  matured: 2026-07-21
---

# SKILL-04 — Durcir le test de forme

⚠️ **Ticket réécrit le 2026-07-21** après l'audit « angles morts ». Sa version
initiale ne portait que trois restes de [[SKILL-03]] ; l'audit a montré que le
problème est plus large et d'une nature précise :

> **Le test de forme protège le mieux là où le risque est le plus faible, et pas du
> tout là où il est le plus fort.**

Il valide les blocs courts et triviaux, et exclut les blocs longs qui embarquent la
vraie logique. Ce n'est pas un défaut d'implémentation — [[SKILL-03]] a fait ce que
sa spec demandait — c'est un défaut de **conception du filet**.

## Le constat, chiffré

| Fichier | Lignes bash exclues de F2 |
|---|---|
| `commands/sdd-run-ticket.md` | **47 / 52** (6 blocs sur 10) |
| `commands/send.md` | **43 / 51** (6 blocs sur 13) |
| `commands/worktree-clean.md` | 5 / 8 |

Les 21 tests « skipped » de `npm test` sont **exactement** ces exclusions.

Et le coup de grâce : le bloc `commands/sdd-run-ticket.md:253-271` — celui du
**Défaut 2 historique**, la localisation du checkout `main` dont l'échec était
silencieux — est **exclu**, parce qu'il contient `<TICKET-ID>`. Le test écrit pour
fermer cet angle mort exclut le lieu du crime.

## D1 — F2 : la granularité d'exclusion est fausse

**Cause.** Un seul placeholder suffit à retirer **tout** le bloc. Les blocs longs en
contiennent presque toujours un.

**Piste.** Exclure au niveau de la **ligne**, pas du bloc : substituer les
placeholders connus par une valeur inerte plausible (ex. `PLACEHOLDER`) avant de
passer le bloc à `bash -n`, plutôt que de renoncer au bloc entier. La syntaxe
shell redevient vérifiable et les placeholders cessent d'être une porte de sortie.

⚠️ **Limite à documenter, pas à contourner** : les blocs contenant un programme
`node -e '…'` de 17-20 lignes ne seront jamais validés au-delà du shell — `bash -n`
ne parse pas le JS d'une chaîne. C'est une limite réelle du dispositif ; l'écrire
noir sur blanc vaut mieux que de laisser croire à une couverture.

⚠️ **Invariant à poser** : toute liste d'exclusion doit être **bornée et
justifiée ligne à ligne**. Une liste qui grossit est un test qui rétrécit — c'est
exactement comment `<chemin>` y est entré ([[SKILL-03]], pour contourner
`worktree-clean.md`).

## D2 — F1 ne scanne qu'un répertoire

`COMMANDS_DIR` est figé sur `commands/`. Élargir à tout fichier de **ce repo**
susceptible d'être rendu comme un skill (au minimum `commands/**`, et instruire le
cas d'éventuels `skills/**`).

⚠️ **Ne pas traverser la frontière du repo.** Les skills de `whereismycard`
(`.claude/commands/`, `.claude/skills/`) portent le même défaut — deux occurrences
vivantes y ont été trouvées — mais ils appartiennent à **ce repo-là** : c'est
`INFRA-36` qui les traite, avec sa propre garde. Un test qui scanne un autre repo est
un couplage qu'on ne maintiendra pas.

## D3 — F3 est aveugle aux placeholders minuscules

`CANDIDATE_RE` ne considère que `<[A-Z][A-Z0-9_-]{3,}>`. Sont donc invisibles :
`<chemin_main>`, `<spec_path>`, `<branche_courante>`, `<chemin>`.

**Le cercle vicieux** : ces mêmes tokens sont les clés qui **excluent** un bloc de
F2. Un token est donc simultanément invisible au test censé le déclarer, et
suffisant pour désactiver le test censé lire son bloc.

Second trou : seul `sdd-run-ticket.md` possède une section « Substitutions ».
`send.md`, `sync.md`, `sync-all.md`, `worktree-clean.md` n'en ont aucune, donc leur
contrôle « orphelin » passe **trivialement**.

**Scénario** : une réécriture de `/send` introduit `<chemin_principal>` dans un bloc
qui contient déjà `<branche_courante>`. Le bloc reste exclu de F2, F3 ne voit ni
l'un ni l'autre, aucune section « Substitutions » ne signale l'oubli. L'opérateur ne
résout pas le token, et `git -C <chemin_principal> push origin HEAD:main` s'exécute
dans le worktree courant — le mode de défaillance « mauvais répertoire, sans
erreur », sur l'étape de push.

## D4 — F4 fige un littéral décorrélé de sa source, et ignore 2 vocabulaires sur 3

F4 compare le skill à une constante recopiée `['none','light','deep']`, **jamais** à
`EXEC_REVIEWS`. Et `EXEC_MODELS` (`fable|opus|sonnet|haiku`) comme `EXEC_EFFORTS`
(`none|think|think-hard|ultrathink`), pourtant écrits en dur dans
`commands/backlog.md:45`, ne sont couverts par **aucun** test — ni ici, ni côté
whereismycard (dont les tests vérifient l'enum contre elle-même).

**Scénario** : un ticket ajoute `--effort max` au CLI. `commands/backlog.md` continue
d'annoncer l'ancienne liste, et l'Étape 2 de `sdd-run-ticket.md` **stoppe** tout
ticket maturé avec la nouvelle valeur. Découvert au premier lancement bloqué, sans
message reliant la cause.

⚠️ Vérifié à la main : muter `deep` → `heavy` dans la **prose** de `backlog.md`
laisse F4 vert. Seule la chaîne d'usage littérale est couverte.

**Deux options, à trancher à la maturation :**

- **(a)** couvrir les trois vocabulaires sur la chaîne d'usage (portée honnête,
  faible risque de faux positif) et **renommer les tests** pour qu'ils disent ce
  qu'ils font ;
- **(b)** en plus, un contrôle de non-divergence : aucun de ces mots ne doit
  apparaître dans ces fichiers avec une valeur hors-liste. Plus fort, mais à
  mesurer : la prose légitime risque de le faire hurler.

## D5 — Personne ne lance `npm test`

Aucune section `hooks` dans `settings.json`. `/send` auto-détecte
`__tests__/**/*-coherence.test.ts` — **aucun fichier ne matche ici**. `/deploy`
s'exécute dans le repo projet.

Le seul appelant est « la discipline SDD du sous-agent ». Autrement dit : **le test
le plus important de ce repo n'est exécuté que si un agent pense à le lancer.**

**Scénario** : un ticket `SKILL-NN` modifie `sdd-run-ticket.md` sans lancer
`npm test` (ou le lance avant sa dernière retouche). F1 rougirait, mais personne ne
l'exécute ; le commit part, la gate ne voit qu'un diff markdown qu'un relecteur lit
comme du texte. Découvert au prochain `/sdd-run-ticket` qui plante — ou qui dérive
en silence.

**Piste** : renommer le fichier en `commands-shape-coherence.test.js` ne suffit pas
(`/send` filtre `*-coherence.test.ts`, en TypeScript). Instruire soit l'élargissement
du filtre de `/send`, soit un hook local. ⚠️ Modifier `/send` touche **tous** les
projets : le peser avant.

## Tests

Les tests **sont** le livrable. Discipline non négociable, héritée de la leçon
[[SKILL-03]] :

> Pour **chaque** contrôle modifié ou ajouté, exécuter réellement la mutation qui
> doit le faire rougir, constater le rouge, revenir au vert, et le rapporter.

En particulier : après D1, vérifier que le bloc `sdd-run-ticket.md:253-271` (celui
du Défaut 2 historique) est **effectivement testé** et non plus skippé. C'est le
critère d'acceptation du ticket.

Le nombre de skips doit **baisser** significativement. S'il ne baisse pas, D1 a
échoué, quel que soit l'état du vert.

## Les trois restes de la version initiale

Conservés, moins prioritaires :

- **R1** — les 3 blocs `bash` de `commands/worktree-clean.md` utilisent `<chemin>`
  nu en fin de ligne (`<` et `>` = redirections shell). Dette **préexistante**.
  Quoter les placeholders, puis **retirer** `<chemin>` de la liste d'exclusion.
- **R2** — absorbé par D4.
- **R3** — `npm test` exige un `npm install` préalable (`node_modules/` gitignoré,
  et les worktrees de ce repo sont **hors** de son arborescence, donc rien à
  remonter). Le documenter dans le `CLAUDE.md` de ce repo. Vérifier au passage que
  le prompt de `/sdd-run-ticket` ne présume pas d'un `node_modules` déjà résolvable.

## Hors périmètre

- Le contenu des skills (doctrine, sémantique) : [[SKILL-02]], livré.
- L'attestation de la gate : [[SKILL-06]].
- Les skills de whereismycard : `INFRA-36`, **là-bas**.
