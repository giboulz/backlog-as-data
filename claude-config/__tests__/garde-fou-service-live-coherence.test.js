// SKILL-160 — le garde-fou « service live » des implémenteurs SDD permet
// explicitement une mesure de labo en lecture seule contre une URL publique.
//
// Contexte (specs/skill-160.md § Problème) : le même garde-fou, sur le même
// projet, a produit trois lectures divergentes en deux jours (lancée sans
// hésiter, refusée avec escalade, relancée par un correcteur sur le même mode
// d'emploi) — la preuve que le texte d'avant ce ticket ne tranchait rien.
//
// ⚠️ D3 du dépôt : toute liste de contrôle (jetons, motifs) est DÉCLARÉE ICI,
// jamais importée de ce qu'elle contrôle — un test qui lit la constante qu'il
// contrôle se valide contre lui-même.
//
// ⚠️ Chaque `it()` porte sa MUTATION-TÉMOIN en commentaire (convention de ce
// dépôt).

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';

import { readNormalized, extractBetween, platir } from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const IMPL_SAME = 'prompts/impl-same.md';
const IMPL_CROSS = 'prompts/impl-cross.md';
const REVIEWER = 'prompts/reviewer.md';

const readNorm = (rel) => readNormalized(REPO_ROOT, rel);

// La « puce » est la 1ʳᵉ puce de « ## Garde-fous génériques » : de sa première
// ligne (« - **Aucune commande… ») jusqu'à la puce suivante (« - **Lis les
// garde-fous… »), EXCLUE. `extractBetween` rend `null` si l'une des deux
// ancres manque : traduit ici en échec explicite, jamais une chaîne vide qui
// passerait trivialement toutes les assertions `.includes()` qui suivent.
const DEBUT_PUCE = '- **Aucune commande qui touche un service live';
const FIN_PUCE = '\n- **Lis les garde-fous spécifiques';

function premierePuce(rel) {
  const raw = readNorm(rel);
  const bloc = extractBetween(raw, DEBUT_PUCE, FIN_PUCE);
  expect(
    bloc,
    `${rel} : impossible de délimiter la 1ʳᵉ puce de « ## Garde-fous ` +
      `génériques » entre "${DEBUT_PUCE}" et "${FIN_PUCE}" — l'une des deux ` +
      `ancres a disparu ou a changé de texte.`
  ).not.toBeNull();
  return bloc;
}

// Compte les occurrences d'un jeton littéral (recherche exacte, pas une
// regex) — sert à vérifier qu'un jeton choisi comme MARQUEUR d'une condition
// n'apparaît nulle part ailleurs dans la puce (spec § Tests, cas 3).
function occurrences(texte, jeton) {
  return texte.split(jeton).length - 1;
}

describe('1 — la puce est identique entre impl-same.md et impl-cross.md', () => {
  // Mutation-témoin : retoucher un mot dans un seul des deux fichiers → rouge.
  it('impl-same.md et impl-cross.md portent EXACTEMENT le même texte', () => {
    const puceSame = premierePuce(IMPL_SAME);
    const puceCross = premierePuce(IMPL_CROSS);
    expect(
      puceCross,
      `${IMPL_CROSS} diverge de ${IMPL_SAME} sur la 1ʳᵉ puce de « Garde-fous ` +
        `génériques » — D3 de specs/skill-160.md exige un texte identique mot ` +
        `pour mot dans les deux modes d'emploi.`
    ).toBe(puceSame);
  });
});

describe('2 — la puce garde l\'interdit existant', () => {
  // Mutation-témoin : retirer « dev server » de la puce → rouge.
  //
  // ⚠️ Assertion sur `platir(puce)`, pas sur `puce` brute : « connexion DB » et
  // « dev server » sont des locutions de deux mots dont le point d'enroulement
  // de la prose peut les couper sur deux lignes sans rien changer au sens (déjà
  // constaté dans ce diff même pour « connexion / DB » — revue SKILL-160,
  // finding 1). `platir` aplatit les blancs AVANT l'assertion de contenu.
  it.each([IMPL_SAME, IMPL_CROSS])('%s nomme la connexion DB, le dev server et l\'outil interactif', (rel) => {
    const puce = platir(premierePuce(rel));
    expect(puce, `${rel} : "connexion DB" absent de la puce.`).toContain('connexion DB');
    expect(puce, `${rel} : "dev server" absent de la puce.`).toContain('dev server');
    expect(
      puce,
      `${rel} : mention de l'outil interactif/CLI absente de la puce.`
    ).toMatch(/interactif/i);
  });
});

// Les cinq jetons de la spec (§ Tests, cas 3), chacun choisi pour n'apparaître
// QU'UNE SEULE FOIS dans la puce — le test l'assure lui-même ci-dessous, il ne
// le présume pas.
const JETONS_CONDITIONS = [
  ['1 — prescrite par la spec', '§ Vérification'],
  ['2 — URL publique en https', '`https`'],
  ['3 — aucun secret envoyé par la commande', 'authentification'],
  ['4 — aucune écriture (POST/PUT/PATCH/DELETE)', 'POST'],
  ['5 — non interactive, se termine d\'elle-même', 'nombre de runs'],
];

