---
id: SKILL-103
title: shaVerified: false persiste sans son motif
type: ticket
status: shipped
priority: should
kind: bug
blockedBy: SDD-23
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-03
---

# SKILL-103 — un `false` de vérification ne dit pas lequel des deux défauts il constate

## Symptôme

L'enregistrement `~/sdd-metrics/cycles/2026-09/2026-09-02-SKILL-99-796f3141-s01.json`
porte `"shaVerified": false` — et rien d'autre. Le champ ne dit pas **pourquoi**, et
la lecture qu'il appelle spontanément (« le SHA annoncé n'existe pas dans le dépôt »)
est **fausse** : le commit existe bien dans le dépôt annoncé par le record lui-même.

Constat, à rejouer :

```bash
node -e "const r=require(require('os').homedir()+'/sdd-metrics/cycles/2026-09/2026-09-02-SKILL-99-796f3141-s01.json'); console.log(r.repo, r.mode, JSON.stringify(r.sha), r.shaVerified)"
git -C "$HOME/.claude" rev-parse e4d8956
```

→ `C:/Users/gibou/.claude cross-repo "e4d8956" false`, puis
`e4d8956111056114074ec079bf66e87f7285e5de`.

⚠️ **L'enregistrement est laissé tel quel, délibérément** — ni corrigé, ni rangé. La
question a été posée et tranchée le 2026-09-02, à l'ouverture de ce ticket ; trois
raisons, à ne pas rejouer :

1. **Il n'y a pas d'erreur de donnée.** `shaVerified: false` est une mesure *juste* :
   l'instrument a correctement constaté qu'il ne pouvait pas vérifier un SHA de 7
   caractères, et `"sha": "e4d8956"` reflète fidèlement ce que l'orchestrateur a
   passé. `verifySha` le prescrit dans sa propre docstring
   (`tools/review-log/write.mjs:1070-1075`) : « Le SHA reçu est **conservé tel quel**
   dans l'enregistrement, **jamais réparé** ». Le record n'est pas faux, il est
   **sous-informatif** — et c'est exactement, et uniquement, l'objet de ce ticket.
2. **Poser `true` à la main ferait dire au record une mesure qui n'a jamais eu
   lieu** — le mode de défaillance que `commands/sdd-run-ticket.md:1371` nomme :
   « un enregistrement écrit de tête est le registre inventé que tout ce dispositif
   combat ». Qu'une dérivation soit vraie ne change pas le genre de l'énoncé.
3. **C'est la seule occurrence connue où ce contrôle mord** (1 sur 144 au 2026-09-02
   22:58, recensement ci-dessous). L'effacer ferait conclure à qui recensera plus
   tard les `shaVerified: false` que le contrôle ne détecte jamais rien.

⛔ **Corollaire pour l'implémenteur** : ce ticket ne touche **jamais** à
`~/sdd-metrics`. Il corrige l'écrivain, pas ses écritures passées — les
enregistrements déjà produits restent ce qu'ils sont, motif absent compris.

Deux faits d'infrastructure établis au passage, qui bornent ce qu'on peut faire d'un
enregistrement une fois écrit :

- `cycles/` n'est **pas** suivi par git (`git -C "$HOME/sdd-metrics" ls-files` ne rend
  que `README.md` et `baseline/` — pas de `.gitignore`, le répertoire n'a jamais été
  commité), mais le corpus **est** sauvegardé hors machine : l'Étape 4.7 de `/send` et
  `/deploy` pousse l'intégralité de `cycles/` vers le consommateur (SKILL-55,
  `tools/sdd-push/push.mjs` → `SDD_PUSH_URL`).
- Côté consommateur, l'ingestion **insère sans jamais mettre à jour** (`personal-hub`,
  `app/api/sdd/ingest/route.ts:152` :
  `upsert(rows, { onConflict: 'user_id,id', ignoreDuplicates: true })`, sous le
  commentaire « Insertion (jamais de mise à jour) » ; `lib/sdd/repo.ts` ne fait que
  lire). **Un enregistrement ingéré est définitif** : une retouche locale serait
  renvoyée à chaque `/send` et ignorée en silence — la réponse `skipped: 1` est
  indiscernable d'un « rien à faire ». Un corpus retouché à la main divergerait donc
  du corpus de référence sans qu'aucun mécanisme ne le signale.

Le même record montre l'asymétrie qui rend le `false` illisible : ses 14 findings
`corrigé` portent `"ref": "92dafe8"` en `refVerified: true`, dans **ce même dépôt**.
Un lecteur voit donc, dans un seul enregistrement, des SHA du même dépôt vérifiés
d'un côté et refusés de l'autre, sans qu'aucun champ n'explique la différence.

## Cause racine

`verifySha` rend `{ verified, reason }`, mais `buildRecord` ne conserve le `reason`
que lorsque `verified === null` :

