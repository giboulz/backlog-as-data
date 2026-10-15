---
id: SKILL-69
title: Renommer subagentTokens : il annonce une mesure qu'il ne fait pas (cache_read exclu)
type: ticket
status: shipped
priority: should
kind: bug
blockedBy: SDD-11
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-27
---

# SKILL-69

## Symptôme

L'écrivain de mesures (`tools/review-log/write.mjs`, SKILL-29, câblé à l'Étape 6.8 de
`/sdd-run-ticket`) publie un champ `tokens.subagentTokens` et sa ventilation
`tokens.subagentTokensByRole`. Ces compteurs sont lus comme **la part que coûtent
l'implémenteur et la gate de revue**. Ils ne la donnent pas.

Dépouillement du corpus `~/.claude/projects` au 2026-08-25 (132 sessions, 09/07 → 25/08,
12 152 tours d'assistant dédupliqués par `message.id`, 483 rapports de sous-agents
dédupliqués sur le triplet `subagent_tokens`/`tool_uses`/`duration_ms`) :

| | valeur |
|---|---|
| tokens rapportés par les sous-agents | 73,3 M |
| appels d'outils de ces sous-agents | 20 308 |
| **par tour de sous-agent** | **~4 k** |
| par tour d'orchestrateur (contexte relu inclus) | **262 k** |

Un relecteur qui fait 42 appels d'outils ne peut pas avoir relu son contexte pour 4 k
tokens par tour. Le compteur ne porte que l'`input`/`output` du sous-agent : ses
`cache_read_input_tokens` en sont absents.

Conséquence directe : sur la période 19/08 → 25/08, les sous-agents pèsent **2,6 % du
volume mesuré**, ce qui donne à lire que la gate de revue ne coûte rien. Ordre de grandeur
du terme manquant : 483 sous-agents × ~42 tours × un contexte plausible de 40–80 k, soit
**0,8 à 1,6 G**, face aux 3,19 G de l'orchestrateur. La part réelle est plausiblement de
l'ordre de 20 à 35 %, pas de 2,6 %.

Le compteur n'est donc pas imprécis : il est **faux d'un ordre de grandeur**, et il l'est
dans le sens qui disculpe la gate. Toute décision d'arbitrage sur le dosage (`deep` à 3
relecteurs vs `light` à 1) prise sur ce chiffre est prise à l'aveugle.

## Cause racine

Les tours de sous-agents ne sont **écrits nulle part** dans le transcript de session :
aucun enregistrement `isSidechain` dans les 142 fichiers du corpus. La seule trace d'un
sous-agent dans le transcript du parent est son compte-rendu de fin, sous la forme

```
<usage><subagent_tokens>111295</subagent_tokens><tool_uses>56</tool_uses><duration_ms>400106</duration_ms></usage>
```

`write.mjs` (comme `baseline.mjs`) lit ce bloc et n'a rien d'autre à lire. Le harnais
n'expose pas le `usage` détaillé du sous-agent, et le champ agrégé qu'il expose exclut le
contexte relu.

Trois hypothèses. **Les deux premières ont été fermées le 2026-08-25**, le jour de
l'ouverture du ticket :

1. ~~le harnais expose ailleurs le `usage` complet du sous-agent (autre champ, autre
   enregistrement, fichier de transcript distinct sous un autre chemin) et le lecteur
   regarde au mauvais endroit~~ — **écartée**. Recherche menée :

   | Où | Résultat |
   |---|---|
   | `~/.claude/projects/` — enregistrements `isSidechain` | 0 sur 142 fichiers |
   | `~/.claude/projects/` — un dossier de projet par worktree d'agent (`agent-a5e4…`) | 0 |
   | `~/.claude/tasks/`, `sessions/`, `debug/` | rien de la sorte (4 fichiers, 47 Ko) |
   | tout `~/.claude` hors `projects/` — occurrences de `cache_read_input_tokens` | 14 fichiers, **tous du code, des specs ou des fixtures** — aucune donnée |

   La consommation réelle des sous-agents n'est persistée nulle part sur la machine. Le
   bloc de compte-rendu est la seule trace, et il ne porte pas le contexte relu.

2. ~~le harnais ne l'expose pas ; la consommation ne peut donc être qu'**estimée** à
   partir de `tool_uses` × taille de contexte~~ — **écartée à son tour, le même jour.**
   Elle confondait « la donnée n'est pas sur le disque » avec « la donnée n'est pas
   productible ». Elle ne l'est pas *par défaut* ; ce n'est pas la même chose.

