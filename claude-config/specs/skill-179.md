---
id: SKILL-179
title: /mature et preflight : contrôle de fraîcheur de la cible contre main avant d'y lire escalades, backlog ou spec
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-10-18
---

# SKILL-179

## Problème

`/mature` résout sa racine cible (`preflight resolve` → `targetRoot`) sur le worktree
de session sans contrôler qu'il est à jour avec `main`. C'est le cas nominal juste
après un cycle SDD : les escalades et le statut sont écrits depuis le worktree de
l'implémenteur puis mergés sur `main`, le worktree de session ne bouge pas.
Conséquences, toutes en exit 0 : `backlog escalations` répond « aucune escalade
ouverte » et le skill saute l'arbitrage ; le statut lu vaut `todo` au lieu de
`merged`/`shipped` (mauvais régime de l'Étape 6) ; écrire dans cette copie puis
`/send` écraserait du travail livré. `guards.specOnMain` ne rattrape rien : `/mature`
le liste comme piège à ignorer.

Constaté par `/reflect` le 2026-10-18 — environ 25 occurrences sur plusieurs projets
(cockpitLean COCKPIT-42/52, whereismycard SEO-57, PERF-CPU-09, TRACKING-06…) :
escalades lues sur un worktree périmé (n=10), `/mature` sans contrôle de fraîcheur
(n=3), `backlog list` lu depuis un worktree après un `/send` (n=5), spec amendée sur
main invisible à l'implémenteur, spec périmée par un ticket frère entre maturation et
lancement, ticket non commité invisible depuis un autre worktree.

Friction relevée par l'utilisateur : ce n'est pas le diagnostic, juste, c'est d'avoir
eu à demander le `/sync` — le geste est déterminé, rien n'est à arbitrer.

## Décision

- **D1 — `preflight resolve` constate la fraîcheur.** Le JSON de `resolve` gagne
  un champ `freshness`, calculé sur `targetRoot` :
  `{ "branch": <nom|null>, "behindMain": <n|null>, "aheadMain": <n|null> }`.
  - `branch` : `git -C <targetRoot> rev-parse --abbrev-ref HEAD` ; la sortie
    littérale `HEAD` (HEAD détaché) donne `null`, jamais la chaîne `"HEAD"`.
  - `behindMain` / `aheadMain` :
    `git -C <targetRoot> rev-list --left-right --count main...HEAD` (gauche =
    commits de `main` absents de `HEAD` = `behindMain`).
  - `null` quand git ne répond pas ou qu'il n'existe pas de branche `main`
    locale — jamais un `0` fabriqué.
  `resolve` **ne décide rien** : il constate (même frontière que `gate.mjs` :
  le script énonce, le skill décide).
- **D2 — `/mature` lit ce champ à l'Étape 1, après la résolution mono-dépôt et
  avant toute lecture dans `<RACINE_CIBLE>`** (sonde, `list`, spec) comme avant
  l'Étape 2 (`escalations`). Quatre régimes, et seulement quatre :
  1. **`behindMain` vaut 0** (dont `branch` = `main`) → nominal, rien.
  2. **`behindMain` > 0, `<RACINE_CIBLE>` égale `<RACINE_SESSION>`, arbre
     propre** → `/mature` **se remet à jour lui-même** : il invoque `/sync` par
     l'outil `Skill`, **une seule fois**, puis rejoue `resolve` pour chaque id du
     lot et reprend l'Étape 1 depuis la résolution. Aucune question. « Arbre
     propre » se constate comme `/sync` le constate :
     `git -C "<RACINE_SESSION>" status --porcelain` ne rend rien (fichiers non
     suivis compris). Après cette unique tentative :
     - `behindMain` vaut 0 → nominal ;
     - `behindMain` encore > 0 (main a avancé entre-temps), ou `/sync` s'est
       arrêté (conflit non résolu par son outil, `pull` refusé, réseau absent) →
       régime 3, avec ce motif.
  3. **`behindMain` > 0, et arbre sale, ou `<RACINE_CIBLE>` distincte de
     `<RACINE_SESSION>`** (cross-repo, ou autre worktree du même dépôt via
     `--repo`), ou échec du régime 2 → **anomalie**, arrêt avant toute mutation
     du lot, en nommant la racine, le nombre de commits de retard, le motif, et la
     commande qui la remet à jour (`/sync` depuis ce worktree, ou
     `git -C "<RACINE_CIBLE>" rebase main` hors session). `/sync` lit le
     répertoire courant et exige un arbre propre (`commands/sync.md`) : il ne peut
     ni tourner sur un arbre sale, ni viser une autre racine que la session.
  4. **`behindMain` vaut `null`** → pas d'arrêt : la ligne `Repo` du bandeau dit
     « fraîcheur non constatée (<motif>) ».
- **D3 — La remise à jour est une exception nommée à la barrière.** Le § Récap
  avant effets de bord de `mature.md` dit que rien ne mute avant le bandeau ;
  la remise à jour du régime 2 en est **la seule exception**, écrite comme telle
  dans ce paragraphe, avec ce qu'elle fait réellement : `/sync` rebase le
  worktree de session sur `main` **et** fait un `pull origin main` dans le
  checkout principal (`commands/sync.md`) — réseau et `main` partagé compris.
  Elle ne touche aucun fichier du lot. La liste des six mutations du lot n'en
  gagne pas une septième : la remise à jour n'est pas une mutation du lot.
- **D4 — Le bandeau le montre.** La ligne `Repo` gagne une variante de
  fraîcheur : `à jour avec main` · `resynchronisé (<n> commits rattrapés)` ·
  `fraîcheur non constatée (<motif>)`. Ce n'est **pas** un signal de la gate
  (liste fermée inchangée : `(i)` seul).
- **D5 — Les quatre champs ignorés restent ignorés.** `guards.specOnMain` ne
  devient pas un garde de fraîcheur : `freshness` est un champ distinct, et la
  table des pièges de `/mature` (§ Étape 1) n'est pas modifiée.

## Portée

- `tools/sdd/preflight.mjs` — `resolve` : calcul et émission de `freshness` (D1),
  dans une fonction pure exportée (`freshnessOf(root)`), même style que
  `gitCommonDir` et `checkSpecOnMain`.
- `commands/mature.md` — § Étape 1 : lecture de `freshness` et les quatre
  régimes de D2 ; § Récap avant effets de bord : l'exception D3 et la variante de
  la ligne `Repo` (D4).
- `tools/sdd/points-d-arret.json` — l'arrêt du régime 3 (anomalie) et
  l'invocation de `/sync` du régime 2 sont classés comme
  `points-d-arret-coherence.test.js` l'exige (`mature.md` est dans son
  périmètre).
