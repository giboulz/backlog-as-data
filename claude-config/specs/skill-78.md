---
id: SKILL-78
title: Brancher la telemetrie OTEL : mesurer pour de vrai les tokens des sous-agents
type: ticket
status: shipped
priority: should
kind: feature
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-08-27
---

# SKILL-78

## Problème

Aucune mesure de la consommation des sous-agents n'existe. **SKILL-69** traite le symptôme
— un compteur qui annonce une mesure qu'il ne fait pas — en le renommant. Il ne produit
pas la mesure manquante. Ce ticket la produit.

Rappel du trou (établi le 2026-08-25, corpus de 132 sessions, 09/07 → 25/08) : les tours de
sous-agents ne sont écrits nulle part dans les transcripts (aucun `isSidechain` sur 142
fichiers). Leur seule trace est le bloc de compte-rendu `<subagent_tokens>`, qui **exclut
leur `cache_read`** : ~4 k tokens par tour de sous-agent rapportés, contre 262 k par tour
d'orchestrateur. Les sous-agents apparaissent à 2,6 % du volume ; l'ordre de grandeur réel
est plausiblement de 20 à 35 %.

Ce que ça empêche de décider, concrètement : sur les 41 cycles `deep` mesurés, la revue
coûte 1,78× l'implémentation, et 51 % des findings uniques ne sont trouvés que par **un
seul** relecteur (exclusivités A 35, B 58, C 63). Passer de 3 à 2 relecteurs économiserait
⅓ du budget de revue contre −20 % de findings — mais ce ⅓ est calculé sur un dénominateur
faux. **L'arbitrage du dosage est suspendu à ce ticket.**

## Décision

> ⚠️ **Supersédé par SKILL-156** — la prémisse fondatrice (le transcript ne porte pas le `cacheRead` des sous-agents) est périmée : les transcripts le portent, et remontent deux mois plus loin que la télémétrie captée ; l'appareillage OTEL démonté, données gardées.

Ce qui est acquis : Claude Code sait émettre la mesure, elle est simplement éteinte par
défaut (`CLAUDE_CODE_ENABLE_TELEMETRY=1`). Vérifié le 2026-08-25 — aucune variable `OTEL`
ni `TELEMETRY` dans `settings.json`. La métrique `claude_code.token.usage` porte :

| Attribut | Valeurs | Ce qu'il apporte |
|---|---|---|
| `type` | `input` · `output` · **`cacheRead`** · `cacheCreation` | le terme exactement absent aujourd'hui |
| `query_source` | `main` · **`subagent`** · `auxiliary` | sépare l'orchestrateur des sous-agents à la source |
| `agent.name` | le `subagent_type` | distingue `sdd-impl-*` de `sdd-reviewer` — ⚠️ **remplacé par `custom` sans `OTEL_LOG_TOOL_DETAILS=1`** |
| `session.id` | id de session | **se joint aux fiches de cycle**, qui portent déjà `session.id` |

Il existe en outre `claude_code.cost.usage`, en **USD** — une unité qui rend inutile toute
pondération arbitraire (`cache_read` à 10 %, `output` à 5×).

### Source des faits de cette section

Tout ce qui suit est lu dans la documentation officielle (`code.claude.com/docs/en/monitoring-usage`,
consultée le 2026-08-27), jamais de mémoire. ⛔ L'implémenteur la rouvre avant de coder :
les noms de variables et d'attributs y bougent, et une variable inventée s'installe en
silence — Claude Code ignore ce qu'il ne connaît pas, et l'absence de métrique est
indiscernable d'une métrique à zéro. C'est le défaut même de ce dossier.

### D1 — Le puits : un collecteur OTLP **local**, écrit ici

> ⚠️ **Supersédé par SKILL-121** : le seul dernier paragraphe (« Le collecteur ne démarre jamais tout seul »), et lui seul — le démarrage par **tâche planifiée Windows au logon** est désormais la voie nominale ; le démarrage **par session Claude** (hook, spawn depuis un skill) reste proscrit, et le choix du puits local ci-dessous est inchangé.

`OTEL_METRICS_EXPORTER=otlp` en `http/json` vers `http://127.0.0.1:<port>/v1/metrics`,
servi par un collecteur minimal du dépôt qui écrit sous `~/sdd-metrics/telemetry/`.

Les trois options de la liste d'origine sont **arbitrées**, deux par élimination sourcée :

