---
id: SKILL-34
title: Relecteurs en parallele : run_in_background + attente des N notifications, avec assertion de forme
type: ticket
status: shipped
priority: must
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-21
---

# SKILL-34

## Problème

**Le titre de ce ticket présuppose son propre correctif, et la mesure de terrain
dit que ce correctif n'a rien à corriger.** Le ticket a été ouvert sur l'intuition
que les relecteurs d'un dosage `deep` s'exécutaient en série ; il proposait d'y
remédier en passant à `run_in_background: true` et en attendant les `N`
notifications de fin. Cette spec constate que la prémisse est fausse, tranche ce
qui reste, et ne livre pas le reste par fidélité au titre.

### Ce que l'Étape 6.3 prescrit aujourd'hui

`commands/sdd-run-ticket.md:717` et `:726`, verbatim :

```
- `subagent_type: "sdd-reviewer"`, `run_in_background: false`
…
- `deep` → **3** relecteurs **en parallèle** (un seul message, 3 appels `Agent`).
```

Le parallélisme est donc **déjà prescrit**, et il ne repose pas sur
`run_in_background`. Il repose sur la **forme de l'appel** : trois `tool_use`
`Agent` émis dans **un seul message**. C'est le batch de tool-uses qui fait la
concurrence ; `run_in_background` ne règle que la question orthogonale « la
réponse revient-elle dans ce tour, ou plus tard par notification ? ».

### Deux relevés indépendants, concordants

| Session | Ce qui a été mesuré | Relevé |
|---|---|---|
| SKILL-33 | intervalle entre les trois lancements | ~8 s d'écart, pour des runs de ~6 min |
| SKILL-35 | création des trois fichiers de sortie | 09:25:12.51 · 09:25:16.74 · 09:25:20.28 → **7,8 s** d'étalement total, pour des durées rapportées de **245 175 ms**, **316 717 ms** et **244 221 ms** |

Le relevé SKILL-35 est le plus concluant : la somme des trois durées vaut
**806 s** (13 min 26 s), leur maximum **317 s** (5 min 17 s). En série, le
deuxième lancement serait tombé ~245 s après le premier ; l'étalement observé est
de 7,8 s. La gate a donc coûté un `max`, pas une `somme`.

⚠️ Ces deux relevés sont des **observations de session**, pas des artefacts
durables : les fichiers de sortie vivent dans le temp de session et ont disparu.
Ils sont repris ici tels quels, non re-mesurables a posteriori. Un **troisième
relevé** est pris sur la gate de revue de ce ticket même (§ Vérification) — le
seul qui soit contemporain de cette spec.

### Ce que `run_in_background: true` achèterait : rien d'identifié

Le seul gain d'un `true` est la **non-attente** : rendre la main pendant que les
relecteurs tournent. Or les deux étapes qui consomment les rapports ne peuvent
rien faire d'utile avant que **tous** soient rendus :

- l'**Étape 6.4** ouvre par « Dès que les relecteurs ont rendu leurs rapports »,
  et son contrôle d'intégrité (`git status` + `rev-parse HEAD`) doit constater
  l'état **après** la dernière lecture — le lancer plus tôt ne prouverait rien ;
- l'**Étape 6.5** fusionne les doublons **entre rapports** (`R` remontées → `U`
  uniques). Cette fusion est cross-rapports par construction : elle n'a pas de
  résultat partiel.

Aucune tâche de l'orchestrateur ne s'intercale entre le spawn et le retour. La
non-attente n'a donc **pas d'usage** dans ce skill.

### Pire que neutre : `true` rouvrirait un mode de défaillance déjà documenté

L'Étape 6.5 porte, sur l'implémenteur (qui, lui, tourne bien en
`run_in_background: true`), cet avertissement :

> ⏳ **Attends sa table de dispositions avant l'Étape 6.6** … Il travaille en
> background : enchaîner sans l'attendre te ferait publier un registre à
> dispositions vides, et l'Étape 6.7 `/send`-erait un arbre qu'il est en train
> d'éditer.

Cette prose existe parce que le défaut a été vécu. Passer les relecteurs en
background transposerait exactement ce risque sur la gate : un orchestrateur qui
enchaîne sur l'Étape 6.4 avant les trois retours constaterait un `git status`
prématuré et composerait un registre sur des rapports manquants — sans qu'aucune
commande n'échoue.

