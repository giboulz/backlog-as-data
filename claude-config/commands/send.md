# /send — Envoyer le travail du worktree vers main

Intègre la branche courante dans `main` via **rebase + fast-forward** :
les commits de ticket (`feat(XX-01): ...`) atterrissent directement sur main,
sans commit de merge parasite.

Exécuter dans l'ordre exact, sans sauter d'étape.

---

## Prérequis

Vérifier que la branche courante n'est pas `main` :

```bash
git rev-parse --abbrev-ref HEAD
```

- Si la branche est `main` : **stopper immédiatement**, afficher une erreur.

---

## Étape 0 — Garde-fous structurels

Tests de cohérence des sources typées (`*-coherence.test.{js,ts}` : roadmap.data.ts ↔
backlog.md, migrations `.sql` ↔ `_journal.json`, etc.), sans DB ni dev server.
Exception justifiée à la règle « no tests in /send » par la **nature** de ces
tests, pas par leur durée : ils vérifient l'intégrité de sources typées, pas le
comportement.

### Préflight environnement (auto-réparation)

Worktree neuf ou `node_modules` du main vidé → `vitest` introuvable, l'Étape 0
plante sans raison de cohérence. Normalement la résolution remonte vers le
`node_modules` de main (les worktrees sont imbriqués dessous) ; ce filet ne sert
qu'au cas où main est cassé. Auto-réparation idempotente (no-op si vitest est déjà
résolvable) :

```bash
node -e "require.resolve('vitest/package.json')" 2>/dev/null || npm install
```

- Si `npm install` échoue (exit non-zéro) : **stopper**, afficher l'erreur npm.

### Exécution des coherence tests

Auto-détection : si au moins un fichier matchant `__tests__/**/*-coherence.test.{js,ts}`
(la **détection** — un glob de fichiers) existe dans le projet :

```bash
npm test -- coherence --passWithNoTests
```

(l'**exécution** — un filtre vitest distinct, par nom : il cible tous les fichiers
contenant `coherence` dans leur nom, quelle que soit l'extension → extensible
automatiquement à tout futur garde-fou structurel). Détection et exécution
restent deux mécanismes distincts, et peuvent diverger — un dépôt dont au
moins un fichier matche le glob de détection ci-dessus peut, par ailleurs,
**exclure** ce même fichier de son propre run vitest (`exclude` de sa config,
délibéré ou non) : le glob l'a vu sur le disque, le filtre par nom ne le joue
pas. Le fondement à retenir : *aucun invariant évalué* n'est pas *un invariant
violé*. Un garde-fou qui n'a pas tourné ne dit rien — ni oui ni non — et une
sélection vide ne devient jamais une preuve d'incohérence. `--passWithNoTests`
rend cette divergence non fatale et observable, sans la réconcilier : la
commande sort désormais sur **trois** issues, jamais deux.

- **Verte** (≥ 1 fichier joué, aucun échec) : continuer, sans rien afficher.
- **Sélection vide** (0 fichier joué — `No test files found, exiting with
  code 0` grâce au drapeau) : ne **pas** stopper. Afficher une ligne qui (a)
  dit que les garde-fous structurels n'ont pas été évalués, (b) nomme les
  fichiers vus par le glob mais non joués, (c) attribue la cause probable à
  une exclusion par la config du runner du projet — ce qui peut être
  parfaitement délibéré. Cette ligne est un constat, pas une demande de
  confirmation : puis continuer.
- **Rouge** (≥ 1 fichier joué, ≥ 1 échec) : **stopper immédiatement**, afficher
  les tests échoués, ne pas continuer.

Sinon (aucun fichier `*-coherence.test.{js,ts}`) : étape sautée silencieusement.

---

## Étape 1 — Commit

Afficher le résultat de `git status`.

⚠️ **Ce que devient un `$ARGUMENTS` non repris** — règle valable dans les
**deux** régimes ci-dessous, working tree propre compris. Un argument qui n'est
pas capté par cette étape reste une **demande en attente**, honorée par
l'Étape 6 de ce même skill, plus bas — jamais perdu. Ne jamais laisser cette
demande disparaître en silence.

- Si le working tree est **propre** (rien à committer) : passer directement à
  l'étape 2 — `$ARGUMENTS`, s'il était fourni, reste une demande en attente
  pour l'Étape 6 : c'est le régime le plus fréquent, celui qui suit un
  `/sdd-run-ticket` dont l'implémenteur a déjà commité.
