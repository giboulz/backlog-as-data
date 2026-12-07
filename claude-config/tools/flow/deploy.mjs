// SKILL-183 — la séquence de `/deploy` pour un projet doté d'un
// `.claude/flow.json` (specs/skill-183.md, § Portée 2). LA SPEC est la source de
// vérité ; ce fichier n'en est qu'une implémentation.
//
// Lancé sans argument depuis la racine du projet, par l'Étape 0.2 de
// `commands/deploy.md` — ou avec `--a-blanc` seul, par sa section « Mode à
// blanc » (SKILL-286, plus bas). Deux modes, choisis par la clé `snapshot` du
// `flow.json` du checkout (SKILL-196, specs/skill-196.md) :
//
// MODE CHECKOUT LIVE (`snapshot` absent) — la séquence historique, chaque étape
// conditionnée au succès de la précédente :
//
//   1. branche `main` (garde du Prérequis de `/deploy`, rejouée), puis
//      suppression du marqueur d'un run précédent ;
//   2. config (`flow.json`, scripts npm) — absente ou sans `deploy` → exit 10 ;
//      PRISE DU VERROU de `main` (SKILL-280, `verrou.mjs`, branche
//      `BRANCHE_DEPLOY`) : 3 à 8 sous UNE tenue, relâchée dans un `finally` ;
//      attente sans borne derrière un détenteur vivant, en réservant sa
//      priorité ; contenu illisible au-delà de `VERROU_ATTENTE_MAX_MS` →
//      exit 12, rien n'est vérifié ni poussé ; verrou obtenu, la branche est
//      RELUE (exit 2 si le checkout a quitté `main` pendant l'attente — les
//      deux modes) ;
//   3. vérifications `npm run <nom>`, dans l'ordre déclaré, un log par étape ;
//      HEAD déplacé pendant les vérifications → exit 6 ;
//   4. ship (même contrat que le bloc bash de l'Étape 4.0 de deploy.md) ;
//   5. `git pull --rebase origin main` ;
//   6. marqueur de SHA validé (dans le dossier git) ;
//   7. `git push origin HEAD:main` — jamais `git push origin main` ;
//   8. mesures (`tools/sdd-push/push.mjs`), best-effort.
//
// MODE SNAPSHOT (`snapshot` présent, SKILL-196) — on valide un SHA FIGÉ, pas un
// checkout qui change sous les vérifications. `X` = le HEAD du checkout
// principal au départ ; la séquence `deploy` DE `X` (son `flow.json`, son
// `package.json`) se joue dans un worktree détaché sur `X`, créé pour ce run et
// retiré à la fin (y compris sur exception) ; on pousse `X:refs/heads/main`, et
// un `main` local qui a avancé pendant le run n'est plus un échec. Pas de
// `pull --rebase` : `origin/main` doit être un ancêtre de `X` (exit 4 sinon).
// Le ship est posé APRÈS le push, borné à `X` (`hook ship --upto X`, BLG-16),
// derrière une garde de capacité du bundle. Tout le run se joue sous le verrou
// de `main` (SKILL-280), pris AVANT le relevé de `X` — une attente ne fait
// jamais pousser un `X` périmé — et relâché après le ship et le retrait du
// snapshot ; même exit 12 que le mode live. Le snapshot doit rester `X` d'un
// bout à l'autre : HEAD et statut relevés avant et après (exit 7).
//
// MODE À BLANC (`--a-blanc`, SKILL-286, specs/skill-286.md) — le seul argument
// admis. Lister TOUS les rouges d'un coup, sans rien livrer : la séquence
// `deploy` privée des étapes de `aBlanc.sauter` (clé EXIGÉE, D3) est jouée en
// entier malgré une étape rouge (`runSteps({ continuer: true })`), puis un
// bilan unique (`bilanABlanc`) nomme chaque étape à sa position déclarée —
// verte, verte après rejeu ciblé, rouge (logs, blocs Playwright, fichiers
// vitest) ou sautée. Rien ne sort du poste : ni ship, ni `pull --rebase`, ni
// `fetch`, ni push, ni mesures ; le marqueur n'est ni écrit ni supprimé, sur
// AUCUNE sortie. Aucun verrou de `main` ni réservation (D5) : le run ne bloque
// personne, et peut rendre de faux rouges sous la charge d'autres sessions —
// l'annonce et le bilan le disent. En mode snapshot, le worktree vit sous
// `.claude/worktrees/flow-a-blanc-<sha12>-<horodatage>-<pid>` — un préfixe que
// le balayage des restes d'un vrai deploy ne voit pas — et, au départ, un run
// à blanc ne retire que les restes `flow-a-blanc-*` MORTS (PID mort ou
// réattribué). Codes : 0 (aucune rouge), 3 (au moins une), et avant les
// étapes 2, 7, 9, 10 ; jamais 4, 5, 6 ni 12.
//
// AUCUNE vérification implicite : ni préflight, ni `tsc`, ni `drizzle-kit
// check`, ni `npm test`, ni E2E hors séquence. La séquence déclarée est la
// liste complète — et la sortie le dit à chaque lancement, en nommant le mode.
//
// Toutes les I/O de `main` sont injectables (`deps`) sur le modèle de
// `tools/sdd-push/push.mjs` : lancement de processus (`spawnSync`, git compris),
// système de fichiers, plateforme, dossier temporaire, chemins des deux outils
// globaux, sortie — et, en mode snapshot, le suffixe du chemin du snapshot
// (`suffix`) et la résolution de dépendance (`resolveDep`).
//
// SKILL-184 (specs/skill-184.md, § Portée 2 et 3) : le lanceur des
// vérifications et le bloc du hook `ship` sont DÉPLACÉS, à l'identique, dans
// `steps.mjs` (`runSteps`) et `backlog-hook.mjs` (`runBacklogHook`,
// `parseShipIds`, `shipPaths`), que `send.mjs` partage. Sortie inchangée ;
// `parseShipIds` et `shipPaths` restent importables d'ici (ré-export).
// L'enveloppe `git`, le relais de sortie, les mesures et la garde d'exécution
// directe sont ceux de `proc.mjs`, partagés avec `send.mjs` et le hook ; les
// relevés HEAD et propreté (`releveHead`, `releveStatut`) et les briques
// d'environnement (`premiereDependance`, `dependanceResolue`, SKILL-196), avec
// `verify.mjs`.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync as nodeSpawnSync } from 'node:child_process';
import { readFlowConfig, readPackageJson, checkScripts, FlowConfigError } from './config.mjs';
import { runSteps, motif } from './steps.mjs';
import { runBacklogHook } from './backlog-hook.mjs';
import { blocEchecsPlaywright, fichiersRouges } from './rejeu.mjs';
import {
  gitRunner,
  relayeur,
  pousserMesures,
  estLanceDirectement,
  releveHead,
  releveStatut,
  releveAvant,
  releveApres,
  premiereDependance,
  dependanceResolue,
} from './proc.mjs';
import {
  fichierVerrou,
  pidVivant as pidVivantParDefaut,
  heureDemarrage as heureDemarrageParDefaut,
  jugerOrphelin,
  prendreVerrou,
  libererVerrou,
  decrireBlocage,
  BRANCHE_DEPLOY,
  VERROU_ATTENTE_MAX_MS,
} from './verrou.mjs';

export { parseShipIds, shipPaths } from './backlog-hook.mjs';

/**
 * Codes de sortie — liste FERMÉE (specs/skill-183.md § Portée 2,
 * specs/skill-196.md § Portée 4, specs/skill-280.md D4, specs/skill-286.md D8).
 */
export const EXIT_CODES = Object.freeze({
  0: 'poussé — à blanc : aucune étape rouge, rien poussé',
  2: 'usage, branche ou config',
  3: 'vérification rouge',
  4: 'pull --rebase en échec (checkout live) ou origin/main divergent (snapshot)',
  5: 'push refusé',
  6: 'HEAD déplacé',
  7: 'snapshot non conforme à X',
  9: 'environnement du snapshot',
  10: 'délégation déclinée',
  12: 'verrou non obtenu',
});