```
tools/review-log/write.mjs:1380  const shaVerified = shaCheck.verified === undefined ? null : shaCheck.verified;
tools/review-log/write.mjs:1381  if (shaVerified === null) {
tools/review-log/write.mjs:1382    unmeasured.push({ field: 'shaVerified', reason: shaCheck.reason || 'SHA non vérifié' });
```

Sur `false`, le motif est **jeté**. Or `false` recouvre **deux** modes de défaillance
disjoints, produits à deux endroits différents :

1. **SHA mal formé** — contrôle de FORMAT, git n'est jamais interrogé
   (`write.mjs:1078`, `SHA_RE = /^[0-9a-f]{40}$/` en `write.mjs:66`) ;
2. **SHA absent du dépôt** — `rev-parse --verify` sort en 1 (`write.mjs:1064`).

C'est le mode 1 qui s'est produit ici : `--sha` a reçu `e4d8956`, 7 caractères.

```bash
node -e "const {pathToFileURL}=require('url');import(pathToFileURL(require('os').homedir()+'/.claude/tools/review-log/write.mjs').href).then(m=>console.log(JSON.stringify(m.verifySha(require('os').homedir()+'/.claude','e4d8956'))))"
```

(`pathToFileURL` n'est pas décoratif : un `import()` d'un chemin Windows nu échoue en
`ERR_UNSUPPORTED_ESM_URL_SCHEME`, `Received protocol 'c:'`.)

→ `{"verified":false,"reason":"SHA mal formé : 7 caractères, 40 hexadécimaux attendus"}`

**Le défaut n'est pas propre à `shaVerified`.** Les deux champs côté findings
(`refVerified`, `shaReachableFromBranch`, `write.mjs:1350-1367`) appliquent la même
règle : `…Reason` versé dans `unmeasured` quand la valeur est `null`, supprimé quand
elle est `false`. Trois champs, un seul défaut.

## Correction attendue

Qu'un `false` porte son motif dans l'enregistrement, pour que les deux modes de
défaillance soient discernables à la lecture — sans rien inventer : la chaîne existe
déjà au point du contrôle, elle est seulement jetée.

⚠️ **Un motif dans la donnée ne suffit pas à corriger l'écran.** Le consommateur
n'attend pas ce motif : il en **fabrique** un. `personal-hub/lib/sdd/kpi-pratique.ts:152-154`
(`redControls`) porte en dur `'\`shaVerified\` : le SHA annoncé n'existe pas dans le
dépôt'` pour tout `shaVerified === false` — la phrase exacte du § Symptôme. Livrer ce
ticket seul laisserait le tableau `/sdd` dire la même chose qu'aujourd'hui. Le pendant
consommateur est **SDD-23** (`personal-hub`), cf. D3 et § Hors portée.

Les deux questions de cadrage (où poser le motif · sur combien de champs) sont
tranchées en D1 ci-dessous ; l'effet sur `schema` et sur les lecteurs, en D3.

⛔ **Ne pas relâcher les 40 caractères de `SHA_RE`.** La stricture est un contrôle
délibéré contre un mode de défaillance vécu — un SHA retranscrit à 39 caractères,
cf. `specs/skill-28.md` — et `verifySha` la documente comme telle
(`write.mjs:1070-1075`). Le sujet de ce ticket est la **lisibilité du `false`**, pas
la sévérité du contrôle. Une correction qui ferait passer ce record en `true` en
acceptant l'abrégé serait la correction du symptôme contre l'intention du contrôle.

**Hors portée — le geste qui a produit le SHA abrégé.** L'orchestrateur a recopié la
forme abrégée de la sortie de `/send` (`e4d8956 docs(SKILL-99): escalade E1`) au lieu
de jouer le `git rev-parse HEAD` prescrit par `commands/sdd-run-ticket.md:1251` ; la
forme 40 caractères n'apparaît nulle part dans le transcript de la session
`796f3141`. Ce n'est pas un défaut systématique : **1 seul enregistrement fautif**,
sur les 144 présents au 2026-09-02 22:58 (le corpus vit — deux records y ont été
écrits par une autre session pendant la rédaction de ce ticket ; c'est le **1**, pas
le total, qui est le constat). Tous les autres en 40 caractères et
`shaVerified: true` — y compris
`2026-09-02-SKILL-98-796f3141-s00.json`, spawn précédent de la **même session
orchestratrice**. Constat, à rejouer :

```bash
cd "$HOME/sdd-metrics" && node -e "const fs=require('fs'),p=require('path');let n=0,bad=[];for(const m of fs.readdirSync('cycles')){const d=p.join('cycles',m);if(!fs.statSync(d).isDirectory())continue;for(const f of fs.readdirSync(d)){if(!f.endsWith('.json'))continue;n++;const r=JSON.parse(fs.readFileSync(p.join(d,f),'utf8'));if(r.shaVerified!==true)bad.push([f,(r.sha||'').length,r.shaVerified])}}console.log(n,bad)"
```

## Portée

