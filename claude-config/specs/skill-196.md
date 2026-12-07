---
id: SKILL-196
title: deploy.mjs valide et pousse un SHA figé (worktree détaché), plus de caducité sur main mouvant
type: ticket
status: shipped
priority: must
blockedBy: BLG-16
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-10-24
---

# SKILL-196

## Problème

Sur un projet doté d'un `.claude/flow.json` avec la clé `deploy`, `/deploy`
délègue à `tools/flow/deploy.mjs` (SKILL-183). Le script joue la séquence
**dans le checkout `main` partagé**, puis abandonne en code 6 (« HEAD
déplacé ») si `HEAD` a bougé pendant les vérifications.

Sur whereismycard, ce checkout reçoit un `/send` toutes les 15 à 40 minutes
en journée (`git log main --format='%ad %s' | grep 'chore(backlog): merge'`),
et la séquence (`deploy:preflight → lint:ratchet → typecheck → db:check →
build → test → e2e:deploy`) dure plusieurs minutes. Constaté le 2026-10-24
(conversation « Deploy », whereismycard) : un `/send` de DECK-PAGE-145 est
arrivé à 11:40:45, pendant `test` (démarré à 11:39:38). Vitest a lu un fichier
de test neuf avec un module chargé avant l'intégration :
`TypeError: pointerCaretX is not a function`, alors que le fichier passe
10/10 seul.

Deux défauts distincts :

1. **Correction** — les vérifications portent sur un arbre qui change sous
   elles. Le résultat ne correspond à aucun SHA : il peut être rouge à tort,
   ou vert à tort.
2. **Caducité** — même vert, le deploy est perdu dès qu'un `/send` voisin a
   avancé `main` (code 6). Plus il y a de sessions, moins un deploy aboutit.

## Décision

1. **Mode « snapshot », opt-in par projet.** Une clé `snapshot` de
   `flow.json` l'active. Sans elle, `deploy.mjs` garde son comportement
   actuel, code 6 compris. Une bascule implicite changerait le pipeline d'un
   projet sans qu'il l'ait demandé. L'activation sur whereismycard est
   CICD-05 (dépôt whereismycard).
2. **On valide un SHA figé, pas le checkout live.** Au départ, `X` =
   `HEAD` du checkout principal. La séquence `deploy` se joue dans un
   worktree **détaché sur `X`**, créé pour ce run et retiré à la fin. La
   liste `deploy` et les scripts sont ceux de **`X`** (lus dans le
   snapshot), pas ceux du checkout live. Seule la clé `snapshot`, qui décide
   du mode, est lue dans le live.
3. **On pousse `X`, pas `HEAD`** : `git push origin X:refs/heads/main`. Un
   `main` qui a avancé pendant le run n'est plus un échec. Ce qui est arrivé
   après `X` part au deploy suivant.
4. **Plus de `pull --rebase` dans le checkout live en mode snapshot.**
   `origin/main` doit être un ancêtre de `X` (constaté après un
   `git fetch origin main`). Sinon : code 4, rien n'est poussé. Le remote a
   divergé, et c'est à l'utilisateur de l'intégrer.
5. **Le `ship` est borné à `X`, et posé après le push.** Il passe par
   `hook ship --upto X` (BLG-16), dans le checkout principal. Le commit
   `chore(backlog): ship` atterrit sur le `main` local et part au push
   suivant. C'est de la donnée de backlog, pas du code de prod : ce décalage
   est assumé. Le placer avant le push sur `X` créerait un commit hors de la
   lignée de `main` local, et le deploy suivant ne serait plus un
   fast-forward.
6. **Garde de capacité du bundle backlog.** Un bundle antérieur à BLG-16
   ignore `--upto` et ferait un ship **en masse**, irréversible. Bundle
   absent : silence total, comme aujourd'hui (tolérance INFRA-11). Bundle
   présent : avant d'appeler le hook, le script lit la sortie de `help` et y
   cherche la sous-chaîne exacte `ship [--upto`. Sans elle, il **ne lance
   pas** le hook : un avertissement, les tickets restent `merged`. Après
   l'appel, l'absence de la ligne `[backlog:hook] ship : borné à <X>` est
   aussi signalée.
