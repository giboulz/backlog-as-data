---
id: SKILL-93
title: Maturation cross-repo : lire le CLAUDE.md du repo cible avant d ecrire Portee/Tests/Verification
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-29
---

# SKILL-93

## Problème

La maturation d'un ticket peut écrire un § Vérification **sans jamais avoir lu** le
`CLAUDE.md` du repo cible. Cross-repo, c'est le **cas nominal** : la spec s'écrit
depuis une session ouverte ailleurs, sur un repo dont on ne relit ni le `package.json`
ni les règles de vérification.

**Le cas réel qui l'a révélé** — `personal-hub`, `specs/sdd-12.md` § Escalades (E1,
finding 9). Le § Vérification maturé le 2026-08-27 prescrivait :

> 1. `npm test` — suite complète verte.
> 2. `npm run typecheck` (ou l'équivalent du projet) — vert.

Deux défauts en deux lignes, et **de deux natures différentes** :

1. `package.json` de `personal-hub` n'expose que
   `dev | build | start | test | test:watch | verify` : **il n'y a pas de script
   `typecheck`**. Le point 2 sort en `Missing script`.
2. Le `CLAUDE.md` du projet **interdit nommément** le point 1 — « `npm run verify` …
   C'est la commande que le § Vérification d'une spec doit citer, **jamais `npm test`
   seul** : ni `vitest` ni `next build` ne typechecent `__tests__/` ». Ici le script
   cité **existe** : aucun contrôle de `package.json` ne verrait quoi que ce soit.

L'implémenteur a appliqué le `CLAUDE.md` (qui l'emporte sur la spec) et a lancé
`npm run verify` : le défaut est le **texte prescrit**, pas la vérification conduite.
Mais il ne pouvait pas le corriger — éditer la spec du ticket qu'il implémente sort de
son mandat — d'où l'escalade.

**Rien ne le rattrape aujourd'hui** : ni l'outil de backlog, ni la gate de revue, qui
l'a attrapé ici par chance, sur la lentille d'un seul relecteur.

## Décision

Orientation retenue à l'arbitrage de l'escalade (2026-08-29) : une **consigne de
conduite**, pas un garde-fou mécanique. Le garde-fou envisagé — `mature` refuse un
§ Vérification citant une commande absente du `package.json` du repo cible — a été
écarté : il attrape le défaut 1 et **rate le défaut 2** (le script existe), et il
supposerait de résoudre le chemin du repo cible et de parser de la prose. Il reste
ouvert comme filet si le défaut se reproduit.

**D1 — Un cinquième contrôle, dans la méthode de maturation du `CLAUDE.md` global.**
Pas un bloc nouveau, pas un skill : les quatre contrôles existants (SKILL-91) vivent
déjà sous `### Méthode de maturation`, elle-même **sous `## Workflow obligatoire
(SDD)`** — l'invariant de placement que L1.4c garde, et qui vaut sur tout projet, avec
ou sans backlog-as-data. Le contrôle 5 s'**ajoute après le 4** : aucune renumérotation,
aucun contrôle existant retouché.

Substance à écrire (formulation libre tant que les invariants du § Tests tiennent) :

> 5. **Ouvrir le dépôt que la spec vise.** Ce qu'une clause prescrit *dans* un dépôt
>    se vérifie *dans* ce dépôt, avant de l'écrire : une commande citée existe dans
>    son `package.json` **et** est permise par son `CLAUDE.md` — « le script
>    existe » n'est pas « le script est permis » ; un fichier livrable est suivi par
>    git ; un chemin cité existe. En cross-repo c'est le **cas nominal** : la spec
>    s'écrit depuis une session ouverte ailleurs. Ajouter n'est sans risque que si la
>    cible existe.

⚠️ **Court.** `CLAUDE.md` est chargé à **chaque** session de **chaque** projet ; c'est
tout l'objet du plafond de D3. Six à huit lignes, pas davantage.

