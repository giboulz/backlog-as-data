#!/usr/bin/env node
// tools/review-log/challenges.mjs — SKILL-151 : lecture a posteriori du dosage
// de challenge de l'Étape 5.5 de `/mature` (specs/skill-151.md).
//
// Contrepartie de SKILL-150 (qui retire le signal (iv) — la question qui
// faisait approuver le dosage AVANT chaque passe) : SKILL-150 supprime le seul
// endroit où le dosage devenait visible, ce fichier ouvre la lecture A
// POSTERIORI. D1 (specs/skill-151.md) : les RELECTEURS restent lus depuis
// `~/sdd-metrics/cycles/**` (`write.mjs`, déjà consommé par personal-hub) — ce
// fichier ne lit ni n'écrit JAMAIS dans `cycles/`. Il porte UNIQUEMENT les
// CHALLENGERS de l'Étape 5.5, qui n'avaient aucune fiche nulle part (D2).
//
// Trois verbes :
//   node tools/review-log/challenges.mjs spawn --date <AAAA-MM-JJ> --repo <chemin> \
//        --mode <same-repo|cross-repo> --lot <ID,ID,…> --case <0|1|2|3> \
//        --challengers <n> [--lens <texte>]… [--floor]
//   node tools/review-log/challenges.mjs outcome --date <AAAA-MM-JJ> \
//        --lot <ID,ID,…> --revised <n> --defended <n>
//   node tools/review-log/challenges.mjs summary [--since <AAAA-MM-JJ>]
//
// `spawn`/`outcome` écrivent une fiche sous `~/sdd-metrics/challenges/`,
// jamais dans `cycles/` (D2). `summary` ne lit QUE `challenges/` (D4) et
// n'exige PAS `.git` : c'est une lecture, pas une écriture (§ Portée 1).
//
// D3 — on enregistre ce qui a été POSÉ (`--challengers`), pas ce qui était
// PRESCRIT (`--case`) : l'écart entre les deux (`deviation`) est le signal
// d'ajustement que l'utilisateur veut lire (§ Problème de la spec).
//
// D5 — l'invariant du dossier : une absence de mesure reste une absence,
// jamais un zéro. Un `--case 0 --challengers 0` est un ZÉRO MESURÉ (le dosage
// a choisi zéro, `deviation: 0`) ; une passe sans fiche n'est PAS un zéro —
// `summary` rend `firstRecordDate` pour que la période non couverte ne se lise
// pas comme « aucun challenger ».
//
// ⚠️ Choix d'appariement spawn/outcome (non explicite dans la spec, révisé
// après relecture — findings 1 et 2) : une fiche `outcome` est rattachée à
// SA fiche `spawn` par un appariement à DEUX niveaux, chaque `outcome` n'étant
// consommé QU'UNE fois (jamais partagé entre deux `spawn`, finding 1 : deux
// passes rejouées le même jour sur le même lot ne doivent jamais hériter du
// même rendement) :
//   1. priorité à l'égalité `date` + `lot` (tableau, ordre compris) — le
//      couple que `challengeRecordPath` encode déjà dans le nom de fichier ;
//   2. à défaut, repli sur le seul `lot`, parmi les `outcome` encore non
//      consommés — la clôture d'un item « à trancher » (ou d'un « à
//      regarder » contesté, SKILL-161) reste une décision humaine, et peut
//      franchir minuit ou s'étaler sur plusieurs jours (`mature.md` prescrit
//      la date DU JOUR DE LA CLÔTURE à `outcome`, distincte de celle du
//      `spawn`, finding 2) : sans ce repli, une fiche `outcome` valide sur
//      disque n'était jamais lue.
// Le repli n'introduit pas de fusion nouvelle entre deux passes distinctes du
// même lot : chaque `outcome` reste consommé une seule fois, dans l'ordre où
// les `spawn` sont parcourus.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveMetricsRoot, sanitizeSegment, writeUniqueFile, MODES, METRICS_DIR_NAME } from './write.mjs';

export const SCHEMA_VERSION = 1;
export const CASES = ['0', '1', '2', '3'];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function fail(error) {
  return { ok: false, error };
}

