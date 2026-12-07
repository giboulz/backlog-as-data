# Gabarits de `/refonte-ecran`

Ce fichier porte les cinq gabarits que `commands/refonte-ecran.md` remplit au fil
de la refonte d’un écran. On le lit une fois, à la question d’entrée, et on y
revient à la phase qui utilise le gabarit. Les gabarits sont génériques : aucun
projet n’y est écrit, chaque donnée propre à un écran est un trou nommé.

**Substitutions** — les trous que TOI, orchestrateur, remplis avant d’écrire un
gabarit : `<ECRAN>` l’écran visé ; `<DATE>` la date du
jour (AAAA-MM-JJ) ; `<DOSSIER_REVUE>` le chemin absolu du dossier de revue,
hors de tout dépôt ; `<DOSSIER_ORCHESTRATION>` le chemin absolu de son dossier
frère ; `<DESCRIPTION_SITE>` ce que le site est et ce qu’il montre, en dix lignes au
plus, sans l’utilisateur visé ni la tâche de l’écran (`steps/revue-commun.md`,
§ La fiche d’objectif et l’usage) ; `<MAQUETTES>` ce qui est relu : la liste des maquettes copiées dans le
dossier de revue (phase 4) ou l’adresse de la page existante (phase 1) ;
`<OBJET>` la même chose en une locution, que les consignes des rôles emploient :
« la maquette » (phase 4) ou « la page existante » (phase 1) ;
`<ECRANS_REFERENCE>` les écrans de référence, avec leur taille ;
`<INDEX_CAPTURES>` le tableau « fichier → ce qu’on voit » du jeu de captures ;
`<FACTICE>` ce qui est inventé dans la maquette et ne se note pas comme un
défaut ; `<THEMES>` la liste fixe des thèmes du format de rendu, propre à
l’écran ; `<DOMAINE>` le domaine de la recherche (rôle 2) ; `<CONCURRENT_A>` et
`<CONCURRENT_B>` les références du domaine à comparer (rôles 5 et 6) ;
`<PROFILS_ET_TACHES>` les profils et les tâches du rôle 7, dérivés de la fiche
d’objectif et validés à la question d’entrée ; `<USAGE>` les sources de la fiche et ce
qu’elles disent, ou « aucune » (gabarit 3 seulement : l’usage ne va à aucun relecteur) ;
`<LISTE_RELECTEURS>` les rôles retenus à la question d’entrée ;
`<PRINCIPES_ET_DECISIONS>` le chemin de `regles-et-choix.md`, que seuls les rôles
3 et 4 lisent ; `<X>` `a` ou `b`, la lettre de l’un des deux agents de conformité de la
phase 3.5 (complément 3.5, gabarit 2) ;
`<RACINE_PROJET>` la racine du projet, où vit le `node_modules` qui porte
Playwright ; `<NOTE_ACCES>` vide (il disparaît avec son espace), sauf en phase 1 sur une page
derrière connexion : la phrase « site derrière connexion : tâches et mesures
sur captures », écrite en phrase complète — « Site derrière connexion : tâches et
mesures sur captures, pas à l’adresse ; cette note l’emporte sur tout ordre d’ouvrir
ou de jouer à l’adresse. » Les relecteurs n’ont pas de session. La
maquette en `file://` (phases 3.5 et 4) reste jouable : le trou y est vide.

## Gabarit 1 — Brief commun et format de rendu

Fichier `<DOSSIER_REVUE>/brief-relecteurs.md`, lu en premier par chaque
relecteur. Il ne contient que des faits de l’écran : aucune intention de la
refonte, et pas l’objectif de l’écran : il va aux seuls rôles qui le reçoivent ; aucun
résumé de la conversation.

