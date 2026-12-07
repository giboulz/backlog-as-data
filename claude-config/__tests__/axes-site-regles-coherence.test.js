// Script de la part mécanique de `/axes-site --relire` — SKILL-204
// (specs/skill-204.md, § Tests, cas 1 à 11).
//
// `tools/axes-site/regles.mjs` exporte ses parties PURES (lecture d'un fichier
// de règle, anomalies, informations, prochain numéro, comparaison de titres),
// testées sans dépôt ; les verbes `inventaire`, `prochain` et `verifier` sont
// joués sur des dossiers de règles fabriqués sous `os.tmpdir()`, et pour
// `prochain` et `verifier` sur un dépôt git temporaire avec un worktree.
//
// ⚠️ Nom : le suffixe `-coherence` est imposé — `/send` ne joue que
// `__tests__/**/*-coherence.test.{js,ts}` (`test-selection-coherence.test.js`).

import { describe, it, expect, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  lireRegle,
  comparerTitres,
  calculerAnomalies,
  calculerInformations,
  calculerProchain,
  citationsDeSpec,
  construireInventaire,
  resoudreRef,
  ecarterHerites,
} from '../tools/axes-site/regles.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(__dirname, '..', 'tools', 'axes-site', 'regles.mjs');
const REGLES = '.claude/rules';

// --- Fabrique ---------------------------------------------------------------

const aNettoyer = [];
afterAll(() => {
  for (const d of aNettoyer) fs.rmSync(d, { recursive: true, force: true });
});

function dossierTemp(prefixe = 'axes-regles-') {
  const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), prefixe)));
  aNettoyer.push(d);
  return d;
}

function ecrire(racine, rel, contenu) {
  const f = path.join(racine, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, contenu);
}

function git(cwd, ...args) {
  return execFileSync(
    'git',
    ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args],
    { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
  ).trim();
}

// Une règle d'un principe par entrée `[numéro, titre]`.
const regleDe = (...principes) =>
  principes.map(([n, titre]) => `${n}. **P${n} — ${titre}.** Corps du principe.`).join('\n') + '\n';

// Un dépôt git avec une branche `main` et une règle `site.md` (P1, P2).
function creerDepot() {
  const dir = dossierTemp();
  git(dir, 'init', '-q', '-b', 'main');
  ecrire(dir, 'README.md', 'x\n');
  ecrire(dir, `${REGLES}/site.md`, regleDe([1, 'Un'], [2, 'Deux']));
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'init');
  return dir;
}

// Un worktree frère du dépôt, sur une nouvelle branche.
function ajouterWorktree(depot, branche) {
  const wt = path.join(dossierTemp('axes-regles-wt-'), 'wt');
  git(depot, 'worktree', 'add', '-q', wt, '-b', branche);
  return fs.realpathSync(wt);
}

function cli(...args) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

const prochain = (racine, ...extra) => cli('prochain', '--root', racine, '--regles', REGLES, ...extra);
const verifier = (racine, ...extra) => cli('verifier', '--root', racine, '--regles', REGLES, ...extra);

// Une entrée d'inventaire minimale, pour les parties pures.
const entree = (fichier, texte, paths = []) => ({ fichier, ...lireRegle(texte), paths });

// --- 1. Lecture d'un fichier ------------------------------------------------

