// SKILL-184 — l'exécuteur de vérifications partagé (specs/skill-184.md,
// § Portée 2). DÉPLACÉ de `tools/flow/deploy.mjs` (SKILL-183), à l'identique :
// la sortie de `deploy.mjs` est inchangée, ses tests en sont le juge.
//
// Consommateurs : `deploy.mjs` (la séquence `deploy` de `flow.json`),
// `send.mjs` (la re-vérification `--reverify` par `runSteps` ; la cohérence et
// le `npm install` du préflight par les briques ci-dessous) et `verify.mjs`
// (SKILL-185 : la liste `verify` de `flow.json`, par `runSteps` ; depuis
// SKILL-278, son étape `verifyCible` ciblée par l'option `args`).
//
// Les briques de `runSteps` sont exportées (finding 4 de la gate de
// SKILL-184) : `spawnNpm` (l'aiguillage win32), `runNpmLogged` (une commande
// npm, sa sortie dans un log par descripteur), `motif` et `rapporterEchec` (le
// bloc des 40 dernières lignes). Elles ne vivent qu'ici : une correction du
// lancement vaut pour tous les appelants à la fois, et
// `flow-steps-coherence` garde qu'aucune copie ne revienne dans `deploy.mjs`
// et `send.mjs`, `flow-verify-coherence` dans `verify.mjs`.
//
// Une étape par nom de script npm, dans l'ordre reçu, arrêt au premier rouge —
// sauf l'option `continuer` (SKILL-286, que seul `deploy.mjs --a-blanc` passe),
// qui joue toutes les étapes et rend une entrée par étape.
// Chaque étape écrit sa sortie (stdout ET stderr) dans SON log, par descripteur
// de fichier, sous un dossier `mkdtemp` du dossier temporaire : supprimé si
// tout est vert, conservé sur rouge — son chemin et ses 40 dernières lignes
// sont imprimés. `runSteps` imprime lui-même ses lignes : l'appelant n'en
// réimprime aucune.
//
// SKILL-279 : l'option `rejeu` (que passent `send.mjs`, re-vérification sous
// verrou, et `deploy.mjs`, jamais `verify.mjs`) rejoue UNE fois, ciblés, les
// fichiers de test rouges d'une étape quand ils sont tous hors du diff — la
// décision est `decider` (`rejeu.mjs`). Chaque rejeu est consigné dans le
// journal du répertoire git commun, dont les chemins ne se résolvent que par
// `cheminsJournal` (`verrou.mjs`).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync as nodeSpawnSync } from 'node:child_process';
import { gitRunner, releveHead } from './proc.mjs';
import { cheminsJournal } from './verrou.mjs';
import {
  fichiersRouges,
  erreursHorsTest,
  nombreEchecsAnnonce,
  decider,
  ligneJournal,
  lireLigneWorkers,
} from './rejeu.mjs';

/** Lignes de log rendues sur une étape rouge. */
export const TAIL_LINES = 40;

export function duree(ms) {
  return `${(ms / 1000).toFixed(1)} s`;
}

export function dernieresLignes(texte, n) {
  const lignes = texte.replace(/\r\n/g, '\n').split('\n');
  if (lignes.length && lignes[lignes.length - 1] === '') lignes.pop();
  return lignes.slice(-n).join('\n');
}

/**
 * Lance `npm <args>` depuis `cwd`, `options` transmises à `spawnSync`. Sous
 * win32, `npm` est un `.cmd` que Node refuse de lancer sans shell ; avec
 * `shell: true`, un tableau d'arguments est déprécié (DEP0190) : une chaîne
 * unique. Les arguments sont fixes ou bornés par SCRIPT_NAME_RE (config.mjs) ;
 * ceux qu'ajoute `runSteps({ args })`, par `ARG_SUR_RE` (SKILL-278).
 *
 * `deps` : `spawnSync`, `platform`. Rend le résultat brut de `spawnSync`.
 */
export function spawnNpm(args, { cwd, deps = {}, ...options } = {}) {
  const spawn = deps.spawnSync || nodeSpawnSync;
  const platform = deps.platform || process.platform;
  return platform === 'win32'
    ? spawn(`npm ${args.join(' ')}`, { cwd, ...options, shell: true })
    : spawn('npm', args, { cwd, ...options });
}

