---
id: SKILL-223
title: /refonte-ecran : captures du côté connecté depuis le navigateur de l'utilisateur (Claude in Chrome), en régime normal
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-11-02
---

# SKILL-223

## Problème

`/refonte-ecran` ne connaît qu'un accès au côté connecté : un fichier d'état de
session Playwright (`etatSession`, produit par l'utilisateur via
`npx playwright codegen --save-storage`). Sur whereismycard il n'existe ni
préproduction ni serveur local admis : le seul environnement est la production,
et l'utilisateur préfère que les captures connectées soient prises dans **son**
navigateur (Brave, via Claude in Chrome, sa session, lecture seule) — geste déjà
joué hors skill par `/axes-site` le 2026-10-30 (`/magic` capturé dans un cadre
iframe à la taille voulue : Brave ne descend pas sous 500 px de fenêtre ; ultra
réduits à l'échelle, premier écran seulement), puis par `/refonte-ecran
navigation` le 2026-11-01. Aujourd'hui c'est un écart au skill, à négocier à
chaque passe.

Piste : un troisième mode d'accès (« navigateur de l'utilisateur ») dans la
question d'entrée, avec ses limites écrites (tailles atteignables, échelle,
pas de `mesures.json` par `captures.mjs`, mesures faites dans la page), et une
configuration de captures **par page** (une passe peut mêler pages publiques et
connectées).

Lien : le ticket « /refonte-ecran sur un composant transversal », à ouvrir après
la refonte de la navigation de whereismycard (2026-11-01).

## Décision

> ⚠️ **Supersédé par SKILL-242** (sur le seul domicile de la puce d’accès) : elle n’est plus dans la question d’entrée de `/refonte-ecran` mais à `steps/revue-commun.md`, § L’accès au site, que la question d’entrée cite ; les trois accès ne changent pas.

**D1 — Un troisième accès : « navigateur de l’utilisateur », pour la passe.** La puce
d’accès de la question d’entrée de `/refonte-ecran` passe de deux accès à trois :
**public** (défaut), **état de session** (SKILL-210, inchangé), **navigateur de
l’utilisateur**. Une passe garde **une page** (« Un écran par invocation ») et **un
accès**. La configuration par page qu’envisageait § Problème (une passe qui mêle pages
publiques et connectées) n’est **pas** retenue ici : elle n’a de sens que pour un
composant présent sur plusieurs pages, et elle appartient au ticket « composant
transversal » — tranché par l’utilisateur au challenge (§ Challenge, 1).

**D2 — Ce que fait l’orchestrateur dans le navigateur de l’utilisateur.** Il passe par
Claude in Chrome (outils `mcp__claude-in-chrome__*`), sur la session déjà ouverte de
l’utilisateur, en **lecture seule** :

- il ouvre **son propre onglet** (`tabs_create_mcp`), le referme à la fin de la phase
  0, et **ne redimensionne jamais la fenêtre** (motif de SKILL-208 D2 : une fenêtre
  redimensionnée gêne ce que l’utilisateur ou une autre passe y fait) ;
- la **page hôte** est la page de l’adresse elle-même : l’orchestrateur l’ouvre, puis
  remplace son document par un **cadre** (`iframe`) vers la même adresse — même
  origine, la session s’y applique. Le cadre prend la taille de l’écran de référence,
  ajusté jusqu’à ce que la **largeur intérieure** de sa fenêtre (`innerWidth`) égale
  la largeur de l’écran : sans cet ajustement, la barre de défilement du cadre ôte
  environ 15 px et fait jouer les points de rupture du palier inférieur. Un écran plus
  grand que la zone visible de l’onglet est réduit à l’échelle (`transform: scale`) ;
- le JavaScript qu’il exécute dans la page (`javascript_tool`) **se borne** à poser,
  dimensionner, réduire et faire défiler le cadre, et à mesurer. Jamais de `.click()`,
  de `fetch`, d’envoi de formulaire ni d’écriture de stockage par JavaScript ;
- un **état** de la page ne s’ouvre que par un clic de l’outil `computer` sur un
  élément qui n’écrit rien (ouvrir un panneau, déplier, défiler). Un état dont un clic
  enverrait, enregistrerait ou supprimerait quelque chose est **refusé à la question
  d’entrée**. Il n’accepte aucune bannière ni aucune boîte de dialogue ; une bannière
  qui couvre le cadre est signalée dans l’index des captures ;
- une capture s’enregistre par l’action `zoom` de `mcp__claude-in-chrome__computer`,
  **sur la région du cadre** (jamais `screenshot`, qui prend tout l’onglet et la page
  hôte autour), avec `save_to_disk: true`, qui rend le chemin du fichier enregistré ;
  l’orchestrateur la copie sous `<DOSSIER_REVUE>/captures/`. Moyen de constater le
  paramètre : `ToolSearch "select:mcp__claude-in-chrome__computer"`, propriété
  `save_to_disk`. Le fichier est un PNG : constaté dans la trace du geste du
  2026-10-30 (`/axes-site` sur whereismycard,
  `design-preview/revues/site-2026-10-30/captures/magic/*.png` de ce dépôt-là).

**D3 — Ses limites, écrites, et ce qu’elles changent aux livrables.**

- **Captures** : par écran et par état, le premier et le deuxième écran (défilement
  d’une hauteur d’écran), **jamais pleine page**. Noms : ceux du script
  (`<n>-<écran>-<état>`, `tools/refonte-ecran/captures.mjs`, `planCaptures`) suivis de
  `-e1` / `-e2`, en `.png`. Une taille réduite à l’échelle ne donne que son premier
  écran, suffixé `-reduit` (lisible pour la mise en page, pas pour le texte).
- **Mesures** : `captures.mjs` ne tourne pas, donc il n’écrit pas son `mesures.json`.
  L’orchestrateur mesure **dans le cadre** (position du premier élément utile :
  `getBoundingClientRect().top` plus le défilement ; hauteur totale : le plus grand
  `scrollHeight` du document et du corps du cadre) et écrit
  `<DOSSIER_REVUE>/captures/mesures.json` **de même forme** que celui du script (par
  écran : `ecran`, `largeur`, `hauteur`, `premierElementUtile`, `hauteurTotale` — clés
  constatées dans `tools/refonte-ecran/captures.mjs`, fonction `mesurer` et
  `mesures.push`). « Mesurer plutôt qu’estimer » reste vrai : la mesure change
  d’instrument, pas d’exigence.
- **Index des captures** (`<INDEX_CAPTURES>` du gabarit 1, « ce qu’on voit ») : il
  porte les artefacts du mode — capture d’un cadre (pointeur de souris possible),
  premier et deuxième écran seulement (ce qui est plus bas n’est pas capturé et ne se
  note pas absent), `-reduit`, bannière qui couvre le cadre. Pas `<FACTICE>`, déclaré
  « ce qui est inventé dans la maquette ».
- **Relecteurs** : sans session, comme sous SKILL-210 D5 ; `<NOTE_ACCES>` porte sa
  phrase en phase 1 pour toute page derrière connexion, état de session **ou**
  navigateur de l’utilisateur.
- **Sélecteur** : comme pour l’état de session, le premier élément utile est propre à
  la page connectée (absent de la page de connexion) — c’est par son absence qu’une
  session expirée se voit.
- **Session expirée, cadre refusé** : premier élément utile absent du cadre →
  l’orchestrateur regarde la capture, et si c’est la page de connexion, il s’arrête et
  le dit (arrêt d’anomalie, comme SKILL-210 D6). Un cadre qui refuse de charger (le
  site interdit son affichage en cadre) est le même arrêt : le mode n’est pas
  praticable sur ce site, l’utilisateur choisit un autre accès.
- **Outils absents** : Claude in Chrome indisponible (outils absents, aucun navigateur
  connecté) → arrêt d’anomalie à la phase 0, dit à l’utilisateur, **sans repli** ni
  sur le navigateur intégré, ni sur une connexion.

**D4 — Reprise d’une revue précédente : visible, et l’environnement nommé.** SKILL-210
D3 (« l’accès n’est jamais repris ; l’accès proposé est toujours public ») visait un
**jeton écrit sur disque**, réutilisable par un script. Le navigateur de l’utilisateur
n’écrit aucun jeton : la session reste dans son navigateur, l’orchestrateur y est en
lecture seule. L’accès « navigateur de l’utilisateur » **se reprend** donc du
`parametres.md` le plus récent, mais la question d’entrée l’affiche **avec sa source
et son environnement** (« repris de la revue du <date> : navigateur de l’utilisateur,
production ») : la réponse de l’utilisateur, toujours attendue, vaut le choix explicite
que SKILL-210 exige pour la production. `parametres.md` écrit l’accès retenu et son
environnement, quel que soit l’accès autre que public. L’accès « état de session »,
lui, n’est jamais repris ni proposé (SKILL-210 D3 inchangé pour lui). Tranché par
l’utilisateur au challenge (§ Challenge, 2).

**D5 — La maquette ne change pas d’instrument.** La phase 3 (mesures sur la maquette)
et les captures `file://` de la phase 4 restent en Playwright en Node, jamais dans le
navigateur de l’utilisateur. La seule exception à la phrase de la phase 3 est la
capture, en phase 0, de la page quand son accès est « navigateur de l’utilisateur ».

**D6 — Supersession, partielle, de deux décisions livrées.** SKILL-208 D2 (« les
mesures et captures de l’orchestrateur ne passent jamais par le navigateur de
l’utilisateur ») et, dans SKILL-210, D3 (accès jamais repris) et le dernier paragraphe
de § Décision (« le repli par Claude in Chrome reste interdit pour ce que
l’orchestrateur capture ») sont supersédés **pour `/refonte-ecran`, phase 0, accès
« navigateur de l’utilisateur »** seulement. Ils restent vrais pour `/axes-site`, pour
la maquette, et pour l’état de session. Bandeau d’une ligne dans la section
`## Décision` de chacune des deux specs (convention de `commands/mature.md`,
§ Étape 5).

## Portée

Constat des sites, à relire au codage (lignes du 2026-11-01) :
`grep -n "navigateur de l\|etatSession\|NOTE_ACCES\|jamais repris\|Deux champs\|Contrairement à l\|mesures.json\|JPEG" commands/refonte-ecran.md steps/refonte-ecran-gabarits.md`.
Toute locution ci-dessous s’écrit avec l’apostrophe typographique du skill (’).

1. **`commands/refonte-ecran.md`, en-tête (substitutions)** : la définition de
   `<NOTE_ACCES>` (« … sur un accès par état de session en phase 1 ») devient « … sur
   une page derrière connexion (état de session ou navigateur de l’utilisateur) en
   phase 1 ».
2. **`commands/refonte-ecran.md`, § Question d’entrée** :
   - la puce d’**accès** nomme trois accès : **public** (défaut, aucun `etatSession`),
     **état de session** (texte actuel, inchangé), **navigateur de l’utilisateur** ;
     ce dernier dit : Claude in Chrome, la session de l’utilisateur, lecture seule ;
     les états dont un clic écrit sont refusés ; le sélecteur du premier élément utile
     propre à la page connectée exigé comme pour l’état de session ; ses limites
     renvoyées à § Phase 0 ;
   - la règle de reprise devient : « L’accès « état de session » n’est jamais repris
     d’une revue précédente. L’accès « navigateur de l’utilisateur » est repris du
     `parametres.md` le plus récent, et la question d’entrée l’affiche avec sa source
     et son environnement ; sinon l’accès proposé est « public ». » ;
   - « Deux champs font exception » et la phrase de la règle de marque
     (« Contrairement à l’accès, elle peut être reprise ») sont réécrits pour ne plus
     dire que l’accès entier n’est jamais repris ;
   - la phrase qui écrit le choix de production dans `parametres.md` s’étend : l’accès
     retenu et son environnement s’y écrivent pour tout accès autre que public. Les
     locutions `jamais repris` et `choisit explicitement` (SKILL-210 T15) restent.
3. **`commands/refonte-ecran.md`, § Phase 0 — État des lieux** : un paragraphe
   **« Un accès par le navigateur de l’utilisateur. »**, après celui de l’état de
   session, qui porte D2 et D3 : `config.json` et le script ne servent pas ; son propre
   onglet, refermé ; jamais la fenêtre redimensionnée ; page hôte = la page de
   l’adresse, cadre de même origine ; `innerWidth` égale à la largeur de l’écran ;
   réduction à l’échelle et `-reduit` ; JavaScript borné (ni `.click()`, ni `fetch`, ni
   formulaire) ; états ouverts par un clic de l’outil `computer` ; `zoom` sur la région
   du cadre avec `save_to_disk`, puis copie sous `captures/` ; noms `-e1` / `-e2` en
   `.png` ; `mesures.json` de même forme que celui du script, mesuré dans le cadre ;
   page de connexion ou cadre refusé → arrêt d’anomalie ; Claude in Chrome
   indisponible → arrêt d’anomalie sans repli.
4. **`commands/refonte-ecran.md`, § Phase 1** : `<NOTE_ACCES>` vaut sa phrase sur un
   accès par état de session **ou** par le navigateur de l’utilisateur ;
   `<INDEX_CAPTURES>` porte, pour ce second accès, les artefacts de D3 (cadre, deux
   écrans seulement, `-reduit`, bannière).
5. **`commands/refonte-ecran.md`, § Phase 3 — Maquette** : après « jamais par le
   navigateur de l’utilisateur … en parallèle », la phrase : « La seule exception est
   la capture de la page en phase 0, quand son accès est le navigateur de
   l’utilisateur (§ Phase 0) ; la maquette, jamais. » La locution `jamais par le
   navigateur de l’utilisateur` reste (test 52).
6. **`commands/refonte-ecran.md`, § Trace dans le dépôt** : « les captures communes en
   JPEG » devient « … en JPEG (en PNG pour une page capturée dans le navigateur de
   l’utilisateur) ».
7. **`commands/refonte-ecran.md`, § Récap de fin** : le récap nomme l’accès de la
   passe ; pour l’accès navigateur, il dit qu’aucun fichier d’état n’a été écrit, donc
   rien à supprimer. Le paragraphe de l’état de session est inchangé.
8. **`commands/refonte-ecran.md`, § Règles strictes** : une puce — « Dans le
   navigateur de l’utilisateur : lecture seule, son propre onglet, jamais la fenêtre
   redimensionnée. »
9. **`steps/refonte-ecran-gabarits.md`, déclaration de `<NOTE_ACCES>`** (tête du
   fichier) : « sauf sur un accès par état de session en phase 1 » devient « sauf en
   phase 1 sur une page derrière connexion » ; le reste de la déclaration (la phrase
   complète, « Les relecteurs n’ont pas de session », la maquette `file://`) est
   inchangé. ⛔ **Sans croissance du dossier `steps/`** : `PLAFOND_STEPS`
   (`__tests__/skill-size-ceiling-coherence.test.js`) est atteint exactement ; la
   reformulation prescrite est plus courte que l’ancienne. Aucune autre retouche des
   gabarits : `<INDEX_CAPTURES>` (« le tableau fichier → ce qu’on voit ») porte déjà
   ce que D3 y met. Si une retouche fait croître `steps/`, c’est une escalade, pas un
   rehaussement.
10. **Bandeaux de supersession** (D6), une ligne chacun, en tête de la section
    `## Décision` :
    - `specs/skill-208.md` : « > D2 supersédée en partie par SKILL-223 : pour
      `/refonte-ecran`, phase 0, une page en accès « navigateur de l’utilisateur » se
      capture dans ce navigateur. » ;
    - `specs/skill-210.md` : « > D3 et le dernier paragraphe (repli par Claude in
      Chrome interdit) supersédés en partie par SKILL-223 : accès « navigateur de
      l’utilisateur » pour `/refonte-ecran`, repris d’une revue précédente. »
11. **`__tests__/refonte-ecran-coherence.test.js`** : un
    `describe('SKILL-223 — accès par le navigateur de l’utilisateur')` en fin de
    fichier, cas de § Tests.

## Hors-scope

- **`tools/refonte-ecran/captures.mjs`** : aucun changement ; le mode navigateur ne
  passe pas par lui.
- **Plusieurs pages dans une passe** (accès par page, une configuration par page,
  trace et phase 4 par page) : au ticket « composant transversal » (§ Problème), son
  seul usage réel — D1, § Challenge 1.
- **`/axes-site`** (`commands/axes-site.md`, l. 546, et son test 54 de
  `__tests__/axes-site-coherence.test.js`) : il garde l’interdiction du navigateur de
  l’utilisateur, alors qu’il a joué le même écart le 2026-10-30. Coût assumé : cet
  écart s’y renégocie à la prochaine passe. Un ticket à ouvrir par l’utilisateur, qui
  reprendra D2 et D3 d’ici — `/axes-site` voit plusieurs pages et a sa propre question
  d’entrée (§ Challenge, 3).
- **Un script de captures pour Claude in Chrome** : les outils `mcp__…` ne sont
  appelables que par l’agent, pas par un script `node` ; le geste reste décrit en
  prose.

## Tests

Fichier : `__tests__/refonte-ecran-coherence.test.js` (sujet : le skill de refonte et
ses gabarits), nouveau `describe('SKILL-223 — accès par le navigateur de
l’utilisateur')`. Prose gardée par locutions sur texte aplati (`platir`), chaque test
documentant la mutation qui le fait rougir. ⚠️ Chaque locution ci-dessous est **absente
de sa section aujourd’hui** — à reconstater au codage par un grep de la section avant
d’écrire la prose ; une locution déjà présente ne garde rien.

- **N1** — en-tête du skill : la définition de `<NOTE_ACCES>` contient
  `état de session ou navigateur de l’utilisateur`. Mutation : la remettre à « un
  accès par état de session » → rouge.
- **N2** — § Question d’entrée : `navigateur de l’utilisateur`, `Claude in Chrome`,
  `lecture seule`, `clic écrit` (états refusés). Mutation (une par locution) : la
  retirer → rouge.
- **N3** — § Question d’entrée, reprise (D4) : `« état de session » n’est jamais
  repris` **et** `affiche avec sa source et son environnement`. Mutation : remettre
  « l’accès proposé est toujours “public” » sans ces deux phrases → rouge.
- **N4** — § Question d’entrée : la phrase de la règle de marque ne contient plus
  `Contrairement à l’accès`. Mutation : la remettre → rouge.
- **N5** — § Phase 0, paragraphe navigateur : `son propre onglet`,
  `jamais la fenêtre`, `innerWidth`, `-reduit`, `zoom`, `save_to_disk`, `-e1`,
  `même forme que celui du script`, `ni \`.click()\``. Mutation (une par locution) :
  la retirer → rouge.
- **N6** — § Phase 0 : `cadre refusé` et `sans repli`. Mutation : retirer l’une → rouge.
- **N7** — § Phase 1 : `navigateur de l’utilisateur` (dans la phrase de
  `<NOTE_ACCES>`). Mutation : restreindre la phrase à l’état de session → rouge.
- **N8** — § Phase 3 — Maquette : `la maquette, jamais`. Mutation : retirer
  l’exception → rouge.
- **N9** — § Trace dans le dépôt : `en PNG pour une page capturée dans le navigateur`.
  Mutation : la retirer → rouge.
- **N10** — § Récap de fin : `aucun fichier d’état n’a été écrit` ; § Règles
  strictes : `jamais la fenêtre redimensionnée`. Mutation : retirer l’une → rouge.
- **N11** — tête de `steps/refonte-ecran-gabarits.md` : la déclaration de
  `<NOTE_ACCES>` contient `sur une page derrière connexion` et plus `accès par état de
  session en phase 1`. Mutation : remettre l’ancienne forme → rouge.
- **N12** — `specs/skill-208.md` : une ligne de `## Décision` commençant par `>` cite
  `SKILL-223` et `D2` ; `specs/skill-210.md` : une telle ligne cite `SKILL-223` et
  `D3`. La ligne se cherche dans toute la section, pas en première position (un
  bandeau futur peut la précéder). Mutation : retirer un bandeau, ou `D3` du second →
  rouge.

Non-régression, nommée : restent verts **sans retouche** SKILL-210 T15 (puce d’accès :
`etatSession`, `npx playwright codegen --save-storage`, `depuis la racine du projet`,
`.refonte-sessions`, `hors du projet`, `hors de \`<DOSSIER_REVUE>\``, `hors
production`, `propre à la page connectée`, `ne se connecte jamais`, `jamais repris` ;
`choisit explicitement`, `` `parametres.md` `` ; phase 0 `session expirée`, `page de
connexion`, `lance pas les relecteurs` ; récap `fichier d’état`, `environnement`,
`supprimer`), T17/T17b (`<NOTE_ACCES>`, `site derrière connexion : tâches et mesures
sur captures`, `captures, pas à l’adresse`, `l’emporte`), test 31 (`config.json`,
`sortie absolue \`<DOSSIER_REVUE>/captures/\``), test 52 (`jamais par le navigateur de
l’utilisateur`), le test de la trace (`mesures.json`) et
`skill-size-ceiling-coherence.test.js` (`PLAFOND_STEPS` inchangé). Constat :
`grep -n "it('T15\|it('T17\|it('31\.\|it('52\." __tests__/refonte-ecran-coherence.test.js`,
puis lecture de leurs `toContain`.

## Vérification

```bash
npx vitest run refonte-ecran-coherence
npx vitest run skill-size-ceiling
npm test
```

Les trois en exit 0 ; les tests N1 à N12 rouges avant le codage (constat écrit dans le
rapport de l’implémenteur), verts après.

## Challenge

Dosage : cas 2 (lot de 1 ; dépendance externe, Claude in Chrome ; supersession de deux
décisions livrées), deux challengers vierges, lentilles archi et sceptique,
2026-11-01. Objections fusionnées et numérotées par l’orchestrateur.

1. **Plusieurs pages câblées à moitié** (archi, sceptique : trace à plat, phase 4,
   `<MAQUETTES>`, `<NOTE_ACCES>` unique dans une passe mixte). **Révisée** — une page et
   un accès par passe, le multi-page au ticket « composant transversal » (D1,
   Hors-scope). *Tranchée par l’utilisateur* (option a).
2. **Reprise de l’accès navigateur contourne « choisit explicitement »** (archi).
   **Révisée** — reprise visible, avec source et environnement, la réponse vaut choix
   explicite ; accès et environnement écrits dans `parametres.md` (D4). *Tranchée par
   l’utilisateur* (option a).
3. **`/axes-site` hors-scope = report déguisé** (archi, sceptique). **Défendue** — il
   voit plusieurs pages et a sa propre question d’entrée ; coût écrit au Hors-scope,
   ticket à ouvrir par l’utilisateur. *Préco non contestée.*
4. **Lecture seule non bornée face à `javascript_tool`, page hôte non dite** (archi,
   sceptique). **Révisée** — JavaScript borné, états par clic de l’outil `computer`,
   page hôte = la page de l’adresse (D2). *Préco non contestée.*
5. **Barre de défilement du cadre : points de rupture décalés** (archi). **Révisée** —
   `innerWidth` du cadre ajustée à la largeur de l’écran (D2). *Préco non contestée.*
6. **`screenshot` prend tout l’onglet** (archi, sceptique). **Révisée** — `zoom` sur la
   région du cadre (D2). *Préco non contestée.*
7. **Sélecteur propre à la page connectée non exigé** (archi). **Révisée** (D3, Portée
   2). *Préco non contestée.*
8. **« Deux champs font exception » et « Contrairement à l’accès » contredits par D4**
   (archi). **Révisée** (Portée 2, N4). *Préco non contestée.*
9. **`<FACTICE>` déclaré « inventé dans la maquette »** (archi, sceptique).
   **Révisée** — les artefacts vont dans `<INDEX_CAPTURES>` (D3, Portée 4 et 9).
   *Préco non contestée.*
10. **Définition de `<NOTE_ACCES>` dans l’en-tête du skill non touchée** (sceptique).
    **Révisée** (Portée 1, N1). *Préco non contestée.*
11. **`parametres.md` n’enregistre pas l’accès** (sceptique). **Révisée** (D4, Portée
    2). *Préco non contestée.*
12. **Nommage et emplacement des sorties du mode navigateur non fixés** (sceptique).
    **Révisée** — noms du script suivis de `-e1`/`-e2`, `captures/mesures.json` (D3).
    *Préco non contestée.*
13. **Format du fichier `save_to_disk` non constaté, trace « en JPEG »** (sceptique).
    **Révisée** — PNG constaté, trace amendée (D2, Portée 6). *Préco non contestée.*
14. **Bannière de consentement qui couvre le cadre** (sceptique). **Révisée** —
    signalée dans l’index (D2, D3). *Préco non contestée.*
15. **Pas de pleine page : tâches sous le deuxième écran** (sceptique). **Révisée** —
    l’index le dit (D3). *Préco non contestée.*
16. **N3, N4, N5, N7 : locutions déjà présentes ou non fixées** (archi, sceptique).
    **Révisée** — locutions fixées, absentes aujourd’hui, à reconstater au codage
    (§ Tests). *Préco non contestée.*
17. **Clauses sans test** (archi, sceptique). **Révisée** — N1, N4, N5, N9, N10
    étendus. *Préco non contestée.*
18. **N11 fragile ; bandeau de 210 sans D3** (archi, sceptique). **Révisée** — N12
    cherche dans toute la section et exige `D3` (Portée 10). *Préco non contestée.*

## Escalades (D10)

### E1 (finding 1) — les captures `-reduit` contredisent le brief « à taille réelle », et leur facteur d’échelle n’est écrit nulle part
→ Traitée par SKILL-224 (2026-11-02).

- **Finding** : n° 1 du registre de la gate du 2026-11-02, type E1, sévérité
  bloquant.
- **Ce que la gate a trouvé** : `steps/refonte-ecran-gabarits.md`, gabarit 1, l. 48 :
  « Un jeu de captures commun à taille réelle ». Avec l’accès « navigateur de
  l’utilisateur », un écran plus grand que l’onglet est capturé réduit
  (`transform: scale`, D2 ; suffixe `-reduit`, D3). Or `<NOTE_ACCES>` fait faire aux
  relecteurs « tâches et mesures sur captures », et ni l’index des captures
  (Portée 4 : il ne porte que le suffixe `-reduit`) ni `mesures.json` n’enregistrent le
  facteur d’échelle. Scénario : un écran de 1 440 px dans un onglet de 1 000 px sort à
  environ 0,65 ; le rôle 3 (conformité, « il mesure ») lit 29 px pour un bouton de
  44 px et signale une cible tactile trop petite qui n’existe pas.
- **Pourquoi l’implémenteur ne pouvait pas le corriger** : la correction retouche le
  gabarit 1, que la Portée 9 interdit (« Aucune autre retouche des gabarits » ;
  `PLAFOND_STEPS` atteint exactement, une croissance de `steps/` est « une escalade,
  pas un rehaussement »), et elle change le contenu que D3 et la Portée 4 assignent à
  l’index et à `mesures.json`. Ce sont des décisions de *quoi*.
- **Issues possibles, non tranchées** :
  - (a) amender la spec : le facteur d’échelle s’écrit dans l’index des captures (et
    éventuellement dans `mesures.json`, clé ajoutée), et le gabarit 1 dit « à taille
    réelle, sauf `-reduit` : voir l’index », croissance de `steps/` compensée ailleurs
    dans le dossier ou plafond rehaussé, motif écrit ;
  - (b) n’écrire le facteur que dans le skill (index rempli par l’orchestrateur), sans
    toucher au gabarit : le brief reste faux sur « taille réelle » pour ces captures ;
  - (c) ne jamais réduire : une taille plus grande que l’onglet n’est pas capturée en
    accès navigateur, et l’index le dit (perte des grands écrans connectés).
- **Diagnostic de méthode** : la cause est une clause fausse de la spec (Portée 9
  affirme que `<INDEX_CAPTURES>` « porte déjà ce que D3 y met » sans relire ce que le
  brief affirme des captures). Contrôle **2** — dérouler l’effet de bord du geste
  prescrit : introduire des captures réduites périme ce qui affirme que les captures
  sont à taille réelle.
- **Arbitrage** (2026-11-02, tranché par l’utilisateur) : option (a) — le facteur
  d’échelle s’écrit dans l’index des captures et dans `mesures.json`, et le gabarit 1
  cesse d’affirmer « à taille réelle » pour les captures `-reduit`. Travail porté par
  SKILL-224. Précisé au challenge de SKILL-224 (2026-11-06, tranché par l’utilisateur) :
  l’échelle ne s’écrit que dans l’index, `mesures.json` ne gagne aucune clé.
