---
id: SKILL-273
title: suivi : lancer une voie en conversation liée par « go <voie> »
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: high
  review: light
  matured: 2026-12-03
---

# SKILL-273

## Problème

Pour lancer une voie, l'utilisateur copie aujourd'hui depuis la page du plan la
commande `/sdd-run-lot <ids>` (bouton Copier du bloc « À lancer » de Maintenant,
`commands/suivi.md` § Gabarit), puis la colle dans une conversation qu'il ouvre à
la main. Cette conversation n'a aucun lien avec la conversation méta : il faut la
ranger soi-même, et la conversation méta ne sait pas quand la voie a fini.

L'app Claude Code (onglet Code) sait désormais créer une conversation **liée** à
la conversation courante (`mcp__ccd_session__start_session`). Elle apparaît
rattachée à la conversation mère, qui est prévenue (début du rapport) à chaque
fin de tour de la conversation liée, et qui peut la relancer. Constaté le
2026-12-02 sur le schéma de l'outil chargé par `ToolSearch` dans une session de
l'app.

## Décision

Arbitré par l'utilisateur le 2026-12-02 :

- **Geste** : dans la conversation méta, l'utilisateur tape `go <voie>` (par
  exemple `go v3-a`, la forme exacte est à fixer à la maturation, au plus court
  possible). La conversation méta lit la voie dans le plan et la lance en
  conversation liée. Plus de copier-coller.
- **Contexte par défaut : vierge** (`context: "fresh"`). Le brief est construit
  à partir de la voie du plan (ses tickets, dans l'ordre, et la commande
  `/sdd-run-lot` qu'elle porte aujourd'hui). La conversation méta n'est jamais
  dupliquée par défaut : elle devient longue et coûteuse.
- **C'est toujours l'utilisateur qui lance.** Aucun enchaînement automatique de
  la voie suivante sur une notification de fin. (L'app refuse de toute façon un
  démarrage sur un tour déclenché par une notification.)
- **Un rapport n'est pas une preuve.** Quand la conversation méta fait le point
  sur une voie, elle constate l'état (statut des tickets, commits sur main) avant
  de la marquer comme faite.

Précisé par l'utilisateur le 2026-12-03 :

- **But : la simplicité.** Les conversations d'implémentation sont regroupées
  par plan, rattachées à la conversation méta. C'est l'objet du ticket.
- **La conversation méta ne suit pas les voies.** L'utilisateur ne veut pas
  qu'elle soit prévenue. Contrainte constatée sur la description de
  `mcp__ccd_session__start_session` (paramètre `wake_when_done`, lu le
  2026-12-03), puis à l'usage (constat 1 ci-dessous) : l'app la réveille de toute
  façon quand une conversation liée finit un tour que la méta a lancé, au moins
  le premier arrêt de la voie, et aucun réglage ne l'empêche. Réponse du skill :
  réveillée par une conversation liée, la méta ne fait rien, ni action ni mise à
  jour du plan, et tient en une ligne. Le point sur une voie se fait quand
  l'utilisateur parle à la méta.
- **Renvoyer une discussion vers la conversation méta : c'est l'utilisateur qui
  décide.** Quand une maturation devient trop compliquée, la conversation liée
  ne remonte jamais d'elle-même. Deux modes, au choix de l'utilisateur :
  - la conversation liée s'arrête et le dit (« à trancher dans la conversation
    du plan », avec un lien vers elle) ; l'utilisateur poursuit lui-même dans la
    méta, qui a tout le contexte du plan ;
  - l'utilisateur dit à la conversation liée d'aller parler à la méta : elle lui
    écrit (`mcp__ccd_session_mgmt__send_message`, destinataire `"parent"`,
    constat 3). Ce message réveille la méta, et c'est voulu, puisque
    l'utilisateur l'a demandé.

  Pour le lien, la conversation liée connaît sa mère par `parentSessionId`
  (constat 4).
