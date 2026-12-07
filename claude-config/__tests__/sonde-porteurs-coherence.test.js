// Tests de l'outil tools/sdd/sonde-porteurs.mjs (SKILL-178, specs/skill-178.md).
//
// La sonde d'origine et de profondeur de `commands/mature.md` (§ Étape 1) était
// une prose que l'agent recomposait à chaque passe dans un heredoc ; elle est
// désormais un INSTRUMENT livré. Ce fichier épingle sa mécanique — celle que le
// skill ne décrit plus — sur des arborescences `specs/` de FIXTURES TEMPORAIRES
// (jamais le dépôt réel), cas SP1 à SP14 de la spec, plus SP15 (exécution
// directe du script).
//
// ⛔ La ligne de marqueur est construite ICI par `marqueur()` — c'est la forme
// que la sonde lit. Le verrou de DÉRIVE entre cette forme et celle que le CLI
// grave (`escalations close`) vit dans `marqueur-fermeture-coherence.test.js`
// (domicile unique du test de bout en bout) ; il n'est pas dupliqué ici.
//
// Mutations-témoins : remplacer le motif du script par une sous-chaîne non
// ancrée rougit SP6 ; retirer le retrait de `soi` rougit SP4 ; retirer l'appel à
// `echapperPourRegex` dans `motifMarqueur` rougit SP6 (id de porteur `X.1`, saut 2).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { afterEach, describe, it, expect } from 'vitest';

import { sonderSaut, sonderProfondeur, main } from '../tools/sdd/sonde-porteurs.mjs';
import { frontmatterOf, getKey, toPosixPath } from '../tools/sdd/preflight.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(__dirname, '..', 'tools', 'sdd', 'sonde-porteurs.mjs');

// --- Fixtures ---------------------------------------------------------------

const tmps = [];
function mkRoot() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sonde-porteurs-'));
  fs.mkdirSync(path.join(d, 'specs'));
  tmps.push(d);
  return d;
}
afterEach(() => {
  while (tmps.length) fs.rmSync(tmps.pop(), { recursive: true, force: true });
});

const DATE = '2026-01-02';
// La ligne que la sonde reconnaît. Construite, jamais recopiée d'un autre test.
const marqueur = (id, date = DATE) => `→ Traitée par ${id} (${date}).`;

// Écrit specs/<rel> ; `fm` = lignes du frontmatter ; `corps` = lignes du corps.
function spec(root, rel, { fm, corps = [], crlf = false }) {
  const abs = path.join(root, 'specs', rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const parts = fm === null ? [] : ['---', ...fm, '---', ''];
  let content = [...parts, ...corps, ''].join('\n');
  if (crlf) content = content.replace(/\n/g, '\r\n');
  fs.writeFileSync(abs, content);
  return abs;
}
const ticket = (id) => [`id: ${id}`, `title: ${id}`, 'type: ticket', 'status: todo'];
const chemin = (root, rel) => `${toPosixPath(root)}/specs/${rel}`;

// Chaîne de trois : T ← P1 ← P2 ← P3 (chaque Pn porte « Traitée par » son aval).
function chaine(root) {
  spec(root, 't.md', { fm: ticket('FIXT-T') });
  spec(root, 'p1.md', { fm: ticket('FIXT-P1'), corps: [marqueur('FIXT-T')] });
  spec(root, 'p2.md', { fm: ticket('FIXT-P2'), corps: [marqueur('FIXT-P1')] });
  spec(root, 'p3.md', { fm: ticket('FIXT-P3'), corps: [marqueur('FIXT-P2')] });
}

const lancer = (root, ...ids) =>
  main(['--root', root, ...ids.flatMap((i) => ['--ticket', i])]);

describe('SP1 — profondeur 0', () => {
  it('aucun marqueur → saut1 vide, saut2 vide, profondeur 0', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    spec(root, 'autre.md', { fm: ticket('FIXT-A'), corps: ['rien ici'] });
    const r = lancer(root, 'FIXT-T');
    expect(r.code).toBe(0);
    expect(JSON.parse(r.stdout)).toEqual({ 'FIXT-T': { saut1: [], saut2: {}, profondeur: 0 } });
  });
});

