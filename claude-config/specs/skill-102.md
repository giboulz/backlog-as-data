---
id: SKILL-102
title: mature ne resout pas le ticket cross-repo : brancher le verbe resolve de preflight
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-02
---

# SKILL-102 — `/mature` s'arrête sur son cas nominal : le ticket d'un autre dépôt

## Problème

`/mature` ne mature que les tickets du **projet courant**. Son § Arguments impose :

```
✗ <TICKET-ID> est absent du backlog de ce projet — lot non exécuté.
```

et [SKILL-98](skill-98.md) § Hors-scope l'assume explicitement (« Pas de résolution
cross-repo du ticket à maturer … Maturer le ticket d'un autre dépôt = ouvrir une
session dans ce dépôt »).

**Ce Hors-scope est faux sur le cas le plus fréquent.** Le `CLAUDE.md` global, § « Où
ouvrir le ticket », veut qu'un ticket vive là où vit son livrable : un ticket dont le
livrable est un skill global s'ouvre **dans `$HOME/.claude`**, *quel que soit le
dépôt depuis lequel on travaille*. Maturer un `SKILL-NN` depuis une session ouverte
ailleurs n'est donc pas un cas de bord — c'est le **cas nominal**, et
`rules/maturation.md` le dit déjà de la maturation en général (contrôle 5 : « En
cross-repo c'est le **cas nominal** : la spec s'écrit depuis une session ouverte
ailleurs »).

**Constaté** le 2026-09-02, à la toute première invocation réelle du skill :
`/mature SKILL-98 SKILL-99`, lancé depuis une session `backlog-cli`, s'arrête sur
l'id absent. La passe n'a abouti qu'en posant à la main l'hypothèse
`<RACINE_PROJET>` = `$HOME/.claude` — un contournement que le skill n'autorise
nulle part. À rejouer :

```bash
cd <un projet qui n'est pas ~/.claude> && node "$HOME/.claude/tools/backlog/backlog.mjs" list
```

→ aucun `SKILL-NN` n'y figure.

## Décision

Brancher `/mature` sur l'outil de résolution **qui existe déjà**, plutôt que de lui
faire deviner un dépôt : `tools/sdd/preflight.mjs`, verbe `resolve`, celui-là même
que `/sdd-run-ticket` appelle à son Étape 1.

```bash
PREFLIGHT="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd','preflight.mjs'))")"
node "$PREFLIGHT" resolve --ticket "<TICKET-ID>" --session-root "$(git rev-parse --show-toplevel)"
```

Il scanne la racine de session **et** le dépôt harnais `$HOME/.claude`, et rend un
JSON portant `targetRoot`, `specPath`, `absoluteSpecPath`, `status` — exactement les
valeurs dont l'Étape 1 de `/mature` a besoin pour résoudre `<RACINE_PROJET>` au lieu
de le présumer. ⛔ Ne rien recoder : c'est le point de la manœuvre, et
`/sdd-run-ticket` a déjà payé le prix de cette mécanique
([SKILL-13](skill-13.md), [SKILL-09](skill-09.md)).

Deux questions étaient laissées **ouvertes** à l'ouverture du ticket. Elles sont
tranchées au § Portée — **(1)** en D3, **(2)** en D4 :

1. **Un lot peut-il mélanger deux dépôts ?** `resolve` travaille ticket par ticket ;
   rien n'interdit qu'un lot en rende deux `targetRoot` différents. Soit on
   l'autorise et chaque commande porte son propre `cd`, soit on l'interdit et on
   stoppe en le disant. Les deux se défendent ; le silence, non.
2. **Que devient l'arrêt actuel ?** Il ne disparaît pas : un id introuvable **dans
   aucune** des racines scannées doit toujours stopper le lot entier. C'est son
   message qui change — il doit nommer les racines réellement scannées, comme le
   fait déjà `preflight` lui-même.

⚠️ La ligne `Repo` du § Récap devra afficher le dépôt cible **avant** toute
mutation, au même titre que le récap de `/sdd-run-ticket` : c'est le seul endroit
où un changement de dépôt devient visible pour l'utilisateur.

## Portée

**Deux fichiers, aucun neuf.**

