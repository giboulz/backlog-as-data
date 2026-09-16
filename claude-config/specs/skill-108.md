---
id: SKILL-108
title: escalation-wiring : le find de la puce hors equation isole le preambule, pas la puce
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-04
---

# SKILL-108

## Problème

Dans `__tests__/escalation-wiring-coherence.test.js`, l'`it()` de **SKILL-90**
« le bullet « hors équation » de la section 6.6 rattache lui-même sa ligne du
gabarit à `git status pendant la revue` » isole son bloc par :

```js
section66.split(/\n(?=- )/).find((b) => /hors équation/i.test(b))
```

Ce `find` ne rend **pas** une puce. `split(/\n(?=- )/)` rend en bloc d'**indice
0** le *préambule* de la section — tout ce qui précède la première `- `, et qui
ne commence donc pas par un tiret. Or ce préambule porte **déjà** la locution,
dans les deux lignes `… | <résumé — hors équation, Étape 6.6.5>` du gabarit du
registre, **ainsi que** la chaîne `git status pendant la revue`. Le `find`
s'arrête sur lui quelle que soit la rédaction des puces : l'assertion est verte
quelle que soit la mutation, **y compris la suppression intégrale de la puce
qu'elle prétend garder**.

Constat rejouable, depuis la racine du dépôt :

```bash
cd "$HOME/.claude" && node -e "const fs=require('fs');const raw=fs.readFileSync('commands/sdd-run-ticket.md','utf8').replace(/\r\n/g,'\n');const s=raw.slice(raw.indexOf('## Étape 6.6 '),raw.indexOf('## Étape 6.6.5'));const b=s.split(/\n(?=- )/);console.log('indice du find :',b.findIndex(x=>/hors équation/i.test(x)),'| ce bloc commence par un tiret ?',b[0].startsWith('- '));"
```

→ `indice du find : 0 | ce bloc commence par un tiret ? false`. Mesuré le
**2026-09-04**, et déjà vrai sur les commits antérieurs : la vacuité date de
SKILL-90, elle n'est née d'aucun ticket récent.

⚠️ **Ce n'est pas un défaut de rédaction, c'est un test qui ne mesure rien.** Le
mode d'échec est l'invisibilité : rien en aval ne le détecte, puisque le
symptôme d'un test vide est… le vert. Il a traversé SKILL-90 (qui l'a introduit
en croyant corriger son propre finding 6) puis SKILL-105 (qui l'a **constaté en
commentaire** sans pouvoir y toucher, son § ✅ Autorisation écrite ne permettant
sur le code existant de ce fichier que la remontée de deux helpers).

Le risque nommé par la gate de SKILL-105 est réel et non hypothétique : un
ticket ultérieur lit le § Portée D1 de `specs/skill-105.md`, conclut que
SKILL-90 couvre la puce, et retire comme doublons les assertions que SKILL-105 a
posées sur elle (`puceHorsEquation`) — la puce perdrait alors **toute**
couverture, sans qu'aucun test ne rougisse.

## Décision

Ticket **traitant** de `SKILL-105 · E1 (finding 6)`, escalade close le
2026-09-04 par l'**issue 2** de son arbitrage : *réparer l'assertion chez
SKILL-90*, en filtrant sur les vraies puces avant le `find`.

Le motif de ce choix, mesuré **avant** l'arbitrage et repris ici : le remède ne
documente pas le défaut, il **rend vraies** les trois clauses de
`specs/skill-105.md` que l'escalade déclarait fausses (§ Portée D1, § Tests
cas 6, § Tests cas 8), sans qu'aucune de leurs phrases ne soit réécrite.

```bash
cd "$HOME/.claude" && node -e "const fs=require('fs');const raw=fs.readFileSync('commands/sdd-run-ticket.md','utf8').replace(/\r\n/g,'\n');const s=raw.slice(raw.indexOf('## Étape 6.6 '),raw.indexOf('## Étape 6.6.5'));const p=s.split(/\n(?=- )/).filter(b=>b.startsWith('- ')).find(b=>/hors équation/i.test(b));console.log('puce trouvée ?',!!p,'| mentionne « git status pendant la revue » ?',p?p.includes('git status pendant la revue'):'n/a');"
```

