---
id: SKILL-211
title: Page d'un plan /suivi : structure, en-tête et bloc Maintenant (refonte)
type: ticket
status: shipped
priority: should
kind: feature
blockedBy: SKILL-213
exec:
  model: opus
  effort: high
  review: light
  matured: 2026-10-31
---

# SKILL-211

## Problème

La page d'un plan (`tools/suivi/page.html`, rendue par `tools/suivi/render.mjs`) ne
répond pas d'abord à « que dois-je faire maintenant ? ». Revue `/refonte-ecran
page-plan-suivi` du 2026-10-30/31, sur 8 plans réels et 5 relecteurs vierges :
sur audit-code, « À lancer » commence à 1105 px, sous un journal « plan modifié »
de 40 à 52 lignes ; le geste humain qui débloque est en bas de page (y = 4084 px) ;
« À lancer » mêle lançable, en cours et geste humain ; tout est dit deux ou trois
fois ; l'état du dépôt se déduit d'une absence ; la colonne fixe de 1040 px laisse
880 px vides en 1920. Mesures et rapports :
`docs/revues/page-plan-suivi-2026-10-30/` (synthese-existant.md, synthese.md).

## Décision

Porter dans `page.html` la **structure** de la maquette acceptée
(`docs/maquettes/page-plan-suivi/page-plan-suivi.html`), selon les règles écrites
par la revue :

- en-tête : fil d'Ariane, mot d'état (« actif » / « terminé »), ligne d'état
  explicite (P5), heure de génération visible, ligne de compteurs par état,
  « Depuis le dernier point » résumé par transition (P3), compteur « N / M tickets
  livrés dans les vagues » sans pourcentage, reste hors vagues par statut (P7) ;
- bandeau d'anomalies au-dessus de « Maintenant » : pull en échec, sans états,
  dérives avec ce qu'elles bloquent (P1, P4) ;
- bloc « Maintenant » : À toi · À lancer · En cours, toujours présent, vide
  expliqué ; trois gestes de tout le plan en clair (P1, P2) ;
- bandeau de modification en une ligne, neutre, annulation discrète (P3) ;
- mise en page : deux colonnes au-delà de ~1500 px, colonne collante seulement si
  elle tient, une colonne sur un plan terminé, barre compacte collante (P8) ;
- couleurs et symboles (P4) ; copie et trace « copiée à » (décision D1) ;
- `commands/suivi.md` cite `rules/suivi.md` et `rules/page-plan-suivi.md`, qui ne
  s'injectent pas d'elles-mêmes hors d'une session lancée dans `~/.claude`.

Règles : `rules/suivi.md` (P2, P3, P4, P5, P8), `rules/page-plan-suivi.md` (P1, P6,
P7, P9, P10). Pourquoi : `docs/revues/page-plan-suivi-2026-10-30/decisions.md`.
Ce que les données ne portent pas encore (SKILL-213, SKILL-214) n'est **pas**
affiché (P9) : ni durée, ni cause du pull, ni état de geste inventés.

## Portée

Source du port : le script de rendu de `docs/maquettes/page-plan-suivi/source.html`
(fonctions `modele`, `construire` et ses blocs « comptes », « en-tête »,
« anomalies au-dessus de Maintenant », « Maintenant », « bandeau de
modification », `ligneDepuis`, `boutonCopier`, `blocCommande`, stockage local) —
il lit déjà le bloc `donnees-suivi` réel. Ce qui y porte la classe `factice` ou
`lien-factice` n'est **pas** porté tel quel : il est lu dans les champs de
SKILL-213, ou omis (P9).

**`modele` est porté en entier par ce ticket**, et ses prédicats sont les
définitions du lot — SKILL-212 les réutilise sans les redéfinir : `lancable`
(`commandeActive` et non faite), `aToi` (voie humaine non faite, vague
débloquée), `bloquee` (voie non humaine `○`, vague débloquée, sans
`commandeActive`), `attend` (vague non débloquée), `debloque`, `clos`,
`rattacher`, `gestesLibres` (geste qui ne nomme aucune voie ni aucun ticket
d'une voie), `gestesVoieOuverte`, `derives` et leur `bloque` (voies dont un
ticket est cité, non faites), `raisonBloquee`, `etatVague`, `actives` /
`historiques` / `regles` des alertes, `horsParStatut`. Le motif d'id de ticket
(`RE_TICKET` de la maquette) a le texte **et** les drapeaux de `MOTIF_ID` de
`render.mjs`.

### `tools/suivi/page.html` — ce que ce ticket remplace

1. **En-tête** (remplace « en-tête » et « barre segmentée » actuels, l. ~220-268 à
   la maturation) : fil d'Ariane « ← index des plans » (lien `donnees.index`)
   au-dessus du titre ; mot d'état « actif » / « terminé » / « terminé · reste hors
   vagues » ; ligne d'état explicite (P5), lue dans `donnees.pull` (SKILL-213) :
   `'ok'` → « à jour avec main `<sha>` · pull OK », `'echec'` → « pull en échec ·
   état local `<sha>` », `null` ou absent → « état du pull inconnu · `<sha>` » —
   jamais « pull OK » déduit de `pullEchoue === false` ; heure de génération visible
   (« généré à HH:MM (il y a …) », date complète au survol, compteur `#age`
   conservé) ; « régénère avant de décider : `/suivi` » sur un plan actif rendu
   il y a plus d'une heure, jamais sur un plan terminé ; ligne de compteurs
   « ✋ à toi · ○ à lancer · ▶ en cours · ⊘ bloquée · ⏸ attendent · ⚠ alertes »,
   chacun ancre vers sa section, gris à 0, comptés par les prédicats de
   `modele` : ✋ = voies `aToi` + `gestesVoieOuverte` + `gestesLibres` (hors plan
   terminé), ○ = voies `lancable`, ▶ = voies `▶`, ⊘ = voies `bloquee`, ⏸ = voies
   `attend`, ⚠ = alertes `actives` seulement ; grand compteur « N / M tickets
   livrés dans les vagues » sans pourcentage (`progression`), puis le reste par
   statut (`horsVagues` et `enAttente`, sans les livrés ni les abandonnés, sans
   le verbe « à faire ») ; « Depuis le dernier point » résumé par transition
   (« 7 livrés · 2 abandonnés · 3 ouverts »), identifiants dépliables, composé
   depuis `donnees.depuisDetail` (SKILL-213) — jamais en reparsant la phrase
   `depuis`, rendue telle quelle quand `depuisDetail` manque ; « → devenu
   lançable : … » quand `devenusLancables` est non vide ; les liens
   `maquette : …` de SKILL-207 restent dans l'en-tête. La barre segmentée par
   vague **quitte l'en-tête** : rendue telle quelle en tête de la section
   « Vagues » (garde-fou des Acquis de `rules/page-plan-suivi.md` : rien entre
   l'en-tête et « Maintenant ») ; sa refonte en frise, et ses segments
   cliquables dans la barre collante, sont SKILL-212.
2. **Bandeau d'anomalies**, au-dessus de « Maintenant », rouge (P4) : pull en
   échec (avec la cause si `pullCause` est non `null`, et le remède) ; plan sans
   états (pas de `backlog.json`) ; chaque dérive de `donnees.derives`, avec ce
   qu'elle bloque (`derives[].bloque` de `modele` : les voies non faites dont elle
   cite un ticket). La section « Dérives »
   du bas est **supprimée** : le bandeau est le seul domicile (P2).
