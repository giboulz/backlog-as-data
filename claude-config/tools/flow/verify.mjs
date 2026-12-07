// SKILL-185 — la vérification déclarée dans `.claude/flow.json` (clé
// `verify`), jouée par l'orchestrateur de `/sdd-run-ticket` lui-même
// (specs/skill-185.md, § Portée 2). LA SPEC est la source de vérité ; ce
// fichier n'en est qu'une implémentation.
//
// Lancé par l'Étape 6.6.6 de `commands/sdd-run-ticket.md`, seul appelant
// depuis SKILL-233 : le rejeu après rebase de l'Étape 6.7 est désormais la
// re-vérification (`--reverify`) de `tools/flow/send.mjs`, qui ne lance pas
// ce script :
//
//   node verify.mjs --config-root <checkout principal> --cwd <worktree>
//
// L'orchestrateur décide sur le CODE DE SORTIE de ce script, jamais sur le
// rapport d'un agent. Séquence, chaque étape conditionnée au succès de la
// précédente :
//
//   1. config lue dans `--config-root` — JAMAIS dans `--cwd` : un commit qui
//      retirerait une entrée de `verify` affaiblirait la vérification même qui
//      le juge ; absente ou sans `verify` → exit 10, rien joué ;
//   2. `<cwd>/package.json` lisible et porteur de chaque script de `verify` ;
//   3. environnement : la première dépendance déclarée (`devDependencies` puis
//      `dependencies`) se RÉSOUT depuis `--cwd` — même critère que le préflight
//      de `tools/flow/send.mjs`, jamais la présence d'un dossier `node_modules`
//      (un worktree imbriqué résout celui de `main` en remontant). Le script
//      n'installe rien ;
//   4. relevés `HEAD` et `git status` AVANT la première étape ; arbre sale → 7 ;
//   4 bis. mode « suite unique » (SKILL-278, D2 : `verifyCible` dans la même
//      config) : base = `git merge-base main HEAD` dans `--cwd` — en échec, ou
//      sortie qui n'est pas un SHA → 2, rien joué ; une ligne `[flow] suite
//      ciblée (--changed <base>) …` le dit. vitest compare déjà depuis le point
//      de divergence (`<since>...HEAD`, trois points) : passer le SHA plutôt que
//      `main` ne change pas la sélection, il rend la commande lisible ;
//   5. `runSteps(verify)` (`steps.mjs`, partagé avec deploy.mjs et send.mjs) —
//      en mode suite unique, l'étape `verifyCible` reçoit `--changed <base>
//      --passWithNoTests` (option `args`), les autres se jouent nues ; la
//      suite complète, elle, est jouée par `send.mjs` sous verrou ;
//   6. relevés APRÈS : HEAD déplacé → 6, arbre modifié → 7 ; sinon
//      `VERIFIED <sha>` (le HEAD relevé au point 4) et exit 0.
//
// I/O de `main` injectables (`deps`) sur le modèle de `deploy.mjs` et
// `send.mjs` : lancement de processus (`spawnSync`, git compris), plateforme,
// dossier temporaire, horloge, résolution de dépendance, sortie — et le système
// de fichiers des logs de `runSteps` (`deps.fs`). `flow.json` et `package.json`,
// eux, sont lus par `config.mjs` sur le disque réel, comme dans `deploy.mjs` et
// `send.mjs` ; `package.json` UNE fois (`readPackageJson`), ses données passées
// à `checkScripts` et à `premiereDependance` (finding 4 de la gate de
// SKILL-185 : une relecture par `deps.fs` sortait en exception hors table).
//
// Aucune brique à lui (finding 6 de la gate de SKILL-185) : le lanceur npm est
// `steps.mjs` (`runSteps`) ; l'enveloppe git, les relevés HEAD et propreté et
// la garde d'exécution directe sont ceux de `proc.mjs`, partagés avec
// `deploy.mjs` et `send.mjs` ; `flow-verify-coherence` garde qu'aucune copie
// ne revienne ici.

import fs from 'node:fs';
import os from 'node:os';
import { spawnSync as nodeSpawnSync } from 'node:child_process';
import { readFlowConfig, readPackageJson, checkScripts, FlowConfigError } from './config.mjs';
import { runSteps } from './steps.mjs';
import {
  gitRunner,
  estLanceDirectement,
  releveAvant,
  releveApres,
  premiereDependance,
  dependanceResolue,
} from './proc.mjs';

// SKILL-196 (specs/skill-196.md, § Portée 2) : les deux briques
// d'environnement sont DÉPLACÉES dans `proc.mjs`, que `deploy.mjs` partage ;
// ré-exportées ici pour ne casser aucun importeur.
export { premiereDependance, dependanceResolue };

