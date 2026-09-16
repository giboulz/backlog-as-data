---
id: SKILL-116
title: send Etape 1 : message de commit derive du diff et affiche, jamais demande ; ARGUMENTS cesse d etre le message
type: ticket
status: shipped
priority: should
kind: feature
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-06
---

# SKILL-116

## Problème

L'Étape 1 de `commands/send.md` a deux régimes, et les deux ratent le cas réel :

```
- Si `$ARGUMENTS` est fourni → l'utiliser directement comme message de commit.
- Sinon → demander le message de commit à l'utilisateur et **attendre sa réponse**.
```

L'utilisateur ne rédige **jamais** ses messages de commit : il écrit « send », et
souvent il enchaîne sur autre chose dans la même phrase. Les deux régimes s'en
tirent mal :

- `$ARGUMENTS` **est** le message, sans contrôle de forme : `/send et regarde
  aussi les worktrees` produit un commit dont le sujet est `et regarde aussi les
  worktrees` — hors convention, et sans scope, donc invisible du hook `merge` ;
- sans argument, le skill **attend** une réponse que l'utilisateur ne veut pas
  donner, et la conversation part en « ce que tu dis n'est pas un message de
  commit ».

Le skill ne décrit par ailleurs **nulle part** la convention de message. Elle est
écrite dans `CLAUDE.md` (« dans le message de commit : `feat(RISQUE-11):
description` ») et dans `prompts/impl-same.md` / `prompts/impl-cross.md` § 6,
qui en donnent la raison : « le scope **doit** être l'ID du ticket : c'est ce que
le hook lit pour promouvoir le statut ». Retirer la question sans écrire la
convention **dans** `/send` laisserait le message au jugé, sur le seul champ dont
dépend la moitié-arrière du cycle.

## Décision

**D1 — La question disparaît, la dérivation la remplace.** Sur working tree sale,
`/send` compose le message lui-même, l'**affiche**, et committe. Aucune attente.
L'affichage n'est pas une demande de confirmation.

**D2 — `$ARGUMENTS` cesse d'être le message par défaut.** Il n'est repris verbatim
que s'il est **déjà** un message conforme, ou explicitement marqué `-m`. Sinon il
est du contexte libre : ignoré pour le message, et **l'affichage le dit** — sans
cette mention, l'utilisateur croit que sa phrase a été prise en compte.

**D2bis — Un `$ARGUMENTS` non conforme reste une instruction.** Il n'est pas
seulement écarté du message : il est lu comme une demande ordinaire, honorée
**après** la fin du `/send`. Sans cette clause, « send, et regarde aussi les
worktrees » perd la seconde moitié de la phrase, et le skill l'annonce à
l'utilisateur sans rien en faire.

**D3 — Le type se dérive de ce que le commit PORTE, jamais de l'extension des
fichiers touchés.** C'est la décision non évidente de ce ticket, et elle est
imposée par le consommateur : le hook `merge` n'extrait un id que des sujets
`feat(…)` et `fix(…)`.

Constatable **dans ce dépôt** — le bundle du CLI backlog y est commité et suivi
par git (`git ls-files tools/backlog/`) :

```bash
grep -n "COMMIT_SCOPE_RE" tools/backlog/backlog.mjs
```

La regex rendue borne la grammaire à `feat` et `fix` seuls. Le commentaire
INFRA-25 qui l'accompagne dans la source (`backlog-cli`,
`lib/backlog/ticket-frontmatter.ts`) est explicite : « seuls feat/fix […]
promeuvent un ticket. chore/docs/refactor/test scopés à un id […] sont désormais
ignorés ». Conséquence directe pour `claude-config`, dont le livrable d'un ticket
**est** de la prose `.md` : dériver `docs(SKILL-NN): …` de « le diff ne touche que
des `.md` » casserait la promotion `wip → merged`, **silencieusement** — le hook
sort toujours 0 (tolérance INFRA-11) et le ticket resterait bloqué en `wip` sans
qu'aucun test ne bouge. L'historique du dépôt suit déjà la bonne règle :
`fix(SKILL-115): locutions citées coupées…`, un ticket 100 % prose, commité en
`fix` ; `docs(BLG-08): cloture des 3 escalades E1`, un geste hors ticket, en
`docs`.

