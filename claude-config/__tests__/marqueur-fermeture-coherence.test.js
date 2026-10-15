// Cohérence du MARQUEUR DE FERMETURE d'escalade — le format de ligne que le
// verbe `escalations close` du bundle `tools/backlog/backlog.mjs` insère dans
// une spec, et que la sonde d'origine/profondeur de `commands/mature.md`
// (§ Étape 1) lit pour construire le graphe porteur → traitant.
//
// Ce fichier est nommé d'après son SUJET (le marqueur de fermeture), jamais
// d'après le ticket qui le crée — SKILL-140, specs/skill-140.md, § Tests 31 à
// 35. Le prochain ticket qui touchera ce format écrira ici.
//
// ⛔ Pourquoi un verrou EXÉCUTABLE et non textuel (D6 de specs/skill-140.md).
// Le bundle porte DEUX littéraux distincts pour ce format :
//   - le LECTEUR, `CLOSURE_RE`, écrit en clair dans le bundle ;
//   - l'ÉCRIVAIN, le gabarit passé à `insertClosureMarker`, dont les lettres
//     accentuées sont échappées par le bundler (`\xE9`) et qui est donc
//     INVISIBLE à toute recherche textuelle portant sur la forme accentuée.
// Un test qui n'ancrerait que `CLOSURE_RE` se tromperait de cible : la sonde
// lit ce que le CLI ÉCRIT. D'où la fixture ci-dessous — un projet backlog
// minimal monté dans un dossier temporaire, sur lequel le bundle commité est
// réellement lancé, dont on relit la ligne produite.
//
// ⛔ Ce fichier ne s'auto-valide pas : la ligne attendue n'est écrite en dur
// NULLE PART ici (§ Tests 35, et son assertion dédiée plus bas). Elle est
// toujours celle que le bundle vient de produire, et le motif qu'on lui oppose
// est toujours celui qu'on vient de lire dans `commands/mature.md`.
//
// Chaque `it()` nomme sa mutation-témoin en commentaire.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { describe, it, expect } from 'vitest';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.join(__dirname, '..');

const MATURE_FILE = 'commands/mature.md';
const BUNDLE_FILE = 'tools/backlog/backlog.mjs';

// Ids de FIXTURE, jamais des ids réels du dépôt : le porteur de l'escalade et
// le ticket qui la traite. Ils ne vivent que dans le dossier temporaire.
const PORTEUR = 'FIXT-01';
const TRAITANT = 'FIXT-02';
const DATE_FIXTURE = '2026-01-02';

function lire(rel) {
  const abs = path.join(REPO_ROOT, rel);
  if (!fs.existsSync(abs)) return null;
  return fs.readFileSync(abs, 'utf8').replace(/\r\n/g, '\n');
}

// --- Le motif, LU dans le skill (jamais recopié ici) ------------------------
//
// La sonde du § Étape 1 déclare son motif sous la forme d'un LITTÉRAL de
// regex (`const re = /…/;`) — délibérément, et pas d'une chaîne passée à
// `new RegExp` : la commande est recopiée à travers un shell, qui mange les
// antislashs d'une chaîne doublement échappée. On relit donc ce littéral, on y
// substitue le placeholder `<TICKET-ID>`, et on recompose le motif RÉEL.
const TOKEN_TICKET = '<TICKET-ID>';

