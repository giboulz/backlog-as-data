---
id: SKILL-189
title: /cloture : une copie de .claude/suivi/ dans un worktree est jetable par construction
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-20
---

# SKILL-189

## Symptôme

`/cloture` refuse d'archiver une session de `whereismycard` : « Ce qui bloque
l'archivage : les 4 fichiers de .claude/suivi/ dans ce worktree. Copie-les dans
D:\whereismycard\.claude\suivi\ s'ils doivent survivre, ou confirme qu'ils sont
jetables ». Le cas revient à chaque clôture : constaté le 2026-10-20, 7 des 16
worktrees de `whereismycard` portent une copie de `.claude/suivi/` (`ls
<worktree>/.claude/suivi` sur chaque ligne de `git -C D:/whereismycard worktree list`).

## Cause racine

Deux faits, chacun constatable :

- `/suivi` n'écrit **jamais** dans un worktree : tous ses gestes d'écriture visent
  `<chemin_main>/.claude/suivi/` (`commands/suivi.md`, Étape 0, D9 — grep
  `chemin_main>/.claude/suivi`).
- L'app desktop copie les fichiers ignorés du checkout principal dans le worktree
  qu'elle crée. Dans `D:/whereismycard/.claude/worktrees/lucid-wu-4095ed`, tout
  `.claude/suivi/` porte le mtime 2026-10-19 08:01:33, une seconde après la création
  du dossier du worktree (08:01:32), à côté de `.claude/settings.local.json` copié au
  même instant (`ls -la --time-style=full-iso`, `stat -c %w`).

