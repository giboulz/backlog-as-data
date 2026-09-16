---
id: SKILL-42
title: Promouvoir extractBetween dans helpers/prompt-blocks.js et rebrancher les 3 appelants
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-21
---

# SKILL-42

## Problème

Escaladé en **E1** par la gate de revue de **SKILL-34** (finding 4 sur 4), arbitré
par l'utilisateur le 2026-08-21.

Le § Décision D de `specs/skill-34.md` fixe un seuil : *« le jour où un **troisième**
fichier en aura besoin »*, le découpeur de section est promu dans un helper partagé.
Le seuil était **déjà franchi** au moment où SKILL-34 a été livré, et ce ticket-là
n'a pu que le consigner : promouvoir exigeait de toucher deux fichiers appartenant à
SKILL-23 et SKILL-25, sans l'autorisation écrite que la convention exige.

### L'idiome, et ses trois exemplaires

```js
const start = raw.indexOf('## Étape 6.3');
const end = raw.indexOf('## Étape 6.4', start);
expect(start, `${SDD_FILE} : "## Étape 6.3" introuvable.`).toBeGreaterThan(-1);
expect(end, `${SDD_FILE} : "## Étape 6.4" introuvable après l'Étape 6.3.`).toBeGreaterThan(start);
return raw.slice(start, end);
```

| Fichier | Découpe | Ticket propriétaire |
|---|---|---|
| `__tests__/sdd-reviewer-wiring-coherence.test.js:47` (`extractEtape63`) | 6.3 → 6.4 | SKILL-23 / SKILL-25 |
| `__tests__/impl-templates-coherence.test.js:499` (`etape65`) | 6.5 → 6.6 | SKILL-25 |
| `__tests__/reviewer-spawn-shape-coherence.test.js:57` (`extractEtape63`) | 6.3 → 6.4 | SKILL-34 |

Les trois **importent déjà** `helpers/prompt-blocks.js` : le module d'accueil existe,
il ne reste que le helper à y mettre.

### Ce qui n'est PAS ce ticket, et pourquoi c'est écrit ici

Une seconde duplication, **plus grosse**, a été mesurée à la maturation le
2026-08-21 : un `extractSection(raw, headingRe)` « jusqu'au prochain `##` », en **6
exemplaires** (`commands-shape-coherence.test.js` ×5 — G1, I1, J1, K1, L1 — et
`review-log-wiring-coherence.test.js:26`). Elle fait l'objet de **SKILL-43**, en vague
**successive** : les deux tickets écrivent dans `helpers/prompt-blocks.js`, donc
jamais en parallèle.

Ce n'est pas le même helper, et il ne faut pas les fondre en un seul (cf.
§ Hors-scope) :

| | Ancre de fin | Ce qu'il détecte |
|---|---|---|
| **celui-ci** (idiome A) | **nommée**, et son absence est assertée | qu'une section a été **insérée** entre les deux ancres attendues → rouge |
| SKILL-43 (idiome B) | implicite (le prochain `##`) | rien : il **avale** la section insérée en silence |

L'idiome de ce ticket est **strictement plus sûr**. Le confondre avec l'autre
perdrait cette garantie sur trois tests.

## Décision

**Un helper `extractBetween(raw, from, to)` dans `__tests__/helpers/prompt-blocks.js`,
et les trois appelants rebranchés — d'un seul geste.**

Le nom n'est pas `extractSection` : ce nom désigne déjà l'idiome B dans six autres
endroits du dépôt (cf. § Problème). Les deux vivront côte à côte après SKILL-43, et
deux noms distincts pour deux sémantiques distinctes est le minimum.

### ⚠️ Ce n'est PAS un déplacement : c'est un déplacement + une inversion

C'est le point sur lequel ce ticket peut casser quelque chose en restant vert.

`prompt-blocks.js` **n'importe pas `vitest`**, et sa convention est écrite dans le
fichier, sur `extractBlockAfterMarker` : le helper rend `null`, *« que l'appelant
traduit en rouge EXPLICITE (jamais une chaîne vide, qui passerait trivialement tous
les `.includes()`) »*. Or les trois exemplaires appellent `expect()` **à l'intérieur**
du helper.

La promotion doit donc :

1. faire rendre `null` à `extractBetween` quand une ancre manque — **jamais** une
   chaîne vide, **jamais** un `expect` dans le module partagé ;
2. **remonter l'assertion chez chacun des trois appelants**.

⛔ **Le mode de défaillance à éviter est silencieux** : un appelant qui oublie son
assertion passe `null` aux `.includes()` qui suivent. `null.includes` lèverait — mais
`String(null)` ou un `expect(section).toContain(...)` sur `null` produit un échec
peu lisible, et pire, un helper qui rendrait `''` au lieu de `null` ferait passer au
**vert** un test dont la section a disparu. C'est exactement ce que l'en-tête du
module met en garde de faire.

