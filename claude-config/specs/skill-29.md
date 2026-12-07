---
id: SKILL-29
title: Ecrivain de mesures : un fichier par cycle de ticket dans ~/sdd-metrics
type: ticket
status: shipped
priority: should
epic: prompt-hors-skill
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-08-19
---

# SKILL-29

## Problème

L'épic `prompt-hors-skill` affirme un préjudice (des implémenteurs repris sans leur
protocole de tri) et promet une baisse de coût. Les deux sont aujourd'hui **inférés** :
la seule mesure existante est un dépouillement rétrospectif (SKILL-30), possible
uniquement tant que les transcripts n'ont pas été nettoyés, et le registre de revue de
l'Étape 6.6 est **publié en conversation puis meurt avec la session**. R, U et
l'attribution par lentille — la seule donnée qui dise si la 3ᵉ lentille trouve ce que
les deux autres manquent — ne survivent à aucun cycle.

Tant que rien n'écrit au moment du cycle, chaque affirmation de l'épic reste un n=1
reconstitué après coup (C12). Ce ticket passe **devant** le correctif central pour que
les maillons suivants soient mesurés pendant qu'ils sont livrés, pas racontés ensuite.

Trois défauts sont déjà connus et **ne doivent pas être reproduits** — les deux premiers
sont documentés dans `~/sdd-metrics/baseline/NOTES.md`, le troisième a été constaté en
écrivant cette spec :

1. **Sur-détection par relecture de prose.** Le baseline détecte 250 registres pour 108
   lancements réels : il relit les blocs texte de l'orchestrateur, donc un orchestrateur
   qui *décrit* le format du registre est compté comme s'il en avait publié un. Un
   écrivain qui enregistre **au moment de l'écriture** n'a pas ce défaut ; il ne doit
   jamais reparser de la prose pour retrouver ce qu'il a lui-même reçu en argument.
2. **Compteurs gonflés d'un facteur variable faute de déduplication.** Un tour
   d'assistant s'écrit sur plusieurs lignes de transcript qui répètent le même bloc
   `usage` : sans déduplication par `message.id`, les compteurs sont gonflés de 1,84× sur
   la session de référence — un facteur **variable**, donc toute comparaison avant/après
   devient inexploitable.
3. **`subagent_tokens` est cumulatif par tâche, et le sommer le gonfle de 2,13×.**
   Constat vérifié sur les transcripts réels en écrivant cette spec. Une
   `task-notification` notifie **plusieurs fois** pour la même `task-id` (le harnais le
   dit lui-même : « the same task-id may notify more than once »), et chaque notification
   reporte le **total courant** de l'agent, pas un incrément. Exemple réel, une même
   `task-id` : `142 793` · `142 793` · `189 711` — le vrai total est `189 711`, la somme
   naïve donne `475 297`. Sur les 104 transcripts encore présents : somme naïve
   **129 535 122** contre **60 958 588** dédupliqué, soit **2,13×**. Les
   `task-notification` successives d'une même tâche portent des `tool-use-id`
   **différents** (chaque reprise par `SendMessage` en crée un), donc dédupliquer par
   `tool-use-id` ne suffit pas : il faut la `task-id`.

⚠️ Conséquence hors de ce ticket, à signaler et non à corriger ici : la colonne du
baseline commité qui porte ce total de sous-agents (`138,3 M`, son nom d'AVANT
SKILL-69) porte ce défaut n° 3. Ses autres
compteurs (`output`, `cache_read`, `cache_create`) sont dédupliqués par `message.id` et
restent bons. La correction du baseline est un ticket à part — ce ticket ne réécrit pas
une mesure déjà commitée, il évite de reproduire le défaut.

Enfin, un compteur absent n'est **jamais** un compteur nul : `null` **avec un motif**,
jamais `0`.

## Décision

Un écrivain `tools/review-log/write.mjs`, invoqué par l'orchestrateur à une **nouvelle
Étape 6.8** de `/sdd-run-ticket`, qui écrit **un fichier JSON par cycle de ticket** dans
`~/sdd-metrics`.

### D11, appliqué sans être rouvert

- **Chemin dérivé, jamais configuré** : `<home>/sdd-metrics`, dérivé de `os.homedir()`.
  Aucune variable d'environnement, aucun fichier de config, aucun flag de sortie. Les
  tests l'atteignent en **injectant** le home, pas en le configurant.
- **No-op si le dépôt est absent** — comme le hook backlog quand l'outil manque : si
  `<home>/sdd-metrics` n'existe pas, n'est pas un répertoire, ou ne contient pas de
  `.git`, l'écrivain **n'écrit rien**, dit pourquoi sur stderr et **sort en 0**. Il ne
  crée ni le dépôt, ni le `.git`. ⛔ Aucun `backlog init`, jamais.
- **Un fichier par cycle, jamais un journal partagé** : 10 à 15 sessions en parallèle.
  L'écrivain n'écrase **jamais** un fichier existant — un constat déjà écrit ne se
  réécrit pas.
- **Aucun `git` en écriture.** L'écrivain ne `git add` ni ne commite : des commits
  concurrents depuis 10–15 sessions rouvriraient, sous forme de `index.lock`, exactement
  la classe de panne que « un fichier par cycle » ferme. Les enregistrements
  s'accumulent dans l'arbre de travail de `~/sdd-metrics` ; leur commit est un geste
  **groupé** de l'utilisateur, comme celui du baseline.

### D'où vient le compteur de tokens (question non tranchée par l'épic)

**Du transcript vivant de l'orchestrateur lui-même.** Aucune API, aucune déclaration
d'agent : le harnais expose `CLAUDE_CODE_SESSION_ID` dans l'environnement de chaque
commande shell, et le transcript de cette session est le fichier `<sessionId>.jsonl`
rangé sous `~/.claude/projects/*/`.

- **Localisation par balayage de la session id, jamais par recalcul du slug de projet.**
  Le nom de dossier (`C--Users-gibou-…`) est un détail de harnais non documenté, et un
  worktree n'a pas le même slug que son dépôt principal. On cherche le fichier par son
  nom d'UUID ; s'il y a plusieurs candidats, on prend le plus récemment modifié.
- **Conséquence de conduite, à écrire dans le skill** : l'écrivain doit être lancé par
  **l'orchestrateur**, depuis son propre outil shell. Lancé par un sous-agent, il
  mesurerait le transcript du sous-agent — une autre quantité, silencieusement.
