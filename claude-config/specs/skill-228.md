---
id: SKILL-228
title: sdd-run-ticket : tuer les process orphelins du worktree d'agent dès son rapport rendu
type: ticket
status: todo
priority: should
kind: bug
blockedBy: SKILL-229, SKILL-232
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-11-09
---

# SKILL-228

## Symptôme

Pendant un `/sdd-run-lot`, un implémenteur ou un correcteur rend son rapport en laissant une
tâche d'arrière-plan vivante (forme réelle : `cd /d/<worktree> && timeout 580 npm test …`). Le
harnais le notifie « waiting on its own background work ». La tâche tourne ensuite pendant tout le
reste du lot. Au `/cloture`, elle tient le worktree de l'agent (« Permission denied » au retrait)
et fait refuser l'archivage par l'app (« still has live work … a background task »).

Constat détaillé, transcripts et chiffres : [SKILL-229](skill-229.md) § Symptôme et § Cause
racine. Candidats sources : `memory/candidates/candidate-impl-processus-orphelin-bloque-cloture.md`,
`memory/candidates/candidate_cloture_worktree_permission_denied.md`.

## Cause racine

Rien dans `/sdd-run-ticket` n'arrête les tâches d'un agent après son rapport. L'agent ne peut pas
toujours le faire lui-même (un `Stop-Process` a été refusé par le classifieur, 2026-10-25).
`/cloture` est le seul point où le sujet est traité, trop tard, et **jamais en cross-repo** : là,
l'implémenteur, le correcteur et les relecteurs sont lancés **sans** `isolation` dans le worktree
monté à l'Étape 5.7, et `/cloture` ne traite que les agents `isolation: "worktree"`.

## Correction attendue

Arbitrages pris avec l'utilisateur le 2026-11-09 : ticket séparé de SKILL-229 ; même mécanisme,
l'arrêt **par le harnais** (`TaskStop`), constaté le 2026-11-09 (SKILL-229 § Cause racine).

- Après le retour de **chaque** agent que `/sdd-run-ticket` lance — implémenteur (Étape 6),
  relecteurs (Étape 6.3), correcteur (Étape 6.5), écrivain d'escalade (Étape 6.6.5) — et avant
  l'étape suivante, **y compris** quand cette étape est un arrêt (les voies d'arrêt de 6.1),
  l'orchestrateur lit les tâches encore ouvertes de l'agent par le verbe `tasks` de SKILL-229, et
  appelle `TaskStop` sur chaque id.
- Les tâches arrêtées se citent au récap de l'Étape 7. Un échec — verbe en code non nul,
  `TaskStop` en échec ou refusé par le classifieur — se cite aussi et **n'arrête pas** le cycle ;
  il n'est ni contourné ni reformulé.
- Jamais avant le retour de l'agent ; jamais les tâches de la session elle-même.

## Portée

Prérequis : le verbe `tasks` de `tools/cloture/cloture.mjs`, livré par SKILL-229 —
`node cloture.mjs tasks --agent <agent-id>`, une ligne JSON
`{ agent, transcript, tasks: [{ taskId, toolUseId }] }`, code 2 si le transcript propre est
introuvable.

