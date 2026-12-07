// SKILL-184 — la séquence de `/send` (specs/skill-184.md, § Portée 4) ; depuis
// SKILL-233 (specs/skill-233.md), le SEUL pipeline de `/send` : le repli en
// prose de `commands/send.md` est supprimé, et un checkout principal sans
// `.claude/flow.json` portant `"send": true` est REFUSÉ (exit 10), plus décliné.
// LES SPECS sont la source de vérité ; ce fichier n'en est qu'une implémentation.
//
// Lancé depuis le worktree à envoyer, par la section « Pipeline `send.mjs` »
// de `commands/send.md` (avec `--message` s'il y a lieu) ou par l'Étape 6.7 de
// `commands/sdd-run-ticket.md` (avec ou sans `--reverify`/`--verified-sha`).
// Le skill garde le jugement — composer le message (Étape 1 de send.md) et
// honorer la demande en attente (Étape 6) — ; ce script joue tout le reste,
// chaque étape conditionnée au succès de la précédente :
//
//    0. `--check-config` (SKILL-233, D3) : constat d'entrée SANS effet de bord,
//       traité AVANT l'étape 1 — son site d'appel nominal est le checkout
//       principal lui-même, sur `main`. Étapes 2 et 3 seules, puis sortie :
//       0 (`send` vaut true), 10 (absent ou sans `send`), 2 (hors dépôt git,
//       pas d'entrée `refs/heads/main`, `FlowConfigError`) ;
//    1. branche ≠ main (ni HEAD détaché) ;
//    2. `<chemin_main>` : l'entrée `refs/heads/main` de `git worktree list` ;
//    3. config lue dans `<chemin_main>` — JAMAIS dans le worktree envoyé (une
//       branche ne choisit pas son pipeline d'intégration) ; absente ou sans
//       `send` → exit 10, rien de joué ni de muté, et stderr nomme le fichier
//       à créer, son contenu minimal et le commit à jouer SUR `main` (D2 bis :
//       un `flow.json` de worktree ne débloque rien) ;
//    4. préflight : vitest introuvable → `npm install` ; sans `package.json`
//       dans le worktree (D4), préflight ET cohérence sautés, dit sur une ligne ;
//    5. garde-fous de cohérence (trois issues : verte, sélection vide, rouge) ;
//    6. commit, verbatim, si l'arbre est sale et `--message` donné ;
//    7. re-vérification d'entrée (`--reverify`) si HEAD ≠ `--verified-sha` —
//       sautée quand `main` a avancé (`merge-base --is-ancestor main HEAD` en
//       1) : celle d'après le rebase la remplace (SKILL-230). Mode « suite
//       unique » (SKILL-278, D4 : `verifyCible` dans la config du checkout
//       principal) : TOUJOURS sautée, une ligne le dit ; la liste re-vérifiée
//       est `--reverify`, sinon la liste `verify` de la config (contrôlée
//       contre le `package.json` du worktree avant toute mutation) ;
//       PRISE DU VERROU (SKILL-203, `verrou.mjs`) : `<git-common-dir>/flow-send.lock`,
//       relevé par `git rev-parse --git-common-dir` (échec → exit 2), attente
//       sans borne tant que le détenteur est vivant, derrière la réservation
//       d'un `/deploy` comprise (SKILL-280) ; au plus 30 min derrière un
//       contenu illisible (épuisée → exit 12, rien n'est rebasé ni intégré) ;
//    8. boucle rebase → cohérence → re-vérification → fast-forward, 5 tentatives ;
//       la re-vérification n'est rejouée que si HEAD a changé depuis le dernier
//       SHA vérifié — sauf, en mode suite unique, la PREMIÈRE, toujours jouée,
//       liste complète, sans `--changed`, quel que soit `--verified-sha` : c'est
//       la seule suite complète du ticket (SKILL-278, D4) ;
//    9. `SHA_FINAL <sha>`, APRÈS le fast-forward réussi et seulement là ;
//   10. hook `merge` (cwd = `<chemin_main>`), ne bloque jamais ;
//   11. mode `## Deploy` : `none`/`push` → hook `ship` ; `push` → push ;
//       LIBÉRATION DU VERROU dans un `finally` : chaque sortie des étapes 8 à
//       11 la déclenche, échec et exception compris ;
//   12. mesures (`tools/sdd-push/push.mjs`), best-effort ;
//   13. exit 0, confirmation selon le mode, `git log --oneline -5` de main.
//
// Le verrou sérialise les `/send` d'un même dépôt : un `main` qui avance
// pendant un tour de re-vérification jette ce tour. Depuis SKILL-230,
// d'autres écrivains de `main` le prennent aussi (`ship` de `deploy.mjs`,
// commits `start`/`unstart` par `backlog-transition.mjs` depuis SKILL-235,
// commits de maturation des skills par `verrou-cli.mjs`). La boucle de 5 tentatives reste en filet — d'autres
// écritures de `main` (bloc ship en bash de `/deploy`) ne le prennent pas. Les re-vérifications d'après le rebase reçoivent
// `VITEST_MAX_WORKERS` quand la moitié des fils dépasse `WORKERS_PLAFOND_HOTE`.
//
// Toutes les I/O de `main` sont injectables (`deps`), sur le modèle de
// `deploy.mjs` : lancement de processus (`spawnSync`, git compris), système de
// fichiers, cwd, plateforme, dossier temporaire, chemins des trois outils
// globaux, résolution de vitest, horloge, sortie — et, pour le verrou, PID,
// vivacité d'un PID, heure de démarrage d'un processus (SKILL-282) et attente
// (`pid`, `pidVivant`, `heureDemarrage`, `sleep`).
//
// Aucun lanceur à lui : les commandes npm passent par `steps.mjs` (`runSteps`,
// `spawnNpm`, `runNpmLogged`, `rapporterEchec`), git, le relais, les mesures et
// la garde d'exécution directe par `proc.mjs` — partagés avec `deploy.mjs`.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync as nodeSpawnSync } from 'node:child_process';
import { readFlowConfig, checkScripts, FlowConfigError, SCRIPT_NAME_RE } from './config.mjs';
import { runSteps, spawnNpm, runNpmLogged, motif, rapporterEchec } from './steps.mjs';
import { runBacklogHook } from './backlog-hook.mjs';
import { gitRunner, relayeur, pousserMesures, estLanceDirectement, releveHead } from './proc.mjs';
import {
  fichierVerrou,
  VERROU_ATTENTE_MAX_MS,
  pidVivant as pidVivantParDefaut,
  heureDemarrage as heureDemarrageParDefaut,
  prendreVerrou,
  libererVerrou,
  decrireBlocage,
} from './verrou.mjs';

