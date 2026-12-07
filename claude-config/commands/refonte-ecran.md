# /refonte-ecran <écran> [--audit | --controle | --maquette <fichier>] — refondre un écran avec des relecteurs vierges, une maquette, une règle et un registre

Invoqué **à la main**, sur un écran d’un projet : la page d’un deck, une liste, un
tableau de bord. Le skill mène une démarche en phases ; chacune se termine par un
**arrêt où l’utilisateur tranche**, et il ne passe jamais seul à la suivante. On
n’a pas besoin d’un problème signalé pour le lancer : avec `--audit`, il s’arrête
après les principes et l’écran en ressort avec sa règle écrite, sans refonte.

Ce skill est **générique** (comme `/mature` et `/improve-skill`) : il tourne dans
le projet courant et n’écrit aucun fait projet en dur. Un projet n’y figure que
comme **exemple**, dit tel. La démarche vient de la refonte de la page de deck de
whereismycard (exemple : octobre 2026, méthode, consignes et registre dans son
`design-preview/revues/`).

---

## Arguments

- `/refonte-ecran <écran>` : les phases 0 à 5.
- `/refonte-ecran <écran> --audit` : les phases 0 à 2, puis le récap de fin ; le
  skill s’arrête après la phase 2 et ne dessine aucune maquette.
- `/refonte-ecran <écran> --controle` : après livraison, le contrôle de la page livrée
  (§ Mode --controle) ; aucune des phases 0 à 5. Exclusif de `--audit`.
- `/refonte-ecran <écran> --maquette <fichier>` : la relecture d’une maquette déjà faite
  (§ Mode --maquette). `<fichier>` est le chemin de la maquette, relatif à la racine du
  projet ; aucune des phases 0 à 5 n’est jouée. Les trois drapeaux sont exclusifs deux à
  deux.

Le skill ne devine jamais l’écran visé. Écran absent, drapeau inconnu, argument
superflu, `--maquette` sans fichier ou plus d’un des trois drapeaux : **stopper**, sans
rien créer, et afficher
```
✗ Usage : /refonte-ecran <écran> [--audit | --controle | --maquette <fichier>]
```

**Substitutions** — les trous que TOI, orchestrateur, résous avant d’exécuter une
commande : `<ECRAN>` l’écran passé en argument, sous forme de nom de fichier
(minuscules, sans espace) ; `<DATE>` la date du jour (AAAA-MM-JJ) ;
`<DOSSIER_REVUE>` le dossier de revue de la barrière (§ Les relecteurs) ;
`<DOSSIER_ORCHESTRATION>` son dossier frère, pour ce que seul l’orchestrateur
lit (§ Les relecteurs) ; `<DOSSIER_TRACE>` le dossier des revues du projet (§ Question d’entrée) ;
`<AAAA-MM-JJ>` la date d’une passe de fondations de `/axes-site`, dans le nom de son
dossier de trace (§ Question d’entrée) ;
`<EMPLACEMENT_REGLES>` le dossier des règles du projet ; `<RACINE_PROJET>` la
racine du projet ; `<OBJET>` ce que les relecteurs relisent (« la page existante »
en phase 1, « la maquette » en phase 4) ; `<NOTE_ACCES>` la note d’accès des gabarits,
vide, ou la phrase « site derrière connexion : tâches et mesures sur captures » sur une
page derrière connexion (état de session ou navigateur de l’utilisateur) en phase 1
(§ Phase 1). Les gabarits de
`steps/refonte-ecran-gabarits.md` ont leurs propres trous, déclarés en tête de ce
fichier-là.

**Les gabarits et le script.** Les gabarits vivent dans
`steps/refonte-ecran-gabarits.md`, le socle que ce skill partage avec `/axes-site`
(la barrière et le lancement des relecteurs, l’accès au site, les écrans de référence)
dans `steps/revue-commun.md`, le script de captures dans
`tools/refonte-ecran/captures.mjs`. Le script des numéros de principe est celui de
`/axes-site` : `tools/axes-site/regles.mjs` (§ Les règles). Résous leurs chemins
absolus par `homedir()`, jamais par un `~/` littéral :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','refonte-ecran-gabarits.md'))"
node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','revue-commun.md'))"
node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','refonte-ecran','captures.mjs'))"
node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','axes-site','regles.mjs'))"
```

Lis le fichier des gabarits et `steps/revue-commun.md`, chacun en entier et une seule
fois, à la question d’entrée ; reviens au premier à chaque phase qui remplit un gabarit.

---

## Mode --controle

Avec `--controle`, **aucune des phases 0 à 5 n’est jouée** : le mode a son propre
déroulé, écrit dans `steps/refonte-ecran-controle.md`. Lis ce fichier **seulement**
quand le drapeau est passé, en entier et une seule fois, avant la question d’entrée du
mode. Son chemin absolu se résout par `homedir()`, jamais par un `~/` littéral :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','refonte-ecran-controle.md'))"
```

Fichier illisible : **stopper** et le dire, sans rien créer et sans jouer une phase à sa
place. Le mode cite § Les relecteurs et § Phase 0 de cette commande sans les recopier.

---

## Mode --maquette