3. **« Maintenant »** (remplace la section « À lancer ») : trois groupes, dans cet
   ordre, toujours présents, chacun avec son titre composé par `titreSection` :
   - **À toi** — voies `aToi` (avec ce qu'elles `debloque`nt, leurs étapes),
     gestes de `gestesVoieOuverte` (avec leur voie), puis les trois premiers
     `gestesLibres` en clair, puis « + N autres ↓ » (ancre vers la section du
     bas). Un geste qui nomme une voie a ce seul domicile (P2) ;
   - **À lancer** — les voies `lancable`, celles qui débloquent une vague
     suivante d'abord, chacune avec sa commande et son bouton Copier ; rien
     d'autre (une voie non lançable n'y entre jamais) ;
   - **En cours** — une ligne par voie `▶` : ses tickets, puis sa session
     (`conversations`) ; marque « session à vérifier » quand le libellé cite un
     id de ticket étranger à la voie (P7, `rules/page-plan-suivi.md` — domicile
     du prédicat) ;
     « depuis <durée> » quand `enCoursDepuis` est non `null` (SKILL-213), en
     ambre au-delà d'un jour ;
   - un groupe vide dit pourquoi (« Rien à lancer : V5-a bloquée par une
     dérive ↑ », « Rien en cours », « Rien à toi ») ;
   - plan terminé : le bloc devient le bandeau « ✓ Plan terminé · reste … », qui
     garde les trois `gestesLibres` en clair.
   La section du bas « ⚠ Geste humain » ne porte plus que les `gestesLibres`
   **au-delà** des trois de « À toi » (`slice(3)`) ; elle n'est pas rendue quand
   il n'y en a pas.
