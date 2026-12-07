# /cloture — Clôturer une conversation puis l'archiver

Joué **à la main** par l'utilisateur, juste avant d'archiver une conversation
dans l'app (SKILL-176). Aucun événement ne le déclenche, et il ne dépend d'aucun
autre skill : ni de `/send`, ni de la fin d'une passe `/sdd-run-lot`.

Trois volets, **dans cet ordre** : agents, oublis, frictions. Puis un récap
final en texte, un bloc par volet, puis l'archivage (SKILL-186).

- ⛔ Ce skill archive la conversation **en dernier geste, quand le récap est
  propre** (§ Archivage). Sinon il nomme ce qui bloque, et archiver reste ton
  geste, dans l'app, une fois le récap lu.
- ⛔ Il ne commite, ne pousse et ne stashe **rien**. Chaque geste destructeur
  est nommé ici : le retrait des worktrees d'agents propres et finis de cette
  conversation, fait par l'outil au volet 1 ; l'arrêt, par `TaskStop`, des
  tâches d'arrière-plan restées ouvertes des agents finis de la conversation
  (lignes `kept-orphan`), au volet 1 aussi ; et l'archivage, par lequel l'app
  nettoie le worktree de la session.
- L'invocation de `/cloture` **vaut accord** pour ce retrait et pour cet arrêt :
  pas de confirmation nom par nom (à la différence de `/worktree-clean`, qui
  traite aussi des worktrees qu'il ne connaît pas). Elle vaut accord pour
  l'archivage **seulement quand tu as tapé la commande toi-même** (§ Archivage).

---

## Étape 0 — Résoudre l'outil et le dépôt de la session

L'outil se résout par `homedir()`, jamais par un tilde (PowerShell ne l'expanse
pas dans un argument), et `--repo` est la racine de la session, `git rev-parse
--show-toplevel`.

⛔ **Chaque bloc ci-dessous pose lui-même `CLOTURE` et `REPO`**, et se joue
**en un seul appel** du Bash tool : chaque appel repart d'un shell neuf, une
variable posée dans un appel précédent n'existe plus. Un bloc découpé, ou
joué sans ses deux premières lignes, lance `node "" agents --repo ""`, qui
sort en code 0 sans rien écrire — exactement la sortie d'une conversation
sans agent.

L'outil lit les **transcripts** de la conversation, jamais ta mémoire : le
contexte a pu être compacté, les transcripts gardent tout. Il trouve le
transcript principal par la variable d'environnement `CLAUDE_CODE_SESSION_ID`,
sous `$HOME/.claude/projects`, puis ceux des sous-agents (dossier `subagents/`
voisin). Il écrit sur stderr la ligne `transcript lu : …` — recopie-la dans le
récap : une conversation reprise peut avoir changé d'identifiant de session, et
c'est ce chemin qui rend l'écart visible.

**Charger les outils, une fois, avant le volet 1.** Un **seul** `ToolSearch`,
joué avant le bloc du volet 1, charge les quatre outils différés dont le skill a
besoin — `TaskStop` pour le volet 1, les trois outils de l'app pour le
§ Archivage :
`select:mcp__ccd_session_mgmt__archive_session,mcp__ccd_session_mgmt__list_sessions,mcp__ccd_session_mgmt__get_session,TaskStop`.
Il se joue même quand la condition 1 du § Archivage n'est pas remplie : charger
un outil n'archive rien. Un outil que ce `ToolSearch` ne rend pas est absent :
pour `TaskStop`, les lignes `kept-orphan` restent en l'état et bloquent ; pour
les outils de l'app, c'est le cas « outil absent » du § Archivage.

---

## Volet 1 — Agents

```bash
CLOTURE="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','cloture','cloture.mjs'))")"
REPO="$(git rev-parse --show-toplevel)"
node "$CLOTURE" agents --repo "$REPO"
```

Une ligne JSON par agent lancé avec `isolation: "worktree"` dans cette
conversation : `{ agent, source, path, issue, branch, detail }`, plus `tasks`
sur une ligne `kept-orphan`. L'outil a **déjà agi** quand tu lis la sortie ; ton
rôle est de la rapporter, pas de la rejouer — hors la seconde passe qui suit un
`TaskStop`, ci-dessous.