7. **Le marqueur porte `validated = pushed = X`.** C'est ce que le hook
   pre-push de whereismycard accepte sans rien rejouer : marqueur de forme
   valide, `pushed` égal au SHA poussé, diff vide entre les deux. Constaté
   dans `D:\whereismycard\.githooks\pre-push.mjs`, `prePush`, étape 1.
8. **Ce que le run valide doit rester `X`, et le script le constate.** Le
   `HEAD` du snapshot est relevé avant et après les étapes, ainsi que son
   statut. S'il a bougé, ou si le statut a changé, est non vide au départ ou
   ne peut pas être relevé : code 7, rien n'est poussé. `/sync-all` et
   `/worktree-clean` ignorent en outre les worktrees `flow-deploy-*`, pour
   ne pas les rebaser ni proposer leur suppression pendant un run.

## Portée

Constat préalable :
`grep -rn "deploy.mjs\|HEAD déplacé\|runBacklogHook\|premiereDependance\|dependanceResolue" commands tools __tests__ docs specs`
dans `~/.claude`, et `grep -n "worktree" commands/sync-all.md commands/worktree-clean.md`.
Les porteurs de code sont `tools/flow/{deploy,backlog-hook,config,proc,verify}.mjs`,
`commands/deploy.md`, `commands/sync-all.md` et `commands/worktree-clean.md`.
Ceux de test sont `__tests__/flow-{deploy,deploy-wiring,config,backlog-hook,verify,proc}-coherence.test.js`.
`specs/skill-190.md` (`maturing`) cite aussi `deploy.mjs` : il reçoit une
ligne de renvoi vers ce ticket (point 7).

