---
id: SKILL-121
title: Demarrage durable du collecteur de telemetrie OTEL : la mesure du cacheRead des sous-agents n a jamais ete captee
type: ticket
status: shipped
priority: must
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-12
---

# SKILL-121

## Problème

`baseline/NOTES.md` du dépôt `sdd-metrics` pose le trou lui-même, le 2026-08-25 :
le compteur `<usage><subagent_tokens>` **exclut le `cache_read` du sous-agent**, donc
`tokens.subagentReportedTokens` est un **plancher**, jamais une part — « Tout arbitrage
sur le dosage de la gate de revue (`deep` à 3 relecteurs vs `light` à 1) fondé sur ce
champ est fondé sur un dénominateur faux. »

La réponse était SKILL-78, la télémétrie OTEL. Constat du 2026-09-11 :

- le bloc `env` **est** posé dans `~/.claude/settings.json` — les dix clés, dont
  `CLAUDE_CODE_ENABLE_TELEMETRY=1` et l'endpoint `http://127.0.0.1:4318/v1/metrics` ;
- `~/sdd-metrics/telemetry/` **n'existe pas**. Le `ls -la` du dépôt ne rend que
  `.git`, `README.md`, `baseline/` et `cycles/`. Or ce sous-dossier est créé « au
  premier flush » (`tools/sdd-telemetry/collector.mjs`, § Localisation du puits) :
  son absence est la preuve qu'aucun flush n'a jamais eu lieu ;
- conséquence : sur les **226** fiches de cycle écrites entre le 2026-08-20 et le
  2026-09-11, **146** portent `subagentCacheReadTokens: null` avec pour motif « mesure
  produite par la télémétrie OTEL (SKILL-78) », et **80** — les plus anciennes, du
  2026-08-20 au 2026-08-26, antérieures à SKILL-69 — **ne portent pas le champ du
  tout**. ⚠️ Corrigé à la maturation : le ticket disait « les 226 portent toutes
  `null` ». Moyen de constater :
  `cd ~/sdd-metrics && find cycles -type f -name '*.json' | wc -l` puis
  `grep -l subagentCacheReadTokens $(find cycles -type f -name '*.json') | wc -l`.
  Deux **formes** de fiche, donc, et non une : ce qui compte pour le ticket de jointure
  à venir (§ D6).

Le trou nommé le 25 août est donc encore ouvert 17 jours plus tard, et il bloque la
seule décision qu'on ne peut pas prendre à l'intuition : combien de relecteurs.

## Décision

> ⚠️ **Supersédé par SKILL-156** — la prémisse fondatrice du dispositif OTEL (SKILL-78) est périmée : les transcripts portent le `cacheRead` des sous-agents et remontent deux mois plus loin ; l'appareillage démonté, y compris ce démarrage durable, données gardées.

### D1 — Le démarrage est une tâche planifiée Windows au **logon**, pas un hook

SKILL-78 § D1 a écarté l'auto-lancement, avec ses motifs : « un démon spawné **à chaque
session** est un piège (processus orphelins, ports pris, arrêts silencieux) ». Ce
ticket **supersède cette clause, et seulement elle**, en la bornant :

