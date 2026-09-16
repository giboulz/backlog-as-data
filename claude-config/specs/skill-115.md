---
id: SKILL-115
title: SKILL-110 E1 findings 1 et 4 : locutions citees coupees dans __tests__ et bandeau d amendement sur le cas 10 de specs/skill-105.md
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-06
---

# SKILL-115 — L'onde de choc de la doctrine du bandeau, dans le fichier qui la teste

## Problème

Deux escalades E1 ouvertes sur SKILL-110 (`shipped`), arbitrées le 2026-09-06
(`specs/skill-110.md` § Escalades (D10), paragraphes **Arbitrage**). Elles ne sont
pas deux défauts : c'est **le même**, à un tour d'écart.

**Le mécanisme.** La doctrine du bandeau d'amendement (`specs/skill-106.md` § D4,
`specs/skill-110.md` § D1) veut qu'une spec livrée rendue fausse par un commit
reçoive, **dans ce commit**, un bandeau adjacent nommant l'amendeur. Le dépôt teste
cette doctrine avec `__tests__/escalade-arbitrage-bandeau-coherence.test.js`, dont
chaque entrée de la table `POINTS` **cite littéralement** le texte amendé
(`startAnchor`, `corpsIntact`). Or plusieurs specs livrées énoncent, dans leur
§ Vérification, que telle locution **n'apparaît nulle part** dans `__tests__/`.
Poser un point, c'est donc écrire dans `__tests__/` exactement ce qu'un
§ Vérification y exige absent : le test de la doctrine falsifie les constats de la
doctrine.

**Finding 1 — le tour déjà joué.** SKILL-110 a ajouté le cinquième point
(`specs/skill-27.md`). Son `startAnchor` et son `corpsIntact` portent en clair
`garde ses deux assertions de garde-fou`, la locution dont le § Vérification 4 du
**même ticket** exige l'absence. Constaté sur `main` :

```
cd "$HOME/.claude" && grep -rc "garde ses deux assertions de garde-fou" __tests__/
```

rend `__tests__/escalade-arbitrage-bandeau-coherence.test.js:2`, et `0` partout
ailleurs. Le défaut déborde du ticket : deux constats de `specs/skill-106.md`
(spec **livrée**) — « obtient **zéro occurrence** » et « rend **0** sur chaque
fichier » — sont faux depuis ce commit.

**Finding 4 — le tour suivant, encore à jouer.** Le même commit a porté `POINTS` à
**cinq** entrées, dont une nomme `SKILL-106`. `specs/skill-105.md` § Tests, cas 10,
qui **dicte** l'en-tête de ce fichier de test, énonce sans réserve de date que « les
quatre points nomment le même » et que la lecture par ligne de l'`amendeur` n'est
donc pas falsifiable. SKILL-110 § D3 a corrigé l'**en-tête du fichier de test** ; la
**spec** qui le dicte n'a rien reçu. Constaté sur `main` :

```
cd "$HOME/.claude" && git grep -n "les quatre points nomment le même" -- 'specs/'
```

rend `specs/skill-105.md:582`, clause non amendée.

**Et le bandeau qui répare le finding 4 rejoue le finding 1.** Ce bandeau naît d'un
**arbitrage d'escalade** : l'en-tête du fichier de test l'appelle nommément (« il
survivra au prochain arbitrage, qui y ajoutera ses lignes dans la table `POINTS`
ci-dessous »), donc il prend une **sixième** entrée — dont le `corpsIntact`
porterait, en clair dans ce fichier, `les quatre points nomment le même`, la locution
dont le § Vérification 6 de `specs/skill-110.md` exige l'absence **de ce fichier
précis**. Constat de l'état actuel :

```
cd "$HOME/.claude" && grep -c "les quatre points nomment le même" __tests__/escalade-arbitrage-bandeau-coherence.test.js
```

rend **0** aujourd'hui, et c'est ce `0` qu'il faut préserver **en ajoutant** l'entrée.

## Décision

