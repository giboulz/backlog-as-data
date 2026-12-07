// SKILL-203 — le verrou qui sérialise les `/send` délégués sur un même dépôt
// (specs/skill-203.md, § Décision et § Portée 1). LA SPEC est la source de
// vérité ; ce fichier n'en est qu'une implémentation.
//
// Un fichier `<git-common-dir>/flow-send.lock` (répertoire git commun, partagé
// par tous les worktrees du dépôt), créé par `openSync(…, 'wx')` — création
// exclusive : un seul processus gagne. Il porte une ligne JSON
// `{ "pid", "branche", "ts" }`. L'attente est SANS signal : retente toutes les
// `VERROU_RETENTE_MS` (pas de `fs.watch`, peu fiable sous Windows) ; l'ordre
// d'arrivée n'est pas garanti entre preneurs ordinaires.
//
// SKILL-280 (specs/skill-280.md, D3) — un verrou est ORPHELIN si son PID est
// mort, ou — contenu ILLISIBLE seulement — si son `mtime` a plus de
// `VERROU_PEREMPTION_MS`. Un détenteur lisible, sans bail, dont le PID est
// vivant n'est pas orphelin, quel que soit son âge — sauf PID réattribué
// (SKILL-282, plus bas) (la règle d'âge sur `ts`
// de SKILL-203 est retirée : elle volait le verrou d'un deploy long en plein
// push). Un orphelin est re-lu juste avant d'être retiré, et retiré seulement
// si son contenu n'a pas changé. Limite acceptée (SKILL-203, § Décision) :
// deux attendants qui jugent le même orphelin au même instant peuvent, entre la
// re-lecture et l'`unlink` de l'un, retirer le verrou tout juste pris par
// l'autre — au pire deux `/send` concurrents, que la boucle de 5 tentatives de
// `send.mjs` absorbe.
//
// SKILL-280 (D3) — un preneur attend SANS BORNE tant que le détenteur courant
// (verrou ou réservation) est vivant ; `attenteMaxMs` ne borne plus que
// l'attente ininterrompue derrière un contenu illisible — épuisée, la sortie
// `ok: false` nomme le fichier en cause (`cible`, `decrireBlocage`), verrou ou
// réservation. Pour qu'un détenteur figé ne bloque pas en silence, une ligne
// est réémise toutes les `VERROU_RAPPEL_MS` : elle nomme le processus à
// arrêter — derrière une réservation, le détenteur du VERROU, que le deploy
// attend lui aussi ; elle fait vérifier que ce PID est bien le sien (un PID
// réattribué après un arrêt brutal ne l'est pas) ; un détenteur à bail n'a pas
// de processus à arrêter, son bail le libère.
//
// SKILL-280 (D2, D5) — PRIORITÉ DU DEPLOY. Un preneur dont la branche est
// `BRANCHE_DEPLOY` (`estDeploy`, seul à lire ce libellé) et qui trouve le
// verrou tenu écrit une RÉSERVATION `<verrou>.deploy` (`fichierReservation`,
// `{ pid, ts }`, création exclusive) puis attend. Tant qu'une réservation
// VIVANTE qui n'est pas la sienne existe, aucun preneur ne prend un verrou
// libre. Le deploy retire sa réservation dès qu'il tient le verrou, et sur
// toute sortie de `prendreVerrou` (`finally`). Une réservation orpheline est
// jugée et retirée comme un verrou orphelin, re-lecture comprise. Un second
// deploy qui trouve la réservation prise la retente à chaque tour : il passe
// devant les preneurs ordinaires dès que le premier tient le verrou.
//
// SKILL-282 (specs/skill-282.md, C1 à C4) — un PID VIVANT ne prouve pas que
// le détenteur l'est : un preneur tué sans passer par son `finally` laisse son
// PID, que l'OS peut réattribuer à un processus étranger. Pour un contenu
// lisible SANS bail (verrou ou réservation) dont le PID est vivant, le
// jugement lit l'HEURE DE DÉMARRAGE du processus (`heureDemarrage`) : le
// processus qui a écrit le contenu a démarré avant le `ts` qu'il y a écrit ;
// postérieure au `ts` de plus de `VERROU_IDENTITE_MARGE_MS` (SKILL-284, marge
// contre les corrections d'horloge) → orphelin, motif `pid-reattribue` (même
// retrait que les autres orphelins, re-lecture comprise). Heure inconnue (commande en échec,
// sortie illisible, délai dépassé) → vivant : le régime de D3 ci-dessus
// (attente, ligne de rappel) reste le repli, jamais un vol. La lecture coûte
// un processus (~0,7 s sous Windows) : `prendreVerrou` garde la réponse par
// CONTENU et ne la re-vérifie qu'au plus toutes les `VERROU_IDENTITE_MS` ; un
// nouveau contenu est vérifié aussitôt. Un détenteur à bail reste jugé sur son
// bail (C4) : son PID est celui d'un preneur déjà sorti.
//
// Aucune I/O de processus autre que celles injectées : `fs`, horloge (`now`),
// attente (`sleep`), vivacité (`pidVivant`), heure de démarrage
// (`heureDemarrage`, SKILL-282), sortie (`say`).
//
// SKILL-230 (specs/skill-230.md, § Portée 1) : le verrou sérialise aussi les
// autres écrivains de `main` — commits `start`/`unstart` de `/sdd-run-ticket`,
// commits de maturation, `ship` de `deploy.mjs`. Un preneur qui ne vit pas
// pendant sa tenue (`tools/flow/verrou-cli.mjs`, appelé d'un skill bash : le
// commit de maturation de `/sdd-run-lot`) écrit un BAIL (`bail`, ms) et un
// JETON (`jeton`) : un bail valide remplace le test de PID (le processus
// preneur est déjà mort) par une échéance, plafonnée par
// `VERROU_PEREMPTION_MS` ; le jeton désigne le verrou à relâcher. Sans bail, le
// jugement est celui de SKILL-280 (D3, ci-dessus) : PID mort — ou, depuis
// SKILL-282, vivant mais réattribué — ; la règle d'âge sur `ts` de SKILL-203
// ne vaut plus pour un détenteur lisible.
//
// SKILL-235 : les commits `start`/`unstart` de `/sdd-run-ticket` ne passent
// plus par `verrou-cli.mjs` : `tools/flow/backlog-transition.mjs` prend le
// verrou, TIENT son processus vivant pendant tout son travail (régime de
// SKILL-203 : PID, ni bail ni jeton) et le relâche dans un `finally`.