3. **retenue** — le harnais **peut être configuré pour émettre la mesure**, elle n'est
   simplement pas activée. Claude Code exporte des métriques OpenTelemetry
   (`CLAUDE_CODE_ENABLE_TELEMETRY=1`), dont `claude_code.token.usage` :

   | Attribut | Valeurs | Ce qu'il apporte |
   |---|---|---|
   | `type` | `input` · `output` · **`cacheRead`** · `cacheCreation` | le terme exactement absent du compteur actuel |
   | `query_source` | `main` · **`subagent`** · `auxiliary` | sépare l'orchestrateur des sous-agents à la source |
   | `agent.name` | le `subagent_type` | distingue `sdd-impl-*` de `sdd-reviewer` — **remplacé par `custom` sans `OTEL_LOG_TOOL_DETAILS=1`** |
   | `session.id` | id de session | **se joint aux fiches de cycle**, qui portent déjà `session.id` |

   Il existe en outre `claude_code.cost.usage`, en **USD** — une unité qui rend inutile
   toute pondération arbitraire (`cache_read` à 10 %, `output` à 5×).

Conséquence sur le découpage : puisque la mesure **est** productible, ce ticket n'a pas à
inventer d'estimation ni à se résigner. Il a seulement à **cesser d'annoncer une mesure là
où il n'y a qu'un plancher**. Activer la télémétrie et raccorder son flux est un travail
distinct, de portée et de dosage différents — **SKILL-78**.

⚠️ Limite structurelle, notée ici parce qu'elle vaut pour les deux tickets : la télémétrie
est **go-forward**. Elle ne reconstruira jamais la période 09/07 → 25/08. Le § Contexte
ci-dessous reste ce qu'il est — un dépouillement de transcripts avec son terme sous-agents
manquant, figé dans `~/sdd-metrics/baseline/2026-08-25-transcripts.json`.

## Correction attendue

**Ce ticket ne porte que le volet A.** Le volet B — produire la vraie mesure par la
télémétrie — a été sorti en **SKILL-78**, parce qu'il ne partage ni sa portée, ni son
dosage, ni ses dépendances. Ce ticket-ci est petit, sans infrastructure, et livrable seul.

⚠️ **Ordre de livraison imposé — mode d'échec silencieux.** Renommer le champ implique de
bumper le producteur en `schema: 4`. Or `/api/sdd/ingest` de `personal-hub` déclare
`SUPPORTED_SCHEMAS = [1, 2, 3]` et répond `400 unknown schema` au-delà, tandis que
`tools/sdd-push/push.mjs` est *best-effort par contrat* : `4xx` rapporté sur stderr, jamais
jeté, code de sortie toujours 0. Livrer ce ticket avant que le consommateur n'accepte
`schema: 4` **arrête l'ingestion sans que rien ne le signale**.

Aggravant, vérifié le 2026-08-25 : `~/sdd-metrics/cycles/` est **non suivi par git** (pas
de `.gitignore`, `git status` le rapporte en `??`). La base Supabase est donc la **seule
copie durable** des fiches de cycle — une ingestion muette est une perte de données, pas
une dégradation d'affichage.

➡️ **`SDD-11` de `personal-hub` (accepter `schema: 4`) doit être déployé d'abord.** Même
ordre que SDD-06 ← SKILL-61 et SDD-09 ← SKILL-63 : consommateur, puis producteur.

**Volet A — cesser de mentir, tout de suite.** Invariant non négociable : *un compteur qui
n'est pas mesuré ne porte pas un nom de mesure.* Le dépôt applique déjà cette règle
(`~/sdd-metrics/README.md`, `baseline/NOTES.md` : « un compteur absent et un compteur nul
ne sont pas la même information », `unmeasured[]` avec motif). `subagentTokens` la viole en
silence : présent, non nul, faux d'un ordre de grandeur. Renommer le champ en ce qu'il est
(`subagentReportedTokens` — `input`/`output` du sous-agent, sans son contexte relu) et
poser une entrée `unmeasured[]` nommant le `cache_read` des sous-agents. Ce volet ne dépend
d'aucune infrastructure et vaut même si le volet B n'est jamais fait.

### D1 — Le couple entier est renommé, pas seulement le total

