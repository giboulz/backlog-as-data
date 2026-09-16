---
id: SKILL-68
title: Deixis pendantes et diagnostic périmé après le déplacement vers steps/
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-08-25
---

# SKILL-68

## Problème

SKILL-54 a sorti quatre corps de section conditionnels de `commands/sdd-run-ticket.md`
vers `steps/`. Le déplacement était contraint **verbatim** (§ Hors-scope de
[skill-54.md](skill-54.md)), et sa gate de revue a remonté deux défauts que
l'implémenteur ne pouvait pas corriger sans franchir une borne posée par cette même
spec. Les deux ont été escaladés en E1 (`escalations` les liste), et ce ticket les
tranche.

**1. Deux deixis sont devenues pendantes.** `steps/review-deep.md`:16 et :23 disent
encore « le bloc `<!-- APPEL:aggregator -->` **ci-dessous**, recopié en entier » et
« `<PROMPT_AGREGATEUR>` → **ce bloc**, recopié en entier ». Or D3 de SKILL-54 laisse
les **cinq** blocs `APPEL:` dans le skill, épinglés par `impl-templates-coherence`.
Un orchestrateur en dosage `deep` lit donc, dans le fichier qu'il vient d'ouvrir, un
ordre de recopier un bloc qui n'y est pas et dont rien à cet endroit ne dit où il est.

La contradiction est **interne à SKILL-54** : le corps part (D3) · le bloc reste (D3)
· rien de déplacé n'est reformulé (Hors-scope) · chaque `steps/*.md` est autonome
(§ Tests). Les trois premières impliquent la négation de la quatrième. L'implémenteur
a fait ce que le Hors-scope lui ordonnait — « arrêter et signaler ».

L'assertion d'autonomie censée couvrir ce risque
(`commands-shape-coherence.test.js`:2992) ne teste que `/sdd-run-ticket\.md/` et
`/(dans|voir|cf\.?|revois|relis)\s+le skill/i` : elle reste **verte** sur une deixis
orpheline. L'invariant n'est donc pas gardé là où il casse, et le prochain
déplacement reproduira le défaut sans que rien ne rougisse.

**2. Sept messages d'échec désignent le mauvais fichier.** D5.a de SKILL-54 a
autorisé à repointer la **cible de lecture** du helper `etape645`
(`__tests__/aggregator-wiring-coherence.test.js`:61) vers `steps/review-deep.md`, en
bornant : « ⛔ les assertions elles-mêmes ne sont pas touchées — ni leur libellé, ni
leur motif, ni leur nombre ». Les sept assertions servies par ce helper (lignes 80,
99, 117, 135, 150, 168, 185) sont donc intactes et vertes — mais leurs messages
d'échec continuent d'interpoler `${SDD_FILE}` (= `commands/sdd-run-ticket.md`).

Le jour où quelqu'un retire de `steps/review-deep.md` une des prescriptions testées,
le test rougit en envoyant le mainteneur ouvrir le skill § 6.4.5 — où il ne trouvera
qu'un pointeur de sept lignes qui n'a jamais porté cette phrase. **La garantie tient ;
son message de rupture est faux.** Le même commit a d'ailleurs traité l'autre helper
repointé à l'inverse (`commands-shape-coherence.test.js`:2176-2181 a bien mis à jour
titre et message) : deux repointages identiques sous deux régimes opposés.

## Décision

### D1 — la borne de D5.a porte sur ce qui est TESTÉ, pas sur le texte de diagnostic

Trancher, pour SKILL-54 comme pour ses successeurs : « ni leur libellé, ni leur motif,
ni leur nombre » borne **l'assertion** — le motif, le nombre, la portée de ce qui est
vérifié. Le **message d'échec** n'en fait pas partie.

Le motif écrit de D5.a est de ne rien relâcher : « l'invariant reste aussi strict, sur
le même texte, à sa nouvelle adresse ». Corriger le message va dans ce sens — il ne
touche à aucun `expect`, et un diagnostic qui nomme le bon fichier est la condition
pour que la garantie soit **utilisable**. Un message qui envoie au mauvais fichier
n'est pas une garantie préservée : c'est une garantie qu'on ne saura pas honorer.

