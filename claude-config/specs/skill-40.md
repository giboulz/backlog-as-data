---
id: SKILL-40
title: Vocabulaire model : retirer haiku de commands/backlog.md et sortir model du verrou F4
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

# SKILL-40

## Symptôme

Escaladé en E1/E3 par la gate de revue de **SKILL-33** (finding 2 sur 3, remonté par
les **trois** relecteurs), arbitré par l'utilisateur le 2026-08-21. Le défaut est
**antérieur** à SKILL-33 : ce ticket-là n'a fait que le rendre visible, en mettant
git d'accord avec l'outil qui tourne réellement.

**La commande que le dépôt documente échoue sur un clone frais.**
[commands/backlog.md:49](commands/backlog.md:49) prescrit :

```
--model <fable\|opus\|sonnet\|haiku>
```

Or le bundle commité dans ce même dépôt refuse `haiku` : `EXEC_MODELS` y vaut
`["fable", "opus", "sonnet"]`, et `cmdMature` rejette la valeur avant toute autre
validation. Vérifié le 2026-08-21 :

```bash
grep -o 'EXEC_MODELS = \[[^]]*\]' tools/backlog/backlog.mjs
# EXEC_MODELS = ["fable", "opus", "sonnet"]
```

C'est **exactement** le cul-de-sac que `specs/skill-33.md` § Problème décrit sur
l'axe `effort` — « l'outil du dépôt ne peut écrire que ce que le skill du dépôt
refuse » — reproduit sur l'axe `model`, et dans l'autre sens : ici c'est la **doc**
qui promet ce que l'**outil** refuse.

## Cause racine

**BLG-01 a retiré `haiku` de `EXEC_MODELS` délibérément** (dépôt `backlog-cli`).
L'outil est dans son droit ; c'est la documentation de ce dépôt-ci qui n'a pas
suivi.

Et elle **ne peut pas** suivre en l'état, parce qu'un test l'en empêche. La famille
**F4** de `__tests__/commands-shape-coherence.test.js` porte cette assertion :

```js
it(`${SDD_FILE} déclare "model ∈ {...}" identique au --model de ${BACKLOG_FILE}`, () => {
  const backlogValues = extractEnumFromUsageLine(backlogRaw, 'model');
  const sddValues = extractEnumFromSetNotation(sddRaw, 'model');
  expect(sddValues).toEqual(backlogValues);
});
```

Elle exige l'**égalité stricte** entre deux lignes qui ont cessé de parler de la
même chose :

| Ligne | Ce qu'elle énumère | `haiku` doit-il y figurer ? |
|---|---|---|
| [commands/backlog.md:49](commands/backlog.md:49) — `--model <…>` | ce que l'outil accepte d'**écrire** à une maturation neuve | **non** — `cmdMature` le refuse |
| [commands/sdd-run-ticket.md:224](commands/sdd-run-ticket.md:224) — `` model ∈ {…} `` | ce que l'Étape 2 accepte de **lire** dans un frontmatter | **oui** — un ticket historique `model: haiku` doit rester lançable |

Depuis BLG-01, **écriture et lecture ont des énumérés légitimement différents**.
L'invariant de F4 (« les deux listes sont identiques ») était vrai avant, et ne
l'est plus. Ce n'est pas un test qui rattrape une doc périmée : c'est un test dont
la **prémisse a expiré**.

Conséquence : les deux chemins de correction naïfs sont fermés. Retirer `haiku` de
la doc **casse un test vert** ; l'ajouter à l'outil irait **contre BLG-01**. D'où un
ticket qui reprend les trois pièces d'un seul geste.

⚠️ **Cet inventaire n'est pas neuf** : `specs/skill-27.md:227-232` l'avait déjà
consigné — « Le `--model` et sa valeur `haiku`, **périmés** … elle mérite son
ticket. À proposer à l'utilisateur » — et la proposition n'avait jamais été faite.
Ce ticket est cette proposition, acceptée.

## Correction attendue

Trois pièces, **un seul geste**, dans le même commit.

### 1. La doc d'écriture cesse de mentir

[commands/backlog.md:49](commands/backlog.md:49) : `--model <fable\|opus\|sonnet>`.
`haiku` disparaît. Les deux autres énumérés de la ligne (`--effort`, `--review`) ne
bougent pas.

### 2. La doc de lecture ne bouge PAS

