---
id: SKILL-97
title: Methode de maturation en regle path-scopee et degraissage du CLAUDE.md global
type: ticket
status: shipped
priority: should
kind: feature
blockedBy: SKILL-96
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-02
---

# SKILL-97 — Sortir la méthode de maturation du préambule

## Problème

Le `CLAUDE.md` global est chargé intégralement au démarrage de **toutes** les
sessions, tous projets confondus. Constats (commandes rejouables) :

```bash
tr -d '\r' < ~/.claude/CLAUDE.md | wc -c    # 20537 octets
wc -l < ~/.claude/CLAUDE.md                  # 357 lignes
```

La documentation officielle vise **moins de 200 lignes par CLAUDE.md** et dit
explicitement qu'une entrée qui est une procédure multi-étapes, ou qui ne concerne
qu'une partie du code, doit aller en skill ou en règle path-scopée
(<https://code.claude.com/docs/en/memory>, § « Write effective instructions »).

Découpage du fichier par sous-section :

```bash
awk '/^## |^### |^#### /{if(n)printf "%6d  %s\n",b,n; n=$0; b=0} {b+=length($0)+1} END{printf "%6d  %s\n",b,n}' ~/.claude/CLAUDE.md
```

- `### Méthode de maturation : sept contrôles` — 3 526 o
- `#### Refermer une escalade E1` — 935 o
- `### Choix du modèle à la maturation` — 2 350 o
- `## Migrations Drizzle` — 2 234 o
- `### Environnement de test — node_modules` — 1 867 o

Soit **6 811 o (33 %) qui ne servent qu'au geste de maturation**, et 10 912 o (53 %)
de contenu conditionnel au total.

Le coût n'est pas d'abord le token : c'est l'observance. Preuve — la conversation
whereismycard `claude/seo-release-pages-improvement-2c60ad` (30-31 août) tourne
**après** l'atterrissage des contrôles ([SKILL-91](skill-91.md) le 28,
[SKILL-93](skill-93.md) le 29). Ils étaient donc chargés, et l'utilisateur y écrit
quand même : « on a encore des clauses de spec fausses qui créent une escalade ».
Être chargé n'est pas être appliqué.

Deux sections sont conditionnelles au point d'être contredites là où elles
s'appliquent : `## Migrations Drizzle` vise un seul projet
(`ls ~/*/drizzle.config.ts` → whereismycard uniquement), et ce projet **surcharge**
la règle dans son propre `CLAUDE.md` (section intitulée « surcharge le CLAUDE.md
global »). `### Environnement de test` dit lui-même que son mode d'emploi opératoire
vit désormais dans `prompts/impl-same.md` et `prompts/impl-cross.md`.

## Décision

**La méthode de maturation part dans une règle path-scopée**, pas dans un skill : le
geste se fait aussi hors skill, et une règle se déclenche sans invocation.

Cible : `~/.claude/rules/maturation.md`, frontmatter `paths: ["specs/**/*.md"]`,
portant les sept contrôles, le rituel de fermeture d'escalade E1 et l'échelle de
choix du modèle. Le global n'en garde qu'un pointeur.

Mécanisme vérifié en session le 2026-09-02, dans un projet **autre** que celui où vit
la règle (`backlog-cli`), avec une règle **user-level** et un glob **relatif au
projet** :

- Read d'un fichier qui matche → la règle est injectée. **Oui.**
- Write d'un fichier neuf qui matche → **non**, le déclencheur est la lecture.

Le second point ne bloque pas le cas d'usage : `backlog new` écrit `specs/<id>.md`
à la création (`lib/backlog/cli.ts`, dépôt `backlog-cli`), donc la spec existe et est
lue avant d'être maturée.

Réserve : le CLI npm local est en 2.1.101 alors que la documentation cite des
correctifs sur les règles path-scopées jusqu'à 2.1.239 ; le test a tourné dans le
runtime du client desktop. À rejouer si le client change.

Le dégraissage du reste (Drizzle, environnement de test, anti-patterns de test qui
citent des chemins mono-projet) fait partie du même ticket.

## Portée

### 1. Créer `rules/maturation.md`

Nouveau fichier `~/.claude/rules/maturation.md`, frontmatter YAML :

```yaml
---
paths:
  - "specs/**/*.md"
---
```

Il reçoit, déplacés **à l'identique** depuis `CLAUDE.md` (pas de réécriture de
fond dans ce ticket) :

| Section déplacée | octets |
|---|---:|
| `### Méthode de maturation : sept contrôles avant d'écrire une spec` | 3 523 |
| `#### Refermer une escalade E1 : le diagnostic de méthode` | 935 |
| `### Choix du modèle à la maturation` | 2 350 |