`subagentTokens` → `subagentReportedTokens` **et** `subagentTokensByRole` →
`subagentReportedTokensByRole`, dans le bloc `tokens` comme dans `tokensAtSpawn`.

C'est la question nº 1 laissée ouverte par `SDD-11` (§ « Ce qui n'est PAS comme SDD-06 et
SDD-09 »), et elle se tranche par **réconciliation** : `byRole` somme exactement au total,
bucket `unattributed` compris — c'est l'invariant de la fonction. Les deux champs portent
donc la même quantité, avec le même terme manquant. Une ventilation qui garderait le nom de
mesure pendant que son total le perd serait le même mensonge, déplacé d'un cran.

L'**export** `subagentTokensByRole()` de `write.mjs` est renommé avec eux
(`subagentReportedTokensByRole()`). Il n'a que deux appelants, tous deux dans le dépôt
(`tokensAt` et le fichier de tests) : laisser la fonction porter l'ancien nom pendant
qu'elle produit le nouveau champ rouvrirait, par la porte du code, la confusion qu'on ferme
par celle de la donnée.

### D2 — Le terme manquant devient un champ `null`, pas seulement une phrase

Question nº 2 de `SDD-11` (nom du `field`, formulation du `reason`). **Deux champs sont
ajoutés** au bloc `tokens` et au bloc `tokensAtSpawn`, tous deux à `null`, chacun avec son
entrée `unmeasured[]` :

| Champ ajouté (valeur : `null`) | Entrées `unmeasured[].field` |
|---|---|
| `subagentCacheReadTokens` | `tokens.subagentCacheReadTokens` · `tokensAtSpawn.subagentCacheReadTokens` |
| `subagentCacheCreateTokens` | `tokens.subagentCacheCreateTokens` · `tokensAtSpawn.subagentCacheCreateTokens` |

Motif identique pour les quatre entrées, **porté par une constante partagée** — même
discipline que `SPAWN_POSITION_DIVERGENCE_REASON` (SKILL-63 D4) : deux motifs recopiés
divergent.

> le compte-rendu `<usage><subagent_tokens>` ne porte que l'`input`+`output` du sous-agent ;
> son contexte relu n'est exposé par aucune source lisible — mesure produite par la
> télémétrie OTEL (SKILL-78)

**Pourquoi un champ et pas seulement une entrée.** L'enregistrement porte une **bijection**
`null` ⇔ entrée `unmeasured[]`, tenue par un test qui compare les deux ensembles *en
entier* (`assertUnmeasuredInvariant`, `__tests__/review-log-write-coherence.test.js`). Une
entrée sans champ `null` la casse. Ne tenir l'invariant que dans un sens, ou l'assortir
d'une liste d'exceptions, coûterait plus cher que le champ : on affaiblirait l'invariant
structurel le plus fort du schéma précisément pour loger le cas qu'il est fait pour dire.

