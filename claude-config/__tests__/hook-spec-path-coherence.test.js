// Cohérence de la LECTURE DU CHEMIN D'UNE SPEC par les blocs de commit des hooks
// backlog (`start`, `unstart`, `merge`, `ship`) — specs/skill-168.md, § Tests.
//
// Nommé d'après son SUJET : le chemin d'une spec se LIT dans `backlog.json`
// (champ `file`), il ne se calcule jamais par concaténation `specs/<id>.md`
// (faux pour des specs en sous-dossiers ou à nom suffixé).
//
// Les ancres sont déclarées ICI, en dur, sur la LIGNE DE CODE de chaque bloc —
// jamais sur la prose qui nomme le hook. Chaque test nomme sa mutation-témoin.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const lire = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

// [fichier, ancre littérale de la ligne de code, cd attendu avant le node -e,
//  porte le constat après commit ?]
// SKILL-233 : les blocs `merge` et `ship (send)` de commands/send.md sont
// supprimés avec le pipeline en prose — leur geste est joué par
// `tools/flow/backlog-hook.mjs` (via send.mjs), gardé par
// flow-backlog-hook-coherence (`runBacklogHook` : commit scopé `--only`,
// chemin lu dans backlog.json, constat `<EVENT> NON COMMITE`). Le compte passe
// de 5 à 3 blocs.
// SKILL-235 : les blocs `start` (Étape 5.5) et `unstart` (Étape 6) de
// commands/sdd-run-ticket.md sont remplacés par `tools/flow/backlog-transition.mjs`,
// qui committe par `commitTransitions` de `backlog-hook.mjs` — chemin lu dans
// backlog.json (`shipPaths`), gardé par flow-backlog-hook-coherence et
// backlog-transition-coherence. Le compte passe de 3 à 1 bloc.
const BLOCS = [
  { nom: 'ship (deploy)', fichier: 'commands/deploy.md', ancre: 'node "$TOOL" hook ship', cd: null, constat: true },
];
const N_BLOCS = 1;

