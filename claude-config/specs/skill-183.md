---
id: SKILL-183
title: flow.json par projet + script de /deploy : sequence mecanique sans LLM
type: ticket
status: shipped
priority: should
kind: feature
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-10-20
---

# SKILL-183 — `flow.json` par projet + script de `/deploy`

## Problème

`commands/deploy.md` (305 lignes) est une séquence **entièrement mécanique** —
Prérequis (`main`), préflight, `tsc`, `drizzle-kit check`, `npm test`, E2E,
`hook ship` au commit scopé, `pull --rebase`, `push origin HEAD:main`, push des
mesures — **exécutée par un LLM** qui lit un fichier markdown. Aucune étape ne
demande de jugement, sauf expliquer un échec. Moyen de constat :
`grep -nE "^#{2,3} " commands/deploy.md`.

Les fautes vécues sont des fautes d'**exécution**, pas de jugement : forme de
push proscrite (incident 2026-06-22), commit `ship` qui ramasse les specs d'une
autre session (2026-07-17), étape sautée ou réordonnée.

Côté whereismycard (challenge du 2026-10-18, `specs/cicd-01.md` du dépôt
whereismycard) : 31 des 40 derniers runs CI rouges échouent sur le lint ou le
build, deux vérifications que `/deploy` ne joue pas — et un hook `pre-push` ne
peut les jouer qu'**en dernier**, après les E2E et après le commit `ship`.

## Décision

1. **Config par projet, opt-in** : un fichier `.claude/flow.json` dans le projet.
   Absent → `/deploy` garde son comportement actuel, à l'identique (les autres
   projets restent hybrides). Présent → `/deploy` délègue la séquence à un
   script global et se limite à le lancer, lire sa sortie et expliquer un échec.
   Forme indicative (à figer à la maturation) :

   ```json
   { "deploy": ["lint:ratchet", "typecheck", "build", "test", "e2e"] }
   ```

   Précédent : `.claude/deploy.md` (`## Deploy: push`, `## Tests E2E`) est déjà
   une config par projet lue par les skills globaux ; `flow.json` en est la
   forme structurée. Le sort de `deploy.md` (absorbé ou coexistant) est à
   trancher à la maturation.
2. **Script** `tools/flow/deploy.mjs` : joue les vérifications **dans l'ordre
   déclaré**, s'arrête au premier code de sortie non nul, et ne pose le `ship`
   qu'une fois tout vert, puis `pull --rebase` et push.
3. **Log complet conservé** à chaque échec (fichier, chemin affiché) : un échec
   intermittent est identifiable après coup (cf. whereismycard INFRA-83, parked).
4. **SHA validé** : le script note le SHA qu'il a validé, pour que le hook
   `pre-push` du projet (whereismycard CICD-01) ne rejoue pas lint + build sur ce
   SHA. Contrat à co-maturer avec CICD-01.

## Portée

Arbitrages de maturation (2026-10-20) qui figent la Décision ci-dessus :

- **Forme de `flow.json`** : un objet JSON (BOM UTF-8 de tête toléré) dont la
  **seule** clé admise par ce ticket est `deploy` — un tableau **non vide** de
  chaînes, chacune le **nom d'un script npm** du `package.json` du projet, joué
  par `npm run <nom>`, et conforme à `^[A-Za-z0-9:_.-]+$` (un nom passe à un
  shell sous Windows : le jeu de caractères est la borne, l'appartenance à
  `scripts` n'en est pas une). Pas de commande shell libre. Toute autre clé de
  premier niveau, un JSON invalide ou qui n'est pas un objet (`null`, `[]`,
  `"x"`), un `deploy` vide, non-tableau, à élément vide, non-chaîne ou hors du
  jeu de caractères → **config invalide** (exit 2), rien n'est joué. Ensemble
  **fermé** : SKILL-184 et SKILL-185 (`maturing`, tous deux
  `blockedBy: SKILL-183`) ajouteront leurs clés en étendant
  `tools/flow/config.mjs`. **L'opt-in est par clé, pas par fichier** : `deploy`
  n'engage que `/deploy`.