- Sinon : `/send` compose le message de commit lui-même, l'affiche, et committe.
  Le message n'est **jamais** demandé à l'utilisateur ; l'affichage est un
  constat, pas une demande de confirmation.

### La convention de message, et pourquoi elle est stricte

Forme : `type(scope): sujet` — un type parmi `feat`, `fix`, `docs`, `chore`,
`refactor`, `test` ou `perf`, un scope entre parenthèses, un `!` optionnel, les
deux-points, une espace, un sujet non vide. Le scope, parenthèses comprises, est
**facultatif** : `type: sujet` est aussi conforme — c'est la forme du repli
ci-dessous, et elle est acceptée en entrée pour la même raison qu'elle est émise
en sortie. Sans scope, aucun ticket n'est promu, ce qui est correct : il n'y en a
aucun à promouvoir.

⛔ **Seuls `feat` et `fix` promeuvent un ticket.** Le hook `merge` de l'Étape 4.5
n'extrait un id que des sujets de ces deux types, et seulement si leur scope a la
forme d'un id. Un commit qui porte le travail d'un ticket sous un autre type ne
promeut rien, et le fait **en silence** : le hook sort toujours 0 (tolérance
INFRA-11), le ticket reste bloqué en `wip`, et aucun test ne bouge.

### Composer le message

**1. Reprise verbatim de `$ARGUMENTS`** — dans deux cas, et deux seulement :

- il matche la grammaire ci-dessus ;
- il commence par `-m ` — le reste de la chaîne est le message, quelle que soit
  sa forme.

Tout autre `$ARGUMENTS` est du contexte libre : il **n'est pas pris pour
message**. Il n'est pas perdu pour autant — c'est une demande ordinaire, à
honorer **après** la fin du `/send`.

**2. Sinon, dérivation** — observer ce que le commit porte :

```bash
git status --porcelain
git diff --stat
```

- **type** — `feat` si le commit apporte une capacité neuve, `fix` s'il corrige.
  En cas de doute, ou sur un diff mixte qui porte les deux : `fix`. ⛔ **Jamais
  `docs` ni `chore`** pour un commit qui porte le travail du ticket, même quand
  le diff ne touche que des `.md` : c'est le silence décrit ci-dessus. `docs` et
  `chore` restent le type juste pour un commit qui ne porte aucun travail de
  ticket — ouverture ou clôture d'escalade, ouverture ou maturation de ticket,
  mutation de backlog — où l'absence de promotion est l'effet voulu. Cette
  liste est là pour rendre la frontière **lisible**, pas pour être atteinte
  ici : cette étape ne compose jamais un tel message. Deux mises en garde, parce
  que le contraire se croit facilement :
  - l'Étape 4.5 émet le sien (`chore(backlog): merge`) toute seule, sans passer
    par ici ;
  - `/mature`, lui, **ne commite pas du tout** (`commands/mature.md` : « ⛔ Ce
    skill ne commite pas ») — ses artefacts restent à committer à la main, dans
    **chaque** dépôt qu'il a touché, qui n'est pas forcément celui d'où part ce
    `/send`. ⛔ Ne jamais conclure d'ici qu'une maturation est déjà commitée :
    un dépôt ouvert et laissé sale perd son ticket neuf au prochain `/sync` ou
    reset.
- **scope** — deux sources, la première qui rend une valeur gagne.
  1. Les commits déjà sur la branche :

     ```bash
     git log main..HEAD --format=%s
     ```

     Prendre le scope du sujet **le plus récent** qui matche `feat(…):` ou
     `fix(…):` et dont le scope a la forme d'un id,
     `^[A-Z][A-Z0-9]*(?:-[A-Za-z0-9]+)+$` — `git log` imprime en ordre
     antéchronologique, c'est donc la **première** ligne rendue qui compte.
     Source vide par construction au premier `/send` d'une branche déjà
     fast-forwardée, et sur toute branche sans commit d'implémentation.
  2. Le nom de la branche courante, par
     `^claude/([a-z]+(?:-[a-z]+)*-[0-9]+)(?:-|$)`, mis en majuscules. Le
     suffixe après le numéro est facultatif : `claude/skill-09` → `SKILL-09` ;
     `claude/blg-11-skill-64-fcd415` → `BLG-11` ;
     `claude/skill-send-improvement-d1b09e` → rien (aucun segment de chiffres).