/**
 * Un drapeau valué dont la valeur ressemble à un AUTRE drapeau long n'est pas
 * une valeur (finding 5) : `--lens --floor` avalait `--floor` en silence
 * (`lenses: ["--floor"]`, `floor: false`). `argv[i+1]` n'est une valeur que
 * s'il existe et ne commence pas par `--`.
 */
function hasValueAt(argv, i) {
  return i < argv.length && typeof argv[i] === 'string' && !argv[i].startsWith('--');
}

function toIso(now) {
  if (now instanceof Date) return now.toISOString();
  if (typeof now === 'string' && now.length > 0) return now;
  return new Date().toISOString();
}

/**
 * `--lot <ID,ID,…>` -> tableau d'ids, chacun non vide après trim. `""`,
 * `","`, `"A,,B"` sont tous des refus — « ≥ 1 id non vide » (§ Portée 1)
 * s'applique à CHAQUE segment, pas seulement au premier.
 */
function parseLot(raw) {
  const parts = String(raw ?? '').split(',').map((s) => s.trim());
  if (parts.length === 0 || parts.some((p) => p.length === 0)) return null;
  return parts;
}

function parseNonNegativeInt(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0) return null;
  return n;
}

// ---------------------------------------------------------------------------
// parseArgs — un dispatcher par verbe, chacun REFUSE en exit 1 : drapeau
// inconnu, drapeau valué sans valeur, positionnel superflu, drapeau requis
// absent. Aucune valeur n'est jamais inventée (même discipline que
// `write.mjs`).
// ---------------------------------------------------------------------------

function parseSpawnArgs(argv) {
  const raw = { lens: [] };
  let floor = false;
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--floor') {
      floor = true;
      continue;
    }
    if (flag === '--lens') {
      if (!hasValueAt(argv, i + 1)) return fail('--lens attend une valeur');
      raw.lens.push(argv[++i]);
      continue;
    }
    if (['--date', '--repo', '--mode', '--lot', '--case', '--challengers'].includes(flag)) {
      if (!hasValueAt(argv, i + 1)) return fail(`${flag} attend une valeur`);
      raw[flag.slice(2)] = argv[++i];
      continue;
    }
    if (flag.startsWith('-')) return fail(`flag inconnu : ${flag}`);
    return fail(`argument positionnel superflu : ${flag}`);
  }

  for (const flag of ['date', 'repo', 'mode', 'lot', 'case', 'challengers']) {
    if (raw[flag] === undefined || raw[flag] === '') {
      return fail(`argument requis manquant : --${flag}`);
    }
  }

  if (!DATE_RE.test(raw.date)) {
    return fail(`--date "${raw.date}" : format AAAA-MM-JJ attendu (la date n'est jamais inventée)`);
  }
  if (!MODES.includes(raw.mode)) {
    return fail(`--mode "${raw.mode}" hors de {${MODES.join(', ')}}`);
  }
  const lot = parseLot(raw.lot);
  if (!lot) return fail(`--lot "${raw.lot}" : au moins un id non vide attendu`);
  if (!CASES.includes(raw.case)) {
    return fail(`--case "${raw.case}" hors de {${CASES.join(', ')}}`);
  }
  const challengers = parseNonNegativeInt(raw.challengers);
  if (challengers === null) {
    return fail(`--challengers "${raw.challengers}" : entier ≥ 0 attendu (jamais coercé)`);
  }
  if (raw.lens.length !== challengers) {
    return fail(
      `nombre de --lens (${raw.lens.length}) différent de --challengers (${challengers})`
    );
  }
  if (floor && raw.case !== '1') {
    return fail(`--floor n'est légitime qu'avec --case 1 (relevé de 0 à 1) — reçu --case ${raw.case}`);
  }

  return {
    ok: true,
    verb: 'spawn',
    args: {
      date: raw.date,
      repo: raw.repo,
      mode: raw.mode,
      lot,
      case: Number(raw.case),
      challengers,
      lenses: raw.lens,
      floor,
    },
  };
}

