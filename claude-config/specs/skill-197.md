---
id: SKILL-197
title: /cloture — un verrou du harnais sur un agent fini ne bloque plus le retrait du worktree
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: high
  review: light
  matured: 2026-10-25
---

# SKILL-197

## Problème

`/cloture` garde en `kept-running` tout agent **lancé** (source `launch`) dont
l'entrée `git worktree list --porcelain` porte `locked`, **même quand le
transcript montre l'agent fini**. La règle vit dans `decide()`
(`tools/cloture/cloture.mjs:330`) :

```js
if (running || (source === 'launch' && locked)) return 'kept-running';
```

La spec SKILL-176 (D4 règle 3) l'a posée sur la prémisse « le verrou du harnais
marque un agent vivant ». C'est faux en pratique : le verrou peut rester posé
après la fin de l'agent. Or `kept-running` bloque l'archivage
(`commands/cloture.md`, Condition 2) : la conversation reste ouverte pour un
worktree où il n'y a plus rien à garder.

Cas constatés (candidat mémoire
`memory/candidates/candidate-agent-garde-running-apres-rapport.md`, n=2) :

- 2026-10-23, whereismycard, DECK-PAGE-122 : `agent-adf415…` ;
- 2026-10-25, whereismycard, DECK-PAGE-108 : `agent-a680dc87a5bf96200`, verrou
  `locked claude agent agent-a680dc87a5bf96200 (pid 202572)`, worktree propre,
  0 commit hors de `main`, rapport livré. L'entrée a depuis disparu de
  `git -C D:/whereismycard worktree list` : ce cas ne se rejoue plus sur le
  dépôt, seulement sur son transcript.

**Ce que fait le harnais d'habitude**, constaté le 2026-10-25 avec un agent
jetable lancé par l'outil `Agent` avec `isolation: "worktree"` au premier plan,
depuis cette conversation. Pendant que l'agent tourne, son entrée porte
`locked claude agent agent-<id> (pid N)`, et N est le `claude.exe` de la
**session**. Pour le constater, comparer N à la chaîne des processus parents du
shell de la session (`Get-CimInstance Win32_Process`, en remontant
`ParentProcessId`). Une fois l'agent fini, propre et sans commit, le harnais
retire lui-même son worktree, verrou compris : l'entrée disparaît de
`git worktree list`. Un verrou qui reste n'est donc pas le cas normal.

Les deux agents qui l'ont laissé avaient lancé leurs **propres commandes en
arrière-plan** (notification « waiting on its own background work ») avant de
rendre leur rapport. Ces tâches n'avaient donc pas encore fini quand l'agent
s'est arrêté. « L'agent est fini » ne suffit pas à prouver que **rien ne tourne
dans le worktree** : une commande lancée par l'agent avec `run_in_background`
peut lui survivre.

Pour DECK-PAGE-108, les trois tâches d'arrière-plan ont toutes une fin dans le
transcript propre du sous-agent, mais **sous deux formes différentes** (voir
D2) :

- `bxx4iqh6q` (`tool_use` `toolu_014B3XTdTZFeZTVc28wXcie7`) : un enregistrement
  `attachment` de type `queued_command`, dont le texte s'**ouvre** sur
  `<task-notification>` ;
- `bct8ysha6` (`toolu_015KxZNPPAe43FMLdebZRjiY`) et `b5912nuni`
  (`toolu_011LJxuwv7ApcLYXoZMvKnBG`) : un enregistrement `user` dont
  `message.content` est une chaîne qui s'ouvre sur le préambule du harnais
  `[SYSTEM NOTIFICATION - NOT USER INPUT]`. La `<task-notification>` ne vient
  qu'après ce préambule.

Chaque `tool_use` et chaque notification est en plus recopié dans des
enregistrements `api-request-blob`. Constat rejouable, sur
`~/.claude/projects/D--whereismycard--claude-worktrees-cicd-git-hooks-plan-1f3b11/f36f9f5b-4be5-4739-805a-72bec37c7095/subagents/agent-a680dc87a5bf96200.jsonl` :
pour chaque ligne qui contient `<tool-use-id>toolu_`, afficher `type` et le
début du texte qui porte la notification.

## Décision

