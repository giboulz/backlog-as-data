---
id: SKILL-203
title: send.mjs : verrou sur main pour sérialiser les /send délégués
type: ticket
status: shipped
priority: should
kind: feature
exec:
  model: opus
  effort: high
  review: light
  matured: 2026-10-30
---

# SKILL-203

## Problème

La boucle rebase → re-vérification → fast-forward de `tools/flow/send.mjs`
(§ 8, `for (let n = 1; ; n++)`, `FF_TENTATIVES = 5`) jette un tour complet de
re-vérification chaque fois que `main` avance pendant ce tour : le
fast-forward échoue, `merge-base --is-ancestor main HEAD` rend 1, on re-rebase
et on re-vérifie. Plusieurs `/send` délégués lancés en parallèle se doublent
ainsi l'un l'autre, jusqu'à l'échec « ff refusé après 5 tentatives ».

Constaté sur whereismycard le 2026-10-30 vers 07:45 : un même `/send` a joué
trois tours (`test` 196,1 s, 146 s, 94 s, plus `lint:ratchet` ~45 s chacun) avant
de passer. Constatable dans les transcripts du projet
(`~/.claude/projects/*whereismycard*/**/*.jsonl`, lignes `✓ test (… s)` et
`main a avancé pendant /send — re-rebase`). Sur la même période, un tour de
vérification seul coûte ~90 s de `test`, et monte jusqu'à ~240 s quand d'autres
sessions testent en même temps : la contention CPU allonge encore le tour,
donc la fenêtre de collision.

## Décision

> ⚠️ **Supersédé par SKILL-280** — un détenteur lisible, sans bail, dont le PID est vivant n'est plus jamais orphelin, quel que soit son âge (la règle des 60 min ne vaut plus que pour un contenu illisible, sur son `mtime`), et l'attente n'est plus bornée à 30 min que derrière un contenu illisible : derrière un détenteur vivant, elle est sans limite.

Un verrou sérialise les `/send` délégués sur un même dépôt :

- **Prise** avant le rebase de la boucle § 8 : création atomique exclusive
  (`fs.openSync(…, 'wx')`) d'un fichier sous le répertoire git commun
  (`git rev-parse --git-common-dir`, partagé par tous les worktrees), contenant
  au moins PID et date.
- **Attente** sans signal : le processus qui attend retente la création toutes
  les quelques secondes. La suppression du fichier vaut libération ; la
  création exclusive garantit qu'un seul attendant gagne. Pas de `fs.watch`
  (peu fiable sous Windows). L'ordre d'arrivée n'est pas garanti — accepté.
  Un message dit qu'on attend, et qui tient le verrou.
- **Zone tenue** : rebase, cohérence, re-vérification, fast-forward, hooks
  `merge`/`ship` (ils commitent sur `main`) et push. Libération dans un
  `finally`, échec compris.
- **La boucle de 5 tentatives reste** en filet : les écritures de `main` hors
  `send.mjs` (sur whereismycard : `/deploy` à son lancement, et le ticket créé
  quand un déploiement attrape un problème) ne prennent pas le verrou.

Tranché à la maturation (2026-10-30) :

- **Fichier** : `<git-common-dir>/flow-send.lock`, où `<git-common-dir>` est la
  sortie de `git rev-parse --git-common-dir` lancée dans le worktree envoyé,
  résolue contre ce `cwd` (`path.resolve`) — git la rend **relative** (`.git`)
  depuis le checkout principal, constat déjà écrit dans
  `tools/sdd/preflight.mjs` (commentaire au-dessus de l'appel
  `rev-parse --git-common-dir`). Contenu : une ligne JSON
  `{ "pid": <n>, "branche": "<branche>", "ts": <epoch ms> }`.
