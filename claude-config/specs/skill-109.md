---
id: SKILL-109
title: SKILL-104 E1 finding 8 : l aiguillage de CLAUDE.md vers la regle cesse d enumerer ce qu elle porte
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-04
---

# SKILL-109 — L'aiguillage de `CLAUDE.md` vers la règle cesse d'énumérer

## Problème

`CLAUDE.md` § « Maturation — la méthode vit dans une règle, pas ici » ouvre sur une
phrase qui **énumère** ce que porte `rules/maturation.md` : « les contrôles à passer
avant d'écrire une clause, le rituel de fermeture d'une escalade E1, l'échelle de
choix du modèle ». Trois choses. SKILL-104 en a ajouté une **quatrième** dans la
règle — `### Portée conventionnelle : ce qu'un § Portée fermé n'a pas à énumérer` —
et l'énumération continue d'en annoncer trois.

Constat, depuis `$HOME/.claude` :

```
sed -n '/^### Maturation/,/^1\./p' CLAUDE.md
grep -n '^### \|^#### ' rules/maturation.md
```

Ce n'est pas cosmétique. Parmi les lecteurs de la règle, « celui qui **mature** » est
celui à qui SKILL-104 § D1 n'accorde **aucune** projection : les trois modes d'emploi
de sous-agent portent le bloc `PROJECTION:portee-conventionnelle` (constat :
`git grep -c "PROJECTION:portee-conventionnelle" -- prompts/`), lui n'a que cette
phrase. Et en maturation **cross-repo** — le cas nominal du geste — la règle ne
s'auto-injecte pas : son frontmatter `paths:` est résolu relativement au répertoire
d'où la session a été lancée. Un inventaire faux est donc son unique aiguillage.

Escalade d'origine : `specs/skill-104.md` § Escalades (D10), `E1 (finding 8)`,
close par ce ticket le 2026-09-04. Sa ligne de diagnostic est déjà écrite —
**contrôle 1**, « Grep le nom, pas seulement ses porteurs connus ».

## Décision

**D1 — Une formule non close, pas une énumération corrigée.** Corriger le compte
(« quatre choses ») reconduit le défaut : la cinquième section le périmera. La phrase
cesse d'inventorier et dit ce que la règle **est**, en reprenant la première phrase
de la règle elle-même (`rules/maturation.md`, sous `# Règle — maturation d'un
ticket` : « Elle porte ce qu'exige le geste de **maturer**, et rien d'autre »). Les
deux lignes d'énumération sont remplacées par :

> globale : elle porte **tout** ce qu'exige ce geste, et rien d'autre — les
> contrôles ci-dessous n'en sont qu'une part.

⚠️ **La seconde moitié n'est pas de l'ornement.** Sans elle, un lecteur qui voit sept
titres numérotés juste en dessous conclut que la règle **est** ces sept contrôles, et
l'aiguillage échoue autrement. C'est elle qui envoie ouvrir le fichier ; le
paragraphe ⛔ sous la liste dit déjà **comment** (« ouvre-la toi-même », avec le
`node -e` qui résout son chemin) — ce ticket ne le touche pas.

**D2 — Budget non croissant : aucun plafond n'est franchi, aucun n'est rehaussé.**
Mesuré : la formule pèse **16 octets de moins** que l'énumération qu'elle remplace ;
`CLAUDE.md` passe de **13125** à **13109** octets (LF). `PLAFOND_CLAUDE_MD` reste à
**13125** — l'assertion S6 est un `toBeLessThanOrEqual`, elle ne réclame pas
l'égalité. **Ni D1 ni D3 de SKILL-104 n'est contredite** : D1 refusait de faire
grossir la surface la plus chère du dépôt, ce geste la réduit ; D3 déclarait le
plafond immobile, il l'est.

