---
id: SKILL-286
title: /deploy à blanc : jouer toute la séquence malgré une étape rouge, ne rien pousser, rendre la liste complète des rouges
type: ticket
status: shipped
priority: must
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-12-06
---

# SKILL-286

## Problème

Constaté sur `whereismycard` les 2026-12-05 et 2026-12-06 : une dizaine de
`/deploy` d'affilée, un seul vert. Chaque run rouge révèle **un** problème,
qu'on corrige par un ticket (40 min à 1 h), puis le `/deploy` suivant révèle
le problème suivant. L'utilisateur (2026-12-06) : « juste avoir la liste de
tous les soucis, et arrêter de faire au fur et à mesure ».

Une des causes est dans l'outil : `runSteps` (`tools/flow/steps.mjs`, l. 284 au
constat) **s'arrête à la première étape rouge** — un `return { ok: false,
failed }` dès qu'une étape sort non nulle (après l'éventuel rejeu ciblé,
SKILL-279). Les étapes suivantes ne jouent pas. Exemple vécu : le 2026-12-05,
l'étape `test` rouge (`variants-page-prices.test.tsx`) a empêché `e2e:deploy` de
tourner — tout ce que l'E2E aurait trouvé ce jour-là est resté caché jusqu'au
run suivant. Moyen : `sed -n 284,340p tools/flow/steps.mjs`.

## Décision

Un mode **à blanc** de `tools/flow/deploy.mjs`. Décisions prises à la
maturation (2026-12-06), challenge compris (§ Challenge) :

- **D1 — Forme.** `node tools/flow/deploy.mjs --a-blanc` : `--a-blanc` est le
  **seul** argument admis ; tout autre argument, ou `--a-blanc` répété ou
  accompagné d'un autre, sort en `2` sans rien lancer, avec le message
  `✗ flow/deploy.mjs n'accepte que --a-blanc (reçu : <arguments>).` (il remplace
  « n'accepte aucun argument », devenu faux). Côté skill : `/deploy --a-blanc`.
- **D2 — Déclenchement manuel seul, le défaut ne change pas.** Tranché par
  l'utilisateur : le run à blanc ne se lance que par `/deploy --a-blanc`, jamais
  proposé ni lancé par un `/deploy` rouge. `/deploy` sans drapeau garde l'arrêt
  au premier rouge. Usages : après un `/deploy` rouge, pour lister tous les
  rouges d'un coup avant de corriger ; avant un deploy jugé risqué. Il ne livre
  rien : un `/deploy` normal reste nécessaire ensuite.
