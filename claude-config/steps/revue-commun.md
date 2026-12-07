# Socle commun des revues d’écran

Ce fichier porte ce que `commands/refonte-ecran.md` et le mode fondations de
`commands/axes-site.md` partagent sur la **conduite d’une revue** : la barrière des
relecteurs vierges, leur lancement, l’accès au site, les écrans de référence, la fiche
d’objectif et l’usage. Chaque commande le lit en entier, une seule fois, à sa question d’entrée, puis le cite par son
chemin et le titre de la section — jamais par « l’autre commande ». Il est générique :
aucun projet n’y est écrit, chaque donnée propre à une revue est un trou nommé. Ce qui
reste propre à chaque commande reste chez elle : les blocs `bash` qui résolvent ses
dossiers, la liste des fichiers de chaque dossier, ce qu’elle ajoute au lancement.

**Substitutions** — les trous que TOI, orchestrateur, résous en lisant ce fichier :
`<DOSSIER_REVUE>` le dossier de revue de la barrière, hors de tout dépôt ;
`<DOSSIER_ORCHESTRATION>` son dossier frère, pour ce que seul l’orchestrateur lit ;
`<RACINE_PROJET>` la racine du projet ; `<EMPLACEMENT_REGLES>` le dossier des règles du
projet ; `<DESCRIPTION_SITE>` la prose du brief commun qui dit ce qu’est le site (§ La
fiche d’objectif et l’usage). Chaque commande déclare chez elle les trous qui lui sont
propres.

## La barrière des relecteurs vierges

Cette section est le domicile de la barrière : où travaillent les relecteurs vierges,
pourquoi, et ce que l’orchestrateur garde pour lui.

Pour rester vierges, les relecteurs travaillent depuis un **dossier de revue hors de
tout dépôt**, sous le dossier temporaire du système (`os.tmpdir()`). `<projet>` est le
nom du dossier de `<RACINE_PROJET>`, calculé par la commande elle-même. Chaque commande
dit comment son dossier se nomme et le résout par son propre bloc `bash` ; la sortie de
ce bloc est `<DOSSIER_REVUE>`. La raison : une règle dont les `paths:` couvrent ce que
le relecteur lit s’injecterait chez un relecteur censé être vierge, et un dépôt entier
est lisible par qui y met le pied.

`<DOSSIER_REVUE>` ne porte que ce qu’un relecteur lit ou écrit, `retours/` compris. Tout
autre fichier que l’orchestrateur écrit pour lui-même va dans `<DOSSIER_ORCHESTRATION>`,
le dossier frère, sous `os.tmpdir()` lui aussi, que chaque commande résout par un second
bloc `bash`. Le critère est qui écrit le fichier et pour qui, pas sa sensibilité
estimée.

## Le lancement des relecteurs

Cette section est le domicile de la procédure de lancement des relecteurs : ce qu’on leur
donne, comment on les lance, et ce que l’orchestrateur fait ensuite.

Écris le brief, puis les consignes retenues. Le prompt d’un relecteur ne contient **rien
de la conversation** : ni résumé, ni intention, ni « où regarder » — le socle commun et
la consigne de son rôle, le chemin de `<DOSSIER_REVUE>`, son rôle, et les compléments que
la commande prévoit pour ce rôle, rien d’autre. Les relecteurs sont des agents
`relecteur-ecran` (`subagent_type: "relecteur-ecran"`), dont le modèle et l’effort sont
épinglés par leur agent-def, quel que soit le réglage de la session ; ils sont lancés
**tous dans un seul message**, en arrière-plan. Un agent `relecteur-ecran` inconnu de la
session (ouverte avant la livraison de son agent-def : l’appel échoue) est un arrêt
d’anomalie : dis de relancer la session, sans repli sur un autre type d’agent, qui
ramènerait l’héritage du modèle de la session. Chacun utilise
son propre Playwright en Node, jamais un panneau de navigateur partagé, et n’accepte
aucune bannière de cookies. Chacun écrit son rapport dans `retours/<n>-<rôle>.md` de
`<DOSSIER_REVUE>` et répond en cinq lignes au plus. Quand ils sont lancés, rends la
main : leurs notifications reprennent le déroulé. Lis **tous** les rapports en entier
avant de regrouper.

## L’accès au site

Cette section est le domicile de l’accès au site : ses trois formes, ce que chacune
exige, et sa reprise d’une revue précédente. Une commande qui n’en offre que certaines
le dit à sa question d’entrée.

