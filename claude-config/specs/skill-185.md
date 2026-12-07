---
id: SKILL-185
title: sdd-run-ticket rejoue lui-meme la verification declaree dans flow.json
type: ticket
status: shipped
priority: should
kind: feature
blockedBy: SKILL-183, SKILL-184
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-10-20
---

# SKILL-185 — `/sdd-run-ticket` rejoue la vérification déclarée

## Problème

La § Vérification d'une spec est une consigne : l'implémenteur la lance lui-même
dans son worktree, puis **rapporte** le résultat. L'orchestrateur juge sur ce
rapport. Candidats mémoire concordants : « moyen de constat cité sans le
rejouer » (n=2), « Modèle utilisé » auto-déclaré non fiable. Sur whereismycard,
aucune § Vérification ne prescrit le lint : une faute de lint a traversé une
gate de revue complète (PILOTAGE-06, 2026-09-14).

## Décision

Sur un projet doté de `.claude/flow.json` (SKILL-183) déclarant une liste
`verify` (indicatif : `["typecheck", "test", "lint:ratchet"]`), l'orchestrateur
de `/sdd-run-ticket` lance **lui-même** ces commandes dans le worktree de
l'implémenteur, après son commit, et décide sur les **codes de sortie** —
pas sur le rapport de l'agent. Sans `flow.json` : comportement actuel inchangé.

À situer à la maturation dans la séquence 6.1 → 6.7 (avant la gate de revue,
après le correcteur, ou les deux), et à articuler avec l'Étape 0.5
(`node_modules` du worktree, `prompts/impl-same.md`).

## Portée

Arbitrages de maturation (2026-10-20) qui figent la Décision ci-dessus :

- **Où dans la séquence : à l'Étape 6.6.6, et là seulement** — le constat de
  la suite complète, sur le SHA que `/send` va intégrer — plus le rejeu après
  rebase de l'Étape 6.7, qui en est la suite. Pas avant la gate de revue : un
  rouge à ce stade n'a aucun canal vers le correcteur (les findings sont ceux
  des relecteurs, verbatim, Étape 6.5), et en ouvrir un est un autre ticket.
  Un rouge en 6.6.6 reste ce qu'il est déjà : **anomalie**, STOP avant 6.7,
  ticket `wip`.
- **La liste se lit dans le checkout principal du dépôt cible**, jamais dans
  le worktree de l'implémenteur : un commit qui retirerait une entrée de
  `verify` affaiblirait la vérification même qui le juge. Le checkout principal
  est la première entrée de `git -C "<racine_cible>" worktree list --porcelain`
  — le `MAIN` de l'Étape 5.5, même commande.
- **Sans clé `verify`**, l'Étape 6.6.6 garde son comportement actuel (ligne
  `Suite complète` du correcteur, ou commandes du `CLAUDE.md`).

**Dépend de** SKILL-184 : `tools/flow/steps.mjs` (`runSteps`), et les
drapeaux `--reverify` / `--verified-sha` de `tools/flow/send.mjs`, y sont créés.

### 1. `tools/flow/config.mjs` — clé `verify`

`KNOWN_KEYS` gagne `verify` ; même forme et mêmes refus que `deploy` (tableau
non vide de noms npm conformes à `SCRIPT_NAME_RE`) ; `readFlowConfig` rend
`verify: string[] | null`.

### 2. `tools/flow/verify.mjs` (neuf) — la vérification, jouée par l'orchestrateur

> ⚠️ **Supersédé par SKILL-278** — En mode `verifyCible` (SKILL-278), supersédée : le point 5 ne joue plus la liste `verify` complète à l'Étape 6.6.6 — l'étape `verifyCible` y est jouée `--changed <merge-base main HEAD> --passWithNoTests`, et `VERIFIED` atteste une vérification ciblée ; la suite complète est celle de `send.mjs`, sous verrou.

CLI : `--config-root <checkout principal>` (où lire `flow.json`) et
`--cwd <worktree>` (où jouer), tous deux requis ; tout autre argument → 2.
Exporte `EXIT_CODES` et `main(argv, deps)` (I/O injectées, garde directe par
`realpath`). Séquence :

