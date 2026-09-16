---
id: SKILL-96
title: Controle 7 elargi : un fait constatable cite son moyen de constat, depot ou dependance tierce
type: ticket
status: shipped
priority: must
kind: feature
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-02
---

# SKILL-96 — Le contrôle 7 ne couvre pas les faits hors dépôt

## Problème

L'escalade E1 de `PERF-CPU-07` (whereismycard, `specs/perf-cpu-07.md`
§ Escalades (D10)) a été diagnostiquée **`aucun`** : aucun des sept contrôles de
maturation n'aurait pu l'attraper.

Le cas : deux clauses de la spec affirmaient que `revalidatePath` **pré-rend** les
pages, alors qu'il ne fait qu'**invalider** — la fraîcheur reste conditionnée à une
visite. Le finding 6 de la même revue relève de la même famille
(`export const revalidate = 86400` écrasé par le `next.revalidate: 3600` des fetch
Scryfall). Deux clauses fausses dans le même cycle, toutes deux par **assertion non
vérifiée sur le comportement d'une dépendance tierce**.

Les sept contrôles portent tous sur l'**état du dépôt** : grep des porteurs, effets
de bord, branches du mécanisme, cohérence interne des clauses, existence des
commandes et chemins cités, allocations concurrentes, traçabilité des constats. Le
contrôle 7 impose de citer la commande qui établit un **état du dépôt** ; il ne dit
rien d'une clause qui énonce un **comportement de runtime**.

Le diagnostic `aucun` oblige, par la règle D3 de [SKILL-94](skill-94.md), à ouvrir un
ticket de méthode : c'est celui-ci. Tant qu'il n'a pas atterri, l'escalade E1 de
`PERF-CPU-07` ne peut pas être refermée — sa ligne de diagnostic doit citer l'id
`SKILL-96`.

## Décision

**Élargir le contrôle 7 plutôt qu'en ajouter un huitième.**

Le 7 a déjà la bonne forme — « une clause qui énonce un état du dépôt cite la
commande qui l'établit ». Le cas Next est le même geste sur un autre objet : un
comportement de dépendance est un **constat**, pas une décision de conception, donc
la frontière que le 7 pose déjà (« bornée aux clauses qui constatent le dépôt,
jamais aux clauses de conception ») tient au lieu d'être diluée.

Raison de ne pas passer à huit : dans `__tests__/commands-shape-coherence.test.js`,
l'helper `extractControle` borne un item sur le prochain item numéroté **ou** sur une
ligne vide, ce second cas ayant été ajouté par [SKILL-93](skill-93.md) parce que le
contrôle 5 était alors le **dernier** de la liste, puis périmé par
[SKILL-94](skill-94.md) quand le 7 l'est devenu. Ajouter un 8ᵉ rejoue ce déplacement
de régime une troisième fois ; élargir le 7 ne le rejoue pas.

Formulation visée, à figer à la maturation : une clause qui énonce un **fait
constatable** — état du dépôt, ou comportement d'une dépendance tierce — cite le
**moyen** de le constater : la commande, la page de documentation de la version
utilisée, ou le code du package. Pas sa sortie, le moyen.

## Portée

