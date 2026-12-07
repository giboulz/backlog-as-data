---
id: SKILL-248
title: refonte-ecran : tableau avant/après et mode --controle après livraison
type: ticket
status: shipped
priority: should
blockedBy: SKILL-243, SKILL-244
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-11-20
---

# SKILL-248

## Problème

La démarche de `/refonte-ecran` s'arrête à la maquette et à la règle.

- **Personne ne regarde l'écran livré.** Après la refonte, le travail passe par
  `/mature` puis `/sdd-run-ticket`, dont les relecteurs comparent un diff à une
  spec. Aucun maillon ne confronte le rendu réel à la règle, aux acquis ou à la
  maquette acceptée.
- **Même avant le code, l'avant/après n'est pas montré.** Le rôle 7 joue les mêmes
  tâches en phase 1 et en phase 4, et les mesures existent des deux côtés, mais la
  synthèse de la phase 4 ne les met pas face à face.

La trace versionnée garde déjà de quoi rejouer : `parametres.md`, les
configurations du script de captures, `mesures.json`, les rapports de la phase 1.
SKILL-243 y ajoute les tâches validées.

Arbitré avec l'utilisateur le 2026-11-19 (revue des deux skills, points 7 et 9) :

1. Un tableau avant/après dans la synthèse de la phase 4 (gabarit 3) : par tâche
   et par taille d'écran, le résultat et le nombre de gestes en phase 1 et en
   phase 4 ; par taille d'écran, la position du premier élément utile.
2. Un mode `/refonte-ecran <écran> --controle`, après livraison. Il relit la trace
   la plus récente de l'écran, rejoue ses captures sur la page livrée, et lance
   deux relecteurs : la conformité (la page contre la règle, les décisions du
   registre et les acquis) et l'inspection par parcours (les mêmes tâches, mot
   pour mot). Il rend la liste des écarts et le tableau avant / maquette / livré.
   Il ne corrige rien et n'ouvre aucun ticket. La conformité y fait foi ; les
   parcours n'y comparent que le nombre de gestes et restent des hypothèses.
3. Le mode naît dans son propre fichier sous `steps/`, lu quand le drapeau est
   passé, au lieu d'allonger la commande.
4. Une ligne « contrôlé le … » dans le registre, avec le nombre d'écarts.

Le mode se lance à la main. Il n'est pas branché sur `/send`, qui ne sait pas quel
écran un ticket touche.

Réserves connues, acceptées : un écart entre deux passes de parcours peut venir de
la passe et non du design (NN/g le dit des benchmarks, « Product UX benchmarks ») ;
la maquette et la page livrée ne portent pas les mêmes données.

À trancher à la maturation : la question d'entrée du mode (quelle trace, quel
accès) ; son rapport avec `--audit` et avec la ligne d'usage, qui refuse
aujourd'hui tout drapeau inconnu.

Arbitré aussi, hors livrable : une fois les tickets de cette revue livrés
(SKILL-242 à SKILL-248), rôder les deux skills par `/improve-skill` sur une vraie
passe, plutôt que de juger les changements sur leur texte.

## Décision

L'état de départ est celui que livrent SKILL-243 et SKILL-244 (`blockedBy`, tous deux
`shipped` à la maturation — constat : `grep -m1 "^status:" specs/skill-243.md
specs/skill-244.md`) : la fiche d'objectif et les tâches du rôle 7 validées dans
`parametres.md`, la preuve et la gravité retenue de `steps/revue-commun.md`.

**D1 — Un tableau « Avant / après » dans la synthèse de la phase 4.** `synthese.md`
(gabarit 3) gagne une section « Avant / après », placée avant la section « Non
retrouvés », qui ferme toujours la synthèse. `synthese-existant.md` ne la porte pas : en
phase 1 il n'y a pas d'après. Elle porte deux tableaux, **recopiés et jamais recalculés** :

