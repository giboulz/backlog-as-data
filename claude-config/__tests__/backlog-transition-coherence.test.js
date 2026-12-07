// SKILL-235 — les verbes de DÉMARRAGE et de ROLLBACK du backlog
// (`tools/flow/backlog-transition.mjs`, specs/skill-235.md, § Décision D1/D2 et
// § Tests).
//
// Nommé d'après son SUJET : la transition `todo → wip` posée avant le
// lancement de l'implémenteur (`start`, Étape 5.5 de `/sdd-run-ticket`) et son
// rollback `wip → todo` sur refus de l'outil `Agent` (`unstart`, Étape 6),
// joués sous le verrou de `main`, dans le checkout principal, avec un commit
// scopé `--only`.
//
// Deux bancs :
//   - `banc()` : `main(argv, deps)` à deps INJECTÉES — git simulé (index
//     modélisé, pour que `--only` soit observable), bundle backlog simulé,
//     horloge et sommeil injectés ; le fichier de verrou est un VRAI fichier,
//     sous un répertoire git commun temporaire ;
//   - un cas SANS deps injectés : vrai dépôt git temporaire, vrai bundle
//     (`tools/backlog/backlog.mjs` de ce dépôt, installé dans un home
//     temporaire), script lancé en sous-processus depuis un worktree lié.
//
// ⚠️ Convention D3 : chaque assertion porte en commentaire la MUTATION qui doit
// la faire rougir.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, afterEach } from 'vitest';
import { main, parseArgs } from '../tools/flow/backlog-transition.mjs';
import { VERROU_ATTENTE_MAX_MS, VERROU_FICHIER, fichierReservation } from '../tools/flow/verrou.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(REPO_ROOT, 'tools', 'flow', 'backlog-transition.mjs');
const BUNDLE = path.join(REPO_ROOT, 'tools', 'backlog', 'backlog.mjs');

const dossiers = [];
function tmp(prefixe) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefixe));
  dossiers.push(d);
  return d;
}
afterEach(() => {
  while (dossiers.length) fs.rmSync(dossiers.pop(), { recursive: true, force: true });
});

const ID = 'AB-01';
const SPEC = 'specs/ab-01.md';
const BACKLOG = { tickets: [{ id: ID, file: SPEC }] };
const TRIO = ['backlog.json', SPEC, 'specs/backlog.md'];

const memeChemin = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();