import path from 'node:path';
import { spawnSync as nodeSpawnSync } from 'node:child_process';

/** Nom du fichier de verrou, sous le répertoire git commun. */
export const VERROU_FICHIER = 'flow-send.lock';

/**
 * L'EMPLACEMENT du verrou du dépôt de `racine` — partie du protocole, donc
 * résolu ICI et nulle part ailleurs (SKILL-230, finding 4 de la gate) : chaque
 * preneur (`send.mjs`, `deploy.mjs`, `verrou-cli.mjs`,
 * `backlog-transition.mjs`) l'appelle, aucun ne recopie la règle — corrigée
 * dans un seul, elle ferait viser deux fichiers (garde :
 * `__tests__/flow-verrou-coherence.test.js`).
 *
 * `git(...args)` : un lanceur git dont le cwd est `racine` (`gitRunner` de
 * `proc.mjs`). `--git-common-dir` est commun à tous les worktrees du dépôt ;
 * git le rend RELATIF (`.git`) depuis le checkout principal : résolu contre
 * `racine`, jamais contre le cwd du processus.
 *
 * Rend `{ fichier, gcd }` : `fichier` vaut `null` quand git échoue ou ne rend
 * rien, et `gcd` (le résultat de git) sert alors au message de l'appelant.
 */
export function fichierVerrou(racine, git) {
  const { dir, gcd } = repertoireCommun(racine, git);
  return { fichier: dir === null ? null : path.join(dir, VERROU_FICHIER), gcd };
}

// La règle partagée par `fichierVerrou` et `cheminsJournal` : le répertoire
// git commun du dépôt de `racine`, résolu contre `racine` ; `dir` vaut `null`
// quand git échoue ou ne rend rien.
function repertoireCommun(racine, git) {
  const gcd = git('rev-parse', '--git-common-dir');
  const commun = gcd.status === 0 ? String(gcd.stdout ?? '').trim() : '';
  return { dir: commun === '' ? null : path.resolve(racine, commun), gcd };
}

/** SKILL-279 — nom du journal des rejeux ciblés, sous le répertoire git commun. */
export const JOURNAL_INSTABLES = 'flow-instables.jsonl';
/** SKILL-279 — nom du dossier des logs copiés de chaque rejeu, sous le répertoire git commun. */
export const DOSSIER_INSTABLES = 'flow-instables';

/**
 * SKILL-279 (specs/skill-279.md, D5) — les chemins du journal des rejeux
 * ciblés de `runSteps` (`steps.mjs`, option `rejeu`) : le fichier
 * `<git-common-dir>/flow-instables.jsonl` et le dossier
 * `<git-common-dir>/flow-instables/` où sont copiés les logs. Répertoire git
 * commun : partagé par tous les worktrees du dépôt, jamais suivi — écrire là
 * ne salit aucun arbre que `/send` ou `/deploy` contrôlent. Résolus ICI et
 * nulle part ailleurs, par la règle de `fichierVerrou` (garde :
 * `__tests__/flow-verrou-coherence.test.js`).
 *
 * Rend `{ fichier, dossier, gcd }` : `fichier` et `dossier` valent `null`
 * quand git échoue ou ne rend rien.
 */