- ce qui reste **proscrit** : le démarrage **par session Claude** — hook `SessionStart`,
  lancement par un skill, spawn depuis `/sdd-run-ticket`. `~/.claude/settings.json` ne
  porte aujourd'hui **aucune** clé `hooks` (constat : `grep -n '"hooks"'
  ~/.claude/settings.json` → rien), et ce ticket n'en introduit pas ;
- ce qui devient **permis** : un démarrage **par ouverture de session Windows**, donc
  **un** processus par poste, indépendant du nombre de sessions Claude.

Les trois peurs de SKILL-78 § D1, et ce qui les ferme **réellement** :

| Peur de D1 | Ce qui la ferme ici |
|---|---|
| processus orphelins | déclencheur `ONLOGON` + `LogonType: InteractiveToken` : un processus, attaché à la session Windows interactive. Et `uninstall` **arrête** la tâche avant de la supprimer (§ Portée) |
| ports pris | ⚠️ `COLLECTOR.lock` protège le **puits**, pas le **port** : `acquireLock` ne connaît que `<puits>/COLLECTOR.lock`. Un tiers qui tient déjà `127.0.0.1:4318` fait échouer `server.listen`, verrou pris ou non. C'est le **constat nº 2 de D3** (une connexion TCP réelle) qui ferme cette peur, pas le verrou |
| arrêts silencieux | **c'est l'objet de D3**, et c'est le point où ce ticket se joue : sans témoin, il refermerait le trou exactement comme SKILL-78 l'a refermé — en apparence |

⚠️ **Deux** bandeaux de supersession sont à poser dans `specs/skill-78.md` : en tête de
§ D1, et en tête de § Portée, dont la ligne « il se lance à la main (D1) » devient fausse
elle aussi. Ils relèvent de la portée conventionnelle (`rules/maturation.md`, cas
fondateur) : ils ne figurent donc pas au § Portée ci-dessous. ⛔ **Ils sont déjà posés
par la maturation** et arrivent dans le commit `chore(backlog): mature SKILL-121` :
l'implémenteur **ne les repose pas** — les reposer produirait un doublon, ou un conflit
de `merge --ff-only` au `/send`.

### D2 — L'installateur est un module du dépôt, pas une commande à recopier

Une ligne `schtasks` collée dans un `.md` est exactement ce qui vient d'échouer : elle
n'est lancée qu'une fois, par quelqu'un, un jour. Le geste vit donc dans
`tools/sdd-telemetry/autostart.mjs`, verbes `install` / `uninstall` / `status`.

⛔ **La tâche se crée par `/XML`, jamais par les drapeaux de `/Create`.** Trois réglages
obligatoires (D5) ne sont exprimables par **aucun** drapeau de `schtasks /Create` — la
sortie de `schtasks /Create /?` n'expose que `/ET`, `/DU`, `/K`, qui *raccourcissent* la
durée. Le XML les porte tous les trois, et il supprime du même coup le champ de mines de
quoting de `/TR` : `<Command>` et `<Arguments>` sont deux éléments distincts.

Deux conséquences de forme :

- la **composition** du XML et des tableaux d'arguments est **pure** : c'est ce que les
  tests couvrent. L'**exécution** (`schtasks`) passe par un lanceur injecté (`deps.run`),
  jamais par un vrai appel au Planificateur dans les tests ;
- `autostart.mjs` a le droit d'importer `node:child_process` et `node:net`.
  ⛔ **`collector.mjs` et `read.mjs` ne l'ont toujours pas** : leur garde
  (`__tests__/sdd-telemetry-coherence.test.js`, « aucun lanceur de processus : ni
  import, ni appel ») est scopée en dur à ces deux chemins (ligne 233) et **reste verte
  sans retouche** — c'est une des raisons de livrer un troisième module plutôt que
  d'ajouter un drapeau au collecteur.

### D3 — Le témoin : `autostart.mjs status`, **cinq** constats, exit non nul dès qu'un est rouge

1. **La tâche existe, et elle pointe le bon script.** `schtasks /Query /TN <nom>` sort
   **0** si elle existe, **1** sinon. ⚠️ Le prédicat est le **code de sortie**, jamais le
   texte : la sortie est localisée (sur ce poste, « Erreur : Le fichier spécifié est
   introuvable. »). Et le constat ne s'arrête pas là : `schtasks /Query /TN <nom> /XML`
   doit contenir le chemin **live** de `collector.mjs` (D5). Une tâche qui pointe un
   worktree effacé existe toujours et ne lance plus rien.
2. **Quelque chose écoute.** Une connexion TCP sur `127.0.0.1:<port>` aboutit
   (`node:net`, fermée aussitôt). ⛔ **C'est le seul constat non falsifiable du lot**, et
   il remplace le `pid` comme preuve de vie : Windows recycle les pid, donc
   `process.kill(pid, 0)` rend vrai sur un `chrome.exe` qui a hérité du numéro. Le
   verrou reste **lu et rapporté** (pid, date), jamais tenu pour une preuve.
3. **La télémétrie est configurée.** Réutilise `readLiveSettings` et
   `checkTelemetrySettings` de `collector.mjs`. ⛔ Le prédicat est
   **`check.configured === true` ET `check.violations` vide** — pas les seules
   `violations` : `checkTelemetrySettings` rend `violations: []` quand la télémétrie est
   *éteinte*, parce que ses contrôles sont eux-mêmes gardés par `configured`. Ne rien
   recoder de ce contrôle : c'est lui qui tient le couplage `OTEL_LOGS_EXPORTER=none`.
4. **L'endpoint déclaré pointe le collecteur.** `OTEL_EXPORTER_OTLP_METRICS_ENDPOINT` de
   `settings.json` est comparé à l'hôte et au port réellement servis.
   ⚠️ `checkTelemetrySettings` **ne valide ni l'exporteur, ni le protocole, ni
   l'endpoint** (vérifié, `collector.mjs:661`) : sans ce constat-ci, un endpoint dérivé
   sur `:4319` laisse le témoin tout vert et la captation à zéro. Ce n'est pas un
   recodage du contrôle nº 3 — c'est une comparaison que personne ne fait.
5. **Le puits porte au moins un instantané de session.** Au moins un fichier sous
   `~/sdd-metrics/telemetry/` qui n'est **aucune** des constantes internes de
   `collector.mjs` — `ACTIVATION_FILE`, `LOCK_FILE`, `DIAGNOSTICS_FILE`,
   **`UNATTRIBUTED_FILE`** — ni `LOG_FILE`, ni un `.tmp` de `writeJson`. ⛔ La liste se
   **dérive des constantes importées**, jamais recopiée en prose : `~unattributed.json`
   avait été oublié, et un puits qui ne contient que lui n'a mesuré **aucune** session.
   La date rapportée est le `lastSeen` du **contenu** du plus récent instantané, pas son
   `mtime` — `loadSnapshots`/`writeSnapshots` réécrivent les fichiers au redémarrage du
   collecteur, ce qui rafraîchit tous les `mtime` d'un coup.

Exit **0** si les cinq sont verts, **1** sinon. Sortie : `{ ok, checks: [{ name, ok,
reason }], lastSeenAt }`.

⛔ **Aucun seuil de fraîcheur.** Un « dernier instantané de moins de N heures » rendrait
rouge un poste simplement inactif, et le N serait une valeur inventée. `status`
**imprime** `lastSeenAt` ; il ne le juge pas. C'est précisément parce que le constat
nº 5 est, seul, un **loquet vert permanent** que le constat nº 2 existe : la vivacité se
prouve par la socket, pas par la fraîcheur d'un fichier.

### D4 — Le témoin est câblé dans `/send`, best-effort, **et il remonte**

> ⚠️ **Supersédé par SKILL-127** : le motif ci-dessous (« plus du double du plafond de
> 800 du `CLAUDE.md` global ») n'a plus d'appui — SKILL-127 retire tout seuil chiffré de
> cette règle. La décision — écrire dans `/send` plutôt que dans `/sdd-run-ticket` — ne
> bouge pas : le fichier reste à 111 578 octets, et la collision avec SKILL-122 subsiste.

Un témoin que personne ne lit n'est pas un témoin. `commands/send.md` gagne une
**Étape 4.8**, calquée sur l'Étape 4.7 (SKILL-55) : gardée par la présence du fichier,
et **incapable de faire échouer `/send`**.

⛔ Mais le `|| true` n'est pas la fin de l'histoire : `/send` § Étape 5 énumère
**exhaustivement** ses messages de confirmation, et aucun ne parle de télémétrie. Un
`status` rouge absorbé par le `|| true` et noyé dans un log d'outil, c'est le défaut que
D4 prétend fermer. La prescription est donc en deux temps : l'appel est tolérant, **et**
l'Étape 5 gagne une ligne à afficher quand `status` est sorti non nul, nommant le
constat rouge.

Pourquoi `/send` et pas `/sdd-run-ticket` : `commands/sdd-run-ticket.md` fait **1 867
lignes** (constat : `wc -l commands/sdd-run-ticket.md`), soit plus du double du plafond
de 800 du `CLAUDE.md` global, dont la règle est « découper **avant** d'y ajouter ». Ce
motif tient **seul**, sur un fait mesurable du dépôt, et ne dépend d'aucun arbitrage de
SKILL-122 — dont les quatre sections sont encore au placeholder de scaffold au moment
d'écrire ceci.
⚠️ Contrepartie assumée : `/send` tourne une fois par livraison, `/sdd-run-ticket` à
chaque cycle. Le témoin est donc moins fréquent qu'il pourrait l'être ; c'est le prix de
ne pas écrire dans un fichier au-delà de son plafond, et la question se rouvre une fois
SKILL-122 livré.

### D5 — Le contrat de la tâche : trois réglages, un shell, un chemin **live**

- **`ExecutionTimeLimit` = `PT0S`.** Le défaut de `schtasks` est `PT72H` (constat : 72
  tâches de ce poste le portent). Un collecteur tué au bout de 72 h rouvrirait le trou
  exactement comme aujourd'hui, et le témoin serait rouge sur le constat nº 2 — trois
  jours trop tard.
- **`DisallowStartIfOnBatteries` = `false` et `StopIfGoingOnBatteries` = `false`.** Les
  deux valent `true` par défaut. Sur un portable : la tâche ne démarre pas au logon sur
  batterie, et le collecteur est **tué** au débranchement en cours de journée.
- **La commande passe par `cmd.exe /c`.** ⛔ Une action `Exec` du Planificateur n'est
  **pas** lancée par un shell : `>` et `2>&1` arriveraient à `node.exe` comme des
  **argv littéraux**, et `parseArgs` de `collector.mjs` refuserait le positionnel superflu
  (exit 1) — aucun journal, aucun collecteur, et rien pour le dire.
- **Le journal est tronqué au démarrage (`>`), pas ajouté (`>>`).** Un logon par jour, un
  collecteur par logon : le journal décrit le run courant. C'est ce qui borne sa taille
  sans inventer de rotation, dans un dépôt git où rien ne l'ignore.
- **Le chemin de `collector.mjs` se dérive de `os.homedir()`**, donc du checkout live
  `~/.claude`, ⛔ **jamais de `import.meta.url`**. `install` sera lancé depuis un worktree
  (`~/claude-config-wt/…`) : une tâche enregistrée contre un chemin de worktree survit à
  sa suppression par `/worktree-clean`, reste visible au constat nº 1 et ne lance plus
  rien — le trou du ticket, rendu invisible par son propre témoin. C'est le constat nº 1
  (comparaison au XML) qui garde cette clause.

### D6 — `install` crée le puits, refuse quand le dépôt manque, et ne ment pas sur le passé

`install` crée `~/sdd-metrics/telemetry/` (un dossier de **données** dans un dépôt qui
existe déjà — c'est exactement ce que `startCollector` fait), et **refuse** (exit 1 +
motif) si `~/sdd-metrics` est absent ou sans `.git`. ⛔ Ni le dépôt ni son `.git` ne sont
créés : le principe 2 de `collector.mjs` est inchangé.

⚠️ **Limite nommée, pas masquée** : la temporalité est `delta`. Les sessions Claude
**déjà ouvertes** au moment de l'`install` ont émis leurs premiers deltas dans le vide ;
`read.mjs` les estampillera `captured` avec un total **amputé**, puisque `readSession`
rend `STATE_CAPTURED` dès qu'un instantané existe. C'est « un chiffre plausible et
faux ». Ce ticket ne le corrige pas (ce serait toucher `read.mjs` et sa machine à états)
mais il en tire une conséquence opératoire : **le constat nº 5 du § Vérification se joue
sur une session ouverte APRÈS l'install**, jamais sur la session courante.

### D7 — Ce ticket ne touche toujours pas la fiche de cycle

`subagentCacheReadTokens` / `subagentCacheCreateTokens` **restent `null`** là où ils
existent, avec leurs entrées `unmeasured`. SKILL-78 § D7 le motive (bump de `schema` →
`400` chez `personal-hub` → lot avalé par `sdd-push` → perte de données), et rien ici ne
change cet ordre de livraison. Ce ticket livre la **captation**, pas sa jointure.

## Portée

### `tools/sdd-telemetry/autostart.mjs` — fichier neuf

Constantes : `TASK_NAME` (`sdd-telemetry-collector`, créée à la racine du
Planificateur — `/TN` la désigne donc sans chemin), `LOG_FILE`
(`collector.log`, dans le puits, aux côtés de `COLLECTOR.lock`).

Fonctions **pures** :

- `resolveCollectorScript(homedir)` → `<homedir>/.claude/tools/sdd-telemetry/collector.mjs`.
  ⛔ Jamais `import.meta.url` (D5) ;
- `resolveNodeBinary()` → `process.execPath` ;
- `buildTaskXml({ nodeBin, script, logFile })` → le XML de la tâche : déclencheur
  `LogonTrigger`, `Principal.LogonType = InteractiveToken`,
  `Settings.ExecutionTimeLimit = PT0S`, `DisallowStartIfOnBatteries = false`,
  `StopIfGoingOnBatteries = false`, et une action `Exec` dont `Command` vaut `cmd.exe`
  et `Arguments` porte `/c` + le binaire node + le script + `> <journal> 2>&1` (D5) ;
- `buildCreateArgs({ taskName, xmlFile })`, `buildQueryArgs(taskName)`,
  `buildQueryXmlArgs(taskName)`, `buildRunArgs(taskName)`, `buildEndArgs(taskName)`,
  `buildDeleteArgs(taskName)` → tableaux d'arguments. ⚠️ `buildDeleteArgs` porte `/F` :
  sans lui, `schtasks /Delete` demande `Y/N` sur stdin et pend en non-interactif ;
- `endpointMatches(settings, host, port)` → l'endpoint déclaré vise-t-il ce collecteur
  (constat nº 4).

Fonctions à **I/O**, toutes à travers `deps` :

- `taskInstalled(deps)` → `{ ok, reason, xml }` : `/Query`, puis `/Query /XML` ;
- `taskTargetsScript(xml, script)` → le XML enregistré contient-il le chemin live ;
- `collectorListening(host, port, deps)` → connexion TCP, refermée aussitôt ;
- `readLock(root, deps)` → `{ pid, port, since }` ou `null` + motif, **rapporté, jamais
  tenu pour une preuve de vie** ;
- `lastSnapshotSeenAt(root, deps)` → le `lastSeen` du contenu du plus récent instantané
  de session, ou `null` ;
- `status(homedir, deps)` → `{ ok, checks, lastSeenAt }` (**asynchrone** : le constat
  nº 2 ouvre une socket) ;
- `install(homedir, deps)`, `uninstall(homedir, deps)` ;
- `parseArgs(argv)`, `main(argv, deps)`.

**Contrat du lanceur injecté.** `deps.run(cmd, args)` rend
`{ status, stdout, stderr, error }` : `status` est le code de sortie, ou **`null` avec
`error` renseigné** quand le processus n'a pas pu être lancé (`ENOENT` — le cas d'une
plateforme sans `schtasks`). ⛔ Ne pas lire `status` sans avoir écarté ce cas : `undefined
=== 0` est faux par accident, pas par prédicat. ⛔ Ne pas toucher
`tools/review-log/write.mjs` pour y exporter son `defaultRun` : hors portée, et SKILL-78
§ Portée le déclare intouchable.

**Séquences des deux verbes mutants** :

- `install` : refus si plateforme ≠ `win32` ; refus si `~/sdd-metrics` absent ou sans
  `.git` (D6) ; crée `telemetry/` (idempotent) ; écrit le XML dans un fichier temporaire ;
  `/Create /XML /F` — ⛔ **code vérifié : non nul ⇒ exit 1 et pas de `/Run`** ; puis
  `/Run`, code vérifié. Rejouable : `/F` remplace, il ne duplique pas.
- `uninstall` : refus si plateforme ≠ `win32` ; `/Query` d'abord — absente ⇒ **exit 0**
  en le disant, c'est le seul moyen de distinguer « absente » de « pas supprimée » sans
  lire un texte localisé ; présente ⇒ `/End` (le processus lancé par la tâche meurt, la
  peur « orphelins » de D1 reste fermée) **puis** `/Delete /F`, chaque code vérifié.
  ⛔ `uninstall` ne touche **jamais** au puits : les instantanés captés survivent.

**Branches à couvrir, chacune avec son motif** :

| Branche | Comportement |
|---|---|
| plateforme ≠ `win32` | `install` / `uninstall` refusent (exit 1, aucun appel au lanceur). `status` reste utile : constat nº 1 rouge avec ce motif |
| `schtasks` introuvable (`status: null`, `error`) | rouge avec le motif du lanceur, jamais une exception |
| `~/sdd-metrics` absent ou sans `.git` | `install` refuse (D6) ; `status` rouge, motif de `resolveTelemetryRoot` |
| `~/sdd-metrics` présent mais `telemetry/` **absent** | c'est l'état du poste aujourd'hui : `status` rouge avec motif, ⛔ **pas un `ENOENT` de `readdirSync`** |
| `settings.json` illisible | constat nº 3 rouge, motif de `readLiveSettings` |
| télémétrie éteinte (`configured: false`, `violations: []`) | constat nº 3 **rouge** (D3) |
| endpoint sur un autre port / hôte | constat nº 4 rouge |
| rien n'écoute sur le port | constat nº 2 rouge, même si le verrou est là et son pid vivant |
| `COLLECTOR.lock` absent, illisible, ou pid mort | **rapporté** dans le motif du constat nº 2, jamais prédicat à lui seul |
| puits ne contenant que des fichiers internes (dont `~unattributed.json`) | constat nº 5 rouge |

### `tools/sdd-telemetry/collector.mjs` — l'en-tête seulement, aucune ligne de code

Le bloc `// Lancement (D1 : le collecteur ne démarre JAMAIS tout seul)` (lignes 55-68)
affirme le contraire de ce que ce ticket livre. Il est amendé pour dire ce qui est vrai
après SKILL-121 : démarrage par tâche planifiée au logon, `autostart.mjs` comme porte
d'entrée, lancement à la main conservé comme voie manuelle.

