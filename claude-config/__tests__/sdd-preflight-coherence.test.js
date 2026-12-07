// Tests de l'outil autonome tools/sdd/preflight.mjs (SKILL-13, étendu SKILL-14).
//
// SDD (D3, specs/skill-13.md ; D3, specs/skill-14.md) : le CLAUDE.md global
// impose de LISTER les cas de test de chaque fonction exportée, orchestrateur
// CLI compris. Ce fichier couvre EXHAUSTIVEMENT les cas (a)…(g) de
// specs/skill-13.md D3 pour resolveTicket, resolveTargetRoot, determineMode,
// deriveWorktreePath, checkSpecOnMain et main(argv) verbe `resolve` — PUIS les
// cas (a)…(k) de specs/skill-14.md D3 pour locateImplementer et main(argv)
// verbe `locate` — sur des arborescences `specs/` de FIXTURES TEMPORAIRES
// (jamais le repo réel), comme la spec l'exige.
//
// ⚠️ SKILL-14 : les nouveaux cas (locateImplementer, verbe `locate`) doivent
// RATER D'ABORD (le verbe n'existe pas encore) — étape 2 du SDD. Les cas
// SKILL-13 existants (resolveTicket, resolve, etc.) doivent rester VERTS tout
// du long (D3 cas (k) — garde anti-régression du dispatcher).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, it, expect } from 'vitest';

import {
  toPosixPath,
  normalizePath,
  resolveTicket,
  resolveTargetRoot,
  determineMode,
  deriveWorktreePath,
  checkSpecOnMain,
  locateImplementer,
  branchRange,
  stepsFor,
  freshnessOf,
  defaultRun,
  checkoutPrincipal,
  lireDependances,
  classerDependances,
  parseEscalationsLine,
  diffEscalations,
  main,
} from '../tools/sdd/preflight.mjs';

// --- Utilitaires de fixtures ------------------------------------------------

const tmps = [];
function mkTmp(prefix = 'sdd-preflight-') {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmps.push(d);
  return d;
}

// Helper de COMPARAISON de chemins réutilisant la vraie fonction exportée
// `normalizePath` (pas de réimplémentation dupliquée). L'oracle INDÉPENDANT de
// `normalizePath`/`toPosixPath` — celui qui ne les fait pas passer par
// eux-mêmes des deux côtés d'une assertion — vit dans le describe dédié
// « toPosixPath / normalizePath » plus bas, en égalité de chaîne exacte.
const norm = normalizePath;

function writeSpec(root, relFile, frontmatter, { crlf = false, body = '# body\n' } = {}) {
  const abs = path.join(root, relFile);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  let content = '---\n' + frontmatter + '\n---\n\n' + body;
  if (crlf) content = content.replace(/\n/g, '\r\n');
  fs.writeFileSync(abs, content);
  return abs;
}

function gitAvailable() {
  const r = spawnSync('git', ['--version']);
  return !r.error && r.status === 0;
}
const itGit = gitAvailable() ? it : it.skip;

// git init minimal dans un répertoire DÉJÀ EXISTANT (nom imposé par
// l'appelant, ex. `.claude`) — le symbolic-ref avant le premier commit
// garantit la branche `main` quelle que soit la version de git (défaut
// master vs main).
function initRepoAt(root) {
  fs.mkdirSync(root, { recursive: true });
  spawnSync('git', ['init', root]);
  spawnSync('git', ['-C', root, 'symbolic-ref', 'HEAD', 'refs/heads/main']);
  spawnSync('git', ['-C', root, 'config', 'user.email', 't@example.com']);
  spawnSync('git', ['-C', root, 'config', 'user.name', 'Test']);
  spawnSync('git', ['-C', root, 'config', 'commit.gpgsign', 'false']);
  return root;
}

// Init d'un dépôt git de fixture jetable (nom choisi par mkTmp) — dérive de
// initRepoAt() pour que toute évolution de la recette (ex. un futur `git
// config` ajouté après coup) profite aux DEUX helpers sans double entretien.
function initRepo() {
  return initRepoAt(mkTmp('sdd-git-'));
}
function commitAll(root, msg = 'init') {
  spawnSync('git', ['-C', root, 'add', '-A']);
  spawnSync('git', ['-C', root, 'commit', '-m', msg, '--no-gpg-sign']);
}

// Frontmatter d'un ticket maturé, exec au niveau 0.
function ticketFM(id, over = {}) {
  const f = {
    id,
    title: 'x',
    type: 'ticket',
    status: 'todo',
    priority: 'should',
    model: 'opus',
    effort: 'ultrathink',
    review: 'deep',
    matured: '2026-07-22',
    ...over,
  };
  return [
    `id: ${f.id}`,
    `title: ${f.title}`,
    `type: ${f.type}`,
    `status: ${f.status}`,
    `priority: ${f.priority}`,
    `model: ${f.model}`,
    `effort: ${f.effort}`,
    `review: ${f.review}`,
    `matured: ${f.matured}`,
  ].join('\n');
}

let savedHome;
let savedUserProfile;
beforeEach(() => {
  savedHome = process.env.HOME;
  savedUserProfile = process.env.USERPROFILE;
});
afterEach(() => {
  if (savedHome === undefined) delete process.env.HOME;
  else process.env.HOME = savedHome;
  if (savedUserProfile === undefined) delete process.env.USERPROFILE;
  else process.env.USERPROFILE = savedUserProfile;
  for (const d of tmps.splice(0)) {
    try {
      fs.rmSync(d, { recursive: true, force: true });
    } catch {
      /* best effort */
    }
  }
});
function setHome(dir) {
  process.env.HOME = dir;
  process.env.USERPROFILE = dir;
}

// ============================================================================
// toPosixPath / normalizePath — oracle INDÉPENDANT (égalité de chaîne exacte)
// ============================================================================
//
// Ces deux fonctions sont EXPORTÉES → le CLAUDE.md global impose un test dédié
// (D3 : « un test manquant sur une fonction exportée est une régression »). Les
// assertions ci-dessous sont en égalité EXACTE, jamais round-trippées à travers
// la fonction testée : c'est ce qui rend falsifiables l'invariant de casse
// (critique sous Linux CI) et la branche MSYS `/c/…` → `c:/…` que les fixtures
// natives `mkdtempSync` n'atteignent jamais.
describe('toPosixPath(p)', () => {
  it('convertit les backslashes en `/` en PRÉSERVANT la casse du lecteur', () => {
    expect(toPosixPath('C:\\Users\\Moi\\Proj')).toBe('C:/Users/Moi/Proj');
  });

  it('branche MSYS `/c/…` → `c:/…` (drive collé, casse d’entrée conservée)', () => {
    expect(toPosixPath('/c/Users/moi')).toBe('c:/Users/moi');
    expect(toPosixPath('/C/Users/moi')).toBe('C:/Users/moi');
  });

  it('strippe le(s) slash(es) final(aux)', () => {
    expect(toPosixPath('/c/Users/moi/')).toBe('c:/Users/moi');
    expect(toPosixPath('C:\\Users\\moi\\')).toBe('C:/Users/moi');
  });

  it('chaîne vide / falsy → ""', () => {
    expect(toPosixPath('')).toBe('');
    expect(toPosixPath(undefined)).toBe('');
  });
});

describe('normalizePath(p)', () => {
  it('minuscule le LECTEUR uniquement, JAMAIS les segments hors-lecteur', () => {
    // L'invariant de sécurité : `Moi`/`Proj` restent capitalisés. Une
    // « simplification » qui minusculerait tout le chemin ferait rougir ceci.
    expect(normalizePath('C:/Users/Moi/Proj')).toBe('c:/Users/Moi/Proj');
    expect(normalizePath('C:\\Users\\Moi')).toBe('c:/Users/Moi');
  });

  it('réconcilie MSYS et backslashes en une seule forme comparable', () => {
    expect(normalizePath('/C/Users/moi')).toBe('c:/Users/moi');
    expect(normalizePath('C:\\Users\\moi\\')).toBe('c:/Users/moi');
  });

  it('deux chemins POSIX ne différant QUE par la casse d’un segment hors-lecteur restent DISTINCTS', () => {
    // Scénario Linux CI : deux repos distincts `Proj` vs `proj`. Si
    // normalizePath minusculait tout, ces deux valeurs deviendraient égales et
    // determineMode renverrait à tort same-repo.
    expect(normalizePath('/home/moi/Proj')).not.toBe(normalizePath('/home/moi/proj'));
  });

  it('deux chemins ne différant QUE par la casse du LECTEUR sont ÉGAUX', () => {
    expect(normalizePath('C:/x/y')).toBe(normalizePath('c:/x/y'));
  });
});

// ============================================================================
// resolveTicket(root, id)
// ============================================================================
describe('resolveTicket(root, id)', () => {
  it('(a) ticket présent (type: ticket + id) → objet complet', () => {
    const root = mkTmp();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    const r = resolveTicket(root, 'FOO-01');
    expect(r).not.toBeNull();
    expect(r.file).toBe('specs/foo-01.md');
    expect(r.status).toBe('todo');
    expect(r.priority).toBe('should');
    expect(r.model).toBe('opus');
    expect(r.effort).toBe('ultrathink');
    expect(r.review).toBe('deep');
    expect(r.matured).toBe('2026-07-22');
  });

  it('(b) fichier au nom NON déductible de l’ID, trouvé par scan du frontmatter', () => {
    const root = mkTmp();
    writeSpec(root, 'specs/weird-name-xyz.md', ticketFM('FOO-01'));
    const r = resolveTicket(root, 'FOO-01');
    expect(r).not.toBeNull();
    expect(r.file).toBe('specs/weird-name-xyz.md');
  });

  it('(c) type != ticket est ignoré', () => {
    const root = mkTmp();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01', { type: 'epic' }));
    expect(resolveTicket(root, 'FOO-01')).toBeNull();
  });

  it('(d) id absent → null', () => {
    const root = mkTmp();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    expect(resolveTicket(root, 'BAR-99')).toBeNull();
  });

  it('(e) clé du bloc exec: (model/effort/review) lue malgré l’indentation', () => {
    const root = mkTmp();
    const fm = [
      'id: FOO-01',
      'type: ticket',
      'status: todo',
      'priority: should',
      'exec:',
      '  model: sonnet',
      '  effort: think-hard',
      '  review: light',
      '  matured: 2026-07-22',
    ].join('\n');
    writeSpec(root, 'specs/foo-01.md', fm);
    const r = resolveTicket(root, 'FOO-01');
    expect(r).not.toBeNull();
    expect(r.model).toBe('sonnet');
    expect(r.effort).toBe('think-hard');
    expect(r.review).toBe('light');
    expect(r.matured).toBe('2026-07-22');
  });

  it('(f) CRLF toléré (fixture avec \\r\\n)', () => {
    const root = mkTmp();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'), { crlf: true });
    const r = resolveTicket(root, 'FOO-01');
    expect(r).not.toBeNull();
    expect(r.status).toBe('todo');
    expect(r.model).toBe('opus');
    expect(r.review).toBe('deep');
  });

  it('(g) review absent → champ vide (défaut posé par le consommateur, pas ici)', () => {
    const root = mkTmp();
    const fm = [
      'id: FOO-01',
      'type: ticket',
      'status: todo',
      'priority: should',
      'model: opus',
      'effort: ultrathink',
      'matured: 2026-07-22',
    ].join('\n');
    writeSpec(root, 'specs/foo-01.md', fm);
    const r = resolveTicket(root, 'FOO-01');
    expect(r).not.toBeNull();
    expect(r.review).toBe('');
  });

  it('scanne récursivement les sous-dossiers de specs/', () => {
    const root = mkTmp();
    writeSpec(root, 'specs/sub/deep/foo-01.md', ticketFM('FOO-01'));
    const r = resolveTicket(root, 'FOO-01');
    expect(r).not.toBeNull();
    expect(r.file).toBe('specs/sub/deep/foo-01.md');
  });

  it('specs/ absent → null (pas d’exception)', () => {
    const root = mkTmp();
    expect(resolveTicket(root, 'FOO-01')).toBeNull();
  });
});

// ============================================================================
// resolveTargetRoot(sessionRoot, id, repoFlag)
// ============================================================================
describe('resolveTargetRoot(sessionRoot, id, repoFlag)', () => {
  it('(a) ticket dans sessionRoot → cette racine, source: "session"', () => {
    const session = mkTmp('sdd-session-');
    setHome(mkTmp('sdd-home-'));
    writeSpec(session, 'specs/foo-01.md', ticketFM('FOO-01'));
    const r = resolveTargetRoot(session, 'FOO-01', null);
    expect(r).not.toBeNull();
    expect(norm(r.targetRoot)).toBe(norm(session));
    expect(r.source).toBe('session');
    // P4 (SKILL-150) : trouvé dans la seule session → aucune collision.
    expect(r.alsoInHarness).toBe(false);
  });

  it('(b) absent de session, présent dans $HOME/.claude → source: "harness"', () => {
    const session = mkTmp('sdd-session-');
    const home = mkTmp('sdd-home-');
    setHome(home);
    writeSpec(path.join(home, '.claude'), 'specs/foo-01.md', ticketFM('FOO-01'));
    const r = resolveTargetRoot(session, 'FOO-01', null);
    expect(r).not.toBeNull();
    expect(norm(r.targetRoot)).toBe(norm(path.join(home, '.claude')));
    expect(r.source).toBe('harness');
    // P4 (SKILL-150) : trouvé dans le seul harnais → résolution déterministe,
    // aucune collision (D2 : « aucune gate »).
    expect(r.alsoInHarness).toBe(false);
  });

  // P1 (SKILL-150, niveau fonction) — la fin du court-circuit : la session
  // trouvée n'empêche plus de regarder le harnais.
  // ⚠️ Mutation témoin : rétablir le `return` sur la session AVANT le scan du
  // harnais (`alsoInHarness` forcé à `false`) → rouge.
  it('(f) présent dans la session ET dans $HOME/.claude → session retenue, alsoInHarness: true', () => {
    const session = mkTmp('sdd-session-');
    const home = mkTmp('sdd-home-');
    setHome(home);
    writeSpec(session, 'specs/foo-01.md', ticketFM('FOO-01'));
    writeSpec(path.join(home, '.claude'), 'specs/foo-01.md', ticketFM('FOO-01'));
    const r = resolveTargetRoot(session, 'FOO-01', null);
    expect(r).not.toBeNull();
    expect(norm(r.targetRoot)).toBe(norm(session));
    expect(r.source).toBe('session');
    expect(r.alsoInHarness).toBe(true);
  });

  it('(c) repoFlag fourni et valide → cette racine, source: "flag"', () => {
    const session = mkTmp('sdd-session-');
    const flag = mkTmp('sdd-flag-');
    setHome(mkTmp('sdd-home-'));
    // Le ticket est AUSSI dans la session : le flag doit néanmoins l'emporter.
    writeSpec(session, 'specs/foo-01.md', ticketFM('FOO-01'));
    writeSpec(flag, 'specs/foo-01.md', ticketFM('FOO-01'));
    const r = resolveTargetRoot(session, 'FOO-01', flag);
    expect(r).not.toBeNull();
    expect(norm(r.targetRoot)).toBe(norm(flag));
    expect(r.source).toBe('flag');
    // SKILL-150 : avec `repoFlag`, le harnais n'est jamais scanné.
    expect(r.alsoInHarness).toBe(false);
  });

  it('(d) repoFlag fourni mais ticket absent → null, SANS fallback harness', () => {
    const session = mkTmp('sdd-session-');
    const flag = mkTmp('sdd-flag-'); // pas de ticket ici
    const home = mkTmp('sdd-home-');
    setHome(home);
    // Le ticket EXISTE dans le harness : la preuve du « pas de fallback » est
    // qu'on renvoie quand même null (le flag désactive toute autre recherche).
    writeSpec(path.join(home, '.claude'), 'specs/foo-01.md', ticketFM('FOO-01'));
    const r = resolveTargetRoot(session, 'FOO-01', flag);
    expect(r).toBeNull();
  });

  it('(e) introuvable partout → null', () => {
    const session = mkTmp('sdd-session-');
    setHome(mkTmp('sdd-home-')); // home sans .claude/specs
    const r = resolveTargetRoot(session, 'FOO-01', null);
    expect(r).toBeNull();
  });

  it('ne confond pas harness et session quand ils sont identiques', () => {
    // session == $HOME/.claude et le ticket n'y est pas : pas de double-scan.
    const home = mkTmp('sdd-home-');
    setHome(home);
    const session = path.join(home, '.claude');
    fs.mkdirSync(session, { recursive: true });
    const r = resolveTargetRoot(session, 'FOO-01', null);
    expect(r).toBeNull();
    // P6 (SKILL-150) : le ticket PRÉSENT dans une session qui EST le harnais —
    // une seule racine, donc aucune collision. La garde
    // `normalizePath(harness) !== normalizePath(sessionRoot)` est conservée.
    // ⚠️ Mutation témoin : retirer cette garde du calcul de `alsoInHarness`
    // → rouge (la racine se « collisionne » avec elle-même).
    writeSpec(session, 'specs/foo-01.md', ticketFM('FOO-01'));
    const r2 = resolveTargetRoot(session, 'FOO-01', null);
    expect(r2).not.toBeNull();
    expect(r2.source).toBe('session');
    expect(r2.alsoInHarness).toBe(false);
  });
});

