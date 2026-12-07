---
id: SKILL-204
title: /axes-site --relire : ranger les règles d'interface entre niveaux, et garde contre les numéros de principe en double
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-10-30
---

# SKILL-204

## Problème

`/refonte-ecran` (SKILL-199) écrit une **règle d'écran** à chaque refonte, et
ne propose une remontée de principe que lorsqu'il figure déjà dans une autre
règle du même niveau. Rien ne relit **l'ensemble** des règles d'interface d'un
projet après plusieurs refontes. Sur whereismycard, trois exécutions ont été
lancées en parallèle le 2026-10-26 (analyse, filière, goldfish). Elles vont
produire trois règles d'écran, avec des principes qui se recoupent et qui n'ont
jamais été confrontés entre eux ni au `site.md` existant (P1 à P15). Constat :
`ls "$(node -e "console.log(require('os').tmpdir())")"/refonte-*` et
`ls D:/whereismycard/.claude/rules`.

**Deux besoins, demandés par l'utilisateur le 2026-10-30 :**

1. **Un mode qui relit ce qui a été fait et propose des mouvements de règles
   entre les niveaux** (site, famille, écran) : monter un principe qui se
   répète, descendre un principe du site qui a des exceptions, scinder,
   fusionner, remplacer une copie par une citation. Un mouvement par message,
   avec ses preuves, et l'utilisateur tranche. Un principe garde son numéro
   quand il bouge : des specs le citent.
