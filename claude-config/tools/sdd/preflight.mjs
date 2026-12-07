#!/usr/bin/env node
// tools/sdd/preflight.mjs — Preflight autonome de /sdd-run-ticket (SKILL-13,
// étendu SKILL-14).
//
// Sort la MÉCANIQUE DÉTERMINISTE du skill commands/sdd-run-ticket.md (résolution
// du ticket, tranchage du mode, dérivation du chemin de worktree, garde-fous)
// vers du CODE TESTÉ. Le skill lit le JSON émis ici et DÉCIDE (récap, choix de
// template, arrêt sur garde-fou) ; l'outil CONSTATE et CALCULE — il ne spawne
// aucun agent, ne monte aucun worktree, n'écrit nulle part.
//
// ⚠️ AUTONOME (D1, specs/skill-13.md) : n'importe RIEN du bundle
// tools/backlog/backlog.mjs (bundle généré, interdit d'y toucher). Node pur,
// sans dépendance runtime. Le seul contact avec le backlog reste ce que le skill
// fait déjà : invoquer `backlog hook start` (inchangé, hors de cet outil).
//
// Contrat CLI (D2, specs/skill-13.md) :
//   node tools/sdd/preflight.mjs resolve --ticket <ID> --session-root <chemin> [--repo <chemin>]
// → un seul objet JSON sur stdout, ou message + code non nul sur erreur.
//
// SKILL-14 (D2, specs/skill-14.md) — second verbe :
//   node tools/sdd/preflight.mjs locate --ticket <ID> --mode <same-repo|cross-repo> \
//        --session-root <chemin> [--worktree <chemin>]
// → localise le worktree de l'implémenteur et lit son SHA PROGRAMMATIQUEMENT
// (jamais en recopiant une prose). Même contrat JSON, même invariant
// d'autonomie ; le verbe `resolve` n'est pas modifié par cet ajout.
//
// SKILL-166 (§ Portée 2, specs/skill-166.md) a ÉTENDU ce contrat. Un worktree
// est localisé sur sa PLAGE `main..HEAD` (au moins un sujet portant
// `(<ID>)`), plus sur le seul sujet de son HEAD : un `chore(backlog): new …`
// licite peut occuper la pointe. Le JSON gagne `candidates` (tous les
// worktrees qui satisfont le prédicat, `[]` si aucun) et `refError` (la ref
// `main` n'a pas pu être résolue, `null` sinon). `--worktree` est désormais
// honoré en same-repo aussi : il FILTRE les candidats (désambiguïsation).
// Le verbe ne gagne pas de `--ref` : il passe la valeur par défaut.
//
// SKILL-171 (specs/skill-171.md, D1/D4) : le JSON de `resolve` gagne `steps`,
// placé juste après `review` — les fichiers d'étape de CE cycle de
// /sdd-run-ticket, que l'outil nomme (la prose du skill n'en calcule pas la
// liste). Chemins RELATIFS À `$HOME/.claude` — et non à `targetRoot`,
// contrairement à `specPath` — de forme `steps/<nom>.md`. `steps` contre-vérifie
// les pointeurs des Étapes 4.5, 5.7 et 6.4.5, il ne décide pas (D3). Le verbe
// `locate` n'est pas touché.
//
// SKILL-179 (D1, specs/skill-179.md) : le JSON de `resolve` gagne `freshness`
// (`{ branch, behindMain, aheadMain }`), placé juste avant `guards` — la
// fraîcheur de `targetRoot` contre `main`, que `/mature` lit à son Étape 1.
// `resolve` constate, il ne décide rien.
//
// ⚠️ SKILL-125 : ce verbe n'a plus AUCUN appelant. L'Étape 6.1 de
// commands/sdd-run-ticket.md — son seul appelant jusque-là — passe désormais par
// `node tools/sdd/gate.mjs start`, qui IMPORTE `locateImplementer` (cf. l'en-tête
// de cette fonction, plus bas) au lieu d'invoquer ce verbe. Le verbe est conservé
// DÉLIBÉRÉMENT : le retirer serait un changement de contrat (D1,
// specs/skill-125.md). ⛔ Ne pas réécrire ici « Étape 6.1 du skill » : c'est
// exactement la phrase que D1 nomme « vraie aujourd'hui, fausse demain ».
//
// SKILL-234 (D1, specs/skill-234.md) : trois verbes neufs, même contrat JSON,
// même invariant d'autonomie — `lot` (l'Étape 0 de /sdd-run-lot, et la
// relecture de son Étape 3 sous `--phase cycle`), `deps` (le lecteur UNIQUE
// des motifs de dépendance, appelé par /sdd-run-lot § Étape 2.5 et par
// /sdd-run-ticket § Étape 4) et `escalations-diff` (le diff par clé de deux
// captures d'`escalations`). `lot` LANCE le CLI backlog en sous-processus :
// ce n'est pas un import du bundle. D5 change le contrat des arguments pour
// les cinq verbes : un drapeau inconnu fait échouer en `2` (cf. `parseArgs`).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

// --- Normalisation de chemins -----------------------------------------------

// Vers du POSIX affichable : séparateurs `\` → `/`, MSYS `/c/…` → `c:/…`, sans
// slash final. Conserve la CASSE d'origine du lecteur (pour l'affichage et les
// commandes git du skill).
export function toPosixPath(p) {
  if (!p) return '';
  let s = String(p).replace(/\\/g, '/');
  const m = /^\/([A-Za-z])\//.exec(s);
  if (m) s = m[1] + ':/' + s.slice(3);
  return s.replace(/\/+$/, '');
}

// Pour COMPARER deux chemins : toPosixPath + drive en minuscule. On ne
// minuscule QUE le lecteur (spec D3 : « séparateurs, casse du lecteur »), jamais
// tout le chemin — le reste est sensible à la casse sous Linux (CI).
export function normalizePath(p) {
  return toPosixPath(p).replace(/^([A-Za-z]):/, (_m, d) => d.toLowerCase() + ':');
}

function isUnder(child, parent) {
  const c = normalizePath(child);
  const par = normalizePath(parent);
  return c === par || c.startsWith(par + '/');
}

// --- Parsing frontmatter (sous-ensemble YAML mono-ligne) --------------------
//
// Reprend le parsing clé/valeur de l'Étape 1 du skill : PAS de regex dynamique
// (git-bash mange les backslashes doubles), lecture indifférente d'une clé de
// niveau 0 et d'une clé du bloc `exec:` (comparaison sur la clé TRIMÉE). CRLF
// toléré (le `.trim()` retire un `\r` final).

export function frontmatterOf(content) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content);
  return m ? m[1] : null;
}

export function getKey(fm, key) {
  for (const line of fm.split('\n')) {
    const t = line.trim();
    const i = t.indexOf(':');
    if (i === -1) continue;
    if (t.slice(0, i).trim() === key) return t.slice(i + 1).trim();
  }
  return '';
}

function walkMd(dir, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out; // dir absent → aucun fichier, pas d'exception
  }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkMd(p, out);
    else if (e.name.endsWith('.md')) out.push(p);
  }
  return out;
}

// --- Fonctions pures exportées ----------------------------------------------

// resolveTicket(root, id) → {file,status,priority,model,effort,review,matured,blockedBy} | null
// Scanne le specs/ de `root` et retourne le premier fichier dont le frontmatter
// porte `type: ticket` ET `id: <id>`. `file` est relatif à `root`, en `/`.
// SKILL-234 (§ Portée 1) : `blockedBy` est la valeur BRUTE du champ (chaîne
// vide s'il manque) ; `lireDependances` la découpe. Le JSON de `resolve` ne
// l'émet pas : ses champs ne changent pas.
export function resolveTicket(root, id) {
  const specsDir = path.join(root, 'specs');
  for (const f of walkMd(specsDir)) {
    let content;
    try {
      content = fs.readFileSync(f, 'utf8');
    } catch {
      continue;
    }
    const fm = frontmatterOf(content);
    if (!fm) continue;
    if (getKey(fm, 'type') !== 'ticket') continue;
    if (getKey(fm, 'id') !== id) continue;
    return {
      file: path.relative(root, f).split(path.sep).join('/'),
      status: getKey(fm, 'status'),
      priority: getKey(fm, 'priority'),
      model: getKey(fm, 'model'),
      effort: getKey(fm, 'effort'),
      review: getKey(fm, 'review'),
      matured: getKey(fm, 'matured'),
      blockedBy: getKey(fm, 'blockedBy'),
    };
  }
  return null;
}

function harnessRoot() {
  return path.join(os.homedir(), '.claude');
}

// resolveTargetRoot(sessionRoot, id, repoFlag)
//   → {targetRoot, source, alsoInHarness} | null
// Ordre : repoFlag (exclusif, aucun fallback) > session > harness ($HOME/.claude).
//
// SKILL-150 (§ Portée 1, specs/skill-150.md) — fin du court-circuit : sans
// `repoFlag`, la session ET le harnais sont scannés, pour pouvoir constater
// la COLLISION — un id présent dans les deux racines, cas où la session gagne
// en silence. La session reste retenue (`source: 'session'`) ; `alsoInHarness`
// dit seulement que la copie du harnais existe aussi. Avec `repoFlag`, ou quand
// la session EST le harnais (garde `normalizePath` conservée), il vaut `false`.
//
// ⚠️ Reste une fonction PURE (lecture de fichiers seule, aucun `git`) : la
// question « ces deux racines sont-elles deux dépôts distincts ? » est posée
// par `resolution`, qui échoue alors (SKILL-236, D1 : id ambigu sans `--repo`).
export function resolveTargetRoot(sessionRoot, id, repoFlag) {
  if (repoFlag) {
    // Flag fourni : on ne cherche QUE là. Absent ici = définitif (pas de
    // fallback harness — D3 cas d).
    if (resolveTicket(repoFlag, id)) {
      return { targetRoot: repoFlag, source: 'flag', alsoInHarness: false };
    }
    return null;
  }
  const harness = harnessRoot();
  const inHarness =
    normalizePath(harness) !== normalizePath(sessionRoot) && resolveTicket(harness, id) !== null;
  if (resolveTicket(sessionRoot, id)) {
    return { targetRoot: sessionRoot, source: 'session', alsoInHarness: inHarness };
  }
  if (inHarness) return { targetRoot: harness, source: 'harness', alsoInHarness: false };
  return null;
}