/** Codes de sortie — liste FERMÉE (specs/skill-184.md, § Portée 4). */
export const EXIT_CODES = Object.freeze({
  0: 'intégré',
  2: 'usage, branche, config ou commit en échec',
  3: 'cohérence rouge',
  4: 'conflit de rebase hors artefacts générés',
  5: 'ff refusé après 5 tentatives',
  6: 'ff refusé, autre cause',
  7: 're-vérification rouge',
  8: 'push refusé, ff fait',
  9: 'npm install en échec',
  10: 'flow.json absent ou sans `send`',
  11: 'arbre sale sans message',
  12: 'verrou non obtenu',
});

const OK = 0;
const USAGE = 2;
const COHERENCE = 3;
const CONFLIT = 4;
const FF_EPUISE = 5;
const FF_AUTRE = 6;
const REVERIF = 7;
const PUSH = 8;
const INSTALL = 9;
const SANS_CONFIG = 10;
const SALE = 11;
const VERROU = 12;

/** Tentatives de fast-forward, la première comprise (SKILL-184). */
export const FF_TENTATIVES = 5;

/**
 * SKILL-230 (specs/skill-230.md, § Portée 6) — le plafond de workers vitest
 * d'une suite ORDINAIRE de l'hôte. Constaté le 2026-11-15 dans
 * `D:/whereismycard/vitest.config.ts` (INFRA-106 : 4 workers), seul hôte
 * mesuré. La re-vérification sous verrou ne reçoit `VITEST_MAX_WORKERS` que si
 * la moitié des fils de la machine DÉPASSE ce plafond : la poser plus bas
 * baisserait le parallélisme.
 */
export const WORKERS_PLAFOND_HOTE = 4;

const FLAGS = new Set(['--message', '--reverify', '--verified-sha']);
/** SKILL-233 (D3) — drapeau booléen, sans valeur, incompatible avec `FLAGS`. */
const CHECK_CONFIG = '--check-config';
const SHA_RE = /^[0-9a-f]{4,40}$/i;
const COHERENCE_GLOB = '__tests__/**/*-coherence.test.{js,ts}';

// ---------------------------------------------------------------------------
// Helpers exportés
// ---------------------------------------------------------------------------

/**
 * `{ ok: true, checkConfig, message, reverify, verifiedSha }` ou
 * `{ ok: false, error }`. Un drapeau inconnu, un drapeau valué sans valeur (ou
 * dont la « valeur » est un autre drapeau), un positionnel, un drapeau unique
 * répété : refusés — jamais de valeur inventée ni de token avalé.
 * `--check-config` (SKILL-233) ne se combine à aucun autre drapeau.
 */
