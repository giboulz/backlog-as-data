// SKILL-183 — la séquence de `/deploy` sous `flow.json` (`tools/flow/deploy.mjs`,
// specs/skill-183.md, § Portée 2 et § Tests).
//
// Nommé d'après son SUJET : la séquence mécanique branche → config →
// vérifications → ship → pull → marqueur → push → mesures, et ses codes de
// sortie. `main` est joué à deps INJECTÉES (lancement de processus, plateforme,
// chemins des outils globaux, sortie) sur un projet écrit en dossier temporaire ;
// un bout-en-bout réel termine, sur un dépôt git temporaire et un remote nu
// local — outil backlog et `push.mjs` rendus absents par injection, donc aucun
// appel réseau quel que soit l'environnement.
//
// ⚠️ Convention D3 : chaque assertion porte en commentaire la MUTATION qui doit
// la faire rougir.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync as realSpawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, afterEach } from 'vitest';
import { readNormalized, bashBlockContaining } from './helpers/prompt-blocks.js';
import { EXIT_CODES, parseShipIds, shipPaths, writeMarker, main, bilanABlanc } from '../tools/flow/deploy.mjs';
import { fichierReservation } from '../tools/flow/verrou.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MARQUEUR = 'flow-deploy-validated.json';
// Construit par son code, jamais écrit en littéral : un U+FEFF est invisible à
// l'affichage (finding 3 de la revue de SKILL-183).
const BOM = String.fromCharCode(0xfeff);

const dossiers = [];
function tmp(prefixe) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefixe));
  dossiers.push(d);
  return d;
}
afterEach(() => {
  while (dossiers.length) fs.rmSync(dossiers.pop(), { recursive: true, force: true });
});

// ---------------------------------------------------------------------------
// Banc d'essai : un projet réel sur disque, des processus simulés.
// ---------------------------------------------------------------------------

/**
 * `opts.scripts` : { nom: { code, out, effet } } — `out` est écrit dans le log de
 * l'étape (fd de stdout), `effet(state)` simule ce que la vérification fait au
 * dépôt (HEAD déplacé, arbre réécrit).
 */
function banc(opts = {}) {
  const dir = tmp('skill183-projet-');
  const logsBase = tmp('skill183-logs-');
  const outils = tmp('skill183-outils-');
  fs.mkdirSync(path.join(dir, '.gitfake'));
  const flow = opts.flow === undefined ? JSON.stringify({ deploy: Object.keys(opts.scripts ?? { a: {} }) }) : opts.flow;
  if (flow !== null) {
    fs.mkdirSync(path.join(dir, '.claude'));
    fs.writeFileSync(path.join(dir, '.claude', 'flow.json'), flow);
  }
  const scripts = opts.scripts ?? { a: {} };
  const pkgScripts = opts.pkgScripts ?? Object.fromEntries(Object.keys(scripts).map((n) => [n, 'x']));
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ scripts: pkgScripts }));
  if (opts.backlogJson) {
    fs.writeFileSync(path.join(dir, 'backlog.json'), (opts.backlogBom ? BOM : '') + JSON.stringify(opts.backlogJson));
  }
  if (opts.backlogMd) {
    fs.mkdirSync(path.join(dir, 'specs'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'specs', 'backlog.md'), 'vue');
  }
  const backlogTool = path.join(outils, 'backlog.mjs');
  const pushTool = path.join(outils, 'push.mjs');
  if (opts.hook !== undefined) fs.writeFileSync(backlogTool, '// factice');
  if (opts.pushToolStatus !== undefined) fs.writeFileSync(pushTool, '// factice');

  const state = {
    branch: 'main',
    branchStatus: 0,
    head: 'aaaa111',
    status: '',
    shipStatus: '',
    diffCached: 1,
    pullStatus: 0,
    headAfterPull: null,
    pushStatus: 0,
    markerAtPull: null,
    markerAtPush: null,
    ...opts.state,
  };
  const markerPath = path.join(dir, '.gitfake', MARQUEUR);
  // SKILL-230 : le verrou de `main`, sous le répertoire git commun simulé.
  const verrou = path.join(dir, '.gitfake', 'flow-send.lock');
  const calls = [];
  let out = '';

  function spawnSync(cmd, a, b) {
    const args = Array.isArray(a) ? a : [];
    const o = (Array.isArray(a) ? b : a) ?? {};
    calls.push({ cmd, args, opts: o });
    const ok = (stdout = '') => ({ status: 0, stdout, stderr: '' });
    if (cmd === 'git') {
      const j = args.join(' ');
      if (j === 'rev-parse --abbrev-ref HEAD') {
        return state.branchStatus === 0
          ? ok(`${state.branch}\n`)
          : { status: state.branchStatus, stdout: '', stderr: 'fatal: not a git repository\n' };
      }
      if (args[0] === 'rev-parse' && args[1] === '--git-path') return ok(`.gitfake/${args[2]}\n`);
      if (j === 'rev-parse --git-common-dir') return ok('.gitfake\n');
      if (j === 'rev-parse HEAD') return ok(`${state.head}\n`);
      if (args.includes('status') && args.includes('--')) return ok(state.shipStatus);
      if (args.includes('status')) {
        if (state.statusFails) return { status: 128, stdout: '', stderr: 'fatal: index illisible\n' };
        // `state.untracked` simule `status.showUntrackedFiles=no` : les fichiers
        // non suivis ne sortent QUE si le mode est forcé sur la ligne de commande.
        const force = args.some((x) => /^(--untracked-files=(normal|all)|-u(normal|all)?)$/.test(x));
        return ok(state.status + (force ? state.untracked ?? '' : ''));
      }
      if (args[0] === 'add') return ok();
      // SKILL-279 (D3) : le diff du rejeu ciblé.
      if (args[0] === 'diff' && args[1] === '--name-only') return ok(state.diffNoms ?? '');
      if (args[0] === 'diff') return { status: state.diffCached, stdout: '', stderr: '' };
      if (args[0] === 'commit') return ok();
      if (args[0] === 'pull') {
        state.markerAtPull = fs.existsSync(markerPath);
        state.verrouAuPull = fs.existsSync(verrou);
        if (state.pullThrows) throw new Error('panne inattendue du pull');
        if (state.pullStatus !== 0) {
          return { status: state.pullStatus, stdout: '', stderr: 'error: cannot pull with rebase: You have unstaged changes.\n' };
        }
        if (state.headAfterPull) state.head = state.headAfterPull;
        return ok('Current branch main is up to date.\n');
      }
      if (args[0] === 'push') {
        state.markerAtPush = fs.existsSync(markerPath);
        state.verrouAuPush = fs.existsSync(verrou);
        return state.pushStatus === 0
          ? ok('')
          : { status: state.pushStatus, stdout: '', stderr: ' ! [rejected] HEAD -> main (fetch first)\n' };
      }
      throw new Error(`git inattendu : ${j}`);
    }
    if (args[0] === backlogTool) {
      state.verrouAuShip = fs.existsSync(verrou);
      if (state.hookThrows) throw new Error('panne inattendue du hook');
      return { status: state.hookStatus ?? 0, stdout: opts.hook ?? '', stderr: '' };
    }
    if (args[0] === pushTool) return { status: opts.pushToolStatus, stdout: '', stderr: 'push.mjs en panne\n' };
    // npm : chaîne unique (`npm run <nom>`, shell) ou `npm` + ['run', nom].
    let nom = null;
    if (cmd === 'npm' && args[0] === 'run') nom = args[1];
    else if (/^npm run /.test(cmd)) nom = cmd.slice('npm run '.length);
    if (nom !== null) {
      // SKILL-279 (D4) : `run <nom> -- <fichiers>` est le rejeu ciblé, réglé
      // par `scripts[nom].rejeu` ({ code, out }).
      const cible = nom.indexOf(' -- ');
      if (cible !== -1) nom = nom.slice(0, cible);
      const s = scripts[nom] ?? {};
      const fd = o.stdio?.[1];
      // SKILL-280 (D1) : le contenu du verrou de `main` à chaque étape (`null` :
      // pas de verrou).
      (state.verrouAuxEtapes ??= []).push(fs.existsSync(verrou) ? fs.readFileSync(verrou, 'utf8') : null);
      if (s.rejeu && (cible !== -1 || args.includes('--'))) {
        if (typeof fd === 'number') fs.writeSync(fd, s.rejeu.out ?? 'rejeu\n');
        return { status: s.rejeu.code ?? 0, stdout: null, stderr: null };
      }
      if (typeof fd === 'number') fs.writeSync(fd, s.out ?? `sortie de ${nom}\n`);
      if (s.effet) s.effet(state);
      return { status: s.code ?? 0, stdout: null, stderr: null };
    }
    throw new Error(`processus inattendu : ${cmd} ${args.join(' ')}`);
  }

  const deps = {
    spawnSync,
    cwd: dir,
    platform: opts.platform ?? 'linux',
    tmpdir: logsBase,
    backlogTool,
    pushTool,
    execPath: 'node',
    // SKILL-230 : PID et vivacité injectés pour le verrou ; l'horloge et le
    // sommeil restent ceux du processus, sauf `opts.deps`.
    pid: 4242,
    pidVivant: () => true,
    // SKILL-282 : heure de démarrage inconnue — régime de D3, aucun processus réel.
    heureDemarrage: () => null,
    stdout: (s) => {
      out += s;
    },
    stderr: (s) => {
      out += s;
    },
    ...opts.deps,
  };
  return {
    deps,
    calls,
    state,
    dir,
    logsBase,
    backlogTool,
    pushTool,
    markerPath,
    verrou,
    out: () => out,
    npmCalls: () => calls.filter((c) => c.cmd === 'npm' || /^npm run /.test(c.cmd)),
    gitCalls: (verbe) => calls.filter((c) => c.cmd === 'git' && c.args[0] === verbe),
  };
}

const MUTANTS = ['add', 'commit', 'pull', 'push'];

