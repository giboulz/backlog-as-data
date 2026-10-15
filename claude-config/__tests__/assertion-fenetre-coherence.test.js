// Cohérence — LA FENÊTRE D'UNE ASSERTION (SKILL-145)
//
// Ce fichier tient le détecteur de la forme « assertion trop large » qui est
// MÉCANIQUEMENT détectable : une locution assertée sur une tranche de section
// dont la LIGNE DE TITRE (ou d'ancre) n'a pas été retirée. Le titre satisfait
// alors l'assertion à lui seul, la mutation-témoin jouée ailleurs dans la
// fenêtre rougit quand même, et le garde est VERT sans rien garder.
//
// ⚠️ Une mutation-témoin est un test POSITIF : elle prouve qu'un garde PEUT
// rougir, jamais qu'il n'est pas vide. C'est pourquoi la règle « ne jamais
// asserter une locution sur la tranche rendue par `section()` », déjà écrite en
// commentaire sur `corps()` de `recap-bandeau-gate-coherence.test.js` et déjà
// causée (« faux vert trouvé en revue »), n'a pas suffi : sept énoncés de prose
// sur le même motif, et — dans le fichier même qui porte le septième — 28 de
// ses 35 lectures de tranche hors de `corps()` AVANT ce ticket (mesuré le
// 2026-09-25, § Symptôme de specs/skill-145.md ; la même mesure rend 17 / 18
// sur le fichier livré). Ce fichier ne rajoute pas une huitième prose, il livre
// un DÉTECTEUR et le passe sur le corpus.
//
// ⚠️ « 18 lectures directes » n'est PAS « 18 gardes vides », et les deux
// dénominateurs ne se rejoignent pas : cette mesure compte les LIGNES qui
// appellent un découpeur, le détecteur compte les SITES où la tranche est
// assertée par une locution. Les 18 restantes sont structurelles ou non
// assertées par locution — le détecteur ne rend rien sur ce fichier (F7).
//
// Trois choses, et c'est leur réunion qui répond au symptôme :
//   1. le détecteur (`helpers/fenetre-assertion.js`) ;
//   2. son AUTO-DÉTECTION POSITIVE — il est passé sur des fixtures tenus ici,
//      et doit y trouver le fautif ET ignorer le conforme. Sans elle, un
//      détecteur rendant toujours `[]` laisserait verte la moitié « aucun
//      nouveau venu » du balayage en ne scannant rien, et le livrable central
//      du ticket serait un décor ;
//   3. le BALAYAGE du corpus, liste close — en DEUX moitiés, « aucun nouveau
//      venu » et « aucune entrée périmée ». La seconde n'est pas du confort :
//      c'est elle qui rougit quand le détecteur RÉTRÉCIT, et la première ne le
//      voit jamais.
//
// ⚠️ Le détecteur vit dans le HELPER, pas ici : le § Vérification du ticket
// exige de le rejouer sur une version ANTÉRIEURE du corpus, via un tube et un
// `import` depuis le worktree — ce qu'une fonction enfermée dans un fichier de
// test n'autorise pas. Même régime que `helpers/bandeau-supersession.js`.
//
// ⛔ Ce fichier se balaie LUI-MÊME (il matche `*-coherence.test.js`), et c'est
// délibéré : ses fixtures fautifs vivent dans des CHAÎNES, que `masquer()`
// blanchit avant toute analyse. Constaté le 2026-09-25 : neutraliser `masquer`
// (`return source`) fait apparaître DEUX sites dans ce fichier-ci, pris sur ses
// propres fixtures. Le garde se retourne donc contre lui-même dès qu'il cesse
// de distinguer le code de ce qui en parle.
//
// ⛔ Le cas 8 du § Tests du ticket — « la suite entière reste verte » — n'est
// PAS une assertion de ce fichier, et son absence ici n'est pas un oubli : une
// suite ne peut pas se déclarer verte elle-même. Il est tenu par le
// § Vérification (`npm test` entier, plus les quatre runs isolés), et par la
// relecture de chaque famille resserrée — un cas qui deviendrait vert PAR le
// resserrement est un cas qui n'assertait rien, et se signale au lieu de
// passer.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { detecter } from './helpers/fenetre-assertion.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TESTS_DIR = __dirname;

const RECAP = '__tests__/recap-bandeau-gate-coherence.test.js';

// --- Fixtures ---------------------------------------------------------------
//
// ⚠️ Des CHAÎNES, jamais des fichiers du dépôt : un fixture-fichier se ferait
// balayer par le cas 5 et il faudrait l'exempter, c'est-à-dire percer un trou
// dans le garde même qu'on installe. Écrits ligne à ligne et rejoints, pour
// que les numéros de ligne attendus soient lisibles sans compter.

const FIXTURE_FAUTIF = [
  "const etape = () => platir(sectionOuEchec(FICHIER, TITRE));",
  "",
  "it('le plancher est prescrit', () => {",
  "  expect(/plancher/i.test(etape()), 'le plancher a disparu').toBe(true);",
  "});",
].join('\n');

const FIXTURE_CONFORME = [
  "const etape = () => platir(corps(sectionOuEchec(FICHIER, TITRE)));",
  "",
  "it('le plancher est prescrit', () => {",
  "  expect(/plancher/i.test(etape()), 'le plancher a disparu').toBe(true);",
  "});",
].join('\n');

