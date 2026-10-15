#!/usr/bin/env node
// tools/sdd/gate.mjs — Constats d'orchestrateur de la GATE DE REVUE de
// /sdd-run-ticket (SKILL-125).
//
// Même dossier que `preflight.mjs`, PAS le même fichier : `preflight` est ce
// qui se joue AVANT le lancement (Étapes 0 à 5.7) ; les constats regroupés ici
// se jouent APRÈS, entre deux spawns (Étapes 6.1/6.2, 6.4, 6.6). Ce fichier en
// IMPORTE `locateImplementer` (cf. l'en-tête amendé de cette fonction) et
// `branchRange`. Le contrat de `preflight.mjs` — intact sous SKILL-125 — a été
// ÉTENDU par SKILL-166 (specs/skill-166.md) : `locateImplementer` gagne `ref`
// et rend `candidates`/`refError`, et `branchRange` est le seul calcul de la
// plage `<ref>..HEAD`, auquel `rangeOf` ci-dessous délègue.
//
// ⚠️ FRONTIÈRE (D4, specs/skill-125.md) : ce script CONSTATE, le skill ARBITRE.
// Aucun champ nommé `stop`, `ok`, `abort` ni `verdict`, aucun message d'arrêt :
// les conduites d'arrêt vivent dans `commands/sdd-run-ticket.md`, le fichier que
// l'utilisateur relit. Corollaire sur les CODES DE SORTIE, qui n'est pas un
// détail : un constat DÉFAVORABLE — worktree sale, `headIsShaImpl: false`,
// `ancestry: "unknown-object"`, `rangeError` non nul — sort en **0**, avec le
// champ qui le dit. Seuls sortent en non-zéro les échecs qui ne sont pas des
// constats : **2** pour des arguments manquants, invalides, inconnus ou valués
// sans valeur ; **1** pour une exception ou un `git` introuvable. Faire sortir un
// constat défavorable en non-zéro ramènerait la décision dans l'outil.
//
// ⚠️ AUTONOME (D1) : Node pur, sans dépendance runtime. N'importe RIEN du bundle
// généré du backlog, n'écrit nulle part, ne spawne aucun agent, ne monte aucun
// worktree. Son seul import local est `./preflight.mjs`.
//
// Contrat CLI (D2/D3, specs/skill-125.md) — un verbe par MOMENT du cycle, pas un
// verbe unique (un spawn de relecteur sépare 6.2 de 6.4, un spawn de correcteur
// sépare 6.4 de 6.6) :
//   node tools/sdd/gate.mjs start --ticket <ID> --mode <same-repo|cross-repo> \
//        --session-root <racine_cible> [--worktree <chemin>] [--ref main]
//   node tools/sdd/gate.mjs integrity --worktree <WORKTREE_IMPL> --sha-impl <SHA_IMPL>
//   node tools/sdd/gate.mjs dispositions --worktree <WORKTREE_IMPL> --sha-impl <SHA_IMPL> \
//        [--ref main] [--sha <sha annoncé>] …
// → un seul objet JSON sur stdout ; `null` pour ce qui n'a PAS PU être constaté,
// jamais une valeur inventée. Tout constat impossible porte en plus son champ
// `*Error` : un `null` muet serait indiscernable d'un « rien à signaler ».

import { pathToFileURL } from 'node:url';

import {
  branchRange,
  defaultRun,
  locateImplementer,
  messageErreur,
  resolveCommit,
  runGit,
  toPosixPath,
} from './preflight.mjs';

// --- Exécution de git --------------------------------------------------------
//
// `defaultRun`, `runGit` (le lanceur `git -C <worktree>` par l'injecteur
// `run`, qui N'ABSORBE PAS les pannes d'outillage — frontière de D4),
// `messageErreur` et `resolveCommit` (le PIVOT de D3.4, `rev-parse --verify
// "<rev>^{commit}"`) sont IMPORTÉS de `preflight.mjs`, leur site unique depuis
// SKILL-166 : ils y ont été déplacés, et non recopiés, pour qu'une correction
// de l'un couvre `rangeOf` comme le reste de ce fichier (finding 3 de la revue
// SKILL-166). Leurs commentaires de doctrine y ont suivi. `resolveCommit`
// reste exporté d'ici, comme sous SKILL-125.

