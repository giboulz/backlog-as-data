// SKILL-184 — le bloc de hook backlog partagé (`tools/flow/backlog-hook.mjs`,
// specs/skill-184.md, § Portée 3 et § Tests).
//
// Nommé d'après son SUJET : la séquence `hook <event>` → `git add` + `git
// commit --only` scopé aux tickets réellement transitionnés → constat `<EVENT>
// NON COMMITE`, extraite de `tools/flow/deploy.mjs` (SKILL-183) et paramétrée
// par l'événement (`merge`, `ship`) et le checkout (`cwd`). Les deux
// consommateurs : `deploy.mjs` (ship, cwd = racine du projet) et `send.mjs`
// (merge puis ship, cwd = checkout principal).
//
// Parité : la grammaire de `parseShipIds` était celle du `sed` des blocs des
// Étapes 4.5 (`merge`) et 4.6 (`ship`) de `commands/send.md`, supprimés par
// SKILL-233 — elle est désormais tenue sur un corpus à valeurs fixes. Celle de
// l'Étape 4.0 de `deploy.md` reste dans `flow-deploy-coherence` (§ Tests,
// finding 15 du challenge).
//
// ⚠️ Convention D3 : chaque assertion porte en commentaire la MUTATION qui doit
// la faire rougir.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import { parseShipIds, shipPaths, runBacklogHook } from '../tools/flow/backlog-hook.mjs';
import * as deploy from '../tools/flow/deploy.mjs';

// Construit par son code, jamais écrit en littéral : un U+FEFF est invisible.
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

const BACKLOG = {
  tickets: [
    { id: 'A-01', file: 'specs/a-01.md' },
    { id: 'COCKPIT-43', file: 'specs/cockpit/cockpit-43.md' },
  ],
};

function banc(opts = {}) {
  const cwd = tmp('skill184-hook-');
  const outils = tmp('skill184-hook-outils-');
  if (opts.backlogJson) {
    fs.writeFileSync(path.join(cwd, 'backlog.json'), (opts.backlogBom ? BOM : '') + JSON.stringify(opts.backlogJson));
  }
  if (opts.backlogMd) {
    fs.mkdirSync(path.join(cwd, 'specs'), { recursive: true });
    fs.writeFileSync(path.join(cwd, 'specs', 'backlog.md'), 'vue');
  }
  const backlogTool = path.join(outils, 'backlog.mjs');
  if (opts.hook !== undefined) fs.writeFileSync(backlogTool, '// factice');
  const state = { diffCached: 1, sale: '', hookStatus: 0, ...opts.state };
  const calls = [];
  let out = '';
  function spawnSync(cmd, args, o = {}) {
    calls.push({ cmd, args, opts: o });
    const ok = (stdout = '') => ({ status: 0, stdout, stderr: '' });
    if (cmd === 'git') {
      if (args.includes('status')) return ok(state.sale);
      if (args[0] === 'add') return ok();
      if (args[0] === 'diff') return { status: state.diffCached, stdout: '', stderr: '' };
      if (args[0] === 'commit') return ok();
      throw new Error(`git inattendu : ${args.join(' ')}`);
    }
    if (args[0] === backlogTool) return { status: state.hookStatus, stdout: opts.hook ?? '', stderr: '' };
    throw new Error(`processus inattendu : ${cmd} ${args.join(' ')}`);
  }
  const deps = {
    spawnSync,
    fs,
    execPath: 'node',
    backlogTool,
    stdout: (s) => {
      out += s;
    },
    stderr: (s) => {
      out += s;
    },
  };
  return {
    deps,
    cwd,
    calls,
    backlogTool,
    out: () => out,
    gitCalls: (verbe) => calls.filter((c) => c.cmd === 'git' && c.args[0] === verbe),
  };
}

// ---------------------------------------------------------------------------
describe('SKILL-184 — deploy.mjs ré-exporte les helpers déplacés', () => {
  // ⚠️ Mutation : retirer le ré-export de deploy.mjs → l'import de
  // flow-deploy-coherence casse, et ce test rougit.
  it('parseShipIds et shipPaths de deploy.mjs SONT ceux de backlog-hook.mjs', () => {
    expect(deploy.parseShipIds).toBe(parseShipIds);
    expect(deploy.shipPaths).toBe(shipPaths);
  });
});