function ligneDuMotif() {
  const raw = lire(MATURE_FILE);
  expect(raw, `${MATURE_FILE} est absent — ce fichier n'a RIEN vérifié.`).not.toBeNull();
  // ⛔ Toutes les lignes, puis UNICITÉ — jamais `find()`, qui prendrait la
  // première en silence. Un bloc `node -e` ajouté plus haut dans le skill (§
  // Arguments, § Pré-requis…) et déclarant son propre `const re = /…/`
  // déplacerait la cible sans faire rougir quoi que ce soit : MF2, MF3 et MF4
  // compareraient la ligne réelle du bundle à un motif étranger, et la garde D6
  // — dont ce fichier est l'unique porteur — deviendrait inopérante en
  // continuant d'annoncer qu'elle oppose « le motif de la sonde ». Même garde
  // que `blocSonde()` de `mature-skill-coherence.test.js`.
  const lignes = raw.split('\n').filter((l) => /^\s*const re\s*=\s*\//.test(l));
  expect(
    lignes.length,
    `${MATURE_FILE} : ${lignes.length} ligne(s) \`const re = /…/\`, UNE attendue ` +
      `(trouvé : ${JSON.stringify(lignes)}). À zéro, la sonde du § Étape 1 ne ` +
      `déclare plus son motif sous forme de littéral de regex et ce fichier n'a ` +
      `plus rien à opposer à la ligne que le bundle produit. À deux ou plus, ` +
      `rien ne dit laquelle est la sonde (D6).`
  ).toBe(1);
  return lignes[0];
}

function motifDeLaSonde(idTraitant) {
  const m = /^\s*const re\s*=\s*\/(.+)\/;?\s*$/.exec(ligneDuMotif());
  expect(
    m,
    `${MATURE_FILE} : la ligne du motif de la sonde n'est pas un littéral de ` +
      `regex exploitable — trouvé : ${JSON.stringify(ligneDuMotif())}.`
  ).not.toBeNull();
  const source = m[1].split(TOKEN_TICKET).join(idTraitant);
  expect(
    source.includes(idTraitant),
    `${MATURE_FILE} : le motif de la sonde ne porte pas le placeholder ` +
      `${TOKEN_TICKET} — il ne se paramètre donc pas par l'id du ticket, et ce ` +
      `test opposerait un motif figé à la ligne réelle.`
  ).toBe(true);
  return new RegExp(source);
}

// --- La fixture : un projet backlog minimal, monté puis détruit -------------

function specFixture() {
  return [
    '---',
    `id: ${PORTEUR}`,
    'title: fixture de marqueur de fermeture',
    'type: ticket',
    'status: merged',
    'priority: should',
    '---',
    '',
    `# ${PORTEUR}`,
    '',
    '## Escalades (D10)',
    '',
    '### E1 (finding 1) — une escalade ouverte, pour que le verbe ait une cible',
    '',
    'Corps de l’entrée.',
    '',
  ].join('\n');
}

function monterFixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'marqueur-fermeture-'));
  fs.mkdirSync(path.join(dir, 'specs'));
  fs.writeFileSync(path.join(dir, 'backlog.json'), '{"tickets":[]}\n', 'utf8');
  fs.writeFileSync(path.join(dir, 'specs', 'fixt-01.md'), specFixture(), 'utf8');
  return dir;
}

function detruireFixture(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}

// Le dossier de la DERNIÈRE fixture montée par `ligneProduite`, conservé après
// coup pour que MF5 puisse constater sa destruction. ⛔ C'est la seule façon
// d'opposer une assertion au `finally` ci-dessous : un cas qui monterait sa
// propre fixture et la détruirait lui-même testerait `detruireFixture`, jamais
// le fait que `ligneProduite` la détruise.
let dernierDirFixture = null;

/**
 * Lance RÉELLEMENT le bundle commité sur la fixture et rend la ligne qu'il a
 * insérée sous le titre de l'escalade. `regime` vaut `'par'` (nominal, `--by`)
 * ou `'sur-place'` (`--on-site`).
 */
