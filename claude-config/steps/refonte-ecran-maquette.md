# Mode `--maquette` de `/refonte-ecran`

Ce fichier porte le déroulé du mode `/refonte-ecran <écran> --maquette <fichier>`, que
`commands/refonte-ecran.md` pointe (§ Mode --maquette) et que tu ne lis que quand le
drapeau est passé, en entier et une seule fois. Le mode relit une maquette **déjà faite** —
née d’une conception ou d’une maturation, sur un écran neuf ou un bloc neuf, avec ses
questions déjà tranchées — par des relecteurs vierges : c’est la phase 4 de la refonte
complète, seule et en petit. Il saute l’audit d’une prod qu’on remplace (phases 0, 1 et 2)
et la conformité doublée de la phase 3.5. Il est générique, comme la commande : aucun
projet n’y est écrit, chaque donnée propre à un écran est un trou nommé. Il ne recopie rien
de ce qu’il réutilise : il le cite par fichier et titre de section.

**Substitutions** — les trous que TOI, orchestrateur, résous avant d’exécuter une étape.
Ceux qui sont propres au mode : `<FICHIER_MAQUETTE>` le chemin de la maquette, relatif à la
racine du projet (l’argument du drapeau) ; `<NOM_MAQUETTE>` le nom de fichier de la maquette
sans son extension. Les autres renvoient à la commande (`commands/refonte-ecran.md`,
§ Arguments, ses substitutions) : `<ECRAN>` l’écran passé en argument ; `<DATE>` la date du
jour (AAAA-MM-JJ) ; `<DOSSIER_REVUE>` et `<DOSSIER_ORCHESTRATION>` les deux dossiers de
travail de la barrière, résolus au déroulé (étape 1) ; `<DOSSIER_TRACE>` le dossier des
revues du projet ; `<EMPLACEMENT_REGLES>` le dossier des règles du projet ;
`<RACINE_PROJET>` la racine du projet. Les gabarits de `steps/refonte-ecran-gabarits.md` ont
les leurs : `<OBJET>`, `<MAQUETTES>`, `<FACTICE>`, `<NOTE_ACCES>`, `<PROFILS_ET_TACHES>` et
`<PRINCIPES_ET_DECISIONS>`.

## Ce que le mode réutilise

Chaque renvoi se lit à l’endroit nommé, jamais dans une copie :

- **la barrière et le lancement des relecteurs, la fiabilité des constats, les écrans de
  référence, la fiche d’objectif** : `steps/revue-commun.md`, § La barrière des relecteurs
  vierges, § Le lancement des relecteurs, § La fiabilité des constats, § Les écrans de
  référence, § La fiche d’objectif et l’usage ;
- **le brief, les consignes des rôles, la synthèse, le registre, l’outil de maquette** :
  `steps/refonte-ecran-gabarits.md`, gabarits 1 à 5 ;
- **les blocs qui résolvent les dossiers, la règle de retrait du rôle 3, les compléments
  marque, les trois niveaux de règles, le script de captures, les repères `[C<n>]`, le
  passage groupe par groupe, la trace** : `commands/refonte-ecran.md`, § Les relecteurs,
  § Les règles, § Question d’entrée, § Phase 0, § Phase 3.5, § Phase 4, § Phase 5, § Trace
  dans le dépôt.

Lis `steps/revue-commun.md` et le fichier des gabarits en entier, une seule fois, à la
question d’entrée, comme la commande le fait. Leurs chemins absolus se résolvent par
`homedir()`, comme ceux de la commande (§ Arguments).

## Question d’entrée

Présente **en un bloc**, puis **attends la réponse** : c’est le seul arrêt du mode avant le
tri. Seule la réponse lance les captures. Propose des valeurs d’après ce que le dépôt
montre ; chaque champ suit la règle de proposition de la question d’entrée de la commande
(`commands/refonte-ecran.md`, § Question d’entrée), citée et non recopiée.

