---
id: SKILL-272
title: /refonte-ecran --maquette : relire une maquette déjà faite (mode léger), avec un 8e rôle accessibilité
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-11-27
---

# SKILL-272

## Problème

`/refonte-ecran` (`commands/refonte-ecran.md`) a trois entrées : le parcours complet
(phases 0 à 5), `--audit` (phases 0 à 2) et `--controle` (après livraison). **Aucune ne
part d'une maquette qui existe déjà.** Or c'est le cas qui revient : une maquette née
pendant une conception ou une maturation, sur un écran neuf ou un bloc neuf, avec les
questions déjà tranchées. Ce que l'utilisateur veut alors, c'est la phase 4 seule, en
petit. Les phases 0 à 2 auditent une prod qu'on remplace, et la phase 3.5 double un
contrôle coûteux.

Constats (transcripts du projet whereismycard, lus le 2026-11-27) :

- **2026-11-26, conversation `deck-savings-metrics`**, maquette « Économies » (un chiffre
  et deux listes, page privée). L'utilisateur : « on lance une petite refonte écran ou
  pas ? ». L'agent répond que le skill n'a pas de mode léger, que `--audit` fait
  justement la partie inutile, et propose à la main : questions tranchées, maquette 02,
  **un seul `relecteur-ecran`**, décisions dans la règle existante et le lexique. La
  relecture n'a pas eu lieu : le sujet s'est réduit à un encadré. En chemin, l'agent a
  découvert **par hasard** que la maquette recopiait une page existante (« Cartes
  partagées », infraction à P8) : ce qu'un rôle de conformité attrape d'office.
- **2026-11-27, conversation `sdd-run-lot-brew-68`**, maquette
  `design-preview/creation-preparer-01.html` (neuf écrans, cinq entrées). L'utilisateur :
  « on fait une relecture de la maquette ? un mode léger de refonte écran ? ». L'agent
  improvise **trois relecteurs vierges sur la maquette seule** : « le joueur qui arrive »,
  « la conformité aux règles du dépôt », « le doigt et l'accessibilité ». Avant de les
  lancer, il pose deux préalables : figer les choix tranchés en retirant les variantes
  écartées, et ajouter la scène manquante. Sans cela, les relecteurs auraient relu une
  version dépassée. Il pose aussi une limite : les pages reproduites ne sont pas jugées,
  seul le neuf l'est. Rapports dans
  `design-preview/revues/creation-preparer-2026-11-27/retours/` de ce worktree.
- **Besoin de fond, sans relecture** : « petite maquette rapide pour s'aligner avant de
  maturer » (2026-08-29), « mini maquette pour être sûr qu'on s'est compris »
  (2026-10-12), « petite maquette annexe » (2026-10-18), « mini maquette… on fera la
  maquette globale à la fin » (2026-10-19). Ces maquettes ne passent jamais devant un
  regard vierge.

**L'apport du rôle « doigt et accessibilité », constaté le 2026-11-27.** Les rapports
`3-doigt-accessibilite.md` (11 points) et `2-conformite.md` (12 points) de la même passe
ne se recoupent que sur deux points. Les neuf autres n'existent que dans le rapport
accessibilité, dont des **règles écrites que la conformité a laissées passer** :

- P12 : la conformité écrit « P12 conforme », alors que le ✕ du résultat de « Relire »
  fait 11 px de large ;
- P15 : à l'ouverture de la fenêtre, le focus reste sur la page et Échap ne ferme rien ;
- P27 : au téléphone tourné, le résultat est à moitié hors de l'écran ;
- P44 : à 844×390, le premier élément utile est à 396 px.

S'y ajoutent les noms lus par un lecteur d'écran, les contrastes de contour (2,0 pour 3
attendus) et les boutons à bascule sans nom de deck. La conformité passe **toutes** les
règles et sature sur le sens (lexique, verdicts, contradictions) ; les vérifications
outillées (arbre d'accessibilité, tabulation, contraste, cible par état) n'y trouvent
pas leur place. Aucun des sept rôles n'a cette mission : le rôle 7 joue un parcours à la
souris, le rôle 1 juge à l'œil. Limite : une seule passe observée, et une partie des
constats relève du ticket (comportement du focus), pas de la maquette.

## Décision

Préconisations du 2026-11-27, acceptées par l'utilisateur. Pour D2, son « ok ouvre le
ticket » répondait à la question « Le rôle 8 retenu, tu veux que j'ouvre le ticket ? » :
c'est l'option (a) de la conversation, un 8ᵉ rôle. Les deux autres options étaient un
rôle propre à `--maquette` et une fusion dans la conformité.

- **D1 — Un mode `--maquette`** sur `/refonte-ecran`, qui part d'une maquette existante.
  Il saute les phases 0 (captures de la prod), 1, 2 et 3.5, et garde les garanties de la
  phase 4 : la barrière des relecteurs vierges, l'agent `relecteur-ecran` et la
  vérification des constats (`steps/revue-commun.md`). La forme de l'argument (chemin de
  la maquette ou non) est à fixer à la maturation.
