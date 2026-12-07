// SKILL-180 — l'attestation du run rouge (étape 2 du SDD : « écrire les tests —
// ils doivent rater »), côté RELECTEUR et côté ORCHESTRATEUR.
//
// Contexte (specs/skill-180.md § Problème) : l'étape 2 n'était ni constatée ni
// attestée ; l'implémenteur écrivait tests et code ensemble, et la gate de revue
// ne relisait que le diff final. Le ticket répartit le dispositif :
//   - les deux modes d'emploi implémenteur prescrivent le constat et la puce
//     `Run rouge :` (gardés par impl-templates-coherence.test.js, IT-R1 à IT-R3,
//     et impl-fix-wiring-coherence.test.js, IF-R1) ;
//   - CE fichier garde le reste : le relecteur juge la vraisemblance (D6, RR1),
//     l'orchestrateur relaie la puce (D7, RR2), et aucun des quatre prompts ne
//     prescrit un commit de tests séparé (D1, RR3).
//
// ⚠️ Nommé d'après son SUJET (l'attestation du run rouge), pas d'après le ticket
// — convention de ce dépôt.
//
// ⚠️ D3 du dépôt : toute liste de contrôle (ancres, motifs interdits) est
// DÉCLARÉE ICI, jamais lue de la source qu'elle contrôle.
//
// ⚠️ Chaque assertion porte en commentaire la MUTATION qui doit la faire rougir.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import {
  readNormalized,
  extractSection,
  extractBetween,
  platir,
} from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const SDD_FILE = 'commands/sdd-run-ticket.md';
const IMPL_SAME = 'prompts/impl-same.md';
const IMPL_CROSS = 'prompts/impl-cross.md';
const REVIEWER = 'prompts/reviewer.md';

const read = (rel) => readNormalized(REPO_ROOT, rel);

// ============================================================================
// RR1 — le relecteur juge la vraisemblance (D6), dans l'axe 1 existant.
// ============================================================================

const AXES_HEADING_RE = /^## Axes de relecture\b/;

const axes = () => {
  const section = extractSection(read(REVIEWER), AXES_HEADING_RE);
  expect(section, `${REVIEWER} : "## Axes de relecture" introuvable.`).not.toBeNull();
  return section;
};