[commands/sdd-run-ticket.md:224](commands/sdd-run-ticket.md:224) garde
`` `model` ∈ {`fable`, `opus`, `sonnet`, `haiku`} ``. C'est délibéré et c'est la
moitié du ticket : un frontmatter historique portant `model: haiku` doit rester
**lançable**. Le retirer transformerait un ticket ancien en ticket bloqué à
l'Étape 2, sans qu'aucune donnée n'ait changé.

### 3. F4 cesse d'exiger l'égalité sur `model` — sans devenir laxiste

⛔ **Le remplacement naïf est une inclusion (`écriture ⊆ lecture`), et il est
refusé.** Une inclusion laisserait passer n'importe quelle valeur ajoutée à la
liste de lecture — `sonar`, une faute de frappe, un modèle inventé — sans que rien
ne rougisse. F4 perdrait précisément ce qu'il sert à garder.

La forme retenue garde une **égalité**, mais entre l'écriture **augmentée d'un
delta déclaré** et la lecture :

```js
// Valeurs que l'Étape 2 accepte de LIRE sans que `mature` sache les ÉCRIRE.
// Écrites en dur ICI, et nulle part ailleurs : c'est une POLITIQUE (« on ne
// casse pas les tickets historiques »), pas un vocabulaire — donc elle se
// déclare, elle ne se déduit pas d'un fichier.
const MODELS_TOLERES_EN_LECTURE = ['haiku'];   // BLG-01, cf. specs/skill-40.md
```

et l'assertion devient : `lecture` == `écriture ∪ MODELS_TOLERES_EN_LECTURE`
(comparaison **d'ensembles**, ordre indifférent). Toute valeur qui apparaîtrait
d'un côté sans être justifiée de l'autre rougit encore. Le delta cesse d'être un
accident et devient une ligne qu'on doit assumer en la modifiant.

**`effort` et `review` gardent l'égalité stricte**, inchangés : aucune tolérance de
lecture n'existe sur ces axes (l'Étape 2 stoppe sur toute valeur hors énuméré), et
c'est l'autre moitié de F4, parfaitement fondée.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `commands/backlog.md` | — | ligne 49 : `haiku` retiré du `--model` |
| `__tests__/commands-shape-coherence.test.js` | **SKILL-03 / SKILL-04, amendé SKILL-27** | famille F4 : le `it` sur `model` passe à l'égalité-avec-delta-déclaré ; les `it` sur `effort` et `review` **inchangés** |
| `commands/sdd-run-ticket.md` | — | **non modifié** (cf. § Correction attendue 2) |

### ✅ Autorisation écrite de toucher `commands-shape-coherence.test.js`

**Elle est donnée ici, explicitement, et c'est le cœur du ticket, pas un dommage
collatéral.** La convention du dépôt veut qu'un ticket tiers ne touche pas au
fichier de test d'un autre sans autorisation écrite ; SKILL-40 la reçoit pour la
**seule** famille F4, et pour le **seul** `it` portant sur `model`.

Ce qui reste interdit à ce ticket dans ce fichier : toute autre famille (`F0`–`F3`,
`R1`, `D2`, `G1`, `H1`, `I1`, `J1`, `K1`, `L1`), et les deux autres `it` de F4.

⚠️ Le commentaire de mutation D3 de F4 documente lui-même sa mutation-témoin
**sur `haiku`** (« remplacer `haiku` par `sonar` dans la ligne `` model ∈ {…} ``
de sdd-run-ticket.md »). Ce commentaire est donc à reprendre en connaissance de
cause : la mutation reste valide, mais son explication doit dire ce que le delta
déclaré change.

**Rien côté `backlog-cli`.** BLG-01 a tranché ; l'outil est juste. Ce ticket ne
touche ni `lib/backlog/`, ni le bundle, ni `tools/backlog/README.md`.

**Commit scopé, obligatoire** — `--only` sur les deux chemins nommés. `$HOME/.claude`
est un checkout vivant ; ni `stash` ni `clean`.

## Tests

Le livrable **est** un test. Les assertions ci-dessous portent sur la famille F4
telle que ce ticket la laisse.

### F4-model — égalité avec delta déclaré

- **Assertion** : l'ensemble des valeurs de `` `model` ∈ {…} `` de
  `commands/sdd-run-ticket.md` est **égal** à l'union des valeurs de
  `--model <…>` de `commands/backlog.md` et de `MODELS_TOLERES_EN_LECTURE`.
  Comparaison d'ensembles : l'ordre d'énumération n'est pas un invariant.
- **Mutation-témoin A** : retirer `haiku` de `commands/sdd-run-ticket.md:224` →
  **rouge** (une valeur tolérée déclarée mais absente de la lecture est une
  incohérence, pas une simplification).