**D3bis — La reprise verbatim n'est pas une porte dérobée à D3.** Un message
conforme mais typé `docs`/`chore`/`refactor`/`test`/`perf` est repris tel quel —
on ne réécrit pas ce que l'utilisateur a formulé — mais l'affichage **avertit**
que ce type ne promouvra pas le ticket. Sans cet avertissement, la reprise
verbatim rouvre exactement la panne silencieuse que D3 ferme.

**D4 — Le scope se dérive de deux sources ordonnées, la première qui rend une
valeur gagne.** Les commits déjà sur la branche priment sur le nom de branche :
les premiers sont un fait, le second est un nom. Une troisième source (« `backlog`
si le diff ne touche que le backlog ») a été **écartée** : elle était inatteignable
(la source 2 la court-circuite sur toute branche `claude/<scope>-<nn>`), et son
scope minuscule est incompatible avec les types `feat`/`fix` de D3. `/send` ne
fabrique jamais un commit de backlog — c'est l'Étape 4.5 qui les produit, avec son
propre message figé.

**D5 — Repli quand les deux sources sont muettes** : `<type>: <sujet>`, **sans
scope**. Forme conventionnelle valide, que `COMMIT_SCOPE_RE` ne matche pas — donc
sans promotion, ce qui est correct : aucun ticket n'est en jeu. C'est le cas d'une
branche hors nomenclature (`claude/skill-send-improvement-d1b09e`, sans numéro)
sans commit devant `main`.

**D6 — `commands/fastship.md` n'est pas touché**, mais la divergence est
enregistrée dans un ticket de suivi ouvert par cette maturation (voir
`## Challenge`, objection C5). Sans lui, deux skills du même dépôt prescriraient
l'inverse pour le même geste sans qu'aucune trace ne l'atteste.

## Portée

Deux fichiers modifiés ou créés, tous deux dans `claude-config`.

### `commands/send.md` — § Étape 1

Réécrire le corps de l'Étape 1. Le régime « working tree propre → Étape 2 » est
**inchangé** : c'est le cas nominal après `/sdd-run-ticket`, dont l'implémenteur
a déjà commité (`prompts/impl-same.md` § 7 : « Ton working tree doit être
**propre** »).

Sur working tree sale, l'étape prescrit, dans cet ordre :

1. **Reprise verbatim de `$ARGUMENTS`**, dans deux cas et deux seulement :
   - il matche la grammaire conventionnelle — un type parmi
     `feat|fix|docs|chore|refactor|test|perf`, un scope entre parenthèses, un `!`
     optionnel, `:`, une espace, un sujet non vide ;
   - il commence par `-m ` — le reste de la chaîne est le message, quelle que
     soit sa forme.

   Dans les deux cas, si le message retenu ne commence pas par `feat(` ou `fix(`,
   l'affichage du point 3 **avertit** qu'il ne promouvra aucun ticket (D3bis).

