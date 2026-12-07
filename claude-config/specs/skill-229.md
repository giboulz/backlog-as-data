---
id: SKILL-229
title: cloture : tuer les process orphelins et retirer le worktree d'un agent fini sans travail en cours
type: ticket
status: shipped
priority: must
kind: bug
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-11-09
---

# SKILL-229

## Symptôme

Le 2026-11-08 et le 2026-11-09, sur whereismycard, **4 des 10 sessions** clôturées par `/cloture`
ont échoué au premier essai, toutes pour la même cause. Transcripts, sous
`C:/Users/gibou/.claude/projects/` :

| Transcript | Agent | Suite |
|---|---|---|
| `D--whereismycard--claude-worktrees-sdd-run-lot-analytics-combo-bd15c3/5ddf5dcd-1e8b-498d-9604-bbbe8f40a417.jsonl` | `agent-ae10d3643b4c6932c` (NAV-45) | `error` « Permission denied » ; relancé |
| `D--whereismycard--claude-worktrees-sdd-run-lot-analytics-combo-bd15c3/2f124cc0-87fa-46d3-94a6-f4727584049d.jsonl` | `agent-ace2eb985d993b468` (NAV-48) | `error` « Permission denied » ; nettoyage à la main, relancé |
| `D--whereismycard--claude-worktrees-sdd-run-lot-catalog-09-8e0b9f/05fd92d4-6566-42d8-940b-b8d1d8523bf2.jsonl` | `agent-aa30138cf587baa67` (ANALYTICS-12) | `error` « Permission denied » ; **jamais archivée** |
| `D--whereismycard--claude-worktrees-sdd-run-lot-deck-export-39af89/e35ac8df-661c-4613-8785-07586a6480da.jsonl` | `agent-ab1350e5c8d375326` (CHARTE-14) | `error` « Permission denied » ; nettoyage à la main ; puis `archive_session` **refusé** par l'app (« still has live work … a background task ») ; 3ᵉ `/cloture` |

Moyen de constat : `grep -l '<command-name>/cloture'` sur ces fichiers, puis lire les lignes
JSON que rend `cloture.mjs agents` après l'invocation.

Cas antérieurs de même forme : `memory/candidates/candidate_cloture_worktree_permission_denied.md`
(n=3) et `memory/candidates/candidate-impl-processus-orphelin-bloque-cloture.md` (n=2), depuis le
2026-10-25. Dans chacun, l'agent fautif avait été notifié « waiting on its own background work ».

État de `D:/whereismycard` le 2026-11-09 (`ls D:/whereismycard/.claude/worktrees` contre
`git -C D:/whereismycard worktree list`) : 9 dossiers résiduels inconnus de git, dont les 4
ci-dessus, **y compris après le nettoyage « à la main »**.

## Cause racine

1. **Tâche d'arrière-plan orpheline.** L'implémenteur ou le correcteur SDD lance une commande
   Bash en arrière-plan, rend son rapport, et la tâche survit à l'agent. Forme réelle, dans le
   transcript propre de CHARTE-14
   (`…deck-export-39af89/e35ac8df-…/subagents/agent-ab1350e5c8d375326.jsonl`) :
   `cd /d/whereismycard/.claude/worktrees/agent-ab1350e5c8d375326 && timeout 580 npm test …`,
   ou `timeout 580 npm test …` sans chemin. Sous Windows, ce process tient le worktree (son
   dossier courant au moins) : `git worktree remove` supprime les fichiers puis échoue sur le
   dossier.
2. **Retrait à moitié, classé en erreur bloquante.** `tools/cloture/cloture.mjs` (verbe `agents`)
   ne voit pas l'orpheline quand le worktree n'est pas verrouillé, et quand il l'est, il garde le
   worktree en `kept-running`. Dans le premier cas il tente `git worktree remove`, qui échoue à
   moitié : worktree désenregistré, dossier vide restant, branche gardée, ligne `error` qui bloque
   l'archivage, alors que rien n'est à perdre. Aux passes suivantes, l'agent sort `absent` et le
   dossier n'est jamais nettoyé (règle 1 de `decide` : aucun chemin reconstruit pour un lancement).
