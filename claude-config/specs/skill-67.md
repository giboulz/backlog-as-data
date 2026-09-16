---
id: SKILL-67
title: backlog escalations : quatre escalades E1 ouvertes sont invisibles (tag pas en tete du titre)
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-25
---

# SKILL-67

## Symptôme

Quatre titres d'escalade, sous conteneur `## Escalades (D10)`, portent leur tag
`E1` **au milieu** du titre au lieu de le commencer. `backlog escalations`
(BLG-08, dépôt `backlog-cli`) ne reconnaît une escalade qu'à un titre
**commençant** par son tag : ces quatre-là sont donc **ouvertes** (aucune ne
porte de marqueur `→ Traitée par`) mais **invisibles** au listing — le défaut
« write-only » que SKILL-31/BLG-08 existaient pour fermer.

Mesuré à l'outil (`node tools/backlog/backlog.mjs escalations`), qui les
signale une à une sur stderr sans les lister :

| Fichier · ligne | Titre actuel |
|---|---|
| `specs/skill-62.md:252` | `### Finding 2 (E1) — la contrainte de nommage du § Tests rend le garde-fou inexécutable dans le pipeline de ce dépôt` |
| `specs/skill-65.md:278` | `### Finding 3 (E1) — D1 et la Vérification 4 se contredisent sur `specs/skill-62.md`` |
| `specs/skill-65.md:318` | `### Finding 10 (E1) — le ticket rend faux un énoncé de `/send` que D4 interdit de corriger` |
| `specs/skill-65.md:356` | `### Finding 11 (E1) — mécaniser le contrôle des références pendantes, mais pas avant le finding 3` |

⚠️ **Les numéros de ligne ci-dessus datent de la rédaction (2026-08-25) et ne
sont pas un point d'ancrage** : d'autres tickets peuvent décaler ces fichiers.
Localiser chaque titre **par son contenu**, jamais par sa ligne — et re-mesurer
à l'outil avant de commencer plutôt que de faire confiance à ce tableau.

## Cause racine

SKILL-64 a posé la moitié « producteur » de la convention (§ Étape 6.6.5 de
`commands/sdd-run-ticket.md` : le titre d'une escalade est un `###` qui
**commence** par son tag) et n'a réparé qu'un seul fichier existant,
`specs/skill-56.md` — c'était sa portée déclarée. Les quatre titres ci-dessus
préexistent à cette prescription : `specs/skill-62.md` est sur `main` depuis
`fff99a1`, et les trois de `specs/skill-65.md` ont été livrés le 2026-08-25,
pendant le cycle de SKILL-64, donc sans pouvoir en bénéficier.

C'est une **dette de corpus**, pas un défaut du producteur : la prescription
est correcte et en place, seul le corpus antérieur n'y est pas conforme.

## Correction attendue

Mettre les **quatre** titres en conformité avec la grammaire D1 de SKILL-64 :
le titre commence par son tag (`E1` ici pour les quatre), le reste du libellé
suivant après un séparateur.

Deux interdits, tous deux vérifiés par les tests :

- **Ne pas arbitrer les escalades.** Elles restent **ouvertes** : aucun
  marqueur `→ Traitée par` n'est ajouté. Ce ticket les rend *visibles*, il ne
  les traite pas.
- **Ne rien changer d'autre** dans ces trois fichiers de spec — ni le corps des
  escalades, ni la numérotation des findings, ni une reformulation « au
  passage ». Ce sont des specs livrées.

## Portée

| Fichier | Geste |
|---|---|
| `specs/skill-62.md` | 1 titre mis en conformité, rien d'autre |
| `specs/skill-65.md` | 3 titres mis en conformité, rien d'autre |
| `__tests__/escalation-tag-position-coherence.test.js` | **étendre** le fichier existant (livré par SKILL-64) — ne pas créer un second fichier de test sur le même invariant |

⛔ `commands/sdd-run-ticket.md` n'est **pas** dans la portée : sa prescription
est déjà juste et suffisante. Ce ticket ne touche que le corpus.

⚠️ Le fichier de test porte le suffixe `-coherence` par obligation, pas par
goût : la garde de symétrie de SKILL-65
(`__tests__/test-selection-coherence.test.js`, D2) exige que tout fichier de
test soit détecté par le glob `__tests__/**/*-coherence.test.{js,ts}` ou
déclaré en exception motivée. Un fichier neuf sans ce suffixe rougit cette
garde.

## Tests

Dans `__tests__/escalation-tag-position-coherence.test.js`, en extension de ce
qu'il vérifie déjà pour `specs/skill-56.md` :

1. Pour **chacun des quatre titres**, localisé **par son contenu** : le titre
   commence par son tag, selon la même grammaire que celle déjà appliquée à
   `specs/skill-56.md` dans ce fichier (tag en tête, suffixation autorisée).
2. **Balayage du corpus, pas une liste en dur** : parcourir tous les
   `specs/*.md`, y relever les `###` sous conteneur `## Escalades (D10)`, et
   assert qu'aucun ne contient un token `E1`/`E3` sans commencer par lui. Ce
   test est le seul qui attrape un **cinquième** cas déposé demain ; sans lui,
   les quatre assertions du point 1 laissent le motif se rouvrir.
   Les deux `### Leçon…` (`specs/skill-48.md`, `specs/skill-49.md`) ne
   contiennent aucun token d'escalade : ils sortent naturellement de cette
   assertion, sans avoir à être listés en exception.
