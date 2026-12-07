---
id: SKILL-159
title: /sdd-run-ticket : un refus d'isolation du harnais laisse le ticket en wip sans agent
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: high
  review: light
  matured: 2026-09-28
---

# SKILL-159

## Problème

Constaté deux fois dans whereismycard, sur des lancements `/sdd-run-ticket` en mode `same-repo` : le 2026-09-27 (DECK-VIEW-32) et le 2026-09-28 (DECK-PAGE-03, 3ᵉ cycle d’une passe `/sdd-run-lot` dont les deux premiers avaient réussi dans la même session).

L’appel `Agent` avec `isolation: "worktree"` est refusé par le harnais : « Refusing to use <worktree> as an isolation worktree: the protected checkout <main> has git metadata that could not be resolved, so its git identity could not be verified ». Le dépôt est pourtant sain : `git rev-parse --git-dir` rend `.git`, arbre propre, aucun `.lock`, aucune entrée `.git/worktrees/*` au `gitdir` cassé ; `extensions.worktreeConfig = true` ; 55 worktrees. Le harnais crée malgré tout le worktree et le laisse `locked` (`agent-a2a2ba47b439e373f`, `agent-a84e5281bfe36b11d`).

Effet de bord : l’Étape 5.5 (`hook start` + commit scopé sur main) s’exécute **avant** le spawn de l’Étape 6. Le refus laisse donc le ticket `wip` sur main **sans agent**, et `/sdd-run-lot` (refus harnais = arrêt sans question, pas de rejeu) s’arrête sur un `wip` orphelin que la ligne de reprise exclut.

Options discutées le 2026-09-28 (non arbitrées) :
- (a) rollback compensatoire : si le spawn échoue, remettre le ticket en `todo` par l’outil et le dire — préco ;
- (b) inverser 5.5 et 6 : casse la garantie « le worktree forké de main voit le ticket en wip » ;
- en sus, question ouverte : `/sdd-run-lot` rejoue-t-il **une fois** un refus harnais (les deux occurrences ressemblent à un transitoire) ? Contredit aujourd’hui « aucun rejeu automatique ».

Cause racine du refus non établie (concurrence sur `.git` d’une session voisine ? lecture de `extensions.worktreeConfig` par le harnais ?). Trace : candidat mémoire `candidate-isolation-worktree-refusee-metadonnees-git` (n=2).

## Décision

Arbitré par l'utilisateur le 2026-09-28, à la maturation ; révisé le même jour
par l'arbitrage du challenge (§ Challenge).

**D1 — Rollback compensatoire (option (a)), conditionné à ce que l'Étape 5.5 a
réellement posé.** Quand l'outil `Agent` **refuse** l'appel de l'Étape 6 de
`/sdd-run-ticket` — aucun agent lancé ; cas fondateur : « Refusing to use
<worktree> as an isolation worktree … could not be verified » —,
l'orchestrateur défait ce que son Étape 5.5 a posé, et **seulement** cela :

- le rollback n'a lieu que si le statut lu à l'**Étape 1.5** était `todo` —
  c'est le seul cas où `hook start` a posé `wip` (le hook ne transite que depuis
  `todo` : `planTransitions`, `backlog-cli/lib/backlog/hook.ts`, constatable par
  `grep -n "todo" lib/backlog/hook.ts` dans `backlog-cli`). Un ticket déjà `wip`
  à l'Étape 1.5, relancé sur confirmation, n'est **pas** touché : un agent d'une
  session voisine y travaille peut-être ;
- le geste : `set <ID> status=todo` **par l'outil**, dans le checkout `main` du
  repo cible, puis un commit **scopé** (`--only`, mêmes chemins que le commit
  `start`) sous le sujet `chore(backlog): unstart <ID>`. Constaté dans le code
  de l'outil (`backlog-cli`, `lib/backlog/set-fields.ts`, condition
  `isExecAllowed` : `grep -n "isExecAllowed" lib/backlog/set-fields.ts`) :
  `set status=todo` depuis `wip` **conserve** le triplet `exec` — seule une
  dématuration le retire ;
- l'arrêt : un **STOP** (item 4 de la liste fermée des fins de tour). Son
  message suit ce qui s'est **réellement** passé : « revenu en `todo` » si `set`
  sort en 0 et que le commit a eu lieu ; « rollback non fait » avec la sortie de
  `set` sinon (outil absent, id introuvable — un projet sans backlog, un id
  legacy) ; « rollback sans objet » quand le ticket était déjà `wip` à
  l'Étape 1.5.