- **repli** — si les deux sources sont muettes : `type: sujet`, sans
  parenthèses. Forme conventionnelle valide, sans promotion — ce qui est correct
  ici : aucun ticket n'est en jeu.
- **sujet** — en français, en minuscules, ce que fait le diff.

**3. Afficher, puis committer.** Avant le commit, afficher une ligne qui donne
le message retenu et d'où il vient — repris verbatim, ou dérivé. Deux mentions
s'y ajoutent selon le cas :

- si le message retenu ne remplit pas les **deux** conditions de promotion
  rappelées plus haut — le type (`feat` ou `fix`) **et** un scope qui a la forme
  d'un id — avertir qu'il ne promouvra aucun ticket. Les deux moitiés comptent :
  un `fix(cli): …` repris verbatim a le bon type et un scope qui n'est pas un
  id ; il ne promeut rien, exactement comme un `docs(…)`. Le repli sans scope y
  tombe aussi ;
- si un `$ARGUMENTS` non conforme était présent : dire qu'il n'a pas été pris
  pour message, et qu'il sera traité comme une demande après le `/send`.

⛔ Cette ligne n'est **pas** un point d'arrêt : `/send` n'attend aucune réponse,
et enchaîne immédiatement sur

```bash
git add -A
git commit -m "<message>"
```

- Si l'exit code est non-zéro : **stopper immédiatement**, afficher l'erreur.

---

## Étape 2 — Trouver le worktree principal