```
# Revue de `<ECRAN>` — brief commun

<DESCRIPTION_SITE>

**Ce qu’on te donne**
- Ce que tu relis : <MAQUETTES>
- Un jeu de captures commun, à taille réelle sauf échelle indiquée dans l’index
  (index ci-dessous, chemins relatifs à <DOSSIER_REVUE>).
- Tu travailles UNIQUEMENT depuis le dossier <DOSSIER_REVUE>.
- Playwright se résout avec createRequire("<RACINE_PROJET>/package.json") puis
  require("playwright"). N’ouvre rien d’autre dans <RACINE_PROJET>.

**Écrans de référence**
<ECRANS_REFERENCE>

**Index des captures**
<INDEX_CAPTURES>

Une capture ne montre ni survol, ni animation, ni défilement interne : ce qui en
dépend ne se note pas comme absent. Pour le voir, ouvre <OBJET>.
<NOTE_ACCES>

**Ce qui est factice (ne pas le noter comme un défaut de conception)**
<FACTICE>

**Format de rendu obligatoire**
Écris ton rapport dans retours/<n>-<rôle>.md. Pour CHAQUE retour :

### <titre court>
- Thème : un parmi [<THEMES>]
- Constat : ce que tu observes
- Preuve : capture (chemin relatif à <DOSSIER_REVUE>, la tienne ou une du jeu commun) qui montre ce que tu constates ; plus une source (URL) quand le constat invoque une pratique
- Gravité : bloquant (empêche de faire ce pour quoi on est venu) | important (le rend nettement plus difficile) | mineur (le reste)
- Proposition : ce que tu ferais, concrètement
- Écran(s) concerné(s) : <ECRANS_REFERENCE> (les noms) ou « tous »

Commence par trois à cinq lignes de synthèse, puis les retours, du plus grave au
plus léger. Écris en français.
```

Le thème est ce qui rend le regroupement possible : la liste `<THEMES>` est
fixée **avant** de lancer les relecteurs et couvre l’écran en entier, plus un
thème « global ».

## Gabarit 2 — Consignes des huit rôles

Fichier `<DOSSIER_ORCHESTRATION>/consignes-relecteurs.md`. Le prompt d’un relecteur est
**le socle commun, puis la consigne de son rôle** et les compléments de son rôle (marque,
3.5, phase 4 : chacun dit quand il s’applique ; `### Compléments marque` et les deux
sections qui le suivent, en fin de gabarit), **rien d’autre** : ni résumé de la
conversation, ni intention, ni « où regarder ». Les
rôles retenus sont ceux de
`<LISTE_RELECTEURS>` ; un rôle retiré à la question d’entrée n’est pas lancé.

### Socle commun — à coller en tête de chaque consigne

> Commence par lire `<DOSSIER_REVUE>/brief-relecteurs.md` (contexte, index des
> captures, format de rendu obligatoire). Travaille depuis le dossier
> `<DOSSIER_REVUE>`. Si tu veux interagir avec <OBJET>, utilise Playwright en
> Node, le tien : jamais un panneau de navigateur partagé. Écris tes scripts dans
> `retours/scripts-<n>/`. N’accepte AUCUNE bannière de cookies : choisis
> « Refuser » si l’option existe, sinon lis le DOM sous la bannière ou masque-la en
> CSS. Écris ton rapport dans `retours/<n>-<rôle>.md`, au format du brief, puis
> réponds en cinq lignes au plus.

### Rôle 1 — Regard vierge

> Tu es un designer produit et UX senior, sans aucun contexte sur ce projet. Tu
> relis <OBJET>. ⛔ N’ouvre aucun fichier de règles et aucun fichier d’un
> dépôt : tu juges avec ton seul œil de designer. AVANT TOUT LE RESTE, réponds à
> « À quoi sert cet écran, et pour qui ? » en deux ou trois phrases, d’après ce que tu
> vois et rien d’autre, et dis si <OBJET> le fait comprendre : cette réponse ouvre ton
> rapport, avant sa synthèse, sous le titre « À quoi sert cet écran ». Puis dis ce qui est BIEN (et
> pourquoi), ce qu’il faut AMÉLIORER, et donne des AXES PRÉCIS (« la ligne X sur
> l’écran Y fait Z, il faudrait W »), pas des généralités. Couvre tous les écrans
> de référence. Juge la lisibilité, la hiérarchie, la densité, la cohérence,
> l’usage de l’espace selon la taille d’écran. Rapport : `retours/1-vierge.md`.

