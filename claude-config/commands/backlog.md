# /backlog — Muter le backlog-as-data en conversation (INFRA-08 / INFRA-11 / INFRA-14)

Wrapper d'instructions **mince** sur l'**outil backlog global** (INFRA-14) :
`node "$TOOL" <cmd>` où `$TOOL = ~/.claude/tools/backlog/backlog.mjs` (bundle
autonome, opère sur le projet courant). Toutes les mutations passent par le CLI →
**déterministes**, jamais d'édition de `.md`/JSON à la main. La moitié-arrière du
cycle (`wip → merged → shipped`) est posée **automatiquement** par la sous-commande
`hook` (cf. `/send`, `/deploy`, `/sdd-run-ticket`) ; ce skill couvre la
**moitié-avant** conversationnelle.

> **Résolution de `$TOOL`** (en tête de chaque commande bash de ce skill) :
> ```bash
> TOOL="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','backlog','backlog.mjs'))")"
> ```
> Le bundle opère sur `process.cwd()` et **no-op de lui-même** dans un projet sans
> `backlog.json`/`specs/` (exit 0, message) — sauf `escalations`, qui sort en code 1
> hors projet backlog (BLG-18). **Aucun `npm run backlog` requis** : un
> projet n'a besoin que de ses `specs/*.md` + `backlog.json` en git. whereismycard
> garde `npm run backlog` (TS local) en équivalent.

---

## Argument

Texte libre décrivant la mutation voulue. Mapper vers **une** commande CLI.

---

## Étape 0 — Résoudre l'outil global

**Substitutions utilisées dans ce skill** : `<repo>` — le chemin local du
checkout `whereismycard` (source du bundle, convention déjà utilisée par
`tools/backlog/README.md` et le propre message `self-update` du CLI).

```bash
TOOL="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','backlog','backlog.mjs'))")"
[ -f "$TOOL" ] || echo "✗ outil backlog absent — installe-le (INFRA-14 : node <repo>/dist-backlog/backlog.mjs self-update)"
```

- Si `$TOOL` absent : **stopper**, afficher le message d'install ci-dessus.
- Sinon : le bundle gère lui-même le cas « projet sans backlog » (no-op signalé).

---

## Étape 1 — Mapper l'intention vers le CLI

| Intention | Commande |
|---|---|
| Créer un ticket | `node "$TOOL" new <ID> [--title <t>] [--epic <e>] [--priority <must\|should\|could>]` |
| Maturer (→ `todo`) | `node "$TOOL" mature <ID> --model <fable\|opus\|sonnet> --effort <low\|medium\|high\|xhigh\|max> --review <none\|light\|deep> --date <YYYY-MM-DD>` |
| Parquer | `node "$TOOL" set <ID> status=parked` |
| Abandonner | `node "$TOOL" set <ID> status=wont` |
| Changer le statut | `node "$TOOL" set <ID> status=<status>` |
| Régénérer `backlog.json` | `node "$TOOL" snapshot` |
| Voir l'état (terminal) | `node "$TOOL" list` |
| Amorcer un nouveau projet | `node "$TOOL" init` |

Statuts valides : `parked maturing todo wip merged shipped wont`.

**Règles importantes :**

- **Date jamais inventée par le CLI.** Pour `mature`, passer explicitement la date
  du jour (tu la connais via le contexte `currentDate`) en `--date YYYY-MM-DD`.
- **Valeur qui commence par `/` — préfixer `MSYS_NO_PATHCONV=1`.** Sous Git Bash /
  MSYS2 (Windows), un argument commençant par une barre est converti en chemin
  Windows AVANT d'atteindre le CLI : `--title "/reflect mode global"` arrive comme
  `C:/Program Files/Git/reflect mode global`. Succès silencieux, exit 0, titre
  faux — et **irréparable**, l'outil n'ayant pas de verbe pour corriger un titre
  (BLG-05, non livré). Écrire :
  `MSYS_NO_PATHCONV=1 node "$TOOL" new SKILL-NN --title "/reflect mode global"`.
  Même famille que la règle du tiret (`--flag=valeur`), mais celle-ci ne produit
  aucune erreur : c'est pourquoi elle s'écrit.
- **`--review` est requis à la maturation** (INFRA-32), au même titre que `--model`
  et `--effort` : maturer, c'est décider du **triplet** model/effort/review. Il fixe
  le dosage de la gate de revue de `/sdd-run-ticket` — `none` (aucune revue),
  `light` (1 relecteur vierge), `deep` (3 relecteurs vierges en parallèle, chacun
  sur les 4 axes). Si l'utilisateur ne le précise pas, **le lui demander** plutôt
  que de choisir à sa place : c'est une décision de maturation, pas un détail
  d'exécution.
- **`mature` refuse un corps qui porte encore un placeholder de section** (BLG-20) :
  code 1, fichier non modifié, message qui nomme les sections. Relaye ce message tel
  quel et ne contourne rien (ni retrait du placeholder à la main pour passer, ni
  `set`). `/backlog` ne rédige pas de corps de spec : renvoie à la rédaction des
  sections nommées dans la spec — par `/mature`, ou à la main — avant de relancer
  `mature`.
