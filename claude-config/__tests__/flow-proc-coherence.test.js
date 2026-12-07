// SKILL-184 — les briques de processus partagées des scripts `tools/flow/`
// (`tools/flow/proc.mjs`) : l'enveloppe `git`, le relais de sortie, la poussée
// best-effort des mesures et la garde d'exécution directe.
//
// Nommé d'après son SUJET. Né du finding 5 de la gate de SKILL-184 : ces
// briques existaient en copies mot pour mot dans `deploy.mjs`, `send.mjs` et
// `backlog-hook.mjs` — une correction faite dans une copie laissait les autres
// lire autrement le même échec, sans qu'aucun test ne compare les copies. Elles
// vivent désormais ici seulement ; la dernière section de ce fichier garde
// qu'aucune copie ne revienne.
//
// ⚠️ Convention D3 : chaque assertion porte en commentaire la MUTATION qui doit
// la faire rougir.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, it, expect, afterEach } from 'vitest';
import { gitRunner, relayeur, pousserMesures, estLanceDirectement } from '../tools/flow/proc.mjs';
import * as procNs from '../tools/flow/proc.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const dossiers = [];
function tmp(prefixe) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefixe));
  dossiers.push(d);
  return d;
}
afterEach(() => {
  while (dossiers.length) fs.rmSync(dossiers.pop(), { recursive: true, force: true });
});

function capture() {
  let out = '';
  let err = '';
  return {
    stdout: (s) => {
      out += s;
    },
    stderr: (s) => {
      err += s;
    },
    out: () => out,
    err: () => err,
  };
}

describe('SKILL-184 — gitRunner : l’enveloppe git, une seule lecture de l’échec', () => {
  const avec = (reponse) => {
    const calls = [];
    const spawnSync = (cmd, args, opts) => {
      calls.push({ cmd, args, opts });
      return reponse;
    };
    return { git: gitRunner('/depot', { spawnSync }), calls };
  };

  // ⚠️ Mutation : lancer ailleurs que dans le cwd reçu, ou sans encoding → rouge.
  it('lance `git <args>` dans le cwd reçu, en utf8, et rend status/stdout/stderr', () => {
    const { git, calls } = avec({ status: 0, stdout: 'main\n', stderr: '' });
    expect(git('rev-parse', '--abbrev-ref', 'HEAD')).toEqual({ status: 0, stdout: 'main\n', stderr: '' });
    expect(calls).toEqual([{ cmd: 'git', args: ['rev-parse', '--abbrev-ref', 'HEAD'], opts: { cwd: '/depot', encoding: 'utf8' } }]);
  });

  // ⚠️ Mutation : lire un lancement impossible comme un succès, ou perdre son motif → rouge.
  it('lancement impossible (`error`) → status 1, stderr = le message de l’erreur', () => {
    const { git } = avec({ error: new Error('spawn git ENOENT'), status: null, stdout: null, stderr: null });
    expect(git('status')).toEqual({ status: 1, stdout: '', stderr: 'spawn git ENOENT' });
  });

  // ⚠️ Mutation : rendre `status: null` (tué par signal) au lieu de 1 → rouge.
  it('status null (processus tué) → 1 ; sorties null → chaînes vides', () => {
    const { git } = avec({ status: null, signal: 'SIGTERM', stdout: null, stderr: null });
    expect(git('status')).toEqual({ status: 1, stdout: '', stderr: '' });
  });
});

describe('SKILL-184 — relayeur : la sortie d’un processus, relayée telle quelle', () => {
  // ⚠️ Mutation : ne pas compléter la fin de ligne, ou relayer du blanc → rouge.
  it('stdout et stderr relayés sur leur flux, fin de ligne complétée, blanc ignoré', () => {
    const c = capture();
    const relayer = relayeur(c.stdout, c.stderr);
    relayer({ stdout: 'a', stderr: 'b\n' });
    relayer({ stdout: '   \n', stderr: '' });
    expect(c.out()).toBe('a\n');
    expect(c.err()).toBe('b\n');
  });
});