### Rôle 2 — Recherche

> Tu es un chercheur UX. ⛔ N’ouvre aucun fichier de règles ni de dépôt.
> Mission en deux temps, dans cet ordre. 1. RECHERCHE, avant de regarder
> <OBJET> pour ne pas chercher ce qui la confirme : comment affiche-t-on bien
> `<DOMAINE>` ? Sois LARGE, hors du métier aussi (produits proches, jeux,
> catalogues, outils du quotidien). Garde les sources ; distingue l’étayé (étude,
> guide reconnu) de l’usage et de l’opinion. 2. CONFRONTATION : regarde ensuite
> toutes les captures et dis, pour chaque bonne pratique pertinente, si <OBJET>
> l’applique, l’applique mal ou l’ignore. Rapport : `retours/2-recherche.md`
> (section « Bonnes pratiques trouvées », avec sources, puis les retours).

### Rôle 3 — Conformité

> Tu es un auditeur de conformité. Lis le brief, puis `<PRINCIPES_ET_DECISIONS>` :
> les principes et décisions que l’équipe s’est donnés, et, sous « Objectif de
> l’écran », ce à quoi l’écran sert. L’objectif de l’écran n’est pas un principe : il ne
> prend pas de ligne au tableau final ; il te dit ce qui compte le plus quand tu juges
> un écart. Mission : <OBJET> les
> applique-t-elle ? Passe CHAQUE principe, CHAQUE décision et, quand le fichier porte
> une section « Acquis à protéger », CHAQUE acquis, et cherche ce qui les
> VIOLE, les applique À MOITIÉ, ou ce qu’ils prévoient et que <OBJET> OUBLIE.
> Vérifie ce qui se mesure (positions, tailles, cibles tactiles) avec Playwright,
> et donne la mesure. <NOTE_ACCES> Ne juge PAS si les règles sont bonnes. Ne note pas comme
> défaut ce que le brief déclare factice. Pour chaque retour, cite le principe ou
> la décision. Termine par un tableau « principe, décision ou acquis → statut », indexé par
> les repères `[C<n>]` de `<PRINCIPES_ET_DECISIONS>` : une ligne par repère, aucune
> ligne sans repère. Le statut est l’un de quatre : respecté, partiel, violé, absent.
> Un point que tu ne sais pas trancher est « partiel », avec ce qui manque : il n’y a
> pas de cinquième statut. Rapport : `retours/3-conformite.md`.

### Rôle 4 — Avocat du diable

> Tu es l’avocat du diable. Lis le brief, puis `<PRINCIPES_ET_DECISIONS>`, dont la
> section « Objectif de l’écran ». Mission : challenger les RÈGLES ET LES CHOIX
> eux-mêmes, pas <OBJET>. Challenge aussi les principes et décisions qui desservent
> l’objectif de l’écran. Cherche les
> principes qui se contredisent ; ceux qui sont trop rigides pour des cas non vus
> (peu de contenu, beaucoup de contenu, contenu vide, appareil inhabituel,
> accessibilité, performance, référencement) ; les décisions qui reposent sur une
> hypothèse non vérifiée ; ce qui manque comme principe ; ce qui coûtera cher pour
> un gain faible ; les paris risqués. Appuie-toi sur les captures et, si utile, sur
> des sources — cite-les. Dis aussi, en une section courte, quelles décisions te
> paraissent solides et pourquoi. Rapport : `retours/4-avocat-du-diable.md`.

### Rôle 5 — Concurrent A

