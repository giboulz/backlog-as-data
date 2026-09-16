---
id: SKILL-106
title: SKILL-85 E1 finding 3 : garde-fou branchFree — la collision de branche vue AVANT le hook start
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-04
---

# SKILL-106

## Symptôme

Mesuré le 2026-09-04, sur dépôt git jetable. Le bloc est **rejoué tel quel** depuis
Git Bash, à la racine d'un worktree de `claude-config` :

```bash
T="$(node -p "require('path').join(require('os').tmpdir(),'sdd-'+Date.now()).split(String.fromCharCode(92)).join('/')")"
git init -q "$T"; git -C "$T" symbolic-ref HEAD refs/heads/main
git -C "$T" config user.email t@e.com; git -C "$T" config user.name T; git -C "$T" config commit.gpgsign false
mkdir -p "$T/specs"
printf -- '---\nid: FOO-01\ntype: ticket\nstatus: todo\nmodel: sonnet\neffort: low\nreview: light\n---\n' > "$T/specs/foo-01.md"
git -C "$T" add -A; git -C "$T" commit -qm init --no-gpg-sign
git -C "$T" worktree add "$T-wt" -b claude/foo-01 main
git -C "$T" worktree remove "$T-wt"
git -C "$T" branch --list 'claude/*'
node tools/sdd/preflight.mjs resolve --ticket FOO-01 --session-root "$(git rev-parse --show-toplevel)" --repo "$T"
```

⚠️ **`T` est construit par `node`, pas par `mktemp`** : `mktemp -d` rend un chemin
MSYS (`/tmp/…`) que le binaire git natif ne traduit pas quand `preflight.mjs`
l'appelle par `spawnSync` (sans shell). C'est le piège que documente déjà le
commentaire de `repoSlug` (`tools/sdd/preflight.mjs:207-227`), et il ferait ici
échouer `--repo` au lieu de montrer le défaut.

Sortie mesurée :

```
  claude/foo-01                      ← la branche SURVIT au worktree remove
"guards": { "specOnMain": true, "statusGate": "ok",
            "worktreePathFree": true, "worktreeUnderTarget": false }
```

Le chemin est **libre**, la branche ne l'est pas, et le préflight sort **vert**. Or
c'est la seule chose que `guards.worktreePathFree` constate
(`tools/sdd/preflight.mjs:462`, `worktreePathFree = !fs.existsSync(worktreePath)`).

Ce que `/sdd-run-ticket` fait ensuite, en mode **cross-repo** :

| Étape | Ce qui se passe |
|---|---|
| 4.5 (`steps/cross-repo.md`) | `worktreePathFree: true` → **aucun refus** |
| 5 | récap affiché, l'utilisateur confirme |
| 5.5 | hook `start` posé : le ticket est **committé `wip` sur le `main` du repo cible** |
| 5.7 | `git worktree add … -b claude/<id> main` → `fatal: a branch named … already exists` (exit non nul — 255 mesuré sous Git Bash/MSYS) |

Le cycle s'arrête **sans worktree**, en laissant le ticket `wip` sur `main` — un état
qu'il faut réparer à la main (`set <ID> status=todo`), et que le § Récap de
`/sdd-run-ticket` avait pourtant annoncé comme sûr.

## Cause racine

### Le trou lui-même

`preflight resolve` n'interroge **aucune** référence git. Ses deux garde-fous de
worktree portent sur le chemin (`worktreePathFree`) et sur son emplacement
(`worktreeUnderTarget`) ; le prédicat que `git worktree add -b <branche>` applique
réellement — « la référence `refs/heads/<branche>` est **créable** » — n'est constaté
nulle part, ni par l'outil, ni par la prose de l'Étape 4.5.

⚠️ **« Créable », pas « absente ».** Deux causes distinctes font échouer la création,
toutes deux mesurées le 2026-09-04 sur dépôt jetable :

| Cause | Ce qui existe | Message de `worktree add -b claude/foo-01` |
|---|---|---|
| **homonyme** | `refs/heads/claude/foo-01` | `fatal: a branch named 'claude/foo-01' already exists` |
| **conflit D/F** | `refs/heads/claude` (branche nue) | `fatal: cannot lock ref 'refs/heads/claude/foo-01': 'refs/heads/claude' exists; cannot create 'refs/heads/claude/foo-01'` |

Dans le second cas, `git rev-parse --verify --quiet refs/heads/claude/foo-01` sort en
**1** — « la branche n'existe pas » — alors que la création est impossible. Un
garde-fou bâti sur la seule absence de l'homonyme serait donc **vacué** sur cette
classe, et le cycle mourrait à nouveau après le hook `start`. C'est la raison de
l'oracle retenu en D1, et non `rev-parse`.

### Ce n'est PAS un défaut introduit par SKILL-85

L'escalade E1 de `specs/skill-85.md:367` décrit le cas par le **résidu**
`~/claude-config-wt/sdd-12`, et son issue 4 propose de ne rien faire au motif que
« le cas ne concerne aujourd'hui qu'un seul worktree du poste, et disparaît le jour
où il est retiré ». La mesure du § Symptôme **réfute** ce motif : `git worktree
remove` — le geste de nettoyage normal, celui que `/worktree-clean` exécute (vérifié :
`worktree remove` + `prune`, **jamais** de `branch -d/-D`) — laisse la branche derrière
lui. Tout id déjà passé par un cycle cross-repo, puis nettoyé, rejoue le scénario,
quelle que soit la racine.

Ce que SKILL-85 a changé n'est donc pas la nature du défaut mais sa **fréquence** :
avant lui, la dérivation retombant sur la même racine, une collision de branche
s'accompagnait *souvent* d'une collision de chemin, et `worktreePathFree` la
rattrapait **par accident**. Le § D2 de `specs/skill-85.md:152` s'est appuyé sur cet
accident (« `guards.worktreePathFree` continue de refuser un chemin occupé ») pour
justifier le retrait du cas (d), sans nommer le cas que ce retrait invalidait.

### Pourquoi l'implémenteur de SKILL-85 ne pouvait pas le corriger

Son autorisation écrite gelait `main()`, le verbe `resolve` et « la forme du JSON de
sortie (mêmes champs, mêmes noms) ». Toute correction traverse l'un des trois. Le
présent ticket est cette autorisation, donnée au § Portée.

## Correction attendue

### D1 — Un garde-fou **distinct**, `guards.branchFree`

`mainResolve` (`tools/sdd/preflight.mjs`) émet un champ de plus sous `guards` :

