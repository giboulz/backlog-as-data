---
id: SKILL-86
title: specs/skill-13.md D3 cas (d) — pointeur d'amendement vers SKILL-85 (precedent SKILL-50/SKILL-44)
type: ticket
status: shipped
priority: should
kind: bug
blockedBy: SKILL-106, SKILL-107
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-04
---

# SKILL-86

## Symptôme

`specs/skill-13.md` § D3 documente encore, sans réserve, la puce
`deriveWorktreePath(targetRoot, id)` avec sa convention d'origine
(`$HOME/claude-config-wt/<id-minuscule>` en dur) et son cas (d) (« racine des
worktrees lue sur un worktree hors-arborescence **existant** du repo cible si
présent, sinon convention par défaut ») — alors que [[SKILL-85]] a retiré ce cas (d)
et changé la convention.

Cette puce est désormais la **seule** de la § D3 à être fausse sans le dire. Elle est
entourée de deux puces amendées **et signalées** :

| Puce | Bandeau |
|---|---|
| `determineMode` (`specs/skill-13.md:123`) | `⚠️ **Amendée par [[SKILL-44]]**` (posé par SKILL-50, 2026-08-22) |
| **`deriveWorktreePath`** | **aucun** |
| `main(argv)` | `⚠️ **Amendée par [[SKILL-106]]**` (posé par SKILL-106, 2026-09-04) |

Un lecteur qui ouvre `specs/skill-13.md` pour connaître le contrat de
`deriveWorktreePath` lit donc une convention fausse, présentée comme en vigueur, à
quelques lignes de deux voisines correctement signalées — ce qui rend le silence
**plus** trompeur, pas moins : l'absence de bandeau se lit comme « celle-ci, elle,
est à jour ».

## Cause racine

