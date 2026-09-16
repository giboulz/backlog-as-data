---
id: SKILL-63
title: tokensAtSpawn : les compteurs a l instant du lancement, pour separer maturation et conduite
type: ticket
status: shipped
priority: must
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-24
---

# SKILL-63

## Problème

Un enregistrement de cycle porte les compteurs `session-to-date` **à l'instant de
l'écriture**, et rien d'autre. Le consommateur (`personal-hub`, page `/sdd`) en dérive le
coût d'un cycle par différence entre deux enregistrements consécutifs. Ce delta couvre
l'intervalle `[écriture(n−1) → écriture(n)]`, qui mélange **trois choses de nature
différente** :

```
écriture(n−1) ─── maturation du ticket n ─── LANCEMENT ─── gate de revue + /send ─── écriture(n)
                  (+ queue de conduite de n−1)              (3 allers-retours)
```

Personne ne peut aujourd'hui les séparer, et deux décisions concrètes butent dessus :

1. **Ce que coûte la gate de revue est inconnu.** `/sdd-run-ticket` facture explicitement
   **trois allers-retours** par ticket (implémenteur → relecteurs → reprise) et dit
   « assume ce coût ou baisse le dosage ». On mesure aujourd'hui les tokens du
   *relecteur* (~3 % du corpus) — jamais ce que la gate coûte à l'**orchestrateur**
   (registre, contrôles d'intégrité, reprise, vérification des SHA), qui est là où l'argent
   se trouve. **L'arbitrage `deep` / `light` / `none` se fait donc à l'aveugle.**
2. **Le coût par ticket n'est pas attribuable.** Mesuré le 2026-08-24 sur les 46
   enregistrements de `~/sdd-metrics` : l'orchestrateur pèse **95 %** de la consommation
   (et 92,5 % du corpus total est du `cacheRead` d'orchestrateur). Tant qu'on ne sait pas
   couper ces 95 %, la ventilation « maturation / développement / revue » que la page
   `/sdd` doit rendre (`SDD-07` de `personal-hub`) reste un seul bloc opaque, et elle le
   dit à l'écran faute de mieux.

### Ce qui manque tient en une position dans le transcript

`SKILL-61` a déjà posé tout l'outillage : `localSpawnPositions(messages)` relève la
**position** de chaque lancement d'implémenteur, et l'invariant « autant de positions que
d'entrées rendues par `extractSpawns` » est déjà épinglé par un test. Les compteurs, eux,
sont des fonctions **pures de la liste de messages** — `summarize()` (de `baseline.mjs`)
et `subagentTokensByRole()`. Les évaluer sur le préfixe qui s'arrête au lancement ne
demande **aucune nouvelle lecture, aucun nouveau critère, aucun nouvel argument**.

### Ce que ça débloque, et qui est plus fort qu'un simple découpage

La quantité vraiment précieuse n'est pas la maturation : c'est **l'après-lancement**.

| Quantité | Calcul | Dépend du cycle précédent ? |
|---|---|---|
| conduite du cycle (gate + `/send`) | `tokens − tokensAtSpawn` | **NON** — les deux valeurs sont dans le **même** enregistrement |
| coût propre des sous-agents de ce cycle | idem sur `subagentTokensByRole` | **NON** |
| maturation + queue de n−1 | `tokensAtSpawn(n) − tokens(n−1)` | oui — reste un delta, donc reste contaminable |

Les deux premières lignes sont **auto-portées par un seul enregistrement**. Elles
échappent donc entièrement au problème de concurrence que `SKILL-61` a rendu visible : un
cycle chevauché par un voisin garde une mesure **exacte** de sa propre gate et de ses
propres sous-agents. C'est la première quantité de tout ce dispositif qui ne se calcule
pas par différence entre deux enregistrements.

## Décision

Un champ `tokensAtSpawn` sur l'enregistrement, **compté dans le transcript** par
l'écrivain, et un incrément de `schema` à **3**.

### D1 — Même forme que `tokens`, à un autre instant

```json
"tokensAtSpawn": {
  "scope": "session-to-spawn",
  "input": 12, "output": 21430, "cacheRead": 3210987, "cacheCreate": 88214,
  "subagentTokens": 412000,
  "subagentTokensByRole": { "sdd-impl-medium": 412000 }
}
```

Même forme exactement, pour que la soustraction champ à champ soit évidente et qu'aucun
consommateur n'ait à connaître deux structures. **Un seul écart, délibéré** : `scope` vaut
`"session-to-spawn"` et non `"session-to-date"` — deux instants différents doivent porter
deux étiquettes différentes, faute de quoi un consommateur qui lit le mauvais bloc n'a
aucun moyen de s'en apercevoir.

⛔ **Ne pas réduire le champ aux quatre compteurs d'orchestrateur.** La ventilation par
rôle à l'instant du lancement est ce qui rend le coût des sous-agents **de ce cycle**
exactement attribuable (table ci-dessus, ligne 2) — c'est la moitié de la valeur du
ticket.

### D2 — La borne : le lancement est **inclus**

Les compteurs sont évalués sur `messages.slice(0, position + 1)` — **le message qui porte
le `tool_use` du lancement est compris**.

Motif : ce message est la réponse dans laquelle l'orchestrateur a *décidé et émis* le
lancement. Son coût appartient à la préparation, pas à la conduite. Et la borne inclusive
donne la propriété qu'on veut : `tokens − tokensAtSpawn` est **strictement ce qui s'est
passé après que le lancement a été émis**.

⚠️ L'alternative (`slice(0, position)`, exclusive) verserait le tour de lancement dans la
gate. L'écart est petit mais **systématique**, dans le sens qui gonfle la quantité qu'on
cherche justement à mesurer. Un test épingle la borne, sinon le choix se perd.

### D3 — Compté, jamais déclaré

Même tranchage que `spawnIndex` (C4) et `concurrentCycles` (SKILL-61 D2), et pour la même
raison : un orchestrateur qui déclarerait lui-même le coût de sa propre gate serait
exactement l'attestation que ce dispositif évite.

**Aucun nouvel argument de ligne de commande**, donc **aucune modification de
`commands/sdd-run-ticket.md`** ni de la liste fermée de substitutions de son Étape 6.8.
`parseArgs` continue de refuser tout flag inconnu, et un test le pose.

### D4 — Le lancement retenu, et le `null`

> ⚠️ **Supersédé par SKILL-112** : le lancement retenu est le dernier lancement
> d'**implémentation** du ticket (le correcteur de l'Étape 6.5, marqué depuis
> SKILL-111, est retiré de la population avant le choix), et un **quatrième** cas
> rend `null` — le régime orphelin, où le ticket n'a que des lancements de
> correction, avec son motif propre.

Le lancement est **le dernier** dont le ticket correspond — même règle que `spawnIndex`,
dont ce champ est le compagnon exact. Il n'y a donc **aucune sélection nouvelle** :
`collectTranscriptMetrics` a déjà résolu ce `spawn` ; il ne manque que sa position.

Trois cas rendent `null`, chacun avec son entrée dans `unmeasured` :

| Cas | Motif |
|---|---|
| aucun lancement pour ce ticket (déjà détecté — `spawnIndex` est `null` aussi) | `aucun lancement d'implémenteur pour <TICKET> dans le transcript` |
| divergence `localSpawnPositions` / `extractSpawns` (garde-fou déjà en place) | recopier le motif existant, ne pas en inventer un troisième |
| aucun bloc `usage` dans le préfixe (`summarize().noUsage` sur la tranche) | `aucun bloc usage avant le lancement` |

⛔ **Jamais un bloc de zéros quand la mesure échoue** : ce serait le « compteur absent lu
comme compteur nul » que `SKILL-29` interdit. Un `null` sans entrée dans `unmeasured` est
un bug.

⚠️ Un `tokens` mesuré et un `tokensAtSpawn` à `null` est un état **normal**, pas une
incohérence : le second exige un lancement, le premier non. Ne pas coupler leurs échecs.

### D5 — `schema: 3`

Ajouter un champ change le format : c'est l'incrément que prescrit `specs/skill-55.md`
§ Évolution. Conséquence assumée, visible et bornée, **exactement celle de SKILL-61** :
`sdd-push` groupe par version et `personal-hub` refusera le lot `schema: 3` (une ligne sur
stderr, jamais bloquante) tant qu'un ticket `SDD-NN` ne l'accepte pas. Rien n'est perdu —
l'outil ré-émet tout le corpus à chaque déclenchement.

⚠️ **Le consommateur vient d'apprendre `schema: 2` (`SDD-06`, livré le 2026-08-24) après
plusieurs jours de refus.** Ouvrir le ticket d'acceptation de `schema: 3` **en même temps**
que celui-ci, pour que la fenêtre de refus soit courte et voulue plutôt que subie.

### D6 — Les enregistrements déjà écrits : rien

Ils restent en `schema: 1` ou `2`, sans le champ, et **ne sont pas réécrits** (⛔
`writeRecord`, flag `wx`). Aucune entrée `unmeasured` rétroactive : c'est le **numéro de
version** qui distingue « ce champ n'existe pas dans ce format » de « ce champ n'a pas pu
être mesuré ». Même raisonnement que SKILL-61 D4.

## Portée

- **`tools/review-log/write.mjs`**
  - `SCHEMA_VERSION` → `3`.
  - `tokensAt(messages, endIndex)` — **nouvel export** : les compteurs (même forme que le
    bloc `tokens`, `scope` paramétré) évalués sur le préfixe. ⚠️ Il **factorise** le calcul
    déjà présent dans `collectTranscriptMetrics` (`summarize` + `subagentTokensByRole`, y
    compris le « volontairement PAS `summary.tokens.subagentTokens` » et son motif) : le
    bloc `tokens` existant passe par cette même fonction. **Deux calculs recopiés
    divergeraient**, et c'est précisément le défaut que le commentaire actuel prémunit.
  - `collectTranscriptMetrics` — résout la position du lancement retenu via
    `localSpawnPositions`, rend `tokensAtSpawn` et pousse l'entrée `unmeasured` quand il
    vaut `null`.
  - `buildRecord` — porte le champ dans l'enregistrement.
- **`__tests__/review-log-write-coherence.test.js`** — un groupe pour `tokensAt`, plus les cas de
  `collectTranscriptMetrics` et `buildRecord` touchés par le champ et par la version.
- **`__tests__/fixtures/review-log/`** — fixtures synthétiques ajoutées si besoin ; les
  existantes ne sont pas modifiées.
- **`specs/skill-29.md`** — la description normative : `"schema": 3`, le champ
  `tokensAtSpawn` documenté avec son `scope` propre, ses trois cas de `null` et la borne
  inclusive de D2 ; et le titre de section qui liste ses amendements (« amendée par
  SKILL-46, SKILL-56, SKILL-61 **et SKILL-63** »).

Rien d'autre. En particulier : **aucune modification de `commands/sdd-run-ticket.md`**
(D3), **aucune de `tools/review-log/baseline.mjs`** (importé, jamais modifié — SKILL-29),
**aucune de `tools/sdd-push/push.mjs`** (déjà agnostique de la version).

## Hors-scope

- **`personal-hub`** : accepter `schema: 3` et exploiter le champ (bloc « conduite du
  cycle », prix de la gate par dosage) est un ticket `SDD-NN` **dans l'autre dépôt**,
  ouvert en parallèle (D5).
- **Toute correction rétroactive** des enregistrements déjà écrits (D6).
- **Mesurer un instant intermédiaire de plus** — par exemple le retour du rapport de
  l'implémenteur, qui séparerait « attente + relecture du rapport » de « gate ». Un seul
  point de coupe suffit aux deux décisions listées en § Problème ; en ajouter un second
  sans besoin identifié serait construire parce que c'est possible.
- **Attribuer la maturation à un ticket précis** quand plusieurs sont maturés d'affilée.
  `tokensAtSpawn(n) − tokens(n−1)` reste un delta, avec ses limites — le ticket ne prétend
  pas les lever, il livre la moitié qui s'en affranchit.

## Tests

Sur **fixtures synthétiques** — jamais sur des transcripts réels (hors dépôt, non
reproductibles). Chaque assertion porte en commentaire la **mutation** qui doit la faire
rougir ; le rapport final liste les mutations réellement appliquées et leur résultat.

### `tokensAt(messages, endIndex)`

- Sur la liste **entière**, rend exactement ce que rend le bloc `tokens` d'aujourd'hui —
  ⚠️ **assertion de non-régression du refactor** : c'est elle qui prouve que la
  factorisation n'a pas changé le calcul existant.
- Sur un préfixe, rend **moins** que sur la liste entière, champ par champ (les compteurs
  sont cumulatifs).
- `subagentTokens` est bien la valeur de `subagentTokensByRole`, **pas** la somme naïve de
  `summarize` — le motif existant survit à la factorisation.
- Préfixe **sans aucun bloc `usage`** → `null`, jamais un bloc de zéros.
- `endIndex` à 0, négatif, ou au-delà de la longueur : aucune exception, comportement
  défini et testé.

### `collectTranscriptMetrics`

- **La borne est inclusive** (D2) : une fixture où le message porteur du `tool_use` de
  lancement a un `usage` non nul ; ce `usage` est **compté** dans `tokensAtSpawn`.
  ⚠️ Mutation qui doit rougir : passer en `slice(0, position)`.
- **Le lancement retenu est le dernier** du ticket : deux lancements pour le même ticket →
  `tokensAtSpawn` est mesuré au second, et vaut donc **plus** qu'au premier. Cohérent avec
  le `spawnIndex` rendu dans le même appel.
- **Cohérence des deux blocs** : `tokensAtSpawn[c] ≤ tokens[c]` pour chacun des cinq
  compteurs, sur toute fixture où les deux sont mesurés. Un invariant, pas un exemple.
- **Aucun lancement pour ce ticket** → `tokensAtSpawn: null` + entrée `unmeasured`, et
  `spawnIndex` déjà `null` : **une seule** entrée par champ, pas de motif dupliqué.
- **`tokens` mesuré et `tokensAtSpawn` à `null`** est accepté sans que l'un contamine
  l'autre (D4).
- **`scope`** vaut `"session-to-spawn"`, jamais `"session-to-date"`.
- Aucun `null` sans entrée correspondante dans `unmeasured` — invariant déjà posé pour les
  autres champs, étendu à celui-ci.

### `buildRecord`

- `schema` vaut **3** dans l'enregistrement produit.
- `tokensAtSpawn` est présent, à côté de `tokens` et sans le remplacer.
- Les cas existants restent verts sans autre changement que la version et le champ.

### Non-régression de la ligne de commande

- `parseArgs` **refuse** un flag qui prétendrait déclarer ces compteurs (cas « flag inconnu
  → échec » déjà en place) : rien ne se déclare, D3.
- `commands-shape-coherence.test.js` reste vert — le fichier de commande n'est pas touché.

## Vérification

1. `npm install` puis `npm test` dans le worktree — ⚠️ les worktrees de `claude-config`
   vivent **hors** de son arborescence et `node_modules/` y est gitignoré : l'installation
   est un préalable explicite, pas un no-op.
2. La suite complète est verte, `commands-shape-coherence.test.js` compris.
3. L'enregistrement écrit par l'Étape 6.8 de ce cycle-ci porte `schema: 3` et un
   `tokensAtSpawn` cohérent : inférieur à `tokens` sur les cinq compteurs, et non nul sur
   `cacheRead` (une session qui lance un implémenteur a forcément lu quelque chose avant).
4. **Contrôle attendu et non bloquant** : le `sdd-push` qui suivra affichera
   `schema 3 : N cycles, lot 1/1 échoué — 400 : unknown schema` tant que le ticket
   `SDD-NN` d'acceptation n'est pas livré **et déployé**. C'est le comportement voulu du
   contrat (`specs/skill-55.md` § Évolution), pas une panne — le noter comme tel dans le
   rapport plutôt que de le traiter comme un échec.