export function cheminsJournal(racine, git) {
  const { dir, gcd } = repertoireCommun(racine, git);
  if (dir === null) return { fichier: null, dossier: null, gcd };
  return { fichier: path.join(dir, JOURNAL_INSTABLES), dossier: path.join(dir, DOSSIER_INSTABLES), gcd };
}
/** Intervalle entre deux tentatives de prise. */
export const VERROU_RETENTE_MS = 5_000;
/**
 * SKILL-280 (D3) — attente maximale derrière un contenu ILLISIBLE, comptée sans
 * interruption depuis qu'il est vu ; épuisée → `{ ok: false }`, d'où le code 12
 * de `send.mjs`, `deploy.mjs`, `verrou-cli.mjs` et `backlog-transition.mjs`.
 * Derrière un détenteur vivant, l'attente n'a pas de borne.
 */
export const VERROU_ATTENTE_MAX_MS = 1_800_000;
/**
 * SKILL-280 (D3) — âge (`mtime`) au-delà duquel un verrou au contenu ILLISIBLE
 * est orphelin (créateur tué entre l'`open` et l'écriture), et plafond du bail
 * d'un détenteur à bail (SKILL-230). Ne s'applique plus à un détenteur lisible
 * sans bail : celui-là n'est orphelin que si son PID est mort, ou vivant mais
 * réattribué (SKILL-282).
 */
export const VERROU_PEREMPTION_MS = 3_600_000;
/** SKILL-280 (D3) — intervalle de réémission de la ligne d'attente. */
export const VERROU_RAPPEL_MS = 600_000;
/**
 * SKILL-282 (C3) — intervalle minimal entre deux lectures de l'heure de
 * démarrage d'un MÊME détenteur (même contenu) pendant une attente.
 */
export const VERROU_IDENTITE_MS = 60_000;
/**
 * SKILL-284 (C1) — marge de tolérance avant de juger un PID réattribué : le
 * processus n'est jugé étranger que s'il a démarré PLUS de cette durée après le
 * `ts` du contenu (démarrage dans la marge, bornes incluses, antérieur ou
 * inconnu → vivant). L'heure de démarrage du processus et le `ts` du verrou sont
 * deux heures murales lues à des moments différents : une correction d'horloge
 * qui les décale ferait passer le VRAI détenteur pour un PID réattribué, et son
 * verrou serait retiré en pleine section critique (deux écrivains sur `main`).
 *
 * Limites écrites (C3) : (a) une correction d'horloge PLUS GRANDE que la marge
 * peut encore faire juger un vivant réattribué — hors Windows (pas en avant),
 * comme sous Windows (recul à la prise du verrou) ; (b) un détenteur mort dans
 * les 5 s qui suivent sa prise, dont le PID est réattribué dans la même
 * fenêtre, est jugé vivant : la file attend, et la ligne de rappel guide le
 * retrait manuel (risque accepté par l'utilisateur le 2026-12-05,
 * specs/skill-284.md, § Challenge, item 1).
 */
export const VERROU_IDENTITE_MARGE_MS = 5_000;
/** SKILL-282 (C2) — délai borné de la commande qui lit l'heure de démarrage. */
const HEURE_DEMARRAGE_DELAI_MS = 5_000;

/** SKILL-280 (D5) — le libellé (`branche`) sous lequel `/deploy` prend le verrou. */
export const BRANCHE_DEPLOY = '/deploy';

/**
 * SKILL-280 (D5) — le SEUL prédicat « ce détenteur est un deploy » : aucun
 * preneur ne compare le libellé lui-même (garde :
 * `__tests__/flow-verrou-coherence.test.js`). `detenteur` : un objet portant
 * `branche`, ou `null` (contenu illisible).
 */
export function estDeploy(detenteur) {
  return detenteur !== null && typeof detenteur === 'object' && detenteur.branche === BRANCHE_DEPLOY;
}

// Le suffixe de la réservation, ajouté au chemin du verrou.
const RESERVATION_SUFFIXE = '.deploy';

/**
 * SKILL-280 (D2) — le chemin de la réservation du deploy, `<verrou>.deploy`,
 * à côté du verrou `fichier` (celui que rend `fichierVerrou`). Partie du
 * protocole, donc résolu ICI et nulle part ailleurs : `prendreVerrou` le
 * dérive lui-même, aucun preneur ne le recompose (garde :
 * `__tests__/flow-verrou-coherence.test.js`).
 */
export function fichierReservation(fichier) {
  return `${fichier}${RESERVATION_SUFFIXE}`;
}

