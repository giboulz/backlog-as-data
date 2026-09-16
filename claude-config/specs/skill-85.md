---
id: SKILL-85
title: preflight : la racine des worktrees cross-repo derive du repo cible
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-27
---

# SKILL-85

## Symptôme

Mesuré le 2026-08-27, sur un ticket qui vit dans `personal-hub` :

```
node tools/sdd/preflight.mjs resolve --ticket SDD-12 \
  --session-root <…> --repo C:/Users/gibou/personal-hub
```

rend `worktreePath: "C:/Users/gibou/claude-config-wt/sdd-12"` — la racine porte le
nom de **claude-config** alors que le dépôt visé est `personal-hub`.

**Rien ne rougit** — et c'est le point : `guards.worktreeUnderTarget: false`,
`guards.worktreePathFree: true`, le chemin satisfait la contrainte de l'Étape 4.5
de `commands/sdd-run-ticket.md` (« le worktree se monte **hors** de l'arborescence
du repo cible »), et le worktree monté fonctionne. Le défaut est **nominatif**, pas
fonctionnel.

Le résultat est déjà sur le disque :

```
$ git -C C:/Users/gibou/personal-hub worktree list
C:/Users/gibou/personal-hub                                2bbd03b [main]
C:/Users/gibou/claude-config-wt/sdd-12                     2bbd03b [claude/sdd-12]   ← ici
C:/Users/gibou/personal-hub/.claude/worktrees/…            (2 worktrees de session)
```

Coût : `ls ~/claude-config-wt/` laisse croire que ses 60+ entrées sont toutes des
worktrees de `claude-config`. Avec plusieurs repos cibles, elles deviennent
indistinguables sans un `git -C <chemin> rev-parse --show-toplevel` par entrée.

## Cause racine

`deriveWorktreePath(targetRoot, id)` (`tools/sdd/preflight.mjs`) choisit sa racine
en deux temps, contrat D3 de [[SKILL-13]] :

```js
let racineWt = null;
for (const w of gitWorktreeRoots(targetRoot)) {
  if (!isUnder(w, targetRoot)) { racineWt = path.dirname(w); break; }   // cas (d)
}
if (!racineWt) racineWt = path.join(os.homedir(), 'claude-config-wt');  // repli en dur
```

**Deux défauts, pas un.**

1. **Le repli porte un nom de projet en dur.** Il se déclenche pour tout repo cible
   dont *aucun* worktree ne vit hors de son arborescence — c'est le cas de tout
   projet à worktrees nichés, dont `personal-hub` (`.claude/worktrees/`). Le nom
   rendu est alors faux par construction, quel que soit le repo.

2. **Le cas (d) rejoue le défaut une fois qu'il a frappé.** Il lit la racine sur un
   worktree hors-arborescence **existant** — c'est-à-dire, en pratique, sur ce que
   cette même fonction a écrit au tour précédent. Depuis que `~/claude-config-wt/sdd-12`
   existe, `personal-hub` **a** un worktree hors-arborescence : le cas (d) rend
   désormais `claude-config-wt` pour lui **par lecture**, et non plus par repli.
   Corriger le seul point 1 laisserait donc le ticket **inerte sur le repo même qui
   l'a produit**.

### Réouverture d'un arbitrage, pas une découverte

`specs/skill-44.md` § Hors-scope a écarté ce défaut **sciemment**, le 2026-08-21 :

> **Le repli `claude-config-wt` en dur** dans `deriveWorktreePath`. Écarté à
> l'arbitrage du 2026-08-21 : il n'est atteignable que par le chemin que ce ticket
> ferme, et le corriger obligerait à rouvrir le garde-fou `worktreeUnderTarget`
> (SKILL-09) […]. **À rouvrir si un cross-repo vers un troisième dépôt devient un
> usage réel.**

La condition de réouverture est **atteinte** : `personal-hub` est un troisième dépôt,
et le worktree `sdd-12` en est la trace sur le disque. Ce ticket-ci est cette
réouverture — il ne contredit pas SKILL-44, il consomme la clause que SKILL-44 a
posée.