3. **La session reste « vivante » pour l'app.** La tâche orpheline est du « live work » :
   `archive_session` est refusé.

**Constat du 2026-11-09 (décisif pour la correction)** : un agent témoin, lancé depuis une
session, laisse `sleep 600` en arrière-plan puis rend son rapport ; le harnais le notifie
« waiting on its own background work ». La ligne de commande du process ne cite aucun chemin
(`Get-CimInstance Win32_Process | Where-Object CommandLine -match <marqueur>`). L'orchestrateur
appelle `TaskStop` sur l'id de la tâche : les process `bash.exe` disparaissent (même commande),
l'agent passe à « finished », et le transcript propre du sous-agent porte une notification
`<status>stopped</status>` sur le `tool_use_id` de la tâche. L'id passé à `TaskStop` se lit dans
le résultat de l'outil Bash : « Command running in background with ID: <id>. ».

## Correction attendue

Arbitrages pris avec l'utilisateur le 2026-11-09 (analyse, puis challenge) :

- **Arrêter les tâches orphelines par le harnais**, pas par l'OS : l'outil les **liste**, le skill
  les arrête par `TaskStop`, puis rejoue le volet 1. Aucun `taskkill`, aucune recherche par ligne
  de commande (option écartée au challenge : elle rate la forme réelle ci-dessus).
- **Prédicat « plus de travail en cours »** par worktree d'agent : agent fini (`running` faux),
  aucune tâche d'arrière-plan ouverte **une fois les orphelines arrêtées**, `git status` vide,
  `main..branche` = 0. `kept-dirty` / `kept-ahead` inchangés, bloquants.
- **Dossier résiduel** (retrait à moitié, ou lancement `absent` dont le dossier existe) : retiré
  s'il ne contient aucun fichier. S'il est vide mais **impossible à supprimer** (tenu par un
  process hors harnais), la ligne ne bloque pas : rien n'est à perdre, `detail` le nomme.
- **Hors périmètre** : les tâches d'arrière-plan de la session elle-même (un serveur de dev lancé
  par l'utilisateur) ne sont pas arrêtées ; si l'app refuse l'archivage pour elles, `/cloture`
  relaie le refus comme aujourd'hui. Le stock existant (dossiers résiduels, branches déjà dans
  `main`) reste à `/worktree-clean`. Le nettoyage à la source dans `/sdd-run-ticket` est
  SKILL-228, qui consomme le verbe `tasks` ci-dessous.

## Portée

1. **`tools/cloture/cloture.mjs` — lecture des tâches.**
   - Nouvelle fonction pure exportée `openBackgroundTaskIds(text)` → `[{ toolUseId, taskId }]` :
     les tâches que `openBackgroundTasks(text)` rend ouvertes, chacune avec l'id lu dans le
     résultat de son `tool_use` par le motif `Command running in background with ID: <id>`
     (`<id>` = `[A-Za-z0-9_-]+`). Pas de motif lisible → `taskId: null`. `openBackgroundTasks`
     reste inchangée (g1…g14 restent verts) ; la nouvelle fonction s'appuie dessus, sans recopier
     sa reconnaissance des fins.
