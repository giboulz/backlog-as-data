---
id: SKILL-274
title: cloture : ne bloquer que sur les conversations liées lancées par la session elle-même
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-12-03
---

# SKILL-274

## Symptôme

Constaté le 2026-12-03 sur `whereismycard`. La conversation « V3-c · refonte
de l'assistant de version » avait été lancée par `/go` (SKILL-273) depuis
« ◆ SUIVI — refonte de l'assistant de version ». Sur `/cloture`, le récap est
propre : agents retirés, worktree propre, aucun commit hors de `main`, rien de
perdu dans les fichiers ignorés. `/cloture` refuse pourtant d'archiver, au motif
de « trois sessions liées non archivées » : la conversation du plan (sa mère)
et les voies sœurs V3-a et V3-b, encore au travail. Aucune des trois n'a été
lancée par V3-c, et chacune a son propre worktree.

Le symptôme se rejoue avec `mcp__ccd_session_mgmt__list_events` sur la session
V3-c (`local_b6b5d03b-3498-4fd2-9998-b019db1a1460`) : son dernier message nomme
les trois sessions. La même session l'a capturé en candidat mémoire
`$HOME/.claude/memory/candidates/candidate-cloture-voie-go-bloquee-par-sessions-soeurs.md`.

Conséquence : toute voie lancée par `/go` ne peut plus être archivée par
`/cloture` tant que la conversation du plan existe. Autrement dit, jamais
pendant la vie du plan.

## Cause racine

`commands/cloture.md`, § Archivage, Condition 2, puce « sessions annexes »
(repère : `grep -n "sessions annexes" commands/cloture.md`) : le prédicat
bloque sur **toute** session renvoyée par
`mcp__ccd_session_mgmt__list_sessions` avec `linked: true`. Or ce filtre rend
la **famille liée entière** : la session qui a lancé la courante, celles
qu'elle ou elles ont lancées, et leurs propres sessions liées. C'est la
description du paramètre `linked` dans le schéma de l'outil (lu par
`ToolSearch` le 2026-12-03). Le même jour, depuis une autre session, un
`list_sessions` a montré que les trois voies portent toutes `startedBy` égal à
la conversation du plan.

Le motif du blocage, écrit dans la même puce, est que « l'archivage
l'emporterait avec son worktree sans qu'aucun volet ait lu son état ». Il ne
vaut que pour les sessions que l'archivage **emporte**, c'est-à-dire, selon
le même § Archivage, « les sessions annexes qui partagent ce worktree ou qui
sont finies ». Une mère ou une sœur qui a son propre worktree n'en fait pas
partie. Le prédicat est donc plus large que son motif. Il a été écrit (SKILL-186)
avant que des conversations soient lancées en famille par `/go`.

## Correction attendue

Le prédicat « sessions annexes » ne bloque que sur une session liée non
archivée que l'archivage de la session courante **emporterait** :

- une session **descendante** : son `startedBy` est la session courante, ou,
  de proche en proche, une session descendante ;
- ou une session de la famille qui **partage le worktree** de la session
  courante (même `cwd` que la racine du worktree de la session courante).

La mère et les sœurs qui ont leur propre worktree ne bloquent plus. Le récap
les nomme quand même, sur une ligne informative qui ne bloque pas, pour que
l'utilisateur sache que la famille existe.

## Portée

Deux fichiers, dans `claude-config`.

### P1 — `commands/cloture.md`

1. **Chargement des outils** (§ « Charger les outils, une fois, avant le
   volet 1 » ; repère :
   `grep -n "select:mcp__ccd_session_mgmt" commands/cloture.md`). L'unique
   `ToolSearch` charge en plus `mcp__ccd_session_mgmt__get_session`, et sa
   chaîne devient
   `select:mcp__ccd_session_mgmt__archive_session,mcp__ccd_session_mgmt__list_sessions,mcp__ccd_session_mgmt__get_session,TaskStop`.
   Les **deux** occurrences de la chaîne sont mises à jour : le § de
   chargement, et la phrase « Avant la condition 2 » du § Archivage. La phrase
   qui énumère les outils (« les trois outils différés… ») est ajustée au
   nouveau compte.
