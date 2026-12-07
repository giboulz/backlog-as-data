---
id: SKILL-237
title: mature et sdd-run-lot : retirer les avertissements rendus caducs par le durcissement du CLI backlog
type: ticket
status: shipped
priority: should
kind: feature
blockedBy: BLG-18, BLG-19, BLG-20
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-11-20
---

# SKILL-237

## Problème

Plusieurs avertissements de `commands/mature.md` et `commands/sdd-run-lot.md`
n'existent que parce que le CLI backlog ne refuse pas un cas fautif :

- `escalations` sort toujours en code 0 → « ne branche pas sur le code de
  retour » (durci par BLG-18) ;
- `escalations close --by` n'est pas validé → l'avertissement sur le positionnel
  et `--by` (durci par BLG-19) ;
- `mature` ne lit pas le corps → « aucun placeholder ne doit subsister […] rien en
  aval ne le rattrape » (durci par BLG-20).

Arbitré avec l'utilisateur le 2026-11-19 (revue du workflow SDD, proposition 2) :
une fois l'outil durci, ces avertissements sont retirés des skills, et les
branchements qui lisaient la stdout passent sur le code de sortie.

Ce ticket attend la livraison des trois tickets BLG de son `blockedBy` **et**
l'installation du bundle
(`npm run backlog:install` dans le dépôt `backlog-cli`) : un skill allégé devant
un CLI non durci perdrait le garde sans en gagner un.

Hors de ce ticket, écarté à l'arbitrage : le refus des arguments laissés sous la
forme `<…>` (proposition 2d). Le schéma valide déjà l'id par une regex ; ce qui
reste ouvert pour les autres valeurs n'a pas été constaté. Le bloc des
substitutions de `mature.md` reste donc en place.

## Décision

**Constat d'entrée (2026-11-20).** Les trois bloqueurs sont `shipped` dans
`backlog-cli` (`grep -m1 '^status:' specs/blg-18.md specs/blg-19.md specs/blg-20.md`
dans ce dépôt). Le bundle est un fichier **versionné** de `claude-config` ; son
installation se constate par git, pas par la date du fichier sur disque :
`git -C "$HOME/.claude" log -1 --format='%h %ci %s' -- tools/backlog/backlog.mjs`
rend `7b49cc4 2026-11-19 19:06 … self-update bundle`, postérieur au dernier commit
BLG (`git -C <backlog-cli> log -1 --format=%ci main` : 2026-11-19 18:31). Comportement
rejoué sur ce bundle : `escalations` lancé hors projet backlog sort en **code 1**,
message suffixé de ` — dossier courant : <dossier>` ; `help` affiche
`escalations close <ID> (--by <ID> [--by-repo <racine>] | --on-site) …` ; le bundle
contient `encore au placeholder` (`grep -c` sur le bundle).

**Dépendances cross-repo.** Les bloqueurs vivent dans `backlog-cli`. `preflight deps`
les trouve quand la session est ouverte dans ce dépôt (il scanne la racine de
session) ; lancé depuis une session `claude-config`, il les rend « introuvables »
et `/sdd-run-ticket` pose sa question de dépendance — y répondre `oui` est sûr, ils
sont `shipped`.

**D1 — § Étape 2 de `commands/mature.md` branche sur le code de sortie, puis sur
la sortie.** L'avertissement « `escalations` imprime toujours quelque chose, et
toujours en exit 0 : ne branche ni sur une stdout muette ni sur le code de retour »
est retiré, avec « C'est un échec, malgré l'exit 0. ». Nouveau branchement, en
puces :

- **code non nul** → **stopper** en relayant le message de l'outil tel quel : c'est
  le cas « ce dossier n'est pas un projet backlog … — dossier courant : … »
  (BLG-18, D1), et tout autre échec ;
- **code 0** → la sortie dit `aucune escalade ouverte.` (sauter les Étapes 3 et 4)
  ou une ou plusieurs lignes `ID · fichier:ligne · titre` (intersecter avec le lot)
  — inchangé.