describe('SKILL-204 — lireRegle (cas 1)', () => {
  const TEXTE = [
    '---', // 1
    'paths: ["app/**", "components/**"]', // 2
    '---', // 3
    '', // 4
    '# Règle du site', // 5
    '', // 6
    '1. **P1 — Des tailles fixes pour lire.** Un élément lu.', // 7
    '2. **P2 — Épuré.** Voir P1 et P7.', // 8
    '- **Complète P7.** Toucher ouvre la visionneuse.', // 9
    '- **P12 → fusionné dans P7** (2026-10-30)', // 10
    '- **P13 → retiré** (2026-10-30, plus défendu)', // 11
    'P14 (déplacé dans site.md, 2026-10-30)', // 12
    'P15 (vit dans site.md)', // 13
    '```', // 14
    '1. **P99 — Dans un bloc de code.**', // 15
    '```', // 16
  ].join('\n');

  // Mutation : ne lire que `**P<n> — ` en tête de ligne sans le marqueur de
  // liste, ou compter le numéro d'une définition comme une citation → rouge.
  it('rend les principes définis avec numéro, titre et ligne', () => {
    expect(lireRegle(TEXTE).principes).toEqual([
      { numero: 1, titre: 'Des tailles fixes pour lire.', ligne: 7 },
      { numero: 2, titre: 'Épuré.', ligne: 8 },
    ]);
  });

  // Mutation : ne pas sauter les blocs de code → P99 apparaît → rouge.
  it('ignore ce qui est dans un bloc de code', () => {
    const r = lireRegle(TEXTE);
    expect(r.principes.map((p) => p.numero)).not.toContain(99);
  });

  // Mutation : compter le P7 d'une pierre tombale comme citation → rouge.
  it('rend les pierres tombales, fusionnée et retirée, avec date et raison', () => {
    expect(lireRegle(TEXTE).pierresTombales).toEqual([
      { numero: 12, ligne: 10, issue: 'fusionne', vers: 7, date: '2026-10-30', raison: null },
      { numero: 13, ligne: 11, issue: 'retire', vers: null, date: '2026-10-30', raison: 'plus défendu' },
    ]);
  });

  it('rend les renvois avec le fichier et la date', () => {
    expect(lireRegle(TEXTE).renvois).toEqual([
      { numero: 14, ligne: 12, fichier: 'site.md', date: '2026-10-30' },
    ]);
  });

  // Les règles de whereismycard nomment déjà leurs fichiers en lien Markdown
  // (« vit dans [`site.md`](site.md) »). Mutation : revenir à un fichier sans `)`
  // ni `,` → le renvoi tombe en citation, `renvois` est vide → rouge.
  it('reconnaît un renvoi dont le fichier est écrit en lien Markdown', () => {
    const r = lireRegle(
      [
        'P14 (déplacé dans [`site.md`](site.md), 2026-10-30)',
        'P15 (déplacé dans `famille.md`, 2026-10-30)',
      ].join('\n')
    );
    expect(r.renvois).toEqual([
      { numero: 14, ligne: 1, fichier: 'site.md', date: '2026-10-30' },
      { numero: 15, ligne: 2, fichier: 'famille.md', date: '2026-10-30' },
    ]);
    expect(r.citations).toEqual([]);
  });

  // « Complète P7. » est la forme libre déjà présente sur whereismycard ; la
  // citation `P15 (vit dans …)` en est une aussi. Ni la définition, ni la
  // pierre tombale, ni le renvoi n'en sont.
  it('compte comme citations les occurrences hors définition, pierre tombale et renvoi', () => {
    expect(lireRegle(TEXTE).citations).toEqual([
      { numero: 1, ligne: 8 },
      { numero: 7, ligne: 8 },
      { numero: 7, ligne: 9 },
      { numero: 15, ligne: 13 },
    ]);
  });

  // Mutation : ne lire que le tableau en ligne → la forme liste rend [] → rouge.
  it('lit `paths:` sous ses deux formes : tableau en ligne et liste YAML', () => {
    expect(lireRegle(TEXTE).paths).toEqual(['app/**', 'components/**']);
    const yaml = ['---', 'paths:', '  - "specs/**/*.md"', "  - 'autre/*.md'", '---', '', 'corps'].join('\n');
    expect(lireRegle(yaml).paths).toEqual(['specs/**/*.md', 'autre/*.md']);
  });

  it('un fichier sans frontmatter n’a pas de paths', () => {
    expect(lireRegle(regleDe([1, 'Un'])).paths).toEqual([]);
  });

  it('la ligne d’une définition est comptée dans le fichier entier, frontmatter compris', () => {
    const t = ['---', 'paths: ["a/**"]', '---', '1. **P5 — Cinq.**'].join('\n');
    expect(lireRegle(t).principes).toEqual([{ numero: 5, titre: 'Cinq.', ligne: 4 }]);
  });

  it('une définition dont le titre n’est pas refermé sur la ligne prend le reste de la ligne', () => {
    expect(lireRegle('3. **P3 — Titre sans fin').principes).toEqual([
      { numero: 3, titre: 'Titre sans fin', ligne: 1 },
    ]);
  });
});

// --- 2. Doublons ------------------------------------------------------------

describe('SKILL-204 — doublon (cas 2) et comparaison de titres (D3 bis)', () => {
  const doublons = (entrees) => calculerAnomalies(entrees).filter((a) => a.type === 'doublon');

  // Mutation : comparer les titres bruts, ponctuation comprise → le cas
  // « même titre à un point près » sort en doublon → rouge.
  it('comparerTitres ignore la ponctuation finale et les espaces de bord', () => {
    expect(comparerTitres('Ce qui colle tient en une ligne.', 'Ce qui colle tient en une ligne')).toBe(true);
    expect(comparerTitres(' Épuré. ', 'Épuré')).toBe(true);
    expect(comparerTitres('Épuré', 'Épuré :')).toBe(true);
    expect(comparerTitres('Épuré', 'Compact')).toBe(false);
  });

  it('même numéro, titres différents, deux fichiers → anomalie « doublon »', () => {
    const d = doublons([
      entree('a.md', regleDe([16, 'Le verdict d’abord'])),
      entree('b.md', regleDe([16, 'Une autre idée'])),
    ]);
    expect(d).toHaveLength(1);
    expect(d[0].numero).toBe(16);
    expect(d[0].emplacements.map((e) => `${e.fichier}:${e.ligne}`).sort()).toEqual(['a.md:1', 'b.md:1']);
  });

  it('même numéro, titres différents, dans un même fichier → anomalie', () => {
    const t = regleDe([16, 'Le verdict d’abord']) + regleDe([16, 'Une autre idée']);
    expect(doublons([entree('a.md', t)])).toHaveLength(1);
  });

  // Un principe déplacé d'une copie à l'autre (D3 bis) n'est pas un doublon.
  it('même numéro, même titre, deux fichiers → pas d’anomalie', () => {
    expect(
      doublons([entree('a.md', regleDe([1, 'Des tailles fixes'])), entree('b.md', regleDe([1, 'Des tailles fixes']))])
    ).toEqual([]);
  });
});