> Tu compares <OBJET> à `<CONCURRENT_A>`. ⛔ N’ouvre aucun fichier de règles ni
> de dépôt. 1. Étudie la page équivalente chez `<CONCURRENT_A>`, sur les écrans de
> référence (Playwright en Node, tes captures dans `retours/concurrent-a/`).
> 2. Compare avec les captures du dossier. L’objectif n’est PAS de copier : dis ce
> que `<CONCURRENT_A>` fait MIEUX et qui s’appliquerait ici sans perdre ce qui
> distingue l’écran ; ce que NOUS faisons mieux ; ce qu’il a et que nous n’avons
> pas. Jamais « pour lui ressembler ». Rapport : `retours/5-concurrent-a.md`.

### Rôle 6 — Concurrent B

> Même consigne que le rôle 5, avec `<CONCURRENT_B>` ; tes captures vont dans
> `retours/concurrent-b/`, non dans `retours/concurrent-a/`. Rapport :
> `retours/6-concurrent-b.md`.

### Rôle 7 — Inspection par parcours

> Tu mènes une inspection par parcours (*cognitive walkthrough*, Wharton et al.,
> 1994). ⛔ N’ouvre aucun fichier de règles ni de dépôt. Tu joues les profils ci-dessous
> et tu accomplis leurs tâches sur <OBJET> (Playwright en Node, échelle 100 %). Pour
> chaque tâche, étape par étape, réponds aux quatre questions de la méthode :
> l’utilisateur cherchera-t-il à faire ce geste ? verra-t-il le contrôle ? fera-t-il le
> lien entre le contrôle et ce qu’il veut ? comprendra-t-il, après le geste, qu’il
> avance ? Une réponse « non » est un retour. Avant de cliquer, cherche visuellement,
> sur une capture de ton état courant, où agir ; le code n’exécute que le geste décidé
> en regardant. <NOTE_ACCES>
> `<PROFILS_ET_TACHES>`
> Pour chaque tâche et chaque écran : réussie, difficile ou échouée ; nombre de
> gestes ; ce qui a gêné ou rassuré ; capture à l’appui. Une tâche qui bute sur un
> élément déclaré factice se note « factice » et ne compte pas comme un échec.
> Rapport : `retours/7-taches.md` (tableau tâche × écran, puis les retours).

### Rôle 8 — Le doigt et l’accessibilité

> Tu es un auditeur d’accessibilité et d’ergonomie tactile. ⛔ N’ouvre aucun fichier de
> règles ni de dépôt : tu mesures contre les critères d’accessibilité et les cibles
> tactiles, pas contre des principes du projet. Tu éprouves <OBJET> avec Playwright en
> Node, sur chaque écran de référence, et tu mesures :
> - les cibles tactiles : la taille de chaque contrôle, par état ;
> - les noms que lit un lecteur d’écran, par l’API d’arbre d’accessibilité qu’offre le
>   Playwright du projet (sans API disponible, ce point passe en « Non vérifié ») ;
> - l’ordre de tabulation, le focus à l’ouverture d’une fenêtre, la touche Échap ;
> - les contrastes du texte et des contours de commande ;
> - ce qui sort de l’écran au téléphone tourné.
>
> Chaque retour porte sa mesure. Quand ce qu’il constate ne se voit sur aucune capture
> (focus, Échap, nom lu), sa preuve est le fichier de sortie de ton script de mesure,
> sous `retours/scripts-8/`, cité dans le champ « Preuve » à côté d’une capture de
> l’état. <NOTE_ACCES> Quand cette note dit que le site est derrière connexion, tu
> travailles sur les captures : ce que tu ne peux pas éprouver sur elles, comme la
> tabulation ou Échap, passe en « Non vérifié ». Termine ton rapport par une section
> « Non vérifié » : ce qui n’a pas pu être éprouvé (vrai lecteur d’écran, texte
> agrandi, session absente). Rapport : `retours/8-accessibilite.md`.

### Compléments marque

Collé à la fin de la consigne du rôle, seulement quand une règle de marque est retenue ;
sans elle, aucune consigne ne change. Chaque texte entre guillemets se colle tel quel.

