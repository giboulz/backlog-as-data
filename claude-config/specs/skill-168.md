---
id: SKILL-168
title: Hooks backlog : lire le chemin réel d'une spec dans backlog.json au lieu de présumer specs/<id>.md
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-10
---

# SKILL-168

## Symptôme

À l'étape 4.0 de `/deploy`, le `git add` du bloc « statut `ship` » échoue :

```
fatal: pathspec 'specs/cockpit-43.md' did not match any files
```

Le hook `backlog hook ship` a pourtant **déjà** muté les specs sur disque : les
tickets sont passés `merged → shipped` dans leur frontmatter, mais rien n'est
stagé ni committé. Le `||` du bloc ne rattrape pas : `git add` sort non-zéro, et
l'étape se termine en laissant le dépôt sale. Sans reprise à la main, les
transitions ne partent pas dans le push — le backlog distant reste en `merged`
alors que le code est en prod.

Constaté deux fois sur `cockpitLean- Risque` : le 2026-09-08 (10 tickets,
INFRA-07 + COCKPIT-43..49/53/54) et le 2026-10-09 (12 tickets, COCKPIT-50..71).
Reproductible à chaque `/deploy` de ce projet.

Le même défaut existe aux hooks `start` et `merge`, mais il y est **absorbé en
silence** : sur cockpit, les commits `chore(backlog): start COCKPIT-68` et
`chore(backlog): merge` du 2026-10-09 contiennent bien
`specs/cockpit/cockpit-68.md` — l'agent a donc réécrit le chemin à la main,
sans qu'aucun texte ne le lui dise. Constatable par :

```bash
cd "$HOME/cockpitLean- Risque" && git show --stat 0ea9e98 80173d8
```

## Cause racine

Les blocs de commit des hooks dérivent le chemin d'une spec par concaténation,
en présumant un `specs/` **plat** et un nom de fichier égal à l'id :

```bash
PATHS="$PATHS specs/$(printf '%s' "$id" | tr '[:upper:]' '[:lower:]').md"
```

Deux présomptions, toutes deux fausses sur cockpit :

- **le dossier** — cockpit range ses specs en sous-dossiers de scope
  (`specs/cockpit/`, `specs/risque/`, `specs/gate0/`, `specs/archive/cockpit/`) ;
- **le nom** — une partie porte un suffixe (`specs/cockpit/cockpit-01-socle.md`).
  Une recherche du fichier `<id>.md` en profondeur ne le trouverait pas non plus.

Or l'outil backlog, lui, ne présume ni l'un ni l'autre : `discoverTickets`
parcourt `specs/` en récursif et filtre sur le frontmatter `type: ticket`
(backlog-cli, `lib/backlog/ticket-frontmatter.ts`), et le snapshot enregistre
le **chemin réel** de chaque ticket dans `backlog.json`, champ `file`. Les skills
sont seuls à présumer la forme plate.

État constaté le 2026-10-10 sur les projets dotés d'un `backlog.json` (cockpit
est le seul à ranger ses specs hors de la forme plate — d'où un bug qui ne s'est
jamais vu ailleurs) :

```bash
cd "<projet>" && node -e "for (const t of require('./backlog.json').tickets) console.log(t.file)" | grep -v '^specs/[^/]*$'
```

## Correction attendue

Lire le chemin au lieu de le calculer, dans **les cinq** blocs qui le calculent
(§ Portée), et ne plus laisser un échec de staging terminer le bloc en silence :

1. Le chemin de la spec d'un id se lit dans le champ `file` de l'entrée de
   `backlog.json` dont l'`id` est égal à l'id — `backlog.json` vient d'être
   régénéré par le hook qui précède (`hook start|merge|ship`, `set`), dans le
   même checkout : c'est l'outil qui dit où vit la spec, pas une convention de
   rangement recopiée dans chaque skill. Ce choix est arrêté : pas de recherche
   en profondeur (elle rate les noms suffixés), pas de nouveau verbe de CLI
   (un second dépôt à livrer pour un champ déjà publié).
2. Un id **sans** entrée dans `backlog.json` est **dit** — une ligne
   d'avertissement qui le nomme — et sa spec n'entre pas dans `PATHS`. Les
   autres ids du lot sont commités normalement.
3. Après le commit, les chemins de `PATHS` encore modifiés sont **listés**
   (même geste que le rollback `unstart`, qui le fait déjà), au lieu de laisser
   un `add` ou un `commit` en échec finir sans trace.

Contrainte préservée — c'est elle qui a motivé la forme actuelle : le commit
reste **scopé aux chemins nommés** (`git add -- …` + `git commit --only`). Le
checkout `main` est partagé entre 10-15 sessions, et un `git add specs/` en
bloc ramasserait la spec en cours d'une session voisine (vécu le 17/07/2026).
Élargir le pathspec serait une régression.

