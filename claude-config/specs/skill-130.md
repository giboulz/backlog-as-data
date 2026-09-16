---
id: SKILL-130
title: Critere doc-only : le predicat de la condition 2 porte sur le ROLE (mode d emploi), pas sur la lecture
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-13
---

# SKILL-130

## Problème

[SKILL-124](skill-124.md) a livré le critère « doc-only » qui décide si `/mature`
propose `review: none`. Sa **condition 2** est fausse sur la classe de fichiers la
plus fréquente du corpus. Texte livré, `commands/backlog.md` § Étape 1, puce
« Quand choisir `none` » — constat :

```bash
cd "$HOME/.claude" && sed -n '/Quand choisir .none/,/Quand choisir .deep/p' commands/backlog.md
```

- **condition 1** : « tous les fichiers que le § Portée met en écriture sont de la
  documentation — `specs/**`, `*.md`, un changelog, un README » ;
- **condition 2** : « **aucun** d'eux n'est lu par un agent ni exécuté par un outil
  **au cours d'un cycle** ».

Une spec **est** lue par un agent au cours d'un cycle, et par deux acteurs plutôt
qu'un :

```bash
cd "$HOME/.claude" && grep -n "Spec de référence" commands/sdd-run-ticket.md
cd "$HOME/.claude" && grep -n "ABSOLUTE_SPEC_PATH" prompts/reviewer.md | head -3
```

→ le relecteur la reçoit comme `Spec de référence (contrat)`, l'implémenteur comme
`Spec (absolu)`. Lue littéralement, la condition 2 exclut donc `specs/**` que la
condition 1 venait d'inclure : **aucun ticket touchant une spec n'est jamais
doc-only**, et le cran est mort-né pour les cas mêmes que le § Problème de
SKILL-124 chiffrait (NAV-20 : 6 specs ; ANALYTICS-15 : 4 specs).

Défaut trouvé par la gate de revue de SKILL-124 (finding 5, **bloquant**, 2
relecteurs sur 3), escaladé en **E1** faute d'autorité pour trancher, puis arbitré
le 2026-09-13 — l'entrée close et son arbitrage sont dans
[`specs/skill-124.md`](skill-124.md) § Escalades (D10). Diagnostic de méthode posé
à la fermeture : **contrôle 4** de `rules/maturation.md`.

## Décision

**L'arbitrage est déjà rendu** (`specs/skill-124.md`, § Escalades (D10), entrée
`E1 (finding 5)`, bloc « Arbitrage (2026-09-13) ») : issue 1, les issues 2, 3 et 4
écartées. Ce ticket **applique** cet arbitrage, il ne le rouvre pas.

### Le prédicat porte sur le rôle, pas sur la lecture

La condition 2 cesse de demander *si un agent lit le fichier* et demande *à quel
titre il le lit* : un fichier est exclu de « documentation » quand il **prescrit une
conduite** à un agent qui l'exécute — quand il est lu **comme mode d'emploi**. Ce
que le fichier raconte, et non le fait qu'il soit ouvert.

La frontière ainsi posée est celle que le dépôt applique déjà de fait :

| Lu par un agent | À quel titre | Verdict |
|---|---|---|
| `commands/**`, `prompts/**`, `steps/**`, `rules/**`, `CLAUDE.md` | ils **prescrivent une conduite** | pas de la documentation |
| `specs/**` | elle porte le **contrat** d'un cycle — ce qu'il faut construire, pas comment se conduire | documentation |

### Pourquoi les conditions 1 et 2 cohabitent, une fois le prédicat corrigé

C'est le contrôle 4 appliqué à la liste elle-même — celui que le diagnostic de l'E1
désigne comme manquant. Les deux conditions **ne classent pas** par le même moyen,
et c'est voulu : la condition 1 est un **filtre** par extension et par emplacement,
la condition 2 est le **test décisif** par le rôle. Elles sont **cumulatives** : un
`commands/foo.md` passe la 1 (c'est un `*.md`) et échoue la 2 (il prescrit une
conduite) → pas doc-only, ce qui est correct. Un `specs/nav-18.md` passe les deux →
doc-only, ce qui est le comportement attendu et que ce ticket rétablit.

⛔ La condition 1 n'est donc **pas** à réécrire, et ce ticket n'y touche pas : une
liste d'extensions n'est fausse que si on la lit comme suffisante, et le mot
« cumulatives » dit déjà qu'elle ne l'est pas.

### `specs/skill-124.md` est une spec livrée : bandeau, pas réécriture