- **rôles 1 et 2** : « Termine ton rapport par une section « Impression » : quelle
  impression dégage <OBJET>, en trois mots ? » — ce texte ne nomme pas la marque, que ces
  rôles ne connaissent pas ;
- **rôle 3** : « Vérifie aussi que <OBJET> porte la signature décrite par la règle de
  marque de `<PRINCIPES_ET_DECISIONS>` : actifs distinctifs présents, ton juste, dans
  chaque langue que <OBJET> montre. Chaque point a sa ligne dans le tableau final, aux
  quatre statuts. Une langue que la marque déclare et que <OBJET> ne montre pas est
  listée « non vérifiée », hors du tableau. » ;
- **rôle 4** : « Tu peux aussi challenger la marque elle-même, celle de la règle de marque
  de `<PRINCIPES_ET_DECISIONS>`, quand elle gêne <OBJET>. »

### Complément phase 3.5

Collé à la fin de la consigne du rôle 3 de chacun des deux agents de conformité de la
phase 3.5, `<X>` valant `a` pour l’un et `b` pour l’autre ; le texte entre guillemets se
colle tel quel : « Ton rapport s’écrit dans `retours/conformite-3-5-<X>.md` et tes scripts
dans `retours/scripts-3-5-<X>/` : ces noms l’emportent sur ceux du brief et de ta
consigne. »

### Compléments phase 4

Collés à la fin de la consigne du rôle, seulement quand leur acquis existe (§ Phase 4 de
la commande) ; sans acquis, le rôle fait sa consigne entière. Chaque texte entre
guillemets se colle tel quel.

- **rôle 2** : « La recherche est faite : lis `acquis-phase-1/bonnes-pratiques.md` et ne
  refais pas le temps 1 ; fais seulement la confrontation, et recopie la section lue en
  tête de ton rapport. » ;
- **rôle 5** : « La page équivalente chez `<CONCURRENT_A>` est déjà capturée dans
  `acquis-phase-1/concurrent-a/` : ne refais pas le temps 1, compare. » ;
- **rôle 6** : la même, avec `<CONCURRENT_B>` et `acquis-phase-1/concurrent-b/`.

## Gabarit 3 — Synthèse

Fichier `<DOSSIER_ORCHESTRATION>/synthese.md`. Lis **tous** les rapports en entier avant
de regrouper : aucun thème partiel pendant que des relecteurs tournent. Regroupe
par **problème**, pas par relecteur ; note qui le soulève, l’appui, la répartition des
gravités et la gravité retenue, après la vérification de `steps/revue-commun.md`, § La
fiabilité des constats.

```
# Synthèse des relecteurs — <ECRAN> (<DATE>)

Relecteurs : R1 vierge · R2 recherche · R3 conformité · R4 avocat du diable ·
R5 <CONCURRENT_A> · R6 <CONCURRENT_B> · R7 inspection par parcours · R8 accessibilité. Rapports dans retours/.
Usage : <USAGE>

| # | Groupe | Qui | Appui | Gravité (répartition) | Gravité retenue |
|---|---|---|---|---|---|
| 1 | <le problème, en une phrase, chiffres mesurés compris> | R1 R4 | mesure | bloquant ×1, mineur ×1 | important ⚠️ écart : <raison en une phrase> |
| … | … | … | … | … | … |
| N | À protéger (consensus) : ce que tous valident | tous | — | — | — |
```

Le groupe **« À protéger »** est toujours le dernier : ce que tous valident est
souvent la preuve que la direction est bonne, et ce que les ajouts futurs ne
doivent pas casser. Ne garde que les rôles réellement lancés dans la légende. Un rôle de la
phase 4 qui a fait sa consigne entière faute d’acquis de la phase 1 le dit après son nom :
« R2 recherche (recherche refaite : acquis absent) ».