L’**accès** au site : **public** (défaut, aucun `etatSession`), **navigateur de
l’utilisateur** (la phase 0 de `/refonte-ecran`), ou **état de session** pour un site
derrière connexion, avec l’**environnement** qu’il ouvre et le chemin du fichier. Le
skill ne se connecte jamais : il n’entre ni identifiant ni mot de passe et ne crée pas
le fichier. L’utilisateur le produit, **depuis la racine du projet** (pour employer le
Playwright et les navigateurs du projet), en se connectant à la main dans la fenêtre
que Playwright enregistre : `npx playwright codegen --save-storage=<fichier> <adresse>`.
Le fichier vit dans le dossier des sessions,
`<home>/.refonte-sessions/<projet>-<environnement>.json` : hors du projet, hors de
`<DOSSIER_REVUE>`, hors de `<DOSSIER_ORCHESTRATION>` — le script de captures refuse tout
autre emplacement. Recommande un environnement hors production (serveur local,
préproduction, compte de test) ; une session de production n’est employée que si
l’utilisateur la choisit explicitement ici, et ce choix s’écrit dans `parametres.md`
avec l’environnement. Un accès par état de session exige un sélecteur du premier élément
utile **propre à la page connectée** (absent de la page de connexion), faute de quoi une
session expirée ne se voit pas. Le **navigateur de l’utilisateur** passe par Claude in
Chrome, sur sa session déjà ouverte, en **lecture seule** : il exige le même sélecteur,
nomme l’environnement qu’il ouvre, et refuse tout état dont un clic écrit quelque chose
(envoyer, enregistrer, supprimer) ; ses limites sont à la phase 0 de `/refonte-ecran`.
`parametres.md` écrit l’accès retenu et son environnement pour tout accès autre que
public ; pour le navigateur de l’utilisateur, la réponse à la question d’entrée vaut
choix explicite de la production.

L’accès « état de session » n’est jamais repris d’une revue précédente ; l’accès
« navigateur de l’utilisateur » est repris du `parametres.md` le plus récent (la reprise
ignore les dossiers dont le nom contient `-maquette-`, ceux d’une passe `--maquette`, dont
le `parametres.md` ne porte aucun accès), et la question d’entrée l’affiche avec sa source et son environnement (« repris de la revue du
<date> : navigateur de l’utilisateur, production ») ; sinon l’accès proposé est
« public ».

## Les écrans de référence

Cette section est le domicile des écrans de référence : d’où la question d’entrée tire
leur liste, et ce qui la recalcule.

Les **écrans de référence** suivent quatre régimes :

1. **La règle du site déclare des écrans de référence.** « La règle du site » est celle
   que la commande désigne : pour `/refonte-ecran`, le niveau site de son § Les règles ;
   pour les fondations de `/axes-site`, la règle validée « site » à leur question
   d’entrée. Elle est lue dans `<EMPLACEMENT_REGLES>`. La liste proposée **est** celle
   que la règle du site déclare, entière : chaque écran déclaré, avec sa largeur et sa
   hauteur, ni plus ni moins. La question d’entrée cite le fichier et la section d’où
   elle la tient (exemple : `site.md`, § Paliers, huit écrans).
2. **Préséance sur une revue précédente.** Quand la commande reprend une revue
   précédente, son `parametres.md`, dans le régime 1, ne fournit plus les écrans.
   S’il en listait d’autres, la question d’entrée nomme l’écart (écrans absents de la
   revue précédente, ou en trop) : la règle l’emporte. Les autres champs de l’écran de
   référence, quand la commande les demande (adresse, états, sélecteur du premier
   élément utile), gardent leur source : revue précédente, sinon ce que le dépôt montre.
3. **Aucune règle du site, ou une règle sans écrans de référence.** Sans règle du site
   qui déclare des écrans de référence, le repli s’applique (revue précédente quand la
   commande en reprend une, sinon le dépôt) ; dis qu’aucune règle du site n’en
   déclare : l’absence se voit, elle ne se présume pas.
4. **La réponse retire un écran de la règle.** L’utilisateur garde la main sur la
   liste : un écran de la règle que la réponse retire s’écrit dans `parametres.md` avec
   la raison donnée, à côté de la source de la liste.

Si la réponse corrige l’emplacement des règles, la liste des écrans dépend d’une valeur
changée : relis la règle du site au nouvel emplacement et recalcule la liste des écrans
selon les régimes 1 à 3 avant d’écrire les paramètres retenus.

