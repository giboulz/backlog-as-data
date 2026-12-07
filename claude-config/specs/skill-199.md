---
id: SKILL-199
title: Skill de refonte d'écran : principes, maquette, relecteurs vierges, règle et registre
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-10-25
---

# SKILL-199

## Problème

La refonte de la page de deck de whereismycard (octobre 2026) a suivi une
démarche qui a bien marché et que l'utilisateur veut rejouer : sur d'autres
écrans du même site (liste des decks d'un utilisateur, decks publics, packages…)
et sur d'autres projets. Aujourd'hui, elle n'existe que dans une conversation et
dans des fichiers du dépôt whereismycard. Rien ne la rend rejouable ailleurs.

**La démarche visée**, en phases. Chacune se termine par un **arrêt où
l'utilisateur tranche**, et le skill ne passe jamais seul à la suivante.

| Phase | Contenu | Arrêt |
|---|---|---|
| 0. État des lieux | captures de l'existant sur les écrans de référence ; mesures (premier élément utile à X px, hauteur totale) | — |
| 1. Relecture de l'existant | relecteurs vierges sur la prod, avec des rôles propres à chacun ; synthèse par thème | l'utilisateur lit la synthèse |
| 2. Principes | tirés de la relecture et des principes déjà écrits du site | principe par principe |
| 3. Maquette | maquette globale, avec des mini-maquettes par bloc si l'écran est gros | l'utilisateur accepte |
| 3.5 Conformité | chaque principe et chaque décision confrontés à la maquette | écarts corrigés |
| 4. Relecture de la maquette | les mêmes rôles, sur la maquette ; passage groupe par groupe, avec l'avis de l'agent | groupe par groupe |
| 5. Recap | maquette mise à jour ; **règle** de l'écran (le quoi, vivant, injecté) et **registre des décisions** (le pourquoi, daté, avec ce qui a été refusé) | l'utilisateur valide |

**Mode « audit seul »** : on s'arrête après la phase 2. On n'a pas besoin d'un
problème signalé pour lancer le skill ; la page en ressort avec ses principes
écrits, sans refonte.

**La phase 3.5 est née d'un raté.** Un panneau latéral de diff est passé sans
qu'on le voie, de la v1 de la maquette jusqu'à la v2. Le relecteur de conformité
l'avait écarté comme question ouverte.

**Hiérarchie des principes.** Le skill lit et alimente trois niveaux de règles :
le site, une famille de fonctionnalités (par exemple tout ce qui affiche des
cartes), puis l'écran. Il propose de remonter un principe au niveau supérieur
quand il se répète. Le modèle est whereismycard depuis le 2026-10-25 :
`.claude/rules/site.md`, `cartes.md` et `deck-page.md`, avec des numéros de
principe figés (on ne renumérote jamais, des specs les citent).

**Matériau à reprendre**, dans whereismycard (`design-preview/revues/`) :
- `METHODE.md` : la méthode, les 7 rôles de relecteurs, comment l'adapter à une
  autre page ;
- `deck-page-2026-10-20/consignes-relecteurs.md` et `brief-relecteurs.md` ;
- `deck-page-2026-10-20/outils/captures.mjs` : captures Playwright sur les
  écrans de référence ;
- `deck-page-2026-10-20/outils/maquette-v2/` : l'outil intégré à la maquette
  (bascule d'écran et de lecteur, mesure de la première carte, échelle) ;
- `deck-page-2026-10-20/decisions.md` : le gabarit du registre.

**Paramètres d'un projet à l'autre** :
- l'écran visé ;
- les écrans de référence ;
- les références du domaine à comparer (Moxfield et Archidekt pour
  whereismycard) ;
- l'emplacement des règles du projet ;
- les données réelles à brancher dans la maquette.

**Leçons à porter** :
- mesurer plutôt qu'estimer ;
- maquettes sur données réelles ;
- montrer plutôt que décrire ;
- challenger avant d'accepter, pas après ;
- toujours confronter la maquette aux décisions.

## Décision

**D1 — Un skill global, `/refonte-ecran`.** Fichier `commands/refonte-ecran.md`.
Il est générique : aucun projet n'y est écrit en dur, whereismycard n'y apparaît
que comme **exemple**. Deux modes :

- `/refonte-ecran <écran>` : les phases 0 à 5 ;
- `/refonte-ecran <écran> --audit` : les phases 0 à 2, puis le récap de fin
  (règle de l'écran avec ses seuls principes, registre). Aucune maquette.

Un drapeau inconnu ou un argument manquant fait échouer l'invocation avec la
ligne d'usage. Le skill ne devine jamais l'écran visé.

**D2 — Les phases sont celles du § Problème, et chaque arrêt est un vrai arrêt.**
Le skill porte le tableau des phases (0, 1, 2, 3, 3.5, 4, 5) avec, pour chacune,
son contenu, son livrable et son arrêt. À chaque arrêt, le skill rend la main
et **ne passe jamais seul à la phase suivante** : seule une réponse de
l'utilisateur la lance. La phase 0 n'a pas d'arrêt propre ; elle est précédée
d'**une seule question d'entrée** (D3).

> ⚠️ **Supersédé par SKILL-201** : `parametres.md` s'écrit dans `<DOSSIER_ORCHESTRATION>`, un dossier frère du dossier de revue, et non plus dans « le dossier de la revue ».

> ⚠️ **Supersédé par SKILL-200** pour les écrans de référence : quand la règle du site en déclare, la liste proposée est celle de la règle, entière, et non celle d'une revue précédente.

**D3 — Les paramètres et la liste des relecteurs se valident avant la phase 0.**
Avant toute capture, le skill présente en un bloc les cinq paramètres du
§ Problème (écran visé, écrans de référence, références du domaine, emplacement
des règles, données réelles), le **dossier des revues** du projet, et la
**liste des relecteurs** retenue (D4). Il propose des valeurs : celles d'une
revue précédente du même projet si le dossier des revues en contient une,
sinon ce que le dépôt montre. Puis il attend la réponse. C'est la leçon de la
méthode d'origine : on se met d'accord sur les relecteurs **avant** de les
lancer. Les paramètres retenus sont écrits dans `parametres.md`, dans le dossier
de la revue.

> ⚠️ **Supersédé par SKILL-243** pour le rôle 7 : « testeur par tâches » devient « inspection par parcours » (*cognitive walkthrough*), ses profils et tâches dérivés de la fiche d’objectif validée à la question d’entrée ; les sept rôles et ceux qui lisent les règles ne changent pas.

**D4 — Les sept rôles de relecteurs, et ce qui les adapte.** Les rôles sont
ceux de la méthode d'origine : 1 regard vierge, 2 recherche, 3 conformité,
4 avocat du diable, 5 et 6 concurrents, 7 testeur par tâches. Seuls 3 et 4
lisent les règles. Ce qui change d'un écran à l'autre : les concurrents, les
profils et tâches du testeur, la liste fixe des thèmes du format de rendu, le
domaine de la recherche. Sans règle écrite à aucun des trois niveaux (D7), les
rôles 3 et 4 sont retirés et la liste le dit. Sans référence du domaine, les
rôles 5 et 6 sont retirés. Les mêmes rôles relisent la prod en phase 1 et la
maquette en phase 4.

**D5 — La barrière des relecteurs vierges.** Pour rester vierges, les
relecteurs travaillent depuis un **dossier de revue hors de tout dépôt**,
sous le dossier temporaire du système (`os.tmpdir()`) :
`<tmp>/refonte-<écran>-<AAAA-MM-JJ>/`. Il contient les captures communes, la
copie des maquettes, `regles-et-choix.md` (lu par les seuls rôles 3 et 4), et le
brief commun. Raison écrite dans la méthode d'origine : une règle dont les
`paths:` couvrent la maquette s'injecterait chez un relecteur censé être vierge.
Le prompt d'un relecteur ne contient rien de la conversation (ni résumé, ni
intention, ni « où regarder ») : le gabarit de consignes, le chemin du dossier,
son rôle. Les relecteurs sont des agents `general-purpose`, lancés **tous dans un
seul message**, en arrière-plan. Chacun utilise son propre Playwright en Node,
jamais un panneau de navigateur partagé, et **n'accepte aucune bannière de
cookies**. Chacun écrit son rapport dans `retours/<n>-<rôle>.md` du dossier de
revue et répond en 5 lignes au plus.

**D6 — La phase 3.5 n'admet pas de « question ouverte ».** Elle est née d'un
raté (§ Problème). Un agent de conformité vierge, avec le rôle 3, confronte la
maquette à **chaque** principe et à **chaque** décision actée. Chaque ligne de
son tableau final prend un statut parmi quatre : respecté, partiel, violé,
absent. Il n'y a pas de cinquième statut : un point qu'il ne sait pas trancher
est « partiel », avec ce qui manque. Le skill corrige ensuite chaque écart dans
la maquette et rend à l'utilisateur la liste des écarts et de leurs
corrections.

**D7 — Trois niveaux de règles, numéros figés.** Le skill lit et alimente trois
niveaux de règles, dans l'emplacement des règles du projet (D3) : le site, une
famille de fonctionnalités, l'écran. En phase 2, il lit les trois niveaux qui
existent avant de proposer un principe. En phase 5, il **propose** de remonter
d'un niveau un principe qui figure déjà, en substance, dans une autre règle du
même niveau ; l'utilisateur tranche. Les principes portent des numéros
**figés** : on ne renumérote jamais, et un nouveau principe prend le numéro
libre suivant **sur l'ensemble des règles du projet**, constaté au moment de
l'écrire (grep des `P<n>` dans l'emplacement des règles), jamais retenu
d'avance.

**D8 — Règle et registre : le quoi et le pourquoi, séparés.** En phase 5 :

- la **règle** de l'écran (`<emplacement des règles>/<écran>.md`) porte le
  quoi, vivant : des `paths:` qui l'injectent sur les fichiers de l'écran, les
  principes numérotés, les décisions en vigueur, les acquis à protéger. Le
  skill propose les `paths:` d'après les fichiers que le dépôt montre ;
  l'utilisateur les valide ;
- le **registre** (`decisions.md`, dans le dossier de la revue du dépôt) porte
  le pourquoi, daté : par groupe, ✅ acté · ❌ refusé · 🔎 à constater · 🎫 ticket
  à part, et ce qui a été **refusé**, avec sa raison.

Le skill **n'ouvre aucun ticket** : les 🎫 sont notés, la décision d'ouvrir
reste à l'utilisateur.

**D9 — La trace dans le dépôt du projet.** Le dossier temporaire de D5 sert au
travail. Ce qui reste est copié dans le dossier des revues du projet,
`<dossier des revues>/<écran>-<AAAA-MM-JJ>/` : `parametres.md`, le brief, les
consignes données, `retours/`, `synthese.md`, `decisions.md`, les captures
communes en JPEG, `mesures.json`, la configuration du script de captures. Les
captures que chaque relecteur fait pour lui-même ne sont **pas** copiées : la
méthode d'origine les a mesurées à environ 100 Mo pour sept relecteurs. Le
skill ne commite pas : la trace est laissée en arbre de travail, et le récap la
liste.

**D10 — Les gabarits vivent dans `steps/`, le script dans `tools/`.**

- `steps/refonte-ecran-gabarits.md` porte les gabarits que le skill remplit :
  le brief commun avec son format de rendu obligatoire, les consignes des sept
  rôles, `synthese.md`, `decisions.md`, et les exigences de l'outil intégré à
  la maquette (bascule d'écran et de lecteur, mesure du premier élément utile,
  échelle). Ils sont repris du matériau whereismycard, rendus génériques :
  plus de Beorn, de Moxfield ni de chemin `D:/`, mais des trous nommés.
  `steps/` plutôt que `docs/` : le skill les lit au cours de son déroulé, et
  `docs/` est réservé à ce qui n'y est jamais nécessaire.
- `tools/refonte-ecran/captures.mjs` est le script de captures, générique,
  piloté par un fichier JSON : URL, écrans de référence (nom, largeur, hauteur),
  états à capturer (suite d'actions : clic, défilement vers un sélecteur),
  sélecteur du **premier élément utile**, dossier de sortie. Il écrit les
  captures et `mesures.json` : pour chaque écran, la position du premier
  élément utile en px et la hauteur totale de la page. Playwright est résolu
  depuis le `node_modules` du **projet** (chemin passé en argument), comme dans
  le script d'origine : `claude-config` ne l'installe pas. Le module exporte
  ses parties pures (validation de la configuration, plan des captures et de
  leurs noms), testables sans navigateur ; le lancement de Playwright n'a lieu
  que dans le point d'entrée.

**D11 — Les leçons sont des consignes, pas un paragraphe.** Les cinq leçons du
§ Problème sont écrites au point du déroulé où elles s'appliquent :

- mesurer plutôt qu'estimer → les hauteurs et positions du skill viennent de
  `mesures.json` ou d'une mesure sur la maquette, jamais d'une estimation ;
- maquettes sur données réelles → précondition de la phase 3 : les données du
  paramètre « données réelles » ;
- montrer plutôt que décrire → chaque proposition de la phase 3 se fait par une
  maquette ou une mini-maquette, pas par une description ;
- challenger avant d'accepter → le passage groupe par groupe (phase 4) rend
  l'avis de l'agent, contre un relecteur s'il le faut, **avant** que
  l'utilisateur acte ;
- confronter la maquette aux décisions → la phase 3.5 (D6).

## Portée

1. **`commands/refonte-ecran.md`** (nouveau) : le skill de D1 à D11. Il porte :
   les arguments et la ligne d'usage ; la question d'entrée (D3) ; le tableau
   des phases et la règle des arrêts (D2) ; la barrière et le lancement des
   relecteurs (D5) ; la conduite de chaque phase ; la règle de numérotation
   (D7) ; la règle et le registre (D8) ; la trace (D9) ; le renvoi aux
   gabarits et au script (D10) ; les leçons à leur point d'application (D11) ;
   un récap de fin. Les chemins se résolvent par `homedir()` (ex.
   `node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','refonte-ecran-gabarits.md'))"`),
   jamais par un `~/` littéral : c'est le contrôle D2 de
   `__tests__/commands-shape-coherence.test.js`.
2. **`steps/refonte-ecran-gabarits.md`** (nouveau) : les gabarits de D10. Les
   trous suivent la convention `<MAJUSCULES>` du dépôt et chacun est déclaré
   dans une liste de substitutions en tête du fichier : le contrôle F3 du même
   test l'exige.
3. **`tools/refonte-ecran/captures.mjs`** (nouveau) : le script de D10. Exports
   purs : `validerConfig(config)`, qui rend la liste des erreurs (vide si la
   configuration est valide), et `planCaptures(config)`, qui rend la liste
   ordonnée `{ ecran, etat, fichier }`. Le point d'entrée
   (`node captures.mjs <config.json> <racine du projet>`) ne lance Playwright
   qu'après une validation sans erreur. Une configuration invalide, un argument
   manquant ou superflu : sortie en code non nul, sans capture.
4. **`__tests__/skill-size-ceiling-coherence.test.js`** : `PLAFOND_STEPS` est
   rehaussé de la taille de `steps/refonte-ecran-gabarits.md`. Il se mesure par
   `npx vitest run skill-size-ceiling` **après** rédaction définitive, marge
   nulle, avec le commentaire daté que portent les rehaussements précédents. La
   valeur ne se fixe pas dans cette spec : elle dépend du texte final, et un
   autre ticket peut toucher `steps/` d'ici là (contrôle 6). Aucun ticket
   `todo` ou `wip` ne cite `PLAFOND_STEPS` à la maturation (constat :
   `grep -l PLAFOND_STEPS` sur les specs des tickets `todo`/`wip` de
   `backlog.json`).
5. **`__tests__/refonte-ecran-coherence.test.js`** (nouveau) : les tests de
   prose du § Tests.
6. **`__tests__/refonte-ecran-captures-coherence.test.js`** (nouveau) : les
   tests du script du § Tests. Le suffixe `-coherence` est requis :
   `__tests__/test-selection-coherence.test.js` (SKILL-65 D2) restreint le
   pipeline de `/send` à `__tests__/**/*-coherence.test.{js,ts}` (corrigé sur
   place le 2026-11-01, escalade E1 finding 9).

Rien d'autre n'est touché : ni `CLAUDE.md`, ni un autre skill, ni whereismycard.

## Hors-scope

- **whereismycard** : son `METHODE.md`, ses règles et sa revue de la page de
  deck restent tels quels. Remplacer `METHODE.md` par un renvoi au skill est un
  ticket de ce dépôt-là, à ouvrir s'il le faut.
- **Un outil de maquette générique.** La maquette dépend trop de l'écran et des
  données. Le gabarit de D10 en écrit les **exigences** ; l'outil
  `maquette-v2/` de whereismycard est cité comme exemple, pas repris.
- **L'ouverture des tickets de la refonte** : le skill note les 🎫, il ne les
  ouvre pas (D8).
- **Le commit de la trace** : le skill ne commite pas (D9).
- **Un mode parallèle sur plusieurs écrans** : un écran par invocation.

## Tests

**`__tests__/refonte-ecran-coherence.test.js`** — chaque test documente en
commentaire la mutation qui le fait rougir, comme les autres tests du dépôt.

1. `commands/refonte-ecran.md` existe et son tableau des phases a une ligne par
   phase 0, 1, 2, 3, 3.5, 4 et 5, chacune avec une colonne d'arrêt.
   Mutation : retirer la ligne 3.5 → rouge.
2. Le skill énonce qu'il ne passe jamais seul à la phase suivante (D2).
   Mutation : retirer la phrase → rouge.
3. Le mode `--audit` est déclaré, et le skill dit qu'il s'arrête après la
   phase 2. Mutation : remplacer « phase 2 » par « phase 3 » dans cette
   clause → rouge.
4. Les sept rôles sont nommés, et seuls les rôles 3 et 4 sont marqués comme
   lisant les règles. Mutation : marquer le rôle 1 comme lisant les règles →
   rouge.
5. La barrière : le dossier de revue est résolu sous `os.tmpdir()`, et le skill
   dit pourquoi il est hors de tout dépôt. Mutation : remplacer `os.tmpdir()`
   par un chemin du projet → rouge.
6. Les relecteurs sont lancés dans un seul message ; le skill interdit le
   panneau de navigateur partagé et l'acceptation d'une bannière de cookies.
   Une mutation par clause → rouge.
7. La phase 3.5 énumère les quatre statuts, et dit qu'il n'y en a pas de
   cinquième. Mutation : ajouter « question ouverte » aux statuts → rouge.
8. La numérotation des principes est figée et le prochain numéro se constate
   sur l'ensemble des règles du projet (D7). Mutation : retirer « on ne
   renumérote jamais » → rouge.
9. Le skill dit qu'il n'ouvre aucun ticket et ne commite pas (D8, D9).
   Une mutation par clause → rouge.
10. Chaque chemin de `steps/` ou de `tools/` cité par le skill existe dans le
    dépôt. Mutation : renommer le gabarit → rouge.
11. `steps/refonte-ecran-gabarits.md` porte les cinq gabarits de D10 (brief et
    format de rendu, consignes des sept rôles, synthèse, registre, exigences de
    l'outil de maquette), un titre par gabarit. Mutation : retirer le titre du
    registre → rouge.
12. Aucun nom propre au projet d'origine ne subsiste dans le skill ni dans les
    gabarits hors de leur marquage comme exemple : ni `D:/`, ni `Beorn`, ni
    `deck-review`. Mutation : réintroduire `D:/tmp/deck-review` dans un
    gabarit → rouge.

**`__tests__/refonte-ecran-captures-coherence.test.js`** :

1. `validerConfig` rend une liste vide pour une configuration complète.
2. `validerConfig` rend une erreur nommée pour chaque champ requis manquant
   (URL, écrans, sélecteur du premier élément utile, dossier de sortie), un
   cas par champ.
3. `validerConfig` rejette un écran à largeur ou hauteur non entière ou nulle,
   et deux écrans de même nom.
4. `validerConfig` rejette une action d'état inconnue (ni clic, ni
   défilement).
5. `planCaptures` rend, pour 2 écrans et 2 états, 4 entrées, ordonnées écran
   par écran puis état par état, avec des noms de fichier préfixés par un
   numéro à deux chiffres et uniques.
6. Le point d'entrée sort en code non nul, sans lancer Playwright, sur une
   configuration invalide, sur un argument manquant et sur un argument
   superflu (processus enfant ; une racine de projet sans `node_modules`
   prouve que Playwright n'est pas chargé).

Tests rouges avant implémentation : les fichiers visés n'existent pas.

## Vérification

1. `npm test` dans le worktree de `claude-config` (après `npm install`, que
   `CLAUDE.md` désigne comme préalable explicite dans ses worktrees) : la suite
   complète passe, dont `commands-shape-coherence` (qui scanne `commands/` et
   `steps/` récursivement, et exige que le nouveau `steps/*.md` soit déclaré
   dans `STEPS_EXCEPTIONS` — `STEPS_REFONTE` ; corrigé sur place le
   2026-11-01, escalade E1 finding 9) et
   `skill-size-ceiling` avec le `PLAFOND_STEPS` rehaussé.
2. `node --check tools/refonte-ecran/captures.mjs` passe.
3. **À vérifier au premier usage, hors cycle** : lancer le script de captures
   sur un écran réel d'un projet doté de Playwright (whereismycard, par
   exemple), et constater que les captures et `mesures.json` sont produits. Le
   cycle ne le peut pas : `claude-config` n'a pas Playwright.

## Escalades (D10)

### E1 (finding 9) — le fichier de test du script nommé par la spec sort du filet de `/send`
→ Traitée sur place (2026-11-01).

- **Finding** : n° 9 du registre de revue du 2026-10-26, type E1.
- **Ce que la gate a trouvé** : la spec nomme le fichier de test du script
  `__tests__/refonte-ecran-captures.test.js`, au § Portée (point 6) et au
  § Tests. Le fichier livré s'appelle
  `__tests__/refonte-ecran-captures-coherence.test.js`, et la spec n'a pas été
  mise à jour. Raison du renommage : `__tests__/test-selection-coherence.test.js`
  (SKILL-65 D2) impose que le pipeline de `/send` ne joue que
  `__tests__/**/*-coherence.test.{js,ts}`. Sous le nom de la spec, ce test
  serait rouge et le fichier sortirait du filet.
- **Pourquoi l'implémenteur ne pouvait pas le corriger** : la seule correction
  consiste à éditer la spec, c'est-à-dire le contrat. Renommer le fichier pour
  coller à la spec le mettrait hors du filet de `/send` et ferait rougir
  `test-selection-coherence`.
- **Issues possibles, non tranchées** :
  - re-maturer : remplacer les deux mentions par
    `refonte-ecran-captures-coherence.test.js` ;
  - ou admettre l'écart tel quel. Le motif est écrit dans l'en-tête du fichier
    de test et dans le message de commit.
- **Diagnostic de méthode** : clause fausse de la spec. Contrôle **5** (ouvrir
  le dépôt que la spec vise) : la convention de nommage `-coherence` se
  constate dans `__tests__/test-selection-coherence.test.js`. Même cause pour
  un autre écart de la même maturation, déclaré par l'implémenteur en première
  passe : le § Vérification annonçait `commands-shape-coherence` « sans
  action », alors qu'il exige de déclarer tout nouveau `steps/*.md` dans
  `STEPS_EXCEPTIONS`.