La locution `→ **stopper**` reste dans la section : l'entrée du registre
`tools/sdd/points-d-arret.json` qui la classe y est ancrée (fichier, section,
locution), seul son `motif` change (« malgré l'exit 0 » devient faux).

**D2 — § Étape 4 : la gate dit ce que l'outil refuse désormais.** Les deux mentions
« l'outil grave `--by` verbatim sans validation » (colonne de droite de la ligne
« ticket traitant » du tableau) et « grave `--by` **verbatim** … sans rien
valider » (paragraphe ⛔ « Le positionnel et `--by` ne sont pas la même valeur »)
sont réécrites : `escalations close` **refuse** (code 1, aucun fichier touché) un
`--by` qui ne nomme aucun ticket du `specs/` cherché, et un `--by` égal au
positionnel sans `--by-repo` (BLG-19, D1 et D4). La contrainte d'ordre reste — le
traitant s'ouvre **avant** le `close` —, mais son motif change : sans lui, le
`close` est refusé. Le paragraphe ⛔ garde sa sortie : sans ticket traitant, c'est
`--on-site`, pas le porteur repassé.

**D3 — Le traitant dans un autre dépôt : `--by-repo "<DEPOT_TRAITANT>"`.** Contrôle 2
sur D2 : depuis BLG-19, un traitant qui vit dans un autre dépôt que `<RACINE_CIBLE>`
fait **refuser** la commande nominale telle qu'elle est écrite, puisqu'elle ne
cherche que dans `<RACINE_CIBLE>/specs`. Un **trou neuf**, `<DEPOT_TRAITANT>`, est
déclaré au § Substitutions : la racine du dépôt où vit le ticket traitant — le
`<DEPOT_OUVERTURE>` de l'origine « ticket traitant » quand la passe l'a ouvert,
sinon le dépôt du ticket existant que l'arbitrage désigne. Il ne réutilise pas
`<DEPOT_OUVERTURE>`, que le régime (d) partage dans la même passe avec une autre
valeur (`$HOME/.claude`) — même raison que la séparation de `<NOUVEL_ID>` et
`<NOUVEL_ID_TRAITANT>`. La prose qui suit la première commande de fermeture
prescrit d'ajouter `--by-repo "<DEPOT_TRAITANT>"` quand ce dépôt est distinct de
`<RACINE_CIBLE>`. Pas de troisième bloc de commande : la § Étape 4 en porte
exactement deux (forme nominale puis `--on-site`), et un test l'impose
(`__tests__/mature-skill-coherence.test.js`, « la PREMIÈRE commande `escalations
close` … la SECONDE porte `--on-site` »). Le régime (d) n'est pas concerné : son id
est cité dans la ligne de diagnostic, jamais passé en `--by`.

**D4 — § Étape 5 et § Étape 6 : un refus de placeholder est une anomalie, jamais
une rédaction à la volée.** L'exigence « aucun ne doit subsister à la fin de
l'étape » reste. Sa justification « rien en aval ne le rattrape — l'Étape 6 promeut
sans jamais lire le corps » est retirée : `mature` refuse désormais (code 1, fichier
non modifié) un corps qui porte encore une ligne-placeholder, en nommant les
sections (BLG-20, D4 et D5). § Étape 6 gagne la conduite sur ce refus : c'est une
**anomalie** — l'Étape 5 n'a pas tenu son exigence. Le ticket refusé **n'est pas
maturé** dans cette passe : aucune section n'est rédigée après le challenge et le
bandeau (elle échapperait aux challengers et au bandeau). Les autres tickets du lot
le sont normalement. Le récap nomme le ticket et les sections, et la suite est un
`/mature` relancé sur ce ticket. Même conduite pour une **re-maturation** d'une spec
livrée qui porterait encore un placeholder (cas de SKILL-93, recensé par BLG-20,
D4) : arrêt, jamais de réécriture d'une spec livrée (convention « spec livrée =
compte rendu daté », § Étape 5). La forme `Sans objet — <motif>.` reste la
recommandation pour une section sans objet, **à l'Étape 5**.