export { resolveCommit };

// --- Constats élémentaires ---------------------------------------------------

/**
 * statusOf(worktree, run) → { dirty, output, error }
 *
 * Porte la garde de l'Étape 6.2 (travail non commité : le diff relu ne serait
 * pas celui de `<SHA_IMPL>`) et la moitié « le relecteur a écrit » de 6.4.
 *
 * ⛔ `dirty` ne vaut JAMAIS `false` sur un échec : un chemin qui n'est plus un
 * dépôt rend `dirty: null` ET `error` non nul. C'est ce `null` que la conduite
 * `dirty !== false` du skill existe pour attraper.
 */
export function statusOf(worktree, run = defaultRun) {
  const g = runGit(worktree, ['status', '--porcelain'], run);
  if (g.status !== 0) {
    return { dirty: null, output: '', error: messageErreur(g, 'status --porcelain') };
  }
  // Seuls les sauts de ligne FINAUX sont retirés : `--porcelain` encode l'état
  // dans les deux premières colonnes (` M`, `??`), qu'un `trim()` mangerait.
  const output = g.stdout.replace(/[\r\n]+$/, '');
  return { dirty: output.length > 0, output, error: null };
}

/**
 * headOf(worktree, run) → { head, error }
 *
 * `git rev-parse HEAD` — l'autre moitié du contrôle d'intégrité de 6.4.
 * ⚠️ Le code de sortie est lu AVANT stdout : mesuré, un dépôt sans commit écrit
 * quand même la chaîne « HEAD » sur stdout tout en sortant en 128.
 */
export function headOf(worktree, run = defaultRun) {
  const g = runGit(worktree, ['rev-parse', 'HEAD'], run);
  if (g.status !== 0) return { head: null, error: messageErreur(g, 'rev-parse HEAD') };
  return { head: g.stdout.trim(), error: null };
}

/**
 * ancestryOf(worktree, shaImpl, run) → { ancestry, ancestryError, shaImplKnown,
 * shaImplResolved }
 *
 * `ancestry` ∈ `"ancestor"` | `"not-ancestor"` | `"unknown-object"` | `"error"`.
 *
 * SECONDE RÉFÉRENCE TOUJOURS `HEAD` (D3.1), jamais `--ref` : la seule fonction
 * de ce prédicat est de dire « est-ce que j'interroge le bon arbre ». Le câbler
 * sur `main` rendrait `"not-ancestor"` à CHAQUE cycle nominal, `<SHA_IMPL>`
 * n'étant jamais dans `main`. La plage, elle, se calcule contre `--ref`
 * (`rangeOf` ci-dessous) — deux références distinctes, jamais confondues.
 *
 * ⛔ LE TRIAGE NE LIT JAMAIS stderr (D3.2). Mesuré sur git 2.53.0.windows.2 :
 * `merge-base --is-ancestor <sha long inconnu> HEAD` rend `fatal: Not a valid
 * commit name …`, tandis qu'un sha COURT inconnu et une RÉFÉRENCE CIBLE ABSENTE
 * rendent tous deux `fatal: Not a valid object name …` — trois cas distincts,
 * deux messages, aucun discriminant. D'où la PRÉ-RÉSOLUTION par
 * `rev-parse --verify`, qui décide avant tout `merge-base`. Rejouable :
 *   git merge-base --is-ancestor abc1234 HEAD
 *   git merge-base --is-ancestor HEAD nosuchref
 *
 * ⛔ COMMENTAIRE CROISÉ — ne PAS « harmoniser » avec `tools/review-log/write.mjs`
 * (`runIsAncestor`, l. 1402), qui RABAT le 128 en `verified: false` par doctrine
 * documentée (SKILL-56 : un commit absent de la base d'objets n'est atteignable
 * de nulle part, ce n'est pas une mesure impossible). Ce rabattement est
 * l'INVERSE de ce que la garde de l'Étape 6.6 exige ici : `"unknown-object"` doit
 * rester DISTINCT de `"not-ancestor"`, sans quoi un `<WORKTREE_IMPL>` mal résolu
 * ferait certifier le `HEAD` d'un arbre étranger comme la correction annoncée.
 * Les deux doctrines sont justes, chacune chez elle ; un ticket qui les
 * unifierait effacerait la distinction en croyant réparer une incohérence.
 */
