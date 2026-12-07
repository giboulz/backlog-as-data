// SKILL-230 — le point d'entrée en ligne de commande du verrou de `main`
// (`tools/flow/verrou-cli.mjs`, specs/skill-230.md, § Portée 2 à 4 et § Tests).
//
// Nommé d'après son SUJET : le verrou `<git-common-dir>/flow-send.lock` pris et
// relâché depuis un skill (bash), sans copier le protocole de `verrou.mjs` —
// `prendre` avec un bail et un jeton, `relacher` qui ne retire que le verrou
// de son jeton, et les codes de sortie 0, 2, 12. Plus la GARDE DU TEXTE des
// skills qui l'emploient : les blocs de commit de `/sdd-run-ticket` (Étape 5.5,
// rollback de l'Étape 6) et de `/sdd-run-lot` (Étape 2) se terminent par un
// `relacher`, et chacun est précédé d'une consigne `prendre` en arrière-plan.
//
// `main(argv, deps)` joué à deps INJECTÉES (horloge, sommeil, PID, vivacité,
// jeton, sorties) ; la résolution du répertoire git commun passe par un vrai
// `git`, sur un dépôt temporaire et son worktree lié.
//
// ⚠️ Convention D3 : chaque assertion porte en commentaire la MUTATION qui doit
// la faire rougir.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, afterEach } from 'vitest';
import { readNormalized, platir, sectionEntre, bashBlockContaining } from './helpers/prompt-blocks.js';
import { main } from '../tools/flow/verrou-cli.mjs';
import { VERROU_ATTENTE_MAX_MS, fichierReservation } from '../tools/flow/verrou.mjs';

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

const T0 = 1_700_000_000_000;

function git(cwd, ...args) {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.invalid', ...args], { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} : ${r.stderr}`);
  return r.stdout.trim();
}