2. **Puce « sessions annexes »** (§ Archivage, Condition 2) : elle ne bloque
   plus sur toute la famille. Le geste prescrit :
   - `get_session` sur `"self"` donne `sessionId` et `worktreePath` (ou `cwd`
     à défaut) de la session courante ;
   - `list_sessions` avec `{"linked": true}` et une `limit` d'au moins 200
     (la limite par défaut est 20 : la description de `limit` dans le schéma de
     l'outil) rend la famille ;
   - **bloque** une ligne non archivée qui est :
     - **descendante** : son `startedBy` vaut le `sessionId` courant, ou celui
       d'une ligne déjà retenue comme descendante, de proche en proche ;
     - ou qui **partage le worktree** de la session courante : son `cwd` est
       égal au `worktreePath` (ou `cwd`) courant, à la casse et aux
       séparateurs près ;
   - **ne bloque pas** toute autre ligne de la famille (la mère, les sœurs et
     leurs descendantes qui ont leur propre worktree). Le récap les nomme sur
     une ligne informative, « famille liée, non emportée par l'archivage :
     … », avec un lien par session ;
   - un appel `get_session` ou `list_sessions` en échec, ou une réponse
     illisible, **bloque**, comme aujourd'hui pour `list_sessions` (l'état n'a
     pas été lu). L'outil absent reste le cas « outil absent ».

   Le motif écrit dans la puce (l'archivage emporterait la session « avec son
   worktree sans qu'aucun volet ait lu son état ») reste, et vaut désormais
   pour les seules lignes bloquantes. La locution `linked: true` reste dans la
   puce, puisque c'est toujours l'appel qui rend la famille.
3. **Rien d'autre** dans `cloture.md`. Les autres blocages (volets 1 et 2,
   fichiers ignorés) et l'appel d'archivage ne changent pas.

### P2 — `__tests__/cloture-coherence.test.js`

- La constante `CHARGEMENT_TASKSTOP` (repère :
  `grep -n "CHARGEMENT_TASKSTOP =" __tests__/cloture-coherence.test.js`) prend
  la nouvelle chaîne de P1.1. Le contrôle p4 qui la lit (un seul chargement,
  avant le volet 1) reste vrai sur la nouvelle chaîne.
- Les ancres existantes de p10 (`'linked: true'`, liste `BLOQUENT` et `REFLOW`)
  restent : P1.2 garde la locution.
- Nouveaux contrôles, sur le modèle des p-contrôles existants (prédicat +
  mutation-témoin + ré-enroulement dans `REFLOW` pour toute ancre de plusieurs
  mots) — voir § Tests.

Porteurs futurs (contrôle 1) : `grep -l "cloture" specs/*.md` puis filtre
`^status: (todo|wip)` ne rend que `specs/skill-228.md`. Celui-ci touche
`commands/sdd-run-ticket.md` (processus orphelins), pas le prédicat des
sessions annexes : ce n'est pas un porteur du geste.

## Tests

Dans `__tests__/cloture-coherence.test.js`, nommés à la suite des contrôles
existants (le prochain numéro libre au codage) :

- **A1 — chargement** : la chaîne de chargement contient
  `mcp__ccd_session_mgmt__get_session`, une seule fois, dans l'unique
  `select:` du skill. Mutation-témoin : la retirer de la chaîne → rouge.
- **A2 — descendance** : la puce « sessions annexes » nomme `startedBy` et
  `sessionId`, et la locution « de proche en proche ». Mutation-témoin :
  retirer « de proche en proche » → rouge.
- **A3 — worktree partagé** : la même puce nomme `worktreePath` et le partage
  du worktree comme second cas bloquant. Mutation-témoin : retirer ce cas →
  rouge.
- **A4 — famille non bloquante** : la même puce dit que la mère et les sœurs
  **ne bloquent pas**, et porte la ligne informative
  « famille liée, non emportée par l'archivage ». Mutation-témoin : remplacer
  « ne bloque pas » par « bloque » → rouge.
- **A5 — échec bloquant** : la même puce garde qu'un appel en échec bloque,
  pour `get_session` comme pour `list_sessions`. Mutation-témoin : retirer
  `get_session` de cette phrase → rouge.
- **A6 — limite** : la même puce passe une `limit` à `list_sessions`.
  Mutation-témoin : la retirer → rouge.

