---
id: SKILL-218
title: deploy.mjs : commande à rejouer indépendante du shell pour retirer la jonction (node fs.rmdirSync, pas cmd /c)
type: ticket
status: shipped
priority: must
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-11-01
---

# SKILL-218

## Problème

Ticket traitant de l'escalade E1 (finding 1) de [SKILL-198](skill-198.md),
§ Escalades (D10). `tools/flow/deploy.mjs:402` propose, quand un lien résiste,
de rejouer `cmd /c rmdir "<lien>"` sous Windows — forme figée par
`__tests__/flow-deploy-coherence.test.js:1780` (test L3). Sous Git Bash, le
shell de `/deploy`, MSYS convertit `/c` en chemin : `cmd` démarre en
interactif, n'exécute rien et rend 0. La marche enchaîne alors
`git worktree remove --force "<snap>"`, qui traverse la jonction restée en
place et vide sa cible — le bug même de SKILL-198.

## Décision

Arbitrage du 2026-11-01 (utilisateur, option 2 de l'escalade) : la commande à
rejouer devient indépendante du shell,
`node -e "require('fs').rmdirSync(process.argv[1])" "<lien>"`.

Constaté le 2026-11-01 sur ce poste, sur une jonction créée par
`fs.symlinkSync(cible, lien, 'junction')` : sous Git Bash **et** sous
PowerShell, la commande retire le lien, laisse la cible intacte (son fichier
toujours listé) et sort en exit 0. Rejouable par le même geste dans le
scratchpad.

À amender : § Portée 3 et § Tests L3 de SKILL-198 (bandeau de supersession,
spec livrée), `deploy.mjs:402`, l'attendu figé de L3.

## Portée

Fichiers touchés : `tools/flow/deploy.mjs`,
`__tests__/flow-deploy-coherence.test.js`, `specs/skill-198.md` (deux
bandeaux). Rien d'autre. Constat des porteurs, le 2026-11-01 :
`grep -rn "cmd /c" commands tools __tests__ steps prompts docs` ne rend que
`tools/flow/deploy.mjs:402` et `__tests__/flow-deploy-coherence.test.js:1780`.

1. **`retirerSnapshot`** (`tools/flow/deploy.mjs`), calcul de `rejouer` : sous
   `platform === 'win32'`, la commande à rejouer pour un lien resté devient
   `node -e "require('fs').rmdirSync(process.argv[1])" "<lien>"` (le chemin du
   lien entre doubles quotes, comme aujourd'hui). La branche hors Windows,
   `rm "<lien>"`, est **inchangée** : `rm` retire un lien symbolique sans le
   suivre, sans conversion MSYS en jeu, et `fs.rmdirSync` y échouerait sur un
   lien (`ENOTDIR`). Le reste de l'avertissement — sa tête
   `⚠ snapshot non retiré : <snap> —`, les liens nommés, l'ordre « lien
   d'abord, puis `git worktree remove --force "<snap>"` » — est inchangé.
2. **Le commentaire** au-dessus de `retirerSnapshot` ne cite pas la commande
   Windows (constat : lignes 385 à 396) : rien à y retoucher. Si
   l'implémenteur y ajoute une phrase, elle dit pourquoi pas `cmd /c` (la
   conversion MSYS de `/c` sous Git Bash, shell de `/deploy`).
3. **Test L3** : l'attendu figé de la plateforme `win32` suit le point 1
   (§ Tests).
4. **Bandeaux de supersession** dans [SKILL-198](skill-198.md), spec livrée
   (convention de `commands/mature.md`, § Étape 5) — une ligne chacun, en tête
   de section, sans réécrire la section :
   - en tête de `## Portée` : la commande Windows du point 3
     (`cmd /c rmdir "<lien>"`) est supersédée par SKILL-218 ;
   - en tête de `## Tests` : l'attendu Windows de L3 est supersédé par
     SKILL-218.

## Hors-scope

- **`commands/worktree-clean.md`**, Étape 5.0, et sa forme
  `cmd //c "rmdir \"…\""` : correcte sous Git Bash, elle n'est pas en cause ;
  l'aligner serait un autre ticket.
- **Le parcours `retirerLiens`** (unlink puis rmdir dans le processus) :
  inchangé. Seule la commande proposée à l'humain quand il échoue change.
- **Exécuter la commande à rejouer** depuis `deploy.mjs` : non — elle reste un
  texte d'avertissement, rejoué à la main (D de SKILL-198 inchangée).
- **`cmd.exe` natif** : non constaté ; la commande ne contient ni `/c` ni
  syntaxe propre à un shell, mais seuls Git Bash et PowerShell ont été
  constatés (§ Décision).

## Tests

Dans `__tests__/flow-deploy-coherence.test.js`, describe de SKILL-198.

- **L3, table des plateformes** : l'entrée `win32` devient
  `(lien) => \`node -e "require('fs').rmdirSync(process.argv[1])" "${lien}"\``.
  L'entrée `linux` est inchangée. Les assertions du cas sont inchangées
  (`toContain(replay(lien))`, ordre lien puis `git worktree remove`, pas de
  `rm -rf`).
- **L3, assertion ajoutée sous `win32`** : l'avertissement ne contient pas
  `cmd /c`. ⚠️ Mutation : remettre `cmd /c rmdir "${l}"` dans `deploy.mjs` →
  rouge (par l'attendu de la table **et** par cette assertion).
- **Non-régression, verts sans retouche** : L1, L2, L4, L5, D17 (ses 4 cas),
  D18, D19, D22 — aucun ne cite la commande Windows (constat :
  `grep -n "rmdir \"" __tests__/flow-deploy-coherence.test.js` ne rend que la
  table de L3).

Test rouge avant implémentation : L3 `win32` rougit sur le code actuel.

## Vérification

1. Dans le worktree de `claude-config` : `npm install` (préalable,
   `CLAUDE.md` global), puis `npm test` — suite complète verte.
2. `npx vitest run __tests__/flow-deploy-coherence.test.js -t "L3"` vert ;
   rejouer la mutation-témoin (remettre `cmd /c`) et constater le rouge, puis
   restaurer par `Edit`, jamais par `git checkout`.
3. Rejeu du constat de § Décision, sous Git Bash, sur ce poste : créer une
   jonction dans le scratchpad
   (`node -e "require('fs').symlinkSync(process.argv[1], process.argv[2], 'junction')" "<cible>" "<lien>"`),
   copier la commande à rejouer telle que l'avertissement de L3 la rend,
   l'exécuter : le lien a disparu, le fichier de la cible est toujours là.
