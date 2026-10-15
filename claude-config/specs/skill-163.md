---
id: SKILL-163
title: suivi : page refondue par vagues, commande de lot copiable, plan écrit sans « ok » et annulable
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: high
  review: light
  matured: 2026-09-29
---

# SKILL-163

## Problème

Retour d'usage de l'utilisateur sur `/suivi` (`commands/suivi.md`, rendu par
`tools/suivi/render.mjs` + gabarit fixe `tools/suivi/page.html`, SKILL-143), le
2026-09-29, sur le plan « reste de la page d'un deck » (`whereismycard`).

1. **Le « ok » ne sert à rien.** `init`, `--replan` et l'absorption (Étape 3ter)
   écrivent un brouillon, le rendent, puis attendent un « ok » avant `promouvoir`.
   L'utilisateur valide **en lisant la page HTML**, de toute façon : le « ok » est
   une interruption de plus, sans information de plus.
2. **Lancer une voie demande un nettoyage à la main.** Son geste réel : copier les
   ids d'une voie depuis la page, les coller dans `/sdd-run-lot`. La page rend
   `DECK-PAGE-22 wip ──→ DECK-PAGE-40 todo` : il faut effacer les statuts, et
   retirer à l'œil les tickets déjà livrés ou déjà en cours.
3. **Les vagues ne se voient pas.** La page trie les voies en `MAINTENANT` /
   `PUIS` / `FAIT` (§ Gabarit du rendu) : la vague n'est qu'un préfixe d'id. Sur un
   plan de 12 vagues et 24 voies, on ne voit ni où finit une vague, ni ce qu'elle
   attend, ni lesquelles sont parallèles.
4. **Les alertes sont un mur.** Onze alertes à plat en bas de page (constat :
   champ `alertes` de `D:/whereismycard/.claude/suivi/reste-de-la-page-d-un-deck.json`),
   dont plusieurs ne concernent qu'une voie (« V11-a : ordre 22 → 40 → 39 »),
   loin de la voie qu'elles gouvernent.

## Décision

Référence visuelle : [`maquettes/skill-163-suivi.html`](maquettes/skill-163-suivi.html),
**acceptée par l'utilisateur** le 2026-09-29. Elle est générée depuis le vrai plan
et les vrais statuts (32/42) par un bloc de données + un rendu JS — le même
principe que `page.html`. Ses données illustratives (bandeau de replan, horodatage)
sont des exemples ; sa structure et ses règles sont la cible.

**D1 — Plus de « ok » : le plan s'écrit, la page le montre, on annule.** Pour les
trois gestes qui écrivent le plan — `init`, `--replan`, absorption (Étape 3ter) —
l'agent promeut directement après le dépôt, sans attendre d'accord. Le filet :

- un **geste** d'écriture (`init`, `--replan` ou absorption) court de sa
  première promotion jusqu'au prochain rendu qui n'écrit pas le plan (un
  `/suivi` simple) ; les amendements demandés entre-temps en font partie. Avant
  la première promotion du geste, l'outil garde la version précédente du plan en
  `<slug>.prev.json`, avec l'état de page d'avant (en attente, voies faites,
  écartés) ; les promotions suivantes du même geste ne la touchent pas. Pour
  `init`, il n'y a pas de précédent ;
- la page porte un bandeau « plan modifié le <date> » qui liste **ce qui a bougé**
  (voies créées, déplacées, retirées ; tickets placés) — calculé par l'outil en
  diffant `<slug>.prev.json` et `<slug>.json`, pas rédigé par l'agent ;
- `/suivi --annuler` (nouveau mode du skill) défait **tout le geste** : restaure
  `<slug>.prev.json` et l'état de page d'avant (pour `init` : supprime le plan
  et sa page) et re-rend la page. Il est nommé dans le bandeau, recopiable.

L'annulation n'est possible **que tant que le bandeau est affiché** : le prochain
`/suivi` simple clôt le geste, efface le bandeau, et l'annulation n'est plus
offerte (arbitré le 2026-09-29, § Challenge n° 1 ; au-delà, c'est un
`--replan`). La règle stricte « Ne jamais écrire le plan sans accord
explicite » est remplacée par « le plan s'écrit, sa version précédente est gardée,
et l'annulation est nommée sur la page ». Le brouillon (`.draft.json`) et son
exclusivité peuvent disparaître ou rester comme mécanique interne — choix de
maturation, pourvu que le geste de l'utilisateur n'ait plus d'étape d'accord.

**D2 — Une commande prête à copier par voie.** L'outil dérive, pour chaque voie
non humaine, la commande `/sdd-run-lot <ID> <ID> …` :

