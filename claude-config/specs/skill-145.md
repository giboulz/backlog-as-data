---
id: SKILL-145
title: gardes vides : interdire l assertion de locution sur une tranche a titre, et exiger le balayage du corpus
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-25
---

# SKILL-145

## Symptôme

La gate de revue de SKILL-142 a rendu **trois findings bloquants sur des gardes
qui étaient verts et ne gardaient rien** — dont deux que le § Tests de ce ticket
avait nommément prescrits, avec leur mutation-témoin, et que l'implémenteur avait
rejouée.

| Garde | Fenêtre réellement lue | Cible annoncée | Ce qui la satisfait déjà |
|---|---|---|---|
| `R142.3` | la section, **titre inclus** | une clause du corps | le sous-titre lui-même |
| `R140.5`, 3ᵉ assertion | toute l'Étape 5.5 | un ⛔ précis | une phrase antérieure au ticket |
| `R142.4` | ±2 lignes autour du label | la proposition sur ce label | un marqueur voisin parlant d'autre chose |

Les relecteurs ne l'ont pas jugé : ils ont **rejoué la logique du garde hors
dépôt** et mesuré ses booléens. Pour `R142.4`, les **19** lignes portant le label
passaient, dont deux fausses.

⚠️ **La règle qui l'interdit est déjà écrite dans le dépôt**, en commentaire sur
`corps()`, et elle nomme sa propre cause (« faux vert trouvé en revue ») :

```bash
cd "$HOME/.claude" && sed -n '/^\/\/ Le CORPS d.une section/,/^function corps/p' __tests__/recap-bandeau-gate-coherence.test.js
```

Exposition mesurée dans ce seul fichier, au 2026-09-25 :

```bash
cd "$HOME/.claude" && node -e "
const l=require('fs').readFileSync('__tests__/recap-bandeau-gate-coherence.test.js','utf8').split(/\r?\n/);
let viaCorps=0, direct=0;
l.forEach(x=>{ if(/sectionOuEchec\(|trancheOuEchec\(/.test(x)) (/corps\(/.test(x) ? viaCorps++ : direct++) });
console.log('via corps() :', viaCorps, '| tranche lue directement :', direct);"
```

→ **7** appels passent par `corps()`, **28** lisent la tranche directement.

⚠️ Ces 28 ne sont **pas** 28 défauts : il faut encore que le titre contienne la
locution cherchée, et une partie des 28 ne fait qu'un usage **structurel** de la
tranche (découpe en blocs), où le titre est sans effet. C'est une **exposition**,
pas un compte — et c'est précisément pourquoi ce ticket livre un **détecteur**
plutôt qu'une liste.

## Cause racine

**Une mutation-témoin est un test positif : elle prouve qu'un garde *peut*
rougir, jamais qu'il n'est pas vide.** Quand la fenêtre lue est plus large que la
cible annoncée, la mutation jouée **ailleurs dans la fenêtre** rougit — le rejeu
« réussit » et ne prouve rien sur la cible.

Ce n'est pas une découverte de ce cycle. C'est la **première des trois formes**
d'un motif déjà analysé six fois dans la mémoire globale, sous le nom
« assertion trop large » :

- **assertion trop large** — le conteneur entier au lieu du nœud visé ;
- **oracle non discriminant** — un corpus où toutes les implémentations fausses
  donnent le même résultat ;
- **vacuité** — une population choisie de sorte que le cas à couvrir n'existe pas.

⛔ **Cette taxonomie est recopiée ici, et non pointée, pour une raison
constatable** : ses deux domiciles sont **gitignorés**, donc absents de tout
worktree où un implémenteur travaille.

```bash
cd "$HOME/.claude" && git check-ignore -v memory/candidates/ projects/
```

→ `.gitignore:20 memory/candidates/*` et `.gitignore:16 projects/` ; un worktree
ne contient que le `README.md` suivi. Un renvoi serait un pointeur mort.

La règle candidate que ces six occurrences ont dégagée, et que ce ticket rend
mécanique :

