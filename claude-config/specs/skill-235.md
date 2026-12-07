---
id: SKILL-235
title: backlog-transition (tools/flow) : verbes de démarrage et de rollback du backlog ; write.mjs : findings par fichier JSON
type: ticket
status: shipped
priority: must
kind: feature
blockedBy: SKILL-234
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-11-19
---

# SKILL-235

## Problème

Trois séquences de `commands/sdd-run-ticket.md` sont du shell écrit en prose, que
l'orchestrateur recopie et exécute :

- Étape 5.5 : le bloc qui pose le statut `wip` et le commite sur `main` ;
- Étape 6 : son rollback, quasi identique (« même MAIN, même garde, mêmes PATHS,
  même --only »), joué quand le harnais refuse le lancement de l'implémenteur ;
- Étape 6.8 : l'écriture de la mesure, où les titres de findings passent en
  arguments de ligne de commande.

Le dernier point est un risque d'injection que le skill reconnaît lui-même : un
titre de finding qui cite une commande peut s'exécuter dans le shell de
l'orchestrateur, d'où une règle de guillemets et de remplacement d'apostrophe
tenue à la main. Les deux premiers obligent le fichier à porter des interdits de
forme (« ne jamais écrire un dollar suivi d'un chiffre dans ce fichier »).

Arbitré avec l'utilisateur le 2026-11-19 (revue du workflow SDD, proposition 1c) :
le démarrage et le rollback deviennent des verbes de `tools/sdd/gate.mjs` ; la
mesure reçoit ses findings par un fichier JSON au lieu d'arguments.

Constats issus d'un audit délégué, non relus ligne à ligne à l'ouverture — à
rejouer à la maturation : les numéros de ligne des trois blocs, et l'existence
d'une séquence voisine déjà codée dans `tools/flow/backlog-hook.mjs` (hooks
`merge` et `ship`), candidate au partage.

## Décision

**D1 — Domicile : `tools/flow/backlog-transition.mjs`, pas `tools/sdd/gate.mjs`.**
Écart à l'arbitrage d'ouverture, constaté à la maturation : `gate.mjs` porte
une doctrine écrite et testée incompatible avec des verbes qui écrivent —
« n'écrit nulle part », seul import local `./preflight.mjs`, aucune mention de
`tools/backlog` (`gate.mjs:14-27` ; tests n°53 et n°54 de
`__tests__/sdd-gate-coherence.test.js`, l.1050 et l.1061), et il a déjà un verbe
`start` (gate de revue, `mainStart` l.338, tests n°32-39). La séquence voisine,
`runBacklogHook` de `tools/flow/backlog-hook.mjs` (l.70-121 : hook, chemins lus
dans `backlog.json`, `add`, `commit -q --only`, constat `NON COMMITE`), vit dans
`tools/flow`, comme le verrou (`verrou.mjs`). Le nouveau script la réutilise.

**D2 — Deux verbes, verrou inclus.**

- `start --repo <racine_cible> --ticket <ID>` : prend le verrou de `main`
  (`prendreVerrou`, `verrou.mjs:181`, attente bornée à `VERROU_ATTENTE_MAX_MS`),
  joue `backlog.mjs hook start <ID>` dans le checkout principal, commite
  `backlog.json`, la spec lue dans `backlog.json` et `specs/backlog.md` par
  `commit -q --only -m "chore(backlog): start <ID>"`, relâche le verrou.
- `unstart --repo <racine_cible> --ticket <ID>` : même verrou, `backlog.mjs set
  <ID> status=todo`, commit `chore(backlog): unstart <ID>` conditionné au code 0
  de `set`, relâche.

Le processus tient le verrou pendant tout son travail : le `--bail` de
`verrou-cli` (fait pour un processus qui sort aussitôt, `verrou-cli.mjs:22-25`)
n'est plus nécessaire. `prendreVerrou` étant `async` (`verrou.mjs:181`),
`main(argv, deps)` rend une `Promise` de `{code, stdout, stderr}` ; les tests
l'attendent.

