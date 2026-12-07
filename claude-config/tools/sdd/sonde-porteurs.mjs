#!/usr/bin/env node
// tools/sdd/sonde-porteurs.mjs — Sonde d'origine et de profondeur de /mature
// (SKILL-178, specs/skill-178.md).
//
// Un ticket du lot est ORDINAIRE ou TRAITANT : traitant s'il a fermé l'escalade
// d'un autre ticket, son PORTEUR. Le verbe `escalations close` grave dans la spec
// du porteur une ligne de forme fixe, `→ Traitée par <ID> (<date>).` ; cette
// sonde la retrouve. Elle était auparavant une prose que l'agent recomposait à
// chaque passe dans un heredoc, en `new RegExp('…\\(…')` : les antislashs se
// perdaient à travers le shell et la sonde rendait « 0 porteur » en exit 0 pour
// des chaînes réelles. Le motif est désormais CONSTRUIT ICI, l'id échappé pour
// regex, et ne traverse jamais un shell (D4).
//
// Contrat CLI (D2) :
//   node tools/sdd/sonde-porteurs.mjs --root <RACINE_CIBLE> --ticket <ID> [--ticket <ID> …]
// → stdout : un objet JSON indexé par id du lot,
//   { "<ID>": { "saut1": [<chemins>], "saut2": { "<chemin saut1>": [<chemins>] },
//               "profondeur": 0 | 1 | "2+" } }
//   Chemins ABSOLUS en barres obliques, même forme que `absoluteSpecPath` de
//   `preflight resolve`.
//
// Codes de sortie (D3) :
//   0  sonde menée à bien, y compris « aucun porteur » ;
//   2  argument manquant, drapeau inconnu, drapeau valué sans valeur, positionnel
//      superflu, id invalide (autre que lettres, chiffres et tirets), racine sans
//      `specs/`, id du lot introuvable dans `specs/` ;
//   3  porteur du saut 1 dont le frontmatter n'a pas d'`id:` lisible (le saut 2 est
//      impossible : sonde en échec, pas origine ordinaire) ;
//   1  toute erreur de lecture (non nul).
//
// Mesure (inchangée, hors-scope du ticket) : scan récursif de TOUS les
// `specs/**/*.md` sans filtre ; lignes découpées en tolérant CRLF ; motif ancré sur
// la LIGNE ENTIÈRE, date comprise ; propre spec du ticket sondé retirée d'abord
// (`soi`) ; deux sauts au plus ; id du porteur lu dans le frontmatter, jamais dans
// le nom de fichier ; profondeur = maximum sur les branches.
//
// Même forme que `preflight.mjs` : fonctions exportées pures, `main(argv)` rend
// `{ code, stdout, stderr }` sans `process.exit`, garde d'exécution directe.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { frontmatterOf, getKey, normalizePath, resolveTicket, toPosixPath } from './preflight.mjs';

// Erreur de sonde portant son code de sortie. Toute autre exception (lecture) sort en 1.
class SondeError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'SondeError';
    this.code = code;
  }
}

const ID_VALIDE = /^[A-Za-z0-9-]+$/;

// Échappement pour regex : tout métacaractère reçoit un antislash. Opère sur une
// chaîne en mémoire, jamais sur un texte passé par un shell.
function echapperPourRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Le motif d'un marqueur de fermeture pour `id` : ancré sur la LIGNE ENTIÈRE, date
// comprise. Le littéral d'écriture est celui que grave `closeEscalation` du bundle
// (tools/backlog/backlog.mjs) : `→ Traitée par <ID> (<date>).`
function motifMarqueur(id) {
  return new RegExp(
    '^→ Traitée par ' + echapperPourRegex(id) + ' \\([0-9]{4}-[0-9]{2}-[0-9]{2}\\)\\.$'
  );
}

// Racine en POSIX affichable. Une racine déjà absolue garde sa forme (casse du
// lecteur comprise : c'est celle de `absoluteSpecPath`) ; une racine relative est
// résolue contre le cwd.
function racinePosix(root) {
  const p = toPosixPath(root);
  return path.isAbsolute(p) ? p : toPosixPath(path.resolve(p));
}

// Tous les `specs/**/*.md` de `root`, SANS filtre, en chemins absolus POSIX triés
// par unité de code (diff stable cross-OS). ⚠️ Une entrée qui se NOMME `*.md` est
// lue même si c'est un dossier : l'EISDIR qui en résulte est une erreur de lecture
// (code 1), pas un fichier ignoré en silence.
function listerSpecs(rootPosix) {
  const dir = rootPosix + '/specs';
  if (!fs.existsSync(dir)) {
    throw new SondeError(2, `✗ sonde : aucun specs/ dans ${rootPosix}.\n`);
  }
  const noms = fs.readdirSync(dir, { recursive: true });
  return noms
    .filter((nom) => typeof nom === 'string' && nom.endsWith('.md'))
    .map((nom) => dir + '/' + toPosixPath(nom))
    .sort(byCodeUnit);
}

