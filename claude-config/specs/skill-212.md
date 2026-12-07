---
id: SKILL-212
title: Page d'un plan /suivi : frise, vagues faites, alertes et bas de page (refonte)
type: ticket
status: shipped
priority: should
kind: feature
blockedBy: SKILL-211
exec:
  model: opus
  effort: high
  review: light
  matured: 2026-10-31
---

# SKILL-212

## Problème

Suite de SKILL-211, même fichier (`tools/suivi/page.html`). La revue
`/refonte-ecran page-plan-suivi` du 2026-10-30/31 relève : 19 cartes « faite »
identiques sur un plan terminé ; les tickets d'une vague faite repliée
introuvables par Ctrl+F ; un dépliage tout-ou-rien qui porte la page à 5 014 px ;
une vague « ouverte » alors que sa seule voie est bloquée ; des libellés de frise
tronqués en un faux « V1 » ; des alertes et des règles permanentes mêlées au même
poids, 25 alertes sur un plan terminé ; des tickets qui ne mènent pas à leur spec.

## Décision

Porter dans `page.html` le reste de la maquette acceptée
(`docs/maquettes/page-plan-suivi/page-plan-suivi.html`) :

- frise et états de vague par ce qu'on peut y faire (▶ en cours > ○ à lancer >
  ✋ à toi > ⊘ bloquée ; ⏸ attend), symboles sur la barre, étiquettes omises
  jamais coupées (P7) ;
- vagues faites en une ligne `<details>` chacune, « tout déplier », ancre qui
  ouvre sa vague, dépliage mémorisé en stockage local (P6) ;
- cartes de voie compactes, libellé d'état cliquable, « → débloque » (P2) ;
- alertes actives / historique, index des alertes, règles du plan repliées, ordre
  fixe du bas de page (P10) ;
- jauge de vague de 4 px, point de la vague courante marqué ;
- puces de ticket en liens `vscode://file/<checkout main>/specs/<id>.md` (la
  racine du dépôt vient de SKILL-213 ; sans elle, pas de lien).

À constater à la maturation (registre, groupes 9 et 11) : Ctrl+F dans Chrome ouvre
un `<details>` replié qui contient le ticket cherché ; la convention de nom
`specs/<id>.md` dans chaque dépôt qui a des plans ; le premier clic `vscode://`.

## Portée

Prérequis : SKILL-211 livré (`blockedBy`) — même fichier, et ce ticket remplace
les sections que SKILL-211 a laissées en place. Source du port : le script de
`docs/maquettes/page-plan-suivi/source.html` (`vagueFaite`, `carteVague`,
`corpsVague`, `alertesDe`, `carteVoie`, « index des alertes », « frise des
vagues », « sections du bas », `memoriser`/`restaurer`/`ouvrirVers`), sans ce
qui y porte `factice`/`lien-factice`. Les prédicats (`etatVague`, `lancable`,
`aToi`, `bloquee`, `debloque`, `clos`, `actives`/`historiques`/`regles`,
`raisonBloquee`, `horsParStatut`) sont ceux de `modele`, porté par SKILL-211 :
ce ticket les **réutilise**, il ne les redéfinit pas.

Constats de maturation (2026-10-31), qui tranchent les 🔎 du § Décision :

- **Convention `specs/<id>.md` : fausse.** Dans `cockpitLean- Risque`, 164
  tickets sur 185 ont un `file` hors de cette forme ; dans les trois dépôts qui
  ont des plans, chaque ticket de `backlog.json` porte un `file` qui existe. Le
  lien se compose donc depuis le champ `fichier` du ticket (SKILL-213), jamais
  depuis l'id. Moyen : `specs/skill-213.md`, § Portée, premier constat.