- **D3 — Les étapes à effet de bord se déclarent, et la déclaration est
  exigée.** Le script global ne peut pas savoir qu'une étape écrit hors du
  dépôt. Constat : la dernière étape de la séquence `deploy` de whereismycard,
  `packages:sync`, **écrit dans la base de production**, et son `--dry-run` lit
  cette base et est interdit depuis un worktree (moyen :
  `sed -n 1,30p D:/whereismycard/scripts/packages-sync.ts` ; séquence :
  `cat D:/whereismycard/.claude/flow.json`). D'où une clé `flow.json` nouvelle,
  `"aBlanc": { "sauter": [<noms>] }` :
  - le mode à blanc **exige** la clé `aBlanc` (même `{ "sauter": [] }`) — absente,
    il sort en `2`, aucune étape n'est jouée, et le message nomme la clé à
    déclarer ;
  - `sauter` saute **toutes les occurrences** des noms qu'il porte ; une étape
    sautée n'est **jamais lancée** en mode à blanc et figure au bilan comme
    **sautée** ; un `sauter` qui couvre toute la séquence sort en `2` (« aucune
    étape à jouer ») — un bilan vert sans rien vérifier serait un mensonge ;
  - **coût assumé** (accepté par l'utilisateur) : une étape sautée ne montre pas
    ses propres rouges — un package refusé par `packages:sync` n'apparaît qu'au
    `/deploy` réel ;
  - le mode normal **ignore** `aBlanc` : il continue de jouer `packages:sync`.
    Il la **valide** comme toute clé de `flow.json` : une `aBlanc` invalide fait
    sortir en `2` `/deploy`, `/send`, `verify.mjs` et le `--check-config` (même
    régime que `verifyCible`, accepté par l'utilisateur).
- **D4 — Une étape qui dépend d'une rouge est jouée quand même.** Pas de
  déclaration de dépendances entre étapes. Coût assumé : après un `build` rouge,
  `e2e:deploy` (servi sur le build, `--prod-server`) échoue en bruit, jusqu'à sa
  deadline. L'ordre du bilan suffit à lire qu'un rouge en explique un autre ;
  un projet qui veut éviter ce coût met l'étape dépendante dans `sauter`.
- **D5 — Le run à blanc ne bloque personne.** Tranché par l'utilisateur : il ne
  prend **pas** le verrou de `main` (SKILL-280) et ne pose aucune réservation —
  les `/send`, `start`/`unstart` et commits de maturation des autres sessions
  passent pendant qu'il tourne. Conséquences, écrites :
  - ses étapes peuvent rendre de **faux rouges** sous la charge des tests
    d'autres sessions (le symptôme de SKILL-280, § Problème) — la ligne
    d'annonce et le bilan le disent ;
  - **mode snapshot** : le snapshot vit sous le préfixe **`flow-a-blanc-`**,
    pas `flow-deploy-` — le balayage des restes d'un vrai deploy
    (`snapshotsPresents`, qui filtre `startsWith(SNAPSHOT_PREFIX)`) ne doit
    jamais retirer le snapshot d'un run à blanc vivant. Son nom porte le PID et
    l'horodatage de création. Au départ, un run à blanc retire les restes
    `flow-a-blanc-*` **morts** seulement — PID mort, ou PID vivant dont l'heure
    de démarrage (`heureDemarrage`, `verrou.mjs`, SKILL-282) est postérieure à
    l'horodatage du nom (PID réattribué) — par `retirerSnapshot` (liens
    d'abord, SKILL-198) ; un reste d'un run à blanc vivant est laissé. Son
    propre snapshot est retiré en fin de run, exception comprise ;
  - **mode live** : les étapes jouent dans le checkout principal, qui peut
    avancer sous elles ; le bilan nomme le HEAD relevé au départ et, s'il a
    bougé, le HEAD de fin — un constat, pas un code de sortie.
- **D6 — Rien ne sort du poste.** En mode à blanc : ni `ship`, ni
  `pull --rebase`, ni `fetch`, ni push, ni mesures (`pousserMesures`), et le
  marqueur de SHA validé n'est **ni écrit ni supprimé** — sur **toute** sortie,
  sorties précoces comprises (config invalide, `aBlanc` absente, script absent) :
  les deux `supprimerMarqueur()` de l'étape 2 de `main` ne jouent pas en mode à
  blanc. Le rejeu ciblé (SKILL-279) s'applique, consigné sous l'outil
  **`deploy-a-blanc`**, distinct de `deploy` dans `flow-instables.jsonl`.
- **D7 — Un bilan unique en fin de run.** Chaque étape, dans l'ordre et aux
  positions déclarées : verte, verte après rejeu ciblé, rouge (code ou signal,
  chemin de son log — et du log du rejeu ciblé quand il y en a eu un), ou
  sautée. Pour une étape rouge, le bilan reprend en plus, lus dans le log du
  rejeu quand il y en a eu un, sinon dans le log de l'étape :
  - **tous** les blocs Playwright « `N failed` » (la ligne de compte et les
    lignes de cas qui la suivent) ;
  - les fichiers de test vitest rouges, par `fichiersRouges` (`rejeu.mjs`).
  Le bloc des 40 dernières lignes reste imprimé à l'étape elle-même. Format
  constaté du bloc Playwright :
  `grep -n -A8 "^ *[0-9]\+ failed" ~/fetch-e2e-logs/2026-12-06T12-48-33Z.log` —
  une ligne `  6 failed`, des lignes `    [projet] › fichier:l:c › titre`,
  jusqu'à la ligne de compte suivante (`  3 flaky`, `  8 skipped`,
  `  381 passed (3.4m)`).
- **D8 — Codes de sortie.** `0` si aucune étape n'est rouge (les sautées n'en
  sont pas), `3` si au moins une l'est. Avant les étapes : `2`, `7`, `9`, `10`.
  Jamais `4`, `5`, `6` ni `12` (pas de verrou). Le libellé de `0` dans
  `EXIT_CODES` devient `'poussé — à blanc : aucune étape rouge, rien poussé'`.