2. **Un garde contre les numéros de principe en double.** La règle de
   SKILL-199 (« le prochain numéro libre, constaté par grep au moment
   d'écrire ») ne tient pas face à des exécutions parallèles. Chacune écrit sa
   règle dans son propre arbre, sans commit (le skill ne commite pas). Les
   trois greps voient P15 comme dernier numéro, et les trois prennent P16.

Ce mode est le premier des deux modes du skill frère `/axes-site`, retenu le
2026-10-30. Le mode « fondations » (poser les grands axes du site avant toute
refonte) est un autre ticket, SKILL-205. Ce mode-ci passe d'abord : il est
utile tout de suite sur un projet qui a déjà des règles.

**Critères posés en conversation, à reprendre ou challenger à la maturation :**
- `site.md` est injecté dès qu'on touche un fichier d'interface (ses `paths:`
  couvrent `app/**` et `components/**` sur whereismycard) : il doit rester
  court. Un principe n'y entre que s'il s'applique à tous les écrans, sans
  exception ; le reste va dans une règle de famille.
- Une fusion laisse une pierre tombale (« P12 → fusionné dans P7, date ») ; le
  numéro n'est jamais réutilisé.
- Part mécanique (numéros en double ou cités mais absents, `paths:` qui ne
  couvrent rien ou se chevauchent, recopie d'un niveau supérieur) dans un
  script ; part de jugement (les mouvements) dans le skill.

## Décision

> Le « un par message » de la phase 2 de `--relire` supersédé en partie par SKILL-226 : il ne vaut plus que pour les mouvements à enjeu.

**Constat à la maturation (2026-10-30).** Les trois refontes ont été commitées
l'une après l'autre sur le `main` de whereismycard. Les règles portent P1 à P34
sans doublon, et P27 a été remonté de l'écran vers `site.md`. Commande :
`grep -h -o -E "^\s*([0-9]+\. )?\*\*P[0-9]+" D:/whereismycard/.claude/rules/*.md | sort -V | uniq -c`.
La course aux numéros ne s'est donc pas produite, parce que l'utilisateur a
sérialisé les commits. Elle reste possible dès que deux refontes arrivent en
même temps à la phase 5 : le garde de D3 la ferme.

**D1 — Un skill neuf, `/axes-site`, dont ce ticket livre le mode `--relire`.**
Fichier `commands/axes-site.md`. Le mode par défaut (les fondations) est
SKILL-205. Tant que SKILL-205 n'est pas livré, `/axes-site` sans `--relire`
s'arrête sur la ligne d'usage et dit que ce mode n'est pas encore livré. Le
skill est générique : aucun projet n'y est écrit en dur, et whereismycard n'y
figure que comme exemple.

**D2 — Le format des principes, constaté puis fixé.** Une définition est un
élément de liste dont le texte commence par `**P<n> — `. Format constaté sur
whereismycard :
`grep -n -E "^\s*([0-9]+\. )?\*\*P[0-9]+ — " D:/whereismycard/.claude/rules/*.md`.
Ce ticket ajoute deux formes :

- la **pierre tombale**, qui garde un numéro sorti du service et interdit de le
  réutiliser : `**P<n> → fusionné dans P<m>** (AAAA-MM-JJ)` ou
  `**P<n> → retiré** (AAAA-MM-JJ, raison)` ;
- le **renvoi** qu'une règle laisse quand un de ses principes monte ou descend
  ailleurs : `P<n> (déplacé dans <fichier>, AAAA-MM-JJ)` ;
- la **citation** d'un principe qui vit dans une autre règle et n'a jamais
  bougé (le mouvement « citer », ou une règle qui s'appuie sur un principe
  plus haut) : `P<n> (vit dans <fichier>)`.

Un principe qui bouge garde son numéro. Les formes libres déjà présentes
(« Complète P7. », « **P27** (…) vit dans [`site.md`] », constat :
`grep -n -E "P[0-9]+" D:/whereismycard/.claude/rules/cartes.md D:/whereismycard/.claude/rules/analyse.md`)
ne sont pas réécrites. Le script les compte comme **citations** : toute
occurrence de `P<n>` dans un fichier de règle hors d'une définition, d'une
pierre tombale ou d'un renvoi.

**D3 — Le script `tools/axes-site/regles.mjs` porte la part mécanique.** Il
lit les règles d'un projet : un dossier de règles, `--regles` (sur
whereismycard, `.claude/rules`). Trois verbes :

- `inventaire --root <projet> --regles <dossier> [--specs <dossier>]` rend un
  JSON avec, par fichier : les `paths:` du frontmatter, les principes définis
  (numéro, titre, ligne), les pierres tombales, les renvois, les citations, et
  le nombre de fichiers suivis par git que couvre chaque motif `paths:`. Le
  frontmatter `paths:` se lit sous ses deux formes : tableau en ligne
  (whereismycard) et liste YAML (`rules/maturation.md` de ce dépôt). Le compte
  de fichiers couverts se fait avec `git ls-files` et `path.matchesGlob` de
  Node, présent sur la version installée (constat :
  `node -e "console.log(typeof require('path').matchesGlob)"` rend `function`
  sous Node 24). Le JSON porte deux listes globales :
  - les **anomalies** : un **doublon** (D3 bis), un motif `paths:` qui ne
    couvre aucun fichier ;
  - les **informations** : un **trou** (un numéro entre 1 et le maximum sans
    définition ni pierre tombale, par exemple pris par une refonte abandonnée),
    et, avec `--specs`, les numéros cités dans les specs (`\bP[0-9]+\b`) sans
    définition ni pierre tombale, listés **à vérifier** avec leur
    `fichier:ligne`. Ce motif attrape aussi des centiles (constat :
    `grep -rhoE "\bP[0-9]+\b" D:/whereismycard/specs | sort -u` rend P75,
    P90, P95) : c'est pourquoi ces lignes sont des informations, jamais des
    anomalies.
- `prochain --root <projet> --regles <dossier> [--ref <branche>]` rend le
  prochain numéro libre : le maximum des numéros définis ou en pierre tombale,
  plus un ; `1` sur un projet sans aucun principe. Ce maximum se prend **sur
  toutes les copies** des règles : la branche d'intégration (`git ls-tree` puis
  `git show <branche>:<fichier>`) et le dossier de règles de **chaque
  worktree** que liste `git -C <projet> worktree list --porcelain`, fichiers
  non commités compris. Un worktree sans dossier de règles est ignoré, pas une
  erreur. C'est le garde contre la course : deux refontes en cours dans deux
  worktrees se voient l'une l'autre avant tout commit.
- `verifier --root <projet> --regles <dossier> [--ref <branche>]` sort en code
  non nul sur un doublon, dans le dossier courant ou entre lui et la branche
  d'intégration ; en zéro sinon, trous compris.

**D3 bis — Ce qu'est un doublon.** Un même numéro défini avec **deux titres
différents** (comparés après suppression de la ponctuation finale et des
espaces). Le même numéro avec le même titre dans deux fichiers est un principe
**déplacé** d'une copie à l'autre, pas un doublon. Cas constaté par le
challenge : d'anciens worktrees de whereismycard définissent encore P1 à P13
dans `deck-page.md`, quand la branche d'intégration les porte dans `site.md`.

**D3 ter — La branche d'intégration.** `--ref` la nomme. Absente, le script
prend la branche par défaut du dépôt (`git symbolic-ref
refs/remotes/origin/HEAD`), puis `main` s'il n'y en a pas. Le skill reste
générique.