⛔ Cette décision n'ouvre **rien d'autre**. Elle ne relâche aucune assertion (piste 2
de SKILL-54, close par mesure), ne change aucun motif, ne fait lire aucun test sur
l'union de deux fichiers (⛔ explicite de D5.a).

### D2 — une mention d'un bloc `APPEL:` dans un `steps/*.md` est une désignation NOMMÉE

D3 de SKILL-54 garantit qu'aucun `steps/*.md` ne contient de bloc `APPEL:` : ils
restent tous les cinq dans le skill. Il s'ensuit qu'une deixis **relative** qui
désigne un tel bloc depuis un `steps/*.md` est **fausse par construction**, quel que
soit l'ordre du texte.

Les deux phrases de `steps/review-deep.md` passent donc à une désignation nommée. Ce
n'est pas une réécriture de fond — c'est la mise à jour mécanique qu'un déplacement
rend nécessaire, et que le Hors-scope de SKILL-54 avait justement renvoyée à un
arbitrage plutôt que de la laisser à l'implémenteur.

⚠️ **Contrainte de formulation, non négociable** : la formulation retenue ne doit
déclencher **ni** `/sdd-run-ticket\.md/` **ni** `/(dans|voir|cf\.?|revois|relis)\s+le
skill/i` — les deux motifs de l'assertion d'autonomie, qui restent en vigueur. Donc
ni le nom du fichier skill, ni la tournure « dans le skill ».

⚠️ **Piège concret, à ne pas recopier** : « le bloc `<!-- APPEL:aggregator -->`, resté
dans le skill sous le pointeur de cette étape » contient « dans le skill » et
**rougirait**. Retenir une tournure équivalente qui ne le contient pas — par exemple
« le bloc `<!-- APPEL:aggregator -->` **du skill**, laissé sous le pointeur de cette
étape ». L'implémenteur **vérifie** que sa formulation passe les deux motifs en
jouant le test, plutôt que de recopier une phrase de cette spec sans la tester.

### D3 — le garde-fou neuf est ÉTROIT : deixis + `APPEL:`, pas deixis tout court

Le garde-fou est ce qui empêche le prochain déplacement de rouvrir le défaut. Il ne
peut **pas** être « interdire les deixis dans `steps/` » : le dossier en contient déjà
quatre parfaitement légitimes, qui désignent du contenu réellement présent dans leur
propre fichier — `steps/cross-repo.md`:26 (« la section ci-dessous (Étape 5.7) »), :72
(dans un exemple de récap), :90, et `steps/review-deep.md`:60. Un motif large les
ferait rougir toutes : un faux positif de masse, qui se solderait par la
neutralisation du garde-fou.

Le motif juste est **conditionnel** : dans un `steps/*.md`, une phrase qui mentionne
un bloc `APPEL:` ne porte pas de deixis relative (`ci-dessous`, `ci-dessus`, `ce
bloc`). C'est vrai par D3 de SKILL-54, ça n'a aucun faux positif sur l'existant, et
c'est exactement le trou par lequel ce ticket est entré.

## Portée

| Fichier | Geste |
|---|---|
| `steps/review-deep.md` | les **deux** phrases (:16 et :23) passent à une désignation nommée (D2). Rien d'autre dans ce fichier |
| `__tests__/aggregator-wiring-coherence.test.js` | dans les **sept** `it` dont le corps appelle `etape645()`, le message d'échec interpole `REVIEW_DEEP_FILE` au lieu de `SDD_FILE` (D1). La constante existe déjà, ligne 31 |
| `__tests__/commands-shape-coherence.test.js` | **une** assertion neuve dans la famille O1 : le garde-fou conditionnel de D3 |
| `specs/skill-54.md` | les deux escalades E1 reçoivent leur marqueur de clôture — **par l'outil** (`escalations close`), jamais à la main |