- ids dans l'ordre de la voie ;
- **exclus** : `merged`, `shipped`, `wont`, `parked`, et **`wip`** (relancer un
  ticket en cours ailleurs serait un doublon) ;
- **inclus** : `todo` et `maturing` (`/sdd-run-lot` mature d'abord) ;
- aucun id restant → pas de commande ; voie humaine → pas de commande.

Rendu : bouton « Copier » (API presse-papier, repli sélection + `execCommand` en
`file://`) et texte `user-select: all`. La commande est **active** seulement si la
voie est libre ; si la voie est bloquée ou porte un `wip`, elle est affichée
**grisée, sans bouton**, avec la raison (« attend V11 », « DECK-PAGE-22 en cours —
la suite attend »). Une commande par voie, jamais par vague : `/sdd-run-lot` est
séquentiel, une voie parallèle = une session.

**D3 — Page organisée par vagues** (maquette) :

- en tête, section **« À lancer »** : une carte par voie libre avec sa commande
  active, puis les voies en cours avec leur suite grisée ;
- barre de progression **segmentée par vague**, segment ∝ nombre de tickets ;
- section **« Vagues »** : une carte par vague, dans l'ordre du plan, sur une frise
  verticale ; pastille d'état `faite · n/m` / `en cours · n/m` / `attend <ids non
  satisfaits de apres>` ; vague faite **repliée** en une ligne (un bouton déplie
  toutes les vagues faites) ; voies d'une vague ouverte à plusieurs voies rendues
  **côte à côte**, marquées ∥ ;
- par voie : id, titre, marqueur, **pastilles de tickets** colorées par statut avec
  le **titre du ticket en survol** (lu dans `backlog.json`), la commande (D2), ses
  conversations et notes, et ses `fichiers` repliés ;
- les sections `MAINTENANT` / `PUIS` / `FAIT` disparaissent ; « depuis le dernier
  point », en attente, hors vagues, geste humain, dérives, conversations
  orphelines et bandeaux (brouillon, état local, sans états, plan terminé) sont
  conservés.

**D4 — Alertes rattachées par donnée, jamais par devinette.** Une entrée
d'`alertes` devient `string | { texte, voies: [<id de voie>…] }`. Une alerte avec
`voies` est rendue sous la carte de la vague de chacune de ses voies ; une alerte
`string` reste dans la section globale « Alertes », numérotée. Les plans existants
(tout en `string`) restent valides sans migration. La maquette rattache par
recherche d'id dans le texte : c'est une commodité de maquette, **interdite** dans
l'outil (rendu déterministe).

## Portée

Dépôt `claude-config` (`$HOME/.claude`). Constats de départ rejouables :
`grep -n "^export function\|^function verbe" tools/suivi/render.mjs`,
`grep -n "section\(Voies\|Texte\)(" tools/suivi/page.html`,
`grep -rn "accord\|« ok »" commands/suivi.md __tests__/suivi-shape-coherence.test.js`.

### 1. `tools/suivi/render.mjs` — logique pure (exportée)

- **`deriverEtat`** (D2, D3) — chaque voie rendue gagne :
  - `commande` : `'/sdd-run-lot ' + ids` selon D2, ou `null` ; ids pris dans
    `voie.tickets` dans l'ordre, filtrés sur le statut lu : exclus `merged`,
    `shipped`, `wont`, `parked`, `wip`, **et un id absent du backlog** (statut
    `null` : `/sdd-run-lot` échouerait sur un id introuvable — il est déjà en
    dérive). `humain: true` → `null`. Plan **sans états** (`sansEtats`) → `null`
    pour toutes les voies : les statuts ne sont pas lisibles, la commande ne se
    filtre pas ;
  - `commandeActive` : `true` ssi `commande` n'est pas `null` **et** la voie est
    libre (marqueur `○`, vague débloquée — le prédicat qui compte `voiesLibres`).
    Une voie `▶` par conversation `--conv` sans ticket `wip` est donc inactive ;
    une voie humaine libre a `commande: null` et `commandeActive: false`.
    `voiesLibres` garde sa définition actuelle (il compte aussi les voies humaines
    libres) ;
  - `raison` (si `commande` non nulle et inactive), la première qui s'applique :
    `« <ids wip> en cours — la suite attend »` (au moins un `wip`),
    `« conversation « <libellé> » en cours »` (conversation sans `wip`),
    `« attend <ids de attend> »` (vague bloquée) ;
  - `tickets[i].titre` : le `title` du ticket lu dans `backlog.json`
    (`null` si absent ou sans états). `statutsDe` lit déjà le backlog : on étend
    la lecture, pas un second parse.
- chaque vague rendue gagne :
  - `attend` : ids de `apres` non satisfaits, dans l'ordre du plan ;
  - `etat`, première règle qui s'applique : `faite` (au moins une voie, toutes
    `✔`) · `bloquee` (`attend` non vide) · `ouverte`. Une vague sans voie n'est
    donc jamais `faite`. En plan sans états, aucun marqueur n'est `✔` : aucune
    vague n'est `faite` ;
  - `ticketsFaits` / `ticketsTotal` : tickets uniques **de cette vague** (un
    ticket présent dans deux vagues compte dans chacune — la barre segmentée
    n'additionne pas au score, qui reste `progression`) ; `null` tous deux en
    plan sans états, et la page ne rend alors pas la barre segmentée.
- `horsVagues` rendu enrichi : `[{ id, statut, titre }]` (statut/titre `null` si
  absents ou sans états), pour les pastilles de la maquette.
- `maintenant` / `puis` / `fait` **restent** dans les données et le `--rapport`
  (l'Étape 3ter et la ligne d'état en dépendent : `voiesLibres`) ; seule la page
  cesse de les rendre en sections.
- **`mouvements(planAvant, planApres)`** (D1, nouveau, exporté) — liste
  **ordonnée et déterministe** de lignes :
  1. vagues, dans l'ordre de `planApres` : créée ; `apres` changé (ancien →
     nouveau) ; titre changé ; puis vagues retirées (ordre de `planAvant`) ; puis,
     si l'ordre relatif des vagues conservées a changé, une ligne `ordre des
     vagues : <nouvel ordre>` ;
  2. voies, dans l'ordre de `planApres` : créée (`V11-h : créée (vague V11)`) ;
     déplacée de vague ; titre changé ; `humain`/`etapes` changés ; tickets
     ajoutés, retirés, puis `réordonnés` si la séquence des tickets **conservés**
     a changé d'ordre (ajout et réordre coexistent en deux lignes) ; `fichiers`
     changés (une ligne `fichiers : +n −m`) ; puis voies retirées (ordre de
     `planAvant`) ;
  3. `horsVagues` ajoutés / retirés ; `gestesHumains` et `alertes` : comptes
     ajoutés / retirés (pas recopiés).

  `planAvant` `null` (init) → une seule ligne `plan créé : n vagues, m voies`.
  Plans structurellement identiques → `[]`.
- **`lirePlan`** (D4) — une entrée d'`alertes` est une chaîne non vide **ou** un
  objet `{ texte: string non vide, voies: [ids de voie du plan, ≥ 1] }` ; autre
  forme, `voies` vide, ou id de `voies` qui n'est pas une voie du plan → `Error`
  qui nomme l'alerte (même régime que `apres`). `texte` rejoint `CLES_PLAN`.
- données de page : `alertes` normalisées en `{ texte, voies }` (`voies: []`
  pour une chaîne) ; `modification` (ci-dessous) ou `null` ; `etatAvant`
  (ci-dessous) ou absent.

### 2. `tools/suivi/render.mjs` — verbes

**Le geste (D1).** La page définitive porte `modification` tant qu'un geste
d'écriture est ouvert. `promouvoir` lit la page courante (`<slug>.html`) :

- **pas de `modification`** → c'est la **première promotion** d'un geste. Après
  `preparerRendu` (donc après toutes ses validations : un refus n'écrit aucune
  `.prev`) et avant le renommage : si `<slug>.json` existe, le copier en
  `<slug>.prev.json` (écriture atomique) ; sinon, supprimer une
  `<slug>.prev.json` orpheline s'il y en a une. Capturer dans
  `etatAvant = { enAttente, faites, ecartes }` l'état de la page courante (vide
  si pas de page). `modification = { date, mouvements, creation }` avec
  `creation` = « aucun `<slug>.json` n'existait », `mouvements` = diff contre le
  plan d'avant (`null` si création) ;
- **`modification` présente** → promotion suivante du même geste (amendement) :
  la `.prev` et `etatAvant` de la page sont **reportés** tels quels,
  `creation` aussi ; `mouvements` est recalculé contre la `.prev` (ou `null` si
  `creation`) : le bandeau montre le diff **cumulé** du geste.

`date` = la date locale de `genere` (AAAA-MM-JJ), le moment du rendu — **pas**
`replan`, qu'une absorption garde volontairement inchangé. Le stdout ajoute une
ligne `modifié : <mouvement>` par mouvement (ou `modifié : aucun changement de
structure` si la liste est vide), puis `annuler : /suivi --annuler`. Avec
`--rapport`, le JSON gagne `mouvements` (tableau, `null` hors promotion) et
`annulation` (la commande, `null` hors promotion) — rien n'est imprimé hors du
JSON. Refus d'empreinte : inchangé, aucune `.prev` écrite.

- **`annuler`** (nouveau verbe, drapeaux = ceux de `page`, requis `--plan
  <slug>.json` et `--main`) : exige que la page courante porte `modification`
  (sinon refus « rien à annuler — le geste est clos ») ; refus aussi si `--plan`
  est en `.draft.json` ou `.prev.json`, si le plan est absent, ou si un brouillon
  `<slug>.draft.json` est présent. Puis :
  - `creation` vrai → supprimer `<slug>.json`, `<slug>.html` et une éventuelle
    `.prev`, puis réécrire l'index (le registre élague une entrée dont le plan
    n'existe plus, `lireRegistre`) ;
  - sinon → renommer `<slug>.prev.json` sur `<slug>.json` (refus « copie
    précédente introuvable » si elle manque), et rendre la page **en reprenant
    `etatAvant`** comme état précédent (`enAttente`, `faites`, `ecartes`) : un
    ticket placé par le geste revient en attente, une voie faite élaguée revient
    faite. La page rendue n'a pas de `modification`.
- **`page`** : ne porte jamais `modification` ni `etatAvant` — rendre le plan
  simple clôt le geste (D1). Une `.prev` restée sur disque n'est plus
  consultée : la prochaine première promotion l'écrasera ou la purgera.
- `brouillon`, `page`, `extraire`, `annuler` refusent un `--plan` en
  `.prev.json` (sinon `page --plan x.prev.json` rendrait une page `x.prev.html`
  hors registre). Le commentaire de tête (liste des verbes, invariants) gagne
  `annuler` et `.prev.json`.

### 3. `tools/suivi/page.html` — gabarit fixe (D3)

Réécrit sur la maquette [`maquettes/skill-163-suivi.html`](maquettes/skill-163-suivi.html),
**commitée avec la maturation**. En-tête (kicker `◆ SUIVI`, sujet, méta, score
`n / m`), barre segmentée par vague (absente sans états), « depuis le dernier
point », bandeaux existants (brouillon, état local, sans états, plan terminé) +
bandeau `modification` (date, mouvements, `/suivi --annuler` recopiable),
section **À lancer** (voies `commandeActive` avec bouton Copier ; voies humaines
libres avec « ← TOI, geste humain » sans commande ; puis voies `▶` avec leur
commande grisée **sans bouton** et leur `raison`), section **Vagues** (frise,
une carte par vague dans l'ordre du plan, pastille `etat`, vagues faites
repliées + bouton qui les déplie, voies côte à côte ∥ si ≥ 2 voies dans une
vague non faite ; par voie : pastilles de tickets avec `title` = titre, commande
active ou grisée, conversations et « ← TOI, geste humain » en notes, `fichiers`
repliés), alertes rattachées **dans** la carte de leur vague — une seule fois par
vague même si elles citent plusieurs voies de cette vague, visibles quand la
carte est dépliée (vague faite repliée : cachées, arbitré § Challenge n° 3) —,
section **Alertes** (alertes sans `voies`, numérotées), puis **En attente**,
**Hors vagues** (pastilles `{id, statut, titre}`), **⚠ Geste humain**,
**Dérives**, pied de page (légende `○ ▶ ✔` + « Aucun fichier suivi par git n'a
été modifié. »).

Écarts **tranchés** entre maquette et spec : pas de 4ᵉ marqueur (le `◌` de la
légende de la maquette n'est pas repris : « bloqué » se lit sur la pastille de
vague, les marqueurs restent `○ ▶ ✔`) ; le rattachement d'alerte par recherche
d'id de la maquette est remplacé par `voies` (D4) ; la commande d'annulation est
`/suivi --annuler` (la maquette montre `--annuler-replan`) ; les données
illustratives de la maquette (horodatage, bandeau d'exemple) ne sont pas une
cible.

Contraintes inchangées : aucune ressource externe (`file://`), un seul bloc
`donnees-suivi`, compteur d'âge, titres de section composés par des fonctions
dont A19 bis extrait les libellés. Copier : `navigator.clipboard.writeText`,
repli sélection + `execCommand('copy')`. Une section vide n'est pas rendue.

### 4. `commands/suivi.md`

Lieux constatés par `grep -n "accord\|« ok »\|Maintenant\|MAINTENANT\|brouillon accepté" commands/suivi.md` :

- table des modes (l. 13-14) et invariant l. 24 : « après accord » / « par accord
  explicite » → écriture directe annulable ; la table gagne le mode
  `--annuler` (« Trois modes » devient quatre) ;
- « Ce que ce skill ne fait jamais » (l. 70-71) : la clause d'accord devient
  « écrire le plan sans garder sa version précédente ni nommer l'annulation » ;
- Étape 2 (intro l. 203, points 5-6), Étape 3bis, Étape 3ter (point 4,
  « Accord explicite », « Aucun accord n'est présumé » l. 463) : l'agent
  enchaîne `deposer` → `promouvoir` **sans attendre** ; un amendement demandé
  ensuite rejoue brouillon → extraire → édition ciblée → deposer → promouvoir
  (même geste, diff cumulé) ; « pas d'accord » → `/suivi --annuler`. Au
  `--replan` et à l'absorption, toute alerte qui ne concerne qu'une ou quelques
  voies s'écrit en objet `{ texte, voies }` (arbitré § Challenge n° 2) ;
- nouvelle section **Étape 3quater — `--annuler`** : Étape 0, Étape 1, puis
  `render.mjs annuler` avec les drapeaux de l'Étape 4 (conversations, voies
  faites — l'agent seul les voit), puis Étape 7 ; refus relayés tels quels ;
- Étape 1 : les `*.prev.json` ne comptent pas comme plans (comme les
  `*.draft.json`) ;
- Étape 4 (contrat de l'outil) : `commande`, `commandeActive`, `raison`, état et
  `attend` de vague ; le rendu par sections `MAINTENANT/PUIS/FAIT` retiré ;
- Étape 5 (points 2-3) : le plan naît d'une promotion directe (plus « d'un
  brouillon accepté ») ; artefacts : `<slug>.prev.json` s'ajoute ;
- Étape 7 : après une promotion, le fil reçoit aussi les lignes `modifié : …` et
  `annuler : …` que l'outil imprime (ou leurs champs, sous `--rapport`) ;
- § Régimes : « ticket nouveau rattachable » (placé par patch promu,
  annulable), « brouillon en attente » (ne naît plus que d'un geste
  interrompu), + lignes `annuler` refusé (geste clos, brouillon présent) ;
- § Règles strictes : « Ne jamais écrire le plan sans accord explicite » → « le
  plan s'écrit ; sa version précédente est gardée (`.prev.json`) et
  l'annulation reste offerte jusqu'à la clôture du geste » ;
- § Gabarit du plan : une alerte objet `{ texte, voies }` dans l'exemple, et une
  phrase sur son rendu ;
- § Gabarit du rendu : le bloc ASCII redessiné sur la nouvelle page (À LANCER,
  VAGUES, ALERTES…) et sa prose ;
- Étape 3ter, point 1 : le texte d'une alerte objet est son `texte` (la
  recherche « à maturer avant placement » porte dessus).

### 5. Bandeaux de supersession (convention, `commands/mature.md` § Étape 5)

Une ligne en tête de chaque section supersédée, nommant SKILL-163, sans
réécrire la section : `specs/skill-143.md` (la décision « ok » → `promouvoir`, et
le rendu `MAINTENANT/PUIS/FAIT`), `specs/skill-144.md` (le patch inséré après
accord), `specs/skill-118.md` (la règle d'accord). Sections exactes constatées
par `grep -n "accord\|MAINTENANT" specs/skill-118.md specs/skill-143.md specs/skill-144.md`.

### 6. Tests (voir § Tests)

`__tests__/suivi-render-coherence.test.js` et
`__tests__/suivi-shape-coherence.test.js` : cas nouveaux ; cas **invalidés**,
réécrits (pas supprimés sans remplaçant) :
- A19 bis « le sous-titre de MAINTENANT… » et « une rangée de voie finit sur son
  marqueur » (sections disparues) ;
- A2 (`CLES_PLAN`) et S5 (`CLES_ATTENDUES`, égalité stricte avec le gabarit du
  plan) : gagnent `texte` ;
- S17 et le groupe de l'Étape 3bis « « ok » = promouvoir, refus = abandonner » ;
- « ticket nouveau inséré seulement après accord » (shape, l. 308).

Restent verts sans retouche : la répartition `maintenant/puis/fait` et
`voiesLibres` de `deriverEtat` (données conservées), `parseArgs` des verbes
existants, `extraire`, `deposer`, empreintes, registre/index, `ligneEtat`,
`ligneDepuis`. `__tests__/desuivi-only-exception-coherence.test.js` : rejoué,
non visé.

## Hors-scope

- **Renuméroter les vagues** : l'ordre du plan (V13, V14, V10, V11, V5…) ne suit
  pas les numéros ; la frise le rend lisible tel quel. Renuméroter est un geste de
  `--replan`, pas de rendu.
- **Convertir les alertes des plans existants** : aucun plan n'est réécrit par
  ce ticket ; les alertes en chaîne restent dans la section globale jusqu'au
  prochain `--replan` ou absorption, qui les rattache (arbitré § Challenge n° 2).
- Annuler un geste déjà clos par un `/suivi` simple (arbitré § Challenge n° 1).
- Lancer `/sdd-run-lot` depuis la page (la page reste statique, `file://`).
- Commande par vague ou multi-voies.
- Thème clair : la page reste sombre, comme aujourd'hui.

## Tests

Dans les fichiers existants (sujet `suivi`), un `describe` par fonction :

**`deriverEtat` — commande (D2)** : voie `todo, todo` libre → commande des deux
ids, active ; voie `shipped, todo, maturing` → deux derniers ids ; voie
`wip, todo` → commande `todo` seul, inactive, raison « … en cours — la suite
attend » ; voie `wip, todo` dans une vague **bloquée** → raison « en cours »
(priorité) ; voie `todo` + `--conv` → inactive, raison conversation ; voie en
vague bloquée → inactive, raison « attend V2-a » ; voie `wont, parked` →
`commande: null`, `commandeActive: false` ; id absent du backlog → exclu ; voie
humaine libre → `commande: null`, `commandeActive: false`, et comptée dans
`voiesLibres` ; `sansEtats` → `null` partout ; titre de ticket lu, `null` si
absent.

**`deriverEtat` — vagues** : `etat` faite / ouverte / bloquee ; vague aux voies
toutes `✔` mais `apres` insatisfait → `faite` (priorité) ; vague sans voie → pas
`faite` ; `attend` ne liste que les `apres` non satisfaits (vague et voie) ;
`ticketsFaits/Total` par vague, ticket partagé compté dans chaque vague ; sans
états → `null` ; `horsVagues` enrichi.

**`mouvements`** : plans identiques → `[]` ; vague créée, retirée, `apres`
changé, titre changé, ordre des vagues changé ; voie créée, retirée, déplacée,
titre changé ; ticket ajouté, retiré, réordonné, et ajout + réordre ensemble (deux
lignes) ; `fichiers` changés ; horsVagues ; alertes et gestes comptés ;
`planAvant` nul → « plan créé » ; **ordre attendu** vérifié sur un cas qui
mélange création, modification et retrait (liste littérale attendue).

**`lirePlan` (D4)** : alerte chaîne ok ; objet valide ok, sans avertissement de
clé inconnue ; `voies` vide, id inconnu, `texte` vide, forme autre → refus
nommant l'alerte.

**Verbes (bout en bout, fs temporaire)** :
- `promouvoir` (première du geste) avec plan existant → `.prev.json` = ancien plan
  octet pour octet, page porte `modification` (date = date de `genere`,
  mouvements) et `etatAvant`, stdout porte `modifié :` et `annuler : /suivi --annuler` ;
- `promouvoir` sans plan (init) → pas de `.prev`, `creation: true`, une `.prev`
  orpheline préexistante est purgée ;
- seconde `promouvoir` du même geste (amendement) → `.prev` inchangée, `etatAvant`
  reporté, mouvements cumulés contre la `.prev` ;
- absorption (plan dont `replan` est ancien) → `modification.date` = date du rendu ;
- empreinte périmée, et refus de `preparerRendu` (`--signaler` inconnu) → pas de
  `.prev` écrite ni modifiée ;
- `promouvoir --rapport` → JSON avec `mouvements` et `annulation`, rien d'autre
  sur stdout ;
- `annuler` après replan → plan restauré octet pour octet, `.prev` consommée,
  page sans bandeau ; après une absorption qui a placé un ticket signalé → le
  ticket revient dans `enAttente` ; une voie faite élaguée revient faite ;
- `annuler` après init → plan, page supprimés, index réécrit sans l'entrée ;
- `annuler` après un `page` (geste clos) → refus, rien supprimé ni renommé ;
- `annuler` sous brouillon, `annuler --plan x.draft.json`, et
  `annuler`/`page`/`brouillon`/`extraire` sur `.prev.json` → refus ;
- `page` après `promouvoir` → bandeau absent ;
- `parseArgs(['annuler', …])` : requis, drapeau inconnu.

**Gabarit (`page.html`)** : A19 bis réécrit — les titres de section sont
**toujours extraits de `page.html`** (garde dans les deux sens) et doivent
figurer au bloc du § Gabarit du rendu, et inversement ; aucune URL externe
(A19) ; garde de nom : le gabarit lit `commande`, `commandeActive`, `raison`,
`modification`, `attend`, `etat`, `alertes`/`voies`, `ticketsFaits` ; le bouton
Copier n'est créé que dans la branche `commandeActive` (garde textuelle sur le
gabarit, mutation-témoin : créer le bouton hors de cette branche → rouge).

**Skill (`suivi-shape-coherence`)** : Étapes 2/3bis/3ter enchaînent
`promouvoir` sans attente et nomment `/suivi --annuler` ; l'Étape 3quater
existe et appelle `render.mjs" annuler --plan` ; **aucune** occurrence de
`/après accord|sans accord|accord explicite|Aucun accord/i` dans
`commands/suivi.md` ; § Règles strictes porte la nouvelle règle ; Étape 1
exclut `*.prev.json` ; l'Étape 7 nomme les lignes `modifié :`.

Chaque test neuf de garde porte sa mutation-témoin (convention du fichier :
commentaire `⚠️ Mutation : …`), rejouée.

## Vérification

Toutes les commandes se lancent dans le **worktree du ticket** (jamais le
checkout live `$HOME/.claude`) ; `<wt>` = sa racine, `<tmp>` = un dossier
temporaire hors de tout dépôt.

1. `node -e "console.log(require.resolve('vitest/package.json'))"` ; s'il échoue,
   `npm install` (CLAUDE.md global, § node_modules). Puis `npm test` : suite
   complète verte.
2. Rendu réel, sans écrire dans `whereismycard` — copier le plan **et sa page**
   (la page porte `faites`) :
   ```bash
   mkdir -p "<tmp>/.claude/suivi"
   cp "D:/whereismycard/.claude/suivi/reste-de-la-page-d-un-deck.json" "D:/whereismycard/.claude/suivi/reste-de-la-page-d-un-deck.html" "<tmp>/.claude/suivi/"
   node "<wt>/tools/suivi/render.mjs" page --plan "<tmp>/.claude/suivi/reste-de-la-page-d-un-deck.json" --main "D:/whereismycard" --home "<tmp>"
   ```
   Constater d'abord l'attendu du jour (statuts et vagues bougent) :
   `node -e "const b=require('D:/whereismycard/backlog.json');const p=require('<tmp>/.claude/suivi/reste-de-la-page-d-un-deck.json');for(const v of p.vagues)for(const x of v.voies)console.log(v.id,x.id,(x.tickets||[]).map(i=>i+':'+(b.tickets.find(t=>t.id===i)||{}).status).join(' '))"`.
   Puis ouvrir la page : chaque voie libre à commande est dans « À lancer » avec
   sa commande active ; une voie avec un `wip` y figure grisée avec sa raison ;
   les vagues faites sont repliées ; les vagues bloquées portent « attend ».
3. D4 de bout en bout : dans la copie `<tmp>`, remplacer une alerte chaîne qui
   commence par un id de voie par `{ "texte": …, "voies": ["<cet id>"] }`, rendre
   à nouveau (commande du point 2) : l'alerte apparaît dans la carte de la vague,
   plus dans la section Alertes.
4. Parcours du geste et de l'annulation sur la même copie (`<plan>` =
   `<tmp>/.claude/suivi/reste-de-la-page-d-un-deck.json`, `<d>` = `<plan>` avec
   `.draft.json`, `<copie>` = `<tmp>/copie.json`) :
   ```bash
   cp "<plan>" "<tmp>/original.json"
   node "<wt>/tools/suivi/render.mjs" brouillon --plan "<plan>" --replan-date 2026-09-30
   node "<wt>/tools/suivi/render.mjs" extraire --plan "<d>" --vers "<copie>"
   node -e "const f='<copie>';const p=JSON.parse(require('fs').readFileSync(f,'utf8'));p.horsVagues.push('DECK-PAGE-24');require('fs').writeFileSync(f,JSON.stringify(p,null,2))"
   node "<wt>/tools/suivi/render.mjs" deposer --depuis "<copie>" --plan "<d>" --empreinte "<empreinte imprimée par extraire>"
   node "<wt>/tools/suivi/render.mjs" promouvoir --plan "<d>" --main "D:/whereismycard" --home "<tmp>" --empreinte "<empreinte imprimée par deposer>"
   ```
   → stdout porte `modifié : …` et `annuler : /suivi --annuler`, la page porte le
   bandeau. Puis
   `node "<wt>/tools/suivi/render.mjs" annuler --plan "<plan>" --main "D:/whereismycard" --home "<tmp>"`
   → `cmp "<plan>" "<tmp>/original.json"` sans différence, page sans bandeau.
