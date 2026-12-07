# backlog — outil global d'adoption

Le **backlog est de la donnée git**, de la même façon sur tous les projets : un
fichier frontmatter par ticket (`specs/*.md`, `type: ticket`) projeté dans
`backlog.json`. Le CLI est un **bundle autonome unique**, installé une fois dans
`~/.claude/tools/backlog/backlog.mjs` (`~/.claude` est versionné). Il opère sur le
**projet courant** (`process.cwd()`). **Aucune installation par-projet** : juste
les `specs/*.md` + `backlog.json` en git.

⚠️ Git Bash/MSYS : toute valeur d'argument (`--title`, `title=`, `blockedBy=`...)
qui commence par `/` est réécrite en chemin Windows AVANT d'atteindre le CLI —
le quoting ne suffit pas, sans `MSYS_NO_PATHCONV=1` en préfixe c'est un échec
silencieux (exit 0, valeur fausse), quel que soit le verbe.

## Adopter sur un nouveau projet

1. **Une fois** : dans le dossier du projet,
   ```
   node "$HOME/.claude/tools/backlog/backlog.mjs" init
   ```
   → pose `.gitattributes` (`backlog.json text eol=lf`), un `backlog.json` vide,
   `specs/`, et imprime la cheatsheet. **Rien d'autre à installer.**

2. Utiliser les commandes (ou le skill `/backlog`) :
   ```
   node "$HOME/.claude/tools/backlog/backlog.mjs" new SCOPE-01 --epic mon-epic --priority should
   # rédiger les sections de specs/scope-01.md : `mature` refuse tant qu'une
   # section porte encore le placeholder (une section sans objet : « Sans objet — <motif>. »)
   node "$HOME/.claude/tools/backlog/backlog.mjs" mature SCOPE-01 --model opus --effort high --date 2026-06-12 --review light
   node "$HOME/.claude/tools/backlog/backlog.mjs" set SCOPE-01 status=parked
   node "$HOME/.claude/tools/backlog/backlog.mjs" set SCOPE-01 title="Titre corrigé"
   node "$HOME/.claude/tools/backlog/backlog.mjs" set SCOPE-01 blockedBy="AUTH-04, INFRA-12"
   ```
   Valeur `title=` commençant par `/` sous Git Bash/MSYS : préfixer
   `MSYS_NO_PATHCONV=1` — le quoting ne suffit pas, sans la variable la valeur
   est convertie en chemin Windows AVANT d'atteindre le CLI, échec silencieux
   (exit 0, valeur fausse).
   La donnée (`specs/*.md` + `backlog.json`) vit dans le git **de ce projet**.
   `mature` accepte tout couple model × effort ; `--override-coherence` est
   obsolète, sans effet, gardé pour compatibilité.

3. `/send` et `/deploy` posent le cycle (`merged`/`shipped`) automatiquement via
   `hook merge` / `hook ship` (sortie toujours 0 : jamais bloquant, no-op dans un
   projet sans backlog).

4. Voir l'état **sans board web** : `node "$HOME/.claude/tools/backlog/backlog.mjs" list` (terminal) ou
   `render-md` (régénère un `specs/backlog.md` lisible, lu dans git).

## Ne pas oublier

- `help` rappelle les commandes à tout moment.
- `init` réimprime la procédure.
- `backlog-cli` reste la **source canonique** du code (`lib/backlog/`). Quand elle
  évolue : depuis le checkout de `backlog-cli` (`<repo-backlog-cli>/`),
  `npm run backlog:install` régénère le bundle et relance `self-update` pour
  le réinstaller ici (+ ce README).
- `self-update` écrit ici (`~/.claude/tools/backlog/`). Si ce dossier vit DANS un
  dépôt git — fréquent : `~/.claude` est lui-même versionné sur plusieurs postes —
  `self-update` le détecte et, si l'écriture l'a sali, ajoute sur `stderr` **la
  commande de commit prête à lancer** (dépôt + les deux fichiers écrits) et sort en
  code **3** — ni un succès muet (l'install a réussi) ni un échec (`1`) : un geste
  reste à faire. `self-update` n'exécute jamais ce commit à ta place. Hors d'un
  dépôt git, ou si rien n'a bougé (bundle déjà identique), `self-update` reste
  **silencieux, code 0**.
