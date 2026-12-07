# Mode `--controle` de `/refonte-ecran`

Ce fichier porte le déroulé du mode `/refonte-ecran <écran> --controle`, que
`commands/refonte-ecran.md` pointe (§ Mode --controle) et que tu ne lis que quand le
drapeau est passé, en entier et une seule fois. Le mode se lance **à la main, après
livraison** : il confronte la page livrée à ce que la refonte avait décidé. Il est
générique, comme la commande : aucun projet n’y est écrit, chaque donnée propre à un écran
est un trou nommé. Il ne recopie rien de ce qu’il réutilise : il le cite par fichier et
titre de section.

**Substitutions** — les trous que TOI, orchestrateur, résous avant d’exécuter une étape.
Ceux qui sont propres au mode : `<AAAA-MM-JJ>` la date de la trace contrôlée, dans le nom de
son dossier ; `<ADRESSE_LIVREE>` l’adresse de la page livrée. Les autres renvoient à la
commande (`commands/refonte-ecran.md`, § Arguments, ses substitutions) : `<ECRAN>` l’écran
passé en argument ; `<DATE>` la date du jour (AAAA-MM-JJ), celle du contrôle ;
`<DOSSIER_REVUE>` et `<DOSSIER_ORCHESTRATION>` les deux dossiers de travail de la barrière,
résolus au déroulé (étape 1) ; `<DOSSIER_TRACE>` le dossier des revues du projet ;
`<EMPLACEMENT_REGLES>` le dossier des règles du projet ; `<RACINE_PROJET>` la racine du
projet. Les gabarits de `steps/refonte-ecran-gabarits.md` ont les leurs : `<OBJET>`,
`<MAQUETTES>`, `<FACTICE>`, `<NOTE_ACCES>`, `<PROFILS_ET_TACHES>` et
`<PRINCIPES_ET_DECISIONS>`.

## Ce que le mode réutilise

Chaque renvoi se lit à l’endroit nommé, jamais dans une copie :

- **la barrière et le lancement des relecteurs**, **l’accès au site** :
  `steps/revue-commun.md`, § La barrière des relecteurs vierges, § Le lancement des
  relecteurs, § L’accès au site, § La fiabilité des constats ;
- **les consignes des rôles 3 et 7, le brief** : `steps/refonte-ecran-gabarits.md`,
  gabarits 1 et 2 ;
- **les blocs qui résolvent les dossiers, le paragraphe du navigateur de l’utilisateur** :
  `commands/refonte-ecran.md`, § Les relecteurs et § Phase 0.

Lis `steps/revue-commun.md` et le fichier des gabarits en entier, une seule fois, à la
question d’entrée, comme la commande le fait. Leurs chemins absolus se résolvent par
`homedir()`, comme ceux de la commande (§ Arguments).

## Question d’entrée

Présente **en un bloc**, puis **attends la réponse** : c’est le seul arrêt du mode avant son
rendu final. Seule la réponse lance les captures.

- **La trace contrôlée** : le dossier `<DOSSIER_TRACE>/<ECRAN>-<AAAA-MM-JJ>/` à la date la plus
  grande. `<DOSSIER_TRACE>` est proposé d’après ce que le dépôt montre (le dossier qui
  contient un `<ECRAN>-<AAAA-MM-JJ>/parametres.md`) ; l’utilisateur le corrige ; un dossier dont
  le nom contient `-maquette-` n’est jamais une trace contrôlée : c’est celui d’une passe
  `--maquette` (`commands/refonte-ecran.md`, § Mode --maquette), qui ne livre aucune page à
  contrôler.
- **L’adresse de la page livrée** : proposée d’après le champ `url` de la configuration de
  la phase 0 que porte la trace ; l’utilisateur la corrige (la livraison peut se contrôler
  sur un autre environnement). Elle devient `<ADRESSE_LIVREE>`. Une trace faite par le
  navigateur de l’utilisateur ne porte pas cette configuration : `config.json` et le script ne
  servent pas à cet accès, et `config-maquette.json`, seule présente, a pour `url` le `file://`
  de la maquette, jamais l’adresse d’une page. L’adresse se lit alors dans `parametres.md` de la
  trace, avec les écrans de référence, les états et le sélecteur du premier élément utile : ce
  sont les valeurs dont la phase 0 de la commande tire sa configuration.