**Substitutions utilisées dans ce skill** : `<chemin_main>` (résolu ci-dessous),
`<branche_courante>` (la branche depuis laquelle `/send` est lancé), `<message>`
(le message de commit composé par l'Étape 1 — repris verbatim de `$ARGUMENTS`
seulement s'il était déjà conforme ou marqué `-m`, dérivé du diff sinon).

```bash
git worktree list
```

Identifier le chemin du worktree dont la branche est `main` (première entrée en général).
Stocker ce chemin dans une variable interne `<chemin_main>` **sans l'afficher dans la conversation**.

⚠️ `<chemin_main>` sert **uniquement** pour les commandes `git -C` des étapes suivantes.
Ne jamais l'utiliser pour lire ou écrire des fichiers (`Read`, `Edit`, `Write`).

---

## Étape 3 — Rebase sur main

Depuis le worktree courant, replacer les commits de la branche sur la pointe de main
(cette étape peut être rejouée depuis l'Étape 4, quand `main` a avancé) :

```bash
git rebase main
```

Si l'exit code est non-zéro (conflits), lancer d'abord l'outil de régénération
(SKILL-158) : un conflit qui ne porte **que** sur des artefacts générés du backlog
(`backlog.json`, `specs/backlog.md`, `epics.json`) se résout par régénération
depuis le frontmatter, `git add`, `git rebase --continue`, en boucle ; tout autre
conflit laisse le rebase en cours et sort en exit non nul.

```bash
node "$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','rebase','regen-generated.mjs'))")"
```

- Outil en exit 0 : rebase terminé → poursuivre à l'Étape 3.5, qui se relance
  **obligatoirement** (le rebase a touché les artefacts du backlog).
- Outil en exit non-zéro — outil `regen-generated.mjs` absent compris : **stopper
  immédiatement**. Afficher son message et indiquer à l'utilisateur de résoudre
  les fichiers qu'il nomme, puis de relancer l'outil s'il le demande (artefacts
  du backlog encore en conflit — jamais la version de `main`), puis `/send`.

---

## Étape 3.5 — Re-jouer les garde-fous APRÈS le rebase

⚠️ Le rebase de l'Étape 3 peut **introduire** une incohérence que l'Étape 0
(jouée avant rebase) ne pouvait pas voir. Cas réel : une branche forkée d'un main
périmé ajoute un ticket en `## Done` ; le rebase ramène la même entrée encore
**active** depuis main → **doublon actif + Done** → violation G9, jamais détectée
car coherence n'avait tourné qu'avant le rebase.

Donc, si au moins un fichier `__tests__/**/*-coherence.test.{js,ts}` existe **et** que
le rebase a touché `specs/backlog.md` ou une source typée (`*.data.ts`,
`_journal.json`, migrations) — en cas de doute, le relancer systématiquement :
ce sont les mêmes tests d'intégrité de sources, sans DB ni dev server, qu'à
l'Étape 0.

```bash
npm test -- coherence --passWithNoTests
```

Même contrat à trois issues qu'à l'Étape 0 :

- **Verte** (≥ 1 fichier joué, aucun échec) : continuer, sans rien afficher.
- **Sélection vide** (0 fichier joué, exit 0 grâce au drapeau) : ne **pas**
  stopper — afficher la même ligne qu'à l'Étape 0 (garde-fous non évalués,
  fichiers vus par le glob et non joués, cause probable : exclusion par la
  config du runner). Puis continuer.
- **Rouge** (≥ 1 fichier joué, ≥ 1 échec) : **stopper immédiatement**, afficher
  les tests échoués. Le rebase a produit un état incohérent (typiquement un
  doublon actif/Done) — l'utilisateur doit corriger le backlog (retirer
  l'entrée active périmée) puis relancer. **Ne pas faire le fast-forward dans
  main.**

---

## Étape 4 — Fast-forward dans main

Depuis le répertoire principal :

```bash
git -C <chemin_main> merge <branche_courante> --ff-only
```

- `--ff-only` garantit qu'aucun commit de merge n'est créé.
- Exit code zéro : poursuivre à l'Étape 4.5.
- Exit code non-zéro : constater **pourquoi**, depuis le worktree courant (même
  dépôt git que `<chemin_main>`, donc même ref `main`) :

  ```bash
  git merge-base --is-ancestor main HEAD
  ```

  - **Exit 1** — `main` contient des commits absents de la branche : il a
    seulement avancé depuis le rebase de l'Étape 3 (cas normal sur un checkout
    partagé par plusieurs sessions, pas une anomalie). Tant que moins de
    5 tentatives de fast-forward (la première comprise) ont été faites : afficher
    une ligne (`main a avancé pendant /send — re-rebase, tentative <n+1>/5`, non
    bloquante, sans question posée), rejouer l'Étape 3 (rebase ; outil de
    régénération sur conflit) puis l'Étape 3.5, puis retenter cette Étape 4. Si
    la 5e tentative est refusée à son tour : **stopper**, nommer le nombre de
    tentatives et la pointe de `main` du dernier refus
    (`git rev-parse --short main`), et dire que relancer `/send` reprend le même
    mécanisme.
  - **Exit 0** (`main` est déjà ancêtre : le refus a une autre cause) ou tout
    autre code (erreur git) : **stopper immédiatement**, afficher l'erreur du
    merge.

### Étape 4.5 — Backlog-as-data : statut `merge`

Poser le statut `merged` pour tout ticket `wip` désormais sur main, et committer
la mutation **sur le checkout main** (le push viendra au `/deploy`). Posé via
l'**outil backlog global** (INFRA-14) ; gardé par sa présence → no-op total si
absent, et le bundle no-op lui-même dans un projet sans backlog. Le hook doit
tourner **avec cwd = `<chemin_main>`** (`process.cwd()` détermine quel `specs/` est
scanné — `git -C` ne suffit pas) :

⚠️ **Ne jamais committer `specs/` en entier sur main.** Le checkout main est partagé :
10-15 worktrees/sessions tournent en parallèle. Le hook est chirurgical (il ne
transitionne que des tickets nommés), donc le commit doit l'être aussi — sinon il
ramasse le `specs/*.md` **en cours d'une autre session**. Vécu le 17/07/2026 : un
`/send` a embarqué le ticket `wip` d'une session voisine dans son
`chore(backlog): merge`. On ne committe donc **que** les tickets réellement
transitionnés (lus dans la sortie du hook) + les 2 artefacts générés :