/**
 * `true` si le processus `pid` existe. Signal `0` : test d'existence, sans
 * signal envoyé. `EPERM` → il existe (on n'a pas le droit de le signaler) ;
 * `ESRCH` → mort ; toute autre erreur → `true` (dans le doute, on ne vole pas).
 */
export function pidVivant(pid, kill = process.kill) {
  try {
    kill(pid, 0);
    return true;
  } catch (e) {
    return e?.code !== 'ESRCH';
  }
}

/**
 * SKILL-282 (C2) — l'heure de démarrage du processus `pid`, en millisecondes
 * depuis l'époque, ou `null` quand elle n'est pas lisible.
 *
 * - `win32` : `powershell.exe -NoProfile -NonInteractive -Command
 *   "(Get-CimInstance Win32_Process -Filter 'ProcessId=<pid>').CreationDate.ToUniversalTime().ToString('o')"`,
 *   sortie ISO analysée par `Date.parse` (constat de la maturation : ~0,7 s,
 *   code 0 ; PID inexistant → appel de méthode sur `$null`, code non nul) ;
 * - autres plateformes : `ps -o lstart= -p <pid>` (format local de `ps`),
 *   analysé par `Date.parse`.
 *
 * `pid` doit être un entier strictement positif : il entre dans la commande,
 * et un contenu de verrou est lu d'un fichier — tout autre valeur rend `null`
 * sans rien lancer. Tout échec (code non nul, `error` posé — délai de
 * `HEURE_DEMARRAGE_DELAI_MS` dépassé compris —, sortie vide ou non
 * analysable, exception du lanceur) rend `null` : l'appelant retombe alors
 * sur le régime de SKILL-280 (D3), jamais sur un vol.
 *
 * Injectables (`{ spawnSync, platform }`) : le lanceur de processus et la
 * plateforme, pour juger sans processus réel.
 */
export function heureDemarrage(pid, { spawnSync = nodeSpawnSync, platform = process.platform } = {}) {
  if (!Number.isInteger(pid) || pid <= 0) return null;
  const [cmd, args] =
    platform === 'win32'
      ? [
          'powershell.exe',
          [
            '-NoProfile',
            '-NonInteractive',
            '-Command',
            `(Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}').CreationDate.ToUniversalTime().ToString('o')`,
          ],
        ]
      : ['ps', ['-o', 'lstart=', '-p', String(pid)]];
  let r;
  try {
    r = spawnSync(cmd, args, { encoding: 'utf8', timeout: HEURE_DEMARRAGE_DELAI_MS, windowsHide: true });
  } catch {
    return null;
  }
  if (!r || r.error || r.status !== 0) return null;
  const sortie = String(r.stdout ?? '').trim().replace(/\s+/g, ' ');
  if (sortie === '') return null;
  const ms = Date.parse(sortie);
  return Number.isFinite(ms) ? ms : null;
}

/** Le détenteur lu dans `contenu` — `{ pid, branche, ts }` — ou `null` s'il n'est pas un JSON portant `pid` et `ts`. */
function lireDetenteur(contenu) {
  if (typeof contenu !== 'string') return null;
  let o;
  try {
    o = JSON.parse(contenu);
  } catch {
    return null;
  }
  if (o === null || typeof o !== 'object') return null;
  if (!Number.isInteger(o.pid) || o.pid <= 0 || !Number.isFinite(o.ts)) return null;
  return o;
}

/** L'âge d'un verrou : sur `ts` si son contenu est lisible, sinon sur `mtimeMs` ; `null` si ni l'un ni l'autre. */
function ageDe(detenteur, mtimeMs, t) {
  if (detenteur !== null) return t - detenteur.ts;
  return Number.isFinite(mtimeMs) ? t - mtimeMs : null;
}

/** `true` si `bail` est un bail valide : entier strictement positif (ms). */
const bailValide = (bail) => Number.isInteger(bail) && bail > 0;

/**
 * `{ orphelin, motif: 'pid-mort' | 'pid-reattribue' | 'age' | 'bail' | null, detenteur }`. `now` :
 * l'instant du jugement (nombre), ou une horloge (fonction). Un contenu
 * illisible n'est jugé que sur son âge (`mtimeMs`) — son PID est inconnu.
 *
 * Un détenteur lisible porteur d'un `bail` valide (SKILL-230) n'est PAS jugé
 * sur son PID : il est orphelin quand son âge dépasse `min(bail,
 * VERROU_PEREMPTION_MS)` — la péremption reste un plafond absolu, même pour un
 * bail écrit par erreur. Un `bail` invalide est traité comme absent.
 *
 * SKILL-280 (D3) : un détenteur lisible, sans bail, n'est orphelin que si son
 * PID est mort — vivant, jamais, quel que soit son âge…
 *
 * SKILL-282 (C1), amendée par SKILL-284 : … sauf PID RÉATTRIBUÉ. PID vivant →
 * `heureDemarrage(pid)` ; postérieure de plus de `VERROU_IDENTITE_MARGE_MS` au
 * `ts` du contenu → orphelin, motif `pid-reattribue` ; antérieure, dans la
 * marge (borne incluse), ou `null` (inconnue) → non orphelin (repli sur D3).
 * Ni un PID mort, ni un détenteur à bail, ni un contenu illisible ne
 * l'interrogent.
 */