Chaque ancre de plusieurs mots entre dans `REFLOW` (ré-enroulement à la
première espace : le contrôle reste vert).

Mutations-témoins rejouées au codage, chacune restaurée par un `Edit` inverse,
**jamais** par `git checkout`.

## Vérification

1. Dans le worktree de l'implémenteur (`claude-config`, hors arborescence) :
   `npm install`, préalable explicite (`CLAUDE.md` global, § Environnement de
   test), puis `npm test`. Toute la suite est verte, y compris
   `cloture-coherence` et `commands-shape-coherence`.
2. Relecture de la puce réécrite contre le scénario du § Symptôme, avec les
   lignes réelles d'un `list_sessions` : la mère (`startedBy` absent) et deux
   sœurs (`startedBy` = la mère) ne bloquent pas ; une conversation lancée par
   la session courante (`startedBy` = son `sessionId`) bloque.
3. **À vérifier au déploiement, par l'utilisateur, dans l'app** : `/cloture`
   dans une voie lancée par `/go`, récap propre, archive la conversation même
   quand la conversation du plan et des voies sœurs sont ouvertes. `/cloture`
   dans la conversation du plan, avec des voies encore ouvertes, refuse
   toujours. Ces deux constats ne peuvent pas se faire en test unitaire : les
   outils de session n'existent que dans l'app.

## Escalades (D10)

### E1 (finding 1) — le repli « ou `cwd` à défaut » rebloque une session sans worktree propre
→ Traitée par SKILL-275 (2026-12-04).

- **Registre de l'Étape 6.6** : finding 1, disposé `escaladé — E1`, sévérité
  `bloquant` (relecteur), axe 2.
- **Ce que la gate a trouvé.** La puce « sessions annexes » de
  `commands/cloture.md` (lignes 274-283 au commit relu `30e7142`) fait bloquer
  toute ligne de la famille dont le `cwd` égale « le `worktreePath` (ou `cwd`
  à défaut) » de la session courante. C'est la prescription de P1.2 de cette
  spec (« ou qui **partage le worktree** … : son `cwd` est égal au
  `worktreePath` (ou `cwd`) courant »). Or une session **sans** worktree
  propre n'emporte aucun dossier à l'archivage. SKILL-273, constat 5 :
  archiver une conversation liée sans `worktreePath` laisse intact le worktree
  de la mère qu'elle partageait. Le repli rebloque donc précisément sur une
  mère que l'archivage n'emporte pas. Cas concrets :
  - une voie lancée par `/go <voie> copie` (`context: "fork"`, sans
    `use_worktree`, `commands/go.md`) tourne dans le worktree de la
    conversation du plan, et sa fiche n'a pas de `worktreePath`. Son
    `/cloture` voit la mère, de même `cwd`, et refuse ;
  - une session lancée dans le checkout principal est bloquée par ses voisines
    de famille du même checkout, alors que l'archivage ne nettoie pas un
    checkout partagé.
- **Pourquoi l'implémenteur ne pouvait pas le corriger.** Le repli est écrit
  tel quel dans P1.2 et dans la Correction attendue. Le retirer change le
  *quoi* du prédicat, pas sa mise en œuvre.
- **Issues possibles, non tranchées.**
  - (a) Le cas « partage le worktree » ne s'applique que si la session
    courante **a** un `worktreePath`. Sans worktree propre, seule la
    descendance bloque.
  - (b) Garder le repli, mais exclure la mère et les sœurs du cas de partage :
    seule une descendante partageant le dossier bloquerait. C'est déjà couvert
    par le cas « descendante ».
  - (c) Laisser tel quel, et déclarer comme limite qu'une voie `copie` ou une
    session du checkout principal s'archive à la main.
- **Diagnostic de méthode** : la cause est une clause fausse de la spec.
  Contrôle **3** (« énumérer les branches et les régimes du mécanisme
  touché ») : la maturation n'a énuméré que le régime « session avec worktree
  propre ». Elle n'a pas déroulé celui des sessions sans worktree, alors que
  SKILL-273 (variante `copie`, constat 5) en fournissait le cas.
- **Arbitrage** (utilisateur, 2026-12-04) : option (a). Le partage de dossier
  ne bloque que si la session courante a son propre `worktreePath`. Traité par
  SKILL-275.
