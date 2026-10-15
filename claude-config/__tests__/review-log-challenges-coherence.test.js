// SKILL-151 — lecture a posteriori du dosage de challenge de l'Étape 5.5 de
// `/mature` (`tools/review-log/challenges.mjs`, specs/skill-151.md).
//
// Fixtures SYNTHÉTIQUES, racine temporaire injectée — jamais `~/sdd-metrics`
// réel (même discipline que `__tests__/review-log-write-coherence.test.js`).
//
// ⚠️ Convention : chaque `it()` porte en commentaire la mutation qui doit la
// faire rougir.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it, expect } from 'vitest';
import {
  parseArgs,
  buildSpawnRecord,
  buildOutcomeRecord,
  challengeRecordPath,
  readRecords,
  summarize,
  main,
  SCHEMA_VERSION,
} from '../tools/review-log/challenges.mjs';

const tmpDirs = [];
afterEach(() => {
  for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

function makeMetricsRoot({ git = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill151-metrics-'));
  tmpDirs.push(dir);
  if (git) fs.mkdirSync(path.join(dir, '.git'));
  return dir;
}

// ---------------------------------------------------------------------------
describe('SKILL-151 — parseArgs (spawn)', () => {
  const HAPPY = [
    'spawn',
    '--date', '2026-09-25',
    '--repo', '/tmp/repo',
    '--mode', 'same-repo',
    '--lot', 'SKILL-151',
    '--case', '2',
    '--challengers', '2',
    '--lens', 'archi',
    '--lens', 'sceptique',
  ];

  it('happy path -> ok, tous les champs lus', () => {
    const r = parseArgs(HAPPY);
    expect(r.ok).toBe(true);
    expect(r.verb).toBe('spawn');
    expect(r.args).toEqual({
      date: '2026-09-25',
      repo: '/tmp/repo',
      mode: 'same-repo',
      lot: ['SKILL-151'],
      case: 2,
      challengers: 2,
      lenses: ['archi', 'sceptique'],
      floor: false,
    });
  });

  // ⚠️ Mutation : accepter un flag inconnu → rougit.
  it('drapeau inconnu -> refus', () => {
    const r = parseArgs([...HAPPY, '--bogus', 'x']);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/inconnu/);
  });

  // ⚠️ Mutation : ne pas vérifier la fin d'argv sur un flag valué -> avale en silence.
  it('drapeau valué sans valeur (fin de ligne) -> refus', () => {
    const r = parseArgs(['spawn', '--date']);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/valeur/);
  });

  // ⚠️ Mutation : ignorer un token positionnel superflu -> avale en silence.
  it('positionnel superflu -> refus', () => {
    const r = parseArgs([...HAPPY, 'extra']);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/positionnel/);
  });

  it('drapeau requis absent (--date) -> refus', () => {
    const argv = HAPPY.filter((_, i) => !(HAPPY[i - 1] === '--date' || HAPPY[i] === '--date'));
    const r = parseArgs(argv);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/requis/);
  });

  for (const c of ['0', '1', '2', '3']) {
    it(`--case ${c} accepté`, () => {
      const argv = HAPPY.map((tok, i) =>
        HAPPY[i - 1] === '--case' ? c : tok
      );
      // recalcule --lens pour respecter --challengers si besoin (reste à 2 ici)
      const r = parseArgs(argv);
      expect(r.ok, r.error).toBe(true);
    });
  }

  it('--date mal formée -> refus', () => {
    const argv = HAPPY.map((tok, i) => (HAPPY[i - 1] === '--date' ? '25-09-2026' : tok));
    const r = parseArgs(argv);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/AAAA-MM-JJ/);
  });

  it('--mode hors énuméré -> refus', () => {
    const argv = HAPPY.map((tok, i) => (HAPPY[i - 1] === '--mode' ? 'bogus-repo' : tok));
    const r = parseArgs(argv);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/mode/);
  });

  it('--case hors 0..3 -> refus', () => {
    const argv = HAPPY.map((tok, i) => (HAPPY[i - 1] === '--case' ? '4' : tok));
    const r = parseArgs(argv);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/case/);
  });

  it('--challengers négatif -> refus', () => {
    const argv = HAPPY.map((tok, i) => (HAPPY[i - 1] === '--challengers' ? '-1' : tok));
    const r = parseArgs(argv);
    expect(r.ok).toBe(false);
  });

  it('--challengers non entier -> refus', () => {
    const argv = HAPPY.map((tok, i) => (HAPPY[i - 1] === '--challengers' ? '1.5' : tok));
    const r = parseArgs(argv);
    expect(r.ok).toBe(false);
  });

  // ⚠️ Mutation : ne pas contrôler nb(--lens) == --challengers -> rougit.
  it('nombre de --lens ≠ --challengers -> refus', () => {
    const argv = [
      'spawn', '--date', '2026-09-25', '--repo', '/tmp/repo', '--mode', 'same-repo',
      '--lot', 'SKILL-151', '--case', '2', '--challengers', '2', '--lens', 'archi',
    ];
    const r = parseArgs(argv);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/lens/);
  });

  it('--floor avec --case ≠ 1 -> refus', () => {
    const argv = [...HAPPY, '--floor'];
    const r = parseArgs(argv);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/floor/);
  });

  it('--floor --case 1 accepté', () => {
    const argv = [
      'spawn', '--date', '2026-09-25', '--repo', '/tmp/repo', '--mode', 'same-repo',
      '--lot', 'SKILL-151', '--case', '1', '--challengers', '1', '--lens', 'archi+sceptique',
      '--floor',
    ];
    const r = parseArgs(argv);
    expect(r.ok, r.error).toBe(true);
    expect(r.args.floor).toBe(true);
  });

  // Finding 5 (revue) : `--lens --floor` avalait `--floor` comme valeur de
  // `--lens` au lieu de le refuser (le refus ne se déclenchait qu'en fin de
  // ligne). Idem pour `--date --repo …`.
  it('--lens suivi d’un autre drapeau (jamais une valeur) -> refus', () => {
    const argv = [
      'spawn', '--date', '2026-09-25', '--repo', '/tmp/repo', '--mode', 'same-repo',
      '--lot', 'SKILL-151', '--case', '1', '--challengers', '1', '--lens', '--floor',
    ];
    const r = parseArgs(argv);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/lens/);
  });

  it('--date suivi d’un autre drapeau (jamais une valeur) -> refus', () => {
    const argv = ['spawn', '--date', '--repo', '/tmp/repo'];
    const r = parseArgs(argv);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/valeur/);
  });

  it('--lot vide -> refus', () => {
    const argv = HAPPY.map((tok, i) => (HAPPY[i - 1] === '--lot' ? '' : tok));
    const r = parseArgs(argv);
    expect(r.ok).toBe(false);
  });

  it('--lot à id vide (virgule finale) -> refus', () => {
    const argv = HAPPY.map((tok, i) => (HAPPY[i - 1] === '--lot' ? 'SKILL-151,' : tok));
    const r = parseArgs(argv);
    expect(r.ok).toBe(false);
  });

  // Écart posé/prescrit accepté (D3) : cas 2 mais 1 seul challenger réellement lancé.
  it('--case 2 --challengers 1 --lens archi -> accepté (écart posé/prescrit)', () => {
    const argv = [
      'spawn', '--date', '2026-09-25', '--repo', '/tmp/repo', '--mode', 'same-repo',
      '--lot', 'SKILL-151', '--case', '2', '--challengers', '1', '--lens', 'archi',
    ];
    const r = parseArgs(argv);
    expect(r.ok, r.error).toBe(true);
    expect(r.args.case).toBe(2);
    expect(r.args.challengers).toBe(1);
  });
});

