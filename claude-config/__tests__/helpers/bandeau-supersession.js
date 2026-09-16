import { echapperPourRegExp } from './prompt-blocks.js';

// Helper PARTAGÉ du motif de bandeau de supersession
// `> ⚠️ **Supersédé par SKILL-NN**`, posé en tête de la section d'une spec
// livrée dont un ticket supersède la décision (SKILL-131, D1 de
// specs/skill-131.md). ⚠️ `commands/mature.md` § Étape 5 prescrit le GESTE
// (« un bandeau d'une ligne en tête de la section supersédée, nommant le
// ticket qui la remplace ») mais n'écrit ni `>`, ni `⚠️`, ni le littéral
// « Supersédé par » — `grep -n "Supersédé par" commands/mature.md` ne rend
// rien. La FORME exacte que ce module durcit s'observe sur les bandeaux
// réellement posés (ex. `specs/skill-105.md:301`, `specs/skill-101.md:184`),
// pas dans le texte de `commands/mature.md`. Promu au DEUXIÈME appelant réel —
// seuil en vigueur dans ce dépôt (`prompt-blocks.js`, en-tête D3), comme
// `bandeau-amendement.js` pour la famille voisine : sans cette promotion, les
// CINQ sites qui détectaient déjà ce bandeau (`commands-shape-coherence.test.js`
// M3, `decoupe-fichier-coherence.test.js`, `telemetry-autostart-coherence.test.js`,
// `mature-skill-coherence.test.js` MAT43 et MAT48) avaient chacun leur propre
// motif recopié, déjà divergent sur deux axes — forme (deux d'entre eux
// n'exigeaient ni `>` ni `⚠️`) et sémantique de position.
//
// ⚠️ Ce module exporte le STRICT nécessaire — l'amorce générique du bandeau,
// son texte littéral, et un prédicat « cette LIGNE est-elle un bandeau nommant
// `<ID>` ? » — et RIEN de la découpe en sections ni de la POSITION : celle-ci
// reste locale à chaque fichier consommateur. Le motif est vérifié, pas
// emprunté : les cinq positions ne sont pas réductibles à une seule — le
// bandeau de `specs/skill-99.md:100` est attaché à une PUCE (`- **Le spawn**`)
// et INDENTÉ (`  > ⚠️ …`), pas à un titre de section, où un prédicat
// « première ligne non vide de la section » serait faux.
//
// ⚠️ Famille DISTINCTE de `bandeau-amendement.js` (`AMORCE_BANDEAU` /
// `texteBandeau` / `portesLeBandeauDe`) : celle-là détecte un PARAGRAPHE
// `⚠️ **Amendée par [[SKILL-NN]]**`, jamais un blockquote `>`. Les deux
// conventions restent séparées, l'unification éventuelle étant le sujet
// déclaré de SKILL-88, pas de celui-ci. ⚠️ COLLISION DE NOM : les deux
// modules exportent un `texteBandeau(id)`, avec deux sémantiques
// INCOMPATIBLES (`Supersédé par <id>` ici, `Amendée par [[<id>]]` là-bas) —
// n'importe jamais les deux `texteBandeau` dans le même fichier sans alias
// (`import { texteBandeau as texteBandeauAmendement } from
// './bandeau-amendement.js'`), sous peine soit d'un `SyntaxError` (double
// déclaration), soit d'un mauvais texte cherché en silence.
//
// Deux variations à absorber DANS LES CINQ SITES QUE CE TICKET MIGRE,
// constatées sur leurs bandeaux réels (`grep -rn "Supersédé par" specs/*.md`) :
// - **indentation possible** en tête de ligne (`specs/skill-99.md:100` porte
//   `  > ⚠️ …`, attaché à une puce) ;
// - **séparateur libre** après les `**` (`:` pour la plupart, `—` pour
//   `specs/skill-124.md:97`) — le motif ne le fige pas.
// ⚠️ Ce grep rend D'AUTRES bandeaux, hors du périmètre des cinq sites migrés,
// que ce module ne reconnaît PAS : `specs/skill-112.md:137` porte
// `5. > ⚠️ **Supersédé par SKILL-114** : …`, un bandeau attaché à un ITEM DE
// LISTE NUMÉROTÉE — forme distincte des deux variations ci-dessus. Aucun des
// cinq sites migrés ne vise ce bandeau-là ; l'élargir est hors scope de
// SKILL-131 (aucun consommateur actuel n'en a besoin), mais un futur
// consommateur qui s'y fierait sans le vérifier trouverait `estBandeauDe`
// muet dessus.

// Amorce d'un bandeau à ID GÉNÉRIQUE (`SKILL-\d+`, jamais un ID figé — leçon
// des findings 3/4 de la gate de SKILL-28, re-prise en défaut par le finding 3
// de celle de SKILL-53) : c'est ce qu'exige le site M3 (SKILL-57), qui doit
// reconnaître un bandeau posé par N'IMPORTE QUEL ticket. `\s*` en tête tolère
// l'indentation ; rien n'est imposé après le second `**` (séparateur libre).
export const AMORCE_BANDEAU_SUPERSESSION = /^\s*>\s*⚠️\s*\*\*Supersédé par SKILL-\d+\*\*/m;

/** Le texte littéral d'un bandeau nommant `id` (ex. "Supersédé par SKILL-101"). */
export function texteBandeau(id) {
  return `Supersédé par ${id}`;
}

/**
 * `ligne` est-elle un bandeau de supersession de FORME STRICTE nommant `id` ?
 * Forme stricte : blockquote (`>`), `⚠️`, `**…**` — tolère l'indentation de
 * tête et n'importe quel séparateur après le second `**`. C'est ce qu'exigent
 * les sites SKILL-127, MAT43 et MAT48 (comparaison à un ID précis, pas
 * générique).
 */
export function estBandeauDe(ligne, id) {
  const motif = new RegExp(
    `^\\s*>\\s*⚠️\\s*\\*\\*${echapperPourRegExp(texteBandeau(id))}\\*\\*`
  );
  return motif.test(ligne);
}