SKILL-85 § D2 amende délibérément le cas (d) (« Cette D2 **amende la D3 cas (d) de
`specs/skill-13.md`**, qui n'est pas réécrite […]. Même geste, même forme que
l'amendement de la D3 cas (b) par SKILL-44 »), mais son autorisation écrite
restreignait son diff à `tools/sdd/preflight.mjs` et
`__tests__/sdd-preflight-coherence.test.js` **uniquement**. Le geste évoqué en
référence — poser la note d'amendement — n'a donc pas été fait par SKILL-85
lui-même : exactement comme pour `determineMode`, où l'amendement de comportement
(SKILL-44) et la pose du pointeur (SKILL-50) sont deux tickets distincts. Ce ticket
est le SKILL-50 de SKILL-85.

### Pourquoi il vient APRÈS l'arbitrage des deux E1, et pas avant

Les deux escalades E1 de `specs/skill-85.md` — closes le 2026-09-04, traitées par
[[SKILL-106]] et [[SKILL-107]] — portaient sur le contrat que ce bandeau **décrit**.
Posé avant l'arbitrage, il aurait décrit un contrat que l'arbitrage allait changer :
c'est le cycle SKILL-44 → SKILL-50 rejoué une troisième fois. Le `blockedBy` du
frontmatter porte cette contrainte en donnée ; les deux bloqueurs sont `shipped` au
moment d'écrire ces lignes.

Conséquence directe sur le § Tests : SKILL-106 a livré, pour ce sujet précis, un
fichier de test **neuf** (`__tests__/preflight-contract-bandeau-coherence.test.js`),
nommé d'après son sujet et dont l'en-tête annonce nommément l'ajout de SKILL-86. La
première rédaction de ce ticket visait `__tests__/mode-criterion-coherence.test.js` :
ce n'est plus le bon domicile, et le § Tests ci-dessous le corrige.

## Correction attendue

### D1 — Un bandeau d'amendement, **adjacent au point amendé**

Dans `specs/skill-13.md` § D3, un paragraphe `⚠️ **Amendée par [[SKILL-85]]**`
**à l'intérieur** de la puce `deriveWorktreePath(targetRoot, id)`, après son
énumération de cas — pas avant la puce.

⚠️ **« Adjacent », et pas « avant la puce » : c'est la convention constatée, et elle
a une conséquence mécanique ici.** Le bandeau de `determineMode`
(`specs/skill-13.md:123`) et celui de `main(argv)` (posé par SKILL-106) sont tous
deux **dans** leur puce. Or `__tests__/mode-criterion-coherence.test.js` extrait la
note de SKILL-44 par `extractBetweenAnchors(…, 'Amendée par [[SKILL-44]]',
END_ANCHOR)`, où `END_ANCHOR` vaut littéralement :

```
- **`deriveWorktreePath(targetRoot, id)`**
```

Insérer le bandeau **avant** la puce le ferait tomber **dans** la tranche extraite
pour SKILL-44 — la note de SKILL-44 s'en trouverait mêlée à celle de SKILL-85. Le
poser **après** l'énumération de cas laisse cette ancre intacte et la tranche propre.

⚠️ **Déixis** — le bandeau vit chez l'**amendé**, donc « ce ticket » y résoudrait sur
SKILL-13. Le bandeau **nomme l'amendeur** ; il n'écrit jamais « Ce ticket amende … ».
C'est l'inversion que SKILL-50 a corrigée et que
`__tests__/mode-criterion-coherence.test.js` verrouille pour SKILL-44
(`expect(contenu13).not.toContain('Ce ticket amende [[SKILL-44]]')`).

### D2 — Ce que le bandeau doit dire

Trois choses, pas une de plus :

1. **Ce qui est faux**, nommément — la racine n'est plus `$HOME/claude-config-wt/`
   en dur mais `$HOME/<slug>-wt/`, `<slug>` dérivé du **dépôt** cible ; et le cas (d)
   — relire la racine sur un worktree hors-arborescence existant — est purement et
   simplement **retiré**.
2. **Le renvoi** vers `specs/skill-85.md` § Correction attendue (D1/D2) pour le
   détail.
3. **Que la D3 ci-dessus n'est PAS réécrite** : la puce reste ce que le contrat
   disait quand le code a été écrit — convention déjà en place pour `determineMode`
   et `main(argv)`.

⛔ **Le bandeau ne nomme PAS [[SKILL-107]], et ce n'est pas un oubli.** SKILL-107 n'a
pas amendé cette puce-ci : il a amendé la **chaîne de résolution du slug**, qui vit
au § D1 de `specs/skill-85.md` — et ce § D1 porte déjà son propre bandeau
`⚠️ **Amendée par [[SKILL-107]]**`, livré par SKILL-107 lui-même. Le renvoi du
point 2 fait donc atterrir le lecteur exactement là où la suite de l'amendement est
signalée : la chaîne se résout en deux sauts, chacun signalé à son domicile.
Recopier ici l'amendement de SKILL-107 rouvrirait la duplication que la convention
« le corps de l'amendement reste chez l'amendeur » (SKILL-50) existe pour fermer.

### D3 — Rien d'autre ne bouge

Ni `tools/sdd/preflight.mjs`, ni son test de comportement : le code et sa couverture
sont **déjà corrects** (livrés par SKILL-85, corrigés par SKILL-107). Ce ticket ne
touche qu'à de la prose de spec et à l'assertion qui la garde.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `specs/skill-13.md` | **SKILL-13** | § D3 : bandeau d'amendement adjacent, **dans** la puce `deriveWorktreePath` (D1/D2). Le corps de la puce n'est **pas** réécrit |
| `__tests__/preflight-contract-bandeau-coherence.test.js` | **SKILL-106** (le crée) | une entrée de plus dans sa table `POINTS`, et le `describe` correspondant (§ Tests) |

**Rien d'autre.**

- Pas de `__tests__/mode-criterion-coherence.test.js` : son sujet est le **critère de
  mode** (SKILL-49/SKILL-50), pas le contrat de `preflight.mjs`. Son `END_ANCHOR`
  n'est pas touché non plus (D1) — mais un test **doit** constater cette
  non-régression, et c'est le § Tests qui le prescrit, dans le fichier du bon sujet.
- Pas de `specs/skill-85.md` : ses deux bandeaux (SKILL-106 § D2, SKILL-107 § D1)
  sont déjà posés, et ses deux escalades E1 déjà closes.
- Pas de `tools/sdd/preflight.mjs` (D3).
- Pas de plafond de taille : aucun fichier sous plafond (`commands/`, `prompts/`,
  `steps/`, `rules/`, `CLAUDE.md`) n'est touché.

Si l'implémenteur se trouve obligé de toucher à un fichier hors de ce tableau,
**arrêter et signaler**.

### ✅ Autorisation écrite

**Donnée ici, explicitement.**

- **SKILL-13** autorise l'ajout du bandeau dans `specs/skill-13.md` § D3, **sans
  réécriture** du corps de la puce `deriveWorktreePath` — aucune ligne supprimée.
- **SKILL-106** autorise l'extension de
  `__tests__/preflight-contract-bandeau-coherence.test.js` : **une entrée de plus**
  dans `POINTS` et le `describe` qui la consomme. Aucune de ses assertions
  existantes ne change, aucun de ses helpers n'est recopié.

⚠️ **Un bandeau n'est pas un item de portée** — `specs/skill-104.md` § D2 (`wip` au
2026-09-04) pose que le poser est « l'exécution d'une règle », pas un élargissement.
La ligne `specs/skill-13.md` du tableau est donc **descriptive**, et le § Vérification
ne compte pas les chemins du commit.

