---
id: SKILL-33
title: Committer la sortie du self-update backlog (bundle + README) dans claude-config
type: ticket
status: shipped
priority: must
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-20
---

# SKILL-33

## Problème

Ouvert en E2 pendant la revue de SKILL-27 (finding 1). Le défaut est **antérieur** à
ce ticket et existerait à l'identique s'il n'avait jamais été livré : SKILL-27 n'a
fait que le rendre visible, en alignant la documentation sur l'outil qui tourne
réellement sur cette machine.

**Le bundle de backlog versionné dans `claude-config` n'est pas celui qui
s'exécute.** Constaté le 2026-08-20 :

| | `EXEC_EFFORTS` | `LEGACY_EFFORT_ALIASES` |
|---|---|---|
| `tools/backlog/backlog.mjs` **commité** (`main` et branches) | `["none","think","think-hard","ultrathink"]` | absent |
| `$HOME/.claude/tools/backlog/backlog.mjs` **sur disque** | `["low","medium","high","xhigh","max"]` | présent |

`git -C "$HOME/.claude" status --porcelain -- tools/backlog/` rend :

```
 M tools/backlog/README.md
 M tools/backlog/backlog.mjs
```

Autrement dit, la sortie du `self-update` qui a installé BLG-01 vit **uniquement
dans le working tree du checkout principal**, et n'a jamais été commitée. Trois
conséquences :

1. **Sur un checkout propre** (nouvelle machine, clone frais, ou simple
   `git checkout -- tools/backlog/`), l'outil rejette les cinq valeurs d'effort que
   `commands/backlog.md:49` prescrit désormais : le `z.enum(EXEC_EFFORTS)` ancien
   refuse `high`, et aucune maturation n'est possible via le skill `/backlog`.
2. **Cul-de-sac symétrique** : le seul vocabulaire que ce bundle sait écrire
   (`think-hard`) est exactement celui sur lequel l'Étape 2 de
   `commands/sdd-run-ticket.md` ordonne maintenant de **stopper**. L'outil du dépôt
   ne peut écrire que ce que le skill du dépôt refuse de lancer.
3. **Message de stop trompeur** : un ticket maturé de bonne foi par ce bundle-là
   arrive à l'Étape 2 avec `effort: think-hard` et se fait accuser d'être un
   frontmatter « édité à la main ».

`tools/backlog/README.md:22` publie de son côté `--effort think-hard` comme exemple
d'usage, en contradiction avec `commands/backlog.md:49` du même dépôt. Ce README est
un fichier **généré** (réécrit par `self-update` depuis `ADOPTION_README`) : il ne se
corrige pas à la main, il se régénère — raison de plus pour que la correction soit
« lancer `self-update` puis commiter », et non une retouche.

Aucun test ne voit ce couple : `F4` de `commands-shape-coherence.test.js` ne compare
que des `.md` entre eux, et le `EFFORTS_OFFICIELS` de la famille `L1` (SKILL-27) est
déclaré en dur — délibérément, pour ne pas se valider contre le fichier qu'il
contrôle.

## Deuxième instance, même cause

