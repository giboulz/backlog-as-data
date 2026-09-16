---
id: SKILL-32
title: Etape 6.7 : chaque commande de /send porte son propre cd (le cwd n est pas persistant)
type: ticket
status: shipped
priority: should
epic: prompt-hors-skill
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-08-17
---

# SKILL-32

## Problème

L'Étape 6.7 de `/sdd-run-ticket` prescrit `cd "<chemin_worktree>"` **puis** des commandes
`git` nues, et interdit explicitement d'y ajouter `-C` (« ⛔ Ne "corrige" pas les `git`
nus de l'Étape 6.7 en y ajoutant un `-C` »). Le tableau de l'Étape 1.2 énonce la même
règle : « `cd "<chemin_worktree>"` puis `git` nu — Étape 6.7 **uniquement** ».

Cela suppose que le répertoire courant du shell **persiste** d'une commande à l'autre.
Constaté le 2026-08-17 pendant l'intégration de SKILL-30 : il ne persiste pas. Chaque
commande repart de la racine de la session (`Shell cwd was reset to …` après chaque
appel).

Conséquence : un `git` nu exécuté dans une commande **ultérieure** au `cd` vise le dépôt
de la **session**, pas le worktree. En cross-repo, `/send` rebaserait et
fast-forwarderait alors le mauvais dépôt en affichant un succès parfaitement crédible —
exactement la classe de défaut « tout marche, mais dans le mauvais arbre » que le mode
cross-repo existe pour empêcher, et que l'Étape 6.7 prétend justement vérifier.

L'intégration de SKILL-30 n'a tenu que parce que l'orchestrateur a préfixé chaque
commande de son propre `cd`, **en dérogeant à la prose**. Une dérogation qui marche mais
que rien n'inscrit est une consigne adressée à l'attention du prochain lecteur — ce que
le brief de cet épic affirme précisément ne pas tenir.

## Décision

Le `cd` cesse d'être un **état** et devient partie de **chaque** commande : toute commande
de l'Étape 6.7 — y compris celles de `/send` que l'orchestrateur exécute pour lui —
s'écrit `cd "<chemin_worktree>" && <commande>`.

Cette forme est valable dans les **deux** régimes (cwd persistant ou réinitialisé), donc
elle ne fait aucune hypothèse sur l'environnement. Elle est déjà en usage **dans le même
fichier** : l'Étape 5.5 écrit `( cd "$MAIN" && node "$TOOL" hook start … )`. Le correctif
aligne 6.7 sur une forme que le skill emploie ailleurs, il n'en invente aucune.

⚠️ **L'interdiction du `-C` est conservée.** Elle a sa raison : les commandes de 6.7
*constatent* le répertoire dans lequel `/send` va tourner, et un `-C` masquerait
précisément ce qu'elles vérifient. On ne remplace donc pas `cd` par `-C` — on rend le `cd`
**local à la commande**.

La prose qui dit « le `cd` **est** le ciblage » est amendée pour préciser que le ciblage
est le `cd` **de la commande elle-même**, jamais un `cd` antérieur. Le tableau de l'Étape
1.2 est amendé en cohérence.

## Portée

- `commands/sdd-run-ticket.md` **uniquement** :
  - Étape 6.7 : les blocs de commandes et la prose qui les encadre ;
  - Étape 1.2 : la ligne du tableau « deux façons de viser explicitement », qui énonce la
    règle périmée.
- Aucun `-C` ajouté aux commandes de l'Étape 6.7.

## Hors-scope

- **`commands/send.md`** : sa prose reste valable pour l'invocation nominale (shell
  démarré dans le bon arbre, cas same-repo). Le contrat « chaque commande porte son `cd` »
  est porté par l'**appelant**, c'est-à-dire l'Étape 6.7. Durcir `/send` lui-même est un
  autre ticket, s'il s'avère nécessaire.
- La compression du skill (SKILL-27) : ce ticket **corrige** un garde-fou faux, il n'en
  retire aucun. Ne pas en profiter pour couper de la prose.
- Les autres `cd` du skill : l'Étape 5.5 est déjà à la bonne forme, l'Étape 0 des
  templates concerne le shell d'un sous-agent (autre processus, autre régime) et avertit
  déjà de préfixer.

## Tests

Dans `__tests__/commands-shape-coherence.test.js` (165 tests, déjà indexé sur la
structure du skill). Chaque assertion porte en commentaire la mutation qu'elle attrape —
convention déjà en usage dans `__tests__/impl-templates-coherence.test.js`.

- **Toute ligne invoquant `git` dans un bloc `bash` de l'Étape 6.7 porte, dans la même
  ligne, soit `cd "<chemin_worktree>" &&`, soit `-C`.** Mutation attrapée : reposer un
  `git` nu sur un `cd` antérieur.
- **Aucune ligne de l'Étape 6.7 ne consiste en un `cd` seul** (le `cd` d'état, celui qui
  a produit le défaut). Mutation attrapée : réintroduire la forme à deux temps.
- **Le tableau de l'Étape 1.2 ne présente plus « `cd` … puis `git` nu » sans dire que le
  `cd` est local à la commande.** Mutation attrapée : corriger 6.7 en laissant l'Étape
  1.2 énoncer l'ancienne règle — deux passages du même fichier en désaccord.
- **L'interdiction du `-C` à l'Étape 6.7 est toujours présente.** Mutation attrapée :
  « simplifier » en remplaçant les `cd` par des `-C`, ce qui ferait perdre la
  vérification.
- Les blocs `bash` modifiés restent syntaxiquement valides (l'assertion F2 existante,
  `bash -n` placeholders substitués, couvre déjà ce cas — vérifier qu'elle les prend).

## Vérification

`npm test` vert, dont les 165 tests de `commands-shape-coherence.test.js`.

⚠️ `claude-config` place ses worktrees **hors** de son arborescence et `node_modules/` y
est gitignoré : `npm install` est un préalable **explicite** dans le worktree, pas un
no-op (cf. `CLAUDE.md` § environnement de test).
