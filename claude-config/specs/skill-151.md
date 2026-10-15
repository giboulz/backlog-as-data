---
id: SKILL-151
title: Lecture a posteriori du dosage : combien de relecteurs et de challengers ont ete poses — la donnee existe deja dans les fiches, il manque le verbe
type: ticket
status: shipped
priority: must
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-09-25
---

# SKILL-151

## Problème

[SKILL-150](specs/skill-150.md) retire le signal **(iv)** — la question qui faisait
approuver, avant chaque passe, le dosage de challenge et les propositions `review: none`.
C'était le **seul** endroit où le dosage devenait visible. Arbitrage de l'utilisateur,
2026-09-25 :

> « Je ne veux pas valider ce niveau de détails. **Par contre, je veux savoir a postériori
> combien de reviewer ont été posé pour voir si j'ajuste** (et c'est lié à la lecture de
> metrics sur personal hub). »

### La donnée est déjà écrite — rien à instrumenter

Constaté le 2026-09-25 sur `~/sdd-metrics/cycles/**` : **364 cycles enregistrés**, chaque
fiche portant déjà tout ce qu'il faut. Exemple réel (`2026-09/2026-09-25-WOTC-15-…json`,
`schema: 6`) :

```json
{ "ticket": "WOTC-15", "dosage": "light", "reviewed": true, "reviewers": 1,
  "r": 3, "u": 3,
  "findings": [ { "i": 1, "reviewers": ["A"], "disposition": "corrigé",
                  "severity": "mineur", "ref": "ea18b9b7" } ] }
```

Lecture faite le 2026-09-25 sur l'ensemble du corpus :

```
197  deep  / 3 relecteurs          1436 findings sur les cycles deep :
167  light / 1 relecteur             vus par 1 seul relecteur : 757  (52,7 %)
                                     vus par 2 relecteurs     : 340  (23,7 %)
                                     vus par les 3            : 339  (23,6 %)

sévérité × couverture :   bloquant  mineur     findings vus par UN SEUL relecteur,
  vu par 1 seul     :        47      201       par relecteur :
  vu par 2          :        43       60         A 187  ·  B 249  ·  C 321
  vu par les 3      :        57       31
```

**Il ne manque donc qu'un verbe de lecture**, et éventuellement une surface. Le champ
`dosage` couvre les relecteurs ; ⚠️ **le nombre de challengers de spec (Étape 5.5 de
`/mature`) n'a PAS été vérifié comme présent dans une fiche** — à constater avant de
prescrire, c'est peut-être le seul vrai trou de données de ce ticket.

### ⚠️ Une anomalie non expliquée, qui interdit une lecture naïve

`A` / `B` / `C` sont des étiquettes de relecteurs censés être **identiques** (même
agent-def `sdd-reviewer`, même prompt figé, même model/effort épinglés). Or la
répartition des findings trouvés par un **seul** relecteur est 187 / 249 / 321 — un
facteur **1,7**. Deux explications possibles, aucune vérifiée : l'attribution des lettres
n'est pas symétrique (ordre de rapport, ordre d'agrégation), ou les trois ne voient
réellement pas la même chose.

⛔ **Tant que ce n'est pas tranché, un rendu qui classerait les relecteurs mentirait.**
Seul le total (« 52,7 % des findings vus par un seul relecteur ») est solide.

## Décision

Maturé le 2026-09-25. Arbitrage de l'utilisateur à la gate de `/mature` : portée
recentrée sur les **challengers**, seul vrai trou de données ; puis dispositions des
objections du challenge, toutes retenues (§ Challenge).

- **D1 — Relecteurs : aucun verbe local.** La donnée existe dans chaque fiche
  (`dosage`, `reviewers` : `grep -c '"reviewers"' ~/sdd-metrics/cycles/*/*.json`), et
  personal-hub la lit déjà (via `tools/sdd-push/push.mjs` → table `sdd_cycles`) :
  `lib/sdd/kpi.ts` (A4, coût par dosage, série par jour) et `lib/sdd/gate.ts`
  (dispositions, redondance, exclusivité par dosage). Le **nombre de cycles par
  dosage** y est affiché en étiquette `deep · n` —
  `grep -n "formatN(b.n)" ~/personal-hub/components/sdd/BoitesMoustaches.tsx` —
  ⚠️ mais `n` n'y compte que les cycles **dont les tokens sont mesurés**, pas tous les
  cycles. Un compte sur tous les cycles relève d'un ticket **personal-hub**, pas d'un
  troisième lecteur ici.