**Pourquoi deux champs et pas un.** Le bloc `tokens` compte déjà `cacheRead` **et**
`cacheCreate` pour l'orchestrateur. Ne déclarer que le premier pour les sous-agents
laisserait la seconde absence muette — la moitié exacte du défaut qu'on corrige. Le terme
dominant est bien `cacheRead` (≈ 193× l'output, `baseline/NOTES.md`), mais « dominant »
n'est pas « seul ».

**Ce que ces champs ne prétendent pas.** Ils nomment un trou ; ils ne réservent pas une
forme à SKILL-78. Leur valeur est `null` et leur motif dit d'où viendrait la mesure. Si
SKILL-78 atterrit sur un autre puits que la fiche de cycle, ils restent `null` avec un motif
toujours vrai. C'est la symétrie de ce que `SDD-11` D2 refuse côté consommateur — ne rien
**déclarer** d'une forme non observée — appliquée ici : on déclare une **absence**, et
celle-là, elle, est observée.

### D3 — `schema: 4`, et la porte est ouverte

`SCHEMA_VERSION` → `4`. Un renommage change le format autant qu'un ajout : même incrément
que prescrit `specs/skill-55.md` § Évolution, même geste que SKILL-61 (`schema: 2`) et
SKILL-63 (`schema: 3`).

✅ **Vérifié le 2026-08-27** : `SDD-11` est `shipped` et poussé sur `origin/main` de
`personal-hub` — `SUPPORTED_SCHEMAS = [1, 2, 3, 4]` dans `app/api/sdd/ingest/route.ts`.
L'ordre imposé au § ci-dessus est **tenu**, et la fenêtre de refus n'existe pas pour ce
ticket. Conséquence sur la vérification : le `sdd-push` qui suivra doit **ingérer**. Un
`400 : unknown schema` serait cette fois une panne à signaler — l'exact inverse du contrôle
attendu de SKILL-61 et SKILL-63.

### D4 — Les enregistrements déjà écrits : rien

Ils restent en `schema: 1|2|3`, avec `subagentTokens` sous son ancien nom, et ne sont
**jamais** réécrits (`writeRecord`, flag `wx`). C'est le **numéro de version** qui dit lequel
des deux noms lire — pas une reprise, pas une entrée `unmeasured` rétroactive. Même
raisonnement que SKILL-61 D4 et SKILL-63 D6.

Conséquence côté `personal-hub`, nommée par `SDD-11` D4 et **assumée ici** : sur les cycles
`schema: 4`, `subagentTokensReading()` de `kpi-session.ts` rendra `null` et le bloc D les
affichera comme non mesurés. C'est le comportement correct — un compteur absent n'est pas un
compteur nul — et c'est le ticket `SDD-NN` suivant (lire les deux noms) qui le traite. Il
peut être ouvert dès maintenant : D1 et D2 arrêtent les noms qu'il attendait.

### D5 — `baseline.mjs` : même compteur, même renommage, et une affirmation à corriger

`summarize()` publie `tokens.subagentTokens` avec le **même** défaut sémantique, et
`write.mjs` l'importe. Il est renommé `subagentReportedTokens` : l'invariant ne connaît pas
d'exception d'outil.

Deux bornes, parce qu'elles ne se devinent pas :

- ⛔ **Les deux dépouillements figés ne sont pas réécrits** — `~/sdd-metrics/baseline/`,
  hors dépôt et hors portée. Ils gardent la clé `subagentTokens`, et leur `NOTES.md`
  continue de la nommer : c'est exact, c'est ce qu'ils contiennent. Le commentaire d'en-tête
  de `baseline.mjs` doit dire que le renommage leur est **postérieur**.
- ⛔ **Le défaut nº 3 n'est pas corrigé ici.** Le compteur du baseline est *aussi* gonflé
  par la double comptabilisation (2,13×) — `specs/skill-29.md` § Hors-scope le laisse
  ouvert, et ce ticket ne le rouvre pas. Le renommage porte sur ce que le compteur
  **exclut**, jamais sur ce qu'il **double**.

Enfin, l'affirmation d'en-tête « toutes les hypothèses de schéma ci-dessous ont été
vérifiées contre des transcripts RÉELS » reste vraie de la **forme** du bloc `<usage>` et
fausse de sa **sémantique** : elle doit le dire.

## Hors-scope

- **Produire la vraie mesure** — c'est **SKILL-78** (activer la télémétrie OTEL, choisir le
  puits, raccorder par `session.id`). Les deux tickets sont indépendants dans les deux
  sens : celui-ci est livrable sans SKILL-78, et SKILL-78 n'attend pas celui-ci.
- **Corriger l'affichage de `/sdd`** (`personal-hub`) — la ventilation orchestrateur /
  implémentation / revue de SDD-07 est fausse d'un ordre de grandeur, et le renommage ne la
  corrige pas : il la rend lisible comme telle. La redresser suppose la mesure de SKILL-78.

## Portée

- **`tools/review-log/write.mjs`**
  - `SCHEMA_VERSION` → `4` (D3).
  - `subagentTokensByRole()` → `subagentReportedTokensByRole()` — export renommé, **corps
    inchangé** (D1). Son commentaire de tête garde tout ce qu'il documente (défauts nº 1 et
    nº 3, marqueur d'accounting exigé, garde de contexte d'outil, `rolesUniverse`) et gagne
    ce qu'il ne dit pas encore : ce que la quantité **exclut**.
  - `tokensAt()` — les deux clés renommées, les deux champs `null` de D2 ajoutés, et le
    commentaire « volontairement PAS `summary.tokens.subagentTokens` » réaligné sur le
    nouveau nom du champ de `summarize`.
  - `collectTranscriptMetrics()` — pousse les entrées `unmeasured` de D2, **et seulement
    quand le bloc correspondant est mesuré**. Un `tokens: null` porte déjà son entrée
    `tokens` ; y ajouter `tokens.subagentCacheReadTokens` déclarerait deux fois la même
    absence, et casserait la bijection (`nullPaths` s'arrête au premier `null` rencontré et
    ne descend pas dessous).
  - la constante de motif partagée par les quatre entrées (D2).
