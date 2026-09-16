---
id: SKILL-44
title: preflight : trancher le mode sur le depot, pas sur les chemins
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-21
---

# SKILL-44

## Problème

Rencontré en réel le 2026-08-21, en lançant **BLG-07** depuis une session dont le
répertoire de travail est un **worktree de `backlog-cli`**, sur un ticket qui vit
dans le **main de `backlog-cli`**. `preflight resolve --repo` a rendu :

```
targetRoot   : C:/Users/gibou/backlog-cli
mode         : cross-repo
worktreePath : C:/Users/gibou/claude-config-wt/blg-07     ← convention d'un AUTRE projet
guards.worktreeUnderTarget : false                        ← le garde-fou passe
```

**Rien ne rougit.** Le JSON est bien formé, le garde-fou est satisfait (le chemin
n'est effectivement pas sous `backlog-cli`), et le skill n'a aucune raison de s'en
méfier. Suivi tel quel, il aurait monté le worktree d'un ticket `backlog-cli` dans le
répertoire nommé d'après `claude-config` — un arbre orphelin pour `/worktree-clean`,
et un récap d'Étape 5 dont la ligne `Repo` dit vrai pendant que la ligne `Isolation`
dit faux.

### Le défaut : `mode` se décide sur des chemins, pas sur un dépôt

`resolve` classe en `cross-repo` dès que `sessionRoot !== targetRoot`. Or un
**worktree** d'un dépôt et le **main** de ce même dépôt sont deux chemins pour **un
seul dépôt git**. La comparaison juste est celle du répertoire git commun
(`git rev-parse --git-common-dir`), pas celle des racines de travail.

Tout le reste en découle mécaniquement :

| Étape | Ce qui se passe avec le mode faux | Ce qui devrait se passer |
|---|---|---|
| 4.5 | dérivation d'un `worktreePath` | **sautée** (`worktreePath: null`) |
| 5.7 | worktree monté à la main | **sautée** |
| 6 | agent spawné **sans** `isolation` | `isolation: "worktree"`, worktree attribué par le harnais |
| 6.1 | `locate --worktree` requis | découverte par sonde |

### Ce qui rend le piège atteignable — l'outil y conduit lui-même

Quand la spec n'est pas dans le worktree de la session, `resolve` sort en erreur avec :

> Le ticket existe-t-il ? (backlog list) · Il vit dans un **TROISIÈME repo** ?
> relance avec `--repo <chemin absolu>`.

Or le cas fréquent n'est ni l'un ni l'autre : **le ticket vient d'être créé sur le
main du repo de la session, et le worktree de la session est en retard.** La réponse
juste est « synchronise ton worktree » — que le message ne propose pas. Il oriente
vers `--repo`, qui produit le mode faux.

### Le défaut voisin, volontairement PAS traité ici

Le repli de la dérivation porte un nom de projet en dur :

```js
if (!racineWt) racineWt = path.join(os.homedir(), 'claude-config-wt');
```

Il ne se déclenche que si la cible n'a **aucun** worktree hors de son arborescence —
ce qui est le cas de tout projet à worktrees nichés, comme `backlog-cli`. Mais
`resolve` ne scanne que `sessionRoot` et `$HOME/.claude` : un cross-repo **légitime**
vise donc quasi toujours `claude-config`, pour qui ce repli est **correct**. Le repli
n'est atteignable en pratique que **via `--repo`, c'est-à-dire par le chemin que ce
ticket ferme**. Cf. § Hors-scope.

## Décision

**Le mode se décide sur le dépôt.** `same-repo` si `sessionRoot` et `targetRoot`
partagent le même répertoire git commun ; `cross-repo` sinon.

### 1. La comparaison

Pour chacune des deux racines, résoudre `git -C <racine> rev-parse --git-common-dir`,
puis comparer les deux résultats **normalisés** — chemin absolu, séparateurs POSIX,
casse du lecteur — avec la **même** normalisation que celle déjà employée par
l'outil pour comparer les racines aujourd'hui. Deux worktrees d'un même dépôt rendent
le même `--git-common-dir` ; deux dépôts distincts non.

⚠️ `--git-common-dir` peut rendre un chemin **relatif** (`.git`) selon le cwd et la
version de git : le résoudre en absolu contre la racine passée en `-C` avant de
comparer. Un oubli ici ferait comparer `.git` à `.git` et classerait **tout** en
`same-repo` — l'erreur symétrique, et bien pire que celle qu'on corrige.

**Repli explicite** : si l'une des deux commandes échoue (racine hors dépôt git,
git absent), retomber sur la comparaison de chemins actuelle. Pas de `throw` — le
mode doit rester décidable.

### 1bis. Amendement de `specs/skill-13.md`

