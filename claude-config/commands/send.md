# /send — Envoyer le travail du worktree vers main

Intègre la branche courante dans `main` via **rebase + fast-forward** :
les commits de ticket (`feat(XX-01): ...`) atterrissent directement sur main,
sans commit de merge parasite.

**Un seul pipeline (SKILL-233)** : la séquence mécanique est jouée par un
script, `tools/flow/send.mjs` (section « Pipeline `send.mjs` ») ; le skill garde
le jugement — composer le message (Étape 1) et honorer l'argument non repris
(Étape 6). Le script exige un `.claude/flow.json` portant
`{"send": true}` dans le checkout principal du projet : sans lui, il refuse.

Exécuter dans l'ordre exact, sans sauter d'étape.

---

## Prérequis

Vérifier que la branche courante n'est pas `main` :

```bash
git rev-parse --abbrev-ref HEAD
```

- Si la branche est `main` : **stopper immédiatement**, afficher une erreur.

---

## Étape 1 — Commit

Afficher le résultat de `git status`.

⚠️ **Ce que devient un `$ARGUMENTS` non repris** — règle valable dans les
**deux** régimes ci-dessous, working tree propre compris. Un argument qui n'est
pas capté par cette étape reste une **demande en attente**, honorée par
l'Étape 6 de ce même skill, plus bas — jamais perdu. Ne jamais laisser cette
demande disparaître en silence.

- Si le working tree est **propre** (rien à committer) : passer directement au
  lancement du script (section « Pipeline `send.mjs` ») — `$ARGUMENTS`,
  s'il était fourni, reste une demande en attente pour l'Étape 6 :
  c'est le régime le plus fréquent, celui qui suit un `/sdd-run-ticket` dont
  l'implémenteur a déjà commité.
- Sinon : `/send` compose le message de commit lui-même, l'affiche, et le passe
  au script, qui committe. Le message n'est **jamais** demandé à
  l'utilisateur ; l'affichage est un constat, pas une demande de confirmation.

### La convention de message, et pourquoi elle est stricte

Forme : `type(scope): sujet` — un type parmi `feat`, `fix`, `docs`, `chore`,
`refactor`, `test` ou `perf`, un scope entre parenthèses, un `!` optionnel, les
deux-points, une espace, un sujet non vide. Le scope, parenthèses comprises, est
**facultatif** : `type: sujet` est aussi conforme — c'est la forme du repli
ci-dessous, et elle est acceptée en entrée pour la même raison qu'elle est émise
en sortie. Sans scope, aucun ticket n'est promu, ce qui est correct : il n'y en a
aucun à promouvoir.

⛔ **Seuls `feat` et `fix` promeuvent un ticket.** Le hook `merge` que joue le
script n'extrait un id que des sujets de ces deux types, et seulement si leur
scope a la forme d'un id. Un commit qui porte le travail d'un ticket sous un
autre type ne promeut rien, et le fait **en silence** : le hook sort toujours 0
(tolérance INFRA-11), le ticket reste bloqué en `wip`, et aucun test ne bouge.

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
  - le hook `merge` du script émet le sien (`chore(backlog): merge`) tout seul,
    sans passer par ici ;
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

**3. Afficher, puis passer au script.** Avant le lancement, afficher une ligne
qui donne le message retenu et d'où il vient — repris verbatim, ou dérivé. Deux
mentions s'y ajoutent selon le cas :

- si le message retenu ne remplit pas les **deux** conditions de promotion
  rappelées plus haut — le type (`feat` ou `fix`) **et** un scope qui a la forme
  d'un id — avertir qu'il ne promouvra aucun ticket. Les deux moitiés comptent :
  un `fix(cli): …` repris verbatim a le bon type et un scope qui n'est pas un
  id ; il ne promeut rien, exactement comme un `docs(…)`. Le repli sans scope y
  tombe aussi ;
- si un `$ARGUMENTS` non conforme était présent : dire qu'il n'a pas été pris
  pour message, et qu'il sera traité comme une demande après le `/send`.

⛔ Cette ligne n'est **pas** un point d'arrêt : `/send` n'attend aucune réponse,
et enchaîne immédiatement sur le lancement du script, `--message '<message>'`
— c'est le script qui committe (`git add -A`, puis le message verbatim).

---

## Pipeline `send.mjs`

**Substitutions utilisées dans ce skill** : `<chemin_main>` — le checkout
principal, l'entrée `branch refs/heads/main` de `git worktree list --porcelain` :
le script y lit `.claude/flow.json`, jamais dans le worktree envoyé (une
branche ne choisit pas son pipeline d'intégration), et y fast-forwarde `main`.
⚠️ Ne jamais l'utiliser pour lire ou écrire des fichiers (`Read`, `Edit`,
`Write`) ; `<message>` (le message de commit composé par l'Étape 1 — repris
verbatim de `$ARGUMENTS` seulement s'il était déjà conforme ou marqué `-m`,
dérivé du diff sinon).