/**
 * Joue `npm <args>` depuis `cwd`, stdout ET stderr dans `logFile` par
 * descripteur de fichier ; un lancement impossible y est écrit. Rend `{ code,
 * signal }` — `code` vaut `null` quand le processus a été tué par un signal,
 * `1` quand il n'a pas pu être lancé.
 *
 * `deps` : `spawnSync`, `fs`, `platform`. `env` (SKILL-230) : l'environnement
 * du processus `npm`, transmis tel quel ; absent, aucune clé `env` n'est
 * passée et l'environnement hérité est inchangé.
 */
export function runNpmLogged(args, { cwd, logFile, deps = {}, env } = {}) {
  const fsx = deps.fs || fs;
  const fd = fsx.openSync(logFile, 'w');
  let r;
  try {
    r = spawnNpm(args, { cwd, deps, stdio: ['ignore', fd, fd], ...(env === undefined ? {} : { env }) });
    if (r.error) fsx.writeSync(fd, `\n[flow] lancement impossible : ${r.error.message}\n`);
  } finally {
    fsx.closeSync(fd);
  }
  const code = r.error ? 1 : r.status;
  return { code, signal: code === null ? r.signal ?? null : null };
}

/** `code <n>`, ou `signal <nom>` quand le code est `null`. */
export function motif(code, signal) {
  return code === null ? `signal ${signal}` : `code ${code}`;
}

/**
 * Le bloc d'échec, ligne par ligne par `ligne` : `entete`, `  Log complet :
 * <logFile>`, `  --- 40 dernières lignes ---`, la fin du log, `  ---`. Rend la
 * fin du log (`(log illisible)` s'il ne se lit pas).
 *
 * SKILL-279 : `logRejeu` donné (une étape dont le rejeu ciblé est rouge aussi)
 * → les deux logs sont cités (`  Log du rejeu ciblé : <logRejeu>` après le
 * log complet), et la fin rendue est celle du REJEU, la plus lisible.
 */
export function rapporterEchec(ligne, entete, logFile, fsx = fs, logRejeu) {
  const source = logRejeu === undefined ? logFile : logRejeu;
  let tail = '';
  try {
    tail = dernieresLignes(fsx.readFileSync(source, 'utf8'), TAIL_LINES);
  } catch {
    tail = '(log illisible)';
  }
  ligne(entete);
  ligne(`  Log complet : ${logFile}`);
  if (logRejeu !== undefined) ligne(`  Log du rejeu ciblé : ${logRejeu}`);
  ligne(logRejeu === undefined ? `  --- ${TAIL_LINES} dernières lignes ---` : `  --- ${TAIL_LINES} dernières lignes (rejeu ciblé) ---`);
  if (tail) ligne(tail);
  ligne('  ---');
  return tail;
}

/**
 * SKILL-278 (specs/skill-278.md, § Portée 2) — jeu de caractères d'un argument
 * ajouté par `runSteps({ args })`. Sous win32, `spawnNpm` joint ses arguments
 * en une chaîne de SHELL : un SHA hexadécimal et des drapeaux fixes
 * (`--changed`, `--passWithNoTests`) le respectent, rien qui puisse y injecter
 * une commande (espace, `&`, `;`, `|`, guillemets…) ne passe.
 */
export const ARG_SUR_RE = /^[A-Za-z0-9:_.=-]+$/;

// `args` : `{ [nomEtape]: string[] }`, contrôlé EN ENTIER avant la première
// étape — un argument refusé lève, rien n'est joué. Une clé qui ne nomme
// aucune étape de `noms` lève aussi : elle serait avalée en silence.
function controlerArgs(args, noms) {
  if (args === undefined) return;
  if (args === null || typeof args !== 'object' || Array.isArray(args)) {
    throw new Error('runSteps : `args` doit être un objet { [nomEtape]: string[] }');
  }
  for (const [nom, liste] of Object.entries(args)) {
    if (!noms.includes(nom)) {
      throw new Error(`runSteps : \`args\` nomme « ${nom} », qui n'est pas une étape jouée (${noms.join(', ')})`);
    }
    if (!Array.isArray(liste)) throw new Error(`runSteps : \`args.${nom}\` doit être un tableau de chaînes`);
    for (const a of liste) {
      if (typeof a !== 'string' || !ARG_SUR_RE.test(a)) {
        throw new Error(`runSteps : argument ${JSON.stringify(a)} de « ${nom} » hors du jeu de caractères ${ARG_SUR_RE}`);
      }
    }
  }
}

