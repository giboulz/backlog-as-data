// SKILL-273 — lancer une voie d'un plan `/suivi` en conversation liée, par `/go`.
//
// Fichier nommé d'après son SUJET (l'état d'UNE voie, et le skill qui le lit),
// jamais d'après le ticket ; le suffixe `-coherence` le garde dans le filet de
// `/send` (`test-selection-coherence.test.js`, SKILL-65 D2). Il couvre le
// § Tests de specs/skill-273.md :
//   - V1 à V14 : le verbe `voie` de `tools/suivi/render.mjs`, joué par `main()`
//     sur des dépôts git TEMPORAIRES et un home TEMPORAIRE — jamais le vrai
//     `~/.claude/suivi`, jamais un dépôt hôte réel ;
//   - G1 à G4 : la cohérence de `commands/go.md` et de `commands/suivi.md`.
//
// ⚠️ Convention du dépôt (D3 de specs/skill-03.md) : chaque test documente en
// commentaire la MUTATION qui doit le faire rougir.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, afterEach } from 'vitest';
// Import d'espace de noms : un export manquant (`DRAPEAUX_VOIE`) rend chaque
// test rouge pour sa raison, au lieu de casser le chargement du fichier entier.
import * as render from '../tools/suivi/render.mjs';

const { main, lireDonnees, parseArgs } = render;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const NOW = '2026-12-03T10:00:00.000Z';

// ---------------------------------------------------------------------------
// Fixtures — dépôts git temporaires (le rendu exige `rev-parse HEAD`)
// ---------------------------------------------------------------------------

const tmpDirs = [];
function tmpDir(prefix) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(d);
  return d;
}