// ---------------------------------------------------------------------------
describe('SKILL-183 — EXIT_CODES', () => {
  // ⚠️ Mutation : ajouter, retirer ou renuméroter un code → rouge. SKILL-196
  // (§ Portée 4) : libellé du 4 élargi au mode snapshot, 7 et 9 ajoutés ; le 6
  // reste, pour le seul mode historique. SKILL-286 (D8) : libellé du 0 élargi
  // au mode à blanc. ⚠️ Mutation : rétablir « poussé » seul → rouge.
  it('vaut exactement la table du § 2', () => {
    expect(EXIT_CODES).toEqual({
      0: 'poussé — à blanc : aucune étape rouge, rien poussé',
      2: 'usage, branche ou config',
      3: 'vérification rouge',
      4: 'pull --rebase en échec (checkout live) ou origin/main divergent (snapshot)',
      5: 'push refusé',
      6: 'HEAD déplacé',
      7: 'snapshot non conforme à X',
      9: 'environnement du snapshot',
      10: 'délégation déclinée',
      // SKILL-280 (D4). ⚠️ Mutation : retirer le 12 ou le renommer → rouge.
      12: 'verrou non obtenu',
    });
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-183 — main : usage et branche', () => {
  // ⚠️ Mutation : ignorer les arguments → rouge (code, et processus lancés).
  it('argument quelconque → 2, aucun processus lancé', async () => {
    const b = banc();
    expect(await main(['--x'], b.deps)).toBe(2);
    expect(b.calls).toEqual([]);
  });

  // ⚠️ Mutation : retirer la garde de branche → rouge.
  it('branche ≠ main → 2, aucune vérification', async () => {
    const b = banc({ state: { branch: 'claude/x' } });
    expect(await main([], b.deps)).toBe(2);
    expect(b.out()).toContain('claude/x');
    expect(b.npmCalls()).toEqual([]);
  });

  // ⚠️ Mutation : traiter un `rev-parse` en échec comme « pas main » silencieux
  // ou comme `main` → rouge.
  it('rev-parse en échec (hors dépôt git) → 2', async () => {
    const b = banc({ state: { branchStatus: 128 } });
    expect(await main([], b.deps)).toBe(2);
    expect(b.npmCalls()).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-183 — main : délégation déclinée et config', () => {
  // ⚠️ Mutation : sortir 0 ou 2 sur fichier absent → rouge.
  it('flow.json absent → 10, aucune vérification ni appel git mutant', async () => {
    const b = banc({ flow: null });
    expect(await main([], b.deps)).toBe(10);
    expect(b.npmCalls()).toEqual([]);
    for (const v of MUTANTS) expect(b.gitCalls(v), v).toEqual([]);
  });

  // ⚠️ Mutation : traiter `deploy: null` comme une config invalide → rouge.
  it('clé deploy absente → 10, aucune vérification ni appel git mutant', async () => {
    const b = banc({ flow: '{}' });
    expect(await main([], b.deps)).toBe(10);
    expect(b.npmCalls()).toEqual([]);
    for (const v of MUTANTS) expect(b.gitCalls(v), v).toEqual([]);
  });

  // ⚠️ Mutation : jouer la séquence malgré une config invalide → rouge.
  it('config invalide → 2, aucune vérification', async () => {
    const b = banc({ flow: '{ "deploy": ["a&b"] }' });
    expect(await main([], b.deps)).toBe(2);
    expect(b.out()).toContain('flow.json');
    expect(b.npmCalls()).toEqual([]);
  });

  // ⚠️ Mutation : retirer l'appel à checkScripts → rouge.
  it('script absent de package.json → 2, aucune vérification, nom du script dit', async () => {
    const b = banc({ scripts: { a: {}, manquant: {} }, pkgScripts: { a: 'x' } });
    expect(await main([], b.deps)).toBe(2);
    expect(b.out()).toContain('manquant');
    expect(b.npmCalls()).toEqual([]);
  });

  // ⚠️ Mutation : ne pas supprimer le marqueur au départ → rouge.
  it('marqueur d’un run précédent supprimé au départ', async () => {
    const b = banc({ flow: null });
    fs.writeFileSync(b.markerPath, '{"format":1}');
    expect(await main([], b.deps)).toBe(10);
    expect(fs.existsSync(b.markerPath)).toBe(false);
  });

  // ⚠️ Mutation : retirer la ligne d'annonce → rouge.
  it('la ligne d’annonce nomme la séquence et contient « aucune vérification implicite »', async () => {
    const b = banc({ scripts: { 'lint:ratchet': {}, build: {} } });
    expect(await main([], b.deps)).toBe(0);
    const annonce = b.out().split('\n').find((l) => l.includes('aucune vérification implicite'));
    expect(annonce, b.out()).toBeDefined();
    expect(annonce).toContain('lint:ratchet');
    expect(annonce).toContain('build');
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-183 — main : vérifications', () => {
  const lignes60 = Array.from({ length: 60 }, (_, i) => `ligne-${String(i + 1).padStart(3, '0')}`).join('\n') + '\n';

  // ⚠️ Mutation : ne pas s'arrêter au premier rouge, ou continuer vers ship/pull/push → rouge.
  it('deuxième étape rouge → 3, troisième jamais lancée, ni ship, ni pull, ni push', async () => {
    const b = banc({
      scripts: { premier: { out: 'SORTIE-DU-PREMIER\n' }, second: { code: 7, out: lignes60 }, troisieme: {} },
      hook: '',
    });
    expect(await main([], b.deps)).toBe(3);
    expect(b.npmCalls().map((c) => c.args[1])).toEqual(['premier', 'second']);
    expect(b.calls.filter((c) => c.args[0] === b.backlogTool)).toEqual([]);
    expect(b.gitCalls('pull')).toEqual([]);
    expect(b.gitCalls('push')).toEqual([]);
    expect(fs.existsSync(b.markerPath)).toBe(false);
  });

  // ⚠️ Mutation : log unique pour toutes les étapes, log supprimé sur rouge, ou
  // sortie sans chemin / code / fin de log → rouge.
  it('sortie d’un rouge : nom, code, chemin du log (de CETTE étape seule, complet), 40 dernières lignes', async () => {
    const b = banc({
      scripts: { premier: { out: 'SORTIE-DU-PREMIER\n' }, second: { code: 7, out: lignes60 }, troisieme: {} },
    });
    expect(await main([], b.deps)).toBe(3);
    const out = b.out();
    expect(out).toContain('second');
    expect(out).toMatch(/\b7\b/);
    const logs = fs.readdirSync(b.logsBase);
    expect(logs.length, 'dossier de logs conservé').toBe(1);
    const dossierLogs = path.join(b.logsBase, logs[0]);
    const fichier = fs.readdirSync(dossierLogs).map((f) => path.join(dossierLogs, f)).find((f) => out.includes(f));
    expect(fichier, `aucun log nommé dans la sortie :\n${out}`).toBeDefined();
    const contenu = fs.readFileSync(fichier, 'utf8');
    expect(contenu).toContain('ligne-001');
    expect(contenu).toContain('ligne-060');
    expect(contenu).not.toContain('SORTIE-DU-PREMIER');
    // 40 dernières lignes : ligne-021 → ligne-060, pas ligne-020.
    expect(out).toContain('ligne-021');
    expect(out).toContain('ligne-060');
    expect(out).not.toContain('ligne-020');
  });

  // ⚠️ Mutation : inverser l'ordre, ou retirer les lignes ▶/✓ → rouge.
  it('ordre déclaré respecté, ▶/✓ par étape', async () => {
    const b = banc({ scripts: { zeta: {}, alpha: {}, mid: {} } });
    expect(await main([], b.deps)).toBe(0);
    expect(b.npmCalls().map((c) => c.args[1])).toEqual(['zeta', 'alpha', 'mid']);
    const out = b.out();
    for (const n of ['zeta', 'alpha', 'mid']) {
      expect(out).toContain(`▶ ${n}`);
      expect(out).toMatch(new RegExp(`✓ ${n} \\(`));
    }
    expect(out.indexOf('▶ zeta')).toBeLessThan(out.indexOf('✓ zeta'));
    expect(out.indexOf('✓ zeta')).toBeLessThan(out.indexOf('▶ alpha'));
  });

  // ⚠️ Mutation : `shell: true` avec tableau sous win32, ou sans shell → rouge.
  it('win32 injecté → chaîne unique `npm run <nom>` avec shell: true', async () => {
    const b = banc({ scripts: { 'lint:ratchet': {} }, platform: 'win32' });
    expect(await main([], b.deps)).toBe(0);
    const [c] = b.npmCalls();
    expect(c.cmd).toBe('npm run lint:ratchet');
    expect(c.args).toEqual([]);
    expect(c.opts.shell).toBe(true);
  });

  // ⚠️ Mutation : lancer en shell ailleurs que sous win32 → rouge.
  it('autre plateforme → `npm` + ["run", nom], sans shell', async () => {
    const b = banc({ scripts: { build: {} }, platform: 'linux' });
    expect(await main([], b.deps)).toBe(0);
    const [c] = b.npmCalls();
    expect(c.cmd).toBe('npm');
    expect(c.args).toEqual(['run', 'build']);
    expect(c.opts.shell).toBeFalsy();
  });

  // ⚠️ Mutation : ne pas comparer HEAD après les vérifications → rouge.
  it('HEAD déplacé → 6, aucun ship ni push, motif dans la sortie', async () => {
    const b = banc({
      scripts: {
        a: {
          effet: (s) => {
            s.head = 'bbbb222';
          },
        },
      },
      hook: '',
    });
    expect(await main([], b.deps)).toBe(6);
    expect(b.out()).toContain('HEAD déplacé');
    expect(b.calls.filter((c) => c.args[0] === b.backlogTool)).toEqual([]);
    expect(b.gitCalls('push')).toEqual([]);
    expect(b.gitCalls('pull')).toEqual([]);
  });

  // ⚠️ Mutation : écrire le marqueur malgré un arbre sale au départ → rouge.
  it('arbre sale au départ → push effectué, pas de marqueur, motif dans la sortie', async () => {
    const b = banc({ state: { status: ' M lib/x.ts\n' } });
    expect(await main([], b.deps)).toBe(0);
    expect(b.gitCalls('push').length).toBe(1);
    expect(b.state.markerAtPush).toBe(false);
    expect(fs.existsSync(b.markerPath)).toBe(false);
    expect(b.out()).toMatch(/marqueur non écrit/i);
  });

  // ⚠️ Mutation : lire la sortie vide d'un `git status` en échec comme un
  // arbre propre → rouge.
  it('git status en échec → push effectué, pas de marqueur, motif dans la sortie', async () => {
    const b = banc({ state: { statusFails: true } });
    expect(await main([], b.deps)).toBe(0);
    expect(b.gitCalls('push').length).toBe(1);
    expect(fs.existsSync(b.markerPath)).toBe(false);
    expect(b.out()).toMatch(/marqueur non écrit/i);
  });

  // Le relevé compte les fichiers non suivis QUELLE QUE SOIT la config
  // `status.showUntrackedFiles` (simulée à `no` par le banc). ⚠️ Mutation :
  // retirer `--untracked-files=normal` du relevé → le non suivi disparaît, le
  // marqueur est écrit → rouge.
  it('fichier non suivi masqué par showUntrackedFiles=no → push effectué, pas de marqueur', async () => {
    const b = banc({ state: { untracked: '?? src/nouveau.ts\n' } });
    expect(await main([], b.deps)).toBe(0);
    expect(b.gitCalls('push').length).toBe(1);
    expect(fs.existsSync(b.markerPath)).toBe(false);
    expect(b.out()).toMatch(/marqueur non écrit/i);
  });

  // ⚠️ Mutation : ne pas re-relever `git status` après les vérifications → rouge.
  it('arbre modifié par une vérification → push effectué, pas de marqueur, motif dans la sortie', async () => {
    const b = banc({
      scripts: {
        fmt: {
          effet: (s) => {
            s.status = ' M src/formate.ts\n';
          },
        },
      },
    });
    expect(await main([], b.deps)).toBe(0);
    expect(b.gitCalls('push').length).toBe(1);
    expect(fs.existsSync(b.markerPath)).toBe(false);
    expect(b.out()).toMatch(/marqueur non écrit/i);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-183 — main : tout vert, pull, push, mesures', () => {
  // ⚠️ Mutation : laisser le dossier de logs, permuter ship/pull/marqueur/push,
  // ou pousser `main` au lieu de `HEAD:main` → rouge.
  it('tout vert → logs supprimés, ship puis pull puis marqueur puis push en HEAD:main, ✓ Poussé sur main.', async () => {
    const b = banc({ scripts: { a: {}, b: {} }, hook: '' });
    expect(await main([], b.deps)).toBe(0);
    expect(fs.readdirSync(b.logsBase)).toEqual([]);
    const iHook = b.calls.findIndex((c) => c.args[0] === b.backlogTool);
    const iPull = b.calls.findIndex((c) => c.cmd === 'git' && c.args[0] === 'pull');
    const iPush = b.calls.findIndex((c) => c.cmd === 'git' && c.args[0] === 'push');
    expect(iHook).toBeGreaterThan(-1);
    expect(iHook).toBeLessThan(iPull);
    expect(iPull).toBeLessThan(iPush);
    expect(b.gitCalls('pull')[0].args).toEqual(['pull', '--rebase', 'origin', 'main']);
    expect(b.state.markerAtPull).toBe(false);
    expect(b.state.markerAtPush).toBe(true);
    expect(b.gitCalls('push')[0].args).toEqual(['push', 'origin', 'HEAD:main']);
    expect(b.out()).toContain('✓ Poussé sur main.');
  });

  // ⚠️ Mutation : nommer `--abort` sans rebase en cours, ou pousser malgré le
  // pull en échec → rouge.
  it('pull en échec sans rebase en cours → 4, sortie sans --abort, ni marqueur ni push', async () => {
    const b = banc({ state: { pullStatus: 1 } });
    expect(await main([], b.deps)).toBe(4);
    expect(b.out()).toContain('unstaged changes');
    expect(b.out()).not.toContain('--abort');
    expect(b.gitCalls('push')).toEqual([]);
    expect(fs.existsSync(b.markerPath)).toBe(false);
  });

  // ⚠️ Mutation : ne pas regarder `rebase-merge` / `rebase-apply` → rouge.
  for (const etat of ['rebase-merge', 'rebase-apply']) {
    it(`pull en échec avec rebase en cours (${etat}) → 4, sortie nommant git rebase --abort`, async () => {
      const b = banc({ state: { pullStatus: 1 } });
      fs.mkdirSync(path.join(b.dir, '.gitfake', etat));
      expect(await main([], b.deps)).toBe(4);
      expect(b.out()).toContain('git rebase --abort');
      expect(b.out()).toContain('--continue');
      expect(b.gitCalls('push')).toEqual([]);
      expect(fs.existsSync(b.markerPath)).toBe(false);
    });
  }

  // ⚠️ Mutation : laisser le marqueur après un push refusé → rouge.
  it('push en échec → 5, marqueur absent après coup', async () => {
    const b = banc({ state: { pushStatus: 1 } });
    expect(await main([], b.deps)).toBe(5);
    expect(b.state.markerAtPush).toBe(true);
    expect(fs.existsSync(b.markerPath)).toBe(false);
    expect(b.out()).toContain('rejected');
  });

  // ⚠️ Mutation : propager le code de push.mjs → rouge.
  it('push.mjs en échec → code inchangé (0)', async () => {
    const b = banc({ pushToolStatus: 1 });
    expect(await main([], b.deps)).toBe(0);
    expect(b.calls.filter((c) => c.args[0] === b.pushTool).length).toBe(1);
    expect(b.out()).toContain('✓ Poussé sur main.');
  });

  // ⚠️ Mutation : lancer push.mjs AVANT le push → rouge.
  it('push.mjs lancé après le push', async () => {
    const b = banc({ pushToolStatus: 0 });
    expect(await main([], b.deps)).toBe(0);
    const iPush = b.calls.findIndex((c) => c.cmd === 'git' && c.args[0] === 'push');
    const iMesures = b.calls.findIndex((c) => c.args[0] === b.pushTool);
    expect(iPush).toBeGreaterThan(-1);
    expect(iMesures).toBeGreaterThan(iPush);
  });

  // ⚠️ Mutation : `pushed` lu avant le rebase → rouge.
  it('marqueur : validated = SHA d’avant les vérifications, pushed = HEAD après le rebase, steps exacts', async () => {
    const b = banc({ scripts: { 'lint:ratchet': {}, build: {} }, state: { headAfterPull: 'cccc333' } });
    expect(await main([], b.deps)).toBe(0);
    const m = JSON.parse(fs.readFileSync(b.markerPath, 'utf8'));
    expect(m).toEqual({ format: 1, validated: 'aaaa111', pushed: 'cccc333', steps: ['lint:ratchet', 'build'] });
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-183 — parseShipIds', () => {
  // ⚠️ Mutation : relâcher l'ancre majuscule → la ligne « rien à faire » matche → rouge.
  it('ids extraits, ligne « rien à faire » ignorée', () => {
    const sortie = [
      '[backlog:hook] SKILL-12 : merged → shipped',
      '[backlog:hook] ship : rien à faire',
      '[backlog:hook] COCKPIT-01-socle : merged → shipped',
    ].join('\n');
    expect(parseShipIds(sortie)).toEqual(['SKILL-12', 'COCKPIT-01-socle']);
    expect(parseShipIds('[backlog:hook] ship : rien à faire\n')).toEqual([]);
    expect(parseShipIds('')).toEqual([]);
  });

  // Parité avec le `sed` du bloc de l'Étape 4.0 de commands/deploy.md, extrait
  // TEL QUEL et joué par bash. ⚠️ Mutation : changer la grammaire d'un seul côté
  // (ex. `{1,}` → `*` dans le sed, ou `+` → `*` dans parseShipIds) → rouge.
  const bashProbe = realSpawnSync('bash', ['-c', 'exit 0'], { encoding: 'utf8' });
  const itBash = bashProbe.error ? it.skip : it;
  const raison = bashProbe.error ? ' [SKIP: binaire `bash` introuvable — la parité n’a RIEN vérifié]' : '';
  itBash(`parité avec le sed de l’Étape 4.0 de commands/deploy.md${raison}`, () => {
    const raw = readNormalized(REPO_ROOT, 'commands/deploy.md');
    const bloc = bashBlockContaining(raw, 'node "$TOOL" hook ship');
    expect(bloc, 'bloc du hook ship introuvable dans deploy.md').not.toBeNull();
    const m = /sed -n '([^']+)'/.exec(bloc);
    expect(m, 'sed introuvable dans le bloc du hook ship').not.toBeNull();
    const corpus = [
      '[backlog:hook] SKILL-12 : merged → shipped',
      '[backlog:hook] ship : rien à faire',
      '[backlog:hook] INFRA-3 : merged → shipped',
      '[backlog:hook] COCKPIT-01-socle : x',
      '[backlog:hook] A-b2 : x',
      '[backlog:hook] A1-1-B : x',
      "[backlog:hook] SKILL-20: pas d'espace",
      '[backlog:hook] skill-21 : minuscule',
      ' [backlog:hook] SKILL-22 : espace en tête',
      '[backlog:hook] SKILL- : vide',
      '[backlog:hook] SKILL-23 :',
      '[backlog:hook] SKILL-15 : ',
      '[backlog:hook]  SKILL-24 : double espace',
      '[backlog] SKILL-25 : autre préfixe',
      '[backlog:hook] SKILL-18 : a : b',
      '[backlog:hook] 1A-2 : chiffre en tête',
      '[backlog:hook] A : sans tiret',
      '[backlog:hook] A_B-1 : souligné',
      '[backlog:hook] AB-1_2 : souligné après tiret',
      'texte libre',
    ].join('\n') + '\n';
    const res = realSpawnSync('bash', ['-c', `sed -n '${m[1]}'`], { input: corpus, encoding: 'utf8' });
    expect(res.status, res.stderr).toBe(0);
    const viaSed = res.stdout.split(/\r?\n/).filter((l) => l !== '');
    expect(viaSed).toEqual(['SKILL-12', 'INFRA-3', 'COCKPIT-01-socle', 'A-b2', 'A1-1-B', 'SKILL-15', 'SKILL-18']);
    expect(parseShipIds(corpus)).toEqual(viaSed);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-183 — shipPaths et commit du ship', () => {
  const BACKLOG = {
    tickets: [
      { id: 'A-01', file: 'specs/a-01.md' },
      { id: 'COCKPIT-43', file: 'specs/cockpit/cockpit-43.md' },
    ],
  };

  // ⚠️ Mutation : recalculer `specs/<id>.md` au lieu de lire `file` → rouge.
  it('chemin lu dans backlog.json (spec en sous-dossier), id absent → avertissement « aucune entrée »', () => {
    const r = shipPaths(['COCKPIT-43', 'ZZ-9', 'A-01'], BACKLOG);
    expect(r.paths).toEqual(['specs/cockpit/cockpit-43.md', 'specs/a-01.md']);
    expect(r.warnings.length).toBe(1);
    expect(r.warnings[0]).toContain('ZZ-9');
    expect(r.warnings[0]).toContain('aucune entrée dans backlog.json — spec non commitée');
  });

  // ⚠️ Mutation : `startsWith` au lieu de `===` → un préfixe matche → rouge.
  it('correspondance exacte de l’id (pas de préfixe)', () => {
    expect(shipPaths(['COCKPIT-4'], BACKLOG).paths).toEqual([]);
  });

  // ⚠️ Mutation : lever sur backlog.json illisible → rouge (le hook ne bloque jamais).
  it('backlog absent ou sans tickets → tout en avertissement', () => {
    expect(shipPaths(['A-01'], null).warnings.length).toBe(1);
    expect(shipPaths(['A-01'], {}).paths).toEqual([]);
  });

  // ⚠️ Mutation : `git commit` nu (tout l'index), ou chemins hors scope → rouge.
  it('commit --only limité à backlog.json + specs transitionnées + specs/backlog.md', async () => {
    const b = banc({
      hook: '[backlog:hook] COCKPIT-43 : merged → shipped\n[backlog:hook] ZZ-9 : merged → shipped\n',
      backlogJson: BACKLOG,
      backlogMd: true,
    });
    expect(await main([], b.deps)).toBe(0);
    const attendus = ['backlog.json', 'specs/cockpit/cockpit-43.md', 'specs/backlog.md'];
    expect(b.gitCalls('add')[0].args).toEqual(['add', '--', ...attendus]);
    const [commit] = b.gitCalls('commit');
    expect(commit.args).toEqual(['commit', '-q', '--only', '-m', 'chore(backlog): ship', '--', ...attendus]);
    expect(b.out()).toContain('ZZ-9 : aucune entrée dans backlog.json — spec non commitée');
    expect(b.out()).not.toContain('SHIP NON COMMITE');
  });

  // `backlog.json` enregistré « UTF-8 avec BOM » : lu comme le fait le bloc bash
  // de l'Étape 4.0 (`require`, dont le chargeur JSON retire le BOM). ⚠️
  // Mutation : retirer le retrait du BOM → JSON.parse lève, chaque id sort en
  // « aucune entrée » et la spec n'est pas commitée → rouge.
  it('backlog.json précédé d’un BOM → chemin lu, spec commitée, aucun avertissement', async () => {
    const b = banc({ hook: '[backlog:hook] A-01 : merged → shipped\n', backlogJson: BACKLOG, backlogBom: true });
    expect(await main([], b.deps)).toBe(0);
    expect(b.gitCalls('add')[0].args).toEqual(['add', '--', 'backlog.json', 'specs/a-01.md']);
    expect(b.gitCalls('commit').length).toBe(1);
    expect(b.out()).not.toContain('aucune entrée');
  });

  // Un seul retrait du BOM, partagé avec config.mjs, et lisible : aucun U+FEFF
  // littéral (invisible à l'affichage) dans le source. SKILL-184 (§ Portée 3) :
  // la lecture de `backlog.json` a quitté deploy.mjs pour `backlog-hook.mjs` —
  // l'assertion `sansBom` vise désormais ce fichier-là. ⚠️ Mutation : réécrire
  // en ligne `.replace(/^<U+FEFF>/, '')` dans backlog-hook.mjs → rouge.
  it('backlog-hook.mjs (et deploy.mjs) sans U+FEFF littéral ; backlog-hook.mjs retire le BOM par `sansBom` de config.mjs', () => {
    const hook = fs.readFileSync(path.join(REPO_ROOT, 'tools', 'flow', 'backlog-hook.mjs'), 'utf8');
    expect(hook.includes(BOM)).toBe(false);
    expect(hook).toMatch(/import \{[^}]*\bsansBom\b[^}]*\} from '\.\/config\.mjs'/);
    const deploy = fs.readFileSync(path.join(REPO_ROOT, 'tools', 'flow', 'deploy.mjs'), 'utf8');
    expect(deploy.includes(BOM)).toBe(false);
  });

  // ⚠️ Mutation : committer quand rien n'est stagé → rouge.
  it('rien de stagé sur ces chemins → pas de commit', async () => {
    const b = banc({ hook: '[backlog:hook] A-01 : merged → shipped\n', backlogJson: BACKLOG, state: { diffCached: 0 } });
    expect(await main([], b.deps)).toBe(0);
    expect(b.gitCalls('add').length).toBe(1);
    expect(b.gitCalls('commit')).toEqual([]);
  });

  // ⚠️ Mutation : retirer le constat après commit → rouge.
  it('chemins restés sales → SHIP NON COMMITE, séquence poursuivie', async () => {
    const b = banc({
      hook: '[backlog:hook] A-01 : merged → shipped\n',
      backlogJson: BACKLOG,
      state: { shipStatus: ' M specs/a-01.md\n' },
    });
    expect(await main([], b.deps)).toBe(0);
    expect(b.out()).toContain('SHIP NON COMMITE');
    expect(b.out()).toContain('specs/a-01.md');
    expect(b.gitCalls('push').length).toBe(1);
  });

  // ⚠️ Mutation : lancer le hook sans garde de présence, ou s'arrêter → rouge.
  it('hook absent → pas de commit, séquence poursuivie', async () => {
    const b = banc({ backlogJson: BACKLOG });
    expect(await main([], b.deps)).toBe(0);
    expect(b.calls.filter((c) => c.args[0] === b.backlogTool)).toEqual([]);
    expect(b.gitCalls('add')).toEqual([]);
    expect(b.gitCalls('commit')).toEqual([]);
    expect(b.gitCalls('push').length).toBe(1);
  });

  // ⚠️ Mutation : faire d'un hook en échec un arrêt de la séquence → rouge.
  it('hook en échec → affiché, séquence poursuivie', async () => {
    const b = banc({ hook: '', state: { hookStatus: 1 } });
    expect(await main([], b.deps)).toBe(0);
    expect(b.gitCalls('push').length).toBe(1);
  });

  // ⚠️ Mutation : aucun id transitionné mais commit quand même → rouge.
  it('« rien à faire » → aucun add ni commit', async () => {
    const b = banc({ hook: '[backlog:hook] ship : rien à faire\n', backlogJson: BACKLOG });
    expect(await main([], b.deps)).toBe(0);
    expect(b.out()).toContain('rien à faire');
    expect(b.gitCalls('add')).toEqual([]);
    expect(b.gitCalls('commit')).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-183 — writeMarker', () => {
  // ⚠️ Mutation : ajouter un champ, omettre `format`, ou écrire ailleurs → rouge.
  it('écrit au chemin donné, champs format/validated/pushed/steps exacts', () => {
    const dir = tmp('skill183-marqueur-');
    const chemin = path.join(dir, MARQUEUR);
    writeMarker(chemin, { validated: 'v1', pushed: 'p2', steps: ['a', 'b:c'], intrus: 'x' });
    expect(JSON.parse(fs.readFileSync(chemin, 'utf8'))).toEqual({
      format: 1,
      validated: 'v1',
      pushed: 'p2',
      steps: ['a', 'b:c'],
    });
  });

  // ⚠️ Mutation : écrire le marqueur à un chemin calculé au lieu de `--git-path` → rouge.
  it('main l’écrit au chemin rendu par `git rev-parse --git-path`', async () => {
    const b = banc();
    expect(await main([], b.deps)).toBe(0);
    const gp = b.calls.filter((c) => c.cmd === 'git' && c.args[1] === '--git-path').map((c) => c.args[2]);
    expect(gp).toContain(MARQUEUR);
    expect(fs.existsSync(b.markerPath)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-183 — bout-en-bout réel (dépôt git temporaire + remote nu)', () => {
  function git(cwd, ...args) {
    const r = realSpawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.invalid', ...args], {
      cwd,
      encoding: 'utf8',
    });
    if (r.status !== 0) throw new Error(`git ${args.join(' ')} : ${r.stderr}`);
    return r.stdout.trim();
  }

  function monter(rouge, variante = {}) {
    const base = tmp('skill183-e2e-');
    const remote = path.join(base, 'remote.git');
    const repo = path.join(base, 'repo');
    const logsBase = path.join(base, 'logs');
    fs.mkdirSync(logsBase);
    git(base, 'init', '-q', '--bare', '-b', 'main', remote);
    git(base, 'init', '-q', '-b', 'main', repo);
    fs.writeFileSync(
      path.join(repo, 'package.json'),
      JSON.stringify(
        {
          name: 'skill183-e2e',
          private: true,
          scripts: {
            un: 'node -e "console.log(1)"',
            deux: rouge ? 'node -e "process.exit(1)"' : 'node -e "console.log(2)"',
          },
        },
        null,
        2
      )
    );
    fs.mkdirSync(path.join(repo, '.claude'));
    fs.writeFileSync(path.join(repo, '.claude', 'flow.json'), JSON.stringify({ deploy: ['un', 'deux'] }));
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'init');
    git(repo, 'remote', 'add', 'origin', remote);
    git(repo, 'push', '-q', 'origin', 'HEAD:main');
    const initial = git(repo, 'rev-parse', 'HEAD');
    fs.writeFileSync(path.join(repo, 'README.md'), 'deux\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'second');
    const head = git(repo, 'rev-parse', 'HEAD');
    if (variante.nonSuiviMasque) {
      // Config courante sur les gros dépôts : `git status --porcelain` nu n'y
      // rend plus les fichiers non suivis.
      git(repo, 'config', 'status.showUntrackedFiles', 'no');
      fs.mkdirSync(path.join(repo, 'src'));
      fs.writeFileSync(path.join(repo, 'src', 'nouveau.ts'), 'export const x = 1;\n');
    }
    let out = '';
    const deps = {
      cwd: repo,
      tmpdir: logsBase,
      backlogTool: path.join(base, 'absent', 'backlog.mjs'),
      pushTool: path.join(base, 'absent', 'push.mjs'),
      stdout: (s) => {
        out += s;
      },
      stderr: (s) => {
        out += s;
      },
    };
    return { base, remote, repo, logsBase, initial, head, deps, out: () => out };
  }

  // ⚠️ Mutation : ne pas pousser, ou pousser sans écrire le marqueur → rouge.
  it('vert → le remote porte le HEAD et le marqueur existe', async () => {
    const e = monter(false);
    expect(await main([], e.deps), e.out()).toBe(0);
    expect(git(e.base, '--git-dir', e.remote, 'rev-parse', 'main')).toBe(e.head);
    const marqueur = path.join(e.repo, '.git', MARQUEUR);
    expect(fs.existsSync(marqueur), e.out()).toBe(true);
    const m = JSON.parse(fs.readFileSync(marqueur, 'utf8'));
    expect(m).toEqual({ format: 1, validated: e.head, pushed: e.head, steps: ['un', 'deux'] });
    expect(fs.readdirSync(e.logsBase)).toEqual([]);
  }, 120000);

  // ⚠️ Mutation : relevé `git status --porcelain` sans `--untracked-files=normal`
  // → le fichier non suivi est invisible, le marqueur est écrit → rouge.
  it('vert, fichier non suivi + status.showUntrackedFiles=no → poussé, pas de marqueur', async () => {
    const e = monter(false, { nonSuiviMasque: true });
    expect(await main([], e.deps), e.out()).toBe(0);
    expect(git(e.base, '--git-dir', e.remote, 'rev-parse', 'main')).toBe(e.head);
    expect(fs.existsSync(path.join(e.repo, '.git', MARQUEUR)), e.out()).toBe(false);
    expect(e.out()).toMatch(/marqueur non écrit/i);
  }, 120000);

  // ⚠️ Mutation : pousser malgré le rouge, ou supprimer le log → rouge.
  it('rouge → le remote n’a pas bougé et le log est conservé', async () => {
    const e = monter(true);
    expect(await main([], e.deps), e.out()).toBe(3);
    expect(git(e.base, '--git-dir', e.remote, 'rev-parse', 'main')).toBe(e.initial);
    const logs = fs.readdirSync(e.logsBase);
    expect(logs.length).toBe(1);
    const fichiers = fs.readdirSync(path.join(e.logsBase, logs[0]));
    expect(fichiers.length).toBeGreaterThan(0);
    expect(e.out()).toContain(path.join(e.logsBase, logs[0]));
    expect(fs.existsSync(path.join(e.repo, '.git', MARQUEUR))).toBe(false);
  }, 120000);
});

// ---------------------------------------------------------------------------
// SKILL-196 — mode snapshot (specs/skill-196.md, § Portée 4 et § Tests).
//
// Banc dédié : le checkout principal est un dossier réel, le snapshot aussi —
// créé par le `git worktree add` simulé, qui y écrit le contenu de `X`
// (`flow.json`, `package.json`, fichiers suivis) puis ce qu'un hook
// `post-checkout` y aurait déposé ; retiré par le `git worktree remove` simulé.
// Chaque commande git est routée sur son `cwd` : checkout principal ou snapshot.
// ---------------------------------------------------------------------------

const X = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0';
const HELP_AVEC_UPTO = 'hook <start <ID>|merge|ship [--upto <ref>]>\n  --upto : ship borné aux tickets dont un commit feat/fix est ancêtre de <ref>\n';
const INTROUVABLE_196 = 'skill196-dependance-introuvable-q7z';

function ecrireTout(racine, fichiers) {
  for (const [rel, contenu] of Object.entries(fichiers ?? {})) {
    const f = path.join(racine, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    if (contenu === null) fs.mkdirSync(f, { recursive: true });
    else fs.writeFileSync(f, contenu);
  }
}

/**
 * `opts.xSteps` : { nom: { code, effet } } — les scripts de `X` et leur
 * comportement simulé ; `effet(state, b)` peut déplacer un HEAD, salir un
 * statut, lire le snapshot ou lever.
 * `opts.xFlow` : contenu de `flow.json` dans `X` (objet, chaîne brute, ou `null`
 * pour un fichier absent). `opts.liveFlow` : celui du checkout principal.
 * `opts.liveFiles`, `opts.xFiles`, `opts.postCheckout` : fichiers (`null` =
 * dossier) écrits dans le checkout, dans `X`, et par le hook post-checkout.
 */
function bancSnap(opts = {}) {
  const dir = tmp('skill196-projet-');
  const logsBase = tmp('skill196-logs-');
  const outils = tmp('skill196-outils-');
  fs.mkdirSync(path.join(dir, '.gitfake'));
  const xSteps = opts.xSteps ?? { a: {}, b: {} };
  const liveFlow = opts.liveFlow ?? { deploy: ['live-seulement'], snapshot: { copy: opts.copy ?? [] } };
  ecrireTout(dir, {
    '.claude/flow.json': typeof liveFlow === 'string' ? liveFlow : JSON.stringify(liveFlow),
    'package.json': JSON.stringify({ scripts: { 'live-seulement': 'x' } }),
    ...opts.liveFiles,
  });
  const xFlow = opts.xFlow === undefined ? { deploy: Object.keys(xSteps), snapshot: {} } : opts.xFlow;
  const xPkg = opts.xPkg ?? { scripts: Object.fromEntries(Object.keys(xSteps).map((n) => [n, 'x'])) };
  // SKILL-286 : `opts.nomSnap` — le nom du snapshot d'un run à blanc
  // (`flow-a-blanc-<sha12>-<horodatage>-<pid>`), que le banc ne peut deviner.
  const nomSnap = opts.nomSnap ?? `flow-deploy-${X.slice(0, 12)}-t`;
  const snapPath = path.join(dir, '.claude', 'worktrees', nomSnap);
  const backlogTool = path.join(outils, 'backlog.mjs');
  const pushTool = path.join(outils, 'push.mjs');
  if (opts.bundle !== false) fs.writeFileSync(backlogTool, '// factice');

  const state = {
    mainHead: X,
    snapHead: X,
    mainStatus: '',
    snapStatus: '',
    snapStatusFails: false,
    snapIgnored: 0,
    tracked: [],
    worktreeAddStatus: 0,
    worktreeList: [],
    fetchStatus: 0,
    ancestorStatus: 0,
    pushStatus: 0,
    removeStatus: 0,
    // Ce que fait un `worktree remove` en échec : 'rien' (enregistrement et
    // dossier restés), 'desenregistre' (métadonnées retirées, dossier resté :
    // fichier verrouillé sous Windows), 'efface-dossier' (dossier retiré,
    // enregistrement resté).
    removeEffet: 'rien',
    // `worktree add` en échec APRÈS création et enregistrement (hook
    // post-checkout en échec).
    worktreeAddRegisters: false,
    listStatus: 0,
    mainBranch: 'main',
    pushEffet: null,
    postCount: 0,
    helpOut: HELP_AVEC_UPTO,
    hookOut: (ref) => `[backlog:hook] ship : borné à ${ref}\n[backlog:hook] ship : rien à faire\n`,
    markerAtPush: null,
    ...opts.state,
  };
  const markerPath = path.join(dir, '.gitfake', MARQUEUR);
  const calls = [];
  let out = '';
  const b = {};

  function spawnSync(cmd, a, o2) {
    const args = Array.isArray(a) ? a : [];
    const o = (Array.isArray(a) ? o2 : a) ?? {};
    calls.push({ cmd, args, opts: o });
    const ok = (stdout = '') => ({ status: 0, stdout, stderr: '' });
    const ko = (status, stderr) => ({ status, stdout: '', stderr });
    if (cmd === 'git') {
      const dansSnap = o.cwd !== undefined && path.resolve(o.cwd) === path.resolve(snapPath);
      const j = args.join(' ');
      if (j === 'rev-parse --abbrev-ref HEAD') return ok(`${state.mainBranch}\n`);
      if (args[0] === 'rev-parse' && args[1] === '--git-path') return ok(`.gitfake/${args[2]}\n`);
      if (j === 'rev-parse --git-common-dir') return ok('.gitfake\n');
      if (j === 'rev-parse HEAD') {
        // SKILL-280 (D1) : le verrou de `main` est-il tenu au relevé de X ?
        if (!dansSnap && state.verrouAuReleveX === undefined) {
          state.verrouAuReleveX = fs.existsSync(path.join(dir, '.gitfake', 'flow-send.lock'));
        }
        const h = dansSnap ? state.snapHead : state.mainHead;
        return h === null ? ko(128, 'fatal: HEAD illisible\n') : ok(`${h}\n`);
      }
      if (args.includes('status') && args.includes('--')) return ok('');
      if (args.includes('status')) {
        if (!dansSnap) return ok(state.mainStatus);
        return state.snapStatusFails ? ko(128, 'fatal: index illisible\n') : ok(state.snapStatus);
      }
      if (j === 'worktree list --porcelain') {
        if (state.listStatus !== 0) return ko(state.listStatus, 'fatal: worktree list illisible\n');
        const blocs = [`worktree ${dir}\nHEAD ${state.mainHead}\nbranch refs/heads/main\n`];
        for (const p of state.worktreeList) blocs.push(`worktree ${p}\nHEAD ${X}\ndetached\n`);
        return ok(blocs.join('\n'));
      }
      if (args[0] === 'check-ignore') {
        const cible = args[args.length - 1];
        if (dansSnap) return state.tracked.includes(cible) ? ko(1, '') : ok(`${cible}\n`);
        return state.snapIgnored === 0 ? ok(`${cible}\n`) : ko(state.snapIgnored, '');
      }
      if (args[0] === 'worktree' && args[1] === 'add') {
        if (state.worktreeAddStatus !== 0 && !state.worktreeAddRegisters) {
          return ko(state.worktreeAddStatus, 'fatal: worktree add impossible\n');
        }
        const cible = args[3];
        fs.mkdirSync(cible, { recursive: true });
        const fichiers = { 'package.json': JSON.stringify(xPkg), ...opts.xFiles };
        if (xFlow !== null) fichiers['.claude/flow.json'] = typeof xFlow === 'string' ? xFlow : JSON.stringify(xFlow);
        ecrireTout(cible, fichiers);
        ecrireTout(cible, opts.postCheckout);
        // Comme git : enregistré, chemin en `/`.
        state.worktreeList.push(cible.replace(/\\/g, '/'));
        if (state.worktreeAddStatus !== 0) return ko(state.worktreeAddStatus, 'error: hook post-checkout en échec\n');
        return ok(`Preparing worktree (detached HEAD ${X.slice(0, 7)})\n`);
      }
      if (args[0] === 'worktree' && args[1] === 'remove') {
        // SKILL-280 (D1) : le verrou de `main` est-il encore tenu au retrait ?
        state.verrouAuRetrait = fs.existsSync(path.join(dir, '.gitfake', 'flow-send.lock'));
        const cible = args[args.length - 1];
        const desenregistrer = () => {
          state.worktreeList = state.worktreeList.filter((p) => path.resolve(p) !== path.resolve(cible));
        };
        if (state.removeStatus !== 0) {
          if (state.removeEffet === 'desenregistre') desenregistrer();
          if (state.removeEffet === 'efface-dossier') fs.rmSync(cible, { recursive: true, force: true });
          return ko(state.removeStatus, 'error: failed to delete: Invalid argument\n');
        }
        fs.rmSync(cible, { recursive: true, force: true });
        desenregistrer();
        return ok();
      }
      if (args[0] === 'fetch') {
        return state.fetchStatus === 0 ? ok() : ko(state.fetchStatus, 'fatal: unable to access remote\n');
      }
      if (args[0] === 'merge-base') {
        if (state.ancestorStatus === 0) return ok();
        return ko(state.ancestorStatus, state.ancestorStatus === 1 ? '' : 'fatal: Not a valid object name origin/main\n');
      }
      if (args[0] === 'push') {
        state.markerAtPush = fs.existsSync(markerPath);
        if (state.pushEffet) state.pushEffet(state, b);
        return state.pushStatus === 0 ? ok() : ko(state.pushStatus, ' ! [rejected] (fetch first)\n');
      }
      if (args[0] === 'rev-list') return ok(`${state.postCount}\n`);
      if (args[0] === 'add' || args[0] === 'commit') return ok();
      // SKILL-279 (D3) : le diff du rejeu ciblé.
      if (args[0] === 'diff' && args[1] === '--name-only') return ok(state.diffNoms ?? '');
      if (args[0] === 'diff') return { status: 1, stdout: '', stderr: '' };
      throw new Error(`git inattendu : ${j}`);
    }
    if (args[0] === backlogTool) {
      if (args[1] === 'help') return ok(state.helpOut);
      if (args[1] === 'hook') {
        // SKILL-230 : le verrou de `main` est-il tenu pendant le ship ?
        state.verrouAuShip = fs.existsSync(path.join(dir, '.gitfake', 'flow-send.lock'));
        return ok(state.hookOut(args[4]));
      }
      throw new Error(`bundle inattendu : ${args.join(' ')}`);
    }
    if (args[0] === pushTool) return ok();
    let nom = null;
    if (cmd === 'npm' && args[0] === 'run') nom = args[1];
    else if (/^npm run /.test(cmd)) nom = cmd.slice('npm run '.length);
    if (nom !== null) {
      // SKILL-279 (D4) : le rejeu ciblé, comme dans `banc`.
      const cible = nom.indexOf(' -- ');
      if (cible !== -1) nom = nom.slice(0, cible);
      const s = xSteps[nom] ?? {};
      const fd = o.stdio?.[1];
      if (s.rejeu && (cible !== -1 || args.includes('--'))) {
        if (typeof fd === 'number') fs.writeSync(fd, s.rejeu.out ?? 'rejeu\n');
        return { status: s.rejeu.code ?? 0, stdout: null, stderr: null };
      }
      if (typeof fd === 'number') fs.writeSync(fd, s.out ?? `sortie de ${nom}\n`);
      if (s.effet) s.effet(state, b);
      return { status: s.code ?? 0, stdout: null, stderr: null };
    }
    throw new Error(`processus inattendu : ${cmd} ${args.join(' ')}`);
  }

  const deps = {
    spawnSync,
    cwd: dir,
    platform: 'linux',
    tmpdir: logsBase,
    backlogTool,
    pushTool,
    execPath: 'node',
    suffix: () => 't',
    pid: 4242,
    pidVivant: () => true,
    // SKILL-282 : heure de démarrage inconnue — régime de D3, aucun processus réel.
    heureDemarrage: () => null,
    stdout: (s) => {
      out += s;
    },
    stderr: (s) => {
      out += s;
    },
    ...opts.deps,
  };
  Object.assign(b, {
    deps,
    calls,
    state,
    dir,
    snapPath,
    backlogTool,
    markerPath,
    out: () => out,
    npmCalls: () => calls.filter((c) => c.cmd === 'npm' || /^npm run /.test(c.cmd)),
    git: (verbe, sous) => calls.filter((c) => c.cmd === 'git' && c.args[0] === verbe && (sous === undefined || c.args[1] === sous)),
    bundle: (verbe) => calls.filter((c) => c.args[0] === backlogTool && (verbe === undefined || c.args[1] === verbe)),
    idx: (pred) => calls.findIndex(pred),
  });
  return b;
}

// Le retrait du snapshot, affirmé sur chaque cas à partir de sa création.
function retire(b) {
  expect(fs.existsSync(b.snapPath), `snapshot laissé sur disque :\n${b.out()}`).toBe(false);
  const r = b.git('worktree', 'remove');
  expect(r.length).toBe(1);
  expect(r[0].args).toEqual(['worktree', 'remove', '--force', b.snapPath]);
  expect(path.resolve(r[0].opts.cwd)).toBe(path.resolve(b.dir));
  expect(b.state.worktreeList.map((p) => path.resolve(p))).not.toContain(path.resolve(b.snapPath));
}

describe('SKILL-196 — mode snapshot : nominal', () => {
  // D1 — ⚠️ Mutations : jouer la liste ou les scripts du checkout live, jouer
  // les étapes hors du snapshot, pousser `HEAD:main`, lancer le ship AVANT le
  // push ou sans `--upto X`, oublier la ligne de tête → rouge.
  it('D1 — worktree sur X, étapes de X jouées dans le snapshot, marqueur X/X, push X:refs/heads/main puis ship --upto X', async () => {
    const b = bancSnap();
    expect(await main([], b.deps), b.out()).toBe(0);
    const add = b.git('worktree', 'add');
    expect(add).toHaveLength(1);
    expect(add[0].args).toEqual(['worktree', 'add', '--detach', b.snapPath, X]);
    expect(b.npmCalls().map((c) => c.args[1])).toEqual(['a', 'b']);
    for (const c of b.npmCalls()) expect(path.resolve(c.opts.cwd)).toBe(path.resolve(b.snapPath));
    expect(b.git('fetch')[0].args).toEqual(['fetch', 'origin', 'main']);
    expect(b.git('merge-base')[0].args).toEqual(['merge-base', '--is-ancestor', 'origin/main', X]);
    const m = JSON.parse(fs.readFileSync(b.markerPath, 'utf8'));
    expect(m).toEqual({ format: 1, validated: X, pushed: X, steps: ['a', 'b'] });
    expect(b.state.markerAtPush).toBe(true);
    const push = b.git('push');
    expect(push).toHaveLength(1);
    expect(push[0].args).toEqual(['push', 'origin', `${X}:refs/heads/main`]);
    expect(path.resolve(push[0].opts.cwd)).toBe(path.resolve(b.dir));
    const iPush = b.idx((c) => c.cmd === 'git' && c.args[0] === 'push');
    const iHook = b.idx((c) => c.args[0] === b.backlogTool && c.args[1] === 'hook');
    expect(iHook).toBeGreaterThan(iPush);
    const hook = b.bundle('hook')[0];
    expect(hook.args).toEqual([b.backlogTool, 'hook', 'ship', '--upto', X]);
    expect(path.resolve(hook.opts.cwd)).toBe(path.resolve(b.dir));
    const tete = b.out().split('\n').find((l) => l.startsWith('[flow] Séquence deploy'));
    expect(tete, b.out()).toBeDefined();
    expect(tete).toContain(`snapshot de ${X}`);
    expect(tete).toContain('a → b');
    expect(tete).toContain('aucune vérification implicite');
    expect(b.out()).toContain(`✓ Poussé sur main : ${X}.`);
    expect(b.out()).not.toMatch(/⚠.*(ship|borné)/);
    retire(b);
  });

  // D2 — ⚠️ Mutation : pousser `HEAD:main` (le HEAD avancé) au lieu de X, ou
  // sortir en 6 sur un main qui avance → rouge.
  it('D2 — HEAD du checkout principal qui avance pendant les étapes → 0, X poussé, commits postérieurs comptés', async () => {
    const b = bancSnap({
      xSteps: {
        a: {
          effet: (s) => {
            s.mainHead = 'feedfacefeedfacefeedfacefeedfacefeedface';
            s.postCount = 2;
          },
        },
      },
    });
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(b.git('push')[0].args).toEqual(['push', 'origin', `${X}:refs/heads/main`]);
    expect(b.git('rev-list')[0].args).toEqual(['rev-list', '--count', `${X}..HEAD`]);
    expect(b.out()).toContain(`✓ Poussé sur main : ${X}.`);
    expect(b.out()).toMatch(/\b2 commits? de main postérieurs? à X/);
    expect(b.out()).not.toContain('HEAD déplacé');
    retire(b);
  });

  // D20 — ⚠️ Mutation : reprendre en mode snapshot la règle du mode historique
  // (marqueur refusé sur arbre live sale) → rouge.
  it('D20 — checkout live sale au départ → run et marqueur normaux', async () => {
    const b = bancSnap({ state: { mainStatus: ' M lib/x.ts\n?? brouillon.txt\n' } });
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(JSON.parse(fs.readFileSync(b.markerPath, 'utf8'))).toEqual({ format: 1, validated: X, pushed: X, steps: ['a', 'b'] });
    expect(b.out()).not.toMatch(/marqueur non écrit/i);
    retire(b);
  });

  // D21 — ⚠️ Mutation : ne pas nommer le mode dans la ligne de tête → rouge.
  it('D21 — sans `snapshot` → la ligne de tête dit « checkout live », aucun worktree créé', async () => {
    const b = banc({ scripts: { a: {} } });
    expect(await main([], b.deps)).toBe(0);
    const tete = b.out().split('\n').find((l) => l.startsWith('[flow] Séquence deploy'));
    expect(tete, b.out()).toBeDefined();
    expect(tete).toContain('checkout live');
    expect(tete).not.toContain('snapshot de');
    expect(b.calls.filter((c) => c.cmd === 'git' && c.args[0] === 'worktree')).toEqual([]);
  });
});

describe('SKILL-196 — mode snapshot : création et configuration', () => {
  // D4 — ⚠️ Mutation : créer le worktree sans `check-ignore`, ou malgré son
  // échec → rouge.
  it('D4 — chemin du snapshot non ignoré par git → 2, aucun worktree add', async () => {
    const b = bancSnap({ state: { snapIgnored: 1 } });
    expect(await main([], b.deps), b.out()).toBe(2);
    const ci = b.git('check-ignore');
    expect(ci.length).toBeGreaterThan(0);
    expect(ci[0].args.slice(0, 2)).toEqual(['check-ignore', '-q']);
    expect(ci[0].args[2].replace(/\\/g, '/')).toBe(`.claude/worktrees/flow-deploy-${X.slice(0, 12)}-t`);
    expect(b.git('worktree', 'add')).toEqual([]);
    expect(b.npmCalls()).toEqual([]);
    expect(b.out()).toContain('.claude/worktrees');
  });

  // D5 — ⚠️ Mutation : poursuivre après un `worktree add` en échec → rouge.
  // ⚠️ Mutation : lancer un `worktree remove` sur un chemin que git n'a pas
  // enregistré (il pourrait ne pas être à ce run) → rouge.
  it('D5 — worktree add en échec → 2, aucune étape, sortie git relayée', async () => {
    const b = bancSnap({ state: { worktreeAddStatus: 128 } });
    expect(await main([], b.deps), b.out()).toBe(2);
    expect(b.npmCalls()).toEqual([]);
    expect(b.git('push')).toEqual([]);
    expect(b.git('worktree', 'remove')).toEqual([]);
    expect(b.out()).toContain('worktree add impossible');
  });

  // Finding 3 de la gate : un hook `post-checkout` en échec fait sortir
  // `worktree add` en non-zéro APRÈS la création et l'enregistrement du
  // worktree (constaté sous git 2.53.0.windows.2). ⚠️ Mutation : traiter tout
  // échec de `worktree add` comme « rien n'a été créé » → snapshot enregistré
  // laissé → rouge.
  it('D5 — worktree add en échec APRÈS enregistrement (hook post-checkout) → 2, aucune étape, snapshot retiré', async () => {
    const b = bancSnap({ state: { worktreeAddStatus: 3, worktreeAddRegisters: true } });
    expect(await main([], b.deps), b.out()).toBe(2);
    expect(b.npmCalls()).toEqual([]);
    expect(b.git('push')).toEqual([]);
    expect(b.out()).toContain('post-checkout');
    retire(b);
  });

  // D6 — ⚠️ Mutations : lire la liste dans le checkout live, rendre 10 pour un
  // X sans `deploy`, ne pas contrôler les scripts de X → rouge.
  const casD6 = [
    ['flow.json de X absent', { xFlow: null }],
    ['flow.json de X sans deploy', { xFlow: {} }],
    ['flow.json de X sans snapshot', { xFlow: { deploy: ['a'] } }],
    ['flow.json de X invalide', { xFlow: '{ "deploy": [' }],
    ['script absent du package.json de X', { xFlow: { deploy: ['a', 'manquant'], snapshot: {} } }],
  ];
  for (const [nom, o] of casD6) {
    it(`D6 — ${nom} → 2, aucune étape, snapshot retiré`, async () => {
      const b = bancSnap({ xSteps: { a: {} }, ...o });
      expect(await main([], b.deps), b.out()).toBe(2);
      expect(b.npmCalls()).toEqual([]);
      expect(b.git('push')).toEqual([]);
      retire(b);
    });
  }

  // D7 — ⚠️ Mutations : copier une entrée suivie par git (contenu de X
  // remplacé), copier un dossier, ou ignorer une source absente → rouge.
  const casD7 = [
    ['entrée suivie par git dans le snapshot', { copy: ['.env.local'], liveFiles: { '.env.local': 'LIVE' }, state: { tracked: ['.env.local'] } }],
    ['source absente', { copy: ['.env.local'] }],
    ['source qui est un dossier', { copy: ['conf'], liveFiles: { conf: null } }],
  ];
  for (const [nom, o] of casD7) {
    it(`D7 — copy : ${nom} → 2, aucune étape, snapshot retiré`, async () => {
      const b = bancSnap(o);
      expect(await main([], b.deps), b.out()).toBe(2);
      expect(b.npmCalls()).toEqual([]);
      expect(b.out()).toContain(o.copy[0]);
      retire(b);
    });
  }

  // D7 bis — le contrôle d'ignorance se fait DANS le snapshot. ⚠️ Mutation :
  // le lancer depuis le checkout principal → rouge.
  it('D7 — check-ignore de l’entrée lancé dans le snapshot', async () => {
    const b = bancSnap({ copy: ['.env.local'], liveFiles: { '.env.local': 'LIVE' } });
    expect(await main([], b.deps), b.out()).toBe(0);
    const ci = b.git('check-ignore').filter((c) => c.args[c.args.length - 1] === '.env.local');
    expect(ci).toHaveLength(1);
    expect(path.resolve(ci[0].opts.cwd)).toBe(path.resolve(b.snapPath));
    retire(b);
  });

  // D8 — ⚠️ Mutation : écraser une destination déjà présente (lien physique
  // du post-checkout tronqué) → rouge ; ne pas copier une destination absente
  // (sous-dossier compris) → rouge.
  it('D8 — destination présente non écrasée, destination absente copiée, run poursuivi', async () => {
    const lu = {};
    const b = bancSnap({
      copy: ['.env.local', 'cfg/x.json'],
      liveFiles: { '.env.local': 'LIVE', 'cfg/x.json': 'CFG' },
      postCheckout: { '.env.local': 'POST-CHECKOUT' },
      xSteps: {
        a: {
          effet: (s, bb) => {
            lu.env = fs.readFileSync(path.join(bb.snapPath, '.env.local'), 'utf8');
            lu.cfg = fs.readFileSync(path.join(bb.snapPath, 'cfg', 'x.json'), 'utf8');
          },
        },
      },
    });
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(lu).toEqual({ env: 'POST-CHECKOUT', cfg: 'CFG' });
    expect(fs.readFileSync(path.join(b.dir, '.env.local'), 'utf8')).toBe('LIVE');
    retire(b);
  });
});

describe('SKILL-196 — mode snapshot : environnement et relevés', () => {
  // D9 — ⚠️ Mutations : sauter la comparaison des lockfiles, ou le contrôle de
  // résolution, ou les faire après les étapes → rouge.
  const casD9 = [
    ['lockfile différent', { liveFiles: { 'package-lock.json': '{"v":2}' }, xFiles: { 'package-lock.json': '{"v":1}' } }],
    ['lockfile absent du checkout principal seulement', { xFiles: { 'package-lock.json': '{"v":1}' } }],
    ['dépendance non résolue', { xPkg: { scripts: { a: 'x', b: 'x' }, devDependencies: { [INTROUVABLE_196]: '1' } } }],
  ];
  for (const [nom, o] of casD9) {
    it(`D9 — ${nom} → 9, aucune étape jouée, snapshot retiré`, async () => {
      const b = bancSnap(o);
      expect(await main([], b.deps), b.out()).toBe(9);
      expect(b.npmCalls()).toEqual([]);
      expect(b.git('push')).toEqual([]);
      retire(b);
    });
  }

  // D9 bis — ⚠️ Mutation : comparer autre chose que les octets (refuser deux
  // lockfiles identiques) → rouge.
  it('D9 — lockfiles identiques → run poursuivi', async () => {
    const b = bancSnap({ liveFiles: { 'package-lock.json': '{"v":1}' }, xFiles: { 'package-lock.json': '{"v":1}' } });
    expect(await main([], b.deps), b.out()).toBe(0);
    retire(b);
  });

  // D10 — ⚠️ Mutation : ne pas relever le statut du snapshot au départ, ou lire
  // un échec comme propre → rouge.
  for (const [nom, st] of [
    ['statut non vide', { snapStatus: ' M src/x.ts\n' }],
    ['statut null (git status en échec)', { snapStatusFails: true }],
  ]) {
    it(`D10 — ${nom} avant les étapes → 7, aucune étape, snapshot retiré`, async () => {
      const b = bancSnap({ state: st });
      expect(await main([], b.deps), b.out()).toBe(7);
      expect(b.npmCalls()).toEqual([]);
      expect(b.git('push')).toEqual([]);
      retire(b);
    });
  }

  // D11 — ⚠️ Mutations : ne relever que le statut et pas le HEAD (le scénario
  // `/sync-all` qui rebase le snapshot), ou ne pas re-relever le statut → rouge.
  const casD11 = [
    ['statut modifié par les étapes', (s) => (s.snapStatus = ' M src/formate.ts\n'), 'statut'],
    ['statut en échec après les étapes', (s) => (s.snapStatusFails = true), 'statut'],
    ['HEAD du snapshot différent de X après les étapes', (s) => (s.snapHead = 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef'), 'HEAD'],
  ];
  for (const [nom, effet, releve] of casD11) {
    it(`D11 — ${nom} → 7, aucun push ni ship, relevé fautif nommé`, async () => {
      const b = bancSnap({ xSteps: { a: { effet } } });
      expect(await main([], b.deps), b.out()).toBe(7);
      expect(b.git('push')).toEqual([]);
      expect(b.git('fetch')).toEqual([]);
      expect(b.bundle()).toEqual([]);
      expect(fs.existsSync(b.markerPath)).toBe(false);
      expect(b.out()).toContain(releve);
      retire(b);
    });
  }
});

describe('SKILL-196 — mode snapshot : étapes, remote, push', () => {
  // D3 — ⚠️ Mutation : poursuivre vers push ou ship après un rouge → rouge.
  it('D3 — étape rouge → 3, aucun push ni ship, snapshot retiré', async () => {
    const b = bancSnap({ xSteps: { a: {}, b: { code: 1 }, c: {} } });
    expect(await main([], b.deps), b.out()).toBe(3);
    expect(b.npmCalls().map((c) => c.args[1])).toEqual(['a', 'b']);
    expect(b.git('push')).toEqual([]);
    expect(b.bundle()).toEqual([]);
    retire(b);
  });

  // D12 — ⚠️ Mutations : pousser sans constater l'ascendance, ou faire un
  // `pull --rebase` dans le checkout live → rouge.
  it('D12 — origin/main non ancêtre de X → 4, aucun push, marqueur non écrit', async () => {
    const b = bancSnap({ state: { ancestorStatus: 1 } });
    expect(await main([], b.deps), b.out()).toBe(4);
    expect(b.git('push')).toEqual([]);
    expect(b.git('pull')).toEqual([]);
    expect(fs.existsSync(b.markerPath)).toBe(false);
    expect(b.out()).toContain('origin/main a divergé de X');
    retire(b);
  });

  // ⚠️ Mutation : traiter un fetch en échec comme un succès, ou taire sa sortie → rouge.
  for (const [nom, st, attendu] of [
    ['fetch en échec', { fetchStatus: 128 }, 'unable to access remote'],
    ['merge-base en erreur (128)', { ancestorStatus: 128 }, 'Not a valid object name'],
  ]) {
    it(`D12 — ${nom} → 4, sortie git relayée, aucun push, marqueur non écrit`, async () => {
      const b = bancSnap({ state: st });
      expect(await main([], b.deps), b.out()).toBe(4);
      expect(b.out()).toContain(attendu);
      expect(b.git('push')).toEqual([]);
      expect(fs.existsSync(b.markerPath)).toBe(false);
      retire(b);
    });
  }

  // D13 — ⚠️ Mutations : laisser le marqueur, ou poser le ship AVANT le push
  // (il aurait tourné malgré le refus) → rouge.
  it('D13 — push refusé → 5, marqueur supprimé, aucun ship', async () => {
    const b = bancSnap({ state: { pushStatus: 1 } });
    expect(await main([], b.deps), b.out()).toBe(5);
    expect(b.state.markerAtPush).toBe(true);
    expect(fs.existsSync(b.markerPath)).toBe(false);
    expect(b.bundle()).toEqual([]);
    expect(b.out()).toContain('rejected');
    retire(b);
  });

  // Finding 6 de la gate : le marqueur a un emplacement unique (nom fixé par le
  // hook pre-push du projet), et le mode snapshot rend des runs concurrents
  // possibles. Un run ne supprime pas celui d'un autre.
  // ⚠️ Mutation : supprimer le marqueur au départ en mode snapshot (celui d'un
  // run concurrent qui pousse) → rouge.
  it('D13 — marqueur d’un autre run présent au départ → pas supprimé au départ, réécrit au push', async () => {
    const autre = { format: 1, validated: 'b'.repeat(40), pushed: 'b'.repeat(40), steps: ['z'] };
    const vu = {};
    const b = bancSnap({
      xSteps: {
        a: {
          effet: (s, bb) => {
            vu.pendant = fs.existsSync(bb.markerPath) ? JSON.parse(fs.readFileSync(bb.markerPath, 'utf8')) : null;
          },
        },
      },
    });
    fs.writeFileSync(b.markerPath, JSON.stringify(autre));
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(vu.pendant).toEqual(autre);
    expect(JSON.parse(fs.readFileSync(b.markerPath, 'utf8'))).toEqual({ format: 1, validated: X, pushed: X, steps: ['a'] });
    retire(b);
  });

  // ⚠️ Mutation : supprimer le marqueur sur refus sans vérifier qu'il est
  // encore celui de ce run (un run concurrent l'a réécrit) → rouge.
  it('D13 — push refusé, marqueur réécrit entre-temps par un autre run → 5, marqueur de l’autre run laissé', async () => {
    const autre = { format: 1, validated: 'c'.repeat(40), pushed: 'c'.repeat(40), steps: ['z'] };
    const b = bancSnap({
      state: {
        pushStatus: 1,
        pushEffet: (s, bb) => fs.writeFileSync(bb.markerPath, JSON.stringify(autre)),
      },
    });
    expect(await main([], b.deps), b.out()).toBe(5);
    expect(JSON.parse(fs.readFileSync(b.markerPath, 'utf8'))).toEqual(autre);
    expect(b.out()).toMatch(/marqueur[^\n]*(laissé|autre run)/);
    retire(b);
  });

  // Finding 5 de la gate : la garde de branche ne joue qu'au départ, et en mode
  // snapshot un HEAD qui bouge n'est plus un échec. Le ship committe sur la
  // branche COURANTE du checkout principal : il ne se pose que si c'est encore
  // `main`. ⚠️ Mutations : lancer le ship sans relire la branche, ou la relire
  // avant le push → rouge ; compter les commits d'une autre branche comme « de
  // main » → rouge.
  it('checkout principal passé sur une autre branche pendant le run → 0, X poussé, ship non posé, aucun compte « de main »', async () => {
    const b = bancSnap({
      xSteps: {
        a: {
          effet: (s) => {
            s.mainBranch = 'claude/foo';
            s.mainHead = 'feedfacefeedfacefeedfacefeedfacefeedface';
            s.postCount = 3;
          },
        },
      },
    });
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(b.git('push')[0].args).toEqual(['push', 'origin', `${X}:refs/heads/main`]);
    expect(b.bundle('hook')).toEqual([]);
    expect(b.out()).toMatch(/⚠[^\n]*ship non posé[^\n]*claude\/foo/);
    expect(b.out()).not.toMatch(/de main postérieurs? à X/);
    expect(b.out()).toContain(`✓ Poussé sur main : ${X}.`);
    const iPush = b.idx((c) => c.cmd === 'git' && c.args[0] === 'push');
    const iBr = b.calls.findLastIndex((c) => c.cmd === 'git' && c.args.join(' ') === 'rev-parse --abbrev-ref HEAD');
    expect(iBr).toBeGreaterThan(iPush);
    retire(b);
  });
});

describe('SKILL-196 — mode snapshot : ship borné et garde de capacité', () => {
  // D14 — ⚠️ Mutation : sonder `help` ou avertir sans bundle → rouge.
  it('D14 — bundle absent → aucun help, aucun avertissement de ship, 0', async () => {
    const b = bancSnap({ bundle: false });
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(b.bundle()).toEqual([]);
    expect(b.out()).not.toContain('ship non posé');
    expect(b.out()).not.toContain('borné');
    retire(b);
  });

  // D15 — ⚠️ Mutations : appeler le hook sans sonder, ou sonder sur la seule
  // sous-chaîne `--upto` (présente ailleurs dans l'aide) → rouge.
  for (const [nom, aide] of [
    ['aide d’avant BLG-16', 'hook <start <ID>|merge|ship>\n'],
    ['--upto présent ailleurs que derrière ship', 'hook <start <ID>|merge|ship>\n  epic --upto <x>\n'],
  ]) {
    it(`D15 — ${nom} → hook non appelé, avertissement, 0`, async () => {
      const b = bancSnap({ state: { helpOut: aide } });
      expect(await main([], b.deps), b.out()).toBe(0);
      expect(b.bundle('help')).toHaveLength(1);
      expect(b.bundle('hook')).toEqual([]);
      expect(b.out()).toContain(
        'ship non posé — bundle backlog sans --upto (BLG-16) : npm run backlog:install dans backlog-cli'
      );
      retire(b);
    });
  }

  // D16 — ⚠️ Mutation : ne pas contrôler la ligne `borné à <X>` → rouge.
  for (const [nom, sortie] of [
    ['sortie sans ligne borné à', () => '[backlog:hook] A-01 : merged → shipped\n'],
    ['ligne borné à un autre SHA', () => '[backlog:hook] ship : borné à 0000000000000000000000000000000000000000\n'],
  ]) {
    it(`D16 — hook appelé, ${nom} → avertissement, 0`, async () => {
      const b = bancSnap({ state: { hookOut: sortie } });
      expect(await main([], b.deps), b.out()).toBe(0);
      expect(b.bundle('hook')).toHaveLength(1);
      expect(b.out()).toMatch(/⚠[^\n]*borné à/);
      retire(b);
    });
  }
});

// ---------------------------------------------------------------------------
// SKILL-280 (specs/skill-280.md, D1 à D4 et § Tests) — le deploy tient le
// verrou de `main` (`<git-common-dir>/flow-send.lock`, branche `'/deploy'`) DE
// BOUT EN BOUT : pris avant la première étape (live) ou avant le relevé de X
// (snapshot), relâché dans un `finally` après push, ship, pull et retrait du
// snapshot. Le ship se joue dans cette tenue — plus de seconde prise ni
// d'attente de 60 s (SKILL-230, § Portée 5, supersédé). Détenteur illisible au
// delà de l'attente → 12, rien de vérifié ni de poussé, réservation retirée.
describe('SKILL-280 — deploy.mjs : le verrou de main de bout en bout', () => {
  const T0 = 1_700_000_000_000;
  const horloge = (onSleep) => {
    const h = { t: T0, sleeps: [] };
    h.deps = {
      now: () => h.t,
      sleep: async (ms) => {
        h.sleeps.push(ms);
        if (h.sleeps.length > 20_000) throw new Error('banc : boucle d’attente sans fin');
        h.t += ms;
        if (onSleep) onSleep(h);
      },
    };
    return h;
  };
  // Un `fs` espion : les chemins passés à `openSync` (la prise du verrou).
  const espion = () => {
    const ouverts = [];
    return { ouverts, fs: { ...fs, openSync: (f, m) => (ouverts.push(f), fs.openSync(f, m)) } };
  };
  const verrouSnap = (b) => path.join(b.dir, '.gitfake', 'flow-send.lock');
  const illisible = (f) => {
    fs.writeFileSync(f, '');
    fs.utimesSync(f, new Date(T0), new Date(T0));
  };

  // ⚠️ Mutations : prendre le verrou après la première étape, le relâcher avant
  // le pull ou le push, le prendre une seconde fois au ship, ne pas le relâcher,
  // ou le prendre sous un autre libellé que `'/deploy'` → rouge.
  it('live — verrou pris avant la première étape, tenu au ship, au pull et au push, relâché à la fin, une seule prise', async () => {
    const e = espion();
    const b = banc({ hook: '', scripts: { a: {}, b: {} }, deps: { fs: e.fs } });
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(b.state.verrouAuxEtapes).toHaveLength(2);
    for (const c of b.state.verrouAuxEtapes) {
      expect(c, 'verrou absent pendant une étape').not.toBeNull();
      expect(JSON.parse(c)).toMatchObject({ pid: 4242, branche: '/deploy' });
    }
    expect(b.state.verrouAuShip).toBe(true);
    expect(b.state.verrouAuPull).toBe(true);
    expect(b.state.verrouAuPush).toBe(true);
    expect(fs.existsSync(b.verrou)).toBe(false);
    expect(e.ouverts.filter((f) => f === b.verrou)).toHaveLength(1);
    const rp = b.calls.filter((c) => c.cmd === 'git' && c.args.join(' ') === 'rev-parse --git-common-dir');
    expect(rp).toHaveLength(1);
    expect(rp[0].opts.cwd).toBe(b.dir);
    expect(b.out()).not.toMatch(/ship non posé/);
  });

  // ⚠️ Mutation : relâcher hors d'un `finally` (sur le seul chemin nominal) → rouge.
  it('live — étape rouge (3) → verrou relâché', async () => {
    const b = banc({ scripts: { a: { code: 1 } } });
    expect(await main([], b.deps), b.out()).toBe(3);
    expect(b.state.verrouAuxEtapes[0]).not.toBeNull();
    expect(fs.existsSync(b.verrou)).toBe(false);
  });

  // ⚠️ Mutation : relâcher hors d'un `finally` → rouge.
  it('live — hook qui lève → séquence poursuivie, verrou relâché', async () => {
    const b = banc({ hook: '', state: { hookThrows: true } });
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(b.state.verrouAuShip).toBe(true);
    expect(fs.existsSync(b.verrou)).toBe(false);
  });

  // ⚠️ Mutation : relâcher seulement sur un retour → l'exception laisse le
  // verrou → rouge.
  it('live — exception (pull qui lève) → propagée, verrou relâché', async () => {
    const b = banc({ hook: '', state: { pullThrows: true } });
    await expect(main([], b.deps)).rejects.toThrow('panne inattendue du pull');
    expect(b.state.verrouAuPull).toBe(true);
    expect(fs.existsSync(b.verrou)).toBe(false);
  });

  // D3/D2 : derrière un détenteur vivant, le deploy attend sans borne, en
  // réservant sa place ; il joue toute la séquence une fois le verrou libéré.
  // ⚠️ Mutations : sortir en 12 derrière un vivant, jouer une étape avant
  // d'avoir le verrou, ne pas réserver, laisser la réservation → rouge.
  it('live — détenteur vivant pendant 45 min → réservation posée, séquence jouée après la libération', async () => {
    let b;
    const resaPendant = [];
    const h = horloge((hh) => {
      resaPendant.push(fs.existsSync(fichierReservation(b.verrou)));
      if (hh.t - T0 === 45 * 60_000) fs.unlinkSync(b.verrou);
    });
    b = banc({ hook: '', deps: h.deps });
    fs.writeFileSync(b.verrou, `${JSON.stringify({ pid: 999, branche: 'claude/autre', ts: T0 })}\n`);
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(h.t - T0).toBe(45 * 60_000);
    expect(resaPendant.every(Boolean)).toBe(true);
    expect(fs.existsSync(fichierReservation(b.verrou))).toBe(false);
    expect(JSON.parse(b.state.verrouAuxEtapes[0])).toMatchObject({ pid: 4242, branche: '/deploy' });
    expect(b.out()).toMatch(/\[flow\] \/deploy en attente du verrou — tenu par PID 999, branche claude\/autre/);
    expect(fs.existsSync(b.verrou)).toBe(false);
  });

  // D4 — ⚠️ Mutations : jouer une étape, pousser, laisser la réservation, sortir
  // en 0 ou retirer le fichier du détenteur → rouge.
  it('live — détenteur illisible au-delà de l’attente → 12, aucune étape jouée, réservation retirée', async () => {
    const h = horloge();
    const b = banc({ hook: '', deps: h.deps });
    illisible(b.verrou);
    expect(await main([], b.deps), b.out()).toBe(12);
    expect(b.npmCalls()).toEqual([]);
    expect(b.gitCalls('pull')).toEqual([]);
    expect(b.gitCalls('push')).toEqual([]);
    expect(b.calls.filter((c) => c.args[0] === b.backlogTool)).toEqual([]);
    expect(fs.existsSync(fichierReservation(b.verrou))).toBe(false);
    expect(fs.readFileSync(b.verrou, 'utf8')).toBe('');
    expect(b.out()).toMatch(/✗ verrou de main non obtenu[^\n]*illisible/);
    expect(b.out()).toMatch(/rien n'est vérifié ni poussé/);
  });

  // Finding 1 de la gate : derrière la RÉSERVATION illisible d'un autre
  // deploy, le message nomme ce fichier-là — pas le verrou, que l'opérateur
  // irait retirer à tort — et ne prétend pas avoir retiré une réservation qui
  // n'est pas la sienne. ⚠️ Mutation : message bâti sur le chemin du verrou → rouge.
  it('live — réservation illisible au-delà de l’attente → 12, le message nomme la réservation, pas le verrou', async () => {
    const h = horloge();
    const b = banc({ hook: '', deps: h.deps });
    const resa = fichierReservation(b.verrou);
    illisible(resa);
    expect(await main([], b.deps), b.out()).toBe(12);
    expect(b.npmCalls()).toEqual([]);
    expect(fs.readFileSync(resa, 'utf8')).toBe('');
    const ligne = b.out().split('\n').find((l) => l.startsWith('✗ verrou de main non obtenu'));
    expect(ligne, b.out()).toBeDefined();
    expect(ligne).toContain(`réservation de /deploy illisible`);
    expect(ligne).toContain(`: ${resa} `);
    expect(ligne.split(resa).join('')).not.toContain(b.verrou);
    expect(ligne).not.toMatch(/réservation retirée/);
  });

  // Finding 4 de la gate : la garde « branche main » de l'étape 1 précède une
  // attente désormais sans borne ; la branche est RELUE une fois le verrou
  // tenu, avant tout relevé. ⚠️ Mutation : ne pas relire → `claude/foo` est
  // vérifiée et poussée sur main → rouge.
  it('live — checkout passé sur une autre branche pendant l’attente du verrou → 2, rien de vérifié ni poussé, verrou relâché', async () => {
    let b;
    const h = horloge((hh) => {
      if (hh.t - T0 === 10 * 60_000) {
        b.state.branch = 'claude/foo';
        fs.unlinkSync(b.verrou);
      }
    });
    b = banc({ hook: '', deps: h.deps });
    fs.writeFileSync(b.verrou, `${JSON.stringify({ pid: 999, branche: 'claude/autre', ts: T0 })}\n`);
    expect(await main([], b.deps), b.out()).toBe(2);
    expect(b.npmCalls()).toEqual([]);
    expect(b.gitCalls('pull')).toEqual([]);
    expect(b.gitCalls('push')).toEqual([]);
    expect(b.calls.filter((c) => c.args[0] === b.backlogTool)).toEqual([]);
    expect(b.out()).toMatch(/✗[^\n]*claude\/foo[^\n]*rien n'est vérifié ni poussé/);
    expect(fs.existsSync(b.verrou)).toBe(false);
    expect(fs.existsSync(fichierReservation(b.verrou))).toBe(false);
  });

  // ⚠️ Mutation : relever X sans relire la branche → le HEAD de `claude/foo`
  // devient X et part sur main → rouge.
  it('snapshot — checkout passé sur une autre branche pendant l’attente du verrou → 2, X non relevé, aucun snapshot, verrou relâché', async () => {
    let b;
    const h = horloge((hh) => {
      if (hh.t - T0 === 10 * 60_000) {
        b.state.mainBranch = 'claude/foo';
        fs.unlinkSync(verrouSnap(b));
      }
    });
    b = bancSnap({ deps: h.deps });
    fs.writeFileSync(verrouSnap(b), `${JSON.stringify({ pid: 999, branche: 'claude/autre', ts: T0 })}\n`);
    expect(await main([], b.deps), b.out()).toBe(2);
    expect(b.state.verrouAuReleveX).toBe(undefined);
    expect(b.git('worktree', 'add')).toEqual([]);
    expect(b.npmCalls()).toEqual([]);
    expect(b.git('push')).toEqual([]);
    expect(b.out()).toMatch(/✗[^\n]*claude\/foo[^\n]*rien n'est vérifié ni poussé/);
    expect(fs.existsSync(verrouSnap(b))).toBe(false);
  });

  // ⚠️ Mutation : relever X avant d'avoir le verrou (une attente ferait
  // pousser un X périmé), jouer le ship hors tenue, relâcher avant le retrait
  // du snapshot, ou ne pas relâcher → rouge.
  it('snapshot — verrou pris avant le relevé de X, tenu au ship et au retrait du snapshot, relâché ensuite, une seule prise', async () => {
    const e = espion();
    const b = bancSnap({ deps: { fs: e.fs } });
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(b.state.verrouAuReleveX).toBe(true);
    expect(b.state.verrouAuShip).toBe(true);
    expect(b.state.verrouAuRetrait).toBe(true);
    expect(fs.existsSync(verrouSnap(b))).toBe(false);
    expect(e.ouverts.filter((f) => f === verrouSnap(b))).toHaveLength(1);
    expect(b.out()).not.toMatch(/ship non posé/);
    retire(b);
  });

  // ⚠️ Mutation : relâcher hors d'un `finally`, ou avant le retrait du snapshot → rouge.
  const sorties = [
    ['3 (étape rouge)', 3, { xSteps: { a: { code: 1 }, b: {} } }],
    ['4 (origin/main divergent)', 4, { state: { ancestorStatus: 1 } }],
    ['7 (snapshot sale au départ)', 7, { state: { snapStatus: ' M x\n' } }],
    ['9 (environnement)', 9, { liveFiles: { 'package-lock.json': '{"v":2}' }, xFiles: { 'package-lock.json': '{"v":1}' } }],
  ];
  for (const [nom, code, o] of sorties) {
    it(`snapshot — sortie ${nom} → verrou tenu au retrait du snapshot, relâché ensuite`, async () => {
      const b = bancSnap(o);
      expect(await main([], b.deps), b.out()).toBe(code);
      expect(b.state.verrouAuReleveX).toBe(true);
      expect(b.state.verrouAuRetrait).toBe(true);
      expect(fs.existsSync(verrouSnap(b))).toBe(false);
      retire(b);
    });
  }

  it('snapshot — exception pendant les étapes → propagée, verrou relâché', async () => {
    const b = bancSnap({
      xSteps: {
        a: {
          effet: () => {
            throw new Error('panne-simulee-280');
          },
        },
      },
    });
    await expect(main([], b.deps)).rejects.toThrow('panne-simulee-280');
    expect(b.state.verrouAuRetrait).toBe(true);
    expect(fs.existsSync(verrouSnap(b))).toBe(false);
    retire(b);
  });

  // D4 — ⚠️ Mutations : relever X ou créer le snapshot sans le verrou, sortir
  // en 0, laisser la réservation → rouge.
  it('snapshot — détenteur illisible au-delà de l’attente → 12, X non relevé, aucun snapshot, réservation retirée', async () => {
    const h = horloge();
    const b = bancSnap({ deps: h.deps });
    illisible(verrouSnap(b));
    expect(await main([], b.deps), b.out()).toBe(12);
    expect(b.state.verrouAuReleveX).toBe(undefined);
    expect(b.git('worktree', 'add')).toEqual([]);
    expect(b.npmCalls()).toEqual([]);
    expect(b.git('push')).toEqual([]);
    expect(fs.existsSync(fichierReservation(verrouSnap(b)))).toBe(false);
    expect(b.out()).toMatch(/✗ verrou de main non obtenu[^\n]*illisible/);
  });

  // Finding 3 de la gate de SKILL-230 : la branche du checkout principal est
  // RELUE juste avant le hook. Sous la tenue de bout en bout, un `git checkout
  // <autre>` fait après le premier relevé (ici, pendant le push) doit encore
  // sauter le ship. ⚠️ Mutation : ne plus relire la branche avant le hook →
  // le hook joue sur `claude/foo` → rouge.
  it('snapshot — branche changée pendant le push → ship non posé, verrou relâché, code 0', async () => {
    let appels = 0;
    const b = bancSnap({
      state: {
        // Le premier relevé de branche (après le push) dit `main` ; le
        // suivant, juste avant le hook, dit `claude/foo`.
        pushEffet: (s) => {
          s.postCount = 2;
        },
      },
    });
    const spawn = b.deps.spawnSync;
    b.deps.spawnSync = (cmd, a, o) => {
      if (cmd === 'git' && Array.isArray(a) && a.join(' ') === 'rev-parse --abbrev-ref HEAD' && b.git('push').length > 0) {
        appels++;
        if (appels === 2) b.state.mainBranch = 'claude/foo';
      }
      return spawn(cmd, a, o);
    };
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(b.bundle('hook')).toEqual([]);
    expect(fs.existsSync(verrouSnap(b))).toBe(false);
    expect(b.out()).toMatch(/⚠[^\n]*ship non posé[^\n]*claude\/foo/);
    expect(b.out()).not.toMatch(/de main postérieurs? à X/);
    expect(b.out()).toContain(`✓ Poussé sur main : ${X}.`);
  });
});

describe('SKILL-196 — mode snapshot : retrait', () => {
  // D17 — ⚠️ Mutations : propager l'échec du retrait au code de sortie, ou le
  // taire → rouge.
  //
  // Finding 1 de la gate : la commande à rejouer dépend de ce que le retrait
  // raté a laissé. Un fichier verrouillé (Windows, serveur e2e survivant) fait
  // retirer à git les MÉTADONNÉES en laissant le dossier : `git worktree remove
  // --force` y répond alors « is not a working tree ». ⚠️ Mutations : prescrire
  // `worktree remove` quel que soit l'état, ou `rm -rf` sur un worktree encore
  // enregistré → rouge.
  const casD17 = [
    ['enregistrement et dossier restés', { removeEffet: 'rien' }, (snap) => [`git worktree remove --force "${snap}"`], ['rm -rf']],
    [
      'métadonnées retirées, dossier resté (fichier verrouillé)',
      { removeEffet: 'desenregistre' },
      (snap) => [`rm -rf "${snap}"`],
      ['git worktree remove --force "'],
    ],
    ['dossier retiré, enregistrement resté', { removeEffet: 'efface-dossier' }, () => ['git worktree prune'], ['git worktree remove --force "', 'rm -rf']],
    [
      'liste des worktrees illisible après l’échec',
      { removeEffet: 'rien', listStatusApresRemove: 128 },
      (snap) => [`git worktree remove --force "${snap}"`, 'is not a working tree', `rm -rf "${snap}"`],
      [],
    ],
  ];
  for (const [nom, st, attendus, absents] of casD17) {
    it(`D17 — retrait en échec, ${nom} → avertissement nommant le chemin et la commande juste, code inchangé`, async () => {
      const { listStatusApresRemove, ...reste } = st;
      const b = bancSnap({ state: { removeStatus: 1, ...reste } });
      if (listStatusApresRemove !== undefined) {
        // La liste ne devient illisible qu'APRÈS le `remove` raté.
        const avant = b.deps.spawnSync;
        b.deps.spawnSync = (cmd, a, o) => {
          const r = avant(cmd, a, o);
          if (cmd === 'git' && a[0] === 'worktree' && a[1] === 'remove') b.state.listStatus = listStatusApresRemove;
          return r;
        };
      }
      expect(await main([], b.deps), b.out()).toBe(0);
      const avert = b.out().split('\n').filter((l) => l.includes('snapshot non retiré'));
      expect(avert.length, b.out()).toBe(1);
      expect(avert[0]).toContain(b.snapPath);
      for (const a of attendus(b.snapPath)) expect(avert[0]).toContain(a);
      for (const a of absents) expect(avert[0]).not.toContain(a);
      fs.rmSync(b.snapPath, { recursive: true, force: true });
    });
  }

  // D18 — ⚠️ Mutation : retirer le snapshot hors d'un `finally` (sur le seul
  // chemin normal), ou avaler l'exception → rouge.
  it('D18 — exception pendant runSteps → snapshot retiré, exception propagée', async () => {
    const b = bancSnap({
      xSteps: {
        a: {
          effet: () => {
            throw new Error('panne-simulee-196');
          },
        },
      },
    });
    await expect(main([], b.deps)).rejects.toThrow('panne-simulee-196');
    retire(b);
  });

  // D19 — ⚠️ Mutations : taire les restes d'un run précédent (aucune ligne, aucun
  // retrait), ou ne retirer que ceux dont le PID est mort → rouge.
  // SKILL-283 : le banc injecte `pidVivant: () => true`, et le PID lu dans le nom
  // (99) est donc celui d'un PID « vivant » — sous le verrou de `main` (SKILL-280),
  // aucun run concurrent n'existe : ce reste est retiré quand même, liens d'abord
  // (`retirerSnapshot`), sans jugement de PID. Avant SKILL-283 (SKILL-281), ce cas
  // gardait l'inverse : un reste au PID vivant n'était jamais retiré.
  it('D19 — worktrees flow-deploy-* préexistants → retirés, liens d’abord', async () => {
    const ancien = path.join(dirFictif(), '.claude', 'worktrees', 'flow-deploy-0123456789ab-99');
    const autre = path.join(dirFictif(), '.claude', 'worktrees', 'claude-skill-12');
    const b = bancSnap({ state: { worktreeList: [ancien, autre] } });
    expect(await main([], b.deps), b.out()).toBe(0);
    const retraits = b.git('worktree', 'remove').map((c) => c.args[c.args.length - 1]);
    expect(retraits).toEqual([ancien, b.snapPath]);
    const ligne = b.out().split('\n').find((l) => l.includes("reste d'un run précédent, retrait") && l.includes(ancien));
    expect(ligne, b.out()).toBeDefined();
    expect(b.out()).not.toContain(autre);
    expect(b.out()).not.toContain('déjà présent');
    // `retire(b)` exige un seul `remove` : ici il y en a deux (le reste, puis le snapshot du run).
    expect(fs.existsSync(b.snapPath)).toBe(false);
  });
});

// Un chemin qu'aucun test ne crée : la liste simulée de `git worktree list`.
function dirFictif() {
  return path.join(os.tmpdir(), 'skill196-fictif');
}

// D22 — dépôt git RÉEL, remote nu, identité locale, `.gitignore` qui ignore
// `.claude/worktrees/`. Une étape ajoute un commit au checkout principal
// pendant le run. ⚠️ Mutations : pousser `HEAD:main` → `origin/main` vaut le
// nouveau HEAD → rouge ; ne pas retirer le snapshot → rouge.
describe('SKILL-196 — D22 : bout-en-bout réel du mode snapshot', () => {
  function git(cwd, ...args) {
    const r = realSpawnSync('git', args, { cwd, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`git ${args.join(' ')} : ${r.stderr}`);
    return r.stdout.trim();
  }

  it('D22 — 0, origin/main vaut X et non le nouveau HEAD, aucun worktree flow-deploy-* restant', async () => {
    const base = tmp('skill196-e2e-');
    const remote = path.join(base, 'remote.git');
    const repo = path.join(base, 'repo');
    const logsBase = path.join(base, 'logs');
    const outils = path.join(base, 'outils');
    fs.mkdirSync(logsBase);
    fs.mkdirSync(outils);
    git(base, 'init', '-q', '--bare', '-b', 'main', remote);
    git(base, 'init', '-q', '-b', 'main', repo);
    git(repo, 'config', 'user.name', 't');
    git(repo, 'config', 'user.email', 't@t.invalid');
    git(repo, 'config', 'commit.gpgsign', 'false');
    fs.writeFileSync(path.join(repo, '.gitignore'), '.claude/worktrees/\n.env.local\n');
    fs.writeFileSync(
      path.join(repo, 'package.json'),
      JSON.stringify(
        {
          name: 'skill196-e2e',
          private: true,
          scripts: {
            // Le fichier copié par `snapshot.copy` est là : sinon, rouge.
            copie: `node -e "require('fs').accessSync('.env.local')"`,
            // Un commit arrive sur le checkout principal PENDANT le run.
            avance: `node -e "require('child_process').execSync('git -C ../../.. commit --allow-empty -q -m pendant')"`,
          },
        },
        null,
        2
      )
    );
    fs.mkdirSync(path.join(repo, '.claude'));
    fs.writeFileSync(
      path.join(repo, '.claude', 'flow.json'),
      JSON.stringify({ deploy: ['copie', 'avance'], snapshot: { copy: ['.env.local'] } })
    );
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'init');
    git(repo, 'remote', 'add', 'origin', remote);
    git(repo, 'push', '-q', 'origin', 'HEAD:main');
    fs.writeFileSync(path.join(repo, 'README.md'), 'deux\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'second');
    const x = git(repo, 'rev-parse', 'HEAD');
    fs.writeFileSync(path.join(repo, '.env.local'), 'SECRET=1\n');

    const journal = path.join(outils, 'bundle.log');
    const backlogTool = path.join(outils, 'backlog.mjs');
    fs.writeFileSync(
      backlogTool,
      [
        "import fs from 'node:fs';",
        'const a = process.argv.slice(2);',
        `fs.appendFileSync(${JSON.stringify(journal)}, JSON.stringify(a) + '\\n');`,
        "if (a[0] === 'help') console.log('hook <start <ID>|merge|ship [--upto <ref>]>');",
        "else if (a[0] === 'hook' && a[1] === 'ship' && a[2] === '--upto') console.log('[backlog:hook] ship : borné à ' + a[3]);",
      ].join('\n')
    );
    const pushTool = path.join(outils, 'push.mjs');
    fs.writeFileSync(pushTool, '// mesures factices\n');

    let out = '';
    const deps = {
      cwd: repo,
      tmpdir: logsBase,
      backlogTool,
      pushTool,
      stdout: (s) => {
        out += s;
      },
      stderr: (s) => {
        out += s;
      },
    };
    expect(await main([], deps), out).toBe(0);
    expect(git(base, '--git-dir', remote, 'rev-parse', 'main')).toBe(x);
    expect(git(repo, 'rev-parse', 'HEAD')).not.toBe(x);
    expect(git(repo, 'worktree', 'list')).not.toContain('flow-deploy-');
    const appels = fs.readFileSync(journal, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    expect(appels).toContainEqual(['hook', 'ship', '--upto', x]);
    const m = JSON.parse(fs.readFileSync(path.join(repo, '.git', MARQUEUR), 'utf8'));
    expect(m).toEqual({ format: 1, validated: x, pushed: x, steps: ['copie', 'avance'] });
    expect(out).toContain(`✓ Poussé sur main : ${x}.`);
  }, 120000);
});

// ---------------------------------------------------------------------------
// SKILL-198 — le retrait du snapshot ne suit jamais une jonction / un lien :
// `git worktree remove --force` traverse une jonction Windows et VIDE sa cible
// (constaté : `node_modules/prettier` du checkout principal, via la jonction
// `.next/node_modules/prettier-*` que `next build` crée dans le snapshot).
// La garde (`retirerSnapshot`, tools/flow/deploy.mjs) retire d'abord les liens,
// sans descendre dedans. Les jonctions se créent par `symlinkSync(..., 'junction')`
// (type ignoré hors Windows, où c'est un lien de dossier).
// ---------------------------------------------------------------------------

// Un témoin hors du snapshot : un dossier avec un fichier.
function temoin198(prefixe = 'skill198-temoin-') {
  const t = tmp(prefixe);
  fs.writeFileSync(path.join(t, 'important.txt'), 'ne pas vider');
  return t;
}

function lierJonction198(lien, cible) {
  fs.mkdirSync(path.dirname(lien), { recursive: true });
  fs.symlinkSync(cible, lien, 'junction');
}

function existeSansSuivre198(f) {
  try {
    fs.lstatSync(f);
    return true;
  } catch (e) {
    if (e.code === 'ENOENT') return false;
    throw e;
  }
}

// Enveloppe `b.deps.spawnSync` : au moment de chaque `git worktree remove`,
// relève (avant de le jouer) lesquels de `liens` existent encore.
function observerRemove198(b, liens) {
  const vus = [];
  const avant = b.deps.spawnSync;
  b.deps.spawnSync = (cmd, a, o) => {
    if (cmd === 'git' && Array.isArray(a) && a[0] === 'worktree' && a[1] === 'remove') {
      vus.push(liens.filter((l) => existeSansSuivre198(l)));
    }
    return avant(cmd, a, o);
  };
  return vus;
}

// Un `fs` injecté dont `unlinkSync` / `rmdirSync` lèvent pour `lien` seul.
function fsRefusant198(lien, { unlink, rmdir }) {
  const cible = path.resolve(lien);
  const refuse = (p) => path.resolve(String(p)) === cible;
  return {
    ...fs,
    unlinkSync(p) {
      if (unlink && refuse(p)) throw Object.assign(new Error('EPERM simulé'), { code: 'EPERM' });
      return fs.unlinkSync(p);
    },
    rmdirSync(p, o) {
      if (refuse(p)) {
        if (rmdir) throw Object.assign(new Error('EPERM simulé'), { code: 'EPERM' });
        // Sur une jonction Windows, `rmdir` retire le lien seul ; ailleurs, un
        // lien de dossier ne se retire que par `unlink` : on simule le premier.
        return fs.unlinkSync(p);
      }
      return fs.rmdirSync(p, o);
    },
  };
}

describe('SKILL-198 — retrait du snapshot : liens retirés sans suivre leur cible', () => {
  // L1 — ⚠️ Mutation : retirer l'appel au parcours dans `retirerSnapshot` →
  // rouge PAR l'assertion `lstat` au moment du `remove` (le `remove` du banc est
  // simulé et ne traverse rien : le témoin seul ne rougirait pas).
  it('L1 — jonction .next/node_modules/prettier-abc → témoin : absente au moment du git worktree remove, témoin intact', async () => {
    const t = temoin198();
    let lien;
    const b = bancSnap({
      xSteps: {
        a: {
          effet: (_s, bb) => {
            lien = path.join(bb.snapPath, '.next', 'node_modules', 'prettier-abc');
            lierJonction198(lien, t);
          },
        },
      },
    });
    const lienAttendu = path.join(b.snapPath, '.next', 'node_modules', 'prettier-abc');
    const vus = observerRemove198(b, [lienAttendu]);
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(lien).toBe(lienAttendu);
    expect(vus).toEqual([[]]);
    expect(existeSansSuivre198(lienAttendu)).toBe(false);
    expect(fs.readFileSync(path.join(t, 'important.txt'), 'utf8')).toBe('ne pas vider');
    expect(b.out()).not.toContain('snapshot non retiré');
    retire(b);
  });

  // L2 — ⚠️ Mutations : ne parcourir que `.next/node_modules/` → rouge (liens
  // racine et profond restent) ; descendre dans un lien → rouge (le lien interne
  // du témoin disparaît).
  it('L2 — liens à la racine, dans .next/node_modules/ et en profondeur : tous retirés ; le lien interne du témoin survit', async () => {
    const t = temoin198();
    const t2 = temoin198('skill198-temoin2-');
    const interne = path.join(t, 'interne');
    lierJonction198(interne, t2);
    let liens = [];
    const b = bancSnap({
      xSteps: {
        a: {
          effet: (_s, bb) => {
            liens = [
              path.join(bb.snapPath, 'lien-racine'),
              path.join(bb.snapPath, '.next', 'node_modules', 'prettier-abc'),
              path.join(bb.snapPath, 'a', 'b', 'c', 'lien-profond'),
            ];
            for (const l of liens) lierJonction198(l, t);
          },
        },
      },
    });
    const attendus = [
      path.join(b.snapPath, 'lien-racine'),
      path.join(b.snapPath, '.next', 'node_modules', 'prettier-abc'),
      path.join(b.snapPath, 'a', 'b', 'c', 'lien-profond'),
    ];
    const vus = observerRemove198(b, attendus);
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(liens).toEqual(attendus);
    expect(vus).toEqual([[]]);
    expect(fs.readFileSync(path.join(t, 'important.txt'), 'utf8')).toBe('ne pas vider');
    expect(existeSansSuivre198(interne), 'lien interne du témoin suivi puis retiré').toBe(true);
    expect(fs.readFileSync(path.join(t2, 'important.txt'), 'utf8')).toBe('ne pas vider');
    retire(b);
  });

  // L3 — ⚠️ Mutations : lancer le `remove` quand même → rouge ; taire le lien →
  // rouge ; avertir plusieurs fois → rouge.
  for (const [plateforme, replay] of [
    ['linux', (lien) => `rm "${lien}"`],
    ['win32', (lien) => `node -e "require('fs').rmdirSync(process.argv[1])" "${lien}"`],
  ]) {
    it(`L3 — un lien qui résiste (${plateforme}) → aucun git worktree remove, un avertissement nommant le lien et la marche à rejouer, code inchangé`, async () => {
      const t = temoin198();
      let lien;
      const b = bancSnap({ xSteps: { a: { effet: () => lierJonction198(lien, t) } } });
      lien = path.join(b.snapPath, '.next', 'node_modules', 'prettier-abc');
      b.deps.platform = plateforme;
      b.deps.fs = fsRefusant198(lien, { unlink: true, rmdir: true });
      try {
        expect(await main([], b.deps), b.out()).toBe(0);
        expect(b.git('worktree', 'remove')).toHaveLength(0);
        const avert = b.out().split('\n').filter((l) => l.includes('snapshot non retiré'));
        expect(avert.length, b.out()).toBe(1);
        expect(avert[0]).toContain(`⚠ snapshot non retiré : ${b.snapPath} —`);
        expect(avert[0]).toContain(lien);
        expect(avert[0]).toContain(replay(lien));
        expect(avert[0]).not.toContain('rm -rf');
        if (plateforme === 'win32') expect(avert[0]).not.toContain('cmd /c');
        const iLien = avert[0].indexOf(replay(lien));
        const iRemove = avert[0].indexOf(`git worktree remove --force "${b.snapPath}"`);
        expect(iRemove, avert[0]).toBeGreaterThan(iLien);
        expect(existeSansSuivre198(lien)).toBe(true);
        expect(fs.readFileSync(path.join(t, 'important.txt'), 'utf8')).toBe('ne pas vider');
      } finally {
        if (existeSansSuivre198(lien)) fs.unlinkSync(lien);
        fs.rmSync(b.snapPath, { recursive: true, force: true });
      }
    });
  }

  // L4 — ⚠️ Mutation : ne pas replier sur `rmdirSync` quand `unlinkSync` lève
  // → rouge (lien resté, avertissement, aucun remove).
  it('L4 — unlinkSync lève, rmdirSync réussit → lien retiré, remove lancé, aucun avertissement', async () => {
    const t = temoin198();
    let lien;
    const b = bancSnap({ xSteps: { a: { effet: () => lierJonction198(lien, t) } } });
    lien = path.join(b.snapPath, '.next', 'node_modules', 'prettier-abc');
    b.deps.fs = fsRefusant198(lien, { unlink: true, rmdir: false });
    const vus = observerRemove198(b, [lien]);
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(vus).toEqual([[]]);
    expect(b.out()).not.toContain('snapshot non retiré');
    expect(fs.readFileSync(path.join(t, 'important.txt'), 'utf8')).toBe('ne pas vider');
    retire(b);
  });

  // L5 — dépôt git RÉEL (sur le modèle de D22). ⚠️ Mutation : retirer le
  // parcours → rouge sous Windows (le vrai `git worktree remove` vide le témoin).
  // Hors Windows, le test passe sans prouver la garde : limite déclarée, L1 la
  // couvre partout.
  it('L5 — bout-en-bout réel : jonction vers un témoin hors dépôt → 0, témoin intact, aucun flow-deploy-* restant', async () => {
    const base = tmp('skill198-e2e-');
    const remote = path.join(base, 'remote.git');
    const repo = path.join(base, 'repo');
    const logsBase = path.join(base, 'logs');
    const outils = path.join(base, 'outils');
    const t = temoin198();
    fs.mkdirSync(logsBase);
    fs.mkdirSync(outils);
    const git = (cwd, ...args) => {
      const r = realSpawnSync('git', args, { cwd, encoding: 'utf8' });
      if (r.status !== 0) throw new Error(`git ${args.join(' ')} : ${r.stderr}`);
      return r.stdout.trim();
    };
    git(base, 'init', '-q', '--bare', '-b', 'main', remote);
    git(base, 'init', '-q', '-b', 'main', repo);
    git(repo, 'config', 'user.name', 't');
    git(repo, 'config', 'user.email', 't@t.invalid');
    git(repo, 'config', 'commit.gpgsign', 'false');
    fs.writeFileSync(path.join(repo, '.gitignore'), '.claude/worktrees/\n.next/\n');
    // L'étape, versionnée dans X : crée la jonction comme le fait `next build`.
    fs.writeFileSync(
      path.join(repo, 'mk.cjs'),
      [
        "const fs = require('fs');",
        "fs.mkdirSync('.next/node_modules', { recursive: true });",
        `fs.symlinkSync(${JSON.stringify(t)}, '.next/node_modules/prettier-abc', 'junction');`,
      ].join('\n')
    );
    fs.writeFileSync(
      path.join(repo, 'package.json'),
      JSON.stringify({ name: 'skill198-e2e', private: true, scripts: { jonction: 'node mk.cjs' } }, null, 2)
    );
    fs.mkdirSync(path.join(repo, '.claude'));
    fs.writeFileSync(path.join(repo, '.claude', 'flow.json'), JSON.stringify({ deploy: ['jonction'], snapshot: {} }));
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'init');
    git(repo, 'remote', 'add', 'origin', remote);
    git(repo, 'push', '-q', 'origin', 'HEAD:main');
    const x = git(repo, 'rev-parse', 'HEAD');

    const backlogTool = path.join(outils, 'backlog.mjs');
    fs.writeFileSync(
      backlogTool,
      [
        "const a = process.argv.slice(2);",
        "if (a[0] === 'help') console.log('hook <start <ID>|merge|ship [--upto <ref>]>');",
        "else if (a[0] === 'hook' && a[1] === 'ship' && a[2] === '--upto') console.log('[backlog:hook] ship : borné à ' + a[3]);",
      ].join('\n')
    );
    const pushTool = path.join(outils, 'push.mjs');
    fs.writeFileSync(pushTool, '// mesures factices\n');

    let out = '';
    const deps = {
      cwd: repo,
      tmpdir: logsBase,
      backlogTool,
      pushTool,
      stdout: (s) => {
        out += s;
      },
      stderr: (s) => {
        out += s;
      },
    };
    expect(await main([], deps), out).toBe(0);
    expect(git(base, '--git-dir', remote, 'rev-parse', 'main')).toBe(x);
    expect(git(repo, 'worktree', 'list')).not.toContain('flow-deploy-');
    expect(fs.existsSync(path.join(repo, '.claude', 'worktrees')) ? fs.readdirSync(path.join(repo, '.claude', 'worktrees')) : []).toEqual([]);
    expect(fs.readFileSync(path.join(t, 'important.txt'), 'utf8')).toBe('ne pas vider');
    expect(out).not.toContain('snapshot non retiré');
  }, 120000);
});

// ---------------------------------------------------------------------------
// SKILL-281 (specs/skill-281.md, C1 et C2), amendé par SKILL-283 — un snapshot
// `flow-deploy-*` laissé par un run tué est retiré par le run suivant, liens
// d'abord. SKILL-283 : sous le verrou de `main` (SKILL-280), aucun run concurrent
// n'existe — TOUT reste est retiré, quel que soit son PID (mort, vivant, ou
// illisible) ; seul un lien qui résiste le laisse en place, signalé par le
// message de `retirerSnapshot` (retrait sûr, jamais `git worktree remove` seul).
// ---------------------------------------------------------------------------

// Un reste enregistré par git (`worktree list`) et présent sur disque. Rendu
// sous la forme que git le liste (chemin en `/`) : c'est celle que le script
// affiche et passe à `git worktree remove`.
function poserReste281(b, nom) {
  const reste = path.join(b.dir, '.claude', 'worktrees', nom).replace(/\\/g, '/');
  fs.mkdirSync(reste, { recursive: true });
  b.state.worktreeList.push(reste);
  return reste;
}

const RESTE_MORT = 'flow-deploy-0123456789ab-1796388185433-777';

describe('SKILL-281/283 — restes d’un run précédent : tous retirés, liens d’abord, sans jugement de PID', () => {
  const retraits = (b) => b.git('worktree', 'remove').map((c) => c.args[c.args.length - 1]);

  // C1 — ⚠️ Mutation : appeler `git worktree remove` avant `retirerLiens` pour un
  // reste → rouge par `vus[0]` (le lien existe encore au moment du remove).
  // ⚠️ Mutation : ne jamais retirer un reste → rouge (aucun remove, ligne absente).
  it('S1 — reste dont le PID est mort → liens retirés AVANT git worktree remove, témoin intact, ligne de retrait émise', async () => {
    const t = temoin198();
    const b = bancSnap();
    const reste = poserReste281(b, RESTE_MORT);
    const lien = path.join(reste, '.next', 'node_modules', 'prettier-abc');
    lierJonction198(lien, t);
    b.deps.pidVivant = (p) => p !== 777;
    const vus = observerRemove198(b, [lien]);
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(retraits(b)).toEqual([reste, b.snapPath]);
    expect(b.git('worktree', 'remove')[0].args).toEqual(['worktree', 'remove', '--force', reste]);
    expect(vus[0], 'lien encore présent au git worktree remove du reste').toEqual([]);
    expect(existeSansSuivre198(lien)).toBe(false);
    expect(fs.readFileSync(path.join(t, 'important.txt'), 'utf8')).toBe('ne pas vider');
    const ligne = b.out().split('\n').find((l) => l.includes("reste d'un run précédent, retrait") && l.includes(reste));
    expect(ligne, b.out()).toBeDefined();
    // Le reste part avant la création du snapshot du run.
    expect(b.idx((c) => c.cmd === 'git' && c.args[0] === 'worktree' && c.args[1] === 'remove')).toBeLessThan(
      b.idx((c) => c.cmd === 'git' && c.args[0] === 'worktree' && c.args[1] === 'add')
    );
    // Le snapshot du run lui-même : retiré comme avant (SKILL-198).
    expect(fs.existsSync(b.snapPath)).toBe(false);
    expect(b.out()).not.toContain('snapshot non retiré');
    expect(b.out()).not.toContain('déjà présent');
  });

  // C1 (SKILL-283) — ⚠️ Mutation : rétablir le jugement par PID (ne retirer que
  // les morts) → rouge ; `pidVivant` y rend « vivant », et le banc de ce cas ne
  // dit rien d'un autre run : sous le verrou de `main`, il n'y en a pas.
  it('S2 — reste dont le PID est vivant → retiré, liens d’abord, ligne de retrait émise ; aucun « run en cours »', async () => {
    const t = temoin198();
    const b = bancSnap();
    const reste = poserReste281(b, RESTE_MORT);
    const lien = path.join(reste, '.next', 'node_modules', 'prettier-abc');
    lierJonction198(lien, t);
    b.deps.pidVivant = () => true;
    const vus = observerRemove198(b, [lien]);
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(retraits(b)).toEqual([reste, b.snapPath]);
    expect(vus[0], 'lien encore présent au git worktree remove du reste').toEqual([]);
    expect(existeSansSuivre198(lien)).toBe(false);
    expect(fs.readFileSync(path.join(t, 'important.txt'), 'utf8')).toBe('ne pas vider');
    expect(b.out().split('\n').some((l) => l.includes("reste d'un run précédent, retrait") && l.includes(reste))).toBe(true);
    expect(b.out()).not.toContain('run en cours');
    expect(b.out()).not.toContain('déjà présent');
    expect(b.out()).not.toContain('une fois ce run terminé');
  });

  // ⚠️ Mutation : ne retirer que les restes dont un PID est lisible (ou lire un
  // PID dans un nom qui n'en porte pas) → rouge ; `pidVivant` y rendrait « mort »
  // comme « vivant » : le retrait ne dépend ni de l'un ni de l'autre.
  for (const nom of ['flow-deploy-0123456789ab-t', 'flow-deploy-0123456789ab', 'flow-deploy-0123456789ab-17963881854330-0']) {
    for (const vivant of [false, true]) {
      it(`S3 — nom sans PID lisible (${nom}), pidVivant = ${vivant} → retiré`, async () => {
        const b = bancSnap();
        const reste = poserReste281(b, nom);
        b.deps.pidVivant = () => vivant;
        expect(await main([], b.deps), b.out()).toBe(0);
        expect(retraits(b)).toEqual([reste, b.snapPath]);
        expect(fs.existsSync(reste)).toBe(false);
        expect(b.out()).not.toContain('déjà présent');
        expect(b.out()).not.toContain('PID illisible');
      });
    }
  }

  // C2 — ⚠️ Mutation : lancer le remove quand même malgré un lien resté → rouge ;
  // retirer l'ordre « liens d'abord » de la ligne → rouge ; réémettre la ligne
  // « run en cours, ou PID illisible » → rouge.
  it('S4 — reste dont un lien résiste → non retiré ; la sortie porte le message de retirerSnapshot (lien d’abord), pas « run en cours »', async () => {
    const t = temoin198();
    const b = bancSnap();
    const reste = poserReste281(b, RESTE_MORT);
    const lien = path.join(reste, '.next', 'node_modules', 'prettier-abc');
    lierJonction198(lien, t);
    b.deps.pidVivant = () => true;
    b.deps.fs = fsRefusant198(lien, { unlink: true, rmdir: true });
    try {
      expect(await main([], b.deps), b.out()).toBe(0);
      expect(retraits(b)).toEqual([b.snapPath]);
      expect(b.out()).not.toContain('run en cours');
      expect(b.out()).not.toContain('une fois ce run terminé');
      const avert = b.out().split('\n').filter((l) => l.includes(`snapshot non retiré : ${reste}`));
      expect(avert.length, b.out()).toBe(1);
      expect(avert[0]).toContain(lien);
      const rejouer = `rm "${lien}"`;
      expect(avert[0]).toContain(rejouer);
      expect(avert[0].indexOf(`git worktree remove --force "${reste}"`)).toBeGreaterThan(avert[0].indexOf(rejouer));
      expect(existeSansSuivre198(lien)).toBe(true);
      expect(fs.readFileSync(path.join(t, 'important.txt'), 'utf8')).toBe('ne pas vider');
    } finally {
      if (existeSansSuivre198(lien)) fs.unlinkSync(lien);
    }
  });

  // Un mort, un vivant et un sans PID retirés ; celui dont un lien résiste laissé ;
  // un worktree étranger ignoré : le tri est par reste, jamais global.
  // ⚠️ Mutation : rétablir le jugement par PID → rouge (le vivant et le sans PID
  // ne partent plus).
  it('S5 — mort, vivant et sans PID retirés ; seul celui dont un lien résiste reste ; autre worktree ignoré', async () => {
    const t = temoin198();
    const b = bancSnap();
    const mort = poserReste281(b, RESTE_MORT);
    const vivant = poserReste281(b, 'flow-deploy-0123456789ab-1796388185433-888');
    const sansPid = poserReste281(b, 'flow-deploy-0123456789ab-t');
    const resistant = poserReste281(b, 'flow-deploy-0123456789ab-1796388185433-999');
    const autre = poserReste281(b, 'claude-skill-12');
    const lien = path.join(resistant, '.next', 'node_modules', 'prettier-abc');
    lierJonction198(lien, t);
    b.deps.pidVivant = (p) => p === 888 || p === 999;
    b.deps.fs = fsRefusant198(lien, { unlink: true, rmdir: true });
    try {
      expect(await main([], b.deps), b.out()).toBe(0);
      expect(retraits(b)).toEqual([mort, vivant, sansPid, b.snapPath]);
      expect(fs.existsSync(resistant)).toBe(true);
      expect(fs.existsSync(autre)).toBe(true);
      expect(b.out()).toContain(`snapshot non retiré : ${resistant}`);
      expect(b.out()).not.toContain(autre);
      expect(b.out()).not.toContain('déjà présent');
      expect(fs.readFileSync(path.join(t, 'important.txt'), 'utf8')).toBe('ne pas vider');
    } finally {
      if (existeSansSuivre198(lien)) fs.unlinkSync(lien);
    }
  });

  // Non-régression : le snapshot du run courant est créé APRÈS l'étape 3 ; aucun
  // reste, aucune ligne de retrait, et le seul `git worktree remove` est celui du
  // snapshot du run, à la fin. ⚠️ Mutation : retirer à l'étape 3 tout
  // `flow-deploy-*` y compris celui du run → rouge.
  it('S6 — aucun reste : aucune ligne « reste d’un run précédent », seul le snapshot du run est retiré', async () => {
    const b = bancSnap();
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(retraits(b)).toEqual([b.snapPath]);
    expect(b.out()).not.toContain("reste d'un run précédent");
    expect(b.out()).not.toContain('déjà présent');
  });
});

// ---------------------------------------------------------------------------
// SKILL-279 (specs/skill-279.md, § Portée 5) — câblage : `deploy.mjs` passe
// `rejeu` (base `origin/main`) aux étapes des deux modes. Le mécanisme lui-même
// est joué par `flow-steps-coherence`.
describe('SKILL-279 — deploy.mjs : rejeu ciblé dans les deux modes', () => {
  const ROUGE = '__tests__/a.test.js';
  const LOG = ` FAIL  ${ROUGE} > un cas instable\n Test Files  1 failed | 9 passed (10)\n`;
  const diffs = (b) => b.calls.filter((c) => c.cmd === 'git' && c.args[0] === 'diff' && c.args[1] === '--name-only');
  const rejeux = (b) => b.calls.filter((c) => (c.cmd === 'npm' && c.args.includes('--')) || / -- /.test(c.cmd));

  // ⚠️ Mutation : ne pas passer `rejeu` en mode live, ou une autre base → rouge.
  it('mode live : 1 fichier rouge hors du diff, rejeu vert → poussé, diff contre origin/main', async () => {
    const b = banc({ scripts: { test: { code: 1, out: LOG, rejeu: { code: 0 } } }, state: { diffNoms: 'lib/x.ts\n' } });
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(diffs(b).map((c) => c.args)).toEqual([['diff', '--name-only', 'origin/main', 'HEAD']]);
    expect(rejeux(b).map((c) => c.args)).toEqual([['run', 'test', '--', ROUGE]]);
    expect(b.gitCalls('push')).toHaveLength(1);
    expect(b.out()).toContain(`[flow] ⚠ rejeu ciblé VERT : ${ROUGE}`);
  });

  it('mode live : rejeu rouge → 3, rien poussé', async () => {
    const b = banc({ scripts: { test: { code: 1, out: LOG, rejeu: { code: 1 } } } });
    expect(await main([], b.deps), b.out()).toBe(3);
    expect(b.gitCalls('push')).toEqual([]);
  });

  // ⚠️ Mutation : ne pas passer `rejeu` en mode snapshot, ou diff hors du snapshot → rouge.
  it('mode snapshot : rejeu vert → poussé, diff contre origin/main depuis le snapshot', async () => {
    const b = bancSnap({ xSteps: { test: { code: 1, out: LOG, rejeu: { code: 0 } } } });
    expect(await main([], b.deps), b.out()).toBe(0);
    const d = diffs(b);
    expect(d.map((c) => c.args)).toEqual([['diff', '--name-only', 'origin/main', 'HEAD']]);
    expect(path.resolve(d[0].opts.cwd)).toBe(path.resolve(b.snapPath));
    expect(rejeux(b)).toHaveLength(1);
    expect(b.git('push')).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// SKILL-286 (specs/skill-286.md) — `/deploy --a-blanc` : toute la séquence
// jouée malgré un rouge, rien ne sort du poste, aucun verrou, un bilan unique.
// ---------------------------------------------------------------------------

const VLOG = '__tests__/a.test.js';
const LOG_VITEST_UN_ROUGE = ` FAIL  ${VLOG} > un cas instable\n Test Files  1 failed | 9 passed (10)\n`;
const T_AB = 1_796_400_000_000;
const nomABlanc = (t = T_AB, pid = 4242) => `flow-a-blanc-${X.slice(0, 12)}-${t}-${pid}`;

// Les lignes du bilan : de l'en-tête « Bilan à blanc » à la fin de la sortie.
function bilanDe(b) {
  const out = b.out();
  const i = out.indexOf('Bilan à blanc');
  expect(i, `bilan introuvable :\n${out}`).toBeGreaterThan(-1);
  return out.slice(i).split('\n');
}
const ligneDe = (lignes, motif) => lignes.findIndex((l) => motif.test(l));

describe('SKILL-286 — /deploy --a-blanc : usage (D1)', () => {
  // 10 — ⚠️ Mutation : accepter un second argument avec `--a-blanc`, ou
  // `--a-blanc` répété → rouge (code, processus lancés).
  for (const argv of [
    ['--a-blanc', '--x'],
    ['--a-blanc', '--a-blanc'],
    ['--x', '--a-blanc'],
  ]) {
    it(`10 — ${argv.join(' ')} → 2, aucun processus, « n'accepte que --a-blanc »`, async () => {
      const b = banc();
      expect(await main(argv, b.deps)).toBe(2);
      expect(b.calls).toEqual([]);
      expect(b.out()).toContain("n'accepte que --a-blanc");
    });
  }

  // 10 — ⚠️ Mutation : garder l'ancien message « n'accepte aucun argument » → rouge.
  it('10 — --x seul → 2, le message nomme --a-blanc', async () => {
    const b = banc();
    expect(await main(['--x'], b.deps)).toBe(2);
    expect(b.out()).toContain("n'accepte que --a-blanc (reçu : --x)");
  });
});

describe('SKILL-286 — /deploy --a-blanc, checkout live', () => {
  const flowAB = (deploy, sauter) => JSON.stringify({ deploy, aBlanc: { sauter } });

  // 11 — sorties précoces : `2`, aucune étape, marqueur d'un run précédent
  // INTACT (D6 : les deux `supprimerMarqueur()` de l'étape 2 ne jouent pas).
  // ⚠️ Mutation : supprimer le marqueur sur une sortie précoce à blanc → rouge ;
  // jouer les étapes sans `aBlanc`, ou avec un `sauter` total → rouge.
  for (const [nom, opts, motif] of [
    ['aBlanc absente', { scripts: { a: {} } }, /aBlanc/],
    ['config invalide', { flow: '{ "deploy": ["a&b"] }' }, /flow\.json/],
    ['script absent', { flow: flowAB(['a', 'manquant'], []), scripts: { a: {} }, pkgScripts: { a: 'x' } }, /manquant/],
    ['sauter total', { flow: flowAB(['a', 'b'], ['a', 'b']), scripts: { a: {}, b: {} } }, /aucune étape à jouer/],
  ]) {
    it(`11 — ${nom} → 2, aucune étape, marqueur intact`, async () => {
      const b = banc(opts);
      fs.writeFileSync(b.markerPath, '{"format":1}');
      expect(await main(['--a-blanc'], b.deps), b.out()).toBe(2);
      expect(b.out()).toMatch(motif);
      expect(b.npmCalls()).toEqual([]);
      expect(fs.readFileSync(b.markerPath, 'utf8')).toBe('{"format":1}');
    });
  }

  // D6 : la délégation déclinée ne touche pas non plus au marqueur.
  // ⚠️ Mutation : retirer le `if (aBlanc) return;` de `supprimerMarqueur` (le
  // marqueur est alors supprimé avant le 10) → rouge.
  it('11 — flow.json absent → 10, marqueur intact', async () => {
    const b = banc({ flow: null });
    fs.writeFileSync(b.markerPath, '{"format":1}');
    expect(await main(['--a-blanc'], b.deps)).toBe(10);
    expect(fs.readFileSync(b.markerPath, 'utf8')).toBe('{"format":1}');
  });

  // 12 — ⚠️ Mutations : s'arrêter au premier rouge → rouge (b, c jamais
  // lancées) ; lancer une étape de `sauter` → rouge ; poser le ship, pull,
  // fetch, push ou mesures → rouge ; prendre le verrou de main ou poser une
  // réservation → rouge ; supprimer ou écrire le marqueur → rouge ; bilan
  // incomplet ou hors de l'ordre déclaré → rouge.
  it('12 — a rouge, b verte après rejeu, c verte, d sautée → 3, rien ne sort, aucun verrou, bilan des quatre', async () => {
    const b = banc({
      flow: flowAB(['a', 'b', 'c', 'd'], ['d']),
      scripts: {
        a: { code: 1, out: 'ROUGE-A\n' },
        b: { code: 1, out: LOG_VITEST_UN_ROUGE, rejeu: { code: 0 } },
        c: {},
        d: {},
      },
      hook: '',
      pushToolStatus: 0,
      state: { diffNoms: 'lib/x.ts\n' },
    });
    fs.writeFileSync(b.markerPath, '{"format":1}');
    expect(await main(['--a-blanc'], b.deps), b.out()).toBe(3);
    const lancees = b.npmCalls().map((c) => c.args[1]);
    expect(lancees).toEqual(['a', 'b', 'b', 'c']);
    expect(lancees).not.toContain('d');
    expect(b.calls.filter((c) => c.args[0] === b.backlogTool)).toEqual([]);
    expect(b.calls.filter((c) => c.args[0] === b.pushTool)).toEqual([]);
    for (const v of ['pull', 'fetch', 'push', 'commit', 'add']) expect(b.gitCalls(v), v).toEqual([]);
    expect(fs.readFileSync(b.markerPath, 'utf8')).toBe('{"format":1}');
    // Aucun verrou à aucune étape, aucune réservation laissée.
    expect(b.state.verrouAuxEtapes.every((v) => v === null)).toBe(true);
    expect(fs.existsSync(b.verrou)).toBe(false);
    expect(fs.existsSync(fichierReservation(b.verrou))).toBe(false);
    // Annonce (Portée 4).
    const annonce = b.out().split('\n').find((l) => l.includes('à blanc') && l.includes('rien ne sera poussé'));
    expect(annonce, b.out()).toBeDefined();
    expect(annonce).toContain('sautée(s) : d');
    expect(annonce).toContain("verrou de main non pris : rouges possibles sous la charge d'autres sessions");
    // Bilan : les quatre, dans l'ordre déclaré.
    const bl = bilanDe(b);
    const ia = ligneDe(bl, /✗ a — rouge \(code 1\)/);
    const ib = ligneDe(bl, /✓ b — verte après rejeu ciblé/);
    const ic = ligneDe(bl, /✓ c — verte$/);
    const id = ligneDe(bl, /○ d — sautée/);
    expect([ia, ib, ic, id].every((i) => i > -1), bl.join('\n')).toBe(true);
    expect(ia).toBeLessThan(ib);
    expect(ib).toBeLessThan(ic);
    expect(ic).toBeLessThan(id);
    // Le log de l'étape rouge est nommé et conservé.
    const log = /log : (\S+)/.exec(bl[ia]);
    expect(log, bl[ia]).not.toBeNull();
    expect(fs.readFileSync(log[1], 'utf8')).toBe('ROUGE-A\n');
  });

  // 13 — ⚠️ Mutation : pousser, ship ou mesures sur un run à blanc vert → rouge.
  it('13 — tout vert → 0, rien ne sort, bilan « rien n’a été poussé »', async () => {
    const b = banc({ flow: flowAB(['a', 'b'], []), scripts: { a: {}, b: {} }, hook: '', pushToolStatus: 0 });
    expect(await main(['--a-blanc'], b.deps), b.out()).toBe(0);
    expect(b.npmCalls().map((c) => c.args[1])).toEqual(['a', 'b']);
    expect(b.calls.filter((c) => c.args[0] === b.backlogTool)).toEqual([]);
    expect(b.calls.filter((c) => c.args[0] === b.pushTool)).toEqual([]);
    for (const v of ['pull', 'fetch', 'push']) expect(b.gitCalls(v), v).toEqual([]);
    expect(fs.existsSync(b.markerPath)).toBe(false);
    expect(b.out()).toContain("rien n'a été poussé");
    expect(b.out()).not.toContain('Poussé sur main');
  });

  // 14 — D5 : le checkout live peut avancer sous les étapes ; c'est un constat.
  // ⚠️ Mutation : sortir 6 sur un HEAD déplacé, ou taire l'un des deux HEAD → rouge.
  it('14 — HEAD qui avance pendant les étapes → code inchangé, bilan nommant les deux HEAD', async () => {
    const b = banc({
      flow: flowAB(['a'], []),
      scripts: {
        a: {
          effet: (s) => {
            s.head = 'bbbb222';
          },
        },
      },
    });
    expect(await main(['--a-blanc'], b.deps), b.out()).toBe(0);
    const bl = bilanDe(b).join('\n');
    expect(bl).toContain('aaaa111');
    expect(bl).toContain('bbbb222');
  });

  // 18 — D6 : le rejeu ciblé s'applique, consigné sous `deploy-a-blanc`.
  // ⚠️ Mutation : consigner sous `deploy` → rouge.
  it('18 — rejeu ciblé à blanc consigné sous deploy-a-blanc', async () => {
    const b = banc({
      flow: flowAB(['test'], []),
      scripts: { test: { code: 1, out: LOG_VITEST_UN_ROUGE, rejeu: { code: 0 } } },
      state: { diffNoms: 'lib/x.ts\n' },
    });
    expect(await main(['--a-blanc'], b.deps), b.out()).toBe(0);
    const journal = path.join(b.dir, '.gitfake', 'flow-instables.jsonl');
    const lignes = fs.readFileSync(journal, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    expect(lignes.map((l) => l.outil)).toEqual(['deploy-a-blanc']);
    expect(lignes[0].base).toBe('origin/main');
  });

  // 20 — non-régression du mode normal : `aBlanc` ignorée (étape listée jouée),
  // verrou pris. ⚠️ Mutation : appliquer `sauter` hors du mode à blanc → rouge.
  it('20 — /deploy sans drapeau, aBlanc.sauter déclaré → l’étape listée est lancée, le verrou est pris', async () => {
    const b = banc({ flow: flowAB(['a', 'packages:sync'], ['packages:sync']), scripts: { a: {}, 'packages:sync': {} } });
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(b.npmCalls().map((c) => c.args[1])).toEqual(['a', 'packages:sync']);
    expect(b.state.verrouAuxEtapes.every((v) => v !== null)).toBe(true);
    expect(b.gitCalls('push')).toHaveLength(1);
  });
});

describe('SKILL-286 — /deploy --a-blanc, mode snapshot', () => {
  const xFlowAB = (deploy, sauter) => ({ deploy, snapshot: {}, aBlanc: { sauter } });
  const bancAB = (opts = {}) => {
    const b = bancSnap({ nomSnap: nomABlanc(), ...opts });
    b.deps.now = () => T_AB;
    return b;
  };
  const retraits = (b) => b.git('worktree', 'remove').map((c) => c.args[c.args.length - 1]);

  // 15 — ⚠️ Mutations : préfixe `flow-deploy-` → rouge ; lire `aBlanc` dans le
  // checkout (qui n'en a pas) → 2 → rouge ; s'arrêter au rouge de `a` → rouge ;
  // fetch, push, ship, mesures ou verrou → rouge ; snapshot laissé → rouge.
  it('15 — préfixe flow-a-blanc-, aBlanc lue dans X, étapes jouées malgré un rouge, snapshot retiré, rien ne sort, 3', async () => {
    const b = bancAB({
      xSteps: { a: { code: 1 }, b: {}, c: {} },
      xFlow: xFlowAB(['a', 'b', 'c'], ['c']),
    });
    expect(await main(['--a-blanc'], b.deps), b.out()).toBe(3);
    const add = b.git('worktree', 'add');
    expect(add).toHaveLength(1);
    expect(path.basename(add[0].args[3])).toBe(nomABlanc());
    expect(add[0].args).toEqual(['worktree', 'add', '--detach', b.snapPath, X]);
    expect(b.npmCalls().map((c) => c.args[1])).toEqual(['a', 'b']);
    for (const c of b.npmCalls()) expect(path.resolve(c.opts.cwd)).toBe(path.resolve(b.snapPath));
    retire(b);
    expect(b.git('fetch')).toEqual([]);
    expect(b.git('push')).toEqual([]);
    expect(b.git('merge-base')).toEqual([]);
    expect(b.bundle()).toEqual([]);
    expect(b.calls.filter((c) => c.args[0] === b.deps.pushTool)).toEqual([]);
    expect(b.state.verrouAuReleveX).toBe(false);
    const lock = path.join(b.dir, '.gitfake', 'flow-send.lock');
    expect(fs.existsSync(lock)).toBe(false);
    expect(fs.existsSync(fichierReservation(lock))).toBe(false);
    const bl = bilanDe(b);
    expect(ligneDe(bl, /✗ a — rouge/)).toBeGreaterThan(-1);
    expect(ligneDe(bl, /✓ b — verte$/)).toBeGreaterThan(-1);
    expect(ligneDe(bl, /○ c — sautée/)).toBeGreaterThan(-1);
  });

  // 16 — ⚠️ Mutation : contrôler `aBlanc` APRÈS l'environnement (→ 9) ou après
  // `snapshot.copy` → rouge ; laisser le snapshot → rouge.
  it('16 — X sans aBlanc, package-lock divergent → 2 (pas 9), aucune étape, snapshot.copy non jouée, snapshot retiré', async () => {
    const b = bancAB({
      copy: ['.env.local'],
      liveFiles: { '.env.local': 'SECRET=1\n', 'package-lock.json': '{"live":1}' },
      xFiles: { 'package-lock.json': '{"x":1}' },
      xSteps: { a: {} },
      xFlow: { deploy: ['a'], snapshot: { copy: ['.env.local'] } },
    });
    expect(await main(['--a-blanc'], b.deps), b.out()).toBe(2);
    expect(b.out()).toContain('aBlanc');
    expect(b.npmCalls()).toEqual([]);
    expect(b.out()).not.toContain('snapshot.copy :');
    expect(b.git('check-ignore').filter((c) => path.resolve(c.opts.cwd) === path.resolve(b.snapPath))).toEqual([]);
    retire(b);
  });

  // 16 bis — `sauter` total dans X → 2, snapshot retiré.
  // ⚠️ Mutation : ne plus refuser une séquence vide dans `planABlanc` (un
  // `sauter` total joue zéro étape et sort en 0) → rouge.
  it('16 — X à sauter total → 2, aucune étape, snapshot retiré', async () => {
    const b = bancAB({ xSteps: { a: {} }, xFlow: xFlowAB(['a'], ['a']) });
    expect(await main(['--a-blanc'], b.deps), b.out()).toBe(2);
    expect(b.out()).toContain('aucune étape à jouer');
    expect(b.npmCalls()).toEqual([]);
    retire(b);
  });

  // 17 — D5 : au départ, un run à blanc ne retire que les restes `flow-a-blanc-*`
  // MORTS — PID mort, ou PID vivant démarré après l'horodatage du nom (PID
  // réattribué) ; le reste d'un run à blanc vivant est laissé.
  // ⚠️ Mutations : retirer tout reste sans jugement → rouge (le vivant part) ;
  // ne pas retirer le réattribué → rouge ; ne retirer aucun reste → rouge.
  it('17 — restes à blanc : mort et réattribué retirés, vivant antérieur laissé', async () => {
    const T0 = T_AB - 3_600_000;
    const b = bancAB({ xSteps: { a: {} }, xFlow: xFlowAB(['a'], []) });
    const mort = poserReste281(b, nomABlanc(T0, 777));
    const reattribue = poserReste281(b, nomABlanc(T0, 888));
    const vivant = poserReste281(b, nomABlanc(T0, 999));
    const illisible = poserReste281(b, 'flow-a-blanc-0123456789ab-t');
    b.deps.pidVivant = (p) => p !== 777;
    b.deps.heureDemarrage = (p) => (p === 888 ? T0 + 1_800_000 : p === 999 ? T0 - 60_000 : null);
    expect(await main(['--a-blanc'], b.deps), b.out()).toBe(0);
    expect(retraits(b)).toEqual([mort, reattribue, b.snapPath]);
    expect(fs.existsSync(vivant)).toBe(true);
    expect(fs.existsSync(illisible)).toBe(true);
    expect(b.out()).toContain(mort);
  });

  // 17 — un vrai `/deploy` (mode snapshot) ne retire aucun `flow-a-blanc-*` : le
  // balayage sans jugement de SKILL-283 ne vise que `flow-deploy-*`.
  // ⚠️ Mutation : élargir `snapshotsPresents` à `flow-a-blanc-*` → rouge.
  it('17 — un /deploy réel ne retire aucun flow-a-blanc-*', async () => {
    const b = bancSnap();
    const reste = poserReste281(b, nomABlanc(T_AB - 1000, 777));
    b.deps.pidVivant = () => false;
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(retraits(b)).toEqual([b.snapPath]);
    expect(fs.existsSync(reste)).toBe(true);
  });

  // Finding 3 de la gate : la config de X est contrôlée par UN SEUL chemin dans
  // les deux modes. Si le contrôle à blanc divergeait de celui du `/deploy`
  // réel, un run à blanc jouerait et déclarerait vert un X que le deploy réel
  // refuse d'emblée — le décalage qu'un run à blanc doit justement révéler.
  // Garde d'identité, verte par construction : même code, même ligne d'erreur,
  // snapshot retiré, aucune étape, dans les deux modes.
  // ⚠️ Mutation : changer le code ou le message d'un refus de la config de X
  // dans un seul des deux modes (ou ajouter un refus à un seul) → rouge.
  for (const [nom, xFlow, xSteps] of [
    ['flow.json absent de X', null, { a: {} }],
    ['X sans clé deploy', { snapshot: {} }, { a: {} }],
    ['X sans clé snapshot', { deploy: ['a'], aBlanc: { sauter: [] } }, { a: {} }],
    ['script absent de X', { deploy: ['a', 'manquant'], snapshot: {}, aBlanc: { sauter: [] } }, { a: {} }],
    ['config de X invalide', '{ "deploy": ["a&b"], "snapshot": {} }', { a: {} }],
  ]) {
    it(`config de X — ${nom} : même refus à blanc qu’au /deploy réel`, async () => {
      const refus = async (b, argv) => {
        const code = await main(argv, b.deps);
        expect(b.npmCalls(), b.out()).toEqual([]);
        retire(b);
        const lignes = b
          .out()
          .split('\n')
          .filter((l) => l.startsWith('✗'))
          .map((l) => l.split(b.snapPath).join('<snapshot>'));
        return { code, lignes };
      };
      const reel = await refus(bancSnap({ xFlow, xSteps }), []);
      const aBlanc = await refus(bancAB({ xFlow, xSteps }), ['--a-blanc']);
      expect(reel.code).toBe(2);
      expect(reel.lignes).toHaveLength(1);
      expect(aBlanc).toEqual(reel);
    });
  }
});

describe('SKILL-286 — bilanABlanc (D7)', () => {
  const ROUGE_A = '__tests__/a.test.ts';
  const ROUGE_B = '__tests__/b.test.ts';
  const vitest = (fichiers) =>
    `${fichiers.map((f) => ` FAIL  ${f} > un cas`).join('\n')}\n Test Files  ${fichiers.length} failed | 3 passed (4)\n`;

  // 19 — ⚠️ Mutation : indexer les entrées par nom (au lieu de la position) →
  // un doublon prend l'issue de l'autre → rouge.
  it('19 — positions déclarées avec doublons', () => {
    const l1 = bilanABlanc({
      declarees: ['test', 'build', 'test'],
      sauter: ['test'],
      etapes: [{ name: 'build', issue: 'vert', durationMs: 10 }],
      logs: () => '',
    }).join('\n');
    expect(l1).toMatch(/○ test — sautée[\s\S]*✓ build — verte[\s\S]*○ test — sautée/);

    const l2 = bilanABlanc({
      declarees: ['test', 'build', 'test'],
      sauter: ['build'],
      etapes: [
        { name: 'test', issue: 'rouge', code: 1, signal: null, durationMs: 10, logPath: '/l/01-test.log', tail: '' },
        { name: 'test', issue: 'vert', durationMs: 10 },
      ],
      logs: () => '',
    }).join('\n');
    expect(l2).toMatch(/✗ test — rouge \(code 1\)[\s\S]*○ build — sautée[\s\S]*✓ test — verte/);
  });

  // 19 — ⚠️ Mutation : ne citer qu'un log, ou lire les fichiers vitest dans le
  // log de l'étape malgré un rejeu → rouge.
  it('19 — rouge après rejeu rouge : les deux logs, fichiers vitest lus dans le log du rejeu', () => {
    const textes = { '/l/01-test.log': vitest([ROUGE_A, ROUGE_B]), '/l/01-test.rejeu.log': vitest([ROUGE_B]) };
    const lignes = bilanABlanc({
      declarees: ['test'],
      sauter: [],
      etapes: [
        {
          name: 'test',
          issue: 'rouge',
          code: 1,
          signal: null,
          durationMs: 10,
          logPath: '/l/01-test.log',
          tail: '',
          rejeu: { logPath: '/l/01-test.rejeu.log', code: 1, signal: null, fichiers: [ROUGE_A, ROUGE_B] },
        },
      ],
      logs: (p) => textes[p],
    });
    const t = lignes.join('\n');
    expect(t).toContain('/l/01-test.log');
    expect(t).toContain('/l/01-test.rejeu.log');
    const ligneFichiers = lignes.find((l) => l.includes('fichiers vitest rouges'));
    expect(ligneFichiers, t).toBeDefined();
    expect(ligneFichiers).toContain(ROUGE_B);
    expect(ligneFichiers).not.toContain(ROUGE_A);
  });

  // 19 — ⚠️ Mutation : ne pas reprendre les blocs Playwright → rouge ; lire le
  // log de l'étape quand il n'y a pas eu de rejeu → seul cas où il est lu.
  it('19 — rouge sans rejeu : blocs Playwright et fichiers vitest repris du log de l’étape', () => {
    const log = [
      ' FAIL  __tests__/c.test.ts > cas',
      ' Test Files  1 failed | 1 passed (2)',
      '  2 failed',
      '    [chromium] › e2e\\a.spec.ts:1:1 › CAS-A ',
      '    [chromium] › e2e\\b.spec.ts:2:2 › CAS-B ',
      '  10 passed (1.0m)',
      '',
    ].join('\n');
    const t = bilanABlanc({
      declarees: ['e2e'],
      sauter: [],
      etapes: [{ name: 'e2e', issue: 'rouge', code: 1, signal: null, durationMs: 10, logPath: '/l/02-e2e.log', tail: '' }],
      logs: (p) => (p === '/l/02-e2e.log' ? log : undefined),
    }).join('\n');
    expect(t).toContain('2 failed');
    expect(t).toContain('CAS-A');
    expect(t).toContain('CAS-B');
    expect(t).toContain('__tests__/c.test.ts');
    expect(t).not.toContain('10 passed');
  });

  // Une étape tuée par un signal est rouge, son motif est le signal.
  // ⚠️ Mutation : composer le motif du code seul (`code ${e.code}`) au lieu de
  // `motif(e.code, e.signal)` → « code null » → rouge.
  it('19 — rouge par signal → « signal SIGTERM »', () => {
    const t = bilanABlanc({
      declarees: ['e2e'],
      sauter: [],
      etapes: [{ name: 'e2e', issue: 'rouge', code: null, signal: 'SIGTERM', durationMs: 10, logPath: '/l/x.log', tail: '' }],
      logs: () => '',
    }).join('\n');
    expect(t).toMatch(/✗ e2e — rouge \(signal SIGTERM\)/);
  });
});

// ---------------------------------------------------------------------------
// Garde d'exécution directe : un lancement par `node <chemin>` joue `main`,
// y compris quand le chemin passe par un lien de répertoire (`~/.claude`
// jonction ou lien symbolique vers le clone). Un no-op silencieux y sortirait
// en 0, que l'Étape 0.2 lit comme « poussé ». Lancé avec `--x` : exit 2 attendu,
// rien n'est muté (refus d'usage avant tout appel git).
describe('SKILL-183 — exécution directe', () => {
  const SCRIPT = path.join(REPO_ROOT, 'tools', 'flow', 'deploy.mjs');
  const lancer = (chemin) => realSpawnSync(process.execPath, [chemin, '--x'], { encoding: 'utf8', cwd: os.tmpdir() });

  // ⚠️ Mutation : retirer l'appel de `main` sous la garde → exit 0 → rouge.
  // SKILL-286 (D1, test 10) : le message dit désormais « n'accepte que --a-blanc ».
  it('chemin réel → main joué (exit 2, argument refusé)', () => {
    const r = lancer(SCRIPT);
    expect(r.status, r.stderr).toBe(2);
    expect(r.stderr).toContain("n'accepte que --a-blanc");
  });

  // SKILL-286 (test 21) : `--a-blanc` est admis — le refus vient de la garde de
  // dépôt, pas de l'usage. ⚠️ Mutation : refuser `--a-blanc` comme argument → rouge.
  it('--a-blanc hors dépôt git → 2, sans « n’accepte »', () => {
    const horsDepot = tmp('skill286-hors-depot-');
    const r = realSpawnSync(process.execPath, [SCRIPT, '--a-blanc'], { encoding: 'utf8', cwd: horsDepot });
    expect(r.status, r.stderr).toBe(2);
    expect(r.stderr).not.toContain("n'accepte");
  });

  // ⚠️ Mutation : comparer `path.resolve(process.argv[1])` au chemin du module
  // sans résoudre les liens → garde fausse, exit 0 → rouge.
  it('chemin via une jonction / un lien de répertoire → main joué (exit 2), jamais un 0 silencieux', () => {
    const holder = tmp('skill183-lien-');
    const lien = path.join(holder, 'flow');
    fs.symlinkSync(path.join(REPO_ROOT, 'tools', 'flow'), lien, 'junction');
    try {
      const r = lancer(path.join(lien, 'deploy.mjs'));
      expect(r.status, r.stderr).toBe(2);
      expect(r.stderr).toContain("n'accepte que --a-blanc");
    } finally {
      fs.unlinkSync(lien);
    }
    expect(fs.existsSync(SCRIPT)).toBe(true);
  });
});
