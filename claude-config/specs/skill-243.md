---
id: SKILL-243
title: revues d'écran : fiche d'objectif, tâches validées, données d'usage
type: ticket
status: shipped
priority: should
blockedBy: SKILL-242
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-11-20
---

# SKILL-243

## Problème

Les deux skills de revue d'écran critiquent un écran sans que personne ait écrit
à quoi il sert.

- La question d'entrée de `/refonte-ecran` demande l'écran, les tailles, les
  références du domaine, les règles, l'accès, la marque : ni l'utilisateur visé,
  ni sa tâche.
- Le brief exclut « toute intention de l'équipe »
  (`steps/refonte-ecran-gabarits.md`, gabarit 1) : un choix, qui protège les
  relecteurs vierges, mais qui confond l'objectif de l'écran et l'intention de la
  refonte.
- Le rôle 7 reçoit des `<PROFILS_ET_TACHES>` que la question d'entrée ne liste
  pas : l'orchestrateur les écrit, l'utilisateur ne les valide jamais. Le seul
  relecteur qui teste un parcours teste un parcours que personne n'a choisi.
- Même trou dans les fondations de `/axes-site` : le rôle 3 joue des tâches qui
  traversent plusieurs pages, jamais validées.
- Aucune donnée d'usage n'entre dans la démarche. Les « données réelles » de la
  question d'entrée sont des données de contenu, pour la maquette.

Arbitré avec l'utilisateur le 2026-11-19 (revue des deux skills, points 1, 2
et 8).

**Dans `/refonte-ecran` :**

1. Une fiche d'objectif à la question d'entrée : l'utilisateur visé, sa tâche
   principale (une seule) et ses tâches secondaires, le signal de réussite. Le
   signal est facultatif, avec une valeur explicite « non mesurable aujourd'hui ».
   Elle s'écrit dans `parametres.md` et se reprend d'une revue précédente.
2. Les profils et les tâches du rôle 7 sont dérivés de la fiche et validés à la
   question d'entrée.
3. Diffusion : la fiche va au rôle 7 par ses tâches, aux rôles 3 et 4 par
   `regles-et-choix.md`. Les rôles 1, 2, 5 et 6 ne la reçoivent pas. L'objectif de
   l'écran est un fait du produit ; l'intention de la refonte (ce que l'équipe
   trouve raté) reste hors du brief.
4. Le rôle 1 répond à l'aveugle, avant tout le reste, à « à quoi sert cet écran,
   et pour qui ? ». L'écart avec la fiche est un constat, comme la question des
   trois mots de la marque.