⛔ `SETTINGS_ENV_BLOCK`, `checkTelemetrySettings`, `parseArgs`, `main` et le corps du
serveur ne sont **pas** touchés — la garde « aucun lanceur de processus » doit rester
verte **sans retouche**, et c'est le signal qu'aucune ligne de code n'a bougé.

### `commands/send.md` — Étape 4.8 neuve, et une ligne à l'Étape 5

Titre de niveau `###`, comme les Étapes 4.5, 4.6 et 4.7 — l'assertion de câblage y est
ancrée. Même forme gardée que l'Étape 4.7 :

```bash
TOOL="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd-telemetry','autostart.mjs'))")"
[ -f "$TOOL" ] && node "$TOOL" status || true
```

Et, à l'**Étape 5**, une ligne supplémentaire à afficher **quand et seulement quand**
`status` est sorti non nul, nommant le constat rouge (D4).

### `__tests__/telemetry-autostart-coherence.test.js` — fichier neuf

Nommé d'après son **sujet**, jamais d'après le ticket. ⛔ Ne rien ajouter à
`__tests__/sdd-telemetry-coherence.test.js` (il garde SKILL-78/87) ni à
`__tests__/skill-size-ceiling-coherence.test.js` (réservé aux plafonds de taille).

⚠️ Le helper `bashBlockContaining` de `__tests__/sdd-push-wiring-coherence.test.js` —
celui qui porte le finding nº 8 de la gate SKILL-55 — est **local et non exporté**, et ce
ticket n'a pas le droit de toucher ce fichier. Le geste attendu est de le **remonter**
dans `__tests__/helpers/prompt-blocks.js` et de le faire consommer par les **deux**
tests, ⛔ jamais de le recopier : une copie homonyme qui diverge est exactement ce que la
politique de SKILL-88 proscrit. Faire bouger `sdd-push-wiring-coherence.test.js` pour
cela est **permis et attendu** — c'est le seul geste qui déroge au « ne rien ajouter »
ci-dessus, et il n'ajoute aucune assertion.