- **Dupliquer la conversation méta : sur demande seulement.** Pour un cas
  particulier qui a besoin du contexte du plan, une variante du geste lance la
  conversation liée en `context: "fork"`. Par défaut, le contexte reste vierge
  (coût).

Le besoin du 2026-12-02 de reprendre le contexte de la conversation de
**maturation** est remplacé par cette duplication de la méta : la question est
close.

**Constats du 2026-12-03**, par une conversation liée de test (contexte
vierge, sans worktree propre) lancée depuis une conversation mère, avec
l'utilisateur :

1. **Premier arrêt : la mère est réveillée.** La conversation liée a fini son
   premier tour (lancé par la mère) : la mère a été continuée par l'app, par un
   message de forme `<side-sessions-event>` précédé du début du rapport.
2. **Tour mené par l'utilisateur : pas de réveil.** L'utilisateur a écrit dans
   la conversation liée : la mère n'a pas bougé, la note a attendu son tour
   suivant, ouvert par un message de l'utilisateur.
3. **`"parent"` fonctionne.** À la demande de l'utilisateur, la conversation
   liée a écrit à sa mère par `mcp__ccd_session_mgmt__send_message`,
   `session_id: "parent"` : `delivery: delivered`, et le message a réveillé la
   mère, sous la forme d'un bloc `<cross-session-message from="local_…">`.