const FIXTURE_STRUCTUREL = [
  "const blocs = blocsDeCode(sectionOuEchec(FICHIER, TITRE));",
  "",
  "it('la section porte deux blocs', () => {",
  "  expect(blocs.length, 'un bloc a disparu').toBe(2);",
  "});",
].join('\n');

const FIXTURE_PLATIR = [
  "const tranche = trancheOuEchec(FICHIER, DEBUT, FIN);",
  "",
  "it('le plancher est prescrit', () => {",
  "  expect(/plancher/i.test(platir(tranche)), 'le plancher a disparu').toBe(true);",
  "});",
].join('\n');

// Les six fixtures ci-dessous couvrent les formes que le premier jet du
// détecteur ne voyait PAS — cinq qu'il manquait, plus la moitié négative qu'il
// ne doit toujours pas rendre. Chacune est une forme réellement présente dans
// le corpus balayé, pas un cas de laboratoire : le compte de sites est passé de
// 46 à 77 en les ouvrant.

const FIXTURE_ENVELOPPE_PARAMETREE = [
  "const etape4 = (raw) => sectionEntre(raw, '## Étape 4 — Gate', '## Étape 5', F);",
  "",
  "it('la gate est prescrite', () => {",
  '  const s = etape4(readSkill());',
  "  expect(/gate/i.test(s), 'la gate a disparu').toBe(true);",
  '});',
].join('\n');

const FIXTURE_TO_CONTAIN = [
  "const section = sectionEntre(raw, '### Étape 4.8', '## Étape 5', F);",
  "",
  "it('l’autostart est câblé', () => {",
  "  expect(section, 'autostart.mjs a disparu').toContain('autostart.mjs');",
  '});',
].join('\n');

const FIXTURE_MATCH_LOCUTION = [
  'const plat = platir(sectionOuEchec(F, RECAP));',
  "",
  "it('le mot-compte est là', () => {",
  "  const m = plat.match(/(\\S+) signaux l’arment/i);",
  "  expect(m, 'la phrase d’ouverture a disparu').not.toBeNull();",
  '});',
].join('\n');

const FIXTURE_MATCH_STRUCTUREL = [
  'const s = sectionOuEchec(F, RECAP);',
  "",
  "it('la section porte un bloc de code', () => {",
  '  const m = s.match(/```\\n([\\s\\S]*?)\\n```/);',
  "  expect(m, 'aucun bloc clôturé').not.toBeNull();",
  '});',
].join('\n');

const FIXTURE_PRESENTATEUR_SUFFIXE = [
  "const gate = () => sectionOuEchec(F, 'Étape 4 — Gate de fermeture');",
  "",
  "it('la gate n’ouvre aucun ticket', () => {",
  "  const s = gate().replace(/\\n/g, ' ');",
  "  expect(/aucun ticket traitant/.test(s), 'la clause a disparu').toBe(true);",
  '});',
].join('\n');

const FIXTURE_CORPS_NEUTRALISE = [
  'const corps = (s) => s.trim();',
  'const etape = () => platir(corps(sectionOuEchec(FICHIER, TITRE)));',
  "",
  "it('le plancher est prescrit', () => {",
  "  expect(/plancher/i.test(etape()), 'le plancher a disparu').toBe(true);",
  '});',
].join('\n');

// --- Cas 1 à 4 : auto-détection positive et négative -------------------------

describe('F1 (SKILL-145, § Tests 1) — le détecteur trouve le fixture fautif', () => {
  // ⚠️ Mutation-témoin : rendre le détecteur aveugle (`return []` en tête de
  // `detecter`) → REJOUÉE, rouge constaté puis révertie. NEUF cas rougissent :
  // les deux de F1, celui de F4, les cinq POSITIFS de F4bis, et la réciproque
  // de F5 (la liste close devient intégralement périmée). ⛔ F2, F3, F6, F7, la
  // moitié « aucun nouveau venu » de F5 et le cas NÉGATIF de F4bis restent
  // VERTS — ce sont des cas négatifs (« le détecteur ne rend rien »), qu'un
  // détecteur mort satisfait d'office, et F6 ne lit qu'une constante de ce
  // fichier. C'est exactement ce que le § Correction attendue du ticket demande
  // d'empêcher : sans cette auto-détection POSITIVE, le livrable central serait
  // un décor.
  it('une tranche à titre, liée à une variable puis assertée par une locution, est rendue', () => {
    const sites = detecter(FIXTURE_FAUTIF);
    expect(
      sites.map((s) => s.ligne),
      `Le détecteur ne rend pas le site fautif du fixture ` +
        `(${JSON.stringify(sites)}). Un détecteur qui ne voit RIEN laisse ` +
        `verte la moitié « aucun nouveau venu » du balayage, en ne scannant rien.`
    ).toEqual([1]);
  });

  it('le site rendu porte son extrait, pas seulement son numéro de ligne', () => {
    const [site] = detecter(FIXTURE_FAUTIF);
    // `ligne` et `extrait` sont le CONTRAT DE SORTIE, consommé tel quel par la
    // commande de rejeu du § Vérification du ticket (`x.ligne + ' : ' +
    // x.extrait`). Les renommer sans changer cette commande la rendrait non
    // rejouable — exactement le défaut que ce ticket vise.
    expect(
      site && site.extrait,
      `Le site rendu ne porte pas d'extrait exploitable : ${JSON.stringify(site)}.`
    ).toContain('sectionOuEchec');
  });
});