> ⚠️ **Supersédé par SKILL-217** : la puce hand-back de D2 (fermeture d'une tâche `Agent` par son hand-back) est retirée — l'écho dont elle dépendait n'existe pas dans un transcript de sous-agent.

> ⚠️ **Supersédé par SKILL-229** : D1 — une tâche d'arrière-plan ouverte d'un agent fini ne garde plus le worktree en `kept-running` : elle sort `kept-orphan`, verrouillé ou non (le transcript propre est lu pour tout lancement), avec les ids à arrêter par `TaskStop` ; seul un lancement verrouillé dont le transcript propre est introuvable reste `kept-running` (`specs/skill-229.md`, § Portée 2).

**D1 — Ce qui prouve que rien ne tourne : le transcript, en deux preuves.**
Un verrou posé sur un agent de source `launch` est un **reste** quand les deux
preuves tiennent :

1. **l'agent est fini** — `running` vaut `false`, tel que D2 de SKILL-176 le
   calcule déjà : un lancement au premier plan est fini par construction (son
   résultat est revenu), un lancement en arrière-plan l'est quand sa fin est
   constatée (`endedAfter`) ;
2. **aucune tâche d'arrière-plan de l'agent n'est ouverte** — dans le
   transcript **propre** de l'agent, chaque tâche lancée (D2) a une fin
   constatée (D2).

Si une seule preuve manque, le verrou est tenu pour vivant : `kept-running`,
comme aujourd'hui. Dans le doute (transcript introuvable, forme non reconnue),
l'outil garde le worktree.

**D2 — Transcript propre, tâche lancée, fin constatée.**

- **Transcript propre** de `agent-<id>` : le fichier
  `<dossier du transcript principal>/<sessionId>/subagents/agent-<id>.jsonl`,
  dans le dossier que `readTranscripts` (`tools/cloture/cloture.mjs:400`) lit
  déjà. Constat : `ls` de ce dossier, où chaque agent a son
  `agent-<id>.jsonl`. S'il est introuvable ou illisible, la preuve 2 n'est pas
  faite.
- **Tâche lancée** : un bloc `tool_use` d'un enregistrement de type
  **`assistant`**, dont `input.run_in_background === true`, quel que soit le nom
  de l'outil, `Agent` compris. Son identité est l'`id` du bloc. Les
  enregistrements d'un autre type (`api-request-blob` notamment, qui recopie les
  blocs) ne comptent pas. Une même `id` n'est comptée qu'une fois. Un
  `tool_use` dont le bloc `tool_result` porte `is_error: true` n'a jamais
  tourné : ce n'est pas une tâche. Le **texte** du `tool_result` n'est pas lu,
  car sa forme varie (le transcript d'un sous-agent n'a pas de
  `toolUseResult.backgroundTaskId`).
- **Fin constatée** d'une tâche, à chercher dans les enregistrements de type
  **`user`** ou **`attachment`** seulement. Ni `assistant` (un agent qui cite
  une notification ne ferme pas sa tâche), ni `api-request-blob`, ni
  `queue-operation`. Les textes candidats sont ceux de `notificationTexts`, qui
  écarte déjà les blocs `tool_result` et `toolUseResult`. Une fin, c'est :
  - une `<task-notification>` dont `<tool-use-id>` vaut l'`id` de la tâche, et
    dont le texte a l'une des **deux formes réelles** (§ Problème) : soit il
    **s'ouvre** sur `<task-notification>`, soit il s'ouvre sur la ligne de
    préambule `[SYSTEM NOTIFICATION - NOT USER INPUT]`, et la
    `<task-notification>` commence plus loin, en **début de ligne**. Dans les
    deux cas, `<task-id>` est le premier enfant de la notification et
    `<tool-use-id>` le suivant. Une notification citée en milieu d'un texte qui
    n'a aucune de ces deux formes n'est pas une fin. Les autres resserrements
    de `NOTIFICATION_HEAD_RE` (`cloture.mjs`, finding 2 de SKILL-176) sont
    conservés ;
  - avec un `<status>` **terminal** : `completed`, `failed`, `killed` ou
    `stopped`. Les transcripts réels comptent des `stopped`, que
    `grep -o "<status>[a-z]*</status>"` rend sur `~/.claude/projects`. Tout
    autre statut (`running`, une progression, ou un statut inconnu) n'est
    **pas** une fin ;
  - pour une tâche `Agent` en arrière-plan, sa fin peut aussi être son
    hand-back : `isHandbackOf` avec l'`agentId` que rend l'écho du lancement.
    Sans fin constatée, la tâche reste ouverte.

**D3 — Le PID du verrou n'est pas une garde.** Le verrou porte un PID
(`locked claude agent agent-<id> (pid N)`), et c'est le `claude.exe` de la
**session**, pas celui de l'agent (constat du § Problème : pid 35976, celui de
la session qui a lancé l'agent jetable). Quand `/cloture` tourne dans la
session qui a lancé l'agent, ce PID est forcément vivant. Le prendre comme
garde bloquerait justement le cas fréquent. Il n'est donc **lu que pour le
rapport** : sur un verrou levé (D4), `detail` ajoute `pid <N> mort` quand le
PID est mort, et rien quand il est vivant ou illisible. Le test d'existence
est `process.kill(pid, 0)`. Il lève `ESRCH` si le processus n'existe pas, et
`EPERM` s'il existe sans qu'on ait le droit de le signaler (doc Node,
`process.kill(pid[, signal])` : « signal 0 can be sent to test for the
existence of a process ») : `EPERM` vaut donc vivant.

