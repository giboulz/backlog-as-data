// La GATE : `tools/sdd/gate.mjs` (le script) ET son câblage dans
// `commands/sdd-run-ticket.md` (Étapes 6.1, 6.2, 6.4, 6.6) — SKILL-125.
//
// Nommé d'après son SUJET, jamais d'après le ticket (convention du dépôt,
// `commands/mature.md` § Étape 5) : le fichier survit au ticket qui le crée.
//
// ⚠️ FRONTIÈRE (D4, specs/skill-125.md) : le script CONSTATE, le skill ARBITRE.
// Les deux moitiés sont testées ici parce que c'est UN seul dispositif — un
// champ JSON sans lecteur dans le skill est un champ mort, et une conduite du
// skill branchée sur un champ que le script ne rend pas est une conduite
// morte. Les `describe` restent séparés (script / câblage).
//
// ⚠️ Fixtures : des dépôts git TEMPORAIRES (`fs.mkdtempSync`), jamais le dépôt
// réel — même discipline que `__tests__/sdd-preflight-coherence.test.js`.
// Chaque fixture crée sa branche EXPLICITEMENT (`git init -b main`) : mesuré
// sur cette machine, `git config --get init.defaultBranch` rend `master`, et un
// `git init` nu ferait tomber les cas d'ancêtre et de plage dans le cas « ref
// introuvable ».
//
// ⚠️ Convention du dépôt : chaque `it` porte au-dessus de lui le commentaire
// `⚠️ Mutation témoin :` décrivant la mutation qui doit le faire rougir. Les
// six gardes de D5 (§ Décision, specs/skill-125.md) sont chacune rattachée à
// ses tests par un commentaire `GARDE D5 —` en tête du `describe` concerné.
//
// ⚠️ NUMÉROTATION. Les numéros cités dans les titres sont ceux du § Tests de
// specs/skill-125.md (1 à 60), la liste énumérée et finale. La colonne de
// droite du tableau D5 cite, elle, une numérotation ANTÉRIEURE (son « test 29 »
// est le 42 du § Tests, son « test 16 » le 22, etc.) : c'est la GARDE que ce
// tableau attribue qui fait foi, pas son numéro. Chaque garde est donc rattachée
// ici par son libellé, jamais par le numéro du tableau.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { afterAll, describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';

import {
  readNormalized,
  sectionEntre,
  platir,
  bashBlockContaining,
} from './helpers/prompt-blocks.js';

import {
  resolveCommit,
  statusOf,
  headOf,
  ancestryOf,
  rangeOf,
  describeAnnounced,
  parseArgs,
  main,
} from '../tools/sdd/gate.mjs';
// SKILL-166 : `start` recopie la liste `candidates` de `locateImplementer` —
// le test 39d compare les deux sorties, d'où cet import.
import { locateImplementer } from '../tools/sdd/preflight.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const GATE_FILE = 'tools/sdd/gate.mjs';
const SDD_FILE = 'commands/sdd-run-ticket.md';

const readSkill = () => readNormalized(REPO_ROOT, SDD_FILE);
const readGateSource = () => readNormalized(REPO_ROOT, GATE_FILE);

// --- Fixtures ---------------------------------------------------------------

const tmps = [];
function mkTmp(prefix = 'sdd-gate-') {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmps.push(d);
  return d;
}
afterAll(() => {
  for (const d of tmps) {
    try {
      fs.rmSync(d, { recursive: true, force: true });
    } catch {
      /* fixture déjà disparue : rien à nettoyer */
    }
  }
});

function gitAvailable() {
  const r = spawnSync('git', ['--version']);
  return !r.error && r.status === 0;
}
const itGit = gitAvailable() ? it : it.skip;

function git(root, ...args) {
  return spawnSync('git', ['-C', root, ...args], { encoding: 'utf8' });
}

// `git init -b <branche>` EXPLICITE : cf. l'avertissement d'en-tête.
function initRepo(branche = 'main', prefix = 'sdd-gate-') {
  const root = mkTmp(prefix);
  spawnSync('git', ['init', '-b', branche, root], { encoding: 'utf8' });
  git(root, 'config', 'user.email', 't@example.com');
  git(root, 'config', 'user.name', 'Test');
  git(root, 'config', 'commit.gpgsign', 'false');
  return root;
}

let seq = 0;
function commit(root, msg, file = 'w.txt') {
  seq += 1;
  fs.writeFileSync(path.join(root, file), `contenu ${seq}\n`);
  git(root, 'add', '-A');
  git(root, 'commit', '-m', msg, '--no-gpg-sign');
  return sha(root);
}

function sha(root, rev = 'HEAD') {
  return (git(root, 'rev-parse', rev).stdout || '').trim();
}

const HEX40 = /^[0-9a-f]{40}$/;

// Un dépôt d'implémenteur nominal : `main` porte un commit de base, la branche
// du ticket porte le commit relu. `main..HEAD` y contient donc une entrée.
function repoImplementeur(ticket = 'GATE-01') {
  const root = initRepo('main');
  commit(root, 'chore: base');
  git(root, 'checkout', '-q', '-b', `claude/${ticket.toLowerCase()}`);
  const shaImpl = commit(root, `feat(${ticket}): le travail relu`);
  return { root, shaImpl };
}

// SKILL-166 — deux worktrees, chacun avec un commit propre portant
// `(<ticket>)` : le cas nominal de la relance d'un cycle avorté (l'ancien
// worktree + celui du nouvel implémenteur). Le checkout principal reste sur
// `main`, plage vide : il n'est pas candidat.
function repoDeuxCandidats(ticket = 'GATE-01') {
  const root = initRepo('main');
  commit(root, 'chore: base');
  const wts = [];
  for (const suffixe of ['a', 'b']) {
    const wt = path.join(mkTmp('sdd-gate-wt-'), suffixe);
    const add = git(root, 'worktree', 'add', wt, '-b', `claude/${ticket.toLowerCase()}-${suffixe}`);
    expect(add.status, `git worktree add a échoué : ${add.stderr}`).toBe(0);
    commit(wt, `feat(${ticket}): cycle ${suffixe}`, `${suffixe}.txt`);
    wts.push(wt);
  }
  return { root, wts };
}

// --- Injecteurs `run` --------------------------------------------------------

const runReel = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8' });

/** Simule un `git` qui répond « pas un dépôt » (code 128) à UNE sous-commande. */
function runEchoue(sousCommande, reste = runReel) {
  return (cmd, args) => {
    if (args.includes(sousCommande)) {
      return { status: 128, stdout: '', stderr: 'fatal: not a git repository\n' };
    }
    return reste(cmd, args);
  };
}

/** Un injecteur qui LÈVE — le chemin « exception » de D4 (code 1). */
const runQuiLeve = () => {
  throw new Error('git indisponible (injecteur de test)');
};

// ============================================================================
// LE SCRIPT — fonctions pures exportées
// ============================================================================

describe('resolveCommit(worktree, rev, run) — tests 1 à 4', () => {
  // ⚠️ Mutation témoin : rendre `r.stdout` sans `trim()` → le SHA porte un
  // saut de ligne et ne fait plus 40 caractères → rouge.
  itGit('1. SHA plein connu → le même, 40 caractères', () => {
    const { root, shaImpl } = repoImplementeur();
    const r = resolveCommit(root, shaImpl);
    expect(r.error).toBeNull();
    expect(r.sha).toBe(shaImpl);
    expect(r.sha).toMatch(HEX40);
  });

  // ⚠️ Mutation témoin : rendre `rev` tel quel au lieu du `rev-parse` → le SHA
  // court ressort court → rouge. C'est la garde de D3.4 (« jamais un préfixe »).
  itGit('2. SHA COURT connu → résolu à 40 caractères', () => {
    const { root, shaImpl } = repoImplementeur();
    const r = resolveCommit(root, shaImpl.slice(0, 8));
    expect(r.error).toBeNull();
    expect(r.sha).toBe(shaImpl);
    expect(r.sha).toMatch(HEX40);
  });

  // ⚠️ Mutation témoin : refuser `HEAD` (n'accepter qu'un hexadécimal) → rouge.
  itGit('3. `HEAD` → 40 caractères', () => {
    const { root, shaImpl } = repoImplementeur();
    const r = resolveCommit(root, 'HEAD');
    expect(r.sha).toBe(shaImpl);
    expect(r.sha).toMatch(HEX40);
  });

  // ⚠️ Mutation témoin : trier sur `status === 1` (le code de `--quiet`) au lieu
  // de `status !== 0` → mesuré, `rev-parse --verify` sort en **128** pour une
  // révision inconnue, donc `sha` ressortirait non nul → rouge.
  itGit('4. rev inconnue → `null` + `error` non nul', () => {
    const { root } = repoImplementeur();
    const r = resolveCommit(root, '0123456789012345678901234567890123456789');
    expect(r.sha).toBeNull();
    expect(r.error).toBeTruthy();
  });
});

