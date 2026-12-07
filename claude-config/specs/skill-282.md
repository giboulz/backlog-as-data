---
id: SKILL-282
title: Verrou de main : un détenteur au PID réattribué est reconnu orphelin par l'heure de démarrage de son processus
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-12-05
---

# SKILL-282

Ticket traitant de l'escalade **E1 (finding 5)** de [SKILL-280](skill-280.md)
(§ Escalades (D10)), arbitrée le 2026-12-05 par l'utilisateur : issue 3, le
contrôle d'identité du processus.

## Symptôme

Depuis SKILL-280 (D3), un verrou de `main` au contenu lisible, sans bail, dont le
PID est vivant n'est **jamais** orphelin, quel que soit son âge, et un preneur
attend sans borne derrière lui. La vivacité se juge sur le seul PID
(`pidVivant` de `tools/flow/verrou.mjs` : `process.kill(pid, 0)`).

Un preneur tué sans passer par son `finally` — un `/deploy` dont on ferme la
conversation en plein E2E, une tâche d'arrière-plan tuée — laisse
`<git-common-dir>/flow-send.lock` (ou la réservation `flow-send.lock.deploy`)
avec son PID. Quand Windows réattribue ce PID à un autre processus, le verrou
passe pour tenu par un vivant : **toute la file** (`/send`, `/deploy`, commits
`start`/`unstart`, maturations) attend indéfiniment, jusqu'à ce que
l'utilisateur retire le fichier à la main. C'est le scénario du finding 5 de la
gate de SKILL-280 ; il n'a pas été reproduit sur la machine (la réattribution
d'un PID ne se provoque pas à la demande) — c'est un défaut de conception, lu
dans le code.

## Cause racine

Le jugement « vivant » confond deux régimes que D3 n'a pas distingués (diagnostic
de méthode de l'escalade : contrôle 3) : **le processus qui a pris le verrou est
encore là**, et **un processus quelconque porte aujourd'hui ce numéro**. Un PID
seul ne dit pas lequel. Ce qui les distingue est l'**heure de démarrage** du
processus : celui qui a écrit le verrou a démarré **avant** le `ts` qu'il y a
écrit ; un processus qui a reçu le numéro après coup a démarré **après**.

## Correction attendue

> C1 amendée par SKILL-284 : orphelin seulement au-delà d'une marge de 5 s.

- **C1 — l'identité du détenteur.** Pour un contenu lisible **sans bail** (verrou
  ou réservation), quand `pidVivant(pid)` est vrai, le jugement demande l'heure
  de démarrage du processus `pid`. Elle est **postérieure** au `ts` du contenu →
  **orphelin**, motif `pid-reattribue` (même retrait que les autres orphelins :
  relecture avant retrait, ligne `[flow] verrou orphelin retiré (pid-reattribue)`).
  Elle est antérieure ou égale → vivant, comme aujourd'hui. Elle est
  **inconnue** (commande en échec, sortie illisible, plateforme non prise en
  charge) → vivant, comme aujourd'hui : le régime de D3 (attente, ligne de
  rappel) reste le repli, jamais un vol.
