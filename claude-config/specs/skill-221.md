---
id: SKILL-221
title: Méthode de maturation : vérifier qu'une clause prescrite respecte les exigences d'accessibilité (libellé visible dans le nom, WCAG 2.5.3)
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-11-01
---

# SKILL-221

## Problème

Ouvert le 2026-11-01 par la fermeture de l'escalade **E1 (finding 2)** de
`A11Y-FIX-06` (dépôt whereismycard, `specs/a11y-fix-06.md`, § Escalades (D10)),
dont le diagnostic de méthode vaut **`aucun`** : régime (d) de `/mature`.

La maturation d'A11Y-FIX-06 a prescrit (§ Portée 7, § Tests) de nommer chaque
bouton de couleur par le nom traduit de la couleur (« Blanc »), alors que son
texte visible reste la lettre (« W »). La clause était conforme à P15 du projet
(« toute marque visuelle a son équivalent texte ») mais contraire à WCAG 2.5.3
(*Label in Name* : le libellé visible doit figurer dans le nom accessible). La
revue l'a attrapé après coup ; aucun des sept contrôles de
`rules/maturation.md` ne porte sur la conformité d'une clause prescrite à une
exigence d'accessibilité externe.

Correctif du code : `A11Y-FIX-07` (whereismycard). Ce ticket-ci ne porte que
sur la **méthode** — à la maturation : un contrôle neuf, la précision d'un
contrôle existant, ou une règle propre aux tickets d'interface.

## Décision

**D1 — Préciser le contrôle 4, ne pas en ouvrir un huitième.** Le défaut
d'A11Y-FIX-06 est une clause relue contre le **principe du projet** (P15) qui
la déclinait, jamais contre la **norme externe** dont ce principe dérive
(WCAG 2.5.3). C'est un défaut de relecture des clauses contre ce qui les borne
— la famille du contrôle 4 —, pas un geste nouveau. Un huitième contrôle
coûterait la plage « 1 à 7 », écrite dans neuf fichiers suivis, tests compris
(constat : `git -C "$HOME/.claude" grep -l -E "sept contrôles|1 à 7|7 contrôles" -- ':!specs' ':!backlog.json' ':!docs/maquettes'`),
et la projection des titres dans `CLAUDE.md` ; préciser le contrôle 4 ne
touche ni son titre, ni la numérotation.

**D2 — Générique, pas propre aux tickets d'interface.** L'accessibilité est le
cas fondateur, cité en exemple ; la règle vaut pour toute norme externe qu'un
projet adopte et décline en principes (accessibilité, contrat d'API normé,
format d'échange). Une règle réservée aux tickets d'interface demanderait un
prédicat « ticket d'interface » que rien ne pose aujourd'hui.

## Portée

1. **`rules/maturation.md`, contrôle 4** (§ « Méthode de maturation »). Ajouter
   au corps de l'item 4, **après** les phrases existantes et **sans toucher le
   titre en gras** (`**Relire ses propres clauses les unes contre les
   autres.**`), une phrase qui prescrit : quand une clause applique un
   **principe du projet** qui décline une **norme externe** (WCAG pour
   l'accessibilité, ou toute autre norme que le projet adopte), elle se relit
   aussi contre le **critère de la norme** qui porte sur la surface prescrite —
   conforme au principe n'est pas conforme à la norme. Elle cite l'exemple
   fondateur en une proposition : un nom accessible qui remplace le libellé
   visible au lieu de le contenir (WCAG 2.5.3, *Label in Name*). Les mots
   « norme externe » et « principe du projet » y figurent littéralement (le test
   de la § Tests les lit). L'ajout reste une continuation de l'item 4 (lignes
   indentées de trois espaces) : `extractControle` borne un contrôle par
   l'item numéroté suivant, ou par une ligne vide suivie d'une ligne ni
   indentée ni numérotée (constat : sa définition dans
   `__tests__/commands-shape-coherence.test.js`).
2. **`__tests__/skill-size-ceiling-coherence.test.js`, `PLAFOND_RULES`.** Le
   plafond de `rules/` est à marge nulle : 23145 octets mesurés pour 23145 de
   plafond le 2026-11-01 (constat : `npx vitest run skill-size-ceiling`, ou
   `mesureRules()` du même fichier). Le point 1 le franchit ; le rehausser à la
   valeur **re-mesurée après rédaction définitive** du point 1, sans marge, avec
   un paragraphe de commentaire daté au-dessus de la constante, sur le modèle
   des rehaussements précédents (ticket, delta, motif, moyen de mesure). Ne pas
   figer ici la valeur : elle dépend du texte final.
3. **`__tests__/commands-shape-coherence.test.js`** — un `it()` neuf, à côté du
   test existant du contrôle 4 (« le contrôle 4 prescrit d'énumérer les cas
   d'une clause de non-régression »), décrit en § Tests. Fichier existant, pas
   de fichier de test neuf.

Rien d'autre ne bouge — énumération, chaque cas constaté par le grep de D1 :

- `CLAUDE.md` (projection des **titres** des contrôles) : inchangé, le titre
  du contrôle 4 ne bouge pas ; son test d'identité reste vert.
- `commands/mature.md`, `commands/reflect.md`, `steps/escalades.md` et les
  tests qui citent « 1 à 7 » / « sept contrôles » : inchangés, la plage ne
  bouge pas.
- Le test existant du contrôle 4 (`sans retouche` et `énumère`) reste vert :
  la phrase existante n'est pas retouchée.

## Hors-scope

- Le correctif du code d'A11Y-FIX-06 : `A11Y-FIX-07` (whereismycard).
- Un huitième contrôle, un prédicat « ticket d'interface » (D1, D2).
- Toute liste de normes ou de critères WCAG dans la méthode : l'exemple
  fondateur suffit, la méthode n'est pas un référentiel d'accessibilité.
- `rules/suivi.md`, `rules/page-plan-suivi.md` : inchangés.

## Tests

Dans `__tests__/commands-shape-coherence.test.js`, un `it()` neuf :

- **« le contrôle 4 prescrit de relire une clause contre la norme externe que
  le principe du projet décline »** — `extractControle(corps, 4)` du bloc
  `### Méthode de maturation` contient `norme externe` **et** `principe du
  projet` **et** `2.5.3`.
  - Mutation-témoin 1 : retirer la phrase ajoutée → rouge.
  - Mutation-témoin 2 : déplacer la phrase sous le contrôle 7 (fin de
    l'item 7) → rouge, l'assertion étant bornée au bloc du contrôle 4.

Non-régression, à constater verte sans retouche : le test existant du
contrôle 4, le test de projection des titres dans `CLAUDE.md`, le test
« les sept contrôles sont numérotés 1 à 7, contigus et dans l'ordre ».

Plafond : `skill-size-ceiling-coherence` rouge après le point 1 de la § Portée
et avant le point 2 ; vert après.

## Vérification

`npm test` complet dans le worktree (après `npm install` : ce dépôt en relève,
`CLAUDE.md` global, § Environnement de test), vert. Les deux mutations-témoins
rejouées, puis restaurées par `Edit` (jamais par `git checkout`).