- **`tools/review-log/baseline.mjs`** — `summarize()` : la clé renommée (D5) ; le
  commentaire d'en-tête (ligne `summarize(sessions)` de la liste des exports, et
  l'affirmation sur les hypothèses vérifiées contre des transcripts réels).
- **`__tests__/review-log-write-coherence.test.js`** — 51 occurrences de l'ancien nom ;
  l'enregistrement comparé *en entier* (`schema: 4`, les quatre nouveaux `null`, les quatre
  entrées `unmeasured`) ; `assertUnmeasuredInvariant` tenu **sans exception ajoutée**.
- **`__tests__/review-log-baseline-coherence.test.js`** — 4 occurrences.
- **`specs/skill-29.md`** — la description **normative** :
  - § « Schéma du fichier » : le JSON d'exemple en `schema: 4`, les noms de D1, les champs
    de D2 avec ce qu'ils disent, et le titre de section qui liste ses amendements
    (« … SKILL-61, SKILL-63 **et SKILL-69** ») ;
  - § « D'où vient le compteur de tokens » : la puce « Ce que `write.mjs` ajoute ».
- **`__tests__/fixtures/review-log/`** — fixtures synthétiques ajoutées si besoin ; les
  existantes ne sont pas modifiées.

Rien d'autre. En particulier :

- ⛔ **`~/sdd-metrics`** — ni les fiches déjà écrites, ni les deux dépouillements de
  `baseline/`, ni leur `NOTES.md`, ni `README.md` (qui ne recopie plus le schéma depuis
  SKILL-56 D3 : il pointe vers `specs/skill-29.md`). Le changement de format s'y lit par le
  champ `schema`, jamais par une reprise.
- ⛔ **`commands/sdd-run-ticket.md`** — l'Étape 6.8 appelle le script, elle ne nomme aucun
  champ.
- ⛔ **`tools/sdd-push/push.mjs`** — déjà agnostique de la version.
- ⛔ **`specs/skill-25.md`, `specs/skill-61.md`, `specs/skill-63.md`,
  `specs/epics/prompt-hors-skill.md`, `specs/backlog.md`** — ils citent l'ancien nom dans le
  **récit** de leur propre livraison. Ce sont des archives, pas la description qui fait foi ;
  les réécrire falsifierait ce qui a été décidé à leur date.
- ⛔ **`plugins/marketplaces/…/session-report/analyze-sessions.mjs`** — code tiers
  vendorisé, sans rapport avec cet écrivain.

## Tests

Sur **fixtures synthétiques** — jamais sur des transcripts réels (hors dépôt, non
reproductibles). Chaque assertion porte en commentaire la **mutation** qui doit la faire
rougir ; le rapport final liste les mutations réellement appliquées et leur résultat.

⚠️ Cadre général : **ce ticket ne change aucun nombre.** Toute valeur qui bouge sur une
fixture existante est un bug du renommage, pas un effet attendu.

### `subagentReportedTokensByRole(messages, rolesUniverse)`

- **Non-régression pure** : le groupe existant passe **inchangé** sous le nouveau nom —
  mêmes fixtures, mêmes attendus, y compris la déduplication par `task-id`, le marqueur
  d'accounting exigé, la garde de contexte d'outil, le bucket `unattributed`, la
  réconciliation `Σ byRole === total`, et le seed des rôles par `rolesUniverse`.
- L'ancien nom n'est **plus exporté** — ⚠️ mutation : laisser un alias rétro-compatible doit
  rougir. Deux noms pour une quantité est exactement ce qu'on ferme.

### `tokensAt(messages, endIndex, scope)`

- Le bloc rendu porte `subagentReportedTokens` et `subagentReportedTokensByRole`, et **ne
  porte plus** les anciens noms — comparaison des **clés en entier**, pas simple présence.
- `subagentCacheReadTokens` et `subagentCacheCreateTokens` valent **`null`** — ⚠️ mutation :
  `0` doit rougir. C'est l'assertion qui porte tout le ticket.