1. **Tâches** — une ligne par tâche et par écran de référence : le résultat (réussie,
   difficile, échouée, factice) et le nombre de gestes en phase 1, puis en phase 4. Les
   sources sont les tableaux « tâche × écran » des deux rapports du rôle 7 :
   `<DOSSIER_ORCHESTRATION>/retours/existant/7-taches.md` (phase 1) et
   `<DOSSIER_REVUE>/retours/7-taches.md` (phase 4).
2. **Premier élément utile** — une ligne par écran de référence : sa position en phase 1
   (`<DOSSIER_REVUE>/captures/mesures.json`) et en phase 4
   (`<DOSSIER_REVUE>/captures-maquette/mesures.json`), champ `premierElementUtile`.

Régimes :

- **Rôle 7 retiré, ou son rapport absent d'une des deux phases** : le tableau des tâches
  est remplacé par une phrase qui le dit ; le tableau du premier élément utile reste.
- **Une cellule que le rapport ne donne pas** (tâche non jouée sur cet écran, nombre de
  gestes non rendu) s'écrit « non rendu » : rien n'est déduit ni estimé.
- **Phase 1 jouée sur captures** (`<NOTE_ACCES>` non vide : page derrière connexion) : la
  section le dit en une phrase — les gestes de la phase 1 ont été comptés sur captures,
  ceux de la phase 4 sur la maquette jouable.
- **`--audit`** : pas de phase 4, donc pas de section.

La section se ferme sur la réserve, écrite telle quelle : « Un écart entre deux passes
de parcours peut venir de la passe, pas du design. » La phase 4 présente la section avec
la synthèse, avant le premier groupe.

**D2 — Un mode `--controle`, exclusif de `--audit`.** `/refonte-ecran <écran> --controle`
se lance à la main, après livraison. Les deux drapeaux ensemble sont une erreur d'usage,
comme un drapeau inconnu. La ligne d'usage devient
`✗ Usage : /refonte-ecran <écran> [--audit | --controle]`, et le titre de la commande
porte la même forme. Avec `--controle`, **aucune des phases 0 à 5 n'est jouée** : le mode
a son propre déroulé.

**D3 — Le mode vit dans `steps/refonte-ecran-controle.md`.** La commande n'en porte qu'un
pointeur, dans une section `## Mode --controle` : lu **seulement** quand le drapeau est
passé, en entier, son chemin résolu par `homedir()` ; illisible → arrêt, signalé. Le
fichier est générique, comme la commande, et cite ce qu'il réutilise par fichier et titre
de section, sans le recopier : la barrière et le lancement (`steps/revue-commun.md`),
l'accès au site (même fichier), les consignes des rôles 3 et 7 et le brief
(`steps/refonte-ecran-gabarits.md`, gabarits 1 et 2), les blocs qui résolvent les
dossiers et le paragraphe du navigateur de l'utilisateur (`commands/refonte-ecran.md`,
§ Les relecteurs et § Phase 0).

**D4 — La question d'entrée du mode.** Un bloc, puis attendre la réponse ; c'est le seul
arrêt du mode avant son rendu final.

- **La trace contrôlée** : le dossier `<DOSSIER_TRACE>/<ECRAN>-<AAAA-MM-JJ>/` à la date la
  plus grande. `<DOSSIER_TRACE>` est proposé d'après ce que le dépôt montre (le dossier
  qui contient un `<ECRAN>-<AAAA-MM-JJ>/parametres.md`) ; l'utilisateur le corrige.
- **L'adresse de la page livrée** : proposée d'après le champ `url` de la configuration
  de la phase 0 que porte la trace ; l'utilisateur la corrige (la livraison peut se
  contrôler sur un autre environnement).
- **L'accès** : les trois formes de `steps/revue-commun.md`, § L'accès au site, avec sa
  règle de reprise (un état de session n'est jamais repris ; le navigateur de
  l'utilisateur l'est, depuis le `parametres.md` de la trace).
- **Ce qui est repris de la trace, affiché sans être redemandé** : les écrans de
  référence, les états et le sélecteur du premier élément utile (la configuration de la
  phase 0) ; la fiche d'objectif, les profils et tâches du rôle 7, l'emplacement des
  règles, la règle de marque et la ligne « Ampleur » (`parametres.md`).