const OK = 0;
const USAGE = 2;
const ROUGE = 3;
const PULL = 4;
const PUSH = 5;
const HEAD_DEPLACE = 6;
const NON_CONFORME = 7;
const ENVIRONNEMENT = 9;
const DECLINE = 10;
const VERROU = 12;

/** Nom du marqueur, résolu par `git rev-parse --git-path` (jamais suivi). */
export const MARKER_NAME = 'flow-deploy-validated.json';

/** Préfixe du dossier d'un snapshot, sous `<racine>/.claude/worktrees/`. */
export const SNAPSHOT_PREFIX = 'flow-deploy-';

/**
 * SKILL-286 (D5) — préfixe du snapshot d'un run À BLANC : distinct de
 * `SNAPSHOT_PREFIX`, pour que le balayage sans jugement des restes d'un vrai
 * deploy (`snapshotsPresents`) ne retire jamais le snapshot d'un run à blanc
 * vivant, qui tourne sans le verrou de `main`.
 */
export const A_BLANC_PREFIX = 'flow-a-blanc-';

/** Le seul argument admis (SKILL-286, D1). */
const DRAPEAU_A_BLANC = '--a-blanc';

/** La sous-chaîne de `help` qui atteste un bundle backlog doté de `ship --upto` (BLG-16). */
const SONDE_UPTO = 'ship [--upto';

// ---------------------------------------------------------------------------
// Helpers exportés
// ---------------------------------------------------------------------------

/**
 * Écrit le marqueur de SHA validé, format versionné : exactement
 * `{ format: 1, validated, pushed, steps }`. Le script PRODUIT le fait ; c'est
 * le consommateur (hook `pre-push` du projet) qui décide de ce qu'il accepte.
 */
export function writeMarker(chemin, donnee, deps = {}) {
  const fsx = deps.fs || fs;
  const marker = {
    format: 1,
    validated: donnee.validated,
    pushed: donnee.pushed,
    steps: [...donnee.steps],
  };
  fsx.writeFileSync(chemin, JSON.stringify(marker, null, 2) + '\n');
}

// La ligne de tête : la séquence, le mode, et le rappel « aucune vérification
// implicite ».
function annonce(say, steps, mode) {
  say(
    `[flow] Séquence deploy : ${steps.join(' → ')} (${mode}) — aucune vérification implicite ` +
      "(ni préflight, ni tsc, ni drizzle-kit check, ni npm test, ni E2E hors séquence)."
  );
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
  const stdout = deps.stdout || ((s) => process.stdout.write(s));
  const stderr = deps.stderr || ((s) => process.stderr.write(s));
  const now = deps.now || (() => Date.now());
  const suffix = deps.suffix || (() => `${Date.now()}-${process.pid}`);
  const resolue = deps.resolveDep || dependanceResolue;
  // SKILL-230 : les dépendances que `prendreVerrou` injecte, comme `send.mjs`.
  const pid = deps.pid ?? process.pid;
  const pidVivant = deps.pidVivant || pidVivantParDefaut;
  // SKILL-282 : l'heure de démarrage d'un détenteur, pour reconnaître un PID réattribué.
  const heureDemarrage = deps.heureDemarrage || heureDemarrageParDefaut;
  const sleep = deps.sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));

  const say = (s) => stdout(`${s}\n`);
  const err = (s) => stderr(`${s}\n`);
  const git = gitRunner(cwd, { spawnSync: spawn });
  const relayer = relayeur(stdout, stderr);
  const gitPath = (nom) => {
    const r = git('rev-parse', '--git-path', nom);
    return r.status === 0 && r.stdout.trim() ? path.resolve(cwd, r.stdout.trim()) : null;
  };

  // --- 0. Usage -------------------------------------------------------------
  // SKILL-286 (D1) : `--a-blanc` est le SEUL argument admis, seul. Tout autre
  // argument, ou `--a-blanc` répété ou accompagné, sort en 2 sans rien lancer.
  const aBlanc = argv.length === 1 && argv[0] === DRAPEAU_A_BLANC;
  if (argv.length > 0 && !aBlanc) {
    err(`✗ flow/deploy.mjs n'accepte que ${DRAPEAU_A_BLANC} (reçu : ${argv.join(' ')}).`);
    return USAGE;
  }

  // --- 1. Branche main --------------------------------------------------------
  const br = git('rev-parse', '--abbrev-ref', 'HEAD');
  if (br.status !== 0) {
    err(`✗ hors dépôt git (git rev-parse en échec) : ${br.stderr.trim()}`);
    return USAGE;
  }
  const branche = br.stdout.trim();
  if (branche !== 'main') {
    err(`✗ /deploy ne se lance que depuis main (branche courante : ${branche}).`);
    return USAGE;
  }
  const markerPath = gitPath(MARKER_NAME);
  // SKILL-286 (D6) : à blanc, le marqueur n'est NI écrit NI supprimé, sur
  // aucune sortie — sorties précoces comprises (config invalide, `aBlanc`
  // absente, script absent) : ce run ne valide rien.
  const supprimerMarqueur = () => {
    if (aBlanc) return;
    if (markerPath && fsx.existsSync(markerPath)) fsx.rmSync(markerPath, { force: true });
  };

  // --- 2. Config du checkout ----------------------------------------------------
  // En mode snapshot, seule la clé `snapshot` (qui décide du mode, et porte
  // `copy`) est prise ici : la liste `deploy` et les scripts sont ceux de X.
  //
  // Le marqueur d'un run précédent est supprimé au départ — SAUF en mode
  // snapshot (finding 6 de la gate de SKILL-196) : son emplacement est unique
  // (nom fixé par le hook pre-push du projet), et des runs snapshot peuvent se
  // chevaucher ; supprimé ici, ce serait peut-être celui d'un run concurrent
  // entre son écriture et son push. Un run snapshot le réécrit juste avant son
  // propre push, et ne supprime sur refus que le sien.
  let cfg;
  try {
    cfg = readFlowConfig(cwd);
  } catch (e) {
    supprimerMarqueur();
    if (e instanceof FlowConfigError) {
      err(`✗ config invalide — ${e.message} — rien n'est joué.`);
      return USAGE;
    }
    throw e;
  }
  if (!(cfg.present && cfg.snapshot)) supprimerMarqueur();
  if (!cfg.present || cfg.deploy === null) {
    say(
      cfg.present
        ? '[flow] .claude/flow.json sans clé `deploy` — pas de séquence deploy, délégation déclinée.'
        : '[flow] .claude/flow.json absent — pas de séquence deploy, délégation déclinée.'
    );
    return DECLINE;
  }

  const ctx = {
    spawn,
    fsx,
    cwd,
    platform,
    tmpdir,
    now,
    execPath,
    backlogTool,
    pushTool,
    stdout,
    stderr,
    say,
    err,
    git,
    relayer,
    gitPath,
    markerPath,
    suffix,
    resolue,
    pid,
    pidVivant,
    heureDemarrage,
    sleep,
  };
  if (aBlanc) return cfg.snapshot === null ? aBlancLive(cfg, ctx) : aBlancSnapshot(cfg.snapshot, ctx);
  return cfg.snapshot === null ? deployLive(cfg.deploy, ctx) : deploySnapshot(cfg.snapshot, ctx);
}

// ---------------------------------------------------------------------------
// Verrou de `main` de bout en bout (SKILL-280, specs/skill-280.md D1 à D4)
// ---------------------------------------------------------------------------