// GARDE D5 (Étape 6.2) — « travail non commité : le diff relu ne serait pas
// celui de `<SHA_IMPL>` ». Porteurs : `start.dirty` / `dirtyOutput` /
// `dirtyError` (tests 5-8, 37, 38) et la puce du skill « `dirty !== false` →
// STOP » (test 55).
describe('statusOf(worktree, run) — tests 5 à 8', () => {
  // ⚠️ Mutation témoin : rendre `output` sans le vider du saut de ligne final
  // → `output` n'est plus `''` sur un arbre propre → rouge.
  itGit('5. worktree propre → { dirty: false, output: "", error: null }', () => {
    const { root } = repoImplementeur();
    expect(statusOf(root)).toEqual({ dirty: false, output: '', error: null });
  });

  // ⚠️ Mutation témoin : calculer `dirty` sur `status === 0` au lieu du contenu
  // de la sortie → `dirty` resterait `false` sur un arbre sale → rouge.
  itGit('6. fichier modifié non commité → dirty: true, output cite le fichier', () => {
    const { root } = repoImplementeur();
    fs.writeFileSync(path.join(root, 'w.txt'), 'modifié\n');
    const r = statusOf(root);
    expect(r.dirty).toBe(true);
    expect(r.output).toContain('w.txt');
    expect(r.error).toBeNull();
  });

  // ⚠️ Mutation témoin : passer `--untracked-files=no` à `status` → le fichier
  // non suivi disparaît de la sortie et `dirty` retombe à `false` → rouge.
  itGit('7. fichier NON SUIVI → dirty: true (--porcelain le remonte en `??`)', () => {
    const { root } = repoImplementeur();
    fs.writeFileSync(path.join(root, 'intrus.txt'), 'x\n');
    const r = statusOf(root);
    expect(r.dirty).toBe(true);
    expect(r.output).toContain('intrus.txt');
  });

  // ⚠️ Mutation témoin : rendre `dirty: false` quand `status !== 0` → un chemin
  // qui n'est pas un dépôt se lirait « propre » → rouge. C'est le `null` que la
  // conduite `dirty !== false` du skill existe pour attraper.
  itGit('8. chemin qui n’est PAS un dépôt git → dirty: null ET error non nul', () => {
    const d = mkTmp('sdd-gate-nonrepo-');
    const r = statusOf(d);
    expect(r.dirty).toBeNull();
    expect(r.dirty).not.toBe(false);
    expect(r.error).toBeTruthy();
  });
});

describe('headOf(worktree, run) — tests 9 et 10', () => {
  // ⚠️ Mutation témoin : lire `stdout` sans vérifier `status` → rouge sur le
  // test 10 (un dépôt sans commit écrit quand même `HEAD` sur stdout, mesuré).
  itGit('9. dépôt avec commit → 40 caractères hexadécimaux, error: null', () => {
    const { root, shaImpl } = repoImplementeur();
    const r = headOf(root);
    expect(r.head).toBe(shaImpl);
    expect(r.head).toMatch(HEX40);
    expect(r.error).toBeNull();
  });

  // ⚠️ Mutation témoin : rendre `stdout.trim()` sans garde de code → `head`
  // vaudrait la chaîne littérale « HEAD » → rouge.
  itGit('10. dépôt SANS commit → null + error non nul', () => {
    const root = initRepo('main');
    const r = headOf(root);
    expect(r.head).toBeNull();
    expect(r.error).toBeTruthy();
  });
});

// GARDE D5 (Étape 6.6, détecteur de mauvaise cible) — « exit 128 ≠ régime
// amendé ». Porteur : `ancestry: "unknown-object"`, valeur DISTINCTE de
// `"not-ancestor"` (tests 13, 14), plus le court-circuit de D3.3 (test 47).
describe('ancestryOf(worktree, shaImpl, run) — tests 11 à 15 (seconde référence : HEAD)', () => {
  // ⚠️ Mutation témoin : câbler la seconde référence sur `--ref` (`main`) au
  // lieu de `HEAD` → rouge : `<SHA_IMPL>` n'est jamais dans `main` en cycle
  // nominal, tout cycle sortirait `not-ancestor` (D3.1).
  itGit('11. SHA ancêtre de HEAD → "ancestor"', () => {
    const { root, shaImpl } = repoImplementeur();
    commit(root, 'fix(GATE-01): correction');
    const r = ancestryOf(root, shaImpl);
    expect(r.ancestry).toBe('ancestor');
    expect(r.ancestryError).toBeNull();
    expect(r.shaImplKnown).toBe(true);
    expect(r.shaImplResolved).toBe(shaImpl);
  });

  // ⚠️ Mutation témoin : trier tout code non nul en `"unknown-object"` → le
  // code 1 (« existe mais pas ancêtre ») se confondrait avec l'objet inconnu.
  itGit('12. SHA existant sur une branche SŒUR → "not-ancestor"', () => {
    const { root, shaImpl } = repoImplementeur();
    git(root, 'checkout', '-q', '-b', 'claude/soeur', 'main');
    const shaSoeur = commit(root, 'feat(AUTRE-01): voisin', 'soeur.txt');
    git(root, 'checkout', '-q', 'claude/gate-01');
    expect(shaSoeur).not.toBe(shaImpl);
    expect(ancestryOf(root, shaSoeur).ancestry).toBe('not-ancestor');
  });

  // ⚠️ Mutation témoin : aplatir `"unknown-object"` sur `"not-ancestor"` →
  // rouge. C'est la garde du 128 : lire un objet inconnu comme « pas ancêtre »
  // certifierait le HEAD d'un arbre étranger.
  itGit('13. SHA long INCONNU → "unknown-object", et surtout PAS "not-ancestor"', () => {
    const { root } = repoImplementeur();
    const r = ancestryOf(root, '0123456789012345678901234567890123456789');
    expect(r.ancestry).toBe('unknown-object');
    expect(r.ancestry).not.toBe('not-ancestor');
    expect(r.shaImplKnown).toBe(false);
    expect(r.shaImplResolved).toBeNull();
  });

  // ⚠️ Mutation témoin : trier le 128 en lisant stderr → rouge. Mesuré (git
  // 2.53.0.windows.2) : un SHA COURT inconnu et une référence cible absente
  // rendent la MÊME chaîne `fatal: Not a valid object name …` — aucun
  // discriminant. Seule la pré-résolution `rev-parse --verify` les sépare.
  itGit('14. SHA COURT inconnu → "unknown-object" lui aussi', () => {
    const { root } = repoImplementeur();
    const r = ancestryOf(root, 'abc1234');
    expect(r.ancestry).toBe('unknown-object');
    expect(r.ancestry).not.toBe('not-ancestor');
    expect(r.shaImplKnown).toBe(false);
  });

  // ⚠️ Mutation témoin : ne pas pré-résoudre `HEAD` → le `merge-base` sortirait
  // en 128 et retomberait dans `"unknown-object"`, alors que `<SHA_IMPL>` est
  // parfaitement connu → rouge.
  itGit('15. dépôt sans HEAD résoluble → "error" avec ancestryError non nul', () => {
    const { root, shaImpl } = repoImplementeur();
    git(root, 'symbolic-ref', 'HEAD', 'refs/heads/jamais-nee');
    const r = ancestryOf(root, shaImpl);
    expect(r.ancestry).toBe('error');
    expect(r.ancestryError).toBeTruthy();
    expect(r.shaImplKnown).toBe(true);
  });
});