function parseOutcomeArgs(argv) {
  const raw = {};
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (['--date', '--lot', '--revised', '--defended'].includes(flag)) {
      if (!hasValueAt(argv, i + 1)) return fail(`${flag} attend une valeur`);
      raw[flag.slice(2)] = argv[++i];
      continue;
    }
    if (flag.startsWith('-')) return fail(`flag inconnu : ${flag}`);
    return fail(`argument positionnel superflu : ${flag}`);
  }

  for (const flag of ['date', 'lot', 'revised', 'defended']) {
    if (raw[flag] === undefined || raw[flag] === '') {
      return fail(`argument requis manquant : --${flag}`);
    }
  }

  if (!DATE_RE.test(raw.date)) {
    return fail(`--date "${raw.date}" : format AAAA-MM-JJ attendu (la date n'est jamais inventée)`);
  }
  const lot = parseLot(raw.lot);
  if (!lot) return fail(`--lot "${raw.lot}" : au moins un id non vide attendu`);
  const revised = parseNonNegativeInt(raw.revised);
  if (revised === null) return fail(`--revised "${raw.revised}" : entier ≥ 0 attendu (jamais coercé)`);
  const defended = parseNonNegativeInt(raw.defended);
  if (defended === null) return fail(`--defended "${raw.defended}" : entier ≥ 0 attendu (jamais coercé)`);

  return { ok: true, verb: 'outcome', args: { date: raw.date, lot, revised, defended } };
}

function parseSummaryArgs(argv) {
  let since;
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--since') {
      if (!hasValueAt(argv, i + 1)) return fail('--since attend une valeur');
      since = argv[++i];
      continue;
    }
    if (flag.startsWith('-')) return fail(`flag inconnu : ${flag}`);
    return fail(`argument positionnel superflu : ${flag}`);
  }
  if (since !== undefined && !DATE_RE.test(since)) {
    return fail(`--since "${since}" : format AAAA-MM-JJ attendu`);
  }
  return { ok: true, verb: 'summary', args: { since: since ?? null } };
}

/**
 * Dispatcher d'entrée : `argv[0]` est le VERBE, jamais un flag. Un `argv`
 * vide, ou dont le premier token est un flag ou un verbe inconnu, est un
 * refus — même discipline que les trois parseurs ci-dessus.
 */
export function parseArgs(argv = []) {
  const list = Array.isArray(argv) ? argv : [];
  const verb = list[0];
  if (verb === 'spawn') return parseSpawnArgs(list.slice(1));
  if (verb === 'outcome') return parseOutcomeArgs(list.slice(1));
  if (verb === 'summary') return parseSummaryArgs(list.slice(1));
  if (verb === undefined) return fail('verbe requis : spawn | outcome | summary');
  return fail(`verbe inconnu : "${verb}" (attendu spawn | outcome | summary)`);
}

// ---------------------------------------------------------------------------
// Construction des fiches (pures)
// ---------------------------------------------------------------------------

/**
 * `deviation` = `challengers − case` (le CAS est le nombre PRESCRIT par le
 * tableau de dosage de l'Étape 5.5, `challengers` ce qui a été POSÉ, D3) — `0`
 * quand le posé égale le prescrit.
 */
export function buildSpawnRecord(args, { now } = {}) {
  return {
    schema: SCHEMA_VERSION,
    kind: 'spawn',
    date: args.date,
    writtenAt: toIso(now),
    repo: args.repo,
    mode: args.mode,
    lot: args.lot,
    lotSize: args.lot.length,
    case: args.case,
    challengers: args.challengers,
    lenses: args.lenses,
    floorApplied: args.floor,
    deviation: args.challengers - args.case,
  };
}

export function buildOutcomeRecord(args, { now } = {}) {
  return {
    schema: SCHEMA_VERSION,
    kind: 'outcome',
    date: args.date,
    writtenAt: toIso(now),
    lot: args.lot,
    revised: args.revised,
    defended: args.defended,
  };
}

/**
 * `challenges/<AAAA-MM>/<date>-<id>-<kind>.json`, où `<id>` est le PREMIER id
 * du lot, assaini par `sanitizeSegment` (EXPORTÉE de `write.mjs`, § Portée 1 —
 * jamais une seconde copie). Un premier id hostile (`../evil`) reste sous
 * `challenges/<AAAA-MM>/` : `sanitizeSegment` neutralise `..`/`/`/`\`/`:`.
 */
export function challengeRecordPath(record) {
  const date = typeof record?.date === 'string' && DATE_RE.test(record.date) ? record.date : 'date-inconnue';
  const month = date === 'date-inconnue' ? 'inconnu' : date.slice(0, 7);
  const firstId = Array.isArray(record?.lot) && record.lot.length > 0 ? record.lot[0] : '';
  const id = sanitizeSegment(firstId);
  const kind = record?.kind === 'outcome' ? 'outcome' : 'spawn';
  return `challenges/${month}/${date}-${id}-${kind}.json`;
}

