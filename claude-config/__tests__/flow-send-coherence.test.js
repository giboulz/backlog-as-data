// SKILL-184 — la séquence de `/send` pour un projet dont le checkout principal
// porte `.claude/flow.json` avec la clé `send` (`tools/flow/send.mjs`,
// specs/skill-184.md, § Portée 4 et § Tests).
//
// Nommé d'après son SUJET : la séquence mécanique branche → `<chemin_main>` →
// config → préflight → cohérence → commit → re-vérification → boucle rebase/ff
// → `SHA_FINAL` → hook merge → mode (ship, push) → mesures, et ses codes de
// sortie. `main` est joué à deps INJECTÉES (processus, plateforme, chemins des
// outils globaux, résolution de vitest, sortie) sur deux dossiers temporaires —
// le worktree envoyé et le checkout principal ; deux bouts-en-bout réels
// terminent, sur un dépôt git temporaire et son worktree, outils globaux
// rendus absents par injection.
//
// SKILL-203 : le verrou `<git-common-dir>/flow-send.lock` autour des étapes 8
// à 11 — le banc répond à `git rev-parse --git-common-dir` par un dossier
// temporaire par banc, et injecte `pid`, `pidVivant`, `sleep` et l'horloge.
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
import { EXIT_CODES, readDeployMode, main, WORKERS_PLAFOND_HOTE } from '../tools/flow/send.mjs';
import { VERROU_ATTENTE_MAX_MS, fichierReservation } from '../tools/flow/verrou.mjs';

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

// SHA factices de 40 caractères hexadécimaux.
const H = (c) => c.repeat(40);
const H1 = H('1');
const H2 = H('2');
const H3 = H('3');
const SHA_FINAL_RE = /^SHA_FINAL ([0-9a-f]{40})$/m;

// ---------------------------------------------------------------------------
// Banc d'essai : un worktree et un checkout principal réels sur disque, des
// processus simulés.
// ---------------------------------------------------------------------------

function banc(opts = {}) {
  const wt = tmp('skill184-send-wt-');
  const mainDir = tmp('skill184-send-main-');
  const logsBase = tmp('skill184-send-logs-');
  const outils = tmp('skill184-send-outils-');
  // SKILL-203 : le répertoire git commun simulé, un par banc — le verrou
  // `flow-send.lock` s'y crée.
  const gitCommun = tmp('skill203-send-gitcommun-');
  const verrou = path.join(gitCommun, 'flow-send.lock');

  const flowMain = opts.flowMain === undefined ? '{ "send": true }' : opts.flowMain;
  if (flowMain !== null || opts.deployMd !== undefined) fs.mkdirSync(path.join(mainDir, '.claude'));
  if (flowMain !== null) fs.writeFileSync(path.join(mainDir, '.claude', 'flow.json'), flowMain);
  if (opts.deployMd !== undefined) fs.writeFileSync(path.join(mainDir, '.claude', 'deploy.md'), opts.deployMd);
  if (opts.flowWt) {
    fs.mkdirSync(path.join(wt, '.claude'));
    fs.writeFileSync(path.join(wt, '.claude', 'flow.json'), opts.flowWt);
  }
  // SKILL-233 (D4) : `pkg: false` → worktree sans package.json.
  if (opts.pkg !== false) {
    fs.writeFileSync(
      path.join(wt, 'package.json'),
      JSON.stringify({ scripts: opts.pkgScripts ?? { test: 'vitest run', typecheck: 'tsc' } })
    );
  }
  for (const rel of opts.coherence ?? []) {
    const abs = path.join(wt, '__tests__', rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, '// garde factice');
  }

  const backlogTool = path.join(outils, 'backlog.mjs');
  const pushTool = path.join(outils, 'push.mjs');
  const regenTool = path.join(outils, 'regen-generated.mjs');
  if (opts.hooks !== undefined) fs.writeFileSync(backlogTool, '// factice');
  if (opts.pushToolStatus !== undefined) fs.writeFileSync(pushTool, '// factice');
  if (opts.regen !== undefined) fs.writeFileSync(regenTool, '// factice');

  const state = {
    branch: 'claude/x',
    branchStatus: 0,
    worktreeList: null,
    // SKILL-233 (D3) : statut de `git worktree list --porcelain` (128 = hors dépôt).
    worktreeListStatus: 0,
    head: H1,
    known: [H1, H2, H3],
    status: '',
    addStatus: 0,
    commitStatus: 0,
    rebases: [],
    ffs: [],
    ancestors: [],
    shortMain: 'bbbb222',
    pushStatus: 0,
    installStatus: 0,
    vitest: true,
    coherenceRuns: [],
    scripts: {},
    hookStatus: 0,
    diffCached: 1,
    hookSale: '',
    // SKILL-203 : réponse de `git rev-parse --git-common-dir` (statut, sortie),
    // présence du verrou constatée au rebase et au ff, horloge et sleeps.
    commonDirStatus: 0,
    commonDir: gitCommun,
    verrouAuRebase: [],
    verrouAuFf: [],
    t: 1_700_000_000_000,
    sleeps: [],
    // SKILL-230 : code du `merge-base --is-ancestor main HEAD` de l'Étape 7,
    // fils de la machine et environnement hérité, injectés.
    entreeAncetre: 0,
    fils: 2,
    env: {},
    ...opts.state,
  };
  // Le verrou tel que send.mjs doit le résoudre : la sortie de
  // `--git-common-dir`, résolue contre le cwd du worktree envoyé.
  const cheminVerrou = () => path.join(path.resolve(wt, state.commonDir), 'flow-send.lock');
  let prochain = 0xc0;
  const nouveauSha = () => (prochain++).toString(16).repeat(20);
  const listeParDefaut = () =>
    `worktree ${mainDir}\nHEAD ${H('9')}\nbranch refs/heads/main\n\n` +
    `worktree ${wt}\nHEAD ${state.head}\nbranch refs/heads/${state.branch}\n\n`;

  const calls = [];
  const events = [];
  let out = '';
  // SKILL-233 : stderr seul, en plus du flux mêlé `out`.
  let errOut = '';

  function spawnSync(cmd, a, b) {
    const args = Array.isArray(a) ? a : [];
    const o = (Array.isArray(a) ? b : a) ?? {};
    calls.push({ cmd, args, opts: o });
    const ok = (stdout = '') => ({ status: 0, stdout, stderr: '' });
    const ko = (status, stderr) => ({ status, stdout: '', stderr });
    if (cmd === 'git') {
      const j = args.join(' ');
      if (j === 'rev-parse --abbrev-ref HEAD') {
        return state.branchStatus === 0 ? ok(`${state.branch}\n`) : ko(state.branchStatus, 'fatal: not a git repository\n');
      }
      if (j === 'worktree list --porcelain') {
        if (state.worktreeListStatus !== 0) return ko(state.worktreeListStatus, 'fatal: not a git repository\n');
        return ok(state.worktreeList ?? listeParDefaut());
      }
      if (args[0] === 'rev-parse' && args[1] === '--verify') {
        const x = args[args.length - 1].replace('^{commit}', '').toLowerCase();
        const f = state.known.find((s) => s.startsWith(x));
        return f ? ok(`${f}\n`) : ko(1, '');
      }
      if (j === 'rev-parse HEAD') return ok(`${state.head}\n`);
      if (j === 'rev-parse --short main') return ok(`${state.shortMain}\n`);
      if (j === 'rev-parse --git-common-dir') {
        events.push('common-dir');
        return state.commonDirStatus === 0
          ? ok(`${state.commonDir}\n`)
          : ko(state.commonDirStatus, 'fatal: not a git repository\n');
      }
      if (args.includes('status')) return ok(args.includes('--') ? state.hookSale : state.status);
      if (j === 'add -A') {
        events.push('add');
        return state.addStatus === 0 ? ok() : ko(state.addStatus, 'fatal: add en échec\n');
      }
      if (args[0] === 'commit' && args[1] === '-m') {
        events.push('commit');
        if (state.commitStatus !== 0) return ko(state.commitStatus, 'error: commit en échec\n');
        state.head = nouveauSha();
        state.known.push(state.head);
        state.status = '';
        return ok();
      }
      if (j === 'rebase main') {
        events.push('rebase');
        state.verrouAuRebase.push(fs.existsSync(cheminVerrou()));
        const r = state.rebases.length ? state.rebases.shift() : { status: 0 };
        if (r.head) state.head = r.head;
        // Ce que le rebase apporte (ou retire) dans l'arbre du worktree.
        if (typeof r.effet === 'function') r.effet(wt);
        return r.status === 0
          ? ok('Successfully rebased and updated refs/heads/claude/x.\n')
          : { status: r.status, stdout: 'CONFLICT (content): Merge conflict in lib/x.ts\n', stderr: 'error: could not apply\n' };
      }
      if (args[0] === '-C' && args[2] === 'merge') {
        events.push('ff');
        state.verrouAuFf.push(fs.existsSync(cheminVerrou()));
        if (state.ffThrows) throw new Error('panne inattendue du ff');
        const s = state.ffs.length ? state.ffs.shift() : 0;
        return s === 0 ? ok('Fast-forward\n') : ko(s, 'fatal: Not possible to fast-forward, aborting.\n');
      }
      if (args[0] === 'merge-base') {
        // SKILL-230 : avant tout rebase, c'est le constat de l'Étape 7 (main
        // a-t-il avancé ?), réglé par `entreeAncetre` — défaut 0 (main
        // ancêtre) : la re-vérification d'entrée se joue comme avant SKILL-230.
        if (!events.includes('rebase')) {
          events.push('merge-base-entree');
          const s = state.entreeAncetre;
          return { status: s, stdout: '', stderr: s > 1 ? 'fatal: merge-base en échec\n' : '' };
        }
        const s = state.ancestors.length ? state.ancestors.shift() : 1;
        return { status: s, stdout: '', stderr: s > 1 ? 'fatal: merge-base en échec\n' : '' };
      }
      if (args[0] === '-C' && args[2] === 'push') {
        events.push('push');
        return state.pushStatus === 0 ? ok() : ko(state.pushStatus, ' ! [rejected] HEAD -> main (fetch first)\n');
      }
      if (args[0] === '-C' && args[2] === 'log') return ok('abc1234 feat(X-1): y\n');
      // Bloc de hook (backlog-hook.mjs), cwd = checkout principal.
      if (args[0] === 'add' && args[1] === '--') return ok();
      // SKILL-279 (D3) : le diff du rejeu ciblé, `diff --name-only <base> HEAD`.
      if (args[0] === 'diff' && args[1] === '--name-only') {
        events.push(`diff-noms:${args.slice(2).join(' ')}`);
        return ok(state.diffNoms ?? '');
      }
      if (args[0] === 'diff') return { status: state.diffCached, stdout: '', stderr: '' };
      if (args[0] === 'commit' && args.includes('--only')) {
        events.push(`commit-only:${args[4]}`);
        return ok();
      }
      throw new Error(`git inattendu : ${j}`);
    }
    if (args[0] === backlogTool) {
      events.push(`hook:${args[2]}`);
      return { status: state.hookStatus, stdout: opts.hooks?.[args[2]] ?? '', stderr: '' };
    }
    if (args[0] === pushTool) {
      events.push('pushTool');
      return { status: opts.pushToolStatus, stdout: '', stderr: 'push.mjs en panne\n' };
    }
    if (args[0] === regenTool) {
      events.push('regen');
      return { status: opts.regen, stdout: '', stderr: opts.regen === 0 ? '' : '✗ conflit hors artefacts générés : lib/x.ts\n' };
    }
    const ligne = cmd === 'npm' ? args.join(' ') : /^npm /.test(cmd) ? cmd.slice(4) : null;
    if (ligne !== null) {
      const fd = o.stdio?.[1];
      if (ligne === 'install') {
        events.push('install');
        return { status: state.installStatus, stdout: '', stderr: state.installStatus ? 'npm ERR! install en échec\n' : '' };
      }
      if (ligne === 'test -- coherence --passWithNoTests') {
        events.push('coherence');
        const r = state.coherenceRuns.length ? state.coherenceRuns.shift() : { code: 0, out: ' Test Files  3 passed (3)\n' };
        if (typeof fd === 'number') fs.writeSync(fd, r.out);
        return { status: r.code, signal: null, stdout: null, stderr: null };
      }
      // SKILL-279 (D4) : le rejeu ciblé `run <nom> -- <fichiers>`, réglé par
      // `state.scripts[nom].rejeu` ({ code, out }).
      const cible = /^run (\S+) -- (.+)$/.exec(ligne);
      if (cible && state.scripts[cible[1]]?.rejeu) {
        const rj = state.scripts[cible[1]].rejeu;
        events.push(`rejeu:${cible[1]} -- ${cible[2]}@${state.head}`);
        if (typeof fd === 'number') fs.writeSync(fd, rj.out ?? 'rejeu\n');
        return { status: rj.code ?? 0, signal: null, stdout: null, stderr: null };
      }
      if (ligne.startsWith('run ')) {
        const nom = ligne.slice(4);
        events.push(`run:${nom}@${state.head}`);
        const s = state.scripts[nom] ?? {};
        if (typeof fd === 'number') fs.writeSync(fd, s.out ?? `sortie de ${nom}\n`);
        const code = typeof s.code === 'function' ? s.code(state) : s.code ?? 0;
        return { status: code, signal: null, stdout: null, stderr: null };
      }
    }
    throw new Error(`processus inattendu : ${cmd} ${args.join(' ')}`);
  }

  const deps = {
    spawnSync,
    fs,
    cwd: wt,
    platform: opts.platform ?? 'linux',
    tmpdir: logsBase,
    execPath: 'node',
    backlogTool,
    pushTool,
    regenTool,
    resolveVitest: () => state.vitest,
    availableParallelism: () => state.fils,
    env: state.env,
    // SKILL-203 : PID, vivacité, horloge et attente injectés — aucune attente réelle.
    pid: 4242,
    pidVivant: opts.pidVivant ?? (() => true),
    // SKILL-282 : heure de démarrage inconnue — régime de D3, aucun processus réel.
    heureDemarrage: opts.heureDemarrage ?? (() => null),
    now: () => state.t,
    sleep: async (ms) => {
      state.sleeps.push(ms);
      // SKILL-280 : l'attente derrière un vivant est sans borne — garde-fou
      // contre une boucle qu'une mutation rendrait infinie.
      if (state.sleeps.length > 20_000) throw new Error('banc : boucle d’attente sans fin');
      state.t += opts.pasSleep ?? ms;
      if (opts.onSleep) opts.onSleep(state.sleeps.length);
    },
    stdout: (s) => {
      out += s;
    },
    stderr: (s) => {
      out += s;
      errOut += s;
    },
  };
  return {
    deps,
    err: () => errOut,
    calls,
    events,
    state,
    wt,
    mainDir,
    logsBase,
    backlogTool,
    gitCommun,
    verrou,
    cheminVerrou,
    out: () => out,
    a: (ev) => events.some((e) => e === ev || e.startsWith(`${ev}:`) || e.startsWith(`${ev}@`)),
    compte: (ev) => events.filter((e) => e === ev).length,
    runs: () => events.filter((e) => e.startsWith('run:')),
    gitCalls: (pred) => calls.filter((c) => c.cmd === 'git' && pred(c.args)),
  };
}