**D5 — `commands/sdd-run-lot.md` : aucun avertissement caduc, inchangé.** Constaté
par `git grep -n -E "exit 0|code de retour|verbatim|placeholder" -- commands/sdd-run-lot.md` :
les `verbatim` y portent sur `--repo`, sans rapport. Ses captures d'`escalations`
(§ Étape 3, points 3 et 5) s'arrêtent déjà sur un code non nul ; la parenthèse
« l'outil refuse aussi, en `1`, une capture sans aucune ligne d'`escalations` »
décrit `preflight escalations-diff`, pas le CLI backlog, et reste vraie. Le titre
du ticket, qui nomme `sdd-run-lot`, n'est pas réécrit.

**D6 — Porteurs secondaires des énoncés retirés** (contrôle 1, constatés par
`git grep -n -E "toujours en exit 0|malgré l'exit 0|sans rien valider|verbatim sans validation|rien en aval ne le|exit 0" -- commands steps docs tools/sdd __tests__`) :

- `__tests__/reference-hors-skill-coherence.test.js`, `REGLES_GARDEES` : l'entrée
  `'sans rien valider'` exige une phrase que D2 retire — elle est **remplacée** par
  une règle que D3 pose (`--by-repo`), même rôle de garde ;
- `tools/sdd/points-d-arret.json` : `motif` de l'entrée § Étape 2 de
  `commands/mature.md` (D1) ; et une **entrée neuve** pour chaque ligne neuve de
  D1 à D4, D7 ou D8 que le filet du registre attrape (mots d'arrêt, d'attente ou de
  confirmation — la conduite de D4 est une `anomalie`) ;
- `docs/mature.md`, motif M8 (« lui passer le porteur par réflexe rend un ticket
  « traité par lui-même », en exit 0 ») : le refus de BLG-19 (D4) rend « en exit 0 »
  faux sans `--by-repo` ; la phrase est amendée pour le dire, **en gardant**
  l'ancre `traité par lui-même` (`ANCRES_MATURE`, M8, du même test) ;
- `__tests__/mature-skill-coherence.test.js` : le commentaire d'en-tête de MAT17
  (« `aucune escalade ouverte.` (exit 0), et hors projet backlog il imprime … ») et
  le message d'échec du test porteur/traitant (« … est perdue, exit 0. ») —
  textes de test devenus faux, mis à jour sans changer leurs assertions ;
- `commands/backlog.md` — voir D8.

**D7 — § Substitutions de `commands/mature.md` : une phrase corrigée, le bloc
gardé.** La phrase « l'outil n'en rejette aucun : un `<NOUVEL_ID>` laissé tel quel
crée un ticket bien réel » est fausse après D2 (`close` refuse un `--by` inconnu) et
déjà partiellement (la regex du schéma refuse un id hors format). Elle est réécrite
pour dire ce qui est vrai : l'outil ne rejette pas en général une valeur laissée
sous sa forme `<…>`, et en refuse certaines — ne compte pas sur lui. L'injonction
« Résous-les avant d'exécuter » et le reste du bloc sont inchangés. L'arbitrage du
2026-11-19 (proposition 2d) écartait un **durcissement de l'outil**, pas la
correction de cette phrase (arbitré au challenge, item 3).

**D8 — `commands/backlog.md`, l'autre appelant de `mature`.** Deux retouches :

- la phrase d'en-tête « Le bundle … **no-op de lui-même** dans un projet sans
  backlog … (exit 0, message) » gagne l'exception d'`escalations`, qui sort en
  code 1 hors projet (BLG-18) ;
- une conduite sur le refus de placeholder de `mature` : relayer le message tel
  quel, ne rien contourner, et renvoyer à la rédaction des sections nommées dans la
  spec (par `/mature`, ou à la main) avant de relancer — `/backlog` ne rédige pas de
  corps de spec.

## Portée

1. `commands/mature.md` :
   - § Substitutions — D7, et la déclaration de `<DEPOT_TRAITANT>` (D3) ;
   - § Étape 2 — D1 ;
   - § Étape 4 — D2 (cellule du tableau, paragraphe ⛔) et D3 (prose après la
     première commande de fermeture) ;
   - § Étape 5 — D4 (la phrase de justification) ;
   - § Étape 6 — D4 (conduite sur le refus de placeholder) ;
   - § Récap avant effets de bord — la ligne `Escalades` du bandeau ou la ligne
     `Triplet`, si D4 l'exige pour nommer un ticket non maturé (à la main de
     l'implémenteur, une variante de ligne au plus).