// ---------------------------------------------------------------------------
// Lecture — readRecords / summarize (D4, `summary` ne lit QUE `challenges/`)
// ---------------------------------------------------------------------------

function isNonNegativeInt(v) {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0;
}

/**
 * Une fiche `spawn` porte ces champs, avec ces types — § Portée 1 exige le
 * rejet d'un « champ requis absent ou mal typé ». Couvre `deviation`,
 * `repo`, `floorApplied` et l'énuméré de `case` (finding 4) : sans ces
 * contrôles, une fiche sans `deviation`/`repo` passait, `deviationNonZero`
 * comptait `undefined !== 0`, `byRepo` gagnait une clé `"undefined"`, un
 * `case: 7` créait `byCase[7]`, et une `date` mal formée faussait
 * `firstRecordDate` et le filtre `--since` (comparaison de chaînes).
 */
function validateSpawn(record) {
  if (!Array.isArray(record.lot) || record.lot.length === 0 || record.lot.some((id) => typeof id !== 'string' || id.length === 0)) {
    return 'champ `lot` absent ou mal typé';
  }
  if (typeof record.date !== 'string' || !DATE_RE.test(record.date)) return 'champ `date` absent ou mal typé';
  if (!CASES.includes(String(record.case))) return 'champ `case` absent ou mal typé';
  if (!isNonNegativeInt(record.challengers)) return 'champ `challengers` absent ou mal typé';
  if (typeof record.repo !== 'string' || record.repo.length === 0) return 'champ `repo` absent ou mal typé';
  if (!MODES.includes(record.mode)) return 'champ `mode` absent ou mal typé';
  if (!Array.isArray(record.lenses)) return 'champ `lenses` absent ou mal typé';
  if (typeof record.floorApplied !== 'boolean') return 'champ `floorApplied` absent ou mal typé';
  if (typeof record.deviation !== 'number') return 'champ `deviation` absent ou mal typé';
  return null;
}

function validateOutcome(record) {
  if (!Array.isArray(record.lot) || record.lot.length === 0 || record.lot.some((id) => typeof id !== 'string' || id.length === 0)) {
    return 'champ `lot` absent ou mal typé';
  }
  if (typeof record.date !== 'string' || !DATE_RE.test(record.date)) return 'champ `date` absent ou mal typé';
  if (!isNonNegativeInt(record.revised)) return 'champ `revised` absent ou mal typé';
  if (!isNonNegativeInt(record.defended)) return 'champ `defended` absent ou mal typé';
  return null;
}

/**
 * Balaie `<root>/challenges/**\/*.json`. Racine ou `challenges/` absent(e) —
 * ou pas un répertoire — -> `{ exists: false, … }`, SANS exiger `.git` (D4,
 * `summary` est une lecture, pas une écriture). Rend `{ exists, records,
 * unreadable, rejected }` : `unreadable` (JSON illisible), `rejected`
 * (parsable mais `schema` ≠ 1, `kind` inconnu, ou champ requis absent/mal
 * typé) — jamais sommés (modelé sur `tools/sdd-push/push.mjs`).
 */
export function readRecords(root, deps = {}) {
  const fsx = deps.fs || fs;
  const dir = path.join(root, 'challenges');

  let stat;
  try {
    stat = fsx.statSync(dir);
  } catch {
    return { exists: false, records: [], unreadable: [], rejected: [] };
  }
  if (!stat.isDirectory()) {
    return { exists: false, records: [], unreadable: [], rejected: [] };
  }

  const records = [];
  const unreadable = [];
  const rejected = [];

  function walk(d) {
    let entries;
    try {
      entries = fsx.readdirSync(d, { withFileTypes: true });
    } catch (err) {
      unreadable.push({ path: d, reason: `sous-dossier illisible (${err.message})` });
      return;
    }
    for (const entry of entries) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!entry.isFile() || !entry.name.endsWith('.json')) continue;

      let raw;
      try {
        raw = fsx.readFileSync(full, 'utf8');
      } catch (err) {
        unreadable.push({ path: full, reason: `illisible (${err.message})` });
        continue;
      }
      let record;
      try {
        record = JSON.parse(raw);
      } catch {
        unreadable.push({ path: full, reason: 'JSON illisible' });
        continue;
      }
      if (record?.schema !== SCHEMA_VERSION) {
        rejected.push({ path: full, reason: `schema "${record?.schema}" ≠ ${SCHEMA_VERSION}` });
        continue;
      }
      if (record.kind !== 'spawn' && record.kind !== 'outcome') {
        rejected.push({ path: full, reason: `kind "${record.kind}" inconnu (attendu spawn | outcome)` });
        continue;
      }
      const problem = record.kind === 'spawn' ? validateSpawn(record) : validateOutcome(record);
      if (problem) {
        rejected.push({ path: full, reason: problem });
        continue;
      }
      records.push(record);
    }
  }
  walk(dir);
  return { exists: true, records, unreadable, rejected };
}

