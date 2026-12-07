// SKILL-184 — le bloc de hook backlog partagé (specs/skill-184.md, § Portée 3).
// `parseShipIds`, `shipPaths` et la séquence `hook <event>` → `git add` + `git
// commit --only` → constat `<EVENT> NON COMMITE` sont DÉPLACÉS de
// `tools/flow/deploy.mjs` (SKILL-183), paramétrés par l'événement (`merge`,
// `ship`) et le checkout (`cwd`). `deploy.mjs` ré-exporte les deux helpers.
//
// Même contrat que le bloc bash de l'Étape 4.0 de `commands/deploy.md` (ceux
// des Étapes 4.5/4.6 de `commands/send.md`, supprimés par SKILL-233, n'ont plus
// d'autre domicile qu'ici) : gardé par la présence de l'outil (no-op total
// s'il est absent), il ne BLOQUE JAMAIS — aucune exception ne sort d'ici, et
// rien de ce qu'il fait ne change le code de sortie de l'appelant (tolérance
// INFRA-11). Le commit est CHIRURGICAL : `backlog.json`, les specs réellement
// transitionnées (chemin lu dans `backlog.json`, jamais recalculé depuis l'id),
// `specs/backlog.md` s'il existe — rien d'autre, sur un checkout partagé.
//
// SKILL-235 (specs/skill-235.md, D2) : la séquence de commit est extraite en
// `commitTransitions`, partagée avec `backlog-transition.mjs` (verbes `start`
// et `unstart` de `/sdd-run-ticket`) ; `runBacklogHook` gagne un `message`
// optionnel et rend le code du hook, pour distinguer « échec » de « sans
// transition ». Ses appelants `send.mjs` et `deploy.mjs` sont inchangés.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync as nodeSpawnSync } from 'node:child_process';
import { sansBom } from './config.mjs';
import { gitRunner, relayeur } from './proc.mjs';

// MÊME grammaire que le `sed` du bloc bash de l'Étape 4.0 de deploy.md :
//   s/^\[backlog:hook\] \([A-Z][A-Z0-9]*\(-[A-Za-z0-9]\{1,\}\)\{1,\}\) : .*/\1/p
// Ancrée majuscule : la ligne de service « [backlog:hook] ship : rien à faire »
// (event en minuscules) ne matche pas. Tenue identique par un test de parité
// qui joue le `sed` extrait tel quel (flow-deploy-coherence) ; côté `/send`,
// ce code est la seule référence depuis SKILL-233.
const HOOK_LINE_RE = /^\[backlog:hook\] ([A-Z][A-Z0-9]*(?:-[A-Za-z0-9]+)+) : /;

/** Ids réellement transitionnés, lus dans la sortie de `hook <event>`. */
export function parseShipIds(sortieHook) {
  const ids = [];
  for (const ligne of String(sortieHook ?? '').split('\n')) {
    const m = HOOK_LINE_RE.exec(ligne);
    if (m) ids.push(m[1]);
  }
  return ids;
}

/**
 * Chemin de chaque spec lu dans `backlog.json` (champ `file`), jamais recalculé
 * depuis l'id. `{ paths, warnings }` : un avertissement par id sans entrée.
 * `backlogJson` est le contenu PARSÉ (ou `null` s'il est illisible).
 */
export function shipPaths(ids, backlogJson) {
  const tickets = Array.isArray(backlogJson?.tickets) ? backlogJson.tickets : [];
  const paths = [];
  const warnings = [];
  for (const id of ids) {
    const t = tickets.find((x) => x && x.id === id);
    if (t && typeof t.file === 'string' && t.file !== '') paths.push(t.file);
    else warnings.push(`[backlog] ⚠️ ${id} : aucune entrée dans backlog.json — spec non commitée`);
  }
  return { paths, warnings };
}

/**
 * La SÉQUENCE DE COMMIT partagée (SKILL-235, D2) : chemins dérivés de `ids`
 * (lus dans `backlog.json` de `cwd`, jamais recalculés) → `git add` → `git diff
 * --cached --quiet` → `git commit -q --only -m <message>` → constat `<LABEL>
 * NON COMMITE`. Une seule copie, appelée par `runBacklogHook` (hooks `start`,
 * `merge`, `ship`) et par `backlog-transition.mjs unstart` (dont l'id est le
 * seul `--ticket` : `set` n'émet aucune ligne `[backlog:hook]`).
 *
 * Rend `{ paths, commit, sale }` :
 * - `paths` — les chemins nommés au commit (`[]` : aucune spec trouvée dans
 *   `backlog.json`, rien n'est tenté — `commit: null`) ;
 * - `commit` — `'fait'` (commit en code 0), `'echec'` (commit en code non
 *   nul), `'rien'` (rien de stagé sur ces chemins), ou `null` ;
 * - `sale` — la sortie de `status --porcelain` sur ces chemins après coup
 *   (`''` : propres).
 *
 * Les exceptions (git introuvable…) REMONTENT : c'est l'appelant qui choisit
 * de les avaler (`runBacklogHook`) ou de sortir en 1 (`backlog-transition`).
 *
 * `deps` : `spawnSync`, `fs`, `stdout`, `stderr`.
 */