### Le message d'échec perd en précision, et c'est assumé

Aujourd'hui deux `expect` distinguent « ancre de début manquante » de « ancre de fin
manquante ». Avec un helper qui rend `null`, l'appelant ne peut plus les
distinguer — il ne reçoit qu'une absence.

**Compensation exigée** : le message de l'appelant **nomme les deux ancres**, par ex.

```
commands/sdd-run-ticket.md : section « ## Étape 6.3 » → « ## Étape 6.4 » introuvable
(l'une des deux ancres manque, ou elles sont dans le mauvais ordre).
```

Un message générique (« section introuvable ») est un **échec de ce ticket** : la
duplication qu'on supprime coûtait trois copies, elle ne doit pas coûter en plus la
lisibilité des rouges.

### Atomicité

**Helper ajouté ET les trois appelants migrés dans le même commit.** SKILL-34 le dit
déjà, et c'est le seul mode d'échec structurel : un helper posé avec deux appelants
sur trois donne **quatre** exemplaires au lieu de trois.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `__tests__/helpers/prompt-blocks.js` | **SKILL-25** | `extractBetween` ajouté ; en-tête (liste des importateurs / helpers) mise à jour |
| `__tests__/sdd-reviewer-wiring-coherence.test.js` | **SKILL-23 / SKILL-25** | `extractEtape63` supprimé, remplacé par un appel + assertion |
| `__tests__/impl-templates-coherence.test.js` | **SKILL-25** | `etape65` supprimé, idem |
| `__tests__/reviewer-spawn-shape-coherence.test.js` | **SKILL-34** | `extractEtape63` supprimé, idem ; **et** son commentaire de seuil (lignes 44-56) mis à jour — il annonce que la promotion « n'est délibérément PAS faite ici », ce que ce ticket périme |

**Rien d'autre.** Pas de `commands/`, pas de `commands-shape-coherence.test.js`
(SKILL-43), pas de `review-log-wiring-coherence.test.js` (SKILL-43). Aucune assertion existante
n'est ajoutée, retirée ou affaiblie : les tests doivent contrôler **exactement** la
même chose après qu'avant.

### ✅ Autorisations écrites

**Données ici, explicitement**, la convention du dépôt voulant qu'un ticket tiers ne
touche pas au fichier de test d'un autre sans autorisation écrite :