export function parseArgs(argv) {
  const refus = (error) => ({ ok: false, error });
  let checkConfig = false;
  let message = null;
  let verifiedSha = null;
  const reverify = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === CHECK_CONFIG) {
      if (checkConfig) return refus(`${CHECK_CONFIG} donné deux fois`);
      checkConfig = true;
      continue;
    }
    if (!FLAGS.has(a)) return refus(`argument inconnu : ${a}`);
    const v = argv[i + 1];
    // `--check-config` hors de `FLAGS` (drapeau booléen) : sans ce second
    // membre, `--message --check-config` l'avalait comme valeur et jouait la
    // séquence complète (finding 1 de la gate de SKILL-233).
    if (v === undefined || v === '' || FLAGS.has(v) || v === CHECK_CONFIG) return refus(`${a} attend une valeur non vide`);
    i++;
    if (a === '--message') {
      if (message !== null) return refus('--message donné deux fois');
      message = v;
    } else if (a === '--reverify') {
      if (!SCRIPT_NAME_RE.test(v)) return refus(`--reverify ${JSON.stringify(v)} hors du jeu de caractères ${SCRIPT_NAME_RE}`);
      reverify.push(v);
    } else {
      if (verifiedSha !== null) return refus('--verified-sha donné deux fois');
      if (!SHA_RE.test(v)) return refus(`--verified-sha ${JSON.stringify(v)} n'est pas un SHA hexadécimal`);
      verifiedSha = v;
    }
  }
  if (checkConfig && (message !== null || reverify.length > 0 || verifiedSha !== null)) {
    return refus(`${CHECK_CONFIG} est incompatible avec --message, --reverify et --verified-sha`);
  }
  if (reverify.length > 0 && verifiedSha === null) return refus('--reverify exige --verified-sha');
  if (reverify.length === 0 && verifiedSha !== null) return refus('--verified-sha sans --reverify');
  return { ok: true, checkConfig, message, reverify, verifiedSha };
}

/**
 * SKILL-233 (D2, D2 bis) — le message du code 10 : le fichier à créer (ou la
 * clé à y ajouter), son contenu minimal, et les commandes exactes à jouer DANS
 * le checkout principal, sur `main` — le script n'y lit jamais la branche.
 *
 * `constat` (finding 3 de la gate de SKILL-233) : le même message sert le
 * refus de `/send` et le constat d'entrée `--check-config` de `/sdd-run-ticket`
 * et `/sdd-run-lot`. Au constat, rien n'est à envoyer : la tête et la consigne
 * de relance nomment le skill qui a fait le constat, jamais `/send`.
 */
export function messageSansConfig(mainPath, present, { constat = false } = {}) {
  const tete = constat ? '✗ /send non outillé (constat --check-config)' : '✗ /send refusé';
  const lignes = present
    ? [
        `${tete} : ${mainPath}/.claude/flow.json n'a pas de clé \`send\` — rien n'est joué.`,
        '  /send n’a qu’un pipeline, tools/flow/send.mjs, et il exige `"send": true` dans ce fichier.',
        '  Ajouter la clé à l’objet existant, sur main, dans le checkout principal :',
        '    {"send": true}   (fusionné avec les clés déjà présentes)',
      ]
    : [
        `${tete} : .claude/flow.json absent du checkout principal (${mainPath}) — rien n'est joué.`,
        '  /send n’a qu’un pipeline, tools/flow/send.mjs, et il exige ce fichier, contenu minimal : {"send": true}',
        '  Le créer sur main, dans le checkout principal :',
        `    cd "${mainPath}"`,
        `    mkdir -p .claude && printf '%s\\n' '{"send": true}' > .claude/flow.json`,
      ];
  return [
    ...lignes,
    ...(present ? [`    cd "${mainPath}"`] : []),
    '    git add .claude/flow.json',
    '    git commit --only -m "chore(flow): .claude/flow.json — /send outillé" -- .claude/flow.json',
    '  Le script lit la config du checkout principal, jamais celle de la branche : un flow.json',
    constat
      ? '  ajouté dans un worktree ne débloque pas /send. Puis relancer le skill qui a fait ce constat\n' +
        '  (/sdd-run-ticket, /sdd-run-lot) — pas /send : rien n’a encore été produit à envoyer.'
      : '  ajouté dans un worktree ne débloque pas /send. Puis relancer /send.',
  ].join('\n');
}

/**
 * La valeur de la section `## Deploy` de `<root>/.claude/deploy.md`, en
 * minuscules (`''` si absente). MÊME grammaire que le parseur `node -e` de
 * l'Étape 0.1 de `deploy.md` — CRLF toléré, `\b` après `Deploy`
 * (`## Deployment notes` n'est pas la section), valeur inline
 * (`## Deploy: push`) ou première ligne non vide en dessous. Tenue identique
 * par un test de parité qui joue le programme extrait de deploy.md (celui de
 * l'Étape 4.6 de send.md, son premier modèle, est supprimé par SKILL-233).
 */