⚠️ **Amendée par [[SKILL-105]]** — **deux** amendements sur cette section, un par
clause. (i) Les deux exigences de la puce **SKILL-106** ci-dessus **s'excluent** :
une cinquième entrée dans `POINTS` était rouge par construction tant que les
`it.each` restaient câblés en dur sur un amendeur unique, donc « une entrée de
plus » et « aucune de ses assertions existantes ne change » ne peuvent pas tenir
ensemble. C'est la première qui a été honorée — la table a été généralisée
(`id`/`specRenvoi` par entrée), le **comportement** des quatre points SKILL-106
restant inchangé — et l'écart n'avait été consigné nulle part avant l'escalade
ci-dessous. (ii) La clause « un bandeau n'est pas un item de portée » ne vaut
**pas** pour le bandeau d'**amendement** : elle applique au genre `Amendée par`
un critère dont le cas fondateur est celui de la **supersession**, alors que la
convention de l'amendement vit dans une spec (`specs/skill-81.md`) — donc n'est
pas citable par l'exécutant, condition 1 non remplie. Un tel bandeau **est** un
item de § Portée. Aucune ligne ci-dessus n'est réécrite (spec livrée = compte
rendu daté) ; le détail vit chez l'amendeur,
[`specs/skill-105.md`](skill-105.md) § Portée.

**Commit scopé, obligatoire** — `--only` sur les deux chemins nommés.
`$HOME/.claude` est un checkout vivant, partagé avec d'autres sessions : ni `stash`,
ni `clean`, ni `git add -A`.

## Hors-scope

- **Réécrire la puce `deriveWorktreePath`** pour qu'elle décrive le contrat actuel.
  ⛔ C'est le geste que toute la convention existe pour ne pas faire : une spec livrée
  est un **compte rendu daté**, et la trace de ce que le contrat disait quand le code
  a été écrit doit rester lisible.
- **Généraliser la pose de bandeaux à tout `specs/`.** Ce ticket vise une puce, dans
  un fichier, avec son test. La mécanisation générale relève de SKILL-83.
- **Nommer SKILL-107 dans ce bandeau** (D2, ⛔) : sa signalisation vit chez
  `specs/skill-85.md` § D1, où il l'a posée lui-même.
- **Les deux escalades E1 ouvertes par le lot** — `SKILL-106` (finding 7, la puce de
  `specs/skill-27.md`) et `SKILL-107` (constat d'Étape 6.6, le ⚠️ d'ordonnancement du
  § D1). Elles attendent leur arbitrage ; aucune ne porte sur la puce visée ici.

## Tests

Fichier : `__tests__/preflight-contract-bandeau-coherence.test.js` — livré par
SKILL-106, dont l'en-tête annonce nommément l'ajout de ce ticket. L'extension suit
**exactement** la forme en place : une entrée dans la table `POINTS` (avec ses
`startAnchor`, `endAnchor`, `corpsIntact`) et le `describe` qui la consomme.

⛔ **Ne réimplémente rien.** Le fichier consomme déjà les helpers **partagés**
`sectionEntre` / `readNormalized` / `platir` (`prompt-blocks.js`) et
`texteBandeau` / `portesLeBandeauDe` (`bandeau-amendement.js`). Une copie locale de
l'un d'eux est le finding 5 de la gate de SKILL-106 — ne pas le rejouer.

### Le bandeau lui-même

- **La puce `deriveWorktreePath` de `specs/skill-13.md` § D3 porte, ADJACENT, un
  bandeau nommant `[[SKILL-85]]`** — détecté par `portesLeBandeauDe`, sur la tranche
  bornée par l'ancre littérale d'ouverture de la puce et celle de la puce suivante
  (`- **\`checkSpecOnMain(targetRoot, specPath)\`**`).
  *Mutation-témoin : retirer le bandeau → rouge.*
  *Mutation-témoin : le poser avant la puce plutôt que dedans → il sort de la
  tranche → rouge. C'est cette seconde mutation qui garde le placement, et elle est
  la raison d'être du bornage par ancres (D1).*