afterEach(() => {
  for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

function git(cwd, args) {
  const res = spawnSync('git', ['-c', 'core.autocrlf=false', ...args], { cwd, encoding: 'utf8' });
  if (res.status !== 0) throw new Error(`git ${args.join(' ')} a échoué (${res.status}) : ${res.stderr}`);
  return res.stdout.trim();
}

function backlogDe(statuts) {
  return Object.entries(statuts).map(([id, status]) => ({ id, status, file: `specs/${id.toLowerCase()}.md` }));
}

/** Dépôt jetable : un `backlog.json` minimal, un commit. */
function depot(statuts) {
  const repo = tmpDir('suivi-voie-depot-');
  git(repo, ['init', '-q', '-b', 'main']);
  git(repo, ['config', 'user.email', 'test@example.com']);
  git(repo, ['config', 'user.name', 'Test']);
  git(repo, ['config', 'commit.gpgsign', 'false']);
  fs.writeFileSync(path.join(repo, 'backlog.json'), JSON.stringify({ tickets: backlogDe(statuts) }, null, 2) + '\n');
  git(repo, ['add', 'backlog.json']);
  git(repo, ['commit', '-q', '-m', 'init']);
  return repo;
}

function poserPlan(repo, plan, slug) {
  const dir = path.join(repo, '.claude', 'suivi');
  fs.mkdirSync(dir, { recursive: true });
  const p = path.join(dir, `${slug}.json`);
  fs.writeFileSync(p, JSON.stringify(plan, null, 2) + '\n');
  return p;
}

function lancer(argv) {
  const out = [];
  const err = [];
  const code = main(argv, {
    now: () => new Date(NOW),
    stdout: (s) => out.push(s),
    stderr: (s) => err.push(s),
  });
  return { code, stdout: out.join(''), stderr: err.join('') };
}

/**
 * Plan principal. V1 : une voie humaine (V1-a), une voie lançable dont un
 * ticket est livré au milieu (V1-b), une voie SANS titre (V1-c), une voie
 * `wip` + `merged` (V1-d) ; V2 attend la voie humaine V1-a (vague bloquée).
 */
function planVoie() {
  return {
    sujet: 'lancer une voie',
    vagues: [
      {
        id: 'V1',
        titre: 'parallèle',
        apres: [],
        voies: [
          { id: 'V1-a', titre: 'calibration', humain: true, etapes: ['relais calibration'], fichiers: ['marketing/'] },
          { id: 'V1-b', titre: 'précons', tickets: ['P-1', 'P-7', 'P-2'], fichiers: ['app/precons/**'] },
          { id: 'V1-c', tickets: ['P-3'], fichiers: ['c/'] },
          { id: 'V1-d', titre: 'suite', tickets: ['P-4', 'P-5'], fichiers: ['d/'] },
        ],
      },
      { id: 'V2', titre: 'après la calibration', apres: ['V1-a'], voies: [{ id: 'V2-a', titre: 'analytics', tickets: ['P-6'], fichiers: ['lib/a/'] }] },
    ],
  };
}
const STATUTS = { 'P-1': 'todo', 'P-2': 'maturing', 'P-3': 'todo', 'P-4': 'wip', 'P-5': 'merged', 'P-6': 'todo', 'P-7': 'shipped' };
const SLUG = 'lancer-une-voie';

function fixture(plan = planVoie(), statuts = STATUTS, slug = SLUG) {
  const repo = depot(statuts);
  const planPath = poserPlan(repo, plan, slug);
  const home = tmpDir('suivi-voie-home-');
  return { repo, plan: planPath, home, base: ['--plan', planPath, '--main', repo, '--home', home] };
}

/** Le verbe `voie` : code 0 attendu, la ligne JSON parsée. */
function voie(f, id, extra = []) {
  const r = lancer(['voie', ...f.base, '--voie', id, ...extra]);
  expect(r.code, r.stderr).toBe(0);
  expect(r.stdout.endsWith('\n') && r.stdout.trimEnd().split('\n').length === 1, `une seule ligne attendue : ${r.stdout}`).toBe(true);
  return JSON.parse(r.stdout);
}

/** `page --rapport` sur les mêmes drapeaux, puis la voie telle que la page rendue la porte. */
function voieDeLaPage(f, id, extra = []) {
  const r = lancer(['page', ...f.base, ...extra, '--rapport']);
  expect(r.code, r.stderr).toBe(0);
  const donnees = lireDonnees(fs.readFileSync(f.plan.replace(/\.json$/, '.html'), 'utf8'));
  const v = donnees.voies.find((x) => x.id === id);
  expect(v, `voie ${id} absente de la page`).toBeTruthy();
  return v;
}

// ---------------------------------------------------------------------------
// V1 à V14 — le verbe `voie`
// ---------------------------------------------------------------------------

describe('SKILL-273 — verbe `voie` de render.mjs (lecture seule)', () => {
  it('V1 — voie lançable : JSON complet, commande des ids `todo`/`maturing` dans l’ordre', () => {
    // ⚠️ Mutation : retirer un champ de la sortie, ou rendre les ids de tous
    // les tickets dans `tickets` sans leur statut → rouge.
    const f = fixture();
    expect(voie(f, 'V1-b')).toEqual({
      plan: SLUG,
      sujet: 'lancer une voie',
      voie: 'V1-b',
      titre: 'précons',
      vague: 'V1',
      marqueur: render.A_FAIRE,
      humain: false,
      tickets: [
        { id: 'P-1', statut: 'todo' },
        { id: 'P-7', statut: 'shipped' },
        { id: 'P-2', statut: 'maturing' },
      ],
      fichiers: ['app/precons/**'],
      commande: '/sdd-run-lot P-1 P-2',
      lancable: true,
      raison: null,
    });
  });

  it('V2 — casse : `--voie v1-b` trouve `V1-b`, la sortie rend l’id canonique', () => {
    // ⚠️ Mutation : comparer les ids à l'identique (sans `toLowerCase`) → rouge (code 2).
    const f = fixture();
    expect(voie(f, 'v1-b').voie).toBe('V1-b');
  });

  it('V3 — introuvable : code 2, message qui liste les ids de voie du plan', () => {
    // ⚠️ Mutation : sortir en 1 sur une voie introuvable → rouge.
    const f = fixture();
    const r = lancer(['voie', ...f.base, '--voie', 'V9-z']);
    expect(r.code).toBe(2);
    expect(r.stdout).toBe('');
    expect(r.stderr).toContain('V9-z');
    for (const id of ['V1-a', 'V1-b', 'V1-c', 'V1-d', 'V2-a']) expect(r.stderr).toContain(id);
  });

  it('V4 — voie humaine : `commande: null`, `lancable: false`', () => {
    // ⚠️ Mutation : `lancable` à `true` sans condition → rouge.
    const f = fixture();
    expect(voie(f, 'V1-a')).toMatchObject({ voie: 'V1-a', humain: true, commande: null, lancable: false });
  });

  it('V5 — vague bloquée : `lancable: false`, et la raison est celle de la page rendue par `page --rapport`', () => {
    // ⚠️ Mutation : `lancable` à `true` sans condition → rouge.
    const f = fixture();
    const v = voie(f, 'V2-a', ['--pull-ok']);
    expect(v).toMatchObject({ vague: 'V2', commande: '/sdd-run-lot P-6', lancable: false, raison: 'attend V1-a' });
    expect(v.raison).toBe(voieDeLaPage(f, 'V2-a', ['--pull-ok']).raison);
  });

  it('V6 — limite des 3 voies actives : trois voies en `--conv`, la quatrième voie libre n’est pas lançable', () => {
    // ⚠️ Mutation : `lancable` à `true` sans condition → rouge.
    const plan = {
      sujet: 'quatre voies',
      vagues: [
        {
          id: 'V1',
          titre: 'parallèle',
          apres: [],
          voies: ['a', 'b', 'c', 'd'].map((x, i) => ({ id: `V1-${x}`, titre: x, tickets: [`Q-${i + 1}`], fichiers: [`${x}/`] })),
        },
      ],
    };
    const f = fixture(plan, { 'Q-1': 'todo', 'Q-2': 'todo', 'Q-3': 'todo', 'Q-4': 'todo' }, 'quatre-voies');
    const convs = ['--conv', 'V1-a=A · quatre voies', '--conv', 'V1-b=B · quatre voies', '--conv', 'V1-c=C · quatre voies'];
    const v = voie(f, 'V1-d', convs);
    expect(v).toMatchObject({ commande: '/sdd-run-lot Q-4', lancable: false });
    expect(v.raison).toBe("en attente d'une voie libre (V1-a, V1-b, V1-c en cours, au plus 3)");
    expect(v.raison).toBe(voieDeLaPage(f, 'V1-d', convs).raison);
    // une voie en `--conv` est `▶`
    expect(voie(f, 'V1-a', convs)).toMatchObject({ marqueur: render.EN_COURS, lancable: false });
  });

  it('V7 — escalade : `--escalations-lues --escalade <ticket de la voie>` → `lancable: false`', () => {
    // ⚠️ Mutation : `lancable` à `true` sans condition → rouge.
    const f = fixture();
    const v = voie(f, 'V1-b', ['--escalations-lues', '--escalade', 'P-1']);
    expect(v).toMatchObject({ lancable: false, raison: 'escalade ouverte sur P-1 — à arbitrer' });
  });

  describe('V8 — état reporté par la page précédente', () => {
    /** V1 = V1-b, V1-c ; un premier rendu voit l'escalade ouverte sur D-1, le second la voit refermée. */
    function disjonction() {
      const plan = {
        sujet: 'disjonction',
        vagues: [
          {
            id: 'V1',
            titre: 'parallèle',
            apres: [],
            voies: [
              { id: 'V1-b', titre: 'b', tickets: ['D-1'], fichiers: ['b/'] },
              { id: 'V1-c', titre: 'c', tickets: ['D-2'], fichiers: ['c/'] },
            ],
          },
        ],
      };
      const f = fixture(plan, { 'D-1': 'todo', 'D-2': 'todo' }, 'disjonction');
      for (const extra of [['--escalations-lues', '--escalade', 'D-1'], ['--escalations-lues']]) {
        const r = lancer(['page', ...f.base, ...extra]);
        expect(r.code, r.stderr).toBe(0);
      }
      return f;
    }

    it('voie en « disjonction à refaire » (`aRevoir`) → `lancable: false`, même raison que la page', () => {
      // ⚠️ Mutation : remplacer `preparerRendu` par `deriverEtat` seul (sans la
      // page précédente) → la voie redevient lançable → rouge.
      const f = disjonction();
      const v = voie(f, 'V1-b');
      expect(v).toMatchObject({ lancable: false, raison: 're-maturée après escalade — disjonction à refaire' });
      expect(v.raison).toBe(voieDeLaPage(f, 'V1-b').raison);
    });

    it('voie en attente d’une concurrente (`recouvrements`) → `lancable: false`, même raison que la page', () => {
      // ⚠️ Mutation : remplacer `preparerRendu` par `deriverEtat` seul → rouge.
      const f = disjonction();
      const r = lancer(['page', ...f.base, '--recouvre', 'V1-b=V1-c']);
      expect(r.code, r.stderr).toBe(0);
      const v = voie(f, 'V1-b');
      expect(v).toMatchObject({ lancable: false, raison: 'attend V1-c (recouvrement après re-maturation)' });
      expect(v.raison).toBe(voieDeLaPage(f, 'V1-b').raison);
    });
  });

  describe('V9 — lecture seule', () => {
    /** Noms et octets de tous les fichiers d'un dossier, récursivement ; `null` s'il n'existe pas. */
    function contenu(dir) {
      if (!fs.existsSync(dir)) return null;
      const out = [];
      const marcher = (d) => {
        for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
          const p = path.join(d, e.name);
          if (e.isDirectory()) marcher(p);
          else out.push([path.relative(dir, p), fs.readFileSync(p).toString('base64')]);
        }
      };
      marcher(dir);
      return out;
    }

    it('le dossier du plan et `<home>/.claude/suivi` sont identiques avant et après l’appel', () => {
      // ⚠️ Mutation : faire écrire la page par le verbe (`ecrireRendu`) → rouge.
      const f = fixture();
      const r = lancer(['page', ...f.base]);
      expect(r.code, r.stderr).toBe(0);
      const dirPlan = path.dirname(f.plan);
      const dirHome = path.join(f.home, '.claude', 'suivi');
      const avant = [contenu(dirPlan), contenu(dirHome)];
      expect(avant[0].map(([n]) => n)).toContain(`${SLUG}.html`);
      expect(avant[1]).not.toBeNull();
      voie(f, 'V1-b', ['--pull-ok', '--conv', 'V1-c=C · lancer une voie', '--escalations-lues']);
      voie(f, 'V1-a');
      expect(lancer(['voie', ...f.base, '--voie', 'V9-z']).code).toBe(2);
      expect([contenu(dirPlan), contenu(dirHome)]).toEqual(avant);
    });

    it('sur un home vierge, aucun dossier `<home>/.claude/suivi` n’est créé', () => {
      // ⚠️ Mutation : garantir le `.gitignore` du home (`garantirGitignore`) dans le verbe → rouge.
      const f = fixture();
      const avantPlan = contenu(path.dirname(f.plan));
      voie(f, 'V1-b');
      expect(fs.existsSync(path.join(f.home, '.claude'))).toBe(false);
      expect(contenu(path.dirname(f.plan))).toEqual(avantPlan);
    });
  });

  it('V10 — refus de `--plan` : `.draft.json` et `.prev.json` sortent en 1', () => {
    // ⚠️ Mutation : accepter un brouillon → rouge (code 0 sur le `.draft.json`).
    const f = fixture();
    // Le motif est vérifié : un refus pour une autre raison (verbe inconnu)
    // ne compte pas.
    for (const [suffixe, motif] of [['.draft.json', /refuse un brouillon/],['.prev.json', /copie précédente/]]) {
      const autre = f.plan.replace(/\.json$/, suffixe);
      fs.copyFileSync(f.plan, autre);
      const r = lancer(['voie', '--plan', autre, '--main', f.repo, '--home', f.home, '--voie', 'V1-b']);
      expect(r.code, `${suffixe} : ${r.stderr}`).toBe(1);
      expect(r.stdout).toBe('');
      expect(r.stderr).toMatch(motif);
    }
  });

  describe('V11 — arguments', () => {
    it('`--voie` absent → 1 ; `--voie` sans valeur → 1', () => {
      // ⚠️ Mutation : `--voie` hors des requis → rouge.
      const f = fixture();
      const absent = lancer(['voie', ...f.base]);
      expect(absent.code).toBe(1);
      expect(absent.stderr).toMatch(/--voie est requis/);
      for (const argv of [['voie', ...f.base, '--voie'], ['voie', '--voie', '--plan', f.plan, '--main', f.repo]]) {
        const r = lancer(argv);
        expect(r.code).toBe(1);
        expect(r.stderr).toMatch(/--voie attend une valeur/);
      }
    });

    const INTERDITS = [
      ['--fait', 'V1-b'],
      ['--pas-fait', 'V1-b'],
      ['--disjoint', 'V1-b'],
      ['--recouvre', 'V1-b=V1-c'],
      ['--signaler', 'P-1'],
      ['--ecarter', 'P-1'],
      ['--geste-fait', 'G1'],
      ['--geste-pas-fait', 'G1'],
      ['--rapport'],
    ];
    for (const drapeau of INTERDITS) {
      it(`${drapeau[0]} → 1 (drapeau inconnu du verbe)`, () => {
        // ⚠️ Mutation : reprendre `DRAPEAUX_PAGE` tel quel pour le verbe → rouge.
        const f = fixture();
        const r = lancer(['voie', ...f.base, '--voie', 'V1-b', ...drapeau]);
        expect(r.code).toBe(1);
        expect(r.stderr).toMatch(/drapeau inconnu/);
      });
    }

    it('la liste fermée exportée est celle que `parseArgs` accepte', () => {
      // ⚠️ Mutation : ajouter un drapeau au verbe sans l'exporter (ou l'inverse) → rouge.
      expect(Array.isArray(render.DRAPEAUX_VOIE)).toBe(true);
      expect([...render.DRAPEAUX_VOIE].sort()).toEqual(
        [
          '--plan',
          '--voie',
          '--main',
          '--conv',
          '--conv-orpheline',
          '--escalations-lues',
          '--escalade',
          '--pull-ok',
          '--pull-echoue',
          '--pull-cause-fichier',
          '--home',
        ].sort()
      );
      const SANS_VALEUR = new Set(['--escalations-lues', '--pull-ok', '--pull-echoue']);
      for (const d of render.DRAPEAUX_VOIE) {
        const argv = ['voie', '--plan', 'p.json', '--voie', 'V1-a', '--main', '.'];
        if (['--plan', '--voie', '--main'].includes(d)) continue;
        if (d === '--pull-cause-fichier') argv.push('--pull-echoue', d, 'x');
        else if (d === '--escalade') argv.push('--escalations-lues', d, 'P-1');
        else argv.push(...(SANS_VALEUR.has(d) ? [d] : [d, 'x']));
        expect(() => parseArgs(argv), d).not.toThrow();
      }
    });
  });

  it('V12 — voie sans ticket à lancer (`wip` + `merged`) : `commande: null`, `lancable: false`, `raison: null`', () => {
    // ⚠️ Mutation : `lancable` à `true` sans condition → rouge.
    const f = fixture();
    expect(voie(f, 'V1-d')).toMatchObject({
      marqueur: render.EN_COURS,
      tickets: [
        { id: 'P-4', statut: 'wip' },
        { id: 'P-5', statut: 'merged' },
      ],
      commande: null,
      lancable: false,
      raison: null,
    });
  });

  it('V13 — voie sans `titre` : `"titre": null`', () => {
    // ⚠️ Mutation : rendre `titre` tel que `deriverEtat` le pose (`''`) → rouge.
    const f = fixture();
    expect(voie(f, 'V1-c').titre).toBeNull();
  });

  it('V14 — `--main` hors git → 1, pas 2', () => {
    // ⚠️ Mutation : tout refus sorti en 2 → rouge.
    const f = fixture();
    const horsGit = tmpDir('suivi-voie-hors-git-');
    const r = lancer(['voie', '--plan', f.plan, '--main', horsGit, '--home', f.home, '--voie', 'V1-b']);
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/dépôt git/);
  });
});