- **Pas de vérification implicite** sous `flow.json` : les Étapes 0.4 (préflight
  `node_modules`/`.next/dev/types`), 0.5 (`tsc`), 0.6 (`drizzle-kit check`), 1
  (`npm test`) et 2 (E2E) de `commands/deploy.md` ne sont **pas** jouées par le
  script ; la séquence `deploy` est la liste **complète**. Un projet qui veut
  l'une d'elles la déclare comme script npm — un projet Drizzle qui l'oublie
  perd la garde de l'Étape 0.6 : le script et l'Étape 0.2 le **disent** à
  chaque lancement (§ 2, étape 2). `## Tests E2E` de `.claude/deploy.md` est
  ignoré quand la délégation a lieu.
- **Sort de `.claude/deploy.md` : coexistant.** Son `## Deploy` (mode) reste lu
  par `/deploy` **avant** `flow.json` : `none` → no-op inchangé ; `push` →
  Étape 4 inchangée, `flow.json` **non lu** par `/deploy` dans ces deux modes.
  La délégation n'a lieu qu'en mode pipeline complet (section absente ou autre
  valeur).

### 1. `tools/flow/config.mjs` (neuf) — lecture partagée de `flow.json`

Exporte :
- `readFlowConfig(projectRoot)` → `{ present: false }` (fichier absent) ·
  `{ present: true, deploy: string[] | null }` (`null` : clé absente) · lève
  `FlowConfigError` (exportée) dont le message nomme le fichier et la faute ;
- `checkScripts(names, projectRoot)` → la liste des noms absents de
  `package.json.scripts` (`[]` si tout est là ; `package.json` sans `scripts`
  → tous absents ; `package.json` absent ou JSON invalide → `FlowConfigError`).

Pur hormis la lecture des deux fichiers, sans I/O de CLI.

### 2. `tools/flow/deploy.mjs` (neuf) — la séquence

Script CLI sans argument (tout argument → exit 2, invariant des CLI de ce
dépôt), lancé depuis la racine du projet. Exporte `EXIT_CODES` (la table
ci-dessous), `parseShipIds(sortieHook)`, `shipPaths(ids, backlogJson)`,
`writeMarker(chemin, donnée)` et `main(argv, deps)` dont les I/O (lancement de
processus, git, système de fichiers, plateforme, chemins de l'outil backlog et
de `tools/sdd-push/push.mjs`, sortie) sont **injectées**, sur le modèle de
`tools/sdd-push/push.mjs`. Les deux outils globaux se résolvent par
`homedir()` par défaut. Garde `import.meta.url` pour l'exécution directe.
Séquence, chaque étape conditionnée au succès de la précédente :

1. **Branche `main`** (`git rev-parse --abbrev-ref HEAD`) ; autre branche, ou
   `rev-parse` en échec (hors dépôt git) → exit 2 — même garde que le
   Prérequis de `/deploy`, rejouée : le script pousse, il ne présume pas qu'on
   l'a lancé correctement. Puis le marqueur d'un run précédent (étape 6) est
   **supprimé** s'il existe.
2. **Config** : `readFlowConfig` puis `checkScripts`. Fichier absent **ou**
   `deploy` à `null` → **exit 10** « pas de séquence deploy », rien de joué ni
   de muté. Erreur de config ou script absent → exit 2. Sinon une ligne
   annonce la séquence et dit qu'aucune vérification implicite n'est jouée
   (ni préflight, ni `tsc`, ni `drizzle-kit check`, ni `npm test`, ni E2E hors
   séquence).
3. **Vérifications**, dans l'ordre déclaré. Relevés **avant** la première : le
   SHA `HEAD` (**SHA validé**) et `git status --porcelain` (fichiers non suivis
   compris). Chaque étape : `▶ <nom>` en début, `npm run <nom>`, stdout+stderr
   écrits **en entier** dans **un fichier par étape** d'un dossier créé par
   `fs.mkdtempSync` sous `os.tmpdir()` (jamais dans l'arbre de travail), puis
   `✓ <nom> (<durée>)`. Premier code non nul → **exit 3**, rien après : la
   sortie nomme l'étape, son code, le **chemin de son log** et ses 40 dernières
   lignes ; le dossier est **conservé**. Tout vert → le dossier est supprimé
   entier. Sous `win32`, `npm` se lance par une **chaîne unique**
   `npm run <nom>` avec `shell: true` : Node refuse un `.cmd` sans shell (doc
   Node, `child_process`, § « Spawning .bat and .cmd files on Windows »), et
   passer un tableau d'arguments avec `shell: true` est déprécié (doc Node,
   *Deprecations*, DEP0190) ; ailleurs, `npm` avec `["run", nom]` sans shell.
   Après la dernière : `HEAD` différent du SHA validé → **exit 6** « HEAD
   déplacé pendant les vérifications » (aucun log à lire), rien après.
   `git status --porcelain` différent du relevé initial, **ou** relevé initial
   non vide → la séquence continue (le pipeline historique tolère aussi un
   arbre sale) mais le marqueur ne sera **pas** écrit, et la sortie le dit :
   ce qui a été vérifié n'est pas le contenu du SHA.