Avec `--maquette <fichier>`, **aucune des phases 0 à 5 n’est jouée** : le mode relit une
maquette qui existe déjà, avec son propre déroulé, écrit dans
`steps/refonte-ecran-maquette.md`. Lis ce fichier **seulement** quand le drapeau est passé,
en entier et une seule fois, avant la question d’entrée du mode. Son chemin absolu se
résout par `homedir()`, jamais par un `~/` littéral :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','refonte-ecran-maquette.md'))"
```

Fichier illisible : **stopper** et le dire, sans rien créer et sans jouer une phase à sa
place. Le mode cite, sans les recopier :

- § Les relecteurs, « Le lancement » compris, pour les compléments marque ;
- § Les règles ;
- § Question d’entrée ;
- § Phase 0 ;
- § Phase 3.5, pour les repères `[C<n>]` ;
- § Phase 4 : les captures de la maquette, les marques 🔎 et 🎫, « hors périmètre » ;
- § Phase 5, pour les `paths:` d’une règle créée et « les décisions en vigueur ».

---

## Les phases

| Phase | Contenu | Livrable | Arrêt |
|---|---|---|---|
| 0 | État des lieux : captures de l’existant sur les écrans de référence, mesures | `captures/`, `mesures.json` | — (précédée de la question d’entrée, qui attend sa réponse) |
| 1 | Relecture de l’existant : relecteurs vierges sur la prod, un rôle chacun, synthèse par thème | `<DOSSIER_ORCHESTRATION>/retours/existant/`, `synthese-existant.md` | l’utilisateur lit la synthèse |
| 2 | Principes : tirés de la relecture et des règles déjà écrites | principes proposés | principe par principe, puis la décision d’ampleur |
| 3 | Maquette : globale, avec une mini-maquette par bloc si l’écran est gros | la maquette | l’utilisateur accepte la maquette |
| 3.5 | Conformité : deux agents de conformité confrontent à la maquette chaque principe, chaque décision et chaque acquis | deux tableaux de conformité | les écarts sont corrigés, l’utilisateur lit la liste |
| 4 | Relecture de la maquette : les mêmes rôles, puis passage groupe par groupe avec l’avis de l’agent | `retours/`, `synthese.md` | groupe par groupe |
| 5 | Recap : maquette mise à jour, règle de l’écran, registre des décisions | règle, `decisions.md` | l’utilisateur valide |

**Règle des arrêts.** À chaque arrêt du tableau, le skill rend la main et ne passe
jamais seul à la phase suivante : seule une réponse de l’utilisateur la lance. Un
silence, un « ok » sur autre chose ou un enchaînement qui semble évident ne sont
pas une réponse. Le groupe suivant, le principe suivant, la phase suivante ne se
présentent pas dans le même message que celui qui rend la main.

---

## Les relecteurs

Huit rôles ; la liste retenue se valide **avant** la phase 0 (§ Question d’entrée).
Leurs consignes sont dans `steps/refonte-ecran-gabarits.md`, gabarit 2. Les mêmes
rôles relisent la prod en phase 1 et la maquette en phase 4.

| # | Rôle | Lit les règles ? | But |
|---|---|---|---|
| 1 | **Regard vierge** | ⛔ non | ce qui est bien, ce qu’il faut améliorer, des axes précis : les défauts qu’on ne voit plus |
| 2 | **Recherche** | ⛔ non | les bonnes pratiques du domaine d’abord, sources à l’appui ; la maquette ensuite |
| 3 | **Conformité** | ✅ oui | l’écran applique-t-il nos principes et décisions ? il mesure, il ne juge pas les règles |
| 4 | **Avocat du diable** | ✅ oui | challenger les règles elles-mêmes : contradictions, rigidités, paris risqués |
| 5 | **Concurrent A** | ⛔ non | comparer à une référence du domaine : ce qu’elle fait mieux et qui s’applique, jamais « pour lui ressembler » |
| 6 | **Concurrent B** | ⛔ non | idem, avec une seconde référence |
| 7 | **Inspection par parcours** | ⛔ non | les tâches de la fiche, étape par étape : le seul qui teste un parcours |
| 8 | **Le doigt et l’accessibilité** | ⛔ non | les cibles tactiles, les noms lus par un lecteur d’écran, la tabulation, les contrastes : il les mesure |

Seuls les rôles 3 et 4 lisent les règles. Ce qui change d’un écran à l’autre : les
concurrents, les profils et tâches du rôle 7, dérivés de la fiche, la liste fixe des
thèmes du format de rendu, le domaine de la recherche. Sans règle écrite à aucun des trois niveaux
(§ Les règles) ni règle de marque retenue, les rôles 3 et 4 sont retirés et la liste le
dit : une marque seule leur donne de quoi lire. Sans référence du
domaine, les rôles 5 et 6 sont retirés et la liste le dit.

Le rôle 8 ne lit aucune règle : il mesure contre les critères d’accessibilité et les cibles
tactiles, et c’est ta synthèse qui rattache un constat à un principe du projet. Il est un
cas à part — dans la refonte complète, le rôle 8 n’est retenu que si la question d’entrée
le retient (il y est proposé, jamais retenu d’office) ; en `--maquette`, il l’est
(§ Mode --maquette).

**La fiche d’objectif et le rôle 1.** La fiche (§ Question d’entrée) va aux rôles 3 et 4
par `regles-et-choix.md` et au rôle 7 par ses tâches ; les rôles 1, 2, 5 et 6 ne la
reçoivent pas. Le rôle 1 répond à l’aveugle, avant tout le reste, à « À quoi sert cet
écran, et pour qui ? » : l’écart entre sa réponse et la fiche est un constat de chaque
synthèse, comme l’écart entre l’impression et la personnalité de la marque.

**La barrière des relecteurs vierges.** Elle est écrite dans `steps/revue-commun.md`,
§ La barrière des relecteurs vierges ; ce qui suit n’en garde que ce qui est propre à
ce skill. Le dossier de revue de `/refonte-ecran` est
`<tmp>/refonte-<projet>-<écran>-<DATE>/`, où `<tmp>` est le dossier temporaire du
système : deux projets, ou deux worktrees, qui refondent un écran du même nom ne
partagent ainsi pas de dossier. Le chemin se résout par :

```bash
node -e "const p=require('path');console.log(p.join(require('os').tmpdir(), 'refonte-' + p.basename(p.resolve(process.argv[1])) + '-' + process.argv[2] + '-' + process.argv[3]))" "<RACINE_PROJET>" "<ECRAN>" "<DATE>"
```

Sa sortie est `<DOSSIER_REVUE>`. Il contient les captures communes, la copie des
maquettes, `regles-et-choix.md` (lu par les seuls rôles 3 et 4), et le brief commun
`brief-relecteurs.md`.

`<DOSSIER_ORCHESTRATION>` est le dossier frère
`<tmp>/refonte-<projet>-<écran>-<DATE>-orchestration/`, résolu par :

```bash
node -e "const p=require('path');console.log(p.join(require('os').tmpdir(), 'refonte-' + p.basename(p.resolve(process.argv[1])) + '-' + process.argv[2] + '-' + process.argv[3] + '-orchestration'))" "<RACINE_PROJET>" "<ECRAN>" "<DATE>"
```

Il contient `parametres.md`, `consignes-relecteurs.md`, les configurations du script de
captures, les synthèses et `decisions.md`.

**Le lancement.** Il suit `steps/revue-commun.md`, § Le lancement des relecteurs. Lis
`steps/refonte-ecran-gabarits.md`, gabarits 1 et 2. Les compléments d’un rôle sont,
selon la phase : le complément marque de son rôle (gabarit 2), quand une règle de marque
est retenue ; le complément 3.5, pour les deux agents de conformité de la phase 3.5
(§ Phase 3.5) ; le complément phase 4, pour les rôles 2, 5 et 6 quand leur acquis de la
phase 1 existe (§ Phase 4). Hors de ces trois cas, le prompt n’en porte aucun.

---

## Les règles : trois niveaux, numéros figés

Le skill lit et alimente trois niveaux de règles, dans `<EMPLACEMENT_REGLES>` : le
site, une famille de fonctionnalités (par exemple tout ce qui affiche des cartes),
l’écran. Exemple, whereismycard : `site.md`, `cartes.md`, `deck-page.md`.

- En phase 2, il lit les trois niveaux qui existent **avant** de proposer un
  principe.
- En phase 2, chaque principe proposé porte un **niveau proposé** (site, famille ou
  écran), avec sa raison ; pour le site, la raison s’appuie sur le critère de
  `commands/axes-site.md`, `## Critère de la règle du site` (§ Phase 2), cité et non
  recopié.
- En phase 5, chaque principe s’écrit dans la règle de son niveau, sauf le site : une
  refonte ne relit qu’un écran et **n’écrit jamais dans la règle du site** (§ Phase 5).
- En phase 5, il **propose de remonter** d’un niveau un principe qui figure déjà,
  en substance, dans une autre règle du même niveau ; l’utilisateur tranche.
