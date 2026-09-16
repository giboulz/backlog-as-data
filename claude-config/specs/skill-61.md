---
id: SKILL-61
title: Declarer la concurrence dans l enregistrement de cycle : un delta contamine n est pas identifiable
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-24
---

# SKILL-61

## Problème

`tokens` est cumulatif (`scope: "session-to-date"`) : le coût d'un cycle est la
**différence** entre deux enregistrements consécutifs d'une même session. Quand deux
lancements se chevauchent, le delta du second absorbe une part du travail du premier —
et **aucun champ de l'enregistrement ne le déclare**. Le cycle porte un coût faux, et
rien ne le dit.

### Ce qui a été mesuré (2026-08-24, 39 cycles au moment du dépouillement)

Deux paires concurrentes sur vingt cycles, et elles ne se détectent **pas** de la même
façon :

| Paire | Session | Inversion `writtenAt` / `spawnIndex` ? | Autre signal |
|---|---|---|---|
| `SKILL-41` (s03, 14:49:25) / `BLG-07` (s04, **14:46:40**) | `d493aa1f` | **oui** — `spawnIndex` 4 écrit 2 min 45 **avant** `spawnIndex` 3 | `subagentTokens` rigoureusement identiques (`1 351 708`) ; Δ relecteur de SKILL-41 = **0**, impossible en dosage `deep` |
| `SKILL-48` (s03, 13:10:40) / `SKILL-49` (s04, 13:18:12) | `97cfdd24` | **NON** — les deux ordres concordent | Δ relecteur de SKILL-49 = **0** |

### Pourquoi la détection en aval ne suffit pas

`lib/sdd/deltas.ts` de `personal-hub` (SDD-02) détecte la concurrence par **inversion**
entre l'ordre `writtenAt` et l'ordre `spawnIndex`. C'est ce qui a permis de repérer la
première paire — et c'est aussi ce qui **rate la seconde** : `SKILL-48`/`SKILL-49` se
chevauchent tout en écrivant dans l'ordre du `spawnIndex`, donc sans produire la moindre
inversion. Deux cycles sur quarante et un portent un coût contaminé qu'aucun consommateur
ne peut aujourd'hui identifier.

La détection dérivée n'est donc pas un substitut : elle voit le cas où les écritures se
croisent, pas le cas où elles se suivent. Seule la **source** sait qu'un autre lancement
était ouvert.

### Ce que la maturation a mesuré en plus (2026-08-24)

Une sonde sur les deux transcripts réels, relevant dans l'ordre les `tool_use` `Agent`
`sdd-impl-*` et les `tool_use` `Bash` **invoquant** `write.mjs`, donne :

```
97cfdd24 : s03 SKILL-48 12:42:40 · s04 SKILL-49 12:42:43 · write SKILL-48 13:10:37 · write SKILL-49 13:18:09
d493aa1f : s03 SKILL-41 14:16:13 · s04 BLG-07 14:27:00 · s05 SKILL-42 14:33:50
           · write BLG-07 14:46:38 · write SKILL-41 14:49:22 · write SKILL-42 15:00:36
```

Deux constats qui orientent la décision :

1. **`SKILL-42` est un cinquième cycle contaminé**, jamais relevé : son intervalle
   chevauche ceux de `SKILL-41` et de `BLG-07`, mais ses écritures suivent l'ordre du
   `spawnIndex` — aucune inversion, donc invisible en aval. Le rapport du 2026-08-24 l'a
   compté comme propre.
2. **Tout ce qu'il faut est déjà dans le transcript**, sous forme de `tool_use` de
   l'orchestrateur : les lancements (déjà lus par `extractSpawns`) *et* les écritures de
   cycle (`node …/write.mjs --ticket <ID>`). Rien n'a besoin d'être déclaré.