describe('F2 (SKILL-145, § Tests 2) — le détecteur NE rend PAS le fixture conforme', () => {
  // ⚠️ Mutation-témoin : élargir le détecteur pour qu'il ignore `corps(…)`
  // (neutraliser le test sur `RETRAITS_DE_TITRE`) → REJOUÉE, rouge constaté
  // puis révertie. Rougissent : F2, et — c'est la preuve que la mise en
  // conformité est RÉELLE et non un renommage — la moitié « aucun nouveau
  // venu » de F5 et F7, sur les 19 sites de
  // `recap-bandeau-gate-coherence.test.js` que ce ticket a passés par
  // `corps(…)` (le balayage passe de 77 à 96). C'est la moitié négative de
  // F1 : un détecteur qui rendrait TOUT passerait F1 et échouerait ici.
  it('la même tranche, passée par `corps(…)`, n’est pas un site', () => {
    expect(
      detecter(FIXTURE_CONFORME),
      `Le détecteur rend un site sur une tranche dont le titre a été retiré ` +
        `par \`corps(…)\` : il rend donc TOUT, et le cas 1 ne prouve plus rien.`
    ).toEqual([]);
  });
});

describe('F3 (SKILL-145, § Tests 3) — le détecteur ignore un usage structurel', () => {
  // ⚠️ Mutation-témoin : retirer l'exclusion structurelle (n'exiger AUCUNE
  // assertion de locution sur le porteur, et rendre tout liage de tranche) →
  // REJOUÉE, rouge constaté puis révertie. Rougissent F3, le cas négatif de
  // F4bis, la moitié « aucun nouveau venu » de F5, et F7. Et le balayage passe
  // de 77 à 119 sites sur le même corpus (mesuré le 2026-09-25) : le bruit
  // MAJORITAIRE, celui qui ferait relâcher le garde au premier ticket gêné.
  it('une tranche passée à un découpeur de blocs, sans locution assertée, n’est pas un site', () => {
    expect(
      detecter(FIXTURE_STRUCTUREL),
      `Le détecteur rend un usage STRUCTUREL de la tranche (découpe en blocs), ` +
        `où la ligne de titre est sans effet.`
    ).toEqual([]);
  });
});

describe('F4 (SKILL-145, § Tests 4) — la locution portée par `platir(…)` est vue', () => {
  // ⚠️ Mutation-témoin : retirer `platir` du contrat (vider `PRESENTATEURS`)
  // → REJOUÉE, rouge constaté puis révertie. Rougissent F4 et la réciproque de
  // F5 — des entrées de la liste close deviennent périmées, et le balayage
  // retombe de 77 à 71 sites : six sites RÉELS du corpus ne tiennent qu'à cette
  // forme. C'est celle qu'emploient les familles de ce dépôt : la tranche est
  // liée brute, et c'est `platir(…)` qui la présente à la locution.
  it('`/motif/.test(platir(tranche))` compte comme assertion de locution', () => {
    expect(
      detecter(FIXTURE_PLATIR).map((s) => s.ligne),
      `Le détecteur ne voit pas la locution quand elle est portée par ` +
        `\`platir(…)\` — la forme la plus répandue du dépôt lui échappe.`
    ).toEqual([1]);
  });
});