| Fichier | Ce qui change |
|---|---|
| `commands/mature.md` | § Substitutions, § Arguments, § Étape 1, les six sites de `<RACINE_PROJET>`, § Récap |
| `__tests__/mature-skill-coherence.test.js` | familles neuves `MAT32`…`MAT37` |

⚠️ **Aucun plafond de taille ne mesure `commands/mature.md`** — constaté :

```bash
cd "$HOME/.claude" && grep -n "mature\.md" __tests__/skill-size-ceiling-coherence.test.js
```

→ aucune occurrence (les `PLAFOND_*` couvrent `sdd-run-ticket.md`, `prompts/`,
`steps/`, `CLAUDE.md`, `rules/`). Ce ticket allonge le skill sans franchir de
plafond, et n'en crée pas un — voir § Hors-scope.

### D1 — L'Étape 1 résout le dépôt au lieu de le présumer

`## Étape 1 — Constituer le lot` appelle `preflight resolve` **une fois par id du
lot**, avant tout autre appel, et lit `targetRoot` du JSON. Elle ne commence plus
par un `list` : `list` suppose le dépôt résolu, c'est précisément ce qui manque.

```bash
PREFLIGHT="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd','preflight.mjs'))")"
SESSION_ROOT="$(git rev-parse --show-toplevel)"
node "$PREFLIGHT" resolve --ticket "<TICKET-ID>" --session-root "$SESSION_ROOT"
```

`resolve` scanne **deux** racines : `--session-root`, puis le dépôt harnais
`$HOME/.claude` (`resolveTargetRoot`, `tools/sdd/preflight.mjs`). C'est cette
seconde racine qui ferme le défaut : un `SKILL-NN` est trouvé depuis n'importe
quelle session.

⛔ **`git rev-parse --show-toplevel` peut échouer** — session ouverte hors d'un
dépôt git. `resolve` exige `--session-root` et sort en **code 2** sans lui
(« Arguments requis manquants »). Dans ce cas : **stopper**, en disant que le lot
n'est pas résoluble hors d'un dépôt git, et ne pas fabriquer une racine de repli.

### D2 — `<RACINE_PROJET>` devient `<RACINE_CIBLE>`, sur ses six sites

Le placeholder change de **nom** parce qu'il change de **sens** : ce n'est plus « la
racine du projet courant » mais « la racine du dépôt qui possède le ticket », lue du
JSON. Renommer force la relecture de chaque site ; le redéfinir en silence
laisserait six commandes vraies par accident. Les six, constatés :

```bash
cd "$HOME/.claude" && grep -n "RACINE_PROJET" commands/mature.md
```

→ § Substitutions (l. 21) · Étape 1 `list` (l. 91) · Étape 2 `escalations`
(l. 106) · Étape 4 `escalations close` (l. 164) · Étape 5.5 template challenger
(l. 349) · Étape 6 `mature` (l. 405). **Aucune assertion des tests actuels ne
s'ancre sur ce nom** (`grep -n "RACINE_PROJET" __tests__/mature-skill-coherence.test.js`
→ vide) : le renommage ne peut pas casser une famille existante, et c'est
exactement pourquoi D7 en ajoute une.

Le § Substitutions gagne aussi **`<RACINE_SESSION>`** — la valeur de
`--session-root`, distincte de la cible et jamais confondue avec elle.

### D3 — Question (1) tranchée : **un lot est mono-dépôt**

Si les ids du lot ne rendent pas tous le même `targetRoot`, **stopper** en nommant
les deux racines et les ids qui les portent, sans rien muter. Deux invocations
successives sont l'issue.

Motif — le coût de l'autoriser n'est pas dans l'Étape 1 mais **en aval**, sur quatre
régimes qui deviennent tous pluriels : `escalations` tournerait par racine et son
intersection avec le lot deviendrait par racine ; le template challenger de
l'Étape 5.5 porte **une** ligne `Racine du projet`, et un challenger vierge lisant
le code de deux dépôts n'a plus de « projet » à confronter ; le § Récap et le rappel
de commit passeraient de deux dépôts possibles à N. Le bénéfice, lui, est
hypothétique : la forme réelle du geste (SKILL-98 § Problème) est une vague de
tickets **d'un même projet**.

