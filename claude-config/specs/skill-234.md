---
id: SKILL-234
title: preflight : verbes de lot (résolution, statuts, dépendances, diff d'escalades), sdd-run-lot allégé
type: ticket
status: shipped
priority: must
kind: feature
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-11-19
---

# SKILL-234

## Problème

`commands/sdd-run-lot.md` (517 lignes) enchaîne trois skills, mais l'essentiel de
son texte fait exécuter à la main, par l'orchestrateur, des calculs déterministes :

- Étape 0 : résoudre chaque id, trouver le checkout principal, relire les statuts,
  appliquer la table des régimes, détecter une maturation qui n'a pas atteint
  `main` ;
- Étape 2.5 : lire les dépendances de chaque id et les classer en six régimes ;
- Étape 3, point 5 : comparer deux lectures d'`escalations` « par clé », sans le
  numéro de ligne, avec une égalité stricte sur l'id (`SKILL-15` est une
  sous-chaîne de `SKILL-153`).

Ces règles ne sont testables que par des tests de cohérence sur la prose, et leur
exécution dépend d'un orchestrateur qui ne saute rien. La reprise après compaction
repose sur une consigne que le résumé de compaction peut ne pas garder (le skill
le déclare lui-même, § Compaction, « Limite déclarée »).

Arbitré avec l'utilisateur le 2026-11-19 (revue du workflow SDD, proposition 1a) :
ces calculs passent dans `tools/sdd/preflight.mjs`, sous forme de verbes qui
rendent un JSON ; le skill garde l'enchaînement des maillons, les questions à
l'utilisateur et le récap.

Limites posées à l'ouverture :
- l'Étape 2 (verrous de `main`, commit de maturation, `/send`) reste en prose dans
  ce ticket : elle écrit sur `main`, la scripter est un autre arbitrage ;
- les motifs de dépendance ont leur domicile dans `commands/sdd-run-ticket.md`,
  § Étape 4 : les porter en code vaut pour les deux skills, à décider à la
  maturation (un seul lecteur, deux appelants).

Entrée à verser à la maturation : les candidats du pool global
(`$HOME/.claude/memory/candidates/`) qui portent sur `/sdd-run-lot` et sur la
suite `/mature` puis `/send` en cross-repo — à greper, non lus à l'ouverture.

## Décision

**D1 — Trois verbes neufs dans `tools/sdd/preflight.mjs`, même contrat que
`resolve`.** JSON sur stdout, `main(argv)` sans `process.exit`
(`preflight.mjs:916-933`), aucun import du bundle backlog (en-tête l.11-14).
Doctrine de `gate.mjs` reprise : le script **constate**, le skill **arbitre** —
code `0` pour tout constat, même défavorable ; `2` sur argument ; `1` sur
exception. Aucun champ `stop`/`ok`/`verdict`.

