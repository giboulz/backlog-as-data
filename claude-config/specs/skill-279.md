---
id: SKILL-279
title: Rejeu ciblé automatique des fichiers rouges hors du diff dans send.mjs et deploy.mjs, consigné dans un journal non suivi du dépôt
type: ticket
status: shipped
priority: must
kind: feature
blockedBy: SKILL-278
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-12-05
---

# SKILL-279

## Problème

Sur whereismycard, la suite complète rougit sous charge sur **un** test sans
rapport avec le diff, différent à chaque passage, vert seul. Le geste de
réparation est toujours le même : relancer à la main. La mémoire projet en compte
une quarantaine d'occurrences entre le 2026-10-19 et le 2026-12-05 (moyen :
`C:/Users/gibou/.claude/projects/C--Users-gibou-whereismycard/memory/candidate_suite_complete_instable_sous_charge.md`,
et le § Symptôme de `D:/whereismycard/specs/infra-121.md`). Chaque rouge arrête
`send.mjs` (code 7) ou `deploy.mjs` (code 3), et coûte un aller-retour avec
l'utilisateur.

SKILL-278 réduit la charge ; il ne supprime pas l'instabilité. Le geste « relance
les fichiers rouges seuls » est mécanique et peut être automatisé, à condition de
ne rien masquer : une régression réelle doit continuer d'arrêter, et chaque rejeu
vert doit laisser une trace qui survit au run.

## Décision

- **D0 — où le rejeu joue : seulement sur une suite complète.** `send.mjs`
  (re-vérification sous verrou) et `deploy.mjs` (les deux modes). **Jamais**
  `verify.mjs` : en mode suite unique (SKILL-278), chaque test qu'il joue est
  sélectionné par `--changed`, donc lié au diff par ses imports ; un test rouge
  « hors du diff » y est un suspect, pas un instable, et un rejeu vert le
  blanchirait. Sans `verifyCible`, `verify.mjs` n'en a pas non plus : la suite
  complète qu'il joue est suivie de celle de `send.mjs`, qui, elle, rejoue.
- **D1 — quand rejouer.** Une étape de `runSteps` sort en rouge avec un **code de
  sortie** (pas un signal : une étape tuée, `code` nul, n'est jamais rejouée). On
  relève dans son log les **fichiers de test rouges** (D2). On rejoue, **une seule
  fois**, si et seulement si toutes ces conditions tiennent :
  1. au moins un fichier rouge est relevé ;
  2. le log ne porte **aucune erreur hors test** : ni bloc « Unhandled
     Error(s) », ni échec de seuil de couverture — et le nombre de fichiers en
     échec annoncé par le résumé de vitest (`Test Files  N failed`) égale le
     nombre de fichiers relevés ; un résumé absent ou discordant → pas de rejeu ;
  3. **aucun** fichier relevé n'appartient au diff (D3) ;
  4. il y en a **au plus 5** — au-delà, c'est une panne large, pas une
     instabilité ;
  5. chaque chemin relevé respecte un jeu de caractères sûr (lettres, chiffres,
     `/`, `.`, `_`, `-`, `@`, `+`) : `spawnNpm` joint ses arguments en une chaîne
     de shell sous win32 ; un chemin hors du jeu n'y entre jamais.
  Sinon : rouge, comme aujourd'hui, sans rejeu.
- **D2 — relever les fichiers rouges.** Les lignes du log qui portent le marqueur
  `FAIL` du rapporteur par défaut de vitest, puis le premier jeton qui se termine
  par `.test.` suivi de `js`, `mjs`, `ts`, `tsx` ou `jsx` ; chemins normalisés en
  `/`, dédoublonnés. La forme exacte d'une ligne `FAIL` sans TTY (préfixe de
  projet, séparateurs) est **constatée d'abord** sur un vrai log (§ Vérification),
  puis figée dans le test à partir de ce log — jamais l'inverse. Le marqueur est
  émis par vitest 5 (moyen : `grep -n '" FAIL "'
  node_modules/vitest/dist/chunks/cli-api.*.js` dans `D:/whereismycard`). Une
  étape qui n'est pas vitest (typecheck, lint, E2E Playwright) ne produit aucune
  ligne relevée → condition 1 fausse → rouge sans rejeu.
- **D3 — le diff.** Les fichiers de `git diff --name-only <base> HEAD` :
  - `send.mjs`, re-vérification sous verrou : base `main` (après le rebase,
    `HEAD` est au-dessus de `main`) ;
  - `deploy.mjs` : base `origin/main` (ce que le run va pousser), en mode live
    comme en mode snapshot.
  `git diff` en échec → rouge sans rejeu (on ne présume pas « hors du diff »).