/** Codes de sortie — liste FERMÉE (specs/skill-185.md, § Portée 2). */
export const EXIT_CODES = Object.freeze({
  0: 'vert',
  2: 'usage, config ou script absent',
  3: 'rouge',
  6: 'HEAD déplacé',
  7: 'arbre sale ou réécrit',
  9: 'environnement',
  10: 'pas de `verify`',
});

const OK = 0;
const USAGE = 2;
const ROUGE = 3;
const HEAD_DEPLACE = 6;
const SALE = 7;
const ENVIRONNEMENT = 9;
const DECLINE = 10;

const FLAGS = new Set(['--config-root', '--cwd']);
/** SKILL-278 : la sortie de `git merge-base`, seule forme admise sur la ligne de `npm run`. */
const SHA_RE = /^[0-9a-f]{40}([0-9a-f]{24})?$/i;

// ---------------------------------------------------------------------------
// Helpers exportés
// ---------------------------------------------------------------------------

/**
 * `{ ok: true, configRoot, cwd }` ou `{ ok: false, error }`. Les deux drapeaux
 * sont requis, une fois chacun ; un drapeau inconnu, un drapeau valué sans
 * valeur (ou dont la « valeur » est un autre drapeau), un positionnel : refusés
 * — jamais de valeur inventée (pas de repli sur le cwd courant) ni de token
 * avalé.
 */
export function parseArgs(argv) {
  const refus = (error) => ({ ok: false, error });
  const vals = { '--config-root': null, '--cwd': null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!FLAGS.has(a)) return refus(`argument inconnu : ${a}`);
    const v = argv[i + 1];
    if (v === undefined || v === '' || FLAGS.has(v)) return refus(`${a} attend une valeur non vide`);
    if (vals[a] !== null) return refus(`${a} donné deux fois`);
    vals[a] = v;
    i++;
  }
  for (const f of FLAGS) if (vals[f] === null) return refus(`${f} est requis`);
  return { ok: true, configRoot: vals['--config-root'], cwd: vals['--cwd'] };
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------

