---
id: SKILL-128
title: Gardes par-fichier de steps/ derivees du dossier, et renvoi sortant de steps/escalades.md
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-12
---

# SKILL-128

## Problème

Deux défauts, tous deux **arbitrés** le 2026-09-12 dans `specs/skill-122.md`
(escalades `E1 (finding 4)` et `E1 (finding 5)`, marquées « → Traitée par
SKILL-128 »), et laissés ouverts parce qu'aucun des deux ne relevait du mandat
d'une passe de maturation.

**1. Trois gardes par-fichier reposent sur une liste en dur de deux noms.** Dans
`__tests__/commands-shape-coherence.test.js`, famille `O1 (SKILL-54)`, la boucle
`for (const rel of [STEPS_CROSS, STEPS_REVIEW_DEEP])` applique trois assertions
(« existe et n'est pas vide », « est autonome », « ouvre sur un titre de section
Markdown ») à **deux** fichiers, alors que `steps/` en porte **trois** depuis
SKILL-122. Constat :

```bash
cd "$HOME/.claude" && ls steps/*.md && grep -n "for (const rel of \[STEPS_CROSS" __tests__/commands-shape-coherence.test.js
```

`steps/escalades.md` est donc entré dans le dossier **hors contrôle** — et il n'y
entre pas sans dommage : il **échouerait** à l'assertion d'autonomie, sur la ligne
que D3 de SKILL-54 **impose** (le bloc `APPEL:escalade` reste dans le skill, et le
fichier doit dire où il reste). Constat :

```bash
cd "$HOME/.claude" && grep -nE "(dans|voir|cf\.?|revois|relis)[[:space:]]+le skill" steps/*.md
```

→ une seule ligne, `steps/escalades.md:107`. C'est la **troisième** fois que ce
patron de liste en dur coûte au dépôt : SKILL-51 (`EXPECTED_PROMPT_FILES`),
SKILL-68 (garde-fou de deixis, dont le commentaire prescrit déjà qu'« un
déplacement futur crée un `steps/*.md` DE PLUS, qui doit tomber sous ce garde-fou
sans action »), et ici.

**2. Un renvoi sortant non nommé pointe dans le vide.** `steps/escalades.md`
porte, au bullet « Contenu requis, pas de gabarit littéral », « les éléments
dépendent de LA SOURCE qui a déclenché cette étape (§ ci-dessus) ». L'énumération
des trois sources visée par ce `§` est **restée dans le skill** (elle est la
condition de lecture du pointeur, que D3 garde sur place). Rien, au-dessus de
cette ligne **dans le fichier de step**, ne les énumère : seul le ⛔ de la
troisième source s'y trouve. Un orchestrateur déclenché par une disposition `E3`
au registre suit le renvoi et ne trouve que la mauvaise source. Constat :

```bash
cd "$HOME/.claude" && grep -rnE "§ (ci-dessus|ci-dessous)" steps/
```

→ une seule occurrence dans tout le dossier, `steps/escalades.md:141`.

## Décision

Appliquer l'arbitrage du 2026-09-12, sans le rouvrir :

- **Dériver du dossier** la liste des fichiers couverts par les trois gardes
  par-fichier — `readdirSync`, exactement comme le garde-fou de deixis de la même
  famille le fait déjà dix lignes plus bas — **et assouplir** la seule assertion
  qui bloque, celle de l'autonomie, par une exemption **bornée aux groupes de
  lignes qui nomment un marqueur `APPEL:`**. Ce n'est pas un contournement : D3 de
  SKILL-54 garde **tous** les blocs `APPEL:` dans le skill, donc un `steps/*.md`
  qui en mentionne un renvoie au skill **par construction**. C'est le motif
  normal depuis SKILL-54, pas une exception.
- **Nommer la section visée** par le renvoi sortant, au lieu d'un `§ ci-dessus`
  qui pointe ailleurs. ⚠️ Le renvoi reste **sortant** : l'autonomie O1 n'est pas
  rétablie, elle est rendue **lisible** au lieu d'être fausse.

## Portée

### 1. `steps/escalades.md` — le renvoi sortant nommé