// ---------------------------------------------------------------------------
// G1 à G4 — cohérence de `commands/go.md` et de `commands/suivi.md`
// ---------------------------------------------------------------------------

function lireNormalise(rel) {
  return fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
}

/** Corps de la section `## Étape <n> ` de go.md, jusqu'au titre `## ` suivant. */
function etape(raw, n) {
  const lignes = raw.split('\n');
  const debut = lignes.findIndex((l) => l.startsWith(`## Étape ${n} `));
  expect(debut, `go.md : section « ## Étape ${n} » introuvable`).toBeGreaterThan(-1);
  let fin = debut + 1;
  while (fin < lignes.length && !lignes[fin].startsWith('## ')) fin++;
  return lignes.slice(debut, fin).join('\n');
}

/** Le paragraphe « Conversations ouvertes » de suivi.md, jusqu'à la ligne vide suivante. */
function conversationsOuvertes(raw) {
  const lignes = raw.split('\n');
  const debut = lignes.findIndex((l) => l.startsWith('**Conversations ouvertes**'));
  expect(debut, 'suivi.md : paragraphe « Conversations ouvertes » introuvable').toBeGreaterThan(-1);
  let fin = debut + 1;
  while (fin < lignes.length && lignes[fin].trim() !== '') fin++;
  return lignes.slice(debut, fin).join('\n');
}