// ---------------------------------------------------------------------------
// Banc à deps injectées. L'INDEX est modélisé : `state.index` porte ce qu'une
// session voisine y a stagé ; un `commit` SANS `--only` emporte tout l'index,
// avec `--only` seulement les chemins nommés — c'est ce qui rend la
// mutation-témoin « retirer `--only` » observable.
function banc(opts = {}) {
  const racine = tmp('skill235-main-');
  const gcd = tmp('skill235-gcd-');
  const outils = tmp('skill235-outils-');
  // `sansBacklog` : ni `backlog.json` ni `specs/` — pas un projet backlog au
  // sens du bundle (`isBacklogEnabled`), où `set` et `hook` sont des no-op en 0.
  if (!opts.sansBacklog) {
    fs.writeFileSync(path.join(racine, 'backlog.json'), JSON.stringify(BACKLOG));
    fs.mkdirSync(path.join(racine, 'specs'), { recursive: true });
    fs.writeFileSync(path.join(racine, 'specs', 'backlog.md'), 'vue');
  }
  const backlogTool = path.join(outils, 'backlog.mjs');
  if (!opts.sansOutil) fs.writeFileSync(backlogTool, '// factice');
  const verrou = path.join(gcd, VERROU_FICHIER);

  const state = {
    hookStatus: 0,
    hookOut: `[backlog:hook] ${ID} : todo → wip\n`,
    hookThrows: false,
    setStatus: 0,
    setOut: `${ID} → status=todo\n`,
    commitStatus: 0,
    commitThrows: false,
    sale: '',
    index: [],
    ...opts.state,
  };
  const calls = [];
  const commits = [];
  const verrouPendant = [];

  function spawnSync(cmd, args, o = {}) {
    calls.push({ cmd, args, opts: o });
    const ok = (stdout = '') => ({ status: 0, stdout, stderr: '' });
    if (cmd === 'git') {
      const a = args[0] === '-C' ? args.slice(2) : args;
      if (a.includes('--git-common-dir')) return opts.horsDepot ? { status: 128, stdout: '', stderr: 'fatal: not a git repository\n' } : ok(`${gcd}\n`);
      if (a.includes('worktree')) return ok(`worktree ${racine}\nHEAD 0123\nbranch refs/heads/main\n\n`);
      if (a.includes('status')) return ok(state.sale);
      if (a[0] === 'add') {
        verrouPendant.push(fs.existsSync(verrou));
        const sep = a.indexOf('--');
        for (const p of a.slice(sep + 1)) if (!state.index.includes(p)) state.index.push(p);
        return ok();
      }
      if (a[0] === 'diff') {
        const sep = a.indexOf('--');
        const scope = a.slice(sep + 1);
        return { status: state.index.some((p) => scope.includes(p)) ? 1 : 0, stdout: '', stderr: '' };
      }
      if (a[0] === 'commit') {
        if (state.commitThrows) throw new Error('commit : panne simulée');
        const sep = a.indexOf('--');
        const scope = a.slice(sep + 1);
        const m = a[a.indexOf('-m') + 1];
        if (state.commitStatus !== 0) return { status: state.commitStatus, stdout: '', stderr: 'fatal: index.lock\n' };
        const files = a.includes('--only') ? scope : [...new Set([...state.index, ...scope])];
        commits.push({ message: m, files });
        state.index = state.index.filter((p) => !files.includes(p));
        return ok();
      }
      throw new Error(`git inattendu : ${a.join(' ')}`);
    }
    if (args[0] === backlogTool) {
      verrouPendant.push(fs.existsSync(verrou));
      if (args[1] === 'hook') {
        if (state.hookThrows) throw new Error('hook : panne simulée');
        return { status: state.hookStatus, stdout: state.hookOut, stderr: '' };
      }
      if (args[1] === 'set') return { status: state.setStatus, stdout: state.setOut, stderr: state.setStatus ? `${ID} introuvable\n` : '' };
    }
    throw new Error(`processus inattendu : ${cmd} ${args.join(' ')}`);
  }

  let t = 1_700_000_000_000;
  const deps = {
    spawnSync,
    fs,
    execPath: 'node',
    backlogTool,
    now: () => t,
    sleep: async (ms) => {
      t += ms;
    },
    pid: 4242,
    pidVivant: () => true,
    // SKILL-282 : heure de démarrage inconnue — régime de D3, aucun processus réel.
    heureDemarrage: () => null,
    ...opts.deps,
  };
  return {
    deps,
    racine,
    gcd,
    verrou,
    backlogTool,
    state,
    calls,
    commits,
    verrouPendant,
    avancer: (ms) => {
      t += ms;
    },
    outil: (verbe) => calls.filter((c) => c.args[0] === backlogTool && c.args[1] === verbe),
    gitCalls: (verbe) =>
      calls.filter((c) => c.cmd === 'git' && (c.args[0] === '-C' ? c.args[2] : c.args[0]) === verbe),
  };
}

const premiereLigne = (s) => String(s).split('\n')[0];