⚠️ **Le bloc de commentaire de `PLAFOND_CLAUDE_MD` est un journal, et il devient
faux.** Sa dernière entrée se termine sur « après : 13125, EXACTEMENT — même
doctrine, marge nulle » ; la marge devient 16. La convention du fichier pour ce cas
exact est déjà écrite quelques entrées plus haut, sur SKILL-96 : une entrée datée qui
nomme le ticket, dit « à budget CONSTANT — pas un rehaussement », donne l'avant et
l'après, et conclut que la constante ne bouge pas. Ce ticket écrit la sienne sur ce
modèle. Constat de la convention :
`grep -n "budget CONSTANT" __tests__/skill-size-ceiling-coherence.test.js`.

**D3 — Les deux `it()` neufs vont dans L1.4d, pas dans L1.4c.** Deux raisons, dont
chacune suffirait.

- **Le sujet.** L1.4c (`— méthode de maturation : les contrôles écrits`) assère sur
  le contenu de `rules/maturation.md` ; L1.4d (SKILL-100, `— le noyau compact :
  projection, pas copie`) assère sur la sous-section `### Maturation` de `CLAUDE.md`
  et déclare déjà `NOYAU_HEADING_RE`, l'ancre dont ces deux tests ont besoin. La
  phrase d'aiguillage est le **préambule de ce noyau**.
- **La contention.** `specs/skill-95.md` § Portée 3 — ticket **`wip`**, constaté par
  `node "$HOME/.claude/tools/backlog/backlog.mjs" list` — prescrit déjà **deux
  `it()` neufs dans L1.4c** et le passage de la ligne de comptage de ce bloc
  (« DIX-SEPT `it()` déclarés, DIX-HUIT tests exécutés ») à « DIX-NEUF / VINGT ».
  Deux tickets qui réécrivent la même ligne de compte en parallèle en sortiraient
  chacun avec le compte faux de l'autre. L1.4d **n'a pas** de ligne de comptage :
  le motif `it()\` déclarés` n'a qu'**une** occurrence dans le fichier, dans L1.4c
  (constat : `grep -n 'déclarés' __tests__/commands-shape-coherence.test.js`).

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `CLAUDE.md` | **SKILL-97 / SKILL-100** | § « Maturation … » : les deux lignes d'énumération remplacées par la formule non close (D1). Rien d'autre dans le fichier |
| `__tests__/skill-size-ceiling-coherence.test.js` | **SKILL-27** | entrée de journal datée dans le bloc de commentaire de `PLAFOND_CLAUDE_MD` (D2). ⛔ **La constante ne change pas** |
| `__tests__/commands-shape-coherence.test.js` | **SKILL-27** | deux `it()` neufs dans le bloc **L1.4d** (§ Tests) |

**Rien d'autre.**

⚠️ **Aucune ligne de ce § Portée n'est repérée par un numéro de ligne**, et c'est
délibéré : `specs/skill-95.md` (`wip`) touche les deux mêmes fichiers de test, sur
d'autres blocs, et l'ordre de livraison des deux tickets n'est pas décidé. Les
repères sont les noms de bloc (`L1.4c`, `L1.4d`), les noms de constante et les titres
de section. ⚠️ Corollaire assumé : l'entrée de journal de D2 s'insère **au-dessus** de
`PLAFOND_RULES`, donc décale la ligne que `specs/skill-95.md` cite pour lui
(« l. 599 ») si ce ticket-ci livre le premier. Le repère de SKILL-95 reste le **nom**
de la constante, qui ne bouge pas.

- Pas de `rules/maturation.md` : la règle est correcte, c'est son aiguillage qui ment.
- Pas de `prompts/impl-same.md`, `prompts/impl-cross.md` ni `prompts/reviewer.md` :
  ils ne portent pas cette phrase — ils portent le bloc
  `PROJECTION:portee-conventionnelle`, intouché ici. Constat :
  `git grep -c "l'échelle de choix du modèle" -- prompts/` ne rend **aucune** ligne.