- **`lot --ticket <ID> [--ticket <ID>…] --session-root <chemin> [--repo <chemin>] [--phase depart|cycle]`**
  — l'Étape 0 de `/sdd-run-lot` entière. Par id, dans l'ordre donné : le
  résultat de `resolve` (ou son message d'échec, tel que `resolve` le compose),
  la relecture du statut dans le **checkout principal** (première entrée de
  `git worktree list --porcelain`, exposée par une fonction exportée
  `checkoutPrincipal` — la définition de la prose actuelle ; `send.mjs` garde
  la sienne, l'entrée `refs/heads/main`, parce que son fast-forward exige
  `main` extrait, et les deux coïncident tant que le checkout principal est sur
  `main`), avec le repli « absent du checkout principal » écrit
  aujourd'hui en prose (`sdd-run-lot.md:126-134`), le **régime** de départ
  (`dans-la-passe` · `saute` · `anomalie`, plus son motif), et le constat
  « maturation qui n'a pas atteint `main` » (les deux commandes git de
  `sdd-run-lot.md:89-90`, rejouées par `runGit`). Au niveau du lot :
  `targetRoot` commun, ou une anomalie `multi-depots` nommant les racines ;
  `checkoutPrincipal` ; la liste `anomalies` (vide sur le chemin nominal) ; et
  `aMaturer` — les ids `maturing`, plus les ids `todo` qui portent une escalade
  ouverte (calcul de l'Étape 1, `sdd-run-lot.md:146-152`). Les escalades sont
  lues par `lot` lui-même, en **lançant** le CLI backlog
  (`node <homedir>/.claude/tools/backlog/backlog.mjs escalations`) comme
  sous-processus dans le checkout principal — un sous-processus n'est pas un
  import du bundle. Un id `ambiguous` sans `--repo` reste une anomalie, comme
  aujourd'hui (SKILL-236 change ce point après ce ticket).
  **Deux phases**, par `--phase depart|cycle` (défaut `depart`) : `depart`
  applique le repli « absent du checkout principal → statut de la résolution »
  et la table des régimes de départ (`sdd-run-lot.md:126-140`) ; `cycle` est la
  relecture de l'Étape 3, où un id absent du checkout principal, ou relu
  `maturing`, est une **anomalie** (maturation qui n'a pas atteint `main`), et
  où seuls `todo` (→ lancer) et `merged`/`shipped` (→ sauté) ne le sont pas.
  Les commandes git de lecture passent `--no-optional-locks` (même usage que
  `backlog-hook.mjs`) : le checkout principal peut être live, et `preflight`
  n'écrit nulle part, pas même le verrou de l'index.
- **`deps --ticket <ID> [--ticket <ID>…] --session-root <chemin> [--repo <chemin>]`**
  — lit les dépendances de chaque id et les classe selon la table de
  l'Étape 2.5 (`sdd-run-lot.md:320-329`, six régimes). Le statut d'un bloqueur
  se relit dans le checkout principal de **son** dépôt, cherché dans l'ordre
  racine cible, racine de session, `$HOME/.claude` (le même ensemble de racines
  que le résolveur de l'Étape 1 : un `blockedBy: BLG-18` d'un ticket
  `claude-config`, lu depuis une session `backlog-cli`, se trouve dans la
  session) ; premier trouvé retenu, sans échec si deux racines le portent ;
  sinon `introuvable` avec les racines scannées. Avec **plusieurs** `--ticket`
  (forme du lot), seuls les ids dont le statut relu est `todo` sont contrôlés
  (les autres sortent `non-controle`, avec leur statut : leur régime est celui
  de l'Étape 3). Avec **un seul** `--ticket` (forme de `/sdd-run-ticket`),
  l'id est contrôlé **quel que soit son statut** — un `wip` relancé après
  confirmation garde son contrôle de dépendances (arbitrage de l'escalade E1,
  2026-11-19) ; un bloqueur du lot relu
  `merged`/`shipped` donne « rien », **avant** toute considération d'ordre.
  **Grammaire d'un id capturé** : `[A-Z][A-Z0-9]*-[0-9]+`, hors d'un span de
  code (backticks) et d'un bloc clôturé — un placeholder (`SCOPE-NN`,
  `TICKET-X`) ne matche pas, une citation de motif dans la prose non plus. Sortie : par id, la liste
  `{bloqueur, statut, regime, racine}` ; et `soucis`, l'agrégat des régimes
  « souci » dans l'ordre du lot, chaque ligne avec le statut relu du bloqueur
  (« introuvable » s'il n'y en a pas). Appelé avec un seul `--ticket`, la notion
  d'ordre du lot disparaît : c'est la forme qu'appelle `/sdd-run-ticket`.
- **`escalations-diff --ticket <ID> --before <fichier> --after <fichier>`** —
  compare deux sorties capturées du verbe `escalations` du CLI backlog par
  **clé** (`id`, `fichier`, `titre`, sans le numéro de ligne), l'`id` étant le
  premier champ jusqu'au premier ` · `, comparé **égal** à `--ticket`. Sortie :
  `nouvelles` (clés de l'id plus fréquentes après qu'avant, en multiensemble).
  Une ligne qui n'a pas la forme `ID · fichier:ligne · titre` n'est pas une
  escalade (« aucune escalade ouverte. » compris).

**D2 — Un seul lecteur des motifs de dépendance, deux appelants.** Les motifs
de `commands/sdd-run-ticket.md` § Étape 4 (l.325-328 : `**Dépend de** : X`,
`Dépend de : X`, `Dépend de X`, `⛔ **Bloqué** par X`, champ `blockedBy`)
passent en code dans `deps` ; l'Étape 4 de `/sdd-run-ticket` appelle
`deps --ticket <TICKET-ID>` et garde sa question et sa conduite. Laisser les
motifs en prose dans un skill et en code dans l'autre créerait deux copies qui
divergent. **Changement de comportement déclaré** pour `/sdd-run-ticket` : le
statut d'un bloqueur se relit désormais dans le checkout principal de son dépôt
(aujourd'hui : dans `<racine_cible>`, qui peut être un worktree portant l'état
d'avant un `/send`), et la racine de session entre dans la recherche. La section `## Dépend de` que génère `ticket-brief.ts:72` dans
`backlog-cli` n'est **pas** ajoutée aux motifs : elle n'en fait pas partie
aujourd'hui, et l'ajouter est un changement de comportement à part.

**D3 — Les sorties d'`escalations` du diff passent par des fichiers.** Le CLI
backlog n'a pas de sortie JSON (`node tools/backlog/backlog.mjs help` :
`escalations [--all]` seulement), et `preflight` ne peut pas importer son
parseur. Pour le diff de l'Étape 3, la capture « avant » précède le cycle :
l'orchestrateur redirige la sortie dans un fichier de son répertoire temporaire
(`node backlog.mjs escalations > <fichier>`), et passe le chemin. Le format de
ligne (`ID · fichier:ligne · titre`, `escalations-cli.ts:83` dans `backlog-cli`)
devient un contrat entre deux dépôts : un test de ce dépôt le garde contre la
dérive en lançant le bundle **installé** (`tools/backlog/backlog.mjs`) sur un
dépôt temporaire porteur d'une escalade, et en vérifiant que
`parseEscalationsLine` en lit l'id, le fichier et le titre.

**D5 — Arguments.** Aujourd'hui `parseArgs` range tout jeton inconnu dans `_`
sans échouer (`resolve --ticket X --session-root … --bogus` sort `0`). Ce ticket
**change ce contrat** pour les cinq verbes, `resolve` et `locate` compris : un
drapeau inconnu fait échouer en `2`. `--ticket` répété n'est admis que par `lot`
et `deps` ; `resolve` et `locate` le refusent en `2`.

Numéros de ligne de ce ticket : relevés le 2026-11-19, avant SKILL-233 (qui
touche aussi `sdd-run-ticket.md` et `sdd-run-lot.md`) ; l'ancre qui fait foi
est le titre de section ou la locution citée.

**D4 — Ce qui reste en prose dans `/sdd-run-lot`** : l'enchaînement des maillons,
les questions (Étape 2.5, règle du `oui`), le récap, la ligne de reprise,
l'Étape 2 entière (verrous, commit de maturation, `/send` — limite posée à
l'ouverture), et le constat de compaction.

## Portée

1. **`tools/sdd/preflight.mjs`** — les trois verbes de D1 au dispatch
   (`main`, l.916-922) et à l'`USAGE` (l.728-731) ; `parseArgs` (l.702-714)
   étendu : `--ticket` répétable (D5), `--phase`, `--before`, `--after` ; un
   drapeau inconnu fait échouer (`2`) — changement de contrat (D5). Fonctions exportées
   neuves : `checkoutPrincipal(root, run)`, `lireDependances(root, id)` (motifs
   de D2, frontmatter `blockedBy` en liste `A, B`), `classerDependances(…)`,
   `parseEscalationsLine(line)`, `diffEscalations(before, after, id)`.
   `resolveTicket` (l.131-155) rend en plus le champ `blockedBy` brut ; les
   champs existants du JSON de `resolve` ne changent pas.
2. **`commands/sdd-run-lot.md`** — Étape 0 : la résolution, le checkout
   principal, la relecture, la table des régimes et la maturation hors `main`
   deviennent un appel à `preflight lot` et la lecture de ses champs ; la prose
   garde **ce que fait la passe** de chaque régime et de chaque anomalie (arrêt
   avant le premier maillon, relais du message). Étape 1 : `<IDS_A_MATURER>` est
   le champ `aMaturer` du même appel. Étape 2.5 :
   l'appel `preflight deps` sur tout le lot, relu **après** l'Étape 2 ; la
   question et la règle du `oui` restent. Étape 3, points 1, 3, 5, 6 : relectures
   par `lot --phase cycle` sur l'id, captures `escalations` dans deux fichiers,
   diff par `escalations-diff`. § Compaction : la ligne de reprise se calcule depuis
   `lot` (champ statut relu).
3. **`commands/sdd-run-ticket.md`** § Étape 4 — les motifs (l.325-328) et la
   conduite de résolution cross-repo (l.334-352) sont remplacés par l'appel
   `deps --ticket <TICKET-ID>` et la lecture de `soucis` ; les deux questions
   (non livré, introuvable) restent, mot pour mot. Net négatif attendu ; la
   taille reste ≤ `PLAFOND_SKILL`
   (`__tests__/skill-size-ceiling-coherence.test.js:813`), sans rehausse.
4. **`tools/sdd/points-d-arret.json`** — entrées de `sdd-run-lot.md`
   (l.229-257 aujourd'hui) recalées sur la prose restante (T6/T7 de
   `__tests__/points-d-arret-coherence.test.js`).
5. **`__tests__/sdd-run-lot-coherence.test.js`** — L7, L10, L15, L16, L18, L19
   à L25 assertent la prose retirée (commandes git de l'Étape 0, table des
   régimes, « **sans** le numéro de ligne », « **premier champ** »). Chacun est
   soit réécrit sur l'appel au verbe qui porte désormais la règle, soit retiré
   quand le test de code de D1 la garde ; le rapport nomme chaque retrait et son
   remplaçant.
6. **Bandeaux de supersession** — `specs/skill-125.md` § Hors-scope (« ni verbe
   ajouté », ancre l.235 de `__tests__/preflight-contract-bandeau-coherence.test.js`)
   et toute section listée dans la table `POINTS` de ce test que l'ajout de verbes
   rend fausse par omission ; la table reçoit l'entrée de SKILL-234.

## Hors-scope

- **L'Étape 2 de `/sdd-run-lot`** (D4) : elle écrit sur `main`.
- **Normaliser un id non canonique** (`skill 233` → `SKILL-233`) ou proposer
  l'id proche d'une faute de frappe : signalé par trois candidats du pool
  global, c'est un autre comportement de `lot`, à ouvrir à part.
- **La « Limite déclarée » de § Compaction** (compaction vue au ticket suivant
  seulement) : inchangée.
- **Le contrat de `resolve` sur un id ambigu** : SKILL-236, après ce ticket.

## Tests

Fichier existant par sujet : `__tests__/sdd-preflight-coherence.test.js`, mêmes
fabriques de dépôts temporaires (`initRepoAt`, `writeSpec`, `setHome`).

- **`lot`** : lot nominal de deux ids `maturing` → `dans-la-passe` × 2,
  `anomalies` vide ; `todo` → `dans-la-passe` ; `merged` et `shipped` →
  `saute` ; `wip`, `parked`, `wont` → `anomalie` avec motif ; id ambigu sans
  `--repo` → `anomalie` ; `--phase cycle` : id absent du checkout principal →
  anomalie, `maturing` → anomalie, `todo` → lancer ; aucune commande git de
  `lot` sans `--no-optional-locks` (stub `run` qui trace les arguments) ; id introuvable → `anomalie` dont le message est celui de
  `resolve` ; deux racines → anomalie `multi-depots` nommant les deux ; id
  `todo` dont la spec est modifiée non commitée → anomalie maturation hors
  `main` ; idem par un commit de branche absent de `main` ; id présent dans un
  worktree et absent du checkout principal → statut repris de la résolution ;
  `aMaturer` contient les `maturing` et le `todo` porteur, pas un `todo` sans
  escalade ni un `merged` porteur (le lancement du CLI est injecté par `run`) ; `checkoutPrincipal` depuis un
  worktree rend le checkout principal.
- **`deps`** : chaque motif de D2 reconnu (un cas par motif) ; bloqueur dans le
  lot avant → aucun souci ; après → souci « ordre contraire » avec statut ;
  hors lot `merged`/`shipped` → rien ; hors lot `todo` → souci avec statut ;
  introuvable → souci, racines scannées listées ; bloqueur trouvé seulement
  dans `$HOME/.claude` (via `setHome`) → statut relu là ; bloqueur trouvé
  seulement dans la racine de session → statut relu là ; bloqueur du lot placé
  après l'id mais `merged` → rien (pas « ordre contraire ») ; id relu `wip`
  dans un lot de plusieurs `--ticket` → `non-controle` ; un seul `--ticket`
  relu `wip` dont le bloqueur est `todo` → souci avec statut (contrôlé) ; un
  seul `--ticket` → pas de régime d'ordre. Négatifs de
  grammaire : `` `Dépend de X` `` en span de code, `Dépend de SKILL-NN`,
  `Bloqué par TICKET-X`, un titre `## Dépend de` sans id → aucune dépendance.
- **`escalations-diff`** : escalade neuve de l'id → `nouvelles` ; escalade
  préexistante déplacée (même clé, autre ligne) → rien ; `SKILL-15` ne compte
  pas une ligne de `SKILL-153` ; un titre qui cite un autre id ne compte pas ;
  « aucune escalade ouverte. » → aucune clé ; deux escalades de même clé avant,
  trois après → une nouvelle.
- **Arguments (D5)** : flag inconnu → `2` sur chacun des cinq verbes,
  `resolve` et `locate` compris ; `resolve --ticket A --ticket B` → `2` ;
  `resolve` avec un seul `--ticket` → JSON inchangé (non-régression) ;
  `escalations-diff` sans `--before` → `2` ; fichier absent → `1` avec message.
- **Garde de dérive (D3)** : le bundle installé, lancé sur un dépôt temporaire
  porteur d'une escalade, rend une ligne que `parseEscalationsLine` lit en
  `{id, fichier, titre}`.
- **Mutation-témoin** : remplacer l'égalité stricte de l'id par `includes` fait
  rougir le cas `SKILL-15`/`SKILL-153`.

## Vérification

```bash
npx vitest run sdd-preflight sdd-run-lot points-d-arret preflight-contract skill-size-ceiling
npm test
node tools/sdd/preflight.mjs lot --ticket SKILL-233 --ticket SKILL-234 --session-root "$(git rev-parse --show-toplevel)"
```

La dernière commande, jouée depuis le worktree du cycle, rend un JSON dont
`checkoutPrincipal` est la racine de `claude-config`. Pendant le cycle,
SKILL-234 y est relu `wip` et sort donc en `anomalie` (attendu, pas un échec) ;
SKILL-233, livré avant lui dans le lot, sort `saute`.

## Challenge

Maturation du 2026-11-19, dosage cas 2 (archi · sceptique) ; numéros propres à
ce ticket. Toutes les issues : préco non contestée.

1. « Drapeau inconnu → 2, comme aujourd'hui » faux (`resolve --bogus` sort `0`)
   — révisée : D5 déclare le changement de contrat pour les cinq verbes.
2. `--ticket` répétable dans le `parseArgs` partagé, lu en chaîne par
   `resolve`/`locate` — révisée : refus `2`, non-régression testée.
3. La relecture de l'Étape 3 réutilisait le repli de départ — révisée :
   `--phase cycle`.
4. Priorité « sauté » contre « ordre contraire » et exclusion des ids non `todo`
   non écrites — révisées, testées.
5. Grammaire de l'id capturé non spécifiée — révisée, négatifs testés.
6. Changement de comportement de l'Étape 4 de `/sdd-run-ticket` non déclaré —
   révisée (D2).
7. `git status` sur un checkout live sans `--no-optional-locks` — révisée.
8. Cas `ambiguous`, `todo`, `shipped` de `lot` non testés — révisée.
9. Vérification : SKILL-234 relu `wip` pendant le cycle — révisée.
10. La recherche d'un bloqueur oubliait la racine de session — révisée.
11. Seconde définition du checkout principal — défendue : celle de la prose
    actuelle, partagée avec SKILL-235 ; `send.mjs` garde la sienne pour son
    fast-forward (D1).
12. Circularité `--escalations` / checkout principal — révisée : `lot` lance
    lui-même le CLI.
13. Contrat texte d'`escalations` entre deux dépôts sans garde de dérive —
    révisée : test sur le bundle installé (D3).
14. Numéros de ligne relevés avant SKILL-233 — révisée (note de datation).

## Escalades (D10)

### E1 (finding 1) — `deps` ne contrôle que les `todo`, `/sdd-run-ticket` relance aussi des `wip`
→ Traitée sur place (2026-11-19).

- **Finding** : n° 1 du registre de l'Étape 6.6 (cycle du 2026-11-19, revue
  `deep`, relevé par les trois relecteurs), disposé `escaladé — E1`.
- **Ce que la gate a trouvé** : `constatDeps` (`tools/sdd/preflight.mjs`,
  branche `if (statut !== 'todo')`) rend `regime: 'non-controle'` et
  `soucis: []` pour tout id relu autre que `todo`. Or `/sdd-run-ticket` laisse
  passer un ticket `wip` à son Étape 1.5 après confirmation (relance d'un cycle
  interrompu), puis son Étape 4 lit `soucis` : vide → continuer. Le contrôle
  des dépendances d'un ticket `wip` relancé disparaît, alors qu'avant ce ticket
  la prose de l'Étape 4 le faisait quel que soit le statut. Même effet quand le
  worktree de session lit `todo` et que le checkout principal porte déjà `wip`.
- **Pourquoi l'implémenteur ne pouvait pas le corriger** : deux clauses de
  cette spec s'excluent sur ce cas. D1 (puce `deps`) : « Seuls les ids dont le
  statut relu est `todo` sont contrôlés (les autres sortent `non-controle`) »,
  confirmé par le § Tests (« id relu `wip` → `non-controle` », cas DEP-10).
  D2 : l'Étape 4 de `/sdd-run-ticket` « garde sa question et sa conduite », et
  ne déclare que deux changements de comportement (lieu de relecture du
  statut, racine de session ajoutée). Toute correction viole l'une des deux.
- **Issues possibles, non tranchées** :
  - (a) la forme à un seul `--ticket` (celle de `/sdd-run-ticket`) contrôle
    tout statut ; DEP-10 change, et la règle « `todo` seul » ne vaut plus que
    pour le lot ;
  - (b) `deps` expose aussi les dépendances classées d'une entrée
    `non-controle`, hors de `soucis`, et l'Étape 4 de `/sdd-run-ticket` les lit ;
    § Portée 3 (« la lecture de `soucis` ») est amendé ;
  - (c) garder le comportement livré, et l'ajouter aux changements déclarés de
    D2 : un ticket `wip` relancé n'a plus de contrôle de dépendances.
- **Diagnostic de méthode** : la cause est une clause fausse de la spec (deux
  clauses qui s'excluent). Contrôle qui aurait dû l'attraper : **4** — relire
  ses propres clauses les unes contre les autres (D1, écrite pour le lot, contre
  D2, qui promet la conduite inchangée au second appelant).
- **Arbitrage (2026-11-19, tranché par l'utilisateur)** : option **(a)**. D1
  (puce `deps`) et le § Tests sont amendés sur place : la forme à un seul
  `--ticket` contrôle tout statut ; la règle « `todo` seul » ne vaut que pour
  la forme à plusieurs `--ticket`.
