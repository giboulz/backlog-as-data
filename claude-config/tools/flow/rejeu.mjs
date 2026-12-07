// SKILL-279 — le rejeu ciblé des fichiers rouges hors du diff
// (specs/skill-279.md, § Décision et § Portée 1). LA SPEC est la source de
// vérité ; ce fichier n'en est qu'une implémentation.
//
// Fonctions PURES, sans I/O : relever les fichiers rouges d'un log de vitest
// (D2), reconnaître une erreur hors test et lire le résumé (D1, condition 2),
// décider d'un rejeu (D1), composer la ligne du journal (D5). Le mécanisme —
// `git diff`, rejeu, copie des logs, journal — vit dans `runSteps`
// (`steps.mjs`, option `rejeu`), qui seul fait des I/O.
//
// SKILL-286 : `blocEchecsPlaywright` rejoint ces analyseurs de logs — il lit
// les blocs « N failed » d'une sortie Playwright, que le bilan d'un
// `/deploy --a-blanc` reprend (`bilanABlanc`, `deploy.mjs`).
//
// La forme des lignes lues ici a été CONSTATÉE (§ Vérification) sur un log
// rouge de vitest 5.0.5 sans TTY, tel que `runSteps` l'écrit — la sortie est
// figée dans `__tests__/flow-rejeu-coherence.test.js`. Une ligne d'échec y
// prend la forme ` FAIL  |<projet>| <chemin> > <describe> > <test>` (sans
// projet : ` FAIL  <chemin> > …`), un échec de suite ` FAIL  |<projet>|
// <chemin> [ <chemin> ]` ; le résumé, ` Test Files  <n> failed | <m> passed (<t>)`.

/** Au-delà de ce nombre de fichiers rouges, c'est une panne large, pas une instabilité (D1, condition 4). */
export const REJEU_MAX = 5;

/**
 * Jeu de caractères d'un chemin relevé (D1, condition 5) : `spawnNpm` joint ses
 * arguments en une chaîne de SHELL sous win32 ; un chemin hors du jeu n'y entre
 * jamais.
 */
export const CHEMIN_SUR_RE = /^[A-Za-z0-9/._@+-]+$/;

