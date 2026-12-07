---
id: SKILL-247
title: revues d'écran : principe ou décision, tâche servie, ce qu'un principe fait céder
type: ticket
status: shipped
priority: should
blockedBy: SKILL-243, SKILL-246
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-11-20
---

# SKILL-247

## Problème

Trois constats sur les principes que `/refonte-ecran` et les fondations de
`/axes-site` écrivent.

- **Rien ne borne les règles d'écran et de famille.** Chaque refonte propose des
  principes, un par message ; le critère d'entrée est qu'un relecteur l'ait
  soulevé, le seul frein est le refus de l'utilisateur. La règle du site, elle, a
  son critère (`commands/axes-site.md`, `## Critère de la règle du site`).
- **Aucun ordre entre principes.** Quand deux principes s'opposent sur un écran,
  rien ne dit lequel gagne. Le seul mécanisme est la dérogation écrite après coup,
  que `--relire` lit comme un signal de descente.
- **Un principe n'a pas de raison rattachée au produit.** Il est fondé sur « qui
  l'a soulevé, quelle mesure ».

Non mesuré lors de l'arbitrage : le nombre de principes que portent les règles
déjà écrites d'un projet réel. À constater à la maturation, par le verbe
`inventaire` de `tools/axes-site/regles.mjs` sur un projet qui a des règles.

Arbitré avec l'utilisateur le 2026-11-19 (revue des deux skills, points 1 et 6) :

1. Le test « principe ou décision » à la phase 2. Un principe tranche des cas que
   la refonte n'a pas vus ; une décision règle un cas de cet écran. Ce qui ne passe
   pas le test devient une décision, sans numéro. La règle de l'écran porte déjà
   les deux (« les principes numérotés », « les décisions en vigueur »).
2. Chaque principe nomme la tâche de la fiche d'objectif (SKILL-243) qu'il sert,
   ou dit qu'il n'en sert aucune et pourquoi (cohérence, accessibilité, marque).
3. Une ligne « l'emporte sur » pour les principes de niveau site et famille
   seulement : la qualité qu'on accepte de sacrifier (« X, même au détriment de
   Y »). Au niveau écran, la décision suffit.

Les règles déjà écrites ne sont pas réécrites.

À trancher à la maturation : où s'écrivent ces lignes dans le format de définition
que lit `tools/axes-site/regles.mjs`, sans casser sa lecture — à constater dans le
script et ses tests.

Écartés au même arbitrage, à ne pas rouvrir ici : un plafond chiffré du nombre de
principes ; un signal de volume dans `inventaire` ; « l'emporte sur » au niveau
écran.

Sources de l'arbitrage : NN/g, « Design principles » ; Clearleft, « Principles and
priorities » ; principles.design, « Why most design principles fail ».

## Décision

