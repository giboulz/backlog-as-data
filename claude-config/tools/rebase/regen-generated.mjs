#!/usr/bin/env node
// tools/rebase/regen-generated.mjs — Résolution mécanique d'un conflit de
// rebase limité aux artefacts GÉNÉRÉS d'un projet backlog-as-data (SKILL-158).
//
// `backlog.json`, `specs/backlog.md` et `epics.json` sont réécrits en entier par
// chaque mutation de l'outil backlog : dès que la branche et main ont chacune
// muté le backlog, git voit un conflit textuel là où il n'y a rien à arbitrer —
// la valeur juste est une FONCTION du frontmatter `specs/*.md`, qui, lui, a
// fusionné proprement. On régénère donc, on stage, on continue, en boucle
// jusqu'à la fin du rebase. Tout autre conflit arrête (exit 1), rebase LAISSÉ EN
// COURS — jamais `--abort`.
//
// Consommateurs : tools/flow/send.mjs (le rebase de /send, SKILL-233),
// commands/sync.md (Étape 2), prompts/impl-same.md (Étape 0.1).
//
// Contrat CLI :
//   node tools/rebase/regen-generated.mjs [--tool <chemin du bundle backlog>]
// → exit 0 : rebase terminé ; exit 1 : arrêt, message sur stderr.
// Défaut de --tool : <homedir>/.claude/tools/backlog/backlog.mjs.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

// --- Table des artefacts régénérables (fermée) --------------------------------
//
// `verbe` : argv passé au bundle backlog ; `ecrit` : TOUS les fichiers que ce
// verbe réécrit (l'ensemble à stager, pas seulement les fichiers en conflit) ;
// `adoption` : faits exigés sur HEAD, sans quoi le fichier est BLOQUANT
// (projet non adopté, `specs/backlog.md` manuscrit legacy, `epics.json`
// étranger au backlog).
const SNAPSHOT = { cle: 'snapshot', argv: ['snapshot'], ecrit: ['backlog.json', 'specs/backlog.md'] };
const EPICS = { cle: 'epic-snapshot', argv: ['epic', 'epic-snapshot'], ecrit: ['epics.json'] };

export const TABLE = [
  { chemin: 'backlog.json', verbe: SNAPSHOT, adoption: ['backlog'] },
  { chemin: 'specs/backlog.md', verbe: SNAPSHOT, adoption: ['backlog'] },
  { chemin: 'epics.json', verbe: EPICS, adoption: ['backlog', 'epics'] },
];

// classifyConflicts(paths, adoption) → { regenerable, blocking } — pure.
export function classifyConflicts(paths, adoption) {
  const regenerable = [];
  const blocking = [];
  for (const p of paths) {
    const entree = TABLE.find((e) => e.chemin === p);
    if (entree && entree.adoption.every((k) => adoption && adoption[k] === true)) {
      regenerable.push(p);
    } else {
      blocking.push(p);
    }
  }
  return { regenerable, blocking };
}

// hasConflictMarkers(text) — pure. Une ligne qui commence par `<<<<<<< ` ou
// `>>>>>>> `, ou qui vaut exactement `=======` (CRLF toléré).
export function hasConflictMarkers(text) {
  for (const brute of String(text).split('\n')) {
    const ligne = brute.replace(/\r$/, '');
    if (ligne.startsWith('<<<<<<< ') || ligne.startsWith('>>>>>>> ') || ligne === '=======') {
      return true;
    }
  }
  return false;
}

// --- Orchestrateur -------------------------------------------------------------

const USAGE = 'usage: node tools/rebase/regen-generated.mjs [--tool <chemin du bundle backlog>]';

function parseArgs(argv) {
  let tool = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--tool') {
      const v = argv[i + 1];
      if (v === undefined || v === '' || v.startsWith('--')) {
        return { error: '--tool attend une valeur' };
      }
      if (tool !== null) return { error: '--tool répété' };
      tool = v;
      i++;
      continue;
    }
    if (a.startsWith('-')) return { error: `drapeau inconnu : ${a}` };
    return { error: `argument positionnel superflu : ${a}` };
  }
  return { tool };
}

function git(root, args, extraEnv) {
  return spawnSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...(extraEnv || {}) },
  });
}

function gitPathExists(root, name) {
  const r = git(root, ['rev-parse', '--git-path', name]);
  if (r.status !== 0) return false;
  return fs.existsSync(path.resolve(root, r.stdout.trim()));
}

function existsAtHead(root, rel) {
  return git(root, ['cat-file', '-e', `HEAD:${rel}`]).status === 0;
}

function existsInIndex(root, rel) {
  const r = git(root, ['ls-files', '--', rel]);
  return r.status === 0 && r.stdout.trim() !== '';
}

function rebaseHead(root) {
  const r = git(root, ['rev-parse', '-q', '--verify', 'REBASE_HEAD']);
  return r.status === 0 ? r.stdout.trim() : null;
}

const fail = (msg, stdout) => ({ code: 1, stdout: stdout || '', stderr: `✗ ${msg}\n` });

