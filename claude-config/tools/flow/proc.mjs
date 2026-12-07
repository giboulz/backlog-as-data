// SKILL-184 — les briques de processus partagées des scripts `tools/flow/`
// (`deploy.mjs`, `send.mjs`, `backlog-hook.mjs`, et `verify.mjs` depuis
// SKILL-185). Né du finding 5 de la gate de SKILL-184 : ces briques y
// existaient en copies mot pour mot ; une correction faite dans une copie (la
// lecture d'un processus tué, par exemple) laissait les autres lire autrement
// le même échec. Elles ne vivent qu'ici : `flow-proc-coherence` garde qu'aucune
// copie ne revienne dans les trois premiers, `flow-verify-coherence` dans
// `verify.mjs` — et, pour les relevés HEAD et propreté (finding 5 de la gate
// de SKILL-185), dans `deploy.mjs`, `send.mjs` et `verify.mjs`.

//
// SKILL-196 (specs/skill-196.md, § Portée 2) : `premiereDependance` et
// `dependanceResolue` y sont DÉPLACÉES de `verify.mjs`, à l'identique, pour
// que `deploy.mjs` (mode snapshot) les partage sans importer un CLI ;
// `verify.mjs` les ré-exporte. Et (finding 7 de sa gate) la règle tirée des
// relevés avant/après, `releveAvant` / `releveApres`, que `verify.mjs` et les
// deux modes de `deploy.mjs` partagent.