describe('SKILL-180 — RR1. Le relecteur juge la vraisemblance d’un test, axe 1', () => {
  // ⚠️ Mutation : retirer la phrase de l'axe 1 → rouge. Sans elle, un test vrai
  // par construction (DECK-EXPORT-01 : la liste exportée comparée à elle-même)
  // passe la gate, puisque personne n'a la consigne de le regarder.
  it(`${REVIEWER} : l'axe 1 (Conformité à la spec) porte le critère du test vrai par construction`, () => {
    const axe1 = extractBetween(axes(), '1. **Conformité à la spec**', '2. **Contrats');
    expect(axe1, `${REVIEWER} : axe 1 → axe 2 introuvable.`).not.toBeNull();
    const plat = platir(axe1);
    expect(/vrai par construction/.test(plat), 'axe 1 : « vrai par construction » absent.').toBe(true);
    expect(/compare une valeur à elle-même/.test(plat), 'axe 1 : « compare une valeur à elle-même » absent.').toBe(true);
    expect(/n['’]appelle pas le code testé/.test(plat), "axe 1 : « n'appelle pas le code testé » absent.").toBe(true);
    expect(
      /ne peut échouer pour aucune implémentation/.test(plat),
      'axe 1 : « ne peut échouer pour aucune implémentation » absent.'
    ).toBe(true);
    expect(/finding/.test(plat), 'axe 1 : ne dit pas que c’est un finding.').toBe(true);
  });

  // ⚠️ Mutation : ajouter un cinquième axe numéroté (au lieu de loger D6 dans
  // l'axe 1) → rouge ici ; et le compte « les quatre ci-dessous » deviendrait
  // faux (sdd-reviewer-wiring-coherence.test.js).
  it(`${REVIEWER} : la section compte exactement QUATRE axes numérotés, et dit « les quatre »`, () => {
    const section = axes();
    const numerotes = section.split('\n').filter((l) => /^[1-9]\. \*\*/.test(l));
    expect(numerotes.map((l) => l[0])).toEqual(['1', '2', '3', '4']);
    expect(/les quatre ci-dessous/.test(platir(section))).toBe(true);
  });
});

// ============================================================================
// RR2 — l'orchestrateur relaie la puce (D7), Étape 7.
// ============================================================================

describe('SKILL-180 — RR2. L’Étape 7 de /sdd-run-ticket relaie la puce `Run rouge`', () => {
  // `extractSection` EXCLUT la ligne de titre : « Confirmation » ne peut pas
  // satisfaire à lui seul une assertion de la famille (garde de SKILL-145,
  // `assertion-fenetre-coherence.test.js`).
  const etape7Brut = () => {
    const corps = extractSection(read(SDD_FILE), /^## Étape 7 — Confirmation\s*$/);
    expect(corps, `${SDD_FILE} : "## Étape 7 — Confirmation" introuvable.`).not.toBeNull();
    return corps;
  };

  // Le gabarit du récap : le bloc de code qui ouvre l'Étape 7, séparé du
  // paragraphe qui prescrit la reprise. Les deux assertions de contenu ci-dessous
  // portent chacune sur SA tranche : sur le corps entier, le gabarit satisfait à
  // lui seul « verbatim » et « implémenteur » et masquerait l'amputation du
  // paragraphe (SKILL-180, finding 2).
  const gabarit = () => {
    const bloc = extractBetween(etape7Brut(), '```\n✓ TICKET-ID livré.', '\n```\n');
    expect(bloc, `${SDD_FILE} Étape 7 : gabarit du récap introuvable.`).not.toBeNull();
    return bloc;
  };

  // Le paragraphe qui porte D7 : de la phrase qui prescrit la reprise à la ligne
  // « Étapes lues » qui suit.
  const paragrapheRunRouge = () => {
    const p = extractBetween(
      etape7Brut(),
      'Les lignes **Implémenteur** et **Correcteur**',
      'La ligne **Étapes lues**'
    );
    expect(p, `${SDD_FILE} Étape 7 : paragraphe « Les lignes **Implémenteur** et **Correcteur** » introuvable.`).not.toBeNull();
    return platir(p);
  };

  // ⚠️ Mutation : retirer les lignes `Run rouge` du récap → rouge. L'écart que
  // la puce rend visible resterait enfoui dans le rapport du sous-agent. Deux
  // lignes ÉTIQUETÉES (Implémenteur, Correcteur) : la puce reprise commence
  // elle-même par `Run rouge :`, donc une étiquette `Run rouge` en doublon
  // l'afficherait deux fois et ne dirait pas de quel rapport vient la ligne
  // (SKILL-180, finding 3).
  it(`${SDD_FILE} Étape 7 : le récap porte une ligne étiquetée par rapport (Implémenteur, Correcteur)`, () => {
    const g = gabarit();
    expect(/^ {2}Implémenteur\s*: .*Run rouge/m.test(g), 'gabarit : ligne « Implémenteur : … Run rouge » absente.').toBe(true);
    expect(/^ {2}Correcteur\s*: .*Run rouge/m.test(g), 'gabarit : ligne « Correcteur : … Run rouge » absente.').toBe(true);
    expect(/^ {2}Run rouge\s+:/m.test(g), 'gabarit : étiquette « Run rouge » en doublon de la puce.').toBe(false);
  });

  // ⚠️ Mutation : retirer « verbatim » ou le correcteur DU PARAGRAPHE → rouge
  // (la tranche est le paragraphe seul, pas le gabarit, qui contient « verbatim »
  // lui aussi). Une paraphrase de l'orchestrateur perdrait les noms de tests ;
  // omettre le correcteur laisserait ses tests neufs sans attestation relayée (C31).
  it(`${SDD_FILE} Étape 7 : le paragraphe reprend verbatim la puce de l'implémenteur ET celle du correcteur`, () => {
    const plat = paragrapheRunRouge();
    expect(/verbatim/.test(plat), 'Étape 7, paragraphe : « verbatim » absent.').toBe(true);
    expect(/implémenteur/.test(plat), 'Étape 7, paragraphe : la puce de l’implémenteur n’est pas nommée.').toBe(true);
    expect(/correcteur/.test(plat), 'Étape 7, paragraphe : la puce du correcteur n’est pas nommée.').toBe(true);
    expect(/s['’]il y a eu correction/.test(plat), 'Étape 7, paragraphe : la condition « s’il y a eu correction » absente.').toBe(true);
  });

  // ⚠️ Mutation : retirer la variante → rouge. Sans elle, une puce absente se
  // lit comme un oubli de l'affichage et non comme un défaut du rapport. Elle
  // figure au gabarit ET au paragraphe, qui dit sur quelle ligne elle se pose.
  it(`${SDD_FILE} Étape 7 : porte la variante \`⚠️ run rouge non attesté\` pour une puce absente`, () => {
    expect(gabarit().includes('⚠️ run rouge non attesté')).toBe(true);
    expect(paragrapheRunRouge().includes('⚠️ run rouge non attesté')).toBe(true);
  });
});

// ============================================================================
// RR3 — aucun commit de tests séparé n'est prescrit (garde de D1).
// ============================================================================
//
// ⚠️ Garde NÉGATIVE : verte par construction, avant comme après le code — c'est
// D3 du ticket, et l'attestation du ticket la liste comme telle. Elle garde la
// décision D1 : le `CLAUDE.md` global et l'étape Tests des deux modes d'emploi
// exigent le test dans le MÊME commit que le code ; il n'existe donc aucun état
// « tests présents, code absent » dans l'historique, et prescrire un commit de
// tests seul créerait un état que rien d'autre ne sait lire.

const FICHIERS_RR3 = [IMPL_SAME, IMPL_CROSS, REVIEWER, SDD_FILE];

// Motifs déclarés ICI. Ils visent la PRESCRIPTION d'un commit qui porte les
// tests seuls ; la phrase « test dans le MÊME commit » (commit APRÈS « test »)
// n'en matche aucun.
const MOTIFS_COMMIT_TESTS_SEPARE = [
  // « commite d'abord les tests », « commit des tests seuls », « commite les tests »
  /commit\w*\s+(?:d['’]abord\s+|séparément\s+)?(?:uniquement\s+)?(?:les\s+|des\s+|ses\s+)?tests?\b/i,
  // « un commit séparé / distinct / à part pour les tests »
  /commit\s+(?:séparé|distinct|à part)[^.]{0,30}tests?\b/i,
  // « les tests dans un commit séparé / distinct / à part », « tests seuls »
  /tests?\s+(?:seuls?|à part|séparément)\s*[,;.]?\s*(?:dans\s+)?(?:un\s+)?(?:commit|puis)/i,
  /tests?\s+dans\s+un\s+(?:premier\s+)?commit\s+(?:séparé|distinct|à part)/i,
  // un commit au préfixe `test(`
  /commit\w*\s+[^.]{0,30}`test\(/i,
];

describe('SKILL-180 — RR3. Aucun des quatre fichiers ne prescrit un commit de tests séparé', () => {
  for (const rel of FICHIERS_RR3) {
    // ⚠️ Mutation-témoin : écrire « Commite d'abord les tests seuls, puis le
    // code. » dans l'un des quatre fichiers → rouge sur celui-là.
    it(`${rel} ne prescrit pas de commit de tests séparé`, () => {
      const plat = platir(read(rel));
      const trouves = MOTIFS_COMMIT_TESTS_SEPARE.map((re) => plat.match(re)).filter(Boolean);
      expect(
        trouves.map((m) => m[0]),
        `${rel} prescrit un commit de tests séparé — D1 de specs/skill-180.md : le ` +
          `test se livre avec le code, dans le MÊME commit.`
      ).toEqual([]);
    });
  }
});
