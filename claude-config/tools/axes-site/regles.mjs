// Part mécanique de `/axes-site --relire` et numérotation de `/refonte-ecran`
// (SKILL-204, D3). Trois verbes :
//
//   node regles.mjs inventaire --root <projet> --regles <dossier> [--specs <dossier>]
//   node regles.mjs prochain   --root <projet> --regles <dossier> [--ref <branche>]
//   node regles.mjs verifier   --root <projet> --regles <dossier> [--ref <branche>]
//
// `--regles` et `--specs` se lisent depuis `--root` (sur un projet type :
// `.claude/rules`, `specs`).
//
// Le script lit des règles d'interface dont les principes portent des numéros
// FIGÉS (`P1`, `P2`…). Il ne juge de rien : le niveau d'une règle (site,
// famille, écran) et les mouvements entre niveaux sont du jugement, laissé au
// skill. Ce qu'il porte est ce qui se constate : les numéros en double, les
// numéros qui manquent, les motifs `paths:` qui ne couvrent rien, et le
// prochain numéro libre.
//
// Formats lus (D2) :
//   définition     un élément de liste qui commence par `**P<n> — <titre>**`,
//                  ou un titre `##` à `####` : `### P<n> — <titre>` (SKILL-209)
//   pierre tombale `**P<n> → fusionné dans P<m>** (AAAA-MM-JJ)`
//                  `**P<n> → retiré** (AAAA-MM-JJ, raison)`
//   renvoi         `P<n> (déplacé dans <fichier>, AAAA-MM-JJ)`
//   citation       toute autre occurrence de `P<n>` — dont `P<n> (vit dans
//                  <fichier>)` et les formes libres (« Complète P7. »)
// Les lignes d'un bloc de code (```) ne sont pas lues : une règle qui documente
// le format ne crée pas de principe.
//
// Le module exporte ses parties pures — `lireRegle`, `comparerTitres`,
// `trouverDoublons`, `calculerAnomalies`, `calculerInformations`,
// `calculerProchain`, `citationsDeSpec`, `ecarterHerites` — testables sans dépôt ; le point
// d'entrée ne s'exécute que si le fichier est lancé directement.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const USAGE = [
  'Usage : node regles.mjs inventaire --root <projet> --regles <dossier> [--specs <dossier>]',
  '        node regles.mjs prochain   --root <projet> --regles <dossier> [--ref <branche>]',
  '        node regles.mjs verifier   --root <projet> --regles <dossier> [--ref <branche>]',
].join('\n');

// Les drapeaux de chaque verbe : `requis` doit être donné, `options` peut l'être.
// Un drapeau d'un autre verbe est inconnu pour celui-ci.
const VERBES = {
  inventaire: { requis: ['root', 'regles'], options: ['specs'] },
  prochain: { requis: ['root', 'regles'], options: ['ref'] },
  verifier: { requis: ['root', 'regles'], options: ['ref'] },
};

const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// --- Lecture d'un fichier de règle (pur) -------------------------------------

const RE_DEFINITION = /^(\s*(?:\d+\.\s+|[-*+]\s+)?)\*\*P(\d+) — /;
// Seconde forme (SKILL-209) : un titre Markdown de niveau 2 à 4 (`##` à `####`),
// que `/refonte-ecran` écrit. Le niveau 1 (titre du fichier) et 5-6 n'en sont pas.
const RE_DEFINITION_TITRE = /^( {0,3}#{2,4}[ \t]+(?:\*\*)?)P(\d+) — /;
const RE_TOMBALE = /\*\*P(\d+) → (?:fusionné dans P(\d+)|(retiré))\*\*(?:\s*\((\d{4}-\d{2}-\d{2})(?:,\s*([^)]*?))?\s*\))?/g;
// Le fichier d'un renvoi s'écrit nu, entre accents graves, ou en lien Markdown
// (`[`site.md`](site.md)`) comme le font les règles existantes.
const RE_RENVOI =
  /(?:\*\*)?\bP(\d+)(?:\*\*)? \(déplacé dans (\[[^\]]*\]\([^)]*\)|[^,)]+?),\s*(\d{4}-\d{2}-\d{2})\)/g;

