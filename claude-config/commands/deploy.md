# /deploy — Push sécurisé en production

Workflow de déploiement vers `main` (Vercel auto-deploy).
Exécuter dans l'ordre exact, sans sauter d'étape.

---

## Prérequis — `/deploy` ne tourne que depuis `main`

Vérifier que la branche courante est `main` :

```bash
git rev-parse --abbrev-ref HEAD
```

- Si la branche **n'est pas** `main` : **stopper immédiatement**, afficher :
  ```
  ✗ /deploy ne se lance que depuis main (branche courante : <branche>).
    Workflow : /sdd-run-ticket code sur une branche → /send l'intègre sur main → /deploy pousse depuis main.
    Pour envoyer le travail d'une branche, lance /send d'abord.
  ```

Garde **symétrique** de celle de `/send` (qui refuse, lui, de tourner *depuis*
`main`). Le checkout `main` est partagé entre 10-15 sessions/worktrees : une
session voisine peut l'avoir laissé sur une branche `claude/…` étrangère en plein
milieu d'une série de commits inachevée. Sans cette garde, l'Étape 4.1
(`git push origin HEAD:main`) pousserait ce HEAD mi-fini en prod (incident
2026-07-23). Pour déployer le travail d'une branche, on l'intègre d'abord sur
`main` via `/send`, puis on lance `/deploy` depuis `main`.

**`--a-blanc`** dans les arguments du skill (`/deploy --a-blanc`) : la garde
de branche ci-dessus reste due, puis suivre la section `## Mode à blanc`
ci-dessous **à la place** des Étapes 0 à 4 — aucune d'elles n'est jouée.

---

## Mode à blanc (/deploy --a-blanc)

SKILL-286. Lister **tous** les rouges d'un deploy en un seul run, sans rien
livrer. Déclenchement **manuel seul** : un `/deploy` rouge ne le propose ni ne
le lance, et `/deploy` sans drapeau garde l'arrêt au premier rouge. Usages :
après un `/deploy` rouge, pour avoir la liste complète avant de corriger ;
avant un deploy jugé risqué. Il ne livre rien : un `/deploy` normal reste
nécessaire ensuite.

Le script `tools/flow/deploy.mjs --a-blanc` joue la séquence `deploy` de
`.claude/flow.json` **en entier malgré une étape rouge** (dans le snapshot de
`X` si la clé `snapshot` est posée), avec le rejeu ciblé de SKILL-279, puis
imprime un **bilan unique** : chaque étape à sa position déclarée — verte,
verte après rejeu ciblé, rouge (son log, celui du rejeu, les blocs Playwright
« N failed » et les fichiers vitest rouges), ou sautée. Rien ne sort du poste :
ni `ship`, ni `pull --rebase`, ni `fetch`, ni push, ni mesures ; le marqueur de
SHA validé n'est ni écrit ni supprimé.

**La clé `aBlanc` est exigée** dans `.claude/flow.json` — `"aBlanc": {
"sauter": [<noms de deploy>] }`, même `{ "sauter": [] }`. Le script ne peut pas
savoir qu'une étape écrit hors du dépôt (une synchronisation vers la base de
production, par exemple) : le projet la déclare dans `sauter`, et un run à
blanc ne la lance **jamais**. Coût assumé : une étape sautée ne montre pas ses
propres rouges — ils ne paraissent qu'au `/deploy` réel. Sans `aBlanc`, ou avec
un `sauter` qui couvre toute la séquence, le script sort en `2` sans rien
jouer. Le `/deploy` normal ignore `aBlanc` (il joue toutes les étapes) mais la
valide, comme `/send` : une `aBlanc` invalide les fait sortir en `2`.

Le run **ne prend pas le verrou** de `main` (SKILL-280) et ne pose aucune
réservation : il ne bloque ni les `/send`, ni les `start`/`unstart`, ni les
commits de maturation des autres sessions. En contrepartie, ses étapes peuvent
rendre de **faux rouges** sous la charge des tests d'autres sessions — le
bilan le rappelle ; un rouge se confirme avant de se corriger. En checkout
live, le checkout peut avancer sous les étapes : le bilan nomme le `HEAD` de
départ et, s'il a bougé, celui de fin.