Donc une copie de `.claude/suivi/` dans un worktree est un instantané figé à la
création, jamais une donnée produite par la session : la version vivante est celle du
checkout `main`. Le garde « fichiers ignorés qui seraient perdus » de `/cloture`
(`commands/cloture.md`, sous-commande `ignores` de l'outil) ne connaît pas ce fait et
la traite comme une perte possible.

## Correction attendue

Le verbe `ignores` de `tools/cloture/cloture.mjs` (SKILL-187) rend aujourd'hui
`lost` pour ces copies : un plan que `main` a fait avancer « diffère », un plan
rangé depuis dans `_termines/` est « absent du checkout principal » (D4, règles 4
à 6 de `specs/skill-187.md`). Or `lost` bloque l'archivage.

**D1 — Un nouveau verdict, `suivi-copy`, non bloquant.** Une entrée dont le chemin
relatif (barres normalisées) vaut `.claude/suivi` ou commence par `.claude/suivi/`
rend `{ issue: "suivi-copy", detail: "copie du plan /suivi — la version vivante est
dans le checkout principal" }`.

**D2 — Le chemin seul décide, jamais le disque.** Comme `regenerable` (D5 de
SKILL-187) : aucun `lstat`, aucune comparaison avec le principal, aucun parcours.
Motif : `/suivi` n'écrivant jamais dans un worktree, une copie qui diffère ou que
le principal n'a plus n'est pas pour autant une donnée de la session — conditionner
le verdict à l'existence du plan dans le principal rebloquerait justement le cas
d'un plan rangé dans `_termines/` ou supprimé depuis.

**D3 — Sa place dans l'ordre de D4.** Règle 2, juste après `regenerable` et avant
`link` : elle ne lit pas le disque, elle passe donc avant toute règle qui le lit.
Les règles suivantes de D4 sont inchangées et gardent leur ordre relatif (`link`,
`identical`, `lost`, `error` deviennent 3 à 8). Un fichier rencontré **pendant le
parcours** d'un dossier (D6 de SKILL-187) suit aussi D1 : un dossier `.claude/`
replié par git qui contient `suivi/` ne rend pas `lost` à cause d'elle.

**D4 — Le motif est relatif à la racine du dépôt.** `a/.claude/suivi/x` ne matche
pas (ce n'est pas le dossier que `/suivi` adresse : `<chemin_main>/.claude/suivi/`).
Dans un worktree de `claude-config`, l'index global de `/suivi` vit sous `suivi/`
à la racine (`tools/suivi/render.mjs`, commentaire ligne 43 : `<home>/.claude/suivi/`)
— il n'est pas visé, et reste soumis aux règles existantes.

**D5 — Le récap de `/cloture`.** `suivi-copy` rejoint la liste des verdicts qui ne
bloquent pas (`commands/cloture.md`, § Archivage, condition 2 : « `regenerable`,
`link` et `identical` ne bloquent pas »), avec sa raison en une proposition. Le
récap ne la nomme pas ligne par ligne, comme les autres non-bloquants.

Hors scope : empêcher la copie à la création du worktree (`.worktreeinclude` côté
`whereismycard`), qui relève du dépôt hôte.

## Portée

1. `tools/cloture/cloture.mjs` — D1 à D4 : un prédicat de chemin (sur le modèle de
   `isRegenerable`, sans le fusionner avec la constante `REGENERABLE` : ce n'est
   pas un régénérable) appelé dans `judge` juste après le test `isRegenerable` ;
   la JSDoc d'`ignoreVerdict` qui énumère les valeurs d'`issue` gagne
   `suivi-copy`.
2. `commands/cloture.md`, § Archivage, condition 2 — D5. Grep :
   `grep -n "regenerable" commands/cloture.md` rend les deux porteurs (la phrase des
   non-bloquants, et rien d'autre à ce jour) ; chacun est mis à jour.
3. `specs/skill-187.md` (`shipped`, compte rendu daté) — bandeau de supersession
   d'une ligne en tête de **D4**, nommant SKILL-189 ; la table n'est pas réécrite.
4. `__tests__/cloture-coherence.test.js` — les cas ci-dessous, dans les `describe`
   existants d'`ignoreVerdict` (sans git) et de `main ignores` (dépôt temporaire).

Constat des porteurs : `grep -rn "regenerable\|'identical'" tools commands docs
specs __tests__ -l` — à la maturation : `tools/cloture/cloture.mjs`,
`commands/cloture.md`, `__tests__/cloture-coherence.test.js`, les specs livrées
SKILL-158 et SKILL-187 (`shipped`, non réécrites hors du bandeau du point 3), et
`tools/rebase/regen-generated.mjs` + `__tests__/rebase-regen-coherence.test.js`,
homonymes sans rapport (classement des conflits de rebase) et non touchés. Aucun
ticket `todo`/`wip` ne cite ces verdicts.

Non-régression — restent verts sans retouche : tous les cas `i…` existants de
`cloture-coherence.test.js` (i1 à i7b, i8 à i11b), aucun ne plaçant d'entrée sous
`.claude/suivi` (`grep -n "\.claude/suivi" __tests__/cloture-coherence.test.js` ne
rend rien à la maturation).
Les verbes `agents` et `roots` ne sont pas touchés.

## Tests

Dans `__tests__/cloture-coherence.test.js` :

- **ignoreVerdict, sans git :**
  - `.claude/suivi/`, `.claude/suivi`, `.claude/suivi/plan.json`,
    `.claude/suivi/_termines/x.json` → `suivi-copy`, **que le principal ait le
    fichier, une version différente, ou rien** (trois états montés), et avec
    `main: null` (le principal non résolu ne la change pas : D2).
  - Ne matchent pas, gardent leur verdict actuel : `a/.claude/suivi/x.json`,
    `.claude/suivi.md`, `.claude/suivis/x`, `suivi/x.json` — un fichier absent du
    principal y rend `lost`.
  - Ordre (D3) : une entrée `.claude/suivi` qui est un lien symbolique rend
    `suivi-copy`, pas `link` (lien posé en `junction`, comme i2 et i6b).
  - Parcours (D6) : un dossier `.claude/` présent dans le principal, contenant côté
    worktree `suivi/plan.json` absent du principal et `settings.local.json`
    identique → `identical` ; avec en plus un `brouillon.md` absent du principal →
    `lost` dont le `detail` nomme `brouillon.md` seul.
- **main ignores, dépôt temporaire :** le cas rapporté — un worktree portant
  `.claude/suivi/` (4 fichiers, dont un absent du principal et un différent), à
  côté de `.env.local` identique → code 0, ligne « ignorés lus », aucune ligne
  `lost` ni `error`, une ligne `.claude/suivi/` en `suivi-copy`.

Les tests doivent rater avant l'implémentation (`suivi-copy` n'existe pas).

## Vérification

- `npm install` dans le worktree d'implémentation (préalable explicite de
  `CLAUDE.md` global pour `claude-config-wt/*`), puis
  `npx vitest run __tests__/cloture-coherence.test.js`, puis la suite complète
  `npm test`.
- Constat sur le cas réel, lecture seule : depuis
  `D:/whereismycard/.claude/worktrees/lucid-wu-4095ed`,
  `node <worktree>/tools/cloture/cloture.mjs ignores --repo .` rend
  `.claude/suivi/` en `suivi-copy` (avant : `lost`).
