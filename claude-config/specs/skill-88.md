---
id: SKILL-88
title: M2 legacy-path-policy : bandeauxDe/porteUnRenvoi/decouperEnSections dupliqués et divergent-risque, hors scope SKILL-79
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-28
---

# SKILL-88

> Dette relevée pendant la gate de [[SKILL-79]] (findings 4 et 7) — deux défauts
> distincts de la mécanique « bandeau/renvoi » (`__tests__/helpers/legacy-path-policy.js`),
> tous deux **antérieurs** à SKILL-79 (fonctions extraites verbatim, § Portée point 1 de
> `specs/skill-79.md` : « Tout le reste — section porteuse, bandeau qui nomme l'ancien
> chemin, renvoi — est inchangé »), donc hors scope de son implémenteur.

## Symptôme

Deux défauts indépendants de la même mécanique :

**1. Trois implémentations indépendantes de la même idée « bandeau/renvoi ».**
`__tests__/helpers/legacy-path-policy.js` (M2, promu par SKILL-79) et
`__tests__/legacy-path-bandeau-coherence.test.js` (SKILL-72, dédié à
`specs/skill-62.md`) portent chacun leur propre `bandeauxDe`/`porteUnRenvoi`/
`decouperEnSections` — `bandeauxDe` y est byte-identique (344 octets, mesuré au
SHA de la gate SKILL-79). Une évolution de la définition d'un bandeau (ex.
accepter un bloc `>` indenté) éditée dans un seul des deux fichiers laisse
l'autre appliquer l'ancienne règle, sans qu'aucun test ne le signale.

**2. `decouperEnSections` (les deux implémentations) rattache la ligne d'un
titre `## ` à la section PRÉCÉDENTE, pas à la sienne.** `fin` est posé à
l'index du titre suivant, et le test d'appartenance
(`ligneIdx > s.debut && ligneIdx <= s.fin`) est inclusif sur `fin` — donc une
citation portée par un titre `## …` lui-même est jugée sur le bandeau/renvoi de
la section qui le PRÉCÈDE, jamais sur celui de sa propre section. Dans les deux
sens : un titre citant un ancien chemin peut être exempté par le bandeau d'une
section antérieure sans rapport, ou une section qui pose correctement son
bandeau juste sous son propre titre peut voir ce titre jugé ailleurs.

## Cause racine

**1.** `__tests__/legacy-path-bandeau-coherence.test.js` (SKILL-72) et le groupe
M2 de `commands-shape-coherence.test.js` (SKILL-73) ont chacun réinventé la même
mécanique, à des dates différentes, avant qu'aucune convention de partage ne
s'applique. SKILL-79 a promu la copie de M2 dans un helper (deuxième appelant
réel, convention `prompt-blocks.js` D3) sans regarder au-delà de son propre
groupe — sa spec ne mentionnait pas `legacy-path-bandeau-coherence.test.js`.

**2.** Le off-by-one de `decouperEnSections` existe depuis l'écriture initiale
de la fonction (SKILL-72/SKILL-73) ; personne n'a testé le cas d'une citation
portée par une ligne `## ` elle-même, seulement le cas du préambule (avant le
premier `## `, déjà documenté comme hors-portée par SKILL-79).

## Correction attendue

> ⚠️ **Ce ticket est le prérequis de [[SKILL-89]]** (arbitrage de l'escalade E1 de
> [[SKILL-79]], rendu le 2026-08-28), qui durcit `porteUnRenvoi`. Durcir avant d'avoir
> dédupliqué ne durcirait qu'une copie et laisserait l'autre appliquer l'ancienne
> règle — exactement la divergence que le point 1 ci-dessous ferme. **SKILL-88 passe
> en premier.**

**1. Converger sur les PRIMITIVES, pas sur la politique.** C'est le choix tranché à
la maturation, entre les deux issues que l'ouverture laissait ouvertes.

> **D1 — pourquoi ce découpage-là.** Les deux fichiers ne font pas le même travail :
> le helper répond à « **ce site précis** est-il couvert pour **ce** `oldName` ? »
> (ligne par ligne, un chemin à la fois) ; `legacy-path-bandeau-coherence.test.js`
> répond à « quels noms de fichiers de test cités dans `specs/skill-62.md` ne sont
> pas expliqués ? » (document entier, tous noms confondus). Fusionner ces deux
> politiques produirait une fonction à deux modes que personne ne relirait.
>
> Ce qu'ils partagent réellement est en dessous : **trois primitives de découpe
> Markdown**, sans aucune politique dedans — `decouperEnSections`, `bandeauxDe`,
> `porteUnRenvoi`. C'est ce niveau-là, et lui seul, qui remonte dans
> `__tests__/helpers/legacy-path-policy.js`.
>
> ⛔ **`sansBandeaux` ne remonte pas** : elle n'a qu'un appelant
> (`legacy-path-bandeau-coherence.test.js`, où elle sert aussi à
> `nomsNonExpliquesDeLaSection`). La convention du dépôt (en-tête D3 de
> `__tests__/helpers/prompt-blocks.js`) ne promeut qu'au **deuxième appelant réel** —
> la respecter ici, c'est aussi ne pas la sur-appliquer.

Deux ajustements que cette convergence impose, tous deux mesurés le 2026-08-28 :

- **`decouperEnSections` doit rendre une forme qui satisfait les deux appelants.** Le
  helper rend aujourd'hui `{ debut, fin, corps }` ; la copie rend `{ titre, corps }`.
  La forme unifiée porte les quatre champs. Aucun appelant ne perd d'information.