2. **`cloture.mjs`, verbe `agents` — les issues, régime par régime.**
   - **nouvelle issue `kept-orphan`** : lancement (`source: launch`), agent fini (`running`
     faux), transcript propre trouvé, au moins une tâche ouverte. Verrouillé **ou non** : le
     transcript propre est lu pour **tout** lancement, plus seulement pour un verrouillé. La ligne
     porte une clé de plus, `tasks` : la liste des `taskId` non nuls ; `detail` nomme chaque tâche
     (`<taskId> (<toolUseId>)`) et celles dont l'id est illisible. Le worktree n'est pas touché.
     Elle précède `kept-dirty` et `kept-ahead` dans `decide` : arrêter une tâche d'un agent fini
     ne perd aucun travail.
   - **`kept-running`** : agent sans fin constatée (`running`), **ou** lancement verrouillé dont
     le transcript propre est introuvable (preuve non faite, comme aujourd'hui).
   - **`removed`** : inchangé, avec le texte de note du verrou levé corrigé en « verrou du harnais
     levé : agent fini, tâches d'arrière-plan closes ».
   - **retrait à moitié** — `git worktree remove` échoue : relire `git worktree list
     --porcelain`. Entrée toujours là → comportement actuel (verrou remis, `error`). Entrée
     partie → **règle du dossier résiduel** (ci-dessous), puis `settleBranch`.
   - **`absent` d'un lancement** dont le dossier `<checkout principal>/.claude/worktrees/<agent>`
     existe : règle du dossier résiduel. Le checkout principal se lit par `mainCheckoutOf`
     (première entrée de `git worktree list --porcelain`), **jamais** sous `repo`, qui est la
     racine de la session (`commands/cloture.md` passe `git rev-parse --show-toplevel`).
     Constat : `git -C D:/whereismycard worktree list --porcelain | grep agent-`.
   - **règle du dossier résiduel** : un lien ou une jonction dedans est retiré par `removeLink`
     sans être suivi ; le reste est parcouru (sans suivre les liens). Aucun fichier → suppression ;
     réussie → `detail` « dossier résiduel retiré » ; en échec → `detail` « dossier résiduel vide
     non supprimé : <motif> », **sans** changer l'issue. Un fichier → rien n'est supprimé : retrait
     à moitié → `error` (nombre de fichiers dans `detail`) ; `absent` → `not-registered`.
   - issue de la ligne : retrait à moitié → `removed` ; `absent` → `absent`. `settleBranch` est
     joué dans les deux cas (branche ancêtre de `main` → supprimée).
   - **inchangés** : `kept-dirty`, `kept-ahead`, `error` d'un `git status` en échec,
     `not-registered` et `absent` d'un refus.
   - `decide` : la règle 1 rend `not-registered` aussi pour un lancement dont le dossier résiduel
     porte un fichier ; le paramètre `backgroundOpen` est remplacé par `openTasks` (nombre) et
     `ownTranscript` (booléen).
3. **Nouveau verbe `tasks`** (consommé par SKILL-228) :
   `node cloture.mjs tasks --agent <agent-id> [--session-id <id>] [--projects-root <chemin>]`.
   Lit le transcript propre `subagents/<agent-id>.jsonl` de la session (même résolution que
   `agents`) et rend **une** ligne JSON `{ agent, transcript, tasks: [{ taskId, toolUseId }] }`,
   code 0. Code 2 : argument manquant ou invalide, transcript de session introuvable, transcript
   propre introuvable. Il ne modifie rien. Usage et en-tête du fichier mis à jour.
4. **`commands/cloture.md`.**
   - Premier encadré : les gestes destructeurs comptent aussi l'arrêt, par `TaskStop`, des tâches
     d'arrière-plan des agents finis de la conversation.
   - Condition de chargement : le `ToolSearch` unique devient
     `select:mcp__ccd_session_mgmt__archive_session,mcp__ccd_session_mgmt__list_sessions,TaskStop`,
     joué **avant** le volet 1.
   - Volet 1 : ligne `kept-orphan` dans le tableau ; ligne `kept-running` → « Agent en cours :
     arrière-plan sans fin constatée, ou transcript propre introuvable : gardé » ; ligne `absent`
     → mention du dossier résiduel. Puis la conduite : pour chaque ligne `kept-orphan`, `TaskStop`
     sur chaque id de `tasks`, puis **rejouer le bloc du volet 1 une fois**. Un refus ou un échec
     de `TaskStop` se cite ; ne rien rejouer d'autre. Après la seconde passe, une ligne encore
     `kept-orphan` bloque.
   - § Archivage : `kept-orphan` rejoint la liste des issues qui bloquent.
5. **Bandeaux de supersession**, forme canonique `> ⚠️ **Supersédé par SKILL-229** : …`
   (`__tests__/helpers/bandeau-supersession.js`) :
   - `specs/skill-176.md`, sous la puce « agent de source **lancement** : `absent`. Aucun chemin
     n'est reconstruit » (D3) ;
   - `specs/skill-197.md`, sous `## Décision`, à côté de celui de SKILL-217 : D1 (une tâche
     ouverte d'un agent fini ne garde plus le worktree en `kept-running`, elle sort `kept-orphan`).
6. **Tests** : `__tests__/cloture-coherence.test.js` (§ Tests).

## Tests

Dans `__tests__/cloture-coherence.test.js`. Les cas neufs sont numérotés **à partir de c20**
(c1…c19 existent : `grep -n "itGit(\`c" __tests__/cloture-coherence.test.js`). Un `deps` factice
reste la règle : aucun test ne dépend de la table de processus de la machine (convention l. 787).

Fonctions :
- t1 `openBackgroundTaskIds` : tâche ouverte avec résultat « Command running in background with
  ID: b6jxtkjrw. … » → `{ toolUseId, taskId: 'b6jxtkjrw' }` ; tâche close par une notification
  `<status>stopped</status>` → absente ; résultat sans motif → `taskId: null`.
- t2 `decide` : fini + tâches ouvertes → `kept-orphan`, verrouillé ou non, propre, sale ou en
  avance ; `running` → `kept-running` ; verrouillé sans transcript propre → `kept-running`.

Cas **invalidés**, réécrits : b4 (lancement verrouillé avec tâche ouverte → `kept-orphan`) ; c15
(→ `kept-orphan`, ligne avec `tasks`, entrée gardée et verrouillée) ; c4 et toute assertion sur le
texte « aucune tâche d'arrière-plan ouverte » (→ nouveau texte) ; p1 (constante
`LIGNE_KEPT_RUNNING`). Tout test qui fige l'ensemble des clés d'une ligne ou la liste des issues
(`ISSUES`, l. 1032 ; `ANCRES_BLOQUANTES`) est nommé dans le rapport et adapté.

Cas qui **restent verts sans retouche**, constat au codage par `npx vitest run cloture-coherence`
avant toute autre retouche : c14 (agent en arrière-plan sans fin → `running`), c16 (sans transcript
propre → `kept-running`), c17, c18, c19 (verrou remis après échec d'un retrait **encore
enregistré**), b4b, g1…g14, p2. Un écart à cette liste se nomme dans le rapport.

Cas **neufs** :
- c20 lancement **non verrouillé**, tâche ouverte dans son transcript propre → `kept-orphan`,
  worktree intact (cas des 4 échecs du § Symptôme).
- c21 même agent, transcript propre complété d'une notification `stopped` → `removed`.
- c22 retrait à moitié simulé : `deps.run` enveloppe git ; sur `worktree remove`, joue le vrai
  `git worktree remove`, recrée le dossier vide, rend 255 « Permission denied » → `removed`,
  `branch: deleted`, `detail` « dossier résiduel retiré », dossier absent du disque.
- c23 même simulation, un fichier recréé → `error`, fichier intact, branche gardée.
- c24 même simulation, `deps.fs` dont la suppression du dossier vide lève `EBUSY` → `removed`,
  `detail` « dossier résiduel vide non supprimé ».
- c25 **depuis une session en worktree** (`--repo` = un worktree secondaire du dépôt) : lancement
  sans entrée git, dossier vide `<checkout principal>/.claude/worktrees/agent-c25` → `absent`,
  dossier retiré ; avec un fichier → `not-registered`, fichier intact. Garde le chemin dérivé du
  checkout principal, pas de la racine de session.
- c26 dossier résiduel portant une jonction (lien sous POSIX) `node_modules` vers un dossier plein :
  le lien est retiré, sa cible intacte, le dossier retiré.
- c27 verbe `tasks` : transcript propre avec une tâche ouverte → code 0, une ligne
  `{ agent, transcript, tasks: [{ taskId, toolUseId }] }` ; `--agent` absent → code 2 ; transcript
  propre absent → code 2.

Prose (`commands/cloture.md`) :
- p3 le tableau du Volet 1 porte une ligne `kept-orphan` ; la conduite nomme `TaskStop` et
  « rejouer » le volet 1 une fois ;
- p4 le `ToolSearch` unique contient `TaskStop` ;
- p5 § Archivage : `kept-orphan` est dans la liste bloquante.
Assertions par `corps()`, pas par une tranche `section()` (`__tests__/assertion-fenetre-coherence.test.js`).

Mutations-témoins, **rejouées** au codage : retirer la lecture du transcript propre pour les
lancements non verrouillés → c20 rougit ; reconstruire le chemin résiduel sous `repo` → c25 rougit.

## Vérification

Dans le worktree du ticket (`npm install` préalable — `CLAUDE.md` global, § Environnement de
test) :

```bash
npx vitest run __tests__/cloture-coherence.test.js
```

```bash
npm test
```

Constat réel, consigné dans le rapport, depuis une session de bureau :
1. lancer un agent témoin avec `isolation: "worktree"` qui laisse `sleep 600` en arrière-plan
   **avec son worktree en dossier courant**, puis rend son rapport ;
2. **témoin négatif** : `git -C <dépôt> worktree remove <son worktree>` → échoue (« Permission
   denied » sous Windows) ; le constater, sans autre geste ;
3. `node "$HOME/.claude/tools/cloture/cloture.mjs" agents --repo "$(git rev-parse --show-toplevel)"`
   → ligne `kept-orphan` avec l'id de la tâche ;
4. `TaskStop` sur cet id, puis rejouer le verbe → ligne `removed` ou `absent`, dossier parti.

Non vérifiable avant un vrai `/cloture` : que l'app accepte ensuite `archive_session` (refus du
2026-11-09). Le constat du 2026-11-09 (agent passé à « finished » après `TaskStop`) le rend
probable, pas certain.