describe('SP2 — profondeur 1', () => {
  it('un porteur direct, lui-même sans porteur → profondeur 1', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    spec(root, 'p1.md', { fm: ticket('FIXT-P1'), corps: [marqueur('FIXT-T')] });
    const r = lancer(root, 'FIXT-T');
    expect(r.code).toBe(0);
    expect(JSON.parse(r.stdout)).toEqual({
      'FIXT-T': { saut1: [chemin(root, 'p1.md')], saut2: {}, profondeur: 1 },
    });
  });
});

describe('SP3 — profondeur 2+', () => {
  it('chaîne de trois : la marche s’arrête au saut 2, le troisième porteur n’apparaît nulle part', () => {
    const root = mkRoot();
    chaine(root);
    const r = lancer(root, 'FIXT-T');
    expect(r.code).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(out['FIXT-T']).toEqual({
      saut1: [chemin(root, 'p1.md')],
      saut2: { [chemin(root, 'p1.md')]: [chemin(root, 'p2.md')] },
      profondeur: '2+',
    });
    expect(r.stdout.includes('p3.md')).toBe(false);
  });
});

describe('SP4 — cas mixte : la propre spec du ticket', () => {
  it('la spec du ticket porte un marqueur à son id : retirée, les autres restent', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T'), corps: [marqueur('FIXT-T')] });
    spec(root, 'p1.md', { fm: ticket('FIXT-P1'), corps: [marqueur('FIXT-T')] });
    const out = JSON.parse(lancer(root, 'FIXT-T').stdout);
    expect(out['FIXT-T'].saut1).toEqual([chemin(root, 'p1.md')]);
    expect(out['FIXT-T'].saut1.includes(chemin(root, 't.md'))).toBe(false);
  });

  it('seule la propre spec porte le marqueur → origine ordinaire (profondeur 0)', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T'), corps: [marqueur('FIXT-T')] });
    const out = JSON.parse(lancer(root, 'FIXT-T').stdout);
    expect(out['FIXT-T']).toEqual({ saut1: [], saut2: {}, profondeur: 0 });
  });

  it('au saut 2, `soi` est la spec du porteur sondé, pas celle du ticket du lot', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    // P1 porte un marqueur à SON propre id : il ne doit pas compter comme son porteur.
    spec(root, 'p1.md', { fm: ticket('FIXT-P1'), corps: [marqueur('FIXT-T'), marqueur('FIXT-P1')] });
    const out = JSON.parse(lancer(root, 'FIXT-T').stdout);
    expect(out['FIXT-T'].saut2).toEqual({});
    expect(out['FIXT-T'].profondeur).toBe(1);
  });
});

describe('SP5 — CRLF', () => {
  it('un porteur à fins de ligne CRLF est trouvé', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    spec(root, 'p1.md', { fm: ticket('FIXT-P1'), corps: ['avant', marqueur('FIXT-T'), 'après'], crlf: true });
    const out = JSON.parse(lancer(root, 'FIXT-T').stdout);
    expect(out['FIXT-T'].saut1).toEqual([chemin(root, 'p1.md')]);
  });
});

describe('SP6 — ancrage', () => {
  it('un marqueur au milieu d’une phrase, ou sans date, ou suivi de texte, n’est pas un porteur', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    spec(root, 'prose.md', { fm: ticket('FIXT-A'), corps: [`Exemple : ${marqueur('FIXT-T')}`] });
    spec(root, 'sansdate.md', { fm: ticket('FIXT-B'), corps: ['→ Traitée par FIXT-T.'] });
    spec(root, 'suite.md', { fm: ticket('FIXT-C'), corps: [`${marqueur('FIXT-T')} et la suite`] });
    spec(root, 'avant.md', { fm: ticket('FIXT-D'), corps: [`- ${marqueur('FIXT-T')}`] });
    const out = JSON.parse(lancer(root, 'FIXT-T').stdout);
    expect(out['FIXT-T']).toEqual({ saut1: [], saut2: {}, profondeur: 0 });
  });

  it('`SKILL-1` ne matche pas un marqueur `SKILL-15` (et réciproquement)', () => {
    const root = mkRoot();
    spec(root, 'un.md', { fm: ticket('SKILL-1') });
    spec(root, 'quinze.md', { fm: ticket('SKILL-15'), corps: ['rien'] });
    spec(root, 'p.md', { fm: ticket('FIXT-P'), corps: [marqueur('SKILL-15')] });
    const out = JSON.parse(lancer(root, 'SKILL-1', 'SKILL-15').stdout);
    expect(out['SKILL-1'].saut1).toEqual([]);
    expect(out['SKILL-15'].saut1).toEqual([chemin(root, 'p.md')]);
  });

  it('un id de porteur à métacaractère de regex (saut 2) est échappé, jamais interprété', () => {
    // Seul le saut 2 échappe un id non validé par ID_VALIDE : il vient du
    // frontmatter du porteur. `X.1` non échappé matcherait `XY1` (le point
    // joker) ; échappé, il ne matche que le littéral `X.1`.
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    spec(root, 'p1.md', { fm: ['id: X.1', 'title: x', 'type: ticket'], corps: [marqueur('FIXT-T')] });
    spec(root, 'leurre.md', { fm: ticket('FIXT-LEURRE'), corps: [marqueur('XY1')] });
    const out = JSON.parse(lancer(root, 'FIXT-T').stdout);
    expect(out['FIXT-T'].saut1).toEqual([chemin(root, 'p1.md')]);
    expect(out['FIXT-T'].saut2).toEqual({});
    expect(out['FIXT-T'].profondeur).toBe(1);
  });
});