describe('F4bis (SKILL-145, § Tests 4) — les formes de maison que le premier jet ne voyait pas', () => {
  // ⛔ Ces six cas ne sont pas un supplément de zèle : sans eux, le § Tests 4
  // n'asserte QUE `platir(…)`, et les cinq autres formes ne seraient tenues que
  // par la moitié « aucune entrée périmée » du balayage — laquelle ne nomme
  // aucune forme et ne dirait donc pas LAQUELLE a été perdue. Deux d'entre
  // elles ne sont d'ailleurs tenues par AUCUNE moitié du balayage (voir les
  // témoins de `.match(…)` et de `retraitsNeutralises()` ci-dessous).
  //
  // Chaque cas nomme la forme, son porteur réel dans le corpus, et sa
  // mutation-témoin.

  // ⚠️ Témoin : borner `ecrituresDuPorteur` à `nom` / `nom()` (retirer les
  // arguments) → REJOUÉE, rouge ici et sur la réciproque de F5 ; le balayage
  // retombe de 77 à 55 sites.
  // Porteurs réels : `escalation-wiring-coherence.test.js` (`etape665`,
  // `corps665`, `section66`, `casUsage`, `regimeCross`, `regimeSame`,
  // `blocVerif`), `sdd-gate-coherence.test.js` (`etape61`, `etape62`,
  // `etape64`, `etape66`), `reviewer-spawn-shape-coherence.test.js`,
  // `sdd-reviewer-wiring-coherence.test.js`, `impl-templates-coherence.test.js`.
  it('une enveloppe PARAMÉTRÉE (`(raw) => sectionEntre(raw, …)`) est vue', () => {
    expect(
      detecter(FIXTURE_ENVELOPPE_PARAMETREE).map((s) => s.ligne),
      `Le détecteur ne voit pas l'enveloppe paramétrée — l'idiome le plus ` +
        `répandu du dépôt lui échappe, et la liste close ne déclare alors pas ` +
        `la dette qu'elle prétend déclarer.`
    ).toEqual([1]);
  });

  // ⚠️ Témoin : vider `MATCHEURS_DE_LOCUTION` → REJOUÉE, rouge ici et sur la
  // réciproque de F5 ; le balayage retombe de 77 à 67 sites.
  // Porteurs réels : `sdd-push-wiring-coherence.test.js`,
  // `mature-skill-coherence.test.js`.
  it('`expect(tranche).toContain(…)` compte comme assertion de locution', () => {
    expect(
      detecter(FIXTURE_TO_CONTAIN).map((s) => s.ligne),
      `Le détecteur ne voit pas \`expect(tranche).toContain(…)\` : la forme ` +
        `d'assertion la plus répandue du dépôt n'est pas une « locution » ` +
        `pour lui, et une occurrence neuve écrite ainsi passerait au vert.`
    ).toEqual([1]);
  });

  // ⚠️ Témoin : retirer la branche `.match(…)` de `locutionAssertee` →
  // REJOUÉE, rouge ici. ⛔ Le BALAYAGE reste à 77 sites et F5 reste VERT :
  // aucun site du corpus ne tient à cette seule forme aujourd'hui, parce que
  // le seul qui l'employait — R140.2 de `recap-bandeau-gate-coherence.test.js`
  // — a été mis en conformité.
  // Ce qui redevient faux sans cette branche, c'est le TÉMOIN de F7 : retirer
  // le `corps(…)` de R140.2 rend alors `[]`, et F7 reste vert sur une
  // mutation qui devait le faire rougir. C'est précisément pourquoi ce cas-ci
  // est tenu sur un fixture et non délégué au balayage.
  it('`tranche.match(<motif de prose>)` compte comme assertion de locution', () => {
    expect(
      detecter(FIXTURE_MATCH_LOCUTION).map((s) => s.ligne),
      `Le détecteur ne voit pas \`.match(…)\` sur un motif de PROSE — c'est ` +
        `la forme du site R140.2 de ${RECAP}.`
    ).toEqual([1]);
  });

  // La moitié NÉGATIVE de la précédente, et elle est indispensable : `.match(…)`
  // a DEUX emplois dans ce dépôt, et le § Portée du ticket exclut le second.
  // ⚠️ Témoin : faire de `locutionDeProse` une constante `true` → REJOUÉE,
  // rouge ici ET sur la moitié « aucun nouveau venu » de F5, qui nomme le site
  // structurel devenu un faux positif (le balayage passe de 77 à 78).
  it('`tranche.match(<découpe structurelle>)` n’est PAS un site', () => {
    expect(
      detecter(FIXTURE_MATCH_STRUCTUREL),
      `Le détecteur rend une EXTRACTION structurelle (le premier bloc de code ` +
        `clôturé), où la ligne de titre est sans effet : c'est le bruit que le ` +
        `§ Portée du ticket exclut nommément.`
    ).toEqual([]);
  });

  // ⚠️ Témoin : vider `PRESENTATEURS_SUFFIXES` → REJOUÉE, rouge ici et sur la
  // réciproque de F5 ; le balayage retombe de 77 à 73 sites, et l'entrée
  // `const gate = () => sectionOuEchec(…, 'Étape 4 — Gate de fermeture')` de
  // `mature-skill-coherence.test.js` retombe de 5 occurrences à 4 — le
  // cinquième liage est celui que `gate().replace(/\n/g, ' ')` dissimulait.
  // Autre porteur réel : la forme `…ETAPE_5_5).replace(/\s+/g, ' ')`, qui
  // figure dans la liste close.
  it('un présentateur SUFFIXE (`.replace(…)`) ne rompt pas la chaîne', () => {
    expect(
      detecter(FIXTURE_PRESENTATEUR_SUFFIXE).map((s) => s.ligne),
      `Un \`.replace(…)\` intercalé entre le porteur et l'assertion fait ` +
        `disparaître le site : \`platir\` est gardé nommément, et la SECONDE ` +
        `forme de maison ne l'est pas.`
    ).toEqual([1]);
  });

  // ⚠️ Témoin : rendre `retraitsNeutralises()` toujours vide → REJOUÉE, rouge
  // ici SEULEMENT. ⛔ F5 reste vert des deux côtés, et c'est le fait à retenir :
  // aucun fichier du corpus ne porte aujourd'hui un `corps` neutralisé, donc le
  // balayage ne peut pas tenir ce garde — il ne rougirait qu'APRÈS le faux vert.
  // C'est ce fixture, et lui seul, qui le tient AVANT.
  it('un `corps` qui ne retire RIEN n’exempte pas', () => {
    expect(
      detecter(FIXTURE_CORPS_NEUTRALISE).map((s) => s.ligne),
      `L'exemption se fait sur le NOM \`corps\` : n'importe quel fichier peut ` +
        `écrire \`const corps = (s) => s.trim();\`, envelopper ses liages, et ` +
        `vider la liste close sans retirer un seul titre. Or ce module pose ` +
        `lui-même, pour les DÉCOUPEURS, que le nom ne tranche pas.`
    ).toEqual([2]);
  });
});

// --- Cas 5 à 7 : le balayage du corpus, liste close --------------------------

// Les fichiers balayés : TOUS les `__tests__/*-coherence.test.js`, y compris
// celui-ci. Aucune exemption, aucune liste en dur — une liste en dur se
// périmerait au premier fichier neuf, et c'est précisément le fichier neuf
// qu'on veut voir arriver.
const FICHIERS_BALAYES = fs
  .readdirSync(TESTS_DIR)
  .filter((f) => /-coherence\.test\.js$/.test(f))
  .sort();

function balayer() {
  const sites = [];
  for (const nom of FICHIERS_BALAYES) {
    const src = fs.readFileSync(path.join(TESTS_DIR, nom), 'utf8');
    for (const site of detecter(src)) {
      sites.push({ fichier: `__tests__/${nom}`, ...site });
    }
  }
  return sites;
}