## Challenge

2026-11-09, cas 2, deux challengers vierges (archi, sceptique). Numérotation unique, fusionnée.

1. **Mécanisme de mise à mort** (archi, sceptique) — la recherche par ligne de commande ratait la
   forme réelle de l'orpheline (`cd /d/… && timeout … npm test`, ou sans chemin), sur le
   transcript de CHARTE-14. **Révisée, tranchée par l'utilisateur** : arrêt par `TaskStop`
   (constaté le 2026-11-09), recherche par ligne de commande abandonnée, `reap`/`taskkill`
   retirés.
2. **Refus d'archivage par l'app** (sceptique) — la cause 3 était une hypothèse. **Révisée** :
   constat de l'agent passé à « finished » après `TaskStop` ; la Vérification garde la réserve.
   Préco non contestée.
3. **Tâches de la session elle-même** — hors périmètre, refus relayé. Préco non contestée.
4. **Dossier vide impossible à supprimer** (archi, sceptique) — sans issue écrite. **Révisée** :
   ne bloque pas, `detail` le nomme. Préco non contestée.
5. **Chemin résiduel sous `repo`** (archi, sceptique) — `repo` est la racine de session.
   **Révisée** : `mainCheckoutOf`, cas c25 depuis une session en worktree, mutation-témoin.
