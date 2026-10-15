---
id: SKILL-118
title: skill /suivi : plan de vagues persistant (init + maj) rendu en page HTML locale
type: ticket
status: shipped
priority: should
kind: feature
exec:
  model: opus
  effort: high
  review: light
  matured: 2026-09-06
---

# SKILL-118

## Problème

L'utilisateur mène deux types de conversations. Les unes **implémentent** (`/mature`,
`/sdd-run-ticket`), limitées à 3–5 tickets. L'autre, dite **méta**, pilote le lot :
elle décide ce qui est parallélisable, ce qui est séquentiel, et suit l'avancement.

Le geste qu'il répète dans la conversation méta — « sync et mets à jour le suivi » —
n'est normalisé nulle part. Trois défauts constatés :

1. **Le plan n'existe dans aucun artefact.** La branche de la conversation méta de
   référence (`claude/menu-analysis-530393`, dépôt `whereismycard`) est à `ca8aad79`,
   c'est-à-dire exactement `main` : **zéro commit**. Le plan vit uniquement dans le
   transcript. Constatable :

   ```bash
   git -C "<repo>" rev-list main..claude/menu-analysis-530393 --count
   ```

2. **Le plan défile hors de vue.** L'utilisateur continue d'échanger dans la
   conversation méta ; le plan, qui est un **état**, est noyé dans un **flux**.
   Aucun gabarit de rendu terminal ne corrige cela.

3. **Le format varie d'un rafraîchissement à l'autre**, puisqu'il est re-narré à
   chaque fois. L'uniformité entre sessions demandée est donc impossible tant que le
   plan n'est pas écrit quelque part.

Le contenu attendu, lui, existe déjà : la conversation méta l'a produit une fois
(vagues numérotées, voies `V1-a`/`V1-b`/`V1-c`, justification du parallélisme par la
**disjonction des fichiers**, chaîne ASCII du séquentiel, hors-vagues, gestes humains,
résumé exécutable `MAINTENANT` / `PUIS`). Ce ticket **fige cette structure** et la rend
reproductible ; il n'en invente pas une nouvelle.

### Ce qui est dérivable, et ce qui ne l'est pas

Établi par constat pendant la conception :

| Information | Source | Dérivable ? |
|---|---|---|
| statut d'un ticket | `backlog.json` du checkout `main` | oui |
| dépendance ticket → ticket | `blockedBy` du frontmatter | oui |
| tickets nouvellement apparus + leur origine | `git log --diff-filter=A -- specs/` | oui — le message de commit porte déjà l'origine (`docs(ANALYTICS-11): ferme les deux escalades E1, ouvre ANALYTICS-13`) |
| conversations ouvertes, ce qui tourne | `list_sessions` (outil du harness) | oui |
| conversation → tickets traités | titre de session | **heuristique** : capté sur `SDD run ticket PARTNER-12`, raté sur `Escalades hors lot signalées` |
| **disjonction des fichiers entre voies** | lecture des specs | **non** — travail d'analyse |
| découpage en vagues et en voies, ordre | jugement | **non** |
| gestes humains (`POST /api/admin/…`), alertes | jugement | **non** |

Deux conséquences qui commandent toute la conception :

- **`list_sessions` est un outil du harness** : un bundle Node ne peut pas l'appeler.
  La partie « conversations » ne peut donc pas vivre dans un verbe du CLI backlog.
- **Le critère de parallélisme est la disjonction des fichiers**, pas `blockedBy`.
  C'est le jugement le plus cher du plan ; le recalculer à chaque appel serait coûteux
  et instable d'une fois sur l'autre — ce qui détruirait l'uniformité recherchée.

### Ce que le dépôt hôte n'apporte pas

Aucun verbe du CLI backlog ne rend cette vue. `cmdList(root, specsDir)`
(`backlog-cli`, `lib/backlog/cli.ts:655`) ne prend **aucun filtre** : sur
`whereismycard` il imprime les 640 tickets `shipped` avec leur description entière.
`epic brief` scaffolde des sections de spec d'épic, pas un avancement.

## Décision

> ⚠️ **D10 partiellement supersédée par SKILL-144** — un ticket nouvellement apparu est signalé, et proposé en patch ; inséré seulement après accord explicite (Étape 3ter de `commands/suivi.md`). Le reste de D10 tient.