**D1 — La locution citée s'écrit COUPÉE, jamais raccourcie.** Toute locution qu'un
§ Vérification livré déclare absente de `__tests__/` et qu'une entrée de `POINTS`
doit néanmoins citer est écrite en **deux littéraux JS concaténés**, la coupure
tombant **à l'intérieur** de la locution. La valeur d'exécution est **identique** :
l'ancre couvre exactement ce qu'elle couvrait, le contrat de l'en-tête du fichier
(« `startAnchor` DOIT couvrir tout ce que `corpsIntact` doit pouvoir voir
disparaître ») tient mot pour mot, et le `grep` rend `0`.

⛔ **Ne pas raccourcir l'ancre** — la variante que l'escalade esquissait. Son coût est
**invisible aux tests** : `sectionEntre` s'appuie sur `extractBetween`, qui fait un
`indexOf` de préfixe (`__tests__/helpers/prompt-blocks.js`) ; une ancre tronquée
commence à la même position, rend la **même** tranche et reste **verte**. Le contrat
de l'en-tête n'est gardé par aucune assertion : le violer ne coûte rien à l'exécution
et tout à la relecture.

Le geste n'est pas neuf. Le dépôt le pratique déjà, nommément pour la même raison :
`__tests__/review-log-baseline-coherence.test.js`,
`const PRE_SKILL69_KEY = 'subagent' + 'Tokens';`, commenté « le nom d'avant est
reconstruit en deux morceaux pour ne pas apparaître, en clair, dans ce fichier
(Vérification nº 3 de `specs/skill-69.md`) ». Constat :
`grep -n "'subagent' + 'Tokens'" __tests__/review-log-baseline-coherence.test.js`.

**D2 — Un bandeau `⚠️ **Amendée par [[SKILL-110]]**` adjacent au cas 10 de
`specs/skill-105.md`.** Forme et placement sont ceux de `specs/skill-106.md` § D4 et
`specs/skill-110.md` § D1 : un **paragraphe**, séparé par des lignes vides, **jamais**
un blockquote `>` (famille distincte, cf. `__tests__/helpers/legacy-path-policy.js`),
**adjacent** au point amendé et non en tête de section, indenté à l'intérieur de
l'item numéroté. Modèles en place : `specs/skill-13.md` (bandeau `[[SKILL-44]]` sous
la puce `determineMode`) et `specs/skill-27.md` (bandeau `[[SKILL-106]]` sous la puce
Étape 4.5).

⚠️ **Déixis.** Le bandeau vit chez l'**amendé**, donc il **nomme l'amendeur** —
**SKILL-110**, le ticket dont le commit a porté `POINTS` à cinq — et **jamais** ce
ticket-ci. Écrire `[[SKILL-115]]` inverserait qui amende qui. Même régime que
SKILL-110 posant `[[SKILL-106]]` sans se nommer, et que SKILL-86 posant
`[[SKILL-85]]`.

Le corps du cas 10 n'est pas réécrit : une spec livrée est un compte rendu daté.

**D3 — Le bandeau de D2 prend une entrée dans `POINTS`, et c'est D1 qui la rend
possible.** Le fichier se déclare extensible pour exactement ce cas (« Un futur
arbitrage ajoute SON entrée ici »), et ce bandeau naît d'un arbitrage d'escalade :
c'est sa **provenance** qui le classe, pas son sujet — même critère que
`specs/skill-110.md` § D2. Corollaire :
`__tests__/preflight-contract-bandeau-coherence.test.js` n'est **pas** touché.