Arrêts d'anomalie, avant toute capture, chacun nommé :

- aucune trace de cet écran ;
- une trace sans `decisions.md` (celle d'une refonte interrompue) ;
- une trace dont `parametres.md` ne porte pas de ligne « Ampleur : » — celle d'un
  `--audit`, qui n'a livré aucune maquette : il n'y a pas d'écran livré à lui confronter ;
- la règle de l'écran (`<EMPLACEMENT_REGLES>/<ECRAN>.md`) absente ;
- un dossier `controle-<DATE>/` déjà présent dans la trace (un contrôle du même jour) :
  le mode n'écrase rien, l'utilisateur le déplace ou le supprime.

**D5 — Le déroulé.**

1. **Dossiers.** `<DOSSIER_REVUE>` et `<DOSSIER_ORCHESTRATION>` se résolvent par les deux
   blocs de `commands/refonte-ecran.md`, § Les relecteurs, en leur passant
   `<ECRAN>-controle` à la place de `<ECRAN>` : un contrôle ne partage pas le dossier
   d'une refonte du même jour.
2. **Captures de la page livrée.** La configuration de la phase 0 de la trace (celle dont
   la sortie est `captures/`, pas `captures-maquette/` ; une par page si la trace en
   porte plusieurs) est rejouée par `tools/refonte-ecran/captures.mjs`, avec l'adresse
   validée et la sortie absolue `<DOSSIER_REVUE>/captures-livre/`. Un accès par le
   navigateur de l'utilisateur suit le paragraphe de la phase 0 de la commande, avec la
   même sortie. Les arrêts d'anomalie de la phase 0 (Playwright absent, page de
   connexion, cadre refusé) valent ici.