**D1 — Le plan est écrit une fois ; l'état est dérivé à chaque appel.**
Le fichier de plan ne porte **aucun statut de ticket**. Le fini / en cours / à faire
est recalculé depuis le checkout `main` à chaque invocation. Un plan qui stockerait
l'état mentirait dès le lendemain.

**D2 — Le périmètre est le sujet, pas le dépôt.**
Un plan couvre ce dont la conversation méta a parlé (« menu + bandes cast-rate »), pas
l'ensemble du backlog. Les tickets du dépôt hors sujet n'apparaissent jamais.

**D3 — Deux modes.**
`/suivi init` construit le plan et le fige. `/suivi` (sans argument) met à jour l'état
et le rendu. L'analyse de disjonction des fichiers n'est **pas** rejouée à la mise à
jour ; `/suivi --replan` la refait sur demande explicite.

**D4 — `init` ne fige rien sans accord.**

> ⚠️ **Supersédé par SKILL-163** : `init` — comme `--replan` et l'absorption — écrit désormais le plan sans attendre d'accord ; sa version précédente est gardée (`<slug>.prev.json`) et l'annulation (`/suivi --annuler`) reste offerte jusqu'à la clôture du geste. Voir specs/skill-163.md, D1.

Le mode `init` **propose** le découpage (vagues, voies, ordre, disjonction),
l'utilisateur l'amende, et le fichier n'est écrit qu'ensuite. C'est le seul moment où
le plan s'écrit.

**D5 — La sortie terminal ne contient pas le plan.**
Le skill rend le **lien cliquable** vers la page et une ligne d'état. Rien d'autre.
Afficher le plan dans le fil recréerait le défaut 2 du § Problème.

**D6 — Page HTML locale, pas Artifact.**
Les trois écrans de l'utilisateur sont sur une seule machine : le seul avantage d'un
Artifact (accès distant) ne sert pas, et son prix est réel — le plan produit, les
tickets et les fichiers touchés partiraient chez un tiers pour un usage local. Décision
révisable si un accès mobile devient un besoin.

**D7 — La page dit son âge.**
Une page laissée sur un écran est présumée vraie. Elle affiche donc l'horodatage de
génération, le SHA court de `main` lu, et un compteur d'âge calculé côté client qui
signale visuellement le vieillissement. Elle se recharge seule ; cela ne la rend pas
plus fraîche — seul un appel au skill la met à jour — mais le compteur, lui, avance et
dit la vérité en continu.

**D8 — Les artefacts sont hors de git, par un `.gitignore` auto-suffisant.**
Le plan est du pilotage jetable : il ne doit pas polluer `main`. Il n'est pas non plus
une donnée de ticket — d'où le rejet d'un champ `wave:` au frontmatter. Le skill écrit
`.claude/suivi/.gitignore` contenant une seule étoile, ce qui rend le dossier entier
invisible à git, y compris ce `.gitignore` lui-même. **Vérifié en réel** dans un dépôt
jetable :

```bash
git init -q . && mkdir -p .claude/suivi && printf '*\n' > .claude/suivi/.gitignore
echo x > .claude/suivi/menu.html && git status --porcelain   # sortie vide
git check-ignore -v .claude/suivi/menu.html                  # .claude/suivi/.gitignore:1:*
```

Nécessaire : `.claude/` n'est pas ignoré en bloc dans les dépôts hôtes. Dans
`whereismycard`, `.gitignore` ne liste que `.claude/worktrees/`,
`.claude/scheduled_tasks.lock` et `.claude/settings.local.json` —
`git check-ignore .claude/suivi/x` n'y renvoie rien aujourd'hui. Le skill **ne modifie
pas** le `.gitignore` du dépôt hôte.

**D9 — L'état se lit dans le checkout `main`, jamais dans un worktree.**
Le worktree de la conversation méta est en retard sur `main` par construction. Lire ou
régénérer le backlog depuis un worktree propage l'état d'avant. Le skill résout le
checkout `main` via `git worktree list`, y fait le `pull`, y lit.

**D10 — Le skill ne mute ni le backlog ni le plan de sa propre initiative.**
Un ticket nouvellement apparu et rattachable au sujet est **signalé**, pas inséré. Un
ticket du plan disparu de `main` est **signalé**. L'utilisateur tranche.