### D1 — le motif d'un `false` est un champ frère du booléen, pas une entrée `unmeasured`

⚠️ **Cette décision contredit la lettre d'un commentaire en place**, et c'est
délibéré. `tools/review-log/write.mjs:1344-1347` écrit aujourd'hui : « Leurs
`*Reason` ne survivent pas dans l'enregistrement : comme `shaCheck.reason` pour
`shaVerified`, le motif vit dans `unmeasured`, **jamais comme champ voisin du
booléen** (gate de revue SKILL-46, findings nº 1/nº 4) ».

Les deux findings invoqués portent l'un et l'autre sur `null`, jamais sur `false` —
constatable dans le corpus de mesures :

```bash
node -e "const r=require(require('os').homedir()+'/sdd-metrics/cycles/2026-08/2026-08-22-SKILL-46-8376a919-s01.json');for(const f of r.findings)console.log(f.i,'|',f.disposition,'|',f.title)"
```

→ nº 1 « `refVerified` **null** enregistré sans son motif et hors de `unmeasured` » ·
nº 4 « l'invariant **null**-a-son-motif exclut `findings` au nom d'une prémisse
invalidée ». L'arbitrage de SKILL-46 répond à « où vit le motif d'un `null` » ; le
commentaire l'a généralisé à tout motif en résolvant ce cas-là. SKILL-103 est
exactement le cas que la généralisation n'a pas examiné.

Ce qui tranche en faveur du champ frère, et contre l'extension d'`unmeasured` :

1. **`unmeasured` est le registre des `null`, par doctrine et par test.**
   `specs/skill-29.md:314-316` : « tout champ à `null` y a une entrée, et l'entrée
   porte le motif. Un `null` sans entrée est un bug. » Le garde qui l'encode **au
   niveau du record** est l'helper `assertUnmeasuredInvariant`
   (`__tests__/review-log-write-coherence.test.js:2204`, appelé en 2333 · 2375 ·
   2393 · 2435 · 2471 · 2489) : il compare les deux ensembles triés par `toEqual`,
   donc il rougit **déjà** sur une entrée `unmeasured` qui ne désigne pas un `null`.
   ⛔ Ne pas confondre avec `:1289` (« aucun null sans entrée unmeasured — étendu à
   `tokensAtSpawn` »), qui teste `collectTranscriptMetrics`, pas `buildRecord`.
   Un `false` **a** été mesuré : l'y verser rendrait le nom du registre faux **et**
   ferait rougir cet helper.
2. **Le consommateur lit `unmeasured` comme un signal d'inexploitabilité.**
   `personal-hub/lib/sdd/deltas.ts:168` (`unusableReason`) parcourt `unmeasured` et
   disqualifie l'enregistrement dès qu'une entrée porte un champ de compteur. Y
   ajouter des entrées de `false` change ce que le registre veut dire pour **tous**
   les lecteurs existants, dont celui-là. (Constat : le prédicat `touchesTokens`
   (`deltas.ts:152`) ne matche aujourd'hui que des noms de compteurs — un
   `shaVerified` ne le déclencherait pas. Le risque n'est pas ce prédicat-ci, c'est
   le sens du registre pour le prochain lecteur.)

**Trois champs, trois motifs — mais DEUX gestes différents**, et les confondre livre
le ticket sans son objet :

| Champ mesuré | Champ de motif | État actuel | Geste |
|---|---|---|---|
| `shaVerified` (racine) | `shaVerifiedReason` (racine) | **n'existe pas** — `git grep shaVerifiedReason` rend zéro. `shaCheck` est un **paramètre** de `buildRecord`, jamais étalé dans le record : son `reason` n'est pas « supprimé », il n'est **jamais lu** hors du cas `null` (`write.mjs:1380-1383`) | **créer** le champ et y porter `shaCheck.reason` |
| `findings[].refVerified` | `findings[].refVerifiedReason` | **existe déjà** dans l'objet intermédiaire (`verifyFindingRefs`, `write.mjs:1261-1264`), retiré inconditionnellement par `write.mjs:1350-1359` | **cesser de le retirer** quand la valeur est `false` |
| `findings[].shaReachableFromBranch` | `findings[].shaReachableFromBranchReason` | idem, retiré par `write.mjs:1360-1369` | idem |

⛔ **Ne pas inventer de noms pour les deux lignes findings** : `refVerifiedReason` et
`shaReachableFromBranchReason` sont ceux que `verifyFindingRefs` produit déjà. Le nom
racine, lui, est **neuf** — c'est ce ticket qui le pose.

⚠️ **Piège du régime `true` sur les deux lignes findings.** `verifyFindingRefs` pose
`refVerifiedReason: null` **explicitement** quand `refVerified === true`. Un « cesser
de retirer » appliqué dès que la clé existe ferait donc survivre un
`refVerifiedReason: null` dans le record — un `null` sans entrée `unmeasured`, que
`nullPaths` ne balaie pas dans `findings` (il n'y regarde que `refVerified` et
`shaReachableFromBranch`), donc **invisible à la bijection**. La condition de survie
est la **valeur du champ mesuré** (`=== false`), jamais la présence de la clé de
motif.