// ============================================================================
// main(argv) — dépôt deviné : `resolve` ÉCHOUE (SKILL-236, D1/D2 ; supersède
// le champ `ambiguous` de SKILL-150, qui armait une gate dans deux skills)
// ============================================================================
describe('main(argv) — dépôt deviné : `resolve` échoue sans `--repo` (SKILL-236)', () => {
  // Deux dépôts git distincts, chacun porteur de FOO-01 : la session et le
  // harnais `$HOME/.claude`.
  function collision() {
    const home = mkTmp('sdd-home-');
    setHome(home);
    const harness = initRepoAt(path.join(home, '.claude'));
    writeSpec(harness, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(harness);
    const session = initRepo();
    writeSpec(session, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(session);
    return { harness, session };
  }

  // P1 inversé (SKILL-236, D1) — la collision n'est plus une donnée qu'un
  // skill transforme en question : l'outil refuse, et nomme les deux copies
  // et les deux relances.
  // ⚠️ Mutation témoin : rétablir le retour `0` dans le cas ambigu → rouge ici.
  // Décider l'ambiguïté sans comparer les `--git-common-dir` (sur le seul
  // `alsoInHarness`) → rouge sur P2.
  itGit('P1 — id dans la session ET dans un harnais d’un AUTRE dépôt git → code 1, les deux copies et `--repo` nommés', () => {
    const { harness, session } = collision();
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', session]);
    expect(r.code, `stdout: ${r.stdout}`).toBe(1);
    expect(r.stdout || '').toBe('');
    // Séparateurs et casse du LECTEUR seuls, comme `normalizePath`.
    const plat = r.stderr.replace(/\\/g, '/').replace(/([A-Za-z]):\//g, (_m, d) => d.toLowerCase() + ':/');
    for (const racine of [session, harness]) {
      const spec = norm(path.join(racine, 'specs', 'foo-01.md'));
      expect(plat, `stderr ne nomme pas ${spec} :\n${r.stderr}`).toContain(spec);
    }
    expect(r.stderr).toContain('--repo');
  });

  // Les deux relances que le message nomme aboutissent, chacune sur SA racine.
  // ⚠️ Mutation témoin : contrôler l'ambiguïté aussi sous `--repo` → rouge.
  itGit('P1b — même collision, `--repo` sur l’une ou l’autre racine → code 0, `targetRoot` = cette racine', () => {
    const { harness, session } = collision();
    for (const racine of [session, harness]) {
      const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', session, '--repo', racine]);
      expect(r.code, `--repo ${racine} — stderr: ${r.stderr}`).toBe(0);
      const out = JSON.parse(r.stdout);
      expect(norm(out.targetRoot)).toBe(norm(racine));
      expect(out.source).toBe('flag');
      expect(out).not.toHaveProperty('ambiguous');
    }
  });

  // P2 — même dépôt, deux arbres : une session ouverte dans un worktree de
  // `claude-config` trouve le ticket dans son worktree ET dans le checkout
  // `$HOME/.claude`. Sans la comparaison des dépôts, chaque `SKILL-NN` lancé
  // depuis un tel worktree ferait échouer `resolve`.
  // ⚠️ Mutation témoin : décider l'ambiguïté sur `alsoInHarness` seul → rouge.
  itGit('P2 — id dans un worktree de session ET dans le harnais du MÊME dépôt git → code 0, session retenue', () => {
    const home = mkTmp('sdd-home-');
    setHome(home);
    const harness = initRepoAt(path.join(home, '.claude'));
    writeSpec(harness, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(harness);
    const wt = path.join(mkTmp('sdd-wtroot-'), 'session-wt');
    const add = spawnSync('git', ['-C', harness, 'worktree', 'add', wt, '-b', 'session-branch']);
    expect(add.status, `git worktree add a échoué: ${add.stderr}`).toBe(0);
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', wt]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(norm(out.targetRoot)).toBe(norm(wt));
    expect(out.source).toBe('session');
    expect(out).not.toHaveProperty('ambiguous');
  });

  // P3 — l'utilisateur a NOMMÉ le dépôt : rien n'a été deviné.
  // ⚠️ Mutation témoin : faire scanner le harnais aussi sous `--repo` et
  // échouer sur la collision → rouge.
  itGit('P3 — `--repo` fourni, id aussi dans la session et le harnais → code 0, source: "flag"', () => {
    const home = mkTmp('sdd-home-');
    setHome(home);
    const harness = initRepoAt(path.join(home, '.claude'));
    writeSpec(harness, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(harness);
    const session = initRepo();
    writeSpec(session, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(session);
    const target = initRepo();
    writeSpec(target, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(target);
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', session, '--repo', target]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.source).toBe('flag');
    expect(out).not.toHaveProperty('ambiguous');
  });

  // P7 — session hors dépôt git : `gitCommonDir` illisible → pas ambigu, sans
  // repli sur la comparaison de chemins (contrairement à `determineMode`).
  // ⚠️ Mutation témoin : replier sur `normalizePath(session) !==
  // normalizePath(harness)` quand un `gitCommonDir` est illisible → rouge.
  itGit('P7 — id dans une session HORS dépôt git ET dans le harnais → code 0, session retenue', () => {
    const home = mkTmp('sdd-home-');
    setHome(home);
    const harness = initRepoAt(path.join(home, '.claude'));
    writeSpec(harness, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(harness);
    const session = mkTmp('sdd-notrepo-');
    writeSpec(session, 'specs/foo-01.md', ticketFM('FOO-01'));
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', session]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.source).toBe('session');
    expect(out).not.toHaveProperty('ambiguous');
  });

  // Le harnais seul : résolution déterministe, jamais un échec.
  // ⚠️ Mutation témoin : échouer sur `source === 'harness'` → rouge.
  itGit('id dans le seul harnais (autre dépôt) → code 0, source: "harness"', () => {
    const home = mkTmp('sdd-home-');
    setHome(home);
    const harness = initRepoAt(path.join(home, '.claude'));
    writeSpec(harness, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(harness);
    const session = initRepo();
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', session]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.mode).toBe('cross-repo');
    expect(out.source).toBe('harness');
    expect(out).not.toHaveProperty('ambiguous');
  });
});

// ============================================================================
// determineMode(targetRoot, sessionRoot)
// ============================================================================
describe('determineMode(targetRoot, sessionRoot)', () => {
  it('(a) racines identiques → same-repo', () => {
    expect(determineMode('/c/Users/moi/proj', '/c/Users/moi/proj')).toBe('same-repo');
  });

  it('(b) racines différentes → cross-repo', () => {
    expect(determineMode('/c/Users/moi/.claude', '/c/Users/moi/proj')).toBe('cross-repo');
  });

  it('(c) normalisation Windows (séparateurs + casse du lecteur) → identiques', () => {
    expect(determineMode('C:\\Users\\moi\\.claude', 'c:/Users/moi/.claude')).toBe('same-repo');
    // MSYS /c/ vs C:\ également réconciliés
    expect(determineMode('/c/Users/moi/.claude', 'C:\\Users\\moi\\.claude')).toBe('same-repo');
    // slash final non significatif
    expect(determineMode('/c/Users/moi/proj/', '/c/Users/moi/proj')).toBe('same-repo');
  });

  it('la casse d’un segment HORS-lecteur reste significative → cross-repo (invariant Linux CI)', () => {
    // Deux repos distincts sous Linux (pas de lecteur) : `Proj` ≠ `proj`. Si la
    // normalisation minusculait tout, ceci renverrait à tort same-repo et le
    // skill spawnerait l'agent sur le mauvais arbre.
    expect(determineMode('/home/moi/Proj', '/home/moi/proj')).toBe('cross-repo');
  });

  itGit('racine hors dépôt git (mais existante sur disque) → repli sur la comparaison de chemins, sans throw', () => {
    // Mutation-témoin : faire propager l'erreur de spawnSync (--git-common-dir
    // en échec) au lieu du repli → rouge (throw au lieu d'un mode décidable).
    const a = mkTmp('sdd-notrepo-a-');
    const b = mkTmp('sdd-notrepo-b-');
    expect(() => determineMode(a, a)).not.toThrow();
    expect(determineMode(a, a)).toBe('same-repo');
    expect(determineMode(a, b)).toBe('cross-repo');
  });
});

// ============================================================================
// determineMode — le mode se décide sur le DÉPÔT, pas sur les chemins (SKILL-44)
// ============================================================================
describe('determineMode — décision sur le dépôt (SKILL-44)', () => {
  itGit('le cas qui a produit ce ticket : worktree de R en session, main de R en cible → same-repo, worktreePath/branch null', () => {
    // Mutation-témoin : rétablir la comparaison de chemins (normalizePath sur
    // targetRoot/sessionRoot directement) → rouge, le mode redevient cross-repo
    // puisque les racines de travail diffèrent. C'est le cas vécu sur BLG-07.
    setHome(mkTmp('sdd-home-'));
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root);
    const wtParent = mkTmp('sdd-wtroot-');
    const wt = path.join(wtParent, 'session-wt');
    const add = spawnSync('git', ['-C', root, 'worktree', 'add', wt, '-b', 'session-branch']);
    expect(add.status, `git worktree add a échoué: ${add.stderr}`).toBe(0);

    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', wt, '--repo', root]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.mode).toBe('same-repo');
    expect(out.worktreePath).toBeNull();
    expect(out.branch).toBeNull();
  });

  itGit('non-régression : vrai cross-repo (dépôts distincts) reste cross-repo', () => {
    // Mutation-témoin : comparer les --git-common-dir SANS les résoudre en
    // absolu (les deux valent littéralement ".git") → rouge, tout devient
    // same-repo. C'est l'erreur symétrique annoncée au § Décision 1 de la spec.
    setHome(mkTmp('sdd-home-'));
    const sessionRepo = initRepo(); // dépôt A, sans le ticket
    const targetRepo = initRepo(); // dépôt B, distinct, avec le ticket
    writeSpec(targetRepo, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(targetRepo);

    const r = main([
      'resolve',
      '--ticket',
      'FOO-01',
      '--session-root',
      sessionRepo,
      '--repo',
      targetRepo,
    ]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.mode).toBe('cross-repo');
    expect(out.worktreePath).not.toBeNull();
    expect(out.branch).not.toBeNull();
  });

  itGit('non-régression : cas nominal, mêmes racines → same-repo', () => {
    setHome(mkTmp('sdd-home-'));
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root);
    expect(determineMode(root, root)).toBe('same-repo');
  });

  // Racine sous forme MSYS (`/c/…`) — `git` natif ne traduit pas ce chemin en
  // l'absence de shell (spawnSync est sans shell). SKILL-44 finding 3 : sans
  // normalisation `toPosixPath` avant le `-C`, `gitCommonDir` échoue
  // SILENCIEUSEMENT sur la forme MSYS, `determineMode` retombe sur la
  // comparaison de chemins, et le défaut BLG-07 revient par cette porte.
  (process.platform === 'win32' ? itGit : it.skip)(
    'racine MSYS (`/c/…`) : worktree de R en session (forme MSYS) vs main de R en cible → same-repo',
    () => {
      // Mutation-témoin : passer `root` brut à `spawnSync` (sans toPosixPath)
      // dans gitCommonDir → rouge, `git -C /c/…` échoue et le mode retombe en
      // cross-repo par la comparaison de chemins.
      setHome(mkTmp('sdd-home-'));
      const root = initRepo();
      writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
      commitAll(root);
      const wtParent = mkTmp('sdd-wtroot-');
      const wt = path.join(wtParent, 'session-wt-msys');
      const add = spawnSync('git', ['-C', root, 'worktree', 'add', wt, '-b', 'session-branch-msys']);
      expect(add.status, `git worktree add a échoué: ${add.stderr}`).toBe(0);

      const posix = toPosixPath(wt);
      const driveMatch = /^([A-Za-z]):\//.exec(posix);
      expect(driveMatch, `chemin de fixture sans lecteur : ${posix}`).not.toBeNull();
      const msysSession = '/' + driveMatch[1].toLowerCase() + posix.slice(driveMatch[1].length + 1);

      expect(determineMode(root, msysSession)).toBe('same-repo');
    }
  );
});

// ============================================================================
// deriveWorktreePath(targetRoot, id) — SKILL-85 : racine nommée d'après le
// dépôt cible, plus aucune lecture des worktrees existants (D1/D2,
// specs/skill-85.md ; amende le cas (d) de la D3 de specs/skill-13.md).
// ============================================================================

// Répertoire de fixture au nom IMPOSÉ (ex. `.foo`, `.claude`), sous un parent
// temporaire jetable — pour les cas où le slug dépend du basename exact.
function mkNamedDir(name) {
  const parent = mkTmp('sdd-parent-');
  const dir = path.join(parent, name);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function addOrigin(root, url) {
  spawnSync('git', ['-C', root, 'remote', 'add', 'origin', url]);
}

describe('deriveWorktreePath(targetRoot, id)', () => {
  itGit(
    'le cas qui a produit le ticket : la racine porte le nom du dépôt visé (remote origin), pas le répertoire',
    () => {
      const home = mkTmp('sdd-home-');
      setHome(home);
      // Placé dans un tmp `sdd-target-…` — nom SANS rapport avec le slug attendu.
      const target = initRepo();
      addOrigin(target, 'https://github.com/giboulz/personal-hub.git');
      const r = deriveWorktreePath(target, 'SDD-99');
      expect(r.underTarget).toBe(false);
      expect(norm(r.worktreePath)).toBe(norm(path.join(home, 'personal-hub-wt', 'sdd-99')));
      // Mutation-témoin : rétablir le repli `claude-config-wt` en dur → rouge.
    }
  );

  itGit(
    'régression du cas (d) : un worktree hors-arborescence existant, sous une racine étrangère, n’est plus recopié',
    () => {
      const home = mkTmp('sdd-home-');
      setHome(home);
      const target = initRepo();
      addOrigin(target, 'https://example.com/team/hote.git');
      writeSpec(target, 'specs/foo-01.md', ticketFM('FOO-01'));
      commitAll(target);
      // Worktree hors-arborescence existant, sous une racine ÉTRANGÈRE — trace
      // exacte de `~/claude-config-wt/sdd-12` sous `personal-hub`.
      const foreignParent = mkTmp('sdd-foreign-claude-config-wt-');
      const existing = path.join(foreignParent, 'existing');
      const add = spawnSync('git', ['-C', target, 'worktree', 'add', existing]);
      expect(add.status, `git worktree add a échoué: ${add.stderr}`).toBe(0);
      const r = deriveWorktreePath(target, 'BAR-02');
      // La dérivation ne relit PAS la racine étrangère : elle rend $HOME/hote-wt.
      expect(norm(r.worktreePath)).toBe(norm(path.join(home, 'hote-wt', 'bar-02')));
      expect(norm(path.dirname(r.worktreePath))).not.toBe(norm(foreignParent));
      expect(r.underTarget).toBe(false);
      // Mutation-témoin : réintroduire la boucle du cas (d) → rouge.
    }
  );

  itGit(
    'non-régression : `claude-config` garde sa racine, au caractère près',
    () => {
      const home = mkTmp('sdd-home-');
      setHome(home);
      const target = mkNamedDir('.claude');
      initRepoAt(target);
      addOrigin(target, 'https://github.com/giboulz/claude-config.git');
      const r = deriveWorktreePath(target, 'SKILL-85');
      expect(norm(r.worktreePath)).toBe(norm(path.join(home, 'claude-config-wt', 'skill-85')));
      // Mutation-témoin : dériver du basename AVANT le distant → la règle 2
      // (basename `.claude`, point de tête retiré) gagnerait la course sans
      // jamais consulter le distant → `claude-wt` (PAS `claude-config-wt`) → rouge.
    }
  );

  itGit(
    'racine MSYS (`/c/…`) non normalisée avant `-C` : le distant est quand même lu, pas de repli silencieux',
    () => {
      const home = mkTmp('sdd-home-');
      setHome(home);
      const target = initRepo();
      addOrigin(target, 'https://github.com/giboulz/claude-config.git');
      // Forme MSYS du même chemin (`/c/Users/...`) — jamais traduite par le
      // binaire git natif : sans toPosixPath, `-C` échoue et repoSlug retombe
      // SILENCIEUSEMENT sur le basename (fixture `sdd-git-…`, pas
      // `claude-config`).
      const msysTarget = toPosixPath(target).replace(/^([A-Za-z]):\//, (_m, d) => '/' + d.toLowerCase() + '/');
      const r = deriveWorktreePath(msysTarget, 'SKILL-85');
      expect(norm(r.worktreePath)).toBe(norm(path.join(home, 'claude-config-wt', 'skill-85')));
      // Mutation-témoin : passer `targetRoot` brut (sans toPosixPath) à
      // `git -C` dans repoSlug → `-C` échoue sur la forme MSYS → repli
      // basename(fixture) → rouge.
    }
  );

  it('repli 2 (pas de remote) : cible n’est pas un dépôt git → basename-wt, aucun throw', () => {
    const home = mkTmp('sdd-home-');
    setHome(home);
    const target = mkTmp('sdd-target-');
    const r = deriveWorktreePath(target, 'FOO-01');
    expect(r.underTarget).toBe(false);
    expect(norm(r.worktreePath)).toBe(
      norm(path.join(home, path.basename(target) + '-wt', 'foo-01'))
    );
    // Mutation-témoin : supprimer la règle 2 (basename), retomber directement
    // sur le défaut 'repo' → rouge (basename(target) n'a pas de point de tête
    // ici : c'est le cas « dossier à point de tête » ci-dessous qui isole
    // spécifiquement le `.replace(/^\.+/, '')`).
  });

  itGit(
    'repli 2 (pas de remote) : dépôt jetable sans origin, dossier à point de tête → point retiré du slug',
    () => {
      const home = mkTmp('sdd-home-');
      setHome(home);
      const target = mkNamedDir('.foo');
      initRepoAt(target);
      // Pas de remote origin.
      const r = deriveWorktreePath(target, 'FOO-01');
      expect(norm(r.worktreePath)).toBe(norm(path.join(home, 'foo-wt', 'foo-01')));
      // Mutation-témoin : laisser passer le point de tête → `.foo-wt` → rouge.
    }
  );

  it('repli 3 (défaut de dernier recours) : racine de lecteur (basename vide) → `repo-wt`, aucun throw', () => {
    const home = mkTmp('sdd-home-');
    setHome(home);
    const driveRoot = path.parse(os.homedir()).root;
    expect(() => deriveWorktreePath(driveRoot, 'FOO-01')).not.toThrow();
    const r = deriveWorktreePath(driveRoot, 'FOO-01');
    expect(norm(r.worktreePath)).toBe(norm(path.join(home, 'repo-wt', 'foo-01')));
    // Mutation-témoin : remplacer le défaut `'repo'` par une autre valeur
    // (ex. `'root'`) → rouge.
  });

  it('(b) dérivation qui tomberait sous la cible → underTarget: true (REFUS)', () => {
    const home = mkTmp('sdd-home-');
    setHome(home);
    // cible == home : `home` n'est pas un dépôt git → le slug retombe sur la
    // règle 2 (basename(home)) — peu importe LEQUEL, $HOME/<slug>-wt/<id> est
    // alors SOUS la cible dans ce cas dégénéré, quel que soit le slug retenu.
    const r = deriveWorktreePath(home, 'FOO-01');
    expect(r.underTarget).toBe(true);
  });

  it('(c) suffixe = ID en minuscules (chemin + branche)', () => {
    setHome(mkTmp('sdd-home-'));
    const target = mkTmp('sdd-target-');
    const r = deriveWorktreePath(target, 'SKILL-13');
    expect(r.branch).toBe('claude/skill-13');
    expect(norm(r.worktreePath).endsWith('/skill-13')).toBe(true);
  });

  // --- SKILL-107 : forme scp de l'URL, et prédicat de slug élargi ----------

  itGit(
    'SKILL-107 D1 : le cas qui a produit le ticket — forme scp plate (`git@hôte:dépôt.git`, aucun `/`)',
    () => {
      const home = mkTmp('sdd-home-');
      setHome(home);
      // Cible dans un répertoire au nom SANS rapport (`sdd-git-…`).
      const target = initRepo();
      addOrigin(target, 'git@gitlab.internal:dotfiles.git');
      const r = deriveWorktreePath(target, 'FOO-01');
      expect(norm(r.worktreePath)).toBe(norm(path.join(home, 'dotfiles-wt', 'foo-01')));
      // Mutation-témoin : retirer la passe scp (les deux lignes `colonIdx` de
      // `repoSlug`), D2 INCHANGÉE → le slug `git@gitlab.internal:dotfiles`
      // porte un `:`, désormais interdit par D2, donc rejeté : repli sur le
      // basename de la cible (`sdd-git-…`, PAS
      // `git@gitlab.internal:dotfiles-wt` — cette valeur-là n'apparaît que si
      // D1 ET D2 sont révoquées ensemble, cf. § Vérification 1) → rouge
      // (mesuré, finding de revue SKILL-107).
    }
  );

  itGit(
    'SKILL-107 D1 : la passe scp ne casse pas `ssh://…:<port>/…` (le découpage sur `/` doit précéder la passe `:`)',
    () => {
      const home = mkTmp('sdd-home-');
      setHome(home);
      const target = initRepo();
      addOrigin(target, 'ssh://git@host:22/ns/repo.git');
      const r = deriveWorktreePath(target, 'FOO-01');
      expect(norm(r.worktreePath)).toBe(norm(path.join(home, 'repo-wt', 'foo-01')));
      // Mutation-témoin : remplacer le découpage sur `/` par un découpage
      // EXCLUSIF sur `:` (`url.split(':').filter(Boolean).pop()`, sans
      // re-découper sur `/`) → dernier segment `22/ns/repo.git`, `.git`
      // retiré → `22/ns/repo`, contient un `/`, rejeté → repli basename
      // (`sdd-git-…`, PAS `repo-wt`) → rouge (mesuré, finding de revue
      // SKILL-107 : PAS une simple inversion d'ordre des deux passes — les
      // deux passes, correctement re-découpées chacune, sont commutatives ;
      // seul le remplacement de la primaire par la secondaire mord).
    }
  );

  itGit(
    'SKILL-107 D1 : forme scp AVEC namespace (`git@hôte:ns/dépôt.git`)',
    () => {
      const home = mkTmp('sdd-home-');
      setHome(home);
      const target = initRepo();
      addOrigin(target, 'git@host:ns/repo.git');
      const r = deriveWorktreePath(target, 'FOO-01');
      expect(norm(r.worktreePath)).toBe(norm(path.join(home, 'repo-wt', 'foo-01')));
      // Mutation-témoin : remplacer le découpage sur `/` par un découpage
      // EXCLUSIF sur `:` (`url.split(':').filter(Boolean).pop()`, sans
      // re-découper sur `/`) → dernier segment `ns/repo.git`, `.git` retiré →
      // `ns/repo`, contient un `/`, rejeté → repli basename (`sdd-git-…`, PAS
      // `repo-wt`) → rouge (mesuré, finding de revue SKILL-107 — c'est la
      // MÊME mutation que celle du cas `ssh://…:<port>/…` ci-dessus, pas
      // « retirer le `.filter(Boolean)` » : ce geste-là est un no-op sur les
      // six URL du corpus).
    }
  );

  itGit(
    'SKILL-107 D2 : un caractère réservé Windows dans le slug du distant fait passer à la règle 2 (basename)',
    () => {
      const home = mkTmp('sdd-home-');
      setHome(home);
      const target = mkNamedDir('hote-clair');
      initRepoAt(target);
      addOrigin(target, 'https://example.com/team/re?po.git');
      const r = deriveWorktreePath(target, 'FOO-01');
      expect(norm(r.worktreePath)).toBe(norm(path.join(home, 'hote-clair-wt', 'foo-01')));
      // Mutation-témoin : rétablir l'énumération fermée de SKILL-85 (vide, `.`,
      // `..`, séparateur de chemin) → `re?po` jugé utilisable → rouge.
    }
  );

  itGit(
    'SKILL-107 D2 : le chemin rendu est créable — caractère réservé RÉVÉLÉ par la passe scp (D1×D2, oracle Windows-seul)',
    () => {
      // ⚠️ PAS le fixture scp « propre » du cas fondateur (:650) : une fois la
      // passe scp appliquée, `dotfiles` ne porte aucun caractère interdit, et
      // le mkdirSync qui suit ne discrimine alors QUE la révocation conjointe
      // de D1 et D2 (déjà couverte, plus précisément, par l'égalité de chemin
      // du cas fondateur) — finding de revue SKILL-107. Ce fixture-ci imbrique
      // un `?` APRÈS le `:` scp, pour que D2 seule soit ce qui protège.
      const home = mkTmp('sdd-home-');
      setHome(home);
      const target = initRepo();
      addOrigin(target, 'git@host:re?po.git');
      const r = deriveWorktreePath(target, 'FOO-01');
      // D1 extrait `re?po` (après le `:`) ; D2 le juge inutilisable (`?`) et
      // fait retomber sur le basename de la cible (`sdd-git-…`), créable.
      expect(norm(r.worktreePath)).toBe(
        norm(path.join(home, path.basename(target) + '-wt', 'foo-01'))
      );
      expect(() =>
        fs.mkdirSync(path.dirname(r.worktreePath), { recursive: true })
      ).not.toThrow();
      // Mutation-témoin : rétablir l'énumération fermée de SKILL-85 (D2 seule
      // affaiblie, D1 inchangée) → `re?po` jugé utilisable → chemin
      // `<home>/re?po-wt/foo-01` → `mkdirSync` lève `EINVAL` → rouge (mesuré,
      // finding de revue SKILL-107 — CETTE fois la mutation isole bien D2).
    }
  );

  itGit(
    'SKILL-107 D2 : le chemin rendu est créable — caractère réservé dans le distant (oracle Windows-seul)',
    () => {
      const home = mkTmp('sdd-home-');
      setHome(home);
      const target = mkNamedDir('hote-clair');
      initRepoAt(target);
      addOrigin(target, 'https://example.com/team/re?po.git');
      const r = deriveWorktreePath(target, 'FOO-01');
      expect(() =>
        fs.mkdirSync(path.dirname(r.worktreePath), { recursive: true })
      ).not.toThrow();
      // Mutation-témoin : tout affaiblissement de D2 → `EINVAL` → rouge.
    }
  );

  itGit(
    'SKILL-107 § Hors-scope : un remote en chemin local Windows reste rejeté (frontière — la règle 1 n\'est pas découpée sur `\\`)',
    () => {
      const home = mkTmp('sdd-home-');
      setHome(home);
      const target = mkTmp('sdd-target-');
      initRepoAt(target);
      addOrigin(target, 'C:\\Users\\gibou\\mirrors\\foo');
      const r = deriveWorktreePath(target, 'FOO-01');
      expect(norm(r.worktreePath)).toBe(
        norm(path.join(home, path.basename(target) + '-wt', 'foo-01'))
      );
      // Mutation-témoin : découper aussi sur `\` → `foo-wt` → rouge.
    }
  );
});

// ============================================================================
// checkSpecOnMain(targetRoot, specPath)
// ============================================================================
describe('checkSpecOnMain(targetRoot, specPath)', () => {
  itGit('(a) spec + statut maturé (todo) sur main → true', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01', { status: 'todo' }));
    commitAll(root);
    expect(checkSpecOnMain(root, 'specs/foo-01.md')).toBe(true);
  });

  itGit('statut wip sur main → true aussi', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01', { status: 'wip' }));
    commitAll(root);
    expect(checkSpecOnMain(root, 'specs/foo-01.md')).toBe(true);
  });

  itGit('(b) spec absente de main → false', () => {
    const root = initRepo();
    writeSpec(root, 'specs/other.md', ticketFM('OTHER-01'));
    commitAll(root);
    expect(checkSpecOnMain(root, 'specs/foo-01.md')).toBe(false);
  });

  itGit('(c) spec présente mais statut maturing sur main → false', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01', { status: 'maturing' }));
    commitAll(root);
    expect(checkSpecOnMain(root, 'specs/foo-01.md')).toBe(false);
  });

  itGit('spec seulement dans le working tree (pas commitée sur main) → false', () => {
    const root = initRepo();
    writeSpec(root, 'specs/seed.md', ticketFM('SEED-01'));
    commitAll(root);
    // Ajoutée après le commit, jamais sur main.
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01', { status: 'todo' }));
    expect(checkSpecOnMain(root, 'specs/foo-01.md')).toBe(false);
  });
});

// ============================================================================
// main(argv) — CLI
// ============================================================================
describe('main(argv) — CLI', () => {
  itGit('(a) résolution complète same-repo → JSON attendu', () => {
    setHome(mkTmp('sdd-home-'));
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root);
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', root]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.ticket).toBe('FOO-01');
    expect(out.found).toBe(true);
    expect(norm(out.targetRoot)).toBe(norm(root));
    expect(out.mode).toBe('same-repo');
    expect(out.specPath).toBe('specs/foo-01.md');
    expect(norm(out.absoluteSpecPath)).toBe(norm(root + '/specs/foo-01.md'));
    expect(out.status).toBe('todo');
    expect(out.model).toBe('opus');
    expect(out.effort).toBe('ultrathink');
    expect(out.review).toBe('deep');
    expect(out.worktreePath).toBeNull();
    expect(out.branch).toBeNull();
    expect(out.guards.specOnMain).toBe(true);
    expect(out.guards.statusGate).toBe('ok');
    expect(out.guards.worktreePathFree).toBe(true);
    expect(out.guards.worktreeUnderTarget).toBe(false);
    expect(out.guards.branchFree).toBe(true);
    // P5 (SKILL-150, amendé par SKILL-236 D2) : le JSON porte `source` — qui
    // n'atteignait jamais le JSON avant SKILL-150 —, et plus `ambiguous` : sur
    // une sortie réussie il vaudrait toujours `false`, un champ inerte.
    // ⚠️ Mutation témoin : retirer `source`, ou rétablir `ambiguous`, dans
    // l'objet émis par `mainResolve` → rouge.
    expect(out.source).toBe('session');
    expect(out).not.toHaveProperty('ambiguous');
    // PF-F7 (SKILL-179, D1) : le JSON porte `freshness`, calculé sur `targetRoot`
    // — ici le dépôt est sur `main`, à jour avec lui-même. Aucun autre champ
    // ci-dessus ne change.
    // ⚠️ Mutation témoin : retirer `freshness` de l'objet émis par `mainResolve`
    // → rouge.
    expect(out.freshness).toEqual({ branch: 'main', behindMain: 0, aheadMain: 0 });
  });

  itGit('(b) résolution cross-repo → JSON avec worktreePath/branch non nuls', () => {
    setHome(mkTmp('sdd-home-'));
    const session = mkTmp('sdd-session-'); // repo de session (peu importe)
    const target = initRepo();
    writeSpec(target, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(target);
    const r = main([
      'resolve',
      '--ticket',
      'FOO-01',
      '--session-root',
      session,
      '--repo',
      target,
    ]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.mode).toBe('cross-repo');
    expect(out.branch).toBe('claude/foo-01');
    expect(out.worktreePath).not.toBeNull();
    expect(norm(out.worktreePath).endsWith('/foo-01')).toBe(true);
    expect(out.guards.specOnMain).toBe(true);
    expect(out.guards.worktreeUnderTarget).toBe(false);
    expect(out.guards.worktreePathFree).toBe(true);
    expect(out.guards.branchFree).toBe(true);
    // P4 (SKILL-150) : `--repo` nomme le dépôt, rien n'est deviné.
    expect(out.source).toBe('flag');
    expect(out).not.toHaveProperty('ambiguous');
  });

  it('(c) ticket introuvable → code non nul + message nommant sessionRoot et $HOME/.claude', () => {
    const session = mkTmp('sdd-session-');
    const home = mkTmp('sdd-home-');
    setHome(home);
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', session]);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toContain('FOO-01');
    expect(r.stderr).toContain('.claude');
    // Nomme les DEUX racines scannées (chemin en `/`, casse du lecteur préservée).
    expect(r.stderr).toContain(session.replace(/\\/g, '/'));
  });

  it('(c\') ticket introuvable → le message suggère aussi de synchroniser le worktree de session (SKILL-44)', () => {
    // Mutation-témoin : retirer cette branche du message → rouge.
    const session = mkTmp('sdd-session-');
    setHome(mkTmp('sdd-home-'));
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', session]);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toContain('worktree');
    expect(r.stderr).toContain('rebase main');
  });

  it('(c\'\') la commande suggérée quote le chemin de session (SKILL-44 finding 5)', () => {
    // Mutation-témoin : retirer les guillemets autour du chemin → rouge. Un
    // chemin de session avec un espace casserait sinon la commande suggérée
    // à l'endroit même où le message dit « exécute-la ».
    const session = mkTmp('sdd-session with space-');
    setHome(mkTmp('sdd-home-'));
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', session]);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toContain(`git -C "${session.replace(/\\/g, '/')}" rebase main`);
  });

  it('(c\'\'\') la commande suggérée n\'est plus `merge --ff-only` (SKILL-49) — mutation-témoin', () => {
    // Mutation-témoin : réintroduire `merge main --ff-only` → rouge. Cette
    // commande échoue en exit 128 (fast-forward impossible) sur le cas courant
    // mesuré au banc d'essai de specs/skill-49.md § Problème/3.
    const session = mkTmp('sdd-session-');
    setHome(mkTmp('sdd-home-'));
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', session]);
    expect(r.code).not.toBe(0);
    expect(r.stderr).not.toContain('merge main --ff-only');
    expect(r.stderr).not.toContain('ff-only');
  });

  it('(d) --repo invalide (pas un dépôt git) → erreur', () => {
    const session = mkTmp('sdd-session-');
    const notARepo = mkTmp('sdd-notrepo-');
    setHome(mkTmp('sdd-home-'));
    const r = main([
      'resolve',
      '--ticket',
      'FOO-01',
      '--session-root',
      session,
      '--repo',
      notARepo,
    ]);
    expect(r.code).not.toBe(0);
    expect(r.stderr.toLowerCase()).toContain('--repo');
  });

  it('argument sous-commande manquant/incorrect → usage + code non nul', () => {
    const r = main(['--ticket', 'FOO-01']);
    expect(r.code).not.toBe(0);
    expect(r.stderr.toLowerCase()).toContain('usage');
  });

  it('--ticket ou --session-root manquant → code non nul', () => {
    const r = main(['resolve', '--ticket', 'FOO-01']);
    expect(r.code).not.toBe(0);
  });

  itGit('review absent dans le frontmatter → JSON review défaut "light"', () => {
    setHome(mkTmp('sdd-home-'));
    const root = initRepo();
    const fm = [
      'id: FOO-01',
      'type: ticket',
      'status: todo',
      'priority: should',
      'model: opus',
      'effort: ultrathink',
      'matured: 2026-07-22',
    ].join('\n');
    writeSpec(root, 'specs/foo-01.md', fm);
    commitAll(root);
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', root]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.review).toBe('light');
  });

  itGit('statusGate reflète le statut (maturing → not-matured)', () => {
    setHome(mkTmp('sdd-home-'));
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01', { status: 'maturing' }));
    commitAll(root);
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', root]);
    expect(r.code).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.status).toBe('maturing');
    expect(out.guards.statusGate).toBe('not-matured');
    expect(out.guards.specOnMain).toBe(false); // maturing → pas maturé sur main
  });
});

// ============================================================================
// main(argv) — garde-fou branchFree (SKILL-106)
// ============================================================================
//
// § Cause racine, specs/skill-106.md : `refs/heads/<branch>` doit être
// CRÉABLE, pas seulement absente. Fixtures : dépôts git jetables, `$HOME`
// simulé, démontés en fin de test (pattern déjà en place ci-dessus).
describe('main(argv) — garde-fou branchFree (SKILL-106)', () => {
  itGit('branche absente → branchFree: true', () => {
    // Mutation-témoin : inverser le sens du prédicat → rouge.
    setHome(mkTmp('sdd-home-'));
    const session = mkTmp('sdd-session-');
    const target = initRepo();
    writeSpec(target, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(target);
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', session, '--repo', target]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.mode).toBe('cross-repo');
    expect(out.guards.branchFree).toBe(true);
  });

  itGit(
    'le cas qui a produit le ticket : branche orpheline après `worktree remove` → worktreePathFree ET branchFree divergent',
    () => {
      // Mutation-témoin : câbler `branchFree` sur `worktreePathFree`
      // (`branchFree = worktreePathFree` au lieu de `branchIsCreatable(...)`)
      // → rouge. ⚠️ Gate de reprise, finding 6 : `branchFree =
      // fs.existsSync(worktreePath)` (sans négation) est rattrapé par l'`it`
      // PRÉCÉDENT (« branche absente »), pas par celui-ci — dans CETTE fixture,
      // le chemin a été supprimé par `worktree remove`, donc `fs.existsSync`
      // vaut déjà `false`, la valeur attendue ; seule l'aliasing sur
      // `worktreePathFree` (qui vaut `true` ici, chemin libre) diverge de la
      // valeur attendue (`branchFree: false`).
      setHome(mkTmp('sdd-home-'));
      const session = mkTmp('sdd-session-');
      const target = initRepo();
      writeSpec(target, 'specs/foo-01.md', ticketFM('FOO-01'));
      commitAll(target);
      const wtParent = mkTmp('sdd-wtroot-');
      const wt = path.join(wtParent, 'orphan');
      const add = spawnSync('git', ['-C', target, 'worktree', 'add', wt, '-b', 'claude/foo-01', 'main']);
      expect(add.status, `git worktree add a échoué: ${add.stderr}`).toBe(0);
      const remove = spawnSync('git', ['-C', target, 'worktree', 'remove', wt]);
      expect(remove.status, `git worktree remove a échoué: ${remove.stderr}`).toBe(0);

      const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', session, '--repo', target]);
      expect(r.code, `stderr: ${r.stderr}`).toBe(0);
      const out = JSON.parse(r.stdout);
      expect(out.guards.worktreePathFree).toBe(true);
      expect(out.guards.branchFree).toBe(false);
    }
  );

  itGit('branche checkoutée dans un worktree vivant → branchFree: false', () => {
    // Mutation-témoin : n'interroger que `git worktree list` → vert ici,
    // rouge sur le cas précédent — la paire des deux `it` rend cette
    // mutation détectable.
    setHome(mkTmp('sdd-home-'));
    const session = mkTmp('sdd-session-');
    const target = initRepo();
    writeSpec(target, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(target);
    const wtParent = mkTmp('sdd-wtroot-');
    const wt = path.join(wtParent, 'alive');
    const add = spawnSync('git', ['-C', target, 'worktree', 'add', wt, '-b', 'claude/foo-01', 'main']);
    expect(add.status, `git worktree add a échoué: ${add.stderr}`).toBe(0);

    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', session, '--repo', target]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.guards.branchFree).toBe(false);
  });

  itGit('conflit D/F : une branche `claude` nue → branchFree: false', () => {
    // Mutation-témoin : revenir à `git rev-parse --verify --quiet
    // refs/heads/<branch>` → sort en 1, branchFree: true → rouge. C'est LA
    // mutation qui distingue « la branche est absente » de « la référence est
    // créable » (§ Cause racine, specs/skill-106.md).
    setHome(mkTmp('sdd-home-'));
    const session = mkTmp('sdd-session-');
    const target = initRepo();
    writeSpec(target, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(target);
    const branchNue = spawnSync('git', ['-C', target, 'branch', 'claude']);
    expect(branchNue.status, `git branch claude a échoué: ${branchNue.stderr}`).toBe(0);

    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', session, '--repo', target]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.branch).toBe('claude/foo-01');
    const verify = spawnSync('git', ['-C', target, 'rev-parse', '--verify', '--quiet', 'refs/heads/claude/foo-01']);
    expect(verify.status).toBe(1); // absente au sens de rev-parse — et pourtant non créable
    expect(out.guards.branchFree).toBe(false);
  });

  itGit('mode same-repo → branchFree: true sans appel git, même avec une branche `claude/foo-01` déjà présente', () => {
    // Mutation-témoin : sortir le calcul du bloc `if (mode === 'cross-repo')`
    // EN Y DÉRIVANT AUSSI la branche (`'claude/' + id.toLowerCase()`) → rouge.
    // ⚠️ La sortir sans dériver la branche est un no-op : `branch` vaut `null`
    // en same-repo, et `refs/heads/null` est absente — le test resterait vert.
    setHome(mkTmp('sdd-home-'));
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root);
    const branchExistante = spawnSync('git', ['-C', root, 'branch', 'claude/foo-01']);
    expect(branchExistante.status, `git branch claude/foo-01 a échoué: ${branchExistante.stderr}`).toBe(0);

    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', root]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.mode).toBe('same-repo');
    expect(out.branch).toBeNull();
    expect(out.guards.branchFree).toBe(true);
  });
});

// ============================================================================
// locateImplementer({ sessionRoot, ticketId, mode, worktreePath }) — SKILL-14
// ============================================================================
//
// Étape 6.1 de commands/sdd-run-ticket.md : localiser le worktree de
// l'implémenteur et lire son SHA PROGRAMMATIQUEMENT (D2, specs/skill-14.md).
// Fixtures : dépôts git jetables avec worktrees RÉELS (même pattern que
// deriveWorktreePath (d) ci-dessus), jamais le repo réel.

// Crée un worktree hors-arborescence de `root`, y écrit un fichier et commite
// avec `msg` comme sujet — pour simuler le commit `feat/fix(<ID>): …` de
// l'implémenteur. Retourne le chemin du worktree créé.
function addImplementerWorktree(root, branch, msg) {
  const wtParent = mkTmp('sdd-wtroot-');
  const wt = path.join(wtParent, branch);
  const add = spawnSync('git', ['-C', root, 'worktree', 'add', wt, '-b', branch]);
  expect(add.status, `git worktree add a échoué: ${add.stderr}`).toBe(0);
  fs.writeFileSync(path.join(wt, 'marker.txt'), msg + '\n');
  commitAll(wt, msg);
  return wt;
}

describe('locateImplementer({ sessionRoot, ticketId, mode, worktreePath })', () => {
  itGit('(a) same-repo : un worktree dont le HEAD porte (<TICKET-ID>) → found:true', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'init');
    const wt = addImplementerWorktree(root, 'claude/foo-01', 'feat(FOO-01): implémente le truc');
    const r = locateImplementer({
      sessionRoot: root,
      ticketId: 'FOO-01',
      mode: 'same-repo',
      worktreePath: null,
    });
    expect(r.found).toBe(true);
    expect(norm(r.worktree)).toBe(norm(wt));
    expect(r.sha).toHaveLength(40);
    expect(r.commitSubject).toBe('feat(FOO-01): implémente le truc');
    // SKILL-166 : un seul candidat, et c'est lui.
    expect(r.candidates).toHaveLength(1);
    expect(norm(r.candidates[0])).toBe(norm(wt));
    expect(r.refError).toBeNull();
  });

  itGit('(b) same-repo : aucun worktree ne matche → found:false', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'init');
    addImplementerWorktree(root, 'claude/bar-02', 'feat(BAR-02): autre ticket');
    const r = locateImplementer({
      sessionRoot: root,
      ticketId: 'FOO-01',
      mode: 'same-repo',
      worktreePath: null,
    });
    expect(r.found).toBe(false);
    expect(r.worktree).toBeNull();
    expect(r.sha).toBeNull();
    // SKILL-166 : constat fait et vide — `[]`, jamais `null`.
    expect(r.candidates).toEqual([]);
    expect(r.refError).toBeNull();
  });

  itGit('(c) same-repo : plusieurs worktrees, un seul porte le bon scope → sélectionne le bon', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'init');
    // Homonyme partiel : FOO-01 ne doit PAS matcher via un sous-préfixe de FOO-010.
    addImplementerWorktree(root, 'claude/foo-010', 'feat(FOO-010): ticket voisin');
    const wtGood = addImplementerWorktree(root, 'claude/foo-01', 'feat(FOO-01): le bon');
    addImplementerWorktree(root, 'claude/bar-03', 'feat(BAR-03): sans rapport');
    const r = locateImplementer({
      sessionRoot: root,
      ticketId: 'FOO-01',
      mode: 'same-repo',
      worktreePath: null,
    });
    expect(r.found).toBe(true);
    expect(norm(r.worktree)).toBe(norm(wtGood));
    expect(r.commitSubject).toBe('feat(FOO-01): le bon');
    // SKILL-166 : l'homonyme FOO-010 n'est pas candidat (prédicat inchangé).
    expect(r.candidates).toHaveLength(1);
    expect(norm(r.candidates[0])).toBe(norm(wtGood));
  });

  itGit('(d) le `sha` rendu fait EXACTEMENT 40 caractères', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'init');
    addImplementerWorktree(root, 'claude/foo-01', 'fix(FOO-01): correctif');
    const r = locateImplementer({
      sessionRoot: root,
      ticketId: 'FOO-01',
      mode: 'same-repo',
      worktreePath: null,
    });
    expect(r.found).toBe(true);
    expect(typeof r.sha).toBe('string');
    expect(r.sha.length).toBe(40);
    expect(r.candidates).toHaveLength(1);
  });

  itGit('(e) cross-repo : worktreePath fourni, son HEAD porte (<TICKET-ID>) → found:true + sha', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'init');
    const wt = addImplementerWorktree(root, 'claude/foo-01', 'feat(FOO-01): cross-repo');
    const r = locateImplementer({
      sessionRoot: mkTmp('sdd-session-'), // repo de session, hors-sujet en cross-repo
      ticketId: 'FOO-01',
      mode: 'cross-repo',
      worktreePath: wt,
    });
    expect(r.found).toBe(true);
    expect(norm(r.worktree)).toBe(norm(wt));
    expect(r.sha).toHaveLength(40);
    expect(r.commitSubject).toBe('feat(FOO-01): cross-repo');
    expect(r.candidates).toHaveLength(1);
    expect(norm(r.candidates[0])).toBe(norm(wt));
  });

  itGit('(f) cross-repo : worktreePath fourni mais son HEAD ne matche pas → found:false', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'init');
    const wt = addImplementerWorktree(root, 'claude/foo-01', 'feat(BAR-99): mauvais ticket');
    const r = locateImplementer({
      sessionRoot: mkTmp('sdd-session-'),
      ticketId: 'FOO-01',
      mode: 'cross-repo',
      worktreePath: wt,
    });
    expect(r.found).toBe(false);
    expect(r.candidates).toEqual([]);
    expect(r.refError).toBeNull();
  });

  it('(g) worktreePath absent en cross-repo → erreur levée', () => {
    // Choix documenté (D3 cas g, « l'implémenteur tranche ») : une erreur LEVÉE,
    // pas un found:false — c'est une violation de contrat de l'appelant (le
    // skill DOIT fournir --worktree en cross-repo, Étape 5.7), pas un état de
    // données légitime comme (b)/(f).
    expect(() =>
      locateImplementer({
        sessionRoot: mkTmp('sdd-session-'),
        ticketId: 'FOO-01',
        mode: 'cross-repo',
        worktreePath: null,
      })
    ).toThrow();
  });

  // --- SKILL-166 : la localisation lit TOUTE la plage `<ref>..HEAD` ----------
  //
  // Le prédicat (`(<ID>)` dans le sujet) est INCHANGÉ ; c'est son PÉRIMÈTRE
  // qui passe du seul sujet du HEAD à tous les sujets de la plage. `sha` et
  // `commitSubject` restent ceux du HEAD (specs/skill-166.md § Portée 2).

  // ⚠️ Mutation témoin : ne lire que le sujet du HEAD (`commitSubjectAt`) pour
  // décider → le `chore(backlog)` qui occupe la pointe masque le `feat` →
  // found:false → rouge. C'est le symptôme de DECK-PAGE-24.
  itGit('(l) same-repo : `feat(<ID>)` PUIS `chore(backlog): new …` → found:true, sha et sujet du HEAD', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'init');
    const wt = addImplementerWorktree(root, 'claude/foo-01', 'feat(FOO-01): le travail');
    commitIn(wt, 'chore(backlog): new FOO-02');
    const r = locateImplementer({ sessionRoot: root, ticketId: 'FOO-01', mode: 'same-repo', worktreePath: null });
    expect(r.found).toBe(true);
    expect(norm(r.worktree)).toBe(norm(wt));
    expect(r.sha).toMatch(/^[0-9a-f]{40}$/);
    expect(r.sha).toBe(headOf(wt));
    expect(r.commitSubject).toBe('chore(backlog): new FOO-02');
    expect(r.candidates).toHaveLength(1);
  });

  // ⚠️ Mutation témoin : retenir un worktree sur le sujet de son HEAD quand sa
  // plage est vide → le checkout principal, sur `main`, dont le dernier commit
  // cite l'id, redevient « l'implémenteur » → rouge (ancien cas résiduel, et
  // point 3 de specs/skill-162.md).
  itGit('(m) same-repo, résiduel : le HEAD de `main` cite l’id, plage vide → found:false', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'feat(FOO-01): vestige d’un cycle livré');
    const r = locateImplementer({ sessionRoot: root, ticketId: 'FOO-01', mode: 'same-repo', worktreePath: null });
    expect(r.found).toBe(false);
    expect(r.worktree).toBeNull();
    expect(r.candidates).toEqual([]);
    expect(r.refError).toBeNull();
  });

  // ⚠️ Mutation témoin : rendre `candidates: [<le premier>]` (s'arrêter au
  // premier match comme avant) → la longueur 2 tombe → rouge. L'ordre attendu
  // est DÉRIVÉ de `git worktree list --porcelain`, jamais codé en dur.
  itGit('(n) same-repo, ambiguïté : deux worktrees candidats → found:true, candidates des deux, dans l’ordre de `git worktree list`', () => {
    const { root, ordre } = fixtureDeuxCandidats();
    const r = locateImplementer({ sessionRoot: root, ticketId: 'FOO-01', mode: 'same-repo', worktreePath: null });
    expect(r.found).toBe(true);
    expect(r.candidates).toHaveLength(2);
    expect(r.candidates.map(norm)).toEqual(ordre);
    expect(r.worktree).toBe(r.candidates[0]);
    expect(r.sha).toBe(headOf(r.candidates[0]));
  });

  // ⚠️ Mutation témoin : vérifier le HEAD du `worktreePath` en cross-repo au
  // lieu de sa plage → rouge.
  itGit('(o) cross-repo : `feat(<ID>)` puis `chore(backlog)` → found:true, candidates = [ce worktree]', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'init');
    const wt = addImplementerWorktree(root, 'claude/foo-01', 'feat(FOO-01): cross-repo');
    commitIn(wt, 'chore(backlog): new FOO-02');
    const r = locateImplementer({
      sessionRoot: mkTmp('sdd-session-'),
      ticketId: 'FOO-01',
      mode: 'cross-repo',
      worktreePath: wt,
    });
    expect(r.found).toBe(true);
    expect(r.commitSubject).toBe('chore(backlog): new FOO-02');
    expect(r.candidates).toHaveLength(1);
    expect(norm(r.candidates[0])).toBe(norm(wt));
  });

  // ⚠️ Mutation témoin : ne pas vérifier la ref d'abord (laisser chaque plage
  // échouer en silence) → `refError` reste `null`, et « ref absente » se lit
  // comme « rien commité » → rouge.
  itGit('(p) ref non résolue, alors qu’un worktree porte le commit → found:false, refError non nul, sans exception', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'init');
    addImplementerWorktree(root, 'claude/foo-01', 'feat(FOO-01): le travail');
    let r;
    expect(() => {
      r = locateImplementer({
        sessionRoot: root,
        ticketId: 'FOO-01',
        mode: 'same-repo',
        worktreePath: null,
        ref: 'nosuchref',
      });
    }).not.toThrow();
    expect(r.found).toBe(false);
    expect(r.candidates).toEqual([]);
    expect(r.refError).toBeTruthy();
  });

  // ⚠️ Mutation témoin : ignorer `worktreePath` en same-repo (comportement
  // d'avant SKILL-166) → le premier candidat est rendu, pas celui désigné →
  // rouge.
  itGit('(q) same-repo, désambiguïsation : `worktreePath` = le second candidat → found:true, candidates = [lui]', () => {
    const { root, ordre } = fixtureDeuxCandidats();
    const second = ordre[1];
    const r = locateImplementer({ sessionRoot: root, ticketId: 'FOO-01', mode: 'same-repo', worktreePath: second });
    expect(r.found).toBe(true);
    expect(r.candidates).toHaveLength(1);
    expect(norm(r.candidates[0])).toBe(second);
    expect(norm(r.worktree)).toBe(second);
    expect(r.sha).toBe(headOf(second));
  });

  // ⚠️ Mutation témoin : retomber sur le premier candidat quand le chemin
  // fourni n'en est pas un → une faute de recopie mènerait au mauvais arbre →
  // rouge.
  itGit('(r) same-repo : `worktreePath` qui n’est pas candidat (worktree d’un autre ticket) → found:false', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'init');
    addImplementerWorktree(root, 'claude/foo-01', 'feat(FOO-01): le bon');
    const autre = addImplementerWorktree(root, 'claude/bar-02', 'feat(BAR-02): un autre ticket');
    const r = locateImplementer({ sessionRoot: root, ticketId: 'FOO-01', mode: 'same-repo', worktreePath: autre });
    expect(r.found).toBe(false);
    expect(r.worktree).toBeNull();
    expect(r.candidates).toEqual([]);
    expect(r.refError).toBeNull();
  });

  // Finding 1 de la revue SKILL-166 : en cross-repo, la ref se vérifie DANS le
  // `worktreePath` fourni. Un worktree disparu, ou un chemin qui n'est pas un
  // dépôt, ferait échouer ce `rev-parse` — et la cause se lirait « la ref »
  // alors que c'est le worktree qui manque. Le worktree est donc constaté
  // lisible AVANT la ref : illisible → found:false, `refError: null`.
  // ⚠️ Mutation témoin : retirer ce constat de lisibilité → `refError` porte
  // « cannot change to … » / « not a git repository » → rouge.
  itGit('(t) cross-repo : `worktreePath` disparu ou hors dépôt → found:false, refError null, sans exception', () => {
    const disparu = path.join(mkTmp('sdd-disparu-'), 'n-existe-pas');
    const horsDepot = mkTmp('sdd-hors-depot-');
    for (const worktreePath of [disparu, horsDepot]) {
      let r;
      expect(() => {
        r = locateImplementer({
          sessionRoot: mkTmp('sdd-session-'),
          ticketId: 'FOO-01',
          mode: 'cross-repo',
          worktreePath,
        });
      }).not.toThrow();
      expect(r.found, worktreePath).toBe(false);
      expect(r.candidates, worktreePath).toEqual([]);
      expect(r.refError, worktreePath).toBeNull();
    }
  });

  // Contre-garde de (t) : un worktree LISIBLE dont la ref ne résout pas reste
  // attribué à la ref — le constat de lisibilité ne doit pas avaler (p) en
  // cross-repo.
  // ⚠️ Mutation témoin : sauter la vérification de la ref en cross-repo →
  // `refError` reste `null` → rouge.
  itGit('(u) cross-repo : worktree lisible, ref non résolue → found:false, refError non nul', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'init');
    const wt = addImplementerWorktree(root, 'claude/foo-01', 'feat(FOO-01): cross-repo');
    const r = locateImplementer({
      sessionRoot: mkTmp('sdd-session-'),
      ticketId: 'FOO-01',
      mode: 'cross-repo',
      worktreePath: wt,
      ref: 'nosuchref',
    });
    expect(r.found).toBe(false);
    expect(r.candidates).toEqual([]);
    expect(r.refError).toBeTruthy();
  });
});