**D11 — La conversation méta est renommée.**
Titre de la forme `◆ SUIVI — <sujet>`, via `set_session_title` avec `session_id` valant
`self`. Réserve à écrire dans le skill : si l'utilisateur a posé le titre lui-même,
l'application lui demande d'approuver — le renommage n'est pas silencieux, et il est
refusé en session non surveillée.

**D12 — Les entrées non-ticket sont des citoyens de première classe.**
Une voie peut porter un geste qui n'est pas un ticket (`V1-a` = « les deux commandes du
relais ») ou un geste que seul l'utilisateur peut faire (`POST /api/admin/…`). Le plan
les accepte, ils occupent une voie et peuvent bloquer une vague.

### Gabarit du plan

Fichier `.claude/suivi/<sujet>.json` du dépôt hôte. Clés autorisées, et elles seules —
aucune ne porte de statut (D1) :

```json
{
  "sujet": "menu + bandes cast-rate",
  "cree": "2026-09-06",
  "replan": "2026-09-06",
  "vagues": [
    {
      "id": "V1",
      "titre": "parallèle complet",
      "apres": [],
      "voies": [
        { "id": "V1-a", "titre": "calibration deux passes", "humain": true,
          "etapes": ["relais calibration avec puis sans manaCost"],
          "fichiers": ["marketing/seo-data/"] },
        { "id": "V1-b", "titre": "précons", "tickets": ["PRECON-06"],
          "fichiers": ["app/precons/**", "discover-tab-nav.tsx"] }
      ]
    }
  ],
  "horsVagues": ["GROWTH-15", "PRICE-16"],
  "gestesHumains": ["POST /api/admin/recompute-cast-rate-all — après déploiement de PRICE-15"],
  "alertes": ["ANALYTICS-12 : prémisse fausse (analyzeDeck est pip-agnostique), re-qualifier avant de maturer"]
}
```

`tickets` est ordonné : c'est la séquence **interne** à la voie. `apres` porte la
dépendance **entre** vagues. Une voie sans `tickets` mais avec `etapes` est une entrée
non-ticket (D12).

### Gabarit du rendu

Même structure pour la page et pour tout affichage de contrôle ; la page en est la
seule sortie complète (D5).

```
◆ SUIVI — menu + bandes cast-rate         whereismycard · main 3726cfef · 06/09 08:14
  depuis le dernier point : PARTNER-12 → merged · ANALYTICS-13 et PRICE-16 ouverts

  ███████░░░░░░░░░░░░░  3 / 9 tickets      V1 ▓░░  V2 ░░  V3 ░░░

MAINTENANT ─ 3 voies parallèles, fichiers disjoints deux à deux
  ┌ V1-a  calibration deux passes  ← TOI, hors-ligne  ○  le goulot : débloque toute V2
  ├ V1-b  PRECON-06                                   ▶  conv « Précons », il y a 12 min
  └ V1-c  NAV-13                                      ○  libre

PUIS
  ┌ V2-a  ANALYTICS-13 ──→ ANALYTICS-10   après V1-a       ○
  ├ V2-b  SEO-53                          après V1-a       ○
  └ V3    NAV-17 ──→ NAV-18 ──→ NAV-04    après V1-b+V1-c  ○

FAIT
  ✔ NAV-16 ──→ SEO-54     quick wins, 04/09
  ✔ PARTNER-12            merged il y a 2 min

HORS VAGUES   GROWTH-15 · PRICE-16 (non urgent) · ANALYTICS-12 ⚠ prémisse fausse

⚠ GESTE HUMAIN   POST /api/admin/recompute-cast-rate-all — personne ne peut le faire à ta place

  ○ pas commencé   ▶ en cours   ✔ fait          Rien n'a été modifié.
```

Une voie est **finie** quand tous ses tickets sont `merged` ou `shipped` sur `main` ;
**en cours** quand une conversation lui est rattachée ou qu'un de ses tickets est `wip` ;
**pas commencée** sinon. Une voie non-ticket n'est jamais dérivée comme finie : elle
reste au marqueur « pas commencé » jusqu'à ce que l'utilisateur le dise.

### Régimes à traiter

Le skill doit dire ce qu'il fait de **chacun** :