import fs from 'node:fs';
import { createRequire } from 'node:module';
import { spawnSync as nodeSpawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { estObjet } from './config.mjs';

/**
 * L'enveloppe `git` : `(...args) => { status, stdout, stderr }`, lancée dans
 * `cwd`, en utf8. Un lancement impossible (`error`) ou un processus sans code
 * (tué) se lisent `status: 1` ; le message de l'erreur tient lieu de stderr.
 *
 * `deps` : `spawnSync`.
 */
export function gitRunner(cwd, deps = {}) {
  const spawn = deps.spawnSync || nodeSpawnSync;
  return (...args) => {
    const r = spawn('git', args, { cwd, encoding: 'utf8' });
    return {
      status: r.error ? 1 : r.status ?? 1,
      stdout: String(r.stdout ?? ''),
      stderr: r.error ? String(r.error.message) : String(r.stderr ?? ''),
    };
  };
}

/**
 * Le `HEAD` relevé par `git` (une enveloppe `gitRunner`) : le SHA, nettoyé, ou
 * `null` si `rev-parse` échoue ou ne rend rien — jamais une chaîne vide qu'un
 * appelant comparerait comme un SHA.
 */
export function releveHead(git) {
  const r = git('rev-parse', 'HEAD');
  return r.status === 0 && r.stdout.trim() ? r.stdout.trim() : null;
}

/**
 * Le relevé de propreté de l'arbre : la sortie de `git status --porcelain`
 * (`''` = propre), ou `null` si `git status` échoue — un échec ne prouve pas un
 * arbre propre. `--untracked-files=normal` FORCÉ : `--porcelain` nu suit la
 * config `status.showUntrackedFiles` ; à `no`, les fichiers non suivis
 * sortiraient du relevé et un arbre qui n'est pas le contenu du SHA passerait
 * pour propre. Un seul critère pour `deploy.mjs` et `verify.mjs` (finding 5 de
 * la gate de SKILL-185).
 */
export function releveStatut(git) {
  const r = git('--no-optional-locks', 'status', '--porcelain', '--untracked-files=normal');
  return r.status === 0 ? r.stdout : null;
}

/**
 * Les relevés AVANT une séquence jouée sur un arbre, et la RÈGLE qu'on en tire —
 * une seule pour `verify.mjs` et `deploy.mjs` (finding 7 de la gate de
 * SKILL-196 : elle y vivait en copies, qu'une correction faite dans l'une
 * laissait diverger). Rend `{ head, statut, faute }`, `faute` valant :
 *
 * - `'head'` — HEAD non relevé (le statut n'est alors pas relevé : `null`) ;
 * - `'statut-null'` — `git status` en échec : la propreté n'est pas établie ;
 * - `'statut-sale'` — arbre non propre : ce qui serait joué n'est pas le contenu de HEAD ;
 * - `null` — conforme.
 *
 * Chaque appelant traduit la faute dans SES codes et SES messages.
 */
export function releveAvant(git) {
  const head = releveHead(git);
  if (head === null) return { head, statut: null, faute: 'head' };
  const statut = releveStatut(git);
  if (statut === null) return { head, statut, faute: 'statut-null' };
  return { head, statut, faute: statut === '' ? null : 'statut-sale' };
}

/**
 * Les relevés APRÈS la séquence, comparés à `avant` (`{ head, statut }`, celui
 * de `releveAvant`). Rend `{ head, statut, faute }`, `faute` valant :
 *
 * - `'head'` — HEAD différent de `avant.head`, ou non relevé (statut non relevé : `null`) ;
 * - `'statut-null'` — `git status` en échec ;
 * - `'statut-change'` — statut différent de `avant.statut` ;
 * - `null` — conforme.
 */
export function releveApres(git, avant) {
  const head = releveHead(git);
  if (head === null || head !== avant.head) return { head, statut: null, faute: 'head' };
  const statut = releveStatut(git);
  if (statut === null) return { head, statut, faute: 'statut-null' };
  return { head, statut, faute: statut === avant.statut ? null : 'statut-change' };
}

/**
 * La première dépendance déclarée par un `package.json` déjà parsé :
 * `devDependencies` d'abord, puis `dependencies` ; `null` si aucune.
 */
export function premiereDependance(pkg) {
  if (!estObjet(pkg)) return null;
  for (const champ of ['devDependencies', 'dependencies']) {
    if (estObjet(pkg[champ])) {
      const noms = Object.keys(pkg[champ]);
      if (noms.length > 0) return noms[0];
    }
  }
  return null;
}

/**
 * `true` si `<nom>/package.json` se résout depuis `cwd` — la résolution de
 * Node, qui remonte les `node_modules` des dossiers parents. Un paquet TROUVÉ
 * dont le champ `exports` ne publie pas `./package.json`
 * (`ERR_PACKAGE_PATH_NOT_EXPORTED`) compte pour résolu : le paquet est là,
 * seul ce sous-chemin est fermé.
 */
export function dependanceResolue(nom, cwd) {
  try {
    createRequire(import.meta.url).resolve(`${nom}/package.json`, { paths: [cwd] });
    return true;
  } catch (e) {
    return e?.code === 'ERR_PACKAGE_PATH_NOT_EXPORTED';
  }
}

/** Relaie `{ stdout, stderr }` sur leurs flux, fin de ligne complétée ; un flux blanc est tu. */
export function relayeur(stdout, stderr) {
  return (r) => {
    if (r.stdout.trim()) stdout(r.stdout.endsWith('\n') ? r.stdout : `${r.stdout}\n`);
    if (r.stderr.trim()) stderr(r.stderr.endsWith('\n') ? r.stderr : `${r.stderr}\n`);
  };
}

/**
 * Poussée des mesures SDD (`tools/sdd-push/push.mjs`), best-effort : no-op si
 * l'outil est absent, sa sortie relayée, son code ignoré, et aucune exception
 * ne sort d'ici — elle n'altère jamais le code de sortie de l'appelant.
 *
 * `deps` : `spawnSync`, `fs`, `execPath`, `pushTool`, `stdout`, `stderr`.
 */
export function pousserMesures({ cwd, deps = {} } = {}) {
  const spawn = deps.spawnSync || nodeSpawnSync;
  const fsx = deps.fs || fs;
  const execPath = deps.execPath || process.execPath;
  const stdout = deps.stdout || ((s) => process.stdout.write(s));
  const stderr = deps.stderr || ((s) => process.stderr.write(s));
  try {
    if (fsx.existsSync(deps.pushTool)) {
      const m = spawn(execPath, [deps.pushTool], { cwd, encoding: 'utf8' });
      if (m.stdout) stdout(String(m.stdout));
      if (m.stderr) stderr(String(m.stderr));
    }
  } catch (e) {
    stderr(`[sdd-push] ⚠️ ${e.message} — ignoré.\n`);
  }
}

/**
 * Garde d'exécution directe, liens RÉSOLUS des deux côtés : Node charge le
 * module principal par son chemin réel, alors que `process.argv[1]` porte le
 * chemin tel qu'invoqué. Derrière une jonction ou un lien symbolique
 * (`~/.claude` lié au clone), une comparaison brute serait fausse et le script
 * sortirait en 0 sans rien faire — le code que le skill lit comme un succès.
 *
 * `moduleUrl` : l'`import.meta.url` du script appelant.
 */
export function estLanceDirectement(moduleUrl, argv1 = process.argv[1], fsx = fs) {
  if (!argv1) return false;
  try {
    return fsx.realpathSync(argv1) === fsx.realpathSync(fileURLToPath(moduleUrl));
  } catch {
    return false;
  }
}