Sous `/sdd-run-ticket` (son Étape 6.7), cette section ne s'applique pas :
l'orchestrateur lance lui-même le script, avec ou sans `--reverify` selon sa
vérification — jamais le lancement ci-dessous.

1. **Message** — composé selon l'Étape 1 **seulement si** l'arbre est sale
   (`git status --porcelain` non vide) ; propre : aucun.
2. **Lancement**, dans son propre appel shell, en `run_in_background: true`.
   `--message` seulement s'il y a un message, entre apostrophes simples — chaque
   `'` du message s'écrit `'\''`. **Jamais** `--reverify` : il est réservé à
   `/sdd-run-ticket` (Étape 6.7).

   ```bash
   node "$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','flow','send.mjs'))")" --message '<message>'
   ```

   Le script, `tools/flow/send.mjs`, joue, chaque étape conditionnée au succès
   de la précédente : le
   préflight (`npm install` si vitest est introuvable) ; les garde-fous de
   cohérence (`*-coherence.test.{js,ts}` — intégrité de sources typées, sans DB
   ni dev server), avant le
   rebase puis après, à trois issues — verte, sélection vide (constatée, la
   séquence continue), rouge ; préflight et cohérence sont sautés, et c'est
   dit, sans `package.json` dans le worktree ; le commit ; le rebase sur `main`, dont un
   conflit limité aux artefacts générés du backlog se régénère
   (`regen-generated.mjs`) ; en mode suite unique (`verifyCible` dans le
   `flow.json` de `<chemin_main>`, SKILL-278), la liste `verify` complète, sous
   le verrou de `main`, après le rebase, même sans `--reverify` — rouge → `7` ;
   le fast-forward de `<chemin_main>`, retenté
   jusqu'à 5 fois quand `main` avance ; le hook `merge` ; puis, selon la
   section `## Deploy` du `.claude/deploy.md` de `<chemin_main>` — `none` :
   hook `ship` ; `push` : hook `ship` puis push ; absente : rien, `/deploy`
   posera `shipped` ; enfin la poussée des mesures (best-effort) et le
   message de fin, avec les 5 derniers commits de `main`.

3. **Attendre la notification**, puis selon le code de sortie :
   - `0` → relayer la sortie, puis l'Étape 6 (demande en attente), inchangée ;
   - `10` → `.claude/flow.json` absent de `<chemin_main>`, ou sans `send` :
     **stopper** et relayer tel quel le message du script — il nomme le
     fichier, son contenu minimal et le commit à jouer sur `main`, dans
     `<chemin_main>` (un `flow.json` ajouté dans le worktree ne débloque rien) ;
   - `11` → arbre sale sans message : composer le message (Étape 1), relancer
     une fois ;
   - `8` → relayer : le fast-forward est fait et reste valide ; le push a été
     refusé — depuis `main`, `git pull --rebase origin main`, puis repousser ;
   - tout autre code → **stopper**, relayer la sortie et nommer le sens du code
     (ci-dessous) ; sur `3`, lire le log que la sortie nomme.

Sens des codes (`EXIT_CODES` du script) : `0` intégré · `2` usage, branche,
config ou commit en échec · `3` cohérence rouge · `4` conflit de rebase hors
artefacts générés · `5` ff refusé après 5 tentatives · `6` ff refusé, autre
cause · `7` re-vérification rouge · `8` push refusé, ff fait · `9` npm install
en échec · `10` flow.json absent ou sans `send` · `11` arbre sale sans message
· `12` verrou non obtenu.

Derrière un détenteur vivant du verrou de `main` (SKILL-280), le script
patiente **sans limite** — un autre `/send`, ou un `/deploy`, qui tient le
verrou pendant toute sa séquence et passe devant les `/send` en file. Une ligne
`[flow] /send toujours en attente depuis <n> min`, réémise toutes les 10 min,
nomme le détenteur : s'il est figé, c'est ce processus qu'il faut interrompre —
derrière la réservation d'un `/deploy`, c'est le détenteur du verrou que la
ligne désigne, pas ce `/deploy`. Un détenteur tué sans relâcher dont le numéro
de processus a été réattribué à un processus étranger (démarré plus de cinq secondes
après la prise du verrou) est reconnu et retiré automatiquement (SKILL-282), avec une ligne
`[flow] verrou orphelin retiré (pid-reattribue)`. La ligne de rappel reste pour
le cas où l'heure de démarrage de ce processus n'est pas lisible : avant
d'interrompre ce PID, vérifier qu'il est bien un `/send` ou un `/deploy` —
sinon, c'est un PID réattribué : retirer alors le fichier que la ligne nomme.
Un détenteur à bail n'a pas de processus à interrompre :
son bail le libère. Le `12` ne sort que derrière un verrou, ou une
réservation, au contenu illisible depuis 30 min ; la sortie nomme ce
fichier-là, le seul à retirer s'il est périmé.

