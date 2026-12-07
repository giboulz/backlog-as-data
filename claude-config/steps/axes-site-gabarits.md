# Gabarits de `/axes-site`

Ce fichier porte les trois gabarits que `commands/axes-site.md` remplit dans son
mode par défaut, les fondations : le brief commun des relecteurs, les consignes de
leurs cinq rôles, la carte des pages à refondre. On le lit une fois, à la question
d’entrée, et on y revient à la phase qui utilise le gabarit. Les gabarits sont
génériques : aucun projet n’y est écrit, chaque donnée propre à un site est un
trou nommé. Le brief commun et le format de rendu y sont repris de
`steps/refonte-ecran-gabarits.md` (gabarit 1) ; les six champs du format de rendu
restent identiques entre les deux fichiers, un test le garde.

**Substitutions** — les trous que TOI, orchestrateur, remplis avant d’écrire un
gabarit : `<AAAA-MM-JJ>` la date du jour ; `<DOSSIER_REVUE>` le chemin absolu du
dossier de revue, hors de tout dépôt ; `<DOSSIER_ORCHESTRATION>` le chemin absolu
de son dossier frère ; `<DESCRIPTION_SITE>` ce que le site est et ce qu’il montre, en
dix lignes au plus, sans l’utilisateur visé ni la tâche d’un écran, ni les tâches clés du
site (`steps/revue-commun.md`, § La fiche d’objectif et l’usage) ;
`<TACHES_PARCOURS>` les tâches du rôle 3, dérivées des tâches clés de la fiche du site et
validées à la question d’entrée, une par ligne ; `<ADRESSE_BASE>` l’adresse de base du site ; `<PAGES_ECHANTILLON>` les pages
de l’échantillon validé, une par ligne : son nom, son adresse, sa famille
pressentie ; `<TAILLES_ECRAN>` les tailles d’écran de référence, avec leur largeur
et leur hauteur ; `<INDEX_CAPTURES>` le tableau « fichier → ce qu’on voit » du jeu
de captures, par page de l’échantillon ; `<FACTICE>` ce qui est inventé ou de
passage sur le site et ne se note pas comme un défaut ; `<THEMES>` la liste fixe
des thèmes du format de rendu (voir plus bas) ; `<DOMAINE>` le domaine du site, pour
le rôle 4 ; `<REFERENCES_DOMAINE>` les références du domaine, point de départ du
rôle 4 ; `<REGLES_EXISTANTES>` le dossier qui copie les règles existantes, lu par le
seul rôle 5 ; `<LISTE_RELECTEURS>` les rôles retenus à la question d’entrée ;
`<RACINE_PROJET>` la racine du projet, où vit le `node_modules` qui porte
Playwright ; `<LIGNES_CARTE>` une ligne par page de l’échantillon et du reste du
site, tâche principale comprise ; `<NOTE_ACCES>` vide (il disparaît avec son espace), sauf sur un accès par état
de session : la phrase « site derrière connexion : tâches et mesures sur captures »,
écrite en phrase complète — « Site derrière connexion : tâches et mesures sur captures,
pas à l’adresse ; cette note l’emporte sur tout ordre d’ouvrir ou de jouer à
l’adresse. » Les relecteurs n’ont pas de session.

## Gabarit 1 — Brief commun et format de rendu

Fichier `<DOSSIER_REVUE>/brief-relecteurs.md`, lu en premier par chaque
relecteur. Il ne contient que des faits du site : aucune intention de la refonte, et
pas l’objectif du site : il va au seul rôle qui le reçoit ; aucun résumé de la
conversation.