// ============================================================================
// branchRange(worktree, ref, run) — SKILL-166 (§ Portée 1)
// ============================================================================
//
// Le SEUL calcul de « l'ensemble légitime » du dépôt : `locateImplementer` y
// lit sa localisation, et `rangeOf` de `tools/sdd/gate.mjs` y délègue.
describe('branchRange(worktree, ref, run) — cas (s)', () => {
  // ⚠️ Mutation témoin : `--oneline` au lieu de `--format=%H %s` → SHA abrégés
  // → rouge sur la longueur.
  itGit('(s1) plage nominale → une entrée par commit propre, SHA de 40 caractères + sujet, le plus récent d’abord', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'init');
    const wt = addImplementerWorktree(root, 'claude/foo-01', 'feat(FOO-01): le travail');
    commitIn(wt, 'chore(backlog): new FOO-02');
    const r = branchRange(wt, 'main');
    expect(r.rangeError).toBeNull();
    expect(r.range).toHaveLength(2);
    for (const e of r.range) expect(e.sha).toMatch(/^[0-9a-f]{40}$/);
    expect(r.range[0].subject).toBe('chore(backlog): new FOO-02');
    expect(r.range[1].subject).toBe('feat(FOO-01): le travail');
  });

  // ⚠️ Mutation témoin : rendre `null` sur une plage vide → « rien à
  // constater » se lirait « constat impossible » → rouge.
  itGit('(s2) plage vide → `[]`, rangeError null', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'init');
    const r = branchRange(root, 'main');
    expect(r.range).toEqual([]);
    expect(r.rangeError).toBeNull();
  });

  // ⚠️ Mutation témoin : rendre `range: []` quand git échoue → rouge.
  itGit('(s3) ref absente → range: null, rangeError non nul', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'init');
    const r = branchRange(root, 'nosuchref');
    expect(r.range).toBeNull();
    expect(r.rangeError).toBeTruthy();
  });

  // ⚠️ Mutation témoin : ignorer l'injecteur `run` → rouge (le vrai git
  // rendrait une plage).
  it('(s4) `run` injecté, git en échec (code 128) → range: null, rangeError non nul, citant la ref', () => {
    const run = () => ({ status: 128, stdout: '', stderr: 'fatal: not a git repository\n' });
    const r = branchRange('peu-importe', 'main', run);
    expect(r.range).toBeNull();
    expect(r.rangeError).toMatch(/main\.\.HEAD/);
    expect(r.rangeError).toMatch(/128/);
  });

  // Contrat hérité de `rangeOf` (que `gate.mjs` délègue ici) : une panne
  // d'outillage n'est PAS un constat, elle remonte.
  // ⚠️ Mutation témoin : absorber `res.error` en `rangeError` → rouge.
  it('(s5) `run` injecté, git introuvable (`res.error`) → exception, jamais un constat', () => {
    const run = () => ({ error: new Error('spawn git ENOENT'), status: null, stdout: '', stderr: '' });
    expect(() => branchRange('peu-importe', 'main', run)).toThrow(/ENOENT/);
  });
});