**Le checkout** où le hook et le commit se jouent est le checkout principal au
sens de `checkoutPrincipal` de `tools/sdd/preflight.mjs` (SKILL-234 : première
entrée de `git worktree list`, la définition du `MAIN` de la prose actuelle),
importé, jamais recodé — d'où `blockedBy: SKILL-234`.

**Sorties, une ligne, toutes en code `0`** (constat ; le skill arbitre) :
`START OK` (transition commitée) · `START SANS EFFET` (hook en succès, aucune
transition : ticket déjà hors `todo`) · `START ECHEC HOOK` suivie de la sortie du
hook (code non nul du bundle) · `START SANS OUTIL` (bundle backlog absent :
le no-op d'aujourd'hui, `[ -f "$TOOL" ]`) · `START NON COMMITE` suivie des
chemins sales ; et leurs pendants `UNSTART …` (`UNSTART ECHEC SET` pour un `set`
en échec). Le skill traite `START ECHEC HOOK` en **anomalie** (STOP avant
l'implémenteur), comme la règle du checkout live l'exige aujourd'hui (« si le
hook échoue, arrête et signale », `sdd-run-ticket.md`, § Étape 5.5). Codes non
nuls : `12` verrou non obtenu (même valeur que `verrou-cli`), `2` usage, `1`
exception.

**Partage de la séquence de commit.** `runBacklogHook` avale aujourd'hui l'échec
du hook (« la séquence continue », `backlog-hook.mjs:89-91`) et ne commite que
les ids de `parseShipIds`. La séquence `add` → `diff --cached` →
`commit -q --only` → constat est extraite de `runBacklogHook` en une fonction
exportée de `backlog-hook.mjs` (chemins dérivés d'une liste d'ids lue dans
`backlog.json`, message de commit en paramètre), appelée par `runBacklogHook`
**et** par `unstart` (dont les ids sont le seul `--ticket`, `set` n'émettant
aucune ligne `[backlog:hook]`) — une seule copie. `runBacklogHook` rend en plus
le code du hook, pour distinguer « échec » de « sans transition » ; ses
appelants actuels (`send.mjs`, `deploy.mjs`) gardent leur message
(`chore(backlog): ${event}`, l.110) et leur conduite. Le script de D1 lance le
bundle backlog en **sous-processus** et ne l'importe jamais.

**D3 — La mesure reçoit ses findings par fichier.** `tools/review-log/write.mjs`
remplace `--finding` (répétable) par `--findings-file <chemin>` : un tableau
JSON d'objets `{i, reviewers, disposition, severity, ref, title}`, soumis aux
mêmes contrôles que `parseFindingSpec` aujourd'hui (l.158-227 : `i` entier ≥ 1,
`disposition` dans `DISPOSITIONS`, `severity` `null` ou dans `SEVERITES`, `ref`
seulement sur `corrigé`/`E2`, titre non vide). L'orchestrateur écrit ce fichier
par l'outil `Write` (jamais assemblé en shell), dans son répertoire temporaire,
et passe à `node` le **chemin absolu natif** que `Write` a reçu (sous Windows,
`C:\…` ou `C:/…`, jamais une forme MSYS `/c/…` ou `/tmp/…`, que `node.exe` ne
résout pas) ; `write.mjs` ne le supprime pas. **Sans `--findings-file`** :
zéro finding — c'est la variante dosage `none` ; un tableau vide `[]` vaut
aussi zéro finding. `--ticket` reste un argument de ligne de
commande : `extractRecordWrites` (`write.mjs:898-913`) le repère dans le
transcript. Le titre d'un finding ne transite plus par le shell : la règle des
guillemets simples et de l'apostrophe typographique disparaît avec son risque.

## Portée

1. **`tools/flow/backlog-transition.mjs`** (neuf) — D2, `main(argv, deps)` qui
   rend `{code, stdout, stderr}` sans `process.exit` (même forme que
   `gate.mjs:500-524`), wrapper en fin de fichier.