→ `puce trouvée ? true | mentionne « git status pendant la revue » ? true`.
L'assertion réparée **passe** sur le dépôt d'aujourd'hui : elle ne rougit pas,
elle cesse d'être verte pour la mauvaise raison.

⛔ **Les trois autres issues restent écartées**, et leur écart appartient à
l'arbitrage déjà rendu — ce ticket ne le rouvre pas. L'issue 1 (amender les
trois clauses par bandeau) devient sans objet. L'issue 3 (retirer l'`it()` de
SKILL-90) perdrait une assertion réelle : SKILL-90 lie la puce à `git status
pendant la revue`, quand `puceHorsEquation` (SKILL-105) lui fait couvrir les
deux lignes hors registre — deux sujets, pas un doublon. L'issue 4 (ne rien
faire) laisserait se réaliser le risque ci-dessus.

## Portée

**Un seul fichier**, et il est de code de test :

| Fichier | Propriétaire | Ce que ce ticket y fait |
|---|---|---|
| `__tests__/escalation-wiring-coherence.test.js` | **SKILL-31 / SKILL-90** | D1 : le filtre de puces ; D2 et D3 : les deux commentaires que D1 rend faux |

### D1 — filtrer les vraies puces avant le `find` (`describe` SKILL-90)

Dans l'`it()` « le bullet « hors équation » de la section 6.6 rattache lui-même
sa ligne du gabarit à `git status pendant la revue` », la chaîne devient :

```js
    const bulletHorsEquation = section66
      .split(/\n(?=- )/)
      .filter((b) => /^- /.test(b))
      .map((b) => platir(b))
      .find((b) => /hors équation/i.test(b));
```

Trois points, chacun avec son motif :

- **`.filter((b) => /^- /.test(b))`** — c'est le geste que l'arbitrage prescrit :
  il élimine le bloc d'indice 0, le préambule, seul responsable de la vacuité.
- **`.map((b) => platir(b))`**, ajouté **en plus** du filtre. Motif : l'assertion
  qui suit est une assertion de **contenu**
  (`.includes('git status pendant la revue')`), et sans aplatissement elle
  rougirait à tort le jour où un ticket ré-enroulerait la puce en coupant cette
  chaîne par un `\n`. C'est un **faux positif** évité, pas un faux négatif —
  l'assertion passe déjà sans lui (mesure du § Décision). ⚠️ L'ordre compte :
  `filter` **avant** `map`, sans quoi l'ancre `^- ` porterait sur un texte déjà
  aplati. C'est l'ordre exact de `pucesDe66` (SKILL-105) dans ce même fichier.
  `platir` est **déjà importé au module** (l. 16,
  `from './helpers/prompt-blocks.js'`) : D1 n'ajoute aucun import.
- ⛔ **La variable garde son nom, `bulletHorsEquation`.** Ne pas la renommer en
  `puceHorsEquation` : ce nom est déjà pris dans ce fichier, par une **fonction**
  du `describe` SKILL-105 (`const puceHorsEquation = (raw) => …`). Les deux
  portées lexicales sont disjointes, donc JavaScript l'accepterait — et c'est
  précisément ce qui rend l'homonymie dangereuse : deux entités de nature
  différente sous le même nom dans un fichier de plus de mille lignes.

⛔ **Le premier `it()` du `describe` SKILL-90** (« la section 6.6 interdit
explicitement d'ajouter cette escalade aux `U` ») **n'est pas touché** : il teste
`section66` **entière**, sans découpe en blocs, et son régime est sain.

### D2 — le commentaire de tête de l'`it()` réparé (`describe` SKILL-90)

Ce commentaire raconte le finding 6 de la gate de SKILL-90 et conclut :
« Fixé en isolant D'ABORD le bullet qui porte « hors équation » (le seul que ce
ticket ajoute), PUIS en vérifiant qu'IL contient, lui, la mention… ». Cette
phrase affirme un fix qui **n'a pas eu lieu** : le `split` seul n'isolait aucune
puce.

