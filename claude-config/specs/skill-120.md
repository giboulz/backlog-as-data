---
id: SKILL-120
title: Etape 6.6.5 : deleguer l'ecriture de l'escalade a un sous-agent re-ancre
type: ticket
status: shipped
priority: must
exec:
  model: opus
  effort: high
  review: light
  matured: 2026-09-11
---

# SKILL-120 — L'Étape 6.6.5 délègue son écriture à un sous-agent ré-ancré

## Problème

Ce ticket **traite l'escalade E1 (finding 1) de [SKILL-119](skill-119.md)**, fermée
le 2026-09-11 avec l'issue (b) retenue. L'entrée `### E1 (finding 1)` de cette
spec porte le constat et l'arbitrage ; ce qui suit ne le redit pas, il en part.

En résumé exécutable : le garde du harnais refuse une écriture dont la cible est
**sous le répertoire du checkout de base** et hors du worktree de la session
courante. SKILL-119 a réparé l'**Étape 6.5** (le correcteur se ré-ancre par
`EnterWorktree`), mais l'**Étape 6.6.5** demande à l'**orchestrateur** — pas à un
sous-agent — d'écrire l'escalade dans `<WORKTREE_IMPL>` puis de la committer :

> **Où** : la spec du ticket (`<ABSOLUTE_SPEC_PATH>`), résolue dans
> `<WORKTREE_IMPL>` — jamais dans un checkout live. **En append dans le corps** […]

En mode `same-repo`, `<WORKTREE_IMPL>` vaut `<racine>/.claude/worktrees/agent-*` :
la géométrie refusée. Le cycle reste donc bloqué **une étape plus loin** qu'avant
SKILL-119, dès qu'une revue produit au moins un `escaladé — E1` ou `E3`.

**Ce que ça coûte, précisément** : l'escalade n'est écrite nulle part et meurt avec
la session — c'est-à-dire exactement la condition 3 (« Péremption ») que l'Étape
6.6.5 existe pour empêcher. Le cycle n'a alors plus aucun artefact durable de
l'arbitrage qu'il demandait.

⚠️ **Ce chemin n'a jamais été exercé.** L'escalade de SKILL-119 a bien été écrite
et commitée — mais depuis un cycle **`cross-repo`**, où le garde ne mord pas. Aucun
cycle `same-repo` avec escalade n'a été joué depuis le durcissement du harnais.

## Décision

Quatre décisions, chacune avec son motif.

### D1 — La délégation est **inconditionnelle en `same-repo`**, et le `cross-repo` garde l'écriture directe

En `cross-repo`, `<WORKTREE_IMPL>` est `$HOME/<slug>-wt/<id>` — un **autre dépôt**,
hors arborescence de base : le garde n'y mord pas, et `EnterWorktree` **refuserait**
cette cible (son schéma exige « a worktree under `.claude/worktrees/` of the same
repository »). Déléguer y serait à la fois inutile et impossible.

En `same-repo`, la délégation s'applique **sans condition** — jamais « tenter
l'écriture puis se rabattre ». Deux raisons :

1. rejouer par un autre acteur un effet qui vient d'être refusé est précisément le
   geste que le corpus interdit (`prompts/impl-same.md`, § « Si tu te trouves
   bloqué ») ;
2. un prédicat « le garde va-t-il mordre ? » n'est pas calculable sans écrire : il
   dépend de l'ancrage de la session, pas seulement du mode.

**Coût assumé, nommé** : une session `same-repo` qui n'est **pas** ancrée sur un
worktree (lancée depuis le checkout de base, sur une branche non-`main`) verrait
son écriture directe passer. Elle paiera quand même un spawn. C'est le prix du
déterminisme, et il ne tombe que sur les cycles qui escaladent.

### D2 — Le sous-agent reçoit le texte par **fichier**, jamais dans son prompt

L'orchestrateur **compose** l'entrée d'escalade (c'est le jugement, il lui reste :
§ Étape 6.6.5, trois sources et leurs listes d'éléments requis), l'écrit dans un
fichier **hors de tout dépôt**, et ne passe au sous-agent que le **chemin**.

Motif : un texte passé en prose dans un prompt se fait reformuler. Le contrat de
l'escalade est d'être **verbatim** — c'est un artefact d'arbitrage, pas un résumé.
Un `cat` de fichier ne paraphrase pas. Le dispositif est celui, déjà en place, du
`<CHEMIN_RAPPORT>` des relecteurs en dosage `deep` (§ Étape 6.3).

