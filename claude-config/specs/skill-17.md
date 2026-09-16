---
id: SKILL-17
title: convention palier « candidat » + classification projet/global (CLAUDE.md global)
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: think
  review: light
  matured: 2026-07-26
---

# SKILL-17 — palier « candidat » + classification projet/global

## Problème

Le méta-loop (`/reflect` = SKILL-18, `/improve-skill` = SKILL-19) a besoin d'un
**substrat** que ces skills ne fournissent pas eux-mêmes : (1) un moyen d'accumuler
des observations de friction **à bas seuil** entre deux passes de réflexion, et (2)
un endroit où la friction **à saveur globale** se **pool** pour que le récurrent
cross-projet franchisse le seuil ≥2.

La mémoire actuelle a 4 types (`user`/`feedback`/`project`/`reference`), tous des
faits **durables distillés**. Deux trous :

- Pas de palier **candidat** pour une friction brute pas encore assez mûre pour être
  une règle — donc on ne capture rien tant que ce n'est pas déjà une leçon.
- Pas de **routage projet/global à la capture** : la mémoire est par dossier-projet
  par défaut, donc une friction globale vue une fois par projet lit comme n=1 partout
  et ne s'accumule jamais.

## Décision

Étendre la convention mémoire dans `~/.claude/CLAUDE.md` (§ mémoire) — **prose
uniquement, pas de code**. Deux ajouts :

### 1. Palier `candidate` (5ᵉ type)

`metadata.type: candidate` — une **observation de friction brute**, capturée en fin
de chunk de travail, pas encore une règle. Corps : une ligne « ce qui a lutté / ce
que l'utilisateur a corrigé / ce que la gate a rattrapé » + un tag de portée.
`/reflect` (SKILL-18) mine les candidats périodiquement : **promeut** le récurrent
(≥2) en `feedback`/`project`, **jette** le bruit n=1. Un candidat est donc éphémère
par nature — il vit jusqu'à la prochaine passe de mine.

### 2. Classification projet/global à la capture

> ⚠️ **Supersédé par SKILL-58** : la destination `global` ci-dessous, décrite par
> dérivation du cwd (« le dossier mémoire de claude-config, son propre
> `projects/<…>/memory/` »), ne résout jamais vers un dossier unique — aucune session
> n'y écrit donc réellement. SKILL-58 fixe la destination `global` à un chemin
> absolu, `$HOME/.claude/memory/candidates/` (CLAUDE.md, § Mémoire ; `commands/reflect.md`).
> Le reste de cette section (palier, tag à la capture, heuristique) reste correct.

Chaque candidat est tagué **`project`** ou **`global`** au moment où il est écrit :

- **`project`** → dossier mémoire du **projet courant**
  (`~/.claude/projects/<projet>/memory/`). Friction sur le code/les specs de CE projet.
- **`global`** → **pool global unique** = le dossier mémoire de **claude-config**
  (son propre `projects/<…>/memory/`). Friction sur *la manière de travailler
  partout* (un skill global, un workflow, une convention). Les candidats globaux
  s'y accumulent au même endroit → le seuil ≥2 peut se déclencher (le scan
  cross-projet lui-même est SKILL-20, v2).

**Heuristique de classement** (read de l'orchestrateur à la capture) : « cette
friction parle-t-elle du code/des specs de CE projet, ou de la façon de bosser ? ».
Le mineur (`/reflect`) peut **re-router** après coup si un candidat « projet » se
répète ailleurs.

Rester **terse** : ce texte est chargé à chaque session.

## Portée

- `~/.claude/CLAUDE.md`, § mémoire — ajouter le palier `candidate` à la liste des
  types + la règle de classification projet/global + où vit chaque portée. S'insérer
  dans la prose existante sans la réécrire.

**Ne touche pas** : le format de frontmatter des mémoires durables, `MEMORY.md`, les
4 types existants (on en ajoute un 5ᵉ, on n'en modifie aucun).

## Hors scope

- **`/reflect` et `/improve-skill`** eux-mêmes (SKILL-18, SKILL-19) — ce ticket ne
  pose que la convention qu'ils consommeront.
- **Le scan cross-projet** (SKILL-20, v2) — ici on garantit juste que les candidats
  globaux **s'accumulent au même endroit**, pas qu'on les parcourt.

## Tests

**Aucun test automatisé** : le livrable est de la **prose de convention** dans
`CLAUDE.md`, hors du périmètre du suite de forme `commands-shape-coherence` (qui ne
scanne que `commands/*.md`). Introduire un test de forme sur `CLAUDE.md` serait de
l'infra nouvelle, hors scope. La **vérification est la gate de revue** (`review:
light` — un relecteur vierge contrôle complétude + cohérence de la convention) + la
relecture. C'est un ticket doc assumé : review-lourd, test-léger.

## Vérification

- Relecture de cohérence : la convention se tient seule, les 5 types restent
  mutuellement exclusifs et clairs, la règle projet/global est actionnable.
- ⚠️ **Environnement claude-config** : worktrees hors arborescence, `node_modules/`
  gitignoré → `npm install` préalable si des tests de forme génériques tournent au
  `/send`.

**Dépend de** : rien (fondation du méta-loop).