**Constat de volume (fait à la maturation, le 2026-11-20).** Sur whereismycard, les
règles déjà écrites portent **99 principes en 16 règles** (dont 26 dans
`localisation.md`, 18 dans `site.md`, 12 dans `navigation.md`). Moyen, rejouable :
`node "$HOME/.claude/tools/axes-site/regles.mjs" inventaire --root . --regles .claude/rules --specs specs`
depuis la racine de whereismycard (sur le poste de l'utilisateur : `D:/whereismycard`),
puis la somme des `principes` de chaque entrée de `fichiers`. Le constat ne change aucune décision : le plafond chiffré et le signal de
volume sont écartés par l'arbitrage ; il motive le test du point 1.

**D1 — Le test « principe ou décision », en phase 2 de `/refonte-ecran`.** Chaque
proposition de la phase 2 dit ce qu'elle est, avec la réponse au test : « tranche-t-elle
des cas que cette refonte n'a pas vus ? ». Oui → **principe** (numéro au moment de
l'écrire, niveau proposé, comme aujourd'hui). Non — elle règle un cas de cet écran →
**décision** : pas de numéro, pas de niveau proposé (une décision vaut pour l'écran),
et elle rejoint les décisions actées. L'utilisateur tranche la nature dans le même
arrêt que le reste. L'arrêt reste « principe par principe, un par message » (la
phrase est gardée telle quelle : SKILL-246 s'y ancre) ; une phrase neuve dit qu'une
décision proposée passe dans le même arrêt, un élément par message. Suite d'une décision issue de la phase 2 : elle entre dans
`regles-et-choix.md` à la 3.5 avec les décisions actées en phase 3, puis dans « les
décisions en vigueur » de la règle de l'écran et dans le registre en phase 5. Avec
`--audit`, la phase 5 réduite écrit aussi ces décisions (la règle de l'écran porte
alors ses principes **et** ses décisions issues du test).

Le test ne s'applique **pas** aux fondations de `/axes-site` : un axe y est par
définition une proposition de principe du site (§ Fondations — phase 2), et ce qui ne
vaut pas pour le site descend en famille, pas en décision.

**D2 — La tâche servie, pour tout principe neuf, aux deux skills.** Chaque principe
proposé — `/refonte-ecran` phase 2 (tout niveau), fondations de `/axes-site` phase 2
(axes) et phase 3 (principes de famille) — nomme la tâche de la fiche d'objectif qu'il
sert (`steps/revue-commun.md`, § La fiche d'objectif et l'usage : tâche principale ou
secondaire de l'écran ; tâche clé du site pour les fondations), ou dit qu'il n'en sert
aucune et pourquoi (exemples : cohérence, accessibilité, marque). Elle s'écrit dans la
définition (D4).

**Limite assumée** : un principe de refonte proposé au niveau famille ou site nomme
une tâche de la fiche de **l'écran** — la seule fiche qu'une refonte connaisse ; la
fiche du site vit chez `/axes-site`. Un candidat site porte donc une justification
locale ; c'est `/axes-site --relire`, qui voit plusieurs pages, qui juge s'il monte.

**D3 — « L'emporte sur », aux niveaux site et famille seulement.** Un principe de
niveau site ou famille — axe des fondations, principe de famille, principe d'une
refonte proposé au niveau famille ou **site** (donc le candidat site compris : c'est
lui que `/axes-site --relire` fera monter) — nomme la qualité qu'il accepte de
sacrifier, proposé sous la forme « X, même au détriment de Y ». Un principe de niveau
écran ne la porte pas : la décision suffit (arbitrage, point 3). Quand l'agent ne sait
pas nommer Y, il le dit en proposant ; l'utilisateur tranche, et la ligne s'écrit
alors « L’emporte sur : aucune qualité nommée » — la ligne est toujours là, pour qu'un
principe de site sans tension se voie. Le niveau se valide dans le même arrêt et peut
changer : quand l'utilisateur fait passer un principe d'écran au niveau famille ou
site, l'agent propose son « L’emporte sur » avant de l'écrire, dans le même arrêt.

**D4 — Où s'écrivent ces lignes : dans le corps de la définition.** Constat dans le
script (`tools/axes-site/regles.mjs`, `lireRegle`) : une définition n'est reconnue
que sur **sa ligne d'ouverture** (`RE_DEFINITION`, élément de liste qui commence par
`**P<n> — ` ; `RE_DEFINITION_TITRE`, titre `##` à `####` qui commence par `P<n> — `) ;
toute autre ligne n'est lue que pour ses pierres tombales, renvois et citations
(`P<n>`). Deux lignes neuves dans le corps de la définition ne changent donc ni les
principes lus, ni les doublons, ni `prochain` : le script ne change pas. Forme, sur le
modèle des sous-éléments « Interdit : » des règles existantes (whereismycard,
`analyse-deck.md`) :

- définition en élément de liste : deux sous-éléments, `- Tâche servie : <tâche>` (ou
  `aucune — <raison>`) et, au niveau site ou famille, `- L’emporte sur : <Y>` ;
- définition en titre : les deux mêmes lignes, en paragraphes du corps de la section.

Contraintes, écrites avec le format : ces lignes ne commencent jamais par `**P<n> — `
ni par un titre `P<n> — ` (elles deviendraient des définitions) ; un `P<n>` qu'elles
contiennent est une citation (information de l'inventaire, jamais une anomalie).

**Étendue d'une définition en liste.** « Les formats » ne définit aujourd'hui
l'étendue que d'une définition en titre (le titre et son corps). Une définition en
élément de liste porte désormais des sous-éléments : son étendue, pour les mouvements
(monter, descendre, fusionner, retirer, scinder), est **l'élément et tous ses
sous-éléments** (les lignes indentées qui le suivent, jusqu'à l'élément suivant de
même niveau ou une ligne non indentée) ; un enrichissement s'écrit après le dernier de
ces sous-éléments. Sans cette phrase, un mouvement déplacerait la ligne `**P<n> — `
et laisserait « Tâche servie » sous le principe voisin. La règle vaut aussi pour les
sous-éléments « Interdit : » qui existent déjà.

**D5 — Le domicile du format.** Ces lignes appartiennent au format de définition,
dont le domicile est `commands/axes-site.md`, § Les mouvements, « Les formats » ;
`/refonte-ecran` y renvoie déjà (§ Phase 5). Elles y sont écrites une fois et citées.
Les règles déjà écrites ne sont pas réécrites : un principe existant n'a pas ces
lignes, et rien ne les lui ajoute.

## Portée

L'état de départ est celui que livrent SKILL-245 et SKILL-246 (`blockedBy`), dont la
décision d'ampleur en fin de phase 2.

1. **`commands/axes-site.md`, § Les mouvements, « Les formats »** — une puce neuve,
   après celle des définitions : les lignes du corps d'un principe neuf (D4 : leurs
   deux formes, la restriction de « L’emporte sur » aux niveaux site et famille, les
   deux contraintes) et la phrase « Les règles déjà écrites ne sont pas réécrites »
   qui s'y applique ; et, dans la puce des définitions, l'étendue d'une définition en
   liste pour les mouvements et l'enrichissement (D4, « Étendue »).
2. **`commands/axes-site.md`, § Fondations — phase 2** — chaque axe proposé porte
   aussi la tâche clé qu'il sert (D2) et ce qu'il fait céder (D3), à côté de ses trois
   choses de § Fondations — un axe doit mordre (qui restent trois : ce paragraphe
   n'en ajoute pas une quatrième condition d'admission).
3. **`commands/axes-site.md`, § Fondations — phase 3** — les principes propres d'une
   famille portent la tâche servie et « L’emporte sur ».
4. **`commands/axes-site.md`, § Fondations — phase 5** — la règle du site et les
   règles de famille s'écrivent au format de définition **avec ses lignes** (renvoi à
   « Les formats »).