/**
 * Résumé PUR sur des fiches déjà validées (issues de `readRecords`, ou de
 * fixtures de test). `records` mélange `spawn` et `outcome` — un `outcome`
 * est apparié à SON `spawn` (§ en-tête de fichier : `date` + `lot` identiques,
 * égalité de tableau).
 *
 * Corpus sans AUCUNE fiche `spawn` -> `{ measured: false, reason }` :
 * distinct de « rien depuis `--since` » (`firstRecordDate`/`lastRecordDate`
 * portent sur le corpus ENTIER, `since` ne filtre QUE `passes` — D5, une
 * absence de mesure reste une absence).
 */
export function summarize(records, { since } = {}) {
  const list = Array.isArray(records) ? records : [];
  const spawns = list.filter((r) => r.kind === 'spawn');
  const outcomes = list.filter((r) => r.kind === 'outcome');

  if (spawns.length === 0) {
    return { measured: false, reason: 'aucune fiche `spawn` dans le corpus' };
  }

  const sortedDates = spawns.map((s) => s.date).sort();
  const firstRecordDate = sortedDates[0];
  const lastRecordDate = sortedDates[sortedDates.length - 1];

  const filtered = since ? spawns.filter((s) => s.date >= since) : spawns;

  const byCase = { 0: 0, 1: 0, 2: 0, 3: 0 };
  const revisedByCase = { 0: 0, 1: 0, 2: 0, 3: 0 };
  const defendedByCase = { 0: 0, 1: 0, 2: 0, 3: 0 };
  const byRepo = {};
  let totalChallengers = 0;
  let deviationNonZero = 0;
  let floorApplied = 0;
  // Par cas, jamais un compteur global (finding 3) : l'outcome est « jamais
  // en cas 0 » (§ Portée 1), donc le cas 0 n'a AUCUNE clé ici — une passe en
  // cas 0 sans outcome n'est pas un arbitrage abandonné, c'est l'attendu.
  const passesWithoutOutcome = { 1: 0, 2: 0, 3: 0 };

  function sameLot(a, b) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]);
  }

  // Chaque `outcome` n'est apparié qu'UNE fois (finding 1) : `used` empêche
  // deux `spawn` de même date+lot (une passe rejouée) de partager le même
  // rendement. Priorité à l'égalité date+lot, repli sur le lot seul parmi les
  // `outcome` encore disponibles (finding 2, cf. en-tête de fichier).
  const used = new Array(outcomes.length).fill(false);
  function takeOutcome(spawn) {
    let idx = outcomes.findIndex((o, i) => !used[i] && o.date === spawn.date && sameLot(o.lot, spawn.lot));
    if (idx === -1) {
      idx = outcomes.findIndex((o, i) => !used[i] && sameLot(o.lot, spawn.lot));
    }
    if (idx === -1) return null;
    used[idx] = true;
    return outcomes[idx];
  }

  for (const spawn of filtered) {
    byCase[spawn.case] = (byCase[spawn.case] || 0) + 1;
    totalChallengers += spawn.challengers;
    if (spawn.deviation !== 0) deviationNonZero += 1;
    if (spawn.floorApplied) floorApplied += 1;
    byRepo[spawn.repo] = (byRepo[spawn.repo] || 0) + 1;

    if (spawn.case === 0) continue; // jamais d'outcome en cas 0 — pas « sans outcome »

    const outcome = takeOutcome(spawn);
    if (!outcome) {
      passesWithoutOutcome[spawn.case] = (passesWithoutOutcome[spawn.case] || 0) + 1;
      continue;
    }
    revisedByCase[spawn.case] = (revisedByCase[spawn.case] || 0) + outcome.revised;
    defendedByCase[spawn.case] = (defendedByCase[spawn.case] || 0) + outcome.defended;
  }

  return {
    measured: true,
    firstRecordDate,
    lastRecordDate,
    since: since ?? null,
    passes: filtered.length,
    byCase,
    totalChallengers,
    deviationNonZero,
    floorApplied,
    byRepo,
    revisedByCase,
    defendedByCase,
    passesWithoutOutcome,
  };
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function mainSpawn(args, root, deps) {
  const record = buildSpawnRecord(args, { now: deps.now });
  try {
    const written = writeUniqueFile(root, challengeRecordPath(record), record, { fs: deps.fs });
    return { code: 0, stdout: `${written}\n` };
  } catch (err) {
    return { code: 1, stderr: `échec d'écriture de la fiche spawn : ${err.message}\n` };
  }
}