// gitCommonDir(root) → chemin absolu POSIX du répertoire git commun de `root`,
// ou null si `root` n'est pas (ou plus) résoluble en dépôt git (racine hors
// dépôt, git absent…). `--git-common-dir` peut rendre un chemin RELATIF selon
// le cwd et la version de git : on le résout en absolu contre `root` (celui
// passé à `-C`) avant de le renvoyer — jamais contre le cwd du process courant.
//
// ⚠️ `git` (le binaire natif, pas MSYS) ne traduit PAS les chemins `/c/…` :
// `spawnSync` est sans shell, donc aucune traduction n'a lieu. Une racine MSYS
// non normalisée ferait échouer `-C` (`fatal: cannot change to '/c/…'`), donc
// retomber SILENCIEUSEMENT dans le repli de `determineMode` — exactement le
// défaut que ce fichier corrige par ailleurs (SKILL-44, finding revue). `root`
// est donc passé à `git` sous sa forme `toPosixPath` (drive collé, `c:/…`),
// que git accepte nativement sous Windows.
//
// SKILL-234 (finding 6 de sa revue) : cette fonction et les autres constats
// git de la résolution (`determineMode`, `repoSlug`, `branchIsCreatable`,
// `checkSpecOnMain`, `freshnessOf`) lancent git par `lireGit`, donc par
// l'injecteur `run` — `defaultRun` par défaut, comportement inchangé. Les
// verbes `lot` et `deps` y passent leur injecteur, qui ajoute
// `--no-optional-locks` à toute commande git.
function gitCommonDir(root, run = defaultRun) {
  const g = lireGit(root, ['rev-parse', '--git-common-dir'], run);
  if (!g || g.status !== 0) return null;
  const out = g.stdout.trim();
  if (!out) return null;
  const abs = path.isAbsolute(out) ? out : path.resolve(gitCwd(root), out);
  return toPosixPath(abs);
}

// determineMode(targetRoot, sessionRoot) → "same-repo" | "cross-repo"
//
// Le mode se décide sur le DÉPÔT, pas sur les chemins de travail (SKILL-44) :
// un worktree d'un dépôt et le main de ce même dépôt partagent le même
// `--git-common-dir` → same-repo, même si leurs racines de travail diffèrent.
// Repli explicite (racine hors dépôt git, git absent, etc.) sur la comparaison
// de chemins historique — jamais de throw, le mode doit rester décidable.
export function determineMode(targetRoot, sessionRoot, run = defaultRun) {
  const t = gitCommonDir(targetRoot, run);
  const s = gitCommonDir(sessionRoot, run);
  if (t !== null && s !== null) {
    return normalizePath(t) === normalizePath(s) ? 'same-repo' : 'cross-repo';
  }
  return normalizePath(targetRoot) === normalizePath(sessionRoot) ? 'same-repo' : 'cross-repo';
}

function gitWorktreeRoots(targetRoot) {
  const r = spawnSync('git', ['-C', targetRoot, 'worktree', 'list', '--porcelain'], {
    encoding: 'utf8',
  });
  if (r.status !== 0 || !r.stdout) return [];
  return r.stdout
    .split(/\r?\n/)
    .filter((l) => l.startsWith('worktree '))
    .map((l) => l.slice('worktree '.length).trim())
    .filter(Boolean);
}