> Une clause qui prescrit un garde-fou nomme la **propriété observable** qui le
> rend probant, pas son intention. Test de rédaction : *quel test échouerait si le
> mécanisme était neutralisé ?*

Six occurrences de **prose** n'ont pas suffi. Le commentaire de `corps()` est la
septième : écrit, daté, causé — et 28 sites ne le suivent pas. **Ce qui manque
n'est donc pas une règle de plus.**

## Correction attendue

Un **détecteur mécanique**, dans un fichier de test neuf nommé d'après son sujet,
qui porte **trois** choses — et c'est leur réunion qui répond au symptôme, pas la
première seule :

1. **le détecteur** — il repère, dans les fichiers de test du dépôt, une assertion
   de **locution** portée sur une tranche de section dont le **titre n'a pas été
   retiré** ;
2. **son auto-détection positive** — le détecteur est passé sur un **fixture
   fautif** tenu dans le fichier de test, et doit l'y trouver. C'est exactement ce
   que la règle candidate ci-dessus exige : sans cette assertion, un détecteur
   rendant toujours `[]` rendrait le point 3 vert en ne scannant rien, et le
   livrable central du ticket serait un décor ;
3. **le balayage du corpus** — le détecteur est passé sur les fichiers réels, et
   la liste de ce qu'il accepte est **close** : toute nouvelle occurrence rougit.

⚠️ **Le point 2 est ce qui distingue ce ticket d'une septième prose.** Le point 1
sans lui est invérifiable ; le point 3 sans lui est satisfait par un détecteur
aveugle.

⛔ Ce ticket ne ferme que la forme « assertion trop large », et seulement sa
variante **mécaniquement détectable** — la tranche à titre. Les deux autres formes
de la taxonomie, et la variante « un voisin quelconque dans la fenêtre » (dont
`R140.5` relève), n'ont pas de prédicat mécanique connu : le § Hors-scope le dit
et ne le masque pas.

## Portée

Dépôt : `claude-config` (`$HOME/.claude`). **Deux fichiers, dont un neuf.**

> ⚠️ **Amendé par la re-maturation de SKILL-145 du 2026-09-25** — fermeture sur
> place de son escalade E1 (déclaration de première passe). Le compte ci-dessus est
> **faux**, et il est conservé tel quel : une spec livrée est un compte rendu daté.
> Ce qu'il faut lire : **les fichiers que l'item 1 énumère**, et rien d'autre — ils
> sont **trois**, dont **deux** neufs (`__tests__/helpers/fenetre-assertion.js`,
> `__tests__/assertion-fenetre-coherence.test.js`, et la mise en conformité de
> `__tests__/recap-bandeau-gate-coherence.test.js`). ⛔ Le compte est remplacé par un
> **critère**, jamais par un autre nombre : un nombre se périme au premier fichier
> ajouté, et c'est ce paragraphe même qui s'interdisait d'énumérer quinze lignes plus
> bas. L'implémenteur a suivi l'énumération, seule opérante — c'est le bon choix.

⚠️ **Péremption — aucun numéro de ligne n'est cité.** Trois tickets de suite ont
vu leurs citations de ligne périmées par la livraison d'un voisin. Chaque porteur
se re-localise :

```bash
cd "$HOME/.claude" && grep -rn "sectionOuEchec(\|trancheOuEchec(\|function corps" __tests__/*.test.js | head -40
```

**1. `__tests__/helpers/fenetre-assertion.js` — fichier NEUF**, et
`__tests__/assertion-fenetre-coherence.test.js` — fichier NEUF lui aussi. Tous
deux nommés d'après leur sujet (la fenêtre d'une assertion), jamais d'après ce
ticket : ils survivront au ticket qui les crée.

⚠️ **Le détecteur vit dans le HELPER, pas dans le fichier de test**, et c'est une
contrainte du § Vérification, pas une préférence : celui-ci exige de le rejouer
sur une version **antérieure** du corpus, ce qu'une fonction enfermée dans un
fichier de test n'autorise pas. Le dépôt a déjà ce régime —
`__tests__/helpers/bandeau-supersession.js` est partagé, et `Q1` de
`commands-shape-coherence.test.js` asserte que ses consommateurs l'importent
vraiment au lieu de recopier son motif. Le fichier de test, lui, porte les trois
points du § Correction attendue.

