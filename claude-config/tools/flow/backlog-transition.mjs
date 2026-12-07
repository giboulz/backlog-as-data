// SKILL-235 — les verbes de DÉMARRAGE et de ROLLBACK du backlog de
// `/sdd-run-ticket` (specs/skill-235.md, § Décision D1/D2). LA SPEC est la
// source de vérité ; ce fichier n'en est qu'une implémentation.
//
//   start   --repo <racine_cible> --ticket <ID>
//           → verrou de `main` pris ; `backlog.mjs hook start <ID>` joué dans
//             le checkout principal ; `backlog.json`, la spec (chemin lu dans
//             `backlog.json`) et `specs/backlog.md` commités par
//             `commit -q --only -m "chore(backlog): start <ID>"` ; verrou relâché.
//   unstart --repo <racine_cible> --ticket <ID>
//           → même verrou ; `backlog.mjs set <ID> status=todo` ; commit
//             `chore(backlog): unstart <ID>` conditionné au code 0 de `set`.
//
// Remplace les blocs bash des Étapes 5.5 et 6 du skill (et leurs `prendre` /
// `relacher` de `verrou-cli.mjs`) : le processus TIENT le verrou pendant tout
// son travail — d'où ni bail ni jeton (son PID dit la tenue) —, et le relâche
// dans un `finally`, quelle que soit l'issue, exception comprise.
//
// Le CHECKOUT où le hook et le commit se jouent est le checkout principal au
// sens de `checkoutPrincipal` de `tools/sdd/preflight.mjs` (SKILL-234 :
// première entrée de `git worktree list`), importé, jamais recodé. La séquence
// de commit est celle de `backlog-hook.mjs` (`runBacklogHook` pour `start`,
// `commitTransitions` pour `unstart`) : une seule copie.
//
// ⛔ Le bundle backlog (`~/.claude/tools/backlog/backlog.mjs`) est lancé en
// SOUS-PROCESSUS, jamais importé (garde de `backlog-transition-coherence`).
//
// Sortie : la PREMIÈRE ligne de stdout est le constat, toujours en code 0 — le
// script CONSTATE, le skill ARBITRE :
//   START OK            transition commitée
//   START SANS EFFET    hook en succès, aucune transition (ticket hors `todo`)
//   START ECHEC HOOK    code non nul du bundle — suivie de la sortie du hook ;
//                       rien n'est commité, même si la sortie porte déjà une
//                       ligne de transition
//   START SANS OUTIL    bundle absent (avant ou après l'attente du verrou) :
//                       rien n'est joué
//   START NON COMMITE   chemins restés sales — suivie de ces chemins
// et leurs pendants `UNSTART OK`, `UNSTART SANS EFFET` (`set` en succès, rien
// à committer ; ou projet sans backlog — ni `backlog.json` ni `specs/` —, où
// `set` n'est pas joué), `UNSTART ECHEC SET` (suivie de la sortie de `set`),
// `UNSTART SANS OUTIL`, `UNSTART NON COMMITE`. Le reste — sortie du hook,
// relais de git, lignes d'attente du verrou — va sur stderr.
//
// Codes non nuls : `12` verrou non obtenu (même valeur que `verrou-cli.mjs`,
// rien n'est joué), `2` usage ou `--repo` hors d'un dépôt git (rien n'est
// joué), `1` exception.
//
// `main(argv, deps)` rend une Promise de `{ code, stdout, stderr }` et ne fait
// aucun `process.exit` (même forme que `tools/sdd/gate.mjs`) ; le wrapper en
// fin de fichier écrit et sort. Toutes les I/O sont injectables (`deps`) :
// `spawnSync` (git et bundle), `fs`, `execPath`, `backlogTool`, horloge
// (`now`), attente (`sleep`), `pid`, `pidVivant`, `heureDemarrage` (SKILL-282).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync as nodeSpawnSync } from 'node:child_process';
import { gitRunner, estLanceDirectement } from './proc.mjs';
import {
  fichierVerrou,
  pidVivant as pidVivantParDefaut,
  heureDemarrage as heureDemarrageParDefaut,
  prendreVerrou,
  libererVerrou,
  decrireBlocage,
} from './verrou.mjs';
import { runBacklogHook, commitTransitions } from './backlog-hook.mjs';
import { checkoutPrincipal } from '../sdd/preflight.mjs';

