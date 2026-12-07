---
id: SKILL-177
title: /send et chaînage : une étape dont l'exit compte = un appel shell, jamais enchaînée par ; ou masquée par un pipe
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-18
---

# SKILL-177

## Problème

`/send` dit « exit code non-zéro à n'importe quelle étape → stopper » (§ Règles
strictes), mais rien n'interdit d'**enchaîner** plusieurs étapes dans un seul appel
shell. Enchaînées par `;`, ou par `&&` derrière un `| tail` / `| grep` qui avale le
code de sortie, les étapes suivantes tournent quand la précédente a échoué : la règle
d'arrêt est neutralisée sans que personne ne la viole en mots.

Constaté par `/reflect` le 2026-10-18 — 21 occurrences dont 5 avec dégât, la
dernière le jour même :

- rebase en conflit puis garde-fous joués sur l'arbre en conflit, fast-forward et hook
  `merge` lancés quand même (PARTNER-13, COMBO-19/25, INFRA-93) ;
- Étape 3.5 (garde-fous APRÈS rebase) sautée ou jouée après le fast-forward
  (LOADING-SKELETON-03, DECK-PAGE-65/66) ;
- `claude-md-coherence` ROUGE et fast-forward exécuté quand même (DECK-PAGE / CLAUDE.md,
  2026-09-28) ;
- ff refusé (main avancé) et hook `merge` / écrivain de mesure / `sdd-push` lancés
  quand même (PKG-44, DECK-PAGE-15) ;
- `| tail` qui masque l'exit d'un ff refusé → push de commits d'autres sessions
  (candidat « send-exit-masque-par-pipe », n=3, 1 avec dégât) ;
- garde-fou et action qu'il conditionne dans le même appel (2026-08-29).

Le geste juste : une étape dont l'exit compte = un appel shell, sans pipe qui
masque son code de sortie.

## Décision

- **D1 — La règle « une étape décisive, un appel shell ».** Une commande dont le
  code de sortie décide de la suite se lance **dans son propre appel shell** :
  jamais enchaînée à la commande de l'étape suivante (`;`, `&&`, saut de ligne dans
  le même appel), jamais suivie d'un pipe (`| tail`, `| grep`, `| head`…) qui
  remplace son code de sortie par celui du filtre. Son code de sortie se **lit**
  avant de lancer l'étape suivante. Pour lire une sortie longue sans pipe : la
  rediriger vers un fichier (`> <fichier> 2>&1`), lire le code de sortie, puis lire
  le fichier.
- **D2 — Ce qui n'est pas un enchaînement d'étapes**, écrit dans la règle pour
  qu'un agent ne l'éclate pas à tort :
  - un préfixe `cd "<dossier>" && <commande>` — il fixe le répertoire de la
    commande, il n'enchaîne pas deux étapes (l'Étape 6.7 de `/sdd-run-ticket`
    l'impose sur chaque commande de `/send`) ;
  - l'affectation d'une variable que la commande lit, dans le même appel (l'outil
    shell ne garde pas les variables d'un appel à l'autre) : le `MODE=` lu par le
    `git push` de l'Étape 4.6 tourne dans le **même** appel que ce push ;
  - un bloc que le skill écrit lui-même comme une seule unité : le
    `|| npm install` de l'Étape 0, les blocs de hook des Étapes 4.5/4.6, le
    `|| true` de l'Étape 4.7.
- **D3 — Domicile et porteurs.** La règle s'écrit dans § Règles strictes de
  `commands/send.md`, juste après la ligne « Exit code non-zéro à n'importe quelle
  étape → … », qu'elle rend effective. Les quatre autres skills qui portent la
  même ligne d'arrêt reçoivent la même règle (D1 + D2, sans la liste de D5), au
  même endroit : `commands/sync.md`, `commands/deploy.md`, `commands/fastship.md`,
  `commands/deploywithchangelog.md`. Constat :
  `grep -n "Exit code non-zéro à n'importe quelle étape" commands/*.md` rend ces
  cinq fichiers (une ligne chacun) au moment de la maturation.
- **D4 — Le pont de `/sdd-run-ticket`.** L'Étape 6.7 dit déjà que l'orchestrateur
  exécute « une par une » les commandes que `/send` prescrit. Elle reçoit
  « chacune dans son propre appel shell » et un renvoi à `send.md`, § Règles
  strictes — un renvoi, pas une copie de la règle.