Contrat du détecteur, qui est ce que le § Tests asserte :

- **entrée** : le source d'un fichier de test ;
- **sortie** : la liste des sites où une tranche obtenue par un découpeur de
  section est liée à une variable, puis **assertée par une locution** (un
  `.test(…)`, un `.includes(…)` ou un `platir(…)` sur cette variable) **sans** que
  `corps(…)` ait été appliqué ;
- ⛔ **il ne rend PAS** les usages **structurels** de la même tranche (découpe en
  blocs, extraction d'entrées), où la ligne de titre est sans effet. Les compter
  produirait un bruit qui ferait relâcher le garde au premier ticket gêné.

**2. `__tests__/recap-bandeau-gate-coherence.test.js` — mise en conformité.** Les
sites que le détecteur rend sur ce fichier passent par `corps(…)`, ou sont
ré-ancrés sur une tranche plus étroite quand le titre n'est pas le problème.
⚠️ **Le nombre de sites n'est pas figé ici** (`rules/maturation.md`, contrôle 6) :
il se constate en jouant le détecteur, et il a déjà bougé — ce fichier a été
réécrit deux fois cette semaine.

⛔ **Hors § Portée par convention** (`rules/maturation.md`, § « Portée
conventionnelle ») : les bandeaux de supersession qu'appellerait une clause livrée
que ce ticket rendrait fausse. ⚠️ Le contrôle est **dérivé**, jamais recopié : la
liste des sites se constate par le helper partagé
`__tests__/helpers/bandeau-supersession.js` et par la table site par site de
`R141.5` — le § Portée de SKILL-142 avait écrit « jamais une liste recopiée »
**puis énuméré lui-même la liste**, et son implémenteur a suivi l'énumération. Ne
pas reproduire ces deux clauses contradictoires : **ce § n'énumère aucun site.**

⚠️ **Plafonds — deux sont à marge nulle, et ce ticket ne les touche pas.**

```bash
cd "$HOME/.claude" && node -e "
const fs=require('fs');const B=s=>Buffer.byteLength(s.replace(/\r\n/g,'\n'),'utf8');
const dir=d=>fs.readdirSync(d).reduce((t,f)=>t+B(fs.readFileSync(d+'/'+f,'utf8')),0);
console.log('prompts/', dir('prompts'), '| rules/', dir('rules'));"
```

→ constaté au 2026-09-25 : `prompts/` = 84623 pour un plafond de 84623, `rules/` =
9659 pour 9659. **Marge nulle des deux côtés** — c'est la doctrine du dépôt, pas un
défaut. Aucun des deux fichiers touchés n'est sous plafond (`__tests__/` ne l'est
pas). ⛔ Si une passe ultérieure voulait porter la règle dans `prompts/` ou
`rules/`, le rehaussement serait une **décision de portée**, pas un geste
conventionnel — et c'est précisément pourquoi le § Hors-scope l'écarte.

## Hors-scope

- **Porter la règle dans `prompts/impl-*.md` ou `rules/maturation.md`.** C'est la
  généralisation du balayage à **tout** garde futur, et elle est écartée pour deux
  motifs qui se cumulent : (a) les deux dossiers sont à **marge nulle** (§ Portée),
  donc le geste serait une décision de portée ; (b) **six occurrences de prose
  n'ont pas tenu** — en ajouter une septième au même régime serait répéter ce que
  le § Cause racine démontre inefficace. Ce ticket livre le mécanique ; la prose
  reste un sujet ouvert, nommé ici, non tranché.
- **Les deux autres formes de la taxonomie** — « oracle non discriminant » et
  « vacuité ». Aucun prédicat mécanique connu ne les distingue d'un test légitime.