- **D2 — Un 8ᵉ rôle « le doigt et l'accessibilité »**, retenu **d'office** en
  `--maquette` et **au choix à la question d'entrée** dans la refonte complète. Il n'est
  pas fondu dans la conformité (option écartée : le 2026-11-27 montre que la conformité
  a déjà trop à lire pour mesurer).

Pistes issues des deux cas, à trancher à la maturation :

- question d'entrée réduite : la maquette, les écrans de référence, la tâche principale,
  le **périmètre jugé** (ce qui est neuf, ce qui est seulement reproduit), les relecteurs
  retenus ;
- préalable bloquant : la maquette ne porte plus de variante ni de question ouverte ;
- dosage choisi à l'entrée : 1 relecteur pour un petit écran (cas du 2026-11-26), un
  jeu par défaut sinon (vierge ou parcours, conformité, accessibilité) ;
- fin réduite : décisions écrites dans une règle, registre court ; le mode n'ouvre aucun
  ticket et ne commite pas. *Précisé par D3 : la règle de l'écran seule, et aucun
  principe numéroté.*

**Question ouverte — le tri des retours.** La piste « retours regroupés par thème,
tranchés en un seul message » n'est pas constatée : la passe du 2026-11-27 rend une
trentaine de points, dont plusieurs rouvrent des règles (lexique, P71, P76, deck lié).
Un seul message peut être trop lourd. Le tri de cette passe par l'utilisateur, dans la
conversation `sdd-run-lot-brew-68`, en est le témoin.

Tranché à la maturation (2026-11-27), et c'est la Portée 3, « Le tri » : un régime mixte.
Les groupes `bloquant` et `important` passent un par message, comme en phase 4. Les
groupes `mineur` passent ensemble, en un seul message. Le rodage par `/improve-skill`
dira si ce partage tient.

Autres choix de conception faits à la maturation, tous dans la Portée :

- **D3** — le mode n'écrit **aucun principe numéroté**. Il écrit ses décisions dans la
  **règle de l'écran** et nulle part ailleurs : `<EMPLACEMENT_REGLES>/<ECRAN>.md`, créée
  si elle n'existe pas, avec des `paths:` proposés que l'utilisateur valide. Jamais
  dans la règle de famille, du site ou de la marque. Une décision qui semble valoir
  au-delà de l'écran est listée au récap, comme candidate pour `/axes-site --relire`.
  Il en va de même pour un principe qui émerge. Ce mode ne relit pas la prod et n'a pas
  de phase 2 : il n'a pas de quoi fonder un principe, ni une décision qui engage les
  pages voisines. *Révisé au challenge, objection 1, tranché par l'utilisateur.*
- **D4** — le rôle 8 **ne lit pas les règles**. Seuls les rôles 3 et 4 les lisent,
  comme aujourd'hui. Le rôle 8 mesure contre les critères d'accessibilité et les
  cibles tactiles ; c'est la synthèse de l'orchestrateur qui rattache un constat à un
  principe du projet. Le 2026-11-27, les violations de P12, P15, P27 et P44 ont été
  trouvées par la mesure, pas par la lecture.
- **D5** — le jeu de relecteurs par défaut de `--maquette` est celui du 2026-11-27 :
  conformité (3), parcours (7), accessibilité (8). La question d'entrée le propose ;
  l'utilisateur peut le réduire à un seul relecteur (le cas du 2026-11-26), ou y
  ajouter le rôle 1. Les rôles 2, 4, 5 et 6 ne sont pas proposés : leur intérêt est
  l'existant, les règles ou les concurrents, et ce mode juge un neuf déjà tranché.

## Portée

Le modèle est le mode `--controle` (SKILL-248) : un pointeur dans la commande, un fichier
d'étape lu sur drapeau, son test de cohérence, ses entrées au registre des points
d'arrêt, la rehausse du plafond de `steps/`.