// GARDE D5 (Étape 6.6) — « l'ensemble légitime se calcule contre `main`, jamais
// contre `<SHA_IMPL>` ». Porteur : `dispositions.range` via `--ref` (défaut
// `main`). Garde de COMPORTEMENT (tests 17, 18, 20), pas de littéral.
describe('rangeOf(worktree, ref, run) — tests 16 à 20', () => {
  // ⚠️ Mutation témoin : remplacer `--format=%H %s` par `--oneline` → les SHA
  // ressortent ABRÉGÉS, incomparables aux `resolved` de `describeAnnounced`.
  itGit('16. deux commits propres à la branche → deux entrées, sha à 40 caractères, dans l’ordre de `git log`', () => {
    const { root } = repoImplementeur();
    const shaDeux = commit(root, 'fix(GATE-01): second');
    const r = rangeOf(root, 'main');
    expect(r.rangeError).toBeNull();
    expect(r.range).toHaveLength(2);
    expect(r.range[0].sha).toBe(shaDeux); // `git log` : le plus récent d'abord
    expect(r.range[0].subject).toBe('fix(GATE-01): second');
    for (const e of r.range) expect(e.sha).toMatch(HEX40);
  });

  // ⚠️ Mutation témoin : calculer la plage contre `<SHA_IMPL>` (ou contre rien)
  // → le commit de base, déjà dans `main`, réapparaîtrait dans la plage.
  itGit('17. un commit déjà contenu dans `ref` → ABSENT de la plage', () => {
    const { root } = repoImplementeur();
    const shaBase = sha(root, 'main');
    const r = rangeOf(root, 'main');
    expect(r.range.map((e) => e.sha)).not.toContain(shaBase);
  });

  // ⚠️ Mutation témoin : calculer `--all` ou `ref...HEAD` (triple point) → le
  // commit de la branche sœur entrerait dans la plage.
  itGit('18. un commit d’une branche SŒUR → ABSENT de la plage', () => {
    const { root } = repoImplementeur();
    git(root, 'checkout', '-q', '-b', 'claude/soeur', 'main');
    const shaSoeur = commit(root, 'feat(AUTRE-01): voisin', 'soeur.txt');
    git(root, 'checkout', '-q', 'claude/gate-01');
    const r = rangeOf(root, 'main');
    expect(r.range.map((e) => e.sha)).not.toContain(shaSoeur);
  });

  // ⚠️ Mutation témoin : rendre `range: []` au lieu de `null` quand git échoue
  // → une plage VIDE (rien à corriger) ne se distinguerait plus d'une plage
  // NON CALCULÉE, et tous les `corrigé` sortiraient `inRange: false`.
  itGit('19. `ref` introuvable → range: null + rangeError non nul', () => {
    const { root } = repoImplementeur();
    const r = rangeOf(root, 'nexistepas');
    expect(r.range).toBeNull();
    expect(r.rangeError).toBeTruthy();
  });

  // ⚠️ Mutation témoin : graver `main` dans le code au lieu d'honorer `ref` →
  // rouge sur une fixture dont la branche d'intégration s'appelle `master`.
  itGit('20. `ref` explicitement passé (`master`) → honoré', () => {
    const root = initRepo('master');
    commit(root, 'chore: base');
    git(root, 'checkout', '-q', '-b', 'claude/gate-01');
    const shaTravail = commit(root, 'feat(GATE-01): travail');
    const r = rangeOf(root, 'master');
    expect(r.rangeError).toBeNull();
    expect(r.range.map((e) => e.sha)).toEqual([shaTravail]);
  });
});

// GARDE D5 (Étape 6.6) — « `<SHA_IMPL>` appartient à la plage et n'est JAMAIS
// une correction » (test 22, `isShaImpl` indépendant d'`inRange`) et « le
// contenu se vérifie sur le SHA ANNONCÉ, jamais sur la pointe » (test 25).
describe('describeAnnounced(worktree, shas, range, shaImpl, run) — tests 21 à 27', () => {
  // ⚠️ Mutation témoin : comparer les SHA par préfixe (`startsWith`) → le test
  // 23 passerait encore, mais un SHA voisin partageant un préfixe entrerait
  // dans la plage. Ici, la garde est la paire `inRange`/`isShaImpl`.
  itGit('21. SHA annoncé présent dans la plage → inRange: true, isShaImpl: false', () => {
    const { root, shaImpl } = repoImplementeur();
    const shaFix = commit(root, 'fix(GATE-01): correction');
    const { range } = rangeOf(root, 'main');
    const [e] = describeAnnounced(root, [shaFix], range, shaImpl);
    expect(e.known).toBe(true);
    expect(e.inRange).toBe(true);
    expect(e.isShaImpl).toBe(false);
    expect(e.error).toBeNull();
  });

  // ⚠️ Mutation témoin : dériver `isShaImpl` de `!inRange` (ou l'omettre) →
  // rouge. C'est LA disposition mensongère la plus facile à produire : réannoncer
  // le commit relu, qui appartient légitimement à la plage.
  itGit('22. `<SHA_IMPL>` annoncé → inRange: true ET isShaImpl: true', () => {
    const { root, shaImpl } = repoImplementeur();
    commit(root, 'fix(GATE-01): correction');
    const { range } = rangeOf(root, 'main');
    const [e] = describeAnnounced(root, [shaImpl], range, shaImpl);
    expect(e.inRange).toBe(true);
    expect(e.isShaImpl).toBe(true);
  });

  // ⚠️ Mutation témoin : calculer `inRange` sur le SHA BRUT (non résolu) → un
  // SHA court annoncé, pourtant légitime, sortirait `inRange: false`.
  itGit('23. SHA COURT annoncé → resolved à 40 caractères, inRange calculé sur le résolu', () => {
    const { root, shaImpl } = repoImplementeur();
    const shaFix = commit(root, 'fix(GATE-01): correction');
    const { range } = rangeOf(root, 'main');
    const [e] = describeAnnounced(root, [shaFix.slice(0, 8)], range, shaImpl);
    expect(e.resolved).toBe(shaFix);
    expect(e.resolved).toMatch(HEX40);
    expect(e.inRange).toBe(true);
  });

  // ⚠️ Mutation témoin : rendre `resolved: <sha brut>` quand la résolution
  // échoue → un SHA inventé se lirait comme connu.
  itGit('24. SHA inconnu du dépôt → known: false, resolved: null, inRange: false, error non nul', () => {
    const { root, shaImpl } = repoImplementeur();
    const { range } = rangeOf(root, 'main');
    const [e] = describeAnnounced(
      root,
      ['0123456789012345678901234567890123456789'],
      range,
      shaImpl
    );
    expect(e.known).toBe(false);
    expect(e.resolved).toBeNull();
    expect(e.inRange).toBe(false);
    expect(e.error).toBeTruthy();
  });

  // ⚠️ Mutation témoin : lire le contenu sur `HEAD` au lieu du SHA annoncé →
  // rouge. C'est la fausse accusation du § Symptôme de SKILL-80 : un
  // `chore(backlog): new <id>` licite occupe la pointe, et le contrôle conclut
  // « zéro correction » sur un travail correct.
  itGit('25. fixture où HEAD DIFFÈRE du SHA annoncé → stat et subject sont ceux de l’ANNONCÉ', () => {
    const { root, shaImpl } = repoImplementeur();
    const shaFix = commit(root, 'fix(GATE-01): correction', 'correction.txt');
    commit(root, 'chore(backlog): new AUTRE-02', 'backlog.txt');
    expect(sha(root)).not.toBe(shaFix);
    const { range } = rangeOf(root, 'main');
    const [e] = describeAnnounced(root, [shaFix], range, shaImpl);
    expect(e.subject).toBe('fix(GATE-01): correction');
    expect(e.stat).toContain('correction.txt');
    expect(e.stat).not.toContain('backlog.txt');
  });

  // ⚠️ Mutation témoin : rendre `isShaImpl: false` quand `shaImpl` est
  // irrésoluble → « ce n'est pas le commit relu » serait AFFIRMÉ alors que rien
  // ne le dit (D3.4).
  itGit('26. `shaImpl` irrésoluble → isShaImpl: null pour chaque entrée, jamais false', () => {
    const { root } = repoImplementeur();
    const shaFix = commit(root, 'fix(GATE-01): correction');
    const { range } = rangeOf(root, 'main');
    const entrees = describeAnnounced(root, [shaFix, shaFix], range, 'abc1234');
    expect(entrees).toHaveLength(2);
    for (const e of entrees) {
      expect(e.isShaImpl).toBeNull();
      expect(e.isShaImpl).not.toBe(false);
    }
  });

  // ⚠️ Mutation témoin : rendre `null` sur une liste vide → `announced: []`
  // (aucune correction annoncée) se confondrait avec le `null` du
  // court-circuit de D3.3.
  itGit('27. liste vide → [], sans erreur', () => {
    const { root, shaImpl } = repoImplementeur();
    const { range } = rangeOf(root, 'main');
    expect(describeAnnounced(root, [], range, shaImpl)).toEqual([]);
  });
});

describe('parseArgs(argv) — tests 28 à 31', () => {
  // ⚠️ Mutation témoin : stocker `--sha` dans une valeur scalaire → seule la
  // dernière survivrait.
  it('28. `--sha` répété trois fois → trois valeurs, dans l’ordre des drapeaux', () => {
    const a = parseArgs(['dispositions', '--sha', 'aaa', '--sha', 'bbb', '--sha', 'ccc']);
    expect(a.error).toBeNull();
    expect(a.shas).toEqual(['aaa', 'bbb', 'ccc']);
  });

  // ⚠️ Mutation témoin : reprendre le `else out._.push(a)` de `preflight.mjs`
  // → le drapeau inconnu serait AVALÉ en silence et `error` resterait nul.
  it('29. drapeau INCONNU → refusé, jamais avalé en silence', () => {
    const a = parseArgs(['start', '--inconnu', 'x']);
    expect(a.error).toBeTruthy();
    expect(a.error).toContain('--inconnu');
  });

  // ⚠️ Mutation témoin : reprendre `argv[++i]` sans garde de fin → `undefined`
  // serait poussé dans `shas` (et dans les champs valués).
  it('30. drapeau valué en fin d’argv sans valeur → refusé, jamais une valeur `undefined`', () => {
    const a = parseArgs(['dispositions', '--sha']);
    expect(a.error).toBeTruthy();
    expect(a.shas).not.toContain(undefined);
    expect(a.shas).toEqual([]);
    const b = parseArgs(['integrity', '--worktree']);
    expect(b.error).toBeTruthy();
    expect(b.worktree).toBeNull();
  });

  // ⚠️ Mutation témoin : laisser `ref` à `null` par défaut → la plage se
  // calculerait contre `..HEAD`. C'est aussi la destination du re-pointage D7
  // de l'`it` « prescrit la plage `main..HEAD` » : le défaut vit ICI, dans un
  // champ nommé, pas dans un littéral du source.
  it('31. `--ref` absent → défaut `main`', () => {
    expect(parseArgs(['dispositions']).ref).toBe('main');
    expect(parseArgs(['dispositions', '--ref', 'master']).ref).toBe('master');
  });
});