4. **La conversation liée retrouve sa mère.** `get_session("self")` rend
   `parentSessionId` (égal à l'id de la mère, constaté sur la fiche de la mère)
   et `detached: false`. Le lien `[…](#<parentSessionId>)` est utilisable.
5. **L'archivage ne produit aucune note** chez la mère. Archiver une
   conversation liée sans worktree propre (fiche sans `worktreePath`) laisse
   intact le worktree de la mère qu'elle partageait.

Les formes de balise des constats 1 et 3 se rejouent en relançant le test : une
conversation liée de test, un premier arrêt, puis un message vers `"parent"`.

**Forme du geste, fixée à la maturation (2026-12-03)** : un skill dédié,
**`/go <voie>`**, et sa variante **`/go <voie> copie`**. Un « go v3-a » en texte
libre ne marcherait que tant que `/suivi` reste dans le contexte de la
conversation méta. Un skill recharge ses consignes à chaque appel, compaction
comprise, et reste court à taper.

**Titre d'une conversation lancée** : `<VOIE> · <sujet du plan>`. L'id de voie
seul ne suffit pas : deux plans peuvent porter le même id. Constat du
2026-12-03 : `vitesse-du-cycle-sdd.json` et
`revue-du-workflow-sdd-prose-vers-le-code.json` portent chacun `V1-a`
(`node -e` qui liste `vagues[].voies[].id` de chaque `.claude/suivi/*.json` du
checkout principal).

## Portée

Quatre livrables, tous dans `claude-config`.

### P1 — `tools/suivi/render.mjs` : verbe `voie`, en lecture seule

```
node "$HOME/.claude/tools/suivi/render.mjs" voie --plan "<chemin_main>/.claude/suivi/<slug>.json" --voie "<id>" --main "<chemin_main>" [--conv …] [--conv-orpheline …] [--escalations-lues] [--escalade …] [--pull-ok | --pull-echoue [--pull-cause-fichier …]]
```

- **Drapeaux, liste fermée** : `--plan`, `--voie` (requis, valué), `--main`,
  `--conv`, `--conv-orpheline`, `--escalations-lues`, `--escalade`, `--pull-ok`,
  `--pull-echoue`, `--pull-cause-fichier` et `--home`. Tout autre drapeau sort
  en code 1, et en particulier ceux de `page` qui **changent** l'état que la
  page enregistre : `--fait`, `--pas-fait`, `--disjoint`, `--recouvre`,
  `--signaler`, `--ecarter`, `--geste-fait`, `--geste-pas-fait` et `--rapport`.
  Un verbe en lecture seule ne doit pas calculer sur un état que rien
  n'enregistre. Un drapeau valué sans valeur, ou un `--voie` absent, sortent en
  1, comme pour les autres verbes.
- **`--plan`** : mêmes refus que `page` (`.json` exigé, `refuserPrev`). Le
  verbe refuse aussi un `.draft.json` : on ne lance pas une voie d'un brouillon.
- **État calculé** : le **même** que celui que `page` rendrait sur ces drapeaux.
  C'est le chemin de `preparerRendu`, page précédente comprise : `faites`,
  `aRevoir`, `recouvrements` et `escaladees`, lus par `lireEtatPrecedent` dans
  `<slug>.html`. Le verbe **ne recode aucun prédicat** de la boucle qui pose
  `v.commande`, `v.commandeActive` et `v.raison` (repère :
  `grep -n "commandeActive" tools/suivi/render.mjs`). Appeler `deriverEtat`
  seul est interdit : il perdrait l'état reporté par la page.
- **Id de voie** : comparé **sans tenir compte de la casse** (`v3-a` trouve
  `V3-a`). La sortie rend l'id **canonique**, tel que le plan l'écrit.
- **Sortie (code 0)**, une ligne JSON sur stdout :
  `{ "plan": <slug>, "sujet": <sujet du plan>, "voie": <id canonique>,
  "titre": <titre de la voie, null si absent ou vide>, "vague": <id de vague>,
  "marqueur": <marqueur>, "humain": <booléen>,
  "tickets": [{ "id", "statut" }], "fichiers": [...],
  "commande": <chaîne ou null>, "lancable": <booléen>, "raison": <chaîne ou null> }`.
  Ici, `lancable` est la valeur de `commandeActive`, et `raison` celle de
  `v.raison`. Une voie trouvée sort toujours en 0, même si elle n'est pas
  lançable : c'est `lancable` qui le dit.
- **Codes** : 0 voie trouvée ; **2 voie introuvable**, avec un message qui
  liste les ids de voie du plan ; 1 tout autre refus (arguments, plan, `--main`
  hors git, `--conv` ou `--escalade` invalides…). Le 2 est distinct du 1 :
  `/go` (P2, étape 3) ne doit pas prendre un plan qui ne se rend pas pour un plan
  qui ne porte pas la voie. Le commentaire « Codes de sortie » de `main()`
  (`render.mjs`) est mis à jour.
- **Lecture seule** : le verbe n'écrit **aucun** fichier. Ni page, ni copie
  `.prev.json`, ni registre ni index sous `<home>/.claude/suivi`.

### P2 — `commands/go.md` : le skill `/go <voie> [copie]`

Joué **dans la conversation méta** d'un plan `/suivi`. Le fichier ouvre par un
paragraphe **« Substitutions »** qui déclare chacun de ses placeholders
(exigence F2/F3 de `__tests__/commands-shape-coherence.test.js`). Étapes :

1. **Arguments.** Un id de voie, puis éventuellement le mot littéral `copie`.
   Tout autre argument (un second id, un mot inconnu), ou aucun id, fait
   **stopper** avec la ligne d'usage. Aucune valeur n'est devinée, selon
   l'invariant « un argument inconnu fait échouer ».
2. **Outils de l'app.** Un seul `ToolSearch`, en
   `select:mcp__ccd_session__start_session,mcp__ccd_session_mgmt__list_sessions,mcp__ccd_session_mgmt__get_session`.
   S'ils manquent (terminal `claude`, hors de l'app de bureau) : **stopper**,
   dire que `/go` exige l'app de bureau, et renvoyer au bouton Copier de la page
   du plan. Rien d'autre n'est résolu.
