## Étape 5 — Profondeur ≥ 2 : une section `## Inventaire` avant le geste local

Ce fichier porte le corps de la sous-section « Profondeur ≥ 2 » de l'Étape 5 de
`commands/mature.md`. On le lit quand `<PROFONDEUR>` vaut `2+` pour au moins un
ticket du lot. Le reste de l'Étape 5 (la méthode, les deux conventions) reste
dans `commands/mature.md`.

**Substitutions déjà résolues à l'entrée de ce fichier** : `<PROFONDEUR>` est
défini dans `commands/mature.md`, § Substitutions, et constaté par la sonde de
son § Étape 1 — il n'est pas redéfini ici.

### Profondeur ≥ 2 — une section `## Inventaire` avant le geste local

Le prédicat est celui que la sonde de l'Étape 1 de `commands/mature.md` a
constaté : `<PROFONDEUR>` vaut `2+`. C'est le **même** prédicat que le plancher
de dosage de l'Étape 5.5 de `commands/mature.md` — une seule règle, jamais deux
critères à composer sur la même frontière.

Quand il tient, la passe rédige une section **`## Inventaire`** qui porte
**quatre** choses :

1. le **mécanisme en cause** — celui sur lequel la chaîne d'escalades revient ;
2. **tous ses chemins**, énumérés un par un ;
3. **ce qui est fermé** à ce jour ;
4. **ce qui ne l'est pas**.

⚠️ **Position et ordre d'écriture sont deux choses distinctes, et toutes deux
sont prescrites.** La **position** : `## Inventaire` est **appendue en fin de
corps** de la spec, comme `## Escalades (D10)` et `## Challenge`. L'**ordre
d'écriture** : elle est **rédigée avant** que le § Portée le soit. C'est l'ordre
qui est la garde — un inventaire écrit après coup ne fait que décrire ce que la
portée a déjà décidé. Le § Portée qui suit **couvre** les chemins ouverts, ou
**nomme** ceux qu'il laisse ouverts.

⚠️ **Le « même sujet » n'est pas calculé, et c'est délibéré.** Aucun prédicat
mécanique ne distingue trois maillons portant sur un même mécanisme de trois
maillons sans rapport. Le régime est donc : **armer sur le calcul, relâcher par
l'écrit** — si la chaîne porte sur des sujets **étrangers** les uns aux autres,
`## Inventaire` le dit **en une ligne** et le § Portée reprend son cours. Sans
cette issue, la garde punirait le cas nominal.

⛔ La rédaction de `## Inventaire` ne **recopie aucun titre de contrôle** de
`rules/maturation.md`. Le geste prescrit ici en est **voisin**, il ne le cite
pas. ⚠️ **Aucun test ne regarde la spec que tu écris**, et c'est le point :
`__tests__/mature-skill-coherence.test.js` (MAT4 et MAT60) extrait les titres de
contrôle de la règle à chaque run et rougit sur la reprise littérale de l'un
d'eux — mais dans `commands/mature.md` et dans les fichiers `steps/mature-*.md`
(dont celui-ci), jamais dans le `specs/…` que la passe produit. L'interdit
ci-dessus s'exerce donc sur **l'écrivain**, à l'écriture ; ne compte sur aucun
rouge pour l'attraper.

⛔ **Cette écriture est une mutation** comme les autres de l'Étape 5 : elle
attend le **rendu du bandeau** du § Récap avant effets de bord de
`commands/mature.md`. Ce § Récap la nomme dans le **quatrième** item de son énumération, jamais comme un
item séparé.
