---
id: SKILL-198
title: deploy.mjs snapshot : retirer le worktree vide node_modules/prettier du checkout principal via la jonction .next/node_modules
type: ticket
status: shipped
priority: must
kind: bug
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-10-25
---

# SKILL-198

## Contexte

Introduit par [SKILL-196](skill-196.md) (mode snapshot de `/deploy`,
`tools/flow/deploy.mjs`), activé côté projet par whereismycard CICD-05
(`.claude/flow.json`, clé `snapshot`). Constaté sur whereismycard le
2026-10-25.

## Symptôme

Chaque `/deploy` en mode snapshot **vide, en se terminant**, le dossier
`node_modules/prettier` du **checkout principal** (`D:\whereismycard`). Le
`/deploy` suivant échoue alors au `next build` :

```
Module not found: Can't resolve 'prettier/standalone'
  ./node_modules/@react-email/render/dist/node/index.mjs
```

(`prettier` est une dépendance de `@react-email/render`, pas du projet.) Toutes
les sessions qui travaillent sur ce checkout sont touchées aussi ; le
`deploy:preflight` du projet ne le voit pas (il ne vérifie que `typescript`).

Corrélation constatée — heure de modification de
`D:\whereismycard\node_modules\prettier` (`ls -la --time-style=+%H:%M:%S`) contre
heure de fin du run (fichier de sortie de la tâche de fond) :

| `node_modules/prettier` vidé à | Fin du run snapshot |
|---|---|
| 09:24 | 09:24:48 (snapshot de `7c85477f`) |
| 11:01:50 | 11:01:52 (snapshot de `0f7ddf42`) |

C'est le seul paquet vidé (balayage des dossiers vides de `node_modules/*` et
`node_modules/@*/*`). Un `npm install` le restaure ; le run suivant le revide.

## Cause racine

`next build` crée, sous `.next/node_modules/`, une **jonction Windows** vers
chaque paquet externe chargé à l'exécution par le serveur. Constaté dans le
`.next` du checkout principal :

```
.next/node_modules/prettier-3c69a91af3bc4731  <JUNCTION>  [D:\whereismycard\node_modules\prettier]
```

(moyen : `cmd /c "dir /AL D:\whereismycard\.next\node_modules"`.)

Dans le snapshot (`.claude/worktrees/flow-deploy-*`, sans `node_modules`
propre, qui résout donc celui du checkout principal en remontant), le build du
run crée la même jonction, **vers le `prettier` du checkout principal**. En fin
de run, le retrait du snapshot — `git worktree remove --force <snap>`, dans
`retirerSnapshot` (`tools/flow/deploy.mjs`) — **traverse la jonction** et vide
la cible réelle. `deploy.mjs` ne lance lui-même aucun `rm -rf` : il le
**prescrit** dans l'avertissement « à rejouer » d'un retrait raté, que
l'utilisateur tape alors sur un snapshot encore jonctionné. C'est le piège déjà
documenté par `/worktree-clean` (`commands/worktree-clean.md`, Étape 5.0) :
`git worktree remove` suit les jonctions ; retirer le lien seul
(`fs.unlinkSync`, `rmdir` cmd) ne suit pas la cible.

Constaté à la maturation (2026-10-25, git 2.53.0.windows.2, Node v24.14.0),
dans un dépôt jetable : `git worktree add --detach <wt>`, une jonction
`<wt>/.next/node_modules/prettier-abc` vers un dossier témoin **hors** du
dépôt (`fs.symlinkSync(cible, lien, 'junction')`), puis
`git worktree remove --force <wt>` → code 0, **témoin vidé**. Même séquence
avec `fs.unlinkSync(lien)` avant le `remove` → témoin intact. Sur la jonction,
`fs.lstatSync(lien).isSymbolicLink()` rend `true`, et `unlinkSync` la retire
sans repli.

## Correction attendue

