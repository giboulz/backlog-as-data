---
id: SKILL-24
title: Échelle écrite de choix du modèle à la maturation (rubrique dans /mature-epic + rappel CLAUDE.md global)
type: ticket
status: shipped
priority: should
kind: feature
exec:
  model: sonnet
  effort: think
  review: light
  matured: 2026-08-01
---

# SKILL-24 — Échelle écrite de choix du modèle à la maturation

## Problème

Sur les trois champs du triplet posé à la maturation (`backlog mature
--model --effort --review`), **un seul a une rubrique écrite** : `review` (échelle
de dosage à 3 cas dans `/mature-epic`). Le choix de `model` (`opus` vs `sonnet`)
n'a **aucun critère documenté** — le seul contrôle existant est la validation
d'enum. C'est donc un **jugement implicite** de l'agent qui mature, refait de zéro à
chaque fois, non reproductible et sujet à dérive.

Analyse de juillet 2026 (153 implémentations `/sdd-run-ticket`) : le choix s'est
révélé **discriminant** (62 % sonnet / 38 % opus, mix intra-journée, 0 haiku) — mais
rien ne le garantit. C'est le seul axe du triplet sans garde-fou écrit. Le codifier
le rend reproductible et redonne à l'utilisateur un **override explicite**, comme il
en a déjà un sur le dosage de revue.

## Décision

Documenter une **échelle de choix du modèle à 3 cas**, calquée sur le format de
l'échelle de dosage de revue existante (`je lis les signaux → je propose →
l'utilisateur override`). Défaut : **`sonnet`**.

| Cas | Modèle | Déclencheurs (au moins un) |
|---|---|---|
| **1 — mécanique** | `sonnet` | logique lib/algorithmique **bien spécifiée** (même volumineuse) · route CRUD (happy/401/erreur) · composant **isolé** · refactor · skill/doc dont le risque est **éditorial**, pas runtime |
| **2 — porteur** | `opus` | **modèle de données** : touche `db/schema` ou `db/migrations` · **correctness à enjeu** : ingestion/normalisation de données externes, calcul financier/pricing (erreur silencieuse coûteuse) · **surface produit à état complexe** : épic UI multi-composants interdépendants · **portée transverse** : ≥ 3 sous-systèmes couplés |
| **3 — exceptionnel** | `opus` + effort max | cas 2 **ET** algorithme génuinement dur / invariants subtils / peu spécifiable en amont |

**Règle de cohérence du triplet** : `effort ≥ think-hard ⇒ opus` (et `effort ∈
{none, think} ⇒ sonnet` par défaut). Validée par les données de juillet (think-hard
= 76 % opus, think = 27 %). Tout écart (think-hard avec sonnet, ou l'inverse) doit
être **justifié** — c'est l'override explicite.

**`haiku`** : ne pas l'inclure dans l'échelle (0 usage en juillet ; un ticket assez
trivial pour haiku est déjà couvert par sonnet sans risque). Plancher = `sonnet`.

⚠️ **Amendée par [[SKILL-37]] (2026-08-24)** — la « Règle de cohérence du triplet »
ci-dessus est **retirée** du `CLAUDE.md` global : elle citait un vocabulaire
d'`effort` (`think-hard`, `ultrathink`…) que BLG-01 a retiré, et la cohérence
`effort ⇒ model` est désormais tenue par l'outil de maturation lui-même (BLG-06,
`--override-coherence`), pas par la prose. Le texte ci-dessus n'est pas réécrit :
il reste la trace de ce que la règle disait quand ce ticket l'a écrite. La table à
3 cas et le paragraphe `haiku`, eux, restent en vigueur — SKILL-37 ne les touche pas.

## Portée

- **Home primaire** : `CLAUDE.md` **global** (`~/.claude/CLAUDE.md`), section
  maturation / backlog (là où `model`/`effort`/`review` sont déjà décrits). C'est le
  fichier lu à **chaque** maturation, donc l'endroit utile — **pas** `/mature-epic`,
  qui ne pose PAS le triplet (il le dit lui-même : « chaque ticket se mature
  séparément plus tard via `mature` »).
- **Pointeurs** : une ligne renvoyant à la rubrique dans `commands/backlog.md` (le
  skill qui invoque `mature`) et dans `commands/mature-epic.md` (contexte épic).
- **Modifié** : `CLAUDE.md`, `commands/backlog.md`, `commands/mature-epic.md`.

## Hors-scope

- **Renommer l'enum `EXEC_EFFORTS`** / retirer haiku de la CLI → chantier
  `backlog-as-data` séparé (repo sans tooling backlog, non runnable via
  `/sdd-run-ticket`). La rubrique se contente de **dire** « haiku retiré, plancher
  sonnet » sans dépendre de ce changement.
- **Automatiser** le choix (le rendre déterministe / le poser sans humain) : non.
  L'échelle reste une **proposition** que l'utilisateur peut override, comme le
  dosage de revue.

## Tests

Ticket **documentaire** (prose de guidage, aucune fonction exportée) — la règle
« chaque fonction exportée testée » ne s'applique pas faute de code. Vérification par
garde-fous structurels existants :

- La suite `*-coherence` (notamment `commands-shape-coherence`, qui valide la
  structure des skills) reste **verte** après les modifs de `commands/backlog.md` et
  `commands/mature-epic.md`.
- Présence effective de la section « Choix du modèle » dans `CLAUDE.md` et des deux
  pointeurs (vérif de lecture ; ajouter un cas au coherence test **uniquement** s'il
  existe déjà un mécanisme y validant la présence de sections — sinon ne pas en
  inventer un pour un contenu purement éditorial).

## Vérification

- `npm install` puis `npm test` (vitest) **vert** (aucune régression des coherence
  tests).
- Relecture manuelle : la rubrique dans `CLAUDE.md` reproduit fidèlement la table à
  3 cas + la règle de cohérence `effort⇒model` ci-dessus ; les pointeurs renvoient
  au bon endroit.

  ⚠️ **Amendée par [[SKILL-37]] (2026-08-24)** — cette puce ne vaut plus au présent
  pour la « règle de cohérence » : elle a été retirée de `CLAUDE.md` (voir la note
  d'amendement en fin de § Décision). Ne pas la rétablir en prose sur la foi de
  cette phrase, quel que soit le vocabulaire d'effort utilisé pour la réécrire — la
  cohérence vit dans l'outil (BLG-06). Seule la table à 3 cas reste à vérifier ici.