describe('3 — la puce porte les cinq conditions cumulatives', () => {
  // Mutation-témoin : retirer une condition (et son jeton) de la puce → rouge,
  // sans que le jeton ne survive ailleurs dans le texte restant.
  //
  // ⚠️ Sur `platir(puce)` : le jeton « nombre de runs » est une locution de
  // trois mots — mesuré (SKILL-160, revue, finding 1) : sur la puce brute
  // d'`impl-same.md`, un enroulement de prose peut la couper entre deux
  // lignes sans rien changer au sens, et `occurrences()` rendrait 0 pour un
  // texte pourtant conforme. `platir` aplatit les blancs avant le comptage.
  it.each([IMPL_SAME, IMPL_CROSS])('%s porte les cinq jetons, chacun UNE SEULE fois', (rel) => {
    const puce = platir(premierePuce(rel));
    for (const [nom, jeton] of JETONS_CONDITIONS) {
      const n = occurrences(puce, jeton);
      expect(
        n,
        `${rel} : le jeton "${jeton}" (condition ${nom}) apparaît ${n} fois ` +
          `dans la puce — il en faut EXACTEMENT une (0 : la condition a ` +
          `disparu ; ≥2 : le jeton n'isole plus sa condition, le test ne peut ` +
          `plus s'y fier).`
      ).toBe(1);
    }
  });
});

describe('4 — une condition manquante fait retomber sous l\'interdit', () => {
  // Mutation-témoin : retirer la phrase « cinq conditions cumulatives […] une
  // seule qui manque » → rouge.
  it.each([IMPL_SAME, IMPL_CROSS])('%s déclare la retombée sous l\'interdit', (rel) => {
    const puce = platir(premierePuce(rel));
    expect(
      puce,
      `${rel} : aucune clause ne dit qu'une condition manquante fait ` +
        `retomber la commande sous l'interdit (motif attendu : ` +
        `/cumulativ|une seule (qui )?manque/i).`
    ).toMatch(/cumulativ|une seule (qui )?manque/i);
  });
});

describe('5 — aucun prérequis réseau, déclaré au rapport', () => {
  // Mutation-témoin : retirer l'exclusion d'installation OU la prescription de
  // déclaration au rapport → rouge (les deux sont vérifiées séparément).
  //
  // ⚠️ Sur `platir(puce)` : mesuré (SKILL-160, revue, finding 1) que sur la
  // puce brute d'`impl-same.md` et d'`impl-cross.md`, `/playwright install/i`
  // rend `false` — le texte livré coupe `` `npx playwright `` en fin de ligne
  // et `` install` exclu) `` au début de la suivante, sans rien changer au
  // sens. Le test 5 ne tenait donc que par la seconde branche du motif
  // (`/aucun téléchargement/i`) ; un reflow futur qui déplacerait CETTE
  // coupure pourrait tout aussi bien percuter « aucun téléchargement ».
  // `platir` aplatit les blancs avant les deux `.toMatch()` ci-dessous.
  it.each([IMPL_SAME, IMPL_CROSS])('%s exclut l\'installation et prescrit sa déclaration', (rel) => {
    const puce = platir(premierePuce(rel));
    expect(
      puce,
      `${rel} : aucune clause n'exclut l'installation de prérequis (motif ` +
        `attendu : /playwright install|aucun téléchargement/i).`
    ).toMatch(/playwright install|aucun téléchargement/i);
    expect(
      puce,
      `${rel} : aucune clause ne prescrit de déclarer au rapport final ` +
        `l'absence de prérequis (motif attendu : /rapport final/i).`
    ).toMatch(/rapport final/i);
  });
});

describe('6 — prompts/reviewer.md garde son interdit, sans l\'exception', () => {
  // Mutation-témoin : recopier la puce implémenteur dans reviewer.md → rouge.
  it('reviewer.md interdit toujours un service live et ne porte aucun jeton de l\'exception', () => {
    const raw = readNorm(REVIEWER);
    expect(
      raw,
      `${REVIEWER} : l'interdit « Ne lance aucune commande touchant un ` +
        `service live » a disparu — D4 de specs/skill-160.md le laisse ` +
        `inchangé.`
    ).toContain('Ne lance aucune commande touchant un service live');
    for (const [nom, jeton] of JETONS_CONDITIONS) {
      expect(
        raw,
        `${REVIEWER} : porte le jeton "${jeton}" (condition ${nom}) de ` +
          `l'exception implémenteur — D4 dit que le relecteur ne rejoue pas ` +
          `les mesures, il ne doit donc porter aucune de ces cinq conditions.`
      ).not.toContain(jeton);
    }
  });
});
