// SKILL-184 — l'exécuteur de vérifications partagé (`tools/flow/steps.mjs`,
// specs/skill-184.md, § Portée 2 et § Tests).
//
// Nommé d'après son SUJET : `runSteps`, le lanceur de scripts npm extrait de
// `tools/flow/deploy.mjs` — une étape par nom, dans l'ordre, arrêt au premier
// rouge, un log par étape. `deploy.mjs` (SKILL-183) et `send.mjs` (SKILL-184,
// `--reverify`) le partagent ; la sortie de `deploy.mjs` est tenue inchangée
// par ses propres tests (`flow-deploy-coherence`).
//
// Processus simulés (`spawnSync` injecté) ; logs écrits dans un dossier
// temporaire par test, jamais dans l'arbre de ce dépôt.
//
// ⚠️ Convention D3 : chaque assertion porte en commentaire la MUTATION qui doit
// la faire rougir.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, afterEach } from 'vitest';
import { runSteps, spawnNpm, runNpmLogged, motif, rapporterEchec } from '../tools/flow/steps.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const dossiers = [];
function tmp(prefixe) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefixe));
  dossiers.push(d);
  return d;
}
afterEach(() => {
  while (dossiers.length) fs.rmSync(dossiers.pop(), { recursive: true, force: true });
});

const lignes60 = Array.from({ length: 60 }, (_, i) => `ligne-${String(i + 1).padStart(3, '0')}`).join('\n') + '\n';

/**
 * `scripts` : { nom: { code, signal, out, error } } — `out` est écrit dans le
 * descripteur de log reçu (stdio[1]).
 */
function banc(scripts, opts = {}) {
  const cwd = tmp('skill184-steps-cwd-');
  const tmpdir = tmp('skill184-steps-logs-');
  const calls = [];
  let out = '';
  let err = '';
  let t = 0;
  const pas = opts.pas ?? [];
  function spawnSync(cmd, a, b) {
    const args = Array.isArray(a) ? a : [];
    const o = (Array.isArray(a) ? b : a) ?? {};
    calls.push({ cmd, args, opts: o });
    let nom = null;
    if (cmd === 'npm' && args[0] === 'run') nom = args[1];
    else if (/^npm run /.test(cmd)) nom = cmd.slice('npm run '.length);
    if (nom === null) throw new Error(`processus inattendu : ${cmd} ${args.join(' ')}`);
    const s = scripts[nom] ?? {};
    const fd = o.stdio?.[1];
    if (typeof fd === 'number') fs.writeSync(fd, s.out ?? `sortie de ${nom}\n`);
    if (s.error) return { error: new Error(s.error), status: null, signal: null };
    return { status: s.signal ? null : s.code ?? 0, signal: s.signal ?? null, stdout: null, stderr: null };
  }
  const deps = {
    spawnSync,
    fs,
    platform: opts.platform ?? 'linux',
    tmpdir,
    now: () => {
      const v = t;
      t += pas.length ? pas.shift() : 100;
      return v;
    },
    out: (s) => {
      out += s;
    },
  };
  if (opts.err) {
    deps.err = (s) => {
      err += s;
    };
  }
  return { deps, cwd, tmpdir, calls, out: () => out, err: () => err };
}

