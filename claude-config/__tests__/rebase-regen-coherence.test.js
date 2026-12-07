// Tests de l'outil tools/rebase/regen-generated.mjs (SKILL-158) et de son
// câblage dans /send, /sync, /sdd-run-ticket et prompts/impl-same.md.
//
// SDD (§ Tests, specs/skill-158.md) : chaque fonction exportée a ses cas —
// `classifyConflicts` (a1…a6), `hasConflictMarkers` (b1…b4), l'orchestrateur
// `main` (c…l) sur des dépôts git TEMPORAIRES (jamais le dépôt réel), puis la
// prose des quatre consommateurs (p1…p4).
//
// ⚠️ Chaque test de `main` asserte d'abord la liste RÉELLE des fichiers en
// conflit de sa fixture : le régime annoncé est constaté, pas présumé.
//
// ⚠️ L'outil backlog est passé par `--tool` et pointe sur le bundle SUIVI de ce
// dépôt (`tools/backlog/backlog.mjs`), jamais sur `~/.claude` : le test ne doit
// dépendre ni d'une installation locale ni de sa version.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, it, expect } from 'vitest';
import { readNormalized, extractSection, platir } from './helpers/prompt-blocks.js';
import { classifyConflicts, hasConflictMarkers } from '../tools/rebase/regen-generated.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const TOOL = path.join(REPO_ROOT, 'tools', 'rebase', 'regen-generated.mjs');
const BUNDLE = path.join(REPO_ROOT, 'tools', 'backlog', 'backlog.mjs');

const gitProbe = spawnSync('git', ['--version'], { encoding: 'utf8' });
const gitAvailable = !gitProbe.error && gitProbe.status === 0;
const itGit = gitAvailable ? it : it.skip;
const SKIP = gitAvailable
  ? ''
  : ' [SKIP: binaire `git` introuvable — ce test n’a RIEN vérifié, cf. specs/skill-158.md § Tests]';

const TIMEOUT = 60000;

// --- Helpers de fixture -------------------------------------------------------

const dirs = [];
afterEach(() => {
  while (dirs.length) {
    const d = dirs.pop();
    try {
      fs.rmSync(d, { recursive: true, force: true });
    } catch {
      // Windows : un fichier encore tenu ne doit pas faire rougir le test.
    }
  }
});

function run(cmd, args, cwd, env) {
  return spawnSync(cmd, args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, ...(env || {}) },
    timeout: 30000,
  });
}

function git(cwd, ...args) {
  const r = run('git', args, cwd);
  if (r.status !== 0) {
    throw new Error(`git ${args.join(' ')} → ${r.status}\n${r.stdout}\n${r.stderr}`);
  }
  return r.stdout;
}

// git sans assertion d'exit (ex. le rebase qui DOIT s'arrêter en conflit).
function gitRaw(cwd, ...args) {
  return run('git', args, cwd, { GIT_EDITOR: 'true' });
}

function backlog(cwd, ...args) {
  const r = run(process.execPath, [BUNDLE, ...args], cwd);
  if (r.status !== 0) {
    throw new Error(`backlog ${args.join(' ')} → ${r.status}\n${r.stdout}\n${r.stderr}`);
  }
  return r.stdout;
}

function commitAll(cwd, msg) {
  git(cwd, 'add', '-A');
  git(cwd, 'commit', '-q', '-m', msg);
}

