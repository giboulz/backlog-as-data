---
id: SKILL-278
title: Une seule suite complète par ticket : l'implémenteur et le correcteur ne jouent que les tests liés à leur diff, la suite complète reste la re-vérification de send.mjs sous verrou
type: ticket
status: shipped
priority: must
kind: feature
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-12-05
---

# SKILL-278

## Problème

Sur un dépôt où plusieurs conversations déroulent `/sdd-run-ticket` en même temps,
la machine sature et la suite complète rougit sur des tests sans rapport avec le
diff. Constaté sur whereismycard le 2026-12-04 vers minuit : 6 `vitest run`
simultanés, dont 5 suites complètes, processeur à 99 % sur 16 fils, une suite
inscrite à 22:41 encore en cours à 23:59 (moyen : le registre
`%TEMP%\fetch-vitest-workers\*.json` de l'INFRA-121 du projet, et
`Get-CimInstance Win32_Process` filtré sur `vitest.mjs`). Le 2026-12-05 au matin,
le `test` de `/deploy` a duré 827 s puis 428 s sous la même charge (rapport de la
session « Stabiliser les tests instables »).

Ce n'est pas la conversation qui décide de lancer des suites : c'est le workflow.
Sur un dépôt dont le `flow.json` porte `verify`, un ticket en déclenche **au moins
trois** (moyen : lire les passages cités) :

1. l'implémenteur, étape 4 de sa « Discipline SDD » (`prompts/impl-same.md`,
   `prompts/impl-cross.md` : « les commandes de vérif du projet (typiquement
   `npm test` + `npm run typecheck`) »), relancée à chaque correction en cours de
   route ;
2. le correcteur de l'Étape 6.5, s'il y en a un (`commands/sdd-run-ticket.md`,
   « relance la suite complète » ; ligne `Suite complète :` de ses dispositions,
   SKILL-181) ;
3. l'Étape 6.6.6, `tools/flow/verify.mjs`, qui joue **toujours** la liste
   `verify` (« lance **toujours**, quelle que soit la ligne `Suite complète` du
   correcteur ») — whereismycard : `lint:ratchet`, `audit:dead:ratchet`,
   `typecheck`, `test` (moyen : `cat D:/whereismycard/.claude/flow.json`) ;
4. `tools/flow/send.mjs`, re-vérification après le rebase, **sous le verrou de
   `main`**, dès que le rebase change `HEAD`.

Seule la quatrième est une barrière : elle vérifie l'état qui atterrit sur `main`,
et elle est **déjà sérialisée** par le verrou (`tools/flow/verrou.mjs`). Les
autres la précèdent, sur un état qui ne sera pas celui de `main`.

Question laissée ouverte à l'analyse, tranchée par constat : **`send.mjs` ne
rejoue aucune suite quand le rebase n'a rien changé.** `dernierVerifie` est
initialisé à `--verified-sha` (`send.mjs`, `dernierVerifie = shaVerifie`) ;
`reverifier` rend `OK` sans rien jouer quand `HEAD === dernierVerifie` (`if (h !==
null && h === dernierVerifie) return OK`) ; un rebase sans effet ne change pas
`HEAD`. Aujourd'hui c'est sûr, parce que `--verified-sha` est un SHA qu'une suite
complète a vu vert (Étape 6.6.6). Si cette suite devient ciblée, ce n'est plus
vrai : ce ticket doit forcer la suite complète sous verrou.

## Décision

- **D0 — le checkout principal.** Partout dans ce ticket, c'est l'entrée
  `branch refs/heads/main` de `git worktree list --porcelain` — le critère de
  `mainWorktree` (`send.mjs`), qui est celui que `send.mjs` applique déjà pour lire
  la config. Jamais « la première entrée » : deux critères pour la même frontière
  feraient lire deux `flow.json` différents si le checkout principal n'est pas sur
  `main`.