5. Bouton Copier : ouvrir la page du point 2 en `file://` dans un navigateur,
   cliquer une commande active → le presse-papier porte exactement la commande ;
   une commande grisée n'a pas de bouton.

## Challenge

Maturation du 2026-09-29, cas 2 (changement de schéma du plan) : deux
challengers vierges, lentilles archi et sceptique. Objections fusionnées et
numérotées par l'orchestrateur.

**À regarder** — tranchés par l'utilisateur (« ok » aux précos) :

1. **Fenêtre d'annulation** (les deux lentilles) — une `.prev` à une génération
   perdait l'état d'avant le geste dès le premier amendement, et une `.prev`
   restée sur disque restaurait en silence un plan périmé. → **Révisé** : D1 et
   § Portée 2 — l'annulation couvre tout le geste (amendements compris) et n'est
   offerte que tant que le bandeau est affiché ; mode `/suivi --annuler`.
   Tranché par l'utilisateur.
2. **Alertes des plans existants** (archi, Hors-scope) — D4 sans effet sur le
   plan réel avant un replan. → **Révisé** : Hors-scope explicite + prose du
   skill qui rattache les alertes au prochain `--replan`/absorption. Tranché par
   l'utilisateur.
3. **Alerte d'une vague faite** (les deux) — invisible quand la vague est
   repliée. → **Révisé** : § Portée 3, rendue dans la carte, visible dépliée.
   Tranché par l'utilisateur.