⛔ **Le suffixe du chemin est NEUF à chaque exécution** (horodatage, PID ou aléa),
pour la raison exacte qui le prescrit chez `<CHEMIN_RAPPORT>` : une reprise du même
ticket après un arrêt ne doit jamais retomber sur un fichier d'une tentative
antérieure. Ce n'est pas une valeur de spec — c'est une donnée d'exécution.

### D3 — Un agent-def **dédié**, pas `general-purpose`

Le sous-agent est `sdd-escalade`, un **septième** agent-def généré, sur le modèle
exact de `sdd-reviewer` (identité + `tools` + corps + builder + writer).

Motif : sa liste `tools:` doit **contenir `EnterWorktree`**, et c'est la seule
chose qui rend le geste jouable. SKILL-119 a mesuré qu'un allowlist d'agent-def est
**terminal** — `ToolSearch select:EnterWorktree` rend `No matching deferred tools
found` à un agent qui ne l'a pas. S'appuyer sur `general-purpose`, dont ce dépôt ne
contrôle ni ne teste l'inventaire, remettrait la garantie hors de portée de la
suite de tests.

Sa liste est **son propre littéral**, jamais un alias de `SHARED.tools` ni de
`REVIEWER_SHARED.tools` — c'est le piège que SKILL-119 vient de désamorcer, et le
rouvrir par la bande serait une régression immédiate.

### D4 — L'échec de la délégation **arrête le cycle et publie le texte**

Si le spawn échoue, si le sous-agent ne peut pas se ré-ancrer, ou si la
vérification de l'orchestrateur ne retrouve pas le commit : **STOP**, et
l'orchestrateur **publie l'entrée d'escalade en entier dans la conversation**, en
disant qu'elle n'a pas pu être écrite et où le fichier se trouve.

Motif : une escalade non écrite **et** non affichée est le mode de défaillance que
toute cette étape existe pour fermer. Un repli qui perd le texte serait pire que
l'absence de repli.

## Portée

1. **`tools/agent-defs/generate.mjs`** — ajouter, sur le modèle **exact** de
   `REVIEWER` / `REVIEWER_SHARED` / `buildReviewerDef` / `writeReviewerDef` :
   - `ESCALADE` — identité : `name: sdd-escalade`, `description`, `model`,
     `effort`. Réglage **épinglé** (même motif que le relecteur, SKILL-23) : la
     tâche est mécanique, elle ne doit hériter ni du modèle ni de l'effort de la
     session orchestratrice ;
   - `ESCALADE_SHARED` — `tools` en **littéral propre**, contenant `EnterWorktree`,
     `ToolSearch`, `Read`, `Edit`, `Write`, `Grep`, `Glob`, `Bash`. ⛔ **Sans
     `Agent`** (il ne spawne rien) et **sans** aliaser `SHARED.tools` ni
     `REVIEWER_SHARED.tools` (D3) ;
   - `buildEscaladeDef(shared = ESCALADE_SHARED)` et `writeEscaladeDef(...)`,
     mêmes signatures et même contrat d'idempotence que leurs jumeaux relecteur.

2. **`agents/sdd-escalade.md`** — artefact **généré**, jamais édité à la main
   (il porte le sentinel « GÉNÉRÉ … NE PAS ÉDITER À LA MAIN ») :

   ```bash
   node tools/agent-defs/generate.mjs
   ```

   Attendu : ce fichier apparaît ; les **six** agent-defs existants ne bougent pas.

3. **`prompts/escalade.md`** — mode d'emploi **neuf** du sous-agent, lu par lui,
   sur le modèle des quatre `prompts/*.md` existants. Il porte au minimum :
   - le **préchargement** du schéma : `ToolSearch` avec `select:EnterWorktree`
     AVANT tout appel, et le classement d'une `InputValidationError` en **erreur
     d'appel** (corriger et rejouer), distinct d'un refus ;
   - le ré-ancrage `EnterWorktree({path: <sa ligne Worktree>})`, puis la
     confirmation par `git rev-parse --show-toplevel` ;
   - l'**arrêt** si `EnterWorktree` est absent de sa liste d'outils — pas de repli,
     même arbitrage qu'en SKILL-111 ;
   - la lecture du fichier d'escalade et son **append verbatim** — ⛔ interdiction
     de résumer, reformuler, réordonner ou compléter ;
   - le placement : sous `## Escalades (D10)` du corps, section **créée seulement
     si absente**, entrée en `###` — jamais `##`, jamais `####` ;
   - ⛔ **jamais le frontmatter**, jamais un checkout live ;
   - le commit scopé à la seule spec, et le rendu du **SHA** produit ;
   - l'interdiction d'invoquer `/send` ou `/deploy`.

