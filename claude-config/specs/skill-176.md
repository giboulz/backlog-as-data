---
id: SKILL-176
title: Skill /cloture : clôturer une conversation (worktrees d'agents, oublis, frictions)
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-10-18
---

# SKILL-176

## Problème

Chaque `/sdd-run-ticket` lance son implémenteur avec `isolation: worktree` : le
harnais crée un worktree `.claude/worktrees/agent-<id>` et une branche
`worktree-agent-<id>`. Il ne retire ce worktree que si l'agent n'a rien changé —
or un implémenteur commite toujours. Aucun skill ne le retire après la livraison :
`commands/sdd-run-ticket.md` renvoie à `/worktree-clean`, « l'outil de
l'utilisateur ». Les worktrees d'agents s'accumulent donc sans fin.

Constaté sur `D:\whereismycard` le 2026-10-18 : 72 worktrees enregistrés, dont 63
d'agents ; 61 étaient PROPRES (0 commit hors main, 0 modification) et ont été
retirés à la main par `/worktree-clean`. Pour le constater :
`git -C <racine> worktree list` puis, par worktree,
`git -C <chemin> rev-list main..HEAD --count` et `git -C <chemin> status --porcelain`.

**Conséquence mesurée.** Avant de lancer un agent isolé, le harnais vérifie
l'identité git de chaque checkout enregistré ; il refuse le lancement si l'une
des vérifications échoue (« the protected checkout … has git metadata that could
not be resolved »). Sur les 64 lancements du 2026-10-17 07:36 au 2026-10-18
08:54, le taux de refus monte avec le nombre de worktrees d'agents déjà présents :
environ 1/10 sous 20 worktrees, 3/10 au-delà de 40, 2/4 au-delà de 60. Les
collisions avec les écritures git des sessions voisines sont écartées : 8 des 12
refus n'ont aucune écriture d'une autre session à ±60 s. Mesure faite en croisant
l'heure des refus (`tool_result` contenant « Refusing to use » dans
`~/.claude/projects/D--whereismycard*/*.jsonl`) avec les reflogs de
`D:\whereismycard\.git` (`logs/**` et `worktrees/*/logs/HEAD`). L'échantillon est
petit (12 refus) : c'est une corrélation, pas la cause interne du harnais. Le test
qui la confirme ou l'infirme est le taux de refus après le nettoyage du
2026-10-18.

**Ce qui se perd aussi en fin de conversation.** Deux autres oublis reviennent au
moment où l'utilisateur clôt une discussion pour l'archiver : un dépôt laissé sale
(`/mature` ne commite pas : `commands/mature.md`, « ⛔ Ce skill ne commite pas »)
ou une branche de session jamais envoyée ; et les frictions de la conversation
jamais capturées en candidats (`CLAUDE.md` global, § Mémoire), faute d'un moment
dédié.

## Décision

**D1 — Un skill manuel, `/cloture`, joué avant d'archiver une conversation.** Il
porte trois volets, dans cet ordre : **agents**, **oublis**, **frictions**. C'est
l'utilisateur qui l'invoque ; il ne se déclenche sur aucun événement de l'app.
Aucun skill SDD n'est modifié : la clôture ne dépend ni de `/send`, ni de la fin
d'une passe. Ce choix remplace une première version du ticket, qui accrochait la
clôture à la fin de `/sdd-run-lot` et de `/sdd-run-ticket` (voir `## Challenge`,
tour 1).

**D2 — Les agents de la conversation se lisent dans ses transcripts, pas de
mémoire.** Le contexte peut avoir été compacté ; les transcripts, eux, gardent
tout.

- **Transcript principal** : résolu par `resolveTranscript(sessionId,
  projectsRoot)`, déjà exporté et testé par `tools/review-log/write.mjs`, avec
  `sessionId` = la variable d'environnement `CLAUDE_CODE_SESSION_ID` et
  `projectsRoot` = `$HOME/.claude/projects`. Il gère la variable absente, le
  transcript introuvable et plusieurs candidats (le plus récent, motif dit). Il
  n'est pas recopié. Constaté le 2026-10-18 : `env | grep CLAUDE_CODE_SESSION_ID`
  dans une session du Code tab rend l'id dont le `<id>.jsonl` existe sous
  `~/.claude/projects/<slug>/`. Variable absente ou transcript introuvable : le
  volet agents s'arrête en citant le motif rendu, sans deviner ; les deux autres
  volets jouent quand même.
- **Transcripts des sous-agents** : chaque `*.jsonl` du dossier
  `<dossier du transcript>/<id>/subagents/`, quand il existe. Un sous-agent peut
  lui-même lancer un agent isolé. Constaté : `~/.claude/projects/C--Users-gibou-backlog-cli/8786ef61…/subagents/`.