## La fiche d’objectif et l’usage

Cette section est le domicile de la fiche d’objectif et des données d’usage : ses champs,
leur forme, leur reprise, et la barrière qui les tient hors du brief des relecteurs
vierges.

Une revue se juge contre ce à quoi l’écran sert. La **fiche d’objectif** le dit en cinq
champs, que l’utilisateur donne ou corrige à la question d’entrée. Elle vaut pour **un
écran** (`/refonte-ecran`) ou pour **le site** (les fondations de `/axes-site`, qui n’en
prennent que trois : voir après la liste).

1. **Utilisateur visé** : qui se sert de l’écran (ou du site).
2. **Tâche principale** : **une seule**, ce pour quoi l’utilisateur visé vient.
3. **Tâches secondaires** : les autres tâches que l’écran porte.
4. **Signal de réussite**, facultatif : ce qui montrerait que la tâche principale réussit.
   Il vaut un signal décrit ou la valeur explicite « non mesurable aujourd’hui » ; il
   n’est jamais laissé vide.
5. **Ce qu’on sait de l’usage** : pour chaque source disponible, parmi statistiques de
   visite, retours d’utilisateurs, demandes de support, pratique de l’utilisateur, **ce
   qu’elle dit** — deux ou trois faits courts que l’utilisateur donne à la question
   d’entrée (« 60 % des visites sur mobile », « demandes de support récurrentes sur
   l’export ») — ou `aucune`. Le skill ne va chercher aucune donnée lui-même : il
   recueille ce que l’utilisateur déclare.

Pour **le site**, la fiche n’a que trois champs : l’utilisateur visé (les utilisateurs), les
**tâches clés** — plusieurs, à la place de la tâche principale unique et des tâches
secondaires — et ce qu’on sait de l’usage. Elle n’a ni tâches secondaires ni signal de
réussite : la règle « jamais laissé vide » du signal n’y a pas d’objet.

La fiche s’écrit dans `parametres.md` de `<DOSSIER_ORCHESTRATION>`, avec les autres
paramètres retenus, et se reprend d’une revue précédente ; chaque commande dit d’où elle
la propose, et la question d’entrée affiche la source de chaque champ.

**La barrière : un fait du produit, pas une intention.** L’objectif de l’écran est un fait
du produit ; l’intention de la refonte (ce que l’équipe trouve raté) reste hors de tout ce
que lit un relecteur. La fiche n’entre **jamais** dans le brief commun, lu par tous : elle
va à des rôles nommés, par leurs propres canaux, que chaque commande désigne. Les données
d’usage ne vont à **aucun** relecteur : elles restent chez l’orchestrateur, disent où
regarder, et servent à la synthèse.

La barrière vaut aussi pour la prose que l’orchestrateur écrit lui-même dans le brief :
`<DESCRIPTION_SITE>` dit **ce que le site est et ce qu’il montre** (son domaine, ses
pages, ce qu’on y trouve), **jamais l’utilisateur visé ni la tâche** de l’écran — sinon
le rôle 1 « devine » la fiche, et l’écart que la synthèse mesure vaut « concordant » par
construction. Le coût est accepté : les relecteurs reçoivent un peu moins de contexte.

**`aucune` se dit.** Avec un usage `aucune`, la synthèse et le récap de fin le disent :
« aucune donnée d’usage : la synthèse ne s’appuie que sur la relecture ».

## La fiabilité des constats

Cette section est le domicile de la fiabilité des constats : la preuve de chaque retour,
sa vérification avant la synthèse, l’appui, la gravité retenue et le 🔎 d’office. Les
relecteurs sont des agents : ce qu’ils rendent n’entre pas dans la synthèse sans contrôle
ni pondération. L’échelle de gravité n’est pas recopiée ici : elle est définie dans le
champ « Gravité » du format de rendu du brief (gabarit 1 de chaque fichier de gabarits).