// Joue `corps()` sous le verrou `<git-common-dir>/flow-send.lock` du dépôt de
// `cwd`, pris sous la branche `BRANCHE_DEPLOY`, sans bail (ce processus vit
// pendant toute la tenue), relâché dans un `finally` — sortie, échec et
// exception compris. L'attente est celle de `prendreVerrou` : sans borne
// derrière un détenteur vivant, avec la réservation qui fait passer le deploy
// devant les preneurs ordinaires ; contenu illisible au-delà de
// `VERROU_ATTENTE_MAX_MS` → exit 12 sans rien jouer (`prendreVerrou` a déjà
// retiré la réservation de ce deploy, s'il en avait posé une ; le message
// nomme le fichier qui bloquait, verrou ou réservation d'un autre deploy).
// Une erreur de `prendreVerrou` (répertoire git illisible) est levée : sans
// verrou, rien n'est joué.
//
// Finding 4 de la gate : la garde « branche main » de l'étape 1 précède une
// attente désormais sans borne, pendant laquelle une session voisine peut
// changer la branche du checkout principal ; elle est donc RELUE une fois le
// verrou tenu, avant tout relevé — sans quoi une autre branche serait
// vérifiée puis poussée sur main.
async function sousVerrou(c, corps) {
  const { git, cwd, fsx, now, sleep, pid, pidVivant, heureDemarrage, say, err } = c;
  // L'emplacement : la seule résolution du protocole, celle de `verrou.mjs`
  // (SKILL-230, finding 4 de la gate) — le fichier que visent `send.mjs` et
  // `verrou-cli.mjs`.
  const { fichier, gcd } = fichierVerrou(cwd, git);
  if (fichier === null) {
    err(
      `✗ verrou de main non relevé (git rev-parse --git-common-dir en échec, code ${gcd.status} : ` +
        `${String(gcd.stderr ?? '').trim()}) — rien n'est vérifié ni poussé.`
    );
    return USAGE;
  }
  const v = await prendreVerrou({
    fichier,
    branche: BRANCHE_DEPLOY,
    pid,
    now,
    sleep,
    pidVivant,
    heureDemarrage,
    fs: fsx,
    say,
    quoi: BRANCHE_DEPLOY,
  });
  if (!v.ok) {
    err(
      `✗ verrou de main non obtenu après ${VERROU_ATTENTE_MAX_MS / 60_000} min derrière ` +
        `${decrireBlocage(v)} — rien n'est vérifié ni poussé, et ce deploy ne laisse aucune réservation. ` +
        'Si ce fichier est périmé (créateur tué entre sa création et son écriture), le retirer puis relancer /deploy.'
    );
    return VERROU;
  }
  try {
    const br = git('rev-parse', '--abbrev-ref', 'HEAD');
    const branche = br.status === 0 ? br.stdout.trim() : null;
    if (branche !== 'main') {
      err(
        `✗ le checkout principal n'est plus sur main une fois le verrou obtenu (branche courante : ${branche ?? '?'}` +
          `${br.status === 0 ? '' : `, git rev-parse en échec : ${String(br.stderr ?? '').trim()}`}) — rien n'est vérifié ni poussé.`
      );
      return USAGE;
    }
    return await corps();
  } finally {
    libererVerrou({ fichier, contenu: v.contenu, fs: fsx });
  }
}

// ---------------------------------------------------------------------------
// Mode checkout live (historique, SKILL-183)
// ---------------------------------------------------------------------------

// Contrôle des scripts npm de la séquence, en checkout live : `null`, ou le
// code de sortie (2), refus dit. UN SEUL chemin pour le mode normal et le mode
// à blanc (finding 3 de la gate de SKILL-286) : un contrôle durci ici l'est
// dans les deux, et un run à blanc ne déclare jamais vert un checkout que le
// deploy réel refuse d'emblée.
function controleScriptsLive(steps, c) {
  const { cwd, err } = c;
  try {
    const absents = checkScripts(steps, cwd);
    if (absents.length > 0) {
      err(`✗ script(s) npm absent(s) de package.json : ${absents.join(', ')} — rien n'est joué.`);
      return USAGE;
    }
    return null;
  } catch (e) {
    if (e instanceof FlowConfigError) {
      err(`✗ config invalide — ${e.message} — rien n'est joué.`);
      return USAGE;
    }
    throw e;
  }
}

async function deployLive(steps, c) {
  const { say } = c;

  const refus = controleScriptsLive(steps, c);
  if (refus !== null) return refus;
  annonce(say, steps, 'checkout live');

  // SKILL-280 (D1) : les étapes 3 à 8 sous UNE tenue du verrou de `main`, prise
  // avant tout relevé, relâchée dans un `finally`.
  return sousVerrou(c, () => sequenceLive(steps, c));
}

// Les étapes 3 à 8 du mode checkout live, verrou de `main` tenu (`sousVerrou`).
async function sequenceLive(steps, c) {
  const { spawn, fsx, cwd, platform, tmpdir, now, execPath, backlogTool, pushTool, stdout, stderr, say, err, git, relayer, gitPath, markerPath } = c;

  // --- 3. Vérifications ---------------------------------------------------------
  const head0 = git('rev-parse', 'HEAD');
  if (head0.status !== 0 || !head0.stdout.trim()) {
    err(`✗ git rev-parse HEAD en échec : ${head0.stderr.trim()}`);
    return USAGE;
  }
  const validated = head0.stdout.trim();
  // Un `git status` en échec ne prouve pas un arbre propre : relevé `null`, et
  // le marqueur sera refusé comme pour un arbre sale. Le relevé (dont
  // `--untracked-files=normal` forcé) est `releveStatut`, et la comparaison
  // d'après `releveApres` (`proc.mjs`), partagés avec le mode snapshot et
  // `verify.mjs` — une correction vaut pour tous. Seule la POLITIQUE diffère
  // ici : une faute de statut refuse le marqueur, pas le push.
  const status0 = releveStatut(git);

  // `runSteps` imprime lui-même ▶/✓ (stdout) et les lignes d'échec (stderr).
  // SKILL-279 (§ Portée 5) : rejeu ciblé des fichiers rouges hors du diff
  // contre `origin/main` — ce que ce run va pousser.
  const verif = runSteps(steps, {
    cwd,
    deps: { spawnSync: spawn, fs: fsx, platform, tmpdir, now, out: stdout, err: stderr },
    prefix: 'flow-deploy-',
    rejeu: { base: 'origin/main', outil: 'deploy' },
  });
  if (!verif.ok) return ROUGE;

  const apres = releveApres(git, { head: validated, statut: status0 });
  if (apres.faute === 'head') {
    err(`✗ HEAD déplacé pendant les vérifications (${validated} → ${apres.head || '?'}) — rien n'est poussé.`);
    return HEAD_DEPLACE;
  }
  let markerAllowed = true;
  if (status0 === null || apres.faute === 'statut-null') {
    markerAllowed = false;
    say("⚠ git status en échec — marqueur non écrit : la propreté de l'arbre vérifié n'est pas établie.");
  } else if (status0 !== '') {
    markerAllowed = false;
    say(
      "⚠ Arbre de travail non propre au départ — marqueur non écrit : ce qui a été vérifié n'est pas le contenu du SHA."
    );
  } else if (apres.faute === 'statut-change') {
    markerAllowed = false;
    say(
      "⚠ Arbre de travail modifié par les vérifications — marqueur non écrit : ce qui a été vérifié n'est pas le contenu du SHA."
    );
  }

  // --- 4. Ship (contrat de l'Étape 4.0 de deploy.md — ne bloque jamais) ---------
  // --- 5. pull --rebase ---------------------------------------------------------
  // Dans la tenue du verrou de `main` prise avant l'étape 3 (SKILL-280, D1) :
  // aucune seconde prise.
  runBacklogHook('ship', { cwd, deps: { spawnSync: spawn, fs: fsx, execPath, backlogTool, stdout, stderr } });
  const pull = git('pull', '--rebase', 'origin', 'main');
  relayer(pull);
  if (pull.status !== 0) {
    const enCours = ['rebase-merge', 'rebase-apply'].some((p) => {
      const gp = gitPath(p);
      return gp !== null && fsx.existsSync(gp);
    });
    err(`✗ git pull --rebase origin main en échec (code ${pull.status}) — rien n'est poussé.`);
    if (enCours) {
      err('  Un rebase est en cours : le résoudre puis `git rebase --continue`, ou l’annuler par `git rebase --abort`. Le script n’annule rien.');
    }
    return PULL;
  }

  // --- 6. Marqueur ----------------------------------------------------------------
  if (markerAllowed && markerPath) {
    const pushed = git('rev-parse', 'HEAD').stdout.trim();
    writeMarker(markerPath, { validated, pushed, steps }, { fs: fsx });
    say(`[flow] SHA validé ${validated} noté dans ${markerPath}.`);
  }

  // --- 7. push ------------------------------------------------------------------
  const push = git('push', 'origin', 'HEAD:main');
  relayer(push);
  if (push.status !== 0) {
    if (markerPath) fsx.rmSync(markerPath, { force: true });
    err(`✗ git push origin HEAD:main refusé (code ${push.status}) — marqueur supprimé.`);
    return PUSH;
  }

  // --- 8. Mesures (best-effort, n'altère jamais le code de sortie) ----------------
  pousserMesures({ cwd, deps: { spawnSync: spawn, fs: fsx, execPath, pushTool, stdout, stderr } });

  say('✓ Poussé sur main.');
  return OK;
}