- **Agent lancé** : un bloc `tool_use` de nom `Agent` dont `input.isolation` vaut
  `"worktree"`. La ligne qui porte son `tool_result` (même `tool_use_id`) a un
  champ `toolUseResult.agentId`, et le worktree s'appelle `agent-<agentId>`.
  C'est vrai au premier plan comme en arrière-plan : un lancement en
  arrière-plan porte `agentId` dès le lancement, avec `status: "async_launched"`.
  Constaté le 2026-10-18 sur le transcript `60ec6256-….jsonl` (whereismycard) :
  `agentId` `ae149c1cd69996a2a`, `status: "async_launched"`, worktree
  `agent-ae149c1cd69996a2a`.
- **Fin d'un agent lancé en arrière-plan** : une ligne **postérieure** au
  lancement qui désigne le même `agentId` sous l'une de deux formes :
  - un enregistrement `type: "attachment"` dont `attachment.origin.handback`
    vaut `true`, l'id étant dans `attachment.origin.from` ou
    `attachment.origin.senderTaskId` (le hand-back de l'agent) ;
  - une `<task-notification>` dont le `<task-id>` est cet `agentId`. La lecture
    suit le modèle documenté de `tools/review-log/write.mjs` (`TASK_ID_RE`) :
    une mention de l'id ailleurs dans la notification, par exemple dans son
    `<result>` qui recopie le rapport d'un autre agent, ne compte pas.

  Constaté le 2026-10-18 : sur le transcript `60ec6256-….jsonl`, la fin de
  `agent-ae149c1cd69996a2a` porte une `task-notification` (lignes de type
  `queue-operation` et `attachment`) ; sur `~/.claude/projects/*/*.jsonl`, 1085
  hand-backs de la forme `attachment` et aucun `toolUseResult.handback === true`
  (sur un `Agent`, `toolUseResult.handback` vaut la chaîne `"send"`). Un agent
  lancé au premier plan est fini dès son `tool_result`.
- **Lancement refusé** : le `tool_result` qui répond à un `tool_use` `Agent`
  (même `tool_use_id`) contient `Refusing to use <chemin> as an isolation
  worktree`. Seul ce **premier** chemin compte, jamais le « protected checkout »
  cité plus loin dans le même message. Un « Refusing to use » trouvé dans le
  `tool_result` d'un **autre** outil (`Read`, `Grep`, `Bash` qui lit des
  transcripts ou des specs) est ignoré : il cite l'agent d'une autre session.
- Le `content` d'un `tool_result` est lu sous ses deux formes : une chaîne, ou un
  tableau de blocs `{ type: "text", text }` (forme constatée des résultats
  `Agent`).
- Un sous-agent **sans** `isolation` (relecteur, challenger, correcteur) ne crée
  aucun worktree : il est ignoré.

> ⚠️ **Supersédé par SKILL-197** : l'entrée lue porte aussi la raison du verrou (`lockReason`) et son PID (`lockPid`), ce dernier lu pour le rapport seulement (`specs/skill-197.md`, D3).

**D3 — Retrouver chaque worktree dans git.** Pour chaque agent de D2, l'entrée se
cherche dans `git worktree list --porcelain` du dépôt de la session : celle dont
le chemin, normalisé, finit par `/agent-<id>`. Elle donne le chemin réel, la
branche (ligne `branch`) et le verrou (ligne `locked`, avec ou sans raison : la
forme du harnais est `locked claude agent agent-<id> (pid N)`). Sans entrée :

- agent de source **refus**, dont D2 donne le chemin : ce dossier existe →
  `not-registered`, jamais évalué par `git -C`, qui remonterait au dépôt parent ;
  il n'existe pas → `absent` ;
- agent de source **lancement** : `absent`. Aucun chemin n'est reconstruit.

> ⚠️ **Supersédé par SKILL-229** : pour un lancement sans entrée, le dossier `<checkout principal>/.claude/worktrees/<agent>` (checkout principal lu par `mainCheckoutOf`) est désormais examiné — sans fichier, il est retiré (`absent`) ; avec un fichier, rien n'est supprimé (`not-registered`) (`specs/skill-229.md`, § Portée 2).

> ⚠️ **Supersédé par SKILL-197** : règle 3 — le verrou du harnais seul ne marque plus un agent vivant ; un lancement verrouillé, fini et sans tâche d'arrière-plan ouverte dans son transcript propre passe aux règles 4 à 6 (`specs/skill-197.md`, D1, D4).

**D4 — Ce qui est retiré, ce qui est gardé.** Dans cet ordre, la première règle
qui s'applique donne l'`issue` :

1. pas d'entrée → `absent` ou `not-registered` (D3) ;
2. `rev-list` ou `status` en échec (pas de ref `main`, HEAD illisible) → `error` ;
3. agent **en cours** : lancement en arrière-plan sans fin constatée (D2), ou
   lancement réussi dont l'entrée porte `locked` → `kept-running`. Le verrou du
   harnais marque un agent vivant (`commands/sdd-run-ticket.md`, bloc
   `<!-- REFUS-AGENT -->` : « le harnais pose le même verrou sur ceux des agents
   vivants ») ;