En mode snapshot, les étapes jouent dans un worktree détaché sur `X`, sous
`.claude/worktrees/flow-a-blanc-*`, retiré en fin de run — exception comprise.
Un run tué avant ce retrait (TaskStop, session fermée) en laisse un reste :
seul un `/deploy --a-blanc` suivant le retire, liens d'abord, une fois son PID
jugé mort ou réattribué ; un `/deploy` réel ne le voit pas, et ne le retire
donc jamais. La voie normale est de relancer `/deploy --a-blanc` ; seul un lien
qui résiste laisse alors le reste en place, avec le retrait sûr dans la sortie.
⛔ Ne jamais lancer `git worktree remove` sur un worktree `flow-a-blanc-*` sans
avoir d'abord retiré ses liens (`.next/node_modules/*`) : il traverse une
jonction et vide sa cible, le `node_modules` partagé du checkout principal.

1. Lire le mode de déploiement par la commande de l'Étape 0.1, et la présence
   de `.claude/flow.json`.
   - Mode `none` ou `push`, ou `.claude/flow.json` absent → **stopper** en le
     disant : le mode à blanc n'existe que pour une séquence `flow.json`. Ne
     jamais se rabattre sur le pipeline historique de l'Étape 0.4, qui pousse.
2. Sinon, lancer le script dans **son propre appel shell**, en
   `run_in_background: true` (la séquence dépasse le plafond d'un appel au
   premier plan) :

```bash
TOOL="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','flow','deploy.mjs'))")"
node "$TOOL" --a-blanc
```

3. À la notification de fin, lire son code de sortie et sa sortie :