// ---------------------------------------------------------------------------
// Mode snapshot (SKILL-196, specs/skill-196.md § Portée 4)
// ---------------------------------------------------------------------------

// Les worktrees `flow-deploy-*` que `git worktree list` connaît déjà : le reste
// d'un run interrompu (kill, que le `finally` ne couvre pas).
//
// SKILL-283 : tous sont retirés, sans jugement de PID. Prémisse : l'étape 3
// (`jouerDansSnapshot`) tourne SOUS le verrou de `main` (SKILL-280,
// `sousVerrou`), et tout snapshot est créé sous ce même verrou. Quand l'étape 3
// s'exécute, aucun autre deploy ne tourne : aucun reste ne lui appartient, donc
// aucun n'est « un run en cours ». C'est ce qui rend le retrait sans jugement
// sûr ; un jugement par PID (SKILL-281) ne faisait plus que laisser passer les
// PID réattribués par l'OS à un processus étranger.
//
// SKILL-286 : un run à blanc crée son snapshot SANS ce verrou, sous un autre
// préfixe (`A_BLANC_PREFIX`) que ce filtre ne voit pas — la prémisse ci-dessus
// reste vraie pour les seuls `flow-deploy-*`.
function snapshotsPresents(git) {
  return (worktreesEnregistres(git) ?? []).filter((p) => dernierSegment(p).startsWith(SNAPSHOT_PREFIX));
}

// Les chemins que `git worktree list --porcelain` connaît (en `/` sous Windows),
// ou `null` si la liste n'a pas pu être relevée.
function worktreesEnregistres(git) {
  const r = git('worktree', 'list', '--porcelain');
  if (r.status !== 0) return null;
  return r.stdout
    .split(/\r?\n/)
    .filter((l) => l.startsWith('worktree '))
    .map((l) => l.slice('worktree '.length));
}

function dernierSegment(p) {
  return p.split(/[\\/]/).filter(Boolean).pop() ?? '';
}

// Le snapshot de CE run est-il enregistré par git ? Comparé par son dernier
// segment, unique (SHA, horodatage, PID), pour ne dépendre ni des séparateurs
// ni de la casse d'un chemin Windows ; `null` si la liste n'est pas relevée.
function snapshotEnregistre(git, nom) {
  const liste = worktreesEnregistres(git);
  return liste === null ? null : liste.some((p) => dernierSegment(p) === nom);
}

// Le retrait du snapshot (§ Portée 4.15). Un échec ne change pas le code de
// sortie ; l'avertissement nomme le chemin et la commande à rejouer — qui
// dépend de ce que le retrait raté a laissé (finding 1 de la gate) : un fichier
// verrouillé (Windows, serveur e2e survivant) fait retirer à git les
// métadonnées en laissant le dossier, et `git worktree remove` y répond alors
// « is not a working tree ».
//
// SKILL-198 (specs/skill-198.md) : `git worktree remove --force` TRAVERSE une
// jonction Windows (ou un lien de dossier) et vide sa cible — `next build` en
// crée sous `.next/node_modules/`, vers le `node_modules` du checkout principal.
// Les liens du snapshot sont donc retirés d'abord, eux-mêmes, sans jamais suivre
// leur cible ; un lien qui résiste interdit le `remove`.
function retirerSnapshot(snap, nom, c) {
  const { fsx, say, git, relayer, platform } = c;
  const restes = retirerLiens(snap, fsx);
  if (restes.length > 0) {
    // SKILL-218 : pas `cmd /c rmdir` — sous Git Bash (shell de /deploy), MSYS convertit `/c`
    // en chemin et `cmd` ne retire rien ; `node` ne dépend d'aucun shell.
    const rejouer = restes.map((l) =>
      platform === 'win32' ? `node -e "require('fs').rmdirSync(process.argv[1])" "${l}"` : `rm "${l}"`
    );
    say(
      `⚠ snapshot non retiré : ${snap} — lien(s) non retiré(s), git worktree remove le traverserait et viderait sa cible : ${restes.join(', ')} ; ` +
        `à rejouer depuis le checkout principal, le lien seul, sans sa cible : ${rejouer.join(' ; ')} ` +
        `puis git worktree remove --force "${snap}"`
    );
    return;
  }
  const rm = git('worktree', 'remove', '--force', snap);
  if (rm.status === 0) return;
  relayer(rm);
  const connu = snapshotEnregistre(git, nom);
  const surDisque = fsx.existsSync(snap);
  const tete = `⚠ snapshot non retiré : ${snap} —`;
  if (connu === null) {
    say(
      `${tete} liste des worktrees non relevée ; à rejouer depuis le checkout principal : git worktree remove --force "${snap}" ; ` +
        `s'il répond « is not a working tree », git ne le connaît plus : supprimer le dossier une fois le verrou relâché, rm -rf "${snap}"`
    );
  } else if (connu && surDisque) {
    say(`${tete} à rejouer depuis le checkout principal : git worktree remove --force "${snap}"`);
  } else if (connu) {
    say(`${tete} dossier absent, enregistrement resté ; à rejouer depuis le checkout principal : git worktree prune`);
  } else if (surDisque) {
    say(
      `${tete} git ne le connaît plus (métadonnées retirées), mais le dossier est resté (fichier verrouillé ?) ; ` +
        `git worktree remove n'y peut plus rien : supprimer le dossier une fois le verrou relâché, rm -rf "${snap}"`
    );
  } else {
    say(`⚠ git worktree remove en échec sur ${snap}, mais ni le dossier ni l'enregistrement ne restent — rien à rejouer.`);
  }
}

// Retire, dans `racine`, chaque lien (lien symbolique ou jonction Windows) SANS
// jamais suivre sa cible : chaque entrée est relevée par `lstat`, un lien est
// retiré lui-même (`unlinkSync`, puis `rmdirSync` non récursif si celui-ci lève)
// et jamais descendu, un dossier ordinaire est parcouru, le reste ignoré. Rend
// les liens qui ont résisté aux deux appels. Une racine absente n'est pas une
// erreur : rien à parcourir. Passe par `fsx`, jamais par `fs` importé.
function retirerLiens(racine, fsx) {
  const restes = [];
  const pile = [racine];
  while (pile.length > 0) {
    const p = pile.pop();
    let st;
    try {
      st = fsx.lstatSync(p);
    } catch {
      continue;
    }
    if (st.isSymbolicLink()) {
      try {
        fsx.unlinkSync(p);
      } catch {
        try {
          fsx.rmdirSync(p);
        } catch {
          restes.push(p);
        }
      }
    } else if (st.isDirectory()) {
      let noms;
      try {
        noms = fsx.readdirSync(p);
      } catch {
        continue;
      }
      for (const n of noms) pile.push(path.join(p, n));
    }
  }
  return restes;
}

// Identité octet pour octet de deux fichiers ; deux absents comptent comme
// identiques, un seul absent ou un fichier illisible comme différents.
function memesOctets(a, b, fsx) {
  const lire = (f) => {
    try {
      return fsx.readFileSync(f);
    } catch (e) {
      return e?.code === 'ENOENT' ? null : undefined;
    }
  };
  const ba = lire(a);
  const bb = lire(b);
  if (ba === undefined || bb === undefined) return false;
  if (ba === null || bb === null) return ba === bb;
  return Buffer.compare(ba, bb) === 0;
}