4. `git -C <chemin> status --porcelain` non vide → `kept-dirty` ;
5. `git -C <chemin> rev-list main..HEAD --count` différent de `0` → `kept-ahead` ;
6. sinon → `removed`.

La branche de base est `main`, comme partout dans les skills de ce dépôt
(`commands/send.md`, `commands/worktree-clean.md`). Cas réels que ces règles
conservent (2026-10-18, whereismycard) : les premières tentatives abandonnées de
INFRA-93 (2 commits hors main), PRICE-41 (3 commits) et PRICE-43 (20 fichiers non
commités).

> ⚠️ **Supersédé par SKILL-197** : point 3 — l'unlock vaut aussi pour le verrou d'un lancement levé par D1 de SKILL-197, remis avec sa raison d'origine si `git worktree remove` échoue (`specs/skill-197.md`, D4).

**D5 — Le geste, dans cet ordre, pour un worktree `removed`.** L'invocation de
`/cloture` vaut accord, sans confirmation nom par nom (à la différence de
`/worktree-clean`, qui traite aussi des worktrees qu'il ne connaît pas).

1. lister les **fichiers ignorés** du worktree (`git -C <chemin> status
   --porcelain --ignored`, lignes `!!`), hors `node_modules`, dans `detail` : ils
   partent avec le worktree (préco acceptée, voir `## Challenge`, tour 2) ;
2. `node_modules` : si c'est un **lien** (jonction ou lien symbolique, détecté par
   `lstat`), retirer le lien seul, sans suivre sa cible. `git worktree remove`
   descend dans une jonction et vide le `node_modules` de main
   (`commands/worktree-clean.md`, Étape 5.0). Un dossier réel est laissé à
   `git worktree remove` ;
3. `git worktree unlock` **seulement** pour un agent de source **refus** dont
   l'entrée porte `locked` : cet agent n'a jamais tourné, son verrou est un reste
   (cas `agent-ac4eb27d829ae8e94`, 2026-10-18). Un lancement réussi verrouillé
   n'arrive jamais ici (D4 règle 3) ;
4. `git worktree remove <chemin>` ;
5. la branche lue en D3 : si `git merge-base --is-ancestor <branche> main` sort
   en 0, `git branch -D <branche>`, sinon elle est gardée. Pas de `branch -d`,
   dont le verdict dépend du checkout d'où il tourne.

Pour un agent `absent` dont la branche `worktree-agent-<id>` existe encore et
passe le même test `merge-base`, la branche est supprimée de la même façon.
Après tous les agents, `git worktree prune` est joué une fois, même si rien n'a
été retiré : il retire les entrées dont le dossier a disparu.

**D6 — Volet oublis : constater, ne rien commiter.** La liste des dépôts vient
de l'outil (D8), pas d'une fouille du transcript par le modèle :

- le dépôt de la session (`--repo`) et son checkout principal (première entrée
  de `git worktree list --porcelain`) ;
- chaque `targetRoot` et chaque `worktreePath` qui existe sur le disque, lus
  dans les `tool_result` des commandes `preflight.mjs resolve` du transcript
  (ce qui couvre `$HOME/.claude` après un `/mature` cross-repo, et le worktree
  cross-repo de l'Étape 5.7 de `/sdd-run-ticket`).

Pour chacun, le volet affiche `git status --porcelain` s'il n'est pas vide, et
pour une branche autre que `main` le nombre de commits absents de main
(`git rev-list main..HEAD --count`), avec le geste à jouer (`/send`). Un checkout
**partagé** (le checkout principal, `$HOME/.claude`, tout dépôt sur `main`) peut
porter des fichiers d'une session voisine, ou un bruit permanent (constaté le
2026-10-18 dans `~/.claude` : `?? .claude.json`, `?? file-history/`,
`?? hooks/`) : ses lignes sont présentées « à vérifier », jamais comme des oublis
de la conversation. Le skill ne commite, ne pousse et ne stashe rien.

**D7 — Volet frictions : appliquer la convention existante.** Le volet joue la
capture de candidats sur la conversation, selon le `CLAUDE.md` global,
§ Mémoire (« palier candidat » et routage `project`/`global`). Le skill ne
recopie pas cette convention, il y renvoie. Il rend la liste des candidats
écrits, ou « aucune friction » si la conversation n'en porte pas.

**D8 — Un outil, best-effort.** `tools/cloture/cloture.mjs` porte D2 à D6, pour
que le geste destructeur et l'extraction soient testés ailleurs que dans la
prose. Deux verbes :