- **D4 — le rejeu.** `npm run <étape> -- <fichiers rouges>`, même `cwd`, même
  environnement que l'étape (dont `VITEST_MAX_WORKERS` de SKILL-230), son propre
  log, **sans** les arguments par étape de SKILL-278 (`args`) : le rejeu nomme ses
  fichiers, il ne sélectionne pas. Vert → l'étape compte comme verte, avec un
  avertissement : `[flow] ⚠ rejeu ciblé VERT : <fichiers> — rouges dans la suite
  complète, verts seuls. Consigné dans <journal>.` Rouge → l'étape est rouge ; le
  bloc d'échec cite les deux logs.
- **D5 — le journal : non suivi, par dépôt, avec ses logs.** Chaque rejeu (vert
  ou rouge) ajoute une ligne JSON à `<git-common-dir>/flow-instables.jsonl` :
  `{ ts, outil, etape, head, base, fichiers, issue, logs, workers }`. Les deux
  logs (étape, rejeu) sont **copiés** sous `<git-common-dir>/flow-instables/`
  avant que `runSteps` n'efface son dossier de logs (il le supprime quand tout est
  vert, `fsx.rmSync(logDir…)` dans `steps.mjs`) ; `logs` nomme ces copies. `ts`
  vient de l'horloge injectée ; `workers` est la ligne `[vitest] workers : …` du
  log quand elle existe (émise par la config vitest de whereismycard,
  INFRA-121), sinon `null`. Écriture en échec → avertissement, jamais un
  changement de code de sortie.
  Les deux chemins (fichier et dossier) sont résolus **à un seul endroit**, une
  fonction de `tools/flow/verrou.mjs` à côté de `fichierVerrou` (même règle :
  `--git-common-dir` résolu contre la racine du dépôt, jamais contre le cwd du
  processus ; SKILL-230, finding 4).
  **Écart assumé avec la demande** (« consigné dans `specs/infra-121-suivi.md` du
  projet », puis « un fichier de suivi déclaré par dépôt ») : un fichier suivi par
  git, écrit pendant `/send` ou `/deploy`, salit l'arbre que ces outils
  contrôlent — le worktree de `send.mjs` avant son fast-forward, le checkout
  principal où atterrit le `merge --ff-only`, le snapshot dont `deploy.mjs` relève
  le statut (exit 7). Le répertoire git commun est partagé par tous les worktrees
  du dépôt, jamais suivi, et c'est déjà là que vivent le verrou et le marqueur de
  deploy. Reporter ces lignes dans un fichier suivi du projet reste un geste du
  projet (hors-scope).
- **D6 — où.** Le mécanisme vit une fois, dans `runSteps`, activé par une option
  `rejeu: { base, outil }` que passent `send.mjs` et `deploy.mjs`. Sans l'option,
  `runSteps` se comporte comme aujourd'hui.

## Portée

1. `tools/flow/rejeu.mjs` (neuf) — fonctions pures, I/O injectées :
   `fichiersRouges(texteLog) → string[]` (D2), `erreursHorsTest(texteLog) →
   boolean` et `nombreEchecsAnnonce(texteLog) → number | null` (D1, condition 2),
   `decider({ rouges, horsTest, annonce, diff, code, max = 5 }) → { rejouer,
   motif }` (D1), `ligneJournal({…}) → string` (D5), `lireLigneWorkers(texteLog) →
   string | null`.
2. `tools/flow/verrou.mjs` — la résolution des chemins du journal (D5), à côté de
   `fichierVerrou`.
3. `tools/flow/steps.mjs` — `runSteps` gagne l'option `rejeu` (D4, D6) : sur une
   étape rouge, lecture du log, `git diff` (D3), décision, rejeu, copie des logs,
   avertissement, journal. `rapporterEchec` cite le log du rejeu quand il y en a
   un.
4. `tools/flow/send.mjs` — passe `rejeu` (base `main`) à la seule
   re-vérification sous verrou.
5. `tools/flow/deploy.mjs` — passe `rejeu` (base `origin/main`) aux étapes des
   deux modes.
6. `commands/send.md` et `commands/deploy.md` — une phrase chacun : ce que veut
   dire l'avertissement `rejeu ciblé VERT`, où est le journal.
7. Tests : `__tests__/flow-rejeu-coherence.test.js` (neuf, nommé d'après son
   sujet), `flow-steps-coherence`, `flow-verrou-coherence` (la résolution unique)
   et les cas de câblage de `flow-send-coherence` et `flow-deploy-coherence`.

Dépend de SKILL-278 (`blockedBy`) : les deux modifient la re-vérification de
`send.mjs` et la signature de `runSteps` (`args` posé par SKILL-278) ; ce ticket
se code sur l'état livré par SKILL-278.

## Hors-scope

- **Reporter le journal dans un fichier suivi du projet** (par exemple
  `specs/infra-121-suivi.md` de whereismycard) : un geste du projet, à la main ou
  par un script du projet qui lit `<git-common-dir>/flow-instables.jsonl`.
- **`verify.mjs`** : pas de rejeu (D0). Un test instable chez l'implémenteur reste
  à relancer à la main — coût accepté (arbitrage du challenge, item 2).
