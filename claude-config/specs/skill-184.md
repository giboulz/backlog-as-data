---
id: SKILL-184
title: Script de /send (et /sync) pour les projets dotes de flow.json
type: ticket
status: shipped
priority: should
kind: feature
blockedBy: SKILL-183
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-10-20
---

# SKILL-184 — Script de `/send` (et `/sync`) sous `flow.json`

## Problème

Dans `commands/send.md` (560 lignes), **seule l'Étape 1** (composer le message de
commit) demande du jugement. Tout le reste est mécanique : préflight
`node_modules`, tests de cohérence à trois issues, résolution de `<chemin_main>`,
rebase + régénération des artefacts (`tools/rebase/regen-generated.mjs`), tests
rejoués après rebase, fast-forward avec **boucle de 5 tentatives** sur
`merge-base --is-ancestor`, hook backlog `merge` au commit scopé, mode
`ship`/`push`, push des mesures. Moyen de constat :
`grep -nE "^#{2,3} " commands/send.md`.

Fautes d'exécution vécues : `sha_final` relevé avant un ff qui échoue (n=3),
mesures poussées avant d'être écrites, ff bloqué par une session parallèle.
`commands/sync.md` et `commands/sync-all.md` sont mécaniques de bout en bout.

## Décision

Sur un projet doté de `.claude/flow.json` (SKILL-183), `/send` compose le message
(Étape 1) puis délègue le reste à `tools/flow/send.mjs`, qui sort sur des issues
nommées (vert, cohérence rouge, conflit hors artefacts générés, ff refusé après
N tentatives…) que le skill relaie. Même délégation pour `/sync` (et `/sync-all`
si la maturation le confirme). Sans `flow.json` : comportement actuel inchangé.

Option à trancher à la maturation : un message par défaut dérivé du titre du
ticket (`feat(<ID>): <title>`), que le LLM ne fait que confirmer ou amender.

## Portée

Arbitrages de maturation (2026-10-20) qui figent la Décision ci-dessus :

- **Clé `send`** dans `.claude/flow.json`, valeur `true` et seulement `true`
  (toute autre valeur → `FlowConfigError`). L'opt-in est **par clé**, comme
  `deploy` (SKILL-183, `tools/flow/config.mjs`) : `deploy` seul n'engage pas
  `/send`, `send` seul n'engage pas `/deploy`.
- **La config se lit dans le checkout principal** (`<chemin_main>`), jamais
  dans le worktree envoyé : une branche ne choisit pas elle-même son pipeline
  d'intégration (même principe que SKILL-185 pour `verify`).
- **Le message reste au LLM.** Le message par défaut tiré du titre du ticket
  n'est **pas** adopté : la dérivation de l'Étape 1 de `commands/send.md`
  (type, scope, repli) est déjà mécanique et sans question ; la doubler d'une
  seconde source rouvrirait le choix qu'elle tranche.
- **`/sync` et `/sync-all` ne sont pas délégués** (Hors-scope) : trois
  commandes git chacun, aucune faute d'exécution constatée, et `/mature`
  invoque `/sync` par l'outil `Skill` (régime 2 de son Étape 1).
- **« Mesures poussées avant d'être écrites » n'est pas fermé ici.** Dans un
  cycle `/sdd-run-ticket`, `push.mjs` (Étape 4.7 de `send.md`) part avant que
  l'Étape 6.8 n'écrive la mesure du ticket ; le script garde cet ordre, qui est
  celui d'aujourd'hui (Hors-scope).

### 1. `tools/flow/config.mjs` — clé `send`

`KNOWN_KEYS` gagne `send` ; `readFlowConfig` rend `send: true | null`
(`null` : clé absente), à côté de `deploy`.

### 2. `tools/flow/steps.mjs` (neuf) — l'exécuteur de vérifications, extrait