1. **`commands/sdd-run-ticket.md`, une section neuve** `## Tâches d'arrière-plan des agents`,
   placée avant `## Règles strictes` — un seul domicile pour la conduite, plutôt que quatre copies.
   Elle porte :
   - le déclencheur : le retour de chaque agent lancé par le skill (implémenteur, relecteurs,
     correcteur, écrivain d'escalade), avant l'étape suivante, voies d'arrêt comprises ;
   - le bloc, résolveur et commande **dans le même bloc** (un appel Bash repart d'un shell neuf) :

     ```bash
     CLOTURE="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','cloture','cloture.mjs'))")"
     node "$CLOTURE" tasks --agent "agent-<AGENT_ID>"
     ```

     avec sa liste **fermée** de substitutions : `<AGENT_ID>`, l'`agentId` rendu par l'outil
     `Agent` au lancement de cet agent ;
   - `TaskStop` sur chaque `taskId` non nul (outil différé : `ToolSearch "select:TaskStop"`, une
     fois par cycle) ;
   - la règle d'échec de la § Correction attendue (cité, n'arrête pas, jamais contourné).
2. **Renvois d'une ligne** vers cette section, aux quatre points d'attente : Étape 6 (après
   « attends sa notification de fin »), Étape 6.3, Étape 6.5, Étape 6.6.5.
3. **Étape 7** : le gabarit du récap gagne une ligne `Tâches arrêtées : <taskId>… | aucune |
   échec : <motif>`.
4. **`__tests__/skill-size-ceiling-coherence.test.js`** : `PLAFOND_SKILL` relevé du coût de ces
   ajouts. Constat 2026-11-09 : 11 octets de marge (`PLAFOND_SKILL` ligne 801 contre
   `commands/sdd-run-ticket.md`). Le chiffre se mesure par `npx vitest run skill-size-ceiling`
   **après** rédaction définitive, jamais estimé ; le commentaire de la constante nomme
   SKILL-228, sur le modèle des entrées voisines.
5. **Test** : `__tests__/sdd-run-ticket-taches-coherence.test.js` (§ Tests).

## Tests

`__tests__/sdd-run-ticket-taches-coherence.test.js` (neuf, nommé d'après son sujet). Assertions
par `corps()`, jamais par une tranche `section()` (`__tests__/assertion-fenetre-coherence.test.js`) :

- t1 la section `## Tâches d'arrière-plan des agents` existe et son bloc contient **à la fois** la
  définition `CLOTURE=` par `homedir()` et `tasks --agent "agent-<AGENT_ID>"` ;
- t2 elle nomme `TaskStop` et la règle « n'arrête pas le cycle » ;
- t3 chacune des Étapes 6, 6.3, 6.5 et 6.6.5 renvoie à cette section ;
- t4 le gabarit de l'Étape 7 porte la ligne `Tâches arrêtées :` ;
- t5 le verbe existe : `main(['tasks'])` de `tools/cloture/cloture.mjs` sort en code 2 et sa sortie
  nomme `--agent` (le contrat du verbe lui-même est gardé par c27 de SKILL-229 ; t5 garde
  seulement que le skill ne cite pas un verbe absent).

Mutations-témoins, rejouées au codage : retirer le renvoi de l'Étape 6.5 → t3 rougit ; retirer la
ligne `CLOTURE=` du bloc → t1 rougit.

`__tests__/skill-size-ceiling-coherence.test.js` reste vert avec le plafond relevé.

## Vérification

Dans le worktree du ticket (`npm install` préalable) :

```bash
npx vitest run __tests__/sdd-run-ticket-taches-coherence.test.js __tests__/skill-size-ceiling-coherence.test.js
```

```bash
npm test
```

À constater au premier `/sdd-run-lot` réel après livraison, dans l'un et l'autre mode
(`same-repo`, `cross-repo`) : la ligne `Tâches arrêtées :` apparaît au récap de chaque cycle.

## Challenge

2026-11-09, cas 2, deux challengers vierges (archi, sceptique). Numérotation commune au lot
(SKILL-229 § Challenge porte 1 à 16).

17. **Mécanisme** — suit l'arbitrage 1 de SKILL-229 : `TaskStop` via le verbe `tasks`, plus de
    `reap`. Tranchée par l'utilisateur.
18. **« `/cloture` reste leur filet » faux en cross-repo** (archi, sceptique). **Révisée** : la
    cause racine le dit, et le ticket couvre tous les agents du cycle. Préco non contestée.
19. **Relecteurs et écrivain d'escalade hors périmètre à tort** (sceptique) — ils travaillent dans
    `<WORKTREE_IMPL>` avec Bash. **Révisée** : couverts. Préco non contestée.
20. **Voies d'arrêt de 6.1 non nettoyées** (archi, sceptique). **Révisée** : le déclencheur couvre
    les arrêts.
21. **Récap de l'Étape 7 sans emplacement** (archi, sceptique). **Révisée** : ligne
    `Tâches arrêtées :`, test t4.
22. **Listes de substitutions des blocs** (archi). **Révisée** : un bloc unique, liste fermée.
23. **Refus du classifieur non prévu** (sceptique). **Révisée** : cité, n'arrête pas, jamais
    contourné.
24. **Assertions en `section()`** (archi). **Révisée** : `corps()`.
25. **t2 sans la définition `CLOTURE=`** (sceptique). **Révisée** : t1 exige les deux lignes dans
    le même bloc, mutation-témoin.
26. **t4 doublon de c21, dépendant d'un message non fixé** (archi, sceptique). **Révisée** : t5
    ne garde que l'existence du verbe ; le contrat reste à c27 de SKILL-229.
27. **Clause « n'arrête pas le cycle » non gardée** (archi). **Révisée** : t2.
