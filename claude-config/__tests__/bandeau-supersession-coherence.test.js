// SKILL-131 — Test DÉDIÉ du helper `__tests__/helpers/bandeau-supersession.js`
// (specs/skill-131.md, § Tests, Volet A). Ce dépôt n'a PAS de test dédié pour
// `bandeau-amendement.js` (constaté par `grep -rln "AMORCE_BANDEAU\|portesLeBandeauDe"
// __tests__/` — aucun fichier de test propre) ; ce ticket-ci en écrit un quand
// même, parce que le défaut redouté est un helper TROP LAXISTE, qui rendrait
// les cinq sites verts à tort — un helper laxiste exercé seulement par ses
// consommateurs ne rougit nulle part.
//
// Convention du dépôt : chaque `it` porte en commentaire la mutation-témoin
// qui doit le faire rougir.

import { describe, it, expect } from 'vitest';
import {
  AMORCE_BANDEAU_SUPERSESSION,
  texteBandeau,
  estBandeauDe,
} from './helpers/bandeau-supersession.js';

describe('bandeau-supersession — cas 1 : cinq formes réelles (échantillon) sont acceptées', () => {
  // Table construite sur des lignes RÉELLEMENT présentes dans specs/ (grep -rn
  // "Supersédé par" specs/*.md) : séparateur `:` et `—`, indentation de
  // skill-99.md:100. Échantillon, pas un inventaire exhaustif de toutes les
  // formes du dépôt (cf. en-tête de ./helpers/bandeau-supersession.js).
  const cas = [
    ['specs/skill-99.md:100 (spawn, indenté)', '  > ⚠️ **Supersédé par SKILL-101** : le régime de spawn ci-dessous', 'SKILL-101'],
    ['specs/skill-99.md:110 (dosage)', '> ⚠️ **Supersédé par SKILL-101** : la table de dosage ci-dessous laissait un lot', 'SKILL-101'],
    ['specs/skill-121.md:149 (colon)', '> ⚠️ **Supersédé par SKILL-127** : le motif ci-dessous', 'SKILL-127'],
    ['specs/skill-124.md:97 (tiret cadratin)', '> ⚠️ **Supersédé par SKILL-130** — la condition 2 porte désormais sur le rôle du fichier.', 'SKILL-130'],
    ['specs/skill-78.md:64 (id différent)', '> ⚠️ **Supersédé par SKILL-121** : le seul dernier paragraphe', 'SKILL-121'],
  ];

  // ⚠️ Mutation-témoin : ancrer le motif sur `^>` sans tolérer l'espace de tête
  // → rouge sur le cas indenté (skill-99.md:100 est le seul indenté, il porte
  // deux espaces avant `>` — skill-99.md:110, juste en dessous, n'est PAS
  // indenté).
  it.each(cas)('%s : estBandeauDe reconnaît la forme réelle', (_label, ligne, id) => {
    expect(estBandeauDe(ligne, id)).toBe(true);
  });
});