// ---------------------------------------------------------------------------
for (const event of ['merge', 'ship']) {
  const EVENT = event.toUpperCase();
  const transition = event === 'merge' ? 'wip → merged' : 'merged → shipped';

  describe(`SKILL-184 — runBacklogHook('${event}')`, () => {
    // ⚠️ Mutation : lancer le hook sans l'événement reçu, ou ailleurs que dans
    // le cwd reçu → rouge.
    it('lance `<execPath> <outil> hook <event>` avec cwd = le checkout reçu', () => {
      const b = banc({ hook: '' });
      runBacklogHook(event, { cwd: b.cwd, deps: b.deps });
      const h = b.calls.filter((c) => c.args[0] === b.backlogTool);
      expect(h).toHaveLength(1);
      expect(h[0].cmd).toBe('node');
      expect(h[0].args).toEqual([b.backlogTool, 'hook', event]);
      expect(h[0].opts.cwd).toBe(b.cwd);
    });

    // ⚠️ Mutation : `git commit` nu (tout l'index), chemins hors scope, ou git
    // lancé hors du checkout reçu → rouge.
    it('commit --only limité à backlog.json + specs transitionnées (sous-dossier) + specs/backlog.md', () => {
      const b = banc({
        hook: `[backlog:hook] COCKPIT-43 : ${transition}\n[backlog:hook] ZZ-9 : ${transition}\n`,
        backlogJson: BACKLOG,
        backlogMd: true,
      });
      const r = runBacklogHook(event, { cwd: b.cwd, deps: b.deps });
      const attendus = ['backlog.json', 'specs/cockpit/cockpit-43.md', 'specs/backlog.md'];
      expect(r.ids).toEqual(['COCKPIT-43', 'ZZ-9']);
      expect(b.gitCalls('add')[0].args).toEqual(['add', '--', ...attendus]);
      const [commit] = b.gitCalls('commit');
      expect(commit.args).toEqual(['commit', '-q', '--only', '-m', `chore(backlog): ${event}`, '--', ...attendus]);
      for (const c of b.calls.filter((x) => x.cmd === 'git')) expect(c.opts.cwd).toBe(b.cwd);
      expect(b.out()).toContain('ZZ-9 : aucune entrée dans backlog.json — spec non commitée');
      expect(b.out()).not.toContain(`${EVENT} NON COMMITE`);
    });

    // ⚠️ Mutation : retirer le retrait du BOM → chaque id sort en « aucune entrée » → rouge.
    it('backlog.json précédé d’un BOM → chemin lu, spec commitée, aucun avertissement', () => {
      const b = banc({ hook: `[backlog:hook] A-01 : ${transition}\n`, backlogJson: BACKLOG, backlogBom: true });
      runBacklogHook(event, { cwd: b.cwd, deps: b.deps });
      expect(b.gitCalls('add')[0].args).toEqual(['add', '--', 'backlog.json', 'specs/a-01.md']);
      expect(b.gitCalls('commit')).toHaveLength(1);
      expect(b.out()).not.toContain('aucune entrée');
    });

    // ⚠️ Mutation : retirer le constat après commit, ou le figer sur `SHIP` → rouge.
    it(`chemins restés sales → constat « ${EVENT} NON COMMITE » nommant les fichiers`, () => {
      const b = banc({
        hook: `[backlog:hook] A-01 : ${transition}\n`,
        backlogJson: BACKLOG,
        state: { sale: ' M specs/a-01.md\n' },
      });
      runBacklogHook(event, { cwd: b.cwd, deps: b.deps });
      expect(b.out()).toContain(`${EVENT} NON COMMITE — les transitions ne sont PAS commitées :`);
      expect(b.out()).toContain('specs/a-01.md');
    });

    // ⚠️ Mutation : committer quand rien n'est stagé → rouge.
    it('rien de stagé sur ces chemins → add, pas de commit', () => {
      const b = banc({ hook: `[backlog:hook] A-01 : ${transition}\n`, backlogJson: BACKLOG, state: { diffCached: 0 } });
      runBacklogHook(event, { cwd: b.cwd, deps: b.deps });
      expect(b.gitCalls('add')).toHaveLength(1);
      expect(b.gitCalls('commit')).toEqual([]);
    });

    // ⚠️ Mutation : lancer le hook sans garde de présence → rouge.
    it('outil absent → rien : aucun processus, aucun git', () => {
      const b = banc({ backlogJson: BACKLOG });
      const r = runBacklogHook(event, { cwd: b.cwd, deps: b.deps });
      expect(b.calls).toEqual([]);
      expect(r.ran).toBe(false);
    });

    // ⚠️ Mutation : lever, ou ne rien dire, sur un hook en échec → rouge.
    it('hook en échec → avertissement nommant l’événement, aucune exception', () => {
      const b = banc({ hook: '', state: { hookStatus: 1 } });
      expect(() => runBacklogHook(event, { cwd: b.cwd, deps: b.deps })).not.toThrow();
      expect(b.out()).toContain(`hook ${event} en échec (code 1)`);
    });

    // ⚠️ Mutation : aucun id transitionné mais add/commit quand même → rouge.
    it('« rien à faire » → aucun add ni commit', () => {
      const b = banc({ hook: `[backlog:hook] ${event} : rien à faire\n`, backlogJson: BACKLOG });
      runBacklogHook(event, { cwd: b.cwd, deps: b.deps });
      expect(b.out()).toContain('rien à faire');
      expect(b.gitCalls('add')).toEqual([]);
      expect(b.gitCalls('commit')).toEqual([]);
    });
  });
}