- **La variante « un voisin quelconque dans la fenêtre »**, dont relève la 3ᵉ
  assertion de `R140.5` : la tranche y est déjà sans titre, et c'est une phrase
  **légitime** de la même section qui satisfait l'assertion. Le détecteur de ce
  ticket ne la voit pas, et le § Correction attendue le dit.
- **Les autres fichiers `*-coherence.test.js`.** Le détecteur les **balaie** (point
  3), mais leur mise en conformité n'est pas de ce ticket : si le balayage y trouve
  des sites, ils sont **énumérés dans la liste close** avec leur motif, pas
  corrigés. ⚠️ C'est une dette **déclarée**, pas masquée : la liste close est
  lisible, et le garde rougit sur toute occurrence **neuve**.
- **La convention « mutation-témoin rejouée »** elle-même, qui n'a aujourd'hui
  **aucun domicile** hors des commentaires de test et des § Tests individuels
  (`grep -rl "mutation-témoin" prompts/ rules/ commands/` ne rend rien). La lui
  donner est un sujet à part entière.

## Tests

Tous dans `__tests__/assertion-fenetre-coherence.test.js`. Chaque cas nomme en
commentaire la mutation-témoin qui le fait rougir, et cette mutation est
**rejouée** (rouge constaté, puis révertie), pas seulement décrite.

1. **Le détecteur trouve le fixture fautif.** Un fixture **tenu dans le fichier de
   test** — une chaîne, pas un fichier du dépôt — porte une tranche liée à une
   variable puis assertée par `.test(…)`, sans `corps(…)`. Le détecteur doit le
   rendre. ⚠️ Témoin : rendre le détecteur aveugle (retourner `[]`) → rouge **sur
   ce cas**, et c'est le seul cas qui l'attrape. **Sans lui, tous les autres cas de
   ce fichier sont verts sur un détecteur mort.**
2. **Le détecteur NE rend PAS le fixture conforme.** Même fixture, avec `corps(…)`
   appliqué. ⚠️ Témoin : élargir le détecteur pour qu'il ignore `corps(…)` → rouge.
   C'est la moitié négative du cas 1 : un détecteur qui rend **tout** passerait le
   cas 1 et échouerait ici.
3. **Le détecteur ignore un usage structurel.** Fixture où la tranche est passée à
   un découpeur de blocs sans assertion de locution. ⚠️ Témoin : retirer
   l'exclusion structurelle → rouge, et le balayage du cas 5 exploserait en bruit.
4. **Le détecteur voit une locution portée par `platir(…)`**, pas seulement par
   `.test(…)` / `.includes(…)` — c'est la forme qu'emploient les familles de ce
   dépôt. ⚠️ Témoin : retirer `platir` du contrat → rouge.
5. **Balayage du corpus, liste close.** Le détecteur est passé sur **tous** les
   `__tests__/*-coherence.test.js` ; l'ensemble des sites rendus est comparé à une
   liste close portée par le fichier. ⚠️ Témoin : introduire une assertion de
   locution sur une tranche à titre dans un fichier balayé → rouge, **en nommant le
   fichier et la ligne**. ⛔ La liste close est **constatée en jouant le
   détecteur**, jamais recopiée d'ici : ce § Tests n'en donne aucune valeur.
6. **La liste close n'est pas vide** — ou, si elle l'est, le cas 5 est sans objet et
   le fichier doit le dire. ⚠️ C'est le garde anti-décor du balayage : une liste
   close vide sur un corpus dont le § Symptôme mesure l'exposition signalerait un
   détecteur qui ne voit rien, pas un dépôt conforme.
7. **`recap-bandeau-gate-coherence.test.js` ne figure plus dans la liste close.**
   C'est l'assertion qui tient la mise en conformité du § Portée item 2. ⚠️ Témoin :
   rétablir un `sectionOuEchec(…)` asserté par locution dans ce fichier → rouge.
8. **La suite entière reste verte**, et en particulier les familles que la mise en
   conformité touche : leur logique d'assertion ne doit pas changer, seule leur
   **fenêtre** se resserre. ⚠️ Un cas qui deviendrait vert **par le resserrement**
   est un cas qui n'assertait rien : le signaler plutôt que le laisser passer.

