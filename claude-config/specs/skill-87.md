---
id: SKILL-87
title: Horodater les instantanés de télémétrie pour couper implémentation / revue sur la frontière du lancement
type: ticket
status: shipped
priority: should
kind: feature
blockedBy: SKILL-78
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-08-28
---

# SKILL-87

## Problème

`SKILL-78` mesure le **total** des sous-agents (`query_source: subagent`), `cacheRead`
compris. Il ne sait pas le découper : `agent.name` vaut `custom` pour tout agent défini par
l'utilisateur, inconditionnellement sur les métriques — implémenteur et relecteurs tombent
dans le même seau (`specs/skill-78.md` § Escalades, E1 finding 3).

Conséquence : l'arbitrage **3 relecteurs contre 2** reste hors d'atteinte, alors que c'est
lui que tout le dossier vise. Il demande de comparer le coût de la **revue** à celui de
l'**implémentation** ; on n'a que leur somme.

Ce ticket est l'issue 1 des quatre posées par cette escalade — retenue parce qu'elle
n'utilise pas `agent.name` du tout.

## Décision

### D1 — La frontière existe déjà : `tokensAtSpawn`

Chaque fiche de cycle porte `tokensAtSpawn` (`scope: "session-to-spawn"`, SKILL-63) : les
compteurs de la session **à l'instant du lancement de l'implémenteur**. Cet instant est la
coupe. Avant = implémentation, après = gate de revue.

Il ne manque donc **qu'une chose** : que le puits de télémétrie sache dire *quand*.

### D2 — Le collecteur passe d'un total à une **série**

`~/sdd-metrics/telemetry/<session>.json` porte aujourd'hui un cumul par série. Il portera en
plus, par série, les incréments **horodatés** tels que reçus (la temporalité `delta` les
donne déjà séparés — c'est ce que `SKILL-78` somme). Le total reste écrit et reste la
lecture par défaut : ce ticket **ajoute** une dimension, il n'en retire aucune.

⛔ **Compatibilité ascendante requise.** Les instantanés déjà écrits par `SKILL-78` n'ont
pas de série. Le lecteur doit les rendre exactement comme aujourd'hui — jamais une série
vide, qui se lirait « zéro incrément » au lieu de « format antérieur ».

### D3 — Le lecteur prend une borne, et rend `null` s'il ne peut pas couper

`read.mjs` accepte un instant de coupe et rend `{ before, after }` en plus du total.

L'invariant du dossier s'applique sans exception : une coupe **impossible** (instantané sans
série, borne hors de la fenêtre captée, session non captée) rend `null` **+ motif**, jamais
`0` et jamais un `before` égal au total. ⛔ Un zéro inventé ici reproduirait, dans le
troisième instrument d'affilée, le défaut que `SKILL-69` a corrigé.

### D4 — Ce que la coupe attribue, dit explicitement

⚠️ **La passe de correction de l'implémenteur tombe du côté « revue ».** La reprise avec les
findings (Étape 6.5 de `/sdd-run-ticket`) a lieu **après** les relecteurs, donc après la
borne. C'est une **décision d'attribution**, pas un effet de bord :

> le coût de la gate de revue inclut ce qu'elle fait refaire.

Elle se défend — cette passe n'existerait pas sans la gate — mais elle doit être **écrite
dans la sortie du lecteur**, pas déduite. La sortie nomme donc ce que chaque côté contient.

### D5 — Aucun raccordement à la fiche de cycle

⛔ Comme `SKILL-78` D7 : `write.mjs` n'est pas touché, `SCHEMA_VERSION` reste `4`, les quatre
`subagentCache…Tokens` restent `null`. Remplir un champ de la fiche impose `schema: 5`, donc
un ticket d'acceptation côté `personal-hub` **d'abord** — ce n'est pas ce ticket-ci.

La jointure se fait **à la main**, en ligne de commande : `tokensAtSpawn` d'un côté, la borne
passée au lecteur de l'autre. C'est suffisant pour trancher l'arbitrage, qui est une
décision ponctuelle, pas un tableau de bord.

## Portée

- `tools/sdd-telemetry/collector.mjs` — la série horodatée dans l'instantané (D2).
- `tools/sdd-telemetry/read.mjs` — la borne de coupe, `{ before, after }`, les `null` à
  motif et le libellé de D4.
- `__tests__/sdd-telemetry-coherence.test.js` + `__tests__/fixtures/sdd-telemetry/` — les cas
  ci-dessous. ⚠️ La garde « aucun octet NUL » balaie déjà les fixtures par `readdirSync` :
  une fixture ajoutée y entre seule, il n'y a rien à y déclarer.

⛔ Rien d'autre. En particulier : pas `tools/review-log/write.mjs` (D5), pas
`commands/sdd-run-ticket.md`, pas `settings.json` (gitignoré et dé-suivi — le bloc `env` de
`SKILL-78` ne change pas).

## Hors-scope

- **Séparer les relecteurs entre eux.** La coupe donne deux phases, pas trois tirages. Elle
  suffit au 3-vs-2 ; distinguer relecteur A de relecteur B demanderait une autre clé
  (issue 2 de l'escalade), écartée pour son coût.
- **Raccorder à la fiche de cycle** (D5), et **corriger l'affichage de `/sdd`**.
- **Purger ou faire tourner le puits.** La série grossit les fichiers ; à 10 s d'intervalle
  d'export c'est de l'ordre de 360 points/heure/session. Si ça devient un problème, c'est un
  ticket, pas une improvisation ici.

## Tests

Sur fixtures synthétiques. Chaque assertion porte en commentaire la mutation qui doit la
faire rougir.

- **La série somme au total** : `Σ incréments === total`, sur toute fixture. ⚠️ Mutation :
  écrire l'incrément à la place du cumul.
- **Coupe nominale** : bornes avant / après un instant donné ; `before + after === total`.
- **Bornes dégénérées** : coupe avant le premier point → `before` **mesuré à 0**, `after` =
  total ; coupe après le dernier → l'inverse. ⚠️ Ces deux-là sont des `0` **légitimes** — la
  mutation à faire rougir est de les rendre `null`.
- **Coupe impossible** → `null` **+ motif**, jamais `0`, jamais `before === total` :
  instantané sans série (format `SKILL-78`), session non captée, borne illisible. Motifs
  **distincts** entre eux (même exigence que D5 de `SKILL-78`).
- **Rétrocompatibilité** : un instantané au format `SKILL-78` se lit **exactement** comme
  aujourd'hui sur le total. ⚠️ Mutation : rendre une série vide.
- **Le libellé de D4** est présent dans la sortie et nomme ce que contient `after`.
  ⚠️ Mutation : le retirer — une attribution tacite est ce que ce ticket refuse.

## Vérification

1. `npm install` puis `npm test` dans le worktree (worktrees hors arborescence,
   `node_modules/` gitignoré : préalable explicite).
2. Suite complète verte.
3. **Sur une vraie session** — suppose le bloc `env` de `SKILL-78` en place : lancer un
   cycle `deep`, relever `tokensAtSpawn` dans sa fiche, passer cet instant au lecteur, et
   constater que `before` et `after` sont **tous deux non nuls** et somment au total.
   ⚠️ Si le bloc `env` n'est pas posé, ce point n'est **pas** exécutable : le dire, ne pas
   l'arrondir (c'est ce qui est arrivé à `SKILL-78`, § Vérification).
4. La fiche de cycle de ce cycle-ci porte toujours `schema: 4` — **D5 tenu**.