- **Portée du compteur : cumulatif de la session à l'instant de l'écriture**
  (`tokens.scope: "session-to-date"`), pas un delta de cycle. Chaque enregistrement porte
  sa session et son `spawnIndex` : le coût propre à un cycle, DANS LE CAS GÉNÉRAL, est la
  **différence entre deux enregistrements consécutifs de la même session**, calculable
  par qui analyse — et l'analyse est hors-scope (épic). Un delta fabriqué ICI, à partir
  d'un fichier VOISIN, exigerait une borne de début arbitraire ou la lecture de cet état
  partagé entre cycles, que D11 refuse. La forme cumulative est en outre **directement
  comparable** au baseline, qui est par session.

  ⚠️ **Exception posée par SKILL-63, `tokensAtSpawn` (`scope: "session-to-spawn"`)** : un
  SEUL delta échappe à cette limite, parce qu'il ne dépend d'AUCUN fichier voisin — les
  deux bornes (`tokensAtSpawn`, `tokens`) sont mesurées dans le **même transcript**, par
  le **même enregistrement**, et la borne de début n'est pas arbitraire : c'est la
  position, mécaniquement repérable, du lancement retenu. `tokens − tokensAtSpawn` rend
  ainsi, sans lire aucun état partagé, ce qui s'est passé APRÈS l'émission du lancement
  (gate de revue, `/send`) — une quantité que la différence inter-enregistrements ne peut
  pas isoler proprement (elle reste, elle, contaminée par la maturation du ticket suivant
  et par un cycle voisin concurrent — cf. `concurrentCycles`, SKILL-61). Voir la
  description de `tokensAtSpawn` dans le schéma ci-dessous pour le détail ; ce paragraphe
  ne fait que prévenir la lecture, sinon naturelle, « la seule voie est le delta
  inter-enregistrements ».
- **Réutilisation, pas réimplémentation** : `write.mjs` **importe** `parseSession`,
  `extractSpawns` et `summarize` de `./baseline.mjs`. La déduplication par `message.id`
  doit exister à **un seul endroit** ; une seconde implémentation dériverait et
  ramènerait le défaut n° 2.
- **Ce que `write.mjs` ajoute** : `subagentReportedTokensByRole`, que `summarize` ne sait
  pas faire, et qui corrige au passage le défaut n° 3 (voir ci-dessous). Le nom (SKILL-69)
  dit ce que la quantité EST — ce que le compte-rendu de fin de sous-agent REPORTE — pas ce
  qu'un lecteur pourrait croire qu'elle mesure : son contexte relu (`cache_read`/
  `cache_create`) n'y entre jamais, faute d'être exposé par le transcript. `write.mjs`
  ajoute aussi les deux champs `null` qui nomment ce trou, `subagentCacheReadTokens` et
  `subagentCacheCreateTokens` (voir le schéma ci-dessous).
- Le transcript est écrit au fil de l'eau : ce que l'écrivain lit est l'état **à
  l'instant de l'écriture**. Il enregistre donc aussi le nombre de tours de la session,
  pour que la mesure soit interprétable sans supposer une session close.

### Ce qu'est `spawnIndex` quand une session lance plusieurs tickets (question non tranchée par l'épic)

> ⚠️ **Supersédé par SKILL-112** : le rang ne compte plus **tous** les appels
> `sdd-impl-` — le lancement de correction de l'Étape 6.5 (marqué dans sa
> `description` depuis SKILL-111) n'en consomme aucun, et « le **dernier** rang
> dont le ticket correspond » ne vaut plus que des vraies relances, jamais du
> couple implémenteur + correcteur d'un cycle nominal.

`spawnIndex` est le **rang du lancement d'implémenteur dans le transcript de la
session**, base 0, compté **mécaniquement** — jamais déclaré par l'orchestrateur, qui ne
sait pas compter de façon fiable ses propres lancements (C4).

- Sont comptés, et eux seuls, les appels de l'outil `Agent` dont le `subagent_type` est
  préfixé `sdd-impl-` : ni les relecteurs (`sdd-reviewer`), ni les sous-agents ordinaires
  n'incrémentent le rang. C'est **la définition d'`extractSpawns`**, donc du baseline :
  les deux populations restent comparables parce qu'elles partagent le code.
- **Plusieurs tickets dans une session** → rangs strictement croissants (0, 1, 2…). C'est
  précisément la variable que l'épic mesure : la **distance** entre l'injection du
  template et sa recopie, pas le nombre de tickets finis.
- **Lancements concurrents** (vagues de 3–5) : le rang reste l'ordre d'**émission** des
  appels dans le transcript, indépendant de l'ordre de fin. Il mesure la distance depuis
  le début de session, ce qui est la question posée.
- **Même ticket lancé deux fois** (relance après un lancement raté) : on retient le
  **dernier** rang dont le ticket correspond — c'est le cycle qu'on enregistre.
- **Aucun lancement correspondant au ticket**, transcript introuvable ou illisible →
  `spawnIndex: null` **avec motif**, jamais `0`.

### Ce que l'orchestrateur passe, et ce qu'il ne passe pas (description normative — amendée par SKILL-123)

> ⚠️ **Supersédé par SKILL-235** : `--finding` n'existe plus — les findings passent par `--findings-file <chemin>`, un tableau JSON d'objets `{i, reviewers, disposition, severity, axis, ref, title}` (clé `axis` ajoutée par SKILL-251) écrit par l'outil `Write`, soumis aux mêmes contrôles. Voir specs/skill-235.md, D3, et specs/skill-251.md, D1.

L'orchestrateur passe **ce qu'il a calculé lui-même** (D6) et rien d'autre : les
compteurs `R`/`U`, l'attribution par lentille (il a passé les appels), la disposition de
chaque finding, et les identifiants du cycle. Il ne passe **ni** les tokens, **ni** le
`spawnIndex` : ce sont des mesures, elles se lisent.

Findings **cités par titre court** (D5) — leur texte intégral n'a jamais été durable et
ne le devient pas. Une **exception** depuis SKILL-123, et elle est de même nature que le
titre : la **sévérité** du finding est **recopiée** du rapport de relecteur, pas calculée
par l'orchestrateur. Il la transporte, il ne la forme pas.

L'argument `--finding` est répétable ; ses champs sont séparés par une barre verticale,
le **titre en dernier** pour qu'un titre contenant une barre ne décale rien :

```
--finding "<i>|<relecteurs>|<disposition>|<severite>|<ref>|<titre court>"
--finding "2|A,C|corrigé|bloquant|9f2c1ab|le SHA annoncé n'existe pas"
--finding "3|B|E1|mineur||l'invariant n'est pas testé"
--finding "4|C|écarté|||le scénario suppose un fichier que le dépôt n'a plus"
```