- `agents --repo <chemin>` : une ligne JSON par agent,
  `{ "agent", "source", "path", "issue", "branch", "detail" }`. `issue` prend
  une des valeurs `removed` · `kept-running` · `kept-dirty` · `kept-ahead` ·
  `not-registered` · `absent` · `error`. `branch` vaut `deleted` ou `kept` quand
  une branche a été trouvée et examinée, `none` sinon (HEAD détachée, pas de
  branche). `path` vaut `null` quand il n'est pas connu. Un échec partiel se lit
  sans ambiguïté : `issue: removed` et `branch: kept`, motif dans `detail` ;
- `roots --repo <chemin>` : une ligne JSON par dépôt de D6,
  `{ "path", "shared", "branch", "ahead", "status" }`.

Les deux verbes prennent aussi `--session-id <id>` et `--projects-root <chemin>`,
par défaut `CLAUDE_CODE_SESSION_ID` et `$HOME/.claude/projects`. Une fois les
arguments valides, l'outil **sort 0** : un échec sur un agent ou un dépôt se
rapporte, il n'arrête rien.

> ⚠️ **Supersédé par SKILL-186** : le skill archive désormais la conversation, en dernier geste, quand le récap est propre (`specs/skill-186.md`, D1).

**D9 — Le skill ne fait pas l'archivage.** Archiver reste le geste de
l'utilisateur dans l'app.

## Portée

> ⚠️ **Supersédé par SKILL-197** : `findWorktree` rend désormais `{ path, branch, locked, lockPid }`, et `decide` reçoit en plus `backgroundOpen` (`specs/skill-197.md`, § Portée).

> ⚠️ **Supersédé par SKILL-229** : le `backgroundOpen` de `decide` n'existe plus — il est remplacé par `openTasks` (nombre) et `ownTranscript` (booléen), et `decide` reçoit aussi `residualFiles` ; une tâche ouverte d'un agent fini sort `kept-orphan` (`specs/skill-229.md`, § Portée 2).

1. **`commands/cloture.md`** (nouveau). Sa première ligne suit la forme des
   autres commandes : `# /cloture — Clôturer une conversation avant de
   l'archiver`. Il joue les trois volets de D1 dans l'ordre, puis rend un récap
   final en texte, un bloc par volet. Il appelle l'outil par un chemin résolu
   avec `homedir()` (`node -e
   "console.log(require('path').join(require('os').homedir(),'.claude','tools','cloture','cloture.mjs'))"`),
   jamais avec un tilde, et lui passe `--repo` = `git rev-parse --show-toplevel`
   de la session. Il est soumis aux tests de forme existants
   (`__tests__/commands-shape-coherence.test.js`, qui balaie `commands/*.md`) :
   pas de `$` suivi d'un chiffre ; toute substitution déclarée dans une section
   Substitutions et utilisée.
2. **`tools/cloture/cloture.mjs`** (nouveau). Exporte :
   - `agentsFromTranscript(text)` : D2 sur un transcript, rend
     `[{ agent, source, path, running }]`, sans doublon ; `path` n'est connu que
     pour un refus ;
   - `rootsFromTranscript(text)` : les `targetRoot` et `worktreePath` de D6 ;
   - `findWorktree(porcelain, agent)` : D3, rend `{ path, branch, locked }` ou
     `null` ;
   - `decide({ registered, exists, gitError, running, locked, source, dirty, ahead })` :
     l'`issue` de D4, sans I/O, dans l'ordre de D4 ;
   - `main(argv, deps)` : l'orchestrateur, sur le modèle de
     `tools/sdd/preflight.mjs`. Il **rend** `{ code, stdout, stderr }` et c'est
     l'enveloppe CLI qui appelle `process.exit`. `deps` permet d'injecter
     l'exécution de git et l'accès disque, sur le modèle du `run` de
     `tools/review-log/write.mjs`. Il importe `resolveTranscript` de ce même
     fichier.
   - **Arguments** : un verbe inconnu ou absent, un drapeau inconnu, un drapeau
     sans valeur, un positionnel superflu, un `--repo` absent, ou un `--repo` qui
     n'est pas un dépôt git → `code: 2`, motif sur stderr. Transcript introuvable
     → `code: 2`, motif de `resolveTranscript` sur stderr. Transcript sans aucun
     agent isolé → `code: 0`, stdout vide.