describe('SP7 — sous-dossier', () => {
  it('un porteur rangé dans specs/<sous-dossier>/ est trouvé', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    spec(root, 'archive/2026/p1.md', { fm: ticket('FIXT-P1'), corps: [marqueur('FIXT-T')] });
    const out = JSON.parse(lancer(root, 'FIXT-T').stdout);
    expect(out['FIXT-T'].saut1).toEqual([chemin(root, 'archive/2026/p1.md')]);
  });
});

describe('SP8 — l’id du porteur est lu dans le frontmatter', () => {
  it('un nom de fichier qui ne correspond pas à l’`id:` : le saut 2 sonde l’id du frontmatter, guillemets retirés', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    // Nom de fichier trompeur ET id entre guillemets.
    spec(root, 'zzz-sans-rapport.md', { fm: ['id: "X-1"', 'title: x', 'type: ticket'], corps: [marqueur('FIXT-T')] });
    spec(root, 'autre.md', { fm: ticket('FIXT-P2'), corps: [marqueur('X-1')] });
    // Un fichier dont le NOM ressemble à l’id du porteur ne doit pas compter.
    spec(root, 'x-1.md', { fm: ticket('FIXT-LEURRE'), corps: ['rien'] });
    const out = JSON.parse(lancer(root, 'FIXT-T').stdout);
    expect(out['FIXT-T'].saut1).toEqual([chemin(root, 'zzz-sans-rapport.md')]);
    expect(out['FIXT-T'].saut2).toEqual({
      [chemin(root, 'zzz-sans-rapport.md')]: [chemin(root, 'autre.md')],
    });
    expect(out['FIXT-T'].profondeur).toBe('2+');
  });

  it('un id entre apostrophes vaut le même id', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    spec(root, 'p.md', { fm: ["id: 'Q-9'", 'type: ticket'], corps: [marqueur('FIXT-T')] });
    spec(root, 'q.md', { fm: ticket('FIXT-Q'), corps: [marqueur('Q-9')] });
    const out = JSON.parse(lancer(root, 'FIXT-T').stdout);
    expect(out['FIXT-T'].profondeur).toBe('2+');
  });
});

describe('SP9 — maximum et branches', () => {
  it('deux porteurs directs, l’un à profondeur 1, l’autre à 2+ → 2+, saut2 rangé sous le seul porteur qui en a', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    // Le porteur « court » est parcouru en premier (ordre alphabétique des chemins).
    spec(root, 'a-court.md', { fm: ticket('FIXT-COURT'), corps: [marqueur('FIXT-T')] });
    spec(root, 'b-long.md', { fm: ticket('FIXT-LONG'), corps: [marqueur('FIXT-T')] });
    spec(root, 'c-amont.md', { fm: ticket('FIXT-AMONT'), corps: [marqueur('FIXT-LONG')] });
    const out = JSON.parse(lancer(root, 'FIXT-T').stdout);
    expect(out['FIXT-T'].saut1).toEqual([chemin(root, 'a-court.md'), chemin(root, 'b-long.md')]);
    expect(out['FIXT-T'].saut2).toEqual({ [chemin(root, 'b-long.md')]: [chemin(root, 'c-amont.md')] });
    expect(out['FIXT-T'].profondeur).toBe('2+');
  });
});