Le § Décision de SKILL-124 (`shipped`) porte le critère dans sa version fausse. La
convention du dépôt — `commands/mature.md`, § Étape 5, « Spec livrée = compte rendu
daté, pas contrat vivant » — veut qu'un ticket qui supersède une décision d'une
spec livrée pose un **bandeau d'une ligne en tête de la section supersédée**, et ne
réécrive pas la section. Ce geste remplit les trois conditions de la **portée
conventionnelle** (`rules/maturation.md`) : convention nommée et citable,
déclencheur déterminé, aucune alternative légitime. Il n'est donc **pas** listé au
§ Portée ci-dessous, et sa présence dans le diff n'est pas un dépassement.

Section visée : `specs/skill-124.md:95`,
`### Le critère lui-même — trois conditions, et une exclusion qui est le cœur`.
Forme, celle que `MAT43` vérifie déjà pour `specs/skill-99.md` — blockquote, en
tête de section :

```
> ⚠️ **Supersédé par SKILL-130** — la condition 2 porte désormais sur le rôle du fichier.
```

## Portée

**Deux fichiers, aucun neuf.**

| Fichier | Ce qui change |
|---|---|
| `commands/backlog.md` | § Étape 1, puce « Quand choisir `none` » : la **condition 2** et la phrase d'exclusion qui la commente |
| `__tests__/mature-skill-coherence.test.js` | famille neuve `MAT48`, à la suite de `MAT47` |

⚠️ **Aucun plafond de taille ne mesure `commands/backlog.md`** — re-constaté :

```bash
cd "$HOME/.claude" && grep -n "PLAFOND_[A-Z_]* =" __tests__/skill-size-ceiling-coherence.test.js
```

→ cinq plafonds, sur `commands/sdd-run-ticket.md`, `prompts/`, `steps/`, `CLAUDE.md`
et `rules/`. La puce ne grossit d'ailleurs pas : elle remplace une clause par une
autre de longueur comparable.

### D1 — La condition 2 change de prédicat

Dans la puce « Quand choisir `none` » de `commands/backlog.md` § Étape 1, la
condition 2 cesse de dire « lu par un agent ni exécuté par un outil **au cours d'un
cycle** » et dit que le fichier **prescrit une conduite** à un agent qui l'exécute —
qu'il est lu **comme mode d'emploi**. La locution `au cours d'un cycle`, dont
l'unique occurrence du dépôt hors `specs/` est cette ligne, **disparaît** :

```bash
cd "$HOME/.claude" && grep -rn "au cours d'un cycle" commands/ prompts/ steps/ rules/ __tests__/ CLAUDE.md
```

→ une seule ligne aujourd'hui, `commands/backlog.md:83`.

### D2 — L'exclusion nomme les deux bords, pas seulement celui qui exclut

La phrase d'exclusion de la puce dit déjà ce qui **sort** (`claude-config` :
`commands/**`, `prompts/**`, `steps/**`, `rules/**`, `CLAUDE.md`). Elle gagne le
bord **entrant**, qui est l'objet même de ce ticket : `specs/**` **reste** de la
documentation — une spec est le **contrat** d'un cycle, pas la conduite d'un agent —
bien que l'implémenteur et les relecteurs la lisent.

⚠️ Sans cette moitié, rien dans le texte ne distingue la version corrigée de la
version fausse pour un lecteur qui ne connaît pas l'escalade : c'est précisément
`specs/**` qui a produit le défaut, et c'est le seul cas que le critère doit
trancher explicitement.

### D3 — Ce que ce ticket ne change pas

- **La condition 1 et la condition 3 sont inchangées**, pour la raison écrite au
  § Décision (filtre vs test décisif, cumul).
- **`commands/mature.md` n'est pas touché.** Il ne porte que la mécanique de
  proposition et le **renvoi** vers `/backlog` ; le critère n'y est pas, et
  `MAT45` interdit mécaniquement qu'il y arrive (assertion d'absence de la locution
  « livrable exécutable » sur le fichier entier). Y écrire quoi que ce soit du
  critère ferait rougir `MAT45` — c'est le garde-fou fonctionnant comme prévu, pas
  un obstacle à contourner.
- **`rules/maturation.md` n'est pas touché.** Sa phrase de renvoi désigne déjà
  `commands/backlog.md` comme domicile du contenu de l'échelle `review` (`MAT31`) :
  ce ticket écrit **dans** la cible du renvoi.
