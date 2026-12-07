// SKILL-185 — la vérification déclarée, jouée par l'orchestrateur
// (`tools/flow/verify.mjs`, specs/skill-185.md, § Portée 2 et § Tests).
//
// Nommé d'après son SUJET : la séquence usage → config (lue dans
// `--config-root`) → `package.json` et scripts → environnement → relevés →
// vérifications → relevés, et ses codes de sortie. `main` est joué à deps
// INJECTÉES (lancement de processus, plateforme, dossier temporaire, sortie)
// sur des dossiers réels écrits en temporaire ; la résolution de dépendance est
// la VRAIE (le critère du préflight de `send.md` est ce qu'on garde), sur des
// `node_modules` factices écrits par le test. Un bout-en-bout réel termine, sur
// un dépôt git temporaire et deux scripts `node -e`.
//
// ⚠️ Convention D3 : chaque assertion porte en commentaire la MUTATION qui doit
// la faire rougir.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync as realSpawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, afterEach } from 'vitest';
import { EXIT_CODES, main } from '../tools/flow/verify.mjs';
// Espaces de noms (findings 4 et 5 de la gate) : un export manquant rougit SON
// test, sans faire tomber le fichier entier au chargement.
import * as proc from '../tools/flow/proc.mjs';
import * as config from '../tools/flow/config.mjs';
import * as verifyNs from '../tools/flow/verify.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(REPO_ROOT, 'tools', 'flow', 'verify.mjs');
// Un nom qu'aucun `node_modules` ne porte, d'où que parte la résolution.
const INTROUVABLE = 'skill185-dependance-introuvable-x9q';

const dossiers = [];
function tmp(prefixe) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefixe));
  dossiers.push(d);
  return d;
}
afterEach(() => {
  while (dossiers.length) fs.rmSync(dossiers.pop(), { recursive: true, force: true });
});

function ecrire(fichier, contenu) {
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  fs.writeFileSync(fichier, contenu);
}

/** Un paquet factice `<dir>/node_modules/<nom>`, `exports` optionnel. */
function paquet(dir, nom, extra = {}) {
  ecrire(path.join(dir, 'node_modules', nom, 'package.json'), JSON.stringify({ name: nom, version: '1.0.0', ...extra }));
  ecrire(path.join(dir, 'node_modules', nom, 'index.js'), 'module.exports = 1;\n');
}

// ---------------------------------------------------------------------------
// Banc d'essai : dossiers réels, processus simulés.
// ---------------------------------------------------------------------------

/**
 * `opts.scripts` : { nom: { code, out, effet } } — `out` est écrit dans le log de
 * l'étape (fd de stdout), `effet(state)` simule ce que la vérification fait au
 * dépôt (HEAD déplacé, arbre réécrit).
 * `opts.flow` : contenu du `flow.json` de `--config-root` (`null` : absent).
 * `opts.wtFlow` : contenu d'un `flow.json` dans `--cwd` (absent par défaut).
 * `opts.pkg` : contenu du `package.json` de `--cwd` (`null` : absent).
 * `opts.wt` : dossier `--cwd` imposé (worktree imbriqué).
 */
function banc(opts = {}) {
  const root = tmp('skill185-config-');
  const wt = opts.wt ?? tmp('skill185-wt-');
  const logsBase = tmp('skill185-logs-');
  const scripts = opts.scripts ?? { a: {} };
  const flow = opts.flow === undefined ? JSON.stringify({ verify: Object.keys(scripts) }) : opts.flow;
  if (flow !== null) ecrire(path.join(root, '.claude', 'flow.json'), flow);
  if (opts.wtFlow !== undefined) ecrire(path.join(wt, '.claude', 'flow.json'), opts.wtFlow);
  const pkgScripts = opts.pkgScripts ?? Object.fromEntries(Object.keys(scripts).map((n) => [n, 'x']));
  const pkg = opts.pkg === undefined ? JSON.stringify({ scripts: pkgScripts, ...(opts.pkgExtra ?? {}) }) : opts.pkg;
  if (pkg !== null) ecrire(path.join(wt, 'package.json'), pkg);

  const state = {
    head: 'aaaa111',
    headStatus: 0,
    status: '',
    untracked: '',
    statusFails: false,
    // SKILL-278 : réponse de `git merge-base main HEAD`.
    mergeBase: 'b'.repeat(40),
    mergeBaseStatus: 0,
    mergeBaseOut: undefined,
    ...opts.state,
  };
  const calls = [];
  let out = '';
  let outStdout = '';

  function spawnSync(cmd, a, b) {
    const args = Array.isArray(a) ? a : [];
    const o = (Array.isArray(a) ? b : a) ?? {};
    calls.push({ cmd, args, opts: o });
    const ok = (stdout = '') => ({ status: 0, stdout, stderr: '' });
    if (cmd === 'git') {
      const j = args.join(' ');
      if (j === 'rev-parse HEAD') {
        return state.headStatus === 0
          ? ok(`${state.head}\n`)
          : { status: state.headStatus, stdout: '', stderr: 'fatal: not a git repository\n' };
      }
      if (args.includes('status')) {
        if (state.statusFails) return { status: 128, stdout: '', stderr: 'fatal: index illisible\n' };
        // `state.untracked` simule `status.showUntrackedFiles=no` : les fichiers
        // non suivis ne sortent QUE si le mode est forcé sur la ligne de commande.
        const force = args.some((x) => /^(--untracked-files=(normal|all)|-u(normal|all)?)$/.test(x));
        return ok(state.status + (force ? state.untracked : ''));
      }
      // SKILL-278 : la base de la suite ciblée (mode `verifyCible`).
      if (j === 'merge-base main HEAD') {
        return state.mergeBaseStatus === 0
          ? ok(state.mergeBaseOut ?? `${state.mergeBase}\n`)
          : { status: state.mergeBaseStatus, stdout: '', stderr: 'fatal: Not a valid object name main\n' };
      }
      throw new Error(`git inattendu : ${j}`);
    }
    let nom = null;
    if (cmd === 'npm' && args[0] === 'run') nom = args[1];
    else if (/^npm run /.test(cmd)) nom = cmd.slice('npm run '.length);
    if (nom !== null) {
      const s = scripts[nom] ?? {};
      const fd = o.stdio?.[1];
      if (typeof fd === 'number') fs.writeSync(fd, s.out ?? `sortie de ${nom}\n`);
      if (s.effet) s.effet(state);
      return { status: s.code ?? 0, stdout: null, stderr: null };
    }
    throw new Error(`processus inattendu : ${cmd} ${args.join(' ')}`);
  }

  const deps = {
    spawnSync,
    platform: opts.platform ?? 'linux',
    tmpdir: logsBase,
    stdout: (s) => {
      out += s;
      outStdout += s;
    },
    stderr: (s) => {
      out += s;
    },
  };
  return {
    deps,
    calls,
    state,
    root,
    wt,
    logsBase,
    argv: ['--config-root', root, '--cwd', wt],
    out: () => out,
    stdout: () => outStdout,
    npmCalls: () => calls.filter((c) => c.cmd === 'npm' || /^npm run /.test(c.cmd)),
    npmNoms: () =>
      calls
        .filter((c) => c.cmd === 'npm' || /^npm run /.test(c.cmd))
        .map((c) => (c.cmd === 'npm' ? c.args[1] : c.cmd.slice('npm run '.length))),
    gitCalls: () => calls.filter((c) => c.cmd === 'git'),
  };
}