## Hors-scope

- **Remplir `subagentCacheReadTokens` dans la fiche de cycle** — D7, et SKILL-78 § D7
  pour le motif complet. C'est un ticket suivant, précédé de son ticket `SDD-NN`
  d'acceptation du `schema` alors courant. ⚠️ Il aura **deux formes de fiche** à traiter
  (§ Problème), pas une.
- **Redresser le `captured` amputé** des sessions déjà ouvertes au moment de l'install
  (D6). Toucher la machine à états de `read.mjs` est un ticket à soi.
- **Arbitrer le dosage de la gate** (« 2 relecteurs au lieu de 3 »). C'est ce que la
  mesure instruira une fois qu'elle coule ; ce ticket ne livre que la captation.
- **Reconstruire le passé.** La télémétrie reste **go-forward** : les fiches déjà
  écrites ne sont pas réécrites.
- **Le poste multi-utilisateur.** Deux sessions Windows ouvertes (changement rapide
  d'utilisateur) = deux tâches `ONLOGON`, deux homes, deux puits — mais **un seul** port
  4318 : le second collecteur meurt sur le bind, et son témoin est rouge sur le constat
  nº 2. Comportement correct et lisible, non traité au-delà.
- **Un `.gitignore` dans `~/sdd-metrics`.** Le journal et les instantanés y sont non
  suivis, comme `cycles/` l'est déjà (constat : `cd ~/sdd-metrics && git ls-files` rend
  4 chemins, `git status --porcelain` rend `?? cycles/`). Poser un `.gitignore` est une
  mutation d'un **troisième** dépôt, qu'aucun ticket ne porte. La taille du journal,
  elle, est bornée par la troncature au démarrage (D5) — ce n'est donc pas un report.
- **La ventilation impl / revue par rôle.** `agent.name` vaut `custom` pour tout agent
  défini par l'utilisateur, et `sdd-reviewer` comme `sdd-impl-high` sont à `effort:
  high` : c'est l'escalade résiduelle de SKILL-78 (§ Escalades, E1 finding 3).
- **Un hook de session Claude Code**, sous quelque forme que ce soit — D1.

## Tests

Dans `__tests__/telemetry-autostart-coherence.test.js`, sur des **doubles injectés**
(`deps.run`, `deps.fs`, `deps.platform`, `deps.connect`, `deps.homedir`) — ⛔ jamais un
appel réel à `schtasks`, jamais une socket réelle, jamais une écriture dans le vrai
`~/sdd-metrics`. Convention du dépôt : **chaque `it` porte en commentaire la
mutation-témoin qui doit le faire rougir**.

**Composition (fonctions pures)**

- `buildTaskXml` : contient `<ExecutionTimeLimit>PT0S</ExecutionTimeLimit>`,
  `<DisallowStartIfOnBatteries>false</…>`, `<StopIfGoingOnBatteries>false</…>`,
  `<LogonType>InteractiveToken</LogonType>`, un `LogonTrigger`, `<Command>cmd.exe</Command>`,
  et des `<Arguments>` portant `/c`, le binaire node, le script, `>` le journal et `2>&1`.
  ⚠️ Un cas avec un `nodeBin` **et** un `homedir` portant un espace
  (`C:\Program Files\nodejs\node.exe` est le cas réel de ce poste : `node -e
  "console.log(process.execPath)"`). ⚠️ Un cas où un chemin porte `&` ou `<` :
  l'échappement XML doit tenir.
  ⛔ Mutations-témoins exigées : passer `ExecutionTimeLimit` à `PT72H` → rouge ; retirer
  le `cmd.exe /c` → rouge ; passer `>` en `>>` → rouge.
- `buildCreateArgs` / `buildQueryArgs` / `buildQueryXmlArgs` / `buildRunArgs` /
  `buildEndArgs` / `buildDeleteArgs` : forme, et le nom de tâche vient de `TASK_NAME`,
  pas d'un littéral recopié. ⛔ `buildDeleteArgs` porte `/F` (mutation : le retirer →
  rouge).
- `resolveCollectorScript` : rend un chemin sous le `homedir` **passé**, et ⛔ **ne
  contient pas** de segment de worktree — un cas avec `homedir` factice le prouve.
  ⚠️ C'est ce test qui remplace l'assertion tautologique « `resolveNodeBinary` rend
  `process.execPath` », qu'aucune mutation ne pourrait faire rougir.
- `endpointMatches` : vert sur `http://127.0.0.1:4318/v1/metrics` ; rouge sur un autre
  port, un autre hôte, un endpoint absent, un endpoint non parsable.

**Les cinq constats de D3**

- `taskInstalled` : `status: 0` → vert ; `status: 1` → rouge ; ⚠️ `status: 0` avec une
  **sortie localisée** (« Le fichier spécifié est introuvable. ») → **vert** (le prédicat
  est le code, pas le texte) ; `status: null` + `error` → rouge avec le motif du lanceur,
  ⛔ jamais une exception.
- `taskTargetsScript` : vert quand le XML porte le chemin live ; **rouge** quand il porte
  un chemin de worktree (`claude-config-wt`) — c'est le mode de panne de D5.
- `collectorListening` : connexion acceptée → vert ; `ECONNREFUSED` → rouge ; délai
  dépassé → rouge avec motif. ⛔ La socket est refermée dans tous les cas (un test l'exige
  sur le double).
- `readLock` : verrou absent, JSON cassé, pid mort, pid vivant — quatre cas, et dans
  **aucun** d'eux `readLock` ne décide seul de la couleur du constat nº 2.