- Les principes portent des numéros **figés** (`P1`, `P2`…) : on ne renumérote
  jamais, des specs les citent. Un nouveau principe prend le numéro libre suivant
  sur l’ensemble des règles du projet, rendu au moment de l’écrire par le verbe
  `prochain` du script `tools/axes-site/regles.mjs`
  (`prochain --root <RACINE_PROJET> --regles <EMPLACEMENT_REGLES>`) — jamais retenu
  d’avance, jamais déduit d’un autre numéro lu plus tôt dans la conversation. Le
  verbe lit toutes les copies des règles : le dossier courant, celui de chaque
  worktree (règles non commitées comprises) et la branche d’intégration. Un grep du
  seul dossier courant ne voyait pas la règle qu’une autre refonte, en cours dans un
  autre worktree, venait d’écrire : deux refontes prenaient le même numéro. Le verbe
  `verifier` du même script sort en code non nul sur un doublon de numéro.

Au-dessus du site, un **niveau marque optionnel**, défini dans `commands/axes-site.md`,
`## Le niveau marque`, et cité sans recopie. Quand une règle de marque est retenue
(§ Question d’entrée), il est lu en phase 2 avec les trois niveaux ; il n’est jamais
écrit ; le fichier désigné n’est aucun des trois niveaux.

---

## Question d’entrée

Avant toute capture, présente **en un bloc** :

- l’**écran visé** (l’argument) ;
- les **écrans de référence** : un nom, une largeur, une hauteur chacun, plus
  l’adresse de la page, les états à capturer (une suite de clics et de
  défilements) et le sélecteur du **premier élément utile** de la page. Leur liste
  suit les quatre régimes de `steps/revue-commun.md`, § Les écrans de référence. Le
  régime 4 a ici une suite, que seul ce skill porte : pour un écran retiré de la règle,
  les relecteurs le lisent dans `regles-et-choix.md`, que la phase 1 écrit ;
- les **références du domaine** à comparer (exemple : Moxfield et Archidekt pour un
  site de decks) ;
- l’**emplacement des règles** du projet ;
- les **données réelles** à brancher dans la maquette ;
- le **dossier des revues** du projet, qui devient `<DOSSIER_TRACE>` ;
- la **liste des relecteurs** retenue, avec les rôles retirés et pourquoi, et le rôle 8
  (le doigt et l’accessibilité), proposé ici et jamais retenu d’office ;
- l’**accès** au site, selon `steps/revue-commun.md`, § L’accès au site : public,
  navigateur de l’utilisateur ou état de session, avec l’environnement et le chemin du
  fichier d’un accès par état de session ;
- la **règle de marque** : un chemin de fichier relatif à la racine du projet, ou
  `aucune` (« pas de règle de marque : niveau absent »), selon `## Le niveau marque` de
  `commands/axes-site.md`, dont le refus de placement (arrêt d’anomalie) s’applique ici.
  Elle peut être reprise d’une revue précédente ; elle n’entre pas dans les régimes des
  écrans de référence de `steps/revue-commun.md` ;
- la **fiche d’objectif** de l’écran : l’utilisateur visé, la tâche principale (une
  seule), les tâches secondaires, le signal de réussite (ou « non mesurable
  aujourd’hui »), selon `steps/revue-commun.md`, § La fiche d’objectif et l’usage, avec
  la source de chaque champ ;
- **ce qu’on sait de l’usage** : ce que dit chaque source disponible (statistiques de
  visite, retours d’utilisateurs, demandes de support, pratique de l’utilisateur), ou
  `aucune`, selon le même renvoi. Avec `aucune`, le récap de fin le dit (§ Récap de
  fin) ;
- les **profils et tâches du rôle 7**, dérivés de la fiche (le profil de l’utilisateur
  visé, la tâche principale, puis les secondaires) et **validés** ici, dans la même
  réponse que la fiche.

Propose des valeurs : celles d’une revue précédente du même projet si le dossier
des revues en contient une (son `parametres.md` le plus récent ; la reprise ignore les
dossiers dont le nom contient `-maquette-`, ceux d’une passe `--maquette`), sinon ce que
le dépôt montre. Trois champs font exception : l’**accès** (`steps/revue-commun.md`,
§ L’accès au site), les **écrans de référence** (§ Les écrans de référence du même
fichier) et la **fiche d’objectif**, usage compris : ce que dit chaque source suit la
règle de reprise de la fiche ci-dessous, pas celle de la revue précédente du projet.

La fiche se propose **champ par champ** : chaque champ prend la première source qui le
donne, dans cet ordre : la ligne de l’écran dans la carte la plus récente
(`<DOSSIER_TRACE>/site-<AAAA-MM-JJ>/carte-ecrans.md`, la date la plus grande ; elle ne
donne que la tâche principale, l’utilisateur visé et l’usage se prennent dans le
`parametres.md` du même dossier), le `parametres.md` d’une revue précédente du même
écran, ce que le dépôt montre. Une carte sans colonne « Tâche principale » ne donne rien.
La ligne de la carte qui correspond à l’écran visé n’est pas calculée : propose celle dont
la page correspond à `<ECRAN>`, nomme-la, et l’utilisateur la corrige dans sa réponse. La
question d’entrée affiche la source de chaque champ. Limite acceptée : la carte est une
trace datée, et un projet sans passe de fondations retombe sur la revue précédente.

Puis **attends la réponse** : c’est la leçon de la méthode d’origine,
on se met d’accord sur les relecteurs **avant** de les lancer. Seule la réponse
lance la phase 0.

Si la réponse corrige la règle de marque, la liste des relecteurs se recalcule (règle de
retrait, § Les relecteurs), comme la liste des écrans se recalcule quand elle corrige
l’emplacement des règles (`steps/revue-commun.md`, § Les écrans de référence). Si la
réponse corrige la fiche, les profils et tâches du rôle 7 se recalculent, comme la liste
des relecteurs se recalcule quand la règle de marque change.

Écris les paramètres retenus dans `parametres.md` de `<DOSSIER_ORCHESTRATION>`, fiche
d’objectif et usage compris.

---

## Phase 0 — État des lieux

Crée `<DOSSIER_REVUE>`. Écris la configuration du script de captures (`config.json`
dans `<DOSSIER_ORCHESTRATION>`) d’après `parametres.md` : adresse, écrans, états,
sélecteur du premier élément utile, sortie absolue `<DOSSIER_REVUE>/captures/`. Une
sortie relative se lirait depuis le dossier du fichier de configuration, pas depuis
le répertoire d’où tu lances `node` : elle atterrirait dans `<DOSSIER_ORCHESTRATION>`.
Les captures atterrissent dans `<DOSSIER_REVUE>/captures/`, jamais dans le projet.

Joue le script de captures avec `node`, en lui passant `config.json` puis
`<RACINE_PROJET>` ; il écrit les captures et `mesures.json` : par écran, la
position du premier élément utile et la hauteur totale de la page. Il résout
Playwright depuis le `node_modules` du **projet** : s’il en est absent, dis-le et
arrête-toi, sans rien installer — c’est à l’utilisateur de décider.