- ⛔ **`prometheus` — éliminé, et c'est décisif.** La doc le dit : « the session binds port
  9464 only at the runner's default capacity of one ». Le port **n'est pas configurable par
  variable d'environnement**. Or la doctrine de frontière de session fait tourner **10 à 15
  sessions en parallèle** : une seule lierait 9464, les autres non. On mesurerait *une*
  session en croyant les mesurer toutes — une mesure partielle qui se présente comme
  complète, exactement le défaut que ce ticket existe pour fermer.
- ⛔ **`otlp` vers `personal-hub` — écarté, pas pour toujours.** Deux motifs. Le premier est
  de la **confidentialité** : les métriques portent par défaut `user.email` (« Always when
  available »), `user.account_uuid`, `user.account_id`, `organization.id` et
  `terminal.type`. Les envoyer hors machine est une décision distincte, que ce ticket n'a
  pas mandat de prendre. Le second est du **coût** : il faudrait implémenter un récepteur
  OTLP dans Next.js — une surface neuve, pour une donnée qui doit de toute façon être
  jointe **localement** aux fiches de cycle de `~/sdd-metrics`.
- ⚠️ **`console` — voie de secours, écartée sur un risque nommé, pas sur une affirmation.**
  La doc est **muette** sur la destination de cet exporteur (stdout ? stderr ? autre ?) et
  ne met en garde contre aucun usage interactif ; elle l'emploie même dans son exemple de
  débogage. Le risque, s'il écrit sur la sortie de la session : il **polluerait le
  transcript**, donc les mesures que `baseline.mjs` et `write.mjs` en tirent — on
  corromprait l'instrument qu'on cherche à réparer. Ce risque n'est pas établi, il est
  **plausible et non réfuté**, ce qui suffit à ne pas bâtir dessus. Si le collecteur local
  se révèle impraticable, l'issue est de **mesurer** cette destination d'abord, jamais de
  supposer qu'elle convient.

**Le collecteur ne démarre jamais tout seul.** Ni hook, ni auto-lancement : un démon
spawné à chaque session est un piège (processus orphelins, ports pris, arrêts silencieux).
Il se lance par une commande documentée, et le § Tests ci-dessous exige qu'on sache dire
« pas de télémétrie pour cette session » — voir D5.

### D2 — Métriques **seules** : `logs` et `traces` restent éteints

`OTEL_METRICS_EXPORTER=otlp`, et `OTEL_LOGS_EXPORTER` / `OTEL_TRACES_EXPORTER` explicitement
à `none` — écrits, pas laissés au défaut : un défaut qui change de valeur en amont
allumerait un flux qu'on n'a pas voulu.