describe('SKILL-184 — pousserMesures : best-effort, ne bloque jamais', () => {
  // ⚠️ Mutation : lancer l'outil absent → rouge.
  it('outil absent → aucun processus', () => {
    const calls = [];
    const c = capture();
    pousserMesures({
      cwd: '/w',
      deps: { spawnSync: (...a) => calls.push(a), fs, execPath: 'node', pushTool: path.join(tmp('skill184-proc-'), 'absent.mjs'), ...c },
    });
    expect(calls).toEqual([]);
    expect(c.out() + c.err()).toBe('');
  });

  // ⚠️ Mutation : lancer l'outil hors du cwd reçu, ou taire sa sortie → rouge.
  it('outil présent → `<execPath> <pushTool>` dans le cwd reçu, sorties relayées', () => {
    const pushTool = path.join(tmp('skill184-proc-'), 'push.mjs');
    fs.writeFileSync(pushTool, '// factice');
    const calls = [];
    const c = capture();
    pousserMesures({
      cwd: '/w',
      deps: {
        spawnSync: (cmd, args, opts) => {
          calls.push({ cmd, args, opts });
          return { status: 1, stdout: 'poussé\n', stderr: 'avertissement\n' };
        },
        fs,
        execPath: 'node',
        pushTool,
        ...c,
      },
    });
    expect(calls).toEqual([{ cmd: 'node', args: [pushTool], opts: { cwd: '/w', encoding: 'utf8' } }]);
    expect(c.out()).toBe('poussé\n');
    expect(c.err()).toBe('avertissement\n');
  });

  // ⚠️ Mutation : laisser l'exception sortir → rouge.
  it('exception → ligne `[sdd-push] ⚠️ … — ignoré.`, rien ne sort', () => {
    const c = capture();
    const fsx = {
      existsSync: () => {
        throw new Error('EACCES');
      },
    };
    expect(() =>
      pousserMesures({ cwd: '/w', deps: { spawnSync: () => ({}), fs: fsx, execPath: 'node', pushTool: '/x', ...c } })
    ).not.toThrow();
    expect(c.err()).toBe('[sdd-push] ⚠️ EACCES — ignoré.\n');
  });
});

describe('SKILL-184 — estLanceDirectement : liens résolus des deux côtés', () => {
  const module = (dir) => {
    const f = path.join(dir, 'm.mjs');
    fs.writeFileSync(f, '// module');
    return f;
  };

  // ⚠️ Mutation : rendre false sur le chemin exact → rouge.
  it('argv[1] = le module → true', () => {
    const f = module(tmp('skill184-direct-'));
    expect(estLanceDirectement(pathToFileURL(f).href, f)).toBe(true);
  });

  // ⚠️ Mutation : comparer sans `realpath` → false derrière la jonction → rouge.
  it('argv[1] passe par une jonction / un lien de répertoire → true', () => {
    const d = tmp('skill184-direct-');
    const f = module(d);
    const lien = path.join(tmp('skill184-direct-lien-'), 'l');
    fs.symlinkSync(d, lien, 'junction');
    try {
      expect(estLanceDirectement(pathToFileURL(f).href, path.join(lien, 'm.mjs'))).toBe(true);
    } finally {
      fs.unlinkSync(lien);
    }
  });

  // ⚠️ Mutation : rendre true sans comparer → rouge.
  it('autre fichier, argv[1] absent ou introuvable → false', () => {
    const d = tmp('skill184-direct-');
    const f = module(d);
    const autre = path.join(d, 'autre.mjs');
    fs.writeFileSync(autre, '// autre');
    expect(estLanceDirectement(pathToFileURL(f).href, autre)).toBe(false);
    expect(estLanceDirectement(pathToFileURL(f).href, undefined)).toBe(false);
    expect(estLanceDirectement(pathToFileURL(f).href, path.join(d, 'introuvable.mjs'))).toBe(false);
  });
});