```bash
TOOL="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','backlog','backlog.mjs'))")"
if [ -f "$TOOL" ]; then
  OUT="$( cd "<chemin_main>" && node "$TOOL" hook merge )"
  printf '%s\n' "$OUT"
  # Ids RÉELLEMENT transitionnés. Grammaire ancrée majuscule → la ligne de service
  # « [backlog:hook] merge : rien à faire » ne matche pas (event en minuscules).
  PATHS=""
  for id in $(printf '%s\n' "$OUT" | sed -n 's/^\[backlog:hook\] \([A-Z][A-Z0-9]*\(-[A-Za-z0-9]\{1,\}\)\{1,\}\) : .*/\1/p'); do
    # Chemin RÉEL de la spec, lu dans backlog.json (régénéré par le hook) : jamais
    # recalculé depuis l'id (specs en sous-dossiers, noms suffixés).
    F="$( cd "<chemin_main>" && node -e "const t=require('./backlog.json').tickets.find((x)=>x.id===process.argv[1]);if(t)console.log(t.file)" "$id" )"
    if [ -n "$F" ]; then PATHS="$PATHS $F"; else printf '[backlog] ⚠️ %s : aucune entrée dans backlog.json — spec non commitée\n' "$id"; fi
  done
  if [ -n "$PATHS" ]; then
    PATHS="backlog.json $PATHS"
    [ -f "<chemin_main>/specs/backlog.md" ] && PATHS="$PATHS specs/backlog.md"
    git -C "<chemin_main>" add -- $PATHS
    # `--only` : un `git commit` nu committe TOUT l'index — donc ce qu'une session
    # voisine y aurait stagé. `--only` se limite aux chemins nommés.
    git -C "<chemin_main>" diff --cached --quiet -- $PATHS \
      || git -C "<chemin_main>" commit -q --only -m "chore(backlog): merge" -- $PATHS
    # `merge` a réécrit les fichiers AVANT le commit : un `add` ou `commit` en échec
    # les laisse modifiés. On le dit au lieu de finir en silence.
    SALE=$(git -C "<chemin_main>" --no-optional-locks status --porcelain -- $PATHS)
    [ -z "$SALE" ] || printf 'MERGE NON COMMITE — les transitions ne sont PAS commitées :\n%s\n' "$SALE"
  fi
fi
```

Le hook sort toujours 0 (tolérance INFRA-11) : il ne doit **jamais** bloquer le
`/send`. Aucun commit si aucun ticket `wip` n'est concerné (`PATHS` vide).

---

### Étape 4.6 — Mode de déploiement : `ship`, et push en mode `push`

Sur les projets où **aucun `/deploy` ne viendra poser `shipped`**, `/send` **est**
la livraison finale : il doit poser `shipped` lui-même — et, en mode `push`, pousser.
Le mode est déclaré en donnée dans la section `## Deploy` du `.claude/deploy.md` du
checkout main (mêmes valeurs qu'à l'Étape 0.1 de `/deploy`) :

| `## Deploy` | Étape 4.6 |
|---|---|
| *(section absente)* | **Sautée** — `shipped` sera posé par `/deploy` |
| `none` | `hook ship` seul (aucune cible : rien à pousser) |
| `push` | `hook ship` **puis** push — `/send` est la livraison complète |

Lire la valeur (chaîne vide si absente ; parseur identique à celui de `/deploy`
Étape 0.1 — accepte `## Deploy: push` comme `## Deploy` + valeur en dessous) :

```bash
MODE="$(cd "<chemin_main>" && node -e "const fs=require('fs');let v='';try{const t=fs.readFileSync('.claude/deploy.md','utf8').split(/\r?\n/);let i=false;for(const l of t){const m=/^##\s*Deploy\b\s*:?\s*(.*)/i.exec(l);if(m){if(m[1].trim()){v=m[1].trim();break}i=true;continue}if(i){if(/^##\s/.test(l))break;if(l.trim()){v=l.trim();break}}}}catch{}console.log(v.toLowerCase())")"
```

Si `MODE` vaut `none` **ou** `push`, poser `shipped`. Comme à l'étape 4.5, le hook
doit tourner avec cwd = `<chemin_main>` (`process.cwd()` détermine quel `specs/` est
scanné — `git -C` ne suffit pas) :