**En revanche, la seconde moitié de la justification de 2026-08-21 ne tient plus, et
il faut le dire explicitement** : corriger n'oblige **pas** à rouvrir le garde-fou
`worktreeUnderTarget`. Elle supposait que corriger voulait dire *adopter la
convention du repo cible* (`personal-hub/.claude/worktrees/`), qui est **sous** la
cible et violerait le garde-fou. La correction retenue ici garde la racine **sous
`$HOME`** et ne change que son **nom** : `underTarget` se calcule à l'identique et
reste `false`. Le garde-fou de [[SKILL-09]] — un worktree niché sous la cible pollue
les scans de la cible — n'est ni touché ni affaibli.

## Correction attendue

### D1 — La racine se nomme d'après le **dépôt** cible

Racine des worktrees cross-repo : `$HOME/<slug>-wt/`, chemin
`$HOME/<slug>-wt/<id-minuscule>`. La branche ne change pas : `claude/<id-minuscule>`.

`<slug>` se résout par une chaîne de trois règles, la première qui rend une valeur
utilisable gagne :

1. **Nom du dépôt distant.** `git -C <targetRoot> remote get-url origin` ; si exit 0
   et sortie non vide, prendre le **dernier segment** de l'URL, suffixe `.git` final
   retiré.
2. **Basename de `targetRoot`**, points de tête retirés (`.claude` → `claude`).
3. **`repo`**, défaut de dernier recours.

