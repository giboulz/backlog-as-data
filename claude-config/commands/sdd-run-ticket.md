# /sdd-run-ticket TICKET-ID — Lancer un sous-agent SDD sur un ticket maturé

Spawn un sous-agent en background qui implémente un ticket du backlog selon la
discipline SDD (spec → tests → code → vérif → commit), avec le modèle décidé
pendant la maturation. **Puis c'est TOI, l'orchestrateur, qui conduis la gate de
revue** : tu spawnes les relecteurs, tu constates l'état du worktree, tu confies
les findings bruts à un **correcteur neuf**, tu rédiges le registre et tu intègres.

⚠️ **Ce skill n'est pas « fire and forget ».** Il te coûte **trois allers-retours**
(implémenteur → relecteurs → correcteur) avant l'intégration. C'est le prix de
l'**attestation** : les preuves de la revue (nombre de relecteurs, `git status`,
registre) sont produites par toi, pas par l'entité qu'elles contrôlent. Assume ce
coût ou baisse le dosage (`review: none`) — mais ne raccourcis pas la boucle en
déléguant ces preuves au sous-agent.

**Pré-requis du backlog (backlog-as-data)** : le ticket est un fichier
`specs/*.md` avec un frontmatter `type: ticket` portant un bloc `exec:`
(`model` / `effort` / `matured`) — c'est-à-dire un ticket **maturé**
(`status: todo`). La source de vérité est ce **frontmatter**, jamais
`specs/backlog.md` (vue générée, verrouillée par sentinel).

**Pré-requis d'isolation (critique)** : le sous-agent est spawné avec
`isolation: "worktree"` → son worktree est créé **à partir de `main`**. Il ne
verra QUE ce qui est commité sur `main`. Donc le ticket **et** sa spec doivent
déjà être sur `main` avant le lancement. Un ticket maturé seulement dans un
worktree local (edit non commité, ou commit non envoyé) est **invisible** pour le
sous-agent. Le garde-fou de l'Étape 3.5 bloque ce cas.

**Pré-requis de repo (critique)** : le ticket n'appartient pas forcément au repo
de la **session**. La règle de propriété ([`specs/skill-01.md`](../specs/skill-01.md))
veut que le ticket s'ouvre là où vit son livrable — donc un ticket dont le livrable
est un skill global vit dans `claude-config`, même lancé depuis une session ouverte
ailleurs. Ça ne bascule **pas mécaniquement** en mode cross-repo : c'est le dépôt
git commun (`git dir`) de la racine cible et de la racine de session qui tranche
(Étape 1.2), pas le seul emplacement du ticket — une session qui travaille déjà
dans un worktree de `claude-config` reste en `same-repo`. Quand c'est
véritablement `cross-repo`, `isolation: "worktree"` est **inutilisable** : il
forke le repo de la session, pas celui du ticket. Le skill bascule alors en
**mode cross-repo** (Étape 1.2) : worktree monté à la main sur le repo cible,
agent spawné **sans** `isolation`. Tout le reste du skill — garde-fous, hooks,
revue, `/send` — doit alors viser le **repo cible**, jamais celui de la session.
C'est le mode de défaillance central : tout marche, mais dans le mauvais arbre.

**Portabilité** : ce skill est **générique**. Il ne connaît ni la stack ni les
garde-fous d'un projet donné — c'est le `CLAUDE.md` du projet qui fait foi, et le
sous-agent a pour consigne de le lire. Ne jamais réintroduire ici de fait
spécifique à un projet (stack, ORM, hébergeur, fichiers particuliers).

