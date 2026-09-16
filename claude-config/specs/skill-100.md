---
id: SKILL-100
title: Noyau compact : les sept titres de controle restent dans le CLAUDE.md global
type: ticket
status: shipped
priority: should
kind: feature
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-02
---

# SKILL-100

## Problème

[SKILL-97](skill-97.md) a sorti la méthode de maturation du `CLAUDE.md` global vers
`rules/maturation.md`, règle path-scopée sur `specs/**/*.md`. Sa gate de revue a
établi que **la règle ne se charge pas dans le cas nominal**.

Le client rend le chemin lu relatif au répertoire de lancement de la session et
rejette tout ce qui remonte (`@anthropic-ai/claude-code` 2.1.101,
`AppData/Roaming/npm/node_modules/@anthropic-ai/claude-code/cli.js`, fonction
`qe6`) :

```js
$ = isAbsolute(q) ? relative(originalCwd, q) : q;
if (!$ || $.startsWith("..") || isAbsolute($)) return false;
```

Conséquences, toutes constatées pendant la gate de SKILL-97 :

- **Cross-repo** — session ouverte dans un dépôt, spec maturée dans un autre : le
  chemin relatif remonte en `..`, la règle n'est pas injectée. Or le contrôle 5
  déclare ce cas « **nominal** : la spec s'écrit depuis une session ouverte
  ailleurs ».
- **Projets qui rangent leurs specs ailleurs** — `SlideConnect` (`spec/`,
  singulier) et `systemdecision` (`docs/spec/`) ne matchent pas le glob. Avant
  SKILL-97 ils recevaient la méthode par le `CLAUDE.md` global comme tous les
  autres.
- **Session lancée au-dessus du projet** — le chemin relatif devient
  `projet/specs/…`, qui ne matche pas non plus.

SKILL-97 a refermé ces findings en rendant le pointeur **honnête** : il énonce la
condition réelle et ordonne l'ouverture manuelle. C'est le bon geste, et il ne
suffit pas — dans ces trois cas, la méthode n'est plus présente en contexte, elle
dépend d'une consigne obéie. Un agent sous pression de contexte qui n'ouvre pas le
fichier mature **à vide**, sans qu'aucun signal ne le dise.

## Décision

Faire remonter dans `CLAUDE.md` les **sept titres de contrôle, et rien d'autre** :
une ligne chacun, sans justification, sans exemple, sans le cas qui les a fait
naître. Le texte complet reste dans `rules/maturation.md`, seul domicile de la
méthode.

Cible (les titres tels qu'ils existent au moment d'écrire — à reprendre du fichier,
pas de ce ticket) :

```
1. Grep le nom, pas seulement ses porteurs connus.
2. Dérouler l'effet de bord du geste prescrit.
3. Énumérer les branches et les régimes du mécanisme touché.
4. Relire ses propres clauses les unes contre les autres.
5. Ouvrir le dépôt que la spec vise.
6. Ne jamais figer une valeur allouée en premier-arrivé.
7. Une clause qui énonce un fait constatable cite le moyen de le constater.
```

**Ce ticket revient sur une clause livrée**, et c'est assumé : SKILL-97 a écrit
« ce pointeur ne résume rien — la méthode n'a qu'un domicile ». Les sept titres
**sont** un résumé. L'arbitrage rendu le 2026-09-02 : une checklist de sept lignes
toujours présente vaut mieux qu'une consigne d'aller ouvrir un fichier, dans les
cas où la règle ne se charge pas. La clause de SKILL-97 doit donc être réécrite,
pas contournée — un domicile pour le **texte**, un rappel pour les **titres**.

Coût : ~450 octets sur les 7 982 rendus par SKILL-97, soit 6 % du gain.
`PLAFOND_CLAUDE_MD` est posé sans marge et devra être re-mesuré à la hausse — la
doctrine du fichier le réserve aux prescriptions ajoutées, ce qui est le cas ici.

## Portée

### 1. `CLAUDE.md` — le noyau compact

Sous `### Maturation — la méthode vit dans une règle, pas ici`, la liste des sept
titres est insérée : **une ligne par contrôle, son titre seul**, sans
justification, sans exemple, sans le cas qui l'a fait naître.

⚠️ **Les titres ne sont pas retapés** : ils sont repris **verbatim** de la première
phrase en gras de chaque item de `rules/maturation.md`. Commande de constat :

```bash
cd ~/.claude
grep -n '^[0-9]\. \*\*' rules/maturation.md
```

### 2. `CLAUDE.md` — la clause qui devient fausse

La phrase « **Ce pointeur ne résume rien — la méthode n'a qu'un domicile** » cesse
d'être vraie dans sa première moitié. Elle est réécrite pour dire ce qui est
désormais le cas : le **texte** de la méthode n'a qu'un domicile
(`rules/maturation.md`) ; les **titres** en sont un rappel, projeté ici et vérifié
identique par un test. La seconde moitié — un seul domicile pour le texte — reste
vraie et doit rester écrite.

⚠️ La consigne d'ouverture manuelle (« si tu ne la vois pas dans ton contexte,
ouvre-la toi-même ») **reste**, inchangée : les titres ne remplacent pas le texte,
ils garantissent seulement qu'un agent qui n'ouvre pas le fichier sait ce qu'il
doit chercher.

### 3. `PLAFOND_CLAUDE_MD` monte