**D4 — Aucun garde neuf sur la coupure, et c'est écrit.** La coupure de D1 est tenue
par un **commentaire sur place** citant les clauses livrées qui en dépendent, et par
le § Vérification de ce ticket — pas par une assertion. C'est le niveau que le dépôt
a déjà retenu pour le même geste (SKILL-69 ci-dessus : coupure + commentaire citant
son § Vérification, aucun test). Motif écrit plutôt que subi : un garde devrait
lui-même porter les deux locutions (coupées) **et** s'exempter de son propre balayage
— la machinerie que `__tests__/commands-shape-coherence.test.js` paie pour ses 22
renommages (constante `SELF` :
`grep -n "const SELF" __tests__/commands-shape-coherence.test.js`), disproportionnée
pour deux locutions. La conséquence assumée est nommée en mutation-témoin 6.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `__tests__/escalade-arbitrage-bandeau-coherence.test.js` | **SKILL-105** | (a) la locution du point `specs/skill-27.md` coupée en deux littéraux, dans `startAnchor` **et** dans `corpsIntact` (D1) ; (b) une **sixième** entrée dans `POINTS` pour `specs/skill-105.md` § Tests cas 10, sa locution citée coupée de la même façon (D1 + D3) ; (c) les deux commentaires qui comptent « cinq bandeaux » portés à **six** |
| `specs/skill-105.md` | **SKILL-105** | bandeau `⚠️ **Amendée par [[SKILL-110]]**` adjacent à la clause ⚠️ du cas 10 (D2) — corps **non** réécrit |

**Rien d'autre.**

- Pas de `specs/skill-110.md` : ses deux paragraphes **Arbitrage** et les deux
  marqueurs `→ Traitée par SKILL-115 (2026-09-06).` sont posés **avant** ce ticket,
  dans le commit `chore(backlog)` qui l'ouvre — c'est le rituel de fermeture
  (`rules/maturation.md`, § « Refermer une escalade E1 »), pas un livrable
  d'implémentation. Constat : `node tools/backlog/backlog.mjs escalations` ne liste
  plus SKILL-110.
- Pas de `specs/skill-106.md` : ses deux constats redeviennent **vrais** par D1, sans
  être touchés. Sa dette propre (le § D4 cite `specs/skill-104.md` § D2 à l'état
  `wip`, clause que SKILL-105 § D3 a corrigée dans `specs/skill-86.md` mais pas ici)
  est antérieure et indépendante, comme `specs/skill-110.md` § Portée l'écrit déjà.
  Constat inchangé : `grep -c "Amendée par \[\[SKILL-105\]\]" specs/skill-106.md`
  rend **0**. Laissée ouverte.
- Pas de `specs/skill-27.md` : son bandeau est posé par SKILL-110 ; D1 ne touche que
  la façon dont le fichier de test **le cite**.
- Pas de `__tests__/commands-shape-coherence.test.js` : aucun titre d'`it` n'est
  renommé — l'issue déjà écartée par `specs/skill-106.md` et `specs/skill-110.md`.
- Pas de `__tests__/preflight-contract-bandeau-coherence.test.js`, ni sa table
  `POINTS`, ni sa map `contenus` (D3).
- Pas de `__tests__/helpers/bandeau-amendement.js` : le helper exporte déjà
  `texteBandeau` et `portesLeBandeauDe`, rien à promouvoir.
- Pas de garde neuf sur la coupure (D4).

## Hors-scope

- **Une politique générale de test des bandeaux d'amendement.** Refusée par le
  § Hors-scope de `specs/skill-105.md`, par `specs/skill-104.md` § Défenses (défense
  B) et par le ⛔ de l'en-tête du fichier de test. Ce ticket ajoute **son** point.
- **Un balayage du dépôt à la recherche des autres locutions citées à la fois par un
  § Vérification livré et par `__tests__/`.** Ce ticket traite les deux que les
  escalades nomment ; il ne fait pas l'inventaire.
- **L'unification des deux familles de bandeaux** (paragraphe `Amendée par` vs
  blockquote `>` des chemins renommés) — sujet déclaré de SKILL-88.
- **La dette de `specs/skill-106.md`** (bandeau `[[SKILL-105]]` manquant sur son
  § D4) et l'escalade **SKILL-69 E1 (finding 6)**, laissées ouvertes.

## Tests