- **SKILL-25** → `helpers/prompt-blocks.js` (ajout d'un helper + en-tête) et
  `impl-templates-coherence.test.js` (le seul `etape65`) ;
- **SKILL-23 / SKILL-25** → `sdd-reviewer-wiring-coherence.test.js` (le seul `extractEtape63`) ;
- **SKILL-34** → `reviewer-spawn-shape-coherence.test.js` (le seul `extractEtape63`, plus son
  commentaire de seuil).

Reste interdit partout : **le corps des `it`**. Ce ticket ne touche qu'à la fonction
de découpe et à la ligne qui l'appelle. Si un `it` doit changer pour que la suite
reste verte, c'est que la sémantique a bougé — **arrêter et le signaler**, pas
ajuster l'assertion.

**Commit scopé, obligatoire** — `--only` sur les quatre chemins nommés.
`$HOME/.claude` est un checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **L'idiome B et ses 6 exemplaires** → `SKILL-43`, vague suivante.
- **Fondre les deux idiomes en un seul helper** (`extractSection(raw, from, { until })`).
  Écarté à l'arbitrage : ce serait un **changement de sémantique** sur 6 appels
  existants, dans un ticket dont l'objet est de n'en changer aucun. À reconsidérer
  une fois les deux helpers côte à côte, sur pièces.
- **`declaredTokens()` / `findDeclared()`**, le troisième doublon délibéré que
  l'en-tête de `prompt-blocks.js` documente déjà. Autre sujet, autre propriétaire.

## Tests

**Aucun test neuf n'est ajouté, et c'est délibéré.** Le livrable est un refactor à
comportement constant ; son oracle est la suite existante, qui exerce déjà les trois
découpes. Écrire un test du helper reviendrait à tester `String.prototype.indexOf`.

Ce que le ticket doit prouver, il le prouve par **mutation**, pas par ajout :

### Mutation-témoin 1 — le helper mord toujours

- Retirer `## Étape 6.4` de `commands/sdd-run-ticket.md` → **rouge**, et le message
  doit **nommer les deux ancres** (§ Décision).
- Même chose pour `## Étape 6.6` (appelant `impl-templates-coherence`).

### Mutation-témoin 2 — `null` n'est pas absorbé

- Faire rendre `''` au lieu de `null` à `extractBetween`, ancre de fin retirée →
  la suite doit **rester rouge**. Si elle passe au vert, l'assertion de l'appelant
  est absente ou mal placée : c'est le mode de défaillance du § Décision, et il doit
  être constaté puis corrigé.

### Mutation-témoin 3 — l'ancre de fin est bien assertée (ce qui distingue A de B)

- Insérer une section `## Étape 6.35` entre 6.3 et 6.4 dans
  `commands/sdd-run-ticket.md` → la tranche rendue doit **s'arrêter à 6.4**, pas à
  6.35. C'est la garantie que ce helper a et que celui de SKILL-43 n'aura pas ;
  la perdre viderait le ticket de son sens.

Les trois mutations sont appliquées **réellement** dans le worktree du ticket, le
rouge (ou le comportement attendu) constaté, puis révoquées.

### La suite entière

```bash
npm test
```

Elle doit rendre **exactement le même nombre de tests qu'avant** le ticket — aucun
`it` n'est ajouté ni retiré. Un écart de compte est un signal, pas un détail.

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence
(`<home>/claude-config-wt/<nom>`) et gitignore `node_modules/` : `npm install` y est
un préalable **explicite** à `npm test`.

## Vérification

1. **L'idiome a disparu des trois fichiers** :

   ```bash
   grep -rn "indexOf('## Étape" __tests__/
   ```

   attendu : **rien**, ou uniquement `review-log-wiring-coherence.test.js` (dont les trois
   `indexOf` servent une assertion d'**ordre**, pas une découpe — ils ne sont pas
   dans la portée de ce ticket, ni dans celle de SKILL-43).

2. **Un seul exemplaire du helper** :

   ```bash
   grep -rn "function extractBetween\|extractBetween(" __tests__/
   ```

   attendu : **une** déclaration (dans `helpers/prompt-blocks.js`) et **trois**
   appels. Quatre déclarations = promotion à moitié faite.

3. **Les trois mutations-témoins** sont appliquées réellement, constatées, révoquées.

4. **Le compte de tests est inchangé** : `npm test` rend le même total qu'avant le
   ticket (relevé avant de commencer).

5. **L'en-tête de `prompt-blocks.js` est à jour** : elle énumère ses importateurs et
   ses helpers, et ce commit en ajoute un — la laisser fausse serait le finding que
   la revue de SKILL-34 puis celle de SKILL-36 ont déjà remonté deux fois.

6. **Le commit est scopé** : `git show --stat HEAD` ne liste que les quatre chemins
   du § Portée, et **un seul commit** les porte tous (atomicité, § Décision).

---

## Amendement (SKILL-47) — la prescription « jamais un `expect` dans le module
partagé » est partiellement remplacée

Le § « Ce n'est PAS un déplacement : c'est un déplacement + une inversion »
ci-dessus pose deux règles durables : `prompt-blocks.js` **n'importe pas
`vitest`**, et la traduction du `null` d'`extractBetween` en rouge explicite
revient **toujours** à l'appelant, jamais au module partagé. Ces deux règles
étaient justes tant que le message d'échec attendu variait — même
marginalement — d'un appelant à l'autre.

SKILL-47 (trouvé en revue de SKILL-31, finding 7) a constaté que les **cinq**
copies du wrapper `extractBetween` + `expect(...).not.toBeNull()` +
`return section` produisaient, verbatim, le **même** message d'échec (fichier +
les deux ancres, rien d'autre) — ce n'était déjà plus vrai en pratique dès la
troisième copie, avant même SKILL-31. Dans ce cas précis, dupliquer la
traduction du `null` chez chaque appelant n'achète plus rien : c'est le message
lui-même, pas seulement la découpe, qui est un candidat à la promotion.

SKILL-47 a donc ajouté `sectionEntre(raw, from, to, fichier)` à
`prompt-blocks.js`, qui appelle `extractBetween` et traduit ELLE-MÊME son
`null` — ce qui a nécessité `import { expect } from 'vitest'` dans ce module.
Les deux règles ci-dessus ne s'appliquent donc plus telles quelles :

- `prompt-blocks.js` importe désormais `vitest`, pour ce seul usage.
- Un appelant dont le message d'échec est **exactement** celui de `sectionEntre`
  (fichier + les deux ancres) l'appelle directement, sans wrapper local.
- Un appelant dont le message diffère (ex. distinction ancre de début / ancre de
  fin, ou message sans les ancres) continue d'appeler `extractBetween`
  directement et de traduire son `null` lui-même, exactement comme prescrit
  ici — cette moitié de la règle reste vraie.

Cf. `specs/skill-47.md` pour la promotion elle-même et sa portée.