describe('SKILL-151 — parseArgs (outcome)', () => {
  const HAPPY = ['outcome', '--date', '2026-09-25', '--lot', 'SKILL-151', '--revised', '2', '--defended', '1'];

  it('happy path -> ok', () => {
    const r = parseArgs(HAPPY);
    expect(r.ok, r.error).toBe(true);
    expect(r.args).toEqual({ date: '2026-09-25', lot: ['SKILL-151'], revised: 2, defended: 1 });
  });

  it('drapeau inconnu -> refus', () => {
    expect(parseArgs([...HAPPY, '--bogus', 'x']).ok).toBe(false);
  });

  it('drapeau valué sans valeur -> refus', () => {
    expect(parseArgs(['outcome', '--date']).ok).toBe(false);
  });

  it('positionnel superflu -> refus', () => {
    expect(parseArgs([...HAPPY, 'extra']).ok).toBe(false);
  });

  // ⚠️ Mutation : rendre --revised ou --defended optionnel -> rougit.
  it('--revised absent -> refus', () => {
    const argv = ['outcome', '--date', '2026-09-25', '--lot', 'SKILL-151', '--defended', '1'];
    const r = parseArgs(argv);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/revised/);
  });

  it('--defended absent -> refus', () => {
    const argv = ['outcome', '--date', '2026-09-25', '--lot', 'SKILL-151', '--revised', '2'];
    const r = parseArgs(argv);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/defended/);
  });
});