⚠️ Ce refus est **distinct** de la mutation cross-dépôt du régime (d), qui reste
autorisée : elle ouvre un ticket dans `$HOME/.claude` sans que ce ticket entre dans
le lot. Un lot mono-dépôt n'interdit pas d'écrire ailleurs, il interdit de
**maturer** des tickets de deux dépôts en une passe.

### D4 — Question (2) tranchée : l'arrêt est **relayé**, jamais réécrit

L'arrêt sur id introuvable **subsiste** et reste total (le lot n'est jamais exécuté
à moitié). Mais son message n'est plus rédigé par le skill : `resolve` sort en
**code 1** avec un stderr qui nomme déjà les racines réellement scannées et propose
trois pistes. Le skill **relaie ce stderr tel quel et stoppe** — même contrat que
`/sdd-run-ticket` § Étape 1 (« relaie le message tel quel et stoppe — il dit la
vérité sur ce qui a été scanné »). Le gabarit actuel du § Arguments
(`✗ <TICKET-ID> est absent du backlog de ce projet — lot non exécuté.`) est
**supprimé** : une seconde formulation du même arrêt diverge dès que `preflight`
change la sienne.

⛔ **Effet de bord à refermer dans le même geste.** Ce stderr se termine par
« → Il vit dans un TROISIÈME repo ? relance avec `--repo <chemin absolu>` ». Relayé
tel quel par un skill qui n'a pas ce drapeau, il prescrit l'impossible. `/mature`
gagne donc **`--repo <chemin>`**, optionnel, passé **verbatim** à `resolve` — même
sémantique que chez `/sdd-run-ticket` : présent, il désactive la recherche et
`resolve` ne scanne que cette racine.

### D5 — Ce que le JSON ne doit **PAS** être lu pour

Le JSON de `resolve` est taillé pour `/sdd-run-ticket`. Trois champs y sont des
pièges pour `/mature`, et le skill doit l'écrire **explicitement** — les lire par
symétrie casserait le verbe sur son cas nominal :

| Champ | Pourquoi `/mature` l'ignore |
|---|---|
| `guards.specOnMain` | vrai seulement si la spec est sur `main` **et** son statut y vaut `todo\|wip` (`checkSpecOnMain`). Un ticket `maturing` — l'entrée normale de `/mature` — le rend **false**. Le lire comme une gate refuserait chaque ticket à maturer |
| `guards.statusGate` | rend `already-shipped` sur une re-maturation, régime que `/mature` admet explicitement (§ Étape 1). Le lire comme une gate casserait la fermeture d'escalade |
| `review` | `resolve` pose le défaut `light` **dans le consommateur** (`info.review \|\| 'light'`) : un ticket sans `review` rend `light` comme s'il en portait un. `/mature` **pose** le triplet, il ne le lit pas — s'en servir ferait passer une valeur fabriquée pour une donnée |

`worktreePath`, `branch` et `guards.worktree*` ne concernent que le montage d'un
worktree d'implémentation : sans objet ici. `mode` est **utilisable**, et seulement
pour la ligne `Repo` de D6.

### D6 — Le § Récap gagne sa ligne `Repo`

Une ligne, avant `Lot`, sur le modèle du récap de `/sdd-run-ticket` :

```
  Repo       : <RACINE_CIBLE>   ← même dépôt que la session | ⚠️ CROSS-REPO
```

C'est le seul endroit où un changement de dépôt devient visible **avant** la
première mutation. Le marqueur se lit du champ `mode` (`same-repo` / `cross-repo`).

### D7 — Non-régression, énumérée

`MAT1`…`MAT31` restent vertes **sauf** celles que ce ticket invalide, et il n'y en a
qu'une catégorie : aucune. Vérifié par le `grep` de D2 — aucune famille ne s'ancre
sur `<RACINE_PROJET>`, sur le gabarit d'arrêt du § Arguments, ni sur le `list` de
l'Étape 1. `MAT3` (§ Arguments, deux régimes d'appel) ancre sur `<ID...>` et
« sans argument », deux tournures que ce ticket **conserve** ; l'ajout de `--repo`
ne les touche pas. `MAT5` (aucun `~/` littéral) couvre les blocs neufs, qui
résolvent par `homedir()`.

## Hors-scope