// Codes de couleur ANSI : absents sans TTY, mais un `FORCE_COLOR` les remet.
const ANSI_RE = /\u001b\[[0-9;]*m/g;
// Finding 3 de la gate : le relevé est ANCRÉ sur la position du chemin — le
// jeton qui suit immédiatement `FAIL` et l'éventuel `|<projet>|` (forme
// constatée sans TTY). Avec couleur, vitest écrit le projet sans `|` : le jeton
// lu est alors le nom du projet, rien n'est relevé, et la ligne tombe en
// « résumé discordant » — pas de rejeu, le sens conservatif.
const FAIL_RE = /^\s*FAIL\s+(?:\|[^|]*\|\s+)?(\S+)/;
const FICHIER_TEST_RE = /\.test\.(?:js|mjs|ts|tsx|jsx)$/;

const lignes = (texte) => String(texte ?? '').replace(ANSI_RE, '').split(/\r?\n/);

/**
 * D2 — les fichiers de test rouges d'un log : sur chaque ligne qui porte le
 * marqueur `FAIL` du rapporteur par défaut, le jeton du CHEMIN — le premier
 * après `FAIL` et l'éventuel `|<projet>|` —, retenu s'il se termine par
 * `.test.` + `js|mjs|ts|tsx|jsx`. Sinon la ligne ne relève RIEN : ni fragment
 * d'un chemin à espace, ni nom de `describe` plus loin sur la ligne. Chemins en
 * `/`, sans `./` de tête, dédoublonnés dans l'ordre d'apparition.
 */
export function fichiersRouges(texteLog) {
  const vus = [];
  for (const l of lignes(texteLog)) {
    const m = FAIL_RE.exec(l);
    if (m === null) continue;
    const jeton = m[1];
    if (!FICHIER_TEST_RE.test(jeton)) continue;
    const chemin = jeton.replace(/\\/g, '/').replace(/^(?:\.\/)+/, '');
    if (!vus.includes(chemin)) vus.push(chemin);
  }
  return vus;
}

/**
 * D1, condition 2 — `true` si le log porte une erreur HORS test : un bloc
 * « Unhandled Error(s) » (constaté : `⎯⎯ Unhandled Errors ⎯⎯`, et la ligne
 * `Errors  <n> error` du résumé), ou un seuil de couverture manqué.
 *
 * Seuils (finding 1 de la gate) : TOUTES les formes que compose vitest 5
 * (`reportThresholdViolations`, constaté dans
 * `D:/whereismycard/node_modules/vitest/dist/chunks/cli-api.De07GUeT.js`) —
 * `Coverage for <clé> (<pct>%) does not meet <label> threshold (<seuil>%)` et,
 * pour un seuil négatif, `Uncovered <clé> (<n>) exceed <label> threshold
 * (<seuil>)`, où `<label>` vaut `global`, `per-file` ou `"<glob>"`, suivi de
 * ` for <fichier>` sur un seuil par fichier.
 */
export function erreursHorsTest(texteLog) {
  for (const l of lignes(texteLog)) {
    if (/Unhandled Errors?\b/.test(l)) return true;
    if (/^\s*Errors\s+\d+\s+errors?\b/.test(l)) return true;
    if (/\bdoes not meet\b.*\bthreshold\b/i.test(l)) return true;
    if (/\bUncovered\b.*\bexceeds?\b.*\bthreshold\b/i.test(l)) return true;
  }
  return false;
}

/**
 * D1, condition 2 — le nombre de fichiers en échec annoncé par le résumé de
 * vitest (`Test Files  <n> failed …`) ; `0` si le résumé n'en annonce aucun ;
 * `null` si le log ne porte pas de résumé.
 */
export function nombreEchecsAnnonce(texteLog) {
  let annonce = null;
  for (const l of lignes(texteLog)) {
    const m = /^\s*Test Files\s+(.*)$/.exec(l);
    if (m === null) continue;
    const f = /(\d+)\s+failed/.exec(m[1]);
    annonce = f === null ? 0 : Number(f[1]);
  }
  return annonce;
}

/**
 * D1 — rejouer ou non. `rouges` : les fichiers relevés (D2) ; `horsTest` :
 * `erreursHorsTest` ; `annonce` : `nombreEchecsAnnonce` ; `diff` : les
 * fichiers du diff (D3), ou `null` quand `git diff` a échoué ; `code` : le
 * code de sortie de l'étape, `null` quand elle a été tuée par un signal.
 *
 * Rend `{ rejouer: true, motif: null }` ou `{ rejouer: false, motif }`.
 */
export function decider({ rouges, horsTest, annonce, diff, code, max = REJEU_MAX }) {
  const non = (motif) => ({ rejouer: false, motif });
  if (code === null || code === undefined) return non('étape tuée par un signal');
  if (!Array.isArray(rouges) || rouges.length === 0) return non('aucun fichier de test rouge relevé');
  if (horsTest) return non('erreur hors test dans le log (Unhandled Error, seuil de couverture)');
  if (annonce === null || annonce === undefined) return non('résumé `Test Files` absent du log');
  if (annonce !== rouges.length) {
    return non(`résumé discordant : ${annonce} fichier(s) en échec annoncé(s), ${rouges.length} relevé(s)`);
  }
  if (rouges.length > max) return non(`panne large : ${rouges.length} fichiers rouges (au plus ${max})`);
  const horsJeu = rouges.filter((f) => !CHEMIN_SUR_RE.test(f));
  if (horsJeu.length > 0) return non(`chemin hors du jeu de caractères sûr : ${horsJeu.join(', ')}`);
  const horsRacine = rouges.filter(horsDeLaRacine);
  if (horsRacine.length > 0) {
    return non(`chemin relevé hors de la racine de vitest (\`..\` ou absolu) : ${horsRacine.join(', ')} — appartenance au diff non établie`);
  }
  if (!Array.isArray(diff)) return non('git diff en échec — appartenance au diff non établie');
  const dansDiff = rouges.filter((f) => diff.some((d) => memeFichierPossible(f, d)));
  if (dansDiff.length > 0) return non(`fichier rouge dans le diff : ${dansDiff.join(', ')}`);
  return { rejouer: true, motif: null };
}

// Un chemin relevé est relatif à la racine du projet vitest : un segment `..`
// ou une tête `/` le place hors de cette racine, où rien ne le rapporte au diff.
function horsDeLaRacine(f) {
  return f.startsWith('/') || f.split('/').includes('..');
}

/**
 * Finding 2 de la gate — D1, condition 3 : `relevé` (relatif à la racine du
 * projet VITEST, `createFileTask(path, project.config.root, …)`) et `duDiff`
 * (relatif à la racine du DÉPÔT, `git diff --name-only`) peuvent désigner le
 * même fichier sans être égaux : racine de vitest sous celle du dépôt
 * (`root: 'app'` → le diff porte `app/<relevé>`), ou au-dessus (le relevé
 * porte `<préfixe>/<chemin du diff>`). Toute correspondance par segment
 * entier compte comme « dans le diff » — au pire, un fichier homonyme hors du
 * diff est pris pour un suspect : pas de rejeu, le sens conservatif.
 */
function memeFichierPossible(releve, duDiff) {
  return releve === duDiff || duDiff.endsWith(`/${releve}`) || releve.endsWith(`/${duDiff}`);
}

/**
 * D5 — la ligne `[vitest] workers : …` du log (émise par la config vitest de
 * whereismycard, INFRA-121), ou `null` si le log n'en porte pas.
 */
export function lireLigneWorkers(texteLog) {
  for (const l of lignes(texteLog)) {
    const i = l.indexOf('[vitest] workers :');
    if (i !== -1) return l.slice(i).trim();
  }
  return null;
}

// SKILL-286 (D7) — une ligne de compte du résumé de Playwright : `  6 failed`,
// `  3 flaky`, `  381 passed (3.4m)`… — un nombre en TÊTE de ligne, puis un mot
// en minuscules. La ligne d'un bloc d'échecs est celle dont le mot est
// `failed`, seul sur la ligne. Ancrage en tête : les lignes de résumé de vitest
// (`      Tests  2 failed | 10 passed`, ` Test Files  1 failed | …`) commencent
// par un mot, jamais par un nombre.
const COMPTE_PW_RE = /^(\s*)\d+ [a-z][a-z ]*\b/;
const ECHECS_PW_RE = /^(\s*)\d+ failed\s*$/;

/**
 * SKILL-286 (D7, specs/skill-286.md § Portée 2) — les lignes de TOUS les blocs
 * « N failed » d'une sortie Playwright, dans l'ordre : chaque ligne de compte
 * `N failed` et les lignes de cas qui la suivent (`    [projet] › fichier:l:c
 * › titre`), jusqu'à la ligne de compte suivante (`  3 flaky`, `  8 skipped`,
 * `  381 passed (3.4m)`), une ligne vide, ou une ligne qui n'est pas plus
 * indentée que la ligne de compte. Forme constatée (D7) :
 * `grep -n -A8 "^ *[0-9]\+ failed" ~/fetch-e2e-logs/2026-12-06T12-48-33Z.log`.
 * `\r\n` admis, codes ANSI retirés, blancs de fin de ligne retirés ; `[]` s'il
 * n'y a aucun bloc.
 */
export function blocEchecsPlaywright(texte) {
  const rendu = [];
  let retrait = null;
  for (const brute of lignes(texte)) {
    const l = brute.replace(/\s+$/, '');
    const m = ECHECS_PW_RE.exec(l);
    if (m !== null) {
      rendu.push(l);
      retrait = m[1].length;
      continue;
    }
    if (retrait === null) continue;
    const indente = /^\s*/.exec(l)[0].length;
    if (l === '' || COMPTE_PW_RE.test(l) || indente <= retrait) {
      retrait = null;
      continue;
    }
    rendu.push(l);
  }
  return rendu;
}

/**
 * D5 — une ligne JSON du journal, sans saut de ligne final : `{ ts, outil,
 * etape, head, base, fichiers, issue, logs, workers }`, dans cet ordre.
 */
export function ligneJournal({ ts, outil, etape, head, base, fichiers, issue, logs, workers }) {
  return JSON.stringify({ ts, outil, etape, head, base, fichiers, issue, logs, workers: workers ?? null });
}