// Une valeur de slug est INUTILISABLE (→ règle suivante de repoSlug) si vide,
// `.`, `..`, ou si elle contient au moins un caractère interdit dans un
// composant de chemin Windows (D2, specs/skill-107.md — amende
// specs/skill-85.md § D1) : les neuf caractères réservés (`/ \ : * ? " < > |`)
// plus les caractères de contrôle U+0000–U+001F. Liste NOIRE, pas blanche : un
// slug hors ASCII (`comptabilité`) reste usable, seul ce qui rendrait le
// composant non créable est rejeté (mesuré, § Symptôme, specs/skill-107.md).
// ⚠️ Les noms de périphérique réservés (`NUL`…) et le point/espace final sont
// volontairement HORS de ce prédicat : le composant créé est toujours
// `<slug>-wt`, jamais `<slug>` nu (§ Hors-scope, specs/skill-107.md).
const SLUG_CHARS_INTERDITS = /[\\/:*?"<>|\u0000-\u001f]/;
function isUsableSlug(s) {
  return Boolean(s) && s !== '.' && s !== '..' && !SLUG_CHARS_INTERDITS.test(s);
}

// gitCwd(root) → la valeur à passer à `git -C` pour une racine logique
// donnée (D1, specs/skill-106.md). PROMU depuis `repoSlug` (deuxième appelant
// réel : le constat de référence de `branchFree` ci-dessous), pour porter les
// DEUX gestes de normalisation en un seul endroit :
//
// 1. `toPosixPath(root)` — le binaire git natif ne traduit PAS une racine
//    MSYS (`/c/…`) : sans elle, `-C` échoue et l'appelant retombe
//    SILENCIEUSEMENT sur un repli (finding de revue SKILL-44, repris en revue
//    SKILL-85).
// 2. Un lecteur NU (`c:`, sans slash final) n'est PAS la racine du lecteur
//    pour `-C` : Windows le lit comme « répertoire courant sur ce lecteur »,
//    c'est-à-dire le cwd du process — mesuré : `git -C c: rev-parse
//    --show-toplevel` rend le dépôt du process courant, PAS une erreur
//    « not a git repository ». `toPosixPath` strippant le slash final
//    (`C:/` → `C:`), un lecteur nu qu'elle produit est reforcé en racine
//    explicite avant l'appel `-C`.
//
// ⚠️ Recopier le seul geste 1 (ce que faisait `repoSlug` avant sa promotion)
// calculerait un `branchFree` sur le dépôt de la SESSION au lieu de la cible
// sur un lecteur nu — un garde-fou vacué en silence, exactement ce que
// specs/skill-106.md existe pour supprimer.
function gitCwd(root) {
  const nativeRoot = toPosixPath(root);
  return /^[A-Za-z]:$/.test(nativeRoot) ? nativeRoot + '/' : nativeRoot;
}

// repoSlug(targetRoot) → le nom qui identifie le dépôt cible, résolu par une
// chaîne DÉTERMINISTE de 3 règles (D1, specs/skill-85.md ; amendée par
// [[SKILL-107]] — voir specs/skill-107.md § D1/D2), la première qui rend une
// valeur utilisable gagne :
//   1. dernier segment de `git remote get-url origin` (suffixe .git retiré) ;
//      si ce segment contient encore un `:` (forme scp plate, ex.
//      `git@hôte:dépôt.git`, sans `/`), ne garder que ce qui SUIT ce `:`.
//      ⚠️ Le découpage sur `/` reste la primaire, la passe `:` la seconde —
//      mais leur ORDRE n'est pas ce qui protège `ssh://…:<port>/…` : les deux
//      passes sont commutatives dès lors que CHACUNE isole son propre dernier
//      segment (mesuré, finding de revue SKILL-107 — une simple inversion des
//      deux passes ne rougit aucun test). Ce qui casserait le régime `ssh` est
//      de REMPLACER le découpage sur `/` par un découpage sur `:` (une seule
//      passe, l'autre jamais appliquée) : le `:` du port précéderait alors le
//      chemin dans le segment retenu. `/` reste donc la primaire par
//      construction du format d'URL (chemin après hôte), pas par un ordre de
//      passes à préserver.
//   2. basename(targetRoot), points de tête retirés
//   3. 'repo', défaut de dernier recours
//
// ⚠️ `targetRoot` est passé à `git -C` via `gitCwd` ci-dessus, pas recopié en
// ligne (SKILL-106) : c'est le même geste que pour le constat de référence de
// `branchFree`, et il ne calcule STRICTEMENT rien d'autre qu'avant (D1,
// specs/skill-106.md — « sans changer d'un caractère ce que `repoSlug`
// calcule »).
function repoSlug(targetRoot, run = defaultRun) {
  const nativeRoot = toPosixPath(targetRoot);
  const r = lireGit(targetRoot, ['remote', 'get-url', 'origin'], run);
  if (r && r.status === 0) {
    const url = r.stdout.trim();
    let last = url.split('/').filter(Boolean).pop() || '';
    const colonIdx = last.lastIndexOf(':');
    if (colonIdx !== -1) last = last.slice(colonIdx + 1);
    const slug = last.replace(/\.git$/, '');
    if (isUsableSlug(slug)) return slug;
  }
  const base = path.basename(nativeRoot).replace(/^\.+/, '');
  if (isUsableSlug(base)) return base;
  return 'repo';
}

// refConflicts(ref, branch) → `ref` (une ligne `refs/heads/…`) entre-t-il en
// CONFLIT avec `refs/heads/<branch>`, au sens du modèle de références de git
// (§ Correction attendue, D1, specs/skill-106.md) ? Trois cas : homonyme
// exact, `ref` préfixe de répertoire de la cible (conflit D/F mesuré :
// `refs/heads/claude` nue bloque `refs/heads/claude/foo-01`), ou la cible
// préfixe de répertoire de `ref` (symétrique, qu'aucun id de ticket ne
// produit aujourd'hui — pas de `/` dans un id — mais couvert sans coût).
function refConflicts(ref, branch) {
  const target = 'refs/heads/' + branch;
  if (ref === target) return true;
  if (ref.startsWith(target + '/')) return true;
  if (target.startsWith(ref + '/')) return true;
  return false;
}

// branchIsCreatable(targetRoot, branch) → `refs/heads/<branch>` est-elle
// CRÉABLE dans `targetRoot` — pas seulement absente (§ Cause racine,
// specs/skill-106.md) ? Constatée sur l'INVENTAIRE des têtes
// (`for-each-ref`), jamais sur `rev-parse --verify` de la seule branche : ce
// dernier sortirait `1` (« absente ») sur le conflit D/F alors que la
// création est impossible.
//
// Sortie en code non nul (dépôt illisible) → `true` : le garde-fou ne
// fabrique pas de refus sur un échec d'outillage — `--repo` a déjà validé la
// cible avant que ce constat ne soit appelé.
function branchIsCreatable(targetRoot, branch, run = defaultRun) {
  const r = lireGit(targetRoot, ['for-each-ref', '--format=%(refname)', 'refs/heads/'], run);
  if (!r || r.status !== 0) return true;
  const refs = r.stdout.split(/\r?\n/).filter(Boolean);
  return !refs.some((ref) => refConflicts(ref, branch));
}

// deriveWorktreePath(targetRoot, id) → {worktreePath, branch, underTarget}
// Convention `$HOME/<slug>-wt/<id-minuscule>` HORS arborescence cible ;
// branche `claude/<id-minuscule>`. `<slug>` = repoSlug(targetRoot) (D1,
// specs/skill-85.md). DÉTERMINISTE : contrairement à l'ancien cas (d) de la
// D3 de specs/skill-13.md (amendé ici), la racine n'est JAMAIS lue sur les
// worktrees existants de la cible — cette lecture était auto-référentielle et
// rejouait l'erreur d'un tour précédent (§ Cause racine, specs/skill-85.md).
export function deriveWorktreePath(targetRoot, id, run = defaultRun) {
  const suffix = String(id).toLowerCase();
  const branch = 'claude/' + suffix;
  const racineWt = path.join(os.homedir(), repoSlug(targetRoot, run) + '-wt');
  const worktreePath = path.join(racineWt, suffix);
  return {
    worktreePath: toPosixPath(worktreePath),
    branch,
    underTarget: isUnder(worktreePath, targetRoot),
  };
}

// checkSpecOnMain(targetRoot, specPath) → bool
// La spec existe sur `main:<specPath>` du repo CIBLE ET son statut y vaut
// `todo|wip` (Étape 3.5). `-C targetRoot` non décoratif : jamais le main de la
// session.
export function checkSpecOnMain(targetRoot, specPath, run = defaultRun) {
  const exists = lireGit(targetRoot, ['cat-file', '-e', `main:${specPath}`], run);
  if (!exists || exists.status !== 0) return false;
  const show = lireGit(targetRoot, ['show', `main:${specPath}`], run);
  if (!show || show.status !== 0) return false;
  const fm = frontmatterOf(show.stdout);
  if (!fm) return false;
  const status = getKey(fm, 'status');
  return status === 'todo' || status === 'wip';
}

// freshnessOf(root) → { branch, behindMain, aheadMain } (SKILL-179, D1)
//
// CONSTATE la fraîcheur de `root` contre la branche `main` LOCALE ; ne décide
// rien (même frontière que gate.mjs : le script énonce, le skill décide).
//   - `branch` : `rev-parse --abbrev-ref HEAD` ; la sortie littérale `HEAD`
//     (HEAD détaché) donne `null`, jamais la chaîne "HEAD".
//   - `behindMain` / `aheadMain` : `rev-list --left-right --count main...HEAD` —
//     colonne GAUCHE = commits de `main` absents de HEAD (= behindMain), colonne
//     DROITE = commits de HEAD absents de `main` (= aheadMain).
//   - `null` quand git ne répond pas ou qu'il n'existe pas de branche `main`
//     locale : jamais un `0` fabriqué. `-C` reçoit la forme `toPosixPath`
//     (cf. `gitCommonDir`).
export function freshnessOf(root, run = defaultRun) {
  let branch = null;
  const b = lireGit(root, ['rev-parse', '--abbrev-ref', 'HEAD'], run);
  if (b && b.status === 0) {
    const name = b.stdout.trim();
    branch = name && name !== 'HEAD' ? name : null;
  }
  let behindMain = null;
  let aheadMain = null;
  const c = lireGit(root, ['rev-list', '--left-right', '--count', 'main...HEAD'], run);
  if (c && c.status === 0) {
    const m = /^(\d+)\s+(\d+)$/.exec(c.stdout.trim());
    if (m) {
      behindMain = Number(m[1]);
      aheadMain = Number(m[2]);
    }
  }
  return { branch, behindMain, aheadMain };
}

// statusGate : projette le statut du cycle sur le verdict lu par le skill.
function statusGate(status) {
  switch (status) {
    case 'todo':
      return 'ok';
    case 'wip':
      return 'wip';
    case 'merged':
    case 'shipped':
      return 'already-shipped';
    case 'maturing':
      return 'not-matured';
    case 'parked':
    case 'wont':
      return 'parked';
    default:
      return 'not-matured'; // statut vide/inconnu : frontmatter incohérent → non prêt
  }
}

// --- SKILL-14 : localisation du worktree implémenteur + SHA -----------------

function commitSubjectAt(worktreePath) {
  const r = spawnSync('git', ['-C', worktreePath, 'log', '-1', '--pretty=%s'], {
    encoding: 'utf8',
  });
  if (r.status !== 0 || typeof r.stdout !== 'string') return null;
  return r.stdout.replace(/\r?\n$/, '');
}

function shaAt(worktreePath) {
  const r = spawnSync('git', ['-C', worktreePath, 'rev-parse', 'HEAD'], { encoding: 'utf8' });
  if (r.status !== 0 || typeof r.stdout !== 'string') return null;
  return r.stdout.trim();
}

// Un ticket matche le sujet ssi la parenthèse fermante suit immédiatement —
// exclut les homonymes de préfixe (FOO-01 ne matche pas un sujet portant
// (FOO-010), D3 cas c).
function subjectMatchesTicket(subject, ticketId) {
  return typeof subject === 'string' && subject.includes(`(${ticketId})`);
}

// --- Exécution de git par injecteur `run` — site UNIQUE (SKILL-166) ---------
//
// `defaultRun`, `runGit`, `messageErreur` et `resolveCommit` vivaient dans
// `tools/sdd/gate.mjs` (SKILL-125). SKILL-166 avait d'abord RECOPIÉ les trois
// premiers ici pour `branchRange` — deux copies qui pouvaient diverger
// (finding 3 de sa revue). Ils n'existent plus qu'ICI, exportés ; `gate.mjs`
// les IMPORTE (il importait déjà de ce fichier). Garde : D7 de
// `__tests__/sdd-gate-coherence.test.js` compte l'appel du lanceur git par
// l'injecteur et le `rev-parse --verify` — une occurrence ici, zéro dans
// `gate.mjs`.

// `opts` (SKILL-234) : options supplémentaires de `spawnSync` — `cwd` pour le
// CLI backlog que lance le verbe `lot`. Les appelants existants n'en passent
// pas : comportement inchangé.
export function defaultRun(cmd, args, opts = {}) {
  return spawnSync(cmd, args, { encoding: 'utf8', ...opts });
}

// Lance `git -C <worktree> <...args>`. Le dépôt est TOUJOURS nommé dans la
// commande : un `git` nu répondrait, sans broncher, à propos du repo de la
// session (défaut SKILL-32). `toPosixPath` est indispensable sous Windows — le
// binaire git natif ne traduit pas une racine MSYS `/c/…` et `spawnSync` est
// sans shell (même motif que `gitCommonDir` ci-dessus).
//
// ⛔ Ce helper N'ABSORBE PAS les pannes d'outillage : une exception de `run`
// remonte, et un `res.error` (git introuvable) devient une exception. C'est
// `main()` de `gate.mjs` qui les traduit en code 1 — les distinguer d'un
// CONSTAT (un dépôt illisible, code 128, qui sort en 0 avec son champ
// `*Error`) est toute la frontière de D4 (specs/skill-125.md). Les absorber ici
// ferait sortir une panne d'environnement en « rien à signaler ».
//
// SKILL-234 : la racine passe par `gitCwd` (toPosixPath, plus le lecteur nu
// reforcé en racine explicite) — les constats de la résolution, qui la
// passaient déjà par `gitCwd` (`repoSlug`, `branchIsCreatable`), lancent git
// d'ici désormais. Pour toute racine qui n'est pas un lecteur nu, l'argument
// est celui d'avant, octet pour octet.
export function runGit(worktree, args, run) {
  const res = run('git', ['-C', gitCwd(worktree), ...args]);
  if (!res) throw new Error('git : spawn sans résultat');
  if (res.error) throw res.error;
  return {
    status: res.status,
    stdout: typeof res.stdout === 'string' ? res.stdout : '',
    stderr: typeof res.stderr === 'string' ? res.stderr : '',
  };
}

// lireGit(root, args, run) → `runGit`, ou `null` sur une panne d'outillage.
// Réservé aux constats de la RÉSOLUTION (`gitCommonDir`, `repoSlug`,
// `branchIsCreatable`, `checkSpecOnMain`, `freshnessOf`, le `--repo` de
// `resolve`), qui ont toujours absorbé un git introuvable en repli
// (`determineMode`, slug suivant, `null` de `freshnessOf`…) : leur
// `spawnSync` d'avant SKILL-234 rendait alors un `status` nul, lu comme un
// échec. Le lanceur reste `runGit` — site unique (D7 de
// `__tests__/sdd-gate-coherence.test.js`).
function lireGit(root, args, run) {
  try {
    return runGit(root, args, run);
  } catch {
    return null;
  }
}

export function messageErreur(g, quoi) {
  const detail = (g.stderr || '').trim() || 'sans message';
  return `${quoi} : git a rendu le code ${g.status} — ${detail}`;
}

/**
 * resolveCommit(worktree, rev, run) → { sha, error }
 *
 * `git rev-parse --verify "<rev>^{commit}"`. C'est le PIVOT de D3.4
 * (specs/skill-125.md) : toute comparaison de SHA porte sur des SHA RÉSOLUS,
 * jamais sur un préfixe ni sur une chaîne recopiée. Un `--sha-impl` tronqué à
 * 39 caractères y est résolu à 40 — sans quoi il produirait un faux STOP à
 * l'Étape 6.4. Ré-exporté par `tools/sdd/gate.mjs`, qui l'exposait déjà.
 *
 * ⚠️ Le triage est `status !== 0`, PAS `status === 1` : mesuré (git
 * 2.53.0.windows.2), `rev-parse --verify` sort en **128** pour une révision
 * inconnue, pas en 1 (le 1 est le code de la variante `--quiet`).
 */
export function resolveCommit(worktree, rev, run = defaultRun) {
  const g = runGit(worktree, ['rev-parse', '--verify', `${rev}^{commit}`], run);
  if (g.status !== 0) {
    return { sha: null, error: messageErreur(g, `rev-parse --verify ${rev}`) };
  }
  const sha = g.stdout.trim();
  // Garde de forme : un `rev-parse` qui réussit rend un identifiant d'objet
  // complet. Tout le reste (une ref réécho, une chaîne vide) est un `null`
  // explicite plutôt qu'une valeur qu'on comparerait ensuite.
  if (!/^[0-9a-f]{40,}$/.test(sha)) {
    return { sha: null, error: `rev-parse --verify ${rev} : sortie inattendue "${sha}"` };
  }
  return { sha, error: null };
}

// --- SKILL-166 : la plage `<ref>..HEAD`, calculée en UN seul endroit --------

/**
 * branchRange(worktree, ref, run) → { range, rangeError }
 *
 * L'ENSEMBLE LÉGITIME : les commits propres à la branche de `worktree`,
 * calculés contre `ref` (`git log --format=%H %s <ref>..HEAD`), le plus récent
 * d'abord. C'est le SEUL site du dépôt qui le calcule (SKILL-166, § Portée 1) :
 * `locateImplementer` y décide sa localisation, et `rangeOf` de
 * `tools/sdd/gate.mjs` y délègue — la plage qui localise est donc celle que
 * `start` mesure dans `rangeCount`.
 *
 * ⛔ `--format=%H %s`, JAMAIS `--oneline` : celui-ci abrège le SHA.
 * ⛔ `range: null` sur échec, jamais `[]` : une plage VIDE et une plage NON
 * CALCULÉE sont deux faits différents, et `rangeError` dit lequel.
 *
 * SKILL-234 — `options`, optionnel, pour le constat « maturation qui n'a pas
 * atteint `main` » du verbe `lot` : `paths` restreint la plage aux commits qui
 * touchent ces chemins (`-- <paths>`), `sansVerrou` préfixe
 * `--no-optional-locks` (le checkout lu peut être live). Sans `options`, la
 * commande est celle d'avant, octet pour octet : `gate.mjs` n'en passe pas.
 * Rester le site UNIQUE du `git log` de plage (D7 de
 * `__tests__/sdd-gate-coherence.test.js`) est la raison de cette extension.
 */
export function branchRange(worktree, ref, run = defaultRun, options = {}) {
  const { paths = [], sansVerrou = false } = options;
  const g = runGit(
    worktree,
    [
      ...(sansVerrou ? ['--no-optional-locks'] : []),
      'log',
      '--format=%H %s',
      `${ref}..HEAD`,
      ...(paths.length ? ['--', ...paths] : []),
    ],
    run
  );
  if (g.status !== 0) {
    return { range: null, rangeError: messageErreur(g, `log ${ref}..HEAD`) };
  }
  const range = g.stdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((ligne) => {
      const i = ligne.indexOf(' ');
      return i === -1
        ? { sha: ligne, subject: '' }
        : { sha: ligne.slice(0, i), subject: ligne.slice(i + 1) };
    });
  return { range, rangeError: null };
}

// `ref` résout-elle en commit dans le dépôt de `root` ? → message git, ou
// `null`. Vérifiée AVANT tout calcul de plage (SKILL-166) : sans elle, une ref
// absente ferait échouer chaque plage en silence, et « ref absente » se lirait
// « rien commité ».
function refErrorAt(root, ref, run) {
  return resolveCommit(root, ref, run).error;
}

// Un worktree est CANDIDAT ssi sa plage se calcule et qu'au moins un de ses
// sujets porte `(<ticketId>)` — prédicat `subjectMatchesTicket` INCHANGÉ, seul
// son périmètre passe du HEAD à la plage. Une plage qui échoue alors que la ref
// résout (worktree cassé, élagué) n'est pas candidate, sans erreur.
function isCandidate(w, ticketId, ref, run) {
  const { range } = branchRange(w, ref, run);
  return range !== null && range.some((e) => subjectMatchesTicket(e.subject, ticketId));
}

const notFound = (refError = null) => ({
  found: false,
  worktree: null,
  sha: null,
  commitSubject: null,
  candidates: [],
  refError,
});

function foundAt(w, candidates) {
  return {
    found: true,
    worktree: toPosixPath(w),
    sha: shaAt(w),
    commitSubject: commitSubjectAt(w),
    candidates,
    refError: null,
  };
}

// locateImplementer({ sessionRoot, ticketId, mode, worktreePath, ref })
//   → { found, worktree, sha, commitSubject, candidates, refError }
// Retrouve le worktree de l'implémenteur et lit son SHA PROGRAMMATIQUEMENT —
// jamais en recopiant une prose. `sha` sort toujours de `git rev-parse HEAD`,
// donc 40 caractères par construction (D2/D3, specs/skill-14.md), et
// `commitSubject` est le sujet de CE HEAD (apparié au `sha`), pas celui du
// commit qui a justifié la localisation : le diff relu est toute la branche.
//
// ⚠️ DEUX consommateurs depuis SKILL-125, et l'Étape 6.1 de
// commands/sdd-run-ticket.md n'est plus le premier : (1) le verbe CLI `locate`
// ci-dessous, conservé — le retirer serait un changement de contrat (D1,
// specs/skill-125.md) — et (2) `tools/sdd/gate.mjs`, qui IMPORTE cette fonction
// pour son verbe `start` et que le skill appelle désormais à l'Étape 6.1. Toute
// évolution de la signature ou du contrat de retour touche les deux.
//
// SKILL-166 (§ Portée 2, specs/skill-166.md) — localisation par la PLAGE
// `<ref>..HEAD` (`ref` défaut `main`, calculée par `branchRange`), plus par le
// seul sujet du HEAD. Régimes :
// - `ref` non résolue (sur `sessionRoot` en same-repo, sur `worktreePath` en
//   cross-repo) → `found: false`, `refError` = le message git. En cross-repo,
//   un `worktreePath` illisible (disparu, hors dépôt, sans commit) est constaté
//   AVANT la ref → `found: false`, `refError: null` : c'est le worktree qui
//   manque, pas la ref ;
// - aucun candidat → `found: false`, `candidates: []`. Le checkout principal
//   sur `main` a une plage VIDE : il n'est plus retenu, même si le dernier
//   commit de `main` cite l'id (ancien cas résiduel, PRECON-07) ;
// - same-repo, SANS `worktreePath` : scanne TOUS les worktrees de
//   `sessionRoot` (`git worktree list`). Un candidat → le sien. PLUSIEURS →
//   `found: true` sur le PREMIER dans l'ordre de `git worktree list`, et
//   `candidates` les liste TOUS : l'outil constate l'ambiguïté, le skill
//   l'arbitre (D4, specs/skill-125.md) ;
// - same-repo, AVEC `worktreePath` (désambiguïsation) : les candidats sont
//   FILTRÉS sur ce chemin (`normalizePath`). Un chemin qui n'en fait pas
//   partie → `found: false` — une faute de recopie mène à un arrêt, jamais au
//   mauvais arbre ;
// - cross-repo : `worktreePath` est REQUIS (le skill l'a créé, Étape 5.7) ; on
//   ne scanne PAS — on vérifie la plage de CE worktree. Absent → ERREUR LEVÉE
//   (contrat violé par l'appelant, D3 cas g — distinct d'un found:false, qui
//   décrit un état de données légitime).
// `candidates` est un tableau de chemins `toPosixPath`, jamais `null`.
export function locateImplementer({ sessionRoot, ticketId, mode, worktreePath, ref = 'main' }) {
  const run = defaultRun;
  if (mode === 'cross-repo') {
    if (!worktreePath) {
      throw new Error(
        'locateImplementer: --worktree est requis en mode cross-repo (Étape 5.7 du skill).'
      );
    }
    // Le worktree d'abord, la ref ensuite : en cross-repo, la ref se résout
    // DANS ce worktree. S'il a disparu (ou n'est pas un dépôt, ou n'a aucun
    // commit), le `rev-parse` de la ref échouerait aussi, et la cause se lirait
    // « la ref » alors que c'est le worktree qui manque (finding 1 de la revue
    // SKILL-166). → `found: false`, `refError: null` : « worktree disparu ».
    if (resolveCommit(worktreePath, 'HEAD', run).sha === null) return notFound();
    const refError = refErrorAt(worktreePath, ref, run);
    if (refError !== null) return notFound(refError);
    if (!isCandidate(worktreePath, ticketId, ref, run)) return notFound();
    return foundAt(worktreePath, [toPosixPath(worktreePath)]);
  }

  const refError = refErrorAt(sessionRoot, ref, run);
  if (refError !== null) return notFound(refError);
  let candidats = gitWorktreeRoots(sessionRoot).filter((w) => isCandidate(w, ticketId, ref, run));
  if (worktreePath) {
    const voulu = normalizePath(worktreePath);
    candidats = candidats.filter((w) => normalizePath(w) === voulu);
  }
  if (candidats.length === 0) return notFound();
  return foundAt(candidats[0], candidats.map(toPosixPath));
}

// --- SKILL-234 : le checkout principal, constaté en UN endroit --------------

/**
 * checkoutPrincipal(root, run) → chemin POSIX | null
 *
 * La PREMIÈRE entrée de `git worktree list --porcelain` du dépôt de `root` —
 * la définition que portait la prose de `/sdd-run-lot` (§ Étape 0). Les
 * statuts se relisent là, jamais dans un worktree : après un `/send`, un
 * worktree porte l'état d'avant le ticket.
 *
 * ⚠️ `tools/flow/send.mjs` garde SA définition (l'entrée `refs/heads/main`) :
 * son fast-forward exige `main` extrait. Les deux coïncident tant que le
 * checkout principal est sur `main` (D1, specs/skill-234.md).
 *
 * `null` quand git ne rend rien d'exploitable (racine hors dépôt) — un
 * constat ; une panne d'outillage (`res.error`) remonte en exception
 * (`runGit`). `--no-optional-locks` : le checkout lu peut être live.
 */
export function checkoutPrincipal(root, run = defaultRun) {
  const g = runGit(root, ['--no-optional-locks', 'worktree', 'list', '--porcelain'], run);
  if (g.status !== 0) return null;
  const ligne = g.stdout.split(/\r?\n/).find((l) => l.startsWith('worktree '));
  if (!ligne) return null;
  const p = ligne.slice('worktree '.length).trim();
  return p ? toPosixPath(p) : null;
}

// --- SKILL-234 : dépendances (D2) — UN lecteur, deux appelants -------------
//
// Les motifs avaient leur domicile dans la prose de `commands/sdd-run-ticket.md`
// § Étape 4, que `/sdd-run-lot` § Étape 2.5 renvoyait. Ils vivent ICI désormais :
// les deux skills appellent le verbe `deps`. Deux copies (prose + code)
// divergeraient.
//
// Motifs de corps (D2) : `**Dépend de** : X`, `Dépend de : X`, `Dépend de X`,
// `⛔ **Bloqué** par X` — et le champ de frontmatter `blockedBy: A, B`.
// ⛔ La section `## Dépend de` que génère `ticket-brief.ts` (backlog-cli)
// N'EST PAS un motif : l'ajouter serait un changement de comportement à part.
//
// Grammaire d'un id capturé : `[A-Z][A-Z0-9]*(?:-[A-Z][A-Z0-9]*)*-[0-9]+` (un
// ou plusieurs segments commençant par une lettre, le dernier numérique :
// `FOO-01`, `DECK-VERSION-WIZARD-76`), HORS d'un span de code et d'un bloc
// clôturé — un placeholder (`SCOPE-NN`, `TICKET-X`, `DECK-VERSION-WIZARD-NN`)
// ne matche pas, une citation de motif dans la prose non plus.

const ID_SOURCE = '[A-Z][A-Z0-9]*(?:-[A-Z][A-Z0-9]*)*-[0-9]+';
const ID_SEUL = new RegExp(`^${ID_SOURCE}$`);
const ID_PARTOUT = new RegExp(`${ID_SOURCE}(?![A-Za-z0-9])`, 'g');
// Après retrait des spans de code et des marques `*`, `[`, `]` : le motif,
// un `:` optionnel, puis une LISTE d'ids (`A`, `A, B`, `A + B`, `A et B`).
const MOTIF_CORPS = new RegExp(
  `(?:Dépend de|Bloqué par)\\s*:?\\s*(${ID_SOURCE}(?:\\s*(?:,|\\+|et)\\s*${ID_SOURCE})*)(?![A-Za-z0-9-])`,
  'g'
);
const CLOTURE = /^\s*(```|~~~)/;
const STATUTS_LIVRES = new Set(['merged', 'shipped']);

// Retire les spans de code d'une ligne (CommonMark : une course de N backticks
// se ferme sur la prochaine course d'EXACTEMENT N backticks). Une course sans
// fermante reste littérale.
function retirerSpansDeCode(ligne) {
  let out = '';
  let i = 0;
  while (i < ligne.length) {
    if (ligne[i] !== '`') {
      out += ligne[i];
      i += 1;
      continue;
    }
    let n = 0;
    while (ligne[i + n] === '`') n += 1;
    let j = i + n;
    let ferme = -1;
    while (j < ligne.length) {
      if (ligne[j] !== '`') {
        j += 1;
        continue;
      }
      let m = 0;
      while (ligne[j + m] === '`') m += 1;
      if (m === n) {
        ferme = j;
        break;
      }
      j += m;
    }
    if (ferme === -1) {
      out += ligne.slice(i, i + n);
      i += n;
      continue;
    }
    out += ' ';
    i = ferme + n;
  }
  return out;
}

