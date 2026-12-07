---
id: SKILL-178
title: /mature : livrer la sonde de profondeur en script versionné, plus de RegExp réécrite dans un heredoc
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-10-18
---

# SKILL-178

## Problème

La sonde de profondeur d'escalade de `/mature` est prescrite en prose : le skill
donne le motif et prévient qu'il s'écrit « en littéral de regex, jamais en chaîne
passée à `new RegExp` » (`commands/mature.md`, § Étape 1, « Sonde d'origine et de
profondeur »). L'agent réécrit pourtant la sonde à chaque passe, dans un heredoc,
en `new RegExp('…\\(…')` : les antislashs se perdent à travers le shell, la sonde
rend « 0 porteur » en exit 0 pour des chaînes réelles de 2 sauts ou plus, et la
garde `## Inventaire` comme le plancher de dosage s'éteignent en silence.

Constaté par `/reflect` le 2026-10-18 — 22 occurrences (whereismycard surtout :
ROLES-16/17, DECK-PAGE-04, DECK-VIEW-41, PKG-43…), la dernière le jour même, alors
que l'avertissement est dans le skill. Voisins de la même famille (prose ou motif
passés par le shell) : sonde aveuglée par l'échappement quand l'id est interpolé
(2026-09-21), backquotes substituées dans `node -e` (n=2), `String.replace` avec `$`
qui corrompt une spec (2026-10-02).

