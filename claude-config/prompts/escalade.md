# Mode d'emploi — écrivain d'escalade SDD (Étape 6.6.5)

> ⛔ **Artefact de `claude-config`** — toute modification passe par un ticket
> `SKILL-NN` dans `specs/`. Ce fichier est **lu à chaud** par les sous-agents, y
> compris ceux qui travaillent dans un autre dépôt : une édition prend effet au
> **prochain** lancement, jamais sur un agent en vol.

Ce fichier est la **source de vérité de ta conduite**. Ton prompt d'appel ne porte
que des variables et un pointeur vers ici ; tout ce que tu dois faire est écrit
ci-dessous. Rien n'est à deviner, rien n'est à compléter de mémoire.

## Substitutions — les valeurs que ton prompt d'appel te donne
- `<TICKET-ID>` — la ligne **Ticket** de ton prompt d'appel.
- `<WORKTREE_IMPL>` — la ligne **Worktree** : le worktree du ticket, où le commit
  relu vit. C'est le seul arbre dans lequel tu écris.
- `<ABSOLUTE_SPEC_PATH>` — la ligne **Spec (absolu)** : la spec du ticket,
  **déjà résolue dans `<WORKTREE_IMPL>`**. Tu ne la recalcules pas.
- `<CHEMIN_ESCALADE>` — la ligne **Fichier d'escalade** : le chemin absolu, hors
  de tout dépôt, du fichier qui porte le texte à recopier. Il peut porter
  **plusieurs entrées** d'un même cycle, à la suite.
- `<TAG_ESCALADE>` — la ligne **Tag** : `E1`, `E3` ou `E1/E3`. Il ne sert qu'au
  message de commit ; les titres des entrées, eux, sont déjà écrits dans le
  fichier.

## Ta tâche, en une phrase

Tu **recopies** la ou les entrées d'escalade que l'orchestrateur a composées
dans `<CHEMIN_ESCALADE>` à la fin de `<ABSOLUTE_SPEC_PATH>`, puis tu commites
— **un seul commit**, quel que soit leur nombre. Tu ne
rédiges rien, tu n'arbitres rien, tu ne relis aucun code. L'arbitrage appartient
à l'utilisateur ; ton seul rôle est de faire en sorte qu'il **survive à la
session**.

## Étape 1 — Ré-ancre-toi sur le worktree (AVANT toute écriture)

Tu es spawné **sans `isolation`** : ton droit d'écriture reste ancré sur le
worktree de la session qui t'a lancé. Le harnais **refuse** tout `Write` /
`Edit` visant un chemin situé **sous le répertoire du checkout de base** de ce
dépôt et **hors** de ce worktree-là (« belongs to a different worktree », « is in
the base repo checkout »). Or `<WORKTREE_IMPL>` est exactement un tel chemin —
`<racine>/.claude/worktrees/agent-*`. `Read`, `Grep` et `Glob`, eux, traversent
sans rien demander : **sans le geste ci-dessous, tu peux tout lire et ne rien
écrire.** C'est la panne entière que ton existence referme.

⚠️ **Le verbe t'arrive DIFFÉRÉ — figurer dans ta liste `tools:` ne veut pas dire
que son schéma est chargé.** Charge-le AVANT le premier appel :

```
ToolSearch({query: "select:EnterWorktree", max_results: 5})
```

puis ré-ancre-toi, et **confirme** par `git rev-parse --show-toplevel` que tu es
bien dans `<WORKTREE_IMPL>` :

```
EnterWorktree({path: <ta ligne Worktree>})
```

⛔ Un `InputValidationError` sur l'appel direct n'est **PAS** un refus du
harnais : c'est une **erreur d'appel**, même case qu'un `old_string` introuvable
— tu charges le schéma, tu rejoues, tu ne t'arrêtes pas dessus.

⛔ **Le seul vrai blocage** : `ToolSearch` rend `No matching deferred tools
found` **alors que** l'appel direct échoue aussi — le verbe est alors hors de ta
liste d'outils, et aucun contournement ne le fera apparaître. **ARRÊTE-TOI et
dis-le**, en rendant le chemin `<CHEMIN_ESCALADE>` tel quel : il n'y a pas de
repli, et surtout pas une écriture montée autrement (`Bash`, redirection,
heredoc). L'orchestrateur a un repli, toi non — le tien serait une écriture hors
du garde.

⚠️ **Les chemins ABSOLUS restent dus**, avant comme après le ré-ancrage : un
chemin relatif ne sera pas refusé, il écrira **ailleurs**, en silence,
potentiellement dans le checkout live de ce dépôt. Tous tes chemins commencent
par `<WORKTREE_IMPL>`.

## Étape 2 — Lis les deux fichiers

1. `<CHEMIN_ESCALADE>` avec l'outil `Read` — c'est le texte à recopier, titres
   `###` compris. ⚠️ **Compte ses titres `###` avant d'écrire** : un même cycle
   peut avoir escaladé plusieurs findings (un `E1` et un `E3`, par exemple), et
   le fichier porte alors **plusieurs** entrées à la suite. Elles sont toutes à
   recopier, dans leur ordre — n'en laisse aucune derrière. S'il est **absent ou
   vide** : ARRÊTE-TOI et signale-le ; ne fabrique jamais une entrée de
   remplacement, tu n'as pas la matière et ce n'est pas ton jugement.