Ce ticket n'a besoin que de `claude_code.token.usage`, une métrique. Les *events/logs*
portent le **contenu** du travail (prompts, réponses, arguments d'outils) : hors sujet ici,
et d'un tout autre poids en volume comme en confidentialité.

### D3 — `OTEL_LOG_TOOL_DETAILS=1` : la question est fermée, et la réponse est **non**

⚠️ **Corrigé le 2026-08-28, après la gate de revue — la rédaction initiale de ce D3 était
fausse** (cf. § Escalades, E1 finding 4). Elle affirmait que le drapeau dé-masquait
`agent.name` sur les métriques. La doc dit le contraire, verbatim :

> `agent.name`: Subagent type that issued the request. Built-in agent names and agents from
> official-marketplace plugins appear verbatim. **Other user-defined agent names are
> replaced with `"custom"`.**

Cette rédaction est **inconditionnelle sur les métriques** : le drapeau n'y est mentionné
nulle part. Il ne joue que sur les *events* et les *spans*, où il expose `full_command`,
`file_path`, `tool_input` / `tool_parameters`, `error`, `command_name`, `workflow.name`,
`hook_definitions` — autrement dit **le contenu du travail**.

Nos agents vivent dans `~/.claude/agents/` : `sdd-impl-*` et `sdd-reviewer` remonteront donc
**tous `custom`**, drapeau ou pas. Le drapeau n'achète rien ici et ne laisse que son risque
→ **il n'est pas posé.**

⛔ **Corollaire, et c'est le vrai coût de cette erreur** : la ventilation
`sdd-impl-*` / `sdd-reviewer` **n'est pas atteignable par `agent.name`**. `effort` la
raffine sans la fournir (`sdd-reviewer` et `sdd-impl-high` sont tous deux à `effort: high` —
verrouillé par un test qui lit leurs frontmatters et rougira le jour où ils divergeront).
Séparer revue et implémentation demande **une autre clé** : voir § Escalades, E1 finding 3.

Le couplage D2 ↔ D3 reste **verrouillé mécaniquement** (`checkTelemetrySettings`) pour le
jour où quelqu'un écrirait ce drapeau malgré tout : il n'est tolérable que logs et traces
éteints, et un ticket qui allumerait `OTEL_LOGS_EXPORTER` rouvrirait tout ce que ce D3
referme.

### D4 — Ce qu'on n'émet pas : les attributs d'identité

`OTEL_METRICS_INCLUDE_ACCOUNT_UUID=false` (retire `user.account_uuid` et `user.account_id`)
et `OTEL_METRICS_INCLUDE_SESSION_ID=true` **écrit explicitement** — c'est le défaut, mais
c'est aussi la **seule clé de jointure** avec les fiches de cycle : le laisser implicite le
rendrait cassable par un changement de défaut, sans rien pour le signaler.

⚠️ Ce que la doc dit ne **pas** pouvoir se couper : `user.id`, `user.email` (« Always when
available ») et `organization.id`. Le puits étant local (D1), la donnée ne quitte pas la
machine — c'est précisément ce qui rend D1 acceptable, et ça doit être écrit à côté de la
config, pas seulement ici.

### D5 — Une absence de mesure reste une absence, jamais un zéro

L'invariant du dossier s'applique au nouveau flux. Le lecteur livré par ce ticket doit
distinguer, pour un `session.id` donné :

| État | Ce qu'il rend |
|---|---|
| télémétrie captée, sous-agents à 0 | `0` — mesuré, et nul |
| collecteur éteint pendant cette session | `null` **+ motif** |
| session antérieure à l'activation | `null` **+ motif** distinct du précédent |

⛔ Un `0` rendu pour une session non captée reproduirait, dans l'instrument neuf, le défaut
exact que SKILL-69 vient de corriger dans l'ancien.

⚠️ **Le collecteur agrège du `delta`.** `OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE`
vaut `delta` par défaut : chaque envoi porte l'**incrément** depuis le précédent, pas un
cumul. Un lecteur qui prendrait le dernier point au lieu de sommer rendrait un chiffre
plausible et faux. Écrire la préférence explicitement, et sommer.

⚠️ **`OTEL_METRIC_EXPORT_INTERVAL` vaut 60 000 ms par défaut.** Une session courte peut se
terminer avant le premier envoi. Baisser l'intervalle est un arbitrage entre granularité et
bruit ; le fixer explicitement — à une valeur choisie et justifiée, pas héritée.

### D6 — Ne bloque jamais l'appelant

Contrainte reprise telle quelle du précédent SKILL-55 (`tools/sdd-push/push.mjs`) : ni en
code de sortie, ni en durée. Un collecteur absent, en panne, ou un port pris ne doit
produire qu'une **absence de donnée** (D5) — jamais une session ralentie ou cassée. Cette
propriété se **vérifie**, elle ne se déclare pas : voir § Tests et § Vérification.

### D7 — On ne remplit PAS les champs de la fiche de cycle

⛔ `subagentCacheReadTokens` / `subagentCacheCreateTokens` (les deux champs `null` posés par
SKILL-69 D2) **restent `null`** à l'issue de ce ticket, avec leurs entrées `unmeasured`.

Ce n'est pas de la timidité, c'est l'ordre de livraison du dossier. Les remplir change le
format → `schema` incrémenté → `SUPPORTED_SCHEMAS` de `personal-hub` refuse le lot en `400`,
que `sdd-push` avale en silence (`4xx` sur stderr, exit 0), et `~/sdd-metrics/cycles/` n'est
pas suivi par git : **perte de données**. C'est le mode d'échec que SDD-11 puis SDD-12 ont
fermé deux fois, dans cet ordre — consommateur d'abord.

Ce ticket livre donc **la mesure et son lecteur**, exploitables tout de suite en ligne de
commande pour l'arbitrage de dosage qui l'attend. Le raccordement à la fiche de cycle est
un ticket suivant, précédé de son ticket `SDD-NN` d'acceptation du `schema` alors courant.
⚠️ **Corrigé le 2026-09-03 (SKILL-103, gate de reprise, finding nº 3)** : cette section
disait `schema: 5`, un numéro qu'un ticket SANS RAPPORT (SKILL-103, motif d'un
`shaVerified: false`) a depuis pris — `SCHEMA_VERSION` vaut `5` et `personal-hub`
l'accepte déjà. Le bump que CE ticket-ci (remplissage des deux champs) devra poser est
donc le suivant, quel qu'il soit au moment où il sera fait — à revérifier, jamais figé
d'avance sur un chiffre.

## Portée