| `issue` | Ce que ça veut dire |
|---|---|
| `removed` | Propre, fini, rien hors de `main` : worktree retiré |
| `kept-running` | Agent en cours : arrière-plan sans fin constatée, ou transcript propre introuvable : gardé |
| `kept-orphan` | Agent fini dont une tâche d'arrière-plan reste ouverte (ids dans `tasks`, chaque tâche nommée dans `detail`) : gardé, à arrêter par `TaskStop` |
| `kept-dirty` | Modifications non commitées : gardé |
| `kept-ahead` | Commits absents de `main` : gardé |
| `not-registered` | Dossier présent mais inconnu de `git worktree list` (pour un lancement : son dossier résiduel porte un fichier) : à confier à `/worktree-clean` |
| `absent` | Plus de worktree ; sa branche est supprimée si elle est dans `main` ; un dossier résiduel sans fichier est retiré, et `detail` le dit |
| `error` | Échec sur cet agent, motif dans `detail` ; les autres ont été traités |

Un verrou du harnais sur un agent fini, sans tâche d'arrière-plan ouverte, est
levé, puis le worktree suit les règles `kept-dirty` / `kept-ahead` / `removed` ;
si le retrait échoue et que l'entrée reste dans `git worktree list`, le verrou
est remis et la ligne sort `error`.

Un **retrait à moitié** — `git worktree remove` échoue, mais git a déjà
désenregistré le worktree et vidé ses fichiers, le dossier restant tenu par un
process — n'est pas cet échec : le dossier résiduel est retiré s'il ne contient
aucun fichier, et la ligne sort `removed`. S'il porte un fichier, rien n'est
supprimé et la ligne sort `error`. Vide mais impossible à supprimer, la ligne
ne change pas d'issue : `detail` dit « dossier résiduel vide non supprimé ».

**Tâches orphelines (`kept-orphan`).** Une tâche lancée en arrière-plan par un
agent fini lui survit et tient son worktree. La conduite, dans cet ordre :

1. pour chaque ligne `kept-orphan`, appeler `TaskStop` sur chaque id de son
   champ `tasks` (outil chargé à l'Étape 0) ;
2. puis, toutes les lignes traitées, **rejouer le bloc du volet 1 une fois**, en
   entier : l'agent dont les tâches sont closes sort alors `removed` ou `absent`.

La seconde passe ne fait foi que pour un agent sorti `kept-orphan` à la première
passe. Pour tout autre agent, la première passe fait foi : rejoué, un agent déjà
retiré ressort `absent`, et un échec partiel (`removed` avec `branch: kept`) y
disparaîtrait.

Un refus ou un échec de `TaskStop` se cite dans le récap, avec son motif ; ne
rejoue rien d'autre, et ne cherche aucun autre moyen d'arrêter la tâche. Une
tâche dont l'id est illisible (`detail`) ne s'arrête pas ainsi. Après la seconde
passe, une ligne encore `kept-orphan` bloque (§ Archivage). Les tâches
d'arrière-plan de la session elle-même (un serveur lancé par l'utilisateur) ne
sont jamais arrêtées par ce skill.

`branch` vaut `deleted`, `kept` ou `none`. `issue: removed` avec `branch: kept`
est un **échec partiel** : le worktree est parti, la branche est restée — le
motif est dans `detail`. Les fichiers ignorés partis avec un worktree retiré
sont nommés dans `detail` ; cite-les.

Stdout vide, code 0 **et** la ligne `transcript lu : …` sur stderr : la
conversation n'a lancé aucun agent isolé. Sans cette ligne, l'outil n'a pas
tourné (chemin vide, bloc découpé) : ne conclus rien, rejoue le bloc entier.

**Code 2.** Argument invalide, ou transcript introuvable — `CLAUDE_CODE_SESSION_ID`
absent de l'environnement, ou aucun `.jsonl` à ce nom. Le volet **s'arrête** en
citant le motif rendu sur stderr, sans deviner : ne reconstruis pas la liste
des agents de mémoire, ne retire rien à la main. Passe aux volets 2 et 3, qui
jouent quand même.