// ============================================================================
// LE SCRIPT — orchestrateur `main(argv, run)`
// ============================================================================

/** Parse le JSON d'un `main()` réussi, en échouant explicitement sinon. */
function jsonDe(res) {
  expect(res.stdout, `main() n'a rien écrit sur stdout (stderr: ${res.stderr || '—'})`).toBeTruthy();
  return JSON.parse(res.stdout);
}

describe('main(argv) — verbe `start` — tests 32 à 39', () => {
  // ⚠️ Mutation témoin : rendre code 0 sur argument manquant → une commande mal
  // formée se lirait comme un constat.
  it('32. `--ticket` / `--mode` / `--session-root` manquant → code 2', () => {
    expect(main(['start', '--mode', 'same-repo', '--session-root', 'x']).code).toBe(2);
    expect(main(['start', '--ticket', 'T-01', '--session-root', 'x']).code).toBe(2);
    expect(main(['start', '--ticket', 'T-01', '--mode', 'same-repo']).code).toBe(2);
  });

  // ⚠️ Mutation témoin : accepter n'importe quel `--mode` → `locateImplementer`
  // retomberait silencieusement sur sa branche same-repo.
  it('33. `--mode` hors same-repo / cross-repo → code 2', () => {
    const r = main(['start', '--ticket', 'T-01', '--mode', 'autre', '--session-root', 'x']);
    expect(r.code).toBe(2);
  });

  // ⚠️ Mutation témoin : retirer la garde → `locateImplementer` LÈVE, et le
  // code passerait à 1 (exception) au lieu de 2 (argument manquant).
  it('34. cross-repo sans `--worktree` → code 2', () => {
    const r = main(['start', '--ticket', 'T-01', '--mode', 'cross-repo', '--session-root', 'x']);
    expect(r.code).toBe(2);
  });

  // ⚠️ Mutation témoin : rendre `dirty: false` (ou `ref: "main"`) quand
  // `found: false` → le skill lirait un constat sur un worktree inexistant.
  itGit('35. implémenteur introuvable → code 0, found: false, tous les champs suivants à null', () => {
    const root = initRepo('main');
    commit(root, 'chore: sans rapport avec le ticket');
    const res = main(['start', '--ticket', 'GATE-01', '--mode', 'same-repo', '--session-root', root]);
    expect(res.code).toBe(0);
    const j = jsonDe(res);
    expect(j.found).toBe(false);
    for (const champ of [
      'worktree',
      'sha',
      'commitSubject',
      'dirty',
      'dirtyOutput',
      'dirtyError',
      'ref',
      'rangeCount',
      'rangeError',
    ]) {
      expect(j[champ], `champ ${champ}`).toBeNull();
    }
    // SKILL-166 : `candidates` vaut `[]` — un constat FAIT et vide, pas un
    // constat impossible. Assertion séparée : `[]` n'est pas `null`, le champ
    // ne rejoint pas la boucle ci-dessus.
    // ⚠️ Mutation témoin : émettre `candidates: null` quand `found: false` →
    // rouge.
    expect(j.candidates).toEqual([]);
  });

  // ⚠️ Mutation témoin : retirer un champ du JSON (`rangeCount` par exemple) →
  // rouge. Le contrat de D3 est une liste FERMÉE de clés, pas un minimum.
  //
  // ⚠️ Le § Tests de specs/skill-125.md parle des « onze champs de D3 » ; le
  // bloc JSON de D3, lui, en énumère DOUZE (`verb` compris). C'est
  // l'ÉNUMÉRATION qui fait foi ici — un compte ne dit pas quelles clés —, et
  // l'assertion porte sur l'ensemble exact de ces douze clés.
  // SKILL-166 (§ Portée 3) : TREIZE, `candidates` ajouté.
  itGit('36. cas nominal → code 0, JSON portant exactement les treize champs (D3 + `candidates`, SKILL-166)', () => {
    const { root, shaImpl } = repoImplementeur();
    const res = main(['start', '--ticket', 'GATE-01', '--mode', 'same-repo', '--session-root', root]);
    expect(res.code).toBe(0);
    const j = jsonDe(res);
    expect(Object.keys(j).sort()).toEqual(
      [
        'candidates',
        'commitSubject',
        'dirty',
        'dirtyError',
        'dirtyOutput',
        'found',
        'rangeCount',
        'rangeError',
        'ref',
        'sha',
        'ticket',
        'verb',
        'worktree',
      ].sort()
    );
    expect(j.verb).toBe('start');
    expect(j.ticket).toBe('GATE-01');
    expect(j.found).toBe(true);
    expect(j.sha).toBe(shaImpl);
    expect(j.commitSubject).toBe('feat(GATE-01): le travail relu');
    expect(j.dirty).toBe(false);
    expect(j.ref).toBe('main');
    expect(j.rangeCount).toBe(1);
    expect(j.rangeError).toBeNull();
    expect(j.candidates).toHaveLength(1);
  });

  // ⚠️ Mutation témoin : sortir en code non nul sur un worktree sale → la
  // décision reviendrait dans l'outil, et le skill brancherait sur le code
  // plutôt que de lire le JSON (frontière D4).
  itGit('37. worktree SALE → code 0 (c’est un constat), dirty: true', () => {
    const { root } = repoImplementeur();
    fs.writeFileSync(path.join(root, 'intrus.txt'), 'x\n');
    const res = main(['start', '--ticket', 'GATE-01', '--mode', 'same-repo', '--session-root', root]);
    expect(res.code).toBe(0);
    const j = jsonDe(res);
    expect(j.dirty).toBe(true);
    expect(j.dirtyOutput).toContain('intrus.txt');
  });

  // ⚠️ Mutation témoin : ne pas remonter `statusOf.error` dans le JSON → le
  // constat d'erreur n'existerait qu'au niveau de la fonction, et `dirty: null`
  // serait un `null` MUET, indiscernable d'un « rien à signaler ».
  itGit('38. worktree qui n’est pas un dépôt → code 0, dirty: null ET dirtyError non nul', () => {
    const { root } = repoImplementeur();
    const res = main(
      ['start', '--ticket', 'GATE-01', '--mode', 'same-repo', '--session-root', root],
      runEchoue('--porcelain')
    );
    expect(res.code).toBe(0);
    const j = jsonDe(res);
    expect(j.found).toBe(true);
    expect(j.dirty).toBeNull();
    expect(j.dirtyError).toBeTruthy();
  });

  // RÉÉCRIT par SKILL-166 : même fixture qu'avant (le commit `feat(GATE-01)`
  // est sur `main`, la plage du checkout est VIDE), issue inversée. Avant
  // SKILL-166, `locate` retenait ce worktree RÉSIDUEL sur le seul sujet de son
  // HEAD (candidat PRECON-07) et `rangeCount: 0` le rendait visible ; depuis,
  // la localisation lit la plage et ne le retient plus du tout.
  // ⚠️ Mutation témoin : relocaliser sur le sujet du HEAD (`commitSubjectAt`)
  // au lieu de la plage dans `locateImplementer` → found: true → rouge.
  itGit('39. le commit du ticket est déjà sur `main` (plage vide) → found: false, candidates: []', () => {
    const root = initRepo('main');
    commit(root, 'feat(GATE-01): vestige d’un cycle précédent');
    const res = main(['start', '--ticket', 'GATE-01', '--mode', 'same-repo', '--session-root', root]);
    expect(res.code).toBe(0);
    const j = jsonDe(res);
    expect(j.found).toBe(false);
    expect(j.candidates).toEqual([]);
    expect(j.rangeError).toBeNull();
  });

  // SKILL-166 — le symptôme de DECK-PAGE-24 : un `chore(backlog): new …`
  // licite occupe la pointe, après le `feat`.
  // ⚠️ Mutation témoin : décider sur le sujet du HEAD → found: false → rouge.
  itGit('39b. `feat(GATE-01)` puis `chore(backlog): new GATE-02` → found: true, rangeCount: 2, commitSubject = le `chore`', () => {
    const { root } = repoImplementeur();
    const shaChore = commit(root, 'chore(backlog): new GATE-02', 'backlog.txt');
    const res = main(['start', '--ticket', 'GATE-01', '--mode', 'same-repo', '--session-root', root]);
    expect(res.code).toBe(0);
    const j = jsonDe(res);
    expect(j.found).toBe(true);
    expect(j.sha).toBe(shaChore);
    expect(j.commitSubject).toBe('chore(backlog): new GATE-02');
    expect(j.rangeCount).toBe(2);
    expect(j.candidates).toHaveLength(1);
  });

  // ⚠️ Mutation témoin : émettre `[loc.worktree]` au lieu de `loc.candidates`
  // → la longueur 2 tombe → rouge.
  itGit('39c. deux worktrees candidats → `candidates` de longueur 2, égal à la liste de `locateImplementer`', () => {
    const { root } = repoDeuxCandidats();
    const res = main(['start', '--ticket', 'GATE-01', '--mode', 'same-repo', '--session-root', root]);
    expect(res.code).toBe(0);
    const j = jsonDe(res);
    expect(j.found).toBe(true);
    expect(j.candidates).toHaveLength(2);
    const loc = locateImplementer({ sessionRoot: root, ticketId: 'GATE-01', mode: 'same-repo', worktreePath: null });
    expect(j.candidates).toEqual(loc.candidates);
    expect(j.worktree).toBe(j.candidates[0]);
  });

  // ⚠️ Mutation témoin : ne transmettre `--worktree` qu'en cross-repo (comme
  // avant SKILL-166) → les deux candidats reviennent → rouge.
  itGit('39d. `--worktree <second candidat>` en same-repo → found: true, candidates de longueur 1, ce worktree', () => {
    const { root } = repoDeuxCandidats();
    const loc = locateImplementer({ sessionRoot: root, ticketId: 'GATE-01', mode: 'same-repo', worktreePath: null });
    const second = loc.candidates[1];
    const res = main([
      'start',
      '--ticket',
      'GATE-01',
      '--mode',
      'same-repo',
      '--session-root',
      root,
      '--worktree',
      second,
    ]);
    expect(res.code).toBe(0);
    const j = jsonDe(res);
    expect(j.found).toBe(true);
    expect(j.candidates).toEqual([second]);
    expect(j.worktree).toBe(second);
    expect(j.rangeCount).toBe(1);
  });

  // ⚠️ Mutation témoin : laisser `refError` dans `locateImplementer` sans le
  // sortir dans `rangeError` → `found: false` muet, que le skill lirait
  // « rien commité » → rouge.
  itGit('39e. `--ref nosuchref` → found: false, rangeError non nul, code 0 (constat impossible, pas une panne)', () => {
    const { root } = repoImplementeur();
    const res = main([
      'start',
      '--ticket',
      'GATE-01',
      '--mode',
      'same-repo',
      '--session-root',
      root,
      '--ref',
      'nosuchref',
    ]);
    expect(res.code).toBe(0);
    const j = jsonDe(res);
    expect(j.found).toBe(false);
    expect(j.candidates).toEqual([]);
    expect(j.rangeError).toBeTruthy();
  });

  // La plage qui décide `found` est celle que mesure `rangeCount` : même
  // fonction, même ref (§ Portée 3).
  // ⚠️ Mutation témoin : ne pas passer `ref` à `locateImplementer` → la
  // localisation se fait contre `main`, absent de cette fixture → found:
  // false → rouge.
  itGit('39f. `--ref master` → la localisation utilise cette ref', () => {
    const root = initRepo('master');
    commit(root, 'chore: base');
    git(root, 'checkout', '-q', '-b', 'claude/gate-01');
    const shaTravail = commit(root, 'feat(GATE-01): travail');
    const res = main([
      'start',
      '--ticket',
      'GATE-01',
      '--mode',
      'same-repo',
      '--session-root',
      root,
      '--ref',
      'master',
    ]);
    expect(res.code).toBe(0);
    const j = jsonDe(res);
    expect(j.found).toBe(true);
    expect(j.sha).toBe(shaTravail);
    expect(j.ref).toBe('master');
    expect(j.rangeCount).toBe(1);
  });

  // Finding 1 de la revue SKILL-166 : en cross-repo, la ref se résout DANS le
  // `--worktree` fourni. S'il a disparu, c'est le worktree qui manque, pas la
  // ref : `rangeError` doit rester `null`, sans quoi la puce `found: false` de
  // l'Étape 6.1 (« `rangeError` non nul : la cause est la ref ») accuserait une
  // `main` saine.
  // ⚠️ Mutation témoin : retirer le constat de lisibilité du worktree avant la
  // vérification de la ref dans `locateImplementer` → `rangeError` porte
  // « rev-parse --verify main : … cannot change to … » → rouge.
  itGit('39g. cross-repo, `--worktree` disparu → found: false, rangeError null (le worktree manque, pas la ref)', () => {
    const disparu = path.join(mkTmp('sdd-gate-disparu-'), 'n-existe-pas');
    const res = main([
      'start',
      '--ticket',
      'GATE-01',
      '--mode',
      'cross-repo',
      '--session-root',
      mkTmp('sdd-gate-session-'),
      '--worktree',
      disparu,
    ]);
    expect(res.code).toBe(0);
    const j = jsonDe(res);
    expect(j.found).toBe(false);
    expect(j.candidates).toEqual([]);
    expect(j.rangeError).toBeNull();
  });
});