- Constat nº 3 : `configured: true` + `violations: []` → vert ;
  ⛔ **`configured: false` + `violations: []` → rouge** (mutation-témoin : ne brancher que
  sur `violations` → ce test rougit) ; `violations` non vide → rouge, motifs remontés ;
  `settings.json` illisible → rouge avec le motif de `readLiveSettings`.
- `lastSnapshotSeenAt` : `null` sur puits vide ; ⛔ **`null` sur un puits ne contenant que
  `ACTIVATED.json`, `COLLECTOR.lock`, `~diagnostics.json`, `~unattributed.json`,
  `collector.log` et un `.tmp`** (mutation : retirer `~unattributed.json` de l'exclusion →
  rouge) ; rend le `lastSeen` du **contenu** du plus récent, et ⚠️ un cas où les `mtime`
  sont tous frais mais les `lastSeen` anciens le prouve.

**`status`**

- cinq verts → `ok: true`, exit 0, `lastSeenAt` renseigné ;
- un cas **par constat rouge** → `ok: false`, exit 1, motif du constat présent en sortie ;
- ⛔ **aucun seuil de fraîcheur** : `lastSeenAt` vieux de trois semaines, tout le reste
  vert → `ok: true` (mutation : réintroduire un seuil → rouge) ;
- `platform` ≠ `win32` → `ok: false`, constat nº 1 rouge avec ce motif, ⛔ et `status`
  **rend quand même** les quatre autres constats ;
- `~/sdd-metrics` absent → `ok: false`, motif de `resolveTelemetryRoot`, exit 1 ;
- `~/sdd-metrics` présent, `telemetry/` absent → `ok: false` avec motif, ⛔ **pas
  d'exception**.

**`install` / `uninstall`**

- `install`, `~/sdd-metrics` absent ou sans `.git` → exit 1, ⛔ **et l'espion du lanceur
  n'est jamais appelé** ;
- `install`, plateforme ≠ `win32` → exit 1, aucun appel au lanceur ;
- `install` nominal → crée `telemetry/`, écrit le XML, appelle `/Create` **puis** `/Run`,
  dans cet ordre ;
- `install`, `telemetry/` existe déjà → pas d'erreur (idempotent) ;
- ⛔ `install`, `/Create` rend un code non nul → **exit 1, et `/Run` n'est jamais appelé**
  (mutation : ignorer le code de `/Create` → rouge) ;
- `install`, `/Run` rend un code non nul → exit 1 avec motif ;
- `uninstall`, tâche absente (`/Query` → 1) → **exit 0**, et ⛔ ni `/End` ni `/Delete`
  appelés ;
- `uninstall`, tâche présente → `/End` **puis** `/Delete /F`, dans cet ordre ;
- ⛔ `uninstall`, `/Delete` rend un code non nul → **exit 1** (mutation : ignorer le code
  → rouge) ;
- ⛔ `uninstall` n'écrit ni ne supprime **rien** sous `telemetry/` (l'espion `fs` le
  prouve).

**CLI (invariant du dépôt)**

- verbe inconnu, verbe manquant, positionnel superflu, drapeau inconnu, drapeau valué
  sans valeur → exit 1 avec motif. ⛔ Jamais de valeur inventée ni de token avalé en
  silence.

**Cohérence — les clauses qui mentiraient sans garde**

- `tools/sdd-telemetry/collector.mjs` ne contient **plus** « ne démarre JAMAIS tout
  seul » ni « Ni hook, ni auto-lancement » (mutation : restaurer l'en-tête d'origine →
  rouge). Aucun test ne gardait cette prose : c'est pourquoi elle pouvait affirmer le
  contraire du système.
- `specs/skill-78.md` porte un bandeau `Supersédé par SKILL-121` en tête de § D1 **et**
  en tête de § Portée — les deux sections qui affirment le lancement manuel (mutation :
  retirer l'un des deux → rouge). ⚠️ C'est la garde qui manquait à SKILL-81.
- **Câblage de D4**, via le helper remonté dans `__tests__/helpers/prompt-blocks.js` : la
  section `### Étape 4.8` de `commands/send.md` contient un bloc ```bash qui nomme
  `autostart.mjs` et le verbe `status`, gardé (`[ -f "$TOOL" ]`) et tolérant (`|| true`).
  Mutations : retirer le `|| true` → rouge ; passer le titre en `##` → rouge.
- **Remontée à l'utilisateur** : la section `## Étape 5` de `commands/send.md` nomme
  `status` et le cas « sorti non nul » (mutation : retirer cette ligne → rouge). ⛔ Sans
  cette assertion, D4 livre un témoin que personne ne lit.
- **Aucun octet NUL** dans les fichiers livrés par ce ticket, **fichier de test
  compris** — la garde se balaie elle-même (convention de
  `__tests__/sdd-telemetry-coherence.test.js`).

## Vérification

### Phase 1 — dans le worktree, par l'implémenteur

**Étape 0.5 — environnement (préalable, pas un no-op).** Les worktrees de
`claude-config` vivent en `<home>/claude-config-wt/<nom>`, **hors** de l'arborescence du
dépôt, et `node_modules/` y est gitignoré (constat : `cd ~/.claude && git check-ignore -v
node_modules` → `.gitignore:40`). Constater avant d'installer :

```bash
cd "$HOME/claude-config-wt/skill-121" && node -e "console.log(require.resolve('vitest/package.json'))"
```

Échec → `npm install` dans **ce** worktree avant tout `npm test`.

```bash
cd "$HOME/claude-config-wt/skill-121" && npm test
```

Doit être **intégralement verte**, y compris `__tests__/sdd-telemetry-coherence.test.js`
et `__tests__/sdd-push-wiring-coherence.test.js`.

Puis le témoin, joué depuis le worktree contre le poste réel — il doit être **rouge** :

```bash
cd "$HOME/claude-config-wt/skill-121" && node tools/sdd-telemetry/autostart.mjs status; echo "EXIT=$?"
```

→ `EXIT=1`, constats nº 1 (tâche absente), nº 2 (rien n'écoute) et nº 5 (aucun
instantané) rouges. ⛔ L'implémenteur **n'installe pas** : la tâche doit viser le
checkout live, qui ne porte pas encore le module.

### Phase 2 — sur le poste, après `/send`, par l'utilisateur

⛔ **Le ticket n'est pas tenu pour vérifié avant cette phase.** Elle n'est pas jouable
par l'implémenteur : `install` enregistre le chemin **live** de `collector.mjs` (D5), qui
n'existe qu'une fois la branche intégrée dans `main` de `~/.claude`.

⚠️ Sous Git Bash, `schtasks` reçoit ses drapeaux mutilés par la conversion de chemins
MSYS (`/Query` devient `C:/Program Files/Git/Query`). Préfixer **chaque** appel par
`MSYS_NO_PATHCONV=1`, ou les passer depuis PowerShell.

1. Le nom de la tâche se **lit**, il ne s'invente pas :

```bash
cd "$HOME/.claude" && node -e "import('./tools/sdd-telemetry/autostart.mjs').then(m => console.log(m.TASK_NAME))"
```

2. Installer, puis constater la tâche, sa cible et ses trois réglages :

```bash
cd "$HOME/.claude" && node tools/sdd-telemetry/autostart.mjs install; echo "EXIT=$?"
MSYS_NO_PATHCONV=1 schtasks /Query /TN "<TASK_NAME lu à l'étape 1>"; echo "EXIT=$?"
```

→ `EXIT=0` aux deux. Puis, ⛔ **depuis PowerShell** — `grep` sur le XML n'est **pas** un
prédicat : quand l'élément est absent (cas réel sur ce poste, p. ex.
`\Microsoft\Windows\Defrag\ScheduledDefrag`), `grep` sort 1, ce qui est indiscernable
d'une tâche absente, alors qu'une limite **implicite et non nulle** s'applique quand même :