4. **Ship** : même contrat que le bloc de l'Étape 4.0 de `commands/deploy.md` —
   `hook ship` de l'outil backlog global s'il existe ; ids réellement
   transitionnés lus dans sa sortie par `parseShipIds`, **même** grammaire que
   le `sed` du bloc bash ; chemin de chaque spec lu dans `backlog.json` (champ
   `file`) par `shipPaths`, jamais recalculé, et l'avertissement « aucune
   entrée dans backlog.json — spec non commitée » pour un id absent ; `git add`
   puis `git commit --only -m "chore(backlog): ship"` sur ces seuls chemins +
   `backlog.json` + `specs/backlog.md` s'il existe ; constat `SHIP NON COMMITE`
   si ces chemins restent sales. Le hook ne bloque jamais : un échec ici
   s'affiche et la séquence continue — comme aujourd'hui. Duplication assumée
   du bloc bash de l'Étape 4.0, qui reste le chemin des projets sans
   `flow.json` ; un test de parité (§ Tests) les tient identiques.
5. **`git pull --rebase origin main`** ; code non nul → **exit 4**, rien n'est
   poussé. La sortie relaie le message de git ; elle ne nomme
   `git rebase --abort` / `--continue` **que** si un rebase est en cours
   (`git rev-parse --git-path rebase-merge` ou `rebase-apply` existe) — un
   refus avant tout rebase (arbre sale) n'en laisse aucun. Le script n'annule
   rien.
6. **Marqueur de SHA validé** — sauf si l'étape 3 l'a exclu, écrit par
   `writeMarker` à `git rev-parse --git-path flow-deploy-validated.json` (dans
   le dossier git, jamais suivi) : `{ "format": 1, "validated": "<SHA
   validé>", "pushed": "<HEAD après le rebase>", "steps": [<noms npm exacts de
   la séquence jouée>] }`. Le script **produit** le fait et ne décide rien :
   `pushed` diffère de `validated` dès qu'un commit `ship` ou un commit
   rapatrié par le rebase s'y ajoute, et c'est le consommateur (hook
   `pre-push` de CICD-01) qui tranche ce qu'il accepte, y compris la
   correspondance entre ses vérifications et les noms de `steps`. Écrit
   **avant** le push, pour que le hook le lise pendant le push.
7. **`git push origin HEAD:main`** — jamais `git push origin main` (incident
   2026-06-22, Étape 4.1). Code non nul → le marqueur est **supprimé**, puis
   **exit 5** : un marqueur ne survit jamais à un run qui n'a pas poussé.
8. **Mesures** : `tools/sdd-push/push.mjs` s'il existe, best-effort — son échec
   n'altère jamais le code de sortie. Puis exit 0, `✓ Poussé sur main.`

`EXIT_CODES`, liste fermée : 0 poussé · 2 usage, branche ou config · 3
vérification rouge · 4 `pull --rebase` en échec · 5 push refusé · 6 HEAD
déplacé · 10 délégation déclinée.

### 3. `commands/deploy.md` — le routage

- **Étape 0.1** : son tableau et sa puce « valeur vide » renvoient à
  l'**Étape 0.2** au lieu de 0.4 (« Pipeline complet — continuer à 0.2 »).
  Rien d'autre n'y change.
- Nouvelle **Étape 0.2 — Délégation `flow.json`**, entre 0.1 et 0.4 : si
  `.claude/flow.json` existe, lancer `node` sur `tools/flow/deploy.mjs`
  (chemin résolu par `homedir()`, comme les autres outils du skill) dans
  **son propre appel shell**, en `run_in_background: true` — la séquence
  (build, E2E) dépasse le plafond d'un appel shell au premier plan — puis, à
  la notification, lire son code de sortie et sa sortie :
  - `0` → relayer, fin de `/deploy` (les Étapes 0.4 → 4 ne sont pas rejouées) ;
  - `10` → continuer à l'Étape 0.4, pipeline historique ;
  - `3` → **stopper**, lire le log nommé et **expliquer** l'échec — le seul
    jugement que le skill garde ;
  - `2`, `4`, `5`, `6` → **stopper**, relayer la sortie (sens de chaque code
    recopié de `EXIT_CODES`).
  Fichier absent → Étape 0.4, à l'identique. L'étape dit aussi que la séquence
  déclarée est **complète** (aucune vérification implicite).