- `subagentReportedTokens` reste la valeur **dédupliquée** de la ventilation, pas la somme
  naïve de `summarize` : le motif posé par SKILL-63 survit au renommage.
- Préfixe sans aucun bloc `usage` → **`null` pour le bloc entier**, jamais un bloc de zéros
  assorti de deux `null` : « absent ≠ nul » se lit d'abord au niveau du bloc.

### `collectTranscriptMetrics`

- **`tokens` mesuré** → deux entrées `unmeasured` (`tokens.subagentCacheReadTokens`,
  `tokens.subagentCacheCreateTokens`), motifs non vides et **identiques** à ceux de
  `tokensAtSpawn` — ⚠️ mutation : deux motifs recopiés qui divergent d'un mot doivent rougir.
- **`tokens: null`** (transcript sans bloc `usage`) → **une seule** entrée, `tokens`, et
  **aucune** entrée `tokens.subagent…` : on ne déclare pas deux fois la même absence.
- **Cas croisé** : `tokens` mesuré et `tokensAtSpawn: null` (aucun lancement pour ce ticket)
  → les deux entrées de `tokens` sont présentes, celles de `tokensAtSpawn` absentes, et
  `tokensAtSpawn` porte son entrée unique. ⚠️ C'est le cas que la bijection attrape.
- Aucun doublon d'entrée pour un même `field`, sur toutes les fixtures du groupe.

### `buildRecord`

- `schema` vaut **4** — ⚠️ mutation : laisser `3` doit rougir.
- L'enregistrement comparé *en entier* porte les six clés de sous-agents attendues (deux
  mesurées, quatre `null`) aux bons endroits, et **aucune** sous l'ancien nom.
- `assertUnmeasuredInvariant` reste vert **sans aucune exception ajoutée à `nullPaths`** —
  ⚠️ garde de conception de D2 : s'il a fallu assouplir l'invariant, la décision était
  mauvaise, et le rapport final doit le dire au lieu de la contourner.
- Les cas existants (dosage `none`, finding à `refVerified` nul, `concurrentCycles`…)
  restent verts sans autre changement que la version et les noms.

### `summarize` (baseline)

- La clé rendue est `subagentReportedTokens`, l'ancienne a disparu ; la **valeur** est
  inchangée sur les fixtures existantes — le défaut nº 3 n'est pas corrigé ici (D5).
- Le bout-en-bout (`runBaseline` / `main`) sort le nouveau nom.

### Non-régression du reste de la suite

- `review-log-wiring-coherence.test.js` reste vert — le fichier de commande n'est pas touché.
- La suite complète, `commands-shape-coherence.test.js` compris.

## Vérification

1. `npm install` puis `npm test` dans le worktree — ⚠️ les worktrees de `claude-config`
   vivent **hors** de son arborescence et `node_modules/` y est gitignoré : l'installation
   est un préalable **explicite**, pas un no-op.
2. La suite complète est verte.
3. `grep -rn "subagentTokens\b" tools/ __tests__/ specs/skill-29.md` ne rend **plus rien**.
   Les occurrences restantes du dépôt sont — et doivent rester — dans les specs d'archive et
   dans le plugin vendorisé (§ Portée).
4. L'enregistrement écrit par l'Étape 6.8 de ce cycle-ci porte `schema: 4`,
   `subagentReportedTokens` non nul, et les quatre `subagentCache…Tokens` à `null` avec
   leurs quatre entrées `unmeasured`.
5. **Contrôle attendu — et cette fois c'est le succès qui est le contrat.** Le `sdd-push`
   qui suivra doit **ingérer** le lot `schema: 4` (`SDD-11` livré et poussé, D3). Un
   `400 : unknown schema` serait une panne à signaler, pas la fenêtre de refus voulue de
   SKILL-61 et SKILL-63.

## Contexte — d'où vient ce ticket

Ouvert le 2026-08-25 après une analyse « où partent mes tokens », déclenchée par trois
plafonds de session consécutifs. Ce que l'analyse a établi, et qui **n'est pas** le motif
de ce ticket mais en fixe l'enjeu :

| Période | Jours actifs | Total | Par jour actif | Tickets | Par ticket |
|---|---|---|---|---|---|
| 09/07 → 31/07 | 17 | 0,94 G | 55 M | 194 | 4,8 M |
| 01/08 → 18/08 | 13 | 1,39 G | 107 M | 73 | 19,1 M |
| 19/08 → 25/08 | 7 | 0,89 G | 127 M | 67 | 13,3 M |