Le lanceur de scripts npm de `tools/flow/deploy.mjs` (`▶`/`✓ (durée)`/`✗ nom :
code ou signal (durée)`, un log par étape sous un `mkdtemp` de `os.tmpdir()`,
40 dernières lignes sur échec, chaîne unique + `shell: true` sous `win32`, logs
par descripteur de fichier) est **déplacé** ici et exporté :
`runSteps(noms, { cwd, deps })` imprime lui-même ses lignes par `deps.out` et
rend `{ ok: true }` ou `{ ok: false, failed: { name, code, signal, durationMs,
logPath, tail } }`. La sortie de `deploy.mjs` est inchangée octet pour octet :
ses tests en sont le juge.

### 3. `tools/flow/backlog-hook.mjs` (neuf) — le bloc de hook, extrait

`parseShipIds`, `shipPaths` (qui lit `backlog.json` par `sansBom` de
`config.mjs`) et la séquence `hook <event>` → `git add` + `git commit --only -m
"chore(backlog): <event>"` → constat `<EVENT> NON COMMITE` sont **déplacés** de
`deploy.mjs` ici, paramétrés par l'événement (`merge`, `ship`) et le checkout
(`cwd`). `deploy.mjs` les **ré-exporte** (`export { parseShipIds, shipPaths }
from './backlog-hook.mjs'`) : l'import de `__tests__/flow-deploy-coherence.test.js`
reste valide.

### 4. `tools/flow/send.mjs` (neuf) — la séquence

> ⚠️ **Supersédé par SKILL-233** : le code `10` ci-dessous n'est plus une délégation déclinée mais un refus outillé (« flow.json absent ou sans `send` »), et `--check-config` s'ajoute aux drapeaux.

Amendé par SKILL-203 : verrou autour des étapes 8 à 11, code 12 ajouté à `EXIT_CODES`.