Autrement dit, `run_in_background: false` n'est pas une **limitation** de
l'Étape 6.3 dont il faudrait s'affranchir : c'est la **garde** qui rend l'attente
structurelle plutôt que déclarative. Le `true` de l'implémenteur (`:517`, `:530`)
n'est pas une incohérence à harmoniser — il y est nécessaire pour la reprise par
`SendMessage` de l'Étape 6.5, et il est payé par l'avertissement ci-dessus.

### Ce qui reste réellement sans garde : la FORME de l'appel

Les deux chaînes qui portent tout l'invariant — le `run_in_background: false` de
`:717` et la parenthèse « un seul message, 3 appels `Agent` » de `:726` — ne sont
vues par **aucun test**. Inventaire de ce qui regarde l'Étape 6.3 aujourd'hui :

| Test | Ce qu'il verrouille sur l'Étape 6.3 | Voit-il la forme d'appel ? |
|---|---|---|
| `sdd-reviewer-wiring-coherence.test.js` (SKILL-23) | `subagent_type: "sdd-reviewer"`, absence de `general-purpose` | non |
| `sdd-reviewer-wiring-coherence.test.js` (SKILL-23) | le **nombre** : `light` → **1**, `deep` → **3** … **en parallèle** | non — il s'arrête juste avant la parenthèse |
| `sdd-reviewer-wiring-coherence.test.js` (SKILL-25) | la lentille prioritaire n'existe qu'en `deep` | non |
| `commands-shape-coherence.test.js` (F1–F4, R1, L1) | invariants génériques de tous les `.md` | non |
| `skill-size-ceiling-coherence.test.js` (S2) | la **taille** du fichier | non |

Conséquence concrète : quelqu'un qui « harmoniserait » le `false` de la gate sur
le `true` de l'implémenteur, ou qui réécrirait la puce `deep` en perdant la
parenthèse, ne ferait rougir personne. Et le nombre `3` est écrit **deux fois**
sur cette puce — une fois comme nombre de relecteurs, une fois comme nombre
d'appels — sans que rien n'oblige les deux à rester égaux.

### Note : le titre restera faux

`tools/backlog/backlog.mjs` n'expose pas de verbe pour corriger un titre
(`set <ID> status=…` seulement) ; le manque est ouvert dans l'autre dépôt sous
**BLG-05** (`backlog-cli`, `should`, non livré). Le titre de ce ticket restera
donc celui d'origine dans `backlog.json` et `specs/backlog.md`, et il annonce un
travail que cette spec refuse de faire. **C'est la spec qui fait foi**, pas le
titre — cette section existe pour que le lecteur qui vient du backlog le sache.

## Décision

**Ticket requalifié, réduit à sa moitié testable.** Il reste `must` et il se
livre — il ne passe pas `wont`, parce que la moitié qui tombe n'est pas la
totalité.

### A — La moitié « `run_in_background: true` + attente des N notifications » est CADUQUE

Elle n'est pas reportée, pas mise hors-scope « pour plus tard », pas remplacée par
un TODO : elle est **abandonnée**, sur les motifs du § Problème (le parallélisme
existe déjà ; la non-attente n'a pas d'usage ; le `false` est une garde). Aucun
octet n'est écrit pour elle.

Le jour où une étape aurait réellement du travail à faire pendant la revue, la
question se rouvrira — avec un ticket neuf, une prémisse à jour, et l'obligation
de traiter l'attente des `N` retours autrement que par l'attente structurelle
qu'on aurait retirée.

### B — La moitié « assertion de forme » est retenue et livrée

Un test neuf, `__tests__/reviewer-spawn-shape-coherence.test.js`, famille **N1**, verrouille
sur l'Étape 6.3 — et sur elle seule — trois choses :

1. l'appel du relecteur porte `run_in_background: false`, et rien dans cette
   étape ne prescrit le contraire ;
2. le dosage `deep` **nomme** sa forme d'appel : un seul message, `N` appels
   `Agent` ;
3. ce `N` est **le même** que le nombre de relecteurs annoncé juste à côté.