- **L’écran et la maquette** : l’écran visé (l’argument) et `<FICHIER_MAQUETTE>`.
- **Les écrans de référence** : un nom, une largeur, une hauteur chacun, plus, par écran,
  les **états à capturer** (une suite de clics et de défilements) et le sélecteur du
  **premier élément utile**, que le script de captures exige. Leur liste suit les quatre
  régimes de `steps/revue-commun.md`, § Les écrans de référence. Pas d’adresse à demander :
  la maquette se lit en `file://`, sur sa copie.
- **Le dossier des revues** du projet, qui devient `<DOSSIER_TRACE>`.
- **Le périmètre jugé**, deux listes : ce qui est **neuf**, ce qui est seulement
  **reproduit** de l’existant. Seul le neuf est jugé.
- **La liste du factice** de la maquette (ce qu’elle invente), qui devient `<FACTICE>` avec
  le reproduit ajouté (voir « Brief »).
- **La fiche d’objectif** entière et **ce qu’on sait de l’usage**, selon
  `steps/revue-commun.md`, § La fiche d’objectif et l’usage, avec la source de chaque champ ;
  puis les **profils et tâches du rôle 7**, dérivés de la fiche et **validés** dans la même
  réponse.
- **L’emplacement des règles** du projet et la **règle de marque** (un chemin, ou `aucune`),
  comme la question d’entrée de la commande.
- **La règle de l’écran** qui recevra les décisions : existante, ou à créer
  (`<EMPLACEMENT_REGLES>/<ECRAN>.md`).
- **La liste des relecteurs**. Le jeu par défaut est celui d’une passe éprouvée :
  conformité (rôle 3), parcours (rôle 7), accessibilité (rôle 8). L’utilisateur peut le
  réduire à un seul relecteur (un petit écran), ou y ajouter le rôle 1. Les rôles 2, 4, 5 et
  6 ne sont pas proposés : leur intérêt est l’existant, les règles ou les concurrents, et ce
  mode juge un neuf déjà tranché. La règle de retrait du rôle 3 est celle de la commande
  (`commands/refonte-ecran.md`, § Les relecteurs) : sans règle écrite à aucun des trois
  niveaux ni règle de marque retenue, le rôle 3 est retiré et la liste le dit.
- **Le préalable** : la maquette ne porte plus de variante ni de question ouverte.
  L’utilisateur le confirme dans sa réponse ; ce n’est pas mesurable.

**Arrêts d’anomalie**, chacun nommé : dis lequel, sans rien créer. Les cinq premiers se
constatent avant toute capture et avant d’écrire quoi que ce soit (le dossier se constate par
son chemin résolu à l’étape 1 du déroulé, sans le créer) ; le sixième, au lancement.

- `<FICHIER_MAQUETTE>` absent du projet ;
- maquette non autonome : elle charge une ressource relative que la copie perdrait
  (`steps/refonte-ecran-gabarits.md`, gabarit 5, « Autonome ») ;
- préalable non confirmé, ou démenti par la réponse ;
- aucun relecteur restant après les retraits (par exemple, la liste réduite au rôle 3, retiré
  faute de règle) ;
- `<DOSSIER_REVUE>` déjà présent : le mode n’écrase rien, l’utilisateur le déplace ou le
  supprime ;
- agent `relecteur-ecran` inconnu de la session (`steps/revue-commun.md`, § Le lancement des
  relecteurs).

Écris les paramètres retenus dans `parametres.md` de `<DOSSIER_ORCHESTRATION>`, fiche
d’objectif et usage compris, **après** les cinq premières anomalies de la liste, et seulement si
aucune n’est constatée : une anomalie ne laisse aucun fichier derrière elle, et n’écrase pas
la trace d’une passe précédente.

## Le déroulé

Aucune phase de la commande n’est jouée ; le mode a ces six étapes.