Ce changement de critère amende la D3 de `specs/skill-13.md` (`determineMode`,
cas (b) : « différentes → cross-repo »). Ce cas est **faux** depuis ce ticket-ci
(SKILL-44) : le critère prioritaire devient l'égalité du `git dir` commun décrite
ci-dessus, le repli par comparaison de chemins normalisés restant valide dès que
`git dir` est indisponible d'un côté ou de l'autre (§ Décision 1 ci-dessus : « si
**l'une** des deux commandes échoue » — pas seulement quand il l'est des deux
côtés). La D3 d'origine n'est pas réécrite — elle reste ce que le contrat disait
quand le code a été écrit.

Note posée par **SKILL-50** (2026-08-22), qui a rétabli la déixis correcte : c'est
cette spec-ci, SKILL-44, qui amende ; `specs/skill-13.md` ne porte plus qu'un
renvoi vers ici.

### 2. Le message d'erreur cesse d'orienter vers `--repo`

Quand le ticket est introuvable, `resolve` doit d'abord suggérer la cause la plus
fréquente. Nouvelle rédaction, à trois branches au lieu de deux :

- le ticket existe-t-il ? (`backlog list`) ;
- **ton worktree de session est-il à jour ?** Un ticket créé sur `main` après le fork
  de ton worktree y est invisible — `git -C <sessionRoot> merge main --ff-only` ;
- il vit dans un troisième repo ? `--repo <chemin absolu>`.

C'est la moitié du ticket : le défaut de mode n'est atteignable que parce que le
message y conduit.

⚠️ **Décision 2 amendée (SKILL-50, 2026-08-22)** : la commande ci-dessus,
`git -C <sessionRoot> merge main --ff-only`, échoue en pratique — mesurée au banc
d'essai le 2026-08-22 (dépôt jetable, worktree de session portant un
`chore(backlog): new <ID>`, `main` ayant avancé) : **exit 128**,
`fatal: Not possible to fast-forward, aborting.` — dès que le worktree de session
porte un commit local absent de `main`, c'est-à-dire le cas courant (cf. § Escalade
E1.c). La commande retenue, et déjà en vigueur dans `tools/sdd/preflight.mjs`
depuis SKILL-49, est `git -C "<sessionRoot>" rebase main` (mesurée exit 0, commit
local conservé et rejoué). La rédaction d'origine ci-dessus n'est pas supprimée :
elle explique pourquoi le message d'erreur existe.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `tools/sdd/preflight.mjs` | **SKILL-13 / SKILL-14** | la décision de `mode` passe par `--git-common-dir` ; le message d'erreur de `resolve` gagne sa branche « worktree en retard » |
| `__tests__/sdd-preflight-coherence.test.js` | **SKILL-13 / SKILL-14** | cas ajoutés (cf. § Tests) |

**Rien d'autre.** Pas de `commands/sdd-run-ticket.md` : le skill lit déjà le champ
`mode` du JSON et se comporte correctement dans les deux cas — c'est la **valeur**
qui était fausse, pas son traitement. Si l'implémenteur se trouve obligé de toucher
au skill, **arrêter et signaler**.

### ✅ Autorisation écrite