- `0` (aucune étape rouge — les sautées n'en sont pas) → relayer le bilan ;
  rien n'a été poussé.
- `3` (au moins une étape rouge) → relayer le bilan et **expliquer chaque**
  étape rouge, pas seulement la première : lire chaque log que le bilan nomme
  (et celui du rejeu ciblé quand il y en a un). Rien n'a été poussé.
- `10` (pas de clé `deploy` dans `.claude/flow.json`) → **stopper** : pas de
  séquence à jouer à blanc.
- `2` (usage, branche ou config — dont `aBlanc` absente ou un `sauter` total),
  `7` (snapshot non conforme à `X`), `9` (environnement du snapshot) → **stopper**,
  relayer la sortie.
- tout autre code → **stopper**, relayer la sortie.

---

## Étape 0 — Détection de la configuration

Lire `.claude/deploy.md` s'il existe dans le projet courant pour récupérer la commande E2E.

Format reconnu dans `.claude/deploy.md` :
```markdown
## Tests E2E
npm run test:e2e     ← commande à exécuter
```
ou
```markdown
## Tests E2E
none                 ← désactive explicitement les tests E2E
```

Si `.claude/deploy.md` est absent ou ne contient pas de section `## Tests E2E` :
→ auto-détecter via `package.json` :
```bash
node -e "const p=require('./package.json'); process.exit(p.scripts?.['test:e2e'] ? 0 : 1)"
```
- Si le script `test:e2e` existe : commande E2E = `npm run test:e2e`
- Sinon : pas de tests E2E

---

## Étape 0.1 — Mode de déploiement du projet

Tous les projets n'ont pas une prod derrière `main`. Chacun déclare son mode **en
donnée**, dans la section `## Deploy` de son `.claude/deploy.md` — on ne forke
jamais cette commande par projet, on étend la config qu'elle lit.

| `## Deploy` | Signification | Effet sur `/deploy` |
|---|---|---|
| *(section absente)* | Prod derrière `main` (défaut historique, ex. Vercel) | Pipeline complet — continuer à 0.2 |
| `none` | Aucune cible de déploiement (app locale, outil, lib) | No-op, la livraison est faite par `/send` |
| `push` | Pas de prod ; le remote est un **backup**, la livraison **est** le push | Sauter 0.4 → 3, aller directement à l'étape 4 |

Les deux écritures sont acceptées, sur la ligne du titre ou en dessous :

```markdown
## Deploy: push          ## Deploy
                         push
```

Lecture de la valeur (affiche la valeur en minuscules, chaîne vide si absente) :

```bash
node -e "const fs=require('fs');let v='';try{const t=fs.readFileSync('.claude/deploy.md','utf8').split(/\r?\n/);let i=false;for(const l of t){const m=/^##\s*Deploy\b\s*:?\s*(.*)/i.exec(l);if(m){if(m[1].trim()){v=m[1].trim();break}i=true;continue}if(i){if(/^##\s/.test(l))break;if(l.trim()){v=l.trim();break}}}}catch{}console.log(v.toLowerCase())"
```

Ne pas « simplifier » ce parseur : `split(/\r?\n/)` gère les fichiers CRLF (Windows),
`\b` évite de matcher `## Deployment notes`, et la capture inline évite de lire vide
sur `## Deploy: push` — un vide serait interprété comme « pipeline complet », donc
une erreur **silencieuse**.

Selon la valeur :

- **`none`** → afficher
  `⚠ Projet sans déploiement (## Deploy: none) — la livraison se fait via /send. /deploy est un no-op ici.`
  puis **s'arrêter**. Sur ces projets, le passage du cycle backlog à `shipped` est
  posé par `/send` (son script, `tools/flow/send.mjs`, joue le hook `ship` en
  mode `none` ou `push`).
- **`push`** → afficher
  `⚠ Projet en mode push (## Deploy: push) — pas de pipeline de vérification, le push est la livraison.`
  puis **sauter les étapes 0.4 à 3** (ni préflight, ni `tsc`, ni `drizzle-kit check`,
  ni tests unitaires, ni E2E) et aller directement à l'**étape 4**. Ces projets
  assument l'absence de garde-fous ici : leurs vérifications sont celles de `/send`
  (tests de cohérence) et de `/fastship` (tests unitaires) quand l'utilisateur les
  lance. Ne pas rajouter de vérification « au cas où » — le mode `push` est un choix
  explicite, pas un oubli.
- **valeur vide (section absente) ou toute autre valeur** → déploiement normal,
  continuer à 0.2. Un projet sans `.claude/deploy.md` est donc inchangé.

---

## Étape 0.2 — Délégation `flow.json` (SKILL-183)

Atteinte en mode pipeline complet seulement (Étape 0.1) : en mode `none` ou
`push`, `.claude/flow.json` n'est pas lu.

- **`.claude/flow.json` absent** → continuer à l'Étape 0.4, à l'identique.
- **`.claude/flow.json` présent** → `/deploy` délègue la séquence au script
  global `tools/flow/deploy.mjs` et se limite à le lancer, lire sa sortie et
  expliquer un échec. Le script rejoue la garde de branche, joue les scripts npm
  de la clé `deploy` dans l'ordre déclaré, pose le `ship`, puis `pull --rebase`,
  note le SHA validé et pousse en `HEAD:main`. C'est le mode **checkout live**.

**Mode snapshot** (SKILL-196) — activé par la clé `snapshot` de
`.claude/flow.json`, opt-in par projet. Le script valide un **SHA figé** `X`
(le `HEAD` du checkout principal au départ) au lieu du checkout partagé, qui
peut changer sous les vérifications :

- la séquence `deploy` **de `X`** (son `flow.json`, ses scripts) se joue dans un
  worktree détaché sur `X`, sous `.claude/worktrees/flow-deploy-*` (les douze
  premiers caractères de `X`, puis un suffixe), créé pour ce run et retiré à la
  fin ; les fichiers listés dans `snapshot.copy` y sont copiés depuis le
  checkout principal, sans jamais écraser un fichier déjà présent ;
- pas de `pull --rebase` : `origin/main` doit être un ancêtre de `X` ;
- il pousse `X:refs/heads/main`, jamais `HEAD:main` : un `main` qui a avancé
  pendant le run n'est plus un échec, ce qui est arrivé après `X` part au
  deploy suivant ;
- le `ship` est posé **après** le push, borné à `X` (`hook ship --upto`,
  BLG-16) ; un bundle backlog qui ne sait pas borner ne le pose pas, et le dit.
- au départ, il retire lui-même les restes d'un run précédent (SKILL-281,
  SKILL-283) : les worktrees `flow-deploy-*` laissés par un run tué sont
  retirés, liens d'abord, à chaque `/deploy`, sans jugement de PID — le verrou
  de `main` (SKILL-280) est tenu à ce moment-là, aucun autre deploy ne tourne.
  Seul un lien qui résiste laisse un reste en place, avec le retrait sûr dans
  la sortie. ⛔ Ne jamais
  lancer `git worktree remove` sur un worktree `flow-deploy-*` sans avoir
  d'abord retiré ses liens (`.next/node_modules/*`) : il traverse une jonction
  et vide sa cible, le `node_modules` partagé du checkout principal. La voie
  normale est de relancer `/deploy`, qui retire les restes d'un run mort ; la
  commande qu'un message du script donne après le retrait des liens est la
  seule autre.