2. `commands/backlog.md` — D8.
3. `tools/sdd/points-d-arret.json` — motif de l'entrée § Étape 2 et entrées neuves
   (D6).
4. `docs/mature.md` — motif M8 (D6).
5. `__tests__/reference-hors-skill-coherence.test.js` — `REGLES_GARDEES` (D6).
6. `__tests__/mature-skill-coherence.test.js` — commentaire MAT17, message du test
   porteur/traitant (D6), et les tests neufs du § Tests.
7. `__tests__/assertion-fenetre-coherence.test.js` — seulement si le détecteur
   signale un site neuf : c'est alors la tranche du test neuf qu'on corrige (ligne
   de titre retirée), la liste `SITES_CONNUS` ne gagne pas d'entrée.

Rien d'autre : ni `commands/sdd-run-lot.md` (D5), ni `steps/mature-ouverture.md`
(il renvoie aux commandes de la § Étape 4 sans les recopier ni répéter
l'avertissement — `grep -n "verbatim\|valid" steps/mature-ouverture.md` ne rend
rien).

## Hors-scope

- Le reste du bloc § Substitutions de `commands/mature.md`, et tout durcissement
  du CLI contre une valeur laissée sous la forme `<…>` (proposition 2d, écartée le
  2026-11-19).
- La ligne d'aide de `mature` dans le `CHEATSHEET` de `backlog-cli` : livrable de
  ce dépôt-là.
- Tout autre skill qui appelle `escalations` (`commands/suivi.md`,
  `commands/sdd-run-lot.md`) : il le lance dans un projet backlog déjà résolu, où
  BLG-18 ne change rien (BLG-18, § « Appelants recensés »).

## Tests

Dans `__tests__/mature-skill-coherence.test.js` (fichier existant du sujet), un
`describe` neuf ; chaque `it()` nomme sa mutation-témoin en commentaire. Chaque
section est lue **sans sa ligne de titre** (règle de
`__tests__/assertion-fenetre-coherence.test.js`, qui doit rester vert).

1. **§ Étape 2 branche sur le code de sortie.** La section ne contient ni
   `toujours en exit 0` ni `malgré l'exit 0` ; **une même puce** (ligne qui commence
   par `- `) contient `non nul` et `**stopper**` ; la section contient toujours
   `aucune escalade ouverte.`. Mutations : rétablir « toujours en exit 0 » → rouge ;
   retirer la puce « code non nul » → rouge.
2. **§ Étape 4 ne dit plus que `--by` n'est pas validé, et nomme `--by-repo` au bon
   endroit.** La section ne contient ni `sans rien valider` ni `sans validation` ;
   le texte compris entre la **fin du premier bloc** `escalations close` et le
   **début du second** contient `--by-repo "<DEPOT_TRAITANT>"`. Mutations :
   rétablir « sans rien valider » → rouge ; déplacer la prose `--by-repo` après la
   seconde commande → rouge.
3. **§ Étape 4 garde exactement deux commandes `escalations close`** — le test
   existant le couvre ; il reste vert sans retouche. Mutation : ajouter une
   troisième commande avec `--by-repo` → rouge (assertion existante).
4. **§ Substitutions déclare `<DEPOT_TRAITANT>` et ne dit plus « n'en rejette
   aucun ».** Mutations : retirer la déclaration → rouge ; rétablir la phrase →
   rouge.
5. **§ Étape 5 et § Étape 6 : le refus est une anomalie.** § Étape 5 ne contient
   plus `rien en aval ne le` ; § Étape 6 contient, dans un même paragraphe,
   `placeholder`, `anomalie` et `/mature`. Mutations : rétablir la phrase → rouge ;
   retirer `anomalie` de la conduite → rouge.