describe('SKILL-184 — runSteps : ordre, arrêt, sortie', () => {
  // ⚠️ Mutation : trier les noms, ou retirer les lignes ▶/✓ → rouge.
  it('tout vert → { ok: true }, ordre déclaré, ▶ puis ✓ (durée) par étape', () => {
    const b = banc({ zeta: {}, alpha: {}, mid: {} });
    const r = runSteps(['zeta', 'alpha', 'mid'], { cwd: b.cwd, deps: b.deps });
    expect(r).toEqual({ ok: true });
    expect(b.calls.map((c) => c.args[1])).toEqual(['zeta', 'alpha', 'mid']);
    const out = b.out();
    for (const n of ['zeta', 'alpha', 'mid']) {
      expect(out).toContain(`▶ ${n}\n`);
      expect(out).toMatch(new RegExp(`✓ ${n} \\(\\d+\\.\\d s\\)\\n`));
    }
    expect(out.indexOf('▶ zeta')).toBeLessThan(out.indexOf('✓ zeta'));
    expect(out.indexOf('✓ zeta')).toBeLessThan(out.indexOf('▶ alpha'));
  });

  // ⚠️ Mutation : lancer les processus dans un autre répertoire que `cwd` → rouge.
  it('chaque étape est lancée avec cwd = le cwd reçu', () => {
    const b = banc({ a: {}, b: {} });
    runSteps(['a', 'b'], { cwd: b.cwd, deps: b.deps });
    for (const c of b.calls) expect(c.opts.cwd).toBe(b.cwd);
  });

  // ⚠️ Mutation : ne pas s'arrêter au premier rouge → rouge.
  it('deuxième étape rouge → troisième jamais lancée', () => {
    const b = banc({ premier: {}, second: { code: 7 }, troisieme: {} });
    const r = runSteps(['premier', 'second', 'troisieme'], { cwd: b.cwd, deps: b.deps });
    expect(r.ok).toBe(false);
    expect(b.calls.map((c) => c.args[1])).toEqual(['premier', 'second']);
  });

  // ⚠️ Mutation : omettre un champ de `failed`, ou mal calculer la durée → rouge.
  it('rouge → failed complet : name, code, signal null, durationMs, logPath, tail', () => {
    // now(), deux appels par étape : 0 (t0 de premier), 100 (fin de premier),
    // 200 (t0 de second), 2700 (fin de second) — 2500 ms pour second.
    const b = banc({ premier: {}, second: { code: 7, out: lignes60 } }, { pas: [100, 100, 2500] });
    const r = runSteps(['premier', 'second'], { cwd: b.cwd, deps: b.deps });
    expect(r.ok).toBe(false);
    expect(Object.keys(r.failed).sort()).toEqual(['code', 'durationMs', 'logPath', 'name', 'signal', 'tail']);
    expect(r.failed.name).toBe('second');
    expect(r.failed.code).toBe(7);
    expect(r.failed.signal).toBeNull();
    expect(r.failed.durationMs).toBe(2500);
    expect(b.out()).toContain('✗ second : code 7 (2.5 s)');
    expect(fs.existsSync(r.failed.logPath)).toBe(true);
    // 40 dernières lignes : ligne-021 → ligne-060, pas ligne-020.
    expect(r.failed.tail.split('\n')).toHaveLength(40);
    expect(r.failed.tail.startsWith('ligne-021')).toBe(true);
    expect(r.failed.tail.endsWith('ligne-060')).toBe(true);
  });

  // ⚠️ Mutation : traiter un signal comme `code 1`, ou perdre son nom → rouge.
  it('tuée par un signal → code null, signal nommé, motif « signal SIGTERM »', () => {
    const b = banc({ a: { signal: 'SIGTERM' } });
    const r = runSteps(['a'], { cwd: b.cwd, deps: b.deps });
    expect(r.ok).toBe(false);
    expect(r.failed.code).toBeNull();
    expect(r.failed.signal).toBe('SIGTERM');
    expect(b.out()).toMatch(/✗ a : signal SIGTERM \(/);
  });

  // ⚠️ Mutation : laisser `r.error` sans trace dans le log, ou le lire comme vert → rouge.
  it('lancement impossible (`error`) → code 1, motif écrit dans le log', () => {
    const b = banc({ a: { error: 'spawn npm ENOENT' } });
    const r = runSteps(['a'], { cwd: b.cwd, deps: b.deps });
    expect(r.ok).toBe(false);
    expect(r.failed.code).toBe(1);
    expect(fs.readFileSync(r.failed.logPath, 'utf8')).toContain('lancement impossible : spawn npm ENOENT');
  });

  // ⚠️ Mutation : faire réimprimer la fin du log, ou imprimer deux fois la
  // ligne ✗ (une par runSteps, une par l'appelant) → rouge.
  it('lignes imprimées une seule fois', () => {
    const b = banc({ premier: {}, second: { code: 3, out: 'UNIQUE-MARQUEUR\n' } });
    runSteps(['premier', 'second'], { cwd: b.cwd, deps: b.deps });
    const compte = (aiguille) => b.out().split(aiguille).length - 1;
    expect(compte('▶ premier')).toBe(1);
    expect(compte('✓ premier')).toBe(1);
    expect(compte('▶ second')).toBe(1);
    expect(compte('✗ second')).toBe(1);
    expect(compte('Log complet :')).toBe(1);
    expect(compte('UNIQUE-MARQUEUR')).toBe(1);
  });

  // ⚠️ Mutation : envoyer les lignes d'échec sur `out` quand `err` est fourni → rouge.
  it('`deps.err` fourni → ▶/✓ sur out, lignes d’échec sur err', () => {
    const b = banc({ a: {}, b: { code: 2 } }, { err: true });
    runSteps(['a', 'b'], { cwd: b.cwd, deps: b.deps });
    expect(b.out()).toContain('▶ a');
    expect(b.out()).toContain('✓ a');
    expect(b.out()).not.toContain('✗ b');
    expect(b.err()).toContain('✗ b : code 2');
    expect(b.err()).toContain('Log complet :');
  });
});

describe('SKILL-230 — runSteps : option env', () => {
  // ⚠️ Mutation : ne pas transmettre `env` au spawnSync → rouge.
  it('env reçu → transmis au spawnSync de chaque étape', () => {
    const b = banc({ a: {}, b: {} });
    const env = { ...process.env, VITEST_MAX_WORKERS: '8' };
    runSteps(['a', 'b'], { cwd: b.cwd, deps: b.deps, env });
    expect(b.calls).toHaveLength(2);
    for (const c of b.calls) expect(c.opts.env).toBe(env);
  });

  // ⚠️ Mutation : poser un `env` par défaut (même vide) → l'environnement
  // hérité n'est plus celui du processus → rouge.
  it('sans env → aucune clé env passée (héritage du processus)', () => {
    const b = banc({ a: {} });
    runSteps(['a'], { cwd: b.cwd, deps: b.deps });
    expect('env' in b.calls[0].opts).toBe(false);
  });
});

// SKILL-278 (specs/skill-278.md, § Portée 2) — `args` : des arguments ajoutés
// après `--` au `npm run` d'une étape nommée (la suite ciblée de `verify.mjs`).
describe('SKILL-278 — runSteps : option args', () => {
  const SHA = 'a'.repeat(40);

  // ⚠️ Mutation : ignorer `args`, les ajouter sans `--`, ou à toutes les
  // étapes → rouge.
  it('args pour une étape → `npm run <étape> -- <args>` ; les autres sans argument', () => {
    const b = banc({ typecheck: {}, test: {}, lint: {} });
    const r = runSteps(['typecheck', 'test', 'lint'], {
      cwd: b.cwd,
      deps: b.deps,
      args: { test: ['--changed', SHA, '--passWithNoTests'] },
    });
    expect(r).toEqual({ ok: true });
    expect(b.calls.map((c) => c.args)).toEqual([
      ['run', 'typecheck'],
      ['run', 'test', '--', '--changed', SHA, '--passWithNoTests'],
      ['run', 'lint'],
    ]);
  });

  // ⚠️ Mutation : joindre les arguments sans l'aiguillage de spawnNpm sous
  // win32 → rouge.
  it('win32 → chaîne unique `npm run test -- --changed <sha> --passWithNoTests`', () => {
    const b = banc({ test: {} }, { platform: 'win32' });
    runSteps(['test'], { cwd: b.cwd, deps: b.deps, args: { test: ['--changed', SHA, '--passWithNoTests'] } });
    expect(b.calls[0].cmd).toBe(`npm run test -- --changed ${SHA} --passWithNoTests`);
    expect(b.calls[0].opts.shell).toBe(true);
  });

  // Non-régression : sans `args`, les appels sont ceux d'avant ce ticket.
  // ⚠️ Mutation : poser un `--` vide par défaut → rouge.
  it('sans args → `npm run <nom>` nu pour chaque étape', () => {
    const b = banc({ a: {}, b: {} });
    runSteps(['a', 'b'], { cwd: b.cwd, deps: b.deps });
    expect(b.calls.map((c) => c.args)).toEqual([
      ['run', 'a'],
      ['run', 'b'],
    ]);
    const bw = banc({ a: {} }, { platform: 'win32' });
    runSteps(['a'], { cwd: bw.cwd, deps: bw.deps, args: {} });
    expect(bw.calls[0].cmd).toBe('npm run a');
  });

  // Sous win32, `spawnNpm` joint ses arguments en une chaîne de SHELL : un
  // argument hors du jeu sûr y injecterait une commande. ⚠️ Mutation : retirer
  // le contrôle (ou ne le faire qu'après la première étape) → rouge.
  for (const [nom, mauvais] of [
    ['esperluette', ['--changed', 'abc&calc']],
    ['espace', ['--changed', 'a b']],
    ['point-virgule', ['--x;rm']],
    ['chaîne vide', ['']],
    ['non-chaîne', [3]],
  ]) {
    it(`argument hors du jeu sûr (${nom}) → erreur levée, rien joué`, () => {
      const b = banc({ a: {}, test: {} });
      expect(() => runSteps(['a', 'test'], { cwd: b.cwd, deps: b.deps, args: { test: mauvais } })).toThrow();
      expect(b.calls).toEqual([]);
      expect(fs.readdirSync(b.tmpdir)).toEqual([]);
    });
  }

  // Une clé qui ne nomme aucune étape jouée serait avalée en silence.
  // ⚠️ Mutation : ignorer une clé inconnue → rouge.
  it('clé de args qui ne nomme aucune étape → erreur levée, rien joué', () => {
    const b = banc({ a: {} });
    expect(() => runSteps(['a'], { cwd: b.cwd, deps: b.deps, args: { tset: ['--x'] } })).toThrow(/tset/);
    expect(b.calls).toEqual([]);
  });
});

describe('SKILL-184 — runSteps : logs', () => {
  // ⚠️ Mutation : un log unique pour toutes les étapes → rouge (sortie du premier présente).
  it('log par étape : le log de l’étape rouge ne porte que CETTE étape, en entier', () => {
    const b = banc({ premier: { out: 'SORTIE-DU-PREMIER\n' }, second: { code: 7, out: lignes60 } });
    const r = runSteps(['premier', 'second'], { cwd: b.cwd, deps: b.deps });
    const contenu = fs.readFileSync(r.failed.logPath, 'utf8');
    expect(contenu).toContain('ligne-001');
    expect(contenu).toContain('ligne-060');
    expect(contenu).not.toContain('SORTIE-DU-PREMIER');
    expect(b.out()).toContain(`Log complet : ${r.failed.logPath}`);
  });

  // ⚠️ Mutation : supprimer le dossier de logs sur rouge → rouge.
  it('rouge → dossier de logs conservé, sous le tmpdir injecté', () => {
    const b = banc({ a: { code: 1 } });
    const r = runSteps(['a'], { cwd: b.cwd, deps: b.deps });
    expect(fs.readdirSync(b.tmpdir)).toHaveLength(1);
    expect(r.failed.logPath.startsWith(b.tmpdir)).toBe(true);
  });

  // ⚠️ Mutation : laisser le dossier de logs après un run vert → rouge.
  it('vert → dossier de logs supprimé', () => {
    const b = banc({ a: {}, b: {} });
    runSteps(['a', 'b'], { cwd: b.cwd, deps: b.deps });
    expect(fs.readdirSync(b.tmpdir)).toEqual([]);
  });

  // ⚠️ Mutation : ignorer le préfixe reçu → rouge (deploy.mjs garde `flow-deploy-`).
  it('le dossier de logs porte le préfixe reçu', () => {
    const b = banc({ a: { code: 1 } });
    runSteps(['a'], { cwd: b.cwd, deps: b.deps, prefix: 'flow-xyz-' });
    expect(fs.readdirSync(b.tmpdir)[0].startsWith('flow-xyz-')).toBe(true);
  });
});

describe('SKILL-184 — runSteps : plateforme', () => {
  // ⚠️ Mutation : `shell: true` avec tableau sous win32, ou sans shell → rouge.
  it('win32 → chaîne unique `npm run <nom>` avec shell: true', () => {
    const b = banc({ 'lint:ratchet': {} }, { platform: 'win32' });
    runSteps(['lint:ratchet'], { cwd: b.cwd, deps: b.deps });
    const [c] = b.calls;
    expect(c.cmd).toBe('npm run lint:ratchet');
    expect(c.args).toEqual([]);
    expect(c.opts.shell).toBe(true);
  });

  // ⚠️ Mutation : lancer en shell ailleurs que sous win32 → rouge.
  it('autre plateforme → `npm` + ["run", nom], sans shell', () => {
    const b = banc({ build: {} }, { platform: 'linux' });
    runSteps(['build'], { cwd: b.cwd, deps: b.deps });
    const [c] = b.calls;
    expect(c.cmd).toBe('npm');
    expect(c.args).toEqual(['run', 'build']);
    expect(c.opts.shell).toBeFalsy();
  });

  // Logs par DESCRIPTEUR de fichier, pas par `encoding`/pipe : ⚠️ Mutation :
  // passer `stdio: 'pipe'` et réécrire la sortie après coup → rouge.
  it('stdout et stderr de l’étape vont au même descripteur de log', () => {
    const b = banc({ a: {} });
    runSteps(['a'], { cwd: b.cwd, deps: b.deps });
    const [c] = b.calls;
    expect(c.opts.stdio[0]).toBe('ignore');
    expect(typeof c.opts.stdio[1]).toBe('number');
    expect(c.opts.stdio[2]).toBe(c.opts.stdio[1]);
  });
});

// ---------------------------------------------------------------------------
// Finding 4 de la gate : le lanceur est PARTAGÉ, pas recopié. Les briques de
// `runSteps` sont exportées (`spawnNpm`, `runNpmLogged`, `motif`,
// `rapporterEchec`) et `send.mjs` (cohérence, `npm install`) les emploie.

/** Un `spawnSync` simulé qui écrit `out` dans le descripteur reçu. */
function faux(reponse = {}) {
  const calls = [];
  function spawnSync(cmd, a, b) {
    const args = Array.isArray(a) ? a : [];
    const o = (Array.isArray(a) ? b : a) ?? {};
    calls.push({ cmd, args, opts: o });
    const fd = o.stdio?.[1];
    if (typeof fd === 'number' && reponse.out) fs.writeSync(fd, reponse.out);
    if (reponse.error) return { error: new Error(reponse.error), status: null, signal: null };
    return { status: reponse.signal ? null : reponse.code ?? 0, signal: reponse.signal ?? null, stdout: '', stderr: '' };
  }
  return { spawnSync, calls };
}

describe('SKILL-184 — spawnNpm : l’aiguillage de plateforme, en un seul endroit', () => {
  // ⚠️ Mutation : tableau d'arguments avec shell: true sous win32 → rouge.
  it('win32 → chaîne unique `npm <args>`, shell: true, options transmises', () => {
    const f = faux();
    spawnNpm(['test', '--', 'coherence', '--passWithNoTests'], {
      cwd: '/x',
      deps: { spawnSync: f.spawnSync, platform: 'win32' },
      encoding: 'utf8',
    });
    const [c] = f.calls;
    expect(c.cmd).toBe('npm test -- coherence --passWithNoTests');
    expect(c.args).toEqual([]);
    expect(c.opts).toMatchObject({ cwd: '/x', shell: true, encoding: 'utf8' });
  });

  // ⚠️ Mutation : lancer en shell hors win32 → rouge.
  it('autre plateforme → `npm` + tableau, sans shell', () => {
    const f = faux();
    spawnNpm(['install'], { cwd: '/x', deps: { spawnSync: f.spawnSync, platform: 'linux' }, encoding: 'utf8' });
    const [c] = f.calls;
    expect(c.cmd).toBe('npm');
    expect(c.args).toEqual(['install']);
    expect(c.opts.shell).toBeFalsy();
    expect(c.opts).toMatchObject({ cwd: '/x', encoding: 'utf8' });
  });
});

describe('SKILL-184 — runNpmLogged : une commande npm, sa sortie dans un log', () => {
  // ⚠️ Mutation : `stdio: 'pipe'`, ou stderr hors du log → rouge.
  it('stdout et stderr au même descripteur, sortie écrite dans le log, code rendu', () => {
    const d = tmp('skill184-npmlog-');
    const logFile = path.join(d, 'x.log');
    const f = faux({ code: 4, out: 'SORTIE\n' });
    const r = runNpmLogged(['test'], { cwd: d, logFile, deps: { spawnSync: f.spawnSync, fs, platform: 'linux' } });
    expect(r).toEqual({ code: 4, signal: null });
    const [c] = f.calls;
    expect(c.opts.stdio[0]).toBe('ignore');
    expect(typeof c.opts.stdio[1]).toBe('number');
    expect(c.opts.stdio[2]).toBe(c.opts.stdio[1]);
    expect(c.opts.cwd).toBe(d);
    expect(fs.readFileSync(logFile, 'utf8')).toBe('SORTIE\n');
  });

  // ⚠️ Mutation : perdre le nom du signal → rouge.
  it('tuée par un signal → code null, signal nommé', () => {
    const d = tmp('skill184-npmlog-');
    const f = faux({ signal: 'SIGKILL' });
    const r = runNpmLogged(['test'], { cwd: d, logFile: path.join(d, 'x.log'), deps: { spawnSync: f.spawnSync, fs } });
    expect(r).toEqual({ code: null, signal: 'SIGKILL' });
  });

  // ⚠️ Mutation : lire un lancement impossible comme vert, ou le taire → rouge.
  it('lancement impossible → code 1, motif écrit dans le log', () => {
    const d = tmp('skill184-npmlog-');
    const logFile = path.join(d, 'x.log');
    const f = faux({ error: 'spawn npm ENOENT' });
    const r = runNpmLogged(['test'], { cwd: d, logFile, deps: { spawnSync: f.spawnSync, fs } });
    expect(r.code).toBe(1);
    expect(fs.readFileSync(logFile, 'utf8')).toContain('lancement impossible : spawn npm ENOENT');
  });

  // ⚠️ Mutation : contourner spawnNpm (tableau sous win32) → rouge.
  it('win32 → passe par l’aiguillage de spawnNpm', () => {
    const d = tmp('skill184-npmlog-');
    const f = faux();
    runNpmLogged(['run', 'a'], { cwd: d, logFile: path.join(d, 'x.log'), deps: { spawnSync: f.spawnSync, fs, platform: 'win32' } });
    expect(f.calls[0].cmd).toBe('npm run a');
    expect(f.calls[0].opts.shell).toBe(true);
  });
});

describe('SKILL-184 — motif et rapporterEchec : le bloc d’échec, en un seul endroit', () => {
  // ⚠️ Mutation : écrire « code null » pour un signal → rouge.
  it('motif : code ou signal', () => {
    expect(motif(3, null)).toBe('code 3');
    expect(motif(null, 'SIGTERM')).toBe('signal SIGTERM');
  });

  // ⚠️ Mutation : retirer une ligne du bloc, ou rendre plus de 40 lignes → rouge.
  it('entête, « Log complet », 40 dernières lignes encadrées ; la fin est rendue', () => {
    const d = tmp('skill184-echec-');
    const logFile = path.join(d, 'x.log');
    fs.writeFileSync(logFile, lignes60);
    let sortie = '';
    const tail = rapporterEchec((s) => (sortie += `${s}\n`), '✗ ENTETE', logFile, fs);
    expect(tail.split('\n')).toHaveLength(40);
    expect(tail.startsWith('ligne-021')).toBe(true);
    expect(sortie).toBe(
      `✗ ENTETE\n  Log complet : ${logFile}\n  --- 40 dernières lignes ---\n${tail}\n  ---\n`
    );
  });

  // ⚠️ Mutation : laisser une exception sortir sur log illisible → rouge.
  it('log illisible → « (log illisible) »', () => {
    let sortie = '';
    const tail = rapporterEchec((s) => (sortie += `${s}\n`), '✗ X', path.join(tmp('skill184-echec-'), 'absent.log'), fs);
    expect(tail).toBe('(log illisible)');
    expect(sortie).toContain('(log illisible)');
  });
});

// ---------------------------------------------------------------------------
// SKILL-279 (specs/skill-279.md, § Portée 3, D4 à D6) — l'option `rejeu` : sur
// une étape rouge, le rejeu ciblé des fichiers rouges hors du diff, une fois,
// consigné dans `<git-common-dir>/flow-instables.jsonl`. Processus simulés,
// répertoire git commun simulé par un dossier temporaire.

// Lignes réelles d'un log rouge de vitest 5 sans TTY (constat du 2026-12-05,
// cf. l'en-tête de `flow-rejeu-coherence`), réduites à un fichier rouge.
const ROUGE = '__tests__/admin/excluded-users.test.ts';
const LIGNE_WORKERS = "[vitest] workers : 2 (base 4, pris par d'autres suites 2, occupation CPU 71 %)";
const LOG_UN_ROUGE = [
  LIGNE_WORKERS,
  ' RUN  v5.0.5 D:/whereismycard',
  ` ❯ |node| ${ROUGE} (4 tests | 1 failed) 10ms`,
  '⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯',
  ` FAIL  |node| ${ROUGE} > getExcludedUserIds (ADMIN-06) > retourne une liste vide si la variable est absente`,
  "AssertionError: expected [] to deeply equal [ 'ROUGE-1' ]",
  ' Test Files  1 failed | 9 passed (10)',
  '      Tests  1 failed | 40 passed (41)',
  '',
].join('\n');
const HEAD_SHA = 'b'.repeat(40);
const T0 = 1_764_950_000_000;

function bancRejeu(opts = {}) {
  const cwd = tmp('skill279-steps-cwd-');
  const tmpdir = tmp('skill279-steps-logs-');
  const gcd = tmp('skill279-steps-gcd-');
  const git = { commonDir: gcd, diffStatus: 0, diff: 'lib/x.ts\n', ...opts.git };
  const etape = { code: 1, out: LOG_UN_ROUGE, ...opts.etape };
  const rejeu = { code: 0, out: 'REJEU-VERT\n Test Files  1 passed (1)\n', ...opts.rejeu };
  const calls = [];
  let out = '';
  let err = '';
  let t = T0;
  function spawnSync(cmd, a, b) {
    const args = Array.isArray(a) ? a : [];
    const o = (Array.isArray(a) ? b : a) ?? {};
    calls.push({ cmd, args, opts: o });
    const ok = (stdout = '') => ({ status: 0, stdout, stderr: '' });
    if (cmd === 'git') {
      const j = args.join(' ');
      if (j === 'rev-parse --git-common-dir') return ok(`${git.commonDir}\n`);
      if (j === 'rev-parse HEAD') return ok(`${HEAD_SHA}\n`);
      if (args[0] === 'diff') {
        return git.diffStatus === 0 ? ok(git.diff) : { status: git.diffStatus, stdout: '', stderr: 'fatal: bad revision\n' };
      }
      throw new Error(`git inattendu : ${j}`);
    }
    let ligne = null;
    if (cmd === 'npm') ligne = args;
    else if (/^npm /.test(cmd)) ligne = cmd.split(' ').slice(1);
    if (ligne === null || ligne[0] !== 'run') throw new Error(`processus inattendu : ${cmd} ${args.join(' ')}`);
    const estRejeu = ligne.includes('--') && !ligne.includes('--changed');
    // SKILL-286 : `opts.etapes` règle une étape par son nom (`{ code, out,
    // rejeu }`) ; absente, l'étape prend `etape` / `rejeu` comme avant.
    const parNom = opts.etapes?.[ligne[1]];
    const s = parNom === undefined ? (estRejeu ? rejeu : etape) : estRejeu ? { code: 0, out: 'rejeu\n', ...parNom.rejeu } : parNom;
    const fd = o.stdio?.[1];
    if (typeof fd === 'number') fs.writeSync(fd, s.out);
    return { status: s.signal ? null : s.code, signal: s.signal ?? null, stdout: null, stderr: null };
  }
  const deps = {
    spawnSync,
    fs: opts.fs ?? fs,
    platform: opts.platform ?? 'linux',
    tmpdir,
    now: () => {
      t += 100;
      return t;
    },
    out: (s) => {
      out += s;
    },
    err: (s) => {
      err += s;
    },
  };
  const journal = path.join(gcd, 'flow-instables.jsonl');
  return {
    deps,
    cwd,
    tmpdir,
    gcd,
    journal,
    calls,
    out: () => out,
    err: () => err,
    gitCalls: () => calls.filter((c) => c.cmd === 'git'),
    npmCalls: () => calls.filter((c) => c.cmd === 'npm' || /^npm /.test(c.cmd)),
    lignesJournal: () =>
      fs.existsSync(journal)
        ? fs
            .readFileSync(journal, 'utf8')
            .split('\n')
            .filter(Boolean)
            .map((l) => JSON.parse(l))
        : [],
  };
}

const REJEU_SEND = { base: 'main', outil: 'send' };

describe('SKILL-279 — runSteps : option rejeu', () => {
  // Non-régression : sans l'option, une étape rouge reste rouge, sans git ni
  // rejeu — même avec un log qui porte un fichier rouge hors de tout diff.
  // ⚠️ Mutation : activer le rejeu par défaut → rouge.
  it('sans rejeu : étape rouge → rouge, aucun appel git, aucun rejeu', () => {
    const b = bancRejeu();
    const r = runSteps(['test'], { cwd: b.cwd, deps: b.deps });
    expect(r.ok).toBe(false);
    expect(b.gitCalls()).toEqual([]);
    expect(b.npmCalls()).toHaveLength(1);
    expect(fs.existsSync(b.journal)).toBe(false);
    expect(b.out()).not.toContain('rejeu');
  });

  // ⚠️ Mutation : ne pas rejouer, rejouer toute la suite, emporter les `args`
  // de l'étape, ou perdre son environnement → rouge.
  it('1 fichier hors diff, rejeu vert → étape verte, `npm run test -- <fichier>` avec l’env de l’étape et sans ses args', () => {
    const b = bancRejeu();
    const env = { PATH: '/bin', VITEST_MAX_WORKERS: '8' };
    const SHA = 'c'.repeat(40);
    const r = runSteps(['test'], {
      cwd: b.cwd,
      deps: b.deps,
      env,
      args: { test: ['--changed', SHA] },
      rejeu: REJEU_SEND,
    });
    expect(r).toEqual({ ok: true });
    const npm = b.npmCalls();
    expect(npm.map((c) => c.args)).toEqual([
      ['run', 'test', '--', '--changed', SHA],
      ['run', 'test', '--', ROUGE],
    ]);
    expect(npm[1].opts.env).toBe(env);
    expect(npm[1].opts.cwd).toBe(b.cwd);
    // D3 : le diff contre la base reçue, depuis le cwd de l'étape.
    const diff = b.gitCalls().filter((c) => c.args[0] === 'diff');
    expect(diff.map((c) => c.args)).toEqual([['diff', '--name-only', 'main', 'HEAD']]);
    expect(diff[0].opts.cwd).toBe(b.cwd);
  });

  // ⚠️ Mutation : taire l'avertissement, ou ne pas écrire le journal → rouge.
  it('rejeu vert → avertissement, une ligne de journal complète', () => {
    const b = bancRejeu();
    runSteps(['test'], { cwd: b.cwd, deps: b.deps, rejeu: REJEU_SEND });
    expect(b.out()).toContain(
      `[flow] ⚠ rejeu ciblé VERT : ${ROUGE} — rouges dans la suite complète, verts seuls. Consigné dans ${b.journal}.`
    );
    const lignes = b.lignesJournal();
    expect(lignes).toHaveLength(1);
    const [l] = lignes;
    expect(Object.keys(l)).toEqual(['ts', 'outil', 'etape', 'head', 'base', 'fichiers', 'issue', 'logs', 'workers']);
    expect(l).toMatchObject({ outil: 'send', etape: 'test', head: HEAD_SHA, base: 'main', fichiers: [ROUGE], issue: 'vert' });
    expect(l.workers).toBe(LIGNE_WORKERS);
    // `ts` vient de l'horloge injectée.
    expect(Date.parse(l.ts)).toBeGreaterThan(T0);
    expect(Date.parse(l.ts)).toBeLessThan(T0 + 10_000);
  });

  // D5 : `runSteps` efface son dossier de logs quand tout est vert ; les copies
  // doivent survivre. ⚠️ Mutation : copier APRÈS le `rmSync`, ou nommer les
  // logs du dossier effacé → rouge.
  it('rejeu vert → logs copiés sous <git-common-dir>/flow-instables/ avant l’effacement du dossier de logs', () => {
    const b = bancRejeu();
    runSteps(['test'], { cwd: b.cwd, deps: b.deps, rejeu: REJEU_SEND });
    expect(fs.readdirSync(b.tmpdir)).toEqual([]);
    const [l] = b.lignesJournal();
    const dossier = path.join(b.gcd, 'flow-instables');
    for (const p of [l.logs.etape, l.logs.rejeu]) {
      expect(path.dirname(p)).toBe(dossier);
      expect(fs.existsSync(p)).toBe(true);
    }
    expect(fs.readFileSync(l.logs.etape, 'utf8')).toBe(LOG_UN_ROUGE);
    expect(fs.readFileSync(l.logs.rejeu, 'utf8')).toContain('REJEU-VERT');
  });

  // ⚠️ Mutation : compter un rejeu rouge comme vert, ou ne citer qu'un log → rouge.
  it('rejeu rouge → étape rouge, deux logs cités, ligne de journal `issue: "rouge"`', () => {
    const b = bancRejeu({ rejeu: { code: 1, out: `REJEU-ROUGE\n FAIL  ${ROUGE} > x\n` } });
    const r = runSteps(['test'], { cwd: b.cwd, deps: b.deps, rejeu: REJEU_SEND });
    expect(r.ok).toBe(false);
    expect(r.failed.name).toBe('test');
    expect(fs.existsSync(r.failed.logPath)).toBe(true);
    expect(fs.existsSync(r.failed.rejeu.logPath)).toBe(true);
    expect(b.err()).toContain(`Log complet : ${r.failed.logPath}`);
    expect(b.err()).toContain(`Log du rejeu ciblé : ${r.failed.rejeu.logPath}`);
    expect(b.err()).toContain('REJEU-ROUGE');
    expect(b.out()).not.toContain('rejeu ciblé VERT');
    const lignes = b.lignesJournal();
    expect(lignes).toHaveLength(1);
    expect(lignes[0].issue).toBe('rouge');
    // Un seul rejeu, par construction.
    expect(b.npmCalls()).toHaveLength(2);
  });

  // ⚠️ Mutation : présumer « hors du diff » quand `git diff` échoue → rouge.
  it('`git diff` en échec → rouge, pas de rejeu, pas de journal', () => {
    const b = bancRejeu({ git: { diffStatus: 128 } });
    const r = runSteps(['test'], { cwd: b.cwd, deps: b.deps, rejeu: REJEU_SEND });
    expect(r.ok).toBe(false);
    expect(b.npmCalls()).toHaveLength(1);
    expect(fs.existsSync(b.journal)).toBe(false);
    expect(b.err()).toMatch(/rejeu ciblé écarté : .*git diff/);
  });

  it('fichier rouge dans le diff → rouge, pas de rejeu', () => {
    const b = bancRejeu({ git: { diff: `lib/x.ts\n${ROUGE}\n` } });
    const r = runSteps(['test'], { cwd: b.cwd, deps: b.deps, rejeu: REJEU_SEND });
    expect(r.ok).toBe(false);
    expect(b.npmCalls()).toHaveLength(1);
  });

  // Finding 2 de la gate : racine de vitest (`root: 'app'`) sous celle du
  // dépôt — le log imprime `<ROUGE>`, le diff `app/<ROUGE>`. ⚠️ Mutation :
  // comparer par égalité exacte → rejeu joué → rouge.
  it('racine de vitest ≠ racine du dépôt : `app/<fichier rouge>` dans le diff → rouge, pas de rejeu', () => {
    const b = bancRejeu({ git: { diff: `lib/x.ts\napp/${ROUGE}\n` } });
    const r = runSteps(['test'], { cwd: b.cwd, deps: b.deps, rejeu: REJEU_SEND });
    expect(r.ok).toBe(false);
    expect(b.npmCalls()).toHaveLength(1);
    expect(b.err()).toMatch(/rejeu ciblé écarté : fichier rouge dans le diff/);
  });

  // Une étape qui n'est pas vitest ne relève rien : aucun appel git.
  it('étape rouge sans ligne FAIL (typecheck) → rouge, aucun appel git', () => {
    const b = bancRejeu({ etape: { code: 2, out: "error TS2322: Type 'x' is not assignable\n" } });
    const r = runSteps(['typecheck'], { cwd: b.cwd, deps: b.deps, rejeu: REJEU_SEND });
    expect(r.ok).toBe(false);
    expect(b.gitCalls()).toEqual([]);
    expect(b.npmCalls()).toHaveLength(1);
  });

  // ⚠️ Mutation : rejouer une étape tuée par un signal → rouge.
  it('étape tuée par un signal → rouge, pas de rejeu', () => {
    const b = bancRejeu({ etape: { signal: 'SIGTERM', out: LOG_UN_ROUGE } });
    const r = runSteps(['test'], { cwd: b.cwd, deps: b.deps, rejeu: REJEU_SEND });
    expect(r.ok).toBe(false);
    expect(r.failed.signal).toBe('SIGTERM');
    expect(b.npmCalls()).toHaveLength(1);
  });

  // D5 : une écriture en échec n'altère jamais l'issue de l'étape.
  // ⚠️ Mutation : laisser l'exception sortir, ou rendre l'étape rouge → rouge.
  it('journal non inscriptible → avertissement, issue de l’étape inchangée', () => {
    const fsPanne = {
      ...fs,
      appendFileSync: () => {
        throw new Error('EACCES: journal en lecture seule');
      },
    };
    const b = bancRejeu({ fs: fsPanne });
    const r = runSteps(['test'], { cwd: b.cwd, deps: b.deps, rejeu: REJEU_SEND });
    expect(r).toEqual({ ok: true });
    expect(b.out() + b.err()).toMatch(/journal NON écrit.*EACCES/);
    expect(b.out()).toContain(`[flow] ⚠ rejeu ciblé VERT : ${ROUGE}`);
  });

  it('sous win32, le rejeu passe par l’aiguillage de spawnNpm (chaîne unique)', () => {
    const b = bancRejeu({ platform: 'win32' });
    runSteps(['test'], { cwd: b.cwd, deps: b.deps, rejeu: REJEU_SEND });
    expect(b.npmCalls().map((c) => c.cmd)).toEqual(['npm run test', `npm run test -- ${ROUGE}`]);
  });
});

describe('SKILL-279 — rapporterEchec : le log du rejeu cité', () => {
  // ⚠️ Mutation : ignorer le log du rejeu → rouge.
  it('log de rejeu donné → les deux logs cités, la fin du rejeu rendue', () => {
    const d = tmp('skill279-echec-');
    const logFile = path.join(d, 'etape.log');
    const logRejeu = path.join(d, 'rejeu.log');
    fs.writeFileSync(logFile, 'SUITE-COMPLETE\n');
    fs.writeFileSync(logRejeu, 'FIN-DU-REJEU\n');
    let sortie = '';
    const tail = rapporterEchec((s) => (sortie += `${s}\n`), '✗ X', logFile, fs, logRejeu);
    expect(tail).toBe('FIN-DU-REJEU');
    expect(sortie).toBe(
      `✗ X\n  Log complet : ${logFile}\n  Log du rejeu ciblé : ${logRejeu}\n  --- 40 dernières lignes (rejeu ciblé) ---\nFIN-DU-REJEU\n  ---\n`
    );
  });
});

// ---------------------------------------------------------------------------
// SKILL-286 (specs/skill-286.md, § Portée 1) — l'option `continuer` : toutes
// les étapes reçues sont jouées malgré un rouge ; la valeur rendue porte une
// entrée par étape jouée (`etapes`) et, sur rouge, `failed` à la forme exacte
// d'aujourd'hui (la première rouge, sans `issue`).
describe('SKILL-286 — runSteps : option continuer', () => {
  // ⚠️ Mutation : s'arrêter au premier rouge malgré `continuer` → rouge (b et c
  // jamais lancées) ; ajouter `issue` (ou tout autre champ) à `failed` → rouge.
  it('1 — continuer, `a` rouge, `b` et `c` vertes → les trois lancées dans l’ordre ; failed à la forme d’aujourd’hui', () => {
    const b = banc({ a: { code: 7, out: lignes60 }, b: {}, c: {} });
    const r = runSteps(['a', 'b', 'c'], { cwd: b.cwd, deps: b.deps, continuer: true });
    expect(b.calls.map((c) => c.args[1])).toEqual(['a', 'b', 'c']);
    expect(r.ok).toBe(false);
    expect(r.etapes.map((e) => [e.name, e.issue])).toEqual([
      ['a', 'rouge'],
      ['b', 'vert'],
      ['c', 'vert'],
    ]);
    expect(Object.keys(r.failed).sort()).toEqual(['code', 'durationMs', 'logPath', 'name', 'signal', 'tail']);
    expect(r.failed.name).toBe('a');
    expect(r.failed.code).toBe(7);
    // L'entrée rouge porte les champs de `failed`, plus `issue`.
    expect(r.etapes[0]).toMatchObject({ ...r.failed, issue: 'rouge' });
    for (const e of r.etapes) expect(typeof e.durationMs).toBe('number');
    expect(b.out()).toContain('✗ a : code 7');
    expect(b.out()).toMatch(/✓ b \(/);
    expect(b.out()).toMatch(/✓ c \(/);
  });

  // ⚠️ Mutation : `failed` = la dernière rouge, ou dossier de logs supprimé
  // malgré un rouge → rouge.
  it('2 — continuer, deux rouges → les deux dans etapes, logs conservés ; failed est la première', () => {
    const b = banc({ a: { code: 1, out: 'ROUGE-A\n' }, b: {}, c: { code: 2, out: 'ROUGE-C\n' } });
    const r = runSteps(['a', 'b', 'c'], { cwd: b.cwd, deps: b.deps, continuer: true });
    expect(r.ok).toBe(false);
    const rouges = r.etapes.filter((e) => e.issue === 'rouge');
    expect(rouges.map((e) => e.name)).toEqual(['a', 'c']);
    for (const e of rouges) expect(fs.existsSync(e.logPath)).toBe(true);
    expect(fs.readFileSync(rouges[1].logPath, 'utf8')).toBe('ROUGE-C\n');
    expect(r.failed.name).toBe('a');
    expect(r.failed.logPath).toBe(rouges[0].logPath);
  });

  // ⚠️ Mutation : laisser le dossier de logs quand tout est vert, ou rendre
  // `ok` faux → rouge.
  it('3 — continuer, tout vert → ok vrai, sans failed, dossier de logs supprimé', () => {
    const b = banc({ a: {}, b: {} });
    const r = runSteps(['a', 'b'], { cwd: b.cwd, deps: b.deps, continuer: true });
    expect(r.ok).toBe(true);
    expect(r).not.toHaveProperty('failed');
    expect(r.etapes.map((e) => e.issue)).toEqual(['vert', 'vert']);
    expect(fs.readdirSync(b.tmpdir)).toEqual([]);
  });

  // ⚠️ Mutation : compter un rejeu vert comme `vert` (ou comme rouge), s'arrêter
  // après un rejeu rouge, ou perdre `rejeu` sur l'entrée rouge → rouge.
  it('4 — continuer avec rejeu : rejeu vert → vert-apres-rejeu, suivante jouée ; rejeu rouge → rouge avec rejeu, suivante jouée', () => {
    const vert = bancRejeu({ etapes: { test: { code: 1, out: LOG_UN_ROUGE, rejeu: { code: 0 } }, build: { code: 0, out: 'ok\n' } } });
    const r1 = runSteps(['test', 'build'], { cwd: vert.cwd, deps: vert.deps, rejeu: REJEU_SEND, continuer: true });
    expect(r1.ok).toBe(true);
    expect(r1.etapes.map((e) => [e.name, e.issue])).toEqual([
      ['test', 'vert-apres-rejeu'],
      ['build', 'vert'],
    ]);

    const rouge = bancRejeu({
      etapes: { test: { code: 1, out: LOG_UN_ROUGE, rejeu: { code: 1, out: 'REJEU-ROUGE\n' } }, build: { code: 0, out: 'ok\n' } },
    });
    const r2 = runSteps(['test', 'build'], { cwd: rouge.cwd, deps: rouge.deps, rejeu: REJEU_SEND, continuer: true });
    expect(r2.ok).toBe(false);
    expect(r2.etapes.map((e) => [e.name, e.issue])).toEqual([
      ['test', 'rouge'],
      ['build', 'vert'],
    ]);
    expect(r2.etapes[0].rejeu).toMatchObject({ code: 1, fichiers: [ROUGE] });
    expect(fs.existsSync(r2.etapes[0].rejeu.logPath)).toBe(true);
    expect(r2.failed.rejeu).toEqual(r2.etapes[0].rejeu);
    expect(rouge.npmCalls().map((c) => c.args[1])).toEqual(['test', 'test', 'build']);
  });

  // Non-régression du défaut (les tests « deuxième étape rouge → troisième
  // jamais lancée » et « rouge → failed complet » restent tels quels, plus haut).
  // ⚠️ Mutation : ajouter `etapes` à la valeur rendue sans `continuer` → rouge.
  it('5 — sans continuer : aucun champ etapes, vert comme rouge', () => {
    const v = banc({ a: {} });
    expect(runSteps(['a'], { cwd: v.cwd, deps: v.deps })).toEqual({ ok: true });
    const r = banc({ a: { code: 1 }, b: {} });
    const res = runSteps(['a', 'b'], { cwd: r.cwd, deps: r.deps });
    expect(res).not.toHaveProperty('etapes');
    expect(Object.keys(res).sort()).toEqual(['failed', 'ok']);
    expect(r.calls.map((c) => c.args[1])).toEqual(['a']);
  });
});

describe('SKILL-184 — aucune copie du lanceur hors de steps.mjs', () => {
  // Garde de non-duplication : l'aiguillage win32, le log par descripteur et
  // le bloc des 40 lignes ne vivent qu'ici. ⚠️ Mutation : réintroduire dans
  // send.mjs un `spawn('npm test -- coherence …', { shell: true })` → rouge.
  for (const rel of ['tools/flow/send.mjs', 'tools/flow/deploy.mjs']) {
    it(`${rel} ne recopie ni l’aiguillage win32, ni le log par descripteur, ni le bloc d’échec`, () => {
      const src = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
      expect(src).not.toMatch(/shell:\s*true/);
      expect(src).not.toMatch(/openSync\(/);
      expect(src).not.toMatch(/spawn\(\s*['"`]npm/);
      expect(src).not.toMatch(/dernieresLignes\(/);
      expect(src).not.toContain('Log complet');
    });
  }
});