CLI lancé depuis le worktree à envoyer. Drapeaux : `--message <msg>` (au plus
une fois) ; `--reverify <nom>` (répétable) et `--verified-sha <sha>` (requis
dès qu'un `--reverify` est donné, interdit sinon). Un nom de `--reverify` hors
`SCRIPT_NAME_RE`, ou absent du `package.json` du worktree (`checkScripts`) →
exit 2 avant toute mutation. Tout autre argument → exit 2. Exporte
`EXIT_CODES`, `readDeployMode(root)` et `main(argv, deps)` (I/O injectées,
modèle `deploy.mjs`, chemins des outils globaux résolus par `homedir()` et
injectables) ; garde d'exécution directe par `realpath`. Séquence, chacune
conditionnée au succès de la précédente :

1. **Branche** ≠ `main` (sinon exit 2).
2. **`<chemin_main>`** : l'entrée de `git worktree list --porcelain` dont la
   branche est `refs/heads/main` ; aucune → exit 2.
3. **Config** : `readFlowConfig(<chemin_main>)` ; absente ou `send` à `null` →
   **exit 10**, rien de joué ni de muté ; `FlowConfigError` → exit 2.
4. **Préflight** : `vitest` non résolvable depuis le worktree → `npm install` ;
   échec → **exit 9**.
5. **Cohérence** — Étape 0 de `send.md`, ses trois issues : détection par le
   glob `__tests__/**/*-coherence.test.{js,ts}`, exécution par
   `npm test -- coherence --passWithNoTests`, sortie complète dans un fichier de
   log (dossier `mkdtemp`) ; verte → suite, log supprimé ; sélection vide
   (`No test files found`) → la ligne de constat de `send.md` puis suite ;
   rouge → **exit 3**, chemin du log et ses 40 dernières lignes sur la sortie,
   log conservé.
6. **Commit** — arbre sale (`git status --porcelain --untracked-files=normal`)
   et `--message` donné → `git add -A` puis `git commit -m <message>`, verbatim ;
   arbre sale sans `--message` → **exit 11**, rien commité ; arbre propre →
   rien, `--message` ignoré et dit. Commit en échec → exit 2.
7. **Re-vérification d'entrée** — avec `--reverify` : si `HEAD` ≠
   `--verified-sha` (un commit de l'étape 6, ou un commit tombé depuis le
   constat de l'appelant), `runSteps(--reverify)` tout de suite ; rouge →
   **exit 7**. Le dernier SHA vérifié devient `HEAD`.
8. **Boucle rebase → ff, 5 tentatives au plus** (Étapes 3 à 4 de `send.md`) :
   - `git rebase main` ; échec → `regen-generated.mjs` ; outil absent ou non
     nul → **exit 4**, rebase laissé en cours, sa sortie relayée ;
   - cohérence rejouée (Étape 3.5, mêmes trois issues) ; rouge → **exit 3** ;
   - avec `--reverify`, `HEAD` ≠ dernier SHA vérifié → `runSteps` ; rouge →
     **exit 7**, pas de ff ; vert → ce `HEAD` devient le dernier SHA vérifié ;
   - `git -C <chemin_main> merge <branche> --ff-only` ; succès → sortie de
     boucle ; refus → `git merge-base --is-ancestor main HEAD` : code 1 →
     `main a avancé pendant /send — re-rebase, tentative <n+1>/5` et nouveau
     tour ; tout autre code → **exit 6** ; 5ᵉ refus → **exit 5**, pointe de
     `main` nommée (`git rev-parse --short main`).
9. **`SHA_FINAL <sha>`** — une ligne de la sortie, écrite **après** le ff
   réussi et seulement là : le `HEAD` qui vient d'être fast-forwardé.
10. **Hook `merge`** (`backlog-hook.mjs`, `cwd` = `<chemin_main>`). Ne bloque
    jamais.
11. **Mode** : `readDeployMode(<chemin_main>)`, même grammaire que le parseur
    `node -e` des Étapes 0.1 de `deploy.md` et 4.6 de `send.md` (CRLF, `\b`,
    capture inline) — tenue identique par un test de parité ; `none`/`push` →
    hook `ship` ; `push` → `git -C <chemin_main> push origin HEAD:main` ;
    refus → **exit 8**, la sortie dit que le ff reste valide et nomme
    `git pull --rebase origin main` puis repousser.
12. **Mesures** : `tools/sdd-push/push.mjs` best-effort, code inchangé.
13. **Exit 0** et la confirmation de l'Étape 5 de `send.md` selon le mode,
    suivie de `git -C <chemin_main> log --oneline -5`.

`EXIT_CODES`, liste fermée : 0 intégré · 2 usage, branche, config ou commit
en échec · 3 cohérence rouge · 4 conflit de rebase hors artefacts générés ·
5 ff refusé après 5 tentatives · 6 ff refusé, autre cause · 7
re-vérification rouge · 8 push refusé, ff fait · 9 `npm install` en échec ·
10 délégation déclinée · 11 arbre sale sans message.

### 5. `commands/send.md` — le routage

> ⚠️ **Supersédé par SKILL-233** : la section de délégation est devenue le pipeline unique de `/send` ; le `10` arrête au lieu de reprendre l'Étape 0, et le pipeline en prose (Étapes 0 à 5) est supprimé.

Nouvelle section **« Délégation `flow.json` »** entre le Prérequis et l'Étape 0 :
si `.claude/flow.json` existe **dans le checkout principal** — composer le
message selon l'Étape 1 (règles inchangées) **seulement si** l'arbre est sale,
puis lancer `send.mjs`, chemin résolu par `homedir()` comme les autres outils
du skill (`--message` s'il y a lieu, **jamais** `--reverify` : il est réservé à
`/sdd-run-ticket`), dans **son propre appel shell**, en `run_in_background:
true`, et à la notification :
- `0` → relayer, puis l'Étape 6 (demande en attente), inchangée ;
- `10` → l'Étape 0 et la suite, pipeline actuel — le message déjà composé
  sert l'Étape 1 ;
- `11` → composer le message (Étape 1), relancer une fois ;
- `8` → relayer : le ff est fait, comme l'échec de push de l'Étape 4.6 ;
- tout autre code → **stopper**, relayer, nommer le sens du code (recopié de
  `EXIT_CODES`) ; sur `3`, lire le log nommé.

Sur tout arrêt de cette section, la règle du ⚠️ de l'Étape 6 vaut : la
dernière ligne nomme la demande restée en attente — ce ⚠️ gagne la mention de
la section de délégation dans son énumération. Le § Règles strictes gagne deux
exceptions : le code `10`, qui n'est pas un échec, et `--reverify`, seul cas où
le `/send` délégué lance d'autres tests que la cohérence, et seulement quand
`/sdd-run-ticket` le passe.

### 6. `commands/sdd-run-ticket.md`, Étape 6.7 — le `/send` délégué

> ⚠️ **Supersédé par SKILL-233** : l'Étape 6.7 lance toujours `send.mjs` ; le « chemin actuel » (hors prédicat, et sur `10`) est supprimé, et hors prédicat le script est lancé sans `--reverify`.

Prédicat : le `.claude/flow.json` du **checkout principal** de `<racine_cible>`
(première entrée de `git -C "<racine_cible>" worktree list --porcelain`, comme
le `MAIN` de l'Étape 5.5) porte `send`, **et** chaque commande de vérification
de l'Étape 6.6.6 est un script npm (`npm test` → `test`, `npm run <x>` → `<x>`).
Alors l'Étape 6.7 lance `cd "<WORKTREE_IMPL>" && node "<send.mjs>"` (chemin par
`homedir()`), avec un `--reverify` par commande et `--verified-sha` = le SHA
constaté vert en 6.6.6, dans son propre appel shell, en `run_in_background:
true`, au lieu d'exécuter les commandes de `send.md` une par une. La
re-vérification du script **est** le constat de la sous-section « après le
rebase de `/send` », et `<sha_final>` est la valeur de sa ligne `SHA_FINAL`.
Conduite par code :
- `0` → 6.8 avec `SHA_FINAL` ;
- `8` → 6.8 avec `SHA_FINAL` (ticket intégré), le refus de push reporté à
  l'Étape 7 ;
- `7` → **anomalie**, STOP, ticket `wip` — même conduite qu'un rejeu rouge ;
- `3`, `4`, `5`, `6`, `9`, `11`, `2`, tout code hors table → STOP, comme un
  arrêt de `/send` aujourd'hui : pas de 6.8, ticket `wip` ;
- `10` → chemin actuel.

Hors prédicat, chemin actuel inchangé.

⚠️ `commands/sdd-run-ticket.md` est exactement à son plafond
(`PLAFOND_SKILL` = 111504 octets dans `skill-size-ceiling-coherence.test.js`,
mesuré le 2026-10-20 par `wc -c commands/sdd-run-ticket.md`) : ce ticket
**rehausse** `PLAFOND_SKILL` de la taille mesurée de son ajout, dans le même
commit, commentaire daté compris — décision de portée, pas une convention.

### 7. `tools/sdd/points-d-arret.json` — les arrêts neufs

Chaque ligne ajoutée à `send.md` ou à `sdd-run-ticket.md` qu'attrape le
`filet` du registre (« stopper », « STOP », « notification »…) y reçoit son
entrée (fichier, section, locution, nature) : `reprise-auto` pour les attentes
de notification, la nature d'arrêt correspondante pour les STOP.

### Tests existants retouchés, et la règle pour les autres

Retouchés par ce ticket, et seulement eux :
- `flow-config-coherence` : les `toEqual` stricts sur le retour de
  `readFlowConfig` passent en `toMatchObject` plus une assertion explicite sur
  la clé testée, pour qu'une clé ajoutée (`send` ici, `verify` en SKILL-185)
  ne les fasse plus rougir ;
- `flow-deploy-coherence` : l'assertion « `deploy.mjs` retire le BOM par
  `sansBom` » vise désormais `backlog-hook.mjs` ;
- `skill-size-ceiling-coherence` (S2, plafond rehaussé) ;
- `points-d-arret-coherence` : vert par les entrées du § 7, sans retouche du
  test lui-même.

Tout autre test qui lit `send.md`, `sdd-run-ticket.md`, `deploy.mjs` ou
`config.mjs` reste vert sans retouche ; un rouge y est une escalade, pas une
retouche. Moyen de constat du périmètre : `grep -rln
"send.md\|sdd-run-ticket.md\|tools/flow" __tests__/`, et la suite complète en
est le juge. Aucun ticket `todo`/`wip` ne touche ces fichiers le 2026-10-20
(statuts lus dans `backlog.json`).

## Hors-scope

- `/deploy` et la forme de `flow.json` : SKILL-183 ; la clé `verify` : SKILL-185.
- Les projets sans clé `send`.
- `/sync`, `/sync-all` : non délégués (§ Portée).
- Le message de commit par défaut tiré du titre du ticket : écarté (§ Portée).
- L'ordre `push.mjs` (dans `/send`) → `write.mjs` (Étape 6.8) : inchangé, un
  autre ticket.
- L'Étape 6 de `send.md` (demande en attente) : reste au skill.

## Tests

Fichiers nommés d'après leur sujet ; mutation-témoin en commentaire de chaque
assertion.

**`__tests__/flow-config-coherence.test.js`** (étendu) : `send: true` →
`send: true` ; absente → `null` ; `false`, `1`, `"oui"` → `FlowConfigError` ;
`{ "deploy": […], "send": true }` accepté.

**`__tests__/flow-steps-coherence.test.js`** (neuf) — `runSteps` : ordre,
arrêt au premier rouge, log par étape (contenu de **cette** étape seule),
dossier supprimé si vert, `failed` complet (code, signal, durée), lignes
imprimées une seule fois, `win32` → chaîne unique + `shell: true`.

**`__tests__/flow-backlog-hook-coherence.test.js`** (neuf) — `merge` et
`ship` : ids extraits, chemins lus dans `backlog.json` (BOM, sous-dossier),
`commit --only` limité, constat `NON COMMITE`, outil absent → rien ; **parité**
avec le `sed` extrait des Étapes 4.5 et 4.6 de `send.md` (celle de `deploy.md`
4.0 reste dans `flow-deploy-coherence`).

**`__tests__/flow-send-coherence.test.js`** (neuf) — `main` à deps injectées,
puis bout-en-bout :
- `EXIT_CODES` égal à la table du § 4 ;
- argument inconnu, `--message` en double, `--reverify` sans `--verified-sha`
  ou l'inverse, `--reverify` hors jeu de caractères ou absent de
  `package.json` → 2, rien muté ; branche `main` → 2 ; pas d'entrée
  `refs/heads/main` → 2 ;
- `flow.json` absent du checkout principal, ou sans `send` → 10, même quand le
  worktree en porte un avec `send` (mutation : lire dans le worktree → rouge) ;
- `npm install` en échec → 9 ;
- cohérence rouge (avant, puis après rebase) → 3, chemin de log présent ;
  sélection vide → ligne de constat, suite ;
- arbre sale sans message → 11, rien commité ; avec message → commit verbatim ;
  propre + message → message ignoré et dit ;
- `--reverify` + `--message` sur arbre sale → re-vérification **avant** le
  premier rebase ; `HEAD` = `--verified-sha` et rebase sans effet → aucune
  re-vérification ; rebase qui change `HEAD` → re-vérification, rouge → 7 sans
  ff ; deux tours → re-vérifié à chaque nouveau SHA ;
- conflit hors artefacts (regen non nul, ou absent) → 4 ;
- ff refusé, `main` avancé → re-rebase, 5ᵉ refus → 5 ; autre cause → 6 ;
- `SHA_FINAL` absent de toute sortie sans ff réussi ; présent et égal au HEAD
  ff-é sinon ;
- mode absent → ni `ship` ni push ; `none` → `ship` sans push ; `push` → `ship`
  puis `push origin HEAD:main` ; push refusé → 8, `SHA_FINAL` présent ;
- `readDeployMode` : **parité** avec le parseur `node -e` extrait de l'Étape
  4.6 de `send.md`, sur un corpus (CRLF, `## Deploy: push`, valeur en dessous,
  `## Deployment notes`, absent) ;
- `push.mjs` en échec → code inchangé ;
- **bout-en-bout** : dépôt temporaire avec `main` + worktree de branche,
  `.claude/flow.json` `{ "send": true }` sur `main`, scripts `node -e`, outils
  globaux injectés absents ; vert → `main` fast-forwardé.

**`__tests__/flow-send-wiring-coherence.test.js`** (neuf) :
- `send.md` : section de délégation entre Prérequis et Étape 0 ; elle cite
  `tools/flow/send.mjs` résolu par `homedir()` dans un bloc ```bash,
  `run_in_background`, les codes égaux aux clés de `EXIT_CODES`, et dit que
  `--reverify` n'y est jamais passé ; § Règles strictes porte les deux
  exceptions ; le ⚠️ de l'Étape 6 nomme la section de délégation ;
- `sdd-run-ticket.md`, Étape 6.7 : cite `send.mjs`, `--reverify`,
  `--verified-sha`, `SHA_FINAL`, `run_in_background`, et une conduite pour
  chacun des codes `0`, `7`, `8`.

## Vérification

Depuis le worktree du ticket, après `npm install` :

```bash
npx vitest run __tests__/flow-config-coherence.test.js __tests__/flow-steps-coherence.test.js __tests__/flow-backlog-hook-coherence.test.js __tests__/flow-send-coherence.test.js __tests__/flow-send-wiring-coherence.test.js __tests__/flow-deploy-coherence.test.js
```

```bash
npm test
```

Lancements à blanc, aucun ne peut muter — depuis le worktree du ticket :

```bash
node tools/flow/send.mjs --x
```

(2, argument refusé)

```bash
node tools/flow/send.mjs
```

(10 : le checkout principal de `claude-config` n'a pas de `.claude/flow.json`
— constat : `test -f "$HOME/.claude/.claude/flow.json"` rend 1 le 2026-10-20)

## Challenge

2026-10-20, cas 2 (archi · sceptique), lot SKILL-184 + SKILL-185. Aucun item
« À trancher » ni « À regarder » : issues en **préco non contestée**. Les
objections qui visent SKILL-185 sont dans sa spec.

1. Mesures poussées avant d'être écrites : motif cité, mais l'ordre est reproduit. → **révisée** : nommé « non fermé ici », Hors-scope.
2. `points-d-arret-coherence` déclaré vert alors que le filet attrape les lignes neuves. → **révisée** : § 7, registre dans la Portée.
3. Extraction de `parseShipIds`/`shipPaths` : import de `flow-deploy-coherence` cassé. → **révisée** : ré-export par `deploy.mjs`.
4. Assertion `sansBom` sur `deploy.mjs` rendue fausse par l'extraction. → **révisée** : retouche nommée.
5. `toEqual` stricts de `flow-config-coherence` cassés par `send: null`. → **révisée** : `toMatchObject`, retouche nommée.
6. Premier « SHA vérifié » = HEAD après le commit du script, jamais vérifié. → **révisée** : `--verified-sha` requis, re-vérification d'entrée.
7. Codes 3–9 sans conduite en 6.7, le 8 surtout. → **révisée** : conduite par code.
8. `run_in_background` et résolution de `send.mjs` absents en 6.7. → **révisée**.
9. Chemin de `send.mjs` non prescrit dans `send.md` (projet tiers). → **révisée** : `homedir()`, testé.
10. La demande en attente perdue sur un arrêt délégué. → **révisée** : ⚠️ de l'Étape 6 étendu.
11. Log de cohérence non nommé pour le code 3. → **révisée**.
12. `send` lu dans le worktree, contre le principe de SKILL-185. → **révisée** : lu dans le checkout principal.
13. Code 2 surchargé (arbre sale sans message indiscernable d'une config). → **révisée** : code 11.
14. `--reverify` non validé, `<chemin_main>` introuvable non testé. → **révisée**.
15. Parité du `sed` de `deploy.md` dupliquée. → **révisée** : reste dans `flow-deploy-coherence`.
16. Non-régression : 15 tests nommés sur 44 trouvés par le grep cité. → **révisée** : critère au lieu d'une liste.
17. Troisième copie du parseur `## Deploy`, sans parité. → **révisée** : `readDeployMode` + test de parité.
18. Forme de retour de `runSteps` floue (qui imprime, durée, signal). → **révisée**.
19. § Règles strictes « aucun autre test » contredit par `--reverify`. → **révisée** : exception nommée.
20. Prédicat de délégation en 6.7 quand `verify` existe (lot). → **révisée** dans SKILL-185 (il le remplace).