**Un accès par état de session.** Quand l’accès retenu est un état de session, la
configuration porte `etatSession` : le chemin du fichier, dans le dossier des
sessions. Le script le contrôle avant de charger Playwright : un fichier absent ou
hors du dossier des sessions le fait sortir en code non nul, en nommant le chemin ;
dis-le et arrête-toi, sans produire le fichier toi-même. Sur chaque page ouverte,
un premier élément utile introuvable écrit un avertissement sur la sortie d’erreur
(écran et état nommés, « session expirée ou page de connexion ? » avec un état de
session) ; le code de sortie ne change pas. Lis cet avertissement : regarde la
capture, et si c’est la page de connexion, arrête-toi et dis-le (arrêt d’anomalie,
non un arrêt de la phase) — ne lance pas les relecteurs sur elle. Les captures de la maquette (phase 4, `file://`) n’en portent pas.

**Un accès par le navigateur de l’utilisateur.** Quand l’accès retenu est le navigateur
de l’utilisateur, `config.json` et le script ne servent pas : tu passes par Claude in
Chrome (outils `mcp__claude-in-chrome__*`), sur la session déjà ouverte de l’utilisateur,
en lecture seule. Le mode a son propre onglet : ouvre-le toi-même (`tabs_create_mcp`),
jamais un onglet que l’utilisateur a déjà ouvert, referme-le à la fin de la phase 0, et
ne redimensionne jamais la fenêtre (une fenêtre redimensionnée gêne ce que
l’utilisateur ou une autre passe y fait). La page hôte est la page de l’adresse
elle-même : ouvre-la, puis remplace son document par un cadre (`iframe`) vers la même
adresse (même origine, la session s’y applique). Le cadre prend la taille de l’écran de
référence, ajusté jusqu’à ce que sa `innerWidth` égale la largeur de l’écran : sans cela,
la barre de défilement du cadre ôte environ 15 px et fait jouer les points de rupture du
palier inférieur. Un écran plus grand que la zone visible de l’onglet est réduit à
l’échelle (`transform: scale`) et ne donne que son premier écran, suffixé `-reduit`
(lisible pour la mise en page, pas pour le texte). Le JavaScript que tu exécutes dans la
page (`javascript_tool`) se borne à poser, dimensionner, réduire et faire défiler le
cadre, et à mesurer : ni `.click()`, ni `fetch`, ni envoi de formulaire, ni écriture de
stockage. Un état ne s’ouvre que par un clic de l’outil `computer` sur un élément qui
n’écrit rien (ouvrir un panneau, déplier, défiler) ; n’accepte aucune bannière ni boîte
de dialogue, et signale dans l’index des captures une bannière qui couvre le cadre.
Capture par l’action `zoom` de `mcp__claude-in-chrome__computer` sur la région du cadre
(jamais `screenshot`, qui prend tout l’onglet et la page hôte), avec `save_to_disk: true`,
qui rend le chemin du fichier, un PNG : copie-le sous `<DOSSIER_REVUE>/captures/`.
L’échelle de chaque capture est la largeur du PNG (`readUInt32BE(16)` sur le fichier)
divisée par la largeur de l’écran, arrondie à deux décimales ; toute échelle différente de
1.00 se note dans l’index des captures (§ Phase 1). Par écran et par état : le premier et le deuxième écran (défilement d’une hauteur d’écran),
jamais pleine page, nommés comme le script (`<n>-<écran>-<état>`) suivis de `-e1` ou
`-e2`, en `.png`. Le script ne tournant pas, il n’écrit pas `mesures.json` : mesure dans
le cadre (position du premier élément utile : `getBoundingClientRect().top` plus le
défilement ; hauteur totale : le plus grand `scrollHeight` du document et du corps du
cadre) et écris `<DOSSIER_REVUE>/captures/mesures.json` de même forme que celui du script
(par écran : `ecran`, `largeur`, `hauteur`, `premierElementUtile`, `hauteurTotale`).
Ces mesures sont non réduites, en pixels de la page : après réduction, la `innerWidth` du
cadre reste égale à la largeur de l’écran, sinon arrêt d’anomalie. La forme de
`mesures.json` est inchangée, aucune clé ajoutée.
Premier élément utile absent du cadre : regarde la capture, et si c’est la page de
connexion, arrête-toi et dis-le (arrêt d’anomalie, comme pour un état de session) — ne
lance pas les relecteurs sur elle. Un cadre refusé (le site interdit son affichage en
cadre) est le même arrêt : le mode n’est pas praticable sur ce site, l’utilisateur choisit
un autre accès. Claude in Chrome indisponible (outils absents, aucun navigateur connecté) :
arrêt d’anomalie à la phase 0, dis-le, sans repli ni sur le navigateur intégré, ni sur une
connexion.

**Mesurer plutôt qu’estimer.** Toute hauteur et toute position que tu avances
vient de `mesures.json` ou d’une mesure sur la maquette, jamais d’une estimation.

Cette phase n’a pas d’arrêt propre : la phase 1 la suit, sans rendre la main.

## Phase 1 — Relecture de l’existant

Les rôles 3 et 4 relisent la prod dès cette phase, et leur consigne leur fait lire
`regles-et-choix.md` : écris-le **avant** de lancer, avec les règles des trois
niveaux qui existent (ni principes ni décisions de cette revue : il n’y en a pas
encore), et les écrans de la règle retirés à la question d’entrée, avec leur raison. Il
porte aussi la fiche d’objectif, sans l’usage, sous un titre « Objectif de l’écran » : le
rôle 3 et le rôle 4 la lisent là.
Quand une règle de marque est retenue, il porte aussi cette règle, copiée telle quelle
sous un titre qui la nomme, et une seule fois : elle n’est pas parmi les règles des trois
niveaux. Les compléments marque du gabarit 2 sont collés aux consignes des rôles 1 à 4
retenus dans ce cas, et seulement dans ce cas.
Chaque ligne à contrôler du fichier (chaque principe des règles, chaque point de la règle de
marque) y porte un repère `[C<n>]`, posé à chaque écriture du fichier : la clé que la
phase 3.5 définit (§ Phase 3.5), dont le rôle 3 indexe son tableau final.
Puis lance les relecteurs retenus sur la page en ligne (§ Les relecteurs).
Le gabarit 1 se remplit avec la page existante à la place des maquettes, et
`<OBJET>` des consignes vaut « la page existante ». Sur un accès par état de session ou
par le navigateur de l’utilisateur, `<NOTE_ACCES>` vaut « site derrière connexion : tâches
et mesures sur captures » (les relecteurs n’ont pas de session) ; sinon, vide. Pour ce
second accès, l’index des captures (gabarit 1, « ce qu’on voit ») porte les artefacts du mode : capture d’un cadre (pointeur
de souris possible), premier et deuxième écran seulement (ce qui est plus bas n’est pas
capturé et ne se note pas absent), `-reduit`, bannière qui couvre le cadre. Pour chaque
capture dont l’échelle n’est pas 1.00, la ligne de l’index donne cette échelle et la règle
de lecture : une longueur lue sur la capture se divise par l’échelle. Quand tous les rapports sont
là, lis-les en entier, vérifie les constats (`steps/revue-commun.md`, § La fiabilité des
constats), puis écris `synthese-existant.md` dans `<DOSSIER_ORCHESTRATION>` (gabarit 3) : regroupé par
**thème**, avec le groupe « À protéger », la ligne « Usage », l’appui et la gravité retenue
de chaque thème, la section « Objectif lu à
l’aveugle contre fiche » du gabarit 3 (la réponse du rôle 1 contre la fiche) et la section
« Non retrouvés ». Déplace ensuite tout le contenu de `<DOSSIER_REVUE>/retours/`,
dossiers de travail compris, dans `<DOSSIER_ORCHESTRATION>/retours/existant/` : les phases
suivantes écrivent sous les mêmes noms de fichier, et ces rapports, une fois lus, ne servent
plus qu’à toi — laissés dans `<DOSSIER_REVUE>`, ils donneraient aux relecteurs de la phase 4
les défauts de l’existant, donc « où regarder » (`steps/revue-commun.md`, § La barrière des
relecteurs vierges). Présente la synthèse.