describe('SP10 — le filtre `type: ticket` n’écarte jamais un porteur', () => {
  it('un .md de specs/ sans `type: ticket` portant le marqueur reste un porteur', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    spec(root, 'note.md', { fm: ['id: FIXT-NOTE', 'title: une note', 'type: doc'], corps: [marqueur('FIXT-T')] });
    spec(root, 'brut.md', { fm: ['id: FIXT-BRUT'], corps: [marqueur('FIXT-T')] });
    const out = JSON.parse(lancer(root, 'FIXT-T').stdout);
    expect(out['FIXT-T'].saut1).toEqual([chemin(root, 'brut.md'), chemin(root, 'note.md')]);
  });

  it('le ticket sondé, lui, se retrouve par `type: ticket` : un id non-ticket est introuvable', () => {
    const root = mkRoot();
    spec(root, 'note.md', { fm: ['id: FIXT-NOTE', 'type: doc'] });
    const r = lancer(root, 'FIXT-NOTE');
    expect(r.code).toBe(2);
  });
});

describe('SP11 — lot de plusieurs ids', () => {
  it('un objet par id', () => {
    const root = mkRoot();
    chaine(root);
    spec(root, 'z.md', { fm: ticket('FIXT-Z') });
    const r = lancer(root, 'FIXT-T', 'FIXT-Z', 'FIXT-P1');
    expect(r.code).toBe(0);
    const out = JSON.parse(r.stdout);
    expect(Object.keys(out).sort()).toEqual(['FIXT-P1', 'FIXT-T', 'FIXT-Z']);
    expect(out['FIXT-Z']).toEqual({ saut1: [], saut2: {}, profondeur: 0 });
    expect(out['FIXT-T'].profondeur).toBe('2+');
    expect(out['FIXT-P1'].saut1).toEqual([chemin(root, 'p2.md')]);
    // P1 est sondé comme ticket du lot : son porteur P2 a lui-même P3 au-dessus.
    expect(out['FIXT-P1'].profondeur).toBe('2+');
  });
});

describe('SP12 — échecs', () => {
  it('racine sans specs/ → 2', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sonde-porteurs-'));
    tmps.push(d);
    const r = main(['--root', d, '--ticket', 'FIXT-T']);
    expect(r.code).toBe(2);
    expect(r.stderr).toMatch(/specs/);
  });

  it('drapeau inconnu → 2', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    expect(main(['--root', root, '--ticket', 'FIXT-T', '--bidon']).code).toBe(2);
    expect(main(['--root', root, '--ticket', 'FIXT-T', '--bidon', 'x']).code).toBe(2);
  });

  it('positionnel superflu → 2', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    expect(main(['--root', root, '--ticket', 'FIXT-T', 'surplus']).code).toBe(2);
  });

  it('`--ticket` sans valeur → 2 (fin d’argv, ou drapeau avalé comme valeur)', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    expect(main(['--root', root, '--ticket']).code).toBe(2);
    expect(main(['--root', root, '--ticket', '--ticket', 'FIXT-T']).code).toBe(2);
  });

  it('`--root` sans valeur, ou absent, ou sans ticket → 2', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    expect(main(['--ticket', 'FIXT-T', '--root']).code).toBe(2);
    expect(main(['--ticket', 'FIXT-T']).code).toBe(2);
    expect(main(['--root', root]).code).toBe(2);
    expect(main([]).code).toBe(2);
  });

  it('id du lot introuvable dans specs/ → 2', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    const r = lancer(root, 'FIXT-T', 'NOPE-9');
    expect(r.code).toBe(2);
    expect(r.stderr).toMatch(/NOPE-9/);
    expect(r.stdout || '').toBe('');
  });

  it('id syntaxiquement invalide → 2', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    for (const bad of ['SKILL-1(', 'A B', 'A.B', 'a|b', '']) {
      expect(lancer(root, bad).code, JSON.stringify(bad)).toBe(2);
    }
  });

  it('porteur du saut 1 sans `id:` lisible → 3', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    spec(root, 'sans-id.md', { fm: ['title: sans id', 'type: ticket'], corps: [marqueur('FIXT-T')] });
    const r = lancer(root, 'FIXT-T');
    expect(r.code).toBe(3);
    expect(r.stderr).toMatch(/sans-id\.md/);
  });

  it('porteur du saut 1 sans frontmatter du tout → 3', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    spec(root, 'nu.md', { fm: null, corps: [marqueur('FIXT-T')] });
    expect(lancer(root, 'FIXT-T').code).toBe(3);
  });

  it('porteur dont `id:` est vide ou ne vaut que des guillemets → 3', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    spec(root, 'vide.md', { fm: ['id: ""', 'type: ticket'], corps: [marqueur('FIXT-T')] });
    expect(lancer(root, 'FIXT-T').code).toBe(3);
  });

  it('erreur de lecture (un DOSSIER nommé x.md dans specs/) → code non nul, rien sur stdout', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    fs.mkdirSync(path.join(root, 'specs', 'x.md'));
    const r = lancer(root, 'FIXT-T');
    expect(r.code).not.toBe(0);
    expect(r.stdout || '').toBe('');
    expect((r.stderr || '').length).toBeGreaterThan(0);
  });

  it('un échec sur un id du lot n’émet aucun JSON partiel', () => {
    const root = mkRoot();
    spec(root, 't.md', { fm: ticket('FIXT-T') });
    const r = lancer(root, 'FIXT-T', 'NOPE-9');
    expect(r.stdout || '').toBe('');
  });
});

