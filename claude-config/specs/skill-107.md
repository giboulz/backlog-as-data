---
id: SKILL-107
title: SKILL-85 E1 finding 4 : slug du dépôt — forme scp parsée, composant de chemin validé
type: ticket
status: shipped
priority: should
kind: bug
blockedBy: SKILL-106
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-04
---

# SKILL-107

## Symptôme

Reproduit le 2026-09-04. ⚠️ **Le script est en `.mjs`, et le chemin de fixture est
NATIF** — c'est le point le plus fragile de cette reproduction :

```js
// scratch/repro-scp.mjs — `node scratch/repro-scp.mjs` depuis la racine du dépôt
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
const T = path.join(os.tmpdir(), 'sdd-scp-' + Date.now());
const H = path.join(os.tmpdir(), 'sdd-home-' + Date.now());
fs.mkdirSync(T, { recursive: true }); fs.mkdirSync(H, { recursive: true });
spawnSync('git', ['init', '-q', T]);
spawnSync('git', ['-C', T, 'remote', 'add', 'origin', 'git@gitlab.internal:dotfiles.git']);
process.env.HOME = H; process.env.USERPROFILE = H;
const m = await import('./tools/sdd/preflight.mjs');
console.log(m.deriveWorktreePath(T, 'FOO-01').worktreePath);
```

Sortie mesurée :

```
C:/Users/gibou/AppData/Local/Temp/sdd-home-1788505529718/git@gitlab.internal:dotfiles-wt/foo-01
```

⛔ **Ne PAS écrire cette reproduction avec `T="$(mktemp -d)"` en Bash.** Mesuré :
`mktemp -d` rend un chemin MSYS (`/tmp/…`) que le binaire git natif ne traduit pas
quand `preflight.mjs` l'appelle par `spawnSync` (sans shell) ; `git -C` échoue,
`repoSlug` **retombe silencieusement sur la règle 2**, et la sortie est
`…/tmp.XXXX-wt/foo-01` — c'est-à-dire que la commande **infirme** le symptôme qu'elle
prétend montrer. C'est exactement le piège que le ⚠️ de `repoSlug`
(`tools/sdd/preflight.mjs:213-227`) documente, dans la fonction même que ce ticket
modifie.

Le préflight sort **vert** — `underTarget: false`, `worktreePathFree: true` — le récap
de l'Étape 5 affiche ce chemin, l'utilisateur confirme, le hook `start` committe le
ticket en `wip` sur le main cible, et l'Étape 5.7 meurt :

```
fatal: could not create leading directories of '…/git@gitlab.internal:dotfiles-wt/foo-01/.git': Invalid argument
```

Le nom n'est pas créable, et c'est mesurable **indépendamment de git**. Même date,
même poste, les **neuf** caractères réservés de Windows plus un caractère de contrôle
et trois témoins :

```js
// scratch/probe.mjs
import fs from 'node:fs';
const reserves = ['/', '\\', ':', '*', '?', '"', '<', '>', '|'];
const noms = reserves.map((c) => 'a' + c + 'b-wt');
noms.push('a' + String.fromCharCode(1) + 'b-wt');
noms.push('nul-wt', 'fin.-wt', 'comptabilité-wt', 'ok-wt');
for (const n of noms) { try { fs.mkdirSync(n); console.log('OK   ', n); } catch (e) { console.log('ECHEC', n, e.code); } }
```

| Nom | Résultat mesuré |
|---|---|
| `a/b-wt`, `a\b-wt`, `a:b-wt` | **ECHEC** `ENOENT` |
| `a*b-wt`, `a?b-wt`, `a"b-wt`, `a<b-wt`, `a>b-wt`, `a|b-wt` | **ECHEC** `EINVAL` |
| `a<U+0001>b-wt` | **ECHEC** `EINVAL` |
| `nul-wt`, `fin.-wt`, `comptabilité-wt`, `ok-wt` | **OK** |

Les trois dernières lignes ne sont pas décoratives : elles portent chacune une
décision de D2.

## Cause racine

**Deux défauts composés**, dans `repoSlug` (`tools/sdd/preflight.mjs:228`) :

1. **L'URL n'est découpée que sur `/`.**
   `url.split('/').filter(Boolean).pop()` ne connaît qu'une seule grammaire d'URL.
   La forme **scp plate** de git — `<utilisateur>@<hôte>:<dépôt>.git`, sans
   namespace, donc **sans aucun `/`** — traverse ce découpage intacte : le dernier
   segment *est* l'URL entière, et le slug garde l'hôte.