function ligneProduite(regime) {
  const dir = monterFixture();
  dernierDirFixture = dir;
  try {
    const bundle = path.join(REPO_ROOT, BUNDLE_FILE);
    expect(
      fs.existsSync(bundle),
      `${BUNDLE_FILE} est absent — la garde de dérive D6 ne vérifie RIEN.`
    ).toBe(true);
    const args = [bundle, 'escalations', 'close', PORTEUR];
    if (regime === 'sur-place') args.push('--on-site');
    else args.push('--by', TRAITANT);
    args.push('--date', DATE_FIXTURE);
    const res = spawnSync(process.execPath, args, {
      cwd: dir,
      encoding: 'utf8',
    });
    expect(
      res.status,
      `\`escalations close\` (régime ${regime}) a échoué sur la fixture ` +
        `(code ${res.status}) :\nstdout: ${res.stdout}\nstderr: ${res.stderr}`
    ).toBe(0);
    const lignes = fs
      .readFileSync(path.join(dir, 'specs', 'fixt-01.md'), 'utf8')
      .split(/\r?\n/);
    const iTitre = lignes.findIndex((l) => l.startsWith('### E1 '));
    expect(
      iTitre,
      `La fixture ne porte plus son titre d'escalade — le verbe n'avait pas de cible.`
    ).toBeGreaterThan(-1);
    const inseree = lignes[iTitre + 1];
    expect(
      inseree,
      `Aucune ligne n'a été insérée sous le titre de l'escalade : le verbe a ` +
        `rendu 0 sans écrire son marqueur.`
    ).toBeTruthy();
    return inseree;
  } finally {
    detruireFixture(dir);
  }
}

describe('MF1 (SKILL-140, § Tests 31) — le marqueur est obtenu en EXÉCUTANT le bundle commité', () => {
  // ⚠️ Mutation-témoin : altérer le gabarit d'ÉCRITURE dans le bundle (celui
  // que `closeEscalation` passe à `insertClosureMarker`) → rouge ici et sur
  // MF2. C'est l'arête que l'extraction textuelle de `CLOSURE_RE` NE ferme
  // PAS : ce littéral-là est échappé par le bundler et survivrait intact à un
  // renommage de l'écrivain.
  it(`\`escalations close --by\` insère une ligne sous le titre de l'escalade`, () => {
    const ligne = ligneProduite('par');
    expect(
      ligne.includes(TRAITANT),
      `La ligne insérée par le bundle ne nomme pas le ticket traitant passé en ` +
        `\`--by\` (trouvé : ${JSON.stringify(ligne)}) — la sonde du § Étape 1 ne ` +
        `pourrait jamais reconstruire le graphe porteur → traitant.`
    ).toBe(true);
    expect(
      ligne.includes(DATE_FIXTURE),
      `La ligne insérée ne porte pas la date passée en \`--date\` ` +
        `(trouvé : ${JSON.stringify(ligne)}) — or le motif de la sonde l'exige.`
    ).toBe(true);
  });
});

describe('MF2 (SKILL-140, § Tests 32) — le motif de commands/mature.md ACCEPTE cette ligne réelle', () => {
  // ⚠️ Mutation-témoin : changer « Traitée » en « Traité » dans le motif du
  // skill → rouge.
  it(`le motif de la sonde du § Étape 1 accepte la ligne que le bundle vient d'écrire`, () => {
    const ligne = ligneProduite('par');
    const motif = motifDeLaSonde(TRAITANT);
    expect(
      motif.test(ligne),
      `${MATURE_FILE} § Étape 1 : le motif de la sonde (${motif}) REJETTE la ` +
        `ligne que \`escalations close\` vient réellement d'écrire ` +
        `(${JSON.stringify(ligne)}). Les deux gardes de SKILL-140 sont éteintes : ` +
        `la sonde ne trouverait plus aucun porteur, et l'origine de tout ticket ` +
        `serait « ordinaire ».`
    ).toBe(true);
  });
});

describe('MF3 (SKILL-140, § Tests 33) — le motif REJETTE une occurrence en PROSE', () => {
  // C'est la seule assertion qui prouve l'ANCRAGE : la même chaîne, précédée
  // de texte sur la ligne, ne doit pas compter pour un marqueur.
  //
  // ⚠️ Mutation-témoin : désancrer le motif du skill (retirer `^`) → rouge.
  it(`la même chaîne précédée de texte sur la ligne n'est PAS acceptée`, () => {
    const ligne = ligneProduite('par');
    const motif = motifDeLaSonde(TRAITANT);
    const enProse = `Exemple cité dans la prose : ${ligne}`;
    expect(
      motif.test(enProse),
      `${MATURE_FILE} § Étape 1 : le motif de la sonde ACCEPTE une citation en ` +
        `prose (${JSON.stringify(enProse)}). Toute spec qui cite un marqueur — ` +
        `celle de SKILL-140 en cite un — deviendrait un faux porteur, et la ` +
        `profondeur mesurée serait fausse pour tout le dépôt.`
    ).toBe(false);
  });
});