Le script exporte ses parties pures (lecture d'un fichier de règle, calcul des
anomalies et informations, calcul du prochain numéro, comparaison de titres),
testables sans dépôt.

**D3 quater — La course qui reste, assumée.** Deux refontes qui appellent
`prochain` à quelques secondes d'écart prennent le même numéro. Chacune passe
son `verifier`, puisque la branche d'intégration n'a pas encore ce numéro.
Rien en aval ne le rattrape au merge : ce ticket ne touche pas le pipeline des
projets. Le doublon vit alors sur la branche d'intégration jusqu'au prochain
`/axes-site --relire`, dont la phase 0 le signale. Préco acceptée par
l'utilisateur le 2026-10-30.

> ⚠️ **Supersédé par SKILL-219** : les mouvements de `--relire` passent de six à sept (« enrichir »).

**D4 — Le mode `--relire` : constater, proposer, appliquer.**

| Phase | Contenu | Arrêt |
|---|---|---|
| 0. Entrée et inventaire | question d'entrée (dossier des règles, dossier des specs, dossier des revues, niveau de chaque règle), proposée d'après le dépôt ; puis `inventaire` du script, anomalies et informations présentées | l'utilisateur valide les dossiers et les niveaux |
| 1. Lecture vierge | un relecteur vierge lit une copie des seules règles, sous `os.tmpdir()`, sans rien de la conversation, et rend ses mouvements candidats | — |
| 2. Mouvements | les candidats de l'orchestrateur et du relecteur fusionnés, un par message, avec preuves | mouvement par mouvement |
| 3. Application | mouvements acceptés écrits, `verifier` joué, registre écrit | l'utilisateur relit le registre |

Les mouvements possibles :

| Mouvement | Signal à montrer |
|---|---|
| monter | le principe figure en substance dans au moins deux règles du même niveau |
| descendre | un principe du site connaît une dérogation écrite dans une règle plus basse (exemple constaté : P19 « dérogation à P7 » dans `analyse-deck.md`) |
| scinder | un principe porte deux règles qui ne valent pas au même niveau |
| fusionner | deux principes disent la même chose : un numéro survit, l'autre devient pierre tombale |
| citer | une règle basse recopie une règle haute : la copie devient une citation |
| retirer | un principe que personne ne défend plus, ou un **trou** (un numéro jamais livré) : pierre tombale |

Le skill ne passe jamais seul au-delà d'un arrêt du tableau ; les phases sans
arrêt s'enchaînent.

Le **niveau** d'une règle (site, famille, écran) n'est pas une donnée du
fichier : le skill le propose d'après son titre et ses `paths:`, et le fait
valider à l'arrêt de la phase 0. Le script ne le calcule pas.

**D4 bis — Le critère de la règle du site, une section à lui.**
`commands/axes-site.md` porte une section `## Critère de la règle du site` :
un principe n'y entre et n'y reste que s'il vaut pour tous les écrans, sans
dérogation. La règle du site est injectée dès qu'on touche un fichier
d'interface, donc chaque ligne y coûte à chaque session. Cette section est
le domicile du critère : SKILL-205 et SKILL-206 la citent par ce chemin et ce
titre, sans le recopier.

Le registre des mouvements s'écrit dans le dossier des revues du projet,
`<dossier des revues>/regles-<AAAA-MM-JJ>/mouvements.md` : chaque mouvement
proposé, son issue (✅ acté, ❌ refusé avec raison), sa date. Le skill
n'ouvre aucun ticket et ne commite pas.

**D5 — `/refonte-ecran` prend son numéro au script.** § Les règles et la
phase 5 remplacent « un grep des `P<n>` dans `<EMPLACEMENT_REGLES>` » par le
verbe `prochain` du script, et le récap de fin joue `verifier` avant de rendre
la main. C'est l'effet de bord prévu de ce ticket sur un skill livré.

## Portée

1. **`commands/axes-site.md`** (nouveau) : D1, D2, D3 quater, D4, D4 bis.
   Les chemins se résolvent par `homedir()`, jamais par un `~/` littéral.
2. **`tools/axes-site/regles.mjs`** (nouveau) : D3. Un argument manquant, un
   verbe inconnu ou un drapeau inconnu font sortir en code non nul, avec la
   ligne d'usage.
3. **`commands/refonte-ecran.md`** : D5, dans § Les règles (la puce sur les
   numéros figés), § Phase 5 (« Numérote les nouveaux principes ») et
   § Récap de fin.