3. **Le checkout principal et le plan.**
   - `<chemin_main>` se résout **comme à l'Étape 0 de `/suivi`** : première
     entrée de `git worktree list --porcelain`, branche vérifiée égale à `main`
     (sinon stopper), puis `git -C "<chemin_main>" pull --ff-only`. Un `pull`
     en échec n'arrête pas : son état passe en `--pull-ok` ou `--pull-echoue`
     au verbe, comme `/suivi` le fait pour `page`.
   - **Le plan est celui de cette conversation.** `get_session` sur `"self"`
     rend son titre. Un titre de la forme `◆ SUIVI — <sujet>` (posé par l'Étape
     6 de `/suivi`) désigne le plan de `<chemin_main>/.claude/suivi/*.json`
     (hors `*.draft.json` et `*.prev.json`) dont le `sujet` est égal à
     `<sujet>`.
   - Titre d'une autre forme, ou aucun plan de ce sujet : **demander** quel
     plan, en listant les plans candidats qui portent la voie. Le constat se
     fait par le verbe `voie` : code 0, la voie y est ; code 2, elle n'y est
     pas ; code 1, plan en échec, **nommé** dans la liste avec son message,
     jamais compté comme « ne porte pas ». Aucun candidat : **stopper**, en
     nommant les plans lus.
4. **Conversations déjà lancées.** `list_sessions` avec `{"linked": true}` et
   une `limit` d'au moins 200. Le titre `<VOIE> · <sujet du plan>` s'écrit à
   l'étape 6 et se lit ici, à l'identique.
   - Une conversation liée **non archivée** titrée `<VOIE> · <sujet>` pour
     cette voie et ce plan → **stopper** : la voie est déjà lancée. Donner le
     lien `[titre](#<sessionId>)`.
   - Toutes les conversations liées non archivées titrées
     `<voie du plan> · <sujet du plan>` passent en
     `--conv "<VOIE>=<titre>"` au verbe : il compte ainsi les voies actives,
     comme `/suivi`.
   - **Limite écrite dans `go.md`** : une voie lancée autrement (bouton Copier,
     autre conversation) n'est vue que lorsqu'un de ses tickets est `wip`.
     Mélanger les deux gestes sur une même voie peut la lancer deux fois.
5. **Escalades puis état de la voie.**
   - Dans `<chemin_main>`, lancer
     `node "$HOME/.claude/tools/backlog/backlog.mjs" escalations`. Chaque ligne
     se lit `ID · fichier:ligne · titre`, et l'id est ce qui précède le premier
     ` · `.
   - Appeler le verbe `voie` avec `--escalations-lues`, plus un `--escalade <id>`
     par ticket du plan présent dans cette sortie.
   - `lancable: false` → **stopper**, et rendre `marqueur` et `raison`.
     `raison` nulle → `/go` donne son propre motif : « voie humaine » si
     `humain`, sinon « aucun ticket à lancer », avec les statuts de `tickets`.
     Le plan fait foi, et `/go` ne force rien.