4. **`commands/sdd-run-ticket.md`, § Étape 6.6.5** — le **« Comment »** se scinde
   en deux régimes explicites (D1) :
   - `cross-repo` → les deux commandes `git -C "<WORKTREE_IMPL>" add|commit`
     actuelles, **inchangées** ;
   - `same-repo` → calcul de `<CHEMIN_ESCALADE>` (hors de tout dépôt, suffixe neuf,
     D2), écriture du texte composé dedans, puis un bloc d'appel
     `<!-- APPEL:escalade -->` avec sa **liste de substitutions FERMÉE**
     (`<TICKET-ID>`, `<WORKTREE_IMPL>`, `<ABSOLUTE_SPEC_PATH>` résolu dans ce
     worktree, `<CHEMIN_ESCALADE>`, `<TAG_ESCALADE>`), `run_in_background: false`,
     **sans `isolation`** ;
   - puis, **dans les deux régimes**, la vérification par l'orchestrateur
     (ci-dessous, § Vérification) et le **STOP publiant** de D4.

5. **Plafonds de taille** — `__tests__/skill-size-ceiling-coherence.test.js`. Ce
   ticket ajoute un `prompts/*.md` **entier** et fait grossir `commands/`. Les
   constantes concernées se rehaussent **avec la valeur que l'instrument affiche**,
   re-mesurée **après** rédaction définitive :

   ```bash
   npx vitest run skill-size-ceiling
   ```

   ⛔ Ne jamais calculer un plafond par delta, ni en annoncer un avant de l'avoir
   mesuré. ⚠️ Un plafond rehaussé reste **dans** cette portée : ce n'est pas de la
   portée conventionnelle (critère 3 non rempli — réduire le texte est une
   alternative réelle).

## Hors-scope

Chacun par sa raison, pas par omission.

- **Les trois sources de déclenchement de l'Étape 6.6.5** (registre · première
  passe · constat d'orchestrateur) et leurs listes d'éléments requis — **inchangées**.
  Ce ticket déplace **l'écriture**, pas la composition ni le déclenchement.
- **Le carve-out de l'Étape 6.2** qui fait passer un dosage `none` par 6.6.5 —
  **inchangé**, et la délégation y fonctionne telle quelle : elle ne lit ni le
  dosage ni le registre.
- **L'Étape 6.5 et son correcteur** — réparés par SKILL-119, pas retouchés ici.
- **`prompts/impl-same.md` et `prompts/impl-cross.md`** — SKILL-119 les a tranchés
  (le premier corrigé, le second constaté juste). Aucun des deux n'est le mode
  d'emploi de ce nouveau sous-agent.
- **`SHARED.tools` et `REVIEWER_SHARED.tools`** — ne pas y toucher. Le nouveau def
  a son propre littéral (D3).
- **Le prédicat du garde lui-même**, et la variante d'unification des modes —
  instruits et écartés par SKILL-119, § Correction attendue.
- **Le `git status` du checkout live** (`specs/skill-69.md`, `file-history/`)
  observé pendant le cycle de SKILL-119 — sans rapport, appartient à une autre
  passe.

## Tests

Tous dans des fichiers **existants**, nommés d'après leur sujet. ⛔ Rien dans
`__tests__/skill-size-ceiling-coherence.test.js`, réservé aux plafonds.

**`__tests__/agent-defs-coherence.test.js`** — domicile des agent-defs :

1. `buildEscaladeDef()` produit un contenu **identique** à `agents/sdd-escalade.md`
   sur disque (même contrat disque↔générateur que les six autres).
2. `ESCALADE_SHARED.tools` **contient** `EnterWorktree` et `ToolSearch`.
3. `ESCALADE_SHARED.tools` **ne contient pas** `Agent`.
4. `ESCALADE_SHARED.tools` n'est **pas** l'objet `SHARED.tools`, ni
   `REVIEWER_SHARED.tools` — assertion qui rougit si quelqu'un ré-aliase.