export function ancestryOf(worktree, shaImpl, run = defaultRun) {
  const impl = resolveCommit(worktree, shaImpl, run);
  if (impl.sha === null) {
    // `ancestryError` reste NUL ici : le constat a bien eu lieu, et il est
    // affirmatif — cet objet est inconnu du dépôt. `shaImplKnown: false` porte
    // l'information. `ancestryError` est réservé au constat IMPOSSIBLE.
    return {
      ancestry: 'unknown-object',
      ancestryError: null,
      shaImplKnown: false,
      shaImplResolved: null,
    };
  }
  const head = resolveCommit(worktree, 'HEAD', run);
  if (head.sha === null) {
    return {
      ancestry: 'error',
      ancestryError: head.error,
      shaImplKnown: true,
      shaImplResolved: impl.sha,
    };
  }
  const g = runGit(worktree, ['merge-base', '--is-ancestor', impl.sha, 'HEAD'], run);
  const base = { shaImplKnown: true, shaImplResolved: impl.sha };
  if (g.status === 0) return { ancestry: 'ancestor', ancestryError: null, ...base };
  if (g.status === 1) return { ancestry: 'not-ancestor', ancestryError: null, ...base };
  return {
    ancestry: 'error',
    ancestryError: messageErreur(g, 'merge-base --is-ancestor'),
    ...base,
  };
}

/**
 * rangeOf(worktree, ref, run) → { range, rangeError }
 *
 * L'ENSEMBLE LÉGITIME : les commits propres à la branche du ticket, calculés
 * contre `ref` (défaut `main`) — jamais contre `<SHA_IMPL>`, qu'un amend ou un
 * rebase périme en silence (SKILL-80).
 *
 * ⛔ `--format=%H %s`, JAMAIS `--oneline` : celui-ci abrège le SHA, qui
 * deviendrait incomparable aux `resolved` de `describeAnnounced` (D3.4).
 *
 * ⛔ `range: null` sur échec, jamais `[]` : une plage VIDE (rien à corriger) et
 * une plage NON CALCULÉE sont deux faits différents, et `rangeError` dit lequel.
 *
 * SKILL-166 (§ Portée 1) : DÉLÈGUE à `branchRange` de `preflight.mjs`, le SEUL
 * site qui calcule la plage — celle qui localise (`locateImplementer`) est donc
 * celle que `start` mesure. Contrat de retour inchangé, injecteur `run`
 * transmis, panne d'outillage toujours remontée en exception.
 */
export function rangeOf(worktree, ref, run = defaultRun) {
  return branchRange(worktree, ref, run);
}

/**
 * describeAnnounced(worktree, shas, range, shaImpl, run) → entrées, une par SHA
 * annoncé, DANS L'ORDRE REÇU (la correspondance ligne à ligne avec la table de
 * l'implémenteur est ce qui rend le contrôle lisible).
 *
 * Chaque entrée : { sha, known, resolved, inRange, isShaImpl, subject, stat,
 * error }.
 *
 * - `inRange` et `isShaImpl` comparent QUARANTE caractères à quarante
 *   caractères — jamais un préfixe, jamais une chaîne recopiée (D3.4).
 * - `isShaImpl` est INDÉPENDANT d'`inRange` : `<SHA_IMPL>` appartient
 *   légitimement à la plage tant que le commit relu reste atteignable, et il
 *   n'est pourtant jamais une correction — c'est le commit RELU, celui dont les
 *   findings sont sortis. Le réannoncer est la disposition mensongère la plus
 *   facile à produire.
 * - `shaImpl` irrésoluble → `isShaImpl: null`, JAMAIS `false` : « ce n'est pas
 *   le commit relu » serait une affirmation que rien ne fonde.
 * - `subject` et `stat` sortent du SHA ANNONCÉ, jamais de la pointe : celle-ci
 *   ne porte le bon commit que par coïncidence — un `chore(backlog): new <id>`
 *   licite l'occupe, et le contrôle conclurait « zéro correction » sur un
 *   travail correct (SKILL-80, § Symptôme).
 *
 * ⚠️ `range` à `null` (plage NON CALCULÉE) rend `inRange: false` pour tout le
 * monde. C'est assumé et nommé : le skill STOPPE sur `rangeError` non nul —
 * sans cette conduite, l'orchestrateur accuserait l'implémenteur de dispositions
 * mensongères sur un défaut d'outillage (D6, « deux conduites neuves »).
 */