---

## Volet 2 — Oublis

```bash
CLOTURE="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','cloture','cloture.mjs'))")"
REPO="$(git rev-parse --show-toplevel)"
node "$CLOTURE" roots --repo "$REPO"
```

Une ligne JSON par dépôt touché par la conversation :
`{ path, shared, branch, ahead, status }`. La liste vient de l'outil — le dépôt
de la session, son checkout principal, et chaque `targetRoot` / `worktreePath`
rendu par une commande `preflight.mjs resolve` du transcript —, jamais d'une
fouille du transcript par toi. Ce verbe ne modifie rien.

Pour chaque dépôt :

- `status` non vide → affiche ses lignes ;
- `branch` autre que `main` et `ahead` supérieur à 0 → « N commit(s) absents de
  `main` », avec le geste à jouer : `/send` depuis ce dépôt ;
- `shared: true` — un checkout **partagé** (le checkout principal,
  `$HOME/.claude`, tout dépôt sur `main`) peut porter les fichiers d'une session
  voisine, ou un bruit permanent (`?? .claude.json`, `?? file-history/`,
  `?? hooks/` dans `$HOME/.claude`). Ses lignes sont présentées
  **« à vérifier »**, jamais comme des oublis de cette conversation.

Ce volet constate, il ne corrige rien : aucun commit, aucun push, aucun stash.

Code 2 pour le même motif qu'au volet 1 : dis que les dépôts cross-repo n'ont
pas été lus — ils viennent du transcript. Les deux dépôts qui n'en dépendent
pas se lisent quand même : le dépôt de la session et son **checkout
principal** (première entrée de `git worktree list --porcelain`), ce dernier
« à vérifier » comme tout checkout partagé :

```bash
REPO="$(git rev-parse --show-toplevel)"
PRINCIPAL="$(git -C "$REPO" worktree list --porcelain | sed -n '1s/^worktree //p')"
for R in "$REPO" "$PRINCIPAL"; do
  echo "== $R ($(git -C "$R" rev-parse --abbrev-ref HEAD))"
  git -C "$R" status --porcelain
  git -C "$R" rev-list main..HEAD --count
  [ "$PRINCIPAL" = "$REPO" ] && break
done
```

---

## Volet 3 — Frictions

Joue la capture de candidats sur **cette conversation**, telle que la décrit le
`CLAUDE.md` global, § Mémoire (le palier « candidat » et le routage
`project` / `global`). Lis-la là : ce skill ne la recopie pas.

Rends la liste des candidats écrits (chemin et une ligne chacun), ou
**« aucune friction »** si la conversation n'en porte pas.

---

## Récap final

En texte, un bloc par volet, dans l'ordre :

1. **Agents** — le transcript lu (`transcript lu : …`), puis une ligne par agent
   (`agent` · `issue` · `branch` · `detail` s'il n'est pas vide), ou le motif de
   l'arrêt ; les `TaskStop` joués et leurs refus, et l'issue de la seconde
   passe s'il y en a eu une.
2. **Oublis** — les dépôts à `status` non vide ou à commits hors de `main`, avec
   leur geste ; les checkouts partagés sous l'intitulé « à vérifier ».
3. **Frictions** — les candidats écrits, ou « aucune friction ».

Puis termine comme le prescrit le § Archivage.

---

## Archivage

Dernier geste du skill, **après** le récap écrit en entier : archiver la
conversation **courante** avec l'outil de l'app de bureau,
`mcp__ccd_session_mgmt__archive_session` (outil différé : il se charge par
`ToolSearch`). L'archivage arrête le processus et **nettoie le worktree** de la
session — aucun paramètre ne le garde ; la session se rouvre depuis la liste des
archivées. Il emporte aussi les sessions annexes qui partagent ce worktree ou qui
sont finies.

