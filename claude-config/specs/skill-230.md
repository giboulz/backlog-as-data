---
id: SKILL-230
title: Écrivains de main côté skills sous verrou : création d'agent de /sdd-run-ticket, commits de maturation
type: ticket
status: shipped
priority: must
kind: feature
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-11-15
---

# SKILL-230

## Problème

Cas d'usage type : un plan `/suivi` découpe une vague en voies aux fichiers
disjoints, puis l'utilisateur lance un `/sdd-run-lot` par voie, chacun dans sa
conversation. Le 2026-11-14 au soir, avec cinq conversations sur whereismycard,
`main` est devenu ingérable.

Le verrou de SKILL-203 (`tools/flow/verrou.mjs`, `<git-common-dir>/flow-send.lock`)
sérialise les `/send` délégués, et seulement eux. Côté skills, deux écrivains de
`main` ne le prennent pas :

1. **La création d'agent par `/sdd-run-ticket`.** L'Étape 5.5 commite `hook start`
   sur `main`, puis l'agent est lancé en `isolation: "worktree"`. La vérification
   git de Claude Code refuse alors souvent l'isolation (« git metadata could not
   be resolved »), presque toujours quelques secondes après un commit sur `main`.
   Le `.git` est pourtant sain, et Defender est hors de cause (Dev Drive, Defender
   désactivé). Voir
   `memory/candidates/candidate-isolation-worktree-refusee-metadonnees-git.md`
   (n > 40). Le 2026-11-14 : trois refus sur SHOPPING-26, puis `unstart`, relance
   et succès ; 9 worktrees `agent-*` résiduels marqués `locked` (constat :
   `git -C D:/whereismycard worktree list --porcelain | grep ^locked`).
2. **Les commits de maturation** (`docs(<ID>): maturation`) et de re-maturation
   après escalade, posés par `/mature` sur `main` pendant que des runs tournent.

L'utilisateur n'a pas la main sur le moment où un agent démarre. La
sérialisation doit donc être automatique : aucune règle à appliquer par l'humain.

## Décision

Arbitrée en conversation le 2026-11-15 :