function presentSansSuivre(f, fsx) {
  try {
    fsx.lstatSync(f);
    return true;
  } catch {
    return false;
  }
}

async function deploySnapshot(snapCfg, c) {
  // SKILL-280 (D1) : le verrou de `main` est pris AVANT le relevé de X — une
  // attente ne fait jamais pousser un X périmé — et relâché après le ship et le
  // retrait du snapshot (`finally` de `jouerDansSnapshot`, intérieur à celui
  // de `sousVerrou`).
  return sousVerrou(c, () => jouerDansSnapshot(snapCfg, c));
}

async function jouerDansSnapshot(snapCfg, c) {
  const { say, err, git, suffix } = c;

  // --- 2. X : le SHA figé -----------------------------------------------------
  // L'état de l'arbre live n'est PAS un critère : c'est le contenu de X qu'on
  // valide, dans un worktree à lui.
  const x = releveHead(git);
  if (x === null) {
    err("✗ git rev-parse HEAD en échec — X n'est pas relevé, rien n'est joué.");
    return USAGE;
  }

  // --- 3. Restes d'un run précédent -----------------------------------------------
  // SKILL-283 : tout reste est retiré, liens d'abord (`retirerSnapshot`,
  // SKILL-198), sans jugement de PID — cette étape tourne sous le verrou de
  // `main` (SKILL-280), aucun autre deploy ne tourne (cf. `snapshotsPresents`).
  // `git worktree remove` à la main sur un tel reste traverse la jonction de
  // `.next/node_modules` et vide le `node_modules` partagé (SKILL-281). Seul un
  // lien qui résiste laisse le reste en place : `retirerSnapshot` le dit, avec le
  // retrait sûr.
  for (const chemin of snapshotsPresents(git)) {
    say(`[flow] reste d'un run précédent, retrait : ${chemin}`);
    retirerSnapshot(chemin, dernierSegment(chemin), c);
  }

  // --- 4. et 5. Chemin du snapshot, ignoré par git ; worktree détaché sur X --------
  const nom = `${SNAPSHOT_PREFIX}${x.slice(0, 12)}-${suffix()}`;
  const cree = creerSnapshot(nom, x, c);
  if (cree.code !== undefined) return cree.code;
  const { snap } = cree;

  // --- 6. À partir d'ici, toute sortie retire le snapshot (exception comprise) ----
  // `await` DANS le `try` : sans lui, le `finally` retirerait le snapshot avant
  // que `jouerSnapshot` (asynchrone) ait fini.
  try {
    return await jouerSnapshot(x, snap, snapCfg, c);
  } finally {
    retirerSnapshot(snap, nom, c);
  }
}

// Étapes 4 et 5 du mode snapshot, partagées avec le mode à blanc (SKILL-286) :
// le chemin `.claude/worktrees/<nom>` doit être ignoré par git, puis le
// worktree détaché sur `x` est créé. Rend `{ snap }`, ou `{ code }` (2) quand
// rien n'est à jouer — le snapshot déjà retiré s'il a été enregistré malgré
// l'échec.
function creerSnapshot(nom, x, c) {
  const { cwd, say, err, git, relayer } = c;
  const rel = `.claude/worktrees/${nom}`;
  const snap = path.join(cwd, '.claude', 'worktrees', nom);
  const ign = git('check-ignore', '-q', rel);
  if (ign.status !== 0) {
    relayer(ign);
    err(`✗ ${rel} n'est pas ignoré par git (ajouter .claude/worktrees/ au .gitignore) — rien n'est créé.`);
    return { code: USAGE };
  }

  const add = git('worktree', 'add', '--detach', snap, x);
  relayer(add);
  if (add.status !== 0) {
    err(`✗ git worktree add --detach en échec (code ${add.status}) — rien n'est joué.`);
    // Un hook `post-checkout` en échec fait sortir `worktree add` en non-zéro
    // APRÈS la création et l'enregistrement du worktree (finding 3 de la gate,
    // constaté sous git 2.53.0.windows.2) : s'il est enregistré, il est à ce
    // run, et se retire comme tout snapshot. Un chemin que git n'a pas
    // enregistré n'est jamais touché.
    if (snapshotEnregistre(git, nom) === true) {
      say(`[flow] le snapshot a pourtant été créé et enregistré (hook post-checkout en échec ?) — retrait : ${snap}`);
      retirerSnapshot(snap, nom, c);
    }
    return { code: USAGE };
  }
  return { snap };
}

// Étape 7 du mode snapshot — la configuration de X, lue dans le snapshot,
// jamais dans le live : `flow.json` présent avec `deploy` et `snapshot`, scripts
// de toute la séquence déclarée présents. Rend `{ cfgX, pkg }`, ou `{ code }`
// (2), refus dit. UN SEUL chemin pour le mode normal et le mode à blanc
// (finding 3 de la gate de SKILL-286) : un contrôle durci ici l'est dans les
// deux, et un run à blanc ne déclare jamais vert un X que le deploy réel refuse
// d'emblée.
function configDeX(x, snap, c) {
  const { err } = c;
  try {
    const cfgX = readFlowConfig(snap);
    const manque = !cfgX.present
      ? '.claude/flow.json absent'
      : cfgX.deploy === null
        ? '.claude/flow.json sans clé `deploy`'
        : cfgX.snapshot === null
          ? '.claude/flow.json sans clé `snapshot`'
          : null;
    if (manque !== null) {
      err(`✗ X (${x}) : ${manque} — la séquence se lit dans X ; rien n'est joué.`);
      return { code: USAGE };
    }
    const pkg = readPackageJson(snap);
    const absents = checkScripts(cfgX.deploy, snap, pkg);
    if (absents.length > 0) {
      err(`✗ X (${x}) : script(s) npm absent(s) de package.json : ${absents.join(', ')} — rien n'est joué.`);
      return { code: USAGE };
    }
    return { cfgX, pkg };
  } catch (e) {
    if (e instanceof FlowConfigError) {
      err(`✗ config de X (${x}) invalide — ${e.message} — rien n'est joué.`);
      return { code: USAGE };
    }
    throw e;
  }
}

async function jouerSnapshot(x, snap, snapCfg, c) {
  const { spawn, fsx, platform, tmpdir, now, stdout, stderr, say } = c;
  const gitSnap = gitRunner(snap, { spawnSync: spawn });

  // --- 7. Configuration de X (lue dans le snapshot, jamais dans le live) ---------
  const lu = configDeX(x, snap, c);
  if (lu.code !== undefined) return lu.code;
  const steps = lu.cfgX.deploy;
  const { pkg } = lu;
  annonce(say, steps, `snapshot de ${x}`);

  // --- 8. à 10. Copie, environnement, relevés d'avant -------------------------------
  const prep = preparerSnapshot(x, snap, snapCfg, pkg, gitSnap, c);
  if (prep.code !== undefined) return prep.code;
  const { avant } = prep;

  // --- 11. Étapes de X, dans le snapshot ----------------------------------------------
  // SKILL-279 (§ Portée 5) : rejeu ciblé, diff relevé depuis le snapshot (HEAD = X).
  const verif = runSteps(steps, {
    cwd: snap,
    deps: { spawnSync: spawn, fs: fsx, platform, tmpdir, now, out: stdout, err: stderr },
    prefix: 'flow-deploy-',
    rejeu: { base: 'origin/main', outil: 'deploy' },
  });
  if (!verif.ok) return ROUGE;

  return pousserDepuisSnapshot(x, steps, gitSnap, avant, c);
}