function corpsDe(content) {
  const m = /^---\r?\n[\s\S]*?\r?\n---[^\n]*(?:\n|$)/.exec(content);
  return m ? content.slice(m[0].length) : content;
}

/**
 * lireDependances(root, id) → string[] | null
 *
 * Les ids dont dépend le ticket `id` de `root` : le champ `blockedBy` du
 * frontmatter (liste `A, B`), puis les motifs du corps (D2), dans l'ordre
 * d'apparition, sans doublon. `null` si le ticket est introuvable dans `root`.
 */
export function lireDependances(root, id) {
  const t = resolveTicket(root, id);
  if (!t) return null;
  const vus = [];
  const ajouter = (x) => {
    if (x !== id && !vus.includes(x)) vus.push(x);
  };
  for (const brut of String(t.blockedBy || '').replace(/[[\]]/g, '').split(',')) {
    const v = brut.trim().replace(/^(['"])(.*)\1$/, '$2');
    if (ID_SEUL.test(v)) ajouter(v);
  }
  let content;
  try {
    content = fs.readFileSync(path.join(root, t.file), 'utf8');
  } catch {
    return vus;
  }
  let dansCloture = false;
  for (const ligne of corpsDe(content).split(/\r?\n/)) {
    if (CLOTURE.test(ligne)) {
      dansCloture = !dansCloture;
      continue;
    }
    if (dansCloture) continue;
    const propre = retirerSpansDeCode(ligne).replace(/[*[\]]/g, '');
    for (const m of propre.matchAll(MOTIF_CORPS)) {
      for (const x of m[1].matchAll(ID_PARTOUT)) ajouter(x[0]);
    }
  }
  return vus;
}

/**
 * classerDependances({ id, lot, bloqueurs }) → [{ bloqueur, statut, regime, racine, souci }]
 *
 * La table de l'Étape 2.5 de `/sdd-run-lot`, en code. `bloqueurs` porte, par
 * bloqueur, le statut RELU (`null` : introuvable) et la racine où il l'a été.
 * Régimes, évalués dans cet ordre :
 *   - `introuvable` (souci) — statut inconnu, pas nécessairement non livré ;
 *   - `livre` — `merged`/`shipped`, dans le lot ou hors lot, AVANT toute
 *     considération d'ordre (un bloqueur du lot sauté au départ en relève) ;
 *   - `lot-avant` — dans le lot, placé avant l'id : l'Étape 3 le livre d'abord ;
 *   - `ordre-contraire` (souci) — dans le lot, placé après l'id ;
 *   - `non-livre` (souci) — hors lot, tout autre statut.
 * Avec un lot d'un seul id (`/sdd-run-ticket`), aucun bloqueur n'est « dans
 * le lot » : la notion d'ordre disparaît.
 */
export function classerDependances({ id, lot = [id], bloqueurs = [] }) {
  const rang = lot.indexOf(id);
  return bloqueurs.map(({ bloqueur, statut = null, racine = null }) => {
    let regime;
    if (statut === null || statut === undefined) regime = 'introuvable';
    else if (STATUTS_LIVRES.has(statut)) regime = 'livre';
    else {
      const rangBloqueur = lot.indexOf(bloqueur);
      if (rangBloqueur === -1) regime = 'non-livre';
      else if (rangBloqueur < rang) regime = 'lot-avant';
      else regime = 'ordre-contraire';
    }
    const souci = regime === 'introuvable' || regime === 'ordre-contraire' || regime === 'non-livre';
    return { bloqueur, statut: statut ?? null, regime, racine: racine ?? null, souci };
  });
}

// --- SKILL-234 : escalades (D1/D3) — le diff par clé ------------------------
//
// Le format de ligne du verbe `escalations` du CLI backlog
// (`ID · fichier:ligne · titre`, `escalations-cli.ts` de backlog-cli) est un
// CONTRAT entre deux dépôts. Garde de dérive : le test DRV-1 de
// `__tests__/sdd-preflight-coherence.test.js` lance le bundle installé.

const LIGNE_ESCALADE = /^(\S+) · (.+?):(\d+) · (.+)$/;

/**
 * parseEscalationsLine(line) → { id, fichier, ligne, titre } | null
 *
 * `id` est le premier champ, jusqu'au premier ` · ` ; le titre peut lui-même
 * contenir ` · `. Une ligne qui n'a pas cette forme n'est pas une escalade
 * (« aucune escalade ouverte. » compris) → `null`.
 */
export function parseEscalationsLine(line) {
  if (typeof line !== 'string') return null;
  const m = LIGNE_ESCALADE.exec(line.replace(/\r$/, ''));
  if (!m) return null;
  return { id: m[1], fichier: m[2], ligne: Number(m[3]), titre: m[4] };
}

/**
 * diffEscalations(before, after, id) → [{ id, fichier, titre }]
 *
 * Compare deux sorties capturées d'`escalations` par CLÉ — `id`, `fichier`,
 * `titre`, SANS le numéro de ligne : une réécriture de spec décale une
 * escalade préexistante sans l'ouvrir. L'`id` se compare ÉGAL à `id`, jamais
 * « contient » : `SKILL-15` est une sous-chaîne de `SKILL-153`, et un titre
 * peut citer un autre ticket. Rend les clés plus fréquentes après qu'avant,
 * en MULTIENSEMBLE (deux avant, trois après → une nouvelle).
 */
export function diffEscalations(before, after, id) {
  const compter = (texte) => {
    const n = new Map();
    for (const l of String(texte ?? '').split(/\r?\n/)) {
      const e = parseEscalationsLine(l);
      if (!e || e.id !== id) continue;
      const cle = JSON.stringify([e.id, e.fichier, e.titre]);
      n.set(cle, (n.get(cle) || 0) + 1);
    }
    return n;
  };
  const avant = compter(before);
  const nouvelles = [];
  for (const [cle, n] of compter(after)) {
    const [eid, fichier, titre] = JSON.parse(cle);
    for (let k = avant.get(cle) || 0; k < n; k++) nouvelles.push({ id: eid, fichier, titre });
  }
  return nouvelles;
}

// --- CLI --------------------------------------------------------------------

// SKILL-234 (D5) — CHANGEMENT DE CONTRAT : un drapeau inconnu fait échouer en
// `2`. Avant, `parseArgs` le rangeait dans `_` sans échouer (`resolve --ticket
// X --session-root … --bogus` sortait `0`). « Inconnu » s'entend PAR VERBE :
// `VERBES` déclare les drapeaux de chacun, et un drapeau d'un autre verbe est
// inconnu ici. `--ticket` n'est répétable que pour `lot` et `deps` ;
// `resolve`, `locate` et `escalations-diff` le refusent répété, en `2`.
const DRAPEAUX = {
  '--ticket': 'ticket',
  '--session-root': 'sessionRoot',
  '--repo': 'repo',
  '--mode': 'mode',
  '--worktree': 'worktree',
  '--phase': 'phase',
  '--before': 'before',
  '--after': 'after',
};

const VERBES = {
  resolve: { drapeaux: ['--ticket', '--session-root', '--repo'], ticketRepetable: false },
  locate: { drapeaux: ['--ticket', '--mode', '--session-root', '--worktree'], ticketRepetable: false },
  lot: { drapeaux: ['--ticket', '--session-root', '--repo', '--phase'], ticketRepetable: true },
  deps: { drapeaux: ['--ticket', '--session-root', '--repo'], ticketRepetable: true },
  'escalations-diff': { drapeaux: ['--ticket', '--before', '--after'], ticketRepetable: false },
};

const aCle = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

function parseArgs(argv) {
  const out = { _: [], tickets: [], vus: [], inconnus: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (aCle(DRAPEAUX, a)) {
      const valeur = argv[++i];
      out.vus.push(a);
      if (DRAPEAUX[a] === 'ticket') {
        if (valeur !== undefined) out.tickets.push(valeur);
      } else {
        out[DRAPEAUX[a]] = valeur;
      }
    } else if (typeof a === 'string' && a.startsWith('-')) {
      out.inconnus.push(a);
    } else {
      out._.push(a);
    }
  }
  out.ticket = out.tickets[0];
  return out;
}

// stepsFor({ mode, review }) → string[] (SKILL-171, D1/D4). SEUL site du calcul.
// `mode` et `review` sont ceux que `mainResolve` émet (review DÉFAUTÉ). Comparaison
// stricte : toute autre valeur de `review` (`none`, `light`, `Deep`…) → aucun
// fichier de revue ; ne lève jamais. `steps/escalades.md` n'y figure pas (D2) :
// sa condition naît pendant le cycle.
export function stepsFor({ mode, review }) {
  const out = [];
  if (mode === 'cross-repo') out.push('steps/cross-repo.md');
  if (review === 'deep') out.push('steps/review-deep.md');
  return out;
}

const USAGE =
  '✗ Usage : preflight.mjs resolve --ticket <ID> --session-root <chemin> [--repo <chemin>]\n' +
  '       ou preflight.mjs locate --ticket <ID> --mode <same-repo|cross-repo> ' +
  '--session-root <chemin> [--worktree <chemin>]\n' +
  '       ou preflight.mjs lot --ticket <ID> [--ticket <ID>…] --session-root <chemin> ' +
  '[--repo <chemin>] [--phase depart|cycle]\n' +
  '       ou preflight.mjs deps --ticket <ID> [--ticket <ID>…] --session-root <chemin> [--repo <chemin>]\n' +
  '       ou preflight.mjs escalations-diff --ticket <ID> --before <fichier> --after <fichier>\n';

// mainResolve(args) — verbe `resolve` (SKILL-13). INCHANGÉ par SKILL-14 (D4,
// « hors du rewiring ») : même corps, seulement déplacé dans sa propre
// fonction pour que le dispatcher main() puisse brancher sur deux verbes.
// SKILL-150 y ajoute la clé `source` au JSON — aucune autre ne change.
// SKILL-171 y ajoute la clé `steps` (cf. l'en-tête). SKILL-236 (D1/D2) : un id
// ambigu sans `--repo` fait échouer le verbe (code 1), au lieu d'une clé qui
// armait une gate dans deux skills.
//
// SKILL-234 (findings 6 et 7 de sa revue) : le corps est découpé en deux
// fonctions qui rendent des OBJETS — `localiserTicket` (le `--repo`, la racine
// cible, les messages d'échec, composés ici et nulle part ailleurs) et
// `resolution` (tout le JSON) —, que `mainResolve` sérialise. `lot` appelle
// `resolution` sans aller-retour par du texte ; `deps`, qui ne lit que la
// racine cible et le statut, n'appelle que `localiserTicket`. `run` :
// l'injecteur des constats git, `defaultRun` pour `resolve`.
function mainResolve(args) {
  const r = resolution(args);
  if (r.code !== 0) return r;
  return { code: 0, stdout: JSON.stringify(r.out, null, 2) + '\n' };
}

// localiserTicket({ ticket, sessionRoot, repo }, run)
//   → { code: 0, targetRoot, source, alsoInHarness } | { code: 1, stderr }
function localiserTicket({ ticket: id, sessionRoot, repo }, run = defaultRun) {
  let repoFlag = repo || null;

  if (repoFlag) {
    const v = lireGit(repoFlag, ['rev-parse', '--show-toplevel'], run);
    if (!v || v.status !== 0) {
      return {
        code: 1,
        stderr:
          `✗ --repo invalide : ${toPosixPath(repoFlag)} n'est pas un dépôt git ` +
          `(git -C … rev-parse --show-toplevel a échoué).\n`,
      };
    }
    repoFlag = v.stdout.trim();
  }

  const resolved = resolveTargetRoot(sessionRoot, id, repoFlag);
  if (!resolved) {
    if (repoFlag) {
      return {
        code: 1,
        stderr:
          `✗ Ticket ${id} introuvable dans ${toPosixPath(repoFlag)} (--repo).\n` +
          `  Racine scannée : ${toPosixPath(repoFlag)} — et elle seule : --repo désactive la recherche.\n` +
          `  → Mauvaise racine ? relance SANS --repo : le repo sera cherché tout seul.\n`,
      };
    }
    const harness = toPosixPath(harnessRoot());
    return {
      code: 1,
      stderr:
        `✗ Ticket ${id} introuvable (aucun specs/**/*.md avec type: ticket + id: ${id}).\n` +
        `  Racines scannées : ${toPosixPath(sessionRoot)} · ${harness}\n` +
        `  → Le ticket existe-t-il ? (backlog list)\n` +
        `  → Ton worktree de session est-il à jour ? Un ticket créé sur main après le ` +
        `fork de ton worktree y est invisible — git -C "${toPosixPath(sessionRoot)}" rebase main\n` +
        `  → Il vit dans un TROISIÈME repo ? relance avec --repo <chemin absolu>.\n`,
    };
  }

  return { code: 0, ...resolved };
}

// resolution(args, run) → { code: 0, out } | { code, stderr } — le JSON de
// `resolve`, en objet.
function resolution(args, run = defaultRun) {
  if (!args.ticket || !args.sessionRoot) {
    return {
      code: 2,
      stderr: '✗ Arguments requis manquants : --ticket et --session-root.\n',
    };
  }
  const id = args.ticket;
  const sessionRoot = args.sessionRoot;
  const resolved = localiserTicket(args, run);
  if (resolved.code !== 0) return resolved;

  const targetRoot = resolved.targetRoot;
  const info = resolveTicket(targetRoot, id); // garanti non-null (resolveTargetRoot l'a trouvé)
  const mode = determineMode(targetRoot, sessionRoot, run);

  // Id ambigu (SKILL-150 D2 pour le prédicat ; SKILL-236 D1 pour l'issue) : le
  // dépôt serait DEVINÉ — l'id existe dans la session ET dans le harnais, et ce
  // sont deux dépôts git DISTINCTS. Un worktree de `claude-config` en session
  // et le checkout `$HOME/.claude` partagent le même `--git-common-dir` : même
  // dépôt, deux arbres, rien d'ambigu. ⚠️ Un `gitCommonDir` illisible (session
  // hors dépôt git) n'est PAS ambigu — pas de repli sur la comparaison de
  // chemins, à la différence de `determineMode` : un échec fondé sur un constat
  // impossible serait un faux positif. `alsoInHarness` vaut déjà `false` sous
  // `--repo` : l'utilisateur a nommé le dépôt, rien n'est deviné.
  //
  // ⛔ Le contrôle vit ICI, pas dans `localiserTicket` : `deps` localise sans
  // résoudre, et n'échoue pas sur un nom présent dans deux dépôts (§ Portée 1
  // de specs/skill-236.md). `lot` passe par `resolution` et relaie l'échec.
  if (resolved.alsoInHarness) {
    const s = gitCommonDir(sessionRoot, run);
    const harness = harnessRoot();
    const h = gitCommonDir(harness, run);
    if (s !== null && h !== null && normalizePath(s) !== normalizePath(h)) {
      const copie = (root) => toPosixPath(root) + '/' + resolveTicket(root, id).file;
      return {
        code: 1,
        stderr:
          `✗ Ticket ${id} ambigu : présent dans deux dépôts git distincts, et --repo n'a pas été donné.\n` +
          `  Copie de la session    : ${copie(sessionRoot)}\n` +
          `  Copie de $HOME/.claude : ${copie(harness)}\n` +
          `  → Relance avec --repo "${toPosixPath(sessionRoot)}" pour la copie de la session,\n` +
          `    ou --repo "${toPosixPath(harness)}" pour celle de $HOME/.claude.\n`,
      };
    }
  }

  let worktreePath = null;
  let branch = null;
  let worktreeUnderTarget = false;
  let worktreePathFree = true;
  // branchFree : `true` en same-repo, SANS appel git — même régime que
  // worktreePathFree/worktreeUnderTarget dans ce mode (D1, specs/skill-106.md).
  // `branch` y vaut `null` : il n'y a pas de branche dérivée à interroger.
  let branchFree = true;
  if (mode === 'cross-repo') {
    const d = deriveWorktreePath(targetRoot, id, run);
    worktreePath = d.worktreePath;
    branch = d.branch;
    worktreeUnderTarget = d.underTarget;
    worktreePathFree = !fs.existsSync(worktreePath);
    branchFree = branchIsCreatable(targetRoot, branch, run);
  }

  const specPath = info.file;
  const reviewDefaulted = info.review || 'light';
  const out = {
    ticket: id,
    found: true,
    targetRoot: toPosixPath(targetRoot),
    mode,
    // SKILL-150 : `source` (`session` | `harness` | `flag`) n'atteignait jamais
    // le JSON.
    source: resolved.source,
    specPath,
    absoluteSpecPath: toPosixPath(targetRoot) + '/' + specPath,
    status: info.status,
    model: info.model,
    effort: info.effort,
    // review absent → défaut `light` posé ICI, dans le consommateur (main), pas
    // dans la donnée (resolveTicket rend le champ vide).
    review: reviewDefaulted,
    steps: stepsFor({ mode, review: reviewDefaulted }),
    worktreePath,
    branch,
    // SKILL-179 (D1) : fraîcheur de `targetRoot` contre `main`, CONSTATÉE ici,
    // décidée par le skill (commands/mature.md § Étape 1).
    freshness: freshnessOf(targetRoot, run),
    guards: {
      specOnMain: checkSpecOnMain(targetRoot, specPath, run),
      statusGate: statusGate(info.status),
      worktreePathFree,
      worktreeUnderTarget,
      branchFree,
    },
  };
  return { code: 0, out };
}

// mainLocate(args) — verbe `locate` (SKILL-14, D2). Valide les arguments CLI
// puis délègue à locateImplementer (fonction pure, testée séparément) ; ne
// recalcule rien à la main. SKILL-166 : `--worktree` est transmis aussi en
// same-repo (désambiguïsation), et le JSON porte `candidates` et `refError`.
// Pas de `--ref` : la valeur par défaut de `locateImplementer` s'applique.
function mainLocate(args) {
  if (!args.ticket || !args.mode || !args.sessionRoot) {
    return {
      code: 2,
      stderr:
        '✗ Arguments requis manquants : --ticket, --mode et --session-root sont ' +
        'tous les trois obligatoires pour `locate`.\n',
    };
  }
  if (args.mode !== 'same-repo' && args.mode !== 'cross-repo') {
    return {
      code: 2,
      stderr: `✗ --mode invalide : "${args.mode}" (attendu same-repo ou cross-repo).\n`,
    };
  }
  if (args.mode === 'cross-repo' && !args.worktree) {
    return {
      code: 2,
      stderr: '✗ --worktree est requis en mode cross-repo.\n',
    };
  }

  let result;
  try {
    result = locateImplementer({
      sessionRoot: args.sessionRoot,
      ticketId: args.ticket,
      mode: args.mode,
      worktreePath: args.worktree || null,
    });
  } catch (e) {
    return { code: 1, stderr: `✗ ${e.message}\n` };
  }

  const out = {
    ticket: args.ticket,
    found: result.found,
    worktree: result.worktree,
    sha: result.sha,
    commitSubject: result.commitSubject,
    candidates: result.candidates,
    refError: result.refError,
  };
  return { code: 0, stdout: JSON.stringify(out, null, 2) + '\n' };
}

// --- SKILL-234 : verbes de lot ----------------------------------------------
//
// Doctrine de `gate.mjs` reprise (D1, specs/skill-234.md) : le script
// CONSTATE, le skill ARBITRE — code `0` pour tout constat, même défavorable ;
// `2` sur argument ; `1` sur exception. Aucun champ `stop`/`ok`/`verdict`.
// Toute commande git de `lot` et `deps` passe `--no-optional-locks` : le
// checkout principal peut être live, et `preflight` n'écrit nulle part, pas
// même le verrou de l'index. Le garant en est `sansVerrou`, appliqué à
// l'injecteur à l'entrée de `constatLot` et de `constatDeps` : il couvre aussi
// les commandes de la résolution, qui passent par l'injecteur (`lireGit`).
// Une commande git lancée hors de l'injecteur échapperait à la fois à ce
// drapeau et à LOT-13/DEP-12, qui le tracent.

// L'injecteur `run`, dont toute commande git reçoit `--no-optional-locks`
// (une seule fois, s'il ne le porte pas déjà).
function sansVerrou(run) {
  return (cmd, args, opts) =>
    cmd === 'git' && !args.includes('--no-optional-locks')
      ? run(cmd, ['--no-optional-locks', ...args], opts)
      : run(cmd, args, opts);
}

// Le résultat de `resolve` pour un id, en objet, ou son message d'échec TEL
// QUE `resolve` le compose — jamais une seconde formulation.
function resoudre(id, sessionRoot, repo, run) {
  const r = resolution({ ticket: id, sessionRoot, repo }, run);
  if (r.code !== 0) return { json: null, erreur: r.stderr || `✗ resolve ${id} : code ${r.code}\n` };
  return { json: r.out, erreur: null };
}

// Cache du checkout principal par racine, le temps d'un verbe.
function cacheCheckoutPrincipal(run) {
  const cache = new Map();
  return (root) => {
    const k = normalizePath(root);
    if (!cache.has(k)) cache.set(k, checkoutPrincipal(root, run));
    return cache.get(k);
  };
}

// Racines où chercher un ticket, dans l'ordre, sans doublon (forme POSIX).
function racinesUniques(liste) {
  const out = [];
  for (const r of liste) {
    if (!r) continue;
    const p = toPosixPath(r);
    if (!out.some((x) => normalizePath(x) === normalizePath(p))) out.push(p);
  }
  return out;
}

// « Maturation qui n'a pas atteint `main` » : la spec porte un travail que
// `main` n'a pas — modifiée ou non suivie (`status --porcelain`), ou modifiée
// par un commit de la branche absent de `main` (`main..HEAD`, plage de
// `branchRange`, sans objet quand la racine est sur `main`). Une sortie non
// vide suffit. `erreur` : le constat n'a pas pu se faire.
function constatMaturation(racine, specPath, run) {
  const st = runGit(racine, ['--no-optional-locks', 'status', '--porcelain', '--', specPath], run);
  if (st.status !== 0) {
    return { status: null, commits: null, erreur: messageErreur(st, 'status --porcelain') };
  }
  const status = st.stdout.split(/\r?\n/).filter((l) => l.trim() !== '');
  const { range, rangeError } = branchRange(racine, 'main', run, { paths: [specPath], sansVerrou: true });
  return { status, commits: range, erreur: rangeError };
}

// Lance le CLI backlog (`escalations`) comme SOUS-PROCESSUS dans `cwd` — un
// sous-processus n'est pas un import du bundle (en-tête de ce fichier). Rend
// les ids porteurs d'une escalade ouverte, ou l'erreur du lancement.
function porteursEscalade(cwd, run) {
  const bundle = path.join(os.homedir(), '.claude', 'tools', 'backlog', 'backlog.mjs');
  const res = run(process.execPath, [bundle, 'escalations'], { cwd });
  if (!res || res.error || res.status !== 0) {
    const detail = res
      ? (res.error && res.error.message) || (res.stderr || '').trim() || `code ${res.status}`
      : 'spawn sans résultat';
    return { ids: null, erreur: `escalations (dans ${toPosixPath(cwd)}) : ${detail}` };
  }
  const ids = new Set();
  for (const l of String(res.stdout || '').split(/\r?\n/)) {
    const e = parseEscalationsLine(l);
    if (e) ids.add(e.id);
  }
  return { ids, erreur: null };
}

// Régime d'un id selon la phase. `relu` : statut relu (`null` = absent du
// checkout principal ET pas de repli). → [regime, typeAnomalie|null, motif|null]
// ⚠️ La phase `cycle` sert AVANT et APRÈS un cycle (`/sdd-run-lot` § Étape 3,
// points 1 et 6) : ses motifs disent le statut relu, jamais le moment du
// constat (finding 4 de la revue SKILL-234). Ce que le point 6 fait d'un
// `lancer` — un cycle qui n'a pas livré — est décidé par la prose.
function regimeDe(id, phase, relu) {
  if (phase === 'cycle') {
    if (relu === null) {
      return ['anomalie', 'maturation-hors-main', `${id} : absent du checkout principal — maturation qui n'a pas atteint \`main\`.`];
    }
    if (relu === 'todo') return ['lancer', null, null];
    if (STATUTS_LIVRES.has(relu)) return ['saute', null, `${id} : relu \`${relu}\` — sauté.`];
    if (relu === 'maturing') {
      return ['anomalie', 'maturation-hors-main', `${id} : relu \`maturing\` — maturation qui n'a pas atteint \`main\`.`];
    }
    return ['anomalie', 'statut', `${id} : relu \`${relu}\` — ni \`todo\`, ni livré.`];
  }
  if (relu === 'maturing' || relu === 'todo') return ['dans-la-passe', null, null];
  if (STATUTS_LIVRES.has(relu)) return ['saute', null, `${id} : statut \`${relu}\` au départ — ni maturé ni lancé.`];
  if (relu === 'wip') {
    return ['anomalie', 'statut', `${id} : statut \`wip\` au départ — un cycle est peut-être en cours ailleurs.`];
  }
  if (relu === 'parked' || relu === 'wont') {
    return ['anomalie', 'statut', `${id} : statut \`${relu}\` au départ — un engagement, pas un cycle.`];
  }
  return ['anomalie', 'statut', `${id} : statut \`${relu}\` inconnu au départ.`];
}

/**
 * constatLot({ tickets, sessionRoot, repo, phase, run }) → JSON du verbe `lot`
 *
 * L'Étape 0 de `/sdd-run-lot` entière (`phase: 'depart'`), ou la relecture de
 * son Étape 3 (`phase: 'cycle'`). Par id, dans l'ordre donné : le résultat de
 * `resolve` (ou son message d'échec), le statut relu dans le checkout
 * principal — au départ, un id absent de ce checkout prend le statut de la
 * résolution ; au cycle, c'est une anomalie —, le constat de maturation hors
 * `main` (id lu `todo` par la résolution), le régime et son motif. Au niveau
 * du lot : `targetRoot` commun (ou `null` et une anomalie `multi-depots`),
 * `checkoutPrincipal`, `anomalies`, et `aMaturer` (départ seulement : les
 * `maturing`, plus les `todo` porteurs d'une escalade ouverte ; `null` au cycle).
 * Par id, `escaladeOuverte` (départ, `todo` de la passe et sautés ; `null`
 * ailleurs) : le récap final du skill signale un sauté porteur.
 */
export function constatLot({ tickets, sessionRoot, repo = null, phase = 'depart', run: runBrut = defaultRun }) {
  const run = sansVerrou(runBrut);
  const cpDe = cacheCheckoutPrincipal(run);
  const anomalies = [];
  const entrees = tickets.map((id) => {
    const { json, erreur } = resoudre(id, sessionRoot, repo, run);
    const e = {
      ticket: id,
      resolve: json,
      resolveError: erreur,
      statutResolution: json ? json.status : null,
      statutRelu: null,
      statutSource: null,
      maturationHorsMain: null,
      regime: null,
      motif: null,
      escaladeOuverte: null,
    };
    if (!json) {
      e.regime = 'anomalie';
      e.motif = erreur;
      anomalies.push({ type: 'introuvable', ticket: id, message: erreur });
      return e;
    }
    const cp = cpDe(json.targetRoot);
    const relu = cp ? resolveTicket(cp, id) : null;
    if (relu) {
      e.statutRelu = relu.status;
      e.statutSource = 'checkout-principal';
    } else if (phase === 'depart') {
      e.statutRelu = json.status;
      e.statutSource = 'resolution';
    }
    if (json.status === 'todo') e.maturationHorsMain = constatMaturation(json.targetRoot, json.specPath, run);
    const m = e.maturationHorsMain;
    let type;
    if (m && m.erreur) {
      type = 'constat-git';
      e.motif = `${id} : constat de maturation hors \`main\` impossible — ${m.erreur}`;
    } else if (m && (m.status.length > 0 || m.commits.length > 0)) {
      type = 'maturation-hors-main';
      e.motif =
        `${id} : maturation qui n'a pas atteint \`main\` — ${json.specPath} porte un travail que ` +
        `\`main\` n'a pas (status --porcelain : ${m.status.length} ligne(s) ; main..HEAD : ` +
        `${m.commits.length} commit(s)).`;
    }
    if (type) {
      e.regime = 'anomalie';
    } else {
      let motif;
      [e.regime, type, motif] = regimeDe(id, phase, e.statutRelu);
      e.motif = motif;
    }
    if (e.regime === 'anomalie') anomalies.push({ type, ticket: id, message: e.motif });
    return e;
  });

  const resolus = entrees.filter((e) => e.resolve);
  const racines = racinesUniques(resolus.map((e) => e.resolve.targetRoot));
  let targetRoot = null;
  if (racines.length === 1) targetRoot = racines[0];
  if (racines.length > 1) {
    const detail = racines
      .map((r) => {
        const ids = resolus
          .filter((e) => normalizePath(e.resolve.targetRoot) === normalizePath(r))
          .map((e) => e.ticket);
        return `${r} (${ids.join(', ')})`;
      })
      .join(' · ');
    anomalies.push({
      type: 'multi-depots',
      ticket: null,
      message: `Lot multi-dépôts : ${detail} — un lot est mono-dépôt (commands/mature.md, § Étape 1).`,
    });
  }

  // Escalades (départ seulement) : lues pour les `todo` de la passe — c'est le
  // calcul de `aMaturer` — et pour les sautés, que le récap final signale
  // quand ils portent une escalade ouverte (§ Récap final du skill). Une fois
  // par checkout principal ; `escaladeOuverte` reste `null` là où rien n'a été
  // lu, ou si la lecture a échoué (anomalie `escalations`).
  let aMaturer = null;
  if (phase === 'depart') {
    const lus = new Map();
    for (const e of entrees) {
      const aLire = (e.regime === 'dans-la-passe' && e.statutRelu === 'todo') || e.regime === 'saute';
      if (!aLire) continue;
      const cwd = cpDe(e.resolve.targetRoot) || e.resolve.targetRoot;
      const k = normalizePath(cwd);
      if (!lus.has(k)) {
        const r = porteursEscalade(cwd, run);
        lus.set(k, r);
        if (r.erreur) anomalies.push({ type: 'escalations', ticket: null, message: r.erreur });
      }
      const r = lus.get(k);
      if (r.ids) e.escaladeOuverte = r.ids.has(e.ticket);
    }
    aMaturer = entrees
      .filter((e) => e.regime === 'dans-la-passe')
      .filter((e) => e.statutRelu === 'maturing' || (e.statutRelu === 'todo' && e.escaladeOuverte === true))
      .map((e) => e.ticket);
  }

  return {
    verb: 'lot',
    phase,
    tickets: entrees,
    targetRoot,
    checkoutPrincipal: targetRoot ? cpDe(targetRoot) : null,
    anomalies,
    aMaturer,
  };
}

/**
 * constatDeps({ tickets, sessionRoot, repo, run }) → JSON du verbe `deps`
 *
 * Par id, dans l'ordre donné : son statut relu dans le checkout principal (au
 * repli de la résolution s'il en est absent). Avec plusieurs ids (forme du
 * lot), seuls les `todo` sont contrôlés, les autres sortent `non-controle` avec
 * leur statut ; avec un seul, il l'est quel que soit son statut. La spec se lit
 * dans le checkout principal. Le statut d'un bloqueur se relit dans le
 * checkout principal de SON dépôt, cherché dans l'ordre racine cible, racine
 * de session, `$HOME/.claude` — premier trouvé retenu ; sinon `introuvable`,
 * avec les racines scannées. `soucis` : l'agrégat des régimes « souci », dans
 * l'ordre du lot, chaque ligne avec le statut relu du bloqueur.
 *
 * Un id se LOCALISE (`localiserTicket` : `--repo`, racine cible, message
 * d'échec de `resolve`) — il ne se RÉSOUT pas : `deps` ne lit que la racine
 * cible et le statut, pas les gardes de `resolve` (finding 7 de la revue).
 */
export function constatDeps({ tickets, sessionRoot, repo = null, run: runBrut = defaultRun }) {
  const run = sansVerrou(runBrut);
  const cpDe = cacheCheckoutPrincipal(run);
  // Plusieurs `--ticket` (forme du lot) : seuls les `todo` sont contrôlés. Un
  // seul (forme de `/sdd-run-ticket`) : l'id l'est quel que soit son statut —
  // un `wip` relancé après confirmation garde son contrôle (escalade E1).
  const formeLot = tickets.length > 1;
  const entrees = [];
  const soucis = [];
  for (const id of tickets) {
    const loc = localiserTicket({ ticket: id, sessionRoot, repo }, run);
    if (loc.code !== 0) {
      entrees.push({ ticket: id, statut: null, regime: 'non-controle', resolveError: loc.stderr, racinesScannees: [], dependances: [] });
      continue;
    }
    const cible = toPosixPath(loc.targetRoot);
    const cp = cpDe(cible);
    const relu = cp ? resolveTicket(cp, id) : null;
    const statut = relu ? relu.status : resolveTicket(cible, id).status;
    const racines = racinesUniques([cible, sessionRoot, harnessRoot()]);
    if (formeLot && statut !== 'todo') {
      entrees.push({ ticket: id, statut, regime: 'non-controle', resolveError: null, racinesScannees: racines, dependances: [] });
      continue;
    }
    const ids = lireDependances(relu ? cp : cible, id) || [];
    const bloqueurs = ids.map((b) => {
      for (const r of racines) {
        const cpr = cpDe(r);
        for (const lieu of cpr ? [cpr, r] : [r]) {
          const t = resolveTicket(lieu, b);
          if (t) return { bloqueur: b, statut: t.status, racine: toPosixPath(lieu) };
        }
      }
      return { bloqueur: b, statut: null, racine: null };
    });
    const dependances = classerDependances({ id, lot: tickets, bloqueurs });
    entrees.push({ ticket: id, statut, regime: 'controle', resolveError: null, racinesScannees: racines, dependances });
    for (const d of dependances) {
      if (!d.souci) continue;
      const ligne = { ticket: id, bloqueur: d.bloqueur, motif: d.regime, statut: d.statut ?? 'introuvable' };
      if (d.regime === 'introuvable') ligne.racinesScannees = racines;
      soucis.push(ligne);
    }
  }
  return { verb: 'deps', tickets: entrees, soucis };
}

function mainLot(args, run) {
  if (args.tickets.length === 0 || !args.sessionRoot) {
    return {
      code: 2,
      stderr: '✗ Arguments requis manquants : --ticket (au moins un) et --session-root, pour `lot`.\n',
    };
  }
  if (args.vus.includes('--phase') && args.phase === undefined) {
    return { code: 2, stderr: '✗ --phase sans valeur (attendu depart ou cycle).\n' };
  }
  const phase = args.phase === undefined ? 'depart' : args.phase;
  if (phase !== 'depart' && phase !== 'cycle') {
    return { code: 2, stderr: `✗ --phase invalide : "${phase}" (attendu depart ou cycle).\n` };
  }
  try {
    const out = constatLot({ tickets: args.tickets, sessionRoot: args.sessionRoot, repo: args.repo || null, phase, run });
    return { code: 0, stdout: JSON.stringify(out, null, 2) + '\n' };
  } catch (e) {
    return { code: 1, stderr: `✗ ${e.message}\n` };
  }
}

function mainDeps(args, run) {
  if (args.tickets.length === 0 || !args.sessionRoot) {
    return {
      code: 2,
      stderr: '✗ Arguments requis manquants : --ticket (au moins un) et --session-root, pour `deps`.\n',
    };
  }
  try {
    const out = constatDeps({ tickets: args.tickets, sessionRoot: args.sessionRoot, repo: args.repo || null, run });
    return { code: 0, stdout: JSON.stringify(out, null, 2) + '\n' };
  } catch (e) {
    return { code: 1, stderr: `✗ ${e.message}\n` };
  }
}

// Une capture d'`escalations` : la redirection d'un shell peut l'avoir écrite
// en UTF-16 (PowerShell 5.1) ou avec un BOM UTF-8 — les deux sont décodés.
function lireCapture(fichier) {
  const buf = fs.readFileSync(fichier);
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) return buf.slice(2).toString('utf16le');
  const s = buf.toString('utf8');
  return s.charCodeAt(0) === 0xfeff ? s.slice(1) : s;
}

// Le CLI rend TOUJOURS au moins une ligne : une escalade, ou celle-ci (sans
// `--all`, la seule forme que la passe capture). Une capture qui n'en porte
// aucune n'est pas une sortie d'`escalations` — un CLI en échec, redirigé, en
// laisse une vide — et se lirait « aucune escalade nouvelle » (finding 5 de
// la revue SKILL-234). Garde de dérive : DRV-2.
const SANS_ESCALADE = 'aucune escalade ouverte.';

function captureReconnue(texte) {
  return String(texte)
    .split(/\r?\n/)
    .some((l) => l.trim() === SANS_ESCALADE || parseEscalationsLine(l) !== null);
}

function mainEscalationsDiff(args) {
  if (!args.ticket || !args.before || !args.after) {
    return {
      code: 2,
      stderr:
        '✗ Arguments requis manquants : --ticket, --before et --after sont tous les trois ' +
        'obligatoires pour `escalations-diff`.\n',
    };
  }
  const captures = {};
  for (const [cle, fichier] of [['before', args.before], ['after', args.after]]) {
    try {
      captures[cle] = lireCapture(fichier);
    } catch (e) {
      return {
        code: 1,
        stderr: `✗ Capture d'escalations illisible (--${cle}) : ${toPosixPath(fichier)} — ${e.code || e.message}\n`,
      };
    }
    if (!captureReconnue(captures[cle])) {
      return {
        code: 1,
        stderr:
          `✗ Capture d'escalations sans aucune ligne d'\`escalations\` (--${cle}) : ${toPosixPath(fichier)} — ` +
          `ni escalade, ni « ${SANS_ESCALADE} » : le CLI a-t-il échoué ?\n`,
      };
    }
  }
  const out = {
    verb: 'escalations-diff',
    ticket: args.ticket,
    nouvelles: diffEscalations(captures.before, captures.after, args.ticket),
  };
  return { code: 0, stdout: JSON.stringify(out, null, 2) + '\n' };
}

// main(argv, run) → {code, stdout?, stderr?}
// Dispatcher : branche sur `args._[0]` (`resolve`, `locate` ; `lot`, `deps`,
// `escalations-diff` depuis SKILL-234). Compose les fonctions pures, émet le
// JSON, gère codes de sortie et messages d'erreur découvrables. Ne fait AUCUN
// process.exit ni console.log directement (testabilité) — le wrapper CLI en bas
// s'en charge. `run` (injecteur, SKILL-234) ne sert qu'à `lot` et `deps` ;
// `resolve` et `locate` ne le lisent pas.
export function main(argv, run = defaultRun) {
  const args = parseArgs(argv);
  const verb = args._[0];
  if (!aCle(VERBES, verb)) return { code: 2, stderr: USAGE };
  const def = VERBES[verb];
  const inconnus = [...new Set([...args.inconnus, ...args.vus.filter((f) => !def.drapeaux.includes(f))])];
  if (inconnus.length > 0) {
    return { code: 2, stderr: `✗ Drapeau inconnu pour \`${verb}\` : ${inconnus.join(', ')}.\n` + USAGE };
  }
  if (args.tickets.length > 1 && !def.ticketRepetable) {
    return {
      code: 2,
      stderr: `✗ --ticket répété : \`${verb}\` n'en prend qu'un (seuls \`lot\` et \`deps\` en acceptent plusieurs).\n`,
    };
  }
  if (verb === 'resolve') return mainResolve(args);
  if (verb === 'locate') return mainLocate(args);
  if (verb === 'lot') return mainLot(args, run);
  if (verb === 'deps') return mainDeps(args, run);
  return mainEscalationsDiff(args);
}

// Wrapper CLI : n'exécute main que si le module est lancé directement (pas
// importé par vitest).
const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
  const r = main(process.argv.slice(2));
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr);
  process.exit(r.code);
}
