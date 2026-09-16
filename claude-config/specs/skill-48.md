---
id: SKILL-48
title: Textes rendus faux par SKILL-26 et SKILL-41 : F0, commentaire F4, M1.4
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-22
---

# SKILL-48

## Problème

Trois textes du dépôt décrivent un état qui n'existe plus. Les trois ont été
remontés par des **gates de revue**, classés **E1** par leurs implémenteurs — à
raison : corriger exigeait d'écrire dans un fichier que la spec du ticket excluait.
Les trois escalades sont écrites dans les specs concernées ; ce ticket les traite
**d'un seul geste**, arbitrage du 2026-08-22.

⚠️ **Vérifié avant rédaction** : les trois défauts sont **toujours vivants** sur
`main`, aux emplacements indiqués.

### 1. `prompts/aggregator.md` n'est pas dans F0 (escalade E1 de SKILL-26)

- **Où** : `__tests__/commands-shape-coherence.test.js`, `EXPECTED_PROMPT_FILES`
  (~l.115). La liste est restée aux trois fichiers de SKILL-25.
- `prompts/aggregator.md`, créé par SKILL-26, n'est balayé par F1 (dollar-chiffre),
  F2 (`bash -n`), R1 et F3 que par **effet de bord** du `readdirSync` de
  `listCommandFiles()` — sans témoin déclaré. Un ticket ultérieur qui restreindrait
  ce `readdirSync` l'en sortirait **en silence**, F0 restant vert : exactement la
  régression que F0 existe pour attraper.
- **Pourquoi SKILL-26 n'a pas pu le faire** : sa § Portée attribuait ce geste à
  `impl-templates-coherence.test.js`. **La spec s'était trompée de fichier** — F0 vit
  dans `commands-shape-coherence.test.js`, qui n'apparaissait ni dans sa portée ni
  dans ses autorisations.

### 2. Le commentaire de F4 affirme le contraire de ce qui est installé (escalade E1.b de SKILL-41)

- **Où** : `__tests__/commands-shape-coherence.test.js`:565-571 — **le même fichier**
  que le point 1.
- Le commentaire, écrit par la revue de SKILL-40, dit : *« ce test ne lit PAS cette
  constante-là, donc les deux exemplaires peuvent diverger sans qu'aucun test de ce
  repo ne le voie »*. **Vrai avant SKILL-41, faux depuis M1.5.2**, qui confronte
  précisément cette ligne à `EXEC_MODELS ∪ LEGACY_EXEC_MODELS` du bundle.
- Risque concret, tel que l'escalade le décrit : un futur ticket lit F4, croit l'écart
  ouvert, et soit rouvre un ticket pour ce que M1.5.2 fait déjà, soit fait lire
  `LEGACY_EXEC_MODELS` à F4 « puisque personne ne le fait ».

### 3. `specs/skill-35.md` § M1.4 décrit une famille qui n'existe plus (escalade E1.a de SKILL-41)

- **Où** : `specs/skill-35.md`:351-364, propriété de **SKILL-35**.
- La section déclare toujours M1.4 normative (« le fichier ne contient pas
  `EXEC_MODELS` ») et affirme la mutation-témoin : *« ajouter un test `--model` ↔
  `EXEC_MODELS` → **rouge** »*.
- **C'est faux et vérifiable** : M1.5.1 fait exactement cette comparaison et la suite
  est verte.
- Les deux lectures possibles sont mauvaises : soit un lecteur conclut que le verrou
  M1.4 est cassé et le « répare » — ce qui rendrait M1.5 immédiatement rouge — soit il
  conclut que les mutations-témoins de `specs/skill-35.md` ne sont pas fiables.

### Ce qui relie les trois

Aucun n'est de la dette ancienne : les trois textes étaient **vrais** avant les
tickets qui les ont périmés. C'est la péremption qui est neuve, pas le fichier — et
c'est pour ça qu'aucun ne relevait de E2.

## Décision