> ⚠️ **Supersédé par SKILL-121** : le seul bullet `commands/sdd-run-ticket.md` ci-dessous, et lui seul — sa clause « il se lance à la main (D1) » n'est plus vraie, le collecteur démarre par une tâche planifiée Windows au logon. Le collecteur reste non câblé dans le cycle, et rien du cycle n'en dépend (D6) : c'est `/send` qui porte le témoin, pas `/sdd-run-ticket`.

- **Le bloc `env`** portant les variables de D2, D4, D5 (pas D3 — il n'est pas posé).
  ⚠️ **Corrigé le 2026-08-28, après la gate** (cf. § Escalades, E1 finding 4) : cette entrée
  désignait `settings.json`, ce qui était **un livrable impossible**. Ce fichier est
  gitignoré et **dé-suivi depuis SKILL-39** — aucun diff de ticket ne peut le livrer, et le
  mode d'emploi de l'implémenteur lui interdit d'écrire dans un checkout live.
  Le bloc est donc **versionné** dans `SETTINGS_ENV_BLOCK`
  (`tools/sdd-telemetry/collector.mjs`) et imprimé par `collector.mjs --print-env`, avec le
  commentaire qui dit *quoi*, *pourquoi*, et **ce qui rouvrirait le trou** (couplage D2 ↔ D3).
  ⛔ **Sa mise en place dans `settings.json` est un geste HUMAIN, et elle reste due** tant
  que `grep OTEL ~/.claude/settings.json` ne rend rien. Le modifier allume la télémétrie
  pour **toutes** les sessions, immédiatement — c'est l'effet voulu, et c'est pourquoi il
  n'appartient pas à un agent.
- **`tools/sdd-telemetry/collector.mjs`** — le collecteur de D1 : reçoit l'OTLP `http/json`
  sur `127.0.0.1`, écrit sous `~/sdd-metrics/telemetry/`. Même discipline que
  `tools/review-log/write.mjs` : **chemin dérivé de `os.homedir()`, jamais configuré**,
  **no-op si le dépôt de données manque** (motif sur stderr, exit 0), **aucun `git` en
  écriture** — 10 à 15 sessions en parallèle, un `index.lock` partagé rouvrirait la panne
  que « un fichier par unité » ferme.
- **`tools/sdd-telemetry/read.mjs`** — le lecteur de D5 : pour un `session.id`, la
  ventilation `cacheRead` / `cacheCreation` des `query_source: subagent`, par `agent.name`,
  ou un `null` **avec son motif**.
- **`__tests__/sdd-telemetry-coherence.test.js`** — les cas ci-dessous, **même commit**
  (règle `lib/` du `CLAUDE.md` global : le test naît avec le fichier, sans exception pour
  les scripts CLI).
- **`__tests__/fixtures/sdd-telemetry/`** — charges utiles OTLP **synthétiques**. ⛔ Jamais
  une capture réelle : elle porterait `user.email` et `organization.id` dans un dépôt suivi
  par git.
- **`specs/skill-29.md`** — **une phrase**, pas plus : les entrées `unmeasured` des quatre
  `subagentCache…Tokens` nomment déjà la télémétrie comme source future ; dire que le flux
  existe désormais, et **où il vit**. ⛔ Le § « Schéma du fichier » n'est **pas** amendé
  (D7 : le format ne bouge pas, `schema` reste `4`).

Rien d'autre. En particulier :

- ⛔ **`tools/review-log/write.mjs`** — pas touché (D7). C'est le point qui rendrait le
  ticket dangereux, et il est hors de sa portée.
- ⛔ **`personal-hub`** — aucun endpoint, aucun type, aucune lecture. Le puits est local.
- ⛔ **`commands/sdd-run-ticket.md`** — le collecteur n'est pas câblé dans le cycle : il se
  lance à la main (D1), et rien du cycle ne dépend de lui (D6).
- ⛔ **`~/sdd-metrics/cycles/`** et les deux dépouillements de `baseline/` — jamais
  réécrits. La télémétrie est **go-forward** (§ Hors-scope).

## Hors-scope

- **Le renommage du champ actuel** — c'est SKILL-69, indépendant et livrable sans attendre
  celui-ci.
- **Reconstruire le passé.** La télémétrie est **go-forward**. Elle ne reconstruira jamais
  la période 09/07 → 25/08. Les deux dépouillements figés dans
  `~/sdd-metrics/baseline/` (17/08 et 25/08) sont la seule trace de cette période, et leur
  `NOTES.md` dit ce qu'ils ratent. Ne pas en produire un troisième : ce ticket les rend
  obsolètes pour la suite.
- **Corriger l'affichage de `/sdd`.** La ventilation orchestrateur / implémentation / revue
  (SDD-07 de `personal-hub`) est fausse d'un ordre de grandeur et le restera jusqu'à ce que
  cette mesure existe. La redresser est un ticket de `personal-hub`, ouvert **après** ce
  ticket-ci.

## Tests

Sur **fixtures synthétiques** de charges utiles OTLP — jamais une capture réelle (§ Portée).
Chaque assertion porte en commentaire la **mutation** qui doit la faire rougir ; le rapport
final liste les mutations réellement appliquées et leur résultat.

### `collector.mjs` — réception

- Une charge `claude_code.token.usage` bien formée est écrite ; les points sont retrouvables
  par `session.id`.
- **La temporalité `delta` est SOMMÉE, pas écrasée** (D5) : trois envois successifs de 100
  pour la même série rendent **300**. ⚠️ Mutation qui doit rougir : garder le dernier point.
  C'est l'assertion qui porte le plus gros risque de chiffre plausible et faux.
- Les points **non pertinents** sont ignorés sans erreur : autre métrique
  (`claude_code.session.count`), `query_source: main` ou `auxiliary` conservés distinctement
  de `subagent` — ⛔ jamais fondus dans le total des sous-agents.
- Une charge **malformée** (JSON invalide, champs manquants, `value` non numérique) n'écrit
  rien et ne jette pas : le collecteur ne meurt pas sur une entrée hostile.
- `~/sdd-metrics` absent, non répertoire, ou sans `.git` → **no-op**, motif sur stderr,
  **exit 0**, aucun répertoire créé. Même contrat que `write.mjs`.
- ⛔ Aucune commande `git` en écriture n'est émise — assertion sur le lanceur injecté, pas
  sur un dépôt réel.

### `read.mjs` — les trois états de D5

- Session **captée**, sous-agents à zéro → `0`, et **pas** `null`.
- Session **non captée** (collecteur éteint) → `null` **+ motif**.
- Session **antérieure à l'activation** → `null` **+ motif distinct** du précédent.
  ⚠️ Mutation qui doit rougir : rendre le même motif pour les deux — ils ne se soignent pas
  de la même façon, et les confondre est ce qui rendrait le lecteur inutile.
- Ventilation par `agent.name` : `sdd-impl-*` et `sdd-reviewer` **séparés** (c'est ce que D3
  achète) ; `custom` traité comme un rôle à part entière et **jamais** fusionné avec un
  autre — un `custom` est un rôle qu'on n'a pas su nommer, pas un rôle nul.
- `cacheRead` et `cacheCreation` rendus **distinctement**, jamais additionnés d'office.

### D6 — le non-blocage se teste

- Collecteur **absent** (port fermé) : le scénario d'export ne jette pas et ne pend pas.
  ⚠️ Ce test est le seul qui protège l'utilisateur d'une régression de conduite ; s'il n'est
  pas mécanisable en l'état, **le dire dans le rapport** plutôt que de le déclarer vert.
- Collecteur **lent** : la borne de durée est constatée, pas supposée.

### Cohérence de configuration

- Un test lit `settings.json` et vérifie le **couplage D2 ↔ D3** : si
  `OTEL_LOG_TOOL_DETAILS` vaut `1`, alors `OTEL_LOGS_EXPORTER` **et**
  `OTEL_TRACES_EXPORTER` valent `none`. ⚠️ Mutation qui doit rougir : passer
  `OTEL_LOGS_EXPORTER` à `otlp` en laissant le drapeau. C'est le garde-fou qui empêche un
  ticket futur de rouvrir en silence ce que D3 referme.
- `OTEL_METRICS_INCLUDE_SESSION_ID` est présent et vaut `true` — la clé de jointure ne doit
  pas dépendre d'un défaut.

## Vérification

⚠️ **Les points 3, 4, 5 et 7 ne sont PAS exécutables par le cycle SDD**, et ne l'ont pas été
(corrigé le 2026-08-28, après la gate). Ils supposent tous la télémétrie **allumée dans
`~/.claude/settings.json`** — un fichier gitignoré, dé-suivi, qu'aucun diff ne livre et
qu'aucun agent n'écrit (§ Portée). Ils restent **dus**, et ils sont à la charge de
l'humain qui colle le bloc `env` (`collector.mjs --print-env`). ⛔ Ne jamais les rapporter
verts sur la foi des fixtures : les fixtures prouvent la lecture, pas la mesure.

1. `npm install` puis `npm test` dans le worktree — ⚠️ les worktrees de `claude-config`
   vivent **hors** de son arborescence et `node_modules/` y est gitignoré : l'installation
   est un préalable **explicite**, pas un no-op.
2. La suite complète est verte.
3. **Preuve de bout en bout, sur une vraie session** — c'est elle qui compte, les fixtures
   ne prouvent que la lecture. Collecteur lancé, une session Claude Code ouverte qui spawne
   au moins un sous-agent, puis `read.mjs` sur son `session.id` rend un `cacheRead` de
   sous-agent **non nul**. ⚠️ Attendre au moins un intervalle d'export (D5) avant de
   conclure à l'absence. ⛔ **« ventilé par rôle » a été retiré de ce point** : D3 corrigé
   établit que `agent.name` vaut `custom` pour tous nos agents — l'exiger ici rendrait le
   point insatisfiable (§ Escalades, E1 finding 3).
4. **Le contrôle qui donne son sens au ticket** : sur cette même session, comparer le
   `cacheRead` des sous-agents ainsi mesuré au `subagentReportedTokens` de sa fiche de
   cycle. L'écart attendu est **d'un ordre de grandeur** (§ Problème : ~4 k par tour
   rapporté contre un contexte relu plausible de 40–80 k). Un écart nul ou dérisoire ne
   valide pas le ticket — il signale qu'on mesure la mauvaise chose, et doit être rapporté
   comme tel, jamais arrondi en succès.
5. `git status` de `~/sdd-metrics` : le collecteur a écrit sous `telemetry/` et **n'a rien
   commité** (D1).
6. La fiche de cycle écrite par l'Étape 6.8 de ce cycle-ci porte toujours `schema: 4` et ses
   quatre `subagentCache…Tokens` à `null` — **D7 tenu**. ⚠️ Un `schema: 5` ici serait une
   régression, pas un progrès.
7. `sdd-push` ingère normalement (`schema 4`), sans lot refusé — corollaire du point 6.

## Escalades (D10)

### E1 (finding 4) — la spec affirmait deux choses fausses, et l'implémenteur n'avait pas le droit de la corriger
→ Traitée par SKILL-78 (2026-09-04).

**Ce que la gate a trouvé.** Deux décisions de ce contrat ont été renversées à
l'implémentation, sans que la spec bouge — donc la spec cessait d'être le contrat. Les
trois relecteurs l'ont remonté indépendamment.

1. **D3 disait « oui ».** Il affirmait que `OTEL_LOG_TOOL_DETAILS=1` dé-masquait
   `agent.name` sur les métriques. **C'est faux**, et vérifiable en une phrase de la doc
   (« Other user-defined agent names are replaced with `"custom"` », sans condition, dans le
   tableau d'attributs des métriques ; le drapeau n'y est mentionné nulle part). Vérifié deux
   fois le 2026-08-28 — par l'implémenteur, puis par l'orchestrateur.
2. **Le § Portée nommait `settings.json`.** Ce fichier est gitignoré et **dé-suivi depuis
   SKILL-39** : aucun diff ne peut le livrer. Le § Portée prescrivait donc un **livrable
   impossible**.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Les deux corrections consistent à
écrire dans la spec, ce que son mode d'emploi lui interdit sans réserve (« La correction
exige de changer la spec → Escalade. Tu ne touches pas à la spec »). Il a fait exactement ce
qu'il fallait : coder la conduite juste, et **proposer le texte** sans le poser.