- **Quand choisir `none`.** Un § Portée est doc-only, et `none` s'y propose, quand
  **les trois conditions cumulatives** tiennent : (1) tous les fichiers que le
  § Portée met en écriture sont de la documentation — `specs/**`, `*.md`, un
  changelog, un README ; (2) **aucun** d'eux n'est lu **comme mode d'emploi** par un
  agent qui l'exécute — aucun ne **prescrit une conduite** ; (3) le § Portée ne
  prescrit aucune écriture de code ni de test. ⛔ **La condition 2 est l'exclusion,
  et c'est le cœur du critère** : elle se constate dans le dépôt cible, pas sur
  l'extension. Le markdown qui est le **livrable exécutable** d'un dépôt n'est pas
  de la documentation — cas fondateur, `claude-config` (`$HOME/.claude`) :
  `commands/**`, `prompts/**`, `steps/**`, `rules/**` et `CLAUDE.md`
  **prescrivent une conduite** à l'agent qui les exécute, et un mode d'emploi faux
  casse un cycle aussi sûrement qu'un bug. À l'inverse, `specs/**` reste de la
  documentation : une spec porte le **contrat** d'un cycle — ce qu'il faut
  construire, pas comment se conduire —, et cela vaut quel que soit le nombre
  d'agents qui la lisent : l'implémenteur et les relecteurs la lisent tous les
  deux, mais la lecture n'est justement plus le critère. Ce que `none` retire réellement, sans le redire
  ici : voir `commands/sdd-run-ticket.md`, § Étape 6.2 — le détour conservé vers
  6.6.5, et le fait que l'escalade déclarée par l'**implémenteur** est le **seul**
  signal qui survit au dosage `none` y sont écrits, pas dupliqués.
- **Quand choisir `deep`.** `light` est le défaut. `deep` s'achète quand **rater un
  défaut coûte cher** : un relecteur unique a une **variance élevée**, et on paie
  trois échantillons pour la réduire. Critère décisif — *si ce défaut passait,
  serait-il détecté ensuite ?* Un défaut qu'aucun test ne rattraperait, ou qui
  deviendrait publiquement visible, justifie `deep`. Un défaut qui pétera au
  prochain usage ne le justifie pas.
  Ne justifient **pas** `deep` : la taille du ticket, la longueur de la spec, le
  nombre de fichiers touchés.
- **Choix du modèle (`--model`).** Échelle écrite dans `rules/maturation.md` (dépôt
  de config globale — même `homedir()` que `$TOOL` ci-dessus, dossier `rules`),
  section « Choix du modèle à la maturation » (table à 3 cas) — mêmes principes que
  le dosage de revue : tu lis les signaux, tu proposes, l'utilisateur override —
  sauf sous `/mature`, où c'est une **décision** affichée au bandeau, sans
  override à la volée (`commands/mature.md`, § Étape 5.5).
- **Écartée : l'idée d'un `--review-why` obligatoire.** Ne pas la re-proposer.
  Demander à un modèle de justifier son choix produit une **rationalisation a
  posteriori**, pas une délibération. Preuve empirique : sur un ticket réel, l'agent
  de maturation a choisi `deep` et **avait raison**, tandis qu'un second avis
  argumenté a dit `light` et **avait tort** — une justification écrite n'aurait
  distingué aucun des deux.
- **Invariant `exec`.** `exec` est requis ssi le statut ∈ `{todo,wip,merged,shipped}`.
  `set` vers un statut non-maturé (`parked`/`wont`/`maturing`) **retire `exec`
  automatiquement** (dématuration) ; `set` vers `todo`+ sans `exec` est **refusé**
  (maturer d'abord).
- **`priority` n'est PAS mutable via `set`** (le CLI ne mute que `status`). La
  priorité se fixe à la création (`new --priority`). La changer ensuite nécessite
  une extension CLI (hors scope INFRA-11) — le signaler plutôt que d'éditer le
  `.md` à la main.
- **Moitié-arrière = automatique.** Ne pose pas `wip`/`merged`/`shipped` à la main
  sauf correction explicite : ces transitions sont du ressort du hook
  (`/sdd-run-ticket` → `wip`, `/send` → `merged`, `/deploy` → `shipped`).

---

## Étape 2 — Exécuter et rendre compte

Lancer la commande, afficher son `stdout`/`stderr`. En cas d'exit non-zéro,
afficher l'erreur du CLI telle quelle (messages déjà clairs) et **ne pas**
contourner en éditant les fichiers à la main.

Le CLI régénère `backlog.json` à chaque mutation → cohérence garantie (test H3).
Après la mutation, rappeler que le commit du `.md` + `backlog.json` reste à faire
(via le cycle SDD normal) si la mutation doit atteindre main/prod.

---

## Exemples

```
[utilisateur] /backlog crée RISQUE-04 dans l'épic cockpit, priorité should
[skill]       node "$TOOL" new RISQUE-04 --epic cockpit --priority should
              ✓ créé specs/risque-04.md (maturing)

[utilisateur] /backlog mature RISQUE-04 en opus high
[skill]       Quel dosage de revue ? none / light / deep
[utilisateur] light
[skill]       node "$TOOL" mature RISQUE-04 --model opus --effort high --review light --date 2026-06-09
              ✓ maturé RISQUE-04 → todo

[utilisateur] /backlog parque RISQUE-04
[skill]       node "$TOOL" set RISQUE-04 status=parked
              ✓ RISQUE-04 → parked (exec retiré : dématuration)
```