// Étapes 8 à 10 du mode snapshot, partagées avec le mode à blanc (SKILL-286) :
// copie de `snapshot.copy`, environnement, relevés du snapshot avant les
// étapes. Rend `{ avant }`, ou `{ code }` (2, 7, 9) quand rien n'est à jouer.
function preparerSnapshot(x, snap, snapCfg, pkg, gitSnap, c) {
  const { fsx, cwd, say, err, relayer, resolue } = c;

  // --- 8. Copie de `snapshot.copy`, du checkout principal vers le snapshot --------
  for (const entree of snapCfg.copy) {
    // Ignorée DANS le snapshot : copier un fichier suivi remplacerait le contenu de X.
    const ci = gitSnap('check-ignore', '-q', entree);
    if (ci.status !== 0) {
      relayer(ci);
      err(`✗ snapshot.copy : « ${entree} » n'est pas ignoré par git dans X — le copier remplacerait le contenu de X ; rien n'est joué.`);
      return { code: USAGE };
    }
    const src = path.join(cwd, entree);
    let st = null;
    try {
      st = fsx.statSync(src);
    } catch {
      st = null;
    }
    if (st === null || !st.isFile()) {
      err(`✗ snapshot.copy : « ${entree} » ${st === null ? 'absent du checkout principal' : "n'est pas un fichier"} — rien n'est joué.`);
      return { code: USAGE };
    }
    const dst = path.join(snap, entree);
    // Déjà présente (fournie par le hook post-checkout du projet, par exemple
    // en lien physique vers la source, qu'une copie tronquerait) : sautée.
    if (presentSansSuivre(dst, fsx)) {
      say(`[flow] snapshot.copy : ${entree} déjà présent dans le snapshot — non écrasé.`);
      continue;
    }
    fsx.mkdirSync(path.dirname(dst), { recursive: true });
    fsx.copyFileSync(src, dst);
    say(`[flow] snapshot.copy : ${entree} copié dans le snapshot.`);
  }

  // --- 9. Environnement (rien n'est installé) ---------------------------------------
  const dep = premiereDependance(pkg);
  if (dep !== null && !resolue(dep, snap)) {
    err(`✗ environnement du snapshot : la dépendance « ${dep} » ne se résout pas depuis ${snap} — rien n'est joué. Ce script n'installe rien.`);
    return { code: ENVIRONNEMENT };
  }
  // Heuristique déclarée : elle peut donner un 9 à tort (lockfile live en avance
  // sur X), jamais une sortie dangereuse, et ne prouve pas qu'un `npm install` a
  // tourné.
  if (!memesOctets(path.join(cwd, 'package-lock.json'), path.join(snap, 'package-lock.json'), fsx)) {
    err(
      "✗ environnement du snapshot : package-lock.json de X différent de celui du checkout principal — les dépendances installées " +
        "ne sont peut-être pas celles de X (heuristique : un lockfile live en avance sur X donne aussi ce code) ; rien n'est joué. Ce script n'installe rien."
    );
    return { code: ENVIRONNEMENT };
  }

  // --- 10. Relevés du snapshot avant les étapes -------------------------------------
  // Relevés ET règle de `proc.mjs` (`releveAvant` / `releveApres`), partagés
  // avec `verify.mjs` et le mode historique : seule la traduction en code 7 est
  // ici. HEAD comparé à X avant même la règle : un HEAD non relevé n'est pas X.
  const avant = releveAvant(gitSnap);
  if (avant.head !== x) {
    err(`✗ snapshot non conforme à X : HEAD du snapshot ${avant.head ?? '(non relevé)'} ≠ X (${x}) avant les étapes — rien n'est joué.`);
    return { code: NON_CONFORME };
  }
  if (avant.faute === 'statut-null') {
    err("✗ snapshot non conforme à X : statut du snapshot non relevé (git status en échec) avant les étapes — rien n'est joué.");
    return { code: NON_CONFORME };
  }
  if (avant.faute === 'statut-sale') {
    err("✗ snapshot non conforme à X : statut du snapshot non vide avant les étapes — rien n'est joué :");
    err(avant.statut.replace(/\s+$/, ''));
    return { code: NON_CONFORME };
  }
  return { avant };
}

// Étapes 12 à 14 du mode snapshot (jamais à blanc) : relevés d'après, remote,
// marqueur, push de X, ship borné, mesures.
async function pousserDepuisSnapshot(x, steps, gitSnap, avant, c) {
  const { spawn, fsx, cwd, execPath, pushTool, stdout, stderr, say, err, git, relayer, markerPath } = c;

  // --- 12. Relevés après : ce qui a été validé est toujours X ---------------------------
  const apres = releveApres(gitSnap, avant);
  if (apres.faute === 'head') {
    err(`✗ snapshot non conforme à X : HEAD du snapshot déplacé pendant les étapes (${x} → ${apres.head ?? '(non relevé)'}) — rien n'est poussé.`);
    return NON_CONFORME;
  }
  if (apres.faute === 'statut-null') {
    err("✗ snapshot non conforme à X : statut du snapshot non relevé après les étapes (git status en échec) — rien n'est poussé.");
    return NON_CONFORME;
  }
  if (apres.faute === 'statut-change') {
    err("✗ snapshot non conforme à X : statut du snapshot modifié par les étapes — rien n'est poussé :");
    err(apres.statut.replace(/\s+$/, ''));
    return NON_CONFORME;
  }

  // --- 13. Remote : origin/main doit être un ancêtre de X (pas de pull --rebase) --------
  const fetch = git('fetch', 'origin', 'main');
  relayer(fetch);
  if (fetch.status !== 0) {
    err(`✗ git fetch origin main en échec (code ${fetch.status}) — l'ascendance de origin/main n'est pas établie ; rien n'est poussé.`);
    return PULL;
  }
  const anc = git('merge-base', '--is-ancestor', 'origin/main', x);
  if (anc.status !== 0) {
    relayer(anc);
    err(
      anc.status === 1
        ? `✗ origin/main a divergé de X (${x}) : il n'en est pas un ancêtre — le remote est à intégrer d'abord ; rien n'est poussé.`
        : `✗ git merge-base --is-ancestor origin/main ${x} en échec (code ${anc.status}) — rien n'est poussé.`
    );
    return PULL;
  }

  // --- 14. Marqueur, push de X, ship borné, mesures -------------------------------------
  if (markerPath) {
    writeMarker(markerPath, { validated: x, pushed: x, steps }, { fs: fsx });
    say(`[flow] SHA validé ${x} noté dans ${markerPath}.`);
  }
  // Depuis le checkout principal : le hook pre-push d'un projet peut refuser un
  // push depuis un worktree lié.
  const refspec = `${x}:refs/heads/main`;
  const push = git('push', 'origin', refspec);
  relayer(push);
  if (push.status !== 0) {
    // Seulement s'il est encore le nôtre (finding 6 de la gate) : un run
    // concurrent a pu le réécrire entre-temps, et le supprimer ferait refuser
    // son push à lui.
    const supprime = markerPath ? supprimerMarqueurSiLeNotre(markerPath, x, steps, fsx) : false;
    err(
      `✗ git push origin ${refspec} refusé (code ${push.status}) — ` +
        (supprime || !markerPath ? 'marqueur supprimé.' : "marqueur laissé : il n'est plus celui de ce run (réécrit par un autre run ?).")
    );
    return PUSH;
  }

  // APRÈS le push : posé avant, le commit `chore(backlog): ship` serait hors de la
  // lignée de X, et le deploy suivant ne serait plus un fast-forward.
  //
  // Et seulement si le checkout principal est ENCORE sur `main` (finding 5 de
  // la gate) : la garde de branche ne joue qu'au départ, un HEAD qui bouge n'est
  // plus un échec dans ce mode, et le hook committe sur la branche COURANTE —
  // une session voisine qui a fait `git checkout <autre>` y recevrait le
  // commit. La branche est relevée ici, puis RELUE juste avant le hook
  // (SKILL-230, finding 3 de sa gate ; le verrou de `main` est tenu depuis le
  // début du run, SKILL-280) : un `git checkout <autre>` fait entre les deux
  // doit encore sauter le ship. Fenêtre résiduelle : un changement de branche
  // entre la relecture et le commit du hook.
  const brancheCourante = () => {
    const b = git('rev-parse', '--abbrev-ref', 'HEAD');
    return b.status === 0 ? b.stdout.trim() : '';
  };
  const horsMain = (br) =>
    say(
      `⚠ ship non posé — le checkout principal n'est plus sur main (branche courante : ${br || '(non relevée)'}) : ` +
        "le commit chore(backlog): ship y atterrirait. Les tickets restent merged ; un prochain /deploy depuis main les passera."
    );
  const brNom = brancheCourante();
  let surMain = brNom === 'main';
  if (surMain) {
    await shipBorne(x, c, () => {
      const br = brancheCourante();
      if (br === 'main') return true;
      surMain = false;
      horsMain(br);
      return false;
    });
  } else {
    horsMain(brNom);
  }

  pousserMesures({ cwd, deps: { spawnSync: spawn, fs: fsx, execPath, pushTool, stdout, stderr } });

  // Les commits de main postérieurs à X : `X..HEAD` ne les compte que si HEAD
  // est encore `main` ; sinon, ce seraient ceux d'une autre branche.
  const n = surMain ? Number.parseInt(git('rev-list', '--count', `${x}..HEAD`).stdout.trim(), 10) : NaN;
  const suite =
    Number.isInteger(n) && n > 0
      ? ` ${n} commit${n > 1 ? 's' : ''} de main postérieur${n > 1 ? 's' : ''} à X — ${n > 1 ? 'ils partiront' : 'il partira'} au deploy suivant.`
      : '';
  say(`✓ Poussé sur main : ${x}.${suite}`);
  return OK;
}