## Vérification

Dans le worktree du ticket. ⚠️ Les worktrees de ce dépôt vivent **hors** de son
arborescence (`CLAUDE.md` global, § « Environnement de test ») et `node_modules/`
y est gitignoré : `npm install` y est un **préalable réel**. Constater plutôt que
présumer :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

Échec → `npm install` dans CE worktree, puis :

```bash
npm test
```

Suite **entière** verte, sans exception. Isolément pendant le cycle :

```bash
npm test -- assertion-fenetre
npm test -- recap-bandeau-gate
npm test -- commands-shape
npm test -- skill-size-ceiling
```

`skill-size-ceiling` doit rester vert **sans retouche** : aucun fichier touché
n'est sous plafond, et son échec signalerait un débordement de portée.

⚠️ **Le détecteur se re-constate sur le corpus livré**, et son résultat est
**comparé à la liste close du fichier** — pas repris de ce § :

```bash
cd "$HOME/.claude" && npm test -- assertion-fenetre 2>&1 | tail -20
```

⛔ **Deux issues, et une seule est un succès.** Le balayage qui rend une liste
**vide** n'est pas un dépôt conforme : c'est le cas 6 du § Tests qui doit avoir
rougi. Le § Symptôme mesure une exposition non nulle sur un seul fichier ; un
détecteur qui ne voit rien après mise en conformité de ce fichier-là est un
détecteur à vérifier, pas un dépôt propre.

Enfin — et c'est la seule vérification qui relie ce ticket à son symptôme — le
détecteur est **rejoué sur la version du corpus qui portait le défaut réel**,
celle d'avant la correction de SKILL-142. Aucun fichier temporaire : le source
transite par un tube, et le helper est importé depuis le worktree.

```bash
cd "$HOME/.claude" && git show 1fb9e4e:__tests__/recap-bandeau-gate-coherence.test.js \
  | node --input-type=module -e "
import { detecter } from './__tests__/helpers/fenetre-assertion.js';
let s=''; process.stdin.on('data',d=>s+=d).on('end',()=>{
  const sites = detecter(s);
  console.log('sites détectés :', sites.length);
  console.log(sites.map(x => x.ligne + ' : ' + x.extrait).join('\n'));
});"
```

⚠️ **Le nom `detecter` et la forme de ses entrées (`ligne`, `extrait`) sont
prescrits ici parce que cette commande les consomme** — les changer sans changer
cette commande la rendrait non rejouable, ce qui est le défaut que tout ce ticket
vise. Le détecteur doit rendre, sur cette version, **au moins les deux sites que
la gate de SKILL-142 avait trouvés à la main** : celui de `R142.3` et celui du
cas de `R142.4`. C'est la preuve qu'il **aurait attrapé** ce que trois relecteurs
ont dû trouver en rejouant la logique hors dépôt.

> ⚠️ **Amendé par la re-maturation de SKILL-145 du 2026-09-25** — fermeture sur
> place de son escalade E1 (finding 4). La clause ci-dessus est **insatisfaisable**,
> et elle est conservée telle quelle : une spec livrée est un compte rendu daté. Ce
> qu'il faut lire : le seuil est « **au moins deux sites, dont celui de `R142.3`** ».
> ⛔ Le site du cas de `R142.4` en est **retiré** : sa fenêtre est
> `lignes.slice(Math.max(0, i - 2), i + 3)` sur `lireOuVide(SOI).split('\n')` — aucun
> découpeur de section, donc la variante « un voisin quelconque dans la fenêtre » que
> le § Hors-scope de cette même spec écarte nommément. Les deux clauses ne pouvaient
> pas être vraies ensemble. L'élargir aurait porté le balayage de **77** à **119**
> sites, majoritairement des faux positifs — mesuré. Le seuil reste franchi : le rejeu
> rend **14** sites, dont `R142.3` (l. 2511) et la 3ᵉ assertion de `R140.5` (l. 1908),
> tous deux findings de la même gate. ⛔ La question « comment détecter une fenêtre de
> lignes trop large » n'est **pas** tranchée par cet amendement : elle reste ouverte,
> et aucun ticket ne la porte à ce jour.

