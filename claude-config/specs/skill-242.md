---
id: SKILL-242
title: revues d'écran : socle commun aux deux skills (steps/revue-commun.md)
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-11-20
---

# SKILL-242

## Problème

Les deux skills de revue d'écran, `commands/refonte-ecran.md` et
`commands/axes-site.md`, se citent l'un l'autre pour ce qu'ils partagent. Les
fondations de `/axes-site` renvoient à la puce « accès » et aux régimes des écrans
de référence de `/refonte-ecran` (§ Question d'entrée), et réécrivent sa barrière
des relecteurs vierges et son lancement. `/refonte-ecran` renvoie au critère de la
règle du site, au niveau marque et aux formats de `/axes-site`. Pour lire une
puce, l'orchestrateur ouvre l'autre commande entière ; la page d'Anthropic sur
l'écriture des skills signale qu'une référence suivie depuis une autre référence
est souvent lue partiellement.

Les tickets SKILL-243 et SKILL-244 ajoutent des gestes qui valent pour les deux
skills (fiche d'objectif, colonne « Appui », vérification des constats, échelle
de gravité). Sans domicile commun, chacun s'écrirait deux fois.

Arbitré avec l'utilisateur le 2026-11-19 (revue des deux skills, point 9) :
créer `steps/revue-commun.md`, domicile de ce que les deux skills partagent — la
barrière et le lancement des relecteurs, l'accès au site, les régimes des écrans
de référence. Chaque commande le cite ; aucune n'ouvre plus l'autre pour ces
sujets. C'est un déplacement, sans changement de comportement.

À trancher à la maturation : ce qui reste dans `commands/axes-site.md` parce que
`/refonte-ecran` le cite par son titre (critère de la règle du site, niveau
marque, formats) ; et les tests du dépôt qui gardent des citations par chemin et
par titre — ils n'ont pas été ouverts lors de l'arbitrage, à constater par un grep
de `refonte-ecran` et `axes-site` dans `__tests__/`.

Écartés au même arbitrage, à ne pas rouvrir ici : scinder `commands/axes-site.md`
par mode (seulement si le fichier devient pénible à lire, pas maintenant) ;
déporter le bloc « navigateur de l'utilisateur » de la phase 0 ; tout découpage au
seul motif du nombre de lignes (`CLAUDE.md` global, « Découper un fichier : au
jugement, pas à un seuil »).

## Décision

**D1 — Un fichier d'étape commun, lu par les deux skills.** `steps/revue-commun.md`
porte ce que `/refonte-ecran` et le mode fondations de `/axes-site` partagent sur la
**conduite d'une revue** : la barrière des relecteurs vierges, leur lancement,
l'accès au site, les régimes des écrans de référence. Chaque commande le résout
par `homedir()` (comme ses gabarits) et le lit **en entier, une fois, à la question
d'entrée** ; elle le cite ensuite par son chemin et le titre de la section, jamais
par « l'autre commande ». Aucune des deux n'ouvre plus l'autre pour ces quatre
sujets.

**D2 — Ce qui reste dans `commands/axes-site.md`.** Les trois sections que
`/refonte-ecran` cite par leur titre y restent : `## Critère de la règle du site`,
`## Le niveau marque`, et « Les formats » de `## Les mouvements`. Elles relèvent de
la **doctrine des règles** (ce qu'une règle contient, à quel niveau elle vit, sous
quelle forme), dont `/axes-site` est l'écrivain par `--relire` ; le fichier commun
porte la **mécanique d'une revue**. Chacune s'y déclare déjà « domicile », et des
tests de `__tests__/axes-site-coherence.test.js` (15, 28, M1 à M3, T13, T2) gardent
cette domiciliation : les déplacer rouvrirait SKILL-204, SKILL-209, SKILL-216 et
SKILL-220. `/refonte-ecran` en cite trois, à trois moments (le critère en phase 2,
par un bloc `homedir()` ; le niveau marque à la question d'entrée et en phase 2 ;
« Les formats » en phase 5), chaque fois **par son titre** : une lecture ciblée
d'une section, pas l'ouverture d'une puce noyée dans l'autre commande — le défaut
que ce ticket corrige pour les quatre sujets de D1.

**D3 — Déplacement, sans changement de comportement.** Le texte déplacé l'est
**verbatim**, à une seule classe d'exceptions : les déictiques propres à un skill
(« la maquette », « l'écran », « la page ») deviennent génériques là où le texte
commun vaut pour les deux. Une **phrase qui mêle** le commun et le propre d'un
skill (« les relecteurs travaillent depuis un dossier … sous `os.tmpdir()` :
`<tmp>/refonte-<projet>-<écran>-<DATE>/` », ou la justification du `<projet>`,
qui diffère d'un skill à l'autre) est **coupée** : la part commune part, la part
propre reste dans la commande, réécrite en phrase complète. Les **renvois
internes** du texte déplacé vers une section d'une seule commande (« § Phase 0 »,
« en fin de puce ») sont réécrits en renvois qualifiés (« la phase 0 de
`/refonte-ecran` »). Chaque reformulation, coupe et réécriture de renvoi est
listée dans le message de commit. Ce qui est propre à un skill reste chez lui : les **blocs `bash` qui
résolvent les dossiers** (leurs noms diffèrent : `refonte-<projet>-<écran>-<DATE>`,
`axes-site-<projet>-<AAAA-MM-JJ>`), la liste des fichiers de chaque dossier, le
vidage unique de `/axes-site`, le complément marque du lancement de
`/refonte-ecran`, le paragraphe « navigateur de l'utilisateur » de la phase 0 de
`/refonte-ecran` (écarté de ce ticket à l'arbitrage), et les paragraphes d'exécution
d'un état de session en phase 0 (`/refonte-ecran`) et en § Fondations — les captures
(`/axes-site`).

**D4 — La restriction d'accès des fondations reste chez `/axes-site`.** Les
fondations n'offrent que **public** ou **état de session** ; le fichier commun
décrit les trois accès, et la question d'entrée des fondations dit qu'elle n'en
retient que deux.

## Portée

Dépôt : `claude-config` (`$HOME/.claude`). Constats faits le 2026-11-20 dans ce
dépôt, rejouables par les commandes citées.

1. **Créer `steps/revue-commun.md`.** En tête : à qui il sert (les deux commandes,
   nommées par leur chemin), quand on le lit (une fois, à la question d'entrée) et
   ses trous, déclarés comme dans les fichiers de gabarits — chaque trou que le
   texte déplacé emploie, au moins `<DOSSIER_REVUE>`, `<DOSSIER_ORCHESTRATION>`,
   `<RACINE_PROJET>` et `<EMPLACEMENT_REGLES>` (régime 1) ; la liste exacte se
   constate sur le fichier écrit (`grep -oE "<[A-Z_]+>" steps/revue-commun.md | sort -u`).
   Quatre sections `##`, dans cet ordre, titres écrits avec l'apostrophe
   typographique ’ des commandes (jamais la droite), chacune ouverte par la phrase
   « Cette section est le domicile de … » :
   1. `## La barrière des relecteurs vierges` — depuis `commands/refonte-ecran.md`,
      § Les relecteurs, paragraphe « La barrière des relecteurs vierges » et le
      paragraphe suivant (`<DOSSIER_REVUE>` ne porte que ce qu'un relecteur lit ou
      écrit ; le critère « qui écrit le fichier et pour qui ») : le principe (sous
      `os.tmpdir()`, hors de tout dépôt, `<projet>` calculé par la commande), sa
      raison (une règle à `paths:` s'injecterait ; un dépôt est lisible par qui y
      met le pied), le partage entre les deux dossiers et le critère. Les blocs
      `bash` de résolution et les listes de fichiers restent dans chaque commande
      (D3).
   2. `## Le lancement des relecteurs` — depuis le paragraphe « Le lancement » des
      deux commandes (texte identique hors complément marque, constat :
      `grep -n "Le lancement" commands/refonte-ecran.md commands/axes-site.md`) :
      rien de la conversation, agents `general-purpose` tous dans un seul message,
      en arrière-plan, Playwright propre, aucune bannière de cookies,
      `retours/<n>-<rôle>.md`, cinq lignes, rendre la main, lire tous les rapports
      en entier. La phrase « le socle commun et la consigne de son rôle, le chemin
      de `<DOSSIER_REVUE>`, son rôle » y devient « …, son rôle, et le complément
      que la commande prévoit pour ce rôle, rien d'autre ».
   3. `## L’accès au site` — depuis `commands/refonte-ecran.md`, § Question
      d'entrée, la puce « accès » entière, et la phrase de reprise de l'accès du
      paragraphe « Propose des valeurs » (« l'accès « état de session » n'est
      jamais repris … sinon l'accès proposé est « public » »). Ses renvois
      « ses limites sont à § Phase 0 » et « (en fin de puce) » deviennent « la
      phase 0 de `/refonte-ecran` » (D3).
   4. `## Les écrans de référence` — depuis le même § Question d'entrée : les
      régimes, et le paragraphe « Si la réponse corrige l'emplacement des règles …
      recalcule la liste des écrans ». Le texte commun ne promet rien qu'un des
      deux skills ne tienne : « la règle du site » y est **celle que la commande
      désigne** (`/refonte-ecran` : le niveau site de son § Les règles ; les
      fondations : la règle validée « site » à leur question d'entrée) ; le régime 2
      s'ouvre par « quand la commande reprend une revue précédente » ; le régime 4
      n'y garde que « un écran de la règle que la réponse retire s'écrit dans
      `parametres.md` avec la raison donnée, à côté de la source de la liste » — sa
      suite (« les relecteurs le lisent dans `regles-et-choix.md`, que la phase 1
      écrit ») reste dans `commands/refonte-ecran.md`, § Question d'entrée, seul
      skill qui a ce fichier.
2. **`commands/refonte-ecran.md`.** Le bloc `homedir()` de « Les gabarits et le
   script » gagne la ligne qui résout `steps/revue-commun.md`, et la phrase « Lis le
   fichier des gabarits une fois … » nomme aussi le fichier commun. § Les relecteurs
   garde le tableau, la règle de retrait, le chemin `<tmp>/refonte-<projet>-<écran>-<DATE>/`,
   ses deux blocs `bash` (dans le même ordre : test 5 prend le premier) et la liste
   des fichiers de chaque dossier ; la barrière et le lancement y deviennent un
   renvoi à `steps/revue-commun.md`, § La barrière des relecteurs vierges et
   § Le lancement des relecteurs, suivi de ce qui reste propre au skill (lire les
   gabarits 1 et 2, le complément marque de gabarit 2 quand une règle de marque est
   retenue). § Question d'entrée garde chaque puce, nommée (test 14) ; les puces
   « écrans de référence » et « accès » y renvoient aux sections 4 et 3 du fichier
   commun ; les régimes et la phrase de reprise de l'accès en sortent, sauf la
   suite du régime 4 (Portée 1.4), qui y reste à la puce « écrans de référence ».
   Le texte qui reste et renvoie à ce qui part est réécrit : « n’entre pas dans les
   régimes des écrans de référence ci-dessous » (puce « règle de marque ») nomme le
   fichier commun au lieu de « ci-dessous » ; « comme la liste des écrans se
   recalcule déjà quand elle corrige l’emplacement des règles » nomme
   `steps/revue-commun.md`, § Les écrans de référence. Constat des autres renvois
   de position : `grep -nE "ci-dessous|ci-dessus|plus haut|plus bas|déjà" commands/refonte-ecran.md commands/axes-site.md`,
   chaque ligne relue contre ce qui est parti.
3. **`commands/axes-site.md`.** Le bloc `homedir()` de « Les gabarits et le script
   de captures » gagne la même ligne. § Fondations — question d'entrée : les puces
   « accès » et « tailles d'écran » citent `steps/revue-commun.md` (§ L'accès au
   site, en n'en retenant que public et état de session ; § Les écrans de
   référence) au lieu de `/refonte-ecran`, § Question d'entrée. § Fondations — les
   relecteurs : « Elle reprend celle de `/refonte-ecran` » devient un renvoi au
   fichier commun ; le paragraphe « Le lancement » y devient un renvoi. Le chemin
   `<tmp>/axes-site-<projet>-<AAAA-MM-JJ>/`, ses deux blocs `bash`, la liste des
   fichiers et le paragraphe du vidage unique restent (tests 37, 53 de
   `axes-site-coherence`). § Fondations — mode par défaut, « Le mode réutilise ce
   que `/refonte-ecran` livre déjà : la barrière des relecteurs vierges … » nomme
   désormais le fichier commun pour la barrière.
4. **Tests ré-ancrés.** Chaque assertion qui gardait une clause déplacée la garde
   dans son nouveau domicile : elle lit `steps/revue-commun.md` (section par
   section, via `extractSection` de `__tests__/helpers/prompt-blocks.js`) au lieu de
   la commande, avec la même chaîne attendue — ou la chaîne reformulée par D3, et
   alors sa mutation-témoin est rejouée. Porteurs constatés par
   `grep -nE "^\s*it\(" __tests__/refonte-ecran-coherence.test.js __tests__/axes-site-coherence.test.js`
   puis lecture : dans `refonte-ecran-coherence`, les cas 5, 6, 29 (critère), 37 à
   42, T15 (puce d'accès, production explicite), N2, N3, N4, M9 2.2 et 2.4, M17 ;
   dans `axes-site-coherence`, les cas 24 (renvoi des régimes), 30, T16 (renvoi de
   l'accès). Le constat qui fait foi est le run : **après** le déplacement et
   **avant** tout ré-ancrage, `npx vitest run refonte-ecran-coherence
   axes-site-coherence` liste les rouges ; chaque rouge est soit ré-ancré, soit un
   renvoi à corriger dans la commande. Un rouge qui ne s'explique ni par un ancrage
   ni par un renvoi est un arrêt (escalade E1). Les tests qui vérifient qu'une
   commande **cite sans recopier** (24, T16 de `axes-site`) visent désormais la
   citation du fichier commun.
5. **Nouveau fichier de test, nommé d'après son sujet :**
   `__tests__/revue-commun-coherence.test.js` (cas listés au § Tests).
6. **`__tests__/commands-shape-coherence.test.js`** : `steps/revue-commun.md`
   s'ajoute aux exceptions de `stepsFor` (une constante `STEPS_REVUE_COMMUN`, sur le
   modèle de `STEPS_REFONTE`, commentaire « SKILL-242 » et sa mutation), sinon R2
   rougit (`stepsMarkdownFiles()` lit tout `steps/`).
7. **`__tests__/skill-size-ceiling-coherence.test.js`, `PLAFOND_STEPS`.** Constat :
   `steps/` pèse 68605 octets (LF) pour un plafond de 68734 (mesure :
   `npx vitest run skill-size-ceiling`, ou la somme `Buffer.byteLength` des
   `steps/*.md` normalisés en LF). Le fichier commun le dépasse. **Rehausser** au
   poids mesuré **après** rédaction définitive, marge nulle, avec un bloc de
   commentaire au format des précédents : texte **déplacé** hors de deux
   `commands/*.md` (non plafonnés), pas de la prose neuve. Les commandes
   s'allègent d'autant.
8. **Bandeaux de supersession** (convention de `commands/mature.md`, § Étape 5) :
   un bandeau d'une ligne nommant SKILL-242, en tête de chaque clause de § Décision
   d'une spec livrée qui fixe à `commands/refonte-ecran.md` le domicile d'un des
   quatre sujets déplacés. Constatées le 2026-11-20 : SKILL-205 **D2** (« selon les
   régimes de `/refonte-ecran`, § Question d'entrée, qu'il cite »), SKILL-205
   **D7** (« Ils reprennent sa barrière : dossier sous `os.tmpdir()`, rien de la
   conversation, tous lancés dans un seul message… »), SKILL-223 **D1** (« La puce
   d’accès de la question d’entrée de `/refonte-ecran` passe de deux accès à
   trois »). Constat à rejouer au codage, par le **nom des sujets** et non par une
   seule tournure :
   `grep -nE "Question d.entrée|Les relecteurs|barrière|lancement|puce d.accès|accès|régimes" specs/skill-1*.md specs/skill-2*.md`,
   en ne retenant que les lignes de § Décision (les § Portée et § Tests d'une spec
   livrée sont des comptes rendus, sans bandeau).

## Hors-scope

- Déplacer `## Critère de la règle du site`, `## Le niveau marque` ou « Les
  formats » (D2).
- Scinder `commands/axes-site.md` par mode ; déporter le bloc « navigateur de
  l'utilisateur » de la phase 0 ; tout découpage au seul motif du nombre de lignes
  (écartés à l'arbitrage du 2026-11-19).
- Les gestes neufs des deux skills (fiche d'objectif, appui, vérification,
  gravité) : SKILL-243 et SKILL-244, qui écriront dans ce fichier commun.
- Fusionner les deux fichiers de gabarits : leurs briefs diffèrent (écran contre
  site) et le test 35 de `axes-site-coherence` garde déjà l'identité des six champs.
  De même, le gabarit 3 (synthèse) reste dans `steps/refonte-ecran-gabarits.md`,
  que les fondations lisent déjà par leur puce « lus pour ce mode » : le déplacer
  serait un autre ticket.
- Les tickets voisins en `maturing` sur la même zone — SKILL-245 (qui touchera
  « Le lancement »), SKILL-246, SKILL-247 — ne sont pas réécrits ici. Ils se
  maturent **contre l'état livré par ce ticket** (contrôle 5 de la méthode : ouvrir
  le dépôt visé) ; une portée qui prescrirait une édition dans le paragraphe
  « Le lancement » d'une commande serait fausse après SKILL-242.

## Tests

Fichier neuf `__tests__/revue-commun-coherence.test.js` (vitest, sur le modèle de
`refonte-ecran-coherence.test.js` : `readNormalized`, `extractSection`, `platir`) :

- **C1** — `steps/revue-commun.md` existe et porte les quatre titres `##` de la
  Portée 1, dans l'ordre — en **sous-suite** des titres du fichier, jamais en
  égalité de liste : SKILL-243 et SKILL-244 y ajoutent des sections. *Mutation :
  renommer un titre → rouge.*
- **C2** — chacune des deux commandes porte un bloc `bash` qui résout
  `'steps','revue-commun.md'` par `homedir()` (`bashBlockContaining`). *Mutation :
  retirer la ligne de l'une → rouge.*
- **C3** — chaque renvoi `steps/revue-commun.md`, § `<titre>` des deux commandes
  nomme un titre qui existe dans le fichier commun (extraction des renvois par
  motif, résolution contre les titres). *Mutation : renvoyer à « § Les écrans » →
  rouge.*
- **C4** — aucune des deux commandes ne renvoie plus à l'autre pour les quatre
  sujets : `commands/axes-site.md` ne contient plus « `/refonte-ecran`, § Question
  d’entrée » ni « Elle reprend celle de `/refonte-ecran` », et sa phrase « Le mode
  réutilise ce que `/refonte-ecran` livre déjà » ne nomme plus la barrière ; dans
  l'autre sens, `commands/refonte-ecran.md` ne renvoie à `commands/axes-site.md`
  que pour les trois sections de D2 (chaque renvoi à `axes-site.md` porte l'un de
  leurs titres). *Mutation : remettre « Elle reprend celle de `/refonte-ecran` »,
  ou « la barrière des relecteurs vierges » dans la phrase « Le mode réutilise » →
  rouge.*
- **C5** — les quatre régimes ne sont écrits qu'une fois : la phrase du régime 1
  (« liste proposée **est** celle que la règle du site déclare ») figure dans le
  fichier commun et dans aucune des deux commandes ; idem pour la phrase de la
  production explicite de la puce d'accès. *Mutation : recopier le régime 1 dans
  `commands/refonte-ecran.md` → rouge.*
- **C6** — l'en-tête déclare chaque trou que le fichier emploie (motif `<[A-Z_]+>`
  hors blocs de code). *Mutation : employer un trou non déclaré → rouge.*
- **C7** — généricité : aucun nom propre au projet d'origine hors d'une ligne
  marquée « exemple », sur le modèle du test 12 de `refonte-ecran-coherence`
  (même liste de noms interdits, lue de ce test ou recopiée avec un commentaire qui
  le cite). *Mutation : écrire « whereismycard » hors d'une ligne d'exemple →
  rouge.*
- **C8** — chacune des deux commandes dit lire le fichier commun **en entier, une
  fois, à la question d'entrée** (la phrase qui nomme aussi le fichier des
  gabarits). *Mutation : retirer le fichier commun de cette phrase dans l'une →
  rouge.*

Tests existants : ré-ancrés selon la Portée 4, assertions inchangées sauf
reformulation D3 (mutation rejouée). `commands-shape-coherence` R2 et
`skill-size-ceiling-coherence` S5 restent verts après les Portées 6 et 7.

## Vérification

Depuis le worktree du ticket (après `npm install`, préalable explicite de
`claude-config`) :

```bash
npx vitest run revue-commun-coherence refonte-ecran-coherence axes-site-coherence commands-shape-coherence skill-size-ceiling
npm test
```

Les deux en code 0. Puis, constat du déplacement, un fichier par commande :
`grep -c "ne fournit plus les écrans" commands/refonte-ecran.md` rend `0` ;
`grep -c "ne fournit plus les écrans" steps/revue-commun.md` rend `1`.

## Challenge

Dosage cas 1 (un challenger, lentilles archi + sceptique combinées), 2026-11-20.
Toutes les issues ci-dessous sont des **précos non contestées** : l'utilisateur a
tranché les items « À trancher » et « À regarder » du lot, aucun ne portait sur ce
ticket.

1. *Portée 1 / D3 — le texte n'est pas séparable verbatim.* **Révisée** : D3
   autorise la coupe des phrases mixtes et la réécriture des renvois internes,
   listées au commit.
2. *Portée 1.3 — renvois internes « § Phase 0 », « en fin de puce ».* **Révisée** :
   réécrits en « la phase 0 de `/refonte-ecran` ».
3. *Portée 1.4 — régimes propres à `/refonte-ecran`.* **Révisée** : « la règle du
   site » est celle que la commande désigne ; régime 2 conditionnel ; la suite
   `regles-et-choix.md` du régime 4 reste dans `/refonte-ecran`.
4. *Portée 1 — `<EMPLACEMENT_REGLES>` non déclaré.* **Révisée** : déclaré, liste
   constatée sur le fichier écrit.
5. *Portée 1 — apostrophe des titres.* **Révisée** : ’ typographique, C3 exact.
6. *Portée 2 — « ci-dessous », « se recalcule déjà ».* **Révisée** : réécrits, et
   grep de constat des renvois de position.
7. *Portée 8 — grep incomplet (SKILL-205 D7, SKILL-223 D1).* **Révisée** : les deux
   clauses nommées, grep par nom de sujet.
8. *D2 — justification inexacte.* **Révisée** : trois sections, trois moments, la
   conclusion maintenue.
9. *Hors-scope — tickets voisins non bloqués.* **Révisée** : ils se maturent contre
   l'état livré ici.
10. *Tests C4 trop étroit.* **Révisée** : « Le mode réutilise » et le sens inverse.
11. *Tests — généricité du fichier commun.* **Révisée** : C7.
12. *Tests — consigne de lecture non gardée.* **Révisée** : C8.
13. *Tests C1 en égalité de liste.* **Révisée** : sous-suite.
14. *Vérification — sortie de `grep -c` à deux fichiers.* **Révisée** : un grep par
    fichier.
15. *Lot — le gabarit 3 reste le point de couplage.* **Défendue** : la synthèse est
    déjà lue par les fondations via leur puce de lecture, que SKILL-243 et
    SKILL-244 mettent à jour ; la déplacer est un ticket plus gros, nommé en
    Hors-scope.