6. **Jonction dans le dossier résiduel** (sceptique). **Révisée** : `removeLink`, cas c26.
7. **`specs/skill-176.md` D3 contredit sans bandeau** (sceptique). **Révisée** : bandeau ajouté.
8. **Forme du bandeau de `skill-197`** (archi). **Révisée** : forme canonique du helper.
9. **Note « aucune tâche d'arrière-plan ouverte » devenue fausse** (archi, sceptique).
   **Révisée** : texte corrigé, assertions nommées.
10. **Collision c17…c19** (archi, sceptique). **Révisée** : neufs à partir de c20, constat cité.
11. **Liste « restent verts » incomplète** (archi, sceptique) — c4, c18, c19 non nommés.
    **Révisée** : liste étendue, écart à nommer dans le rapport.
12. **Tests dépendants de la table de processus** (archi, sceptique). **Sans objet** après 1 :
    plus aucun listage de process ; la convention `deps` factice est rappelée.
13. **Verbe : garde du worktree de session, normalisation, aiguillage avant le transcript,
    `git` tuable, pids recyclés, images** (archi, sceptique). **Sans objet** après 1 : le verbe
    `tasks` ne tue rien et a besoin du transcript.
14. **Vérification non rejouable, sans témoin négatif** (archi, sceptique). **Révisée** :
    étapes de création et témoin négatif.