- Avant de retirer le snapshot, **supprimer les liens** (jonctions et liens
  symboliques) qu'il contient — au minimum ceux de `<snap>/.next/node_modules/`,
  idéalement tout lien rencontré dans le snapshot — **sans jamais suivre leur
  cible** (`rmdir` cmd sur une jonction, `fs.unlinkSync` / `rmSync` sur le
  lien lui-même après `lstat`), puis seulement `git worktree remove`.
- Même garde sur **tous** les chemins de retrait du snapshot : fin normale,
  échec d'une étape, repli `rm -rf`, message « à rejouer » donné à
  l'utilisateur (qui ne doit plus lui faire taper un `git worktree remove` nu
  sur un snapshot jonctionné).
- Garde de non-régression : après un run, aucun dossier de paquet du
  `node_modules` du checkout principal n'est vidé (test sur un dépôt de test
  avec une jonction vers un dossier témoin hors du snapshot).
- Côté projet (hors de ce ticket, à signaler à whereismycard) : le
  `deploy:preflight` pourrait aussi détecter un paquet vidé ; ce n'est pas un
  substitut au correctif ici.

Contournement en attendant : `npm install` dans le checkout principal avant
chaque `/deploy` en mode snapshot.

## Portée

> ⚠️ **Supersédé par SKILL-218** : la commande Windows du point 3 (`cmd /c rmdir "<lien>"`) devient `node -e "require('fs').rmdirSync(process.argv[1])" "<lien>"`.

Fichiers touchés : `tools/flow/deploy.mjs` et
`__tests__/flow-deploy-coherence.test.js`. Rien d'autre.

