---
id: SKILL-125
title: Batcher les verifications d orchestrateur en un script a sortie JSON (Etapes 6.1, 6.2, 6.4, 6.6)
type: ticket
status: shipped
priority: must
blockedBy: SKILL-122, SKILL-123
exec:
  model: opus
  effort: xhigh
  review: deep
  matured: 2026-09-13
---

# SKILL-125

## Problème

Le coût dominant d'un cycle n'est pas la revue : c'est le contexte que l'orchestrateur
**relit à chacun de ses tours**. Mesure sur 217 cycles reconstruits, fenêtre allant du
spawn de l'implémenteur à l'écriture de la fiche :

| | `light` | `deep` |
|---|---|---|
| tours d'orchestrateur | 19 | 24 |
| dont appels shell | 14 | 16 |
| Δ `cacheRead` sur la fenêtre | **5,2 M** | **7,3 M** |

Soit 3 409 appels `Bash` cumulés. À côté, les sous-agents relecteurs sont rapportés à
90 k (`light`) et 452 k (`deep`) par cycle — et même en tenant ce compteur pour un
plancher (cf. SKILL-121), l'ordre de grandeur est sans appel : **le coût, c'est la
cérémonie de vérification, pas la revue**.

Or ces vérifications sont **indépendantes** les unes des autres. Jouées une par tour,
chacune paie un rejeu complet du contexte. Regroupées dans un script à sortie JSON,
l'orchestrateur passerait d'environ 20 tours à environ 10.

## Décision

### D1 — Un fichier NEUF, `tools/sdd/gate.mjs` ; le CONTRAT de `preflight.mjs` intact

Même dossier que `preflight.mjs`, **pas** le même fichier. Le motif est le nom :
`preflight` est ce qui se joue **avant** le lancement (Étapes 0 à 5.7) ; les constats
des Étapes 6.2, 6.4 et 6.6 se jouent **après**, entre deux spawns.

Ce qui reste intact est le **contrat** de `preflight.mjs` : ses deux verbes CLI
(`resolve`, `locate`), ses signatures exportées, ses champs JSON. Donc la table
`POINTS` de `__tests__/preflight-contract-bandeau-coherence.test.js` ne gagne
**aucune** entrée, et aucune section de `specs/skill-13.md` ni de `specs/skill-85.md`
ne devient fausse.

⚠️ **Amendée par [[SKILL-166]]** — ce contrat n'est plus intact : `locateImplementer`
gagne `ref` et rend `candidates` et `refError`, le verbe `locate` émet ces deux
champs et honore `--worktree` en same-repo, et `preflight.mjs` exporte
`branchRange`, auquel `rangeOf` délègue. La table `POINTS` gagne donc sept
entrées (`id: 'SKILL-166'`). Voir `specs/skill-166.md` § Portée 1, 2 et 6. Le
corps ci-dessus n'est pas réécrit.

