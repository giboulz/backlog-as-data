---
id: SKILL-214
title: /suivi : format du plan, état des gestes humains, nature et gravité des alertes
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

# SKILL-214

## Problème

Le plan `/suivi` stocke ses gestes humains et ses alertes en texte libre. La page
ne peut donc pas dire si un geste est fait (sur un plan terminé, une « purge des
données de production » s'affiche sans état), ni distinguer une alerte qui demande
une action d'une règle permanente du plan, ni trier les alertes par gravité.
Revue `/refonte-ecran page-plan-suivi` (2026-10-30/31), registre
`docs/revues/page-plan-suivi-2026-10-30/decisions.md` : P7 (un geste porte un
état) et P10 (une alerte demande une action ; le reste se consulte) ne se tiennent
aujourd'hui qu'à moitié, par heuristique.

## Décision

Étendre le format du plan, avec des champs **facultatifs** pour qu'un plan
existant reste lisible : un état (`à faire` / `fait`) par geste humain ; une nature
(`alerte` / `règle`) et une gravité par alerte. `/suivi` (init, `--replan`,
absorption) les écrit ; `render.mjs` les transmet à la page. Après SKILL-213, qui
touche le même `render.mjs`.

**Amendée à la maturation (2026-10-31)** — deux constats changent la forme, pas
l'intention :

- **L'état d'un geste n'est pas une clé du plan.** Le gabarit du plan ne porte
  aucun statut (D1 de SKILL-118, `commands/suivi.md` § Gabarit du plan : « aucune
  n'est un statut ») et le test S5 de `__tests__/suivi-shape-coherence.test.js`
  refuse les clés `etat`, `fait`, `done`… (`CLES_DE_STATUT`). Le précédent existe
  déjà : une voie humaine est déclarée faite par le drapeau de rendu `--fait`,
  reporté de page en page (`faites`), jamais écrit dans le plan. L'état d'un
  geste suit ce modèle : le plan donne au geste un **`id`** (une clé de
  structure, pas un statut), et deux drapeaux de rendu `--geste-fait` /
  `--geste-pas-fait` le déclarent, reportés dans un état de page `gestesFaits`.
  Moyen : `grep -n "CLES_DE_STATUT" __tests__/suivi-shape-coherence.test.js`.
- **L'affichage entre dans ce ticket.** SKILL-211 et SKILL-212 sont `shipped`
  et lui ont renvoyé l'affichage de ces champs (`specs/skill-212.md`, § Portée
  point 5 et § Hors-scope ; commentaire « en attendant SKILL-214 » de
  `tools/suivi/page.html`, fonction de « Règles du plan »). Et la page lit
  aujourd'hui `D.gestesHumains` comme des chaînes (`modele`, `const gestes = …`) :
  transmettre des objets sans la toucher la casserait. Moyen :
  `grep -n "SKILL-214" specs/skill-21[12].md tools/suivi/page.html`.

## Portée

Règles de l'écran à **ouvrir** avant de toucher `tools/suivi/page.html` :
`rules/suivi.md` et `rules/page-plan-suivi.md` (path-scopées, elles ne
s'injectent pas hors d'une session lancée dans `~/.claude`).

### 1. Format du plan (`tools/suivi/render.mjs`, `lirePlan`)

- **`gestesHumains`** : absent, ou un tableau ; toute autre valeur → `Error`
  nommée (aujourd'hui non contrôlé : une chaîne casse le `.map` du rendu).
- **Geste humain** : une chaîne (comportement actuel, état non dit), ou un objet
  `{ id, texte }` — `id` chaîne non vide, **unique parmi les gestes** du plan ;
  `texte` chaîne non vide. Toute autre forme, un `id` en double ou un objet sans
  `id` → `Error` qui nomme le geste (rang, texte quand il y en a un), même régime
  que `validerAlertes`. Un `id` de geste peut coïncider avec un id de voie ou de
  vague : les drapeaux du point 2 sont distincts de `--fait`.
- **Alerte** : chaîne (inchangée), ou objet `{ texte, voies?, nature?, gravite? }`.
  - `voies` devient **facultatif** ; présent, il cite toujours au moins une voie
    du plan (règle actuelle de `validerAlertes`).
  - `nature` : `"alerte"` ou `"regle"`. Absente, elle se **déduit** comme
    aujourd'hui : `voies` non vide → `alerte`, sinon `regle`.
  - `gravite` : `"haute"` ou `"normale"` ; absente → aucune gravité dite. Une
    `gravite` sur une alerte de nature `regle` (explicite **ou** déduite) →
    `Error` qui nomme l'alerte et dit d'écrire `"nature": "alerte"` : une règle
    se consulte, elle n'a pas de gravité (P10).
  - Une valeur hors vocabulaire pour `nature` ou `gravite` → `Error` qui la nomme.
- `CLES_PLAN` gagne `nature` et `gravite` (`id` et `texte` y sont déjà).

### 2. État d'un geste — drapeaux de rendu, reportés par la page

- `DRAPEAUX_PAGE` gagne `--geste-fait <id>` et `--geste-pas-fait <id>`
  (répétables, valués) ; `promouvoir`, `annuler` et `fermer` les acceptent donc
  aussi (ils partagent cette table ou en dérivent). Un id qui n'est l'`id`
  d'aucun geste objet du plan → `Refus` qui le nomme (même régime que « voie
  inconnue du plan » de `--fait`) ; le même id dans les deux drapeaux → `Refus`.
- État de page **`gestesFaits`**, sur le modèle de `faites`, mais en **paires**
  `[{ id, texte }]` : un id seul serait hérité par un geste neuf qui reprendrait
  l'id d'un geste retiré (allocation du point 6). `lireEtatPrecedent` le lit
  (absent, mauvais type, entrée sans `id`/`texte` chaînes → écartée ; absent →
  `[]`). Au rendu, `gestesFaits` = (paires précédentes dont l'`id` désigne
  **encore** un geste objet du plan **de même `texte`**, moins
  `--geste-pas-fait`) ∪ (`--geste-fait`, chaque id pris avec le `texte` courant
  de son geste), ordre de première apparition. Limite assumée : corriger le
  texte d'un geste fait le rend non fait — à redéclarer. Le rendu d'`annuler`
  (`etatRestaure`) le prend dans l'état d'avant le geste d'écriture, comme
  `faites` : le littéral `etatPrec` de `preparerRendu` et **les trois** sites qui
  construisent un `etatAvant` gagnent la clé — les deux branches de
  `gestePromotion` (amendement d'un geste ouvert, depuis `donneesPage.etatAvant`
  ; première promotion, depuis `lireEtatPrecedent`) et la lecture d'`annuler`.
  Moyen : `grep -n "faites: " tools/suivi/render.mjs`.
- `faites`, `faitesGardees` et la ligne « voies faites gardées » restent
  **voies seulement** : aucun id de geste n'y entre.

### 3. Données de la page (`preparerRendu`)

- `gestesHumains` devient `[{ texte, id, fait }]` : `id` = l'id du geste objet,
  `null` pour une chaîne ; `fait` = `true` si la paire (`id`, `texte`) est dans
  `gestesFaits`, `false` pour un autre geste objet, `null` pour une chaîne (état
  non dit).
- `alertes` devient `[{ texte, voies, nature, gravite }]` : `nature` toujours
  résolue (explicite, sinon déduite — point 1), `gravite` = la valeur ou `null`.
- `gestesFaits` est écrit dans le bloc (report).
- `rapport` (contrat de SKILL-144) : **inchangé par ce ticket**, il ne projette
  ni gestes ni alertes. SKILL-215, livré après, y ajoute une clé
  (`sessionsAVerifier`) ; A12 n'est pas une comparaison exacte des clés
  (`toMatchObject` et assertions champ par champ), il reste vert dans les deux.

### 4. Mouvements d'un geste d'écriture (`mouvements`)

`gestesHumains` est aujourd'hui comparé par `.map(String)` : un geste objet y
vaudrait `[object Object]`. Une fonction `cleGeste` rend le **`texte`** du geste,
quelle que soit sa forme : donner un `id` à un geste en chaîne (point 6,
`--replan`) n'est pas un mouvement. `cleAlerte` intègre la `nature` **résolue**
(explicite, sinon déduite) et la `gravite` (absente → `null`) : écrire une
`nature` égale à la valeur déduite n'est pas un mouvement ; changer la gravité
ou la nature effective d'une alerte compte `+1 −1`, comme changer ses `voies`
aujourd'hui. Un geste déclaré fait n'est pas un mouvement (c'est un état, pas le
plan).

### 5. Page (`tools/suivi/page.html`)

- **Gestes** (`modele`) : `texte: g.texte`, `fait: g.fait` ; `M.gestes` ne garde
  que les gestes **non faits** (`fait !== true`), et une liste `M.gestesFaits`
  porte les autres. Tout ce qui se calcule sur `M.gestes` — `gestesLibres`,
  `gestesVoieOuverte`, `gestesIci` (carte d'une voie : sans ce filtre, un geste
  fait exclu de `gestesVoieOuverte` y basculerait en avertissement à faire),
  compteur ✋, les trois gestes en clair, bandeau « plan terminé », raison
  « attend un geste humain » de `raisonBloquee` — ignore donc un geste fait.
  **Un seul domicile pour un geste fait** (P2, P6) : une section du bas
  « Gestes faits », repliée (`<details>`), placée juste après la section des
  gestes à faire au-delà des trois de « À toi » (dont le feeder `gestesLibres
  .slice(3)` est inchangé), chaque geste marqué ✓ « fait » (la marque de
  SKILL-212), qu'il soit libre ou rattaché à une voie. Absente quand aucun geste
  n'est fait. `fait === false` et `fait === null` : rendus comme aujourd'hui —
  aucune marque d'état ajoutée pour `null` (P9).
- **Alertes** (`modele`) : `nature === 'regle'` → « Règles du plan », qu'elle ait
  ou non des `voies` (jamais dans une carte de vague ni dans l'index). `nature
  === 'alerte'` avec une voie → carte de sa vague, comme aujourd'hui. `nature ===
  'alerte'` **sans** voie → index des alertes seulement (active, sauf si son
  texte nomme un ticket clos : historique), comptée par ⚠ quand elle est active ;
  aucune carte de vague. Son libellé d'index n'est **pas** un lien (P10 : « mène
  à la voie, quand l'alerte en a une ») ; le lien du compteur ⚠ vise la première
  active **qui a une voie**, sinon `#maintenant` — jamais `#null`. Parmi les
  actives — d'une carte et de l'index — `gravite === 'haute'` d'abord, ordre du
  plan conservé à gravité égale, par une fonction nommée du script
  (`trierParGravite`, ou nom constaté au codage) ; une active `haute` porte le
  mot « prioritaire » devant son accroche. L'historique ignore la gravité.
- Les commentaires « en attendant SKILL-214 » sont retirés.

### 6. `commands/suivi.md`

> ⚠️ **Supersédé par SKILL-262** : deux clauses ci-dessous ne tiennent plus — l'alerte de l'Étape 3ter qui « reste une chaîne » n'est plus écrite (le cas 1 range en `aMaturer`, sans alerte), et l'ordre fixe du bas devient gestes → gestes faits → en attente → « À maturer avant placement » → hors vagues → règles. Voir specs/skill-262.md, D2 et D5.

- § Gabarit du plan : le bloc ```json montre un geste objet `{ "id": "G1",
  "texte": … }` et une alerte portant `nature` et `gravite` (A2 tient
  `CLES_PLAN` égal à ses clés) ; la prose dit les formes, la déduction de
  `nature`, l'interdit de `gravite` sur une règle, et que l'état d'un geste n'est
  pas dans le plan.
- Étape 2 (init, point 4), Étape 3bis (`--replan`), Étape 3ter (absorption,
  point 4) : tout geste humain s'écrit en objet `{ id, texte }` (`id` : `G` + le
  plus petit entier libre parmi les ids de gestes du plan, constaté à
  l'écriture) ; une alerte reçoit `nature` quand la déduction serait fausse (une
  alerte sans voie qui demande une action ; une règle qui concerne une voie), et
  `gravite: "haute"` quand elle bloque une voie ou un déploiement. Au
  `--replan`, les gestes en chaîne d'un plan existant reçoivent leur `id`.
  L'alerte « à maturer avant placement » de l'Étape 3ter reste une chaîne.
- Étape 4, tableau « Ce qui reste à l'agent » : une ligne pour `--geste-fait` et
  `--geste-pas-fait` (l'utilisateur déclare un geste fait ou plus fait, comme
  `--fait` pour une voie humaine).
- § Gabarit du rendu : la prose dit où vont un geste fait (section « Gestes
  faits » repliée), une alerte sans voie, une règle à voies, et l'ordre par
  gravité (A19 bis tient ce § et `page.html` ensemble) ; l'ordre fixe du bas
  devient gestes → gestes faits → en attente → hors vagues → règles.

### 7. `rules/page-plan-suivi.md`

- P1, *Interdit* : « un geste humain seulement en bas de page » devient « un
  geste humain **à faire** seulement en bas de page » — un geste fait n'a plus
  rien à dire à « que dois-je faire maintenant ? » (arbitrage du § Challenge,
  objection 1).
- P10 : « Les règles du plan (alertes sans voie) » devient « les règles du plan
  (nature `regle`, explicite ou déduite d'une alerte sans voie) » ; une alerte
  sans voie de nature `alerte` vit dans l'index ; les actives `haute` d'abord ;
  l'ordre des sections du bas gagne « gestes faits » après les gestes.
- P7 : un geste déclaré fait sort de « À toi » et vit, replié, dans « Gestes
  faits ».

⚠️ `rules/*.md` est **au plafond** : `PLAFOND_RULES` vaut 22885 octets
(`__tests__/skill-size-ceiling-coherence.test.js`), et c'est la taille mesurée à
la maturation (`npx vitest run skill-size-ceiling`). Ces amendements ajoutent des
octets : `PLAFOND_RULES` est rehaussé à la mesure re-jouée **après** rédaction
définitive, avec un commentaire daté qui nomme SKILL-214 — décision prise ici, à
la maturation, pas une escalade.

## Hors-scope

- La migration **en masse** des plans existants : un champ absent garde le
  comportement actuel (geste en chaîne : état non dit ; alerte sans `nature` :
  déduite). Seul le `--replan` d'un plan donne un `id` à ses gestes en chaîne
  (Portée 6), sans mouvement (Portée 4).
- Les gestes rattachés à une voie humaine dans ses `etapes` : ce ne sont pas des
  `gestesHumains`.
- L'index des plans (`tools/suivi/index.html`) et la maquette
  (`docs/maquettes/page-plan-suivi/`, figée).

## Tests

Dans `__tests__/suivi-render-coherence.test.js` (le fichier du sujet), en
nouveaux groupes numérotés au **prochain numéro libre constaté au codage** (le
dernier à la maturation est A73 — `grep -n "^describe('A" …`). Chaque cas porte
sa mutation-témoin en commentaire, jouée au codage.

- **`lirePlan`, gestes** : chaîne → acceptée ; `{ id, texte }` → accepté ; objet
  sans `id`, `id` vide, `texte` vide, `id` en double, nombre → `Error` qui nomme
  le geste ; `gestesHumains` chaîne ou objet → `Error`. Mutation : ne pas
  contrôler l'unicité des `id` → rouge.
- **`lirePlan`, alertes** : objet sans `voies` → accepté ; `voies: []` → refusé
  (règle actuelle) ; `nature` hors vocabulaire, `gravite` hors vocabulaire →
  `Error` ; `gravite` avec `nature: "regle"` → `Error` ; `gravite` sans `voies`
  ni `nature` (règle déduite) → `Error` qui nomme `"nature": "alerte"` ;
  `gravite` avec `nature: "alerte"` sans voies → accepté. Mutation : ne refuser
  la gravité que sur `nature` explicite → rouge.
- **`parseArgs`** : `page --geste-fait G1 --geste-pas-fait G2` accepté ;
  `--geste-fait` sans valeur → erreur ; `promouvoir`, `annuler`, `fermer`
  acceptent les deux. Mutation : retirer `--geste-fait` de `DRAPEAUX_PAGE` →
  rouge.
- **`lireEtatPrecedent`** : page portant `gestesFaits` → lu ; absent → `[]` ;
  entrée sans `texte` → écartée.
- **`mouvements`** : un geste objet ajouté → `gestes humains : +1 −0` (et non une
  clé `[object Object]` : deux gestes objets distincts ajoutés comptent +2) ;
  geste chaîne devenu `{ id, texte }` de même texte → aucun mouvement (mutation :
  clé `[id, texte]` → `+1 −1` → rouge) ; `nature` explicite égale à la déduite →
  aucun mouvement ; gravité changée sur une alerte → `alertes : +1 −1`.
  Mutation : garder `.map(String)` pour les gestes → rouge.
- **Sur dépôt temporaire** (helpers d'A13 ; lire le bloc de la page **écrite**
  par `donneesPage`, le helper `page` passant `--rapport`. ⚠️ Ce helper exige le
  code 0 : les cas de refus passent par `lancer([...])` et lisent son code) :
  - `--geste-fait G1` → `gestesHumains` porte `{ texte, id: 'G1', fait: true }`,
    un geste objet non déclaré `fait: false`, un geste chaîne `id: null, fait:
    null` ; `gestesFaits: [{ id: 'G1', texte }]`.
  - report : rendu 2 sans drapeau → `G1` toujours fait ; `--geste-pas-fait G1`
    → plus fait ; geste retiré du plan → sa paire sort de `gestesFaits` ;
    **id réattribué** (G1 retiré, geste neuf de texte différent reçoit `G1`) →
    le neuf est `fait: false` (mutation : reporter par id seul → rouge).
  - `--geste-fait G9` et `--geste-pas-fait G9` (inconnu) → code non nul, message
    qui nomme `G9` ; `--geste-fait G1 --geste-pas-fait G1` → code non nul.
  - `annuler` après un `promouvoir` → `gestesFaits` d'avant le geste ; et
    `promouvoir`, second `promouvoir` (amendement du geste ouvert), puis
    `annuler` → toujours celui d'avant (mutation : ne pas reporter la clé dans
    la branche « amendement » de `gestePromotion` → rouge).
  - `faites` ne contient aucun id de geste ; la ligne « voies faites gardées »
    ne cite pas `G1`.
  - `alertes` : `nature` déduite (`alerte` avec voies, `regle` sans) et
    explicite, `gravite` à `null` quand absente.
- **`page.html`** (analyse du script, comme A72/A73) : `modele` lit `g.texte` et
  `g.fait`, et `M.gestes` filtre `fait !== true` (mutation : retirer le filtre
  → rouge) ; `gestesIci` part de `M.gestes` ; la section « Gestes faits » est un
  `<details>` alimenté par `M.gestesFaits`, placé après `#gestes-bas` et avant
  « en attente » ; les règles se rangent par `a.nature === 'regle'` (mutation :
  ranger par `!v` → rouge) ; une alerte de nature `alerte` sans voie entre dans
  l'index et dans `actives`, son libellé sans lien, et aucun `'#' + … .voie` ne
  se compose sans voie (mutation : lien inconditionnel → rouge) ; le mot
  « prioritaire » est rendu ; aucune occurrence de « en attendant SKILL-214 ».
- **Tri par gravité, exécuté** : la fonction nommée est extraite du script
  (`fonctionDe`) et **exécutée** sur `[normale A, haute B, normale C, haute D]`
  → `[B, D, A, C]` (mutation : comparateur inversé, ou tri non stable → rouge).

Groupes existants que le ticket **invalide**, à mettre à jour dans le même
commit :

- **A3** (`lireEtatPrecedent`, `toEqual` exact sur l'objet rendu, ancien et
  nouveau format) : la forme gagne `gestesFaits: []` — même cas que l'escalade
  E1 de SKILL-213.
- **S5** (`__tests__/suivi-shape-coherence.test.js`, `CLES_ATTENDUES` déclaré en
  dur) : gagne `nature` et `gravite`, avec un commentaire SKILL-214 ; aucune n'est
  dans `CLES_DE_STATUT`.
- **A30** : son cas « `voies` absent » (`{ texte: 'x' }` refusé) s'inverse —
  `voies` devient facultatif ; le cas devient « accepté, nature déduite
  `regle` ».
- **A63** (`texte: g, voie: rattacher(g)`) et **A64** (`gestesLibres.slice(3)`
  et l'ordre des sections du bas) : la forme du geste et l'ordre du bas changent.
- Tout autre cas qui fige la forme chaîne d'un geste, `{ texte, voies }` d'une
  alerte, ou l'ordre du bas — à constater au codage par
  `grep -n -E "gestesHumains|alertes|texte: g|gestesLibres|gestes-bas|regles" __tests__/suivi-render-coherence.test.js`.
- **Plafond des règles** (`__tests__/skill-size-ceiling-coherence.test.js`) si
  `PLAFOND_RULES` est rehaussé (Portée 7).

Restent verts sans retouche : A2 (le gabarit et `CLES_PLAN` gagnent ensemble les
mêmes clés), A12 (`rapport` inchangé), A13, A19 bis une fois le § Gabarit du
rendu mis à jour avec `page.html`.

## Vérification

1. `npm install` dans le worktree (préalable explicite de ce dépôt, `CLAUDE.md`
   global, § Environnement de test), puis `npm test` — suite complète, code de
   sortie lu directement, sans pipe.
2. Rendu réel **sans toucher aucun plan vivant**, comme SKILL-213 : copier un
   plan de `D:/whereismycard/.claude/suivi/` (choisi au codage — les plans
   bougent) dans un dossier du scratchpad, y transformer à la main un geste en
   `{ "id": "G1", "texte": … }`, une alerte à voies en `"gravite": "haute"`, une
   alerte sans voie en `"nature": "alerte"` ; puis, depuis le worktree,
   `node tools/suivi/render.mjs page --plan "<scratchpad>/<plan>.json" --main "D:/whereismycard" --home "<scratchpad>/home" --pull-ok --geste-fait G1`.
   Ouvrir la page écrite au scratchpad dans un navigateur et constater : le
   geste G1 absent de « À toi », présent dans « Gestes faits » (replié) avec
   ✓ « fait » ; l'alerte haute en tête des actives de sa carte, avec
   « prioritaire » ; l'alerte sans voie dans l'index des alertes, libellé sans
   lien, pas dans « Règles du plan » ; le lien du compteur ⚠ ne vise pas
   `#null`. Un second rendu sans `--geste-fait` garde G1 fait.

## Challenge

Challenge du 2026-10-31, dosage 2 (lentilles archi et sceptique), lot SKILL-214,
SKILL-215. Numérotation unique sur le lot ; les objections de ce ticket :

- **1 — geste fait introuvable, ou rendu « à faire » dans la carte de sa voie ;
  P1 interdit un geste seulement en bas** (les deux). **Révisée** : option (b),
  section du bas « Gestes faits » repliée, `M.gestes` filtré, P1 amendé (« à
  faire »). **Tranchée par l'utilisateur** (« ok pour ta préco »).
- **2 — id réattribué qui hérite de l'état « fait »** (les deux). **Révisée** :
  report par paire (`id`, `texte`) ; limite assumée : corriger le texte d'un
  geste fait le rend non fait. Préco acceptée par l'utilisateur.
- **4 — faux mouvements à la conversion chaîne → objet, ou `nature` égale à la
  déduite** (les deux). **Révisée** : `cleGeste` = texte ; `cleAlerte` sur la
  `nature` résolue. Préco non contestée.
- **5 — liens `#null` d'une alerte sans voie** (les deux). **Révisée** : libellé
  sans lien, compteur vers la première active à voie. Préco non contestée.
- **6 — trois sites `etatAvant`, pas deux** (les deux). **Révisée**, avec le cas
  promouvoir / amender / annuler. Préco non contestée.
- **7 — cas de refus impossibles par le helper `page`** (les deux). **Révisée** :
  `lancer`, et `--geste-pas-fait` inconnu. Préco non contestée.
- **8 — A30, A63, A64 invalidés et non nommés** (sceptique). **Révisée**. Préco
  non contestée.
- **9 — `gestesHumains` non-tableau non validé** (sceptique). **Révisée**. Préco
  non contestée.
- **10 — tri stable non prouvable par regex** (sceptique). **Révisée** : fonction
  nommée exécutée. Préco non contestée.
- **16 — « `rapport` inchangé » périmé par SKILL-215** (archi). **Révisée** : la
  clause le dit ; A12 constaté non exact. Préco non contestée.