`disposition` est un énuméré **fermé** : `corrigé` · `E1` · `E2` · `E3` · `écarté`
(quatrième valeur ouverte par SKILL-123, pour un finding **faux**). `severite` est un
énuméré fermé lui aussi — `bloquant` · `mineur` (SKILL-123) — mais il **peut être
vide** : un rapport qui n'en porte pas rend `severity: null`, ⛔ jamais un `mineur` par
défaut. `ref` est le SHA (pour `corrigé`) ou l'identifiant du ticket (pour `E2`), **vide
sinon** — et depuis SKILL-123 cette dernière clause est **vérifiée** : une `ref` non vide
sur toute autre disposition fait **échouer** l'appel.

⚠️ **La grammaire n'est pas rétro-tolérante** (SKILL-123) : un appel resté à **cinq**
champs échoue en « 6 champs attendus », il n'est jamais complété par défaut. C'est
délibéré — un appel à cinq champs dont le titre contient une barre rendrait six parties,
une sévérité lue vide (donc légitime) et un titre **tronqué**, en succès silencieux.

### Dosage `none` : un fichier quand même

Le « Fini quand » de l'épic exige un enregistrement **même en dosage `none`**.
L'écrivain écrit alors `reviewed: false`, `reviewers: 0`, `findings: []`, et `r`/`u` à
**`null` avec motif** — pas `0`.

C'est la distinction centrale du fichier, et elle est structurelle :

| Cas | `reviewed` | `r`, `u` | Ce que ça dit |
|---|---|---|---|
| dosage `none` | `false` | `null` + motif | personne n'a cherché |
| dosage `light`/`deep`, rien trouvé | `true` | `0` | des relecteurs ont cherché et n'ont rien trouvé |

Un `0` en dosage `none` serait une preuve inventée — le défaut même que l'Étape 7 du
skill interdit déjà pour le registre publié.

### Schéma du fichier (description normative — amendée par SKILL-46, SKILL-56, SKILL-61, SKILL-63, SKILL-69, SKILL-103, SKILL-123 et SKILL-251)