⚠️ **Amendée par [[SKILL-234]]** — `preflight.mjs` n'a plus deux verbes CLI mais
cinq (`lot`, `deps`, `escalations-diff` s'ajoutent), exporte cinq fonctions de plus,
et un drapeau inconnu y fait désormais échouer en `2`. Voir `specs/skill-234.md`
§ Décision (D1, D5) et § Portée 1 et 6. Le corps ci-dessus n'est pas réécrit.

⚠️ **Une exception, et une seule, au « fichier non touché »** : l'en-tête de
`locateImplementer` (`tools/sdd/preflight.mjs`, l. 403-407) affirme
« Étape 6.1 de commands/sdd-run-ticket.md » — vrai aujourd'hui, faux demain, puisque
l'appel CLI passe par `gate.mjs`. Ce **commentaire** est amendé pour nommer ses deux
consommateurs. Un commentaire n'est pas le contrat : la garde du § Vérification exige
que le diff de ce fichier contre `main` ne porte **que** des lignes de commentaire.

⛔ **Le verbe CLI `locate` n'est PAS retiré**, bien que son unique appelant actuel
(`commands/sdd-run-ticket.md:645`) disparaisse : le retirer serait un changement de
contrat, et déclencherait tout ce que le paragraphe précédent évite.

`gate.mjs` **importe** `locateImplementer` depuis `./preflight.mjs` — il ne la
recopie pas. Cet import est licite : `preflight.mjs` n'exécute son wrapper CLI que
`invokedDirectly` (l. 635-642), l'importer ne lance rien. `gate.mjs` hérite du même
invariant d'autonomie : il n'importe **rien** de `tools/backlog/backlog.mjs` (bundle
généré), n'écrit nulle part, ne spawne aucun agent, ne monte aucun worktree.

⚠️ **Geste conventionnel, donc hors § Portée** (`rules/maturation.md`, § Portée
conventionnelle) — nommé ici pour que l'exécutant sache **où**, et avec sa réserve :
`specs/skill-14.md` § D4 prescrit « un unique appel
`node tools/sdd/preflight.mjs locate …` » à l'Étape 6.1, que D6 supersède. Le bandeau
de supersession se pose en tête de cette section-là. Réserve assumée, constatée :
`__tests__/bandeau-supersession-coherence.test.js` ne teste que le **helper**, aucune
table fermée n'enregistre les sections supersédées — un bandeau oublié ne rougit nulle
part.

### D2 — Trois verbes, un par MOMENT du cycle — pas un verbe unique

Les quatre étapes visées ne sont **pas** simultanées : un spawn de relecteur sépare
6.2 de 6.4, un spawn de correcteur sépare 6.4 de 6.6. Un verbe unique est donc
impossible ; le regroupement licite est celui des constats **contemporains** :

| Verbe | Étapes couvertes | Moment |
|---|---|---|
| `start` | 6.1 (localiser) **+** 6.2 (état de départ) | avant le spawn des relecteurs |
| `integrity` | 6.4 (le relecteur a-t-il écrit ?) | après les rapports |
| `dispositions` | 6.6 (les `corrigé (<sha>)` annoncés) | après le correcteur |

Gain exprimé en **critère**, pas en chiffre à croire : au terme du ticket, chacune des
quatre étapes ne prescrit **au plus un** bloc ```bash, et 6.1 et 6.2 partagent le leur
— soit **au plus trois** pour les quatre étapes réunies. ⛔ Ce critère ne se mesure pas
sur `^```bash` : mesuré sur `main`, les deux fences de l'Étape 6.6 sont **indentées de
deux espaces** (l. 1153 et 1173, elles vivent à l'intérieur d'une puce) et un ancrage
en début de ligne les rate — le § Vérification donne la forme qui les voit.

### D3 — Contrat JSON, verbe par verbe

Même forme que `preflight.mjs` : **un seul objet JSON** sur stdout, `null` pour ce qui
n'a pas pu être constaté, jamais une valeur inventée. Tout constat impossible porte en
plus son champ `*Error` : un `null` muet serait indiscernable d'un « rien à signaler ».

```
node <GATE> start --ticket <ID> --mode <same-repo|cross-repo> \
     --session-root <racine_cible> [--worktree <chemin>] [--ref main]
```
```json
{
  "verb": "start", "ticket": "SKILL-NN",
  "found": true, "worktree": "…", "sha": "…", "commitSubject": "…",
  "dirty": false, "dirtyOutput": "", "dirtyError": null,
  "ref": "main", "rangeCount": 1, "rangeError": null
}
```
`found: false` → tous les champs suivants sont à `null` : sans worktree localisé, il
n'y a rien à constater dessus.

⚠️ **Amendée par [[SKILL-166]]** — la liste des clés de `start` n'est plus de
douze mais de **treize** : `candidates` (les worktrees qui satisfont le
prédicat, dans l'ordre de `git worktree list`) s'y ajoute. Sous `found: false`,
`candidates` vaut `[]` (constat fait et vide, pas `null`), et `rangeError` porte
le `refError` de la localisation quand c'est la ref qui n'a pas pu être résolue.
Voir `specs/skill-166.md` § Portée 3. Le bloc ci-dessus n'est pas réécrit.

```
node <GATE> integrity --worktree <WORKTREE_IMPL> --sha-impl <SHA_IMPL>
```
```json
{
  "verb": "integrity", "worktree": "…",
  "dirty": false, "dirtyOutput": "", "dirtyError": null,
  "head": "…", "headError": null,
  "shaImpl": "…", "shaImplKnown": true, "shaImplResolved": "…",
  "headIsShaImpl": true
}
```

```
node <GATE> dispositions --worktree <WORKTREE_IMPL> --sha-impl <SHA_IMPL> \
     [--ref main] [--sha <sha annoncé>] …
```
```json
{
  "verb": "dispositions", "worktree": "…", "ref": "main",
  "shaImplKnown": true, "shaImplResolved": "…",
  "ancestry": "ancestor", "ancestryError": null,
  "range": [ { "sha": "…", "subject": "…" } ], "rangeError": null,
  "announced": [
    { "sha": "…", "known": true, "resolved": "…", "inRange": true,
      "isShaImpl": false, "subject": "…", "stat": "…", "error": null }
  ]
}
```

Quatre points du contrat qui ne se devinent pas :

1. **Deux références distinctes, jamais confondues.** `ancestry` se calcule contre
   **`HEAD`** — c'est le prédicat d'aujourd'hui,
   `merge-base --is-ancestor "<SHA_IMPL>" HEAD`, dont la seule fonction est de dire
   « est-ce que j'interroge le bon arbre ». `range` se calcule contre **`--ref`**
   (défaut `main`). Les câbler sur la même référence rendrait `ancestry:
   "not-ancestor"` à **chaque** cycle nominal, `<SHA_IMPL>` n'étant jamais dans `main`.
2. **Le triage de l'`ancestry` ne lit JAMAIS stderr.** Mesuré sur
   `git version 2.53.0.windows.2` : un SHA long inconnu rend
   `fatal: Not a valid commit name …`, un SHA **court** inconnu et une **référence
   cible absente** rendent tous deux `fatal: Not a valid object name …` — trois cas
   distincts, deux messages, aucun discriminant. Le triage passe donc par une
   **pré-résolution** : `git rev-parse --verify "<x>^{commit}"` sur `<SHA_IMPL>` puis
   sur `HEAD`. `<SHA_IMPL>` irrésoluble → `shaImplKnown: false` et
   `ancestry: "unknown-object"` ; `HEAD` irrésoluble → `"error"` ; les deux résolus →
   `merge-base --is-ancestor` sur le SHA **résolu**, `0` → `"ancestor"`, `1` →
   `"not-ancestor"`, tout autre code → `"error"` avec `ancestryError`.
   Rejouable :
   `git merge-base --is-ancestor abc1234 HEAD` et
   `git merge-base --is-ancestor HEAD nosuchref`.
3. **Court-circuit sur mauvais arbre.** Si `ancestry` n'est ni `"ancestor"` ni
   `"not-ancestor"`, `range` et `announced` sortent à **`null`** — non calculés. C'est
   la garde du 128 portée jusqu'au bout : constater une plage et des `show --stat` sur
   un arbre étranger produirait des faits vrais **à propos du mauvais dépôt**, que
   l'orchestrateur exploiterait. Dans l'ancienne prose, seul l'ordre des phrases de la
   puce l'empêchait.
4. **Toute comparaison de SHA porte sur des SHA RÉSOLUS.** `--sha-impl` comme chaque
   `--sha` passent par `git rev-parse --verify "<x>^{commit}"` ; `range[].sha` vient de
   `git log --format=%H %s`, jamais de `--oneline` (qui abrège). `headIsShaImpl`,
   `isShaImpl` et `inRange` comparent donc quarante caractères à quarante caractères —
   jamais un préfixe, jamais une chaîne recopiée. `--sha-impl` irrésoluble →
   `shaImplKnown: false`, et `headIsShaImpl` / `isShaImpl` sortent à `null`, pas à
   `false`.

`--sha` est **répétable** et **facultatif** : zéro correction annoncée rend
`announced: []` (une liste vide, distincte du `null` du court-circuit). `--ref` existe
pour que la plage soit **nommée** dans le contrat plutôt que gravée dans le code, pas
pour être changé en usage courant.

### D4 — La frontière : le script CONSTATE, le skill ARBITRE

Aucun champ nommé `stop`, `ok`, `abort`, `verdict`, ni aucun message d'arrêt : les
conduites d'arrêt restent dans `commands/sdd-run-ticket.md`, le fichier que
l'utilisateur relit.

Corollaire sur les **codes de sortie**, qui n'est pas un détail : un constat
défavorable — worktree sale, `headIsShaImpl: false`, `ancestry: "unknown-object"`,
`rangeError` non nul — sort en **code 0**, avec le champ qui le dit. Seuls sortent en
non-zéro les échecs qui ne sont pas des constats : **2** pour des arguments manquants,
invalides, inconnus ou valués sans valeur (même convention que `preflight.mjs`,
l. 576-596) ; **1** pour une exception ou un `git` introuvable. Faire sortir un constat
défavorable en non-zéro ramènerait la décision dans l'outil : le skill brancherait sur
le code plutôt que de lire le JSON.

`gate.mjs` porte son **propre** `parseArgs` : celui de `preflight.mjs` (l. 453-465) ne
sait pas produire un drapeau répétable, et **avale en silence** tout drapeau inconnu
dans `_` ainsi qu'un drapeau valué en fin d'`argv` (`argv[++i]` vaut `undefined`). Les
deux comportements sont exclus ici.

### D5 — Les six gardes, une par une

Aucune ne disparaît ; chacune change de **porteur** et garde un rouge à elle. Chaque
test nommé en colonne de droite porte, au-dessus de lui, le commentaire `⚠️ Mutation
témoin :` décrivant la mutation qui doit le faire rougir — la convention du dépôt.

| Garde (aujourd'hui) | Porteur après | Ce qui l'atteste |
|---|---|---|
| 6.2 — `git status --porcelain` avant revue : le diff relu ne serait pas celui de `<SHA_IMPL>` | `start.dirty` / `dirtyOutput` / `dirtyError`, **plus** la puce du skill « `dirty !== false` → STOP » | les cas de `statusOf` — *propre*, *fichier modifié non commité*, *fichier non suivi*, *chemin qui n'est pas un dépôt* — et ceux du verbe `start` — *worktree SALE*, *worktree qui n'est pas un dépôt* ; **plus** le cas de câblage *la puce de 6.2 branche sur `dirty !== false`, pas `=== true`* |
| 6.4 — `status` **et** `rev-parse HEAD` : « les deux sont nécessaires », `status` seul est vide après un `git commit` | `integrity.dirty` **et** `integrity.headIsShaImpl` | le cas *un relecteur a COMMITÉ → `dirty: false` **mais** `headIsShaImpl: false`* ; **plus** le cas de câblage *l'Étape 6.4 dit toujours que les deux constats sont nécessaires, et les nomme par leurs deux champs* |
| 6.6 — détecteur de mauvaise cible : exit **128** ≠ régime « amendé » | `ancestry: "unknown-object"`, valeur **distincte** de `"not-ancestor"`, **plus** le court-circuit de D3.3 | les cas *SHA long inconnu* et *SHA court inconnu*, dont l'assertion vérifie explicitement que ce n'est **pas** `"not-ancestor"` ; **plus** le cas *court-circuit — `range: null` ET `announced: null`*. Aplatir les deux valeurs, ou calculer `range` malgré un `"unknown-object"`, doit rougir |
| 6.6 — l'ensemble légitime se calcule **contre `main`**, jamais contre `<SHA_IMPL>` | `dispositions.range` via `--ref` (défaut `main`) | les cas *un commit déjà contenu dans `ref` est absent de la plage*, *un commit de branche sœur est absent de la plage*, et *`--ref` explicitement passé est honoré*. Garde de **comportement**, pas de littéral |
| 6.6 — `<SHA_IMPL>` appartient à la plage et n'est **jamais** une correction | `announced[].isShaImpl`, indépendant de `inRange` | le cas *`<SHA_IMPL>` annoncé → `inRange: true` **et** `isShaImpl: true`* |
| 6.6 — le contenu se vérifie sur le **SHA annoncé**, jamais sur la pointe | `announced[].stat` / `subject` | le cas *fixture où `HEAD` diffère du SHA annoncé → `stat` et `subject` sont ceux du SHA annoncé* |

⚠️ **Cette colonne nomme des cas, jamais des rangs** (SKILL-125, escalade E1 (b),
refermée le 2026-09-13). Une insertion dans le § Tests décale les numéros et périme
en silence tout renvoi chiffré ; le libellé, lui, survit. Le rattachement effectif se
constate dans `__tests__/sdd-gate-coherence.test.js`, sur les commentaires
`GARDE D5 —` posés en tête des `describe` concernés :
`grep -n "GARDE D5" __tests__/sdd-gate-coherence.test.js`.

Constat de méthode, mesuré et non supposé : `tools/review-log/write.mjs` porte déjà un
`runIsAncestor` (l. 1402) qui **rabat** le 128 en `verified: false`, par doctrine
documentée (SKILL-56). ⛔ **Ne pas le réutiliser** : ce rabattement est l'inverse de ce
que la garde de 6.6 exige. `gate.mjs` porte, au-dessus de son triage, un commentaire
croisé nommant `write.mjs:1402` et ce motif — pour qu'un ticket d'« harmonisation » ne
puisse pas effacer la distinction en croyant réparer une incohérence.

### D6 — Réécriture des quatre étapes, et de la clause qui les cite

**Forme de l'appel, dans les quatre cas** : le chemin du script est résolu en
**absolu**, exactement comme `PREFLIGHT` l'est aux l. 117 et 644 —
`GATE="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd','gate.mjs'))")"`.
⛔ Jamais `node tools/sdd/gate.mjs` en relatif : en cycle cross-repo le cwd de
l'orchestrateur est le **dépôt cible**, et la famille D2 de
`commands-shape-coherence.test.js` ne l'attraperait pas (elle ne vise que `~/`).

- **6.1** — l'appel `preflight locate` devient l'appel `gate.mjs start` ; le skill lit
  `found` / `worktree` / `sha` comme avant. Le paragraphe « ⚠️ Nuance transcription »
  et l'impératif « `<SHA_IMPL>` repris **verbatim du champ JSON** » sont **conservés
  mot pour mot** — `__tests__/commands-shape-coherence.test.js:3391` les exige. Le
  skill gagne une conduite neuve : `found: true` **mais** `rangeCount: 0` → STOP,
  worktree résiduel (voir § Hors-scope, le défaut de `locate`).

  ⚠️ **Amendée par [[SKILL-166]]** — le motif « résiduel » est devenu faux : la
  localisation lit désormais la plage, et un worktree sans commit propre n'est
  plus retenu. La conduite reste, repliée en une ligne **défensive**
  (`rangeCount: 0` ou `rangeError` non nul avec `found: true`), et l'Étape 6.1
  gagne la conduite `candidates` plus d'un → rejeu `--worktree`. Voir
  `specs/skill-166.md` § Portée 4. La puce ci-dessus n'est pas réécrite.
- **6.2** — le bloc ```bash disparaît (le constat vient du même appel qu'en 6.1) ; la
  conduite devient « `dirty !== false` → STOP » — formulation qui couvre `true`
  **et** `null` (worktree disparu, chemin qui n'est pas un dépôt), là où
  « `dirty: true` » laisserait passer le second. ⚠️ Tout ce qui **précède** ce constat
  dans l'étape est conservé intact : le dosage, le raccourci `none` et sa borne à la
  SECONDE source (`__tests__/escalation-wiring-coherence.test.js:1170`), le renvoi à
  l'Étape 6.8 (`__tests__/review-log-wiring-coherence.test.js:237`), et le saut de la
  gate entière en `none` (`__tests__/sdd-reviewer-wiring-coherence.test.js:99`).
- **6.4** — les deux commandes deviennent l'appel `gate.mjs integrity`. La phrase
  « **les deux sont nécessaires** » est **conservée**, réécrite sur les deux champs
  (`dirty` **et** `headIsShaImpl`) : c'est elle qui porte le motif.
- **6.6** — les deux blocs ```bash de la puce « Vérifie les `corrigé (<sha>)` »
  deviennent l'appel `gate.mjs dispositions`. La doctrine de la puce reste **dans le
  skill**, réécrite sur les champs : l'avertissement ⛔ sur `"unknown-object"` et le
  court-circuit qu'il déclenche, le calcul contre `main`, l'exclusion de `<SHA_IMPL>`,
  le contenu lu sur le SHA annoncé, et l'interdiction de brancher une conduite sur
  `"ancestor"` / `"not-ancestor"` — le diagnostic reste un diagnostic.

**Deux conduites neuves, sans lesquelles un champ du contrat n'a pas de lecteur** :
`ancestry: "error"` → STOP, même conduite que `"unknown-object"` (on ne sait pas si
l'arbre est le bon) ; `rangeError` non nul → STOP, sans quoi `range: null` rendrait
tous les `corrigé` `inRange: false` et l'orchestrateur accuserait l'implémenteur de
dispositions mensongères. Cas nominal de ce second : un dépôt cible dont la branche
d'intégration ne s'appelle pas `main`.

**Régime à ne pas écraser** : en dosage `none`, l'Étape 6.1 s'exécute mais l'Étape 6.2
**saute son constat**. `gate.mjs start` rend donc `dirty` dans tous les dosages, mais
le skill **ne le lit pas** en `none` — sinon un cycle `none` s'arrêterait à 6.2 là où
il s'arrête aujourd'hui à 6.7. Cette phrase figure dans le skill, pas seulement ici, et
le test 43 l'ancre.

**Clause à corriger, sinon elle ment** : § Règles strictes, l. 1589-1592 — « la
garantie réelle est le `git status --porcelain` avant/après, **que tu constates
toi-même** (Étapes 6.2 et 6.4) ». Après ce ticket l'orchestrateur constate **par
l'outil qu'il invoque**. La clause est réécrite en ce sens, sans perdre ce qu'elle
porte : la consigne read-only du relecteur est déclarative, et ces deux constats sont
la seule garantie réelle. Test 44.

### D7 — Les tests de cohérence existants sont RE-POINTÉS, jamais supprimés

`__tests__/dispositions-control-coherence.test.js`, premier `describe` (SKILL-80,
l. 163-457), ancre dix `it` sur les commandes littérales de la puce de l'Étape 6.6,
via l'extracteur `controlBullet` (l. 106). Déplacer les commandes le fait rougir.

**Principe du re-pointage** : ce qui portait sur une **commande** devient une garde de
**comportement** (un test sur fixture, § Tests), jamais une assertion textuelle sur le
source de `gate.mjs`. Motif : une assertion textuelle sur un `.mjs` est satisfaisable
par un **commentaire**, et le dépôt a déjà payé ce mode de défaillance
(`memory/candidates/candidate-extraction-publiee-sans-garde-de-derive.md`). Ce qui
portait sur une **doctrine** reste où il est, ancré sur la puce du skill.

⛔ **Le re-pointage se fait assertion par assertion, pas `it` par `it`.** L'`it` de la
l. 325 en porte quatre — dont deux `toBe(1)` comptant que `log --oneline` et
`show --stat` ne sont prescrits **qu'une fois** (contre-garde à « une commande par
régime »), et la contre-borne interdisant à l'avertissement 128 de prescrire quoi que
ce soit sur le SHA annoncé. Les deux comptes deviennent des comptes sur le **source de
`gate.mjs`** (une seule occurrence de chaque commande git) ; la contre-borne reste sur
la puce. Aucune assertion n'est supprimée sans que sa garde ait une destination
nommée au § Tests.

Les `describe` suivants (SKILL-105, SKILL-123) ne portent pas sur les commandes et
restent verts : leur ancre est `puceDispositions` / `puceControleU` / `etape66`, pas
`controlBullet`.

## Portée

- **`tools/sdd/gate.mjs`** — fichier neuf. Fonctions exportées : `resolveCommit`,
  `statusOf`, `headOf`, `ancestryOf`, `rangeOf`, `describeAnnounced`, `parseArgs`,
  `main(argv)`. Chacune prend un injecteur `run` par défaut `spawnSync`, comme
  `tools/review-log/write.mjs`, pour que les chemins d'erreur soient testables sans
  fabriquer un dépôt cassé. Import unique vers un module local : `locateImplementer`
  depuis `./preflight.mjs`.
- **`__tests__/sdd-gate-coherence.test.js`** — fichier neuf, nommé d'après son
  **sujet** (la gate : le script **et** son câblage dans le skill), jamais d'après le
  ticket. Livré dans le **même commit** que `gate.mjs`. ⚠️ L'obligation vient de la
  pratique **constatable de ce dépôt**, pas de la règle `lib/` du `CLAUDE.md` global,
  qui nomme `lib/` et `db/repo/` et **pas** `tools/` : chaque outil de `tools/` a son
  fichier de test (`sdd-preflight-coherence`, `review-log-write-coherence`,
  `agent-defs-coherence`). Constat rejouable : `ls tools/*/ __tests__/`.
- **`commands/sdd-run-ticket.md`** — Étapes 6.1, 6.2, 6.4 et 6.6 réécrites (D6) ;
  § Règles strictes, la clause « que tu constates toi-même ». Les substitutions
  nouvelles (`<GATE>` notamment) sont déclarées dans la section « Substitutions
  résolues à cette étape » de leur étape (garde F3 de `commands-shape-coherence`).
- **`__tests__/dispositions-control-coherence.test.js`** — premier `describe`
  re-pointé assertion par assertion (D7). Les autres `describe` ne sont pas touchés.
- **`__tests__/skill-size-ceiling-coherence.test.js`** — `PLAFOND_SKILL` (l. 494)
  **sera franchi, ce n'est pas une éventualité** : mesuré ce jour, le skill pèse
  **exactement** 103 547 octets (LF, UTF-8) pour un plafond de 103 547 — marge
  **nulle**, et D6 ajoute plus qu'il ne retire. Le rehaussement, avec son commentaire
  daté nommant ce que le ticket ajoute, est un item de portée à part entière (c'est la
  condition 3 de la portée conventionnelle : scinder, comprimer ou escalader sont des
  alternatives réelles, donc le geste se décide). ⛔ Ne pas le **baisser** si le
  fichier maigrit : le plafond n'est pas une cible (SKILL-27, D9) et l'assertion est un
  `toBeLessThanOrEqual` (l. 1202). Mesure rejouable :
  `node -e "const s=require('fs').readFileSync('commands/sdd-run-ticket.md','utf8').replace(/\r\n/g,'\n');console.log(Buffer.byteLength(s,'utf8'))"`.

## Hors-scope

- **Étape 6.7** — son `git status --porcelain` et son `git rev-parse --abbrev-ref HEAD`
  (l. 1314-1316) ne sont **pas** batchés. Motif de fond, pas le titre du ticket : son
  constat est contemporain de l'**intégration**, pas de la revue — il porte sur l'état
  du worktree au moment où `/send` va le rebaser, et il porte en plus une garde de
  **branche** que les trois verbes de D2 n'ont pas. Le batcher exigerait un quatrième
  verbe dont le moment est celui de `/send` : c'est un autre ticket.
- **Le défaut de `locate`** — documenté et daté :
  `memory/candidates/candidate-locate-designe-un-worktree-residuel.md` (cycle PRECON-07,
  2026-09-13). `locateImplementer` retient un worktree **résiduel** dès que son sujet de
  commit contient l'id, en `found: true` silencieux. ⛔ **Ce ticket ne corrige pas
  `locate`** — ce serait un changement de contrat, que D1 exclut. Il ne fait que
  **rendre le défaut visible** : `start` rend `rangeCount`, et le skill stoppe sur
  `rangeCount: 0`. C'est exactement le croisement (`git log main..HEAD`) qui a rattrapé
  l'incident ; le corriger dans `locate` reste à instruire par `/reflect`.

  ⚠️ **Amendée par [[SKILL-166]]** — le défaut est corrigé dans `locate` : un
  worktree n'est retenu que si sa plage `main..HEAD` porte un commit du ticket.
  Voir `specs/skill-166.md` § Correction attendue. La puce ci-dessus n'est pas
  réécrite.
- **`tools/review-log/write.mjs`** — non modifié. Constat fait au passage, mesuré sur
  `git version 2.53.0.windows.2` : `git merge-base --is-ancestor <sha long inconnu> HEAD`
  rend `fatal: Not a valid commit name <sha>`, que `NOT_A_VALID_OBJECT_RE`
  (`/not a valid object name/i`, l. 1399) ne matche **pas** — ce 128-là y retombe en
  `verified: null`. Divergence réelle, mais elle vit dans le vérificateur de refs de
  findings (SKILL-56), pas dans la gate : **ne pas la corriger ici**. Rejouable :
  `git merge-base --is-ancestor 0123456789012345678901234567890123456789 HEAD`.
- **Le contrat de `preflight.mjs`** — ni verbe ajouté, ni verbe retiré, ni signature
  changée, ni champ JSON touché ; seul un commentaire d'en-tête est amendé (D1).

  ⚠️ **Amendée par [[SKILL-166]]** — ce contrat a depuis changé : signature de
  `locateImplementer` étendue (`ref`), champs `candidates` et `refError` ajoutés
  au JSON de `locate`, export `branchRange`. Voir `specs/skill-166.md` § Portée 2.
  La puce ci-dessus n'est pas réécrite.

  ⚠️ **Amendée par [[SKILL-234]]** — trois verbes ajoutés (`lot`, `deps`,
  `escalations-diff`), cinq exports, un champ `blockedBy` au retour de
  `resolveTicket`, et le refus d'un drapeau inconnu. Voir `specs/skill-234.md`
  § Portée 1 et 6. La puce ci-dessus n'est pas réécrite.
- **Le découpage de `commands/sdd-run-ticket.md`** — SKILL-122 a déjà sorti l'Étape
  6.6.5 vers `steps/escalades.md`. Ce ticket ne sort rien de plus vers `steps/` : il
  rehausse le plafond (§ Portée), il ne déménage pas.

## Tests

Tous dans `__tests__/sdd-gate-coherence.test.js` sauf mention contraire. Fixtures :
dépôts git **temporaires** (`fs.mkdtempSync`), jamais le dépôt réel — même discipline
que `__tests__/sdd-preflight-coherence.test.js`. ⚠️ Chaque fixture crée sa branche
**explicitement** (`git init -b main`) : mesuré sur cette machine,
`git config --get init.defaultBranch` rend `master`, et un `git init` nu ferait tomber
les cas 11-13 et 32 dans le cas 14.

**`resolveCommit(worktree, rev, run)`**
1. SHA plein connu → le même, 40 caractères.
2. SHA **court** connu → résolu à 40 caractères.
3. `HEAD` → 40 caractères.
4. rev inconnue → `null` + `error` non nul (aucun parsing de stderr dans le triage
   appelant).

**`statusOf(worktree, run)`**
5. worktree propre → `{ dirty: false, output: '', error: null }`.
6. fichier modifié non commité → `dirty: true`, `output` cite le fichier.
7. fichier **non suivi** → `dirty: true` (`--porcelain` le remonte en `??`).
8. chemin qui n'est pas un dépôt git → `dirty: null` **et** `error` non nul, jamais
   `dirty: false`.

**`headOf(worktree, run)`**
9. dépôt avec commit → 40 caractères hexadécimaux, `error: null`.
10. dépôt sans commit → `null` + `error` non nul.

**`ancestryOf(worktree, shaImpl, run)`** — seconde référence toujours `HEAD` (D3.1)
11. SHA ancêtre de `HEAD` → `"ancestor"`.
12. SHA existant mais sur une **branche sœur** → `"not-ancestor"`.
13. SHA long **inconnu** → `"unknown-object"`, et l'assertion vérifie explicitement que
    ce n'est **pas** `"not-ancestor"`.
14. SHA **court** inconnu → `"unknown-object"` lui aussi — le cas que le stderr rend
    indiscernable d'une ref absente (D3.2).
15. dépôt sans `HEAD` résoluble → `"error"` avec `ancestryError` non nul.

**`rangeOf(worktree, ref, run)`**
16. deux commits propres à la branche → deux entrées `{ sha, subject }`, `sha` à **40
    caractères** (garde contre `--oneline`), dans l'ordre de `git log`.
17. un commit déjà contenu dans `ref` → **absent** de la plage.
18. un commit d'une branche **sœur** → **absent** de la plage.
19. `ref` introuvable → `range: null` + `rangeError` non nul.
20. `ref` explicitement passé (`--ref master` sur une fixture à branche `master`) →
    honoré ; la plage est calculée contre elle.

**`describeAnnounced(worktree, shas, range, shaImpl, run)`**
21. SHA annoncé présent dans la plage → `inRange: true`, `isShaImpl: false`.
22. `<SHA_IMPL>` annoncé → `inRange: true` **et** `isShaImpl: true`.
23. SHA **court** annoncé → `resolved` à 40 caractères, `inRange` calculé sur le
    résolu, jamais sur une comparaison de préfixe.
24. SHA inconnu du dépôt → `known: false`, `resolved: null`, `inRange: false`,
    `error` non nul.
25. fixture où `HEAD` **diffère** du SHA annoncé → `stat` et `subject` sont ceux du SHA
    **annoncé**.
26. `shaImpl` irrésoluble → `isShaImpl: null` pour chaque entrée, jamais `false`.
27. liste vide → `[]`, sans erreur.

**`parseArgs(argv)`**
28. `--sha` répété trois fois → trois valeurs, **dans l'ordre des drapeaux**.
29. drapeau **inconnu** → refusé (le résultat le signale), jamais avalé en silence.
30. drapeau valué **en fin d'argv sans valeur** → refusé, jamais une valeur `undefined`
    poussée dans la liste.
31. `--ref` absent → défaut `main`.

**`main(argv)` — verbe `start`**
32. `--ticket` / `--mode` / `--session-root` manquant → code **2**.
33. `--mode` hors `same-repo` / `cross-repo` → code **2**.
34. `cross-repo` sans `--worktree` → code **2**.
35. implémenteur introuvable → code **0**, `found: false`, tous les champs suivants à
    `null`.
36. cas nominal → code **0**, JSON portant **exactement** les champs énumérés au
    bloc `start` de D3 — l'ensemble des clés, jamais leur compte (SKILL-125,
    escalade E1 (a), refermée le 2026-09-13).
37. worktree sale → code **0** (c'est un constat, D4), `dirty: true`.
38. worktree qui n'est pas un dépôt → code **0**, `dirty: null` **et** `dirtyError` non
    nul.
39. worktree localisé dont la plage est **vide** (fixture reproduisant le worktree
    résiduel du candidat PRECON-07) → `found: true` **et** `rangeCount: 0`.

⚠️ **Amendée par [[SKILL-166]]** — deux cas de ce groupe ne décrivent plus ce
que garde `__tests__/sdd-gate-coherence.test.js`. Le cas 39 est inversé : la
même fixture (plage vide) rend désormais `found: false`, `candidates: []`, parce
que la localisation lit la plage `main..HEAD`. Le cas 35 sort `candidates` à
`[]` et non à `null`, et `rangeError` y porte la ref non résolue s'il y a lieu.
Voir `specs/skill-166.md` § Tests. Les cas ci-dessus ne sont pas réécrits.

**`main(argv)` — verbe `integrity`**
40. `--worktree` ou `--sha-impl` manquant → code **2**.
41. propre et `HEAD` = `<SHA_IMPL>` → `dirty: false`, `headIsShaImpl: true`.
42. **un relecteur a commité** → `dirty: false` **mais** `headIsShaImpl: false`.
43. un relecteur a laissé du non-commité → `dirty: true`, `dirtyOutput` non vide.
44. `--sha-impl` tronqué à 39 caractères mais résoluble → `shaImplKnown: true` et
    `headIsShaImpl: true` sur un worktree intact (garde contre le faux STOP).

**`main(argv)` — verbe `dispositions`**
45. `--worktree` ou `--sha-impl` manquant → code **2**.
46. aucun `--sha` → `announced: []`, `range` rendu quand même.
47. `<SHA_IMPL>` inconnu du dépôt → `ancestry: "unknown-object"`, **`range: null` et
    `announced: null`** (court-circuit, D3.3), code **0**.
48. `ref` introuvable → `rangeError` non nul, code **0**.
49. cas nominal avec trois `--sha` → trois entrées dans l'ordre, code **0**.

**Frontière (D4), autonomie (D1), orchestrateur**
50. aucune sortie JSON des trois verbes ne porte de champ `stop`, `ok`, `abort` ni
    `verdict` — assertion sur les **clés rendues**, pas sur une lecture du source.
51. injecteur `run` qui **lève** → code **1**, jamais 0 ni 2.
52. verbe inconnu → code **2** et message d'usage nommant les trois verbes.
53. `gate.mjs` n'importe **rien** de `tools/backlog/` ; son seul import local est
    `./preflight.mjs`. Assertion sur le source lu, grossière et assumée comme telle.
54. `gate.mjs` ne contient ni `worktree add`, ni écriture de fichier, ni spawn d'agent
    — les trois autres invariants d'autonomie de D1, même garde grossière.

**Câblage du skill** (même fichier, `describe` séparé — le sujet est la gate)
55. la puce de l'Étape 6.2 branche sur `dirty !== false`, **pas** sur `dirty === true`.
56. l'Étape 6.4 dit toujours que **les deux** constats sont nécessaires, et les nomme
    par leurs deux champs.
57. l'Étape 6.2 porte la clause « en dosage `none`, `dirty` n'est pas lu ».
58. le § Règles strictes ne dit plus « que tu constates toi-même » sans dire par quel
    outil, et nomme toujours les Étapes 6.2 et 6.4.
59. les quatre étapes résolvent le chemin du script par `homedir()`, jamais en relatif.
60. l'Étape 6.1 porte la conduite `rangeCount: 0` → STOP.

**Re-pointage de `__tests__/dispositions-control-coherence.test.js`** (D7) — les dix
`it` du premier `describe`, chacun avec sa destination :

| `it` (l.) | Destination |
|---|---|
| « ne prétend plus qu'un `--amend` fait sortir la plage en erreur » (169) | **inchangé** — prose de la puce |
| « prescrit toujours le prédicat `merge-base --is-ancestor` » (181) | **re-pointé en comportement** : tests 11-15 ; la puce, elle, doit nommer le champ `ancestry` et ses quatre valeurs |
| « prescrit la plage `main..HEAD` et ne prescrit plus `<SHA_IMPL>..HEAD` » (197) | **re-pointé en comportement** : tests 17, 18, 20 ; plus une assertion sur le **défaut** `ref = 'main'` de `gate.mjs` (test 31), jamais sur un littéral `main..HEAD` dans le source |
| « exclut nommément `<SHA_IMPL>` » (218) | **inchangé** dans la puce, **plus** le test 22 |
| « vérifie le contenu sur le SHA annoncé, jamais `show --stat HEAD` » (244) | **re-pointé en comportement** : test 25 |
| « ne prescrit plus que le SHA annoncé doive être `HEAD` » (267) | **inchangé** — prose |
| « ne branche aucune conduite sur exit 0 / exit 1 » (325) — **quatre assertions** | (a) pas de sous-puce de régime → **inchangé** ; (b) « régime » une seule fois → **inchangé** ; (c) les deux `toBe(1)` sur `log` / `show` → **re-pointés** sur le source de `gate.mjs` (une occurrence de chaque commande git) ; (d) contre-borne du ⛔ 128 → **inchangée** |
| « avertit que exit 128 n'est PAS le régime amendé » (385) | **réécrit** sur `ancestry: "unknown-object"` ; l'avertissement ⛔ reste dans la puce, et gagne le court-circuit de D3.3 |
| « le prédicat précède la plage » (404) | **remplacé** par une garde plus forte : le court-circuit (test 47). L'ordre textuel ne garantissait rien une fois le calcul groupé dans un seul appel |
| « le contrôle `U` et la distinction `R`/`U` restent inchangés » (427) | **inchangé** — ancré sur `etape66` |

**Non-régression, fichiers à garder verts sans les modifier** :
`commands-shape-coherence.test.js` (F1, F2, F3, R1, D2/SKILL-08, et l'assertion
l. 3391 sur l'Étape 6.1), `escalation-wiring-coherence.test.js` (l. 1170),
`review-log-wiring-coherence.test.js` (l. 237),
`sdd-reviewer-wiring-coherence.test.js` (l. 99),
`sdd-preflight-coherence.test.js` (intégralement),
`preflight-contract-bandeau-coherence.test.js` (aucune entrée ajoutée à `POINTS`).

## Vérification

⚠️ Commandes en syntaxe **POSIX** (`$HOME`, `&&`, `$(…)`) : outil **Bash**, pas
PowerShell. Sauf mention contraire, le répertoire courant est le **worktree du
ticket** — pas le checkout de base, où rien du travail n'existe.

**0. Environnement.** Le worktree vit hors de l'arborescence du dépôt et `node_modules/`
y est gitignoré : constater **dans le worktree**, jamais dans `$HOME/.claude`.

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

**1. Suite complète** — le seul verdict qui compte :

```bash
npm test
```

**2. Ciblé.** ⛔ `vitest` **ignore en silence** un motif sans correspondance : le `ls`
du fichier neuf est dans la **même** commande, sans quoi la ligne reste verte si
`sdd-gate-coherence.test.js` n'a jamais été écrit.

```bash
ls __tests__/sdd-gate-coherence.test.js && npx vitest run sdd-gate dispositions-control sdd-preflight commands-shape escalation-wiring review-log-wiring sdd-reviewer-wiring preflight-contract-bandeau skill-size-ceiling
```

**3. Contrat de `preflight.mjs` intact (D1).** ⛔ Pas un `git diff` nu — vide par
construction dès que le travail est commité. Le diff se prend **contre `main`**, et ne
doit porter que des lignes de **commentaire** :

```bash
git diff main..HEAD -- tools/sdd/preflight.mjs
```

**4. Critère de D2** — ancrage tolérant à l'indentation (les fences de 6.6 sont
indentées de deux espaces), et `|| true` parce qu'un `grep -c` à `0` sort en code 1 :

```bash
for bornes in '6\.1 /,/^## Étape 6\.3 ' '6\.4 /,/^## Étape 6\.4\.5 ' '6\.6 /,/^## Étape 6\.6\.5 '; do awk "/^## Étape $bornes/" commands/sdd-run-ticket.md | grep -cE '^ *```bash' || true; done
```

Attendu : **au plus 1 par étape**, et au plus 3 au total. Point de départ mesuré sur
`main` avec la **même** commande, à comparer et non à croire : `2`, `1`, `2`.

**5. Les trois verbes tournent pour de vrai**, une fois le commit `feat(SKILL-125)`
posé (avant, `start` rendrait `found: false` — `locateImplementer` décide `found` sur le
sujet du HEAD) :

```bash
GATE="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd','gate.mjs'))")"
node "$GATE" start --ticket SKILL-125 --mode same-repo --session-root "$HOME/.claude"
node "$GATE" integrity --worktree "$PWD" --sha-impl "$(git rev-parse HEAD)"
node "$GATE" dispositions --worktree "$PWD" --sha-impl "$(git rev-parse HEAD)" --sha "$(git rev-parse HEAD)"
```

Attendu : `start` → `found: true`, `dirty: false`, `rangeCount ≥ 1` ;
`integrity` → `headIsShaImpl: true` ; `dispositions` → `ancestry: "ancestor"`,
et l'unique entrée `announced` à `inRange: true` **et** `isShaImpl: true` — la garde
5 de D5, constatée en vrai sur ce ticket-là.

⚠️ **Amendée par [[SKILL-166]]** — la parenthèse « `locateImplementer` décide
`found` sur le sujet du HEAD » n'est plus vraie : il le décide sur la plage
`main..HEAD`, dont au moins un sujet doit porter `(<ID>)`. Joué avant le commit
du ticket, `start` rend toujours `found: false`, mais faute de commit dans la
plage. Voir `specs/skill-166.md` § Correction attendue. Le point ci-dessus n'est
pas réécrit.

**6. Plafond.** La mesure, avant de rehausser :

```bash
node -e "const s=require('fs').readFileSync('commands/sdd-run-ticket.md','utf8').replace(/\r\n/g,'\n');console.log(Buffer.byteLength(s,'utf8'))"
```

**7. Aucun garde perdu** — c'est la contrainte de séquence du § Matière. Chacune des
six lignes de D5 a son test nommé au § Tests, et chacun de ces tests porte au-dessus de
lui son commentaire `⚠️ Mutation témoin :` décrivant la mutation qui doit le faire
rougir. La convention du dépôt est de **rejouer** ces mutations ; si le harnais refuse
l'édition temporaire, le dire dans le rapport plutôt que de l'omettre.

## Matière pour la maturation (non arbitrée)

> ⚠️ **Arbitrée depuis, par D1 à D7 et par la section `## Challenge` ci-dessous.** Ce
> qui suit est conservé comme trace de l'énoncé initial et ne prescrit **plus** : en
> cas d'écart, c'est la § Décision qui fait foi — en particulier son inventaire des
> gardes (D5), qui remplace le tableau ci-dessous.

**⚠️ Ticket le plus risqué de la vague.** Ces commandes ne sont pas de la décoration :
ce sont des **gardes**, et le skill le dit de chacune. Les déplacer d'un fichier relu
par un humain vers un `.mjs`, c'est lui faire porter **tous** les gardes, avec ses
propres tests. Le § Tests doit les énumérer **un par un**, pas globalement.

Inventaire des gardes à préserver — à **vérifier dans le fichier**, pas à recopier
d'ici :

| Étape | Commande | Ce qu'elle garde |
|---|---|---|
| 6.2 | `git status --porcelain` (avant revue) | travail non commité : le diff relu ne serait pas celui de `<SHA_IMPL>` |
| 6.4 | `git status --porcelain` **et** `git rev-parse HEAD` (après revue) | un relecteur qui a écrit. « Les deux sont nécessaires » : `status` seul est vide après un `git commit` |
| 6.6 | `git merge-base --is-ancestor` | **détecteur de mauvaise cible** : exit **128** = mauvais arbre, et ce n'est *pas* le régime « amendé ». Lire 128 comme « pas 0 » certifierait le HEAD d'un arbre étranger |
| 6.6 | `git log --oneline main..HEAD` + `git show --stat <sha>` | la disposition mensongère : un SHA hors plage, ou `<SHA_IMPL>` réannoncé comme correction |

Deux pièges déjà écrits dans le skill, et qui doivent survivre au regroupement :

- l'ensemble des SHA légitimes se calcule **contre `main`**, jamais contre
  `<SHA_IMPL>`, qu'un amend ou un rebase périme en silence ;
- le nombre de corrections se vérifie sur le `show --stat` du commit annoncé, **jamais
  sur la pointe** — un `chore(backlog): new <id>` licite peut l'occuper.

**Frontière à poser.** Le script **constate**, il n'**arbitre** pas : les conduites
d'arrêt restent dans le skill, qui lit le JSON. Un script qui déciderait de stopper
déplacerait la décision hors du fichier que l'utilisateur relit.

**Où il vit.** `tools/sdd/` porte déjà `preflight.mjs`, appelé à l'Étape 1 par
`/sdd-run-ticket` **et** par `/mature`. Même dossier, même motif, mêmes exigences de
test (test dans le même commit).

**Dépendance réelle.** `blockedBy: SKILL-122, SKILL-123` — SKILL-122 parce que ce
ticket **ajoute** à `sdd-run-ticket.md`, encore au-dessus du plafond ; SKILL-123 parce
qu'il réécrit l'Étape 6.6, que SKILL-123 touche aussi. Séquentiel, pas parallèle.

**Contrainte de séquence.** À la fin, aucune des quatre étapes ne doit avoir perdu un
garde. La vérification attendue n'est pas « le script tourne » mais « chacun des
gardes ci-dessus rougit encore sur le cas qu'il attrapait ».

## Challenge

Deux challengers vierges (cas 2 — archi séparée, sceptique séparée), spawnés sur les
seuls fichiers de spec et le code du dépôt. Chaque objection a son issue écrite.
⚠️ Quatre constats ont été **re-mesurés par l'orchestrateur** avant arbitrage (la
convergence de deux challengers n'est pas une preuve) : la marge de plafond, le compte
de fences, le triage du 128, et `init.defaultBranch`.

| # | Lentille · Section | Objection | Issue |
|---|---|---|---|
| 1 | archi · Portée | `preflight locate` devient du code mort, et son en-tête reste faux alors que le diff doit être vide | **Révisé** — D1 : exception nommée pour le **commentaire** d'en-tête ; le verbe `locate` n'est pas retiré ; la garde devient un diff contre `main` ne portant que du commentaire |
| 2 | archi · Portée | `start` hérite en silence du worktree **résiduel** que `locate` retient (candidat PRECON-07, daté 2026-09-13) | **Révisé** — `start` gagne `rangeCount` / `rangeError` ; l'Étape 6.1 stoppe sur `rangeCount: 0` ; `locate` reste non corrigé, et le § Hors-scope le dit avec le chemin du candidat |
| 3 | archi + sceptique · Portée | Le chemin de `gate.mjs` est écrit en relatif ; en cross-repo le cwd est le dépôt cible → `MODULE_NOT_FOUND` | **Révisé** — D6 impose la résolution `homedir()`, identique à `PREFLIGHT` ; test 59 |
| 4 | archi + sceptique · Portée | `statusOf.error` et `headOf → null` n'ont **aucun champ** dans le JSON ; `dirty: null` ne stoppe pas | **Révisé** — champs `dirtyError` / `headError` ajoutés ; la conduite devient `dirty !== false` → STOP ; tests 8, 38, 55 |
| 5 | archi + sceptique · Portée | Le triage du 128 n'est pas décidable par stderr — mesuré : sha court inconnu et ref absente rendent la **même** chaîne | **Révisé** — D3.2 : pré-résolution par `rev-parse --verify`, plus aucun parsing de stderr ; tests 13, 14, 15 |
| 6 | archi · Portée | `headIsShaImpl` / `isShaImpl` sans règle de comparaison : un `--sha-impl` à 39 caractères produit un faux STOP | **Révisé** — D3.4 : toute comparaison porte sur des SHA résolus ; `shaImplKnown` ; tests 26, 44 |
| 7 | archi · Portée | Marge de plafond **nulle** (103 547 = 103 547, mesuré) : le rehaussement est certain, pas éventuel | **Révisé** — le § Portée l'assume comme item, avec sa mesure rejouable. Objection la plus lourde du lot |
| 8 | archi · Portée | `--ref` paramétré vs assertion textuelle `main..HEAD` : le littéral n'existera jamais dans le source | **Révisé** — D7 : le re-pointage se fait en **comportement** (tests 17, 18, 20), jamais en littéral |
| 9 | archi · Portée | Deux doctrines du 128 cohabitent (`write.mjs` rabat, `gate.mjs` distingue) sans lien écrit | **Révisé partiellement** — D5 : commentaire croisé dans `gate.mjs` nommant `write.mjs:1402` et son motif. Pas de test croisé : il figerait la doctrine de `write.mjs`, hors-scope |
| 10 | archi + sceptique · Hors-scope | L'exclusion de 6.7 est justifiée circulairement (« pas dans le titre ») | **Révisé** — motif de fond écrit : constat contemporain de l'intégration, garde de branche en plus, quatrième verbe au moment de `/send` |
| 11 | archi · Hors-scope | Marge nulle + interdit de sortir vers `steps/` ⇒ l'exécutant comprimera la doctrine | **Révisé** — réglé par #7 : le rehaussement est explicitement autorisé et prescrit |
| 12 | archi · Tests | Rien ne force le constat d'erreur à exister au niveau `main` | **Révisé** — test 38 |
| 13 | archi + sceptique · Tests | Aucune conduite ni test pour `ancestry: "error"` et `rangeError` non nul | **Révisé** — D6, « deux conduites neuves » ; tests 15, 19, 48 |
| 14 | archi · Tests | `describeAnnounced` avec `range: null` non décidé → risque de code 1 sur un constat | **Révisé** — D3.3 : court-circuit, `announced: null`, code 0 ; test 47 |
| 15 | archi + sceptique · Tests | `--ref` honoré non testé ; drapeau inconnu et drapeau valué sans valeur avalés en silence | **Révisé** — D4 : `parseArgs` propre à `gate.mjs` ; tests 28-31 |
| 16 | archi · Tests | Les cas 9/10 sont satisfaisables avec un sha long, alors que le cas ambigu est le sha **court** | **Révisé** — test 14 dédié au sha court |
| 17 | archi + sceptique · Tests | L'`it` l. 325 porte **quatre** assertions ; la table n'en destinait qu'une | **Révisé** — D7 : re-pointage assertion par assertion, les deux `toBe(1)` re-pointés sur le source de `gate.mjs` |
| 18 | archi · Tests | Une assertion textuelle sur un `.mjs` est satisfaisable par un commentaire | **Révisé** — D7 pose le principe : comportement pour les commandes, texte seulement pour la doctrine du skill |
| 19 | archi + sceptique · Vérification | Toutes les commandes tournaient dans `$HOME/.claude` — le checkout de base — donc vertes par construction | **Révisé** — cwd = worktree du ticket, convention alignée sur `specs/skill-123.md` |
| 20 | archi + sceptique · Vérification | `git diff --stat` est vide par construction une fois le travail commité | **Révisé** — `git diff main..HEAD -- …` |
| 21 | archi + sceptique · Vérification | Le critère de D2 est aveugle : fences indentées, `grep -c` à 0 sort en 1, et « cinq » est faux (mesuré 2+1+2 avec le bon ancrage) | **Révisé** — ancrage `'^ *```bash'`, `|| true`, et le point de départ donné comme mesure à comparer, pas comme chiffre |
| 22 | archi + sceptique · Vérification | Le probe `node_modules` mesurait le mauvais exemplaire | **Révisé** — sans `cd`, donc dans le worktree |
| 23 | archi + sceptique · Vérification | Le smoke rendrait `found: false` s'il est joué avant le commit | **Révisé** — joué **après** le commit, avec sa sortie attendue écrite |
| 24 | sceptique · Vérification | `npx vitest run` reste vert si le fichier neuf n'existe pas (vitest ignore un motif sans correspondance) | **Révisé** — `ls <fichier> &&` en préalable, comme `specs/skill-123.md` le prescrit |
| 25 | archi · Vérification | La vérification de fond (mutations-témoins) n'est pas outillée | **Révisé partiellement** — D5 exige le commentaire `⚠️ Mutation témoin :` sur chacun des six tests, et le § Vérification 7 impose de **dire** quand le harnais refuse l'édition. Pas d'outillage neuf : hors-scope |
| 26 | sceptique · Portée | `rangeOf` sur `--oneline` rend des SHA abrégés, incomparables aux `resolved` | **Révisé** — D3.4 : `--format=%H %s`, jamais `--oneline` ; test 16 |
| 27 | sceptique · Portée | `ancestryOf` prend un `ref` : câblé sur `main`, il rendrait `not-ancestor` à **chaque** cycle nominal | **Révisé** — D3.1 : `ancestry` contre `HEAD`, `range` contre `--ref`. Deux références, jamais confondues |
| 28 | sceptique · Portée | « règle `lib/` / `tools/` du `CLAUDE.md` global » est une citation fausse | **Révisé** — la source devient la pratique constatable du dépôt, avec son moyen de constat |
| 29 | sceptique · Tests | La moitié **skill** des gardes 1 et 2 n'a aucun test, ni avant ni après | **Révisé** — tests 55, 56 dans le `describe` de câblage |
| 30 | sceptique · Tests | La clause « en dosage `none`, `dirty` n'est pas lu » n'a pas de test | **Révisé** — test 57 |
| 31 | sceptique · Tests | La clause corrigée du § Règles strictes n'a pas de test | **Révisé** — test 58 |
| 32 | sceptique · Tests | Le code **1** de D4 n'est jamais exercé | **Révisé** — test 51, par injecteur `run` qui lève |
| 33 | sceptique · Tests | L'ordre textuel « prédicat avant plage » ne garantit plus rien une fois le calcul groupé | **Révisé, et la garde renforcée** — D3.3 : court-circuit réel, `range`/`announced` à `null` ; test 47. Meilleure objection du lot |
| 34 | sceptique · Tests | Trois des quatre invariants d'autonomie n'ont aucun rouge | **Révisé** — test 54, garde grossière et assumée comme telle |
| 35 | sceptique · Tests | Les fixtures supposent `main` alors que `init.defaultBranch` vaut `master` (mesuré) | **Révisé** — `git init -b main` explicite, prescrit en tête du § Tests |
| 36 | sceptique · Hors-scope | `gate.mjs` crée un **second consommateur** de `locateImplementer`, sans témoin de ce couplage | **Défendu** — le couplage est nommé dans D1 et dans l'en-tête amendé de `locateImplementer` (#1), qui est précisément le lieu qu'un futur modificateur lit. Un test de couplage supplémentaire figerait une signature que D1 s'interdit de traiter comme un contrat public |
| 37 | sceptique · Cohérence | Le § Matière subsiste comme seconde source, en concurrence avec D5 | **Révisé** — bandeau en tête du § Matière : arbitré, ne prescrit plus, D5 fait foi |
| 38 | sceptique · Cohérence | Le ticket est encore `maturing` sans triplet | **Défendu** — le triplet se pose à l'Étape 6 de `/mature`, après le challenge : ce n'est pas un trou de la spec mais l'ordre du skill |
| 39 | sceptique · Cohérence | Le bandeau de supersession sur `specs/skill-14.md` § D4 ne rougit nulle part | **Défendu, avec la réserve écrite** — D1 nomme le constat (`bandeau-supersession-coherence.test.js` ne teste que le helper). Fermer ce trou est un ticket sur la convention elle-même, pas sur ce batching |

## Escalades (D10)

### E1 (déclaration première passe, a) — « les onze champs de D3 » contre les douze qu'énumère D3
→ Traitée sur place (2026-09-13).

**La contradiction.** Deux clauses de cette spec s'excluent sur le nombre de champs
que rend le verbe `start` :

- § Tests, cas 36 (l. 440) : « cas nominal → code **0**, JSON portant les **onze**
  champs de D3. »
- § Décision, D3, bloc JSON de `start` (l. 108-114) : l'énumération porte **douze**
  clés — `verb`, `ticket`, `found`, `worktree`, `sha`, `commitSubject`, `dirty`,
  `dirtyOutput`, `dirtyError`, `ref`, `rangeCount`, `rangeError`.

Aucune implémentation ne peut satisfaire les deux : un objet à douze clés viole le
compte du cas 36, un objet à onze clés viole l'énumération de D3.

**Le choix tranché par l'implémenteur, et pourquoi il est le plus conservatif.**
L'**énumération** a été retenue : le test assertionne l'ensemble exact des douze
clés, et le motif est écrit au-dessus de lui. Motif du caractère conservatif : un
compte ne dit pas **quelles** clés, alors que le contrat d'un JSON **est** la liste
de ses champs ; suivre le compte aurait obligé à retirer une clé sans que rien ne
dise laquelle, et chacune des douze a un lecteur nommé ailleurs dans la spec
(`dirtyError` par l'issue #4 du § Challenge, `rangeCount` par le § Hors-scope sur le
défaut de `locate`, `ref` par D3.1).

**Les issues possibles, non tranchées.**

1. Corriger le cas 36 en « les **douze** champs de D3 » — entérine le choix de
   l'implémenteur, coût nul, mais laisse un compte dans une clause là où l'entrée
   (b) ci-dessous escalade la même classe de défaut.
2. Remplacer le compte par un renvoi sans nombre : « le JSON portant **exactement**
   les champs énumérés au bloc `start` de D3 ». Supprime la classe entière de
   contradiction plutôt que cette occurrence.
3. Retirer une clé du contrat de `start` pour le ramener à onze — issue réelle, mais
   qui demande de dire **laquelle** : un arbitrage de conception, pas une correction
   de rédaction.

**Diagnostic de méthode** (`rules/maturation.md`) : **contrôle 4** — « relire ses
propres clauses les unes contre les autres ». Le § Tests et le § Décision ont été
rédigés dans la même passe sans être relus l'un contre l'autre. La réponse n'étant
pas `aucun`, la fermeture de cette escalade n'exigera pas l'ouverture d'un ticket
sur la méthode.

### E1 (déclaration première passe, b) — la colonne de droite de D5 cite une numérotation de tests périmée
→ Traitée sur place (2026-09-13).

**La contradiction.** Le tableau des six gardes de D5 renvoie à des numéros de test
qui ne sont pas ceux du § Tests livré dans la même spec :

- D5, l. 217 : « **test 29** : un relecteur qui **commite** » — or le § Tests l. 429
  numérote 29 « drapeau **inconnu** → refusé », et le relecteur qui commite est le
  **42** (l. 450).
- D5, l. 220 : « **test 16** : `<SHA_IMPL>` annoncé » — or 16 est « deux commits
  propres à la branche » (l. 407) ; `<SHA_IMPL>` annoncé est le **22** (l. 417).
- D5, l. 218 : « **tests 9, 10, 34** » — les cas visés sont les **13**, **14** et
  **47** (l. 400, 402, 458).
- Même dérive aux l. 216 (« test 41 »), 219 (« tests 12, 13 ») et 221 (« test 19 »),
  ainsi qu'au § Challenge l. 660 (« test 16 »).

D7, lui, utilise la numérotation **finale**. Les deux moitiés de la même spec
renvoient donc à deux numérotations différentes, dont une seule existe.

**Le choix tranché par l'implémenteur, et pourquoi il est le plus conservatif.** La
**garde attribuée** a été suivie, jamais le numéro : chaque garde de D5 est
rattachée dans `__tests__/sdd-gate-coherence.test.js` par son **libellé**, sous un
commentaire `GARDE D5 —`, et l'écart de numérotation est nommé en tête de fichier.
Motif du caractère conservatif : la colonne de droite de D5 décrit **ce que le test
doit constater** (« un relecteur qui commite → `dirty: false` mais
`headIsShaImpl: false` »), et cette description est sans ambiguïté ; le numéro, lui,
désignerait un test qui vérifie autre chose. Suivre le numéro aurait produit six
gardes rattachées à des tests sans rapport, chacune verte pour de mauvaises raisons
— exactement ce que le § Vérification 7 (« aucun garde perdu ») existe pour
empêcher.

**Les issues possibles, non tranchées.**

1. Re-numéroter la colonne de droite de D5 sur la numérotation finale du § Tests
   (29→42, 16→22, 9/10/34→13/14/47, 41, 12/13→17/18, 19→25, et l. 660). Corrige
   cette occurrence, laisse le couplage par rang — donc la classe de défaut —
   intact pour le prochain ticket qui insérera un cas.
2. Remplacer les numéros par les **libellés** des cas (« le cas *un relecteur a
   commité* »), ce que l'implémentation a de fait déjà fait côté tests. Supprime le
   couplage à un rang qu'une insertion décale.
3. Ne rien changer et considérer que D5 ne fait qu'illustrer : issue défendable
   puisque la spec est livrée, mais elle laisse six renvois faux dans un document
   qu'un futur ticket relira comme contrat.

**Diagnostic de méthode** (`rules/maturation.md`) : **contrôle 2** — « dérouler
l'effet de bord du geste prescrit ». Le § Tests a été renuméroté après l'arbitrage
du challenge (des cas insérés en `resolveCommit` et `parseArgs` ont décalé tout ce
qui suivait) sans que le tableau de D5, consommateur de ces rangs, soit déroulé
comme tel. La réponse n'étant pas `aucun`, la fermeture de cette escalade n'exigera
pas l'ouverture d'un ticket sur la méthode.