// SKILL-196 (§ Portée 2) : `premiereDependance` et `dependanceResolue` sont
// DÉPLACÉES de `verify.mjs` dans `proc.mjs`, pour que `deploy.mjs` les importe
// sans importer un CLI. Espace de noms : un export manquant rougit CE test, sans
// faire tomber le fichier au chargement.
describe('SKILL-196 — P1 : premiereDependance et dependanceResolue vivent dans proc.mjs', () => {
  // ⚠️ Mutation : ne pas les déplacer (absentes de proc.mjs) → rouge.
  it('importables depuis proc.mjs', () => {
    expect(typeof procNs.premiereDependance).toBe('function');
    expect(typeof procNs.dependanceResolue).toBe('function');
  });

  // ⚠️ Mutation : changer l'ordre devDependencies → dependencies, ou rendre
  // autre chose que `null` sans dépendance → rouge.
  it('premiereDependance : devDependencies d’abord, puis dependencies, null sinon', () => {
    expect(procNs.premiereDependance({ devDependencies: { vitest: '1' }, dependencies: { next: '1' } })).toBe('vitest');
    expect(procNs.premiereDependance({ devDependencies: {}, dependencies: { next: '1' } })).toBe('next');
    expect(procNs.premiereDependance({ name: 'x' })).toBeNull();
    expect(procNs.premiereDependance(null)).toBeNull();
  });

  // ⚠️ Mutation : résoudre depuis le dossier du module au lieu du cwd reçu → rouge.
  it('dependanceResolue : résolue depuis le cwd reçu, fausse ailleurs', () => {
    const d = tmp('skill196-dep-');
    fs.mkdirSync(path.join(d, 'node_modules', 'skill196-dep-x'), { recursive: true });
    fs.writeFileSync(path.join(d, 'node_modules', 'skill196-dep-x', 'package.json'), '{"name":"skill196-dep-x","version":"1.0.0"}');
    expect(procNs.dependanceResolue('skill196-dep-x', d)).toBe(true);
    expect(procNs.dependanceResolue('skill196-dep-x', tmp('skill196-dep-vide-'))).toBe(false);
  });
});