export function jugerOrphelin({
  contenu,
  mtimeMs,
  now,
  pidVivant: vivant = pidVivant,
  heureDemarrage: demarrage = heureDemarrage,
}) {
  const t = typeof now === 'function' ? now() : now;
  const detenteur = lireDetenteur(contenu);
  if (detenteur !== null && bailValide(detenteur.bail)) {
    const echu = t - detenteur.ts > Math.min(detenteur.bail, VERROU_PEREMPTION_MS);
    return { orphelin: echu, motif: echu ? 'bail' : null, detenteur };
  }
  if (detenteur !== null) {
    if (!vivant(detenteur.pid)) return { orphelin: true, motif: 'pid-mort', detenteur };
    const depart = demarrage(detenteur.pid);
    if (Number.isFinite(depart) && depart > detenteur.ts + VERROU_IDENTITE_MARGE_MS) return { orphelin: true, motif: 'pid-reattribue', detenteur };
    return { orphelin: false, motif: null, detenteur };
  }
  const age = ageDe(null, mtimeMs, t);
  if (age !== null && age > VERROU_PEREMPTION_MS) return { orphelin: true, motif: 'age', detenteur };
  return { orphelin: false, motif: null, detenteur };
}

/** `{ contenu, mtimeMs }` du fichier ; `null` s'il a disparu. `contenu` vaut `null` s'il est illisible. */
function lire(fichier, fsx) {
  let contenu;
  try {
    contenu = fsx.readFileSync(fichier, 'utf8');
  } catch (e) {
    if (e?.code === 'ENOENT') return null;
    contenu = null;
  }
  let mtimeMs = null;
  try {
    mtimeMs = fsx.statSync(fichier).mtimeMs;
  } catch (e) {
    if (e?.code === 'ENOENT') return null;
  }
  return { contenu, mtimeMs };
}

/** Le contenu actuel du fichier, ou `null` (absent, illisible). */
function relire(fichier, fsx) {
  try {
    return fsx.readFileSync(fichier, 'utf8');
  } catch {
    return null;
  }
}

const minutes = (ms) => (ms === null ? '?' : `${Math.max(0, Math.round(ms / 60_000))} min`);

/** Le détenteur en mots, pour les lignes `[flow]` et le message d'exit 12. */
export function decrireDetenteur(detenteur, ageMs) {
  if (detenteur === null) return `détenteur illisible (âge ${minutes(ageMs)})`;
  const br = typeof detenteur.branche === 'string' && detenteur.branche ? detenteur.branche : '?';
  return `PID ${detenteur.pid}, branche ${br}, âge ${minutes(ageMs)}`;
}

// SKILL-280 (D2) — une réservation en mots : elle ne porte que `{ pid, ts }`.
function decrireReservation(detenteur, ageMs) {
  if (detenteur === null) return `réservation illisible (âge ${minutes(ageMs)})`;
  return `réservé par un ${BRANCHE_DEPLOY} (PID ${detenteur.pid}, âge ${minutes(ageMs)})`;
}

/**
 * SKILL-280 (D3, finding 1 de la gate) — ce qui a bloqué une prise rendue
 * `{ ok: false, cible, reservation, ageMs }`, en mots, suivi du chemin du
 * fichier en cause : le verrou, ou la RÉSERVATION d'un deploy — celle-là, pas
 * le verrou, est à retirer si elle est périmée. Pour le message d'exit 12 de
 * chaque preneur, qui ne recompose ni l'un ni l'autre.
 */
export function decrireBlocage({ cible, reservation, ageMs }) {
  const quoi = reservation ? `une réservation de ${BRANCHE_DEPLOY} illisible` : 'un détenteur illisible';
  return `${quoi} (âge ${minutes(ageMs)}) : ${cible}`;
}