2. **`tools/flow/backlog-hook.mjs`** — paramètre de message optionnel (D2).
3. **`tools/review-log/write.mjs`** — D3 : `--findings-file` dans les drapeaux
   (`STRING_FLAGS`, l.94-105), `--finding` retiré (un `--finding` donné fait
   échouer, code 1, comme tout drapeau inconnu) ; validation des objets
   factorisée avec `parseFindingSpec` ou qui la remplace ; fichier absent ou
   JSON invalide → code 1, rien écrit.
4. **`commands/sdd-run-ticket.md`** —
   - Étape 5.5 (l.450-528 aujourd'hui) : le `prendre` en arrière-plan, le bloc
     de commit (l.487-508) et le `relacher` deviennent **un** lancement de
     `backlog-transition.mjs start`, par l'outil Bash avec
     `run_in_background: true` ; lecture de la ligne de sortie ; `12` →
     anomalie, comme aujourd'hui. Les interdits du checkout live (l.513-528)
     restent.
   - Étape 6, entre `<!-- REFUS-AGENT -->` et `<!-- /REFUS-AGENT -->` : la
     consigne du `prendre` (l.659-664) et le bloc (l.666-685) deviennent un
     lancement de `backlog-transition.mjs unstart`, même conduite ; les
     marqueurs restent (SKILL-238 extraira ce bloc ensuite).
   - Étape 6.8 (l.1780-1886) : l'orchestrateur écrit le fichier de findings,
     puis appelle `write.mjs … --findings-file <chemin>` ; la grammaire
     `<i>|<relecteurs>|…` et la règle des guillemets (l.1804-1837) sont
     remplacées par la forme des objets JSON ; la variante dosage `none` n'a pas
     de fichier.
   - Les deux commentaires « ⛔ Ne JAMAIS écrire un dollar suivi d'un chiffre »
     (l.488, l.668) disparaissent avec leurs blocs ; l'interdit F1 de
     `commands-shape-coherence` (l.210-235) reste en vigueur sur tout
     `commands/`.
   - Taille ≤ `PLAFOND_SKILL` (`__tests__/skill-size-ceiling-coherence.test.js:813`),
     sans rehausse ; net négatif attendu.
5. **`commands/sdd-run-lot.md`** — aucun changement : son commit de maturation
   (Étape 2) garde `verrou-cli`, qui reste.
6. **`tools/sdd/points-d-arret.json`** — entrées de l'Étape 5.5 (l.135-137) et
   de l'Étape 6 (l.141-144) recalées sur la prose restante.
7. **Tests qui ancrent la prose retirée** — réécrits sur l'appel au script, ou
   retirés quand un test de code le garde ; le rapport nomme chaque retrait :
   `agent-refusal-rollback-coherence` (n°2, 3, 4, 10, 13, 18), 
   `flow-verrou-cli-coherence` (`garde()`, l.256-300, pour les ancres
   `hook start` et `set … status=todo`), `hook-spec-path-coherence`
   (`BLOCS`, « exactement 5 blocs »), `desuivi-only-exception-coherence`
   (l.157-171), `commands-shape-coherence` (l.3463-3482), 
   `review-log-wiring-coherence` (l.124-171), `reference-hors-skill-coherence`
   (l.184-195), `severite-finding-coherence` (l.401-476),
   `dispositions-control-coherence` (l.662) ; et `review-log-write-coherence`
   pour `parseArgs`/`parseFindingSpec`.
8. **`docs/sdd-run-ticket.md`** — l.232-260 (motifs du verrou des commits
   `start`/`unstart`) : mis à jour pour dire que le verrou est pris par le
   script ; l.183-215 (grammaire `--finding`, « Guillemets simples autour de
   `--finding` ») : réécrites sur `--findings-file`, ancres de
   `reference-hors-skill-coherence` suivies.
9. **Titre du ticket** — passé par l'outil (`set SKILL-235 title=…`) pour nommer
   le domicile retenu en D1.
10. **Effets de bord du retrait des blocs** (ajouté par l'arbitrage de
    l'escalade E1, 2026-11-19) — les renvois et commentaires que le retrait des
    blocs de l'Étape 5.5 rendait faux : `prompts/impl-same.md` (renvoi à
    l'avertissement retiré, rendu autonome), `tools/flow/send.mjs` et
    `tools/flow/verrou-cli.mjs` (commentaires « `start`/`unstart` par
    `verrou-cli` »), `tools/flow/verrou.mjs` (doc de `fichierVerrou`, en-tête)
    et `__tests__/flow-verrou-coherence.test.js` (liste `PRENEURS`).

Numéros de ligne de ce ticket : relevés le 2026-11-19, avant SKILL-233 et
SKILL-234 (qui touchent les mêmes fichiers, `hook-spec-path-coherence` et
`points-d-arret.json` compris) ; l'ancre qui fait foi est le titre de section
ou la locution citée, et un compte figé (« exactement N blocs ») suit l'état
trouvé au codage.

## Hors-scope

- Extraire le refus d'agent en `steps/` : SKILL-238 (qui dépend de ce ticket).
- Le verrou du commit de maturation de `/sdd-run-lot` (Étape 2).
- Les hooks `merge`/`ship` de `/send` : déjà en code (`runBacklogHook`).

## Tests

Fichier neuf, nommé d'après son sujet : `__tests__/backlog-transition-coherence.test.js`
(dépôt temporaire avec un `backlog.json`, `deps` injectés pour le bundle
backlog et le verrou).

- `start` sur un ticket `todo` → hook appelé, commit `chore(backlog): start <ID>`
  avec exactement `backlog.json`, la spec et `specs/backlog.md`, sortie
  `START OK`, verrou relâché ; ticket non `todo` → `START SANS EFFET`, aucun
  commit ; un fichier de l'index stagé par ailleurs n'entre pas dans le commit
  (`--only`) ; échec du commit → `START NON COMMITE` + chemins ; verrou non
  obtenu → `12`, rien joué ; verrou toujours relâché, même sur exception ; hook
  en échec → `START ECHEC HOOK`, aucun commit ; bundle absent →
  `START SANS OUTIL`.
- `unstart` : `set` en succès → commit `unstart`, `UNSTART OK` ; `set` en échec
  → `UNSTART ECHEC SET`, aucun commit ; commit en échec → `UNSTART NON COMMITE` ;
  un fichier stagé par ailleurs n'entre pas dans le commit.
- Arguments : verbe inconnu, `--ticket` absent, drapeau inconnu → `2`.
- Un cas **sans `deps` injectés** : vrai dépôt git temporaire avec `backlog.json`
  et une spec `todo`, bundle installé (`tools/backlog/backlog.mjs`), lancé
  depuis un worktree de ce dépôt → le commit `start` atterrit sur le checkout
  principal, pas dans le worktree.
- Le source du script ne contient pas d'`import` de `tools/backlog`.
- Mutation-témoin : retirer `--only` de la fonction de commit partagée fait
  rougir les cas d'index stagé de `start` **et** d'`unstart`.
- `backlog-hook` (fichier existant `flow-backlog-hook-coherence`) : message
  personnalisé respecté ; message par défaut inchangé.
- `write.mjs` (fichier existant `review-log-write-coherence`) : un cas par
  contrôle de D3 sur les objets ; `--finding` refusé ; fichier absent → 1 ;
  JSON non tableau → 1 ; sans `--findings-file` → fiche à zéro finding ; `[]`
  → idem ; un titre contenant `` `id` `` et `$(id)` est écrit
  tel quel dans la fiche.
- Câblage (`review-log-wiring-coherence`, `agent-refusal-rollback-coherence`) :
  l'Étape 6.8 nomme `--findings-file` et l'outil `Write` ; elle ne contient plus
  `--finding '` ; l'Étape 5.5 et le bloc REFUS-AGENT lancent
  `backlog-transition.mjs` avec `run_in_background: true`.

## Vérification

```bash
npx vitest run backlog-transition flow-backlog-hook review-log agent-refusal flow-verrou hook-spec-path desuivi-only commands-shape severite-finding dispositions-control reference-hors-skill points-d-arret skill-size-ceiling
npm test
```

## Challenge

Maturation du 2026-11-19, dosage cas 2 (archi · sceptique) ; numéros propres à
ce ticket.

1. **Domicile des verbes** (doctrine de `gate.mjs` incompatible, verbe `start`
   déjà pris ; titre devenu faux) — révisée : `tools/flow/backlog-transition.mjs`,
   titre passé par l'outil. **Tranchée par l'utilisateur** (option a, contre
   l'amendement de la doctrine de `gate.mjs`).
2. Échec du hook indistinguable de « sans transition » — révisée :
   `START ECHEC HOOK` → anomalie. Préco non contestée.
3. Bundle absent sans sortie définie — révisée : `START SANS OUTIL`. Préco non
   contestée.
4. `unstart` ne peut pas réutiliser `runBacklogHook` — révisée : séquence de
   commit extraite et partagée. Préco non contestée.
5. `prendreVerrou` async contre un modèle synchrone — révisée. Préco non
   contestée.
6. `docs/sdd-run-ticket.md` l.183-215 (doc `--finding`) hors Portée — révisée
   (Portée 8). Préco non contestée.
7. Dosage `none` et tableau vide non spécifiés pour `write.mjs` — révisée.
   Préco non contestée.
8. Forme du chemin passé à `node` — révisée (chemin natif). Préco non
   contestée.
9. Aucune exécution réelle — révisée : un test sur vrai dépôt git, bundle
   installé. Préco non contestée.
10. Checkout du commit non défini — révisée : `checkoutPrincipal` de SKILL-234,
    `blockedBy`. Préco non contestée.
11. Mutation `--only` sans cible pour `unstart` — révisée. Préco non contestée.
12. Compte « exactement 5 blocs » figé avant SKILL-233 — révisée (note : le
    compte suit l'état trouvé). Préco non contestée.
13. Garde « aucun import du bundle » absent pour le script neuf — révisée
    (test). Préco non contestée.

## Escalades (D10)

### E1 (finding 5) — retouches hors du § Portée fermé, sans convention qui les désigne
→ Traitée sur place (2026-11-19).

- **Finding** : n° 5 du registre de l'Étape 6.6 (cycle du 2026-11-19, revue
  `deep`, relevé par deux relecteurs sur trois), disposé `escaladé — E1`.
- **Ce que la gate a trouvé** : le diff touche des fichiers que le § Portée
  (points 1 à 9) ne nomme pas et qu'aucune convention nommée du dépôt ne
  désigne : `prompts/impl-same.md` (l.39-40, renvoi à « l'avertissement de
  l'Étape 5.5 », retiré par ce ticket, rendu autonome), `tools/flow/send.mjs`
  (l.45-50) et `tools/flow/verrou-cli.mjs` (l.5-10), dont les commentaires
  disaient « `start`/`unstart` par `verrou-cli` ». La correction du finding 4
  y ajoute `tools/flow/verrou.mjs` (doc de `fichierVerrou`, en-tête) et
  `__tests__/flow-verrou-coherence.test.js` (liste `PRENEURS`). Ce sont des
  effets de bord du retrait des blocs bash (contrôle 2 de la méthode), qui
  n'ont pas été déroulés à la maturation.
- **Pourquoi l'implémenteur ne pouvait pas le corriger** : les deux issues
  sont des décisions de portée (le *quoi*). Revenir sur les retouches
  recréerait un renvoi mort dans un prompt partagé et des commentaires faux ;
  les garder demande d'amender le § Portée.
- **Issues possibles, non tranchées** :
  - (a) amender le § Portée pour y inscrire ces cinq fichiers, retouches
    gardées telles quelles ;
  - (b) revenir sur ces retouches et ouvrir un ticket à part pour les
    renvois et commentaires périmés.
- **Diagnostic de méthode** : la cause est une clause fausse de la spec (un
  § Portée fermé qui omet des porteurs du geste). Contrôle qui aurait dû
  l'attraper : **2** — dérouler l'effet de bord du geste prescrit (supprimer
  les blocs de l'Étape 5.5 périmait ce qui les citait).
- **Arbitrage (2026-11-19, tranché par l'utilisateur)** : option **(a)**. Le
  § Portée est amendé sur place (point 10) ; les retouches livrées restent.