Au bullet « Contenu requis, pas de gabarit littéral » (ligne 141 au 2026-09-12,
à re-localiser par son littéral, pas par son numéro), remplacer `(§ ci-dessus)`
par un renvoi qui **nomme** le § visé — le `## Étape 6.6.5 — Escalades E1/E3
(écrites, pas seulement publiées)` de `commands/sdd-run-ticket.md`, dont le ⛔
d'entrée énumère les trois sources — et qui dit que ce § est **hors de ce
fichier**. Contenu requis, pas de gabarit littéral ; exemple conforme :
`(§ « Étape 6.6.5 », hors de ce fichier — son ⛔ d'entrée les énumère)`.

⛔ **Quatre contraintes de forme, chacune imposée par un garde existant** :

1. le texte neuf ne doit **pas** matcher
   `/(dans|voir|cf\.?|revois|relis)\s+le skill/i` : le groupe concerné ne nomme
   **aucun** marqueur `APPEL:`, l'exemption du point 2b ci-dessous ne le couvre
   donc pas ;
2. il ne doit **pas** contenir le littéral `sdd-run-ticket.md` : cette
   assertion-là n'est pas assouplie, et reste appliquée au fichier entier ;
3. il ne doit reproduire ni `Une seule contrainte de forme` ni
   `## Substitutions déjà résolues` — ce sont les deux ancres de découpe de
   `paragrapheD1` dans `__tests__/escalation-tag-position-coherence.test.js` ;
   une seconde occurrence **plus haut** dans le fichier ferait démarrer la
   tranche à la mauvaise ligne (piège déjà payé par SKILL-122, documenté dans le
   commentaire de `PLAFOND_STEPS`) ;
4. il ne doit introduire **aucune** deixis relative dans un groupe qui nomme un
   marqueur `APPEL:` (SKILL-68, D3) — le groupe touché n'en nomme aucun, il
   suffit de ne pas l'y faire entrer.

### 2. `__tests__/commands-shape-coherence.test.js`, famille `O1 (SKILL-54)`

**a. Dériver la liste du dossier.** Remplacer `[STEPS_CROSS, STEPS_REVIEW_DEEP]`
par l'appel au helper déjà en place, `stepsMarkdownFiles()`.

⚠️ **Cela exige de remonter des déclarations.** `STEPS_DIR`,
`stepsMarkdownNames`, `stepsMarkdownFiles` et `splitIntoPhrases` sont des `const`
déclarés **après** la boucle à modifier ; la boucle s'exécute à la collecte, donc
telle quelle elle partirait en `ReferenceError` (TDZ). Constat de l'ordre
actuel :

```bash
cd "$HOME/.claude" && grep -n "for (const rel of \[STEPS_CROSS\|const STEPS_DIR = \|const stepsMarkdownNames = \|const stepsMarkdownFiles = \|const splitIntoPhrases = " __tests__/commands-shape-coherence.test.js
```

⛔ **Remonter, pas dupliquer** : un second `readdirSync` ou un second découpeur en
groupes rouvrirait exactement le faux-négatif que cette famille existe pour
fermer. Le commentaire qui motive la dérivation (⚠️ « la liste des fichiers
examinés vient de la LECTURE DU DOSSIER ») suit ses déclarations.

**b. Assouplir l'assertion d'autonomie, et elle seule.** Dans le `it()`
`« … est autonome — il ne renvoie pas au skill pour se comprendre »`, la seconde
assertion (`/(dans|voir|cf\.?|revois|relis)\s+le skill/i`) ne s'applique plus aux
**groupes** qui nomment un marqueur `APPEL:`. Le découpage en groupes est celui
de `splitIntoPhrases` (déjà dans le fichier, remonté par le point a) — ne pas en
recoder un second.

⛔ Ce qui **ne** change **pas**, et doit rester vrai après le geste :

- la **première** assertion du même `it()` (`/sdd-run-ticket\.md/`) reste
  appliquée au fichier **entier**, exemption comprise : nommer le fichier du
  skill n'est jamais toléré, fût-ce dans un groupe qui porte un `APPEL:` ;
- hors des groupes qui nomment un `APPEL:`, la seconde assertion est **inchangée**
  pour les trois fichiers ;