- **`porteUnRenvoi` : vérifier l'équivalence avant de substituer.** Le helper filtre
  les lignes `>` en ligne ; la copie passe par `sansBandeaux`. Les deux **semblent**
  équivalents — ⛔ le vérifier plutôt que le présumer : substituer une définition
  subtilement différente sur `specs/skill-62.md` est précisément le défaut que ce
  ticket ferme, commis en le fermant.

**2. Corriger le rattachement d'une ligne de titre.** Le test d'appartenance vit dans
`estCitationSpecCouverte` (helper), pas dans `decouperEnSections` :
`ligneIdx > s.debut && ligneIdx <= s.fin` devient `ligneIdx >= s.debut && ligneIdx <
s.fin`. Vérifié à la maturation : une ligne de titre à l'index `j` sort alors de la
section précédente (`j < j` faux) et entre dans la sienne (`j >= j` vrai) ; les lignes
de corps et le préambule sont inchangés.

⚠️ **`legacy-path-bandeau-coherence.test.js` n'est PAS concerné par ce point 2** : il
travaille section par section et n'utilise jamais `debut`/`fin` (vérifié le
2026-08-28). Ne pas lui inventer une correction symétrique.

### Coût mesuré sur le corpus, le 2026-08-28

**Zéro.** Sur les **56** sites de citation réels du dépôt, la correction du point 2 ne
change **aucun** verdict — aucune citation actuelle n'est portée par une ligne de
titre. C'est donc une correction **préventive**, dont la seule preuve possible est une
fixture. ⛔ Ne pas en conclure qu'elle est facultative : c'est un piège armé, pas un
défaut dormant sans conséquence.

## Portée

**1. `__tests__/helpers/legacy-path-policy.js`** — `decouperEnSections` gagne `titre`
dans sa forme de retour ; `estCitationSpecCouverte` corrige son test d'appartenance
(point 2). Les trois primitives restent exportées.

**2. `__tests__/legacy-path-bandeau-coherence.test.js`** — supprimer ses copies de
`decouperEnSections`, `bandeauxDe` et `porteUnRenvoi`, les importer du helper. Garder
`sansBandeaux`, `nomsDeFichiersCites`, `estAutoExpliqueeDansCeParagraphe` et
`nomsNonExpliquesDeLaSection`, qui lui sont propres. ⛔ Ne toucher à **aucune** de ses
assertions : sa batterie doit rester verte à l'identique — c'est elle qui atteste que
la substitution était sûre.

⚠️ Les commentaires de reprise qui accompagnent les copies supprimées (findings 5, 6,
7 de la gate SKILL-72) portent des leçons encore vraies. Les **déplacer** vers le
helper avec le code qu'ils expliquent, ne pas les jeter avec la copie.

**3. `__tests__/commands-shape-coherence.test.js`** — l'en-tête `D1`/`D2` du groupe M2
décrit l'extraction faite par SKILL-79 comme close « au deuxième appelant réel ». Il y
en avait un troisième ; la phrase devient vraie avec ce ticket et doit le dire.

⛔ **Hors portée** : la politique elle-même et ses deux branches · le durcissement de
`porteUnRenvoi` ([[SKILL-89]], qui suit) · la table `RENAMES` · le point aveugle du
**préambule** (une citation avant le premier `## ` n'appartient à aucune section) —
c'est un troisième défaut, distinct de l'off-by-one, et il reste ouvert.

## Tests

**1. Point 2 — le rattachement, sur fixtures**, dans
`__tests__/legacy-path-exemption-coherence.test.js` (livré par SKILL-79), en étendant
ses cas :

| Cas | Fixture | Attendu |
|---|---|---|
| A | `## B` cite l'ancien chemin **dans son titre**, section B sans marqueur, section A précédente portant un bandeau qui nomme ce chemin | **non couverte** — aujourd'hui couverte à tort, par A |
| B | `## B` cite l'ancien chemin dans son titre, **et** B porte son propre bandeau juste sous le titre | couverte — aujourd'hui non couverte à tort |

⚠️ **Mutation-témoin, en commentaire** : rétablir `> debut && <= fin` → les cas A et B
rougissent tous les deux. Deux cas, parce que le défaut se manifeste **dans les deux
sens** — un seul n'attesterait que la moitié.

**2. Point 1 — la déduplication n'a pas de test propre, et c'est voulu.** Le filet est
la batterie SKILL-72 existante : elle doit rester verte **sans qu'une seule de ses
assertions bouge**, en tournant désormais sur les primitives importées. ⛔ Ne pas
fabriquer un test qui compare deux implémentations : il n'y en aura plus qu'une.

**3. Non-régression** : les cinq cas de SKILL-79 restent verts sans retouche.

## Vérification

1. `npm test` entièrement vert depuis `~/.claude` (⚠️ `node_modules` y est gitignoré :
   cf. `CLAUDE.md` global, § « Environnement de test » — le vérifier plutôt que le
   présumer).
2. `decouperEnSections`, `bandeauxDe` et `porteUnRenvoi` n'ont plus qu'**une seule
   définition** dans le dépôt. Le vérifier à l'outil (`grep -rn "function bandeauxDe"`
   → une occurrence), pas de mémoire.
3. **Les 56 sites de citation réels rendent le même verdict qu'avant le ticket** —
   c'est la mesure qui atteste que la correction du point 2 est bien préventive et
   n'a rien déplacé en silence. Un écart se **justifie**, il ne se contourne pas.
4. La batterie `legacy-path-bandeau-coherence.test.js` compte le même nombre de tests
   qu'avant, tous verts.