- **Les trois `it()` de `MAT44` restent verts sans retouche** — et c'est le défaut
  que `MAT48` vient combler : ils vérifient la **présence** de la puce, de la
  locution « livrable exécutable » et des dossiers du cas fondateur, jamais le
  **prédicat** de la condition 2. Le changement de D1 les laisse tous les trois
  verts ; sans `MAT48`, il ne serait gardé par rien.
- **Aucune rétro-maturation** : les tickets déjà maturés ne sont pas re-examinés.

## Hors-scope

- **L'arbitrage n'est pas rouvert.** Les issues 2, 3 et 4 de l'entrée E1 ont été
  écartées le 2026-09-13 ; les re-proposer serait re-litiguer une décision prise.
- **Aucune détection mécanique du diff.** Inchangé depuis
  [SKILL-124](skill-124.md) § Hors-scope : rien ne classe des fichiers
  automatiquement, ni à la maturation ni à l'intégration. Le critère est lu par
  l'orchestrateur et arbitré par l'utilisateur.
- **`commands/sdd-run-ticket.md` n'est pas modifié.** Le traitement du dosage
  `none` (§ Étape 6.2, § Étape 6.8) est déjà écrit et testé ; ce ticket ne change
  que **qui** se voit proposer ce dosage.
- **Le vocabulaire `none|light|deep` et le CLI ne bougent pas.** La ligne d'usage
  `mature <ID> --review <none|light|deep>`, que `F4`
  (`__tests__/commands-shape-coherence.test.js`) lit comme source canonique, n'est
  pas touchée.
- **Pas de généralisation à d'autres dépôts.** `claude-config` reste le seul cas
  fondateur nommé ; la règle « la convention se cherche dans le dépôt où le ticket
  est livré » s'applique telle quelle ailleurs.

## Tests

Dans `__tests__/mature-skill-coherence.test.js` — le fichier est nommé d'après son
**sujet** et c'est son sixième ticket ; ⛔ ne pas en ouvrir un par ticket. Famille
neuve `MAT48`, à la suite de `MAT47`. Chaque cas nomme la **mutation-témoin** qui
doit le faire rougir.

Les assertions des cas 1 et 2 sont **bornées à la puce** par le helper
`extractBulletContaining` (`__tests__/mature-skill-coherence.test.js:78`), jamais à
la section `## Étape 1` entière — même discipline que `MAT44` it#3, et pour la même
raison : la section porte dix puces, dont plusieurs parlent de fichiers et de
lecture.

⚠️ **Ancres choisies pour être discriminantes, constat à l'appui.** « mode d'emploi »
seul est **déjà** dans la puce livrée (`commands/backlog.md:88`, « un mode d'emploi
faux casse un cycle ») : une assertion sur cette locution serait **verte d'avance**
et ne prouverait rien. D'où les trois ancres ci-dessous, toutes à **zéro
occurrence** dans le fichier aujourd'hui :

```bash
cd "$HOME/.claude" && grep -c "comme mode d'emploi" commands/backlog.md ; grep -c "prescrit une conduite" commands/backlog.md ; grep -c "contrat" commands/backlog.md
```

→ `0`, `0`, `0`.

1. **`MAT48` — la condition 2 porte sur le RÔLE (D1).** Deux `it()` distincts, une
   assertion par bord : une assertion unique en laisserait disparaître une sans
   rougir (même raison que `MAT9`, `MAT37` et `MAT44`).
   - la puce porte **`comme mode d'emploi`** ou **`prescrit une conduite`** — au
     moins l'une des deux, l'implémenteur choisissant la formulation ;
   - la puce ne porte **plus** `au cours d'un cycle` — assertion `.toBe(false)` :
     c'est le quantificateur indéfini qui a produit l'E1, et sa disparition est la
     moitié observable du changement.

   ⚠️ Mutation-témoin : réintroduire `au cours d'un cycle` dans la puce → rouge sur
   la seconde ; retirer la formulation de rôle en laissant le reste → rouge sur la
   première.
2. **`MAT48` — `specs/` est nommé du côté documentation (D2).** Un `it()` : la puce
   porte la locution **`contrat`**, l'ancre du bord entrant (zéro occurrence dans le
   fichier aujourd'hui, donc discriminante). ⚠️ Mutation-témoin : corriger la
   condition 2 **sans** ajouter la phrase sur les specs → rouge sur ce seul `it()`,
   les deux premiers restant verts — c'est exactement le demi-correctif qu'on veut
   voir refusé.
