---
id: SKILL-175
title: rules/maturation.md et /backlog : retirer le plancher effort → modèle (suite de BLG-15)
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-16
---

# SKILL-175

## Problème

Le CLI backlog n'applique plus de plancher effort → modèle (**BLG-15**, dépôt
`backlog-cli`) : `mature` accepte `--model sonnet` à tous les efforts, jusqu'à
`max`. `--override-coherence` y reste accepté mais n'a plus d'effet ; il affiche
seulement un avertissement.

Deux textes de ce dépôt décrivent encore l'ancien comportement comme une règle en
vigueur :

- `rules/maturation.md`, § « Choix du modèle à la maturation » : le paragraphe
  **Plancher effort → modèle**.
- `commands/backlog.md`, § Étape 1, puce **Choix du modèle (`--model`)** : la
  phrase « La cohérence `effort ⇒ model` est tenue par l'outil lui-même (`mature`
  la refuse, `--override-coherence` fait le geste) ».

Un agent qui les lit propose un triplet en évitant `sonnet` + `high` alors que
l'outil l'accepte, ou tape un `--override-coherence` devenu inutile.

Pour constater ces porteurs :
`grep -rn -i "override-coherence\|plancher effort\|effort ⇒" commands steps prompts rules CLAUDE.md agents`
depuis `$HOME/.claude`.

## Décision

### D1 — retirer la règle, sans la remplacer par une autre

Le paragraphe du plancher et la phrase de `/backlog` disparaissent. On n'écrit
**pas** à leur place une échelle d'effort ni une révision de la table à 3 cas des
modèles. L'utilisateur a demandé le 2026-10-16 un test comparatif sonnet/opus
avant de revoir la règle de choix du modèle : ce travail viendra ensuite, dans un
autre ticket.

La table à 3 cas reste telle quelle, cas 3 « `opus` + effort max » compris : ce
cas dit quand choisir opus, il n'interdit rien à sonnet.

### D2 — dépendance d'ordre avec BLG-15

Le texte ne doit pas annoncer un comportement que le bundle installé
(`tools/backlog/backlog.mjs`) n'a pas encore. Ce ticket se livre **après** BLG-15
et après la réinstallation du bundle (`npm run backlog:install` dans
`backlog-cli`).

## Portée

Porteurs constatés à la maturation, avec
`grep -rn -i "override-coherence\|plancher effort\|effort ⇒" commands steps prompts rules CLAUDE.md agents docs __tests__`
lancé depuis la racine du dépôt. L'implémenteur rejoue ce grep **avant** de
coder, puis **après**. Après, aucune occurrence ne doit plus présenter le plancher
effort → modèle comme une règle en vigueur. Les specs livrées (`specs/skill-24.md`,
`specs/skill-37.md`…) sont des comptes rendus datés : on n'y touche pas.

1. **`rules/maturation.md`**, § « Choix du modèle à la maturation » : supprimer le
   paragraphe qui commence par `**Plancher effort → modèle**`. Le paragraphe
   `**`haiku`**` qui suit reste, mot pour mot (« Plancher = `sonnet` » y parle de
   l'échelle des modèles, pas de l'effort). La table à 3 cas ne change pas (D1).
2. **`commands/backlog.md`**, § Étape 1, puce **Choix du modèle (`--model`)** :
   supprimer la phrase « La cohérence `effort ⇒ model` est tenue par l'outil
   lui-même (`mature` la refuse, `--override-coherence` fait le geste). » La
   puce se termine alors sur « … (`commands/mature.md`, § Étape 5.5). » Le reste
   de la puce ne change pas.
3. **`__tests__/commands-shape-coherence.test.js`**, bloc L1.4b : deux textes
   affirment que la règle `effort ⇒ model` « vit désormais dans l'outil (BLG-06,
   `--override-coherence`) », ou que le § « Plancher effort → modèle » de
   `rules/maturation.md` cite `--override-coherence`. C'est faux après ce ticket.
   Les reformuler au passé : la règle a vécu dans l'outil (BLG-06), puis a été
   retirée (BLG-15, SKILL-175). Cela touche le message d'échec de l'entrée
   `think-hard` de `JETONS_MORTS_CLAUDE`, et le commentaire « SKILL-97 — DEUX
   porteurs ». Ne changer **aucune assertion** : les jetons morts restent
   interdits dans `CLAUDE.md` et dans `rules/maturation.md`.

## Hors-scope

- Le code du CLI : **BLG-15** (dépôt `backlog-cli`).
- Écrire une échelle d'effort, ou réviser la table à 3 cas du choix du modèle :
  ce sera après le test comparatif sonnet/opus demandé le 2026-10-16.
- `tools/backlog/README.md` et `tools/backlog/backlog.mjs` : ce sont des
  artefacts générés par `npm run backlog:install` (`self-update`) dans
  `backlog-cli`. On ne les édite jamais à la main. Ils changent quand BLG-15 est
  installé.
- Les specs livrées qui citent le plancher (`specs/skill-24.md`,
  `specs/skill-37.md`) : comptes rendus datés, sans décision supersédée **dans
  ce dépôt**. La décision supersédée, BLG-06, vit dans `backlog-cli` et reçoit
  son bandeau de supersession par BLG-15.

## Tests

1. **Nouveau test** dans `__tests__/commands-shape-coherence.test.js`, rangé à
   côté de L1.4b (même sujet, celui de la prose de la règle `effort ⇒ model`).
   - `rules/maturation.md` ne contient plus `Plancher effort → modèle` ni
     `--override-coherence`.
   - `commands/backlog.md` ne contient plus `--override-coherence` ni
     `effort ⇒ model`.

   Ce test doit rater avant la correction des points 1 et 2 du § Portée.
   Mutation-témoin à rejouer : remettre le paragraphe supprimé, le test rougit.
2. **Non-régression nommée** : les assertions L1.4b sur les jetons
   `think-hard` / `ultrathink` restent vertes sans retouche. Ce ticket n'invalide
   aucun test existant ; seuls des textes (un message, un commentaire) changent,
   au point 3.
3. **Plafond de taille** : le test de plafond de `rules/maturation.md`
   (`PLAFOND_RULES`, `__tests__/skill-size-ceiling-coherence.test.js`) reste vert.
   Le fichier raccourcit.

## Vérification

1. Dans ce dépôt, `npm install` d'abord, si l'implémentation tourne dans un
   worktree `claude-config-wt/…` (`CLAUDE.md` global, § « Environnement de
   test »). Puis `npm test` : la suite complète est verte.
2. Le grep du § Portée, rejoué, ne rend plus que des specs livrées et les
   formulations au passé du point 3.
3. **Ordre de livraison (D2)** : BLG-15 est mergé et le bundle réinstallé avant
   le `/send` de ce ticket. Pour le constater, depuis n'importe quel dossier
   temporaire initialisé par `init`, lancer
   `node "$HOME/.claude/tools/backlog/backlog.mjs" mature <ID> --model sonnet --effort max --review light --date <YYYY-MM-DD>`.
   Il doit rendre exit 0. Sinon, ne pas livrer.