// SKILL-196, finding 7 de la gate : la RÈGLE tirée des relevés avant/après
// (HEAD non relevé ou déplacé, statut `null`, non vide au départ, changé) vivait
// à l'identique dans `verify.mjs` et dans le mode snapshot de `deploy.mjs`, plus
// une variante dans son mode historique. Elle ne vit plus qu'ici ; chaque
// appelant traduit la faute rendue dans SES codes et SES messages. Espace de
// noms : un export manquant rougit CE test, sans faire tomber le fichier.
describe('SKILL-196 — releveAvant / releveApres : la règle des relevés, une seule fois', () => {
  // Un `git` simulé : HEAD et statut lus dans un état mutable ; `null` = échec.
  const fauxGit = (etat) => {
    const vus = [];
    const git = (...args) => {
      vus.push(args);
      if (args.join(' ') === 'rev-parse HEAD') {
        return etat.head === null ? { status: 128, stdout: '', stderr: 'fatal' } : { status: 0, stdout: `${etat.head}\n`, stderr: '' };
      }
      if (args.includes('status')) {
        return etat.statut === null ? { status: 128, stdout: '', stderr: 'fatal' } : { status: 0, stdout: etat.statut, stderr: '' };
      }
      throw new Error(`git inattendu : ${args.join(' ')}`);
    };
    return { git, vus };
  };

  // ⚠️ Mutations : lire un `git status` en échec comme propre, accepter un
  // arbre non propre, relever le statut sans HEAD → rouge.
  it('releveAvant : conforme, HEAD non relevé (statut non relevé), statut null, statut non vide', () => {
    expect(procNs.releveAvant(fauxGit({ head: 'abc', statut: '' }).git)).toEqual({ head: 'abc', statut: '', faute: null });
    const sansHead = fauxGit({ head: null, statut: '' });
    expect(procNs.releveAvant(sansHead.git)).toEqual({ head: null, statut: null, faute: 'head' });
    expect(sansHead.vus).toEqual([['rev-parse', 'HEAD']]);
    expect(procNs.releveAvant(fauxGit({ head: 'abc', statut: null }).git)).toEqual({ head: 'abc', statut: null, faute: 'statut-null' });
    expect(procNs.releveAvant(fauxGit({ head: 'abc', statut: ' M x\n' }).git)).toEqual({
      head: 'abc',
      statut: ' M x\n',
      faute: 'statut-sale',
    });
  });

  // ⚠️ Mutations : ne pas comparer le HEAD, lire un échec comme inchangé, ne pas
  // comparer le statut → rouge.
  it('releveApres : conforme, HEAD déplacé ou non relevé (statut non relevé), statut null, statut changé', () => {
    const avant = { head: 'abc', statut: '' };
    expect(procNs.releveApres(fauxGit({ head: 'abc', statut: '' }).git, avant)).toEqual({ head: 'abc', statut: '', faute: null });
    const deplace = fauxGit({ head: 'def', statut: '' });
    expect(procNs.releveApres(deplace.git, avant)).toEqual({ head: 'def', statut: null, faute: 'head' });
    expect(deplace.vus).toEqual([['rev-parse', 'HEAD']]);
    expect(procNs.releveApres(fauxGit({ head: null, statut: '' }).git, avant)).toEqual({ head: null, statut: null, faute: 'head' });
    expect(procNs.releveApres(fauxGit({ head: 'abc', statut: null }).git, avant)).toEqual({ head: 'abc', statut: null, faute: 'statut-null' });
    expect(procNs.releveApres(fauxGit({ head: 'abc', statut: '?? y\n' }).git, avant)).toEqual({
      head: 'abc',
      statut: '?? y\n',
      faute: 'statut-change',
    });
  });

  // Les relevés eux-mêmes restent ceux de `releveHead` / `releveStatut`.
  // ⚠️ Mutation : relever le statut sans `--untracked-files=normal` → rouge.
  it('les deux relèvent par releveHead puis releveStatut', () => {
    const f = fauxGit({ head: 'abc', statut: '' });
    procNs.releveAvant(f.git);
    procNs.releveApres(f.git, { head: 'abc', statut: '' });
    const statut = ['--no-optional-locks', 'status', '--porcelain', '--untracked-files=normal'];
    expect(f.vus).toEqual([['rev-parse', 'HEAD'], statut, ['rev-parse', 'HEAD'], statut]);
  });

  // Garde de non-recopie. ⚠️ Mutation : réécrire dans l'un des deux scripts une
  // comparaison du statut d'après à celui d'avant (`… !== status0`) → rouge.
  for (const rel of ['tools/flow/verify.mjs', 'tools/flow/deploy.mjs']) {
    it(`${rel} ne recopie pas la comparaison du statut avant/après (releveApres)`, () => {
      const s = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
      expect(s).not.toMatch(/!==\s*status0\b/);
      expect(s).not.toMatch(/!==\s*statut0\b/);
    });
  }

  // ⚠️ Mutation : relever HEAD ou statut directement dans `verify.mjs`, hors des
  // deux fonctions qui portent la règle → rouge.
  it('tools/flow/verify.mjs ne relève HEAD et statut que par releveAvant / releveApres', () => {
    const s = fs.readFileSync(path.join(REPO_ROOT, 'tools/flow/verify.mjs'), 'utf8');
    expect(s).not.toMatch(/releveHead\(/);
    expect(s).not.toMatch(/releveStatut\(/);
  });
});

describe('SKILL-184 — aucune copie des briques hors de proc.mjs', () => {
  // ⚠️ Mutation : réintroduire `const git = (...args) => { … }` dans l'un des
  // trois fichiers → rouge.
  for (const rel of ['tools/flow/send.mjs', 'tools/flow/deploy.mjs', 'tools/flow/backlog-hook.mjs']) {
    it(`${rel} n’a ni enveloppe git, ni relais, ni bloc des mesures, ni garde d’exécution à lui`, () => {
      const src = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
      expect(src).not.toMatch(/spawn\(\s*['"`]git['"`]/);
      expect(src).not.toMatch(/const relayer = \(/);
      expect(src).not.toMatch(/function estLanceDirectement/);
      expect(src).not.toMatch(/realpathSync/);
      expect(src).not.toMatch(/existsSync\(pushTool\)/);
    });
  }
});
