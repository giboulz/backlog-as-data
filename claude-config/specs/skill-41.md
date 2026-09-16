---
id: SKILL-41
title: Verrou du vocabulaire model : lever M1.4 et epingler model sur le bundle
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

# SKILL-41

## Problème

Escaladé en **E1** par la gate de revue de **SKILL-40** (finding 2 sur 5, remonté par
les **trois** relecteurs), arbitré par l'utilisateur le 2026-08-21. Deux couches, dont
la seconde n'est pas dans l'escalade.

### Couche 1 — la garde M1.4 survit à sa prémisse

`__tests__/backlog-bundle-coherence.test.js`, famille **M1.4** (SKILL-35), interdit à
ce fichier de citer la constante d'écriture du bundle pour l'axe `model`, au motif
écrit dans son message d'échec :

> hors de portée de SKILL-35 (escalade E1/E3 de SKILL-33, **arbitrage utilisateur en
> attente**, cf. `specs/skill-33.md`). Retire cette comparaison ou traite l'escalade
> d'abord.

Cet arbitrage **a été rendu** le 2026-08-21 : c'est SKILL-40, qui a aligné
`commands/backlog.md:49` sur `<fable\|opus\|sonnet>`. La divergence qui motivait
M1.4 n'existe plus. La garde, elle, reste — et verrouille activement le seul test
qui fermerait le trou.

**Ce que le trou coûte**, tel que les trois relecteurs l'ont instancié :

> un futur BLG retire `fable` de `EXEC_MODELS` et re-vendorise le bundle.
> `commands/backlog.md:49` et `commands/sdd-run-ticket.md:224` gardent `fable` → F4
> reste **vert** (il ne compare que deux documents entre eux, et son union tombe
> juste), M1.2 ne couvre pas `model`, et M1.4 fait **rougir** quiconque tente
> d'ajouter la comparaison manquante. Sur un clone frais, `mature X --model fable`
> échoue avec une suite à 100 % verte.

La même dérive sur `--effort` ou `--review` est attrapée par M1.2. L'axe `model` est
le seul des trois qui n'est épinglé sur l'outil par rien.

### Couche 2 — mesurée à la maturation : `EXEC_MODELS` n'est pas un verrou d'écriture

L'escalade proposait « ajouter le pendant `model` de M1.2 » : comparer `--model` de la
doc à `EXEC_MODELS` du bundle. **Cette forme-là, seule, reproduirait le défaut que
M1.3 existe pour empêcher.** Mesuré le 2026-08-21 sur le bundle commité :

```bash
grep -c "EXEC_MODELS" tools/backlog/backlog.mjs   # 4
```

Quatre occurrences, dont la déclaration de variable. `EXEC_MODELS` n'est **jamais**
branché sur un schéma : il ne sert qu'à construire `READ_TOLERANT_MODELS`.

| Axe | Verrou d'écriture dans le bundle | Pendant de M1.3 possible ? |
|---|---|---|
| `effort` | `enum(EXEC_EFFORTS)` sur le schéma (`:15330`) | oui |
| `review` | `enum(EXEC_REVIEWS)` (`:15331`) | oui |
| `model` | **aucun enum** | non, pas sous cette forme |

Ce qui refuse réellement une écriture sur l'axe `model`, ce sont **deux** choses
distinctes, dans `cmdMature` :

```js
if (flags.model === "haiku") {
  return err("model haiku retiré de la nomenclature — plancher = sonnet (…)");
}
…
const res = validateTicket(next);   // → execSchema → enum(READ_TOLERANT_MODELS)
```

1. un **cas particulier écrit en dur sur la chaîne `"haiku"`** ;
2. le schéma de **lecture** `enum(READ_TOLERANT_MODELS)` (`:15327`), qui sert de
   filet pour toute autre valeur inconnue.

L'ensemble réellement acceptable à l'écriture vaut donc
`READ_TOLERANT_MODELS \ {"haiku"}`, c'est-à-dire `EXEC_MODELS` — mais **par
dérivation**, pas par branchement. La chaîne tient par trois maillons, dont un est
un littéral.

**Le maillon faible, et c'est lui qui justifie ce ticket plutôt que la forme naïve** :
`LEGACY_EXEC_MODELS` est une **liste**, le refus est un **`===` sur une chaîne**. Le
jour où un BLG y ajoute un second modèle sans lui donner son cas particulier, cette
valeur devient **écrivable** : `EXEC_MODELS` cesse d'être l'ensemble d'écriture, la
doc devient fausse, et un test qui ne comparerait que `--model` ↔ `EXEC_MODELS`
resterait vert.