// ---------------------------------------------------------------------------
// SKILL-196 (§ Portée 3) : `args` ajoutés après l'événement, et la sortie du
// bundle rendue (`out`) pour que `deploy.mjs` y contrôle la ligne `borné à`.
describe('SKILL-196 — runBacklogHook : args et out', () => {
  // B1 — ⚠️ Mutation : ignorer `args`, ou les placer avant l'événement → rouge.
  it('B1 — args: ["--upto", "abc"] → appel `[tool, hook, ship, --upto, abc]`', () => {
    const b = banc({ hook: '' });
    runBacklogHook('ship', { cwd: b.cwd, args: ['--upto', 'abc'], deps: b.deps });
    const h = b.calls.filter((c) => c.args[0] === b.backlogTool);
    expect(h).toHaveLength(1);
    expect(h[0].args).toEqual([b.backlogTool, 'hook', 'ship', '--upto', 'abc']);
  });

  // B2 — ⚠️ Mutation : un défaut d'`args` autre que `[]` (un `undefined`
  // poussé dans l'appel, par exemple) → rouge. Non-régression de `send.mjs`.
  it('B2 — sans args → appel inchangé `[tool, hook, <event>]`', () => {
    const b = banc({ hook: '' });
    runBacklogHook('merge', { cwd: b.cwd, deps: b.deps });
    expect(b.calls.filter((c) => c.args[0] === b.backlogTool)[0].args).toEqual([b.backlogTool, 'hook', 'merge']);
  });

  // B3 — ⚠️ Mutation : ne pas rendre `out`, ou rendre `undefined` quand l'outil
  // est absent → rouge.
  it('B3 — out rend la sortie standard du bundle ; "" si l’outil est absent', () => {
    const sortie = '[backlog:hook] ship : borné à abc\n[backlog:hook] ship : rien à faire\n';
    const b = banc({ hook: sortie });
    const r = runBacklogHook('ship', { cwd: b.cwd, args: ['--upto', 'abc'], deps: b.deps });
    expect(r.out).toBe(sortie);
    expect(r.ran).toBe(true);
    const absent = banc();
    const r2 = runBacklogHook('ship', { cwd: absent.cwd, deps: absent.deps });
    expect(r2).toEqual({ ran: false, ids: [], out: '' });
  });
});