**La preuve, puis sa vérification.** Le champ « Preuve » du format de rendu est une
capture (chemin relatif à `<DOSSIER_REVUE>`) qui montre ce que le relecteur constate, plus
une source (URL) quand le constat invoque une pratique. Avant d’écrire la synthèse, pour
chaque retour `bloquant` ou `important` — gravité du relecteur, **ou** retour d’un groupe
que tu recales en `bloquant` ou `important` (gravité retenue, plus bas) —, ouvre la
**capture** citée (outil `Read` sur l’image) et réponds à une question de fait : la
capture montre-t-elle ce que le constat dit ? La source ne se vérifie pas contre l’écran :
elle soutient la pratique invoquée, et ne sert qu’à poser l’appui « source ». Tu ne
remesures rien : la vérification lit la preuve citée. Quand un constat ne se voit sur
aucune capture (le focus, une touche, un nom lu par un lecteur d’écran), sa preuve peut
être un **fichier de sortie de mesure**, écrit par le relecteur à côté de la capture de
l’état et cité dans le champ « Preuve » : il s’ouvre et se vérifie comme elle (outil
`Read`), et la question de fait est la même — le fichier montre-t-il ce que le constat
dit ? Tu ne remesures rien pour autant : on lit la sortie, on ne rejoue pas le script.
Trois issues :

- **retrouvé** → le retour entre dans la synthèse ;
- **non retrouvé** (ni la capture ni le fichier de mesure cités ne le montrent, aucune preuve
  n’est citée, ou le chemin cité ne s’ouvre pas) → le retour est écarté et listé en fin de synthèse, sous
  **« Non retrouvés »**, avec le relecteur, le titre, la preuve et ce qu’elle montre (ou
  le motif) — jamais supprimé en silence ;
- **non vérifié** → un retour `mineur` d’un groupe resté `mineur` : tu ne l’ouvres pas, et
  il entre dans la synthèse comme un retour retrouvé.

Un retour non retrouvé ne compte ni dans « Qui » ni dans la répartition de son groupe, ni
dans son appui. Les retours qui entrent dans la synthèse, retrouvés ou non vérifiés, sont
les **retours retenus**.

**L’appui.** À côté de « Qui », la synthèse porte l’appui du groupe : une ou plusieurs
valeurs parmi quatre, la plus forte d’abord.

1. **mesure** : un chiffre de `mesures.json`, ou une mesure qu’un relecteur donne avec sa
   méthode ;
2. **source** : une étude, un guide ou une référence du domaine, citée par URL dans le
   champ « Preuve » ;
3. **usage** : un fait d’usage de la fiche (« ce qu’elle dit » de chaque source) corrobore
   le groupe ; tu le poses seul, car seul tu détiens l’usage ;
4. **avis seul** : aucune des trois.

Un groupe qui réunit plusieurs retours — par problème en phase 4 de `/refonte-ecran`,
**par thème** en phase 1 et dans les fondations — porte la réunion des appuis de ses
retours retenus.

**La gravité retenue.** La synthèse porte la répartition des gravités du groupe (« bloquant
×1, mineur ×2 », retours retenus seulement) et une **gravité retenue**, que tu poses en
relisant le groupe contre la fiche d’objectif — la tâche principale de l’écran
(`/refonte-ecran`) ou les tâches clés du site (fondations) — avec l’échelle du champ
« Gravité ». Quand la gravité retenue diffère de la plus haute gravité des relecteurs, la
cellule le dit : « ⚠️ écart : <raison en une phrase> ». Dans la synthèse, la gravité
retenue ordonne les groupes.

**Le 🔎 d’office.** Un groupe dont la gravité retenue est `bloquant` ou `important` et dont
l’appui est **avis seul** prend 🔎 (« à constater avant de s’en servir »), quel que soit le
nombre de relecteurs qui le soulèvent. Pour un groupe qui réunit plusieurs retours, la
règle vaut quand **tous** ses retours `bloquant` ou `important` retrouvés sont « avis
seul ». Le 🔎 s’écrit dans la cellule « Appui », à la suite de l’appui du groupe (« avis
seul 🔎 » ; « mesure 🔎 » quand un retour moins grave apporte une mesure que ses retours
graves n’ont pas, de même pour « source » et « usage ») : la synthèse n’a pas d’autre
marqueur. Il a le même sens que le 🔎 du registre des décisions : un groupe 🔎 qui
aboutit à une décision en phase 4 y entre en 🔎, jamais en ✅, tant qu’il n’est pas
constaté. Application : en phase 4 de `/refonte-ecran`, sur les défauts de conception
seulement (un défaut de maquette, non : il se corrige, il ne fonde rien) ; en phase 1 de
`/refonte-ecran` et en phase 1 des fondations, où l’on relit l’existant sans maquette, donc
sans défaut de maquette, la règle s’applique à **tout** groupe qui la remplit. Rien n’est
retiré : l’utilisateur décide en le sachant.