**Arrêt** : l’utilisateur lit la synthèse. Rends la main.

## Phase 2 — Principes

Lis les trois niveaux de règles qui existent (§ Les règles). Quand une règle de marque
est retenue, lis-la avec les trois niveaux, avant de proposer un principe. Propose des
principes tirés de la relecture **et** de ces règles : pour chacun, son énoncé, ce qui le
fonde (qui l’a soulevé, quelle mesure) et ce qu’il interdit. Un principe qui ne s’appuie
que sur des groupes 🔎 de la synthèse (§ Phase 1) le dit en le proposant : « fondé sur un
avis seul, à constater » ; rien n’est retiré, l’utilisateur tranche en le sachant. Un principe qui
répète une règle d’un niveau supérieur n’est pas proposé : il est cité. Un principe qui
traduit un trait de la marque le dit, et ce trait est noté au registre (gabarit 4).

**Principe ou décision.** Chaque proposition passe le test « principe ou décision » : elle
dit ce qu’elle est, avec la réponse à cette question : tranche-t-elle des cas que cette
refonte n’a pas vus ? Oui : c’est un **principe** (numéroté au moment de l’écrire, avec un
niveau proposé, comme ci-dessous). Non, elle règle un cas de cet écran : c’est une **décision**, sans numéro et sans niveau
proposé (une décision vaut pour l’écran), qui rejoint les décisions actées. Une décision
acceptée entre dans `regles-et-choix.md` à la 3.5 avec celles de la phase 3, puis dans
« les décisions en vigueur » de la règle de l’écran et dans le registre en phase 5. Avec
`--audit`, la phase 5 réduite écrit aussi ces décisions.

**La tâche servie.** Chaque principe porte une ligne « Tâche servie » : la tâche de la
fiche d’objectif de l’écran qu’il sert (tâche principale ou secondaire,
`steps/revue-commun.md`, § La fiche d’objectif et l’usage), ou « aucune » et pourquoi
(cohérence, accessibilité, marque). Un principe proposé au niveau famille ou site nomme lui
aussi une tâche de la fiche de **l’écran**, la seule qu’une refonte connaisse : sa
justification est locale, et c’est `/axes-site --relire`, qui voit plusieurs pages, qui juge
s’il monte.

**Ce qu’il fait céder.** La ligne « L’emporte sur » ne se pose qu’à un principe proposé
au niveau site ou famille, le candidat site compris : la qualité qu’il accepte de
sacrifier, proposée sous la forme « X, même au détriment de Y ». Un principe de niveau
écran ne la porte pas : la décision suffit. Quand tu ne sais pas nommer Y, dis-le en
proposant : l’utilisateur tranche, et la ligne s’écrit « L’emporte sur : aucune qualité
nommée ».