- **D2 — Challengers : le trou est réel, ce ticket le ferme.** `/mature` n'écrit
  aucune fiche : le nombre de challengers de l'Étape 5.5 n'est enregistré nulle part.
  Constat : `ls ~/sdd-metrics` (pas de `challenges/`) et
  `grep -rln "challeng" ~/sdd-metrics/cycles` (seules occurrences : des titres de
  findings). Ce ticket crée l'enregistrement sous `~/sdd-metrics/challenges/<AAAA-MM>/`,
  jamais mêlé à `cycles/` (l'unité est la **passe de `/mature`**, pas le cycle de
  ticket). **Le schéma fait foi ici**, dans cette spec (§ Portée 1), comme
  `specs/skill-29.md` pour `cycles/`.
- **D3 — On enregistre ce qui a été POSÉ, pas ce qui était prescrit.** `challengers`
  compte les agents réellement lancés ; un écart avec le cas du dosage est accepté et
  enregistré. C'est précisément le signal d'ajustement que l'utilisateur veut lire.
- **D4 — Lecture locale : un verbe `summary`**, cité par `commands/mature.md`, pour
  que la donnée soit lisible dès sa première écriture. Il ne lit **que**
  `challenges/` — jamais `cycles/` (D1).
- **D5 — L'invariant du dossier.** Une absence de mesure reste une absence, jamais un
  zéro : un cas 0 écrit `challengers: 0` (le dosage a choisi zéro, c'est un fait) ;
  une passe sans fiche — antérieure à ce ticket, arrêtée à la gate, ou
  `~/sdd-metrics` absent — n'est **pas** un zéro, et `summary` rend la date de la
  première fiche du corpus pour que la période non couverte ne se lise pas comme
  « aucun challenger ».
- **D6 — Aucun classement de lentilles ni de relecteurs.** L'anomalie A/B/C
  (§ Problème) n'est pas tranchée ; rien de ce que ce ticket produit n'attribue un
  résultat à une lentille ou à une lettre.

## Portée

1. **`tools/review-log/challenges.mjs`** (neuf) — trois verbes. Chaque verbe
   refuse en **exit 1**, avec motif : drapeau inconnu, drapeau valué sans valeur,
   positionnel superflu, drapeau requis absent.
   - **`spawn`** — une fiche par passe, **écrite une fois la gate franchie**, juste
     après le spawn des challengers — ou, en cas 0, au même point de la passe, sans
     spawn. Drapeaux : `--date <AAAA-MM-JJ>` (requis, jamais inventé), `--repo`
     (requis), `--mode` (requis, énuméré `MODES` **importé** de `write.mjs`, pas
     recopié), `--lot <ID,ID,…>` (requis, ≥ 1 id non vide), `--case 0|1|2|3` (requis
     : le cas **retenu** au bandeau), `--challengers <n>` (requis, entier ≥ 0 : les
     agents **réellement lancés**), `--lens <texte>` (répétable, **verbatim**, aucun
     énuméré : le vocabulaire des lentilles vit dans `commands/mature.md` et n'est pas
     recopié ici), `--floor` (booléen : le plancher de profondeur a relevé le cas de
     0 à 1 ; **refusé** si `--case` ≠ 1). Contrôle : nombre de `--lens` =
     `--challengers`.
     Fiche (`kind: "spawn"`, `schema: 1`) : `schema`, `kind`, `date`, `writtenAt`,
     `repo`, `mode`, `lot` (tableau), `lotSize`, `case`, `challengers`, `lenses`,
     `floorApplied`, `deviation` (`challengers − case` ; `0` quand le posé égale le
     prescrit). Chemin : `challenges/<AAAA-MM>/<date>-<id>-spawn.json`, où `<id>` est
     le premier id du lot passé par **`sanitizeSegment`**, désormais **exporté** de
     `write.mjs` (pas de seconde copie).
   - **`outcome`** — une fiche par passe dont l'arbitrage des objections est **clos**
     (étape « Arbitrage » de l'Étape 5.5) ; jamais en cas 0. Drapeaux : `--date`,
     `--lot` (mêmes règles), `--revised <n>` et `--defended <n>` (**tous deux
     requis**, entiers ≥ 0). Fiche (`kind: "outcome"`, `schema: 1`) : `schema`,
     `kind`, `date`, `writtenAt`, `lot`, `revised`, `defended`. Chemin :
     `challenges/<AAAA-MM>/<date>-<id>-outcome.json`. Une passe dont l'arbitrage est
     abandonné n'a pas de fiche `outcome` : son rendement est **non mesuré**, jamais
     `0`.
   - Les deux verbes d'écriture sont **no-op en exit 0** (motif sur stderr) quand
     `resolveMetricsRoot` (importé de `write.mjs`) rend `root: null`, et n'écrasent
     jamais : suffixe `-2`, `-3`…
   - **`summary`** — drapeau optionnel `--since <AAAA-MM-JJ>` (mal formé → exit 1).
     Imprime **toujours** un JSON sur stdout, exit 0 :
     - `~/sdd-metrics` ou `challenges/` absent → `{ measured: false, reason }`. Il
       n'exige **pas** de `.git` : c'est une lecture.
     - sinon `measured: true`, avec : `firstRecordDate` / `lastRecordDate` (sur le
       **corpus entier**, filtre ignoré), `since`, `passes` (fiches `spawn` retenues),
       répartition par `case`, total `challengers`, total `deviation` non nulle,
       `floorApplied`, répartition par `repo`, et — par cas — `revised` / `defended`
       sommés sur les passes qui ont une fiche `outcome`, avec le nombre de passes
       **sans** `outcome` (non mesurées, jamais comptées à 0). Aucune fiche depuis
       `--since` → `measured: true` et compteurs à `0` : c'est un fait mesuré.
     - `unreadable` (JSON illisible) et `rejected` (parsable mais hors schéma :
       `schema` ≠ 1, `kind` inconnu, champ requis absent ou mal typé) : listés avec
       leur motif, jamais sommés, sur le modèle de `push.mjs`.
   - Exports : `parseArgs`, `buildSpawnRecord`, `buildOutcomeRecord`,
     `challengeRecordPath`, `readRecords`, `summarize(records, { since })`, `main`.
2. **`tools/review-log/write.mjs`** — deux gestes, sans changement de comportement :
   exporter `sanitizeSegment` ; factoriser la boucle `wx` de `writeRecord` en un
   export `writeUniqueFile(root, relativePath, record, deps)`, `writeRecord` devenant
   `writeUniqueFile(root, recordPath(record), record, deps)`. ⛔ Pas de seconde copie
   de la boucle dans `challenges.mjs`.
3. **`commands/mature.md`** :
   - **§ Étape 5.5**, sous-section « Mesure » — ancrée sur le **spawn**, jamais sur la
     gate ni sur un signal nommé (SKILL-150 retire le signal (iv) de cette même
     Étape : l'ancre doit survivre à ce retrait). Elle prescrit : `spawn` lancé par
     l'orchestrateur depuis son propre shell, chemin résolu par `homedir()` (même
     forme que le `WRITER` de `/sdd-run-ticket`, Étape 6.8), juste après le spawn —
     **aussi en cas 0** ; `outcome` à la clôture de l'arbitrage ; `--date` = la date
     du jour du contexte ; ⛔ ne jamais commiter dans `~/sdd-metrics` ; un no-op (exit
     0 sans chemin) n'est pas une panne, son motif se reporte dans la réponse finale ;
     la lecture a posteriori se fait par `challenges.mjs summary`.
   - **§ Récap avant effets de bord** — l'énumération des mutations nomme la fiche de
     mesure (hors dépôt versionné par le skill, jamais commitée), pour que « la
     première mutation, quelle qu'elle soit » reste vrai. ⚠️ SKILL-150 réécrit la gate
     de ce même § : ce ticket n'ajoute qu'un item à l'énumération, il ne touche pas
     la gate.
   - ⚠️ Pas de plafond de taille sur `commands/mature.md` (constat :
     `grep -n "commands/mature.md" __tests__/skill-size-ceiling-coherence.test.js` ne
     rend qu'un commentaire).
4. **`~/sdd-metrics/README.md`** (autre dépôt) — une ligne sous « Ce qui vit ici » :
   `challenges/`, schéma dans `specs/skill-151.md` de `claude-config`. ⛔ **Pas
   l'implémenteur** : ce fichier n'est pas dans le diff du ticket. C'est
   l'orchestrateur qui la pose et la commite dans `~/sdd-metrics` à la livraison.

## Hors-scope

- **La surface personal-hub des challengers** : autre dépôt, et elle exige aussi
  d'étendre `tools/sdd-push/push.mjs` (qui ne pousse que `<root>/cycles`) et une table
  côté hub. Ticket à ouvrir **dans personal-hub** quand l'utilisateur le décidera —
  aucun id n'est réservé ici. D'ici là, la lecture est `summary` (D4).
- **Un compte de cycles par dosage sur tous les cycles** (et non les seuls mesurés) :
  ticket personal-hub (D1).
- **Un verbe de lecture des relecteurs** — D1.
- **L'anomalie A/B/C** et tout classement de lentilles — D6.
- **Le « bon » nombre de challengers ou de relecteurs** : ce ticket livre la mesure,
  l'ajustement reste une décision de l'utilisateur.
- **Les propositions `review: none` de l'Étape 6** : le `review` retenu est déjà dans
  la fiche de cycle (`exec.review`, `dosage`) au moment du `/sdd-run-ticket`.
- **La reconstitution des passes antérieures** depuis les sections `## Challenge` des
  specs : elles ne donnent ni le cas ni le nombre de challengers de façon fiable.

## Tests

Fichier neuf, nommé d'après son sujet : **`__tests__/review-log-challenges-coherence.test.js`**
(modèle : les `review-log-*-coherence.test.js`). Fixtures synthétiques, racine
temporaire injectée — jamais `~/sdd-metrics` réel.

- **`parseArgs`** — pour chacun des trois verbes : happy path ; drapeau inconnu,
  drapeau valué sans valeur, positionnel superflu, requis absent → refus. `spawn` :
  cas 0 à 3 ; `--date` mal formée ; `--mode` hors énuméré ; `--case` hors 0..3 ;
  `--challengers` négatif / non entier ; nombre de `--lens` ≠ `--challengers` ;
  `--floor` avec `--case` ≠ 1 → refus ; `--floor --case 1` accepté ; `--lot` vide ou
  à id vide → refus ; `--case 2 --challengers 1 --lens archi` **accepté** (écart
  posé/prescrit). `outcome` : `--revised` ou `--defended` absent → refus. `summary` :
  `--since` mal formé → refus. Verbe inconnu ou absent → refus.
- **`buildSpawnRecord`** — tous les champs ; `lotSize` ; `deviation` (`0` si égal,
  `-1` pour le cas 2 à 1 challenger) ; lentilles verbatim, accents compris
  (`découpage/séquencement`).
- **`buildOutcomeRecord`** — tous les champs.
- **`challengeRecordPath`** — `challenges/<AAAA-MM>/<date>-<id>-<kind>.json` ; un
  premier id `../x` reste sous `challenges/<AAAA-MM>/`.
- **`readRecords(root)`** — `challenges/` absent → absence signalée ; JSON illisible
  → `unreadable` ; parsable hors schéma (schéma 2, `kind` inconnu, `challengers`
  absent) → `rejected` avec motif, jamais sommé.
- **`summarize(records, { since })`** — répartition par cas, total, écarts,
  plancher, par `repo`, révisées/défendues par cas, passes sans `outcome` comptées
  à part ; `since` filtre les passes mais pas `firstRecordDate` ; rien depuis
  `since` → `measured: true` et `0` ; corpus vide → `measured: false`.
- **`main`** — `spawn` et `outcome` écrivent et impriment le chemin ; deux écritures
  du même nom → `-2`, premier fichier intact ; sous-dossier `<AAAA-MM>` absent → créé ;
  racine sans `.git` → no-op, exit 0, motif sur stderr ; `summary` sans
  `~/sdd-metrics` → JSON `measured: false` sur stdout, exit 0 ; `summary` sur une
  racine **sans** `.git` mais avec `challenges/` → lit.

Pour `write.mjs` : **`writeUniqueFile`** (chemin relatif donné, suffixe `-2`,
sous-dossier créé) et **`sanitizeSegment`** (exporté, `../evil` neutralisé). Les
tests existants de `writeRecord` (`__tests__/review-log-write-coherence.test.js`)
restent verts **sans retouche** : c'est la preuve que la factorisation ne change rien.

Pour le câblage, dans **`__tests__/mature-skill-coherence.test.js`** : § Étape 5.5 de
`commands/mature.md` nomme `challenges.mjs spawn` et `outcome`, résout le chemin par
`homedir()`, passe `--date`, dit l'écriture **aussi en cas 0**, la place **après le
spawn** (et non avant le bandeau), interdit le commit dans `~/sdd-metrics`, cite
`summary` ; § Récap nomme la fiche de mesure dans son énumération.

## Vérification

Depuis le worktree du ticket (`npm install` préalable, cf. `CLAUDE.md` global) :

```bash
npx vitest run review-log-challenges review-log-write mature-skill
npm test
```

Puis un aller-retour réel du binaire, contre un **home jetable** — `challenges.mjs`
résout la racine par `os.homedir()`, qui lit `HOME` sous POSIX et `USERPROFILE` sous
Windows : les deux sont redirigés, `~/sdd-metrics` n'est jamais touché. Sous bash :

```bash
FAKE="$(mktemp -d)" && mkdir -p "$FAKE/sdd-metrics/.git" && HOME="$FAKE" USERPROFILE="$FAKE" node tools/review-log/challenges.mjs spawn --date 2026-09-25 --repo "$PWD" --mode same-repo --lot SKILL-151 --case 3 --challengers 3 --lens archi --lens sceptique --lens "découpage/séquencement" && HOME="$FAKE" USERPROFILE="$FAKE" node tools/review-log/challenges.mjs summary
```

Attendu : un chemin sous `$FAKE/sdd-metrics/challenges/`, dont la fiche porte les
trois lentilles avec leurs accents intacts, puis un JSON `measured: true`, `passes: 1`.

## Matière pour la maturation (résolue)

> Résolue à la maturation du 2026-09-25 par § Décision (D1–D6) : conservée comme trace, elle ne prescrit plus rien.

⚠️ **Ce ticket est la contrepartie de [SKILL-150](specs/skill-150.md) et doit sortir avant
ou avec lui.** Retirer la question sans ouvrir la lecture supprime le seul endroit où le
dosage était visible.

**Pistes, à vérifier avant de prescrire — aucune n'a été ouverte.**

- **Où vit le verbe ?** `tools/review-log/` porte déjà `write.mjs` et `baseline.mjs` : un
  `read`/`dosage` y a sa place. ⛔ Vérifier d'abord ce que `read.mjs` de
  `tools/sdd-telemetry/` fait déjà — il y a deux lecteurs dans ce dépôt et le risque de
  troisième copie est réel.
- **La surface personal-hub est un AUTRE dépôt.** L'utilisateur l'a nommée
  (« hébergé sur Vercel, c'est son but à lui »). ⛔ Trancher d'abord si ce ticket livre
  seulement le verbe local, ou aussi la surface — auquel cas le ticket de la surface
  s'ouvre **dans le dépôt de personal-hub**, pas ici (règle « où ouvrir le ticket » du
  `CLAUDE.md` global). ⚠️ Et la charge de télémétrie porte `user.email` : réserve déjà
  écrite dans le plan de suivi.
- **⚠️ Dépendance à l'arbitrage `V7-a`** (« la télémétrie reste-t-elle ? »). ⛔ Mais ne pas
  confondre : `~/sdd-metrics/cycles/**` (les fiches, écrites par `tools/review-log/`) et
  `~/sdd-metrics/telemetry/**` (les instantanés OTEL) sont **deux sources distinctes**.
  Ce ticket ne lit que les **fiches**, qui ne dépendent d'aucun collecteur. Vérifier ce
  point avant de déclarer ce ticket bloqué par `V7-a` : il ne l'est probablement pas.
- **L'invariant du dossier reste dû** : une absence de mesure reste une absence, jamais un
  zéro. Un cycle sans fiche ne compte pas comme « 0 relecteur ».
- ⛔ **Ne pas figer un nombre** de cycles, de findings ou de pourcentages dans la portée :
  le corpus grandit à chaque cycle. Cf.
  `candidate-clause-qui-fige-un-nombre-au-lieu-d-un-critere` (n=2) et
  `candidate-mesure-pre-annoncee` (n=5).

**Ce que ce ticket ne doit pas faire** : conclure quoi que ce soit sur le **bon** nombre
de relecteurs. Il livre la lecture ; l'ajustement est une décision de l'utilisateur, prise
sur ce qu'elle montre.

## Challenge

Dosage cas 2 (lot de 1 ; signal : multi-sous-systèmes — skill `/mature`,
`tools/review-log`, dépôt de données `sdd-metrics`) : deux challengers vierges, archi et
sceptique, le 2026-09-25. Toutes les dispositions ci-dessous ont été arbitrées par
l'utilisateur.

| # | Objection (lentille) | Issue |
|---|---|---|
| 1 | Écriture « dès le dosage » en cas 0 : avant bandeau et gate ; passe arrêtée ou rejouée → fiche fausse ou double ; arbitrage abandonné → challengers lancés sans fiche (archi, sceptique) | **Révisée** — fiche `spawn` après la gate, juste après le spawn (cas 0 compris) ; issues dans une fiche `outcome` séparée ; passe arrêtée à la gate → rien |
| 2 | La fiche absente de l'énumération du § Récap contredit « la première mutation, quelle qu'elle soit » (archi, sceptique) | **Révisée** — § Récap la nomme (Portée 3) |
| 3 | `--challengers` = cas imposé : enregistre le prescrit, pas le posé (archi) | **Révisée** — D3, champ `deviation` |
| 4 | `--lens` : énuméré recopié de `mature.md`, composition non contrôlée (archi, sceptique) | **Révisée** — verbatim, sans énuméré |
| 5 | `--floor` ambigu, `--case 0 --floor` accepté (sceptique) | **Révisée** — « relevé 0 → 1 », refusé si `--case` ≠ 1 |
| 6 | `--revised`/`--defended` absents acceptés en cas ≥ 1, à l'inverse de `write.mjs` (sceptique) | **Révisée** — requis dans `outcome` |
| 7 | Premier id du lot sans assainissement : traversée de chemin (archi, sceptique) | **Révisée** — `sanitizeSegment` exporté et réutilisé |
| 8 | `summary` : deux formes d'absence (stdout vide / JSON) ; `.git` exigé pour lire (archi, sceptique) | **Révisée** — toujours un JSON ; pas de `.git` pour lire |
| 9 | `--since` : filtre sans domicile ; « rien depuis » vs « jamais mesuré » ; début de couverture perdu (archi, sceptique) | **Révisée** — `summarize(records, { since })`, `firstRecordDate` sur le corpus entier |
| 10 | Fiches parsables hors schéma sommées en silence (archi, sceptique) | **Révisée** — `rejected` avec motif |
| 11 | `summary` sans rendement (objections) ni répartition par dépôt (archi) | **Révisée** — révisées/défendues par cas, par `repo` |
| 12 | Recouvrement avec SKILL-150 sur l'Étape 5.5, qui nomme (iv) (archi, sceptique) | **Révisée** — ancre sur le spawn, jamais sur la gate ; note de recouvrement |
| 13 | Schéma `challenges/` sans domicile ; README de `sdd-metrics` muet (archi) | **Révisée** — schéma dans cette spec ; ligne README posée par l'orchestrateur (Portée 4) |
| 14 | Vérification non rejouable, visait le vrai `~/sdd-metrics` (archi, sceptique) | **Révisée** — home jetable (`HOME` + `USERPROFILE`), accents compris |
| 15 | D1 : `grep "dosage"` prouve le mot, pas un compte de relecteurs par période (sceptique) | **Défendue, constat corrigé** — le hub affiche `deep · n` (`BoitesMoustaches.tsx`), restreint aux cycles mesurés, restriction écrite ; compte sur tous les cycles = ticket personal-hub |
| 16 | Surface hub des challengers sans ticket : après SKILL-150, lecture introuvable (archi) | **Défendue** — hors-scope maintenu ; `summary` cité par `mature.md` (Portée 3) |
| 17 | « Matière non arbitrée » laissée ouverte dans une spec maturée (sceptique) | **Révisée** — section marquée résolue par D1–D6 |