6. **Lancement.** `start_session` avec :
   - `initiation: "user_asked"` : l'utilisateur a tapé `/go`, c'est sa demande
     en mots ;
   - `title` : `<VOIE> · <sujet du plan>`, d'au plus 59 caractères. Le sujet est
     coupé si besoin, jamais l'id de voie. **Aucun `name`** n'est passé :
     l'outil en dérive un du titre, et un `name` imposé entrerait en collision
     entre deux plans ou lors d'une relance ;
   - sans `copie` : `context: "fresh"` et `use_worktree: true`. La conversation
     lancée a toujours son propre worktree, même quand la méta tourne dans le
     checkout principal ;
   - avec `copie` : `context: "fork"`, sans `use_worktree` (refusé par l'outil
     avec `"fork"`). Une copie depuis une méta **sans** worktree partagerait son
     dossier : `/go` lit le `worktreePath` de la méta (`get_session`, étape 3),
     et, s'il est absent, **refuse** `copie` en le disant ;
   - `prompt` : le brief ci-dessous, verbatim, trous remplis ;
   - `background` (contexte vierge seulement) : au moins 80 caractères. Il
     porte le sujet et le slug du plan, l'id et le titre de la voie, ses
     tickets avec leurs statuts, et ses `fichiers`.

   Le **brief**, gabarit figé dans `go.md` :
   - joue `<commande>` (la ligne `/sdd-run-lot …` rendue par le verbe) ;
   - si une maturation ou un arbitrage devient trop compliqué à trancher
     ici : arrête-toi, dis-le, et donne le lien vers la conversation du plan.
     Ce lien s'obtient par `get_session` sur `"self"`, champ `parentSessionId`,
     sous la forme `[conversation du plan](#<parentSessionId>)`. **N'écris jamais
     à la conversation du plan de ta propre initiative** ;
   - seulement si l'utilisateur te demande d'aller parler à la conversation du
     plan : envoie-lui un message autoportant (ce qui bloque, ce qui est déjà
     fait, la question) par `mcp__ccd_session_mgmt__send_message`, avec
     `session_id: "parent"` ;
   - en `copie` seulement, une ligne de plus : « Tu es la conversation
     d'implémentation de la voie. La clause « Réveils » de `/go` que tu as
     héritée vise la conversation du plan, pas toi. »

   Après l'appel, `/go` rend **une ligne** : le lien de la conversation lancée.
7. **Réveils de la conversation méta.** Cette clause s'applique aux tours qui
   suivent un `/go`, et à toute conversation liée de la méta.
   - Une note de fin de tour d'une conversation liée (`<side-sessions-event>`,
     constat 1) : la méta ne fait **rien**. Aucun outil, aucune relecture,
     aucune mise à jour du plan, et **une ligne** de réponse au plus.
   - Un **message** d'une conversation liée (`<cross-session-message>`,
     constat 3) a été demandé par l'utilisateur (règle du brief). La méta y
     répond en mots : elle reprend la question, donne sa préco si elle en a
     une, et attend l'utilisateur. Elle n'agit pas.

### P3 — `commands/suivi.md` : reconnaître une conversation lancée par `/go`