- **Aucun plafond de taille pour `commands/mature.md`.** Constat en § Portée : il
  n'en a pas, et ce ticket n'en crée pas. Les plafonds existants gardent des
  surfaces chargées à **chaque** session (`CLAUDE.md`, `rules/`) ou le poste fixe le
  plus lourd d'un orchestrateur (`sdd-run-ticket.md`) ; un skill lu à l'invocation
  n'est ni l'un ni l'autre — même arbitrage qu'au § Hors-scope de
  [SKILL-98](skill-98.md), inchangé.
- **`tools/sdd/preflight.mjs` n'est pas touché.** Ce ticket en fait un **second
  consommateur**, il ne l'étend pas. Si un besoin de `/mature` manquait au verbe
  `resolve`, ce serait un ticket sur l'outil, pas une rustine dans le skill.
- **Le verbe `locate` n'est pas utilisé.** Il localise le worktree d'un
  implémenteur et son SHA : `/mature` ne spawne aucun implémenteur.
- **Les quatre défauts de [SKILL-101](skill-101.md) ne sont pas traités ici** —
  dosage, spawn, gabarit de récap, Étape 6. Ce ticket touche le § Récap (D6) et
  SKILL-101 aussi (sa ligne `Ouverture`) : les deux modifications sont disjointes
  (lignes différentes de la même section) et l'ordre de livraison est libre, mais
  le second livré rebasera sur le premier.
- **Aucune résolution cross-repo pour `/backlog`.** Le wrapper mince du CLI reste
  sur le projet courant ; seul `/mature` gagne la résolution.

## Tests

Dans `__tests__/mature-skill-coherence.test.js` — le fichier est nommé d'après son
**sujet** et c'est son troisième ticket ; ⛔ ne pas en ouvrir un par ticket.
Familles neuves `MAT32` à `MAT37`, à la suite de `MAT31`. Chaque cas nomme la
**mutation-témoin** qui doit le faire rougir.

1. **`MAT32` — l'Étape 1 appelle réellement `preflight resolve` (D1).** La section
   `## Étape 1` contient l'appel CLI `preflight.mjs" resolve` **et** le drapeau
   `--session-root`. Ancrer sur l'**appel**, pas sur la sous-chaîne « resolve » en
   prose (même ancrage robuste que `MAT6` pour `escalations`). Deux assertions.
   ⚠️ Mutation : retirer la ligne d'appel en laissant la mention en prose → rouge.
2. **`MAT33` — le `list` seul ne suffit plus (D1).** La section `## Étape 1` ne
   commence plus par `backlog.mjs" list` comme unique commande : si `list` y
   subsiste, il est **après** l'appel `resolve` (comparaison d'index dans la
   section). ⚠️ Mutation : remettre `list` en tête et retirer `resolve` → rouge.
3. **`MAT34` — `<RACINE_PROJET>` a disparu du skill (D2).** Zéro occurrence de
   `RACINE_PROJET` dans `commands/mature.md`, et au moins une de `RACINE_CIBLE`.
   Deux assertions — l'absence seule laisserait passer un renommage vers un nom
   quelconque. ⚠️ Mutation : rétablir un seul des six sites → rouge. C'est le test
   qui rend le renommage mécaniquement complet, là où aucune famille existante ne
   le voyait.
4. **`MAT35` — le lot est mono-dépôt (D3).** La section `## Étape 1` porte l'arrêt
   sur `targetRoot` divergents **et** l'issue (deux invocations). Deux assertions.
   ⚠️ Mutation : retirer la phrase d'arrêt → rouge.