3. **`__tests__/cloture-coherence.test.js`** (nouveau, nommé d'après son sujet).

## Hors-scope

- `commands/sdd-run-ticket.md`, `commands/sdd-run-lot.md`, `commands/send.md` et
  `commands/worktree-clean.md` ne sont pas modifiés. `commands/sdd-run-ticket.md`
  est à son plafond de taille (`PLAFOND_SKILL` de
  `__tests__/skill-size-ceiling-coherence.test.js`). Son message de refus continue
  donc de renvoyer à `/worktree-clean` : c'est une dette dite, pas une
  contradiction cachée. `/worktree-clean` reste le filet pour les conversations
  archivées sans `/cloture`.
- La règle « retirer le lien `node_modules` avant `git worktree remove` » existe
  en deux exemplaires : en prose dans `commands/worktree-clean.md` (Étape 5.0) et
  en code ici. Ce n'est pas relié par un test ; les faire partager le même outil
  est un autre ticket.
- Les branches `worktree-agent-*` sans worktree qui n'appartiennent pas à la
  conversation, dont celles des 61 worktrees du nettoyage manuel du 2026-10-18.
  `/worktree-clean` ne les supprime pas non plus. Une branche sans worktree
  n'entre pas dans la vérification des checkouts que fait le harnais (préco
  acceptée, voir `## Challenge`, tour 2).
- Un déclenchement automatique à l'archivage : l'événement de hook qu'émettrait
  l'archivage dans l'app n'est pas constaté.
- **Limite déclarée, non constatée** : une conversation reprise (`--resume`) peut
  avoir changé de `CLAUDE_CODE_SESSION_ID`. Les agents lancés avant la reprise
  seraient alors hors du transcript lu. Le récap du volet agents nomme le
  transcript lu, pour que l'écart se voie.

## Tests

> ⚠️ **Supersédé par SKILL-197** : f1, f2, b4 et c4 sont révisés (`lockPid`, `backgroundOpen`, lancement verrouillé fini levé puis retiré) (`specs/skill-197.md`, § Tests).

> ⚠️ **Supersédé par SKILL-229** : b4 et c4 sont révisés à nouveau — `backgroundOpen` n'existe plus (remplacé par `openTasks` et `ownTranscript`), une tâche ouverte d'un agent fini sort `kept-orphan` (`specs/skill-229.md`, § Tests).

Fichier : `__tests__/cloture-coherence.test.js`. Les tests de `main` tournent sur
des **dépôts git temporaires** (`mkdtemp`, `git -c user.name=t -c
user.email=t@t init -b main`, un commit sous la même identité), jamais sur le
dépôt réel. Ils se sautent **en le disant** si `git` est introuvable ou
antérieur à 2.28 (modèle : `__tests__/rebase-regen-coherence.test.js`). Les
transcripts sont des fixtures JSONL écrites par le test, aux formes réelles
(`type`, `message.content` en tableau, `toolUseResult`).

**`agentsFromTranscript`**
- a1 — un `Agent` `isolation: "worktree"` au premier plan, son résultat
  `agentId: X` → `agent-X`, `source: launch`, `running: false` ;
- a2 — un `Agent` sans `isolation` → rien ;
- a3 — le `tool_result` d'un `Agent` dont le `content` est un tableau de blocs
  texte « Refusing to use D:\r\.claude\worktrees\agent-Y as an isolation
  worktree: the protected checkout D:\r has … » → `agent-Y`, `source: refusal`,
  `path` = le premier chemin, jamais `D:\r` ;
- a4 — le même texte de refus dans le `tool_result` d'un `Read` ou d'un `Bash` →
  rien ;
- a5 — le même agent cité deux fois → une seule entrée ;
- a6 — une ligne JSON invalide au milieu → ignorée, les autres sont lues ;
- a7 — un lancement `async_launched` sans fin → `running: true` ; le même suivi
  d'un `attachment` dont `origin.handback` vaut `true` et `origin.from` son
  `agentId` → `running: false` ; suivi d'une `<task-notification>` dont le
  `<task-id>` est son `agentId` → `running: false` ; une notification d'un
  autre agent qui le cite seulement dans son `<result>` → `running: true` ;
- a8 — un lancement trouvé dans un transcript de sous-agent est compté (test de
  `main` avec le dossier `subagents/`).

**`rootsFromTranscript`**
- r1 — le `tool_result` d'un `Bash` qui rend le JSON de `preflight.mjs resolve`
  → son `targetRoot` et son `worktreePath` ;
- r2 — le même JSON dans le `tool_result` d'un `Read` de spec → rien ;
- r3 — doublons → une seule entrée.

**`findWorktree`**
- f1 — une entrée `…/agent-X` avec `branch refs/heads/worktree-agent-X` → chemin
  et branche ;
- f2 — une ligne `locked claude agent agent-X (pid 70400)` → `locked: true` ; la
  ligne nue `locked` → `locked: true` ;
- f3 — une entrée `detached` → `branch: null` ;
- f4 — des chemins en barres inverses ou avec un lecteur en minuscule → trouvé
  quand même ;
- f5 — aucun `agent-X` → `null`, y compris si `agent-X2` existe.

**`decide`** — un cas par règle de D4, et l'ordre
- b1 — non enregistré, refus, dossier présent → `not-registered` ; absent →
  `absent` ;
