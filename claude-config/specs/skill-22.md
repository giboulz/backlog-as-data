---
id: SKILL-22
title: Câbler exec.effort sur le reasoning réel des sous-agents (générateur d'agent-defs par palier + test cohérence + wiring /sdd-run-ticket)
type: ticket
status: shipped
priority: should
kind: feature
exec:
  model: opus
  effort: think-hard
  review: deep
  matured: 2026-07-31
---

# SKILL-22 — Câbler `exec.effort` sur le reasoning réel des sous-agents

## Problème

Aujourd'hui `exec.effort` (`think` / `think-hard` / `ultrathink`) est **décoratif**
pour l'implémenteur SDD : `/sdd-run-ticket` spawne le sous-agent via l'outil `Agent`,
qui **ne prend pas** de paramètre d'effort — la valeur est seulement **injectée en
prose** dans le prompt (« calibre ta profondeur de réflexion sur … »). Le seul champ
du triplet qui a un effet **mécanique** sur le sous-agent est `model`. Le « curseur
reasoning » du ticket n'actionne donc rien.

Vérifié (doc officielle `code.claude.com/docs/en/sub-agents.md`) : le reasoning
effort d'un sous-agent se fixe **uniquement** via le champ `effort:` du frontmatter
d'un fichier `.claude/agents/*.md` (valeurs `low|medium|high|xhigh|max`, « overrides
session effort »). Il n'existe **pas** de paramètre d'effort par appel de l'outil
`Agent` — contrairement à `model`, qui, lui, est un override par appel.

## Décision

1. **Un jeu d'agent-defs maigres, un par palier de reasoning officiel** :
   `agents/sdd-impl-{low,medium,high,xhigh,max}.md`. Frontmatter **seul** (`name`,
   `description`, `effort`, `tools`) — **pas** de duplication du prompt SDD, qui
   reste **inline** dans `/sdd-run-ticket` (`prompt: <PROMPT_TEMPLATE>`).
2. **Ces fichiers sont des artefacts GÉNÉRÉS** par un générateur unique
   (`tools/agent-defs/generate.mjs`) : source = la **liste des paliers** + le
   **frontmatter partagé** (déclarés une fois). Chaque fichier porte un sentinel
   « GÉNÉRÉ — NE PAS ÉDITER À LA MAIN ». Un **test de cohérence** régénère en mémoire
   et **diffe** contre le disque (échoue si édition manuelle ou dérive). Même pattern
   que `backlog.json` / `migrations-coherence`.
3. **`/sdd-run-ticket` mappe `exec.effort` → palier → `subagent_type`** :
   `sdd-impl-<palier>`, en **gardant `model` en override par appel**. L'injection
   prose de l'effort peut rester en complément (redondance inoffensive) mais n'est
   plus le mécanisme porteur.
4. **Shim de mapping ancien→officiel** (temporaire, jusqu'au renommage d'enum dans
   `backlog-as-data`) : `none→low`, `think→medium`, `think-hard→high`,
   `ultrathink→max`. `xhigh` n'est pas atteignable via l'ancien vocab (normal).

## Portée

- **Design retenu : 5 fichiers** (un par palier), `model` libre en override par appel.
  Justification : la doc officielle dit que l'override `model` par appel « takes
  precedence over the definition's model » → seul le champ `model` est remplacé,
  l'`effort` du frontmatter **survit**. La composition est donc attendue.
  - ⚠️ **Le check de composition runtime ne peut PAS tourner en cours de session** :
    le registre d'agent-types se charge **au démarrage**, aucun sous-agent ne peut
    charger un type qu'il vient de créer. Ce n'est donc **pas** un préalable que
    l'implémenteur exécute. La composition se **confirme à la première vraie run de
    `/sdd-run-ticket` en session fraîche, post-merge** (observer le modèle réel du
    transcript de l'implémenteur vs son effort).
  - **Fast-follow si ça ne compose pas** : bascule sur une **matrice modèle×effort**
    (haiku exclu : 2×5 = 10 fichiers), le générateur émet alors la matrice. Ticket
    séparé, non bloquant pour celui-ci.
- **Créé** : `tools/agent-defs/generate.mjs` (le générateur).
- **Généré** : `agents/sdd-impl-{low,medium,high,xhigh,max}.md` (ou la matrice).
- **Modifié** : `commands/sdd-run-ticket.md` — Étape 5 : mapping `exec.effort` →
  `subagent_type`, `model` conservé en override par appel.
- **Tests** : `__tests__/agent-defs-coherence.test.js`,
  `__tests__/effort-mapping-coherence.test.js`.

## Hors-scope

- **Renommer l'enum `EXEC_EFFORTS`** en nomenclature officielle et **retirer haiku**
  de `EXEC_MODELS` → chantier **`backlog-as-data`** séparé (source de la CLI, repo
  publié). C'est lui qui permettra de **retirer le shim** du point 4.
- **Gate de revue** (relecteurs épinglés) → **SKILL-23** (réutilise ce générateur).
- Brancher `effort` par un **paramètre d'appel** de l'outil `Agent` : non offert par
  le harness (raison d'être des agent-defs).

## Tests

Cas explicites (chaque fonction exportée testée) :

- **`generate.mjs` — `buildAgentDefs(tiers, shared)`** :
  - émet exactement un fichier par palier de la liste ;
  - chaque contenu porte `effort: <palier>`, le `tools:` partagé, le sentinel ;
  - **idempotent** : deux appels produisent une sortie byte-identique.
- **Test de cohérence `agent-defs-coherence`** : le contenu **sur disque** de chaque
  `agents/sdd-impl-*.md` est **égal** à la sortie du générateur → sinon échec (édition
  manuelle / dérive détectée).
- **`mapEffortToTier(effort)`** (le shim) : `none→low`, `think→medium`,
  `think-hard→high`, `ultrathink→max` ; valeur inconnue → **erreur explicite** (pas
  de fallback silencieux).
- **`tierToSubagentType(tier)`** : `high→"sdd-impl-high"`, etc. ; palier inconnu →
  erreur.
- **`writeAgentDefs(dir, tiers, shared)`** (l'effet de bord, invoqué par le CLI) :
  - écrit **un fichier par palier** dans le `dir` fourni, contenu **égal** à
    `buildAgentDefs` ; crée le dossier au besoin (`mkdir -p`) ;
  - le **dossier cible par défaut** (`AGENTS_DIR`, exporté) résout vers
    `<racine-repo>/agents` — **falsifiable** : retirer un `'..'` du calcul (bug de
    chemin qui ferait écrire dans `tools/agents/`) doit faire **rougir**. Le test de
    cohérence ne couvre PAS ce mécanisme (il relit des fichiers déjà committés contre
    la fonction pure, sans jamais écrire) — d'où ce test dédié.

## Vérification

- `npm install` (worktree `claude-config` hors arborescence, `node_modules` gitignoré
  — préalable explicite, cf. CLAUDE.md global) puis `npm test` (vitest) **vert**.
- Relecture manuelle : Étape 5 de `commands/sdd-run-ticket.md` lit bien
  `exec.effort`, mappe, et passe `subagent_type` + `model` par appel.
- **Confirmation runtime différée** (ne bloque pas la livraison) : à la première run
  `/sdd-run-ticket` en session fraîche après merge, vérifier que le modèle réel du
  transcript de l'implémenteur == le `model` demandé (preuve que l'override compose
  avec le `subagent_type` porteur d'effort). Sinon → fast-follow matrice.