1. **`commands/refonte-ecran.md`, titre et § Arguments** — le titre et la ligne d'usage
   portent `[--audit | --controle | --maquette <fichier>]`. Constat : `git grep -n -F
   "[--audit | --controle]" -- ':!specs'` rend les deux lignes de la commande (titre,
   ligne d'usage) et deux cas de `__tests__/refonte-ecran-coherence.test.js` (Tests 1).
   Une puce `/refonte-ecran <écran> --maquette <fichier>` : `<fichier>` est le chemin de
   la maquette, relatif à la racine du projet ; aucune des phases 0 à 5 n'est jouée. La
   phrase d'erreur devient : écran absent, drapeau inconnu, argument superflu,
   `--maquette` sans fichier, ou plus d'un des trois drapeaux. Les trois drapeaux sont
   exclusifs deux à deux.
2. **`commands/refonte-ecran.md`, section neuve `## Mode --maquette`**, placée après
   `## Mode --controle` et avant `## Les phases`, sur le patron de celle-ci : la condition
   de lecture (seulement quand le drapeau est passé), le bloc `homedir()` qui résout
   `steps/refonte-ecran-maquette.md`, l'arrêt si le fichier est illisible, et la phrase
   « aucune des phases 0 à 5 n'est jouée ». Le mode cite, sans les recopier :
   - § Les relecteurs, « Le lancement » compris, pour les compléments marque ;
   - § Les règles ;
   - § Question d'entrée ;
   - § Phase 0 ;
   - § Phase 3.5, pour les repères `[C<n>]` ;
   - § Phase 4 : captures de la maquette, marques 🔎 et 🎫, « hors périmètre » ;
   - § Phase 5, pour les `paths:` d'une règle créée et « les décisions en vigueur ».

   C'est la liste que la Portée 3 emploie.
3. **`steps/refonte-ecran-maquette.md`, fichier neuf** — le déroulé du mode :
   - **Substitutions en tête** : les trous propres au mode (`<FICHIER_MAQUETTE>`) ; les
     autres renvoient à la commande.
   - **Question d'entrée**, en un bloc, puis *attendre la réponse*. Elle reprend les
     champs de la question d'entrée de la commande dont le mode a besoin, avec leurs
     règles de proposition, cités et non recopiés :
     - l'écran et la maquette ;
     - les écrans de référence, avec, par écran, les **états à capturer** et le
       **sélecteur du premier élément utile** (le script de captures les exige ;
       `steps/revue-commun.md`, § Les écrans de référence) ;
     - le **dossier des revues**, qui devient `<DOSSIER_TRACE>` ;
     - le **périmètre jugé**, deux listes : ce qui est neuf, ce qui est seulement
       reproduit de l'existant ;
     - la **liste du factice** du brief (`<FACTICE>`), qui reprend le reproduit (voir
       « Brief ») ;
     - la **fiche d'objectif** entière et **ce qu'on sait de l'usage**
       (`steps/revue-commun.md`, § La fiche d'objectif et l'usage), puis les **profils
       et tâches du rôle 7**, dérivés de la fiche et validés dans la même réponse ;
     - l'emplacement des règles et la règle de marque ;
     - la **règle de l'écran** qui recevra les décisions : existante, ou à créer (D3) ;
     - la liste des relecteurs (D5), et la règle de retrait du rôle 3 de la commande,
       citée ;
     - le **préalable** : la maquette ne porte plus de variante ni de question ouverte.
       L'utilisateur le confirme dans sa réponse : ce n'est pas mesurable.
   - **Arrêts d'anomalie**, avant toute capture :
     - `<FICHIER_MAQUETTE>` absent du projet ;
     - maquette non autonome : elle charge une ressource relative que la copie
       perdrait (gabarit 5, « Autonome », cité) ;
     - préalable non confirmé, ou démenti par la réponse ;
     - aucun relecteur restant après les retraits (par exemple, réduit au rôle 3, retiré
       faute de règle) ;
     - `<DOSSIER_REVUE>` déjà présent ;
     - agent `relecteur-ecran` inconnu (`steps/revue-commun.md`, § Le lancement des
       relecteurs, cité).
   - **Dossiers** : ceux de la commande, en passant `<ECRAN>-maquette-<NOM_MAQUETTE>`
     à la place de `<ECRAN>` dans ses deux blocs de résolution (§ Les relecteurs).
     `<NOM_MAQUETTE>` est le nom de fichier de la maquette sans son extension, déclaré
     dans les substitutions du mode. Le dossier ne se confond ainsi ni avec celui d'une
     refonte complète, ni avec celui d'une passe sur une autre maquette du même écran,
     le même jour.
   - **Copie et captures** : la maquette est copiée dans `<DOSSIER_REVUE>`, comme en
     § Phase 4 ; les relecteurs ne lisent qu'elle, jamais le fichier du projet. Captures
     par `tools/refonte-ecran/captures.mjs`, avec une configuration dont l'adresse est
     l'URL `file://` de la **copie**, sortie absolue `<DOSSIER_REVUE>/captures-maquette/`.
   - **`regles-et-choix.md`** pour le rôle 3 :
     - les règles des trois niveaux, et la règle de marque si elle est retenue ;
     - la fiche, sous « Objectif de l'écran » ;
     - une section « Parties reproduites de l'existant », avec cette ligne mot pour
       mot : « ces parties existent déjà dans le produit : signale si le neuf les
       répète » ;
     - les repères `[C<n>]`.

     La section des parties reproduites ne prend pas de repère : ce n'est pas une
     règle. *Révisé au challenge, objection 2.*
   - **Brief** : le gabarit 1, sans trou neuf. Le reproduit entre dans `<FACTICE>`,
     dont le gabarit dit déjà qu'un relecteur ne le note pas comme défaut. Seul le
     rôle 3 sait, par `regles-et-choix.md`, que ces parties existent dans le produit.
   - **Lancement** des relecteurs retenus, dans un seul message, par
     `steps/revue-commun.md`, § Le lancement des relecteurs, avec les compléments
     marque de la commande (§ Les relecteurs, « Le lancement »). `<OBJET>` vaut « la
     maquette ».
   - **Synthèse** : vérification des constats (`steps/revue-commun.md`, § La fiabilité
     des constats), puis `synthese.md` sur le gabarit 3, réduit. La légende ne garde
     que les rôles lancés. La ligne « Usage » vient de la question d'entrée. Ni
     « Avant / après », ni « À protéger » ; pas de « Objectif lu à l'aveugle contre
     fiche » si le rôle 1 n'est pas retenu. Chaque section omise est nommée dans le
     fichier d'étape.
   - **Le tri** : les groupes `bloquant` et `important` un par message, comme en phase 4
     (ce que disent les relecteurs, l'avis de l'agent, « Ce que je propose d'acter ») ;
     les groupes `mineur` ensemble, en un seul message, après eux. Les marques 🔎 et 🎫
     de la phase 4 s'appliquent ; un groupe qui ne touche que le reproduit est rendu
     « hors périmètre », en un message, comme en phase 4. *Arrêt* à chaque message.
   - **La fin** : la maquette du projet est corrigée de ce qui est acté. Les décisions
     s'écrivent dans la règle de l'écran, sous « les décisions en vigueur », comme en
     § Phase 5. Si la règle n'existe pas, elle est créée avec des `paths:` proposés
     d'après les fichiers que le dépôt montre, et validés. Aucun principe numéroté
     (D3). Le registre `decisions.md` suit le gabarit 4, sans « Décisions de la
     phase 2 » ni « À protéger ». À la place de l'en-tête « Chaque groupe a été
     présenté… », une section « Mineurs passés ensemble » dit que ces groupes ont été
     tranchés en un seul message, sur le modèle de la section « Hors périmètre » de
     § Phase 5. Les décisions et principes candidats au-delà de l'écran sont listés au
     récap. *Arrêt* : l'utilisateur valide la règle touchée, ses `paths:` si elle est
     créée, et le registre.
   - **Trace** : `<DOSSIER_TRACE>/<ECRAN>-maquette-<NOM_MAQUETTE>-<DATE>/`, contenu sur
     le modèle de § Trace dans le dépôt de la commande, sans `synthese-existant.md`,
     `retours/existant/` ni `acquis-phase-1/`.
   - **Ce que le mode ne fait pas** : il ne relit pas la prod, n'écrit aucun principe,
     ni la règle de famille, du site ou de la marque, n'ouvre aucun ticket et ne commite
     pas. Une trace `--maquette` ne sert ni de revue précédente à la refonte complète,
     ni de trace contrôlée à `--controle` (Portée 11).
4. **`steps/refonte-ecran-gabarits.md`, gabarit 2** — le titre devient « Consignes des
   huit rôles ». Une partie neuve `### Rôle 8 — Le doigt et l'accessibilité`, placée
   après `### Rôle 7` et avant `### Compléments marque`. Elle ne lit **aucune** règle ni
   aucun fichier de dépôt (D4). Elle mesure avec Playwright en Node, sur chaque écran de
   référence :
   - les cibles tactiles ;
   - les noms que lit un lecteur d'écran, par l'API d'arbre d'accessibilité qu'offre le
     Playwright du projet. La consigne ne nomme aucune API : elle varie selon la
     version. Sans API disponible, le point passe en « Non vérifié » ;
   - l'ordre de tabulation, le focus à l'ouverture d'une fenêtre, Échap ;
   - les contrastes du texte et des contours de commande ;
   - ce qui sort de l'écran au téléphone tourné.

   Chaque retour porte sa mesure. Quand ce qu'il constate ne se voit sur aucune capture
   (focus, Échap, nom lu), sa preuve est le **fichier de sortie de son script de mesure**,
   sous `retours/scripts-8/`, cité dans le champ « Preuve » à côté d'une capture de
   l'état (Portée 12). La consigne porte `<NOTE_ACCES>`, comme celles des rôles 3 et 7 :
   sur une page derrière connexion, le rôle travaille sur les captures. Ce qu'il ne peut
   pas éprouver, comme la tabulation ou Échap, passe en « Non vérifié ». *Révisé au
   challenge, objection 4.* Une section « Non vérifié » dit ce qui n'a pas pu être
   éprouvé (vrai lecteur d'écran, texte agrandi, session absente). Rapport :
   `retours/8-accessibilite.md`.
   ⛔ La consigne ne contient pas le mot « marque » : le cas M12 la lit avec les autres.
   ⛔ Elle n'emploie aucune locution du filet de `tools/sdd/points-d-arret.json`, pas
   même dans un mot voisin (« attendus », « arrête ») : un rôle ne s'arrête pas, et
   `steps/` est dans le périmètre du filet.
   Le rôle 8 n'a aucun complément marque ni phase 4 : la liste des compléments n'est pas
   touchée.
5. **`commands/refonte-ecran.md`, § Les relecteurs** — « Sept rôles » devient « Huit
   rôles ». Le tableau gagne la ligne 8 (`⛔ non` dans « Lit les règles ? »). Une phrase
   dit que, dans la refonte complète, le rôle 8 n'est retenu que si la question d'entrée
   le retient : il est proposé, jamais retenu d'office ; en `--maquette`, il l'est (D5).
   La phrase « Seuls les rôles 3 et 4 lisent les règles » est gardée, mot pour mot.
   § Question d'entrée : la puce « la liste des relecteurs » dit que le rôle 8 y est
   proposé. La ligne 711 (« environ 100 Mo pour sept relecteurs ») est une mesure
   historique de la méthode d'origine : gardée.
6. **`commands/refonte-ecran.md`, § Règles strictes** — une puce : `--maquette` n'écrit
   que la maquette corrigée, des décisions dans la règle de l'écran (créée au besoin), le
   registre et sa trace ; aucun principe numéroté, ni la règle de famille, du site ou de
   la marque.
7. **`commands/axes-site.md`, § Fondations — les relecteurs** — « Les sept rôles de
   `/refonte-ecran` ne sont pas lancés » devient « Les rôles de `/refonte-ecran` ne sont
   pas lancés ». Avec huit rôles, le nombre deviendrait faux ; sans nombre, la phrase ne
   le sera plus au prochain rôle. Constat : `git grep -n "sept rôles" -- commands steps`
   rend cette ligne et le titre du gabarit 2 (Portée 4), seulement.
8. **`tools/sdd/points-d-arret.json`** — une entrée par ligne de
   `steps/refonte-ecran-maquette.md` qu'attrape le filet (`steps/` est dans le
   `perimetre`). Constat : `node -e "console.log(require('./tools/sdd/points-d-arret.json').perimetre)"`.
   La nature se classe sur le modèle des entrées de `steps/refonte-ecran-controle.md` et
   de `steps/revue-commun.md`. *Arbitrage* : la question d'entrée, et les arrêts du tri
   et de la fin. *Anomalie* : les arrêts d'anomalie. *Reprise-auto* : l'attente des
   notifications des relecteurs. *Mention* : une ligne qui parle d'un arrêt sans en
   prescrire un, comme « Ce que le mode ne fait pas ». Ce sont les natures que définit
   le champ `natures` de la donnée. Les lignes exactes se constatent au codage, par le
   rouge de `__tests__/points-d-arret-coherence.test.js`, dont le message nomme le
   domicile. La Portée 4 tient le vocabulaire du filet hors de la consigne du rôle 8 ;
   si une ligne du gabarit est quand même attrapée, elle reçoit son entrée ici.
   *Révisé au challenge.*
9. **`__tests__/commands-shape-coherence.test.js`, constante `STEPS_REFONTE`** — elle
   gagne `steps/refonte-ecran-maquette.md`, avec un commentaire daté sur le modèle de
   SKILL-248. Sans elle, R2 rougit.
10. **Plafond de `steps/`** — `PLAFOND_STEPS`
    (`__tests__/skill-size-ceiling-coherence.test.js`) est rehaussé à la mesure, avec un
    commentaire daté sur le modèle de SKILL-248. Le dossier pèse exactement le plafond
    à la maturation. Constat : `cat steps/*.md | wc -c` contre la valeur de
    `PLAFOND_STEPS`, 117149 et 117149 le 2026-11-27. Les points 3 et 4 y ajoutent du
    texte neuf, lu sur drapeau ou au lancement d'un rôle : rien à déplacer. La valeur se
    mesure après rédaction définitive, sur l'état rebasé ; elle n'est pas écrite ici.
11. **Les traces `--maquette` ne se confondent pas avec les autres** (*révisé au
    challenge, objection 3*).
    - `commands/refonte-ecran.md`, § Question d'entrée : la reprise du « `parametres.md`
      le plus récent » d'une revue précédente ignore les dossiers dont le nom contient
      `-maquette-`.
    - `steps/refonte-ecran-controle.md`, § Question d'entrée : un dossier dont le nom
      contient `-maquette-` n'est jamais une trace contrôlée.
    - Limite assumée, écrite au Hors-scope : un écran conçu seulement par `--maquette`
      ne se contrôle pas par `--controle`.
12. **`steps/revue-commun.md`, § La fiabilité des constats** — la preuve d'un constat
    peut être un **fichier de sortie de mesure** écrit par le relecteur, à côté de la
    capture. Il s'ouvre et se vérifie comme elle (outil `Read`) : le fichier montre-t-il
    ce que le constat dit ? « Tu ne remesures rien » est gardé : on lit la sortie, on ne
    rejoue pas le script. Sans cela, les constats du rôle 8 que montre aucune capture
    (focus, Échap, nom lu) partent en « Non retrouvés ». La ligne « Preuve » du format
    de rendu du gabarit 1 n'est **pas** touchée : elle est gardée identique à celle de
    `steps/axes-site-gabarits.md` (constat : `grep -n "identique"
    __tests__/axes-site-coherence.test.js`). La consigne du rôle 8 dit où citer le
    fichier. *Révisé au challenge.*
13. **`steps/refonte-ecran-gabarits.md`, gabarit 3** — la légende des relecteurs gagne
    « R8 accessibilité », après « R7 inspection par parcours » (constat : la légende
    énumère R1 à R7 en dur, `grep -n "R7 inspection" steps/refonte-ecran-gabarits.md`).
    La consigne « ne garde que les rôles réellement lancés » s'applique à R8 comme aux
    autres. *Révisé au challenge.*

Fichiers non touchés, et pourquoi :
- `tools/refonte-ecran/captures.mjs` : une configuration de plus, même format, que la
  phase 4 emploie déjà en `file://`.
- `agents/relecteur-ecran.md` et `tools/agent-defs/generate.mjs` : le mode lance le
  même agent par `steps/revue-commun.md`, que sa description nomme déjà.
- `steps/axes-site-gabarits.md` : la constatation des champs identiques porte sur le
  gabarit 1 (`grep -n "identique" __tests__/axes-site-coherence.test.js`), que ce ticket
  ne touche pas.

`steps/refonte-ecran-controle.md` n'est touché que par la Portée 11 : il relance les
rôles 3 et 7, et le rôle 8 n'y entre pas (Hors-scope).

Porteurs futurs : aucune spec `todo` ni `wip` ne cite `refonte-ecran`, `revue-commun`
ni `relecteur-ecran`. Constat : `git grep -l -E "refonte-ecran|revue-commun|relecteur-ecran"
-- specs`, puis le `status:` de chacune. SKILL-225 (`/refonte-ecran` sur un composant
transversal) est `maturing` : la méthode ne le compte pas comme porteur futur. On le
signale quand même ici, pour que sa maturation voie `--maquette`, les trois drapeaux
exclusifs, le rôle 8 et D3.

## Hors-scope

- Le rôle 8 dans `--controle`, ou dans les fondations de `/axes-site` : à revoir après
  rodage.
- Doubler la conformité comme en phase 3.5, ou relancer les rôles 2, 4, 5 et 6 en
  `--maquette` (D5).
- Écrire un principe numéroté, ou la règle de famille, du site ou de la marque, depuis
  `--maquette` (D3).
- Contrôler par `--controle` un écran conçu seulement par `--maquette` : une trace
  `--maquette` n'est pas une trace contrôlée (Portée 11). C'est une limite assumée,
  arbitrée au challenge. Ce cas demanderait sa propre ligne « Ampleur » et un registre
  de refonte, et donc un ticket.
- Détecter mécaniquement une variante ou une question ouverte dans la maquette : le
  préalable se confirme à la question d'entrée.
- Brancher le mode sur `/mature` ou un autre skill : il se lance à la main.
- Le rodage par `/improve-skill`, et le témoin du tri de la passe du 2026-11-27 : hors
  livrable.

## Tests

Fichier neuf, nommé d'après son sujet : `__tests__/refonte-ecran-maquette-coherence.test.js`
(cas Q1 à Q10). Fichiers existants retouchés ou complétés :
- `__tests__/refonte-ecran-coherence.test.js` ;
- `__tests__/refonte-ecran-controle-coherence.test.js` ;
- `__tests__/revue-commun-coherence.test.js` ;
- `__tests__/axes-site-coherence.test.js` ;
- `__tests__/commands-shape-coherence.test.js` ;
- `__tests__/points-d-arret-coherence.test.js`, par sa donnée seulement ;
- `__tests__/skill-size-ceiling-coherence.test.js`.
Les chaînes attendues s'écrivent avec l'apostrophe typographique ’, celle des fichiers
gardés.

Dans `__tests__/refonte-ecran-coherence.test.js`, **cas que ce ticket invalide**, chacun
retouché :

1. **Cas 13** — la chaîne attendue devient
   `✗ Usage : /refonte-ecran <écran> [--audit | --controle | --maquette <fichier>]`.
   Ses deux autres assertions sont gardées.
2. **Cas 2 de SKILL-248** (« la puce `--controle`, et les deux drapeaux ensemble sont une
   erreur d’usage ») — le titre attendu devient
   `# /refonte-ecran <écran> [--audit | --controle | --maquette <fichier>]`. Sa locution
   « les deux drapeaux ensemble » devient « plus d’un des trois drapeaux », la nouvelle
   phrase d'erreur de la Portée 1. La puce `--controle` est gardée. *Révisé au
   challenge.*
3. **Cas 11** — le titre attendu du gabarit 2 devient `## Gabarit 2 — Consignes des huit
   rôles`.
4. **M12** — `consignes.keys()` attendu devient `['1', … '8']`. Le nom du cas dit
   « `### Rôle 1` à `### Rôle 8` ». Il garde qu'aucune consigne ne contient « marque ».

**Cas qui resteraient verts sans voir le rôle 8**, élargis :

5. **Cas 4** — `rows()` s'arrête sur `^[1-8]$`, la liste attendue va de 1 à 8, le nom
   « inspection par parcours » est rejoint par « accessibilité », et `neLisentPas` vaut
   `['1', '2', '5', '6', '7', '8']`. Mutation : marquer le rôle 8 « ✅ oui » → rouge.
6. **Cas 22** — le motif devient `^### Rôle ([1-8]) — ` et la liste attendue va de 1 à 8.
   Mutation : retirer le titre « Rôle 8 » → rouge.

**Cas neufs** :

7. § Arguments : la puce `/refonte-ecran <écran> --maquette <fichier>`, et « plus d’un
   des trois drapeaux » comme erreur d'usage. Mutation : retirer la puce → rouge.
8. `## Mode --maquette` existe, après `## Mode --controle` et avant `## Les phases`. Il
   cite `steps/refonte-ecran-maquette.md`, porte un bloc `homedir()` et dit qu'aucune
   des phases 0 à 5 n'est jouée. Mutation : renommer le fichier cité → rouge (ici, et au
   cas 10 existant, qui vérifie l'existence de chaque chemin `steps/` cité).
9. § Les relecteurs : « Huit rôles » ; le rôle 8 retenu seulement si la question
   d'entrée le retient. § Règles strictes : la puce de `--maquette`.
10. Consigne du rôle 8 (gabarit 2) : elle interdit d'ouvrir un fichier de règles ou de
    dépôt, porte `<NOTE_ACCES>`, la section « Non vérifié », `retours/8-accessibilite.md`
    et `retours/scripts-8/`. Elle ne contient aucune locution du filet de
    `tools/sdd/points-d-arret.json` (lu dans la donnée, pas recopié). Mutation : retirer
    l'interdit de lecture → rouge.
11. Gabarit 3 : la légende porte « R8 accessibilité » après « R7 inspection par
    parcours ». Mutation : la retirer → rouge.
12. § Question d'entrée de la commande : la reprise du `parametres.md` d'une revue
    précédente ignore les dossiers dont le nom contient `-maquette-` (Portée 11).

Cas existants qui restent verts sans retouche, nommés :
- le cas 3 (`--audit`) ;
- le cas 12 (aucun nom propre ; le fichier neuf est couvert par Q2) ;
- le cas 2.3 de SKILL-220 (« Seuls les rôles 3 et 4 lisent les règles », gardé mot pour
  mot) ;
- M11 et M13 (compléments marque, non touchés) ;
- les cas SKILL-248 autres que le 2 ;
- le cas 14 et M17, qui citent « liste des relecteurs » et « la liste des relecteurs se
  recalcule » : la Portée 5 ajoute à cette puce sans retirer ces locutions. Constat :
  `grep -n "liste des relecteurs" __tests__/refonte-ecran-coherence.test.js` ;
- O1 à O12 (question d'entrée de la refonte complète, puces non touchées).

Dans `__tests__/axes-site-coherence.test.js` : le cas intitulé **« 29. les sept rôles de
`/refonte-ecran` ne sont pas lancés : ce mode lance ces cinq-là »** est invalidé. Trois
cas portent le numéro 29 ; c'est celui-là, le deuxième. Son titre et sa chaîne attendue
deviennent « Les rôles de `/refonte-ecran` ne sont pas lancés ». « ces cinq-là, et eux
seuls » est gardé. *Révisé au challenge.*

Dans `__tests__/revue-commun-coherence.test.js` : un cas neuf. § La fiabilité des
constats admet un fichier de sortie de mesure comme preuve, vérifié comme une capture, et
garde « Tu ne remesures rien ». Mutation : retirer la phrase → rouge.

Dans `__tests__/refonte-ecran-controle-coherence.test.js` : un cas neuf. La question
d'entrée exclut des traces contrôlées les dossiers dont le nom contient `-maquette-`
(Portée 11).

Dans `__tests__/refonte-ecran-maquette-coherence.test.js`, sur
`steps/refonte-ecran-maquette.md` :

- **Q1** — le fichier existe et déclare `<FICHIER_MAQUETTE>` et `<NOM_MAQUETTE>` dans
  ses substitutions en tête.
- **Q2** — générique : aucun des noms propres du cas 12 (`D:/`, `Beorn`, `deck-review`,
  `Moxfield`, `Archidekt`) ni `whereismycard`.
- **Q3** — la question d'entrée nomme :
  - le périmètre jugé (« neuf », « reproduit ») et `<FACTICE>` ;
  - les états à capturer et le premier élément utile ;
  - le dossier des revues ;
  - la fiche d'objectif, l'usage, les profils et tâches du rôle 7 ;
  - la règle de l'écran, existante ou à créer ;
  - le préalable (« variante », « question ouverte »).

  Elle attend la réponse.
- **Q4** — les six arrêts d'anomalie, un par assertion. Mutations : retirer celui du
  préalable → rouge ; retirer celui de « aucun relecteur » → rouge.
- **Q5** — `<ECRAN>-maquette-<NOM_MAQUETTE>` passé aux blocs de la commande ; la copie de
  la maquette dans `<DOSSIER_REVUE>` ; `tools/refonte-ecran/captures.mjs`, `file://` et
  `captures-maquette/`.
- **Q5b** — `regles-et-choix.md` porte la section des parties reproduites et sa ligne,
  mot pour mot. Mutation : retirer « signale si le neuf les répète » → rouge.
- **Q6** — les relecteurs par défaut nomment les rôles 3, 7 et 8 ; le lancement renvoie
  à `steps/revue-commun.md`, § Le lancement des relecteurs ; le fichier ne contient pas
  `general-purpose`.
- **Q7** — le tri : `bloquant` et `important` un par message, `mineur` en un seul
  message, « hors périmètre ». Mutation : faire passer les `important` avec les mineurs
  → rouge.
- **Q8** — la fin :
  - « les décisions en vigueur » de la règle de l'écran, créée au besoin avec ses
    `paths:` validés ;
  - aucun principe numéroté, ni la règle de famille, du site ou de la marque ;
  - la section « Mineurs passés ensemble » ;
  - les candidats au récap.

  Mutation : autoriser la règle de famille → rouge.
- **Q9** — la trace `<ECRAN>-maquette-<NOM_MAQUETTE>-<DATE>/`, sans
  `synthese-existant.md` ni `acquis-phase-1/`.
- **Q10** — ce que le mode ne fait pas (pas de relecture de la prod, aucun ticket, pas de
  commit), et chaque chemin `steps/`, `tools/` ou `commands/` cité existe dans le dépôt.
  Mutation : citer `steps/revue-communs.md` → rouge.

Dans `__tests__/commands-shape-coherence.test.js` : R2 reste vert une fois `STEPS_REFONTE`
complétée (Portée 9), et rougit dès que le fichier neuf existe sans elle.

Dans `__tests__/points-d-arret-coherence.test.js` : vert une fois les entrées de la
Portée 8 ajoutées ; T6 et T7 rougissent dès que le fichier neuf existe sans elles.

Dans `__tests__/skill-size-ceiling-coherence.test.js` : `PLAFOND_STEPS` rehaussé à la
mesure, avec un commentaire daté qui cite `specs/skill-272.md`. Un cas neuf, « SKILL-272 :
le rehaussement de PLAFOND_STEPS est daté et cite sa spec », sur le modèle des cas
SKILL-246 et SKILL-247 du même fichier. *Révisé au challenge.*

Avant l'implémentation, rougissent : les cas 1 à 12, le cas 29 d'`/axes-site`, les cas
neufs de `revue-commun` et de `refonte-ecran-controle`, celui du plafond, et Q1 à Q10.

## Vérification

Depuis la racine de `claude-config` (le worktree du ticket, `npm install` fait) :

```bash
npx vitest run refonte-ecran revue-commun axes-site commands-shape points-d-arret skill-size-ceiling
npm test
```

Attendu : les fichiers ciblés et la suite complète, tous verts. Le mode lui-même ne se
joue pas ici, puisqu'il lui faut une maquette de projet réelle. Son premier usage, puis
`/improve-skill`, sont hors livrable.

## Challenge

Le 2026-11-27, dosage cas 2 : deux challengers vierges, lentilles archi et sceptique.
Leurs 35 objections, fusionnées, en donnent 22.

**À trancher**
1. Où vont les décisions quand l'écran n'a pas de règle, et si la règle de famille peut
   les recevoir. Pour le cas nominal (écran ou bloc neuf), la spec n'avait pas de
   régime. Le nombre de pages engagées par une décision prise sur une seule maquette
   n'avait pas de critère commun avec le refus des principes. → **révisée**, tranchée
   par l'utilisateur : règle de l'écran seule, créée au besoin (D3, Portée 3 « La fin »,
   Portée 6).

**À regarder** (préco acceptée par l'utilisateur)
2. Le reproduit déclaré dans le brief neutralisait la prise de P8 du 2026-11-26. →
   **révisée** : le reproduit entre dans `<FACTICE>`, et le rôle 3 seul reçoit
   « signale si le neuf les répète » (Portée 3).
3. Les traces `--maquette` pouvaient servir de revue précédente ou de trace contrôlée. →
   **révisée** (Portée 11, Hors-scope).
4. Le rôle 8 sur une prod derrière connexion. → **révisée** : `<NOTE_ACCES>`, et
   « Non vérifié » (Portée 4).

**Le reste** (préco non contestée)
5. Preuve de mesure absente du mécanisme de vérification. → **révisée** (Portées 4 et 12).
6. `<DOSSIER_TRACE>` non demandé. → **révisée** (question d'entrée).
7. États à capturer et premier élément utile non demandés. → **révisée**.
8. `<FACTICE>` non demandé. → **révisée**.
9. Fiche amputée ; profils et tâches du rôle 7 non validés ; ligne « Usage » sans
   source. → **révisée**.
10. Maquette non copiée dans `<DOSSIER_REVUE>`, autonomie non exigée. → **révisée**
    (copie, arrêt d'anomalie).
11. Collision de dossiers, le même jour, sur un même écran. → **révisée**
    (`<NOM_MAQUETTE>`, arrêt « dossier déjà présent »).
12. Zéro relecteur après les retraits. → **révisée** (arrêt d'anomalie).
13. Légende R1 à R7 du gabarit 3. → **révisée** (Portée 13).
14. En-tête du registre faux pour les mineurs. → **révisée** (« Mineurs passés
    ensemble »).
15. Compléments marque non cités par le mode. → **révisée** (Portée 2, lancement).
16. La Portée 2 ne citait pas tout ce que cite la Portée 3. → **révisée**.
17. Une API d'arbre d'accessibilité nommée sans moyen de constat. → **révisée** : la
    consigne ne nomme aucune API (Portée 4).
18. Natures du registre des points d'arrêt incomplètes ; vocabulaire du filet. →
    **révisée** (Portées 4 et 8).
19. Cas 2 de SKILL-248 : locution « les deux drapeaux ensemble » oubliée. → **révisée**.
20. Cas 29 d'`/axes-site` mal désigné (trois cas portent ce numéro). → **révisée**.
21. Gardes manquantes : consigne du rôle 8, plafond daté. → **révisée** (Tests 10 et 11,
    cas du plafond).
22. SKILL-225 (`maturing`) non signalé. → **défendue** : la méthode (contrôle 1)
    n'admet pas un ticket `maturing` comme porteur futur, et aucun `blockedBy` n'est
    posé. Il est seulement signalé, en une ligne, sous § Portée.
