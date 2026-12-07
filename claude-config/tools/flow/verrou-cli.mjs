// SKILL-230 — le point d'entrée en ligne de commande du verrou de `main`
// (specs/skill-230.md, § Portée 2). LA SPEC est la source de vérité ; ce
// fichier n'en est qu'une implémentation.
//
// Les skills (bash) qui écrivent sur `main` — commit de maturation de
// `/sdd-run-lot` — prennent le même verrou que `send.mjs`,
// `<git-common-dir>/flow-send.lock`, par ce script. Il importe `verrou.mjs` :
// aucun protocole recopié. (Les commits `start`/`unstart` de `/sdd-run-ticket`
// le prenaient aussi par ce script jusqu'à SKILL-235 ; ils passent désormais
// par `backlog-transition.mjs`, qui tient le verrou lui-même.)
//
//   prendre  --repo <racine> --porteur <libellé> --bail <ms>
//            → `VERROU PRIS <jeton>` sur stdout, exit 0 ; attente sans
//              borne tant que le détenteur (ou la réservation d'un
//              `/deploy`) est vivant (SKILL-280) ; épuisée derrière un
//              contenu illisible (`VERROU_ATTENTE_MAX_MS`) → exit 12,
//              fichier en cause (verrou ou réservation) sur stderr.
//   relacher --repo <racine> --jeton <jeton>
//            → retire le verrou seulement si son `jeton` est égal ;
//              `VERROU RELACHE` ou `VERROU NON RELACHE (<motif>)`, exit 0
//              toujours : un relâcher ne fait jamais échouer son appelant.
//
// Exit 2, rien de pris : verbe inconnu ou absent, drapeau inconnu, répété,
// valué sans valeur, drapeau requis absent, `--bail` non entier ou ≤ 0,
// positionnel superflu, `--repo` hors d'un dépôt git (message de git relayé).
//
// Le processus qui prend le verrou SORT aussitôt : son PID ne dit rien de la
// tenue. D'où le BAIL écrit dans le contenu — `jugerOrphelin` saute alors le
// test de PID et juge sur l'échéance, plafonnée par `VERROU_PEREMPTION_MS` —
// et le JETON, seul moyen pour l'appelant de désigner SON verrou au relâcher.
//
// Les lignes d'attente et de retrait d'orphelin vont sur stderr : stdout ne
// porte que la ligne que l'appelant lit (`VERROU PRIS <jeton>`, ou le constat
// du relâcher).
//
// Toutes les I/O de `main` sont injectables (`deps`) : `spawnSync` (git),
// `fs`, horloge (`now`), attente (`sleep`), `pid`, `pidVivant`,
// `heureDemarrage` (SKILL-282), `randomUUID`, `stdout`, `stderr`.

import fs from 'node:fs';
import { randomUUID as nodeRandomUUID } from 'node:crypto';
import { spawnSync as nodeSpawnSync } from 'node:child_process';
import { gitRunner, estLanceDirectement } from './proc.mjs';
import {
  fichierVerrou,
  VERROU_ATTENTE_MAX_MS,
  pidVivant as pidVivantParDefaut,
  heureDemarrage as heureDemarrageParDefaut,
  prendreVerrou,
  libererVerrou,
  decrireBlocage,
} from './verrou.mjs';

/** Codes de sortie — liste FERMÉE (specs/skill-230.md, § Portée 2). */
export const EXIT_CODES = Object.freeze({
  0: 'pris, ou relâcher joué (quelle que soit son issue)',
  2: 'usage, ou --repo hors d’un dépôt git',
  12: 'verrou non obtenu',
});

const OK = 0;
const USAGE = 2;
const VERROU = 12;

/** Les drapeaux de chaque verbe : tous valués, tous requis. */
const VERBES = Object.freeze({
  prendre: ['--repo', '--porteur', '--bail'],
  relacher: ['--repo', '--jeton'],
});

/**
 * `{ ok: true, verbe, valeurs }` ou `{ ok: false, error }`. Un drapeau inconnu
 * du verbe, répété, valué sans valeur (ou dont la « valeur » est un autre
 * drapeau), un positionnel superflu, un drapeau requis absent, un `--bail` qui
 * n'est pas un entier > 0 : refusés — jamais de valeur inventée ni de token
 * avalé.
 */
export function parseArgs(argv) {
  const refus = (error) => ({ ok: false, error });
  const [verbe, ...reste] = argv;
  if (verbe === undefined) return refus('verbe manquant (prendre | relacher)');
  if (!Object.hasOwn(VERBES, verbe)) return refus(`verbe inconnu : ${verbe} (prendre | relacher)`);
  const permis = VERBES[verbe];
  const valeurs = {};
  for (let i = 0; i < reste.length; i++) {
    const a = reste[i];
    if (!a.startsWith('--')) return refus(`positionnel superflu : ${a}`);
    if (!permis.includes(a)) return refus(`drapeau inconnu pour ${verbe} : ${a}`);
    const v = reste[i + 1];
    if (v === undefined || v === '' || v.startsWith('--')) return refus(`${a} attend une valeur non vide`);
    if (Object.hasOwn(valeurs, a)) return refus(`${a} donné deux fois`);
    valeurs[a] = v;
    i++;
  }
  for (const f of permis) if (!Object.hasOwn(valeurs, f)) return refus(`${f} manquant`);
  if (verbe === 'prendre') {
    const b = valeurs['--bail'];
    const n = Number(b);
    if (!/^\d+$/.test(b) || !Number.isSafeInteger(n) || n <= 0) {
      return refus(`--bail ${JSON.stringify(b)} n'est pas un entier de millisecondes > 0`);
    }
    valeurs['--bail'] = n;
  }
  return { ok: true, verbe, valeurs };
}