export function describeAnnounced(worktree, shas, range, shaImpl, run = defaultRun) {
  const impl = resolveCommit(worktree, shaImpl, run);
  const dansLaPlage = new Set((range || []).map((e) => e.sha));
  return (shas || []).map((brut) => {
    const r = resolveCommit(worktree, brut, run);
    if (r.sha === null) {
      return {
        sha: brut,
        known: false,
        resolved: null,
        inRange: false,
        isShaImpl: impl.sha === null ? null : false,
        subject: null,
        stat: null,
        error: r.error,
      };
    }
    const g = runGit(worktree, ['show', '--stat', '--format=%s', r.sha], run);
    let subject = null;
    let stat = null;
    let error = null;
    if (g.status !== 0) {
      error = messageErreur(g, `show --stat ${brut}`);
    } else {
      // `show --stat --format=%s` rend le sujet en première ligne, puis le
      // diffstat après une ligne vide (mesuré).
      const sortie = g.stdout.replace(/\r\n/g, '\n');
      const saut = sortie.indexOf('\n');
      subject = (saut === -1 ? sortie : sortie.slice(0, saut)).trim();
      stat = saut === -1 ? '' : sortie.slice(saut + 1).trim();
    }
    return {
      sha: brut,
      known: true,
      resolved: r.sha,
      inRange: dansLaPlage.has(r.sha),
      isShaImpl: impl.sha === null ? null : r.sha === impl.sha,
      subject,
      stat,
      error,
    };
  });
}

// --- CLI ---------------------------------------------------------------------

const USAGE =
  '✗ Usage : gate.mjs start --ticket <ID> --mode <same-repo|cross-repo> ' +
  '--session-root <chemin> [--worktree <chemin>] [--ref <ref>]\n' +
  '       ou gate.mjs integrity --worktree <chemin> --sha-impl <SHA>\n' +
  '       ou gate.mjs dispositions --worktree <chemin> --sha-impl <SHA> ' +
  '[--ref <ref>] [--sha <sha annoncé>] …\n';

// Drapeaux VALUÉS scalaires : nom du drapeau → clé du résultat.
const VALUES = {
  '--ticket': 'ticket',
  '--mode': 'mode',
  '--session-root': 'sessionRoot',
  '--worktree': 'worktree',
  '--sha-impl': 'shaImpl',
  '--ref': 'ref',
};

/**
 * parseArgs(argv) → { verb, ticket, mode, sessionRoot, worktree, shaImpl, ref,
 * shas, error }
 *
 * ⚠️ PROPRE à `gate.mjs`, et pas celui de `preflight.mjs` (l. 453-465) : ce
 * dernier ne sait pas produire un drapeau RÉPÉTABLE (`--sha`), et il AVALE EN
 * SILENCE tout drapeau inconnu (rangé dans `_`) ainsi qu'un drapeau valué en
 * fin d'`argv` (`argv[++i]` vaut alors `undefined`). Les deux comportements sont
 * exclus ici : un token qu'on ne comprend pas fait échouer la commande, il ne
 * disparaît pas et ne devient jamais une valeur inventée.
 */
export function parseArgs(argv) {
  const out = {
    verb: null,
    ticket: null,
    mode: null,
    sessionRoot: null,
    worktree: null,
    shaImpl: null,
    ref: 'main',
    shas: [],
    error: null,
  };
  const liste = Array.isArray(argv) ? argv : [];
  for (let i = 0; i < liste.length; i++) {
    const a = liste[i];
    if (a === '--sha') {
      if (i + 1 >= liste.length) {
        out.error = '✗ --sha attend une valeur, et l’argument est en fin de ligne de commande.';
        return out;
      }
      out.shas.push(liste[++i]);
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(VALUES, a)) {
      if (i + 1 >= liste.length) {
        out.error = `✗ ${a} attend une valeur, et l’argument est en fin de ligne de commande.`;
        return out;
      }
      out[VALUES[a]] = liste[++i];
      continue;
    }
    if (a.startsWith('-')) {
      out.error = `✗ Drapeau inconnu : ${a}.`;
      return out;
    }
    if (out.verb !== null) {
      out.error = `✗ Argument positionnel superflu : ${a} (le verbe est « ${out.verb} »).`;
      return out;
    }
    out.verb = a;
  }
  return out;
}