⛔ Si le rejeu rend **moins** de deux sites, le détecteur est trop étroit et le
ticket n'a pas atteint son but — ce n'est pas un détail de forme : c'est le seul
point où sa portée est confrontée au défaut qui l'a motivé.

## Escalades (D10)

### E1 (finding 4, et déclaration de première passe) — le § Vérification exige un site que le § Hors-scope écarte
→ Traitée sur place (2026-09-25).

**Type** : E1 — il faut changer le *quoi*. Finding **4** du registre de la gate,
remonté indépendamment par les **trois** relecteurs, et déjà déclaré par
l'implémenteur dans son rapport de première passe.

**Ce que la gate a trouvé.** Le § Vérification de cette spec écrit :

> le détecteur doit rendre, sur cette version, **au moins les deux sites que la
> gate de SKILL-142 avait trouvés à la main** : celui de `R142.3` et celui du cas
> de `R142.4`

et qualifie cette confrontation de « seule vérification qui relie ce ticket à son
symptôme ». Or le § Hors-scope de la **même** spec écarte nommément :

> **La variante « un voisin quelconque dans la fenêtre »** […] Le détecteur de ce
> ticket ne la voit pas

Le défaut de `R142.4` **est** cette variante : sa fenêtre est
`lignes.slice(Math.max(0, i - 2), i + 3)` construite sur `lireOuVide(SOI).split('\n')`
— aucun découpeur de section, donc hors du contrat que le § Portée définit.
Rejouable :

```bash
cd "$HOME/.claude" && git show 1fb9e4e:__tests__/recap-bandeau-gate-coherence.test.js \
  | grep -n "lignes.slice(Math.max(0, i - 2), i + 3)"
```

Les deux clauses ne sont donc pas satisfiables ensemble : satisfaire le
§ Vérification suppose d'élargir le détecteur à ce que le § Hors-scope exclut.
Mesure du coût de cet élargissement, faite par l'implémenteur : le balayage
passerait de **77** à **119** sites.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Les deux issues sont des
décisions de *quoi* : élargir le contrat du détecteur, ou amender la clause du
§ Vérification. L'une et l'autre réécrivent la spec en la mettant en œuvre —
c'est un défaut d'**autorité**, pas de capacité. Il a suivi le § Portée, qui est
le contrat opérant, et **corrigé la moitié corrigeable** du finding : un ⛔ en
tête de `__tests__/helpers/fenetre-assertion.js` dit désormais, **avant** le
rejeu, que le site de `R142.4` est hors contrat — sans quoi un opérateur
appliquant la clause à la lettre conclurait que le ticket a raté son but.

**Les issues possibles, non tranchées.**

- **(a)** Amender le § Vérification de cette spec : le seuil devient « au moins
  deux sites, dont celui de `R142.3` », et `R142.4` est nommé comme hors contrat
  avec renvoi au § Hors-scope. Coût : amender une spec livrée après coup — le
  bandeau d'amendement s'applique. C'est l'issue qui rend les deux clauses
  cohérentes **sans** toucher au livrable.
- **(b)** Élargir le détecteur à la variante « fenêtre de lignes autour d'un
  label ». Coût mesuré : **119 sites au lieu de 77**, et le § Hors-scope affirme
  qu'aucun prédicat mécanique connu ne distingue cette fenêtre d'un usage
  légitime — l'élargissement produirait donc une liste close majoritairement
  composée de faux positifs, ce que le § Portée interdit explicitement (« les
  compter produirait un bruit qui ferait relâcher le garde au premier ticket
  gêné »).
- **(c)** Ouvrir un ticket sur cette seconde variante, et retirer sa mention du
  § Vérification. Coût : un ticket de plus ; bénéfice : la question « comment
  détecter une fenêtre de lignes trop large » reste posée au lieu d'être classée.