const lignesVerified = (s) => s.split(/\r?\n/).filter((l) => /^VERIFIED\b/.test(l));

// ---------------------------------------------------------------------------
describe('SKILL-185 — EXIT_CODES', () => {
  // ⚠️ Mutation : ajouter, retirer ou renuméroter un code → rouge.
  it('vaut exactement la table du § 2', () => {
    expect(EXIT_CODES).toEqual({
      0: 'vert',
      2: 'usage, config ou script absent',
      3: 'rouge',
      6: 'HEAD déplacé',
      7: 'arbre sale ou réécrit',
      9: 'environnement',
      10: 'pas de `verify`',
    });
  });

  // ⚠️ Mutation : rendre la table modifiable → rouge.
  it('est figée', () => {
    expect(Object.isFrozen(EXIT_CODES)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-185 — main : usage', () => {
  const refus = [
    ['aucun argument', () => []],
    ['--config-root seul', (b) => ['--config-root', b.root]],
    ['--cwd seul', (b) => ['--cwd', b.wt]],
    ['argument inconnu', (b) => [...b.argv, '--x']],
    ['argument inconnu seul', () => ['--x']],
    ['positionnel superflu', (b) => [...b.argv, 'test']],
    ['drapeau valué sans valeur', (b) => ['--config-root', b.root, '--cwd']],
    ['valeur vide', (b) => ['--config-root', '', '--cwd', b.wt]],
    ['valeur qui est un autre drapeau', (b) => ['--config-root', '--cwd', b.wt]],
    ['drapeau répété', (b) => [...b.argv, '--cwd', b.wt]],
  ];
  for (const [nom, args] of refus) {
    // ⚠️ Mutation : inventer une valeur par défaut (cwd courant), avaler un
    // token, ou jouer quoi que ce soit avant le refus → rouge.
    it(`${nom} → 2, rien joué`, async () => {
      const b = banc();
      expect(await main(args(b), b.deps), b.out()).toBe(2);
      expect(b.calls).toEqual([]);
      expect(lignesVerified(b.out())).toEqual([]);
    });
  }
});

// ---------------------------------------------------------------------------
describe('SKILL-185 — main : config lue dans --config-root', () => {
  // ⚠️ Mutation : traiter un flow.json absent comme une erreur → rouge.
  it('flow.json absent du --config-root → 10, rien joué', async () => {
    const b = banc({ flow: null });
    expect(await main(b.argv, b.deps), b.out()).toBe(10);
    expect(b.calls).toEqual([]);
  });

  // ⚠️ Mutation : rendre `0` (vert sans rien jouer) sur une config sans `verify` → rouge.
  it('flow.json sans `verify` → 10, rien joué', async () => {
    const b = banc({ flow: '{ "send": true, "deploy": ["a"] }' });
    expect(await main(b.argv, b.deps), b.out()).toBe(10);
    expect(b.calls).toEqual([]);
  });

  // L'ordre des étapes : la config d'abord. `claude-config` n'a pas de flow.json
  // mais a un package.json ; un --cwd sans package.json reste un 10.
  // ⚠️ Mutation : contrôler package.json avant la config → 2 → rouge.
  it('flow.json absent ET package.json absent → 10', async () => {
    const b = banc({ flow: null, pkg: null });
    expect(await main(b.argv, b.deps), b.out()).toBe(10);
  });

  // ⚠️ Mutation : laisser FlowConfigError sortir en exception, ou la lire en 10 → rouge.
  for (const [nom, contenu] of [
    ['JSON invalide', '{ "verify": ['],
    ['clé inconnue', '{ "verifie": ["a"] }'],
    ['verify vide', '{ "verify": [] }'],
  ]) {
    it(`flow.json invalide (${nom}) → 2, rien joué`, async () => {
      const b = banc({ flow: contenu });
      expect(await main(b.argv, b.deps), b.out()).toBe(2);
      expect(b.calls).toEqual([]);
      expect(b.out()).toContain('flow.json');
    });
  }

  // Un commit ne choisit pas la vérification qui le juge.
  // ⚠️ Mutation : lire `flow.json` dans --cwd → `b` joué au lieu de `a` → rouge.
  it('liste lue dans --config-root même quand --cwd porte un flow.json différent', async () => {
    const b = banc({
      scripts: { a: {}, b: {} },
      flow: JSON.stringify({ verify: ['a'] }),
      wtFlow: JSON.stringify({ verify: ['b'] }),
    });
    expect(await main(b.argv, b.deps), b.out()).toBe(0);
    expect(b.npmNoms()).toEqual(['a']);
  });

  // ⚠️ Mutation : se rabattre sur le flow.json de --cwd quand --config-root n'en a pas → rouge.
  it('--config-root sans flow.json, --cwd avec → 10, rien joué', async () => {
    const b = banc({ flow: null, wtFlow: JSON.stringify({ verify: ['a'] }) });
    expect(await main(b.argv, b.deps), b.out()).toBe(10);
    expect(b.calls).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-185 — main : package.json et scripts du --cwd', () => {
  // ⚠️ Mutation : sauter le contrôle, ou laisser l'exception sortir → rouge.
  it('package.json absent du --cwd → 2, rien joué', async () => {
    const b = banc({ pkg: null });
    expect(await main(b.argv, b.deps), b.out()).toBe(2);
    expect(b.calls).toEqual([]);
    expect(b.out()).toContain('package.json');
  });

  // ⚠️ Mutation : avaler le JSON invalide → rouge.
  it('package.json illisible (JSON invalide) → 2, rien joué', async () => {
    const b = banc({ pkg: '{ "scripts": ' });
    expect(await main(b.argv, b.deps), b.out()).toBe(2);
    expect(b.calls).toEqual([]);
  });

  // ⚠️ Mutation : jouer les scripts présents et ignorer l'absent → rouge.
  it('script absent → 2, nommé, rien joué', async () => {
    const b = banc({ scripts: { a: {}, lint: {} }, pkgScripts: { a: 'x' } });
    expect(await main(b.argv, b.deps), b.out()).toBe(2);
    expect(b.calls).toEqual([]);
    expect(b.out()).toContain('lint');
  });

  // ⚠️ Mutation : lire les scripts dans --config-root → rouge.
  it('les scripts se lisent dans le package.json du --cwd', async () => {
    const b = banc();
    ecrire(path.join(b.root, 'package.json'), JSON.stringify({ scripts: {} }));
    expect(await main(b.argv, b.deps), b.out()).toBe(0);
  });

  // Finding 4 de la gate : `package.json` était lu deux fois — par `config.mjs`
  // (disque réel) pour les scripts, puis relu par le `deps.fs` injecté pour la
  // dépendance ; une relecture qui lève sortait en exception (exit 1), hors
  // table. Une seule lecture, celle de `config.mjs` : le `deps.fs` injecté ne
  // sert qu'aux logs de `runSteps`.
  // ⚠️ Mutation : relire `package.json` par `deps.fs` → exception → rouge.
  it('package.json lu une seule fois, par config.mjs — jamais par le deps.fs injecté', async () => {
    const b = banc();
    const lus = [];
    const fauxFs = new Proxy(fs, {
      get(cible, cle) {
        if (cle === 'readFileSync') {
          return (f, ...r) => {
            lus.push(String(f));
            if (path.basename(String(f)) === 'package.json') {
              throw Object.assign(new Error('ENOENT (faux fs)'), { code: 'ENOENT' });
            }
            return cible.readFileSync(f, ...r);
          };
        }
        const v = cible[cle];
        return typeof v === 'function' ? v.bind(cible) : v;
      },
    });
    expect(await main(b.argv, { ...b.deps, fs: fauxFs }), b.out()).toBe(0);
    expect(lus.filter((f) => path.basename(f) === 'package.json')).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Finding 4 de la gate : la lecture partagée de `package.json` et `estObjet`
// vivent dans `config.mjs`, exportées — `verify.mjs` n'en recopie aucune.
describe('SKILL-185 — config.mjs : readPackageJson, checkScripts sur données lues, estObjet', () => {
  // ⚠️ Mutation : ne pas exporter, ou rendre autre chose que le JSON parsé (BOM toléré) → rouge.
  it('readPackageJson rend le package.json parsé, BOM toléré', () => {
    const d = tmp('skill185-pkg-');
    ecrire(path.join(d, 'package.json'), '﻿' + JSON.stringify({ name: 'x', scripts: { a: 'y' } }));
    expect(config.readPackageJson(d)).toEqual({ name: 'x', scripts: { a: 'y' } });
  });

  // ⚠️ Mutation : laisser sortir ENOENT/SyntaxError au lieu de FlowConfigError → rouge.
  it('readPackageJson : absent ou JSON invalide → FlowConfigError', () => {
    const d = tmp('skill185-pkg-');
    expect(() => config.readPackageJson(d)).toThrow(config.FlowConfigError);
    ecrire(path.join(d, 'package.json'), '{ "scripts": ');
    expect(() => config.readPackageJson(d)).toThrow(config.FlowConfigError);
  });

  // ⚠️ Mutation : ignorer les données transmises et relire le disque → rouge.
  it('checkScripts(names, root, pkg) juge sur les données transmises, sans relire', () => {
    const d = tmp('skill185-pkg-');
    expect(config.checkScripts(['a', 'b'], d, { scripts: { a: 'x' } })).toEqual(['b']);
  });

  // ⚠️ Mutation : ne pas exporter, ou accepter un tableau / null → rouge.
  it('estObjet : objet non nul et non tableau', () => {
    expect(config.estObjet({})).toBe(true);
    expect(config.estObjet([])).toBe(false);
    expect(config.estObjet(null)).toBe(false);
    expect(config.estObjet('x')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Finding 5 de la gate : les relevés HEAD et propreté de l'arbre étaient
// recopiés de `deploy.mjs` et `send.mjs` ; ils vivent dans `proc.mjs`.
describe('SKILL-185 — proc.mjs : releveHead, releveStatut', () => {
  const faux = (rep) => {
    const vus = [];
    const git = (...args) => {
      vus.push(args);
      return rep;
    };
    return { git, vus };
  };

  // ⚠️ Mutation : rendre un SHA vide, ou le stdout d'un échec → rouge.
  it('releveHead : SHA nettoyé si succès, null sur échec ou sortie blanche', () => {
    const ok = faux({ status: 0, stdout: 'abc123\n', stderr: '' });
    expect(proc.releveHead(ok.git)).toBe('abc123');
    expect(ok.vus).toEqual([['rev-parse', 'HEAD']]);
    expect(proc.releveHead(faux({ status: 128, stdout: 'x\n', stderr: 'fatal' }).git)).toBeNull();
    expect(proc.releveHead(faux({ status: 0, stdout: '  \n', stderr: '' }).git)).toBeNull();
  });

  // ⚠️ Mutation : retirer `--untracked-files=normal`, ou lire un échec comme propre ('') → rouge.
  it('releveStatut : porcelain forcé `--untracked-files=normal`, null sur échec', () => {
    const ok = faux({ status: 0, stdout: ' M x\n', stderr: '' });
    expect(proc.releveStatut(ok.git)).toBe(' M x\n');
    expect(ok.vus).toEqual([['--no-optional-locks', 'status', '--porcelain', '--untracked-files=normal']]);
    expect(proc.releveStatut(faux({ status: 128, stdout: '', stderr: 'fatal' }).git)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// SKILL-196 (§ Portée 2, P1) : les deux briques d'environnement ont quitté
// `verify.mjs` pour `proc.mjs` ; `verify.mjs` les ré-exporte pour ne pas casser
// ses importeurs.
describe('SKILL-196 — P1 : verify.mjs ré-exporte les briques d’environnement de proc.mjs', () => {
  // ⚠️ Mutation : retirer le ré-export, ou garder une copie locale (deux
  // fonctions distinctes) → rouge.
  it('premiereDependance et dependanceResolue de verify.mjs SONT celles de proc.mjs', () => {
    expect(verifyNs.premiereDependance).toBe(proc.premiereDependance);
    expect(verifyNs.dependanceResolue).toBe(proc.dependanceResolue);
  });

  // ⚠️ Mutation : réintroduire une définition des deux fonctions dans
  // verify.mjs → rouge.
  it('verify.mjs ne les définit plus', () => {
    const src = fs.readFileSync(SCRIPT, 'utf8');
    expect(src).not.toMatch(/function premiereDependance/);
    expect(src).not.toMatch(/function dependanceResolue/);
    expect(src).not.toMatch(/createRequire/);
  });
});

// ---------------------------------------------------------------------------
// Finding 6 de la gate : `verify.mjs` est un consommateur de `proc.mjs` et de
// `steps.mjs` au même titre que `send.mjs` et `deploy.mjs` ; les gardes de
// `flow-proc-coherence` et `flow-steps-coherence` ne parcourent que ceux-là
// (liste fermée, hors du périmètre de retouche de ce ticket). Leur pendant
// pour `verify.mjs` vit ici, avec les mêmes motifs.
describe('SKILL-185 — aucune copie des briques partagées dans verify.mjs', () => {
  const src = fs.readFileSync(SCRIPT, 'utf8');

  // ⚠️ Mutation : réintroduire dans verify.mjs une enveloppe `spawn('git', …)`,
  // un relais, une garde d'exécution à lui → rouge. (Verte par construction.)
  it('ni enveloppe git, ni relais, ni bloc des mesures, ni garde d’exécution (proc.mjs)', () => {
    expect(src).not.toMatch(/spawn\(\s*['"`]git['"`]/);
    expect(src).not.toMatch(/const relayer = \(/);
    expect(src).not.toMatch(/function estLanceDirectement/);
    expect(src).not.toMatch(/realpathSync/);
    expect(src).not.toMatch(/existsSync\(pushTool\)/);
  });

  // ⚠️ Mutation : réintroduire `shell: true`, un `openSync(`, un `spawn('npm…` → rouge.
  // (Verte par construction.)
  it('ni aiguillage win32, ni log par descripteur, ni bloc d’échec (steps.mjs)', () => {
    expect(src).not.toMatch(/shell:\s*true/);
    expect(src).not.toMatch(/openSync\(/);
    expect(src).not.toMatch(/spawn\(\s*['"`]npm/);
    expect(src).not.toMatch(/dernieresLignes\(/);
    expect(src).not.toContain('Log complet');
  });

  // ⚠️ Mutation : réintroduire dans verify.mjs une copie de `estObjet` ou une
  // relecture de `package.json` → rouge.
  it('ni copie de estObjet, ni lecture de package.json à lui (config.mjs)', () => {
    expect(src).not.toMatch(/const estObjet\s*=/);
    expect(src).not.toMatch(/readFileSync\(/);
  });

  // Les relevés HEAD / propreté : un seul critère pour les trois scripts.
  // ⚠️ Mutation : recopier la closure `releve` (status porcelain → stdout ou
  // null) ou `head` (rev-parse → SHA ou null) dans l'un des trois → rouge.
  for (const rel of ['tools/flow/verify.mjs', 'tools/flow/deploy.mjs', 'tools/flow/send.mjs']) {
    it(`${rel} ne recopie ni le relevé HEAD ni le relevé de propreté (proc.mjs)`, () => {
      const s = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
      expect(s).not.toMatch(/r\.status === 0 \? r\.stdout : null/);
      expect(s).not.toMatch(/r\.status === 0 && r\.stdout\.trim\(\) \? r\.stdout\.trim\(\) : null/);
    });
  }
});

// ---------------------------------------------------------------------------
describe('SKILL-185 — main : environnement (critère de résolution)', () => {
  // ⚠️ Mutation : sauter le contrôle → les étapes sont jouées → rouge ; tester
  // après les relevés → git appelé → rouge.
  it('dépendance non résolvable → 9, rien joué', async () => {
    const b = banc({ pkgExtra: { devDependencies: { [INTROUVABLE]: '^1.0.0' } } });
    expect(await main(b.argv, b.deps), b.out()).toBe(9);
    expect(b.calls).toEqual([]);
    expect(b.out()).toContain(INTROUVABLE);
  });

  // Worktree imbriqué : pas de node_modules local, celui du parent résout.
  // ⚠️ Mutation : tester la présence de `<cwd>/node_modules` au lieu d'une
  // résolution → 9 → rouge.
  it('résolvable depuis un dossier PARENT (worktree imbriqué, sans node_modules local) → contrôle passé', async () => {
    const parent = tmp('skill185-parent-');
    paquet(parent, 'skill185-dep');
    const wt = path.join(parent, 'wt');
    fs.mkdirSync(wt);
    const b = banc({ wt, pkgExtra: { devDependencies: { 'skill185-dep': '^1.0.0' } } });
    expect(fs.existsSync(path.join(wt, 'node_modules'))).toBe(false);
    expect(await main(b.argv, b.deps), b.out()).toBe(0);
    expect(b.npmNoms()).toEqual(['a']);
  });

  // ⚠️ Mutation : résoudre depuis le dossier du script, ou depuis process.cwd(),
  // au lieu de --cwd → rouge.
  it('la résolution part de --cwd', async () => {
    const wt = tmp('skill185-wtlocal-');
    paquet(wt, 'skill185-local');
    const b = banc({ wt, pkgExtra: { devDependencies: { 'skill185-local': '^1.0.0' } } });
    expect(await main(b.argv, b.deps), b.out()).toBe(0);
  });

  // ⚠️ Mutation : exiger au moins une dépendance déclarée → 9 → rouge.
  it('aucune dépendance déclarée → contrôle sauté', async () => {
    const b = banc({ pkgExtra: { devDependencies: {}, dependencies: {} } });
    expect(await main(b.argv, b.deps), b.out()).toBe(0);
    const b2 = banc();
    expect(await main(b2.argv, b2.deps), b2.out()).toBe(0);
  });

  // `devDependencies` PUIS `dependencies` : la première déclarée.
  // ⚠️ Mutation : lire `dependencies` d'abord → l'introuvable est testé → 9 → rouge.
  it('devDependencies d’abord : la première dépendance déclarée est la seule testée', async () => {
    const wt = tmp('skill185-ordre-');
    paquet(wt, 'skill185-dev');
    const b = banc({
      wt,
      pkgExtra: { dependencies: { [INTROUVABLE]: '1' }, devDependencies: { 'skill185-dev': '1' } },
    });
    expect(await main(b.argv, b.deps), b.out()).toBe(0);
  });

  // ⚠️ Mutation : ignorer `dependencies` quand `devDependencies` est vide → 0 → rouge.
  it('devDependencies vide → la première de dependencies est testée', async () => {
    const b = banc({ pkgExtra: { devDependencies: {}, dependencies: { [INTROUVABLE]: '1' } } });
    expect(await main(b.argv, b.deps), b.out()).toBe(9);
    expect(b.calls).toEqual([]);
  });

  // Un paquet trouvé dont `exports` ne publie pas `./package.json` est résolu :
  // le paquet est là, seul ce sous-chemin est fermé.
  // ⚠️ Mutation : traiter ERR_PACKAGE_PATH_NOT_EXPORTED comme introuvable → 9 → rouge.
  it('paquet présent dont `exports` ferme `./package.json` → contrôle passé', async () => {
    const wt = tmp('skill185-exports-');
    paquet(wt, 'skill185-ferme', { exports: { '.': './index.js' } });
    const b = banc({ wt, pkgExtra: { devDependencies: { 'skill185-ferme': '1' } } });
    expect(await main(b.argv, b.deps), b.out()).toBe(0);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-185 — main : relevés et propreté', () => {
  // ⚠️ Mutation : jouer sur arbre sale → rouge.
  it('arbre sale au départ → 7, rien joué', async () => {
    const b = banc({ state: { status: ' M lib/x.ts\n' } });
    expect(await main(b.argv, b.deps), b.out()).toBe(7);
    expect(b.npmCalls()).toEqual([]);
    expect(lignesVerified(b.out())).toEqual([]);
  });

  // ⚠️ Mutation : relevé `git status --porcelain` sans `--untracked-files=normal`
  // → le fichier non suivi est invisible → 0 → rouge.
  it('fichier non suivi + status.showUntrackedFiles=no → 7, rien joué', async () => {
    const b = banc({ state: { untracked: '?? src/nouveau.ts\n' } });
    expect(await main(b.argv, b.deps), b.out()).toBe(7);
    expect(b.npmCalls()).toEqual([]);
  });

  // ⚠️ Mutation : lire un `git status` en échec comme un arbre propre → rouge.
  it('git status en échec → 7, rien joué', async () => {
    const b = banc({ state: { statusFails: true } });
    expect(await main(b.argv, b.deps), b.out()).toBe(7);
    expect(b.npmCalls()).toEqual([]);
  });

  // ⚠️ Mutation : vérifier hors dépôt git et rendre un VERIFIED vide → rouge.
  it('--cwd hors dépôt git (rev-parse HEAD en échec) → 2, rien joué', async () => {
    const b = banc({ state: { headStatus: 128 } });
    expect(await main(b.argv, b.deps), b.out()).toBe(2);
    expect(b.npmCalls()).toEqual([]);
  });

  // ⚠️ Mutation : lancer git ou npm ailleurs que dans --cwd → rouge.
  it('git et npm sont lancés dans --cwd', async () => {
    const b = banc({ scripts: { a: {}, b: {} } });
    expect(await main(b.argv, b.deps), b.out()).toBe(0);
    expect(b.calls.length).toBeGreaterThan(0);
    for (const c of b.calls) expect(c.opts.cwd, `${c.cmd} ${c.args.join(' ')}`).toBe(b.wt);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-185 — main : vérifications', () => {
  // ⚠️ Mutation : rendre 0 sur un rouge, continuer après le rouge, ou supprimer
  // le log → rouge.
  it('rouge → 3, étape et log nommés, arrêt au premier rouge', async () => {
    const b = banc({ scripts: { typecheck: {}, test: { code: 1, out: 'FAIL x.test.js\n' }, lint: {} } });
    expect(await main(b.argv, b.deps), b.out()).toBe(3);
    expect(b.npmNoms()).toEqual(['typecheck', 'test']);
    expect(b.out()).toContain('✗ test');
    expect(b.out()).toContain('code 1');
    expect(b.out()).toContain('FAIL x.test.js');
    const logs = fs.readdirSync(b.logsBase);
    expect(logs.length).toBe(1);
    const fichiers = fs.readdirSync(path.join(b.logsBase, logs[0]));
    const log = path.join(b.logsBase, logs[0], fichiers.find((f) => f.includes('test')));
    expect(b.out()).toContain(log);
    expect(lignesVerified(b.out())).toEqual([]);
  });

  // ⚠️ Mutation : jouer dans un autre ordre que la liste → rouge.
  it('vert → 0, étapes dans l’ordre déclaré, une seule ligne VERIFIED = HEAD relevé au départ', async () => {
    const b = banc({ scripts: { typecheck: {}, test: {}, 'lint:ratchet': {} } });
    expect(await main(b.argv, b.deps), b.out()).toBe(0);
    expect(b.npmNoms()).toEqual(['typecheck', 'test', 'lint:ratchet']);
    // ⚠️ Mutation : écrire VERIFIED sur stderr, ou un autre SHA → rouge.
    expect(lignesVerified(b.stdout())).toEqual(['VERIFIED aaaa111']);
    expect(fs.readdirSync(b.logsBase)).toEqual([]);
  });

  // ⚠️ Mutation : ne pas relever HEAD après les étapes → 0 → rouge.
  it('HEAD déplacé par une étape → 6, pas de VERIFIED', async () => {
    const b = banc({ scripts: { a: { effet: (s) => (s.head = 'bbbb222') } } });
    expect(await main(b.argv, b.deps), b.out()).toBe(6);
    expect(lignesVerified(b.out())).toEqual([]);
    expect(b.out()).toContain('aaaa111');
    expect(b.out()).toContain('bbbb222');
  });

  // ⚠️ Mutation : ne pas relever l'arbre après les étapes → 0 → rouge.
  it('arbre réécrit par une étape → 7, pas de VERIFIED', async () => {
    const b = banc({ scripts: { a: { effet: (s) => (s.status = ' M src/genere.ts\n') } } });
    expect(await main(b.argv, b.deps), b.out()).toBe(7);
    expect(lignesVerified(b.out())).toEqual([]);
  });

  // ⚠️ Mutation : relevé d'après sans `--untracked-files=normal` → 0 → rouge.
  it('fichier non suivi créé par une étape (showUntrackedFiles=no) → 7', async () => {
    const b = banc({ scripts: { a: { effet: (s) => (s.untracked = '?? coverage/x.json\n') } } });
    expect(await main(b.argv, b.deps), b.out()).toBe(7);
  });

  // HEAD d'abord, arbre ensuite (§ 2, point 6).
  // ⚠️ Mutation : inverser les deux relevés → 7 → rouge.
  it('HEAD déplacé ET arbre réécrit → 6', async () => {
    const b = banc({
      scripts: {
        a: {
          effet: (s) => {
            s.head = 'cccc333';
            s.status = ' M x\n';
          },
        },
      },
    });
    expect(await main(b.argv, b.deps), b.out()).toBe(6);
  });

  // ⚠️ Mutation : `git status` d'après en échec lu comme propre → rouge.
  it('git status d’après en échec → 7', async () => {
    const b = banc({ scripts: { a: { effet: (s) => (s.statusFails = true) } } });
    expect(await main(b.argv, b.deps), b.out()).toBe(7);
    expect(lignesVerified(b.out())).toEqual([]);
  });

  // Sous win32, npm passe par un shell, une chaîne unique (steps.mjs).
  // ⚠️ Mutation : appeler `npm` sans l'aiguillage de spawnNpm → rouge.
  it('win32 → `npm run <nom>` en chaîne unique, shell', async () => {
    const b = banc({ platform: 'win32' });
    expect(await main(b.argv, b.deps), b.out()).toBe(0);
    const npm = b.npmCalls();
    expect(npm.length).toBe(1);
    expect(npm[0].cmd).toBe('npm run a');
    expect(npm[0].opts.shell).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// SKILL-278 (specs/skill-278.md, D2, § Portée 3) — mode suite unique : l'étape
// `verifyCible` est jouée ciblée, `--changed <merge-base main HEAD>
// --passWithNoTests` ; la suite complète est celle de `send.mjs` sous verrou.
describe('SKILL-278 — main : mode suite unique (`verifyCible`)', () => {
  const MB = 'b'.repeat(40);
  const LIGNE_CIBLEE = `[flow] suite ciblée (--changed ${MB}) : la suite complète est jouée par send.mjs sous verrou.`;
  const npmArgs = (b) => b.npmCalls().map((c) => c.args);
  const gitMergeBase = (b) => b.gitCalls().filter((c) => c.args[0] === 'merge-base');

  // Non-régression : sans la clé, rien ne change — ni merge-base, ni argument.
  // ⚠️ Mutation : cibler sans `verifyCible`, ou relever merge-base toujours → rouge.
  it('sans verifyCible → la liste `verify` jouée telle quelle, aucun argument, aucun merge-base', async () => {
    const b = banc({ scripts: { typecheck: {}, test: {} } });
    expect(await main(b.argv, b.deps), b.out()).toBe(0);
    expect(npmArgs(b)).toEqual([
      ['run', 'typecheck'],
      ['run', 'test'],
    ]);
    expect(gitMergeBase(b)).toEqual([]);
    expect(b.out()).not.toContain('suite ciblée');
  });

  // ⚠️ Mutation : ne pas cibler `test`, cibler aussi `typecheck`, prendre `main`
  // au lieu du SHA du merge-base, omettre `--passWithNoTests`, ou taire la
  // ligne `[flow] suite ciblée` → rouge.
  it('verifyCible "test", verify [typecheck, test] → typecheck nu, test ciblé, ligne émise, VERIFIED <HEAD>', async () => {
    const b = banc({
      scripts: { typecheck: {}, test: {} },
      flow: JSON.stringify({ verify: ['typecheck', 'test'], verifyCible: 'test' }),
    });
    expect(await main(b.argv, b.deps), b.out()).toBe(0);
    expect(npmArgs(b)).toEqual([
      ['run', 'typecheck'],
      ['run', 'test', '--', '--changed', MB, '--passWithNoTests'],
    ]);
    const mb = gitMergeBase(b);
    expect(mb.map((c) => c.args)).toEqual([['merge-base', 'main', 'HEAD']]);
    expect(mb[0].opts.cwd).toBe(b.wt);
    expect(b.stdout()).toContain(`${LIGNE_CIBLEE}\n`);
    expect(b.stdout().indexOf(LIGNE_CIBLEE)).toBeLessThan(b.stdout().indexOf('VERIFIED'));
    expect(lignesVerified(b.stdout())).toEqual(['VERIFIED aaaa111']);
  });

  // ⚠️ Mutation : jouer la liste entière (ou sans ciblage) sur un merge-base en
  // échec → rouge.
  it('merge-base en échec → 2, aucune étape jouée, pas de VERIFIED', async () => {
    const b = banc({
      scripts: { typecheck: {}, test: {} },
      flow: JSON.stringify({ verify: ['typecheck', 'test'], verifyCible: 'test' }),
      state: { mergeBaseStatus: 128 },
    });
    expect(await main(b.argv, b.deps), b.out()).toBe(2);
    expect(b.npmCalls()).toEqual([]);
    expect(lignesVerified(b.out())).toEqual([]);
    expect(b.out()).toContain('merge-base');
  });

  // Un merge-base qui rend autre chose qu'un SHA ne passe pas au shell.
  // ⚠️ Mutation : transmettre la sortie brute → rouge.
  it('merge-base en 0 mais sortie qui n’est pas un SHA → 2, aucune étape jouée', async () => {
    const b = banc({
      scripts: { test: {} },
      flow: JSON.stringify({ verify: ['test'], verifyCible: 'test' }),
      state: { mergeBaseOut: '\n' },
    });
    expect(await main(b.argv, b.deps), b.out()).toBe(2);
    expect(b.npmCalls()).toEqual([]);
  });

  // L'arbre sale reste le premier refus : il précède le relevé de la base.
  // ⚠️ Mutation : relever merge-base avant les relevés → git appelé avant le 7 → rouge.
  it('arbre sale → 7, sans merge-base', async () => {
    const b = banc({
      scripts: { test: {} },
      flow: JSON.stringify({ verify: ['test'], verifyCible: 'test' }),
      state: { status: ' M x\n' },
    });
    expect(await main(b.argv, b.deps), b.out()).toBe(7);
    expect(gitMergeBase(b)).toEqual([]);
  });

  // Sous win32, la chaîne unique porte les arguments (steps.mjs, spawnNpm).
  // ⚠️ Mutation : perdre les arguments sous win32 → rouge.
  it('win32 → `npm run test -- --changed <base> --passWithNoTests` en chaîne unique', async () => {
    const b = banc({
      scripts: { test: {} },
      flow: JSON.stringify({ verify: ['test'], verifyCible: 'test' }),
      platform: 'win32',
    });
    expect(await main(b.argv, b.deps), b.out()).toBe(0);
    expect(b.npmCalls().map((c) => c.cmd)).toEqual([`npm run test -- --changed ${MB} --passWithNoTests`]);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-185 — bout-en-bout réel (dépôt git temporaire, deux scripts node -e)', () => {
  function git(cwd, ...args) {
    const r = realSpawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.invalid', ...args], {
      cwd,
      encoding: 'utf8',
    });
    if (r.status !== 0) throw new Error(`git ${args.join(' ')} : ${r.stderr}`);
    return r.stdout.trim();
  }

  function monter(verify) {
    const repo = tmp('skill185-e2e-repo-');
    const root = tmp('skill185-e2e-root-');
    const logsBase = tmp('skill185-e2e-logs-');
    git(repo, 'init', '-q');
    fs.writeFileSync(
      path.join(repo, 'package.json'),
      JSON.stringify(
        { name: 'e2e', private: true, scripts: { vert: 'node -e "process.exit(0)"', rouge: 'node -e "process.exit(1)"' } },
        null,
        2
      )
    );
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'init');
    ecrire(path.join(root, '.claude', 'flow.json'), JSON.stringify({ verify }));
    let out = '';
    const deps = {
      tmpdir: logsBase,
      stdout: (s) => {
        out += s;
      },
      stderr: (s) => {
        out += s;
      },
    };
    return { repo, root, logsBase, head: git(repo, 'rev-parse', 'HEAD'), deps, out: () => out };
  }

  // ⚠️ Mutation : tout casser dans l'enchaînement réel (git, npm, relevés) → rouge.
  it('vert → 0 et VERIFIED = HEAD réel', async () => {
    const e = monter(['vert']);
    expect(await main(['--config-root', e.root, '--cwd', e.repo], e.deps), e.out()).toBe(0);
    expect(lignesVerified(e.out())).toEqual([`VERIFIED ${e.head}`]);
    expect(fs.readdirSync(e.logsBase)).toEqual([]);
  }, 120000);

  // ⚠️ Mutation : rendre 0 malgré le script rouge → rouge.
  it('vert puis rouge → 3, log conservé, pas de VERIFIED', async () => {
    const e = monter(['vert', 'rouge']);
    expect(await main(['--config-root', e.root, '--cwd', e.repo], e.deps), e.out()).toBe(3);
    expect(lignesVerified(e.out())).toEqual([]);
    expect(e.out()).toContain('✓ vert');
    expect(e.out()).toContain('✗ rouge');
    expect(fs.readdirSync(e.logsBase).length).toBe(1);
  }, 120000);
});

// ---------------------------------------------------------------------------
// Garde d'exécution directe : un lancement par `node <chemin>` joue `main` ; un
// no-op silencieux sortirait en 0, que l'Étape 6.6.6 lirait comme « vert ».
describe('SKILL-185 — exécution directe', () => {
  const lancer = (args, chemin = SCRIPT) =>
    realSpawnSync(process.execPath, [chemin, ...args], { encoding: 'utf8', cwd: os.tmpdir() });

  // ⚠️ Mutation : retirer l'appel de `main` sous la garde → exit 0 → rouge.
  it('`--x` → 2, argument refusé', () => {
    const r = lancer(['--x']);
    expect(r.status, r.stderr).toBe(2);
  });

  // ⚠️ Mutation : ne pas transmettre le code de `main` → rouge.
  it('--config-root sans flow.json → 10', () => {
    const d = tmp('skill185-direct-');
    const r = lancer(['--config-root', d, '--cwd', d]);
    expect(r.status, r.stderr + r.stdout).toBe(10);
  });

  // ⚠️ Mutation : comparer `process.argv[1]` au chemin du module sans résoudre
  // les liens → garde fausse, exit 0 → rouge.
  it('chemin via une jonction / un lien de répertoire → main joué (exit 2)', () => {
    const holder = tmp('skill185-lien-');
    const lien = path.join(holder, 'flow');
    fs.symlinkSync(path.join(REPO_ROOT, 'tools', 'flow'), lien, 'junction');
    try {
      const r = lancer(['--x'], path.join(lien, 'verify.mjs'));
      expect(r.status, r.stderr).toBe(2);
    } finally {
      fs.unlinkSync(lien);
    }
    expect(fs.existsSync(SCRIPT)).toBe(true);
  });
});