> ⚠️ **Supersédé par SKILL-112** (sur le seul **lancement retenu**, aucun champ
> n'ayant changé de forme ni de nom) : « le dernier lancement dont le ticket
> correspond », que `spawnIndex`, `tokensAtSpawn` et `concurrentCycles` citent
> ci-dessous, s'entend désormais du dernier lancement d'**implémentation** — les
> correcteurs de l'Étape 6.5 sont retirés de la population avant le choix — et un
> **quatrième** cas rend `tokensAtSpawn` `null` : le régime orphelin, où le ticket
> n'a que des lancements de correction.

> ⚠️ **Supersédé par SKILL-114** (sur les seules **entrées de
> `concurrentCycles`**, aucun champ n'ayant changé de nom) : « `spawnIndex`
> (toujours connu) » et « triée par `spawnIndex` croissant », plus bas dans cette
> section, cessent d'être vrais. Un voisin repris **à la gate seule** n'a qu'un
> lancement de **correction** dans le transcript, et `extractSpawns` ne numérote
> pas les correcteurs depuis SKILL-112 : son entrée porte `spawnIndex: null`,
> constat délibéré et non mesure ratée. L'ordre est désormais : rangs connus
> d'abord et croissants, puis les `null` en fin dans l'ordre de position.

Posé par ce ticket, puis amendé par tout ticket qui ajoute un champ à l'enregistrement
(`refVerified` par SKILL-46, `shaReachableFromBranch` par SKILL-56, `concurrentCycles` et
`schema: 2` par SKILL-61, `tokensAtSpawn` et `schema: 3` par SKILL-63, le couple
`subagentReportedTokens`/`subagentReportedTokensByRole` (renommé de son nom d'AVANT
SKILL-69), les deux champs `subagentCacheReadTokens` / `subagentCacheCreateTokens`
(toujours `null`, avec leurs entrées `unmeasured`) et `schema: 4` par SKILL-69, et
`shaVerifiedReason` / `refVerifiedReason` / `shaReachableFromBranchReason` (présents
UNIQUEMENT quand le champ mesuré qu'ils accompagnent vaut `false`) et `schema: 5` par
SKILL-103, et `severity` (sur chaque finding) et `schema: 6` par SKILL-123, et `axis`
(sur chaque finding), `lenses` (à la racine) et `schema: 7` par SKILL-251
— cf. leurs § Portée respectifs) : cette section, et elle seule,
fait foi. `~/sdd-metrics/README.md` ne recopie plus ce schéma depuis SKILL-56 (D3) — il
pointe ici. Un enregistrement (`schema: 7`) :

```json
{
  "schema": 7,
  "ticket": "SKILL-29",
  "project": "claude-config",
  "repo": "C:\\Users\\gibou\\.claude",
  "mode": "cross-repo",
  "sha": "40 caractères hexadécimaux",
  "shaVerified": true,
  "date": "2026-08-19",
  "writtenAt": "2026-08-19T21:04:11.512Z",
  "exec": { "model": "opus", "effort": "high", "review": "deep" },
  "dosage": "deep",
  "reviewed": true,
  "reviewers": 3,
  "lenses": [1, 2, null],
  "r": 7,
  "u": 4,
  "findings": [
    {
      "i": 1, "title": "…", "reviewers": ["A", "C"], "disposition": "corrigé",
      "severity": "bloquant", "axis": 2, "ref": "9f2c1ab",
      "refVerified": true, "shaReachableFromBranch": false,
      "shaReachableFromBranchReason": "9f2c1ab n'est pas ancêtre de main dans le dépôt …"
    }
  ],
  "controls": { "uMatchesFindings": true, "rAtLeastU": true, "lightRequalsU": null },
  "session": { "id": "a334e39e-…", "transcript": "…/a334e39e-….jsonl", "messageCount": 214 },
  "spawnIndex": 3,
  "prompt": { "length": 9812, "sections": { "## Étape 0": true, "## Discipline SDD": false } },
  "tokens": {
    "scope": "session-to-date",
    "input": 12345, "output": 26156, "cacheRead": 2689164, "cacheCreate": 101221,
    "subagentReportedTokens": 1054321,
    "subagentReportedTokensByRole": { "sdd-impl-high": 512000, "sdd-reviewer": 480000, "unattributed": 62321 },
    "subagentCacheReadTokens": null,
    "subagentCacheCreateTokens": null
  },
  "tokensAtSpawn": {
    "scope": "session-to-spawn",
    "input": 42, "output": 6156, "cacheRead": 689164, "cacheCreate": 21221,
    "subagentReportedTokens": 0,
    "subagentReportedTokensByRole": { "sdd-impl-high": 0, "sdd-reviewer": 0, "unattributed": 0 },
    "subagentCacheReadTokens": null,
    "subagentCacheCreateTokens": null
  },
  "concurrentCycles": [ { "ticket": "SKILL-49", "spawnIndex": 4 } ],
  "unmeasured": [
    { "field": "tokens.subagentCacheReadTokens", "reason": "…" },
    { "field": "tokens.subagentCacheCreateTokens", "reason": "…" },
    { "field": "tokensAtSpawn.subagentCacheReadTokens", "reason": "…" },
    { "field": "tokensAtSpawn.subagentCacheCreateTokens", "reason": "…" }
  ]
}
```

⚠️ **SKILL-69 — cohérence de l'exemple.** `spawnIndex`, `prompt`, `tokens` et
`tokensAtSpawn` sont ici tous MESURÉS (valeurs non nulles) : cet enregistrement
n'a donc AUCUNE entrée `unmeasured` les concernant — c'est la bijection `null` ⇔
entrée `unmeasured` (D2 ci-dessous) qui l'exige. Les quatre entrées listées sont
les SEULES légitimes dans cet état : les deux blocs de compteurs sont mesurés,
donc chacun porte ses deux entrées `subagentCache…Tokens` ; aucun autre champ de
l'exemple n'est `null`. Un enregistrement où le transcript serait introuvable
est un état DIFFÉRENT — `spawnIndex`, `prompt`, `tokens` et `tokensAtSpawn` y
seraient tous `null`, chacun avec sa PROPRE entrée `unmeasured`, et alors AUCUNE
des quatre entrées `subagentCache…Tokens` ci-dessus n'existerait (D2 : on ne
déclare pas deux fois la même absence).

- **`subagentReportedTokens` / `subagentReportedTokensByRole`** (SKILL-69, renommés de leur
  nom d'AVANT ce ticket) : le nom dit ce que la quantité EST — ce que le
  compte-rendu de fin de sous-agent REPORTE (`input`+`output`) — et plus ce qu'un lecteur
  pourrait croire qu'elle mesure. Le contexte relu par le sous-agent
  (`cache_read`/`cache_create`) n'y est jamais entré, et ne peut pas l'être : le harnais
  n'écrit ce compte-rendu nulle part ailleurs dans le transcript.
- **`subagentCacheReadTokens` / `subagentCacheCreateTokens`** (SKILL-69) : toujours `null`,
  chacun avec son entrée `unmeasured` — le terme manquant devient un champ nommé plutôt
  qu'une absence muette. Produits par la télémétrie OTEL, hors-scope de ce ticket
  (SKILL-78). Depuis SKILL-78 ce flux **existe** et vit hors de la fiche de cycle —
  `tools/sdd-telemetry/collector.mjs` l'écrit sous `~/sdd-metrics/telemetry/`,
  `tools/sdd-telemetry/read.mjs` le lit — sans que ces quatre champs cessent d'être
  `null` ici, leur raccordement au format étant un ticket suivant.
  Un `tokens`/`tokensAtSpawn` mesuré porte toujours ces deux entrées ; un
  `tokens`/`tokensAtSpawn` à `null` n'en porte AUCUNE — l'entrée `tokens`/`tokensAtSpawn`
  suffit à dire l'absence, la dédoubler serait déclarer deux fois le même trou.

- **`severity`** (SKILL-123, sur **chaque** finding, quelle que soit sa disposition) : la
  **conséquence** du scénario que le finding décrit, telle que le **relecteur** l'a posée
  dans son rapport — `"bloquant"` (le scénario produit un résultat faux, une perte, ou met
  en échec un lecteur ou un opérateur) ou `"mineur"` (le scénario tient, et le coût de ne
  pas corriger est une gêne). ⛔ Elle ne dit **rien** de la disposition et n'en autorise
  aucune : un finding `mineur` et vrai se corrige comme les autres, et une sévérité
  `mineur` ne fonde jamais un `écarté`. `null` quand le rapport n'en portait pas —
  relecteur hors format, ou rapport antérieur à ce champ : jamais un `mineur` par défaut,
  qui serait une preuve inventée. ⚠️ Ce `null`-là **ne rejoint PAS `unmeasured`**, et
  c'est un constat, pas une omission : `severity` est **recopié** de l'orchestrateur, il
  n'est pas mesuré par l'écrivain — seuls `refVerified` et `shaReachableFromBranch` le
  sont (bullets ci-dessous). Un `null` recopié n'est pas une mesure ratée.
- **`axis`** (SKILL-251, sur **chaque** finding, clé requise du fichier de findings) :
  l'axe de relecture (`1` à `4`, `prompts/reviewer.md`) que le **relecteur** a déclaré
  sur sa ligne `**Axe**` — recopié comme `severity`, du rapport en `light`, de
  l'occurrence retenue par l'agrégateur en `deep`. `null` quand la ligne manque ou ne
  porte pas **exactement un** chiffre : ⛔ jamais un axe choisi par l'orchestrateur,
  jamais le premier d'une liste. Même régime que `severity` : ce `null`-là ne rejoint
  pas `unmeasured`. ⚠️ En `deep`, c'est l'axe d'**un** relecteur — celui de l'occurrence
  retenue, souvent un relecteur à lentille qui classe dans son axe — et la divergence
  d'axe entre relecteurs n'est pas enregistrée (D5 de specs/skill-251.md).
- **`lenses`** (SKILL-251, à la racine) : la lentille donnée à chaque relecteur à
  l'Étape 6.3, dans l'ordre de lancement — un chiffre de `1` à `4`, ou `null` pour un
  relecteur lancé **sans** lentille (`aucune`) : `[1, 2, null]` en `deep`, `[null]` en
  `light`. Ces entrées `null` sont des **valeurs** recopiées, pas des non-mesures :
  elles n'ont pas d'entrée `unmeasured`. Le champ entier vaut `null` **avec** son entrée
  `unmeasured` quand l'orchestrateur n'a pas passé `--lenses` (lentilles inconnues —
  jamais `[]`, qui dirait « aucun relecteur ») et en dosage `none`.
- **`refVerified`** (SKILL-46, sur chaque finding en disposition `corrigé`) : le `ref`
  existe-t-il dans la base d'objets du dépôt cible — `true` / `false` / `null`. Un commit
  rendu orphelin par `git rebase` survit dans la base d'objets (reflog) : `refVerified`
  peut donc valoir `true` sur un `ref` qui n'a **jamais été livré**.
- **`shaReachableFromBranch`** (SKILL-56, sur chaque finding en disposition `corrigé`) :
  le `ref` est-il **atteignable depuis `main`** du dépôt cible — `true` / `false` / `null`,
  jamais bloquant. La seconde question, distincte de `refVerified` : « ce `ref` a-t-il
  été **livré** ? ». Se lit toujours en combinaison avec `refVerified` :

  | `refVerified` | `shaReachableFromBranch` | Lecture |
  |---|---|---|
  | `true` | `true` | nominal — le `ref` désigne un commit livré |
  | `true` | `false` | le commit existe mais n'a pas été livré (réécrit par un rebase) |
  | `false` | `false` | SHA inventé ou mal recopié |

  ⛔ Ne couvre jamais `sha`/`shaVerified` (le `<sha_final>` principal) : ce champ est déjà
  relevé après le rebase de `/send`, donc atteignable par construction, et
  l'atteignabilité ne discrimine pas un `<sha_final>` emprunté au ticket voisin (le SHA du
  voisin est lui aussi ancêtre de `main`) — ce défaut-là reste ouvert, sans ticket
  aujourd'hui (specs/skill-56.md § Hors-scope).
- **`shaVerifiedReason` / `refVerifiedReason` / `shaReachableFromBranchReason`**
  (SKILL-103) : le motif du contrôle, présent **UNIQUEMENT** quand le champ mesuré qu'il
  accompagne vaut `false` — champ voisin du booléen, jamais une entrée `unmeasured` (ce
  registre reste celui des `null`, cf. bullet suivant). Un simple `false` recouvre des
  modes de défaillance disjoints ; le motif dit lequel : pour `shaVerified`, « SHA mal
  formé » (contrôle de format, git jamais interrogé) contre « SHA absent du dépôt »
  (`git rev-parse --verify` en échec) ; pour `refVerified`/`shaReachableFromBranch`, «
  finding `corrigé` sans `ref` », « `ref` mal formé », « `ref` absent du dépôt » et « pas
  ancêtre de `main` ». Absent quand le champ mesuré vaut `true` ou `null` — dans ces deux
  régimes, `refVerifiedReason`/`shaReachableFromBranchReason` ne survivent jamais dans
  l'enregistrement écrit (`null` : le motif migre vers `unmeasured` ; `true` : la clé,
  posée à `null` par l'écrivain, est retirée).
- **`unmeasured`** rend la règle « `null` + motif » **structurelle** au lieu de la
  disperser en champs de motif séparés : tout champ à `null` y a une entrée, et l'entrée
  porte le motif. Un `null` sans entrée est un bug. Un `false`, lui, n'y a JAMAIS
  d'entrée (SKILL-103) : c'est une valeur mesurée, pas une non-mesure — son motif vit
  dans le champ frère ci-dessus.
- **`prompt`** (longueur du prompt d'appel émis, et présence de chacune des sections
  attendues, via `EXPECTED_PROMPT_SECTIONS` du baseline) est l'observation qui rend la
  courbe de l'épic — 10k → 7k, section de tri disparue au 10ᵉ spawn — **mesurée au lieu
  d'inférée** (C12). ⚠️ C'est une observation de **forme**, pas un verdict de santé :
  après SKILL-25 les sections vivront dans `prompts/*.md` et seront légitimement absentes
  du prompt d'appel. Le champ enregistre ce qui a été émis, il ne le juge pas.
- **`shaVerified`** : contrôle mécanique bon marché contre le mode de défaillance déjà
  vécu du SHA retranscrit à 39 caractères (Étape 6.1 du skill). `true` / `false` / `null`.
  Un `false` recouvre deux modes disjoints — SHA mal formé (contrôle de format, git
  jamais interrogé) ou SHA absent du dépôt (`git rev-parse --verify` en échec) —
  distingués par `shaVerifiedReason` (SKILL-103, bullet ci-dessus).
- **`controls`** : ce que l'écrivain constate sur ce qu'on lui donne — jamais une raison
  de refuser d'écrire. `u` différent du nombre de findings, `r` inférieur à `u`, ou `r`
  différent de `u` en `light` (contraire à D6) sont **enregistrés comme faux**, pas
  corrigés et pas tus.
- **`tokensAtSpawn`** (SKILL-63) : mêmes compteurs que `tokens`, mêmes cinq champs, mais
  évalués à l'INSTANT du lancement retenu (`scope: "session-to-spawn"`, jamais
  `"session-to-date"` — deux instants, deux étiquettes) plutôt qu'à l'instant de
  l'écriture. **Compté dans le transcript**, jamais déclaré par l'orchestrateur — même
  tranchage que `spawnIndex` et `concurrentCycles`, dont ce champ est le compagnon exact
  (même lancement retenu : le dernier dont le ticket correspond).
  - **Borne INCLUSIVE** : les compteurs couvrent `messages[0..position]`, où `position` est
    le message qui porte le `tool_use` du lancement — ce message est la réponse dans
    laquelle l'orchestrateur a *décidé et émis* le lancement, son coût appartient à la
    préparation, pas à la conduite. Propriété visée : `tokens − tokensAtSpawn` est
    **strictement** ce qui s'est passé après que le lancement a été émis (gate de revue,
    `/send`), sans dépendre du cycle précédent — les deux valeurs sont dans le **même**
    enregistrement.
  - Trois cas rendent `null`, chacun avec son entrée dans `unmeasured` : aucun lancement
    pour ce ticket (même motif que `spawnIndex`), divergence entre `extractSpawns` et la
    passe locale de positions de lancement (garde-fou défensif, même motif que
    `concurrentCycles`), ou aucun bloc `usage` dans le préfixe qui précède le lancement
    (`aucun bloc usage avant le lancement`).
  - Un `tokens` mesuré et un `tokensAtSpawn` à `null` est un état **normal**, pas une
    incohérence : le second exige un lancement, le premier non. Les deux échecs ne se
    contaminent jamais l'un l'autre.
  - Les enregistrements écrits avant SKILL-63 (`schema: 1` ou `2`) n'ont pas ce champ et ne
    sont **jamais réécrits** rétroactivement : c'est le numéro de `schema`, pas une entrée
    `unmeasured`, qui distingue « ce champ n'existe pas dans ce format » de « ce champ n'a
    pas pu être mesuré ».