5. Un champ « ce qu'on sait de l'usage » à la question d'entrée : les sources
   disponibles (statistiques de visite, retours d'utilisateurs, demandes de
   support, pratique de l'utilisateur), ou `aucune`. Avec `aucune`, le récap le
   dit.
6. Ces données restent chez l'orchestrateur : elles disent où regarder. Elles
   servent à la synthèse.
7. Le rôle 7 est requalifié en inspection par parcours (*cognitive walkthrough*),
   et sa consigne perd « agis comme un humain ». À la maturation : garder ce que
   cette phrase portait d'utile, chercher visuellement avant de cliquer.

**Dans les fondations de `/axes-site` :**

8. La fiche du site à la question d'entrée (utilisateurs, tâches clés, sources
   d'usage), et les tâches du rôle 3 validées au même endroit.
9. `carte-ecrans.md` gagne une colonne « tâche principale » par page.
10. `/refonte-ecran` propose la fiche de l'écran d'après sa ligne de la carte,
    puis d'après la revue précédente, puis d'après ce que le dépôt montre.

Limite connue, acceptée : la carte est une trace datée, pas un document vivant.
Un projet sans passe de fondations retombe sur la revue précédente.

Écartés au même arbitrage, à ne pas rouvrir ici : un niveau produit calqué sur le
niveau marque ; élargir le fichier de marque aux utilisateurs et aux tâches ; une
ligne du récap « tâches à faire jouer par une vraie personne ». Le rattachement
d'un principe à une tâche est l'objet de SKILL-247.

Sources de l'arbitrage : NN/g, « Design critiques » et « Radical redesign or
incremental change? » (une critique se juge contre des objectifs) ; NN/g,
« Synthetic users » (une sortie d'utilisateur synthétique est une hypothèse).

## Décision

**Dépend de** : SKILL-242, qui crée `steps/revue-commun.md`, domicile de ce que les
deux skills partagent. Les gestes communs de ce ticket s'y écrivent.

**D1 — La fiche d'objectif, une section du fichier commun.**
`steps/revue-commun.md` gagne `## La fiche d'objectif et l'usage` : ses champs,
leur forme, leur reprise et leur barrière. Champs : **utilisateur visé** ; **tâche
principale**, une seule ; **tâches secondaires** ; **signal de réussite**,
facultatif, qui vaut un signal décrit ou la valeur explicite « non mesurable
aujourd'hui » (jamais vide) ; **ce qu'on sait de l'usage** : pour chaque source
disponible, parmi statistiques de visite, retours d'utilisateurs, demandes de
support, pratique de l'utilisateur, **ce qu'elle dit** — deux ou trois faits courts
que l'utilisateur donne à la question d'entrée (« 60 % des visites sur mobile »,
« demandes de support récurrentes sur l'export ») — ou `aucune`. Le skill ne va
chercher aucune donnée lui-même : il recueille ce que l'utilisateur déclare
(arbitré le 2026-11-20, au challenge : une liste de types sans contenu ne dirait
ni où regarder ni ne corroborerait rien). La fiche vaut pour **un écran**
(`/refonte-ecran`) ou pour **le site** (fondations de `/axes-site`, « tâches clés »
au lieu de « tâche principale »).

**D2 — Barrière : un fait du produit, pas une intention.** L'objectif de l'écran
est un fait du produit ; l'intention de la refonte (ce que l'équipe trouve raté)
reste hors de tout ce que lit un relecteur. La fiche n'entre **jamais** dans le
brief commun (gabarit 1, lu par tous) : elle va à des rôles nommés, par leurs
propres canaux. Les données d'usage ne vont à **aucun** relecteur : elles restent
chez l'orchestrateur, disent où regarder, et servent à la synthèse.

La barrière vaut aussi pour la prose que l'orchestrateur écrit lui-même dans le
brief : `<DESCRIPTION_SITE>` dit **ce que le site est et ce qu'il montre** (son
domaine, ses pages, ce qu'on y trouve), **jamais l'utilisateur visé ni la tâche de
l'écran** — sinon le rôle 1 « devine » la fiche et l'écart mesuré vaut
« concordant » par construction. Coût accepté au challenge : les relecteurs
reçoivent un peu moins de contexte.

**D3 — `/refonte-ecran` : diffusion par rôle.**
- **Rôle 7** : ses `<PROFILS_ET_TACHES>` sont **dérivés de la fiche** (le profil de
  l'utilisateur visé ; la tâche principale, puis les secondaires) et **validés à la
  question d'entrée**, dans la même réponse que la fiche.
- **Rôles 3 et 4** : `regles-et-choix.md` porte la fiche (sans l'usage), sous un
  titre « Objectif de l'écran », dès la phase 1 et dans ses mises à jour de 3.5 et
  4. Leurs consignes disent quoi en faire : rôle 3 — « L'objectif de l'écran n'est
  pas un principe : il ne prend pas de ligne au tableau final ; il te dit ce qui
  compte le plus quand tu juges un écart » ; rôle 4 — « Challenge aussi les
  principes et décisions qui desservent l'objectif de l'écran ». L'agent de
  conformité de la phase 3.5, qui reçoit la consigne du rôle 3, suit la même
  phrase.
- **Rôles 1, 2, 5 et 6** : rien.
- **Rôle 1, à l'aveugle** : sa consigne lui fait répondre **en premier**, avant de
  dire ce qui est bien ou à améliorer, à « À quoi sert cet écran, et pour qui ? »,
  en tête de son rapport sous le titre « À quoi sert cet écran », sans rien de la
  fiche. **En phase 1 et en phase 4** : en phase 4, la réponse dit si la maquette
  fait comprendre son objectif (arbitré au challenge, 2026-11-20). L'écart avec la
  fiche est un **constat** de chaque synthèse (`synthese-existant.md`,
  `synthese.md`), dans une section du gabarit 3 sur le modèle d'« Impression contre
  personnalité ».

**D4 — Rôle 7 requalifié : inspection par parcours.** Le rôle 7 devient
**« Inspection par parcours »** (*cognitive walkthrough*, Wharton et al., 1994) :
pour chaque tâche, étape par étape, il répond aux quatre questions de la méthode —
l'utilisateur cherchera-t-il à faire ce geste ? verra-t-il le contrôle ? fera-t-il
le lien entre le contrôle et ce qu'il veut ? comprendra-t-il, après le geste, qu'il
avance ? — et une réponse « non » est un retour. Sa consigne perd « Agis comme un
humain » et garde ce que la phrase portait d'utile : **chercher visuellement**, sur
une capture de l'état courant, où agir, avant de cliquer ; le code n'exécute que le
geste décidé en regardant. Sa sortie reste `retours/7-taches.md`, avec le tableau
tâche × écran (réussie, difficile, échouée ; nombre de gestes). Le nom du fichier
de rapport ne change pas : la trace des revues précédentes s'y lit.

**D5 — Fondations de `/axes-site`.** La question d'entrée gagne la **fiche du
site** (utilisateurs, tâches clés, ce qu'on sait de l'usage) et les **tâches du
rôle 3**, dérivées des tâches clés et validées au même endroit : le rôle 3 ne les
choisit plus lui-même, elles lui arrivent par un trou `<TACHES_PARCOURS>`. Les
autres rôles des fondations ne reçoivent rien de la fiche. La fiche du site se
propose d'après le `parametres.md` de la passe de fondations la plus récente
(`<dossier des revues>/site-<AAAA-MM-JJ>/`, la date la plus grande), sinon d'après
ce que le dépôt montre ; la question d'entrée affiche la source.

**D6 — La carte porte la tâche principale de chaque page.** `carte-ecrans.md`
(gabarit 3 de `steps/axes-site-gabarits.md`) gagne une colonne « Tâche principale »,
entre « Famille » et « Axes violés ». En phase 5, l'orchestrateur **propose une
tâche principale par page**, tirée des tâches clés de la fiche du site et de ce que
la page fait (son adresse, la relecture si elle est dans l'échantillon) ;
l'utilisateur la valide **avec la carte**, dans l'arrêt de la phase 5 (arbitré au
challenge, 2026-11-20 : sans cette attribution, presque toute la carte porterait
« non établie »). « Non établie » ne reste que pour une page qu'aucune tâche clé ne
couvre.

**D7 — Où `/refonte-ecran` prend la fiche qu'il propose.** **Champ par champ**,
chaque champ prend la première source qui le donne, dans cet ordre : la ligne de
l'écran dans la carte la plus récente
(`<DOSSIER_TRACE>/site-<AAAA-MM-JJ>/carte-ecrans.md`, la date la plus grande — elle
ne donne que la tâche principale ; l'utilisateur visé et l'usage se prennent dans
le `parametres.md` du même dossier) ; le `parametres.md` d'une revue précédente du
même écran ; ce que le dépôt montre. Une carte sans colonne « Tâche principale »
(antérieure à ce ticket) ne donne rien. La ligne de la carte qui correspond à
l'écran visé n'est pas calculée : l'orchestrateur propose celle dont la page
correspond à `<ECRAN>`, la nomme, et l'utilisateur la corrige dans sa réponse. La
question d'entrée affiche la source **de chaque champ**. Limite acceptée : la carte
est une trace datée ; un projet sans passe de fondations retombe sur la revue
précédente.

**D8 — `aucune` se dit.** Avec un usage `aucune`, la synthèse et le récap de fin
le disent (« aucune donnée d'usage : la synthèse ne s'appuie que sur la
relecture »).

## Portée

Dépôt : `claude-config` (`$HOME/.claude`). Ce ticket s'applique **sur** l'état
livré par SKILL-242 (`steps/revue-commun.md` existe).

1. **`steps/revue-commun.md`** : nouvelle section `## La fiche d'objectif et
   l'usage` (D1, D2, D8), placée après `## Les écrans de référence`. Elle dit que la
   fiche s'écrit dans `parametres.md` de `<DOSSIER_ORCHESTRATION>` et se reprend
   d'une revue précédente, et elle porte la barrière de D2. Le signal de réussite
   y figure avec sa valeur explicite « non mesurable aujourd'hui ».
2. **`commands/refonte-ecran.md`** :
   1. § Question d'entrée : trois puces neuves — la **fiche d'objectif** (renvoi à
      la section du fichier commun, et la source de D7 affichée), **ce qu'on sait
      de l'usage**, les **profils et tâches du rôle 7** dérivés de la fiche ; et la
      règle de reprise de D7 dans le paragraphe « Propose des valeurs ». Si la
      réponse corrige la fiche, les profils et tâches se recalculent (comme la
      liste des relecteurs se recalcule quand la règle de marque change).
   2. § Les relecteurs : la ligne du rôle 7 du tableau devient « Inspection par
      parcours » ; son but : « les tâches de la fiche, étape par étape : le seul qui
      teste un parcours ». « Ce qui change d'un écran à l'autre : … les profils et
      tâches du testeur » devient « … les profils et tâches du rôle 7, dérivés de la
      fiche ».
   3. § Phase 1 : `regles-et-choix.md` porte la fiche (sans l'usage) sous
      « Objectif de l'écran » ; § Phase 3.5 et § Phase 4 : la fiche y reste.
   4. § Récap de fin : la phrase de D8.
   5. § Règles strictes : une puce — la fiche ne va qu'aux rôles 3, 4 et 7, l'usage
      à aucun relecteur.
3. **`steps/refonte-ecran-gabarits.md`** :
   1. En-tête : `<PROFILS_ET_TACHES>` redéfini (« dérivés de la fiche d'objectif,
      validés à la question d'entrée ») ; `<DESCRIPTION_SITE>` redéfini selon D2
      (« ce que le site est et ce qu'il montre, sans l'utilisateur visé ni la tâche
      de l'écran ») ; un trou `<USAGE>` (« les sources de la fiche et ce qu'elles
      disent, ou « aucune » ») pour le gabarit 3.
   2. Gabarit 1 : « aucune intention de l'équipe » devient « aucune intention de la
      refonte, et pas l'objectif de l'écran : il va aux seuls rôles qui le
      reçoivent ».
   3. Gabarit 2, rôle 1 : la question à l'aveugle en premier, et le titre « À quoi
      sert cet écran » en tête du rapport (D3). Rôles 3 et 4 : les phrases de D3.
      Rôle 7 : titre `### Rôle 7 — Inspection par parcours`, consigne réécrite
      selon D4.
   4. Gabarit 3 : la légende dit « R7 inspection par parcours » ; une ligne
      « Usage : `<USAGE>` » sous la légende ; une section **« Objectif lu à
      l'aveugle contre fiche »**, après le tableau : la réponse de R1, la fiche,
      l'écart (concordant · partiel · écart), dans les deux synthèses.
   5. Gabarit 5 : « pour les captures et le testeur » devient « pour les captures
      et l'inspection par parcours ».
4. **`commands/axes-site.md`** : § Fondations — question d'entrée gagne la fiche du
   site (renvoi au fichier commun) et les tâches du rôle 3 (D5) ; § Fondations —
   les relecteurs, la ligne du rôle 3 : « des tâches de la fiche du site qui
   traversent plusieurs pages » ; § Fondations — phase 5 : la proposition d'une
   tâche par page et sa validation avec la carte (D6) ; § Fondations — la carte : la
   colonne de D6 ; § Fondations — la trace : la phrase de D8 au récap de fin ;
   § Fondations — mode par défaut, la puce de lecture du gabarit 3 de
   `steps/refonte-ecran-gabarits.md` : ce mode n'écrit pas la section « Objectif lu
   à l'aveugle contre fiche » (son rôle 1 ne reçoit pas la question), et sa ligne
   « Usage » porte l'usage de la fiche du site.
5. **`steps/axes-site-gabarits.md`** : en-tête, trou `<TACHES_PARCOURS>` déclaré et
   `<DESCRIPTION_SITE>` redéfini comme en 3.1 ;
   gabarit 1, même reformulation qu'en 3.2 ; gabarit 2, rôle 3 : « choisis de quatre
   à six tâches … d'après ce que le site propose lui-même » devient « joue les tâches
   ci-dessous » suivi de `<TACHES_PARCOURS>` ; gabarit 3 : la colonne de D6 et sa
   règle d'écriture (« non établie »).
6. **Tests touchés par le renommage du rôle 7**, constat :
   `grep -niE "testeur|Agis comme un humain" __tests__/*.js commands/*.md steps/*.md`.
   Le rendu au 2026-11-20 : `refonte-ecran-coherence` cas 4 (les sept rôles nommés)
   et T17 (« rôles 3 (Conformité) et 7 (Testeur par tâches) ») ; ces assertions
   prennent le nouveau nom. `axes-site-gabarits.md` garde « Agis comme un humain »
   (Hors-scope). `axes-site-coherence` cas 34 (« le gabarit de la carte porte la
   page, sa famille, les axes violés et l'ordre ») reste vert : la colonne s'ajoute
   sans en retirer.
7. **`PLAFOND_STEPS`** rehaussé au poids mesuré après rédaction définitive, marge
   nulle, commentaire au format des précédents : texte de gabarit et de procédure
   neuf, qui ne vit que là où l'orchestrateur et les relecteurs le lisent.
8. **Bandeau de supersession** : SKILL-199, § Décision, la clause qui fixe le rôle 7
   « testeur par tâches » (constat : `grep -n "testeur par tâches" specs/skill-199.md`
   rend la ligne 114 au 2026-11-20, à confirmer dans § Décision) : un bandeau d'une
   ligne nommant SKILL-243. SKILL-205 n'en reçoit pas : sa D7 décrit le rôle 3 par
   « des tâches qui traversent plusieurs pages », qui reste vrai.

## Hors-scope

- Un niveau produit calqué sur le niveau marque ; élargir le fichier de marque aux
  utilisateurs et aux tâches ; une ligne du récap « tâches à faire jouer par une
  vraie personne » (écartés le 2026-11-19).
- Rattacher un principe à une tâche : SKILL-247.
- Requalifier le rôle 3 des fondations en inspection par parcours : l'arbitrage n'a
  visé que le rôle 7 de `/refonte-ecran` ; le rôle 3 garde sa consigne hors de ses
  tâches.
- Pondérer les constats par l'usage (colonne « Appui ») : SKILL-244.
- Brancher une source d'usage (statistiques, outil de support) : le skill n'en lit
  aucune ; il recueille ce que l'utilisateur déclare de chaque source (D1).

## Tests

Dans `__tests__/revue-commun-coherence.test.js` (créé par SKILL-242) :

- **F1** — la section `## La fiche d'objectif et l'usage` existe et nomme les cinq
  champs, « une seule » pour la tâche principale, « non mesurable aujourd'hui »,
  `aucune`, et « ce qu'elle dit » pour chaque source d'usage. *Mutation : retirer
  « non mesurable aujourd'hui » → rouge ; retirer « ce qu'elle dit » → rouge.*
- **F3** — la section porte la règle de `<DESCRIPTION_SITE>` (« jamais
  l'utilisateur visé ni la tâche »), et les en-têtes des deux fichiers de gabarits
  redéfinissent ce trou en conséquence. *Mutation : retirer la restriction d'un
  en-tête → rouge.*
- **F2** — la section dit que l'usage ne va à aucun relecteur et que la fiche
  n'entre pas dans le brief. *Mutation : retirer la phrase de l'usage → rouge.*

Dans `__tests__/refonte-ecran-coherence.test.js`, un `describe('SKILL-243 …')` :

- **O1** — § Question d'entrée porte les puces « fiche d'objectif », « ce qu'on sait
  de l'usage » et les profils et tâches du rôle 7 « validés ». *Mutation : retirer
  la puce d'usage → rouge.*
- **O2** — l'ordre de reprise de D7 : `carte-ecrans.md` est nommé avant
  `parametres.md` d'une revue précédente, lui-même avant « ce que le dépôt montre »,
  dans la même phrase. *Mutation : inverser les deux premières → rouge.*
- **O3** — gabarit 1 : ni « Objectif de l'écran » ni `<PROFILS_ET_TACHES>` ni
  `<USAGE>` n'y figurent (barrière). *Mutation : coller `<USAGE>` dans le brief →
  rouge.*
- **O4** — gabarit 2 : seule la consigne du rôle 7 contient `<PROFILS_ET_TACHES>` ;
  aucune consigne ne contient `<USAGE>`. *Mutation : ajouter `<PROFILS_ET_TACHES>`
  au rôle 5 → rouge.*
- **O5** — gabarit 2, rôle 1 : « À quoi sert cet écran, et pour qui ? » figure, et
  sa position dans la consigne précède celle de « ce qui est BIEN » (ancre de la
  mission actuelle). *Mutation : déplacer la question en fin de consigne → rouge.*
- **O9** — gabarit 2 : la consigne du rôle 3 dit que l'objectif « ne prend pas de
  ligne au tableau » ; celle du rôle 4 nomme « l'objectif de l'écran ». *Mutation :
  retirer la phrase du rôle 3 → rouge.*
- **O10** — § Phase 3.5 et § Phase 4 : `regles-et-choix.md` garde « Objectif de
  l'écran ». *Mutation : retirer la mention de la phase 4 → rouge.*
- **O11** — § Règles strictes : la puce « la fiche ne va qu'aux rôles 3, 4 et 7,
  l'usage à aucun relecteur ». *Mutation : retirer → rouge.*
- **O12** — § Question d'entrée : la source **de chaque champ** est affichée, et
  l'ordre est « champ par champ ». *Mutation : retirer « champ par champ » →
  rouge.*
- **O6** — gabarit 2, rôle 7 : titre « Inspection par parcours », les quatre
  questions, « visuellement » présent, « Agis comme un humain » absent. *Mutation :
  remettre la phrase → rouge.*
- **O7** — § Phase 1 : `regles-et-choix.md` porte « Objectif de l'écran ». *Mutation
  : retirer → rouge.*
- **O8** — gabarit 3 : la section « Objectif lu à l'aveugle contre fiche » et la
  ligne « Usage » ; § Récap de fin : « aucune donnée d'usage ». *Mutation : retirer
  la phrase du récap → rouge.*

Dans `__tests__/axes-site-coherence.test.js`, un `describe('SKILL-243 …')` :

- **S1** — § Fondations — question d'entrée porte la fiche du site et les tâches du
  rôle 3 validées. *Mutation : retirer la puce des tâches → rouge.*
- **S2** — gabarit 2, rôle 3 : contient `<TACHES_PARCOURS>`, ne contient plus
  « choisis de quatre à six tâches » ; le trou est déclaré en tête. *Mutation :
  remettre la phrase → rouge.*
- **S3** — gabarit 3 : l'en-tête du tableau est `| Page | Famille | Tâche principale
  | Axes violés | Ordre |` et « non établie » figure dans ses règles d'écriture.
  *Mutation : retirer la colonne → rouge.*
- **S4** — barrière des fondations : le gabarit 1 d'`axes-site` ne contient ni
  `<TACHES_PARCOURS>` ni « fiche » ; dans le gabarit 2, seule la consigne du rôle 3
  contient `<TACHES_PARCOURS>`. *Mutation : ajouter `<TACHES_PARCOURS>` au rôle 1
  → rouge.*
- **S5** — § Fondations — phase 5 : la tâche principale de chaque page est
  proposée et validée avec la carte ; § Fondations — la trace : la phrase de D8 ;
  § Fondations — mode par défaut : la puce du gabarit 3 écarte « Objectif lu à
  l'aveugle contre fiche ». *Mutation : retirer l'une des trois → rouge.*

Tests existants modifiés : Portée 6 (cas 4, T17). Le bandeau de la Portée 8 n'a
pas de test neuf : la convention n'en exige pas.

## Vérification

Depuis le worktree du ticket (après `npm install`) :

```bash
npx vitest run revue-commun-coherence refonte-ecran-coherence axes-site-coherence skill-size-ceiling
npm test
```

Les deux en code 0. Puis, un fichier par commande :
`grep -c "Agis comme un humain" steps/refonte-ecran-gabarits.md` rend `0` ;
`grep -c "Agis comme un humain" steps/axes-site-gabarits.md` rend `1`.

## Challenge

Dosage cas 1 (un challenger, lentilles archi + sceptique combinées), 2026-11-20.

**À trancher**
1. *Hors-scope contre D2 et SKILL-244 D4 — « ce qu'on sait de l'usage » n'est
   qu'une liste de types.* **Révisée, tranchée par l'utilisateur** (option a) :
   chaque source porte ce qu'elle dit, déclaré par l'utilisateur ; le skill ne va
   rien chercher (D1, Hors-scope).

**À regarder**
2. *D6 — aucune règle n'attribue une tâche à une page.* **Révisée, préco non
   contestée** (« ok ») : proposition par page en phase 5, validée avec la carte.
3. *D2 — `<DESCRIPTION_SITE>` peut révéler la fiche.* **Révisée, préco non
   contestée** : la description ne nomme ni l'utilisateur visé ni la tâche.
4. *D3 — question à l'aveugle en phase 1 seule ou aussi en 4 ?* **Révisée, préco
   non contestée** : aux deux phases.

**Le reste** (précos non contestées)
5. *Portée 3.4 et 4 — gabarit 3 lu par les fondations.* **Révisée** : la puce de
   lecture des fondations écarte la section à l'aveugle et nomme la ligne Usage.
6. *D1/D7 — reprise « d'une revue précédente » fausse pour les fondations.*
   **Révisée** : les fondations reprennent leur passe précédente, sinon le dépôt
   (D5).
7. *D7 — sources partielles, carte sans colonne, correspondance page/écran.*
   **Révisée** : champ par champ, carte ancienne sans effet, ligne proposée et
   corrigée par l'utilisateur.
8. *D3 — rôles 3 et 4 ne savent pas quoi faire de la fiche.* **Révisée** : une
   phrase par consigne.
9. *Portée 6 — « le testeur » du gabarit 5.* **Révisée** : grep élargi, gabarit 5
   réécrit (Portée 3.5).
10. *Portée 8 — bandeau SKILL-205 sans cible.* **Révisée** : retiré.
11. *Tests — barrière côté fondations.* **Révisée** : S4.
12. *Tests — clauses sans garde.* **Révisée** : O10, O11, O12, S5.
13. *Tests O5 sans ancre.* **Révisée** : ancre « ce qui est BIEN ».
14. *Vérification — `grep -c` à deux fichiers.* **Révisée** : un grep par fichier.