Le commentaire est **complété, jamais réécrit** — l'historique de SKILL-90 reste
ce qu'il a été. S'y ajoute : que le fix de SKILL-90 était **incomplet**, pourquoi
(le bloc d'indice 0 est le préambule, qui porte déjà les deux chaînes cherchées),
que le défaut a été constaté par la gate de SKILL-105 et escaladé en
`E1 (finding 6)`, et que SKILL-108 le complète par le `filter`.

### D3 — le commentaire de `pucesDe66` (`describe` SKILL-105)

Le long commentaire au-dessus de `const pucesDe66` porte le constat d'origine du
défaut. **Deux** de ses clauses deviennent fausses au commit de D1, et une
troisième devient historique :

1. « **Ce fichier ne la réécrit pas** — elle n'appartient pas à ce ticket, et le
   § ✅ Autorisation écrite de specs/skill-105.md n'autorise sur son code
   existant que la remontée des deux helpers. » → ce fichier **la réécrit
   désormais**, sous l'autorisation de SKILL-108. La clause est amendée en
   nommant le ticket qui a levé l'interdit.
2. « l'assertion d'unicité plus bas protège donc `puceHorsEquation`, **LOCAL à ce
   `describe`, et rien d'autre**. » → après D1, l'assertion d'unicité
   (« EXACTEMENT une puce de la section 6.6 porte la locution ») protège **les
   deux** consommateurs : `puceHorsEquation` (SKILL-105) *et* le `find` de
   SKILL-90, qui regarde désormais les vraies puces. C'est un gain de portée, et
   il doit être écrit là où la clause disait le contraire.
3. Le constat rejouable cité (`blocks.findIndex(…)` rend `0`,
   `blocks[0].startsWith('- ')` rend `false`) **reste vrai du `split` nu** — mais
   plus aucune assertion ne consomme ce `split` nu. Le commentaire le dit :
   constat conservé comme **historique** du défaut, plus comme description d'un
   comportement en vigueur.

⛔ **Le corps de `pucesDe66` et celui de `puceHorsEquation` ne changent pas.**
D3 ne touche que de la prose de commentaire ; les assertions du `describe`
SKILL-105 sont des non-régressions (§ Tests, cas 4).

### Rien d'autre

`commands/sdd-run-ticket.md` **n'est pas modifié** — ce ticket répare
l'instrument, pas ce qu'il mesure. Aucun fichier de `commands/`, `prompts/`,
`rules/` ni `tools/` n'est touché ; aucune autre spec livrée n'est amendée
(§ Hors-scope). La spec du ticket n'est jamais item de son propre § Portée.

## Hors-scope

- **Aucun bandeau de supersession sur `specs/skill-105.md`.** L'arbitrage de
  l'escalade l'a déjà tranché, sous le titre « Résidu assumé, à ne pas taire » :
  son § Portée D1 cite l'expression **d'avant** le filtre
  (`section66.split(…).find(…)`), qui devient périmée dans sa lettre et exacte
  dans son fond. Motif : une spec livrée est un **compte rendu daté**, pas un
  contrat vivant, et le geste que SKILL-105 a lui-même prescrit — réparer plutôt
  que documenter — rend la clause vraie. La même lecture couvre son § Tests cas 8
  (« Non-régression SKILL-31 / SKILL-90 … restent **inchangées** ») : cette clause
  enregistre ce que SKILL-105 n'a pas touché, elle n'interdit pas à un ticket
  ultérieur d'y toucher. Et son § ✅ Autorisation écrite bornait l'implémenteur
  **de SKILL-105**, pas les tickets suivants.
- **Le motif dupliqué n'est pas factorisé.** Après D1, deux découpes de la même
  section en puces coexistent dans ce fichier : celle de SKILL-90 (partant de
  `extractBetween`) et `pucesDe66` (partant de `sectionEntre`). Remonter un
  helper commun au module — geste que le commentaire de `pucesDe66` recommande
  dans son propre périmètre — dépasserait l'arbitrage rendu, qui dit
  « réparer l'assertion », et toucherait le code que `specs/skill-105.md` s'est
  réservé. **Condition de réouverture** : un troisième consommateur de puces de
  la § 6.6, ou une divergence constatée entre les deux découpes.
- **`__tests__/impl-templates-coherence.test.js` n'est pas touché.** Il porte le
  **troisième** usage du motif `split(/\n(?=- )/)` du dépôt (`function bullets`),
  et il est **sain** : son `find` ancre sur `/^- Spec \*{0,2}ambiguë/i`, une regex
  que le préambule ne peut pas matcher, puisqu'elle exige elle-même le tiret.
  Constat :
  `grep -rn 'split(/' --include="*.js" __tests__/ | grep '(?=- )'` → trois sites,
  dont deux dans `escalation-wiring-coherence.test.js`.
- **Aucune re-mesure de plafond de taille.** `skill-size-ceiling-coherence.test.js`
  plafonne `commands/`, `prompts/`, `rules/` et le `CLAUDE.md` — et **exempte
  explicitement** `tools/` et `__tests__/` (commentaire du fichier, « cette
  exemption couvre le fait de ne pas ÉTENDRE ce plafonnement à
  `tools/`/`__tests__/` »). Ce ticket ne touche qu'un fichier de `__tests__/` :
  rien à re-mesurer, aucune constante à bouger.
- **La règle des 800 lignes ne s'applique pas.** Elle vise `db/repo/*.ts`,
  `lib/**/*.ts` et `components/**/*.tsx` — pas `__tests__/*.js` — et ce ticket
  n'**ajoute** aucune fonction : il modifie une expression et deux commentaires.
  Ne pas scinder `escalation-wiring-coherence.test.js` (1075 lignes) à cette
  occasion.
- **Les trois escalades ouvertes du dépôt** (`SKILL-104 · E1 (finding 8)`,
  `SKILL-106 · E1 (finding 7)`, `SKILL-69 · E1 (finding 6)`) sont **hors lot** et
  ne sont pas traitées ici.

## Tests

Le livrable **est** un test : ses cas sont donc des **mutations-témoins** sur
`commands/sdd-run-ticket.md`, chacune jouée pour de vrai, constatée, puis
annulée. ⚠️ Le critère qui compte n'est pas « l'assertion est verte » — elle
l'était déjà — mais « l'assertion **rougit** là où elle restait verte avant ce
ticket ».

1. **La suppression de la puce fait rougir.** Mutation : retirer intégralement,
   de la § Étape 6.6 de `commands/sdd-run-ticket.md`, la puce qui porte
   « hors équation ». Attendu **après** D1 : l'assertion
   `expect(bulletHorsEquation).not.toBeUndefined()` **rouge**.
   ⚠️ **Attendu avant D1, à constater aussi** : la même mutation laisse
   l'assertion **verte** — c'est cette différence, et elle seule, qui prouve que
   la vacuité est levée. Le rapport porte les deux observations.
2. **La perte de la mention fait rougir.** Mutation : dans cette même puce,
   retirer la chaîne `git status pendant la revue` **sans la retirer du reste de
   la section** (elle vit aussi dans le gabarit du registre, et doit y rester).
   Attendu après D1 : l'assertion `.includes('git status pendant la revue')`
   **rouge**. Avant D1 : **verte** — même démonstration qu'au cas 1.
3. **Non-régression, `describe` SKILL-90, premier `it()`.** « la section 6.6
   interdit explicitement d'ajouter cette escalade aux `U` » est **inchangé** et
   reste vert : il ne découpe rien en blocs. Aucune assertion neuve.
4. **Non-régression, `describe` SKILL-105.** Les quatre familles bâties sur
   `pucesDe66` / `puceHorsEquation` — couverture des deux lignes hors registre,
   **unicité** de la puce, absence de « précède immédiatement », déclencheur de
   chaque ligne — sont **inchangées** et restent vertes. D3 ne touche que leur
   commentaire. Aucune assertion neuve.
   ⚠️ L'assertion d'**unicité** change de statut sans changer de code : elle
   devient le garde de **deux** consommateurs (cf. D3, point 2). Ce changement
   est de portée, pas de comportement — il n'a donc pas de mutation propre, et
   c'est D3 qui l'enregistre.
5. **Non-régression, `__tests__/impl-templates-coherence.test.js`.** Le fichier
   est **inchangé** et reste vert ; son `bullets()` non filtré n'est pas un
   défaut (§ Hors-scope). Aucune assertion neuve.
6. **Le reste de la suite est vert et non touché.** Aucun autre fichier de
   `__tests__/` n'est modifié.

⛔ **Pas de méta-test.** N'écris **aucune** assertion qui inspecterait le source
de `escalation-wiring-coherence.test.js` pour vérifier qu'il contient un
`.filter(…)` : les cas 1 et 2 prouvent le comportement, un test du texte du test
ne prouverait que sa graphie et ajouterait un troisième texte de la même ancre —
défaut que `specs/skill-90.md` documente déjà.

## Vérification

Toutes les commandes se jouent **depuis le worktree du ticket**, jamais depuis
`$HOME/.claude` : le checkout vivant ne porte pas la branche, et rendrait l'état
d'**avant**.

1. **Environnement.** Les worktrees de `claude-config` vivent hors de son
   arborescence et `node_modules/` y est gitignoré :

   ```bash
   cd "<worktree>" && node -e "console.log(require.resolve('vitest/package.json'))"
   ```

   Échec → `npm install` dans **ce** worktree avant toute autre étape. Ni
   présumer résolu, ni installer à l'aveugle.

2. **Le défaut, constaté avant de le corriger** — la commande du § Problème,
   jouée `cd "<worktree>"`, doit rendre `indice du find : 0` et
   `ce bloc commence par un tiret ? false`. Si elle rend autre chose, **arrêter
   et signaler** : la prémisse du ticket n'est plus vraie.

3. **Les deux mutations-témoins, réellement jouées.** Pour le cas 1 puis le
   cas 2 du § Tests : appliquer la mutation, lancer
   `cd "<worktree>" && npx vitest run escalation-wiring`, **constater le rouge**,
   annuler la mutation (`git checkout -- commands/sdd-run-ticket.md`), relancer
   et **constater le retour au vert**. Le rapport final les liste avec leur
   résultat **réel**, jamais annoncé sans avoir été observé.

4. **Le filtre est bien là, et il est le second.** Deux occurrences attendues
   après D1 — celle de SKILL-90 et celle de `pucesDe66` :

   ```bash
   cd "<worktree>" && grep -c 'filter((b) => /\^- /.test(b))' __tests__/escalation-wiring-coherence.test.js
   ```

   → **2**. Cette commande rend **1** avant le ticket : elle peut donc rougir.

5. **Le fichier ciblé est vert en entier.**

   ```bash
   cd "<worktree>" && npx vitest run escalation-wiring
   ```

6. **La suite complète est verte.**

   ```bash
   cd "<worktree>" && npm test
   ```

7. **Le commit est scopé** — les chemins de la **branche**, pas de la pointe :

   ```bash
   git -C "<worktree>" diff --name-only main...HEAD
   ```

   ⛔ Pas `git show --stat HEAD`, qui ne voit que le dernier commit. Attendu :
   `__tests__/escalation-wiring-coherence.test.js` et `specs/skill-108.md`, et
   rien d'autre. ⚠️ Si `commands/sdd-run-ticket.md` y apparaît, une
   mutation-témoin n'a pas été annulée — **arrêter et signaler**.
