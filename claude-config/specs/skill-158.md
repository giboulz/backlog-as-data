---
id: SKILL-158
title: send Etape 3 : conflit de rebase limite aux artefacts generes → regenerer par snapshot et continuer
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: opus
  effort: medium
  review: light
  matured: 2026-09-27
---

# SKILL-158

## Symptôme

Sur un projet backlog-as-data, `/send` s'arrête régulièrement à son Étape 3
(`git rebase main`) sur un conflit qui ne porte que sur `backlog.json` et/ou
`specs/backlog.md`. L'utilisateur débloque à chaque fois à la main (« backlog.json
est un artefact généré »), et la session régénère alors puis reprend.

Cas signalé le 2026-09-27 : dépôt `whereismycard`, branche
`claude/sdd-run-lot-deck-list-06-4c8b99`. Que la branche portait elle-même des
réécritures de `backlog.json` (`chore(backlog): new DECK-LIST-06`,
`docs(DECK-LIST-06): maturation`) est constatable par
`git -C ~/whereismycard log --oneline -8 claude/sdd-run-lot-deck-list-06-4c8b99`.
Que le conflit ne portait **que** sur les artefacts vient du signalement de
l'utilisateur : la branche a depuis atterri sur main, le conflit n'est plus
reconstituable. Le mécanisme, lui, est reproduit par les fixtures du § Tests.

## Cause racine

Deux causes, cumulées :