// Fixture partagée par (n) et (q), et par le verbe `locate` : deux worktrees,
// chacun avec un commit propre portant `(FOO-01)`. `ordre` = leurs chemins
// normalisés, dans l'ordre de `git worktree list --porcelain` — DÉRIVÉ, jamais
// codé en dur.
function fixtureDeuxCandidats() {
  const root = initRepo();
  writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
  commitAll(root, 'init');
  const a = addImplementerWorktree(root, 'claude/foo-01', 'feat(FOO-01): cycle avorté');
  const b = addImplementerWorktree(root, 'claude/foo-01-bis', 'feat(FOO-01): cycle relancé');
  const voulus = new Set([norm(a), norm(b)]);
  const ordre = worktreesListes(root).filter((w) => voulus.has(w));
  expect(ordre, 'git worktree list ne rend pas les deux worktrees de la fixture').toHaveLength(2);
  return { root, ordre };
}

function worktreesListes(root) {
  const r = spawnSync('git', ['-C', root, 'worktree', 'list', '--porcelain'], { encoding: 'utf8' });
  return r.stdout
    .split(/\r?\n/)
    .filter((l) => l.startsWith('worktree '))
    .map((l) => norm(l.slice('worktree '.length).trim()));
}

// Un commit de plus dans `wt`, sur un fichier neuf (sinon rien à commiter).
let seqCommit = 0;
function commitIn(wt, msg) {
  seqCommit += 1;
  fs.writeFileSync(path.join(wt, `extra-${seqCommit}.txt`), msg + '\n');
  commitAll(wt, msg);
}