- **C2 — la lecture de l'heure de démarrage**, une fonction injectable de
  `verrou.mjs` (`heureDemarrage(pid) → number | null`, millisecondes depuis
  l'époque) :
  - `win32` : `powershell.exe -NoProfile -NonInteractive -Command
    "(Get-CimInstance Win32_Process -Filter 'ProcessId=<pid>').CreationDate.ToUniversalTime().ToString('o')"`,
    sortie ISO analysée par `Date.parse` ; `<pid>` est un entier validé avant
    d'entrer dans la commande ;
  - autres plateformes : `ps -o lstart= -p <pid>` (format local de `ps`, analysé
    par `Date.parse`) ; une sortie non analysable → `null`.
  - Tout échec (code non nul, sortie vide, exception, délai dépassé) → `null`.
    Délai de la commande borné à 5 s.
- **C3 — le coût borné.** La commande coûte ~0,7 s sous Windows (constat
  ci-dessous). `prendreVerrou` retente toutes les 5 s : l'identité d'un même
  détenteur (même contenu) n'est **re-vérifiée qu'au plus toutes les 60 s**, la
  dernière réponse étant gardée pour ce contenu entre deux vérifications. Un
  nouveau contenu (changement de détenteur) déclenche une vérification immédiate.
- **C4 — les détenteurs à bail ne changent pas** : leur PID est celui d'un
  `verrou-cli prendre` déjà sorti (SKILL-230) ; ils restent jugés sur leur bail.

## Portée

1. `tools/flow/verrou.mjs` — `heureDemarrage` (C2, exportée, `spawnSync`
   injectable), `jugerOrphelin` (C1 : nouvelle dépendance injectable
   `heureDemarrage`, motif `pid-reattribue`), `prendreVerrou` (C3 : cache par
   contenu avec horloge injectée ; dépendance `heureDemarrage` passée au
   jugement). Commentaire de tête : le régime `pid-reattribue`, le repli sur D3
   quand l'heure est inconnue.
2. Les quatre preneurs (`send.mjs`, `deploy.mjs`, `verrou-cli.mjs`,
   `backlog-transition.mjs`) injectent déjà `pidVivant` dans leurs `deps` : ils
   gagnent `heureDemarrage` de la même façon (défaut : la fonction réelle), pour
   que leurs bancs de test restent sans processus réel.
3. `commands/send.md` — la phrase sur l'attente sans limite (SKILL-280) dit qu'un
   détenteur dont le numéro de processus a été réattribué est reconnu et retiré
   automatiquement ; la ligne de rappel reste pour le cas où l'heure de démarrage
   n'est pas lisible.
4. `specs/skill-280.md` — bandeau de supersession d'une ligne en tête de la
   section D3 : « Amendée par SKILL-282 : un PID vivant mais réattribué
   (processus démarré après le `ts`) est orphelin. »
5. Tests : `__tests__/flow-verrou-coherence.test.js` (C1 à C4) et les bancs des
   quatre preneurs, qui injectent `heureDemarrage`.

Porteurs à reprendre ou laisser vrais (moyen : `grep -rn "pidVivant\|jamais
orphelin\|quel que soit son âge" tools/flow commands __tests__`).

## Tests

`flow-verrou-coherence` (`fs`, horloge, `sleep`, `pidVivant`, `heureDemarrage`
injectés) :
- `jugerOrphelin`, lisible sans bail, PID vivant :
  - démarrage < `ts` → non orphelin ;
  - démarrage > `ts` → orphelin, motif `pid-reattribue` ;
  - démarrage `null` → non orphelin (repli D3) ;
- même cas avec un **bail** valide et un démarrage > `ts` → jugé sur le bail, pas
  sur l'identité (C4) ;
- réservation lisible, PID vivant, démarrage > `ts` → orpheline et retirée ;
- `prendreVerrou` : détenteur au PID réattribué → verrou retiré avec une ligne
  `[flow] verrou orphelin retiré (pid-reattribue)`, puis pris ;
- cache (C3) : sur 5 min d'attente derrière le même contenu, `heureDemarrage`
  est appelée au plus 6 fois (une à l'entrée, puis au plus une par minute) ; un
  changement de contenu déclenche un appel immédiat ;
- `heureDemarrage` (avec `spawnSync` injecté) : sortie ISO → millisecondes ;
  sortie vide, code non nul, exception, sortie non analysable → `null` ; un `pid`
  non entier n'atteint jamais `spawnSync` ; `win32` → la commande PowerShell
  ci-dessus, autre plateforme → `ps -o lstart=`.
- Mutation-témoin : inverser la comparaison (démarrage < `ts` → orphelin) → les
  cas « démarrage < `ts` » et « démarrage > `ts` » rougissent tous deux.

Bancs des quatre preneurs : `heureDemarrage` injectée (rendant `null` par défaut
dans les cas existants, qui restent verts sans autre retouche ; moyen : ils
injectent tous `pidVivant` aujourd'hui).

## Vérification

- `npm test` dans le worktree de `claude-config` (après `npm install`) : vert.
- Constat fait à la maturation (2026-12-05, Windows 11, Node) : la commande
  PowerShell de C2, lancée par `spawnSync` sur le PID du processus Node courant,
  rend `2026-12-05T18:05:55.5752640Z` en 666 ms, code 0 — antérieure à l'instant
  de la mesure. Moyen : `node -e "…spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',\"(Get-CimInstance Win32_Process -Filter 'ProcessId=\"+process.pid+\"').CreationDate.ToUniversalTime().ToString('o')\"])…"`.
  Sur un PID inexistant, `Get-CimInstance` rend `$null` et l'appel de méthode
  échoue (code non nul) → `null`. À rejouer au codage, et à citer.
- Après livraison : un verrou fabriqué à la main, `{"pid": <PID d'un processus
  démarré après ts>, "branche":"essai", "ts": <ts passé>}`, est retiré par le
  `/send` suivant avec la ligne `pid-reattribue`.

## Escalades (D10)

### E1 (finding 1) — la comparaison stricte « démarrage > ts » vole un détenteur vivant après un saut d'horloge
→ Traitée par SKILL-284 (2026-12-05).

- **Finding** : n° 1 du registre de l'Étape 6.6 (cycle du 2026-12-05), type E1,
  sévérité bloquant, remonté par les trois relecteurs (A, B, C).
- **Ce que la gate a trouvé** : C1 juge orphelin un détenteur dont l'heure de
  démarrage est **postérieure** au `ts`, sans marge (`tools/flow/verrou.mjs`,
  `depart > detenteur.ts`, ligne 316 au commit relu). Les deux heures sont des
  heures murales lues à des moments différents. Hors Windows, `ps -o lstart=`
  (C2) ne rend pas une heure figée : procps la recalcule à chaque appel (heure de
  boot dérivée de l'horloge murale courante, plus les ticks depuis le boot,
  tronquée à la seconde). Un pas d'horloge en avant (NTP, reprise d'une VM ou de
  WSL) décale donc l'heure de démarrage rapportée du **vrai** détenteur au-delà
  de son `ts` : il est jugé `pid-reattribue`, son verrou est retiré en pleine
  section critique, et deux écrivains se retrouvent sur `main` — l'inverse de
  « jamais un vol » (C1). Sous Windows (`CreationDate` figée), le même effet
  suit un recul d'horloge entre le démarrage et l'écriture du `ts`. Mécanisme
  Linux déduit du code de procps et du noyau, non reproduit (machine Windows).
- **Pourquoi l'implémenteur ne pouvait pas le corriger** : C1 et § Tests
  prescrivent la comparaison stricte (« postérieure → orphelin », « antérieure
  ou égale → vivant », et la mutation-témoin qui l'inverse) ; ajouter une marge
  ferait juger vivant un processus démarré à `ts + 1 s`, que C1 classe
  orphelin. C'est une décision de *quoi*.
- **Issues possibles, non tranchées** :
  1. **Une marge nommée** : orphelin seulement si démarrage > `ts` + marge
     (par exemple quelques secondes, constante exportée) ; dans la marge →
     vivant (repli D3). Un PID réellement réattribué démarre après la mort du
     détenteur, donc en pratique bien au-delà. Ne protège pas d'un pas d'horloge
     plus grand que la marge.
  2. **Une source d'heure stable hors Windows** : `/proc/<pid>/stat` (champ 22,
     ticks depuis le boot) comparé à une heure de boot relevée une seule fois,
     au lieu de `ps -o lstart=` ; combinable avec 1 pour le cas Windows.
  3. **Statu quo** : comparaison stricte, risque accepté.
- **Diagnostic de méthode** : **7** — « Une clause qui énonce un comportement de
  dépendance tierce cite le moyen de le constater » : C2 présente `ps -o
  lstart=` comme l'heure de démarrage du processus sans avoir constaté sa
  stabilité face à un changement d'horloge ; seul le cas Windows a été constaté
  à la maturation.
- **Arbitrage (2026-12-05, tranché par l'utilisateur)** : issue **1**, une marge
  nommée — orphelin seulement si le démarrage dépasse le `ts` de plus que la
  marge ; dans la marge, vivant (repli D3). Écartées : l'issue 2 ajoute une
  source d'heure Linux qui ne se teste ici que simulée ; l'issue 3 laisse le vol
  possible. Travail porté par un ticket traitant, SKILL-282 étant livré.