5. **`commands/refonte-ecran.md`, § Phase 2** — le test « principe ou décision »
   (D1), puis, pour un principe, la tâche servie (D2) et, au niveau site ou famille,
   « l’emporte sur » (D3), dans la liste de ce que porte chaque proposition (énoncé,
   ce qui le fonde, ce qu'il interdit). La décision d'ampleur (SKILL-246) vient après
   le dernier **élément** tranché, principe ou décision.
6. **`commands/refonte-ecran.md`, § Phase 3.5** — les décisions acceptées en phase 2
   entrent dans `regles-et-choix.md` avec celles de la phase 3.
7. **`commands/refonte-ecran.md`, § Phase 5** — les principes s'écrivent au format de
   définition avec ses lignes ; les décisions issues du test de la phase 2 vont dans
   « les décisions en vigueur ».
8. **`commands/refonte-ecran.md`, § Récap de fin, cas `--audit`** — « les règles
   touchées ne portent que ces principes » devient : ces principes et les décisions
   issues du test, le registre les principes et décisions acceptés et refusés.
9. **`steps/refonte-ecran-gabarits.md`, gabarit 4 (registre)** — le gabarit est
   organisé par groupe de la synthèse et n'a de place que pour « Principe : P<n> si un
   principe en découle » : les décisions issues du test de la phase 2 n'y ont pas de
   forme, et en `--audit` il n'y a pas de synthèse de phase 4. Une section neuve,
   « Décisions de la phase 2 », avant « À protéger » : une ligne par décision, ✅
   actée ou ❌ refusée avec sa raison. Le reste du gabarit est inchangé.
10. **Plafond de `steps/`** — le point 9 ajoute du texte au dossier `steps/`, borné par
    `__tests__/skill-size-ceiling-coherence.test.js` : rehausse datée, mesurée après
    rédaction définitive sur l'état rebasé (SKILL-245 et SKILL-246 l'auront déjà
    bougé), sur le modèle des rehaussements précédents.

## Hors-scope

- Réécrire les règles existantes pour leur ajouter ces lignes : exclu par
  l'arbitrage.
- Les lignes d'un principe que crée `/axes-site --relire` par scission : la part
  neuve reprend du texte existant, elle n'est pas proposée contre une fiche. Ce ticket
  ne change des mouvements que l'étendue d'une définition en liste (D4).
- Un contrôle mécanique des lignes par `regles.mjs` (`verifier` qui exigerait
  « Tâche servie ») : il rougirait sur les 99 principes déjà écrits ; écarté avec le
  signal de volume.
- Le plafond chiffré du nombre de principes, le signal de volume dans `inventaire`,
  « l’emporte sur » au niveau écran : écartés à l'arbitrage.

## Tests

Fichiers existants, complétés : `__tests__/refonte-ecran-coherence.test.js`,
`__tests__/axes-site-coherence.test.js`, `__tests__/axes-site-regles-coherence.test.js`,
`__tests__/skill-size-ceiling-coherence.test.js`. Les chaînes attendues s'écrivent
avec l'apostrophe typographique ’ des fichiers relus.

1. `axes-site.md`, « Les formats » : contient `Tâche servie :` et `L’emporte sur :`,
   nomme les niveaux site et famille pour la seconde, l'interdiction de commencer par
   `**P<n> — `, et l'étendue d'une définition en liste (« et tous ses
   sous-éléments »). Mutation : retirer la puce → rouge.