function mainOutcome(args, root, deps) {
  const record = buildOutcomeRecord(args, { now: deps.now });
  try {
    const written = writeUniqueFile(root, challengeRecordPath(record), record, { fs: deps.fs });
    return { code: 0, stdout: `${written}\n` };
  } catch (err) {
    return { code: 1, stderr: `échec d'écriture de la fiche outcome : ${err.message}\n` };
  }
}

/**
 * Résolution de la racine PROPRE à `summary` : `<home>/sdd-metrics`, s'il
 * existe et est un répertoire — SANS exiger `.git` (D4 : c'est une lecture,
 * pas une écriture, `resolveMetricsRoot` de `write.mjs` n'est donc PAS
 * réutilisée ici — elle exige `.git`, ce qui romprait « `summary` sur une
 * racine sans `.git` mais avec `challenges/` → lit »).
 */
function resolveSummaryRoot(homedir, fsx) {
  if (typeof homedir !== 'string' || homedir.length === 0) return null;
  const root = path.join(homedir, METRICS_DIR_NAME);
  try {
    const stat = fsx.statSync(root);
    if (!stat.isDirectory()) return null;
  } catch {
    return null;
  }
  return root;
}

function mainSummary(args, deps) {
  const homedir = deps.homedir || os.homedir();
  const fsx = deps.fs || fs;
  const root = resolveSummaryRoot(homedir, fsx);
  if (!root) {
    return { code: 0, stdout: `${JSON.stringify({ measured: false, reason: '~/sdd-metrics absent' }, null, 2)}\n` };
  }
  const { exists, records, unreadable, rejected } = readRecords(root, { fs: fsx });
  if (!exists) {
    return {
      code: 0,
      stdout: `${JSON.stringify({ measured: false, reason: 'challenges/ absent' }, null, 2)}\n`,
    };
  }
  const stats = summarize(records, { since: args.since });
  return { code: 0, stdout: `${JSON.stringify({ ...stats, unreadable, rejected }, null, 2)}\n` };
}

/**
 * Codes de sortie :
 *   0 — écrit (chemin absolu sur stdout), ou `summary` (toujours un JSON)
 *   0 — no-op des verbes d'écriture : `~/sdd-metrics` absent ou sans `.git`
 *       (motif sur stderr)
 *   1 — argument requis manquant, valeur hors énuméré, verbe inconnu/absent
 */
export function main(argv = process.argv.slice(2), deps = {}) {
  const fsx = deps.fs || fs;
  const homedir = deps.homedir || os.homedir();

  const parsed = parseArgs(argv);
  if (!parsed.ok) {
    return { code: 1, stderr: `${parsed.error}\n` };
  }

  if (parsed.verb === 'summary') {
    return mainSummary(parsed.args, { fs: fsx, homedir });
  }

  const { root, reason } = resolveMetricsRoot(homedir, { fs: fsx });
  if (!root) {
    return { code: 0, stderr: `${reason}\n` };
  }

  if (parsed.verb === 'spawn') return mainSpawn(parsed.args, root, { fs: fsx, now: deps.now });
  return mainOutcome(parsed.args, root, { fs: fsx, now: deps.now });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const r = main();
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr);
  process.exitCode = r.code;
}