// Supprime le marqueur s'il porte encore ce que CE run a écrit (`validated`,
// `pushed` et `steps`) ; rend `true` s'il a été supprimé ou était déjà absent.
// Illisible : laissé (peut-être l'écriture en cours d'un autre run ; le hook
// pre-push refuse de toute façon un marqueur de forme invalide).
function supprimerMarqueurSiLeNotre(markerPath, x, steps, fsx) {
  let m;
  try {
    m = JSON.parse(fsx.readFileSync(markerPath, 'utf8'));
  } catch (e) {
    return e?.code === 'ENOENT';
  }
  const notre =
    m !== null &&
    typeof m === 'object' &&
    m.validated === x &&
    m.pushed === x &&
    Array.isArray(m.steps) &&
    m.steps.length === steps.length &&
    m.steps.every((s, i) => s === steps[i]);
  if (!notre) return false;
  fsx.rmSync(markerPath, { force: true });
  return true;
}

// Le ship borné à X (BLG-16), derrière la garde de capacité du bundle : un
// bundle antérieur ignorerait `--upto` et ferait un ship EN MASSE, irréversible.
// Bundle absent : silence (tolérance INFRA-11). Ne change jamais le code de sortie.
// SKILL-280 : joué dans la tenue du verrou de `main` prise avant le relevé de
// X — aucune seconde prise. `garde` (facultative) est appelée juste avant le
// hook : `false` → hook sauté (la garde dit pourquoi).
async function shipBorne(x, c, garde = () => true) {
  const { spawn, fsx, cwd, execPath, backlogTool, stdout, stderr, say, err } = c;
  try {
    if (!fsx.existsSync(backlogTool)) return;
    const h = spawn(execPath, [backlogTool, 'help'], { cwd, encoding: 'utf8' });
    const aide = `${h.stdout ?? ''}${h.stderr ?? ''}`;
    if (!aide.includes(SONDE_UPTO)) {
      say('⚠ ship non posé — bundle backlog sans --upto (BLG-16) : npm run backlog:install dans backlog-cli');
      return;
    }
    if (!garde()) return;
    const r = runBacklogHook('ship', {
      cwd,
      args: ['--upto', x],
      deps: { spawnSync: spawn, fs: fsx, execPath, backlogTool, stdout, stderr },
    });
    const confirme = `[backlog:hook] ship : borné à ${x}`;
    if (!r.out.split(/\r?\n/).some((l) => l.trimEnd() === confirme)) {
      say(`⚠ ship : la ligne « ${confirme} » manque dans la sortie du hook — le ship n'est peut-être pas borné à X.`);
    }
  } catch (e) {
    err(`[backlog] ⚠️ ship : ${e.message} — la séquence continue.`);
  }
}

// ---------------------------------------------------------------------------
// Mode à blanc (SKILL-286, specs/skill-286.md)
// ---------------------------------------------------------------------------

// L'option `rejeu` du mode à blanc (D6) : même base que le mode normal, outil
// distinct au journal des rejeux (`JOURNAL_INSTABLES`, `verrou.mjs`).
const REJEU_A_BLANC = Object.freeze({ base: 'origin/main', outil: 'deploy-a-blanc' });

// Les étapes à jouer à blanc : la séquence `deploy` privée de TOUTES les
// occurrences des noms de `aBlanc.sauter` (D3). `aBlanc` absente → 2 (la clé est
// exigée : le script ne peut pas savoir qu'une étape écrit hors du dépôt) ;
// `sauter` qui couvre toute la séquence → 2 (un bilan vert sans rien vérifier
// serait un mensonge). Rend `{ jouees, sauter }` ou `{ code }`.
function planABlanc(cfg, err, ou) {
  if (cfg.aBlanc === null) {
    err(
      `✗ ${ou}/deploy --a-blanc exige la clé \`aBlanc\` dans .claude/flow.json (même { "aBlanc": { "sauter": [] } }) : ` +
        "y déclarer, dans `sauter`, les étapes à effet hors du dépôt (base de production…) qu'un run à blanc ne doit jamais lancer — rien n'est joué."
    );
    return { code: USAGE };
  }
  const sauter = cfg.aBlanc.sauter;
  const jouees = cfg.deploy.filter((n) => !sauter.includes(n));
  if (jouees.length === 0) {
    err(`✗ ${ou}aBlanc.sauter couvre toute la séquence deploy (${cfg.deploy.join(', ')}) — aucune étape à jouer ; rien n'est joué.`);
    return { code: USAGE };
  }
  return { jouees, sauter };
}

// La ligne de tête du mode à blanc (§ Portée 4).
function annonceABlanc(say, jouees, sauter, mode) {
  const sautees = [...new Set(sauter)];
  say(
    `[flow] Séquence deploy à blanc : ${jouees.join(' → ')} (${mode}) — toutes les étapes jouées malgré un rouge ; ` +
      "rien ne sera poussé (ni ship, ni pull, ni fetch, ni push, ni mesures, ni marqueur) ; " +
      `étape(s) sautée(s) : ${sautees.length > 0 ? sautees.join(', ') : 'aucune'} ; ` +
      "verrou de main non pris : rouges possibles sous la charge d'autres sessions. " +
      "Aucune vérification implicite (ni préflight, ni tsc, ni drizzle-kit check, ni npm test, ni E2E hors séquence)."
  );
}

/**
 * SKILL-286 (D7) — les lignes du bilan d'un run à blanc, la SEULE composition
 * du bilan. `declarees` : la séquence `deploy` déclarée, doublons compris ;
 * `sauter` : `aBlanc.sauter` ; `etapes` : les entrées de `runSteps({ continuer:
 * true })`, dans l'ordre des étapes jouées (la séquence privée des sautées) ;
 * `logs(chemin)` : le texte d'un log (une exception ou une non-chaîne → log
 * illisible).
 *
 * Chaque étape à sa position déclarée : verte, verte après rejeu ciblé, rouge
 * (code ou signal, chemin de son log — et du log du rejeu ciblé quand il y en a
 * eu un), ou sautée. Pour une rouge, en plus, lus dans le log du rejeu quand il
 * y en a eu un, sinon dans le log de l'étape : tous les blocs Playwright
 * « N failed » (`blocEchecsPlaywright`) et les fichiers de test vitest rouges
 * (`fichiersRouges`). Les entrées sont prises PAR POSITION, jamais par nom : un
 * nom déclaré deux fois porte deux issues.
 */