C'est un invariant de **prose du dépôt**, testable comme tel : le fichier lu est
`commands/sdd-run-ticket.md`, versionné ici.

### C — `commands/sdd-run-ticket.md` n'est PAS modifié

Tranché, pas subi. La prose prescrit déjà exactement la bonne forme : il n'y a
rien à corriger, seulement à garder. Ajouter une phrase de justification (« le
`false` est délibéré, ne l'harmonise pas sur l'implémenteur ») serait tentant, et
c'est **refusé** pour deux raisons :

- **le plafond est à zéro de marge.** `PLAFOND_SKILL` vaut `68521` octets et le
  fichier en pèse `68521` (mesure LF, `skill-size-ceiling-coherence.test.js`). Toute prose
  ajoutée oblige à rehausser le plafond dans le même commit — geste légitime pour
  « un ticket qui ajoute une consigne », mais ce ticket-ci n'ajoute aucune
  consigne : il **garde** une consigne déjà écrite.
- **l'idiome du dépôt met le « pourquoi » dans le message d'échec du test**, pas
  en surplus dans le skill — c'est exactement la forme de S2 (SKILL-27), dont le
  message explique au lecteur qui vient de le faire rougir ce qu'il est en train
  de casser. La personne qui s'apprête à basculer le `false` en `true` lira ce
  message ; elle ne relira pas un paragraphe qu'elle vient de survoler.

### D — Le test va dans un fichier NEUF, pas dans le fichier topique

`__tests__/sdd-reviewer-wiring-coherence.test.js` est le domicile thématique évident (il
porte déjà un `extractEtape63` et les assertions de dosage), mais il **appartient
à SKILL-23/SKILL-25** : la convention du dépôt veut qu'un ticket tiers n'y touche
que sur autorisation écrite, et elle n'a pas été donnée. Le fichier neuf porte en
tête le numéro de ce ticket, ce qui laisse un lecteur remonter de l'assertion à la
spec qui l'explique.

**Coût assumé** : le découpeur de section (`## Étape 6.3` → `## Étape 6.4`) est
réécrit, ~8 lignes d'`indexOf`. C'est une duplication, et elle est acceptée les
yeux ouverts : contrairement au helper partagé de `helpers/prompt-blocks.js` (dont
SKILL-25 documente qu'une copie **diverge en silence**), un découpage par
`indexOf` sur deux titres littéraux échoue **bruyamment des deux côtés** si les
titres bougent. Le jour où un **troisième** fichier en aura besoin, la bonne
réponse sera de promouvoir un `extractSection(raw, from, to)` générique dans
`helpers/prompt-blocks.js` — pas de tripler la copie.

⚠️ **Le découpage n'est pas un détail** : `run_in_background: true` apparaît deux
fois dans le même fichier (`:517`, `:530`), sur l'appel de l'**implémenteur**. Un
test qui grepperait le fichier entier au lieu de l'Étape 6.3 serait vert par
accident, et le resterait après la régression qu'il prétend garder.

## Portée

**Un seul fichier, créé :**

| Fichier | Nature | Geste |
|---|---|---|
| `__tests__/reviewer-spawn-shape-coherence.test.js` | test neuf | créé |

**Rien d'autre.** Pas de `commands/`, pas de `prompts/`, pas de `.gitattributes`,
pas de `PLAFOND_SKILL`.

Famille **N1** — première lettre libre dans la séquence du dépôt (occupées : `D2`,
`F0`–`F4`, `G1`, `H1`, `I1`, `J1`, `K1`, `L1`, `M1`, `R1`, `S1`–`S4`).

**Commit scopé, obligatoire.** `$HOME/.claude` est un checkout **vivant** qui
porte en permanence des modifications étrangères au ticket (`settings.json`,
`scheduled-tasks/`, tous deux objet de SKILL-39). Tout `git add -A` les
embarquerait. `--only` sur le chemin nommé, jamais autre chose ; ni `stash` ni
`clean`.

## Hors-scope

- **`run_in_background: true` pour les relecteurs, et tout mécanisme d'attente de
  `N` notifications.** Caduc (§ Décision A) — pas reporté, abandonné.
- **`commands/sdd-run-ticket.md`.** Non modifié (§ Décision C). Sa prose est le
  sujet du test, pas son objet.
- **Le `run_in_background: true` de l'implémenteur** (`:517`, `:530`). Nécessaire à
  la reprise `SendMessage` de l'Étape 6.5, hors de ce ticket, et **délibérément
  hors du périmètre découpé** par le test.
- **Le NOMBRE de relecteurs par dosage** (`none`→0, `light`→1, `deep`→3). Déjà
  gardé par `sdd-reviewer-wiring-coherence.test.js` (SKILL-23) ; N1 n'y touche pas et
  vérifie seulement que le nombre d'**appels** suit ce nombre.
- **Le comportement du harnais.** « Les sous-agents tournent effectivement en
  parallèle » est une observation sur l'outil `Agent`, pas un invariant de ce
  dépôt : aucun test ne l'épingle. Il rougirait le jour où le harnais change,
  sans qu'un seul fichier d'ici ait bougé. Les relevés du § Problème sont de la
  **preuve documentaire**, pas une assertion exécutable.
- **`__tests__/sdd-reviewer-wiring-coherence.test.js` et
  `__tests__/commands-shape-coherence.test.js`.** Propriété d'autres tickets, pas
  d'autorisation écrite (§ Décision D).
- **Le titre du ticket.** Irréparable par l'outil (BLG-05, autre dépôt, non
  livré).