/** Un dépôt temporaire avec un commit, et un worktree lié. */
function depot() {
  const base = tmp('skill230-cli-');
  const repo = path.join(base, 'repo');
  const wt = path.join(base, 'wt');
  git(base, 'init', '-q', '-b', 'main', repo);
  fs.writeFileSync(path.join(repo, 'a.txt'), 'a\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'init');
  git(repo, 'worktree', 'add', '-q', '-b', 'claude/x', wt);
  return { repo, wt, verrou: path.join(repo, '.git', 'flow-send.lock') };
}

/** Deps injectées : horloge que `sleep` avance, jeton fixe, sorties capturées. */
function banc(opts = {}) {
  const etat = { t: T0, sleeps: [], out: '', err: '' };
  const deps = {
    now: () => etat.t,
    sleep: async (ms) => {
      etat.sleeps.push(ms);
      // SKILL-280 : l'attente derrière un vivant est sans borne — garde-fou
      // contre une boucle qu'une mutation rendrait infinie.
      if (etat.sleeps.length > 20_000) throw new Error('banc : boucle d’attente sans fin');
      etat.t += ms;
    },
    pid: opts.pid ?? 4242,
    pidVivant: opts.pidVivant ?? (() => true),
    // SKILL-282 : heure de démarrage inconnue — régime de D3, aucun processus réel.
    heureDemarrage: opts.heureDemarrage ?? (() => null),
    randomUUID: () => opts.jeton ?? 'jeton-1',
    stdout: (s) => {
      etat.out += s;
    },
    stderr: (s) => {
      etat.err += s;
    },
    ...(opts.spawnSync ? { spawnSync: opts.spawnSync } : {}),
  };
  return { etat, deps };
}

// ---------------------------------------------------------------------------
describe('SKILL-230 — prendre', () => {
  // ⚠️ Mutation : résoudre le verrou sous le `.git` du worktree (et non le
  // répertoire commun), ou ne pas écrire bail/jeton/porteur → rouge.
  it('crée le verrou sous le git-common-dir, depuis un worktree lié ; VERROU PRIS <jeton> ; contenu bail, jeton, branche = porteur', async () => {
    const d = depot();
    const b = banc();
    const code = await main(['prendre', '--repo', d.wt, '--porteur', 'SKILL-1 start', '--bail', '600000'], b.deps);
    expect(code, b.etat.err).toBe(0);
    expect(b.etat.out).toBe('VERROU PRIS jeton-1\n');
    expect(fs.existsSync(d.verrou)).toBe(true);
    const c = JSON.parse(fs.readFileSync(d.verrou, 'utf8'));
    expect(c).toMatchObject({ pid: 4242, branche: 'SKILL-1 start', bail: 600000, jeton: 'jeton-1', ts: T0 });
    // Aucun verrou sous le dossier git privé du worktree.
    const prive = git(d.wt, 'rev-parse', '--git-dir');
    expect(fs.existsSync(path.join(path.resolve(d.wt, prive), 'flow-send.lock'))).toBe(false);
  });

  // ⚠️ Mutation : résoudre `--git-common-dir` contre le cwd du processus →
  // rouge (depuis le checkout principal, git le rend relatif : `.git`).
  it('depuis le checkout principal (sortie relative .git) → même fichier', async () => {
    const d = depot();
    const b = banc();
    expect(await main(['prendre', '--repo', d.repo, '--porteur', 'p', '--bail', '1000'], b.deps), b.etat.err).toBe(0);
    expect(fs.existsSync(d.verrou)).toBe(true);
  });

  // Mutation-témoin 1 (côté CLI) : sans le saut du test de PID quand `bail`
  // est présent, le second `prendre` vole le verrou du premier (PID mort) →
  // rouge.
  it('le verrou d’un prendre dont le PID est mort n’est pas volé avant l’expiration du bail', async () => {
    const d = depot();
    const b1 = banc({ pid: 111, jeton: 'premier' });
    expect(await main(['prendre', '--repo', d.repo, '--porteur', 'essai', '--bail', '3600000'], b1.deps)).toBe(0);
    // Second preneur : le PID 111 est mort. SKILL-280 (D3) : l'attente n'a
    // plus de borne derrière un détenteur à bail en cours — le second attend
    // l'échéance du bail (1 h), retire alors l'orphelin (motif bail) et prend.
    const b2 = banc({ pid: 222, jeton: 'second', pidVivant: () => false });
    expect(await main(['prendre', '--repo', d.repo, '--porteur', 'autre', '--bail', '600000'], b2.deps), b2.etat.err).toBe(0);
    expect(b2.etat.t - T0).toBeGreaterThan(3_600_000);
    expect(b2.etat.err).toMatch(/verrou orphelin retiré \(bail\)[^\n]*PID 111/);
    expect(JSON.parse(fs.readFileSync(d.verrou, 'utf8'))).toMatchObject({ pid: 222, jeton: 'second' });
    // La ligne d'attente porte le libellé du preneur et nomme le détenteur.
    expect(b2.etat.err).toMatch(/\[flow\] autre en attente du verrou — tenu par PID 111, branche essai/);
  });

  // SKILL-280 (D3) : 12 ne sort plus que derrière un contenu illisible.
  // ⚠️ Mutation : attendre sans borne derrière un illisible, sortir en 0 ou en 1 → rouge.
  it('attente épuisée derrière un contenu illisible → 12, détenteur décrit sur stderr, rien sur stdout', async () => {
    const d = depot();
    fs.writeFileSync(d.verrou, '{"pid":');
    fs.utimesSync(d.verrou, new Date(T0), new Date(T0));
    const b = banc();
    expect(await main(['prendre', '--repo', d.repo, '--porteur', 'p', '--bail', '600000'], b.deps)).toBe(12);
    expect(b.etat.t - T0).toBeGreaterThanOrEqual(VERROU_ATTENTE_MAX_MS);
    expect(b.etat.out).toBe('');
    expect(b.etat.err).toContain('illisible');
    expect(b.etat.err).toContain(d.verrou);
    expect(fs.readFileSync(d.verrou, 'utf8')).toBe('{"pid":');
  });

  // Finding 1 de la gate : derrière une RÉSERVATION illisible, stderr nomme ce
  // fichier-là, pas le verrou. ⚠️ Mutation : message bâti sur le chemin du
  // verrou → rouge.
  it('attente épuisée derrière une réservation illisible → 12, stderr nomme la réservation, pas le verrou', async () => {
    const d = depot();
    const resa = fichierReservation(d.verrou);
    fs.writeFileSync(resa, '');
    fs.utimesSync(resa, new Date(T0), new Date(T0));
    const b = banc();
    expect(await main(['prendre', '--repo', d.repo, '--porteur', 'p', '--bail', '600000'], b.deps)).toBe(12);
    expect(b.etat.out).toBe('');
    const ligne = b.etat.err.split('\n').find((l) => l.startsWith('✗ verrou non obtenu'));
    expect(ligne, b.etat.err).toBeDefined();
    expect(ligne).toContain('réservation de /deploy illisible');
    expect(ligne).toContain(`: ${resa}.`);
    // Le chemin du verrou est un préfixe de celui de la réservation : on le
    // cherche dans la ligne privée de ce dernier.
    expect(ligne.split(resa).join('')).not.toContain(d.verrou);
  });

  // SKILL-280 (D2) : une réservation vivante de `/deploy` passe devant.
  // ⚠️ Mutation : `prendreVerrou` qui ignore la réservation → pris au premier
  // tour → rouge.
  it('réservation vivante, verrou libre → ne prend pas ; réservation retirée → prend', async () => {
    const d = depot();
    const resa = fichierReservation(d.verrou);
    fs.writeFileSync(resa, `${JSON.stringify({ pid: 888, ts: T0 })}\n`);
    const libre = [];
    const b = banc();
    const sleep = b.deps.sleep;
    b.deps.sleep = async (ms) => {
      await sleep(ms);
      libre.push(!fs.existsSync(d.verrou));
      if (b.etat.sleeps.length === 2) fs.unlinkSync(resa);
    };
    expect(await main(['prendre', '--repo', d.repo, '--porteur', 'p', '--bail', '600000'], b.deps), b.etat.err).toBe(0);
    expect(libre).toEqual([true, true]);
    expect(b.etat.out).toBe('VERROU PRIS jeton-1\n');
    expect(b.etat.err).toContain('888');
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-230 — relacher', () => {
  const contenu = (jeton) => `${JSON.stringify({ pid: 1, branche: 'p', ts: T0, bail: 600000, jeton })}\n`;

  // ⚠️ Mutation : ne pas retirer, ou sortir autrement qu'en 0 → rouge.
  it('bon jeton → verrou retiré, VERROU RELACHE, 0', async () => {
    const d = depot();
    fs.writeFileSync(d.verrou, contenu('abc'));
    const b = banc();
    expect(await main(['relacher', '--repo', d.wt, '--jeton', 'abc'], b.deps)).toBe(0);
    expect(fs.existsSync(d.verrou)).toBe(false);
    expect(b.etat.out).toBe('VERROU RELACHE\n');
  });

  // Mutation-témoin 3 : retirer le verrou sans comparer le jeton → rouge.
  it('mauvais jeton → verrou laissé, VERROU NON RELACHE (autre jeton), 0', async () => {
    const d = depot();
    fs.writeFileSync(d.verrou, contenu('abc'));
    const b = banc();
    expect(await main(['relacher', '--repo', d.repo, '--jeton', 'xyz'], b.deps)).toBe(0);
    expect(fs.readFileSync(d.verrou, 'utf8')).toBe(contenu('abc'));
    expect(b.etat.out).toBe('VERROU NON RELACHE (autre jeton)\n');
  });

  // ⚠️ Mutation : laisser une exception sortir, ou sortir en non-zéro → rouge.
  it('verrou absent → VERROU NON RELACHE (absent), 0', async () => {
    const d = depot();
    const b = banc();
    expect(await main(['relacher', '--repo', d.repo, '--jeton', 'abc'], b.deps)).toBe(0);
    expect(b.etat.out).toBe('VERROU NON RELACHE (absent)\n');
  });

  // ⚠️ Mutation : retirer un verrou illisible (celui d'un preneur en cours
  // d'écriture) → rouge.
  it('verrou illisible → laissé, VERROU NON RELACHE (illisible), 0', async () => {
    const d = depot();
    fs.writeFileSync(d.verrou, '{"pid":');
    const b = banc();
    expect(await main(['relacher', '--repo', d.repo, '--jeton', 'abc'], b.deps)).toBe(0);
    expect(fs.existsSync(d.verrou)).toBe(true);
    expect(b.etat.out).toBe('VERROU NON RELACHE (illisible)\n');
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-230 — sorties 2 (usage), rien de pris', () => {
  const cas = [
    // ⚠️ Mutation : accepter un verbe inconnu, ou l'absence de verbe → rouge.
    ['aucun verbe', []],
    ['verbe inconnu', ['frobnique']],
    // ⚠️ Mutation : ignorer un drapeau inconnu → rouge.
    ['drapeau inconnu', ['prendre', '--repo', '{R}', '--porteur', 'p', '--bail', '1000', '--x', '1']],
    // ⚠️ Mutation : inventer une valeur à un drapeau valué → rouge.
    ['drapeau valué sans valeur', ['prendre', '--porteur', 'p', '--bail', '1000', '--repo']],
    ['drapeau valué suivi d’un drapeau', ['prendre', '--repo', '--porteur', 'p', '--bail', '1000']],
    // ⚠️ Mutation : accepter un bail non entier, nul ou négatif → rouge.
    ['--bail non entier', ['prendre', '--repo', '{R}', '--porteur', 'p', '--bail', 'abc']],
    ['--bail décimal', ['prendre', '--repo', '{R}', '--porteur', 'p', '--bail', '1.5']],
    ['--bail nul', ['prendre', '--repo', '{R}', '--porteur', 'p', '--bail', '0']],
    ['--bail négatif', ['prendre', '--repo', '{R}', '--porteur', 'p', '--bail', '-5']],
    // ⚠️ Mutation : avaler un positionnel superflu → rouge.
    ['positionnel superflu', ['prendre', 'en-trop', '--repo', '{R}', '--porteur', 'p', '--bail', '1000']],
    // ⚠️ Mutation : prendre sans bail (verrou d'un processus déjà mort) → rouge.
    ['prendre sans --bail', ['prendre', '--repo', '{R}', '--porteur', 'p']],
    ['prendre sans --porteur', ['prendre', '--repo', '{R}', '--bail', '1000']],
    ['relacher sans --jeton', ['relacher', '--repo', '{R}']],
    ['drapeau répété', ['relacher', '--repo', '{R}', '--jeton', 'a', '--jeton', 'b']],
  ];
  for (const [nom, argv] of cas) {
    it(`${nom} → 2, aucun verrou créé`, async () => {
      const d = depot();
      const b = banc();
      const args = argv.map((a) => (a === '{R}' ? d.repo : a));
      expect(await main(args, b.deps), b.etat.out).toBe(2);
      expect(fs.existsSync(d.verrou)).toBe(false);
      expect(b.etat.out).toBe('');
      expect(b.etat.err).not.toBe('');
    });
  }

  // ⚠️ Mutation : prendre un verrou dans un dossier inventé quand git échoue,
  // ou taire le message de git → rouge.
  it('--repo hors d’un dépôt git → 2, message de git relayé, aucun fichier créé', async () => {
    const hors = tmp('skill230-hors-');
    const faux = (cmd, args, o) => {
      expect(cmd).toBe('git');
      expect(args).toEqual(['rev-parse', '--git-common-dir']);
      expect(o.cwd).toBe(hors);
      return { status: 128, stdout: '', stderr: 'fatal: not a git repository (or any of the parent directories): .git\n' };
    };
    const b = banc({ spawnSync: faux });
    expect(await main(['prendre', '--repo', hors, '--porteur', 'p', '--bail', '1000'], b.deps)).toBe(2);
    expect(b.etat.err).toContain('not a git repository');
    expect(fs.readdirSync(hors)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Garde d'exécution directe : `node verrou-cli.mjs` joue `main` (sinon : exit
// 0 sans rien faire, que le skill lirait comme un verrou pris).
describe('SKILL-230 — exécution directe', () => {
  // ⚠️ Mutation : retirer l'appel de `main` sous la garde → exit 0 → rouge.
  it('node verrou-cli.mjs (sans verbe) → exit 2', () => {
    const r = spawnSync(process.execPath, [path.join(REPO_ROOT, 'tools', 'flow', 'verrou-cli.mjs')], {
      encoding: 'utf8',
      cwd: os.tmpdir(),
    });
    expect(r.status, r.stderr).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// Garde du texte des skills (§ Tests, mutation-témoin 6) : chaque bloc de
// commit sur `main` se termine par `verrou-cli.mjs … relacher`, et une
// consigne `prendre` en arrière-plan le précède.
const SDD = 'commands/sdd-run-ticket.md';
const STEP_REFUS = 'steps/refus-agent.md';
const LOT = 'commands/sdd-run-lot.md';

const lignesCommande = (bloc) =>
  bloc
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l !== '' && !l.startsWith('#'));

function garde(texte, aiguille, fichier) {
  const bloc = bashBlockContaining(texte, aiguille);
  expect(bloc, `${fichier} : bloc bash contenant « ${aiguille} » introuvable`).not.toBeNull();
  expect(bloc, `${fichier} : le bloc doit résoudre verrou-cli.mjs`).toContain("'verrou-cli.mjs'");
  const derniere = lignesCommande(bloc).at(-1) ?? '';
  expect(derniere, `${fichier} : la dernière commande du bloc doit être le relacher`).toMatch(/\brelacher\b/);
  expect(derniere).toContain('--jeton');
  const avant = texte.slice(0, texte.indexOf(bloc));
  const paragraphes = avant.split(/\n\s*\n/).map(platir);
  expect(
    paragraphes.some((p) => /`prendre`|\bprendre --/.test(p) && p.includes('run_in_background: true')),
    `${fichier} : aucune consigne « prendre » en arrière-plan (run_in_background: true) avant le bloc`
  ).toBe(true);
  expect(avant, `${fichier} : la commande prendre doit précéder le bloc`).toMatch(/verrou-cli\.mjs[\s\S]*prendre|prendre[\s\S]*verrou-cli/);
}

// SKILL-235 : les commits `start` (Étape 5.5) et `unstart` (Étape 6) de
// `/sdd-run-ticket` ne passent plus par `verrou-cli.mjs` : le verrou est pris
// et relâché par `tools/flow/backlog-transition.mjs`, qui vit pendant toute sa
// tenue (relâcher dans un `finally`, gardé par `backlog-transition-coherence`).
// Les deux cas `garde()` de ces étapes sont RÉÉCRITS : un seul lancement du
// script, en arrière-plan, et plus aucun `prendre`/`relacher` de `verrou-cli`.
function gardeTransition(texte, verbe, fichier) {
  const bloc = bashBlockContaining(texte, "'backlog-transition.mjs'");
  expect(bloc, `${fichier} : bloc bash lançant backlog-transition.mjs introuvable`).not.toBeNull();
  const cmds = lignesCommande(bloc).filter((l) => !l.startsWith('```'));
  expect(cmds, `${fichier} : le bloc doit être UN lancement`).toHaveLength(1);
  expect(cmds[0]).toMatch(new RegExp(`\\)"\\s+${verbe}\\s+--repo "<racine_cible>" --ticket "<TICKET-ID>"`));
  const avant = texte.slice(0, texte.indexOf(bloc));
  const paragraphes = avant.split(/\n\s*\n/).map(platir);
  expect(
    paragraphes.some((p) => p.includes('run_in_background: true')),
    `${fichier} : aucune consigne de lancement en arrière-plan (run_in_background: true) avant le bloc`
  ).toBe(true);
  expect(texte, `${fichier} : verrou-cli.mjs ne doit plus y être lancé`).not.toContain("'verrou-cli.mjs'");
}

describe('SKILL-230 — garde du texte des skills', () => {
  // Mutation-témoin : remettre un `prendre` de verrou-cli.mjs à l'Étape 5.5,
  // ou retirer la consigne d'arrière-plan → rouge.
  it(`${SDD}, Étape 5.5 : un seul lancement de backlog-transition.mjs start, en arrière-plan (SKILL-235)`, () => {
    const s = sectionEntre(readNormalized(REPO_ROOT, SDD), '## Étape 5.5', '## Étape 5.7', SDD);
    gardeTransition(s, 'start', SDD);
  });

  // SKILL-238 : l'extrait REFUS-AGENT a quitté l'Étape 6 du tronc pour
  // `steps/refus-agent.md` ; il est LU là.
  // ⚠️ Mutation : remettre le bloc bash du rollback avec son relacher → rouge ;
  // retirer les marqueurs du step → rouge.
  it(`${STEP_REFUS}, extrait REFUS-AGENT : un seul lancement de backlog-transition.mjs unstart, en arrière-plan (SKILL-235, SKILL-238)`, () => {
    const raw = readNormalized(REPO_ROOT, STEP_REFUS);
    const ex = sectionEntre(raw, '<!-- REFUS-AGENT -->', '<!-- /REFUS-AGENT -->', STEP_REFUS);
    gardeTransition(ex, 'unstart', STEP_REFUS);
  });

  // ⚠️ Mutation : retirer le relacher du bloc de commit de maturation → rouge.
  it(`${LOT}, Étape 2 : le bloc du commit de maturation se termine par relacher, précédé d’un prendre en arrière-plan`, () => {
    const s = sectionEntre(readNormalized(REPO_ROOT, LOT), '## Étape 2 — ', '## Étape 2.5', LOT);
    garde(s, 'docs(<IDS_LOT>): maturation', LOT);
  });

  // Findings 1 et 2 de la gate : le bail (10 min) ne couvre que l'intervalle
  // entre une prise et son commit. Rien de long ne doit s'y intercaler — ni un
  // `/send`, ni l'attente d'un autre `prendre`, ni un contrôle qui arrête la
  // passe en laissant le verrou à son bail.
  // Titre retiré (`corps`) : la tranche ne doit pas se garder par sa ligne
  // de titre (`assertion-fenetre-coherence`, F5).
  const corps = (s) => s.split('\n').slice(1).join('\n');
  const etapeLot = () => platir(corps(sectionEntre(readNormalized(REPO_ROOT, LOT), '## Étape 2 — ', '## Étape 2.5', LOT)));

  // ⚠️ Mutation : remettre « les actions, dépôt par dépôt : le commit, ensuite
  // le `/send` » (un `/send` entre une prise et son commit) → rouge.
  it(`${LOT}, Étape 2 : les commits sous verrou précèdent tout /send (finding 1)`, () => {
    const s = etapeLot();
    expect(s).toMatch(/\*\*d'abord\*\* les commits du point 4 des dépôts sur `main`/);
    expect(s).toMatch(/le bail d'un verrou ne couvre pas un `\/send`/);
  });

  // ⚠️ Mutation : retirer la reprise des verrous pris avant un `prendre` qui
  // a attendu → rouge.
  it(`${LOT}, Étape 2 : un prendre qui a attendu fait reprendre les verrous pris avant lui (finding 1)`, () => {
    const s = etapeLot();
    expect(s).toMatch(/`prendre` \*\*autre que le premier\*\* a attendu[^.]*`en attente du verrou`/);
    expect(s).toMatch(/relâche-les[^.]*puis reprends-les/);
    expect(s).toMatch(/nouvelle attente dans cette reprise/);
  });

  // ⚠️ Mutation : reprendre les verrous au fil des contrôles (avant les points
  // 2 et 3 des dépôts suivants), ou retirer le relâcher de tout arrêt après
  // une prise → rouge.
  it(`${LOT}, Étape 2 : les prises suivent les contrôles de tous les dépôts, et tout arrêt relâche (finding 2)`, () => {
    const s = etapeLot();
    expect(s).toMatch(/après les points 1 à 3 de \*\*tous\*\* les dépôts/);
    expect(s).toMatch(/Tout arrêt entre une prise et son commit relâche d'abord les verrous déjà pris/);
  });
});