**⚠️ Ce qui a été fait, et qui déborde du « on n'arbitre pas ».** D3, le § Portée et le
§ Vérification ont été **corrigés dans ce même commit**, sur la base du texte proposé par
l'implémenteur. Je le signale plutôt que de le taire — une E1 se contente normalement de
rendre l'arbitrage possible. La raison de l'écart, la même que sur `SDD-12` : il n'y a rien
à arbitrer. Une phrase de doc citable et un fichier gitignoré sont des **faits**, pas des
options ; et livrer un contrat qui affirme le contraire de son code aurait fait payer le
défaut au ticket suivant, qui est justement annoncé en D7. Si ce raccourci ne convient pas,
la correction est un `git revert` des trois hunks de `specs/skill-78.md`.

**Ce que ça dit de la maturation, et qui dépasse ce ticket.** Deux erreurs de la même
famille dans le même document : une **affirmation de doc non re-vérifiée**, et un
**livrable prescrit sans avoir constaté l'état du dépôt cible**. C'est la deuxième fois de
suite (cf. `personal-hub`, `specs/sdd-12.md` § Escalades, E1 finding 9 : un § Vérification
citant une commande inexistante). Le motif se répète ; rien dans l'outillage ne l'attrape.
**Non tranché**, et hors de ce ticket : un garde-fou mécanique au `mature`, ou une consigne
de conduite — le livrable vivrait dans `claude-config`, pas ici.