```powershell
$t = Get-ScheduledTask -TaskName "<TASK_NAME>"
$t.Settings.ExecutionTimeLimit; $t.Settings.DisallowStartIfOnBatteries; $t.Settings.StopIfGoingOnBatteries
$t.Actions | Format-List Execute, Arguments
```

→ `PT0S`, `False`, `False`, et des `Arguments` portant le chemin **live**
`C:\Users\...\.claude\tools\sdd-telemetry\collector.mjs`. ⛔ Une limite non nulle, un
`True` sur batterie, ou un chemin de worktree **invalident la livraison** : ce sont les
trois manières dont le trou se rouvre en silence.

3. Le puits existe enfin :

```bash
ls -la "$HOME/sdd-metrics/telemetry/"
```

→ `ACTIVATED.json`, `COLLECTOR.lock` et `collector.log`. C'est la première fois que ce
dossier existe sur ce poste.

4. **Ouvrir une session Claude Code neuve** (D6 : une session déjà ouverte a émis ses
   premiers deltas dans le vide), y faire tourner **au moins un sous-agent**, attendre
   plus de 10 s (`OTEL_METRIC_EXPORT_INTERVAL`), puis :

```bash
cd "$HOME/.claude" && node tools/sdd-telemetry/autostart.mjs status; echo "EXIT=$?"
```

→ `EXIT=0`, cinq constats verts, `lastSeenAt` daté.

5. La mesure que le ticket existe pour produire, lue de bout en bout. Le `session.id` se
   **lit** du puits, il ne s'invente pas :

```bash
ls -t "$HOME/sdd-metrics/telemetry"/*.json | head -1
cd "$HOME/.claude" && node tools/sdd-telemetry/read.mjs "<le nom de fichier ci-dessus, sans .json>"
```

→ `state: "captured"`, et une ventilation `cacheRead` / `cacheCreation` **non nulle**
sous `query_source: subagent`. ⚠️ `byAgent` n'aura qu'une clé, `custom` — c'est attendu
(§ Hors-scope), pas un échec.

6. **Le seul constat qui prouve la durabilité, et il demande un redémarrage du poste.**
   Après redémarrage et ouverture de session Windows, rejouer l'étape 4 : `EXIT=0` sans
   qu'aucune commande n'ait été lancée à la main. ⛔ Tant que ce constat n'est pas fait,
   le ticket livre une promesse, pas une mesure.

## Matière pour la maturation (arbitrée le 2026-09-12)

> ⚠️ **Arbitrée.** Les trois pistes ci-dessous ont été ouvertes et tranchées : mécanisme
> de démarrage → § D1 et § D5 ; `ACTIVATED.json` et `not-captured` / `not-configured` →
> § D3 constat nº 3 ; `resolveTelemetryRoot` qui ne crée rien → § D6. Section conservée
> pour la trace du raisonnement, pas comme une consigne ouverte.

**Ce que le ticket doit trancher.** Le geste minimal est une commande
(`node ~/.claude/tools/sdd-telemetry/collector.mjs`). Ce n'est pas un ticket. Ce qui
en fait un ticket, c'est la **durabilité** : un collecteur lancé à la main meurt au
prochain redémarrage et le trou se rouvre en silence, sans que rien ne le dise. La
question à arbitrer est donc : quel mécanisme de démarrage, et quel témoin d'absence
de captation.

**Pistes, à vérifier avant de prescrire — aucune n'a été ouverte pour ce ticket.**

- Le collecteur expose `--print-env` et pose un marqueur `ACTIVATED.json` qui **date
  le premier démarrage du collecteur, pas l'activation de la télémétrie dans
  `settings.json`** : `tools/sdd-telemetry/read.mjs` distingue nommément
  `not-configured` de `not-captured`. Lire ce fichier avant de prescrire quoi que ce
  soit — il porte déjà la moitié du diagnostic.
- Tâche planifiée Windows, hook de session, ou service : les trois ont des effets de
  bord différents sur un poste où 10 à 15 sessions tournent en parallèle. Le port
  `4318` est unique — deux collecteurs concurrents sont un cas à énoncer, pas à
  découvrir.
- `resolveTelemetryRoot` **ne crée ni le dépôt ni son `.git`** : si `~/sdd-metrics`
  venait à disparaître, le collecteur est no-op avec motif. Comportement voulu, ne
  pas le « corriger ».

**Ce que la mesure attend de ce ticket.** Une fois la captation en route, la
ventilation `cacheRead` / `cacheCreation` par `query_source: subagent` et par
`agent.name` devient lisible **en continu**, sans dépouillement de transcripts. C'est
elle qui instruira la décision « 2 relecteurs au lieu de 3 », aujourd'hui hors-lot.

**Contrainte de séquence (vaut pour toute la vague SKILL-121 → SKILL-126).**
Les tickets sont maturés puis implémentés **un par un**, et le travail continue sur
d'autres projets entre-temps : à la fin de chaque ticket, `/mature` et
`/sdd-run-ticket` doivent rester **utilisables en l'état**. Aucun état intermédiaire
cassé, aucune migration à moitié.

## Challenge

Deux challengers vierges (lentilles **archi** et **sceptique**), Étape 5.5 de `/mature`,
le 2026-09-12. Ils n'ont lu que `specs/skill-121.md` et le code du dépôt. Les deux
convergent sur les mêmes trous majeurs, ce qui les rend difficiles à écarter.

### Objections retenues — la spec a été révisée