describe('SP13 — sonderSaut et sonderProfondeur appelés directement', () => {
  it('sur la fixture de SP3', () => {
    const root = mkRoot();
    chaine(root);
    expect(sonderSaut(root, 'FIXT-T')).toEqual([chemin(root, 'p1.md')]);
    expect(sonderSaut(root, 'FIXT-P1')).toEqual([chemin(root, 'p2.md')]);
    expect(sonderSaut(root, 'FIXT-P3')).toEqual([]);
    expect(sonderProfondeur(root, 'FIXT-T')).toEqual({
      saut1: [chemin(root, 'p1.md')],
      saut2: { [chemin(root, 'p1.md')]: [chemin(root, 'p2.md')] },
      profondeur: '2+',
    });
    expect(sonderProfondeur(root, 'FIXT-P3')).toEqual({ saut1: [], saut2: {}, profondeur: 0 });
  });

  it('lèvent une erreur portant un code pour un id introuvable (2)', () => {
    const root = mkRoot();
    chaine(root);
    for (const f of [sonderSaut, sonderProfondeur]) {
      let err = null;
      try {
        f(root, 'NOPE-9');
      } catch (e) {
        err = e;
      }
      expect(err, f.name).not.toBeNull();
      expect(err.code).toBe(2);
    }
  });

  it('acceptent une racine sous forme MSYS (/c/…) sans changer la forme de sortie', () => {
    if (process.platform !== 'win32') return;
    const root = mkRoot();
    chaine(root);
    const msys = '/' + root[0].toLowerCase() + root.slice(2).replace(/\\/g, '/');
    expect(sonderSaut(msys, 'FIXT-T')).toEqual([`${toPosixPath(msys)}/specs/p1.md`]);
  });
});

describe('SP14 — frontmatterOf et getKey exportés par preflight.mjs', () => {
  it('rendent l’`id:` d’une fixture', () => {
    const root = mkRoot();
    const abs = spec(root, 't.md', { fm: ticket('FIXT-T') });
    const fm = frontmatterOf(fs.readFileSync(abs, 'utf8'));
    expect(fm).not.toBeNull();
    expect(getKey(fm, 'id')).toBe('FIXT-T');
    expect(getKey(fm, 'type')).toBe('ticket');
    expect(getKey(fm, 'absent')).toBe('');
    expect(frontmatterOf('pas de frontmatter')).toBeNull();
  });
});

describe('SP15 — exécution directe du script', () => {
  it('`node sonde-porteurs.mjs --root … --ticket …` écrit le JSON sur stdout et sort en 0', () => {
    const root = mkRoot();
    chaine(root);
    const r = spawnSync(process.execPath, [SCRIPT, '--root', root, '--ticket', 'FIXT-T'], {
      encoding: 'utf8',
    });
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout)['FIXT-T'].profondeur).toBe('2+');
  });

  it('propage le code de sortie : id introuvable → 2, stderr renseigné', () => {
    const root = mkRoot();
    chaine(root);
    const r = spawnSync(process.execPath, [SCRIPT, '--root', root, '--ticket', 'NOPE-9'], {
      encoding: 'utf8',
    });
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/NOPE-9/);
    expect(r.stdout).toBe('');
  });
});