1. **Un seul point de garde : `retirerSnapshot`.** C'est la seule fonction qui
   retire un snapshot, appelée depuis deux sites — le `finally` de
   `deploySnapshot` (fin normale, échec d'une étape, exception) et la branche
   « `worktree add` en échec mais enregistré » (hook `post-checkout`). Constat :
   `grep -n "retirerSnapshot\|'worktree', 'remove'" tools/flow/deploy.mjs` ne
   rend que sa définition, ses deux appels et son unique `git worktree remove`.
   La garde se pose **dans** `retirerSnapshot`, avant son `git worktree remove`
   — donc sur les deux sites à la fois, sans en ajouter un troisième.
2. **Retirer les liens d'abord, sans jamais suivre leur cible.** Avant le
   `remove`, un parcours du snapshot entier (pas seulement
   `.next/node_modules/`) relève chaque entrée par `fsx.lstatSync` :
   - un lien (`isSymbolicLink()` vrai — jonctions Windows comprises, constat
     de la § Cause racine) est retiré **lui-même** : `fsx.unlinkSync`, puis
     `fsx.rmdirSync` (non récursif) si `unlinkSync` lève ; le parcours ne
     **descend jamais** dans un lien ;
   - un dossier ordinaire est parcouru (`fsx.readdirSync`) ;
   - tout le reste est ignoré.
   Le parcours passe par `fsx` (déjà injecté dans `c`), jamais par `fs`
   importé : les tests en dépendent. Un snapshot absent du disque (cas « dossier
   retiré ») n'est pas une erreur : rien à parcourir.
3. **Un lien qui ne se retire pas bloque le `remove`.** Si au moins un lien
   résiste (les deux appels lèvent), `retirerSnapshot` ne lance **pas**
   `git worktree remove` — il traverserait ce lien — et rend un avertissement
   unique, sur la même tête `⚠ snapshot non retiré : <snap> —`, qui nomme
   chaque lien resté et la marche à rejouer depuis le checkout principal :
   retirer le lien seul (`cmd /c rmdir "<lien>"` sous Windows, `rm "<lien>"`
   ailleurs — jamais `rm -rf` sur le lien), **puis**
   `git worktree remove --force "<snap>"`. Code de sortie inchangé, comme pour
   tout retrait raté (SKILL-196, point 15).
4. **Les cinq avertissements « à rejouer » existants restent tels quels**
   (`connu === null`, connu et sur disque, connu seulement, sur disque
   seulement, ni l'un ni l'autre) : ils ne sont rendus qu'**après** un
   parcours qui a retiré tous les liens, et leurs `git worktree remove` /
   `rm -rf` portent donc sur un snapshot sans jonction. Les tests D17
   existants restent verts sans retouche de leurs attendus.
5. **Hors portée, et pourquoi.**
   - `tools/cloture/cloture.mjs` porte déjà un `removeLink` (unlink puis
     rmdir) : il n'est **ni importé ni extrait** ici. SKILL-197, `wip`
     (constat : `grep -m1 "^status:" specs/skill-197.md`), modifie ce fichier ;
     une extraction partagée serait une collision. Le parcours de ce ticket vit
     dans `deploy.mjs`.
   - Le mode checkout live (`deployLive`) ne crée aucun worktree : rien à
     retirer.
   - `commands/deploy.md` (« créé pour ce run et retiré à la fin ») reste vrai.
   - Le `deploy:preflight` de whereismycard (§ Correction attendue, dernier
     point) : autre dépôt, à signaler, pas ici.
6. Spec livrée de [SKILL-196](skill-196.md) : point 15 (« retrait :
   `git worktree remove --force <chemin>` ») est **complété**, pas supersédé —
   le `remove` reste le geste de retrait. Aucun bandeau de supersession.

## Tests

> ⚠️ **Supersédé par SKILL-218** : l'attendu Windows de L3 (`cmd /c rmdir "<lien>"`) devient `node -e "require('fs').rmdirSync(process.argv[1])" "<lien>"`.

Dans `__tests__/flow-deploy-coherence.test.js`, un nouveau
`describe('SKILL-198 — retrait du snapshot : liens retirés sans suivre leur cible')`.
Les jonctions se créent par `fs.symlinkSync(cible, lien, 'junction')` (type
ignoré hors Windows, où c'est un lien de dossier) ; la cible est un **témoin**
créé par `tmp()`, **hors** du snapshot, contenant un fichier.

- **L1 (banc `bancSnap`)** — une étape de `X` (`effet`) crée
  `<snap>/.next/node_modules/prettier-abc` → témoin. Après `main` : code 0,
  témoin intact (son fichier existe), `retire(b)` vert. Et **au moment** du
  `git worktree remove` (wrapper de `b.deps.spawnSync`, comme le cas
  `listStatusApresRemove` de D17), `fs.lstatSync(lien)` lève `ENOENT`.
  ⚠️ Mutation : retirer l'appel au parcours → rouge **par cette assertion**
  (le `remove` du banc est simulé et ne traverse rien : le témoin seul ne
  rougirait pas).
- **L2** — trois liens : à la racine du snapshot, dans `.next/node_modules/`,
  dans un sous-dossier profond ordinaire ; tous absents au moment du `remove`.
  Le témoin contient lui-même un lien interne vers un second témoin : il
  **survit**. ⚠️ Mutations : ne parcourir que `.next/node_modules/` → rouge ;
  descendre dans un lien → rouge (le lien interne du témoin disparaît).
- **L3** — un lien qui résiste : `b.deps.fs` enveloppe `fs` et fait lever
  `unlinkSync` **et** `rmdirSync` pour ce seul chemin. Code de sortie
  inchangé, **aucun** appel `git worktree remove`, un avertissement unique
  `snapshot non retiré` qui contient le chemin du lien, `rmdir` (ou `rm "`),
  puis `git worktree remove --force "<snap>"`. ⚠️ Mutations : lancer le
  `remove` quand même → rouge ; taire le lien → rouge.
- **L4** — `unlinkSync` lève, `rmdirSync` réussit → lien retiré, `remove`
  lancé, aucun avertissement.
- **L5 (bout-en-bout réel, sur le modèle de D22)** — dépôt git temporaire,
  `flow.json` avec `snapshot`, une étape qui crée dans le snapshot
  `.next/node_modules/prettier-abc` → témoin hors dépôt. Après `main` : code 0,
  témoin intact, aucun `flow-deploy-*` restant. ⚠️ Mutation : retirer le
  parcours → rouge sous Windows (le vrai `git worktree remove` vide le témoin,
  constat de la § Cause racine) ; hors Windows, le test passe sans prouver la
  garde — limite déclarée, L1 la couvre partout.
- Non-régression : D17 (ses 4 cas), D18, D19, D22 et `retire(b)` restent verts
  sans retouche.

## Vérification

1. Dans le worktree de `claude-config` : `npm install` (préalable, cf.
   `CLAUDE.md` global), puis `npm test` — suite complète verte.
2. `npx vitest run __tests__/flow-deploy-coherence.test.js -t "SKILL-198"` —
   L1 à L5 verts ; rejouer les mutations-témoins de L1 et L5 (retirer l'appel
   au parcours) et constater le rouge.
3. Côté whereismycard, après livraison (manuel, hors CI) : un `/deploy` en
   mode snapshot, puis `ls D:/whereismycard/node_modules/prettier` non vide.

## Escalades (D10)

### E1 (finding 1) — la commande Windows « à rejouer » ne retire pas le lien sous Git Bash
→ Traitée par SKILL-218 (2026-11-01).

- **Finding** : n° 1 du registre de la gate du 2026-10-25 (dosage `light`),
  sévérité `bloquant`, disposé `escaladé — E1` par le correcteur.
- **Ce que la gate a trouvé** : `tools/flow/deploy.mjs:402` écrit
  `cmd /c rmdir "${l}"`, figé par `__tests__/flow-deploy-coherence.test.js:1781`
  (`['win32', (lien) => \`cmd /c rmdir "${lien}"\`]`). Sous Git Bash (MSYS),
  `/c` est converti en chemin : `cmd` démarre en interactif, n'exécute rien et
  rend 0. Constaté par le relecteur et par le correcteur sur ce poste :
  `cmd /c echo hi-from-cmd </dev/null` affiche la bannière
  `Microsoft Windows [version …]` sans `hi-from-cmd`, `exit=0` ;
  `cmd //c echo hi-from-cmd` affiche `hi-from-cmd`. La marche prescrite
  enchaîne alors `git worktree remove --force "<snap>"`, qui traverse la
  jonction restée en place et vide sa cible — le bug même de ce ticket, sur la
  seule branche « lien qui résiste ». `/deploy` lance `deploy.mjs` depuis un
  bloc bash (`commands/deploy.md`, `TOOL="$(node -e …)"`), et le dépôt
  prescrit déjà la forme Git Bash : `commands/worktree-clean.md`, Étape 5.0,
  `cmd //c "rmdir \"<chemin>\node_modules\""`.
- **Pourquoi l'implémenteur ne pouvait pas le corriger** : le code est
  conforme à la lettre de la spec — § Portée 3 prescrit « `cmd /c rmdir
  "<lien>"` sous Windows », § Tests L3 en dépend. Choisir une autre forme de
  commande, c'est réécrire le contrat.
- **Issues possibles, non tranchées** :
  1. `cmd //c "rmdir \"<lien>\""` — la forme déjà prescrite par
     `/worktree-clean` ; juste sous Git Bash (le shell de `/deploy`), fausse
     dans PowerShell ou cmd natif.
  2. Une commande indépendante du shell, par exemple
     `node -e "require('fs').rmdirSync(process.argv[1])" "<lien>"` — même
     geste que le parcours lui-même, sans conversion MSYS à craindre ; à
     constater sous Git Bash et PowerShell avant de l'écrire.
  3. Les deux formes, chacune nommée avec son shell.
  Dans les trois cas : amender § Portée 3 et § Tests L3, puis le code
  (`deploy.mjs:402`) et l'attendu figé du test L3.
- **Diagnostic de méthode** : **7** — la clause énonçait un comportement de
  dépendance tierce (ce que fait `cmd /c` dans le shell où l'avertissement
  sera rejoué) sans le constater ni citer le moyen de le constater ; le
  contrôle 1 l'aurait aussi attrapé, `commands/worktree-clean.md` portant
  déjà la forme `cmd //c` et sa raison.