- Le coût **par ticket** a baissé de 30 % sur la dernière période : l'épic
  `prompt-hors-skill` a produit l'effet annoncé.
- Le saut est daté du **01/08** (SKILL-22 effort câblé, SKILL-23 gate épinglée opus/high),
  pas de l'épic récent.
- Ce qui casse le plafond est l'**intensité journalière** (×2,3 depuis juillet), pas le
  coût unitaire. Pic 5 h le plus élevé du corpus : 159,9 M le 15/08, *avant* l'épic.
- Sur les 41 cycles `deep`, la revue coûte 1,78× l'implémentation, et **51 % des findings
  uniques ne sont trouvés que par un seul relecteur** (exclusivités : A 35, B 58, C 63).
  Passer de 3 à 2 relecteurs économiserait ⅓ du budget de revue contre −20 % de findings.
  Cet arbitrage est **suspendu à ce ticket** : il ne peut pas se décider sur un
  dénominateur faux.

Réserve sur la ligne de juillet : avant le 01/08 le préfixe `sdd-impl-` n'existait pas,
donc la détection de lancements y lit 0 et le décompte de tickets vient des messages de
commit. Cette ligne est un repère, pas un témoin.

Ces chiffres sont **périssables** — les transcripts sont locaux, gitignorés et soumis à
nettoyage. Les figer dans un second dépouillement de `~/sdd-metrics/baseline/` (pendant
« après » du `2026-08-17-transcripts.json`) est une décision distincte, non prise ici.

## Escalades (D10)

### E1 (finding 6) — les entrées `unmeasured` de D2 sortent TOUT cycle `schema: 4` de l'analyse de coûts du consommateur
→ Traitée par SDD-12 (2026-09-06).

**Ce que la gate a trouvé.** `unusableReason()` de `personal-hub`
(`lib/sdd/deltas.ts`) écarte un enregistrement dès qu'une entrée `unmeasured` porte un
`field` que `touchesTokens()` reconnaît. Ce prédicat matche sur le **préfixe de bloc** :

```ts
function touchesTokens(field: string | null): boolean {
  if (typeof field !== 'string') return false
  if (field === 'tokens' || field.startsWith('tokens.')) return true
  …
}
```

Les deux entrées que **D2 impose sur tout bloc `tokens` mesuré** —
`tokens.subagentCacheReadTokens` et `tokens.subagentCacheCreateTokens` — tombent
exactement sous ce `startsWith('tokens.')`. Conséquence sur `/sdd` : `computeCycleCosts`
rend `cost: null` / `attribution: 'non-fiable'` pour **chaque** cycle postérieur à ce
ticket, **et pour son prédécesseur dans la même session** (« compteurs du cycle précédent
indisponibles »). Vérifié le 2026-08-27 dans `~/personal-hub/lib/sdd/deltas.ts`.

⚠️ Deux précisions qui **bornent** le constat sans l'annuler :

- Les entrées `tokensAtSpawn.subagentCache…` ne déclenchent **pas** le prédicat (elles ne
  commencent pas par `tokens.`). Les deux entrées du bloc `tokens` suffisent à elles seules.
- **Aucune donnée n'est perdue.** L'ingestion réussit (`SUPPORTED_SCHEMAS = [1, 2, 3, 4]`,
  `SDD-11` livré) et le `record` est stocké **verbatim** : c'est l'affichage qui se vide, et
  il se remplit dès que le consommateur est corrigé. C'est une dégradation réversible, pas
  la perte silencieuse que le § « Ordre de livraison imposé » vise.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Le défaut est **de la maturation**,
pas de l'implémentation. D3 déclare la porte du consommateur ouverte parce que `SDD-11`
accepte `schema: 4` — mais `SUPPORTED_SCHEMAS` n'était **pas le seul verrou** côté
consommateur, et D4 n'assume qu'un rayon plus étroit (« `subagentTokensReading()` rendra
`null` et le bloc D les affichera comme non mesurés »). Le rayon réel est l'analyse de
coûts entière. Corriger suppose soit d'écrire dans `personal-hub` — hors du périmètre de ce
ticket —, soit de rouvrir **D2 lui-même**, dont c'est précisément le choix de nicher les
deux champs sous `tokens`/`tokensAtSpawn` qui déclenche le préfixe. Ni l'un ni l'autre
n'est à la main d'un implémenteur depuis ce worktree.