3. **`regles-et-choix.md`**, dans `<DOSSIER_REVUE>` : les règles des trois niveaux qui
   existent — la règle de l'écran comprise, avec ses principes, ses décisions en vigueur
   et ses acquis à protéger —, les lignes ✅ du `decisions.md` de la trace sous un titre
   « Décisions du registre » (ni ❌, ni 🔎, ni 🎫), la fiche sous « Objectif de l'écran »
   (sans l'usage), la règle de marque quand la trace en retient une. Chaque ligne à
   contrôler porte un repère `[C<n>]`, comme en phase 3.5.
4. **Brief** (gabarit 1) : `<MAQUETTES>` vaut l'adresse de la page livrée, `<OBJET>` vaut
   « la page livrée », `<FACTICE>` vaut « rien : la page est réelle », `<NOTE_ACCES>`
   suit la règle de la phase 1.
5. **Deux relecteurs, lancés dans un seul message** selon `steps/revue-commun.md`, § Le
   lancement des relecteurs : le **rôle 3** (consigne du gabarit 2, son complément
   marque quand une règle de marque est retenue) et le **rôle 7** (consigne du gabarit 2,
   `<PROFILS_ET_TACHES>` recopié **mot pour mot** du `parametres.md` de la trace). Aucun
   autre rôle. Si `parametres.md` ne porte ni profils ni tâches, le rôle 7 n'est pas
   lancé et le rendu le dit.
6. **Lecture.** Les deux rapports lus en entier. Pour chaque ligne du tableau final du
   rôle 3 rendue `violé` ou `absent`, la preuve citée est ouverte
   (`steps/revue-commun.md`, § La fiabilité des constats) : non retrouvée, la ligne reste
   dans la liste, marquée « non retrouvé », jamais retirée.

**D6 — Ce que le mode rend.** Un fichier `controle.md` dans `<DOSSIER_ORCHESTRATION>`,
présenté à l'utilisateur :

- **La liste des écarts** : chaque repère `[C<n>]` que le rôle 3 ne dit pas `respecté`
  (un repère absent du tableau compte `partiel`, « non tranché »), avec son statut et sa
  mesure ou sa preuve. La conformité **fait foi**. Quand la ligne « Ampleur » dit
  « correctifs ciblés », un écart constaté sur un bloc non visé est marqué « hors
  périmètre » : c'est la dette que le récap de la refonte avait nommée, listée, pas
  retirée.
- **Le tableau avant / maquette / livré** : la forme des deux tableaux de D1, avec une
  troisième colonne. Sources : les rapports du rôle 7 de la trace
  (`retours/existant/7-taches.md`, `retours/7-taches.md`) et celui du contrôle ; les
  `mesures.json` de la trace (captures de l'existant, captures de la maquette) et celui
  de `captures-livre/`. Une source que la trace ne porte pas s'écrit « absent de la
  trace ».
- **Les parcours** : seul le nombre de gestes est comparé. Les retours du rôle 7 sont
  listés à part, sous « Hypothèses », jamais comptés comme écarts.
- **Les deux réserves**, écrites telles quelles : « Un écart entre deux passes de
  parcours peut venir de la passe, pas du design. » et « La maquette et la page livrée
  ne portent pas les mêmes données. »

**D7 — La trace et le registre.** Le mode copie dans
`<DOSSIER_TRACE>/<ECRAN>-<AAAA-MM-JJ>/controle-<DATE>/` (dans la trace contrôlée) :
`controle.md`, le brief, les consignes données, les deux rapports `.md`, la configuration
rejouée, `mesures.json` et les captures communes. Puis il ajoute au `decisions.md` de la
trace, dans une section `## Contrôles` en fin de fichier (créée au premier contrôle),
une ligne : « Contrôlé le <DATE> sur <adresse> : <n> écart(s), dont <m> hors périmètre —
controle-<DATE>/controle.md ». `<n>` est le nombre de lignes de la liste des écarts.
C'est la seule écriture du mode hors de son dossier `controle-<DATE>/`.

**D8 — Ce que le mode ne fait pas.** Il ne corrige rien, n'écrit dans aucune règle,
n'ouvre aucun ticket et ne commite pas. Il n'est branché sur aucun autre skill.

## Portée

> **Amendé le 2026-11-20 — escalade E1 (§ Escalades (D10)).** La portée livrée comprend
> aussi `tools/sdd/points-d-arret.json` : trois entrées sur
> `steps/refonte-ecran-controle.md`, que la liste ci-dessous ne nomme pas.

1. **`commands/refonte-ecran.md`, titre et § Arguments** — le titre porte
   `[--audit | --controle]` ; une puce `/refonte-ecran <écran> --controle` (D2) ; la
   phrase d'erreur nomme aussi « les deux drapeaux ensemble » ; la ligne d'usage devient
   celle de D2. Les deux lignes qui portent aujourd'hui la forme `[--audit]` sont le
   titre et la ligne d'usage (constat : `grep -n -F "[--audit]" commands/refonte-ecran.md`,
   deux lignes ; hors de `specs/`, le seul autre porteur du dépôt est le cas 13 de
   `__tests__/refonte-ecran-coherence.test.js`).
2. **`commands/refonte-ecran.md`, section neuve `## Mode --controle`**, placée après
   § Arguments et avant § Les phases — le pointeur de D3 : la condition de lecture, le
   bloc `homedir()` qui résout `steps/refonte-ecran-controle.md`, l'arrêt si le fichier
   est illisible, et la phrase « aucune des phases 0 à 5 n'est jouée ».
3. **`commands/refonte-ecran.md`, § Phase 4** — une phrase : `synthese.md` porte la
   section « Avant / après » du gabarit 3, présentée avec la synthèse avant le premier
   groupe (D1).
4. **`commands/refonte-ecran.md`, § Règles strictes** — une puce : `--controle` ne
   corrige rien et n'écrit que sa trace et sa ligne du registre (D7, D8). La puce
   « Le skill n'ouvre aucun ticket et ne commite pas » est gardée telle quelle : elle
   vaut pour le mode.
5. **`steps/refonte-ecran-gabarits.md`, gabarit 3** — la section « Avant / après » de
   D1 : ses deux tableaux, leurs sources, ses quatre régimes, sa réserve ; elle dit
   qu'elle ne vaut que pour `synthese.md`. La phrase « Une section « Non retrouvés »
   ferme la synthèse » est gardée ; la section neuve s'écrit avant elle.
6. **`steps/refonte-ecran-controle.md`, fichier neuf** — D4 à D8 : ses substitutions en
   tête (les trous qui lui sont propres : la date de la trace contrôlée, l'adresse de la
   page livrée ; les autres renvoient à la commande), la question d'entrée et ses arrêts
   d'anomalie, le déroulé, le rendu, la trace et la ligne du registre, ce que le mode ne
   fait pas.
7. **`__tests__/commands-shape-coherence.test.js`, constante `STEPS_REFONTE`** — elle
   gagne `steps/refonte-ecran-controle.md`, avec son commentaire daté : sans cela le
   test R2 (« émis ∪ exceptions = les fichiers de steps/ ») rougit, la constante le dit
   elle-même (« tout futur fichier hors de `stepsFor` s'y déclare »).
8. **Plafond de `steps/`** — `PLAFOND_STEPS`
   (`__tests__/skill-size-ceiling-coherence.test.js`) est rehaussé à la mesure, avec un
   commentaire daté sur le modèle des rehaussements SKILL-242 à SKILL-247. Le dossier
   pèse exactement le plafond à la maturation (constat : `cat steps/*.md | wc -c` contre
   la valeur de `PLAFOND_STEPS`), et les points 5 et 6 y ajoutent du texte neuf : un
   mode d'emploi que l'orchestrateur ne lit que sur drapeau, déjà sorti de la commande —
   rien à scinder ni à déplacer. La valeur se mesure après rédaction définitive, sur
   l'état rebasé ; elle n'est pas écrite ici.

Fichiers non touchés, et pourquoi : `steps/revue-commun.md` (le mode le cite) ;
`tools/refonte-ecran/captures.mjs` (une configuration de plus, même format) ;
`agents/relecteur-ecran.md` (généré ; le mode lance le même agent, par la procédure de
`steps/revue-commun.md` que sa description nomme déjà) ; `commands/axes-site.md` et
`steps/axes-site-gabarits.md` (les champs que les deux fichiers de gabarits gardent
identiques sont ceux du format de rendu du gabarit 1, que ce ticket ne touche pas —
constat : `grep -n "identique" __tests__/axes-site-coherence.test.js`).

## Hors-scope

- Brancher le contrôle sur `/send`, `/sdd-run-ticket` ou tout autre skill : arbitré, le
  mode se lance à la main.
- Corriger un écart ou ouvrir un ticket depuis le contrôle : arbitré, point 2.
- Doubler l'agent de conformité, comme en phase 3.5 : l'arbitrage nomme deux
  relecteurs. À revoir après le rodage par `/improve-skill`.
- Relancer les rôles 1, 2, 4, 5 et 6 sur la page livrée.
- Un tableau avant/après dans les fondations de `/axes-site`, ou dans
  `synthese-existant.md`.
- Le gabarit 4 : la section `## Contrôles` du registre est écrite par le mode et décrite
  dans son fichier, pas dans le gabarit que remplit la phase 5.
- Le rodage des deux skills par `/improve-skill` : arbitré hors livrable.

## Tests

Fichier neuf, nommé d'après son sujet : `__tests__/refonte-ecran-controle-coherence.test.js`
(cas C1 à C10). Fichiers existants, complétés ou retouchés :
`__tests__/refonte-ecran-coherence.test.js`,
`__tests__/commands-shape-coherence.test.js`,
`__tests__/skill-size-ceiling-coherence.test.js`.

Les chaînes attendues s'écrivent avec l'apostrophe typographique ’, celle de
`commands/refonte-ecran.md` et des fichiers de `steps/`.

Dans `__tests__/refonte-ecran-coherence.test.js` :

1. **Cas 13, retouché** — c'est le seul cas existant que ce ticket invalide : la chaîne
   attendue devient `✗ Usage : /refonte-ecran <écran> [--audit | --controle]`. Ses deux
   autres assertions (« drapeau inconnu », « ne devine jamais l’écran ») sont gardées.
2. § Arguments : contient `/refonte-ecran <écran> --controle` et dit que les deux
   drapeaux ensemble sont une erreur d'usage. Mutation : retirer la puce → rouge.
3. Section `## Mode --controle` : elle existe, vient après § Arguments et avant § Les
   phases, cite `steps/refonte-ecran-controle.md`, porte un bloc `homedir()`, et dit
   qu'aucune des phases 0 à 5 n'est jouée. Mutation : renommer le fichier cité → rouge
   (ici, et au cas 10 existant, qui vérifie que chaque chemin `steps/` cité existe).
4. § Phase 4 : nomme « Avant / après ». § Règles strictes : la puce du mode.
5. Gabarit 3 : la section « Avant / après » existe, vient avant « Non retrouvés », nomme
   `retours/existant/7-taches.md`, `retours/7-taches.md`, `captures/mesures.json`,
   `captures-maquette/mesures.json` et `premierElementUtile`, porte « non rendu », la
   phrase du rôle 7 retiré, la phrase de la phase 1 sur captures, la réserve de D1, et
   dit qu'elle ne vaut que pour `synthese.md`. Mutation : déplacer la section après
   « Non retrouvés » → rouge.

Cas existants qui restent verts sans retouche, nommés : le cas 1 (tableau des phases,
non touché), le cas 3 (`/refonte-ecran <écran> --audit` et « s’arrête après la
phase 2 », gardés), le cas 12 (aucun nom propre), G2 (« Non retrouvés » après
« Objectif lu à l’aveugle contre fiche » : la section neuve s'écrit entre les deux ou
après la seconde, jamais après « Non retrouvés »), O8 et le cas 15 de SKILL-245 (gabarit
3 et trace, non retirés).

Dans `__tests__/refonte-ecran-controle-coherence.test.js`, sur
`steps/refonte-ecran-controle.md` :

- **C1** — le fichier existe et déclare ses substitutions en tête.
- **C2** — générique : aucun des noms propres du cas 12 (`D:/`, `Beorn`, `deck-review`,
  `Moxfield`, `Archidekt`).
- **C3** — question d'entrée : la trace à la date la plus grande, l'adresse proposée
  d'après `url`, l'accès par renvoi à `steps/revue-commun.md`, § L’accès au site ; elle
  attend la réponse.
- **C4** — les cinq arrêts d'anomalie de D4, un par assertion. Mutation : retirer celui
  de la ligne « Ampleur : » → rouge.
- **C5** — dossiers : `<ECRAN>-controle` passé aux blocs de la commande ; captures :
  `tools/refonte-ecran/captures.mjs` et `captures-livre/`.
- **C6** — `regles-et-choix.md` : « Décisions du registre », les seules lignes ✅,
  « Objectif de l’écran », les repères `[C<n>]`.
- **C7** — deux relecteurs dans un seul message, rôles 3 et 7 nommés, « mot pour mot »,
  « la page livrée » ; le fichier ne contient pas `general-purpose` et renvoie à § Le
  lancement des relecteurs. Mutation : remplacer « mot pour mot » par « reformulées » →
  rouge.
- **C8** — rendu : `controle.md`, « fait foi », « hors périmètre », « Hypothèses »,
  « absent de la trace », les deux réserves de D6 mot pour mot.
- **C9** — trace et registre : `controle-<DATE>/`, la section `## Contrôles`, la forme
  « Contrôlé le ».
- **C10** — ce que le mode ne fait pas : ne corrige rien, n'ouvre aucun ticket, ne
  commite pas ; et chaque chemin `steps/`, `tools/` ou `commands/` que le fichier cite
  existe dans le dépôt. Mutation : citer `steps/revue-communs.md` → rouge.

Dans `__tests__/commands-shape-coherence.test.js` : R2 reste vert une fois
`STEPS_REFONTE` complétée (Portée 7) ; il rougit dès que le fichier neuf existe sans
elle.

Dans `__tests__/skill-size-ceiling-coherence.test.js` : `PLAFOND_STEPS` rehaussé à la
mesure, commentaire daté citant `specs/skill-248.md`.

Les cas 1 à 5 et C1 à C10 rougissent avant l'implémentation.

## Vérification

Depuis la racine de `claude-config` (le worktree du ticket, `npm install` fait) :

```bash
npx vitest run refonte-ecran commands-shape skill-size-ceiling
npm test
```

Attendu : les fichiers ciblés et la suite complète verts. Le mode lui-même ne se joue
pas ici : il demande un écran livré et sa trace, et son rodage est le geste
`/improve-skill` arbitré hors livrable.

## Escalades (D10)

### E1 (déclaration première passe) — le § Portée ne nomme pas `tools/sdd/points-d-arret.json`, que le fichier neuf oblige à compléter
→ Traitée sur place (2026-11-20).

**La contradiction.** Le § Portée de cette spec énumère huit points et une liste de
« Fichiers non touchés, et pourquoi » ; `tools/sdd/points-d-arret.json` n'y figure nulle
part. Or son point 6 prescrit, dans le fichier neuf `steps/refonte-ecran-controle.md`,
« la question d'entrée et ses arrêts d'anomalie » (D4), et son point 7 exige la suite
verte. Les deux ne tiennent pas ensemble sans toucher ce registre : le test T7 de
`__tests__/points-d-arret-coherence.test.js` (« toute ligne attrapée par le filet est
classée par exactement une entrée ») couvre `steps/` en entier, et son vocabulaire
attrape « attend », « arrêt » et « arrêts ». À la première passe, T7 a rougi sur trois
lignes du fichier neuf ; son message nomme lui-même le remède (« Ajoute-y une entrée
{ fichier, section, locution, nature, motif } »).

**Le choix de l'implémenteur.** Il a ajouté trois entrées à
`tools/sdd/points-d-arret.json`, toutes sur `steps/refonte-ecran-controle.md` :
« **attends la réponse** » (§ Question d'entrée, nature `arbitrage`), « **Arrêts
d'anomalie** » (§ Question d'entrée, nature `anomalie`) et « la même sortie. Les
arrêts » (§ Le déroulé, nature `anomalie`). Il l'a jugé plus conservatif que l'autre
voie — reformuler le texte pour échapper au filet —, qui aurait contredit les termes
que D4 impose et soustrait de vrais arrêts au registre. Précédent cité : SKILL-245 a
ajouté de même l'entrée de `steps/revue-commun.md`. La correction de la gate n'a pas
touché ces entrées.

**Les issues possibles, non tranchées.**

- Ratifier : le § Portée gagne un point qui nomme `tools/sdd/points-d-arret.json` et ses
  trois entrées, et leur classement (`arbitrage`, `anomalie`, `anomalie`) est validé ou
  retouché.
- Refuser le geste : retirer les trois entrées et faire passer T7 autrement — ce qui
  demande de reformuler des termes que D4 fixe, donc de rouvrir D4.
- Traiter la cause : la maturation n'a pas greppé ce consommateur de `steps/` (contrôle 1
  de `rules/maturation.md`, « grep le nom, pas seulement ses porteurs connus ») ; un
  fichier neuf sous `steps/` qui porte un arrêt appelle toujours une entrée de ce
  registre.

**Arbitrage (2026-11-20).** Ratifié : les trois entrées de
`tools/sdd/points-d-arret.json` sont gardées, avec leur classement (`arbitrage`,
`anomalie`, `anomalie`). La troisième — « la même sortie. Les arrêts » — reste
`anomalie` : la phrase rend les arrêts de la phase 0 applicables au mode, elle ne se
borne pas à les mentionner. Le § Portée porte un bandeau d'amendement qui nomme le
fichier ; aucun code ne change.

**Diagnostic de méthode : contrôle 1.** La maturation n'a pas greppé le consommateur de
`steps/` qu'est `__tests__/points-d-arret-coherence.test.js` (T7) : le contrôle existe,
il n'a pas été suivi.