- **SKILL-39, SKILL-26/28/31.** Autres tickets, autre travail.

## Tests

Fichier unique : `__tests__/reviewer-spawn-shape-coherence.test.js`.

**Préambule commun** — lecture normalisée (CRLF → LF) de
`commands/sdd-run-ticket.md`, puis découpe de la section `## Étape 6.3` …
`## Étape 6.4` (exclue). La découpe **échoue explicitement** si l'un des deux
titres est introuvable : un test qui se rabattrait silencieusement sur le fichier
entier serait vert pour la mauvaise raison.

### N1.1 — l'appel du relecteur reste synchrone

- **Assertion** : la section Étape 6.3 contient `run_in_background: false`.
- **Mutation-témoin** : remplacer `false` par `true` à `:717` → rouge.

### N1.2 — l'Étape 6.3 ne prescrit nulle part le background pour un relecteur

- **Assertion** : la section Étape 6.3 ne contient **pas** `run_in_background:
  true`.
- **Mutation-témoin** : ajouter une variante `run_in_background: true` dans
  l'Étape 6.3 (à côté du `false`, sans le retirer) → rouge. Sans cette seconde
  assertion, N1.1 seul resterait vert sur un texte qui prescrirait les deux.
- **Contre-témoin (doit rester VERT)** : les `run_in_background: true` de
  l'implémenteur (`:517`, `:530`) sont hors de la découpe. Un test qui les
  attraperait serait rouge dès sa naissance — c'est la preuve que le découpage
  mord.

### N1.3 — le dosage `deep` nomme sa forme d'appel

- **Assertion** : la section Étape 6.3 contient, sur la puce `deep`, la mention
  d'**un seul message** portant `N` appels `Agent`, avec `N` capturé par le motif.
- **Mutation-témoin** : retirer la parenthèse de `:726`, en laissant
  « `deep` → **3** relecteurs **en parallèle**. » → rouge.

### N1.4 — le nombre d'appels égale le nombre de relecteurs

- **Assertion** : le `N` capturé en N1.3 est **égal** au nombre de relecteurs de
  la même puce (`deep` → `**N**` relecteurs). Les deux nombres sont extraits du
  texte ; **aucun n'est écrit en dur** dans le test — sinon le test deviendrait la
  troisième copie du nombre `3` au lieu d'en supprimer une.
- **Mutation-témoin** : passer `:726` à « `deep` → **3** relecteurs **en
  parallèle** (un seul message, 4 appels `Agent`). » → rouge, là où N1.1 à N1.3
  resteraient tous verts.
- **Message d'échec** : il doit dire au lecteur **quoi faire** — que les deux
  nombres décrivent la même chose, et qu'un changement de dosage se répercute sur
  les deux.

### Ce que ce fichier NE teste pas, et pourquoi

- **Le parallélisme réel des sous-agents** : comportement du harnais, cf.
  § Hors-scope.