Le livrable **est** un fichier de test. Le § Tests décrit donc ses modifications : les
cinq familles d'`it.each` déjà écrites (bandeau adjacent, renvoi, substance, corps non
réécrit, déixis non inversée) consomment la table sans changer, et une entrée neuve
rend cinq tests neufs sans nouvelle famille.

### 1. La coupure du point `specs/skill-27.md` (D1) — deux sites

`startAnchor` et le premier littéral de `corpsIntact` sont écrits en **deux littéraux
concaténés**, la coupure tombant **à l'intérieur** de `garde ses deux assertions de
garde-fou`. La valeur d'exécution est inchangée : les cinq `it.each` de ce point
restent verts **sans retouche**, et c'est la preuve que la coupure ne coûte rien.

⚠️ La coupure est **commentée sur place**, nommant les trois clauses livrées qui en
dépendent : le § Vérification 4 de `specs/skill-110.md`, et les deux constats de
`specs/skill-106.md`. Sans ce commentaire, le prochain éditeur rejoint les littéraux
sans savoir ce qu'il casse — c'est tout ce qui tient la coupure (D4).

### 2. La sixième entrée de `POINTS` (D2 + D3)

- `nom` — `specs/skill-105.md § Tests, cas 10 — la contrainte de conception sur l'amendeur lu par ligne`
- `fichier` — la constante **déjà en place** `SPEC_105` ; ⛔ pas de constante neuve
  `SKILL_105` en doublon (`grep -n "^const SPEC_105" __tests__/escalade-arbitrage-bandeau-coherence.test.js`)
- `amendeur` — `SKILL-110` ; `specRenvoi` — `specs/skill-110.md`. Deux constantes
  neuves `ID_110` / `SPEC_110`, à côté des paires `ID_105`/`SPEC_105` et
  `ID_106`/`SPEC_106` déjà présentes
- `startAnchor` — ``⚠️ **Aucune mutation-témoin ne peut prouver que l'`amendeur` est lu par ligne**``.
  ⚠️ Cette ancre ne porte **pas** la locution que `corpsIntact` vérifie (elle est sur
  la ligne suivante) : réécrire la clause fait rougir `corpsIntact` **avec son propre
  message**, pas `sectionEntre`. Régime **nominal**, à la différence du point
  `specs/skill-27.md` où l'ancre est le début de la locution vérifiée et où
  `specs/skill-110.md` § Tests déclarait les deux rouges acceptables et distincts
- `endAnchor` — ``### Dans `__tests__/portee-conventionnelle-coherence.test.js` (D2a)``
- `sonde` — le bandeau dit que la contrainte est **tombée** et **pourquoi** : il
  nomme l'amendeur distinct (`SKILL-106`) **et** le mot `falsifiable`.
  `sondeLibelle` : « l'amendeur distinct (`SKILL-106`) ET le mot "falsifiable" ».
  ⛔ Ne pas sonder sur `SKILL-110` : c'est le marqueur du bandeau lui-même, la sonde
  serait vraie par construction et un bandeau vide passerait
- `corpsIntact` — après `platir`, la tranche contient la clause d'origine : « les
  quatre points nomment le même. C'est une contrainte de **conception**, écrite avec
  sa raison ». ⚠️ Écrite **coupée** (D1), même geste et même commentaire qu'au point
  1, autre clause livrée en cause : le § Vérification 6 de `specs/skill-110.md`