4. **`__tests__/refonte-ecran-coherence.test.js`** : le test 8 exige
   aujourd'hui le texte `grep des \`P<n>\`` (constat : `grep -n "grep des"
   __tests__/refonte-ecran-coherence.test.js`). Ce ticket l'invalide. Le test 8
   exige désormais le verbe `prochain` et le chemin du script ; le reste de ses
   assertions est inchangé.
5. **`__tests__/axes-site-coherence.test.js`** (nouveau) : les tests de prose
   du skill.
6. **`__tests__/axes-site-regles-coherence.test.js`** (nouveau) : les tests du
   script. Le suffixe `-coherence` est imposé : `/send` ne joue que
   `__tests__/**/*-coherence.test.{js,ts}`
   (`__tests__/test-selection-coherence.test.js`).

Aucun fichier sous `steps/` : `commands-shape-coherence` exigerait sinon de le
déclarer dans `STEPS_EXCEPTIONS`, et `PLAFOND_STEPS` de rehausser le plafond.
La consigne du relecteur vierge vit dans le skill lui-même.

Non-régression : les tests 1 à 7 et 9 à 43 de
`refonte-ecran-coherence.test.js` restent verts. Seul le test 8 change, comme
dit au point 4.

## Hors-scope

- Le mode fondations de `/axes-site` : SKILL-205.
- Le niveau proposé par principe dans `/refonte-ecran` : SKILL-206.
- Ranger les règles de whereismycard : c'est un usage du mode livré ici, pas un
  livrable de ce ticket.
- Calculer le niveau d'une règle par script : c'est du jugement (D4).
- Les `paths:` qui se chevauchent : le chevauchement est normal entre niveaux
  (la règle du site couvre tout), et le script ne connaît pas les niveaux.
  Constaté : `analyse.md` et `analyse-deck.md` partagent `app/*/analyse/**`
  sur whereismycard, ce qui est voulu (un écran et sa famille). Le relecteur
  de la phase 1 et l'orchestrateur le jugent.
- Un contrôle de doublon au merge, dans le pipeline d'un projet (D3 quater).
- Réserver un numéro dans un fichier partagé : écarté, parce qu'un tel registre
  écrirait dans le checkout principal du projet à chaque refonte. La lecture de
  toutes les copies (D3) suffit, la course qui reste étant de quelques
  secondes entre deux écritures.

## Tests

**`__tests__/axes-site-regles-coherence.test.js`** — sur des dossiers de
règles fabriqués dans un dossier temporaire, et pour `prochain` et `verifier`
sur un dépôt git temporaire avec un worktree :

1. lecture d'un fichier : principes définis, pierres tombales, renvois et
   citations (dont « Complète P7. »), chacun avec son numéro et sa ligne ;
   `paths:` lus du frontmatter sous ses deux formes, tableau en ligne et
   liste YAML ;
2. doublon : même numéro, titres différents, entre deux fichiers et dans un
   même fichier → anomalie ; même numéro, même titre dans deux fichiers → pas
   d'anomalie ;
3. trou : un numéro manquant sans pierre tombale est une **information**, pas
   une anomalie ; avec pierre tombale, il n'apparaît pas ;
4. anomalie « motif `paths:` sans fichier » ; un motif qui couvre des fichiers
   rend leur nombre ;
5. `--specs` : un numéro cité sans définition est listé à vérifier, avec
   `fichier:ligne`, parmi les informations ; un numéro défini ne l'est pas ;
6. `prochain` rend le maximum plus un, pierres tombales comprises, et `1` sur
   un projet sans principe ;
7. `prochain` voit un principe défini **seulement** dans un worktree, non
   commité, et le compte (le garde contre la course) ;
8. `prochain` voit un principe présent seulement sur la branche
   d'intégration ; un worktree sans dossier de règles est ignoré ;
9. `--ref` absent : la branche par défaut est prise, `main` à défaut ;
10. `verifier` sort en code non nul sur un doublon entre le dossier et la
    branche d'intégration, en zéro sans doublon ou avec un simple trou ;
11. CLI : verbe inconnu, drapeau inconnu, argument manquant → code non nul et
    ligne d'usage.

**`__tests__/axes-site-coherence.test.js`** — chaque test documente la mutation
qui le fait rougir :

12. le tableau des phases de `--relire` a une ligne par phase 0 à 3, avec une
    colonne d'arrêt ; la phase 0 a un arrêt (dossiers et niveaux validés) ;
13. les six mouvements sont nommés, chacun avec son signal ;
14. un principe qui bouge garde son numéro ; la fusion et le retrait laissent
    une pierre tombale, au format de D2 ; la citation a son format ;
15. la section `## Critère de la règle du site` existe et porte « tous les
    écrans, sans dérogation » ;
16. le relecteur vierge travaille sous `os.tmpdir()` et ne reçoit rien de la
    conversation ;
17. le skill n'ouvre aucun ticket et ne commite pas ;
18. `/axes-site` sans `--relire` s'arrête sur la ligne d'usage et dit que le
    mode n'est pas livré ;
19. chaque chemin `tools/` cité par le skill existe ;
20. la course qui reste est écrite (D3 quater) ;
21. généricité : ni `D:/`, ni nom de projet hors d'une ligne marquée comme
    exemple, sur le modèle du test 12 de `refonte-ecran-coherence.test.js`.

**`__tests__/refonte-ecran-coherence.test.js`**, test 8 mis à jour :

22. § Les règles cite le verbe `prochain` et le chemin
    `tools/axes-site/regles.mjs` ; le récap de fin cite `verifier`. Mutation :
    remettre le grep → rouge.

## Vérification

1. `npm test` dans le worktree de `claude-config`, après `npm install`
   (préalable explicite de ses worktrees, `CLAUDE.md` global) : suite complète
   verte.
2. `node --check tools/axes-site/regles.mjs` passe.
3. Rejouable dans le cycle, en lecture seule sur un dépôt qui existe sur cette
   machine : `node tools/axes-site/regles.mjs inventaire --root D:/whereismycard --regles .claude/rules`
   rend un JSON sans doublon dans les seules règles du checkout principal, et
   `prochain` rend un numéro strictement supérieur à tout numéro défini que
   liste ce même `inventaire`. Aucun chiffre n'est figé ici : `prochain` lit
   aussi les worktrees de whereismycard, qui bougent.

## Challenge

Challenge vierge du 2026-10-30 (cas 1, une lentille archi + sceptique) sur le
lot SKILL-204, SKILL-205, SKILL-206. Numérotation unique du lot.

| # | Objection | Issue | Décidée par |
|---|---|---|---|
| 2 | la course aux numéros n'est fermée par rien en aval du merge | défendue et écrite : course de quelques secondes assumée, détectée par `--relire` (D3 quater) | tranchée par l'utilisateur |
| 3 | un numéro pris par une refonte abandonnée reste un trou que `inventaire` contredit | révisée : le trou est une information, et `--relire` propose sa pierre tombale (D3, D4) | tranchée par l'utilisateur |
| 4 | `verifier` : « doublon entre le dossier et `main` » non défini, faux doublon sur un principe déplacé | révisée : doublon = même numéro, titres différents (D3 bis) | préco non contestée |
| 5 | branche `main` figée dans un skill générique | révisée : `--ref`, branche par défaut, `main` à défaut (D3 ter) | préco non contestée |
| 6 | `--specs` attrape des centiles (P75, P90, P95) | révisée : listés à vérifier, en informations (D3) | préco non contestée |
| 7 | le chevauchement de `paths:` annoncé au § Problème disparaît sans le dire | révisée : hors-scope, avec sa raison | préco non contestée |
| 8 | le format de renvoi ne couvre ni les formes existantes ni le mouvement « citer » | révisée : format de citation, formes libres comptées comme citations (D2) | préco non contestée |
| 9 | D4 dit « valider en phase 0 » et le tableau n'y met pas d'arrêt | révisée : arrêt en phase 0 | préco non contestée |
| 10 | dossiers de règles, de specs et des revues sans source | révisée : question d'entrée en phase 0 | préco non contestée |
| 11 | tests : forme YAML de `paths:`, worktree sans règles, projet sans règles, compte positif | révisée : tests 1, 4, 6, 8 | préco non contestée |
| 12 | aucun test de généricité | révisée : test 21 | préco non contestée |
| 13 | vérification 3 : l'instrument du constat n'est pas celui de `prochain` | révisée : aucun chiffre figé, comparaison à l'`inventaire` | préco non contestée |
| 24 | le critère du site, cité par SKILL-205 et SKILL-206, n'a pas d'emplacement fixe | révisée : section `## Critère de la règle du site` créée par ce ticket (D4 bis) | préco non contestée |
| 26 | consignes de relecteur dans le skill ici, dans `steps/` en SKILL-205 | défendue : un relecteur ici, cinq là-bas ; l'asymétrie est voulue | préco non contestée |