Dans le paragraphe **« Conversations ouvertes »** (repère :
`grep -n "Conversations ouvertes" commands/suivi.md`), le rattachement
heuristique gagne une règle **certaine**, placée avant l'heuristique : une
conversation dont le titre est exactement `<VOIE> · <sujet>`, où `<VOIE>` est
un id de voie de ce plan et `<sujet>` le sujet de ce plan (au plus 59
caractères, sujet éventuellement coupé, comme à l'étape 6 de P2), va en
`--conv "<VOIE>=<titre>"`. Une conversation `<VOIE> · <autre sujet>` n'appartient
pas à ce plan : elle n'est pas rattachée par cette règle.

Effet : après un `/go`, le `/suivi` suivant marque la voie `▶`. Elle quitte
« À lancer » et occupe sa place dans la limite des 3 voies actives, comme
`/go` la compte. La règle de **titre** est la même des deux côtés.
`commands/suivi.md` n'a pas de plafond de taille : seuls `commands/sdd-run-ticket.md`
et `CLAUDE.md` en ont un (`grep -nE "^const [A-Z_]*FILE[A-Z_]* =" __tests__/skill-size-ceiling-coherence.test.js`).

### P4 — `__tests__/suivi-voie-coherence.test.js` (fichier neuf, nommé d'après son sujet)

Voir § Tests.

## Hors-scope

- **La page du plan** (`tools/suivi/page.html`, bloc « À lancer », bouton
  Copier) est inchangée. Le bouton reste un repli valable, hors de l'app ou
  pour lancer une voie ailleurs. Annoncer `/go` sur la page est un ticket à
  part, s'il s'avère utile à l'usage.
- **Forcer une voie non lançable.** `/go` s'arrête sur la raison. Lancer quand
  même reste possible à la main, avec la commande copiée de la page.
- **Une voie lancée hors `/go` et pas encore `wip`** reste invisible pour `/go`
  (P2, étape 4). C'est une limite déclarée, écrite dans `go.md`.
- **Une compaction de la conversation méta** peut effacer la clause « Réveils »
  (P2, étape 7) si `/go` n'a pas été rejoué depuis. C'est une limite déclarée,
  comme pour `/sdd-run-lot` (§ Compaction).
- **Clore une conversation liée** : `/cloture`, inchangé. Une conversation
  lancée par `/go` a son propre worktree : c'est le cas nominal de `/cloture`
  (volet 2, archivage qui nettoie le worktree de la session).
- **Tickets voisins sur le même calcul** : SKILL-271 et SKILL-154, `maturing`
  à cette date, touchent aussi la dérivation d'état de `render.mjs`. Ce ne sont
  pas des engagements, d'où l'absence de `blockedBy`. Si l'un d'eux atterrit
  d'abord, P1 se rebase sur sa version, et les fixtures V5 à V7 se relisent
  contre ses raisons.

## Tests

Fichier neuf `__tests__/suivi-voie-coherence.test.js`, sur des plans fixtures
écrits dans un dossier temporaire. Le `--main` des fixtures est un **dépôt
git** (`git init` + un commit portant un `backlog.json` minimal) : le rendu
exige `rev-parse HEAD`. À défaut, il faut `deps.run` stubbé, sur le modèle des
helpers de `__tests__/suivi-render-coherence.test.js` (à constater au codage).
`--home` pointe vers un dossier temporaire.

Verbe `voie` (via `main()` exporté, codes et sortie capturés) :

- **V1 — voie lançable** : JSON complet. `lancable: true`, `commande` égale à
  `/sdd-run-lot` suivi des ids `todo`/`maturing` dans l'ordre, `tickets` avec
  leurs statuts, `raison: null`, `titre` non vide.
- **V2 — casse** : `--voie v1-a` trouve `V1-a`, et la sortie rend `"voie": "V1-a"`.
- **V3 — introuvable** : code **2**, message qui liste les ids de voie du plan.
- **V4 — voie humaine** : `commande: null`, `lancable: false`.
- **V5 — vague bloquée** : une voie d'une vague non débloquée sort avec
  `lancable: false` et une `raison` égale à celle du rapport (`page --rapport`)
  du même plan, sur les mêmes drapeaux.
- **V6 — limite des 3 voies actives** : trois voies en `--conv` (donc `▶`). Une
  quatrième voie libre sort avec `lancable: false`.
- **V7 — escalade** : `--escalations-lues --escalade <id d'un ticket de la
  voie>` fait sortir la voie avec `lancable: false`.
- **V8 — état reporté par la page précédente** : une page `<slug>.html` qui
  porte la voie en « disjonction à refaire » (`aRevoir`), et une autre où elle
  est en attente d'une concurrente (`recouvrements`). Dans chaque cas, la voie
  sort `lancable: false`, avec la même `raison` que le rapport. Fixture
  produite par un premier `page` sur ce plan, avec les drapeaux qui posent cet
  état.
- **V9 — lecture seule** : le contenu (noms et octets) du dossier du plan
  **et** de `<home>/.claude/suivi` est identique avant et après l'appel.
- **V10 — refus de `--plan`** : `.draft.json` et `.prev.json` sortent en 1.
- **V11 — arguments** : `--voie` absent → 1 ; `--voie` sans valeur → 1 ;
  chacun de `--fait`, `--pas-fait`, `--disjoint`, `--recouvre`, `--signaler`,
  `--ecarter`, `--geste-fait`, `--geste-pas-fait` et `--rapport` → 1.
- **V12 — voie sans ticket à lancer** : tickets `wip` + `merged` → `commande:
  null`, `lancable: false`, `raison: null`. Ce cas fonde le motif propre de
  `/go` (P2, étape 5).
- **V13 — titre vide** : une voie sans `titre` sort `"titre": null`.
- **V14 — autre refus** : un `--main` hors git sort en **1**, pas en 2.

Si P1 exporte une fonction dédiée (par exemple l'état d'une voie), elle reçoit
un test direct de plus. Sinon, `main()` suffit.

Cohérence `go.md` et `suivi.md` (lecture des fichiers) :

- **G1** : chaque drapeau que `go.md` passe au verbe `voie`, dans un bloc de
  commande **ou en prose** (tout `--[a-z-]+` à moins de deux lignes d'une
  mention du verbe `voie`), appartient à la liste fermée de P1. La liste est
  exportée par `render.mjs` ou lue par `parseArgs`.
- **G2** : `go.md` nomme `start_session`, `"parent"`, `parentSessionId`,
  `list_sessions` et `use_worktree: true`. Le **défaut** est gardé : le
  paragraphe qui décrit le cas sans `copie` nomme `"fresh"`, et `"fork"`
  n'apparaît que dans le paragraphe qui nomme `copie`.
- **G3** : la forme de titre `<VOIE> · <sujet` est écrite à l'identique à
  l'étape 4 et à l'étape 6 de `go.md`, et dans le paragraphe « Conversations
  ouvertes » de `suivi.md`. Les trois occurrences sont extraites et comparées.
- **G4** : `go.md` ne passe pas de `name` à `start_session`. Aucune ligne
  `name:` dans la description de l'appel.

Mutations-témoins (à rejouer au codage, chacune rougit son test, puis est
restaurée par un `Edit` inverse, **jamais** par `git checkout`) :
- faire rendre `true` à `lancable` sans condition rougit V4, V5, V6, V7, V8
  et V12 ;
- remplacer `preparerRendu` par `deriverEtat` seul rougit V8 ;
- retirer la comparaison insensible à la casse rougit V2 ;
- changer la forme du titre dans une seule des trois occurrences rougit G3 ;
- inverser le défaut (`"fork"` sans `copie`) rougit G2.

## Vérification

1. Dans le worktree de l'implémenteur (`claude-config`, hors arborescence) :
   `npm install`, préalable explicite (`CLAUDE.md` global, § Environnement de
   test), puis `npm test`. Toute la suite est verte, y compris
   `suivi-render-coherence`, `commands-shape-coherence` et
   `skill-size-ceiling-coherence`.
2. Constat CLI sur un vrai plan, en lecture seule. `.claude/suivi/` est
   gitignoré (`git check-ignore -v .claude/suivi/x.json` le constate), donc
   absent du worktree : le plan se lit dans le checkout principal. Depuis le
   worktree, avec son `render.mjs` :
   `node tools/suivi/render.mjs voie --plan "$HOME/.claude/.claude/suivi/vitesse-du-cycle-sdd.json" --voie v1-a --main "$HOME/.claude"`
   doit rendre une ligne JSON en code 0. Lecture seule : une empreinte du
   contenu des dossiers `$HOME/.claude/.claude/suivi` et `$HOME/.claude/suivi`,
   prise avant et après, doit être identique, par exemple
   `find "$HOME/.claude/.claude/suivi" "$HOME/.claude/suivi" -type f -exec sha1sum {} + | sort | sha1sum`.
   On ne compare ni les dates ni `git status`, aveugle sur un dossier ignoré.
   Si ce plan a été fermé entre-temps, prendre n'importe quel `*.json` de ce
   dossier, hors brouillons et copies.
3. **À vérifier au déploiement, par l'utilisateur, dans l'app** :
   - `/go <voie>` depuis la conversation méta d'un plan lance une conversation
     liée titrée `<VOIE> · <sujet>`, dans son propre worktree, y compris quand
     la méta tourne dans le checkout principal ;
   - un second `/go` sur la même voie s'arrête sur « déjà lancée » ;
   - `/go v1-a` ne confond pas les deux plans qui portent `V1-a` ;
   - `/go <voie> copie` lance une copie de la méta, ou refuse si la méta n'a
     pas de worktree ;
   - le `/suivi` suivant marque la voie `▶` (P3) ;
   - à la fin de son premier tour, la méta répond en une ligne au plus.

   Ce constat ne peut pas se faire en test unitaire : les outils de session
   n'existent que dans l'app.

## Challenge

Challenge du 2026-12-03, cas 2 (lentilles archi et sceptique), deux
challengers vierges. Numérotation unique après fusion des deux rapports.

**À trancher**

1. *La page du plan ne voyait pas les voies lancées par `/go`* (double
   lancement par Copier, places libres mal comptées). Options : inclure dans
   ce ticket, ticket séparé, ne rien faire. **Révisée** : inclus en P3.
   Tranchée par l'utilisateur (option a).

**À regarder** (préco non contestée)

2. *Le même id de voie dans deux plans* (`V1-a` constaté dans les deux plans
   actifs). **Révisée** : le plan se lit du titre de la méta (P2, étape 3), et
   le titre des conversations porte le sujet du plan (Décision, P2 étape 6).
3. *Méta ouverte sur le checkout principal* : les conversations lancées
   auraient partagé son dossier. **Révisée** : `use_worktree: true` en vierge,
   et `copie` refusée sans worktree (P2, étape 6).
4. *Voies lancées hors `/go`, pas encore `wip`*, invisibles. **Défendue comme
   limite** : écrite dans `go.md` et au Hors-scope.

**Le reste** (préco non contestée)

5. Le verbe pouvait calculer sur l'état sans la page précédente : **révisée**
   (P1, `preparerRendu` ; V8).
6. Les drapeaux de `page` qui changent l'état étaient acceptés : **révisée**
   (liste fermée ; V11).
7. `titre` rendu `''` au lieu de `null` : **révisée** (V13).
8. `raison` nulle sans explication pour une voie sans commande : **révisée**
   (motif propre de `/go` ; V12).
9. Code 1 ambigu entre voie introuvable et autre refus : **révisée** (code 2 ;
   V3, V14).
10. Outils absents : l'étape 2 renvoyait à une étape impossible. **Révisée**
    (renvoi au bouton Copier).
11. `<chemin_main>` différait de l'Étape 0 de `/suivi` : **révisée** (P2,
    étape 3).