**Un seul ticket, un seul commit**, parce que deux des trois vivent dans le même
fichier et que les trois disent la même chose : un texte affirme un état d'avant.

1. **F0** — ajouter `prompts/aggregator.md` à `EXPECTED_PROMPT_FILES`. Rien d'autre
   dans cette liste ; elle reste déclarée en dur (D3 : la liste vit dans le test, pas
   dans la source qu'elle contrôle).
2. **Commentaire de F4** — le réécrire pour dire ce qui est vrai aujourd'hui : M1.5.2
   confronte désormais cette ligne au bundle, l'écart est gardé. ⛔ **Ne pas faire lire
   `LEGACY_EXEC_MODELS` à F4** : c'est le geste que le § Décision 3 de SKILL-41 refuse,
   et il n'est pas rouvert ici.
3. **M1.4 de `specs/skill-35.md`** — marquer la section **levée**, avec renvoi à
   SKILL-41 et à M1.5. ⛔ **Ne pas la supprimer** : une famille de tests retirée laisse
   une trace lisible ; c'est ce qui permet de comprendre plus tard pourquoi la
   mutation-témoin annoncée ne rougit plus.

### Ce que ce ticket ne fait pas

Il ne change **aucun comportement** : ni test qui passe de vert à rouge, ni code. Il
ajoute une entrée à une liste de contrôle et corrige deux textes. C'est délibéré — le
défaut, dans les trois cas, est documentaire.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `__tests__/commands-shape-coherence.test.js` | **SKILL-27 · SKILL-03/04** | `EXPECTED_PROMPT_FILES` gagne `prompts/aggregator.md` (point 1) ; le commentaire de F4 (~l.565-571) est réécrit (point 2) |
| `specs/skill-35.md` | **SKILL-35** | § M1.4 marquée levée, avec renvoi (point 3) |

### ✅ Autorisations écrites

Données ici pour **SKILL-27 / SKILL-03/04** (`commands-shape-coherence.test.js`) et
**SKILL-35** (`specs/skill-35.md`), **bornées** aux trois gestes du tableau. Reste
interdit : le corps des `it` de F0 autres que sa liste, toute autre famille du
fichier, et toute autre section de `specs/skill-35.md`.

⚠️ **D7 — surfaces intouchables** : la sortie JSON de `preflight.mjs`, le contrat
d'appel de `/send`, les hooks backlog, les agent-defs et leur générateur. Aucune ne
bouge.

⚠️ **Plafonds de taille** : ce ticket ne touche ni `commands/sdd-run-ticket.md` ni
`prompts/` — `PLAFOND_SKILL` et `PLAFOND_PROMPTS` sont donc **inchangés**. Si l'un
bouge, c'est que la portée a débordé : **arrêter et signaler**.

**Commit scopé, obligatoire** — `--only` sur les chemins nommés. `$HOME/.claude` est un
checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **Faire lire `LEGACY_EXEC_MODELS` à F4** (§ Décision, point 2).
- **Supprimer M1.4** au lieu de la marquer levée (§ Décision, point 3).
- **Les escalades de SKILL-44** : traitées par un ticket distinct, qui touche
  `commands/sdd-run-ticket.md`, `specs/skill-13.md` et `tools/sdd/preflight.mjs` —
  aucun fichier en commun avec celui-ci, donc les deux sont parallélisables.
- **La migration des frontmatters d'effort** (hors-scope de l'épic `prompt-hors-skill`,
  inchangé).

## Tests

Pas de fichier de test neuf : les trois gestes portent sur des tests et une spec
existants.

- **F0 couvre `prompts/aggregator.md`** — mutation-témoin : retirer l'entrée de
  `EXPECTED_PROMPT_FILES` → rouge. C'est le seul des trois points qui produise une
  assertion mécanique, et il faut la constater.
- **La suite entière reste verte** : aucun autre test ne doit bouger. Les points 2 et
  3 sont documentaires — si l'un d'eux fait rougir quoi que ce soit, la portée a
  débordé.