**Verrou de `main`** (SKILL-280) — dans les deux modes, le script tient le
verrou de `main` pendant toute la séquence : le verrou des `/send`
(`flow-send.lock`, sous `git rev-parse --git-common-dir`), pris avant la
première vérification — avant le relevé de `X` en mode snapshot — et relâché
après le push, le `ship`, le `pull` et le retrait du snapshot. Pendant ce temps,
les `/send`, les commits `start`/`unstart` de `/sdd-run-ticket` et les commits
de maturation attendent. S'il trouve le verrou tenu, il réserve sa place et
passe devant eux ; il attend sans limite tant que le détenteur est vivant, et
une ligne `[flow]`, réémise toutes les 10 min, nomme le processus à arrêter
s'il est figé — derrière la réservation d'un autre deploy, c'est le détenteur
du verrou, pas ce deploy, qui attend lui aussi. Avant d'arrêter ce PID,
vérifier qu'il est bien un `/send` ou un `/deploy` : un détenteur tué sans
relâcher laisse son fichier, et son PID peut avoir été réattribué à un
processus étranger — retirer alors le fichier nommé. Le verrou obtenu, le
script **relit la branche** du checkout principal : si une session voisine
l'a fait quitter `main` pendant l'attente, il sort en `2`, sans rien vérifier
ni pousser.

La séquence déclarée est **complète** : aucune vérification implicite. Ni
préflight (Étape 0.4), ni `tsc` (Étape 0.5), ni `drizzle-kit check` (Étape
0.6), ni `npm test` (Étape 1), ni E2E (Étape 2) ne sont joués hors séquence, et
la section `## Tests E2E` de `.claude/deploy.md` est ignorée. Un projet qui veut
l'une d'elles la déclare comme script npm — un projet Drizzle qui l'oublie perd
la garde de l'Étape 0.6. Le script le rappelle à chaque lancement.

Lancer le script dans **son propre appel shell**, en `run_in_background: true` :
la séquence (build, E2E) dépasse le plafond d'un appel shell au premier plan.

```bash
TOOL="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','flow','deploy.mjs'))")"
node "$TOOL"
```

À la notification de fin, lire son code de sortie et sa sortie :

- `0` (poussé) → relayer la sortie, fin de `/deploy` : les Étapes 0.4 → 4 ne
  sont pas rejouées.
- `10` (délégation déclinée — pas de clé `deploy`) → continuer à l'Étape 0.4,
  pipeline historique.
- `3` (vérification rouge) → **stopper**, lire le log nommé dans la sortie et
  **expliquer** l'échec — le seul jugement que ce skill garde ici.
- `2` (usage, branche ou config) → **stopper**, relayer la sortie.
- `4` → **stopper**, relayer la sortie. Deux causes selon le mode. En mode
  checkout live (`pull --rebase` en échec), la sortie ne nomme `git rebase
  --abort` / `--continue` que si un rebase est en cours ; le script n'annule
  rien. En mode snapshot (`origin/main` a divergé de `X`, ou `git fetch` en
  échec), aucun rebase n'a été tenté et aucune conduite de rebase ne s'applique :
  le remote est à intégrer par l'utilisateur, rien n'a été poussé.
