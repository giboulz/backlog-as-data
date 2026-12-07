---
id: SKILL-250
title: revue deep : le relecteur 3 sans lentille prioritaire, témoin du relecteur light
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-11-20
---

# SKILL-250

## Problème

L'analyse du 2026-11-20 (SKILL-241 ; note
`$HOME/sdd-metrics/analyses/2026-11-20-relecteurs-et-dosage.md`, commit `8c027fa`
du dépôt `sdd-metrics`) a établi deux faits sur les cycles `deep` à trois
relecteurs :

- le relecteur de rang 3 reçoit la lentille prioritaire « axe 3, Simplification &
  réutilisation » ; il ramène surtout des mineurs de simplification et, pris seul,
  manque le plus de bloquants : **54 % des bloquants** du corpus `deep`, contre 27 %
  pour le rang 2 et 34 % pour le rang 1 (part des bloquants que les deux autres ont
  vus et que lui n'a pas vus) ;
- la frontière `light` / `deep` ne peut pas être jugée, parce que le relecteur
  unique de `light` n'a **pas** de lentille et qu'aucun rang de `deep` ne le
  reproduit — la note réserve aussi que les populations de tickets diffèrent.

Arbitré avec l'utilisateur le 2026-11-20 (option 2 de la note) : en `deep`, le
relecteur de rang 3 est lancé **sans lentille prioritaire**, comme le relecteur
`light`. Il devient le témoin du relecteur `light` : sur les cycles `deep`
suivants, ce qu'il manque par rapport aux deux autres mesure ce qu'un relecteur
sans lentille manque. Les quatre axes restent balayés par les trois relecteurs ;
la simplification cesse seulement d'être la priorité de l'un d'eux.

La lecture des données ainsi produites, et la décision qui en découle, sont un
autre ticket (SKILL-252). Ce ticket-ci ne fait que changer le lancement ; c'est
SKILL-251 qui fait enregistrer, cycle par cycle, les lentilles réellement données.

## Décision

**Constat d'entrée (2026-11-20).** La lentille vit en ces endroits
(`git grep -n -E "AXE_PRIORITAIRE|Lentille prioritaire|lentille prioritaire|commence par l.axe|lentilles? de sa colonne|par lentille" -- commands steps prompts docs rules tools __tests__`,
bundle exclu) :

- `commands/sdd-run-ticket.md` — la table du dosage (§ Étape 2, ligne `deep` :
  « lentille prioritaire différente »), la puce `deep` de § Étape 6.3 (« commence
  par l'axe 1 », l'axe 2, l'axe 3), le bloc `<!-- APPEL:reviewer-deep -->` (ligne
  `Lentille prioritaire : <AXE_PRIORITAIRE>`) et sa liste de substitutions, qui
  définit `<AXE_PRIORITAIRE>` comme « le **numéro** de l'axe par lequel ce
  relecteur commence » puis énumère « `1` pour le premier, `2` pour le deuxième,
  `3` pour le troisième » ; et § Étape 6.8, qui parle de « l'attribution par
  lentille » et des « lentilles de sa colonne Relecteur » ;
- `prompts/reviewer.md` — § Substitutions (`<AXE_PRIORITAIRE>`) et le paragraphe
  **Lentille prioritaire** des Axes de relecture, qui dit déjà, pour le cas où
  **aucune lentille** n'est donnée (`light`), de balayer les quatre axes dans
  l'ordre, à égalité ;
- `__tests__/sdd-reviewer-wiring-coherence.test.js` (la lentille n'existe qu'en
  `deep` ; le test « il dit quoi faire SANS lentille » exige que la conduite sans
  lentille et « quatre axes » tiennent dans un même paragraphe) et
  `__tests__/impl-templates-coherence.test.js` (liste des placeholders).

**D1 — Le rang 3 reçoit la valeur `aucune`.** Le bloc `APPEL:reviewer-deep` reste
**un seul bloc**, identique pour les trois appels, ligne `Lentille prioritaire`
comprise : `<AXE_PRIORITAIRE>` vaut `1` pour le premier relecteur, `2` pour le
deuxième, et le littéral `aucune` pour le troisième. La définition qui le précède
devient « le numéro de l'axe par lequel ce relecteur commence, ou `aucune` ».
Écartés : retirer la ligne pour le troisième (la liste des substitutions est
**fermée**, § Étape 6 du skill), et un second bloc d'appel (deux textes à tenir
identiques au mot près).

