---
id: SKILL-213
title: /suivi render.mjs : données dérivables pour la page (racine, cause du pull, devenu lançable, dates)
type: ticket
status: shipped
priority: should
kind: feature
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-10-31
---

# SKILL-213

## Problème

La maquette de la page d'un plan (revue `/refonte-ecran page-plan-suivi`,
2026-10-30/31) a dû montrer en factice des informations que le bloc de données
écrit par `tools/suivi/render.mjs` ne porte pas, alors que le générateur peut les
dériver : le chemin du checkout main (pour les liens `vscode://` vers les specs),
la cause d'un pull en échec, ce qui est **devenu** lançable depuis le dernier
point (l'état précédent ne garde que les voies faites), la date de passage d'une
voie en `wip` et la date de fin d'une vague. Registre :
`docs/revues/page-plan-suivi-2026-10-30/decisions.md`, § Ce que les données ne
portent pas.

## Décision

Ajouter ces champs au bloc de données, chacun **facultatif** : la page n'affiche
rien quand le champ manque (P9, `rules/page-plan-suivi.md`). La source de chaque
date (historique git du checkout main, ou le backlog) est à constater à la
maturation : ne rien écrire qui ne se dérive pas.

## Portée

Constats de maturation (2026-10-31), qui fixent la source de chaque champ :

- **Pas de convention `specs/<id>.md`.** Le 🔎 du groupe 11 du registre est tranché
  par la négative : dans `cockpitLean- Risque`, 164 tickets sur 185 ont un `file`
  hors de cette forme (`COCKPIT-02 → specs/archive/cockpit/cockpit-02-vue-equipe.md`) ;
  dans `whereismycard` (1 411) et `.claude` (215), 0. Dans les trois, **chaque**
  ticket de `backlog.json` porte un champ `file` qui existe sur le disque. Moyen :
  `node -e "const b=require('<racine>/backlog.json');…"` comparant `t.file` à
  `'specs/'+t.id.toLowerCase()+'.md'` et testant `fs.existsSync`. Le lien vers une
  spec se compose donc depuis `file`, jamais depuis l'id.
- **La cause du pull n'est pas dérivable par le générateur** : le `pull` est joué
  par l'agent à l'Étape 0 de `commands/suivi.md` (`git -C "<chemin_main>" pull
  --ff-only`), `render.mjs` ne reçoit que le booléen `--pull-echoue`
  (`DRAPEAUX_PAGE`). Elle est **reçue**, comme les autres faits que l'outil ne voit
  pas (`commands/suivi.md`, § « Ce qui reste à l'agent, passé en drapeaux ») : le
  texte de l'erreur git, jamais un diagnostic rédigé.
- **Les dates viennent de l'historique git du checkout main, pas du backlog** :
  `backlog.json` ne porte aucune date de transition (seul `exec.matured`). Les
  hooks du cycle écrivent le statut dans le frontmatter de la spec, un commit par
  transition (`chore(backlog): start <ID>`, `chore(backlog): merge`, `… ship`,
  chacun touchant `specs/<fichier>`). Moyen : `git -C <main> log --format='%h %cI %s'
  -G'^status: wip' -- specs/skill-210.md` rend le commit `start` de SKILL-210. Le
  sujet des commits `merge`/`ship` ne cite aucun id : la date se lit donc par le
  **fichier** (`-G` sur la ligne `status:` du fichier `file`), jamais par le sujet.

Ajouts au bloc `donnees-suivi` construit par `preparerRendu`
(`tools/suivi/render.mjs`), chacun **facultatif** côté page : la clé est
toujours présente, à `null` quand la donnée ne se dérive pas — la page n'affiche
rien sur `null` (P9).

1. **`racine`** — le chemin absolu du checkout main (`path.resolve(opts.main)`),
   en barres obliques. Toujours renseigné.
2. **`fichier` par ticket** — chaque entrée de `voies[].tickets` (`{ id, statut,
   titre }`, `deriverEtat`) gagne `fichier` : le `file` du ticket dans
   `backlog.json`, relatif à `racine`, ou `null` (sans états, ticket absent du
   backlog, `file` non chaîne). `ticketsDe` lit le champ au même passage que
   `status` et `title` — pas de second parse. Les entrées de `horsVagues` gagnent
   le même champ, lu sur le ticket qu'elles citent.
3. **État du pull : `pull` et `pullCause`.** P5 interdit un succès déduit d'une
   absence ; or `pullEchoue` vaut `false` dès que le drapeau manque. Trois
   drapeaux dans `DRAPEAUX_PAGE` (donc aussi acceptés par `promouvoir`,
   `annuler` et `fermer`, qui partagent cette table ou en dérivent) :
   - `--pull-ok` (booléen, nouveau) : le `pull` de l'Étape 0 a réussi ;
   - `--pull-echoue` (existant) : il a échoué ;
   - `--pull-cause-fichier <chemin>` (valué, nouveau) : un fichier où l'agent a
     écrit le stderr du `pull` échoué. Un **fichier**, jamais un argument shell :
     l'erreur git porte apostrophes et guillemets — même choix que
     `--ligne-depuis` du verbe `verdict` (`render.mjs`, commentaire de `VERBES`).
   Donnée `pull` : `'ok'` (`--pull-ok`), `'echec'` (`--pull-echoue`), `null`
   (aucun des deux : « état du pull inconnu »). `pullEchoue` reste écrit tel
   qu'aujourd'hui (lu par `ligneEtat`). Donnée `pullCause` : dans le fichier, la
   **première** ligne qui commence par `fatal:` ou `error:`, sinon la dernière
   ligne non vide — la première ligne d'un `pull` en échec est souvent
   `From <remote>` ; `null` sans le drapeau, fichier vide ou illisible (illisible
   : une dérive « cause du pull illisible : <chemin> », pas un refus). Refus,
   en nommant les drapeaux : `--pull-ok` avec `--pull-echoue` ;
   `--pull-cause-fichier` sans `--pull-echoue`. `commands/suivi.md` est mis à
   jour : le paragraphe de l'Étape 0 (réussite → `--pull-ok` ; échec → écrire le
   stderr dans un fichier du scratchpad, puis `--pull-echoue
   --pull-cause-fichier <ce fichier>`) et le tableau « Ce qui reste à l'agent »
   (une ligne par drapeau, et « à passer à tout verbe de rendu qui suit
   l'Étape 0 »).
4. **`lancables`** et **`devenusLancables`** — `lancables` : ids des voies dont
   `commandeActive` est vrai — le prédicat même de « À lancer » (SKILL-211) : une
   voie humaine ou sans commande n'est **pas** lançable —, dans l'ordre du plan.
   La page reporte aussi **`lancablesBorne`**, l'ensemble de référence, lié à la
   borne : `borne` résolue à `null` (premier point, SHA mort, page précédente
   d'avant ce ticket) → `lancablesBorne: null` ; sinon, `HEAD` inchangé depuis
   le rendu précédent (la branche de `bornePour` qui réutilise la borne) →
   `lancablesBorne` de la page précédente ; sinon → `lancables` de la page
   précédente. `lireEtatPrecedent` lit les deux champs (absents → `null`).
   `devenusLancables` = `lancables` privés de `lancablesBorne`, dans l'ordre de
   `lancables` ; `null` quand `lancablesBorne` est `null` — jamais « tout est
   devenu lançable ». Le rendu d'`annuler` (`etatRestaure`) prend `lancables` et
   `lancablesBorne` dans la **page courante**, comme il y prend `sha` et `borne`
   : le littéral `etatPrec` reconstruit dans `preparerRendu` gagne ces deux
   clés.
5. **`enCoursDepuis` par voie** — chaque voie de `voies[]` gagne la clé
   `enCoursDepuis` (et aucune clé `depuis`, qui est la ligne différentielle de
   haut niveau) : pour une voie de marqueur `▶` qui a au moins un ticket `wip`,
   la date de passage en `wip` de ce ticket (règle de lecture ci-dessous) ; la
   plus ancienne si plusieurs tickets sont `wip`. `null` dans tous les autres
   cas : voie `▶` par une seule conversation, sans états, ticket sans `fichier`,
   aucune date retenue.
6. **`finieLe` par vague** — chaque vague de `vagues[]` d'`etat` `faite` gagne
   `finieLe` : le maximum, sur ses tickets, de leur date de **premier** passage à
   `merged` ou `shipped`. `null` pour une vague non faite, sans états, dont une
   voie porte des `etapes` (une voie déclarée faite par `--fait` n'a pas de date
   de déclaration), ou dont un ticket n'a pas de date retenue.
7. **`depuisDetail`** — la ligne différentielle en structure, pour que la page
   n'ait pas à reparser `depuis` : `{ borne, shaMort, transitions, ouverts }`,
   les valeurs mêmes que `preparerRendu` passe à `ligneDepuis` (`transitions` :
   `[{ id, avant, apres }]`). `depuis` reste écrit tel quel.

**Lecture d'une date de transition** (points 5 et 6). Constaté à la maturation :
un `git log -G` borné à un chemin retient aussi le commit qui **crée** le fichier
avec ce statut (migration en masse : `D:/whereismycard`, `specs/a11y-contrast-01.md`
→ `feat(INFRA-10) … 401 tickets migrés en frontmatter`) et le commit de
**déplacement** (cockpit : `specs/archive/cockpit/cockpit-02-vue-equipe.md` →
`feat(COCKPIT-49): table rase…`), et une ligne `status:` dans le **corps** d'une
spec. La date se lit donc :

- candidats : `git log --follow --diff-filter=M --format=<sha, %cI> --name-only
  -G'^status: ' -- <fichier>` dans le checkout main (le chemin de chaque commit
  sort de `--name-only`, `--follow` traverse les déplacements) ;
- un candidat est **retenu** si le statut du frontmatter de la spec, lu par
  `git show <sha>:<chemin à ce commit>` avec le parseur de frontmatter de
  `render.mjs`, vaut le statut cherché (`wip` ; `merged` ou `shipped`) et ne le
  vaut pas au premier parent ;
- `wip` : le candidat retenu le plus récent ; fin : le plus ancien ;
- aucun candidat retenu (transition antérieure à une migration, historique
  absent) → `null` : jamais une date fausse ; un appel git en échec → `null`
  pour ce ticket, jamais un refus du rendu.

**Coût, borné par report.** Mesuré par un challenger : ~0,2 s par `git log -G`
sur `D:/whereismycard` (6 370 commits), soit ~9 s pour un plan de 42 tickets à
chaque rendu. La page reporte donc ses dates, comme elle reporte `faites` :
`datesWip` (`{ <id>: <iso|null> }`, gardé tant que le ticket est `wip`) et
`datesFin` (`{ <id>: <iso|null> }`, gardé tant que le ticket est `merged` ou
`shipped`), lus par `lireEtatPrecedent`. Une entrée reportée n'est pas relue ;
un ticket qui quitte le statut perd son entrée (un retour en `wip` relit). Une
entrée n'est écrite qu'après une lecture git **réussie** (un `null` d'échec
n'est pas reporté, il sera relu). Chaque ticket ne coûte ainsi qu'une lecture
sur la vie du plan.

Ce qui ne change pas : `ligneEtat` (la ligne d'état garde son texte « état
local, pull en échec » ; la page compose désormais sa propre ligne de P5 à
partir de `pull`), `rapport` (contrat d'absorption de SKILL-144, `voies` y garde
ses clés actuelles — projection explicite), le registre et l'index,
`tools/suivi/page.html` (SKILL-211 et SKILL-212 lisent ces champs), le gabarit
du plan (aucune clé de plan ajoutée : tout est dérivé ou reçu).

## Hors-scope

- L'état d'un geste humain, la nature et la gravité d'une alerte : ce sont des
  données du **plan**, pas dérivables — SKILL-214.
- L'affichage dans la page : SKILL-211, SKILL-212.

## Tests

Dans `__tests__/suivi-render-coherence.test.js` (le fichier du sujet), en
nouveaux groupes numérotés au **prochain numéro libre constaté au codage** (le
dernier à la maturation est A50 — `grep -n "^describe('A" …`). Chaque cas porte sa
mutation-témoin en commentaire, jouée au codage.

Unitaires :

- **`deriverEtat` — `fichier`** : un ticket du backlog avec `file` → `fichier`
  égal ; ticket absent du backlog, `file` non chaîne, ou backlog `null` →
  `fichier: null` ; même règle pour `horsVagues`. Mutation : ne pas lire `file`
  → rouge.
- **`lireEtatPrecedent`** : page portant `lancables` et `lancablesBorne` → lus ;
  page d'ancien format (sans ces clés) → `null` pour les deux, le reste lu comme
  aujourd'hui (le cas « ancien format » existant d'A3 reste vert).
- **`lireEtatPrecedent`, dates** : `datesWip` et `datesFin` lus ; absents →
  `{}`.
- **`parseArgs`** : `page --pull-ok` et `page --pull-echoue --pull-cause-fichier
  x` acceptés ; `--pull-cause-fichier` sans valeur ou répété → erreur ; `fermer`,
  `annuler` et `promouvoir` acceptent les trois drapeaux. Mutation : retirer
  `--pull-ok` de `DRAPEAUX_PAGE` → rouge.
- **extraction de la cause** (fonction pure, exportée, nommée au codage) :
  `From github.com:x/y\nfatal: Not possible to fast-forward, aborting.` →
  la ligne `fatal:` ; `error: …` seule → elle ; ni l'une ni l'autre → la
  dernière ligne non vide ; texte vide → `null`. Mutation : prendre la première
  ligne non vide → rouge.

Sur dépôt temporaire (helpers d'A13 : `depot`, `commiter`, `poserPlan`, avec
`core.hooksPath .git/hooks` comme `depotPossibilites`). ⚠️ Le helper `page` d'A13
passe `--rapport`, et le rapport ne projette pas ces champs : chaque cas lit le
bloc de la page **écrite** par `lancer(['page', …])` puis `donneesPage(<chemin
de la page>)`. `backlogDe` gagne `file: specs/<id minuscule>.md` pour chaque
ticket, et un helper réécrit la ligne `status:` d'une spec dans un commit daté
(`GIT_COMMITTER_DATE`), comme les hooks du cycle :

- **`racine`** = le chemin du dépôt temporaire, en barres obliques.
- **pull** : `--pull-ok` → `pull: 'ok'`, `pullCause: null` ; `--pull-echoue
  --pull-cause-fichier <f>` → `'echec'` et la ligne `fatal:` du fichier ; aucun
  drapeau → `pull: null` ; `--pull-ok --pull-echoue` → code non nul, message
  qui nomme les deux ; `--pull-cause-fichier` sans `--pull-echoue` → code non
  nul ; fichier absent → `pullCause: null` et la dérive ; la ligne d'état garde
  sa forme (A10 vert sans retouche).
- **`devenusLancables`** : rendu 1 → `null`. Commit qui fait passer à `merged` le
  ticket qui bloquait V2 → rendu 2 : la voie de V2 devenue libre, et pas les
  voies déjà libres au rendu 1, dans l'ordre de `lancables`. Rendu 3 sans commit
  → identique au rendu 2 (mutation : référence toujours prise dans `lancables`
  de la page précédente → rendu 3 vide → rouge). Une voie humaine devenue libre
  n'y entre pas. Page précédente au SHA mort (data-sha réécrit en un SHA
  inconnu) → `null`. `annuler` après un `promouvoir` → `lancablesBorne` lu dans
  la page courante (mutation : ne pas reporter les deux clés dans `etatPrec` →
  rouge).
- **`enCoursDepuis`** : ticket passé `wip` dans un commit daté → la voie porte
  cette date ; deux tickets `wip` à deux dates → la plus ancienne ; voie `▶`
  par `--conv` seule → `null` ; voie `○` → `null` ; aucune clé `depuis` sur une
  voie.
- **`finieLe`** : deux tickets passés `merged` à deux dates, puis l'un `shipped`
  plus tard → la date du second passage à `merged` (mutation : prendre le
  dernier candidat → la date du `shipped` sort → rouge) ; vague à `etapes` →
  `null` ; vague non faite → `null`.
- **migration et déplacement** : spec **créée** avec `status: merged` (migration)
  → `null` (mutation : retirer `--diff-filter=M` → la date de création sort →
  rouge) ; spec passée `merged`, puis **déplacée** (`git mv`) dans un commit
  ultérieur → la date du passage, pas celle du déplacement (mutation : retirer
  `--follow` → rouge) ; spec dont le **corps** gagne une ligne `status: shipped`
  dans un bloc de code, sans changer le frontmatter → ce commit n'est pas
  retenu.
- **report des dates** : rendu 2 sans commit → aucune lecture git de date
  (compter les appels par un `run` espion passé à `main`, ou constater que la
  date reportée survit à une réécriture de l'historique dans le test) ; un
  ticket repassé `todo` perd son entrée.
- **git en échec** : un `run` qui fait échouer les `log --follow` → `null`, le
  rendu réussit, et aucune entrée n'est reportée.
- **`depuisDetail`** : après la transition de A13, `transitions` porte `{ id,
  avant, apres }` et `ouverts` les ids nés ; premier point → `borne: null`.

Groupes existants que le ticket **invalide**, à mettre à jour dans le même commit :
A27 (« titre de ticket lu dans le backlog », `toEqual` exact sur `{ id, statut,
titre }`) et A28 (`horsVagues` en `toEqual` exact) — la forme gagne `fichier`.
Restent verts sans retouche : A3 (ancien format), A10, A12 (`rapport` projette
ses clés), A13, A19, A34 (`page.html` non touché ici).

## Vérification

1. `npm install` dans le worktree (préalable explicite de ce dépôt, `CLAUDE.md`
   global, § Environnement de test), puis `npm test` — suite complète, code de
   sortie lu directement, sans pipe.
2. Rendu réel **sans toucher aucun plan vivant** : la page s'écrit à côté du plan
   et porte l'état reporté (`borne`, `faites`, `ecartes`, dates…), et le
   registre vit sous `--home`. Donc : copier un plan de
   `D:/whereismycard/.claude/suivi/` (un plan terminé à plusieurs vagues faites,
   choisi au codage — les plans bougent) dans un dossier du scratchpad, puis,
   depuis le worktree,
   `node tools/suivi/render.mjs page --plan "<scratchpad>/<plan>.json" --main "D:/whereismycard" --home "<scratchpad>/home" --pull-ok`
   (`--main` n'est lu qu'en git et en `backlog.json`). Lire le bloc
   `donnees-suivi` de la page écrite au scratchpad par un script écrit au
   scratchpad (même motif que `BLOC_DONNEES` de `render.mjs`, `JSON.parse`, pas
   d'`import`), et constater : `racine` = `D:/whereismycard` ; `pull` = `'ok'` ;
   pour une vague faite, `finieLe` coïncide avec la date du passage à `merged`
   du ticket le plus tardif, relue à la main par `git -C D:/whereismycard log
   --follow --format='%h %cI %s' -- <file>` ; un second rendu identique est
   sensiblement plus rapide (dates reportées).

## Challenge

Challenge du 2026-10-31, dosage 2 (lentilles archi et sceptique), lot SKILL-211,
SKILL-212, SKILL-213. Numérotation unique sur le lot ; les objections de ce
ticket :

- **2 — ordre du lot** (les deux) : SKILL-211 et SKILL-212 lisent les champs de
  ce ticket, et rien ne les voit rendus s'il est livré en dernier ; deux tickets
  sans dépendance écrivent le même fichier de test. **Révisée** : chaîne
  `blockedBy` 213 → 211 → 212 (`SKILL-211 blockedBy SKILL-213`). Tranchée par
  l'utilisateur (« ok »).
- **3 — « pull OK » déduit d'une absence** (les deux). **Révisée** : `--pull-ok`,
  donnée `pull` à trois valeurs. Préco acceptée par l'utilisateur.
- **4 — cause du pull en argument shell, et première ligne qui n'est pas la
  cause** (les deux). **Révisée** : `--pull-cause-fichier`, ligne `fatal:` /
  `error:`, sinon dernière ligne. Préco acceptée par l'utilisateur.
- **5 — dates fausses sur spec déplacée, migrée, ou corps qui cite `status:`**
  (les deux, constaté). **Révisée** : `--follow --diff-filter=M`, candidat validé
  par le frontmatter au commit et au parent, `null` sinon. Préco acceptée par
  l'utilisateur.
- **6 — coût non borné d'un `git log` par ticket** (les deux, mesuré).
  **Révisée** : `datesWip` / `datesFin` reportés par la page. Préco acceptée par
  l'utilisateur.
- **7 — deux sens de « lançable »** (les deux). **Révisée** : `lancables` =
  `commandeActive`. Préco acceptée par l'utilisateur.
- **8 — SHA mort non lié à la référence** (sceptique). **Révisée** :
  `lancablesBorne` nul dès que la borne l'est. Préco acceptée par l'utilisateur.
- **9 — `annuler` et `etatRestaure`** (les deux). **Révisée** : lecture dans la
  page courante, littéral `etatPrec` nommé, cas de test. Préco acceptée par
  l'utilisateur.
- **10 — intitulé `depuis` ambigu** (sceptique). **Révisée** : clé
  `enCoursDepuis` seule. Préco acceptée par l'utilisateur.
- **11 — prose reparsée par la page** (archi). **Révisée** : `depuisDetail`.
  Préco acceptée par l'utilisateur.
- **12 — tests : helper `page` en `--rapport`, cas manquants** (les deux).
  **Révisée**. Préco acceptée par l'utilisateur.
- **13 — vérification : `import` non rejouable, plan vivant réécrit** (les
  deux, rejoué). **Révisée** : copie au scratchpad, `--home` jetable, lecture
  sans `import`. Préco acceptée par l'utilisateur.

## Escalades (D10)

### E1 (déclaration première passe) — « A3 reste vert sans retouche » contredit les clés neuves de `lireEtatPrecedent`
→ Traitée sur place (2026-10-31).

- **La contradiction.** `specs/skill-213.md`, § Tests, l. 189-193 :
  `lireEtatPrecedent` rend, sur une page d'ancien format, `lancables` et
  `lancablesBorne` à `null`, et `datesWip` / `datesFin` à `{}` (et § Portée,
  l. 108 : « absents → `null` »). Même spec, § Tests, l. 255 : « Restent verts
  sans retouche : A3 (ancien format) ». Or les deux cas d'A3
  (`__tests__/suivi-render-coherence.test.js`, ancien et nouveau format)
  comparent l'objet rendu par `toEqual` exact : quatre clés de plus valant
  `null` / `{}` (et non `undefined`) le font rougir. Les deux clauses ne peuvent
  pas tenir ensemble.
- **Le choix de l'implémenteur, et pourquoi il est le plus conservatif.** Il a
  tenu la clause l. 189-193, seule à être testée explicitement, et ajouté les
  quatre clés aux deux `toEqual` d'A3, sans retirer ni affaiblir aucune
  assertion existante (commit `feat(SKILL-213)` de ce cycle). La clause
  l. 255 n'est que l'énumération de non-régression, et c'est elle qui a omis
  le cas qu'elle invalidait.
- **Issues possibles, non tranchées.** (a) Entériner : la clause l. 255 est
  fausse, A3 figure parmi les cas invalidés par le ticket (contrôle 4 de
  `rules/maturation.md` : une clause de non-régression nomme les cas que le
  ticket invalide). (b) Revenir à des clés absentes (`undefined`) sur une page
  d'ancien format, pour garder A3 intact — au prix d'un contrat
  « clé absente » au lieu de « clé à `null` » pour ces quatre champs, que les
  consommateurs (SKILL-211, SKILL-212) lisent sous la règle de P9.
- **Arbitrage (2026-10-31, utilisateur) : (a), entériné.** La clause l. 255 est
  fausse : A3 compte parmi les cas que ce ticket invalide, et sa retouche (les
  quatre clés ajoutées aux deux `toEqual`, sans autre changement) est le
  contrat livré. Rien d'autre à faire : le code et les tests livrés portent
  déjà ce choix.
- **Diagnostic de méthode : 4** — « relire ses propres clauses les unes contre
  les autres » : la clause de non-régression affirmait « sans retouche » sans
  vérifier que le geste prescrit (quatre clés neuves de `lireEtatPrecedent`)
  ne touchait pas A3.