### ⛔ Comment écrire la mutation-témoin de F0

Trois pièges déjà pris en défaut sur la chaîne `prompt-hors-skill` — ne pas les
reproduire :

1. ⛔ Pas de `.*` en mode `s` reliant deux ancres éloignées.
2. ⛔ Pas d'`includes` qu'un titre de section suffit à satisfaire.
3. ⛔ Pas d'assertion satisfaite par de la prose préexistante : scoper l'extraction, et
   échouer explicitement si l'ancre manque.

⚠️ **La mutation est appliquée réellement au fichier, le rouge constaté, puis révoquée
par l'édition inverse.** ⛔ Jamais par `git checkout -- <fichier>`.

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence et gitignore
`node_modules/` : `npm install` y est un préalable **explicite**.

## Vérification

1. **Les trois textes disent vrai après coup**, et c'est constaté sur pièce :
   `EXPECTED_PROMPT_FILES` contient les quatre `prompts/*.md`, le commentaire de F4
   décrit M1.5.2, la section M1.4 porte sa mention de levée et son renvoi.
2. **La mutation-témoin de F0** est appliquée, le rouge constaté, puis révoquée.
3. **Aucun autre test ne bouge** : la suite est verte avant et après, au même compte.
4. **`PLAFOND_SKILL` et `PLAFOND_PROMPTS` sont inchangés** (aucun des deux fichiers
   n'est dans la portée).
5. **Le commit est scopé** aux deux chemins du § Portée — `--only`, checkout vivant :
   ni `stash` ni `clean`.

## Escalades (D10)

Gate `deep` du 2026-08-22 : R = 8 remontées → U = 4 uniques, 1 corrigé, **3 escaladés
en E1**.

⚠️ **Les trois ont la même cause racine, et elle est dans cette spec** : sa § Portée a
borné l'implémenteur à deux fichiers et, dans ces deux fichiers, à une seule liste et
une seule section. Les trois défauts ci-dessous tombent tous **juste en dehors** de ces
bornes. L'implémenteur s'est arrêté à chaque fois plutôt que d'élargir son propre
périmètre — c'est le bon geste, et c'est la spec qui doit être élargie, pas lui.

### E1 (finding 2) — le § Vérification 2 de cette spec exige un rouge mécaniquement impossible
→ Traitée par SKILL-51 (2026-08-24).

**Ce que la gate a trouvé** — les **trois** relecteurs, indépendamment. Le § Tests et le
§ Vérification 2 exigent : « retirer l'entrée de `EXPECTED_PROMPT_FILES` → **rouge** ».
C'est impossible : F0 **génère** un `it` par entrée
(`for (const rel of EXPECTED_PROMPT_FILES) it(...)`), donc retirer une entrée **supprime
son test** au lieu de le faire échouer. Mesuré : 688 tests avant, 687 après la mutation,
zéro échec, exit 0.

Conséquences, telles que la gate les formule : (a) le § Vérification 2 est inatteignable
tel qu'écrit — un rapport qui déclarerait « rouge constaté » sur cette mutation
déclarerait un fait qui n'a pas pu se produire ; (b) l'entrée ajoutée **hérite du défaut
que ce ticket dénonce** — un ticket ultérieur peut la faire disparaître en silence.

⚠️ **L'implémenteur l'avait signalé de lui-même dès son premier rapport**, avant la
gate, et avait substitué la mutation réellement significative (retirer
`prompts/aggregator.md` du système de fichiers scanné, entrée maintenue → rouge
exploitable). C'est le bon geste ; la gate a confirmé que la prescription, elle, était
fausse.

**Pourquoi il ne pouvait pas le corriger** : la seule correction est une assertion de
symétrie (couverture bidirectionnelle liste ↔ scan réel), qui modifierait **le corps des
`it` de F0** — que la § Portée interdit nommément (« Reste interdit : le corps des `it`
de F0 autres que sa liste »).

**Issues, non tranchées** : (1) élargir l'autorisation de ce ticket au corps de F0 pour
y ajouter l'assertion de symétrie ; (2) un ticket dédié ; (3) accepter que la couverture
de `prompts/aggregator.md` repose sur la mutation-témoin existante de F0 (« retirer
`prompts` de `SCAN_DIRS` »), qui mord — mais qui ne teste pas l'entrée ajoutée.

### E1 (finding 3) — ce ticket périme `specs/skill-40.md`, quatrième exemplaire du défaut qu'il traite
→ Traitée par SKILL-52 (2026-08-24).

**Ce que la gate a trouvé** : `specs/skill-40.md`:281-287 affirme au présent ce que
disait le commentaire de F4 — « Ce point-là a été corrigé en commentaire (**le test dit
désormais que le doublon existe et qu'il n'est pas gardé ici**) ». Le commit 1 de ce
ticket **inverse** cette phrase : le commentaire dit maintenant que l'écart est gardé.
La même section porte au-dessus (`:274-279`) « il n'est pas ajouté ici uniquement parce
que **M1.4 l'interdit** », périmé depuis SKILL-41.

C'est donc un **quatrième texte faux**, de la même famille que les trois que ce ticket
corrige — et créé par ce ticket lui-même.

**Pourquoi il ne pouvait pas le corriger** : `specs/skill-40.md` n'est pas dans la
§ Portée, qui n'autorise que deux fichiers.

**Issues, non tranchées** : (1) élargir la portée à `specs/skill-40.md` (autorisation
SKILL-40 à donner) ; (2) un ticket dédié. ⚠️ Noter que le § « Ce qui reste à arbitrer »
de `specs/skill-40.md`:289-294 décrit un travail **déjà entièrement réalisé par
SKILL-41** — si on ouvre ce fichier, c'est à traiter dans le même geste.

### E1 (finding 4) — `specs/skill-35.md` devient auto-contradictoire
→ Traitée par SKILL-52 (2026-08-24).

**Ce que la gate a trouvé** : la levée de M1.4 est posée au § M1.4 (l.351-360), mais en
**amont** du même fichier la § Décision maintient au présent que `model` est hors du
verrou — `:112` (« `model` | **non** | … arbitrage utilisateur **en cours** »), `:182`
(l'épingler « rendrait le test **rouge à sa naissance** »), `:188-193` (comparer la doc
à `READ_TOLERANT_MODELS` est « **rejeté** »). Or c'est exactement ce que M1.5.2 fait
aujourd'hui, en vert.

Le lecteur rencontre le § « `model` reste dehors » (l.180) **avant** le § M1.4 (l.351) :
il conclut soit que M1.5 a été ajoutée contre une décision explicite de SKILL-35, soit
que la levée est partielle. Ce sont les deux mauvaises lectures que le § Problème 3 de
ce ticket cherchait à fermer — déplacées de quelques centaines de lignes.

**Pourquoi il ne pouvait pas le corriger** : la § Portée borne à la **seule** section
M1.4 (« Reste interdit : … toute autre section de `specs/skill-35.md` »).

**Issues, non tranchées** : (1) élargir l'autorisation aux sections amont de
`specs/skill-35.md` ; (2) un ticket dédié. Dans les deux cas le geste est le même que
pour M1.4 : marquer la décision **levée** avec renvoi, jamais la réécrire comme si elle
n'avait jamais existé.

### Leçon de maturation, à ne pas perdre

Une § Portée qui borne à « ce fichier, et dans ce fichier cette section » produit
mécaniquement des escalades dès que le défaut déborde d'une ligne. Ici, **trois sur
quatre findings** n'ont pas pu être corrigés pour cette seule raison. Le bornage était
délibéré et il a bien protégé le dépôt — mais un ticket dont l'objet est « des textes
devenus faux » doit prévoir que la péremption **se propage** : elle ne s'arrête pas aux
fichiers qu'on a listés.