- **Péremption** — un verrou est **orphelin** si l'une des deux tient :
  1. son `pid` est mort : `process.kill(pid, 0)` lève `ESRCH` (`EPERM` = vivant).
     la doc Node de `process.kill(pid[, signal])` (nodejs.org/api/process.html)
     donne le signal `0` comme test d'existence d'un processus, sans
     restriction de plateforme hors des groupes de processus — à rejouer au
     codage par V1 et par le constat manuel de la § Vérification sous Windows ;
  2. son âge dépasse **60 min** (`VERROU_PEREMPTION_MS`), mesuré sur `ts` — ou
     sur le `mtime` du fichier quand son contenu n'est pas un JSON lisible
     portant `pid` et `ts` (créateur tué entre l'`open` et l'écriture). Plafond
     choisi au-dessus du pire tour tenu : 5 tentatives × (~240 s de `test` +
     ~45 s de `lint:ratchet`) ≈ 24 min (chiffres du § Problème).
  Un orphelin est **re-lu** juste avant d'être retiré, et retiré (`unlinkSync`)
  seulement si son contenu est identique à celui jugé orphelin ; puis la prise
  est retentée aussitôt, sans attente.
- **Attente maximale** : **30 min** (`VERROU_ATTENTE_MAX_MS`), comptées par
  l'horloge injectée (`deps.now`) depuis la première tentative ; épuisée →
  **exit 12** « verrou non obtenu », rien n'est rebasé ni intégré, la sortie
  nomme le détenteur (PID, branche, âge) et le chemin du fichier.
- **Intervalle de retente** : **5 s** (`VERROU_RETENTE_MS`).
- **Message d'attente** : une ligne `[flow]` à la première tentative refusée,
  puis à chaque changement de détenteur (contenu différent) — jamais à chaque
  retente.
- **Libération** : `unlinkSync` du fichier **seulement si** son contenu est
  encore celui que ce processus a écrit (un orphelin volé puis repris par un
  autre n'est pas à nous). Absent ou étranger → rien, sans erreur.
- **Limite acceptée** : deux attendants qui jugent le **même** orphelin au même
  instant peuvent, dans la fenêtre entre la re-lecture et l'`unlink` de l'un,
  retirer le verrou tout juste pris par l'autre. Conséquence au pire : deux
  `/send` concurrents, soit le comportement d'avant ce ticket, que la boucle de
  5 tentatives absorbe.

## Portée

Constats de départ (2026-10-30, `main` de `claude-config` à `9f94638`) :
`tools/flow/send.mjs` fait 516 lignes (`wc -l tools/flow/send.mjs`) ; aucun
ticket `todo`/`wip` ne cite `send.mjs`, `EXIT_CODES`, `FF_TENTATIVES` ni
`git-common-dir` (`grep -rln "send\.mjs\|EXIT_CODES\|FF_TENTATIVES\|git-common-dir" specs/`
puis le `status:` de chaque fichier rendu : `skill-184`, `-185`, `-191`, `-196`
sont `shipped`) ; `tools/flow/send.mjs` n'a pas de plafond dans
`__tests__/skill-size-ceiling-coherence.test.js` (`grep -n "flow/"` sur ce
fichier ne rend rien).

1. **`tools/flow/verrou.mjs` (neuf)** — la logique du verrou, sans I/O de
   processus autre que celles injectées. Exporte :
   - les constantes `VERROU_FICHIER` (`'flow-send.lock'`), `VERROU_RETENTE_MS`
     (5 000), `VERROU_ATTENTE_MAX_MS` (1 800 000), `VERROU_PEREMPTION_MS`
     (3 600 000) ;
   - `pidVivant(pid, kill = process.kill)` : `true` si `kill(pid, 0)` passe ou
     lève `EPERM`, `false` sur `ESRCH`, `true` sur toute autre erreur (dans le
     doute, on ne vole pas) ;
   - `jugerOrphelin({ contenu, mtimeMs, now, pidVivant })` →
     `{ orphelin: boolean, motif: 'pid-mort' | 'age' | null, detenteur }` selon
     les deux règles de la § Décision ;
   - `async prendreVerrou({ fichier, branche, pid, now, sleep, pidVivant, fs, say })`
     → `{ ok: true, contenu }` ou `{ ok: false, detenteur, ageMs }` à
     l'épuisement de l'attente ; création par `fs.openSync(fichier, 'wx')`,
     écriture du contenu, fermeture ; `EEXIST` → lecture, jugement, retrait de
     l'orphelin (re-lecture identique exigée) ou attente `sleep(VERROU_RETENTE_MS)` ;
     toute autre erreur d'`openSync` est **levée** (pas d'attente sur un
     répertoire illisible) ;
   - `libererVerrou({ fichier, contenu, fs })` : retire le fichier seulement si
     son contenu est `contenu` ; jamais d'exception (absent, étranger, illisible
     → rien).