Découverte en exécutant `backlog new SKILL-33` : `specs/skill-20.md` existe dans
`$HOME/.claude/specs/` mais **n'est dans aucun commit** (`git log --all --
specs/skill-20.md` rend vide). Le `snapshot` régénéré depuis un worktree forké de
`main` retire donc légitimement SKILL-20 de `backlog.json` et de `specs/backlog.md` :
sa donnée source n'y existe pas. SKILL-20 est pourtant cité par le `CLAUDE.md`
global (« le scan cross-projet est SKILL-20, v2 »).

C'est le **même problème** que ci-dessus, sur un autre artefact : des fichiers qui
n'existent que dans le working tree du checkout live. Tant qu'ils n'y sont pas
commités, tout `snapshot` lancé ailleurs les efface de la vue, et tout clone frais
les ignore.

## Décision

Trois gestes, dans cet ordre — et le premier s'exécute **depuis un autre dépôt**.

1. **Régénérer**, depuis `backlog-cli` :
   ```bash
   cd ~/backlog-cli && npm run backlog:install
   ```
   Ce script chaîne `backlog:build` (esbuild : `lib/backlog/*.ts` →
   `dist-backlog/backlog.mjs`) puis `node dist-backlog/backlog.mjs self-update`.
   `cmdSelfUpdate` (`lib/backlog/cli.ts:670-698`) écrit **exactement deux** fichiers
   et aucun autre : `tools/backlog/backlog.mjs` (copie du bundle) et
   `tools/backlog/README.md` (réécrit depuis la constante `ADOPTION_README` de
   `lib/backlog/adoption-readme.ts`). La destination par défaut est
   `$HOME/.claude/tools/backlog/` — le checkout **live**, pas le worktree ; le
   drapeau `--dest` existe pour viser ailleurs.
2. **Commiter** ces deux fichiers dans `claude-config`.
3. **Figer la fin de ligne** de `tools/backlog/` dans `.gitattributes` (§ Portée
   pour la justification).

Ni le bundle ni le README ne s'éditent à la main : ce sont des **artefacts
générés**. La correction est donc « régénérer puis commiter », jamais une retouche —
une retouche serait écrasée au prochain `self-update`, exactement comme une retouche
de `backlog.json` l'est au prochain `snapshot`.

### Ce commit ne déplace pas le runtime

Mesuré le 2026-08-20 : un `backlog:build` frais depuis `backlog-cli` à `39dc8d5`
(son `main`) rend un bundle **identique octet pour octet** à celui déjà installé —
`sha256 85bfb6aa…d16311` des deux côtés. L'`install` est donc **idempotent en
contenu** : il ne fabrique rien de neuf, il rend seulement *reproductible* ce qui est
déjà sur le disque, et prouve au passage que ce disque correspond bien à un état
commité de `backlog-cli`. Le ticket met **git** en cohérence avec le runtime ; il ne
touche pas au runtime. Risque d'exécution : nul.

Delta re-mesuré le même jour (`git -C ~/.claude diff --numstat -- tools/backlog/`) :

```
1	1	tools/backlog/README.md
33	9	tools/backlog/backlog.mjs
```

soit 42 lignes touchées dans le bundle et 2 dans le README.

### Deuxième instance — déjà éteinte, rien à faire

`specs/skill-20.md` a été commité entre-temps :
`e445755 chore(backlog): spec SKILL-20 (source manquante du backlog)`. `SKILL-20`
figure aujourd'hui dans `backlog.json` **et** dans `specs/backlog.md`. Vérifié :
`git log --all --oneline -- specs/skill-20.md` rend ce commit, là où il rendait vide
à l'ouverture du ticket. La section « Deuxième instance » reste au dossier comme
trace du diagnostic — elle ne porte plus de travail.

### Le verrou anti-récidive n'est pas ici

La piste ouverte à l'ouverture du ticket (« un test qui épingle
`commands/backlog.md:49` contre le `EXEC_EFFORTS` du bundle **commité** ») est la
bonne, mais elle porte un numéro : **SKILL-35**, ouvert pour ça. L'ordre est
contraint dans ce sens et pas l'autre — SKILL-35 serait **rouge à sa naissance** s'il
passait avant, puisqu'il compare précisément les deux fichiers que ce ticket-ci met
en cohérence.

## Portée

**Deux dépôts, deux rôles.**

`~/backlog-cli` — **rien n'y est modifié**. On y lance une commande ; sa seule
écriture est `dist-backlog/backlog.mjs`, gitignoré. Aucun commit de ce côté, aucune
modification de `lib/`, de ses tests ou de sa version.

`~/.claude` (claude-config) — trois fichiers :

| Fichier | Nature | Geste |
|---|---|---|
| `tools/backlog/backlog.mjs` | généré (esbuild) | commité tel que régénéré |
| `tools/backlog/README.md` | généré (`ADOPTION_README`) | commité tel que régénéré |
| `.gitattributes` | source | +1 ligne, + son commentaire justificatif |

**Commit scopé, obligatoire.** `$HOME/.claude` est un checkout **vivant** qui porte
en permanence des modifications étrangères au ticket (`settings.json`,
`scheduled-tasks/`). Tout `git add -A` les embarquerait. `--only` sur les chemins
nommés, jamais autre chose ; ni `stash` ni `clean`.

### Pourquoi `.gitattributes` entre dans ce ticket

Tranché, pas subi. Le repo est en `core.autocrlf=true` et `tools/backlog/*` ne porte
**aucun** attribut de fin de ligne, alors que ses deux voisins de `tools/` sont gelés
en LF : `tools/sdd/preflight.mjs` (SKILL-14) et `tools/agent-defs/generate.mjs`
(SKILL-22) — tous deux pour la même raison, un `.mjs` en CRLF fait rapporter à Vitest
une fausse `SyntaxError` à l'import ESM (vérifié en réel sous SKILL-14).

État constaté : `git ls-files --eol` rend `i/lf w/lf` sur les deux fichiers, et
**aucun test n'importe le bundle**. Le défaut est donc **latent**, pas cassé — mais on
le gèle ici, pour deux raisons propres à ce ticket :

- l'invariant qu'il établit est une **égalité octet pour octet** entre le bundle qui
  s'exécute et le bundle commité ; c'est exactement ce qu'un checkout `autocrlf`
  casserait, puisque `self-update` écrit du LF là où le checkout rendrait du CRLF ;
- SKILL-35 va garder cet invariant par un test. Poser l'attribut **après** lui, ce
  serait livrer un test vert sur cette machine et rouge sur un clone frais.

Glob (`tools/backlog/*`) et non chemins nommés, en reprenant la leçon déjà écrite
dans `.gitattributes` pour `prompts/*.md` (SKILL-25) : un fichier ajouté ensuite dans
ce dossier est couvert sans action. Coût de churn : **nul** — l'index est déjà en LF,
l'attribut ne renormalise rien.

## Hors-scope

- **SKILL-35** — le test « bundle exécuté ↔ bundle commité ». C'est le verrou
  anti-récidive ; il dépend de ce ticket et ne se code pas ici.
- **Toute modification de `backlog-cli`** — `lib/`, tests, version. Ce ticket
  transporte le bundle tel que le `main` de `backlog-cli` le produit aujourd'hui ; il
  ne l'améliore pas.
- **`commands/backlog.md` et `commands/sdd-run-ticket.md`** — livrés par SKILL-27 et
  déjà justes. Le défaut n'est pas dans la doc, il est dans l'artefact commité.
- **`settings.json`, `scheduled-tasks/`** — modifications vivantes du checkout,
  étrangères au ticket. Ne pas les commiter, ne pas les stasher, ne pas les nettoyer.
- **`specs/skill-20.md`** — déjà commité (cf. Décision).

## Tests

**Aucun test unitaire n'est ajouté par ce ticket, et c'est délibéré.** Le point mérite
d'être écrit plutôt que constaté en creux.

Le livrable est un **commit d'artefacts générés** : il n'y a aucune fonction de ce
dépôt à exercer. Le seul test qui aurait du sens — « le bundle commité est-il celui
qui s'exécute ? » — est exactement **SKILL-35**, ouvert pour ça et bloqué derrière ce
ticket.

L'entrée `.gitattributes` ne se teste pas davantage : ce dépôt n'a **aucun** précédent
de test sur `git check-attr`. Les entrées existantes (SKILL-14, SKILL-22, SKILL-23,
SKILL-25) sont posées avec un commentaire justificatif et laissées non-gardées, les
tests concernés normalisant les fins de ligne **à la lecture**
(`__tests__/agent-defs-coherence.test.js:11`,
`__tests__/skill-size-ceiling-coherence.test.js:59`). Inventer ici un `check-attr` isolé serait
une divergence de convention sans demandeur.

Reste donc une seule exigence côté tests : **la suite existante ne bouge pas.**

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence
(`<home>/claude-config-wt/<nom>`) et gitignore `node_modules/` : `npm install` y est
un préalable **explicite** à `npm test`, pas un no-op comme sur un worktree imbriqué.

## Vérification

Dans cet ordre, après `install` + commit :

1. **Le bundle commité parle le vocabulaire officiel** :
   ```bash
   git -C ~/.claude show HEAD:tools/backlog/backlog.mjs | grep 'EXEC_EFFORTS ='
   ```
   attendu : `EXEC_EFFORTS = ["low", "medium", "high", "xhigh", "max"];` — et non
   `["none", "think", "think-hard", "ultrathink"]`.

2. **Plus rien ne pend** :
   ```bash
   git -C ~/.claude status --porcelain -- tools/backlog/
   ```
   attendu : **vide**.

3. **Commité == exécuté, octet pour octet** :
   ```bash
   git -C ~/.claude show HEAD:tools/backlog/backlog.mjs | sha256sum
   sha256sum ~/.claude/tools/backlog/backlog.mjs
   ```
   attendu : deux sommes égales. C'est l'invariant que SKILL-35 automatisera.

4. **Le README commité ne contredit plus le skill** :
   ```bash
   git -C ~/.claude show HEAD:tools/backlog/README.md | grep -- '--effort'
   ```
   attendu : `--effort high`, jamais `--effort think-hard`.

5. **L'attribut de fin de ligne est actif** :
   ```bash
   git -C ~/.claude check-attr text eol -- tools/backlog/backlog.mjs tools/backlog/README.md
   ```
   attendu : `text: set` et `eol: lf` sur les deux.

6. **Le commit est scopé** : `git -C ~/.claude show --stat HEAD` ne liste que
   `.gitattributes`, `tools/backlog/backlog.mjs` et `tools/backlog/README.md`.
   `settings.json` et `scheduled-tasks/` restent modifiés / non-suivis.

7. **La suite ne bouge pas** : `npm test` vert dans le worktree.

### Point d'attention à l'intégration (anticipé, pas résolu ici)

Le fast-forward de `/send` (`git -C ~/.claude merge <branche> --ff-only`) porte sur un
checkout dont `tools/backlog/backlog.mjs` et `README.md` sont **modifiés dans le
working tree** — précisément les fichiers que le commit fait bouger. Git refuse ce cas
(« local changes would be overwritten »), même quand le contenu du working tree est
déjà **identique** à celui qui arrive : sa comparaison porte sur l'index, pas sur le
résultat.

Ce n'est pas un défaut du ticket, c'est la conséquence mécanique du fait que la sortie
du `self-update` vit dans le checkout live. La résolution — restaurer ces deux chemins
depuis `HEAD` avant le fast-forward, aller-retour de contenu nul puisque le commit
réécrit aussitôt les mêmes octets — **n'est pas prise à l'initiative de l'agent** :
elle se demande. Le `stash` et le `clean` restent interdits sur ce checkout.

## Escalade E1/E3 — `--model haiku` : la divergence symétrique, non tranchée ici
→ Traitée par SKILL-41 (2026-08-24).

Remontée par la gate de revue (finding 2 sur 3, par les **trois** relecteurs),
escaladée en E1 par l'implémenteur. Elle demande un arbitrage de **portée**, pas
une correction.

**Le constat.** Le bundle que ce ticket commite refuse `--model haiku` :
`EXEC_MODELS` y vaut `["fable", "opus", "sonnet"]`, et `cmdMature`
(`tools/backlog/backlog.mjs:16443`) rejette explicitement `haiku` avant toute autre
validation. Or `commands/backlog.md:49` prescrit toujours
`--model <fable|opus|sonnet|haiku>`. Sur un clone frais, la commande documentée par
le dépôt échoue à cause d'un artefact commité par le même dépôt.

C'est **exactement** le cul-de-sac décrit au § Problème — « l'outil du dépôt ne peut
écrire que ce que le skill du dépôt refuse » — reproduit sur l'autre axe du triplet.
Le § Hors-scope de cette spec dit « `commands/backlog.md` … déjà juste » : c'est vrai
sur `effort`, **faux sur `model`**.

**Ce ticket ne crée pas le défaut, il le rend visible.** Même mécanique qu'au
§ Problème : l'outil qui tourne refuse déjà `haiku` ; seul git l'ignorait. Committer
met git d'accord avec le runtime — et découvre au passage que la doc, elle, ne l'est
pas.

### Pourquoi ça ne se répare pas ici : les deux chemins sont fermés

- **Retirer `haiku` de `commands/backlog.md:49` casserait un test vert** (E3).
  `__tests__/commands-shape-coherence.test.js:557` (famille F4) verrouille l'égalité
  **stricte** entre ce `--model` et le `model ∈ {…}` de
  `commands/sdd-run-ticket.md:224`.
- **Modifier `backlog-cli` pour réadmettre `haiku`** est Hors-scope de ce ticket, et
  irait contre BLG-01, qui a retiré `haiku` délibérément.

### Le fond : F4 verrouille une égalité qui a cessé d'être vraie

C'est la partie qui dépasse une retouche de ligne, et la raison pour laquelle
l'arbitrage revient à l'utilisateur.

Les deux lignes que F4 égalise ne parlent plus de la même chose :

| Ligne | Ce qu'elle énumère | `haiku` doit-il y figurer ? |
|---|---|---|
| `commands/backlog.md:49` (`--model <…>`) | ce que l'outil accepte d'**écrire** à une maturation neuve | **non** — `cmdMature` le refuse |
| `commands/sdd-run-ticket.md:224` (`model ∈ {…}`) | ce que l'Étape 2 accepte de **lire** dans un frontmatter | **oui** — `READ_TOLERANT_MODELS` : un ticket historique `model: haiku` doit rester lançable |

Depuis BLG-01, écriture et lecture ont des énumérés **légitimement différents**.
L'invariant de F4 (« les deux listes sont identiques ») était vrai avant, et ne l'est
plus. Corriger la doc sans toucher au test est donc impossible **par construction** :
ce n'est pas un test qui rattrape une doc périmée, c'est un test dont la prémisse a
expiré.

À noter : le test lui-même documente sa mutation D3 comme portant sur `haiku`. La
famille F4 est donc à reprendre en connaissance de cause, pas à assouplir en
passant — son autre moitié (`effort ∈ {…}`) reste, elle, parfaitement fondée.

### Ce n'est pas une découverte neuve

`specs/skill-27.md:227-232` avait déjà inventorié le point — « Le `--model` et sa
valeur `haiku`, **périmés** … elle mérite son ticket. À proposer à l'utilisateur » —
et la proposition n'a jamais été faite. Aucun ticket ouvert ne le couvre : SKILL-34
(relecteurs parallèles), SKILL-35 (verrou bundle exécuté ↔ commité), SKILL-36 (MSYS),
SKILL-37 (règle du triplet dans le `CLAUDE.md`), SKILL-38 (README généré).

### Arbitrage demandé

Ouvrir un `SKILL-NN` qui reprend **d'un seul geste** les trois pièces couplées —
`commands/backlog.md:49`, la ligne `model ∈ {…}` de `commands/sdd-run-ticket.md`, et
la forme de F4 (qui doit cesser d'exiger l'égalité sur `model` tout en la gardant sur
`effort`) — ou trancher autrement. La décision n'appartient ni à l'implémenteur ni à
l'orchestrateur.