**D4 — Le geste.** Pour un agent `launch` verrouillé dont les deux preuves de
D1 tiennent, `decide()` passe aux règles suivantes, **inchangées** :
modifications non commitées → `kept-dirty`, commits hors de `main` →
`kept-ahead`, sinon `removed`. Pour `removed`, le point 3 de D5 de SKILL-176
(`git worktree unlock`, réservé jusqu'ici aux agents de source refus)
s'applique aussi à ce verrou, puis `git worktree remove` **sans `--force`**.

**Invariant : rien n'est déverrouillé sans être retiré.**

- Un agent `kept-dirty` ou `kept-ahead` garde son verrou.
- Si `git worktree remove` échoue après la levée d'un verrou de **lancement**
  (sous Windows, un processus qui a le dossier pour répertoire courant le
  tient), l'outil **remet le verrou** avec sa raison d'origine
  (`git worktree lock --reason <raison lue en D3 de SKILL-176>`), puis rend
  `error`. Le `detail` porte le motif du `remove`, plus `verrou remis`, ou le
  motif de l'échec du `lock`.
- Pour un verrou de **refus**, rien ne change : l'agent n'a jamais tourné, et
  son verrou n'est pas remis.

**D5 — Régimes, tous énumérés** (pour une entrée enregistrée, sans erreur git) :

| Source | `locked` | `running` | Tâche ouverte, ou transcript propre introuvable | Issue |
|---|---|---|---|---|
| launch | oui ou non | oui | — | `kept-running` (inchangé) |
| launch | oui | non | oui | `kept-running` (inchangé ; nouveau `detail`) |
| launch | oui | non | non | **règles suivantes** : `kept-dirty` / `kept-ahead` / `removed` après unlock, ou `error` avec verrou remis (**changé**) |
| launch | non | non | — (non lu) | règles suivantes (inchangé) |
| refus | oui ou non | non | — (non lu) | règles suivantes, unlock si verrouillé (inchangé) |

La preuve 2 n'est cherchée **que** pour un agent `launch` verrouillé.

**D6 — Les `detail`.**

- `kept-running` + `running` → `agent en arrière-plan sans fin constatée`
  (inchangé) ;
- `kept-running`, tâche ouverte →
  `verrou du harnais : tâche d'arrière-plan sans fin constatée (<id>, …)`, avec
  les `id` des `tool_use` ouverts, chacun une seule fois ;
- `kept-running`, transcript propre introuvable →
  `verrou du harnais : transcript du sous-agent introuvable` ;
- `removed` après levée d'un verrou de lancement : la note
  `verrou du harnais levé : agent fini, aucune tâche d'arrière-plan ouverte`,
  suivie de `pid <N> mort` quand D3 le constate, et jointe aux autres notes
  (fichiers ignorés, branche) par `joinDetail` ;
- `error` après un `remove` en échec : D4.

La forme `verrou du harnais : agent vivant` disparaît : le verrou seul n'est
plus jamais le motif.

## Portée

> ⚠️ **Supersédé par SKILL-229** : l'entrée `backgroundOpen` de `decide()` n'existe plus — elle est remplacée par `openTasks` (nombre) et `ownTranscript` (booléen) ; le transcript propre est lu pour tout lancement, verrouillé ou non, et une tâche ouverte d'un agent fini sort `kept-orphan` ; seul un lancement verrouillé sans transcript propre reste `kept-running` (`specs/skill-229.md`, § Portée 2).

Dépôt `claude-config` (`~/.claude`).

- `tools/cloture/cloture.mjs` :
  - `porcelainEntries` / `findEntry` / `findWorktree` (lignes 289–322) : lire la
    raison du verrou et son PID **sur l'entrée interne** (`findEntry`, celle
    qu'utilise `processAgent`), sous deux champs : `lockReason` (la raison
    brute, `null` pour une ligne nue `locked` ou sans verrou) et `lockPid` (un
    nombre quand la raison contient `(pid N)`, `null` sinon). `findWorktree`
    rend `{ path, branch, locked, lockPid }`. Docblock mis à jour ;
  - nouvelle fonction **exportée** `openBackgroundTasks(text)` : pure. Elle
    prend le texte JSONL d'un transcript et rend la liste des `id` des tâches
    lancées sans fin constatée (D2), sans doublon, dans l'ordre d'apparition, ou
    `[]`. Elle réutilise `parseRecords`, `blocksOf`, `notificationTexts` et
    `isHandbackOf`, sans les recopier. La reconnaissance d'une notification à
    l'une des deux formes de D2 est écrite **une fois**. `endedAfter` n'en
    change pas : dans un transcript principal, la fin d'un agent arrive sous la
    forme `attachment` `queued_command`, qui ouvre son texte (constaté sur le
    transcript principal de cette conversation de maturation, 2026-10-25) ;
  - `readTranscripts` (ligne 400) : garder, en plus de `texts`, le texte de
    chaque transcript de sous-agent associé à son nom de fichier, pour que
    `verbAgents` retrouve le transcript propre de `agent-<id>`. Les autres
    usages de `texts` ne changent pas ;
  - `decide()` (ligne 327) : nouvelle entrée `backgroundOpen` (booléen). La
    règle 3 devient `running || (source === 'launch' && locked && backgroundOpen)`.
    Une entrée absente ou `undefined` vaut **`true`** : un appelant qui n'a pas
    fait la preuve 2 garde l'ancien comportement ;
  - `processAgent` : pour un agent `launch` dont l'entrée porte `locked`,
    calculer `backgroundOpen` à partir de son transcript propre (D2 ; `true`
    s'il est introuvable) avant `decide()`. Puis :
    - les `detail` de D6 ;
    - à l'étape 3 de D5 (ligne 584), l'unlock étendu à ce cas : la condition
      devient « l'entrée porte `locked` », puisque seul un verrou de refus ou
      un verrou de lancement levé par D1 arrive jusque-là. Le commentaire de
      l'étape (« Verrou résiduel d'un refus ») est mis à jour dans le même
      geste ;
    - à l'étape 4, la remise du verrou de D4 si `remove` échoue ;
  - `main(argv, deps)` : nouvelle dépendance injectable `deps.pidAlive(pid)`
    (booléen), sur le modèle de `deps.run` / `deps.fs`, et **transportée dans
    `ctx`** (ligne 891) jusqu'à `processAgent`. Son défaut applique D3.