- **Ctrl+F et `<details>` replié : constaté par l'utilisateur le 2026-10-31**
  sur la maquette (`docs/maquettes/page-plan-suivi/page-plan-suivi.html`, dans
  Chrome) : la recherche ouvre la vague faite repliée qui contient le ticket.
  Le repli de P6 (identifiants en petit sur la ligne de la vague) n'est donc
  **pas** dans ce ticket. Condition à tenir pour que le constat vaille : les
  tickets d'une vague repliée restent du **texte** dans le DOM, sous un
  `<details>` natif (ni `display:none` posé par script, ni rendu différé à
  l'ouverture).
- **Premier clic `vscode://`** : un geste de l'utilisateur, constaté une fois
  (§ Vérification), pas par l'implémenteur.

### `tools/suivi/page.html`

1. **Frise des vagues** (remplace la barre segmentée que SKILL-211 a placée en
   tête de « Vagues ») : un segment par vague dans l'ordre du plan, largeur
   proportionnelle à ses tickets, rempli à sa fraction ; état de chaque vague
   ouverte par `etatVague` de `modele` — ▶ en cours > ○ à lancer > ✋ à toi >
   ⊘ bloquée (raison au survol, `raisonBloquee`) ; ⏸ attend pour `etat ===
   'bloquee'` (attente d'une autre vague, seuls les prérequis directs non faits
   de `attend` cités) ; ✓ faite. Symbole + libellé sur la barre, même état que la
   pastille de la vague. Étiquette trop étroite **omise**, jamais tronquée —
   jamais omise pour une vague non faite ni pour la dernière ; la décision
   d'omettre est prise dans une fonction nommée `etiquetteFrise`, qui rend le
   libellé entier ou rien. **Vague courante** : la première vague, dans l'ordre
   du plan, dont l'`etat` n'est pas `faite` ; son point plus gros et cerclé de la
   couleur de son état. **Ordre d'exécution** (P7) : quand l'ordre que dessinent
   les `apres` diffère de la numérotation (une vague dont `apres` cite une
   vague de numéro supérieur), une note le dit sous la frise, comme la maquette
   (`note-ordre`). **Barre collante** : ce ticket y ajoute les segments
   cliquables de la frise (la barre elle-même, nom, compte et compteurs, est
   posée par SKILL-211 ; l'ajout des segments est dans ce périmètre), sans
   défilement horizontal en 960 px.
2. **Vagues faites** : une ligne `<details>` chacune (« V3 ✓ titre · 6 tickets »,
   et « finie il y a … » quand `finieLe` est non `null` — SKILL-213, P9),
   dépliable seule ; bouton « tout déplier / tout replier » au-dessus ; les
   tickets d'une vague repliée restent dans le DOM ; une ancre vers une vague
   faite (frise, alerte, compteur) ouvre ses `<details>` ancêtres avant d'y mener
   (`hashchange` et clic) ; ce qui est déplié est mémorisé en `localStorage`,
   sous la famille de clés de SKILL-211 (`cleStockage`, usage `ouvert`), sous
   `try/catch`. Le mur de puces de tickets faits disparaît.
3. **Cartes de voie compactes** : identifiant, titre, libellé d'état cliquable
   (ancre vers sa ligne de « Maintenant » quand elle y figure), tickets, « →
   débloque Vn » (`debloque` de `modele`), fichiers repliés ; **ni commande ni
   bouton Copier** (P2 : la commande vit dans « À lancer » seul — retrait déjà
   fait par SKILL-211 dans les cartes, que ce ticket ne réintroduit pas) ; voie
   bloquée : sa raison et un renvoi au bandeau d'anomalies ; jauge de vague de
   4 px avec piste visible ; grille 1 / 2 / 3 colonnes sous ~720 / jusqu'à
   ~1100 / au-delà (D3 révisée) ; étapes d'une voie faite repliées dans sa carte.
   Un geste humain ne s'y affiche pas : son domicile est posé par SKILL-211
   (« À toi » ou le bas de page).
4. **Puces de ticket** : lien `'vscode://file/' + encodeURI(racine + '/' +
   fichier)`, puis `#` et `?` échappés (`%23`, `%3F` — `encodeURI` les laisse
   passer), quand `racine` et `fichier` sont tous deux non `null` (SKILL-213) ;
   sinon la puce reste un texte, sans lien et sans libellé de remplacement (P9).
   Titre du ticket au survol, comme aujourd'hui.
5. **Alertes** (P10), selon `modele` : une alerte `{ texte, voies }` est
   rattachée à la vague de sa **première** voie (`voies[0]`), ou à la vague
   bloquée que son texte nomme ; elle est rendue dans cette seule carte (une
   alerte, un domicile — P2). Elle est **historique** si cette voie est faite ou
   si son texte cite un ticket clos (`clos` : `merged`, `shipped`, `wont`) ;
   sinon **active**. Limite déclarée : un ticket cité qui n'est ni dans une voie
   ni dans `horsVagues` n'a pas de statut connu de la page, et ne rend pas
   l'alerte historique. Dans la carte de sa vague :
   les actives en clair (accroche en gras, puis le détail), l'historique replié
   derrière « ▸ N alertes sur du travail fait ». **Index des alertes** : en grand
   écran, les actives puis l'historique replié, dans la colonne gauche sous
   « Maintenant » ; en portable et demi, un index compact replié sous
   « Maintenant » ; plan terminé : entièrement replié ; un libellé d'index mène
   à la voie et ne répète pas son identifiant. Alerte sans voie (chaîne, ou
   `voies` vide) = **règle du plan**, neutre, repliée en bas (en attendant
   SKILL-214 qui portera la nature dans les données).
6. **Bas de page, ordre fixe** : gestes humains (au-delà des trois de « À toi »,
   section posée par SKILL-211) → en attente → hors vagues (puces, ou liste dès
   qu'une entrée dépasse ~30 caractères) → règles du plan ; puis la légende
   complète en pied. La section « Alertes » numérotée actuelle disparaît.
7. **Texte qui nomme un ticket clos** (P7) : une alerte, une étape ou un geste qui
   cite un id `merged`/`shipped`/`wont` est marqué « à revoir ».

### `commands/suivi.md` — § Gabarit du rendu

Le bloc ``` et la prose qui le suit sont réécrits pour la partie basse (frise,
vagues faites en ligne, cartes compactes, index des alertes, règles, ordre du
bas) ; A19 bis tient le bloc et `page.html` ensemble.

### `rules/page-plan-suivi.md` — « Tickets »

La décision en vigueur « Chaque puce est un lien
`vscode://file/<checkout main>/specs/<id>.md` » est fausse (constat ci-dessus) :
elle devient « un lien `vscode://file/<racine>/<fichier>`, le `file` du ticket
dans `backlog.json` ; sans `racine` ni `fichier`, pas de lien ». Cette règle
s'injecte à chaque édition de `page.html` : la laisser fausse la prescrirait au
prochain agent.

Hors de ce ticket : `render.mjs` (SKILL-213 produit `racine`, `fichier`,
`finieLe` ; SKILL-214 la nature des alertes), l'en-tête et « Maintenant »
(SKILL-211). SKILL-213 est livré avant (chaîne `blockedBy` 213 → 211 → 212) ;
ses champs sont lus sous la règle de P9 : `null` → rien n'est affiché.

## Hors-scope

- L'en-tête, « Maintenant », les colonnes : SKILL-211.
- La nature et la gravité des alertes dans les données : SKILL-214 (en attendant,
  une alerte sans voie est rangée en règle du plan, une alerte avec voie en alerte).

## Tests

Dans `__tests__/suivi-render-coherence.test.js`, assertions sur le texte du
`<script>` de `page.html` (modèle A34, A50), en nouveaux groupes numérotés au
**prochain numéro libre constaté au codage**. Chaque cas porte sa
mutation-témoin, jouée au codage.

Comme pour SKILL-211, chaque élément testé est composé dans une **fonction
nommée** que le test délimite : `etatVague` (de `modele`), `etiquetteFrise`,
`frise`, `vagueFaite`, `carteVoie`, `lienTicket`, `alertesDe`, `indexAlertes`,
`sectionsDuBas`, `ouvrirVers`. Les noms sont le contrat du test, le corps est
libre.

- **ordre des états de vague** : dans `etatVague`, ▶ (`tourne`), puis ○
  (`lancable`), puis ✋ (`aToi`), puis ⊘ (`bloquee`), dans cet ordre de source ;
  `etat === 'bloquee'` rend ⏸. Mutation : tester `bloquee` avant `lancable` →
  rouge.
- **⊘, pas ⛔** : le script ne contient pas `⛔`.
- **étiquette omise, jamais coupée** : `etiquetteFrise` ne contient ni `slice(`
  ni `substring(` ni `couper(` ; sa garde d'omission exclut une vague non faite
  et la dernière. Mutations : y appeler `couper(` → rouge ; retirer l'exclusion
  de la dernière → rouge.
- **vague courante** : `frise` choisit la première vague dont `etat !== 'faite'`.
- **ordre d'exécution** : la note d'ordre (`note-ordre`) est composée sous une
  condition qui compare `apres` à la numérotation. Mutation : la retirer → rouge.
- **vague faite = `<details>`** : `vagueFaite` crée un élément `details` et y met
  les puces des tickets (texte dans le DOM) ; le bouton « tout déplier » existe ;
  `ouvrirVers` ouvre les `details` ancêtres avant le défilement. Mutation :
  ne créer les puces qu'à l'événement `toggle` → rouge.
- **dépliage mémorisé** : passe par `cleStockage(` avec l'usage `ouvert`, sous
  `try`.
- **lien de puce** : `lienTicket` compose depuis `.racine` et `.fichier`, préfixe
  `'vscode://file/'`, échappe `#` et `?`, sans `toLowerCase()` ; sous garde de
  présence des deux. Mutations : composer `'specs/' + t.id.toLowerCase() + '.md'`
  → rouge ; retirer l'échappement de `#` → rouge.
- **un seul Copier par commande** : `carteVoie` n'appelle ni `boutonCopier` ni
  `blocCommande`. Mutation : y rappeler `blocCommande` → rouge.
- **alerte active / historique** : `alertesDe` lit `historiques` et `actives` de
  `modele` (pas de prédicat redéfini) ; libellé « alertes sur du travail fait »
  présent ; une alerte n'est poussée que dans une vague (`voies[0]`). Mutation :
  pousser l'alerte dans chaque vague de ses voies → rouge.
- **index des alertes** : `indexAlertes` replie tout sous `termine`, et son
  libellé n'inclut pas l'identifiant de la voie.
- **ordre du bas** : dans `sectionsDuBas`, gestes → en attente → hors vagues →
  règles, dans cet ordre de source. Mutation : permuter deux sections → rouge.
- **grille** : le CSS porte les trois paliers (une colonne sous ~720 px, deux
  jusqu'à ~1100 px, trois au-delà) ; **jauge** de 4 px (`height:4px`) ; « →
  débloque » composé dans `carteVoie` depuis `debloque(`.
- **marque « à revoir »** : composée depuis `clos(`. Mutation : la retirer →
  rouge.
- **P9** : `finieLe` lu sous garde de présence non nulle.

Cas existants que ce ticket **invalide**, réécrits dans le même commit :

- A19 bis : les titres de sections hérités (« Vagues », « Alertes ») et leurs
  sous-titres changent ; le bloc de `commands/suivi.md` suit, et les cas qui
  citent ALERTES (la mutation-témoin de « chaque titre de section que la page
  compose figure au bloc ») suivent les nouveaux titres.

A34, « le script lit `.alertes` / `.attend` / `.etat` / `.ticketsFaits` » : reste
vert **sans retouche** — la frise lit `ticketsFaits`, `etatVague` lit `etat`,
`attend` est cité sous une vague ⏸, `modele` lit `alertes`. Un port qui cesserait
d'en lire un est une **escalade**, pas une réécriture du cas.

Restent verts sans retouche : A19, A34 (ci-dessus), A50, les cas de SKILL-211
sur « Maintenant ».

## Vérification

1. `npm install` dans le worktree, puis `npm test`, code de sortie lu sans pipe.
2. Rendu réel **sans toucher aucun plan vivant**, comme pour SKILL-211 (§
   Vérification, point 2 : plans copiés au scratchpad, `--home` au scratchpad,
   `--pull-ok`) : un plan **actif** à plusieurs vagues faites et un plan
   **terminé**, dont un de `cockpitLean- Risque` si l'un de ses plans en a
   (tickets rangés hors de `specs/<id>.md`), ouverts dans le navigateur intégré
   à 1920, 1280 et 960 px : une ligne par vague faite ; « tout déplier » ; une
   ancre de la frise vers une vague faite l'ouvre ; un rechargement garde le
   dépliage ; aucune étiquette de frise tronquée ; le plan terminé a ses alertes
   repliées ; aucun défilement horizontal en 960 px ; le `href` d'une puce de
   ticket, lu dans le DOM, pointe sur un fichier qui existe (`fs.existsSync` du
   chemin décodé).
3. **Geste de l'utilisateur**, à lui laisser et à rapporter tel qu'il le constate
   (ni l'implémenteur ni un agent ne peuvent le jouer) : le premier clic sur une
   puce `vscode://` — autorisation du navigateur, puis la spec s'ouvre dans VS
   Code. Le rapport dit que ce constat reste à faire ; il ne bloque pas le
   `merge`.

## Challenge

Challenge du 2026-10-31, dosage 2 (lentilles archi et sceptique), lot SKILL-211,
SKILL-212, SKILL-213. Numérotation unique sur le lot ; les objections de ce
ticket :

- **1 — portée conditionnée à un Ctrl+F fait après le codage** (les deux).
  **Révisée** : l'utilisateur a fait le constat sur la maquette le 2026-10-31
  (la vague repliée s'ouvre) ; pas de repli de P6, condition du DOM écrite.
  Tranchée par l'utilisateur.
- **23 — règle « Tickets » laissée fausse** (sceptique). **Révisée** :
  `rules/page-plan-suivi.md` mise à jour par ce ticket. Préco acceptée par
  l'utilisateur.
- **24 — barre collante hors périmètre** (archi). **Révisée** : les segments y
  sont explicitement dans ce ticket. Préco acceptée par l'utilisateur.
- **25 — `encodeURI` laisse passer `#` et `?`** (archi). **Révisée**. Préco
  acceptée par l'utilisateur.
- **26 — vague courante non définie** (sceptique). **Révisée** : première vague
  non faite dans l'ordre du plan. Préco acceptée par l'utilisateur.
- **27 — alerte à plusieurs voies, ticket clos hors plan** (les deux).
  **Révisée** : une seule carte (`voies[0]`, comme `modele`), limite déclarée.
  Préco acceptée par l'utilisateur.
- **28 — P7 « ordre d'exécution » sans ticket** (sceptique). **Révisée** :
  attribué ici. Préco acceptée par l'utilisateur.
- **29 — A34 laissé à l'implémenteur** (sceptique). **Révisée** : reste vert
  sans retouche, tout écart est une escalade. Préco acceptée par l'utilisateur.
- **30 — tests non délimitables et cas manquants** (les deux). **Révisée** :
  fonctions nommées, grille, jauge, « → débloque », un seul Copier, index
  replié. Préco acceptée par l'utilisateur.
- **31 — l'index des alertes peut rendre la colonne non collante** (archi).
  **Défendue** : P8 l'a tranché (collante seulement si elle tient) ; aucun
  contenu n'est caché. Préco acceptée par l'utilisateur.
- **14, 17 — prédicats et Copier** : révisées dans SKILL-211 ; ce ticket les
  réutilise.

## Escalades (D10)

### E1 (déclaration première passe) — « aucun geste dans la carte » contredit P6 et laisse sans domicile les gestes d'une voie faite
→ Traitée sur place (2026-10-31).

- **La contradiction.** `specs/skill-212.md`, § Portée, point 3 (l. 116) : « Un
  geste humain ne s'y affiche pas : son domicile est posé par SKILL-211 (« À
  toi » ou le bas de page) ». `rules/page-plan-suivi.md`, P6 (l. 42) : « les
  étapes d'une voie faite et les gestes qui la nomment sont repliés dans sa
  carte ». Or SKILL-211 ne donne aucun domicile à un geste qui nomme une voie
  **faite**, ni à un geste qui nomme une voie humaine encore en attente
  (vague non débloquée) : « Maintenant » ne porte que `gestesVoieOuverte` et
  `gestesLibres`. Tenir la clause l. 116 ferait disparaître ces gestes de la
  page, contre P8 (« rien n'est caché ») ; tenir P6 contredit la clause.
- **Le choix de l'implémenteur, et pourquoi il est le plus conservatif.** Il a
  gardé dans la carte de voie **ces seuls gestes-là** — ceux qui n'ont aucun
  autre domicile —, repliés pour une voie faite ; aucun geste qui vit déjà dans
  « À toi » ou en bas de page n'y est répété. Rien n'est perdu (P8), rien n'est
  dupliqué (P2), et c'est la lecture de P6, règle de l'écran, qui l'emporte sur
  la clause de portée (commit `feat(SKILL-212)` de ce cycle).
- **Issues possibles, non tranchées.** (a) Entériner : la clause l. 116 est
  fausse pour les gestes sans autre domicile ; P6 fait foi. (b) Donner un
  domicile hors carte à ces gestes (une ligne « gestes sur du travail fait »
  en bas de page, par exemple), et retirer tout geste des cartes — un ticket
  de suite, qui toucherait P6.
- **Arbitrage (2026-10-31, utilisateur) : (a), entériné.** La clause l. 116 est
  fausse pour les gestes qui n'ont aucun autre domicile (geste qui nomme une
  voie faite, ou une voie humaine en attente) ; P6 fait foi. Le choix livré —
  ces seuls gestes dans la carte de leur voie, repliés pour une voie faite —
  est le contrat. Rien d'autre à faire.
- **Diagnostic de méthode : 3** — « énumérer les branches et les régimes du
  mécanisme touché » : la clause ne disait que des gestes à domicile posé par
  SKILL-211 (`gestesLibres`, `gestesVoieOuverte`), sans énumérer les autres
  régimes d'un geste (voie faite, voie humaine en attente).