function byCodeUnit(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function lignesDe(abs) {
  return fs.readFileSync(abs, 'utf8').split(/\r?\n/);
}

// Les porteurs DIRECTS de `id` : les fichiers de `specs/` dont une ligne entière
// est le marqueur de `id`, `soi` retiré d'abord (chemins normalisés des deux côtés).
function porteursDe(rootPosix, id, soi) {
  const motif = motifMarqueur(id);
  const soiNorm = normalizePath(soi);
  const porteurs = [];
  for (const abs of listerSpecs(rootPosix)) {
    if (normalizePath(abs) === soiNorm) continue;
    if (lignesDe(abs).some((l) => motif.test(l))) porteurs.push(abs);
  }
  return porteurs;
}

function verifierId(id) {
  if (typeof id !== 'string' || !ID_VALIDE.test(id)) {
    throw new SondeError(
      2,
      `✗ id invalide : ${JSON.stringify(id)} (attendu : lettres, chiffres et tirets).\n`
    );
  }
}

// La spec d'un id SONDÉ du lot : retrouvée par `type: ticket` + `id:` (D5). Ce
// filtre ne sert qu'à CELA — il n'écarte jamais un fichier candidat porteur.
function soiDe(rootPosix, id) {
  const info = resolveTicket(rootPosix, id);
  if (!info) {
    throw new SondeError(
      2,
      `✗ Ticket ${id} introuvable dans ${rootPosix}/specs (aucun type: ticket + id: ${id}).\n`
    );
  }
  return rootPosix + '/' + info.file;
}

// L'id d'un porteur, lu dans le champ `id:` de son FRONTMATTER (jamais déduit du
// nom de fichier), guillemets retirés : `id: "SKILL-105"` vaut `SKILL-105`.
function idDuPorteur(abs) {
  const fm = frontmatterOf(fs.readFileSync(abs, 'utf8'));
  const brut = fm ? getKey(fm, 'id') : '';
  const id = brut.replace(/^(["'])(.*)\1$/, '$2').trim();
  if (!id) {
    throw new SondeError(
      3,
      `✗ sonde en échec : le porteur ${abs} n'a pas d'\`id:\` lisible dans son frontmatter — ` +
        `le saut 2 est impossible. Ce n'est pas une origine ordinaire.\n`
    );
  }
  return id;
}

/**
 * sonderSaut(root, id) → string[] — les porteurs DIRECTS de `id` (chemins
 * absolus POSIX, triés), la propre spec du ticket retirée. Lève une erreur
 * portant `code` (2 : id invalide, sans specs/, introuvable) ou une erreur de
 * lecture.
 */
export function sonderSaut(root, id) {
  verifierId(id);
  const rootPosix = racinePosix(root);
  listerSpecs(rootPosix); // 2 si pas de specs/, avant de chercher l'id
  return porteursDe(rootPosix, id, soiDe(rootPosix, id));
}

/**
 * sonderProfondeur(root, id) → { saut1, saut2, profondeur } — la marche à deux
 * sauts au plus. `saut2` est rangé par porteur du saut 1 (seuls ceux qui ont des
 * porteurs y figurent) ; `profondeur` vaut 0, 1 ou "2+" — le maximum sur les
 * branches, la marche s'arrête au saut 2.
 */
export function sonderProfondeur(root, id) {
  const rootPosix = racinePosix(root);
  const saut1 = sonderSaut(root, id);
  const saut2 = {};
  for (const porteur of saut1) {
    // `soi` du saut 2 = la spec du porteur sondé, jamais celle du ticket du lot.
    const amont = porteursDe(rootPosix, idDuPorteur(porteur), porteur);
    if (amont.length > 0) saut2[porteur] = amont;
  }
  const profondeur = saut1.length === 0 ? 0 : Object.keys(saut2).length === 0 ? 1 : '2+';
  return { saut1, saut2, profondeur };
}

// --- CLI --------------------------------------------------------------------

const USAGE =
  '✗ Usage : sonde-porteurs.mjs --root <RACINE_CIBLE> --ticket <ID> [--ticket <ID> …]\n';

// Un drapeau valué sans valeur (fin d'argv, ou valeur qui est un autre drapeau)
// échoue : aucun token avalé en silence.
function parseArgs(argv) {
  const out = { root: null, tickets: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--root' || a === '--ticket') {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith('--')) {
        throw new SondeError(2, `✗ ${a} attend une valeur.\n${USAGE}`);
      }
      i++;
      if (a === '--root') {
        if (out.root !== null) throw new SondeError(2, `✗ --root est répété.\n${USAGE}`);
        out.root = v;
      } else {
        out.tickets.push(v);
      }
    } else if (a.startsWith('--')) {
      throw new SondeError(2, `✗ Drapeau inconnu : ${a}\n${USAGE}`);
    } else {
      throw new SondeError(2, `✗ Argument superflu : ${a}\n${USAGE}`);
    }
  }
  if (out.root === null || out.tickets.length === 0) {
    throw new SondeError(2, `✗ Arguments requis manquants : --root et au moins un --ticket.\n${USAGE}`);
  }
  return out;
}

// main(argv) → { code, stdout?, stderr? } — aucun process.exit ni console.log
// (testabilité) ; le wrapper en bas s'en charge. Tout-ou-rien : un échec sur un
// id du lot n'émet aucun JSON partiel.
export function main(argv) {
  try {
    const { root, tickets } = parseArgs(argv);
    for (const id of tickets) verifierId(id);
    const out = {};
    for (const id of tickets) out[id] = sonderProfondeur(root, id);
    return { code: 0, stdout: JSON.stringify(out, null, 2) + '\n' };
  } catch (e) {
    if (e instanceof SondeError) return { code: e.code, stderr: e.message };
    return { code: 1, stderr: `✗ sonde : erreur de lecture — ${e && e.message ? e.message : e}\n` };
  }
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