5. **`MAT36` — l'arrêt est relayé, et `--repo` existe (D4).** Trois assertions :
   la section `## Étape 1` prescrit de **relayer** le message de l'outil ; le
   gabarit `est absent du backlog de ce projet` a disparu du fichier ; le
   § Arguments déclare `--repo`. ⚠️ Mutations : réintroduire le gabarit supprimé →
   rouge ; retirer `--repo` du § Arguments → rouge (le message relayé le
   prescrirait sans qu'il existe).
6. **`MAT37` — les trois pièges du JSON sont écrits (D5).** Une assertion **par
   champ** — `specOnMain`, `statusGate`, `review` —, trois `it()` distincts : une
   assertion unique les laisserait disparaître à moitié sans rougir (même raison
   que `MAT9` pour les deux issues du diagnostic). ⚠️ Mutation : supprimer la ligne
   `review` du tableau → rouge. C'est la famille la plus utile du lot : ces trois
   pièges sont de la prose qu'aucun autre test ne protège, et les lire casserait
   le verbe sur son cas nominal.

**Non-régression** : `MAT1`…`MAT31` restent vertes, sans retouche (D7 en donne le
constat et la raison). La suite complète du dépôt reste verte.

## Vérification

1. **Environnement.** Un worktree de `claude-config` vit en
   `<home>/claude-config-wt/<nom>`, **hors** de l'arborescence du dépôt, et
   `node_modules/` y est gitignoré : `npm install` y est un préalable explicite à
   `npm test`. Constater plutôt que présumer :

   ```bash
   node -e "console.log(require.resolve('vitest/package.json'))"
   ```

2. **Suite complète verte**, depuis la racine du worktree :

   ```bash
   npm install && npm test
   ```

3. **Le renommage est complet** — zéro survivant, et le nouveau nom présent :

   ```bash
   cd "$HOME/.claude" && grep -c "RACINE_PROJET" commands/mature.md ; grep -c "RACINE_CIBLE" commands/mature.md
   ```

   Attendu : `0` puis un entier ≥ 1.

4. **L'outil répond bien depuis un dépôt tiers** — c'est le défaut que ce ticket
   ferme, et il se constate hors de `claude-config` :

   ```bash
   cd <un dépôt qui n'est pas ~/.claude> && node "$HOME/.claude/tools/sdd/preflight.mjs" resolve --ticket SKILL-102 --session-root "$(git rev-parse --show-toplevel)"
   ```

   Attendu : code 0, `targetRoot` = le chemin de `$HOME/.claude`.

5. **Les mutations-témoins des 6 familles** sont appliquées une à une, chacune
   constatée **rouge**, puis annulée — retour au vert vérifié. Le rapport final les
   liste avec leur résultat réel, jamais annoncé sans avoir été observé.

## Escalades (D10)

### E1 (constat d'Étape 6.6) — le § Portée ferme sa liste à deux fichiers, et le ticket en touche trois
→ Traitée par SKILL-104 (2026-09-02).

**Source inhabituelle, à dire d'emblée** : cette escalade ne vient ni d'une
disposition `escaladé — E1` du registre (les six findings sont `corrigé`), ni d'une
déclaration de première passe. Elle vient d'un **constat de l'orchestrateur à
l'Étape 6.6**, en croisant le diff avec le § Portée. `/sdd-run-ticket` § Étape 6.6.5
n'énumère pas cette source ; l'escalade est écrite quand même, parce que sans elle
l'information se perdrait avec la session — et le manque est signalé comme tel.

**Ce que la gate a trouvé.** Le finding 6 du registre (deux relecteurs sur trois)
constate que `specs/skill-98.md` § Hors-scope porte une clause que ce ticket rend
fausse — « Pas de résolution cross-repo du ticket à maturer … Maturer le ticket
d'un autre dépôt = ouvrir une session dans ce dépôt » — sans bandeau de
supersession. L'implémenteur l'a **corrigé**, en posant le bandeau. Le diff touche
donc trois fichiers :

```bash
git -C "<worktree>" diff --name-only main...HEAD
```

→ `__tests__/mature-skill-coherence.test.js` · `commands/mature.md` ·
**`specs/skill-98.md`**.

Or le § Portée de cette spec ouvre sur « **Deux fichiers, aucun neuf** » et les
énumère dans un tableau fermé, dont `specs/skill-98.md` est absent. La clause est
fausse.

**Pourquoi l'implémenteur ne pouvait pas la corriger.** Corriger *la clause*
supposait d'élargir le § Portée — le *quoi*. Il a fait l'inverse : appliqué la
correction et laissé la clause fausse. Les deux issues étaient mauvaises pour lui,
et c'est le signe que la décision ne lui appartenait pas.

⚠️ **Précédent en sens contraire, à ne pas passer sous silence** :
[SKILL-94](skill-94.md) `E1 (finding 5)` — encore ouverte — a sanctionné exactement
la situation inverse, un ticket qui touche un cinquième fichier hors d'un § Portée
fermé à quatre. Deux cycles plus tôt dans cette même session, l'implémenteur de
[SKILL-98](skill-98.md) a d'ailleurs **refusé** d'élargir pour ce motif. La
divergence de conduite entre les deux cycles est elle-même une donnée : la règle
n'est pas assez écrite pour produire le même geste deux fois.

**Issues possibles, non tranchées.**

1. **Garder la correction et amender le § Portée** — la liste passe à trois
   fichiers, avec `specs/skill-98.md` et son motif (le bandeau qu'impose la
   convention de supersession). La spec redevient vraie sur le diff livré.
2. **Retirer le bandeau** et le porter par un ticket séparé, restaurant un § Portée
   à deux fichiers. Coût : le dépôt reste self-contradictoire entre la livraison de
   ce ticket et celle du suivant — un challenger vierge ou une maturation ouvrant
   `specs/skill-98.md` y lirait une doctrine que le dépôt vient d'invalider.
3. **Écrire la règle générale** plutôt que d'arbitrer ce cas : un § Portée fermé
   n'a pas à énumérer le bandeau de supersession, qui est un geste **prescrit par
   la convention** et non une décision de portée. Trancherait aussi, rétroactivement,
   la nature de l'escalade `E1 (finding 5)` de SKILL-94.

**Diagnostic de méthode — contrôle 4.** « Relire ses propres clauses les unes
contre les autres. Ne jamais écrire « X est inchangé » ou « sans retouche » sans
vérifier que le geste prescrit ne touche pas X. » Le § Problème de cette spec
**déclare fausse** une clause de `specs/skill-98.md` ; la convention de supersession
— écrite dans `commands/mature.md`, le fichier que ce ticket édite — impose alors un
bandeau dans ce fichier-là. Les deux clauses sont de moi, dans la même spec, et ne
se sont jamais relues l'une contre l'autre. Le contrôle existe et couvre exactement
ce défaut : aucun ticket `SKILL-NN` sur la méthode n'est requis pour refermer cette
escalade.

⚠️ **Un manque distinct, à ne pas confondre avec le diagnostic ci-dessus.**
`/sdd-run-ticket` § Étape 6.6.5 n'admet que deux sources d'escalade — une
disposition du registre, une déclaration de première passe. Le constat que
l'orchestrateur fait **lui-même** en croisant le diff avec le § Portée n'en est pas
une, alors que c'est exactement ce qui a produit cette entrée. Ce manque ne relève
pas de la méthode de maturation mais du skill d'exécution : il vaut son propre
ticket, à ouvrir séparément.

**Arbitrage (2026-09-02).** Issue **3** retenue : écrire la **règle générale** —
un geste que le dépôt prescrit par convention n'est pas une décision de portée, et
n'a donc pas à figurer dans un § Portée fermé. Portée par [SKILL-104](skill-104.md).

**L'issue 1 a été écartée en cours d'exécution, et le motif compte.** Amender le
§ Portée aurait supposé de réécrire une section d'une spec `shipped` — ce que la
convention de ce dépôt interdit (« spec livrée = compte rendu daté … il ne réécrit
pas la section », `commands/mature.md` § Étape 5). Surtout, elle devient **sans
objet** : sous la règle de l'issue 3, le bandeau posé dans `specs/skill-98.md` n'est
pas un item de portée, donc « **Deux fichiers, aucun neuf** » est **vrai tel
qu'écrit**. L'arbitrage ne corrige pas la clause — il la rend juste, et c'est
pourquoi le § Portée n'est pas touché.

**L'issue 2 est écartée** : retirer le bandeau laisserait `specs/skill-98.md`
prescrire, jusqu'à la livraison suivante, une doctrine que le dépôt vient
d'invalider.

⚠️ **Ce que cet arbitrage ne fait PAS.** Il ne referme pas
[SKILL-94](skill-94.md) `E1 (finding 5)` : les deux fichiers de trop y étaient des
**plafonds de taille franchis** — un dépassement qui suppose une décision, pas un
geste prescrit sans latitude. Il lui donne seulement le critère qui lui manquait.
La frontière entre les deux est précisément ce que SKILL-104 doit borner, et son
§ Décision le dit.