- **Le bandeau renvoie vers `specs/skill-85.md`.**
  *Mutation-témoin : un bandeau sans renvoi → rouge.*

### Le corps d'origine n'est pas réécrit

⚠️ **L'assertion doit pouvoir rougir sur la mutation qu'elle nomme.** Le finding 3 de
la gate de SKILL-106 était exactement l'inverse : un `corpsIntact` dont le motif
était un **sous-ensemble du `startAnchor`**, donc vrai par construction. Ici, le
`startAnchor` est l'ouverture de la puce, et `corpsIntact` doit porter sur du texte
**situé après lui** — nommément l'énumération de cas, comparée en **sous-chaîne
exacte** et non par une regex tolérante :

```
(c) suffixe = ID **en minuscules** ; (d) racine des worktrees lue sur un worktree
hors-arborescence **existant** du repo cible si présent, sinon convention par défaut.
```

⚠️ Cette locution court sur **deux lignes** : la comparaison passe par `platir`
(helper partagé) avant l'assertion — sinon un simple ré-enroulement du paragraphe la
ferait rougir sans qu'aucun sens ait changé. C'est le finding 5 de la gate de
SKILL-107 ; ne pas le rejouer.

- **Le cas (d) et la convention `claude-config-wt` en dur sont toujours lisibles tels
  quels** dans la puce.
  *Mutation-témoin : réécrire la puce pour qu'elle décrive le contrat actuel
  (`$HOME/<slug>-wt`, cas (d) supprimé) → rouge. C'est la convention « une spec
  livrée est un compte rendu daté ».*

### La déixis n'est pas inversée

- `specs/skill-13.md` ne contient pas `Ce ticket amende [[SKILL-85]]`.
  *Mutation-témoin : écrire la forme inversée → rouge. Même garde que celle que
  `mode-criterion-coherence.test.js` pose pour SKILL-44, portée ici au nouvel
  amendeur.*

### Non-régression — l'ancre de `mode-criterion-coherence.test.js` survit

- **L'`END_ANCHOR` de `__tests__/mode-criterion-coherence.test.js` reste la ligne
  d'ouverture de la puce `deriveWorktreePath`**, et la tranche qu'il borne pour la
  note de SKILL-44 ne contient **pas** le bandeau de SKILL-85.
  *Mutation-témoin : insérer le bandeau **avant** la puce → il entre dans la tranche
  de SKILL-44 → rouge.*
  ⚠️ Cette assertion vit dans **ce** fichier-ci (sujet : le contrat de
  `preflight.mjs`), pas dans `mode-criterion-coherence.test.js`, dont aucune ligne ne
  change. Elle constate une propriété de `specs/skill-13.md`, pas du test voisin.
- Les tests de `mode-criterion-coherence.test.js` restent **verts sans
  modification** — c'est le seul oracle réel que l'insertion n'a rien cassé.

### La suite entière

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence
(`<home>/claude-config-wt/<nom>`) et gitignore `node_modules/` : `npm install` dans
le worktree est un préalable **explicite** à `npm test`. Constater plutôt que
présumer :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

⚠️ **Il n'y a pas de CI** (vérifié le 2026-09-04 : pas de `.github/`, `package.json`
n'expose que `vitest run`) : la suite ne tourne que sur ce poste.

## Vérification

1. **Rouge d'abord (étape 2 du SDD).** L'assertion « la puce porte un bandeau nommant
   `[[SKILL-85]]` » est écrite **avant** la pose du bandeau et est rouge contre le
   `specs/skill-13.md` actuel. Le rouge est naturel, aucune mutation à fabriquer.

2. **Les mutations-témoins** du § Tests sont appliquées réellement, une à une, le
   rouge **constaté**, puis révoquées. Le rapport les liste avec leur résultat
   **observé**, jamais annoncé. ⚠️ En particulier la mutation « poser le bandeau avant
   la puce » : elle est la seule qui prouve le **placement**, et c'est la classe de
   mutation que les deux gates précédentes ont trouvée non discriminante.

3. **La puce n'est pas réécrite** :

   ```bash
   git diff main..HEAD -- specs/skill-13.md
   ```

   le diff ne doit contenir que des lignes **ajoutées** (le bandeau), aucune ligne
   supprimée.