**Arbitrage (2026-09-04) — entériné, pas de `git revert`.** Les trois hunks de
`specs/skill-78.md` restent. Trois raisons, dans cet ordre : une phrase de doc
citable et un fichier gitignoré dé-suivi sont des **faits**, pas des options, et il
n'y avait donc rien à arbitrer ; les deux corrections ont été posées **dans le
commit du ticket lui-même**, avant livraison — ce n'est pas la réécriture après coup
d'une spec livrée, que le dépôt proscrit par ailleurs (fermeture de
`SKILL-102 · E1`, [SKILL-104](skill-104.md)) ; et reverter aurait livré un contrat
qui contredit son propre code, en faisant payer le défaut à
[SKILL-87](skill-87.md), annoncé en D7 et depuis livré.

**Diagnostic de méthode. Quel contrôle aurait dû l'attraper ? — 5 et 7**, un par
clause fausse. Le **5** (« ouvrir le dépôt que la spec vise ») pour le § Portée qui
prescrivait un livrable gitignoré et dé-suivi. Le **7** (« une clause qui énonce un
fait constatable cite le moyen de le constater ») pour D3, qui affirmait un
comportement de dépendance tierce sans citer la page de doc qui l'établit.

**Aucun `SKILL-NN` de méthode n'est à ouvrir — parce que la méthode a déjà absorbé
ce motif, à partir de lui.** Ni l'un ni l'autre de ces deux contrôles n'existait
sous cette forme à la maturation de ce ticket (2026-08-28) : le 5 est arrivé avec
[SKILL-93](skill-93.md), dont le § D5 nomme SKILL-78 comme la **deuxième**
occurrence du motif ; et le 7 n'a couvert le comportement d'une **dépendance
tierce** qu'avec [SKILL-96](skill-96.md), qui l'a élargi au-delà du seul état du
dépôt. Constat à rejouer :