## Portée

1. **`tools/flow/steps.mjs`** — `runSteps` gagne l'option `continuer` (booléen) :
   - absente ou `false` : **inchangé** — arrêt au premier rouge, valeur rendue à
     la forme actuelle (`{ ok: true }`, ou `{ ok: false, failed }`, sans champ
     ajouté). `send.mjs` et `verify.mjs` n'en passent pas ;
   - `true` : toutes les étapes reçues sont jouées, dans l'ordre ; le rejeu
     ciblé s'applique à chacune. Valeur rendue : `{ ok, etapes, failed? }` —
     `etapes`, une entrée par étape jouée, `{ name, issue: 'vert' |
     'vert-apres-rejeu' | 'rouge', durationMs }`, plus, pour une rouge, `code`,
     `signal`, `logPath`, `tail` et, après un rejeu rouge, `rejeu` (même forme
     que `failed.rejeu`) ; `failed`, présent quand `ok` est `false`, porte les
     champs de la **première** rouge **à la forme exacte de `failed`
     d'aujourd'hui** — sans `issue`. Dossier de logs supprimé si tout est vert,
     conservé sinon.
2. **`tools/flow/rejeu.mjs`** — nouvel export `blocEchecsPlaywright(texte)`,
   à côté des analyseurs de logs (`fichiersRouges`, `nombreEchecsAnnonce`) :
   rend les lignes de **tous** les blocs `N failed` d'une sortie Playwright
   (D7), `\r\n` admis, `[]` s'il n'y en a pas.
3. **`tools/flow/config.mjs`** — `aBlanc` entre dans `KNOWN_KEYS` ; quand
   `flow.json` est présent, `readFlowConfig` rend un champ `aBlanc: { sauter:
   string[] } | null` ; absent, la valeur rendue reste `{ present: false }`.
   Refus (`FlowConfigError`) : `aBlanc` non objet, sous-clé autre que `sauter`,
   `sauter` non tableau ou portant un nom absent de `deploy`, `aBlanc` sans
   `deploy`. `sauter` absent vaut `[]`.
4. **`tools/flow/deploy.mjs`** —
   - `main` admet `--a-blanc` (D1) et, avec lui, ne supprime jamais le marqueur
     (D6) ;
   - **live à blanc** : contrôles de config (scripts, `aBlanc`, `sauter` non
     total) → annonce → étapes **sans** `sousVerrou` → bilan → code (D8) ;
   - **snapshot à blanc** : **sans** `sousVerrou` ; relevé de `X` ; retrait des
     restes `flow-a-blanc-*` morts (D5) ; worktree détaché sous
     `.claude/worktrees/flow-a-blanc-<sha12>-<horodatage>-<pid>` ; config de `X`
     lue dans le snapshot, **`aBlanc` contrôlée là, avant** `snapshot.copy` et
     l'environnement (`2` sur `aBlanc` absente ou `sauter` total, snapshot
     retiré) ; puis `snapshot.copy`, environnement (`9`), relevés d'avant (`7`),
     étapes, bilan — ni relevés d'après, ni remote, ni push, ni ship ;
     snapshot retiré dans un `finally` ;
   - les deux : `runSteps` reçoit la séquence **privée** des étapes sautées,
     `continuer: true`, `rejeu: { base: 'origin/main', outil: 'deploy-a-blanc' }` ;
     ligne d'annonce : mode à blanc, « rien ne sera poussé », étapes sautées,
     « verrou de main non pris : rouges possibles sous la charge d'autres
     sessions » ;
   - nouvel export **`bilanABlanc({ declarees, sauter, etapes, logs })`** : rend
     les lignes du bilan (D7), aux positions déclarées — la seule composition
     du bilan, testée seule ;
   - `EXIT_CODES` : libellé de `0` (D8) ; l'en-tête du fichier décrit le mode.