const MUTANTS = ['add', 'commit', 'rebase', 'ff', 'push', 'install', 'coherence', 'hook', 'commit-only', 'pushTool', 'regen'];
const rienMute = (b) => {
  for (const ev of MUTANTS) expect(b.a(ev), `${ev} joué : ${b.events.join(', ')}`).toBe(false);
  expect(b.runs(), 'aucune re-vérification').toEqual([]);
};

// ---------------------------------------------------------------------------
describe('SKILL-184 — EXIT_CODES', () => {
  // ⚠️ Mutation : ajouter, retirer ou renuméroter un code → rouge.
  it('vaut exactement la table du § 4', () => {
    expect(EXIT_CODES).toEqual({
      0: 'intégré',
      2: 'usage, branche, config ou commit en échec',
      3: 'cohérence rouge',
      4: 'conflit de rebase hors artefacts générés',
      5: 'ff refusé après 5 tentatives',
      6: 'ff refusé, autre cause',
      7: 're-vérification rouge',
      8: 'push refusé, ff fait',
      9: 'npm install en échec',
      // SKILL-233 (D2). ⚠️ Mutation : garder « délégation déclinée » → rouge.
      10: 'flow.json absent ou sans `send`',
      11: 'arbre sale sans message',
      // SKILL-203 (S1). ⚠️ Mutation : retirer le 12 ou le renommer → rouge.
      12: 'verrou non obtenu',
    });
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-184 — main : usage (exit 2, aucun processus lancé)', () => {
  const cas = [
    // ⚠️ Mutation : ignorer les arguments inconnus → rouge.
    ['argument inconnu', ['--x']],
    ['positionnel superflu', ['feat(X-1): y']],
    // ⚠️ Mutation : laisser le second --message écraser le premier → rouge.
    ['--message en double', ['--message', 'a', '--message', 'b']],
    // ⚠️ Mutation : inventer une valeur à un drapeau valué → rouge.
    ['--message sans valeur', ['--message']],
    ['--message vide', ['--message', '']],
    // ⚠️ Mutation : accepter --reverify sans le SHA vérifié → rouge.
    ['--reverify sans --verified-sha', ['--reverify', 'test']],
    // ⚠️ Mutation : accepter --verified-sha seul → rouge.
    ['--verified-sha sans --reverify', ['--verified-sha', H1]],
    ['--verified-sha en double', ['--reverify', 'test', '--verified-sha', H1, '--verified-sha', H2]],
    ['--verified-sha non hexadécimal', ['--reverify', 'test', '--verified-sha', 'HEAD']],
    // ⚠️ Mutation : retirer le contrôle SCRIPT_NAME_RE → rouge.
    ['--reverify hors jeu de caractères', ['--reverify', 'test&&calc', '--verified-sha', H1]],
    // ⚠️ Mutation : retirer l'appel à checkScripts → rouge.
    ['--reverify absent de package.json', ['--reverify', 'lint', '--verified-sha', H1]],
  ];
  for (const [nom, argv] of cas) {
    it(`${nom} → 2, aucun processus lancé`, async () => {
      const b = banc();
      expect(await main(argv, b.deps), b.out()).toBe(2);
      expect(b.calls).toEqual([]);
    });
  }

  // ⚠️ Mutation : ne pas nommer le script manquant → rouge.
  it('--reverify absent de package.json → le nom est dit', async () => {
    const b = banc();
    expect(await main(['--reverify', 'lint', '--verified-sha', H1], b.deps)).toBe(2);
    expect(b.out()).toContain('lint');
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-184 — main : branche et checkout principal', () => {
  // ⚠️ Mutation : retirer la garde de branche → rouge.
  it('branche main → 2, rien muté', async () => {
    const b = banc({ state: { branch: 'main' } });
    expect(await main([], b.deps)).toBe(2);
    rienMute(b);
  });

  // `git -C <main> merge HEAD --ff-only` serait un no-op réussi : un SHA_FINAL
  // mentirait. ⚠️ Mutation : laisser passer un HEAD détaché → rouge.
  it('HEAD détaché → 2, rien muté', async () => {
    const b = banc({ state: { branch: 'HEAD' } });
    expect(await main([], b.deps)).toBe(2);
    rienMute(b);
  });

  // ⚠️ Mutation : traiter un rev-parse en échec comme une branche → rouge.
  it('hors dépôt git → 2', async () => {
    const b = banc({ state: { branchStatus: 128 } });
    expect(await main([], b.deps)).toBe(2);
    rienMute(b);
  });

  // ⚠️ Mutation : prendre la première entrée sans regarder sa branche → rouge.
  it('aucune entrée refs/heads/main → 2, rien muté', async () => {
    const b = banc();
    b.state.worktreeList = `worktree ${b.wt}\nHEAD ${H1}\nbranch refs/heads/claude/x\n\nworktree /ailleurs\nHEAD ${H2}\nbranch refs/heads/autre\n\n`;
    expect(await main([], b.deps)).toBe(2);
    expect(b.out()).toContain('refs/heads/main');
    rienMute(b);
  });

  // ⚠️ Mutation : prendre la PREMIÈRE entrée de la liste → flow.json lu dans
  // le worktree (sans flow.json ici) → 10 → rouge.
  it('<chemin_main> = l’entrée dont la branche est refs/heads/main, même si elle n’est pas la première', async () => {
    const b = banc();
    b.state.worktreeList =
      `worktree ${b.wt}\nHEAD ${H1}\nbranch refs/heads/claude/x\n\n` +
      `worktree ${b.mainDir}\nHEAD ${H('9')}\nbranch refs/heads/main\n\n`;
    expect(await main([], b.deps), b.out()).toBe(0);
    const ff = b.gitCalls((a) => a[0] === '-C' && a[2] === 'merge');
    expect(ff[0].args).toEqual(['-C', b.mainDir, 'merge', 'claude/x', '--ff-only']);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-184 — main : config lue dans le checkout principal', () => {
  // SKILL-233 (D2, D2 bis) : le code 10 n'est plus une délégation déclinée mais
  // un refus outillé — stderr nomme le fichier, son contenu minimal, le
  // checkout principal et le commit à y jouer.
  // ⚠️ Mutation : sortir 0 ou 2 sur fichier absent, ou taire le contenu, le
  // fichier ou `git commit --only` → rouge.
  it('flow.json absent du checkout principal → 10, stderr nomme le fichier, son contenu et le commit sur main, rien joué ni muté', async () => {
    const b = banc({ flowMain: null });
    expect(await main([], b.deps)).toBe(10);
    expect(b.err()).toContain('{"send": true}');
    expect(b.err()).toContain('.claude/flow.json');
    expect(b.err()).toContain('git commit --only');
    expect(b.err()).toContain(b.mainDir);
    expect(b.out()).not.toContain('délégation déclinée');
    // Finding 3 de la gate : sous /send, la relance est celle de /send.
    // ⚠️ Mutation : perdre la consigne de relance du refus → rouge.
    expect(b.err()).toMatch(/Puis relancer \/send\./);
    rienMute(b);
  });

  // ⚠️ Mutation : lire flow.json dans le WORKTREE envoyé → rouge.
  it('absent du checkout principal mais présent dans le worktree avec send → 10', async () => {
    const b = banc({ flowMain: null, flowWt: '{ "send": true }' });
    expect(await main([], b.deps)).toBe(10);
    expect(b.err()).toContain('git commit --only');
    rienMute(b);
  });

  // ⚠️ Mutation : traiter `send: null` comme un opt-in → rouge.
  it('flow.json sans send (deploy seul) → 10, même quand le worktree porte send', async () => {
    const b = banc({ flowMain: '{ "deploy": ["a"] }', flowWt: '{ "send": true }' });
    expect(await main([], b.deps)).toBe(10);
    expect(b.err()).toContain('"send": true');
    expect(b.err()).toContain('git commit --only');
    rienMute(b);
  });

  // ⚠️ Mutation : jouer la séquence malgré une config invalide → rouge.
  it('config invalide → 2, rien muté', async () => {
    const b = banc({ flowMain: '{ "send": false }' });
    expect(await main([], b.deps)).toBe(2);
    expect(b.out()).toContain('flow.json');
    rienMute(b);
  });
});

// ---------------------------------------------------------------------------
// SKILL-233 (D3) — `--check-config` : constat d'entrée sans effet de bord.
describe('SKILL-233 — main : --check-config', () => {
  // Le banc avec un `resolveVitest` qui échoue s'il est appelé : aucun préflight.
  const bancCheck = (opts) => {
    const b = banc(opts);
    b.deps.resolveVitest = () => {
      throw new Error('resolveVitest appelé sous --check-config');
    };
    return b;
  };
  const gitJoue = (b) => b.gitCalls(() => true).map((c) => c.args.join(' '));
  const sansEffet = (b) => {
    rienMute(b);
    expect(gitJoue(b).every((j) => j === 'worktree list --porcelain'), gitJoue(b).join(' | ')).toBe(true);
  };

  // ⚠️ Mutation : jouer la séquence (préflight, cohérence, rebase) derrière le
  // constat → rouge.
  it('{"send": true} → 0, seule lecture : git worktree list', async () => {
    const b = bancCheck();
    expect(await main(['--check-config'], b.deps), b.out()).toBe(0);
    expect(gitJoue(b)).toEqual(['worktree list --porcelain']);
    sansEffet(b);
  });

  // Site d'appel nominal : le checkout principal, sur main.
  // ⚠️ Mutation-témoin : traiter le drapeau APRÈS les gardes de branche de
  // l'étape 1 (« branche = main → 2 ») → rouge.
  it('lancé depuis le checkout principal, sur main → 0', async () => {
    const b = bancCheck({ state: { branch: 'main' } });
    b.deps.cwd = b.mainDir;
    expect(await main(['--check-config'], b.deps), b.out()).toBe(0);
    sansEffet(b);
  });

  // ⚠️ Mutation : sortir 0 sans fichier → rouge.
  it('sans fichier → 10, même fichier et même commit que le refus de /send', async () => {
    const b = bancCheck({ flowMain: null });
    expect(await main(['--check-config'], b.deps), b.out()).toBe(10);
    expect(b.err()).toContain('{"send": true}');
    expect(b.err()).toContain('git commit --only');
    sansEffet(b);
  });

  // Finding 3 de la gate de SKILL-233 : au constat d'entrée il n'y a rien à
  // envoyer — la consigne de relance nomme le skill appelant, jamais /send.
  // ⚠️ Mutation : servir au constat le message du refus de /send → rouge.
  for (const [nom, flowMain] of [
    ['sans fichier', null],
    ['sans clé send', '{ "verify": ["test"] }'],
  ]) {
    it(`${nom} → la consigne de relance nomme le skill qui a fait le constat, pas /send`, async () => {
      const b = bancCheck({ flowMain });
      expect(await main(['--check-config'], b.deps), b.out()).toBe(10);
      expect(b.err()).not.toMatch(/relancer \/send/);
      expect(b.err()).not.toMatch(/\/send refusé/);
      expect(b.err()).toMatch(/relancer le skill qui a fait ce constat/);
    });
  }

  // ⚠️ Mutation : tenir la seule présence du fichier pour un opt-in → rouge.
  it('{"verify": ["test"]} seul → 10', async () => {
    const b = bancCheck({ flowMain: '{ "verify": ["test"] }' });
    expect(await main(['--check-config'], b.deps), b.out()).toBe(10);
    sansEffet(b);
  });

  // ⚠️ Mutation : avaler la FlowConfigError → rouge.
  it('JSON invalide → 2', async () => {
    const b = bancCheck({ flowMain: '{ "send": ' });
    expect(await main(['--check-config'], b.deps), b.out()).toBe(2);
    expect(b.err()).toContain('flow.json');
    sansEffet(b);
  });

  // SKILL-286 (D3, test 9) : une `aBlanc` invalide fait sortir le constat
  // d'entrée en non nul — même régime que les autres clés de `flow.json` ; une
  // `aBlanc` valide ne change rien au constat.
  // ⚠️ Mutation : ne pas valider `aBlanc` (la lire sans contrôle) → le cas
  // invalide sort 0 → rouge ; laisser `aBlanc` hors des clés connues → le cas
  // valide sort 2 → rouge.
  it('aBlanc invalide → code non nul ; aBlanc valide → 0', async () => {
    const ko = bancCheck({ flowMain: '{ "send": true, "deploy": ["a"], "aBlanc": { "sauter": ["inconnue"] } }' });
    const code = await main(['--check-config'], ko.deps);
    expect(code, ko.out()).not.toBe(0);
    expect(ko.err()).toContain('aBlanc');
    sansEffet(ko);
    const ok = bancCheck({ flowMain: '{ "send": true, "deploy": ["a"], "aBlanc": { "sauter": ["a"] } }' });
    expect(await main(['--check-config'], ok.deps), ok.out()).toBe(0);
  });

  // ⚠️ Mutation : accepter un drapeau de la séquence avec le constat → rouge.
  for (const [nom, argv, motif] of [
    ['--message', ['--check-config', '--message', 'fix(X-1): y'], /--check-config est incompatible/],
    ['--reverify/--verified-sha', ['--check-config', '--reverify', 'test', '--verified-sha', H1], /--check-config est incompatible/],
    ['--check-config répété', ['--check-config', '--check-config'], /--check-config donné deux fois/],
    ['une valeur derrière --check-config', ['--check-config', 'oui'], /argument inconnu : oui/],
    // Finding 1 de la gate de SKILL-233 : `--check-config` en position de
    // VALEUR d'un drapeau valué n'est pas avalé (sans quoi `--message
    // --check-config` jouait la séquence complète, commit et push compris).
    // ⚠️ Mutation : ne tester que `FLAGS` sur la valeur → rouge.
    ['--check-config en valeur de --message', ['--message', '--check-config'], /--message attend une valeur non vide/],
    ['--check-config en valeur de --reverify', ['--reverify', '--check-config', '--verified-sha', H1], /--reverify attend une valeur non vide/],
    ['--check-config en valeur de --verified-sha', ['--reverify', 'test', '--verified-sha', '--check-config'], /--verified-sha attend une valeur non vide/],
  ]) {
    it(`combiné à ${nom} → 2, aucun processus lancé, refus nommé`, async () => {
      const b = bancCheck();
      expect(await main(argv, b.deps), b.out()).toBe(2);
      expect(b.err()).toMatch(motif);
      expect(b.calls).toEqual([]);
    });
  }

  // ⚠️ Mutation : traiter un `worktree list` en échec comme une liste vide
  // lue en 10 → rouge.
  it('hors dépôt git → 2', async () => {
    const b = bancCheck({ state: { worktreeListStatus: 128 } });
    expect(await main(['--check-config'], b.deps), b.out()).toBe(2);
    expect(b.err()).toMatch(/hors dépôt git/);
    sansEffet(b);
  });

  // ⚠️ Mutation : prendre la première entrée sans regarder sa branche → rouge.
  it('dépôt sans branche main → 2', async () => {
    const b = bancCheck();
    b.state.worktreeList = `worktree ${b.wt}\nHEAD ${H1}\nbranch refs/heads/claude/x\n\n`;
    expect(await main(['--check-config'], b.deps), b.out()).toBe(2);
    expect(b.err()).toContain('refs/heads/main');
    sansEffet(b);
  });
});

// ---------------------------------------------------------------------------
// SKILL-233 (D4) — worktree sans package.json : ni npm install, ni cohérence.
describe('SKILL-233 — main : dépôt sans package.json', () => {
  // ⚠️ Mutation-témoin : rétablir l'appel inconditionnel à `npm install`
  // (vitest introuvable → install) → rouge.
  it('ni npm install ni npm test, une ligne le dit, la séquence va jusqu’au fast-forward', async () => {
    const b = banc({ pkg: false, coherence: ['a-coherence.test.js'], state: { vitest: false } });
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(b.a('install')).toBe(false);
    expect(b.a('coherence')).toBe(false);
    expect(b.compte('ff')).toBe(1);
    expect(b.out()).toMatch(SHA_FINAL_RE);
    const lignes = b.out().split('\n').filter((l) => l.includes('package.json'));
    expect(lignes, b.out()).toHaveLength(1);
    expect(lignes[0]).toMatch(/npm install/);
    expect(lignes[0]).toMatch(/cohérence/);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-184 — main : préflight et cohérence', () => {
  // ⚠️ Mutation : ignorer l'échec de npm install → rouge.
  it('vitest introuvable et npm install en échec → 9, ni cohérence ni rebase', async () => {
    const b = banc({ coherence: ['a-coherence.test.js'], state: { vitest: false, installStatus: 1 } });
    expect(await main([], b.deps)).toBe(9);
    expect(b.out()).toContain('install en échec');
    expect(b.a('coherence')).toBe(false);
    expect(b.a('rebase')).toBe(false);
  });

  // ⚠️ Mutation : lancer npm install inconditionnellement → rouge.
  it('vitest résolvable → pas de npm install ; introuvable → npm install puis suite', async () => {
    const b1 = banc();
    expect(await main([], b1.deps)).toBe(0);
    expect(b1.a('install')).toBe(false);
    const b2 = banc({ state: { vitest: false } });
    expect(await main([], b2.deps)).toBe(0);
    expect(b2.compte('install')).toBe(1);
  });

  // ⚠️ Mutation : lancer la cohérence sans fichier détecté → rouge.
  it('aucun fichier *-coherence.test.{js,ts} → cohérence sautée', async () => {
    const b = banc({ coherence: ['a.test.js', 'b-coherence.test.mjs'] });
    expect(await main([], b.deps)).toBe(0);
    expect(b.a('coherence')).toBe(false);
  });

  // ⚠️ Mutation : ne pas descendre dans les sous-dossiers de __tests__ → rouge.
  it('un garde en sous-dossier (__tests__/x/y-coherence.test.ts) est détecté', async () => {
    const b = banc({ coherence: ['x/y-coherence.test.ts'] });
    expect(await main([], b.deps)).toBe(0);
    expect(b.compte('coherence')).toBe(2);
  });

  // ⚠️ Mutation : continuer sur cohérence rouge, ou supprimer le log → rouge.
  it('cohérence rouge AVANT le rebase → 3, log nommé et conservé, ni commit ni rebase', async () => {
    const b = banc({
      coherence: ['a-coherence.test.js'],
      state: { status: ' M x\n', coherenceRuns: [{ code: 1, out: 'FAIL __tests__/a-coherence.test.js > G9\n' }] },
    });
    expect(await main(['--message', 'fix(X-1): y'], b.deps)).toBe(3);
    const logs = fs.readdirSync(b.logsBase);
    expect(logs).toHaveLength(1);
    const dossier = path.join(b.logsBase, logs[0]);
    const fichier = fs.readdirSync(dossier).map((f) => path.join(dossier, f))[0];
    expect(b.out()).toContain(fichier);
    expect(fs.readFileSync(fichier, 'utf8')).toContain('G9');
    expect(b.out()).toContain('FAIL __tests__/a-coherence.test.js > G9');
    expect(b.a('commit')).toBe(false);
    expect(b.a('rebase')).toBe(false);
    expect(b.out()).not.toMatch(SHA_FINAL_RE);
  });

  // ⚠️ Mutation : ne pas rejouer la cohérence après le rebase → rouge.
  it('cohérence rouge APRÈS le rebase → 3, pas de fast-forward, pas de SHA_FINAL', async () => {
    const b = banc({
      coherence: ['a-coherence.test.js'],
      state: { coherenceRuns: [{ code: 0, out: 'ok\n' }, { code: 1, out: 'FAIL doublon actif + Done\n' }] },
    });
    expect(await main([], b.deps)).toBe(3);
    expect(b.compte('rebase')).toBe(1);
    expect(b.a('ff')).toBe(false);
    expect(b.out()).toContain('doublon actif + Done');
    expect(b.out()).not.toMatch(SHA_FINAL_RE);
  });

  // ⚠️ Mutation : traiter la sélection vide comme une preuve (rouge) ou la
  // taire → rouge.
  it('sélection vide → ligne de constat (non évalués, fichiers nommés, cause probable), suite jusqu’à 0', async () => {
    const vide = { code: 0, out: 'No test files found, exiting with code 0\n' };
    const b = banc({ coherence: ['g-coherence.test.js'], state: { coherenceRuns: [vide, vide] } });
    expect(await main([], b.deps)).toBe(0);
    const out = b.out();
    expect(out).toMatch(/NON évalués/);
    expect(out).toContain('__tests__/g-coherence.test.js');
    expect(out).toMatch(/exclusion par la config du runner/);
    expect(out).toMatch(SHA_FINAL_RE);
  });

  // Finding 2 de la gate : la détection suit l'arbre AU MOMENT du rejeu
  // (Étape 3.5 de send.md), pas celui d'avant le rebase.
  const garde = (rel) => (wt) => {
    const abs = path.join(wt, '__tests__', rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, '// garde apporté par le rebase');
  };

  // ⚠️ Mutation : relever la liste des gardes une seule fois, avant le rebase
  // → cohérence sautée après le rebase → 0 et ff → rouge.
  it('premier garde apporté par le rebase → cohérence jouée après le rebase ; rouge → 3, pas de ff', async () => {
    const b = banc({
      state: {
        rebases: [{ status: 0, effet: garde('backlog-coherence.test.ts') }],
        coherenceRuns: [{ code: 1, out: 'FAIL __tests__/backlog-coherence.test.ts > doublon actif + Done\n' }],
      },
    });
    expect(await main([], b.deps), b.out()).toBe(3);
    expect(b.compte('coherence')).toBe(1);
    expect(b.events.indexOf('rebase')).toBeLessThan(b.events.indexOf('coherence'));
    expect(b.a('ff')).toBe(false);
    expect(b.out()).not.toMatch(SHA_FINAL_RE);
  });

  // ⚠️ Mutation : réutiliser la liste d'avant le rebase → le garde supprimé
  // est encore joué → rouge.
  it('seul garde supprimé par le rebase → cohérence non rejouée après le rebase', async () => {
    const b = banc({
      coherence: ['a-coherence.test.js'],
      state: { rebases: [{ status: 0, effet: (wt) => fs.rmSync(path.join(wt, '__tests__'), { recursive: true }) }] },
    });
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(b.compte('coherence')).toBe(1);
    expect(b.events.indexOf('coherence')).toBeLessThan(b.events.indexOf('rebase'));
  });

  // ⚠️ Mutation : nommer, dans la ligne de sélection vide d'après le rebase,
  // la liste d'avant le rebase → le garde apporté manque → rouge.
  it('sélection vide après le rebase → la ligne de constat nomme les gardes de l’arbre rebasé', async () => {
    const vide = { code: 0, out: 'No test files found, exiting with code 0\n' };
    const b = banc({
      coherence: ['a-coherence.test.js'],
      state: { rebases: [{ status: 0, effet: garde('b-coherence.test.js') }], coherenceRuns: [vide, vide] },
    });
    expect(await main([], b.deps), b.out()).toBe(0);
    const apres = b
      .out()
      .split('\n')
      .find((l) => l.includes('NON évalués après le rebase'));
    expect(apres, 'ligne de constat d’après le rebase introuvable').toBeDefined();
    expect(apres).toContain('__tests__/a-coherence.test.js');
    expect(apres).toContain('__tests__/b-coherence.test.js');
  });

  // ⚠️ Mutation : laisser le dossier de logs d'une cohérence verte → rouge.
  it('cohérence verte → log supprimé', async () => {
    const b = banc({ coherence: ['a-coherence.test.js'] });
    expect(await main([], b.deps)).toBe(0);
    expect(fs.readdirSync(b.logsBase)).toEqual([]);
  });

  // ⚠️ Mutation : tableau d'arguments avec shell: true sous win32 → rouge.
  it('win32 → `npm test -- coherence --passWithNoTests` en chaîne unique, shell: true', async () => {
    const b = banc({ coherence: ['a-coherence.test.js'], platform: 'win32' });
    expect(await main([], b.deps)).toBe(0);
    const c = b.calls.find((x) => x.cmd === 'npm test -- coherence --passWithNoTests');
    expect(c, 'appel de cohérence en chaîne unique introuvable').toBeDefined();
    expect(c.args).toEqual([]);
    expect(c.opts.shell).toBe(true);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-184 — main : commit', () => {
  // ⚠️ Mutation : committer sans message, ou inventer un message → rouge.
  it('arbre sale sans --message → 11, rien commité, rien rebasé', async () => {
    const b = banc({ state: { status: ' M lib/x.ts\n' } });
    expect(await main([], b.deps)).toBe(11);
    expect(b.out()).toMatch(/arbre sale/i);
    expect(b.a('add')).toBe(false);
    expect(b.a('commit')).toBe(false);
    expect(b.a('rebase')).toBe(false);
  });

  // ⚠️ Mutation : réécrire, tronquer ou citer le message → rouge.
  it('arbre sale + --message → git add -A puis git commit -m <message> verbatim', async () => {
    const msg = 'feat(X-1): l’outil `a` "b" $HOME \'c\'';
    const b = banc({ state: { status: '?? lib/nouveau.ts\n' } });
    expect(await main(['--message', msg], b.deps)).toBe(0);
    const add = b.gitCalls((a) => a[0] === 'add' && a[1] === '-A');
    const commit = b.gitCalls((a) => a[0] === 'commit' && a[1] === '-m');
    expect(add).toHaveLength(1);
    expect(commit).toHaveLength(1);
    expect(commit[0].args).toEqual(['commit', '-m', msg]);
    expect(b.events.indexOf('add')).toBeLessThan(b.events.indexOf('commit'));
    expect(b.events.indexOf('commit')).toBeLessThan(b.events.indexOf('rebase'));
  });

  // Le relevé compte les fichiers non suivis quelle que soit la config.
  // ⚠️ Mutation : retirer `--untracked-files=normal` du relevé → rouge.
  it('le relevé d’arbre force --untracked-files=normal', async () => {
    const b = banc();
    expect(await main([], b.deps)).toBe(0);
    const st = b.gitCalls((a) => a.includes('status') && !a.includes('--'));
    expect(st.length).toBeGreaterThan(0);
    expect(st[0].args).toContain('--untracked-files=normal');
    expect(st[0].args).toContain('--porcelain');
  });

  // ⚠️ Mutation : committer un arbre propre, ou taire le message ignoré → rouge.
  it('arbre propre + --message → aucun commit, message ignoré et dit', async () => {
    const b = banc();
    expect(await main(['--message', 'fix(X-1): y'], b.deps)).toBe(0);
    expect(b.a('commit')).toBe(false);
    expect(b.out()).toMatch(/--message ignoré/);
  });

  // ⚠️ Mutation : continuer après un commit en échec → rouge.
  it('commit en échec → 2, pas de rebase', async () => {
    const b = banc({ state: { status: ' M x\n', commitStatus: 1 } });
    expect(await main(['--message', 'fix(X-1): y'], b.deps)).toBe(2);
    expect(b.out()).toContain('commit en échec');
    expect(b.a('rebase')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-184 — main : re-vérification (--reverify, --verified-sha)', () => {
  const RV = ['--reverify', 'test', '--reverify', 'typecheck'];

  // Premier « SHA vérifié » = le commit du script, jamais vérifié par
  // l'appelant (finding 6 du challenge). ⚠️ Mutation : prendre le HEAD d'après
  // le commit pour « déjà vérifié » → aucune re-vérification → rouge.
  it('--reverify + --message sur arbre sale → re-vérification AVANT le premier rebase', async () => {
    const b = banc({ state: { status: ' M x\n' } });
    expect(await main([...RV, '--verified-sha', H1, '--message', 'fix(X-1): y'], b.deps)).toBe(0);
    const iRun = b.events.findIndex((e) => e.startsWith('run:test@'));
    expect(iRun).toBeGreaterThan(b.events.indexOf('commit'));
    expect(iRun).toBeLessThan(b.events.indexOf('rebase'));
    expect(b.runs()[0]).not.toBe(`run:test@${H1}`);
    // Une fois, pas deux : le rebase sans effet ne relance rien.
    expect(b.runs()).toHaveLength(2);
  });

  // ⚠️ Mutation : re-vérifier inconditionnellement → rouge.
  it('HEAD = --verified-sha et rebase sans effet → aucune re-vérification', async () => {
    const b = banc();
    expect(await main([...RV, '--verified-sha', H1], b.deps)).toBe(0);
    expect(b.runs()).toEqual([]);
  });

  // ⚠️ Mutation : comparer le SHA abrégé au HEAD complet sans le résoudre → rouge.
  it('--verified-sha abrégé, égal au HEAD → résolu, aucune re-vérification', async () => {
    const b = banc();
    expect(await main([...RV, '--verified-sha', H1.slice(0, 7)], b.deps)).toBe(0);
    expect(b.runs()).toEqual([]);
  });

  // ⚠️ Mutation : accepter un SHA que git ne connaît pas → rouge.
  it('--verified-sha inconnu de git → 2, rien muté', async () => {
    const b = banc();
    expect(await main([...RV, '--verified-sha', 'abcdef0'], b.deps)).toBe(2);
    rienMute(b);
  });

  // ⚠️ Mutation : ne pas comparer HEAD après le rebase → rouge.
  it('rebase qui change HEAD → re-vérification sur le SHA rebasé ; rouge → 7, pas de ff ni SHA_FINAL', async () => {
    const b = banc({
      state: { rebases: [{ status: 0, head: H2 }], scripts: { typecheck: { code: (s) => (s.head === H2 ? 2 : 0) } } },
    });
    expect(await main([...RV, '--verified-sha', H1], b.deps)).toBe(7);
    expect(b.runs()).toEqual([`run:test@${H2}`, `run:typecheck@${H2}`]);
    expect(b.a('ff')).toBe(false);
    expect(b.out()).not.toMatch(SHA_FINAL_RE);
    expect(b.out()).toContain('✗ typecheck');
  });

  // ⚠️ Mutation : ne re-vérifier qu'au premier tour → rouge.
  it('deux tours (main a avancé) → re-vérifié à chaque nouveau SHA, SHA_FINAL = le dernier', async () => {
    const b = banc({
      state: { rebases: [{ status: 0, head: H2 }, { status: 0, head: H3 }], ffs: [1, 0], ancestors: [1] },
    });
    expect(await main(['--reverify', 'test', '--verified-sha', H1], b.deps)).toBe(0);
    expect(b.runs()).toEqual([`run:test@${H2}`, `run:test@${H3}`]);
    expect(b.out().match(SHA_FINAL_RE)[1]).toBe(H3);
  });

  // ⚠️ Mutation : re-vérification d'entrée rouge sans arrêt → rouge.
  it('re-vérification d’entrée rouge → 7, aucun rebase', async () => {
    const b = banc({ state: { status: ' M x\n', scripts: { test: { code: 1 } } } });
    expect(await main(['--reverify', 'test', '--verified-sha', H1, '--message', 'fix(X-1): y'], b.deps)).toBe(7);
    expect(b.a('rebase')).toBe(false);
  });

  // ⚠️ Mutation : re-vérifier sans --reverify → rouge.
  it('sans --reverify → aucune re-vérification, même quand le rebase change HEAD', async () => {
    const b = banc({ state: { rebases: [{ status: 0, head: H2 }] } });
    expect(await main([], b.deps)).toBe(0);
    expect(b.runs()).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-184 — main : rebase et fast-forward', () => {
  // ⚠️ Mutation : continuer sur conflit quand l'outil est absent → rouge.
  it('conflit, outil regen absent → 4, sortie du rebase relayée, pas de ff', async () => {
    const b = banc({ state: { rebases: [{ status: 1 }] } });
    expect(await main([], b.deps)).toBe(4);
    expect(b.out()).toContain('CONFLICT');
    expect(b.out()).toContain('regen-generated.mjs');
    expect(b.a('ff')).toBe(false);
    expect(b.out()).not.toMatch(SHA_FINAL_RE);
  });

  // ⚠️ Mutation : ignorer le code de l'outil regen → rouge.
  it('conflit hors artefacts générés (regen non nul) → 4, sa sortie relayée', async () => {
    const b = banc({ regen: 1, state: { rebases: [{ status: 1 }] } });
    expect(await main([], b.deps)).toBe(4);
    expect(b.out()).toContain('conflit hors artefacts générés : lib/x.ts');
    expect(b.a('ff')).toBe(false);
  });

  // ⚠️ Mutation : s'arrêter sur un conflit que l'outil a résolu → rouge.
  it('conflit résolu par regen (0) → cohérence rejouée, ff, 0', async () => {
    const b = banc({ regen: 0, coherence: ['a-coherence.test.js'], state: { rebases: [{ status: 1 }] } });
    expect(await main([], b.deps)).toBe(0);
    expect(b.events.indexOf('regen')).toBeLessThan(b.events.lastIndexOf('coherence'));
    expect(b.compte('coherence')).toBe(2);
    expect(b.compte('ff')).toBe(1);
  });

  // ⚠️ Mutation : abandonner au premier refus, ou boucler sans borne → rouge.
  it('ff refusé, main avancé ×5 → re-rebase avec ligne de tentative, puis 5 et pointe de main nommée', async () => {
    const b = banc({ state: { ffs: [1, 1, 1, 1, 1], ancestors: [1, 1, 1, 1, 1] } });
    expect(await main([], b.deps)).toBe(5);
    expect(b.compte('rebase')).toBe(5);
    expect(b.compte('ff')).toBe(5);
    for (let n = 2; n <= 5; n++) {
      expect(b.out()).toContain(`main a avancé pendant /send — re-rebase, tentative ${n}/5`);
    }
    expect(b.out()).not.toContain('tentative 6/5');
    expect(b.out()).toContain('bbbb222');
    expect(b.out()).not.toMatch(SHA_FINAL_RE);
  });

  // ⚠️ Mutation : re-rebaser sur un refus dont main n'est pas la cause → rouge.
  it('ff refusé, main déjà ancêtre (merge-base 0) → 6, sans re-rebase', async () => {
    const b = banc({ state: { ffs: [128], ancestors: [0] } });
    expect(await main([], b.deps)).toBe(6);
    expect(b.compte('rebase')).toBe(1);
    expect(b.out()).toContain('Not possible to fast-forward');
    expect(b.out()).not.toMatch(SHA_FINAL_RE);
  });

  // ⚠️ Mutation : lire tout code non nul de merge-base comme « main a avancé » → rouge.
  it('merge-base en erreur (128) → 6', async () => {
    const b = banc({ state: { ffs: [1], ancestors: [128] } });
    expect(await main([], b.deps)).toBe(6);
    expect(b.compte('rebase')).toBe(1);
  });

  // ⚠️ Mutation : lancer le ff depuis le worktree, ou sans --ff-only → rouge.
  it('ff = `git -C <chemin_main> merge <branche> --ff-only`, rebase = `git rebase main` dans le worktree', async () => {
    const b = banc();
    expect(await main([], b.deps)).toBe(0);
    const ff = b.gitCalls((a) => a[0] === '-C' && a[2] === 'merge');
    expect(ff[0].args).toEqual(['-C', b.mainDir, 'merge', 'claude/x', '--ff-only']);
    const rb = b.gitCalls((a) => a[0] === 'rebase');
    expect(rb[0].args).toEqual(['rebase', 'main']);
    expect(rb[0].opts.cwd).toBe(b.wt);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-184 — main : SHA_FINAL, hooks, mode, mesures', () => {
  // ⚠️ Mutation : écrire SHA_FINAL avant le ff, ou relever le SHA d'avant le
  // rebase → rouge.
  it('SHA_FINAL présent, une fois, égal au HEAD fast-forwardé, écrit après le ff', async () => {
    const b = banc({ state: { rebases: [{ status: 0, head: H2 }] } });
    expect(await main([], b.deps)).toBe(0);
    const out = b.out();
    expect(out.match(new RegExp(SHA_FINAL_RE.source, 'gm'))).toHaveLength(1);
    expect(out.match(SHA_FINAL_RE)[1]).toBe(H2);
  });

  // ⚠️ Mutation : lancer le hook merge avant le ff, ou ailleurs que dans le
  // checkout principal → rouge.
  it('hook merge lancé après le ff, cwd = <chemin_main>, commit scopé', async () => {
    const b = banc({ hooks: { merge: '[backlog:hook] X-1 : wip → merged\n' } });
    const backlog = { tickets: [{ id: 'X-1', file: 'specs/x-1.md' }] };
    fs.writeFileSync(path.join(b.mainDir, 'backlog.json'), JSON.stringify(backlog));
    expect(await main([], b.deps)).toBe(0);
    expect(b.events.indexOf('hook:merge')).toBeGreaterThan(b.events.indexOf('ff'));
    const h = b.calls.find((c) => c.args[0] === b.backlogTool);
    expect(h.args).toEqual([b.backlogTool, 'hook', 'merge']);
    expect(h.opts.cwd).toBe(b.mainDir);
    expect(b.events).toContain('commit-only:chore(backlog): merge');
  });

  // ⚠️ Mutation : faire d'un hook en échec un arrêt → rouge.
  it('hook merge en échec → séquence poursuivie, 0', async () => {
    const b = banc({ hooks: { merge: '' }, state: { hookStatus: 1 } });
    expect(await main([], b.deps)).toBe(0);
  });

  // ⚠️ Mutation : poser `shipped` sans mode déclaré → rouge.
  it('mode absent → ni ship ni push, confirmation « Lance /deploy »', async () => {
    const b = banc({ hooks: {} });
    expect(await main([], b.deps)).toBe(0);
    expect(b.a('hook:merge')).toBe(true);
    expect(b.a('hook:ship')).toBe(false);
    expect(b.a('push')).toBe(false);
    expect(b.out()).toContain('✓ claude/x intégrée dans main (fast-forward).');
    expect(b.out()).toContain('→ Lance /deploy depuis main pour pousser en production.');
  });

  // ⚠️ Mutation : pousser en mode `none` → rouge.
  it('mode none → ship sans push', async () => {
    const b = banc({ hooks: {}, deployMd: '# x\n\n## Deploy: none\n' });
    expect(await main([], b.deps)).toBe(0);
    expect(b.a('hook:ship')).toBe(true);
    expect(b.a('push')).toBe(false);
    expect(b.out()).toContain('Tickets passés à shipped.');
  });

  // ⚠️ Mutation : pousser avant le ship, ou `push origin main` → rouge.
  it('mode push → ship PUIS `git -C <chemin_main> push origin HEAD:main`', async () => {
    const b = banc({ hooks: {}, deployMd: '## Deploy\n\npush\n' });
    expect(await main([], b.deps)).toBe(0);
    expect(b.events.indexOf('hook:merge')).toBeLessThan(b.events.indexOf('hook:ship'));
    expect(b.events.indexOf('hook:ship')).toBeLessThan(b.events.indexOf('push'));
    const p = b.gitCalls((a) => a[0] === '-C' && a[2] === 'push');
    expect(p[0].args).toEqual(['-C', b.mainDir, 'push', 'origin', 'HEAD:main']);
    expect(b.out()).toContain('poussé sur origin/main');
  });

  // ⚠️ Mutation : rendre 0, ou taire la conduite → rouge.
  it('push refusé → 8, SHA_FINAL présent, la sortie dit que le ff reste valide et nomme le pull --rebase', async () => {
    const b = banc({ deployMd: '## Deploy: push\n', pushToolStatus: 0, state: { pushStatus: 1 } });
    expect(await main([], b.deps)).toBe(8);
    expect(b.out()).toMatch(SHA_FINAL_RE);
    expect(b.out()).toContain('rejected');
    expect(b.out()).toMatch(/reste valide/);
    expect(b.out()).toContain('git pull --rebase origin main');
    expect(b.a('pushTool')).toBe(false);
  });

  // ⚠️ Mutation : propager le code de push.mjs → rouge.
  it('push.mjs en échec → code inchangé (0), lancé après le ff', async () => {
    const b = banc({ pushToolStatus: 1 });
    expect(await main([], b.deps)).toBe(0);
    expect(b.compte('pushTool')).toBe(1);
    expect(b.events.indexOf('pushTool')).toBeGreaterThan(b.events.indexOf('ff'));
  });

  // ⚠️ Mutation : omettre le log final de main → rouge.
  it('exit 0 → `git -C <chemin_main> log --oneline -5`', async () => {
    const b = banc();
    expect(await main([], b.deps)).toBe(0);
    const l = b.gitCalls((a) => a[0] === '-C' && a[2] === 'log');
    expect(l[0].args).toEqual(['-C', b.mainDir, 'log', '--oneline', '-5']);
  });
});

// ---------------------------------------------------------------------------
// SKILL-203 — le verrou `<git-common-dir>/flow-send.lock` autour des étapes 8
// à 11 (specs/skill-203.md, § Portée 2, § Tests S2 à S8).
describe('SKILL-203 — main : verrou autour des étapes 8 à 11', () => {
  const absent = (b) => expect(fs.existsSync(b.cheminVerrou()), `verrou résiduel : ${b.cheminVerrou()}`).toBe(false);

  // ⚠️ Mutation : prendre le verrou après le rebase, le libérer avant le ff,
  // ou ne pas le libérer au retour 0 → rouge.
  it('S2 — chemin nominal : verrou présent au rebase et au ff, absent au retour 0', async () => {
    const b = banc();
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(b.state.verrouAuRebase).toEqual([true]);
    expect(b.state.verrouAuFf).toEqual([true]);
    expect(b.state.sleeps).toEqual([]);
    absent(b);
  });

  // ⚠️ Mutation : libérer seulement sur la sortie réussie (pas de `finally`),
  // ou sortir de la zone avant la libération sur l'un des codes → rouge.
  const RV = ['--reverify', 'test', '--verified-sha', H1];
  const sorties = [
    [
      '3 (cohérence après le rebase)',
      3,
      [],
      {
        coherence: ['a-coherence.test.js'],
        state: { coherenceRuns: [{ code: 0, out: 'ok\n' }, { code: 1, out: 'FAIL\n' }] },
      },
    ],
    ['4 (conflit, regen absent)', 4, [], { state: { rebases: [{ status: 1 }] } }],
    ['5 (ff épuisé)', 5, [], { state: { ffs: [1, 1, 1, 1, 1], ancestors: [1, 1, 1, 1, 1] } }],
    ['6 (ff refusé, autre cause)', 6, [], { state: { ffs: [128], ancestors: [0] } }],
    [
      '7 (re-vérification après le rebase)',
      7,
      RV,
      { state: { rebases: [{ status: 0, head: H2 }], scripts: { test: { code: (s) => (s.head === H2 ? 1 : 0) } } } },
    ],
    ['8 (push refusé)', 8, [], { deployMd: '## Deploy: push\n', pushToolStatus: 0, state: { pushStatus: 1 } }],
  ];
  for (const [nom, code, argv, opts] of sorties) {
    it(`S3 — sortie ${nom} → verrou tenu pendant la zone, absent au retour`, async () => {
      const b = banc(opts);
      expect(await main(argv, b.deps), b.out()).toBe(code);
      expect(b.state.verrouAuRebase[0]).toBe(true);
      absent(b);
    });
  }

  // ⚠️ Mutation : libérer dans un `catch` qui avale, ou ne libérer que sur un
  // `return` → l'exception laisse le verrou → rouge.
  it('S3 — exception inattendue dans la zone → propagée, verrou absent', async () => {
    const b = banc({ state: { ffThrows: true } });
    await expect(main([], b.deps)).rejects.toThrow('panne inattendue du ff');
    expect(b.state.verrouAuFf).toEqual([true]);
    absent(b);
  });

  // ⚠️ Mutation : prendre le verrou avant le préflight, la cohérence ou le
  // commit (ou relever --git-common-dir plus tôt) → rouge.
  const avant = [
    ['2 (usage)', 2, ['--x'], {}],
    ['10 (flow.json absent)', 10, [], { flowMain: null }],
    ['11 (arbre sale sans message)', 11, [], { state: { status: ' M x\n' } }],
    [
      '3 (cohérence avant le rebase)',
      3,
      [],
      { coherence: ['a-coherence.test.js'], state: { coherenceRuns: [{ code: 1, out: 'FAIL\n' }] } },
    ],
    ['9 (npm install)', 9, [], { state: { vitest: false, installStatus: 1 } }],
    [
      '7 (re-vérification d’entrée)',
      7,
      [...RV, '--message', 'fix(X-1): y'],
      { state: { status: ' M x\n', scripts: { test: { code: 1 } } } },
    ],
  ];
  for (const [nom, code, argv, opts] of avant) {
    it(`S4 — sortie ${nom} avant la zone → aucun verrou créé, --git-common-dir non relevé`, async () => {
      const b = banc(opts);
      expect(await main(argv, b.deps), b.out()).toBe(code);
      expect(b.a('common-dir'), b.events.join(', ')).toBe(false);
      expect(fs.readdirSync(b.gitCommun)).toEqual([]);
    });
  }

  // SKILL-280 (D3) : le 12 ne sort plus que derrière un contenu ILLISIBLE, et
  // son message nomme ce cas.
  // ⚠️ Mutation : rebaser malgré l'attente épuisée, retirer le verrou du
  // détenteur, taire le chemin, ou garder l'ancien message (« après 30 min
  // d'attente ») sans nommer le détenteur illisible → rouge.
  it('S5 — détenteur illisible, attente épuisée → 12, ni rebase ni ff ni SHA_FINAL, fichier intact, message « détenteur illisible »', async () => {
    const b = banc({ pasSleep: VERROU_ATTENTE_MAX_MS + 1 });
    const contenu = '{"pid":';
    fs.writeFileSync(b.verrou, contenu);
    fs.utimesSync(b.verrou, new Date(b.state.t), new Date(b.state.t));
    expect(await main([], b.deps), b.out()).toBe(12);
    expect(b.a('rebase')).toBe(false);
    expect(b.a('ff')).toBe(false);
    expect(b.out()).not.toMatch(SHA_FINAL_RE);
    expect(fs.readFileSync(b.verrou, 'utf8')).toBe(contenu);
    expect(b.out()).toContain(b.verrou);
    const ligne = b.err().split('\n').find((l) => l.startsWith('✗ verrou non obtenu'));
    expect(ligne, b.err()).toBeDefined();
    expect(ligne).toContain('détenteur illisible');
    expect(ligne).not.toContain("min d'attente — tenu par");
  });

  // Finding 1 de la gate : derrière une RÉSERVATION illisible, le message
  // nomme ce fichier-là, pas le verrou — que l'opérateur irait retirer à tort,
  // en cassant l'exclusion d'un détenteur vivant. ⚠️ Mutation : message bâti
  // sur le chemin du verrou → rouge.
  it('S5 quater — réservation illisible, attente épuisée → 12, le message nomme la réservation, pas le verrou', async () => {
    const b = banc({ pasSleep: VERROU_ATTENTE_MAX_MS + 1 });
    const resa = fichierReservation(b.verrou);
    fs.writeFileSync(resa, '');
    fs.utimesSync(resa, new Date(b.state.t), new Date(b.state.t));
    expect(await main([], b.deps), b.out()).toBe(12);
    expect(b.a('rebase')).toBe(false);
    expect(fs.readFileSync(resa, 'utf8')).toBe('');
    const ligne = b.err().split('\n').find((l) => l.startsWith('✗ verrou non obtenu'));
    expect(ligne, b.err()).toBeDefined();
    expect(ligne).toContain('réservation de /deploy illisible');
    expect(ligne).toContain(`: ${resa}.`);
    // Le chemin du verrou est un préfixe de celui de la réservation : on le
    // cherche dans la ligne privée de ce dernier.
    expect(ligne.split(resa).join('')).not.toContain(b.verrou);
  });

  // SKILL-280 (D3) : derrière un vivant, l'attente est sans borne — plus de 12.
  // ⚠️ Mutation : rétablir la borne de 30 min derrière un vivant → 12 → rouge.
  it('S5 bis — verrou tenu par un vivant pendant 2 h → pas de 12, intégré à la libération', async () => {
    let b;
    b = banc({
      onSleep: () => {
        if (b.state.t - T_SEND0 >= 7_200_000 && fs.existsSync(b.verrou)) fs.unlinkSync(b.verrou);
      },
    });
    const T_SEND0 = b.state.t;
    fs.writeFileSync(b.verrou, `${JSON.stringify({ pid: 999, branche: '/deploy', ts: b.state.t })}\n`);
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(b.state.t - T_SEND0).toBe(7_200_000);
    // La ligne d'attente nomme le deploy comme détenteur (§ Vérification).
    expect(b.out()).toMatch(/\[flow\] \/send en attente du verrou — tenu par PID 999, branche \/deploy/);
    expect(b.out()).toMatch(/\[flow\] \/send toujours en attente depuis 10 min/);
  });

  // SKILL-280 (D2) : une réservation vivante de `/deploy` passe devant.
  // ⚠️ Mutation : `prendreVerrou` qui ignore la réservation → rebase au premier
  // tour → rouge.
  it('S5 ter — réservation vivante, verrou libre → pas de rebase tant qu’elle tient', async () => {
    let b;
    const rebaseAuSleep = [];
    b = banc({
      onSleep: (n) => {
        rebaseAuSleep.push(b.a('rebase'));
        if (n === 2) fs.unlinkSync(fichierReservation(b.verrou));
      },
    });
    fs.writeFileSync(fichierReservation(b.verrou), `${JSON.stringify({ pid: 888, ts: b.state.t })}\n`);
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(rebaseAuSleep).toEqual([false, false]);
    expect(b.a('rebase')).toBe(true);
  });

  // ⚠️ Mutation : ignorer l'échec du relevé (verrou pris dans un dossier
  // inventé) ou rebaser quand même → rouge.
  it('S6 — rev-parse --git-common-dir en échec → 2, aucun rebase', async () => {
    const b = banc({ state: { commonDirStatus: 128 } });
    expect(await main([], b.deps), b.out()).toBe(2);
    expect(b.a('rebase')).toBe(false);
    expect(b.out()).toMatch(/git-common-dir/);
    expect(fs.readdirSync(b.gitCommun)).toEqual([]);
  });

  // ⚠️ Mutation : résoudre la sortie relative contre le cwd du processus (et
  // non celui du worktree envoyé), ou ne pas la résoudre → rouge.
  it('S7 — --git-common-dir relatif (.git) → verrou créé sous path.resolve(cwd, .git)', async () => {
    const b = banc({ state: { commonDir: '.git' } });
    fs.mkdirSync(path.join(b.wt, '.git'));
    expect(b.cheminVerrou()).toBe(path.join(b.wt, '.git', 'flow-send.lock'));
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(b.state.verrouAuRebase).toEqual([true]);
    const rp = b.gitCalls((a) => a.join(' ') === 'rev-parse --git-common-dir');
    expect(rp).toHaveLength(1);
    expect(rp[0].opts.cwd).toBe(b.wt);
    absent(b);
  });
});

// ---------------------------------------------------------------------------
// SKILL-230 (specs/skill-230.md, § Portée 6) : une seule re-vérification quand
// un rebase va suivre, et plus de workers vitest sous le verrou.
describe('SKILL-230 — main : re-vérification d’entrée sautée quand main a avancé', () => {
  const RV1 = ['--reverify', 'test', '--verified-sha', H1];
  const LIGNE_SAUTEE =
    "[flow] re-vérification d'entrée sautée : main a avancé — la re-vérification d'après le rebase la remplace.";

  // ⚠️ Mutation : ne pas sauter l'entrée sur merge-base 1 (deux suites) → rouge.
  it('merge-base en 1 → aucune re-vérification d’entrée, une seule après le rebase, ligne « sautée » imprimée', async () => {
    const b = banc({ state: { head: H2, entreeAncetre: 1, rebases: [{ status: 0, head: H3 }] } });
    expect(await main(RV1, b.deps), b.out()).toBe(0);
    expect(b.runs()).toEqual([`run:test@${H3}`]);
    expect(b.out()).toContain(LIGNE_SAUTEE);
    const mb = b.gitCalls((a) => a[0] === 'merge-base');
    expect(mb[0].args).toEqual(['merge-base', '--is-ancestor', 'main', 'HEAD']);
    expect(b.events.indexOf('merge-base-entree')).toBeLessThan(b.events.indexOf('rebase'));
  });

  // Mutation-témoin 4 : sauter l'entrée sans condition → rouge (ici, et sur
  // le cas d'erreur ci-dessous).
  for (const [nom, code] of [
    ['merge-base en 0 (main ancêtre)', 0],
    ['merge-base en erreur (128)', 128],
  ]) {
    it(`${nom} → re-vérification d’entrée jouée avant le rebase, pas de ligne « sautée »`, async () => {
      const b = banc({ state: { head: H2, entreeAncetre: code } });
      expect(await main(RV1, b.deps), b.out()).toBe(0);
      expect(b.runs()).toEqual([`run:test@${H2}`]);
      expect(b.events.indexOf(`run:test@${H2}`)).toBeLessThan(b.events.indexOf('rebase'));
      expect(b.out()).not.toContain('sautée');
    });
  }

  // ⚠️ Mutation : relever merge-base sans --reverify (ou quand HEAD est déjà le
  // SHA vérifié) → appel git inutile, ligne « sautée » mensongère → rouge.
  it('HEAD = --verified-sha → ni merge-base d’entrée, ni ligne « sautée »', async () => {
    const b = banc({ state: { entreeAncetre: 1 } });
    expect(await main(RV1, b.deps), b.out()).toBe(0);
    expect(b.events).not.toContain('merge-base-entree');
    expect(b.out()).not.toContain('sautée');
  });
});

describe('SKILL-230 — main : VITEST_MAX_WORKERS sous le verrou', () => {
  const RV1 = ['--reverify', 'test', '--verified-sha', H1];
  const appelsRun = (b) => b.calls.filter((c) => (c.cmd === 'npm' && c.args[0] === 'run') || /^npm run /.test(c.cmd));

  // ⚠️ Mutation : changer la constante → rouge.
  it('WORKERS_PLAFOND_HOTE vaut 4', () => {
    expect(WORKERS_PLAFOND_HOTE).toBe(4);
  });

  // Mutation-témoin 5 : passer `env` aussi à la re-vérification d'entrée →
  // rouge ; ne pas le passer après le rebase → rouge.
  it('16 fils → VITEST_MAX_WORKERS=8 après le rebase, absent de la re-vérification d’entrée', async () => {
    const b = banc({ state: { head: H2, fils: 16, env: { PATH: '/bin' }, rebases: [{ status: 0, head: H3 }] } });
    expect(await main(RV1, b.deps), b.out()).toBe(0);
    const [entree, apres] = appelsRun(b);
    expect(b.runs()).toEqual([`run:test@${H2}`, `run:test@${H3}`]);
    expect(entree.opts.env).toBeUndefined();
    expect(apres.opts.env).toEqual({ PATH: '/bin', VITEST_MAX_WORKERS: '8' });
    expect(b.out()).toContain('[flow] re-vérification sous verrou : VITEST_MAX_WORKERS=8');
  });

  // ⚠️ Mutation : poser la variable sans comparer au plafond de l'hôte (ce qui
  // baisserait le parallélisme sous 4) → rouge.
  it('8 fils (n = 4, pas au-dessus du plafond) → variable non posée', async () => {
    const b = banc({ state: { head: H2, entreeAncetre: 1, fils: 8, rebases: [{ status: 0, head: H3 }] } });
    expect(await main(RV1, b.deps), b.out()).toBe(0);
    const [apres] = appelsRun(b);
    expect(apres.opts.env).toBeUndefined();
    expect(b.out()).not.toContain('VITEST_MAX_WORKERS');
  });

  // ⚠️ Mutation : écraser la valeur de l'utilisateur → rouge.
  it('VITEST_MAX_WORKERS déjà défini → non écrasé, pas de ligne', async () => {
    const b = banc({
      state: { head: H2, entreeAncetre: 1, fils: 32, env: { VITEST_MAX_WORKERS: '3' }, rebases: [{ status: 0, head: H3 }] },
    });
    expect(await main(RV1, b.deps), b.out()).toBe(0);
    const [apres] = appelsRun(b);
    expect(apres.opts.env?.VITEST_MAX_WORKERS ?? '3').toBe('3');
    expect(b.out()).not.toContain('re-vérification sous verrou');
  });
});

// ---------------------------------------------------------------------------
// SKILL-278 (specs/skill-278.md, D4, § Portée 4) — mode suite unique : quand le
// `flow.json` du checkout principal porte `verifyCible`, la re-vérification
// d'entrée est toujours sautée, et la première sous verrou toujours jouée,
// liste complète, sans `--changed`. Les tours suivants gardent la règle
// « rejouée seulement si HEAD a changé ».
describe('SKILL-278 — main : mode suite unique (`verifyCible`)', () => {
  const FLOW_SU = JSON.stringify({ send: true, verify: ['typecheck', 'test'], verifyCible: 'test' });
  const RV = ['--reverify', 'typecheck', '--reverify', 'test', '--verified-sha', H1];
  const LIGNE_ENTREE_SAUTEE = "[flow] re-vérification d'entrée sautée : mode suite unique (verifyCible)";

  // Un banc dont chaque re-vérification relève la présence du verrou.
  const bancSU = (opts = {}) => {
    const vus = [];
    let b;
    const temoin = { code: () => (vus.push(fs.existsSync(b.cheminVerrou())), 0) };
    b = banc({
      flowMain: FLOW_SU,
      ...opts,
      state: { scripts: { typecheck: temoin, test: temoin }, ...opts.state },
    });
    return { b, vus };
  };

  // Le cas que ce ticket ferme : `--verified-sha` = HEAD, rebase sans effet —
  // hors mode, AUCUNE suite ne tourne (le SHA vérifié l'a été par une suite
  // complète). En mode suite unique, `VERIFIED` atteste une suite ciblée.
  // ⚠️ Mutation-témoin (§ Tests) : retirer le forçage de la première
  // re-vérification sous verrou → zéro suite jouée → rouge.
  it('HEAD = --verified-sha, rebase sans effet → entrée sautée, UNE suite sous verrou, liste complète, sans --changed', async () => {
    const { b, vus } = bancSU();
    expect(await main(RV, b.deps), b.out()).toBe(0);
    expect(b.runs()).toEqual([`run:typecheck@${H1}`, `run:test@${H1}`]);
    expect(vus).toEqual([true, true]);
    expect(b.events.indexOf(`run:typecheck@${H1}`)).toBeGreaterThan(b.events.indexOf('rebase'));
    expect(b.events.indexOf(`run:test@${H1}`)).toBeLessThan(b.events.indexOf('ff'));
    expect(b.out()).toContain(LIGNE_ENTREE_SAUTEE);
    // Ni le constat d'entrée de SKILL-230 : l'entrée est sautée sans condition.
    expect(b.events).not.toContain('merge-base-entree');
  });

  // ⚠️ Mutation : laisser jouer la re-vérification d'entrée quand main a
  // avancé (deux suites) → rouge.
  it('main a avancé (rebase qui change HEAD) → une seule suite, sous verrou, sur le SHA rebasé', async () => {
    const { b, vus } = bancSU({ state: { entreeAncetre: 1, rebases: [{ status: 0, head: H2 }] } });
    expect(await main(RV, b.deps), b.out()).toBe(0);
    expect(b.runs()).toEqual([`run:typecheck@${H2}`, `run:test@${H2}`]);
    expect(vus).toEqual([true, true]);
  });

  // HEAD ≠ --verified-sha et main n'a pas avancé : hors mode, l'entrée se joue
  // (SKILL-230) ; en mode, elle est sautée quand même.
  // ⚠️ Mutation : ne sauter l'entrée que sur merge-base en 1 → rouge.
  it('HEAD ≠ --verified-sha, main ancêtre → entrée sautée quand même, une seule suite sous verrou', async () => {
    const { b, vus } = bancSU({ state: { head: H2 } });
    expect(await main(RV, b.deps), b.out()).toBe(0);
    expect(b.runs()).toEqual([`run:typecheck@${H2}`, `run:test@${H2}`]);
    expect(vus).toEqual([true, true]);
    expect(b.out()).toContain(LIGNE_ENTREE_SAUTEE);
  });

  // Les tours suivants gardent la règle actuelle.
  // ⚠️ Mutation : ne re-vérifier qu'au premier tour → rouge.
  it('ff refusé, second tour avec HEAD changé → rejouée', async () => {
    const { b } = bancSU({ state: { rebases: [{ status: 0 }, { status: 0, head: H2 }], ffs: [1, 0], ancestors: [1] } });
    expect(await main(RV, b.deps), b.out()).toBe(0);
    expect(b.runs()).toEqual([`run:typecheck@${H1}`, `run:test@${H1}`, `run:typecheck@${H2}`, `run:test@${H2}`]);
  });

  // ⚠️ Mutation : forcer la re-vérification à CHAQUE tour → rouge.
  it('ff refusé, second tour avec HEAD inchangé → non rejouée', async () => {
    const { b } = bancSU({ state: { rebases: [{ status: 0 }, { status: 0 }], ffs: [1, 0], ancestors: [1] } });
    expect(await main(RV, b.deps), b.out()).toBe(0);
    expect(b.runs()).toEqual([`run:typecheck@${H1}`, `run:test@${H1}`]);
  });

  // Un `/send` lancé à la main (ticket arrêté puis intégré hors cycle) joue lui
  // aussi la suite complète : la liste `verify` de la config.
  // ⚠️ Mutation : ne re-vérifier que sur `--reverify` → aucune suite → rouge.
  it('sans --reverify → la liste `verify` de la config est jouée sous verrou', async () => {
    const { b, vus } = bancSU();
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(b.runs()).toEqual([`run:typecheck@${H1}`, `run:test@${H1}`]);
    expect(vus).toEqual([true, true]);
  });

  // `--reverify` donné l'emporte sur la liste de la config.
  // ⚠️ Mutation : ignorer `--reverify` en mode suite unique → rouge.
  it('--reverify donné → c’est sa liste qui est jouée', async () => {
    const { b } = bancSU();
    expect(await main(['--reverify', 'test', '--verified-sha', H1], b.deps), b.out()).toBe(0);
    expect(b.runs()).toEqual([`run:test@${H1}`]);
  });

  // La liste de la config est contrôlée comme `--reverify` : un script absent du
  // package.json du worktree arrête AVANT toute mutation.
  // ⚠️ Mutation : ne pas contrôler la liste par défaut → rebase puis exit 7 → rouge.
  it('sans --reverify, script de `verify` absent du package.json → 2, rien muté', async () => {
    const { b } = bancSU({ pkgScripts: { test: 'vitest run' } });
    expect(await main([], b.deps), b.out()).toBe(2);
    expect(b.out()).toContain('typecheck');
    rienMute(b);
  });

  // SKILL-230 : `VITEST_MAX_WORKERS` sous le verrou vaut aussi pour la liste
  // par défaut. ⚠️ Mutation : conditionner l'environnement à `--reverify` seul → rouge.
  it('sans --reverify, 16 fils → VITEST_MAX_WORKERS=8 sur la suite sous verrou', async () => {
    const { b } = bancSU({ state: { fils: 16, env: { PATH: '/bin' } } });
    expect(await main([], b.deps), b.out()).toBe(0);
    const run = b.calls.filter((c) => c.cmd === 'npm' && c.args[0] === 'run');
    expect(run.length).toBe(2);
    for (const c of run) expect(c.opts.env).toEqual({ PATH: '/bin', VITEST_MAX_WORKERS: '8' });
  });

  // Hors mode, sans `--reverify` : toujours aucune suite (non-régression,
  // doublée ici sur une config qui porte `verify` sans `verifyCible`).
  // ⚠️ Mutation : jouer la liste `verify` par défaut hors mode → rouge.
  it('`verify` sans `verifyCible`, sans --reverify → aucune re-vérification', async () => {
    const b = banc({ flowMain: JSON.stringify({ send: true, verify: ['typecheck', 'test'] }) });
    expect(await main([], b.deps), b.out()).toBe(0);
    expect(b.runs()).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// SKILL-279 (specs/skill-279.md, § Portée 4) — câblage : `send.mjs` passe
// `rejeu` (base `main`) à la SEULE re-vérification sous verrou. Le mécanisme
// lui-même est joué par `flow-steps-coherence`.
describe('SKILL-279 — main : rejeu ciblé de la re-vérification sous verrou', () => {
  const ROUGE = '__tests__/a.test.js';
  const LOG = ` FAIL  ${ROUGE} > un cas instable\n Test Files  1 failed | 9 passed (10)\n`;
  const RV1 = ['--reverify', 'test', '--verified-sha', H1];
  const instable = (rejeuCode = 0) => ({ test: { code: 1, out: LOG, rejeu: { code: rejeuCode, out: 'rejeu\n' } } });

  // ⚠️ Mutation : ne pas passer `rejeu` sous verrou, ou une autre base → rouge.
  it('sous verrou, 1 fichier rouge hors du diff, rejeu vert → intégré, diff contre `main`', async () => {
    const b = banc({ state: { head: H2, entreeAncetre: 1, rebases: [{ status: 0, head: H3 }], diffNoms: 'lib/x.ts\n', scripts: instable() } });
    expect(await main(RV1, b.deps), b.out()).toBe(0);
    expect(b.events).toContain('diff-noms:main HEAD');
    expect(b.events).toContain(`rejeu:test -- ${ROUGE}@${H3}`);
    expect(b.a('ff')).toBe(true);
    expect(b.out()).toContain(`[flow] ⚠ rejeu ciblé VERT : ${ROUGE}`);
    // Le journal, sous le répertoire git commun simulé.
    expect(fs.readFileSync(path.join(b.gitCommun, 'flow-instables.jsonl'), 'utf8')).toContain('"outil":"send"');
  });

  it('sous verrou, rejeu rouge → 7, pas de fast-forward', async () => {
    const b = banc({ state: { head: H2, entreeAncetre: 1, rebases: [{ status: 0, head: H3 }], scripts: instable(1) } });
    expect(await main(RV1, b.deps), b.out()).toBe(7);
    expect(b.a('ff')).toBe(false);
  });

  // ⚠️ Mutation : passer `rejeu` aussi à la re-vérification d'entrée → rouge.
  it('re-vérification d’entrée rouge → 7, aucun rejeu, aucun diff', async () => {
    const b = banc({ state: { head: H2, entreeAncetre: 0, scripts: instable() } });
    expect(await main(RV1, b.deps), b.out()).toBe(7);
    expect(b.events.some((e) => e.startsWith('rejeu:'))).toBe(false);
    expect(b.events.some((e) => e.startsWith('diff-noms:'))).toBe(false);
    expect(b.a('rebase')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// SKILL-233 : l'Étape 4.6 de commands/send.md (pipeline en prose) est
// supprimée ; la parité se tient désormais avec le parseur de l'Étape 0.1 de
// commands/deploy.md, dont `readDeployMode` reprend la grammaire.
describe('SKILL-184 — readDeployMode : parité avec le parseur de l’Étape 0.1 de commands/deploy.md', () => {
  // Le programme `node -e "…"` extrait TEL QUEL du bloc de l'Étape 0.1, puis
  // dé-échappé comme bash le fait d'une chaîne entre guillemets doubles.
  function programmeDeDeploy() {
    const raw = readNormalized(REPO_ROOT, 'commands/deploy.md');
    const bloc = bashBlockContaining(raw, `node -e "const fs=require('fs');let v=''`);
    expect(bloc, 'bloc de lecture du mode introuvable dans deploy.md').not.toBeNull();
    const m = /node -e "((?:[^"\\]|\\.)*)"/.exec(bloc);
    expect(m, 'programme node -e introuvable').not.toBeNull();
    return m[1].replace(/\\(["\\$`])/g, '$1');
  }

  const corpus = [
    ['absent', null],
    ['## Deploy: push', '# Projet\n\n## Deploy: push\n'],
    ['CRLF, valeur en dessous', '# Projet\r\n\r\n## Deploy\r\n\r\npush\r\n'],
    ['valeur en dessous', '## Deploy\n\nnone\n'],
    ['## Deployment notes puis ## Deploy', '## Deployment notes\nfoo\n\n## Deploy\nnone\n'],
    ['## Deployment notes seul', '## Deployment notes\npush\n'],
    ['section vide suivie d’un titre', '## Deploy\n## Autre\npush\n'],
    ['majuscules et blancs', '## Deploy:   PUSH  \n'],
    ['titre sans valeur', '## Deploy\n'],
  ];

  // ⚠️ Mutation : changer la grammaire d'un seul côté (ex. retirer `\b`, ou le
  // traitement CRLF de readDeployMode) → rouge.
  for (const [nom, contenu] of corpus) {
    it(`${nom} → même valeur des deux côtés`, () => {
      const dir = tmp('skill184-mode-');
      if (contenu !== null) {
        fs.mkdirSync(path.join(dir, '.claude'));
        fs.writeFileSync(path.join(dir, '.claude', 'deploy.md'), contenu);
      }
      const r = realSpawnSync(process.execPath, ['-e', programmeDeDeploy()], { cwd: dir, encoding: 'utf8' });
      expect(r.status, r.stderr).toBe(0);
      const viaDeploy = r.stdout.replace(/\r?\n$/, '');
      expect(readDeployMode(dir)).toBe(viaDeploy);
    });
  }

  // Ancrage du corpus : il exerce bien les trois valeurs. ⚠️ Mutation : un
  // readDeployMode qui rend toujours '' passerait la parité si le parseur
  // extrait était lui aussi cassé — ces valeurs fixes l'interdisent.
  it('valeurs attendues sur trois cas témoins', () => {
    const ecrire = (c) => {
      const dir = tmp('skill184-mode-');
      fs.mkdirSync(path.join(dir, '.claude'));
      fs.writeFileSync(path.join(dir, '.claude', 'deploy.md'), c);
      return dir;
    };
    expect(readDeployMode(ecrire('## Deploy: push\n'))).toBe('push');
    expect(readDeployMode(ecrire('# P\r\n\r\n## Deploy\r\n\r\nNone\r\n'))).toBe('none');
    expect(readDeployMode(ecrire('## Deployment notes\npush\n'))).toBe('');
    expect(readDeployMode(tmp('skill184-mode-'))).toBe('');
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-184 — bout-en-bout réel (dépôt git temporaire + worktree)', () => {
  function git(cwd, ...args) {
    const r = realSpawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.invalid', ...args], {
      cwd,
      encoding: 'utf8',
    });
    if (r.status !== 0) throw new Error(`git ${args.join(' ')} : ${r.stderr}`);
    return r.stdout.trim();
  }

  // SKILL-233 (D4) : `{ pkg: false }` → dépôt sans package.json ni node_modules.
  function monter({ pkg = true } = {}) {
    const base = tmp('skill184-e2e-');
    const repo = path.join(base, 'repo');
    const wt = path.join(base, 'wt');
    const logsBase = path.join(base, 'logs');
    fs.mkdirSync(logsBase);
    git(base, 'init', '-q', '-b', 'main', repo);
    // Identité locale : le rebase du script crée des commits.
    git(repo, 'config', 'user.name', 't');
    git(repo, 'config', 'user.email', 't@t.invalid');
    git(repo, 'config', 'core.autocrlf', 'false');
    if (pkg) {
      fs.writeFileSync(
        path.join(repo, 'package.json'),
        JSON.stringify({ name: 'skill184-e2e', private: true, scripts: { un: 'node -e "console.log(1)"' } }, null, 2)
      );
    }
    fs.writeFileSync(path.join(repo, '.gitignore'), 'node_modules/\n');
    fs.mkdirSync(path.join(repo, '.claude'));
    fs.writeFileSync(path.join(repo, '.claude', 'flow.json'), JSON.stringify({ send: true }));
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'init');
    git(repo, 'worktree', 'add', '-q', '-b', 'claude/e2e-01', wt);
    fs.writeFileSync(path.join(wt, 'a.txt'), 'a\n');
    git(wt, 'add', '-A');
    git(wt, 'commit', '-q', '-m', 'feat(E2E-01): a');
    // `main` avance après le fork : le rebase réécrit la branche.
    fs.writeFileSync(path.join(repo, 'b.txt'), 'b\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'main avance');
    // vitest « résolvable » depuis le worktree, sans installation (gitignoré).
    if (pkg) {
      fs.mkdirSync(path.join(wt, 'node_modules', 'vitest'), { recursive: true });
      fs.writeFileSync(path.join(wt, 'node_modules', 'vitest', 'package.json'), '{ "name": "vitest", "version": "0.0.0" }');
    }
    let out = '';
    const deps = {
      cwd: wt,
      tmpdir: logsBase,
      backlogTool: path.join(base, 'absent', 'backlog.mjs'),
      pushTool: path.join(base, 'absent', 'push.mjs'),
      regenTool: path.join(base, 'absent', 'regen-generated.mjs'),
      stdout: (s) => {
        out += s;
      },
      stderr: (s) => {
        out += s;
      },
    };
    return { base, repo, wt, logsBase, deps, out: () => out };
  }

  // ⚠️ Mutation : ne pas fast-forwarder main, ou SHA_FINAL relevé avant le
  // rebase → rouge.
  it('arbre propre → main fast-forwardé sur la branche rebasée, SHA_FINAL = main', async () => {
    const e = monter();
    const avant = git(e.wt, 'rev-parse', 'HEAD');
    expect(await main([], e.deps), e.out()).toBe(0);
    const pointe = git(e.repo, 'rev-parse', 'main');
    expect(pointe).toBe(git(e.wt, 'rev-parse', 'HEAD'));
    expect(pointe).not.toBe(avant);
    expect(e.out().match(SHA_FINAL_RE)?.[1]).toBe(pointe);
    const sujets = git(e.repo, 'log', '--format=%s', 'main');
    expect(sujets.split('\n').slice(0, 3)).toEqual(['feat(E2E-01): a', 'main avance', 'init']);
    // SKILL-203 (S8). ⚠️ Mutation : ne pas libérer le verrou au retour 0 → rouge.
    expect(fs.existsSync(path.join(e.repo, '.git', 'flow-send.lock'))).toBe(false);
  }, 120000);

  // ⚠️ Mutation : ne pas re-vérifier le SHA rebasé, ou commit non verbatim → rouge.
  it('arbre sale + --message + --reverify → commit verbatim, re-vérification réelle, main fast-forwardé', async () => {
    const e = monter();
    const verifie = git(e.wt, 'rev-parse', 'HEAD');
    fs.writeFileSync(path.join(e.wt, 'c.txt'), 'c\n');
    const msg = "fix(E2E-01): l'outil `c`";
    expect(await main(['--message', msg, '--reverify', 'un', '--verified-sha', verifie], e.deps), e.out()).toBe(0);
    expect(git(e.repo, 'log', '-1', '--format=%s', 'main')).toBe(msg);
    expect(git(e.repo, 'rev-parse', 'main')).toBe(git(e.wt, 'rev-parse', 'HEAD'));
    expect(e.out()).toContain('▶ un');
    expect(e.out()).toMatch(/✓ un \(/);
    expect(git(e.wt, 'status', '--porcelain')).toBe('');
  }, 120000);

  // SKILL-233 (D4). ⚠️ Mutation : rétablir l'appel inconditionnel à
  // `npm install` → vitest introuvable, install hors package.json → rouge.
  it('dépôt sans package.json → ni npm install ni cohérence, main fast-forwardé, 0', async () => {
    const e = monter({ pkg: false });
    expect(await main([], e.deps), e.out()).toBe(0);
    expect(git(e.repo, 'rev-parse', 'main')).toBe(git(e.wt, 'rev-parse', 'HEAD'));
    expect(e.out()).not.toMatch(/npm install\.|vitest introuvable/);
    expect(e.out()).toMatch(/package\.json/);
    expect(fs.existsSync(path.join(e.wt, 'node_modules'))).toBe(false);
  }, 120000);
});

// ---------------------------------------------------------------------------
// Garde d'exécution directe : un lancement par `node <chemin>` joue `main`,
// y compris derrière un lien de répertoire. Lancé avec `--x` : exit 2, rien
// muté (refus d'usage avant tout appel git).
describe('SKILL-184 — exécution directe', () => {
  const SCRIPT = path.join(REPO_ROOT, 'tools', 'flow', 'send.mjs');
  const lancer = (chemin) => realSpawnSync(process.execPath, [chemin, '--x'], { encoding: 'utf8', cwd: os.tmpdir() });

  // ⚠️ Mutation : retirer l'appel de `main` sous la garde → exit 0 → rouge.
  it('chemin réel → main joué (exit 2, argument refusé)', () => {
    const r = lancer(SCRIPT);
    expect(r.status, r.stderr).toBe(2);
    expect(r.stderr).toContain('--x');
  });

  // ⚠️ Mutation : comparer `process.argv[1]` sans résoudre les liens → exit 0 → rouge.
  it('chemin via une jonction / un lien de répertoire → main joué (exit 2)', () => {
    const holder = tmp('skill184-lien-');
    const lien = path.join(holder, 'flow');
    fs.symlinkSync(path.join(REPO_ROOT, 'tools', 'flow'), lien, 'junction');
    try {
      const r = lancer(path.join(lien, 'send.mjs'));
      expect(r.status, r.stderr).toBe(2);
    } finally {
      fs.unlinkSync(lien);
    }
    expect(fs.existsSync(SCRIPT)).toBe(true);
  });
});