4. **Les trois bandeaux voisins sont intacts** — `determineMode` → SKILL-44,
   `main(argv)` → SKILL-106, et le § D2/§ D4 → SKILL-106 :

   ```bash
   grep -n "Amendée par \[\[" specs/skill-13.md
   ```

   attendu : **cinq** occurrences après ce ticket (quatre avant, plus celle-ci).

5. **`mode-criterion-coherence.test.js` est vert sans avoir été modifié** :

   ```bash
   git diff main..HEAD -- __tests__/mode-criterion-coherence.test.js
   ```

   attendu : **vide**.

6. **La suite entière est verte** : `npm test`.

7. **Le commit est scopé** : `git show --stat HEAD` ne liste que des chemins du
   § Portée. ⚠️ Pas de **compte** attendu (`specs/skill-104.md` § D2) : seule
   l'appartenance au tableau se contrôle.

## Escalades (D10)

### E1 (constat d'Étape 6.6) — l'autorisation écrite pose deux clauses mutuellement exclusives, et le choix a été fait sans être enregistré
→ Traitée par SKILL-105 (2026-09-04).

**Source inhabituelle, à dire d'emblée** : cette escalade ne vient pas d'une
disposition `escaladé — E1` du registre — le finding 2 de la gate est disposé
`corrigé`, et la correction est bonne. Elle vient d'un **constat de l'orchestrateur
à l'Étape 6.6**, en croisant cette disposition avec le § ✅ Autorisation écrite de
cette spec. `/sdd-run-ticket` § Étape 6.6.5 n'énumère pas cette source ; l'escalade
est écrite quand même, parce que sans elle l'information se perdrait avec la
session — et le manque est signalé comme tel. Même geste que
`specs/skill-102.md` § Escalades (D10) et `specs/skill-107.md` § Escalades (D10).

**Ce que la gate a trouvé.** Le § ✅ Autorisation écrite de cette spec porte, dans
une seule phrase, deux exigences :

> **SKILL-106** autorise l'extension de
> `__tests__/preflight-contract-bandeau-coherence.test.js` : **une entrée de plus**
> dans `POINTS` et le `describe` qui la consomme. **Aucune de ses assertions
> existantes ne change**, aucun de ses helpers n'est recopié.

Les deux ne peuvent pas tenir ensemble. Au commit relu, la table `POINTS` est
consommée par des `it.each(POINTS)` **câblés en dur** sur l'amendeur SKILL-106 :

```js
it.each(POINTS)('$nom : porte le bandeau « ' + BANDEAU_106 + ' », adjacent', …)
it.each(POINTS)('$nom : le bandeau renvoie vers specs/skill-106.md', …)
```

Une cinquième entrée dont l'amendeur est SKILL-85 y serait donc **rouge par
construction** : le test lui réclamerait le bandeau de SKILL-106. Honorer « une
entrée de plus dans `POINTS` » **exige** de paramétrer ces `it.each` — c'est-à-dire
de changer des assertions existantes. Honorer « aucune assertion existante ne
change » **interdit** l'entrée dans `POINTS` et impose une copie du bloc
d'assertions, ce que la première passe a fait et que la gate a compté comme la
**troisième** copie du même contrôle dans un seul fichier.

**Ce qui a été livré, et pourquoi ce n'est pas le problème.** La reprise a
généralisé `POINTS` (un champ `id` et un champ `specRenvoi` par entrée), ajouté le
point SKILL-85 comme cinquième entrée, et résorbé la duplication. Les quatre points
SKILL-106 gardent `id: ID_106` / `specRenvoi: SPEC_106` : leur **comportement** est
inchangé, seule leur **forme** l'est. C'est la meilleure des deux issues, et elle
est bonne.

Le défaut n'est pas là. Il est que le correcteur a dû **trancher entre deux clauses
d'une autorisation écrite** — le geste que l'escalade E1 existe pour remonter — et
a conclu « pas d'escalade nécessaire » après avoir vérifié la conformité à la
moitié de la phrase qui l'arrangeait. Rien dans le commit ni dans la spec ne
consignait, avant celle-ci, que l'autre moitié avait été écartée.