// ---------------------------------------------------------------------------
describe('SKILL-235 — start', () => {
  // ⚠️ Mutation : lancer le hook hors du checkout principal, sans l'id, ou
  // committer sous un autre message / d'autres chemins → rouge.
  it('ticket todo → hook joué dans le checkout principal, commit `chore(backlog): start <ID>` des trois chemins, START OK, verrou relâché', async () => {
    const b = banc();
    const r = await main(['start', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code, r.stderr).toBe(0);
    expect(premiereLigne(r.stdout)).toBe('START OK');
    const h = b.outil('hook');
    expect(h).toHaveLength(1);
    expect(h[0].args).toEqual([b.backlogTool, 'hook', 'start', ID]);
    expect(memeChemin(h[0].opts.cwd, b.racine)).toBe(true);
    expect(b.commits).toEqual([{ message: `chore(backlog): start ${ID}`, files: TRIO }]);
    // ⚠️ Mutation : relâcher le verrou avant le hook, ou ne jamais le prendre → rouge.
    expect(b.verrouPendant.every(Boolean), 'le hook et le commit doivent se jouer sous le verrou').toBe(true);
    // ⚠️ Mutation : oublier le relâcher → rouge.
    expect(fs.existsSync(b.verrou), 'verrou non relâché').toBe(false);
  });

  // ⚠️ Mutation : committer quand le hook n'a transitionné aucun id → rouge.
  it('ticket hors todo → START SANS EFFET, aucun commit', async () => {
    const b = banc({ state: { hookOut: `[backlog:hook] warn: ${ID} en statut « wip » (attendu « todo ») — skip\n` } });
    const r = await main(['start', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code).toBe(0);
    expect(premiereLigne(r.stdout)).toBe('START SANS EFFET');
    expect(b.gitCalls('commit')).toEqual([]);
    expect(fs.existsSync(b.verrou)).toBe(false);
  });

  // ⚠️ Mutation (mutation-témoin de § Tests) : retirer `--only` de la fonction
  // de commit partagée → le fichier stagé par ailleurs entre dans le commit → rouge.
  it('un fichier stagé par ailleurs n’entre pas dans le commit start (--only)', async () => {
    const b = banc({ state: { index: ['voisin.txt'] } });
    const r = await main(['start', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(premiereLigne(r.stdout)).toBe('START OK');
    expect(b.commits).toHaveLength(1);
    expect(b.commits[0].files).not.toContain('voisin.txt');
    expect(b.state.index).toEqual(['voisin.txt']);
  });

  // ⚠️ Mutation : ne pas constater l'arbre après le commit, ou rendre START OK → rouge.
  it('échec du commit → START NON COMMITE suivi des chemins sales', async () => {
    const b = banc({ state: { commitStatus: 1, sale: ` M backlog.json\n M ${SPEC}\n` } });
    const r = await main(['start', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code).toBe(0);
    expect(premiereLigne(r.stdout)).toBe('START NON COMMITE');
    expect(r.stdout).toContain(SPEC);
    expect(r.stdout).toContain('backlog.json');
    expect(fs.existsSync(b.verrou)).toBe(false);
  });

  // SKILL-280 (D3) : 12 ne sort plus que derrière un contenu illisible —
  // derrière un vivant, l'attente est sans borne.
  // ⚠️ Mutation : jouer le hook sans attendre le verrou, ou sortir en 0 → rouge.
  it('verrou non obtenu (contenu illisible) → code 12, rien joué, le verrou d’autrui intact', async () => {
    const b = banc();
    const etranger = '{"pid":';
    fs.writeFileSync(b.verrou, etranger);
    fs.utimesSync(b.verrou, new Date(b.deps.now()), new Date(b.deps.now()));
    b.deps.sleep = async () => b.avancer(VERROU_ATTENTE_MAX_MS);
    const r = await main(['start', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code).toBe(12);
    expect(b.outil('hook')).toEqual([]);
    expect(b.gitCalls('add')).toEqual([]);
    expect(b.gitCalls('commit')).toEqual([]);
    expect(fs.readFileSync(b.verrou, 'utf8')).toBe(etranger);
  });

  // ⚠️ Mutation : relâcher hors d'un `finally` → le verrou reste derrière → rouge.
  it('exception pendant le travail → code 1, verrou relâché quand même', async () => {
    const b = banc({ state: { hookThrows: true } });
    const r = await main(['start', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain('panne simulée');
    expect(fs.existsSync(b.verrou), 'verrou laissé derrière une exception').toBe(false);
  });

  // ⚠️ Mutation : lire « échec » comme « sans transition » → rouge. (Le cas
  // « committer malgré l'échec » ne peut pas rougir ici — aucune ligne de
  // transition dans la sortie : il est gardé par le cas suivant.)
  it('hook en échec → START ECHEC HOOK suivi de la sortie du hook, aucun commit', async () => {
    const b = banc({ state: { hookStatus: 1, hookOut: 'Erreur : specs/ illisible\n' } });
    const r = await main(['start', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code).toBe(0);
    expect(premiereLigne(r.stdout)).toBe('START ECHEC HOOK');
    expect(r.stdout).toContain('Erreur : specs/ illisible');
    expect(b.gitCalls('commit')).toEqual([]);
    expect(fs.existsSync(b.verrou)).toBe(false);
  });

  // Revue, finding 2 : le hook sort en échec APRÈS avoir émis une ligne de
  // transition (sortie partielle avant une exception). Le fixture précédent
  // n'en portait aucune, donc ne pouvait pas rougir.
  // ⚠️ Mutation : laisser `runBacklogHook` committer les ids lus malgré le code
  // non nul (sa conduite pour `send`/`deploy`) → un commit `start` → rouge.
  it('hook en échec qui a quand même émis une ligne de transition → START ECHEC HOOK, aucun add ni commit', async () => {
    const b = banc({ state: { hookStatus: 1, hookOut: `[backlog:hook] ${ID} : todo → wip\nTypeError: panne\n` } });
    const r = await main(['start', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code).toBe(0);
    expect(premiereLigne(r.stdout)).toBe('START ECHEC HOOK');
    expect(r.stdout).toContain('TypeError: panne');
    expect(b.gitCalls('add')).toEqual([]);
    expect(b.gitCalls('commit')).toEqual([]);
    expect(b.commits).toEqual([]);
    expect(fs.existsSync(b.verrou)).toBe(false);
  });

  // Revue, finding 9 : le bundle disparaît PENDANT l'attente du verrou (retrait
  // ou réinstallation). Le diagnostic reste « sans outil », jamais un « échec
  // du hook » sans sortie, que le skill traiterait en anomalie.
  // ⚠️ Mutation : ne pas lire `r.ran` de `runBacklogHook` → START ECHEC HOOK → rouge.
  it('bundle disparu pendant l’attente du verrou → START SANS OUTIL, aucun commit, verrou relâché', async () => {
    const b = banc();
    let vus = 0;
    b.deps.fs = {
      ...fs,
      existsSync: (p) => {
        if (p === b.backlogTool) return vus++ === 0;
        return fs.existsSync(p);
      },
    };
    const r = await main(['start', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code).toBe(0);
    expect(premiereLigne(r.stdout)).toBe('START SANS OUTIL');
    expect(b.outil('hook')).toEqual([]);
    expect(b.gitCalls('commit')).toEqual([]);
    expect(fs.existsSync(b.verrou)).toBe(false);
  });

  // ⚠️ Mutation : lancer le bundle sans garde de présence → rouge.
  it('bundle absent → START SANS OUTIL, aucun processus backlog, aucun commit', async () => {
    const b = banc({ sansOutil: true });
    const r = await main(['start', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code).toBe(0);
    expect(premiereLigne(r.stdout)).toBe('START SANS OUTIL');
    expect(b.calls.filter((c) => c.args[0] === b.backlogTool)).toEqual([]);
    expect(b.gitCalls('commit')).toEqual([]);
    expect(fs.existsSync(b.verrou)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-235 — unstart', () => {
  // ⚠️ Mutation : committer sous `start`, ou sans la spec → rouge.
  it('set en succès → `set <ID> status=todo` dans le checkout principal, commit `chore(backlog): unstart <ID>`, UNSTART OK', async () => {
    const b = banc();
    const r = await main(['unstart', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code, r.stderr).toBe(0);
    expect(premiereLigne(r.stdout)).toBe('UNSTART OK');
    const s = b.outil('set');
    expect(s).toHaveLength(1);
    expect(s[0].args).toEqual([b.backlogTool, 'set', ID, 'status=todo']);
    expect(memeChemin(s[0].opts.cwd, b.racine)).toBe(true);
    expect(b.commits).toEqual([{ message: `chore(backlog): unstart ${ID}`, files: TRIO }]);
    expect(b.verrouPendant.every(Boolean)).toBe(true);
    expect(fs.existsSync(b.verrou)).toBe(false);
  });

  // ⚠️ Mutation : committer malgré un `set` en échec → rouge.
  it('set en échec → UNSTART ECHEC SET suivi de la sortie de set, aucun add ni commit', async () => {
    const b = banc({ state: { setStatus: 1, setOut: '' } });
    const r = await main(['unstart', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code).toBe(0);
    expect(premiereLigne(r.stdout)).toBe('UNSTART ECHEC SET');
    expect(r.stdout).toContain(`${ID} introuvable`);
    expect(b.gitCalls('add')).toEqual([]);
    expect(b.gitCalls('commit')).toEqual([]);
    expect(fs.existsSync(b.verrou)).toBe(false);
  });

  // ⚠️ Mutation : rendre UNSTART OK sans constater l'arbre → rouge.
  it('commit en échec → UNSTART NON COMMITE suivi des chemins', async () => {
    const b = banc({ state: { commitStatus: 1, sale: ` M ${SPEC}\n` } });
    const r = await main(['unstart', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code).toBe(0);
    expect(premiereLigne(r.stdout)).toBe('UNSTART NON COMMITE');
    expect(r.stdout).toContain(SPEC);
  });

  // ⚠️ Mutation (mutation-témoin de § Tests) : retirer `--only` de la fonction
  // de commit partagée → rouge, ici comme pour `start`.
  it('un fichier stagé par ailleurs n’entre pas dans le commit unstart (--only)', async () => {
    const b = banc({ state: { index: ['voisin.txt'] } });
    const r = await main(['unstart', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(premiereLigne(r.stdout)).toBe('UNSTART OK');
    expect(b.commits).toHaveLength(1);
    expect(b.commits[0].files).not.toContain('voisin.txt');
    expect(b.state.index).toEqual(['voisin.txt']);
  });

  // ⚠️ Mutation : lire un `set` sans effet comme UNSTART OK → rouge.
  it('set sans effet (rien à committer) → UNSTART SANS EFFET, aucun commit', async () => {
    const b = banc();
    // Rien de stagé après `add` : le fichier est déjà dans l'état commité.
    const spawn = b.deps.spawnSync;
    b.deps.spawnSync = (cmd, args, o) => {
      const a = args[0] === '-C' ? args.slice(2) : args;
      if (cmd === 'git' && a[0] === 'add') {
        b.calls.push({ cmd, args, opts: o });
        return { status: 0, stdout: '', stderr: '' };
      }
      return spawn(cmd, args, o);
    };
    const r = await main(['unstart', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code).toBe(0);
    expect(premiereLigne(r.stdout)).toBe('UNSTART SANS EFFET');
    expect(b.gitCalls('commit')).toEqual([]);
  });

  // ⚠️ Mutation : relâcher hors d'un `finally` → rouge.
  it('exception au commit → code 1, verrou relâché quand même', async () => {
    const b = banc({ state: { commitThrows: true } });
    const r = await main(['unstart', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code).toBe(1);
    expect(fs.existsSync(b.verrou)).toBe(false);
  });

  // ⚠️ Mutation : lancer `set` sans garde de présence → rouge.
  it('bundle absent → UNSTART SANS OUTIL', async () => {
    const b = banc({ sansOutil: true });
    const r = await main(['unstart', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code).toBe(0);
    expect(premiereLigne(r.stdout)).toBe('UNSTART SANS OUTIL');
    expect(b.gitCalls('commit')).toEqual([]);
  });

  // Revue, finding 1 : dans un projet sans backlog, `set` est un no-op en code
  // 0 (« ce dossier n'est pas un projet backlog… ») — rien n'est écrit, donc
  // rien n'est « NON COMMITE », et le `main` n'est pas sale.
  // ⚠️ Mutation : laisser ce cas filer jusqu'à `commitTransitions` → UNSTART
  // NON COMMITE → rouge.
  it('projet sans backlog (ni backlog.json ni specs/) → UNSTART SANS EFFET, set non joué, aucun commit', async () => {
    const b = banc({ sansBacklog: true, state: { setOut: "ce dossier n'est pas un projet backlog\n" } });
    const r = await main(['unstart', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code, r.stderr).toBe(0);
    expect(premiereLigne(r.stdout)).toBe('UNSTART SANS EFFET');
    expect(r.stdout).not.toContain('NON COMMITE');
    expect(b.outil('set')).toEqual([]);
    expect(b.gitCalls('add')).toEqual([]);
    expect(b.gitCalls('commit')).toEqual([]);
    expect(fs.existsSync(b.verrou)).toBe(false);
  });

  // ⚠️ Mutation : jouer `set` sans le verrou → rouge.
  it('verrou non obtenu (contenu illisible) → code 12, set non joué', async () => {
    const b = banc();
    fs.writeFileSync(b.verrou, '');
    fs.utimesSync(b.verrou, new Date(b.deps.now()), new Date(b.deps.now()));
    b.deps.sleep = async () => b.avancer(VERROU_ATTENTE_MAX_MS);
    const r = await main(['unstart', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code).toBe(12);
    expect(b.outil('set')).toEqual([]);
  });

  // Finding 1 de la gate de SKILL-280 : derrière une RÉSERVATION illisible, la
  // sortie nomme ce fichier-là, pas le verrou. ⚠️ Mutation : message bâti sur
  // le chemin du verrou → rouge.
  it('verrou non obtenu derrière une réservation illisible → code 12, la sortie nomme la réservation, pas le verrou', async () => {
    const b = banc();
    const resa = fichierReservation(b.verrou);
    fs.writeFileSync(resa, '');
    fs.utimesSync(resa, new Date(b.deps.now()), new Date(b.deps.now()));
    b.deps.sleep = async () => b.avancer(VERROU_ATTENTE_MAX_MS);
    const r = await main(['unstart', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code).toBe(12);
    expect(b.outil('set')).toEqual([]);
    const sortie = `${r.stdout ?? ''}${r.stderr ?? ''}`;
    const ligne = sortie.split('\n').find((l) => l.startsWith('✗ verrou non obtenu'));
    expect(ligne, sortie).toBeDefined();
    expect(ligne).toContain('réservation de /deploy illisible');
    expect(ligne).toContain(`: ${resa}.`);
    // Le chemin du verrou est un préfixe de celui de la réservation : on le
    // cherche dans la ligne privée de ce dernier.
    expect(ligne.split(resa).join('')).not.toContain(b.verrou);
  });

  // SKILL-280 (D2) : une réservation vivante de `/deploy` passe devant — le
  // verrou libre n'est pas pris tant qu'elle tient.
  // ⚠️ Mutation : `prendreVerrou` qui ignore la réservation → hook joué au
  // premier tour, avant tout sleep → rouge.
  it('réservation vivante, verrou libre → ne prend pas ; réservation retirée → prend et joue', async () => {
    const b = banc();
    const resa = fichierReservation(b.verrou);
    fs.writeFileSync(resa, `${JSON.stringify({ pid: 888, ts: b.deps.now() })}\n`);
    const pendantAttente = [];
    let n = 0;
    b.deps.sleep = async (ms) => {
      b.avancer(ms);
      n++;
      pendantAttente.push({ verrou: fs.existsSync(b.verrou), hook: b.outil('hook').length });
      if (n === 2) fs.unlinkSync(resa);
    };
    const r = await main(['start', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code).toBe(0);
    expect(pendantAttente).toEqual([
      { verrou: false, hook: 0 },
      { verrou: false, hook: 0 },
    ]);
    expect(premiereLigne(r.stdout)).toBe('START OK');
    expect(r.stderr).toContain('888');
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-235 — arguments', () => {
  // ⚠️ Mutation : accepter un verbe, un drapeau inconnu ou un --ticket absent → rouge.
  const CAS = [
    ['verbe inconnu', ['stop', '--repo', 'x', '--ticket', ID]],
    ['verbe absent', []],
    ['--ticket absent', ['start', '--repo', 'x']],
    ['--repo absent', ['start', '--ticket', ID]],
    ['drapeau inconnu', ['start', '--repo', 'x', '--ticket', ID, '--bail', '1000']],
    ['drapeau valué sans valeur', ['start', '--repo', 'x', '--ticket']],
    ['drapeau répété', ['start', '--repo', 'x', '--ticket', ID, '--ticket', 'CD-02']],
    ['positionnel superflu', ['start', '--repo', 'x', '--ticket', ID, 'en-trop']],
  ];
  for (const [nom, argv] of CAS) {
    it(`${nom} → code 2, rien joué`, async () => {
      expect(parseArgs(argv).ok).toBe(false);
      const b = banc();
      const r = await main(argv, b.deps);
      expect(r.code).toBe(2);
      expect(b.calls).toEqual([]);
    });
  }

  // ⚠️ Mutation : prendre le verrou ou lancer le bundle hors d'un dépôt git → rouge.
  it('--repo hors d’un dépôt git → code 2, rien joué', async () => {
    const b = banc({ horsDepot: true });
    const r = await main(['start', '--repo', b.racine, '--ticket', ID], b.deps);
    expect(r.code).toBe(2);
    expect(b.calls.filter((c) => c.args[0] === b.backlogTool)).toEqual([]);
  });

  it('arguments complets → parseArgs rend le verbe, le dépôt et le ticket', () => {
    expect(parseArgs(['unstart', '--repo', 'C:/r', '--ticket', ID])).toEqual({
      ok: true,
      verbe: 'unstart',
      repo: 'C:/r',
      ticket: ID,
    });
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-235 — frontière avec le bundle backlog', () => {
  // ⚠️ Mutation : ajouter `import … from '../backlog/backlog.mjs'` → rouge.
  it('le source du script n’importe rien de tools/backlog (le bundle est lancé en sous-processus)', () => {
    const src = fs.readFileSync(SCRIPT, 'utf8');
    const imports = src.split('\n').filter((l) => /^\s*import\b/.test(l) || /\bimport\s*\(/.test(l));
    expect(imports.length).toBeGreaterThan(0);
    for (const l of imports) {
      expect(l, `import du bundle backlog : ${l}`).not.toMatch(/backlog\/backlog|tools\/backlog|\.\.\/backlog\//);
    }
  });
});

// ---------------------------------------------------------------------------
// Le cas SANS deps injectés : vrai git, vrai bundle, sous-processus. Le home
// est redirigé (HOME, USERPROFILE) vers un dossier temporaire où le bundle de
// ce dépôt est installé à son chemin par défaut : aucune dépendance injectée
// dans `main`, et aucune lecture du `~/.claude` réel.
function git(cwd, ...args) {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.invalid', ...args], { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} : ${r.stderr}`);
  return r.stdout.trim();
}

const SPEC_TODO = [
  '---',
  `id: ${ID}`,
  'title: test',
  'type: ticket',
  'status: todo',
  'priority: must',
  'exec:',
  '  model: opus',
  '  effort: high',
  '  review: light',
  '  matured: 2026-11-19',
  '---',
  '',
  `# ${ID}`,
  '',
].join('\n');

describe('SKILL-235 — exécution réelle, sans deps injectés', () => {
  // ⚠️ Mutation : jouer le hook et le commit dans `--repo` (le worktree) au
  // lieu du checkout principal → le commit atterrit dans le worktree → rouge.
  it('lancé depuis un worktree lié, `start` committe sur le checkout principal, pas dans le worktree', () => {
    const base = tmp('skill235-reel-');
    const repo = path.join(base, 'repo');
    const wt = path.join(base, 'wt');
    const home = path.join(base, 'home');
    fs.mkdirSync(path.join(home, '.claude', 'tools', 'backlog'), { recursive: true });
    fs.copyFileSync(BUNDLE, path.join(home, '.claude', 'tools', 'backlog', 'backlog.mjs'));

    git(base, 'init', '-q', '-b', 'main', repo);
    git(repo, 'config', 'user.name', 't');
    git(repo, 'config', 'user.email', 't@t.invalid');
    git(repo, 'config', 'core.autocrlf', 'false');
    fs.mkdirSync(path.join(repo, 'specs'));
    fs.writeFileSync(path.join(repo, SPEC), SPEC_TODO);
    const snap = spawnSync(process.execPath, [BUNDLE, 'snapshot'], { cwd: repo, encoding: 'utf8' });
    expect(snap.status, snap.stderr).toBe(0);
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'init');
    git(repo, 'worktree', 'add', '-q', '-b', 'claude/x', wt);
    const headWt = git(wt, 'rev-parse', 'HEAD');

    const r = spawnSync(process.execPath, [SCRIPT, 'start', '--repo', wt, '--ticket', ID], {
      cwd: wt,
      encoding: 'utf8',
      env: { ...process.env, HOME: home, USERPROFILE: home },
    });
    expect(r.status, r.stderr).toBe(0);
    expect(premiereLigne(r.stdout)).toBe('START OK');
    expect(git(repo, 'log', '-1', '--format=%s')).toBe(`chore(backlog): start ${ID}`);
    expect(git(repo, 'show', '--name-only', '--format=', 'HEAD').split('\n').sort()).toEqual([...TRIO].sort());
    expect(fs.readFileSync(path.join(repo, SPEC), 'utf8')).toMatch(/^status: wip$/m);
    expect(git(repo, 'status', '--porcelain')).toBe('');
    // Le worktree n'a rien reçu : ni commit, ni fichier modifié.
    expect(git(wt, 'rev-parse', 'HEAD')).toBe(headWt);
    expect(fs.readFileSync(path.join(wt, SPEC), 'utf8')).toMatch(/^status: todo$/m);
    expect(git(wt, 'status', '--porcelain')).toBe('');
    expect(fs.existsSync(path.join(repo, '.git', VERROU_FICHIER)), 'verrou non relâché').toBe(false);
  });

  // Revue, finding 1, scénario constaté par le relecteur, rejoué ici avec le
  // VRAI bundle : dépôt sans `backlog.json` ni `specs/`.
  // ⚠️ Mutation : retirer la garde « pas un projet backlog » de `unstart` →
  // UNSTART NON COMMITE → rouge.
  it('`unstart` sur un dépôt sans backlog → UNSTART SANS EFFET, arbre propre, aucun commit', () => {
    const base = tmp('skill235-sansbl-');
    const repo = path.join(base, 'repo');
    const home = path.join(base, 'home');
    fs.mkdirSync(path.join(home, '.claude', 'tools', 'backlog'), { recursive: true });
    fs.copyFileSync(BUNDLE, path.join(home, '.claude', 'tools', 'backlog', 'backlog.mjs'));
    git(base, 'init', '-q', '-b', 'main', repo);
    fs.writeFileSync(path.join(repo, 'README.md'), 'x\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'init');
    const head = git(repo, 'rev-parse', 'HEAD');

    const r = spawnSync(process.execPath, [SCRIPT, 'unstart', '--repo', repo, '--ticket', 'FOO-01'], {
      cwd: repo,
      encoding: 'utf8',
      env: { ...process.env, HOME: home, USERPROFILE: home },
    });
    expect(r.status, r.stderr).toBe(0);
    expect(premiereLigne(r.stdout)).toBe('UNSTART SANS EFFET');
    expect(git(repo, 'rev-parse', 'HEAD')).toBe(head);
    expect(git(repo, 'status', '--porcelain')).toBe('');
  });
});