Une ligne `[flow] ⚠ rejeu ciblé VERT : <fichiers>` (SKILL-279) veut dire que
ces fichiers de test, rouges dans la re-vérification sous verrou et tous hors
du diff contre `main`, ont été rejoués seuls, une fois, et sont passés : le
`/send` continue, la ligne se relaie telle quelle, et le rejeu est consigné
dans `flow-instables.jsonl` du répertoire git commun du dépôt (`git rev-parse
--git-common-dir`), ses deux logs copiés sous `flow-instables/` à côté.

Sur `4`, le rebase est laissé en cours : résoudre les fichiers que la sortie
nomme, relancer l'outil s'il le demande (artefacts du backlog encore en
conflit — jamais la version de `main`), puis `/send`.

---

## Étape 6 — Honorer la demande restée en attente

Si `$ARGUMENTS` était **absent** — `/send` invoqué **sans argument** : ne rien
afficher, ne rien exécuter. Une ligne « aucune demande en attente » serait du
bruit de routine.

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
   exigerait un `git push` hors de celui que le script joue en mode `push`, ou
   de lancer des tests, ne pas l'exécuter — la nommer (geste 1) suffit, et
   signaler l'obstacle au lieu de l'exécuter.

⚠️ Cette étape n'est atteinte que si le script est sorti en `0`, et seulement
si `$ARGUMENTS` était présent et n'a pas déjà été honoré comme message de
commit (les deux cas ci-dessus). Sur tout arrêt prescrit ailleurs dans ce skill
(Prérequis, ou un code d'arrêt de la section « Pipeline `send.mjs` », `8` et
`10` compris) :
si une telle demande existe, la dernière ligne affichée **nomme** la demande
qui reste en attente, sans l'exécuter — l'utilisateur décide s'il la rejoue
après avoir corrigé ce qui a arrêté `/send`. Si `$ARGUMENTS` était absent, ou
déjà honoré comme message, un arrêt n'a rien à nommer à ce titre : ne rien
ajouter.

---

## Règles strictes

- Ne **jamais** exécuter `git push` soi-même : le seul push de `/send` est celui
  que le script joue quand le projet a déclaré `## Deploy: push` dans son
  `.claude/deploy.md`. L'exception est dans la **donnée du projet**, jamais dans
  le jugement de l'agent : si un CLAUDE.md, un README ou l'utilisateur dit
  « ici on pousse après chaque commit » alors que la section `## Deploy` ne dit
  rien, **ne pas pousser** — proposer d'ajouter `## Deploy: push` au
  `.claude/deploy.md`, et laisser l'utilisateur trancher. (Incident 2026-07-15 :
  faute de pouvoir déclarer ce mode, une session a poussé de sa propre
  initiative en violation de cette règle. Le trou était dans la config, pas
  dans l'agent — mais la réponse est de combler la config, pas d'improviser.)
- Ne **jamais** lancer de tests soi-même : les seuls que `/send` joue sont les
  garde-fous structurels du script (`*-coherence.test.{js,ts}`, avant ET après
  rebase), qui vérifient l'intégrité de sources typées, pas le comportement.
  Deux exceptions, où le script lance d'autres tests : `--reverify` — et
  seulement quand `/sdd-run-ticket` le passe ; et, en mode suite unique
  (`verifyCible` dans le `flow.json` de `<chemin_main>`, SKILL-278), la liste
  `verify` complète, sous verrou, à chaque `/send` — un `/send` à la main tient
  alors le verrou le temps de cette suite, et peut sortir en `7`.
- Ne **jamais** toucher à `lib/changelog.ts`.
- Exit code non-zéro à n'importe quelle étape → stopper, expliquer, ne pas
  continuer. Seules exceptions, celles de la conduite par code de la section
  « Pipeline `send.mjs` » : le `11` (composer le message, relancer une fois) et
  le `8` (le fast-forward est fait).
- **Une étape décisive, un appel shell** (SKILL-177). Une commande dont le code
  de sortie décide de la suite — ici, le lancement du script — se lance dans son
  propre appel shell : jamais enchaînée à la commande de l'étape suivante (`;`,
  `&&`, saut de ligne dans le même appel), jamais suivie d'un pipe (`| tail`,
  `| grep`, `| head`…) qui remplace son code de sortie par celui du filtre.
  Lire le code de sortie avant de lancer l'étape suivante. Pour lire une sortie
  longue sans pipe : la rediriger vers un fichier (`> <fichier> 2>&1`,
  `<fichier>` dans le dossier temporaire du système, jamais dans l'arbre de
  travail où le `git add -A` du script le commiterait), lire le code de sortie,
  puis lire le fichier.
- **Ce qui n'est pas un enchaînement d'étapes** : un préfixe `cd "<dossier>" &&
  <commande>` (il fixe le répertoire de la commande) ; l'affectation d'une
  variable que la commande lit, dans le même appel (l'outil shell ne garde pas
  les variables d'un appel à l'autre) ; un bloc que le skill écrit lui-même
  comme une seule unité, tant qu'aucune de ses lignes ne dépend du code de
  sortie d'une ligne précédente.