// SKILL-280 (D3, findings 3 et 5 de la gate) — ce que le rappel dit du
// détenteur `detenteur` (décrit par `qui`, fichier `cible`) : illisible, il
// est seulement décrit ; à bail, son PID est celui d'un preneur déjà sorti —
// aucun processus à arrêter, son bail le libère ; sinon, le processus à
// arrêter s'il est figé, après avoir vérifié que ce PID est bien le sien.
function consigne(detenteur, qui, cible) {
  if (detenteur === null) return qui;
  if (bailValide(detenteur.bail)) {
    return `détenteur à bail : ${qui} — son porteur le relâche, ou il expire à l'échéance de son bail ; son PID est celui d'un preneur déjà sorti`;
  }
  return (
    `détenteur vivant : ${qui} — s'il est figé, c'est ce processus qu'il faut arrêter, après avoir vérifié que le ` +
    `PID ${detenteur.pid} est bien lui : un PID réattribué (détenteur tué sans relâcher) ne l'est pas : retirer alors ${cible}`
  );
}

// Crée `cible` par `openSync(…, 'wx')` et y écrit `contenu`. `true` si créé,
// `false` sur `EEXIST` ; toute autre erreur est LEVÉE. Une écriture en échec
// retire le fichier avant de lever : un fichier vide laissé derrière
// bloquerait les preneurs jusqu'à sa péremption.
function creerExclusif(cible, contenu, fsx) {
  let fd;
  try {
    fd = fsx.openSync(cible, 'wx');
  } catch (e) {
    if (e?.code === 'EEXIST') return false;
    throw e;
  }
  try {
    fsx.writeSync(fd, contenu);
  } catch (e) {
    try {
      fsx.closeSync(fd);
    } catch {
      // déjà fermé ou invalide : rien de plus à faire.
    }
    try {
      fsx.unlinkSync(cible);
    } catch {
      // déjà absent.
    }
    throw e;
  }
  fsx.closeSync(fd);
  return true;
}

// Le jugement d'un fichier lu (`lu`, verrou ou réservation) et, s'il est
// orphelin, son retrait sous re-lecture identique. Rend `{ retire: true }`
// quand le fichier a été retiré (la ligne `[flow]` est dite), sinon
// `{ retire: false, courant, j }` : le contenu à attendre et son jugement.
// `identite(contenu, pid)` : l'heure de démarrage de `pid`, gardée par contenu
// (SKILL-282, C3 — voir `prendreVerrou`).
function jugerEtRetirer(cible, lu, { now, vivant, identite, fsx, say, nom }) {
  let courant = lu.contenu;
  const juger = (contenu) =>
    jugerOrphelin({ contenu, mtimeMs: lu.mtimeMs, now, pidVivant: vivant, heureDemarrage: (p) => identite(contenu, p) });
  let j = juger(lu.contenu);
  if (j.orphelin) {
    const relu = relire(cible, fsx);
    if (typeof relu === 'string' && relu === lu.contenu) {
      let retire = true;
      try {
        fsx.unlinkSync(cible);
      } catch (e) {
        if (e?.code !== 'ENOENT') retire = false;
      }
      if (retire) {
        const age = ageDe(j.detenteur, lu.mtimeMs, now());
        const qui = nom === 'verrou' ? decrireDetenteur(j.detenteur, age) : decrireReservation(j.detenteur, age);
        say(`[flow] ${nom === 'verrou' ? 'verrou orphelin retiré' : 'réservation orpheline retirée'} (${j.motif}) — ${qui} : ${cible}`);
        return { retire: true };
      }
    } else if (relu !== null) {
      // Repris entre le jugement et le retrait : ce n'est plus l'orphelin
      // jugé — on attend son nouveau détenteur, re-jugé au prochain tour.
      courant = relu;
      j = juger(relu);
    }
    // `relu === null` (disparu ou illisible) : on attend aussi — une erreur
    // de lecture persistante ne doit pas tourner en boucle sans `sleep`.
  }
  return { retire: false, courant, j };
}

// Le détenteur actuel du verrou `fichier`, sans jugement ni retrait —
// `{ detenteur, ageMs, contenu }`, `detenteur` à `null` si illisible —, ou
// `null` s'il est libre.
function tenantDu(fichier, fsx, now) {
  const lv = lire(fichier, fsx);
  if (lv === null) return null;
  const detenteur = lireDetenteur(lv.contenu);
  return { detenteur, ageMs: ageDe(detenteur, lv.mtimeMs, now()), contenu: lv.contenu };
}