- **Le dosage `light`** : un relecteur unique tient trivialement dans un seul
  message ; la prose ne le dit pas et n'a pas à le dire.
- **Le nombre de relecteurs lui-même** : SKILL-23, déjà gardé.

Chaque `it` porte en commentaire la mutation qui doit le faire échouer — D3
(SKILL-03), réaffirmé par SKILL-04. Le rapport final liste les mutations
**réellement appliquées**, le rouge constaté et le retour au vert ; une mutation
seulement décrite n'est pas une mutation vérifiée.

## Vérification

1. **Rouge d'abord (étape 2 du SDD).** Les quatre `it` sont écrits avant toute
   autre chose et exercés contre une copie mutée du skill — pas contre le fichier
   commité, qui est **déjà conforme**. C'est la particularité de ce ticket : il
   n'y a pas de code à réparer, seulement une garde à poser, donc le « rouge
   d'abord » se prouve **par mutation**, pas par un état initial cassé. Chaque
   mutation est appliquée, le rouge constaté, puis **révoquée**
   (`git checkout -- commands/sdd-run-ticket.md`) — dans le worktree du ticket,
   jamais dans le checkout principal.

2. **Le contre-témoin du découpage.** Vérifier que N1.2 est vert alors que
   `run_in_background: true` existe deux fois dans le fichier :

   ```bash
   grep -n "run_in_background" commands/sdd-run-ticket.md
   ```

   attendu : `:517` et `:530` en `true` (implémenteur), `:717` en `false`
   (relecteur) — et N1.2 vert.

3. **La suite entière ne bouge pas.**

   ```bash
   npm test
   ```

   ⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence
   (`<home>/claude-config-wt/<nom>`) et gitignore `node_modules/` : `npm install`
   y est un préalable **explicite** à `npm test`, pas un no-op comme sur un
   worktree imbriqué.

4. **Le plafond n'a pas bougé.** `skill-size-ceiling-coherence.test.js` (S2) est vert
   **sans** que `PLAFOND_SKILL` ait été touché — c'est la preuve mécanique du
   § Décision C :

   ```bash
   git diff --stat main -- __tests__/skill-size-ceiling-coherence.test.js commands/
   ```

   attendu : **vide**.

5. **Le commit est scopé.** `git show --stat HEAD` ne liste que
   `__tests__/reviewer-spawn-shape-coherence.test.js`.

6. **Relevé n° 3 de parallélisme.** La gate de revue de ce ticket est en dosage
   `deep` : elle fournit un troisième relevé, contemporain de cette spec, sur le
   même dispositif que les deux du § Problème. Il est pris par l'orchestrateur
   (horodatage des sorties, et comparaison du temps de mur au `max` et à la
   `somme` des durées rapportées) et **ajouté en append au corps de cette spec**
   après la fermeture de la gate, dans un commit `docs(SKILL-34)` séparé — même
   geste que les escalades E1/E3. Deux relevés fondaient la requalification ; le
   troisième la clôt.

## Relevé n° 3 de parallélisme — la gate de revue de ce ticket

Pris comme le § Vérification 6 l'a contracté, sur la gate `deep` de SKILL-34
elle-même. Les trois relecteurs ont été spawnés en `run_in_background: false`,
dans **un seul message portant trois appels `Agent`** — exactement la forme que
N1 verrouille.

| | |
|---|---|
| T0 — juste avant le message des trois appels | `2026-08-21T08:48:08.343Z` |
| T1 — juste après leur retour | `2026-08-21T08:54:11.723Z` |
| **Temps de mur du message** | **363,4 s** (6 min 03) |
| Durées rapportées par les trois relecteurs | 320 154 ms · 338 999 ms · 305 672 ms |
| **Somme** des trois durées | **964 825 ms** (16 min 05) |
| **Maximum** des trois durées | **338 999 ms** (5 min 39) |

Le temps de mur vaut `max + 24,4 s` (spawn et matérialisation des trois
résultats), pas la somme : **ratio mur/somme = 0,377**. Séquentielle, la gate
aurait coûté 16 minutes.

Ce relevé est le plus direct des trois, parce qu'il ne repose pas sur
l'horodatage de fichiers de sortie éphémères : il compare une **durée mesurée
par l'orchestrateur** aux durées que le harnais rapporte pour chaque sous-agent.
Il est donc reproductible dans son principe, à défaut de l'être dans ses
chiffres.