// Dépôt jetable. `adopte` : projet backlog-as-data (backlog.json suivi).
function mkRepo({ adopte = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill158-'));
  dirs.push(dir);
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.name', 'fixture');
  git(dir, 'config', 'user.email', 'fixture@example.invalid');
  git(dir, 'config', 'commit.gpgsign', 'false');
  git(dir, 'config', 'core.autocrlf', 'false');
  fs.writeFileSync(path.join(dir, 'package.json'), '{ "name": "fixture" }\n');
  fs.writeFileSync(path.join(dir, 'README.md'), 'fixture\n');
  fs.mkdirSync(path.join(dir, 'specs'));
  if (adopte) {
    backlog(dir, 'snapshot');
  } else {
    fs.writeFileSync(path.join(dir, 'specs', 'backlog.md'), '# Backlog\n\n- item A\n');
  }
  commitAll(dir, 'base');
  return dir;
}

function conflits(cwd) {
  return git(cwd, 'diff', '--name-only', '--diff-filter=U')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .sort();
}

function staged(cwd) {
  return git(cwd, 'diff', '--cached', '--name-only')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .sort();
}

function gitPath(cwd, name) {
  return path.resolve(cwd, git(cwd, 'rev-parse', '--git-path', name).trim());
}

function rebaseEnCours(cwd) {
  return fs.existsSync(gitPath(cwd, 'rebase-merge')) || fs.existsSync(gitPath(cwd, 'rebase-apply'));
}

function outil(cwd, args = ['--tool', BUNDLE]) {
  return spawnSync(process.execPath, [TOOL, ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 45000,
    env: { ...process.env },
  });
}

// Branche `feat` (depuis base) qui crée `brancheIds`, main qui crée `mainIds`,
// puis rebase de feat sur main — qui doit s'arrêter.
function fixtureDeuxNew(mainIds, brancheIds) {
  const dir = mkRepo();
  git(dir, 'checkout', '-q', '-b', 'feat');
  for (const id of brancheIds) {
    backlog(dir, 'new', id, '--title', `ticket ${id}`);
    commitAll(dir, `chore(backlog): new ${id}`);
  }
  git(dir, 'checkout', '-q', 'main');
  for (const id of mainIds) {
    backlog(dir, 'new', id, '--title', `ticket ${id}`);
  }
  commitAll(dir, `chore(backlog): new ${mainIds.join(' ')}`);
  git(dir, 'checkout', '-q', 'feat');
  const rb = gitRaw(dir, 'rebase', 'main');
  expect(rb.status, 'le rebase de la fixture devait s’arrêter').not.toBe(0);
  return dir;
}

function writeScript(dir, name, body) {
  const p = path.join(dir, name);
  fs.writeFileSync(p, body);
  return p;
}

// --- classifyConflicts --------------------------------------------------------

describe('SKILL-158 — classifyConflicts', () => {
  it('(a1) backlog.json, backlog adopté → régénérable', () => {
    expect(classifyConflicts(['backlog.json'], { backlog: true, epics: false })).toEqual({
      regenerable: ['backlog.json'],
      blocking: [],
    });
  });

  it('(a2) les trois artefacts, backlog + epics adoptés → trois régénérables', () => {
    const r = classifyConflicts(['backlog.json', 'specs/backlog.md', 'epics.json'], {
      backlog: true,
      epics: true,
    });
    expect(r.regenerable.slice().sort()).toEqual(['backlog.json', 'epics.json', 'specs/backlog.md']);
    expect(r.blocking).toEqual([]);
  });

  it('(a3) backlog.json + specs/x.md → specs/x.md bloquant', () => {
    const r = classifyConflicts(['backlog.json', 'specs/x.md'], { backlog: true, epics: true });
    expect(r.blocking).toEqual(['specs/x.md']);
    expect(r.regenerable).toEqual(['backlog.json']);
  });

  it('(a4) liste vide → deux listes vides', () => {
    expect(classifyConflicts([], { backlog: true, epics: true })).toEqual({
      regenerable: [],
      blocking: [],
    });
  });

  it('(a5) specs/backlog.md, backlog NON adopté → bloquant', () => {
    expect(classifyConflicts(['specs/backlog.md'], { backlog: false, epics: false })).toEqual({
      regenerable: [],
      blocking: ['specs/backlog.md'],
    });
  });

  it('(a6) epics.json, backlog adopté mais epics non → bloquant', () => {
    expect(classifyConflicts(['epics.json'], { backlog: true, epics: false })).toEqual({
      regenerable: [],
      blocking: ['epics.json'],
    });
  });
});

// --- hasConflictMarkers -------------------------------------------------------

describe('SKILL-158 — hasConflictMarkers', () => {
  const avec = ['a', '<<<<<<< HEAD', 'b', '=======', 'c', '>>>>>>> 1234 (msg)', 'd'];

  it('(b1) les trois marqueurs → vrai', () => {
    expect(hasConflictMarkers(avec.join('\n'))).toBe(true);
  });

  it('(b2) idem en CRLF → vrai', () => {
    expect(hasConflictMarkers(avec.join('\r\n'))).toBe(true);
    expect(hasConflictMarkers('a\r\n=======\r\nb\r\n')).toBe(true);
  });

  it('(b3) `=======` en milieu de ligne, ou `<<<<<<<` sans espace final → faux', () => {
    expect(hasConflictMarkers('titre =======\nsuite\n')).toBe(false);
    expect(hasConflictMarkers('<<<<<<<\n')).toBe(false);
    expect(hasConflictMarkers('>>>>>>>\n')).toBe(false);
    expect(hasConflictMarkers('========\n')).toBe(false);
  });

  it('(b4) texte propre → faux', () => {
    expect(hasConflictMarkers('{\n  "a": 1\n}\n')).toBe(false);
  });
});

// --- main (orchestrateur, sur fixtures git) -----------------------------------

describe('SKILL-158 — main (orchestrateur)', () => {
  itGit(
    `(c) deux \`new\` concurrents → régénération, rebase terminé, les deux tickets${SKIP}`,
    () => {
      const dir = fixtureDeuxNew(['FIX-01'], ['FIX-02']);
      expect(conflits(dir)).toEqual(['backlog.json', 'specs/backlog.md']);

      const r = outil(dir);
      expect(r.status, r.stderr + r.stdout).toBe(0);
      expect(rebaseEnCours(dir)).toBe(false);

      const bj = fs.readFileSync(path.join(dir, 'backlog.json'), 'utf8');
      expect(bj).toContain('FIX-01');
      expect(bj).toContain('FIX-02');
      // Égalité byte-à-byte avec un snapshot frais : rien ne bouge.
      backlog(dir, 'snapshot');
      expect(git(dir, 'status', '--porcelain')).toBe('');
    },
    TIMEOUT
  );

  itGit(
    `(c′) seul backlog.json en conflit, specs/backlog.md fusionné mais périmé → les deux stagés${SKIP}`,
    () => {
      const dir = mkRepo();
      // Chaque côté régénère backlog.json SANS committer la vue md.
      git(dir, 'checkout', '-q', '-b', 'feat');
      backlog(dir, 'new', 'FIX-02', '--title', 'deux');
      git(dir, 'checkout', '--', 'specs/backlog.md');
      commitAll(dir, 'feat');
      git(dir, 'checkout', '-q', 'main');
      backlog(dir, 'new', 'FIX-01', '--title', 'un');
      git(dir, 'checkout', '--', 'specs/backlog.md');
      commitAll(dir, 'main');
      git(dir, 'checkout', '-q', 'feat');
      expect(gitRaw(dir, 'rebase', 'main').status).not.toBe(0);
      expect(conflits(dir)).toEqual(['backlog.json']);

      const r = outil(dir);
      expect(r.status, r.stderr + r.stdout).toBe(0);
      expect(rebaseEnCours(dir)).toBe(false);
      expect(git(dir, 'status', '--porcelain')).toBe('');
      const md = fs.readFileSync(path.join(dir, 'specs', 'backlog.md'), 'utf8');
      expect(md).toContain('FIX-01');
      expect(md).toContain('FIX-02');
    },
    TIMEOUT
  );

  itGit(
    `(d) deux commits successivement en conflit régénérable → les deux rejoués${SKIP}`,
    () => {
      const dir = fixtureDeuxNew(['FIX-01', 'FIX-04'], ['FIX-02', 'FIX-03']);
      expect(conflits(dir)).toEqual(['backlog.json', 'specs/backlog.md']);

      const r = outil(dir);
      expect(r.status, r.stderr + r.stdout).toBe(0);
      expect(rebaseEnCours(dir)).toBe(false);
      // Deux itérations : deux commits arrêtés en conflit, chacun régénéré.
      expect((r.stdout.match(/régénéré/g) || []).length).toBe(2);
      expect(git(dir, 'rev-list', '--count', 'main..HEAD').trim()).toBe('2');
      const bj = fs.readFileSync(path.join(dir, 'backlog.json'), 'utf8');
      for (const id of ['FIX-01', 'FIX-02', 'FIX-03', 'FIX-04']) expect(bj).toContain(id);
      backlog(dir, 'snapshot');
      expect(git(dir, 'status', '--porcelain')).toBe('');
    },
    TIMEOUT
  );

  // Conflit mixte : backlog.json + specs/backlog.md (régénérables) + specs/x.md.
  function fixtureMixte() {
    const dir = mkRepo();
    fs.writeFileSync(path.join(dir, 'specs', 'x.md'), 'ligne\n');
    commitAll(dir, 'x');
    git(dir, 'checkout', '-q', '-b', 'feat');
    backlog(dir, 'new', 'FIX-02', '--title', 'deux');
    fs.writeFileSync(path.join(dir, 'specs', 'x.md'), 'branche\n');
    commitAll(dir, 'feat');
    git(dir, 'checkout', '-q', 'main');
    backlog(dir, 'new', 'FIX-01', '--title', 'un');
    fs.writeFileSync(path.join(dir, 'specs', 'x.md'), 'main\n');
    commitAll(dir, 'main');
    git(dir, 'checkout', '-q', 'feat');
    expect(gitRaw(dir, 'rebase', 'main').status).not.toBe(0);
    return dir;
  }

  itGit(
    `(e) conflit mixte backlog.json + specs/x.md → exit 1, specs/x.md nommé, rien stagé, relance prescrite${SKIP}`,
    () => {
      const dir = fixtureMixte();
      const avant = conflits(dir);
      expect(avant).toEqual(['backlog.json', 'specs/backlog.md', 'specs/x.md']);
      const stagedAvant = staged(dir);

      const r = outil(dir);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('specs/x.md');
      // Le message dit quoi faire des artefacts restants : relancer l'outil,
      // pas `git rebase --continue` (refusé : backlog.json non fusionné).
      expect(r.stderr).toMatch(/relance cet outil/);
      expect(r.stderr).toMatch(/relance cet outil[^\n]*backlog\.json/);
      expect(rebaseEnCours(dir)).toBe(true);
      expect(conflits(dir)).toEqual(avant);
      expect(staged(dir)).toEqual(stagedAvant);
    },
    TIMEOUT
  );

  itGit(
    `(e′) conflit mixte : fichier bloquant résolu puis outil relancé → artefacts régénérés, rebase terminé${SKIP}`,
    () => {
      const dir = fixtureMixte();
      expect(conflits(dir)).toEqual(['backlog.json', 'specs/backlog.md', 'specs/x.md']);
      expect(outil(dir).status).toBe(1);

      fs.writeFileSync(path.join(dir, 'specs', 'x.md'), 'resolu\n');
      git(dir, 'add', 'specs/x.md');
      expect(conflits(dir)).toEqual(['backlog.json', 'specs/backlog.md']);

      const r = outil(dir);
      expect(r.status, r.stderr + r.stdout).toBe(0);
      expect(rebaseEnCours(dir)).toBe(false);
      const bj = fs.readFileSync(path.join(dir, 'backlog.json'), 'utf8');
      expect(bj).toContain('FIX-01');
      expect(bj).toContain('FIX-02');
      backlog(dir, 'snapshot');
      expect(git(dir, 'status', '--porcelain')).toBe('');
    },
    TIMEOUT
  );

  itGit(
    `(f) projet non adopté, specs/backlog.md manuscrit en conflit → exit 1, aucun backlog.json${SKIP}`,
    () => {
      const dir = mkRepo({ adopte: false });
      git(dir, 'checkout', '-q', '-b', 'feat');
      fs.writeFileSync(path.join(dir, 'specs', 'backlog.md'), '# Backlog\n\n- item B\n');
      commitAll(dir, 'feat');
      git(dir, 'checkout', '-q', 'main');
      fs.writeFileSync(path.join(dir, 'specs', 'backlog.md'), '# Backlog\n\n- item C\n');
      commitAll(dir, 'main');
      git(dir, 'checkout', '-q', 'feat');
      expect(gitRaw(dir, 'rebase', 'main').status).not.toBe(0);
      expect(conflits(dir)).toEqual(['specs/backlog.md']);

      const r = outil(dir);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('specs/backlog.md');
      // Rien à régénérer après résolution : la reprise est `git rebase --continue`.
      expect(r.stderr).toMatch(/git rebase --continue/);
      expect(r.stderr).not.toMatch(/relance cet outil/);
      expect(fs.existsSync(path.join(dir, 'backlog.json'))).toBe(false);
      expect(rebaseEnCours(dir)).toBe(true);
    },
    TIMEOUT
  );

  itGit(
    `(g) aucun rebase en cours → exit 1${SKIP}`,
    () => {
      const dir = mkRepo();
      const r = outil(dir);
      expect(r.status).toBe(1);
      expect(r.stderr).toMatch(/aucun rebase en cours/);
    },
    TIMEOUT
  );

  itGit(
    `(g′) rebase-apply présent (backend --apply) → exit 1 « backend non pris en charge »${SKIP}`,
    () => {
      const dir = mkRepo();
      git(dir, 'checkout', '-q', '-b', 'feat');
      backlog(dir, 'new', 'FIX-02', '--title', 'deux');
      commitAll(dir, 'feat');
      git(dir, 'checkout', '-q', 'main');
      backlog(dir, 'new', 'FIX-01', '--title', 'un');
      commitAll(dir, 'main');
      git(dir, 'checkout', '-q', 'feat');
      expect(gitRaw(dir, 'rebase', '--apply', 'main').status).not.toBe(0);
      expect(fs.existsSync(gitPath(dir, 'rebase-apply'))).toBe(true);

      const r = outil(dir);
      expect(r.status).toBe(1);
      expect(r.stderr).toMatch(/backend non pris en charge/);
      expect(fs.existsSync(gitPath(dir, 'rebase-apply'))).toBe(true);
    },
    TIMEOUT
  );

  itGit(
    `(g″) rebase arrêté sans fichier en conflit (exec en échec) → exit 1${SKIP}`,
    () => {
      const dir = mkRepo();
      git(dir, 'checkout', '-q', '-b', 'feat');
      fs.writeFileSync(path.join(dir, 'a.txt'), 'a\n');
      commitAll(dir, 'feat');
      git(dir, 'checkout', '-q', 'main');
      fs.writeFileSync(path.join(dir, 'b.txt'), 'b\n');
      commitAll(dir, 'main');
      git(dir, 'checkout', '-q', 'feat');
      expect(gitRaw(dir, 'rebase', '--exec', 'false', 'main').status).not.toBe(0);
      expect(fs.existsSync(gitPath(dir, 'rebase-merge'))).toBe(true);
      expect(conflits(dir)).toEqual([]);

      const r = outil(dir);
      expect(r.status).toBe(1);
      expect(fs.existsSync(gitPath(dir, 'rebase-merge'))).toBe(true);
    },
    TIMEOUT
  );

  itGit(
    `(h) commit ne touchant que backlog.json, rendu vide par la régénération → abandonné${SKIP}`,
    () => {
      const dir = mkRepo();
      git(dir, 'checkout', '-q', '-b', 'feat');
      // backlog.json réécrit pour un ticket dont la spec n'est PAS committée.
      backlog(dir, 'new', 'FIX-02', '--title', 'deux');
      git(dir, 'add', 'backlog.json');
      git(dir, 'commit', '-q', '-m', 'feat: backlog.json seul');
      fs.rmSync(path.join(dir, 'specs', 'fix-02.md'), { force: true });
      git(dir, 'checkout', '--', 'specs/backlog.md');
      expect(git(dir, 'status', '--porcelain')).toBe('');
      git(dir, 'checkout', '-q', 'main');
      backlog(dir, 'new', 'FIX-01', '--title', 'un');
      commitAll(dir, 'main');
      git(dir, 'checkout', '-q', 'feat');
      expect(gitRaw(dir, 'rebase', 'main').status).not.toBe(0);
      expect(conflits(dir)).toEqual(['backlog.json']);

      const r = outil(dir);
      expect(r.status, r.stderr + r.stdout).toBe(0);
      expect(rebaseEnCours(dir)).toBe(false);
      expect(git(dir, 'rev-list', '--count', 'main..HEAD').trim()).toBe('0');
    },
    TIMEOUT
  );

  itGit(
    `(i) --tool vers un chemin inexistant → exit 1, rebase toujours en cours${SKIP}`,
    () => {
      const dir = fixtureDeuxNew(['FIX-01'], ['FIX-02']);
      expect(conflits(dir)).toEqual(['backlog.json', 'specs/backlog.md']);
      const r = outil(dir, ['--tool', path.join(dir, 'absent.mjs')]);
      expect(r.status).toBe(1);
      expect(rebaseEnCours(dir)).toBe(true);
    },
    TIMEOUT
  );

  itGit(
    `(i′) --tool qui sort en 1 avec un message sur stderr → exit 1, message relayé${SKIP}`,
    () => {
      const dir = fixtureDeuxNew(['FIX-01'], ['FIX-02']);
      expect(conflits(dir)).toEqual(['backlog.json', 'specs/backlog.md']);
      const fake = writeScript(
        dir,
        '.fake-echec.mjs',
        "process.stderr.write('ticket invalide : specs/zz.md\\n'); process.exit(1);\n"
      );
      const r = outil(dir, ['--tool', fake]);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('ticket invalide : specs/zz.md');
      expect(rebaseEnCours(dir)).toBe(true);
    },
    TIMEOUT
  );

  itGit(
    `(i″) garde anti-boucle : outil qui laisse un fichier suivi non stagé → exit 1 sans boucler${SKIP}`,
    () => {
      const dir = fixtureDeuxNew(['FIX-01'], ['FIX-02']);
      expect(conflits(dir)).toEqual(['backlog.json', 'specs/backlog.md']);
      // Réécrit les artefacts SANS marqueurs, mais salit un fichier suivi hors
      // de l'ensemble à stager : `--continue` est refusé, le rebase reste
      // arrêté sur le MÊME commit.
      const fake = writeScript(
        dir,
        '.fake-sale.mjs',
        [
          "import fs from 'node:fs';",
          "fs.writeFileSync('backlog.json', '{}\\n');",
          "fs.writeFileSync('specs/backlog.md', 'vue\\n');",
          "fs.appendFileSync('README.md', 'sale\\n');",
          '',
        ].join('\n')
      );
      const t0 = Date.now();
      const r = outil(dir, ['--tool', fake]);
      expect(r.error, 'l’outil a dépassé son temps : boucle').toBeUndefined();
      expect(r.status).toBe(1);
      expect(r.stderr).toMatch(/anti-boucle/);
      expect(Date.now() - t0).toBeLessThan(40000);
      expect(rebaseEnCours(dir)).toBe(true);
    },
    TIMEOUT
  );

  itGit(
    `(j) drapeau inconnu, --tool sans valeur, positionnel superflu → exit non nul, aucun effet${SKIP}`,
    () => {
      const dir = fixtureDeuxNew(['FIX-01'], ['FIX-02']);
      const avant = conflits(dir);
      expect(avant).toEqual(['backlog.json', 'specs/backlog.md']);
      const bjAvant = fs.readFileSync(path.join(dir, 'backlog.json'), 'utf8');
      for (const args of [
        ['--tool', BUNDLE, '--inconnu'],
        ['--tool'],
        ['--tool', BUNDLE, 'superflu'],
        ['--tool', '--inconnu'],
      ]) {
        const r = outil(dir, args);
        expect(r.status, `args ${JSON.stringify(args)}`).not.toBe(0);
        expect(conflits(dir)).toEqual(avant);
        expect(fs.readFileSync(path.join(dir, 'backlog.json'), 'utf8')).toBe(bjAvant);
        expect(rebaseEnCours(dir)).toBe(true);
      }
    },
    TIMEOUT
  );

  itGit(
    `(k) conflit epics.json avec specs/epics/ suivi → epic epic-snapshot, exit 0${SKIP}`,
    () => {
      const dir = mkRepo();
      backlog(dir, 'epic', 'new', 'EP-A', '--title', 'epic a');
      commitAll(dir, 'epic a');
      git(dir, 'checkout', '-q', '-b', 'feat');
      backlog(dir, 'epic', 'new', 'EP-C', '--title', 'epic c');
      commitAll(dir, 'feat');
      git(dir, 'checkout', '-q', 'main');
      backlog(dir, 'epic', 'new', 'EP-B', '--title', 'epic b');
      commitAll(dir, 'main');
      git(dir, 'checkout', '-q', 'feat');
      expect(gitRaw(dir, 'rebase', 'main').status).not.toBe(0);
      expect(conflits(dir)).toEqual(['epics.json']);

      const r = outil(dir);
      expect(r.status, r.stderr + r.stdout).toBe(0);
      expect(rebaseEnCours(dir)).toBe(false);
      const ej = fs.readFileSync(path.join(dir, 'epics.json'), 'utf8');
      for (const id of ['EP-A', 'EP-B', 'EP-C']) expect(ej).toContain(id);
      expect(git(dir, 'status', '--porcelain')).toBe('');
    },
    TIMEOUT
  );

  itGit(
    `(k′) conflit epics.json SANS specs/epics/ (projet adopté) → bloquant, exit 1, fichier intact${SKIP}`,
    () => {
      // epics.json étranger au backlog : suivi, mais aucun specs/epics/ sur HEAD.
      const dir = mkRepo();
      fs.writeFileSync(path.join(dir, 'epics.json'), '{ "a": 1 }\n');
      commitAll(dir, 'epics.json étranger');
      git(dir, 'checkout', '-q', '-b', 'feat');
      fs.writeFileSync(path.join(dir, 'epics.json'), '{ "a": 2 }\n');
      commitAll(dir, 'feat');
      git(dir, 'checkout', '-q', 'main');
      fs.writeFileSync(path.join(dir, 'epics.json'), '{ "a": 3 }\n');
      commitAll(dir, 'main');
      git(dir, 'checkout', '-q', 'feat');
      expect(gitRaw(dir, 'rebase', 'main').status).not.toBe(0);
      expect(conflits(dir)).toEqual(['epics.json']);
      expect(fs.existsSync(path.join(dir, 'specs', 'epics'))).toBe(false);
      const avant = fs.readFileSync(path.join(dir, 'epics.json'), 'utf8');

      const r = outil(dir);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain('epics.json');
      expect(fs.readFileSync(path.join(dir, 'epics.json'), 'utf8')).toBe(avant);
      expect(conflits(dir)).toEqual(['epics.json']);
      expect(rebaseEnCours(dir)).toBe(true);
    },
    TIMEOUT
  );

  itGit(
    `(l) lancé depuis un sous-dossier → même résultat que depuis la racine${SKIP}`,
    () => {
      const dir = fixtureDeuxNew(['FIX-01'], ['FIX-02']);
      expect(conflits(dir)).toEqual(['backlog.json', 'specs/backlog.md']);
      const r = outil(path.join(dir, 'specs'));
      expect(r.status, r.stderr + r.stdout).toBe(0);
      expect(rebaseEnCours(dir)).toBe(false);
      const bj = fs.readFileSync(path.join(dir, 'backlog.json'), 'utf8');
      expect(bj).toContain('FIX-01');
      expect(bj).toContain('FIX-02');
      expect(fs.existsSync(path.join(dir, 'specs', 'backlog.json'))).toBe(false);
      expect(git(dir, 'status', '--porcelain')).toBe('');
    },
    TIMEOUT
  );
});

// --- Prose des consommateurs --------------------------------------------------

describe('SKILL-158 — câblage dans la prose', () => {
  function section(file, re) {
    const raw = readNormalized(REPO_ROOT, file);
    const s = extractSection(raw, re);
    expect(s, `${file} : section ${re} introuvable`).not.toBeNull();
    return platir(s);
  }

  // SKILL-233 : l'Étape 3 de send.md (pipeline en prose) est supprimée — le
  // rebase et l'appel de l'outil sont joués par `tools/flow/send.mjs`, gardé
  // par flow-send-coherence (« conflit, outil regen absent → 4 », « conflit hors
  // artefacts générés → 4 », « conflit résolu par regen → … 0 »). La prose
  // garde le nom de l'outil, l'arrêt et la relance, dans la section du script ;
  // l'exception de la ligne d'exit des Règles strictes tombe avec l'étape.
  it('(p1) send.md § Pipeline `send.mjs` nomme l’outil, l’arrêt sur `4` et la relance', () => {
    const p = section('commands/send.md', /^## Pipeline `send\.mjs`/);
    expect(p).toContain('regen-generated.mjs');
    expect(p).toMatch(/\*\*stopper/);
    // Conflit mixte : après résolution des fichiers bloquants, on RELANCE l'outil.
    expect(p).toMatch(/Sur `4`[^]*relancer l['’]outil/);
  });

  it('(p2) sync.md § Étape 2 nomme l’outil et garde l’arrêt ; § Règles strictes porte l’exception', () => {
    const e2 = section('commands/sync.md', /^## Étape 2 — Rebase sur main/);
    expect(e2).toContain('regen-generated.mjs');
    expect(e2).toMatch(/\*\*stopper/);
    expect(e2).toMatch(/relancer l['’]outil/);
    const regles = section('commands/sync.md', /^## Règles strictes/);
    expect(regles).toMatch(/Exit code non-zéro[^]*regen-generated\.mjs/);
  });

  // SKILL-233 : l'Étape 6.7 lance toujours le script — plus de commandes de
  // send.md jouées à la main, donc plus de préfixe `cd` à étendre à l'outil.
  it('(p3) sdd-run-ticket.md § Étape 6.7 : plus de `git show main:<fichier>`, l’outil joué par le script, `4` = vrai conflit', () => {
    const s = section('commands/sdd-run-ticket.md', /^## Étape 6\.7 — Intégration/);
    expect(s).not.toContain('git show main:<fichier>');
    expect(s).toMatch(/le script le résout lui-même \(`regen-generated\.mjs`\)/);
    expect(s).toMatch(/Code `4` → un vrai conflit → \*\*arrête et signale\*\*/);
  });

  it('(p4) impl-same.md Étape 0.1 nomme l’outil', () => {
    const s = section('prompts/impl-same.md', /^## Étape 0\.1/);
    expect(s).toContain('regen-generated.mjs');
    // Conflit mixte : jamais `backlog.json` repris de main — on relance l'outil.
    expect(s).toMatch(/relance l['’]outil/);
  });
});