1. **`tools/flow/config.mjs`**
   - `KNOWN_KEYS` reçoit `snapshot`.
   - `snapshot` est un objet `{ "copy": [<chemin relatif>, …] }`. `copy` est
     facultatif et vaut `[]` s'il est absent. Chaque entrée est une chaîne non
     vide et relative. Elle est refusée (`FlowConfigError`) si, après
     découpage sur `/` **et** `\`, un segment vaut `..`, ou si elle commence
     par `/`, par `\` (UNC compris) ou par une lettre de lecteur.
   - `snapshot` sans `deploy` lève `FlowConfigError`.
   - `readFlowConfig` rend `snapshot: { copy: string[] } | null`.
2. **`tools/flow/proc.mjs`** — `premiereDependance` et `dependanceResolue`
   y sont **déplacées** depuis `verify.mjs`, à l'identique. `verify.mjs` les
   importe de `proc.mjs` et les ré-exporte, pour ne pas casser ses
   importeurs. Même schéma que les déplacements de SKILL-184/185.
3. **`tools/flow/backlog-hook.mjs`** — `runBacklogHook(event, { cwd, args = [], deps })` :
   - `args` est ajouté après l'événement dans l'appel au bundle ;
   - le retour gagne un champ `out` : la sortie standard du bundle, `''` si
     le hook n'a pas tourné ;
   - défaut `[]`, et le champ ajouté est ignoré des appelants actuels :
     `send.mjs` et le mode historique de `deploy.mjs` sont inchangés.
4. **`tools/flow/deploy.mjs`** — `snapshot` absent : séquence actuelle,
   inchangée. `snapshot` présent :
   1. garde de branche ; lecture de la clé `snapshot` dans le `flow.json` du
      checkout live ;
   2. `X` = `git rev-parse HEAD` du checkout principal. L'état de l'arbre
      live n'est **pas** un critère : on valide le contenu de `X` ;
   > ⚠️ **Supersédé par SKILL-281** : le point 3 ci-dessous ne vaut plus pour un reste dont le run est mort — `deploy.mjs` le retire lui-même, liens d'abord ; seuls un run vivant ou un nom sans PID lisible restent signalés.

   3. avertissement listant les worktrees `flow-deploy-*` déjà présents dans
      `git worktree list` (reste d'un run interrompu, ou run concurrent). Ils
      ne sont pas retirés ;
   4. chemin du snapshot :
      `<racine>/.claude/worktrees/flow-deploy-<12 premiers caractères de X>-<suffixe>`.
      Le suffixe est fourni par `deps.suffix()` (défaut : horodatage en ms et
      PID). Le chemin doit être ignoré par git (`git check-ignore -q`), sinon
      code 2 et rien n'est créé ;
   5. `git worktree add --detach <chemin> X`. En cas d'échec : code 2 ;
   6. **à partir d'ici, toute sortie retire le snapshot** (point 15), dans un
      `finally` qui couvre aussi les exceptions ;
   7. configuration de `X` : `readFlowConfig` et `checkScripts` sur le
      **snapshot**. Sans clé `deploy` dans `X`, ou avec une config invalide,
      un script absent ou un `snapshot` absent de `X` : code 2 ;
   8. copie de chaque entrée de `snapshot.copy` du checkout principal vers
      le snapshot :
      - l'entrée doit être ignorée par git **dans le snapshot**
        (`git -C <snapshot> check-ignore -q <entrée>`), sinon code 2 : copier
        un fichier suivi remplacerait le contenu de `X` ;
      - la source doit être un **fichier**, sinon code 2 (un dossier ou une
        source absente aussi) ;
      - une destination **déjà présente** est sautée, jamais écrasée. Le hook
        `post-checkout` d'un projet peut l'avoir fournie, par exemple par lien
        physique vers la source, qu'une copie tronquerait ;
   9. environnement :
      - la première dépendance déclarée doit se résoudre depuis le snapshot
        (`premiereDependance` et `dependanceResolue` de `proc.mjs`) ;
      - le `package-lock.json` du snapshot doit être identique, octet pour
        octet, à celui du checkout principal (les deux absents compte comme
        identique). C'est une **heuristique** déclarée : elle peut donner un
        code 9 à tort (lockfile live en avance sur `X`), jamais une sortie
        dangereuse, et elle ne prouve pas que `npm install` a tourné ;
      - en cas d'échec : code 9, rien n'est installé ;
   10. relevés du snapshot avant les étapes : `releveHead` et `releveStatut`.
       Un statut non vide ou `null` donne le code 7 ;
   11. `runSteps(deploy de X)` avec `cwd` = snapshot. Si rouge : code 3 ;
   12. relevés après les étapes. Un `HEAD` différent de `X`, un statut
       différent ou `null` donnent le code 7, et rien n'est poussé ;
   13. `git fetch origin main`, puis `git merge-base --is-ancestor origin/main X`.
       Code de sortie 1 : code 4 « `origin/main` a divergé de X ». Tout autre
       échec (fetch compris) : code 4 aussi, avec la sortie git relayée ;
   14. le marqueur `{ format: 1, validated: X, pushed: X, steps }` est écrit
       (`writeMarker`, inchangé). Puis
       `git push origin X:refs/heads/main`, depuis le checkout principal (le
       hook pre-push de whereismycard refuse un push depuis un worktree lié).
       Refus : marqueur supprimé, code 5. Puis le ship :
       - bundle absent : rien ;
       - bundle présent : `<bundle> help` est lu. Sans `ship [--upto`, un
         avertissement `ship non posé — bundle backlog sans --upto (BLG-16) : npm run backlog:install dans backlog-cli`,
         et aucun appel au hook ;
       - sinon `runBacklogHook('ship', { cwd: <checkout principal>, args: ['--upto', X] })`,
         puis contrôle de la ligne `[backlog:hook] ship : borné à <X>` dans
         `out` (absente : avertissement) ;
       - le ship ne change jamais le code de sortie (tolérance INFRA-11).
       Puis les mesures (inchangées), puis `✓ Poussé sur main : <X>.`, avec le
       nombre de commits de `main` postérieurs à `X` s'il y en a
       (`git rev-list --count X..HEAD`) ;
   15. retrait : `git worktree remove --force <chemin>`. Un retrait en échec
       ne change pas le code de sortie. Il donne un avertissement qui nomme
       le chemin et la commande à rejouer.
   - `EXIT_CODES` : `4` devient `'pull --rebase en échec (checkout live) ou origin/main divergent (snapshot)'`.
     S'ajoutent `7: 'snapshot non conforme à X'` et `9: 'environnement du snapshot'`.
     `6` reste, pour le seul mode historique.
   - La ligne de tête `[flow] Séquence deploy : …` nomme le mode
     (`snapshot de <X>` ou `checkout live`).
   - Un arrêt du processus lui-même (kill) n'est pas couvert par le
     `finally` : c'est le cas que l'avertissement du point 3 rend visible au
     run suivant.
5. **`commands/deploy.md`, Étape 0.2**
   - décrire le mode snapshot en quelques lignes : SHA figé, push de `X`,
     ship après le push et borné à `X` ;
   - table des codes :
     - `4` : distinguer les deux modes, la conduite `rebase --abort` ne
       valant qu'en checkout live ;
     - `6` : « mode checkout live seulement » ;
     - `7` (nouveau) : **stopper**, relayer, nommer le relevé fautif ;
     - `9` (nouveau) : **stopper**, relayer.
   - ⚠️ Le test W1 compte **tout** nombre entre backticks de l'Étape 0.2. La
     description ne doit donc citer aucun nombre en code hors des codes de
     sortie (écrire « les douze premiers caractères » en toutes lettres,
     jamais en chiffres entre backticks).
6. **`commands/sync-all.md` et `commands/worktree-clean.md`** — les
   worktrees dont le chemin finit par un dossier `flow-deploy-*` sont exclus,
   de l'Étape 3 de `/sync-all` (rebase) comme de la classification de
   `/worktree-clean`. Une ligne dit pourquoi : ce sont des snapshots
   éphémères de `/deploy`, retirés par lui. Si un test de forme fige le texte
   de ces skills, il est mis à jour dans le même commit.
7. **`specs/skill-190.md`** — une ligne en tête de son § Problème : « Relire
   SKILL-196 (mode snapshot de `deploy.mjs`) avant de maturer : le push y est
   `X:refs/heads/main` et non `HEAD:main`. »

## Hors-scope

- **Activer le mode sur whereismycard** : c'est **CICD-05** (dépôt
  whereismycard, `blockedBy: SKILL-196`). Il porte la valeur de
  `snapshot.copy` (`.env.local` est déjà fourni par son `post-checkout`) et
  les deux constats en conditions réelles que ce ticket ne peut pas faire :
  - la racine que Next/Turbopack choisit quand il trouve deux
    `package-lock.json` (snapshot et checkout parent) ;
  - les verrous Windows sur `.next` au retrait du snapshot, si un serveur e2e
    survit.

  Préalable : réinstaller le bundle backlog (`npm run backlog:install` dans
  backlog-cli) pour embarquer BLG-16.
- **Durée de la séquence** (cache par SHA, build déjà fait par Vercel) : à
  mesurer d'abord sur les logs de `runSteps`, ticket à part.
> ⚠️ **Supersédé par SKILL-281** : le balayage est livré pour les restes dont le run est mort (PID du nom jugé par `pidVivant`) ; celui d'un run vivant ou sans PID lisible n'est toujours pas retiré.

- **Balayage automatique des snapshots orphelins** : écarté, parce qu'il
  retirerait celui d'un run concurrent. Le point 4.3 les signale.
- **`send.mjs`** : il ne change pas. Le champ `out` ajouté au retour de
  `runBacklogHook` est ignoré par lui.
- **SKILL-190** (limite de temps du hook pre-push) : indépendant, renvoi posé
  dans sa spec (Portée 7).
- **Deux deploys simultanés en mode snapshot** (amendement du 2026-10-24,
  escalade E1 du finding 6) : ils partagent un seul fichier marqueur. Un run
  qui écrit le sien pendant le push d'un autre fait refuser ce push par le
  hook pre-push (code 5). C'est une **limite déclarée** : le refus est sûr,
  rien de faux n'est poussé, et la sortie est une relance de `/deploy`. Ni
  verrou ni marqueur par SHA.

## Tests

Toutes les I/O de `main` sont injectées, comme aujourd'hui. Fichiers
existants, nommés d'après leur sujet, mis à jour dans le même commit.

**`__tests__/flow-config-coherence.test.js`**
- C1 — `snapshot: { copy: [".env.local"] }` avec `deploy` → `copy` rendu tel
  quel ; `snapshot: {}` → `copy: []`.
- C2 — `snapshot` sans `deploy` → `FlowConfigError`.
- C3 — refus : `snapshot` non objet, `copy` non tableau, entrée vide ou non
  chaîne, `..` (`../x`, `a/../b`, `a\..\b`), absolu (`/x`, `\x`, `\\srv\x`,
  `C:/x`, `C:\x`).
- C4 — `snapshot` absent → `snapshot: null`. Les cas existants restent verts.

**`__tests__/flow-proc-coherence.test.js`** et
**`__tests__/flow-verify-coherence.test.js`**
- P1 — `premiereDependance` et `dependanceResolue` importables depuis
  `proc.mjs`, et toujours depuis `verify.mjs` (ré-export). Les cas existants
  de `verify` restent verts. Si un test garde l'absence de copie de brique
  dans `verify.mjs`, il reste vert.

**`__tests__/flow-backlog-hook-coherence.test.js`**
- B1 — `args: ['--upto', 'abc']` → le bundle est appelé avec
  `[tool, 'hook', 'ship', '--upto', 'abc']`.
- B2 — sans `args` → appel inchangé (non-régression de `send.mjs`).
- B3 — `out` rend la sortie du bundle ; `''` si l'outil est absent.

**`__tests__/flow-deploy-coherence.test.js`**
- Le test qui fige `EXIT_CODES` (actuellement `toEqual` sur `{0,2,3,4,5,6,10}`)
  est mis à jour : libellé de `4`, plus `7` et `9`. Les autres cas du mode
  historique restent verts sans retouche, code 6 compris.
- Mode snapshot. **Sur chaque cas à partir de la création du worktree, le
  test affirme le retrait du snapshot.**
  - D1 — nominal :
    - le worktree est créé sur `X`, et les étapes viennent du `flow.json`
      **du snapshot**, jouées avec `cwd` = snapshot ;
    - fetch et ancestry passent, le marqueur vaut `validated = pushed = X` ;
    - le push `X:refs/heads/main` part depuis le checkout principal, et le
      ship avec `--upto X` **après** ;
    - la ligne de tête dit `snapshot de <X>`, code 0.
  - D2 — `HEAD` du checkout principal qui avance pendant les étapes →
    code 0, **`X`** est poussé, et le message final compte les commits
    postérieurs.
  - D3 — étape rouge → code 3, aucun push ni ship.
  - D4 — chemin du snapshot non ignoré → code 2, aucun `worktree add`.
  - D5 — échec de `worktree add` → code 2.
  - D6 — `flow.json` de `X` sans `deploy`, ou script absent du
    `package.json` de `X` → code 2. Le `flow.json` live n'est pas lu pour la
    liste.
  - D7 — `copy` avec une entrée suivie par git, une source absente, ou une
    source qui est un dossier → code 2.
  - D8 — destination de `copy` déjà présente → non écrasée (contenu
    inchangé), run poursuivi.
  - D9 — lockfile différent, ou dépendance non résolue → code 9, aucune
    étape jouée.
  - D10 — statut du snapshot non vide ou `null` avant les étapes → code 7.
  - D11 — statut modifié par les étapes, ou `HEAD` du snapshot différent de
    `X` après les étapes (le scénario `/sync-all`) → code 7, aucun push.
  - D12 — `origin/main` non ancêtre de `X` → code 4 ; fetch en échec →
    code 4 avec la sortie relayée. Aucun push, marqueur non écrit.
  - D13 — push refusé → code 5, marqueur supprimé, aucun ship.
  - D14 — bundle absent → aucun `help`, aucun avertissement de ship, code 0.
  - D15 — `help` sans `ship [--upto` → hook **non** appelé, avertissement,
    code 0.
  - D16 — hook appelé, `out` sans ligne `borné à` → avertissement, code 0.
  - D17 — retrait en échec → avertissement qui nomme le chemin, code
    inchangé.
  - D18 — exception levée pendant `runSteps` → snapshot retiré, exception
    propagée.
  - D19 — worktrees `flow-deploy-*` préexistants → avertissement qui les
    liste, aucun retrait.
  - D20 — checkout live **sale** au départ → run et marqueur normaux.
  - D21 — sans `snapshot` → la ligne de tête dit `checkout live`.
  - D22 — **dépôt git réel** dans un tmpdir. Montage :
    - identité git locale, remote nu, `.gitignore` qui ignore
      `.claude/worktrees/` ;
    - `flow.json` avec `deploy` et `snapshot`, et un `package.json` dont les
      scripts sont des `node -e` ; l'un d'eux ajoute un commit au checkout
      principal pendant le run ;
    - `deps.backlogTool` et `deps.pushTool` remplacés par des scripts
      factices.

    Attendu : code 0, `origin/main` vaut `X` et non le nouveau `HEAD`, et
    aucun worktree `flow-deploy-*` ne reste dans `git worktree list`.
- **Mutations-témoins**, rejouées à l'implémentation :
  - pousser `HEAD:main` au lieu de `X:refs/heads/main` → D2 et D22 rougissent ;
  - déplacer le ship avant le push → D1 et D13 rougissent ;
  - ne relever que le statut et pas le `HEAD` → D11 rougit.

**`__tests__/flow-deploy-wiring-coherence.test.js`**
- W1 (existant) — la table des codes de l'Étape 0.2 liste exactement les
  clés de `EXIT_CODES`, `7` et `9` compris.
- W2 — la ligne `6` dit « checkout live », la ligne `9` dit « stopper », et
  la ligne `4` distingue les deux modes.

**Skills `/sync-all` et `/worktree-clean`** — si un test de forme existe pour
l'un d'eux (`grep -rln "sync-all\|worktree-clean" __tests__`), il couvre la
présence de l'exclusion `flow-deploy-*`. Sinon, aucun test n'est créé pour
ce seul ajout de prose.

## Vérification

1. `npm test` dans le worktree de `claude-config`. Un worktree exige d'abord
   `npm install` (`CLAUDE.md`, § « Environnement de test »). Toute la suite
   est verte.
2. D22 est la vérification rejouable du mode snapshot sur un vrai dépôt. On
   ne lance **aucune** exécution manuelle de `deploy.mjs` contre un remote
   réel depuis ce ticket.
3. La première exécution réelle sur whereismycard appartient à CICD-05.

## Challenge

Dosage cas 2 : 2 challengers vierges, lentilles archi et sceptique, le
2026-10-24. Leurs objections sont fusionnées sous une numérotation unique.

1. **Snapshot rebasé ou supprimé par `/sync-all` / `/worktree-clean`** (archi et
   sceptique) — **révisée**, décision tranchée par l'utilisateur (« si c'est
   que ça c'est ok ») :
   - relevé du `HEAD` avant et après, code 7 (Décision 8, Portée 4.10–4.12,
     D11) ;
   - exclusion `flow-deploy-*` dans les deux skills (Portée 6).
2. **Ticket d'activation sans identifiant** (archi) — **révisée**, préco non
   contestée : CICD-05 ouvert dans whereismycard. Il porte les constats sur
   la racine Next et sur les verrous Windows (Hors-scope).
3. **Config et scripts lus dans le live, pas dans `X`** (archi et sceptique)
   — **révisée** : Décision 2, Portée 4.7, D6.
4. **`copy` sur `.env.local` déjà lié par `post-checkout`** (sceptique) —
   **révisée** : une destination présente n'est jamais écrasée (Portée 4.8,
   D8).
5. **`copy` d'un fichier suivi, ou d'un dossier, et `..` derrière `\`**
   (archi et sceptique) — **révisée** : Portée 1 et 4.8, C3, D7.
6. **Statut `null` ou non vide au départ** (archi et sceptique) —
   **révisée** : Portée 4.10, D10.
7. **Sortie du hook non exposée pour contrôler `borné à`** (sceptique) —
   **révisée** : champ `out` (Portée 3, B3).
8. **Faux avertissement quand le bundle est absent** (archi et sceptique) —
   **révisée** : silence (Décision 6, D14).
9. **Sonde de capacité par sous-chaîne `--upto` trop large** (sceptique) —
   **révisée** : sous-chaîne exacte `ship [--upto`.
10. **Retrait non garanti sur exception et sur kill** (archi et sceptique) —
    **révisée** pour l'exception (`finally`, D18). **Défendue** pour le kill :
    pas de balayage automatique, qui retirerait le snapshot d'un run
    concurrent ; avertissement au run suivant (Portée 4.3, D19).
11. **Code 4 au libellé et à la conduite faux en mode snapshot** (archi et
    sceptique) — **révisée** : libellé `EXIT_CODES[4]`, Portée 5, W2.
12. **Suffixe du chemin non injectable** (archi et sceptique) — **révisée** :
    `deps.suffix()`.
13. **Lockfile comparé au live, pas à l'installé** (archi et sceptique) —
    **défendue**, préco non contestée : heuristique déclarée comme telle, qui
    échoue vers le sûr (code 9, rien n'est poussé). Le cas où rien n'a été
    réinstallé est celui d'aujourd'hui avec le checkout live (Portée 4.9).
14. **Import des briques depuis le CLI `verify.mjs`** (archi) — **révisée** :
    déplacement dans `proc.mjs` (Portée 2, P1).
15. **Test `EXIT_CODES` faussement déclaré inchangé, et piège de W1**
    (sceptique) — **révisée** : § Tests et Portée 5.
16. **D14 d'origine : mesures réelles, identité git et `.gitignore` absents**
    (sceptique) — **révisée** : D22.
17. **Retrait non affirmé sur tous les codes, et branches sans test** (archi
    et sceptique) — **révisée** : D5, D12, D14, D18, D21 et l'en-tête du mode
    snapshot.
18. **W1 ne contrôle que les clés** (archi) — **révisée** : W2.
19. **Aucune mutation ne garde l'ordre « ship après push »** (archi) —
    **révisée** : seconde et troisième mutations-témoins.
20. **Vérification 2 non rejouable, et qui pousserait réellement** (archi et
    sceptique) — **révisée** : remplacée par D22.
21. **Renvoi SKILL-190 porté d'un seul côté** (archi) — **révisée** : ligne
    posée dans `specs/skill-190.md` (Portée 7).
22. **Serveur e2e présenté comme inchangé** (archi) — **défendue** : le
    comportement du serveur ne change pas. Le risque de verrou au retrait est
    couvert par l'avertissement D17 et constaté dans CICD-05.
23. **Racine Next/Turbopack non constatée** (archi) — **défendue** pour ce
    ticket : invérifiable depuis `claude-config`, et porté par CICD-05
    (Hors-scope).

## Escalades (D10)

### E1 (finding 6) — deux deploys en mode snapshot se disputent le même marqueur
→ Traitée sur place (2026-10-24).

- **Finding** : n° 6 du registre de la gate du 2026-10-24, E1, sévérité
  `mineur`.
- **Ce que la gate a trouvé** : tous les runs partagent un seul
  `flow-deploy-validated.json` dans le dossier git commun
  (`tools/flow/deploy.mjs`, `MARKER_NAME`, `writeMarker`). Le hook pre-push
  de whereismycard n'accepte un push sans rien rejouer que si
  `marker.pushed === <SHA poussé>` (`D:\whereismycard\.githooks\pre-push.mjs`,
  `prePush`, étape 1). Si un run B écrit son marqueur entre l'écriture de
  celui de A et la lecture par le hook pendant le push de A, le hook de A
  retombe sur le contrôle complet et refuse (« HEAD ≠ SHA poussé »). A sort
  en code 5. Le correcteur a fermé les deux autres chemins du scénario
  (8c92b87) : le marqueur n'est plus supprimé au départ en mode snapshot, et
  il n'est supprimé sur refus que s'il porte encore les valeurs de ce run.
  Reste la **réécriture** par B. Le refus est sûr : rien de faux n'est
  poussé, et le coût est une relance.
- **Pourquoi l'implémenteur ne pouvait pas le corriger** : fermer ce
  chemin, c'est sérialiser les runs ou distinguer leurs marqueurs. La spec
  ne pose ni l'un ni l'autre. Un verrou qui refuse exige un code de sortie
  neuf (`EXIT_CODES` est une liste fermée, verrouillée par W1). Un verrou
  qui attend exige une politique de délai et de verrou périmé. Un marqueur
  par run change le contrat du hook pre-push, qui vit dans un autre dépôt.
  Ce sont trois décisions de *quoi*.
- **Issues possibles, non tranchées** :
  1. accepter le résidu (refus sûr, relance manuelle) et l'écrire en limite
     déclarée dans le § Hors-scope ;
  2. un verrou exclusif de `deploy.mjs` en mode snapshot, qui refuse un
     second run avec un code de sortie neuf ;
  3. un verrou qui attend la fin du run en cours, avec un délai et une
     reprise de verrou périmé ;
  4. un marqueur par SHA (`flow-deploy-validated-<X>.json`), qui exige de
     changer le hook pre-push de whereismycard, à porter par CICD-05 ou par
     un ticket voisin.
- **Diagnostic de méthode** : la cause est une omission de la spec, qui ne
  dit rien des runs concurrents alors que le mode snapshot les rend
  possibles. Le contrôle **3** (énumérer les branches et les régimes du
  mécanisme touché) aurait dû l'attraper : le régime « deux runs en même
  temps » n'est pas énuméré.
- **Arbitrage** (2026-10-24, tranché par l'utilisateur) : issue 1. Le cas
  est une limite déclarée, écrite au § Hors-scope (« Deux deploys simultanés
  en mode snapshot »). Aucun ticket traitant.