Tolérance INFRA-11 préservée : aucun de ces blocs ne fait échouer le skill qui
le porte. « Ne pas bloquer » n'est pas « ne rien dire » : les deux
avertissements ci-dessus s'impriment, l'étape continue.

## Portée

Les cinq porteurs — constatés par :

```bash
cd "$HOME/.claude" && git grep -n "tr '\[:upper:\]' '\[:lower:\]'" -- commands
```

| # | Fichier | Bloc | Id(s) |
|---|---|---|---|
| 1 | `commands/sdd-run-ticket.md` | Étape 5.5, `hook start` | `<TICKET-ID>` |
| 2 | `commands/sdd-run-ticket.md` | rollback `unstart` (`set status=todo`) | `<TICKET-ID>` |
| 3 | `commands/send.md` | Étape 4.5, `hook merge` | boucle sur la sortie du hook |
| 4 | `commands/send.md` | `hook ship` (mode `none`/`push`) | boucle sur la sortie du hook |
| 5 | `commands/deploy.md` | Étape 4.0, `hook ship` | boucle sur la sortie du hook |

Dans chacun :

- **La ligne de concaténation est remplacée** par une lecture de `backlog.json`,
  exécutée **dans le checkout où le hook vient d'écrire** (`$MAIN` en 1-2,
  `<chemin_main>` en 3-4, le répertoire courant en 5) — jamais le dépôt de la
  session. Forme de référence, à adapter au checkout et au placeholder de
  chaque bloc :

  ```bash
  F="$( cd "<checkout>" && node -e "const t=require('./backlog.json').tickets.find((x)=>x.id===process.argv[1]);if(t)console.log(t.file)" "<id>" )"
  ```

  `process.argv[1]` est bien le premier argument utilisateur sous `node -e`
  (constatable : `node -e "console.log(process.argv)" X` rend `[ node, 'X' ]`).
  ⛔ Aucun dollar suivi d'un chiffre (règle de `commands/sdd-run-ticket.md`,
  gardée par `__tests__/commands-shape-coherence.test.js`) — d'où `argv[1]` lu
  par `node`, jamais un paramètre positionnel du shell. Précédent de lecture
  du champ `file` : `commands/sdd-run-lot.md`, § Étape 2, point 2.
- **`F` vide** → une ligne `[backlog] ⚠️ <id> : aucune entrée dans backlog.json — spec non commitée`
  sur la sortie, et l'id n'ajoute rien à `PATHS`. En 1-2 (un seul id), `PATHS`
  garde `backlog.json` et `specs/backlog.md`.
- **Constat après commit** dans les blocs 1, 3, 4, 5 — le bloc 2 le porte déjà
  (`UNSTART NON COMMITE`) et n'est pas retouché sur ce point : lister
  `git -C "<checkout>" --no-optional-locks status --porcelain -- $PATHS` et,
  si non vide, l'imprimer sous une ligne qui dit que les transitions ne sont
  **pas** commitées. Le libellé de chaque bloc nomme son hook (`START`,
  `MERGE`, `SHIP`).
- Ce qui ne change pas, par bloc : la garde `[ -f "$TOOL" ]`, l'extraction des
  ids par `sed` sur la sortie du hook (3-5), l'ajout conditionnel de
  `specs/backlog.md`, `git add -- $PATHS`, `commit --only … -- $PATHS`, les
  messages de commit.

Tests existants touchés — chacun constaté par `git grep` sur la ligne citée :

- `__tests__/agent-refusal-rollback-coherence.test.js`, test 4 : son assertion
  `toContain("tr '[:upper:]' '[:lower:]').md")` fige la concaténation. Elle est
  **remplacée** par l'assertion que `PATHS` est alimenté par la lecture de
  `backlog.json` ; l'assertion « jamais `specs/` entier » reste.
- `__tests__/skill-size-ceiling-coherence.test.js` : `commands/sdd-run-ticket.md`
  pèse **exactement** `PLAFOND_SKILL` (116899 octets, constaté par
  `wc -c commands/sdd-run-ticket.md`). Les blocs 1 et 2 le font croître :
  `PLAFOND_SKILL` est **rehaussé** à la taille re-mesurée sur le fichier
  définitif, avec un paragraphe `Rehaussé le <date> (SKILL-168, …) : 116899 → N`
  qui dit ce qui est entré — format des paragraphes précédents, exigé par
  `__tests__/session-boundary-coherence.test.js`. Aucune autre alternative
  n'est retenue : scinder `sdd-run-ticket.md` est hors de ce ticket.