export function bilanABlanc({ declarees, sauter, etapes, logs }) {
  const lire = (p) => {
    try {
      const t = typeof logs === 'function' ? logs(p) : undefined;
      return typeof t === 'string' ? t : null;
    } catch {
      return null;
    }
  };
  const lignes = ["[flow] Bilan à blanc — rien n'a été poussé :"];
  let j = 0;
  for (const nom of declarees) {
    if (sauter.includes(nom)) {
      lignes.push(`  ○ ${nom} — sautée (aBlanc.sauter) : jamais lancée à blanc, ses rouges ne paraissent qu'au /deploy réel`);
      continue;
    }
    const e = etapes[j++];
    if (e === undefined) {
      lignes.push(`  ? ${nom} — non jouée`);
      continue;
    }
    if (e.issue === 'vert') {
      lignes.push(`  ✓ ${nom} — verte`);
      continue;
    }
    if (e.issue === 'vert-apres-rejeu') {
      lignes.push(`  ✓ ${nom} — verte après rejeu ciblé`);
      continue;
    }
    const rejeu = e.rejeu !== undefined && e.rejeu !== null;
    lignes.push(
      `  ✗ ${nom} — rouge (${motif(e.code, e.signal)}) — log : ${e.logPath}` + (rejeu ? ` — log du rejeu ciblé : ${e.rejeu.logPath}` : '')
    );
    const source = rejeu ? e.rejeu.logPath : e.logPath;
    const texte = lire(source);
    if (texte === null) {
      lignes.push(`      (log illisible : ${source})`);
      continue;
    }
    const pw = blocEchecsPlaywright(texte);
    if (pw.length > 0) {
      lignes.push(`      Playwright${rejeu ? ' (rejeu ciblé)' : ''} :`);
      for (const l of pw) lignes.push(`      ${l}`);
    }
    const fichiers = fichiersRouges(texte);
    if (fichiers.length > 0) lignes.push(`      fichiers vitest rouges${rejeu ? ' (rejeu ciblé)' : ''} : ${fichiers.join(', ')}`);
  }
  lignes.push(
    "  ⚠ verrou de main non pris : un rouge peut venir de la charge des tests d'autres sessions — le confirmer avant de le corriger."
  );
  lignes.push("  Rien n'a été poussé : un /deploy normal reste nécessaire pour livrer.");
  return lignes;
}

// Joue la séquence à blanc et imprime le bilan ; rend 0 ou 3 (D8).
function jouerEtapesABlanc(plan, declarees, cwdEtapes, c) {
  const { spawn, fsx, platform, tmpdir, now, stdout, stderr, say } = c;
  const verif = runSteps(plan.jouees, {
    cwd: cwdEtapes,
    deps: { spawnSync: spawn, fs: fsx, platform, tmpdir, now, out: stdout, err: stderr },
    prefix: A_BLANC_PREFIX,
    continuer: true,
    rejeu: REJEU_A_BLANC,
  });
  for (const l of bilanABlanc({
    declarees,
    sauter: plan.sauter,
    etapes: verif.etapes,
    logs: (p) => fsx.readFileSync(p, 'utf8'),
  })) {
    say(l);
  }
  return verif.ok ? OK : ROUGE;
}

// Checkout live à blanc : contrôles de config → annonce → étapes SANS verrou →
// bilan → code. Le checkout peut avancer sous les étapes (D5) : le bilan nomme
// le HEAD de départ et, s'il a bougé, celui de fin — un constat, pas un code.
async function aBlancLive(cfg, c) {
  const { cwd, say, err, git } = c;
  // Même contrôle que le deploy réel (`controleScriptsLive`), puis `aBlanc`.
  const refus = controleScriptsLive(cfg.deploy, c);
  if (refus !== null) return refus;
  const plan = planABlanc(cfg, err, '');
  if (plan.code !== undefined) return plan.code;
  annonceABlanc(say, plan.jouees, plan.sauter, 'checkout live');

  const head0 = releveHead(git);
  if (head0 === null) {
    err("✗ git rev-parse HEAD en échec — le HEAD de départ n'est pas relevé ; rien n'est joué.");
    return USAGE;
  }
  const code = jouerEtapesABlanc(plan, cfg.deploy, cwd, c);
  const head1 = releveHead(git);
  say(`  HEAD au départ : ${head0}`);
  if (head1 !== head0) {
    say(
      `  HEAD à la fin : ${head1 ?? '(non relevé)'} — le checkout principal a bougé pendant le run (constat, pas un échec) : ` +
        "les étapes ont pu voir l'un ou l'autre état."
    );
  }
  return code;
}

// Les restes `flow-a-blanc-*` MORTS (D5) : nom `flow-a-blanc-<sha12>-<horodatage>-<pid>`,
// PID mort, ou PID vivant démarré après l'horodatage du nom (PID réattribué) —
// le jugement est `jugerOrphelin` (`verrou.mjs`), le même que pour un verrou,
// marge de SKILL-284 comprise. Un nom illisible, un PID vivant antérieur ou
// d'heure de démarrage inconnue : laissé — peut-être un run à blanc vivant, qui
// ne tient aucun verrou.
const NOM_A_BLANC_RE = /^flow-a-blanc-[0-9a-f]{12}-(\d+)-(\d+)$/;
function restesABlancMorts(c) {
  return (worktreesEnregistres(c.git) ?? []).filter((p) => {
    const m = NOM_A_BLANC_RE.exec(dernierSegment(p));
    if (m === null) return false;
    const contenu = JSON.stringify({ pid: Number(m[2]), ts: Number(m[1]) });
    return jugerOrphelin({ contenu, mtimeMs: null, now: c.now, pidVivant: c.pidVivant, heureDemarrage: c.heureDemarrage }).orphelin;
  });
}

// Snapshot à blanc : SANS `sousVerrou` ; relevé de X ; retrait des restes
// `flow-a-blanc-*` morts ; worktree détaché `flow-a-blanc-<sha12>-<horodatage>-<pid>` ;
// config de X lue dans le snapshot, `aBlanc` contrôlée là, AVANT `snapshot.copy`
// et l'environnement ; puis copie, environnement (9), relevés d'avant (7),
// étapes, bilan — ni relevés d'après, ni remote, ni push, ni ship. Snapshot
// retiré dans un `finally`.
async function aBlancSnapshot(snapCfg, c) {
  const { say, err, git, now, pid } = c;
  const x = releveHead(git);
  if (x === null) {
    err("✗ git rev-parse HEAD en échec — X n'est pas relevé, rien n'est joué.");
    return USAGE;
  }
  for (const chemin of restesABlancMorts(c)) {
    say(`[flow] reste d'un run à blanc mort, retrait : ${chemin}`);
    retirerSnapshot(chemin, dernierSegment(chemin), c);
  }
  const nom = `${A_BLANC_PREFIX}${x.slice(0, 12)}-${now()}-${pid}`;
  const cree = creerSnapshot(nom, x, c);
  if (cree.code !== undefined) return cree.code;
  const { snap } = cree;
  try {
    return await jouerABlancDansSnapshot(x, snap, snapCfg, c);
  } finally {
    retirerSnapshot(snap, nom, c);
  }
}

async function jouerABlancDansSnapshot(x, snap, snapCfg, c) {
  const { spawn, say, err } = c;
  const gitSnap = gitRunner(snap, { spawnSync: spawn });
  // Même contrôle de la config de X que le deploy réel (`configDeX`), puis —
  // même ordre qu'en checkout live — `aBlanc` et `sauter`.
  const lu = configDeX(x, snap, c);
  if (lu.code !== undefined) return lu.code;
  const { cfgX, pkg } = lu;
  const plan = planABlanc(cfgX, err, `X (${x}) : `);
  if (plan.code !== undefined) return plan.code;
  annonceABlanc(say, plan.jouees, plan.sauter, `snapshot de ${x}`);
  const prep = preparerSnapshot(x, snap, snapCfg, pkg, gitSnap, c);
  if (prep.code !== undefined) return prep.code;
  const code = jouerEtapesABlanc(plan, cfgX.deploy, snap, c);
  say(`  X (SHA joué) : ${x}`);
  return code;
}

// Garde d'exécution directe, liens résolus des deux côtés (`proc.mjs`) : sans
// elle, derrière une jonction, le script sortirait en 0 sans rien faire — le
// code que l'Étape 0.2 lit comme « poussé ».
if (estLanceDirectement(import.meta.url)) {
  main()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((e) => {
      // Hors liste fermée par construction : une exception imprévue n'est pas un
      // code du contrat, et /deploy la traite comme tout code non listé (stop).
      process.stderr.write(`✗ flow/deploy.mjs : erreur inattendue : ${e?.stack ?? e}\n`);
      process.exitCode = 1;
    });
}