Un avertissement en prose ne tient pas : la sonde doit être un **instrument livré**
(un script versionné que le skill appelle avec l'id en argument), pas un texte que
l'agent recompose.

## Décision

- **D1 — Un script livré : `tools/sdd/sonde-porteurs.mjs`.** Il porte toute la
  mécanique que le skill décrit aujourd'hui en prose : scan récursif de **tous**
  les `specs/**/*.md` (sans filtre, comme aujourd'hui), découpe des lignes
  tolérante CRLF, motif **ancré sur la ligne entière** date comprise, retrait
  préalable de la propre spec du ticket sondé (`soi`), marche à **deux sauts au
  plus**, id du porteur lu dans le champ `id:` de son **frontmatter** (jamais dans
  le nom de fichier), `<PROFONDEUR>` = **maximum** sur les branches.
- **D2 — Interface.** Le skill l'appelle par un chemin résolu par `homedir()`,
  comme `PREFLIGHT` (§ Étape 1 de `mature.md`), jamais par un chemin relatif — la
  sonde tourne contre un dépôt cible arbitraire :

  ```
  SONDE="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd','sonde-porteurs.mjs'))")"
  node "$SONDE" --root "<RACINE_CIBLE>" --ticket "<TICKET-ID>" [--ticket "<TICKET-ID>" …]
  ```

  stdout : un objet JSON indexé par id du lot,
  `{ "<ID>": { "saut1": [<chemins>], "saut2": { "<chemin saut1>": [<chemins>] }, "profondeur": 0 | 1 | "2+" } }`
  — `saut2` est **rangé par porteur du saut 1**, pour que la ligne `Profondeur`
  du bandeau rende chaque chaîne `… (saut 1) ← … (saut 2)`. Chemins absolus
  normalisés en barres obliques (même forme qu'`absoluteSpecPath` de
  `preflight resolve`).
- **D3 — Codes de sortie.** **0** sur une sonde menée à bien, y compris « aucun
  porteur ». **2** sur : argument manquant, drapeau inconnu, drapeau valué sans
  valeur, id syntaxiquement invalide (autre que lettres, chiffres et tirets),
  racine sans `specs/`, id du lot introuvable dans `specs/`. **3** sur un porteur
  du saut 1 dont le frontmatter n'a pas d'`id:` lisible (le saut 2 est
  impossible : sonde en échec, pas origine ordinaire). **Non nul** sur toute
  erreur de lecture. Le skill traite tout code non nul comme aujourd'hui : échec
  de sonde → le lot s'arrête.
- **D4 — Le motif est construit dans le script**, l'id échappé pour regex, jamais
  passé par un shell : c'est ce qui supprime le défaut. Le littéral d'écriture
  reste celui que le verbe `escalations close` du bundle grave
  (`tools/backlog/backlog.mjs`, `closeEscalation` : `→ Traitée par <ID> (<date>).`,
  accents échappés dans le bundle).
- **D5 — Frontmatter.** Le script réutilise `frontmatterOf` / `getKey` de
  `tools/sdd/preflight.mjs` (aujourd'hui non exportés : ce ticket les
  **exporte**) et retire les guillemets de la valeur d'`id:` (`id: "SKILL-105"`
  vaut `SKILL-105`). Le filtre `type: ticket` de `resolveTicket` ne sert qu'à
  **retrouver `soi`** (la spec d'un id sondé) ; il n'écarte **jamais** un fichier
  candidat porteur — la mesure reste celle d'aujourd'hui.
- **D6 — Ce qui reste dans le skill.** `commands/mature.md` garde le **contrat**
  (quand appeler la sonde, les deux issues ordinaire / traitant, qu'un échec de
  sonde n'est pas une origine ordinaire et **stoppe le lot**, que seuls les
  porteurs de `saut1` forment `<CHEMINS_SPECS_PORTEUSES>`, que la ligne
  `Profondeur` du bandeau affiche les deux sauts, les deux angles morts) et **un
  seul** bloc bash qui appelle le script. Il perd la mécanique : le bloc `node -e`,
  la justification « `node -e`, jamais `grep` », la prescription du littéral de
  regex, le détail de `soi`, de la découpe CRLF, de la lecture du frontmatter et du
  maximum — ils vivent désormais dans le script et ses tests.
- **D7 — Motifs.** `docs/mature.md` (motifs de la sonde) est mis à jour : un motif
  qui justifiait un détail désormais dans le script devient « porté par
  `tools/sdd/sonde-porteurs.mjs` » ou disparaît ; aucun motif ne justifie une
  prose qui n'existe plus.

## Portée

- `tools/sdd/sonde-porteurs.mjs` (neuf) — D1-D5. Même forme que `preflight.mjs` :
  fonctions exportées pures, `main(argv)` qui rend `{ code, stdout, stderr }` sans
  `process.exit`, garde `import.meta.url === pathToFileURL(process.argv[1]).href`
  pour l'exécution directe. Exports : `sonderSaut(root, id)` (porteurs directs
  d'un id, `soi` retiré), `sonderProfondeur(root, id)` (l'objet D2 d'un id), et
  `main(argv)`.
- `tools/sdd/preflight.mjs` — export de `frontmatterOf` et `getKey` (D5), sans
  changement de comportement.
- `commands/mature.md` — § Étape 1, sous-section « Sonde d'origine et de
  profondeur » : D6. Les renvois internes à la sonde (§ Substitutions
  `<CHEMIN_SPEC_PORTEUR>`, `<CHEMINS_SPECS_PORTEUSES>`, `<PROFONDEUR>` ; ligne
  `Profondeur` du bandeau ; Étape 5.5) sont **relus** et restent vrais.
- `steps/mature-inventaire.md` et `steps/mature-challenge.md` — leurs renvois à
  la sonde sont relus ; toute mention d'un détail de mécanique supprimé de
  `mature.md` est réécrite en renvoi au script.
- `docs/mature.md` — D7.
- `tools/sdd/points-d-arret.json` — les entrées ancrées sur la section
  `### Sonde d'origine et de profondeur` : mises à jour pour les locutions qui
  restent, retirées pour celles qui disparaissent.
- Tests (§ Tests).
- **Ordre du lot** : 177 → 178 → 179 → 180 → 181. SKILL-179 modifie juste après
  les mêmes fichiers (`mature.md` § Étape 1, `preflight.mjs`,
  `points-d-arret.json`, `mature-skill-coherence.test.js`,
  `sdd-preflight-coherence.test.js`) : il part de l'état que ce ticket laisse sur
  `main`.

## Hors-scope

- **Changer la sémantique de la sonde** : deux sauts au plus, ancrage, scan sans
  filtre, angles morts (porteur cross-repo, ticket du régime (d)) — inchangés. Ce
  ticket déplace un instrument, il n'en change pas la mesure.
- **Le scan cross-repo des porteurs** (angle mort 1) : reste écrit comme angle
  mort.
- Le bundle `tools/backlog/backlog.mjs` : artefact généré depuis `backlog-cli`,
  jamais édité ici.
- Les autres textes recomposés par l'agent dans un heredoc (prose de spec via
  `node -e`, `String.replace` avec `$`) : frictions de comportement, pas de ce
  skill.

## Tests

**Fichier neuf `__tests__/sonde-porteurs-coherence.test.js`** — import des
fonctions exportées et appel de `main(argv)` sur des fixtures `mkdtempSync` (style
de `sdd-preflight-coherence.test.js`) :

1. **SP1** profondeur 0 — aucun marqueur → `saut1: []`, `saut2: {}`, `profondeur: 0`.
2. **SP2** profondeur 1 — un porteur direct, lui-même sans porteur.
3. **SP3** profondeur 2+ — chaîne de trois ; la marche s'arrête au saut 2 (le
   troisième porteur n'apparaît nulle part).
4. **SP4** cas mixte — la propre spec du ticket porte un marqueur à son id :
   retirée, les autres restent.
5. **SP5** CRLF — un porteur à fins de ligne CRLF est trouvé.
6. **SP6** ancrage — un marqueur cité au milieu d'une phrase, ou sans date, n'est
   pas un porteur ; `SKILL-1` ne matche pas un marqueur `SKILL-15`.
7. **SP7** sous-dossier — un porteur rangé dans `specs/<sous-dossier>/` est trouvé.
8. **SP8** id du frontmatter — un porteur dont le nom de fichier ne correspond
   pas à son `id:` : le saut 2 sonde l'id du frontmatter ; `id: "X-1"` entre
   guillemets vaut `X-1`.
9. **SP9** maximum et branches — deux porteurs directs, l'un à profondeur 1,
   l'autre à 2+ → `2+`, et `saut2` rangé sous le seul porteur qui en a.
10. **SP10** porteur sans `type: ticket` — un `.md` de `specs/` sans `type: ticket`
    portant le marqueur reste un porteur (D5 : le filtre n'écarte pas).
11. **SP11** lot de plusieurs ids — un objet par id.
12. **SP12** échecs — pas de `specs/` → 2 ; drapeau inconnu → 2 ; `--ticket` sans
    valeur → 2 ; id introuvable → 2 ; id invalide (`SKILL-1(`) → 2 ; porteur sans
    `id:` → 3 ; erreur de lecture (un **dossier** nommé `x.md` dans `specs/`) →
    non nul.
13. **SP13** `sonderSaut` et `sonderProfondeur` appelés directement (pas
    seulement via `main`) sur la fixture de SP3.
14. **SP14** `frontmatterOf` et `getKey` sont exportés par `preflight.mjs` et
    rendent l'`id:` d'une fixture.

**Migration des tests existants** (ils épinglent la sonde en ligne) :

- `__tests__/marqueur-fermeture-coherence.test.js` — **domicile unique** du test
  de bout en bout : il cesse d'exiger une ligne `const re = /…/` dans `mature.md`
  et vérifie à la place que, sur une fixture backlog, la ligne que grave le bundle
  (`spawnSync` de `escalations close <porteur> --by <ID> --date …`) est trouvée
  par `sonderSaut(<racine>, <ID>)`. Le fichier neuf ne duplique pas ce cas.
- `__tests__/mature-skill-coherence.test.js`, MAT56-MAT58 (`blocSonde()` et les
  locutions de prose) → réécrits sur D6 : un seul bloc bash dans l'Étape 1 qui
  appelle `sonde-porteurs.mjs` par un chemin résolu par `homedir()` ; plus aucun
  `node -e` de sonde ni `new RegExp` dans la section ; les locutions du
  **contrat** restent épinglées (« stopper le lot », « échec de sonde n'est pas
  une origine ordinaire », « porteurs directs », « conserve les chemins de chaque
  saut », « cross-repo »), celles de la **mécanique** sont retirées des
  assertions.
- `__tests__/reference-hors-skill-coherence.test.js` — Cas 3 (`REGLES_GARDEES`) :
  retirer les trois règles de mécanique que D6 sort du skill (« littéral de
  regex… jamais en chaîne passée à `new RegExp` », « jamais une sous-chaîne »,
  « jamais déduit du nom de fichier ») — elles sont désormais gardées par SP6 et
  SP8. `ANCRES_MATURE` : retirer l'ancre de tout motif que D7 supprime de
  `docs/mature.md`, garder celles qui restent ; l'ordre des titres reste vérifié.
- `__tests__/points-d-arret-coherence.test.js` → vert après la mise à jour de
  `points-d-arret.json`.
- `__tests__/recap-bandeau-gate-coherence.test.js` (ligne `Profondeur` avec
  `<PROFONDEUR>`) → inchangé, vert.

Mutation-témoin rejouée : remplacer dans le script le motif par une sous-chaîne
non ancrée rougit SP6 ; retirer le retrait de `soi` rougit SP4.

## Vérification

Dans le worktree de l'implémenteur (`npm install` préalable, `CLAUDE.md` global
§ Environnement de test) :

```bash
npx vitest run sonde-porteurs marqueur-fermeture mature-skill reference-hors-skill points-d-arret recap-bandeau-gate sdd-preflight
```

```bash
npm test
```

Constat sur l'arbre du worktree lui-même (même arbre des deux côtés) :

```bash
node tools/sdd/sonde-porteurs.mjs --root "$(git rev-parse --show-toplevel)" --ticket SKILL-105
```

```bash
grep -rlE "^→ Traitée par SKILL-105 \([0-9]{4}-[0-9]{2}-[0-9]{2}\)\.$" specs/
```

→ les fichiers listés en `saut1` sont ceux du grep (quatre au moment de la
maturation : `skill-86`, `skill-101`, `skill-104`, `skill-107`), moins
`specs/skill-105.md` s'il y figurait.

## Challenge

Dosage cas 2 (archi, sceptique), 2026-10-18. Issues :

- **C9** (archi + sceptique) — chemin relatif du script, `MODULE_NOT_FOUND` en
  cross-repo → **révisée** (D2, `homedir()`). Préco non contestée.
- **C10** (archi + sceptique) — portée du filtre `type: ticket` floue, risque de
  changer la mesure → **révisée** (D5 : `soi` seulement). Préco non contestée.
- **C11** (archi) — `getKey` ne retire pas les guillemets → **révisée** (D5, SP8).
  Préco non contestée.
- **C12** (archi + sceptique) — porteur sans `id:` lisible non spécifié →
  **révisée** (D3 : code 3, le lot s'arrête). Préco non contestée.
- **C13** (sceptique) — `saut2` plat, chaînes non reconstructibles par le bandeau
  → **révisée** (D2, `saut2` par branche). Préco non contestée.
- **C14** (archi) — domicile du test de bout en bout non choisi → **révisée**
  (`marqueur-fermeture-coherence`). Préco non contestée.
- **C15** (sceptique) — `REGLES_GARDEES` et `ANCRES_MATURE` de
  `reference-hors-skill` rougissaient sans consigne → **révisée** (migration
  nommée). Préco non contestée.
- **C16** (sceptique) — fonctions exportées non nommées, erreur de lecture et
  exports de `preflight` non testés → **révisée** (Portée, SP12-SP14). Préco non
  contestée.
- **C17** (sceptique) — renvois de `steps/mature-inventaire.md` et
  `steps/mature-challenge.md` → **révisée** (Portée). Préco non contestée.
- **C18** (archi + sceptique) — Vérification sur deux arbres différents, motif non
  ancré → **révisée**. Préco non contestée.
- **C37** (lot) — recouvrement avec SKILL-179 non déclaré → **révisée** (ordre du
  lot). Préco non contestée.
</content>
</invoke>