4. **Bandeau de modification** (`donnees.modification`, remplace le bandeau
   « plan modifié » actuel) : une ligne de résumé compté, bordure grise, avec
   « détail » repliable (hauteur plafonnée) et `/suivi --annuler` sur la même
   ligne, sans bouton Copier ; le détail regroupe les mouvements par voie en
   reconnaissant le préfixe `<id> : ` par les **ids de voie réels** des données
   (`voies[].id`), jamais par un motif `V\d+-x` (un plan peut nommer ses voies
   `API-a`) ; un mouvement sans voie reconnue reste dans un groupe « plan ». La
   garde `prevPerdue` actuelle est conservée telle quelle (A34).
5. **Copie** : « Copié ✓ » ; la ligne copiée atténuée avec « copiée à HH:MM »
   (D1). Ont un bouton Copier : la commande d'une voie `lancable` (dans « À
   lancer », seul domicile) et l'étape d'une voie humaine qui commence par `/`,
   découpée par `decouperCommande` de la maquette (la commande s'arrête au
   premier mot qui n'est ni un argument ni un drapeau) ; jamais le texte libre
   de `gestesHumains`. Stockage local : une seule famille de clés
   `suivi:<depot>:<sujet>:<usage>` (`usage` = `copie:<genere>` ici, `ouvert`
   pour SKILL-212) ; au chargement, les clés `copie:` du même plan d'une autre
   génération sont **supprimées** (la trace « copiée à » est propre à une
   génération, et l'origine `file://` est commune à toutes les pages). Le repli
   de copie (`navigator.clipboard` puis `execCommand('copy')`) est conservé.
   Toute lecture et écriture de `localStorage` est sous `try/catch`.
6. **Mise en page** (P8) : au-delà de ~1500 px, deux colonnes — à gauche
   anomalies, « Maintenant », bandeau de modification ; à droite le reste de la
   page ; la colonne gauche n'est collante que si elle tient entière dans
   l'écran (mesurée au chargement et au redimensionnement) ; une seule colonne
   sous le seuil et sur un plan terminé ; plus de `max-width:1040px` fixe ;
   barre compacte collante quand l'en-tête sort (nom, compte, compteurs
   d'action) ; fond sur toute la hauteur ; aucun défilement horizontal en 960 px.
7. **Couleurs et symboles** (P4, D7 révisée) : rouge au cassé seul ; ambre aux
   décisions ; vert désaturé fait ; cyan en cours ; bleu à lancer ; violet avec
   ✋ le geste humain ; gris « attend » ; identifiants neutres ; un symbole ou un
   libellé à côté de chaque couleur ; ⊘ (pas l'emoji ⛔). Typographie D2 : cinq
   tailles 12/13/15/20/32 px, chasse fixe aux identifiants, commandes, SHA ;
   polices système, aucune ressource externe (A19).

Ce que ce ticket **laisse en place**, jusqu'à SKILL-212 : la section « Vagues »
actuelle (frise, cartes, dépliage des vagues faites), « Alertes », « En attente »,
« Hors vagues » — rendues comme aujourd'hui, placées sous « Maintenant » (ou dans
la colonne droite au-delà du seuil), à **une** retouche près : les cartes de voie
de « Vagues » ne portent plus de commande ni de bouton Copier (P2 : la commande
d'une voie lançable vit dans « À lancer » seul) ; une voie lançable y montre son
libellé d'état, ancre vers sa ligne de « Maintenant ».

Champs de SKILL-213 lus ici (`blockedBy: SKILL-213` : livré avant ce ticket) :
`pull`, `pullCause`, `depuisDetail`, `devenusLancables`, `enCoursDepuis`. Ils
sont lus sous la règle de P9 : `null` → rien n'est affiché, ni « — » ni
« None ».

### `commands/suivi.md` — § Gabarit du rendu

- le bloc ``` est réécrit pour montrer la nouvelle tête de page : en-tête,
  bandeau d'anomalies, MAINTENANT avec À TOI / À LANCER / EN COURS, bandeau de
  modification, puis les sections laissées en place ; la section DÉRIVES en
  disparaît. Le groupe A19 bis tient le bloc et `page.html` ensemble dans les
  deux sens : chaque titre composé par `titreSection('…')` y figure en capitales,
  et réciproquement ;
- la prose qui suit le bloc est réécrite en conséquence (elle décrit aujourd'hui
  « À lancer » en tête et le bandeau « état local ») ;
- une ligne en tête du § cite `rules/suivi.md` et `rules/page-plan-suivi.md` comme
  règles de l'écran, à **ouvrir** avant de toucher `tools/suivi/page.html` : elles
  sont path-scopées sur `tools/suivi/**` et `tools/suivi/page.html` et ne
  s'injectent pas hors d'une session lancée dans `~/.claude`.

Hors de ce ticket : `render.mjs` (aucun champ ajouté ici — SKILL-213), l'index
des plans, la maquette (`docs/maquettes/…`, qui reste figée). L'écart entre le
prédicat « session à vérifier » de P7 et celui que porte SKILL-215 (hors lot,
`maturing`) est à arbitrer à la maturation de SKILL-215, pas ici.

## Hors-scope

- La frise, les vagues faites, les alertes et le bas de page : SKILL-212.
- Les données nouvelles du générateur : SKILL-213, SKILL-214.
- La refonte de l'index des plans (`tools/suivi/index.html`).

## Tests

Dans `__tests__/suivi-render-coherence.test.js`, sur le modèle des groupes A34 et
A50 (assertions sur le texte du `<script>` de `page.html` — le dépôt n'a pas de
DOM de test : `grep -n "jsdom\|happy-dom" package.json` ne rend rien), en
nouveaux groupes numérotés au **prochain numéro libre constaté au codage** (A50
est le dernier à la maturation). Chaque cas porte sa mutation-témoin, jouée au
codage.

Pour que les assertions soient déterministes, le script compose chaque élément
testé dans une **fonction nommée** que le test délimite (début : `function
<nom>(` ; fin : la ligne `}` à l'indentation de la fonction) : `modele`,
`blocMaintenant`, `ligneEtatPage`, `compteurLivres`, `ligneDepuisPage`,
`bandeauAnomalies`, `bandeauModification`, `cleStockage`. Les noms sont ceux-ci
(ils sont le contrat du test), le corps est libre.

Nouveaux cas :

- **ordre de P1** : dans `blocMaintenant`, `titreSection('À toi'`, puis
  `'À lancer'`, puis `'En cours'`, dans cet ordre de source. Mutation : inverser
  « À lancer » et « En cours » → rouge.
- **« À lancer » = `lancable`** : `blocMaintenant` filtre les voies du groupe par
  `lancable` de `modele`, et `lancable` lit `.commandeActive`. Mutation : filtrer
  par `tourne` → rouge.
- **ordre de « À lancer »** : les voies qui `debloque`nt une vague viennent
  d'abord (un tri qui lit `debloque(`). Mutation : retirer le tri → rouge.
- **groupe vide expliqué** : les trois libellés de vide (« Rien à lancer »,
  « Rien en cours », « Rien à toi ») sont composés dans `blocMaintenant`.
- **trois gestes, puis renvoi** : `gestesLibres.slice(0, 3)` dans « À toi »,
  `gestesLibres.slice(3)` pour la section du bas, libellé « autres ↓ » ; la
  section du bas n'est composée que si ce reste est non vide. Mutation :
  `slice(0, 4)` → rouge.
- **un geste, un domicile** : `gestesLibres` exclut les gestes que `rattacher`
  rattache à une voie. Mutation : `gestesLibres = gestes` → rouge.
- **prédicats de `modele`** : `bloquee`, `attend`, `aToi`, `lancable` existent
  dans `modele` et sont les seuls lus par les compteurs de l'en-tête ; ⚠ compte
  `actives`, pas toutes les alertes. Mutation : compter `D.alertes.length` → rouge.
- **motif d'id** : le motif de ticket du script a le texte **et** les drapeaux de
  `MOTIF_ID` de `render.mjs` — le test lit les deux sources (constante non
  exportée : `grep -n "const MOTIF_ID" tools/suivi/render.mjs`). Mutations :
  altérer le texte, ou retirer `g` → rouge.
- **« session à vérifier »** : le libellé est composé. Mutation : le retirer →
  rouge.
- **ligne d'état (P5)** : `ligneEtatPage` lit `.pull` (pas `.pullEchoue`) et
  compose « pull OK », « pull en échec · état local » et « état du pull
  inconnu ». Mutation : composer « pull OK » sur `!pullEchoue` → rouge.
- **fraîcheur** : « régénère avant de décider » sous une condition qui lit
  `termine` et un seuil d'une heure (`3600`). Mutation : retirer la garde
  `termine` → rouge.
- **pas de pourcentage** : `compteurLivres` ne contient pas le caractère `%`.
  Mutation : y composer `pct + ' %'` → rouge.
- **résumé « Depuis »** : `ligneDepuisPage` lit `depuisDetail` et ne contient
  aucune expression régulière sur `depuis`. Mutation : reparser `D.depuis` par
  regex → rouge.
- **mouvements par voie réelle** : `bandeauModification` reconnaît le préfixe de
  voie par les ids de `voies` et ne contient pas `V\d`. Mutation : réintroduire
  `/^V\d+-[a-z] : /` → rouge.
- **ambre au-delà d'un jour** : la durée d'`enCoursDepuis` passe en ambre au-delà
  de 24 h (`86400`).
- **plan terminé** : `blocMaintenant` compose « Plan terminé » sous `termine`, et
  y garde les trois `gestesLibres`.
- **P9 sur les champs de SKILL-213** : chaque lecture de `pull`, `pullCause`,
  `depuisDetail`, `devenusLancables`, `enCoursDepuis` est gardée par un test de
  présence non nulle avant tout `appendChild`. Mutation : afficher `'— '` quand
  la valeur manque → rouge.
- **stockage local** : chaque `localStorage.` du script est dans un bloc `try` ;
  `cleStockage` compose le préfixe `suivi:` avec `depot` et `sujet` ; la purge des
  traces `copie:` d'une autre génération existe (`removeItem`). Mutations :
  retirer un `try`, ou la purge → rouge.
- **section Dérives supprimée** : aucun `titreSection('Dérives'` ; `derives` lu
  dans `bandeauAnomalies`.
- **plus de Copier dans « Vagues »** : le rendu des cartes de voie de « Vagues »
  n'appelle ni `boutonCopier` ni `blocCommande`.

Cas existants que ce ticket **invalide**, réécrits dans le même commit :

- A34, « `boutonCopier(` n'est appelé qu'une fois, dans la branche
  `if (v.commandeActive) {` » : la copie d'une étape `/…` de voie humaine (D1)
  fait un second appelant. Réécrit en : `boutonCopier` a exactement deux
  appelants — la commande d'une voie `lancable` dans `blocMaintenant`, et l'étape
  d'une voie humaine passée par `decouperCommande` ; aucun autre (la mutation
  « appeler `boutonCopier` hors de ces deux sites » reste rouge).
- A19 bis, « les notes et raisons que le bloc montre sont celles que la page
  compose » : `'← TOI, geste humain'` disparaît au profit de « ✋ à toi » ; le
  cas suit le nouveau libellé, des deux côtés (bloc et page).
- A19 bis, cas SKILL-207 : son titre nomme « DÉRIVES » ; la ligne « maquette
  introuvable : … » passe dans le bandeau d'anomalies du bloc. L'assertion reste,
  le titre du cas est corrigé.
- A19 bis, « le sous-titre de À LANCER … » : il reste vert si le sous-titre de
  `titreSection('À lancer', …)` garde sa forme ; s'il change, le cas suit la
  nouvelle forme exacte.

Restent verts sans retouche : A19 (bloc de données, `#age`, `rafraichirAge();`
avant `setInterval(`, aucune ressource externe), A34 sur les champs lus
(`commande`, `commandeActive`, `raison`, `modification`, `attend`, `etat`,
`alertes`, `voies`, `ticketsFaits`), sur `'Copier'` dans `boutonCopier` seul, sur
`prevPerdue` et sur le repli de copie ; A50 (maquettes de l'en-tête).

## Vérification

1. `npm install` dans le worktree (préalable explicite de ce dépôt), puis
   `npm test`, code de sortie lu sans pipe.
2. Rendu réel **sans toucher aucun plan vivant** (la page s'écrit à côté du plan
   et porte l'état reporté ; le registre vit sous `--home`) : copier au
   scratchpad au moins un plan **actif** et un plan **terminé** (choisis au codage
   dans `$HOME/.claude/.claude/suivi/` et `D:/whereismycard/.claude/suivi/` —
   les plans bougent), puis, depuis le worktree,
   `node tools/suivi/render.mjs page --plan "<scratchpad>/<plan>.json" --main "<checkout du dépôt du plan>" --home "<scratchpad>/home" --pull-ok`,
   puis ouvrir chaque page écrite au scratchpad dans le navigateur intégré à
   1920, 1280 et 960 px de large. Constater, et le dire dans le rapport :
   « Maintenant » dans le premier écran (y ≤ ~250 px en 1920) ; rien entre
   l'en-tête et « Maintenant » ; deux colonnes seulement au-delà de ~1500 px et
   jamais sur le plan terminé ; aucun défilement horizontal en 960 px ; la
   colonne gauche collante seulement si elle tient ; Copier puis rechargement :
   « copiée à HH:MM » présent.
3. Comparer ces captures à celles de la maquette
   (`docs/revues/page-plan-suivi-2026-10-30/captures-maquette/`) pour la tête de
   page ; tout écart voulu (champ factice omis faute de donnée) est nommé.
4. Un second rendu de la même copie avec `--pull-echoue --pull-cause-fichier
   <fichier du scratchpad contenant « fatal: test »>` montre « pull en échec » et
   la cause dans le bandeau ; un rendu sans aucun des deux drapeaux montre « état
   du pull inconnu ».

## Challenge

Challenge du 2026-10-31, dosage 2 (lentilles archi et sceptique), lot SKILL-211,
SKILL-212, SKILL-213. Numérotation unique sur le lot ; les objections de ce
ticket (l'objection 2, ordre du lot, est écrite dans `specs/skill-213.md` ; elle
pose `blockedBy: SKILL-213` ici) :

- **3 — « pull OK » déduit d'une absence** (les deux). **Révisée** : ligne d'état
  lue dans `pull` (SKILL-213), « état du pull inconnu ». Préco acceptée par
  l'utilisateur.
- **14 — prédicats des compteurs non définis, ou définis par SKILL-212** (les
  deux). **Révisée** : `modele` porté en entier ici, ses prédicats sont les
  définitions du lot. Préco acceptée par l'utilisateur.
- **15 — gestes : tous les `gestesHumains`, doublon avec une voie** (les deux).
  **Révisée** : `gestesLibres` / `gestesVoieOuverte` de `modele`. Préco acceptée
  par l'utilisateur.
- **16 — d'où sort la commande d'un geste humain** (les deux). **Révisée** :
  étapes `/…` de voie humaine par `decouperCommande`, jamais le texte libre.
  Préco acceptée par l'utilisateur.
- **17 — deux Copier pour une commande pendant la transition** (sceptique).
  **Révisée** : plus de commande dans les cartes de « Vagues ». Préco acceptée
  par l'utilisateur.
- **18 — clé de stockage sans purge ni `depot`** (archi). **Révisée** : famille
  `suivi:<depot>:<sujet>:<usage>`, purge des traces d'une autre génération.
  Préco acceptée par l'utilisateur.
- **19 — « ce que bloque » une dérive** (archi). **Révisée** : `derives[].bloque`
  de `modele` (tickets cités, motif = `MOTIF_ID`). Préco acceptée par
  l'utilisateur.
- **11 — `depuis` et `mouvements` reparsés** (archi). **Révisée** :
  `depuisDetail` ; mouvements regroupés par les ids de voie réels. Préco
  acceptée par l'utilisateur.
- **20 — tests non déterministes ou contradictoires avec la maquette** (les
  deux). **Révisée** : fonctions nommées délimitées, `lancable` au lieu de
  « pas `.marqueur` », drapeaux de `MOTIF_ID`, cas manquants ajoutés. Préco
  acceptée par l'utilisateur.
- **21 — vérification sur un plan vivant** (les deux). **Révisée** : copie au
  scratchpad. Préco acceptée par l'utilisateur.
- **22 — « session à vérifier » diverge de SKILL-215** (archi). **Défendue** :
  P7 (`rules/page-plan-suivi.md`) est le domicile du prédicat ; SKILL-215, hors
  lot et `maturing`, s'y alignera à sa maturation. Préco acceptée par
  l'utilisateur.
