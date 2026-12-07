---
id: SKILL-191
title: sdd-run-ticket : le dosage review none passe par l'Etape 6.6.6 quand flow.json porte verify
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-20
---

# SKILL-191 — le dosage `review: none` passe par l'Étape 6.6.6 quand `flow.json` porte `verify`

## Problème

Ce ticket traite l'escalade E1 (finding 1) de SKILL-185 (`specs/skill-185.md`,
§ Escalades (D10)). SKILL-185 fait jouer la liste `verify` de
`.claude/flow.json` par l'orchestrateur à l'Étape 6.6.6, et l'Étape 6.7 en
consomme la ligne `VERIFIED` (`--verified-sha` de `send.mjs`, rejeu après
rebase). Or en dosage `review: none` sans escalade, l'Étape 6.2 de
`commands/sdd-run-ticket.md` envoie le cycle « directement à l'Étape 6.7 » :
6.6.6 n'a pas lieu, `VERIFIED` n'existe pas. Deux issues en découlent :
`send.mjs` sort en 2 (`--reverify` sans `--verified-sha`), ou un SHA jamais
vérifié est intégré sur la foi du rapport de l'implémenteur. C'est exactement
ce que la Décision de SKILL-185 voulait supprimer.

## Décision

> ⚠️ **Supersédé par SKILL-233** : « Sans `flow.json`, le dosage `none` est inchangé » (ici et au § Portée, point 1) — cas devenu impossible : le constat `--check-config` de l'Étape 1 arrête tout dépôt sans `flow.json`.

Arbitrage du 2026-10-20, option (a) de l'escalade : en dosage `none`, quand le
`.claude/flow.json` du checkout principal du dépôt cible existe, le cycle passe
par l'Étape 6.6.6 avant l'Étape 6.7, sur le modèle du détour 6.6.5 → 6.6.6 que
l'Étape 6.2 porte déjà. Sans `flow.json`, le dosage `none` est inchangé. Écartés :
revenir au prédicat de SKILL-184 (le trou resterait ouvert), et un STOP en 6.7
(il bloquerait tout cycle `none` sur ces projets).

## Portée

Un seul fichier de skill change : `commands/sdd-run-ticket.md`.

1. **Étape 6.2, paragraphe du dosage `none`** : un second détour s'ajoute au
   premier (6.6.5 → 6.6.6 sur une escalade de première passe, inchangé). Si
   `test -f "<checkout_principal>/.claude/flow.json"` réussit, le cycle `none`
   passe par le paragraphe « Vérification déclarée » de l'Étape 6.6.6 avant
   l'Étape 6.7. `<checkout_principal>` est la première entrée de
   `git -C "<racine_cible>" worktree list --porcelain`, comme en 6.6.6.
   Sans `flow.json`, le dosage `none` reste tel quel : 6.2 → 6.7 directement.
   La phrase « Ce sont les SEULES étapes qu'un dosage `none` lit encore entre
   6.2 et 6.7 » reste vraie, puisque 6.6.6 y figure déjà ; seule sa condition
   d'entrée s'élargit.
2. **Étape 6.6.6, conduite par code de `verify.mjs`, en dosage `none` sans
   escalade de première passe seulement** : le code `10` (pas de clé
   `verify`) renvoie **directement en 6.7**, pas aux trois branches. Un tel
   cycle n'a jamais eu de constat de suite complète, et ce ticket n'en ajoute
   pas. Avec une escalade de première passe (détour 6.6.5 → 6.6.6, que le
   point 1 laisse inchangé), le code `10` garde les trois branches : le commit
   d'escalade a déplacé le HEAD. Les autres codes gardent
   leur conduite actuelle, dosage `none` compris : `0` + `VERIFIED` = HEAD →
   6.7, `3` rouge → anomalie, `9`, `2`, `6`, `7` ou hors table → STOP. Hors
   dosage `none`, rien ne change dans 6.6.6.
3. **Effet sur l'Étape 6.7** : en dosage `none` avec `verify`, `VERIFIED`
   existe désormais, et `--verified-sha` (délégation `send`) comme le rejeu
   après rebase ont leur valeur. Le texte de 6.7 ne change pas.
4. **Plafond** : `PLAFOND_SKILL` (`__tests__/skill-size-ceiling-coherence.test.js`)
   vaut 114812 le 2026-10-20 (constat : `grep -n "PLAFOND_SKILL = "` et
   `wc -c commands/sdd-run-ticket.md`, égaux). Ce ticket le rehausse de la
   taille **mesurée** de son ajout, dans le même commit, avec un commentaire
   daté ; le plafond en vigueur au codage se lit dans le fichier.
5. **Registre** `tools/sdd/points-d-arret.json` : toute ligne ajoutée qu'attrape
   son `filet` (`stop|attend|arrête|…`, lu dans le fichier) reçoit son entrée.

Non-régression : `corrector-full-suite-coherence` (le test « l'Étape 6.2
renvoie le dosage `none` à l'Étape 6.6.6 » reste vrai) et
`flow-verify-wiring-coherence` (la ligne « `10` → les branches ci-dessous »
reste, complétée de la nuance `none`) restent verts sans retouche. Un rouge sur
un autre test qui lit `sdd-run-ticket.md` est une escalade, pas une retouche.
Moyen de constat du périmètre : `grep -rln "sdd-run-ticket.md" __tests__/`.
Aucun ticket `todo`/`wip` ne touche ce fichier le 2026-10-20 (statuts lus dans
`backlog.json`).

## Hors-scope

- Un constat de suite complète par les commandes du `CLAUDE.md` en dosage
  `none` (les trois branches de 6.6.6) : non demandé par l'arbitrage, et ce
  serait changer le sens même de `none`.
- `tools/flow/verify.mjs` et `tools/flow/send.mjs` : inchangés.
- La mesure de l'Étape 6.8 : un cycle `none` reste `reviewed: false`.

## Tests

Dans `__tests__/flow-verify-wiring-coherence.test.js` (étendu ; même sujet,
le câblage de la vérification déclarée), mutation-témoin en commentaire :
- l'Étape 6.2, dans son paragraphe du dosage `none`, cite `flow.json` et le
  renvoi à l'Étape 6.6.6 ; mutation : retirer le détour → rouge ;
- l'Étape 6.6.6 dit qu'en dosage `none`, le code `10` mène directement à
  l'Étape 6.7 ; mutation : retirer cette nuance → rouge ;
- les deux tranches lues par ces tests passent par `corps(…)`
  (`assertion-fenetre-coherence`, F5).

## Vérification

Depuis le worktree du ticket, après `npm install` :

```bash
npx vitest run __tests__/flow-verify-wiring-coherence.test.js __tests__/corrector-full-suite-coherence.test.js __tests__/skill-size-ceiling-coherence.test.js __tests__/points-d-arret-coherence.test.js
```

```bash
npm test
```