- **D1 — activation par dépôt.** Une clé `verifyCible` dans `.claude/flow.json`
  du checkout principal : une chaîne, le **nom d'un script npm de la liste
  `verify`** qui est la suite de tests. Présente → mode « suite unique » ;
  absente → comportement actuel, à l'identique (SKILL-181, SKILL-185, SKILL-230).
  Refusée par `readFlowConfig` (`FlowConfigError`, donc code d'usage chez chaque
  appelant) si : pas une chaîne non vide, hors du jeu `SCRIPT_NAME_RE`, ou absente
  de `verify` (dont `verify` absent).
- **D2 — `verify.mjs` en mode suite unique : l'étape `verifyCible` est ciblée.**
  Il calcule la base `git merge-base main HEAD` dans `--cwd` et joue cette
  étape-là sous la forme `npm run <verifyCible> -- --changed <base>
  --passWithNoTests` ; les autres étapes de `verify` se jouent comme aujourd'hui.
  vitest compare déjà depuis le point de divergence (`git diff --name-only
  <since>...HEAD`, trois points — moyen : `grep -n "name-only" node_modules/vitest/dist/chunks/cli-api.*.js`
  dans `D:/whereismycard`) : passer le SHA du merge-base plutôt que `main` ne
  change pas la sélection, il rend la commande lisible dans le log et
  indépendante de ce détail. `merge-base` en échec → code d'usage, rien joué.
  Sortie `VERIFIED <sha>` inchangée, précédée d'une ligne `[flow] suite ciblée
  (--changed <base>) : la suite complète est jouée par send.mjs sous verrou.`
- **D3 — l'implémenteur et le correcteur vérifient sur la même sélection, avant
  leur commit.** `verify.mjs` refuse un arbre sale (exit 7) : il ne peut pas servir
  avant le commit, que la « Discipline SDD » place après la vérification. Dans les
  deux modes d'emploi, l'étape 4 dit donc : si le `.claude/flow.json` du checkout
  principal (D0) porte `verifyCible`, joue **toi-même**, dans le worktree, chaque
  script de sa liste `verify` par `npm run <script>`, sauf `verifyCible`, joué
  `npm run <verifyCible> -- --changed <merge-base main HEAD> --passWithNoTests` ;
  tous verts avant le commit. Sinon, les commandes du `CLAUDE.md`, comme
  aujourd'hui. La ligne `Suite complète :` du correcteur a sa variante : en mode
  suite unique, elle s'écrit `Vérification ciblée : <commandes> → <compte vert> sur
  <sha>`, et l'Étape 6.6.6 ne la lit pas (elle décide sur `verify.mjs`, comme
  aujourd'hui quand `verify` existe).
- **D4 — `send.mjs` en mode suite unique : une seule suite, complète, sous
  verrou, toujours.** Quand la config du checkout principal porte `verifyCible` :
  - la liste re-vérifiée est `--reverify` s'il est donné, **sinon la liste
    `verify` de la config** — un `/send` lancé à la main (ticket arrêté puis
    intégré hors cycle) joue donc lui aussi la suite complète ;
  - la re-vérification d'entrée (hors verrou) est **toujours sautée**, avec une
    ligne qui le dit ;
  - la première re-vérification sous verrou est **toujours jouée**, quel que soit
    `--verified-sha` et que le rebase ait changé `HEAD` ou non, liste complète,
    **sans `--changed`** ;
  - les tours suivants de la boucle gardent la règle actuelle (rejouée seulement
    si `HEAD` a changé).
  Le parseur est inchangé : `--verified-sha` reste exigé avec `--reverify` et
  garde son contrôle d'existence ; il ne décide plus du saut dans ce mode.
- **D5 — l'Étape 6.6.6 ne change pas de geste.** Elle lance toujours
  `verify.mjs`, ciblé en mode suite unique (D2) : son coût tombe, sa place reste.
  Le texte dit que `VERIFIED` atteste alors une vérification ciblée, et que la
  suite complète est celle de `send.mjs`.

## Portée

1. `tools/flow/config.mjs` — `KNOWN_KEYS` gagne `verifyCible` ; lecture et refus
   de D1 ; `readFlowConfig` rend `verifyCible: string | null`. Le commentaire de
   tête dit qui la lit (`verify.mjs`, `send.mjs`, les modes d'emploi) et le
   contrat du script : il accepte `--changed <sha>` et `--passWithNoTests`.
2. `tools/flow/steps.mjs` — `runSteps` gagne une option `args`, un objet
   `{ [nomEtape]: string[] }`, ajoutés après `--` au `npm run` de l'étape nommée ;
   absente → comportement actuel pour tous ses appelants. Les arguments ajoutés
   sont bornés à un jeu de caractères sûr (`spawnNpm` joint ses arguments en une
   chaîne de shell sous win32 ; un SHA hexadécimal et des drapeaux fixes le
   respectent).
3. `tools/flow/verify.mjs` — D2 : base, `args` pour l'étape ciblée, ligne
   `[flow]`, code d'usage sur `merge-base` en échec.
4. `tools/flow/send.mjs` — D4 : lecture de `verifyCible` dans `lireConfigMain`,
   liste re-vérifiée par défaut, saut forcé de la re-vérification d'entrée,
   première re-vérification sous verrou forcée. Commentaire de tête (étapes 7 et
   8) mis à jour.
5. `prompts/impl-same.md` et `prompts/impl-cross.md` — D3, étape 4, et la
   variante de la ligne `Suite complète :`. Quand cette ligne vit dans un bloc
   commun aux deux modes d'emploi (`COMMUN:tri-findings`, gardé identique), la
   variante est écrite **à l'identique** dans les deux.
6. `commands/sdd-run-ticket.md` — Étape 6.6.6 (D5) ; Étape 6.7 (en mode suite
   unique, la re-vérification de `send.mjs` est la **seule** suite complète du
   ticket, jouée même si le rebase ne change rien) ; le bloc d'appel du correcteur
   (« relance la suite complète », moyen : `grep -n "relance la suite complète"
   commands/sdd-run-ticket.md`) renvoie à son mode d'emploi pour le mode suite
   unique.
7. **Plafonds de taille** — `commands/sdd-run-ticket.md` et la somme de
   `prompts/*.md` sont exactement à leur plafond (`PLAFOND_SKILL`,
   `PLAFOND_PROMPTS` de `__tests__/skill-size-ceiling-coherence.test.js`, constaté
   le 2026-12-05 par le challenger : 104776 et 93113 octets LF). Ce ticket
   **relève ces deux plafonds** du nombre exact d'octets que ses ajouts y mettent,
   valeur constatée au codage, avec un commentaire qui nomme SKILL-278. Décision
   prise à la maturation (arbitrage du challenge, item 3) : pas d'escalade.
8. **Bandeaux de supersession** (convention de `commands/mature.md`, § Étape 5),
   une ligne en tête de chaque section supersédée, sans la réécrire : la section
   de `specs/skill-181.md` qui prescrit la suite complète au correcteur ; celle de
   `specs/skill-185.md` qui fait jouer la liste `verify` complète à l'Étape 6.6.6 ;
   `specs/skill-230.md` § 6 (saut de la re-vérification d'entrée quand `main` a
   avancé, saut quand `HEAD === --verified-sha`). Chacun : « En mode `verifyCible`
   (SKILL-278), supersédée : … ».
9. Tests (§ Tests) : `flow-config-coherence`, `flow-steps-coherence`,
   `flow-verify-coherence`, `flow-send-coherence`, et un fichier neuf nommé d'après
   son sujet, `__tests__/suite-unique-coherence.test.js`, pour la prose.

Gardes existantes que ce ticket peut faire rougir, à amender et non à
contourner (moyen : `grep -ln "Suite complète\|verified-sha\|VERIFIED\|tri-findings" __tests__`) :
`corrector-full-suite-coherence.test.js` (SKILL-181, CFS1 à CFS5),
`impl-fix-wiring-coherence.test.js` (IF-S1, IF-S2), la garde d'identité des blocs
`COMMUN:*`, `flow-verify-wiring-coherence.test.js`,
`flow-send-wiring-coherence.test.js`, `skill-size-ceiling-coherence.test.js`
(Portée 7). Chaque assertion amendée garde son cas par défaut (sans
`verifyCible`) et gagne le cas suite unique ; aucune n'est supprimée.

## Hors-scope

- **L'activation sur whereismycard.** Ajouter `"verifyCible": "test"` au
  `D:/whereismycard/.claude/flow.json` est un commit dans un autre dépôt, à faire
  **après** que ce ticket est sur le `main` de `claude-config` : avant, la clé est
  inconnue et tous les outils `flow` de whereismycard refusent la config
  (`readFlowConfig`, « clé(s) inconnue(s) »). Dit dans le récap de livraison.
- **Les tests qui ne suivent pas les imports** (lecture de fichiers sur disque,
  cohérence de specs) : `--changed` ne les sélectionne pas, ils ne passent qu'à
  la suite complète de `send.mjs`. Coût accepté du mode : une régression éloignée
  se découvre au `/send` (code 7), plus tard qu'avant.
- **Le débit sous le verrou.** En mode suite unique, chaque `/send` tient le
  verrou le temps de la liste `verify` complète (whereismycard : ~8 à 14 min sous
  charge). Une vague de tickets fait donc la queue. Tant que SKILL-280 n'est pas
  livré, un `/send` attend au plus 30 min (code 12) et un verrou de plus de 60 min
  est jugé orphelin ; SKILL-280 lève ces deux bornes pour un détenteur vivant
  (arbitrage du challenge, item 1). Activer `verifyCible` sur whereismycard
  **après** SKILL-280 évite cette fenêtre.
- **Un projet dont le script `verifyCible` n'accepte pas les arguments de
  vitest** : la clé est opt-in, son contrat est écrit dans `config.mjs` ; aucune
  détection.
- `/deploy` garde sa suite complète (SKILL-280 la met sous verrou).

## Tests

`flow-config-coherence` :
- `verifyCible` valide (présente dans `verify`) → rendue ;
- refus : nombre, chaîne vide, hors `SCRIPT_NAME_RE`, absente de `verify`,
  `verify` absent ; message `FlowConfigError` qui nomme la clé ;
- absente → `verifyCible: null`, autres clés inchangées.

`flow-steps-coherence` :
- `args` pour une étape → `npm run <étape> -- <args>` ; les autres étapes sans
  argument ;
- sans `args` → appels identiques à aujourd'hui (non-régression) ;
- un argument hors du jeu sûr → refusé (erreur levée), rien joué.

`flow-verify-coherence` (I/O injectées comme aujourd'hui) :
- sans `verifyCible` : la liste `verify` jouée telle quelle, aucun argument
  ajouté (non-régression) ;
- avec `verifyCible: "test"`, `verify: ["typecheck", "test"]` : `typecheck` joué
  sans argument, `test` joué avec `--changed <sha rendu par le merge-base injecté>
  --passWithNoTests`, ligne `[flow] suite ciblée` émise, `VERIFIED <HEAD>` rendu ;
- `merge-base` en échec → code d'usage, aucune étape jouée.

`flow-send-coherence` (I/O injectées) :
- mode suite unique, `HEAD === --verified-sha`, rebase sans effet → la
  re-vérification d'entrée n'est **pas** jouée, celle sous verrou **est** jouée
  une fois, liste complète, sans `--changed` ;
- mode suite unique, `main` a avancé → une seule suite, sous verrou ;
- mode suite unique, `ff` refusé puis second tour avec `HEAD` changé → rejouée ;
  `HEAD` inchangé → non rejouée ;
- mode suite unique **sans `--reverify`** → la liste `verify` de la config est
  jouée sous verrou ;
- sans `verifyCible`, avec ou sans `--reverify` : les cas actuels restent verts
  sans retouche (saut quand `HEAD === --verified-sha` et rebase sans effet ;
  re-vérification d'entrée quand `main` n'a pas avancé ; aucune suite sans
  `--reverify`).
- Mutation-témoin : retirer le forçage de la première re-vérification sous verrou
  → le premier cas rougit (zéro suite jouée).

`suite-unique-coherence` (prose, `platir` comme les autres gardes de prompts) :
- `impl-same.md` et `impl-cross.md`, étape 4 : nomment `verifyCible`, le
  `--changed` sur le merge-base, le jeu des autres scripts de `verify`, le cas
  sans la clé ;
- la variante `Vérification ciblée :` existe, identique dans les deux modes
  d'emploi quand elle vit dans un bloc commun ;
- `sdd-run-ticket.md`, Étape 6.6.6 : dit que `VERIFIED` atteste une vérification
  ciblée en mode suite unique ;
- `sdd-run-ticket.md`, Étape 6.7 : la re-vérification de `send.mjs` est la seule
  suite complète, jouée même sans changement de `HEAD` ;
- le bloc d'appel du correcteur renvoie à son mode d'emploi pour ce mode.

## Vérification

- `npm test` dans le worktree de `claude-config` (après `npm install`, préalable
  explicite de ce dépôt) : vert.
- Constat à rejouer au codage, cité dans le rapport, **sous Git Bash** et dans un
  **worktree jetable** de whereismycard (jamais dans son checkout principal, qui
  porte peut-être des modifications et que ce ticket veut décharger) :
  `git -C D:/whereismycard worktree add --detach <court> HEAD`, puis dans ce
  worktree `npx vitest run --changed HEAD --passWithNoTests; echo $?` → `0`, sans
  test joué ; puis retirer ce worktree. L'option est définie dans
  `node_modules/vitest/dist/chunks/cac.*.js` (« changed », argument `[since]`,
  constaté en vitest 5.0.5 le 2026-12-05).
- Après livraison, hors ticket : ajouter `"verifyCible": "test"` au `flow.json`
  de whereismycard (après SKILL-280, cf. Hors-scope), puis constater dans le log
  de `send.mjs` d'un ticket suivant la ligne de saut de la re-vérification
  d'entrée et une seule suite complète.

## Challenge

Dosage : cas 2 (lentilles archi et sceptique), 2026-12-05. Numérotation unique du
rendu d'arbitrage ; issues pour ce ticket :

- **1 — file d'attente sous le verrou** (« à trancher ») : **tranchée par
  l'utilisateur**, option A : un preneur attend sans limite tant que le détenteur
  est vivant. Portée par SKILL-280 ; ici, Hors-scope « débit sous le verrou ».
- **3 — plafonds de taille à saturation** (« à regarder ») : **préco non
  contestée** — relèvement chiffré au codage, Portée 7.
- **4 — `/send` à la main sans suite complète** (« à regarder ») : **préco non
  contestée** — révisé, D4 (liste `verify` par défaut).
- **5 — `verify.mjs` refuse un arbre sale, l'implémenteur vérifie avant de
  commiter** : révisé, D3 (commandes jouées par l'implémenteur). Préco non
  contestée.
- **6 — justification fausse de la base merge-base, mutation-témoin sans effet** :
  révisé, D2 (justification par le constat des trois points) ; mutation retirée.
  Préco non contestée.
- **7 — deux critères pour le checkout principal** : révisé, D0. Préco non
  contestée.
- **8 — bandeau manquant sur SKILL-230 § 6** : révisé, Portée 8. Préco non
  contestée.
- **9 — forme de l'option de `runSteps` laissée ouverte** : révisé, Portée 2
  (`args`). Préco non contestée.
- **10 — Étape 6.6.6, renvoi du correcteur, blocs `COMMUN` et cas sans
  `--reverify` non gardés** : révisé, § Tests. Préco non contestée.
- **11 — constat de Vérification non rejouable (PowerShell, checkout live)** :
  révisé, § Vérification. Préco non contestée.
- **Débit sous verrou (vague de 5 à 6 `/send`)** : révisé, Hors-scope « débit »,
  rattaché à l'item 1.