```
"branchFree": true      // Etape 4.5 : refs/heads/<branch> est CREABLE dans le repo cible
```

Sémantique : **la référence `refs/heads/<branch>` peut être créée dans le dépôt
cible**. Constatée sur l'inventaire des têtes, pas sur la seule absence de l'homonyme
(§ Cause racine) :

```bash
git -C <targetRoot> for-each-ref --format=%(refname) refs/heads/
```

`branchFree` vaut `false` dès qu'une des lignes rendues, appelons-la `R`, **entre en
conflit** avec `refs/heads/<branch>`, au sens du modèle de références de git :

- `R` est **égale** à `refs/heads/<branch>` (homonyme) ;
- `R` est un **préfixe de répertoire** de `refs/heads/<branch>` (`R + "/"` en est un
  préfixe) — le conflit D/F mesuré ;
- `refs/heads/<branch>` est un **préfixe de répertoire** de `R` — le conflit D/F
  symétrique, qu'aucun id de ticket ne produit aujourd'hui (les ids n'ont pas de `/`)
  mais que le prédicat couvre sans coût.

`branchFree` vaut `true` dans tous les autres cas, y compris quand la commande sort
en code non nul (dépôt illisible) : le garde-fou ne fabrique pas de refus sur un
échec d'outillage — c'est `--repo` qui a déjà validé la cible.

**Régimes** — les deux, énoncés parce que `mainResolve` a deux branches :

- mode `cross-repo` : `branchFree` calculé comme ci-dessus ;
- mode `same-repo` : `branchFree: true`, **sans appel git** — même régime que
  `worktreePathFree`/`worktreeUnderTarget` dans ce mode. `worktreePath` et `branch`
  y valent `null` : il n'y a pas de branche dérivée à interroger.

⚠️ **La normalisation de `targetRoot` avant `git -C` est PROMUE en helper partagé, pas
recopiée.** `repoSlug` porte aujourd'hui, en ligne, **deux** gestes que son ⚠️ de dix
lignes justifie (`tools/sdd/preflight.mjs:213-227`) :

1. `toPosixPath(targetRoot)` — le binaire git natif ne traduit pas une racine MSYS
   (`/c/…`) ;
2. un **lecteur nu** (`c:`, sans slash) est reforcé en racine explicite (`c:/`) —
   mesuré par SKILL-85 : `git -C c:` rend le dépôt du **process courant**, pas une
   erreur.

Recopier la première et oublier la seconde donnerait un `branchFree` calculé sur le
dépôt de la **session** au lieu de la cible — un garde-fou vacué en silence,
exactement ce que ce ticket existe pour supprimer. Le geste devient donc un helper
privé (`gitCwd(root)`), et `repoSlug` **l'appelle** au lieu de le porter en ligne :
c'est son deuxième appelant réel, seuil de promotion en vigueur dans ce dépôt
(`__tests__/helpers/prompt-blocks.js`, en-tête D3). Le ⚠️ explicatif suit le code
qu'il explique.

⛔ **Aucun autre champ ne change**, ni de nom ni de valeur. `worktreePathFree` garde
sa sémantique de pure existence de chemin : les deux prédicats restent séparés parce
que leurs **diagnostics** diffèrent (chemin occupé → une session voisine tourne ;
référence non créable → une branche orpheline, invisible de `worktree list`).

### D2 — L'Étape 4.5 refuse sur ce garde-fou, avant le récap

`steps/cross-repo.md`, § Étape 4.5, « Assertions lues des garde-fous » : une
**troisième** puce, de même forme que les deux existantes.

- `guards.branchFree` vaut `false` → **REFUS**. **Stopper** avant le récap.
- Le message nomme la branche et donne **l'oracle qui la montre** :

  ```bash
  git -C "<racine_cible>" branch --list 'claude/*'
  ```

  ⚠️ **Pas `git worktree list`.** Sur le cas fondateur — branche survivant à un
  `worktree remove` — `worktree list` n'affiche **rien** qui concerne la branche : un
  utilisateur renvoyé vers lui lirait une liste muette et conclurait à un faux
  positif du garde-fou. `worktree list` n'est le bon outil que pour la seconde
  lecture (« la branche est checkoutée ailleurs »), et le message la donne comme
  telle.
- Les deux lectures possibles sont dites : soit un cycle voisin travaille dessus
  (l'Étape 1.5 aurait dû le voir en `wip`), soit c'est une branche **orpheline**
  laissée par un `worktree remove`. Dans le second cas le message nomme le remède —
  `git -C "<racine_cible>" branch -D "<branche_cible>"` — **sans le jouer**.
- ⛔ **Aucune réparation automatique.** Ne pas supprimer la branche, ne pas dériver
  un autre nom, ne pas passer en `--force` : le skill stoppe et signale, exactement
  comme sur les deux autres garde-fous.

Ce que cette puce achète, et c'est tout son intérêt : le refus tombe **avant** le
récap de l'Étape 5, donc **avant** le hook `start` de l'Étape 5.5 — le ticket n'est
jamais committé `wip` pour rien.

**L'Étape 5.7 est retouchée d'un mot, et c'est nécessaire.** Son avant-dernière puce
dit aujourd'hui « `worktree add` échoue de lui-même **sur un chemin occupé** » : elle
couvre la course avec une session voisine sur le **chemin**, pas sur la **branche**.
Or c'est la seule prose que l'orchestrateur trouvera s'il reçoit
`fatal: a branch named … already exists` entre la confirmation et le montage. La puce
est généralisée (« sur un chemin **ou une branche** déjà pris ») ; sa conclusion — ne
pas forcer, ne pas dériver un chemin de rechange, stopper et signaler — est déjà la
bonne et ne change pas.

⛔ **Rien d'autre dans l'Étape 5.7** : ni nouvelle commande, ni nouveau bloc.

### D3 — Le plafond `steps/` est franchi : il est re-mesuré dans le même commit

Les deux fichiers de `steps/` pèsent **8964** octets (LF) pour un
`PLAFOND_STEPS = 8968` (`__tests__/skill-size-ceiling-coherence.test.js:350`) —
**marge : 4 octets**. Les gestes de D2 la franchissent avec certitude.

⛔ **Le constat se lit dans l'instrument, il ne se ré-implémente pas.** Le fichier
mesure `steps/` par `listeMdRecursive` + `mesure()` — **récursif** depuis la reprise
SKILL-97, écrite précisément parce qu'un comparateur recopié diverge en silence. La
valeur se lit donc dans le message d'échec de S5 :

```bash
npm test -- skill-size-ceiling
```

→ `steps/ pèse <N> octets (LF) au total (…), au-dessus du plafond 8968.` C'est `<N>`
qu'on grave, jamais un chiffre obtenu par un `readdirSync` recopié dans un
`node -e` (qui, lui, est à plat : le jour où `steps/` gagne un sous-dossier, il dirait
« il reste de la marge » pendant que S5 est rouge).

Le plafond est relevé **dans le commit de ce ticket**, selon la doctrine que le
fichier pose lui-même (§ « La mesure », le ⛔ de la **décision 2** : « pour rehausser
un plafond, RE-MESURE avec `mesure()` ci-dessous — ne retranche jamais de la taille
affichée par le disque un chiffre lu ici ») :

- valeur **re-mesurée après** rédaction définitive de D2, jamais un delta estimé ;
- un commentaire adjacent à la constante dit **qui** l'a relevée, **quand**, et **ce
  qui a été ajouté** — même forme que les deux re-mesures qu'elle porte déjà.

⛔ **Ce fichier reste réservé aux plafonds** : aucune assertion de prose n'y est
ajoutée.

### D4 — Les specs livrées qui documentent ce contrat reçoivent leur bandeau **ici**

Quatre sections deviennent fausses par omission. Une spec livrée est un **compte rendu
daté**, pas un contrat vivant : aucune n'est réécrite ; chacune reçoit un bandeau.

| Fichier · section | Ce qui devient faux |
|---|---|
| `specs/skill-13.md` `## D2` (bloc de champs, :80-86) | le bloc `guards` y est donné en **extension**, trois champs ; il en a quatre |
| `specs/skill-13.md` `## D3` (puce `main(argv)`, :143-149) | l'**inventaire** des cas de `main(argv)`, (a)…(d), dont le ⚠️ final dit « la spec les liste tous ci-dessus exprès » |
| `specs/skill-13.md` `## D4` (puce Étape 4.5, :164-166) | « les assertions `worktreeUnderTarget`/`worktreePathFree` lues de `guards` » — il y en a trois |
| `specs/skill-85.md` `## Correction attendue` (§ D2, la clause de :152) | « `guards.worktreePathFree` continue de refuser un chemin occupé », donnée comme ce qui compense le retrait du cas (d) — c'est la clause que l'escalade a réfutée |

**Forme, constatée sur le corpus** — un **paragraphe**
`⚠️ **Amendée par [[SKILL-106]]**`, séparé par des lignes vides, **pas** un blockquote
`>` (l'en-tête de `__tests__/amended-phrase-bandeau-coherence.test.js` établit la
convention sur `specs/skill-13.md`, `skill-24.md`, `skill-70.md`, `skill-80.md`).

**Placement : ADJACENT au point amendé, pas en tête de section.** C'est ce que fait le
seul bandeau déjà présent dans `specs/skill-13.md` (:123, **à l'intérieur** de la puce
`determineMode`), et la doctrine que SKILL-81 énonce. Un bandeau en tête de `## D4`
ferait lire ses cinq puces comme amendées alors qu'une seule l'est.

⚠️ **Déixis** — le bandeau vit chez l'**amendé**, donc « ce ticket » y résout sur
SKILL-13 (ou SKILL-85). Écrire « Ce ticket amende … » inverserait qui amende qui :
c'est l'inversion corrigée par SKILL-50 et verrouillée par
`__tests__/mode-criterion-coherence.test.js:163`. Le bandeau **nomme l'amendeur** et
**renvoie** vers `specs/skill-106.md` § D1 ; le corps de l'amendement reste chez
l'amendeur.

**Pourquoi ici, et pas dans un ticket suivant.** C'est le report qui a produit
SKILL-50 après SKILL-44, puis SKILL-86 après SKILL-85 : deux fois, le comportement a
changé sans que le contrat de référence le dise, deux fois il a fallu un ticket de
rattrapage. Le bandeau coûte deux lignes ; il est posé dans le commit qui rend la
section fausse.

⚠️ **Un bandeau n'est pas un item de portée** — `specs/skill-104.md` § D2 (`wip` au
2026-09-04) pose que le poser est « l'exécution d'une règle », pas un élargissement.
Les deux lignes de spec du tableau du § Portée sont donc **descriptives** : elles
disent où le geste atterrit, elles ne l'autorisent pas au titre d'une décision de
portée, et aucun § Vérification de ce ticket ne compte les chemins du commit.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `tools/sdd/preflight.mjs` | **SKILL-13 / SKILL-14** | helper `gitCwd` promu (appelé par `repoSlug` **et** par le nouveau helper de constat de référence) + champ `guards.branchFree` dans `mainResolve` (D1) |
| `steps/cross-repo.md` | **SKILL-54** | Étape 4.5 : troisième puce de garde-fou ; Étape 5.7 : « chemin occupé » → « chemin ou branche déjà pris » (D2) |
| `specs/skill-13.md` | **SKILL-13** | trois bandeaux d'amendement adjacents (D4) — corps **non** réécrit |
| `specs/skill-85.md` | **SKILL-85** | un bandeau d'amendement adjacent à la clause de son § D2 (D4) — corps **non** réécrit |
| `__tests__/sdd-preflight-coherence.test.js` | **SKILL-13 / SKILL-14** | cas de `branchFree` (§ Tests) |
| `__tests__/commands-shape-coherence.test.js` | **SKILL-27** | l'assertion de l'Étape 4.5 passe de deux à trois garde-fous (§ Tests) |
| `__tests__/skill-size-ceiling-coherence.test.js` | **SKILL-27** | `PLAFOND_STEPS` re-mesuré + commentaire de re-mesure (D3) |
| `__tests__/helpers/bandeau-amendement.js` | **neuf, ce ticket** | le détecteur du motif `⚠️ **Amendée par [[…]]**`, promu (§ Tests) |
| `__tests__/amended-phrase-bandeau-coherence.test.js` | **SKILL-81** | consomme le helper promu au lieu de sa constante locale (§ Tests) |
| `__tests__/preflight-contract-bandeau-coherence.test.js` | **neuf, ce ticket** | les bandeaux de D4 (§ Tests) |

**Rien d'autre.**

- Pas de `commands/sdd-run-ticket.md` : sa seule mention est la ligne générique
  `| guards.* | garde-fous (Étapes 3.5, 4.5) |` (:143), qui reste vraie.
- Pas de `commands/mature.md` : voir `## Challenge`, objection C5 — `/mature` ne lit
  **aucun** garde-fou, et `branchFree` n'est pas un « piège » au sens de son Étape 1.
- Pas de `specs/skill-27.md` : sa puce « L'Étape 4.5 garde ses **deux** assertions »
  (:326) est le compte rendu daté de ce que SKILL-27 a verrouillé ; le ticket ajoute
  une assertion, il n'en retire aucune — la puce reste vraie.
- Pas de `__tests__/helpers/legacy-path-policy.js` : son `bandeauxDe` détecte la
  famille **blockquote `>`** (chemins renommés), pas le motif
  `⚠️ **Amendée par [[…]]**`. Les deux familles restent distinctes ; leur éventuelle
  unification est le sujet déclaré de SKILL-88, pas de celui-ci.

Si l'implémenteur se trouve obligé de toucher à un fichier hors de ce tableau,
**arrêter et signaler**.

### ✅ Autorisation écrite

**Donnée ici, explicitement.**

- **SKILL-13 / SKILL-14** autorisent SKILL-106 à modifier `tools/sdd/preflight.mjs`,
  et **uniquement** pour : (i) extraire le helper `gitCwd` et faire appeler `repoSlug`
  dessus — **sans changer d'un caractère ce que `repoSlug` calcule** ; (ii) ajouter un
  helper privé de constat de référence ; (iii) ajouter le champ `branchFree` à l'objet
  `guards` de `mainResolve`.
  Restent **interdits** : `deriveWorktreePath`, la chaîne de règles de `repoSlug`,
  `isUsableSlug`, `determineMode`, `resolveTicket`, `resolveTargetRoot`,
  `checkSpecOnMain`, `locateImplementer`, le verbe `locate`, et **tout renommage ou
  changement de sémantique d'un champ existant du JSON**.
- **SKILL-13** et **SKILL-85** autorisent l'ajout des bandeaux dans leurs specs,
  **sans réécriture** du corps des sections.
- **SKILL-54** autorise la troisième puce de l'Étape 4.5 et la généralisation d'un
  mot dans l'Étape 5.7, **sans** autre changement de `steps/cross-repo.md`.
- **SKILL-27** autorise la re-mesure de `PLAFOND_STEPS` et le passage de deux à trois
  garde-fous dans l'assertion de l'Étape 4.5. Aucun autre plafond, aucune autre
  assertion.
- **SKILL-81** autorise `amended-phrase-bandeau-coherence.test.js` à consommer le
  helper promu **à la place** de sa constante locale `AMORCE_BANDEAU` — aucune de ses
  assertions ne change, et sa découpe locale `##`/`###` reste locale (son en-tête
  explique pourquoi elle n'est pas promue).

⚠️ **SKILL-107 est `blockedBy: SKILL-106`** : les deux tickets éditent
`tools/sdd/preflight.mjs` et `__tests__/sdd-preflight-coherence.test.js`, et SKILL-107
étend `preflight-contract-bandeau-coherence.test.js` que **ce ticket crée**. Ce
ticket-ci passe **d'abord**, et il ne présume rien de l'autre.

⚠️ `tools/sdd/preflight.mjs` est figé `text eol=lf` par `.gitattributes` (SKILL-13 :
un `.mjs` en CRLF fait rapporter à Vitest une fausse `SyntaxError` à l'import ESM).
Ne pas réintroduire de CRLF.

**Commit scopé, obligatoire** — `--only` sur les chemins nommés. `$HOME/.claude` est
un checkout vivant, partagé avec d'autres sessions : ni `stash`, ni `clean`, ni
`git add -A`.

## Hors-scope

- **Supprimer, renommer ou forcer une branche.** Le ticket **constate** et **nomme le
  remède** dans son message de refus (D2) ; il ne le joue pas.
- **Étendre `/worktree-clean` pour proposer la suppression des branches orphelines.**
  C'est lui qui les produit (`worktree remove` + `prune`, jamais de `branch -d`), et
  le sujet est réel — mais l'utilisateur n'est jamais bloqué : le message de refus de
  D2 lui donne la commande exacte. Un ticket séparé, si l'usage le réclame.
- **Le mode `same-repo`** (D1) : le harnais attribue le worktree.
- **Les branches distantes.** L'oracle est `refs/heads/` — le prédicat de
  `worktree add -b`. Une `refs/remotes/origin/claude/<id>` ne le bloque pas ; l'y
  inclure produirait un refus sans échec correspondant.
- **`worktreeElsewhere`** (autre nom proposé par l'issue 2 de l'escalade) : un champ
  qui dirait *où* la branche est checkoutée. La localisation relève du message
  d'aide, pas d'un champ du JSON.
- **La branche par défaut du repo cible.** `steps/cross-repo.md` code `main` en dur
  dans son `worktree add … main` ; un dépôt cible dont la branche par défaut est
  `master` échoue toujours après le hook. Défaut **réel et distinct**, relevé au
  `## Challenge` (objection C9) ; il ne relève pas du contrat de `preflight`.
- **Le résidu `~/claude-config-wt/sdd-12`** : `specs/skill-85.md` § D3 l'a arbitré.

## Tests

⚠️ Fixtures : **dépôts git jetables** montés en répertoire temporaire, `$HOME` simulé
(`setHome`), démontés en fin de test — le pattern déjà en place dans le fichier
(`initRepo`, `mkTmp`, `itGit`, `commitAll`). **Jamais** contre `$HOME/.claude` ni
aucun dépôt réel du poste. Chaque `it` porte en commentaire la mutation qui doit le
faire échouer (D3, SKILL-03, réaffirmé SKILL-04).

### `__tests__/sdd-preflight-coherence.test.js` — le comportement

Nouveau `describe('main(argv) — garde-fou branchFree (SKILL-106)')`, après le
`describe('main(argv) — CLI')` existant.

- **Branche absente → `branchFree: true`.** Cible jetable avec `specs/foo-01.md`
  committé, session distincte (`--repo`) → `cross-repo`, `guards.branchFree === true`.
  *Mutation-témoin : inverser le sens du prédicat → rouge.*
- **Le cas qui a produit le ticket : branche orpheline après `worktree remove`.**
  `worktree add <tmp> -b claude/foo-01 main` puis `worktree remove <tmp>` → le chemin
  dérivé est **libre** (`guards.worktreePathFree === true`) **et**
  `guards.branchFree === false`. L'assertion porte sur **les deux champs à la fois** :
  c'est ce couple qui prouve que le nouveau garde-fou voit ce que l'ancien ne voit
  pas.
  *Mutation-témoin : câbler `branchFree` sur `fs.existsSync(worktreePath)` → rouge.*
- **Branche checkoutée dans un worktree vivant → `branchFree: false`.** Même fixture,
  sans le `remove`.
  *Mutation-témoin : n'interroger que `git worktree list` → **vert ici, rouge sur le
  cas précédent** — la paire des deux `it` rend cette mutation détectable.*
- **Conflit D/F : une branche `claude` nue → `branchFree: false`.** Sur la cible,
  `git branch claude`, puis résolution de `FOO-01` (branche dérivée
  `claude/foo-01`) → `branchFree === false`, alors que `refs/heads/claude/foo-01`
  n'existe pas.
  *Mutation-témoin : revenir à `git rev-parse --verify --quiet refs/heads/<branch>`
  → sort en 1, `branchFree: true` → rouge. C'est LA mutation qui distingue « la
  branche est absente » de « la référence est créable » (§ Cause racine).*
- **Mode `same-repo` → `branchFree: true` sans appel git.** Cible == session, un
  ticket committé, **et** une branche `claude/foo-01` bien présente dans ce même
  dépôt : `branchFree` vaut quand même `true`.
  *Mutation-témoin : sortir le calcul du bloc `if (mode === 'cross-repo')` **en y
  dérivant aussi la branche** (`'claude/' + id.toLowerCase()`) → rouge. ⚠️ La sortir
  sans dériver la branche est un **no-op** : `branch` vaut `null` en same-repo, et
  `refs/heads/null` est absente — le test resterait vert.*
- **Les cas (a) et (b) existants de `describe('main(argv) — CLI')`** gagnent
  `expect(out.guards.branchFree).toBe(true)`. Aucune autre ligne ne change.

⛔ **Pas de cas « racine MSYS » au niveau `main(argv)`** : mesuré le 2026-09-04,
`git -C /c/Users/… rev-parse` appelé par `spawnSync` sort en **128**, donc un `--repo`
en forme MSYS est rejeté par le garde d'entrée de `mainResolve` avant tout calcul de
garde-fou. La normalisation de D1 est couverte là où elle est **atteignable** : par le
cas MSYS existant du `describe('deriveWorktreePath…')`, qui traverse désormais le
helper `gitCwd` promu — et qui doit rester **vert sans modification**. C'est le seul
oracle réel de la promotion.

### `__tests__/commands-shape-coherence.test.js` — la prose de l'Étape 4.5

L'`it` existant `steps/cross-repo.md : l'Étape 4.5 garde ses deux assertions de
garde-fou` (:3218) devient **trois** : son titre est corrigé, et un
`expect(step45).toContain('guards.branchFree')` rejoint les deux `toContain`.

⛔ Ne pas élargir la cible de lecture : l'assertion lit `steps/cross-repo.md` et lui
seul (l'en-tête de l'`it` interdit de chercher dans l'union du skill et de `steps/` —
faux-négatif « la présence ailleurs masque la disparition »).
*Mutation-témoin : retirer la puce de D2 → rouge.*

### `__tests__/helpers/bandeau-amendement.js` — **promu, pas recopié**

Le motif `⚠️ **Amendée par [[SKILL-NN]]**` a désormais **deux** consommateurs réels
(`amended-phrase-bandeau-coherence.test.js` et le fichier neuf ci-dessous) : le
détecteur est promu en helper partagé, seuil en vigueur dans ce dépôt
(`prompt-blocks.js`, en-tête D3). Il exporte le strict nécessaire — l'amorce du
bandeau et un prédicat « ce texte porte-t-il un bandeau nommant `<ID>` » — et **rien
de la découpe en sections** (celle de `amended-phrase-…` reste locale, son en-tête
explique pourquoi).
*Mutation-témoin : garder une seconde copie du motif dans le fichier neuf → les deux
divergent en silence, défaut que SKILL-88 documente pour la famille voisine.*

### `__tests__/preflight-contract-bandeau-coherence.test.js` — **fichier neuf**

Nommé d'après son **sujet** — « les sections de specs livrées qui documentent le
contrat de `preflight.mjs` portent le bandeau de leur amendeur » — et non d'après un
ticket. SKILL-107, puis SKILL-86, y ajoutent leurs propres `describe` (les deux sont
re-maturés en ce sens dans la même passe).

⛔ **Pas dans `skill-size-ceiling-coherence.test.js`** (réservé aux plafonds) ni dans
`mode-criterion-coherence.test.js` (son sujet est le critère de mode).

⚠️ **Ancrage par ancres LITTÉRALES, pas par `extractSection`.** Le helper partagé
borne sur `/^##\s/` — il ne coupe **pas** sur `### `. Il conviendrait pour les
sections `##` de `specs/skill-13.md`, mais pas pour les sous-sections `###` que
SKILL-107 et SKILL-86 viseront, et deux ancrages différents dans le même fichier
divergeraient. On emploie donc, pour **tous** les cas, la technique de
`mode-criterion-coherence.test.js` : `extractBetweenAnchors` sur des ancres
littérales — l'ouverture de la puce ou du bloc visé, et l'ancre suivante.

- **Chacun des quatre points amendés porte un bandeau nommant `[[SKILL-106]]`,
  ADJACENT** : le bandeau est dans le texte extrait entre l'ancre du point et l'ancre
  suivante — un `it` par point, pas une assertion pour les quatre.
  *Mutation-témoin : n'en poser que trois → rouge, et le message dit lequel manque.*
  *Mutation-témoin : poser le bandeau en tête de `## D4` au lieu de la puce → rouge.*
- **Le corps d'origine reste lisible tel quel** : le bloc `guards` de
  `specs/skill-13.md` § D2 porte toujours ses **trois** champs d'origine, la puce de
  § D4 dit toujours `worktreeUnderTarget`/`worktreePathFree`, et `specs/skill-85.md`
  § D2 porte toujours sa phrase « continue de refuser un chemin occupé ».
  *Mutation-témoin : corriger l'une des sections sur place → rouge. C'est la
  convention « une spec livrée est un compte rendu daté ».*
- **Chaque bandeau renvoie vers `specs/skill-106.md`.**
  *Mutation-témoin : un bandeau sans renvoi → rouge.*
- **La déixis n'est pas inversée** : ni `specs/skill-13.md` ni `specs/skill-85.md` ne
  contiennent `Ce ticket amende [[SKILL-106]]`.
  *Mutation-témoin : écrire la forme inversée → rouge. Même garde que
  `mode-criterion-coherence.test.js:163`.*

### `__tests__/skill-size-ceiling-coherence.test.js` — le plafond

Aucune assertion neuve : la constante est re-mesurée (D3), et S5 fait le travail. Elle
est **rouge avant** la re-mesure — la marge est de 4 octets.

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

⚠️ **Il n'y a pas de CI** (vérifié le 2026-09-04 : pas de `.github/`, `package.json`
n'expose que `vitest run`). La suite ne tourne que sur ce poste **Windows** — toute
assertion dont l'oracle dépend du système de fichiers est donc, de fait,
Windows-seule ; ce ticket n'en introduit aucune.

## Vérification

1. **Rouge d'abord (étape 2 du SDD).** Les deux cas fondateurs — « branche orpheline
   après `worktree remove` » et « conflit D/F sur une branche `claude` nue » — sont
   écrits **avant** la correction et sont rouges contre le `preflight.mjs` actuel
   (`out.guards.branchFree` vaut `undefined`). Idem pour l'assertion de prose de
   l'Étape 4.5 et pour S5. Aucune mutation à fabriquer.

2. **Les mutations-témoins** du § Tests sont appliquées réellement, une à une, le
   rouge **constaté**, puis révoquées — dans le worktree du ticket. Le rapport les
   liste avec leur résultat **observé**, jamais annoncé.

3. **Mesure d'acceptation** — le bloc du § Symptôme, rejoué tel quel depuis le
   worktree du ticket. Attendu **après** correction :
   `"worktreePathFree": true` **et** `"branchFree": false`.
   ⚠️ Ce bloc a été rejoué **avant** le ticket (§ Symptôme) : il sort alors sans
   `branchFree`. C'est la différence entre les deux sorties qui vaut acceptation.

4. **Conflit D/F**, même bloc, en remplaçant les deux lignes `worktree add`/`remove`
   par `git -C "$T" branch claude` : attendu `"branchFree": false`.

5. **Le JSON n'a pas changé ailleurs** : les champs existants sont tous présents, aux
   mêmes noms et aux mêmes valeurs.

   ```bash
   git diff main..HEAD -- tools/sdd/preflight.mjs
   ```

   le diff ne doit contenir que `gitCwd` (extrait), son appel depuis `repoSlug`, le
   helper de constat de référence, et l'ajout de `branchFree`.

6. **`repoSlug` calcule exactement la même chose qu'avant** : le cas MSYS du
   `describe('deriveWorktreePath…')` est vert **sans avoir été modifié**.

7. **Le plafond est re-mesuré, pas estimé** : la valeur gravée est celle que S5 imprime
   (`npm test -- skill-size-ceiling`), et son commentaire dit qui/quand/quoi.

8. **Les sections amendées ne sont pas réécrites** :

   ```bash
   git diff main..HEAD -- specs/skill-13.md specs/skill-85.md
   ```

   le diff ne doit contenir que des lignes **ajoutées**, aucune ligne supprimée.

9. **Le fichier est toujours en LF** — ⚠️ `grep -c` sort en **1** quand il ne trouve
   rien : la forme ci-dessous rend `0` **et** sort en 0, donc se chaîne :

   ```bash
   node -p "(require('fs').readFileSync('tools/sdd/preflight.mjs','utf8').match(/\r/g)||[]).length"
   ```

   attendu : **0**.

10. **La suite entière est verte** : `npm test`.

11. **Le commit est scopé** : `git show --stat HEAD` ne liste que des chemins du
    § Portée. ⚠️ Pas de **compte** attendu : un bandeau de supersession n'est pas un
    item de portée (`specs/skill-104.md` § D2), et le nombre de chemins ne se contrôle
    donc pas — seule leur **appartenance** au tableau se contrôle.

## Challenge

Deux challengers vierges (lentilles **archi** et **sceptique**), lot
`SKILL-85,SKILL-106,SKILL-107`, 2026-09-04. Objections et issue.

- **C1 · Correction attendue (D1) · révisée.** « `refs/heads/<branch>` n'est pas le
  prédicat exact de `worktree add -b` : un conflit D/F le viole. » Mesuré et
  reproduit : avec `refs/heads/claude`, `rev-parse` sort 1 et `worktree add` meurt en
  255. **Objection juste** — l'oracle est passé à `for-each-ref` + test de préfixe de
  répertoire, et le cas est devenu un `it` avec sa mutation-témoin dédiée.
- **C2 · Correction attendue (D1) · révisée.** « `toPosixPath` ne reprend que la
  moitié de la leçon de `repoSlug` : le lecteur nu (`c:`) n'est pas reforcé, le
  garde-fou interrogerait le dépôt de la session. » **Objection juste** — la
  normalisation est **promue** en helper `gitCwd` appelé par les deux, plutôt que
  recopiée à moitié.
- **C3 · Correction attendue (D2) · révisée.** « Le message renvoie vers
  `worktree list`, muet sur le cas orphelin. » **Objection juste** — le message nomme
  `branch --list 'claude/*'` comme oracle, `worktree list` seulement pour la seconde
  lecture, et donne le remède `branch -D` sans le jouer.
- **C4 · Correction attendue (D2) · révisée.** « "L'Étape 5.7 couvre déjà, branche
  comprise" est faux : sa puce ne parle que d'un chemin. » **Objection juste** — la
  puce est généralisée d'un mot, et le § Portée le déclare.
- **C5 · Portée (`commands/mature.md`) · défendue.** « `/mature` est un second
  consommateur du JSON ; sa doctrine (SKILL-102 D5) veut qu'il dise pourquoi il ignore
  chaque champ piège ; un quatrième garde-fou apparaît sans ligne. » Vérifié :
  `__tests__/mature-skill-coherence.test.js` (MAT37) assert la présence de
  `specOnMain`, `statusGate` et `review` — l'ajout n'y touche pas. Et l'Étape 1 de
  `/mature` ne lit **aucun** garde-fou : les trois lignes du tableau visent les champs
  qui **ressembleraient** à une gate sur un ticket `maturing` (statut, spec sur main,
  triplet). `branchFree` ne dépend pas du statut du ticket et ne peut pas être lu comme
  tel. Pas de ligne ajoutée, pas de fichier ouvert.
- **C6 · Correction attendue (D3) · révisée, deux fois.** « La citation "décision 4 et
  son ⛔" ne désigne rien (le ⛔ est sur la décision 2) » et « la commande de re-mesure
  est un `readdirSync` **à plat** recopié, contre le ⛔ du fichier mesuré et contre
  `specs/skill-104.md` § D3 ». **Objections justes** — citation corrigée, et le constat
  se lit désormais dans le message d'échec de S5, jamais dans un instrument recopié.
- **C7 · Portée (bandeaux) · révisée.** « Le placement "en tête de section" diverge de
  la convention constatée (adjacent au point amendé, `specs/skill-13.md:123` ;
  doctrine SKILL-81). » **Objection juste** — placement adjacent, un `it` par point, et
  une mutation-témoin dédiée au placement.
- **C8 · Portée (`specs/skill-104.md`) · révisée.** « SKILL-104 (`wip`) tranche qu'un
  bandeau n'est pas un item de portée ; le tableau et le compte "sept chemins" le
  contredisent. » Vérifié dans `specs/skill-104.md` § D2. **Objection juste** — les
  lignes de spec restent au tableau, déclarées **descriptives**, et le § Vérification
  ne compte plus les chemins.
- **C9 · Hors-scope · partiellement retenue.** « `/worktree-clean` produit l'orphelin
  et n'offre aucun remède ; le ticket ajoute un refus dur. » Vérifié : aucun
  `branch -d/-D` dans `commands/`, `steps/`, `prompts/`. Le remède est mis **dans le
  message de refus** (C3), donc personne n'est bloqué ; l'extension de
  `/worktree-clean` reste hors-scope, désormais **motivée** au lieu d'être écartée.
  Même traitement pour « `worktree add … main` codé en dur, repo cible en `master` » :
  défaut réel, distinct, nommé au § Hors-scope.
- **C10 · Tests (MSYS) · révisée.** « Le cas MSYS est inatteignable au niveau
  `main(argv)` : `--repo` en `/c/…` est rejeté avant tout calcul de garde-fou, la
  mutation-témoin n'a pas d'oracle. » Mesuré (exit 128). **Objection juste** — le cas
  est retiré, et la normalisation est couverte par le cas MSYS **existant** de
  `deriveWorktreePath`, que la promotion de `gitCwd` traverse.
- **C11 · Tests (`same-repo`) · révisée.** « La mutation-témoin est un no-op :
  `branch` vaut `null`, `refs/heads/null` est absente, le test reste vert. »
  **Objection juste** — la mutation nommée dérive désormais aussi la branche, et le
  no-op est écrit noir sur blanc pour qu'on ne le refasse pas.
- **C12 · Tests (bandeaux) · révisée.** « Quatrième détecteur local du même motif, sans
  promotion, contre la doctrine du dépôt. » **Objection juste** — le détecteur est
  promu en `__tests__/helpers/bandeau-amendement.js`, consommé par les deux fichiers.
  ⚠️ La famille `>` de `legacy-path-policy.js` reste distincte : c'est le sujet de
  SKILL-88, pas d'ici.
- **C13 · Tests (`extractSection`) · révisée.** « `extractSection` borne sur `/^##\s/`
  et ne coupe pas sur `### ` — l'ancrage cassera pour SKILL-107 et SKILL-86. »
  **Objection juste** — ancrage par ancres littérales (`extractBetweenAnchors`) pour
  tous les cas, dès ce ticket.
- **C14 · Symptôme · révisée.** « "Rejouable tel quel" est faux : `$T` non défini, ni
  `git init` ni commit initial. » **Objection juste** — le bloc est complet, et il a
  été rejoué. Il porte en outre l'avertissement `mktemp`/MSYS qui a fait échouer la
  première version du bloc de SKILL-107.
- **C15 · Vérification · révisée.** « `grep -c $'\r'` sort en **1** quand il ne trouve
  rien : chaîné, l'étape "le fichier est en LF" se lit comme un échec. » Mesuré.
  **Objection juste** — remplacé par une forme qui rend `0` et sort en 0. (Le défaut
  vient de `specs/skill-85.md` § Vérification 7, d'où il avait été recopié.)
- **C16 · Lot (fermeture des escalades) · défendue.** « Aucun des deux tickets ne
  porte la ligne de diagnostic ni le `escalations close`. » Exact, et **c'est le
  régime prévu** : `commands/mature.md` § Étape 4 met la fermeture à la charge de la
  **passe de maturation** — le ticket traitant doit exister *avant* le `close`, pas le
  porter. Les deux marqueurs et les deux lignes de diagnostic (contrôle **4** pour le
  finding 3, contrôle **3** pour le finding 4) sont écrits dans `specs/skill-85.md`
  dans la même passe que ce ticket, avant tout code.
- **C17 · Lot (ordre) · révisée.** « Dépendance dure et deux fichiers partagés, sans
  contrainte d'ordre. » **Objection juste** — `specs/skill-107.md` porte désormais
  `blockedBy: SKILL-106`, et l'autorisation écrite de ce ticket le rappelle.
- **C18 · Lot (SKILL-86) · révisée.** « SKILL-106 justifie son fichier neuf sur ce que
  SKILL-86 fera, alors que `specs/skill-86.md` prescrit l'inverse
  (`mode-criterion-coherence.test.js`, "ni les tests ne changent"). » Vérifié.
  **Objection juste** — SKILL-86 est re-maturé dans la même passe pour viser le
  fichier neuf ; le nommage par sujet ne dépend plus d'un futur non écrit.
- **C19 · SKILL-85 (rétrospectives) · notées, non traitées.** Slug identique pour deux
  dépôts homonymes ; `origin` vide sortant en exit 0 ; « **un** helper privé » au
  singulier alors que deux ont été livrés ; § Tests de SKILL-85 n'énumérant qu'un seul
  régime d'URL. Les trois premières sont des défauts **résiduels de SKILL-85**, sans
  occurrence sur le poste, et hors des deux escalades tranchées ici. La quatrième est
  précisément ce que SKILL-107 corrige, et elle est la matière de la ligne de
  diagnostic (contrôle 3) portée dans `specs/skill-85.md`.

## Escalades (D10)

### E1 (finding 7) — le § Portée exclut `specs/skill-27.md`, et le § Tests prescrit de renommer le test que ce fichier transcrit
→ Traitée par SKILL-110 (2026-09-04).

**Ce que la gate a trouvé.** `specs/skill-27.md:326-327` § Tests porte la puce :

> L'Étape 4.5 garde ses **deux** assertions de garde-fou, `guards.worktreeUnderTarget`
> et `guards.worktreePathFree`. *Même mutation, même raison.*

C'est la transcription **verbatim** du titre de l'`it` que cette puce spécifie
(`__tests__/commands-shape-coherence.test.js`). Or le § Tests de ce ticket-ci
prescrit explicitement, pour ce même `it`, que « son titre est corrigé » — et le
commit le renomme en « ses **trois** assertions de garde-fou ». Après ce commit, un
mainteneur qui part de `specs/skill-27.md:326` et grep le titre cité obtient **zéro
occurrence**.

`specs/skill-27.md` est donc une **cinquième** section rendue fausse par ce commit,
traitée différemment des quatre qui ont reçu leur bandeau (§ D4).

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Les deux issues possibles
franchissent chacune une clause **explicite et non ambiguë** de cette spec :

- poser le bandeau dans `specs/skill-27.md` contredit le § Portée, dont le
  « **Rien d'autre.** » énumère ce fichier comme exclu, avec son motif écrit ;
- renoncer au renommage contredit le § D2 et le § Tests, qui le prescrivent en
  toutes lettres.

C'est une question de **quoi** — deux clauses du même ticket en tension — pas de
**comment**.

**Ce que le motif d'exclusion couvre, et ce qu'il ne couvre pas.** Le § Portée écarte
`specs/skill-27.md` au motif que « le ticket ajoute une assertion, il n'en retire
aucune — la puce reste vraie (elle dit ce que le test garde, pas que le test ne garde
que ça) ». Ce raisonnement porte sur le **nombre d'assertions**, et il reste exact.
Il ne dit rien du **titre de l'`it`**, que la puce transcrit mot pour mot et que le
même ticket prescrit de changer. Le motif n'est pas faux ; il est **hors sujet** pour
le défaut constaté.

**Issues possibles, non tranchées.**

1. Poser dans `specs/skill-27.md` un bandeau d'amendement adjacent à la puce, de
   même forme que les quatre autres — le geste que le § D4 pose comme doctrine
   (« le bandeau est posé dans le commit qui rend la section fausse »), au prix
   d'élargir un § Portée fermé. ⚠️ `specs/skill-104.md` § D2 (`wip`) tranche
   précisément que ce geste **n'est pas** un élargissement de portée ; si SKILL-104
   est livré, cette issue devient l'application d'une règle, pas une décision.
2. Renoncer au renommage de l'`it` : garder « deux assertions » dans son titre tout
   en y ajoutant le troisième `toContain`. La puce de SKILL-27 redevient exacte, mais
   le titre du test ment sur ce qu'il vérifie.
3. Ne rien faire et laisser la puce citer un titre disparu — le défaut exact que le
   § D4 de ce ticket décrit comme ayant déjà coûté deux tickets de rattrapage
   (SKILL-50 après SKILL-44, SKILL-86 après SKILL-85).
4. Réécrire la puce de `specs/skill-27.md` sur place. ⛔ Écarté d'avance par la
   convention « une spec livrée est un compte rendu daté » : ce serait le geste que
   les quatre bandeaux de ce commit existent pour ne pas faire.

**Diagnostic de méthode — contrôle 4.** « Relire ses propres clauses les unes contre
les autres. Ne jamais écrire « X est inchangé » sans vérifier que le geste prescrit
ne touche pas X. » Le § Portée de ce ticket a écrit « la puce reste vraie » sans
confronter cette clause au § Tests du **même** ticket, qui prescrit le renommage de
l'`it` que cette puce transcrit. Les deux clauses ont été écrites à quelques minutes
d'intervalle, dans le même document, et jamais lues l'une contre l'autre — c'est
littéralement l'énoncé du contrôle. Le § D4 avait pourtant produit l'inventaire des
sections rendues fausses ; il a été construit en grepant le **nom du champ**
(`worktreePathFree`, `guards`), jamais le **titre du test** que le même ticket
renomme.

**Arbitrage (2026-09-04).** Issue **1** retenue : un bandeau d'amendement,
**adjacent** à la puce de `specs/skill-27.md` § Tests (l. 326), nommant SKILL-106 —
l'amendeur, celui dont le commit a renommé l'`it` — et renvoyant vers
`specs/skill-106.md`. Le corps de la puce n'est pas réécrit. Porté par
[SKILL-110](skill-110.md), § Portée.

⚠️ **La réserve de l'issue 1 est caduque, et c'est son inverse qui est vrai.** Elle
disait : « si SKILL-104 est livré, cette issue devient l'application d'une règle, pas
une décision ». SKILL-104 est livré, et son texte livré **exclut nommément** ce
bandeau-ci du critère de portée conventionnelle — `prompts/impl-same.md`, dans la
prose qui suit le bloc projeté : « Le troisième, le bandeau d'**amendement** (la
forme `Amendée par [[SKILL-NN]]`, posée chez la spec amendée), ne les remplit pas non
plus : sa convention vit dans une **spec** du dépôt, qu'aucun mode d'emploi de
sous-agent ne lit — condition 1 — donc il reste lui aussi un item de § Portée. »
SKILL-105 § D3 l'a re-tranché depuis, tableau des deux conventions à l'appui. Poser
ce bandeau est donc bien une **décision de portée**, et cette escalade était fondée.

⚠️ **Ce que vaut l'objection 35 de `specs/skill-101.md`.** Sa conclusion — « le
critère de SKILL-104 ne qualifie pas le bandeau » — tient pour le bandeau
d'**amendement**. Son motif — « la convention ne vit que dans `commands/mature.md`,
qu'aucun prompt ne lit » — est **faux** contre le texte livré, qui nomme le bandeau
de **supersession** en cas fondateur et cite son domicile dans les trois `prompts/`.
Deux conventions voisines, deux régimes opposés ; le constat qui les sépare :
`grep -c "Amendée par" commands/mature.md` rend **0**.

**Les trois autres issues sont écartées.** **L'issue 2** (garder « deux » dans le
titre en y ajoutant le troisième `toContain`) ferait mentir le test sur ce qu'il
vérifie. **L'issue 3** (ne rien faire) est le défaut qui a déjà coûté SKILL-50 après
SKILL-44 et SKILL-86 après SKILL-85, et le constat est fait :
`grep -rc "garde ses deux assertions de garde-fou" __tests__/` rend **0** sur chaque
fichier. **L'issue 4** (réécrire la puce sur place) reste écartée d'avance par
« une spec livrée est un compte rendu daté ».

⚠️ **Dette laissée ouverte, hors de cette escalade.** Le § D4 ci-dessus porte « Un
bandeau n'est pas un item de portée — `specs/skill-104.md` § D2 (`wip` au
2026-09-04) », clause que SKILL-105 § D3 a corrigée là où elle avait été écrite
(`specs/skill-86.md`) mais **pas ici** : `grep -c "Amendée par \[\[SKILL-105\]\]"
specs/skill-106.md` rend **0**. C'est une dette de SKILL-105, pas de cette escalade —
elle existerait à l'identique sans elle. SKILL-110 ne la traite pas.