// SKILL-279 : `rejeu`, `{ base, outil }` — `base`, la référence du diff (D3) ;
// `outil`, le nom consigné au journal. Contrôlé avant la première étape.
function controlerRejeu(rejeu) {
  if (rejeu === undefined) return;
  const chaine = (v) => typeof v === 'string' && v !== '';
  if (rejeu === null || typeof rejeu !== 'object' || !chaine(rejeu.base) || !chaine(rejeu.outil)) {
    throw new Error('runSteps : `rejeu` doit être un objet { base: string, outil: string }');
  }
}

/**
 * SKILL-279 (D5) — consigne un rejeu : copie les deux logs sous le dossier du
 * journal (AVANT que `runSteps` n'efface son dossier de logs), puis ajoute la
 * ligne au journal. Ne lève jamais : rend `{ ok: true, fichier }` ou `{ ok:
 * false, erreur }` — une écriture en échec n'altère pas l'issue de l'étape.
 */
function consignerRejeu({ git, cwd, fsx, now, rejeu, nom, fichiers, issue, logFile, logRejeu, texte }) {
  try {
    const { fichier, dossier, gcd } = cheminsJournal(cwd, git);
    if (fichier === null) {
      throw new Error(`git rev-parse --git-common-dir en échec (code ${gcd.status}) : ${String(gcd.stderr ?? '').trim()}`);
    }
    const t = now();
    const radical = `${t}-${process.pid}-${rejeu.outil}-${nom.replace(/[^A-Za-z0-9._-]/g, '_')}`;
    const copieEtape = path.join(dossier, `${radical}-etape.log`);
    const copieRejeu = path.join(dossier, `${radical}-rejeu.log`);
    fsx.mkdirSync(dossier, { recursive: true });
    fsx.copyFileSync(logFile, copieEtape);
    fsx.copyFileSync(logRejeu, copieRejeu);
    const ligne = ligneJournal({
      ts: new Date(t).toISOString(),
      outil: rejeu.outil,
      etape: nom,
      head: releveHead(git),
      base: rejeu.base,
      fichiers,
      issue,
      logs: { etape: copieEtape, rejeu: copieRejeu },
      workers: lireLigneWorkers(texte),
    });
    fsx.appendFileSync(fichier, `${ligne}\n`);
    return { ok: true, fichier };
  } catch (e) {
    return { ok: false, erreur: e?.message ?? String(e) };
  }
}

/**
 * SKILL-279 (D1 à D5) — sur une étape rouge, décide et joue le rejeu ciblé.
 * Rend `{ issue: 'ecarte', motif }` (`motif` à `null` quand rien n'a été
 * relevé : rien à dire), ou `{ issue: 'vert' | 'rouge', logPath, code, signal,
 * fichiers }` après un rejeu — un seul, par construction.
 */