// main(argv, { cwd }) → { code, stdout, stderr } — ne fait ni process.exit ni
// console.log (testabilité) ; le wrapper CLI en bas s'en charge.
export function main(argv, opts = {}) {
  const args = parseArgs(argv);
  if (args.error) return { code: 2, stdout: '', stderr: `✗ ${args.error}\n${USAGE}\n` };

  const cwd = opts.cwd || process.cwd();
  const top = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8' });
  if (top.status !== 0) return fail('pas dans un dépôt git');
  const root = top.stdout.trim();

  const tool = args.tool || path.join(os.homedir(), '.claude', 'tools', 'backlog', 'backlog.mjs');
  const log = [];
  let precedent = null;
  let iteration = 0;

  for (;;) {
    // 1. rebase en cours ?
    if (!gitPathExists(root, 'rebase-merge')) {
      if (gitPathExists(root, 'rebase-apply')) {
        return fail(
          'rebase-apply présent : backend non pris en charge (seul le backend merge l’est) — résous à la main.',
          log.join('')
        );
      }
      if (iteration === 0) return fail('aucun rebase en cours.');
      log.push('✓ rebase terminé.\n');
      return { code: 0, stdout: log.join(''), stderr: '' };
    }

    // 8 (garde anti-boucle) : le rebase s'est de nouveau arrêté sur le MÊME
    // commit qu'à l'itération précédente → `--continue` n'a rien fait avancer.
    const courant = rebaseHead(root);
    if (iteration > 0 && courant === precedent) {
      return fail(
        `garde anti-boucle : le rebase est de nouveau arrêté sur le même commit (${courant || 'REBASE_HEAD absent'}) — résous à la main.`,
        log.join('')
      );
    }
    precedent = courant;
    iteration++;

    // 2. fichiers en conflit
    const diff = git(root, ['diff', '--name-only', '--diff-filter=U']);
    if (diff.status !== 0) return fail(`git diff en échec : ${diff.stderr.trim()}`, log.join(''));
    const conflits = diff.stdout.split('\n').map((s) => s.trim()).filter(Boolean);
    if (conflits.length === 0) {
      return fail(
        'rebase arrêté sans fichier en conflit (edit, break, exec…) : rien à régénérer.',
        log.join('')
      );
    }

    // 3. classement
    const adoption = {
      backlog: existsAtHead(root, 'backlog.json'),
      epics: existsAtHead(root, 'backlog.json') && existsAtHead(root, 'specs/epics'),
    };
    const { regenerable, blocking } = classifyConflicts(conflits, adoption);
    if (blocking.length > 0) {
      // Conflit mixte : les artefacts régénérables restent en conflit. Ni
      // `git rebase --continue` (refusé : fichiers non fusionnés) ni la version
      // de main (efface les mutations de la branche) — on RELANCE l'outil.
      const reprise =
        regenerable.length > 0
          ? `une fois résolus et stagés (\`git add\`), relance cet outil : il régénère ${regenerable.join(', ')} et continue le rebase.`
          : 'une fois résolus et stagés (`git add`), `git rebase --continue`.';
      return fail(
        `conflit non régénérable — à résoudre à la main : ${blocking.join(', ')}\n  → ${reprise}`,
        log.join('')
      );
    }

    // 4. outil backlog
    if (!fs.existsSync(tool)) return fail(`outil backlog introuvable : ${tool}`, log.join(''));

    // 5. verbes requis (chacun au plus une fois par itération)
    const verbes = [];
    for (const p of regenerable) {
      const v = TABLE.find((e) => e.chemin === p).verbe;
      if (!verbes.includes(v)) verbes.push(v);
    }
    for (const v of verbes) {
      const r = spawnSync(process.execPath, [tool, ...v.argv], { cwd: root, encoding: 'utf8' });
      if (r.status !== 0) {
        const sortie = [r.stderr, r.stdout].filter((s) => s && s.trim()).join('\n').trim();
        return fail(
          `\`${v.argv.join(' ')}\` en échec (exit ${r.status}) :\n${sortie || '(aucune sortie)'}`,
          log.join('')
        );
      }
    }

    // 6. ensemble à stager : tout ce que les verbes lancés écrivent
    const ensemble = [];
    for (const v of verbes) for (const f of v.ecrit) if (!ensemble.includes(f)) ensemble.push(f);
    for (const f of ensemble) {
      if (!existsAtHead(root, f) && !existsInIndex(root, f)) {
        return fail(`${f} créé par la régénération mais jamais suivi : l’outil n’ajoute pas de fichier au dépôt.`, log.join(''));
      }
      const abs = path.join(root, f);
      if (fs.existsSync(abs) && hasConflictMarkers(fs.readFileSync(abs, 'utf8'))) {
        return fail(`${f} porte encore des marqueurs de conflit après régénération.`, log.join(''));
      }
    }

    // 7. stage + continue
    const add = git(root, ['add', '--', ...ensemble]);
    if (add.status !== 0) return fail(`git add en échec : ${add.stderr.trim()}`, log.join(''));
    log.push(
      `✓ ${courant ? courant.slice(0, 12) : '(commit)'} : régénéré ${regenerable.join(', ')} (${verbes
        .map((v) => v.argv.join(' '))
        .join(', ')})\n`
    );
    git(root, ['rebase', '--continue'], { GIT_EDITOR: 'true' });
    // 8. retour en 1 : rebase terminé → exit 0 ; arrêté de nouveau → garde puis 2.
  }
}

const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
  const r = main(process.argv.slice(2));
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr);
  process.exit(r.code);
}