## Décision

**Lever M1.4, et épingler l'axe `model` par une famille qui verrouille la
dérivation entière — pas seulement son premier maillon.**

### 1. M1.4 disparaît

Elle ne se corrige pas, elle se **supprime**. Son objet était d'empêcher exactement
ce que ce ticket fait, le temps d'un arbitrage qui a eu lieu. Réécrire son message
la laisserait interdire le correctif.

⚠️ M1.4 est écrite pour ne jamais se citer elle-même (elle reconstruit le nom
interdit par concaténation, `'EXEC_' + 'MODELS'`, et scanne `__filename` en entier).
Cette gymnastique disparaît avec elle : une fois la famille `model` ajoutée, le
fichier cite la constante littéralement, ce qui est le but.

### 2. Famille **M1.5** — l'axe `model` rejoint le verrou

Premier numéro libre dans ce fichier (occupés : `M1.1`–`M1.4`).

| | Assertion | Ce qu'elle attrape |
|---|---|---|
| **M1.5.1** | `--model` de `commands/backlog.md` **==** `EXEC_MODELS` du bundle (valeurs **et** ordre) | la dérive doc↔outil sur les valeurs officielles. Pendant exact de M1.2. |
| **M1.5.2** | `` `model` ∈ {…} `` de `commands/sdd-run-ticket.md` **==** `READ_TOLERANT_MODELS` du bundle (**ensembles**, ordre indifférent) | la ligne de **lecture** de la doc cesse d'être garantie par la seule recopie de F4 : elle est confrontée à ce que l'outil tolère réellement |
| **M1.5.3** | le bundle contient littéralement `READ_TOLERANT_MODELS = [...EXEC_MODELS, ...LEGACY_EXEC_MODELS]` | la dérivation est bien celle qu'on croit — sans elle, M1.5.1 et M1.5.2 parleraient de deux listes sans rapport |
| **M1.5.4** | le bundle contient `enum(READ_TOLERANT_MODELS)` | la constante n'est pas **morte**. Pendant exact de M1.3. |
| **M1.5.5** | **chaque** valeur de `LEGACY_EXEC_MODELS` a son refus explicite dans le bundle (sa chaîne apparaît dans une comparaison de `cmdMature`) | **le maillon faible** : un legacy sans cas particulier serait écrivable, et M1.5.1 mentirait en restant vert |

M1.5.5 est la raison d'être de ce ticket par rapport à la forme naïve de l'escalade.
Formulation retenue, volontairement grossière parce qu'elle porte sur un **bundle
vendorisé et minifié en une passe d'esbuild**, dont on ne peut pas parser l'AST ici :
pour chaque valeur `v` de `LEGACY_EXEC_MODELS`, le bundle doit contenir la
sous-chaîne `flags.model === "v"`. Si esbuild change sa façon de rendre cette
comparaison, le test rougit — c'est un **faux positif acceptable et bruyant**,
préférable à un faux négatif silencieux, et son message d'échec doit le dire.

### 3. Ce que ce ticket **ne** touche **pas** : F4

Il serait tentant de faire lire `MODELS_TOLERES_EN_LECTURE` (F4,
`commands-shape-coherence.test.js`) depuis `LEGACY_EXEC_MODELS` du bundle, pour
supprimer la recopie que la revue de SKILL-40 a signalée (son finding 4).
**Refusé, et c'est délibéré** :

- F4 est un contrôle **doc ↔ doc** (`commands/backlog.md` contre
  `commands/sdd-run-ticket.md`). Lui faire lire le bundle en ferait un contrôle
  hybride, dans un fichier dont ce n'est pas l'objet.
- **M1.5.2 rend la recopie inoffensive** : si `MODELS_TOLERES_EN_LECTURE` diverge de
  `LEGACY_EXEC_MODELS`, alors la ligne de lecture de `sdd-run-ticket.md` diverge de
  `READ_TOLERANT_MODELS` — et M1.5.2 rougit. Les deux exemplaires ne sont plus
  reliés par un import, ils sont reliés par une **assertion**, ce qui suffit.
- Le commentaire de F4 dit déjà la vérité sur ce doublon : la revue de SKILL-40 l'a
  fait corriger dans le même cycle.

