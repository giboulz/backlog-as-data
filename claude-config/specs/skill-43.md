---
id: SKILL-43
title: Promouvoir extractSection dans helpers/prompt-blocks.js et rebrancher les 6 appelants
type: ticket
status: shipped
priority: should
blockedBy: SKILL-42
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-08-21
---

# SKILL-43

## Problème

Mesuré à la maturation de **SKILL-42**, le 2026-08-21, en vérifiant l'inventaire de
l'escalade E1 de SKILL-34. Celle-ci recensait **un** idiome de découpe dupliqué trois
fois ; il y en a **deux**, et le second est le plus dupliqué des deux.

```js
// Corps d'une section (en-tête exclu) jusqu'au prochain `## `.
function extractSection(raw, headingRe) {
  const lines = raw.split(/\r?\n/);
  let start = -1;
  for (let i = 0; i < lines.length; i++) {
    if (headingRe.test(lines[i])) { start = i; break; }
  }
  if (start === -1) return null;
  const out = [];
  for (let j = start + 1; j < lines.length; j++) {
    if (/^##\s/.test(lines[j])) break;
    out.push(lines[j]);
  }
  return out.join('\n');
}
```

**Six exemplaires**, dont cinq dans un même fichier :

| Fichier | Ligne | Famille | Ticket propriétaire |
|---|---|---|---|
| `__tests__/commands-shape-coherence.test.js` | 846 | G1 | SKILL-15 |
| `__tests__/commands-shape-coherence.test.js` | 1056 | I1 | SKILL-18 |
| `__tests__/commands-shape-coherence.test.js` | 1213 | J1 | SKILL-19 |
| `__tests__/commands-shape-coherence.test.js` | 1446 | K1 | SKILL-32 |
| `__tests__/commands-shape-coherence.test.js` | 1709 | L1 | SKILL-27 |
| `__tests__/review-log-wiring-coherence.test.js` | 26 | — | SKILL-37 |

`review-log-wiring-coherence.test.js:28` le déclare lui-même : *« repris verbatim de G1/SKILL-15
et K1/SKILL-32 »*. La duplication n'est pas accidentelle, elle est **documentée à
chaque copie** — et jamais promue, parce qu'aucun des six tickets n'avait
l'autorisation de toucher aux cinq autres.

Le commentaire de `commands-shape-coherence.test.js:1048` en fait même une **règle
locale** : *« la présence ailleurs ne … »* — chaque famille redéclare son helper
plutôt que d'importer celui de la voisine. Une règle qui, à six exemplaires, coûte
plus qu'elle ne protège.

⚠️ **Une variante existe** (`:1231`) : *« Comme extractSection mais s'arrête au
prochain titre `##` OU `###` »*. Elle n'est **pas** un septième exemplaire de la même
fonction et **ne fait pas partie de cette portée** (§ Hors-scope).

## Décision

**Promouvoir `extractSection(raw, headingRe)` dans
`__tests__/helpers/prompt-blocks.js`, et rebrancher les six appelants — d'un seul
geste.**

C'est le refactor **le plus mécanique possible** :

- **même nom** — il est déjà celui des six exemplaires ;
- **même signature** — `(raw, headingRe)` ;
- **même sémantique** — en-tête exclu, jusqu'au prochain `## `, `null` si l'en-tête
  est introuvable ;
- **aucune assertion déplacée** — contrairement à SKILL-42, ce helper rend **déjà**
  `null` sans appeler `expect`. Il est donc **déjà conforme** à la convention de
  `prompt-blocks.js` : rien à inverser.

Cette absence de conversion est ce qui rend le ticket peu risqué, et c'est pourquoi
il passe **après** SKILL-42, pas avant : SKILL-42 porte la partie qui change du
comportement.

### ⚠️ Vérifier que les six sont vraiment identiques AVANT de promouvoir

L'en-tête de `prompt-blocks.js` met en garde contre exactement ce piège, à propos
d'un autre doublon : *« recopiés, ils divergent en silence — c'était déjà le cas au
premier jet, où l'un normalisait CRLF avant de découper les paragraphes et l'autre
non »*.

**Première action de l'implémenteur** : diffuser les six corps et constater qu'ils
sont identiques. S'ils ne le sont pas — un `split(/\r?\n/)` contre un `split('\n')`,
un `/^##\s/` contre un `/^## /` — **arrêter et signaler**, avec le diff. Promouvoir
une version en écrasant silencieusement une divergence changerait le comportement de
la famille qui divergeait, et la suite pourrait rester verte.

### Atomicité

**Helper ajouté ET les six appelants migrés dans le même commit.** Même raison que
pour SKILL-42 : une promotion à moitié faite donne **sept** exemplaires au lieu de
six.

### Vague successive, pas parallèle

⛔ **Ce ticket ne se lance qu'après le merge de SKILL-42** (`blockedBy: SKILL-42`).
Les deux écrivent dans `helpers/prompt-blocks.js` ; lancés en parallèle, le second
rebase sur un fichier qu'il n'a pas lu.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `__tests__/helpers/prompt-blocks.js` | **SKILL-25** | `extractSection` ajouté ; en-tête mise à jour |
| `__tests__/commands-shape-coherence.test.js` | **SKILL-03 / SKILL-04**, familles G1, I1, J1, K1, L1 | les **cinq** déclarations locales supprimées, remplacées par l'import |
| `__tests__/review-log-wiring-coherence.test.js` | **SKILL-37** | la déclaration locale supprimée, remplacée par l'import |

**Rien d'autre.** Aucun `it`, aucune assertion, aucun `commands/*.md`.

### ✅ Autorisations écrites

**Données ici, explicitement**, pour les **seules** déclarations de `extractSection`
et la ligne d'import qui les remplace :

- **SKILL-25** → `helpers/prompt-blocks.js` ;
- **SKILL-03 / SKILL-04** (propriétaires du fichier) et **SKILL-15, SKILL-18,
  SKILL-19, SKILL-32, SKILL-27** (propriétaires des familles G1, I1, J1, K1, L1) →
  `commands-shape-coherence.test.js` ;
- **SKILL-37** → `review-log-wiring-coherence.test.js`.

Restent interdits : **le corps de tout `it`**, la variante `##`-ou-`###` de la ligne
1231, et les autres helpers de ces fichiers (`extractEnumFromUsageLine`,
`extractEnumFromSetNotation`, `findDeclared`, `MODELS_TOLERES_EN_LECTURE`…). Si un
`it` doit changer pour que la suite reste verte, la sémantique a bougé — **arrêter et
signaler**.

**Commit scopé, obligatoire** — `--only` sur les trois chemins nommés.
`$HOME/.claude` est un checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **La variante `##`-ou-`###`** (`commands-shape-coherence.test.js:1231`). Sémantique
  différente, un seul exemplaire : rien à promouvoir. La laisser où elle est, et ne
  pas la « faire rentrer » dans le helper par un drapeau — ce serait fondre deux
  sémantiques, ce que l'arbitrage a écarté.
- **`extractBetween`** (l'idiome à deux ancres) → **SKILL-42**, livré avant.
- **Fondre `extractBetween` et `extractSection`.** Écarté à l'arbitrage du
  2026-08-21. À reconsidérer sur pièces une fois les deux côte à côte, jamais dans
  l'un des deux tickets de promotion.
- **`declaredTokens()` / `findDeclared()`**, doublon délibéré déjà documenté dans
  l'en-tête de `prompt-blocks.js`.
- **Les trois `indexOf('## Étape …')` de `review-log-wiring-coherence.test.js:62-64`.** Ils
  servent une assertion d'**ordre** (6.7 < 6.8 < 7), pas une découpe : ce n'est
  aucun des deux idiomes, et il n'y a rien à y promouvoir.

## Tests

**Aucun test neuf, et c'est délibéré** — même raisonnement que SKILL-42 : refactor à
comportement constant, oracle = la suite existante, qui exerce les six découpes des
dizaines de fois (G1, I1, J1, K1, L1 comptent à elles seules l'essentiel des 220
tests de leur fichier).

### Mutation-témoin 1 — le helper mord toujours, dans chaque famille

Pour **chacune** des six familles, retirer l'en-tête de section que son appel
cherche (ex. `## Prérequis` de `commands/deploy.md` pour G1, `## Étape 6.8` de
`commands/sdd-run-ticket.md` pour `review-log-wiring`) → **rouge** dans cette
famille-là. Six mutations, six rouges : c'est ce qui prouve que les six appels sont
réellement branchés sur le helper promu, et pas restés sur une copie oubliée.

### Mutation-témoin 2 — la sémantique n'a pas glissé

Insérer une section `### Sous-titre` à l'intérieur d'une section découpée → la
tranche rendue doit **la contenir** (le helper s'arrête à `## `, pas à `### `). Si
elle s'arrête avant, la version promue est la variante de la ligne 1231, pas la
bonne.

### La suite entière

```bash
npm test
```

Elle doit rendre **exactement le même nombre de tests qu'avant** — aucun `it` ajouté
ni retiré.

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence
(`<home>/claude-config-wt/<nom>`) et gitignore `node_modules/` : `npm install` y est
un préalable **explicite** à `npm test`.

## Vérification

1. **Les six corps étaient identiques**, constaté et rapporté avant toute
   modification (§ Décision). Le rapport final le dit explicitement — « identiques »
   ou le diff.

2. **Un seul exemplaire subsiste** :

   ```bash
   grep -rn "function extractSection" __tests__/
   ```

   attendu : **une** ligne, dans `helpers/prompt-blocks.js`. Sept = promotion à
   moitié faite.

3. **Les six appels sont bien branchés** :

   ```bash
   grep -rn "extractSection(" __tests__/ | wc -l
   ```

   attendu : le même nombre d'appels qu'avant le ticket (relevé avant de commencer),
   la déclaration en moins.

4. **La variante de la ligne 1231 est intacte** — elle n'est ni supprimée ni
   remplacée par le helper.

5. **Les mutations-témoins** sont appliquées réellement, constatées, révoquées.

6. **Le compte de tests est inchangé** : `npm test` rend le même total qu'avant.

7. **Le commit est scopé** : `git show --stat HEAD` ne liste que les trois chemins du
   § Portée, et **un seul commit** les porte tous.

---

## Amendement — la divergence annoncée existe, et elle est tranchée : `split(/\r?\n/)`

Le § Décision demandait à l'implémenteur de **diffuser les six corps avant de
promouvoir**, et d'**arrêter** s'ils divergeaient. Il l'a fait, ils divergent, il
s'est arrêté sans toucher un fichier. Le garde-fou a fonctionné.

Voici la mesure, et la décision qu'elle impose — elle ne demande **pas** d'arbitrage,
parce que les deux versions sont **prouvées équivalentes** sur l'entrée que reçoit la
seule qui diverge.

### La divergence, exactement

Cinq exemplaires sur six écrivent `raw.split(/\r?\n/)`. Le sixième — **L1**
(`commands-shape-coherence.test.js:1710`, SKILL-27) — écrit `raw.split('\n')`. Le
reste du corps (boucle de recherche, arrêt au prochain `## `, `join('\n')`) est
identique dans les six.

### Ce n'est pas un bug de L1 : c'est un contrat d'entrée différent

| | Ce qu'il passe à `extractSection` | Pourquoi son split est correct |
|---|---|---|
| **L1** (SKILL-27) | `readNorm(rel)` = `readCommandFile(rel).replace(/\r\n/g, '\n')` — **CRLF déjà retiré** (`:1695`) | l'entrée ne contient plus aucun `\r` : `split('\n')` est sûr **par construction** |
| **G1, I1, J1, K1** | `readCommandFile(rel)` = `fs.readFileSync(…, 'utf8')`, **brut** | l'entrée peut contenir des `\r` : le split tolérant est **portant** |
| **`review-log-wiring`** | `readSkill()` = `fs.readFileSync(…, 'utf8')`, **brut** | idem |

Et ce n'est pas théorique. Mesuré le 2026-08-21 sur ce poste :

```
core.autocrlf                    = true
commands/sdd-run-ticket.md       = 1306 lignes avec CR
commands/backlog.md              =  139 lignes avec CR
commands/deploy.md               =  272 lignes avec CR
```

`.gitattributes` fige `prompts/*.md`, `tools/backlog/*`, `agents/*.md` et deux
`.mjs` — **pas `commands/*.md`**. Les cinq exemplaires tolérants s'appuient donc sur
leur `/\r?\n/` **aujourd'hui, réellement**, pas en prévision.

### Pourquoi promouvoir la version tolérante est un no-op prouvé

Sur une entrée **déjà normalisée**, les deux splits rendent le même tableau ;
ils ne divergent que sur une entrée CRLF — que L1 ne reçoit jamais :

```
entrée normalisée : split(/\r?\n/) === split('\n')   → true
entrée CRLF        : split(/\r?\n/) === split('\n')   → false
```

Promouvoir `split(/\r?\n/)` est donc **sans effet observable pour L1**, et conserve
la protection des cinq autres. L'inverse (promouvoir `split('\n')`) casserait les
cinq. Il n'y a pas de choix à faire : il y a une version correcte et une version
qui ne l'est que sous une précondition non garantie.

### Ce que l'implémenteur doit faire, du coup

1. **Promouvoir `extractSection` avec `raw.split(/\r?\n/)`** — la version des cinq.
2. **Les six appelants sont rebranchés**, L1 comprise. L1 continue de passer
   `readNorm(…)` : ne pas toucher à cet appel, la double normalisation est inoffensive
   et reste le contrat de L1.
3. Le commentaire de L1 qui affirme « repris **verbatim** de G1/SKILL-15, I1, J1,
   K1 » est **faux** — il ne l'était pas. Il disparaît avec la déclaration locale,
   donc rien à corriger : c'est simplement la preuve, dans le dépôt, de l'avertissement
   que l'en-tête de `prompt-blocks.js` porte (« recopiés, ils divergent en silence »).
4. **Documenter la précondition dans le helper promu** : son commentaire doit dire
   qu'il tolère CRLF **et** que certains appelants normalisent déjà en amont — pour
   qu'un futur lecteur ne « simplifie » pas le `/\r?\n/` en constatant que son
   appelant, lui, normalise.

### Hors-scope, mais consigné

Figer `commands/*.md` en `text eol=lf` dans `.gitattributes` rendrait toute cette
question caduque. **Ce n'est pas ce ticket** : ça change la fin de ligne de fichiers
que d'autres tests lisent en brut, et le churn se décide ailleurs. À proposer comme
`SKILL-NN` si l'utilisateur le veut.