- Tests (§ Tests).
- **Ordre du lot** : 177 → 178 → 179 → 180 → 181. SKILL-178 modifie juste avant
  les mêmes fichiers (`mature.md` § Étape 1, `preflight.mjs`,
  `points-d-arret.json`, `mature-skill-coherence.test.js`,
  `sdd-preflight-coherence.test.js`) : ce ticket part de l'état qu'il laisse sur
  `main` (la sonde y est un appel au script `sonde-porteurs.mjs`).

## Hors-scope

- **`/sdd-run-ticket`** : il passe à l'implémenteur l'`absoluteSpecPath` de la
  session ; si le worktree de session est en retard, l'implémenteur lit une spec
  périmée (candidat « spec amendée invisible à l'implémenteur »). `freshness` le
  rend constatable, mais le consommer dans `/sdd-run-ticket` (fichier à son
  plafond, `PLAFOND_SKILL`) est un **ticket suivant**, accepté par l'utilisateur
  le 2026-10-18 et ouvert à la fin de cette passe.
- **Un id introuvable parce que la session est en retard** (ticket créé sur
  `main` après le fork du worktree) : `resolve` sort en code non nul sans JSON,
  donc sans `freshness`. Son message d'erreur propose déjà
  `git -C "<session>" rebase main` (`preflight.mjs`, message « introuvable ») ;
  inchangé ici.
- **`/sdd-run-lot`** : il relit déjà les statuts dans le checkout principal
  (`commands/sdd-run-lot.md`, § Étape 0) ; inchangé.
- Le retard du `main` local sur `origin/main` : `/sync` le traite par son `pull`
  (régime 2) ; ce ticket ne compare pas à `origin`.
- Changer la façon dont `resolve` choisit `targetRoot` (session d'abord) :
  inchangé.

## Tests

**`__tests__/sdd-preflight-coherence.test.js`** (fixtures existantes :
`initRepoAt`, `commitAll`, `git worktree add`) — cas neufs :

1. **PF-F1** worktree à jour → `freshness.behindMain` = 0, `branch` = nom de la
   branche du worktree.
2. **PF-F2** worktree en retard de 2 commits sur `main` → `behindMain` = 2 ;
   avec un commit propre au worktree → `aheadMain` = 1.
3. **PF-F3** `targetRoot` sur `main` → `behindMain` = 0, `branch` = `main`.
4. **PF-F4** dépôt sans branche `main` (branche `master`) → `behindMain` =
   `aheadMain` = `null`.
5. **PF-F5** HEAD détaché → `branch` = `null`.
6. **PF-F6** `freshnessOf` appelé directement sur la fixture de PF-F2.
7. **PF-F7** le cas (a) existant de `main(argv)` (assertions champ par champ) est
   complété par la présence de `freshness` ; aucun autre champ ne change.

**`__tests__/mature-skill-coherence.test.js`** — cas neufs (prose de l'Étape 1,
section extraite par ancre littérale) :

8. **MAT-F1** l'Étape 1 lit `freshness` **avant** l'appel de la sonde et avant
   l'Étape 2 (ordre des ancres dans le texte).
9. **MAT-F2** les quatre régimes de D2 sont écrits avec leur prédicat, dont :
   l'égalité `<RACINE_CIBLE>` / `<RACINE_SESSION>`, `git status --porcelain`
   comme constat d'arbre propre, `/sync` par l'outil `Skill` **une seule fois**,
   et le passage au régime 3 quand le retard persiste ou que `/sync` s'arrête.
10. **MAT-F3** le régime 2 ne pose aucune question.
11. **MAT-F4** le test existant qui garde la table des champs ignorés
    (`specOnMain` et `statusGate` restent dans la table) reste vert, non modifié.
12. **MAT-F5** le § Récap avant effets de bord nomme la remise à jour comme
    **seule** exception à « rien ne mute avant le bandeau », avec `pull` et
    rebase ; la liste des mutations du lot reste à six.

**`__tests__/recap-bandeau-gate-coherence.test.js`** :

13. **RB-F1** la ligne `Repo` du gabarit porte les trois variantes de D4, et la
    liste des signaux de la gate reste `(i)` seul.

`__tests__/points-d-arret-coherence.test.js` : vert après classement.

Mutation-témoin rejouée : inverser gauche et droite dans le calcul de
`behindMain` rougit PF-F2.

## Vérification

Dans le worktree de l'implémenteur (`npm install` préalable) :

```bash
npx vitest run sdd-preflight mature-skill recap-bandeau-gate points-d-arret
```

```bash
npm test
```

Le constat de retard est joué par PF-F2 sur une fixture (un worktree réel de
l'implémenteur est rebasé sur `main` à son Étape 0.1, donc à jour par
construction : le rejouer en direct rendrait `0 = 0`).

## Challenge

Dosage cas 2 (archi, sceptique), 2026-10-18. Issues :

- **C1** (archi + sceptique) — la remise à jour automatique mute avant le
  bandeau (rebase, `pull` sur `main` partagé, réseau) → **tranchée par
  l'utilisateur** (option A) : remise à jour automatique, une seule fois, écrite
  comme exception nommée à la barrière (D3).
- **C3** (sceptique) — l'implémenteur peut toujours lire une spec périmée →
  **tranchée par l'utilisateur** : hors-scope, ticket suivant ouvert à la fin de
  la passe.
- **C19** (archi + sceptique) — « arbre propre » sans constat nommé → **révisée**
  (`git status --porcelain`, non suivis compris). Préco non contestée.
- **C20** (archi + sceptique) — boucle de remise à jour non bornée → **révisée**
  (une seule tentative, puis régime 3). Préco non contestée.
- **C21** (sceptique) — `targetRoot` ≠ racine de session en same-repo : `/sync`
  agit sur le mauvais arbre → **révisée** (régime 3). Préco non contestée.
- **C22** (archi + sceptique) — HEAD détaché → **révisée** (`branch: null`,
  PF-F5). Préco non contestée.
- **C23** (archi) — id introuvable parce que la session est en retard →
  **révisée** (Hors-scope motivé). Préco non contestée.
- **C24** (archi) — MAT-F4 cité par numéro de ligne → **révisée** (cité par son
  objet). Préco non contestée.
- **C25** (sceptique) — Vérification non rejouable → **révisée** (fixture PF-F2).
  Préco non contestée.
- **C37** (lot) — recouvrement avec SKILL-178 non déclaré → **révisée** (ordre du
  lot). Préco non contestée.
