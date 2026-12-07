// SKILL-135 — le tour de l'orchestrateur ne se clôt pas sur une intention.
//
// Contexte (specs/skill-135.md) : à la frontière 6.4 → 6.4.5, l'orchestrateur
// composait un compte rendu narratif de lui-même — dans un vide, faute de
// consigne de sortie — et cette composition consommait le tour (« je lance
// l'agrégation puis le correcteur », suivi d'une fin de message sans l'appel).
// D1 ferme l'occasion à l'endroit exact où le défaut tirait : les Étapes 6.4 et
// 6.4.5 rendent désormais une LIGNE DE SORTIE FERMÉE, et rien d'autre sur leur
// chemin nominal — le narratif va à l'Étape 6.6. D2 remplace la clause de forme
// écartée (« pas de phrase au futur proche », classe déjà en échec) par une
// LISTE FERMÉE des points où le tour se termine, dans les § Règles strictes —
// cinq à sa création, quatre depuis SKILL-236 (la gate de l'Étape 5 a disparu).
//
// ⚠️ Chaque `it` porte au-dessus de lui un commentaire `⚠️ Mutation témoin :`
// décrivant la mutation qui le fait rougir — convention de ce dépôt (§ Tests
// de specs/skill-135.md), rejouée (Edit temporaire → rouge constaté →
// retour), pas seulement décrite.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { readNormalized, sectionEntre, platir } from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const SKILL_FILE = 'commands/sdd-run-ticket.md';
const REVIEW_DEEP_FILE = 'steps/review-deep.md';

const readSkill = () => readNormalized(REPO_ROOT, SKILL_FILE);
const readReviewDeep = () => readNormalized(REPO_ROOT, REVIEW_DEEP_FILE);

// Retrait de la ligne de titre d'une tranche rendue par `sectionEntre` : sans
// lui, le titre satisferait à lui seul une assertion de locution
// (`helpers/fenetre-assertion.js`, convention du dépôt, F5 de
// assertion-fenetre-coherence.test.js).
function corps(s) {
  return s.split('\n').slice(1).join('\n');
}

// Découpe de l'Étape 6.4 du skill, entre son propre titre et celui de l'Étape
// 6.4.5 — même convention que aggregator-wiring-coherence.test.js. Titre
// retiré (`corps`) : les assertions ci-dessous portent des locutions.
const etape64 = () =>
  corps(
    sectionEntre(
      readSkill(),
      '## Étape 6.4 — Contrôle d\'intégrité (c\'est TOI qui constates)',
      '## Étape 6.4.5 — Agrégation des findings (dosage `deep` uniquement)',
      SKILL_FILE
    )
  );

const etape645ReviewDeep = () =>
  corps(
    sectionEntre(
      readReviewDeep(),
      '## Étape 6.4.5 — Agrégation des findings (dosage `deep` uniquement)',
      '## Substitutions déjà résolues à l\'entrée de ce fichier',
      REVIEW_DEEP_FILE
    )
  );

const reglesStrictes = () => {
  const raw = readSkill();
  const start = raw.indexOf('## Règles strictes');
  expect(start, `${SKILL_FILE} : section "## Règles strictes" introuvable.`).not.toBe(-1);
  return raw.slice(start);
};

describe('T1 (SKILL-135) — Étape 6.4, gabarit de sortie fermé', () => {
  // ⚠️ Mutation témoin : retirer « worktree intact » du gabarit → rouge.
  it('contient la chaîne exacte du gabarit "Intégrité"', () => {
    expect(etape64()).toContain(
      'Intégrité : R = <R> · worktree intact · HEAD = <SHA_IMPL>'
    );
  });

  // ⚠️ Mutation témoin : supprimer la phrase de P1 (« même message » /
  // domicile Étape 6.6) → rouge.
  it('enchaîne l\'étape suivante dans le même message, narratif renvoyé à l\'Étape 6.6', () => {
    const s = platir(etape64());
    expect(s).toContain('même message');
    expect(s).toContain('Étape 6.6');
  });

  // ⚠️ Mutation témoin : retirer l'exclusion du chemin STOP → rouge.
  it('la ligne fermée n\'est pas rendue sur STOP', () => {
    const s = platir(etape64());
    expect(s).toMatch(/STOP[^.]*pas rendue|pas rendue[^.]*STOP/);
  });
});