| Objection | Issue |
|---|---|
| `schtasks /TR` ne passe **pas** par un shell : `>` et `2>&1` arrivent à node en argv ; D5 invoquait « le shell de la tâche », qui n'existe pas | **Juste, et central.** D5 réécrit : la commande passe par `cmd.exe /c` |
| `schtasks /Create` n'a **aucun** drapeau pour `ExecutionTimeLimit=PT0S` ; défaut `PT72H` (72 tâches du poste le portent) | **Juste.** D2 : la tâche se crée par `/XML`. `buildTaskXml` devient la fonction pure centrale — et supprime du même coup le quoting de `/TR` |
| `DisallowStartIfOnBatteries` / `StopIfGoingOnBatteries` valent `true` par défaut : sur portable, la tâche ne démarre pas, ou le collecteur est tué au débranchement | **Juste, et je ne l'avais pas vu.** Ajouté à D5 et au XML |
| Le chemin de `collector.mjs` n'était pas arbitré : `import.meta.url` enregistrerait le **worktree** | **Juste, et c'est le pire mode de panne** : tâche verte qui ne lance rien. D5 + `resolveCollectorScript` + constat nº 1 étendu au XML enregistré |
| Constat nº 4 (un instantané existe) est un **loquet vert permanent** ; l'absence de seuil le rend inerte | **Juste.** Constat nº 2 neuf : connexion TCP réelle sur `127.0.0.1:<port>`. Le refus de seuil est maintenu, motivé, et n'est plus seul |
| `process.kill(pid, 0)` rend vrai sur un pid **recyclé** par Windows | **Juste.** Le verrou est désormais rapporté, jamais prédicat |
| `checkTelemetrySettings` rend `violations: []` quand la télémétrie est **éteinte** (les contrôles sont gardés par `configured`) | **Juste.** D3 nº 3 : le prédicat est `configured === true` **ET** `violations` vide |
| `checkTelemetrySettings` ne valide **ni** exporteur, **ni** protocole, **ni** endpoint | **Juste.** Constat nº 4 neuf (`endpointMatches`), qui ne recode rien |
| `~unattributed.json` **oublié** de la liste d'exclusion : un puits qui ne contient que lui rendait le constat vert | **Juste.** Liste dérivée des **constantes importées**, jamais recopiée |
| `lastSnapshotAt` : `mtime` ou `lastSeen` ? `loadSnapshots` réécrit tout au redémarrage | **Juste.** `lastSeen` du contenu, et un test avec `mtime` frais / `lastSeen` ancien |
| `uninstall` supprime la tâche et **laisse le collecteur orphelin** | **Juste** — et cela rouvrait la peur nº 1 de D1. `/End` avant `/Delete` |
| `buildDeleteArgs` sans `/F` → prompt `Y/N`, pend en non-interactif | **Juste.** `/F` exigé, avec sa mutation-témoin |
| `install` peut déclarer un succès alors que `/Create` a échoué | **Juste.** Code vérifié à chaque appel ; `/Run` n'est pas tenté si `/Create` échoue |
| `uninstall` « sort 0 sur tâche absente » était satisfaisable en ignorant le code | **Juste.** `/Query` préalable — le seul moyen sans lire un texte localisé |
| Branche `~/sdd-metrics` présent mais `telemetry/` **absent** (l'état actuel du poste) → `ENOENT` de `readdirSync` | **Juste.** Branche ajoutée au tableau et aux tests |
| Contrat de `deps.run` non fixé ; `status: null` + `error` non couvert | **Juste.** Contrat écrit ; `undefined === 0` nommé comme le piège |
| Journal en `>>` sans rotation, dans un dépôt git | **Juste.** Troncature au démarrage (`>`) : un logon, un run, un journal borné. Le § Hors-scope ne le reporte donc plus |
| `<TASK_NAME>` et `<session.id>` étaient des trous sans moyen de résolution | **Juste.** Deux commandes de lecture ajoutées au § Vérification |
| `grep -i ExecutionTimeLimit` n'est pas un prédicat : l'élément peut être **absent**, et `grep` sort 1 | **Juste, et vérifié sur une vraie tâche du poste.** Remplacé par `Get-ScheduledTask` en PowerShell |
| Les constats live étaient prescrits depuis `$HOME/.claude`, où le module n'existe qu'**après** `/send` | **Juste.** § Vérification scindé en phase 1 (worktree, implémenteur) et phase 2 (poste, utilisateur, après `/send`), avec « le ticket n'est pas vérifié avant la phase 2 » |
| `install` fabrique des sessions « à moitié mesurées » estampillées `captured` (temporalité `delta`) | **Juste.** Nommé en D6 comme limite, et le constat nº 5 se joue sur une session **ouverte après** l'install |
| `specs/skill-78.md` § Portée (« il se lance à la main (D1) ») reste faux après le seul bandeau de § D1 | **Juste, vérifié ligne 240.** Deux bandeaux, et un test qui garde les deux |
| L'Étape 4.8 est absorbée par `|| true` et ne remonte jamais à l'utilisateur | **Juste, et c'est D4 qui se contredisait.** L'Étape 5 de `send.md` gagne une ligne, gardée par un test |
| `bashBlockContaining` est local et non exporté ; le recopier viole la politique SKILL-88 | **Juste.** Remonté dans `helpers/prompt-blocks.js`, consommé par les deux tests |
| Niveau de titre de l'Étape 4.8 non fixé alors que l'assertion est ancrée à la section | **Juste.** `###` prescrit, avec sa mutation-témoin |
| Test « `resolveNodeBinary` rend `process.execPath` » est une tautologie qu'aucune mutation ne fait rougir | **Juste.** Remplacé par un test de `resolveCollectorScript` qui prouve l'absence de segment de worktree |
| Aucun test sur `ExecutionTimeLimit`, aucun sur « `uninstall` ne touche pas au puits », aucun cas non-`win32` pour `status` | **Justes, les trois.** Ajoutés |
| § Problème : « les 226 fiches portent toutes `null` » — en réalité 146 sur 226 | **Juste, recompté moi-même** (226 fichiers, 146 portant le champ, le plus ancien du 2026-08-27). § Problème corrigé, et la conséquence — **deux formes de fiche** — reportée au § Hors-scope pour le ticket de jointure |
| Le bandeau de supersession vit dans un checkout live **sale** ; l'implémenteur le reposerait ou le perdrait | **Juste.** D1 dit désormais qu'il arrive par le commit de maturation et que l'implémenteur ne le repose pas |

### Objections défendues — la spec ne bouge pas

- **« La peur *ports pris* de D1 n'est pas fermée par le verrou »** — l'objection est
  exacte sur le fond, mais elle visait une clause que la révision a déjà corrigée : le
  tableau de D1 dit maintenant que c'est le constat nº 2 qui la ferme, pas le verrou.
  Conservé tel quel, sans élargir la portée à une gestion de port alternatif.
- **« "Le processus meurt avec la session Windows" est un fait sur une dépendance
  tierce sans moyen de le constater »** — la clause est reformulée (`LogonType:
  InteractiveToken`, un élément du XML, donc constatable à l'étape 2 du § Vérification)
  plutôt que supprimée. La spec ne promet plus un comportement de l'OS, elle prescrit un
  réglage et donne le moyen de le lire.
- **« Le poste multi-utilisateur : deux tâches, un seul port 4318 »** — réel, mais c'est
  un poste solo. Écrit en § Hors-scope avec son comportement (le second meurt sur le
  bind, témoin rouge sur le constat nº 2), pas traité. Élargir ici serait résoudre un
  problème que personne n'a.
- **« D4 justifie l'évitement de `/sdd-run-ticket` par SKILL-122, dont les sections sont
  encore au placeholder de scaffold »** — juste sur la forme, et la justification a été **re-fondée**
  sur un fait mesurable et indépendant (1 867 lignes contre un plafond de 800). La
  conclusion ne bouge pas ; son appui, si. La contrepartie (`/send` tourne moins souvent
  qu'un cycle) est désormais écrite, avec la réouverture prévue après SKILL-122.
- **« Les tests portent sur un tableau d'arguments, jamais sur la ligne que `schtasks`
  reconstruit »** — c'était vrai du design `/TR`. Le passage au `/XML` retire l'objet de
  l'objection : `<Command>` et `<Arguments>` sont des éléments distincts, et le § Tests
  garde l'échappement XML plutôt qu'un quoting de ligne de commande.
- **« `status` devrait rouvrir le ticket si la phase 2 n'est jamais jouée »** — aucun
  mécanisme du dépôt ne sait rouvrir un ticket `shipped`, et en inventer un ici serait
  hors sujet. L'issue écrite est plus modeste et vérifiable : la phase 2 est déclarée
  **partie de la vérification**, pas un post-scriptum facultatif.
- **« Frontmatter sans triplet »** — c'est l'Étape 6 de `/mature`, qui suit ce challenge.
  Rien à corriger dans la spec.

## Escalades (D10)

### E1 (constat d'Étape 6.6) — `autostart.mjs` naît à 953 lignes, et le plafond de 800 du dépôt ne nomme pas son glob
→ Traitée par SKILL-127 (2026-09-12).

**Ancrage.** Ce constat n'est **pas** une disposition `escaladé` du registre : les onze
findings uniques de la gate `deep` sont tous disposés `corrigé (d9c61c2)`. Il sort du
croisement entre ce que ce commit a produit — +315 lignes dans
`tools/sdd-telemetry/autostart.mjs`, au titre des findings 2, 3, 4, 5, 7, 9, 10 et 11 —
et deux clauses nommées : le § Portée de cette spec, qui livre ce fichier neuf sans rien
dire de sa taille, et le `CLAUDE.md` global, § « Fichier > 800 lignes à découper avant
d'y ajouter » (ligne 198).

**Ce que le constat a trouvé.** Le fichier livré fait **953 lignes**, soit 19 % au-dessus
du plafond de 800. La règle du dépôt ne s'y applique pourtant pas à la lettre : elle
énumère trois globs — `db/repo/*.ts`, `lib/**/*.ts`, `components/**/*.tsx` — dont aucun
ne couvre `tools/**/*.mjs`. Or la **raison** qu'elle donne d'elle-même ne dépend d'aucune
extension : « seuil ergonomique pour l'agent. L'agent lit jusqu'à ~2000 lignes en un
appel, mais navigue mal au-delà de 800 ». Et le voisin immédiat est déjà au-delà, sans
qu'aucun ticket ne l'ait jamais relevé. Mesure rejouable :

```bash
cd "$HOME/.claude" && wc -l tools/sdd-telemetry/*.mjs
grep -n "800 lignes" -A 6 "$HOME/.claude/CLAUDE.md"
```

→ `autostart.mjs` 953 · `collector.mjs` 1043 · `read.mjs` 569.

**Pourquoi ni l'implémenteur ni l'orchestrateur n'avaient autorité pour le corriger.**
Trois issues s'offrent, et elles ne sont pas de même nature — c'est la définition d'une
question de *quoi*. Scinder le module est une décision de **portée** : le § Portée de ce
ticket énumère un fichier neuf et ses exports, pas deux modules et leur frontière.
Étendre le glob de la règle est une décision sur le **`CLAUDE.md` global**, hors du
livrable de ce ticket. Et constater que la règle ne s'applique pas, donc ne rien faire,
est aussi un arbitrage — celui de laisser un second fichier de ce dossier franchir un
seuil que le dépôt justifie par une raison qui, elle, s'applique.

**Issues possibles, non tranchées.**

1. **Étendre le glob de la règle** à `tools/**/*.mjs` dans le `CLAUDE.md` global — ce
   qui met immédiatement `collector.mjs` (1043) et `autostart.mjs` (953) en infraction,
   et impose de les scinder avant d'y ajouter quoi que ce soit. Ticket `SKILL-NN` à
   ouvrir dans `~/.claude`, dont l'id **n'est pas alloué ici** : il se constate au
   moment de l'ouvrir.
2. **Scinder `autostart.mjs`** maintenant, selon la frontière déjà lisible dans le
   fichier : les fonctions **pures** (composition du XML, des tableaux d'arguments,
   `endpointMatches`) d'un côté, les fonctions à **I/O** (`probeCollector`, `install`,
   `uninstall`, `status`, CLI) de l'autre. Coût : un commit de plus sur un module qui
   vient de traverser une gate `deep`, et la redistribution de ses 108 tests.
3. **Constater que la règle ne couvre pas ce glob et s'en tenir là**, en l'écrivant —
   auquel cas le `CLAUDE.md` gagne une phrase qui dit pourquoi `tools/**` en est exclu,
   plutôt que de le laisser à l'inférence de chaque lecteur.

**Diagnostic de méthode : sans objet ici, et ce n'est pas un oubli.**
`rules/maturation.md` ne l'exige que lorsque la cause de l'escalade est une **clause
fausse de la spec**. Ce n'est pas le cas : aucune clause de ce ticket n'affirme quoi que
ce soit de faux sur la taille du module. La cause est le **périmètre d'une règle du
dépôt**, qui nomme trois globs et pas un quatrième — une question de portée de règle,
pas une erreur de maturation. Aucun des sept contrôles ne porte sur la taille prévisible
d'un livrable.

**Arbitrage du 2026-09-12 — une QUATRIÈME issue, qu'aucune des trois ci-dessus ne
portait : réécrire la règle sur sa vraie raison.** Les trois options écrites plus haut
tenaient toutes la justification de la règle pour acquise. Elle ne l'est pas, et c'est
ce que l'arbitrage a constaté :

- **La raison écrite est fausse.** `CLAUDE.md:203` dit « seuil ergonomique pour
  l'agent […] navigue mal au-delà de 800 ». Constat rejouable, fait ce jour : `tools/sdd-telemetry/autostart.mjs`
  (953 lignes, 44,6 Ko) revient **en un seul appel `Read`, complet**, et huit faits
  vérifiés un à un — dont quatre pris après sa ligne 700 — s'en lisent sans erreur. La
  limite réelle n'est pas un nombre de lignes mais un **plafond de ~25 000 tokens par
  lecture** : `__tests__/telemetry-autostart-coherence.test.js` (1566 lignes, 77 Ko,
  35 587 tokens annoncés) est tronqué à la ligne 935 et demande une seconde page. Dans
  la densité de ce dépôt, cela tombe vers **1 100-1 200 lignes**, pas 800.
- **Le périmètre est celui d'un autre projet.** Les trois globs (`db/repo/*.ts`,
  `lib/**/*.ts`, `components/**/*.tsx`) sont ceux de `whereismycard` : dans
  `claude-config` la règle ne s'applique littéralement à rien.
- **Aucun test ne l'applique.** `__tests__/skill-size-ceiling-coherence.test.js` plafonne
  cinq cibles (`commands/sdd-run-ticket.md`, `prompts/`, `steps/`, `CLAUDE.md`,
  `rules/`) sur un motif distinct et, lui, mesuré : le coût de chargement du prompt.
- **L'option 1 est écartée par sa propre mesure.** Étendre le glob à `tools/**` et
  `__tests__/**` mettrait **15 fichiers** en infraction immédiate — dont
  `tools/backlog/backlog.mjs` (17 347 lignes) et
  `__tests__/commands-shape-coherence.test.js` (4 389). Moyen de constater :
  `cd ~/.claude && find tools __tests__ -type f \( -name '*.mjs' -o -name '*.js' \) -not -path '*/node_modules/*' -exec wc -l {} + | sort -rn | awk '$1 > 800'`.
- **L'option 3 (suppression sèche) est écartée** : la règle a un effet réel qui n'est pas
  celui qu'elle énonce — forcer le découpage, ce qui sert la relecture humaine et les
  diffs. Le supprimer perdrait ce bénéfice et laisserait `SKILL-122` sans cadrage.

⚠️ **Antériorité, à ne pas perdre** : `specs/skill-05.md:103-106` signalait déjà une
suppression de cette règle « d'origine inconnue », laissée dans un working tree et
explicitement confiée à l'arbitrage de l'utilisateur. Elle n'a jamais été commitée —
`git log -S "800 lignes" -- CLAUDE.md` ne rend qu'un seul commit, celui de la mise sous
suivi. La règle est donc revenue **par défaut**, pas par une décision.

⛔ Ce que cet arbitrage **ne tranche pas**, et qui appartient à SKILL-127 : le nouveau
seuil, son unité (lignes, octets, tokens) et son périmètre. Les fixer ici reviendrait à
maturer le ticket traitant depuis la spec du ticket porteur.