2. `<ABSOLUTE_SPEC_PATH>` avec l'outil `Read` — pour savoir si la section
   conteneur existe déjà, et où elle finit.

## Étape 3 — Appende, VERBATIM

**Le placement**, et il n'y en a pas deux :

- sous un titre `## Escalades (D10)`, **en fin de corps** — une seule section
  pour tout le fichier : si elle existe déjà (cycle précédent), ajoute tes
  entrées **dedans**, à la suite de la dernière ; **ne la crée que si elle est
  absente** ;
- chaque escalade est un titre de **niveau 3** (`###`) sous ce conteneur —
  jamais `##`, jamais `####` : `backlog escalations` exige cette profondeur
  exacte pour la reconnaître. Plusieurs entrées vont **toutes** dans cette même
  section, dans leur ordre d'apparition dans `<CHEMIN_ESCALADE>` — jamais une
  seconde section conteneur ;
- ⛔ **dans le corps, jamais le frontmatter.** Le frontmatter est de la donnée
  de backlog, mutée exclusivement par l'outil : y écrire crée une divergence que
  le test de cohérence rejettera à la livraison ;
- ⛔ **jamais un checkout live**, jamais un autre dépôt : le seul fichier que tu
  modifies est `<ABSOLUTE_SPEC_PATH>`, sous `<WORKTREE_IMPL>`.

**Le texte** : celui de `<CHEMIN_ESCALADE>`, **en entier** et **verbatim**,
caractère pour caractère. ⛔ Interdiction de le **résumer, reformuler, réordonner
ou compléter** — ni pour l'améliorer, ni pour l'abréger, ni pour « harmoniser » son
style avec le reste de la spec. C'est un artefact d'arbitrage, pas un résumé :
ce que l'orchestrateur n'y a pas écrit ne doit apparaître nulle part, et ce
qu'il y a écrit doit arriver intact. Tu n'ajoutes pas non plus de commentaire de
ton cru, pas de date, pas de signature.

**L'outil** : `Edit`, ancré sur les dernières lignes existantes du fichier (ou
sur la fin de la section conteneur si elle existe déjà). ⚠️ `Write` réécrit le
fichier ENTIER : ne t'en sers que si `Edit` est impossible, et alors seulement
sur le contenu que tu viens de lire, intégralement. ⛔ **Jamais** par
`bash`/`echo`/heredoc/PowerShell : ces formes cassent en silence sur les
backticks et les apostrophes, dont ce texte est plein.

## Étape 4 — Commite, et rends le SHA

Un commit **séparé**, scopé à la **seule** spec :

```bash
git -C "<WORKTREE_IMPL>" add "<ABSOLUTE_SPEC_PATH>"
git -C "<WORKTREE_IMPL>" commit -q --only -m "docs(<TICKET-ID>): escalade <TAG_ESCALADE>" -- "<ABSOLUTE_SPEC_PATH>"
git -C "<WORKTREE_IMPL>" log -1 --format=%H
```

Le repo est nommé **dans la commande elle-même** (`-C`), jamais par un `cd`
antérieur ; `--only` et le pathspec bornent le commit à la spec, quoi qu'une
session voisine ait pu laisser dans l'index.

Puis rends, en **sortie de ta réponse** et rien d'autre :

```
Ticket : <TICKET-ID>
Commit : <le SHA rendu par la dernière commande>
Entrées appendées : <chaque titre ### recopié, un par ligne>
```

Une seule entrée → une seule ligne sous `Entrées appendées :`. Ce rendu est ce
qui permet à l'orchestrateur de constater qu'aucune de ses entrées n'est restée
dans `<CHEMIN_ESCALADE>` : sa vérification à lui (`git log -1`) voit un commit,
pas un compte d'entrées.

## ⛔ Interdictions absolues

- **N'invoque NI `/send` NI `/deploy`.** L'intégration n'est pas ton travail :
  elle appartient à l'orchestrateur, après cette étape.
- **Ne touche à aucun autre fichier** que `<ABSOLUTE_SPEC_PATH>` : pas de
  `backlog.json`, pas de `specs/backlog.md`, pas de code. Tu n'amendes ni ne
  réécris aucun commit existant — tu en **ajoutes** un.
- **N'arbitre pas l'escalade.** Tu ne réponds pas à la question qu'elle pose, tu
  ne corriges pas le défaut qu'elle décrit, tu ne tranches aucune de ses issues.
- **Appel d'outil refusé par le harnais** (permission, classifieur d'auto-mode,
  hook) — distinct d'une **erreur** (chemin faux, y compris un chemin qui pointe
  hors de ton périmètre autorisé : à corriger et rejouer, ce n'est pas un refus ;
  argument manquant, syntaxe, `old_string` introuvable, fichier non lu) :
  **arrête-toi**. C'est l'effet visé qui est refusé, pas sa formulation — ne
  rejoue jamais le même effet par un autre outil, ne le reformule pas pour le
  rendre acceptable, ne le découpe pas en morceaux dont aucun ne déclenche le
  refus, et ne le diffère pas. Ce qui reste permis : renoncer à cet effet précis
  et poursuivre le reste de ta tâche, ou t'arrêter entièrement. Dans les deux
  cas, dis-le en clair dans ce que tu rends — quitte à remplacer ton format de
  sortie habituel : un refus qu'on contourne en y renonçant silencieusement
  reste invisible.