3. **`MAT48` — le bandeau de supersession est posé sur `specs/skill-124.md`.** Deux
   `it()`, sur le modèle **exact** de `MAT43` (qui garde les deux bandeaux de
   `specs/skill-99.md`) : la forme blockquote
   `> ⚠️ **Supersédé par SKILL-130**`, et la **position** — la ligne qui précède
   immédiatement le bandeau, lignes vides ignorées, est le titre
   `### Le critère lui-même — trois conditions, et une exclusion qui est le cœur`.
   ⚠️ Mutation-témoin : déplacer le bandeau en tête de fichier → rouge sur
   l'assertion de position, verte sur celle de forme.
   ⛔ Ne pas le mettre dans `__tests__/skill-size-ceiling-coherence.test.js` : ce
   fichier est réservé aux plafonds de taille, on n'y mêle aucune assertion de
   prose.

**Non-régression**, nommément — et pas « toutes, sans retouche » :

- `MAT44` (les trois `it()`) reste vert **sans retouche**, et c'est **attendu** : le
  changement de D1 ne touche ni la présence de la puce, ni la locution « livrable
  exécutable », ni l'énumération du cas fondateur (D3). Si `MAT44` rougit, c'est que
  l'édition a débordé de la condition 2.
- `MAT45`, `MAT46`, `MAT47` (les trois autres familles de SKILL-124) restent verts :
  `commands/mature.md` n'est pas touché (D3).
- `MAT31` reste vert : le renvoi de `rules/maturation.md` vers `commands/backlog.md`
  n'est pas déplacé.
- `MAT43` reste vert : il est borné à `specs/skill-99.md` et au tag `SKILL-101`, que
  ce ticket ne touche pas.
- `F4` et `L1` de `__tests__/commands-shape-coherence.test.js` restent verts : la
  ligne d'usage `--review <…>` n'est pas touchée, et aucune des ancres neuves n'est
  un token gardé par `L1` (qui ne garde que `think-hard` et `ultrathink`).
- La suite complète du dépôt reste verte.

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

3. **Le quantificateur fautif a disparu, et le prédicat de rôle est là** :

   ```bash
   cd "$HOME/.claude" && grep -c "au cours d'un cycle" commands/backlog.md ; grep -Ec "comme mode d'emploi|prescrit une conduite" commands/backlog.md ; grep -c "contrat" commands/backlog.md
   ```

   Attendu : `0`, puis un entier ≥ 1, puis un entier ≥ 1.

4. **Le critère n'a pas migré dans `/mature`** — la garde de SKILL-124 (D2) tient
   toujours :

   ```bash
   cd "$HOME/.claude" && grep -c "livrable exécutable" commands/mature.md
   ```

   Attendu : `0`.

5. **Le bandeau est posé et attaché** :

   ```bash
   cd "$HOME/.claude" && grep -n -B2 "Supersédé par SKILL-130" specs/skill-124.md
   ```

   Attendu : la ligne blockquote, précédée (lignes vides ignorées) du titre
   `### Le critère lui-même …`.

6. **Les mutations-témoins des 3 cas** sont appliquées une à une, chacune constatée
   **rouge**, puis annulée — retour au vert vérifié. Le rapport final les liste avec
   leur résultat réel, jamais annoncé sans avoir été observé.

## Escalades (D10)

### E1 (finding 2) — le § Tests prescrit une recopie là où le dépôt prescrit une promotion en helper partagé
→ Traitée par SKILL-131 (2026-09-13).

**Ce que la gate a trouvé.** Le § Tests, cas 3, prescrit d'écrire l'assertion de
bandeau « sur le modèle **exact** de `MAT43` » — c'est-à-dire d'en **recopier** le
détecteur (`/^>\s*⚠️\s*\*\*Supersédé par SKILL-NN\*\*/` plus la règle de position).
Or ce dépôt a une convention nommée et écrite qui dit l'inverse, dans l'en-tête de
`__tests__/helpers/bandeau-amendement.js` :

> « Promu au **DEUXIÈME appelant réel** — seuil en vigueur dans ce dépôt
> (`prompt-blocks.js`, en-tête D3) »

Et le motif `Supersédé par SKILL-NN` a déjà **trois** porteurs indépendants avant
`MAT48` — le finding en annonçait deux, le constat en donne trois :

```bash
cd "$HOME/.claude" && grep -rn "Supersédé par" __tests__/*.js
```