2. **`tools/flow/send.mjs`** :
   - `EXIT_CODES` gagne `12: 'verrou non obtenu'` ; la liste reste fermée ;
   - entre l'étape 7 (re-vérification d'entrée) et l'étape 8 : relevé de
     `git rev-parse --git-common-dir` (échec → **exit 2**, « rien n'est
     intégré », avant toute prise) puis `prendreVerrou` ; `ok: false` →
     **exit 12** ;
   - les étapes 8 à 11 (boucle rebase/cohérence/re-vérification/ff,
     `SHA_FINAL`, hooks `merge`/`ship`, push) passent dans un `try` dont le
     `finally` appelle `libererVerrou` — **chacune** de leurs sorties est donc
     couverte : `3`, `4` (rebase laissé en cours), `5`, `6`, `7`, `8`, la sortie
     de boucle réussie, et une exception inattendue. Les étapes 12 (mesures) et
     13 (confirmation) restent **hors** zone ;
   - les sorties **avant** la prise (`2`, `3` de l'étape 5, `7` d'entrée, `9`,
     `10`, `11`) ne créent aucun fichier de verrou ;
   - nouvelles dépendances injectables dans `deps` : `pid` (défaut
     `process.pid`), `pidVivant` (défaut celui de `verrou.mjs`), `sleep`
     (défaut une promesse sur `setTimeout`) ; `now` existe déjà ;
   - le commentaire de tête (la séquence numérotée) nomme la prise et la
     libération du verrou.
3. **`commands/send.md`**, section « Délégation `flow.json` », ligne « Sens des
   codes » : ajouter `` · `12` verrou non obtenu ``. La puce « tout autre code →
   **stopper** » couvre `12` sans retouche.
4. **`tools/sdd/points-d-arret.json`** : le `motif` de l'entrée
   `commands/send.md` · `## Délégation \`flow.json\`` · `tout autre code →
   **stopper**` ajoute « verrou non obtenu » à son énumération des causes. Aucune
   entrée neuve : la ligne retouchée en 3 n'ajoute aucun mot du `filet`.
5. **`specs/skill-184.md`** (livrée) : bandeau d'une ligne en tête de
   « ### 4. `tools/flow/send.mjs` (neuf) — la séquence » — « Amendé par
   SKILL-203 : verrou autour des étapes 8 à 11, code 12 ajouté à
   `EXIT_CODES`. » — sans réécrire la section.

`commands/sdd-run-ticket.md` (Étape 6.7) est **inchangé** : `12` y tombe dans
« tout autre code → arrêt comme celui de `/send` aujourd'hui : pas de 6.8, ticket
`wip` » — rien n'est intégré, la relance est sûre.

## Hors-scope

- **`/deploy` ne prend pas le verrou** (décision utilisateur, 2026-10-30) : ses
  écritures sur `main` sont rares et instantanées ; une collision coûte au pire
  un re-rebase, que la boucle existante absorbe.
- Accélérer un tour de vérification : propre à chaque projet (cache ESLint,
  tests lents de whereismycard), hors de ce ticket.
- **`/send` non délégué** (les commandes de `commands/send.md` jouées une par
  une) ne prend pas le verrou : seul `send.mjs` le pose.

## Tests

Convention D3 du dépôt : chaque assertion porte en commentaire la mutation qui la
fait rougir.