function headOf(w) {
  return (spawnSync('git', ['-C', w, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout || '').trim();
}

// ============================================================================
// main(argv) — verbe `locate` (SKILL-14)
// ============================================================================
describe('main(argv) — verbe `locate`', () => {
  itGit('(h) CLI same-repo → JSON attendu', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'init');
    addImplementerWorktree(root, 'claude/foo-01', 'feat(FOO-01): via CLI');
    const r = main(['locate', '--ticket', 'FOO-01', '--mode', 'same-repo', '--session-root', root]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.ticket).toBe('FOO-01');
    expect(out.found).toBe(true);
    expect(out.sha).toHaveLength(40);
    expect(out.commitSubject).toBe('feat(FOO-01): via CLI');
    // SKILL-166 : le JSON de `locate` porte `candidates` et `refError`.
    expect(out.candidates).toHaveLength(1);
    expect(out.refError).toBeNull();
  });

  // ⚠️ Mutation témoin : ne pas transmettre `--worktree` à
  // `locateImplementer` en same-repo → le premier candidat est rendu, pas
  // celui désigné → rouge.
  itGit('(h2) CLI same-repo avec `--worktree` → transmis : désambiguïse entre deux candidats', () => {
    const { root, ordre } = fixtureDeuxCandidats();
    const second = ordre[1];
    const r = main([
      'locate',
      '--ticket',
      'FOO-01',
      '--mode',
      'same-repo',
      '--session-root',
      root,
      '--worktree',
      second,
    ]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.found).toBe(true);
    expect(norm(out.worktree)).toBe(second);
    expect(out.candidates.map(norm)).toEqual([second]);
    expect(out.refError).toBeNull();
  });

  itGit('(i) CLI cross-repo → JSON avec worktree/sha non nuls', () => {
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'init');
    const wt = addImplementerWorktree(root, 'claude/foo-01', 'feat(FOO-01): via CLI cross-repo');
    const session = mkTmp('sdd-session-');
    const r = main([
      'locate',
      '--ticket',
      'FOO-01',
      '--mode',
      'cross-repo',
      '--session-root',
      session,
      '--worktree',
      wt,
    ]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.found).toBe(true);
    expect(norm(out.worktree)).toBe(norm(wt));
    expect(out.sha).toHaveLength(40);
  });

  it('(j) --ticket ou --mode manquant → code non nul + message', () => {
    const r1 = main(['locate', '--mode', 'same-repo', '--session-root', mkTmp('sdd-session-')]);
    expect(r1.code).not.toBe(0);
    const r2 = main(['locate', '--ticket', 'FOO-01', '--session-root', mkTmp('sdd-session-')]);
    expect(r2.code).not.toBe(0);
  });

  it('--worktree manquant en cross-repo → code non nul', () => {
    const r = main([
      'locate',
      '--ticket',
      'FOO-01',
      '--mode',
      'cross-repo',
      '--session-root',
      mkTmp('sdd-session-'),
    ]);
    expect(r.code).not.toBe(0);
  });

  it('--mode invalide (ni same-repo ni cross-repo) → code non nul', () => {
    const r = main([
      'locate',
      '--ticket',
      'FOO-01',
      '--mode',
      'nawak',
      '--session-root',
      mkTmp('sdd-session-'),
    ]);
    expect(r.code).not.toBe(0);
  });

  // (k) Garde anti-régression du dispatcher : le verbe `resolve` reste
  // inchangé. Les describe « main(argv) — CLI » ci-dessus (verbe resolve)
  // couvrent déjà ce cas en continu ; ce test réaffirme explicitement (k) au
  // même endroit que les nouveaux cas `locate`, pour qu'une régression du
  // dispatcher (ex. un `if` mal branché qui casserait resolve en ajoutant
  // locate) saute aux yeux ICI aussi, pas seulement dans un describe éloigné.
  itGit('(k) le verbe `resolve` reste inchangé après l’ajout de `locate`', () => {
    setHome(mkTmp('sdd-home-'));
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(root, 'init');
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', root]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.found).toBe(true);
    expect(out.mode).toBe('same-repo');
  });
});

describe('stepsFor({ mode, review }) (SKILL-171, D1/D4)', () => {
  it('S1 — same-repo + light → []', () => {
    expect(stepsFor({ mode: 'same-repo', review: 'light' })).toEqual([]);
  });
  it('S2 — same-repo + none → []', () => {
    expect(stepsFor({ mode: 'same-repo', review: 'none' })).toEqual([]);
  });
  it('S3 — same-repo + deep → review-deep', () => {
    expect(stepsFor({ mode: 'same-repo', review: 'deep' })).toEqual(['steps/review-deep.md']);
  });
  it('S4 — cross-repo + light → cross-repo', () => {
    expect(stepsFor({ mode: 'cross-repo', review: 'light' })).toEqual(['steps/cross-repo.md']);
  });
  it('S5 — cross-repo + none → cross-repo', () => {
    expect(stepsFor({ mode: 'cross-repo', review: 'none' })).toEqual(['steps/cross-repo.md']);
  });
  it('S6 — cross-repo + deep → les deux, dans cet ordre', () => {
    expect(stepsFor({ mode: 'cross-repo', review: 'deep' })).toEqual([
      'steps/cross-repo.md',
      'steps/review-deep.md',
    ]);
  });
  it('S9 — review hors vocabulaire → [] sans exception', () => {
    // Mutation-témoin : comparer `review` en insensible à la casse → rouge.
    expect(stepsFor({ mode: 'same-repo', review: 'Deep' })).toEqual([]);
    expect(stepsFor({ mode: 'same-repo', review: '"deep"' })).toEqual([]);
  });

  itGit('S7 — main(resolve) sur une fixture same-repo review: deep → steps porté par le JSON', () => {
    setHome(mkTmp('sdd-home-'));
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01', { review: 'deep' }));
    commitAll(root);
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', root]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    expect(JSON.parse(r.stdout).steps).toEqual(['steps/review-deep.md']);
  });

  itGit('S8 — main(resolve) sans review → steps est un tableau vide', () => {
    setHome(mkTmp('sdd-home-'));
    const root = initRepo();
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01', { review: '' }));
    commitAll(root);
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', root]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.review).toBe('light');
    expect(Array.isArray(out.steps)).toBe(true);
    expect(out.steps).toEqual([]);
  });
});

// ============================================================================
// freshnessOf(root) + champ `freshness` de `resolve` (SKILL-179, D1)
// ============================================================================
//
// `resolve` CONSTATE l'avance/le retard de `targetRoot` sur `main` ; il ne
// décide rien (c'est /mature qui lit le champ, commands/mature.md § Étape 1).
// Fixture : un dépôt `root` sur `main` portant le ticket, un worktree de
// session `wt` forké de lui — puis `main` avance, `wt` non (le cas nominal
// juste après un cycle SDD).

// Commit d'un fichier neuf dans `dir` (un fichier par commit : pas de conflit).
function commitFile(dir, name, msg) {
  fs.writeFileSync(path.join(dir, name), msg + '\n');
  commitAll(dir, msg);
}

// Dépôt sur `main` + worktree de session forké ; `main` avance ensuite de
// `mainCommits` commits que le worktree n'a pas.
function fixtureRetard(mainCommits) {
  const root = initRepo();
  writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01'));
  commitAll(root);
  const wtParent = mkTmp('sdd-wtroot-');
  const wt = path.join(wtParent, 'session-wt');
  const add = spawnSync('git', ['-C', root, 'worktree', 'add', wt, '-b', 'session-branch']);
  expect(add.status, `git worktree add a échoué: ${add.stderr}`).toBe(0);
  for (let i = 1; i <= mainCommits; i++) commitFile(root, `m${i}.txt`, `main-${i}`);
  return { root, wt };
}

describe('freshnessOf(root) — fraîcheur de la cible contre main (SKILL-179, D1)', () => {
  itGit('PF-F1 — worktree à jour avec main → behindMain = 0, branch = la branche du worktree', () => {
    // Mutation-témoin : coder `behindMain` en dur → rouge sur PF-F2.
    setHome(mkTmp('sdd-home-'));
    const { wt } = fixtureRetard(0);
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', wt]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(norm(out.targetRoot)).toBe(norm(wt));
    expect(out.freshness.behindMain).toBe(0);
    expect(out.freshness.aheadMain).toBe(0);
    expect(out.freshness.branch).toBe('session-branch');
  });

  itGit('PF-F2 — worktree en retard de 2 commits → behindMain = 2 ; un commit propre → aheadMain = 1', () => {
    // Mutation-témoin : inverser gauche et droite dans le calcul de `behindMain`
    // (lire la colonne droite de `rev-list --left-right --count main...HEAD`)
    // → rouge : le test ajoute un commit propre au worktree, donc 2 ≠ 1.
    setHome(mkTmp('sdd-home-'));
    const { wt } = fixtureRetard(2);
    const r1 = main(['resolve', '--ticket', 'FOO-01', '--session-root', wt]);
    expect(r1.code, `stderr: ${r1.stderr}`).toBe(0);
    expect(JSON.parse(r1.stdout).freshness).toEqual({
      branch: 'session-branch',
      behindMain: 2,
      aheadMain: 0,
    });
    commitFile(wt, 'own.txt', 'own');
    const r2 = main(['resolve', '--ticket', 'FOO-01', '--session-root', wt]);
    expect(r2.code, `stderr: ${r2.stderr}`).toBe(0);
    expect(JSON.parse(r2.stdout).freshness).toEqual({
      branch: 'session-branch',
      behindMain: 2,
      aheadMain: 1,
    });
  });

  itGit('PF-F3 — targetRoot sur main → behindMain = 0, branch = "main"', () => {
    setHome(mkTmp('sdd-home-'));
    const { root, wt } = fixtureRetard(1);
    // Session dans le worktree, cible = le checkout principal (--repo) : le
    // champ est calculé sur `targetRoot`, pas sur la session.
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', wt, '--repo', root]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(norm(out.targetRoot)).toBe(norm(root));
    expect(out.freshness).toEqual({ branch: 'main', behindMain: 0, aheadMain: 0 });
  });

  itGit('PF-F4 — dépôt sans branche main locale (master) → behindMain = aheadMain = null, jamais 0', () => {
    // Mutation-témoin : remplacer le `null` par `0` quand git échoue → rouge.
    const root = mkTmp('sdd-git-');
    spawnSync('git', ['init', root]);
    spawnSync('git', ['-C', root, 'symbolic-ref', 'HEAD', 'refs/heads/master']);
    spawnSync('git', ['-C', root, 'config', 'user.email', 't@example.com']);
    spawnSync('git', ['-C', root, 'config', 'user.name', 'Test']);
    spawnSync('git', ['-C', root, 'config', 'commit.gpgsign', 'false']);
    commitFile(root, 'a.txt', 'a');
    expect(freshnessOf(root)).toEqual({ branch: 'master', behindMain: null, aheadMain: null });
  });

  itGit('PF-F5 — HEAD détaché → branch = null (jamais la chaîne "HEAD")', () => {
    // Mutation-témoin : ne pas filtrer la sortie littérale `HEAD` → rouge.
    const root = initRepo();
    commitFile(root, 'a.txt', 'a');
    const det = spawnSync('git', ['-C', root, 'checkout', '--detach']);
    expect(det.status, `checkout --detach a échoué: ${det.stderr}`).toBe(0);
    const f = freshnessOf(root);
    expect(f.branch).toBeNull();
    expect(f.behindMain).toBe(0);
    expect(f.aheadMain).toBe(0);
  });

  itGit('PF-F6 — freshnessOf appelé directement sur la fixture de PF-F2', () => {
    const { root, wt } = fixtureRetard(2);
    commitFile(wt, 'own.txt', 'own');
    expect(freshnessOf(wt)).toEqual({ branch: 'session-branch', behindMain: 2, aheadMain: 1 });
    expect(freshnessOf(root)).toEqual({ branch: 'main', behindMain: 0, aheadMain: 0 });
  });

  it('racine hors dépôt git → trois null, sans exception', () => {
    const dir = mkTmp('sdd-notrepo-');
    expect(freshnessOf(dir)).toEqual({ branch: null, behindMain: null, aheadMain: null });
  });
});