- **D5 — Étapes décisives de `/send`, nommées dans la règle** : Étape 0
  (préflight `npm install` et garde-fous de cohérence), Étape 1 (`git commit`),
  Étape 3 (`git rebase main`, puis l'outil `regen-generated.mjs`), Étape 3.5
  (garde-fous après rebase), Étape 4 (`merge --ff-only`, puis
  `merge-base --is-ancestor` sur refus), Étape 4.6 (`git push`, avec la lecture de
  `MODE` dans le même appel, D2).

## Portée

- `commands/send.md` — § Règles strictes : D1, D2, D5.
- `commands/sync.md`, `commands/deploy.md`, `commands/fastship.md`,
  `commands/deploywithchangelog.md` — la section qui porte leur ligne « Exit code
  non-zéro… » : D1 + D2.
- `commands/sdd-run-ticket.md` — Étape 6.7 : D4. Le fichier est **exactement à
  son plafond** (`PLAFOND_SKILL = 106881` octets, `mesure()` de
  `__tests__/skill-size-ceiling-coherence.test.js` : UTF-8 après CRLF→LF) : ce
  ticket **autorise** le relèvement de `PLAFOND_SKILL` au nouvel octet mesuré,
  avec le commentaire daté et attribué que le fichier prescrit (re-mesure par
  `npx vitest run skill-size-ceiling` ; T4 de `session-boundary-coherence.test.js`
  le contrôle), pour le seul ajout de D4.
- `tools/sdd/points-d-arret.json` — **seulement si** une phrase ajoutée matche le
  filtre d'arrêt de `__tests__/points-d-arret-coherence.test.js` : la classer
  comme ce test l'exige. Rédiger D1 sans vocabulaire d'arrêt (« lire le code de
  sortie avant l'étape suivante ») évite d'en créer.
- Fichier de test neuf, nommé d'après son sujet :
  `__tests__/shell-step-isolation-coherence.test.js`.
- **Ordre du lot** : 177 → 178 → 179 → 180 → 181, séquentiel. SKILL-180 et
  SKILL-181 relèvent ensuite la même constante `PLAFOND_SKILL` (et
  `PLAFOND_PROMPTS`) : chacun part de la valeur que le précédent a laissée sur
  `main`.

## Hors-scope

- **`commands/sdd-run-lot.md`** : il n'exécute pas les commandes de `/send` à la
  main, il l'invoque par l'outil `Skill` (§ Étape 2, point 5) ; la règle de
  `send.md` s'applique alors d'elle-même.
- **`commands/cloture.md`** (« en un seul appel du Bash tool ») : ses commandes
  partagent des variables shell et ne sont pas des étapes à exit décisif.
- **Un garde mécanique** (hook qui refuserait un appel shell chaîné) : la règle
  reste une consigne de skill. Si la récidive survit à ce ticket, le hook est le
  ticket suivant.
- Les captures de valeur par pipe (`… | sed … | head -1` dans `sdd-run-ticket.md`
  et `deploywithchangelog.md`) : leur exit ne décide de rien, elles restent.
- Réécrire les blocs de hook des Étapes 4.5/4.6 de `/send` : non décisifs par
  construction (« Le hook sort toujours 0 »), inchangés.

## Tests

Fichier `__tests__/shell-step-isolation-coherence.test.js` (vitest), sections
extraites par les helpers de `__tests__/helpers/prompt-blocks.js` (`sectionEntre`,
`platir`) :

1. **SSI1** — `commands/send.md`, § Règles strictes, contient D1 : « son propre
   appel shell », un pipe nommé comme masquant le code de sortie, la lecture de
   l'exit avant l'étape suivante, et la redirection vers un fichier pour lire une
   sortie longue.
2. **SSI2** — la même section nomme les étapes décisives de D5 (Étapes 0, 1, 3,
   3.5, 4, 4.6) et dit que la lecture de `MODE` part dans le même appel que le
   `git push`.
3. **SSI3** — paramétré sur `sync.md`, `deploy.md`, `fastship.md`,
   `deploywithchangelog.md` : chacun porte D1 et D2, dans la section de sa ligne
   « Exit code non-zéro à n'importe quelle étape ».
4. **SSI4** — l'ensemble des porteurs est **dérivé ligne à ligne**, comme le grep
   de D3 (jamais sur prose aplatie : `sdd-run-ticket.md` cite la phrase coupée
   par un saut de ligne et ne doit pas compter) : tout `commands/*.md` dont **une
   ligne** contient « Exit code non-zéro à n'importe quelle étape » porte D1 + D2.
   Un sixième porteur futur rougit le test.
5. **SSI5** — `commands/sdd-run-ticket.md`, section `## Étape 6.7` → `## Étape 6.8`,
   contient « son propre appel shell » et un renvoi à `send.md` § Règles strictes.
6. **SSI6** — D2 est écrit dans `send.md` : le préfixe `cd … &&`, l'affectation
   de variable lue dans le même appel, et les blocs écrits comme une unité.

Mutation-témoin rejouée : retirer D1 de `deploy.md` rougit SSI3 et SSI4 ; la
remettre les reverdit.

Tests existants touchés : `skill-size-ceiling-coherence.test.js` (relèvement de
`PLAFOND_SKILL`) ; `points-d-arret-coherence.test.js` (vert, ou classement
ajouté) ; `commands-shape-coherence.test.js` F2 (blocs bash valides, inchangés)
— verts.

## Vérification

Dans le worktree de l'implémenteur (sous `<home>/claude-config-wt/`, où
`npm install` est un préalable explicite, `CLAUDE.md` global § Environnement de
test) :

```bash
npx vitest run shell-step-isolation skill-size-ceiling points-d-arret session-boundary
```

```bash
npm test
```

```bash
grep -n "Exit code non-zéro à n'importe quelle étape" commands/*.md
```

→ les cinq porteurs de D3, une ligne chacun ; SSI3/SSI4 attestent que chacun
porte D1 + D2.

## Challenge

Dosage cas 2 (archi, sceptique), 2026-10-18. Issues :

- **C4** (archi + sceptique) — D1 interdisait `&&` sans exempter le préfixe
  `cd … &&` de l'Étape 6.7 → **révisée** (D2). Préco non contestée.
- **C5** (archi + sceptique) — le `git push` de 4.6 lit `$MODE` posé par un autre
  bloc : isolé, il serait sauté en silence → **révisée** (D2, D5). Préco non
  contestée.
- **C6** (archi) — lire une sortie longue sans pipe n'avait pas d'alternative
  écrite → **révisée** (D1, redirection vers un fichier). Préco non contestée.
- **C7** (archi + sceptique) — `sdd-run-lot.md`, cité au Problème, sans suite →
  **révisée** (Hors-scope motivé). Préco non contestée.
- **C8** (sceptique) — SSI4 sur prose aplatie comptait `sdd-run-ticket.md` comme
  sixième porteur → **révisée** (SSI4 ligne à ligne). Préco non contestée.
- **C37** (lot) — constantes de plafond partagées avec 180/181, ordre non écrit
  → **révisée** (ordre du lot). Préco non contestée.