Commande de constat (à rejouer avant d'implémenter, les chiffres bougent) :

```bash
cd ~/.claude
awk '/^## |^### |^#### /{if(n)printf "%6d  %s\n",b,n; n=$0; b=0} {b+=length($0)+1} END{printf "%6d  %s\n",b,n}' CLAUDE.md | tr -d '\r'
```

**Le mécanisme des règles path-scopées — comportement d'une dépendance tierce,
donc moyen cité** (contrôle 7, dans sa rédaction issue de
[SKILL-96](skill-96.md)) :

- Source normative : <https://code.claude.com/docs/en/memory>, § *Path-specific
  rules* — « Path-scoped rules trigger when Claude reads files matching the
  pattern, not on every tool use », et § *Organize rules with `.claude/rules/`*
  pour `~/.claude/rules/` au niveau utilisateur.
- Constat en session, le 2026-09-02, dans un projet **autre** que celui où vit la
  règle (`backlog-cli`), avec un glob **relatif au projet** : une sonde
  `~/.claude/rules/zz-glob-probe.md` portant `paths: ["specs/**/*.md"]` s'est
  injectée **au Read** de `specs/blg-01.md` ; une seconde sonde
  (`paths: ["specs/probe-*.md"]`) **ne s'est pas** injectée au `Write` d'un
  fichier neuf qui matche, mais s'est injectée au `Read` du même fichier.
  **Déclencheur = lecture, pas écriture.**
- Pourquoi ça ne troue pas le cas d'usage : `backlog new` écrit `specs/<id>.md`
  à la création (`lib/backlog/cli.ts`, dépôt `backlog-cli`), donc la spec existe
  et est lue avant d'être maturée.
- ⚠️ Réserve à réécrire dans le ticket si elle a changé : le CLI npm local était
  en 2.1.101 (`claude --version`) quand la documentation citait des correctifs
  sur les règles path-scopées jusqu'à 2.1.239. Le constat ci-dessus a été fait
  dans le runtime du client desktop.

### 2. `CLAUDE.md` — ce qui part, ce qui reste

- Sous `## Workflow obligatoire (SDD)`, les trois sections déplacées sont
  remplacées par un **pointeur impératif** de quelques lignes nommant
  `~/.claude/rules/maturation.md` et disant qu'il se charge à l'ouverture d'une
  spec. Le pointeur ne **résume pas** les contrôles : un résumé deviendrait un
  second domicile, et c'est exactement ce que ce ticket supprime.
- `## Migrations Drizzle` (2 234 o) : réduit aux trois lignes non négociables
  (entrée `_journal.json` obligatoire ; `db:generate` sûr seulement si
  l'historique de snapshots est maintenu ; le check de `/deploy`). Le détail du
  cas divergent reste chez le seul projet concerné —
  `ls ~/*/drizzle.config.ts` ne rend que `whereismycard`, dont le `CLAUDE.md`
  porte déjà une section intitulée « surcharge le CLAUDE.md global ».
- `### Environnement de test — node_modules` (1 867 o) : réduit à l'invariant
  (« vérifier avant de présumer ») plus le renvoi vers `prompts/impl-same.md` et
  `prompts/impl-cross.md`, que la section désigne **elle-même** comme domicile
  du mode d'emploi opératoire depuis SKILL-25.
- `## Règles de test` : les trois règles restent ; les **listes de chemins
  mono-projet** citées en anti-pattern (`app/api/magic/decks/…`,
  `db/repo/decks.ts`) partent, la règle se suffisant sans elles.

### 3. Plafonds (`__tests__/skill-size-ceiling-coherence.test.js`)

- **`PLAFOND_CLAUDE_MD` baisse.** C'est le seul motif de baisse admis par la
  doctrine du fichier — « du contenu a RÉELLEMENT quitté le fichier », dans le
  commit qui l'en sort. Précédent explicite : la re-mesure à la baisse du
  2026-08-24 (SKILL-54), qui a sorti quatre corps de sections conditionnelles de
  `commands/sdd-run-ticket.md` vers `steps/*.md` en laissant un pointeur. Ce
  ticket est le même geste appliqué à `CLAUDE.md`. Nouvelle valeur **mesurée
  après** la sortie, jamais estimée avant, et **sans marge**.
- **`PLAFOND_RULES` naît avec le dossier.** Le fichier prescrit lui-même qu'un
  plafond naisse **avec** la surface qu'il garde (cf. le commentaire de
  `PLAFOND_STEPS`) : sans lui, `rules/` devient le nouveau déversoir, et le
  bénéfice de ce ticket s'annule au troisième contenu qu'on y pousse. Il couvre
  le dossier entier, pas le seul `maturation.md` — même forme que
  `PLAFOND_PROMPTS`, et pour la même raison : un second fichier déposé demain
  entrerait sinon hors plafond, en silence.

### 4. Tests de forme (`__tests__/commands-shape-coherence.test.js`)

**Treize `it()` sont ancrés sur `CLAUDE_FILE = 'CLAUDE.md'`** (constat :
`grep -n "it(\`\${CLAUDE_FILE}" __tests__/commands-shape-coherence.test.js`).
Douze portent sur la méthode déplacée (contrôles 1 à 7, comptage, contiguïté,
rituel D3) : ils sont **re-pointés** sur le nouveau fichier, assertions
inchangées. Le treizième est traité au § Tests.

## Hors-scope

- **La rédaction des sept contrôles, du rituel D3 et de l'échelle modèle.** Ce
  ticket **déplace**, il ne réécrit pas. Toute retouche de fond est un ticket à
  part — sans quoi un déplacement et un changement de sens arrivent dans le même
  diff, et la revue ne peut plus distinguer l'un de l'autre.
- **Les specs livrées qui citent « Méthode de maturation »** — `skill-93.md`,
  `skill-94.md`, `skill-95.md`, `skill-96.md` (constat :
  `grep -rln "Méthode de maturation" ~/.claude --include=*.md`). Traces
  historiques, non réécrites.
- **Le skill `/mature`** ([SKILL-98](skill-98.md)) et la mise en caduc de
  `/mature-epic` ([SKILL-99](skill-99.md)).
- **Les `CLAUDE.md` des projets** (whereismycard, personal-hub, cockpitLean) :
  leurs livrables vivent dans leurs dépôts, donc leurs tickets aussi.
- **`prompts/impl-*.md`** : la section `node_modules` réduite y **renvoie** déjà,
  elle n'y ajoute rien.

## Tests

### Re-pointés — les douze `it()` de la méthode

Lignes 2570, 2598, 2621, 2651, 2676, 2701, 2740, 2762, 2783, 2805, 2839, 2862 au
moment d'écrire. Leur **cible** change (`CLAUDE.md` → `rules/maturation.md`),
leurs **assertions** ne changent pas. ⚠️ Le déplacement doit rougir avant d'être
fait : jouer la suite après avoir sorti la section de `CLAUDE.md` et **avant** de
re-pointer les tests — les douze doivent échouer sur `corpsMaturation` qui rend
`null`. Un déplacement qui laisse les tests verts signifie qu'ils lisent encore
l'ancien fichier.

### Invalidé et remplacé — le treizième

`${CLAUDE_FILE} porte la méthode de maturation SOUS "## Workflow obligatoire
(SDD)", pas sous "## Backlog"` (ligne 2547) devient **faux par construction** :
la méthode ne sera plus dans `CLAUDE.md`. Il est remplacé par **deux** assertions
qui gardent ensemble ce que lui gardait seul :

1. `rules/maturation.md` porte le titre `### Méthode de maturation` — la section
   existe bien à sa nouvelle adresse. ⚠️ Mutation qui doit rougir : renommer le
   titre.
2. `rules/maturation.md` porte un frontmatter avec `paths:` incluant un glob qui
   matche `specs/`. ⚠️ Mutation qui doit rougir : retirer le frontmatter — sans
   lui la règle se charge **inconditionnellement**, ce qui annule tout le
   bénéfice du ticket **sans qu'aucune autre assertion ne bouge**.
3. `CLAUDE.md` porte un pointeur nommant `rules/maturation.md`. ⚠️ Mutation qui
   doit rougir : retirer le pointeur — la méthode deviendrait invisible à qui lit
   le seul `CLAUDE.md`.

### Restent verts sans être retouchés — énumération

- La boucle « `${CLAUDE_FILE}` ne contient plus la chaîne `<token>` » (ligne
  2350) : elle asserte des **absences**, que ce ticket ne fait qu'élargir.
- Tous les `it()` de `skill-size-ceiling-coherence.test.js` **autres** que
  `PLAFOND_CLAUDE_MD` : `PLAFOND_SKILL`, `PLAFOND_PROMPTS`, `PLAFOND_STEPS` ne
  sont pas touchés, aucun contenu n'entre ni ne sort de leurs surfaces.
- Tous les tests de `commands/`, `prompts/`, `steps/`, `agents/` : rien n'y est
  déplacé.
- ⚠️ **`PLAFOND_CLAUDE_MD` rougira** tant que sa valeur n'aura pas été
  re-mesurée : c'est attendu, et c'est la preuve exécutable que du contenu est
  bien sorti. Le re-mesurer **après** la sortie, dans le même commit.

### Porteur vivant à vérifier

`commands/backlog.md` cite le plancher effort→modèle (constat :
`grep -rln "plancher" ~/.claude --include=*.md`). S'il **renvoie** au `CLAUDE.md`
pour l'échelle, le renvoi doit désigner `rules/maturation.md`. S'il ne fait que
mentionner le plancher sans renvoi, il est inchangé — trancher en l'ouvrant, pas
de mémoire.

## Vérification

```bash
cd ~/.claude && npm test
```

Unique script du `package.json` de ce dépôt (`{"test": "vitest run"}`).

⚠️ Les worktrees de `claude-config` vivent **hors** de son arborescence
(`~/claude-config-wt/<nom>`) et `node_modules/` y est gitignoré (`.gitignore:40`)
→ `npm install` dans le worktree est un préalable explicite.

Constats de taille, après écriture :

```bash
tr -d '\r' < CLAUDE.md | wc -c                       # doit avoir BAISSÉ
find rules -name '*.md' -exec cat {} + | tr -d '\r' | wc -c
```

Constat fonctionnel — la règle se déclenche bien, et seulement quand il faut :

```bash
grep -A3 '^---' rules/maturation.md | head -5        # le frontmatter paths est là
```