- b2 — non enregistré, lancement → `absent` ;
- b3 — `gitError` → `error` ;
- b4 — `running` → `kept-running`, même propre ; lancement réussi `locked` →
  `kept-running` ; refus `locked` et propre → `removed` ;
- b5 — sale → `kept-dirty`, même avec des commits en avance ;
- b6 — commits en avance, propre → `kept-ahead` ;
- b7 — sinon → `removed`.

**`main agents`** (dépôt temporaire, transcript fixture)
- c1 — agent propre et fini : retiré, branche supprimée, `{ issue: removed,
  branch: deleted }`, absent de `git worktree list` ;
- c2 — un commit hors main : conservé, branche conservée, `kept-ahead` ;
- c3 — un fichier modifié : conservé, `kept-dirty` ;
- c4 — agent de source refus, verrouillé, propre : déverrouillé et retiré ;
  lancement réussi verrouillé : `kept-running`, toujours dans `git worktree list` ;
- c5 — agent propre dont `node_modules` est un lien vers un dossier témoin
  (jonction sous Windows, lien symbolique ailleurs), `node_modules` listé dans le
  `.gitignore` commité de la fixture : retiré, et le dossier témoin garde son
  contenu ;
- c6 — agent propre en HEAD détachée : retiré, `branch: none` ;
- c7 — `git worktree remove` en échec, **injecté** par `deps` : `issue: error`,
  `code: 0`, et l'agent suivant est quand même retiré ;
- c8 — `git branch -D` en échec injecté après un retrait réussi : `issue:
  removed`, `branch: kept`, motif dans `detail` ;
- c9 — refus dont le dossier existe sans entrée git : `not-registered`, et aucun
  appel `git -C` n'a visé ce dossier (constaté sur les appels de `deps`) ;
- c10 — agent absent dont la branche existe et est dans main : branche supprimée ;
  `git worktree prune` joué une fois en fin de verbe, même sans retrait ;
- c11 — un fichier ignoré autre que `node_modules` dans un worktree retiré : il
  est nommé dans `detail` ;
- c12 — chaque ligne de stdout est un JSON aux six champs de D8.

**`main roots`**
- d1 — dépôt de session sur une branche avec un commit hors main → sa ligne porte
  `ahead: 1` et `shared: false` ;
- d2 — checkout principal sale → `shared: true` ;
- d3 — un `targetRoot` du transcript qui n'existe pas sur le disque → absent de
  la sortie.

**Arguments** (les deux verbes)
- e1 — verbe absent ou inconnu, drapeau inconnu, drapeau sans valeur, positionnel
  superflu, `--repo` absent, `--repo` qui n'est pas un dépôt git, transcript
  introuvable → `code: 2`, motif sur stderr ;
- e2 — transcript sans agent isolé → `code: 0`, stdout vide.

**Prose de `commands/cloture.md`**
- p1 — les trois volets apparaissent dans l'ordre agents, oublis, frictions ;
- p2 — l'outil est appelé par un chemin résolu avec `homedir()`, avec `--repo` ;
- p3 — aucune commande `git commit`, `git push` ni `git stash` dans le fichier ;
- p4 — le volet frictions renvoie au `CLAUDE.md` global, § Mémoire, sans gabarit
  de frontmatter `type: candidate` ;
- p5 — le skill nomme `CLAUDE_CODE_SESSION_ID` et dit quoi faire quand l'outil
  ne trouve pas le transcript ;
- p6 — le volet oublis dit qu'un checkout partagé est présenté « à vérifier » ;
- p7 — le volet frictions prévoit « aucune friction » ;
- p8 — le skill dit qu'il n'archive pas la conversation.

Chaque test de prose est rejoué contre une **mutation-témoin** qui le fait
échouer : inverser deux volets ; écrire le chemin de l'outil avec `~` ; ajouter
`git commit` ; recopier un frontmatter `type: candidate` ; retirer la conduite
« transcript introuvable » ; retirer « à vérifier » ; retirer « aucune
friction » ; retirer la phrase sur l'archivage.

## Vérification

Depuis le worktree d'implémentation de `claude-config` (hors de l'arborescence du
dépôt, `node_modules/` gitignoré), `npm install` d'abord. C'est un préalable
explicite (`CLAUDE.md` global, § Environnement de test). Puis :

```bash
npm test
```

Suite complète verte, le fichier neuf compris.

Rejeu manuel de l'outil sur un dépôt jetable (Git Bash) :

```bash
T="$(mktemp -d)" && git -C "$T" -c user.name=t -c user.email=t@t init -q -b main && git -C "$T" -c user.name=t -c user.email=t@t commit -q --allow-empty -m init && git -C "$T" worktree add -q -b worktree-agent-x "$T/.claude/worktrees/agent-x"
```
```bash
mkdir -p "$T/p/s" && printf '%s\n' '{"type":"assistant","message":{"content":[{"type":"tool_use","id":"t1","name":"Agent","input":{"isolation":"worktree"}}]}}' '{"type":"user","message":{"content":[{"type":"tool_result","tool_use_id":"t1","content":[{"type":"text","text":"ok"}]}]},"toolUseResult":{"agentId":"x","status":"completed"}}' > "$T/p/s/sid.jsonl"
```
```bash
node tools/cloture/cloture.mjs agents --repo "$T" --session-id sid --projects-root "$T/p" && git -C "$T" worktree list
```