- `5` (push refusé) → **stopper**, relayer la sortie.
- `6` (HEAD déplacé — mode checkout live seulement) → **stopper**, relayer la
  sortie.
- `7` (snapshot non conforme à `X` — mode snapshot) → **stopper**, relayer la
  sortie et **nommer le relevé fautif** qu'elle donne : `HEAD` du snapshot
  déplacé, ou statut du snapshot non vide au départ, modifié par les étapes ou
  non relevé. Rien n'a été poussé.
- `9` (environnement du snapshot — mode snapshot) → **stopper**, relayer la
  sortie : dépendance non résolue depuis le snapshot, ou `package-lock.json`
  de `X` différent de celui du checkout principal. Le script n'installe rien.
- `12` (verrou non obtenu) → **stopper**, relayer la sortie : le verrou de
  `main`, ou la réservation d'un autre `/deploy`, porte un contenu illisible
  depuis plus de 30 min (créateur tué entre sa création et son écriture) ; la
  sortie nomme **ce fichier-là**, le seul à retirer s'il est périmé — jamais
  l'autre. Rien n'a été vérifié, rien n'a été poussé, et ce deploy ne laisse
  aucune réservation. Un détenteur vivant ne produit jamais ce code : le
  script l'attend.
- tout autre code (script introuvable, erreur inattendue) → **stopper**,
  relayer la sortie.

Une ligne `[flow] ⚠ rejeu ciblé VERT : <fichiers>` (SKILL-279), dans l'un ou
l'autre mode, veut dire que ces fichiers de test, rouges dans la séquence et
tous hors du diff contre `origin/main`, ont été rejoués seuls, une fois, et
sont passés : l'étape compte comme verte, la ligne se relaie telle quelle, et
le rejeu est consigné dans `flow-instables.jsonl` du répertoire git commun du
dépôt (`git rev-parse --git-common-dir`), ses deux logs copiés sous
`flow-instables/` à côté.

---

## Étape 0.4 — Préflight environnement (auto-réparation)

Deux corruptions d'environnement récurrentes quand plusieurs sessions/dev
servers tournent dans le même répertoire. Ce préflight les neutralise de
façon déterministe **avant** le check TypeScript. Les deux commandes sont
idempotentes et sans effet si le problème n'existe pas.

```bash
# 1. node_modules : typescript peut "disparaître" si un autre process a lancé
#    npm install en parallèle (arbre de deps dans un état transitoire).
node -e "require.resolve('typescript')" 2>/dev/null || npm install

# 2. .next/dev/types/routes.d.ts (types Turbopack dev) est réécrit en continu
#    par `next dev` et peut être lu à mi-écriture (corrompu) → tsc parse-error.
#    next-env.d.ts force son import, donc include/exclude tsconfig n'y peut rien.
#    Le supprimer est sûr : absent, tsc passe clean (résolution `bundler`) ;
#    next dev le régénère au prochain lancement.
rm -rf .next/dev/types
```

- Si `npm install` échoue (exit non-zéro) : **stopper**, afficher l'erreur npm.
- Ces commandes ne s'appliquent qu'aux projets Node/Next ; sur un autre type
  de projet elles sont des no-op (dossier/dep absents).

---

## Étape 0.5 — Vérification TypeScript

```bash
npx tsc --noEmit
```

- Si l'exit code est non-zéro : **stopper immédiatement**.
- Afficher les erreurs TypeScript.
- Ne pas continuer vers l'étape 1.

---

## Étape 0.6 — Cohérence migrations Drizzle (si applicable)

Auto-détection : si `drizzle.config.ts` existe à la racine du projet,
lancer la commande de cohérence Drizzle :

```bash
npx drizzle-kit check
```

Sinon (pas de Drizzle dans le projet) : **étape sautée silencieusement**.

- Si l'exit code est non-zéro : **stopper immédiatement**.
- Afficher l'erreur Drizzle (snapshots manquants, journal incohérent, etc.).
- Ne pas continuer vers l'étape 1.