const json = (objet) => ({ code: 0, stdout: JSON.stringify(objet, null, 2) + '\n' });

// Verbe `start` — Étapes 6.1 (localiser) + 6.2 (état de départ). Un seul appel
// pour deux étapes : leurs constats sont CONTEMPORAINS (aucun spawn ne les
// sépare).
function mainStart(args, run) {
  if (!args.ticket || !args.mode || !args.sessionRoot) {
    return {
      code: 2,
      stderr:
        '✗ Arguments requis manquants : --ticket, --mode et --session-root sont ' +
        'tous les trois obligatoires pour `start`.\n',
    };
  }
  if (args.mode !== 'same-repo' && args.mode !== 'cross-repo') {
    return {
      code: 2,
      stderr: `✗ --mode invalide : "${args.mode}" (attendu same-repo ou cross-repo).\n`,
    };
  }
  if (args.mode === 'cross-repo' && !args.worktree) {
    return { code: 2, stderr: '✗ --worktree est requis en mode cross-repo.\n' };
  }

  // SKILL-166 (§ Portée 3) : `ref` ET `worktreePath` sont passés — ce dernier
  // AUSSI en same-repo, où il filtre les candidats (désambiguïsation). La plage
  // qui décide `found` est celle que mesure `rangeCount` : même fonction
  // (`branchRange`), même ref.
  const loc = locateImplementer({
    sessionRoot: args.sessionRoot,
    ticketId: args.ticket,
    mode: args.mode,
    worktreePath: args.worktree || null,
    ref: args.ref,
  });

  if (!loc.found) {
    // Sans worktree localisé, il n'y a RIEN à constater dessus : tous les champs
    // suivants sortent à `null`, jamais à une valeur par défaut qui se lirait
    // comme un constat. Deux exceptions, chacune un constat FAIT :
    // `candidates` vaut `[]` (aucun worktree ne satisfait le prédicat), et
    // `rangeError` porte le `refError` de la localisation quand c'est la ref
    // qui n'a pas pu être résolue — le même constat impossible que la plage
    // contre `ref`, d'où aucune clé de plus.
    return json({
      verb: 'start',
      ticket: args.ticket,
      found: false,
      worktree: null,
      sha: null,
      commitSubject: null,
      dirty: null,
      dirtyOutput: null,
      dirtyError: null,
      ref: null,
      rangeCount: null,
      rangeError: loc.refError,
      candidates: [],
    });
  }

  const st = statusOf(loc.worktree, run);
  const rg = rangeOf(loc.worktree, args.ref, run);
  return json({
    verb: 'start',
    ticket: args.ticket,
    found: true,
    worktree: loc.worktree,
    sha: loc.sha,
    commitSubject: loc.commitSubject,
    dirty: st.dirty,
    dirtyOutput: st.dirty === null ? null : st.output,
    dirtyError: st.error,
    ref: args.ref,
    // `rangeCount` est un constat DÉFENSIF depuis SKILL-166 : la localisation
    // lit désormais la même plage (`branchRange`, même ref), donc `found: true`
    // implique `rangeCount ≥ 1` — sauf si les deux constats, non atomiques,
    // ont vu des états différents (un worktree modifié entre les deux). Le
    // skill stoppe sur `rangeCount: 0` ou `rangeError` non nul. (Avant
    // SKILL-166, il rendait visible le worktree RÉSIDUEL que `locate` retenait
    // sur le seul sujet de son HEAD, candidat PRECON-07.)
    rangeCount: rg.range === null ? null : rg.range.length,
    rangeError: rg.rangeError,
    // Tous les worktrees qui satisfont le prédicat, dans l'ordre de
    // `git worktree list` : plus d'un, et le skill arbitre (Étape 6.1).
    candidates: loc.candidates,
  });
}

