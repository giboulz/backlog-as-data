---
id: SKILL-251
title: mesure de revue : recopier l'axe de chaque finding dans les fiches de cycles
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: high
  review: light
  matured: 2026-11-20
---

# SKILL-251

## Problème

Les relecteurs déclarent l'axe de chaque finding dans leur rapport (champ
`**Axe**` du format de `prompts/reviewer.md`), mais les fiches de cycles écrites
par `tools/review-log/write.mjs` (Étape 6.8 de `commands/sdd-run-ticket.md`) ne le
conservent pas : un finding n'y porte que son titre, ses relecteurs, sa
disposition, sa sévérité et sa référence.

L'analyse du 2026-11-20 (SKILL-241 ; note
`$HOME/sdd-metrics/analyses/2026-11-20-relecteurs-et-dosage.md`) a dû approcher
l'axe par un marqueur lexical sur les titres — une borne basse et bruitée, qu'elle
signale comme réserve. Elle recommande d'enregistrer l'axe.

Arbitré avec l'utilisateur le 2026-11-20 : livrer cet enregistrement **avec**
SKILL-250, pour que la période d'observation que lira SKILL-252 porte l'axe dès
son début — c'est ce qui dira sur quels axes le relecteur sans lentille manque des
bloquants. Au challenge de la même maturation (item 1, tranché par l'utilisateur),
ce ticket enregistre **aussi** les lentilles données à chaque relecteur : c'est
ce qui sépare l'avant de l'après SKILL-250, cycle par cycle, sans date de coupure.

## Décision

**Constats d'entrée (2026-11-20).**

- `tools/review-log/write.mjs` : `SCHEMA_VERSION = 6` ; un finding du fichier de
  findings a les clés **exactes** `FINDING_KEYS = ['i', 'reviewers', 'disposition',
  'severity', 'ref', 'title']`, validées par `parseFinding` (moyen :
  `grep -n -E "SCHEMA_VERSION|FINDING_KEYS|function parseFinding" tools/review-log/write.mjs`).
  Un drapeau inconnu fait échouer l'écrivain.
- Les fiches sont poussées par `tools/sdd-push/push.mjs` (SKILL-55), groupées par
  `schema`, vers un consommateur **tiers** : la route `app/api/sdd/ingest/route.ts`
  du dépôt `personal-hub` (`D:/personal-hub`), dont
  `SUPPORTED_SCHEMAS = [1, 2, 3, 4, 5, 6]` refuse en `400` toute autre version
  (moyen : `grep -n SUPPORTED_SCHEMAS app/api/sdd/ingest/route.ts` dans ce dépôt).
  Le producteur ré-émet tout le corpus à chaque appel : une version refusée entre
  dès qu'elle est acceptée.
- Précédent exact : le passage au schéma 6 (SKILL-123, commit `94de117`), qui a
  touché `write.mjs`, `commands/sdd-run-ticket.md` (registre et Étape 6.8),
  `specs/skill-29.md`, `specs/skill-55.md` (§ Évolution) et leurs tests.
- Le registre de l'Étape 6.6 a pour en-tête exact
  `| # | Finding (titre court) | Relecteur | Disposition | Sévérité |`, gardé par
  `__tests__/severite-finding-coherence.test.js`, qui fige aussi un séparateur à
  cinq colonnes et les six clés de l'exemple de l'Étape 6.8 (`CLES`).

**D1 — Un champ `axis` sur chaque finding.** Valeur : un entier de `1` à `4`, ou
`null`. `FINDING_KEYS` devient
`['i', 'reviewers', 'disposition', 'severity', 'axis', 'ref', 'title']` ;
`parseFinding` refuse toute autre valeur qu'un entier 1–4 ou `null`, et une clé
`axis` absente (clés exactes).

**D2 — Un champ `lenses` à la racine de la fiche.** Un drapeau neuf de l'écrivain,
`--lenses <liste>`, **facultatif** : une liste séparée par des virgules, une entrée
par relecteur dans l'ordre de lancement, chaque entrée un chiffre de `1` à `4` ou
`aucune` (ex. `1,2,aucune` en `deep`, `aucune` en `light`). La fiche porte
`lenses: [1, 2, null]` ; drapeau absent → `lenses: null` (inconnu). Le nombre
d'entrées doit égaler `--reviewers` ; sinon, ou sur une entrée hors domaine, échec.
En dosage `none`, pas de drapeau (aucun relecteur). L'Étape 6.8 prescrit de passer
les lentilles **réellement données** à l'Étape 6.3. Une session restée sur un texte
antérieur n'a pas le drapeau : sa fiche dit `lenses: null` et SKILL-252 l'exclut.

**D3 — Schéma 7.** `SCHEMA_VERSION` passe à `7` pour D1 et D2 ensemble.

**D4 — L'axe se recopie, comme la sévérité.** Source : la ligne `**Axe**` du
rapport en `light`, celle de l'occurrence retenue dans la liste agrégée en `deep`
(`prompts/aggregator.md` recopie le finding verbatim, Axe compris). Le registre de
l'Étape 6.6 gagne une colonne **Axe**, après **Sévérité**. Une ligne `**Axe**`
absente, ou qui ne porte pas **exactement un** chiffre de 1 à 4 (« 2, 4 », « 1/3 »,
texte), donne `—` au registre et `axis: null` à la fiche — ⛔ jamais un axe choisi
par l'orchestrateur, jamais le premier d'une liste.

**D5 — Limite écrite : l'axe enregistré est celui d'un relecteur** (arbitré au
challenge, item 4). En `deep`, l'agrégateur retient une occurrence « la mieux
formulée », souvent celle d'un relecteur à lentille, qui tend à classer dans son
axe ; la divergence d'axe entre relecteurs n'est pas enregistrée. La lecture par
axe de SKILL-252 est donc indicative.

**D6 — Les pages de schéma suivent, dans le même commit.** `specs/skill-55.md`,
§ Évolution, ajoute `schema: 7` (SKILL-251, champs `axis` et `lenses`) —
`__tests__/sdd-telemetry-coherence.test.js` l'exige. `specs/skill-29.md` : § Schéma
documente `axis` et `lenses` sur le modèle de `severity` (comme SKILL-123 l'a fait
pour le schéma 6), **et** la note de supersession de § « Ce que l'orchestrateur
passe » (ligne qui énumère `{i, reviewers, disposition, severity, ref, title}`)
nomme la clé `axis` — sa seconde description normative, que SKILL-123 avait
d'abord oubliée.

**D7 — Le consommateur.** Accepter le schéma 7 dans `personal-hub` est le ticket
**SDD-30** de ce dépôt, ouvert le 2026-11-20 (arbitré au challenge, item 3), traité
à part, sans bloquer ce ticket : jusqu'à sa livraison, le tableau de bord ne reçoit
pas les cycles neufs ; rien n'est perdu. Sans effet sur SKILL-252, qui lit les
fiches locales.

## Portée

1. `tools/review-log/write.mjs` — D1, D2, D3.
2. `commands/sdd-run-ticket.md` — § Étape 6.6 (colonne **Axe** et sa règle de
   recopie, D4) ; § Étape 6.8 (clé `axis` dans la description et l'exemple du
   fichier de findings ; drapeau `--lenses` dans la commande et sa substitution,
   D2).
3. `specs/skill-55.md` (§ Évolution) et `specs/skill-29.md` (§ Schéma et note de
   supersession de § « Ce que l'orchestrateur passe ») — D6.
4. `__tests__/review-log-write-coherence.test.js` — tests neufs, fixtures (clé
   `axis`), et tests existants **amendés, pas doublés** : « schema vaut 6 »,
   « Cas 12 — SCHEMA_VERSION vaut 6 », « la section nomme `severity` et son exemple
   porte `schema: 6` ».
5. `__tests__/severite-finding-coherence.test.js` — en-tête du registre, séparateur
   (six colonnes), constante `CLES` (sept clés) : amendés.
6. `__tests__/sdd-telemetry-coherence.test.js` — doit rester vert avec D6.
7. `__tests__/skill-size-ceiling-coherence.test.js` — `PLAFOND_SKILL`, à marge
   nulle : franchi, **re-mesuré** après rédaction, commentaire daté nommant SKILL-251.
8. `tools/sdd/points-d-arret.json` — une entrée neuve par ligne neuve que le filet
   du registre attrape.

Tout autre lecteur que
`git grep -n -E "FINDING_KEYS|CLES|Disposition \| Sévérité|schema: 6|SCHEMA_VERSION" -- tools __tests__ commands prompts steps specs/skill-29.md specs/skill-55.md`
rendrait au codage est mis à jour de même.

## Hors-scope

- Accepter le schéma 7 dans `personal-hub` : SDD-30 (D7).
- Ré-écrire les fiches existantes : elles gardent leur schéma.
- L'analyse des fiches : SKILL-252.

## Tests

Dans `__tests__/review-log-write-coherence.test.js` (fichier existant du sujet),
sauf mention ; chaque `it()` nomme sa mutation-témoin. Les tests de l'écrivain
passent par sa racine de mesures **injectée** (comme les tests existants), jamais
par `~/sdd-metrics`.

1. `axis: 3` → succès, la fiche porte `axis: 3`.
2. `axis: null` → succès, `axis: null`. Mutation : coercer `null` en `1` → rouge.
3. `axis: 0`, `axis: 5`, `axis: "2"` → échec, message qui nomme `axis` et le
   domaine. Mutation : accepter une chaîne → rouge.
4. Clé `axis` absente → échec. Mutation : rendre `axis` facultatif → rouge.
5. `--lenses 1,2,aucune` avec `--reviewers 3` → `lenses: [1, 2, null]`. Sans le
   drapeau → `lenses: null`. Mutation : défaut `[]` au lieu de `null` → rouge.
6. `--lenses 1,2` avec `--reviewers 3`, ou `--lenses 1,5,aucune` → échec.
   Mutation : ne pas contrôler le nombre d'entrées → rouge.
7. Schéma : les tests existants « schema vaut 6 » et « Cas 12 » sont **amendés**
   pour `7`. Mutation : laisser `6` → rouge.
8. **Prose de § Étape 6.8** (`__tests__/severite-finding-coherence.test.js`) :
   l'exemple littéral du fichier de findings, passé au vrai `parseFinding`, est
   accepté (test existant, `CLES` à sept clés) ; la commande de l'écrivain porte
   `--lenses`.
9. **Prose de § Étape 6.6** (même fichier) : la règle « Axe absent → `—` / `null` »
   est écrite, avec « jamais » dans la même phrase ; le domaine `1` à `4` de la
   prose égale celui de l'écrivain (lu de son export). Mutations : retirer la phrase
   ⛔ → rouge ; écrire `1` à `5` dans la prose → rouge.

## Vérification

1. Worktree `claude-config` : `npm install` (préalable explicite), puis `npm test`
   — suite complète verte, code de sortie lu directement.
2. ⛔ Aucune exécution de `write.mjs` hors des tests : sous Windows, `os.homedir()`
   ignore `HOME`, et une fiche factice irait dans le vrai `~/sdd-metrics/cycles/`,
   le corpus de SKILL-252.
3. Mutations-témoins 2 à 9 rejouées, chacune rouge puis restaurée par `Edit`.

## Challenge

Passe `/mature` du 2026-11-20, lot SKILL-250 · SKILL-251, cas 2 (lentilles archi
et sceptique). Numérotation unique du lot.

- **1 (à trancher)** — l'avant/après de SKILL-250 ne se date pas sûrement.
  **Révisée** (D2 : champ `lenses` par cycle) — **tranchée par l'utilisateur**
  (option a).
- **3 (à regarder)** — `personal-hub` refusera le schéma 7, contrairement au
  précédent. **Révisée** (D7 : SDD-30 ouvert, non bloquant) — préco acceptée par
  l'utilisateur.
- **4 (à regarder)** — biais d'étiquetage de l'axe en `deep`. **Défendue, limite
  écrite** (D5) — préco acceptée par l'utilisateur.
- **11** — `PLAFOND_SKILL` à marge nulle. **Révisée** (Portée 7) — préco non
  contestée.
- **12** — `validateFinding` n'existe pas. **Révisée** (`parseFinding`, moyen de
  constat élargi) — préco non contestée.
- **13** — la vérification 2 aurait écrit une fausse fiche dans le vrai corpus.
  **Révisée** (retirée, interdite, couverte par les tests) — préco non contestée.
- **14** — cinq tests existants cassés non listés. **Révisée** (Portée 4 et 5,
  amendés pas doublés) — préco non contestée.
- **15** — seconde description normative de `specs/skill-29.md`. **Révisée** (D6)
  — préco non contestée.
- **16** — `points-d-arret.json` hors portée. **Révisée** (Portée 8) — préco non
  contestée.
- **17** — prose des Étapes 6.6 et 6.8 non gardée. **Révisée** (tests 8 et 9) —
  préco non contestée.
- **18** — axe multiple recopié en silence. **Révisée** (D4 : `null`) — préco non
  contestée.