15. **Méthode de constat du Symptôme non rejouable** (sceptique). **Révisée** : chemins complets,
    `grep` cité.
16. **`/worktree-clean` ne tue rien, report qui boucle** (sceptique). **Défendue** : le stock est
    fait de dossiers sans orpheline vivante (les sessions sont archivées) ; un cas tenu ressort
    « dossier résiduel vide non supprimé » sans bloquer.

## Escalades (D10)

### E1 (finding 1) — la forme réelle de l'orpheline, « moved to the background », n'est pas reconnue
→ Traitée par SKILL-232 (2026-11-15).

- **Finding 1** du registre de la gate (`deep`, 2026-11-09), type **E1**.
- **Ce que la gate a trouvé.** Une commande Bash lancée au premier plan et déplacée en
  arrière-plan par le harnais après 180 s n'a pas `run_in_background` dans son `tool_use`, et son
  résultat dit « Command was moved to the background (ID: <id>) after running for 180s ».
  `openBackgroundTasks` (`tools/cloture/cloture.mjs:271`, ne compte que `input.run_in_background
  === true`) ne la voit pas, et `BACKGROUND_TASK_ID_RE` (`:299`) ne lit que « Command running in
  background with ID: ». Rejoué par la gate sur les transcripts propres du § Symptôme :
  `openBackgroundTaskIds` rend `[]` pour les quatre ; les tâches restées ouvertes sont de cette
  forme dans trois d'entre eux — CHARTE-14 `bzljq7lbe`, NAV-45 `b4i128fmb`, ANALYTICS-12
  `brc0ch7kt`. La fermeture de cette forme se reconnaît déjà (notification `completed` portant le
  `<tool-use-id>` du `tool_use`, ex. `b1b8s7kx4` / `toolu_01RKN1nEFuXcKsNdC3aDcc3y` dans le
  transcript de CHARTE-14) : seul le lancement manque. Conséquence : `kept-orphan` ne sort pas sur
  les cas que le ticket doit corriger ; le retrait échoue à moitié, sort `removed` non bloquant, et
  l'app refuse `archive_session` comme le 2026-11-09.
- **Pourquoi l'implémenteur ne pouvait pas le corriger.** Le § Portée 1 fixe que
  `openBackgroundTaskIds` rend les tâches que `openBackgroundTasks` rend ouvertes, que celle-ci
  « reste inchangée », et que l'id se lit par le seul motif « Command running in background with
  ID ». Reconnaître la seconde forme exige de modifier `openBackgroundTasks` ou de rendre plus que
  son ensemble : les deux contredisent la Portée.
- **Issues possibles, non tranchées.** (a) Amender la Portée 1 : une seconde forme de lancement
  (résultat « moved to the background (ID: <id>) », sans `run_in_background`) et un second motif
  d'id, appliqués à `openBackgroundTasks` (bandeau sur D2 de SKILL-197), le fait cité au § Cause
  racine, un cas t1 sur cette forme. (b) Le même amendement, borné à `openBackgroundTaskIds`, en
  laissant `openBackgroundTasks` à sa définition. À trancher aussi : le Hors-scope de SKILL-197
  comptait sur l'`error` d'un retrait raté comme filet pour ces process ; SKILL-229 fait de ce
  retrait à moitié un `removed` qui ne bloque pas — ce filet disparaît justement pour cette forme.