2. **`isUsableSlug` (`:203`) applique une énumération FERMÉE.** Le § D1 de
   `specs/skill-85.md` la pose au mot près — « vide, vaut `.` ou `..`, ou contient un
   séparateur de chemin (`/` ou `\`) » — et l'implémentation la respecte
   littéralement. Or le slug vient d'une **donnée externe** (l'URL du remote), qui
   peut porter d'autres caractères illégaux dans un composant de chemin Windows.

**Les deux sont nécessaires pour EXPLIQUER le symptôme ; un seul suffirait à le faire
disparaître — et ce n'est pas la même chose.** Corriger le seul défaut 2 ferait
retomber le slug scp sur la règle 2 (basename) : le chemin redeviendrait créable, le
cycle passerait. Ce ticket livre quand même les deux, et la hiérarchie est explicite :

- **D2 (le prédicat) est la CORRECTION** — c'est lui qui garantit qu'aucune donnée
  externe, connue ou non, ne produit un chemin non créable ;
- **D1 (le parsing) est la RESTAURATION D'INTENTION** — sans lui, un dépôt cloné par
  scp depuis `…:dotfiles.git` dans un répertoire `dotfiles-mirror` rendrait
  `dotfiles-mirror-wt`, alors que le § D1 de SKILL-85 pose que **le distant fait
  autorité sur le basename**.

En cas de conflit de portée, c'est D2 qui prime.

**La protection actuelle n'existe que par accident.** Le remote local Windows
`C:\Users\gibou\mirrors\foo` est bien rejeté aujourd'hui — mais seulement parce que
la classe de caractères qu'il porte contient un séparateur. Rien dans le prédicat ne
vise « composant de chemin valide » ; le seul cas couvert l'est par coïncidence.

**Pourquoi l'implémenteur de SKILL-85 ne pouvait pas le corriger.** Élargir le filtre
revient à réécrire une énumération que sa propre spec pose comme fermée : le faire
dans son commit aurait été modifier le contrat en le mettant en œuvre. Le présent
ticket est cette réécriture, et l'amendement qui va avec (D3).

## Correction attendue

### D1 — La forme scp est parsée

Dans la **règle 1** de `repoSlug`, la résolution du dernier segment de l'URL gagne une
passe : après le découpage sur `/`, si le segment retenu contient encore un `:`, ne
garder que ce qui le suit.

Les quatre régimes d'URL, énumérés — c'est le contrôle qui manquait à SKILL-85 :

| Forme d'`origin` | Dernier segment `/` | Après la passe `:` | Slug |
|---|---|---|---|
| `https://github.com/giboulz/claude-config.git` | `claude-config.git` | *(pas de `:`)* | `claude-config` |
| `ssh://git@host:22/ns/repo.git` | `repo.git` | *(pas de `:`)* | `repo` |
| `git@host:ns/repo.git` | `repo.git` | *(pas de `:`)* | `repo` |
| `git@gitlab.internal:dotfiles.git` | *(l'URL entière)* | `dotfiles.git` | `dotfiles` |

⚠️ **Le cas `ssh://…:22/…` est la raison de découper sur `/` D'ABORD** : le `:` du
port y précède le chemin. Inverser l'ordre des deux passes rendrait `22/ns/repo` — un
slug qui contient un `/`, donc rejeté, donc un repli silencieux sur le basename. C'est
la **seule** clause d'ordonnancement de D1 qui soit discriminante, et elle a son cas
de test.

⚠️ **Amendée par [[SKILL-105]]** — le ⚠️ ci-dessus est mesurément faux : les deux
passes sont **commutatives**. Couper tout ce qui précède le dernier `:` fait
disparaître le `:` du port avec ce qui le précède, et le re-découpage sur `/` rend
le même dernier segment — comparé sur les **six URL** du corpus de cette spec, les
deux ordres rendent le même slug, `ssh://git@host:22/ns/repo.git` compris. Ce qui
protège réellement `ssh://…:<port>/…` n'est pas l'ordre des deux passes, mais le
fait de ne pas **remplacer** le découpage primaire (`/`) par le secondaire (`:`).
Le corps ci-dessus n'est pas réécrit (spec livrée = compte rendu daté) ; le détail
vit chez l'amendeur, [`specs/skill-105.md`](skill-105.md) § Portée, et l'escalade
qui l'a levé est ci-dessous, § Escalades (D10).

⛔ **Deux précisions écartées, parce qu'aucun régime ne les discrimine** : « le
**dernier** `:` plutôt que le premier » (sur les quatre régimes, le segment retenu en
porte au plus **un**) et « le suffixe `.git` retiré **après** la passe » (l'ordre est
indifférent : `dotfiles.git` → `dotfiles` dans les deux sens). Les écrire en gras
donnerait à de la prose l'apparence d'une décision, et à un § Tests des
mutations-témoins qui ne peuvent pas rougir. L'implémenteur choisit ; aucun cas ne
l'observe.

⚠️ **Un remote en chemin local Windows reste rejeté, et c'est voulu.**
`C:\Users\gibou\mirrors\foo` donne, après la passe `:`, `\Users\gibou\mirrors\foo` —
qui contient toujours des `\`, donc reste inutilisable, donc retombe sur la règle 2
(basename). C'est le comportement mesuré et documenté par SKILL-85 ; ce ticket ne le
change pas (§ Hors-scope), et un test le garde.

### D2 — Un slug utilisable est un **composant de chemin valide**

`isUsableSlug` élargit son refus. Une valeur est **inutilisable** — donc passe à la
règle suivante de `repoSlug` — si elle est vide, vaut `.` ou `..`, **ou contient au
moins un caractère interdit dans un composant de chemin Windows** :

```
/  \  :  *  ?  "  <  >  |     plus les caractères de contrôle U+0000–U+001F
```

Les neuf caractères et le caractère de contrôle sont **tous** couverts par la mesure
du § Symptôme — pas six sur neuf : chacun y a sa ligne, avec son `errno`.

C'est une **liste noire**, pas une liste blanche, et c'est la décision de fond :

- ⛔ **Une liste blanche `[A-Za-z0-9._-]+` est écartée** (issue 2 de l'escalade). Elle
  rejetterait des noms de dépôt légitimes hors ASCII : `comptabilité-wt` est **créable**
  (mesuré, § Symptôme). Le prédicat doit dire « ce nom est-il créable », pas « ce nom
  me plaît-il ».
- La liste noire, elle, est **finie et stable** : c'est l'ensemble des caractères
  réservés du système de fichiers Windows, pas une heuristique à entretenir. La
  crainte « liste à tenir à jour » de l'issue 1 ne se matérialise pas.

**Deux classes de noms interdits sous Windows sont volontairement HORS de ce
prédicat, et la raison est la même pour les deux — le suffixe `-wt`**, mesuré :

- **noms de périphérique réservés** (`CON`, `PRN`, `AUX`, `NUL`, `COM1`…, `LPT1`…) :
  le répertoire créé est `<slug>-wt`, jamais `<slug>` nu. `nul-wt` est **OK** ;
- **point ou espace final** : `fin.-wt` est **OK**, pour la même raison — le slug
  n'est jamais le dernier caractère du composant.

Les inclure serait un refus sans échec correspondant.

**L'ordre des règles de D1 (SKILL-85) est inchangé** : distant, puis basename, puis
`repo`. Un slug rejeté ne fait pas échouer `repoSlug` — il fait passer à la règle
suivante, exactement comme aujourd'hui.

⚠️ **La règle 2 (basename) traverse le MÊME prédicat**, et c'est déjà le cas dans le
code (`:241`) : élargir le prédicat la resserre aussi. **Ce régime n'est pas testable
sur ce poste** — il faudrait un répertoire dont le nom porte un caractère réservé, et
`mkdirSync` le refuse (mesuré, `EINVAL`) ; il n'y a pas de CI Linux (vérifié : pas de
`.github/`, `package.json` n'expose que `vitest run`). Le régime est donc **énoncé et
non couvert**, et c'est dit ici plutôt que découvert par un relecteur devant un `skip`.

### D3 — `specs/skill-85.md` § D1 reçoit son bandeau d'amendement **ici**

Le § D1 de `specs/skill-85.md` est le **domicile** de la chaîne de règles du slug :
c'est vers lui que renvoient le commentaire de `repoSlug` (`preflight.mjs:207-211`) et
le bandeau que SKILL-86 pose dans `specs/skill-13.md` § D3. Un lecteur qui suit ce
renvoi doit trouver l'énumération à jour, ou l'avertissement qu'elle ne l'est plus.

Forme, placement, garde de déixis et raison de ne pas reporter : **identiques à ce que
`specs/skill-106.md` § D4 établit** — paragraphe `⚠️ **Amendée par [[SKILL-107]]**`,
**adjacent au point amendé** (l'énoncé de la chaîne de trois règles et l'énumération
des valeurs inutilisables), jamais en tête de section, jamais « ce ticket amende ».
Cette spec ne recopie pas la doctrine : elle la cite, pour qu'une divergence de
formulation entre les deux tickets soit impossible.

Ce que le bandeau dit être faux : l'énumération des valeurs inutilisables n'est plus
fermée à trois cas, et le dernier segment de l'URL n'est plus découpé sur le seul `/`.
Renvoi vers `specs/skill-107.md` § D1/D2.

⚠️ **Un bandeau n'est pas un item de portée** (`specs/skill-104.md` § D2, `wip` au
2026-09-04) : la ligne `specs/skill-85.md` du tableau ci-dessous est **descriptive**,
et le § Vérification ne compte pas les chemins du commit.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `tools/sdd/preflight.mjs` | **SKILL-13 / SKILL-14** | `repoSlug` : passe scp sur le dernier segment (D1) ; `isUsableSlug` : prédicat élargi (D2). Les **commentaires de contrat** des deux fonctions sont mis à jour |
| `specs/skill-85.md` | **SKILL-85** | bandeau d'amendement adjacent, dans le `### D1` — corps **non** réécrit |
| `__tests__/sdd-preflight-coherence.test.js` | **SKILL-13 / SKILL-14** | cas du `describe('deriveWorktreePath(targetRoot, id)')` (§ Tests) |
| `__tests__/preflight-contract-bandeau-coherence.test.js` | **SKILL-106** (le crée) | un `describe` de plus, pour le bandeau de D3 (§ Tests) |

**Rien d'autre.**

- Pas de `steps/cross-repo.md`, pas de `commands/sdd-run-ticket.md` : le champ
  `worktreePath` garde son nom, son type et sa place ; seule sa **valeur** change, sur
  des remotes qui ne produisaient jusqu'ici aucun chemin créable.
- Pas de `specs/skill-13.md` : sa D3 décrit `deriveWorktreePath` sans détailler la
  chaîne de résolution du slug (elle vit chez SKILL-85, D1). Son bandeau est l'objet
  de SKILL-86.
- Pas de `__tests__/skill-size-ceiling-coherence.test.js` : aucun fichier sous plafond
  (`commands/`, `prompts/`, `steps/`, `rules/`, `CLAUDE.md`) n'est touché.
- Pas de `deriveWorktreePath` : elle appelle `repoSlug`, elle ne le réimplémente pas.
- Pas de `gitCwd` ni de `branchFree` : c'est SKILL-106, livré **avant** (ci-dessous).

Si l'implémenteur se trouve obligé de toucher à un fichier hors de ce tableau,
**arrêter et signaler**.

### ✅ Autorisation écrite

**Donnée ici, explicitement.**

- **SKILL-13 / SKILL-14** autorisent SKILL-107 à modifier `tools/sdd/preflight.mjs` —
  **uniquement** `isUsableSlug`, la **règle 1** de `repoSlug`, et les commentaires de
  contrat de ces deux fonctions — et `__tests__/sdd-preflight-coherence.test.js`.
  Restent **interdits** : le corps de `deriveWorktreePath`, les règles 2 et 3 de
  `repoSlug` et leur ordre, le helper `gitCwd` (livré par SKILL-106),
  `determineMode`, `resolveTicket`, `resolveTargetRoot`, `checkSpecOnMain`,
  `locateImplementer`, `main()`, les verbes `resolve` et `locate`, et la forme du JSON
  de sortie.
- ⛔ **`repoSlug` et `isUsableSlug` ne sont PAS exportées, et ne le deviennent pas.**
  La surface exportée du module est l'objet de `specs/skill-13.md` § D3 (« fonctions
  exportées et leurs cas de test ») : l'élargir dépasserait cette autorisation. Tous
  les cas du § Tests passent donc par `deriveWorktreePath`, seule porte publique.
- **SKILL-85** autorise l'ajout du bandeau dans `specs/skill-85.md`, **sans
  réécriture** du corps du `### D1`.

⚠️ **`blockedBy: SKILL-106`** (frontmatter). Les deux tickets éditent
`tools/sdd/preflight.mjs` et `__tests__/sdd-preflight-coherence.test.js`, et ce
ticket-ci **étend** un fichier de test que SKILL-106 crée. Ne pas lancer les deux en
parallèle : le second `/send` buterait au rebase, et le premier arrivé ferait mentir
le § Portée de l'autre. Si `preflight-contract-bandeau-coherence.test.js` n'existe pas
au moment d'implémenter, **arrêter et signaler** — ne pas le créer soi-même.

⚠️ **La modification des cas de test existants est autorisée et attendue, mais
seulement dans le `describe('deriveWorktreePath(targetRoot, id)')`** — c'est le
contrat du slug qui change. Tout autre `describe` du fichier reste vert **sans
modification**, y compris le `describe('main(argv) — garde-fou branchFree')` livré par
SKILL-106.

⚠️ `tools/sdd/preflight.mjs` est figé `text eol=lf` par `.gitattributes` (SKILL-13 :
un `.mjs` en CRLF fait rapporter à Vitest une fausse `SyntaxError` à l'import ESM).
Ne pas réintroduire de CRLF.

**Commit scopé, obligatoire** — `--only` sur les chemins nommés. `$HOME/.claude` est
un checkout vivant, partagé avec d'autres sessions : ni `stash`, ni `clean`, ni
`git add -A`.

## Hors-scope

- **Découper aussi sur `\` pour le dernier segment.** Un remote en chemin local
  Windows (`C:\…\mirrors\foo`) continue de retomber sur la règle 2 plutôt que de
  rendre `foo`. C'est le comportement que SKILL-85 a mesuré et jugé acceptable ; le
  changer élargirait la règle 1 au lieu de la corriger, et n'a aucun cas d'usage sur
  le poste. Un test garde cette frontière.
- **Les noms de périphérique réservés et le point/espace final** (D2) : écartés avec
  leur mesure, pas par omission.
- **Le régime « règle 2 resserrée »** : énoncé en D2, **non couvert** faute de
  fixture montable sur ce poste et faute de CI. Dit, pas caché.
- **Exporter `repoSlug` ou `isUsableSlug`** pour les tester en direct : cela
  élargirait la surface publique du module, objet de `specs/skill-13.md` § D3.
- **Normaliser ou translittérer un slug** (accents, casse, espaces). Un nom valide est
  gardé tel quel ; ce ticket ne fabrique pas de nom, il refuse ceux qui ne sont pas
  des composants de chemin.
- **La portabilité vers un système de fichiers POSIX.** La liste noire est celle de
  Windows, **sur-ensemble** de la contrainte POSIX (`/` et `NUL`) : un slug accepté ici
  est créable partout. Aucune branche par plateforme. ⚠️ Corollaire assumé : sur un
  POSIX, l'assertion « le chemin rendu est créable » ne discriminerait rien
  (`git@h.i:dotfiles-wt` y est créable) — elle a un oracle **parce que** la suite ne
  tourne que sur ce poste Windows, et le § Tests le dit.
- **Deux dépôts distincts au même nom de dépôt** (`…/dotfiles.git` sur deux hôtes) →
  même racine `$HOME/dotfiles-wt/`. Défaut **résiduel de SKILL-85**, sans occurrence
  sur le poste, hors des deux escalades tranchées.
- **Le garde-fou `branchFree`** — c'est SKILL-106.

## Tests

⚠️ Fixtures : **dépôts git jetables** montés en répertoire temporaire, `$HOME` simulé
(`setHome`), démontés en fin de test — le pattern déjà en place dans le fichier
(`initRepo`, `initRepoAt`, `mkNamedDir`, `addOrigin`, `itGit`). **Jamais** contre
`$HOME/.claude`, `~/personal-hub` ni aucun dépôt réel. Tous les cas passent par
`deriveWorktreePath` (seule porte publique — cf. autorisation). Chaque `it` porte en
commentaire la mutation qui doit le faire échouer (D3, SKILL-03, réaffirmé SKILL-04).

⚠️ **Il n'y a pas de CI** (vérifié le 2026-09-04 : pas de `.github/`, `package.json`
n'expose que `vitest run`) : la suite ne tourne que sur ce poste **Windows**. Les
assertions dont l'oracle est le système de fichiers ne discrimineraient rien ailleurs
— c'est dit, pas présumé.

### `__tests__/sdd-preflight-coherence.test.js` — `describe('deriveWorktreePath(targetRoot, id)')`

Les cas existants restent **verts sans modification** : aucun ne porte un remote en
forme scp ni un caractère réservé. Ceux-ci s'y ajoutent — ⚠️ **ce sont des cas NEUFS,
pas des non-régressions** : `ssh://…:22/…` et `git@host:ns/repo.git` ne sont couverts
**nulle part** aujourd'hui (les trois cas existants ne portent que des `https://`), et
ils doivent donc être écrits **avant** la correction comme les autres.

- **Le cas qui a produit le ticket — forme scp plate.** `origin =
  git@gitlab.internal:dotfiles.git`, cible dans un répertoire au nom sans rapport
  (`sdd-git-…`) → `worktreePath === $HOME/dotfiles-wt/foo-01`. L'assertion porte sur
  `dotfiles`, pas sur « absence de `:` » : c'est la preuve que la règle 1 est
  **réparée**, et non court-circuitée vers le basename.
  *Mutation-témoin : retirer la passe scp → `git@gitlab.internal:dotfiles` → rouge.*
- **La passe scp ne casse pas `ssh://…:<port>/…`.** `origin =
  ssh://git@host:22/ns/repo.git` → `$HOME/repo-wt/foo-01`.
  *Mutation-témoin : appliquer la passe `:` **avant** le découpage sur `/` →
  `22/ns/repo`, rejeté, repli basename → rouge. C'est la seule mutation qui prouve
  l'ordre des deux passes, et la raison pour laquelle ce cas existe.*
- **Forme scp AVEC namespace.** `origin = git@host:ns/repo.git` →
  `$HOME/repo-wt/foo-01`.
  *Mutation-témoin : retirer le `.filter(Boolean)` ou découper sur `:` seulement →
  rouge. ⛔ **Pas** « garder ce qui suit le premier `:` au lieu du dernier » : le
  segment retenu (`repo.git`) n'en contient aucun, la mutation serait un **no-op**.*
- **Non-régression `https://` :** le cas `.claude` / `claude-config` existant reste
  vert **sans être modifié**. C'est lui qui garantit que les 60+ worktrees de
  `claude-config` ne sont pas orphelinés.
- **Un caractère réservé dans le slug du distant fait passer à la règle 2.** Cible dans
  un répertoire nommé `hote-clair`, `origin` dont le dernier segment porte un `?` —
  ex. `https://example.com/team/re?po.git` → `$HOME/hote-clair-wt/foo-01`.
  *Mutation-témoin : rétablir l'énumération fermée de SKILL-85 → `re?po` est jugé
  utilisable → rouge.*
- **Le chemin rendu est créable.** Sur le cas scp **et** sur le cas au `?` :
  `fs.mkdirSync(path.dirname(worktreePath), { recursive: true })` ne lève pas. C'est
  l'assertion qui relie le prédicat à ce qu'il prétend garantir, plutôt qu'à une liste
  de caractères. ⚠️ Son oracle est **Windows-seul** (cf. § Hors-scope) — le commentaire
  du `it` le dit, pour qu'un futur portage ne la lise pas comme universelle.
  *Mutation-témoin : tout affaiblissement de D2 → `EINVAL` → rouge.*
- **Le remote local Windows reste rejeté (frontière du § Hors-scope).**
  `origin = C:\Users\gibou\mirrors\foo` (chaîne littérale, aucun chemin réel) → repli
  sur le basename de la cible.
  *Mutation-témoin : découper aussi sur `\` → `foo-wt` → rouge.*
- **Repli 3 inchangé** : racine de lecteur (basename vide) → `$HOME/repo-wt/…`, aucun
  `throw`. Le cas existe et **ne doit pas bouger**.

⛔ **Pas de cas pour « le prédicat élargi s'applique aussi à la règle 2 ».** Les deux
fixtures envisageables échouent : un répertoire au nom réservé est immontable sur ce
poste (mesuré, `EINVAL`, et il n'y a pas de CI Linux), et le repli « basename `..` »
ne prouve rien puisque `..` figure **déjà** dans l'énumération d'origine — la
mutation-témoin resterait verte. Le régime est déclaré non couvert en D2 plutôt que
faussement couvert par un `skip` ou par un test vacue.

### `__tests__/preflight-contract-bandeau-coherence.test.js` — le bandeau de D3

Fichier **créé par SKILL-106** ; ce ticket y ajoute un `describe`, sans réorganiser le
fichier ni toucher à ses assertions.

⚠️ **Ancrage par ancres littérales** (`extractBetweenAnchors`), comme le fichier
l'établit : `extractSection` du helper partagé borne sur `/^##\s/` et **ne coupe pas**
sur `### `. Employé ici, il rendrait une « section » `### D1` courant jusqu'au
`## Portée` — donc englobant `### D2` et `### D3` : le bandeau serait accepté n'importe
où dans les trois, et l'assertion « le corps d'origine reste lisible » cesserait de
garantir que D1 n'a pas été réécrite.

Le détecteur du motif vient du helper **partagé**
`__tests__/helpers/bandeau-amendement.js` (promu par SKILL-106) — pas d'une constante
recopiée.

- **Le point amendé du `### D1` de `specs/skill-85.md` porte, ADJACENT, un bandeau
  nommant `[[SKILL-107]]`.**
  *Mutation-témoin : retirer le bandeau → rouge. Mutation-témoin : le poser en tête du
  `## Correction attendue` → rouge.*
- **Le corps d'origine du `### D1` reste lisible tel quel** : l'énumération fermée
  (« vide, vaut `.` ou `..`, ou contient un séparateur de chemin ») y est toujours,
  non réécrite.
  *Mutation-témoin : corriger l'énumération sur place → rouge.*
- **Le bandeau renvoie vers `specs/skill-107.md`.**
  *Mutation-témoin : un bandeau sans renvoi → rouge.*
- **La déixis n'est pas inversée** : `specs/skill-85.md` ne contient pas
  `Ce ticket amende [[SKILL-107]]`.
  *Mutation-témoin : écrire la forme inversée → rouge.*

### La suite entière

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence
(`<home>/claude-config-wt/<nom>`) et gitignore `node_modules/` : `npm install` dans le
worktree est un préalable **explicite** à `npm test`. Constater plutôt que présumer :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

## Vérification

1. **Rouge d'abord (étape 2 du SDD).** Le cas fondateur — « forme scp plate →
   `$HOME/dotfiles-wt/…` » — est écrit **avant** la correction et est rouge contre le
   `preflight.mjs` actuel (il rend `git@gitlab.internal:dotfiles-wt`). Le rouge est
   naturel, aucune mutation à fabriquer.

2. **Les mutations-témoins** du § Tests sont appliquées réellement, une à une, le rouge
   **constaté**, puis révoquées — dans le worktree du ticket. Le rapport les liste avec
   leur résultat **observé**, jamais annoncé. ⚠️ Trois mutations écartées en cours de
   maturation parce qu'elles étaient des **no-op** (§ Tests) : ne pas les réintroduire
   pour faire nombre.

3. **Mesure d'acceptation — la correction** : le script `.mjs` du § Symptôme, rejoué
   tel quel. Attendu **après** correction : `<H>/dotfiles-wt/foo-01`, là où il rendait
   `<H>/git@gitlab.internal:dotfiles-wt/foo-01` avant.
   ⛔ Ne pas le réécrire en Bash avec `mktemp -d` : la sortie deviendrait
   `<H>/tmp.XXXX-wt/foo-01` **avant comme après** la correction, et le vérificateur
   conclurait à un ticket déjà fait (mesuré, § Symptôme).

4. **Mesure d'acceptation — non-régression sur les deux dépôts réels** (lectures
   seules : un `git remote get-url`, rien d'autre), depuis le worktree du ticket :

   ```bash
   node -e "const h=require('os').homedir();import('./tools/sdd/preflight.mjs').then(m=>{console.log(m.deriveWorktreePath(h+'/.claude','SKILL-107').worktreePath);console.log(m.deriveWorktreePath(h+'/personal-hub','SDD-99').worktreePath)})"
   ```

   attendu, **inchangé au caractère près** vs avant le ticket :
   `…/claude-config-wt/skill-107` puis `…/personal-hub-wt/sdd-99`.

5. **Aucun autre `describe` n'a bougé** :

   ```bash
   git diff main..HEAD -- __tests__/sdd-preflight-coherence.test.js
   ```

   les suppressions doivent toutes être **à l'intérieur** du
   `describe('deriveWorktreePath…')`. Une ligne supprimée ailleurs signifierait qu'on a
   ajusté un test au lieu de corriger le code.

6. **Seules `isUsableSlug` et la règle 1 de `repoSlug` sont touchées** :

   ```bash
   git diff main..HEAD -- tools/sdd/preflight.mjs
   ```

   le diff ne doit contenir que ces deux corps et leurs commentaires de contrat — pas
   une ligne de `deriveWorktreePath`, ni des règles 2 et 3, ni de `gitCwd`, ni de
   `branchFree`. Aucun `export` de plus.

7. **`specs/skill-85.md` n'est pas réécrite** :

   ```bash
   git diff main..HEAD -- specs/skill-85.md
   ```

   le diff ne doit contenir que des lignes **ajoutées** (le bandeau), aucune ligne
   supprimée. ⚠️ SKILL-106 y a déjà ajouté un bandeau et les marqueurs de fermeture
   d'escalade : la plage comparée est `main..HEAD`, donc ces ajouts-là n'y figurent
   pas.

8. **Le fichier est toujours en LF** — ⚠️ `grep -c` sort en **1** quand il ne trouve
   rien ; la forme ci-dessous rend `0` **et** sort en 0 :

   ```bash
   node -p "(require('fs').readFileSync('tools/sdd/preflight.mjs','utf8').match(/\r/g)||[]).length"
   ```

   attendu : **0**.

9. **La suite entière est verte** : `npm test`.

10. **Le commit est scopé** : `git show --stat HEAD` ne liste que des chemins du
    § Portée. ⚠️ Pas de **compte** attendu (`specs/skill-104.md` § D2) : seule
    l'appartenance au tableau se contrôle.

## Challenge

Deux challengers vierges (lentilles **archi** et **sceptique**), lot
`SKILL-85,SKILL-106,SKILL-107`, 2026-09-04. Objections et issue.

- **C1 · Symptôme / Vérification · révisée, et c'est la plus grave.** « Le bloc ne
  reproduit pas ce qu'il annonce : `mktemp -d` rend `/tmp/…`, `git -C` échoue via
  `spawnSync`, `repoSlug` retombe **silencieusement** sur la règle 2, sortie
  `…/tmp.XXXX-wt/foo-01`. » Les deux challengers l'ont mesuré indépendamment.
  **Objection juste** — la reproduction est passée en script `.mjs` à chemin natif,
  re-mesurée, et le piège est écrit en ⛔ dans le § Symptôme comme dans la
  Vérification 3. Le § Symptôme d'un ticket sur `repoSlug` tombait dans le piège que
  `repoSlug` documente.
- **C2 · Cause racine · révisée.** « "Il faut les deux défauts" est vrai pour
  expliquer, faux pour corriger, et la spec ne hiérarchise pas. » **Objection juste** —
  D2 est déclarée la correction, D1 la restauration d'intention, et c'est D2 qui prime
  en cas de conflit de portée.
- **C3 · Correction attendue (D1) · révisée.** « "Dernier `:`" et "`.git` après" sont
  **inobservables** sur les quatre régimes : de la prose en gras qu'aucun cas ne
  discrimine. » **Objection juste** — les deux précisions sont retirées et remplacées
  par un ⛔ qui dit pourquoi, et deux mutations-témoins no-op ont disparu avec elles.
- **C4 · Correction attendue (D2) · révisée.** « La liste noire est présentée comme
  "l'ensemble des réservés Windows" mais la mesure n'en teste que six sur neuf
  (contrôle 7). » **Objection juste** — la mesure a été rejouée sur les **neuf**
  caractères, plus un caractère de contrôle et trois témoins (`nul-wt`, `fin.-wt`,
  `comptabilité-wt`), et le § Symptôme porte le tableau complet avec les `errno`.
  `comptabilité-wt` n'était pas mesuré : c'est pourtant lui qui justifie la liste noire
  contre la liste blanche.
- **C5 · Tests (règle 2) · révisée.** « Le régime "le prédicat s'applique aussi à la
  règle 2" est intestable : la fixture principale part en `skip` sous Windows, et le
  repli "basename `..`" est inopérant puisque `..` est déjà dans l'énumération
  d'origine — la mutation-témoin reste **verte**. » **Objection juste** — le cas est
  retiré, et le régime est déclaré **non couvert** en D2 et au § Hors-scope, avec sa
  raison mesurée. Un test vacue aurait été pire que pas de test.
- **C6 · Tests (`repoSlug` non exportée) · révisée.** « Le repli est écrit "en appelant
  `repoSlug`", or elle n'est pas exportée ; l'exporter change la surface du module,
  objet de `specs/skill-13.md` § D3, hors autorisation. » Vérifié. **Objection juste**
  — l'interdiction d'exporter est écrite dans l'autorisation, et tous les cas passent
  par `deriveWorktreePath`.
- **C7 · Tests (mutations no-op) · révisée.** « Trois des huit mutations-témoins ne
  peuvent pas rougir. » Vérifié une à une. **Objection juste** — deux disparaissent
  avec C3, la troisième (« premier vs dernier `:` ») est remplacée par une mutation
  qui mord, et le ⛔ dit pourquoi l'ancienne était un no-op.
- **C8 · Tests (oracle Windows) · révisée.** « `mkdirSync … not.toThrow` n'a d'oracle
  que sous Windows, et la spec ne le dit pas. » Vérifié : pas de `.github/`, pas de CI.
  **Objection juste** — dit au § Tests, au § Hors-scope, et dans le commentaire du
  `it`.
- **C9 · Tests (`extractSection`) · révisée.** « Sa borne est `/^##\s/`, qui ne coupe
  pas sur `### ` : la "section" `### D1` court jusqu'au `## Portée` et embarque D2/D3. »
  **Objection juste** — ancrage par ancres littérales, et la raison est écrite pour que
  le prochain amendeur ne rechute pas.
- **C10 · Tests (non-régression) · révisée.** « `ssh://…` et `git@host:ns/…` ne sont
  couverts nulle part : ce sont des cas **neufs**, pas des non-régressions, et
  présentés comme acquis ils seraient écrits après la correction. » Vérifié (les trois
  cas existants ne portent que des `https://`). **Objection juste** — reclassés, avec
  l'exigence explicite de les écrire avant.
- **C11 · Portée (ordre) · révisée.** « Dépendance dure sur un fichier créé par
  SKILL-106, deux fichiers partagés, aucune contrainte d'ordre ni conduite à tenir si
  le fichier manque. » **Objection juste** — `blockedBy: SKILL-106` au frontmatter,
  rappel dans l'autorisation, et conduite écrite : arrêter et signaler, ne pas créer le
  fichier soi-même.
- **C12 · Portée (`specs/skill-104.md`) · révisée.** Même issue que pour SKILL-106 : la
  ligne de spec est déclarée descriptive, et le § Vérification ne compte plus les
  chemins.
- **C13 · Correction attendue (D2) · notée, hors-scope motivé.** « Rien ne dit ce qui
  arrive quand les trois règles échouent et que le repli `repo` collisionne entre deux
  dépôts. » Le régime existe déjà avant ce ticket (deux dépôts homonymes rendent la
  même racine) ; il n'est ni créé ni aggravé par D2, dont le resserrement ne porte que
  sur des slugs qui ne produisaient aucun chemin créable. Porté au § Hors-scope comme
  résiduel de SKILL-85, sans occurrence sur le poste.
- **C14 · Lot (fermeture des escalades) · défendue.** Même défense que
  `specs/skill-106.md` § Challenge C16 : `commands/mature.md` § Étape 4 met la
  fermeture à la charge de la passe de maturation, pas du ticket traitant. Les deux
  marqueurs et les deux lignes de diagnostic sont écrits dans `specs/skill-85.md` dans
  la même passe, avant tout code.
- **C15 · Lot (doublon de doctrine) · révisée.** « Les § D4/D3 des deux tickets
  recopient mot pour mot la même justification du bandeau. » **Objection juste** — le
  § D3 de ce ticket **cite** `specs/skill-106.md` § D4 au lieu de la redire.

## Escalades (D10)

### E1 (constat d'Étape 6.6) — le ⚠️ d'ordonnancement du § D1 est mesurément faux, et l'implémenteur n'avait pas autorité dessus
→ Traitée par SKILL-105 (2026-09-04).

**Source inhabituelle, à dire d'emblée** : cette escalade ne vient pas d'une
disposition `escaladé — E1` du registre — le finding 4 de la gate est disposé
`corrigé`, et il l'est réellement, dans les deux endroits où l'implémenteur pouvait
agir (le commentaire de contrat de `repoSlug` et le commentaire du `it` `ssh://`).
Elle vient d'un **constat de l'orchestrateur à l'Étape 6.6**, en croisant ce finding
avec le § D1 de cette spec, que le § Portée du ticket **n'autorise pas** à modifier.
`/sdd-run-ticket` § Étape 6.6.5 n'énumère pas cette source ; l'escalade est écrite
quand même, parce que sans elle l'information se perdrait avec la session — et le
manque est signalé comme tel. Même geste que `specs/skill-102.md` § Escalades (D10).

**Ce que la gate a trouvé, et ce qui le prouve.** Le § D1 de cette spec porte :

> ⚠️ **Le cas `ssh://…:22/…` est la raison de découper sur `/` D'ABORD** : le `:` du
> port y précède le chemin. Inverser l'ordre des deux passes rendrait `22/ns/repo` —
> un slug qui contient un `/`, donc rejeté, donc un repli silencieux sur le basename.
> C'est la **seule** clause d'ordonnancement de D1 qui soit discriminante, et elle a
> son cas de test.

Les deux affirmations sont fausses. Les deux passes sont **commutatives** : couper
tout ce qui précède le dernier `:` fait disparaître le `:` du port **avec** tout ce
qui le précède, et le re-découpage sur `/` rend ensuite le même dernier segment.
`'22/ns/repo.git'.split('/').filter(Boolean).pop()` vaut `'repo.git'`, pas
`'22/ns/repo'`.

Mesuré le 2026-09-04, par l'orchestrateur, indépendamment des relecteurs — les deux
ordres comparés sur les six URL du corpus de cette spec :

```js
const livre   = (u) => { let l = u.split('/').filter(Boolean).pop() || ''; const i = l.lastIndexOf(':'); if (i !== -1) l = l.slice(i + 1); return l.replace(/\.git$/, ''); };
const inverse = (u) => { let v = u; const i = v.lastIndexOf(':'); if (i !== -1) v = v.slice(i + 1); return (v.split('/').filter(Boolean).pop() || '').replace(/\.git$/, ''); };
```

→ **identique sur les six**, `ssh://git@host:22/ns/repo.git` compris (`repo` des deux
côtés). Aucune mutation d'inversion ne peut donc rougir un test, et la clause « elle
a son cas de test » n'a pas d'objet.

**Ce qui protège réellement `ssh://…:<port>/…`** n'est pas l'ordre des deux passes,
mais le fait de ne pas **remplacer** le découpage primaire (`/`) par le secondaire
(`:`) — c'est la mutation qui mord, et c'est celle que porte désormais le `it`
« forme scp AVEC namespace ».

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Le § Portée de ce ticket
énumère quatre fichiers et ne contient pas `specs/skill-107.md` — la spec du ticket
lui-même. Corriger le ⚠️ aurait été réécrire le contrat en le mettant en œuvre,
exactement ce que le § Cause racine de cette spec reproche à SKILL-85. C'est une
question de **quoi**, pas de **comment**.

**Ironie utile, à ne pas perdre** : le paragraphe ⛔ qui suit immédiatement ce ⚠️
dans le § D1 écarte **deux** précisions d'ordonnancement au motif exact
qu'« aucun régime ne les discrimine » et qu'elles produiraient « des
mutations-témoins qui ne peuvent pas rougir ». Le raisonnement était juste, la liste
incomplète d'un élément : celui qui restait au-dessus, en gras.

**Issues possibles, non tranchées.**

1. Poser un bandeau `⚠️ **Amendée par [[SKILL-NN]]**` adjacent au ⚠️ du § D1,
   nommant le ticket qui le corrige — la doctrine que ce ticket applique lui-même à
   `specs/skill-85.md` § D1. Coût : un ticket de plus pour deux lignes.
2. Réécrire le ⚠️ sur place, dans cette spec, **avant** son passage en `shipped`.
   ⛔ Écarté d'avance ? Non : la convention « une spec livrée est un compte rendu
   daté » protège les specs **déjà livrées** ; celle-ci ne l'est pas encore au moment
   du constat. Mais la réécrire sortirait du § Portée du ticket en cours, qui est
   précisément ce qui a rendu l'escalade nécessaire.
3. Laisser le ⚠️ tel quel. Cette spec devient un compte rendu daté portant une
   affirmation mesurée fausse, et elle est le **domicile** vers lequel renvoient le
   commentaire de `repoSlug` et le bandeau posé dans `specs/skill-85.md` § D1 — donc
   le premier endroit qu'un lecteur du contrat du slug ouvrira.
4. Retirer la clause sans rien mettre à la place : l'ordre des deux passes devient un
   choix d'implémentation non contraint, ce qu'il est en fait.

**Diagnostic de méthode — contrôle 7.** « Une clause qui énonce un fait constatable
— état du dépôt ou comportement d'une dépendance tierce — cite le moyen de le
constater : la commande pour un état du dépôt, […] pas sa sortie, le moyen, pour que
le lecteur le rejoue. » Le ⚠️ énonce un fait parfaitement constatable — « inverser
l'ordre rendrait `22/ns/repo` » — et ne cite aucun moyen de le constater. Il a été
dérivé par lecture, jamais exécuté. Les six lignes de mesure ci-dessus tiennent en
deux expressions et auraient renversé la clause en une seconde ; le même § D1
contient, trois lignes plus bas, un ⛔ qui applique correctement ce contrôle à deux
autres clauses — la méthode a été appliquée en dessous, pas au-dessus.

**Arbitrage (2026-09-04).** Issue **1** retenue : un bandeau `⚠️ **Amendée par
[[SKILL-105]]**` adjacent au ⚠️ du § D1, nommant ce qui est faux — les deux passes
sont **commutatives**, mesuré sur les six URL du corpus — et ce qui protège
réellement `ssh://…:<port>/…` : ne pas **remplacer** le découpage primaire (`/`) par
le secondaire (`:`). Le corps du ⚠️ n'est pas réécrit. Porté par
[SKILL-105](skill-105.md), § Portée.

**L'issue 2 est caduque, et son motif compte.** Elle supposait de réécrire le ⚠️
« **avant** son passage en `shipped` » ; ce ticket est `shipped` depuis (constaté
dans `backlog.json`), et la convention « spec livrée = compte rendu daté »
(`commands/mature.md` § Étape 5) s'applique désormais pleinement. **L'issue 4**
(retirer la clause) tombe pour la même raison : elle réécrit. **L'issue 3** (laisser
tel quel) est écartée par ce qu'elle coûte — cette spec est le **domicile** vers
lequel renvoient le commentaire de contrat de `repoSlug` et le bandeau posé dans
`specs/skill-85.md` § D1, donc le premier endroit qu'un lecteur du contrat du slug
ouvre.