**Le reste** — précos non contestées :

4. Date du bandeau fausse pour une absorption (`replan` gardé) → révisé : date
   du rendu.
5. `annuler` perdait `enAttente` / `faites` / `ecartes` (les deux) → révisé :
   `etatAvant` capturé et restauré.
6. `.prev` écrite avant les validations de `preparerRendu` → révisé : après.
7. `.prev` orpheline ressuscitée à l'`init` d'un même slug → révisé : purgée à
   la première promotion d'un geste sans plan.
8. `commandeActive` vrai avec `commande: null` (voie humaine) → révisé :
   `commandeActive` exige une commande ; la voie humaine libre a sa place dans
   « À lancer » sans commande.
9. Préséance `faite`/`bloquee`, vague sans voie, sans états → révisé : règle
   ordonnée écrite.
10. `ticketsFaits` indéfini sans états, double compte → révisé : `null` sans
    états, compte par vague assumé (le score reste `progression`).
11. `mouvements` ignorait `apres`, ordre des vagues, titres, fichiers ; liste
    vide non spécifiée → révisé.
12. `promouvoir --rapport` perdait les mouvements → révisé : champs
    `mouvements` et `annulation`.
13. Lieux de `commands/suivi.md` non listés (l. 13-14, 24, 70-71, 203, 463,
    Étapes 4, 5, 7) et test d'absence trop étroit → révisé : liste complétée,
    motif élargi.