⚠️ **Chirurgie sur `aggregator-wiring-coherence.test.js`.** Le fichier sert **aussi**
des assertions qui lisent le skill entier (`readSkill()`, p. ex. lignes 68, 200, 279) :
celles-là nomment `SDD_FILE` **à juste titre** et ne sont pas touchées. Le critère
n'est pas « toutes les occurrences de `SDD_FILE` », c'est « les `it` dont le corps
appelle `etape645()` ». Un `sed` global sur le fichier est une régression.

⚠️ Les **titres** de ces sept `it` disent « la section 6.4.5 » sans nommer de fichier :
ils restent vrais et ne sont pas dans la portée. Ne pas les réécrire par symétrie.

## Hors-scope

- **Déplacer un bloc `APPEL:`** vers `steps/` — D3 de SKILL-54 tient, `APPEL:aggregator`
  reste dans le skill. C'est l'issue que l'escalade proposait et que ce ticket écarte.
- **Relâcher, réécrire ou renuméroter une assertion** — D1 borne strictement au message
  d'échec. Si un `expect`, un motif ou un compte doit bouger pour que ça passe :
  **arrêter et signaler**.
- **Faire lire une assertion sur l'union du skill et de `steps/`** — ⛔ explicite de
  D5.a (faux-négatif « la présence ailleurs masque la disparition », famille I1).
- **Toucher aux quatre deixis légitimes** recensées en D3, ni au reste du contenu
  déplacé par SKILL-54.
- **Élargir le garde-fou de D3** à une interdiction générale des deixis : motivé en D3,
  ce serait un faux positif de masse.
- **Rouvrir le classement des sections conditionnelles** (D3/D5.b de SKILL-54) ou la
  mesure des plafonds (`PLAFOND_SKILL`, `PLAFOND_STEPS`).

## Tests

`__tests__/commands-shape-coherence.test.js`, famille **O1**, une assertion neuve :

- pour chaque `steps/*.md`, aucune phrase mentionnant un marqueur `APPEL:` ne porte de
  deixis relative (`ci-dessous`, `ci-dessus`, `ce bloc`). Tournure **robuste** : le
  scope est la phrase, pas le fichier entier — sinon l'assertion rougit sur les quatre
  deixis légitimes de D3 et devra être neutralisée ;
- **mutation-témoin obligatoire** : restaurer la formulation « le bloc
  `<!-- APPEL:aggregator -->` ci-dessous » dans `steps/review-deep.md` → **rouge**.
  Sans cette vérification, l'assertion peut être verte pour la mauvaise raison (motif
  qui ne matche jamais) — c'est le défaut que SKILL-54 a lui-même livré au premier jet.

`__tests__/commands-shape-coherence.test.js`, assertion d'autonomie existante
(ligne 2992) : reste **verte** sur la nouvelle formulation de `steps/review-deep.md` —
c'est la contrainte de D2, et elle se vérifie en jouant le test, pas en relisant la
phrase.

`__tests__/aggregator-wiring-coherence.test.js` :

- les **sept** assertions servies par `etape645()` restent **inchangées** (motif,
  nombre, portée) et **vertes** ;
- leurs sept messages d'échec nomment `steps/review-deep.md`. Vérifiable en forçant un
  rouge (mutation-témoin sur une des sept prescriptions de `steps/review-deep.md`) et
  en **lisant le message produit** — pas en relisant le source ;
- les assertions du même fichier qui lisent le skill entier continuent de nommer
  `commands/sdd-run-ticket.md`.

## Vérification

- `npm test` intégralement vert. ⚠️ Ce dépôt vit hors de l'arborescence de son projet
  et `node_modules/` y est gitignoré : `npm install` est un préalable explicite, pas
  un no-op (cf. `CLAUDE.md` global).
- Les deux escalades E1 de SKILL-54 sont closes **par l'outil** :
  `escalations close SKILL-54 --by SKILL-68 --date <YYYY-MM-DD> [--which <tag>]` — deux
  escalades sur le même ticket, donc `--which` est nécessaire pour les distinguer.
  ⛔ Aucune édition manuelle du marqueur, aucune date inventée : le CLI n'écrit une
  date que reçue d'un `--date` explicite.
- `escalations` ne liste plus d'escalade ouverte sur SKILL-54.
