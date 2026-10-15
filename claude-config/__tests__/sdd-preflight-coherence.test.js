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
// main(argv) — `source` et `ambiguous` (SKILL-150, D2 : la gate s'arme sur un
// dépôt DEVINÉ, jamais sur un dépôt différent)
// ============================================================================
describe('main(argv) — dépôt deviné : `source` et `ambiguous` (SKILL-150)', () => {
  // P1 — la collision silencieuse que la gate existe pour montrer.
  // ⚠️ Mutation témoin : calculer `ambiguous` sans comparer les
  // `--git-common-dir` (sur le seul `alsoInHarness`) → rouge sur P2 ; le
  // forcer à `false` → rouge ici.
  itGit('P1 — id dans la session ET dans un harnais d’un AUTRE dépôt git → session retenue, ambiguous: true', () => {
    const home = mkTmp('sdd-home-');
    setHome(home);
    const harness = initRepoAt(path.join(home, '.claude'));
    writeSpec(harness, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(harness);
    const session = initRepo();
    writeSpec(session, 'specs/foo-01.md', ticketFM('FOO-01'));
    commitAll(session);
    const r = main(['resolve', '--ticket', 'FOO-01', '--session-root', session]);
    expect(r.code, `stderr: ${r.stderr}`).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(norm(out.targetRoot)).toBe(norm(session));
    expect(out.source).toBe('session');
    expect(out.ambiguous).toBe(true);
  });

  // P2 — même dépôt, deux arbres : une session ouverte dans un worktree de
  // `claude-config` trouve le ticket dans son worktree ET dans le checkout
  // `$HOME/.claude`. Sans la comparaison des dépôts, chaque `SKILL-NN` lancé
  // depuis un tel worktree armerait la gate.
  // ⚠️ Mutation témoin : `ambiguous = alsoInHarness` seul → rouge.
  itGit('P2 — id dans un worktree de session ET dans le harnais du MÊME dépôt git → ambiguous: false', () => {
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
    expect(out.ambiguous).toBe(false);
  });

  // P3 — l'utilisateur a NOMMÉ le dépôt : rien n'a été deviné.
  // ⚠️ Mutation témoin : faire scanner le harnais aussi sous `--repo` et
  // armer `ambiguous` sur la collision → rouge.
  itGit('P3 — `--repo` fourni, id aussi dans la session et le harnais → source: "flag", ambiguous: false', () => {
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
    expect(out.ambiguous).toBe(false);
  });

  // P7 — session hors dépôt git : `gitCommonDir` illisible → `false`, sans
  // repli sur la comparaison de chemins (contrairement à `determineMode`).
  // ⚠️ Mutation témoin : replier sur `normalizePath(session) !==
  // normalizePath(harness)` quand un `gitCommonDir` est illisible → rouge.
  itGit('P7 — id dans une session HORS dépôt git ET dans le harnais → ambiguous: false', () => {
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
    expect(out.ambiguous).toBe(false);
  });

  // Le harnais seul : résolution déterministe, jamais une gate (D2).
  // ⚠️ Mutation témoin : armer `ambiguous` sur `source === 'harness'` → rouge.
  itGit('id dans le seul harnais (autre dépôt) → source: "harness", ambiguous: false', () => {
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
    expect(out.ambiguous).toBe(false);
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
    // P5 (SKILL-150) : le JSON porte `source` et `ambiguous` — `source`
    // n'atteignait jamais le JSON avant ce ticket.
    // ⚠️ Mutation témoin : retirer `source` ou `ambiguous` de l'objet émis par
    // `mainResolve` → rouge.
    expect(out.source).toBe('session');
    expect(out.ambiguous).toBe(false);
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
    expect(out.ambiguous).toBe(false);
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