2. **Sinon, dérivation** — `<type>(<scope>): <sujet>` :
   - **type** — `feat` si le commit apporte une capacité neuve, `fix` s'il corrige.
     En cas de doute, ou sur un diff mixte qui porte les deux : `fix`. ⛔ **Jamais
     `docs` ni `chore` pour un commit qui porte le travail du ticket**, même quand
     le diff ne touche que des `.md` : la raison (le hook `merge` n'extrait un id
     que de `feat`/`fix`) est écrite **dans le skill**, pas seulement ici.
     `docs`/`chore` restent le type juste pour un commit qui ne porte **pas** de
     travail de ticket — ouverture ou clôture d'escalade, ouverture ou maturation
     de ticket, mutation de backlog ; l'absence de promotion y est l'effet voulu.
     Ces gestes-là ne passent pas par l'Étape 1 : ils sont commités ailleurs (par
     `/mature`, ou par l'Étape 4.5). La liste est donnée pour que la frontière
     soit lisible, pas pour être atteinte ici.
   - **scope** — deux sources, la première qui rend une valeur gagne :
     1. `git log main..HEAD --format=%s` — le scope du sujet **le plus récent**
        (`git log` imprime en ordre antéchronologique : c'est la **première**
        ligne rendue qui compte) matchant `feat|fix(<scope>):`, et dont le scope
        a la forme d'un id : `^[A-Z][A-Z0-9]*(?:-[A-Za-z0-9]+)+$`. Cette source
        est **vide par construction** au premier `/send` d'une branche déjà
        fast-forwardée, et sur toute branche sans commit d'implémentation.
     2. le nom de la branche courante — après le préfixe `claude/`, le plus long
        préfixe de la forme `<mot>(-<mot>)*-<chiffres>` suivi d'un `-` ou de la
        fin du nom, mis en majuscules. `claude/skill-09` → `SKILL-09` ;
        `claude/blg-11-skill-64-fcd415` → `BLG-11` ;
        `claude/skill-send-improvement-d1b09e` → **rien** (aucun segment de
        chiffres). ⚠️ Le motif ne doit **pas** exiger de suffixe après le
        numéro : dans ce dépôt les branches nominales sont `claude/skill-NN` tout
        court (`git branch --format='%(refname:short)'`).
   - **repli** — les deux sources muettes : `<type>: <sujet>`, sans parenthèses
     (D5).
   - **sujet** — français, minuscule, ce que fait le diff. Observé par
     `git status --porcelain` et `git diff --stat`, que l'étape prescrit
     explicitement : les autres étapes du skill donnent toutes leur commande
     littérale, celle-ci ne peut pas être la seule à laisser l'observation
     implicite.

3. **Affichage avant le commit** — une ligne qui donne le message retenu et
   **d'où il vient** (repris verbatim / dérivé), plus l'avertissement de D3bis le
   cas échéant. En régime dérivé alors qu'un `$ARGUMENTS` non conforme était
   présent, la ligne dit **en plus** que cet argument n'a pas été pris pour
   message et sera traité comme une demande après le `/send` (D2bis). ⛔ Ce n'est
   pas un point d'arrêt : le skill n'attend aucune réponse et enchaîne sur
   `git add -A` / `git commit`.

La convention doit être **écrite dans le skill**, avec sa raison, et non
seulement renvoyée à `CLAUDE.md` : `/send` est lu seul.

### `commands/send.md` — § Substitutions de l'Étape 2