- ~~**La séquence « commit `start` puis création de l'agent » s'exécute sous le
  verrou.**~~ **Amendé au challenge de maturation (2026-11-15, item 1, tranché
  par l'utilisateur) : seuls les commits `start` et `unstart` passent sous le
  verrou**, le temps de l'appel shell qui les fait. La création de l'agent reste
  hors verrou. Le refus d'isolation suit le commit `start` de la session
  elle-même : le verrou ne l'empêcherait pas, et il ferait attendre toute la
  vague pendant les pauses et les rejeux. Le refus reste couvert par le rejeu
  borné existant. Une conversation qui trouve le verrou pris attend toute seule.
- **Les commits de maturation et de re-maturation prennent le même verrou.**
- **La maturation de toute la vague précède les runs** : c'est une consigne de
  méthode à porter dans `/suivi` ou `/sdd-run-lot`. Seule exception, la
  re-maturation qui répond à une escalade, faite en cours de vague, sous verrou.
- **Un seul protocole de verrou, une seule implémentation : `verrou.mjs`.**
  (Ajouté le 2026-11-15 : BLG-17, dépôt `backlog-cli`, est caduc et sa décision
  passe ici.) Le CLI de backlog ne commite jamais : il réécrit le frontmatter,
  `backlog.json` et `specs/backlog.md`, puis c'est l'appelant qui commite (constat :
  aucun `git commit` dans `lib/backlog/` de `backlog-cli` ; grep `chore(backlog)`
  dans ce dépôt). Le verrou se prend donc **chez l'appelant**, autour de la
  séquence entière « appel du CLI + `git commit` », et **chaque** écrivain de
  `main` est à inventorier à la maturation :
  - `start` et `unstart` : `commands/sdd-run-ticket.md` (Étape 5.5 et la sortie
    `unstart`) ;
  - `merge` : `tools/flow/backlog-hook.mjs` sous `send.mjs`, déjà sous verrou ;
  - `ship` : `tools/flow/deploy.mjs` et `commands/send.md`, couverture du verrou
    **à constater** ;
  - les commits de maturation et de re-maturation (ci-dessus).
  Le CLI de backlog ne prenant pas le verrou, aucune réentrance n'est à prévoir
  pour les hooks appelés par `send.mjs`.
- **Un point d'entrée en ligne de commande pour `verrou.mjs`**, que les skills
  (bash) peuvent appeler. Il n'existe pas aujourd'hui (constat : `verrou.mjs`
  n'expose que des exports, aucun `process.argv`). Sa forme est à trancher à la
  maturation, par exemple prendre/relâcher, ou exécuter une commande sous verrou.
- Le rejeu borné des refus transitoires (3 tentatives, pause de 60 s) reste en
  place comme filet de sécurité.
- Limite de voies et disjonction après escalade : SKILL-231.

### Durée de la re-vérification de `send.mjs` (ajouté le 2026-11-15, après mesure)

Constat : le `/send` de PUBLIC-OWNERSHIP-09 (whereismycard, 2026-11-15) a duré
~9 min 40, dont deux suites complètes à la suite (sortie de `send.mjs` :
`✓ test (253.4 s)` en re-vérification d'entrée, puis `✓ test (260.4 s)` après le
rebase). L'écart d'entrée ne venait que du commit d'escalade, qui ne touche que la
spec (`git show --stat 636d96117` dans `D:/whereismycard`).

Dans `tools/flow/send.mjs`, la re-vérification d'entrée (étape 7) tourne **avant**
`prendreVerrou`. Seule celle d'après le rebase (boucle de l'étape 8) tourne sous
le verrou. Elles coûtent donc des choses différentes : la première allonge le
`/send` vu par l'utilisateur, la seconde allonge l'attente de tous les autres
écrivains de `main`, donc de la vague entière.

- **Une seule re-vérification quand un rebase va suivre.** Si `main` n'est pas
  ancêtre de HEAD (`git merge-base --is-ancestor main HEAD` → 1), la
  re-vérification d'entrée est sautée : celle d'après le rebase la remplace. Gain
  mesuré : ~4 min 30 de `/send`, sans gain sur la durée de tenue du verrou.
  **Contrepartie tranchée au challenge de maturation (2026-11-15, item 2, par
  l'utilisateur)** : la vérification est sautée dès que `main` a avancé, quel que
  soit le diff. Un critère « seulement des `.md` » est faux : la suite de
  claude-config lit `commands/*.md` (plafonds, registre des points d'arrêt), et
  celle de whereismycard lit `specs/`. On accepte qu'un rouge introduit après la
  vérification de l'implémenteur ne soit découvert que sous verrou.
- **La re-vérification sous verrou a plus de workers vitest.** C'est le chemin
  critique de la vague, et un seul `/send` le tient à la fois. `send.mjs` passe
  `VITEST_MAX_WORKERS` aux scripts `--reverify` qu'il joue après le rebase ; vitest
  l'applique après la config (constat :
  `node_modules/vitest/dist/chunks/index.*.js`, `resolved.maxWorkers =
  Number.parseInt(process.env.VITEST_MAX_WORKERS)`, vitest 5.0.5). Sans effet sur
  un projet sans vitest. La valeur suit un **critère, pas un nombre figé** : la
  moitié des fils de la machine, l'autre moitié restant aux autres voies
  (SKILL-231 : 3 voies ; whereismycard plafonne une suite ordinaire à 4 workers,
  INFRA-106). Sur la machine de référence (16 fils), cela donne 8. **Amendé au
  challenge (item 3)** : la variable n'est posée que si elle **augmente** le
  parallélisme par rapport à ce plafond (Portée 6).
  Mesure (whereismycard `main`, 2026-11-15, un run chacun, 1 784 fichiers et
  33 761 tests verts) : **261 s à 4 workers, 176 s à 8** (×1,49, non linéaire :
  42 % du temps cumulé part en import et en environnement, à chaque fichier).
- Hors de ce ticket : accélérer la suite elle-même (fichiers lents, isolation),
  ce qui relève du dépôt hôte.

## Portée

Constats faits à la maturation (2026-11-15), à rejouer au codage :
- `grep -n "prendreVerrou" tools/flow/*.mjs` : seul `send.mjs` le prend ;
- `grep -n "runBacklogHook('ship'" tools/flow/deploy.mjs` : deux sites, l. 311
  et l. 799, aucun sous verrou, le premier suivi d'un `git pull --rebase origin
  main` (l. 314) ;
- `grep -n "chore(backlog)" commands/sdd-run-ticket.md` : les commits `start`
  (Étape 5.5) et `unstart` (Étape 6, bloc de rollback) ;
- `grep -n "process.argv" tools/flow/verrou.mjs` : vide, aucun point d'entrée ;
- `wc -c commands/sdd-run-ticket.md` : 118 621 octets pour `PLAFOND_SKILL =
  118632` (`__tests__/skill-size-ceiling-coherence.test.js`).

### 1. `verrou.mjs` : bail plafonné, attente bornable, libellé

- Le contenu du verrou admet deux champs facultatifs, `bail` (durée en ms,
  entier > 0) et `jeton` (chaîne). `jugerOrphelin` : quand `bail` est valide, le
  test de PID est **sauté**, et le verrou est orphelin quand son âge dépasse
  `min(bail, VERROU_PEREMPTION_MS)` (motif `'bail'`). La péremption reste donc un
  plafond absolu, même pour un bail écrit par erreur. Un `bail` invalide (non
  entier, ≤ 0) est traité comme absent. Sans `bail`, le jugement est inchangé
  (verrous de `send.mjs` et `deploy.mjs`).
- `prendreVerrou` accepte des paramètres facultatifs :
  - `bail` et `jeton`, écrits dans le contenu ;
  - `quoi` (défaut `'/send'`), le libellé de sa ligne d'attente (`[flow] <quoi>
    en attente du verrou — …`). Avec le défaut, le texte actuel ne change pas ;
  - `attenteMaxMs` (défaut `VERROU_ATTENTE_MAX_MS`), la borne d'attente.

### 2. Point d'entrée en ligne de commande : `tools/flow/verrou-cli.mjs`

Fichier neuf, qui importe `verrou.mjs` sans copier le protocole. Il exporte
`main(argv, deps)` (horloge, sommeil, `fs`, `pid`, `spawnSync` de git, sorties
injectables) et ne s'exécute en direct que sous la garde `estLanceDirectement`
de `tools/flow/proc.mjs`, comme `send.mjs` et `deploy.mjs` (jonction
`~/.claude`). Deux verbes :

- `prendre --repo <racine> --porteur <libellé> --bail <ms>`. Il résout
  `<git-common-dir>/flow-send.lock` comme `send.mjs` (`git rev-parse
  --git-common-dir`, résolu contre `--repo`), génère un jeton (`randomUUID` de
  `node:crypto`), puis prend le verrou avec `pid` = son PID, `branche` =
  `<porteur>`, `bail`, `jeton` et `quoi` = `<porteur>`. Il imprime
  `VERROU PRIS <jeton>` sur stdout et sort en 0. Si le verrou n'est pas obtenu au
  bout de `VERROU_ATTENTE_MAX_MS`, il sort en **12**, comme `send.mjs`, avec le
  détenteur décrit sur stderr.
- `relacher --repo <racine> --jeton <jeton>`. Il retire le verrou seulement si
  le `jeton` de son contenu JSON est égal. Il imprime `VERROU RELACHE`, ou
  `VERROU NON RELACHE (<motif>)` (absent, autre jeton, illisible). Il sort
  toujours en 0 : un relâcher ne fait jamais échouer le chemin qui l'appelle.
- Sortie **2**, sans rien prendre : verbe inconnu, drapeau inconnu, drapeau valué
  sans valeur, `--bail` non entier ou ≤ 0, positionnel superflu, ou `--repo`
  hors d'un dépôt git (avec le message de git).

### 3. `/sdd-run-ticket` : les commits `start` et `unstart` sous verrou

`commands/sdd-run-ticket.md`, Étape 5.5 et bloc de rollback de l'Étape 6 (les
deux modes, verrou du dépôt **cible** : `--repo "<racine_cible>"`). Même geste
aux deux sites :

1. `prendre --porteur "<TICKET-ID> start"` (ou `unstart`), avec
   `--bail 600000`. Le bail couvre l'intervalle entre la fin de `prendre` et la
   fin du bloc qui suit : un tour de l'orchestrateur et quelques secondes de git.
   Une session morte dans cet intervalle bloque les autres au plus 10 min. La
   commande peut attendre jusqu'à 30 min, au-delà du plafond d'un appel Bash au
   premier plan : elle se lance donc **en `run_in_background: true`**, et sa
   notification de fin relance l'étape (nature `reprise-auto`). On garde le
   jeton imprimé.
2. Le bloc existant (hook, `add`, `commit --only`), **suivi dans le même appel
   shell** de `relacher --jeton <jeton>`, inconditionnellement, quelle que soit
   l'issue du hook ou du commit.
3. Sortie 12 de `prendre` :
   - à l'Étape 5.5 : **anomalie**, STOP avant l'Étape 5.5, puisque rien n'a été
     posé ;
   - au rollback : le message de fin dit « rollback non fait — verrou non
     obtenu » et nomme le bloc à rejouer.

La création de l'agent, les pauses de 60 s et les rejeux restent hors verrou
(§ Décision, amendée). Les motifs (pourquoi un bail, pourquoi rien n'est tenu
pendant le lancement) vont dans `docs/sdd-run-ticket.md` ; le skill ne porte que
les gestes.

- **Plafond** : ce ticket autorise à **rehausser** `PLAFOND_SKILL` à la taille
  finale, re-mesurée par l'instrument du dépôt (`npx vitest run
  skill-size-ceiling`) après rédaction définitive, avec son commentaire daté,
  selon la convention du fichier.
- **Registre des points d'arrêt** : les nouvelles attentes (`prendre` en
  arrière-plan) et le nouveau STOP sont inscrits dans
  `tools/sdd/points-d-arret.json`, avec leur nature.
  `commands/sdd-run-ticket.md` et `commands/sdd-run-lot.md` sont dans son
  périmètre, et `__tests__/points-d-arret-coherence.test.js` rougit sinon.

### 4. `/sdd-run-lot` : le commit de maturation sous verrou, procédure jouable à la main

`commands/sdd-run-lot.md`, Étape 2 :

- Les `prendre` (`--porteur "<IDS_LOT> maturation"`, `--bail 600000`, en
  arrière-plan) se font **pendant la phase de contrôles**, un par dépôt commité
  directement sur `main`, **avant le premier commit**. Une sortie 12 sur
  n'importe lequel déclenche une **anomalie** sans aucun commit. Les verrous déjà
  pris sont relâchés, et l'invariant « jamais un dépôt commité et l'autre non »
  reste vrai. Ce cas entre dans le régime « maturation qui n'a pas atteint
  `main` », et le récap final cite les commandes à rejouer.
- Chaque `add` + `commit --only` du point 4 est suivi, dans le même appel shell,
  du `relacher` de son dépôt.
- Le `/send` du point 5 n'est pas touché : `send.mjs` prend déjà le verrou.
- Le texte présente la séquence `prendre` → `add` + `commit --only` → `relacher`
  comme **la procédure de commit d'une maturation sur `main`**, jouable aussi à
  la main hors de `/sdd-run-lot`. C'est le cas de la re-maturation d'escalade
  faite par un `/mature` seul, puisque `/mature` ne commite pas
  (`commands/mature.md`, « Ce skill ne commite pas »). SKILL-231 y renvoie.
- Nouvelles attentes inscrites au registre (point 3).

### 5. `deploy.mjs` : les `ship` sous verrou, attente courte

> ⚠️ **Supersédé par SKILL-280** — `deploy.mjs` tient désormais le verrou de `main` de bout en bout (pris avant la première vérification, ou avant le relevé de `X` en mode snapshot) : le ship s'y joue sans seconde prise, l'attente de 60 s et le libellé `'/deploy ship'` ont disparu, et un verrou non obtenu sort en 12 au lieu de sauter le ship.

`tools/flow/deploy.mjs`, à chaque site `runBacklogHook('ship', …)` :

- **Site 1** (l. 311 à la maturation) : le ship **et** le `git pull --rebase
  origin main` qui le suit forment une seule tenue de verrou. `prendreVerrou`
  est appelé avec `attenteMaxMs = 60_000` et `quoi = '/deploy'`, et le verrou
  est libéré en `finally`. Verrou non obtenu → le ship est sauté avec une ligne
  qui le dit et nomme la commande à rejouer, et le `pull --rebase` est joué
  comme aujourd'hui, sans verrou.
- **Site 2** (l. 799) : même prise, autour du seul ship. Verrou non obtenu →
  ship sauté, avec la même ligne.
- Aucun bail : le processus vit pendant toute la tenue. Le code de sortie de
  `deploy.mjs` ne change pas : le ship « ne bloque jamais » (`deploy.md`, Étape
  4.0), et l'attente courte tient ce contrat.
- `deploy.mjs` reçoit, comme `send.mjs`, les dépendances que `prendreVerrou`
  injecte (`now`, `sleep`, `pid`, `pidVivant`, `fs`, `say`).

### 6. `send.mjs` : une seule re-vérification quand un rebase va suivre, et plus de workers sous verrou

> ⚠️ **Supersédé par SKILL-278** — En mode `verifyCible` (SKILL-278), supersédée : la re-vérification d'entrée est toujours sautée, pas seulement quand `main` a avancé ; et la première re-vérification sous verrou est toujours jouée, même quand `HEAD === --verified-sha` et que le rebase n'a rien changé.

`tools/flow/send.mjs` :

- **Étape 7.** Si `git merge-base --is-ancestor main HEAD` sort en **1**, la
  re-vérification d'entrée est **sautée**. On imprime `[flow] re-vérification
  d'entrée sautée : main a avancé — la re-vérification d'après le rebase la
  remplace.` Elle tourne comme aujourd'hui quand le code vaut **0** (`main`
  ancêtre : le rebase ne change pas HEAD) ou un autre code (erreur : prudence).
- **Workers.** `tools/flow/steps.mjs` : `runSteps` (et le lanceur qu'il appelle)
  accepte une option `env`, transmise au processus `npm`. Sans elle,
  l'environnement hérité est inchangé. `send.mjs` calcule
  `n = floor(availableParallelism() / 2)`. Il passe `VITEST_MAX_WORKERS = n`
  **aux seules re-vérifications d'après le rebase**, et seulement si :
  - `n > WORKERS_PLAFOND_HOTE` : constante exportée valant 4, avec un commentaire
    qui la date et la constate (`D:/whereismycard/vitest.config.ts`, INFRA-106,
    seul hôte mesuré) ;
  - `VITEST_MAX_WORKERS` n'est pas déjà défini dans l'environnement (la valeur de
    l'utilisateur l'emporte).

  Il imprime alors `[flow] re-vérification sous verrou : VITEST_MAX_WORKERS=<n>`.
  La re-vérification d'entrée garde l'environnement hérité.

## Hors-scope

Les écrivains de `main` qui restent hors verrou, chacun pour un motif :

- **Le `/send` non délégué** (blocs bash `merge`/`ship` de `commands/send.md`) et
  **le bloc ship en bash de `commands/deploy.md`**. SKILL-203 n'a sérialisé que
  les envois délégués. Un projet exposé à la concurrence adopte la délégation
  (`flow.json`). Whereismycard l'a adoptée (`D:\whereismycard\.claude\flow.json`
  porte `"send": true`, cité au § Problème de BLG-17).
- **Le `pull` de `/sync`** dans le checkout principal (`commands/sync.md`), que
  `/mature` peut lancer de lui-même. C'est une avance rapide depuis `origin`, et
  pas un commit. Le verrouiller toucherait `/sync`, `/mature` et `/sync-all`.
- **Le commit de verdict de `/suivi`** (`render.mjs`), **le commit de dé-suivi**
  de `sdd-run-ticket.md` (fin de skill), **`/fastship`** et
  **`/deploywithchangelog`**. Ce sont des gestes ponctuels, rares pendant une
  vague, et non inventoriés par la § Décision.
- **Les écritures non commitées de `/mature` sur `main`.** Un agrégat ramassé par
  le `--only backlog.json` d'une session voisine est une limite préexistante.
- **Le refus d'isolation de Claude Code** : sa cause n'est pas traitée (§ Décision,
  amendée). Il reste couvert par le rejeu borné.
- **Limite acceptée : l'attente de 30 min.** L'ordre d'attente n'est pas garanti.
  Avec 3 voies et plusieurs preneurs, un `prendre` peut encore dépasser
  `VERROU_ATTENTE_MAX_MS` et arrêter une passe. Les Portées 3 et 6 raccourcissent
  la tenue du verrou (quelques secondes pour `start`/`unstart`, une seule suite
  par `/send`) ; aucun garde de plus.
- **La consigne « maturer toute la vague avant les runs »** : portée par
  SKILL-231.
- **Accélérer la suite d'un dépôt hôte** : relève du dépôt hôte.
- **Le CLI de backlog** (`backlog-cli`) : il ne commite pas (BLG-17 caduc).

## Tests

Les fichiers ci-dessous existent, sauf le neuf, nommé d'après son sujet.

- `__tests__/flow-verrou-coherence.test.js` :
  - avec bail : PID mort et âge < bail → non orphelin ; âge > bail → orphelin,
    motif `'bail'` ;
  - bail supérieur à `VERROU_PEREMPTION_MS` et âge entre les deux → orphelin ;
  - bail invalide (0, négatif, non entier) → jugement sans bail ;
  - sans `bail`, les cas V2 existants restent verts tels quels ;
  - `prendreVerrou` écrit `bail` et `jeton` ; respecte `attenteMaxMs` ; porte
    `quoi` dans sa ligne d'attente, avec un texte par défaut identique à
    l'actuel.
- `__tests__/flow-verrou-cli-coherence.test.js` (neuf). Par `main(argv, deps)`
  injecté, et sur un dépôt git temporaire pour la résolution :
  - `prendre` crée le verrou sous le `git-common-dir`, y compris depuis un
    worktree lié ; imprime `VERROU PRIS <jeton>` ; le contenu porte `bail`,
    `jeton` et `branche` = porteur ;
  - le verrou d'un `prendre` dont le PID est mort n'est **pas** volé avant
    l'expiration du bail ;
  - `relacher` avec le bon jeton retire le verrou ; avec un mauvais jeton, il le
    laisse ; sur un verrou absent, il sort en 0 ;
  - sorties 2 de la Portée 2, une par cas ; sortie 12 à l'attente épuisée (horloge
    et sommeil injectés) ;
  - **garde du texte des skills** : dans `commands/sdd-run-ticket.md`, le bloc
    bash de l'Étape 5.5 et le bloc de rollback de l'Étape 6 se terminent chacun
    par un appel `verrou-cli.mjs` … `relacher`, et chacun est précédé d'une
    consigne `prendre` en arrière-plan. Même contrôle pour le bloc de commit de
    l'Étape 2 de `commands/sdd-run-lot.md`.
- `__tests__/flow-send-coherence.test.js` / `flow-send-wiring-coherence.test.js` :
  - `merge-base` en 1 → aucune re-vérification d'entrée, une seule après le
    rebase, ligne `sautée` imprimée ;
  - `merge-base` en 0, puis `merge-base` en erreur → entrée jouée ;
  - `VITEST_MAX_WORKERS` transmis après le rebase quand `n > 4`, absent de la
    re-vérification d'entrée ; non posé quand `n ≤ 4` ; non écrasé quand
    l'environnement le définit déjà.
- `__tests__/flow-deploy-coherence.test.js` / `flow-deploy-wiring-coherence.test.js` :
  - chaque ship se joue verrou pris, et le verrou est libéré y compris quand le
    hook lève ;
  - au site 1, le `pull --rebase` se joue sous la même tenue ;
  - verrou non obtenu (attente injectée à 60 s épuisée) → ship sauté, ligne
    imprimée, `pull --rebase` joué, code de sortie inchangé.
- `__tests__/flow-steps-coherence.test.js` : `runSteps` transmet `env` au
  `spawnSync` injecté, et hérite sans lui.
- `__tests__/points-d-arret-coherence.test.js` et
  `__tests__/skill-size-ceiling-coherence.test.js` restent verts, avec les
  entrées et le plafond mis à jour (Portée 3).
- **Mutations-témoins**, rejouées et pas seulement décrites :
  1. retirer le saut du test de PID quand `bail` est présent → le cas « PID mort,
     bail non échu » rougit ;
  2. retirer le `min(…, VERROU_PEREMPTION_MS)` → le cas « bail supérieur à la
     péremption » rougit ;
  3. faire retirer le verrou par `relacher` sans comparer le jeton → le cas
     « mauvais jeton » rougit ;
  4. sauter l'entrée sans condition → le cas `merge-base` en 0 rougit ;
  5. passer `env` aussi à la re-vérification d'entrée → son cas rougit ;
  6. retirer le `relacher` du bloc de l'Étape 5.5 → la garde du texte rougit.

## Vérification

Dans le worktree du ticket (`npm install` d'abord, préalable explicite de ce
dépôt : `CLAUDE.md` global, § Environnement de test) :

```bash
npm test
```

Puis, sur un dépôt git jetable au chemin court (pas dans le scratchpad, chemins
longs sous Windows), rejouer à la main :

1. `node tools/flow/verrou-cli.mjs prendre --repo <tmp> --porteur essai --bail
   3600000`. Le processus sort, et le verrou reste.
2. Un second `prendre`, lancé avec un `timeout` court : il attend, et sa ligne
   d'attente nomme `essai`.
3. `relacher --jeton <jeton>` → `VERROU RELACHE`.
4. Le second `prendre`, relancé, obtient le verrou. Le bail d'une heure exclut
   qu'une expiration explique ce résultat.

## Challenge

Challenge de maturation du 2026-11-15, dosage cas 2 : deux challengers vierges,
lentilles archi et sceptique, fusionnés sous une numérotation unique. Les items
1 et 2 ont été **tranchés par l'utilisateur** ; les items 3 à 6 sont des **précos
non contestées** (« ok ») ; le reste est une **préco non contestée**.

1. **Le verrou autour du lancement de l'agent ne traite pas la cause du refus**
   (les deux challengers ; le candidat mémoire montre des refus qui suivent le
   `start` de la session elle-même, voie seule). **Révisée**, option (a) :
   seuls les commits `start` et `unstart` sont verrouillés, pendant leur appel
   shell ; le lancement est hors verrou (§ Décision amendée, Portée 3).
   Conséquence : les objections sur le bail non chiffré, les relâchers oubliés
   avant un STOP (effort invalide, Étape 5.7) et la compaction en pleine séquence
   disparaissent avec la séquence longue.
2. **Le critère « seulement des `.md` » est faux** (les deux). **Révisée**,
   option (a) : l'entrée est sautée dès que `main` a avancé (Portée 6).
3. **Workers : « moitié des fils » peut baisser le parallélisme** (sceptique).
   **Révisée** : posés seulement si `n > WORKERS_PLAFOND_HOTE` (Portée 6).
4. **Inventaire des écrivains de `main` incomplet** (les deux). **Révisée** :
   le `pull --rebase` adjacent au ship de `deploy.mjs` passe sous la même tenue
   (Portée 5) ; les autres sont nommés au Hors-scope avec leur motif.
5. **L'attente de 30 min peut encore être dépassée** (sceptique). **Défendue**
   comme limite acceptée, écrite au Hors-scope.
6. **La limite de voies est par plan** : objection de SKILL-231, arbitrée dans
   sa spec.
7. **Bail sans plafond** (les deux). **Révisée** : `min(bail,
   VERROU_PEREMPTION_MS)` (Portée 1).
8. **CLI non testable par injection, sans garde de jonction** (les deux).
   **Révisée** : `main(argv, deps)` et `estLanceDirectement` (Portée 2).
9. **`deploy.mjs` bloqué 30 min contre « le ship ne bloque jamais »** (les deux).
   **Révisée** : `attenteMaxMs = 60_000`, puis ship sauté (Portée 5).
10. **Prise entre deux commits de `/sdd-run-lot`** (sceptique). **Révisée** :
    toutes les prises avant le premier commit (Portée 4).
11. **Re-maturation d'escalade hors `/sdd-run-lot` non couverte** (les deux).
    **Révisée** : la procédure est écrite pour être jouée à la main (Portée 4).
12. **Aucun garde sur le texte des skills** (les deux). **Révisée** : garde
    dans `flow-verrou-cli-coherence.test.js` et mutation 6 (§ Tests).
13. **Pas de mutation sur le jeton** (sceptique). **Révisée** : mutation 3.
14. **Vérification manuelle non discriminante** (sceptique). **Révisée** : bail
    d'une heure (§ Vérification).
15. **Commande `grep -ln` non rejouable** (archi). **Révisée** : le fichier est
    nommé (`flow-steps-coherence.test.js`).
16. **Écritures concurrentes dans le `.git` commun par les implémenteurs**
    (sceptique). **Défendue** : elles relèvent de la cause du refus d'isolation,
    hors scope depuis l'item 1.
17. **Whereismycard délégué ou non ?** (archi). **Révisée** : constat cité au
    Hors-scope (`"send": true`).
18. **Chiffres croisés entre SKILL-230 et SKILL-231** (les deux). **Défendue** :
    les deux tickets se livrent dans le même lot, et le plafond des workers suit
    maintenant le plafond constaté de l'hôte (item 3), non le nombre de voies.