**Condition 1 — la commande est tapée.** L'outil exige un accord explicite de
l'utilisateur pour archiver cette session : ta commande `/cloture` tapée dans ton
message le vaut. Ce skill est aussi invocable par le modèle ; quand il l'a été
par le modèle ou par un autre skill, et non tapé dans le message de l'utilisateur,
il joue ses trois volets et son récap mais **n'appelle pas** l'outil, et termine
par l'invitation du cas « non propre ».

**Avant la condition 2 — les outils sont chargés.** Les trois outils de l'app
l'ont été à l'Étape 0, avant le volet 1, par le `ToolSearch` unique
`select:mcp__ccd_session_mgmt__archive_session,mcp__ccd_session_mgmt__list_sessions,mcp__ccd_session_mgmt__get_session,TaskStop`
— donc **avant** d'évaluer la condition 2 et d'écrire le récap. Ne le rejoue
pas. S'ils manquent (terminal `claude`, hors de l'app de bureau), c'est le cas
« outil absent » ci-dessous : le constat des sessions annexes ne peut pas se
faire, et ce n'est pas un blocage. Le récap se joue quand même, nomme les
blocages qu'il a pu lire, et termine par l'invitation de ce cas, sans appel.

**Condition 2 — le récap est propre.** Le prédicat est fermé, lu sur les sorties
des volets 1 et 2 et sur deux constats faits ici, jamais sur un jugement.
**Bloquent l'archivage** :