**Specs** : ce fichier est un artefact de `claude-config` — toute modification passe
par un ticket `SKILL-NN` dans [`specs/`](../specs/) (règle de propriété :
[`specs/skill-01.md`](../specs/skill-01.md)). La conception de la **gate de revue**
(contenu du mode d'emploi relecteur, barrière E1/E2/E3, dosage) est tracée dans
`specs/infra-31.md` **du repo whereismycard** — antérieure à cette règle, cf.
SKILL-01 § « Ce qui n'est PAS fait ». L'**inversion de l'appelant** (l'orchestrateur
spawne les relecteurs, pas l'implémenteur) est tracée dans
[`specs/skill-06.md`](../specs/skill-06.md).

---

## Arguments

`TICKET-ID` au format `SCOPE-NN` (ex. `ANALYTICS-02S`, `LANDING-06`). Sensible
à la casse — utiliser les majuscules comme dans le frontmatter.

`--repo <chemin>` — **optionnel**. Racine du repo qui possède le ticket, quand ce
n'est pas celui de la session (cf. « Pré-requis de repo » ci-dessus). Absent, le
skill résout le repo tout seul (Étape 1.1) et ne demande ce drapeau qu'en dernier
recours, en affichant le chemin à y mettre.

Si `TICKET-ID` est absent : **stopper**, afficher :
```
✗ Usage : /sdd-run-ticket TICKET-ID [--repo <chemin>] (ex. /sdd-run-ticket ANALYTICS-02S)
```

---

## Étape 0 — Prérequis (verdict DIFFÉRÉ à l'Étape 1.2)

Vérifier la branche courante — celle du repo de la **session** :

```bash
git rev-parse --abbrev-ref HEAD
```

- Si la branche **n'est pas** `main` : rien à signaler, continuer.
- Si la branche **est** `main` : ⚠️ **ne stoppe pas encore.** Retiens le constat et
  va à l'Étape 1 — le verdict dépend du repo auquel appartient le ticket, qui n'est
  pas encore connu à ce stade (D3, SKILL-09) :
  - ticket du repo de la **session** → l'Étape 1.2 stoppe, avec le message
    ci-dessous : le sous-agent forkerait ce main et ton `/send` final y
    fast-forwarderait depuis un checkout qui est déjà main ;
    ```
    ✗ Tu es sur main. Crée un worktree ou un branch dédié avant de lancer un agent SDD.
    ```
  - ticket d'un **autre** repo (mode cross-repo) → **non bloquant** : rien ne sera
    écrit dans le repo de la session, dont la branche n'a aucune influence sur la
    suite. Le garde-fou qui compte est alors l'assertion de branche sur le
    **worktree cible** (Étape 5.7), et lui seul.

⛔ Ne jamais transformer cette tolérance en « on ne vérifie plus rien » : en
cross-repo, la vérification n'est pas supprimée, elle est **déplacée** sur l'arbre
où l'agent va réellement écrire.

---

## Étape 1 — Résoudre le ticket via l'outil preflight

Toute la **mécanique déterministe** — trouver le fichier dont le frontmatter porte
`type: ticket` + `id: TICKET-ID` (⚠️ le nom du fichier n'est PAS déductible de
l'ID : `INFRA-08` vit dans `specs/infra-08-backlog-frontmatter-cli.md`), lire son
statut et son bloc `exec:`, trancher le mode, dériver le worktree, contrôler les
garde-fous — est faite par un **outil autonome**, `tools/sdd/preflight.mjs`
(propriété de `claude-config`). Le skill l'appelle **une fois** et lit les champs
du JSON ; il ne recalcule rien à la main.

```bash
PREFLIGHT="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd','preflight.mjs'))")"
SESSION_ROOT="$(git rev-parse --show-toplevel)"
node "$PREFLIGHT" resolve --ticket "<TICKET-ID>" --session-root "$SESSION_ROOT"
```

Si l'utilisateur a fourni le drapeau `--repo`, ajoute-le tel quel à la commande
(`--repo` suivi du chemin absolu) : l'outil ne cherchera **que** cette racine.

L'outil émet **un seul objet JSON** sur stdout, ou sort en **erreur avec un code
non nul** et un message que **lui-même** compose (racines scannées nommées,
drapeau `--repo`). En cas d'erreur : **relaie le message tel quel et stoppe** — il
dit la vérité sur ce qui a été scanné (une seule racine sous `--repo`, deux
racines — session + `$HOME/.claude` — sinon).

Champs lus du JSON, utilisés dans tout le reste du skill :

| Champ JSON | Rôle |
|---|---|
| `found` | `true` sur succès (un échec sort déjà en non-zéro) |
| `targetRoot` | racine du repo **qui possède le ticket** — voir `<racine_cible>` |
| `specPath` | la spec du ticket, **relative à `targetRoot`** — voir `<spec_path>` |
| `absoluteSpecPath` | chemin absolu de la spec (repris à l'Étape 6) |
| `status` | statut du cycle (Étape 1.5) |
| `model` / `effort` / `review` | bloc exec, lu indifféremment au niveau 0 ou sous `exec:` (Étape 2) |
| `mode` | `same-repo` \| `cross-repo` (Étape 1.2) |
| `source` | `session` \| `harness` \| `flag` — la racine où l'id a été trouvé (Étape 1.1) |
| `steps` | les fichiers d'étape de ce cycle, chemins relatifs à `$HOME/.claude` — contrôlés aux Étapes 4.5, 5.7 et 6.4.5, comptés à l'Étape 7 |
| `worktreePath` / `branch` | non nuls en cross-repo (Étape 4.5) |
| `guards.*` | garde-fous (Étapes 3.5, 4.5) |

**Substitutions résolues à cette étape** : `<racine_cible>` — le champ
`targetRoot` du JSON, la racine du repo **qui possède le ticket** (absolue) ;
toute commande `git` des étapes suivantes la vise, jamais le repo de la session.
`<spec_path>` — le champ `specPath` du JSON ; partout où il réapparaît plus bas
(Étapes 3, 6), c'est ce littéral, jamais retapé ni redéduit.

**Constat d'entrée — `/send` outillé (SKILL-233).** L'Étape 6.7 intègre par
`tools/flow/send.mjs`, qui refuse un dépôt dont le checkout principal ne porte
pas de `.claude/flow.json` avec `send`. Constate-le ici, avant toute mutation
(le statut `wip` de l'Étape 5.5) ; le script trouve lui-même le checkout
principal de `<racine_cible>` et ne joue rien d'autre :

```bash
cd "<racine_cible>" && node "$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','flow','send.mjs'))")" --check-config
```

Code non nul → **anomalie** : STOP, rien n'est muté, sortie relayée telle
quelle — sur `10`, elle nomme le fichier à créer et le commit à jouer sur `main`.

---

## Étape 1.1 — Résolution cross-repo : l'outil scanne déjà le repo harnais

Trois issues, lues du résultat de l'Étape 1 :

- Ticket trouvé **seulement** dans `$HOME/.claude` (`source: harness`) →
  `targetRoot` du JSON pointe là. Le `mode`
  n'en découle **pas mécaniquement** : `same-repo` ou `cross-repo` sont tous
  deux possibles, c'est le champ `mode` de l'Étape 1.2 qui tranche, sur le
  dépôt git commun (`git dir`) de `targetRoot` et de `sessionRoot` — une
  session qui travaille déjà dans un worktree de `claude-config` obtient
  `same-repo` malgré des racines de chemin différentes ; une session dans un
  autre dépôt obtient `cross-repo`, comme avant. Tu **n'as pas** à redemander
  `--repo` — mais le bandeau de l'Étape 5, **toujours rendu**, affiche le repo
  cible en clair, donc aucun changement de repo n'a lieu en silence. Cet id,
  comme un id nommé par `--repo` (`source: flag`), est une résolution
  déterministe : il change bien l'arbre que la ligne `Repo` affiche, sans
  aucune question — comme le `same-repo` à racines de chemin différentes
  (ci-dessus). Le bandeau en est alors la seule trace, d'où l'interdiction de
  sauter l'Étape 5.
- Ticket trouvé dans la session **et** dans `$HOME/.claude` → même dépôt
  (session dans un worktree de `claude-config`) : la session est retenue
  (`source: session`), rien n'est ambigu. Deux dépôts git distincts : l'id est
  **ambigu**, et `resolve` sort en non-zéro (SKILL-236) avec un message nommant
  les deux copies et les deux relances `--repo`. Relayé comme un introuvable :
  **relaie ce message et stoppe** ; l'utilisateur relance avec `--repo`.
- Ticket nulle part → l'outil sort en non-zéro avec un message nommant les racines
  réellement scannées. **Relaie ce message et stoppe.**

---

## Étape 1.2 — Trancher le mode : lu dans le champ `mode`

Le mode n'est **plus calculé en prose** : c'est le champ `mode` du JSON de
l'Étape 1 (`same-repo` \| `cross-repo`), déjà tranché par l'outil — comparaison
du dépôt git commun (`git dir`) de `targetRoot` et `sessionRoot`, normalisation
Windows (séparateurs, casse du lecteur) comprise. Deux racines de **chemin**
différentes peuvent partager le même `git dir` (un worktree et le checkout
principal du même dépôt) : elles rendent alors `same-repo`.

| `mode` | Conséquences |
|---|---|
| `same-repo` (nominal) | le skill se comporte comme avant SKILL-09 : `isolation: "worktree"`, sonde de worktree, Étapes 4.5 et 5.7 sautées, l'Étape 6 envoie directement le prompt d'appel « même repo » |
| `cross-repo` | worktree monté par toi (Étape 5.7), agent spawné **sans** `isolation`, et **toute** commande `git` du skill préfixée `git -C "<racine_cible>"` ou `git -C "<chemin_worktree>"` |

**C'est ici que le verdict différé de l'Étape 0 tombe** : en mode `same-repo`,
une branche courante `main` **stoppe** maintenant, avec le message de l'Étape 0.
En cross-repo, elle est ignorée.

Note : les blocs `git -C "<racine_cible>"` des étapes suivantes sont écrits pour
valoir **dans les deux modes** — y compris en mode « même repo » : `<racine_cible>`
n'est **pas** garanti égal à la racine de la session (un worktree et le checkout
principal du même dépôt partagent le même `git dir` sans partager le même
chemin), donc le `-C` n'est **jamais** un no-op. Il reste **obligatoire dans les
deux modes** ; il n'y a rien à retirer.

⚠️ En cross-repo, la règle est mécanique : **une commande `git` vise son repo
explicitement**, jamais par hasard. Une commande `git` nue hérite du répertoire
courant de ton shell — donc du repo de la session — et te répondra tranquillement à
propos du **mauvais arbre** : `git worktree list` listera les worktrees du mauvais
repo, `git cat-file -e main:…` cherchera la spec dans le mauvais `main`, et rien ne
le signalera. C'est exactement le défaut que ce mode existe pour empêcher.

Deux façons de viser explicitement, et **une seule des deux par étape** :

| Manière | Où | Ce qui la rend sûre |
|---|---|---|
| `git -C "<racine_cible>"` / `git -C "<chemin_worktree>"` | Étapes 1 à 6.6.5, et Étape 6.6.6 | le repo est nommé dans la commande, ton `cd` n'a aucune influence |
| `cd "<chemin_worktree>" && git …` | Étape 6.7 **uniquement** — y compris le lancement de `send.mjs` | `send.mjs` ne prend aucun argument de repo : il lit le répertoire courant au moment de l'appel. Le `cd` **de la commande elle-même** est le ciblage — jamais un `cd` antérieur, même celui d'une commande précédente — et c'est vrai commande par commande, pas seulement à l'entrée de l'étape : il n'y a pas de vérification unique qui couvrirait les suivantes |

⛔ Ne « corrige » pas les commandes `cd "<chemin_worktree>" && git …` de l'Étape
6.7 en remplaçant leur `cd &&` par un `-C` : les deux formes sont ici équivalentes en
comportement, mais `cd &&` est la seule convention que 6.7 emploie — un `-C`
mélangerait deux styles dans la même étape sans rien gagner en sûreté, et
casserait le repérage visuel (audit, tests de forme) qui distingue les
commandes de 6.7 du reste du skill.

---

## Étape 1.5 — Vérifier le statut (c'est un CHAMP, pas une section)

Lire `status` extrait à l'Étape 1 :

| `status` | Action |
|---|---|
| `todo` | ✅ nominal — continuer |
| `wip` | ⚠️ déjà démarré — demander confirmation (un agent tourne peut-être déjà) |
| `merged` / `shipped` | **stopper** : `✗ TICKET-ID est déjà livré (status: <status>). Rien à coder.` |
| `maturing` | **stopper** : `✗ TICKET-ID n'est pas maturé (status: maturing, pas de triplet model/effort/review). → /mature TICKET-ID (équivalent CLI : node "$HOME/.claude/tools/backlog/backlog.mjs" mature TICKET-ID --model <m> --effort <e> --review <none\|light\|deep> --date <YYYY-MM-DD>)` |
| `parked` / `wont` | **stopper** : `✗ TICKET-ID est <status> — il n'est pas engagé. Rien à coder.` |

---

## Étape 2 — Vérifier le bloc exec (model / effort / review)

Depuis le frontmatter (Étape 1) :

- `model` ∈ {`fable`, `opus`, `sonnet`, `haiku`} — sinon **stopper** avec un
  message sur le modèle non reconnu.
- `effort` ∈ {`low`, `medium`, `high`, `xhigh`, `max`} — pilote le **palier de
  reasoning réel** du sous-agent implémenteur (SKILL-22). L'outil `Agent` ne prend
  toujours pas de paramètre d'effort ; le seul levier mécanique est le champ
  `effort:` d'un **agent-def** dédié, que l'Étape 6 sélectionne à partir de cette
  valeur. L'injection de l'effort **dans le prompt** subsiste en complément
  inoffensif, mais n'est plus le mécanisme porteur. Une valeur hors de l'énuméré
  → **stopper** : le frontmatter a été édité à la main, puisque le verbe `mature`
  de l'outil de backlog normalise ce qu'on lui donne et n'écrit que ces cinq
  valeurs. Sortie : le faire re-maturer par l'outil, pas retoucher le fichier.
- `review` ∈ {`none`, `light`, `deep`} — dosage de la **gate de revue** (Étapes 6.2
  à 6.6, que **tu** conduis). **Champ absent → `light`** : le défaut est dans le
  consommateur, pas dans la donnée (la maturation reste valide sans lui, et les
  tickets historiques n'en ont pas). Une valeur **présente mais inconnue** →
  **stopper**, comme pour un `model` non reconnu : c'est un frontmatter édité à la
  main.

| `review` | Effet |
|---|---|
| `none` | Aucune gate — tu intègres dès que l'implémenteur a rendu son rapport |
| `light` *(défaut)* | 1 relecteur vierge, les 4 axes |
| `deep` | 3 relecteurs vierges en parallèle, les 4 axes chacun, le troisième sans lentille |

Si `model` est vide alors que `status: todo` : le frontmatter est incohérent
(l'invariant `exec` requis pour todo/wip/merged n'est pas tenu) → **stopper** et
signaler le fichier fautif.

---

## Étape 3 — Vérifier que la spec existe

```bash
test -f "<racine_cible>/<spec_path>"
```

- Si **absent** : **stopper** (`✗ Fichier ticket <spec_path> introuvable sur disque.`)

⚠️ `<spec_path>` est **relatif à `<racine_cible>`** (Étape 1). Le tester relativement
à ton répertoire courant testerait un fichier du repo de la session — qui n'est
**pas garanti être `<racine_cible>`, même en `same-repo`** (Étape 1.2) : il
n'existe pas, ou pire, existe et n'est pas le bon.

Note : le fichier ticket **est** la spec. Sur certains projets il contient la
conception en entier ; sur d'autres il pointe vers une spec domaine (ex.
`Voir [parse.md](parse.md)`). Le sous-agent a pour consigne de suivre ce lien.

---

## Étape 3.5 — Garde-fou : ticket + spec présents sur `main` (lu dans `guards.specOnMain`)

Le sous-agent travaille dans un worktree **créé à partir de `main`** → il ne verra
que ce qui est commité sur `main`. L'outil de l'Étape 1 a déjà vérifié, sur le
`main` du repo **cible** (`git -C targetRoot`), que la spec y existe **et** que son
statut y vaut `todo|wip`. Lis le résultat dans `guards.specOnMain` :

- `true` → la maturation est bien sur `main`, continuer.
- `false` → **stopper**, afficher :
  ```
  ✗ TICKET-ID (ou son statut maturé) n'est pas encore sur main.
    Le worktree du sous-agent part de main → il ne verrait pas le ticket.
    → Commit la maturation (specs/ + backlog.json) puis lance /send, et relance ce skill.
  ```

Note : ce garde-fou compare à `main`, pas au working tree courant. C'est
**volontaire** — l'Étape 1 trouve le ticket localement, mais c'est l'état de
`main` qui compte pour le sous-agent.

---

## Étape 4 — Vérifier les dépendances

Les motifs de dépendance (champ `blockedBy`, motifs de corps) et la recherche
d'un bloqueur vivent dans le verbe `deps` de l'outil de l'Étape 1 — un seul
lecteur, que `/sdd-run-lot` appelle aussi. Le shell ne garde pas les variables
de l'Étape 1 :

```bash
PREFLIGHT="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd','preflight.mjs'))")"
SESSION_ROOT="$(git rev-parse --show-toplevel)"
node "$PREFLIGHT" deps --ticket "<TICKET-ID>" --session-root "$SESSION_ROOT"
```

`--repo` s'ajoute tel quel s'il a été donné. Le statut d'un bloqueur se relit
dans le checkout principal de **son** dépôt, cherché dans `<racine_cible>`, la
racine de session, puis `$HOME/.claude`. Code non nul ou sortie vide → relaie
et **stoppe**. Lis `soucis` ; vide → continuer. Un seul `--ticket` : l'id est
contrôlé quel que soit son statut (un `wip` relancé aussi).

- Souci `introuvable` → **ne l'ignore pas en silence** et ne présume pas qu'elle
  est livrée. Traite-la comme une dépendance **non résolue** et demande
  confirmation, en disant où tu as cherché :
  ```
  ⚠️ TICKET-ID dépend de TICKET-X, introuvable dans les racines scannées
     (<racine_cible> · $HOME/.claude) — statut inconnu, pas nécessairement non livré.
     Lancer quand même ? (oui / non)
  ```
  La parenthèse énumère `racinesScannees`, jointes par ` · `.

Une dépendance dont le statut est **inconnu** n'est pas une dépendance **livrée** :
c'est le silence qui serait l'erreur, pas le fait de demander.

- Si **une dépendance non livrée** (souci `non-livre`) : **demander confirmation** :
  ```
  ⚠️ TICKET-ID dépend de TICKET-X (status: <status>, pas encore livré).
     Lancer quand même ? (oui / non)
  ```
  Si non → stopper. Si oui → continuer.

---

## Étape 4.5 — Chemin du worktree cible : lu du JSON (CROSS-REPO uniquement)

**Pointeur — lecture conditionnelle.** **Contrôle d'abord, avant tout saut** :
`steps` (Étape 1) doit nommer `steps/cross-repo.md` **exactement** quand le mode
est `cross-repo` ; un écart — fichier nommé sans la condition, ou condition sans
le fichier — est une **anomalie** : STOP, en nommant le champ et la condition.
Puis : ⛔ **Mode `same-repo` : saute cette étape** (le harnais attribue le worktree, et `worktreePath`/`branch` du JSON valent
`null`). **En mode `cross-repo`**, le corps de cette étape — et celui de l'Étape
5.7, et l'exemple de la Variante cross-repo — vit dans `steps/cross-repo.md`.
Résous son chemin, puis lis-le EN ENTIER avec l'outil `Read` :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','cross-repo.md'))"
```

⛔ Si tu ne peux pas lire ce fichier, **ARRÊTE-TOI et signale-le** — ne devine pas
ce qu'il contient, et ne saute pas l'étape en silence. ⛔ **N'exécute rien de
l'Étape 5.7 maintenant** : tu la lis ici, tu ne la joues qu'à son tour, après le
bandeau de l'Étape 5 et le hook `start` de l'Étape 5.5.

---

## Étape 5 — Récap avant lancement

**Le bandeau — toujours rendu, jamais interrogatif.**

```
Lancement de TICKET-ID en SDD :
  Modèle    : <model>
  Effort    : <effort>
  Revue     : <review> (<n> relecteur(s) vierge(s)) | none (aucune gate)
  Repo      : <racine_cible>   ← même repo que la session | ⚠️ CROSS-REPO
  Spec      : <spec_path> (relatif au repo ci-dessus)
  Isolation : worktree (le sous-agent travaille dans un worktree dédié)
            | cross-repo : worktree monté par moi dans <chemin_worktree>, agent SANS isolation
  Mode      : background (notification quand fini)

Le sous-agent va :
  1. Lire la spec
  2. Écrire les tests
  3. Coder jusqu'à passer les tests
  4. Vérifier (tests + typecheck)
  5. Commiter (feat/fix(TICKET-ID): …) puis s'ARRÊTER

Puis MOI (orchestrateur) :
  6. Spawner <n> relecteur(s) vierge(s) sur son commit  ← sauf review: none
  7. Constater le git status avant/après la revue
  8. Lancer un correcteur NEUF sur son worktree, avec les findings bruts ;
     il trie, corrige, relance les tests
  9. Rédiger le registre de revue et intégrer via /send

Le statut du backlog est posé automatiquement (wip ici, merged/shipped par /send) —
le sous-agent n'y touche jamais.
```

Tu l'émets, puis tu **enchaînes dans le même tour** : ce bloc ne pose aucune
question, et un skill invoqué explicitement ne redemande pas l'autorisation qu'il
vient de recevoir.

⚠️ **La ligne `Repo` n'est pas cosmétique** : c'est le seul endroit où l'utilisateur
voit, AVANT tout effet de bord, dans quel arbre le cycle va se dérouler — y compris
le `same-repo` à racines de chemin différentes et le `⚠️ CROSS-REPO` d'un id trouvé
seulement dans `$HOME/.claude`, qui ne posent aucune question. **Ne saute jamais
l'Étape 5** sous prétexte que le repo a été trouvé automatiquement.

Cette étape n'a pas de gate : un dépôt qu'il aurait fallu deviner n'arrive
jamais jusqu'ici — l'id ambigu a fait échouer `resolve` à l'Étape 1 (Étape 1.1),
avant toute mutation.

---

## Étape 5.5 — Backlog-as-data : statut `start` (AVANT de spawner)

Poser le statut `wip` sur le checkout `main` **avant** de spawner — pour que le
sous-agent, dont le worktree est forké de `main`, voie déjà le ticket en `wip`, et
pour que le `merge` du `/send` (qui ne promeut que les `wip`) ait de quoi
travailler. Posé via l'**outil backlog global** (INFRA-14), par
`tools/flow/backlog-transition.mjs start` (SKILL-235) : il joue `hook start` puis
le commit **dans le checkout `main` DU REPO CIBLE** — le checkout principal qu'il
résout depuis `--repo` (1ʳᵉ entrée de `git worktree list`) —, sous le verrou de
`main` (SKILL-230 ; motifs : `docs/sdd-run-ticket.md`), qu'il prend et relâche
lui-même.

⚠️ **Le `--repo "<racine_cible>"` est le point critique de cette étape** (D3,
SKILL-09). Une autre racine, et le script répondrait pour un autre repo : il
poserait `wip` — et **committerait** — là où l'id n'existe pas ; le ticket
resterait `todo` côté cible et le `merge` du `/send`, qui ne promeut que les
`wip`, ne le promouvrait jamais.

⚠️ **Commit SCOPÉ au seul ticket lancé.** Le checkout main est partagé (10-15
worktrees/sessions en parallèle) : committer `specs/` en entier ramasserait le
`specs/*.md` **en cours d'une autre session** (vécu le 17/07/2026). Le script ne
nomme que `backlog.json`, la spec (chemin lu dans `backlog.json`) et
`specs/backlog.md`, par `commit --only`.

Lance-le **seul**, par l'outil Bash avec `run_in_background: true` : il peut
patienter sans borne au verrou, au-delà du plafond d'un appel au premier plan.
**Attends sa notification de fin**, qui relance l'étape.

```bash
node "$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','flow','backlog-transition.mjs'))")" start --repo "<racine_cible>" --ticket "<TICKET-ID>"
```

Lis la **première ligne** de sa sortie :

- `START OK` (`wip` posé et commité), `START SANS EFFET` (ticket hors `todo` :
  déjà `wip`, ou legacy) ou `START SANS OUTIL` (bundle absent) → continue ;
- `START ECHEC HOOK` (suivie de la sortie du hook) ou `START NON COMMITE`
  (suivie des chemins sales) → **anomalie**, STOP avant l'Étape 5.7 ;
- code non nul — `12` : verrou non obtenu, rien n'est posé ; `2` : usage ;
  `1` : exception → **anomalie**, STOP avant l'Étape 5.7.

⚠️ **Le checkout `main` du repo cible peut être un checkout LIVE** — c'est le cas
de `claude-config`, dont le `main` **est** la configuration active de l'utilisateur
(`$HOME/.claude` : les skills et réglages que le harnais charge en direct). Deux
conséquences, à tenir ensemble :

- Cette étape, son rollback `unstart` de l'Étape 6 (refus de l'outil `Agent`) et
  le `/send` final y écrivent **par construction** : poser un statut
  de backlog et intégrer dans `main`, c'est écrire dans `main`. On ne peut pas
  l'éviter — c'est la définition de « livrer ». Ce qui rend l'écriture acceptable
  ici est qu'elle est **chirurgicale et commitée** : uniquement les chemins nommés
  (`--only`), uniquement des artefacts de backlog, par toi et jamais par un agent.
- Tout le reste est **interdit** dans ce checkout : aucun `git checkout`, `reset`,
  `stash`, `clean`, aucune écriture de fichier de travail, aucun `npm install`. Un
  seul de ces gestes modifie l'environnement live de l'utilisateur pendant qu'il
  s'en sert. Si le hook échoue ou laisse l'arbre sale, **arrête et signale** — ne
  « répare » rien là-dedans.

---

## Étape 5.7 — Monter le worktree cible (mode CROSS-REPO uniquement)

**Pointeur — lecture conditionnelle.** **Contrôle d'abord, avant tout saut** :
celui de l'Étape 4.5 (`steps` ↔ mode), écart = **anomalie**, STOP. Puis : ⛔ **En mode « même repo », saute entièrement cette étape** : `isolation: "worktree"` fait le travail. **En mode
`cross-repo`**, le corps de cette étape est dans `steps/cross-repo.md` — **le
même fichier qu'à l'Étape 4.5** : si tu l'as déjà lu là-bas, tu l'as sous les
yeux, ne le relis pas. Sinon, résous son chemin et lis-le EN ENTIER avec l'outil
`Read` :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','cross-repo.md'))"
```

⛔ Si tu ne peux pas lire ce fichier, **ARRÊTE-TOI et signale-le** — ne devine pas
ce qu'il contient, et ne saute pas l'étape en silence.

---

## Étape 6 — Phase 1 : spawner l'implémenteur

**Résoudre le `subagent_type` — `exec.effort` → agent-def (SKILL-22).** L'`effort`
n'est plus décoratif : il choisit l'**agent-def** qui porte le reasoning réel du
sous-agent. Les cinq agent-defs portent le nom de leur palier, d'où une identité,
sans table intermédiaire :

> `subagent_type` = `sdd-impl-<effort>`

C'est le `<subagent_type>` des deux blocs ci-dessous. Un `effort` hors de l'énuméré
de l'Étape 2 → **stopper**, comme à l'Étape 2 : il produirait un `subagent_type`
qui n'existe pas.

⚠️ **`model` reste un override PAR APPEL**, à côté du `subagent_type` : la doc
officielle garantit que l'override `model` par appel « takes precedence over the
definition's model » — seul le `model` de l'agent-def est remplacé, son `effort`
**survit**. C'est cette composition qui rend le design à 5 fichiers suffisant (un
seul agent-def par palier, `model` libre par appel), sans matrice modèle×effort.
Le `subagent_type` porte l'effort ; le paramètre `model` porte le modèle.

Invoquer l'outil `Agent` avec les paramètres — **mode « même repo »** :

```
Agent({
  subagent_type: "<subagent_type>",
  model: "<model>",
  isolation: "worktree",
  run_in_background: true,
  description: "SDD <TICKET-ID>",
  prompt: <PROMPT_TEMPLATE>
})
```

**Mode cross-repo** : les mêmes paramètres **sans la ligne `isolation`**, et avec le
prompt d'appel **cross-repo** ci-dessous (au lieu de celui du mode « même repo »).

```
Agent({
  subagent_type: "<subagent_type>",
  model: "<model>",
  run_in_background: true,
  description: "SDD <TICKET-ID>",
  prompt: <PROMPT_TEMPLATE>
})
```

⛔ **Ne laisse surtout pas `isolation: "worktree"` en cross-repo** : il créerait un
worktree du repo de la **session**, l'agent y atterrirait, n'y trouverait pas la
spec — et, dans le pire des cas, coderait le ticket dans le mauvais dépôt. C'est
précisément l'incident qui a rendu ce mode nécessaire. Le worktree de l'Étape 5.7
est le seul endroit où il doit travailler, et il l'apprend par le prompt.

⛔ **Si l'outil `Agent` refuse l'appel** — l'un ou l'autre mode : un message du
harnais, aucun agent lancé ; cas fondateur : « `Refusing to use <worktree> as an
isolation worktree … could not be verified` » (specs/skill-159.md). Un agent
lancé qui échoue ensuite n'est pas ce cas : l'Étape 6.1 le régit. Dès ce signal,
et **avant tout geste** (aucune pause, aucun rejeu, aucun rollback, aucun nouvel
appel `Agent`), lis `steps/refus-agent.md` **en entier** avec `Read` — le rejeu
borné, le rollback du `wip` de l'Étape 5.5 et le message de fin y sont ; son
chemin se résout par
`node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','refus-agent.md'))"`,
jamais par un `~` littéral, que PowerShell n'expanse pas. Si tu ne peux pas lire ce
fichier, **ARRÊTE-TOI et signale-le** : ne devine pas ce qu'il contient, et ne
saute pas l'étape en silence.

⚠️ **Garde le nom du mode d'emploi que tu viens de lui envoyer** (`impl-same.md`
ou `impl-cross.md`). Avec `<WORKTREE_IMPL>` (Étape 6.1), ce sont les deux valeurs
que le bloc `<!-- APPEL:impl-fix -->` de l'Étape 6.5 substitue. Tu ne reprends
PAS cet agent-ci : la correction est confiée à un correcteur **neuf**, lancé sur
le même worktree. Son identifiant ne te sert donc à rien.

Puis **attends sa notification de fin** avant de passer à l'Étape 6.1. Ne spawne
aucun relecteur tant que l'implémenteur n'a pas rendu son rapport : il n'aurait
pas de commit à relire.

### Deux prompts d'appel, choisis par le mode — le mode d'emploi est un FICHIER

Ce que tu envoies n'est plus un template à recopier : c'est un **pointeur** de
quelques lignes. Le mode d'emploi complet de l'implémenteur — SDD, garde-fous,
traitement des findings, format du rapport — vit dans `prompts/impl-same.md` et
`prompts/impl-cross.md`, que le sous-agent **lit lui-même** depuis le `.claude` de
la machine. Il n'y a donc plus rien à recopier, donc plus rien à rater : c'est tout
l'objet du dispositif.

⛔ **Ne recopie JAMAIS le contenu d'un mode d'emploi dans un prompt d'appel**, même
« pour que l'agent l'ait sous les yeux ». C'est précisément la recopie que ce
dispositif supprime — celle qui, passé le 10ᵉ lancement d'une session, perdait 30 %
de sa masse (dont la section « Si tu es repris avec des findings ») sans que rien
ne le signale.

**Mode « même repo »** → le bloc `<!-- APPEL:impl-same -->`. **Mode « cross-repo »**
→ le bloc `<!-- APPEL:impl-cross -->`. Chaque bloc est complet et autonome : tu n'y
substitues que des valeurs, tu n'en retires ni n'y ajoutes aucune ligne.

<!-- APPEL:impl-same -->
````
Tu implémentes un ticket en SDD. Voici tes variables :

Ticket : <TICKET-ID>
Spec (absolu) : <ABSOLUTE_SPEC_PATH>
Effort : <effort>

Ton mode d'emploi — SDD, garde-fous, traitement des findings, format du rapport —
est un FICHIER, hors de ton worktree. Résous son chemin, puis lis-le EN ENTIER
avec l'outil Read AVANT toute autre action :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','prompts','impl-same.md'))"
```

⛔ Si tu ne peux pas lire ce fichier, ARRÊTE-TOI et signale-le. N'improvise pas la
suite et ne travaille pas de mémoire : tout ce que tu dois faire est écrit là.
````

**Substitutions de ce bloc — liste FERMÉE** : `<TICKET-ID>` (l'argument du skill) ·
`<ABSOLUTE_SPEC_PATH>` (le champ `absoluteSpecPath` de l'Étape 1 — **jamais** un
chemin relatif ni un chemin construit sur le repo de la session : `<racine_cible>`
n'est pas garanti égal à la racine de la session, même en `same-repo` (Étape 1.2)
— l'agent ne pourrait pas l'ouvrir, ou pire, ouvrirait un homonyme périmé) ·
`<effort>` (l'effort du frontmatter, Étape 2). Rien d'autre : une variable de
plus est un ticket, pas une improvisation de lancement.

<!-- APPEL:impl-cross -->
````
Tu implémentes un ticket en SDD. Voici tes variables :

Ticket : <TICKET-ID>
Spec (absolu) : <ABSOLUTE_SPEC_PATH>
Effort : <effort>
Worktree : <chemin_worktree>
Branche : <branche_cible>

Ton mode d'emploi — SDD, garde-fous, traitement des findings, format du rapport —
est un FICHIER, hors de ton worktree. Résous son chemin, puis lis-le EN ENTIER
avec l'outil Read AVANT toute autre action :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','prompts','impl-cross.md'))"
```

⛔ Si tu ne peux pas lire ce fichier, ARRÊTE-TOI et signale-le. N'improvise pas la
suite et ne travaille pas de mémoire : tout ce que tu dois faire est écrit là.
````

**Substitutions de ce bloc — liste FERMÉE** : les trois du bloc précédent, plus
`<chemin_worktree>` et `<branche_cible>` — tous deux déjà résolus à l'Étape 4.5,
recopiés tels quels, jamais redéduits.

⚠️ **Le dosage de revue n'est PAS injecté dans ce prompt**, et c'est délibéré :
l'implémenteur ne doit connaître ni le nombre de relecteurs, ni le prompt qu'ils
reçoivent, ni même s'il y en aura. Il ne peut alors plus attester de ce qu'il n'a
pas fait — c'est tout l'objet de l'inversion.

---

## Étape 6.1 — Localiser le worktree de l'implémenteur et son SHA

Même principe qu'à l'Étape 1 : cette mécanique déterministe vit dans un outil,
`tools/sdd/gate.mjs` (SKILL-125), qui porte les constats d'orchestrateur de la
gate. Le skill l'appelle et lit les champs du JSON ; il ne recalcule rien à la
main. Son verbe `start` **localise** (il importe le `locate` de SKILL-14) **et**
constate l'état de départ de l'Étape 6.2 : un seul appel pour les deux, parce
qu'aucun spawn ne sépare ces deux constats.

⚠️ **Programmatiquement, jamais en recopiant** ce qu'a écrit l'implémenteur.
(Mode de défaillance réel qui a motivé cet outil : un SHA retranscrit à 39
caractères au lieu de 40, qui fait échouer l'assertion de localisation du
relecteur, Étape 6.3.)

```bash
GATE="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd','gate.mjs'))")"
node "$GATE" start --ticket "<TICKET-ID>" --mode "<mode>" --session-root "<racine_cible>"
```

En mode `cross-repo`, ajoute `--worktree "<chemin_worktree>"` (déjà résolu à
l'Étape 4.5) à la commande ci-dessus : l'outil **vérifie** ce worktree précis au
lieu d'en chercher un — même raison qu'à l'Étape 1.2, une commande `git` vise
son repo explicitement. En cross-repo, un `git worktree list` nu énumérerait les
worktrees du repo de la **session**, où le commit de l'implémenteur n'existe
pas — tu conclurais « rien commité » sur un travail bien commité ailleurs.
En same-repo, `--worktree` sert à **désambiguïser** (conduite `candidates`).

**Substitutions résolues à cette étape** : `<mode>` — le champ `mode` du JSON de
l'Étape 1 (déjà tranché, Étape 1.2), recopié tel quel.

L'outil émet **un seul objet JSON** sur stdout :

```
{ "verb": "start", "ticket": "...", "found": true, "worktree": "...", "sha": "...",
  "commitSubject": "...", "dirty": false, "dirtyOutput": "", "dirtyError": null,
  "ref": "main", "rangeCount": 1, "rangeError": null, "candidates": ["..."] }
```

- **`found: false`** (pas d'erreur de code) : **stopper**. Rien de commité
  (rapport « completed » sans commit — cas vécu), worktree disparu, ou commit du
  ticket **déjà sur `main`** (vestige d'un cycle livré). `rangeError` non nul :
  la cause est la ref, pas l'implémenteur — dis-le. Ne spawne aucun relecteur.
  Les champs suivants sortent à `null` (`candidates` à `[]`).
- **Ambiguïté** — `found: true` mais `candidates` en compte **plus d'un** (lu
  **avant** `worktree`/`sha`) : rejoue **une fois** `start` avec
  `--worktree "<chemin de l'implémenteur, selon la notification du harnais>"`.
  Un seul candidat → suite nominale ; sinon **stopper** en nommant les
  candidats du premier appel, sans relecteur — `/worktree-clean` retire le
  résidu.
- **`found: true`** → `<WORKTREE_IMPL>` = le champ `worktree` du JSON,
  `<SHA_IMPL>` = le champ `sha` du JSON — tous deux repris **tels quels**,
  jamais retapés.
- **`found: true`** avec `rangeCount: 0` ou `rangeError` non nul : **stopper**,
  la plage n'est pas celle qui a localisé.

⚠️ La copie de `<SHA_IMPL>` vers le prompt du relecteur (Étape 6.3) reste
**manuelle**, hors de portée de l'outil : reprends-la **verbatim du champ JSON**,
jamais retapée de mémoire.

Ces deux valeurs, `<WORKTREE_IMPL>` et `<SHA_IMPL>`, servent pour tout le reste
de la gate (Étapes 6.2 à 6.8).

---

## Étape 6.2 — Gate de revue : dosage et état de départ

**Dosage : le `review` du frontmatter (Étape 2), `light` si le champ est absent.**

Si le dosage vaut `none` → **saute le reste de cette étape et les Étapes 6.3 à
6.6**. ⚠️ **Sauf l'Étape 6.6.5** : si l'implémenteur a déclaré une escalade de
spec dans son rapport de première passe (sa SECONDE source de déclenchement,
§ Étape 6.6.5), passe par 6.6.5 quand même avant de continuer, **puis par
l'Étape 6.6.6** : le commit d'escalade de 6.6.5 déplace le HEAD, et le constat
de la suite complète doit couvrir le SHA que `/send` va intégrer. Ce sont les
SEULES étapes qu'un dosage `none` lit encore entre 6.2 et 6.7 : sans le détour
par 6.6.5, le signal se perdrait précisément dans le dosage qui n'a aucune gate
en aval pour le rattraper. **Second détour (SKILL-191).** Le cycle `none`
passe **toujours** par le paragraphe « Vérification déclarée » de l'Étape 6.6.6
avant l'Étape 6.7 — le `flow.json` est garanti par le constat de l'Étape 1
(SKILL-233) : sans lui, `VERIFIED` n'existerait pas pour `--verified-sha`. Ce
paragraphe relève `<checkout_principal>` (l'entrée `branch refs/heads/main` de
`git -C "<racine_cible>" worktree list --porcelain`) et y joue
`test -f "<checkout_principal>/.claude/flow.json"`, dont il porte la conduite
d'échec. Une fois ces détours faits — le premier n'a lieu qu'avec une escalade
de première passe —,
va directement à l'Étape 6.7 (intégration), **puis à l'Étape 6.8** (mesure) : un cycle `none` produit lui aussi son
enregistrement, avec `reviewed: false`. Sans ce renvoi, les cycles sans revue
seraient les **seuls** à ne rien enregistrer — exactement la population qu'il
faut pouvoir compter. ⛔ **Le détour par 6.6.5 reste borné à cette SECONDE source** : la
troisième — le constat d'Étape 6.6 (§ Étape 6.6.5) — n'y a **aucun objet**, un
dosage `none` n'exécutant pas l'Étape 6.6, il n'existe aucun registre d'où un
constat pourrait sortir.

⚠️ **En dosage `none`, le champ `dirty` n'est pas lu.** L'appel de l'Étape 6.1
le rend dans **tous** les dosages — c'est un champ, pas une conduite —, mais un
cycle `none` saute ce constat comme il saute les Étapes 6.3 à 6.6. Le lire ici
arrêterait un cycle `none` à cette étape, là où il s'arrête aujourd'hui à 6.7.

Sinon, l'état de départ est **déjà constaté** : il vient du même appel qu'à
l'**Étape 6.1** — champs `dirty` / `dirtyOutput` / `dirtyError` du JSON. C'est la
moitié de la garantie read-only de la revue, et tu la tiens de l'outil que **tu**
invoques, jamais d'une déclaration du relecteur.

- **`dirty !== false`** : **stopper**. `true` = l'implémenteur a laissé du
  travail non commité, le diff relu ne serait pas celui de `<SHA_IMPL>` ;
  `null` = le constat n'a **pas pu** être fait (worktree disparu, chemin qui
  n'est pas un dépôt), et `dirtyError` dit pourquoi. Signale-le avec
  `dirtyOutput` ou `dirtyError`, ne spawne aucun relecteur.
  ⛔ **Ne branche pas sur `dirty === true`** : cette forme-là laisse passer le
  `null`, c'est-à-dire le cas où tu ne sais **rien** — et ne rien savoir n'est
  pas « tout va bien ».

---

## Étape 6.3 — Spawner les relecteurs (c'est TOI qui les spawnes)

**Résoudre le `subagent_type` — épinglé, PAS l'héritage de session (SKILL-23).**
Chaque relecteur spawne en `subagent_type: "sdd-reviewer"` — l'agent-def **généré**
par `tools/agent-defs/generate.mjs` (`agents/sdd-reviewer.md`, frontmatter
`model: opus`, `effort: high`, cohérence disque↔générateur verrouillée par
`__tests__/agent-defs-coherence.test.js`, même mécanisme que les paliers
`sdd-impl-*` de l'Étape 6). **Ne passe PAS de paramètre `model` à cet appel** :
contrairement à l'implémenteur (Étape 6), le réglage du relecteur est **fixe**,
porté par l'agent-def lui-même — le laisser hériter du modèle ou de l'effort de
la session orchestratrice est précisément le défaut que ce ticket ferme. La
**puissance** de la revue ne dépend donc plus de la session qui lance
`/sdd-run-ticket` ; seul le **nombre** de relecteurs (ci-dessous) reste un dosage.

**En dosage `deep` seulement**, calcule d'abord un chemin de rapport par relecteur,
`<CHEMIN_RAPPORT>` — **HORS de tout dépôt** (un répertoire temporaire, ex.
`<tmpdir>/sdd-review-<TICKET-ID>-<n>-<suffixe>.md`). Trois règles, toutes
nécessaires :

- **Un fichier par relecteur, jamais un fichier commun** : avec un fichier
  partagé, un relecteur lirait le rapport d'un autre et l'indépendance des
  tirages — toute la valeur du dosage `deep` — serait détruite.
- **`<suffixe>` est NEUF à chaque exécution de cette étape** (horodatage, PID, ou
  valeur aléatoire — jamais seulement `<TICKET-ID>-<n>`) : une reprise du même
  ticket après un arrêt (worktree sale à l'Étape 6.2, rapport irrecevable à
  l'Étape 6.4) ne doit **jamais** réutiliser un chemin d'une tentative
  précédente, sur lequel un fichier périmé pourrait encore traîner — l'agrégateur
  de l'Étape 6.4.5 n'a aucun moyen de distinguer un rapport frais d'un rapport
  d'un lancement antérieur au même chemin.
- **En dosage `light`, ne calcule RIEN** : aucun agrégateur ne lira jamais ce
  fichier (§ Étape 6.4.5), l'écrire serait un travail mort à chaque cycle.

Ce chemin sert de valeur à substituer dans le bloc `APPEL:reviewer-deep`
ci-dessous ; **conserve-le**, l'Étape 6.4.5 en a besoin.

Avec l'outil `Agent` :

- `subagent_type: "sdd-reviewer"`, `run_in_background: false`
- ⚠️ **SANS paramètre `isolation`** — le relecteur doit atterrir dans le worktree
  de l'implémenteur. Lui donner un worktree isolé le ferait relire un autre arbre.
- `prompt: <PROMPT_RELECTEUR>` — le **prompt d'appel** du dosage : le bloc
  `<!-- APPEL:reviewer-light -->` en `light`, le bloc
  `<!-- APPEL:reviewer-deep -->` en `deep`.
  **Substitutions de ce paramètre** : `<PROMPT_RELECTEUR>` → ce bloc, recopié en
  entier, ses propres placeholders déjà renseignés par tes soins.
- `light` → **1** relecteur, qui reçoit les 4 axes.
- `deep` → **3** relecteurs **en parallèle** (un seul message, 3 appels `Agent`).
  Chacun reçoit lui aussi **les 4 axes** — jamais un sous-ensemble —, deux avec une
  **lentille prioritaire** (axes 1 et 2), le troisième **sans lentille**, comme le
  relecteur `light`.
  Les axes ne sont **pas** une partition : `deep` n'achète pas trois couvertures
  complémentaires, il achète **trois tirages décorrélés** sur le même diff, et
  c'est leur redondance qui rattrape les findings.

⛔ **Interdiction absolue de résumer, justifier ou commenter le travail de
l'implémenteur dans ce prompt.** Tu n'y substitues QUE des valeurs mécaniques. Le
relecteur doit arriver vierge sur le diff : ne lui dis pas qu'un agent a écrit ce
code, ne lui explique pas les choix faits, ne lui suggère pas où regarder. Toi non
plus tu n'as pas lu ce diff — c'est confortable, garde-le comme ça.

Conserve les rapports **bruts** : ce sont eux, et eux seuls, qui alimentent la
recevabilité de l'Étape 6.4 et, ensuite, l'Étape 6.4.5 — qui les relaie tels
quels en dosage `light` (rien à fusionner), ou les fait agréger par l'agrégateur
en dosage `deep` (§ Étape 6.4.5). Ce que reçoivent les Étapes 6.5 et 6.6 n'est
donc plus systématiquement le rapport brut lui-même : c'est `<FINDINGS_BRUTS>`,
défini à l'Étape 6.4.5.

### Les deux prompts d'appel du relecteur — son mode d'emploi est un FICHIER

Le mode d'emploi complet du relecteur — assertion de localisation, interdictions,
**les 4 axes** et le format de sortie — vit dans `prompts/reviewer.md`, que le
relecteur **lit lui-même**. Les axes ont cessé d'être une injection : ce sont
désormais des invariants du fichier, et aucun relecteur ne peut plus en recevoir
trois sur quatre parce qu'une recopie a fatigué.

⚠️ Ici, `<ABSOLUTE_SPEC_PATH>` est le `<spec_path>` **résolu dans
`<WORKTREE_IMPL>`**, pas dans ton propre checkout : l'étape 1 du SDD veut que la
spec ait pu être mise à jour dans le commit relu, et le relecteur juge le code
**contre le contrat livré**. Lui passer ta copie lui ferait relire une spec
périmée — voire un chemin inexistant si ton worktree n'a pas encore le ticket.

<!-- APPEL:reviewer-light -->
````
Tu es relecteur de code. Tu produis un rapport, rien d'autre. Voici tes variables :

Ticket : <TICKET-ID>
Spec de référence (contrat) : <ABSOLUTE_SPEC_PATH>
Répertoire de travail : <WORKTREE_IMPL>
Commit relu : <SHA_IMPL>

Ton mode d'emploi — assertion de localisation, interdictions, axes de relecture,
format de sortie — est un FICHIER, hors de ce worktree. Résous son chemin, puis
lis-le EN ENTIER avec l'outil Read AVANT toute autre action :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','prompts','reviewer.md'))"
```

⛔ Si tu ne peux pas lire ce fichier, ARRÊTE-TOI et signale-le. N'improvise pas la
suite et ne relis rien de mémoire : tout ce que tu dois faire est écrit là.
````

**Substitutions de ce bloc — liste FERMÉE** : `<TICKET-ID>` ·
`<ABSOLUTE_SPEC_PATH>` (résolu dans le worktree relu, cf. ci-dessus) ·
`<WORKTREE_IMPL>` et `<SHA_IMPL>` (Étape 6.1, repris **verbatim** du JSON, jamais
retapés). **Pas de `<CHEMIN_RAPPORT>` en `light`** : aucun agrégateur ne spawne
pour un seul rapport (§ Étape 6.4.5), le fichier n'aurait aucun lecteur. Aucune
lentille n'est attribuée : le relecteur unique balaie les quatre axes à égalité.

<!-- APPEL:reviewer-deep -->
````
Tu es relecteur de code. Tu produis un rapport, rien d'autre. Voici tes variables :

Ticket : <TICKET-ID>
Spec de référence (contrat) : <ABSOLUTE_SPEC_PATH>
Répertoire de travail : <WORKTREE_IMPL>
Commit relu : <SHA_IMPL>
Lentille prioritaire : <AXE_PRIORITAIRE>
Chemin de dépôt du rapport : <CHEMIN_RAPPORT>

Ton mode d'emploi — assertion de localisation, interdictions, axes de relecture,
format de sortie — est un FICHIER, hors de ce worktree. Résous son chemin, puis
lis-le EN ENTIER avec l'outil Read AVANT toute autre action :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','prompts','reviewer.md'))"
```

⛔ Si tu ne peux pas lire ce fichier, ARRÊTE-TOI et signale-le. N'improvise pas la
suite et ne relis rien de mémoire : tout ce que tu dois faire est écrit là.
````

**Substitutions de ce bloc — liste FERMÉE** : les quatre du bloc précédent, plus
`<AXE_PRIORITAIRE>` — le **numéro** de l'axe par lequel ce relecteur commence, ou `aucune`
(`1` pour le premier, `2` pour le deuxième, `aucune` pour le troisième) — et
`<CHEMIN_RAPPORT>`, **distinct pour chacun des trois appels** (un fichier par
relecteur, jamais un fichier commun, cf. ci-dessus). `<AXE_PRIORITAIRE>` est la
**seule** différence entre les trois appels qui portait déjà un sens avant ce
ticket ; sa raison d'être est celle énoncée plus haut, à la puce de dosage, et
n'est pas répétée ici.

---

## Étape 6.4 — Contrôle d'intégrité (c'est TOI qui constates)

Dès que les relecteurs ont rendu leurs rapports :

```bash
GATE="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd','gate.mjs'))")"
node "$GATE" integrity --worktree "<WORKTREE_IMPL>" --sha-impl "<SHA_IMPL>"
```

**Substitutions résolues à cette étape** : `<WORKTREE_IMPL>` et `<SHA_IMPL>` —
les deux champs lus au JSON de l'Étape 6.1, recopiés tels quels ; `<R>` — la
somme des `TOTAL:` des rapports recevables, comptée par toi.

Le relecteur est censé être en lecture seule mais **conserve techniquement**
Write/Edit : sa consigne est déclarative, ce constat est la seule garantie
réelle. **Les deux sont nécessaires** — `dirty` **et** `headIsShaImpl` : `dirty`
seul retombe à `false` après un `git commit`, donc aveugle au relecteur qui
aurait commité ou amendé par réflexe, et c'est `headIsShaImpl: false` qui
l'attrape. Si `dirty !== false`, ou si `headIsShaImpl !== true` (y compris
`null`) : **STOP** — ne lance aucun correcteur (Étape 6.5), n'intègre pas. Tu
publies quand même le registre de l'Étape 6.6, avec sa ligne
`Régime de correction : aucun — arrêt à l'Étape 6.4`.

⛔ **Deux causes, et tu dois les nommer séparément.** Avant d'écrire quoi que ce
soit, lis `dirtyError`, `headError` et `shaImplKnown` — c'est la même distinction
qu'à l'**Étape 6.2**, et elle vaut ici pour les **deux** moitiés de la garde :

- **Le constat a été fait, et il est défavorable** — `dirty: true`, ou
  `headIsShaImpl: false` : signale « **un relecteur a écrit** », avec
  `dirtyOutput`, `head` et `shaImplResolved`, qui sont renseignés. La ligne
  `git status pendant la revue` du registre porte `A ÉCRIT — <ce qui a bougé>`.
- **Le constat n'a pas pu être fait** — `dirtyError` ou `headError` non nul, ou
  `shaImplKnown: false` : `dirty` et `headIsShaImpl` sortent alors à `null`, et
  `dirtyOutput` / `head` / `shaImplResolved` sont vides. Tu n'as **aucune
  preuve** : « un relecteur a écrit » serait une **accusation fausse** contre
  quelqu'un qui n'a peut-être rien touché. Signale la cause **telle que
  l'erreur la donne** — worktree élagué entre 6.2 et 6.4, chemin qui n'est pas
  un dépôt, `<SHA_IMPL>` inconnu de cet arbre — et la ligne du registre porte
  `constat impossible — <ce que dit l'erreur>`.

**Recevabilité des rapports** (aussi importante que leur contenu) : un rapport
recevable se termine par sa ligne `TOTAL: <n> finding(s)`. Un rapport qui dit
`MISMATCH`, qui s'arrête sans `TOTAL:`, ou qui explique n'avoir rien pu lire,
**n'est pas un « 0 finding »** : c'est une relecture qui n'a pas eu lieu. Corrige
la cause (SHA tronqué, chemin de spec faux) et **respawne ce relecteur-là** — ce
n'est pas un second tour de revue, c'est le premier qui n'a pas eu lieu. Ne compte
jamais un tel rapport dans `R`.

Une fois **tous** les rapports recevables, ceci est **tout** ce que cette étape
rend sur son chemin nominal :

```
Intégrité : R = <R> · worktree intact · HEAD = <SHA_IMPL>
```

Le narratif — contenu des findings, leurs conséquences — appartient au
registre de l'**Étape 6.6**, jamais ici ; l'appel de l'étape suivante (Étape
6.4.5 en dosage `deep`, Étape 6.5 en dosage `light`) part **dans le même
message** — sauf si `R` vaut 0 en dosage `light` : l'Étape 6.5 prescrit alors
de ne lancer aucun correcteur, direction l'Étape 6.6. Sur **STOP**
(`dirty`/`headIsShaImpl` défavorable, ou constat impossible), cette ligne
**n'est pas rendue** : c'est le signalement du STOP qui sort à sa place.

---

## Étape 6.4.5 — Agrégation des findings (dosage `deep` uniquement)

**Pointeur — lecture conditionnelle.** **Contrôle d'abord, avant tout saut** :
`steps` (Étape 1) doit nommer `steps/review-deep.md` **exactement** quand le
dosage est `deep` ; un écart — fichier nommé sans la condition, ou condition
sans le fichier — est une **anomalie** : STOP, en nommant le champ et la
condition. Puis : **en dosage `light`, saute cette étape entière** : un seul rapport, rien à fusionner — `R = U`, va directement à l'Étape
6.5 avec ce rapport comme `<FINDINGS_BRUTS>`. ⛔ Ce chemin-là ne lit pas le
fichier ci-dessous : il n'y a rien à y prendre.

**En dosage `deep`**, le corps de cette étape est dans `steps/review-deep.md`.
Résous son chemin, puis lis-le EN ENTIER avec l'outil `Read` :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','review-deep.md'))"
```

⛔ Si tu ne peux pas lire ce fichier, **ARRÊTE-TOI et signale-le** — ne devine pas
ce qu'il contient, et ne saute pas l'étape en silence.
⚠️ Le bloc d'appel
`<!-- APPEL:aggregator -->` ci-dessous, lui, **reste ici** : le corps se lit
là-bas, le bloc se recopie d'ici — l'aller-retour est voulu, et c'est cette phrase
qui l'annonce.

<!-- APPEL:aggregator -->
````
Ticket : <TICKET-ID>
Rapport 1 : <CHEMIN_RAPPORT_1>
Rapport 2 : <CHEMIN_RAPPORT_2>
Rapport 3 : <CHEMIN_RAPPORT_3>

Ton system prompt te pointe vers `prompts/reviewer.md` : ce pointeur NE S'APPLIQUE PAS
à ce lancement. Ta conduite est intégralement dans `prompts/aggregator.md`, hors de
ce worktree. Résous son chemin, puis lis-le EN ENTIER avec l'outil Read AVANT toute
autre action :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','prompts','aggregator.md'))"
```

⛔ Si tu ne peux pas lire ce fichier, ARRÊTE-TOI et signale-le. N'improvise pas la
suite et ne relis rien de mémoire : tout ce que tu dois faire est écrit là.
````

**Substitutions de ce bloc — liste FERMÉE** : `<TICKET-ID>` ·
`<CHEMIN_RAPPORT_1>`, `<CHEMIN_RAPPORT_2>`, `<CHEMIN_RAPPORT_3>` — les trois
chemins calculés à l'Étape 6.3, dans l'ordre où les relecteurs ont été spawnés.

---

## Étape 6.5 — Correcteur neuf sur les findings bruts

**Lance un correcteur NEUF** sur le worktree de l'implémenteur. C'est le mode
nominal, et le seul : il n'y a pas de voie de repli, parce qu'une voie jamais
empruntée se dégrade sans témoin — le même argument qui interdit de recopier un
mode d'emploi dans un prompt d'appel (§ Étape 6). Le contexte de l'agent de
l'Étape 6 n'est pas ce qui manque à un correcteur neuf : son mode d'emploi, il le
relit EN ENTIER, et les motifs des choix conservatifs sont dans les messages de
commit, qu'il relit par `git log`.

Mêmes paramètres qu'à l'Étape 6 — `subagent_type` = `sdd-impl-<effort>`, `model`
du ticket — **sans la ligne `isolation`, dans les DEUX modes** :

```
Agent({
  subagent_type: "<subagent_type>",
  model: "<model>",
  run_in_background: true,
  description: "SDD <TICKET-ID> (correction)",
  prompt: <PROMPT_TEMPLATE>
})
```

⛔ **Pas d'`isolation` ici, même en mode « même repo »** : le worktree existe
déjà et porte le commit relu. Un `isolation` en créerait un second, vierge — le
correcteur y « corrigerait » un arbre sans le commit à corriger, et annoncerait
des SHA introuvables dans `<WORKTREE_IMPL>`.

⚠️ **Le suffixe `(correction)` de la `description` est un littéral, et il n'est
pas décoratif : il MARQUE ce lancement pour la mesure de l'Étape 6.8.** Sans
lui, l'implémenteur de l'Étape 6 et ce correcteur portent la même
`description` ; la mesure, qui retient le **dernier** lancement du ticket,
bascule sur le correcteur, et `spawnIndex`, `prompt` et `tokensAtSpawn`
désignent alors la correction au lieu du cycle — enregistrement plausible et
faux (SKILL-112). Et il ne casse rien : `TICKET_ID_FROM_DESCRIPTION_RE`
(`tools/review-log/baseline.mjs`) s'arrête au **premier blanc**, donc
`SDD <TICKET-ID> (correction)` rend exactement le même identifiant de ticket
que `SDD <TICKET-ID>`. ⛔ **Hors ce suffixe, la `description` reste mot pour mot
celle de l'Étape 6** — pas de description « parlante » : elle rendrait ce second
lancement **non attribué**, et l'Étape 6.8 compterait un cycle sans ticket.

<!-- APPEL:impl-fix -->
````
Tu reprends un ticket déjà implémenté : son diff a été relu, tu traites les findings.

Ticket : <TICKET-ID>
Spec (absolu) : <ABSOLUTE_SPEC_PATH>
Effort : <effort>
Worktree : <WORKTREE_IMPL>
Arbitrages délibérés de la première passe : <ARBITRAGES_PASSE_1>

Findings, verbatim :

<FINDINGS_BRUTS>

Ton mode d'emploi est un FICHIER, hors de ton worktree. Résous son chemin, lis-le
EN ENTIER avec l'outil Read AVANT toute autre action, puis applique la section
« Si tu es repris avec des findings » de ton mode d'emploi, régime « relancé à
neuf » : trie, corrige, commite, relance la suite complète (en mode
`verifyCible`, la vérification ciblée de ton mode d'emploi), rends ta
table de dispositions et ARRÊTE-TOI. ⛔ N'invoque ni /send ni /deploy.

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','prompts','<mode_emploi>'))"
```

⛔ Si tu ne peux pas lire ce fichier, ARRÊTE-TOI et signale-le. N'improvise pas la
suite et ne travaille pas de mémoire : tout ce que tu dois faire est écrit là.
````

**Substitutions de ce bloc — liste FERMÉE** : `<TICKET-ID>`,
`<ABSOLUTE_SPEC_PATH>` et `<effort>` — les trois du bloc de l'Étape 6, recopiés
tels quels · `<WORKTREE_IMPL>` (Étape 6.1, repris **verbatim** du JSON) ·
`<mode_emploi>` → le nom du fichier envoyé à l'Étape 6 (`impl-same.md` en mode
« même repo », `impl-cross.md` en cross-repo) — **le même**, jamais l'autre ·
`<ARBITRAGES_PASSE_1>` → la rubrique **Arbitrages délibérés** du rapport de
l'Étape 6, recopiée verbatim, ou `aucun` si ce rapport n'en portait pas — un
correcteur neuf est le seul lecteur qui reste à ce motif · `<FINDINGS_BRUTS>` →
les `U` findings uniques, numérotés, composés selon les règles ci-dessous — la
**liste agrégée** de l'Étape 6.4.5 en dosage `deep`, le rapport unique en dosage
`light` :

- **Verbatim.** Le texte de chaque finding est recopié tel quel. Tu ne le résumes
  pas, ne le reformules pas, ne le hiérarchises pas, n'en retires aucun — tu n'as
  pas lu le diff, tu n'es pas en position de juger, et un finding retiré ici est un
  rejet silencieux dont personne ne verrait la trace.
- **Sans attribution ni comptage.** Aucune mention du relecteur qui l'a remonté, du
  nombre de relecteurs, du dosage, ni du nombre de rapports vides. Ces informations
  sont ta preuve, pas la sienne : les lui donner lui rendrait exactement la matière
  qu'il ne doit plus pouvoir attester. ⚠️ `<ARBITRAGES_PASSE_1>` n'y contrevient
  pas : cet interdit porte sur les **relecteurs**, et cette ligne vient du propre
  rapport de l'implémenteur — elle ne dit rien de la revue.
- Si `U` vaut **0**, ne lance aucun correcteur : il n'y a rien à corriger. Passe
  à l'Étape 6.6 avec un registre vide.

⏳ **Attends sa table de dispositions avant l'Étape 6.6**, exactement comme tu as
attendu la notification de fin de l'implémenteur à l'Étape 6. Il travaille en
background : enchaîner sans l'attendre te ferait publier un registre à
dispositions vides, et l'Étape 6.7 `/send`-erait un arbre qu'il est en train
d'éditer.

⛔ **Un seul tour.** Quand le correcteur a rendu ses dispositions, tu ne spawnes
pas de seconde vague de relecteurs, même si ses corrections sont substantielles.

---

## Étape 6.6 — Registre de revue (rédigé par TOI)

Tu as maintenant les deux colonnes : les findings **d'entrée** (tes rapports) et
les **dispositions** de sortie (la table de l'implémenteur). Croise-les et publie
le registre — c'est un **constat**, pas une déclaration recopiée :

```
Revue : <n> relecteur(s) · R remontées · U findings uniques après fusion
| # | Finding (titre court) | Relecteur | Disposition | Sévérité | Axe |
|---|---|---|---|---|---|
| 1 | …                     | A         | corrigé (<sha>) | mineur | 2 |
| 2 | …                     | A, C      | escaladé — E1 : <justification> | bloquant | 1 |
| 3 | …                     | B         | ticket créé — E2 : <id> | — | 4 |
| 4 | …                     | C         | écarté — hors critère : <justification> | bloquant | — |
Contrôle : U uniques = U disposés ✓
Escalade de spec (première passe) : aucune | <résumé — hors équation, Étape 6.6.5>
Constat d'orchestrateur : aucun | <résumé — hors équation, Étape 6.6.5>
git status pendant la revue : propre | A ÉCRIT — <ce qui a bougé> | constat impossible — <ce que dit l'erreur>
Régime de correction : correcteur neuf | aucun — U = 0 | aucun — arrêt à l'Étape 6.4
```

- **Deux compteurs distincts, pas un.** `R` = les **remontées brutes** (la somme
  des findings de tous les rapports, avant fusion des doublons). `U` = les
  findings **uniques après fusion**. Trois relecteurs qui remontent le même
  finding donnent `R=3, U=1`. Remplace `R` et `U` par les nombres réels.
- Un finding remonté par plusieurs relecteurs est **une seule ligne**, avec tous
  ses relecteurs dans la colonne « Relecteur » — c'est cette colonne, avec `R`,
  qui mesure la redondance entre dosages. **Source de cette attribution** :
  - En dosage `light` (relecteur unique, pas d'agrégateur) : tu as passé l'appel
    toi-même, l'attribution est directe (`A` pour tout finding).
  - En dosage `deep` : l'agrégateur t'a rendu une liste agrégée **sans**
    attribution (l'implémenteur ne doit rien en
    savoir), mais **la correspondance de l'Étape 6.4.5 la reconstruit pour toi** :
    chaque ligne `Rapport → unique` te dit quel relecteur (1, 2 ou 3, dans l'ordre
    des chemins `<CHEMIN_RAPPORT_1..3>` que tu as toi-même attribués à l'Étape
    6.3) a remonté quel unique (rang 1=`A`, 2=`B`, 3=`C`). Rapproche cette correspondance de la liste
    agrégée pour peupler la colonne « Relecteur » — ne la laisse jamais vide et
    ne l'improvise pas : elle est calculable, pas devinable.
- La colonne **Sévérité** est **recopiée** — du rapport en dosage `light`, de la
  liste agrégée en dosage `deep` — au même titre que le titre court : tu ne la
  formes pas, et tu ne juges pas la gravité. Un rapport qui n'en porte pas laisse
  la cellule à `—` (§ Étape 6.8) ; ⛔ jamais `mineur` par défaut. Elle vient
  **après « Disposition »**, dans l'ordre des champs communs d'un finding du
  fichier de l'Étape 6.8 (relecteur → disposition → sévérité).
  ⚠️ **L'appariement des deux colonnes dans le gabarit ci-dessus est croisé
  exprès, et il n'énonce aucune règle** : un `corrigé` y porte `mineur`, un
  `écarté` et une escalade y portent `bloquant`, un `E2` n'a pas de sévérité du
  tout. La sévérité et la disposition **ne se rabattent pas l'une sur l'autre** —
  un finding `mineur` et vrai se corrige comme les autres, et un `bloquant` peut
  être faux donc `écarté`.
- La colonne **Axe** se recopie de même, après **Sévérité** : la ligne `**Axe**`
  du rapport en `light`, celle de l'occurrence retenue en `deep`. Elle porte un
  chiffre de `1` à `4` ; une ligne `**Axe**` absente, ou qui ne porte pas
  **exactement un** chiffre (« 2, 4 », « 1/3 », du texte), donne `—` ici et
  `axis: null` au fichier de findings — ⛔ jamais un axe choisi par toi,
  jamais le premier d'une liste.
- La ligne **Contrôle** est obligatoire et ne porte **que sur `U`** : autant de
  findings uniques que de lignes disposées. Ne mets jamais `R` dans cette
  équation — `R > U` est le cas **nominal** en `deep`, pas une anomalie, et
  l'équation ne bouclerait pas. Une **disposition manquante** est ici visible
  mécaniquement, puisque tu détiens la liste d'entrée : si les deux nombres
  diffèrent, ne publie pas un total faux — écris-le explicitement, dis quels
  numéros n'ont pas de disposition, et **n'intègre pas** avant de les avoir
  obtenus. **Deux motifs de rejeu, et deux seulement.** Pour ça, **et pour ça
  seulement** — les numéros restés **sans disposition** —, plus un **second motif
  nommé** et lui seul — une disposition présente mais **informe**, c'est-à-dire
  un `écarté — hors critère` dont la justification ne cite aucun constat (puce
  des dispositions ci-dessous) —, **rejoue le bloc `<!-- APPEL:impl-fix -->` de
  l'Étape 6.5** avec les seuls numéros concernés : c'est réclamer une réponse
  manquante ou informe, pas un second tour de revue. L'interdit « un seul tour »
  porte sur les **relecteurs**, et aucun relecteur n'est respawné
  ici. ⛔ Et ce n'est **pas** une relecture du fond : tu n'as pas lu le diff et tu
  ne juges pas si le finding est réellement faux — tu constates qu'une
  justification sans constat n'est pas une justification.
  ⛔ **`n'intègre pas` vaut pour les DEUX motifs, pas seulement pour l'écart
  numérique.** Le second ne se voit pas dans les nombres : un `écarté` informe
  *a* une disposition, donc l'équation boucle `✓` et rien ne te retient
  mécaniquement. **N'intègre pas** — ne passe pas à l'Étape 6.7 — avant d'avoir
  obtenu la justification citant son constat, exactement comme pour une
  disposition manquante. ⚠️ Les préconditions de l'Étape 6.7 qui portent sur le
  registre et l'arbre (un registre **bouclé** et un `git status` propre) sont
  toutes deux satisfaites par un registre à `écarté` informe ; le constat de la
  suite complète (Étape 6.6.6), lui, ne regarde pas le registre : c'est ici, et
  nulle part ailleurs, que ce cas est retenu.
- La ligne **`git status` pendant la revue** rapporte ton constat des Étapes 6.2
  et 6.4 — `propre` ; le détail de ce qui a bougé ; ou `constat impossible` quand
  `dirtyError` / `headError` disent que le constat n'a **pas pu** être fait. Dans
  les deux derniers cas tu t'es arrêté à l'Étape 6.4 et il n'y a ni corrections
  ni intégration. ⛔ **Ne rabats jamais le troisième sur le deuxième** : « a
  écrit » est une accusation, et un constat impossible n'en fournit aucune
  preuve — `dirtyOutput`, `head` et `shaImplResolved` y sont tous vides.
- La ligne **`Régime de correction`** atteste par quel régime les findings ont
  été disposés. **Trois valeurs, et la liste est fermée** : `correcteur neuf` —
  le seul régime nominal depuis l'Étape 6.5 ; `aucun — U = 0` quand il n'y a rien
  eu à corriger ; et `aucun — arrêt à l'Étape 6.4` quand un relecteur a écrit,
  auquel cas `U > 0` sans qu'aucun correcteur ait été lancé — c'est le registre
  d'un arrêt, et les deux premières valeurs y seraient toutes deux fausses. C'est
  un **constat**, au même titre que la ligne `git status` ci-dessus : il n'entre
  pas dans l'équation `U uniques = U disposés`. Un second lancement du correcteur
  pour réclamer une disposition manquante (puce **Contrôle** ci-dessus) ne change
  pas cette valeur : le régime est le même, seul le nombre de lancements diffère.
- ⛔ **Les DEUX lignes `Escalade de spec (première passe)` et
  `Constat d'orchestrateur` du gabarit ci-dessus, qui précèdent toutes deux
  `git status pendant la revue`, sont hors équation au même titre qu'elle** :
  une escalade déclarée en première passe n'est pas un finding, et un constat
  que tu formes toi-même à cette étape (§ Étape 6.6.5) n'en est pas un
  davantage — ni l'une ni l'autre ne rejoint l'équation
  `U uniques = U disposés`. Renseigne `aucune` et `aucun` par défaut. Chacune
  ne porte un résumé d'une ligne renvoyant à l'Étape 6.6.5 que sous SON propre
  déclencheur, jamais sous celui de l'autre : la première, **si le rapport de
  première passe de l'implémenteur en portait une** ; la seconde, **si TU as
  toi-même formé un constat** au sens des trois conditions du § Étape 6.6.5.
- **Vérifie les `corrigé (<sha>)` avant de les recopier.** C'est la seule colonne
  qui reste déclarée par l'implémenteur. Un seul appel rend les trois constats du
  contrôle : l'arbre que tu interroges, l'ensemble légitime, et le contenu de
  chaque SHA annoncé.

  ```bash
  GATE="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd','gate.mjs'))")"
  node "$GATE" dispositions --worktree "<WORKTREE_IMPL>" --sha-impl "<SHA_IMPL>" --sha "<sha annoncé>"
  ```

  **Substitutions résolues à cette étape** : `<WORKTREE_IMPL>` et `<SHA_IMPL>`,
  lus au JSON de l'Étape 6.1 ; `<sha annoncé>` — **un `--sha` par** `corrigé
  (<sha>)` de la table de l'implémenteur, dans l'ordre du registre. Aucun
  `corrigé` → aucun `--sha`, et `announced` sort à `[]`.

  Le champ `ancestry` dit quel arbre tu interroges, et il n'aiguille **aucun**
  contrôle. Quatre valeurs : `"ancestor"` et `"not-ancestor"` sont un **simple
  diagnostic** (la branche a-t-elle été réécrite depuis la revue ?) — ce qui suit
  est identique dans les deux cas ; `"unknown-object"` et `"error"` sont un
  **STOP**.

  ⛔ **`ancestry: "unknown-object"` n'est PAS le régime « amendé ».** Cette
  valeur dit que `<SHA_IMPL>` n'est un objet connu d'**aucune** branche de CE
  dépôt — c'est le signe que `<WORKTREE_IMPL>` désigne le mauvais arbre (le
  voisin, ou le dépôt de session substitué au dépôt cible), pas que le commit a
  été amendé. La rabattre sur `"not-ancestor"` certifierait le `HEAD` d'un arbre
  étranger comme la correction annoncée : **arrête-toi et vérifie
  `<WORKTREE_IMPL>`**. `"error"` — `HEAD` irrésoluble — vaut la même conduite :
  tu ne sais pas si l'arbre est le bon. Dans ces deux cas l'outil **ne calcule
  rien d'autre** : `range` et `announced` sortent à `null`, et il n'y a donc rien
  à exploiter.

  L'ensemble des SHA légitimes, lui, ne dépend d'aucune de ces valeurs : ce sont
  les commits **propres à la branche du ticket**, que `range` calcule contre
  `main` (champ `ref`) — jamais contre `<SHA_IMPL>`, qu'un amend ou un rebase
  périme en silence. ⛔ **`rangeError` non nul → STOP** : la plage n'a pas été
  calculée, `range` sort à `null`, et **tous** les `corrigé` se retrouveraient
  alors `inRange: false` — tu accuserais l'implémenteur de dispositions
  mensongères sur un simple défaut d'outillage. Cas nominal de ce STOP : un dépôt
  cible dont la branche d'intégration ne s'appelle pas `main`.

  Chaque entrée d'`announced` porte ce qu'il faut lire : `inRange` (ce SHA
  **appartient** à la plage) et `isShaImpl` (ce SHA **est** `<SHA_IMPL>`). Deux
  bornes, dont aucune ne dépend d'un état de réécriture. Un SHA absent de la
  plage — trop ancien, donc déjà dans `main`, ou emprunté à la branche d'un voisin,
  qui n'est pas atteignable depuis `HEAD` — n'est pas une correction ; trois
  findings « corrigés » par le même commit d'une ligne non plus. Réclame-lui alors
  la vraie disposition avant d'intégrer.

  ⛔ **`<SHA_IMPL>` appartient à la plage, et n'est pourtant jamais une
  correction.** Tant que le commit relu reste atteignable — le cas ordinaire, celui
  où l'implémenteur AJOUTE son commit de correction plutôt que d'amender — il sort
  `inRange: true`. Il n'est jamais une correction : c'est le **commit relu**, celui
  dont les findings sont sortis. C'est pourquoi `isShaImpl` est **indépendant**
  d'`inRange` : un implémenteur qui réannonce le commit relu n'a rien corrigé.

  Le nombre de corrections que le
  commit annoncé contient se vérifie sur **son** `stat` et son `subject` — les
  deux champs que l'entrée `announced` rend pour le SHA **annoncé** —, jamais sur
  un compte de commits. ⛔ Ne le vérifie **pas sur la pointe**.
- Chaque ligne a exactement une disposition, jamais vide : `corrigé (<sha>)`,
  `escaladé — E1 : <justification>` (ou E3), `ticket créé — E2 : <id>`, ou
  `écarté — hors critère : <justification>`. Les escalades sont ce que
  l'utilisateur doit arbitrer — le registre les expose, ne les enterre pas dans
  la prose.

  ⚠️ **Un `écarté` n'est légitime que sur une FAUSSETÉ constatée** — le scénario
  du finding ne se produit pas, ou son constat est démenti par le code — et sa
  justification **cite** le constat : un `fichier:ligne`, ou une commande et ce
  qu'elle rend. Ni le coût de la correction, ni la faible gravité, ni une
  sévérité `mineur` posée par un relecteur n'en fondent un. Une justification
  qui ne cite **aucun** constat est une disposition **informe** : tu la
  **réclames** au correcteur, par le geste de la puce **Contrôle** ci-dessus
  (rejeu du bloc `<!-- APPEL:impl-fix -->` sur les seuls numéros concernés).
  ⛔ Ce contrôle est un contrôle de **forme** : tu n'as pas lu le diff, tu ne
  juges pas si le finding est réellement faux.

  ⚠️ **Ne confonds pas `écarté` avec le cas ci-dessous.** Un finding levé sur un
  geste de **portée conventionnelle** n'est pas faux — il est hors critère *de
  portée*, ce qui est une décision de *quoi*. Il reste `escaladé — E1` :
  `écarté` ne l'absorbe pas.

  ⚠️ **Un finding levé malgré tout sur un geste de PORTÉE CONVENTIONNELLE se
  dispose `escaladé — E1`.** La règle projetée chez l'implémenteur et le
  relecteur (`rules/maturation.md`, dépôt `claude-config`) dit qu'un tel geste
  ne s'escalade pas **au titre de la portée** ; elle ne dit pas qu'un finding
  levé dessus n'aurait pas de disposition. Corriger supposerait de retirer un
  geste que le dépôt prescrit sans latitude, ou d'élargir le § Portée : deux
  décisions de *quoi*, ce qui est la définition même d'E1. ⛔ Pas `corrigé` :
  il n'y a rien à corriger, et un `corrigé` sans correction brouille la seule
  colonne que le registre existe pour porter. Le déclenchement de l'Étape
  6.6.5 qui s'ensuit est **voulu**. La source applicable est « **registre** », avec ses cinq éléments,
  dont le troisième se lit ici « il n'y a rien à corriger : le dépôt prescrit
  ce geste sans latitude, et en décider autrement est une question de
  *quoi* ». Son cinquième — le diagnostic de méthode — est **omis**, sa
  condition n'étant pas remplie : la cause n'est pas une clause fausse de la
  spec.
- `0 finding` est une sortie parfaitement valide : registre vide,
  `Contrôle : 0 uniques = 0 disposés ✓`.

---

## Étape 6.6.5 — Escalades E1/E3 (écrites, pas seulement publiées)

⛔ **Ne s'exécute que si le registre de l'Étape 6.6 porte au moins
une disposition `escaladé — E1` ou `escaladé — E3`, ou si l'implémenteur a
déclaré une escalade de spec dans son rapport de première passe (cas « spec
contradictoire » de son mode d'emploi, § « Si tu te trouves bloqué »),
ou si TU as toi-même formé un constat d'Étape 6.6 — la troisième source,
bornée par trois conditions cumulatives que le fichier ci-dessous énonce.**
Aucune escalade → aucune section, aucun commit, et rien à lire : va en 6.6.6 —
une section vide dirait qu'un arbitrage a été demandé alors que rien ne l'a
été (même défaut qu'un registre fabriqué en dosage `none`, § Étape 7).
E2 n'est pas concernée : son ticket créé est déjà sa trace durable.

**Sous cette condition, et sous elle seule**, le corps de cette étape est dans
`steps/escalades.md` — résous son chemin, puis lis-le EN ENTIER avec `Read` :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','escalades.md'))"
```

⛔ Si tu ne peux pas lire ce fichier, **ARRÊTE-TOI et signale-le** : ne devine
pas ce qu'il contient, et ne saute pas l'étape en silence.

Le bloc `APPEL:escalade` (prompt d'appel du sous-agent d'escalade, régime
`same-repo` uniquement) **reste ici**, sous ce pointeur ; il ne porte que des
variables, sa conduite vivant dans `prompts/escalade.md`, qu'il lit lui-même :

<!-- APPEL:escalade -->
````
Tu écris une escalade déjà rédigée dans la spec d'un ticket. Voici tes variables :

Ticket : <TICKET-ID>
Worktree : <WORKTREE_IMPL>
Spec (absolu) : <ABSOLUTE_SPEC_PATH>
Fichier d'escalade : <CHEMIN_ESCALADE>
Tag : <TAG_ESCALADE>

Ton mode d'emploi — ré-ancrage, placement, append verbatim, commit — est un
FICHIER, hors de ce worktree. Résous son chemin, puis lis-le EN ENTIER avec
l'outil Read AVANT toute autre action :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','prompts','escalade.md'))"
```

⛔ Si tu ne peux pas lire ce fichier, ARRÊTE-TOI et signale-le. N'improvise pas la
suite et ne travaille pas de mémoire : tout ce que tu dois faire est écrit là.
````

**Substitutions de ce bloc — liste FERMÉE** : `<TICKET-ID>` · `<WORKTREE_IMPL>`
(Étape 6.1, repris **verbatim** du JSON) · `<ABSOLUTE_SPEC_PATH>`, résolu **dans
ce worktree** et jamais dans ton propre checkout · `<CHEMIN_ESCALADE>` (le
fichier que tu viens d'écrire, hors de tout dépôt) · `<TAG_ESCALADE>` → `E1`,
`E3` ou `E1/E3` — il ne sert qu'au message de commit, le titre de l'entrée étant
déjà dans le fichier. ⛔ **Rien d'autre**, et surtout pas le TEXTE de l'escalade :
il passe par le fichier, jamais par le prompt.

Le registre (6.6) et l'Étape 7 continuent de publier les escalades en
conversation : cette étape s'ajoute, elle ne les remplace pas.

---

## Étape 6.6.6 — Constat de la suite complète (avant l'Étape 6.7)

Le SHA que `/send` va intégrer doit avoir passé la suite **complète** du projet,
et ce constat est le tien : aucune étape de `/send` ne la joue (ses garde-fous
de cohérence ne sont pas la suite — `commands/send.md`, § Règles strictes).
**Sauf en mode suite unique** (`verifyCible`, SKILL-278) : la suite complète est
celle de `send.mjs` en 6.7, ton constat ici n'est qu'une vérification ciblée, et
tu ne joues jamais toi-même la suite complète. Ce constat a
lieu après l'Étape 6.6.5, escalades écrites : le HEAD du worktree ne bougera
plus avant l'intégration. Relève-le :

```bash
git -C "<WORKTREE_IMPL>" rev-parse HEAD
```

**Vérification déclarée (SKILL-185).** Relève `<checkout_principal>` : l'entrée
`branch refs/heads/main` de `git -C "<racine_cible>" worktree list --porcelain`,
le critère de `mainWorktree` (`send.mjs`) — `verify.mjs` lit ainsi le même
`flow.json` que `send.mjs` en 6.7 (D0 de SKILL-278). `test -f "<checkout_principal>/.claude/flow.json"`
réussit d'ordinaire — le constat de l'Étape 1 l'a établi. S'il échoue, le fichier
a quitté `main` depuis le constat de l'Étape 1 : **anomalie**, STOP, ticket
`wip`. S'il réussit, lance **toujours**, quelle que soit la ligne `Suite complète` du
correcteur, `node "<verify.mjs>" --config-root "<checkout_principal>" --cwd
"<WORKTREE_IMPL>"` (chemin par `homedir()`, `tools/flow/verify.mjs`), dans son
propre appel shell, en `run_in_background: true`. Il lit `verify` dans le
checkout principal, jamais dans le worktree, et y joue la liste. Quand `verify` existe, la ligne `Suite complète`
du correcteur n'est pas lue : tu décides sur le code de sortie. S'il porte aussi
`verifyCible` (mode suite unique, SKILL-278), le script joue cette étape-là
ciblée (`--changed` sur le merge-base) : `VERIFIED` atteste alors une
vérification ciblée, et la suite complète est celle de `send.mjs` en 6.7.
Attends sa notification, puis :

- `0` avec `VERIFIED <sha>` égal au HEAD relevé ci-dessus → ce `<sha>` est le
  SHA vérifié : va en 6.7 ;
- `0` avec `VERIFIED` différent du HEAD → **anomalie**, STOP, ticket `wip` ;
- `3` → **anomalie** : conduite de la branche « rouge » ci-dessous, le récap
  nomme l'étape rouge et son log ;
- `9` → STOP, motif « environnement du worktree » ;
- `2`, `6`, `7`, ou tout code hors table → STOP, sortie relayée ;
- `10` (pas de clé `verify`) → les trois branches ci-dessous.
  En dosage `none` sans escalade de première passe, le code `10` mène
  directement à l'Étape 6.7 : ce cycle n'a jamais eu de constat de suite
  complète (SKILL-191). Avec une escalade de première passe (détour de
  l'Étape 6.2 par 6.6.5), les trois branches ci-dessous s'appliquent : le commit
  d'escalade a déplacé le HEAD.

Le SHA **vérifié** est, avec un correcteur (Étape 6.5), le `<sha>` de la ligne
`Suite complète : <commande(s)> → <compte vert> sur <sha>` de ses dispositions ;
sans correcteur, `<SHA_IMPL>`, que l'implémenteur a vérifié (étape 4 de sa
« Discipline SDD »). Les commandes de vérification sont celles que nomme le
`CLAUDE.md` du worktree (typiquement `npm test` **puis** `npm run typecheck`) :
si ce `CLAUDE.md` n'en nomme qu'une (cas de `claude-config` : `npm test`), cette
seule commande est « toutes » — ne lance jamais un typecheck que le projet ne
définit pas. Trois branches :

- ligne présente avec **toutes** les commandes de vérification — quand le projet
  en nomme deux, une seule des deux est **partielle** — et `<sha>` égal au HEAD
  du worktree (sans correcteur :
  `<SHA_IMPL>` égal au HEAD ; un SHA abrégé est égal s'il préfixe le HEAD)
  → suite : va en 6.7 ;
- ligne absente, partielle, ou `<sha>` différent du HEAD (un commit d'escalade
  de 6.6.5 compris ; sans correcteur : `<SHA_IMPL>` différent du HEAD) → joue
  **toi-même** les commandes de vérification dans le worktree de l'implémenteur,
  chacune dans son propre appel shell, sans pipe (`commands/send.md`, § Règles
  strictes) : `cd "<WORKTREE_IMPL>" && npm test`, puis le typecheck s'il existe, ou ce que
  nomme le `CLAUDE.md` du projet. Toutes vertes → va en 6.7 ;
- rouge → **anomalie** : STOP avant l'Étape 6.7. Le ticket reste `wip`, les
  escalades déjà écrites en 6.6.5 restent, et le récap nomme la commande et les
  tests rouges.

---

## Étape 6.7 — Intégration

L'implémenteur n'invoque jamais `/send` : c'est toi qui intègres, une fois le
registre bouclé. Vérifie que son worktree est propre — **chaque** commande porte
son propre `cd` : le répertoire courant du shell n'est pas supposé persister
d'une commande à l'autre :

```bash
cd "<WORKTREE_IMPL>" && git status --porcelain
cd "<WORKTREE_IMPL>" && git rev-parse --abbrev-ref HEAD
```

- Sortie de `status` **non vide** : **stopper** — il reste du travail non commité,
  ce n'est pas à toi de le commiter.
- La branche doit être celle de l'implémenteur (`worktree-agent-*`), jamais `main`.

Puis intègre par `tools/flow/send.mjs` — le seul pipeline de `/send` (SKILL-184,
SKILL-233 ; `flow.json` constaté à l'Étape 1) : rebase, cohérence,
fast-forward, hooks `merge`/`ship`, push en mode `push`. Lance
`cd "<WORKTREE_IMPL>" && node "<send.mjs>"` (chemin par `homedir()`), dans son
propre appel shell (`commands/send.md`, § Règles strictes), en
`run_in_background: true` ; ses arguments de
re-vérification, au premier cas qui s'applique :

1. le `.claude/flow.json` du checkout principal porte `verify` (SKILL-185) → un
   `--reverify` par entrée de `verify`, dans l'ordre, et `--verified-sha` la
   valeur de `VERIFIED` (6.6.6) ;
2. chaque commande de vérification de l'Étape 6.6.6 est un script npm
   (`npm test` → `test`, `npm run <x>` → `<x>`) → un `--reverify` par
   commande, `--verified-sha` = le SHA constaté vert en 6.6.6 ;
3. ni `verify` ni tous scripts npm → lancé **sans** `--reverify` ni
   `--verified-sha` : le cycle s'intègre, mais ces commandes ne sont **pas**
   rejouées après le rebase — seule la cohérence du script l'est, quand le
   worktree a un `package.json` ; sans `package.json` (cas nominal ici), le
   script saute aussi la cohérence (D4, sa ligne « garde-fous de cohérence
   sautés ») : **rien** n'est rejoué après le rebase. **Limite déclarée**
   (SKILL-233, D5) : le récap de l'Étape 7 nomme les commandes non rejouées,
   et la cohérence quand elle a été sautée.

Quand aucun SHA vérifié n'existe — dosage `none` sans constat de 6.6.6
(SKILL-191, Étape 6.2) —, le script est lancé **sans** `--reverify` ni
`--verified-sha` (il refuse l'un sans l'autre) : sa cohérence après rebase est
alors le seul rejeu — et sans `package.json`, **rien** n'est rejoué (D4), ce
que le récap de l'Étape 7 nomme (« cohérence »).

Sa re-vérification **est** le constat de la suite complète après le rebase : il
la rejoue sur chaque SHA rebasé, avant chaque fast-forward, re-rebase compris.
En mode suite unique (`verifyCible`, SKILL-278), elle est la **seule** suite
complète du ticket : le script saute celle d'entrée et la joue sous verrou même
quand le rebase ne change pas HEAD.
`<sha_final>` est la valeur de sa ligne `SHA_FINAL`, écrite après le
fast-forward réussi et seulement là — jamais un SHA relevé avant, que le rebase
rend mort.
Attends sa notification, puis : `0` → 6.8 avec `SHA_FINAL` ;
`8` → 6.8 avec `SHA_FINAL` (ticket intégré), refus de push
reporté à l'Étape 7 ; `7` → **anomalie**, STOP, ticket `wip`, comme un rejeu
rouge ; tout autre code → arrêt, sortie relayée : pas de 6.8, ticket `wip`, et
aucun `<sha_final>` à relever ni à inventer.

- En cross-repo, le `main` dans lequel `/send` fast-forwarde est celui du repo
  cible — donc, quand la cible est `claude-config`, **le checkout live**. C'est
  voulu : c'est là que le livrable doit atterrir. Rien d'autre n'y est touché.
- **Aucun `cd` ne "reste" nulle part** : le cwd ne persistant jamais d'une
  commande à l'autre, il n'y a rien à reposer après `/send` — la commande
  suivante, où qu'elle soit écrite (un second ticket, une vérification, un
  autre `/send`), repart de la racine de la session comme toujours. Ne
  réintroduis pas un `cd` d'état pour « y revenir » : ce serait retomber sur la
  prémisse même que ce ticket corrige.

- ⛔ **Ne lance JAMAIS `/deploy`** : si le message de `/send` affiche
  « → Lance /deploy », c'est une suggestion pour l'utilisateur. Le deploy en prod
  est une décision humaine.
- **Conflit de rebase sur les artefacts du backlog** : le script le résout
  lui-même (`regen-generated.mjs`). Code `4` → un vrai
  conflit → **arrête et signale**, ne résous rien à la main.

`<sha_final>` (la ligne `SHA_FINAL`) — et lui seul — est le SHA que tu afficheras à l'Étape 7 et passeras à
l'écrivain de l'Étape 6.8. Il diffère de `<SHA_IMPL>` dans **deux** cas, pas un
seul :
1. l'implémenteur a corrigé (commit `fix(…)` ajouté, ou commit amendé) ;
2. l'Étape 6.6.5 a ajouté son commit `docs(<TICKET-ID>): escalade` — **sans
   qu'aucune correction n'ait eu lieu**. `<SHA_IMPL>` n'est que l'ancre de la
   revue ; après un amend, un rebase, ou ce commit d'escalade, il ne désigne
   plus rien. Ni l'un ni l'autre n'est une anomalie : c'est le fonctionnement
   attendu de l'Étape 6.6.5 et du rebase de `/send`.

---

## Étape 6.8 — Mesure (écrite, pas publiée)

Le registre de l'Étape 6.6 est **publié en conversation, puis meurt avec la
session**. Cette étape en écrit la part durable : **un fichier JSON par cycle de
ticket** dans le dépôt de données `~/sdd-metrics`, produit par
l'écrivain `tools/review-log/write.mjs`. Tu ne rédiges rien — tu lui passes ce
que **tu** as calculé (les compteurs `R`/`U`, l'attribution par rang, la
disposition de chaque finding) ; les tokens et le rang du lancement, eux, sont
**lus** dans le transcript, jamais déclarés.

⚠️ **C'est TOI qui lances cette commande, depuis ton propre outil shell.** Lancée
par un sous-agent, elle mesurerait le transcript **du sous-agent** — une autre
quantité, silencieusement.

```bash
WRITER="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','review-log','write.mjs'))")"
node "$WRITER" \
  --ticket "<TICKET-ID>" --project "<project>" --repo "<racine_cible>" --mode "<mode>" \
  --sha "<sha_final>" --date "<date>" \
  --model "<model>" --effort "<effort>" --review "<review>" \
  --dosage "<dosage>" --reviewers "<n_relecteurs>" --lenses "<lentilles>" --r "<R>" --u "<U>" \
  --findings-file "<chemin_findings>"
```

**Le fichier de findings s'écrit AVANT la commande, par l'outil `Write`** —
jamais assemblé en shell (ni heredoc, ni `echo`) : un titre de finding est du
texte libre recopié d'un rapport, qui cite le code entre backquotes, et il ne
traverse ainsi aucun shell. Écris-le dans ton répertoire temporaire, et passe à
`node` le **chemin absolu natif** que `Write` a reçu (sous Windows `C:\…` ou
`C:/…`, jamais `/c/…` ni `/tmp/…`, que `node.exe` ne résout pas) ; l'écrivain ne
le supprime pas.

C'est un tableau JSON, un objet par finding unique du registre de l'Étape 6.6,
les clés dans cet ordre, par exemple
`[{"i": 2, "reviewers": ["A", "C"], "disposition": "corrigé", "severity": "bloquant", "axis": 1, "ref": "9f2c1ab", "title": "le SHA annoncé n’existe pas"}]`.
`i` est le numéro du registre (**entier ≥ 1**) ; `reviewers`, les lettres de sa
colonne Relecteur ; `disposition` est un énuméré fermé
(`corrigé` · `E1` · `E2` · `E3` · `écarté`) ; `severity` est `null` ou un énuméré fermé
(`bloquant` · `mineur`) ; `axis` est l'entier de la colonne Axe, `null` pour
son `—` ; `ref` est le SHA (pour `corrigé`) ou l'identifiant du
ticket (pour `E2`), `null` sinon — et une `ref` non nulle sur toute autre
disposition fait **échouer** l'appel ; `title` est le titre court du registre,
recopié tel quel. **Zéro finding unique → `[]`**, ce qui est un constat
parfaitement valide.

⚠️ **Une sévérité absente ne se choisit pas.** Un rapport peut arriver sans
ligne `**Sévérité**` — relecteur hors format, cas que `prompts/aggregator.md`
prévoit explicitement. Comme pour `ref` (« `null` sinon »), **`severity` vaut
`null`**, et la cellule du registre porte `—`. ⛔ Jamais `mineur` par défaut, ni
aucune autre valeur choisie par toi. L'écrivain enregistre `severity: null`.

⚠️ **Le `ref` d'un finding est relevé AVANT le rebase de `/send`.** Il vient du
registre de l'Étape 6.6, donc d'avant l'intégration de l'Étape 6.7 — à la
différence de `<sha_final>`, toujours relevé APRÈS. Il peut donc ne plus
désigner le commit réellement livré (réécrit par le rebase, ou emprunté à une
autre branche) : c'est l'écrivain lui-même qui le constate, via
`shaReachableFromBranch` (SKILL-56, aux côtés de `refVerified`).

En dosage `none`, les cinq derniers flags n'ont pas d'objet — personne n'a
cherché, et `0` serait une preuve inventée ; il n'y a pas de fichier de
findings. La commande devient :

```bash
WRITER="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','review-log','write.mjs'))")"
node "$WRITER" \
  --ticket "<TICKET-ID>" --project "<project>" --repo "<racine_cible>" --mode "<mode>" \
  --sha "<sha_final>" --date "<date>" \
  --model "<model>" --effort "<effort>" --review "<review>" \
  --dosage "<dosage>"
```

**Substitutions de cette commande — liste fermée, rien d'autre** : `<TICKET-ID>` ·
`<project>` (le nom du projet cible — `claude-config` pour le repo harnais) ·
`<racine_cible>` et `<mode>` (Étape 1) · `<sha_final>` (le `git rev-parse HEAD`
de l'Étape 6.7, **repris verbatim**, jamais retapé) · `<date>` (la date du jour,
telle que le contexte `currentDate` te la donne — jamais déduite d'un horodatage
de commit, d'un nom de fichier ni du début de la session : la date ne s'invente
pas) · `<model>` et `<effort>` (le bloc exec de l'Étape 2, recopiés tels quels) ·
`<review>` (le champ `review` du frontmatter, Étape 2 — **si le frontmatter n'en
porte pas**, cas des tickets historiques, **omets le flag** : l'enregistrement
notera l'absence, il ne recopiera pas le défaut `light`) · `<dosage>` (le dosage
réellement appliqué, Étape 6.2 — il diffère de `<review>` quand le frontmatter
n'en portait pas) · `<n_relecteurs>` · `<lentilles>` (les lentilles réellement
données à l'Étape 6.3, une par relecteur dans l'ordre de lancement : `1,2,aucune`
en `deep`, `aucune` en `light`) · `<R>` et `<U>` (les deux compteurs du
registre de l'Étape 6.6) · `<chemin_findings>` (le chemin absolu natif du
fichier de findings que tu viens d'écrire).

⚠️ **En vague de plusieurs tickets, chacune de ces valeurs vient du ticket que tu
enregistres** — `<sha_final>`, `<R>`, `<U>`, `<n_relecteurs>` et chaque
finding du fichier compris : un fichier par ticket.

**L'écrivain est `no-op` si le dépôt de données est absent** : quand
`~/sdd-metrics` n'existe pas, n'est pas un répertoire, ou ne porte pas
de `.git`, il n'écrit rien, dit pourquoi sur stderr et **sort en 0**. Un code 0
sans chemin sur stdout n'est donc **pas une panne** — c'est le motif qu'il faut
reporter à l'Étape 7. Il ne crée ni le dépôt ni son `.git`, et ⛔ **aucun
`backlog init` n'y est lancé, jamais** : ce dépôt n'a ni specs ni tickets.

Un transcript introuvable ou illisible **ne fait jamais échouer** l'écrivain : il
enregistre des `null` **avec leurs motifs**.

- ⛔ **Ne rédige jamais ce fichier à la main**, ni ne le corrige après coup. Si la commande échoue (code 1), corrige **l'appel**, pas le fichier.
- ⛔ **Ne commite jamais dans le dépôt `~/sdd-metrics`**, et n'y lance aucun `git`
  mutant. Les enregistrements s'accumulent dans l'arbre de travail ; leur commit
  est un geste **groupé de l'utilisateur**.
- ⛔ **Ne saute pas cette étape en dosage `none`** : c'est justement le cycle qui
  doit produire un `reviewed: false`.

---

## Étape 7 — Confirmation

Une fois le cycle terminé, afficher :

```
✓ TICKET-ID livré.
  Modèle     : <model>
  Effort     : <effort>
  Revue      : <review> (<n> relecteur(s) vierge(s), spawnés par l'orchestrateur)
  Repo       : <racine_cible>
  Commit     : <sha final, Étape 6.7>
  /send      : ✓ intégré dans main [— non rejouées après rebase : <commandes>[, cohérence]] | <erreur>
  Mesure     : <chemin du fichier écrit, Étape 6.8> | <motif de non-écriture>
  Étapes lues : <les entrées de steps, ou « aucune »>
  Implémenteur : <puce `Run rouge :`, verbatim> | ⚠️ run rouge non attesté
  Correcteur   : <puce `Run rouge :`, verbatim> | ⚠️ run rouge non attesté
```

La mention entre crochets de la ligne **/send** n'apparaît que dans le cas 3 de
l'Étape 6.7 : elle nomme les commandes de 6.6.6 que le script n'a pas rejouées
après le rebase (limite déclarée de SKILL-233).

Les lignes **Implémenteur** et **Correcteur** reprennent **verbatim** la puce
`Run rouge :` du rapport final de l'implémenteur (Étape 6) et, s'il y a eu
correction, celle du correcteur (Étape 6.5) ; sans correction, la ligne
**Correcteur** est omise. Puce absente du rapport concerné →
`⚠️ run rouge non attesté` à sa place, sur la ligne de ce rapport. Aucun
blocage : la constatation est rendue visible, la sanction reste la revue (axe 1
de `prompts/reviewer.md`).

La ligne **Étapes lues** énumère **tous** les fichiers de `steps` (Étape 1) : chacun
lu pendant le cycle y figure tel quel, chacun non lu y figure marqué `non lu` —
jamais omis. C'est ce compte qui rend visible une étape sautée.

La ligne **Mesure** porte le chemin absolu rendu par l'écrivain, ou — quand rien
n'a été écrit — le **motif** qu'il a affiché sur stderr (dépôt de données absent,
par exemple). ⛔ Ne la laisse jamais vide et n'omets jamais le motif : un no-op
silencieux est indiscernable d'une mesure oubliée.

suivi du **registre de l'Étape 6.6** et des escalades éventuelles (E1/E3), qui sont
ce que l'utilisateur doit arbitrer — cf. Étape 6.6.5 pour leur écriture durable.

En dosage `none`, les Étapes 6.3 à 6.6 n'ont pas eu lieu : écris la ligne
`Revue : none — aucune gate, aucun relecteur spawné` et **ne publie aucun
registre**. ⛔ N'en fabrique surtout pas un vide : `Contrôle : 0 uniques = 0
disposés ✓` signifie « des relecteurs ont cherché et n'ont rien trouvé », et
serait ici une preuve inventée — le défaut même que ce dispositif combat.
L'Étape 6.6.5 a pu s'exécuter quand même (sa seconde source, § Étape 6.2) :
si c'est le cas, mentionne-le ici en une ligne, sans le compter dans un
registre qui n'existe pas.

⚠️ **Vérifier, ne pas croire** : un sous-agent peut retourner « completed » en
s'étant arrêté en plein milieu (tests à moitié écrits, aucun commit). Confirmer que
le commit `feat/fix(<TICKET-ID>):` est **réellement sur main** avant de croire un
rapport — et que le statut du ticket est bien passé `merged`/`shipped` :

```bash
git -C "<racine_cible>" log main --oneline -5
```

⚠️ Ce contrôle final est le dernier endroit où « tout marche, mais dans le mauvais
arbre » peut encore être attrapé — à condition de regarder le `main` du repo
**cible**. Sans `-C "<racine_cible>"`, tu constaterais l'absence du commit dans le
main de la session et conclurais à un échec, ou pire, tu verrais passer cinq commits
sans rapport et te déclarerais satisfait.

Enfin, en cross-repo, le worktree de l'Étape 5.7 t'appartient : il n'est **pas**
nettoyé par le harnais. Une fois le ticket livré, signale son chemin à
l'utilisateur (`git -C "<racine_cible>" worktree remove "<chemin_worktree>"` quand
il n'en a plus besoin) — ne le supprime pas de toi-même, les escalades E1/E3
peuvent encore avoir besoin de l'arbre.

---

## Règles strictes

- Ne **jamais** éditer `specs/backlog.md` / `backlog.json` / le frontmatter d'un
  ticket à la main — ni toi, ni le sous-agent. Le statut est posé par les hooks
  (`hook start` ici, `hook merge`/`ship` au `/send`). Toute mutation manuelle passe
  par l'outil global (`backlog set|mature|new`).
- Ne **jamais** réintroduire un fait spécifique à un projet dans ce skill (stack,
  ORM, hébergeur, nom de fichier). Le `CLAUDE.md` du projet fait foi.
- Ne **jamais** lancer plusieurs agents sur le **même ticket** (le statut `wip` de
  l'Étape 1.5 est ton signal).
- Ne **jamais** ignorer une dépendance non-livrée sans confirmation explicite de
  l'utilisateur (Étape 4).
- **Où ton tour se termine — liste fermée.**
  1. **Étape 1.5 ou Étape 4** — une confirmation demandée par le skill
     (ticket déjà `wip`, Étape 1.5 ; dépendance non livrée, Étape 4).
  2. **`run_in_background: true`** — l'attente de la notification d'un agent
     ou d'une commande lancés avec ce drapeau (Étapes 5.5 et 6,
     `backlog-transition.mjs` ; Étape 6, implémenteur ; Étape 6, pause avant
     un rejeu ; Étape 6.5, correcteur ; Étape 6.7, `send.mjs`).
  3. un **STOP** — étape en échec, garde défavorable, fichier illisible.
  4. **Étape 7** — sa fin, quand la consigne reçue ne demande rien après ce
     cycle.

  Hors de ces quatre, l'étape suivante part dans le **même message** que la
  sortie de l'étape courante. Une phrase qui annonce une action
  (« je lance… ») sans l'appel correspondant dans le même message est le
  **symptôme** que cette liste ferme, jamais un critère.
- **Gate de revue — c'est TOI qui la conduis**, l'implémenteur n'en connaît que le
  tri des findings :
  - Le relecteur est spawné **sans `isolation`** et n'écrit **jamais dans le
    dépôt relu** — sa seule écriture licite est son propre rapport, dans
    `<CHEMIN_RAPPORT>` (Étape 6.3, dosage `deep` uniquement), un chemin **hors de
    tout dépôt**. Sa consigne read-only sur le dépôt est **déclarative** — il
    conserve techniquement Write/Edit — donc la garantie réelle est le constat
    d'état du worktree avant/après, **que tu fais toi-même** en invoquant
    `tools/sdd/gate.mjs` (verbes `start` puis `integrity`, Étapes 6.2 et 6.4) :
    l'outil constate, c'est toi qui lis son JSON et qui décides. Différence →
    STOP.
  - Le prompt du relecteur est **figé**. Ne jamais y laisser filtrer un résumé, une
    justification ou un commentaire sur le travail relu : ce serait injecter un
    biais dans un contexte vierge, et c'est le seul vrai vecteur de contamination.
  - Le SHA et le worktree passés au relecteur sont **lus programmatiquement**
    (Étape 6.1), jamais recopiés d'un rapport : une transcription à 39 caractères
    au lieu de 40 fait échouer l'assertion de localisation, et ça s'est produit.
  - Aucun finding n'est **rejeté en silence**, ni par toi en composant
    `<FINDINGS_BRUTS>`, ni par l'implémenteur en les triant : chaque finding
    ressort du tri avec une disposition **motivée**, publiée au registre. La
    gravité se **constate** — c'est le relecteur qui la pose, dans son champ
    **Sévérité** — et elle ne décide d'**aucune** disposition. ⛔ Ne recopie pas
    ici la liste des cases : son domicile est le mode d'emploi de l'implémenteur
    (`prompts/impl-same.md` / `prompts/impl-cross.md`, § « Si tu es repris avec
    des findings »), et une troisième copie divergerait.
  - **Un seul tour** de revue. Pas de boucle de polissage.
  - `review` **absent = `light`**. Ne jamais écrire de valeur par défaut dans le
    frontmatter : le défaut vit ici, dans le consommateur.
- Le `/send` est fait par **toi**, depuis le worktree de l'implémenteur (Étape 6.7),
  jamais par le sous-agent.
- **Repo cible — le repo de la session n'est qu'un défaut.** Le ticket appartient au
  repo où vit son livrable (`specs/skill-01.md`), pas à celui d'où on tape la
  commande. En mode cross-repo :
  - **jamais** `isolation: "worktree"` (il forkerait le repo de la session) ;
  - **jamais** une commande `git` sans `-C` : `git worktree list`, `cat-file`,
    `log main` répondent tous, sans broncher, à propos du repo de la session ;
  - le worktree se monte **hors** de l'arborescence du repo cible, et l'assertion
    « pas sous la racine cible » (Étape 4.5) est vérifiée avant le récap, donc
    avant création ;
  - le sous-agent verrouille son shell par **assertion de branche**, pas par la
    sonde de worktree du mode « même repo » — celle-ci ne sert qu'à découvrir un
    worktree attribué par le harnais, ce qui n'arrive pas ici.
- **Ne jamais écrire dans un checkout live.** Quand le `main` du repo cible est la
  configuration active de l'utilisateur, seules trois écritures y sont permises, par
  **toi** et jamais par un agent : le commit de backlog scopé (`--only`) de l'Étape
  5.5, son rollback `unstart` (même scope, Étape 6, sur refus de l'outil `Agent`)
  et le fast-forward du `/send`. Aucun `checkout`, `reset`, `stash`, `clean`,
  aucune édition de fichier, aucun `npm install`. Le sous-agent, lui, n'y écrit rien
  du tout — son mode d'emploi (`prompts/impl-cross.md`) le lui interdit explicitement.
- **Exception au `--only` — le dé-suivi d'un fichier.** Le dé-suivi
  (`git rm --cached`) dans un checkout live est le seul geste exempté du
  `--only`. **Avant** tout `git rm --cached` dans un checkout live, lis
  `steps/desuivi-checkout-live.md` **en entier** avec `Read` — la séquence
  prescrite et ses deux fenêtres résiduelles y sont ; son chemin se résout par
  `node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','desuivi-checkout-live.md'))"`,
  jamais par un `~` littéral. Si tu ne peux pas lire ce fichier,
  **ARRÊTE-TOI et signale-le** : ne devine pas la séquence.
- Si une étape échoue (résolution, validation, lancement Agent — un refus du
  lancement `Agent` suit le pointeur de l'Étape 6 : rejeu borné, rollback, puis
  STOP) : **stopper**,
  expliquer ce qui a foiré, ne pas continuer.

---

## Référence hors du skill

Le texte de référence de ce skill vit dans `$HOME/.claude/docs/sdd-run-ticket.md` : l'exemple
de bout en bout, la note sur les agents parallèles, la Doctrine de frontière de session et
les motifs des règles des Étapes 6.6 et 6.8. Il n'est jamais nécessaire au déroulé d'un
cycle ; lis-le si tu tiens plusieurs tickets dans la même session.