**Le niveau proposé.** Chaque principe proposé porte un **niveau proposé** (site,
famille ou écran), avec sa raison. Pour le niveau site, la raison s’appuie sur la
section `## Critère de la règle du site` de `commands/axes-site.md` : lis-la à ce
moment, par son chemin résolu avec `homedir()`, et cite-la sans la recopier. Le niveau
peut changer au même arrêt : quand l’utilisateur fait passer un principe d’écran au niveau
famille ou site, propose son « L’emporte sur » avant de l’écrire, dans le même arrêt.

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','commands','axes-site.md'))"
```

**Arrêt** : principe par principe, un par message. L’utilisateur accepte, modifie
ou refuse, et valide le niveau avec le principe, dans le même arrêt. Un principe
n’a pas de numéro à ce stade (§ Les règles). Une décision proposée passe dans le même
arrêt, un élément par message : l’utilisateur tranche aussi sa nature, principe ou
décision.

**La décision d’ampleur.** Elle est le dernier arrêt de la phase 2 : elle vient après que
le dernier élément, principe ou décision, a été tranché, dans son propre message. Elle part des groupes de
`synthese-existant.md` dont la **gravité retenue** est `bloquant` ou `important` (la
gravité retenue de `steps/revue-commun.md`, § La fiabilité des constats, pas la gravité
d’un relecteur seul). Le message porte, dans cet ordre :

1. la liste des **blocs** de l’écran, que tu proposes d’après les captures de la phase 0
   (les zones que l’écran montre : en-tête, liste, panneau…), puis ces groupes, un par
   ligne, chacun avec le ou les blocs qu’il touche. Le découpage n’est ni mesuré ni
   calculé : la liste des blocs est proposée par toi, et validée dans le même arrêt que
   l’ampleur — l’utilisateur la corrige dans sa réponse ;
2. le verdict : **séparables** (chaque groupe se corrige dans son bloc sans toucher aux
   autres) ou **enchevêtrés** (au moins deux groupes tiennent à la structure de l’écran :
   ordre des blocs, navigation, répartition entre écrans), avec la raison en une phrase
   par groupe enchevêtré ;
3. la recommandation : « correctifs ciblés » quand ils sont séparables, « refonte »
   sinon, et, pour « correctifs ciblés », la liste des **blocs visés**.

Trois régimes :

- Aucun groupe `bloquant` ni `important` : le message le dit, et recommande « correctifs
  ciblés » sur les blocs que touchent les groupes restants ; le verdict
  séparables/enchevêtrés n’a alors pas d’objet et n’est pas rendu.
- Les groupes 🔎 (appui « avis seul ») entrent dans la liste comme les autres, marqués
  🔎 ; le verdict les compte, et l’utilisateur tranche en le sachant (même règle que les
  principes « fondés sur un avis seul » ci-dessus).
- Le régime `--audit` est dit en fin de section : le skill s’arrête après les principes.

**L’ampleur s’écrit.** À la réponse, ajoute à `parametres.md` de `<DOSSIER_ORCHESTRATION>`
une ligne « Ampleur : refonte » ou « Ampleur : correctifs ciblés — blocs visés : … ». Elle
part dans la trace avec lui, et le récap de fin la nomme (§ Récap de fin).

**Arrêt** : la décision d’ampleur. L’utilisateur tranche : « correctifs ciblés » (il peut
corriger la liste des blocs visés) ou « refonte ». Sans réponse, la phase 3 ne part pas
(§ Les phases, règle des arrêts). Rends la main.

Avec `--audit`, le skill s’arrête après la phase 2 : passe au récap de fin.
Avec `--audit`, la décision d’ampleur n’est pas posée : aucune maquette ne suit, et il n’y
a rien à cadrer.

## Phase 3 — Maquette

**Précondition** : les données réelles du paramètre du même nom. Une maquette sur
des données inventées cache les cas qui font mal ; si elles manquent, demande-les
avant de dessiner.

**Montrer plutôt que décrire.** Chaque proposition se fait par une maquette ou une
mini-maquette, pas par une description. Une maquette globale, avec une
mini-maquette par bloc si l’écran est gros. Fais-la porter l’outil du gabarit 5
(`steps/refonte-ecran-gabarits.md`) : bascule d’écran, bascule de lecteur, mesure
du premier élément utile, échelle. Chaque chiffre que tu annonces sur la maquette
se mesure avec cet outil. Ce que tu mesures ou captures toi-même passe par
Playwright en Node (le script de captures, ou un script à toi), jamais par le
navigateur de l’utilisateur : le redimensionner gênerait une autre passe lancée en
parallèle. La seule exception est la capture de la page en phase 0, quand son accès est
le navigateur de l’utilisateur (§ Phase 0) ; la maquette, jamais. Range la maquette là où le projet range les siennes (le
dépôt le montre ; demande-le s’il n’y en a pas), jamais dans `<EMPLACEMENT_REGLES>`.

**Le périmètre.** En « correctifs ciblés » (§ Phase 2, la décision d’ampleur), la maquette
ne redessine que les blocs visés : le reste de l’écran est repris de l’existant tel qu’il
est — reproduit, ou en capture de la phase 0 —, jamais vide, sans obligation de le
reconstruire.

**La marque.** Quand une règle de marque est retenue, la maquette applique d’office les
actifs distinctifs et la voix ; la liste du factice du brief (gabarit 1) ne les déclare
pas factices.

**Arrêt** : l’utilisateur accepte la maquette. Rends la main.

## Phase 3.5 — Conformité

Cette phase est née d’un raté : un panneau latéral de diff est passé sans qu’on le
voie, de la v1 de la maquette jusqu’à la v2, parce que le relecteur de conformité
l’avait écarté comme question ouverte. Elle n’admet donc **pas** de question
ouverte.

Mets d’abord à jour `regles-et-choix.md` dans `<DOSSIER_REVUE>` (écrit en phase 1
avec les règles des trois niveaux) : ajoute-y les principes acceptés en phase 2, les
décisions acceptées en phase 2 (§ Phase 2, « principe ou décision ») et les décisions
actées en phase 3, et copies-y la maquette ; il garde la règle de marque,
quand elle est retenue, et la fiche, sous « Objectif de l’écran ». Recopie-y aussi le groupe
« À protéger » de `synthese-existant.md`, sous le titre « Acquis à protéger », **un acquis par
ligne** : la cellule du groupe, prose libre dans la synthèse, est découpée par toi en acquis
distincts. Chaque ligne à contrôler de ce fichier — chaque principe, chaque décision, chaque
acquis, chaque point de la règle de marque — y porte un repère `[C<n>]` (C1, C2…, dans l’ordre du fichier), que tu poses à **chaque** écriture du
fichier. Les principes n’ont pas encore de numéro `P<n>` à ce stade : le repère n’en est pas
un, il ne vit que dans ce fichier. Il sert de clé pour joindre deux tableaux indépendants, et
le rôle 3 des phases 1 et 4 indexe de même son tableau final.

Puis deux agents de conformité vierges, lancés dans un seul message, avec le rôle 3
(consigne du gabarit 2, même barrière que les autres relecteurs) et chacun son complément 3.5
(gabarit 2) : l’un écrit `retours/conformite-3-5-a.md`, l’autre `retours/conformite-3-5-b.md`.
Chacun confronte la maquette à **chaque** principe, à **chaque** décision actée et à **chaque**
acquis à protéger, sans voir l’autre. Le tableau final de chacun est indexé par les repères (une ligne par repère, aucune
ligne sans repère), et chaque ligne prend un statut parmi quatre (`<OBJET>` de sa consigne
vaut « la maquette ») :

- **Statuts**, quatre et pas un de plus : `respecté`, `partiel`, `violé`, `absent`.
- Il n’y a pas de cinquième statut : un point qu’il ne sait pas trancher est
  `partiel`, avec ce qui manque.

Quand une règle de marque est retenue, le complément marque du rôle 3 (gabarit 2)
s’applique à chaque agent de conformité comme au rôle 3 de la phase 4. Une langue « non
vérifiée » (la marque la déclare, l’écran relu ne la montre pas) est listée hors du
tableau : ce n’est pas un écart à corriger.

Quand les deux ont rendu, lis les deux rapports en entier, puis déplace tout ce qu’ils ont
écrit (les rapports et leurs dossiers `retours/scripts-3-5-a/` et `retours/scripts-3-5-b/`)
dans `<DOSSIER_ORCHESTRATION>/retours/` : la phase 4 relance le rôle 3 sous le nom d’origine,
et ce qu’ils ont écrit ne sert plus qu’à toi (§ Phase 1).

**L’union.** Une ligne `[C<n>]` est un écart dès qu’**au moins un** des deux agents ne la dit
pas `respecté` ; un repère absent d’un tableau compte comme `partiel` pour cet agent (« non
tranché »). Ce que l’un des deux liste hors du tableau (une langue « non vérifiée ») est
retenu de même, par union, pour la liste rendue.

Corrige ensuite **chaque** écart de l’union (tout ce qui n’est pas `respecté` chez au moins un
des deux agents) dans la maquette. Rends à l’utilisateur la liste des écarts et de leurs
corrections, en donnant le statut de chacun des deux agents quand ils diffèrent : le
désaccord est une information.

**Exception : « correctifs ciblés ».** Un écart de l’union constaté sur un bloc **non visé**
(§ Phase 2, la décision d’ampleur) est listé, marqué « hors périmètre », et n’est pas corrigé
dans la maquette : l’utilisateur décide de l’ajouter aux blocs visés ou de le laisser. Sans
cette clause, la règle « corrige chaque écart » forcerait à redessiner ce que la décision
d’ampleur avait exclu. L’exception s’applique à l’union des deux rapports, pas à un agent seul.

Quand l’utilisateur ajoute un bloc aux blocs visés, ce bloc devient visé : mets à jour la
ligne « Ampleur » de `parametres.md` (ses blocs visés), corrige ses écarts dans la
maquette et rends-en la liste, avant la phase 4. Un écart qu’il laisse reste « hors périmètre ».

**Arrêt** : les écarts sont corrigés ; l’utilisateur lit la liste. En « correctifs ciblés », il y
décide aussi des écarts « hors périmètre » : les ajouter aux blocs visés ou les laisser. Rends la main.

## Phase 4 — Relecture de la maquette

Avant de lancer : mets à jour `regles-et-choix.md` (principes et décisions actés ; la
règle de marque, quand elle est retenue, y reste, et la fiche aussi, sous « Objectif de
l’écran » ; « Acquis à protéger » y reste de même), pose-y de nouveau les repères `[C<n>]` (§ Phase 3.5), copie la maquette dans
`<DOSSIER_REVUE>`, refais les captures sur elle (une seconde
configuration, `config-maquette.json` dans `<DOSSIER_ORCHESTRATION>`, dont l’adresse
est l’URL `file://` du fichier de la maquette — le script refuse un chemin de disque
nu — et la sortie absolue `<DOSSIER_REVUE>/captures-maquette/`). Les rapports de la
phase 1 sont dans `<DOSSIER_ORCHESTRATION>/retours/existant/`, hors de `<DOSSIER_REVUE>` :
les relecteurs ne les lisent pas.