**Diagnostic de méthode (`rules/maturation.md`) : contrôle 4.** « Relire ses
propres clauses les unes contre les autres. » Le § Vérification et le § Hors-scope
ont été écrits dans la même passe, à vingt lignes d'écart, et disent l'inverse l'un
de l'autre sur le même objet. Aucun des deux n'est faux isolément — c'est
exactement le mode d'échec que le contrôle 4 vise, et il n'a pas été appliqué. La
réponse n'est **pas** `aucun` : la méthode avait le contrôle qu'il fallait, et
aucun ticket `SKILL-NN` sur la méthode n'est dû.

### E1 (déclaration de première passe) — le § Portée annonce deux fichiers et en énumère trois
→ Traitée sur place (2026-09-25).

**Source** : déclaration du rapport de première passe, hors registre. Aucun finding
de la gate ne la porte — elle n'a donc ni numéro ni disposition.

**La contradiction, citée des deux côtés.** Le § Portée s'ouvre par :

> Dépôt : `claude-config` (`$HOME/.claude`). **Deux fichiers, dont un neuf.**

puis son item 1 énumère **trois** fichiers, dont **deux** neufs :
`__tests__/helpers/fenetre-assertion.js` (neuf),
`__tests__/assertion-fenetre-coherence.test.js` (neuf) et
`__tests__/recap-bandeau-gate-coherence.test.js` (mise en conformité). Rejouable :

```bash
cd "$HOME/.claude" && sed -n '/^## Portée/,/^## Hors-scope/p' specs/skill-145.md | grep -n "fichiers, dont\|^\*\*1\.\|^\*\*2\."
```

⚠️ Le compte est d'autant plus mal placé que le même § Portée, quinze lignes plus
bas, s'interdit explicitement d'énumérer (« **ce § n'énumère aucun site** »), après
avoir constaté que SKILL-142 avait écrit « jamais une liste recopiée » puis recopié
la liste. La clause qui fige un nombre a donc été posée dans le paragraphe même qui
met en garde contre elle.

**Le choix tranché par l'implémenteur**, et pourquoi il est le plus conservatif :
il a suivi **l'énumération**, seule opérante et motivée — elle nomme des fichiers
et dit ce que chacun porte, là où le compte ne porte aucune information que
l'énumération ne donne déjà. Suivre le compte aurait exigé de choisir quel fichier
sacrifier, ce que rien dans la spec n'autorise.

**Les issues possibles, non tranchées.**

- **(a)** Amender le § Portée : remplacer « Deux fichiers, dont un neuf » par la
  seule énumération, sans compte. Coût : un amendement de spec livrée.
- **(b)** Remplacer le compte par un **critère** — « les fichiers que l'item 1
  énumère » — plutôt que par un nombre. C'est ce que le candidat de mémoire
  « clause qui fige un nombre au lieu d'un critère » prescrit, et ce que la série
  SKILL-139 → 142 a appliqué au mot de dénombrement de la gate.
- **(c)** Ne rien amender : une spec livrée est un compte rendu daté, et la
  contradiction est désormais tracée ici. Coût : le prochain lecteur du § Portée
  bute sur le même écart.

**Diagnostic de méthode (`rules/maturation.md`) : contrôle 4**, tranché le
2026-09-25 — le même que l'entrée précédente, et pour la même raison : « relire ses
propres clauses les unes contre les autres ». Le compte et l'énumération qu'il
introduit ont été écrits dans la même passe, à trois lignes d'écart. Aucun des deux
n'est faux isolément. ⚠️ Ce cas porte une aggravation propre : le paragraphe qui
fige ce nombre est **celui-là même** qui, quinze lignes plus bas, s'interdit
d'énumérer après avoir constaté la même faute chez SKILL-142 — le contrôle 4 n'a
donc pas été appliqué dans le paragraphe qui le prescrivait. La réponse n'est **pas**
`aucun` : la méthode avait le contrôle qu'il fallait, et aucun ticket `SKILL-NN` sur
la méthode n'est dû.