/**
 * Prend le verrou `fichier`. `{ ok: true, contenu }` — `contenu` est
 * exactement ce qui a été écrit, à repasser à `libererVerrou` — ou, derrière
 * un contenu ILLISIBLE vu sans interruption pendant `attenteMaxMs`,
 * `{ ok: false, detenteur: null, ageMs, cible, reservation }` : `cible` est le
 * fichier en cause — le verrou, ou une réservation (`reservation: true`) —, à
 * décrire par `decrireBlocage`. Derrière un détenteur vivant (verrou ou
 * réservation), l'attente n'a pas de borne (SKILL-280, D3).
 *
 * À chaque tour : une réservation (`fichierReservation(fichier)`) vivante qui
 * n'est pas la sienne → pas de prise, attente ; orpheline → retirée, tour
 * suivant aussitôt. Sa réservation se reconnaît à son contenu relu ; une
 * lecture EN ÉCHEC ne la fait pas passer pour étrangère (finding 2 de la
 * gate : le deploy attendrait derrière lui-même) — seuls son absence ou un
 * autre contenu la disent perdue. Sinon, création exclusive du verrou ;
 * `EEXIST` → lecture, jugement ; orphelin → re-lecture, retrait si identique,
 * retente aussitôt ; sinon, un preneur deploy (`estDeploy({ branche })`) sans
 * réservation tente d'en créer une, puis attente `sleep(VERROU_RETENTE_MS)`.
 * Une ligne d'attente à la première tentative refusée, puis à chaque
 * changement de ce qui bloque — jamais à chaque retente — et un rappel toutes
 * les `VERROU_RAPPEL_MS`. Derrière une réservation, l'une et l'autre nomment
 * aussi le détenteur du verrou, que le deploy attend lui aussi : c'est lui que
 * le rappel désigne comme le processus à arrêter. Toute autre erreur
 * d'`openSync` est LEVÉE : pas d'attente sur un répertoire illisible. La
 * réservation du preneur est retirée sur TOUTE sortie (`finally`) : prise,
 * `ok: false`, exception.
 *
 * SKILL-230, paramètres facultatifs : `bail` et `jeton`, écrits dans le
 * contenu quand ils sont donnés (sinon le contenu reste `{ pid, branche, ts }`) ;
 * `quoi` (défaut `'/send'`), le libellé de la ligne d'attente ; `attenteMaxMs`
 * (défaut `VERROU_ATTENTE_MAX_MS`), la borne d'attente derrière un illisible.
 *
 * SKILL-282 (C1, C3) : `heureDemarrage` (défaut : la fonction réelle) est
 * passée au jugement de chaque détenteur, verrou comme réservation. Sa réponse
 * est gardée par CONTENU : un même détenteur n'est re-vérifié qu'au plus
 * toutes les `VERROU_IDENTITE_MS` (la commande coûte un processus, la boucle
 * retente toutes les 5 s) ; un nouveau contenu est vérifié aussitôt.
 */