- Pas de `commands/mature.md` ni `commands/reflect.md`, qui portent chacun une
  énumération voisine (constat : `git grep -n "l'échelle de choix du modèle" --
  commands/` rend **une** ligne dans chacun) : elles s'adressent au skill qui les
  lit, dans une session déjà ouverte sur la méthode, et non au maturateur cross-repo
  privé de projection. Les corriger est un autre ticket, sur un autre motif.

## Hors-scope

- **`specs/skill-95.md`.** Son § D3 écrit « `PLAFOND_CLAUDE_MD` (`13125`, l. 532) ne
  bouge **pas** : `CLAUDE.md` n'est pas touché (D7), et sa marge est nulle elle
  aussi », et son § D7 « (`CLAUDE.md` + `PLAFOND_CLAUDE_MD`, à marge nulle) ». La
  marge devient 16 : ces deux incises deviennent fausses. Ce ticket n'y touche pas,
  pour deux raisons cumulées. (a) Le **domicile** du nombre est le bloc de
  commentaire de la constante, que ce ticket met à jour — c'est là que le prochain
  ticket le lira, et `specs/skill-95.md` n'en est qu'un lecteur daté. (b) **SKILL-95
  est `wip`** : un implémenteur travaille depuis cette spec en ce moment, l'amender
  sous lui est la friction que le dépôt paie ailleurs, et le geste correct (bandeau
  chez une spec livrée, correction en place sinon) dépend d'un statut qui aura
  peut-être changé. La conclusion opératoire des deux incises (« SKILL-95 ne touche
  pas `CLAUDE.md` ») reste vraie, et une marge de 16 octets la renforce plutôt
  qu'elle ne l'affaiblit.
- **La ligne de comptage de L1.4c** — elle appartient à SKILL-95 (D3).
- **Une politique générale de test des aiguillages.** Ce ticket garde **cet**
  aiguillage-ci. Le dépôt en porte d'autres (`commands/mature.md`,
  `commands/reflect.md`) qu'il ne couvre pas et ne prétend pas couvrir.

## Tests

`__tests__/commands-shape-coherence.test.js`, bloc **L1.4d**, deux `it()` neufs dans
le `describe` existant (`L1 (SKILL-27) — vocabulaire d'effort officiel, et
compression de la prose`), qui fournit déjà `readNorm`, `extractSubsection` et
`NOYAU_HEADING_RE`.

**Le préambule, isolé.** Les deux assertions portent sur le corps de la sous-section
**avant son premier item numéroté**, jamais sur la sous-section entière : le ⛔ qui
suit la liste parle de cross-repo, de `specs/**/*.md` et de `..`, et une assertion
fichier-entier y trouverait des mots sans rapport. Découpe locale de trois lignes,
bornée au premier `/^\d+\.\s/` — même doctrine de copie locale délibérée que
`extractSubsection` juste au-dessus.

- **Cas 1 — l'aiguillage porte la formule non close.** Le préambule contient
  `ce qu'exige ce geste, et rien d'autre` **et** `n'en sont qu'une part`. Les deux
  moitiés sont assertées **séparément** : une assertion unique laisserait disparaître
  l'une des deux sans rougir, et c'est la seconde qui porte l'aiguillage (D1).
  *Mutation-témoin : retirer « — les contrôles ci-dessous n'en sont qu'une part »
  → rouge sur la seconde assertion seule, la première restant verte.*
- **Cas 2 — l'aiguillage n'inventorie plus ce que la règle porte.** Le préambule ne
  contient ni `rituel de fermeture` ni `échelle de choix du modèle`, les deux membres
  de l'énumération périmée, assertés séparément pour la même raison. ⛔ Assertion
  **bornée au préambule de `CLAUDE.md`**, jamais au dépôt : les deux locutions sont
  vivantes et légitimes dans `commands/mature.md`, `commands/reflect.md` et une
  dizaine de specs — un garde transverse comme celui du nombre périmé de contrôles
  (L1.4c) serait faux ici et rougirait sur du texte correct.
  *Mutation-témoin : recoller l'énumération d'origine → rouge, et le message nomme la
  locution retrouvée.*