**`__tests__/flow-verrou-coherence.test.js` (neuf, nommé d'après son sujet)** —
`verrou.mjs` sur un dossier temporaire réel, horloge, `sleep` et `pidVivant`
injectés :

- V1 — `pidVivant` : `kill` qui passe → `true` ; lève `ESRCH` → `false` ; lève
  `EPERM` → `true` ; lève une autre erreur → `true`.
- V2 — `jugerOrphelin` : PID mort → `pid-mort` ; PID vivant et `ts` à
  `VERROU_PEREMPTION_MS + 1` → `age` ; PID vivant et `ts` récent → non orphelin ;
  contenu illisible + `mtimeMs` récent → non orphelin ; contenu illisible +
  `mtimeMs` ancien → `age`.
- V3 — prise libre : fichier créé, contenu JSON `{ pid, branche, ts }`,
  `ok: true`, aucun `sleep`.
- V4 — verrou tenu par un vivant, libéré (fichier supprimé par le `sleep`
  injecté) à la 3ᵉ retente → `ok: true` après exactement 3 `sleep` de
  `VERROU_RETENTE_MS` ; une seule ligne d'attente qui nomme PID et branche du
  détenteur.
- V5 — détenteur qui change pendant l'attente → une seconde ligne d'attente ;
  détenteur inchangé → pas de ligne supplémentaire.
- V6 — attente épuisée (horloge avancée au-delà de `VERROU_ATTENTE_MAX_MS`) →
  `ok: false`, `detenteur` rendu, fichier du détenteur intact.
- V7 — orphelin `pid-mort` → retiré puis pris sans aucun `sleep` ; une ligne
  dit le retrait et son motif.
- V8 — orphelin dont le contenu change entre jugement et retrait (`fs` qui
  réécrit le fichier à la re-lecture) → **pas** retiré, attente.
- V9 — erreur d'`openSync` autre qu'`EEXIST` → levée, aucun `sleep`.
- V10 — `libererVerrou` : contenu à nous → fichier retiré ; contenu étranger →
  fichier intact ; fichier absent → aucune exception.

**`__tests__/flow-send-coherence.test.js` (retouché)** — le banc répond à
`git rev-parse --git-common-dir` par un dossier temporaire par banc (sans quoi
il lève « git inattendu » et tout `main` qui atteint l'étape 8 rougit) et
injecte `pid`, `pidVivant`, `sleep` ; la réponse est configurable (statut non
nul, chemin relatif).

- S1 — `EXIT_CODES` : le `toEqual` existant gagne `12: 'verrou non obtenu'`.
- S2 — chemin nominal : le fichier de verrou existe pendant le `rebase` et le
  `ff` (constaté depuis le `spawnSync` simulé) et n'existe plus au retour `0`.
- S3 — libération sur chaque sortie de la zone : `3` (cohérence après rebase),
  `4`, `5`, `6`, `7` (après rebase), `8` → fichier absent au retour.
- S4 — sorties avant la zone (`2` usage, `10`, `11`, `3` avant le rebase, `9`) →
  aucun fichier de verrou créé, `rev-parse --git-common-dir` non appelé.
- S5 — verrou tenu par un PID vivant et attente épuisée → `12`, aucun `rebase`,
  aucun `ff`, pas de `SHA_FINAL`, fichier du détenteur intact.
- S6 — `rev-parse --git-common-dir` en échec → `2`, aucun `rebase`.
- S7 — `--git-common-dir` rendu relatif (`.git`) → fichier créé sous
  `path.resolve(cwd, '.git')`.
- S8 — bout-en-bout réel existant : après le retour `0`, aucun
  `flow-send.lock` dans le `.git` du dépôt temporaire.

**`__tests__/flow-send-wiring-coherence.test.js`** : inchangé ; son cas « les
codes nommés sont exactement les clés de `EXIT_CODES` » rougit si le point 3 de
la § Portée manque, et reverdit avec lui.

Restent verts sans retouche : `points-d-arret-coherence` (motif retouché, aucune
locution neuve), `send-ff-retry-coherence`, `flow-verify-*`, `flow-deploy-*`,
`flow-steps-*`, `flow-proc-*`. Moyen de constat du périmètre :
`grep -rln "send.mjs\|commands/send.md\|points-d-arret" __tests__/` ; la suite
complète en est le juge.

## Vérification

```bash
npm test
```

Suite complète verte dans le worktree (préalable : `npm install` dans ce
worktree, cf. `CLAUDE.md` global, § Environnement de test). Puis, à la main
depuis un worktree de test d'un dépôt portant `.claude/flow.json` avec `send` :
créer `<git-common-dir>/flow-send.lock` avec un PID vivant, lancer `send.mjs`,
constater la ligne d'attente qui nomme ce PID, supprimer le fichier, constater
la reprise et le retour `0` sans verrou résiduel.