**D2 — L'ordre 5.5 → 6 ne bouge pas (option (b) écartée).** Inverser casserait
la garantie écrite en tête de l'Étape 5.5 : le worktree forké de `main` voit
déjà le ticket en `wip`, et le `merge` de `/send` a un `wip` à promouvoir.

> ⚠️ **Supersédé par SKILL-162** : la cause racine, que ce D3 disait non établie, l'est désormais — un refus transitoire se rejoue après une pause, deux fois au plus (`specs/skill-162.md`).

**D3 — Aucun rejeu automatique, ni dans `/sdd-run-ticket` ni dans
`/sdd-run-lot`.** La cause racine du refus n'est pas établie (§ Problème) : un
rejeu serait un pari sur un transitoire. Aujourd'hui le `wip` orphelin fait pis
qu'être exclu de la ligne de reprise : la relance `/sdd-run-lot` s'arrête dessus
en **anomalie** dès son Étape 0 (`commands/sdd-run-lot.md`, table des régimes :
`wip` → anomalie). Avec D1, le ticket redevient `todo` : il entre dans la ligne
de reprise (`<IDS_RESTANTS>` = les `maturing`/`todo`), et la relance **en
même repo** est correcte par construction. En **cross-repo**, elle ne l'est
qu'après le geste utilisateur de D5.

**D4 — Le worktree que laisse le harnais est nommé, jamais nettoyé, et nommé
depuis le message du refus.** Le harnais crée le worktree malgré le refus et le
laisse `locked` (§ Problème). Son chemin est **celui que cite le message de
refus** (« Refusing to use <worktree> ») — jamais une entrée `locked` lue dans
`git worktree list` : le harnais pose le même verrou sur les worktrees des
agents **vivants** des sessions voisines, et nommer l'un d'eux enverrait
l'utilisateur détruire un travail en cours. Si le message ne cite aucun chemin,
le STOP le dit et n'en devine aucun. Le nettoyer toucherait l'état git de
`main` hors des chemins de backlog, ce que le régime du checkout live interdit ;
`/worktree-clean` reste l'outil de l'utilisateur.

**D5 — Cross-repo : le worktree et la branche montés à l'Étape 5.7 sont nommés
dans le STOP.** Ils survivent au rollback, et la relance les refuse
(`steps/cross-repo.md`, garde `worktreePathFree: false` → REFUS ; `branchFree`
de même : `grep -n "worktreePathFree\|branchFree" steps/cross-repo.md`). Le
STOP les nomme, avec le geste utilisateur qui les libère — sans le jouer :
l'orchestrateur ne démonte rien.

**D6 — Le régime « checkout live » gagne une troisième écriture permise.** Le
commit `unstart` est une écriture de l'orchestrateur dans `main`, au même titre
que le commit `start` : chirurgicale (`--only`), artefacts de backlog seuls, par
l'orchestrateur et jamais par un agent. Les deux passages qui énumèrent
aujourd'hui les écritures permises dans un checkout live l'admettent
explicitement (§ Portée, point 3).

## Portée

Dépôt : `claude-config` (`$HOME/.claude`).