### D2 — les trois régimes de chaque champ, énumérés

La règle vaut identiquement pour les trois champs du tableau de D1 :

| Valeur | Champ de motif | Entrée `unmeasured` |
|---|---|---|
| `true` | **absent** (pas présent-à-`null` : cf. le piège de D1) | non |
| `false` | **présent**, portant la chaîne du contrôle | **non** — c'est le changement |
| `null` | **absent** | **oui, inchangé** — le motif y reste, comme aujourd'hui |

**Un `false` sans chaîne est un cas réel, à fermer.** `buildRecord` est exportée et
pure : elle recopie ce qu'on lui donne, et rien n'interdit un `{ verified: false }`
sans `reason` — le régime `null` a déjà son repli codé
(`shaCheck.reason || 'SHA non vérifié'`, `write.mjs:1382`), le `false` n'en a aucun.
Poser un repli symétrique, et **jamais** `undefined` : `JSON.stringify` le jette
silencieusement (`writeRecord`, `write.mjs:1474`), donc un champ à `undefined`
passerait un `toHaveProperty` en mémoire et écrirait un `false` nu sur le disque.

**Clause de non-régression — les gardes réellement exposés.** Le régime `null` des
trois champs n'est pas touché. Les tests qui le gardent sont
`review-log-write-coherence.test.js` **1814-1817** (`verifyFindingRefs`, `true` ⇒
`refVerifiedReason: null`), **1877-1887** (`verifyFindingRefs`), **2409-2433**
(`buildRecord`) et l'helper `assertUnmeasuredInvariant` (**2204**). ⛔ Les plages
841-847, 963-966, 1174-1204, 1245 et 1288-1296 ne sont **pas** un filet pour ce
ticket : elles portent sur `spawnIndex`, `concurrentCycles`, `tokens` et
`tokensAtSpawn`, produits par `collectTranscriptMetrics`, que ce ticket ne touche
pas.

**Quatre prescriptions en place sont invalidées et doivent être réécrites** — les
laisser livrerait un code qui se documente à l'envers :

| Porteur | Ce qu'il prescrit aujourd'hui |
|---|---|
| `write.mjs:1338-1347` | « le motif vit dans `unmeasured`, **jamais comme champ voisin du booléen** » |
| `write.mjs:1233-1236` (docstring `verifyFindingRefs`) | « ils ne survivent pas dans l'enregistrement écrit, exactement comme `shaCheck.reason` ne devient jamais un champ du record » |
| `write.mjs:1288-1290` (docstring `buildRecord`) | « tout champ `null` a son entrée dans `unmeasured`, **et réciproquement** […] au lieu de la disperser en champs de motif séparés » |
| `specs/skill-29.md:314-316` | la même phrase, dans la doctrine que D1 invoque comme autorité |