function tenterRejeu({ nom, code, logFile, cwd, deps, env, rejeu, fsx, now, say, err }) {
  let texte;
  try {
    texte = fsx.readFileSync(logFile, 'utf8');
  } catch {
    return { issue: 'ecarte', motif: null };
  }
  const rouges = fichiersRouges(texte);
  const releve = { rouges, horsTest: erreursHorsTest(texte), annonce: nombreEchecsAnnonce(texte), code };
  // Toutes les conditions qui ne dépendent pas du diff d'abord : une étape qui
  // n'est pas vitest (aucun fichier relevé) ne lance aucun `git`.
  const avant = decider({ ...releve, diff: [] });
  if (!avant.rejouer) return { issue: 'ecarte', motif: rouges.length > 0 ? avant.motif : null };

  const git = gitRunner(cwd, { spawnSync: deps.spawnSync });
  const d = git('diff', '--name-only', rejeu.base, 'HEAD');
  const diff =
    d.status === 0
      ? d.stdout
          .split(/\r?\n/)
          .map((s) => s.trim().replace(/\\/g, '/'))
          .filter(Boolean)
      : null;
  const decision = decider({ ...releve, diff });
  if (!decision.rejouer) return { issue: 'ecarte', motif: decision.motif };

  say(`[flow] ${nom} rouge (${motif(code, null)}) — rejeu ciblé, une seule fois, des fichiers rouges hors du diff contre ${rejeu.base}.`);
  say(`▶ ${nom} -- ${rouges.join(' ')} (rejeu ciblé)`);
  const logRejeu = logFile.replace(/\.log$/, '') + '.rejeu.log';
  const r = runNpmLogged(['run', nom, '--', ...rouges], { cwd, logFile: logRejeu, deps, env });
  const issue = r.code === 0 ? 'vert' : 'rouge';
  const j = consignerRejeu({ git, cwd, fsx, now, rejeu, nom, fichiers: rouges, issue, logFile, logRejeu, texte });
  if (issue === 'vert') {
    say(
      `[flow] ⚠ rejeu ciblé VERT : ${rouges.join(', ')} — rouges dans la suite complète, verts seuls. ` +
        (j.ok ? `Consigné dans ${j.fichier}.` : `⚠ journal NON écrit : ${j.erreur}.`)
    );
  } else if (!j.ok) {
    err(`[flow] ⚠ rejeu ciblé ROUGE — journal NON écrit : ${j.erreur}.`);
  }
  return { issue, logPath: logRejeu, code: r.code, signal: r.signal, fichiers: rouges };
}

/**
 * Joue `npm run <nom>` pour chaque nom, dans l'ordre, depuis `cwd`.
 *
 * `deps` : `spawnSync`, `fs`, `platform`, `tmpdir`, `now`, `out` (écrivain des
 * lignes ▶/✓ — et des lignes d'échec si `err` est absent), `err` (écrivain des
 * lignes d'échec). `prefix` : préfixe du dossier de logs. `env` (SKILL-230) :
 * l'environnement de chaque `npm run`, transmis à `spawnSync` ; absent,
 * l'environnement hérité est inchangé. `args` (SKILL-278) : `{ [nomEtape]:
 * string[] }`, ajoutés après `--` au `npm run` de l'étape nommée, bornés à
 * `ARG_SUR_RE` ; absent, chaque étape est un `npm run <nom>` nu.
 *
 * `rejeu` (SKILL-279) : `{ base, outil }`. Une étape rouge avec un code de
 * sortie, dont les fichiers de test rouges sont tous hors du diff `git diff
 * --name-only <base> HEAD` (et les autres conditions de `decider`), est
 * rejouée UNE fois : `npm run <nom> -- <fichiers>`, même `cwd`, même `env`,
 * sans ses `args`. Vert → l'étape compte comme verte, avec un avertissement ;
 * rouge → l'étape est rouge, le bloc d'échec cite les deux logs. Chaque rejeu
 * est consigné au journal (`cheminsJournal`). Absent, aucun rejeu.
 *
 * Rend `{ ok: true }` ou `{ ok: false, failed: { name, code, signal,
 * durationMs, logPath, tail } }` — `code` vaut `null` quand l'étape a été tuée
 * par un signal, `1` quand elle n'a pas pu être lancée ; après un rejeu rouge,
 * `failed.rejeu` vaut `{ logPath, code, signal, fichiers }`. Lève sur un
 * `args`, un `rejeu` ou un `continuer` refusé, avant toute étape.
 *
 * `continuer` (SKILL-286, specs/skill-286.md § Portée 1) : booléen. Absent ou
 * `false` : arrêt au premier rouge, valeur rendue ci-dessus, inchangée. `true`
 * (`/deploy --a-blanc`) : TOUTES les étapes reçues sont jouées, dans l'ordre,
 * le rejeu ciblé s'appliquant à chacune ; rend `{ ok, etapes, failed? }` —
 * `etapes`, une entrée par étape jouée, `{ name, issue: 'vert' |
 * 'vert-apres-rejeu' | 'rouge', durationMs }`, plus, pour une rouge, `code`,
 * `signal`, `logPath`, `tail` et, après un rejeu rouge, `rejeu` ; `failed`,
 * présent quand `ok` est faux, porte les champs de la PREMIÈRE rouge à la forme
 * exacte ci-dessus, sans `issue`. Dossier de logs supprimé si tout est vert,
 * conservé sinon.
 */