// ============================================================================
// SKILL-234 — verbes de lot : `lot`, `deps`, `escalations-diff` ; arguments (D5)
// ============================================================================
//
// specs/skill-234.md, § Tests. Doctrine de `gate.mjs` reprise (D1) : le script
// CONSTATE, le skill ARBITRE — code 0 pour tout constat, même défavorable ; 2
// sur argument ; 1 sur exception. Fixtures : dépôts git jetables, `$HOME`
// simulé (setHome), jamais le dépôt réel — sauf la garde de dérive (D3), qui
// lance le bundle backlog VERSIONNÉ de ce dépôt sur un dépôt temporaire.

const AUCUNE_ESCALADE = 'aucune escalade ouverte.\n';

// Injecteur `run` des verbes `lot` et `deps` : `git` passe au vrai lanceur,
// chaque appel est TRACÉ ; le CLI backlog (`node … escalations`) est
// intercepté et rend `escalations` — aucun bundle n'est lancé.
function runTrace({ escalations = AUCUNE_ESCALADE, code = 0 } = {}) {
  const appels = [];
  const run = (cmd, args, opts) => {
    appels.push({ cmd, args: [...args], opts });
    if (cmd !== 'git') {
      return { status: code, stdout: escalations, stderr: code ? 'panne du CLI\n' : '' };
    }
    return defaultRun(cmd, args, opts);
  };
  return { run, appels };
}

function jsonDuVerbe(argv, run) {
  const r = main(argv, run);
  expect(r.code, `stderr: ${r.stderr}`).toBe(0);
  return JSON.parse(r.stdout);
}

function entree(out, id) {
  const e = out.tickets.find((t) => t.ticket === id);
  expect(e, `aucune entrée pour ${id} dans ${JSON.stringify(out.tickets.map((t) => t.ticket))}`).toBeTruthy();
  return e;
}

// Écrit un ticket par `{ id: statut }` dans `root` (dépôt neuf par défaut), puis
// commite. `fm` ajoute des lignes de frontmatter (ex. `blockedBy`), `corps`
// remplace le corps.
function depotAvec(statuts, { root, fm = {}, corps = {} } = {}) {
  const r = root || initRepo();
  for (const [id, status] of Object.entries(statuts)) {
    const front = ticketFM(id, { status }) + (fm[id] ? '\n' + fm[id] : '');
    writeSpec(r, `specs/${id.toLowerCase()}.md`, front, corps[id] ? { body: corps[id] } : undefined);
  }
  commitAll(r);
  return r;
}

// Worktree de session forké de `root`, sur une branche neuve.
function worktreeDe(root, nom = 'session-wt') {
  const wt = path.join(mkTmp('sdd-wtroot-'), nom);
  const add = spawnSync('git', ['-C', root, 'worktree', 'add', wt, '-b', `branche-${nom}`]);
  expect(add.status, `git worktree add a échoué: ${add.stderr}`).toBe(0);
  return wt;
}

describe('checkoutPrincipal(root, run) (SKILL-234, D1)', () => {
  // ⚠️ Mutation témoin : rendre la DERNIÈRE entrée de `worktree list` → rouge.
  itGit('CP-1 — depuis un worktree → le checkout principal (première entrée de `git worktree list`)', () => {
    const root = depotAvec({ 'FOO-01': 'todo' });
    const wt = worktreeDe(root);
    expect(norm(checkoutPrincipal(wt))).toBe(norm(root));
    expect(norm(checkoutPrincipal(root))).toBe(norm(root));
  });

  it('CP-2 — racine hors dépôt git → null, sans exception', () => {
    expect(checkoutPrincipal(mkTmp('sdd-notrepo-'))).toBeNull();
  });

  // Une panne d'outillage n'est pas un constat (D1 : 1 sur exception).
  it('CP-3 — git introuvable (`res.error`) → exception', () => {
    const run = () => ({ error: new Error('spawn git ENOENT'), status: null, stdout: '', stderr: '' });
    expect(() => checkoutPrincipal('peu-importe', run)).toThrow(/ENOENT/);
  });
});

describe('main(argv, run) — verbe `lot`, phase `depart` (SKILL-234, D1)', () => {
  // ⚠️ Mutation témoin : classer `maturing` en `saute` → rouge.
  itGit('LOT-1 — lot nominal de deux `maturing` → `dans-la-passe` × 2, `anomalies` vide, `aMaturer` = les deux', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'maturing', 'FOO-02': 'maturing' });
    const out = jsonDuVerbe(['lot', '--ticket', 'FOO-01', '--ticket', 'FOO-02', '--session-root', root], runTrace().run);
    expect(out.verb).toBe('lot');
    expect(out.phase).toBe('depart');
    expect(out.tickets.map((t) => t.ticket)).toEqual(['FOO-01', 'FOO-02']);
    for (const t of out.tickets) {
      expect(t.regime).toBe('dans-la-passe');
      expect(t.statutRelu).toBe('maturing');
      expect(t.statutSource).toBe('checkout-principal');
      expect(t.resolve.specPath).toBe(`specs/${t.ticket.toLowerCase()}.md`);
      expect(t.resolveError).toBeNull();
    }
    expect(out.anomalies).toEqual([]);
    expect(out.aMaturer).toEqual(['FOO-01', 'FOO-02']);
    expect(norm(out.targetRoot)).toBe(norm(root));
    expect(norm(out.checkoutPrincipal)).toBe(norm(root));
  });

  itGit('LOT-2 — `todo` sans escalade → `dans-la-passe`, hors de `aMaturer`', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'todo' });
    const out = jsonDuVerbe(['lot', '--ticket', 'FOO-01', '--session-root', root], runTrace().run);
    expect(entree(out, 'FOO-01').regime).toBe('dans-la-passe');
    expect(out.anomalies).toEqual([]);
    expect(out.aMaturer).toEqual([]);
  });

  // ⚠️ Mutation témoin : classer `shipped` en `dans-la-passe` → rouge.
  itGit('LOT-3 — `merged` et `shipped` → `saute`, sans anomalie', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'merged', 'FOO-02': 'shipped' });
    const out = jsonDuVerbe(['lot', '--ticket', 'FOO-01', '--ticket', 'FOO-02', '--session-root', root], runTrace().run);
    expect(entree(out, 'FOO-01').regime).toBe('saute');
    expect(entree(out, 'FOO-02').regime).toBe('saute');
    expect(out.anomalies).toEqual([]);
    expect(out.aMaturer).toEqual([]);
  });

  // ⚠️ Mutation témoin : retirer `parked` de la liste des anomalies de départ → rouge.
  itGit('LOT-4 — `wip`, `parked`, `wont` → `anomalie` avec motif, une entrée d’`anomalies` chacun', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'wip', 'FOO-02': 'parked', 'FOO-03': 'wont' });
    const out = jsonDuVerbe(
      ['lot', '--ticket', 'FOO-01', '--ticket', 'FOO-02', '--ticket', 'FOO-03', '--session-root', root],
      runTrace().run
    );
    for (const [id, statut] of [['FOO-01', 'wip'], ['FOO-02', 'parked'], ['FOO-03', 'wont']]) {
      const e = entree(out, id);
      expect(e.regime).toBe('anomalie');
      expect(e.motif).toContain(statut);
    }
    expect(out.anomalies.map((a) => a.ticket)).toEqual(['FOO-01', 'FOO-02', 'FOO-03']);
  });

  // SKILL-236 (D3) : l'ambiguïté n'est plus un champ que `lot` lit, c'est un
  // échec de `resolve` qu'il relaie — même régime que l'id introuvable (LOT-6).
  // ⚠️ Mutation témoin : composer un message propre à `lot` pour l'id ambigu,
  // ou ne pas en faire une anomalie → rouge.
  itGit('LOT-5 — id ambigu sans `--repo` → `anomalie` dont le message est celui de `resolve` ; avec `--repo`, plus d’anomalie', () => {
    const home = mkTmp('sdd-home-');
    setHome(home);
    depotAvec({ 'FOO-01': 'todo' }, { root: initRepoAt(path.join(home, '.claude')) });
    const session = depotAvec({ 'FOO-01': 'todo' });
    const attendu = main(['resolve', '--ticket', 'FOO-01', '--session-root', session]);
    expect(attendu.code).toBe(1);
    const out = jsonDuVerbe(['lot', '--ticket', 'FOO-01', '--session-root', session], runTrace().run);
    const e = entree(out, 'FOO-01');
    expect(e.regime).toBe('anomalie');
    expect(e.resolveError).toBe(attendu.stderr);
    const a = out.anomalies.find((x) => x.ticket === 'FOO-01');
    expect(a.message).toBe(attendu.stderr);
    const avecRepo = jsonDuVerbe(
      ['lot', '--ticket', 'FOO-01', '--session-root', session, '--repo', session],
      runTrace().run
    );
    expect(entree(avecRepo, 'FOO-01').regime).toBe('dans-la-passe');
    expect(avecRepo.anomalies).toEqual([]);
  });

  // ⚠️ Mutation témoin : composer un message propre à `lot` au lieu de relayer
  // celui de `resolve` → rouge.
  it('LOT-6 — id introuvable → `anomalie` dont le message est celui de `resolve`', () => {
    setHome(mkTmp('sdd-home-'));
    const session = mkTmp('sdd-session-');
    const attendu = main(['resolve', '--ticket', 'NOPE-01', '--session-root', session]);
    expect(attendu.code).not.toBe(0);
    const out = jsonDuVerbe(['lot', '--ticket', 'NOPE-01', '--session-root', session], runTrace().run);
    const e = entree(out, 'NOPE-01');
    expect(e.regime).toBe('anomalie');
    expect(e.resolveError).toBe(attendu.stderr);
    const a = out.anomalies.find((x) => x.ticket === 'NOPE-01');
    expect(a.type).toBe('introuvable');
    expect(a.message).toBe(attendu.stderr);
  });

  // ⚠️ Mutation témoin : comparer les seuls `targetRoot` du premier id → rouge.
  itGit('LOT-7 — deux racines → anomalie `multi-depots` nommant les deux, `targetRoot` null', () => {
    const home = mkTmp('sdd-home-');
    setHome(home);
    const harness = depotAvec({ 'BAR-01': 'todo' }, { root: initRepoAt(path.join(home, '.claude')) });
    const session = depotAvec({ 'FOO-01': 'todo' });
    const out = jsonDuVerbe(
      ['lot', '--ticket', 'FOO-01', '--ticket', 'BAR-01', '--session-root', session],
      runTrace().run
    );
    const multi = out.anomalies.filter((a) => a.type === 'multi-depots');
    expect(multi).toHaveLength(1);
    expect(multi[0].message).toContain(toPosixPath(session));
    expect(multi[0].message).toContain(toPosixPath(harness));
    expect(out.targetRoot).toBeNull();
  });

  // ⚠️ Mutation témoin : retirer la commande `status --porcelain` du constat
  // de maturation hors `main` → rouge.
  itGit('LOT-8 — `todo` dont la spec est modifiée non commitée → anomalie « maturation hors `main` »', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'todo' });
    fs.appendFileSync(path.join(root, 'specs/foo-01.md'), '\nmaturation non commitée\n');
    const out = jsonDuVerbe(['lot', '--ticket', 'FOO-01', '--session-root', root], runTrace().run);
    const e = entree(out, 'FOO-01');
    expect(e.regime).toBe('anomalie');
    expect(e.maturationHorsMain.status.length).toBeGreaterThan(0);
    expect(out.anomalies.map((a) => a.type)).toEqual(['maturation-hors-main']);
  });

  // ⚠️ Mutation témoin : retirer le constat `main..HEAD` → rouge.
  itGit('LOT-9 — `todo` dont la spec est modifiée par un commit de branche absent de `main` → anomalie', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'todo' });
    const wt = worktreeDe(root);
    fs.appendFileSync(path.join(wt, 'specs/foo-01.md'), '\nmaturation de branche\n');
    commitAll(wt, 'docs(FOO-01): maturation');
    const out = jsonDuVerbe(['lot', '--ticket', 'FOO-01', '--session-root', wt], runTrace().run);
    const e = entree(out, 'FOO-01');
    expect(e.regime).toBe('anomalie');
    expect(e.maturationHorsMain.commits).toHaveLength(1);
    expect(out.anomalies.map((a) => a.type)).toEqual(['maturation-hors-main']);
  });

  // ⚠️ Mutation témoin : supprimer le repli sur le statut de la résolution →
  // rouge.
  itGit('LOT-10 — id présent dans un worktree, absent du checkout principal → statut repris de la résolution', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'todo' });
    const wt = worktreeDe(root);
    depotAvec({ 'FOO-03': 'maturing' }, { root: wt });
    const out = jsonDuVerbe(['lot', '--ticket', 'FOO-03', '--session-root', wt], runTrace().run);
    const e = entree(out, 'FOO-03');
    expect(e.statutSource).toBe('resolution');
    expect(e.statutRelu).toBe('maturing');
    expect(e.regime).toBe('dans-la-passe');
    expect(norm(out.checkoutPrincipal)).toBe(norm(root));
  });

  // ⚠️ Mutation témoin : ajouter à `aMaturer` tout `todo` (sans lire les
  // escalades) → rouge sur FOO-03 ; et, séparément, compter les escalades par
  // `includes` → rouge sur FOO-03 (la ligne de FOO-033).
  itGit('LOT-11 — `aMaturer` : les `maturing` et le `todo` porteur d’une escalade ; ni un `todo` sans, ni un `merged` porteur', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'maturing', 'FOO-02': 'todo', 'FOO-03': 'todo', 'FOO-04': 'merged' });
    const { run, appels } = runTrace({
      escalations:
        'FOO-02 · foo-02.md:12 · E1 (constat) — à arbitrer\n' +
        'FOO-033 · foo-033.md:4 · E1 — un autre ticket\n' +
        'FOO-04 · foo-04.md:9 · E3 — porteur livré\n',
    });
    const out = jsonDuVerbe(
      ['lot', '--ticket', 'FOO-01', '--ticket', 'FOO-02', '--ticket', 'FOO-03', '--ticket', 'FOO-04', '--session-root', root],
      run
    );
    expect(out.aMaturer).toEqual(['FOO-01', 'FOO-02']);
    expect(out.anomalies).toEqual([]);
    // Le récap final signale un id sauté porteur d'une escalade ouverte
    // (commands/sdd-run-lot.md, § Récap final) : `escaladeOuverte` le dit, pour
    // les `todo` de la passe et les sautés ; `null` là où rien n'a été lu.
    // ⚠️ Mutation témoin : ne lire les escalades que pour les `todo` → rouge sur FOO-04.
    expect(out.tickets.map((t) => [t.ticket, t.escaladeOuverte])).toEqual([
      ['FOO-01', null],
      ['FOO-02', true],
      ['FOO-03', false],
      ['FOO-04', true],
    ]);
    const cli = appels.filter((a) => a.cmd !== 'git');
    expect(cli).toHaveLength(1);
    expect(cli[0].args.slice(-1)).toEqual(['escalations']);
    expect(norm(cli[0].args[0])).toBe(norm(path.join(os.homedir(), '.claude', 'tools', 'backlog', 'backlog.mjs')));
    expect(norm(cli[0].opts.cwd)).toBe(norm(root));
  });

  itGit('LOT-12 — CLI `escalations` en échec → anomalie `escalations`, constat en code 0', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'todo' });
    const out = jsonDuVerbe(['lot', '--ticket', 'FOO-01', '--session-root', root], runTrace({ escalations: '', code: 1 }).run);
    expect(out.anomalies.map((a) => a.type)).toEqual(['escalations']);
    expect(out.anomalies[0].message).toContain('panne du CLI');
  });

  // ⚠️ Mutation témoin : retirer `--no-optional-locks` d'une seule des
  // commandes git de `lot` → rouge.
  itGit('LOT-13 — aucune commande git de `lot` sans `--no-optional-locks`', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'todo', 'FOO-02': 'maturing' });
    const { run, appels } = runTrace();
    jsonDuVerbe(['lot', '--ticket', 'FOO-01', '--ticket', 'FOO-02', '--session-root', root], run);
    const git = appels.filter((a) => a.cmd === 'git');
    expect(git.length, 'lot lance au moins worktree list, status et log').toBeGreaterThanOrEqual(3);
    for (const a of git) expect(a.args, a.args.join(' ')).toContain('--no-optional-locks');
    // Finding 6 de la revue : la résolution (`resolve`) passe AUSSI par
    // l'injecteur — sans quoi ce test ne verrait pas ses commandes, et
    // l'invariant qu'il nomme ne serait tenu que pour la moitié de `lot`.
    // ⚠️ Mutation témoin : rendre à `checkSpecOnMain` un `spawnSync` direct → rouge.
    const sous = git.map((a) => a.args.filter((x) => x !== '--no-optional-locks' && x !== '-C'));
    for (const cmd of ['--git-common-dir', 'cat-file', 'show', 'rev-list']) {
      expect(sous.some((s) => s.includes(cmd)), `commande de la résolution tracée : ${cmd}`).toBe(true);
    }
  });

  // Finding 6 de la revue : en cross-repo, la résolution lance aussi
  // `remote get-url` (slug) et `for-each-ref` (branche créable).
  itGit('LOT-14 — cross-repo (`--repo`) : les commandes de la résolution passent `--no-optional-locks` elles aussi', () => {
    setHome(mkTmp('sdd-home-'));
    const session = depotAvec({ 'BAR-01': 'todo' });
    const cible = depotAvec({ 'FOO-01': 'todo' });
    const { run, appels } = runTrace();
    const out = jsonDuVerbe(['lot', '--ticket', 'FOO-01', '--session-root', session, '--repo', cible], run);
    expect(entree(out, 'FOO-01').resolve.mode).toBe('cross-repo');
    const git = appels.filter((a) => a.cmd === 'git');
    for (const cmd of ['for-each-ref', 'remote', '--show-toplevel']) {
      expect(git.some((a) => a.args.includes(cmd)), `commande tracée : ${cmd}`).toBe(true);
    }
    for (const a of git) expect(a.args, a.args.join(' ')).toContain('--no-optional-locks');
  });
});