| Régime | Comportement attendu |
|---|---|
| `/suivi` sans plan existant pour ce dépôt | dit qu'aucun plan n'existe, propose `init`, n'en crée pas |
| plusieurs plans dans `.claude/suivi/` | les liste et demande lequel, ne devine pas |
| dépôt hôte sans `backlog.json` | l'état des tickets est indisponible : le skill le dit et rend le plan sans les états, plutôt que d'inventer |
| ticket du plan absent de `main` | signalé en dérive (D10), pas retiré |
| ticket nouveau rattachable au sujet | signalé avec son commit d'origine (D10), pas inséré |
| conversation non rattachable à une voie | listée à part, avec la proposition de renommer la session |
| `main` déjà à jour | le `pull` est un no-op ; le rendu est régénéré quand même |
| session non surveillée, ou titre posé par l'utilisateur | le renommage D11 peut être refusé ou demander approbation : le skill continue sans échouer |

## Portée

Fermée. Un seul livrable fonctionnel : **créer `commands/suivi.md`** dans
`claude-config` (`~/.claude`), portant les décisions D1–D12, les deux gabarits et la
table des régimes ci-dessus.

Le fichier entre par sa seule création dans le périmètre de
`__tests__/commands-shape-coherence.test.js` — qui scanne `commands/**/*.md` — et doit
donc satisfaire ses gardes existantes :

- **F1** — aucun placeholder positionnel (un caractère dollar immédiatement suivi d'un
  chiffre) nulle part dans le fichier ;
- **F2** — tout bloc de code `bash` est syntaxiquement valide ;
- **R1** — aucun placeholder nu en fin de ligne dans un bloc de code `bash` : il reste
  quoté ;
- **F3** — tout placeholder de substitution utilisé est déclaré dans une section
  « Substitutions », et toute substitution déclarée est utilisée ailleurs ;
- **D2 (SKILL-07/08)** — aucun binaire invoqué sur un chemin en tilde : la forme
  portable est `"$HOME/…"`. `cd` sur un chemin en tilde nu reste vert.

Constatable avant d'écrire :

```bash
cd "$HOME/.claude" && grep -nE "^[[:space:]]*(describe|it)\(" __tests__/commands-shape-coherence.test.js
```

Un second fichier est livré dans le même commit, au titre de la § Tests :
`__tests__/suivi-shape-coherence.test.js`.

**Aucun index de skills n'est à mettre à jour** : les skills sont auto-découverts.
Constaté — aucun fichier du dépôt hors `specs/` n'énumère les skills existants :

```bash
cd "$HOME/.claude" && grep -rln "worktree-clean" --include='*.md' --include='*.mjs' --include='*.ts' . | grep -v "^./specs/" | grep -v node_modules
```

(rend `commands/worktree-clean.md`, c'est-à-dire le skill lui-même, plus deux fichiers
de mémoire — aucun index.)

### Ce que le skill écrit à l'exécution

Hors livrable, mais à spécifier dans le skill : dans le dépôt hôte,
`.claude/suivi/<sujet>.json`, `.claude/suivi/<sujet>.html` et `.claude/suivi/.gitignore`.
Le skill ne modifie **aucun** fichier suivi par git dans le dépôt hôte — ni le
`.gitignore` du projet, ni `backlog.json`, ni une spec.

## Hors-scope

- **Aucun verbe ajouté au CLI `backlog`**, aucun code dans `backlog-cli`. `backlog.json`
  est déjà l'artefact lisible (`id`, `status`, `title`, `priority`, `scope`, `file`,
  `exec`) ; le skill le lit directement.
- **Aucun champ ajouté au frontmatter des tickets** — en particulier pas de `wave:`.
  Le regroupement en vagues est du pilotage jetable, pas une donnée de ticket (D8).
- **Aucun Artifact publié** (D6).
- **Aucune métrique, aucun graphe, aucune vélocité.** La page est le gabarit ci-dessus
  en plus lisible, rien de plus.
- **Aucun rafraîchissement autonome de l'état.** La page ne se met pas à jour toute
  seule : elle recharge un fichier qui ne change qu'à l'appel du skill (D7). Brancher
  `/loop` dessus n'est pas dans ce ticket.