⚠️ **Redondance assumée entre F4 et M1.5.2, à ne pas « simplifier »** : les deux
touchent la ligne `` `model` ∈ {…} ``, depuis deux sources différentes (F4 : la
cohérence interne des deux docs ; M1.5.2 : la conformité de la doc à l'outil).
Supprimer l'une parce que l'autre est verte rouvrirait un des deux trous. Le
commentaire de M1.5.2 doit le dire.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `__tests__/backlog-bundle-coherence.test.js` | **SKILL-35** | M1.4 supprimée ; famille **M1.5** ajoutée (5 `it`) |

**Un seul fichier. Rien d'autre.** Pas de `commands/backlog.md`, pas de
`commands/sdd-run-ticket.md` — les deux documents sont **déjà justes** depuis
SKILL-40, et ce ticket ne fait qu'installer ce qui les garde. Si l'implémenteur se
trouve obligé d'éditer l'un des deux pour faire passer M1.5, c'est que son
extraction est fausse : qu'il corrige son extraction, pas la doc.

**Rien côté `backlog-cli`.** Le bundle est **lu**, jamais modifié. Rendre `model`
structurellement symétrique de `effort`/`review` (un vrai `enum(EXEC_MODELS)` à
l'écriture, un refus dérivé de `LEGACY_EXEC_MODELS`) serait un `BLG-NN` dans l'autre
dépôt — cf. § Hors-scope.

### ✅ Autorisation écrite de toucher `backlog-bundle-coherence.test.js`

**Donnée ici, explicitement.** La convention du dépôt veut qu'un ticket tiers ne
touche pas au fichier de test d'un autre sans autorisation écrite. SKILL-41 la reçoit
de la part de SKILL-35 pour **deux gestes nommés, et eux seuls** :

1. **supprimer** la famille `M1.4` en entier (son `describe`, son `it`, ses
   commentaires) ;
2. **ajouter** la famille `M1.5` telle que décrite au § Décision 2.

Restent interdits dans ce fichier : `M1.1`, `M1.2`, `M1.3`, leurs `it`, et la
modification de leurs helpers d'extraction existants (`extractUsageEnum`,
`extractBundleConst`) — qui sont en revanche **à réutiliser tels quels**, pas à
réécrire. Si M1.5 a besoin d'une extraction que ces deux helpers ne savent pas faire
(la ligne `` ∈ {…} `` de `sdd-run-ticket.md`, la sous-chaîne de `cmdMature`), elle
déclare **ses propres** fonctions, dans son `describe`, sans modifier les existantes.

**Commit scopé, obligatoire** — `--only` sur le seul chemin nommé. `$HOME/.claude`
est un checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **Modifier le bundle ou `backlog-cli`.** Donner à `model` un vrai verrou
  d'écriture (`enum(EXEC_MODELS)` dans `cmdMature`, refus dérivé de
  `LEGACY_EXEC_MODELS` au lieu du `=== "haiku"` littéral) rendrait M1.5.5 inutile et
  l'axe `model` symétrique des deux autres. C'est le bon geste **à terme**, dans
  l'autre dépôt, et il a été écarté à l'arbitrage : il coûte deux tickets chaînés et
  une re-vendorisation, pour fermer les mêmes scénarios que M1.5 ferme ici. À
  rouvrir en `BLG-NN` si le CLI est retouché pour une autre raison.
- **F4 et `MODELS_TOLERES_EN_LECTURE`** (§ Décision 3).
- **`commands/backlog.md` et `commands/sdd-run-ticket.md`** (§ Portée).
- **Le `help` du CLI**, généré ailleurs.

## Tests

Le livrable **est** un test. Les assertions ci-dessous décrivent la famille M1.5
telle que ce ticket la laisse. Chaque `it` porte en commentaire la mutation qui doit
le faire échouer — D3 (SKILL-03), réaffirmé SKILL-04.

**Préambule commun** — lecture des trois sources : `commands/backlog.md`,
`commands/sdd-run-ticket.md`, `tools/backlog/backlog.mjs`. Réutiliser
`extractUsageEnum` et `extractBundleConst` déjà présents dans le fichier.

### M1.5.1 — `--model` de la doc == `EXEC_MODELS` (valeurs et ordre)

- **Mutation-témoin** : remplacer `sonnet` par `sonar` dans le `--model` de
  `commands/backlog.md:49` → **rouge**.
- **Message d'échec** : sur le modèle de M1.2 — citer les deux listes et dire
  « aligne l'un sur l'autre ».

### M1.5.2 — la ligne de lecture de la doc == `READ_TOLERANT_MODELS`

- **Comparaison d'ensembles**, ordre indifférent : la ligne de prose de
  `sdd-run-ticket.md:224` n'a aucune raison d'être ordonnée comme une constante JS.