5. `agents/sdd-escalade.md` porte le **sentinel** de génération.
6. Non-régression, par **énumération** et non par « inchangé » : les listes
   `tools:` des cinq `sdd-impl-*.md` et de `sdd-reviewer.md` sont exactement
   celles d'aujourd'hui, `sdd-reviewer.md` **sans** `EnterWorktree`.

**`__tests__/escalation-wiring-coherence.test.js`** — domicile du câblage de 6.6.5 :

7. la section 6.6.5 prescrit, **en `same-repo`**, un bloc `<!-- APPEL:escalade -->`
   et nomme `sdd-escalade` comme `subagent_type`.
8. ce bloc est spawné **sans `isolation`** — la chaîne `isolation` n'y figure pas.
9. la section 6.6.5 conserve, **en `cross-repo`**, les commandes
   `git -C "<WORKTREE_IMPL>" add|commit`.
10. la section 6.6.5 prescrit le **STOP publiant** de D4 : un échec fait afficher
    l'entrée en entier.
11. `prompts/escalade.md` existe, contient `select:EnterWorktree`, contient
    `EnterWorktree`, et interdit explicitement l'écriture dans le frontmatter.
12. `prompts/escalade.md` prescrit l'append **verbatim** (la chaîne qui l'exige est
    présente).

**Non-régression explicitement énumérée** — les assertions déjà présentes dans
`escalation-wiring-coherence.test.js` restent **vertes sans modification**, et le
ticket doit le constater plutôt que le supposer : « 6.6.5 existe strictement entre
6.6 et 6.7 », « déclenchement seulement sur E1/E3 », « interdit la section et le
commit vides », « E2 non concernée », « escalade sur la spec elle-même = cas
nominal », « l'interdit d'E1 borne l'implémenteur, pas l'orchestrateur », « écriture
dans `<WORKTREE_IMPL>` », « jamais le frontmatter ». La dernière et l'avant-dernière
sont les seules exposées au changement : la cible reste `<WORKTREE_IMPL>` dans les
deux régimes, c'est **l'acteur** qui change.

⛔ **Borner chaque assertion de prose au fichier nommé**, par lecture directe —
jamais par un grep du dépôt : cette spec-ci cite les chaînes concernées pour les
décrire, et un test qui balaierait `specs/` rougirait sur le document qui explique
le mécanisme.

## Vérification

Dans l'ordre, **depuis le worktree du ticket**, jamais le checkout live.

**Étape 0 — `node_modules`.** Les worktrees de `claude-config` vivent en
`$HOME/claude-config-wt/<id>`, hors de l'arborescence du dépôt, et `node_modules/`
y est gitignoré. Constater avant d'installer :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

**Étape 1 — régénération idempotente.**

```bash
node tools/agent-defs/generate.mjs
git diff --exit-code -- agents/
```

Exit non nul = les artefacts ne sont pas à jour. Attendu au premier passage :
`agents/sdd-escalade.md` créé, les six autres intacts (`git status` le montre).

**Étape 2 — suite complète.**

```bash
npm test
```

Pas de `typecheck` dans ce dépôt : son `package.json` n'expose que `test`.

**Étape 3 — plafonds, mesurés et non estimés.**

```bash
npx vitest run skill-size-ceiling
```

Rouge → reporter **la valeur affichée**, avec la ligne de commentaire datée que ce
fichier exige.

**Étape 4 — le mécanisme de bout en bout : non automatisable, et pas encore
exercé.** Aucun test ne peut se faire spawner sans `isolation` puis se ré-ancrer.
La preuve est le **prochain cycle `same-repo` réel dont la revue produit au moins
un `escaladé — E1` ou `E3`** : l'orchestrateur doit en ressortir avec

```bash
cd "<RACINE_CIBLE>" && node "$HOME/.claude/tools/backlog/backlog.mjs" escalations
```

qui **liste** l'escalade, et un commit `docs(<TICKET-ID>): escalade …` dans
`<WORKTREE_IMPL>`.

⚠️ **Le cycle de SKILL-119 ne vaut pas cette preuve** : son escalade a été écrite
en `cross-repo`, c'est-à-dire par le chemin que ce ticket ne modifie pas.

⚠️ Ce ticket vit dans `claude-config`. Le lancer **depuis une session ouverte sur
`claude-config`** serait un cycle `same-repo` — donc, tant que SKILL-120 n'est pas
livré, le mode où une escalade de sa propre revue ne pourrait pas s'écrire. Le
maturer et l'implémenter **cross-repo**, depuis un autre dépôt.