describe('SKILL-151 — parseArgs (summary)', () => {
  it('happy path sans --since -> ok', () => {
    const r = parseArgs(['summary']);
    expect(r.ok, r.error).toBe(true);
    expect(r.args.since).toBeNull();
  });

  it('--since bien formé -> ok', () => {
    const r = parseArgs(['summary', '--since', '2026-09-01']);
    expect(r.ok, r.error).toBe(true);
    expect(r.args.since).toBe('2026-09-01');
  });

  // ⚠️ Mutation : ne pas valider le format de --since -> rougit.
  it('--since mal formé -> refus', () => {
    const r = parseArgs(['summary', '--since', '01-09-2026']);
    expect(r.ok).toBe(false);
  });

  it('drapeau inconnu -> refus', () => {
    expect(parseArgs(['summary', '--bogus']).ok).toBe(false);
  });

  // Finding 8 (revue) : § Tests exige, pour CHAQUE verbe, drapeau valué sans
  // valeur ET positionnel superflu — ce bloc `summary` n'en portait ni l'un
  // ni l'autre.
  it('--since valué sans valeur (fin de ligne) -> refus', () => {
    const r = parseArgs(['summary', '--since']);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/valeur/);
  });

  it('positionnel superflu -> refus', () => {
    const r = parseArgs(['summary', 'extra']);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/positionnel/);
  });

  // Finding 5 (revue) : `--since` suivi d'un autre drapeau ne doit pas être
  // avalé comme valeur.
  it('--since suivi d’un autre drapeau (jamais une valeur) -> refus', () => {
    const r = parseArgs(['summary', '--since', '--bogus']);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/valeur/);
  });
});