**D2 — `prompts/reviewer.md` traite `aucune` comme l'absence de lentille.** Le
paragraphe **Lentille prioritaire** dit : un numéro d'axe → commence par cet axe ;
la valeur `` `aucune` ``, comme l'absence de ligne en `light` → balaie les quatre
axes dans l'ordre, à égalité, sans t'en inventer une — la même conduite que le
relecteur unique de `light`, et c'est ce qui fait du rang 3 son témoin. Le tout
reste **un seul paragraphe** (test existant ci-dessus). Le § Substitutions du
fichier nomme la valeur `aucune`.

**D3 — Prose du dosage alignée.** La ligne `deep` de la table de § Étape 2 et la
puce `deep` de § Étape 6.3 disent : deux relecteurs avec une lentille (axes 1 et
2), le troisième **sans lentille**, comme le relecteur `light`. Le reste de la
puce (« les axes ne sont pas une partition », « trois tirages ») ne bouge pas.
§ Étape 6.8 parle de **rangs** du registre (« l'attribution par rang », « les
rangs de sa colonne Relecteur ») au lieu de lentilles.

**D4 — Coût accepté : un peu moins de décorrélation** (arbitré au challenge, item
2). Sans lentille, le rang 3 balaie les axes dans l'ordre 1 → 4, donc commence
comme le rang 1. Pendant l'observation, `deep` est un peu moins diversifié ; c'est
le prix du témoin, et SKILL-252 tranche.

**D5 — L'avant et l'après ne se datent pas, ils s'enregistrent.** Une session
ouverte avant la livraison garde l'ancien texte du skill et continue de donner
`3` au rang 3 : une date de coupure classerait mal ses cycles. Ce sont les fiches
de SKILL-251 (champ `lenses`) qui disent, cycle par cycle, quelle lentille chaque
rang a reçue ; SKILL-252 ne lit que les cycles qui la portent. Ce ticket n'écrit
donc aucune donnée.

## Portée

1. `commands/sdd-run-ticket.md` — § Étape 2 (ligne `deep` de la table), § Étape 6.3
   (puce `deep`, définition et énumération des substitutions du bloc
   `APPEL:reviewer-deep`), § Étape 6.8 (« par rang », « rangs de sa colonne ») —
   D1, D3. Le bloc lui-même n'est **pas** modifié.
2. `prompts/reviewer.md` — § Substitutions et paragraphe **Lentille prioritaire** —
   D2.
3. `__tests__/sdd-reviewer-wiring-coherence.test.js` — tests neufs (§ Tests).
4. `__tests__/skill-size-ceiling-coherence.test.js` — `PLAFOND_SKILL` et
   `PLAFOND_PROMPTS` : leurs marges sont nulles ou presque (`commands/sdd-run-ticket.md`
   pèse exactement `PLAFOND_SKILL`, `prompts/*.md` est à 13 octets de
   `PLAFOND_PROMPTS`, constat du 2026-11-20 par `wc -c`) ; ils seront franchis et
   sont **re-mesurés** par l'instrument du dépôt après rédaction, jamais estimés,
   avec un commentaire daté qui nomme SKILL-250.
5. `tools/sdd/points-d-arret.json` — une entrée neuve par ligne neuve que le filet
   du registre attrape.

## Hors-scope

- Les lentilles des rangs 1 et 2, et le dosage `light`.
- L'enregistrement des lentilles et de l'axe dans les fiches : SKILL-251.
- L'analyse des cycles produits après ce changement, et la décision : SKILL-252.

## Tests