```bash
TOOL="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','backlog','backlog.mjs'))")"
if [ -f "$TOOL" ] && { [ "$MODE" = "none" ] || [ "$MODE" = "push" ]; }; then
  OUT="$( cd "<chemin_main>" && node "$TOOL" hook ship )"
  printf '%s\n' "$OUT"
  # Commit scopé, même raison qu'à l'étape 4.5 (checkout main partagé).
  PATHS=""
  for id in $(printf '%s\n' "$OUT" | sed -n 's/^\[backlog:hook\] \([A-Z][A-Z0-9]*\(-[A-Za-z0-9]\{1,\}\)\{1,\}\) : .*/\1/p'); do
    F="$( cd "<chemin_main>" && node -e "const t=require('./backlog.json').tickets.find((x)=>x.id===process.argv[1]);if(t)console.log(t.file)" "$id" )"
    if [ -n "$F" ]; then PATHS="$PATHS $F"; else printf '[backlog] ⚠️ %s : aucune entrée dans backlog.json — spec non commitée\n' "$id"; fi
  done
  if [ -n "$PATHS" ]; then
    PATHS="backlog.json $PATHS"
    [ -f "<chemin_main>/specs/backlog.md" ] && PATHS="$PATHS specs/backlog.md"
    git -C "<chemin_main>" add -- $PATHS
    git -C "<chemin_main>" diff --cached --quiet -- $PATHS \
      || git -C "<chemin_main>" commit -q --only -m "chore(backlog): ship" -- $PATHS
    SALE=$(git -C "<chemin_main>" --no-optional-locks status --porcelain -- $PATHS)
    [ -z "$SALE" ] || printf 'SHIP NON COMMITE — les transitions ne sont PAS commitées :\n%s\n' "$SALE"
  fi
fi
```

⚠️ **`hook ship` est en masse par conception** (`tout merged → shipped` : un `/deploy`
pousse tout main). Ici c'est **légitime** — l'étape ne tourne qu'en `MODE` `none`/`push`,
où `/send` EST la livraison. Ne **jamais** lancer `hook ship` à la main sur un projet à
`## Deploy` absent : on marquerait `shipped` (= en prod) des tickets `merged` d'autres
sessions qui attendent leur `/deploy`. Vécu le 17/07/2026 sur whereismycard.

Puis, **uniquement si `MODE` vaut `push`**, pousser — après le commit de `ship`,
pour qu'il parte dans le même push :

```bash
if [ "$MODE" = "push" ]; then
  git -C "<chemin_main>" push origin HEAD:main
fi
```

`git -C <chemin_main>` place le HEAD sur `main` (le checkout principal), donc
`HEAD:main` y pousse bien main. On garde quand même la forme `HEAD:main` — jamais
`origin main` — par cohérence avec `/deploy` et `/fastship`.

- Si le push échoue (exit non-zéro — typiquement le remote a divergé) : **ne pas
  paniquer**. Le fast-forward de l'étape 4 est déjà fait et reste valide ; afficher
  l'erreur et indiquer à l'utilisateur de faire `git pull --rebase origin main`
  depuis main puis de repousser.
- Le hook `ship` sort toujours 0 (tolérance INFRA-11) : il ne doit **jamais** bloquer
  le `/send`. Aucun commit si aucun ticket `merged` n'est concerné.

---

### Étape 4.7 — Poussée des mesures SDD (best-effort)

Producteur du contrat de mesures SDD vers un consommateur externe (SKILL-55,
specs/skill-55.md). Même tolérance que le hook backlog ci-dessus (INFRA-11) : cet
appel **ne peut jamais faire échouer `/send`** — l'outil sort toujours 0, que la
config (`SDD_PUSH_URL`/`SDD_PUSH_TOKEN`) soit absente, que le consommateur soit en
panne, ou que le réseau soit coupé. Gardé par sa présence, même forme que le hook
backlog → no-op total si absent :

```bash
TOOL="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd-push','push.mjs'))")"
[ -f "$TOOL" ] && node "$TOOL" || true
```

---

## Étape 5 — Confirmation

Le message de fin dépend du `MODE` lu à l'étape 4.6 : ne **jamais** renvoyer vers
`/deploy` en dur — sur un projet `none` ou `push`, cette commande ne s'applique pas
et l'utilisateur part en boucle.

- `MODE` vide (section absente) — prod derrière main :
  ```
  ✓ <branche> intégrée dans main (fast-forward).
  → Lance /deploy depuis main pour pousser en production.
  ```
- `MODE` = `none` — aucune cible de déploiement :
  ```
  ✓ <branche> intégrée dans main (fast-forward). Tickets passés à shipped.
  → Projet sans déploiement : rien d'autre à faire.
  ```