/** Codes de sortie — liste FERMÉE (specs/skill-235.md, D2). */
export const EXIT_CODES = Object.freeze({
  0: 'constat rendu (première ligne de stdout)',
  1: 'exception',
  2: 'usage, ou --repo hors d’un dépôt git',
  12: 'verrou non obtenu',
});

const OK = 0;
const EXCEPTION = 1;
const USAGE = 2;
const VERROU = 12;

const VERBES = Object.freeze(['start', 'unstart']);
const DRAPEAUX = Object.freeze(['--repo', '--ticket']);

/**
 * `{ ok: true, verbe, repo, ticket }` ou `{ ok: false, error }`. Verbe
 * inconnu ou absent, drapeau inconnu, répété, valué sans valeur (ou dont la
 * « valeur » est un autre drapeau), positionnel superflu, drapeau requis
 * absent : refusés — jamais de valeur inventée ni de token avalé.
 */
export function parseArgs(argv) {
  const refus = (error) => ({ ok: false, error });
  const [verbe, ...reste] = argv;
  if (verbe === undefined) return refus(`verbe manquant (${VERBES.join(' | ')})`);
  if (!VERBES.includes(verbe)) return refus(`verbe inconnu : ${verbe} (${VERBES.join(' | ')})`);
  const valeurs = {};
  for (let i = 0; i < reste.length; i++) {
    const a = reste[i];
    if (!a.startsWith('--')) return refus(`positionnel superflu : ${a}`);
    if (!DRAPEAUX.includes(a)) return refus(`drapeau inconnu : ${a}`);
    const v = reste[i + 1];
    if (v === undefined || v === '' || v.startsWith('--')) return refus(`${a} attend une valeur non vide`);
    if (Object.hasOwn(valeurs, a)) return refus(`${a} donné deux fois`);
    valeurs[a] = v;
    i++;
  }
  for (const f of DRAPEAUX) if (!Object.hasOwn(valeurs, f)) return refus(`${f} manquant`);
  return { ok: true, verbe, repo: valeurs['--repo'], ticket: valeurs['--ticket'] };
}

const USAGE_TEXTE =
  '  Usage : backlog-transition.mjs start   --repo <racine_cible> --ticket <ID>\n' +
  '          backlog-transition.mjs unstart --repo <racine_cible> --ticket <ID>\n';