**Pourquoi cette étape ?** Une migration `.sql` créée manuellement sans entrée
journal correspondante est silencieusement ignorée par `drizzle-kit migrate`
→ la modification de schéma n'est jamais appliquée sur la DB prod →
régression à retardement quand une requête tape la colonne manquante.
Anti-pattern documenté : `whereismycard` commit 28308c2 (DECK-IMPROVE-05B)
qui a cassé `/api/magic/prices` en prod pendant plusieurs heures.

---

## Étape 1 — Tests unitaires

```bash
npm test
```

- Si l'exit code est non-zéro : **stopper immédiatement**.
- Afficher quels tests ont échoué.
- Ne pas continuer vers l'étape 2.

## Étape 2 — Tests E2E

Si aucune commande E2E n'est configurée (détectée à l'étape 0) :
→ Afficher `⚠ Pas de tests E2E configurés — étape ignorée.` et passer à l'étape 3.

Sinon, exécuter la commande E2E configurée.

- Si l'exit code est non-zéro : **stopper immédiatement**.
- Afficher le résumé des tests échoués (spec files, erreurs Playwright).
- Ne pas continuer vers l'étape 3.

## Étape 3 — Bilan des tests

Afficher :
```
✓ Tests unitaires : N/N passés
✓ Tests E2E : M/M passés     ← omettre cette ligne si E2E non configuré
```

## Étape 4 — Push

### Étape 4.0 — Backlog-as-data : statut `ship` (AVANT le push)

Poser le statut `shipped` **avant** le push pour qu'il parte dans ce même push.
Posé via l'**outil backlog global** (INFRA-14) ; gardé par sa présence → no-op
total si absent, et le bundle no-op lui-même dans un projet sans backlog. `/deploy`
tourne déjà sur le checkout `main`, donc cwd = `.` :

Le `ship` en masse (`tout merged → shipped`) est **correct ici** : le push envoie tout
main en prod, donc tout ticket `merged` y arrive. Mais le **commit** doit rester scopé :
le checkout main est partagé (10-15 worktrees/sessions en parallèle), et committer
`specs/` en entier ramasserait le `specs/*.md` **en cours d'une autre session** — vécu
le 17/07/2026. On ne committe que les tickets réellement transitionnés + les artefacts :

```bash
TOOL="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','backlog','backlog.mjs'))")"
if [ -f "$TOOL" ]; then
  OUT="$(node "$TOOL" hook ship)"
  printf '%s\n' "$OUT"
  # Ids RÉELLEMENT transitionnés. Grammaire ancrée majuscule → la ligne de service
  # « [backlog:hook] ship : rien à faire » ne matche pas (event en minuscules).
  PATHS=""
  for id in $(printf '%s\n' "$OUT" | sed -n 's/^\[backlog:hook\] \([A-Z][A-Z0-9]*\(-[A-Za-z0-9]\{1,\}\)\{1,\}\) : .*/\1/p'); do
    # Chemin RÉEL de la spec, lu dans backlog.json (régénéré par le hook) : jamais
    # recalculé depuis l'id (specs en sous-dossiers, noms suffixés).
    F="$(node -e "const t=require('./backlog.json').tickets.find((x)=>x.id===process.argv[1]);if(t)console.log(t.file)" "$id")"
    if [ -n "$F" ]; then PATHS="$PATHS $F"; else printf '[backlog] ⚠️ %s : aucune entrée dans backlog.json — spec non commitée\n' "$id"; fi
  done
  if [ -n "$PATHS" ]; then
    PATHS="backlog.json $PATHS"
    [ -f specs/backlog.md ] && PATHS="$PATHS specs/backlog.md"
    git add -- $PATHS
    # `--only` : un `git commit` nu committe TOUT l'index — donc ce qu'une session
    # voisine y aurait stagé. `--only` se limite aux chemins nommés.
    git diff --cached --quiet -- $PATHS \
      || git commit -q --only -m "chore(backlog): ship" -- $PATHS
    # `ship` a réécrit les fichiers AVANT le commit : un `add` ou `commit` en échec
    # les laisse modifiés. On le dit au lieu de finir en silence.
    SALE=$(git --no-optional-locks status --porcelain -- $PATHS)
    [ -z "$SALE" ] || printf 'SHIP NON COMMITE — les transitions ne sont PAS commitées :\n%s\n' "$SALE"
  fi
fi
```