14. Bandeaux de supersession absents (SKILL-118, 143, 144) → révisé : § Portée 5.
15. Maquette non suivie par git → révisé : commitée avec la maturation.
16. Maquette contre spec (marqueur `◌`, `horsVagues` enrichis, commande
    d'annulation) → révisé : écarts tranchés au § Portée 3, `horsVagues` enrichi.
17. Alerte citant deux voies d'une même vague rendue deux fois → révisé : une
    fois par vague.
18. S5 et A2 rougiraient sur `texte` → révisé : listés comme invalidés.
19. A19 bis pourrait devenir unilatéral → révisé : titres toujours extraits de
    `page.html`.
20. Cas de tests manquants (priorités, humain, ordre des mouvements, second
    `promouvoir`, `annuler` sur brouillon, `--rapport`, annulation
    d'absorption) → révisé : § Tests.
21. Bouton Copier non gardé quand inactif → révisé : garde textuelle +
    mutation-témoin, vérification manuelle conservée.
22. Vérification : attendus déjà périmés (DECK-PAGE-28 `wip`, vague V15) →
    révisé : l'attendu se constate d'abord, aucune valeur figée.
23. Vérification : copier le seul `.json` perdait `faites` → révisé : plan et
    page copiés.
24. Vérification non rejouable (`node -e "…"` élidé, « éditer ») et D4 jamais
    exercé en réel → révisé : commandes écrites en entier, point 3 ajouté.