export async function main(argv = process.argv.slice(2), deps = {}) {
  const spawn = deps.spawnSync || nodeSpawnSync;
  const fsx = deps.fs || fs;
  const execPath = deps.execPath || process.execPath;
  const backlogTool = deps.backlogTool || path.join(os.homedir(), '.claude', 'tools', 'backlog', 'backlog.mjs');
  const now = deps.now || (() => Date.now());
  const sleep = deps.sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
  const pid = deps.pid ?? process.pid;
  const pidVivant = deps.pidVivant || pidVivantParDefaut;
  const heureDemarrage = deps.heureDemarrage || heureDemarrageParDefaut;

  let out = '';
  let journal = '';
  const dire = (s) => {
    out += s.endsWith('\n') ? s : `${s}\n`;
  };
  const noter = (s) => {
    journal += s;
  };
  const rendre = (code) => ({ code, stdout: out, stderr: journal });

  const args = parseArgs(argv);
  if (!args.ok) {
    noter(`✗ flow/backlog-transition.mjs : ${args.error} — rien n'est joué.\n${USAGE_TEXTE}`);
    return rendre(USAGE);
  }
  const { verbe, repo, ticket } = args;
  const LABEL = verbe.toUpperCase();

  // Le verrou : la SEULE résolution du protocole, celle de `verrou.mjs`.
  const { fichier, gcd } = fichierVerrou(repo, gitRunner(repo, { spawnSync: spawn }));
  if (fichier === null) {
    noter(`✗ --repo ${repo} : hors d'un dépôt git (git rev-parse --git-common-dir, code ${gcd.status}) : ${String(gcd.stderr ?? '').trim()}\n`);
    return rendre(USAGE);
  }

  // Bundle absent : le no-op d'avant (`[ -f "$TOOL" ]`), sans prendre le verrou.
  if (!fsx.existsSync(backlogTool)) {
    dire(`${LABEL} SANS OUTIL`);
    noter(`[backlog] outil absent : ${backlogTool} — rien n'est joué.\n`);
    return rendre(OK);
  }

  let principal;
  try {
    const run = (cmd, a, o = {}) => spawn(cmd, a, { encoding: 'utf8', ...o });
    principal = checkoutPrincipal(repo, run);
  } catch (e) {
    noter(`✗ checkout principal non résolu : ${e?.message ?? e}\n`);
    return rendre(EXCEPTION);
  }
  if (principal === null) {
    noter(`✗ --repo ${repo} : checkout principal introuvable (git worktree list).\n`);
    return rendre(USAGE);
  }

  // `unstart` sur un projet SANS backlog (revue, finding 1) : le bundle y tient
  // `set` pour un no-op en code 0 (« ce dossier n'est pas un projet backlog »,
  // `runBacklogCommand`) ; rien n'est écrit. Sans cette garde, le commit
  // partagé ne trouverait aucun `backlog.json` et le constat dirait NON
  // COMMITE — un `main` sale qui ne l'est pas. Critère : celui du bundle
  // (`isBacklogEnabled`, `lib/backlog/cli.ts` du dépôt `backlog-cli` : ni
  // `backlog.json` ni `specs/`). Comme pour le bundle absent, rien à
  // sérialiser : le verrou n'est pas pris.
  if (verbe === 'unstart' && !fsx.existsSync(path.join(principal, 'backlog.json')) && !fsx.existsSync(path.join(principal, 'specs'))) {
    dire('UNSTART SANS EFFET');
    noter(`[backlog] ${principal} n'est pas un projet backlog (ni backlog.json ni specs/) — rien n'est joué.\n`);
    return rendre(OK);
  }

  const porteur = `${ticket} ${verbe}`;
  let pris;
  try {
    pris = await prendreVerrou({
      fichier,
      branche: porteur,
      pid,
      now,
      sleep,
      pidVivant,
      heureDemarrage,
      fs: fsx,
      say: (s) => noter(`${s}\n`),
      quoi: porteur,
    });
  } catch (e) {
    noter(`✗ verrou : ${e?.message ?? e}\n`);
    return rendre(EXCEPTION);
  }
  if (!pris.ok) {
    // SKILL-280 (D3) : seul cas où l'attente s'épuise — un contenu illisible,
    // celui du verrou ou de la réservation d'un deploy : la ligne nomme le
    // fichier qui bloquait (finding 1 de la gate).
    noter(`✗ verrou non obtenu — bloqué par ${decrireBlocage(pris)}. Rien n'est joué.\n`);
    return rendre(VERROU);
  }

  const sousDeps = { spawnSync: spawn, fs: fsx, execPath, backlogTool, stdout: noter, stderr: noter };
  try {
    if (verbe === 'start') {
      // `commitSurEchec: false` : hook en échec → aucun commit, même si sa
      // sortie partielle porte déjà une ligne de transition (revue, finding 2).
      const r = runBacklogHook('start', {
        cwd: principal,
        args: [ticket],
        message: `chore(backlog): start ${ticket}`,
        commitSurEchec: false,
        deps: sousDeps,
      });
      // Bundle disparu PENDANT l'attente du verrou (retrait, réinstallation) :
      // `runBacklogHook` refait le contrôle de présence et rend `ran: false`,
      // sans `code` — c'est « sans outil », pas un échec du hook (finding 9).
      if (!r.ran) {
        dire('START SANS OUTIL');
        noter(`[backlog] outil absent : ${backlogTool} — rien n'est joué.\n`);
        return rendre(OK);
      }
      if (r.erreur) throw new Error(r.erreur);
      if (r.code !== 0) {
        dire('START ECHEC HOOK');
        if (r.out) dire(r.out);
        return rendre(OK);
      }
      dire(constat(LABEL, r.commit));
      if (r.commit) detailler(r.commit, ticket, dire);
      return rendre(OK);
    }

    // unstart — même relecture de la présence du bundle après l'attente du
    // verrou que `runBacklogHook` pour `start` (finding 9).
    if (!fsx.existsSync(backlogTool)) {
      dire('UNSTART SANS OUTIL');
      noter(`[backlog] outil absent : ${backlogTool} — rien n'est joué.\n`);
      return rendre(OK);
    }
    const s = spawn(execPath, [backlogTool, 'set', ticket, 'status=todo'], { cwd: principal, encoding: 'utf8' });
    const sortieSet = `${String(s.stdout ?? '')}${String(s.stderr ?? '')}`;
    if (sortieSet) noter(sortieSet.endsWith('\n') ? sortieSet : `${sortieSet}\n`);
    if (s.error || s.status !== 0) {
      dire('UNSTART ECHEC SET');
      if (s.error) dire(s.error.message);
      if (sortieSet) dire(sortieSet);
      return rendre(OK);
    }
    const c = commitTransitions([ticket], {
      cwd: principal,
      message: `chore(backlog): unstart ${ticket}`,
      label: 'UNSTART',
      deps: sousDeps,
    });
    dire(constat(LABEL, c));
    detailler(c, ticket, dire);
    return rendre(OK);
  } catch (e) {
    noter(`✗ flow/backlog-transition.mjs ${verbe} : ${e?.message ?? e}\n`);
    return rendre(EXCEPTION);
  } finally {
    libererVerrou({ fichier, contenu: pris.contenu, fs: fsx });
  }
}