export async function prendreVerrou({
  fichier,
  branche,
  pid,
  now,
  sleep,
  pidVivant: vivant = pidVivant,
  heureDemarrage: demarrage = heureDemarrage,
  fs: fsx,
  say,
  bail,
  jeton,
  quoi = '/send',
  attenteMaxMs = VERROU_ATTENTE_MAX_MS,
}) {
  const reservation = fichierReservation(fichier);
  const deploy = estDeploy({ branche });
  // SKILL-282 (C3) — la dernière heure de démarrage lue, par contenu :
  // `contenu → { t, valeur }`, `valeur` pouvant être `null` (inconnue). Une
  // entrée par détenteur vu pendant cette attente — autant que de
  // changements de détenteur, rien qui croisse à chaque retente.
  const identites = new Map();
  const identite = (contenu, p) => {
    const t = now();
    const vu = identites.get(contenu);
    if (vu !== undefined && t - vu.t < VERROU_IDENTITE_MS) return vu.valeur;
    const valeur = demarrage(p);
    identites.set(contenu, { t, valeur });
    return valeur;
  };
  const outils = { now, vivant, identite, fsx, say };
  const debut = now();
  // Sentinelle « rien annoncé encore », distincte de toute clé d'annonce.
  const RIEN_ANNONCE = Symbol('rien-annonce');
  let annonce = RIEN_ANNONCE;
  let prochainRappel = debut + VERROU_RAPPEL_MS;
  // Début de l'attente ininterrompue derrière un contenu illisible.
  let debutIllisible = null;
  // Le contenu de NOTRE réservation, tant qu'elle est en place.
  let maReservation = null;
  try {
    for (;;) {
      // 1. Une réservation qui n'est pas la nôtre ?
      let bloque = null; // { cible, nom, courant, j, mtimeMs, tenant }
      const r = lire(reservation, fsx);
      // Perdue seulement si elle a disparu ou porte un AUTRE contenu : une
      // lecture en échec (`contenu: null`, EBUSY/EPERM transitoire) ne prouve
      // rien — la tenir pour étrangère ferait attendre ce deploy derrière
      // lui-même, sans borne (finding 2 de la gate).
      if (maReservation !== null && (r === null || (typeof r.contenu === 'string' && r.contenu !== maReservation))) {
        maReservation = null;
      }
      if (r !== null && maReservation === null) {
        const v = jugerEtRetirer(reservation, r, { ...outils, nom: 'reservation' });
        if (v.retire) continue; // retirée : nouveau tour, sans attente.
        // Le détenteur du verrou, que le deploy réservataire attend lui aussi :
        // c'est lui que les lignes d'attente désignent (finding 6 de la gate).
        const tenant = tenantDu(fichier, fsx, now);
        bloque = { cible: reservation, nom: 'reservation', courant: v.courant, j: v.j, mtimeMs: r.mtimeMs, tenant };
      }

      // 2. Le verrou, si aucune réservation étrangère ne passe devant.
      if (bloque === null) {
        const ecrit = { pid, branche, ts: now() };
        if (bail !== undefined) ecrit.bail = bail;
        if (jeton !== undefined) ecrit.jeton = jeton;
        const contenu = `${JSON.stringify(ecrit)}\n`;
        if (creerExclusif(fichier, contenu, fsx)) return { ok: true, contenu };
        // EEXIST : quelqu'un le tient — ou le tenait.
        const lu = lire(fichier, fsx);
        if (lu === null) continue; // libéré entre l'open et la lecture : retente aussitôt.
        const v = jugerEtRetirer(fichier, lu, { ...outils, nom: 'verrou' });
        if (v.retire) continue; // retente aussitôt, sans attente.
        bloque = { cible: fichier, nom: 'verrou', courant: v.courant, j: v.j, mtimeMs: lu.mtimeMs, tenant: null };

        // 3. Un deploy qui trouve le verrou tenu réserve sa place.
        if (deploy && maReservation === null) {
          const resa = `${JSON.stringify({ pid, ts: now() })}\n`;
          if (creerExclusif(reservation, resa, fsx)) maReservation = resa;
        }
      }

      // 4. Annonce, rappel, borne derrière un illisible, puis attente.
      const { j, tenant } = bloque;
      const ageMs = ageDe(j.detenteur, bloque.mtimeMs, now());
      const quiBloque =
        bloque.nom === 'verrou' ? `tenu par ${decrireDetenteur(j.detenteur, ageMs)}` : decrireReservation(j.detenteur, ageMs);
      // Derrière une réservation, verrou tenu : le détenteur du verrou est nommé
      // aussi, et c'est lui que le rappel désigne.
      const quiVerrou = tenant === null ? null : `tenu par ${decrireDetenteur(tenant.detenteur, tenant.ageMs)}`;
      const qui = quiVerrou === null ? quiBloque : `${quiBloque}, en attente lui aussi du verrou ${quiVerrou}`;
      const cle = `${bloque.nom}:${bloque.courant}:${tenant === null ? '' : tenant.contenu}`;
      const borne =
        j.detenteur === null
          ? `au plus ${attenteMaxMs / 60_000} min derrière un contenu illisible`
          : bailValide(j.detenteur.bail)
            ? 'sans limite tant que son bail court'
            : "sans limite tant qu'il est vivant";
      if (cle !== annonce) {
        annonce = cle;
        say(`[flow] ${quoi} en attente du verrou — ${qui} (retente toutes les ${VERROU_RETENTE_MS / 1000} s, ${borne}) : ${bloque.cible}`);
      }
      const t = now();
      if (t >= prochainRappel) {
        const etat =
          quiVerrou === null
            ? consigne(j.detenteur, quiBloque, bloque.cible)
            : `${consigne(tenant.detenteur, quiVerrou, fichier)} ; devant ${quoi}, ${quiBloque}, en attente lui aussi`;
        say(`[flow] ${quoi} toujours en attente depuis ${minutes(t - debut)}, ${etat} : ${bloque.cible}`);
        while (prochainRappel <= t) prochainRappel += VERROU_RAPPEL_MS;
      }
      if (j.detenteur === null) {
        if (debutIllisible === null) debutIllisible = t;
        if (t - debutIllisible >= attenteMaxMs) {
          return { ok: false, detenteur: null, ageMs, cible: bloque.cible, reservation: bloque.nom === 'reservation' };
        }
      } else {
        debutIllisible = null;
      }
      await sleep(VERROU_RETENTE_MS);
    }
  } finally {
    if (maReservation !== null) libererVerrou({ fichier: reservation, contenu: maReservation, fs: fsx });
  }
}

/**
 * Retire `fichier` seulement si son contenu est encore `contenu` (celui que ce
 * processus a écrit) : un orphelin volé puis repris par un autre n'est pas à
 * nous. Jamais d'exception — absent, étranger ou illisible → rien. Rend `true`
 * si le fichier a été retiré.
 */
export function libererVerrou({ fichier, contenu, fs: fsx }) {
  try {
    if (fsx.readFileSync(fichier, 'utf8') !== contenu) return false;
    fsx.unlinkSync(fichier);
    return true;
  } catch {
    return false;
  }
}