La ligne « Usage » reprend `<USAGE>` : les sources de la fiche et ce qu’elles disent, que
l’orchestrateur seul connaît. Les données d’usage disent où regarder et servent à cette
synthèse ; avec « aucune », la ligne dit « aucune donnée d’usage : la synthèse ne
s’appuie que sur la relecture ».

Une section **« Objectif lu à l’aveugle contre fiche »** suit le tableau, dans les deux
synthèses (`synthese-existant.md` et `synthese.md`) : la réponse de R1 à « À quoi sert cet
écran, et pour qui ? », la fiche d’objectif, et l’écart (concordant · partiel · écart).
Un écart est un constat, pas une décision.

Une section **« Impression contre personnalité »**, seulement quand une règle de marque
est retenue, suit le tableau : pour R1 et R2, les trois mots rendus, la personnalité
déclarée par la règle de marque, et l’écart (concordant · partiel · écart). Un écart part
dans les écarts à la marque du récap de fin.

Une section **« Avant / après »**, seulement dans `synthese.md` (phase 4 : `synthese-existant.md`
ne la porte pas, il n’y a pas d’après en phase 1 ; avec `--audit`, il n’y a pas de phase 4,
donc pas de section), suit les sections ci-dessus et s’écrit **avant** « Non retrouvés ». Elle
porte deux tableaux, **recopiés et jamais recalculés** :

```
**Tâches**

| Tâche | Écran | Résultat phase 1 | Gestes phase 1 | Résultat phase 4 | Gestes phase 4 |
|---|---|---|---|---|---|
| <la tâche, comme le rapport la nomme> | <écran de référence> | <résultat> | <n> | <résultat> | <n> |

**Premier élément utile**

| Écran | Phase 1 (px) | Phase 4 (px) |
|---|---|---|
| <écran de référence> | <position> | <position> |
```

- **Tâches** : une ligne par tâche et par écran de référence ; le résultat (réussie, difficile,
  échouée, factice) et le nombre de gestes en phase 1, puis en phase 4. Les sources sont les
  tableaux « tâche × écran » des deux rapports du rôle 7 :
  `<DOSSIER_ORCHESTRATION>/retours/existant/7-taches.md` (phase 1) et
  `<DOSSIER_REVUE>/retours/7-taches.md` (phase 4).
- **Premier élément utile** : une ligne par écran de référence ; sa position en phase 1
  (`<DOSSIER_REVUE>/captures/mesures.json`) et en phase 4
  (`<DOSSIER_REVUE>/captures-maquette/mesures.json`), champ `premierElementUtile`.

Quatre régimes. **Rôle 7 retiré, ou son rapport absent d’une des deux phases** : le tableau des
tâches est remplacé par la phrase « Tâches non comparées : rôle 7 retiré, ou rapport absent d’une
des deux phases. » ; le tableau du premier élément utile reste. **Une cellule que le rapport ne
donne pas** (tâche non jouée sur cet écran, nombre de gestes non rendu) s’écrit « non rendu » :
rien n’est déduit ni estimé. **Phase 1 jouée sur captures** (`<NOTE_ACCES>` non vide : page
derrière connexion) : la section écrit la phrase « Gestes de la phase 1 comptés sur captures (site
derrière connexion), ceux de la phase 4 sur la maquette jouable. » **`--audit`** : pas de phase 4,
donc pas de section. La section se ferme sur la réserve, écrite telle quelle : « Un écart entre
deux passes de parcours peut venir de la passe, pas du design. »

Une section **« Non retrouvés »** ferme la synthèse, après le tableau et après les sections
ci-dessus : un retour écarté par la vérification (`steps/revue-commun.md`, § La fiabilité
des constats) y a sa ligne — le relecteur, le titre, la preuve citée et ce qu’elle montre
(ou le motif : aucune capture citée, chemin qui ne s’ouvre pas). Sans retour écarté, la
section dit « aucun ».

## Gabarit 4 — Registre des décisions

