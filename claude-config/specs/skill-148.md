---
id: SKILL-148
title: Mesurer le tour rendu sur une intention : detecteur dans les transcripts
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-09-25
---

# SKILL-148

## Problème

Sorti de [SKILL-135](skill-135.md) (clause 3, arbitrage du 2026-09-25) : le
défaut « tour clos sur une intention » — l'orchestrateur annonce l'action
suivante puis termine son tour sans l'exécuter — ne laisse **aucune trace dans
les artefacts du cycle** (registre, mesure, commits). Il en laisse une dans le
transcript : **un message assistant final sans appel d'outil, suivi d'un
message utilisateur réel qui relance** (« pourquoi tu t'arrêtes ? »).

Sans instrument, on ne saura pas si le traitement de SKILL-135 (sortie fermée
aux Étapes 6.4 / 6.4.5, liste fermée des points où l'orchestrateur rend la
main) réduit la fréquence du défaut. Aujourd'hui la seule mesure est la
relance humaine, capturée à la main en candidat de mémoire
(`memory/candidates/candidate_announce_then_yield_instead_of_executing.md`,
n=3 ; `memory/candidates/candidate-rend-la-main-apres-avoir-annonce-la-suite.md`).

`/improve-skill`, § Étape 1 (b), distille les extraits de transcript **à la
main** (`grep -n "transcript" commands/improve-skill.md`) : aucun outil ne
fouille les transcripts aujourd'hui. Ce ticket en crée un, dont c'est le
premier motif. Il **ne prévient rien** : il mesure.

### Constats du 2026-09-25 (maturation)

1. **Un parseur de transcripts existe déjà** : `tools/review-log/baseline.mjs`
   exporte `parseSession(raw)` (JSONL → entrées, tolérant aux lignes corrompues)
   et parcourt `<root>/<projet>/*.jsonl` en lecture seule (`runBaseline`).
   Fixtures synthétiques dans `__tests__/fixtures/review-log/`. Moyen :
   `grep -n "^export" tools/review-log/baseline.mjs`.
2. **Le signal est lisible dans un transcript réel** — session
   `8b0faa77-6e24-4f67-9cb4-982bf3ca25fe` (projet
   `C--Users-gibou-whereismycard--claude-worktrees-cast-rate-bands-comparison-0a34ef`) :
   entrée `assistant` à `2026-09-13T19:08:51.871Z`, `message.stop_reason:
   "end_turn"`, contenu **uniquement** des blocs `text`, dernière ligne « Je lance
   l'agrégation puis le correcteur. » ; l'entrée `type: "user"` suivante
   (`2026-09-13T19:15:45.587Z`) porte un `message.content` **chaîne** : « pourquoi
   tu t'arrete ? note la friction ». Entre les deux, seulement des entrées hors
   conversation (`queue-operation`, `system`). Moyen : parser le fichier avec
   `parseSession` et afficher les entrées autour de l'index du message utilisateur.
3. **Un prototype jetable sur les 392 transcripts locaux** (2026-09-25, état
   observé — le corpus grossit) rend : 1927 fins de tour sans `tool_use` suivies
   d'un vrai message utilisateur ; 227 dont la fin porte une intention ; 20 de
   celles-ci suivies d'une relance. Parmi les 20, une part notable sont des arrêts
   **légitimes** : la phrase finale est une **question** (« Je lance la découpe ? »,
   « Je continue sur SKILL-31 ? ») — l'agent demandait, il n'annonçait pas. D'où
   l'exclusion de D2.

## Décision

### D1 — Un module neuf, qui réutilise le parseur existant

`tools/review-log/turn-yield.mjs`, à côté de `baseline.mjs`, dont il importe
`parseSession`. ⛔ Aucun second lecteur de JSONL. `baseline.mjs` n'est **pas**
modifié : son contrat (baseline SKILL-30) est étranger à ce motif.

### D2 — Deux compteurs, pas un

Une **fin de tour** est un couple (A, U) où A est une entrée `assistant` dont
`message.stop_reason` vaut `end_turn` et dont le contenu ne porte **aucun** bloc
`tool_use`, et U la **prochaine entrée de conversation** (`user`/`assistant`,
les autres types ignorés) — à condition que ce soit un **vrai message
utilisateur** : `type: "user"`, pas `isMeta`, contenu texte (chaîne, ou blocs
tous `text`), et pas un message de harnais (texte commençant par
`<task-notification`, `<command-`, `<local-command`, `<system-reminder`). Un
`tool_result` n'en est jamais un.

- **Candidat** : la **dernière phrase non vide** du texte de A exprime une
  intention d'agir à la première personne (« je lance », « je vais », « j'enchaîne »,
  « je passe à », « je poursuis »…) **et ne se termine pas par `?`**. La liste des
  verbes est une constante exportée, pas un critère figé ici.
- **Confirmé** : un candidat dont U est une **relance** — « pourquoi tu
  t'arrêtes », « tu t'arrêtes », « pourquoi y a rien », casse et accents
  tolérés. Constante exportée elle aussi.

Le confirmé est le défaut **attesté** par l'utilisateur ; le candidat en est la
**borne haute**. Aucun des deux n'est « le » taux : le rapport les rend côte à côte.

### D3 — Sortie JSON sur stdout, lecture seule

Même régime que `baseline.mjs` : aucune écriture, nulle part ; un fichier ou un
dossier illisible est sauté sans interrompre le lot. Sortie :
`{ generatedAt, totals: { turnEnds, candidates, confirmed }, cases: [ … ] }`,
chaque cas portant `project`, `sessionId`, `timestamp` de A, `confirmed`
(booléen), l'extrait final de A et le début de U, tronqués à une longueur fixe
exportée. ⚠️ `generatedAt` est le seul `new Date()` — c'est un horodatage de
sortie, pas une date de donnée (même usage que `runBaseline`).