describe('SKILL-151 — parseArgs (verbe)', () => {
  it('verbe absent -> refus', () => {
    expect(parseArgs([]).ok).toBe(false);
  });

  it('verbe inconnu -> refus', () => {
    expect(parseArgs(['bogus']).ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-151 — buildSpawnRecord', () => {
  it('tous les champs, lotSize, deviation 0 (posé == prescrit)', () => {
    const record = buildSpawnRecord(
      {
        date: '2026-09-25',
        repo: '/tmp/repo',
        mode: 'same-repo',
        lot: ['SKILL-151'],
        case: 3,
        challengers: 3,
        lenses: ['archi', 'sceptique', 'découpage/séquencement'],
        floor: false,
      },
      { now: '2026-09-25T10:00:00.000Z' }
    );
    expect(record).toEqual({
      schema: SCHEMA_VERSION,
      kind: 'spawn',
      date: '2026-09-25',
      writtenAt: '2026-09-25T10:00:00.000Z',
      repo: '/tmp/repo',
      mode: 'same-repo',
      lot: ['SKILL-151'],
      lotSize: 1,
      case: 3,
      challengers: 3,
      lenses: ['archi', 'sceptique', 'découpage/séquencement'],
      floorApplied: false,
      deviation: 0,
    });
  });

  // ⚠️ Mutation : inverser `challengers − case` en `case − challengers` -> rougit.
  it('deviation -1 pour le cas 2 à 1 challenger', () => {
    const record = buildSpawnRecord(
      {
        date: '2026-09-25',
        repo: '/tmp/repo',
        mode: 'same-repo',
        lot: ['SKILL-151'],
        case: 2,
        challengers: 1,
        lenses: ['archi'],
        floor: false,
      },
      { now: '2026-09-25T10:00:00.000Z' }
    );
    expect(record.deviation).toBe(-1);
  });

  it('accents intacts dans les lentilles', () => {
    const record = buildSpawnRecord(
      {
        date: '2026-09-25',
        repo: '/tmp/repo',
        mode: 'same-repo',
        lot: ['SKILL-151'],
        case: 3,
        challengers: 1,
        lenses: ['découpage/séquencement'],
        floor: false,
      },
      { now: '2026-09-25T10:00:00.000Z' }
    );
    expect(record.lenses).toEqual(['découpage/séquencement']);
  });
});

describe('SKILL-151 — buildOutcomeRecord', () => {
  it('tous les champs', () => {
    const record = buildOutcomeRecord(
      { date: '2026-09-25', lot: ['SKILL-151'], revised: 3, defended: 2 },
      { now: '2026-09-25T11:00:00.000Z' }
    );
    expect(record).toEqual({
      schema: SCHEMA_VERSION,
      kind: 'outcome',
      date: '2026-09-25',
      writtenAt: '2026-09-25T11:00:00.000Z',
      lot: ['SKILL-151'],
      revised: 3,
      defended: 2,
    });
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-151 — challengeRecordPath', () => {
  it('challenges/<AAAA-MM>/<date>-<id>-<kind>.json', () => {
    const record = { date: '2026-09-25', lot: ['SKILL-151'], kind: 'spawn' };
    expect(challengeRecordPath(record).replace(/\\/g, '/')).toBe(
      'challenges/2026-09/2026-09-25-SKILL-151-spawn.json'
    );
  });

  it('kind outcome', () => {
    const record = { date: '2026-09-25', lot: ['SKILL-151'], kind: 'outcome' };
    expect(challengeRecordPath(record).replace(/\\/g, '/')).toBe(
      'challenges/2026-09/2026-09-25-SKILL-151-outcome.json'
    );
  });

  // ⚠️ Mutation : ne pas assainir le premier id -> écrirait hors de challenges/<mois>/.
  it('premier id "../x" reste sous challenges/<AAAA-MM>/', () => {
    const record = { date: '2026-09-25', lot: ['../x'], kind: 'spawn' };
    const p = challengeRecordPath(record).replace(/\\/g, '/');
    expect(p.startsWith('challenges/2026-09/2026-09-25-')).toBe(true);
    expect(p).not.toContain('..');
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-151 — readRecords(root)', () => {
  it('challenges/ absent -> absence signalée', () => {
    const root = makeMetricsRoot();
    const res = readRecords(root);
    expect(res.exists).toBe(false);
    expect(res.records).toEqual([]);
  });

  it('JSON illisible -> unreadable, jamais sommé', () => {
    const root = makeMetricsRoot();
    const dir = path.join(root, 'challenges', '2026-09');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'broken.json'), '{ not json', 'utf8');
    const res = readRecords(root);
    expect(res.exists).toBe(true);
    expect(res.records).toEqual([]);
    expect(res.unreadable).toHaveLength(1);
  });

  // ⚠️ Mutation : sommer une fiche hors schéma -> rougit.
  it('parsable hors schéma (schema 2) -> rejected, jamais sommé', () => {
    const root = makeMetricsRoot();
    const dir = path.join(root, 'challenges', '2026-09');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'a.json'),
      JSON.stringify({ schema: 2, kind: 'spawn', date: '2026-09-25', lot: ['X'], case: 1, challengers: 1 }),
      'utf8'
    );
    const res = readRecords(root);
    expect(res.records).toEqual([]);
    expect(res.rejected).toHaveLength(1);
    expect(res.rejected[0].reason).toMatch(/schema/);
  });

  it('kind inconnu -> rejected', () => {
    const root = makeMetricsRoot();
    const dir = path.join(root, 'challenges', '2026-09');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'a.json'),
      JSON.stringify({ schema: SCHEMA_VERSION, kind: 'bogus', date: '2026-09-25', lot: ['X'] }),
      'utf8'
    );
    const res = readRecords(root);
    expect(res.rejected).toHaveLength(1);
    expect(res.rejected[0].reason).toMatch(/kind/);
  });

  it('champ requis absent (challengers) -> rejected avec motif', () => {
    const root = makeMetricsRoot();
    const dir = path.join(root, 'challenges', '2026-09');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'a.json'),
      JSON.stringify({ schema: SCHEMA_VERSION, kind: 'spawn', date: '2026-09-25', lot: ['X'], case: 1 }),
      'utf8'
    );
    const res = readRecords(root);
    expect(res.rejected).toHaveLength(1);
    expect(res.rejected[0].reason).toMatch(/challengers/);
  });

  // Finding 4 (revue) : une fiche `spawn` sans `deviation` ni `repo` n'était
  // pas rejetée — `summarize` lisait ensuite `undefined` et gonflait
  // `deviationNonZero`/`byRepo` de travers.
  it('spawn sans `deviation` ni `repo` -> rejected', () => {
    const root = makeMetricsRoot();
    const dir = path.join(root, 'challenges', '2026-09');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'a.json'),
      JSON.stringify({
        schema: SCHEMA_VERSION,
        kind: 'spawn',
        date: '2026-09-25',
        lot: ['X'],
        case: 1,
        challengers: 1,
        mode: 'same-repo',
        lenses: ['archi+sceptique'],
        floorApplied: false,
        // `deviation` et `repo` absents
      }),
      'utf8'
    );
    const res = readRecords(root);
    expect(res.records).toEqual([]);
    expect(res.rejected).toHaveLength(1);
  });

  // Finding 4 (revue) : `case: 7` créait une clé `byCase[7]` inattendue.
  it('spawn avec `case` hors 0..3 -> rejected', () => {
    const root = makeMetricsRoot();
    const dir = path.join(root, 'challenges', '2026-09');
    fs.mkdirSync(dir, { recursive: true });
    const record = buildSpawnRecord(
      { date: '2026-09-25', repo: '/tmp/repo', mode: 'same-repo', lot: ['X'], case: 1, challengers: 1, lenses: ['archi+sceptique'], floor: false },
      { now: '2026-09-25T10:00:00.000Z' }
    );
    record.case = 7;
    fs.writeFileSync(path.join(dir, 'a.json'), JSON.stringify(record), 'utf8');
    const res = readRecords(root);
    expect(res.records).toEqual([]);
    expect(res.rejected).toHaveLength(1);
    expect(res.rejected[0].reason).toMatch(/case/);
  });

  // Finding 4 (revue) : une `date` mal formée (`25/09/2026`) faussait
  // `firstRecordDate` et le filtre `--since` (comparaison de chaînes).
  it('spawn avec `date` mal formée -> rejected', () => {
    const root = makeMetricsRoot();
    const dir = path.join(root, 'challenges', '2026-09');
    fs.mkdirSync(dir, { recursive: true });
    const record = buildSpawnRecord(
      { date: '2026-09-25', repo: '/tmp/repo', mode: 'same-repo', lot: ['X'], case: 1, challengers: 1, lenses: ['archi+sceptique'], floor: false },
      { now: '2026-09-25T10:00:00.000Z' }
    );
    record.date = '25/09/2026';
    fs.writeFileSync(path.join(dir, 'a.json'), JSON.stringify(record), 'utf8');
    const res = readRecords(root);
    expect(res.records).toEqual([]);
    expect(res.rejected).toHaveLength(1);
    expect(res.rejected[0].reason).toMatch(/date/);
  });

  it('fiche valide -> records', () => {
    const root = makeMetricsRoot();
    const dir = path.join(root, 'challenges', '2026-09');
    fs.mkdirSync(dir, { recursive: true });
    const record = buildSpawnRecord(
      {
        date: '2026-09-25',
        repo: '/tmp/repo',
        mode: 'same-repo',
        lot: ['X'],
        case: 1,
        challengers: 1,
        lenses: ['archi+sceptique'],
        floor: false,
      },
      { now: '2026-09-25T10:00:00.000Z' }
    );
    fs.writeFileSync(path.join(dir, 'a.json'), JSON.stringify(record), 'utf8');
    const res = readRecords(root);
    expect(res.records).toHaveLength(1);
    expect(res.records[0]).toEqual(record);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-151 — summarize(records, { since })', () => {
  function spawn(overrides = {}) {
    return buildSpawnRecord(
      {
        date: '2026-09-10',
        repo: '/tmp/repo-a',
        mode: 'same-repo',
        lot: ['T-1'],
        case: 2,
        challengers: 2,
        lenses: ['archi', 'sceptique'],
        floor: false,
        ...overrides,
      },
      { now: '2026-09-10T10:00:00.000Z' }
    );
  }

  it('corpus vide -> measured: false', () => {
    expect(summarize([])).toEqual({ measured: false, reason: expect.any(String) });
  });

  it('répartition par cas, total challengers, écarts, plancher, par repo', () => {
    const s1 = spawn({ date: '2026-09-10', lot: ['T-1'], case: 2, challengers: 2, repo: '/tmp/repo-a' });
    const s2 = spawn({ date: '2026-09-11', lot: ['T-2'], case: 1, challengers: 1, repo: '/tmp/repo-b', floor: true, lenses: ['archi+sceptique'] });
    const s3 = spawn({ date: '2026-09-12', lot: ['T-3'], case: 2, challengers: 1, repo: '/tmp/repo-a', lenses: ['archi'] });
    const res = summarize([s1, s2, s3]);
    expect(res.measured).toBe(true);
    expect(res.byCase[2]).toBe(2);
    expect(res.byCase[1]).toBe(1);
    expect(res.totalChallengers).toBe(4);
    expect(res.deviationNonZero).toBe(1); // s3 : 1 - 2 = -1
    expect(res.floorApplied).toBe(1); // s2
    expect(res.byRepo['/tmp/repo-a']).toBe(2);
    expect(res.byRepo['/tmp/repo-b']).toBe(1);
  });

  // ⚠️ Mutation : ignorer les fiches outcome -> revised/defended jamais sommés.
  it('révisées/défendues sommées par cas via les fiches outcome appariées, passes sans outcome comptées PAR CAS', () => {
    const s1 = spawn({ date: '2026-09-10', lot: ['T-1'], case: 2, challengers: 2 });
    const o1 = buildOutcomeRecord({ date: '2026-09-10', lot: ['T-1'], revised: 3, defended: 1 }, { now: '2026-09-10T12:00:00.000Z' });
    const s2 = spawn({ date: '2026-09-11', lot: ['T-2'], case: 1, challengers: 1, lenses: ['archi+sceptique'] });
    // s2 n'a AUCUNE fiche outcome -> compté à part, sous sa case (1)
    const res = summarize([s1, o1, s2]);
    expect(res.revisedByCase[2]).toBe(3);
    expect(res.defendedByCase[2]).toBe(1);
    expect(res.passesWithoutOutcome).toEqual({ 1: 1, 2: 0, 3: 0 });
  });

  // Finding 3 (revue) : un cas 0 n'a JAMAIS d'outcome (§ Portée 1) — ce n'est
  // pas un arbitrage abandonné, donc pas de clé `0` dans `passesWithoutOutcome`.
  it('un cas 0 sans outcome n’est jamais compté dans passesWithoutOutcome (jamais en cas 0)', () => {
    const s0a = spawn({ date: '2026-09-10', lot: ['T-1'], case: 0, challengers: 0, lenses: [] });
    const s0b = spawn({ date: '2026-09-11', lot: ['T-2'], case: 0, challengers: 0, lenses: [] });
    const res = summarize([s0a, s0b]);
    expect(res.passesWithoutOutcome).toEqual({ 1: 0, 2: 0, 3: 0 });
  });

  // Finding 1 (revue) : deux passes rejouées le MÊME jour sur le MÊME lot
  // (passe abandonnée puis relancée) ne doivent jamais partager le même
  // `outcome` — chaque `outcome` n'est apparié qu'UNE fois.
  it('deux spawn de même date+lot, un seul outcome -> apparié une seule fois, l’autre « sans outcome »', () => {
    const sA = spawn({ date: '2026-09-25', lot: ['T-A'], case: 2, challengers: 2 });
    const oA = buildOutcomeRecord({ date: '2026-09-25', lot: ['T-A'], revised: 3, defended: 0 }, { now: '2026-09-25T12:00:00.000Z' });
    const sA2 = spawn({ date: '2026-09-25', lot: ['T-A'], case: 2, challengers: 2 });
    const res = summarize([sA, oA, sA2]);
    expect(res.revisedByCase[2]).toBe(3);
    expect(res.passesWithoutOutcome).toEqual({ 1: 0, 2: 1, 3: 0 });
  });

  it('deux spawn de même date+lot, deux outcome -> chacun apparié à un spawn distinct', () => {
    const sA = spawn({ date: '2026-09-25', lot: ['T-A'], case: 2, challengers: 2 });
    const oA1 = buildOutcomeRecord({ date: '2026-09-25', lot: ['T-A'], revised: 3, defended: 0 }, { now: '2026-09-25T12:00:00.000Z' });
    const sA2 = spawn({ date: '2026-09-25', lot: ['T-A'], case: 2, challengers: 2 });
    const oA2 = buildOutcomeRecord({ date: '2026-09-25', lot: ['T-A'], revised: 1, defended: 0 }, { now: '2026-09-25T18:00:00.000Z' });
    const res = summarize([sA, oA1, sA2, oA2]);
    expect(res.revisedByCase[2]).toBe(4); // 3 + 1, jamais 3 + 3
    expect(res.passesWithoutOutcome).toEqual({ 1: 0, 2: 0, 3: 0 });
  });

  // Finding 2 (revue) : l'arbitrage est humain, il peut se clore un autre
  // jour que le spawn — `mature.md` passe alors la date DU JOUR DE LA
  // CLÔTURE à `outcome`, distincte de celle du `spawn`.
  it('outcome clos un autre jour que le spawn -> apparié quand même (repli sur le lot)', () => {
    const s1 = spawn({ date: '2026-09-25', lot: ['T-A'], case: 2, challengers: 2 });
    const o1 = buildOutcomeRecord({ date: '2026-09-26', lot: ['T-A'], revised: 3, defended: 1 }, { now: '2026-09-26T09:00:00.000Z' });
    const res = summarize([s1, o1]);
    expect(res.revisedByCase[2]).toBe(3);
    expect(res.defendedByCase[2]).toBe(1);
    expect(res.passesWithoutOutcome).toEqual({ 1: 0, 2: 0, 3: 0 });
  });

  it('since filtre les passes mais pas firstRecordDate/lastRecordDate', () => {
    const s1 = spawn({ date: '2026-09-01', lot: ['T-1'] });
    const s2 = spawn({ date: '2026-09-20', lot: ['T-2'] });
    const res = summarize([s1, s2], { since: '2026-09-15' });
    expect(res.firstRecordDate).toBe('2026-09-01');
    expect(res.lastRecordDate).toBe('2026-09-20');
    expect(res.passes).toBe(1);
  });

  // ⚠️ Mutation : rendre measured:false quand rien depuis `since` -> rougit
  // (D5 : une période non couverte n'est pas « aucun challenger »).
  it('rien depuis --since -> measured: true, compteurs à 0', () => {
    const s1 = spawn({ date: '2026-09-01', lot: ['T-1'] });
    const res = summarize([s1], { since: '2027-01-01' });
    expect(res.measured).toBe(true);
    expect(res.passes).toBe(0);
    expect(res.totalChallengers).toBe(0);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-151 — main (CLI)', () => {
  it('spawn écrit et imprime le chemin', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'skill151-home-'));
    tmpDirs.push(home);
    fs.mkdirSync(path.join(home, 'sdd-metrics', '.git'), { recursive: true });
    const r2 = main(
      [
        'spawn', '--date', '2026-09-25', '--repo', '/tmp/repo', '--mode', 'same-repo',
        '--lot', 'SKILL-151', '--case', '3', '--challengers', '1', '--lens', 'archi',
      ],
      { homedir: home, fs }
    );
    expect(r2.code).toBe(0);
    expect(r2.stdout).toMatch(/challenges[\\/]2026-09/);
    const writtenPath = r2.stdout.trim();
    expect(fs.existsSync(writtenPath)).toBe(true);
  });

  it('outcome écrit et imprime le chemin', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'skill151-home-'));
    tmpDirs.push(home);
    fs.mkdirSync(path.join(home, 'sdd-metrics', '.git'), { recursive: true });
    const r = main(
      ['outcome', '--date', '2026-09-25', '--lot', 'SKILL-151', '--revised', '1', '--defended', '0'],
      { homedir: home, fs }
    );
    expect(r.code).toBe(0);
    const writtenPath = r.stdout.trim();
    expect(fs.existsSync(writtenPath)).toBe(true);
  });

  // ⚠️ Mutation : retirer le suffixe -2 -> le second écraserait le premier.
  it('deux écritures du même nom -> -2, premier fichier intact', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'skill151-home-'));
    tmpDirs.push(home);
    fs.mkdirSync(path.join(home, 'sdd-metrics', '.git'), { recursive: true });
    const argv = [
      'outcome', '--date', '2026-09-25', '--lot', 'SKILL-151', '--revised', '1', '--defended', '0',
    ];
    const r1 = main(argv, { homedir: home, fs });
    const firstContent = fs.readFileSync(r1.stdout.trim(), 'utf8');
    const r2 = main(argv, { homedir: home, fs });
    expect(r1.stdout.trim()).not.toBe(r2.stdout.trim());
    expect(r2.stdout.trim().endsWith('-2.json')).toBe(true);
    expect(fs.readFileSync(r1.stdout.trim(), 'utf8')).toBe(firstContent);
  });

  it('sous-dossier <AAAA-MM> absent -> créé', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'skill151-home-'));
    tmpDirs.push(home);
    fs.mkdirSync(path.join(home, 'sdd-metrics', '.git'), { recursive: true });
    const argv = [
      'spawn', '--date', '2026-09-25', '--repo', '/tmp/repo', '--mode', 'same-repo',
      '--lot', 'SKILL-151', '--case', '0', '--challengers', '0',
    ];
    const r = main(argv, { homedir: home, fs });
    expect(r.code).toBe(0);
    expect(fs.existsSync(path.join(home, 'sdd-metrics', 'challenges', '2026-09'))).toBe(true);
  });

  // ⚠️ Mutation : écrire quand même sans .git -> rougit (no-op attendu).
  it('racine sans .git -> no-op, exit 0, motif sur stderr', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'skill151-home-'));
    tmpDirs.push(home);
    fs.mkdirSync(path.join(home, 'sdd-metrics'), { recursive: true }); // pas de .git
    const argv = [
      'spawn', '--date', '2026-09-25', '--repo', '/tmp/repo', '--mode', 'same-repo',
      '--lot', 'SKILL-151', '--case', '0', '--challengers', '0',
    ];
    const r = main(argv, { homedir: home, fs });
    expect(r.code).toBe(0);
    expect(r.stdout).toBeUndefined();
    expect(r.stderr).toBeDefined();
    expect(fs.existsSync(path.join(home, 'sdd-metrics', 'challenges'))).toBe(false);
  });

  it('summary sans ~/sdd-metrics -> JSON measured:false sur stdout, exit 0', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'skill151-home-'));
    tmpDirs.push(home);
    const r = main(['summary'], { homedir: home, fs });
    expect(r.code).toBe(0);
    const parsed = JSON.parse(r.stdout);
    expect(parsed.measured).toBe(false);
  });

  // ⚠️ Mutation : exiger .git pour `summary` -> rougit (lecture, pas écriture).
  it('summary sur une racine SANS .git mais avec challenges/ -> lit', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'skill151-home-'));
    tmpDirs.push(home);
    const dir = path.join(home, 'sdd-metrics', 'challenges', '2026-09');
    fs.mkdirSync(dir, { recursive: true }); // AUCUN .git
    const record = buildSpawnRecord(
      {
        date: '2026-09-25',
        repo: '/tmp/repo',
        mode: 'same-repo',
        lot: ['SKILL-151'],
        case: 1,
        challengers: 1,
        lenses: ['archi+sceptique'],
        floor: false,
      },
      { now: '2026-09-25T10:00:00.000Z' }
    );
    fs.writeFileSync(path.join(dir, '2026-09-25-SKILL-151-spawn.json'), JSON.stringify(record), 'utf8');
    const r = main(['summary'], { homedir: home, fs });
    expect(r.code).toBe(0);
    const parsed = JSON.parse(r.stdout);
    expect(parsed.measured).toBe(true);
    expect(parsed.passes).toBe(1);
  });
});