3. Non-régression, pour les trois fichiers touchés : aucun ne porte de marqueur
   `→ Traitée par` **sur les escalades visées** — les escalades restent
   ouvertes.
   ⚠️ Formuler cette assertion de façon **bornée aux entrées visées**, jamais
   comme « ce fichier ne contient nulle part la chaîne `→ Traitée par` » :
   cette forme non bornée transforme « ouverte aujourd'hui » en « ne devra
   jamais être close » et fait rougir la suite au premier
   `backlog escalations close` légitime. C'est le finding 5 de la revue de
   SKILL-64, corrigé là-bas — ne pas le réintroduire ici.
4. Invariant de contenu attestant que rien d'autre n'a bougé : pour chacun des
   trois fichiers, le nombre de lignes est inchangé et l'ancien libellé de
   chaque titre corrigé est absent.
   ⚠️ **Pas d'assertion `git diff`** : une assertion sur `git diff --numstat`
   n'est verte que tant que le travail n'est pas commité, donc rouge à vie
   ensuite (finding 1 de la revue de SKILL-64).

Chaque assertion porte en commentaire la **mutation** qui doit la faire rougir
(convention du dépôt), et cette mutation doit viser le texte que **ce ticket**
ajoute — pas un texte préexistant qui la rendrait verte d'avance (findings 3 et
4 de la revue de SKILL-64).

## Vérification

1. La suite entière est verte (`npm test`), pas seulement le filtre
   `coherence`.
2. `node tools/backlog/backlog.mjs escalations` **liste** désormais les quatre
   escalades et n'émet **plus aucune** ligne « contient un token d'escalade
   sans commencer par lui ».
3. Le compte des `###` non reconnus sous conteneur revient à **2** — les deux
   `### Leçon…`, prose légitime et attendue. Un écart se **justifie**, il ne se
   contourne pas : re-mesurer à l'outil, ne pas déduire ce chiffre du tableau
   du § Symptôme, qui peut avoir vieilli entre la maturation et
   l'implémentation.
4. `git diff --stat` sur les trois specs : exactement 4 insertions et 4
   suppressions au total, réparties 1/3 — toute ligne supplémentaire est une
   modification hors portée.

## Escalades (D10)

### E1 (finding 2) — le § Tests point 3 réclame une assertion que la convention du fichier de test interdit
→ Traitée par SKILL-71 (2026-08-25).

**Ce que la gate a trouvé.** Le § Tests point 3 de cette spec demande, pour les
trois fichiers touchés, une assertion « aucun ne porte de marqueur
`→ Traitée par` sur les escalades visées », en précisant seulement de la
**borner** aux entrées visées. Les trois relecteurs ont constaté, chacun de son
côté, que le bornage ne suffit pas : `closeEscalation` insère le marqueur
**exactement dans** le paragraphe de l'escalade qu'il clôt
(`insertClosureMarker`, `tools/backlog/backlog.mjs`). Une assertion bornée à ce
paragraphe rougit donc au premier arbitrage **de cette escalade précise** —
c'est-à-dire au geste nominal que ce ticket rend possible.

Mesuré par la revue, sur une copie du corpus :
`node tools/backlog/backlog.mjs escalations close SKILL-62 --by SKILL-99 --date 2026-09-01`
→ marqueur inséré, fichier à 295 lignes au lieu de 294, et les deux `it` de
`specs/skill-62.md` passent au rouge. L'opérateur qui vient d'arbitrer n'a alors
aucun geste légal pour remettre la suite au vert.

Le même fichier de test porte déjà, en en-tête (écrit par SKILL-64), la règle
inverse et explicite : « aucune assertion "aucun marqueur → Traitée par" : ce
marqueur est écrit plus tard, légitimement, par `backlog escalations close` —
en faire un invariant PERMANENT casserait `npm test` au premier arbitrage. »
Cette spec a donc demandé, dans ce fichier, ce que ce fichier interdit. Le
point 4 du même § Tests (« le nombre de lignes est inchangé ») porte le même
défaut par un autre chemin : la clôture ajoute une ligne.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** La correction consiste à
retirer ou reformuler une exigence de la spec. L'implémenteur ne touche pas au
*quoi* : livrer sans ces assertions l'aurait mis en défaut sur son contrat,
les livrer arme le piège. Les six autres findings, eux, portaient sur le
*comment* et sont corrigés.

**Issues possibles, non tranchées.**

1. **Retirer les points 3 et 4 du § Tests.** L'ouverture d'une escalade n'est
   pas un invariant : c'est un état. La non-régression « on n'a pas arbitré au
   passage » est déjà couverte par le point 4 version contenu (l'ancien libellé
   est absent, rien d'autre n'a bougé) au moment de la livraison — un test
   permanent n'y ajoute qu'un faux rouge différé.
2. **Remplacer par une assertion qui tolère la clôture** : le paragraphe ne
   porte un `→ Traitée par` **que** sous la forme exacte produite par l'outil,
   et jamais une clôture écrite à la main. On garde un garde-fou contre
   l'arbitrage manuel, on cesse de punir l'arbitrage outillé.
3. **Déplacer le contrôle hors de `npm test`** : en faire une vérification
   ponctuelle de livraison (§ Vérification), pas un test permanent — c'est le
   registre de revue qui atteste alors que rien n'a été arbitré.
4. **Ne rien changer** et assumer que le premier `escalations close` sur l'une
   de ces cinq escalades s'accompagnera d'une retouche du test. À écrire
   explicitement si c'est le choix retenu, sinon le rouge surprendra.