export async function main(argv = process.argv.slice(2), deps = {}) {
  const spawn = deps.spawnSync || nodeSpawnSync;
  const fsx = deps.fs || fs;
  const platform = deps.platform || process.platform;
  const tmpdir = deps.tmpdir || os.tmpdir();
  const now = deps.now || (() => Date.now());
  const stdout = deps.stdout || ((s) => process.stdout.write(s));
  const stderr = deps.stderr || ((s) => process.stderr.write(s));
  const resolue = deps.resolveDep || dependanceResolue;

  const say = (s) => stdout(`${s}\n`);
  const err = (s) => stderr(`${s}\n`);

  // --- 0. Usage -------------------------------------------------------------
  const args = parseArgs(argv);
  if (!args.ok) {
    err(`✗ flow/verify.mjs : ${args.error} — rien n'est joué.`);
    err('  Usage : verify.mjs --config-root <checkout principal> --cwd <worktree>');
    return USAGE;
  }
  const { configRoot, cwd } = args;

  // --- 1. Config (dans --config-root) -------------------------------------------
  let verify;
  let verifyCible;
  try {
    const cfg = readFlowConfig(configRoot);
    if (!cfg.present || cfg.verify === null) {
      say(
        cfg.present
          ? `[flow] .claude/flow.json de ${configRoot} sans clé \`verify\` — pas de vérification déclarée.`
          : `[flow] .claude/flow.json absent de ${configRoot} — pas de vérification déclarée.`
      );
      return DECLINE;
    }
    verify = cfg.verify;
    verifyCible = cfg.verifyCible;
  } catch (e) {
    if (e instanceof FlowConfigError) {
      err(`✗ config invalide (${configRoot}) — ${e.message} — rien n'est joué.`);
      return USAGE;
    }
    throw e;
  }

  // --- 2. package.json et scripts du --cwd --------------------------------------
  // Une seule lecture (`readPackageJson`) : ses données servent au contrôle des
  // scripts ET à l'environnement ci-dessous — aucune relecture qui pourrait
  // lever ailleurs que dans la table des codes.
  let pkg;
  try {
    pkg = readPackageJson(cwd);
    const absents = checkScripts(verify, cwd, pkg);
    if (absents.length > 0) {
      err(`✗ script(s) npm absent(s) du package.json de ${cwd} : ${absents.join(', ')} — rien n'est joué.`);
      return USAGE;
    }
  } catch (e) {
    if (e instanceof FlowConfigError) {
      err(`✗ ${cwd} : ${e.message} — rien n'est joué.`);
      return USAGE;
    }
    throw e;
  }

  // --- 3. Environnement (critère de résolution) -----------------------------------
  const dep = premiereDependance(pkg);
  if (dep !== null && !resolue(dep, cwd)) {
    err(
      `✗ environnement du worktree : la dépendance « ${dep} » ne se résout pas depuis ${cwd} ` +
        "(dépendances non installées ?) — rien n'est joué. Ce script n'installe rien."
    );
    return ENVIRONNEMENT;
  }

  // --- 4. Relevés avant -------------------------------------------------------------
  const git = gitRunner(cwd, { spawnSync: spawn });
  // Relevés ET règle de `proc.mjs` (`releveAvant` / `releveApres`), partagés
  // avec `deploy.mjs` : `--untracked-files=normal` forcé, un `git status` en
  // échec ne prouve pas un arbre propre. Seule la traduction en codes est ici.
  const avant = releveAvant(git);
  const head0 = avant.head;
  if (avant.faute === 'head') {
    err(`✗ ${cwd} : git rev-parse HEAD en échec (hors dépôt git ?) — rien n'est joué.`);
    return USAGE;
  }
  if (avant.faute === 'statut-null') {
    err(`✗ ${cwd} : git status en échec — la propreté de l'arbre n'est pas établie, rien n'est joué.`);
    return SALE;
  }
  if (avant.faute === 'statut-sale') {
    err(`✗ arbre de travail non propre dans ${cwd} — ce qui serait vérifié ne serait pas le contenu de ${head0} :`);
    err(avant.statut.replace(/\s+$/, ''));
    return SALE;
  }
  // --- 4 bis. Mode suite unique (SKILL-278) : la base de la suite ciblée ----------
  let argsCibles;
  if (verifyCible !== null) {
    const mb = git('merge-base', 'main', 'HEAD');
    const base = mb.status === 0 ? String(mb.stdout ?? '').trim() : '';
    if (!SHA_RE.test(base)) {
      err(
        `✗ ${cwd} : git merge-base main HEAD en échec (code ${mb.status}) — la base de la suite ciblée ` +
          `n'est pas établie, rien n'est joué. ${String(mb.stderr ?? '').trim()}`.trim()
      );
      return USAGE;
    }
    argsCibles = { [verifyCible]: ['--changed', base, '--passWithNoTests'] };
    say(`[flow] suite ciblée (--changed ${base}) : la suite complète est jouée par send.mjs sous verrou.`);
  }
  say(`[flow] Vérification déclarée : ${verify.join(' → ')} — dans ${cwd}, sur ${head0}.`);

  // --- 5. Vérifications (runSteps imprime ▶/✓ et le bloc d'échec) ------------------
  const r = runSteps(verify, {
    cwd,
    deps: { spawnSync: spawn, fs: fsx, platform, tmpdir, now, out: stdout, err: stderr },
    prefix: 'flow-verify-',
    args: argsCibles,
  });
  if (!r.ok) {
    err(`✗ vérification ROUGE à l'étape « ${r.failed.name} » — log conservé : ${r.failed.logPath}`);
    return ROUGE;
  }

  // --- 6. Relevés après --------------------------------------------------------------
  const apres = releveApres(git, avant);
  if (apres.faute === 'head') {
    err(`✗ HEAD déplacé pendant les vérifications (${head0} → ${apres.head ?? '?'}) — rien n'est attesté.`);
    return HEAD_DEPLACE;
  }
  if (apres.faute === 'statut-null') {
    err("✗ git status en échec après les vérifications — la propreté de l'arbre n'est pas établie, rien n'est attesté.");
    return SALE;
  }
  if (apres.faute === 'statut-change') {
    err("✗ arbre de travail modifié par les vérifications — ce qui a été vérifié n'est pas le contenu du SHA :");
    err(apres.statut.replace(/\s+$/, ''));
    return SALE;
  }
  say(`VERIFIED ${head0}`);
  return OK;
}

// Garde d'exécution directe, liens résolus des deux côtés (`proc.mjs`) : sans
// elle, derrière une jonction (`~/.claude` lié au clone), le script sortirait
// en 0 sans rien faire — le code que l'Étape 6.6.6 lirait comme « vert ».
if (estLanceDirectement(import.meta.url)) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((e) => {
      // Hors liste fermée par construction : l'Étape 6.6.6 traite tout code
      // hors table comme un arrêt.
      process.stderr.write(`✗ flow/verify.mjs : erreur inattendue : ${e?.stack ?? e}\n`);
      process.exitCode = 1;
    });
}