describe('MF4 (SKILL-140, § Tests 34) — le régime `--on-site` ne produit PAS de traitant', () => {
  // ⚠️ Mutation-témoin : élargir le motif du skill au régime sur place → rouge.
  it(`la ligne produite par \`--on-site\` n'est pas acceptée par le motif de la sonde`, () => {
    const ligne = ligneProduite('sur-place');
    expect(
      ligne.includes(DATE_FIXTURE),
      `Le régime sur place n'a rien écrit d'exploitable (trouvé : ` +
        `${JSON.stringify(ligne)}) — ce cas ne prouverait rien.`
    ).toBe(true);
    const motif = motifDeLaSonde(TRAITANT);
    expect(
      motif.test(ligne),
      `${MATURE_FILE} § Étape 1 : le motif de la sonde accepte la ligne du ` +
        `régime SUR PLACE (${JSON.stringify(ligne)}). Une escalade traitée sur ` +
        `place n'ouvre AUCUN ticket traitant (§ Étape 4) : la compter ` +
        `fabriquerait un maillon de cascade qui n'existe pas.`
    ).toBe(false);
  });
});

describe('MF5 (SKILL-140, § Tests 35) — ce fichier ne s’auto-valide pas', () => {
  // Construit par CONCATÉNATION, comme `NOM_SKILL_CADUC` de
  // `mature-skill-coherence.test.js` : la forme recherchée n'apparaît ainsi
  // JAMAIS comme sous-chaîne contiguë dans ce fichier, et l'assertion ne peut
  // pas se satisfaire d'elle-même.
  //
  // ⚠️ Mutation-témoin : remplacer l'exécution du bundle par la ligne attendue
  // écrite en dur ici → rouge. Sans cette assertion, ce fichier resterait vert
  // après un renommage côté écrivain du bundle, et la garde D6 serait perdue
  // en silence — exactement le mode d'échec qu'elle existe pour fermer.
  it(`la forme attendue n'est écrite en dur nulle part dans ce fichier`, () => {
    const source = fs.readFileSync(__filename, 'utf8');
    const forme = ['→ Trait', 'ée par '].join('');
    expect(
      source.includes(forme),
      `Ce fichier écrit la forme attendue du marqueur EN DUR. Elle doit ` +
        `toujours venir de deux sources vivantes : le bundle qu'on exécute, et ` +
        `le motif qu'on lit dans ${MATURE_FILE}. Écrite ici, elle rendrait ce ` +
        `fichier vert alors même que le bundle et le skill auraient divergé.`
    ).toBe(false);
  });

  // ⚠️ Mutation-témoin : retirer le `finally { detruireFixture(dir) }` de
  // `ligneProduite` → rouge. C'est `ligneProduite` qu'on exerce ici, jamais
  // `detruireFixture` : un cas qui monterait sa propre fixture et la
  // détruirait lui-même resterait VERT après cette mutation, et chaque run
  // laisserait quatre projets backlog complets dans le dossier temporaire —
  // une mutation-témoin périmée est pire qu'absente.
  it(`la fixture montée par \`ligneProduite\` est détruite en fin d'appel`, () => {
    dernierDirFixture = null;
    ligneProduite('par');
    expect(
      dernierDirFixture,
      `\`ligneProduite\` n'a enregistré aucun dossier de fixture — ce cas ne ` +
        `constate rien, et la mutation qu'il nomme le laisserait vert.`
    ).toBeTruthy();
    expect(
      fs.existsSync(dernierDirFixture),
      `La fixture ${dernierDirFixture} survit à l'appel de \`ligneProduite\` — ` +
        `son \`finally { detruireFixture(dir) }\` ne s'exécute plus, et chaque ` +
        `run laisse un projet backlog complet derrière lui par appel.`
    ).toBe(false);
  });
});