- **L’accès** : les trois formes de `steps/revue-commun.md`, § L’accès au site, avec sa règle
  de reprise : un état de session n’est jamais repris ; le navigateur de l’utilisateur l’est,
  depuis le `parametres.md` de la trace.
- **Ce qui est repris de la trace, affiché sans être redemandé** : les écrans de référence,
  les états et le sélecteur du premier élément utile (la configuration de la phase 0, ou
  `parametres.md` quand la trace n’en porte pas) ; la
  fiche d’objectif, les profils et tâches du rôle 7, l’emplacement des règles, la règle de
  marque et la ligne « Ampleur » (`parametres.md`).

**Arrêts d’anomalie**, avant toute capture, chacun nommé : dis lequel, sans rien créer.

- aucune trace de cet écran ;
- une trace sans `decisions.md` : celle d’une refonte interrompue ;
- une trace dont `parametres.md` ne porte pas de ligne « Ampleur : » : celle d’un `--audit`,
  qui n’a livré aucune maquette, donc aucun écran livré à lui confronter ;
- la règle de l’écran (`<EMPLACEMENT_REGLES>/<ECRAN>.md`) absente ;
- un dossier `controle-<DATE>/` déjà présent dans la trace (un contrôle du même jour) : le
  mode n’écrase rien, l’utilisateur le déplace ou le supprime.

## Le déroulé

Aucune phase de la commande n’est jouée ; le mode a ces six étapes.

1. **Dossiers.** `<DOSSIER_REVUE>` et `<DOSSIER_ORCHESTRATION>` se résolvent par les deux blocs
   de `commands/refonte-ecran.md`, § Les relecteurs, en leur passant `<ECRAN>-controle` à la
   place de `<ECRAN>` : un contrôle ne partage pas le dossier d’une refonte du même jour.
2. **Captures de la page livrée.** La configuration de la phase 0 de la trace (celle dont la
   sortie est `captures/`, pas `captures-maquette/` ; une par page si la trace en porte
   plusieurs) est rejouée par `tools/refonte-ecran/captures.mjs`, avec l’adresse validée et la
   sortie absolue `<DOSSIER_REVUE>/captures-livre/`. L’`etatSession` de la trace n’est **jamais**
   repris (règle de reprise de la question d’entrée) : la configuration rejouée n’en porte pas
   pour l’accès public, et porte pour un état de session le seul chemin que l’utilisateur désigne
   à la question d’entrée de ce contrôle. Une trace sans configuration de la phase 0 (accès par le
   navigateur de l’utilisateur) : la configuration s’écrit comme à la phase 0 de la commande,
   d’après `parametres.md`, jamais d’après `config-maquette.json`. Écris-la dans
   `<DOSSIER_ORCHESTRATION>` et joue le script comme la phase 0 de la commande, en lui passant la
   configuration puis `<RACINE_PROJET>`. Un accès par le navigateur de l’utilisateur suit le
   paragraphe de cette phase 0, sur les écrans, les états et le sélecteur que la question
   d’entrée a repris, avec la même sortie. Les arrêts d’anomalie de la phase 0 (Playwright
   absent, page de connexion, cadre refusé) valent ici.
3. **`regles-et-choix.md`**, dans `<DOSSIER_REVUE>` (son chemin est `<PRINCIPES_ET_DECISIONS>`
   dans les consignes) : les règles des trois niveaux qui
   existent (la règle de l’écran comprise, avec ses principes, ses décisions en vigueur et ses
   acquis à protéger) ; les lignes ✅ du `decisions.md` de la trace, sous un titre
   « Décisions du registre » (ni ❌, ni 🔎, ni 🎫) ; la fiche d’objectif sous
   « Objectif de l’écran » (sans l’usage) ; la règle de marque quand la trace en retient une.
   Chaque ligne à contrôler porte un repère `[C<n>]`, comme en phase 3.5 de la commande.