Attendu : une ligne `{"agent":"agent-x",…,"issue":"removed","branch":"deleted",…}`,
et `git worktree list` ne liste plus que le dépôt principal.

**Mesure après livraison** (hors suite de tests, à la main) : rejouer la
corrélation du § Problème sur les lancements d'agents qui suivent l'adoption de
`/cloture`, par tranches de 10 lancements. Si le taux de refus ne baisse pas
alors que les worktrees d'agents ne s'accumulent plus, l'hypothèse « nombre de
worktrees » est fausse et le symptôme relève du harnais. Cette mesure lit des
transcripts par `Bash` : D2 (refus pris seulement dans le résultat d'un `Agent`)
garantit qu'elle ne fait retirer aucun agent d'une autre session au `/cloture`
suivant.

## Challenge

**Tour 1 (2026-10-18, version précédente du ticket, cas 2 : lentilles archi et
sceptique).** La version soumise accrochait la clôture à la fin de
`/sdd-run-lot` et de `/sdd-run-ticket`. Les deux challengers ont rendu 23
objections après fusion. La plus lourde : `commands/sdd-run-ticket.md` est à son
plafond de taille exact (106 881 octets, `PLAFOND_SKILL` de
`__tests__/skill-size-ceiling-coherence.test.js`), donc toute clôture écrite
dans ce skill fait rougir la suite.

- **Issue — tranchée par l'utilisateur** : la clôture sort des skills SDD et
  devient le skill manuel `/cloture` (D1). Les objections liées au câblage dans
  les skills SDD tombent avec cette version : plafond de taille, drapeau
  `--in-lot`, clôture à chaque arrêt de `/sdd-run-ticket`, ordre de la ligne de
  l'Étape 7, liste tenue au fil de la passe et perdue après compaction,
  `tools/sdd/points-d-arret.json`, bruit `not-agent` en cross-repo.
- **Reprises dans la version suivante** : les deux chemins d'un refus (D2) ; la
  branche lue dans la porcelaine et `branch -d` (D3, D5) ; l'échec partiel (D8) ;
  le dossier non enregistré (D3) ; la normalisation des chemins (f4) ; la forme
  de `main` (Portée 2) ; le cas `error` (c7) ; l'ordre de `decide` (D4) ; la
  liste vide (e2) ; `homedir()` (p2) ; la Vérification rejouable ; la mesure du
  symptôme (préco acceptée par l'utilisateur).

**Tour 2 (2026-10-18, version `/cloture`, cas 2 : lentilles archi et
sceptique).** 36 objections reçues (14 archi, 22 sceptique), fusionnées par sujet.

À regarder — **préco acceptée par l'utilisateur** :

- **Fichiers ignorés perdus avec le worktree** : « tout est dans main » était
  faux pour eux. Révisé : ils sont listés dans `detail` et partent avec le
  worktree (D5 point 1, c11).
- **Branches orphelines hors conversation** : `/worktree-clean` ne les supprime
  pas, contrairement à ce que laissait croire la version précédente. Révisé : le
  Hors-scope le dit, et la branche d'un agent `absent` **de la conversation** est
  supprimée si elle est dans main (D5, c10).

Le reste — **préco non contestée**, toutes révisées :

- agent encore vivant retiré sous lui (lancement en arrière-plan, verrou levé
  sans condition) → D2 (fin d'un agent), D4 règle 3, D5 point 3, b4, c4, a7 ;
- refus détecté dans le résultat d'un autre outil, y compris par la mesure
  post-livraison → D2, a4 ;
- transcripts de sous-agents ignorés → D2, a8 ;
- recherche du transcript réécrite au lieu de réutiliser `resolveTranscript` →
  D2, Portée 2 ;
- chemin d'un agent de source lancement indéfini → D3 ;
- échec de `rev-list` ou `status` non modélisé → D4 règle 2, b3 ;
- `.gitignore` absent de la fixture de c5 → c5 ;
- c7 non déterministe → `deps` injectable, c7, c8 ;
- `prune` jamais joué sur une entrée sans dossier → D5, c10 ;
- extraction des dépôts du volet oublis faite en prose → D6, D8 (`roots`),
  r1 à r3, d1 à d3 ;
- checkout partagé (`$HOME/.claude`) présenté comme oubli → D6, p6 ;
- worktree cross-repo de l'Étape 5.7 absent du volet oublis → D6 (`worktreePath`) ;
- valeur de `branch` non fixée par issue → D8 ;
- arguments invalides sans régime → Portée 2, e1 ;
- en-tête du skill et valeur de `--repo` non dits → Portée 1 ;
- verrou avec raison non testé → f2 ;
- `content` en tableau non testé → a3, fixtures aux formes réelles ;
- cas I/O de `not-registered`, `absent` et refus manquants → c4, c9, c10 ;
- tests de prose manquants pour D6, D7, D9 → p6 à p8 ;
- identité git et version de git dans les fixtures → en-tête de § Tests,
  Vérification ;
- reprise de conversation (`--resume`) → limite déclarée au Hors-scope ;
- duplication de la règle `node_modules` avec `/worktree-clean` → dette déclarée
  au Hors-scope ;
- message de refus de `/sdd-run-ticket` qui renvoie encore à `/worktree-clean`
  → dette déclarée au Hors-scope (plafond de taille).

## Escalades (D10)

### E1 (constat d'Étape 6.6) — D2 décrit une forme de hand-back qui n'existe pas
→ Traitée sur place (2026-10-18).

**Ancrage.** Le constat sort du finding 4 du registre de revue (2026-10-18),
disposé `corrigé (bbb5b1b)` et vérifié par `gate.mjs dispositions` (SHA dans
la plage de la branche, distinct du commit relu). Ce n'est **pas** une
disposition `escaladé` : le code a été corrigé, la clause de la spec non.

**Ce que le constat a trouvé.** D2, puce « Fin d'un agent lancé en
arrière-plan », écrit : « soit dans un `toolUseResult` marqué `handback: true`,
soit dans un `<task-notification>`. Constaté sur le même transcript (rapport de
retour de `agent-ae149c1cd69996a2a`) ». La première forme n'existe pas.

- Dans les transcripts réels, le hand-back d'un agent en arrière-plan est un
  enregistrement `type: "attachment"`, avec `attachment.origin.handback: true`
  et l'id en `from` / `senderTaskId`, sans `toolUseResult`. Sur le
  `toolUseResult` d'un `Agent`, `handback` vaut la chaîne `"send"`.
- Le correcteur a compté, sur `~/.claude/projects/*/*.jsonl` : 1085 hand-backs
  de la forme `attachment`, 0 `toolUseResult.handback === true`.
- Constat de l'orchestrateur, rejouable : sur
  `~/.claude/projects/D--whereismycard--claude-worktrees-budget-commander-page-design-c5ea72/60ec6256-ebed-4bb9-9b04-8ac5141a06da.jsonl`,
  les lignes qui citent `ae149c1cd69996a2a` après son lancement (l. 472) sont
  un message `user` en chaîne `agent-message` (l. 478), des
  `queue-operation` et un `attachment` qui portent la `task-notification`
  (l. 483 à 487). Aucune ne porte `toolUseResult.handback === true`.
- La formule « `<task-notification>` qui cite l'agent » était aussi trop large :
  une notification porte dans son `<result>` le rapport complet d'un agent,
  qui peut citer l'id d'un autre (finding 2, corrigé : la fin se lit au
  `<task-id>`).

Le code livré lit les formes réelles (`bbb5b1b`). Seule la clause D2 reste
fausse ; le titre du test a7 et la ligne correspondante du § Tests portent la
même forme.

**Pourquoi ni l'implémenteur ni l'orchestrateur n'avaient autorité.** D2 est
une clause de **décision** du contrat. L'implémenteur ne touche pas à la spec.
L'orchestrateur rend l'arbitrage possible ; réécrire D2 en intégrant le
ticket serait trancher à la place de l'utilisateur.

**Issues possibles, non tranchées.**
1. Re-maturation **sur place** : corriger la puce D2 (et la ligne a7 du
   § Tests) pour décrire les deux formes réelles — `attachment.origin.handback`
   avec `from` / `senderTaskId`, et la `task-notification` lue à son
   `<task-id>` —, puis fermer en `--on-site`.
2. Laisser D2 en l'état avec un bandeau d'une ligne qui renvoie à cette
   escalade : la spec livrée est un compte rendu daté, et le code fait foi.

**Diagnostic de méthode : 7.** La clause énonçait un fait constatable et
citait un moyen de le constater, mais le constat n'a pas été joué sur ce
moyen : « constaté » a été écrit à partir d'une liste de clés d'un autre
enregistrement (le `toolUseResult` d'un `Agent` au premier plan), pas sur la
ligne de fin de l'agent en arrière-plan.

**Arbitrage (2026-10-18, tranché par l'utilisateur) : issue 1.** La puce D2
« Fin d'un agent lancé en arrière-plan » et la ligne a7 du § Tests sont
corrigées sur place pour décrire les deux formes réelles. Le code livré
(`bbb5b1b`) les lisait déjà : aucun ticket traitant.