**Issues possibles — non tranchées.**

1. **Élargir le `SDD-NN` de `personal-hub` déjà annoncé par D4**, pour que `touchesTokens`
   cesse de traiter une absence **structurelle et déclarée** (un compteur que le producteur
   dit ne jamais mesurer) comme un compteur **manqué sur ce cycle-là**. C'est la lecture la
   plus fidèle à l'invariant du dépôt — les deux ne sont pas la même information — mais
   elle rétablit l'ordre consommateur → producteur, donc **re-bloque ce ticket**, comme
   `SDD-11` l'avait bloqué.
2. **Renommer les `field` côté producteur** pour qu'ils ne tombent plus sous le préfixe
   (par exemple sans préfixe de bloc). Ne touche pas `personal-hub`, mais casse la
   convention de chemin de `unmeasured[].field` — et rend indistinguables l'entrée du bloc
   `tokens` et celle de `tokensAtSpawn`, que la bijection de D2 exige distinctes.
3. **Rouvrir D2** : pas de champs `null`, donc pas d'entrée `unmeasured`, et le ticket se
   réduit au seul renommage de D1. L'invariant de bijection n'a plus à céder, mais le terme
   manquant redevient invisible — ce que ce ticket existe pour empêcher.
4. **Livrer tel quel et écrire la dégradation**, en ouvrant le ticket consommateur derrière.
   Se distingue de l'issue 1 par le seul **ordre** : le producteur passe d'abord, `/sdd`
   affiche `non-fiable` sur tous les cycles jusqu'au correctif — visible et réversible, mais
   cela suspend entre-temps l'arbitrage de dosage (`deep` à 3 relecteurs vs 2) que le
   § Contexte déclare justement suspendu à ce ticket.

**Arbitrage (2026-09-06) — l'issue 1 a été jouée, sans que l'escalade soit refermée.**
Le prédicat de préfixe que cette entrée constate n'existe plus. `touchesTokens`
(`lib/sdd/deltas.ts:152`) matche désormais sur une **liste fermée**,
`CONSUMED_TOKEN_FIELD_NAMES` : les quatre compteurs orchestrateur
(`lib/sdd/types.ts:61`) plus les quatre noms de sous-agents
(`lib/sdd/subagent-tokens.ts:26-29`). Ni `subagentCacheReadTokens` ni
`subagentCacheCreateTokens` n'y figurent, et le commentaire du prédicat nomme le cas :
« une absence structurelle et permanente d'un compteur que la page n'utilise pas
(ex. `tokens.subagentCacheReadTokens`) ne disqualifie plus rien ». Porté par
**SDD-12** (`b68b0a4`, `shipped`) — c'est-à-dire le `SDD-NN` que D4 annonçait, élargi
comme l'issue 1 le demandait. Constaté le 2026-09-06 :

```bash
cd "$HOME/personal-hub" && sed -n '140,159p' lib/sdd/deltas.ts && git log --oneline -S"CONSUMED_TOKEN_FIELD_NAMES" -- lib/sdd/deltas.ts
```

Les issues **2, 3 et 4 sont sans objet** : elles répondaient toutes au prédicat de
préfixe. La dégradation décrite au § « Ce que la gate a trouvé » est levée ; aucun
cycle `schema: 4` n'est plus écarté de l'analyse de coûts pour ce motif.

**Diagnostic de méthode** (`rules/maturation.md`, rituel de fermeture d'une E1) :
**contrôle 2** — « Dérouler l'effet de bord du geste prescrit ». D2 prescrivait de
nicher deux champs sous `tokens.` et d'émettre deux entrées `unmeasured` portant
`field: "tokens.subagentCacheReadTokens"` ; la question du contrôle 2 — qu'est-ce qui
référence ce que j'insère ? — désignait directement le prédicat consommateur qui lit
`unmeasured[].field`. ⚠️ Le contrôle **5** a bien été appliqué, et correctement : le
dépôt visé a été ouvert et `SUPPORTED_SCHEMAS` lu. Ce qu'il ne demande pas, c'est ce
qui **réagit** au changement dans ce dépôt — c'est la question du 2, pas la sienne. Le
contrôle existait et n'a pas été appliqué : aucun ticket `SKILL-NN` de méthode n'est
requis pour refermer cette escalade.