- **`concurrentCycles`** (SKILL-61) : les autres lancements d'implémenteur dont le delta de
  `tokens` (cumulatif, `scope: "session-to-date"`) a pu absorber une part du travail de ce
  cycle-ci, ou l'inverse — **compté dans le transcript**, jamais déclaré par
  l'orchestrateur (D2). Trois valeurs, la distinction est structurelle (même règle que
  `reviewed`/`r`/`u` en dosage `none`) :

  | Valeur | Ce que ça dit |
  |---|---|
  | `[]` | mesuré : aucun autre cycle n'était ouvert |
  | `[ {…} ]` | mesuré : ces cycles-là chevauchaient celui-ci |
  | `null` + entrée dans `unmeasured` | on n'a pas pu regarder (transcript illisible, ou lancement introuvable) |

  Chaque entrée porte `ticket` (peut être `null` si le lancement concurrent ne l'a pas
  laissé identifier) et `spawnIndex` (toujours connu), triée par `spawnIndex` croissant.
  Un lancement abandonné (jamais écrit) reste ouvert pour toujours et se déclare concurrent
  de tous les cycles suivants de la session — biais assumé, dans le sens sûr
  (sur-déclaration plutôt que sous-déclaration silencieuse).

### Nommage et emplacement du fichier

`cycles/<AAAA-MM>/<AAAA-MM-JJ>-<TICKET>-<8 premiers caractères de la session>-s<NN>.json`,
où `<NN>` est le `spawnIndex` sur deux chiffres, ou `xx` s'il est `null`. Exemple :
`cycles/2026-08/2026-08-19-SKILL-29-a334e39e-s03.json`.

