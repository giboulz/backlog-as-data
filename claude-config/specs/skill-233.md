---
id: SKILL-233
title: send : pipeline unique par send.mjs, flow.json obligatoire, repli en prose supprimé
type: ticket
status: shipped
priority: must
kind: feature
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-11-19
---

# SKILL-233

## Problème

`/send` a deux implémentations du même pipeline. Quand le projet porte un
`.claude/flow.json`, `commands/send.md` délègue tout à `tools/flow/send.mjs` ;
sinon, il joue un pipeline en prose (install, tests de cohérence, commit, rebase,
rejeu des tests, fast-forward, hooks `merge` et `ship`, push). Les deux doivent
rester cohérents, et `commands/sdd-run-ticket.md` porte en miroir trois chemins
pour vérifier et intégrer (manuel, `send` délégué, `send` + `verify`), avec leurs
tables de codes de sortie (Étapes 6.6.6 et 6.7).

Arbitré avec l'utilisateur le 2026-11-19 (revue du workflow SDD, proposition 1b) :
un seul pipeline, celui du script. `flow.json` devient obligatoire pour `/send` ;
le repli en prose est supprimé de `send.md`, et les branches correspondantes de
`sdd-run-ticket.md` avec lui.

À constater à la maturation, non mesuré à l'ouverture : quels projets utilisent
`/send` sans `flow.json` — c'est ce nombre qui fixe l'effort de migration.

## Décision