// --- 3. Trou ----------------------------------------------------------------

describe('SKILL-204 — trou (cas 3)', () => {
  const trous = (entrees) => calculerInformations(entrees).filter((i) => i.type === 'trou');

  it('un numéro manquant sans pierre tombale est une information, pas une anomalie', () => {
    const entrees = [entree('a.md', regleDe([1, 'Un'], [3, 'Trois']))];
    expect(trous(entrees)).toEqual([{ type: 'trou', numero: 2 }]);
    expect(calculerAnomalies(entrees)).toEqual([]);
  });

  // Mutation : ne pas compter les pierres tombales comme « présentes » → rouge.
  it('avec une pierre tombale, le numéro n’apparaît pas', () => {
    const t = regleDe([1, 'Un'], [3, 'Trois']) + '- **P2 → retiré** (2026-10-30, abandonné)\n';
    expect(trous([entree('a.md', t)])).toEqual([]);
  });

  it('un numéro défini dans un autre fichier n’est pas un trou', () => {
    expect(trous([entree('a.md', regleDe([1, 'Un'])), entree('b.md', regleDe([2, 'Deux'], [3, 'Trois']))])).toEqual([]);
  });
});

// --- 4 et 5. Inventaire sur un dossier fabriqué -----------------------------

describe('SKILL-204 — inventaire : paths et specs (cas 4, 5)', () => {
  function projet() {
    const dir = dossierTemp();
    git(dir, 'init', '-q', '-b', 'main');
    ecrire(dir, 'app/page.tsx', 'x');
    ecrire(dir, 'app/deck/vue.tsx', 'x');
    ecrire(dir, 'components/carte.tsx', 'x');
    ecrire(dir, `${REGLES}/site.md`, ['---', 'paths: ["app/**", "components/**"]', '---', '', regleDe([1, 'Un'], [2, 'Deux'])].join('\n'));
    ecrire(
      dir,
      `${REGLES}/ecran.md`,
      ['---', 'paths:', '  - "nulle/part/**"', '  - "app/deck/*.tsx"', '---', '', regleDe([3, 'Trois'])].join('\n')
    );
    git(dir, 'add', '-A');
    git(dir, 'commit', '-q', '-m', 'init');
    return dir;
  }

  // Mutation : compter les fichiers non suivis, ou ne pas appeler matchesGlob
  // sur le motif tel qu'écrit → les comptes changent → rouge.
  it('un motif qui couvre des fichiers rend leur nombre ; un motif sans fichier est une anomalie', () => {
    const inv = construireInventaire({ racine: projet(), regles: REGLES });
    const site = inv.fichiers.find((f) => f.fichier === 'site.md');
    const ecran = inv.fichiers.find((f) => f.fichier === 'ecran.md');
    expect(site.paths).toEqual([
      { motif: 'app/**', couverts: 2 },
      { motif: 'components/**', couverts: 1 },
    ]);
    expect(ecran.paths).toEqual([
      { motif: 'nulle/part/**', couverts: 0 },
      { motif: 'app/deck/*.tsx', couverts: 1 },
    ]);
    expect(inv.anomalies.filter((a) => a.type === 'paths-sans-fichier')).toEqual([
      { type: 'paths-sans-fichier', fichier: 'ecran.md', motif: 'nulle/part/**' },
    ]);
  });

  it('un fichier non suivi par git n’est pas compté', () => {
    const dir = projet();
    ecrire(dir, 'nulle/part/brouillon.tsx', 'x');
    const inv = construireInventaire({ racine: dir, regles: REGLES });
    const ecran = inv.fichiers.find((f) => f.fichier === 'ecran.md');
    expect(ecran.paths[0]).toEqual({ motif: 'nulle/part/**', couverts: 0 });
  });

  it('citationsDeSpec rend les P<n> avec fichier et ligne, et ignore les mots qui les contiennent', () => {
    expect(citationsDeSpec('rien\nvoir P7 et P90\nSKILLP3 et P12px', 'specs/x.md')).toEqual([
      { numero: 7, fichier: 'specs/x.md', ligne: 2 },
      { numero: 90, fichier: 'specs/x.md', ligne: 2 },
    ]);
  });

  // Mutation : traiter un numéro cité mais défini comme « à vérifier » → rouge.
  it('--specs : un numéro cité sans définition est listé à vérifier avec fichier:ligne, parmi les informations', () => {
    const dir = projet();
    ecrire(dir, 'specs/deck-a.md', 'Le P2 est respecté.\nLa mesure P95 est stable.\n');
    ecrire(dir, 'specs/deck-b.md', 'ligne\nP95 encore.\n');
    const inv = construireInventaire({ racine: dir, regles: REGLES, specs: 'specs' });
    const aVerifier = inv.informations.filter((i) => i.type === 'cite-sans-definition');
    expect(aVerifier).toEqual([
      { type: 'cite-sans-definition', numero: 95, occurrences: ['specs/deck-a.md:2', 'specs/deck-b.md:2'] },
    ]);
    expect(inv.anomalies.some((a) => JSON.stringify(a).includes('95'))).toBe(false);
  });

  it('sans --specs, aucune information « cite-sans-definition »', () => {
    const dir = projet();
    ecrire(dir, 'specs/deck-a.md', 'P95\n');
    const inv = construireInventaire({ racine: dir, regles: REGLES });
    expect(inv.informations.filter((i) => i.type === 'cite-sans-definition')).toEqual([]);
  });

  it('le verbe inventaire du CLI rend le JSON sur la sortie standard', () => {
    const dir = projet();
    const r = cli('inventaire', '--root', dir, '--regles', REGLES);
    expect(r.code, r.err).toBe(0);
    const inv = JSON.parse(r.out);
    expect(inv.fichiers.map((f) => f.fichier)).toEqual(['ecran.md', 'site.md']);
    expect(Array.isArray(inv.anomalies)).toBe(true);
    expect(Array.isArray(inv.informations)).toBe(true);
  });
});