**L’acquis de la phase 1.** Seule la maquette est nouvelle : les rôles 2, 5 et 6 ne refont pas
la recherche de bonnes pratiques ni l’étude des concurrents. Avant de lancer, écris dans
`<DOSSIER_REVUE>/acquis-phase-1/` ce qu’ils reçoivent, et rien d’autre :

- `bonnes-pratiques.md` : la section « Bonnes pratiques trouvées » du rapport du rôle 2 de la
  phase 1, recopiée telle quelle, de son titre au titre suivant de même niveau ou supérieur ;
- `concurrent-a/` et `concurrent-b/` : les seules images (`.png`, `.jpg`, `.jpeg`, `.webp`) des
  dossiers de captures que les rôles 5 et 6 ont écrits en phase 1 (sous
  `<DOSSIER_ORCHESTRATION>/retours/existant/`), sans leurs scripts.

Un rapport de phase 1 copié en entier donnerait au relecteur les défauts de l’existant, donc
« où regarder » : on n’extrait que cette section et ces captures. Les rôles 2, 5 et 6 reçoivent,
en complément de leur consigne, le complément phase 4 de leur rôle (gabarit 2) : partir de ces
fichiers et ne faire que la confrontation. **Repli** : un rôle retenu dont l’acquis manque
(rôle non lancé en phase 1, section absente du rapport, dossier de captures sans image) fait sa
consigne entière, sans complément, et la légende de la synthèse le dit (gabarit 3).
**Limite assumée** : `acquis-phase-1/` est dans `<DOSSIER_REVUE>`, d’où travaillent tous les
rôles de la phase 4 ; seule leur consigne dit à qui il est destiné. La fuite possible vers les
rôles 1, 3, 4 et 7 se borne à des bonnes pratiques et à des captures d’autres sites, pas aux
défauts de l’écran.

Lance les **mêmes rôles**
(§ Les relecteurs), avec `<OBJET>` valant « la maquette » ; regroupe en
`synthese.md` (gabarit 3), après avoir vérifié les constats (`steps/revue-commun.md`,
§ La fiabilité des constats), avec sa ligne « Usage » et sa section « Objectif lu à l’aveugle
contre fiche » : la réponse du rôle 1 dit ici si la maquette fait comprendre son objectif.
`synthese.md` porte aussi la section « Avant / après » du gabarit 3
(`steps/refonte-ecran-gabarits.md`) : elle met face à face les tâches et le premier
élément utile des phases 1 et 4. Présente-la avec la synthèse, avant le premier groupe.

Passe ensuite les groupes **un par un**, un groupe par message : ce que disent les
relecteurs (qui, chiffres mesurés), son appui et sa gravité retenue → **l’avis de
l’agent** → « Ce que je propose d’acter », en liste numérotée. Distingue le **défaut de
maquette** (à corriger) du **défaut de conception** (à décider). Marque 🔎 ce qui doit être
**constaté** avant la spec plutôt que présumé — et, d’office, un défaut de conception dont
la gravité retenue est `bloquant` ou `important` et dont l’appui est « avis seul » (pour un groupe de plusieurs retours,
quand tous ses retours graves retrouvés le sont, cf. la section commune) : il
entre au registre en 🔎, jamais en ✅, tant qu’il n’est pas constaté ; un défaut de
maquette, non. Marque 🎫 les sujets qui méritent un ticket à part.

**Hors périmètre.** En « correctifs ciblés » (§ Phase 2, la décision d’ampleur), un groupe de
la synthèse qui ne touche **que** des blocs non visés (ceux de la ligne « Ampleur » de
`parametres.md`, à jour de la phase 3.5) n’est pas passé groupe par groupe : il est
rendu dans une liste « hors périmètre », en un message, après les groupes du périmètre.
L’utilisateur peut en faire repasser un seul, à part.

**Challenger avant d’accepter.** L’avis de l’agent est rendu **avant que
l’utilisateur acte** — y compris contre un relecteur, ou quand un retour contredit
une décision déjà prise (dis-le, ne la rouvre pas de toi-même) ; au besoin, soumets
le point à un relecteur vierge avant de répondre.

**Arrêt** : groupe par groupe. L’utilisateur valide, modifie ou refuse.

## Phase 5 — Recap

Quand tous les groupes sont passés (en « correctifs ciblés », ceux du périmètre : la liste
« hors périmètre » a été rendue en un message) : mets la maquette à jour avec tout ce qui est
acté, et regarde-la **avant** toute suite. Puis écris le registre et la ou les règles,
séparés :

- la **règle** de l’écran, `<EMPLACEMENT_REGLES>/<ECRAN>.md` : le quoi, vivant. Des
  `paths:` qui l’injectent sur les fichiers de l’écran — propose-les d’après les
  fichiers que le dépôt montre, l’utilisateur les valide —, les principes
  numérotés (au format de définition de `/axes-site`, § Les mouvements, « Les
  formats », avec ses lignes), les décisions en vigueur, y compris les
  décisions issues du test « principe ou décision » de la phase 2, les acquis à
  protéger ;
- le **registre** (`decisions.md`, gabarit 4) : le pourquoi, daté. Par groupe,
  ✅ acté · ❌ refusé · 🔎 à constater · 🎫 ticket à part, et ce qui a été **refusé**,
  avec sa raison ; les décisions issues du test de la phase 2 y ont leur section
  « Décisions de la phase 2 ». En « correctifs ciblés », les groupes de la liste « hors périmètre » ont en
  fin de registre une section « Hors périmètre » : elle les liste sans statut ✅/❌/🔎/🎫 et
  dit qu’ils n’ont été ni présentés un par un ni tranchés, en lieu et place de l’en-tête
  « Chaque groupe a été présenté… » pour eux. Un groupe que l’utilisateur a fait repasser
  garde sa section ordinaire.

**Chaque principe s’écrit dans la règle de son niveau validé en phase 2.** Il s’écrit avec
ses lignes, celles de la phase 2 : « Tâche servie » et, aux niveaux site et famille,
« L’emporte sur » (le candidat site porte les deux), telles que « Les formats » de
`/axes-site` les définit.

- **Écran** : dans la règle de l’écran, comme ci-dessus, au format de définition de
  `/axes-site` (§ Les mouvements, « Les formats »).
- **Famille** : dans la règle de la famille, au même format de définition. Si elle n’existe pas, crée-la, avec des
  `paths:` proposés d’après les fichiers que le dépôt montre et validés par
  l’utilisateur. La règle de l’écran cite les principes de famille qui s’appliquent à
  elle au format de citation de `/axes-site` : `P<n> (vit dans <fichier>)` — jamais au
  format de renvoi d’un principe déplacé.