**D1 — Un seul pipeline : `tools/flow/send.mjs`.** `/send` lance toujours le
script ; le pipeline en prose de `commands/send.md` (Étapes 0, 2 à 5 et le bloc de
commit de l'Étape 1) est supprimé. `send.md` garde : les prérequis, la composition
du message de commit (Étape 1 hors son bloc `git add -A` / `git commit`), la règle
de `<chemin_main>`, le lancement du script et la conduite par code, l'Étape 6, et
des Règles strictes élaguées.

**D2 — `flow.json` absent = refus outillé, pas repli.** Le code `10`
(`DECLINE`, `send.mjs:324-331`) cesse d'être une délégation déclinée : `/send`
s'arrête en relayant un message du script qui nomme le fichier à créer et son
contenu minimal, `{"send": true}` (seule clé requise : `lireSend`,
`tools/flow/config.mjs:185-191`). Le nom du code et son libellé dans
`EXIT_CODES` changent en conséquence (« flow.json absent ou sans `send` »).

**D3 — Constat d'entrée sans effet de bord.** `send.mjs --check-config` lit la
config du checkout principal et sort `0` si `send` vaut `true`, `10` sinon, `2`
sur `FlowConfigError` — rien d'autre n'est joué. Le drapeau est traité **avant**
les gardes de branche de l'étape 1 de `send.mjs` (« branche = main → 2 ») : son
site d'appel nominal est le checkout principal lui-même, sur `main` — en
cross-repo vers `claude-config`, c'est `$HOME/.claude`. Hors dépôt git, ou sans
entrée `refs/heads/main` dans `git worktree list` (`mainWorktree`,
`send.mjs:193-202`), il sort `2`. `/sdd-run-ticket` et `/sdd-run-lot`
l'appellent avant toute mutation (§ Portée, points 4 et 4 bis) : un dépôt sans
`flow.json` s'arrête avant le statut `wip` ou la maturation, pas après.

**D2 bis — Le `flow.json` se commite sur `main`.** `send.mjs` lit la config dans
le checkout principal, jamais dans la branche (`send.mjs:13-16`, `322-331`) : un
`flow.json` ajouté dans un worktree ne débloque pas `/send`. Le message du code
`10` le dit et donne les commandes exactes (création du fichier dans le
checkout principal, `git add`, `git commit --only`), à jouer sur `main`.

**D4 — Dépôt sans `package.json`.** Trois dépôts qui ont une `.claude/deploy.md`
n'ont pas de `package.json` (constat ci-dessous). Rendre le script obligatoire ne
doit pas leur imposer `npm` : sans `package.json` dans le worktree, `send.mjs`
saute le préflight `npm install` (`send.mjs:352-360`) et la cohérence (aucun
fichier de cohérence n'y est de toute façon exécutable), et le dit sur une ligne.

**D5 — `/sdd-run-ticket` : un seul chemin d'intégration.** L'Étape 6.7 lance
toujours `send.mjs` (le chemin « `/send` délégué » de SKILL-184, élargi). Le
`--reverify` reçoit, dans l'ordre : les entrées de `verify` si `flow.json` en
porte (SKILL-185, inchangé) ; sinon chaque commande de vérification de
l'Étape 6.6.6 quand toutes sont des scripts npm (prédicat SKILL-184, inchangé).
Hors de ces deux cas — une commande de 6.6.6 qui n'est pas un script npm, et pas
de `verify` (cas nominal d'un dépôt sans `package.json` : `verify` n'accepte que
des scripts npm, `config.mjs:199-212`) — `send.mjs` est lancé **sans**
`--reverify` ni `--verified-sha` : le cycle s'intègre, et ces commandes ne sont
**pas** rejouées après le rebase. **Limite déclarée**, tranchée par
l'utilisateur le 2026-11-19 contre l'anomalie (impasse pour ces dépôts) et
contre l'élargissement de `verify` à des commandes quelconques (autre ticket) ;
le rapport de l'Étape 7 nomme les commandes non rejouées. Le chemin
« manuel » (commandes de `send.md` une par une, et la sous-section « constat
APRÈS le rebase » qui s'y intercale) est supprimé, de même que toute branche
« `10` → chemin actuel ». **Sans SHA vérifié** — dosage `none` (SKILL-191,
`sdd-run-ticket.md` Étape 6.2), qui va à 6.7 sans constat de 6.6.6 —, `send.mjs`
est lancé **sans** `--reverify` ni `--verified-sha` (le script refuse l'un sans
l'autre, `send.mjs:151-152`) : sa propre cohérence après rebase est alors le seul
rejeu, exactement comme l'Étape 3.5 de `send.md` aujourd'hui pour ce dosage.

Numéros de ligne de ce ticket : relevés le 2026-11-19, avant les autres tickets
du lot (SKILL-234, 235, 236 touchent les mêmes fichiers) ; l'ancre qui fait foi
est le titre de section ou la locution citée.

**D6 — `/deploy` n'est pas touché.** `commands/deploy.md` § Étape 0.2 garde son
propre repli « `flow.json` absent → Étape 0.4 » : ce ticket ne parle que de `/send`.

Constat qui fixe l'effort de migration, rejouable par
`for d in C:/Users/gibou/*/ D:/*/; do [ -f "$d.claude/deploy.md" ] && echo "$d flow:$( [ -f "$d.claude/flow.json" ] && echo oui || echo non ) pkg:$( [ -f "${d}package.json" ] && echo oui || echo non )"; done`
(état au 2026-11-19) : six dépôts avec `deploy.md` et sans `flow.json` —
`claude-config` (ce dépôt), `backlog-cli`, `pathexilemarket` (avec
`package.json`), `SlideConnect`, `compAM`, `knowledge` (sans `package.json`) ;
deux avec `flow.json` portant `"send": true` — `D:/whereismycard`,
`D:/personal-hub`.

## Portée

1. **`tools/flow/send.mjs`** — D2 (message du code `10`, libellé dans
   `EXIT_CODES`), D3 (drapeau `--check-config`, ajouté à `FLAGS` l.114 et à
   l'usage l.278 ; incompatible avec `--message`/`--reverify`/`--verified-sha`,
   refus `2` sinon), D4 (absence de `package.json` constatée par
   `fs.existsSync(path.join(cwd, 'package.json'))`). Les commentaires d'en-tête
   qui décrivent le code `10` comme une délégation déclinée (`send.mjs` l.1-40,
   `config.mjs` l.24-33) sont réécrits, ainsi que le message de `lireSend`
   (`config.mjs:188`, « retirer la clé pour décliner ») : retirer la clé ne
   décline plus, elle fait refuser.
2. **`commands/send.md`** — D1 : la section `## Délégation \`flow.json\`` devient
   le corps du skill (lancement du script, toujours) ; suppression des Étapes 0,
   2 (sauf la règle de `<chemin_main>`, qui reste où le lancement la lit), 3,
   3.5, 4, 4.5, 4.6, 4.7, 5 et du bloc de commit de l'Étape 1 ; conduite par
   code : `10` → arrêt avec le message du script relayé tel quel (plus d'Étape 0) ;
   Règles strictes : retrait des exceptions qui ne visent que des étapes
   supprimées (l.578-617 aujourd'hui : exception push 4.6, tests limités 0/3.5,
   « Troisième exception : le code `10` », liste des étapes décisives) ; le ⚠️ de
   l'Étape 6 (l.567-575) n'énumère plus que les arrêts restants. Les renvois
   d'autres skills vers une étape supprimée de `send.md` sont réécrits sur le
   comportement du script — constat :
   `grep -rn "/send Étape\|send.md\`, § Étape\|send.md, Étape" commands steps prompts docs`
   (au 2026-11-19 : `commands/deploy.md:93`, « voir /send Étape 4.6 »).
3. **`.claude/flow.json` de ce dépôt** — créé, `{"send": true}`. Sans lui, le
   prochain `/send` de `claude-config` — y compris celui de la passe qui livre
   les tickets suivants — s'arrête sur D2. Aucune clé `verify` : la vérification
   de 6.6.6 reste celle du `CLAUDE.md` (`npm test`, script `test` : le prédicat
   SKILL-184 de D5 tient).
4. **`commands/sdd-run-ticket.md`** —
   - D3 : le constat `send.mjs --check-config` sur le checkout principal de
     `<racine_cible>`, en **anomalie** (STOP, rien muté) sur un code non nul, à
     l'Étape 1 après la résolution (avant l'Étape 5.5, qui pose `wip`) ;
   - D5 : Étape 6.7 réduite au lancement de `send.mjs` et à sa conduite par
     code (l.1630-1778 aujourd'hui) ; suppression du chemin manuel, de la
     sous-section « constat APRÈS le rebase » en tant que commandes jouées à la
     main (le constat est le `--reverify` du script), et des « `10` → chemin
     actuel » ; `<sha_final>` = ligne `SHA_FINAL` du script, toujours ;
   - Étape 6.6.6 : la branche « fichier absent » de « `10` (pas de clé verify),
     ou fichier absent → les trois branches » perd son second membre (le fichier
     est désormais garanti par D3) ; les trois branches manuelles restent, pour
     `verify` absent ;
   - Étape 6.2 (l.899-905) : la phrase « Sans flow.json, le dosage none reste
     tel quel » est retirée (cas devenu impossible) ;
   - l.223/226 (table de ciblage `cd` : « commandes que /send prescrit et que
     6.7 exécute pour lui ») et l.1977 (fins de tour) : réécrits ou retirés selon
     qu'ils visent le chemin supprimé.
   La taille du fichier ne doit pas dépasser `PLAFOND_SKILL`
   (`__tests__/skill-size-ceiling-coherence.test.js:813`) ; le geste est net
   négatif attendu, et le plafond n'est pas rehaussé.
4 bis. **`commands/sdd-run-lot.md`** § Étape 0 — une précondition de plus :
   `send.mjs --check-config` sur le checkout principal du dépôt cible, en
   anomalie sur un code non nul, avant le premier maillon : sans elle, une
   maturation commitée sur une branche (Étape 2, point 5) serait refusée à son
   `/send` et laissée hors de `main`.
5. **`tools/sdd/points-d-arret.json`** — les entrées dont la locution vivait dans
   une section supprimée de `send.md` ou de 6.7 sont retirées ; celles des
   sections restantes, recalées (gardé par
   `__tests__/points-d-arret-coherence.test.js`, T6/T7).
6. **Tests qui ancrent la prose supprimée** (constat :
   `git grep -l -e "send.md" -e "Étape 6.7" -- __tests__`) — réécrits pour la
   prose qui reste, ou retirés quand leur seul objet était une étape supprimée :
   `flow-send-wiring-coherence`, `flow-verify-wiring-coherence`,
   `send-commit-message-coherence` (garde de l'Étape 1, qui reste),
   `send-empty-selection-coherence`, `send-ff-retry-coherence`,
   `rebase-regen-coherence`, `sdd-push-wiring-coherence`,
   `shell-step-isolation-coherence`, `flow-backlog-hook-coherence` (parité
   `parseShipIds` avec le `sed` des Étapes 4.5/4.6 : la référence devient le seul
   code), `hook-spec-path-coherence` (blocs `hook merge`/`hook ship` de
   `send.md` : retirés de `BLOCS`, le compte « exactement N blocs » suit),
   `test-selection-coherence`, `sha-final-timing-coherence`,
   `corrector-full-suite-coherence`, et ceux qui ancrent la prose de 6.7 :
   `commands-shape-coherence` (K1, « Étape 6.7 : chaque commande porte son
   propre cd »), `escalation-wiring-coherence`, `assertion-fenetre-coherence`
   (registre d'extraits figés), `session-boundary-coherence` et
   `__tests__/helpers/prompt-blocks.js`. Cette liste n'est **pas close** : le
   constat qui fait foi est `npm test` après la réécriture, et chaque test rougi
   hors liste est nommé au rapport avec son geste. Chaque retrait d'assertion
   est nommé dans le rapport de l'implémenteur, avec ce qui garde désormais le
   comportement (le test de code de `send.mjs` correspondant).
7. **Bandeaux de supersession** — sur les sections des specs livrées dont la
   décision est renversée : SKILL-184 (« Hors prédicat, chemin actuel
   inchangé », code `10` → chemin actuel) et SKILL-183/SKILL-191 là où elles
   posent le repli en prose de `/send` ; liste constatée par
   `grep -ln "chemin actuel\|délégation déclinée\|repli" specs/skill-18[3-9].md specs/skill-19[0-9].md`
   au moment d'implémenter.

## Hors-scope

- **Les cinq autres dépôts sans `flow.json`** (`backlog-cli`, `pathexilemarket`,
  `SlideConnect`, `compAM`, `knowledge`) : ce ticket ne commite pas hors de
  `claude-config`. Leur migration est le geste que le message de D2 nomme, fait
  au premier `/send` refusé — un commit direct de `{"send": true}` sur le `main`
  de chaque dépôt (D2 bis) ; coût accepté par l'utilisateur le 2026-11-19.
- `/deploy` et son repli (D6) ; `/fastship` (aucun lien au pipeline de `/send` :
  `grep -n "send\|flow.json\|rebase\|hook" commands/fastship.md` est vide).
- Rendre `verify` obligatoire, ou lui faire accepter des commandes quelconques
  (non-scripts npm) : D5 déclare la limite à la place ; un ticket à part s'il
  faut rétablir le rejeu après rebase des dépôts sans `package.json`.

## Tests

Fichier existant par sujet : `__tests__/flow-send-coherence.test.js`.

- **D2** : `flow.json` absent du checkout principal → code `10`, stderr contient
  `{"send": true}` et `.claude/flow.json`, rien joué ni muté (le cas l.419-425
  est mis à jour, pas dupliqué) ; `flow.json` présent sans `send` → même issue.
- **D3** : `--check-config` → `0` avec `{"send": true}` ; `10` sans fichier ;
  `10` avec `{"verify": ["test"]}` seul ; `2` sur un JSON invalide ; `2` combiné à
  `--message` ; dans les trois cas, aucun appel git hors lecture, aucun
  `npm install` (stub `deps` qui échoue s'il est appelé). **Lancé depuis le
  checkout principal sur `main`** → `0` (site d'appel nominal ;
  mutation-témoin : déplacer le traitement du drapeau après les gardes de
  branche fait rougir ce cas) ; hors dépôt git → `2` ; dépôt sans branche
  `main` → `2`.
- **D2 bis** : le stderr du code `10` contient `git commit --only` et nomme le
  checkout principal ; un `flow.json` présent dans le worktree seulement →
  toujours `10`.
- **Dosage `none`** : `sdd-run-ticket.md` § Étape 6.7 nomme le lancement sans
  `--reverify` quand aucun SHA n'a été vérifié.
- **D4** : worktree sans `package.json` → pas d'appel `npm install`, pas de
  `npm test`, une ligne de stdout le dit, et le pipeline continue jusqu'au
  fast-forward (code `0` sur un dépôt temporaire) ; mutation-témoin : rétablir
  l'appel inconditionnel à `npm install` fait rougir ce cas.
- **`commands/send.md`** (dans `flow-send-wiring-coherence`) : le skill ne
  contient plus de titre `## Étape 0`, `## Étape 3`, `## Étape 3.5`,
  `## Étape 4` ; la conduite du code `10` est un arrêt (pas « l'Étape 0 ») ;
  aucune occurrence de `git rebase` ni de `merge --ff-only` hors citation.
- **`commands/sdd-run-ticket.md`** (dans `flow-send-wiring-coherence`) :
  l'Étape 1 contient `--check-config` et une anomalie ; l'Étape 6.7 ne contient
  plus « chemin actuel » ni « une par une » ; elle contient le cas « ni `verify`
  ni tous scripts npm » comme un lancement sans `--reverify`, avec les
  commandes non rejouées nommées à l'Étape 7 ; la taille reste ≤ `PLAFOND_SKILL` (test
  existant S2).
- **Dépôt** : `.claude/flow.json` existe, est suivi par git
  (`git ls-files .claude/flow.json`) et `readFlowConfig` le lit avec
  `send === true` (test ajouté à `flow-config-coherence`).

## Vérification

```bash
npx vitest run flow-send flow-verify flow-config points-d-arret skill-size-ceiling
npm test
```

Le `--check-config` réel ne se rejoue **qu'après intégration** : avant, le
`flow.json` du ticket n'existe que sur sa branche, et le script lit `main`
(D2 bis) — un `10` constaté depuis le worktree avant `/send` est attendu, pas un
échec. Après intégration, depuis `$HOME/.claude` :
`node tools/flow/send.mjs --check-config; echo "exit=$?"` rend `exit=0`.

## Challenge

Maturation du 2026-11-19, dosage cas 2 (archi · sceptique), objections
fusionnées pour le lot SKILL-233 à 236 ; numéros propres à ce ticket.

1. **Dépôts dont la vérification n'est pas npm** (D4 + D5 : impasse en
   anomalie, `verify` n'acceptant que des scripts npm) — révisée : lancement sans
   `--reverify`, limite déclarée. **Tranchée par l'utilisateur** (option b,
   contre l'anomalie et contre l'élargissement de `verify`).
2. **Migration des cinq autres dépôts** (« un aller-retour » faux : le
   `flow.json` d'un worktree ne débloque rien) — révisée : D2 bis, commit direct
   sur `main`, commandes dans le message. **Tranchée par l'utilisateur**
   (coût accepté).
3. `--check-config` derrière la garde « branche = main » rendrait `2` au site
   d'appel nominal — révisée (D3, test depuis `main`, mutation-témoin). Préco non
   contestée.
4. Vérification `--check-config` non rejouable avant intégration — révisée.
   Préco non contestée.
5. Dosage `none` sans SHA vérifié, incompatible avec `--reverify` obligatoire —
   révisée (lancement sans `--reverify`). Préco non contestée.
6. Message de `lireSend` (« retirer la clé pour décliner ») devenu faux —
   révisée (Portée 1). Préco non contestée.
7. Tests omis de la Portée 6 (`commands-shape` K1, `escalation-wiring`,
   `assertion-fenetre`, `session-boundary`, `prompt-blocks`) — révisée, liste
   déclarée non close. Préco non contestée.
8. `--check-config` hors dépôt git / sans branche `main` non testé — révisée.
   Préco non contestée.
9. `/sdd-run-lot` lance `/send` dès son Étape 2 sans constat d'entrée —
   révisée (Portée 4 bis). Préco non contestée.
10. Renvoi de `commands/deploy.md:93` vers une étape supprimée — révisée
    (Portée 2). Préco non contestée.
11. Plafond de `sdd-run-ticket.md` sans marge, modifié par quatre tickets —
    défendue : chaque ticket est net négatif sur son diff, et S2 le garde sans
    rehausse permise. Préco non contestée.
12. Numéros de ligne relevés avant les autres tickets du lot — révisée (note
    de datation, l'ancre est la locution). Préco non contestée.
13. Trois définitions du « checkout principal » dans le lot — défendue pour ce
    ticket : `send.mjs` garde l'entrée `refs/heads/main`, exigée par son
    fast-forward ; SKILL-234 et 235 partagent l'autre. Préco non contestée.

Puis, constat manuel : `grep -c "^## Étape" commands/send.md` rend le nombre
d'étapes restantes (1 et 6), et `tr -d '\r' < commands/sdd-run-ticket.md | wc -c`
est ≤ 120569.