⚠️ Un piège mesuré au passage, sur la même sonde : une commande `Bash` peut **mentionner**
`write.mjs` sans l'invoquer (ligne 754 de `97cfdd24` : un `grep -n "shaVerified"
tools/review-log/write.mjs`). C'est le défaut n° 1 de SKILL-29 — la sur-détection par
relecture — sous un autre costume, et il est ici **inversant** : compter cette mention
comme une écriture fermerait un intervalle trop tôt, donc **sous-déclarerait** la
concurrence.

### Ce que ça coûte

Le rapport du 2026-08-24 a dû exclure ces quatre cycles à la main pour établir la bande
de coût du dosage `deep` (médiane 335k de relecteur sur 12 cycles propres, contre 12
cycles bruts inexploitables) — et il en a laissé passer un cinquième. Chaque analyse
future refera ce travail, à la main, en le redécouvrant — ou l'oubliera.

## Décision

Un champ `concurrentCycles` sur l'enregistrement, **compté dans le transcript** par
l'écrivain, et un incrément de `schema` à **2**.

### D1 — Ce qu'on enregistre : la liste, pas un compteur

> ⚠️ **Supersédé par SKILL-114** : deux clauses de la fin de cette section
> cessent d'être vraies. « `spawnIndex` est toujours connu (il est compté) » —
> un voisin repris **à la gate seule** n'a qu'un lancement de **correction**
> dans le transcript, et `extractSpawns` ne numérote pas les correcteurs depuis
> SKILL-112 : son entrée porte `spawnIndex: null`, constat délibéré et non
> mesure ratée. « Liste triée par `spawnIndex` croissant » — SKILL-114 range les
> rangs connus d'abord et croissants, puis les `null` en fin dans l'ordre de
> position. Le texte ci-dessous décrit l'arbitrage pris à la date de SKILL-61 ;
> il ne prescrit plus. ⛔ Le reste de la section, lui, est **renforcé** par
> SKILL-114 : `[]` reste interdit quand la mesure n'a pas eu lieu.

```json
"concurrentCycles": [ { "ticket": "SKILL-49", "spawnIndex": 4 } ]
```

Un booléen, ou un nombre, dit qu'un delta est faux sans dire **avec quoi**. La liste
permet de **rattacher** les cycles entre eux à l'analyse — de voir que le coût manquant
de `SKILL-49` est dans le delta de `SKILL-48` — et le nombre s'en déduit par la longueur.

Trois valeurs distinctes, et la distinction est structurelle (même règle que
`reviewed`/`r`/`u` en dosage `none`) :

| Valeur | Ce que ça dit |
|---|---|
| `[]` | mesuré : aucun autre cycle n'était ouvert |
| `[ {…} ]` | mesuré : ces cycles-là chevauchaient celui-ci |
| `null` + entrée dans `unmeasured` | on n'a pas pu regarder (transcript illisible, ou lancement introuvable) |

⛔ Jamais `[]` par défaut quand la mesure a échoué : ce serait exactement le « compteur
absent lu comme compteur nul » que SKILL-29 interdit.

Chaque entrée porte `ticket` **et** `spawnIndex`. `spawnIndex` est toujours connu (il est
compté), `ticket` peut être `null` si `extractTicketId` ne le retrouve pas dans le prompt
de lancement — dans ce cas l'entrée existe quand même, avec son rang. Liste triée par
`spawnIndex` croissant.

### D2 — Compté, jamais déclaré

Même tranchage que `spawnIndex`, et pour la même raison (C4) : un orchestrateur qui se
déclarerait lui-même en concurrence serait précisément l'attestation que tout ce
dispositif de mesure évite. **Aucun nouvel argument de ligne de commande**, donc aucune
modification de l'Étape 6.8 de `/sdd-run-ticket` ni de sa liste fermée de substitutions.

La source est le transcript de la session, lu à l'instant de l'écriture, et **uniquement
des blocs `tool_use`** — jamais de la prose.

**Deux séries d'événements, une seule passe :**

- **Lancements** — `tool_use` `Agent` dont le `subagent_type` est préfixé `sdd-impl-`.
  C'est la définition d'`extractSpawns`, et elle n'est **pas** redéfinie : la passe
  locale ne relève que la **position** de chaque lancement dans le transcript, et
  l'identité (ticket, rang) vient d'`extractSpawns`. Un test pose l'invariant « autant de
  positions relevées que d'entrées rendues par `extractSpawns` » : si les deux critères
  divergent un jour, il rougit.
- **Écritures de cycle** — `tool_use` `Bash` ou `PowerShell` dont la `command`
  **invoque** l'écrivain : `node`, un chemin se terminant par `write.mjs`, et un
  `--ticket <ID>`. Les trois sont exigés ensemble, précisément pour écarter la mention
  mesurée plus haut. Une commande qui **citerait** une invocation complète serait comptée
  à tort (0 cas sur le corpus au 2026-08-24) ; le risque résiduel est assumé et nommé
  ici, pas tu.

**Règle de chevauchement.** Chaque lancement `j` ouvre un intervalle
`[ lancement(j) → écriture(j) ]`, où `écriture(j)` est la **première** invocation de
l'écrivain portant le ticket de `j` **après** son lancement ; s'il n'y en a pas,
l'intervalle est encore **ouvert** (borne = l'instant de l'écriture courante).

Le cycle qu'on enregistre est le **dernier** lancement dont le ticket correspond (même
règle que `spawnIndex` : une relance remplace le cycle précédent). Il ouvre un intervalle
**comme les autres, avec exactement la même règle de fermeture** — aucun traitement de
faveur : si le transcript porte déjà une écriture pour ce ticket après ce lancement, c'est
elle qui borne l'intervalle ; sinon il reste ouvert. En production la borne vaut donc bien
« l'instant courant » (cette écriture est l'invocation en cours) ; hors production — rejeu
sur un transcript complet, seconde exécution de l'Étape 6.8 — elle est finie et réelle, et
la traiter comme infinie sur-déclarerait tout ce qui vient après (gate de revue,
finding n° 5 ; cf. § Vérification, point 3, pour la précondition de troncature).

Est concurrent tout autre lancement dont l'intervalle **chevauche** le mien :

```
concurrent(j)  ⟺  j ≠ moi
                  ET  lancement(moi) < écriture(j)
                  ET  lancement(j)   < écriture(moi)      (intervalle ouvert ⇒ écriture = +∞)