// La LISTE CLOSE : la dette DÉCLARÉE du dépôt au jour de SKILL-145.
//
// ⛔ Elle est CONSTATÉE en jouant le détecteur, jamais recopiée d'une spec.
// Son motif est le même pour toutes ses entrées, et il est écrit une fois :
// ces sites lisent une tranche titre inclus, ils sont ANTÉRIEURS à ce ticket,
// et leur mise en conformité n'est pas de son § Portée (seul
// `recap-bandeau-gate-coherence.test.js` l'est). Ce n'est pas une dette
// masquée : elle est lisible ici, et le garde rougit sur toute occurrence
// NEUVE.
//
// ⚠️ La clé d'une entrée est `(fichier, extrait)` + un COMPTE, jamais un
// numéro de ligne : un numéro se périme au premier voisin livré, et ce dépôt
// a déjà vu trois tickets de suite en faire les frais. Le compte est ce qui
// rend l'ajout d'un site IDENTIQUE dans un même fichier détectable.
//
// ⚠️ Le MOTIF est un CHAMP, pas un commentaire. Le § Hors-scope du ticket
// exige que les sites non corrigés soient « énumérés dans la liste close avec
// leur motif » : une entrée qui n'est PAS de la dette antérieure (un faux
// positif structurel, une exemption d'une autre nature) doit porter le sien,
// et `F6` refuse une entrée sans motif. Sans ce champ, `MOTIF_DETTE` ne serait
// qu'un commentaire déguisé en `const`, que rien ne lirait.
const MOTIF_DETTE =
  'dette antérieure à SKILL-145 — hors § Portée du ticket, qui ne met en ' +
  'conformité que recap-bandeau-gate-coherence.test.js';

/** Le motif d'une entrée : le sien, à défaut la dette antérieure. */
const motifDe = (entree) => entree.motif ?? MOTIF_DETTE;