**Donnée ici, explicitement** : SKILL-13 / SKILL-14 autorisent SKILL-44 à modifier
`tools/sdd/preflight.mjs` (décision de `mode`, message d'erreur de `resolve`) et
`__tests__/sdd-preflight-coherence.test.js` (ajout de cas). Restent interdits : le verbe
`locate`, `deriveWorktreePath` (cf. § Hors-scope), `checkSpecOnMain`, et les cas de
test existants — qui doivent rester **verts sans modification**.

⚠️ `tools/sdd/preflight.mjs` est figé `text eol=lf` par `.gitattributes` (SKILL-13 :
un `.mjs` en CRLF fait rapporter à Vitest une fausse `SyntaxError` à l'import ESM).
Ne pas réintroduire de CRLF dans ce fichier.

**Commit scopé, obligatoire** — `--only` sur les deux chemins nommés.
`$HOME/.claude` est un checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **Le repli `claude-config-wt` en dur** dans `deriveWorktreePath`. Écarté à
  l'arbitrage du 2026-08-21 : il n'est atteignable que par le chemin que ce ticket
  ferme, et le corriger obligerait à rouvrir le garde-fou `worktreeUnderTarget`
  (SKILL-09), dont la justification — un worktree niché sous la cible pollue les
  scans de la cible — reste **entièrement valide** pour les vrais cross-repo. À
  rouvrir si un cross-repo vers un troisième dépôt devient un usage réel.
- **`commands/sdd-run-ticket.md`** (§ Portée).
- **La convention de worktree de chaque projet.** Ce ticket ne décide pas où les
  worktrees doivent vivre ; il décide seulement quand il faut en dériver un.

## Tests

Fichier : `__tests__/sdd-preflight-coherence.test.js`, dans le `describe` qui couvre déjà la
décision de mode. Chaque `it` porte en commentaire la mutation qui doit le faire
échouer — D3 (SKILL-03), réaffirmé SKILL-04.

⚠️ Les cas ci-dessous exigent de **vrais dépôts git jetables** (un `main` + un
worktree), pas des chemins fabriqués : `--git-common-dir` ne répond que dans un
dépôt. Les monter dans un répertoire temporaire, et les démonter en fin de test.
**Jamais** contre `$HOME/.claude` ni contre un dépôt réel du poste.

### Le cas qui a produit ce ticket

- **Assertion** : `sessionRoot` = un **worktree** de `R`, `targetRoot` = le **main**
  de `R` → `mode === 'same-repo'`, `worktreePath === null`, `branch === null`.
- **Mutation-témoin** : rétablir la comparaison de chemins → **rouge**. C'est le cas
  vécu sur BLG-07, et il est le cœur du ticket.

### Non-régression — le vrai cross-repo reste cross-repo

- **Assertion** : `sessionRoot` dans le dépôt `A`, `targetRoot` dans un dépôt `B`
  **distinct** → `mode === 'cross-repo'`, `worktreePath` et `branch` non nuls.
- **Mutation-témoin** : comparer les `--git-common-dir` **sans** les résoudre en
  absolu → les deux valent `.git`, tout devient `same-repo` → **rouge**. C'est
  l'erreur symétrique annoncée au § Décision 1, et c'est la mutation qui prouve que
  la résolution en absolu n'est pas décorative.

### Non-régression — le cas nominal

- **Assertion** : `sessionRoot === targetRoot` → `same-repo`, comme avant.

### Repli — racine hors dépôt git

- **Assertion** : si `--git-common-dir` échoue sur l'une des racines, le mode est
  celui de la comparaison de chemins, et l'outil **ne lève pas**.
- **Mutation-témoin** : faire propager l'erreur → **rouge**.

### Le message d'erreur

- **Assertion** : sur ticket introuvable, la sortie d'erreur mentionne la
  synchronisation du worktree de session **en plus** des deux branches existantes.
- **Mutation-témoin** : retirer cette branche → **rouge**.

### La suite entière

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence
(`<home>/claude-config-wt/<nom>`) et gitignore `node_modules/` : `npm install` y est
un préalable **explicite** à `npm test`.

## Vérification

1. **Rouge d'abord (étape 2 du SDD).** Le cas « worktree de R vs main de R » est
   écrit **avant** la correction, et il est rouge contre le `preflight.mjs` actuel —
   il rend `cross-repo`. Le rouge est naturel, aucune mutation à fabriquer.

2. **Les quatre mutations-témoins** sont appliquées réellement, le rouge constaté,
   puis révoquées — dans le worktree du ticket.

3. **Les cas de test existants sont verts sans avoir été modifiés** :

   ```bash
   git diff main..HEAD -- __tests__/sdd-preflight-coherence.test.js
   ```

   le diff doit être **uniquement des ajouts**. Une ligne supprimée dans un `it`
   préexistant signifierait qu'on a ajusté un test au lieu de corriger le code.

4. **`deriveWorktreePath` n'a pas bougé** (§ Hors-scope) :

   ```bash
   git diff main..HEAD -- tools/sdd/preflight.mjs | grep -c "claude-config-wt"
   ```

   attendu : **0**.

5. **Le fichier est toujours en LF** :

   ```bash
   grep -c $'\r' tools/sdd/preflight.mjs
   ```

   attendu : **0**. Un CRLF ici fait rapporter à Vitest une fausse `SyntaxError`
   (SKILL-13).

6. **La suite entière est verte** : `npm test`.

7. **Le commit est scopé** : `git show --stat HEAD` ne liste que
   `tools/sdd/preflight.mjs` et `__tests__/sdd-preflight-coherence.test.js`.

---

## Escalade E1 — trois défauts nés de ce ticket, tous hors de la portée qu'il s'est fixée
→ Traitée par SKILL-50 (2026-08-24).

Remontés par la gate de revue (dosage `deep`, 3 relecteurs) : findings 1, 2 et 4 sur 5.
Classés **E1** par l'implémenteur, à raison dans les trois cas — chacun exige d'éditer
un fichier que le § Portée exclut nommément, ou de revenir sur une décision que la
§ Décision a prise.

⚠️ **Les trois sont des défauts que ce ticket a créés**, pas de la dette
préexistante : avant SKILL-44, la prose du skill et le contrat de SKILL-13 étaient
**vrais**. C'est le correctif qui les périme.

### E1.a — la prose de `commands/sdd-run-ticket.md` décrit l'ancien critère de mode

- **Où** : `commands/sdd-run-ticket.md:153-154`, `:166-167`, `:178-180`.
- Trois énoncés survivent à leur prémisse :
  - Étape 1.1 : « Ticket trouvé dans `$HOME/.claude` → `mode` vaut `cross-repo` » —
    l'outil ne le rend plus dans un cas atteignable (session dans un worktree de
    `claude-config`, ticket sur son main → désormais `same-repo`) ;
  - Étape 1.2 : le mode est tranché par « comparaison **des racines** » ;
  - Étape 1.2 : « en mode “même repo”, `<racine_cible>` est la racine de la session,
    donc le `-C` est un no-op ».
- **Le troisième est le plus dangereux** : ce ticket fait précisément naître des
  `same-repo` où `targetRoot ≠ sessionRoot`. Un orchestrateur qui applique la licence
  « c'est un no-op » à l'Étape 3 teste `test -f "<worktree-session>/<spec_path>"` →
  absent → arrêt sur faux négatif. Appliquée à `absoluteSpecPath` (Étape 6), elle
  enverrait l'implémenteur lire la spec **périmée de son propre arbre** — le piège que
  `prompts/impl-same.md:113-118` décrit mot pour mot.
- **La § Portée de cette spec s'est trompée**, et il faut l'écrire : elle affirmait
  « le skill lit déjà le champ `mode` du JSON et **se comporte correctement dans les
  deux cas** — c'est la **valeur** qui était fausse, pas son traitement ». C'était une
  présomption, pas une mesure. Le traitement est décrit par une prose qui, elle,
  encode l'ancien critère.

### E1.b — le contrat de `determineMode` dans `specs/skill-13.md` est faux

- **Où** : `specs/skill-13.md:118-121`, propriété de **SKILL-13 / SKILL-14**.
- La D3 y définit `determineMode` sur des « chemins normalisés », cas « **(b)
  différentes → cross-repo** ». C'est exactement ce que ce ticket invalide.
- Ce n'est pas une prose d'ambiance : la § Portée de **cette** spec désigne SKILL-13/14
  comme **propriétaire** du fichier modifié — donc comme contrat de référence pour
  quiconque y touchera ensuite. Un futur implémenteur y lira le cas (b), constatera
  que le code rend `same-repo` sur des racines différentes, et « rétablira » la
  comparaison de chemins : c'est littéralement la mutation-témoin du premier test de
  ce ticket, réintroduite de bonne foi.
- La convention du dépôt pour ce cas existe et n'a pas été appliquée :
  `specs/skill-03.md:50` pose la forme « ⚠️ **Ce ticket amende [[SKILL-01]]** ».

### E1.c — la commande suggérée par le message d'erreur ne marche pas dans le cas courant

- **Où** : `tools/sdd/preflight.mjs`, la branche « worktree en retard » ; **dictée mot
  pour mot par la § Décision 2 de cette spec**.
- `git -C "<sessionRoot>" merge main --ff-only` **avorte** dès que la branche du
  worktree de session porte un commit absent de `main` — c'est-à-dire le cas courant
  d'un worktree d'orchestrateur (typiquement un `chore(backlog): new <ID>` fait sur
  place). L'opérateur reçoit `fatal: Not possible to fast-forward, aborting`, n'a plus
  d'issue proposée, et retombe sur `--repo` : la branche que ce ticket voulait
  dépeupler.
- Le défaut est **dans la commande que la spec a choisie**, pas dans sa transcription.
  Un `git -C "<sessionRoot>" rebase main` conviendrait au cas courant mais n'est plus
  anodin (il réécrit des commits) ; c'est ce choix-là qui demande un arbitrage.

### Ce qui a été arbitré, et ce qui reste ouvert

**E1.b et E1.c, clos par SKILL-50 (2026-08-22)** : la note d'amendement vit
désormais **ici**, dans `specs/skill-44.md` (§ Décision, « 1bis »), et non plus dans
`specs/skill-13.md` — poser cette note là-bas aurait recopié la déixis inversée que
SKILL-50 corrige (specs/skill-50.md § Problème/1). La commande de remède est arbitrée
ci-dessus (§ Décision 2 amendée) — `rebase main`, mesurée au banc d'essai.
**E1.a reste ouvert** : la prose de `commands/sdd-run-ticket.md` n'est pas dans la
portée de SKILL-50.

**Ce que ce ticket enseigne, au-delà de son objet** : deux fois dans la même journée
(ici, et au § Vérification 4 de `specs/skill-39.md`), une spec a **prescrit une
commande git qui ne fait pas ce qu'elle annonce**, et c'est la gate de revue qui l'a
vu. Une commande écrite dans une spec est du code non exécuté : elle mérite d'être
essayée avant d'être prescrite, pas seulement relue.