Dans `__tests__/sdd-reviewer-wiring-coherence.test.js` (fichier existant du sujet,
`describe` neuf) ; chaque `it()` nomme sa mutation-témoin, chaque tranche assertée
par locution est lue sans sa ligne de titre
(`__tests__/assertion-fenetre-coherence.test.js`). Chaque test rougit **avant**
l'implémentation.

1. **Substitutions du bloc deep** : la liste qui suit le bloc `APPEL:reviewer-deep`
   contient `` `aucune` pour le troisième `` et ne contient plus
   `` `3` pour le troisième ``. Mutations : rétablir `` `3` `` → rouge ; retirer
   `` `aucune` `` → rouge.
2. **Définition** : la même liste définit `<AXE_PRIORITAIRE>` avec `` `aucune` ``
   dans la même phrase que « numéro de l'axe ». Mutation : retirer `` `aucune` `` de
   la définition → rouge.
3. **`prompts/reviewer.md`** : le paragraphe **Lentille prioritaire** contient le
   littéral `` `aucune` `` (entre backticks : une valeur, pas le mot « aucune
   lentille » déjà présent). Mutation : retirer `` `aucune` `` → rouge.
4. **Puce `deep` de § Étape 6.3** : contient « sans lentille » et « axes 1 et 2 ».
   Mutation : rétablir « l'axe 1 », l'axe 2, l'axe 3 → rouge.
5. **Table de § Étape 2** : la ligne `deep` contient « sans lentille ». Mutation :
   rétablir « lentille prioritaire différente » → rouge.

Restent verts sans retouche (constatés par lecture) : « le bloc
APPEL:reviewer-deep porte `<AXE_PRIORITAIRE>` », « le bloc APPEL:reviewer-light ne
porte PAS `<AXE_PRIORITAIRE>` », « il dit quoi faire SANS lentille » (si D2 garde
un seul paragraphe), et `__tests__/impl-templates-coherence.test.js`.

## Vérification

1. Worktree `claude-config` : `npm install` (préalable explicite), puis `npm test`
   — suite complète verte, code de sortie lu directement.
2. `grep -c '`3` pour le troisième' commands/sdd-run-ticket.md` rend `0` (code 1
   attendu, sortie `0`).
3. Mutations-témoins 1 à 5 rejouées, chacune rouge puis restaurée par `Edit`.

## Challenge

Passe `/mature` du 2026-11-20, lot SKILL-250 · SKILL-251, cas 2 (lentilles archi
et sceptique). Numérotation unique du lot.

- **1 (à trancher)** — une date de coupure ne sépare pas l'avant de l'après
  (sessions à l'ancien texte, ship sans id, livraisons décalées). **Révisée** (D5 :
  les lentilles s'enregistrent par cycle, dans SKILL-251) — **tranchée par
  l'utilisateur** (option a).
- **2 (à regarder)** — sans lentille, le rang 3 commence comme le rang 1 : moins de
  décorrélation. **Défendue, coût écrit** (D4) — préco acceptée par l'utilisateur.
- **5** — le test 3 était vert avant implémentation. **Révisée** (cible le littéral
  `` `aucune` ``) — préco non contestée.
- **6** — la ligne `deep` de la table n'était pas gardée ; test 4 non
  mécanisable. **Révisée** (tests 4 et 5) — préco non contestée.
- **7** — la définition « le numéro de l'axe » contredisait `aucune`. **Révisée**
  (D1, test 2) — préco non contestée.
- **8** — § Étape 6.8 parlait de lentilles par lettre. **Révisée** (D3) — préco
  non contestée.
- **9** — vérification 2 non binaire. **Révisée** — préco non contestée.
- **10** — pourcentages sans dénominateur ; paragraphe unique exigé par un test
  existant. **Révisée** (§ Problème, D2) — préco non contestée.
- **11** — plafonds à marge nulle. **Révisée** (Portée 4) — préco non contestée.
- **19** — conflit de rebase sur `PLAFOND_SKILL` avec SKILL-251. **Défendue** :
  passe séquentielle, le worktree de SKILL-251 part d'un `main` qui contient
  SKILL-250 — préco non contestée.