```
# Revue transversale du site — brief commun

<DESCRIPTION_SITE>

**Ce qu’on te donne**
- Ce que tu relis : le site à l’adresse <ADRESSE_BASE>, à travers les pages ci-dessous.
- Un jeu de captures commun à taille réelle, une sortie par page (index
  ci-dessous, chemins relatifs à <DOSSIER_REVUE>).
- Tu travailles UNIQUEMENT depuis le dossier <DOSSIER_REVUE>.
- Playwright se résout avec createRequire("<RACINE_PROJET>/package.json") puis
  require("playwright"). N’ouvre rien d’autre dans <RACINE_PROJET>.

**Pages de l’échantillon**
<PAGES_ECHANTILLON>

**Tailles d’écran de référence**
<TAILLES_ECRAN>

**Index des captures**
<INDEX_CAPTURES>

Une capture ne montre ni survol, ni animation, ni défilement interne : ce qui en
dépend ne se note pas comme absent. Pour le voir, ouvre la page à son adresse.
<NOTE_ACCES>

**Ce qui est factice ou de passage (ne pas le noter comme un défaut de conception)**
<FACTICE>

**Format de rendu obligatoire**
Écris ton rapport dans retours/<n>-<rôle>.md. Pour CHAQUE retour :

### <titre court>
- Thème : un parmi [<THEMES>]
- Constat : ce que tu observes
- Preuve : capture (chemin relatif à <DOSSIER_REVUE>, la tienne ou une du jeu commun) qui montre ce que tu constates ; plus une source (URL) quand le constat invoque une pratique
- Gravité : bloquant (empêche de faire ce pour quoi on est venu) | important (le rend nettement plus difficile) | mineur (le reste)
- Proposition : ce que tu ferais, concrètement
- Écran(s) concerné(s) : <PAGES_ECHANTILLON> (les noms) ou « tous »

Commence par trois à cinq lignes de synthèse, puis les retours, du plus grave au
plus léger. Écris en français.
```

Le thème est ce qui rend le regroupement possible. La liste `<THEMES>` est fixée
**avant** de lancer les relecteurs : ce sont les familles pressenties validées en
phase 0, plus un thème « global ». Elle ne se déduit pas des rapports.

## Gabarit 2 — Consignes des cinq rôles

Fichier `<DOSSIER_ORCHESTRATION>/consignes-relecteurs.md`. Le prompt d’un
relecteur est **le socle commun, puis la consigne de son rôle, rien d’autre** : ni
résumé de la conversation, ni intention, ni « où regarder ». Les rôles retenus sont
ceux de `<LISTE_RELECTEURS>` ; un rôle retiré à la question d’entrée n’est pas
lancé. Ces cinq rôles sont transversaux : ils regardent ce qui traverse les pages,
jamais une page isolée.

### Socle commun — à coller en tête de chaque consigne

> Commence par lire `<DOSSIER_REVUE>/brief-relecteurs.md` (contexte, pages,
> index des captures, format de rendu obligatoire). Travaille depuis le dossier
> `<DOSSIER_REVUE>`. Si tu veux interagir avec le site, utilise Playwright en
> Node, le tien : jamais un panneau de navigateur partagé. Écris tes scripts dans
> `retours/scripts-<n>/`. N’accepte AUCUNE bannière de cookies : choisis
> « Refuser » si l’option existe, sinon lis le DOM sous la bannière ou masque-la en
> CSS. Écris ton rapport dans `retours/<n>-<rôle>.md`, au format du brief, puis
> réponds en cinq lignes au plus.

### Rôle 1 — Incohérences entre pages

> Tu es un designer produit senior, sans aucun contexte sur ce projet. ⛔
> N’ouvre aucun fichier de règles et aucun fichier d’un dépôt : tu juges avec ton
> seul œil. Mission : trouver un même objet de l’interface (une carte, un
> bouton, un statut, une liste, un état vide, un formulaire) montré ou nommé de
> plusieurs façons d’une page à l’autre : forme, place, taille, ordre, libellé,
> comportement. Pour chaque incohérence : les pages concernées, les captures
> côte à côte, et la façon qui te paraît la bonne, avec la raison. Si aucune, dis
> pourquoi. Ne juge pas une page isolément. Rapport :
> `retours/1-incoherences.md`.

### Rôle 2 — Vocabulaire

> Tu es un rédacteur UX, sans aucun contexte sur ce projet. ⛔ N’ouvre aucun
> fichier de règles et aucun fichier d’un dépôt. Mission : relever les libellés
> d’une page à l’autre (titres, boutons, menus, messages, états vides), en
> particulier un même concept nommé de plusieurs façons et deux concepts
> différents nommés pareil. Relève aussi les mots du domaine (`<DOMAINE>`) :
> employés tels qu’un visiteur les emploie, ou en jargon de l’équipe. Pour chaque
> relevé : les libellés, les pages, la capture, et le mot que tu retiendrais.
> Rapport : `retours/2-vocabulaire.md`.

### Rôle 3 — Parcours inter-pages