const SITES_CONNUS = [
  { fichier: "__tests__/desuivi-only-exception-coherence.test.js", occurrences: 1, extrait: "const reglesStrictes = (raw) => sectionEntre(raw, '## Règles strictes', \"## Cas d'usage typique\", SDD_FILE)" },
  { fichier: "__tests__/dispositions-control-coherence.test.js", occurrences: 1, extrait: "const etape66 = (raw) => sectionEntre(raw, '## Étape 6.6 — Registre de revue', '## Étape 6.6.5', SDD_FILE)" },
  { fichier: "__tests__/escalation-tag-position-coherence.test.js", occurrences: 1, extrait: "const corps665 = (raw) => sectionEntre(raw, '## Étape 6.6.5', '## Substitutions déjà résolues', STEPS_ESCALADES)" },
  { fichier: "__tests__/escalation-wiring-coherence.test.js", occurrences: 1, extrait: "const etape665 = (raw) => sectionEntre(raw, '## Étape 6.6.5', '## Étape 6.7', SDD_FILE)" },
  { fichier: "__tests__/escalation-wiring-coherence.test.js", occurrences: 1, extrait: "const corps665 = (raw) => sectionEntre(raw, '## Étape 6.6.5', '## Substitutions déjà résolues', STEPS_ESCALADES)" },
  { fichier: "__tests__/escalation-wiring-coherence.test.js", occurrences: 1, extrait: "const section = extractBetween(raw, '## Étape 6.7', '## Étape 6.8')" },
  { fichier: "__tests__/escalation-wiring-coherence.test.js", occurrences: 1, extrait: "const section66 = extractBetween(raw, '## Étape 6.6 ', '## Étape 6.6.5')" },
  { fichier: "__tests__/escalation-wiring-coherence.test.js", occurrences: 1, extrait: "const section66 = (raw) => sectionEntre(raw, '## Étape 6.6 ', '## Étape 6.6.5', SDD_FILE)" },
  { fichier: "__tests__/escalation-wiring-coherence.test.js", occurrences: 1, extrait: "const casUsage = (raw) => sectionEntre(raw, \"## Cas d'usage typique\", '### Variante cross-repo', SDD_FILE)" },
  { fichier: "__tests__/escalation-wiring-coherence.test.js", occurrences: 1, extrait: "const s = sectionEntre(readSkill(), '## Étape 6.2', '## Étape 6.3', SDD_FILE)" },
  { fichier: "__tests__/escalation-wiring-coherence.test.js", occurrences: 1, extrait: "const regimeCross = (raw) => sectionEntre(corps665(raw), ANCRE_CROSS, ANCRE_SAME, STEPS_ESCALADES)" },
  { fichier: "__tests__/escalation-wiring-coherence.test.js", occurrences: 1, extrait: "const regimeSame = (raw) => sectionEntre(corps665(raw), ANCRE_SAME, ANCRE_VERIF, STEPS_ESCALADES)" },
  { fichier: "__tests__/escalation-wiring-coherence.test.js", occurrences: 1, extrait: "const blocVerif = (raw) => sectionEntre(corps665(raw), ANCRE_VERIF, ANCRE_CONTENU, STEPS_ESCALADES)" },
  { fichier: "__tests__/impl-fix-wiring-coherence.test.js", occurrences: 1, extrait: "const section = sectionEntre(readSkill(), '## Étape 6.5', '## Étape 6.6', SDD_FILE)" },
  { fichier: "__tests__/impl-fix-wiring-coherence.test.js", occurrences: 1, extrait: "const etape66 = () => sectionEntre(readSkill(), '## Étape 6.6 — Registre de revue', '## Étape 6.6.5', SDD_FILE)" },
  { fichier: "__tests__/impl-fix-wiring-coherence.test.js", occurrences: 1, extrait: "const blocCommun = (rel) => { const bloc = extractBetween(read(rel), COMMUN_DEBUT, COMMUN_FIN); expect( bloc, `${rel} : bloc délimité par ${COMMUN_DEBUT} … ${COMMUN_FIN} introuvable ` + `(marqueur man…" },
  { fichier: "__tests__/impl-fix-wiring-coherence.test.js", occurrences: 1, extrait: "const blocTri = (rel) => { const bloc = extractBetween(read(rel), TRI_DEBUT, TRI_FIN); expect( bloc, `${rel} : bloc délimité par ${TRI_DEBUT} … ${TRI_FIN} introuvable ` + `(marqueur manquant, ou les d…" },
  { fichier: "__tests__/impl-templates-coherence.test.js", occurrences: 1, extrait: "const etape65 = (raw) => sectionEntre(raw, '## Étape 6.5', '## Étape 6.6', SDD_FILE)" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 2, extrait: "const args = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Arguments')" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 1, extrait: "const s = sectionOuEchec(lireOuVide(MATURE_FILE), ESCALADES)" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 1, extrait: "const arb = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 3 — Arbitrage')" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 5, extrait: "const gate = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 4 — Gate de fermeture')" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 3, extrait: "const etape6 = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 6 — Poser le triplet')" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 4, extrait: "const s = sectionOuEchec(lireOuVide(MATURE_FILE), 'Récap avant effets de bord')" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 1, extrait: "const s = sectionOuEchec(lireOuVide(MATURE_FILE), titre)" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 1, extrait: "const s = sectionOuEchec(lireOuVide(MATURE_FILE), \"Étape 2 — Escalades d'abord\")" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 1, extrait: "const s = sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 4 — Gate de fermeture')" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 1, extrait: "const s = sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 5 — Maturer')" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 2, extrait: "const s = sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5).replace(/\\s+/g, ' ')" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 2, extrait: "const etape55 = () => sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5)" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 2, extrait: "const s = sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5)" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 1, extrait: "const flat = sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5).replace(/\\s+/g, ' ')" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 5, extrait: "const etape1 = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 1 — Constituer le lot')" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 3, extrait: "const recap = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Récap avant effets de bord')" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 2, extrait: "const etape4 = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 4 — Gate de fermeture')" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 1, extrait: "const etape1 = () => sectionOuEchec(lireOuVide(BACKLOG_FILE), 'Étape 1', BACKLOG_FILE)" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 1, extrait: "const puce = () => extractBulletContaining( sectionOuEchec(lireOuVide(BACKLOG_FILE), 'Étape 1', BACKLOG_FILE), 'Quand choisir `none`' )" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 1, extrait: "const etape5Plat = () => platir(sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5))" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 1, extrait: "const etape55Plat = () => platir(sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5))" },
  { fichier: "__tests__/mature-skill-coherence.test.js", occurrences: 1, extrait: "const section5 = sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5)" },
  { fichier: "__tests__/preflight-contract-bandeau-coherence.test.js", occurrences: 1, extrait: "const tranche = sectionEntre(contenu13, POINT_85.startAnchor, POINT_85.endAnchor, POINT_85.fichier)" },
  { fichier: "__tests__/reviewer-spawn-shape-coherence.test.js", occurrences: 1, extrait: "const extractEtape63 = (raw) => sectionEntre(raw, '## Étape 6.3', '## Étape 6.4', SDD_FILE)" },
  { fichier: "__tests__/sdd-gate-coherence.test.js", occurrences: 1, extrait: "const etape61 = (raw) => sectionEntre(raw, '## Étape 6.1 —', '## Étape 6.2 —', SDD_FILE)" },
  { fichier: "__tests__/sdd-gate-coherence.test.js", occurrences: 1, extrait: "const etape62 = (raw) => sectionEntre(raw, '## Étape 6.2 —', '## Étape 6.3 —', SDD_FILE)" },
  { fichier: "__tests__/sdd-gate-coherence.test.js", occurrences: 1, extrait: "const etape64 = (raw) => sectionEntre(raw, '## Étape 6.4 —', '## Étape 6.4.5 —', SDD_FILE)" },
  { fichier: "__tests__/sdd-gate-coherence.test.js", occurrences: 1, extrait: "const etape66 = (raw) => sectionEntre(raw, '## Étape 6.6 —', '## Étape 6.6.5 —', SDD_FILE)" },
  { fichier: "__tests__/sdd-push-wiring-coherence.test.js", occurrences: 2, extrait: "const section = sectionEntre(raw, '### Étape 4.6', '## Étape 5', SEND_FILE)" },
  { fichier: "__tests__/sdd-reviewer-wiring-coherence.test.js", occurrences: 1, extrait: "const extractEtape63 = (raw) => sectionEntre(raw, '## Étape 6.3', '## Étape 6.4', SDD_FILE)" },
  { fichier: "__tests__/severite-finding-coherence.test.js", occurrences: 1, extrait: "const formatReviewer = (raw) => sectionEntre(raw, '## Format de sortie IMPOSÉ', '## Dépôt du rapport', REVIEWER)" },
  { fichier: "__tests__/severite-finding-coherence.test.js", occurrences: 1, extrait: "const tranche = platir( sectionEntre(read(AGGREGATOR), endroit.debut, endroit.fin, AGGREGATOR) )" },
  { fichier: "__tests__/severite-finding-coherence.test.js", occurrences: 1, extrait: "const divergence = platir( sectionEntre( read(AGGREGATOR), '### Étape 2 — Dédupliquer', '### Étape 3 — La correspondance', AGGREGATOR ) )" },
  { fichier: "__tests__/severite-finding-coherence.test.js", occurrences: 1, extrait: "const etape66 = (raw) => sectionEntre(raw, '## Étape 6.6 — Registre de revue', '## Étape 6.6.5', SDD_FILE)" },
  { fichier: "__tests__/severite-finding-coherence.test.js", occurrences: 1, extrait: "const etape68 = (raw) => sectionEntre(raw, '## Étape 6.8', '## Étape 7', SDD_FILE)" },
  { fichier: "__tests__/sha-final-timing-coherence.test.js", occurrences: 2, extrait: "const sousSection = sectionEntre( raw, \"### Le `<sha_final>` se relève APRÈS le rebase de `/send`, jamais avant\", '---', FILE )" },
];