2. `axes-site.md`, § Fondations — phase 2 et phase 3 : chacune contient « tâche » et
   « L’emporte sur » ; § Fondations — un axe doit mordre garde ses trois choses
   (cas existant, vert).
3. `axes-site.md`, § Fondations — phase 5 : renvoie à « Les formats » pour les lignes.
4. `refonte-ecran.md`, § Phase 2 : contient « principe ou décision », « cas que cette
   refonte n’a pas vus », « Tâche servie » et « L’emporte sur », dit que la décision
   n'a pas de numéro, et garde « principe par principe, un par message ». Le cas 45
   existant (niveau proposé) reste vert.
5. `refonte-ecran.md`, § Phase 2 : la restriction de « L’emporte sur » s'ancre sur une
   phrase dédiée, qui contient à la fois « L’emporte sur » et « site ou famille » (même
   phrase, découpée sur le point). Mutation : retirer « site ou famille » de cette
   phrase → rouge, même si « site ou famille » subsiste ailleurs dans la section.
6. `refonte-ecran.md`, § Phase 2 : nomme le changement de niveau (« L’emporte sur »
   proposé quand l'utilisateur monte un principe).
7. `refonte-ecran.md`, § Phase 3.5 : nomme les décisions de la phase 2.
8. `refonte-ecran.md`, § Phase 5 : nomme « décisions en vigueur » et les décisions
   issues du test.
9. `refonte-ecran.md`, § Récap de fin : le cas `--audit` nomme les décisions. Le cas
   50 existant reste vert.
10. Gabarit 4 : porte la section « Décisions de la phase 2 », avant « À protéger ».
11. Plafond de `steps/` rehaussé à la mesure, commentaire daté citant
    `specs/skill-247.md`.
12. `axes-site-regles-coherence`, `lireRegle` — **garde de non-régression**, verte dès
    l'écriture (le script ne change pas, D4) : une règle de deux principes, l'un en
    élément de liste avec ses deux sous-éléments (dont un « L’emporte sur » qui cite
    `P2`), l'autre en titre `###` avec ses deux lignes de corps, rend exactement les
    deux principes (numéros et titres ; les lignes, décalées par l'insertion, ne se
    comparent pas) que rend la même règle sans ces lignes, et une citation de `P2`.
    `calculerAnomalies` reçoit une entrée construite par le test,
    `[{ fichier: 'r.md', principes, paths: [] }]` (la forme qu'elle attend : `lireRegle`
    ne rend ni `fichier` ni `couverts`), et rend `[]`. Mutation-témoin (au codage) :
    écrire un sous-élément qui commence par `**P3 — ` → un troisième principe
    apparaît, le cas rougit.

Les tests 1 à 11 rougissent avant l'implémentation ; le 12 est vert d'emblée, par
construction.

## Vérification

Depuis la racine de `claude-config` (le worktree du ticket, `npm install` fait) :

```bash
npx vitest run refonte-ecran axes-site skill-size-ceiling
npm test
```

Attendu : les fichiers que le filtre retient et la suite complète verts.

## Challenge

Dosage cas 2, deux challengers vierges (archi, sceptique), 2026-11-20. Numérotation
unique du lot (voir aussi `specs/skill-245.md` et `specs/skill-246.md`).

- **22** sous-éléments d'une définition en liste sans étendue pour les mouvements →
  **révisé** : étendue écrite (D4, Portée 1). Préco non contestée.
- **23** gabarit 4 sans place pour les décisions de phase 2 ; Portée 9 fondée sur un
  grep borné à l'hypothèse → **révisé** : section neuve du gabarit 4, plafond
  rehaussé (Portée 9, 10). Préco non contestée.
- **24** niveau changé par l'utilisateur, « L’emporte sur » jamais proposé →
  **révisé** : D3. Préco non contestée.
- **25** principe de famille ou site justifié par la tâche d'un seul écran →
  **défendu** : limite écrite (D2), `--relire` juge. Préco non contestée.
- **26** mutation du test 5 qui n'isole pas la restriction → **révisé** : ancrage sur
  une phrase. Préco non contestée.
- **27** apostrophe ASCII dans les chaînes attendues → **révisé**. Préco non contestée.
- **28** chemin de whereismycard absent, modèle de format introuvable → **révisé** :
  `D:/whereismycard` cité (le dossier existe, `.claude/rules/analyse-deck.md` y est).
  Préco non contestée.
- **29** entrée de `calculerAnomalies` non construite → **révisé** : Test 12. Préco
  non contestée.
- **30** arrêt « principe par principe » face aux décisions → **révisé** : phrase
  gardée, phrase neuve (D1). Préco non contestée.