```bash
cd "$HOME/.claude" && git log --oneline -S "Ouvrir le dépôt que la spec vise" -- CLAUDE.md rules/maturation.md
cd "$HOME/.claude" && git log --oneline -S "cite le moyen de le constater" -- CLAUDE.md rules/maturation.md
```

Cela referme aussi le « **non tranché** » de cette entrée. Entre le garde-fou
mécanique au `mature` et la consigne de conduite, c'est la **consigne** qui a été
retenue — deux contrôles écrits, livrés dans `claude-config` comme cette entrée
l'anticipait, et non un contrôle outillé. Rien de plus n'est à ouvrir de ce chef.

### E1 (finding 3, résiduel) — la ventilation impl / revue n'est atteignable par aucune clé livrée, et c'est ce que le ticket promettait
→ Traitée par SKILL-87 (2026-09-04).

**Ce que la gate a trouvé.** `read.mjs` ne pourra jamais rendre qu'un seul seau, `custom`,
sur des données réelles — conséquence directe du D3 corrigé ci-dessus. Or le § Problème
pose que « **l'arbitrage du dosage est suspendu à ce ticket** », et cet arbitrage — 3
relecteurs contre 2 — demande de comparer le coût de la **revue** à celui de
l'**implémentation**. Cette comparaison reste hors d'atteinte.

**Ce que le ticket livre quand même, et qu'il ne faut pas déprécier.** Le **total** des
sous-agents (`query_source: subagent`) est mesuré, `cacheRead` compris. C'est exactement le
terme que SKILL-69 déclare non mesuré, et il vaut par lui-même : il permet de dire enfin si
les sous-agents pèsent 2,6 % ou 30 % du volume. C'est le § Vérification 4 — « le contrôle
qui donne son sens au ticket » — et il ne dépend **pas** de la ventilation par rôle.

**Part implémentable, faite.** `effort` est retenu à la réception et entre dans la clé de
`byRole` ; le test qui semait `sdd-reviewer` / `sdd-impl-high` porte son avertissement ; un
second test porte sur ce que le poste produit réellement (`custom` seul) ; et une assertion
lit les frontmatters de `agents/sdd-reviewer.md` et `agents/sdd-impl-high.md` pour rougir le
jour où leurs `effort` divergeront — auquel cas `effort` deviendrait discriminant.

**Issues possibles — non tranchées.**