La ligne qui définit `<message>` (« le message de commit — `$ARGUMENTS` ou demandé
à l'utilisateur, Étape 1 ») devient fausse dès D1/D2 : la réécrire. C'est le seul
autre porteur de la définition dans le fichier, constaté par :

```bash
grep -n "message" commands/send.md
```

⚠️ **Deux contraintes de rédaction, toutes deux dans
`__tests__/commands-shape-coherence.test.js`, et toutes deux invisibles depuis le
seul § Étape 1 :**

- **F3, deux détections distinctes.** Les tokens **minuscules** ne sont cherchés
  que dans les blocs bash — mais les tokens **ALL_CAPS** de 4 caractères et plus
  (`CANDIDATE_RE`) sont cherchés dans **tout le fichier**. Épeler la grammaire en
  prose sous la forme `<TYPE>(<SCOPE>): <SUJET>` ferait donc rougir F3 sans
  qu'aucun bloc bash soit touché. N'introduire **aucun** placeholder neuf :
  `<message>` reste le seul, déclaré au § Substitutions et utilisé dans le bloc.
- **P1 scanne le fichier entier.** Son premier `it` applique
  `/\b\d+(?:[.,]\d+)?\s*(?:s\b|secondes?\b)/i` à `raw`, pas à une section : toute
  tournure du texte neuf portant un nombre suivi de `s` ou de `secondes` le fait
  rougir, où qu'elle soit.

### `__tests__/send-commit-message-coherence.test.js` — fichier neuf

Nommé d'après son **sujet**, pas d'après le ticket (convention § Étape 5 de
`commands/mature.md`). Précédent de forme dans le même dépôt :
`__tests__/send-empty-selection-coherence.test.js`. Style de la maison, repris de
lui : helpers partagés `readNormalized` / `extractSection` de
`__tests__/helpers/prompt-blocks.js`, extraction scopée par ancre littérale
(`/^## Étape 1\b/`), texte **aplati** (`\s+` → un espace) avant assertion —
`send.md` est dur-wrappé et ses phrases clés sont coupées par un retour à la
ligne. Le suffixe `-coherence` n'est pas décoratif : c'est le filtre par lequel
l'Étape 0 de `/send` joue ce fichier, et
`__tests__/test-selection-coherence.test.js` (SKILL-65 D2) génère un `it` par
fichier trouvé sur disque pour vérifier détection ⟂ exécution.

## Hors-scope

- **`commands/fastship.md`** (D6). Il porte la même prose à son Étape 3 :
  `grep -n 'ARGUMENTS' commands/*.md` rend deux lignes de `fastship.md` et deux
  de `send.md`. Ne pas le corriger ici — la divergence est portée par le ticket
  de suivi nommé en `## Challenge` (C5), pas laissée sans trace.
- **Toute autre étape de `send.md`** — Étapes 0, 3.5, 4.x, 5 et § Règles strictes.
  En particulier, ce ticket ne touche **ni** au push de l'Étape 4.6, **ni** à la
  garde de branche des Prérequis.
- **Aligner les quatre porteurs de la convention de message** (`CLAUDE.md`,
  `prompts/impl-same.md`, `prompts/impl-cross.md`, et désormais `send.md`) par un
  test croisé de type F4. Ce ticket ne crée pas ce verrou-là ; il crée en
  revanche celui qui compte pour son propre défaut — `send.md` ↔ la regex du
  bundle (§ Tests, cas 9).

## Tests

Un fichier neuf, `__tests__/send-commit-message-coherence.test.js`. Les cas 1 à 8
extraient la section `## Étape 1` de `commands/send.md` ; le cas 6 extrait
`## Étape 2` ; le cas 9 lit en plus `tools/backlog/backlog.mjs`. Tous assertent
sur le texte **aplati**.

⚠️ **Chaque cas documente en commentaire la mutation-témoin qui doit le faire
rougir**, comme les trois fichiers voisins pris pour modèle
(`send-empty-selection-coherence`, `commands-shape-coherence`,
`backlog-bundle-coherence`). Un cas sans témoin est un cas non livré.

1. **La question a disparu** — la section `## Étape 1` ne contient plus la
   locution `demander le message de commit à l'utilisateur`, ni la locution
   `attendre sa réponse`. ⚠️ Ancre choisie pour ne **pas** entrer en collision
   avec le cas 7 : la formulation affirmative que ce dernier exige est
   `n'attend aucune réponse`, dont `attendre sa réponse` n'est pas une
   sous-chaîne.
2. **`$ARGUMENTS` n'est plus le message par défaut** — la section ne contient plus
   `l'utiliser directement comme message de commit`, et énonce qu'un argument non
   conforme n'est pas pris pour message.
3. **Les deux formes de reprise verbatim sont écrites** — la section cite la
   grammaire conventionnelle (les sept types, le scope parenthésé) **et** la forme
   `-m`.
4. **Le type est gardé par sa raison, et son exception l'est aussi** — la section
   prescrit `feat`/`fix` pour un commit qui porte le travail du ticket, interdit
   `docs`/`chore` dans ce cas, **nomme le hook `merge`** comme raison, **et**
   conserve l'exception (`docs`/`chore` restent justes pour un geste hors ticket).
   Garder l'interdit sans l'exception laisserait un futur éditeur supprimer cette
   dernière comme une contradiction — et rendre `chore(backlog): merge` de
   l'Étape 4.5 formellement hors convention selon le skill lui-même.
5. **Les deux sources du scope sont écrites dans l'ordre, et le repli après
   elles** — assertion sur les **positions** de trois ancres littérales et
   non ambiguës : `main..HEAD`, `nom de la branche`, puis l'ancre du repli. ⚠️ Ne
   **pas** ancrer sur le jeton nu `backlog` : il apparaît ailleurs dans la section
   (puce « type ») et l'assertion positionnelle serait fausse contre un texte
   pourtant conforme.
6. **La définition de `<message>` est à jour** — la section `## Étape 2` déclare
   toujours le placeholder `<message>`, mais ne le définit plus par
   `demandé à l'utilisateur`.
7. **L'affichage est prescrit, et n'est pas un point d'arrêt** — la section
   prescrit d'afficher le message avant le commit, **et** que l'argument non
   conforme est signalé comme non retenu. Ce cas croise volontairement les deux :
   le cas 2 garde la règle, celui-ci garde qu'elle est **dite à l'utilisateur** —
   sans quoi la mention se retire comme un doublon et l'utilisateur recroit que sa
   phrase a servi.
8. **Le scope dérivé a la forme d'un id** — la section cite le motif
   `^[A-Z][A-Z0-9]*(?:-[A-Za-z0-9]+)+$` (ou son équivalent littéral) et le motif
   de branche **sans** suffixe obligatoire après le numéro. Sans ce cas, un
   rédacteur remplace la forme par « le scope du ticket » et le hook cesse de
   promouvoir sans qu'un test bouge.
9. **La liste des types promouvants est verrouillée sur le bundle** — lire
   `tools/backlog/backlog.mjs`, en extraire les types de `COMMIT_SCOPE_RE`, et
   vérifier que la section `## Étape 1` déclare **exactement** ceux-là comme
   promouvants. Précédent de la manœuvre :
   `__tests__/backlog-bundle-coherence.test.js` (SKILL-33/35), qui lit déjà ce
   bundle **en texte** pour verrouiller la prose d'un skill contre lui. C'est ce
   cas qui rend D3 non révocable : le jour où INFRA-25 s'étend à `refactor`, le
   test rougit au lieu de laisser `send.md` mentir.
10. **Non-régression de la branche propre** — la section conserve le régime
    « working tree propre → passer à l'étape 2 ». ⚠️ Ce cas est **vert avant
    l'implémentation**, et c'est voulu : il garde un texte existant que le ticket
    ne doit pas emporter. Le § Vérification en tient compte.

## Vérification

Ce dépôt relève de la règle « Environnement de test — `node_modules` » du
`CLAUDE.md` : ses worktrees vivent en `<home>/claude-config-wt/<nom>`, hors de son
arborescence, et `node_modules/` y est gitignoré. Constater avant d'installer :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

Échec → `npm install` dans le worktree est un **préalable** à `npm test`, pas un
no-op.

1. **Ligne de base avant modification** — jouer la suite entière **avant** de
   toucher quoi que ce soit, et noter ce qui est déjà rouge ou sauté :
   ```bash
   npm test
   ```
   Sans cette base, un rouge préexistant sans rapport sera imputé au ticket, ou
   l'inverse.
2. **Le fichier neuf rougit sur les bons cas** — les cas **1 à 9** échouent contre
   le `send.md` actuel ; le cas **10** est **vert** (non-régression d'un texte
   déjà présent) :
   ```bash
   npx vitest run __tests__/send-commit-message-coherence.test.js
   ```
   ⛔ 9 rouges / 1 vert est le résultat **attendu** — ne pas « réparer » le cas 10
   pour le rendre rouge.
3. **Chaque mutation-témoin est jouée une par une, puis annulée**, sur le
   `send.md` implémenté : chacune doit faire rougir son cas, et lui seul.
4. **La suite entière est verte après implémentation** (`npm test`). Restent
   verts, et pour la raison nommée :
   - `__tests__/send-empty-selection-coherence.test.js` — il extrait **trois**
     sections (`## Étape 0`, `## Étape 3.5` et `## Règles strictes`), toutes hors
     portée de ce ticket ;
   - `commands-shape-coherence.test.js` **F2** et **F3** — aucun placeholder neuf
     n'est introduit, ni minuscule dans un bloc bash, ni ALL_CAPS ailleurs
     (§ Portée) ;
   - `commands-shape-coherence.test.js` **P1** — verdeur conditionnée au
     **contenu écrit**, pas au périmètre des sections : aucun nombre suivi de `s`
     ou de `secondes` dans le texte neuf (§ Portée) ;
   - `commands-shape-coherence.test.js` **G1** (garde de branche de `/send`) —
     § Prérequis non touché ;
   - `__tests__/test-selection-coherence.test.js` — le fichier neuf porte le
     suffixe `-coherence` et vit dans `__tests__/`, donc il entre dans la
     détection comme dans l'exécution ;
   - `skill-size-ceiling-coherence.test.js` — `send.md` n'est **pas** sous
     plafond ; les cinq constantes couvrent `commands/sdd-run-ticket.md`,
     `prompts/`, `steps/`, `CLAUDE.md` et `rules/`. Constaté par
     `grep -n "send" __tests__/skill-size-ceiling-coherence.test.js`, qui ne rend
     qu'une occurrence, dans un commentaire.

   Aucun test existant n'est **invalidé** par ce ticket : aucun ne garde
   aujourd'hui l'Étape 1. Constaté par
   `grep -rn "message de commit" __tests__/*.js`, qui ne rend rien **avant**
   livraison. ⚠️ Après livraison, ce même grep rendra le fichier neuf, qui cite
   les locutions interdites comme littéraux d'assertion : le constat d'absence
   porte sur `commands/send.md`, **jamais** sur `__tests__/` (leçon de SKILL-115).
5. **Bout en bout, sur le consommateur réel** — un message dérivé par la nouvelle
   Étape 1 est effectivement extrait par le parseur du bundle commité ici :
   ```bash
   node -e "const s=require('fs').readFileSync('tools/backlog/backlog.mjs','utf8');console.log(/COMMIT_SCOPE_RE\s*=\s*(.+)/.exec(s)[1])"
   ```
   Comparer la regex rendue aux types que `send.md` déclare promouvants. C'est la
   vérification manuelle jumelle du cas 9.
6. **Relecture des régimes de `$ARGUMENTS`** sur le texte livré : conforme
   `feat`/`fix` → verbatim ; conforme d'un autre type → verbatim **avec
   avertissement** ; `-m …` → verbatim sans le drapeau ; non conforme →
   dérivation, signalée, et la phrase traitée comme une demande après le `/send`.

## Challenge

Deux challengers vierges (lentilles **archi** et **sceptique**), lancés sur la
spec seule. Objections convergentes fusionnées ; chacune a son issue.

### Révisées (objection juste)

- **C1 · § Hors-scope · « la grammaire n'est pas testable depuis `claude-config` »
  était faux.** Le bundle porteur de `COMMIT_SCOPE_RE` est commité et suivi par
  git **ici** (`git ls-files tools/backlog/`), et
  `__tests__/backlog-bundle-coherence.test.js` le lit déjà en texte. → Le
  hors-scope est retiré ; le verrou devient le **cas 9** du § Tests, et la
  vérification 5. C'est l'objection la plus lourde de la passe.
- **C2 · § Portée · la reprise verbatim rouvrait la panne de D3.**
  `/send docs(SKILL-116): …` était repris tel quel, sans promotion. → **D3bis** :
  reprise conservée, avertissement obligatoire quand le message ne commence pas
  par `feat(` ou `fix(`.
- **C3 · § Portée · la 3ᵉ source de scope (`backlog`) était inatteignable et
  incompatible avec le type.** La source 2 la court-circuitait toujours, et
  `feat`/`fix` ne peut pas produire `chore(backlog)`. → Source supprimée (D4), et
  la frontière avec les gestes non promouvants explicitée dans la puce « type ».
- **C4 · § Portée · aucun repli quand toutes les sources sont muettes**, cas réel
  de la branche de la session de maturation. → **D5** : `<type>: <sujet>` sans
  scope.
- **C6 · § Portée · le motif de branche `claude/<scope>-<nn>-…` ratait 100 % des
  branches du dépôt** (`claude/skill-09`, sans suffixe), constaté par
  `git branch --format='%(refname:short)'`. → Motif corrigé, suffixe rendu
  optionnel, trois exemples donnés dont un qui ne matche pas.
- **C7 · § Portée · « le dernier sujet » était ambigu** (`git log` imprime en
  ordre antéchronologique). → « le plus récent », avec la mention explicite que
  c'est la **première** ligne rendue. La source 1 est en outre déclarée vide par
  construction après un fast-forward.
- **C8 · § Portée · type et scope étaient dérivés sans règle de départage** sur un
  diff mixte. → Repli explicite : en cas de doute, `fix`.
- **C9 · § Portée · aucune commande d'observation du diff n'était nommée**, dans
  un skill où chaque étape donne la sienne. → `git status --porcelain` et
  `git diff --stat` prescrits.
- **C10 · § Portée · l'avertissement F3 ne couvrait que les blocs bash**, alors
  que `CANDIDATE_RE` scanne les ALL_CAPS sur tout le fichier — et épeler la
  grammaire en `<TYPE>(<SCOPE>)` est la tournure la plus naturelle. → Les deux
  détections sont désormais distinguées, avec P1 (whole-file lui aussi).
- **C11 · § Tests · le cas 5 entrait en collision avec le texte prescrit** :
  `indexOf('backlog')` tombait sur la puce « type », avant la puce « scope ». →
  Ancres changées ; la disparition de la 3ᵉ source (C3) rend le point sans objet,
  mais l'avertissement reste écrit.
- **C12 · § Tests · les cas 1 et 7 avaient des polarités contradictoires** sur des
  locutions quasi identiques. → Ancres choisies pour ne pas se contenir l'une
  l'autre, et la contrainte est écrite dans le cas 1.
- **C13 · § Tests · aucune mutation-témoin exigée**, contre la convention
  documentée du dépôt. → Exigence posée en tête du § Tests, et jouée au point 3
  du § Vérification.
- **C14 · § Tests · rien ne gardait la forme d'id du scope**, ni l'exception
  `docs`/`chore` du type. → Cas 8 et cas 4 élargis.
- **C15 · § Vérification · trois raisons factuellement fausses.**
  `send-empty-selection` extrait **trois** sections, pas deux ; **P1** scanne le
  fichier entier, pas des sections ; `test-selection-coherence` manquait à
  l'inventaire. → Les trois corrigées ; P1 devient une contrainte de rédaction du
  § Portée.
- **C16 · § Vérification · « les 8 cas échouent » était faux** — le cas de
  non-régression est vert par construction, et l'implémenteur aurait « réparé »
  un test sain. → Le résultat attendu est désormais chiffré et étiqueté (9 rouges
  / 1 vert), avec l'interdit explicite.
- **C17 · § Vérification · aucune ligne de base avant modification.** → Point 1
  neuf.
- **C18 · § Vérification · rien ne vérifiait l'effet de bout en bout.** → Point 5
  neuf, sur le bundle commité.
- **C19 · § Hors-scope · la puce « escalade SKILL-69 E1 » n'avait aucun lien avec
  le sujet** (elle porte sur `unusableReason()` de `personal-hub`). → Retirée :
  c'était du bruit d'orchestration, pas un report de portée.
- **C20 · § Portée · la liste des gestes non promouvants omettait l'ouverture
  d'escalade**, pourtant fréquente (`docs(SKILL-112): escalade E1`). → Liste
  complétée, et sa fonction précisée : lisibilité de la frontière, pas un régime
  atteignable depuis l'Étape 1.
- **C21 · § Portée · le sort de `$ARGUMENTS` non conforme en tant qu'**instruction**
  n'était pas tranché** — la demande disparaissait, et le skill l'annonçait. →
  **D2bis**.

### Défendues (objection à côté)

- **C5 · `/fastship` reporté sans trace.** L'objection est juste sur le fond mais
  vise un périmètre que l'utilisateur a explicitement arbitré à `/send` seul. →
  Le report est **maintenu**, et la trace que l'objection réclamait est créée :
  un ticket de suivi dédié à la divergence `send.md` ↔ `fastship.md`, ouvert par
  cette maturation. La clause « ne pas l'escalader au titre de la portée » reste,
  puisqu'il y a désormais un domicile.
- **C22 · quatrième porteur de la convention de message, sans contrôle croisé
  (type F4).** Objection juste en général, mais elle demande un verrou de
  cohérence entre quatre fichiers dont trois sont hors du défaut de ce ticket. →
  Écarté ici, et **écrit** au § Hors-scope plutôt que passé sous silence. Le
  verrou qui compte pour ce ticket-ci — `send.md` ↔ la regex du consommateur —
  est créé (C1).
- **C23 · aucune surface de découverte pour `-m`** (`send.md` n'a pas
  d'`argument-hint`). → Vrai, et sans conséquence : `-m` est une soupape pour le
  cas rare où l'utilisateur veut imposer un message, pas un mode courant. Le
  ticket existe précisément parce qu'il ne veut **pas** rédiger de messages.
  Ajouter un frontmatter au skill est un geste d'une autre nature, hors de ce
  défaut.