export async function main(argv = process.argv.slice(2), deps = {}) {
  const spawn = deps.spawnSync || nodeSpawnSync;
  const fsx = deps.fs || fs;
  const now = deps.now || (() => Date.now());
  const sleep = deps.sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
  const pid = deps.pid ?? process.pid;
  const pidVivant = deps.pidVivant || pidVivantParDefaut;
  const heureDemarrage = deps.heureDemarrage || heureDemarrageParDefaut;
  const randomUUID = deps.randomUUID || nodeRandomUUID;
  const stdout = deps.stdout || ((s) => process.stdout.write(s));
  const stderr = deps.stderr || ((s) => process.stderr.write(s));
  const out = (s) => stdout(`${s}\n`);
  const err = (s) => stderr(`${s}\n`);

  const args = parseArgs(argv);
  if (!args.ok) {
    err(`✗ flow/verrou-cli.mjs : ${args.error} — rien n'est pris.`);
    err('  Usage : verrou-cli.mjs prendre --repo <racine> --porteur <libellé> --bail <ms>');
    err('          verrou-cli.mjs relacher --repo <racine> --jeton <jeton>');
    return USAGE;
  }
  const { verbe, valeurs } = args;
  const repo = valeurs['--repo'];

  // Le répertoire git COMMUN, résolu contre `--repo` par la SEULE résolution
  // du protocole, celle de `verrou.mjs` — le fichier que vise `send.mjs`.
  const { fichier, gcd } = fichierVerrou(repo, gitRunner(repo, { spawnSync: spawn }));
  if (fichier === null) {
    err(`✗ --repo ${repo} : hors d'un dépôt git (git rev-parse --git-common-dir, code ${gcd.status}) : ${String(gcd.stderr ?? '').trim()}`);
    return USAGE;
  }

  if (verbe === 'prendre') {
    const porteur = valeurs['--porteur'];
    const jeton = randomUUID();
    const v = await prendreVerrou({
      fichier,
      branche: porteur,
      pid,
      now,
      sleep,
      pidVivant,
      heureDemarrage,
      fs: fsx,
      say: err,
      bail: valeurs['--bail'],
      jeton,
      quoi: porteur,
    });
    if (!v.ok) {
      // SKILL-280 (D3) : seul cas où l'attente s'épuise — un contenu illisible,
      // celui du verrou ou de la réservation d'un deploy : le message nomme le
      // fichier qui bloquait (finding 1 de la gate).
      err(`✗ verrou non obtenu après ${VERROU_ATTENTE_MAX_MS / 60_000} min derrière ${decrireBlocage(v)}. Rien n'est pris.`);
      return VERROU;
    }
    out(`VERROU PRIS ${jeton}`);
    return OK;
  }

  // relacher — jamais d'échec : le constat est sur stdout, le code est 0.
  out(relacher(fichier, valeurs['--jeton'], fsx));
  return OK;
}

/** Le constat du relâcher : retire `fichier` seulement si son `jeton` est `jeton`. */
function relacher(fichier, jeton, fsx) {
  let contenu;
  try {
    contenu = fsx.readFileSync(fichier, 'utf8');
  } catch (e) {
    return e?.code === 'ENOENT' ? 'VERROU NON RELACHE (absent)' : 'VERROU NON RELACHE (illisible)';
  }
  let o;
  try {
    o = JSON.parse(contenu);
  } catch {
    return 'VERROU NON RELACHE (illisible)';
  }
  if (o === null || typeof o !== 'object') return 'VERROU NON RELACHE (illisible)';
  // Sans jeton (un `/send`, un `/deploy`) ou avec un autre : pas le nôtre.
  if (o.jeton !== jeton) return 'VERROU NON RELACHE (autre jeton)';
  // Re-lu et comparé juste avant le retrait (`libererVerrou`) : un verrou
  // repris entre la lecture et le retrait n'est plus le nôtre.
  return libererVerrou({ fichier, contenu, fs: fsx }) ? 'VERROU RELACHE' : 'VERROU NON RELACHE (autre jeton)';
}

// Garde d'exécution directe, liens résolus des deux côtés (`proc.mjs`) : sans
// elle, derrière une jonction (`~/.claude` lié au clone), le script sortirait
// en 0 sans rien faire — ce que le skill lirait comme un relâcher joué.
if (estLanceDirectement(import.meta.url)) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((e) => {
      process.stderr.write(`✗ flow/verrou-cli.mjs : erreur inattendue : ${e?.stack ?? e}\n`);
      process.exitCode = 1;
    });
}