→ `commands-shape-coherence.test.js:1360` (M3, SKILL-57),
`decoupe-fichier-coherence.test.js:257` (SKILL-127),
`mature-skill-coherence.test.js:1880` (MAT43, SKILL-101). `MAT48` en fait le
**quatrième**, et ces copies ont déjà divergé sur la sémantique de position
(SKILL-127 : « première ligne non vide de la section » ; MAT43 et MAT48 : « la
ligne précédente est le titre de la section »).

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Promouvoir le détecteur
exige soit un **fichier neuf** (`__tests__/helpers/bandeau-supersession.js` —
famille distincte de `bandeau-amendement.js`, dont l'en-tête sépare explicitement
les deux conventions), soit de **toucher** `MAT43` et
`decoupe-fichier-coherence.test.js` pour les faire consommer le module. Les deux
sortent du § Portée de ce ticket, qui écrit « **Deux fichiers, aucun neuf** » et
nomme `__tests__/mature-skill-coherence.test.js` comme seul fichier de test touché.
Élargir cette portée est une décision de *quoi*.

**Issues possibles, non tranchées.**

1. **Un ticket dédié** à la promotion du détecteur `Supersédé par` en helper
   partagé, avec la migration des **quatre** porteurs. Coût : un cycle de plus ;
   bénéfice : la convention du bandeau redevient corrigeable en un point, et la
   divergence de position déjà constatée se résorbe.
2. **Élargir le § Portée de ce ticket-ci** pour y faire la promotion maintenant.
   Coût : une portée rouverte après la gate, et un diff qui déborde des deux
   fichiers annoncés — exactement ce que le § Portée fermé sert à empêcher.
3. **Assumer la quatrième copie**, en écrivant dans `MAT48` pourquoi le seuil du
   dépôt n'est pas appliqué ici. Coût : la convention du « deuxième appelant réel »
   perd son caractère mécanique dès sa première exception écrite.
4. **Ne rien faire et ne rien écrire.** Coût : le constat meurt avec la session,
   et la prochaine famille de bandeau recopiera une cinquième fois.

**Diagnostic de méthode** (`rules/maturation.md`, rituel de fermeture d'une E1) :
**contrôle 1** — « Grep le nom, pas seulement ses porteurs connus. » Le § Tests a
été écrit en prenant `MAT43` pour modèle, **sans greper le motif du bandeau sur le
dépôt** : le grep ci-dessus, joué à la maturation, aurait montré les trois porteurs
et, à un `ls __tests__/helpers/` près, le seuil de promotion déjà écrit. `MAT43`
était le porteur **connu** ; les deux autres ne l'étaient pas.

**Arbitrage (2026-09-13) — l'issue 1 est retenue, et le compte de cette entrée
était faux.**

Le constat ci-dessus annonce « trois porteurs » et fait de `MAT48` le quatrième.
Re-constaté sans troncature à la fermeture :

```bash
cd "$HOME/.claude" && grep -rc "Supersédé par" __tests__/*.js | grep -v ":0"
```

→ **quatre fichiers**, et **cinq détecteurs indépendants** :
`commands-shape-coherence.test.js` (M3, SKILL-57) ·
`decoupe-fichier-coherence.test.js` (SKILL-127) ·
`mature-skill-coherence.test.js` (**deux** familles : `MAT43` et `MAT48`) ·
`telemetry-autostart-coherence.test.js:1422` (SKILL-121). Ce cinquième porteur
manquait ci-dessus parce que le grep y avait été joué avec un `| head` qui coupait
à dix lignes — la troncature a masqué un porteur dans l'entrée même qui reproche de
ne pas avoir grepé. Le contrôle 1 ne suffit donc pas s'il est joué sur une sortie
tronquée.

**Issue 1 retenue** : un ticket dédié, **SKILL-131**, promeut le détecteur en
helper partagé (famille `Supersédé par`, distincte de `bandeau-amendement.js` qui
porte `Amendée par [[SKILL-NN]]`) et migre ses porteurs. Motif : cinq détecteurs
qui ont **déjà divergé** sur la sémantique de position (SKILL-127 lit « première
ligne non vide de la section », `MAT43`/`MAT48` lisent « la ligne précédente est le
titre ») ne sont plus un cas limite du seuil « deuxième appelant réel » — ils en
sont la démonstration.

**Issue 2 constatée caduque** : ce ticket est `shipped`, son § Portée n'est plus
ouvrable. Issues 3 et 4 écartées — la 3 ferait de la convention une règle à
exceptions dès son cinquième porteur, la 4 perdrait le constat.