- `commands/cloture.md` : la ligne `kept-running` du tableau du Volet 1
  (ligne 63) devient exactement
  `` | `kept-running` | Agent en cours : arrière-plan sans fin constatée, ou verrou du harnais avec une tâche d'arrière-plan encore ouverte : gardé | ``.
  Sous le tableau, ajouter une phrase : un verrou du harnais sur un agent fini,
  sans tâche d'arrière-plan ouverte, est levé, puis le worktree suit les règles
  `kept-dirty` / `kept-ahead` / `removed` ; si le retrait échoue, le verrou est
  remis et la ligne sort `error`. La Condition 2 (`kept-running` et `error`
  bloquent l'archivage) ne change pas.
- `specs/skill-176.md` (livrée, `shipped`) : un **bandeau de supersession**
  d'une ligne en tête de chacun des blocs supersédés, chaque bandeau nommant
  SKILL-197. Les blocs sont : le paragraphe **D3** (forme de l'entrée,
  `lockPid`), le paragraphe **D4** (règle 3), le paragraphe **D5** (point 3),
  la section **§ Portée** (sa ligne `findWorktree` rend `{ path, branch, locked }`)
  et la section **§ Tests** (f1, f2, b4, c4). Le texte de ces blocs n'est pas
  réécrit (`commands/mature.md`, § Étape 5, « Spec livrée = compte rendu
  daté »).
- `__tests__/cloture-coherence.test.js` : cas du § Tests. C'est le fichier de
  test existant de l'outil, aucun fichier neuf n'est créé.

Constat des porteurs (contrôle 1), rejouable depuis `~/.claude` :
`grep -rln "kept-running\|verrou du harnais\|source === 'launch' && locked\|agents vivants" --include=*.md --include=*.mjs --include=*.js . | grep -v node_modules | grep -v "^./projects"`.

- `specs/skill-186.md` (lignes 70 et 200) cite `kept-running` comme une issue
  qui bloque l'archivage. Ce ticket ne change pas ce sens : pas de retouche.
- `commands/sdd-run-ticket.md` (lignes 677–680) dit que le harnais « pose le
  même verrou sur ceux des agents vivants des sessions voisines », pour
  interdire de lire les entrées `locked` de `git worktree list` comme des
  restes de refus. La phrase reste vraie : un agent vivant est verrouillé. Ce
  ticket n'en fait pas la réciproque (« verrouillé donc vivant »), et la règle
  qu'elle porte ne change pas : pas de retouche.
- Aucun ticket `todo` ou `wip` ne cite `cloture` : SKILL-176, 186, 187 et 189
  sont `shipped` (`grep -l cloture specs/*.md | xargs grep -l "^status: \(todo\|wip\)"`
  ne rend rien).

## Hors-scope

> ⚠️ **Supersédé par SKILL-229** : la puce « Agents non verrouillés » — le transcript propre est désormais lu pour tout lancement, verrouillé ou non ; une tâche ouverte d'un agent fini non verrouillé sort `kept-orphan` (`specs/skill-229.md`, § Portée 2).

- **Agents non verrouillés.** Un agent `launch` sans verrou n'est pas examiné
  pour ses tâches d'arrière-plan (D5). Le harnais a lui-même levé son verrou,
  et ce ticket répond au cas d'un verrou resté posé.
- **Processus qui survivent à l'agent sans passer par `run_in_background`.**
  Cela couvre une commande détachée dans un `Bash` au premier plan (`cmd &`,
  `start`, `Start-Process`, `nohup`), un serveur lancé par `preview_start` ou
  `mcp__terminal__run_in_terminal`, et un `Monitor`. Le transcript ne les
  marque pas comme tâches d'arrière-plan, donc la preuve 2 ne les voit pas.
  Limite assumée. Le filet est l'invariant de D4 : si un tel processus tient le
  dossier, `remove` échoue, le verrou est remis, et la ligne sort `error`.
  Aucun cas constaté à ce jour.
- **Tâches lancées par la session principale, ou par un agent non isolé, avec
  le worktree d'un agent pour répertoire.** Elles ne sont pas dans le
  transcript propre de l'agent. Aucun cas constaté.
- **Une troisième forme de notification**, que le harnais introduirait plus
  tard. Elle ne serait pas reconnue : la tâche resterait ouverte et le
  worktree gardé, ce qui est le sens sûr (D1). Le `detail` nomme la tâche.
- **Le candidat mémoire** `candidate-agent-garde-running-apres-rapport.md` :
  c'est `/reflect` qui le traite, pas ce ticket.

## Tests

> ⚠️ **Supersédé par SKILL-217** : la moitié « fermée par son hand-back » de g13 est retirée ; g13 prouve désormais qu'un hand-back ne ferme pas une tâche `Agent`.

> ⚠️ **Supersédé par SKILL-229** : b4 et b4b ne passent plus `backgroundOpen`, qui n'existe plus — b4 rend `kept-orphan` pour un lancement verrouillé à tâche ouverte, b4b passe `ownTranscript: true` et `openTasks: 0` ; c15 sort `kept-orphan` (`specs/skill-229.md`, § Tests).

Dans `__tests__/cloture-coherence.test.js`, sur ses helpers existants
(`launchFg`, `launchBg`, `writeTranscript` avec son option `subagents`, `play`,
`mkRepo`, `addAgent`).

**Helpers.**

- Un helper fabrique un lancement de tâche en arrière-plan (enregistrement
  `assistant` avec un `tool_use` `run_in_background: true`, puis son
  `tool_result`).
- Deux helpers fabriquent sa fin, un par **forme réelle** de D2 :
  - forme `attachment` : enregistrement `type: "attachment"`,
    `attachment.type: "queued_command"`, `attachment.prompt` qui s'ouvre sur
    `<task-notification>` ;
  - forme `user` : enregistrement `type: "user"`, `message.content` en chaîne,
    qui s'ouvre sur `[SYSTEM NOTIFICATION - NOT USER INPUT]`, suivi d'un
    paragraphe, puis de `<task-notification>` en début de ligne.
- `play` injecte par défaut `pidAlive: () => true`, pour qu'aucun test ne
  dépende de la table de processus de la machine.

**`findWorktree`**

- f1 (révisé) — l'objet attendu gagne `lockPid: null` (entrée non
  verrouillée) ;