// Le fichier désigné par un renvoi : la cible d'un lien Markdown, sinon le texte
// sans ses accents graves.
function fichierDuRenvoi(brut) {
  const lien = /^\[[^\]]*\]\(([^)]*)\)$/.exec(brut.trim());
  return (lien ? lien[1] : brut).trim().replace(/^`+|`+$/g, '');
}
const RE_NUMERO = /\bP(\d+)\b/g;

function dequote(s) {
  const t = s.trim();
  const m = /^(["'])(.*)\1$/.exec(t);
  return m ? m[2] : t;
}

// `paths:` sous ses deux formes : tableau en ligne (`paths: ["a", "b"]`) et
// liste YAML (`paths:` puis des `- "a"`). Un scalaire seul (`paths: "a"`) est
// lu comme un motif unique.
function lireChemins(lignesFrontmatter) {
  const motifs = [];
  for (let i = 0; i < lignesFrontmatter.length; i++) {
    const m = /^paths:\s*(.*?)\s*$/.exec(lignesFrontmatter[i]);
    if (!m) continue;
    const reste = m[1];
    if (reste === '') {
      for (let j = i + 1; j < lignesFrontmatter.length; j++) {
        const item = /^\s*-\s+(.*?)\s*$/.exec(lignesFrontmatter[j]);
        if (item) motifs.push(dequote(item[1]));
        else if (lignesFrontmatter[j].trim() === '' || /^\s*#/.test(lignesFrontmatter[j])) continue;
        else break;
      }
    } else if (reste.startsWith('[')) {
      const interieur = reste.replace(/^\[/, '').replace(/\]\s*$/, '');
      for (const t of interieur.matchAll(/"([^"]*)"|'([^']*)'|([^,\s][^,]*)/g)) {
        motifs.push((t[1] ?? t[2] ?? t[3]).trim());
      }
    } else {
      motifs.push(dequote(reste));
    }
    break;
  }
  return motifs.filter((p) => p !== '');
}

// Remplace chaque occurrence de `re` dans `ligne` par des blancs de même
// longueur, et rend les correspondances : ce qui est lu comme tombale ou renvoi
// ne se relit pas comme citation.
function extraire(ligne, re) {
  const trouves = [];
  const masquee = ligne.replace(re, (m, ...args) => {
    trouves.push([m, ...args]);
    return ' '.repeat(m.length);
  });
  return { trouves, masquee };
}

/**
 * Lit un fichier de règle. Rend `{ paths, principes, pierresTombales, renvois,
 * citations }` ; les lignes sont numérotées dans le fichier entier,
 * frontmatter compris.
 */
export function lireRegle(texte) {
  const lignes = texte.replace(/\r\n/g, '\n').split('\n');
  let debutCorps = 0;
  let paths = [];
  if (lignes[0] !== undefined && lignes[0].trim() === '---') {
    const fin = lignes.findIndex((l, i) => i > 0 && l.trim() === '---');
    if (fin !== -1) {
      paths = lireChemins(lignes.slice(1, fin));
      debutCorps = fin + 1;
    }
  }

  const principes = [];
  const pierresTombales = [];
  const renvois = [];
  const citations = [];
  let dansCode = false;

  for (let i = debutCorps; i < lignes.length; i++) {
    const numeroLigne = i + 1;
    let ligne = lignes[i];
    if (/^\s*```/.test(ligne)) {
      dansCode = !dansCode;
      continue;
    }
    if (dansCode) continue;

    const def = RE_DEFINITION.exec(ligne);
    const defTitre = def ? null : RE_DEFINITION_TITRE.exec(ligne);
    const trouvee = def ?? defTitre;
    if (trouvee) {
      const apres = ligne.slice(trouvee[0].length);
      const fermeture = apres.indexOf('**');
      let titre = (fermeture === -1 ? apres : apres.slice(0, fermeture)).trim();
      // Séquence de fermeture ATX finale (`###` précédé d'un blanc).
      if (defTitre) titre = titre.replace(/\s+#+$/, '').trim();
      principes.push({ numero: Number(trouvee[2]), titre, ligne: numeroLigne });
      ligne = ' '.repeat(trouvee[0].length) + apres;
    }

    const tombales = extraire(ligne, RE_TOMBALE);
    for (const [, n, vers, retire, date, raison] of tombales.trouves) {
      pierresTombales.push({
        numero: Number(n),
        ligne: numeroLigne,
        issue: retire ? 'retire' : 'fusionne',
        vers: vers === undefined ? null : Number(vers),
        date: date ?? null,
        raison: raison === undefined || raison === '' ? null : raison,
      });
    }

    const deplaces = extraire(tombales.masquee, RE_RENVOI);
    for (const [, n, fichier, date] of deplaces.trouves) {
      renvois.push({ numero: Number(n), ligne: numeroLigne, fichier: fichierDuRenvoi(fichier), date });
    }

    for (const m of deplaces.masquee.matchAll(RE_NUMERO)) {
      citations.push({ numero: Number(m[1]), ligne: numeroLigne });
    }
  }
  return { paths, principes, pierresTombales, renvois, citations };
}

/** Les citations `P<n>` d'une spec : `[{ numero, fichier, ligne }]`. */
export function citationsDeSpec(texte, fichier) {
  const rendu = [];
  texte
    .replace(/\r\n/g, '\n')
    .split('\n')
    .forEach((l, i) => {
      for (const m of l.matchAll(RE_NUMERO)) rendu.push({ numero: Number(m[1]), fichier, ligne: i + 1 });
    });
  return rendu;
}

// --- Doublons, anomalies, informations, prochain (pur) -----------------------

// Un titre se compare sans ponctuation finale ni espaces de bord ; les blancs
// internes (espaces insécables compris) sont ramenés à un seul.
function normaliserTitre(t) {
  return t
    .replace(/[\s  ]+/g, ' ')
    .replace(/[\s.,;:!?…]+$/u, '')
    .trim();
}

/** Deux titres désignent le même principe (D3 bis). */
export function comparerTitres(a, b) {
  return normaliserTitre(a) === normaliserTitre(b);
}

/**
 * Les doublons : un même numéro défini avec deux titres différents, entre deux
 * fichiers ou dans un même fichier. Le même titre dans deux fichiers est un
 * principe déplacé d'une copie à l'autre, pas un doublon (D3 bis).
 * `regles` : `[{ fichier, principes }]`.
 */
export function trouverDoublons(regles) {
  const parNumero = new Map();
  for (const r of regles) {
    for (const p of r.principes) {
      if (!parNumero.has(p.numero)) parNumero.set(p.numero, []);
      parNumero.get(p.numero).push({ fichier: r.fichier, ligne: p.ligne, titre: p.titre });
    }
  }
  const doublons = [];
  for (const [numero, emplacements] of [...parNumero].sort((a, b) => a[0] - b[0])) {
    const distincts = emplacements.every((e) => comparerTitres(e.titre, emplacements[0].titre));
    if (!distincts) doublons.push({ type: 'doublon', numero, emplacements });
  }
  return doublons;
}

/**
 * Écarte, des règles de la branche d'intégration, les principes que l'ancêtre
 * commun de la branche et du dossier portait déjà à l'identique (même numéro,
 * même titre au sens de `comparerTitres`) : si le dossier les a retitrés ou
 * scindés, c'est le même principe retouché et pas encore mergé, pas un numéro
 * pris deux fois. Un principe que la branche a ajouté ou retitré depuis cet
 * ancêtre reste : c'est lui qui fait la course.
 * `reglesRef`, `reglesBase` : `[{ fichier, principes, … }]` ; rend `reglesRef`
 * avec les `principes` filtrés.
 */
export function ecarterHerites(reglesRef, reglesBase) {
  const titresDeBase = new Map();
  for (const r of reglesBase) {
    for (const p of r.principes) {
      if (!titresDeBase.has(p.numero)) titresDeBase.set(p.numero, []);
      titresDeBase.get(p.numero).push(p.titre);
    }
  }
  return reglesRef.map((r) => ({
    ...r,
    principes: r.principes.filter(
      (p) => !(titresDeBase.get(p.numero) ?? []).some((t) => comparerTitres(t, p.titre))
    ),
  }));
}

/**
 * Les anomalies : un doublon, un motif `paths:` qui ne couvre aucun fichier.
 * `regles` : `[{ fichier, principes, paths: [{ motif, couverts }] }]`.
 */
export function calculerAnomalies(regles) {
  const anomalies = trouverDoublons(regles);
  for (const r of regles) {
    for (const p of r.paths ?? []) {
      if (p.couverts === 0) anomalies.push({ type: 'paths-sans-fichier', fichier: r.fichier, motif: p.motif });
    }
  }
  return anomalies;
}

function numerosEnService(regles) {
  const numeros = new Set();
  for (const r of regles) {
    for (const p of r.principes) numeros.add(p.numero);
    for (const t of r.pierresTombales) numeros.add(t.numero);
  }
  return numeros;
}

/**
 * Les informations : un trou (un numéro entre 1 et le maximum sans définition
 * ni pierre tombale), et — avec `citationsSpecs` — les numéros cités sans
 * définition ni pierre tombale, à vérifier : le motif attrape aussi des
 * centiles (P75, P95), d'où l'information et jamais l'anomalie.
 */
export function calculerInformations(regles, citationsSpecs = []) {
  const numeros = numerosEnService(regles);
  const informations = [];
  const max = Math.max(0, ...numeros);
  for (let n = 1; n <= max; n++) {
    if (!numeros.has(n)) informations.push({ type: 'trou', numero: n });
  }
  const parNumero = new Map();
  for (const c of citationsSpecs) {
    if (numeros.has(c.numero)) continue;
    if (!parNumero.has(c.numero)) parNumero.set(c.numero, []);
    parNumero.get(c.numero).push(`${c.fichier}:${c.ligne}`);
  }
  for (const [numero, occurrences] of [...parNumero].sort((a, b) => a[0] - b[0])) {
    informations.push({ type: 'cite-sans-definition', numero, occurrences: [...new Set(occurrences)].sort(byCodeUnit) });
  }
  return informations;
}

/** Le prochain numéro libre : le maximum des numéros définis ou en pierre tombale, plus un ; `1` sans principe. */
export function calculerProchain(regles) {
  return Math.max(0, ...numerosEnService(regles)) + 1;
}

// --- Dépôt git ---------------------------------------------------------------

function git(cwd, args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function gitOuNull(cwd, args) {
  try {
    return git(cwd, args);
  } catch {
    return null;
  }
}

const enPosix = (p) => p.split(path.sep).join('/');

// Chemin réel, en noms longs : git rend les siens ainsi, et la comparaison de
// deux racines ne doit pas dépendre d'un nom court (8.3) ou d'un lien.
const reel = (p) => fs.realpathSync.native(p);

function refExiste(racine, ref) {
  return gitOuNull(racine, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]) !== null;
}

/**
 * La branche d'intégration (D3 ter) : `--ref` si donné (et alors elle doit
 * exister), sinon la branche par défaut du dépôt (`origin/HEAD`), sinon `main`.
 * Rend `{ ref, source }`, ou `null` quand aucune branche par défaut n'existe :
 * il n'y a alors pas de copie à lire.
 */
export function resoudreRef(racine, ref) {
  if (ref !== undefined) {
    if (!refExiste(racine, ref)) throw new Error(`--ref : la branche « ${ref} » est introuvable dans ${racine}`);
    return { ref, source: 'option' };
  }
  const tete = gitOuNull(racine, ['symbolic-ref', 'refs/remotes/origin/HEAD']);
  if (tete !== null) {
    const nom = tete.trim().replace(/^refs\/remotes\//, '');
    if (nom !== '' && refExiste(racine, nom)) return { ref: nom, source: 'origin-head' };
  }
  if (refExiste(racine, 'main')) return { ref: 'main', source: 'defaut' };
  return null;
}

function listerMd(dossier) {
  const rendu = [];
  const marcher = (dir, prefixe) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) marcher(path.join(dir, e.name), `${prefixe}${e.name}/`);
      else if (e.isFile() && e.name.endsWith('.md')) rendu.push(`${prefixe}${e.name}`);
    }
  };
  marcher(dossier, '');
  return rendu.sort(byCodeUnit);
}

// Le dossier `dossier` (absolu), lu comme une copie des règles : `[{ fichier, texte }]`.
// Un dossier absent rend une liste vide : un worktree sans règles est ignoré.
function lireDossier(dossier) {
  if (!fs.existsSync(dossier) || !fs.statSync(dossier).isDirectory()) return [];
  return listerMd(dossier).map((fichier) => ({
    fichier,
    texte: fs.readFileSync(path.join(dossier, fichier), 'utf8'),
  }));
}

function lireRef(toplevel, ref, relatifDepuisTop) {
  const sortie = gitOuNull(toplevel, ['ls-tree', '-r', '-z', '--name-only', ref, '--', relatifDepuisTop]);
  if (sortie === null) return [];
  return sortie
    .split('\0')
    .filter((f) => f.endsWith('.md'))
    .sort(byCodeUnit)
    .map((complet) => ({
      fichier: complet.slice(relatifDepuisTop.length + 1),
      texte: git(toplevel, ['show', `${ref}:${complet}`]),
    }));
}

function racinesDesWorktrees(toplevel) {
  const sortie = gitOuNull(toplevel, ['worktree', 'list', '--porcelain']);
  if (sortie === null) return [toplevel];
  const racines = [];
  let courant = null;
  for (const l of sortie.split('\n')) {
    if (l.startsWith('worktree ')) {
      courant = { chemin: l.slice('worktree '.length).trim(), nu: false };
      racines.push(courant);
    } else if (l.trim() === 'bare' && courant) courant.nu = true;
  }
  return racines.filter((r) => !r.nu).map((r) => r.chemin);
}

function contexteGit(racine, regles) {
  const racineReelle = reel(racine);
  const top = gitOuNull(racineReelle, ['rev-parse', '--show-toplevel']);
  if (top === null) throw new Error(`${racine} n'est pas dans un dépôt git`);
  const toplevel = reel(top.trim());
  const dossier = path.resolve(racineReelle, regles);
  const relatif = enPosix(path.relative(toplevel, dossier));
  if (relatif === '' || relatif.startsWith('..') || path.isAbsolute(relatif)) {
    throw new Error(`--regles : « ${regles} » n'est pas un dossier du dépôt ${toplevel}`);
  }
  return { racineReelle, toplevel, dossier, relatif };
}

/**
 * Toutes les copies des règles (D3) : le dossier courant, le dossier de règles
 * de chaque worktree — fichiers non commités compris —, et la branche
 * d'intégration. Rend `{ copies, ref }` ; `copies` : `[{ origine, fichier,
 * texte }]` avec `origine` valant `dossier`, `worktree` ou `ref`.
 */
export function collecterCopies({ racine, regles, ref }) {
  const { toplevel, dossier, relatif } = contexteGit(racine, regles);
  const branche = resoudreRef(toplevel, ref);
  const copies = lireDossier(dossier).map((c) => ({ origine: 'dossier', ...c }));
  const vus = new Set([reel(toplevel)]);
  for (const wt of racinesDesWorktrees(toplevel)) {
    let racineWt;
    try {
      racineWt = reel(wt);
    } catch {
      continue;
    }
    if (vus.has(racineWt)) continue;
    vus.add(racineWt);
    for (const c of lireDossier(path.join(racineWt, relatif))) copies.push({ origine: 'worktree', ...c });
  }
  if (branche !== null) {
    for (const c of lireRef(toplevel, branche.ref, relatif)) copies.push({ origine: 'ref', ...c });
  }
  return { copies, ref: branche };
}

const lire = (copies) => copies.map((c) => ({ fichier: c.fichier, ...lireRegle(c.texte) }));

// --- Verbes ------------------------------------------------------------------

/**
 * `inventaire` : par fichier, les `paths:` (avec le nombre de fichiers suivis
 * par git qu'ils couvrent), les principes, pierres tombales, renvois et
 * citations ; puis les anomalies et les informations.
 */
export function construireInventaire({ racine, regles, specs }) {
  const racineReelle = reel(racine);
  const dossier = path.resolve(racineReelle, regles);
  if (!fs.existsSync(dossier) || !fs.statSync(dossier).isDirectory()) {
    throw new Error(`--regles : le dossier « ${regles} » est introuvable dans ${racine}`);
  }
  const suivis = git(racineReelle, ['ls-files', '-z']).split('\0').filter((f) => f !== '');

  const fichiers = lireDossier(dossier).map(({ fichier, texte }) => {
    const r = lireRegle(texte);
    const paths = r.paths.map((motif) => {
      const normalise = motif.replace(/^\.\//, '');
      return { motif, couverts: suivis.filter((f) => path.posix.matchesGlob(f, normalise)).length };
    });
    return { fichier, ...r, paths };
  });

  let citationsSpecs = [];
  if (specs !== undefined) {
    const dossierSpecs = path.resolve(racineReelle, specs);
    if (!fs.existsSync(dossierSpecs) || !fs.statSync(dossierSpecs).isDirectory()) {
      throw new Error(`--specs : le dossier « ${specs} » est introuvable dans ${racine}`);
    }
    const relatifSpecs = enPosix(path.relative(racineReelle, dossierSpecs));
    for (const f of listerMd(dossierSpecs)) {
      const nom = relatifSpecs === '' ? f : `${relatifSpecs}/${f}`;
      citationsSpecs.push(...citationsDeSpec(fs.readFileSync(path.join(dossierSpecs, f), 'utf8'), nom));
    }
  }

  return {
    fichiers,
    anomalies: calculerAnomalies(fichiers),
    informations: calculerInformations(fichiers, citationsSpecs),
  };
}

/** `prochain` : le prochain numéro libre sur toutes les copies des règles (D3). */
export function prochain({ racine, regles, ref }) {
  const { copies } = collecterCopies({ racine, regles, ref });
  return calculerProchain(lire(copies));
}

/**
 * `verifier` : les doublons dans le dossier courant, ou entre lui et la
 * branche d'intégration. Les autres worktrees ne sont pas comparés : ils sont
 * lus par `prochain`, pas jugés ici.
 *
 * Toutes les copies de la branche sont comparées au dossier, y compris celles
 * d'un fichier que le dossier porte aussi : un dossier basé sur un `main`
 * ancien ne masque pas un principe ajouté depuis. Mais un principe que
 * l'ancêtre commun portait déjà à l'identique et que le dossier a retouché
 * n'est pas un second numéro : `ecarterHerites` l'écarte de la comparaison.
 */
export function verifier({ racine, regles, ref }) {
  const { copies, ref: branche } = collecterCopies({ racine, regles, ref });
  const duDossier = lire(copies.filter((c) => c.origine === 'dossier'));
  let deLaBranche = lire(
    copies.filter((c) => c.origine === 'ref').map((c) => ({ ...c, fichier: `${branche.ref}:${c.fichier}` }))
  );
  const toutes = [...duDossier, ...deLaBranche];

  if (branche !== null) {
    const { racineReelle, toplevel, relatif } = contexteGit(racine, regles);
    const base = gitOuNull(racineReelle, ['merge-base', 'HEAD', branche.ref]);
    if (base !== null && base.trim() !== '') {
      deLaBranche = ecarterHerites(deLaBranche, lire(lireRef(toplevel, base.trim(), relatif)));
    }
  }
  return {
    doublons: trouverDoublons([...duDossier, ...deLaBranche]),
    informations: calculerInformations(toutes).filter((i) => i.type === 'trou'),
    ref: branche === null ? null : branche.ref,
  };
}

// --- Ligne de commande -------------------------------------------------------

class ErreurUsage extends Error {}

function analyserArguments(argv) {
  const [verbe, ...reste] = argv;
  if (verbe === undefined) throw new ErreurUsage('verbe manquant');
  if (!Object.hasOwn(VERBES, verbe)) throw new ErreurUsage(`verbe inconnu : « ${verbe} »`);
  const { requis, options } = VERBES[verbe];
  const connus = [...requis, ...options];
  const valeurs = {};
  for (let i = 0; i < reste.length; i++) {
    const jeton = reste[i];
    if (!jeton.startsWith('--')) throw new ErreurUsage(`argument superflu : « ${jeton} »`);
    const nom = jeton.slice(2);
    if (!connus.includes(nom)) throw new ErreurUsage(`drapeau inconnu pour « ${verbe} » : ${jeton}`);
    if (Object.hasOwn(valeurs, nom)) throw new ErreurUsage(`drapeau répété : ${jeton}`);
    const valeur = reste[i + 1];
    if (valeur === undefined || valeur.startsWith('--') || valeur.trim() === '') {
      throw new ErreurUsage(`le drapeau ${jeton} attend une valeur`);
    }
    valeurs[nom] = valeur;
    i++;
  }
  for (const nom of requis) {
    if (!Object.hasOwn(valeurs, nom)) throw new ErreurUsage(`drapeau requis manquant : --${nom}`);
  }
  return { verbe, valeurs };
}

const ligneEmplacement = (e) => `${e.fichier}:${e.ligne} « ${e.titre} »`;

/** Joue une ligne de commande ; rend le code de sortie. */
export function principal(argv) {
  let analyse;
  try {
    analyse = analyserArguments(argv);
  } catch (e) {
    if (!(e instanceof ErreurUsage)) throw e;
    process.stderr.write(`✗ ${e.message}\n${USAGE}\n`);
    return 2;
  }
  const { verbe, valeurs } = analyse;
  const args = { racine: valeurs.root, regles: valeurs.regles };
  try {
    if (verbe === 'inventaire') {
      const inventaire = construireInventaire({ ...args, specs: valeurs.specs });
      process.stdout.write(`${JSON.stringify(inventaire, null, 2)}\n`);
      return 0;
    }
    if (verbe === 'prochain') {
      process.stdout.write(`${prochain({ ...args, ref: valeurs.ref })}\n`);
      return 0;
    }
    const { doublons, informations, ref } = verifier({ ...args, ref: valeurs.ref });
    for (const i of informations) process.stdout.write(`ℹ trou : P${i.numero} (ni définition ni pierre tombale)\n`);
    if (doublons.length === 0) {
      process.stdout.write(`✓ aucun doublon${ref === null ? '' : ` (dossier et ${ref})`}\n`);
      return 0;
    }
    for (const d of doublons) {
      process.stderr.write(`✗ doublon P${d.numero} : ${d.emplacements.map(ligneEmplacement).join(' ≠ ')}\n`);
    }
    return 1;
  } catch (e) {
    process.stderr.write(`✗ ${e.message}\n`);
    return 1;
  }
}

const lanceDirectement =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (lanceDirectement) {
  process.exitCode = principal(process.argv.slice(2));
}