- `__tests__/desuivi-only-exception-coherence.test.js` fige la ligne
  `commit -q --only -m "chore(backlog): start <TICKET-ID>" -- $PATHS` : elle
  ne change pas, il doit rester vert sans retouche.

Fichier de test neuf, nommé d'après son sujet :
`__tests__/hook-spec-path-coherence.test.js`.

### Hors-scope

- **`new` qui écrit à plat** (`specs/<id>.md`, backlog-cli `lib/backlog/cli.ts`) :
  cockpit continue de créer ses specs en sous-dossier à la main. Décider si
  l'outil doit savoir le faire est un autre ticket, dans backlog-cli.
- **Le `CLAUDE.md` global** dit « le frontmatter des fichiers `specs/*.md` » :
  imprécis (l'outil lit en profondeur) mais sans effet sur ce bug ; non retouché.
- **Un chemin de spec contenant une espace** : `PATHS` est éclaté par le shell
  (`$PATHS` non quoté) dans les cinq blocs, avant comme après ce ticket. Aucun
  projet constaté n'en a (commande du § Cause racine).
- Aplatir cockpit : écarté à la maturation (≈ 170 fichiers déplacés, liens
  entre specs à réparer, aucun gain pour les autres projets).

## Tests

Dans `__tests__/hook-spec-path-coherence.test.js`, sur le contenu des fichiers
de `commands/`, chaque bloc extrait par une ancre littérale sur sa **ligne de
code** — `node "$TOOL" hook start`, `node "$TOOL" set "<TICKET-ID>" status=todo`,
`node "$TOOL" hook merge`, `node "$TOOL" hook ship` —, jamais sur la prose qui
nomme le hook (`hook ship` apparaît aussi en prose dans `send.md`), jusqu'à la
fermeture de son bloc de code :

1. **Aucun porteur de la concaténation** — sur `commands/*.md` entier, aucune
   ligne non commentée ne contient `tr '[:upper:]' '[:lower:]').md`.
   Mutation-témoin : rétablir la ligne dans `deploy.md` → rouge.
2. **Les cinq blocs lisent `backlog.json`** — chaque bloc extrait contient
   `require('./backlog.json')`, `.file` et `process.argv[1]`, et le `node -e`
   y est précédé d'un `cd` vers le checkout du bloc (`"$MAIN"`,
   `"<chemin_main>"`, ou aucun `cd` pour `deploy.md`). Exactement 5 blocs
   trouvés — le compte est une assertion, pour qu'un sixième porteur ajouté
   plus tard ou un bloc perdu rougisse.
3. **Id introuvable dit** — chaque bloc contient le message
   `aucune entrée dans backlog.json`.
4. **Constat après commit** — les blocs 1, 3, 4, 5 contiennent un
   `status --porcelain -- $PATHS` placé **après** leur ligne `commit`.
5. **Jamais `specs/` entier** — aucune affectation de `PATHS` dans les cinq
   blocs ne matche `specs/` suivi d'une espace, d'un guillemet ou d'une fin de
   ligne.
6. **Comportement du lecteur** — la commande `node -e` du test 2, extraite
   **telle quelle** de `deploy.md`, est exécutée dans un dossier temporaire
   portant un `backlog.json` à trois entrées (`specs/a-01.md`,
   `specs/cockpit/cockpit-43.md`, `specs/cockpit/cockpit-01-socle.md`) :
   chaque id rend son `file` exact ; un id absent rend une sortie vide et un
   exit 0 ; un id préfixe d'un autre (`COCKPIT-4` face à `COCKPIT-43`) rend
   vide — égalité stricte, pas sous-chaîne.

Ajustements des tests existants : voir § Portée (rollback test 4, plafond).

## Vérification

Depuis le worktree d'implémentation de `claude-config` (hors arborescence,
`node_modules/` gitignoré) :

```bash
npm install
npx vitest run __tests__/hook-spec-path-coherence.test.js __tests__/agent-refusal-rollback-coherence.test.js __tests__/skill-size-ceiling-coherence.test.js __tests__/session-boundary-coherence.test.js __tests__/desuivi-only-exception-coherence.test.js __tests__/commands-shape-coherence.test.js
npm test
```

Plus un contrôle de fumée, rejouable sans rien muter : la commande de lecture
recopiée depuis `commands/deploy.md`, lancée dans cockpit sur un id rangé en
sous-dossier, doit rendre son chemin réel :

```bash
cd "$HOME/cockpitLean- Risque" && node -e "const t=require('./backlog.json').tickets.find((x)=>x.id===process.argv[1]);if(t)console.log(t.file)" COCKPIT-43
```

Attendu : `specs/cockpit/cockpit-43.md`.