```

`j ≠ moi` compare le **lancement lui-même**, jamais son ticket : une relance antérieure
abandonnée du même ticket reste un candidat à part entière — le biais ci-dessous appliqué
à mon propre ticket, pas seulement à ceux des autres (gate de revue, finding n° 1).

Cette forme est **symétrique** : elle marque aussi bien celui qui a été lancé pendant mon
cycle que celui qui a été *enregistré* après mon lancement. C'est ce qui la distingue de
la détection par inversion, et c'est ce qu'exigent les cas mesurés — vérifié sur les deux
sessions réelles : `SKILL-48`↔`SKILL-49` se déclarent mutuellement, `SKILL-41`, `BLG-07`
et `SKILL-42` se déclarent tous les trois, et `SKILL-36` comme `SKILL-43`, encadrant la
vague sans la chevaucher, restent propres.

**Biais assumé, dans le sens sûr.** Un lancement abandonné — un cycle interrompu qui
n'atteint jamais l'Étape 6.8 (hors-scope de SKILL-29) — reste ouvert pour toujours et sera
déclaré concurrent de tous les cycles suivants de la session. C'est une **sur**-déclaration :
l'analyse écarte un cycle qu'elle aurait pu garder, au lieu de garder un cycle faux. Le
défaut que ce ticket corrige étant la sous-déclaration silencieuse, on choisit ce sens-là,
et un test l'épingle pour que ce soit une décision et pas une dérive.

### D3 — `schema: 2`

Ajouter un champ change le format de `record` : c'est l'incrément que prescrit
`specs/skill-55.md` § Évolution. Que le consommateur stocke `record` en `jsonb` verbatim
et ne gate que sur `schema` **n'est pas une raison de ne pas incrémenter** — c'est
exactement la raison pour laquelle la règle existe : sans incrément, le champ arriverait
sans bruit et personne ne saurait quels cycles le portent.

Conséquence assumée, visible et bornée : `sdd-push` groupe par version et émet un lot par
version ; `personal-hub` refusera le lot `schema: 2` (une ligne sur stderr, jamais
bloquante) tant qu'un ticket `SDD-NN` ne l'accepte pas. Les cycles en `schema: 1`
continuent d'entrer, et **rien n'est perdu** : l'outil ré-émet tout le corpus à chaque
déclenchement, donc le premier appel après l'acceptation rattrape tout.

### D4 — Les 41 enregistrements déjà écrits : rien

Ils restent en `schema: 1`, sans le champ, et **ne sont pas réécrits** (⛔ `writeRecord`,
flag `wx`). Aucune entrée `unmeasured` rétroactive : c'est le **numéro de version** qui
distingue « ce champ n'existe pas dans ce format » de « ce champ n'a pas pu être mesuré ».
La règle « un `null` sans entrée dans `unmeasured` est un bug » reste vraie et intacte —
elle porte sur les champs du format, et `concurrentCycles` n'est pas un champ de
`schema: 1`.

## Portée

- **`tools/review-log/write.mjs`**
  - `SCHEMA_VERSION` → `2`.
  - `extractRecordWrites(messages)` — **nouvel export** : les invocations de l'écrivain
    relevées dans le transcript, en ordre, `{ ticketId, at }`.
  - `collectConcurrency(messages, ticket)` — **nouvel export** : la liste des cycles
    concurrents, ou `null` + motif.
  - `collectTranscriptMetrics` — rend `concurrentCycles` et pousse l'entrée `unmeasured`
    quand il vaut `null`.
  - `buildRecord` — porte le champ dans l'enregistrement.
- **`__tests__/review-log-write-coherence.test.js`** — un groupe par nouvelle fonction exportée,
  plus les cas de `buildRecord` et `collectTranscriptMetrics` touchés par le champ et par
  la version.
- **`__tests__/fixtures/review-log/`** — fixtures synthétiques ajoutées si besoin (les
  existantes ne sont pas modifiées).
- **`specs/skill-29.md`** — la description normative du schéma : `"schema": 2`, le champ
  `concurrentCycles` documenté avec sa table à trois valeurs, et le titre de section qui
  liste ses amendements (« amendée par SKILL-46, SKILL-56 **et SKILL-61** »).

Rien d'autre. En particulier : **aucune modification de `commands/sdd-run-ticket.md`**
(D2 : rien de déclaré, donc rien à câbler), **aucune de `tools/review-log/baseline.mjs`**
(importé, jamais modifié — SKILL-29), **aucune de `tools/sdd-push/push.mjs`** (déjà
agnostique de la version).

## Hors-scope

- **`personal-hub`.** Sa détection par inversion reste valable et n'a pas à être retirée :
  elle couvrira toujours le cas où les écritures se croisent, y compris sur les 41
  enregistrements antérieurs qui n'auront jamais le champ. Un ticket `SDD-NN` pourra
  **ensuite** accepter `schema: 2` et exploiter le champ — pas dans celui-ci.
- **Toute correction rétroactive** des enregistrements déjà écrits. ⛔ Un enregistrement
  ne se réécrit pas (`writeRecord`, flag `wx`).
- **Toute modification de `~/sdd-metrics`** au-delà de ce que l'écrivain y écrit
  normalement.
- Le rapport d'analyse et ses agrégats : ils vivent dans `personal-hub` (`SDD-04`).
- **Détecter la fin réelle d'un sous-agent** (notifications de tâche, reprises par
  `SendMessage`) pour fermer l'intervalle d'un lancement abandonné. D2 tranche par un
  biais assumé ; affiner demanderait une seconde source de vérité et n'a pas de cas.

## Tests

Sur **fixtures synthétiques** — jamais sur des transcripts réels (hors dépôt, non
reproductibles). Chaque assertion porte en commentaire la **mutation** qui doit la faire
rougir ; le rapport final liste les mutations réellement appliquées et leur résultat.

### `extractRecordWrites(messages)`

- Une commande `node "/c/…/tools/review-log/write.mjs" --ticket "SKILL-48" --date …` →
  une entrée, `ticketId` = `SKILL-48`, position croissante.
- **Le cas mesuré ligne 754** : `grep -n "shaVerified" tools/review-log/write.mjs` →
  **aucune** entrée. Une mention n'est pas une invocation.
- `node …/write.mjs` **sans** `--ticket` → aucune entrée, et aucune exception.
- Une commande qui contient `--ticket SKILL-48` sans invoquer l'écrivain → aucune entrée.
- Un `tool_use` `PowerShell` invoquant l'écrivain → compté comme un `Bash`.
- Deux invocations pour le **même** ticket (relance) → deux entrées, dans l'ordre.
- Un `tool_use` d'un autre outil (`Read`, `Grep`) dont l'entrée contient le texte d'une
  invocation → aucune entrée (le critère est l'outil **et** la forme, pas le texte).

### `collectConcurrency(messages, ticket)`

> ⚠️ **Supersédé par SKILL-114** (sur le seul dernier point, « Ordre ») : la
> liste n'est plus « triée par `spawnIndex` croissant » tout court — SKILL-114
> range les rangs connus d'abord et croissants, puis les entrées
> `spawnIndex: null` en fin, dans l'ordre de position. C'est la même clause que
> le bandeau du § Décision, D1, supersède ; elle est répétée ici et ce bandeau-ci
> la couvre à son tour. Le reste des cas ci-dessous est intact.

- **Session séquentielle** (lancement A, écriture A, lancement B) → pour `B`, `[]`.
- **Le cas sans inversion** (lancement 48, lancement 49, écriture 48, écriture 49) →
  pour `SKILL-48` : `[{ticket:'SKILL-49', spawnIndex:4}]` ; pour `SKILL-49` :
  `[{ticket:'SKILL-48', spawnIndex:3}]`. **Les deux**, sinon on reproduit le défaut de la
  détection en aval.
- **La vague de trois** (41, BLG-07, 42 lancés avant toute écriture) → chacun déclare les
  deux autres ; le cycle lancé **après** la dernière écriture de la vague déclare `[]`.
- **Lancement abandonné** (lancé, jamais écrit) → déclaré concurrent de tous les cycles
  postérieurs (biais D2, épinglé).
- **Ticket relancé deux fois** → la fenêtre part du **dernier** lancement ; un cycle fermé
  entre les deux lancements n'est pas déclaré.
- **Lancement sans ticket identifiable** → entrée avec `ticket: null` et son `spawnIndex`,
  jamais une entrée absente.
- **Mon propre lancement introuvable** dans le transcript → `null` + motif, jamais `[]`.
- **Transcript vide ou illisible** → `null` + motif.
- **Invariant anti-dérive** : sur chaque fixture, le nombre de positions de lancement
  relevées par la passe locale égale `extractSpawns(messages).length`.
- Ordre : la liste rendue est triée par `spawnIndex` croissant, quelle que soit l'ordre
  des écritures.

### `collectTranscriptMetrics` et `buildRecord`

- Transcript nominal → `concurrentCycles` présent dans l'enregistrement, `[]` quand rien
  ne chevauche.
- `concurrentCycles` à `null` → une entrée `{ field: 'concurrentCycles', reason: … }` dans
  `unmeasured` (aucun `null` sans entrée).
- `schema` vaut **2** dans l'enregistrement produit.
- Les cas existants de `buildRecord` restent verts sans autre changement que la version et
  le champ.

### Non-régression de la ligne de commande

- `parseArgs` **refuse** un flag qui prétendrait déclarer la concurrence (cas « flag
  inconnu → échec » déjà en place) : rien ne se déclare, D2.

## Vérification

1. `npm install` puis `npm test` dans le worktree — ⚠️ les worktrees de `claude-config`
   vivent **hors** de son arborescence et `node_modules/` y est gitignoré : l'installation
   est un préalable explicite, pas un no-op.
2. La suite complète est verte, y compris `commands-shape-coherence.test.js` (le fichier
   de commande n'est pas touché, il ne doit pas bouger).
3. **Contrôle manuel, non automatisé et non bloquant** : rejouer `collectConcurrency` sur
   les deux transcripts réels `97cfdd24` et `d493aa1f` et retrouver exactement les
   résultats de la § Problème — `SKILL-48`↔`SKILL-49`, la vague `SKILL-41`/`BLG-07`/
   `SKILL-42`, et `SKILL-36`/`SKILL-43` propres. Ce contrôle ne devient **jamais** un test :
   ces transcripts sont hors dépôt et effaçables.
   ⚠️ **Chaque appel doit être fait sur le transcript TRONQUÉ à l'écriture du ticket
   rejoué** — `messages.slice(0, <position juste après l'écriture de CE ticket>)`, jamais
   le fichier complet appelé tel quel pour chaque ticket. C'est la précondition de
   `collectConcurrency` (documentée sur la fonction) : en production, `main()` la respecte
   par construction (lecture live, jamais d'événement futur) ; un rejeu sur le fichier
   complet la viole et produit des faux positifs pour tout lancement antérieur dont
   l'écriture n'a pas encore eu lieu au moment tronqué visé — gate de reprise, finding
   nº 5.
4. L'enregistrement écrit par l'Étape 6.8 de ce cycle-ci porte `schema: 2` et un
   `concurrentCycles` cohérent avec ce que la session a réellement lancé.
