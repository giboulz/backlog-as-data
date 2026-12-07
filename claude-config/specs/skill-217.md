---
id: SKILL-217
title: cloture.mjs : retirer la fermeture par hand-back des tâches Agent (code mort, écho absent des transcripts de sous-agents)
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-11-01
---

# SKILL-217

## Problème

Ticket traitant de l'escalade E1 (finding 1) de [SKILL-197](skill-197.md),
§ Escalades (D10). D2 de SKILL-197 ferme une tâche `Agent` lancée en
arrière-plan par « son hand-back : `isHandbackOf` avec l'`agentId` que rend
l'écho du lancement ». `tools/cloture/cloture.mjs` (`openBackgroundTasks`,
table `agentIdOf`) lit cet `agentId` dans `rec.toolUseResult.agentId`, qu'aucun
`tool_result` d'`Agent` ne porte dans un transcript de sous-agent (0 sur 23,
mesure du relecteur). Mesure du correcteur sur les 4 712 transcripts de
sous-agents : 0 `attachment` avec `origin.handback === true`, 1 seul `Agent`
en `run_in_background`. La branche est du code mort ; g13 n'est vert que parce
que son helper `bgTask` fabrique l'écho.

## Décision

Arbitrage du 2026-11-01 (utilisateur, option (a) de l'escalade) : retirer la
fermeture par hand-back — la table `agentIdOf` et la branche `isHandbackOf`
d'`openBackgroundTasks` —, retirer la moitié hand-back de g13, et poser un
bandeau de supersession sur D2 de SKILL-197 (spec livrée). Une tâche `Agent`
ne se ferme plus que par sa notification ; sans notification, elle reste
`kept-running` (coût déjà assumé, § Challenge item 9 de SKILL-197).

**Mesure rejouée à la maturation (2026-11-01).** Sur les 5 525 transcripts de
sous-agents (`~/.claude/projects/*/*/subagents/*.jsonl`) : 1 seul `tool_use`
`Agent` avec `run_in_background: true`, 23 `tool_result` d'`Agent`, **0** avec
`toolUseResult`, **0** `attachment` avec `origin.handback === true`. Moyen : un
script Node qui parcourt ces fichiers ligne par ligne et compte ces quatre
formes (`JSON.parse` de chaque ligne, `rec.type`, `rec.message.content`,
`rec.toolUseResult`, `rec.attachment.origin.handback`). Le dénominateur bouge
à chaque session : c'est la forme (0 écho, 0 hand-back) qui fonde la décision,
pas le compte.

**`isHandbackOf` reste.** Elle a un second appelant, `endedAfter`
(`tools/cloture/cloture.mjs`), qui juge un agent `running` dans le transcript
**principal** (SKILL-176) — là où les hand-backs existent réellement (constat
écrit au commentaire de `isHandbackOf`). Constat :
`grep -n "isHandbackOf" tools/cloture/cloture.mjs` rend sa définition, l'appel
de `endedAfter` et celui d'`openBackgroundTasks`. Seul ce dernier part.

## Portée

Fichiers touchés : `tools/cloture/cloture.mjs`,
`__tests__/cloture-coherence.test.js`, `specs/skill-197.md` (deux bandeaux).
Rien d'autre.

1. **`openBackgroundTasks`** (`tools/cloture/cloture.mjs`) : retirer la table
   `agentIdOf`, le bloc qui la remplit depuis l'écho (`const echo = …` et son
   `if`, avec le commentaire « L'écho du harnais n'est attribuable… »), et la
   branche `name === AGENT_TOOL && agentIdOf.has(id)` d'`isOpen`. Une tâche
   `Agent` en arrière-plan suit alors exactement la règle des autres outils :
   fermée par une notification terminale de son `<tool-use-id>`, ou absente
   parce que son `tool_result` porte `is_error: true` ; sinon ouverte.
   Le calcul de `failed` (les `tool_result` de l'enregistrement `user`) reste.
2. **Le docblock d'`openBackgroundTasks`** : retirer la proposition « pour une
   tâche `Agent`, aussi son hand-back (`isHandbackOf`, avec l'`agentId` de
   l'écho du lancement) ». La phrase « quel que soit l'outil (`Agent`
   compris) » reste vraie.
3. **Restent tels quels** (contrôle 2, ce qui référence les noms touchés) :
   `isHandbackOf` et son commentaire, `endedAfter` (appelant restant) ;
   `AGENT_TOOL` et `AGENT_ID_RE`, encore lus par la reconnaissance des
   lancements `isolation: 'worktree'` (constat :
   `grep -n "AGENT_TOOL\|AGENT_ID_RE" tools/cloture/cloture.mjs` rend aussi
   leurs usages hors d'`openBackgroundTasks`). Si, une fois le geste fait, l'un
   de ces noms n'a plus de lecteur, il part aussi — l'implémenteur le constate
   par le même grep, il ne le présume pas.
4. **Tests** : le cas g13 de `__tests__/cloture-coherence.test.js` est réécrit
   (§ Tests). Le helper `bgTask` garde son option `agentId` : elle produit la
   forme d'écho que g13 réécrit utilise pour prouver qu'un écho, même présent,
   ne ferme rien.
5. **Bandeaux de supersession** dans [SKILL-197](skill-197.md), spec livrée
   (convention de `commands/mature.md`, § Étape 5) — une ligne chacun, en tête
   de section, sans réécrire la section :
   - en tête de `## Décision` : la puce hand-back de D2 est supersédée par
     SKILL-217 ;
   - en tête de `## Tests` : la moitié « fermée par son hand-back » de g13 est
     supersédée par SKILL-217.

## Hors-scope

- **Lire l'`agentId` dans le texte du `tool_result`** (option (b) de
  l'escalade) : écartée à l'arbitrage, et sans objet tant que 0 hand-back
  existe dans un transcript de sous-agent.
- **Une tâche `Agent` sans notification** reste `kept-running` (D1 de
  SKILL-197, « dans le doute »), comme avant : ce ticket ne change pas ce cas,
  la branche retirée ne s'y déclenchait jamais.
- **`endedAfter`** et le jugement `running` des agents du transcript principal
  (SKILL-176) : inchangés.

## Tests

Dans `__tests__/cloture-coherence.test.js`, describe de SKILL-197 existant.

- **g13 réécrit** — titre : « tâche `Agent` en arrière-plan : seule sa
  notification la ferme, un hand-back ne la ferme pas ». Avec
  `bgTask({ name: 'Agent', agentId: 'sub13' })` :
  - suivie d'un `handback('sub13')` → `[t.id]` (ouverte) ;
  - suivie d'une notification terminale de son `id` (`bgEndUser(t.id)`) → `[]` ;
  - sans rien → `[t.id]`.
  ⚠️ Mutation : remettre la branche `agentIdOf`/`isHandbackOf` d'`isOpen` (et
  le remplissage de la table) → rouge par la première assertion seule.
- **Non-régression, verts sans retouche** : g1 à g12, g14 et la suite de
  `openBackgroundTasks` ; a7 et a7c (`endedAfter` via `agentsFromTranscript`,
  qui appellent encore `isHandbackOf`) ; tous les autres cas de
  `cloture-coherence.test.js`. Aucun cas existant autre que g13 n'utilise
  `bgTask({ agentId })` — constat, le 2026-11-01 :
  `grep -n "bgTask({[^)]*agentId" __tests__/cloture-coherence.test.js` ne rend
  que la ligne de g13 ; l'implémenteur le rejoue avant d'écrire, et nomme tout
  autre cas trouvé au lieu de le laisser rougir.

Test rouge avant implémentation : la première assertion du nouveau g13
(hand-back → ouverte) rougit sur le code actuel.

## Vérification

1. Dans le worktree de `claude-config` : `npm install` (préalable,
   `CLAUDE.md` global), puis `npm test` — suite complète verte.
2. `npx vitest run __tests__/cloture-coherence.test.js -t "g13"` vert ;
   rejouer la mutation-témoin de g13 (remettre la branche) et constater le
   rouge, puis restaurer par `Edit`, jamais par `git checkout`.
3. `grep -n "agentIdOf" tools/cloture/cloture.mjs` ne rend rien.