describe('main(argv, run) — verbe `lot`, phase `cycle` (SKILL-234, D1)', () => {
  // Fixture : `root` sur `main` porte FOO-01 (maturing) et FOO-02 (todo) ; la
  // session est un worktree forké, qui porte en plus FOO-03, absent de `main`.
  function fixtureCycle() {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'maturing', 'FOO-02': 'todo' });
    const wt = worktreeDe(root);
    depotAvec({ 'FOO-03': 'maturing' }, { root: wt });
    return { root, wt };
  }
  const argvCycle = (wt) => [
    'lot', '--ticket', 'FOO-01', '--ticket', 'FOO-02', '--ticket', 'FOO-03', '--session-root', wt, '--phase', 'cycle',
  ];

  // ⚠️ Mutation témoin : appliquer en `cycle` le repli de départ → rouge sur FOO-03.
  itGit('CYC-1 — absent du checkout principal → anomalie ; `maturing` → anomalie ; `todo` → `lancer`', () => {
    const { wt } = fixtureCycle();
    const out = jsonDuVerbe(argvCycle(wt), runTrace().run);
    expect(out.phase).toBe('cycle');
    expect(entree(out, 'FOO-01').regime).toBe('anomalie');
    expect(entree(out, 'FOO-02').regime).toBe('lancer');
    expect(entree(out, 'FOO-03').regime).toBe('anomalie');
    expect(entree(out, 'FOO-03').statutRelu).toBeNull();
    expect(out.anomalies.map((a) => [a.ticket, a.type])).toEqual([
      ['FOO-01', 'maturation-hors-main'],
      ['FOO-03', 'maturation-hors-main'],
    ]);
    expect(out.aMaturer).toBeNull();
  });

  itGit('CYC-2 — `merged`/`shipped` → `saute` en `cycle` aussi', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'merged', 'FOO-02': 'shipped' });
    const out = jsonDuVerbe(
      ['lot', '--ticket', 'FOO-01', '--ticket', 'FOO-02', '--session-root', root, '--phase', 'cycle'],
      runTrace().run
    );
    expect(out.tickets.map((t) => t.regime)).toEqual(['saute', 'saute']);
    expect(out.anomalies).toEqual([]);
  });

  itGit('CYC-3 — la même fixture en `depart` : FOO-03 repris de la résolution, dans la passe', () => {
    const { wt } = fixtureCycle();
    const argv = argvCycle(wt).slice(0, -2);
    const out = jsonDuVerbe(argv, runTrace().run);
    expect(entree(out, 'FOO-03').regime).toBe('dans-la-passe');
    expect(entree(out, 'FOO-01').regime).toBe('dans-la-passe');
  });

  // Finding 4 de la revue : la phase `cycle` sert AVANT et APRÈS le cycle
  // (`/sdd-run-lot` § Étape 3, points 1 et 6). Un motif qui date le constat
  // (« avant le cycle ») est faux au point 6.
  // ⚠️ Mutation témoin : remettre « avant le cycle » dans le motif → rouge.
  itGit('CYC-4 — `wip` relu en `cycle` → anomalie dont le motif nomme le statut, sans dater le constat', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'wip' });
    const out = jsonDuVerbe(['lot', '--ticket', 'FOO-01', '--session-root', root, '--phase', 'cycle'], runTrace().run);
    const e = entree(out, 'FOO-01');
    expect(e.regime).toBe('anomalie');
    expect(e.motif).toContain('`wip`');
    expect(e.motif).not.toMatch(/avant|après/);
  });
});

describe('lireDependances(root, id) — motifs de D2, grammaire de l’id (SKILL-234)', () => {
  function depsDuCorps(corps, fmExtra) {
    const root = mkTmp('sdd-deps-');
    writeSpec(
      root,
      'specs/foo-01.md',
      ticketFM('FOO-01') + (fmExtra ? '\n' + fmExtra : ''),
      { body: '# FOO-01\n\n' + corps }
    );
    return lireDependances(root, 'FOO-01');
  }

  // Un cas par motif de `commands/sdd-run-ticket.md` § Étape 4 (D2).
  // ⚠️ Mutation témoin : retirer un motif du lecteur → le cas de ce motif rougit.
  it.each([
    ['`**Dépend de** : X`', '**Dépend de** : BAR-02 (le socle doit exister).\n'],
    ['`Dépend de : X`', 'Dépend de : BAR-02\n'],
    ['`Dépend de X`', 'Dépend de BAR-02, qui doit être livré.\n'],
    ['`⛔ **Bloqué** par X`', '⛔ **Bloqué** par BAR-02.\n'],
  ])('DEP-M — motif %s → [BAR-02]', (_nom, corps) => {
    expect(depsDuCorps(corps)).toEqual(['BAR-02']);
  });

  it('DEP-M — champ `blockedBy: A, B` du frontmatter → [A, B]', () => {
    expect(depsDuCorps('rien.\n', 'blockedBy: BAR-02, BAR-03')).toEqual(['BAR-02', 'BAR-03']);
  });

  it('DEP-M — frontmatter puis corps, sans doublon, dans l’ordre d’apparition', () => {
    expect(depsDuCorps('**Dépend de** : BAR-04 + BAR-02.\n', 'blockedBy: BAR-02')).toEqual(['BAR-02', 'BAR-04']);
  });

  // SKILL-285 : id à plusieurs segments (`DECK-VERSION-WIZARD-NN`, `PERF-CPU-NN`).
  // ⚠️ Mutation témoin : remettre `ID_SOURCE` à `[A-Z][A-Z0-9]*-[0-9]+` → rouge.
  it('DEP-M — id multi-segments, frontmatter → ids entiers', () => {
    expect(depsDuCorps('rien.\n', 'blockedBy: DECK-VERSION-WIZARD-62, PERF-CPU-03')).toEqual([
      'DECK-VERSION-WIZARD-62',
      'PERF-CPU-03',
    ]);
  });

  it('DEP-M — id multi-segments, corps en liste → id entier, pas son suffixe', () => {
    expect(depsDuCorps('**Dépend de** : DECK-VERSION-WIZARD-76 et BAR-02.\n')).toEqual([
      'DECK-VERSION-WIZARD-76',
      'BAR-02',
    ]);
  });

  // ⚠️ Mutation témoin : relâcher le dernier segment en `[A-Z0-9]+` → rouge.
  it('DEP-N — placeholder multi-segments `DECK-VERSION-WIZARD-NN` → aucune dépendance', () => {
    expect(depsDuCorps('Dépend de DECK-VERSION-WIZARD-NN\n')).toEqual([]);
  });

  // Négatifs de grammaire : un placeholder, une citation de motif en code, un
  // titre sans id ne sont pas des dépendances.
  // ⚠️ Mutation témoin : ne pas retirer les spans de code avant la lecture →
  // rouge sur le premier cas.
  it.each([
    ['span de code', 'Le motif `Dépend de BAR-02` est cité ici.\n'],
    ['span de code double', 'Le motif `` `Dépend de BAR-02` `` est cité ici.\n'],
    ['bloc clôturé', '```\nDépend de BAR-02\n```\n'],
    ['placeholder SKILL-NN', 'Dépend de SKILL-NN\n'],
    ['placeholder TICKET-X', 'Bloqué par TICKET-X\n'],
    ['titre sans id', '## Dépend de\n\n- BAR-02\n'],
  ])('DEP-N — %s → aucune dépendance', (_nom, corps) => {
    expect(depsDuCorps(corps)).toEqual([]);
  });

  it('DEP-N — id introuvable dans la racine → null', () => {
    expect(lireDependances(mkTmp('sdd-deps-'), 'FOO-01')).toBeNull();
  });

  // § Portée 1 : `resolveTicket` rend en plus le champ `blockedBy` BRUT.
  it('DEP-R — `resolveTicket` rend `blockedBy` brut (chaîne vide sans le champ)', () => {
    const root = mkTmp('sdd-deps-');
    writeSpec(root, 'specs/foo-01.md', ticketFM('FOO-01') + '\nblockedBy: BAR-02, BAR-03');
    writeSpec(root, 'specs/foo-02.md', ticketFM('FOO-02'));
    expect(resolveTicket(root, 'FOO-01').blockedBy).toBe('BAR-02, BAR-03');
    expect(resolveTicket(root, 'FOO-02').blockedBy).toBe('');
  });
});

describe('classerDependances({ id, lot, bloqueurs }) (SKILL-234)', () => {
  // ⚠️ Mutation témoin : tester l'ordre AVANT le statut livré → rouge sur BAR-03.
  it('CLS-1 — introuvable, livré (même placé après), avant, après, hors lot non livré', () => {
    const r = classerDependances({
      id: 'FOO-01',
      lot: ['BAR-01', 'FOO-01', 'BAR-02', 'BAR-03'],
      bloqueurs: [
        { bloqueur: 'BAR-01', statut: 'todo', racine: 'r' },
        { bloqueur: 'BAR-02', statut: 'todo', racine: 'r' },
        { bloqueur: 'BAR-03', statut: 'merged', racine: 'r' },
        { bloqueur: 'BAZ-09', statut: 'wip', racine: 'r' },
        { bloqueur: 'ZZZ-99', statut: null, racine: null },
      ],
    });
    expect(r.map((d) => [d.bloqueur, d.regime, d.souci])).toEqual([
      ['BAR-01', 'lot-avant', false],
      ['BAR-02', 'ordre-contraire', true],
      ['BAR-03', 'livre', false],
      ['BAZ-09', 'non-livre', true],
      ['ZZZ-99', 'introuvable', true],
    ]);
  });
});

describe('main(argv, run) — verbe `deps` (SKILL-234, D1/D2)', () => {
  const depsJSON = (argv) => jsonDuVerbe(['deps', ...argv], runTrace().run);

  // ⚠️ Mutation témoin : inverser la comparaison d'ordre → rouge sur DEP-1 et DEP-2.
  itGit('DEP-1 — bloqueur du lot placé avant l’id → aucun souci', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'todo', 'FOO-02': 'todo' }, { fm: { 'FOO-01': 'blockedBy: FOO-02' } });
    const out = depsJSON(['--ticket', 'FOO-02', '--ticket', 'FOO-01', '--session-root', root]);
    expect(entree(out, 'FOO-01').dependances.map((d) => d.regime)).toEqual(['lot-avant']);
    expect(out.soucis).toEqual([]);
  });

  itGit('DEP-2 — bloqueur du lot placé après → souci « ordre contraire », avec son statut', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'todo', 'FOO-02': 'todo' }, { fm: { 'FOO-01': 'blockedBy: FOO-02' } });
    const out = depsJSON(['--ticket', 'FOO-01', '--ticket', 'FOO-02', '--session-root', root]);
    expect(out.soucis).toEqual([
      expect.objectContaining({ ticket: 'FOO-01', bloqueur: 'FOO-02', motif: 'ordre-contraire', statut: 'todo' }),
    ]);
  });

  itGit('DEP-3 — bloqueur hors lot `merged` ou `shipped` → rien', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec(
      { 'FOO-01': 'todo', 'BAR-01': 'merged', 'BAR-02': 'shipped' },
      { fm: { 'FOO-01': 'blockedBy: BAR-01, BAR-02' } }
    );
    const out = depsJSON(['--ticket', 'FOO-01', '--session-root', root]);
    expect(entree(out, 'FOO-01').dependances.map((d) => [d.bloqueur, d.statut, d.regime])).toEqual([
      ['BAR-01', 'merged', 'livre'],
      ['BAR-02', 'shipped', 'livre'],
    ]);
    expect(out.soucis).toEqual([]);
  });

  itGit('DEP-4 — bloqueur hors lot `todo` → souci avec son statut', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'todo', 'BAR-01': 'todo' }, { corps: { 'FOO-01': '**Dépend de** : BAR-01\n' } });
    const out = depsJSON(['--ticket', 'FOO-01', '--session-root', root]);
    expect(out.soucis).toEqual([
      expect.objectContaining({ ticket: 'FOO-01', bloqueur: 'BAR-01', motif: 'non-livre', statut: 'todo' }),
    ]);
  });

  // SKILL-285. ⚠️ Mutation témoin : `ID_SOURCE` à un tiret → `soucis: []`, rouge.
  itGit('DEP-4b — bloqueur multi-segments `wip` → souci non-livre', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec(
      { 'FOO-01': 'todo', 'DECK-VERSION-WIZARD-76': 'wip' },
      { fm: { 'FOO-01': 'blockedBy: DECK-VERSION-WIZARD-76' } }
    );
    const out = depsJSON(['--ticket', 'FOO-01', '--session-root', root]);
    expect(out.soucis).toEqual([
      expect.objectContaining({ ticket: 'FOO-01', bloqueur: 'DECK-VERSION-WIZARD-76', motif: 'non-livre', statut: 'wip' }),
    ]);
  });

  // ⚠️ Mutation témoin : présumer livré un bloqueur introuvable → rouge.
  itGit('DEP-5 — bloqueur introuvable → souci, statut « introuvable », racines scannées listées', () => {
    const home = mkTmp('sdd-home-');
    setHome(home);
    const root = depotAvec({ 'FOO-01': 'todo' }, { fm: { 'FOO-01': 'blockedBy: ZZZ-99' } });
    const out = depsJSON(['--ticket', 'FOO-01', '--session-root', root]);
    expect(out.soucis).toHaveLength(1);
    const s = out.soucis[0];
    expect(s).toEqual(expect.objectContaining({ bloqueur: 'ZZZ-99', motif: 'introuvable', statut: 'introuvable' }));
    expect(s.racinesScannees.map(norm)).toEqual([norm(root), norm(path.join(home, '.claude'))]);
  });

  itGit('DEP-6 — bloqueur trouvé seulement dans `$HOME/.claude` → statut relu là', () => {
    const home = mkTmp('sdd-home-');
    setHome(home);
    const harness = depotAvec({ 'BAR-01': 'shipped' }, { root: initRepoAt(path.join(home, '.claude')) });
    const root = depotAvec({ 'FOO-01': 'todo' }, { fm: { 'FOO-01': 'blockedBy: BAR-01' } });
    const out = depsJSON(['--ticket', 'FOO-01', '--session-root', root]);
    const [d] = entree(out, 'FOO-01').dependances;
    expect(d.statut).toBe('shipped');
    expect(d.regime).toBe('livre');
    expect(norm(d.racine)).toBe(norm(harness));
  });

  // ⚠️ Mutation témoin : retirer la racine de session de la recherche → rouge.
  itGit('DEP-7 — bloqueur trouvé seulement dans la racine de session (cible nommée par `--repo`) → statut relu là', () => {
    setHome(mkTmp('sdd-home-'));
    const session = depotAvec({ 'BLG-18': 'merged' });
    const cible = depotAvec({ 'FOO-01': 'todo' }, { fm: { 'FOO-01': 'blockedBy: BLG-18' } });
    const out = depsJSON(['--ticket', 'FOO-01', '--session-root', session, '--repo', cible]);
    const [d] = entree(out, 'FOO-01').dependances;
    expect(d.statut).toBe('merged');
    expect(norm(d.racine)).toBe(norm(session));
    expect(out.soucis).toEqual([]);
  });

  // Non-régression SKILL-236 (§ Portée 1) : `deps` n'échoue pas sur un nom
  // présent dans deux dépôts — un bloqueur n'a pas de `--repo` pour lever
  // l'ambiguïté, il est résolu au premier trouvé (la racine cible d'abord).
  // L'id contrôlé lui-même, présent dans les deux dépôts, se LOCALISE
  // (`localiserTicket`) sans passer par l'échec de `resolve`.
  // ⚠️ Mutation témoin : faire échouer `localiserTicket` sur l'ambiguïté (au
  // lieu de `resolution`) → rouge (`non-controle` + `resolveError`).
  itGit('DEP-7b — bloqueur présent dans la racine cible ET dans `$HOME/.claude` → statut relu dans la cible, aucun échec', () => {
    const home = mkTmp('sdd-home-');
    setHome(home);
    depotAvec({ 'FOO-01': 'todo', 'BAR-01': 'todo' }, { root: initRepoAt(path.join(home, '.claude')) });
    const cible = depotAvec({ 'FOO-01': 'todo', 'BAR-01': 'merged' }, { fm: { 'FOO-01': 'blockedBy: BAR-01' } });
    const out = depsJSON(['--ticket', 'FOO-01', '--session-root', cible]);
    const e = entree(out, 'FOO-01');
    expect(e.regime).toBe('controle');
    expect(e.resolveError).toBeNull();
    const [d] = e.dependances;
    expect(d.statut).toBe('merged');
    expect(norm(d.racine)).toBe(norm(cible));
    expect(out.soucis).toEqual([]);
  });

  // Le statut d'un bloqueur se relit dans le checkout principal de son dépôt,
  // jamais dans un worktree qui porterait l'état d'avant un `/send` (D2).
  itGit('DEP-8 — bloqueur relu dans le checkout principal, pas dans le worktree de session', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'todo', 'BAR-01': 'todo' }, { fm: { 'FOO-01': 'blockedBy: BAR-01' } });
    const wt = worktreeDe(root);
    depotAvec({ 'BAR-01': 'merged' }, { root });
    const out = depsJSON(['--ticket', 'FOO-01', '--session-root', wt]);
    const [d] = entree(out, 'FOO-01').dependances;
    expect(d.statut).toBe('merged');
    expect(norm(d.racine)).toBe(norm(root));
  });

  itGit('DEP-9 — bloqueur du lot placé après l’id mais `merged` → rien (pas « ordre contraire »)', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'todo', 'FOO-02': 'merged' }, { fm: { 'FOO-01': 'blockedBy: FOO-02' } });
    const out = depsJSON(['--ticket', 'FOO-01', '--ticket', 'FOO-02', '--session-root', root]);
    expect(entree(out, 'FOO-01').dependances.map((d) => d.regime)).toEqual(['livre']);
    expect(out.soucis).toEqual([]);
  });

  // Forme du lot (plusieurs `--ticket`) : seuls les `todo` sont contrôlés.
  // ⚠️ Mutation témoin : contrôler tout id, quel que soit son statut ET la
  // forme d'appel → rouge.
  itGit('DEP-10 — lot de plusieurs `--ticket`, id relu `wip` → `non-controle`, avec son statut, sans dépendance lue', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec(
      { 'FOO-01': 'wip', 'BAR-01': 'todo', 'BAZ-01': 'todo' },
      { fm: { 'FOO-01': 'blockedBy: BAR-01' } }
    );
    const out = depsJSON(['--ticket', 'FOO-01', '--ticket', 'BAZ-01', '--session-root', root]);
    const e = entree(out, 'FOO-01');
    expect(e.regime).toBe('non-controle');
    expect(e.statut).toBe('wip');
    expect(e.dependances).toEqual([]);
    expect(entree(out, 'BAZ-01').regime).toBe('controle');
    expect(out.soucis).toEqual([]);
  });

  // Forme de `/sdd-run-ticket` (un seul `--ticket`) : l'id est contrôlé quel
  // que soit son statut — un `wip` relancé après confirmation à l'Étape 1.5
  // garde son contrôle (arbitrage de l'escalade E1, 2026-11-19).
  // ⚠️ Mutation témoin : revenir à « `todo` seul » dans les deux formes → rouge.
  itGit('DEP-10b — un seul `--ticket` relu `wip`, bloqueur `todo` → contrôlé, souci avec son statut', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'wip', 'BAR-01': 'todo' }, { fm: { 'FOO-01': 'blockedBy: BAR-01' } });
    const out = depsJSON(['--ticket', 'FOO-01', '--session-root', root]);
    const e = entree(out, 'FOO-01');
    expect(e.regime).toBe('controle');
    expect(e.statut).toBe('wip');
    expect(e.dependances.map((d) => [d.bloqueur, d.statut, d.regime])).toEqual([['BAR-01', 'todo', 'non-livre']]);
    expect(out.soucis).toEqual([
      expect.objectContaining({ ticket: 'FOO-01', bloqueur: 'BAR-01', motif: 'non-livre', statut: 'todo' }),
    ]);
  });

  itGit('DEP-11 — un seul `--ticket` → pas de régime d’ordre (le bloqueur est hors lot)', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'todo', 'FOO-02': 'todo' }, { fm: { 'FOO-01': 'blockedBy: FOO-02' } });
    const out = depsJSON(['--ticket', 'FOO-01', '--session-root', root]);
    expect(out.soucis.map((s) => s.motif)).toEqual(['non-livre']);
  });

  itGit('DEP-12 — aucune commande git de `deps` sans `--no-optional-locks`', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'todo', 'BAR-01': 'todo' }, { fm: { 'FOO-01': 'blockedBy: BAR-01' } });
    const { run, appels } = runTrace();
    jsonDuVerbe(['deps', '--ticket', 'FOO-01', '--session-root', root], run);
    const git = appels.filter((a) => a.cmd === 'git');
    expect(git.length).toBeGreaterThan(0);
    for (const a of git) expect(a.args, a.args.join(' ')).toContain('--no-optional-locks');
  });

  // Finding 7 de la revue : `deps` ne lit que la racine cible et le statut
  // d'un id ; il ne calcule pas les gardes de `resolve` (fraîcheur, spec sur
  // `main`, slug, branche créable), ni ne relit un JSON sérialisé.
  // ⚠️ Mutation témoin : faire repasser `deps` par la résolution complète → rouge.
  itGit('DEP-13 — `deps` ne lance aucune commande des gardes de `resolve`, même en cross-repo', () => {
    setHome(mkTmp('sdd-home-'));
    const session = depotAvec({ 'BAR-01': 'todo' });
    const cible = depotAvec({ 'FOO-01': 'todo' }, { fm: { 'FOO-01': 'blockedBy: BAR-01' } });
    const { run, appels } = runTrace();
    const out = jsonDuVerbe(['deps', '--ticket', 'FOO-01', '--session-root', session, '--repo', cible], run);
    expect(out.soucis.map((s) => [s.bloqueur, s.statut])).toEqual([['BAR-01', 'todo']]);
    const git = appels.filter((a) => a.cmd === 'git');
    for (const cmd of ['cat-file', 'show', 'rev-list', 'for-each-ref', 'remote', '--git-common-dir']) {
      expect(git.filter((a) => a.args.includes(cmd)).map((a) => a.args.join(' ')), `garde de resolve : ${cmd}`).toEqual([]);
    }
  });
});