// GARDE D5 (Étape 6.4) — « `status` ET `rev-parse HEAD` : les deux sont
// nécessaires, `status` seul est vide après un `git commit` ». Porteurs :
// `integrity.dirty` ET `integrity.headIsShaImpl` (test 42), plus la phrase du
// skill réécrite sur les deux champs (test 56).
describe('main(argv) — verbe `integrity` — tests 40 à 44', () => {
  // ⚠️ Mutation témoin : rendre code 0 avec des champs nuls → l'orchestrateur
  // lirait « rien n'a bougé » sur une commande incomplète.
  it('40. `--worktree` ou `--sha-impl` manquant → code 2', () => {
    expect(main(['integrity', '--sha-impl', 'abc']).code).toBe(2);
    expect(main(['integrity', '--worktree', 'x']).code).toBe(2);
  });

  // ⚠️ Mutation témoin : comparer `head` au `--sha-impl` BRUT → rouge dès que
  // l'argument n'est pas déjà à 40 caractères (cf. test 44).
  itGit('41. propre et HEAD = `<SHA_IMPL>` → dirty: false, headIsShaImpl: true', () => {
    const { root, shaImpl } = repoImplementeur();
    const res = main(['integrity', '--worktree', root, '--sha-impl', shaImpl]);
    expect(res.code).toBe(0);
    const j = jsonDe(res);
    expect(j.dirty).toBe(false);
    expect(j.head).toBe(shaImpl);
    expect(j.shaImplKnown).toBe(true);
    expect(j.headIsShaImpl).toBe(true);
  });

  // ⚠️ Mutation témoin : retirer `headIsShaImpl` du JSON (ou n'écrire la
  // conduite que sur `dirty`) → un relecteur qui COMMITE passerait : après un
  // `git commit`, `status --porcelain` est vide.
  itGit('42. un relecteur a COMMITÉ → dirty: false MAIS headIsShaImpl: false', () => {
    const { root, shaImpl } = repoImplementeur();
    commit(root, 'chore: le relecteur a commité par réflexe', 'relecteur.txt');
    const res = main(['integrity', '--worktree', root, '--sha-impl', shaImpl]);
    const j = jsonDe(res);
    expect(j.dirty).toBe(false);
    expect(j.headIsShaImpl).toBe(false);
    expect(j.head).not.toBe(shaImpl);
  });

  // ⚠️ Mutation témoin : vider `dirtyOutput` → l'orchestrateur ne pourrait plus
  // signaler CE QUI a bougé.
  itGit('43. un relecteur a laissé du non-commité → dirty: true, dirtyOutput non vide', () => {
    const { root, shaImpl } = repoImplementeur();
    fs.writeFileSync(path.join(root, 'brouillon.md'), 'notes\n');
    const j = jsonDe(main(['integrity', '--worktree', root, '--sha-impl', shaImpl]));
    expect(j.dirty).toBe(true);
    expect(j.dirtyOutput).toBeTruthy();
    expect(j.dirtyOutput).toContain('brouillon.md');
  });

  // ⚠️ Mutation témoin : comparer les chaînes brutes → un `--sha-impl` tronqué
  // à 39 caractères produirait un FAUX STOP sur un worktree intact (D3.4).
  itGit('44. `--sha-impl` tronqué à 39 caractères mais résoluble → shaImplKnown: true et headIsShaImpl: true', () => {
    const { root, shaImpl } = repoImplementeur();
    const tronque = shaImpl.slice(0, 39);
    expect(tronque).toHaveLength(39);
    const j = jsonDe(main(['integrity', '--worktree', root, '--sha-impl', tronque]));
    expect(j.shaImplKnown).toBe(true);
    expect(j.shaImplResolved).toBe(shaImpl);
    expect(j.headIsShaImpl).toBe(true);
  });
});