Une valeur est **inutilisable** — donc passe à la règle suivante — si elle est vide,
vaut `.` ou `..`, ou contient un séparateur de chemin (`/` ou `\`).

⚠️ **Amendée par [[SKILL-107]]** — l'énoncé de la chaîne de trois règles ci-dessus et
l'énumération des valeurs inutilisables ne sont plus exacts depuis ce ticket-là :
l'énumération n'est plus fermée à trois cas (elle couvre tout caractère interdit dans
un composant de chemin Windows), et le dernier segment de l'URL n'est plus découpé sur
le seul `/` (la forme scp plate, sans `/`, y gagne une passe supplémentaire). Voir
`specs/skill-107.md` § D1/D2 pour le détail. Le corps ci-dessus n'est pas réécrit :
il reste ce que le contrat disait quand ce ticket a été livré.

⚠️ **Pourquoi le distant AVANT le basename, alors que l'énoncé du ticket proposait le
basename.** Mesuré : `basename(C:/Users/gibou/.claude)` vaut `.claude`, ce qui
donnerait `~/.claude-wt/` — un répertoire **caché**, qui contredit la convention
écrite dans le `CLAUDE.md` global et dans une dizaine de specs
(`<home>/claude-config-wt/<nom>`), et qui séparerait les futurs worktrees de
`claude-config` des 60+ qui existent déjà. Le distant, lui, rend exactement le nom
documenté :

```
$ git -C C:/Users/gibou/.claude remote get-url origin
https://github.com/giboulz/claude-config.git      → slug = claude-config
$ git -C C:/Users/gibou/personal-hub remote get-url origin
https://github.com/giboulz/personal-hub.git       → slug = personal-hub
```

Conséquence recherchée : **pour `claude-config`, la sortie est inchangée au caractère
près**. Aucune documentation à réécrire, aucun worktree existant à déplacer, et le
`CLAUDE.md` global reste vrai tel quel.

### D2 — Le cas (d) est retiré

La dérivation devient **déterministe** : elle ne lit plus la racine sur les worktrees
existants de la cible.

Motif — le cas (d) est **auto-référentiel** : la seule chose qui crée des racines de
worktrees hors-arborescence dans ce système, c'est `deriveWorktreePath` elle-même.
(d) relit donc ce que D1 a écrit, et une fois une racine étrangère présente
(`~/claude-config-wt/sdd-12` sous `personal-hub`), il **perpétue l'erreur passée**
au lieu de la corriger (§ Cause racine, point 2).

Ce que (d) coûte à retirer : un repo dont les worktrees hors-arborescence auraient
été placés **à la main** ailleurs que `$HOME/<slug>-wt` ne « recolle » plus tout
seul à cet emplacement. Accepté : rien d'autre que cette fonction ne crée de telles
racines, `guards.worktreePathFree` continue de refuser un chemin occupé, et le récap
de l'Étape 5 affiche le chemin en clair avant tout montage.

⚠️ **Amendée par [[SKILL-106]]** — « `guards.worktreePathFree` continue de refuser
un chemin occupé » est **réfutée** par la mesure de l'escalade E1 (finding 3,
§ Escalades ci-dessous) : `worktreePathFree` ne voit pas la collision de BRANCHE
qui subsiste sous l'ancienne racine après un `git worktree remove`. Voir
`specs/skill-106.md` § Cause racine pour le détail, et le nouveau garde-fou
`guards.branchFree` qui la couvre.

Cette D2 **amende la D3 cas (d) de `specs/skill-13.md`**, qui n'est pas réécrite :
elle reste ce que le contrat disait quand le code a été écrit. Même geste, même
forme que l'amendement de la D3 cas (b) par SKILL-44.

### D3 — Compatibilité : **aucune migration**

- **Rien n'est déplacé, rien n'est supprimé.** `~/claude-config-wt/sdd-12` est un
  worktree de `personal-hub` potentiellement **en cours d'utilisation par une autre
  session** : il reste où il est, git continue de le connaître, et ce ticket n'y
  touche pas. Idem pour les 60+ worktrees de `claude-config`, dont la racine est de
  toute façon inchangée (D1).
- **Seules les dérivations futures changent.** `deriveWorktreePath` n'est appelée
  qu'en mode `cross-repo` (Étape 4.5) : le mode `same-repo`, où le harnais attribue
  le worktree, n'est pas concerné.
- **Cohabitation.** Un futur ticket `personal-hub` atterrira dans
  `~/personal-hub-wt/<id>` pendant que `~/claude-config-wt/sdd-12` vit encore. Les
  deux sont des worktrees valides du même dépôt ; git les indexe par chemin, pas par
  racine.
- **Pas de `mkdir` préalable.** Mesuré le 2026-08-27 sur dépôt jetable :
  `git worktree add <racine-inexistante>/<sous-dossier>/x -b …` crée les répertoires
  intermédiaires (exit 0). L'Étape 5.7 n'a donc rien à ajouter pour le **premier**
  ticket d'un nouveau repo cible.
- **`/worktree-clean` n'a rien à apprendre.** Il liste par `git worktree list` (par
  repo) et scanne `.claude/worktrees/` pour les orphelins — aucune racine en dur.
  Résidu connu, hors-scope : `~/claude-config-wt/sdd-12` n'est visible que via
  `git -C ~/personal-hub worktree list`. Le nettoyer relève de l'utilisateur, pas de
  ce ticket.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `tools/sdd/preflight.mjs` | **SKILL-13 / SKILL-14** | `deriveWorktreePath` : racine dérivée du dépôt (D1), cas (d) retiré (D2). Le commentaire d'en-tête de la fonction est mis à jour en conséquence |
| `__tests__/sdd-preflight-coherence.test.js` | **SKILL-13 / SKILL-14** | le `describe('deriveWorktreePath…')` est réécrit (cf. § Tests) |

**Rien d'autre.**

- Pas de `commands/sdd-run-ticket.md` : l'Étape 4.5 lit le champ `worktreePath` du
  JSON et n'exige que « hors arborescence de la cible » — toujours vrai.
- Pas de `steps/cross-repo.md` : son unique mention de `claude-config-wt` (ligne 74)
  illustre un ticket `skill-09`, donc un ticket **de claude-config** — elle reste
  exacte.
- Pas de `CLAUDE.md` global ni des specs qui citent `<home>/claude-config-wt/<nom>` :
  D1 les rend toutes encore vraies.

Si l'implémenteur se trouve obligé de toucher à l'un de ces fichiers, **arrêter et
signaler**.

### ✅ Autorisation écrite

**Donnée ici, explicitement** : SKILL-13 / SKILL-14 autorisent SKILL-85 à modifier
`tools/sdd/preflight.mjs` (fonction `deriveWorktreePath` et son commentaire de
contrat, **uniquement**) et `__tests__/sdd-preflight-coherence.test.js`.

⚠️ **Contrairement à SKILL-44, la modification des cas de test existants est ici
autorisée et attendue** — mais **seulement dans le `describe('deriveWorktreePath…')`** :
c'est le contrat lui-même qui change, les assertions qui codent en dur
`claude-config-wt` pour une cible quelconque **doivent** tomber. Tout autre `describe`
du fichier reste vert **sans modification**.

Restent interdits : `determineMode`, `resolveTicket`, `resolveTargetRoot`,
`checkSpecOnMain`, `locateImplementer`, le verbe `locate`, et la forme du JSON de
sortie (mêmes champs, mêmes noms).

⚠️ `tools/sdd/preflight.mjs` est figé `text eol=lf` par `.gitattributes` (SKILL-13 :
un `.mjs` en CRLF fait rapporter à Vitest une fausse `SyntaxError` à l'import ESM).
Ne pas réintroduire de CRLF.

**Commit scopé, obligatoire** — `--only` sur les deux chemins nommés.
`$HOME/.claude` est un checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **Déplacer ou supprimer `~/claude-config-wt/sdd-12`** (D3). Il peut être en cours
  d'utilisation.
- **La convention de worktree de chaque projet.** Ce ticket nomme la racine des
  worktrees **que `/sdd-run-ticket` monte en cross-repo** ; il ne dit rien de là où
  un projet range ses worktrees de session.
- **Le garde-fou `worktreeUnderTarget`** (SKILL-09), inchangé et non affaibli
  (§ Réouverture d'un arbitrage).
- **La découverte du repo cible** : `resolve` scanne toujours `sessionRoot` et
  `$HOME/.claude`, un troisième dépôt s'atteint toujours par `--repo`.

## Tests

Fichier : `__tests__/sdd-preflight-coherence.test.js`, `describe('deriveWorktreePath(targetRoot, id)')`.
Chaque `it` porte en commentaire la mutation qui doit le faire échouer — D3
(SKILL-03), réaffirmé SKILL-04.

⚠️ Fixtures : **dépôts git jetables** montés dans un répertoire temporaire, `$HOME`
simulé (`setHome`), démontés en fin de test — même pattern que le cas (d) actuel.
**Jamais** contre `$HOME/.claude`, `~/personal-hub` ni aucun dépôt réel du poste.

### Le cas qui a produit ce ticket — la racine porte le nom du dépôt visé

- **Assertion** : cible = dépôt jetable dont `origin` vaut `https://…/personal-hub.git`,
  **placé dans un répertoire au nom différent** (le tmp `sdd-target-…`) →
  `worktreePath === $HOME/personal-hub-wt/<id>`.
- **Mutation-témoin** : rétablir le repli `claude-config-wt` en dur → **rouge**.

### La régression que le cas (d) rejouait

- **Assertion** : cible = dépôt jetable (`origin` → `…/hote.git`) possédant **déjà**
  un worktree hors-arborescence sous une racine **étrangère** (`<tmp>/claude-config-wt/`)
  → la dérivation rend `$HOME/hote-wt/<id>`, **pas** la racine étrangère.
- **Mutation-témoin** : réintroduire la boucle du cas (d) → **rouge**.
- C'est la reproduction exacte de `personal-hub` + `~/claude-config-wt/sdd-12`, et
  la preuve que D2 n'est pas décorative.

### Non-régression — `claude-config` garde sa racine, au caractère près

- **Assertion** : cible = dépôt jetable **dans un répertoire nommé `.claude`**, dont
  `origin` vaut `https://github.com/giboulz/claude-config.git` →
  `worktreePath === $HOME/claude-config-wt/<id-minuscule>`.
- **Mutation-témoin** : dériver du basename **avant** le distant → `.claude-wt` →
  **rouge**. C'est la mutation qui prouve l'ordre des règles de D1, et la garantie
  que les 60+ worktrees existants ne sont pas orphelinés.

### Repli 2 — pas de distant

- **Assertion** : cible = répertoire **qui n'est pas un dépôt git** → pas de `throw`,
  racine `$HOME/<basename>-wt/<id>`.
- **Assertion** : cible = dépôt jetable **sans remote `origin`**, dans un répertoire
  dont le nom commence par un point (`.foo`) → racine `$HOME/foo-wt/` (point de tête
  retiré).
- **Mutation-témoin** : laisser passer le point de tête → `.foo-wt` → **rouge**.

### Repli 3 — défaut de dernier recours

- **Assertion** : cible = racine de lecteur (`path.parse(os.homedir()).root`, basename
  vide) → racine `$HOME/repo-wt/<id>`, et la fonction ne lève pas.

### Non-régression — les cas (b) et (c) du contrat SKILL-13

- **(b)** cible == `$HOME` → `underTarget: true` (REFUS). Le garde-fou de SKILL-09
  est inchangé : la racine reste sous `$HOME`, donc sous la cible dans ce cas
  dégénéré.
- **(c)** suffixe = ID **en minuscules**, branche `claude/<id-minuscule>`.

### La suite entière

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence
(`<home>/claude-config-wt/<nom>`) et gitignore `node_modules/` : `npm install` y est
un préalable **explicite** à `npm test`.

## Vérification

1. **Rouge d'abord (étape 2 du SDD).** Les deux cas fondateurs — « racine au nom du
   dépôt visé » et « la régression que le cas (d) rejouait » — sont écrits **avant**
   la correction et sont rouges contre le `preflight.mjs` actuel. Le rouge est
   naturel, aucune mutation à fabriquer.

2. **Les cinq mutations-témoins** sont appliquées réellement, le rouge constaté, puis
   révoquées — dans le worktree du ticket.

3. **Mesure d'acceptation**, depuis le worktree du ticket (lectures seules sur les
   deux dépôts réels — un `git remote get-url`, rien d'autre) :

   ```bash
   node -e "import('./tools/sdd/preflight.mjs').then(m=>{const h=require('os').homedir();console.log(m.deriveWorktreePath(h+'/.claude','SKILL-85').worktreePath);console.log(m.deriveWorktreePath(h+'/personal-hub','SDD-99').worktreePath)})"
   ```

   attendu, dans cet ordre : `…/claude-config-wt/skill-85` (**inchangé** vs
   aujourd'hui) puis `…/personal-hub-wt/sdd-99` (**c'est la correction**).

4. **Rien n'a été déplacé** :

   ```bash
   git -C "$HOME/personal-hub" worktree list
   ```

   `…/claude-config-wt/sdd-12` doit **toujours** y figurer, intact.

5. **Aucun autre `describe` n'a bougé** :

   ```bash
   git diff main..HEAD -- __tests__/sdd-preflight-coherence.test.js
   ```

   les suppressions doivent toutes être **à l'intérieur** du
   `describe('deriveWorktreePath…')`. Une ligne supprimée ailleurs signifierait qu'on
   a ajusté un test au lieu de corriger le code.

6. **`deriveWorktreePath` est la seule fonction touchée** :

   ```bash
   git diff main..HEAD -- tools/sdd/preflight.mjs
   ```

   le diff ne doit contenir que le corps et le commentaire de contrat de
   `deriveWorktreePath` (plus, le cas échéant, un helper privé qu'elle est seule à
   appeler).

7. **Le fichier est toujours en LF** :

   ```bash
   grep -c $'\r' tools/sdd/preflight.mjs
   ```

   attendu : **0**.

8. **La suite entière est verte** : `npm test`.

9. **Le commit est scopé** : `git show --stat HEAD` ne liste que
   `tools/sdd/preflight.mjs` et `__tests__/sdd-preflight-coherence.test.js`.

## Escalades (D10)

### E1 (finding 3) — `worktreePathFree` ne voit plus la collision de BRANCHE
→ Traitée par SKILL-106 (2026-09-04).

**Ce que la gate a trouvé.** Le § D2 de cette spec justifie le retrait du cas (d)
en s'appuyant sur « `guards.worktreePathFree` continue de refuser un chemin
occupé ». Ce garde-fou ne teste que l'existence du chemin **dérivé**
(`tools/sdd/preflight.mjs`, `worktreePathFree = !fs.existsSync(worktreePath)`) :
comme la dérivation change de racine, un worktree déjà monté sous l'**ancienne**
racine pour le **même id** n'est plus vu.

Scénario mesurable sur le poste, avec le résidu que le § D3 laisse volontairement
en place : `~/claude-config-wt/sdd-12` est un worktree de `personal-hub` sur la
branche `claude/sdd-12`. On relance `/sdd-run-ticket SDD-12` — l'Étape 1.5 traite
un `status: wip` par « demander confirmation », pas par un refus.

- **Avant ce ticket** : le cas (d) dérivait `~/claude-config-wt/sdd-12` →
  `worktreePathFree: false` → REFUS à l'Étape 4.5, « avant même le récap »
  (`steps/cross-repo.md`).
- **Après** : la dérivation rend `~/personal-hub-wt/sdd-12`, libre → garde vert →
  récap → confirmation → **hook `start` posé** (Étape 5.5, ticket committé `wip`
  sur le main cible) → l'Étape 5.7 échoue enfin sur
  `fatal: a branch named 'claude/sdd-12' already exists`. Le cycle s'arrête sans
  worktree, ticket laissé `wip`.

Le § D3 de cette spec ne traite que la cohabitation de **deux ids différents** ; le
**rejeu d'un id déjà monté sous l'ancienne racine** n'y est pas couvert.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Toute correction élargit la
sémantique de `worktreePathFree` (aujourd'hui : pure existence de chemin) ou ajoute
un champ au JSON de sortie. Les deux sont gelés par l'autorisation écrite du
§ Portée (« la forme du JSON de sortie (mêmes champs, mêmes noms) » interdite,
`main()` et le verbe `resolve` interdits). C'est une question de **quoi**, pas de
**comment**.

**Issues possibles, non tranchées.**

1. Élargir `worktreePathFree` à « chemin libre **et** branche `claude/<id>` non
   checkoutée ailleurs » — change le sens d'un garde-fou existant, dont le nom
   deviendrait menteur.
2. Ajouter un garde-fou distinct (`branchFree`, ou `worktreeElsewhere`) — la forme
   du JSON change, les consommateurs (`steps/cross-repo.md`, Étape 4.5) aussi.
3. Ne rien changer dans `preflight` et documenter le cas dans l'Étape 5.7 de
   `commands/sdd-run-ticket.md`, qui ne parle aujourd'hui que d'un **chemin**
   occupé — l'échec resterait après le hook `start`.
4. Ne rien faire : le cas ne concerne aujourd'hui qu'un seul worktree du poste
   (`sdd-12`), et disparaît le jour où il est retiré.

**Arbitrage du 2026-09-04 — issue 2, garde-fou distinct `branchFree`.** Traitée par
[[SKILL-106]].

L'issue 4 est **réfutée par la mesure** : `git worktree remove` — le geste de
nettoyage normal, celui que `/worktree-clean` exécute — laisse la branche derrière
lui (mesuré le 2026-09-04, dépôt jetable). Le cas n'est donc pas borné au résidu
`sdd-12` : tout id déjà passé par un cycle cross-repo puis nettoyé le rejoue, quelle
que soit la racine. SKILL-85 n'a pas créé ce défaut, il en a augmenté la fréquence.
L'issue 1 rendrait `worktreePathFree` menteur et ferait diagnostiquer « chemin
occupé » sur une collision de branche ; l'issue 3 laisserait le refus **après** le
hook `start`, c'est-à-dire sans payer le seul coût qui compte (ticket laissé `wip`,
sans worktree). SKILL-106 étend en outre l'oracle au **conflit D/F** de références
(`refs/heads/claude` nue), que la seule absence de l'homonyme ne voit pas — mesuré.

**Diagnostic de méthode — contrôle 4.** « Relire ses propres clauses les unes contre
les autres : une clause de non-régression **énumère** les cas qui restent verts et
**nomme** ceux que le ticket invalide. » Le § D2 a énuméré ce qui compense le retrait
du cas (d) — « `guards.worktreePathFree` continue de refuser un chemin occupé » — sans
nommer le cas que ce retrait invalidait : le rejeu d'un id dont la branche subsiste
sous l'ancienne racine. La clause était vraie prise seule, et fausse comme
compensation.

### E1 (finding 4) — `isUsableSlug` accepte un slug qui n'est pas un composant de chemin valide
→ Traitée par SKILL-107 (2026-09-04).

**Ce que la gate a trouvé.** Le § D1 de cette spec énumère de façon **fermée** ce
qui rend un slug inutilisable : « vide, vaut `.` ou `..`, ou contient un séparateur
de chemin (`/` ou `\`) ». L'implémentation applique cette énumération au mot près.
Or le slug vient d'une **donnée externe** — l'URL du remote `origin` — qui peut
porter d'autres caractères illégaux dans un nom de répertoire Windows.

Mesuré par la revue sur dépôt jetable : un `origin` en forme scp **plate** (sans
namespace, donc sans `/`), `git@gitlab.internal:dotfiles.git`, produit
`slug = "git@gitlab.internal:dotfiles"`, jugé utilisable →
`worktreePath = "$HOME/git@gitlab.internal:dotfiles-wt/foo-01"`,
`underTarget: false`, `worktreePathFree: true`. Le préflight sort **vert**, le récap
affiche ce chemin, et l'Étape 5.7 meurt :

```
fatal: could not create leading directories of
'…/git@gitlab.internal:dotfiles-wt/foo-01/.git': Invalid argument   (exit 128)
```

La règle 2 (basename) aurait rendu un slug valide, mais elle n'est jamais atteinte.
À noter : le remote local Windows `C:\Users\gibou\mirrors\foo` est bien rejeté — la
protection n'existe que par accident, sur la classe de caractères qui contient un
séparateur.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Élargir le filtre revient à
réécrire une énumération que cette spec pose comme fermée. Le faire dans le commit
du ticket serait modifier le **contrat** en le mettant en œuvre.

**Issues possibles, non tranchées.**

1. Élargir l'énumération du § D1 aux caractères réservés Windows
   (`: * ? " < > |`, plus `@` ?) — liste à arrêter, et à tenir à jour.
2. Inverser la logique : n'accepter qu'une **liste blanche**
   (`[A-Za-z0-9._-]+`), tout le reste faisant passer à la règle suivante — plus
   sûr, mais rejette des noms de dépôt légitimes hors ASCII.
3. Parser l'URL du remote pour de bon (gérer la forme scp `hôte:chemin` avant de
   découper) plutôt que de filtrer son dernier segment.
4. Ne rien faire : aucun remote du poste n'est en forme scp plate aujourd'hui, et
   la règle 2 rattrape tous les cas observés.

**Arbitrage du 2026-09-04 — issues 3 ET 1, conjointes.** Traitée par [[SKILL-107]].

Parser la forme scp (issue 3) **restaure l'intention** du § D1 — le distant fait
autorité sur le basename : un dépôt cloné depuis `…:dotfiles.git` dans un répertoire
`dotfiles-mirror` doit rendre `dotfiles`, ce que l'issue 1 seule ne donnerait pas.
Élargir l'énumération (issue 1) est la **correction** : c'est elle, et elle seule, qui
garantit qu'aucune donnée externe — connue ou non — ne produise un chemin non créable.
L'issue 2 (liste blanche `[A-Za-z0-9._-]+`) est écartée sur mesure : `comptabilité-wt`
est un répertoire parfaitement créable (mesuré le 2026-09-04), et le prédicat doit
dire « ce nom est-il créable », pas « ce nom me plaît-il ». La liste retenue est donc
**noire** — les neuf caractères réservés de Windows plus les caractères de contrôle,
tous mesurés un à un — et la crainte « liste à tenir à jour » ne se matérialise pas :
cet ensemble est fini et stable. Le `@` de l'énoncé de l'issue 1 n'y figure pas
(`a@b-wt` est créable) ; avec le parsing de l'issue 3 il ne survit de toute façon
jamais au découpage. Les noms de périphérique réservés et le point/espace final en
sont exclus pour la même raison mesurée : le répertoire créé est `<slug>-wt`, jamais
`<slug>` nu — `nul-wt` et `fin.-wt` sont créables.

**Diagnostic de méthode — contrôle 3.** « Énumérer les branches et les régimes du
mécanisme touché : une portée qui touche un prédicat doit dire ce qu'elle fait de
**chacun** de ses cas. » Le § D1 a introduit un prédicat sur une **donnée externe**
— la sortie de `git remote get-url` — et n'a énuméré que les régimes de **sortie**
(les trois règles), jamais ceux de l'**entrée** : la grammaire des URL de remote
(https, ssh avec port, scp avec namespace, scp plate) ni les classes de caractères
qu'un composant de chemin refuse. Les deux cas mesurés à l'époque étaient des
`https://`, et l'énumération a été fermée sur eux.