1. **Dossiers.** `<DOSSIER_REVUE>` et `<DOSSIER_ORCHESTRATION>` se résolvent par les deux
   blocs de `commands/refonte-ecran.md`, § Les relecteurs, en leur passant
   `<ECRAN>-maquette-<NOM_MAQUETTE>` à la place de `<ECRAN>` : une passe sur une maquette ne
   partage ni le dossier d’une refonte complète, ni celui d’une passe sur une autre maquette
   du même écran, le même jour.
2. **Copie et captures.** La maquette est copiée dans `<DOSSIER_REVUE>`, comme en
   `commands/refonte-ecran.md`, § Phase 4 : les relecteurs ne lisent qu’elle, jamais le
   fichier du projet. Les captures passent par `tools/refonte-ecran/captures.mjs`, avec une
   configuration (`config-maquette.json` dans `<DOSSIER_ORCHESTRATION>`) dont l’adresse est
   l’URL `file://` de la **copie** — le script refuse un chemin de disque nu — et la sortie
   absolue `<DOSSIER_REVUE>/captures-maquette/`. Écris-la d’après `parametres.md` et joue le
   script comme la phase 0 de la commande, en lui passant la configuration puis
   `<RACINE_PROJET>` ; l’arrêt d’anomalie de cette phase pour Playwright absent du projet
   vaut ici.
3. **`regles-et-choix.md`**, dans `<DOSSIER_REVUE>` (son chemin est
   `<PRINCIPES_ET_DECISIONS>` dans les consignes), lu par le seul rôle 3 : les règles des
   trois niveaux qui existent (la règle de l’écran comprise, avec ses décisions en
   vigueur) ; la règle de marque, si elle est retenue ; la fiche d’objectif sous
   « Objectif de l’écran » (sans l’usage) ; une section « Parties reproduites de
   l’existant », avec cette ligne mot pour mot : « ces parties existent déjà dans le produit :
   signale si le neuf les répète » ; chaque ligne à contrôler porte un repère `[C<n>]`
   (`commands/refonte-ecran.md`, § Phase 3.5). La section des parties reproduites ne prend
   pas de repère : ce n’est pas une règle.
4. **Brief** (gabarit 1), sans trou neuf : `<MAQUETTES>` est la copie, `<OBJET>` vaut « la
   maquette », `<NOTE_ACCES>` est vide (la maquette en `file://` reste jouable). Le reproduit
   entre dans `<FACTICE>`, dont le gabarit dit déjà qu’un relecteur ne le note pas comme
   défaut : seul le rôle 3 sait, par `regles-et-choix.md`, que ces parties existent dans le
   produit. La liste fixe des thèmes est posée avant le lancement.
5. **Lancement** des relecteurs retenus, dans un seul message, par `steps/revue-commun.md`,
   § Le lancement des relecteurs, avec les compléments marque de la commande
   (`commands/refonte-ecran.md`, § Les relecteurs, « Le lancement »). Les consignes
   (gabarit 2) s’écrivent dans `consignes-relecteurs.md` de `<DOSSIER_ORCHESTRATION>` ;
   `<PROFILS_ET_TACHES>` est celui de la question d’entrée. Le rôle 8 reçoit le socle commun,
   puis sa consigne, comme les autres : il ne lit aucune règle, et `regles-et-choix.md` ne lui
   est pas donné. Une fois les relecteurs lancés, rends la main : leurs
   notifications reprennent le déroulé à l’étape 6 (`steps/revue-commun.md`, § Le lancement
   des relecteurs).
6. **Synthèse.** Lis tous les rapports en entier, vérifie les constats
   (`steps/revue-commun.md`, § La fiabilité des constats), puis écris `synthese.md` dans
   `<DOSSIER_ORCHESTRATION>` sur le gabarit 3, réduit. La légende ne garde que les rôles
   lancés. La ligne « Usage » vient de la question d’entrée. Les sections omises :
   « Avant / après » (il n’y a pas d’existant relu), le groupe « À protéger » (il n’y a ni
   relecture de l’existant ni acquis), « Objectif lu à l’aveugle contre fiche » quand le
   rôle 1 n’est pas retenu, et « Impression contre personnalité », même avec une règle de
   marque retenue : elle compare les trois mots des rôles 1 et 2, et le rôle 2 n’est jamais
   lancé dans ce mode.