- volet 1 : une ligne d'`issue` `kept-running`, `kept-orphan`, `kept-dirty`,
  `kept-ahead`, `not-registered` ou `error` — chaque agent se lit sur la passe
  qui fait foi pour lui : la première passe fait foi, sauf pour un agent
  sorti `kept-orphan` à la première, lu sur la seconde (§ Volet 1) ; une ligne
  `issue: removed` avec `branch: kept` (échec partiel) ; un code 2 ; **l'absence de la ligne `transcript lu : …`** sur
  stderr (l'outil n'a pas tourné). `removed` (avec `branch: deleted` ou `none`)
  et `absent` ne bloquent pas, y compris quand `detail` dit « dossier résiduel
  vide non supprimé » (rien n'y est à perdre) ;
- volet 2 : un dépôt **non partagé** (`shared: false`) à `status` non vide, à
  `ahead` supérieur à 0, ou à `status` ou `ahead` valant `null` (l'outil rend
  `null` quand `git status` ou `git rev-list main..HEAD` échoue : l'état n'a pas
  été lu) ; un code 2 ; un stdout vide (le dépôt de la session est toujours
  listé : vide veut dire que l'outil n'a pas tourné) ;
- **fichiers ignorés du worktree de la session qui seraient perdus** : une ligne
  d'`issue` `lost` ou `error` (nommée dans le récap avec son `detail`), un code non
  nul, ou l'absence de la ligne `ignorés lus : …` sur stderr (l'outil n'a pas
  tourné, ou `git status` a échoué). `regenerable`, `suivi-copy`, `link` et
  `identical` ne bloquent pas : la cible d'un lien survit au retrait, un fichier
  identique à celui du checkout principal y reste, un artefact régénérable
  (`.next/`, `*.tsbuildinfo`, `next-env.d.ts`) se refait, une copie de
  `.claude/suivi/` est un instantané figé à la création du worktree (`/suivi`
  n'écrit que dans le checkout principal, où vit la version vivante). Ce contrôle ne vise que le
  **worktree** de la session : si l'entrée du volet 2 dont `path` est `REPO` vaut
  `shared: true`, ne joue pas ce contrôle — l'archivage ne nettoie pas un checkout
  partagé, et ses fichiers ignorés (`.credentials.json` de `$HOME/.claude`,
  `.env.local` ou `.next/` d'un checkout principal) ne partent donc pas. Sinon :

```bash
CLOTURE="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','cloture','cloture.mjs'))")"
REPO="$(git rev-parse --show-toplevel)"
node "$CLOTURE" ignores --repo "$REPO"
```

  Une ligne JSON par entrée ignorée, `{ path, issue, detail }`. Stdout vide avec la
  ligne `ignorés lus : …` : rien d'ignoré, rien ne bloque ;
- **sessions annexes** : une session liée non archivée que l'archivage
  emporterait. Elles se lisent avec `mcp__ccd_session_mgmt__get_session` et
  `mcp__ccd_session_mgmt__list_sessions` (chargés par le `ToolSearch` ci-dessus) :
  - `get_session` sur `"self"` donne le `sessionId` et le `worktreePath` de la
    session courante. Une session sans `worktreePath` n'a pas de worktree propre :
    elle n'en emporte aucun à l'archivage ;
  - `list_sessions` avec `linked: true` et une `limit` d'au moins 200 (la
    limite par défaut est 20) rend la famille liée entière ;
  - **bloque** une ligne non archivée qui est **descendante** : son `startedBy`
    vaut le `sessionId` courant, ou celui d'une ligne déjà retenue comme
    descendante, de proche en proche ; ou, si la session courante a un `worktreePath`,
    qui partage le worktree de la session courante : son `cwd` est égal au
    `worktreePath` courant, à la casse et aux séparateurs près. L'archivage
    l'emporterait avec son worktree sans qu'aucun volet ait lu son état ; sans
    `worktreePath`, seules les descendantes bloquent ;
  - **ne bloque pas** toute autre ligne de la famille : la mère, les sœurs et
    leurs descendantes qui ne sont pas des descendantes de la session courante,
    sauf, quand la session courante a un `worktreePath`, celles qui tournent dans
    ce worktree. Le récap les nomme sur une
    ligne informative, « famille liée, non emportée par l'archivage : … », avec un
    lien par session ;
  - L'outil étant chargé, un appel `get_session` ou `list_sessions` en échec, ou
    une réponse que tu ne sais pas lire, bloque aussi (l'état n'a pas été lu) ; un
    outil absent n'est pas ce cas (§ Outil absent).

Les lignes d'un checkout **partagé** (`shared: true`, présentées « à vérifier »)
**ne bloquent pas** : l'archivage nettoie le worktree de la session, jamais un
checkout partagé, et `$HOME/.claude` porte un bruit permanent qui empêcherait
sinon tout archivage. Le volet 3 ne bloque jamais : ses candidats sont écrits hors
du worktree de la session.

**Pourquoi ces blocages, en deux parties.** (1) L'archivage nettoie le worktree
de la session et celui des sessions annexes : un worktree sale, en avance sur
`main`, porteur de fichiers ignorés qui seraient perdus ou non lu partirait avec
lui. (2) Le reste — un worktree d'agent gardé, un dépôt cross-repo non partagé
sale ou en avance — n'est pas détruit par l'archivage, mais la conversation est
le seul endroit qui dit où est ce travail et pourquoi il reste : l'archiver
avant de l'avoir réglé, c'est ranger la trace avec. Un travail gardé exprès pour un `/send` ultérieur
bloque donc, par choix : tu archives alors à la main.

### Récap propre — l'appel est le dernier geste

1. Les outils sont déjà chargés (Étape 0). Écris le récap en
   entier. Il annonce l'archivage et dit que l'app nettoie le worktree de la
   session, par exemple : « Récap propre : j'archive cette conversation ; l'app
   nettoie le worktree de la session. »
2. Appelle `mcp__ccd_session_mgmt__archive_session` avec `session_id: "self"` et
   `reason: "/cloture : récap propre"`.

Aucun texte n'est prévu après l'appel : la conversation s'arrête au résultat de
l'outil.

### Récap non propre — pas d'appel

La dernière phrase du récap nomme ce qui bloque (les lignes ci-dessus qui ont
tenu), et te dit de le régler puis d'archiver dans l'app, ou de relancer
`/cloture`.

### Outil absent ou refus — pas de second essai

Si `ToolSearch` ne rend pas l'outil (session hors de l'app de bureau, terminal
`claude`), ou si l'appel revient refusé (session encore au travail, épinglée,
affichée sans accord sur la carte de l'app, approbation déclinée), relaie le motif
rendu et termine par l'invitation : « archive-la dans l'app ». Ne rejoue pas
l'appel (pas de second essai), et ne tente aucun autre moyen d'archiver.