**D2 — Le comptage passe de 4 à 5, et c'est le rouge d'abord.**
`__tests__/commands-shape-coherence.test.js` (bloc L1.4c) assère `items === 4` sur les
items numérotés de la section. La clause de D1 le fait mécaniquement passer à 5 :
l'assertion, le titre du `it` (« QUATRE contrôles distincts »), le message d'échec
(« 4 attendus ») et l'en-tête de bloc (« quatre contrôles écrits ») suivent. Le message
garde son imputation à SKILL-91 et **nomme SKILL-93** pour le cinquième — sans quoi le
prochain lecteur croira à un contrôle apparu tout seul.

**D3 — Le plafond de `CLAUDE.md` est rehaussé dans le même commit.** Mesure du
2026-08-29 : le fichier pèse **exactement 17642 octets** (LF), c'est-à-dire
`PLAFOND_CLAUDE_MD` **à l'octet près, marge zéro**. Toute ligne ajoutée fait rougir S6
de `__tests__/skill-size-ceiling-coherence.test.js` — ce n'est pas un accident, c'est le
cliquet fonctionnant comme prévu, et son message d'échec prescrit lui-même la conduite
(« Si ce grossissement est LÉGITIME […] re-mesure et rehausse `PLAFOND_CLAUDE_MD` »).
La nouvelle valeur est la **taille mesurée après écriture**, pas un arrondi confortable :
la marge zéro d'aujourd'hui est la convention du fichier, et une marge offerte est un
plafond qui ne mord plus.

**D4 — Un seul porteur.** Grepé le 2026-08-29 : hors `specs/` (historique de SKILL-91)
et hors le test qui la garde, la méthode n'est récitée **nulle part** — ni dans
`commands/mature-epic.md`, ni dans `commands/backlog.md`, ni dans `prompts/` ou
`steps/`. La mention « contrôle 1 » de `steps/review-deep.md:41` désigne les contrôles
de l'**agrégateur**, pas ceux-ci : homonymie vérifiée, rien à y faire. ⛔ Ne pas
dupliquer le contrôle 5 dans un skill : deux copies divergeraient, et le test ne garde
que `CLAUDE.md`.

**D5 — Les candidats de mémoire ne sont pas touchés.**
`memory/candidates/candidate-maturation-prescrit-sans-verifier-le-depot-cible.md` est la
trace brute qui a produit ce ticket, et il porte la **deuxième** occurrence (SKILL-78 :
un § Portée qui livrait un fichier gitignoré, dé-suivi depuis SKILL-39) — c'est ce qui
fait de ce motif un n=2, pas un incident isolé. Sa promotion ou sa mise au rebut est le
geste de `/reflect` (SKILL-18). ⛔ Ne rien supprimer dans `memory/` ici.

## Portée

- **`CLAUDE.md`** — le contrôle 5 (D1), plus les deux endroits qui comptent les
  contrôles dans la même section : le **titre** `### Méthode de maturation : quatre
  contrôles avant d'écrire une spec` et la phrase d'amorce « appliquer ces **quatre**
  contrôles ». ⛔ Les contrôles 1 à 4 ne sont **pas** retouchés, ni dans leur ordre ni
  dans leur texte.
- **`__tests__/commands-shape-coherence.test.js`** — l'assertion de comptage et ses
  libellés (D2), plus le cas nouveau du § Tests ci-dessous.
- **`__tests__/skill-size-ceiling-coherence.test.js`** — la seule constante
  `PLAFOND_CLAUDE_MD` (D3). ⛔ Aucun autre plafond du fichier n'est touché.

Rien d'autre. En particulier ⛔ : aucun fichier de `commands/`, `prompts/`, `steps/`,
`tools/`, `agents/`, `memory/`, ni aucune spec déjà livrée (`specs/skill-91.md`
continue de dire « quatre » — elle décrit son propre livrable, daté et vrai).

## Hors-scope

- **Le garde-fou mécanique au `mature`** — écarté à l'arbitrage ci-dessus, gardé en
  filet. Ouvrir un `SKILL-NN` le jour où le motif repasse malgré la consigne.
- **Toute autre règle de maturation** : ce ticket ajoute **un** contrôle, celui que deux
  occurrences ont payé. Il n'est pas l'occasion de réviser les quatre autres.
- **Le `/reflect` des candidats** (D5).
- **Le `CLAUDE.md` de `personal-hub`** ou de tout autre dépôt : la règle est globale,
  elle s'écrit une fois.