export function runSteps(noms, { cwd, deps = {}, prefix = 'flow-steps-', env, args, rejeu, continuer } = {}) {
  controlerArgs(args, noms);
  controlerRejeu(rejeu);
  if (continuer !== undefined && typeof continuer !== 'boolean') {
    throw new Error('runSteps : `continuer` doit être un booléen');
  }
  const fsx = deps.fs || fs;
  const tmpdir = deps.tmpdir || os.tmpdir();
  const now = deps.now || (() => Date.now());
  const out = deps.out || ((s) => process.stdout.write(s));
  const errOut = deps.err || out;
  const say = (s) => out(`${s}\n`);
  const err = (s) => errOut(`${s}\n`);

  const logDir = fsx.mkdtempSync(path.join(tmpdir, prefix));
  // SKILL-286 : en mode `continuer`, une entrée par étape jouée ; `failed`
  // garde la PREMIÈRE rouge.
  const etapes = [];
  let failed = null;
  for (let i = 0; i < noms.length; i++) {
    const nom = noms[i];
    const logFile = path.join(logDir, `${String(i + 1).padStart(2, '0')}-${nom.replace(/:/g, '_')}.log`);
    const extra = args !== undefined && Object.hasOwn(args, nom) ? args[nom] : [];
    const suite = extra.length > 0 ? ['--', ...extra] : [];
    say(suite.length > 0 ? `▶ ${nom} ${suite.join(' ')}` : `▶ ${nom}`);
    const t0 = now();
    const { code, signal } = runNpmLogged(['run', nom, ...suite], { cwd, logFile, deps, env });
    if (code !== 0) {
      const durationMs = now() - t0;
      const entete = `✗ ${nom} : ${motif(code, signal)} (${duree(durationMs)})`;
      const r =
        rejeu === undefined
          ? { issue: 'ecarte', motif: null }
          : tenterRejeu({ nom, code, logFile, cwd, deps, env, rejeu, fsx, now, say, err });
      if (r.issue === 'vert') {
        const fin = now();
        say(`✓ ${nom} (${duree(fin - t0)}) — après rejeu ciblé`);
        etapes.push({ name: nom, issue: 'vert-apres-rejeu', durationMs: fin - t0 });
        continue;
      }
      let rouge;
      if (r.issue === 'rouge') {
        const tail = rapporterEchec(err, `${entete} — rejeu ciblé ROUGE aussi (${motif(r.code, r.signal)})`, logFile, fsx, r.logPath);
        rouge = {
          name: nom,
          code,
          signal,
          durationMs,
          logPath: logFile,
          tail,
          rejeu: { logPath: r.logPath, code: r.code, signal: r.signal, fichiers: r.fichiers },
        };
      } else {
        const tail = rapporterEchec(err, entete, logFile, fsx);
        if (r.motif) err(`[flow] rejeu ciblé écarté : ${r.motif}.`);
        rouge = { name: nom, code, signal, durationMs, logPath: logFile, tail };
      }
      if (continuer !== true) return { ok: false, failed: rouge };
      if (failed === null) failed = rouge;
      etapes.push({ name: nom, issue: 'rouge', ...rouge });
      continue;
    }
    const fin = now();
    say(`✓ ${nom} (${duree(fin - t0)})`);
    etapes.push({ name: nom, issue: 'vert', durationMs: fin - t0 });
  }
  if (failed !== null) return { ok: false, etapes, failed };
  fsx.rmSync(logDir, { recursive: true, force: true });
  return continuer === true ? { ok: true, etapes } : { ok: true };
}