describe('parseEscalationsLine / diffEscalations (SKILL-234, D1/D3)', () => {
  it('ESC-P1 — une ligne `ID · fichier:ligne · titre` → { id, fichier, ligne, titre }', () => {
    expect(parseEscalationsLine('SKILL-207 · skill-207.md:358 · E1 (constat) — S5 · recopie')).toEqual({
      id: 'SKILL-207',
      fichier: 'skill-207.md',
      ligne: 358,
      titre: 'E1 (constat) — S5 · recopie',
    });
  });

  it('ESC-P2 — « aucune escalade ouverte. » et une ligne vide ne sont pas des escalades', () => {
    expect(parseEscalationsLine('aucune escalade ouverte.')).toBeNull();
    expect(parseEscalationsLine('')).toBeNull();
  });

  const L = (id, fichier, ligne, titre) => `${id} · ${fichier}:${ligne} · ${titre}`;

  it('ESC-D1 — escalade neuve de l’id → `nouvelles`', () => {
    const apres = L('SKILL-15', 'skill-15.md', 40, 'E1 — neuve');
    expect(diffEscalations('aucune escalade ouverte.\n', apres, 'SKILL-15')).toEqual([
      { id: 'SKILL-15', fichier: 'skill-15.md', titre: 'E1 — neuve' },
    ]);
  });

  it('ESC-D2 — escalade préexistante déplacée (même clé, autre ligne) → rien', () => {
    const avant = L('SKILL-15', 'skill-15.md', 40, 'E1 — ancienne');
    const apres = L('SKILL-15', 'skill-15.md', 97, 'E1 — ancienne');
    expect(diffEscalations(avant, apres, 'SKILL-15')).toEqual([]);
  });

  // ⚠️ Mutation témoin : comparer l'id par `includes` au lieu de l'égalité
  // stricte → rouge (SKILL-15 est une sous-chaîne de SKILL-153).
  it('ESC-D3 — `SKILL-15` ne compte pas une ligne de `SKILL-153`', () => {
    const apres = L('SKILL-153', 'skill-153.md', 10, 'E1 — voisine');
    expect(diffEscalations('', apres, 'SKILL-15')).toEqual([]);
  });

  it('ESC-D4 — un titre qui cite un autre id ne compte pas', () => {
    const apres = L('SKILL-99', 'skill-99.md', 10, 'E1 — contredit SKILL-15');
    expect(diffEscalations('', apres, 'SKILL-15')).toEqual([]);
  });

  it('ESC-D5 — « aucune escalade ouverte. » des deux côtés → aucune clé', () => {
    expect(diffEscalations('aucune escalade ouverte.', 'aucune escalade ouverte.', 'SKILL-15')).toEqual([]);
  });

  // ⚠️ Mutation témoin : comparer des ENSEMBLES de clés au lieu de multiensembles → rouge.
  it('ESC-D6 — deux escalades de même clé avant, trois après → une nouvelle', () => {
    const k = (n) => L('SKILL-15', 'skill-15.md', n, 'E1 — même titre');
    const avant = [k(1), k(2)].join('\n');
    const apres = [k(1), k(2), k(3)].join('\r\n');
    expect(diffEscalations(avant, apres, 'SKILL-15')).toEqual([
      { id: 'SKILL-15', fichier: 'skill-15.md', titre: 'E1 — même titre' },
    ]);
  });
});

describe('main(argv) — verbe `escalations-diff` (SKILL-234, D1/D3)', () => {
  function fichier(contenu) {
    const f = path.join(mkTmp('sdd-esc-'), 'escalations.txt');
    fs.writeFileSync(f, contenu);
    return f;
  }

  it('ESC-V1 — deux fichiers capturés → JSON `nouvelles`, code 0', () => {
    const avant = fichier('aucune escalade ouverte.\n');
    const apres = fichier('SKILL-15 · skill-15.md:3 · E1 — neuve\n');
    const r = main(['escalations-diff', '--ticket', 'SKILL-15', '--before', avant, '--after', apres]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out.verb).toBe('escalations-diff');
    expect(out.ticket).toBe('SKILL-15');
    expect(out.nouvelles).toEqual([{ id: 'SKILL-15', fichier: 'skill-15.md', titre: 'E1 — neuve' }]);
  });

  it('ESC-V2 — `--before` manquant → code 2, « manquant »', () => {
    const apres = fichier('');
    const r = main(['escalations-diff', '--ticket', 'SKILL-15', '--after', apres]);
    expect(r.code).toBe(2);
    expect(r.stderr).toMatch(/manquant/);
  });

  it('ESC-V3 — fichier absent → code 1, message qui le nomme', () => {
    const apres = fichier('');
    const absent = path.join(mkTmp('sdd-esc-'), 'absent.txt');
    const r = main(['escalations-diff', '--ticket', 'SKILL-15', '--before', absent, '--after', apres]);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain('absent.txt');
  });

  // Finding 5 de la revue : une capture dont le CLI a échoué (fichier vide,
  // ou sans aucune ligne que rend `escalations`) n'est pas « aucune escalade
  // nouvelle ». Le CLI rend toujours au moins une ligne : une escalade, ou
  // « aucune escalade ouverte. ».
  // ⚠️ Mutation témoin : accepter une capture sans ligne reconnue → rouge.
  it.each([
    ['vide', ''],
    ['sans ligne d’`escalations`', 'Error: panne du bundle\n    at x (y.mjs:1:1)\n'],
  ])('ESC-V4 — capture %s (`--after`) → code 1, message qui nomme le fichier', (_nom, contenu) => {
    const avant = fichier('aucune escalade ouverte.\n');
    const apres = fichier(contenu);
    const r = main(['escalations-diff', '--ticket', 'SKILL-15', '--before', avant, '--after', apres]);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain(toPosixPath(apres));
    expect(r.stderr).toContain('--after');
  });
});

describe('main(argv) — arguments : drapeau inconnu, `--ticket` répété (SKILL-234, D5)', () => {
  // ⚠️ Mutation témoin : ranger de nouveau un drapeau inconnu dans `_` sans
  // échouer → rouge sur les cinq verbes.
  it.each([
    ['resolve', ['--ticket', 'FOO-01', '--session-root', 'x']],
    ['locate', ['--ticket', 'FOO-01', '--mode', 'same-repo', '--session-root', 'x']],
    ['lot', ['--ticket', 'FOO-01', '--session-root', 'x']],
    ['deps', ['--ticket', 'FOO-01', '--session-root', 'x']],
    ['escalations-diff', ['--ticket', 'FOO-01', '--before', 'a', '--after', 'b']],
  ])('ARG-1 — `%s` avec un drapeau inconnu → code 2, message qui le nomme', (verbe, argv) => {
    const r = main([verbe, ...argv, '--bogus']);
    expect(r.code).toBe(2);
    expect(r.stderr).toContain('--bogus');
  });

  it('ARG-2 — un drapeau d’un AUTRE verbe est inconnu ici (`resolve --phase`) → code 2', () => {
    expect(main(['resolve', '--ticket', 'FOO-01', '--session-root', 'x', '--phase', 'cycle']).code).toBe(2);
  });

  // Chaque argv ne porte QUE des drapeaux connus du verbe : le `2` attendu ne
  // peut venir que du `--ticket` répété, jamais d'un drapeau inconnu (ARG-1).
  // ⚠️ Mutation témoin : admettre `--ticket` répété pour tout verbe → rouge.
  it.each([
    ['resolve', ['--session-root', 'x']],
    ['locate', ['--mode', 'same-repo', '--session-root', 'x']],
    ['escalations-diff', ['--before', 'a', '--after', 'b']],
  ])('ARG-3 — `%s --ticket A --ticket B` → code 2, message sur `--ticket`', (verbe, reste) => {
    const r = main([verbe, '--ticket', 'FOO-01', '--ticket', 'FOO-02', ...reste]);
    expect(r.code).toBe(2);
    expect(r.stderr).toMatch(/--ticket.*répété/);
  });

  it('ARG-4 — `lot --phase` hors depart|cycle → code 2, message qui nomme la valeur', () => {
    const r = main(['lot', '--ticket', 'FOO-01', '--session-root', 'x', '--phase', 'milieu']);
    expect(r.code).toBe(2);
    expect(r.stderr).toContain('milieu');
  });

  // Le message est celui de l'argument manquant, pas l'usage générique d'un
  // verbe inconnu.
  it.each(['lot', 'deps'])('ARG-5 — `%s` sans `--ticket` ou sans `--session-root` → code 2, « manquant »', (verbe) => {
    for (const argv of [[verbe, '--session-root', 'x'], [verbe, '--ticket', 'FOO-01']]) {
      const r = main(argv);
      expect(r.code).toBe(2);
      expect(r.stderr).toMatch(/manquant/);
    }
  });

  // Non-régression : un seul `--ticket`, le JSON de `resolve` garde ses clés.
  // ⚠️ Mutation témoin : émettre `tickets` dans le JSON de `resolve` → rouge.
  itGit('ARG-6 — `resolve` avec un seul `--ticket` → JSON inchangé (mêmes clés, même ordre)', () => {
    setHome(mkTmp('sdd-home-'));
    const root = depotAvec({ 'FOO-01': 'todo' });
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', root]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    expect(Object.keys(JSON.parse(r.stdout))).toEqual([
      'ticket', 'found', 'targetRoot', 'mode', 'source', 'specPath', 'absoluteSpecPath',
      'status', 'model', 'effort', 'review', 'steps', 'worktreePath', 'branch', 'freshness', 'guards',
    ]);
  });
});

// Garde de dérive (D3) : le format de ligne d'`escalations` est un contrat entre
// deux dépôts — `backlog-cli` le produit, `preflight` le lit. Le bundle lancé
// est celui de CE dépôt (`tools/backlog/backlog.mjs`, l'artefact installé), sur
// un dépôt temporaire porteur d'une escalade.
describe('garde de dérive — le bundle backlog rend une ligne que `parseEscalationsLine` lit (SKILL-234, D3)', () => {
  const BUNDLE = fileURLToPath(new URL('../tools/backlog/backlog.mjs', import.meta.url));

  it('DRV-1 — `escalations` sur un dépôt porteur → { id, fichier, titre } lus', () => {
    const dir = mkTmp('sdd-drift-');
    writeSpec(dir, 'specs/foo-01.md', ticketFM('FOO-01'), {
      body: '# FOO-01\n\n## Escalades (D10)\n\n### E1 (constat) — une clause contre une autre\n\nTexte.\n',
    });
    const r = spawnSync(process.execPath, [BUNDLE, 'escalations'], { cwd: dir, encoding: 'utf8' });
    expect(r.status, `stderr: ${r.stderr}`).toBe(0);
    const lignes = r.stdout.split(/\r?\n/).filter(Boolean);
    expect(lignes).toHaveLength(1);
    const e = parseEscalationsLine(lignes[0]);
    expect(e).not.toBeNull();
    expect(e.id).toBe('FOO-01');
    expect(e.fichier).toBe('foo-01.md');
    expect(e.titre).toBe('E1 (constat) — une clause contre une autre');
  });

  // Finding 5 de la revue : `escalations-diff` refuse une capture sans ligne
  // reconnue ; la ligne que rend le bundle sur un dépôt SANS escalade doit donc
  // en être une — sinon chaque cycle sans escalade s'arrêterait.
  it('DRV-2 — `escalations` sur un dépôt sans escalade → une capture qu’`escalations-diff` accepte', () => {
    const dir = mkTmp('sdd-drift-');
    writeSpec(dir, 'specs/foo-01.md', ticketFM('FOO-01'), { body: '# FOO-01\n\nRien.\n' });
    const r = spawnSync(process.execPath, [BUNDLE, 'escalations'], { cwd: dir, encoding: 'utf8' });
    expect(r.status, `stderr: ${r.stderr}`).toBe(0);
    const f = path.join(mkTmp('sdd-drift-'), 'capture.txt');
    fs.writeFileSync(f, r.stdout);
    const d = main(['escalations-diff', '--ticket', 'FOO-01', '--before', f, '--after', f]);
    expect(d.code, `stderr: ${d.stderr}`).toBe(0);
    expect(JSON.parse(d.stdout).nouvelles).toEqual([]);
  });
});