1. **`commands/sdd-run-ticket.md`, § Étape 6** — un paragraphe neuf, **après**
   les deux blocs `Agent({…})` et **avant** « Puis **attends sa notification de
   fin** », qui prescrit D1, D3, D4 et D5 pour les **deux** modes (le refus
   porte sur l'appel `Agent`, pas sur `isolation`, même si c'est `isolation` qui
   l'a déclenché deux fois). Ses bornes sont matérialisées par une paire de
   marqueurs HTML `<!-- REFUS-AGENT -->` … `<!-- /REFUS-AGENT -->`, qui servent
   d'ancres au test. Il porte :
   - le prédicat : l'outil `Agent` **refuse** l'appel (message du harnais, aucun
     agent lancé) — distinct d'un agent lancé qui échoue ensuite, régi par
     l'Étape 6.1 ; le paragraphe le dit ;
   - la condition de D1 (statut `todo` à l'Étape 1.5) ;
   - la commande de rollback, sur le modèle de celle de l'Étape 5.5 : même
     calcul de `MAIN` par `git -C "<racine_cible>" worktree list --porcelain`,
     même garde `[ -f "$TOOL" ]`, même `PATHS` (`backlog.json`, la spec du
     ticket en minuscules, `specs/backlog.md` s'il existe), `add` puis
     `commit -q --only -m "chore(backlog): unstart <TICKET-ID>"`, avec
     `node "$TOOL" set "<TICKET-ID>" status=todo` à la place de
     `hook start` ; ⛔ jamais de dollar suivi d'un chiffre (même interdit que
     l'Étape 5.5) ;
   - les trois messages de STOP de D1, le chemin cité par le refus (D4), et en
     cross-repo le worktree et la branche de l'Étape 5.7 (D5) ;
   - le rappel qu'on ne rejoue **pas** l'appel (D3).
2. **`commands/sdd-run-lot.md`, § Ce qui interrompt la passe**, puce « Un
   arrêt **sans question** » — la phrase « Un refus du lancement `Agent` par le
   harnais (« worktree could not be verified ») en est un : aucun rejeu
   automatique. » **garde** « aucun rejeu automatique » et devient précise sur
   deux points : elle vise le refus du lancement de **l'implémenteur**
   (`/sdd-run-ticket`, § Étape 6) — un refus aux Étapes 6.3, 6.5 ou 6.6.5
   laisse le ticket `wip` et reste l'anomalie qu'il est aujourd'hui — ; et le
   cycle a alors remis le ticket en `todo` s'il l'était au départ, de sorte
   qu'il figure dans la ligne de reprise.
3. **`commands/sdd-run-ticket.md`, écritures permises dans un checkout live**
   (D6) — deux passages, repérés par
   `grep -n "seules deux écritures\|Cette étape et le \`/send\` final" commands/sdd-run-ticket.md` :
   - § Règles strictes, puce « **Ne jamais écrire dans un checkout live.** » :
     « seules deux écritures y sont permises » devient trois, la troisième étant
     le commit `unstart` de l'Étape 6. ⚠️ La première ligne de cette puce et
     l'ancre de la puce suivante (« - **Exception au `--only` ») sont les bornes
     de `checkoutLiveBullet` dans `__tests__/desuivi-only-exception-coherence.test.js`,
     et le rappel « (`--only`) » y est asserté : les trois restent ;
   - § Étape 5.5, puce « Cette étape et le `/send` final y écrivent **par
     construction** » : elle nomme aussi le rollback de l'Étape 6.
4. **`tools/sdd/points-d-arret.json`** — une entrée par ligne neuve ou
   modifiée que le filet attrape dans `commands/sdd-run-ticket.md` et
   `commands/sdd-run-lot.md` (T6/T7/T8 de
   `__tests__/points-d-arret-coherence.test.js`). Le STOP de D1 est de nature
   **`anomalie`** (fait constaté contraire à une précondition : l'appel est
   refusé) ; les lignes qui ne font qu'en parler sont `mention`. Pour la puce
   de `sdd-run-lot.md` : la locution enregistrée aujourd'hui est
   « `Un arrêt **sans question**` », sur la **première** ligne de la puce
   (`grep -n "sans question" commands/sdd-run-lot.md`), et le filet n'attrape
   rien sur les lignes de la phrase du refus ; seules les lignes que la
   réécriture fait entrer dans le filet appellent une entrée neuve, et
   l'entrée existante ne change que si sa ligne change.
5. **`__tests__/skill-size-ceiling-coherence.test.js`, `PLAFOND_SKILL`** —
   rehaussé à la taille mesurée du fichier définitif (points 1 et 3 compris),
   **sans marge**, avec son paragraphe daté `Rehaussé le … (SKILL-159)` sur le
   modèle des précédents. Constat à la maturation : `commands/sdd-run-ticket.md`
   pèse **exactement** `PLAFOND_SKILL` (112033 octets LF, mesuré par
   `node -e "const fs=require('fs');console.log(Buffer.byteLength(fs.readFileSync('commands/sdd-run-ticket.md','utf8').replace(/\r\n/g,'\n')))"`)
   — tout ajout le franchit. La valeur à poser est celle que mesure
   l'implémenteur sur **son** fichier définitif, un autre ticket pouvant
   toucher ce fichier d'ici là. `commands/sdd-run-lot.md` n'a pas de plafond
   (`grep -n "sdd-run-lot" __tests__/skill-size-ceiling-coherence.test.js`
   ne rend rien).
6. **Nouveau fichier de test** `__tests__/agent-refusal-rollback-coherence.test.js`
   (§ Tests).

Non-régression : restent verts, sans retouche d'assertion,
`__tests__/sdd-turn-boundaries-coherence.test.js` (le STOP de D1 est l'item 4
déjà listé, la liste fermée ne change pas), `__tests__/sdd-run-lot-coherence.test.js`,
`__tests__/desuivi-only-exception-coherence.test.js` (bornes et rappel
préservés, point 3), et le reste de `__tests__/points-d-arret-coherence.test.js`
(T1 à T5, T9*). Seuls changent de donnée : `PLAFOND_SKILL` et le registre des
points d'arrêt.

## Hors-scope

- **La cause racine du refus** (§ Problème : concurrence sur `.git`,
  `extensions.worktreeConfig`…) — elle est côté harnais ; ce ticket rend le
  refus **inoffensif**, pas impossible.
- **Le nettoyage automatique** du worktree cité par le refus (D4), comme du
  worktree et de la branche de l'Étape 5.7 (D5) : nommés, jamais démontés.
- **Tout rejeu automatique** (D3).
- **Un refus à une autre étape** (Étape 6.3 relecteurs, 6.5 correcteur, 6.6.5
  écrivain d'escalade) : là le ticket est `wip` **avec** un travail commité, un
  rollback en `todo` serait faux. Non traité ici, et `sdd-run-lot.md` le dit
  (§ Portée, point 2).

## Tests

Nouveau fichier `__tests__/agent-refusal-rollback-coherence.test.js`, nommé
d'après son sujet. Chaque `it()` porte sa mutation-témoin en commentaire ; les
listes, locutions et ancres attendues sont déclarées **en dur dans le test**
(D3 du dépôt), jamais lues de la source. Le « paragraphe » est le texte entre
`<!-- REFUS-AGENT -->` et `<!-- /REFUS-AGENT -->` — toutes les assertions 2 à 6
portent sur ce seul extrait, jamais sur la section entière :

1. La paire de marqueurs existe **une** fois, dans la section `## Étape 6`, et
   **avant** « Puis **attends sa notification de fin** » — mutation : retirer un
   marqueur, ou déplacer le bloc après cette phrase → rouge.
2. L'extrait porte la ligne de commit exacte
   `commit -q --only -m "chore(backlog): unstart <TICKET-ID>"` (la ligne, pas
   le jeton `--only` seul, qu'un commentaire garderait) — mutation : retirer
   `--only` de cette ligne → rouge.
3. L'extrait porte `MAIN=$(git -C "<racine_cible>" worktree list` (la ligne
   d'affectation de `MAIN`, pas la seule présence de `-C`) — mutation : écrire
   `MAIN=$(git worktree list` → rouge.
4. L'extrait porte `set "<TICKET-ID>" status=todo`, la garde `[ -f "$TOOL" ]`,
   et un `PATHS` qui nomme `backlog.json` et la spec du ticket sans `specs/`
   entier — mutation : remplacer `PATHS` par `backlog.json specs/` → rouge.
5. L'extrait conditionne le rollback au statut `todo` de l'Étape 1.5, interdit
   le rejeu (motif déclaré, ex. `/ne rejoue pas|aucun rejeu/i`), nomme le chemin
   **cité par le message de refus** (motif déclaré, ex. `/cit[ée] par le
   (message de )?refus/i`) et exclut l'agent lancé puis en échec (renvoi à
   l'Étape 6.1) — mutation : retirer l'une de ces quatre clauses → rouge.
6. L'extrait nomme, pour le cross-repo, le worktree **et** la branche de
   l'Étape 5.7 — mutation : retirer « branche » → rouge.
7. `commands/sdd-run-lot.md`, § Ce qui interrompt la passe : la phrase du refus
   vise l'implémenteur (renvoi à l'Étape 6 de `/sdd-run-ticket`), dit que le
   ticket figure dans la ligne de reprise, **et** garde « aucun rejeu
   automatique » — mutation : retirer l'un des trois → rouge.
8. `commands/sdd-run-ticket.md`, puce « **Ne jamais écrire dans un checkout
   live.** » : elle nomme le commit `unstart` parmi les écritures permises, et
   ne dit plus « seules deux écritures » — mutation : rétablir « seules deux
   écritures » → rouge.
9. `tools/sdd/points-d-arret.json` porte, dans la section
   `## Étape 6 — Phase 1 : spawner l'implémenteur`, une entrée de nature
   `anomalie` dont la **locution**, déclarée en dur dans le test, est une
   sous-chaîne de l'extrait `REFUS-AGENT` — distincte de l'entrée `anomalie`
   déjà présente dans cette section (« → **stopper**, », `effort` hors
   énuméré) — mutation : passer la nature de **cette** entrée à `mention` →
   rouge.

`__tests__/skill-size-ceiling-coherence.test.js` : seule la constante et son
commentaire changent.

## Vérification

Depuis le worktree de l'implémenteur, après `npm install` (préalable explicite
dans ce dépôt, `CLAUDE.md` global § Environnement de test) :

```bash
npx vitest run __tests__/agent-refusal-rollback-coherence.test.js __tests__/points-d-arret-coherence.test.js __tests__/skill-size-ceiling-coherence.test.js __tests__/sdd-turn-boundaries-coherence.test.js __tests__/sdd-run-lot-coherence.test.js __tests__/desuivi-only-exception-coherence.test.js
npm test
```

**À vérifier à l'usage (utilisateur)** : au prochain refus réel du harnais sur
un ticket lancé depuis `todo`, le ticket ressort `todo` sur `main` avec un
commit `chore(backlog): unstart`, le STOP nomme le worktree cité par le refus,
et `/sdd-run-lot` met l'id dans sa ligne de reprise. Aucun moyen de provoquer le
refus depuis un test.

## Challenge

Challenge du 2026-09-28, cas 2 (lentilles archi et sceptique), arbitré par
l'utilisateur le même jour.

- **Rollback inconditionnel** (archi, sceptique) — un ticket déjà `wip` à
  l'Étape 1.5, relancé sur confirmation, aurait été forcé en `todo`. **Révisé** :
  D1 conditionne le rollback au statut `todo` lu à l'Étape 1.5 ; test 5.
- **Échec de `set` non traité** (archi) — le STOP aurait annoncé « revenu en
  `todo` » à tort. **Révisé** : D1 dérive le message du code de sortie de `set`.
- **« Seules deux écritures » dans le checkout live** (archi, sceptique) — le
  commit `unstart` contredisait § Règles strictes et l'Étape 5.5. **Révisé** :
  D6, § Portée point 3, test 8.
- **Relance cross-repo refusée** (archi, sceptique) — `worktreePathFree:false`
  refuse ; la clause de Hors-scope qui promettait le contraire était fausse.
  **Révisé** : D5, D3 borne la correction par construction au même repo ;
  test 6.
- **Worktree `locked` ambigu** (archi, sceptique) — plusieurs entrées `locked`
  coexistent, dont celles d'agents vivants. **Révisé** : D4 nomme le chemin
  cité par le message de refus, jamais un scan ; test 5.
- **Clause de registre fausse pour `sdd-run-lot.md`** (archi) — la locution
  enregistrée est sur la première ligne de la puce, pas sur la phrase du refus.
  **Révisé** : § Portée point 4, avec le moyen de le constater.
- **Refus aux Étapes 6.3/6.5/6.6.5 confondus** (sceptique) — la phrase de
  `sdd-run-lot.md` aurait promis la ligne de reprise pour un ticket resté
  `wip`. **Révisé** : § Portée point 2 la borne à l'implémenteur ; test 7.
- **D3 décrivait mal l'état actuel** (sceptique) — un `wip` orphelin est une
  anomalie qui arrête la relance, pas un signalement. **Révisé** : D3.
- **Tests non discriminants** (archi, sceptique) — `-C` et `--only` satisfaits
  par d'autres lignes, paragraphe sans bornes, entrée de registre non épinglée,
  `PATHS` et garde non contrôlés. **Révisé** : marqueurs `REFUS-AGENT`, tests 1
  à 4 et 9 visent des lignes exactes et une locution déclarée.
- **Plafond partagé avec SKILL-160** (archi, sceptique) — les deux tickets
  touchent `__tests__/skill-size-ceiling-coherence.test.js`. **Défendu** :
  constantes distinctes et éloignées (`PLAFOND_SKILL`, `PLAFOND_PROMPTS`),
  chacune mesurée par son implémenteur sur son propre fichier définitif
  (§ Portée point 5) ; un conflit de rebase éventuel est textuel, pas de valeur.