5. **`commands/deploy.md`** —
   - au **Prérequis**, `--a-blanc` dans les arguments du skill renvoie à une
     section dédiée, `## Mode à blanc (/deploy --a-blanc)`, placée **avant**
     `## Étape 0.1` — hors de la plage `## Étape 0.2` → `## Étape 0.4` que lisent
     les gardes existantes de `flow-deploy-wiring-coherence.test.js` (W1, W2,
     `puce(code)`), dont aucune puce ne change ;
   - cette section : mode `none` ou `push` (Étape 0.1), ou `.claude/flow.json`
     absent → **stopper** en le disant, jamais le pipeline historique de l'Étape
     0.4, qui pousse ; sinon `node "$TOOL" --a-blanc` en `run_in_background:
     true` ; `0` → relayer le bilan, rien n'a été poussé ; `3` → relayer le bilan
     et **expliquer chaque** étape rouge (lire chaque log nommé) ; `10` →
     stopper ; `2`, `7`, `9` et tout autre code → relayer. Elle décrit `aBlanc`
     et sa raison (D3), dit que le run ne bloque pas les autres sessions et
     peut rendre de faux rouges sous la charge (D5) ;
   - **Règles strictes** : l'exception « le code `10` … continuer à l'Étape
     0.4 » est bornée au mode normal.

## Hors-scope

- Ce qui reste projet : écrire les cas E2E en assertions non bloquantes dans les
  boucles de langues et de largeurs (whereismycard, INFRA-128).
- **Déclarer `aBlanc` dans le `flow.json` de whereismycard** (`"sauter":
  ["packages:sync"]`) : un artefact de ce dépôt-là, donc un ticket de
  whereismycard, **à ouvrir par l'utilisateur** (accepté). Sans lui,
  `/deploy --a-blanc` y sort en `2` — le comportement voulu (D3).
- `send.mjs` et `verify.mjs` ne changent pas de code — `runSteps` sans
  `continuer` ; seul leur refus d'une `aBlanc` invalide est nouveau (D3).
- Des dépendances déclarées entre étapes (D4) ; un run à blanc déclenché
  automatiquement (D2).

## Tests

Dans les fichiers existants de `__tests__/` — aucun fichier neuf. Chaque test
porte sa mutation-témoin (`⚠️ Mutation : … → rouge`), comme ses voisins.

`__tests__/flow-steps-coherence.test.js` :
1. `continuer: true`, `a` rouge, `b`, `c` vertes → les trois lancées dans
   l'ordre ; `ok` faux ; issues `rouge, vert, vert` ; `failed` porte les champs
   de `a`, clés exactement `code, durationMs, logPath, name, signal, tail`.
2. `continuer: true`, deux rouges → les deux dans `etapes`, `logPath` existants
   (dossier conservé) ; `failed` est la première.
3. `continuer: true`, tout vert → `ok` vrai, dossier supprimé.
4. `continuer: true` avec `rejeu` : rejeu vert → `vert-apres-rejeu`, étape
   suivante jouée ; rejeu rouge → `rouge` avec `rejeu`, étape suivante jouée.
5. Non-régression du défaut : les tests existants « deuxième étape rouge →
   troisième jamais lancée » et « rouge → failed complet » restent verts sans
   retouche ; sans `continuer`, aucun champ `etapes`.

`__tests__/flow-rejeu-coherence.test.js` :
6. `blocEchecsPlaywright` : un bloc (arrêt à `N flaky`) ; deux blocs dans un
   même log → les deux ; aucun → `[]` ; `\r\n` admis ; la ligne vitest
   `Tests  2 failed | 10 passed` n'est pas un bloc.