// --- 6. prochain : le calcul ------------------------------------------------

describe('SKILL-204 — prochain : le maximum plus un (cas 6)', () => {
  // Mutation : ne compter que les définitions → une pierre tombale en tête
  // rend son numéro au prochain appel → rouge.
  it('calculerProchain compte les pierres tombales et rend 1 sans aucun principe', () => {
    const t = regleDe([1, 'Un'], [4, 'Quatre']) + '- **P9 → retiré** (2026-10-30, abandonné)\n';
    expect(calculerProchain([lireRegle(t)])).toBe(10);
    expect(calculerProchain([lireRegle('# Rien\n')])).toBe(1);
    expect(calculerProchain([])).toBe(1);
  });

  it('CLI : le maximum plus un, et 1 sur un projet sans dossier de règles', () => {
    const dir = creerDepot();
    expect(prochain(dir).out.trim()).toBe('3');
    const vide = dossierTemp();
    git(vide, 'init', '-q', '-b', 'main');
    ecrire(vide, 'README.md', 'x');
    git(vide, 'add', '-A');
    git(vide, 'commit', '-q', '-m', 'init');
    const r = prochain(vide);
    expect(r.code, r.err).toBe(0);
    expect(r.out.trim()).toBe('1');
  });
});

// --- 7 et 8. prochain voit toutes les copies --------------------------------

describe('SKILL-204 — prochain lit toutes les copies (cas 7, 8)', () => {
  // Le garde contre la course : une refonte en cours dans un autre worktree,
  // sans commit, se voit. Mutation : ne lire que le dossier courant → rouge.
  it('voit un principe défini seulement dans un worktree, non commité, et le compte', () => {
    const dir = creerDepot();
    const wt = ajouterWorktree(dir, 'refonte-a');
    ecrire(wt, `${REGLES}/analyse.md`, regleDe([20, 'Une analyse']));
    const r = prochain(dir);
    expect(r.code, r.err).toBe(0);
    expect(r.out.trim()).toBe('21');
  });

  // Mutation : ne pas lire la branche d'intégration → rouge.
  it('voit un principe présent seulement sur la branche d’intégration', () => {
    const dir = creerDepot();
    git(dir, 'checkout', '-q', '-b', 'travail');
    git(dir, 'checkout', '-q', 'main');
    ecrire(dir, `${REGLES}/cartes.md`, regleDe([30, 'Des cartes']));
    git(dir, 'add', '-A');
    git(dir, 'commit', '-q', '-m', 'cartes');
    git(dir, 'checkout', '-q', 'travail');
    expect(fs.existsSync(path.join(dir, REGLES, 'cartes.md'))).toBe(false);
    const r = prochain(dir, '--ref', 'main');
    expect(r.code, r.err).toBe(0);
    expect(r.out.trim()).toBe('31');
  });

  it('un worktree sans dossier de règles est ignoré, pas une erreur', () => {
    const dir = creerDepot();
    const wt = ajouterWorktree(dir, 'refonte-b');
    fs.rmSync(path.join(wt, REGLES), { recursive: true, force: true });
    const r = prochain(dir);
    expect(r.code, r.err).toBe(0);
    expect(r.out.trim()).toBe('3');
  });

  it('lancé depuis un worktree, voit aussi le checkout principal', () => {
    const dir = creerDepot();
    const wt = ajouterWorktree(dir, 'refonte-c');
    ecrire(dir, `${REGLES}/goldfish.md`, regleDe([25, 'Une partie']));
    expect(prochain(wt).out.trim()).toBe('26');
  });
});

// --- 9. --ref ---------------------------------------------------------------