12. `list_sessions` limité à 20 par défaut : **révisée** (`limit` ≥ 200).
13. Collision de `name` : **révisée** (aucun `name` ; G4).
14. Titre à 60 caractères contre « under 60 » : **révisée** (≤ 59).
15. Commande `escalations` non rejouable : **révisée** (chemin complet et règle
    de lecture).
16. Paragraphe « Substitutions » de `go.md` non prévu : **révisée** (P2).
17. La copie héritait de la clause « Réveils » : **révisée** (ligne du brief).
18. Balises de réveil sans moyen de constat : **révisée** (constats 1 et 3).
19. Fixture sans dépôt git : **révisée** (§ Tests).
20. V8 (lecture seule) aveugle au registre : **révisée** (V9).
21. G1 aveugle aux drapeaux en prose : **révisée**.
22. G2 sans garde du défaut : **révisée** (mutation-témoin).
23. Plan sur deux plans portant la même voie non gardé : **révisée** (G3 et
    Vérification 3).
24. Vérification 2 aveugle à `$HOME/.claude/suivi` et sensible aux dates :
    **révisée**.
25. « `commands/suivi.md` est sous plafond » : faux. **Révisée** (P3 constate
    l'absence de plafond).
26. `/cloture` sur un enfant avec worktree non constaté : **défendue**, c'est
    le cas nominal de `/cloture`.
27. Conflit avec SKILL-271 et SKILL-154 sur la dérivation d'état : **défendue**
    (`maturing`, pas d'engagement, donc pas de `blockedBy`). L'ordre de rebase
    est écrit au Hors-scope.
28. La clause « Réveils » ne distinguait pas l'origine des conversations liées :
    **défendue**, elle vaut pour toutes, c'est voulu.