describe('main(argv) — verbe `dispositions` — tests 45 à 49', () => {
  // ⚠️ Mutation témoin : rendre code 0 → une commande incomplète se lirait
  // comme un contrôle passé.
  it('45. `--worktree` ou `--sha-impl` manquant → code 2', () => {
    expect(main(['dispositions', '--sha-impl', 'abc']).code).toBe(2);
    expect(main(['dispositions', '--worktree', 'x']).code).toBe(2);
  });

  // ⚠️ Mutation témoin : court-circuiter le calcul de `range` quand aucun
  // `--sha` n'est passé → l'orchestrateur perdrait l'ensemble légitime, qui est
  // un constat à part entière.
  itGit('46. aucun `--sha` → announced: [], `range` rendu quand même', () => {
    const { root, shaImpl } = repoImplementeur();
    const j = jsonDe(main(['dispositions', '--worktree', root, '--sha-impl', shaImpl]));
    expect(j.announced).toEqual([]);
    expect(Array.isArray(j.range)).toBe(true);
    expect(j.range.length).toBeGreaterThanOrEqual(1);
  });

  // ⚠️ Mutation témoin : calculer `range` et `announced` malgré un
  // `"unknown-object"` → rouge. C'est la garde du 128 portée jusqu'au bout
  // (D3.3) : des faits VRAIS à propos du MAUVAIS dépôt, que l'orchestrateur
  // exploiterait. Cette garde REMPLACE l'ancienne « le prédicat précède la
  // plage » de dispositions-control-coherence, qui ne garantissait plus rien
  // une fois le calcul groupé dans un seul appel.
  itGit('47. `<SHA_IMPL>` inconnu du dépôt → ancestry "unknown-object", range: null ET announced: null, code 0', () => {
    const { root } = repoImplementeur();
    const shaFix = commit(root, 'fix(GATE-01): correction');
    const res = main([
      'dispositions',
      '--worktree',
      root,
      '--sha-impl',
      '0123456789012345678901234567890123456789',
      '--sha',
      shaFix,
    ]);
    expect(res.code).toBe(0);
    const j = jsonDe(res);
    expect(j.ancestry).toBe('unknown-object');
    expect(j.range).toBeNull();
    expect(j.announced).toBeNull();
    expect(j.shaImplKnown).toBe(false);
  });

  // ⚠️ Mutation témoin : sortir en code non nul sur `rangeError` → la décision
  // reviendrait dans l'outil (D4). La conduite de STOP vit dans le skill.
  itGit('48. `ref` introuvable → rangeError non nul, code 0', () => {
    const { root, shaImpl } = repoImplementeur();
    const res = main([
      'dispositions',
      '--worktree',
      root,
      '--sha-impl',
      shaImpl,
      '--ref',
      'nexistepas',
    ]);
    expect(res.code).toBe(0);
    const j = jsonDe(res);
    expect(j.rangeError).toBeTruthy();
    expect(j.range).toBeNull();
    expect(j.ancestry).toBe('ancestor');
  });

  // ⚠️ Mutation témoin : dédupliquer ou trier `announced` → la correspondance
  // ligne à ligne avec la table de l'implémenteur serait perdue.
  itGit('49. cas nominal avec trois `--sha` → trois entrées dans l’ordre, code 0', () => {
    const { root, shaImpl } = repoImplementeur();
    const a = commit(root, 'fix(GATE-01): un', 'a.txt');
    const b = commit(root, 'fix(GATE-01): deux', 'b.txt');
    const res = main([
      'dispositions',
      '--worktree',
      root,
      '--sha-impl',
      shaImpl,
      '--sha',
      a,
      '--sha',
      b,
      '--sha',
      shaImpl,
    ]);
    expect(res.code).toBe(0);
    const j = jsonDe(res);
    expect(j.announced).toHaveLength(3);
    expect(j.announced.map((e) => e.resolved)).toEqual([a, b, shaImpl]);
    expect(j.announced[2].isShaImpl).toBe(true);
    expect(j.announced[0].isShaImpl).toBe(false);
  });
});

// ============================================================================
// FRONTIÈRE (D4), AUTONOMIE (D1) — tests 50 à 54
// ============================================================================

describe('frontière et autonomie — tests 50 à 54', () => {
  const INTERDITS = ['stop', 'ok', 'abort', 'verdict'];

  /** Toutes les clés rendues, y compris celles des objets imbriqués. */
  function clesRecursives(valeur, acc = new Set()) {
    if (Array.isArray(valeur)) {
      for (const v of valeur) clesRecursives(v, acc);
    } else if (valeur && typeof valeur === 'object') {
      for (const [k, v] of Object.entries(valeur)) {
        acc.add(k);
        clesRecursives(v, acc);
      }
    }
    return acc;
  }

  // ⚠️ Mutation témoin : ajouter un champ `stop: true` (ou `verdict`) à l'un des
  // trois verbes → rouge. C'est la frontière D4 : le script constate, le skill
  // arbitre — et l'assertion porte sur les CLÉS RENDUES, pas sur une lecture du
  // source (qu'un commentaire satisferait).
  itGit('50. aucune sortie JSON des trois verbes ne porte `stop`, `ok`, `abort` ni `verdict`', () => {
    const { root, shaImpl } = repoImplementeur();
    const sorties = [
      main(['start', '--ticket', 'GATE-01', '--mode', 'same-repo', '--session-root', root]),
      main(['integrity', '--worktree', root, '--sha-impl', shaImpl]),
      main(['dispositions', '--worktree', root, '--sha-impl', shaImpl, '--sha', shaImpl]),
    ];
    for (const res of sorties) {
      const cles = [...clesRecursives(jsonDe(res))].map((k) => k.toLowerCase());
      for (const interdit of INTERDITS) {
        expect(cles, `un verbe rend un champ « ${interdit} »`).not.toContain(interdit);
      }
    }
  });

  // ⚠️ Mutation témoin : absorber l'exception dans `runGit` (rendre
  // `{status: null}`) → le code retomberait à 0 avec des champs nuls, et une
  // panne d'outillage se lirait comme un constat.
  it('51. injecteur `run` qui LÈVE → code 1, jamais 0 ni 2', () => {
    const res = main(['integrity', '--worktree', 'peu-importe', '--sha-impl', 'abc1234'], runQuiLeve);
    expect(res.code).toBe(1);
    expect(res.code).not.toBe(0);
    expect(res.code).not.toBe(2);
    expect(res.stderr).toBeTruthy();
  });

  // ⚠️ Mutation témoin : rendre code 0 sur un verbe inconnu, ou retirer un verbe
  // du message d'usage → rouge.
  it('52. verbe inconnu → code 2 et message d’usage nommant les trois verbes', () => {
    const res = main(['inconnu']);
    expect(res.code).toBe(2);
    for (const verbe of ['start', 'integrity', 'dispositions']) {
      expect(res.stderr, `le message d'usage ne nomme pas \`${verbe}\``).toContain(verbe);
    }
    expect(main([]).code).toBe(2);
  });

  // ⚠️ Mutation témoin : importer quoi que ce soit du bundle généré du backlog,
  // ou un second module local → rouge. Garde GROSSIÈRE (lecture du source),
  // assumée comme telle : elle attrape l'ajout d'import, pas un contournement
  // délibéré.
  it('53. gate.mjs n’importe rien du bundle du backlog ; son seul import local est ./preflight.mjs', () => {
    const src = readGateSource();
    expect(src, 'gate.mjs cite le dossier du bundle backlog').not.toMatch(/tools\/backlog/);
    const specifiers = [...src.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]);
    const locaux = specifiers.filter((s) => s.startsWith('.'));
    expect(locaux).toEqual(['./preflight.mjs']);
  });

  // ⚠️ Mutation témoin : ajouter un `fs.writeFileSync`, un `git worktree add` ou
  // un spawn d'agent → rouge. Trois des quatre invariants d'autonomie de D1
  // (le quatrième, « n'importe rien du backlog », est le test 53).
  it('54. gate.mjs ne contient ni `worktree add`, ni écriture de fichier, ni spawn d’agent', () => {
    const src = readGateSource();
    expect(src, 'gate.mjs monte un worktree').not.toMatch(/worktree add/);
    expect(src, 'gate.mjs écrit un fichier').not.toMatch(
      /writeFileSync|appendFileSync|createWriteStream|mkdirSync|rmSync/
    );
    expect(src, 'gate.mjs spawne un agent').not.toMatch(/subagent|Task\(|spawnAgent/i);
  });
});

// ============================================================================
// RE-POINTAGE D7 — les deux comptes de commandes, portés sur le SOURCE de
// gate.mjs (et, depuis SKILL-166, celui de `git log` sur le source de
// preflight.mjs, son site unique — cf. le premier `it`).
//
// Ils viennent de l'`it` « ne branche aucune conduite sur exit 0 / exit 1 »
// de `__tests__/dispositions-control-coherence.test.js` (l. 325), où ils
// comptaient que `log --oneline` et `show --stat` n'étaient prescrits QU'UNE
// fois dans la puce — contre-garde à « une commande par régime ». Les commandes
// ayant quitté la puce, la garde se porte sur leur unique porteur : le source.
// ⚠️ C'est la SEULE assertion textuelle de ce fichier sur `gate.mjs` que D7
// autorise — elle compte des OCCURRENCES de commande, elle n'affirme aucun
// comportement (qui, lui, se teste sur fixture : tests 16-20 et 25).
// ============================================================================