Fichier `<DOSSIER_ORCHESTRATION>/decisions.md`, écrit en phase 5. Il porte le
**pourquoi**, daté ; le quoi vivant va dans la règle de l’écran. Chaque groupe de
la synthèse y a sa section, dans le même ordre.

```
# Registre des décisions — <ECRAN> (<DATE>)

Revue menée sur <MAQUETTES> par les relecteurs de <LISTE_RELECTEURS>. Retours
bruts : retours/. Regroupement : synthese.md. Chaque groupe a été présenté avec
l’avis de l’agent, puis tranché par l’utilisateur.
Légende : ✅ acté · ❌ refusé · 🔎 à constater avant la spec · 🎫 ticket à part
(noté ici, jamais ouvert par le skill).

### 1. <titre du groupe> (<qui l’a soulevé>)
- ✅ <ce qui est acté>. Principe : P<n> si un principe en découle.
- ❌ <ce qui est refusé> — raison : <pourquoi, en une phrase>.
- 🔎 <ce qu’il faut constater avant de figer : donnée, prod, comportement tiers>.
- 🎫 <sujet qui mérite un ticket à part>.

### Décisions de la phase 2
- ✅ <décision acceptée : un cas de cet écran qu’elle règle>.
- ❌ <décision refusée> — raison : <pourquoi, en une phrase>.

### N. À protéger
- ✅ <ce que tous valident>.
```

La section « Décisions de la phase 2 » porte les décisions que le test « principe ou
décision » de la phase 2 a fait naître : elles n’ont pas de groupe de la synthèse (et, en
`--audit`, il n’y a pas de synthèse). Une ligne par décision ; sans décision, la section
est omise.

Règles d’écriture : un ❌ porte **toujours sa raison**, c’est le seul endroit où
ce qui a été refusé survit ; un 🔎 dit **comment** le constater ; un 🎫 n’est
jamais un ticket ouvert. Une décision qui contredit une décision antérieure le
dit, en citant sa date. Quand une règle de marque est retenue, la ligne ✅ d’un principe
acté porte aussi le trait de la marque qu’il traduit, ou « aucun trait ».

## Gabarit 5 — Exigences de l’outil de maquette

Ces exigences sont celles de l’outil **intégré à la maquette** de l’écran. Elles
décrivent ce qu’il doit permettre, pas comment le coder : la maquette dépend
trop de l’écran et des données pour qu’un outil unique convienne.

- **Autonome** : un fichier HTML ouvrable sans serveur, données réelles
  incluses (le paramètre « données réelles » de la question d’entrée). Les
  sources de la maquette et son script de génération restent à côté, hors du
  fichier.
- **Bascule d’écran** : un contrôle par écran de référence, qui applique sa
  largeur et sa hauteur exactes à la maquette. Les écrans portent le nom de
  `<ECRANS_REFERENCE>`, ceux des captures.
- **Bascule de lecteur** : un contrôle par profil qui voit l’écran
  différemment (visiteur, propriétaire…), quand l’écran en a plusieurs. Chaque
  profil a ses états clés atteignables par un clic, pour que le script de
  captures les joue.
- **Mesure du premier élément utile** : l’outil affiche, en px et pour l’écran
  courant, la position du premier élément utile de la maquette — le même
  élément que celui du sélecteur de la configuration des captures. C’est ce
  chiffre, mesuré, qui répond à « la liste commence-t-elle dans le premier
  écran ? », jamais une estimation.
- **Échelle** : 100 % (taille réelle, pour les captures et l’inspection par parcours) et
  « ajuster » (toute la maquette visible), commutables.
- **Le factice se voit** : tout élément inventé (données, fonctions
  envisagées, liens morts) est marqué dans la maquette, et la liste `<FACTICE>`
  du brief reprend ce marquage.
- **Les états se rejouent** : chaque panneau, feuille ou menu s’ouvre par un
  sélecteur stable, pour que les captures soient reproductibles à la maquette
  suivante.