`__tests__/flow-config-coherence.test.js` :
7. `aBlanc` admise et rendue ; absente → `null` ; `sauter` absent → `[]` ; le
   test existant « flow.json absent → `{ present: false }` » reste vert sans
   retouche.
8. Refus : `aBlanc` non objet ; sous-clé intruse ; `sauter` non tableau ; nom
   hors `deploy` ; `aBlanc` sans `deploy`.

`__tests__/flow-send-coherence.test.js` :
9. `--check-config` sur un `flow.json` à `aBlanc` invalide → code non nul (D3).

`__tests__/flow-deploy-coherence.test.js` :
10. Arguments : `--a-blanc --x` et `--a-blanc --a-blanc` → `2`, aucun processus,
    message « n'accepte que --a-blanc » ; `--x` → `2` (test existant, inchangé).
    **Tests modifiés** : les deux tests d'exécution directe (« chemin réel » et
    « chemin via une jonction ») passent de « n'accepte aucun argument » à
    « n'accepte que --a-blanc » ; le test « vaut exactement la table du § 2 »
    d'`EXIT_CODES` prend le nouveau libellé de `0`.
11. Sorties précoces à blanc, live : `aBlanc` absente, config invalide, script
    absent, `sauter` total → `2`, aucune étape, et un marqueur présent au départ
    est **intact**.
12. Live à blanc, `a` rouge, `b` verte après rejeu, `c` verte, `d` dans
    `sauter` → `a`, `b`, `c` lancées, `d` jamais ; `3` ; ni hook `ship`, ni
    `pull`, ni `fetch`, ni `push`, ni `push.mjs` ; marqueur intact ; **aucune
    prise de verrou ni réservation** ; bilan des quatre étapes dans l'ordre, `b`
    « après rejeu ciblé », `d` « sautée ».
13. Live à blanc tout vert → `0`, mêmes absences, bilan « rien n'a été poussé ».
14. Live à blanc, HEAD qui avance pendant les étapes → code inchangé, bilan
    nommant les deux HEAD.
15. Snapshot à blanc : préfixe `flow-a-blanc-` ; `aBlanc` lue dans `X`, pas dans
    le checkout ; étapes de `X` jouées malgré un rouge ; snapshot retiré ; ni
    `fetch`, ni `push`, ni `ship`, ni verrou ; `3`.
16. Snapshot à blanc, `X` sans `aBlanc` (et `package-lock.json` divergent) →
    `2` (pas `9`), aucune étape, `snapshot.copy` non jouée, snapshot retiré.