// ---------------------------------------------------------------------------
// SKILL-235 (§ Décision D2, « Partage de la séquence de commit ») : un message
// de commit optionnel — `backlog-transition.mjs start` committe en
// `chore(backlog): start <ID>` —, et le code du hook rendu, pour distinguer
// « échec » de « sans transition ». Les appelants existants (`send.mjs`,
// `deploy.mjs`) n'en passent pas : leur message reste `chore(backlog): <event>`.
describe('SKILL-235 — runBacklogHook : message optionnel et code du hook', () => {
  // ⚠️ Mutation : ignorer `message` → rouge.
  it('message personnalisé → le commit le porte, chemins inchangés', () => {
    const b = banc({ hook: '[backlog:hook] A-01 : todo → wip\n', backlogJson: BACKLOG });
    runBacklogHook('start', { cwd: b.cwd, args: ['A-01'], message: 'chore(backlog): start A-01', deps: b.deps });
    const [commit] = b.gitCalls('commit');
    expect(commit.args).toEqual(['commit', '-q', '--only', '-m', 'chore(backlog): start A-01', '--', 'backlog.json', 'specs/a-01.md']);
  });

  // ⚠️ Mutation : changer le défaut (ex. `chore(backlog): ${event} ${ids}`) → rouge.
  it('sans message → `chore(backlog): <event>`, comme avant', () => {
    const b = banc({ hook: '[backlog:hook] A-01 : wip → merged\n', backlogJson: BACKLOG });
    runBacklogHook('merge', { cwd: b.cwd, deps: b.deps });
    expect(b.gitCalls('commit')[0].args[4]).toBe('chore(backlog): merge');
  });

  // ⚠️ Mutation : ne pas rendre le code, ou rendre 0 sur un échec → rouge.
  it('le code du hook est rendu : 0 en succès, le code non nul en échec', () => {
    const ok = banc({ hook: '' });
    expect(runBacklogHook('merge', { cwd: ok.cwd, deps: ok.deps }).code).toBe(0);
    const ko = banc({ hook: '', state: { hookStatus: 3 } });
    expect(runBacklogHook('merge', { cwd: ko.cwd, deps: ko.deps }).code).toBe(3);
  });

  // Revue de SKILL-235, finding 2 : `start` exige « hook en échec → aucun
  // commit », alors que la séquence de `send`/`deploy` committe les ids lus
  // même sur un code non nul (« la séquence continue »). `commitSurEchec:
  // false` ferme ce cas pour `start` ; le défaut garde la conduite d'avant.
  // ⚠️ Mutation : ignorer `commitSurEchec` → un commit sur échec → rouge.
  it('commitSurEchec: false + hook en échec ayant émis une transition → ids rendus, aucun add ni commit', () => {
    const b = banc({ hook: '[backlog:hook] A-01 : todo → wip\n', backlogJson: BACKLOG, state: { hookStatus: 1 } });
    const r = runBacklogHook('start', { cwd: b.cwd, args: ['A-01'], commitSurEchec: false, deps: b.deps });
    expect(r.code).toBe(1);
    expect(r.ids).toEqual(['A-01']);
    expect(r.commit).toBeNull();
    expect(b.gitCalls('add')).toEqual([]);
    expect(b.gitCalls('commit')).toEqual([]);
  });

  // ⚠️ Mutation : faire de `commitSurEchec: false` le défaut → `send`/`deploy`
  // cessent de committer une transition émise avant l'échec → rouge.
  it('sans commitSurEchec → conduite d’avant : les ids lus sont commités malgré le code non nul', () => {
    const b = banc({ hook: '[backlog:hook] A-01 : wip → merged\n', backlogJson: BACKLOG, state: { hookStatus: 1 } });
    runBacklogHook('merge', { cwd: b.cwd, deps: b.deps });
    expect(b.gitCalls('commit')).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// SKILL-233 : les blocs bash des Étapes 4.5 et 4.6 de commands/send.md sont
// supprimés avec le pipeline en prose — côté `/send`, la référence devient le
// seul code. La parité avec un `sed` extrait n'a plus d'autre objet que celle
// de l'Étape 4.0 de deploy.md (flow-deploy-coherence) ; ici, le corpus est
// tenu sur des valeurs FIXES, celles que les deux `sed` rendaient.
describe('SKILL-184 / SKILL-233 — parseShipIds : grammaire tenue sur un corpus à valeurs fixes', () => {
  const corpus =
    [
      '[backlog:hook] SKILL-12 : wip → merged',
      '[backlog:hook] merge : rien à faire',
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

  // ⚠️ Mutation : changer la grammaire de parseShipIds (ex. `+` → `*`, ou
  // retirer l'ancre majuscule) → rouge.
  it('parseShipIds rend exactement les ids que la grammaire du sed retenait', () => {
    expect(parseShipIds(corpus)).toEqual(['SKILL-12', 'INFRA-3', 'COCKPIT-01-socle', 'A-b2', 'A1-1-B', 'SKILL-15', 'SKILL-18']);
  });
});