1. Config lue dans `--config-root` ; absente ou `verify` à `null` → **exit 10** ;
   `FlowConfigError` → **exit 2**.
2. `<cwd>/package.json` absent ou illisible → **exit 2** ; `checkScripts(verify,
   --cwd)` rend un nom absent → **exit 2**.
3. **Environnement** — même critère que le préflight de `send.md` (une
   résolution, jamais la présence d'un dossier : un worktree imbriqué résout le
   `node_modules` de `main` en remontant) : la première dépendance déclarée par
   `<cwd>/package.json` (`devDependencies` puis `dependencies`) doit se résoudre
   depuis `<cwd>` (`require.resolve('<nom>/package.json', { paths: [cwd] })`) ;
   échec → **exit 9**, rien joué. Aucune dépendance déclarée → contrôle sauté.
   Le script n'installe rien.
4. Relevés **avant** la première étape : `HEAD` et `git status --porcelain
   --untracked-files=normal`. Arbre sale → **exit 7**, rien joué.
5. `runSteps(verify, { cwd })` (SKILL-184) ; rouge → **exit 3**, étape, code,
   chemin du log et 40 dernières lignes.
6. Après la dernière : `HEAD` différent → **exit 6** ; arbre modifié par une
   vérification → **exit 7** ; sinon **exit 0** et une ligne `VERIFIED <sha>`
   (le `HEAD` relevé au point 4).

`EXIT_CODES` : 0 vert · 2 usage, config ou script absent · 3 rouge · 6 HEAD
déplacé · 7 arbre sale ou réécrit · 9 environnement · 10 pas de `verify`.

### 3. `commands/sdd-run-ticket.md`

> ⚠️ **Supersédé par SKILL-233** : le rejeu après rebase de la sous-section « après le rebase de `/send` » (et son `verify.mjs` sans délégation `send`) est supprimé — l'Étape 6.7 lance toujours `send.mjs`, `verify` en premier cas de `--reverify`.

- **Étape 6.6.6** : si le `.claude/flow.json` du checkout principal porte
  `verify`, l'orchestrateur lance **toujours** `verify.mjs` (chemin par
  `homedir()`) avec `--config-root <checkout principal> --cwd
  "<WORKTREE_IMPL>"`, dans son propre appel shell, en `run_in_background:
  true`, quelle que soit la ligne `Suite complète` du correcteur — c'est
  l'objet du ticket : décider sur un code de sortie, pas sur un rapport.
  Conduite : `0` avec `VERIFIED` égal au HEAD du worktree → 6.7 ; `0` avec
  `VERIFIED` différent → anomalie, STOP ; `3` → anomalie (conduite actuelle du
  rouge) ; `9` → STOP, motif « environnement du worktree » ; `2`, `6`, `7`,
  tout code hors table → STOP, relayés ; `10` → branches actuelles de 6.6.6.
- **Étape 6.7** — ce ticket **remplace** le prédicat de SKILL-184 quand
  `verify` existe : la délégation à `send.mjs` ne dépend plus de la forme des
  commandes du `CLAUDE.md` ; `--reverify` reçoit la liste `verify` et
  `--verified-sha` la valeur de `VERIFIED`. Sans délégation `send`, le rejeu
  après rebase de la sous-section « après le rebase de `/send` » joue
  `verify.mjs` au lieu des commandes du `CLAUDE.md`, même conduite par code
  qu'en 6.6.6.