- **§ Règles strictes** : la ligne « Exit code non-zéro à n'importe quelle
  étape → stopper » gagne son exception nommée — le code `10` de l'Étape 0.2,
  qui n'est pas un échec.
- Le Prérequis et les Étapes 0.4 → 4 ne changent pas. La ligne d'en-tête
  « Exécuter dans l'ordre exact, sans sauter d'étape » reste vraie : la
  délégation est une branche nommée, pas un saut.

### Non-régression

Restent verts sans retouche, parce que le geste n'ajoute qu'une section, une
exception et un renvoi : `commands-shape-coherence` (garde du Prérequis),
`hook-spec-path-coherence` (bloc `hook ship` de l'Étape 4.0),
`sdd-push-wiring-coherence` (câblage de `push.mjs`),
`shell-step-isolation-coherence` (D1/D2 dans § Règles strictes — l'exception
ajoutée n'en retire aucun terme), `test-selection-coherence` (ne cite
`deploy.md` qu'en commentaire). Moyen de constat des porteurs :
`grep -rln "deploy.md" __tests__/` (5 fichiers le 2026-10-20).
`commands/deploy.md` n'a pas de plafond dans
`skill-size-ceiling-coherence.test.js` (`grep -n deploy` y rend vide).

### Le consommateur du marqueur

CICD-01 (dépôt whereismycard, `maturing`) attend ce script : sa § Décision
(« Pourquoi lint + build seulement ») renvoie à SKILL-183 pour valider lint +
build tôt, et sa § Portée liste « marqueur de SHA validé » parmi ses points à
trancher. Moyen de constat : `git -C <racine whereismycard> show
main:specs/cicd-01.md` — racine `D:/whereismycard` le 2026-10-20 (pas
`C:/Users/gibou/whereismycard.old`, une copie arrêtée au 2026-09-29). Le
format est versionné (`format: 1`) pour qu'un besoin de CICD-01 s'ajoute sans
casser.

## Hors-scope

- `/send`, `/sync` : SKILL-184.
- La vérification dans `/sdd-run-ticket` : SKILL-185.
- Les hooks git des projets (vivent dans chaque projet), dont la **politique**
  de lecture du marqueur : CICD-01, dépôt whereismycard.
- **L'adoption** par un projet (écrire son `.claude/flow.json`) : une décision
  de ce projet-là, dans son dépôt. Sur whereismycard, sa séquence devra
  déclarer ce que les Étapes 0.4 → 0.6 faisaient implicitement — `typecheck`
  et un script de `drizzle-kit check` —, ce que le script rappelle à chaque
  lancement (§ 2, étape 2).
- Changer le comportement de `/deploy` pour un projet **sans** `flow.json`, ou
  en mode `none`/`push`.
- `/fastship`, `/deploywithchangelog` : ils gardent leur séquence.
- Un run réel de `/deploy` délégué : il exige un projet adopté, donc relève de
  l'adoption.

## Tests

Trois fichiers neufs, nommés d'après leur sujet ; chaque assertion porte en
commentaire sa mutation-témoin (convention D3 de `sdd-push-coherence`).

**`__tests__/flow-config-coherence.test.js`** — `readFlowConfig`,
`checkScripts`, `FlowConfigError` (fichiers en dossier temporaire) :
- absent → `{ present: false }` ; `{ "deploy": ["a"] }` → `deploy: ["a"]` ;
  `{}` → `deploy: null` ; même contenu précédé d'un BOM → accepté ;
- `FlowConfigError` sur : JSON invalide, `null`, `[]`, `"x"`, clé inconnue
  (`deplyo`), `deploy` vide, non-tableau, élément non-chaîne, vide, ou hors
  jeu de caractères (`"a&b"`) ;
- `checkScripts` : tous présents → `[]` ; un absent → son nom ; `package.json`
  sans `scripts` → tous ; `package.json` absent ou JSON invalide →
  `FlowConfigError`.

**`__tests__/flow-deploy-coherence.test.js`** — helpers et `main` à deps
injectées, puis un bout-en-bout réel :
- `EXIT_CODES` vaut exactement la table du § 2 ;
- argument quelconque → 2, aucun processus lancé ; branche ≠ `main` → 2 ;
  `rev-parse` en échec → 2 ;
- `flow.json` absent → 10 ; `deploy` absent → 10 ; dans les deux, aucune
  vérification ni appel git mutant ;
- config invalide / script absent → 2, aucune vérification ;
- marqueur d'un run précédent supprimé au départ ;
- ligne d'annonce de la séquence contenant « aucune vérification implicite » ;
- ordre déclaré respecté, `▶`/`✓` par étape ; deuxième étape rouge → 3,
  troisième jamais lancée, ni ship, ni pull, ni push ; sortie contenant le nom
  de l'étape, son code, le chemin de son log (qui existe et contient la sortie
  complète de **cette** étape seule) et ses dernières lignes ;
- tout vert → dossier de logs supprimé, ship puis pull puis marqueur puis push,
  dans cet ordre ; push en `HEAD:main` (mutation : `main` → rouge) ;
  `✓ Poussé sur main.` ;
- `win32` injecté → chaîne unique avec `shell: true` ; autre plateforme →
  tableau sans shell ;
- HEAD déplacé → 6, aucun ship ni push, motif dans la sortie ;
- arbre sale au départ, ou modifié par une vérification → push effectué, pas
  de marqueur, motif dans la sortie ;
- pull en échec sans rebase en cours → 4, sortie sans `--abort` ; avec rebase
  en cours → 4, sortie le nommant ; dans les deux, pas de marqueur ni push ;
- push en échec → 5, marqueur absent après coup ;
- `push.mjs` en échec → code inchangé (0) ;
- `parseShipIds` : ids extraits, ligne `rien à faire` ignorée ; **parité** :
  un corpus de lignes passé à `parseShipIds` et au `sed` extrait **tel quel**
  du bloc de l'Étape 4.0 de `commands/deploy.md` (joué par `bash`) rend la
  même liste — mutation : changer la grammaire d'un seul côté → rouge ;
- `shipPaths` : chemin lu dans `backlog.json` (spec en sous-dossier), id absent
  → avertissement « aucune entrée » ; `commit --only` limité à ces chemins ;
  `SHIP NON COMMITE` quand ils restent sales ; hook absent → pas de commit,
  séquence poursuivie ;
- `writeMarker` : écrit au chemin `--git-path`, champs `format`/`validated`/
  `pushed`/`steps` exacts ;
- **bout-en-bout** : dépôt git temporaire sur `main` + remote nu,
  `package.json` à deux scripts `node -e` (vert, puis rouge dans une
  variante), outil backlog **et** `push.mjs` rendus absents par injection
  (aucun appel réseau, quel que soit l'environnement) ; vert → le remote porte
  le HEAD et le marqueur existe ; rouge → le remote n'a pas bougé et le log
  est conservé.

**`__tests__/flow-deploy-wiring-coherence.test.js`** — `commands/deploy.md` :
- l'Étape 0.1 renvoie à `Étape 0.2` en mode pipeline complet, plus à 0.4 ;
- une section `Étape 0.2` placée entre `Étape 0.1` et `Étape 0.4`, qui cite
  `tools/flow/deploy.mjs` dans un bloc ```bash, `.claude/flow.json`,
  `run_in_background`, et dit que la séquence est complète ;
- les codes qu'elle nomme sont exactement les clés de `EXIT_CODES` (importé
  de `deploy.mjs`), pour qu'une dérive rougisse ;
- § Règles strictes porte l'exception du code `10`.

## Vérification

Depuis le worktree du ticket (`npm install` préalable, `CLAUDE.md` global,
§ Environnement de test) :

```bash
npx vitest run __tests__/flow-config-coherence.test.js __tests__/flow-deploy-coherence.test.js __tests__/flow-deploy-wiring-coherence.test.js
```

```bash
npm test
```

```bash
grep -n "Étape 0.2" commands/deploy.md
```

Puis trois lancements à blanc, aucun ne peut muter (exit attendu entre
parenthèses) — depuis le worktree du ticket, branche `claude/skill-183` :

```bash
node tools/flow/deploy.mjs --x
```

(2, argument refusé)

```bash
node tools/flow/deploy.mjs
```

(2, branche autre que `main`)

```bash
cd "$(node -e "console.log(require('os').tmpdir())")" && node "$OLDPWD/tools/flow/deploy.mjs"
```

(2, hors dépôt git)

## Challenge

2026-10-20, cas 2 (archi · sceptique), deux challengers vierges. Aucun item
« À trancher » ni « À regarder » : toutes les issues sont des **précos non
contestées**.

1. Étape 0.1 renvoie « continuer à 0.4 » : la 0.2 ne serait jamais atteinte. → **révisée** : 0.1 renvoie à 0.2 (§ Portée 3), test de câblage.
2. § Règles strictes « exit non-zéro → stopper » contredit le code 10. → **révisée** : exception nommée, testée.
3. Plafond de durée d'un appel shell au premier plan (build + E2E). → **révisée** : lancement en `run_in_background: true`.
4. `flow.json` absent sans issue dans le script. → **révisée** : exit 10, testé.
5. SHA validé ≠ contenu vérifié quand l'arbre est sale (checkout partagé) ou réécrit par une vérification. → **révisée** : pas de marqueur dans ces cas, deploy inchangé.
6. HEAD déplacé partageait l'exit 3 alors que le log est supprimé. → **révisée** : exit 6 distinct.
7. Log unique : les 40 dernières lignes mêleraient deux étapes. → **révisée** : un log par étape.
8. Deux copies de la grammaire `ship` sans garde de dérive ; avertissement « aucune entrée » absent. → **révisée** : test de parité contre le `sed` extrait de deploy.md ; avertissement repris.
9. Marqueur survivant à un push refusé ou à un run précédent. → **révisée** : supprimé au départ et sur exit 5 ; `format: 1`.
10. `steps` en noms npm libres, sans convention pour le consommateur. → **défendue** : le producteur rend les noms exacts ; la correspondance avec ses vérifications est la politique de CICD-01 (Hors-scope).
11. Exit 4 nommait `--abort` même sans rebase en cours. → **révisée** : nommé seulement si un rebase est en cours.
12. `shell: true` + tableau d'arguments déprécié (DEP0190, Node 24). → **révisée** : chaîne unique sous `win32`.
13. `checkScripts` ne borne pas les métacaractères shell. → **révisée** : jeu de caractères imposé dans `flow.json`.
14. Aucune sortie en direct pendant la séquence. → **révisée** : lignes `▶`/`✓` par étape.
15. L'adoption retire en silence `tsc`/`drizzle-kit check` ; aucun projet n'utilise le script. → **révisée** pour le silence (annonce à chaque lancement) ; **défendue** pour l'adoption, décision du projet adoptant, dans son dépôt.
16. CICD-01 non constatable (copie `whereismycard.old` lue). → **révisée** : § « Le consommateur du marqueur » cite le moyen de constat et la bonne racine.
17. `push.mjs` non neutralisé dans le bout-en-bout (envoi réseau possible). → **révisée** : chemin injecté, rendu absent.
18. `EXIT_CODES` exigé par les tests mais absent de la Portée. → **révisée** : exporté et listé en entier.
19. Cas manquants de `flow-config` (non-objet, BOM, `package.json` absent/illisible). → **révisée**.
20. Sortie de l'exit 3 et `✓ Poussé sur main.` non testées. → **révisée**.
21. Spawn `win32`, texte de l'exit 4, motif du HEAD déplacé non testés. → **révisée**.
22. Câblage : renvoi 0.1 → 0.2 et exception des Règles strictes non testés. → **révisée**.
23. Helpers de `deploy.mjs` non listés comme exports. → **révisée** : `parseShipIds`, `shipPaths`, `writeMarker` exportés et testés.
24. Vérification « branche autre que main » non rejouable. → **révisée** : trois commandes à blanc rejouables.
25. Aucun run réel de `/deploy` délégué. → **défendue** : exige un projet adopté (Hors-scope) ; script et câblage sont couverts.
26. Liste de non-régression sans `test-selection-coherence`. → **révisée**.
27. Opt-in par clé ici, par fichier dans SKILL-184/185. → **défendue** ici (chaque clé engage son seul consommateur, § Portée) ; à reprendre à la maturation de 184/185, hors de ce lot.
28. Ensemble de clés fermé : un `verify` pré-adopté casserait `/deploy`. → **défendue** : une clé d'un ticket non livré n'est pas un usage supporté, et le message nomme la clé.
29. Écart de lecture des chemins de CICD-01 entre challengers. → **révisée** avec le 16.