- les deux autres gardes de la boucle (« existe et n'est pas vide », « ouvre sur
  un titre de section Markdown ») ne sont **pas** touchées : `steps/escalades.md`
  les passe en l'état (constat : `head -1 steps/escalades.md` → `## Étape 6.6.5 —
  …`) ;
- le garde-fou de deixis (`stepsMarkdownFiles()`, déjà dérivé) et la méta-assertion
  « la liste … vient de la lecture du dossier » ne sont pas touchés.

**c. Deux gardes neufs sur les renvois `§` d'un `steps/*.md`.**

- **Générique, dérivé du dossier** : aucun `steps/*.md` ne porte de renvoi
  `§ ci-dessus` / `§ ci-dessous` **nu** — un `§` nomme sa cible.
  ⛔ Portée bornée aux renvois introduits par `§` : les `ci-dessus` /
  `ci-dessous` **sans** `§` restent hors contrôle, et doivent le rester
  (constat des occurrences légitimes, toutes internes :
  `grep -n "ci-dessus\|ci-dessous" steps/escalades.md` → lignes 39, 44, 133, 161,
  170, 182, 205, 214 au 2026-09-12).
  ⛔ **Ne pas exiger que le nom cité soit un titre Markdown** :
  `steps/escalades.md:39` porte `(§ « Comment » ci-dessous)`, qui vise le **bullet**
  `- **Comment**` de la ligne 40 — un garde « doit résoudre vers un `#` » serait
  rouge sur du texte correct (constat : `grep -n "^#\{1,3\} " steps/escalades.md`
  → deux titres seulement, aucun nommé « Comment »).
- **Ciblé sur le renvoi corrigé** : le bullet « Contenu requis » de
  `steps/escalades.md` nomme `Étape 6.6.5`, **et** `commands/sdd-run-ticket.md`
  porte bien un titre `## Étape 6.6.5`. C'est ce qui fait qu'un renvoi nommé **se
  vérifie**, là où un `ci-dessus` ne se vérifie pas — la raison même de
  l'arbitrage.

### 3. `__tests__/skill-size-ceiling-coherence.test.js` — `PLAFOND_STEPS`

Le point 1 fait **grossir** `steps/escalades.md`, et le dossier atteint son
plafond **exactement** :

```bash
cd "$HOME/.claude" && node -e "
const fs=require('fs'),path=require('path');
const o=p=>Buffer.byteLength(fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n'),'utf8');
const md=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?md(path.join(d,e.name)):(e.name.endsWith('.md')?[path.join(d,e.name)]:[]));
console.log('steps/ :', md('steps').reduce((s,f)=>s+o(f),0));
" && grep -n "^const PLAFOND_STEPS = " __tests__/skill-size-ceiling-coherence.test.js
```

→ les deux valeurs **égales**, marge nulle : sans rehaussement, la livraison est
rouge. Rehausser `PLAFOND_STEPS` fait donc partie de ce ticket (règle de portée
conventionnelle, `rules/maturation.md` : rehausser un plafond reste **dans** le
§ Portée — scinder, réduire ou escalader sont des alternatives réelles).

⛔ **Re-mesuré sur le texte livré, jamais estimé par delta**, avec la commande du
commentaire existant (`npx vitest run skill-size-ceiling`), et le commentaire
daté dit **ce qui entre** (une correction de renvoi, aucun contenu neuf), comme
les six rehaussements qui le précèdent.

⚠️ `PLAFOND_SKILL` ne bouge **pas** : ce ticket **lit**
`commands/sdd-run-ticket.md` (pour nommer son § et pour le garde ciblé du point
2c) mais ne l'édite pas. Aucun autre plafond n'est touché.

## Hors-scope

- **La garde jumelle de cohabitation pour le pointeur de l'Étape 6.6.5** (« le
  pointeur annonce la cohabitation avec `APPEL:escalade` », sur le modèle de
  celle de l'Étape 6.4.5). Le commentaire du fichier de test la réclame et
  explique pourquoi SKILL-122 ne l'a pas posée ; elle reste à poser par un autre
  ticket. Ce ticket ne la pose pas, et ne retire pas ce commentaire.
- **Rapatrier l'énumération des trois sources dans `steps/escalades.md`** : écarté
  par l'arbitrage du 2026-09-12 — cela la dupliquerait avec le pointeur et
  retirerait au skill la condition de lecture dont D3 fait « la seule raison
  d'être du découpage ». Le renvoi reste sortant.
- **Réécrire `steps/escalades.md:107` pour éviter l'exemption** (par exemple « du
  skill », formulation qui passe déjà le motif dans `steps/review-deep.md:16`) :
  écarté par l'arbitrage — l'assouplissement est une **correction** du garde, pas
  un contournement ; corriger la prose laisserait le garde faux pour le prochain
  fichier.
- **Aucun bandeau de supersession.** Le `⛔ Aucune assertion ajoutée, retirée ni
  affaiblie` de `specs/skill-122.md` bornait **sa** passe, pas les suivantes ; et
  ses deux entrées d'escalade portent déjà « → Traitée par SKILL-128 », qui est la
  trace attendue. Ne pas en ajouter un.
- **Aucun autre `steps/*.md`** n'est édité, et aucun n'est créé : la dérivation se
  vérifie sur les trois fichiers existants.
- Le contenu de `commands/sdd-run-ticket.md`, les prompts de `prompts/`, et les
  autres familles de `__tests__/commands-shape-coherence.test.js`.

## Tests

⛔ **Aucun fichier de test neuf** : les assertions entrent dans les deux fichiers
qui portent déjà les gardes concernés — la famille `O1 (SKILL-54)` de
`__tests__/commands-shape-coherence.test.js` pour les points 1 et 2, et
`__tests__/skill-size-ceiling-coherence.test.js` pour le seul plafond (ce dernier
reste **réservé aux plafonds** : n'y mêler aucune assertion de prose). Le compte
de fichiers de test doit donc rester **identique** (§ Vérification).

Chaque cas porte sa **mutation-témoin**, convention de ce dépôt.

**Dans `__tests__/commands-shape-coherence.test.js` :**

1. **La liste des trois gardes par-fichier vient de la lecture du dossier.**
   Méta-assertion sur le modèle de celle qui existe déjà pour le garde-fou de
   deixis : les fichiers parcourus par la boucle sont exactement les `*.md` du
   dossier `steps/`, et il y en a au moins un.
   *Mutation* : re-figer la boucle sur `[STEPS_CROSS, STEPS_REVIEW_DEEP]` → rouge.
2. **`steps/escalades.md` est couvert par les trois gardes sans action.** Les
   `it()` `« steps/escalades.md existe et n'est pas vide »` et
   `« steps/escalades.md ouvre sur un titre de section Markdown »` sont **joués** et
   verts.
   *Mutation* : vider le fichier, ou lui retirer son `##` de tête → rouge.
3. **L'exemption rend `steps/escalades.md` autonome au sens du garde.** Le `it()`
   d'autonomie est vert sur ce fichier, alors que la ligne 107 (`resté dans le
   skill`, dans un groupe qui nomme `<!-- APPEL:escalade -->`) est toujours là.
   *Mutation* : déplacer cette formulation dans un groupe qui ne nomme **aucun**
   `APPEL:` → rouge.
4. **L'exemption ne blanchit pas les autres fichiers.**
   *Mutation* : insérer `voir le skill` dans un groupe de `steps/cross-repo.md`
   qui ne nomme aucun `APPEL:` → rouge.
5. **L'exemption ne couvre pas la première assertion du même `it()`.**
   *Mutation* : écrire `sdd-run-ticket.md` **dans** le groupe qui nomme
   `<!-- APPEL:escalade -->` de `steps/escalades.md` → rouge (c'est ce cas qui
   sépare « exemption bornée à une assertion » de « groupe entièrement ignoré »).
6. **Aucun renvoi `§ ci-dessus` / `§ ci-dessous` nu dans un `steps/*.md`**, liste
   dérivée du dossier.
   *Mutation* : restaurer `(§ ci-dessus)` au bullet « Contenu requis » de
   `steps/escalades.md` → rouge.
7. **Le garde du cas 6 ne rougit pas sur un renvoi nommé.** `§ « Comment »
   ci-dessous` (`steps/escalades.md:39`) reste vert, bien qu'il vise un bullet et
   non un titre.
   *Mutation* : aucune — c'est l'assertion de non-sur-portée du cas 6 ; elle se
   vérifie en constatant que le cas 6 est vert **après** la correction du point 1
   de la portée, ligne 39 intacte.
8. **Le renvoi nommé résout.** Le bullet « Contenu requis » de
   `steps/escalades.md` nomme `Étape 6.6.5`, et `commands/sdd-run-ticket.md`
   porte un titre `## Étape 6.6.5`.
   *Mutation* : retirer le nom du bullet → rouge ; renommer le titre dans le
   skill → rouge aussi (c'est la moitié qui rend le renvoi **vérifiable**).

**Dans `__tests__/skill-size-ceiling-coherence.test.js` :**

9. **La somme des `steps/*.md` tient sous `PLAFOND_STEPS`**, re-mesuré sur le
   texte livré, **marge nulle** (l'assertion existe déjà ; c'est la constante qui
   change, et son commentaire daté).
   *Mutation* : laisser l'ancienne valeur → rouge.

## Vérification

Toutes les commandes se jouent dans le worktree du ticket.

### Étape 0.5 — environnement du worktree (préalable, pas un no-op)

Les worktrees de `claude-config` vivent en `<home>/claude-config-wt/<nom>`, **hors**
de l'arborescence du dépôt, et `node_modules/` y est gitignoré (constat :
`cd "$HOME/.claude" && git check-ignore -v node_modules`) :

```bash
cd "$HOME/claude-config-wt/skill-128" && node -e "console.log(require.resolve('vitest/package.json'))"
```

Échec → `npm install` dans **ce** worktree avant tout `npm test`.

### Le compte de tests — mesuré au point de branchement, jamais à une date

⛔ Un fichier de garde qui cesse de collecter ne rougit pas : il disparaît. La
référence ne peut pas être un chiffre daté — d'autres branches de ce dépôt sont en
vol. Avant toute édition, dans le worktree neuf :

```bash
cd "$HOME/claude-config-wt/skill-128" && npm test 2>&1 | grep -E "Test Files|Tests "
```

→ noter les deux nombres. Après livraison, la **même** commande doit rendre le
**même nombre de fichiers** (ce ticket n'en crée aucun) et un total de tests
**strictement supérieur** (les cas 1 et 6 en ajoutent, et la dérivation en fait
jouer trois de plus sur `steps/escalades.md`). ⛔ Un total inférieur ou égal
invalide la livraison, même tout vert.

### Rouge d'abord (étape 2 du SDD)

Avant la moindre correction de `steps/escalades.md` et avant le rehaussement du
plafond, les assertions neuves doivent **rougir** :

```bash
cd "$HOME/claude-config-wt/skill-128" && npm test -- commands-shape
```

→ le cas 6 (`§ ci-dessus` encore en place) et le cas 8 (le bullet ne nomme rien)
**en échec**. Si l'un d'eux est vert avant correction, il ne porte pas sur ce
qu'il prétend.

Puis, la correction du texte faite et le plafond **pas encore** rehaussé :

```bash
cd "$HOME/claude-config-wt/skill-128" && npm test -- skill-size-ceiling
```

→ **en échec** sur `PLAFOND_STEPS` (marge nulle). C'est ce rouge-là qui donne la
valeur à re-mesurer.

### Les mutations-témoins des cas 3, 4 et 5

Les trois se vérifient à la main, une à la fois, en restaurant le fichier après
chaque essai — c'est ce qui sépare « l'exemption est bornée » de « le groupe est
ignoré » :

```bash
cd "$HOME/claude-config-wt/skill-128" && npm test -- commands-shape && git diff --stat
```

→ suite verte **et** `git diff --stat` vide de toute trace de mutation-témoin
avant de continuer.

### Suite complète

```bash
cd "$HOME/claude-config-wt/skill-128" && npm test
```

Doit être **intégralement verte** — `escalation-tag-position-coherence` compris,
qui découpe `steps/escalades.md` entre `Une seule contrainte de forme` et
`## Substitutions déjà résolues` : c'est ce fichier qui constate que le texte neuf
n'a pas déplacé une ancre de découpe (contrainte 3 du § Portée, point 1).

### Constats sur le texte livré

```bash
cd "$HOME/claude-config-wt/skill-128" && grep -rnE "§ (ci-dessus|ci-dessous)" steps/; echo "EXIT=$?"
```

→ **aucune** ligne (`EXIT=1`).

```bash
cd "$HOME/claude-config-wt/skill-128" && grep -n "Étape 6.6.5" steps/escalades.md && grep -n "^## Étape 6.6.5" commands/sdd-run-ticket.md
```

→ le renvoi nommé côté step, le titre existant côté skill.

```bash
cd "$HOME/claude-config-wt/skill-128" && grep -n "sdd-run-ticket.md" steps/escalades.md; echo "EXIT=$?"
```

→ **aucune** ligne (`EXIT=1`) : l'assertion non assouplie reste satisfaite.

### Re-mesure du plafond

```bash
cd "$HOME/claude-config-wt/skill-128" && npx vitest run skill-size-ceiling
```

→ vert, et la valeur inscrite dans `PLAFOND_STEPS` **égale** la mesure du texte
livré (marge nulle), avec son commentaire daté au-dessus.