- ⚠️ Plafond : `PLAFOND_SKILL` (`skill-size-ceiling-coherence.test.js`) est
  rehaussé de la taille **mesurée** de l'ajout, dans le même commit — le
  plafond en vigueur au codage est celui que SKILL-184 aura laissé (lu dans le
  fichier, jamais recopié d'ici).

Les modes d'emploi de l'implémenteur et du correcteur (`prompts/impl-*.md`) ne
changent pas : ils continuent de vérifier eux-mêmes ; la décision, elle, ne
repose plus sur leur rapport.

### 4. `tools/sdd/points-d-arret.json` — les arrêts neufs

Chaque ligne ajoutée à `sdd-run-ticket.md` qu'attrape le `filet` du registre
(« STOP », « notification »…) y reçoit son entrée (fichier, section, locution,
nature), comme au § 7 de SKILL-184.

### Tests existants retouchés, et la règle pour les autres

Retouchés par ce ticket, et seulement eux :
- `flow-config-coherence` : le cas « clé inconnue » qui prend `verify` pour
  exemple (`"verify": ["b"]`, `toContain('verify')`) prend une autre clé
  inconnue — `verify` y devient admise ;
- `skill-size-ceiling-coherence` (S2, plafond rehaussé) ;
- `points-d-arret-coherence` : vert par les entrées du § 4, sans retouche du
  test lui-même.

Tout autre test qui lit `sdd-run-ticket.md` ou `tools/flow/` reste vert sans
retouche — un rouge y est une escalade. Moyen de constat du périmètre :
`grep -rln "sdd-run-ticket.md\|tools/flow" __tests__/` ; la suite complète en
est le juge.

## Hors-scope

- Le contenu des § Vérification des specs.
- `/deploy`, `/send` : SKILL-183, SKILL-184.
- Une vérification **avant** la gate de revue, et tout canal de ses rouges vers
  le correcteur (§ Portée).
- Installer les dépendances à la place de l'implémenteur.
- Les projets sans clé `verify`.

## Tests

**`__tests__/flow-config-coherence.test.js`** (étendu) : `verify` valide → la
liste ; absente → `null` ; vide, non-tableau, nom hors jeu → `FlowConfigError` ;
coexistence `deploy` + `send` + `verify`.

**`__tests__/flow-verify-coherence.test.js`** (neuf) — deps injectées :
- `EXIT_CODES` égal à la table ; arguments manquants ou inconnus → 2 ;
- `flow.json` absent du `--config-root`, ou sans `verify` → 10, rien joué ;
  `flow.json` invalide → 2 ;
- liste lue dans `--config-root` même quand `--cwd` porte un `flow.json`
  différent (mutation : lire dans `--cwd` → rouge) ;
- `package.json` absent du `--cwd` → 2 ; script absent → 2 ;
- dépendance non résolvable → 9, rien joué ; résolvable depuis un dossier
  **parent** (worktree imbriqué, sans `node_modules` local) → contrôle passé ;
  aucune dépendance déclarée → contrôle sauté ;
- arbre sale au départ → 7, rien joué ; arbre réécrit par une étape → 7 ;
- rouge → 3, étape et log nommés ; vert → 0, `VERIFIED` = HEAD relevé au
  départ ; HEAD déplacé → 6 ;
- bout-en-bout : dépôt temporaire, deux scripts `node -e`, un vert, un rouge.

**`__tests__/flow-verify-wiring-coherence.test.js`** (neuf) — `sdd-run-ticket.md` :
- l'Étape 6.6.6 cite `verify.mjs`, `--config-root`, `--cwd`,
  `run_in_background`, une conduite pour chacun des codes de `EXIT_CODES`, et
  la comparaison `VERIFIED` = HEAD ;
- elle dit que la ligne du correcteur n'est pas lue quand `verify` existe ;
- l'Étape 6.7 passe `verify` en `--reverify` et `VERIFIED` en
  `--verified-sha`, et sa sous-section « après le rebase de `/send` » joue
  `verify.mjs` hors délégation.

## Vérification

Depuis le worktree du ticket, après `npm install` :

```bash
npx vitest run __tests__/flow-config-coherence.test.js __tests__/flow-verify-coherence.test.js __tests__/flow-verify-wiring-coherence.test.js
```

```bash
npm test
```

```bash
node tools/flow/verify.mjs --x
```

(2, argument refusé)

```bash
node tools/flow/verify.mjs --config-root "$PWD" --cwd "$PWD"
```

(10 : `claude-config` n'a pas de `.claude/flow.json`)

## Challenge

2026-10-20, cas 2 (archi · sceptique), lot SKILL-184 + SKILL-185. Aucun item
« À trancher » ni « À regarder » : issues en **préco non contestée**.

1. `node_modules` absent → exit 9 : faux positif sur un worktree imbriqué ; deuxième critère pour la même frontière que le préflight de `send.md`. → **révisée** : critère de résolution.
2. `VERIFIED` sans contrôle de propreté de l'arbre. → **révisée** : relevés avant/après, exit 7.
3. `FlowConfigError` du `--config-root` et `package.json` absent sans code ; condition morte par l'ordre des étapes. → **révisée** : ordre et codes fixés.
4. 6.6.6 : `0` avec `VERIFIED` ≠ HEAD et code hors table sans conduite ; checkout principal non résolu. → **révisée**.
5. `VERIFIED` non transmis à `send.mjs`. → **révisée** : `--verified-sha`.
6. `points-d-arret-coherence` : la nature « déjà listée » ne suffit pas, chaque ligne exige son entrée. → **révisée** : § 4.
7. Câblage non testé pour la branche hors délégation et pour les conduites par code. → **révisée**.
8. Cas « clé inconnue » de `flow-config-coherence` qui prend `verify` pour exemple. → **révisée** : retouche nommée.
9. Prédicat de délégation de SKILL-184 remplacé ou cumulé quand `verify` existe (lot). → **révisée** : remplacé, dit en § 3.
10. Forme d'assertion des tests de `readFlowConfig` sur trois vagues (lot). → **révisée** : `toMatchObject` dès SKILL-184.

## Escalades (D10)

### E1 (finding 1) — en dosage `review: none`, la vérification déclarée n'a jamais lieu
→ Traitée par SKILL-191 (2026-10-20).

- **Finding** : n° 1 du registre de la gate de revue du 2026-10-20 (dosage
  `deep`), type E1, sévérité `bloquant`.
- **Ce que la gate a trouvé** : le § Portée place la vérification « à l'Étape
  6.6.6, et là seulement », et le § Portée 3 ne modifie `sdd-run-ticket.md`
  qu'en 6.6.6 et 6.7. Or, en dosage `none` sans escalade, l'Étape 6.2 envoie
  directement en 6.7 (`commands/sdd-run-ticket.md`, § Étape 6.2 : « Sinon, va
  directement à l'Étape 6.7 »). `verify.mjs` ne tourne alors jamais et aucune
  valeur `VERIFIED` n'existe, alors que l'Étape 6.7 en dépend :
  `--verified-sha` = « la valeur de `VERIFIED` (6.6.6) ». Sans délégation, et
  si `main` n'a pas avancé, le rejeu après rebase s'appuie sur « le constat de
  l'Étape 6.6.6 », qui n'a pas eu lieu. Exemple : un projet
  `{ "send": true, "verify": [...] }` et un ticket `review: none`. Soit
  `send.mjs` sort en 2 (`--reverify exige --verified-sha`), soit un SHA jamais
  vérifié est intégré sur la foi du rapport de l'implémenteur : c'est
  précisément ce que la § Décision veut supprimer.
- **Pourquoi l'implémenteur ne pouvait pas le corriger** : toute correction
  touche le routage du dosage `none` à l'Étape 6.2, hors du § Portée, ou bien
  change ce que la § Décision garantit. C'est une décision sur le *quoi*.
- **Issues possibles, non tranchées** :
  (a) faire passer aussi le dosage `none` par l'Étape 6.6.6 quand le
  `.claude/flow.json` du checkout principal existe, sur le modèle du détour
  6.6.5 → 6.6.6 déjà en place ; cela touche le routage de l'Étape 6.2 ;
  (b) en 6.7, sans `VERIFIED`, revenir au prédicat de SKILL-184 : le trou
  reste ouvert pour les cycles `none` ;
  (c) en 6.7, sans `VERIFIED`, STOP : tout cycle `none` est bloqué sur ces
  projets.
- **Diagnostic de méthode** : 3. Énumérer les branches et les régimes du
  mécanisme touché aurait fait voir le régime `none` de l'Étape 6.2, que le
  § Portée ne traite pas.
- **Arbitrage** (2026-10-20, tranché par l'utilisateur) : option (a). Les
  cycles `review: none` passent par l'Étape 6.6.6 quand le `flow.json` du
  checkout principal existe ; c'est l'objet du ticket traitant SKILL-191.