describe('T2 (SKILL-135) — Étape 6.4.5 (steps/review-deep.md), gabarit de sortie fermé', () => {
  // ⚠️ Mutation témoin : déplacer le gabarit avant les deux contrôles
  // obligatoires → rouge.
  it('contient la chaîne exacte du gabarit "Agrégation", après le contrôle 2', () => {
    const section = etape645ReviewDeep();
    const gabarit = 'Agrégation : R = <R> → U = <U> · correspondance complète';
    const idxGabarit = section.indexOf(gabarit);
    const idxControle2 = section.indexOf('Aucun unique perdu');
    expect(idxGabarit, `${REVIEW_DEEP_FILE} : gabarit "Agrégation" introuvable.`).not.toBe(-1);
    expect(idxControle2, `${REVIEW_DEEP_FILE} : contrôle 2 "Aucun unique perdu" introuvable.`).not.toBe(-1);
    expect(idxGabarit).toBeGreaterThan(idxControle2);
  });

  // ⚠️ Mutation témoin : supprimer la phrase d'enchaînement/exclusion STOP →
  // rouge.
  it('enchaîne le correcteur (Étape 6.5) dans le même message, renvoie le narratif à l\'Étape 6.6, et l\'exclut sur STOP', () => {
    const s = platir(etape645ReviewDeep());
    expect(s).toContain('même message');
    expect(s).toContain('Étape 6.6');
    expect(s).toMatch(/STOP[^.]*pas rendue|pas rendue[^.]*STOP/);
  });
});

// ⚠️ AMENDÉE par SKILL-236 (D3) : la gate de l'Étape 5 a disparu, et son item
// avec elle — la liste passe de cinq à quatre items. L'item `run_in_background`
// devient le 2, le STOP le 3, l'Étape 7 le 4.
describe('T3 (SKILL-135, amendée par SKILL-236) — Règles strictes, liste fermée des frontières de tour (D2)', () => {
  // ⚠️ Mutation témoin : ajouter un cinquième item à la liste → rouge.
  it('la puce « liste fermée » porte exactement quatre items numérotés', () => {
    const raw = reglesStrictes();
    const titre = 'Où ton tour se termine — liste fermée';
    const idxTitre = raw.indexOf(titre);
    expect(idxTitre, `"${titre}" introuvable dans § Règles strictes.`).not.toBe(-1);
    // Tranche : du titre jusqu'au prochain bullet de premier niveau (`\n- `)
    // qui n'est pas un des items numérotés eux-mêmes.
    const apresTitre = raw.slice(idxTitre);
    const matchFinBullet = apresTitre.slice(1).search(/\n- (?!\s*\d+\. )/);
    const tranche = matchFinBullet === -1 ? apresTitre : apresTitre.slice(0, matchFinBullet + 1);
    const items = tranche.match(/^\s*\d+\.\s/gm) || [];
    expect(items.length).toBe(4);
  });

  // ⚠️ Mutation témoin : renommer l'Étape 7 en « Étape 7 bis » dans l'item 4 →
  // rouge. Réintroduire un item « Étape 5 — la gate » → rouge (la section n'a
  // plus de question à laquelle il renverrait).
  it('les items 1 et 4 citent respectivement les Étapes 1.5/4 et l\'Étape 7, qui existent ; aucun ne cite la gate de l\'Étape 5', () => {
    const raw = readSkill();
    const strictes = reglesStrictes();
    expect(strictes).toMatch(/1\.\s+\*\*Étape 1\.5 ou Étape 4\*\*/);
    expect(strictes).toMatch(/4\.\s+\*\*Étape 7\*\*/);
    expect(strictes).not.toMatch(/\d\.\s+\*\*Étape 5\*\*/);
    expect(raw).toMatch(/^## Étape 1\.5\b/m);
    expect(raw).toMatch(/^## Étape 4\b/m);
    expect(raw).toMatch(/^## Étape 7\b/m);
    expect(sectionEntre(raw, '## Étape 1.5 —', '## Étape 2', SKILL_FILE)).toContain('demander confirmation');
    expect(sectionEntre(raw, '## Étape 4 —', '## Étape 4.5', SKILL_FILE)).toContain('demander confirmation');
    expect(sectionEntre(raw, '## Étape 5 —', '## Étape 5.5', SKILL_FILE)).not.toContain('Procéder ?');
  });

  // ⚠️ Mutation témoin : remplacer `run_in_background: true` par
  // « l'implémenteur » dans l'item 2 → rouge.
  it('l\'item 2 est un critère (run_in_background: true), pas une énumération de sites', () => {
    const strictes = reglesStrictes();
    expect(strictes).toMatch(/2\.[^\n]*run_in_background: true/);
    // Occurrence(s) hors des Règles strictes elles-mêmes — sinon le critère
    // serait mort (rien à quoi il s'applique).
    const raw = readSkill();
    const idxRegles = raw.indexOf('## Règles strictes');
    const horsRegles = raw.slice(0, idxRegles);
    expect(horsRegles).toContain('run_in_background: true');
  });

  // ⚠️ Mutation témoin : remplacer « part dans le même message » par « peut
  // attendre » dans la clause prescriptive (en laissant intacte la phrase du
  // symptôme, qui porte elle aussi « même message ») → rouge.
  it('la clause prescriptive « hors de ces quatre » porte elle-même « même message », pas seulement le symptôme', () => {
    const strictes = reglesStrictes();
    const s = platir(strictes);
    expect(s).toMatch(/hors de ces quatre[^.]*même message/i);
  });
});
