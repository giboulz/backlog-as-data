---
id: SKILL-283
title: Sous le verrou de main, /deploy retire tout reste flow-deploy-*, liens d'abord, quel que soit son PID
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-12-05
---

# SKILL-283

Ticket traitant de l'escalade **E1 (finding 3)** de [SKILL-281](skill-281.md)
(§ Escalades (D10)), arbitrée le 2026-12-05 par l'utilisateur : issue 2.

## Symptôme

Depuis SKILL-281 (C1), l'étape 3 du mode snapshot de `tools/flow/deploy.mjs`
retire un reste `flow-deploy-*` seulement si le PID lu dans son nom est **mort** ;
un PID vivant ou illisible est **signalé**, avec la ligne « ⚠ worktree(s)
flow-deploy-* déjà présent(s), non retiré(s) — run en cours, ou PID illisible ;
relancer `/deploy` une fois ce run terminé … » (moyen : `grep -n "run en cours"
tools/flow/deploy.mjs`). Un PID réattribué par Windows à un processus étranger
fait donc revenir cet avertissement à chaque `/deploy`, sans retrait sûr proposé :
le seul geste qui reste est le `git worktree remove` à la main que
`commands/deploy.md` interdit — celui de l'incident du 2026-12-05 (SKILL-281,
§ Symptôme). Scénario du finding 3 de la gate de SKILL-281, lu dans le code, non
reproduit (la réattribution d'un PID ne se provoque pas à la demande).

## Cause racine

C1 de SKILL-281 suppose qu'un reste au PID vivant peut être « un run
concurrent ». Depuis SKILL-280, c'est faux : `/deploy` tient le verrou de `main`
de bout en bout, et l'étape 3 tourne **sous** ce verrou (`jouerDansSnapshot`,
appelé dans `sousVerrou` — moyen : `grep -n "sousVerrou\|jouerDansSnapshot"
tools/flow/deploy.mjs`). Tout snapshot est créé sous ce même verrou : quand
l'étape 3 s'exécute, aucun autre deploy ne tourne, et aucun reste ne lui
appartient. Le jugement par PID n'a plus d'objet ; il ne fait que laisser passer
les PID réattribués (diagnostic de méthode de l'escalade : contrôle 1).

## Correction attendue

- **C1 — tout reste est retiré.** À l'étape 3 du mode snapshot, chaque worktree
  `flow-deploy-*` enregistré par git, autre que celui du run courant, passe par
  `retirerSnapshot` (liens d'abord, SKILL-198), **sans jugement de PID**, avec la
  ligne `[flow] reste d'un run précédent, retrait : <chemin>`.
- **C2 — seul un lien qui résiste reste signalé**, par le message que
  `retirerSnapshot` émet déjà (liens nommés, commandes de retrait sûr, puis le
  `git worktree remove --force`) ; la ligne « run en cours, ou PID illisible ;
  relancer `/deploy` une fois ce run terminé » disparaît.
- **C3 — la prémisse est écrite** : le commentaire de `snapshotsPresents` (ou de
  la fonction qui juge les restes) dit que l'étape 3 tourne sous le verrou de
  `main` (SKILL-280), et que c'est ce qui rend le retrait sans jugement sûr.
  La fonction de jugement par PID (`jugerRestes`) est supprimée si elle n'a plus
  d'appelant (moyen : `grep -rn "jugerRestes" tools __tests__`).

## Portée

1. `tools/flow/deploy.mjs` — C1, C2, C3.
2. `commands/deploy.md` — la puce de l'Étape 0.2 (mode snapshot) qui décrit le
   sort des restes : « retirés, liens d'abord, à chaque `/deploy` » ; l'interdit
   de C3 de SKILL-281 (pas de `git worktree remove` sans retrait préalable des
   liens) reste. Moyen : `grep -n "flow-deploy-" commands/deploy.md`.
3. `commands/worktree-clean.md` — Étape 1 : « `/deploy` le retire lui-même si son
   run est mort, le signale sinon » devient « `/deploy` le retire lui-même au run
   suivant ». Moyen : `grep -n "le retire lui-même" commands/worktree-clean.md`.
4. `specs/skill-281.md` — bandeau de supersession d'une ligne en tête de
   § Correction attendue : « C1 et C2 supersédées par SKILL-283 : sous le verrou de
   SKILL-280, tout reste est retiré, sans jugement de PID. »
5. Tests : `__tests__/flow-deploy-coherence.test.js` et
   `__tests__/flow-deploy-wiring-coherence.test.js`.

## Tests

`flow-deploy-coherence` (I/O injectées) — le `describe` « SKILL-281 — restes
d'un run précédent » est amendé, et D19 aussi :
- reste au PID **mort** → retiré, liens d'abord (inchangé, S1) ;
- reste au PID **vivant** → **retiré** (S2 s'inverse : il gardait « non retiré ») ;
- reste au nom sans PID lisible → **retiré** (S3 s'inverse) ;
- reste dont un lien résiste → non retiré ; la sortie porte le message de
  `retirerSnapshot` (lien nommé, commandes sûres) et pas « run en cours » (S4) ;
- mort, vivant et étranger dans le même run → tous retirés sauf celui dont un lien
  résiste (S5 amendé) ;
- **D19** (« avertissement qui les liste, aucun retrait », banc à
  `pidVivant: () => true`) devient « restes préexistants → retirés, liens
  d'abord » ; son commentaire nomme SKILL-283.
- le snapshot du run courant n'est jamais compté comme un reste (non-régression).
- Mutation-témoin : rétablir le jugement par PID (ne retirer que les morts) → les
  cas « PID vivant » et « sans PID lisible » rougissent.

`flow-deploy-wiring-coherence` : `commands/deploy.md` ne contient plus « une fois
ce run terminé » ; `commands/worktree-clean.md` ne contient plus « le signale
sinon ».

## Vérification

- `npm test` dans le worktree de `claude-config` (après `npm install`) : vert.
- Moyen de constat de la prémisse, à rejouer au codage et à citer : l'appel de
  l'étape 3 est bien dans la tenue du verrou (`grep -n` de `sousVerrou` et de
  l'appel de `jouerDansSnapshot` dans `tools/flow/deploy.mjs`, au commit de
  départ du worktree).