**Les trois relevés concordent** (SKILL-33 : ~8 s d'étalement pour des runs de
~6 min · SKILL-35 : 7,8 s pour une somme de 806 s · SKILL-34 : mur = max, pas
somme). La prémisse du titre — « les relecteurs tournent en série » — est
close : elle était fausse aux trois occasions où on l'a mesurée.

## Escalade E1 — la promotion d'un `extractSection` générique est due, et hors de portée d'ici
→ Traitée par SKILL-43 (2026-08-24).

Remontée par la gate de revue (finding 4 sur 4), escaladée en E1 par
l'implémenteur. Elle demande un arbitrage de **portée**, pas une correction.

**Le constat.** Le § Décision D fixait le seuil de promotion du découpeur de
section à « le jour où un **troisième** fichier en aura besoin ». Ce seuil était
**déjà franchi avant ce commit**, et la spec l'ignorait : l'idiome
`indexOf('## Étape …')` / `indexOf(fin, start)` / `slice` existe dans

| Fichier | Découpe | Ticket propriétaire |
|---|---|---|
| `__tests__/sdd-reviewer-wiring-coherence.test.js` (`extractEtape63`) | 6.3 → 6.4 | SKILL-23 / SKILL-25 |
| `__tests__/impl-templates-coherence.test.js` (`etape65`) | 6.5 → 6.6 | SKILL-25 |
| `__tests__/reviewer-spawn-shape-coherence.test.js` (ce ticket) | 6.3 → 6.4 | SKILL-34 |

La spec n'en nommait qu'**une** autre (`sdd-reviewer-wiring-coherence.test.js`) : elle a
compté deux exemplaires là où il y en avait trois. La règle « au troisième, on
promeut » se serait donc trouvée indéfiniment non déclenchée, chaque nouveau
lecteur du commentaire recomptant deux copies.

**Ce qui a été fait ici** : le commentaire du découpeur reconnaît désormais
explicitement les trois exemplaires et dit que le seuil est franchi par ce
commit même. C'est une correction de **trace**, pas de conception.

**Pourquoi la promotion ne se fait pas ici** : elle exige de retoucher
`sdd-reviewer-wiring-coherence.test.js` **et** `impl-templates-coherence.test.js`,
propriété de SKILL-23 et SKILL-25, sans l'autorisation écrite que le
§ Décision D exige précisément — se l'accorder à soi-même viderait la convention
de son sens. Et une promotion à moitié faite (le helper ajouté, deux appelants
sur trois migrés) serait pire que la duplication : quatre exemplaires au lieu de
trois.

**Arbitrage demandé** : ouvrir un `SKILL-NN` qui promeut d'un seul geste un
`extractSection(raw, from, to)` dans `__tests__/helpers/prompt-blocks.js` et y
rebranche les **trois** appelants — ou trancher que la duplication reste
acceptable et retirer la règle de promotion du § Décision D. La décision
n'appartient ni à l'implémenteur ni à l'orchestrateur.

## Écart de portée constaté à la livraison

Le § Portée écrivait « **Un seul fichier, créé** … **Rien d'autre.** » Le diff
livré en porte **deux** :

```
__tests__/helpers/prompt-blocks.js     |   4 +-
__tests__/reviewer-spawn-shape-coherence.test.js | 163 +++++++++++++++++++++++++++++++++
```

L'écart est le finding 3 de la revue : l'en-tête de `helpers/prompt-blocks.js`
énumère ses importeurs, et **ce commit-ci** en ajoutait un troisième sans le
déclarer — l'inventaire devenait faux du fait même de cette livraison. La
correction est de **deux lignes de commentaire**, sans effet d'exécution.

Il est consigné ici plutôt que réparé en réécrivant le § Portée : la portée
annoncée reste ce qu'elle était, et le lecteur voit l'écart au lieu de le voir
disparaître. Le geste est de la maintenance qu'un commit doit à l'inventaire
qu'il périme, pas une incursion dans le contrat de SKILL-25 — mais il est bien
un écart, et c'est à ce titre qu'il est écrit.