- **Une régression qui ne se montre que dans la suite** (état partagé, ordre
  d'exécution), portée par un fichier de test hors du diff : un rejeu vert la
  laisse passer, avec l'avertissement et la ligne de journal. C'est la limite du
  critère « fichier hors du diff » ; le journal est ce qui la rend visible.
- **Rejouer une étape non vitest** (E2E Playwright, typecheck) : D2 ne relève
  rien, donc pas de rejeu. Les coupures E2E à 600 s du 2026-12-05 relèvent de
  SKILL-280 (charge) et du projet (INFRA-122), pas d'ici.
- **Plus d'un rejeu** : un seul, par construction. Deux rejeux transformeraient
  un test rouge une fois sur deux en vert systématique.

## Tests

`flow-rejeu-coherence` (cas tirés d'un **log réel** constaté au codage, § Vérification) :
- `fichiersRouges` : log réel avec deux fichiers rouges de projets différents →
  les deux chemins ; même fichier sur deux lignes → une fois ; chemins `\` → `/` ;
  log sans `FAIL` → `[]` ; log de Playwright → `[]` ;
- `erreursHorsTest` : log avec bloc « Unhandled Error » → `true` ; sans → `false` ;
- `nombreEchecsAnnonce` : résumé présent → le nombre ; absent → `null` ;
- `decider` : 1 rouge hors diff, résumé concordant → rejouer ; 1 rouge dans le
  diff → non ; 2 rouges dont 1 dans le diff → non ; 6 hors diff → non (« panne
  large ») ; 5 → rejouer ; 0 → non ; erreur hors test → non ; résumé discordant
  ou absent → non ; `code` nul (signal) → non ; chemin hors du jeu sûr → non ;
  chaque refus porte son motif ;
- `lireLigneWorkers` : présente → rendue ; absente → `null` ;
- `ligneJournal` : JSON d'une ligne, tous les champs de D5.

`flow-steps-coherence` (I/O injectées) :
- sans `rejeu` : une étape rouge reste rouge, aucun appel git ni rejeu
  (non-régression) ;
- avec `rejeu`, 1 fichier hors diff, rejeu vert → étape verte, avertissement,
  une ligne de journal, logs copiés **avant** l'effacement du dossier de logs,
  `npm run <étape> -- <fichier>` appelé avec l'environnement de l'étape et sans
  ses `args` ;
- rejeu rouge → étape rouge, deux logs cités, ligne de journal `issue: "rouge"` ;
- `git diff` en échec → rouge, pas de rejeu ;
- journal non inscriptible → avertissement, issue de l'étape inchangée.
- Mutation-témoin : supprimer la condition 3 de D1 → le cas « 1 rouge dans le
  diff » de `decider` rougit.

`flow-verrou-coherence` : les chemins du journal ne sont résolus que par la
fonction de `verrou.mjs` (aucun autre fichier de `tools/flow/` ne recompose
`flow-instables`).

Câblage : `send.mjs` passe `rejeu` (base `main`) à la re-vérification sous verrou
et à elle seule ; `deploy.mjs` le passe dans les deux modes (base `origin/main`) ;
`verify.mjs` ne le passe pas.

## Vérification

- `npm test` dans le worktree de `claude-config` (après `npm install`) : vert.
- Constat **avant** d'écrire les tests de `fichiersRouges`, cité dans le rapport :
  la forme d'un log rouge de vitest 5 sans TTY, tel que `runSteps` l'écrit. Moyen,
  sous Git Bash, dans un worktree jetable de whereismycard (jamais son checkout
  principal) : rendre un test rouge, `npx vitest run <fichier> > log.txt 2>&1`,
  lire les lignes `FAIL` et le résumé `Test Files`. Le cas de test reprend ce log
  (raccourci aux lignes utiles), pas une forme inventée.

## Challenge

Dosage : cas 2 (lentilles archi et sceptique), 2026-12-05. Issues pour ce
ticket :

- **2 — rejeu dans la vérification ciblée** (« à regarder ») : **préco non
  contestée** — révisé, D0 (pas de rejeu dans `verify.mjs`) et Hors-scope.
- **12 — logs effacés par `runSteps` quand le run finit vert** : révisé, D5
  (copie des logs). Préco non contestée.
- **13 — erreur hors test avalée, étape tuée rejouée** : révisé, D1 conditions 2
  et code. Préco non contestée.
- **14 — chemins relevés passés à un shell** : révisé, D1 condition 5. Préco non
  contestée.
- **15 — résolution du chemin du journal dispersée** : révisé, D5 et Portée 2.
  Préco non contestée.
- **16 — forme du log écrite d'avance** : révisé, D2, § Tests et § Vérification
  (constat d'abord). Préco non contestée.
- **Régression d'ordre portée par un fichier hors du diff** : défendue — limite du
  critère, rendue visible par le journal ; déclarée en Hors-scope. Préco non
  contestée.
- **Articulation `args` (SKILL-278) / `rejeu`** : révisé, D4 (le rejeu n'emporte
  pas les `args`). Préco non contestée.