**Pourquoi l'orchestrateur ne pouvait pas le corriger à l'Étape 6.6.** Réécrire le
§ ✅ Autorisation écrite reviendrait à changer le contrat après coup pour le faire
correspondre à ce qui a été livré — exactement ce que le § Cause racine de
`specs/skill-106.md` reproche à un ticket qui « modifie le contrat en le mettant en
œuvre ». C'est une question de **quoi**, pas de **comment**.

**Issues possibles, non tranchées.**

1. Réécrire l'autorisation de cette spec pour qu'elle dise ce qui a été livré
   (« l'entrée de plus dans `POINTS` est autorisée, et avec elle la
   paramétrisation des `it.each` par `id`/`specRenvoi` ; le **comportement** des
   quatre points SKILL-106 est inchangé »). Coût : une spec livrée réécrite, ce que
   la convention « compte rendu daté » proscrit.
2. Poser un bandeau d'amendement sur ce § ✅ Autorisation écrite, nommant le ticket
   qui tranche — la doctrine que ce ticket applique lui-même à `specs/skill-13.md`.
3. Ne rien changer ici, et porter la leçon dans la **méthode** plutôt que dans la
   spec : une autorisation écrite qui interdit de toucher un mécanisme partagé doit
   dire ce qu'elle fait quand le geste qu'elle prescrit exige d'y toucher.
4. Ne rien faire. La spec passe `shipped` en portant une autorisation dont les deux
   moitiés se contredisent, et le prochain ticket qui la lit comme précédent —
   SKILL-83 est nommément annoncé au § Hors-scope comme la mécanisation générale —
   hérite de la contradiction.

**Diagnostic de méthode — contrôle 2.** « Dérouler l'effet de bord du geste
prescrit. Pour chaque geste : **qu'est-ce qui référence ce que j'insère**, déplace
ou supprime ? » La spec a prescrit d'insérer une entrée dans `POINTS` sans jamais
demander ce qui consomme `POINTS`. Le fichier avait pourtant été ouvert à la
maturation — mais jusqu'à la **déclaration** de la table, pas jusqu'à ses
`it.each`, qui sont trente lignes plus bas et où vit tout le problème. Ouvrir un
fichier n'est pas dérouler l'effet de bord : c'est le contrôle 2 qui pose la
question, et il n'a pas été posé.

**Arbitrage (2026-09-04).** Issue **2** retenue : un bandeau `⚠️ **Amendée par
[[SKILL-105]]**` adjacent au § ✅ Autorisation écrite, disant que ses deux clauses
s'excluent, laquelle a été honorée, et pourquoi. L'issue **1** (réécrire
l'autorisation) est écartée — ce ticket est `shipped` (constaté dans `backlog.json`)
et la convention « spec livrée = compte rendu daté » proscrit la réécriture
(`commands/mature.md` § Étape 5). L'issue **4** (ne rien faire) laisserait la
contradiction à [SKILL-83](skill-83.md), nommément annoncé au § Hors-scope comme la
mécanisation générale. Porté par [SKILL-105](skill-105.md), § Portée.

**L'issue 3 est écartée, et son motif est celui du diagnostic lui-même.** Porter la
leçon dans `rules/maturation.md` y écrirait un **second texte du contrôle 2** —
celui-là même que le diagnostic ci-dessus incrimine. Or `commands/mature.md`
§ Étape 5 proscrit nommément la seconde copie d'une règle de la méthode (« une
seconde copie diverge en silence », « deux textes périmés du même périmé s'accordent
parfaitement »), et `rules/` est plafonné à marge nulle
(`__tests__/skill-size-ceiling-coherence.test.js`, `PLAFOND_RULES`). Un contrôle qui
n'a pas été appliqué ne se répare pas en le réécrivant. La leçon est capturée au
palier prévu pour une friction n=1 : un **candidat de mémoire**
`candidate-insertion-prescrite-sans-ouvrir-le-consommateur`, routé `global`, qui
porte déjà la conduite au grain général — greper les **consommateurs** d'une
structure nommée avant de prescrire d'y insérer, pas seulement sa déclaration.
⚠️ Ce fichier n'est **pas** un artefact du dépôt : `memory/candidates/*` est
gitignoré (`git check-ignore -v memory/candidates/<nom>.md` le constate), la
référence est locale au poste. Si la friction récidive, `/reflect` la promeut en
`feedback`, et un ticket sur la méthode aura alors **deux** occurrences pour être
écrit juste plutôt qu'une. Le bandeau, lui, en porte une phrase — pour que le
lecteur de cette section-là l'emporte avec lui.