4. **Brief** (gabarit 1) : `<MAQUETTES>` vaut `<ADRESSE_LIVREE>`, `<OBJET>` vaut « la page
   livrée », `<FACTICE>` vaut « rien : la page est réelle », `<NOTE_ACCES>` suit la règle de la
   phase 1 de la commande. La description du site, les écrans de référence et la liste des
   thèmes se recopient du brief de la trace ; l’index décrit les captures de `captures-livre/`.
5. **Deux relecteurs, lancés dans un seul message**, selon `steps/revue-commun.md`, § Le
   lancement des relecteurs : le **rôle 3** (consigne du gabarit 2, son complément marque
   quand une règle de marque est retenue) et le **rôle 7** (consigne du gabarit 2,
   `<PROFILS_ET_TACHES>` recopié **mot pour mot** du `parametres.md` de la trace). Aucun autre
   rôle. Si `parametres.md` ne porte ni profils ni tâches, le rôle 7 n’est pas lancé et le
   rendu le dit.
6. **Lecture.** Les deux rapports lus en entier. Pour chaque ligne du tableau final du rôle 3
   rendue `violé` ou `absent`, la preuve citée est ouverte (`steps/revue-commun.md`, § La
   fiabilité des constats) : non retrouvée, la ligne reste dans la liste, marquée « non
   retrouvé », jamais retirée.

## Ce que le mode rend

Un fichier `controle.md` dans `<DOSSIER_ORCHESTRATION>`, présenté à l’utilisateur :

- **La liste des écarts** : chaque repère `[C<n>]` que le rôle 3 ne dit pas `respecté` (un
  repère absent du tableau compte `partiel`, « non tranché »), avec son statut et sa mesure ou
  sa preuve. La conformité **fait foi**. Quand la ligne « Ampleur » dit « correctifs ciblés »,
  un écart constaté sur un bloc non visé est marqué « hors périmètre » : c’est la dette que le
  récap de la refonte avait nommée, listée, pas retirée.
- **Le tableau avant / maquette / livré** : la forme des deux tableaux de la section
  « Avant / après » du gabarit 3 (`steps/refonte-ecran-gabarits.md`), avec une troisième
  colonne. Les sources : les rapports du rôle 7 de la trace (`retours/existant/7-taches.md`,
  `retours/7-taches.md`) et celui du contrôle ; les `mesures.json` de la trace (captures de
  l’existant, captures de la maquette) et celui de `captures-livre/`. Une source que la trace
  ne porte pas s’écrit « absent de la trace ».
- **Les parcours** : seul le nombre de gestes est comparé. Les retours du rôle 7 sont listés à
  part, sous « Hypothèses », jamais comptés comme écarts.
- **Les deux réserves**, écrites telles quelles : « Un écart entre deux passes de parcours peut
  venir de la passe, pas du design. » et « La maquette et la page livrée ne portent pas les
  mêmes données. »

## La trace et le registre

Le mode copie dans `<DOSSIER_TRACE>/<ECRAN>-<AAAA-MM-JJ>/controle-<DATE>/` (dans la trace
contrôlée) : `controle.md`, le brief, les consignes données, les deux rapports `.md`, la
configuration rejouée (aucune pour un accès par le navigateur de l’utilisateur, où le script ne
tourne pas), `captures-livre/` avec son `mesures.json` (les captures communes, au
format de la trace de la commande, § Trace dans le dépôt).

Puis il ajoute au `decisions.md` de la trace, dans une section `## Contrôles` en fin de fichier
(créée au premier contrôle), une ligne : « Contrôlé le <DATE> sur <ADRESSE_LIVREE> : <n>
écart(s), dont <m> hors périmètre — controle-<DATE>/controle.md ». `<n>` est le nombre de lignes
de la liste des écarts. Hors de `controle-<DATE>/` et de ses deux dossiers de travail, c’est la
seule écriture du mode.

## Ce que le mode ne fait pas

Il ne corrige rien, n’écrit dans aucune règle, n’ouvre aucun ticket et ne commite pas : la
trace et la ligne du registre sont laissées en arbre de travail, et le rendu les nomme. Il
n’est branché sur aucun autre skill : il se lance à la main, un écran à la fois.