**Le bandeau posé dans `specs/skill-105.md`** dit, en un paragraphe indenté sous
l'item 10 : la contrainte de conception énoncée ci-dessus est **tombée** ; SKILL-110 a
ajouté un cinquième point dont l'`amendeur` est `SKILL-106`, distinct des quatre
premiers ; câbler l'amendeur en dur rend ce point rouge, donc la lecture par ligne est
désormais **falsifiable** ; le ⛔ « ne pas fabriquer de point témoin » n'est **pas**
levé (le point de SKILL-110 est exigé par une escalade, la falsifiabilité en est
l'effet, pas le motif) ; renvoi vers `specs/skill-110.md` § D3.

### 3. Les deux comptes de commentaire

Les deux commentaires qui disent « cinq bandeaux » disent désormais **six** :
`grep -n "cinq bandeaux" __tests__/escalade-arbitrage-bandeau-coherence.test.js` rend
deux lignes aujourd'hui, et doit rendre **0** après.

⛔ Les comptes **historiques** de l'en-tête ne sont **pas** touchés — « les quatre
points d'alors », « SKILL-110 ajoute un cinquième point » : ils sont datés et restent
vrais. De même la citation historique « quatre bandeaux vides » (objection 20 du
§ Challenge de `specs/skill-105.md`), recopiée dans un commentaire, reste telle
quelle.

### Mutations-témoins (jouées une par une)

1. Retirer le bandeau de `specs/skill-105.md` → rouge sur le point neuf **seul**, les
   cinq autres verts.
2. Le poser en tête du § Tests de `specs/skill-105.md` au lieu du cas 10 → rouge
   (l'ancre de début est la clause amendée elle-même).
3. Vider le bandeau de sa substance en gardant `Amendée par [[SKILL-110]]` et le
   renvoi → rouge sur la **sonde** seule.
4. Écrire `[[SKILL-115]]` à la place de `[[SKILL-110]]` → rouge (déixis / amendeur).
5. Réécrire la clause « les quatre points nomment le même … » du cas 10 → rouge sur
   `corpsIntact` du point neuf, **avec son propre message** (l'ancre de début survit).
6. **Rejoindre les littéraux coupés** (les deux sites du point 1, celui du point 2) →
   **aucun rouge**, et les deux `grep` des § Vérification 1 et 2 repassent à `2` et
   `1`. C'est la conséquence assumée de D4, constatée plutôt que découverte : la
   coupure est tenue par le commentaire et le § Vérification, pas par une assertion.
   ⛔ Ne pas la lire comme un trou de couverture à combler au passage.

### Non-régression, énumérée

- **Les cinq points existants de `POINTS`** : verts sans retouche. Le point
  `specs/skill-27.md` voit ses littéraux coupés, sa valeur d'exécution est identique ;
  les quatre premiers ne sont pas touchés du tout.
- **`__tests__/preflight-contract-bandeau-coherence.test.js`** : vert, non touché
  (D3). Constat :
  `grep -c "skill-105" __tests__/preflight-contract-bandeau-coherence.test.js` rend
  **0** avant comme après.
- **`__tests__/amended-phrase-bandeau-coherence.test.js`** (SKILL-81) : vert — il lit
  `specs/skill-13.md`, `skill-24.md`, `skill-70.md`, `skill-80.md`, pas
  `specs/skill-105.md`. Constat :
  `grep -n "specs/skill-" __tests__/amended-phrase-bandeau-coherence.test.js`.
- **Aucun autre test ne lit le CONTENU de `specs/skill-105.md`** : le bandeau y est
  invisible pour le reste de la suite. Constat : `grep -rn "skill-105" __tests__/`
  ne rend, hors `escalade-arbitrage-bandeau-coherence.test.js`, que des
  **commentaires** (`dispositions-control`, `escalation-wiring`,
  `portee-conventionnelle`).
- **`__tests__/mode-criterion-coherence.test.js`** (déixis inversée, SKILL-50) : vert,
  la locution interdite n'est écrite nulle part.
- **`__tests__/commands-shape-coherence.test.js`** : vert — aucun titre d'`it` touché,
  aucun nom de fichier de test renommé.
- **`__tests__/skill-size-ceiling-coherence.test.js`** : vert — ni `specs/` ni
  `__tests__/` n'est sous plafond. Les **cinq** plafonds visent
  `commands/sdd-run-ticket.md`, `prompts/`, `steps/`, `CLAUDE.md` et `rules/`.
  Constat : `grep -n "^const PLAFOND_" __tests__/skill-size-ceiling-coherence.test.js`
  (cinq lignes).

## Vérification

Depuis le worktree, après l'**Étape 0.5** (`node -e
"console.log(require.resolve('vitest/package.json'))"` ; sur ce dépôt les worktrees
vivent hors arborescence et `CLAUDE.md` documente `npm install` comme préalable
explicite) :

1. **La locution de `specs/skill-27.md` n'est plus en clair dans `__tests__/`.**
   `grep -rc "garde ses deux assertions de garde-fou" __tests__/` rend **0** sur
   chaque fichier. Le § Vérification 4 de `specs/skill-110.md` redevient déroulable,
   et les deux constats de `specs/skill-106.md` redeviennent vrais.
2. **La locution du cas 10 n'est pas en clair dans le fichier de test.**
   `grep -c "les quatre points nomment le même" __tests__/escalade-arbitrage-bandeau-coherence.test.js`
   rend **0** — § Vérification 6 de `specs/skill-110.md`, préservé par l'ajout.
3. ⚠️ **Les deux locutions sont écrites en clair DANS CE DOCUMENT, et c'est sans
   effet.** Les deux `grep` ci-dessus sont bornés à `__tests__/` et au seul fichier de
   test ; aucune clause livrée n'énonce quoi que ce soit sur leur présence dans
   `specs/`. Ce qui est proscrit, c'est de les écrire en clair **dans `__tests__/`**.
   Écrit ici pour que ce § soit relu **contre le § Tests du même document** — c'est le
   contrôle 4, celui que les deux escalades diagnostiquent.
4. **Les ancres sont coupées, pas raccourcies.** Constat **textuel**, pas mécanique :
   `grep -n -A3 "startAnchor" __tests__/escalade-arbitrage-bandeau-coherence.test.js`
   — la concaténation des littéraux du point `specs/skill-27.md` redonne
   `- L'Étape 4.5 garde ses deux assertions de garde-fou`, mot pour mot. ⚠️ Aucune
   assertion ne le garde : une ancre raccourcie resterait **verte**
   (`extractBetween` fait un `indexOf` de préfixe et rend la même tranche). C'est
   précisément pourquoi D1 écarte la variante « raccourcir ».
5. **Le bandeau est là, adjacent.**
   `grep -n -B4 -A8 "Amendée par \[\[SKILL-110\]\]" specs/skill-105.md` : le
   paragraphe est entre la clause ⚠️ du cas 10 et le `###` suivant, séparé par des
   lignes vides, indenté sous l'item 10.
6. **La déixis n'est pas inversée.** Le même extrait ne contient ni `[[SKILL-115]]`
   ni la locution `ce ticket amende`.
7. **Le corps du cas 10 n'est pas réécrit.**
   `grep -c "les quatre points nomment le même" specs/skill-105.md` rend toujours
   **1**, et `git diff specs/skill-105.md` ne montre que des lignes **ajoutées**.
8. **Le point est dans la bonne table, et sans constante en doublon.**
   `grep -c "fichier: SPEC_105" __tests__/escalade-arbitrage-bandeau-coherence.test.js`
   rend **1** (l'entrée neuve réutilise la constante déjà là) ;
   `grep -c "SKILL_105" __tests__/escalade-arbitrage-bandeau-coherence.test.js` rend
   **0** (pas de doublon) ; et
   `grep -c "skill-105" __tests__/preflight-contract-bandeau-coherence.test.js` rend
   **0** (D3, l'autre table n'est pas touchée).
9. **Les comptes de commentaire sont à jour.**
   `grep -c "cinq bandeaux" __tests__/escalade-arbitrage-bandeau-coherence.test.js`
   rend **0** ; `grep -c "six bandeaux"` sur le même fichier rend **2**.
10. **Mutations-témoins.** Les six du § Tests, jouées une par une, constatées avec le
    bon message (la 6ᵉ : **aucun** rouge, et les deux `grep` qui repassent à `2` et
    `1`), puis annulées.
11. **Suite complète.** `npm test` vert.