⚠️ **Ce que ces deux cas ne garantissent pas, dit franchement.** Ils rougissent sur le
retour de **cette** énumération-ci, pas sur un inventaire neuf écrit avec d'autres
mots : aucune assertion mécanique ne distingue « inventaire » de « formule » dans de
la prose libre. C'est le **cas 1** qui porte réellement l'invariant — un inventaire
réécrit à la place de la formule le fait rougir, quels que soient ses mots. Le cas 2
est le cliquet sur la régression exacte, pas une garantie de forme.

**Non-régression, énumérée.**

- L1.4d, cas existant (« le noyau des sept titres est une PROJECTION du texte de
  `rules/maturation.md` ») : vert sans retouche. `extraireItemsNumerotesContigus` ne
  collecte que des lignes `^\d+\.` contiguës depuis 1, et le préambule réécrit n'en
  contient aucune ; les sept titres ne sont pas touchés.
- L1.4c, `CLAUDE.md porte un pointeur nommant rules/maturation.md` : vert, la
  sous-section conserve deux occurrences littérales du chemin.
- L1.4b (jetons morts, `think-hard` / `ultrathink`) : vert, aucun des deux mots
  n'entre ni ne sort.
- S6 (`skill-size-ceiling-coherence.test.js`, `CLAUDE.md tient sous
  PLAFOND_CLAUDE_MD`) : vert **sans** retouche de la constante (D2), le fichier
  passant sous le plafond au lieu de l'égaler.
- S7 (`rules/`) : vert, `rules/maturation.md` n'est pas touché.

## Vérification

Depuis le worktree, après l'**Étape 0.5** (`node -e
"console.log(require.resolve('vitest/package.json'))"` ; sur ce dépôt les worktrees
vivent hors arborescence et `CLAUDE.md` documente `npm install` comme préalable
explicite — c'est la confirmation que l'Étape 0.5 exige avant d'installer) :

1. **La mesure.** `node -e "const fs=require('fs');console.log(Buffer.byteLength(fs.readFileSync('CLAUDE.md','utf8').replace(/\r\n/g,'\n'),'utf8'))"`
   rend **13109**, et `grep -n "const PLAFOND_CLAUDE_MD"
   __tests__/skill-size-ceiling-coherence.test.js` rend toujours **13125**. Le
   premier est strictement sous le second.
2. **La formule est là, l'énumération n'y est plus.**
   `sed -n '/^### Maturation/,/^1\./p' CLAUDE.md` : la sortie porte les deux moitiés
   de D1 et **aucune** des deux locutions périmées.
3. **Les sept titres n'ont pas bougé.** `git diff CLAUDE.md` ne montre que le
   préambule — aucune des sept lignes numérotées n'apparaît dans le diff.
4. **Le journal du plafond.** `grep -n -B2 -A6 "SKILL-109"
   __tests__/skill-size-ceiling-coherence.test.js` : l'entrée datée existe, nomme
   l'avant (13125) et l'après (13109), et dit que la constante ne bouge pas.
5. **Les deux `it()` sont dans L1.4d, et L1.4c est intacte.**
   `awk '/--- L1\.4d/,/--- L1\.5/' __tests__/commands-shape-coherence.test.js | grep -c "it("`
   augmente de 2 ; le même comptage borné `/--- L1\.4c/,/--- L1\.4d/` est
   **identique** à celui obtenu sur
   `git show HEAD:__tests__/commands-shape-coherence.test.js`.
6. **Mutations-témoins.** Les trois du § Tests, jouées **une par une**, constatées
   rouges avec le bon message, puis annulées.
7. **Suite complète.** `npm test` vert.