describe('D7 — une seule occurrence de chaque commande git d’exploitation dans gate.mjs', () => {
  const compte = (texte, motif) => (texte.match(motif) || []).length;

  // RE-POINTÉ par SKILL-166 (§ Portée 1) : le calcul de « l'ensemble
  // légitime » a quitté `gate.mjs` pour `branchRange` de `preflight.mjs`, son
  // site UNIQUE — la localisation et `rangeOf` y lisent la même plage. Le
  // compte porte donc sur `preflight.mjs` (une occurrence), et `gate.mjs` n'en
  // porte plus aucune : `rangeOf` y délègue. L'appel `log -1` de
  // `commitSubjectAt` (le sujet du HEAD, qui remplit `commitSubject`) n'est pas
  // un calcul de plage : il est exclu du compte par son `-1`.
  // ⚠️ Mutation témoin : dupliquer l'appel `git log` de plage (par exemple un
  // second calcul dans `locateImplementer`, ou un par régime d'`ancestry` dans
  // `gate.mjs`) → rouge.
  it('`git log` de plage n’est invoqué qu’une fois — dans `preflight.mjs`, et zéro fois dans `gate.mjs`', () => {
    const preflight = readNormalized(REPO_ROOT, 'tools/sdd/preflight.mjs');
    expect(compte(preflight, /'log',\s*'(?!-1')/g)).toBe(1);
    expect(compte(readGateSource(), /'log'/g)).toBe(0);
  });

  // ⚠️ Mutation témoin : ajouter un second `show --stat` (par exemple sur la
  // pointe, « pour comparer ») → rouge : le contrôle de contenu est unique et
  // porte sur le SHA annoncé.
  it('`git show --stat` n’est invoqué qu’une fois (le contrôle de contenu est unique)', () => {
    expect(compte(readGateSource(), /\['show',\s*'--stat'/g)).toBe(1);
  });

  // Finding 3 de la revue SKILL-166 : le lanceur `git -C <racine>` par
  // l'injecteur `run` (`runGit`) et la résolution `rev-parse --verify
  // <rev>^{commit}` (`resolveCommit`) avaient chacun DEUX copies, une par
  // fichier — corriger l'une (conversion du chemin `-C`, traitement d'une
  // panne d'outillage, D4) laissait l'autre diverger en silence, et `rangeOf`
  // passait par la copie de `preflight.mjs`. Site UNIQUE désormais :
  // `preflight.mjs`, que `gate.mjs` importe déjà.
  // ⚠️ Mutation témoin : recopier `runGit` ou `resolveCommit` dans `gate.mjs`
  // → rouge.
  it('le lanceur `run(\'git\', …)` et `rev-parse --verify` ne sont écrits qu’une fois — dans `preflight.mjs`', () => {
    const preflight = readNormalized(REPO_ROOT, 'tools/sdd/preflight.mjs');
    const gate = readGateSource();
    expect(compte(preflight, /\brun\('git'/g)).toBe(1);
    expect(compte(gate, /\brun\('git'/g)).toBe(0);
    expect(compte(preflight, /'rev-parse',\s*'--verify'/g)).toBe(1);
    expect(compte(gate, /'rev-parse',\s*'--verify'/g)).toBe(0);
  });
});

// ============================================================================
// CÂBLAGE DU SKILL — tests 55 à 60
// ============================================================================

const etape61 = (raw) => sectionEntre(raw, '## Étape 6.1 —', '## Étape 6.2 —', SDD_FILE);
const etape62 = (raw) => sectionEntre(raw, '## Étape 6.2 —', '## Étape 6.3 —', SDD_FILE);
const etape64 = (raw) => sectionEntre(raw, '## Étape 6.4 —', '## Étape 6.4.5 —', SDD_FILE);
const etape66 = (raw) => sectionEntre(raw, '## Étape 6.6 —', '## Étape 6.6.5 —', SDD_FILE);
const clauseReadOnly = (raw) =>
  sectionEntre(
    raw,
    '- Le relecteur est spawné **sans `isolation`**',
    '- Le prompt du relecteur est **figé**',
    SDD_FILE
  );

describe('câblage du skill — tests 55 à 61', () => {
  // GARDE D5 (Étape 6.2), moitié SKILL : la conduite couvre `true` ET `null`.
  // ⚠️ Mutation témoin : écrire « `dirty: true` → STOP » (ou `dirty === true`)
  // → rouge. `=== true` laisse passer le `null` — worktree disparu, chemin qui
  // n'est pas un dépôt —, c'est-à-dire le cas où l'orchestrateur ne sait RIEN.
  it('55. l’Étape 6.2 branche sur `dirty !== false`, pas sur `dirty === true`', () => {
    const plat = platir(etape62(readSkill()));
    expect(plat, 'l’Étape 6.2 ne branche pas sur `dirty !== false`').toMatch(/`dirty !== false`/);
    expect(plat, 'l’Étape 6.2 branche encore sur `dirty === true`').not.toMatch(
      /`dirty === true`\*{0,2}\s*(?:→|:)\s*\*{0,2}(?:stopper|STOP)/i
    );
    expect(plat, 'l’Étape 6.2 ne nomme pas le cas `null` (constat impossible)').toMatch(
      /`null`|dirtyError/
    );
  });

  // GARDE D5 (Étape 6.4), moitié SKILL : « les deux sont nécessaires », réécrit
  // sur les deux champs — c'est cette phrase qui porte le motif.
  // ⚠️ Mutation témoin : retirer la phrase, ou n'y nommer qu'un seul des deux
  // champs → rouge. `dirty` seul est aveugle au relecteur qui a commité.
  it('56. l’Étape 6.4 dit toujours que LES DEUX constats sont nécessaires, et les nomme par leurs deux champs', () => {
    const plat = platir(etape64(readSkill()));
    expect(plat, 'la phrase « les deux sont nécessaires » a disparu de l’Étape 6.4').toMatch(
      /\*\*[Ll]es deux sont nécessaires\*\*/
    );
    expect(plat, 'l’Étape 6.4 ne nomme plus le champ `dirty`').toMatch(/`dirty`/);
    expect(plat, 'l’Étape 6.4 ne nomme plus le champ `headIsShaImpl`').toMatch(/`headIsShaImpl`/);
  });

  // ⚠️ Mutation témoin : retirer la clause → rouge. Sans elle, un cycle `none`
  // s'arrêterait à l'Étape 6.2 là où il s'arrête aujourd'hui à 6.7 : `start`
  // rend `dirty` dans TOUS les dosages, mais `none` ne le lit pas.
  it('57. l’Étape 6.2 porte la clause « en dosage `none`, `dirty` n’est pas lu »', () => {
    const plat = platir(etape62(readSkill()));
    expect(
      /dosage `none`[\s\S]{0,120}?`dirty`[\s\S]{0,40}?n['’]est pas lu/.test(plat),
      'l’Étape 6.2 ne dit plus qu’en dosage `none` le champ `dirty` n’est pas lu'
    ).toBe(true);
  });

  // ⚠️ Mutation témoin : restaurer « la garantie réelle est le `git status
  // --porcelain` avant/après, que tu constates toi-même » → rouge : après ce
  // ticket l'orchestrateur constate PAR L'OUTIL qu'il invoque, et la clause
  // mentirait sur le geste.
  it('58. le § Règles strictes nomme l’outil du constat, et toujours les Étapes 6.2 et 6.4', () => {
    const plat = platir(clauseReadOnly(readSkill()));
    expect(plat, 'la clause ne nomme aucun outil de constat').toMatch(/gate\.mjs/);
    expect(plat, 'la clause ne nomme plus les Étapes 6.2 et 6.4').toMatch(/6\.2 et 6\.4/);
    expect(
      plat,
      'la clause a perdu ce qu’elle porte : la consigne read-only du relecteur est DÉCLARATIVE'
    ).toMatch(/déclarative/);
    expect(
      plat,
      'la clause prétend encore que l’orchestrateur constate par un `git status --porcelain` qu’il tape lui-même'
    ).not.toMatch(/`git status --porcelain` avant\/après/);
  });

  // ⚠️ Mutation témoin : remplacer une résolution par `node tools/sdd/gate.mjs`
  // en relatif → rouge. En cycle cross-repo le cwd de l'orchestrateur est le
  // DÉPÔT CIBLE : le chemin relatif y pointerait dans le vide, et la famille D2
  // de `commands-shape-coherence` ne l'attraperait pas (elle ne vise que `~/`).
  it('59. les quatre étapes résolvent le chemin du script par `homedir()`, jamais en relatif', () => {
    const raw = readSkill();
    expect(raw, 'le skill invoque `gate.mjs` par un chemin RELATIF').not.toMatch(
      /node\s+"?tools\/sdd\/gate\.mjs/
    );
    for (const [nom, section] of [
      ['6.1', etape61(raw)],
      ['6.4', etape64(raw)],
      ['6.6', etape66(raw)],
    ]) {
      // L'aiguille est la LIGNE D'INVOCATION, pas le nom du fichier : la prose
      // de l'Étape 6.1 cite légitimement `tools/sdd/gate.mjs` AVANT le bloc, et
      // `bashBlockContaining` rendrait `null` sur cette première mention.
      const bloc = bashBlockContaining(section, 'node "$GATE"');
      expect(
        bloc,
        `l’Étape ${nom} n’a plus de bloc \`\`\`bash invoquant le script par sa variable résolue`
      ).not.toBeNull();
      expect(bloc, `l’Étape ${nom} ne résout pas le chemin par homedir()`).toContain(
        "require('os').homedir()"
      );
      expect(bloc, `l’Étape ${nom} ne résout pas le chemin DE gate.mjs`).toContain("'gate.mjs'");
    }
    // L'Étape 6.2 ne rejoue PAS l'appel : son constat vient de celui de 6.1.
    expect(
      etape62(raw),
      'l’Étape 6.2 rejoue un appel à gate.mjs : son constat doit venir de l’appel de l’Étape 6.1'
    ).not.toMatch(/gate\.mjs/);
    expect(
      platir(etape62(raw)),
      'l’Étape 6.2 ne renvoie plus à l’appel de l’Étape 6.1 pour son constat'
    ).toMatch(/Étape 6\.1/);
  });

  // AJUSTÉ par SKILL-166 (§ Portée 4) : la puce est REPLIÉE en une ligne
  // défensive. Depuis que la localisation lit la plage, `found: true` implique
  // `rangeCount ≥ 1`, sauf si deux constats non atomiques ont vu des états
  // différents — la conduite reste, son motif « résiduel retenu sur le seul
  // sujet de son `HEAD` » disparaît, parce qu'il est devenu faux.
  // ⚠️ Mutation témoin : retirer la conduite, ou en retirer `rangeError` → rouge.
  // Réintroduire le motif « le seul sujet de son `HEAD` » → rouge.
  it('60. l’Étape 6.1 porte la conduite défensive `rangeCount: 0` / `rangeError` → STOP, sans le motif devenu faux', () => {
    const plat = platir(etape61(readSkill()));
    expect(
      /`rangeCount: 0`[\s\S]{0,200}?(stopper|STOP)/i.test(plat),
      'l’Étape 6.1 ne stoppe plus sur `rangeCount: 0`'
    ).toBe(true);
    expect(
      /`rangeCount: 0`[\s\S]{0,40}?`rangeError` non nul/.test(plat),
      'la ligne défensive ne couvre plus `rangeError` non nul avec `found: true`'
    ).toBe(true);
    expect(plat, 'l’Étape 6.1 prétend encore que la localisation lit le seul sujet du HEAD').not.toMatch(
      /seul sujet de son `HEAD`/
    );
  });

  // SKILL-166 (§ Portée 4) — l'outil CONSTATE l'ambiguïté (`candidates`), le
  // skill l'ARBITRE : un rejeu unique avec `--worktree`, puis STOP si elle
  // survit. Et la puce `found: false` nomme ses causes, dont la ref.
  // ⚠️ Mutation témoin : retirer la conduite `candidates`, ou son rejeu
  // `--worktree`, ou son STOP → rouge. Retirer `rangeError` ou « déjà sur
  // `main` » de la puce `found: false` → rouge. Placer la conduite APRÈS la
  // puce qui lit `worktree`/`sha` → rouge.
  it('60b. l’Étape 6.1 : `candidates` plus d’un → rejouer une fois avec `--worktree`, sinon stopper ; `found: false` nomme la ref', () => {
    const brut = etape61(readSkill());
    const plat = platir(brut);
    expect(plat, 'le bloc JSON d’exemple ne porte pas `candidates`').toMatch(/"candidates": \[/);
    const conduite = /`candidates` en compte \*\*plus d['’]un\*\*([\s\S]*?)(?=- \*\*`found: true`\*\* →)/.exec(plat);
    expect(conduite, 'l’Étape 6.1 n’a plus de conduite `candidates` plus d’un, lue AVANT `worktree`/`sha`').not.toBeNull();
    expect(conduite[1], 'la conduite ne rejoue pas `start` une seule fois').toMatch(/\*\*une fois\*\*/);
    expect(conduite[1], 'la conduite ne rejoue pas avec `--worktree`').toMatch(/--worktree/);
    expect(conduite[1], 'la conduite ne nomme pas la source du chemin (la notification du harnais)').toMatch(
      /notification du harnais/
    );
    expect(conduite[1], 'la conduite ne stoppe pas quand l’ambiguïté survit').toMatch(/\*\*stopper\*\*/);
    expect(conduite[1], 'la conduite ne nomme pas les candidats du premier appel').toMatch(/candidats du premier appel/);
    const puceFalse = /- \*\*`found: false`\*\*([\s\S]*?)(?=- \*\*)/.exec(plat);
    expect(puceFalse, 'la puce `found: false` a disparu').not.toBeNull();
    expect(puceFalse[1], 'la puce `found: false` ne nomme pas le commit déjà sur `main`').toMatch(/déjà sur `main`/);
    expect(puceFalse[1], 'la puce `found: false` ne lit pas `rangeError` (cause : la ref)').toMatch(
      /`rangeError`[\s\S]{0,80}?la ref/
    );
    // `--worktree` sert aussi en same-repo (désambiguïsation).
    expect(plat, 'le paragraphe sur `--worktree` ne dit pas qu’il sert aussi en same-repo').toMatch(
      /same-repo[\s\S]{0,120}?désambiguïser/
    );
  });

  // GARDE D5 (Étape 6.4), moitié SKILL — SECONDE moitié, symétrique de celle
  // que l'Étape 6.2 porte déjà. `dirty: null` et `headIsShaImpl: null` ne
  // disent PAS qu'un relecteur a écrit : ils disent que le constat n'a **pas
  // pu** être fait (worktree élagué entre 6.2 et 6.4, chemin qui n'est pas un
  // dépôt, `<SHA_IMPL>` inconnu de cet arbre). Les deux champs qui portent la
  // cause — `dirtyError` et `headError`, ce dernier ajouté au contrat par
  // l'issue #4 du § Challenge précisément pour rendre ce constat visible —
  // n'avaient AUCUN lecteur dans le skill (mesuré : `grep -c headError
  // commands/sdd-run-ticket.md` → 0), tandis que le message prescrit nommait
  // une cause UNIQUE (« un relecteur a écrit ») appuyée sur trois champs
  // (`dirtyOutput`, `head`, `shaImplResolved`) qui valent tous `null` dans ce
  // cas-là : une accusation fausse, sans aucune preuve, que le registre de
  // l'Étape 6.6 enregistrait ensuite.
  // ⚠️ Mutation témoin : rabattre les deux causes sur la seule phrase « un
  // relecteur a écrit », ou retirer `dirtyError`/`headError` de l'Étape 6.4,
  // ou retirer la troisième valeur de la ligne `git status pendant la revue` du
  // registre → rouge.
  it('61. l’Étape 6.4 distingue le constat DÉFAVORABLE du constat IMPOSSIBLE, et lit `dirtyError` / `headError`', () => {
    const plat = platir(etape64(readSkill()));
    expect(plat, 'l’Étape 6.4 ne lit pas `dirtyError`').toMatch(/`dirtyError`/);
    expect(plat, 'l’Étape 6.4 ne lit pas `headError`').toMatch(/`headError`/);
    expect(
      plat,
      'l’Étape 6.4 ne nomme plus le cas où le constat n’a PAS PU être fait : il ne reste que ' +
        '« un relecteur a écrit », qui est alors une accusation fausse'
    ).toMatch(/n['’]a \*{0,2}pas pu\*{0,2} être fait/i);
    expect(
      plat,
      'l’Étape 6.4 n’interdit pas d’accuser un relecteur quand le constat n’a pas pu être fait'
    ).toMatch(/accusation \*{0,2}fausse/i);
    // La cause « un relecteur a écrit » reste prescrite — mais seulement sous
    // le constat défavorable, jamais comme issue unique de la garde.
    expect(plat, 'l’Étape 6.4 ne nomme plus la cause « un relecteur a écrit »').toMatch(
      /un relecteur a écrit/
    );

    // Le registre doit pouvoir PORTER ce troisième état : sans troisième
    // valeur, l'orchestrateur n'a que `propre` ou `A ÉCRIT`, dont aucune n'est
    // vraie, et le verdict faux redevient le seul écrivable.
    const registre = platir(etape66(readSkill()));
    expect(
      registre,
      'la ligne `git status pendant la revue` du registre n’offre aucune valeur pour un constat ' +
        'IMPOSSIBLE — l’orchestrateur n’a que `propre` ou `A ÉCRIT`, dont aucune n’est vraie'
    ).toMatch(/constat impossible/i);
  });
});