export function commitTransitions(ids, { cwd, message, label, deps = {} } = {}) {
  const spawn = deps.spawnSync || nodeSpawnSync;
  const fsx = deps.fs || fs;
  const stdout = deps.stdout || ((s) => process.stdout.write(s));
  const stderr = deps.stderr || ((s) => process.stderr.write(s));
  const say = (s) => stdout(`${s}\n`);
  const git = gitRunner(cwd, { spawnSync: spawn });
  const relayer = relayeur(stdout, stderr);

  let backlog = null;
  try {
    // BOM toléré, comme le `require('./backlog.json')` des blocs bash.
    backlog = JSON.parse(sansBom(fsx.readFileSync(path.join(cwd, 'backlog.json'), 'utf8')));
  } catch {
    backlog = null;
  }
  const { paths, warnings } = shipPaths(ids, backlog);
  for (const w of warnings) say(w);
  if (paths.length === 0) return { paths: [], commit: null, sale: '' };

  const tous = ['backlog.json', ...paths];
  if (fsx.existsSync(path.join(cwd, 'specs', 'backlog.md'))) tous.push('specs/backlog.md');
  relayer(git('add', '--', ...tous));
  // `--only` : un `git commit` nu committe TOUT l'index, donc ce qu'une
  // session voisine y aurait stagé.
  let commit = 'rien';
  if (git('diff', '--cached', '--quiet', '--', ...tous).status !== 0) {
    const c = git('commit', '-q', '--only', '-m', message, '--', ...tous);
    relayer(c);
    commit = c.status === 0 ? 'fait' : 'echec';
  }
  const sale = git('--no-optional-locks', 'status', '--porcelain', '--', ...tous).stdout;
  if (sale.trim()) {
    say(`${label} NON COMMITE — les transitions ne sont PAS commitées :\n${sale.replace(/\n$/, '')}`);
  }
  return { paths: tous, commit, sale };
}

/**
 * Lance `<execPath> <backlogTool> hook <event> [...args]` avec cwd = `cwd`,
 * puis committe — dans ce même `cwd` — les seuls chemins transitionnés, en
 * `message` (défaut `chore(backlog): <event>`). Rend `{ ran, ids, out }`
 * (`ran: false` : outil absent ; `out` : la sortie standard du bundle, `''`
 * s'il n'a pas tourné) ; quand le hook a tourné, aussi `code` (son code de
 * sortie, `null` s'il n'a pas pu être lancé), `commit` (le résultat de
 * `commitTransitions`, `null` sans id transitionné) et `erreur` (le message
 * d'une exception avalée, sinon `null`).
 *
 * `args` (SKILL-196) : ajoutés après l'événement — `['--upto', X]` pour le
 * ship borné de `deploy.mjs` en mode snapshot. Défaut `[]` : `send.mjs` et le
 * mode historique de `deploy.mjs` appellent sans, et ignorent `out`.
 *
 * `message` (SKILL-235) : `backlog-transition.mjs start` committe en
 * `chore(backlog): start <ID>`. `send.mjs` et `deploy.mjs` n'en passent pas ;
 * leur message et leur conduite sont inchangés.
 *
 * `commitSurEchec` (SKILL-235, revue finding 2) : `true` par défaut — la
 * conduite de `send.mjs`/`deploy.mjs`, qui committent les ids lus même quand
 * le hook sort en code non nul (« la séquence continue »). `false` pour
 * `backlog-transition.mjs start`, dont le contrat est « hook en échec → aucun
 * commit » : les ids restent rendus (`ids`), rien n'est stagé ni commité
 * (`commit: null`).
 *
 * `deps` : `spawnSync`, `fs`, `execPath`, `backlogTool`, `stdout`, `stderr`.
 */
export function runBacklogHook(event, { cwd, args = [], message, commitSurEchec = true, deps = {} } = {}) {
  const spawn = deps.spawnSync || nodeSpawnSync;
  const fsx = deps.fs || fs;
  const execPath = deps.execPath || process.execPath;
  const backlogTool = deps.backlogTool || path.join(os.homedir(), '.claude', 'tools', 'backlog', 'backlog.mjs');
  const stdout = deps.stdout || ((s) => process.stdout.write(s));
  const stderr = deps.stderr || ((s) => process.stderr.write(s));
  const err = (s) => stderr(`${s}\n`);

  let ids = [];
  let out = '';
  let code = null;
  let commit = null;
  let erreur = null;
  try {
    if (!fsx.existsSync(backlogTool)) return { ran: false, ids, out };
    const h = spawn(execPath, [backlogTool, 'hook', event, ...args], { cwd, encoding: 'utf8' });
    out = String(h.stdout ?? '');
    code = h.error ? null : h.status ?? null;
    if (out) stdout(out.endsWith('\n') ? out : `${out}\n`);
    if (h.stderr) stderr(String(h.stderr));
    const echec = Boolean(h.error) || h.status !== 0;
    if (echec) {
      err(
        `[backlog] ⚠️ hook ${event} en échec (${h.error ? h.error.message : `code ${h.status}`}) — ` +
          (commitSurEchec ? 'la séquence continue.' : 'rien n’est commité.')
      );
    }
    ids = parseShipIds(out);
    if (ids.length > 0 && (commitSurEchec || !echec)) {
      commit = commitTransitions(ids, {
        cwd,
        message: message ?? `chore(backlog): ${event}`,
        label: event.toUpperCase(),
        deps: { spawnSync: spawn, fs: fsx, stdout, stderr },
      });
    }
  } catch (e) {
    erreur = e.message;
    err(`[backlog] ⚠️ ${event} : ${e.message} — la séquence continue.`);
  }
  return { ran: true, ids, out, code, commit, erreur };
}