6. **Ancres de vie du bundle** (sur le modèle de l'ancre MAT17, `bundle()`) : le
   bundle contient `by-repo`, `encore au placeholder` et `dossier courant`.
   Mutation : chercher une ancre absente → rouge.
7. **Registre.** L'entrée de `tools/sdd/points-d-arret.json` de § Étape 2 de
   `commands/mature.md` n'a plus `exit 0` dans son `motif`. Mutation : rétablir le
   motif → rouge.
8. **`commands/backlog.md`** : contient `placeholder` dans une conduite sur le refus
   de `mature`, et nomme le code 1 d'`escalations` hors projet. Mutation : retirer
   la conduite → rouge.

Restent verts **sans retouche d'assertion** (constatés par lecture, contrôle 4) :
MAT17 (`aucune escalade ouverte.`, pas de « sortie vide »), MAT20 (`bug`,
`à remplir` dans § Étape 5), le test porteur/traitant (placeholders distincts —
seul son message change), MAT51 (`--on-site` remplace `--by`),
`reference-hors-skill-coherence` cas 2 (M8 `traité par lui-même` absent du skill,
présent dans `docs/mature.md`), `points-d-arret-coherence` (avec les entrées neuves
de D6) et `assertion-fenetre-coherence`. **Invalidé et mis à jour** :
`REGLES_GARDEES` (`'sans rien valider'` → `--by-repo`).

## Vérification

1. Worktree `claude-config` : `npm install` (préalable explicite, `CLAUDE.md`
   global), puis `npm test` — suite complète verte, code de sortie lu directement
   (pas de pipe).
2. `git grep -n -E "toujours en exit 0|malgré l'exit 0|sans rien valider|verbatim sans validation|rien en aval ne le|n'en rejette aucun" -- commands docs tools/sdd`
   → aucune ligne (code 1 attendu, sortie vide).
3. Les mutations-témoins du § Tests rejouées, chacune rouge puis restaurée (par
   `Edit`, jamais `git checkout`).

## Challenge

Passe `/mature` du 2026-11-20, lot SKILL-237 · SKILL-238 · SKILL-241, cas 2
(lentilles archi et sceptique). Numérotation unique du lot.

- **2 (à regarder)** — refus de placeholder à l'Étape 6 : rédiger sur le moment
  échappait au challenge et au bandeau, et réécrivait une spec livrée (SKILL-93).
  **Révisée** (D4 : anomalie, ticket non maturé, relance `/mature`) — préco
  acceptée par l'utilisateur.
- **3 (à regarder)** — « l'outil n'en rejette aucun » contredisait l'Étape 4
  corrigée. **Révisée** (D7 : la phrase seule) — préco acceptée par l'utilisateur.
- **4 (à regarder)** — `commands/backlog.md` oublié (en-tête « exit 0 », aucune
  conduite sur le refus de `mature`). **Révisée** (D8) — préco acceptée par
  l'utilisateur.
- **5** — `<DEPOT_OUVERTURE>` partagé entre régime (d) et traitant, et traitant
  existant hors passe non couvert. **Révisée** (D3 : trou `<DEPOT_TRAITANT>`) —
  préco non contestée.
- **6** — `assertion-fenetre-coherence` (`SITES_CONNUS`) absent du périmètre.
  **Révisée** (Portée 7, tranches sans titre) — préco non contestée.
- **7** — assertions des tests 1, 2, 4 non opérationnelles. **Révisée** (prédicats
  par puce, par intervalle entre blocs, par paragraphe ; mutation sur la puce
  « code non nul ») — préco non contestée.
- **8** — constat du bundle par mtime alors que le fichier est versionné.
  **Révisée** (`git log` sur `tools/backlog/backlog.mjs`) — préco non contestée.
- **9** — le filet du registre attrape les lignes neuves. **Révisée** (D6 : entrées
  neuves autorisées) — préco non contestée.
- **10** — `blockedBy` cross-repo introuvable par `preflight deps`. **Défendue** :
  la racine de session est scannée ; la conduite hors `backlog-cli` est écrite
  (§ Décision, « Dépendances cross-repo ») — préco non contestée.
- **25** — `points-d-arret.json` aussi muté par SKILL-238. **Défendue** : la passe
  est séquentielle, SKILL-237 est intégré avant que SKILL-238 démarre — préco non
  contestée.