// Bloc de code (entre fences) qui contient une ligne NON commentée portant l'ancre,
// à partir de cette ligne jusqu'à la fermeture du bloc.
function extraire({ fichier, ancre }) {
  const lignes = lire(fichier).split('\n');
  const trouves = [];
  let dedans = false;
  let debut = -1;
  for (let i = 0; i < lignes.length; i++) {
    if (/^\s*```/.test(lignes[i])) {
      if (!dedans) { dedans = true; debut = -1; }
      else {
        if (debut >= 0) trouves.push(lignes.slice(debut, i));
        dedans = false;
      }
      continue;
    }
    if (dedans && debut < 0 && !/^\s*#/.test(lignes[i]) && lignes[i].includes(ancre)) debut = i;
  }
  return trouves;
}

const blocs = BLOCS.map((b) => {
  const t = extraire(b);
  return { ...b, trouves: t, lignes: t[0] ?? [] };
});

const commandes = (ls) => ls.filter((l) => !/^\s*#/.test(l));

describe('lecture du chemin de spec dans backlog.json', () => {
  it('1 — aucun porteur de la concaténation sur commands/*.md', () => {
    // Mutation-témoin : rétablir la ligne `tr` dans deploy.md → rouge.
    const dir = path.join(REPO_ROOT, 'commands');
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md'))) {
      const porteuses = lire(`commands/${f}`)
        .split('\n')
        .filter((l) => !/^\s*#/.test(l) && l.includes("tr '[:upper:]' '[:lower:]').md"));
      expect(porteuses, `commands/${f} calcule encore un chemin de spec.`).toEqual([]);
    }
  });

  it(`2 — exactement ${N_BLOCS} blocs, chacun lit backlog.json depuis le bon checkout`, () => {
    // Mutation-témoin : retirer le `cd` d'un bloc, ou un `.file` → rouge.
    for (const b of blocs) {
      expect(b.trouves.length, `bloc « ${b.nom} » : ancre introuvable ou ambiguë`).toBe(1);
    }
    // Compte INDÉPENDANT de BLOCS : tout bloc de code de commands/*.md qui affecte
    // PATHS, quelle que soit sa façon de calculer le chemin de la spec.
    const dir = path.join(REPO_ROOT, 'commands');
    let porteurs = 0;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md'))) {
      let dedans = false;
      let aPaths = false;
      for (const l of lire(`commands/${f}`).split('\n')) {
        if (/^\s*```/.test(l)) {
          if (dedans && aPaths) porteurs++;
          dedans = !dedans;
          aPaths = false;
        } else if (dedans && !/^\s*#/.test(l) && /PATHS="/.test(l)) aPaths = true;
      }
    }
    expect(porteurs, 'blocs affectant PATHS dans commands/*.md : un porteur de plus, ou un bloc perdu').toBe(N_BLOCS);
    expect(blocs.length).toBe(N_BLOCS);
    for (const b of blocs) {
      const cmd = commandes(b.lignes).filter((l) => l.includes('node -e') && l.includes("require('./backlog.json')"));
      expect(cmd.length, `bloc « ${b.nom} » : une lecture de backlog.json attendue`).toBe(1);
      expect(cmd[0]).toContain('.file');
      expect(cmd[0]).toContain('process.argv[1]');
      const avant = cmd[0].slice(0, cmd[0].indexOf('node -e'));
      if (b.cd) expect(avant, `bloc « ${b.nom} » : cd attendu`).toContain(b.cd);
      else expect(avant, `bloc « ${b.nom} » : aucun cd attendu`).not.toMatch(/\bcd\b/);
    }
  });

  it('3 — un id introuvable est dit', () => {
    // Mutation-témoin : retirer le message d'un bloc → rouge.
    for (const b of blocs) {
      expect(b.lignes.join('\n'), `bloc « ${b.nom} »`).toContain('aucune entrée dans backlog.json');
    }
  });

  it('4 — constat après commit (bloc ship)', () => {
    // Mutation-témoin : déplacer le status avant le commit, ou le retirer → rouge.
    for (const b of blocs.filter((x) => x.constat)) {
      const ls = commandes(b.lignes);
      const iCommit = ls.findIndex((l) => l.includes('commit -q --only'));
      const iStatus = ls.findIndex((l) => l.includes('status --porcelain -- $PATHS'));
      expect(iCommit, `bloc « ${b.nom} » : ligne commit`).toBeGreaterThanOrEqual(0);
      expect(iStatus, `bloc « ${b.nom} » : constat après commit`).toBeGreaterThan(iCommit);
    }
  });

  it('5 — jamais specs/ entier dans une affectation de PATHS', () => {
    // Mutation-témoin : PATHS="$PATHS specs/" → rouge.
    for (const b of blocs) {
      const aff = commandes(b.lignes).filter((l) => /PATHS="/.test(l));
      expect(aff.length).toBeGreaterThan(0);
      for (const l of aff) expect(l, `bloc « ${b.nom} »`).not.toMatch(/specs\/(\s|"|$)/);
    }
  });

  it('6 — comportement du lecteur, extrait tel quel de deploy.md', () => {
    // Mutation-témoin : `===` remplacé par `startsWith` → rouge (préfixe).
    const ligne = commandes(blocs.find((b) => b.nom === 'ship (deploy)').lignes).find((l) => l.includes("require('./backlog.json')"));
    const m = /node -e "([^"]*)"/.exec(ligne);
    expect(m, 'commande node -e introuvable dans deploy.md').not.toBeNull();
    const code = m[1];
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill168-'));
    try {
      fs.writeFileSync(
        path.join(dir, 'backlog.json'),
        JSON.stringify({
          tickets: [
            { id: 'A-01', file: 'specs/a-01.md' },
            { id: 'COCKPIT-43', file: 'specs/cockpit/cockpit-43.md' },
            { id: 'COCKPIT-01', file: 'specs/cockpit/cockpit-01-socle.md' },
          ],
        })
      );
      const lancer = (id) => execFileSync('node', ['-e', code, id], { cwd: dir, encoding: 'utf8' }).trim();
      expect(lancer('A-01')).toBe('specs/a-01.md');
      expect(lancer('COCKPIT-43')).toBe('specs/cockpit/cockpit-43.md');
      expect(lancer('COCKPIT-01')).toBe('specs/cockpit/cockpit-01-socle.md');
      expect(lancer('COCKPIT-99')).toBe('');
      expect(lancer('COCKPIT-4')).toBe('');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