function agreger(sites) {
  const m = new Map();
  for (const s of sites) {
    const cle = `${s.fichier}\u0000${s.extrait}`;
    m.set(cle, (m.get(cle) ?? 0) + 1);
  }
  return m;
}

describe('F5 (SKILL-145, § Tests 5) — balayage du corpus, liste close', () => {
  // ⚠️ Mutation-témoin : introduire, dans un fichier balayé, une assertion de
  // locution sur une tranche à titre → REJOUÉE, rouge constaté puis révertie.
  // Jouée en tête de `commands-shape-coherence.test.js`, le rouge nomme bien le
  // fichier ET la ligne :
  // `__tests__/commands-shape-coherence.test.js:1 : const temoinSkill145 = …`.
  //
  // ⛔ Le choix du fichier n'est PAS « un fichier qui ne porte aucune entrée » :
  // aucune entrée ne veut pas dire aucun site — la première version de ce
  // commentaire nommait `sdd-gate-coherence.test.js` à ce titre, alors que ce
  // fichier en porte quatre, invisibles au détecteur d'alors. Le critère est
  // que le site introduit soit NEUF, c'est-à-dire que son extrait ne figure
  // dans la liste close ni sous ce fichier ni avec ce compte : un
  // `const temoinSkill145 = …` n'y figure sous aucun fichier.
  it('aucun site de tranche à titre en dehors de la liste close', () => {
    const observes = balayer();
    const connus = agreger(
      SITES_CONNUS.flatMap((e) =>
        Array.from({ length: e.occurrences }, () => ({
          fichier: e.fichier,
          extrait: e.extrait,
        }))
      )
    );
    // ⛔ Le SURPLUS, pas toutes les occurrences de la clé. Un filtre
    // `vus > connus` appliqué à chaque occurrence en listerait CINQ quand la
    // liste close en déclare quatre et qu'une cinquième arrive — et dirait des
    // quatre premières, à tort, qu'elles « ne figurent pas dans la liste
    // close ». Le lecteur devrait alors retrouver le nouveau à la main, sur un
    // message qui lui a menti sur les autres.
    const restant = new Map(connus);
    const nouveaux = [];
    for (const s of observes) {
      const cle = `${s.fichier}\u0000${s.extrait}`;
      const budget = restant.get(cle) ?? 0;
      if (budget > 0) restant.set(cle, budget - 1);
      else nouveaux.push(s);
    }
    expect(
      nouveaux.map((s) => `${s.fichier}:${s.ligne} : ${s.extrait}`),
      `Ces sites assertent une locution sur une tranche dont la ligne de ` +
        `titre n'a pas été retirée, et EXCÈDENT ce que la liste close déclare ` +
        `pour leur clé (fichier, extrait) — soit l'extrait n'y figure pas, ` +
        `soit son \`occurrences\` est dépassé. Un titre comme ` +
        `\`## Étape 4 — Gate de fermeture\` satisfait À LUI SEUL une assertion ` +
        `\`/gate/i\` : le garde est VERT et ne garde rien, et sa ` +
        `mutation-témoin rougit sans rien prouver. Passer la tranche par ` +
        `\`corps(…)\`, ou la ré-ancrer sur une tranche plus étroite.`
    ).toEqual([]);
  });

  // La réciproque : une entrée de la liste close qui ne correspond plus à
  // aucun site observé est une entrée PÉRIMÉE. Sans ce cas, la liste ne ferait
  // que grossir, et le jour où un fichier serait mis en conformité, rien
  // n'obligerait à la retailler — elle couvrirait alors des sites à venir.
  //
  // ⚠️ Mutation-témoin : tout rétrécissement du détecteur. REJOUÉE deux fois —
  // détecteur aveugle (F1) et retrait de `platir` du contrat (F4) —, rouge
  // constaté les deux fois puis réverti.
  it('aucune entrée périmée dans la liste close', () => {
    const vus = agreger(balayer());
    const perimees = [];
    for (const e of SITES_CONNUS) {
      const cle = `${e.fichier}\u0000${e.extrait}`;
      const observe = vus.get(cle) ?? 0;
      if (observe < e.occurrences) {
        perimees.push(
          `${e.fichier} : ${e.extrait} (close ${e.occurrences}, vu ${observe}) ` +
            `[motif : ${motifDe(e)}]`
        );
      }
    }
    expect(
      perimees,
      `Ces entrées de la liste close ne correspondent plus au corpus : une ` +
        `liste close qui ne se retaille pas couvre les sites de demain.`
    ).toEqual([]);
  });
});