describe('SKILL-204 — branche d’intégration : --ref, défaut, main (cas 9, D3 ter)', () => {
  function depotAvecBrancheEnAvance(nomBranche, numero) {
    const dir = creerDepot();
    git(dir, 'checkout', '-q', '-b', nomBranche);
    ecrire(dir, `${REGLES}/avance.md`, regleDe([numero, 'En avance']));
    git(dir, 'add', '-A');
    git(dir, 'commit', '-q', '-m', 'avance');
    const sha = git(dir, 'rev-parse', 'HEAD');
    git(dir, 'checkout', '-q', 'main');
    return { dir, sha };
  }

  // Mutation : figer `main` dans le script → le dépôt dont la branche par
  // défaut est `trunk` rend 3 au lieu de 51 → rouge.
  it('sans --ref, prend la branche par défaut du dépôt (origin/HEAD)', () => {
    const { dir, sha } = depotAvecBrancheEnAvance('trunk', 50);
    git(dir, 'update-ref', 'refs/remotes/origin/trunk', sha);
    git(dir, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/trunk');
    expect(resoudreRef(dir)).toEqual({ ref: 'origin/trunk', source: 'origin-head' });
    expect(prochain(dir).out.trim()).toBe('51');
  });

  it('sans --ref ni origin/HEAD, prend `main`', () => {
    const dir = creerDepot();
    ecrire(dir, `${REGLES}/cartes.md`, regleDe([40, 'Des cartes']));
    git(dir, 'add', '-A');
    git(dir, 'commit', '-q', '-m', 'cartes');
    git(dir, 'checkout', '-q', '-b', 'autre', 'HEAD~1');
    expect(resoudreRef(dir)).toEqual({ ref: 'main', source: 'defaut' });
    expect(prochain(dir).out.trim()).toBe('41');
  });

  it('--ref nomme la branche, et l’emporte sur la branche par défaut', () => {
    const { dir } = depotAvecBrancheEnAvance('integration', 60);
    expect(resoudreRef(dir, 'integration')).toEqual({ ref: 'integration', source: 'option' });
    expect(prochain(dir, '--ref', 'integration').out.trim()).toBe('61');
    expect(prochain(dir).out.trim()).toBe('3');
  });

  it('--ref qui n’existe pas échoue au lieu d’être ignoré', () => {
    const dir = creerDepot();
    const r = prochain(dir, '--ref', 'nulle-part');
    expect(r.code).not.toBe(0);
    expect(r.err).toContain('nulle-part');
  });

  it('sans branche par défaut ni `main`, la branche est ignorée (aucune copie à lire)', () => {
    const dir = dossierTemp();
    git(dir, 'init', '-q', '-b', 'autre');
    ecrire(dir, `${REGLES}/site.md`, regleDe([1, 'Un']));
    git(dir, 'add', '-A');
    git(dir, 'commit', '-q', '-m', 'init');
    expect(resoudreRef(dir)).toBeNull();
    expect(prochain(dir).out.trim()).toBe('2');
  });
});

// --- 10. verifier -----------------------------------------------------------

describe('SKILL-204 — verifier (cas 10)', () => {
  // Mutation : ne comparer que les fichiers du dossier courant entre eux →
  // le doublon dossier/branche passe → rouge.
  it('sort en code non nul sur un doublon entre le dossier et la branche d’intégration', () => {
    // `main` porte P7 « Sept » ; la copie de travail, sur une autre branche
    // qui n'a pas ce commit, définit P7 « Autre chose » dans un autre fichier.
    // Le doublon n'existe qu'entre les deux : aucun des deux dossiers, lu seul,
    // n'en contient un.
    const dir = creerDepot();
    git(dir, 'checkout', '-q', '-b', 'travail');
    git(dir, 'checkout', '-q', 'main');
    ecrire(dir, `${REGLES}/cartes.md`, regleDe([7, 'Sept']));
    git(dir, 'add', '-A');
    git(dir, 'commit', '-q', '-m', 'cartes');
    git(dir, 'checkout', '-q', 'travail');
    ecrire(dir, `${REGLES}/analyse.md`, regleDe([7, 'Autre chose']));
    const r = verifier(dir);
    expect(r.code).toBe(1);
    expect(r.err + r.out).toContain('P7');
    expect(r.err).toContain('main:cartes.md');
  });

  it('sort en code non nul sur un doublon dans le seul dossier courant', () => {
    const dir = creerDepot();
    ecrire(dir, `${REGLES}/a.md`, regleDe([8, 'Huit']));
    ecrire(dir, `${REGLES}/b.md`, regleDe([8, 'Autre chose']));
    expect(verifier(dir).code).toBe(1);
  });

  // Un principe déplacé : le même numéro, le même titre, d'une copie à l'autre.
  it('sort en zéro quand le même principe a seulement changé de fichier', () => {
    const dir = creerDepot();
    ecrire(dir, `${REGLES}/famille.md`, regleDe([2, 'Deux']));
    const r = verifier(dir);
    expect(r.code, r.err + r.out).toBe(0);
  });

  it('sort en zéro avec un simple trou', () => {
    const dir = creerDepot();
    ecrire(dir, `${REGLES}/famille.md`, regleDe([5, 'Cinq']));
    const r = verifier(dir);
    expect(r.code, r.err + r.out).toBe(0);
  });

  it('un doublon avec un worktree voisin n’est pas l’objet de verifier', () => {
    const dir = creerDepot();
    const wt = ajouterWorktree(dir, 'refonte-d');
    ecrire(wt, `${REGLES}/autre.md`, regleDe([2, 'Un titre qui diffère']));
    expect(verifier(dir).code).toBe(0);
  });

  // Une scission ou une reformulation réécrit un principe de la branche dans
  // l'arbre de travail, sans commit : aucun numéro n'est pris deux fois.
  // Mutation : comparer toutes les copies de la branche sans écarter celles que
  // l'arbre de travail a seulement retouchées → rouge.
  it('sort en zéro quand l’arbre de travail retitre un principe que la branche porte déjà', () => {
    const dir = creerDepot();
    ecrire(dir, `${REGLES}/site.md`, regleDe([1, 'Un'], [2, 'Deux, reformulé'], [3, 'Trois']));
    const r = verifier(dir);
    expect(r.code, r.err + r.out).toBe(0);
  });

  // Même retouche, mais la branche a avancé depuis : le principe de la branche
  // n'est plus celui de l'ancêtre commun. Deux copies divergent, c'est un
  // conflit réel. Mutation : écarter toute copie de la branche au même numéro
  // → rouge.
  it('sort en code non nul quand la branche a retitré le principe depuis la base du dossier', () => {
    const dir = creerDepot();
    git(dir, 'checkout', '-q', '-b', 'travail');
    git(dir, 'checkout', '-q', 'main');
    ecrire(dir, `${REGLES}/site.md`, regleDe([1, 'Un'], [2, 'Deux, vu par une autre refonte']));
    git(dir, 'commit', '-q', '-am', 'retitre');
    git(dir, 'checkout', '-q', 'travail');
    ecrire(dir, `${REGLES}/site.md`, regleDe([1, 'Un'], [2, 'Deux, vu par moi']));
    const r = verifier(dir);
    expect(r.code).toBe(1);
    expect(r.err).toContain('P2');
  });

  // La course que le garde ferme : la branche a pris P3 dans le même fichier
  // depuis la base du dossier, et le dossier y prend P3 aussi.
  it('sort en code non nul quand la branche a ajouté, dans le même fichier, le numéro que le dossier prend', () => {
    const dir = creerDepot();
    git(dir, 'checkout', '-q', '-b', 'travail');
    git(dir, 'checkout', '-q', 'main');
    ecrire(dir, `${REGLES}/site.md`, regleDe([1, 'Un'], [2, 'Deux'], [3, 'Pris ailleurs']));
    git(dir, 'commit', '-q', '-am', 'p3');
    git(dir, 'checkout', '-q', 'travail');
    ecrire(dir, `${REGLES}/site.md`, regleDe([1, 'Un'], [2, 'Deux'], [3, 'Pris ici']));
    const r = verifier(dir);
    expect(r.code).toBe(1);
    expect(r.err).toContain('P3');
  });
});

describe('SKILL-204 — ecarterHerites : les principes de la branche que le dossier a seulement retouchés', () => {
  const regle = (fichier, ...principes) => entree(fichier, regleDe(...principes));

  it('écarte un principe de la branche identique, au titre près, à celui de l’ancêtre commun', () => {
    const ref = [regle('main:site.md', [1, 'Un'], [2, 'Deux'])];
    const base = [regle('site.md', [1, 'Un'], [2, 'Deux'])];
    const r = ecarterHerites(ref, base);
    expect(r[0].principes).toEqual([]);
    expect(r[0].fichier).toBe('main:site.md');
  });

  it('garde un principe que l’ancêtre commun n’avait pas, ou avec un autre titre', () => {
    const ref = [regle('main:site.md', [1, 'Un'], [2, 'Deux autrement'], [3, 'Trois'])];
    const base = [regle('site.md', [1, 'Un'], [2, 'Deux'])];
    expect(ecarterHerites(ref, base)[0].principes.map((p) => p.numero)).toEqual([2, 3]);
  });

  it('compare les titres comme comparerTitres (ponctuation finale, blancs)', () => {
    const ref = [entree('main:site.md', '1. **P1 — Un  titre.** x\n')];
    const base = [entree('site.md', '1. **P1 — Un titre** x\n')];
    expect(ecarterHerites(ref, base)[0].principes).toEqual([]);
  });
});

// --- 11. CLI : usage --------------------------------------------------------

describe('SKILL-204 — CLI : verbe, drapeau, argument (cas 11)', () => {
  const casDEchec = [
    ['aucun argument', []],
    ['verbe inconnu', ['bogus', '--root', '.', '--regles', REGLES]],
    ['drapeau inconnu', ['inventaire', '--root', '.', '--regles', REGLES, '--bogus', 'x']],
    ['--regles manquant', ['prochain', '--root', '.']],
    ['--root manquant', ['verifier', '--regles', REGLES]],
    ['drapeau valué sans valeur', ['prochain', '--root']],
    ['drapeau valué suivi d’un drapeau', ['prochain', '--root', '--regles', REGLES]],
    ['positionnel superflu', ['prochain', '--root', '.', '--regles', REGLES, 'en-trop']],
    ['--specs sur prochain', ['prochain', '--root', '.', '--regles', REGLES, '--specs', 'specs']],
    ['--ref sur inventaire', ['inventaire', '--root', '.', '--regles', REGLES, '--ref', 'main']],
    ['drapeau répété', ['prochain', '--root', '.', '--root', '.', '--regles', REGLES]],
  ];

  for (const [nom, args] of casDEchec) {
    // Mutation : ignorer le jeton fautif → code 0 ou valeur inventée → rouge.
    it(`${nom} → code non nul et ligne d’usage`, () => {
      const r = cli(...args);
      expect(r.code, `${nom} : ${r.out}`).not.toBe(0);
      expect(r.err).toContain('Usage');
      expect(r.out).toBe('');
    });
  }
});

// --- SKILL-209 : la définition en titre -------------------------------------

describe('SKILL-209 — définition en titre', () => {
  const lu = (texte) => lireRegle(texte);
  const doublons = (entrees) => calculerAnomalies(entrees).filter((a) => a.type === 'doublon');
  const trous = (entrees) => calculerInformations(entrees).filter((i) => i.type === 'trou');

  // Mutation : retirer la reconnaissance de la forme titre → rouge.
  it('T1 — un titre ##, ### ou #### « P<n> — » est un principe', () => {
    expect(lu('### P5 — Lisibilité\n').principes).toEqual([{ numero: 5, titre: 'Lisibilité', ligne: 1 }]);
    expect(lu('x\n## P6 — Six\n').principes).toEqual([{ numero: 6, titre: 'Six', ligne: 2 }]);
    expect(lu('#### P7 — Sept\n').principes).toEqual([{ numero: 7, titre: 'Sept', ligne: 1 }]);
  });

  it('T2 — gras fermant retiré, reste de la ligne, séquence de fermeture ATX retirée', () => {
    expect(lu('### **P8 — Contraste.**\n').principes[0].titre).toBe('Contraste.');
    expect(lu('### P9 — Titre sans fermeture\n').principes[0].titre).toBe('Titre sans fermeture');
    expect(lu('### P10 — Rythme ###\n').principes[0].titre).toBe('Rythme');
  });

  it('T3 — un titre de niveau 1 ou 5-6 n’est pas une définition (reste citation)', () => {
    const r = lu('# P1 — Un\n##### P2 — Deux\n');
    expect(r.principes).toEqual([]);
    expect(r.citations.map((c) => c.numero)).toEqual([1, 2]);
  });

  it('T4 — un titre dans un bloc de code n’est pas lu', () => {
    expect(lu('```\n### P5 — Dans le code\n```\n').principes).toEqual([]);
  });

  it('T5 — la ligne d’une définition en titre ne cite pas son propre numéro', () => {
    expect(lu('### P5 — Titre\n').citations).toEqual([]);
    expect(lu('### P5 — Complète P7\n').citations).toEqual([{ numero: 7, ligne: 1 }]);
  });

  it('T6 — un trait d’union n’est pas le tiret cadratin', () => {
    expect(lu('### P5 - tiret court\n').principes).toEqual([]);
  });

  // Mutation : ne pas lire la forme titre dans le calcul → rouge.
  it('T7 — calculerProchain sur une règle liste et une règle titres', () => {
    const titres = '### P2 — Deux\n### P22 — Vingt-deux\n';
    expect(calculerProchain([lu(regleDe([1, 'Un'])), lu(titres)])).toBe(23);
  });

  it('T8 — doublon entre forme liste et forme titre, comparés par titre', () => {
    expect(doublons([entree('a.md', regleDe([4, 'A'])), entree('b.md', '### P4 — B\n')])).toHaveLength(1);
    expect(doublons([entree('a.md', '### P4 — A\n'), entree('b.md', regleDe([4, 'A']))])).toEqual([]);
  });

  it('T9 — les définitions en titre comptent pour les trous', () => {
    expect(trous([entree('a.md', '### P1 — Un\n### P2 — Deux\n### P3 — Trois\n')])).toEqual([]);
    expect(trous([entree('a.md', regleDe([1, 'Un'])), entree('b.md', '### P3 — Trois\n')])).toEqual([
      { type: 'trou', numero: 2 },
    ]);
  });

  const reglesEnTitres = () => {
    const dir = dossierTemp();
    git(dir, 'init', '-q', '-b', 'main');
    ecrire(dir, 'README.md', 'x\n');
    const corps = ['# Règle', ''];
    for (let n = 1; n <= 4; n++) corps.push(`- **P${n} → retiré** (2026-10-30, test)`);
    for (let n = 5; n <= 22; n++) corps.push('', `### P${n} — Principe ${n}`, 'Corps.');
    ecrire(dir, `${REGLES}/filiere.md`, corps.join('\n') + '\n');
    git(dir, 'add', '-A');
    git(dir, 'commit', '-q', '-m', 'init');
    return dir;
  };

  it('T10 — CLI prochain sur des règles qui ne définissent qu’en titres', () => {
    const r = prochain(reglesEnTitres());
    expect(r.code, r.err).toBe(0);
    expect(r.out.trim()).toBe('23');
  });

  it('T11 — CLI inventaire liste ces principes sous `principes`, pas sous `citations`', () => {
    const inv = construireInventaire({ racine: reglesEnTitres(), regles: REGLES });
    const f = inv.fichiers.find((x) => x.fichier === 'filiere.md');
    expect(f.principes.map((p) => p.numero)).toEqual(Array.from({ length: 18 }, (_, i) => i + 5));
    expect(f.citations).toEqual([]);
  });

  it('T12 — verifier échoue sur P5 en titre ici et en liste sur la branche d’intégration', () => {
    const dir = creerDepot();
    git(dir, 'checkout', '-q', '-b', 'travail');
    git(dir, 'checkout', '-q', 'main');
    ecrire(dir, `${REGLES}/cartes.md`, regleDe([5, 'Cinq']));
    git(dir, 'add', '-A');
    git(dir, 'commit', '-q', '-m', 'cartes');
    git(dir, 'checkout', '-q', 'travail');
    ecrire(dir, `${REGLES}/analyse.md`, '### P5 — Autre chose\n');
    const r = verifier(dir);
    expect(r.code).toBe(1);
    expect(r.err + r.out).toContain('P5');
  });

  it('T16 — le docblock de regles.mjs nomme les deux formes', () => {
    const src = fs.readFileSync(SCRIPT, 'utf8');
    const tete = src.slice(0, src.indexOf('\nimport '));
    expect(tete).toContain('**P<n> — ');
    expect(tete).toContain('### P<n> — ');
  });
});

describe('SKILL-216 — section `## Candidats site`', () => {
  // Garde de lecture (D3) : verte d'avance, aucun code ne change.
  it('T3 — un candidat site en liste après un titre ### est lu comme principe, titre sans marqueur', () => {
    const r = lireRegle('### P22 — Rythme\ncorps\n## Candidats site\n- **P23 — Contraste.** (candidat site)\n');
    expect(r.principes.map((p) => p.numero)).toEqual([22, 23]);
    expect(r.principes[1].titre).toBe('Contraste.');
  });
});

// SKILL-220 (specs/skill-220.md, D2, M10) : le script ne change pas. Une règle de
// marque (titre, sections, ni `**P<n> — ` ni `paths:`) rangée dans le dossier des
// règles n'y ajoute aucun principe, aucun numéro, aucune anomalie.
describe('SKILL-220 — D2 : un fichier de marque ne change rien au script', () => {
  const MARQUE = [
    '# Marque',
    '',
    '## Positionnement',
    'Un outil de collection, sobre et précis.',
    '',
    '## Personnalité',
    'Précise, chaleureuse, jamais bavarde. Ce que la marque n’est pas : tapageuse.',
    '',
    '## Actifs distinctifs',
    '- Le liseré doré.',
    '',
    '## Voix',
    'Tutoiement ; phrases courtes.',
    '',
  ].join('\n');
  const SITE = regleDe([1, 'Un'], [2, 'Deux']);

  const regle = (fichier, texte) => ({ fichier, ...lireRegle(texte) });

  // Garde d'identité, verte d'avance (le script n'est pas modifié) — Mutation :
  // ajouter un `**P9 — ` au texte de marque → rouge (prochain passe à 10).
  it('M10. lireRegle d’un texte de marque rend tout vide ; anomalies et prochain valent ceux de la règle de site seule', () => {
    const m = lireRegle(MARQUE);
    expect(m.principes).toEqual([]);
    expect(m.pierresTombales).toEqual([]);
    expect(m.paths).toEqual([]);

    const seule = [regle('site.md', SITE)];
    const avecMarque = [...seule, regle('marque.md', MARQUE)];
    expect(calculerAnomalies(avecMarque)).toEqual(calculerAnomalies(seule));
    expect(calculerProchain(avecMarque)).toBe(calculerProchain(seule));
    expect(calculerProchain(avecMarque)).toBe(3);
  });
});

// SKILL-247 (specs/skill-247.md, D4, cas 12) : le script ne change pas. Les lignes « Tâche
// servie » et « L’emporte sur », dans le corps d'une définition (sous-éléments d'un élément
// de liste, paragraphes sous un titre), ne sont ni des définitions ni des anomalies ; un
// `P<n>` qu'elles contiennent est une citation.
describe('SKILL-247 — D4 : les lignes du corps d’une définition ne changent rien au script', () => {
  const SANS = [
    '# Règle',
    '',
    '- **P1 — Premier.** Énoncé un.',
    '',
    '### P2 — Second',
    'Énoncé deux.',
    '',
  ].join('\n');
  const AVEC = [
    '# Règle',
    '',
    '- **P1 — Premier.** Énoncé un.',
    '  - Tâche servie : lire la fiche.',
    '  - L’emporte sur : la densité, même au détriment de P2.',
    '',
    '### P2 — Second',
    'Énoncé deux.',
    '',
    'Tâche servie : aucune — cohérence.',
    '',
    'L’emporte sur : aucune qualité nommée.',
    '',
  ].join('\n');

  const numerosEtTitres = (texte) => lireRegle(texte).principes.map(({ numero, titre }) => ({ numero, titre }));

  // Garde de non-régression, verte dès l'écriture (le script n'est pas modifié) — Mutation
  // (au codage) : écrire un sous-élément qui commence par `**P3 — ` → un troisième principe
  // apparaît, le cas rougit.
  it('12. deux principes (liste, titre) avec leurs lignes rendent ceux de la règle sans ces lignes, plus une citation de P2 ; aucune anomalie', () => {
    const avec = lireRegle(AVEC);
    expect(numerosEtTitres(AVEC)).toEqual(numerosEtTitres(SANS));
    expect(avec.principes).toHaveLength(2);
    expect(lireRegle(SANS).citations).toEqual([]);
    expect(avec.citations).toEqual([{ numero: 2, ligne: 5 }]);
    // `calculerAnomalies` attend `{ fichier, principes, paths }` : `lireRegle` ne rend ni
    // `fichier` ni `couverts`, l'entrée est construite ici.
    expect(calculerAnomalies([{ fichier: 'r.md', principes: avec.principes, paths: [] }])).toEqual([]);
  });
});