1. **La frontière temporelle du lancement, déjà mesurée.** `tokensAtSpawn` (SKILL-63) donne
   l'instant du lancement de l'implémenteur dans la fiche de cycle. Des instantanés
   **horodatés** côté télémétrie permettraient de couper le total des sous-agents en
   avant / après cet instant — donc implémentation / gate de revue — **sans dépendre de
   `agent.name`**. C'est l'issue la moins chère : la borne existe déjà, il ne manque que
   l'horodatage. ⚠️ Elle ne sépare pas trois relecteurs entre eux, seulement les deux
   phases — ce qui suffit à l'arbitrage 3-vs-2 posé au § Problème.
2. **Une session par rôle.** Faire porter aux relecteurs leur propre `session.id`. Sépare
   parfaitement, mais suppose de changer la façon dont la gate spawne — une modification de
   `commands/sdd-run-ticket.md`, d'un tout autre poids, et qui touche le chemin critique du
   cycle.
3. **Renoncer à la ventilation** et arbitrer sur le total plus le rapport revue /
   implémentation **déjà mesuré** par les fiches de cycle (§ Problème : « la revue coûte
   1,78× l'implémentation » sur 41 cycles `deep`). Ce ratio vient du delta
   `tokens − tokensAtSpawn`, donc du même instrument que l'issue 1, mais **sans** le terme
   `cache_read` des sous-agents — c'est-à-dire avec le dénominateur faux que ce dossier
   corrige. À écarter, sauf à accepter de décider sur ce qu'on vient de déclarer faux.
4. **Attendre.** `agent.name` verbatim dépend d'une décision produit d'Anthropic
   (« official-marketplace plugins appear verbatim ») : publier nos agents autrement, ou
   guetter un changement de doc. ⛔ Non actionnable, listé pour être écarté explicitement
   plutôt que redécouvert.

**Arbitrage (2026-09-04) — issue 1 retenue et déjà livrée ; l'arbitrage 3-vs-2
reste suspendu, et c'est assumé par écrit.**

**Issue 1 est faite.** [SKILL-87](skill-87.md) (`shipped`) *est* cette issue — sa
§ Problème le dit littéralement : « Ce ticket est l'issue 1 des quatre posées par
cette escalade ». Le collecteur écrit désormais, par série, les incréments
**horodatés** ; `read.mjs` prend une borne de coupe et rend `{ before, after }` en
plus du total, avec `null` + motif quand la coupe est impossible. La ventilation
implémentation / gate de revue ne dépend donc plus de `agent.name` du tout.
Constat : `grep -n "SKILL-87" tools/sdd-telemetry/read.mjs`.

Les trois autres issues sont écartées, et le restent : la **2** (une session par
rôle) pour son poids — elle touche la façon dont la gate spawne, sur le chemin
critique du cycle ; la **3** parce qu'elle déciderait sur le dénominateur que ce
dossier vient justement de déclarer faux ; la **4** parce qu'elle n'est pas
actionnable, comme elle le disait déjà.

**Ce qui reste suspendu n'est plus l'instrument, c'est la mesure.** L'arbitrage
**3 relecteurs contre 2** n'est pas tranché ici, et ne peut pas l'être : il n'existe
aucune donnée à lire. Le bloc `env` de D2/D3 est bien en place dans
`~/.claude/settings.json` (`CLAUDE_CODE_ENABLE_TELEMETRY=1` plus 9 clés `OTEL_*` —
`grep -c OTEL ~/.claude/settings.json`), mais **aucun instantané n'a jamais été
écrit** : `ls ~/sdd-metrics` ne rend que `README.md`, `baseline/` et `cycles/`, pas
de `telemetry/`, que le premier flush du collecteur créerait. Les points 3 et 4 du
§ Vérification de ce ticket restent donc **dus**, à la charge de l'humain qui lance
le collecteur, exactement comme ils l'annoncent.

**Ce que ça coûte, dit franchement.** Le dosage à trois relecteurs continue de
tourner sans que son surcoût soit mesuré : c'est un défaut assumé, pas une décision
prise. Le jour où le collecteur aura tourné sur un cycle `deep` complet, l'arbitrage
se prend sans rien construire de plus — `read.mjs` avec le `tokensAtSpawn` de la
fiche de cycle pour borne. **Aucun ticket n'est ouvert pour ça** : il n'y a pas de
livrable, seulement une mesure à faire.

**Diagnostic de méthode. Quel contrôle aurait dû l'attraper ? — 7**, le même que le
finding 4 ci-dessus, et par la même clause. La promesse du § Problème
(« l'arbitrage du dosage est suspendu à ce ticket ») n'est devenue infaisable que
parce que D3 affirmait, sans citer sa source, un comportement de dépendance tierce
qui était faux. Cette entrée n'a pas de défaut de méthode propre : elle est le
résidu de celui-là. Aucun `SKILL-NN` de méthode à ouvrir de son chef.