/**
 * La première ligne du constat, tirée du résultat de `commitTransitions`
 * (`null` : aucun id transitionné — `start` sur un ticket hors `todo` —, rien
 * tenté).
 *
 * - aucun id transitionné, ou rien de stagé sur les chemins → `SANS EFFET` ;
 * - un id transitionné SANS entrée dans `backlog.json` (`paths` vide) : le
 *   bundle a réécrit des fichiers qu'on ne sait pas nommer, rien n'est
 *   commité → `NON COMMITE` ;
 * - chemins restés sales, ou commit en échec → `NON COMMITE` ;
 * - commit fait, arbre propre → `OK`.
 */
function constat(label, c) {
  if (c === null) return `${label} SANS EFFET`;
  if (c.paths.length === 0) return `${label} NON COMMITE`;
  if (c.sale.trim() || c.commit === 'echec') return `${label} NON COMMITE`;
  if (c.commit === 'rien') return `${label} SANS EFFET`;
  return `${label} OK`;
}

/** Les lignes qui suivent un `NON COMMITE` : les chemins sales, ou l'id sans entrée. */
function detailler(c, ticket, dire) {
  if (c.paths.length === 0) dire(`[backlog] ⚠️ ${ticket} : aucune entrée dans backlog.json — rien n'est commité.`);
  else if (c.sale.trim()) dire(c.sale);
}

// Garde d'exécution directe, liens résolus des deux côtés (`proc.mjs`) : sans
// elle, derrière une jonction (`~/.claude` lié au clone), le script sortirait
// en 0 sans rien faire — ce que le skill lirait comme un constat rendu.
if (estLanceDirectement(import.meta.url)) {
  main()
    .then((r) => {
      if (r.stdout) process.stdout.write(r.stdout);
      if (r.stderr) process.stderr.write(r.stderr);
      process.exitCode = r.code;
    })
    .catch((e) => {
      process.stderr.write(`✗ flow/backlog-transition.mjs : erreur inattendue : ${e?.stack ?? e}\n`);
      process.exitCode = 1;
    });
}