- **Mutation-témoin A** : retirer `haiku` de `commands/sdd-run-ticket.md:224` →
  **rouge** (l'outil le tolère en lecture, la doc ne le déclare plus).
- **Mutation-témoin B** : ajouter `sonar` à cette même ligne → **rouge**.
- **Commentaire obligatoire** : la redondance assumée avec F4 (§ Décision 3), pour
  qu'un futur lecteur ne supprime pas l'une des deux.

### M1.5.3 — la dérivation est littérale dans le bundle

- **Assertion** : le bundle contient
  `READ_TOLERANT_MODELS = [...EXEC_MODELS, ...LEGACY_EXEC_MODELS]` (tolérant aux
  espaces, pas au réordonnancement des deux spreads : `EXEC_MODELS` d'abord — c'est
  ce qui fait que « écriture » est un préfixe de « lecture »).
- **Mutation-témoin** : simuler un bundle où `READ_TOLERANT_MODELS` serait une liste
  littérale (`["fable","opus","sonnet","haiku"]`) → **rouge**. La simulation se fait
  sur une **copie en mémoire** du contenu lu, jamais en éditant
  `tools/backlog/backlog.mjs` — ce fichier est vendorisé, aucun test ne l'écrit.

### M1.5.4 — la constante de lecture est branchée sur le schéma

- **Assertion** : `/enum\(\s*READ_TOLERANT_MODELS\s*\)/` teste vrai. Pendant exact
  des deux `it` de M1.3.
- **Mutation-témoin** : idem M1.3 — recâbler le schéma sur une liste littérale en
  laissant la constante intacte → **rouge**.

### M1.5.5 — chaque legacy a son refus explicite dans `cmdMature`

- **Assertion** : pour chaque `v` de `LEGACY_EXEC_MODELS` (extraite du bundle, pas
  recopiée), le bundle contient la sous-chaîne `flags.model === "v"`.
- **Mutation-témoin** : simuler, **en mémoire**, un bundle dont `LEGACY_EXEC_MODELS`
  vaudrait `["haiku","opus-4"]` sans cas particulier correspondant → **rouge**.
  C'est la mutation qui prouve que ce ticket vaut mieux que la forme naïve de
  l'escalade.
- **Message d'échec** : il doit nommer la valeur fautive, dire qu'elle serait
  **écrivable** alors que la doc ne l'annonce pas, **et** avertir qu'un changement
  de rendu d'esbuild produirait le même rouge (cf. § Décision 2) — pour que le
  lecteur qui rougit sache lequel des deux il regarde.

### M1.4 — sa disparition se vérifie

- **Assertion** : aucune. La preuve est que le fichier **cite** désormais
  `EXEC_MODELS` littéralement, ce que M1.4 interdisait : si M1.4 survivait, la suite
  serait rouge. C'est le seul endroit de ce ticket où l'absence de test est le test.

### La suite entière

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence
(`<home>/claude-config-wt/<nom>`) et gitignore `node_modules/` : `npm install` y est
un préalable **explicite** à `npm test`, pas un no-op comme sur un worktree imbriqué.

## Vérification

1. **Rouge d'abord (étape 2 du SDD).** L'ordre est contraint et il est
   contre-intuitif : écrire M1.5 **avant** de supprimer M1.4. Le premier `npm test`
   doit être **rouge sur M1.4** — la garde faisant son travail contre le test neuf
   qui la contredit. C'est cette rougeur-là qui prouve que M1.4 mordait vraiment, et
   elle n'est observable qu'une fois. La supprimer ensuite fait passer au vert.

2. **Les cinq mutations-témoins** (M1.5.1, M1.5.2 A et B, M1.5.3, M1.5.5) sont
   appliquées **réellement**, le rouge constaté, puis révoquées — dans le worktree du
   ticket, jamais dans le checkout principal. Une mutation seulement décrite n'est
   pas une mutation vérifiée. ⚠️ Celles de M1.5.3 et M1.5.5 portent sur le **bundle**
   et se simulent **en mémoire** (sur la chaîne lue), jamais en éditant
   `tools/backlog/backlog.mjs`.

3. **M1.4 n'existe plus** :

   ```bash
   grep -n "M1.4" __tests__/backlog-bundle-coherence.test.js
   ```

   attendu : **rien**.

4. **Le fichier cite la constante que M1.4 interdisait** :

   ```bash
   grep -c "EXEC_MODELS" __tests__/backlog-bundle-coherence.test.js
   ```

   attendu : **≥ 1**. Avant le ticket : `0`.

5. **`commands/` n'a pas bougé** :

   ```bash
   git diff --stat main..HEAD -- commands/
   ```

   attendu : **vide**. Une ligne ici signifierait que l'extraction a été « corrigée »
   du mauvais côté (§ Portée).

6. **La suite entière est verte** : `npm test` dans le worktree.

7. **Le commit est scopé** : `git show --stat HEAD` ne liste que
   `__tests__/backlog-bundle-coherence.test.js`.

---

## Escalade E1 — deux documents deviennent faux du fait de ce ticket, et aucun n'est dans sa portée
→ Traitée par SKILL-52 (2026-08-24).

Remontées par la gate de revue (dosage `deep`, 3 relecteurs) : findings 2 et 5 sur 5.
Classées **E1** par l'implémenteur, à raison — les deux exigent d'écrire dans un
fichier que le § Portée exclut explicitement (« Un seul fichier. Rien d'autre. »), et
étendre cette portée est une décision sur le **quoi**.

Les deux ont la **même forme** : SKILL-41 supprime M1.4 et installe M1.5 ; deux
textes situés ailleurs continuent de décrire l'état d'avant, et l'un d'eux porte une
mutation-témoin que le dépôt livré contredit. Ils appellent vraisemblablement **un
seul ticket correctif**.

### E1.a — `specs/skill-35.md` § M1.4 décrit une famille qui n'existe plus

- **Où** : `specs/skill-35.md:351-364`, propriété de **SKILL-35**.
- Cette spec déclare toujours M1.4 normative (« le fichier ne contient pas
  `EXEC_MODELS` ») et affirme la mutation D3 : *« ajouter un test `--model` ↔
  `EXEC_MODELS` → **rouge** »*.
- **C'est désormais faux, et vérifiable** : M1.5.1 fait exactement cette
  comparaison, et la suite est **verte** (618/618 sur ce commit).
- Ce qu'un futur lecteur en fait, dans les deux cas mal : soit il conclut que le
  verrou M1.4 est cassé et le « répare », ce qui rendrait M1.5 immédiatement rouge ;
  soit il conclut que les mutations-témoins de `specs/skill-35.md` ne sont pas
  fiables. Rien dans son chemin de lecture ne lui dit que l'arbitrage a eu lieu :
  l'information n'existe que dans **cette** spec et dans un commentaire du fichier de
  test.
- ⚠️ Le § Portée de SKILL-41 nomme `commands/*.md` comme hors-scope mais **ne
  mentionne pas** `specs/skill-35.md`, ni comme autorisé ni comme exclu. Ce n'est
  donc pas un arbitrage rendu à la maturation : c'est un **oubli de la spec**, et
  c'est à ce titre qu'il remonte.

### E1.b — le commentaire de F4 affirme le contraire de ce que ce ticket installe

- **Où** : `__tests__/commands-shape-coherence.test.js:565-571`, propriété de
  **SKILL-03 / SKILL-04**.
- Le commentaire — écrit par la revue de **SKILL-40**, quelques heures plus tôt —
  dit : *« ce test ne lit PAS cette constante-là, donc les deux exemplaires peuvent
  diverger sans qu'aucun test de ce repo ne le voie »*.
- **Vrai avant SKILL-41, faux depuis M1.5.2**, qui confronte précisément cette
  ligne `` `model` ∈ {…} `` à `EXEC_MODELS ∪ LEGACY_EXEC_MODELS` du bundle.
- Le § Décision 3 de cette spec **présumait** que « le commentaire de F4 dit déjà la
  vérité sur ce doublon ». La mesure montre l'inverse : il disait la vérité sur
  l'état d'avant, que le même ticket périme. La présomption était l'erreur.
- Risque concret : un futur ticket lit F4, croit l'écart ouvert, et soit rouvre un
  ticket pour ce que M1.5.2 fait déjà, soit fait lire `LEGACY_EXEC_MODELS` à F4
  « puisque personne ne le fait » — le geste exact que le § Décision 3 refuse.

### Ce qui reste à arbitrer

Ouvrir un `SKILL-NN` qui, d'un seul geste, met les deux textes à jour : la section
M1.4 de `specs/skill-35.md` (marquée levée, avec renvoi ici) et le commentaire de F4
(qui doit dire que M1.5.2 garde désormais cet écart). Deux autorisations écrites à
donner — SKILL-35, et SKILL-03/04.

**Leçon de maturation, à ne pas perdre** : un ticket qui **supprime** une famille de
tests périme mécaniquement (a) la spec qui la déclare et (b) tout commentaire qui la
cite. Aucune des deux n'était dans le § Portée de celui-ci. C'est un angle mort de
rédaction de spec, pas un accident de cette implémentation.