`__tests__/skill-size-ceiling-coherence.test.js:397` porte `12552`, **sans marge**
(constat : `tr -d '\r' < CLAUDE.md | wc -c` rend 12552 aujourd'hui). L'ajout le
fait rougir — c'est le comportement attendu, l'assertion étant un
`toBeLessThanOrEqual`.

La doctrine du fichier réserve le **rehaussement** aux prescriptions ajoutées ;
c'en est une. Nouvelle valeur **mesurée après** l'écriture, jamais estimée avant, et
sans marge. Le bloc de commentaire daté gagne son paragraphe `SKILL-100` **sans**
réécrire l'historique des mesures précédentes — c'est le finding 1 de la gate de
[SKILL-96](skill-96.md), qui avait coûté une reprise.

## Hors-scope

- **Le texte des sept contrôles**, qui reste intégralement et exclusivement dans
  `rules/maturation.md`. Ce ticket n'en déplace ni n'en réécrit aucun mot.
- **Le mécanisme des règles path-scopées.** Le rejet des chemins en `..` est un
  comportement du client, pas quelque chose que ce dépôt peut corriger. Ce ticket
  ne l'élargit pas et ne prétend pas le refermer — il en **réduit la conséquence**.
- **Le glob `paths:`** de `rules/maturation.md` : inchangé. L'élargir (`spec/`,
  `docs/spec/`) resterait incomplet — le projet suivant aura une autre
  disposition — et ne toucherait pas au cas cross-repo. Si tu veux le faire, c'est
  un ticket distinct.
- **`specs/skill-97.md`** — spec livrée (`grep -m2 '^status:' specs/skill-97.md`).
  La clause qu'elle porte est la trace de la décision telle qu'elle a été prise ;
  ce ticket-ci est la trace de sa révision.
- **Le rituel D3 et l'échelle de choix du modèle** : eux ne remontent pas. Seuls
  les sept titres le font — c'est le minimum qui rend un agent capable de savoir
  quoi chercher, pas un second exemplaire de la méthode.

## Tests

Fichier : `__tests__/commands-shape-coherence.test.js`, région des tests de la
méthode de maturation (`CLAUDE_FILE` / `MATURATION_FILE` définis en tête de bloc).

### Neuf — le noyau est une projection vérifiée, pas une copie

C'est **le** test du ticket, et sa raison d'être : deux copies d'un même texte
divergent en silence. L'assertion extrait les titres des deux côtés et les compare :

- côté `rules/maturation.md` : la première phrase en gras de chacun des sept items
  numérotés ;
- côté `CLAUDE.md` : les sept lignes du noyau ;
- **égalité stricte, dans l'ordre**, sept contre sept.

⚠️ Mutations qui doivent rougir, à jouer une par une :

1. reformuler un titre dans `rules/maturation.md` sans toucher `CLAUDE.md` ;
2. reformuler un titre dans `CLAUDE.md` sans toucher la règle ;
3. retirer une des sept lignes du noyau (six contre sept) ;
4. réordonner deux lignes du noyau.

Sans la mutation 4, une comparaison ensembliste passerait alors que la
numérotation ment — les contrôles sont cités par leur **numéro** dans le rituel de
fermeture d'escalade (« un numéro (1 à 7) »), donc l'ordre porte du sens.

### Restent verts sans être retouchés — énumération

- `${CLAUDE_FILE} porte un pointeur nommant ${MATURATION_FILE}` (ligne 2694) :
  asserte une inclusion de chaîne, que ce ticket n'enlève pas.
- Les douze `it()` de la méthode, tous ancrés sur `MATURATION_FILE` (2710 à 3002) :
  la règle n'est pas touchée.
- `${MATURATION_FILE} porte le titre "### Méthode de maturation"` (2640) et
  l'assertion de match du glob `paths:` (2658) : ni le titre ni le frontmatter ne
  bougent.
- La boucle des jetons morts sur `PORTEURS_JETONS_MORTS = [CLAUDE_FILE,
  MATURATION_FILE]` (2381-2383) : les titres n'introduisent aucun jeton mort — à
  vérifier tout de même en jouant la suite, c'est gratuit.
- ⚠️ **`PLAFOND_CLAUDE_MD` rougira** à l'ajout, et c'est voulu : `12552` est posé
  sans marge et l'assertion est un `toBeLessThanOrEqual`. Le re-mesurer **après**
  l'écriture, dans le même commit. ⛔ Ne pas se servir de ce rouge comme preuve
  d'autre chose : il ne dit que « le fichier a grossi », jamais que le noyau est
  correct.

## Vérification

```bash
cd ~/.claude && npm test
```

Unique script du `package.json` de ce dépôt (`{"test": "vitest run"}`, constaté par
`node -e "console.log(JSON.stringify(require('./package.json').scripts))"`).

⚠️ Les worktrees de `claude-config` vivent **hors** de son arborescence
(`~/claude-config-wt/<nom>`) et `node_modules/` y est gitignoré (`.gitignore:40`) :
`npm install` dans le worktree est un préalable explicite.

Constats après écriture :

```bash
tr -d '\r' < CLAUDE.md | wc -c        # doit égaler le nouveau PLAFOND_CLAUDE_MD
grep -n '^[0-9]\. ' CLAUDE.md         # les sept lignes du noyau
```