/** Les formes de titre d'une région : chaque code span qui porte `<VOIE>` et `<sujet`. */
function formesDeTitre(region) {
  return [...region.matchAll(/`([^`\n]*<VOIE>[^`\n]*)`/g)].map((m) => m[1]).filter((s) => s.includes('<sujet'));
}

/** Paragraphes ET items de liste : une ligne vide ou un début d'item ouvre une unité. */
function unites(raw) {
  const out = [];
  let courante = [];
  for (const l of raw.split('\n')) {
    if (l.trim() === '' || /^\s*(?:[-*]|\d+\.)\s/.test(l)) {
      if (courante.length > 0) out.push(courante.join('\n'));
      courante = l.trim() === '' ? [] : [l];
    } else courante.push(l);
  }
  if (courante.length > 0) out.push(courante.join('\n'));
  return out;
}

describe('SKILL-273 — cohérence de commands/go.md et commands/suivi.md', () => {
  it('G1 — tout drapeau passé au verbe `voie` (bloc de commande ou prose) appartient à la liste fermée', () => {
    // ⚠️ Mutation : ajouter `--fait V1-b` à l'appel du verbe dans go.md → rouge.
    const lignes = lireNormalise('commands/go.md').split('\n');
    const MENTION = /render\.mjs"? voie\b|verbe `voie`/;
    const mentions = lignes.map((l, i) => (MENTION.test(l) ? i : -1)).filter((i) => i >= 0);
    expect(mentions.length, 'go.md ne mentionne jamais le verbe `voie`').toBeGreaterThan(0);
    const vus = new Set();
    for (const i of mentions) {
      for (const j of [i - 1, i, i + 1]) {
        if (j < 0 || j >= lignes.length) continue;
        // `--` suivi d'une lettre : une règle `---` n'est pas un drapeau.
        for (const m of lignes[j].matchAll(/--[a-z][a-z-]*/g)) vus.add(m[0]);
      }
    }
    const horsListe = [...vus].filter((d) => !(render.DRAPEAUX_VOIE || []).includes(d));
    expect(horsListe, `drapeaux hors de la liste fermée du verbe \`voie\` : ${horsListe.join(', ')}`).toEqual([]);
    for (const d of ['--plan', '--voie', '--main', '--escalations-lues', '--escalade', '--conv']) expect(vus).toContain(d);
  });

  it('G2 — go.md nomme les outils et le lien ; le défaut sans `copie` est `"fresh"`, `"fork"` n’existe qu’avec `copie`', () => {
    // ⚠️ Mutation : inverser le défaut (`"fork"` dans l'item sans `copie`) → rouge.
    const raw = lireNormalise('commands/go.md');
    for (const t of ['start_session', '"parent"', 'parentSessionId', 'list_sessions', 'use_worktree: true']) expect(raw).toContain(t);
    const u = unites(raw);
    const sans = u.filter((x) => x.includes('sans `copie`') && /context/.test(x));
    expect(sans.length, 'aucun item « sans `copie` » ne décrit le contexte').toBeGreaterThan(0);
    for (const x of sans) {
      expect(x).toContain('"fresh"');
      expect(x).not.toContain('"fork"');
    }
    const fork = u.filter((x) => x.includes('"fork"'));
    expect(fork.length).toBeGreaterThan(0);
    for (const x of fork) {
      expect(x, `« "fork" » hors d'un item qui nomme \`copie\` :\n${x}`).toContain('`copie`');
      expect(x).not.toContain('sans `copie`');
    }
  });

  it('G3 — la forme de titre est identique aux étapes 4 et 6 de go.md et dans « Conversations ouvertes » de suivi.md', () => {
    // ⚠️ Mutation : changer la forme du titre dans une seule des trois occurrences → rouge.
    const go = lireNormalise('commands/go.md');
    const regions = {
      'go.md Étape 4': etape(go, 4),
      'go.md Étape 6': etape(go, 6),
      'suivi.md Conversations ouvertes': conversationsOuvertes(lireNormalise('commands/suivi.md')),
    };
    const toutes = [];
    for (const [nom, region] of Object.entries(regions)) {
      const formes = formesDeTitre(region);
      expect(formes.length, `${nom} : aucune forme de titre \`<VOIE> · <sujet…\``).toBeGreaterThan(0);
      toutes.push(...formes.map((f) => [nom, f]));
    }
    const distinctes = [...new Set(toutes.map(([, f]) => f))];
    expect(distinctes, `formes divergentes : ${JSON.stringify(toutes)}`).toHaveLength(1);
    expect(distinctes[0]).toBe('<VOIE> · <sujet>');
  });

  it('G4 — go.md ne passe pas de `name` à `start_session`', () => {
    // ⚠️ Mutation : ajouter une ligne `name: …` à la description de l'appel → rouge.
    const six = etape(lireNormalise('commands/go.md'), 6);
    expect(six).toContain('start_session');
    const fautives = six.split('\n').filter((l) => /\bname\b["`]?\s*:/.test(l));
    expect(fautives).toEqual([]);
  });

  it('G5 — go.md résout `<VOIE>` par le verbe à l’Étape 3, cas nominal compris, et traite ses codes 1 et 2', () => {
    // ⚠️ Mutation : retirer l'item « Plan désigné par le titre » de l'Étape 3 → rouge.
    // ⚠️ Mutation : retirer la phrase des codes 1 et 2 de l'Étape 5 → rouge.
    const go = lireNormalise('commands/go.md');
    const nominal = unites(etape(go, 3)).filter((u) => u.includes('**Plan désigné par le titre**'));
    expect(nominal.length, 'Étape 3 : aucun item pour le cas nominal (plan désigné par le titre)').toBe(1);
    expect(nominal[0]).toContain('`<VOIE>`');
    expect(nominal[0]).toMatch(/[Cc]ode 2[^.]*\*\*stopper\*\*/);
    expect(nominal[0]).toMatch(/[Cc]ode 1[^.]*\*\*stopper\*\*/);
    // Les Étapes 4 à 6 n'emploient que l'id canonique, jamais l'id tapé.
    for (const n of [4, 5, 6]) expect(etape(go, n), `Étape ${n} : \`<voie_tapee>\` au lieu de \`<VOIE>\``).not.toContain('<voie_tapee>');
    const cinq = etape(go, 5);
    expect(cinq).toMatch(/\*\*[Cc]ode 1\*\*/);
    expect(cinq).toMatch(/\*\*[Cc]ode 2\*\*/);
    expect(cinq).toMatch(/\*\*[Cc]ode 2\*\*[^.]*:\s*\*\*stopper\*\*/);
  });

  it('G6 — suivi.md : une conversation sur un id de ce plan mais un autre sujet est écartée, l’heuristique ne la reprend pas', () => {
    // ⚠️ Mutation : rétablir « Pour toutes les autres » sans l'exclusion → rouge.
    // Blancs ramenés à une espace : le retour à la ligne de la prose ne compte pas.
    const p = conversationsOuvertes(lireNormalise('commands/suivi.md')).replace(/\s+/g, ' ');
    const exclusion = p.match(/\*\*autre\*\* sujet[^.]*\*\*écartée\*\*[^.]*ni `--conv` ni `--conv-orpheline`[^.]*l['’]heuristique[^.]*ne la reprend pas/);
    expect(exclusion, 'suivi.md : l’exclusion d’une conversation d’un autre plan n’est pas écrite').not.toBeNull();
    expect(p.indexOf(exclusion[0])).toBeLessThan(p.indexOf('**heuristique**'));
  });
});
