---
id: SKILL-276
title: go : lancer la voie en Opus par défaut, et signaler un modèle différent
type: ticket
status: todo
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-12-04
---

# SKILL-276

## Problème

`/go` (SKILL-273, `commands/go.md`, étape 6) lance la conversation liée sans
paramètre `model` : elle hérite du modèle de la conversation méta. Constat du
2026-12-04 (`mcp__ccd_session_mgmt__get_session` sur la méta « ◆ SUIVI —
refonte de l'assistant de version » et sur sa voie « V3-a ») : la méta tourne
sur `claude-fable-5-2`, et la voie aussi. Plusieurs voies sont ainsi parties
sur Fable, plus cher, alors que l'utilisateur veut Opus.

## Décision

Arbitrée par l'utilisateur le 2026-12-04 :

- **Opus par défaut** : `/go` passe `model: "claude-opus-5-5"` à
  `mcp__ccd_session__start_session` en contexte vierge.
- **Limite de l'outil, acceptée** : d'après la description du paramètre
  `model` de `start_session` (schéma lu par `ToolSearch` le 2026-12-04), le
  modèle demandé doit être de même famille ou moins cher que celui de la
  session qui lance. Un modèle plus cher est ignoré sans erreur. Depuis une
  méta Fable, Opus est accepté. Depuis une méta moins chère qu'Opus, la voie
  part sur le modèle de la méta. La variante `copie` (`context: "fork"`)
  n'accepte pas de `model` : elle garde toujours celui de la méta.
- **Signalement** : après le lancement, `/go` relit le modèle de la
  conversation lancée et, s'il diffère d'Opus, le dit en une ligne. Le
  lancement n'est pas bloqué.

## Portée

Deux fichiers, dans `claude-config`.

### P1 — `commands/go.md`, Étape 6 (repère : `grep -n "## Étape 6" commands/go.md`)

1. La puce « sans `copie` » ajoute `model: "claude-opus-5-5"` à l'appel
   `start_session`, à côté de `context: "fresh"` et `use_worktree: true`.
2. La puce « avec `copie` » dit que la copie n'accepte pas de `model` et
   garde celui de la conversation méta.
3. Après l'appel, `/go` relit la fiche de la conversation lancée
   (`mcp__ccd_session_mgmt__get_session` sur l'id rendu, champ `model`, déjà
   chargé à l'Étape 2). Si le modèle n'est pas `claude-opus-5-5`, la ligne
   rendue ajoute « lancée sur `<modèle>`, pas Opus », avec le motif selon le
   cas : `copie`, ou conversation méta sur un modèle moins cher qu'Opus.
   Le lancement n'est jamais annulé.
4. Les deux limites de la Décision (modèle plus cher ignoré, `copie` sans
   modèle) sont écrites dans l'Étape 6, avec leur source : la description du
   paramètre `model` de `start_session`.

### P2 — `__tests__/suivi-voie-coherence.test.js`

Nouveaux contrôles, nommés au prochain numéro libre de la série G au codage
(§ Tests). G2 (défaut `"fresh"`, `"fork"` seulement avec `copie`) et G4
(aucun `name`) restent verts : P1 ne touche ni le contexte ni le nom.

## Hors-scope

- **Forcer Opus** quand l'outil l'ignore (conversation méta moins chère, ou
  `copie`) : basculer après coup la conversation lancée par
  `mcp__ccd_session_mgmt__set_session_model` demande l'accord de
  l'utilisateur pour un modèle plus cher (description de l'outil). La Décision
  retient le signalement seul.
- **L'effort** de la conversation lancée n'est pas touché : il reste hérité.
- **Un modèle configurable** (drapeau, réglage de plan) : la Décision fixe
  Opus.

## Tests

Dans `__tests__/suivi-voie-coherence.test.js` :

- **G-opus-1** : la puce de l'Étape 6 qui nomme `"fresh"` nomme aussi
  `claude-opus-5-5`. Mutation-témoin : retirer `model` de cette puce → rouge.
- **G-opus-2** : la puce qui nomme `"fork"` ne nomme pas `claude-opus-5-5`,
  et dit que la copie garde le modèle de la méta. Mutation-témoin : y ajouter
  `model: "claude-opus-5-5"` → rouge.
- **G-opus-3** : après l'appel, l'Étape 6 relit le modèle par `get_session` et
  signale un modèle différent d'Opus, sans annuler. Ancre : `get_session` et
  « pas Opus » dans le paragraphe qui suit l'appel. Mutation-témoin : retirer
  la relecture → rouge.

Les noms définitifs suivent la numérotation de la série G du fichier au
codage. Mutations-témoins rejouées, restaurées par un `Edit` inverse, jamais
par `git checkout`.

## Vérification

1. Dans le worktree de l'implémenteur : `npm install`, puis `npm test`. Toute
   la suite est verte, y compris `suivi-voie-coherence` et
   `commands-shape-coherence`.
2. **À vérifier au déploiement, par l'utilisateur, dans l'app** : `/go <voie>`
   depuis une conversation méta en Fable lance une conversation liée dont la
   fiche porte `claude-opus-5-5`. `/go <voie> copie` signale le modèle de la
   méta.