describe('F6 (SKILL-145, § Tests 6) — la liste close n’est pas vide', () => {
  // ⛔ Garde ANTI-DÉCOR du balayage. Le § Symptôme du ticket mesure une
  // exposition NON NULLE sur le seul `recap-bandeau-gate-coherence.test.js`
  // (28 tranches lues directement contre 7 par `corps()` AVANT ce ticket), et
  // le corpus en porte bien d'autres. Une liste close VIDE ne signalerait donc
  // pas un dépôt conforme, mais un détecteur qui ne voit rien — et F1 ne
  // l'attraperait pas si le fixture venait lui aussi à se vider.
  //
  // ⚠️ Mutation-témoin : vider `SITES_CONNUS` → REJOUÉE, rouge constaté puis
  // révertie. Rougissent F6 et F5 (les 77 sites deviennent des nouveaux venus).
  it('le détecteur voit une dette réelle sur le corpus', () => {
    expect(
      SITES_CONNUS.length,
      `La liste close est VIDE. Deux lectures, une seule est un dépôt ` +
        `conforme, et ce n'est pas celle-là : le détecteur ne voit plus rien. ` +
        `Si le corpus était réellement devenu conforme partout, c'est ce cas ` +
        `qui doit être réécrit, en le disant.`
    ).toBeGreaterThan(0);
  });

  // Le § Hors-scope du ticket exige que les sites non corrigés soient
  // « énumérés dans la liste close AVEC LEUR MOTIF ». Sans ce cas, une entrée
  // pourrait être ajoutée pour une raison qui n'est PAS la dette antérieure
  // (un faux positif structurel, par exemple) sans que rien ne l'oblige à le
  // dire — et `MOTIF_DETTE` ne serait qu'un commentaire déguisé en `const`.
  //
  // ⚠️ Mutation-témoin : poser `motif: ''` sur une entrée → rouge.
  it('chaque entrée porte un motif', () => {
    expect(
      SITES_CONNUS.filter((e) => !motifDe(e).trim()).map((e) => e.extrait),
      `Ces entrées de la liste close n'ont aucun motif. Une entrée sans motif ` +
        `est une exemption sans raison lisible : le § Hors-scope de SKILL-145 ` +
        `exige que la dette soit DÉCLARÉE, pas seulement tolérée.`
    ).toEqual([]);
  });
});

describe('F7 (SKILL-145, § Tests 7) — `recap-bandeau-gate-coherence.test.js` est mis en conformité', () => {
  // C'est l'assertion qui tient l'item 2 du § Portée du ticket. Le fichier qui
  // ÉCRIT la règle (le commentaire de `corps()`) ne la suivait que sur 7 de ses
  // 35 lectures de tranche. ⚠️ Ce n'est pas le fichier le moins conforme du
  // corpus — la liste close ci-dessus en porte un qui n'appelle jamais
  // `corps()` —, c'est celui dont l'écart règle écrite / règle suivie était le
  // plus criant, et le seul que le § Portée du ticket met en conformité.
  //
  // ⚠️ Mutation-témoin : rétablir dans ce fichier un `sectionOuEchec(…)` lié à
  // une variable puis asserté par une locution, sans `corps(…)` → REJOUÉE
  // (retrait du `corps(…)` du site § Étape 3), rouge constaté puis révertie.
  // Rougissent F7 ET F5, ce dernier en nommant le fichier et la ligne.
  //
  // ⚠️ REJOUÉE AUSSI sur le site R140.2 — `platir(corps(sectionOuEchec(…)))`
  // suivi d'un `plat.match(/(\S+) signaux l['’]arment/i)`. Ce témoin-là était
  // FAUX tant que `locutionAssertee` ne connaissait que `.test(…)` et
  // `.includes(…)` : retirer le `corps(…)` laissait F7 VERT. Il est désormais
  // rouge (un site, l. 1768), et c'est ce qui rend la promesse « toute
  // occurrence neuve rougit » vraie pour la forme `.match(…)`.
  //
  // ⚠️ REJOUÉE AUSSI sur la DÉFINITION de `corps` — `(s) => s.trim()` à la
  // place du retrait réel : 19 sites apparaissent dans ce fichier. C'est le
  // témoin de `retraitsNeutralises()` : sans lui, n'importe quel fichier
  // s'exempterait en écrivant un `corps` qui ne retire rien.
  it('le détecteur ne rend aucun site sur ce fichier', () => {
    const src = fs.readFileSync(
      path.join(TESTS_DIR, 'recap-bandeau-gate-coherence.test.js'),
      'utf8'
    );
    expect(
      detecter(src).map((s) => `${s.ligne} : ${s.extrait}`),
      `${RECAP} porte encore des assertions de locution sur une tranche à ` +
        `titre. C'est le fichier qui écrit la règle en tête de \`corps()\` : ` +
        `s'il ne la suit pas, elle reste une septième prose.`
    ).toEqual([]);
  });

  it('il ne figure pas non plus dans la liste close', () => {
    expect(
      SITES_CONNUS.filter((e) => e.fichier === RECAP),
      `${RECAP} est EXEMPTÉ par la liste close au lieu d'être mis en ` +
        `conformité — l'item 2 du § Portée de SKILL-145 n'est pas livré.`
    ).toEqual([]);
  });
});