export function readDeployMode(root, fsx = fs) {
  let v = '';
  try {
    const t = fsx.readFileSync(path.join(root, '.claude', 'deploy.md'), 'utf8').split(/\r?\n/);
    let i = false;
    for (const l of t) {
      const m = /^##\s*Deploy\b\s*:?\s*(.*)/i.exec(l);
      if (m) {
        if (m[1].trim()) {
          v = m[1].trim();
          break;
        }
        i = true;
        continue;
      }
      if (i) {
        if (/^##\s/.test(l)) break;
        if (l.trim()) {
          v = l.trim();
          break;
        }
      }
    }
  } catch {
    // Fichier absent ou illisible : section absente.
  }
  return v.toLowerCase();
}

/** Le chemin de l'entrée `branch refs/heads/main` d'un `git worktree list --porcelain`, ou `null`. */
export function mainWorktree(porcelain) {
  let cur = null;
  for (const ligne of String(porcelain ?? '').replace(/\r\n/g, '\n').split('\n')) {
    if (ligne.startsWith('worktree ')) cur = ligne.slice('worktree '.length);
    else if (ligne === 'branch refs/heads/main' && cur !== null) return cur;
    else if (ligne === '') cur = null;
  }
  return null;
}

/** Les fichiers de `<root>/__tests__/**` qui matchent `*-coherence.test.{js,ts}` (chemins `/`, triés). */
export function coherenceFiles(root, fsx = fs) {
  const out = [];
  const walk = (dir, rel) => {
    let entries;
    try {
      entries = fsx.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) {
        if (e.name !== 'node_modules') walk(path.join(dir, e.name), r);
      } else if (/-coherence\.test\.(js|ts)$/.test(e.name)) {
        out.push(`__tests__/${r}`);
      }
    }
  };
  walk(path.join(root, '__tests__'), '');
  return out.sort();
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------

export async function main(argv = process.argv.slice(2), deps = {}) {
  const spawn = deps.spawnSync || nodeSpawnSync;
  const fsx = deps.fs || fs;
  const cwd = deps.cwd || process.cwd();
  const platform = deps.platform || process.platform;
  const tmpdir = deps.tmpdir || os.tmpdir();
  const execPath = deps.execPath || process.execPath;
  const home = os.homedir();
  const backlogTool = deps.backlogTool || path.join(home, '.claude', 'tools', 'backlog', 'backlog.mjs');
  const pushTool = deps.pushTool || path.join(home, '.claude', 'tools', 'sdd-push', 'push.mjs');
  const regenTool = deps.regenTool || path.join(home, '.claude', 'tools', 'rebase', 'regen-generated.mjs');
  const stdout = deps.stdout || ((s) => process.stdout.write(s));
  const stderr = deps.stderr || ((s) => process.stderr.write(s));
  const now = deps.now || (() => Date.now());
  const pid = deps.pid ?? process.pid;
  const pidVivant = deps.pidVivant || pidVivantParDefaut;
  const heureDemarrage = deps.heureDemarrage || heureDemarrageParDefaut;
  const sleep = deps.sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
  // SKILL-230 : fils de la machine et environnement hérité, pour les workers
  // vitest de la re-vérification sous verrou.
  const parallelisme =
    deps.availableParallelism || (() => (typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length));
  const env = deps.env || process.env;
  const resolveVitest =
    deps.resolveVitest ||
    ((dir) => {
      try {
        createRequire(path.join(dir, '__flow_send__.js')).resolve('vitest/package.json');
        return true;
      } catch {
        return false;
      }
    });

  const say = (s) => stdout(`${s}\n`);
  const err = (s) => stderr(`${s}\n`);
  const git = gitRunner(cwd, { spawnSync: spawn });
  const relayer = relayeur(stdout, stderr);
  // Relevé HEAD de `proc.mjs`, partagé avec `verify.mjs` (finding 5 de la gate
  // de SKILL-185).
  const head = () => releveHead(git);
  const stepsDeps = { spawnSync: spawn, fs: fsx, platform, tmpdir, now, out: stdout, err: stderr };
  const hookDeps = { spawnSync: spawn, fs: fsx, execPath, backlogTool, stdout, stderr };

  // --- 0. Usage -------------------------------------------------------------
  const args = parseArgs(argv);
  if (!args.ok) {
    err(`✗ flow/send.mjs : ${args.error} — rien n'est joué.`);
    err('  Usage : send.mjs [--message <msg>] [--reverify <script> … --verified-sha <sha>]');
    err('          send.mjs --check-config');
    return USAGE;
  }
  const { checkConfig, message, reverify, verifiedSha } = args;

  // <chemin_main> (étape 2) et config (étape 3) : partagés par le constat
  // `--check-config` et la séquence. Rend `{ code }` sur arrêt, `{ mainPath }`
  // sinon. Lecture seule : `git worktree list` et le fichier.
  const lireConfigMain = () => {
    const wl = git('worktree', 'list', '--porcelain');
    if (wl.status !== 0) {
      err(`✗ hors dépôt git (git worktree list en échec) : ${String(wl.stderr ?? '').trim()}`);
      return { code: USAGE };
    }
    const mainPath = mainWorktree(wl.stdout);
    if (mainPath === null) {
      err('✗ aucune entrée `branch refs/heads/main` dans `git worktree list` — checkout principal introuvable.');
      return { code: USAGE };
    }
    let cfg;
    try {
      cfg = readFlowConfig(mainPath);
      if (!cfg.present || cfg.send === null) {
        err(messageSansConfig(mainPath, cfg.present, { constat: checkConfig }));
        return { code: SANS_CONFIG };
      }
    } catch (e) {
      if (e instanceof FlowConfigError) {
        err(`✗ config invalide (checkout principal) — ${e.message} — rien n'est joué.`);
        return { code: USAGE };
      }
      throw e;
    }
    // SKILL-278 (D4) : `verifyCible` — mode « suite unique » — et la liste
    // `verify`, re-vérifiée par défaut dans ce mode.
    return { mainPath, verifyCible: cfg.verifyCible, verifyConfig: cfg.verify };
  };

  // --- 0 bis. Constat d'entrée (SKILL-233, D3) — AVANT les gardes de branche ----
  if (checkConfig) {
    const c = lireConfigMain();
    if (c.code !== undefined) return c.code;
    say(`[flow] ${c.mainPath}/.claude/flow.json porte "send": true — /send outillé.`);
    return OK;
  }
  if (reverify.length > 0) {
    try {
      const absents = checkScripts(reverify, cwd);
      if (absents.length > 0) {
        err(`✗ --reverify : script(s) npm absent(s) de package.json : ${absents.join(', ')} — rien n'est joué.`);
        return USAGE;
      }
    } catch (e) {
      if (e instanceof FlowConfigError) {
        err(`✗ --reverify : ${e.message} — rien n'est joué.`);
        return USAGE;
      }
      throw e;
    }
  }

  // --- 1. Branche -------------------------------------------------------------
  const br = git('rev-parse', '--abbrev-ref', 'HEAD');
  if (br.status !== 0) {
    err(`✗ hors dépôt git (git rev-parse en échec) : ${br.stderr.trim()}`);
    return USAGE;
  }
  const branche = br.stdout.trim();
  if (branche === 'main') {
    err('✗ /send ne se lance pas depuis main : il intègre une branche dans main.');
    return USAGE;
  }
  if (branche === 'HEAD' || branche === '') {
    err('✗ HEAD détaché : /send intègre une BRANCHE dans main — rien n’est joué.');
    return USAGE;
  }

  // --- 2. <chemin_main> et 3. config (dans le checkout principal) ------------------
  const cm = lireConfigMain();
  if (cm.code !== undefined) return cm.code;
  const { mainPath } = cm;
  // SKILL-278 (D4) — mode « suite unique » : la liste re-vérifiée est
  // `--reverify` s'il est donné, sinon la liste `verify` de la config (un
  // `/send` lancé à la main joue lui aussi la suite complète). Contrôlée comme
  // `--reverify`, avant toute mutation.
  const suiteUnique = cm.verifyCible !== null;
  const aReverifier = reverify.length > 0 ? reverify : suiteUnique ? cm.verifyConfig : [];
  if (suiteUnique && reverify.length === 0) {
    try {
      const absents = checkScripts(aReverifier, cwd);
      if (absents.length > 0) {
        err(
          `✗ mode suite unique (verifyCible) : script(s) npm de \`verify\` absent(s) du package.json du worktree : ` +
            `${absents.join(', ')} — rien n'est joué.`
        );
        return USAGE;
      }
    } catch (e) {
      if (e instanceof FlowConfigError) {
        err(`✗ mode suite unique (verifyCible) : ${e.message} — rien n'est joué.`);
        return USAGE;
      }
      throw e;
    }
  }
  let shaVerifie = null;
  if (verifiedSha !== null) {
    const v = git('rev-parse', '--verify', '--quiet', `${verifiedSha}^{commit}`);
    if (v.status !== 0 || !v.stdout.trim()) {
      err(`✗ --verified-sha ${verifiedSha} : aucun commit de ce dépôt — rien n'est joué.`);
      return USAGE;
    }
    shaVerifie = v.stdout.trim();
  }
  say(`[flow] /send : ${branche} → main (rebase + fast-forward).`);

  // --- 4. Préflight -------------------------------------------------------------
  // SKILL-233 (D4) : sans `package.json` dans le worktree, ni `npm install` ni
  // cohérence (aucun garde n'y est exécutable par `npm test`). Constaté UNE
  // fois, ici : un rebase qui apporterait un `package.json` ne rend pas pour
  // autant vitest installé — la cohérence reste sautée pour tout ce /send.
  const sansPackage = !fsx.existsSync(path.join(cwd, 'package.json'));
  if (sansPackage) {
    say('[flow] pas de package.json dans le worktree — préflight npm install et garde-fous de cohérence sautés.');
  } else if (!resolveVitest(cwd)) {
    say('[flow] vitest introuvable depuis le worktree — npm install.');
    const r = spawnNpm(['install'], { cwd, deps: stepsDeps, encoding: 'utf8' });
    const code = r.error ? 1 : r.status;
    if (code !== 0) {
      relayer({ stdout: String(r.stdout ?? ''), stderr: r.error ? String(r.error.message) : String(r.stderr ?? '') });
      err(`✗ npm install en échec (${motif(code, r.signal)}) — rien n'est joué.`);
      return INSTALL;
    }
  }

  // --- 5. Cohérence (trois issues : verte, sélection vide, rouge) -----------------
  // Les gardes se relèvent à CHAQUE rejeu, sur l'arbre du moment : le rebase
  // peut apporter le premier fichier de cohérence (« si au moins un fichier …
  // existe », au moment du rejeu) ou en retirer un.
  const coherence = (phase) => {
    if (sansPackage) return OK;
    const gardes = coherenceFiles(cwd, fsx);
    if (gardes.length === 0) return OK;
    const dir = fsx.mkdtempSync(path.join(tmpdir, 'flow-send-coherence-'));
    const logFile = path.join(dir, 'coherence.log');
    const r = runNpmLogged(['test', '--', 'coherence', '--passWithNoTests'], { cwd, logFile, deps: stepsDeps });
    if (r.code !== 0) {
      rapporterEchec(
        err,
        `✗ garde-fous de cohérence ROUGES ${phase} (${motif(r.code, r.signal)}) — rien n'est intégré.`,
        logFile,
        fsx
      );
      return COHERENCE;
    }
    let texte = '';
    try {
      texte = fsx.readFileSync(logFile, 'utf8');
    } catch {
      texte = '';
    }
    if (/No test files found/.test(texte)) {
      say(
        `[flow] ⚠ Garde-fous structurels NON évalués ${phase} : sélection vide — fichiers vus par le glob ` +
          `${COHERENCE_GLOB} et non joués : ${gardes.join(', ')}. Cause probable : une exclusion par la config ` +
          'du runner du projet (peut-être délibérée). Constat, la séquence continue.'
      );
    }
    fsx.rmSync(dir, { recursive: true, force: true });
    return OK;
  };
  const c0 = coherence('avant le rebase');
  if (c0 !== OK) return c0;

  // --- 6. Commit ------------------------------------------------------------------
  // `--untracked-files=normal` FORCÉ : `--porcelain` nu suit la config
  // `status.showUntrackedFiles` ; à `no`, un fichier neuf passerait inaperçu.
  const st = git('--no-optional-locks', 'status', '--porcelain', '--untracked-files=normal');
  if (st.status !== 0) {
    err(`✗ git status en échec : ${st.stderr.trim()} — rien n'est commité.`);
    return USAGE;
  }
  if (st.stdout.trim() !== '') {
    if (message === null) {
      err(
        "✗ arbre sale sans --message — rien n'est commité. Composer le message (Étape 1 de commands/send.md), " +
          'puis relancer avec --message.'
      );
      return SALE;
    }
    const add = git('add', '-A');
    if (add.status !== 0) {
      relayer(add);
      err('✗ git add -A en échec — commit en échec, rien n’est intégré.');
      return USAGE;
    }
    const c = git('commit', '-m', message);
    relayer(c);
    if (c.status !== 0) {
      err(`✗ git commit en échec (code ${c.status}) — commit en échec, rien n’est intégré.`);
      return USAGE;
    }
  } else if (message !== null) {
    say('[flow] arbre propre — rien à commiter, --message ignoré.');
  }

  // --- 7. Re-vérification d'entrée --------------------------------------------------
  // SKILL-230 : plus de workers vitest pour la SEULE re-vérification d'après le
  // rebase — le chemin critique de la vague, un seul `/send` le tient à la
  // fois ; celle d'entrée garde l'environnement hérité. Posé seulement s'il
  // AUGMENTE le parallélisme par rapport au plafond de l'hôte, et jamais
  // par-dessus une valeur de l'utilisateur.
  let envSousVerrou;
  const nWorkers = Math.floor(parallelisme() / 2);
  if (aReverifier.length > 0 && nWorkers > WORKERS_PLAFOND_HOTE && env.VITEST_MAX_WORKERS === undefined) {
    envSousVerrou = { ...env, VITEST_MAX_WORKERS: String(nWorkers) };
  }

  let dernierVerifie = null;
  // `envVerif` (SKILL-230) : l'environnement des scripts joués, `undefined`
  // pour l'environnement hérité. `sousVerrou` (SKILL-279, D0 et § Portée 4) :
  // la SEULE re-vérification sous verrou passe `rejeu` à `runSteps` — les
  // fichiers rouges hors du diff contre `main` y sont rejoués une fois.
  const reverifier = (quand, envVerif, sousVerrou = false) => {
    const h = head();
    if (h !== null && h === dernierVerifie) return OK;
    say(
      dernierVerifie === null && suiteUnique
        ? `[flow] re-vérification ${quand} : suite complète, mode suite unique (verifyCible) — HEAD ${h ?? '?'}.`
        : `[flow] re-vérification ${quand} : HEAD ${h ?? '?'} n'est pas le dernier SHA vérifié (${dernierVerifie}).`
    );
    if (envVerif !== undefined) say(`[flow] re-vérification sous verrou : VITEST_MAX_WORKERS=${envVerif.VITEST_MAX_WORKERS}`);
    const r = runSteps(aReverifier, {
      cwd,
      deps: stepsDeps,
      prefix: 'flow-send-reverify-',
      env: envVerif,
      ...(sousVerrou ? { rejeu: { base: 'main', outil: 'send' } } : {}),
    });
    if (!r.ok) {
      err("✗ re-vérification ROUGE — pas de fast-forward, rien n'est intégré.");
      return REVERIF;
    }
    dernierVerifie = h;
    return OK;
  };
  if (suiteUnique) {
    // SKILL-278 (D4) : `--verified-sha` atteste au mieux une suite CIBLÉE
    // (`verify.mjs`, D2) — il ne décide plus du saut. L'entrée est toujours
    // sautée, et la première re-vérification sous verrou toujours jouée
    // (`dernierVerifie` laissé à `null`), liste complète, sans `--changed`.
    say(
      "[flow] re-vérification d'entrée sautée : mode suite unique (verifyCible) — la suite complète est jouée " +
        'une fois, sous verrou, après le rebase.'
    );
  } else if (reverify.length > 0) {
    dernierVerifie = shaVerifie;
    // SKILL-230 : une seule re-vérification quand un rebase va suivre. `main`
    // non ancêtre de HEAD (code 1) → le rebase changera HEAD, et la
    // re-vérification d'après le rebase, sous verrou, remplace celle-ci. Code 0
    // (le rebase ne changera rien) ou autre (erreur : prudence) → jouée.
    const h = head();
    const aJouer = h === null || h !== dernierVerifie;
    if (aJouer && git('merge-base', '--is-ancestor', 'main', 'HEAD').status === 1) {
      say("[flow] re-vérification d'entrée sautée : main a avancé — la re-vérification d'après le rebase la remplace.");
    } else {
      const r = reverifier("d'entrée");
      if (r !== OK) return r;
    }
  }

  // --- Verrou (SKILL-203) : pris avant le rebase, libéré après le push -------------
  // Son emplacement (`<git-common-dir>/flow-send.lock`, résolu contre CE cwd)
  // n'a qu'une résolution, celle de `verrou.mjs` (SKILL-230, finding 4).
  const { fichier: cheminVerrou, gcd } = fichierVerrou(cwd, git);
  if (cheminVerrou === null) {
    err(`✗ git rev-parse --git-common-dir en échec (code ${gcd.status}) : ${String(gcd.stderr ?? '').trim()} — rien n'est intégré.`);
    return USAGE;
  }
  const verrou = await prendreVerrou({ fichier: cheminVerrou, branche, pid, now, sleep, pidVivant, heureDemarrage, fs: fsx, say });
  if (!verrou.ok) {
    // SKILL-280 (D3) : seul cas où l'attente s'épuise — un contenu illisible ;
    // derrière un détenteur vivant, `prendreVerrou` attend sans borne. Le
    // fichier nommé est celui qui bloquait — le verrou, ou la réservation d'un
    // deploy (finding 1 de la gate) —, jamais recomposé ici.
    err(
      `✗ verrou non obtenu après ${VERROU_ATTENTE_MAX_MS / 60_000} min derrière ` +
        `${decrireBlocage(verrou)}. Rien n'est rebasé ni intégré ; ` +
        's’il est périmé (créateur tué entre sa création et son écriture), retirer CE fichier puis relancer /send.'
    );
    return VERROU;
  }

  let mode;
  try {
    // --- 8. Boucle rebase → ff ------------------------------------------------------
    for (let n = 1; ; n++) {
      const rb = git('rebase', 'main');
      if (rb.status !== 0) {
        relayer(rb);
        if (!fsx.existsSync(regenTool)) {
          err(
            `✗ git rebase main en conflit, et l'outil regen-generated.mjs est absent (${regenTool}) — ` +
              "rebase laissé en cours, rien n'est intégré."
          );
          return CONFLIT;
        }
        const rg = spawn(execPath, [regenTool], { cwd, encoding: 'utf8' });
        relayer({ stdout: String(rg.stdout ?? ''), stderr: rg.error ? String(rg.error.message) : String(rg.stderr ?? '') });
        if (rg.error || rg.status !== 0) {
          err(
            `✗ conflit de rebase hors artefacts générés (regen-generated.mjs : ${rg.error ? rg.error.message : `code ${rg.status}`}) — ` +
              "rebase laissé en cours : résoudre les fichiers nommés, relancer l'outil s'il le demande, puis /send."
          );
          return CONFLIT;
        }
      }
      const c1 = coherence('après le rebase');
      if (c1 !== OK) return c1;
      if (aReverifier.length > 0) {
        const r = reverifier('après le rebase', envSousVerrou, true);
        if (r !== OK) return r;
      }
      const ff = git('-C', mainPath, 'merge', branche, '--ff-only');
      if (ff.status === 0) {
        relayer(ff);
        break;
      }
      const anc = git('merge-base', '--is-ancestor', 'main', 'HEAD');
      if (anc.status === 1) {
        if (n < FF_TENTATIVES) {
          say(`main a avancé pendant /send — re-rebase, tentative ${n + 1}/${FF_TENTATIVES}`);
          continue;
        }
        relayer(ff);
        const pointe = git('rev-parse', '--short', 'main').stdout.trim() || '?';
        err(
          `✗ fast-forward refusé ${FF_TENTATIVES} fois sur ${FF_TENTATIVES} tentatives (main a avancé à chaque fois) — ` +
            `pointe de main au dernier refus : ${pointe}. Relancer /send reprend le même mécanisme.`
        );
        return FF_EPUISE;
      }
      relayer(ff);
      err(
        `✗ git merge --ff-only refusé (code ${ff.status}), et main n'a pas avancé ` +
          `(merge-base --is-ancestor : code ${anc.status}) — rien n'est intégré.`
      );
      return FF_AUTRE;
    }

    // --- 9. SHA_FINAL -----------------------------------------------------------------
    say(`SHA_FINAL ${head() ?? '?'}`);

    // --- 10. Hook merge (cwd = checkout principal ; ne bloque jamais) ------------------
    runBacklogHook('merge', { cwd: mainPath, deps: hookDeps });

    // --- 11. Mode -----------------------------------------------------------------------
    mode = readDeployMode(mainPath, fsx);
    if (mode === 'none' || mode === 'push') runBacklogHook('ship', { cwd: mainPath, deps: hookDeps });
    if (mode === 'push') {
      const p = git('-C', mainPath, 'push', 'origin', 'HEAD:main');
      relayer(p);
      if (p.status !== 0) {
        err(
          `✗ git push origin HEAD:main refusé (code ${p.status}). Le fast-forward dans main est fait et reste valide : ` +
            'depuis main, faire `git pull --rebase origin main`, puis repousser.'
        );
        return PUSH;
      }
    }
  } finally {
    // Chaque sortie de la zone — 3, 4 (rebase laissé en cours), 5, 6, 7, 8, la
    // sortie de boucle réussie, une exception — libère. Seulement notre contenu.
    libererVerrou({ fichier: cheminVerrou, contenu: verrou.contenu, fs: fsx });
  }

  // --- 12. Mesures (best-effort, n'altère jamais le code de sortie) ---------------------
  pousserMesures({ cwd, deps: { spawnSync: spawn, fs: fsx, execPath, pushTool, stdout, stderr } });

  // --- 13. Confirmation, selon le mode ----------------------------------------------------
  if (mode === 'none') {
    say(`✓ ${branche} intégrée dans main (fast-forward). Tickets passés à shipped.`);
    say('→ Projet sans déploiement : rien d’autre à faire.');
  } else if (mode === 'push') {
    say(`✓ ${branche} intégrée dans main (fast-forward), tickets shipped, poussé sur origin/main.`);
    say('→ Rien d’autre à faire : sur ce projet, le push est la livraison.');
  } else {
    say(`✓ ${branche} intégrée dans main (fast-forward).`);
    say('→ Lance /deploy depuis main pour pousser en production.');
  }
  relayer(git('-C', mainPath, 'log', '--oneline', '-5'));
  return OK;
}

// Garde d'exécution directe, liens résolus des deux côtés (`proc.mjs`) : sans
// elle, derrière une jonction (`~/.claude` lié au clone), le script sortirait
// en 0 sans rien faire — le code que le skill lit comme « intégré ».
if (estLanceDirectement(import.meta.url)) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((e) => {
      // Hors liste fermée par construction : le skill traite tout code non
      // listé comme un arrêt.
      process.stderr.write(`✗ flow/send.mjs : erreur inattendue : ${e?.stack ?? e}\n`);
      process.exitCode = 1;
    });
}
