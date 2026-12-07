// SessionStart : avance un worktree de session sur le `main` LOCAL, en fast-forward.
//
// Pourquoi : l'app desktop crée (ou recycle) les worktrees de session à partir
// de `origin/main` et ignore `worktree.baseRef`. Sur un projet où `/send` fusionne
// en local sans pousser, chaque session part donc du dernier push, pas du dernier
// /send.
//
// Ne touche à rien sauf si TOUT est vrai : on est dans un worktree (pas le checkout
// principal), une branche `main` locale existe, l'arbre suivi est propre, et HEAD
// est un ancêtre strict de `main` (aucun commit propre au worktree). Jamais
// bloquant : toute erreur sort en 0, en silence.
const { execFileSync } = require('child_process');
const path = require('path');

function readCwd() {
  try {
    const input = JSON.parse(require('fs').readFileSync(0, 'utf8'));
    if (input && input.cwd) return input.cwd;
  } catch {}
  return process.cwd();
}

const cwd = readCwd();
const git = (...args) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const ok = (...args) => {
  try { git(...args); return true; } catch { return false; }
};

try {
  const gitDir = path.resolve(cwd, git('rev-parse', '--git-dir'));
  const commonDir = path.resolve(cwd, git('rev-parse', '--git-common-dir'));
  if (gitDir === commonDir) process.exit(0); // checkout principal

  if (!ok('rev-parse', '--verify', '--quiet', 'refs/heads/main')) process.exit(0);
  if (git('status', '--porcelain', '--untracked-files=no') !== '') process.exit(0);

  const head = git('rev-parse', 'HEAD');
  const main = git('rev-parse', 'refs/heads/main');
  if (head === main) process.exit(0);
  if (!ok('merge-base', '--is-ancestor', head, main)) process.exit(0);

  const behind = git('rev-list', '--count', `${head}..${main}`);
  git('merge', '--ff-only', '--quiet', main);
  console.log(
    `Worktree avancé en fast-forward sur le main local : ${head.slice(0, 8)} → ${main.slice(0, 8)} (${behind} commits).`
  );
} catch {}
process.exit(0);