Chacune est **bornée au cas `null`** (l'arbitrage SKILL-46), et nomme SKILL-103 pour
le cas `false`.

### D3 — `SCHEMA_VERSION` passe de 4 à 5, et le consommateur doit l'accepter D'ABORD

`tools/review-log/write.mjs:55` porte `export const SCHEMA_VERSION = 4;`. Le contrat
de poussée est explicite (`specs/skill-55.md:154`) : « Un changement du format des
cycles incrémente `schema` chez l'écrivain », et (`skill-55.md:117`) « Le
consommateur refuse en `400` toute version de `schema` qu'il ne connaît pas ».
Précédents de bump : `2` (SKILL-61), `3` (SKILL-63), `4` (SKILL-69).

⚠️ **Un contre-exemple existe, et il est confronté ici plutôt que tu.** SKILL-56 a
ajouté `shaReachableFromBranch` **et** son `…Reason` au format des findings **sans
bumper** : `git show 569e5f7:tools/review-log/write.mjs` et
`git show 569e5f7~1:tools/review-log/write.mjs` portent l'un et l'autre
`SCHEMA_VERSION = 1`. On pourrait donc soutenir que des ajouts **dans `findings[]`**
n'incrémentent pas, ce qui dispenserait deux des trois champs de toute dépendance
cross-repo. **Arbitrage : on bumpe quand même.** Deux raisons : `shaVerifiedReason`
est une clé de **premier niveau**, que le no-bump de SKILL-56 ne couvre en aucun cas ;
et un enregistrement où seuls certains champs de motif apparaîtraient, sans que
`schema` ne les annonce, rendrait le registre de `skill-55.md:159` faux — c'est-à-dire
le défaut que ce registre existe pour empêcher. Le no-bump de SKILL-56 est traité ici
comme un manquement non relevé à l'époque, pas comme une règle.

⛔ **Précondition bloquante : SDD-23 LIVRÉ, pas un grep.** Le pendant consommateur
est **SDD-23** (`personal-hub`, ouvert le 2026-09-03). Il porte deux gestes — élargir
`SUPPORTED_SCHEMAS` (`app/api/sdd/ingest/route.ts:27`, aujourd'hui `[1, 2, 3, 4]`) et
remplacer la phrase en dur de `lib/sdd/kpi-pratique.ts:152-154`.

⛔ **Et `SUPPORTED_SCHEMAS` n'est pas le seul verrou.** C'est le diagnostic littéral
de l'escalade E1 (finding 6) de SKILL-69, **encore ouverte** :
`specs/skill-69.md:444-448` — « Le défaut est **de la maturation**, pas de
l'implémentation. D3 déclare la porte du consommateur ouverte parce que `SDD-11`
accepte `schema: 4` — mais `SUPPORTED_SCHEMAS` n'était **pas le seul verrou** côté
consommateur ». Le présent D3 s'appelait aussi D3 et faisait la même chose : c'est
SDD-23 qui **énumère** les lecteurs branchant sur `record.schema` (au moins
`personal-hub/lib/sdd/axes.ts` et `lib/sdd/deltas.ts`) et déclare la porte ouverte.
Ce ticket-ci ne la déclare pas ; il attend que SDD-23 soit **shipped**.

**Où la dépendance vit** : dans le frontmatter (`blockedBy: SDD-23`), pas dans un
arrêt d'exécution. Précédent : `SDD-11` (« Accepter `schema: 4` **avant** que le
producteur ne le publie ») a été livré **avant** SKILL-69. Faire démarrer
`/sdd-run-ticket SKILL-103` pour qu'il s'arrête à l'étape 0 brûlerait un cycle : la
condition est une condition de **lancement**, que le lecteur du backlog tient.
⚠️ `blockedBy` est une **annotation, sans gating** (`backlog help`) : rien n'empêche
mécaniquement le lancement.

**Rayon de dégât réel, si le bump partait quand même en avance** : `push.mjs` groupe
par `record.schema` (`groupBySchema`, l.196-205 — « un lot ne mêle jamais deux
versions ») et émet **un POST par version**. Seul le lot `schema: 5` prendrait le
`400` ; les lots `1` à `4` continueraient d'être ingérés. La poussée étant
best-effort, rien ne le signalerait, et le retard se rattraperait seul au premier POST
accepté (le pousseur émet l'intégralité de `cycles/` à chaque appel). Défaut réel mais
**borné** — ce n'est pas ce qui justifie l'ordre, c'est le précédent SDD-11.

### D4 — les porteurs du bump et de la lecture fausse, énumérés

Le bump et les trois champs ont des porteurs hors de `write.mjs`. La liste est à
**rejouer** au moment d'implémenter (`git grep -n "schema" -- '*.js' '*.mjs' '*.md'`),
l'état ci-dessous étant celui du 2026-09-03 :

| Porteur | Régime |
|---|---|
| `tools/review-log/write.mjs:55` | `SCHEMA_VERSION` 4 → 5 |
| `__tests__/sdd-telemetry-coherence.test.js:1761` | `it('le schéma de la fiche de cycle reste 4')` — **conçu pour rougir sur ce bump** (son commentaire le dit : « ⚠️ Mutation : passer `SCHEMA_VERSION` à 5 → rouge »). Sa valeur passe à `5`, et son message d'échec — qui renvoie aujourd'hui vers « SDD-11 puis SDD-12 », deux tickets **livrés** — nomme **SDD-23** |
| `__tests__/review-log-write-coherence.test.js:2246` | `schema: 4` dans un `toEqual` du record **entier** — passe à `5`. ⛔ Ne pas relâcher l'égalité entière pour l'accommoder : c'est l'assertion la plus stricte du fichier |
| `__tests__/review-log-write-coherence.test.js:2339` | `it('schema vaut 4')` — valeur et titre |
| `specs/skill-29.md` § « Schéma du fichier » | section qui se déclare seule normative : l'enregistrement-exemple (`"schema": 4`) et le catalogue de champs reçoivent les trois champs de motif et le nouveau numéro. Précédent : SKILL-69 la listait explicitement (`skill-69.md:277`) |
| `specs/skill-55.md:159` | registre « Versions émises à ce jour » — reçoit `schema: 5` (SKILL-103) |
| `commands/sdd-run-ticket.md:1689` | « `shaVerified` constate seulement que le SHA existe dans le dépôt » — **la phrase qui induit la lecture fausse**, sur la surface que l'orchestrateur lit. Réécrite pour nommer les deux modes |

⛔ **`__tests__/skill-size-ceiling-coherence.test.js` est exempté** : il ne plafonne
que des surfaces markdown (`commands/`, `prompts/`, `steps/`, `rules/`, `CLAUDE.md`),
jamais `tools/` ni `__tests__/`. Ne rien y ajouter.

### Hors portée

- **SDD-23** (`personal-hub`) — les deux gestes consommateur : élargir
  `SUPPORTED_SCHEMAS` et remplacer la phrase en dur de `kpi-pratique.ts:152-154`.
  Autre dépôt, autre backlog. Ce ticket en dépend (`blockedBy`), il ne le fait pas.
- **Les enregistrements déjà écrits** : cf. le ⛔ du § Symptôme. Aucune reprise
  rétroactive — c'est le numéro de `schema` qui distingue les générations, jamais une
  réécriture (`specs/skill-29.md:350-351`). Conséquence assumée : les cycles
  `schema ≤ 4` n'auront **jamais** de motif, et l'affichage devra rester lisible pour
  eux (c'est SDD-23 qui le porte).
- **Le geste qui a produit le SHA abrégé** (§ Correction attendue, « Hors portée »).
- **La stricture des 40 caractères de `SHA_RE`** (§ Correction attendue, ⛔).

## Tests

Tout dans `__tests__/review-log-write-coherence.test.js` (fichier existant, nommé
d'après son sujet). Aucun fichier de test neuf ; ⛔ ne rien ajouter à
`__tests__/skill-size-ceiling-coherence.test.js`, réservé aux plafonds de taille.

**`buildRecord`** — trois régimes × trois champs :

1. `shaVerified: false` avec motif → le record porte `shaVerifiedReason` égal à la
   chaîne du contrôle, **et** `unmeasured` ne contient **aucune** entrée `shaVerified`.
2. `shaVerified: null` → entrée `unmeasured` avec son motif (inchangé), **et**
   `shaVerifiedReason` absent.
3. `shaVerified: true` → ni l'un ni l'autre.
4. `shaVerified: false` **sans** `reason` → le repli de D2 s'applique ; le champ n'est
   **jamais** `undefined` (cf. cas 13, qui seul le prouve).
5-10. Les mêmes régimes pour `findings[].refVerified` et
   `findings[].shaReachableFromBranch`, en vérifiant que le motif atterrit **dans le
   finding**, jamais à la racine — et, pour le régime `true`, qu'**aucune** clé
   `…Reason` ne survit (le piège `refVerifiedReason: null` de D1).
11. **Bijection** : faire passer chaque record neuf par l'helper existant
    `assertUnmeasuredInvariant` (`:2204`). ⛔ Ne pas écrire un test de bijection neuf :
    l'helper asserte déjà les deux sens.
12. `SCHEMA_VERSION === 5`, et un record produit porte `schema: 5`.

**Discernabilité — l'objet du ticket, et le seul endroit où il se prouve.** Un test
qui n'assert que la *présence* du champ le raterait. Chaque champ a **plus de deux**
modes de `false`, à couvrir un par un :

| Champ | Modes de `false` à distinguer |
|---|---|
| `shaVerified` | SHA mal formé (`write.mjs:1078`) · absent du dépôt (`:1064`) |
| `refVerified` | finding `corrigé` sans `ref` (`:1244-1247`) · `ref` mal formé · absent du dépôt |
| `shaReachableFromBranch` | dérivé de `refVerified: false` · objet inconnu (code 128) · non-ancêtre de `main` (code 1) · sans `ref` |

⛔ **Composer, ne pas fabriquer.** `buildRecord` est pure : deux `shaCheck` écrits à
la main rendent deux motifs différents **par construction**, ce qui ne prouve rien.
Les cas de discernabilité passent par `verifySha` / `verifyFindingRefs` réelles →
`buildRecord`, pour que l'unification future de deux chaînes en amont fasse rougir.

13. **Le fichier écrit, relu.** Au moins un cas passe par `runMain` et **relit le JSON
    du disque** — précédents `review-log-write-coherence.test.js:2814-2843` et
    `:2853-2867`. Sans lui, un `shaVerifiedReason: undefined` passe tous les cas en
    mémoire (`toHaveProperty` est vrai sur `undefined`) et `JSON.stringify`
    (`write.mjs:1474`) écrit un `false` nu sur le disque : le bug livré intact, suite
    verte.

**Non-régression sur les fonctions de contrôle** — `verifySha`, `verifyRef`,
`verifyFindingRefs` et `verifyRefReachableFromMain` ne changent pas de contrat, mais
ce sont elles qui **composent les chaînes désormais persistées** : chacune reçoit au
moins un cas figeant la **forme** du motif qu'elle produit (`CLAUDE.md` global —
couverture par fonction exportée). Une reformulation silencieuse de
`verifyFindingRefs` changerait sinon une donnée persistée sans qu'aucun test ne le
voie.

**Mutations-témoins — une par geste, les deux gestes de D1 étant différents :**

- remettre `write.mjs:1357` (`const { refVerifiedReason, ... }`) en suppression
  inconditionnelle → doit rougir ;
- retirer l'écriture **neuve** de `shaVerifiedReason` à la racine → doit rougir.
  ⛔ Sans cette seconde mutation, rien ne prouve que le chemin `shaVerified` — le
  sujet même du ticket — est testé : il n'a aucune suppression à restaurer.

## Vérification

⚠️ **Préalable non optionnel** : les worktrees de ce dépôt vivent en
`$HOME/claude-config-wt/<nom>` — **hors** de l'arborescence du projet — et
`node_modules/` y est gitignoré. `npm test` y échoue tant que `npm install` n'a pas
tourné dans CE worktree (`CLAUDE.md`, § « Environnement de test »). Constater plutôt
que présumer :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

Puis, depuis la racine du worktree :

```bash
npm install
npm test
```

La suite complète doit être verte. ⚠️ **`sdd-telemetry-coherence.test.js:1761` va
rougir tant que D4 n'a pas été appliqué** — c'est attendu, ce test existe pour ça ;
ce n'est vert qu'une fois sa valeur passée à `5` et son message re-pointé sur SDD-23.

Puis les constats du ticket. ⛔ **Deux pièges de forme, tous deux mesurés :**

- **`process.env.HOME` est `undefined` sous PowerShell** (le shell par défaut de cet
  environnement) — Windows pose `USERPROFILE`. Utiliser `require('os').homedir()`,
  l'idiome déjà employé partout dans ce dépôt.
- **Les commandes ci-dessous se jouent depuis la racine du worktree**
  (`$HOME/claude-config-wt/<nom>`), en chemin **relatif**. Une commande qui vise
  `$HOME/.claude/tools/...` lit le checkout **live** — `git worktree list` le donne
  comme `[main]` — et rendrait `4` jusqu'après le `/send`, quel que soit le travail
  fait dans le worktree.

```bash
node -e "const {pathToFileURL}=require('url');import(pathToFileURL('./tools/review-log/write.mjs').href).then(m=>{console.log(m.SCHEMA_VERSION);console.log(JSON.stringify(m.verifySha(require('os').homedir()+'/.claude','e4d8956')))})"
```

→ doit rendre `5`, puis un `reason` nommant le mode **« mal formé »** (et non
« absent du dépôt »).

```bash
node -e "console.log(require('fs').readFileSync(require('path').join(require('os').homedir(),'personal-hub','app','api','sdd','ingest','route.ts'),'utf8').match(/SUPPORTED_SCHEMAS.*/)[0])"
```

→ doit contenir `5`.

⛔ **Mais ce grep ne suffit PAS, et le prendre pour la précondition rejouerait le
défaut que D3 nomme.** Il lit un **fichier source local** ; la porte que la poussée
franchit est celle du consommateur **déployé** — `SDD_PUSH_URL` vise
`https://personal-hub-peach.vercel.app/api/sdd/ingest`, servi depuis le remote. Un
`SUPPORTED_SCHEMAS` élargi et commité sur le `main` local mais **non poussé** laisse
la production refuser `schema: 5`. Cas réellement rencontré : le 2026-09-03, SDD-23
était `merged` avec la constante déjà à `[1, 2, 3, 4, 5]` pendant que
`git -C "$HOME/personal-hub" status -sb` rendait `## main...origin/main [ahead 18]`.

**La précondition contraignante est donc double :**

```bash
cd "$HOME/personal-hub" && node "$HOME/.claude/tools/backlog/backlog.mjs" list | grep SDD-23
git -C "$HOME/personal-hub" status -sb | head -1
```

→ SDD-23 en **`shipped`** (pas `merged`), **et** aucun `ahead` sur `origin/main`.
Tant que les deux ne sont pas vrais, ce ticket n'aurait pas dû être lancé (D3).

## Challenge

Deux challengers vierges (lentilles **archi** et **sceptique**), dosage cas 2 —
signaux : changement de `schema` et dépendance externe. Ils n'ont lu que cette spec et
le code ; rien de la conversation de maturation n'a franchi la barrière. Issue de
chaque objection ci-dessous.

### Révisées

| # | Objection | Où elle atterrit |
|---|---|---|
| 1 | Le bump fait rougir `sdd-telemetry-coherence.test.js:1761`, que § Vérification déclarait sans raison de rougir | D4 (porteur listé) + § Vérification (rouge attendu, nommé) |
| 2 | Deux assertions `schema: 4` non déclarées dans le fichier autorisé (`:2246` dans un `toEqual` entier, `:2339`) | D4, avec le ⛔ de ne pas relâcher l'égalité entière |
| 3 | `shaVerifiedReason` n'existe nulle part ; le ⛔ « cesser de les supprimer, pas d'en créer » ferait livrer le ticket **sans son objet** | D1 — tableau refait à **deux gestes** (créer à la racine · cesser de retirer dans les findings) |
| 4 | Trois autres prescriptions invalidées non listées (`write.mjs:1233-1236`, `:1288-1290`, `skill-29.md:314-316`) | D2 — tableau des **quatre** porteurs à réécrire |
| 5 | `specs/skill-29.md` et `specs/skill-55.md` absents de la portée, alors que les trois bumps précédents les ont touchés | D4 |
| 6 | La clause de non-régression énumère des tests de `collectTranscriptMetrics`, sans rapport avec les trois champs — filet vacu | D2 — plages remplacées par 1814-1817, 1877-1887, 2409-2433 et `assertUnmeasuredInvariant:2204`, avec ⛔ sur les anciennes |
| 7 | Le « test de bijection » est mal localisé (`:1288` teste autre chose), et sa réciproque est **déjà** assertée | D1 (justification n° 1 re-pointée) + Tests cas 11 (passer par l'helper, ne pas écrire de test neuf) |
| 8 | Cas 10 satisfiable sans rien prouver : `buildRecord` est pure, deux `shaCheck` fabriqués diffèrent par construction | Tests — ⛔ « Composer, ne pas fabriquer » : passer par les fonctions de contrôle réelles |
| 9 | Piège du régime `true` : `refVerifiedReason: null` survivrait, invisible à la bijection (`nullPaths` ne le balaie pas) | D1 — ⚠️ dédié ; la condition de survie est la **valeur** du champ mesuré, pas la présence de la clé |
| 10 | Le `false` sans chaîne n'est pas spécifié ; `JSON.stringify` jette les `undefined` | D2 (repli symétrique, jamais `undefined`) + Tests cas 4 |
| 11 | Aucun test ne relit le **fichier écrit** — les 12 cas visent l'objet en mémoire | Tests cas 13 (`runMain` + relecture du JSON), avec ses deux précédents |
| 12 | La discernabilité n'est testée que pour `shaVerified` ; `refVerified` a 3 modes de `false`, `shaReachableFromBranch` 4 | Tests — table des modes par champ |
| 13 | `verifyFindingRefs` et `verifyRefReachableFromMain` non couvertes, alors qu'elles composent les chaînes persistées | Tests — non-régression **par fonction exportée** |
| 14 | La mutation-témoin ne couvre que les findings ; `shaVerified` n'a aucune suppression à restaurer | Tests — **deux** mutations, une par geste |
| 15 | Rayon de dégât surestimé : `groupBySchema` émet un POST par version, seul le lot `5` prendrait le 400 | D3 — rayon corrigé, et l'ordre n'est plus justifié par lui mais par le précédent SDD-11 |
| 16 | La précondition est un seul grep — celui que `skill-69.md:444-448` a déjà constaté insuffisant | D3 — ⛔ citant l'escalade, et l'énumération des lecteurs déléguée à SDD-23 |
| 17 | Le ticket est inexécutable au moment de passer en `todo` : D3 ordonne l'arrêt, le cas 12 exige le bump | D3 — la dépendance devient `blockedBy: SDD-23`, condition de **lancement**, pas d'exécution |
| 18 | Aucune commande rejouable sous PowerShell (`process.env.HOME` y est `undefined`) | § Vérification (⛔ nommé) + les trois commandes des sections amont passées à `os.homedir()` |
| 19 | Les commandes visent le checkout **live**, pas le worktree où le travail se fait | § Vérification — chemins **relatifs**, avec le motif |
| 20 | `commands/sdd-run-ticket.md:1689` continue de dire que `shaVerified` ne constate que l'existence — la surface qui induit la lecture fausse | D4 |
| 21 | Le message d'échec du test renvoie vers SDD-11 puis SDD-12, deux tickets **livrés** | D4 — message re-pointé sur SDD-23 |
| 22 | SKILL-56 a ajouté un champ de findings **sans bumper** : contre-exemple tu par la spec | D3 — ⚠️ confronté explicitement, arbitrage motivé (on bumpe : clé de premier niveau + registre `skill-55.md:159`) |
| 23 | Dépendance d'ordre externe non instruite, sans ticket en vol | **SDD-23 ouvert** dans `personal-hub` le 2026-09-03, et `blockedBy` posé |

### Défendue

**« Aucun lecteur outillé n'exploitera jamais les trois nouveaux champs ; le
consommateur stocke le record verbatim et `lib/sdd/*` ne lit ni `shaVerified` ni les
motifs »** (lentille archi). **Faux, et vérifié :**
`personal-hub/lib/sdd/kpi-pratique.ts:152-154` lit `cycle.record.shaVerified === false`
et pousse une phrase en dur. Il y a donc un lecteur outillé, et c'est **lui** qui
produit l'énoncé faux du § Symptôme.

⚠️ Objection fausse, mais **la plus utile des deux lots** : la vérifier a montré que le
défaut a deux moitiés — le producteur jette le motif, le consommateur en invente un —
et que livrer ce ticket seul ne changerait rien à l'écran. C'est ce qui a fait de
SDD-23 un ticket à deux gestes au lieu d'un élargissement de `SUPPORTED_SCHEMAS`.