// Verbe `integrity` — Étape 6.4 : le relecteur a-t-il écrit ? LES DEUX constats
// sont nécessaires — `dirty` seul est `false` après un `git commit`, donc
// aveugle au relecteur qui aurait commité ou amendé par réflexe.
function mainIntegrity(args, run) {
  if (!args.worktree || !args.shaImpl) {
    return {
      code: 2,
      stderr:
        '✗ Arguments requis manquants : --worktree et --sha-impl sont tous les ' +
        'deux obligatoires pour `integrity`.\n',
    };
  }
  const st = statusOf(args.worktree, run);
  const hd = headOf(args.worktree, run);
  const impl = resolveCommit(args.worktree, args.shaImpl, run);
  return json({
    verb: 'integrity',
    worktree: toPosixPath(args.worktree),
    dirty: st.dirty,
    dirtyOutput: st.dirty === null ? null : st.output,
    dirtyError: st.error,
    head: hd.head,
    headError: hd.error,
    shaImpl: args.shaImpl,
    shaImplKnown: impl.sha !== null,
    shaImplResolved: impl.sha,
    // `null` dès qu'un des deux côtés manque : « le HEAD n'est pas le commit
    // relu » serait une affirmation que rien ne fonde.
    headIsShaImpl: impl.sha === null || hd.head === null ? null : hd.head === impl.sha,
  });
}

// Verbe `dispositions` — Étape 6.6 : les `corrigé (<sha>)` annoncés.
function mainDispositions(args, run) {
  if (!args.worktree || !args.shaImpl) {
    return {
      code: 2,
      stderr:
        '✗ Arguments requis manquants : --worktree et --sha-impl sont tous les ' +
        'deux obligatoires pour `dispositions`.\n',
    };
  }
  const anc = ancestryOf(args.worktree, args.shaImpl, run);
  const socle = {
    verb: 'dispositions',
    worktree: toPosixPath(args.worktree),
    ref: args.ref,
    shaImplKnown: anc.shaImplKnown,
    shaImplResolved: anc.shaImplResolved,
    ancestry: anc.ancestry,
    ancestryError: anc.ancestryError,
  };
  // COURT-CIRCUIT SUR MAUVAIS ARBRE (D3.3) : si `ancestry` n'est ni `"ancestor"`
  // ni `"not-ancestor"`, on ne calcule NI la plage NI les SHA annoncés. C'est la
  // garde du 128 portée jusqu'au bout : constater une plage et des `show --stat`
  // sur un arbre étranger produirait des faits VRAIS à propos du MAUVAIS dépôt,
  // que l'orchestrateur exploiterait. Dans l'ancienne prose, seul l'ordre des
  // phrases de la puce l'en empêchait.
  if (anc.ancestry !== 'ancestor' && anc.ancestry !== 'not-ancestor') {
    return json({ ...socle, range: null, rangeError: null, announced: null });
  }
  const rg = rangeOf(args.worktree, args.ref, run);
  return json({
    ...socle,
    range: rg.range,
    rangeError: rg.rangeError,
    announced: describeAnnounced(args.worktree, args.shas, rg.range, args.shaImpl, run),
  });
}

/**
 * main(argv, run) → { code, stdout?, stderr? }
 *
 * Dispatcher : trois verbes, un par moment du cycle. Compose les fonctions
 * pures, émet le JSON, gère codes de sortie et messages d'erreur. Ne fait AUCUN
 * `process.exit` ni `console.log` directement (testabilité) — le wrapper CLI en
 * bas s'en charge.
 */
export function main(argv, run = defaultRun) {
  const args = parseArgs(argv);
  if (args.error) return { code: 2, stderr: args.error + '\n' + USAGE };
  try {
    if (args.verb === 'start') return mainStart(args, run);
    if (args.verb === 'integrity') return mainIntegrity(args, run);
    if (args.verb === 'dispositions') return mainDispositions(args, run);
  } catch (e) {
    // Exception ou `git` introuvable : ce n'est PAS un constat (D4).
    return { code: 1, stderr: `✗ ${(e && e.message) || e}\n` };
  }
  return { code: 2, stderr: USAGE };
}

// Wrapper CLI : n'exécute main que si le module est lancé directement (pas
// importé par vitest). Même invariant que `preflight.mjs` — c'est ce qui rend
// l'import de `locateImplementer` licite dans les deux sens.
const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
  const r = main(process.argv.slice(2));
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr);
  process.exit(r.code);
}