Déterministe (donc testable), unique entre sessions parallèles, et rangé par mois pour
qu'un répertoire ne devienne pas illisible. Si le nom est déjà pris, un suffixe `-2`,
`-3`… est ajouté : **jamais d'écrasement**.

La date vient de l'argument de date, jamais de l'horloge — même règle que l'outil
backlog, « la date n'est jamais inventée ». Seul `writtenAt` (l'instant de l'écriture,
une observation) vient de l'horloge, injectable en test.

### Codes de sortie

| Code | Cas | Effet |
|---|---|---|
| `0` | écrit | chemin absolu sur stdout |
| `0` | **no-op** — `~/sdd-metrics` absent ou sans `.git` | motif sur stderr, rien d'écrit |
| `1` | argument requis manquant, ou valeur hors énuméré fermé | motif sur stderr, rien d'écrit |
| `1` | échec d'écriture (entrées/sorties) | motif sur stderr |

Un transcript introuvable ou illisible **ne fait jamais échouer** l'écrivain : il produit
des `null` avec motifs. L'absence de mesure est une mesure ; l'absence de fichier n'en
est pas une.

### Câblage dans `commands/sdd-run-ticket.md`

Ce ticket possède le skill (table de propriété de l'épic) — il n'y touche que pour son
câblage, rien d'autre :

1. **Nouvelle `## Étape 6.8 — Mesure (écrite, pas publiée)`**, après l'Étape 6.7
   (intégration, qui produit le SHA final) et avant l'Étape 7. Elle porte : la commande,
   sa liste **fermée** de substitutions, le fait que l'écrivain est **no-op** si le dépôt
   manque, et trois interdits — ⛔ ne pas écrire ce fichier à la main, ⛔ ne pas commiter
   dans `~/sdd-metrics`, ⛔ ne pas sauter l'étape en dosage `none`.
2. **Étape 6.2** : le raccourci du dosage `none` (« saute les Étapes 6.3 à 6.6, va
   directement à l'Étape 6.7 ») doit nommer **aussi** l'Étape 6.8, sans quoi les cycles
   `none` — ceux qui doivent justement produire un `reviewed: false` — seraient les seuls
   à ne rien enregistrer.
3. **Étape 7** : une ligne `Mesure :` dans le bloc de confirmation, portant le chemin
   écrit ou le motif de non-écriture. Le motif est **affiché**, jamais tu : un no-op
   silencieux est indiscernable d'une mesure oubliée.

Contraintes de forme du fichier, déjà verrouillées par `commands-shape-coherence.test.js`
et à respecter dans le même commit : aucun dollar suivi d'un chiffre (F1) ; le bloc de
commande reste valide pour `bash -n`, placeholders quotés, aucun placeholder nu en fin de
ligne (F2) ; **tout** placeholder utilisé est déclaré dans un paragraphe contenant le mot
« Substitutions », entre backticks simples, et n'y est pas déclaré s'il ne sert pas (F3).

## Portée

- **`tools/review-log/write.mjs`** — nouveau. Fonctions exportées :
  `parseArgs` · `parseFindingSpec` · `resolveMetricsRoot` · `resolveTranscript` ·
  `subagentReportedTokensByRole` (renommée de son nom d'AVANT SKILL-69) ·
  `collectTranscriptMetrics` · `verifySha` · `buildRecord` · `recordPath` ·
  `writeRecord` · `main`.
- **`__tests__/review-log-write-coherence.test.js`** — nouveau, un groupe par fonction exportée.
- **`__tests__/review-log-wiring-coherence.test.js`** — nouveau, tests de forme du câblage.
- **`__tests__/fixtures/review-log/`** — trois fixtures synthétiques ajoutées (voir
  Tests). Les fixtures existantes de SKILL-30 ne sont pas modifiées.
- **`commands/sdd-run-ticket.md`** — Étapes 6.8 (nouvelle), 6.2 (une phrase), 7 (une
  ligne). Rien d'autre.
- Aucune modification de `tools/review-log/baseline.mjs` : `write.mjs` l'**importe**.

## Hors-scope

- **Toute analyse** : agrégation, médianes, comparaison avant/après, avis sur l'utilité
  du `deep`. Ce ticket produit de la donnée, pas une conclusion.
- **La correction du total de sous-agents du baseline déjà commité** (son nom d'AVANT
  SKILL-69, défaut n° 3). Constat
  signalé dans « Problème » ; le corriger, c'est réécrire une mesure commitée — un autre
  ticket, une autre décision.
- **Le commit dans `~/sdd-metrics`** : ni l'écrivain ni l'orchestrateur ne commitent.
  L'utilisateur commite quand il veut, en lot.
- **Les cycles interrompus.** L'Étape 6.8 n'est atteinte que par un cycle qui va au bout ;
  un cycle arrêté à l'Étape 6.4 (« un relecteur a écrit ») ne produit pas de fichier. Ne
  pas fabriquer un enregistrement de cycle inachevé — ce serait un registre inventé, le
  défaut que tout ce dispositif combat.
- **Le texte intégral des findings** (D5) et le **nettoyage** des fichiers de mesures.
- **Le changement de nomenclature des agent-defs** et tout ce que D7 déclare intouchable.

## Tests

Sur **fixtures synthétiques** dans `__tests__/fixtures/review-log/` — jamais sur des
transcripts réels (hors dépôt, non reproductibles). Système de fichiers, horloge et home
sont **injectés**, jamais devinés : aucun test n'écrit dans un vrai `~/sdd-metrics`.

⚠️ Chaque assertion porte en commentaire la **mutation** qui doit la faire rougir —
convention D3 déjà en usage dans `impl-templates-coherence.test.js` et
`commands-shape-coherence.test.js`. Le rapport final liste les mutations réellement
appliquées et leur résultat.

### `parseArgs(argv)`

- Arguments complets → succès, chaque champ à sa place.
- Identifiant de ticket manquant → échec citant le flag.
- Date manquante → échec (la date n'est jamais inventée).
- Dosage hors de `{none, light, deep}` → échec citant la valeur reçue.
- `r` ou `u` non numérique → échec, **jamais** une coercition silencieuse en `0`.
- Flag inconnu → échec (aucune valeur inventée, même règle que l'outil backlog).
- `--finding` répété → un tableau dans l'ordre donné ; absent → tableau vide.
- Dosage `none` **sans** `r`/`u` → accepté (c'est le cas nominal).
- Dosage `light`/`deep` **sans** `r`/`u` → échec : là, l'absence est une omission.

### `parseFindingSpec(spec)` (amendée par SKILL-123 — grammaire à **six** champs)

- `"2|A,C|corrigé|bloquant|9f2c1ab|titre"` → `i` = 2, relecteurs `['A','C']`, disposition
  `corrigé`, sévérité `bloquant`, ref `9f2c1ab`, titre `titre`.
- **Titre contenant une barre verticale** → le titre est rendu **entier** (découpage sur
  les 5 premiers séparateurs seulement).
- `ref` vide → `null`, pas une chaîne vide. Sévérité vide → `null` de même : c'est un cas
  **légitime** (rapport sans le champ), jamais coercé en `mineur`.
- Disposition hors de `{corrigé, E1, E2, E3, écarté}` → échec citant la valeur.
- Sévérité **non vide** hors de `{bloquant, mineur}` → échec citant la valeur.
- `ref` **non vide** sur une disposition autre que `corrigé`/`E2` → échec : c'est ce qui
  ferme le dernier décalage silencieux de la grammaire.
- Un compte de champs autre que **6** → échec annonçant 6 champs (⛔ pas de
  rétro-tolérance : un appel à 5 champs échoue) ; `i` non numérique → échec.
- Un seul relecteur → `['A']`, jamais la chaîne `'A'`.

### `resolveMetricsRoot(homedir, deps)`

- `<home>/sdd-metrics` avec `.git` → racine rendue.
- Répertoire **absent** → `null` + motif, et **aucune création** : vérifié par l'absence
  d'appel de création de répertoire sur le double injecté.
- Présent mais **sans `.git`** → `null` + motif (un dossier homonyme n'est pas le dépôt
  de données).
- Chemin existant mais **fichier** → `null` + motif.
- Aucune variable d'environnement n'influence le résultat : le test pose trois noms de
  variables plausibles et vérifie que la racine rendue est **inchangée** — D11, « dérivé,
  jamais configuré ».

### `resolveTranscript(sessionId, projectsRoot, deps)`

- Un seul candidat `<projectsRoot>/<slug>/<sessionId>.jsonl` → chemin rendu.
- Session id vide ou absente → `null` + motif nommant la variable d'environnement.
- Aucun candidat → `null` + motif « transcript introuvable ».
- **Deux candidats** dans deux dossiers de projet → le plus récemment modifié, et le
  motif ne prétend pas qu'il n'y avait qu'un candidat.
- Racine des projets illisible → `null` + motif, jamais d'exception.
- Le slug de projet n'est **jamais recalculé** : une fixture pose le transcript sous un
  dossier au slug arbitraire (sans rapport avec un répertoire courant) et il est quand
  même trouvé.

### `subagentReportedTokensByRole(messages)` (renommée de son nom d'AVANT SKILL-69)

Le cœur du défaut n° 3 — chaque cas est une régression possible.

- Un résultat d'outil par relecteur → attribué à `sdd-reviewer` via l'identifiant d'appel.
- Une notification de tâche d'implémenteur → attribuée à `sdd-impl-<palier>` via son
  identifiant d'appel.
- **Trois notifications de la même tâche** portant `142793`, `142793`, `189711` →
  **`189711`**, jamais `475297`. Fixture dédiée
  (`background-cumulative-session.jsonl`), valeurs reprises d'un transcript réel.
- **Les notifications d'une même tâche portent des identifiants d'appel différents**
  (reprise par `SendMessage`) → dédupliquer par identifiant d'appel donnerait un total
  gonflé ; le test l'assert explicitement en comparant au total par identifiant de tâche.
- Occurrence sans identifiant exploitable → `unattributed`, jamais silencieusement
  rattachée au dernier rôle vu.
- Les deux formes textuelles connues sont reconnues : la forme balisée et la forme
  `subagent_tokens: N`.
- Session sans aucun `subagent_tokens` → tous les rôles à `0` **et** un total à `0` (ici
  `0` est juste : on a lu, il n'y avait rien).
- **Réconciliation** : la somme des rôles (`unattributed` compris) égale le total rendu —
  un rôle ne peut pas être perdu en route.

### `collectTranscriptMetrics({ raw, ticket })`

- Fixture à deux lancements de tickets différents → `spawnIndex` du ticket demandé, pas
  celui de l'autre.
- **Ticket lancé deux fois** → le **dernier** rang.
- Ticket **absent** du transcript → `spawnIndex: null` + entrée `unmeasured`, et les
  tokens restent mesurés (les deux informations sont indépendantes).
- Relecteurs et sous-agents ordinaires présents → n'incrémentent **pas** le rang.
- Tokens dédupliqués par `message.id` : la fixture `usage-duplication-session.jsonl`
  (SKILL-30) donne le total **non gonflé**.
- Contenu vide ou corrompu → tout à `null` avec motifs, **aucune exception**.
- `prompt.length` et `prompt.sections` repris d'`extractSpawns`, sans réinterprétation.

### `verifySha(repo, sha, run)`

- SHA de 40 caractères hexadécimaux présent dans le dépôt → vérifié `true`.
- SHA de 39 caractères (le mode de défaillance vécu) → vérifié `false` + motif, et le SHA
  reçu est conservé tel quel dans l'enregistrement.
- SHA bien formé mais **absent du dépôt** → vérifié `false` + motif.
- `git` indisponible ou en erreur → vérifié `null` + motif — « pas vérifié » n'est pas
  « faux ».

### `buildRecord(input)` — fonction **pure**, aucune entrée/sortie

- Dosage `deep` complet → enregistrement conforme au schéma, comparé **en entier**.
- Dosage `none` → `reviewed: false`, `reviewers: 0`, `findings: []`, `r`/`u` à `null`
  **avec** leurs entrées `unmeasured`. ⚠️ Assertion explicite : `r` n'est pas `0`.
- Dosage `light` avec `r` et `u` à `0` → `reviewed: true`, `r: 0`, `u: 0` — le cas jumeau
  du précédent, qui prouve que la distinction est portée.
- `u` différent du nombre de findings → `controls.uMatchesFindings: false`, et
  l'enregistrement est quand même produit.
- `r` inférieur à `u` → `controls.rAtLeastU: false`.
- Dosage `light` avec `r` différent de `u` (contraire à D6) →
  `controls.lightRequalsU: false` ; en `deep`, ce contrôle vaut `null` (sans objet).
- **Invariant général** : tout champ `null` de l'enregistrement a une entrée dans
  `unmeasured`, et réciproquement. Un test le vérifie **par balayage** de
  l'enregistrement, pas champ par champ.
- `writtenAt` vient de l'horloge injectée → sortie déterministe.

### `recordPath(record)`

- Cas nominal → `cycles/2026-08/2026-08-19-SKILL-29-a334e39e-s03.json`.
- `spawnIndex: null` → suffixe `-sxx`.
- Session id absente → un segment de remplacement stable, pas une chaîne vide (le nom
  reste parsable).
- Un ticket dont l'identifiant contient un caractère hostile au système de fichiers →
  assaini, et le test le nomme.

### `writeRecord(root, record, deps)`

- Cible inexistante → répertoires `cycles/<AAAA-MM>/` créés **sous la racine du dépôt
  uniquement**, et le chemin absolu est rendu.
- **Fichier déjà présent → jamais écrasé** : suffixe `-2`, puis `-3`. Le test vérifie que
  le contenu du premier fichier est **inchangé**.
- Échec d'écriture (double qui jette) → erreur remontée, aucun fichier partiel.
- Le JSON écrit se relit et est identique à l'enregistrement.

### `main(argv, deps)` — l'orchestrateur du script

- Chemin complet, dépôt présent → code `0`, chemin absolu sur stdout, fichier écrit.
- **Dépôt absent → code `0`**, motif sur stderr, **stdout vide**, aucune écriture. C'est
  le no-op de D11 : le cycle ne doit pas échouer parce que le dépôt de données manque.
- Argument requis manquant → code `1`, rien d'écrit.
- Transcript introuvable → code `0`, fichier **écrit** avec `spawnIndex` et tokens à
  `null` et motifs.
- Session id absente de l'environnement injecté → même comportement, motif explicite.
- Dosage `none` → un fichier est bel et bien écrit (le « Fini quand » de l'épic).
- ⛔ Aucun appel `git` mutant : le double d'exécution enregistre les commandes reçues, et
  le test assert qu'aucune n'est un `add`, `commit`, `init` ou `checkout`.

### Câblage — `__tests__/review-log-wiring-coherence.test.js`

Tests de forme sur `commands/sdd-run-ticket.md`, ancrés à la **section** concernée et non
au fichier entier (même stratégie que `commands-shape-coherence.test.js`) :

- Une section `## Étape 6.8` existe. ⚠️ Mutation : la supprimer.
- Elle nomme `tools/review-log/write.mjs`. ⚠️ Mutation : renommer le script sans mettre
  le skill à jour.
- Elle énonce le no-op « dépôt absent ». ⚠️ Mutation : retirer la phrase —
  l'orchestrateur croirait à une panne et s'arrêterait.
- Elle interdit d'écrire le fichier à la main **et** de commiter dans `~/sdd-metrics`.
  ⚠️ Mutation : retirer l'un des deux interdits.
- L'Étape 6.2 nomme l'Étape 6.8 dans son raccourci `none`. ⚠️ Mutation : revenir à « va
  directement à l'Étape 6.7 » — les cycles `none` cesseraient silencieusement d'être
  enregistrés, précisément ceux que l'épic exige d'enregistrer.
- Le bloc de confirmation de l'Étape 7 porte une ligne `Mesure :`. ⚠️ Mutation : la
  retirer — un no-op deviendrait invisible.

## Vérification

`npm test` **vert avant commit**, sur la suite entière — pas seulement les nouveaux
fichiers : ce ticket touche `commands/sdd-run-ticket.md`, donc
`commands-shape-coherence.test.js` (F1/F2/F3) et `sdd-reviewer-wiring-coherence.test.js` doivent
rester verts sans être modifiés. **Aucun test existant n'est réécrit par ce ticket** ; si
l'un rougit, c'est le câblage qui est fautif, pas le test (D8 : le `main` de
`claude-config` est un checkout live, un `npm test` rouge y est une panne).

⚠️ `claude-config` place ses worktrees **hors** de son arborescence et `node_modules/` y
est gitignoré : `npm install` est un préalable **explicite** dans le worktree, pas un
no-op (cf. `CLAUDE.md`, § environnement de test). Vérifier avant de présumer :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

Vérifications manuelles attendues dans le rapport final :

1. L'écrivain lancé **sans** `~/sdd-metrics` accessible (racine injectée sur un chemin
   inexistant) : code `0`, rien d'écrit, motif affiché.
2. L'écrivain lancé pour de vrai sur le cycle de ce ticket : le fichier apparaît sous
   `~/sdd-metrics/cycles/`, `git status` de `~/.claude` **inchangé**, et `git status` de
   `~/sdd-metrics` montre le fichier **non commité** (l'écrivain ne commite pas).
3. Les mutations D3 réellement appliquées aux tests de câblage, avec leur rouge constaté
   et le retour au vert.

Hors du commit de l'implémenteur, et donc à faire par l'orchestrateur après intégration
(même découplage que SKILL-30, qui a commité son baseline lui-même) : mettre à jour la
section « Schéma (pressenti — figé par le ticket "écrivain") » du `README.md` de
`~/sdd-metrics` pour qu'elle renvoie au schéma figé ici. ⛔ Aucun `backlog init` dans ce
dépôt.