- f2 (révisé) — `locked claude agent agent-x (pid 70400)` → `locked: true`,
  `lockPid: 70400` ; ligne nue `locked` → `locked: true`, `lockPid: null`.

**`openBackgroundTasks`**

- g1 — tâche suivie de sa fin, forme `attachment` → `[]` ;
- g2 — tâche suivie de sa fin, forme `user` avec préambule → `[]` ;
- g3 — tâche sans fin → `[<id>]` ;
- g4 — deux tâches, une seule terminée → l'`id` de l'autre seulement ;
- g5 — statuts `completed`, `failed`, `killed` et `stopped` : une fin ; statut
  `running` : pas une fin, la tâche reste ouverte ;
- g6 — la notification n'existe que dans un bloc `tool_result` (un `Bash` qui
  affiche un transcript) → la tâche reste ouverte ;
- g7 — la notification est citée en milieu d'un texte qui ne s'ouvre ni sur
  elle ni sur le préambule → la tâche reste ouverte ;
- g8 — une notification-sosie dans un enregistrement `assistant` (texte qui
  s'ouvre sur `<task-notification>` et porte le bon `<tool-use-id>`) → la tâche
  reste ouverte ;
- g9 — `tool_use` et notification recopiés en plus dans des enregistrements
  `api-request-blob` : la recopie d'une notification n'est pas une fin, et une
  tâche ouverte recopiée n'apparaît qu'une fois dans le résultat ;
- g10 — `tool_use` sans `run_in_background`, ou avec `false` → ignoré ;
- g11 — `tool_use` `run_in_background: true` dont le `tool_result` porte
  `is_error: true` → pas une tâche, `[]` ;
- g12 — une notification dont le `<tool-use-id>` vaut l'`id` d'une autre tâche
  ne ferme pas celle-ci ;
- g13 — tâche `Agent` en arrière-plan fermée par son hand-back
  (`isHandbackOf`) → `[]` ; sans hand-back ni notification → ouverte ;
- g14 — **gabarit réel** : trois enregistrements reproduits, champ pour champ
  (texte de notification raccourci, chemins anonymisés), sur les formes réelles
  de DECK-PAGE-108 (§ Problème) : un `attachment` `queued_command`, un `user`
  avec préambule, un `api-request-blob`. Les trois tâches → `[]`.

**`decide`**

- b4 (révisé) — `running` → `kept-running`, même propre et même non verrouillé ;
  launch verrouillé avec `backgroundOpen: true` → `kept-running` ; launch
  verrouillé avec `backgroundOpen: false` → `removed` ; launch verrouillé sans
  `backgroundOpen` → `kept-running` ; refus verrouillé et propre → `removed`
  (inchangé) ; launch **non** verrouillé avec `backgroundOpen: true` →
  `removed` ;
- b4b — launch verrouillé, `backgroundOpen: false`, `dirty` → `kept-dirty` ;
  `ahead: 2` → `kept-ahead`.

**`main agents` (dépôt temporaire)**

- c4 (révisé) — refus verrouillé et propre : déverrouillé et retiré
  (inchangé). Lancement au premier plan verrouillé, avec un transcript propre
  `agent-c4l` dont l'unique tâche a sa fin (forme `user`) : `issue: removed`,
  `branch: deleted`, absent de `git worktree list`, et `detail` contient
  `verrou du harnais levé` ;
- c15 — lancement verrouillé, transcript propre avec une tâche sans fin :
  `kept-running`, `detail` nomme l'`id` du `tool_use`, et l'entrée reste dans
  `git worktree list` **et** verrouillée ;
- c16 — lancement verrouillé sans transcript propre (aucun
  `subagents/agent-c16.jsonl`) : `kept-running`, `detail` contient
  `transcript du sous-agent introuvable` ;
- c17 — lancement verrouillé, fini, sans tâche ouverte, mais un fichier
  modifié : `kept-dirty`, et l'entrée reste **verrouillée** ;
- c18 — PID : verrou `(pid 4242)` levé, avec `deps.pidAlive` qui rend `false`
  → `detail` contient `pid 4242 mort` ; avec `pidAlive` qui rend `true` →
  `detail` ne contient pas `pid` ;
- c19 — `remove` en échec après l'unlock (un `deps.run` qui fait échouer
  `worktree remove` et laisse passer le reste) : `issue: error`, l'entrée reste
  dans `git worktree list`, **verrouillée avec sa raison d'origine**, et
  `detail` contient `verrou remis` ;