Le hook sort toujours 0 et n'émet que des `warn` (tolérance INFRA-11) : il ne doit
**jamais** bloquer le deploy. Aucun commit si aucun ticket `merged` n'est concerné
(`PATHS` vide).

### Étape 4.1 — Push

Deux appels shell distincts, dans cet ordre : le code de sortie du `pull --rebase` décide du push (en conflit, il laisse un HEAD détaché que le push enverrait).

```bash
git pull --rebase origin main
```

```bash
git push origin HEAD:main
```

⚠️ `HEAD:main`, **jamais** `git push origin main`. Le Prérequis garantit qu'on est
sur `main`, donc `HEAD:main` ≡ `main:main` — on garde la forme `HEAD:main` par
cohérence avec `/send` (mode `push`) et `/fastship`, qui poussent la même forme.
La forme `git push origin main` reste **proscrite** : elle pousse la branche
`main` **locale** telle quelle, et si la garde du Prérequis était un jour
contournée, elle pousserait silencieusement autre chose que le HEAD courant — le
push réussirait en poussant du mauvais contenu (incident 2026-06-22 : commits
`e5116dcd` + `7f56270e` écartés d'un push, CI rouge sur le test de cohérence H3).
(Le `pull --rebase`, lui, s'applique bien au HEAD courant : il reste correct tel
quel.)

Puis, en best-effort — producteur du contrat de mesures SDD vers un consommateur
externe (SKILL-55, specs/skill-55.md), même tolérance que le hook backlog ci-dessus
(INFRA-11) : cet appel **ne peut jamais faire échouer `/deploy`**, config absente ou
consommateur en panne y compris. Gardé par sa présence → no-op total si absent :

```bash
TOOL="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd-push','push.mjs'))")"
[ -f "$TOOL" ] && node "$TOOL" || true
```

Après le push, afficher :
```
✓ Poussé sur main. Deploy déclenché.
```

---

## Règles strictes

- Exit code non-zéro à n'importe quelle étape → stopper, expliquer, ne pas continuer.
  Exception nommée, en mode normal seulement : le code `10` du script de
  l'Étape 0.2 (délégation `flow.json` déclinée) n'est pas un échec — continuer
  à l'Étape 0.4. Avec `--a-blanc`, le `10` est un arrêt (section « Mode à
  blanc ») : l'Étape 0.4 ouvre le pipeline historique, qui pousse.
- **Une étape décisive, un appel shell** (SKILL-177). Une commande dont le code de
  sortie décide de la suite se lance dans son propre appel shell : jamais enchaînée
  à la commande de l'étape suivante (`;`, `&&`, saut de ligne dans le même appel),
  jamais suivie d'un pipe (`| tail`, `| grep`, `| head`…) qui remplace son code de
  sortie par celui du filtre. Lire le code de sortie avant de lancer l'étape
  suivante. Pour lire une sortie longue sans pipe : la rediriger vers un fichier
  (`> <fichier> 2>&1`, `<fichier>` dans le dossier temporaire du système, jamais dans l'arbre de travail où un `git add -A` le commiterait), lire le code de sortie, puis lire le fichier.
- **Ce qui n'est pas un enchaînement d'étapes** : un préfixe `cd "<dossier>" &&
  <commande>` (il fixe le répertoire de la commande) ; l'affectation d'une variable
  que la commande lit, dans le même appel (l'outil shell ne garde pas les variables
  d'un appel à l'autre) ; un bloc que le skill écrit lui-même comme une seule unité, tant qu'aucune de ses lignes ne dépend du code de sortie d'une ligne précédente (un `|| …` ou un bloc de hook écrit tel quel dans l'étape).
- Ne jamais modifier `lib/changelog.ts`.
- Ne jamais remplacer `git push origin HEAD:main` par `git push origin main`, même
  si la permission de ce dernier est déjà accordée : voir l'avertissement Étape 4.1.
- La permission `Bash(git push origin HEAD:main)` doit être accordée dans le
  `.claude/settings.json` du projet (sinon simple prompt de permission, pas un échec).