1. **`/send` n'a aucun régime pour un conflit sur un artefact généré.** Son
   Étape 3 (`commands/send.md`, § « Étape 3 — Rebase sur main ») traite tout
   exit non nul du rebase en « stopper immédiatement ». Or `backlog.json` et
   `specs/backlog.md` sont **réécrits en entier** par chaque `new` / `set` /
   `mature` / `hook` / `snapshot` de l'outil backlog (les deux ensemble :
   `writeArtifacts` du bundle `tools/backlog/backlog.mjs`), des deux côtés : dès
   que la branche et main ont chacune muté le backlog, git voit un conflit
   textuel là où il n'y a rien à arbitrer — la valeur juste est une **fonction**
   du frontmatter `specs/*.md`, qui lui a fusionné proprement. Même défaut dans
   `/sync` (§ « Étape 2 — Rebase sur main ») et dans l'Étape 0.1 de
   `prompts/impl-same.md` (« Conflits → résoudre en gardant l'état de `main` »).
2. **La seule consigne écrite est fausse.** `commands/sdd-run-ticket.md`,
   § « Étape 6.7 — Intégration », puce « Conflit sur `specs/backlog.md` /
   `backlog.json` pendant le rebase » (`grep -n "git show main" commands/sdd-run-ticket.md`),
   prescrit de reprendre la version de main (`git show main:<fichier> > <fichier>`).
   Ça **efface les mutations de frontmatter portées par la branche** : un ticket
   créé ou maturé sur la branche disparaît de `backlog.json`, que le test de
   cohérence (Étape 3.5 de `/send`) compare ensuite byte-à-byte à un snapshot
   frais → rouge. La bonne résolution est de **régénérer** depuis le
   frontmatter tel que le rebase l'a fusionné, pas de choisir un côté.

## Correction attendue

Un conflit de rebase dont **tous** les fichiers en conflit sont des artefacts
régénérables d'un projet backlog-as-data se résout **mécaniquement** —
régénération, `git add`, `git rebase --continue`, en boucle jusqu'à la fin du
rebase — et tout autre conflit arrête comme aujourd'hui. La logique vit dans
**un seul outil**, appelé par les trois sites qui rebasent le worktree de
ticket. L'Étape 3.5 de `/send` (cohérence après rebase) reste le filet.

## Portée

### D1 — Outil neuf `tools/rebase/regen-generated.mjs`

Un seul domicile pour la mécanique (trois consommateurs : `/send`, `/sync`,
`prompts/impl-same.md`). Fichier suivi par git, sur le modèle de
`tools/sdd/preflight.mjs` (ESM, fonctions exportées + `main(argv)`, exécutable
par `node <chemin>`).

**Table des artefacts régénérables** (fermée, écrite une fois dans l'outil) :

| Fichier en conflit | Régénéré par | Écrit par ce verbe | Condition d'adoption (sinon : bloquant) |
|---|---|---|---|
| `backlog.json` | `snapshot` | `backlog.json` + `specs/backlog.md` | `HEAD:backlog.json` existe |
| `specs/backlog.md` | `snapshot` (même appel) | idem | `HEAD:backlog.json` existe |
| `epics.json` | `epic epic-snapshot` | `epics.json` | `HEAD:backlog.json` **et** `HEAD:specs/epics` existent |

(Verbes constatables par `node ~/.claude/tools/backlog/backlog.mjs help` ;
fichiers écrits par `snapshot` : `writeArtifacts` du bundle ; existence sur HEAD :
`git cat-file -e HEAD:<chemin>`.) La condition d'adoption empêche d'amorcer
l'outillage backlog sur un projet qui ne l'a pas adopté (un `specs/backlog.md`
manuscrit legacy) et d'écraser un `epics.json` étranger au backlog :
`epic epic-snapshot` sur un `specs/epics/` absent écrit une liste vide.

**Exports** (chacun listé au § Tests) :

- `classifyConflicts(paths, adoption)` — pure. Reçoit la liste des chemins en
  conflit (séparateur `/`, tels que les rend git) et les faits d'adoption
  (`{ backlog: bool, epics: bool }`) ; rend `{ regenerable, blocking }`.
  Un chemin est `regenerable` s'il est dans la table **et** que sa condition
  d'adoption tient ; sinon `blocking`. Liste vide → deux listes vides.
- `hasConflictMarkers(text)` — pure. Vrai si une ligne commence par
  `<<<<<<< `, `>>>>>>> `, ou vaut exactement `=======` (CRLF toléré).
- `main(argv)` — l'orchestrateur. Il résout d'abord la racine du dépôt
  (`git rev-parse --show-toplevel` depuis le cwd) et exécute **tous** ses appels
  git et verbes backlog avec cette racine pour cwd (`snapshot` lit
  `process.cwd()/specs`). Drapeau optionnel `--tool <chemin>` (défaut :
  `.claude/tools/backlog/backlog.mjs` sous `os.homedir()`, jamais un tilde
  littéral) ; tout autre drapeau, un `--tool` sans valeur ou un positionnel →
  échec, aucun effet (convention des outils de ce dépôt). Boucle :
  1. **rebase en cours** = le dossier `git rev-parse --git-path rebase-merge`
     existe. `rebase-apply` présent à la place (backend `--apply`, ou `git am`
     arrêté) → exit 1 « backend non pris en charge » ; aucun des deux → exit 1
     « aucun rebase en cours » ;
  2. conflits = `git diff --name-only --diff-filter=U` ; liste vide alors qu'un
     rebase est en cours → exit 1 (arrêt non dû à un conflit : ne rien deviner) ;
  3. `classifyConflicts` ; `blocking` non vide → exit 1, message qui **nomme**
     les fichiers bloquants ;
  4. outil backlog absent → exit 1 ;
  5. lancer le(s) verbe(s) requis par `regenerable` (chacun au plus une fois par
     itération) ; un verbe en exit non nul → exit 1, en **relayant sa sortie
     d'erreur** (cas typique : `snapshot` refuse un ticket invalide sans rapport
     avec le conflit — arrêt voulu, voir § Challenge) ;
  6. **ensemble à stager** = tout fichier « écrit par ce verbe » (colonne de la
     table) pour chaque verbe lancé. Un fichier de cet ensemble absent de HEAD
     **et** de l'index (créé par le verbe, jamais suivi) → exit 1 : l'outil
     n'ajoute jamais un fichier au dépôt. Chaque fichier de l'ensemble est relu :
     `hasConflictMarkers` vrai → exit 1 (filet : vue non régénérée) ;
  7. `git add -- <ensemble>` — **tout** l'ensemble, pas seulement les fichiers en
     conflit : `snapshot` réécrit aussi l'artefact qui avait fusionné sans
     conflit, et git refuse `--continue` tant qu'une modification suivie reste
     non stagée (constaté par les deux challengers, git 2.53.0) — puis
     `git rebase --continue` avec `GIT_EDITOR=true` dans l'environnement du
     sous-processus ;
  8. rebase terminé (étape 1 ne voit plus `rebase-merge`) → exit 0 ; rebase de
     nouveau arrêté → retour en 2. **Garde anti-boucle** : le commit en cours
     d'application se lit par `git rev-parse -q --verify REBASE_HEAD` ; même
     valeur qu'à l'itération précédente → exit 1.

  Sur **tout** exit 1, le rebase est **laissé en cours**, jamais `--abort` : c'est
  le comportement actuel de `/send` et `/sync` (l'utilisateur résout ou
  abandonne). Les fichiers déjà régénérés dans l'itération restent dans le
  worktree, non stagés si l'arrêt précède l'étape 7.

**Régimes à couvrir** (tous au § Tests) : les deux artefacts `snapshot` en
conflit ; un seul en conflit pendant que l'autre est réécrit ; plusieurs commits
successivement en conflit régénérable ; conflit mixte ; projet non adopté ;
`epics.json` avec et sans `specs/epics/` ; commit rendu **vide** par la
régénération. Ce dernier est absorbé par git : constaté le 2026-09-27 avec git
2.53.0 sur un dépôt jetable (un commit ne touchant qu'un fichier conflictuel,
résolu à l'identique de main, puis `GIT_EDITOR=true git rebase --continue`) →
exit 0, commit abandonné, rebase terminé, sans `--skip`. Le test (h) le rejoue
plutôt que de le présumer pour d'autres versions.

### D2 — `/send`, Étape 3 (`commands/send.md`)

L'exit non nul de `git rebase main` n'est plus un arrêt direct : `/send` lance
l'outil (bloc bash qui résout son chemin par `homedir()`, comme le `TOOL` des
Étapes 4.5/4.6). Outil en exit 0 → poursuivre à l'Étape 3.5, qui **se relance
obligatoirement** dans ce cas (le rebase a par construction touché
`specs/backlog.md` / `backlog.json`). Outil en exit non nul → **stopper**,
afficher son message, indiquer de résoudre puis relancer — le texte d'arrêt
actuel. Outil `regen-generated.mjs` absent du disque → même arrêt qu'aujourd'hui
(pas de régénération improvisée).

§ Règles strictes, puce « Exit code non-zéro à n'importe quelle étape →
stopper » : ajouter la seule exception — l'exit du rebase de l'Étape 3, qui
passe d'abord par l'outil. Sans elle, les deux clauses se contredisent.

### D3 — `/sync`, Étape 2 (`commands/sync.md`)

Même geste qu'en D2 (même outil, même contrat exit 0 / non nul), même exception
à sa puce « Exit code non-zéro à n'importe quelle étape ». `/sync` n'a pas
d'Étape 3.5 : rien à relancer.

### D4 — `commands/sdd-run-ticket.md`, § « Étape 6.7 — Intégration »

Deux gestes dans cette section, et nulle part ailleurs :

1. Remplacer la puce « Conflit sur `specs/backlog.md` / `backlog.json` pendant
   le rebase » (consigne `git show main:<fichier>`, fausse — § Cause racine) par :
   ces conflits sont résolus par `/send` lui-même (son Étape 3) ; si `/send`
   s'arrête quand même sur un conflit, c'est un vrai conflit → arrêter et
   signaler, ne rien résoudre à la main.
2. La règle « chaque commande `git` que tu exécutes en son nom — Prérequis,
   rebase, hooks — porte le même `cd "<WORKTREE_IMPL>" && ` » s'étend
   **explicitement** à l'appel de l'outil D1 (commande `node`, pas `git`) : sans
   cela l'outil tourne depuis la racine de session, ne voit aucun rebase, et le
   correctif ne s'applique jamais dans le cas qui l'a motivé.

Pièges constatables : `impl-templates-coherence.test.js` (`BODY_ANCHORS`)
interdit la chaîne `git rebase main` dans ce fichier — la nouvelle prose ne
l'écrit pas ; le fichier est sous `PLAFOND_SKILL`
(`skill-size-ceiling-coherence.test.js`), mesuré égal à sa taille actuelle —
les deux gestes réunis ne doivent pas l'allonger (la puce remplaçante compense
l'extension du point 2). Le paragraphe « Ce relevé suppose que l'Étape 3 de
`/send` a réussi » (§ `<sha_final>`) reste vrai tel quel : un arrêt de l'outil
est un « conflit de rebase non résolu ».

### D5 — `prompts/impl-same.md`, Étape 0.1

Après `git rebase main`, en cas de conflit : lancer d'abord l'outil D1 ; exit 0 →
continuer ; exit non nul → la consigne actuelle (garder l'état de main pour ce
qui ne concerne pas ton ticket, sinon arrêter et signaler). La consigne
actuelle, appliquée à `backlog.json`, reproduisait le défaut de D4.

`PLAFOND_PROMPTS` (`skill-size-ceiling-coherence.test.js`) est atteint
exactement (`cat prompts/*.md | tr -d '\r' | wc -c` = la constante, à la
maturation). **Décision de maturation : le plafond est relevé** pour ce geste,
selon la convention du fichier — nouveau commentaire daté au-dessus de la
constante, qui nomme SKILL-158, le poste (l'appel de l'outil à l'Étape 0.1) et
sa raison (sans lui, l'implémenteur reproduit le défaut de D4 sur son propre
rebase), valeur re-mesurée par `npx vitest run skill-size-ceiling` **après**
rédaction définitive, jamais estimée par delta. D5 reste aussi court que
possible.

### D6 — `tools/sdd/points-d-arret.json`

Son `perimetre` inclut `commands/send.md` et `commands/sdd-run-ticket.md`. Les
lignes d'arrêt que D2 et D4 ajoutent, déplacent ou suppriment (dont l'entrée de
la puce remplacée en Étape 6.7) sont reclassées pour que
`points-d-arret-coherence.test.js` (T6–T8) reste vert : une entrée par ligne
attrapée, aucune entrée orpheline.

### Porteurs grepés

`grep -n -i "rebase" commands/*.md prompts/*.md tools/**/*.mjs` (racine de ce
dépôt) : sites qui **rebasent un worktree de ticket** = `send.md` Étape 3,
`sync.md` Étape 2, `impl-same.md` Étape 0.1 → D2, D3, D5. Les autres sont au
§ Hors-scope, chacun nommé.

## Hors-scope

- **`/sync-all`** : il rebase **d'autres** worktrees par `git -C` depuis main et
  `--abort` immédiatement (« jamais de résolution silencieuse », § Règles
  strictes). La branche concernée se résoudra à son propre `/sync` ou `/send`,
  désormais outillés. L'outiller exigerait d'exécuter `snapshot` avec le cwd d'un
  worktree d'une autre session — décision distincte.
- **Rebases de main sur `origin/main`** : `/deploy` (`git pull --rebase origin
  main`), le repli de `/send` Étape 4.6 (message « `git pull --rebase origin
  main` depuis main » quand le push diverge), et le message d'erreur de
  `tools/sdd/preflight.mjs` qui prescrit un `rebase main` à l'utilisateur. Ils
  peuvent rencontrer le même conflit (main local porte les commits
  `chore(backlog): merge/ship`, origin/main ceux d'une autre machine). Ce sont
  des gestes **sur le checkout main partagé**, lancés à la main par
  l'utilisateur : l'outil D1 y reste utilisable à la main (même contrat), mais
  l'intégrer à ces skills est un ticket séparé, à ouvrir quand le cas se
  présente.
- **Merge driver git** (`.gitattributes` `merge=…`) : écarté — le driver se
  déclare en config git **locale** (par machine, par clone), non versionnée ;
  l'outil D1 s'applique partout dès le prochain `/send`.
- Les conflits sur `specs/*.md` (frontmatter) : vrais conflits, arrêt inchangé.
- Le nom de projet que le bundle backlog dérive du dossier courant faute de
  `package.json` : comportement existant du bundle, qui touche déjà tout `new`
  lancé depuis un worktree.

## Tests

Fichier neuf **`__tests__/rebase-regen-coherence.test.js`** (nommé d'après son
sujet ; suffixe `coherence` = convention d'entrée dans le filet joué à la
livraison, SKILL-65). Fixtures : dépôts git **temporaires** (`fs.mkdtempSync`
sous `os.tmpdir()`), jamais le dépôt réel, configurés localement :
`user.name`/`user.email`, `commit.gpgsign false`, `core.autocrlf false`, branche
initiale nommée explicitement (`git init -b main`). Outil backlog passé par
`--tool` pointant sur le bundle **suivi** de ce dépôt (`tools/backlog/backlog.mjs`,
résolu relativement à la racine du dépôt de test), jamais sur `~/.claude`. Tests
sautés avec raison visible dans leur nom si `git` est absent (modèle :
`bashAvailable` de `commands-shape-coherence.test.js`). Chaque test de `main`
**asserte d'abord** la liste réelle des fichiers en conflit de sa fixture
(`git diff --name-only --diff-filter=U`) avant d'appeler l'outil : le régime
annoncé est constaté, pas présumé.

**`classifyConflicts`**
- (a1) `['backlog.json']`, adopté → régénérable.
- (a2) `['backlog.json','specs/backlog.md','epics.json']`, backlog + epics
  adoptés → trois régénérables.
- (a3) `['backlog.json','specs/x.md']` → `blocking = ['specs/x.md']`.
- (a4) `[]` → deux listes vides.
- (a5) `['specs/backlog.md']`, backlog non adopté → bloquant.
- (a6) `['epics.json']`, backlog adopté mais epics non → bloquant.

**`hasConflictMarkers`**
- (b1) texte avec les trois marqueurs → vrai ; (b2) idem en CRLF → vrai ;
  (b3) `=======` au milieu d'une ligne, ou `<<<<<<<` sans espace final → faux ;
  (b4) texte propre → faux.

**`main` (orchestrateur, sur fixtures git)**
- (c) branche et main ont chacune créé un ticket (`new`) → conflit sur
  `backlog.json` **et** `specs/backlog.md` → exit 0, rebase terminé,
  `backlog.json` **contient les deux tickets** et égale byte-à-byte la sortie
  d'un `snapshot` frais sur le résultat. Test de **régression de D4** : la
  version de main seule le fait rougir.
- (c′) fixture où **seul** `backlog.json` est en conflit et `specs/backlog.md`
  fusionne proprement mais diffère du rendu frais → exit 0, rebase terminé,
  arbre propre (les deux fichiers stagés — régression de l'étape 7).
- (d) deux commits de la branche successivement en conflit régénérable →
  exit 0, les deux rejoués (boucle).
- (e) conflit `backlog.json` + `specs/x.md` → exit 1, message nomme
  `specs/x.md`, rebase **toujours en cours**, rien stagé par l'outil.
- (f) projet sans `backlog.json` suivi, `specs/backlog.md` manuscrit en conflit
  → exit 1, aucun `backlog.json` créé, rebase toujours en cours.
- (g) aucun rebase en cours → exit 1.
- (g′) `rebase-apply` présent (backend `--apply`) → exit 1 « backend non pris
  en charge ».
- (g″) rebase en cours sans fichier en conflit (arrêt `edit`/`break`) → exit 1.
- (h) commit de branche ne touchant que `backlog.json`, rendu vide par la
  régénération → exit 0, commit abandonné, rebase terminé.
- (i) `--tool` vers un chemin inexistant → exit 1, rebase toujours en cours.
- (i′) `--tool` vers un script qui sort en 1 avec un message sur stderr →
  exit 1, message relayé.
- (i″) garde anti-boucle : `--tool` vers un script qui ne réécrit rien (les
  marqueurs restent absents mais `--continue` échoue, ou un script qui laisse
  un fichier suivi non stagé) → exit 1 sans boucler, en temps borné.
- (j) drapeau inconnu, `--tool` sans valeur, ou positionnel superflu → exit non
  nul, aucun effet.
- (k) conflit sur `epics.json` avec `specs/epics/` suivi → `epic epic-snapshot`
  exécuté, exit 0.
- (l) lancé depuis un sous-dossier du dépôt → même résultat que depuis la racine.

**Prose (même fichier, helpers partagés `readNormalized`/`extractSection` de
`__tests__/helpers/prompt-blocks.js`, texte aplati avant assertion)**
- (p1) `send.md` § Étape 3 nomme `regen-generated.mjs` et garde l'arrêt sur exit
  non nul ; § Règles strictes porte l'exception.
- (p2) `sync.md` § Étape 2 idem ; § Règles strictes idem.
- (p3) `sdd-run-ticket.md` § « Étape 6.7 — Intégration » ne contient plus
  `git show main:<fichier>`, renvoie à `/send`, et étend le préfixe
  `cd "<WORKTREE_IMPL>" && ` à l'appel de l'outil.
- (p4) `impl-same.md` Étape 0.1 nomme l'outil.

**Mutations-témoins** (rejouées, pas seulement décrites) : faire rendre à
`classifyConflicts` `specs/x.md` comme régénérable → (a3) et (e) rougissent ;
remplacer la régénération par `git show main:backlog.json` → (c) rougit ; ne
stager que les fichiers en conflit → (c′) rougit ; supprimer la condition
d'adoption → (a5)/(f) rougissent ; supprimer la garde anti-boucle → (i″) rougit
(par timeout du test, pas par boucle infinie du run).

Les tests existants restent verts : `commands-shape-coherence.test.js` (F2
`bash -n` des nouveaux blocs, F3 placeholders déclarés),
`impl-templates-coherence.test.js`, `points-d-arret-coherence.test.js` (via D6),
`skill-size-ceiling-coherence.test.js` (`PLAFOND_SKILL` non touché ;
`PLAFOND_PROMPTS` relevé par D5 avec son commentaire).

## Vérification

Depuis le worktree du ticket (hors arborescence, `node_modules/` gitignoré —
`CLAUDE.md` global, § Environnement de test) :

```bash
node -e "console.log(require.resolve('vitest/package.json'))" || npm install
npx vitest run __tests__/rebase-regen-coherence.test.js
npm test
```

Les trois doivent sortir en exit 0 (le premier après `npm install` au besoin).

## Challenge

Maturation du 2026-09-27, cas 2 (archi · sceptique). Arbitrage de l'utilisateur
sur #2, #6, #10, #16 ; les autres adoptés sur proposition.

- **#1 révisée** — D4 visait « § Règles strictes » ; la puce est en
  § « Étape 6.7 — Intégration », et (p3) aurait été vert avant correction.
- **#2 révisée** — `PLAFOND_PROMPTS` atteint exactement : relevé par D5 avec
  commentaire daté (décision utilisateur : relever en expliquant).
- **#3 révisée** — `points-d-arret.json` ajouté (D6).
- **#4 révisée** — la chaîne interdite `git rebase main` nommée dans D4.
- **#5 révisée** — l'outil stageait seulement les fichiers en conflit, alors que
  `snapshot` réécrit les deux artefacts : `--continue` refusé. Étape 6/7 + (c′).
- **#6 révisée** — condition d'adoption (`HEAD:backlog.json`, `HEAD:specs/epics`)
  avant de tenir un fichier pour régénérable (décision utilisateur).
- **#7 révisée** — backend merge seul (`rebase-apply` → exit 1), garde
  anti-boucle sur `REBASE_HEAD`.
- **#8 révisée** — exécution depuis `git rev-parse --show-toplevel` + (l).
- **#9 révisée** — préfixe `cd "<WORKTREE_IMPL>" && ` étendu à l'appel de
  l'outil sous `/sdd-run-ticket` (D4 point 2).
- **#10 défendue** — `snapshot` en échec sur un ticket invalide sans rapport :
  l'arrêt est voulu (sinon `backlog.json` omettrait ce ticket en silence) ; le
  message relaie la sortie du bundle, (i′) le teste (décision utilisateur).
- **#11 défendue** — permission de l'appel : `node <outil>` comme
  `preflight.mjs`/`challenges.mjs` ; refusé, on retombe sur l'arrêt d'aujourd'hui.
- **#12 défendue** — nom de projet dérivé du dossier : comportement existant du
  bundle, noté en Hors-scope.
- **#13 révisée** — branches non testées : (g″), (i′), (i″) + mutation-témoin.
- **#14 révisée** — la fixture « deux `new` » conflicte sur deux fichiers : (c)
  requalifié, (c′) ajouté, liste de conflits assertée d'abord.
- **#15 révisée** — hygiène des fixtures git complétée.
- **#16 révisée** — rebases de main sur `origin/main` (`/deploy`, repli 4.6,
  message de `preflight.mjs`) nommés au Hors-scope, ticket séparé si le cas se
  présente (décision utilisateur).
- **#17 défendue** — Symptôme : le périmètre du conflit vient du signalement,
  la branche ayant atterri ; écrit comme tel.