- **Aucune modification du backlog** : le skill ne mature, ne crée et ne `set` rien (D10).
- **Aucun groupe de barre latérale.** Les outils `ccd_sidebar` (`create_group`,
  `move_sessions`) auraient porté les vagues nativement, mais ils ne sont pas exposés :
  une recherche d'outil sur ces noms ne rend que `list_sessions`. Ne pas les prescrire.

## Tests

Nouveau fichier `__tests__/suivi-shape-coherence.test.js`, livré dans le même commit que
`commands/suivi.md`. Conformément à la convention du dépôt (visible en tête de
`__tests__/commands-shape-coherence.test.js`), **chaque test documente en commentaire la
mutation qui doit le faire échouer**, et le rapport final du ticket liste les mutations
réellement appliquées, le rouge constaté et le retour au vert.

Dans les cas ci-dessous, « le skill » désigne le fichier `commands/suivi.md`.

- **S1 — les deux modes sont déclarés.** Le skill décrit une étape d'initialisation et
  une étape de mise à jour, et cite `--replan`.
  *Mutation témoin* : retirer la mention de `--replan` → rouge.

- **S2 — le plan n'est pas rendu dans le terminal (D5).** Le skill porte une consigne
  explicite de ne pas afficher le plan dans le fil, et cite le chemin de la page comme
  sortie.
  *Mutation témoin* : remplacer cette consigne par une instruction d'afficher le plan
  → rouge.

- **S3 — le `.gitignore` auto-suffisant est prescrit (D8).** Le skill cite l'écriture de
  `.claude/suivi/.gitignore` et son contenu.
  *Mutation témoin* : remplacer ce chemin par le `.gitignore` du dépôt hôte → rouge.

- **S4 — l'état se lit dans le checkout `main` (D9).** Le skill cite `git worktree list`
  et porte une interdiction explicite de lire l'état depuis le worktree courant.
  *Mutation témoin* : retirer l'interdiction → rouge.

- **S5 — le gabarit du plan ne porte aucun statut (D1).** Les clés du bloc JSON
  d'exemple du skill sont exactement l'ensemble décidé au § Décision, et aucune n'est un
  statut de ticket (`status`, `statut`, `etat`, `state`, `done`, `fait`).
  *Mutation témoin* : ajouter une clé `status` à une voie de l'exemple → rouge.

- **S6 — le skill ne mute pas le backlog (D10).** Le skill ne contient aucune invocation
  des verbes mutateurs du CLI (`new`, `mature`, `set`, `hook`) dans un bloc de code
  `bash`.
  *Mutation témoin* : ajouter un bloc bash appelant `set` → rouge.

- **S7 — les régimes sont tous traités.** Le skill cite chacun des huit régimes de la
  table du § Décision.
  *Mutation témoin* : retirer le régime « dépôt hôte sans `backlog.json` » → rouge.

- **S8 — le renommage porte sa réserve (D11).** Le skill cite `set_session_title`, la
  forme du titre et la réserve d'approbation.
  *Mutation témoin* : retirer la réserve → rouge.

**Non-régression.** `__tests__/commands-shape-coherence.test.js` reste vert : ses gardes
F1, F2, R1, F3 et D2 s'appliquent désormais **aussi** à `commands/suivi.md`, qui est un
fichier de plus dans son balayage — c'est un élargissement de son périmètre, pas une
modification du test. Aucun autre test du dépôt ne lit `commands/suivi.md`,
`specs/skill-118.md` ni `.claude/suivi/` : ce ticket n'invalide donc aucun test existant,
et aucun n'est à amender.

## Vérification

Depuis le worktree du ticket, dans `claude-config`.

**Préalable — `node_modules`.** Les worktrees de ce dépôt vivent en
`<home>/claude-config-wt/<nom>`, hors de son arborescence, et `node_modules/` y est
gitignoré : `npm install` dans le worktree est un préalable réel, pas un no-op.
Constater d'abord, installer seulement si la résolution échoue :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

Puis la suite complète :

```bash
npm test
```

Le `package.json` de `claude-config` n'expose qu'un seul script, `test` — constatable
par :

```bash
node -e "console.log(Object.keys(require('./package.json').scripts).join(' '))"
```

Il n'y a donc ni build ni lint à lancer ici.

Enfin, contrôle manuel du livrable :

```bash
ls commands/suivi.md
```