- `MODE` = `push` — le remote est le backup :
  ```
  ✓ <branche> intégrée dans main (fast-forward), tickets shipped, poussé sur origin/main.
  → Rien d'autre à faire : sur ce projet, le push est la livraison.
  ```

Et afficher les 5 derniers commits de main pour confirmer que les tickets sont visibles :

```bash
git -C <chemin_main> log --oneline -5
```

---

## Étape 6 — Honorer la demande restée en attente

Si `$ARGUMENTS` était **absent** — `/send` invoqué **sans argument** : ne rien
afficher, ne rien exécuter. C'est le cas de l'invocation par `/sdd-run-ticket`
(sa propre Étape 6.7 l'invoque sans lui passer de paramètre) — une ligne
« aucune demande en attente » serait du bruit de routine à chaque cycle SDD.

Si `$ARGUMENTS` était présent mais a déjà été **repris comme message de
commit** à l'Étape 1 (point 1 de « Composer le message » : il matchait la
grammaire, ou commençait par `-m `) : ne rien afficher non plus, ne rien
exécuter — il a déjà été honoré, comme message ; il n'y a plus de demande en
attente.

Sinon, `$ARGUMENTS` porte une demande restée en attente depuis l'Étape 1 (elle
n'a été prise ni pour message de commit — working tree propre ou sale — ni
reprise par le cas ci-dessus). Deux gestes, dans cet ordre :

1. Afficher une ligne qui **nomme** cette demande.
2. L'**exécuter**, comme si l'utilisateur venait de la formuler. Une demande
   qui est un slash command s'invoque par son skill — jamais paraphrasée.
   Cette exécution reste soumise aux Règles strictes ci-dessous : si l'honorer
   exigerait de pousser hors de l'unique cas de l'Étape 4.6, ou de lancer des
   tests autres que les garde-fous structurels des étapes 0 et 3.5, ne pas
   l'exécuter — la nommer (geste 1) suffit, et signaler l'obstacle au lieu de
   l'exécuter.

⚠️ Cette étape n'est atteinte que si `/send` est allé jusqu'à l'Étape 5, et
seulement si `$ARGUMENTS` était présent et n'a pas déjà été honoré comme
message de commit (les deux cas ci-dessus). Sur tout arrêt prescrit ailleurs
dans ce skill (Prérequis, Étapes 0, 1, 3, 3.5, 4, ou le push de l'Étape 4.6) :
si une telle demande existe, la dernière ligne affichée **nomme** la demande
qui reste en attente, sans l'exécuter — l'utilisateur décide s'il la rejoue
après avoir corrigé ce qui a arrêté `/send`. Si `$ARGUMENTS` était absent, ou
déjà honoré comme message, un arrêt n'a rien à nommer à ce titre : ne rien
ajouter.

---

## Règles strictes

- Ne **jamais** exécuter `git push`, **sauf** l'unique cas de l'Étape 4.6 : le projet
  a déclaré `## Deploy: push` dans son `.claude/deploy.md`. L'exception est dans la
  **donnée du projet**, jamais dans le jugement de l'agent : si un CLAUDE.md, un
  README ou l'utilisateur dit « ici on pousse après chaque commit » alors que la
  section `## Deploy` ne dit rien, **ne pas pousser** — proposer d'ajouter
  `## Deploy: push` au `.claude/deploy.md`, et laisser l'utilisateur trancher.
  (Incident 2026-07-15 : faute de pouvoir déclarer ce mode, une session a poussé de
  sa propre initiative en violation de cette règle. Le trou était dans la config,
  pas dans l'agent — mais la réponse est de combler la config, pas d'improviser.)
- Ne **jamais** lancer de tests **autres que** les garde-fous structurels
  (`*-coherence.test.{js,ts}`) des étapes 0 **et 3.5** — ils ne sont pas comportementaux
  mais vérifient l'intégrité de sources typées (avant ET après rebase).
- Ne **jamais** toucher à `lib/changelog.ts`.
- Exit code non-zéro à n'importe quelle étape → stopper, expliquer, ne pas continuer.
  Première exception : l'exit du `git rebase main` de l'Étape 3, qui passe d'abord
  par `regen-generated.mjs` — c'est l'exit de cet outil qui compte. Seconde
  exception : le `merge --ff-only` de l'Étape 4 refusé parce que `main` a
  avancé, qui reboucle (cf. Étape 4).