## Portée

Dépôt : `claude-config` (`$HOME/.claude`).

- **P1 — `tools/review-log/turn-yield.mjs`** (neuf). Exports :
  - `INTENT_VERBS`, `RELAUNCH_PATTERNS`, `EXCERPT_LENGTH` — constantes ;
  - `isRealUserMessage(entry)` — prédicat de D2 ;
  - `lastSentence(text)` — dernière phrase non vide d'un texte ;
  - `isIntentSentence(sentence)` — intention, et pas une question ;
  - `isRelaunch(text)` — relance ;
  - `findTurnYields(entries)` — les couples (A, U) d'une session, chacun avec
    `candidate` et `confirmed` ;
  - `runTurnYield(root)` — parcours `<root>/<projet>/*.jsonl`, agrégat de D3 ;
  - `main(argv)` — CLI : `argv[0]` = racine, défaut
    `path.join(os.homedir(), '.claude', 'projects')` ; écrit le JSON sur stdout ;
    racine illisible → message sur stderr et `process.exitCode = 1`.
  Import de `parseSession` depuis `./baseline.mjs`.
- **P2 — fixtures synthétiques** dans `__tests__/fixtures/review-log/`, préfixe
  `turn-yield-` (une par régime du § Tests). ⛔ Jamais un transcript réel copié.
- **P3 — `__tests__/review-log-turn-yield-coherence.test.js`** (neuf, nommé
  d'après son sujet).

Non-régression : `baseline.mjs` n'est pas modifié ; les suites
`review-log-baseline-coherence`, `review-log-wiring-coherence` et
`review-log-write-coherence` restent vertes sans retouche — à constater au run
complet. Si l'une rougit (par exemple une énumération des fichiers de
`tools/review-log/` ou des fixtures), c'est une ancre à étendre, **nommée dans le
commit**.

## Hors-scope

- **Le branchement dans `/improve-skill`** (§ Étape 1 (b)) ou `/reflect` : ce
  ticket livre l'instrument ; qui le lit, et à quel moment, est un geste de skill
  distinct.
- **Tout seuil ou alerte** : le détecteur compte, il ne juge pas.
- **L'attribution à une étape de skill** (quelle Étape de `/sdd-run-ticket` a
  précédé la fin de tour) : utile, mais demande de relier le texte au skill en
  cours — à rouvrir si les compteurs montrent un volume qui le justifie.
- **La précision du motif d'intention** au-delà des cas du § Tests : les listes
  de verbes et de relances sont des constantes, on les étend sur constat.

## Tests

Fichier `__tests__/review-log-turn-yield-coherence.test.js`. Convention du dépôt :
chaque `it` porte au-dessus de lui un commentaire `⚠️ Mutation témoin :`, rejouée
(Edit temporaire → rouge constaté → retour).

`isRealUserMessage`
1. message utilisateur à contenu chaîne → `true`.
2. `tool_result` → `false` ; `isMeta: true` → `false`.
3. texte commençant par `<task-notification` (et chacun des trois autres
   préfixes de D2) → `false`.

`lastSentence` / `isIntentSentence`
4. « Registre dense.\n\nJe lance l'agrégation puis le correcteur. » → dernière
   phrase = « Je lance l'agrégation puis le correcteur. », intention `true`.
5. « Je lance la découpe ? » → intention `false` (question).
6. phrase sans verbe d'intention (« Tout est vert. ») → `false`.
7. casse et apostrophe typographique (« J’enchaîne sur la suite. ») → `true`.

`isRelaunch`
8. « pourquoi tu t'arrete ? note la friction » (sans accent) → `true`.
9. « ok go » → `false`.

`findTurnYields`
10. fixture `turn-yield-confirmed` : A `end_turn` texte seul finissant par une
    intention, entrées `queue-operation`/`system` intercalées, puis U relance →
    un cas, `candidate: true`, `confirmed: true`.
11. fixture `turn-yield-candidate-only` : même A, U quelconque (« merci ») →
    `candidate: true`, `confirmed: false`.
12. fixture `turn-yield-question` : A finit par une question, U relance →
    `candidate: false`.
13. A qui porte un `tool_use` → aucun couple (ce n'est pas une fin de tour).
14. A suivi d'un `tool_result` puis d'un vrai U → le `tool_result` n'est pas U :
    aucun couple rattaché à A.
15. session vide ou lignes toutes corrompues → `[]`, pas d'exception.

`runTurnYield` / `main`
16. racine temporaire (`fs.mkdtempSync`) avec deux projets et les fixtures ci-dessus
    → `totals` exacts et un `cases` par candidat, portant `project` et `sessionId`.
17. un fichier illisible ou un dossier non-JSONL dans la racine → sauté, le lot
    continue.
18. racine inexistante → `main` écrit sur stderr et pose `process.exitCode = 1`,
    rien sur stdout.
19. **lecture seule** : l'arbre de la racine temporaire est identique (mêmes
    fichiers, mêmes contenus) avant et après `runTurnYield`.

## Vérification

Depuis le worktree du ticket (`claude-config`, hors arborescence : `npm install`
y est un préalable, cf. `CLAUDE.md` global) :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
npx vitest run review-log-turn-yield
npm test
node tools/review-log/turn-yield.mjs > /dev/null && echo ok
```

La dernière commande joue le détecteur sur les transcripts réels de la machine :
elle doit sortir `ok` (JSON valide, code 0). Les compteurs ne sont **pas**
assertés — le corpus bouge ; l'implémenteur les **cite** dans son rapport, avec
la date.