**1. `CLAUDE.md`, le seul item 7 de `### Méthode de maturation`** (lignes 69-77 au
moment d'écrire). Il est réécrit pour porter :

- la portée élargie — une clause qui énonce un **fait constatable**, c'est-à-dire un
  **état du dépôt** *ou* le **comportement d'une dépendance tierce** ;
- le **moyen** de constat admis dans le second cas : la page de documentation de la
  **version utilisée**, ou le code du package ;
- l'obligation de **citation** conservée telle quelle : c'est le moyen qui est cité,
  jamais sa sortie ;
- la borne conservée : les clauses qui **constatent**, jamais les clauses de
  conception, qui sont des décisions et non des constats.

**Budget d'octets — contrainte dure.** Le bloc réécrit tient en **≤ 701 octets LF**.
Commandes de constat :

```bash
cd ~/.claude
sed -n '/^7\. \*\*/,/^$/p' CLAUDE.md | sed '$d' | tr -d '\r' | wc -c   # 701 aujourd'hui
tr -d '\r' < CLAUDE.md | wc -c                                          # 20537 aujourd'hui
```

`PLAFOND_CLAUDE_MD = 20537` (`__tests__/skill-size-ceiling-coherence.test.js:343`)
est posé **sans marge**, et le commentaire qui le porte déclare que « le suivant
devra montrer ce qu'il retire, pas seulement ce qu'il ajoute ». Ce ticket ne
rehausse donc pas le plafond : il réécrit à budget constant. C'est
[SKILL-97](skill-97.md) qui retire.

**Forme — contrainte dure.** Le bloc reste **un item unique sans ligne vide suivie
d'une ligne non indentée**. L'item 7 est le **dernier** de la liste : il n'est pas
borné par un item suivant mais par la seule règle « ligne vide » d'`extractControle`
(`__tests__/commands-shape-coherence.test.js:2437`). Une ligne vide mal placée
tronque l'item et rend les assertions vertes sur un contrôle amputé.

**2. `__tests__/commands-shape-coherence.test.js:2724`** — l'assertion du contrôle 7
est réécrite sur les nouveaux marqueurs (§ Tests).

**3. `__tests__/commands-shape-coherence.test.js:2470`** — le commentaire qui cite
`.includes('cite cette commande')` comme exemple d'assertion fragile désigne un
marqueur qui n'existera plus : il est mis à jour.

**4. `__tests__/skill-size-ceiling-coherence.test.js:336`** — le commentaire énonce
le libellé du contrôle 7 (« une clause qui énonce un état du dépôt cite la commande
qui l'établit ») pour justifier le dernier rehaussement. Ce libellé devient faux : la
ligne est mise à jour **sans** réécrire l'historique des rehaussements qui l'entoure.

## Hors-scope

- **`specs/skill-94.md:66-71`** (§ D2) — spec **livrée** (`status: shipped`,
  constaté par `grep -m2 '^status:' specs/skill-94.md`). C'est la trace de la
  décision telle qu'elle a été prise le 2026-08-31. Elle n'est pas réécrite : ce
  ticket-ci est la trace de l'élargissement.
- **Le nombre de contrôles.** La liste reste à **sept**. Aucune renumérotation,
  aucun item ajouté ni fusionné.
- **Le rituel D3** (`#### Refermer une escalade E1`) — son « un numéro (1 à 7) »
  reste vrai puisque le compte ne bouge pas. Non touché.
- **Les six autres contrôles**, dont le 5, avec lequel le 7 reste délibérément
  non redondant : le 5 dit d'ouvrir, le 7 dit de citer.
- **L'arbitrage produit de l'escalade E1 de `PERF-CPU-07`** — il vit dans
  whereismycard et appartient à la conversation qui l'a levée. Ce ticket ne fait que
  lui donner l'id à citer dans sa ligne de diagnostic.

## Tests

Fichier : `__tests__/commands-shape-coherence.test.js`, région
`### Méthode de maturation`.

**Réécrit — le contrôle 7 exige de CITER le moyen qui établit le fait énoncé**
(actuellement ligne 2724). Assertions **bornées** à
`extractControle(corpsListe(corps), 7)`, jamais à la section entière, et passées par
`platir` :

1. le marqueur de la **portée élargie** — un fait constatable, pas seulement un état
   du dépôt. ⚠️ Mutation qui doit rougir : rétablir le libellé d'origine borné au
   seul état du dépôt.
2. le marqueur **`dépendance tierce`** — la moitié que ce ticket ajoute. ⚠️ Mutation
   qui doit rougir : réécrire le 7 sur le seul dépôt en gardant « fait constatable ».
   Sans cette assertion séparée, la moitié nouvelle peut disparaître pendant que la
   première reste verte — c'est le mode de défaillance que SKILL-94 § Tests cas 6 a
   documenté sur le rituel D3.
3. le marqueur de l'**obligation de citation**. ⚠️ Mutation qui doit rougir :
   reformuler en « vérifier le comportement de la dépendance » sans exiger la
   citation — sans elle le 7 redevient redondant avec le 5.

Les trois marqueurs exacts sont figés **avec** le libellé retenu à l'implémentation,
et le test les nomme dans son message d'échec.

**Restent verts sans être retouchés** — énumération, pas « tous » :

- `la méthode de maturation porte SEPT contrôles distincts` (`.toBe(7)`, ligne 2565)
  et `les sept contrôles sont numérotés 1 à 7, contigus et dans l'ordre` (2671) : le
  compte et les rangs ne bougent pas.
- les assertions bornées des contrôles **1** (2593), **4** (2616), **5** (2646) et
  **6** (2696) : leurs libellés sont inchangés. Si l'une rougit, c'est
  qu'`extractControle` a été cassé, pas que ce ticket les visait.
- les deux `it()` du rituel D3 (2761, 2784).
- `la méthode de maturation SOUS "## Workflow obligatoire (SDD)"` (2542) : la section
  ne bouge pas de place — c'est [SKILL-97](skill-97.md) qui la déplacera.

**Non retouché mais décisif** : `PLAFOND_CLAUDE_MD` reste à `20537`. C'est la preuve
exécutable du budget d'octets — il rougit si le bloc réécrit dépasse le bloc
d'origine. Aucun rehaussement n'est autorisé par ce ticket.

## Vérification

```bash
cd ~/.claude && npm test
```

Unique script du `package.json` de ce dépôt (`{"test": "vitest run"}`, constaté par
`node -e "console.log(JSON.stringify(require('./package.json').scripts))"`).

⚠️ Les worktrees de `claude-config` vivent **hors** de son arborescence
(`~/claude-config-wt/<nom>`) et `node_modules/` y est gitignoré (`.gitignore:40`) :
`npm install` dans le worktree est un préalable explicite à `npm test`, pas un no-op.
Dans le checkout principal, `node -e "require.resolve('vitest/package.json')"`
résout déjà.

Constat de budget, à rejouer après l'écriture :

```bash
tr -d '\r' < CLAUDE.md | wc -c    # doit rester ≤ 20537
```