- **Mutation-témoin B** : ajouter `sonar` à `commands/sdd-run-ticket.md:224` →
  **rouge**. C'est la mutation qu'une simple inclusion laisserait passer ; c'est
  elle qui prouve que la forme retenue n'est pas laxiste.
- **Mutation-témoin C** : remettre `haiku` dans le `--model` de
  `commands/backlog.md:49` → **rouge** (`haiku` compté deux fois : présent à
  l'écriture *et* déclaré comme toléré en lecture seule).
- **Mutation-témoin D** : vider `MODELS_TOLERES_EN_LECTURE` → **rouge**, tant que
  `haiku` reste dans la ligne de lecture. La constante n'est donc pas décorative.

### F4-effort et F4-review — non-régression

- **Assertion** : les deux `it` existants restent en **égalité stricte** et
  **verts**, sans modification de leur corps.
- **Mutation-témoin** : remplacer `deep` par `heavy` dans le `--review <…>` de
  `commands/backlog.md` → rouge, comme avant ce ticket.

### La suite entière

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence
(`<home>/claude-config-wt/<nom>`) et gitignore `node_modules/` : `npm install` y est
un préalable **explicite** à `npm test`, pas un no-op comme sur un worktree
imbriqué.

## Vérification

1. **Rouge d'abord (étape 2 du SDD).** L'ordre est contraint : modifier F4 **avant**
   `commands/backlog.md`. Le test réécrit doit être **rouge** contre la doc encore
   porteuse de `haiku` (mutation-témoin C, à l'état naturel), puis vert une fois la
   ligne 49 corrigée. C'est le seul ordre qui prouve que le test mord.

2. **Les quatre mutations-témoins de F4-model** sont appliquées **réellement**, le
   rouge constaté, puis révoquées (`git checkout -- <fichier>`) — dans le worktree
   du ticket, jamais dans le checkout principal. Une mutation seulement décrite
   n'est pas une mutation vérifiée.

3. **`haiku` n'existe plus qu'à un seul endroit dans `commands/`** :

   ```bash
   grep -rn "haiku" commands/
   ```

   attendu : **une seule ligne**, `commands/sdd-run-ticket.md:224`. Avant le ticket
   il y en a deux.

4. **La commande documentée fonctionne réellement.** C'est le symptôme d'origine, et
   il se vérifie contre le bundle commité :

   ```bash
   git show HEAD:tools/backlog/backlog.mjs | grep -o 'EXEC_MODELS = \[[^]]*\]' | head -1
   ```

   attendu : `EXEC_MODELS = ["fable", "opus", "sonnet"]` — les trois valeurs, et
   exactement les trois, que la ligne 49 corrigée annonce désormais.

5. **La suite entière ne bouge pas** : `npm test` vert dans le worktree.

6. **Le commit est scopé** : `git show --stat HEAD` ne liste que
   `commands/backlog.md` et `__tests__/commands-shape-coherence.test.js`.
   `commands/sdd-run-ticket.md` **n'y figure pas** — sa présence signalerait que la
   moitié « lecture tolérante » du ticket a été perdue en route.

---

## Escalade E1 — l'axe `model` reste le seul non épinglé sur le bundle, et M1.4 garde une prémisse expirée (⚠️ LEVÉE — voir SKILL-41/SKILL-52)
→ Traitée par SKILL-52 (2026-08-24).

⚠️ **Levée** (SKILL-41 pour la correction, SKILL-52 pour la clôture de cette
escalade) : cette section entière — titre compris — décrit un état qui n'existe
plus. `--model` **est** désormais épinglé sur le bundle par la famille **M1.5**
(`__tests__/backlog-bundle-coherence.test.js`, voir `specs/skill-41.md` § M1.5), et
M1.4 a été levée. Le texte qui suit reste pour mémoire du défaut d'origine ; il ne
décrit plus l'état actuel et ne doit pas être lu comme une escalade ouverte.

Remontée par la gate de revue de ce ticket (dosage `deep`, 3 relecteurs) — **par les
trois**, indépendamment. Classée **E1** par l'implémenteur : la corriger exigerait
de toucher `__tests__/backlog-bundle-coherence.test.js`, propriété de **SKILL-35**,
que la § Portée de cette spec place explicitement hors périmètre et pour lequel
aucune autorisation écrite n'est donnée ici.

### Le défaut (état d'avant SKILL-41 — voir la levée ci-dessus)

La garde **M1.4** de `__tests__/backlog-bundle-coherence.test.js` interdit à ce
fichier de citer `EXEC_MODELS`, au motif écrit :

> escalade E1/E3 de SKILL-33, **arbitrage utilisateur en attente** […] Retire cette
> comparaison ou traite l'escalade d'abord

**SKILL-40 *est* cet arbitrage** (§ Symptôme : « arbitré par l'utilisateur le
2026-08-21 »), et il supprime la divergence qui le motivait. La garde survit donc à
sa prémisse — exactement le défaut que ce ticket corrige sur F4, laissé en place sur
l'axe voisin.

### Ce que ça coûte concrètement (état d'avant SKILL-41 — voir la levée en tête de section)

`--effort` et `--review` sont épinglés sur le bundle par **M1.2**. `--model` ne l'est
par rien : F4 ne compare que **deux documents entre eux**, jamais à l'outil.
Conséquence, telle que trois relecteurs l'ont instanciée :

> un futur BLG retire `fable` de `EXEC_MODELS` et re-vendorise le bundle.
> `commands/backlog.md:49` et `commands/sdd-run-ticket.md:224` gardent `fable` → F4
> reste **vert** (son union tombe juste), M1.2 ne couvre pas `model`, et M1.4 fait
> **rougir** quiconque tente d'ajouter la comparaison manquante. Sur un clone frais,
> `mature X --model fable` échoue avec une suite à 100 % verte — le symptôme
> d'origine de SKILL-40, rejoué à l'identique.

Le test qui fermerait le trou — `extractUsageEnum(backlogRaw, 'model')` contre
`extractBundleConst(bundleRaw, 'EXEC_MODELS')`, le pendant `model` de M1.2 — serait
**vert aujourd'hui** : `<fable\|opus\|sonnet>` ≡ `EXEC_MODELS = ["fable", "opus",
"sonnet"]`, vérifié sur le bundle commité. Il n'est pas ajouté ici uniquement parce
que M1.4 l'interdit et que M1.4 n'appartient pas à ce ticket.

> ⚠️ **Levé par SKILL-41** : M1.4 est levée, et SKILL-41 a installé **M1.5**, qui
> ajoute précisément ce pendant `model` manquant. Le paragraphe ci-dessus décrit un
> état antérieur à SKILL-41 ; il reste pour mémoire, il ne décrit plus l'état actuel.

### Effet de bord documenté à la même occasion

Un troisième relecteur a relevé que la politique de tolérance de lecture existe
**déjà en double** : `MODELS_TOLERES_EN_LECTURE` ici, et
`LEGACY_EXEC_MODELS` / `READ_TOLERANT_MODELS` dans le bundle vendorisé
(`tools/backlog/backlog.mjs`), sans rien qui les relie. Ce point-là a été **corrigé
en commentaire** (le test dit désormais que le doublon existe et qu'il n'est pas
gardé ici) ; le relier pour de bon relève du même ticket que M1.4.

> ⚠️ **Levé par SKILL-48** : le commentaire a été **inversé** depuis — SKILL-48
> (finding F4) a corrigé le commentaire du test pour dire que l'écart **est** gardé,
> transitivement, et non plus qu'il ne l'est pas. La phrase ci-dessus décrit l'état
> d'avant SKILL-48 ; elle reste pour mémoire.

### Ce qui reste à arbitrer

Ouvrir un `SKILL-NN` qui, d'un seul geste : lève l'interdiction de M1.4 (sa prémisse
étant close), ajoute le pendant `model` de M1.2, et décide si
`MODELS_TOLERES_EN_LECTURE` doit être lu de `LEGACY_EXEC_MODELS` plutôt que recopié.
Le livrable vit dans `claude-config` (`__tests__/`), donc c'est bien un `SKILL`, pas
un `BLG`.

> ⚠️ **Arbitrage clos par SKILL-41, cette section fermée par SKILL-52.** Les trois
> volets ci-dessus ont chacun leur issue :
> - **Lever M1.4, ajouter le pendant `model` de M1.2** : fait par **SKILL-41**, qui a
>   levé M1.4 et installé **M1.5** (le pendant `model`).
> - **`MODELS_TOLERES_EN_LECTURE` lu de `LEGACY_EXEC_MODELS` plutôt que recopié** :
>   **réponse non, déjà prise** — `specs/skill-41.md` § Décision 3 refuse ce lien,
>   et `specs/skill-48.md` l'a re-interdit. Ce point-là ne reste **pas** ouvert.
>
> Cette section décrivait un arbitrage à instruire ; il a eu lieu. Elle reste pour
> mémoire du raisonnement d'origine, mais ne doit plus être lue comme un travail à
> faire.