- **Diagnostic de méthode : 3** — énumérer les régimes du mécanisme touché. Les formes de
  lancement d'une tâche d'arrière-plan n'ont pas été énumérées ; une seule a été constatée.
- **Arbitrage (utilisateur, 2026-11-15) : (a).** Les deux formes de lancement sont reconnues dans
  `openBackgroundTasks` elle-même, avec un second motif d'id — une seule définition de « tâche
  ouverte » pour `kept-running`, `kept-orphan` et le verbe `tasks`. Le filet perdu du retrait à
  moitié n'a plus d'objet : la forme détectée sort `kept-orphan` avant tout retrait. Travail porté
  par le ticket traitant SKILL-232.

### E1 (finding 3) — une tâche `Agent` d'arrière-plan d'un sous-agent bloque l'archivage sans fin
→ Traitée par SKILL-232 (2026-11-15).

- **Finding 3** du registre de la gate (`deep`, 2026-11-09), type **E1**.
- **Ce que la gate a trouvé.** `openBackgroundTasks` compte ouverte toute tâche `Agent` lancée en
  arrière-plan par un sous-agent, et aucune notification ne la ferme dans un transcript de
  sous-agent (SKILL-217 a retiré la fermeture par hand-back). Son résultat (« Async agent launched
  successfully… agentId: … ») ne porte pas le motif d'id : la ligne sort `kept-orphan` avec
  `tasks: []`, rien n'est arrêtable, la seconde passe ressort à l'identique, et le § Archivage
  bloque. Forme réelle : `C:/Users/gibou/.claude/projects/C--Users-gibou-backlog-cli--claude-worktrees-effort-nomenclature-compat-8d5fbb/5a04a7fb-5cd3-47c3-bd61-606008d4d7c2/subagents/agent-ab9b5e60a803bf450.jsonl`
  — `openBackgroundTaskIds` y rend `[{"toolUseId":"toolu_01JDT7MnSV9otwgk1SbaNUdk","taskId":null}]`,
  `grep -c a120fbb381491ef35` vaut 1. Avant SKILL-229, ce cas ne touchait que les lancements
  verrouillés ; la Portée 2 l'étend à tout lancement. La correction du finding 2 (`f330470`,
  `kept-orphan` aussi hors entrée git) l'étend encore aux lancements désenregistrés.
- **Pourquoi l'implémenteur ne pouvait pas le corriger.** La Portée 2 prescrit de lire le
  transcript propre pour tout lancement et de sortir `kept-orphan` aussi pour une tâche à l'id
  illisible ; le finding conteste ce choix, pas sa mise en œuvre.
- **Issues possibles, non tranchées.** (a) Exclure les tâches `Agent` du calcul de `kept-orphan`.
  (b) Lire `agentId: <id>` comme id de tâche — un agent enfant déjà fini ne s'arrête pas, la ligne
  bloquerait encore. (c) Un `kept-orphan` sans aucun id lisible ne bloque pas l'archivage.
- **Diagnostic de méthode : 3** — énumérer les régimes du mécanisme touché. Le régime « tâche
  `Agent` sans notification de fin », déjà décrit par SKILL-217, n'a pas été confronté à
  l'extension de la Portée 2.
- **Arbitrage (utilisateur, 2026-11-15) : (c).** Une orpheline sans id lisible ne bloque pas
  l'archivage ; `detail` la nomme. Le filet reste en aval : si un agent enfant travaille encore,
  l'app refuse `archive_session` (« live work ») et `/cloture` relaie ce refus. Travail porté par
  le ticket traitant SKILL-232.