- c14 (inchangé, doit rester vert) — un agent vu en arrière-plan sans fin
  reste `kept-running`.

**Prose**

- p1 — la ligne `kept-running` du tableau du Volet 1 de `commands/cloture.md`
  est exactement celle du § Portée : comparaison de la ligne entière, après
  normalisation des fins de ligne ;
- p2 — `tools/cloture/cloture.mjs` ne contient plus la chaîne
  `verrou du harnais : agent vivant`.

**Mutations-témoins, rejouées.**

- Remettre la règle 3 de `decide()` à `running || (source === 'launch' && locked)`
  fait rougir b4 (le cas `backgroundOpen: false` rend `kept-running`) et c4.
- Retirer la forme `user` de la reconnaissance fait rougir g2, g14 et c4.
- Compter `running` comme statut terminal fait rougir g5.
- Supprimer la remise du verrou fait rougir c19.

Restaurer par **Edit inverse**, jamais par `git checkout` : il effacerait
l'édition non commitée.

## Vérification

Depuis le worktree de l'implémenteur (`node_modules/` est gitignoré dans ce
dépôt : `npm install` d'abord, voir le `CLAUDE.md` global) :

```bash
npx vitest run __tests__/cloture-coherence.test.js
npm test
```

Puis rejouer la preuve 2 sur le transcript réel de DECK-PAGE-108, **en lecture
seule** et avec le module **du worktree** (le `cloture.mjs` du checkout
principal est encore l'ancien avant `/send`). Le worktree de l'implémenteur
est le `worktreePath` que `preflight resolve --ticket SKILL-197` rend. Depuis
sa racine :

```bash
node --input-type=module -e "import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { openBackgroundTasks } from './tools/cloture/cloture.mjs'; const f = path.join(os.homedir(), '.claude/projects/D--whereismycard--claude-worktrees-cicd-git-hooks-plan-1f3b11/f36f9f5b-4be5-4739-805a-72bec37c7095/subagents/agent-a680dc87a5bf96200.jsonl'); console.log(JSON.stringify(openBackgroundTasks(fs.readFileSync(f, 'utf8'))))"
```

Attendu : `[]`. Avec l'ancienne reconnaissance (forme ouvrante seule), le
résultat aurait été `["toolu_015KxZNPPAe43FMLdebZRjiY","toolu_011LJxuwv7ApcLYXoZMvKnBG"]`.
Si le fichier a disparu, le dire au lieu de conclure. Le verbe `agents` n'est
**pas** rejoué sur whereismycard : l'entrée `agent-a680dc87a5bf96200` n'existe
plus, et ce verbe agit sur tous les agents de la session.

## Challenge

Dosage : cas 2, deux challengers vierges (archi, sceptique), 2026-10-25.
Objections fusionnées sous une numérotation unique. Aucune n'était un choix
produit (« À trancher ») ; deux portaient un coût assumé (« À regarder »).
Toutes ont été décidées en **préco non contestée**.

**À regarder**

- 9 — Une tâche `Agent` lancée en arrière-plan par un sous-agent n'a pas
  toujours de fin visible dans son transcript propre (un cas cité sans
  `<tool-use-id>` ni hand-back). **Révisée** : `Agent` compte comme tâche, et
  sa fin est la notification ou son hand-back (D2, g13). Coût : un agent isolé
  qui a lui-même lancé des agents en arrière-plan, sans fin visible, reste
  `kept-running`. C'est le sens sûr, et le `detail` le nomme.
- 11 — Les processus détachés sans `run_in_background` (`&`, `Start-Process`,
  `preview_start`, terminal, `Monitor`) échappent à la preuve 2. **Révisée** :
  nommés au § Hors-scope comme limite assumée. Le filet est la remise du verrou
  si `remove` échoue (D4, c19).

**Le reste**

- 1 — La reconnaissance « la notification ouvre le texte » ratait la forme
  `user` avec préambule, celle de 2 fins sur 3 du cas de référence. **Révisée**
  (D2, g2, g14, rejouée en § Vérification).
- 2 — Le § Problème disait la forme réelle constatée sur un seul exemple, le
  seul de forme ouvrante. **Révisée** (§ Problème, les trois tâches et leurs
  deux formes).
- 3 — Aucun test sur la forme avec préambule, et l'ancien g6 figeait le
  comportement faux. **Révisée** (g2, g7 recadré, g14).
- 4 — Les formes `attachment` et `user` n'étaient pas départagées. **Révisée**
  (deux helpers, g1, g2).
- 5 — `stopped` n'était pas listé, et `running` aurait compté comme une fin.
  **Révisée** (liste fermée de statuts terminaux, g5).
- 6 — Un lancement en échec n'aurait jamais de notification, donc un
  `kept-running` éternel. **Révisée** (`is_error: true` n'est pas une tâche,
  g11).
- 7 — Les recopies `api-request-blob` donnaient des doublons ou de fausses fins.
  **Révisée** (types d'enregistrement fermés, dédoublonnage, g9).
- 8 — Une notification-sosie dans un message d'assistant fermait une tâche
  vivante. **Révisée** (fins lues dans `user`/`attachment` seulement, g8).
- 10 — « Rien n'est déverrouillé sans être retiré » était faux si `remove`
  échouait après l'unlock. **Révisée** (verrou remis, D4, c19).
- 12 — f1 compare par `toEqual` et rougit avec `lockPid`. **Révisée** (f1
  listé comme révisé).
- 13 — Les bandeaux de SKILL-176 omettaient D3, la ligne `findWorktree` de sa
  § Portée, et f2. **Révisée** (§ Portée).
- 14 — `pidAlive` n'atteignait pas `processAgent`, et `lockPid` manquait sur
  l'entrée interne. **Révisée** (`ctx`, `findEntry`).
- 15 — La vérification lançait le `cloture.mjs` du checkout principal, encore
  l'ancien code. **Révisée** (module du worktree).
- 16 — Le rejeu sur whereismycard était caduc : l'entrée `a680…` a disparu,
  constaté. **Révisée** (rejeu en lecture seule sur le transcript).
- 17 — Le verbe `agents` agit sur tous les agents de la session. **Révisée**
  (le verbe n'est plus rejoué).
- 18 — La prémisse « PID de la session » n'était pas constatée. **Révisée** :
  constatée avec un agent jetable (pid 35976 = `claude.exe` de la session), et
  le moyen est cité (§ Problème, D3).
- 19 — Le défaut réel `process.kill` tournait dans la suite. **Révisée**
  (`play` injecte `pidAlive`).
- 20 — `commands/sdd-run-ticket.md` porte encore « le harnais pose le même
  verrou sur ceux des agents vivants ». **Défendue** : la phrase reste vraie, ce
  ticket ne pose pas la réciproque, et la règle qu'elle porte ne change pas
  (§ Portée, porteurs).
- 21 — L'assertion p1 était floue. **Révisée** (ligne exacte au § Portée,
  comparaison entière).
- 22 — D5 ne distinguait pas « forme non reconnue » de « tâche ouverte ».
  **Révisée** : les deux mènent sciemment à `kept-running` (D1, « dans le
  doute ») ; le cas est nommé au § Hors-scope.

## Escalades (D10)

### E1 (finding 1) — la fermeture d'une tâche `Agent` par son hand-back repose sur un écho qui n'existe pas dans un transcript de sous-agent
→ Traitée par SKILL-217 (2026-11-01).

- **Finding** : n° 1 du registre de revue (2026-10-25), type E1.
- **Ce que la gate a trouvé.** D2 prescrit, pour une tâche `Agent` lancée en
  arrière-plan, une fin par « son hand-back : `isHandbackOf` avec l'`agentId`
  que rend l'écho du lancement ». Le code la suit à la lettre : dans
  `tools/cloture/cloture.mjs`, `openBackgroundTasks` remplit la table
  `agentIdOf` depuis `rec.toolUseResult.agentId`. Mais dans un transcript de
  sous-agent, un `tool_result` d'`Agent` n'a jamais de `toolUseResult`. Sur
  `~/.claude/projects/*/*/subagents/*.jsonl`, le relecteur compte 23
  `tool_result` d'`Agent`, dont 0 avec `toolUseResult`. L'`agentId` n'existe
  que dans le **texte** du résultat (« agentId: a120fbb381491ef35 »,
  `…/subagents/agent-ab9b5e60a803bf450.jsonl` l.53). La branche hand-back ne
  s'exécute donc jamais sur un transcript réel. g13 n'est vert que parce que
  le helper `bgTask` lui fabrique cet écho.
- **Mesure du correcteur**, en lecture seule, sur les 4 712 transcripts de
  sous-agents : **0** enregistrement `attachment` portant
  `origin.handback === true`, et **1 seul** `tool_use` `Agent` avec
  `run_in_background: true`. C'est celui du finding : son `tool-use-id`
  `toolu_01JDT7MnSV9otwgk1SbaNUdk` n'apparaît qu'au lancement (l.52) et à son
  résultat (l.53), sans notification ni hand-back.
- **Pourquoi l'implémenteur ne pouvait pas le corriger.** Chacune des deux
  corrections contredit une clause de la spec :
  - retirer la branche contredit la puce hand-back de D2 et la moitié
    « fermée par son hand-back » de g13 ;
  - lire l'`agentId` dans le texte du `tool_result` contredit la clause de D2
    « Le **texte** du `tool_result` n'est pas lu, car sa forme varie ».

  Les deux reviennent à changer le *quoi*.
- **Issues possibles, non tranchées.**
  - (a) Retirer la fermeture par hand-back (code `agentIdOf` et branche
    `isHandbackOf` d'`openBackgroundTasks`), retirer la moitié hand-back de
    g13, et amender D2 en conséquence. Une tâche `Agent` ne se ferme alors que
    par sa notification. C'est la recommandation du correcteur : la mesure
    ci-dessus ne montre aucun cas réel que la branche fermerait.
  - (b) Lire l'`agentId` dans le texte du `tool_result` (ligne
    `agentId: <hex>`) et amender la clause « le texte n'est pas lu ». Même
    ainsi, la mesure ne montre aucun hand-back à apparier : la branche
    resterait sans déclenchement réel.
  - (c) Garder l'état actuel : le sens reste sûr (worktree gardé), mais le code
    est mort et g13 garantit un cas qu'aucun transcript ne produit.

  Dans les trois cas, une tâche `Agent` en arrière-plan sans notification reste
  `kept-running`. C'est le coût déjà assumé au § Challenge, item 9.
- **Diagnostic de méthode : 7.** La clause de D2 énonce le comportement d'une
  dépendance tierce, la forme du transcript du harnais, sans citer le moyen de
  le constater. Le contrôle 7 l'aurait attrapée : la forme de l'écho n'a pas
  été constatée dans un transcript de sous-agent, alors que ce l'était pour les
  notifications (§ Problème).