## Le tri

Présente d’abord la synthèse, puis passe les groupes comme en `commands/refonte-ecran.md`,
§ Phase 4. Les groupes `bloquant` et `important` (gravité retenue) passent un par message :
ce que disent les relecteurs (qui, chiffres mesurés), son appui et sa gravité retenue, puis
l’avis de l’agent, puis « Ce que je propose d’acter », en liste numérotée. Les groupes
`mineur` passent ensemble, en un seul message, après eux. Les marques 🔎 et 🎫 de la phase 4
s’appliquent. Un groupe qui ne touche que le reproduit sort de ces deux séries : il est rendu
« hors périmètre », en un message, après les groupes du périmètre, et l’utilisateur peut en
faire repasser un seul, à part.

**Arrêt** à chaque message : seule la réponse de l’utilisateur lance le suivant
(`commands/refonte-ecran.md`, § Les phases, règle des arrêts). Rends la main.

## La fin

La maquette du projet (`<FICHIER_MAQUETTE>`) est corrigée de ce qui est acté.

Les décisions s’écrivent dans la règle de l’écran, `<EMPLACEMENT_REGLES>/<ECRAN>.md`, sous
« les décisions en vigueur », comme en `commands/refonte-ecran.md`, § Phase 5. Si la règle
n’existe pas, elle est créée, avec des `paths:` proposés d’après les fichiers que le dépôt
montre, et validés par l’utilisateur. Le mode n’écrit aucun principe numéroté, ni la règle
de famille, du site ou de la marque : il ne relit pas la prod, il n’a donc pas de quoi
fonder un principe, ni une décision qui engage les pages voisines.

Le registre `decisions.md` suit le gabarit 4, sans « Décisions de la phase 2 » ni
« À protéger ». À la place de l’en-tête « Chaque groupe a été présenté… », une section
« Mineurs passés ensemble » dit que les groupes `mineur` ont été tranchés en un seul
message, non un par un ; elle est écrite sur le modèle de la section « Hors périmètre » de
`commands/refonte-ecran.md`, § Phase 5.

Le récap rend les règles écrites ou créées et leurs `paths:`, le registre, le chemin de la
trace, les 🎫 notés et les 🔎 restants. Les décisions et les principes **candidats** au-delà
de l’écran, qu’un principe émerge ou qu’une décision semble valoir pour d’autres pages, y sont
listés : ils ne sont écrits nulle part, et `/axes-site --relire`, qui voit plusieurs pages, en
jugera.

**Arrêt** : l’utilisateur valide la règle touchée, ses `paths:` si elle est créée, et le
registre.

## La trace

Le mode copie, depuis `<DOSSIER_REVUE>` et `<DOSSIER_ORCHESTRATION>`, dans
`<DOSSIER_TRACE>/<ECRAN>-maquette-<NOM_MAQUETTE>-<DATE>/`, un contenu sur le modèle de
`commands/refonte-ecran.md`, § Trace dans le dépôt, sans `synthese-existant.md`,
`retours/existant/` ni `acquis-phase-1/` : `parametres.md`, le brief, les consignes données,
`retours/`, `synthese.md`, `decisions.md`, les captures de la maquette et leur
`mesures.json`, la configuration des captures.

## Ce que le mode ne fait pas

Il ne relit pas la prod, n’écrit aucun principe, ni la règle de famille, du site ou de la
marque, n’ouvre aucun ticket et ne commite pas : la maquette corrigée, la règle écrite ou
créée et la trace sont laissées en arbre de travail, et le récap les nomme. Une trace
`--maquette` ne sert ni de revue précédente à la refonte complète, ni de trace contrôlée à
`--controle` (`steps/refonte-ecran-controle.md`, § Question d’entrée). Il n’est branché sur
aucun autre skill : il se lance à la main, un écran à la fois.