> Tu es un testeur d’utilisabilité par tâches, sans aucun contexte sur ce projet.
> ⛔ N’ouvre aucun fichier de règles et aucun fichier d’un dépôt. Mission : joue les
> tâches ci-dessous ; chacune se joue en traversant au moins deux pages de
> l’échantillon.
> `<TACHES_PARCOURS>`
> Joue-les à l’adresse <ADRESSE_BASE>, avec Playwright en Node et
> à l’échelle 100 %. <NOTE_ACCES> Agis comme un humain : cherche d’abord visuellement, sur une
> capture de ton état courant, où cliquer ; le code ne sert qu’à exécuter le clic
> décidé en regardant. Pour chaque tâche : réussie, difficile ou échouée ; nombre
> de gestes ; ce qui a gêné ou rassuré au passage d’une page à l’autre (repères,
> retour en arrière, cohérence de la navigation) ; capture à l’appui. Une tâche qui
> bute sur un élément déclaré factice se note « factice » et ne compte pas comme un
> échec. Rapport : `retours/3-parcours.md` (tableau tâche × pages, puis les
> retours).

### Rôle 4 — Recherche

> Tu es un chercheur UX. ⛔ N’ouvre aucun fichier de règles et aucun fichier d’un
> dépôt. Mission en deux temps, dans cet ordre. 1. RECHERCHE, avant de regarder le
> site pour ne pas chercher ce qui le confirme : comment organise-t-on bien
> l’interface d’un site de `<DOMAINE>`, à l’échelle du site entier (navigation,
> hiérarchie, cohérence, densité, accessibilité, usage de l’espace selon la taille
> d’écran), et non d’une page ? Pars de `<REFERENCES_DOMAINE>`, puis sois LARGE,
> hors du métier aussi (produits proches, catalogues, outils du quotidien). Garde
> les sources ; distingue l’étayé (étude, guide reconnu) de l’usage et de
> l’opinion. 2. CONFRONTATION : regarde ensuite toutes les captures et dis, pour
> chaque principe reconnu pertinent, si le site l’applique, l’applique mal ou
> l’ignore, avec la page et la capture. Rapport : `retours/4-recherche.md`
> (section « Principes reconnus », avec sources, puis les retours).

### Rôle 5 — Avocat du diable

> Tu es l’avocat du diable. Lis le brief, puis le dossier `<REGLES_EXISTANTES>` :
> les règles d’interface que l’équipe s’est données, un fichier par règle, chaque
> principe portant un numéro. Mission : challenger les RÈGLES elles-mêmes, pas les
> pages. Cherche les principes qui se contredisent d’un fichier à l’autre ; ceux
> qui sont trop rigides pour des cas non vus (peu de contenu, beaucoup de contenu,
> contenu vide, appareil inhabituel, accessibilité, performance, référencement) ;
> ceux que les captures montrent déjà violés par plusieurs pages, ce qui interroge
> la règle autant que les pages ; ce qui manque comme principe ; les paris
> risqués. Appuie-toi sur les captures et, si utile, sur des sources — cite-les.
> Dis aussi, en une section courte, quels principes te paraissent solides et
> pourquoi. Ne propose aucun principe neuf à écrire : signale ce qui manque.
> Rapport : `retours/5-avocat-du-diable.md`.

## Gabarit 3 — Carte des pages à refondre

Fichier `carte-ecrans.md`, écrit en phase 5 dans `<DOSSIER_ORCHESTRATION>`, puis
copié avec la trace du projet. Il porte une ligne par page du site, pas
seulement celles de l’échantillon : c’est l’entrée des `/refonte-ecran` qui
suivent.

```
# Carte des pages à refondre — <AAAA-MM-JJ>

Axes posés : voir la règle du site et les règles de famille écrites ce jour. Une
page est rangée dans une famille ; les axes qu’elle viole viennent de la
relecture transversale (captures à l’appui), jamais d’une estimation.

| Page | Famille | Tâche principale | Axes violés | Ordre |
|---|---|---|---|---|
<LIGNES_CARTE>
```

Règles d’écriture : la colonne « Tâche principale » porte la tâche principale de la
page, tirée des tâches clés de la fiche du site et de ce que la page fait ; l’utilisateur
la valide avec la carte, en phase 5. Seule une page qu’aucune tâche clé ne couvre porte
« non établie ». La colonne « Axes violés » cite les axes par leur numéro de
principe (`P<n>`), et une page de l’échantillon renvoie à la capture qui le montre.
Une page non capturée porte « non vérifié » plutôt qu’une liste vide, qui se lirait
« aucun écart ». L’ordre proposé met d’abord les pages qui violent le plus d’axes
ou qui sont le plus visitées ; l’utilisateur le valide en phase 5.