- **Site** : dans la règle de l’écran, marqué **candidat site** au format
  `**P<n> — Titre.** (candidat site)`, en élément de liste, dans une section
  `## Candidats site` — quelle que soit la forme du fichier. Cette section est la
  **dernière section** de la règle : crée-la, en fin de fichier, au premier candidat
  site que la passe écrit (aucune règle n’en porte une vide), et écris tout autre
  principe d’écran ou de famille **avant** elle. Le skill n’écrit jamais dans la règle du site :
  elle ne bouge que par `/axes-site`, qui voit plusieurs pages.

En « correctifs ciblés » (§ Phase 2, la décision d’ampleur), un principe accepté que viole un
bloc non visé s’écrit quand même dans la règle : le récap de fin nomme chacun de ces écarts
« hors périmètre » (§ Récap de fin).

Quand une règle de marque est retenue, la refonte n’écrit jamais dans la règle de marque,
pas plus que dans la règle du site : elle signale un écart à l’utilisateur (§ Récap de
fin).

Propose les remontées de principes (§ Les règles). Numérote les nouveaux principes
**au moment d’écrire**, quel que soit le fichier, par le verbe `prochain` du script
(§ Les règles) : écris un principe, puis rappelle `prochain` pour le suivant — un
numéro que tu as écrit est déjà pris.

**Arrêt** : l’utilisateur valide les règles touchées, les `paths:` de chaque règle
créée, le registre et les remontées.

---

## Trace dans le dépôt

Les deux dossiers de `os.tmpdir()` servent au travail. Ce qui reste est copié depuis
`<DOSSIER_REVUE>` et `<DOSSIER_ORCHESTRATION>`, à plat, dans
`<DOSSIER_TRACE>/<écran>-<DATE>/` du projet : `parametres.md`, le brief
(`brief-relecteurs.md`), les consignes données (`consignes-relecteurs.md`),
`retours/` (les rapports `.md`, `retours/existant/` compris), copié depuis les deux
dossiers : les rapports de la phase 1 et de la phase 3.5 depuis
`<DOSSIER_ORCHESTRATION>/retours/`, ceux de la phase 4 depuis `<DOSSIER_REVUE>/retours/` ;
`acquis-phase-1/bonnes-pratiques.md` ; `synthese.md` et
`synthese-existant.md`, `decisions.md`, les captures communes en JPEG
(en PNG pour une page capturée dans le navigateur de l’utilisateur ; `captures/`,
`captures-maquette/`), `mesures.json`, les configurations du script
de captures. Les captures que chaque relecteur fait pour lui-même ne sont **pas**
copiées, celles de `acquis-phase-1/concurrent-*/` comprises : la méthode d’origine les a
mesurées à environ 100 Mo pour sept relecteurs, avec leurs scripts.

Le skill ne commite pas : la trace et les règles écrites ou créées sont laissées en
arbre de travail, et le récap de fin les liste.

## Récap de fin

Avant de rendre la main, joue le verbe `verifier` du script (§ Les règles) sur la
règle écrite : un code non nul est un doublon de numéro, à corriger avant le récap.

À la fin de la phase 5, rends : les règles écrites ou créées et leurs `paths:`
(la règle de famille créée, fichier non suivi, comprise), le registre, le
chemin de la trace, les remontées de principes acceptées, les 🎫 **notés** et les
🔎 restants. Le skill n’ouvre aucun ticket : la décision d’ouvrir reste à
l’utilisateur.

Le récap nomme l’**ampleur** retenue à la phase 2 (« refonte », ou « correctifs ciblés »
avec ses blocs visés, à jour de la phase 3.5) ; avec `--audit`, il dit qu’aucune ampleur n’a été décidée. En
« correctifs ciblés », il nomme aussi la **dette** de l’écran : chaque principe accepté que
viole un bloc non visé (§ Phase 5), marqué « hors périmètre » — une règle que l’écran livré
ne respecte pas encore partout.

Sur un accès par état de session, le récap nomme aussi le **fichier d’état** employé
et son **environnement**. Si cet environnement est la production, il rappelle à
l’utilisateur que le fichier reste valide sur disque et qu’il lui revient de le
supprimer : le skill ne supprime rien.

Le récap nomme l’accès de la passe ; pour le navigateur de l’utilisateur, il dit
qu’aucun fichier d’état n’a été écrit, donc rien à supprimer.

Avec un usage `aucune` (§ Question d’entrée), le récap le dit, comme la synthèse :
« aucune donnée d’usage : la synthèse ne s’appuie que sur la relecture ».

Quand la passe a écrit au moins un candidat site, ou a écrit à plus d’un niveau, le
récap les liste et renvoie à `/axes-site --relire`, qui jugera de monter les
candidats.

Quand une règle de marque est retenue, le récap rend aussi les écarts à la marque
signalés pendant la passe (par le rôle 3, le rôle 4 ou la comparaison des impressions) et
les langues non vérifiées, pour que l’utilisateur décide ; le skill n’y écrit rien.

Avec `--audit`, la phase 5 se réduit à ses règles et au registre, écrits après la phase 2
et validés de même : les principes s’écrivent au niveau validé (§ Phase 5), candidats
site compris ; les règles touchées ne portent que ces principes et les décisions issues
du test de la phase 2 (les principes numérotés au moment de les écrire, `paths:` proposés
d’après le dépôt), le registre que les principes et les décisions acceptés et refusés,
avec leur raison. Aucune maquette n’existe ; le récap le dit.

---

## Règles strictes

- Un écran par invocation ; jamais deviné.
- Le skill ne passe jamais seul à la phase suivante (§ Les phases).
- Le skill n’ouvre aucun ticket et ne commite pas.
- `--controle` ne corrige rien et n’écrit que sa trace et sa ligne du registre
  (`steps/refonte-ecran-controle.md`) : ni règle, ni maquette, ni ticket.
- `--maquette` n’écrit que la maquette corrigée, des décisions dans la règle de l’écran
  (créée au besoin), le registre et sa trace (`steps/refonte-ecran-maquette.md`) : aucun
  principe numéroté, ni la règle de famille, du site ou de la marque.
- Les relecteurs sont des agents `relecteur-ecran`, jamais un autre type d’agent (il
  ramènerait le modèle de la session, que l’agent-def épingle), et un agent inconnu arrête
  la passe (`steps/revue-commun.md`, § Le lancement des relecteurs).
- Un relecteur vierge ne reçoit rien de la conversation ; seuls les rôles 3 et 4
  lisent les règles, la règle de marque comprise (les rôles 1 et 2 n’en reçoivent que la
  question des trois mots).
- La fiche d’objectif ne va qu’aux rôles 3, 4 et 7, l’usage à aucun relecteur : la fiche
  est un fait du produit, jamais l’intention de la refonte (`steps/revue-commun.md`,
  § La fiche d’objectif et l’usage).
- Aucun constat `bloquant` ou `important` n’entre dans une synthèse sans que sa preuve ait
  été ouverte (`steps/revue-commun.md`, § La fiabilité des constats).
- Aucune hauteur ni position estimée : mesurée ou rien.
- Dans le navigateur de l’utilisateur : lecture seule, un onglet ouvert par le mode,
  jamais celui de l’utilisateur, jamais la fenêtre redimensionnée.