describe('bandeau-supersession — cas 2 : les formes dégradées sont refusées', () => {
  const BASE = '> ⚠️ **Supersédé par SKILL-101** : le régime de spawn ci-dessous';

  // ⚠️ Mutation-témoin : rendre le `>` optionnel dans le motif → rouge sur ce
  // cas SEUL. C'est le cas le plus important du volet : sans lui, rien
  // n'empêche la promotion d'assouplir ce qu'elle unifie.
  it('refuse la même phrase SANS `>`', () => {
    const sansChevron = BASE.replace(/^>\s*/, '');
    expect(estBandeauDe(sansChevron, 'SKILL-101')).toBe(false);
  });

  // ⚠️ Mutation-témoin : rendre `⚠️` optionnel → rouge sur ce cas seul.
  it('refuse la même phrase SANS `⚠️`', () => {
    const sansAlerte = BASE.replace('⚠️ ', '');
    expect(estBandeauDe(sansAlerte, 'SKILL-101')).toBe(false);
  });

  // ⚠️ Mutation-témoin : rendre les `**` optionnels → rouge sur ce cas seul.
  it('refuse la même phrase SANS les `**`', () => {
    const sansGras = BASE.replace(/\*\*/g, '');
    expect(estBandeauDe(sansGras, 'SKILL-101')).toBe(false);
  });

  // ⚠️ Mutation-témoin : ignorer l'ID passé en argument → rouge sur ce cas seul.
  it('refuse la même phrase avec un AUTRE id', () => {
    expect(estBandeauDe(BASE, 'SKILL-999')).toBe(false);
  });

  // Gate de revue (finding 11) : `estBandeauDe` échappe l'id avant de
  // construire sa RegExp (`echapperPourRegExp`, `./helpers/prompt-blocks.js`)
  // — aucun des cas ci-dessus ne passe de métacaractère, donc aucun ne
  // pouvait rougir si l'échappement était cassé. Ce cas-ci passe un `.` dans
  // l'id : non échappé, `.` matcherait N'IMPORTE QUEL caractère.
  // ⚠️ Mutation-témoin : retirer l'échappement (utiliser l'id nu dans le
  // motif) → le premier `it` ci-dessous devient vrai à tort.
  it("échappe l'id : un `.` littéral ne matche pas un id différent d'un caractère", () => {
    expect(estBandeauDe('> ⚠️ **Supersédé par SKILLX101**', 'SKILL.101')).toBe(false);
    expect(estBandeauDe('> ⚠️ **Supersédé par SKILL.101**', 'SKILL.101')).toBe(true);
  });
});

describe('bandeau-supersession — cas 3 : AMORCE_BANDEAU_SUPERSESSION est générique', () => {
  // ⚠️ Mutation-témoin : figer un id dans l'amorce (ex. `SKILL-101` en dur) →
  // rouge sur ce cas.
  it.each([
    ['> ⚠️ **Supersédé par SKILL-1**', true],
    ['> ⚠️ **Supersédé par SKILL-999**', true],
    ['> ⚠️ **Supersédé par** rien à voir', false],
  ])('%s → %s', (ligne, attendu) => {
    expect(AMORCE_BANDEAU_SUPERSESSION.test(ligne)).toBe(attendu);
  });
});

describe('bandeau-supersession — cas 4 : AMORCE_BANDEAU_SUPERSESSION reste STRICTE sur la forme', () => {
  // Gate de revue (finding 10) : le cas 2 ferme la laxité pour `estBandeauDe`,
  // mais rien ne fermait la même laxité pour `AMORCE_BANDEAU_SUPERSESSION` —
  // or c'est cet export-là qui garde le site 1 (M3), l'un des deux sites que
  // ce ticket rend plus strict (§ Décision). Sans ce cas, assouplir l'amorce
  // (ex. rendre `>` optionnel) laisse toute la suite verte.
  // ⚠️ Mutation-témoin : rendre `>`, `⚠️` ou `**` optionnels dans l'amorce →
  // rouge sur le cas correspondant.
  it.each([
    ['SANS `>`', '⚠️ **Supersédé par SKILL-1**'],
    ['SANS `⚠️`', '> **Supersédé par SKILL-1**'],
    ['SANS les `**`', '> ⚠️ Supersédé par SKILL-1'],
  ])('refuse la même phrase %s', (_label, ligne) => {
    expect(AMORCE_BANDEAU_SUPERSESSION.test(ligne)).toBe(false);
  });
});

describe('bandeau-supersession — texteBandeau', () => {
  // ⚠️ Mutation-témoin : retirer l'espace après "par" ou changer la casse
  // ("supersédé") → rouge.
  it('rend le texte littéral "Supersédé par <id>"', () => {
    expect(texteBandeau('SKILL-131')).toBe('Supersédé par SKILL-131');
  });
});