17. Restes à blanc : un `flow-a-blanc-*` de PID mort, et un de PID réattribué
    (démarrage postérieur à l'horodatage), sont retirés ; un de PID vivant
    antérieur est laissé ; un vrai `/deploy` ne retire aucun `flow-a-blanc-*`.
18. Rejeu ciblé à blanc consigné sous `deploy-a-blanc`.
19. `bilanABlanc` seul : positions déclarées avec doublons (`test, build, test`,
    `sauter: ["test"]`) ; issue rouge avec les deux logs après un rejeu rouge ;
    blocs Playwright et fichiers vitest repris, lus dans le log du rejeu quand
    il y en a un.
20. Non-régression du mode normal : avec `aBlanc.sauter` déclaré, un `/deploy`
    sans drapeau lance l'étape listée et prend le verrou.
21. Exécution directe avec `--a-blanc` hors dépôt git → `2`, sans « n'accepte ».

`__tests__/flow-deploy-wiring-coherence.test.js` :
22. Le Prérequis de `commands/deploy.md` renvoie `--a-blanc` à la section
    `## Mode à blanc` ; cette section précède `## Étape 0.1`, nomme `aBlanc`,
    et sa puce du `10` dit « stopper » sans renvoi à une Étape 0.4 ; les
    Règles strictes bornent l'exception du `10` au mode normal. Les gardes
    W1/W2 existantes restent vertes sans retouche.

## Vérification

1. `npm test` complet, dans le worktree du cycle (après son `npm install`,
   préalable de ce dépôt), vert.
2. Constat manuel, hors cycle, **à faire par l'utilisateur** une fois livré et
   le ticket whereismycard du Hors-scope livré : quand un état réel de
   whereismycard rend `test` et `e2e:deploy` rouges tous deux (le cas du
   Problème, qui se produit sans être provoqué), `/deploy --a-blanc` rend un
   bilan qui les nomme **tous les deux**, ne lance pas `packages:sync`, et
   après le run `git -C D:/whereismycard ls-remote origin main` n'a pas bougé et
   `git -C D:/whereismycard worktree list` ne porte aucun `flow-a-blanc-*`.

## Challenge

Dosage : cas 2 (archi, sceptique), 2026-12-06. 23 objections, numérotation
unique de l'arbitrage.

1. Le verrou de `main` gèlerait les autres sessions pendant un run qui ne livre
   rien → **révisée, tranchée par l'utilisateur** : pas de verrou (D5), snapshot
   sous un préfixe propre.
2. Une étape sautée cache ses rouges (`packages:sync`) → **défendue, préco
   acceptée par l'utilisateur** : son `--dry-run` lit la production et est
   interdit depuis un worktree ; coût écrit en D3.
3. Le ticket whereismycard qui déclare `aBlanc` n'a pas d'engagement →
   **révisée, préco acceptée par l'utilisateur** : à ouvrir par lui (Hors-scope).
4. Une `aBlanc` invalide fait échouer `/send` et `verify` → **défendue, préco
   acceptée par l'utilisateur** : même régime que les autres clés ; Hors-scope
   corrigé (D3, test 9).
5. Le marqueur était supprimé avant le refus à blanc → révisée (D6, test 11),
   préco non contestée.
6. Emplacement de la conduite dans `deploy.md` et réception du drapeau →
   révisée (Portée 5, test 22), préco non contestée.
7. Les Règles strictes renvoyaient tout `10` à l'Étape 0.4 → révisée (Portée 5),
   préco non contestée.
8. Deux critères pour la forme de `failed` → révisée (Portée 1, test 1), préco
   non contestée.
9. `blocEchecsPlaywright` hors de la couche d'analyse → révisée, déplacé dans
   `rejeu.mjs`, préco non contestée.
10. Doublons de `deploy` face à `sauter` → révisée (D3, `bilanABlanc`, test 19),
    préco non contestée.
11. `sauter` couvrant toute la séquence rendait un `0` → révisée (D3, test 11),
    préco non contestée.
12. Libellé `0: 'poussé'` faux à blanc → révisée (D8, test 10), préco non
    contestée.
13. Champ `aBlanc` sur un `flow.json` absent → révisée (Portée 3, test 7), préco
    non contestée.
14. Ordre du contrôle `aBlanc` en snapshot, retrait sur `2` → révisée (Portée 4,
    test 16), préco non contestée.
15. Message « n'accepte aucun argument » devenu faux, tests existants non cités
    → révisée (D1, test 10), préco non contestée.
16. Log cité et log lu après un rejeu rouge → révisée (D7, test 19), préco non
    contestée.
17. Journal d'instabilité attribué à `deploy` → révisée (D6, test 18), préco non
    contestée.
18. `vert-apres-rejeu` non vérifié au bilan → révisée (test 12), préco non
    contestée.
19. Helper de bilan exporté sans test → révisée (`bilanABlanc`, test 19), préco
    non contestée.
20. Plusieurs blocs `N failed` → révisée (D7, test 6), préco non contestée.
21. Étape vitest rouge sans fichiers au bilan → révisée (D7), préco non
    contestée.
22. Vérification 2 sans mise en place reproductible → défendue : l'état se
    produit sans être provoqué (le Problème) ; constat opportuniste, préco non
    contestée.
23. Vérification 2 lisait la référence locale → révisée (`ls-remote`,
    `worktree list`), préco non contestée.