## Tests

Tous dans `__tests__/` de `claude-config`, à la manière des `*-coherence.test.js`
existants (assertions de **contenu**, jamais la seule présence d'un titre).

1. **Le comptage attend cinq contrôles** — `commands-shape-coherence.test.js`, L1.4c :
   `items` vaut `5`. ⚠️ **Doit rougir avant le correctif** : passer l'assertion à `5`
   **avant** d'écrire le contrôle dans `CLAUDE.md` donne « 4 contrôle(s) trouvé(s), 5
   attendus ». C'est le rouge d'abord de ce ticket, et le rapport final le cite.
2. **Cas nouveau, borné au contrôle 5** — via l'`extractControle(corps, 5)` déjà présent
   dans le fichier : le bloc du contrôle 5 nomme `CLAUDE.md` **et** `package.json` (les
   deux porteurs à ouvrir dans le dépôt cible). ⚠️ Mutation qui doit rougir : reformuler
   le contrôle 5 en une prescription vague (« relire la spec avant de l'écrire ») qui ne
   nomme aucun des deux — le cas rougit sans que le comptage bouge. ⛔ Ne pas asserter
   sur la section entière : une prescription qui glisserait au contrôle 4 doit rester
   détectable, c'est la convention du bloc.
3. **Le plafond rehaussé mord encore** — `skill-size-ceiling-coherence.test.js`, S6 :
   vert après le rehaussement, et `PLAFOND_CLAUDE_MD` **égale** la taille mesurée du
   fichier (LF). ⚠️ Rouge intermédiaire attendu, à citer au rapport : entre l'écriture du
   contrôle et le rehaussement, S6 est rouge — c'est la preuve que le grossissement est
   passé par la porte, pas à côté.

**Non-régression, énumérée.** Restent verts **sans retouche** — les trois autres cas de
L1.4c : le placement sous `## Workflow obligatoire (SDD)`, le contrôle 1 (« le nom »,
« commentaires »), le contrôle 4 (« énumère », « sans retouche ») ; les deux cas de
jetons morts sur `CLAUDE.md` (`think-hard`, `ultrathink`) — le texte ajouté n'emploie ni
l'un ni l'autre ; et le reste de la suite. Sont **invalidés et retouchés**, et eux seuls :
`commands-shape-coherence.test.js` (cas 1 et 2) et
`skill-size-ceiling-coherence.test.js` (cas 3).

## Vérification

```bash
npm test
```

Suite complète verte. ⚠️ `claude-config` n'expose **que** `test` (`vitest run`) —
vérifié dans son `package.json` le 2026-08-29, ce qui est exactement le contrôle que ce
ticket écrit, appliqué à lui-même. Il n'y a **pas** de `verify` ni de `typecheck` ici :
la base est en JS, il n'y a rien à typechecker.

⚠️ **`npm install` d'abord si l'on travaille dans un worktree** : ceux de
`claude-config` vivent **hors** de son arborescence (`<home>/claude-config-wt/<nom>`) et
`node_modules/` y est gitignoré — sans installation, `vitest` est introuvable. C'est le
cas prévu par `prompts/impl-cross.md` (installation inconditionnelle).

Contrôles de complétude après le vert :

```bash
node -e "const s=require('fs').readFileSync('CLAUDE.md','utf8').replace(/\r\n/g,'\n');console.log(Buffer.byteLength(s,'utf8'))"
```
→ **égal** à `PLAFOND_CLAUDE_MD` dans `__tests__/skill-size-ceiling-coherence.test.js`
(D3 : la valeur est la mesure, pas un arrondi).

```bash
grep -rn "quatre contrôles" --include=*.md --include=*.js . --exclude-dir=node_modules --exclude-dir=specs --exclude-dir=projects
```
→ **zéro** : ni `CLAUDE.md` ni le test ne comptent plus jusqu'à quatre (le `specs/`
exclu porte l'historique de SKILL-91, légitime).

## Décision

_(à remplir)_

## Portée

_(à remplir)_

## Hors-scope

_(à remplir)_

## Tests

_(à remplir)_

## Vérification

_(à remplir)_
