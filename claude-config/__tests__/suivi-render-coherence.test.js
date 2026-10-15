// SKILL-143 — `tools/suivi/render.mjs`, l'outil qui rend la page de `/suivi`.
//
// Fichier nommé d'après son SUJET (le rendu), jamais d'après le ticket. Le
// suffixe `-coherence` n'est pas décoratif : `/send` ne joue que les fichiers
// qui le portent (`test-selection-coherence.test.js`, SKILL-65 D2) — le nom
// `suivi-render.test.js` écrit par la spec serait sorti du filet de livraison
// en silence. Il couvre le groupe A du § Tests de specs/skill-143.md : d'abord
// les fonctions exportées (pures, sans sous-processus), puis `main` sur des dépôts git
// TEMPORAIRES créés ici, avec un home TEMPORAIRE — jamais le vrai
// `~/.claude/suivi`, jamais un dépôt hôte réel.
//
// ⚠️ Convention du dépôt (D3 de specs/skill-03.md, rappelée en tête de
// `commands-shape-coherence.test.js`) : chaque test documente en commentaire la
// MUTATION qui doit le faire rougir, et le rapport du ticket liste les
// mutations réellement rejouées et le rouge constaté.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, it, expect, afterEach } from 'vitest';
import {
  CLES_PLAN,
  FORMAT_GIT_LOG,
  lirePlan,
  lireEtatPrecedent,
  lireDonnees,
  bornePour,
  deriverEtat,
  transitions,
  ticketsNes,
  idDuFrontmatter,
  idsDuPlan,
  majEnAttente,
  majEcartes,
  injecter,
  ligneEtat,
  ligneDepuis,
  normaliserChemin,
  cleRegistre,
  lireRegistre,
  ecrireEntreeRegistre,
  rapport,
  parseArgs,
  empreinte,
  mouvements,
  configPossibilites,
  frontmatterPossibilite,
  main,
} from '../tools/suivi/render.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const RENDER = path.join(REPO_ROOT, 'tools', 'suivi', 'render.mjs');
const GABARIT_PAGE = path.join(REPO_ROOT, 'tools', 'suivi', 'page.html');
const GABARIT_INDEX = path.join(REPO_ROOT, 'tools', 'suivi', 'index.html');
const NOW = '2026-09-24T10:00:00.000Z';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

/** Plan conforme au gabarit, avec les trois formes de voie et les deux formes d'`apres`. */
function planType() {
  return {
    sujet: 'menu + bandes cast-rate',
    cree: '2026-09-06',
    replan: '2026-09-06',
    vagues: [
      {
        id: 'V1',
        titre: 'parallèle complet',
        apres: [],
        voies: [
          { id: 'V1-a', titre: 'calibration', humain: true, etapes: ['relais calibration'], fichiers: ['marketing/'] },
          { id: 'V1-b', titre: 'précons', tickets: ['PRECON-06'], fichiers: ['app/precons/**'] },
          { id: 'V1-c', titre: 'nav', tickets: ['NAV-13'], fichiers: ['nav.tsx'] },
        ],
      },
      {
        id: 'V2',
        titre: 'après la calibration',
        apres: ['V1-a'],
        voies: [{ id: 'V2-a', titre: 'analytics', tickets: ['ANALYTICS-13', 'ANALYTICS-10'], fichiers: ['lib/analytics/'] }],
      },
      {
        id: 'V3',
        titre: 'après V2',
        apres: ['V2'],
        voies: [{ id: 'V3-a', titre: 'nav suite', tickets: ['NAV-17'], etapes: ['vérifier en prod'], fichiers: ['nav/'] }],
      },
    ],
    horsVagues: ['GROWTH-15', 'PRICE-16 (non urgent)'],
    gestesHumains: ['POST /api/admin/recompute'],
    alertes: ['ANALYTICS-12 : prémisse fausse'],
  };
}

function backlogDe(statuts) {
  return Object.entries(statuts).map(([id, status]) => ({ id, status }));
}

function voie(etat, id) {
  const v = etat.voies.find((x) => x.id === id);
  expect(v, `voie ${id} absente de l'état dérivé`).toBeTruthy();
  return v;
}

// ---------------------------------------------------------------------------
// A1 — lirePlan
// ---------------------------------------------------------------------------

describe('A1 — lirePlan valide le plan', () => {
  // ⚠️ Mutation : ne plus vérifier la présence de `sujet` dans lirePlan → rouge.
  it('plan conforme → objet, aucun avertissement', () => {
    const { plan, avertissements } = lirePlan(JSON.stringify(planType()));
    expect(plan.sujet).toBe('menu + bandes cast-rate');
    expect(avertissements).toEqual([]);
  });

  it('JSON illisible → erreur', () => {
    expect(() => lirePlan('{ pas du json')).toThrow(/illisible/);
  });

  for (const cle of ['sujet', 'vagues']) {
    it(`clé \`${cle}\` absente → erreur nommant la clé`, () => {
      const p = planType();
      delete p[cle];
      expect(() => lirePlan(JSON.stringify(p))).toThrow(new RegExp(cle));
    });
  }

  it('vague sans `voies` → erreur nommant la clé et la vague', () => {
    const p = planType();
    delete p.vagues[1].voies;
    expect(() => lirePlan(JSON.stringify(p))).toThrow(/voies[\s\S]*V2|V2[\s\S]*voies/);
  });

  it('voie sans `tickets` ni `etapes` → erreur nommant la voie', () => {
    // ⚠️ Mutation : accepter une voie vide → rouge.
    const p = planType();
    delete p.vagues[0].voies[1].tickets;
    expect(() => lirePlan(JSON.stringify(p))).toThrow(/V1-b/);
    expect(() => lirePlan(JSON.stringify(p))).toThrow(/tickets/);
  });

  it('voie à `tickets` ET `etapes` acceptée', () => {
    const { plan } = lirePlan(JSON.stringify(planType()));
    const v3a = plan.vagues[2].voies[0];
    expect(v3a.tickets).toEqual(['NAV-17']);
    expect(v3a.etapes).toEqual(['vérifier en prod']);
  });

  it('`apres` citant une voie est accepté', () => {
    const p = planType();
    p.vagues[1].apres = ['V1-a'];
    expect(() => lirePlan(JSON.stringify(p))).not.toThrow();
  });

  it('id de `apres` inconnu → erreur nommant l’id', () => {
    // ⚠️ Mutation : ignorer les ids d'`apres` non résolus → rouge.
    const p = planType();
    p.vagues[2].apres = ['V9'];
    expect(() => lirePlan(JSON.stringify(p))).toThrow(/V9/);
  });

  it('clé inconnue (`note`) → acceptée, avec avertissement', () => {
    // ⚠️ Mutation : faire d'une clé inconnue une erreur → rouge (plan réel
    // `menu-bandes-cast-rate.json` refusé).
    const p = planType();
    p.vagues[0].voies[0].note = 'une note libre';
    const { avertissements } = lirePlan(JSON.stringify(p));
    expect(avertissements.join('\n')).toMatch(/note/);
  });
});

// ---------------------------------------------------------------------------
// A2 — CLES_PLAN contre le gabarit du skill
// ---------------------------------------------------------------------------

describe('A2 — CLES_PLAN est l’ensemble des clés du gabarit de commands/suivi.md', () => {
  // ⚠️ Mutation : ajouter une clé au gabarit du skill sans toucher render.mjs
  // → rouge (égalité des ensembles ET avertissement de lirePlan).
  const skill = fs.readFileSync(path.join(REPO_ROOT, 'commands', 'suivi.md'), 'utf8').replace(/\r\n/g, '\n');
  const blocs = [...skill.matchAll(/^```json\n([\s\S]*?)\n```$/gm)].map((m) => m[1]);

  function cles(valeur, acc = new Set()) {
    if (Array.isArray(valeur)) valeur.forEach((v) => cles(v, acc));
    else if (valeur && typeof valeur === 'object') {
      for (const [k, v] of Object.entries(valeur)) {
        acc.add(k);
        cles(v, acc);
      }
    }
    return acc;
  }

  it('le skill porte exactement un bloc ```json', () => {
    expect(blocs.length, 'aucun gabarit ```json à comparer — ce test ne vérifierait rien').toBe(1);
  });

  it('les clés du gabarit égalent CLES_PLAN', () => {
    expect(blocs.length).toBe(1);
    expect([...cles(JSON.parse(blocs[0]))].sort()).toEqual([...CLES_PLAN].sort());
  });

  it('le gabarit passe lirePlan sans avertissement', () => {
    expect(blocs.length).toBe(1);
    const { avertissements } = lirePlan(blocs[0]);
    expect(avertissements).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// A3 — lireEtatPrecedent
// ---------------------------------------------------------------------------

describe('A3 — lireEtatPrecedent lit la page du point précédent', () => {
  it('ancien format (squelette de SKILL-118, `data-sha` seul) → sha lu, reste vide', () => {
    // ⚠️ Mutation : exiger le bloc de données pour lire le sha → rouge (toutes
    // les pages existantes deviendraient « premier point »).
    const html =
      '<!doctype html><html><body><header data-genere="2026-09-06T08:14:00+02:00" data-sha="3726cfef">' +
      '<h1>x</h1></header></body></html>';
    expect(lireEtatPrecedent(html)).toEqual({ sha: '3726cfef', borne: null, enAttente: [], faites: [], ecartes: [] });
  });

  it('nouveau format → sha, borne, enAttente, faites, ecartes', () => {
    // ⚠️ Mutation : ne plus relire `ecartes` (toujours `[]`) → rouge ici, et un
    // ticket écarté revient au rendu suivant (A13, « écart reporté »).
    const gabarit =
      '<header data-genere="" data-sha=""></header><script type="application/json" id="donnees-suivi"></script>';
    const html = injecter(
      gabarit,
      {
        sha: 'aaaa1111',
        borne: 'bbbb2222',
        enAttente: [{ id: 'NAV-30', commit: 'c0ffee1', rattachement: 'automatique' }],
        faites: ['V1-a'],
        ecartes: ['GROWTH-9'],
      },
      { genere: NOW, sha: 'aaaa1111' }
    );
    expect(lireEtatPrecedent(html)).toEqual({
      sha: 'aaaa1111',
      borne: 'bbbb2222',
      enAttente: [{ id: 'NAV-30', commit: 'c0ffee1', rattachement: 'automatique' }],
      faites: ['V1-a'],
      ecartes: ['GROWTH-9'],
    });
  });

  it('page absente ou sans `data-sha` → null', () => {
    expect(lireEtatPrecedent(null)).toBeNull();
    expect(lireEtatPrecedent('')).toBeNull();
    expect(lireEtatPrecedent('<html><body>rien</body></html>')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// A4 — bornePour
// ---------------------------------------------------------------------------

describe('A4 — bornePour tient la ligne différentielle stable', () => {
  // ⚠️ Mutation : retourner toujours `etat.sha` (la plage devient HEAD..HEAD
  // au second rendu sans commit) → rouge sur le premier cas.
  const etat = { sha: 'aaaa1111', borne: 'bbbb2222', enAttente: [], faites: [] };

  it('HEAD = sha précédent → borne précédente réutilisée', () => {
    expect(bornePour(etat, 'aaaa1111deadbeefdeadbeefdeadbeefdeadbeef')).toBe('bbbb2222');
  });

  it('HEAD ≠ sha précédent → sha précédent', () => {
    expect(bornePour(etat, 'cccc3333deadbeefdeadbeefdeadbeefdeadbeef')).toBe('aaaa1111');
  });

  it('pas d’état → aucune borne', () => {
    expect(bornePour(null, 'cccc3333')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// A5 — deriverEtat
// ---------------------------------------------------------------------------

describe('A5 — deriverEtat applique les règles de dérivation', () => {
  const plan = planType();
  const tousAFaire = backlogDe({
    'PRECON-06': 'todo',
    'NAV-13': 'todo',
    'ANALYTICS-13': 'todo',
    'ANALYTICS-10': 'todo',
    'NAV-17': 'todo',
  });

  it('✔ quand tous les tickets sont merged/shipped', () => {
    // ⚠️ Mutation : ne compter que `shipped` comme fini → rouge.
    const b = backlogDe({ 'PRECON-06': 'merged', 'NAV-13': 'shipped' });
    const e = deriverEtat({ plan, backlog: b, conversations: [], faites: [] });
    expect(voie(e, 'V1-b').marqueur).toBe('✔');
    expect(voie(e, 'V1-c').marqueur).toBe('✔');
  });

  it('▶ quand un ticket est wip', () => {
    const b = backlogDe({ 'PRECON-06': 'wip' });
    expect(voie(deriverEtat({ plan, backlog: b, conversations: [], faites: [] }), 'V1-b').marqueur).toBe('▶');
  });

  it('▶ quand une conversation est rattachée', () => {
    const e = deriverEtat({ plan, backlog: tousAFaire, conversations: [{ voie: 'V1-c', libelle: 'Nav' }], faites: [] });
    expect(voie(e, 'V1-c').marqueur).toBe('▶');
    expect(voie(e, 'V1-c').conversations).toEqual(['Nav']);
  });

  it('○ sinon', () => {
    expect(voie(deriverEtat({ plan, backlog: tousAFaire, conversations: [], faites: [] }), 'V1-c').marqueur).toBe('○');
  });

  it('voie à étapes : ○ par défaut, ✔ si déclarée faite', () => {
    // ⚠️ Mutation : dériver une voie à étapes finie parce qu'elle n'a aucun
    // ticket (tous ses « tickets » vacuement finis) → rouge.
    expect(voie(deriverEtat({ plan, backlog: tousAFaire, conversations: [], faites: [] }), 'V1-a').marqueur).toBe('○');
    expect(voie(deriverEtat({ plan, backlog: tousAFaire, conversations: [], faites: ['V1-a'] }), 'V1-a').marqueur).toBe('✔');
  });

  it('voie mixte : ✔ seulement si tickets finis ET déclarée faite', () => {
    const livre = backlogDe({ 'NAV-17': 'shipped' });
    const nonLivre = backlogDe({ 'NAV-17': 'todo' });
    expect(voie(deriverEtat({ plan, backlog: livre, conversations: [], faites: [] }), 'V3-a').marqueur).not.toBe('✔');
    expect(voie(deriverEtat({ plan, backlog: nonLivre, conversations: [], faites: ['V3-a'] }), 'V3-a').marqueur).not.toBe('✔');
    expect(voie(deriverEtat({ plan, backlog: livre, conversations: [], faites: ['V3-a'] }), 'V3-a').marqueur).toBe('✔');
  });

  it('vague bloquée par un `apres` de voie, débloquée quand la voie est ✔', () => {
    const bloque = deriverEtat({ plan, backlog: tousAFaire, conversations: [], faites: [] });
    expect(bloque.vagues.find((v) => v.id === 'V2').debloquee).toBe(false);
    const libre = deriverEtat({ plan, backlog: tousAFaire, conversations: [], faites: ['V1-a'] });
    expect(libre.vagues.find((v) => v.id === 'V2').debloquee).toBe(true);
  });

  it('vague bloquée par un `apres` de vague, débloquée quand toutes ses voies sont ✔', () => {
    // ⚠️ Mutation : résoudre `apres` comme voie avant vague → V3 (`apres:
    // ["V2"]`) ne trouverait aucune voie `V2` et resterait bloquée → rouge.
    const bloque = deriverEtat({ plan, backlog: tousAFaire, conversations: [], faites: ['V1-a'] });
    expect(bloque.vagues.find((v) => v.id === 'V3').debloquee).toBe(false);
    const b = backlogDe({ 'ANALYTICS-13': 'shipped', 'ANALYTICS-10': 'merged', 'NAV-17': 'todo' });
    const libre = deriverEtat({ plan, backlog: b, conversations: [], faites: ['V1-a'] });
    expect(libre.vagues.find((v) => v.id === 'V3').debloquee).toBe(true);
  });

  it('répartition MAINTENANT / PUIS / FAIT et compte des voies libres', () => {
    const b = backlogDe({ 'PRECON-06': 'shipped', 'NAV-13': 'wip', 'ANALYTICS-13': 'todo', 'ANALYTICS-10': 'todo', 'NAV-17': 'todo' });
    const e = deriverEtat({ plan, backlog: b, conversations: [], faites: [] });
    expect(e.maintenant).toEqual(['V1-a', 'V1-c']);
    expect(e.puis).toEqual(['V2-a', 'V3-a']);
    expect(e.fait).toEqual(['V1-b']);
    // V1-a est ○, V1-c est ▶ : une seule voie libre.
    expect(e.voiesLibres).toBe(1);
    expect(e.progression).toEqual({ faits: 1, total: 5 });
    expect(e.termine).toBe(false);
  });

  it('ticket du plan absent du backlog → dérive', () => {
    const b = backlogDe({ 'PRECON-06': 'todo' });
    const e = deriverEtat({ plan, backlog: b, conversations: [], faites: [] });
    expect(e.derives.join('\n')).toMatch(/NAV-13/);
  });

  it('backlog absent → sans états', () => {
    const e = deriverEtat({ plan, backlog: null, conversations: [], faites: [] });
    expect(e.sansEtats).toBe(true);
    expect(e.progression).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// A6 — transitions
// ---------------------------------------------------------------------------

describe('A6 — transitions', () => {
  // ⚠️ Mutation : ne plus filtrer sur `idsPlan` → rouge (X hors plan apparaît).
  it('seuls les tickets du plan', () => {
    const avant = backlogDe({ A: 'todo', X: 'todo' });
    const apres = backlogDe({ A: 'merged', X: 'merged' });
    expect(transitions(avant, apres, new Set(['A']))).toEqual([{ id: 'A', avant: 'todo', apres: 'merged' }]);
  });

  it('aucune transition → vide', () => {
    const b = backlogDe({ A: 'todo' });
    expect(transitions(b, b, new Set(['A']))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// A7 — ticketsNes (et le lecteur de frontmatter)
// ---------------------------------------------------------------------------

/** Sortie de `git log --name-only --format=FORMAT_GIT_LOG`, reconstituée. */
function sortieLog(commits) {
  return commits.map((c) => `\x1e${c.hash}\x1f${c.sujet}\n\n${c.fichiers.join('\n')}\n`).join('');
}

describe('A7 — ticketsNes rattache à frontière de mot', () => {
  const idsPlan = new Set(['BLG-1', 'NAV-13']);
  const parNom = (f) => path.basename(f, '.md').toUpperCase();

  it('la sortie attendue est celle du format déclaré', () => {
    expect(FORMAT_GIT_LOG).toContain('%x1e');
  });

  it('rattaché quand le sujet du commit cite un id du plan', () => {
    const r = ticketsNes(sortieLog([{ hash: 'a1', sujet: 'docs(NAV-13): ouvre NAV-30', fichiers: ['specs/nav-30.md'] }]), parNom, idsPlan);
    expect(r.rattaches.map((t) => t.id)).toEqual(['NAV-30']);
    expect(r.rattaches[0].commit).toBe('a1');
    expect(r.aJuger).toEqual([]);
  });

  it('`BLG-1` au plan ne rattache pas un commit citant `BLG-13`', () => {
    // ⚠️ Mutation : comparer par `includes` au lieu de la frontière de mot → rouge.
    const r = ticketsNes(sortieLog([{ hash: 'b2', sujet: 'feat(BLG-13): ouvre BLG-14', fichiers: ['specs/blg-14.md'] }]), parNom, idsPlan);
    expect(r.rattaches).toEqual([]);
    expect(r.aJuger.map((t) => t.id)).toEqual(['BLG-14']);
  });

  it('commit ajoutant trois specs → trois rattachés', () => {
    const r = ticketsNes(
      sortieLog([{ hash: 'c3', sujet: 'docs(BLG-1): trois escalades', fichiers: ['specs/x-1.md', 'specs/x-2.md', 'specs/x-3.md'] }]),
      parNom,
      idsPlan
    );
    expect(r.rattaches.map((t) => t.id)).toEqual(['X-1', 'X-2', 'X-3']);
  });

  it('id lu dans le frontmatter quand le nom de fichier diffère', () => {
    // ⚠️ Mutation : dériver l'id du nom de fichier → rouge.
    const lire = (f) => (f === 'specs/autre-nom.md' ? 'NAV-31' : null);
    const r = ticketsNes(sortieLog([{ hash: 'd4', sujet: 'docs(NAV-13): x', fichiers: ['specs/autre-nom.md'] }]), lire, idsPlan);
    expect(r.rattaches.map((t) => t.id)).toEqual(['NAV-31']);
  });

  it('sinon « à juger » ; un fichier sans id est ignoré', () => {
    const lire = (f) => (f === 'specs/design.md' ? null : parNom(f));
    const r = ticketsNes(
      sortieLog([{ hash: 'e5', sujet: 'docs: ouvre PRICE-40', fichiers: ['specs/price-40.md', 'specs/design.md'] }]),
      lire,
      idsPlan
    );
    expect(r.rattaches).toEqual([]);
    expect(r.aJuger.map((t) => t.id)).toEqual(['PRICE-40']);
  });

  it('idDuFrontmatter : id entre guillemets, type non ticket, pas de frontmatter, CRLF', () => {
    expect(idDuFrontmatter('---\nid: "NAV-30"\ntype: ticket\n---\n# x\n')).toBe('NAV-30');
    expect(idDuFrontmatter('---\r\nid: NAV-31\r\ntype: ticket\r\n---\r\n')).toBe('NAV-31');
    expect(idDuFrontmatter('---\nid: DESIGN-1\ntype: design\n---\n')).toBeNull();
    expect(idDuFrontmatter('# pas de frontmatter\nid: NAV-9\n')).toBeNull();
  });

  it('idsDuPlan : tickets des voies et ids cités dans `horsVagues`', () => {
    const ids = idsDuPlan(planType());
    for (const id of ['PRECON-06', 'NAV-13', 'ANALYTICS-13', 'NAV-17', 'GROWTH-15', 'PRICE-16']) {
      expect(ids.has(id), id).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// A8 — majEnAttente
// ---------------------------------------------------------------------------

describe('A8 — majEnAttente reporte les tickets d’un point à l’autre', () => {
  const idsPlan = new Set(['NAV-13']);
  const r = { id: 'NAV-30', commit: 'a1', sujet: 'docs(NAV-13): x' };

  it('un rattaché hors plan entre', () => {
    const l = majEnAttente([], { rattaches: [r], signales: [], ecartes: [], idsPlan });
    expect(l).toEqual([{ id: 'NAV-30', commit: 'a1', rattachement: 'automatique' }]);
  });

  it('il reste au rendu suivant sans nouveau commit', () => {
    // ⚠️ Mutation : repartir d'une liste vide au lieu de `precedente` → rouge.
    const l1 = majEnAttente([], { rattaches: [r], signales: [], ecartes: [], idsPlan });
    const l2 = majEnAttente(l1, { rattaches: [], signales: [], ecartes: [], idsPlan });
    expect(l2.map((t) => t.id)).toEqual(['NAV-30']);
  });

  it('un signalé entre, marqué signalé', () => {
    const l = majEnAttente([], { rattaches: [], signales: [{ id: 'PRICE-40', commit: 'e5' }], ecartes: [], idsPlan });
    expect(l).toEqual([{ id: 'PRICE-40', commit: 'e5', rattachement: 'signalé' }]);
  });

  it('il sort quand il est dans le plan (voie ou `horsVagues`)', () => {
    const l1 = majEnAttente([], { rattaches: [r], signales: [], ecartes: [], idsPlan });
    expect(majEnAttente(l1, { rattaches: [], signales: [], ecartes: [], idsPlan: new Set(['NAV-13', 'NAV-30']) })).toEqual([]);
  });

  it('il sort quand il est écarté', () => {
    const l1 = majEnAttente([], { rattaches: [r], signales: [], ecartes: [], idsPlan });
    expect(majEnAttente(l1, { rattaches: [], signales: [], ecartes: ['NAV-30'], idsPlan })).toEqual([]);
  });
});

describe('A8 bis — majEcartes reporte les écarts tant qu’ils reviendraient', () => {
  it('un écart du rendu précédent est gardé tant que le ticket est encore né dans la plage', () => {
    // ⚠️ Mutation : ignorer `precedents` (ne garder que l'`ecarter` du rendu
    // courant) → rouge : le ticket écarté revient au rendu suivant.
    expect(majEcartes(['NAV-30'], { ecarter: [], signaler: [], nes: ['NAV-30', 'PRICE-40'] })).toEqual(['NAV-30']);
  });

  it('un écart neuf s’ajoute aux précédents', () => {
    expect(majEcartes(['NAV-30'], { ecarter: ['GROWTH-9'], signaler: [], nes: ['NAV-30', 'GROWTH-9'] })).toEqual([
      'NAV-30',
      'GROWTH-9',
    ]);
  });

  it('un écart dont le ticket n’est plus né dans la plage est oublié (la borne a dépassé son commit)', () => {
    // ⚠️ Mutation : ne pas filtrer par `nes` → rouge : la liste grossit à jamais.
    expect(majEcartes(['NAV-30'], { ecarter: [], signaler: [], nes: [] })).toEqual([]);
  });

  it('`--signaler` sur un ticket écarté lève l’écart', () => {
    // ⚠️ Mutation : ne pas retirer les signalés des précédents → rouge.
    expect(majEcartes(['NAV-30', 'GROWTH-9'], { ecarter: [], signaler: ['GROWTH-9'], nes: ['NAV-30', 'GROWTH-9'] })).toEqual([
      'NAV-30',
    ]);
  });
});

// ---------------------------------------------------------------------------
// A9 — injecter
// ---------------------------------------------------------------------------

describe('A9 — injecter', () => {
  const gabarit =
    '<html><header data-genere="" data-sha=""><h1>x</h1></header>' +
    '<script type="application/json" id="donnees-suivi"></script>' +
    '<script>const a = 1;</script></html>';

  it('une valeur contenant `</script>` ne ferme pas la balise', () => {
    // ⚠️ Mutation : retirer l'échappement du chevron ouvrant → rouge (deux
    // `</script>` de plus dans la page).
    const hostile = '</script><script>alert(1)</script>';
    const html = injecter(gabarit, { sujet: hostile }, { genere: NOW, sha: 'aaaa1111' });
    expect(html.split('</script>').length).toBe(gabarit.split('</script>').length);
    expect(lireDonnees(html).sujet).toBe(hostile);
  });

  it('`data-genere` et `data-sha` renseignés', () => {
    const html = injecter(gabarit, {}, { genere: NOW, sha: 'aaaa1111' });
    expect(html).toContain(`data-genere="${NOW}"`);
    expect(html).toContain('data-sha="aaaa1111"');
  });

  it('un gabarit sans bloc de données est refusé', () => {
    expect(() => injecter('<header data-genere="" data-sha=""></header>', {}, { genere: NOW, sha: 'x' })).toThrow();
  });
});

// ---------------------------------------------------------------------------
// A10 — ligneEtat (et ligneDepuis)
// ---------------------------------------------------------------------------

describe('A10 — ligneEtat suit le moule de l’Étape 7', () => {
  const base = { sujet: 'menu + bandes cast-rate', depot: 'whereismycard', sha: '3726cfef', progression: { faits: 3, total: 9 }, voiesLibres: 3 };

  it('moule nominal', () => {
    // ⚠️ Mutation : changer le séparateur ou l'ordre des champs → rouge.
    expect(ligneEtat(base)).toBe('◆ SUIVI — menu + bandes cast-rate · whereismycard main 3726cfef · 3/9 · 3 voies libres');
  });

  it('sans états (pas de backlog.json)', () => {
    const l = ligneEtat({ ...base, progression: null, sansEtats: true });
    expect(l).toMatch(/sans états/);
    expect(l).not.toMatch(/\d+\/\d+/);
  });

  it('état local (`--pull-echoue`)', () => {
    expect(ligneEtat({ ...base, pullEchoue: true })).toMatch(/état local/);
  });

  it('ligneDepuis : premier point, SHA mort, transitions et ouverts', () => {
    expect(ligneDepuis({ borne: null, shaMort: null, transitions: [], ouverts: [] })).toBe('premier point');
    const mort = ligneDepuis({ borne: null, shaMort: 'deadbeef', transitions: [], ouverts: [] });
    expect(mort).toMatch(/premier point/);
    expect(mort).toMatch(/SHA mort/);
    expect(mort).toContain('deadbeef');
    const l = ligneDepuis({
      borne: 'aaaa1111',
      shaMort: null,
      transitions: [{ id: 'PARTNER-12', avant: 'wip', apres: 'merged' }],
      ouverts: ['ANALYTICS-13', 'PRICE-16'],
    });
    expect(l).toContain('PARTNER-12 → merged');
    expect(l).toContain('ANALYTICS-13');
    expect(l).toContain('aaaa1111');
  });
});

// ---------------------------------------------------------------------------
// A11 — cleRegistre / lireRegistre
// ---------------------------------------------------------------------------

describe('A11 — registre : clé normalisée, entrées mortes supprimées', () => {
  const tmp = [];
  afterEach(() => {
    for (const d of tmp.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('trois graphies du même chemin → même clé sous win32', () => {
    // ⚠️ Mutation : ne plus minusculer sous win32 → rouge.
    const a = cleRegistre('C:\\x\\p.json', 'win32');
    expect(cleRegistre('C:/x/p.json', 'win32')).toBe(a);
    expect(cleRegistre('c:/x/p.json', 'win32')).toBe(a);
    expect(normaliserChemin('C:\\x\\p.json', 'win32')).toBe('c:/x/p.json');
  });

  it('casse différente → clés distinctes sous linux', () => {
    // ⚠️ Mutation : minusculer quelle que soit la plateforme → rouge.
    expect(cleRegistre('/x/P.json', 'linux')).not.toBe(cleRegistre('/x/p.json', 'linux'));
  });

  it('entrée dont le plan n’existe plus supprimée ; entrée `termine` conservée', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'suivi-registre-'));
    tmp.push(dir);
    ecrireEntreeRegistre(dir, { plan: '/vivant/a.json', page: '/vivant/a.html', sujet: 'a', termine: true, horodatage: NOW });
    ecrireEntreeRegistre(dir, { plan: '/mort/b.json', page: '/mort/b.html', sujet: 'b', termine: false, horodatage: NOW });
    expect(fs.readdirSync(dir).filter((f) => f.endsWith('.json')).length).toBe(2);
    const entrees = lireRegistre(dir, (p) => p === '/vivant/a.json');
    expect(entrees.map((e) => e.sujet)).toEqual(['a']);
    expect(entrees[0].termine).toBe(true);
    // ⚠️ Mutation : filtrer l'entrée morte sans supprimer son fichier → rouge.
    expect(fs.readdirSync(dir).filter((f) => f.endsWith('.json')).length).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// A12 — rapport
// ---------------------------------------------------------------------------

describe('A12 — rapport, le contrat consommé par SKILL-144', () => {
  it('porte voies (marqueur, fichiers), enAttente, à juger, dérives, ligne, lien', () => {
    // ⚠️ Mutation : retirer `fichiers` des voies du rapport → rouge.
    const etat = deriverEtat({ plan: planType(), backlog: backlogDe({ 'PRECON-06': 'shipped' }), conversations: [], faites: [] });
    const r = rapport({
      etat,
      enAttente: [{ id: 'NAV-30', commit: 'a1', rattachement: 'automatique' }],
      aJuger: [{ id: 'PRICE-40', commit: 'e5', sujet: 'docs: x' }],
      derives: ['NAV-13 absent du backlog'],
      ligne: 'L',
      lien: 'file:///x.html',
      depuis: 'premier point',
    });
    const v1b = r.voies.find((v) => v.id === 'V1-b');
    expect(v1b).toMatchObject({ id: 'V1-b', vague: 'V1', marqueur: '✔', tickets: ['PRECON-06'], fichiers: ['app/precons/**'] });
    expect(r.voies.find((v) => v.id === 'V1-a').etapes).toEqual(['relais calibration']);
    expect(r.enAttente).toEqual([{ id: 'NAV-30', commit: 'a1', rattachement: 'automatique' }]);
    expect(r.aJuger.map((t) => t.id)).toEqual(['PRICE-40']);
    expect(r.derives).toEqual(['NAV-13 absent du backlog']);
    expect(r.ligne).toBe('L');
    expect(r.lien).toBe('file:///x.html');
  });
});

// ---------------------------------------------------------------------------
// Intégration — dépôts git temporaires, home temporaire
// ---------------------------------------------------------------------------

function git(cwd, args) {
  const res = spawnSync('git', ['-c', 'core.autocrlf=false', ...args], { cwd, encoding: 'utf8' });
  if (res.status !== 0) throw new Error(`git ${args.join(' ')} a échoué (${res.status}) : ${res.stderr}`);
  return res.stdout.trim();
}

function spec(id) {
  return `---\nid: ${id}\ntype: ticket\nstatus: todo\n---\n# ${id}\n`;
}

const tmpDirs = [];
function tmpDir(prefix) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(d);
  return d;
}

/** Dépôt jetable : backlog.json + specs, un commit. */
function depot(statuts, specs = [], message = 'init') {
  const repo = tmpDir('suivi-depot-');
  git(repo, ['init', '-q', '-b', 'main']);
  git(repo, ['config', 'user.email', 'test@example.com']);
  git(repo, ['config', 'user.name', 'Test']);
  git(repo, ['config', 'commit.gpgsign', 'false']);
  ecrireBacklog(repo, statuts);
  fs.mkdirSync(path.join(repo, 'specs'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'specs', '.keep'), '');
  for (const id of specs) fs.writeFileSync(path.join(repo, 'specs', `${id.toLowerCase()}.md`), spec(id));
  git(repo, ['add', 'backlog.json', 'specs']);
  git(repo, ['commit', '-q', '-m', message]);
  return repo;
}

function ecrireBacklog(repo, statuts) {
  fs.writeFileSync(path.join(repo, 'backlog.json'), JSON.stringify({ tickets: backlogDe(statuts) }, null, 2) + '\n');
}

/** Commit ciblé : n'ajoute QUE les chemins nommés (jamais le dossier du plan). */
function commiter(repo, { specs = [], statuts = null }, message) {
  const chemins = [];
  for (const id of specs) {
    const rel = `specs/${id.toLowerCase()}.md`;
    fs.writeFileSync(path.join(repo, rel), spec(id));
    chemins.push(rel);
  }
  if (statuts) {
    ecrireBacklog(repo, statuts);
    chemins.push('backlog.json');
  }
  git(repo, ['add', ...chemins]);
  git(repo, ['commit', '-q', '-m', message]);
  return git(repo, ['rev-parse', 'HEAD']);
}

function poserPlan(repo, plan = planType(), slug = 'menu-bandes-cast-rate') {
  const dir = path.join(repo, '.claude', 'suivi');
  fs.mkdirSync(dir, { recursive: true });
  const p = path.join(dir, `${slug}.json`);
  fs.writeFileSync(p, JSON.stringify(plan, null, 2) + '\n');
  return p;
}

function lancer(argv, home, now = NOW) {
  const out = [];
  const err = [];
  const code = main(argv, {
    home,
    now: () => new Date(now),
    stdout: (s) => out.push(s),
    stderr: (s) => err.push(s),
  });
  return { code, stdout: out.join(''), stderr: err.join('') };
}

function page(argv, home, now) {
  const r = lancer(['page', ...argv, '--rapport'], home, now);
  expect(r.code, r.stderr).toBe(0);
  return JSON.parse(r.stdout);
}

function donneesPage(chemin) {
  return lireDonnees(fs.readFileSync(chemin, 'utf8'));
}

const STATUTS = { 'PRECON-06': 'todo', 'NAV-13': 'todo', 'ANALYTICS-13': 'todo', 'ANALYTICS-10': 'todo', 'NAV-17': 'todo', 'GROWTH-15': 'todo', 'PRICE-16': 'todo' };

describe('A13 — `main page` sur un dépôt temporaire', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('deux rendus sans commit entre eux → même ligne différentielle et même ligne d’état', () => {
    // ⚠️ Mutation : `bornePour` qui renvoie toujours `etat.sha` → le rendu 3
    // devient « rien de neuf » (plage HEAD..HEAD) → rouge.
    const repo = depot(STATUTS, ['PRECON-06']);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const r1 = page(['--plan', plan, '--main', repo, '--home', home]);
    expect(r1.depuis).toBe('premier point');
    commiter(repo, { specs: ['NAV-30'], statuts: { ...STATUTS, 'NAV-30': 'maturing', 'PRECON-06': 'merged' } }, 'docs(NAV-13): ouvre NAV-30');
    const r2 = page(['--plan', plan, '--main', repo, '--home', home], '2026-09-24T11:00:00.000Z');
    const r3 = page(['--plan', plan, '--main', repo, '--home', home], '2026-09-24T12:00:00.000Z');
    expect(r2.depuis).toContain('NAV-30');
    expect(r3.depuis).toBe(r2.depuis);
    expect(r3.ligne).toBe(r2.ligne);
  });

  it('une spec ajoutée avant la borne n’est pas née ; une spec ajoutée après l’est', () => {
    // Remplace l'assertion « aucune commande `--diff-filter=A` non bornée » de
    // S12 (SKILL-118), qui a quitté le skill avec la commande.
    // ⚠️ Mutation : retirer la borne de la commande `git log` de render.mjs
    // (`HEAD` au lieu de `<borne>..HEAD`) → NAV-40 apparaît → rouge.
    const repo = depot(STATUTS, []);
    commiter(repo, { specs: ['NAV-40'], statuts: { ...STATUTS, 'NAV-40': 'maturing' } }, 'docs(NAV-13): ouvre NAV-40');
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home]);
    commiter(repo, { specs: ['NAV-41'], statuts: { ...STATUTS, 'NAV-40': 'maturing', 'NAV-41': 'maturing' } }, 'docs(NAV-13): ouvre NAV-41');
    const r = page(['--plan', plan, '--main', repo, '--home', home]);
    const ids = r.enAttente.map((t) => t.id);
    expect(ids).toContain('NAV-41');
    expect(ids).not.toContain('NAV-40');
  });

  it('ticket passé merged entre deux rendus → transition affichée', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home]);
    commiter(repo, { statuts: { ...STATUTS, 'PRECON-06': 'merged' } }, 'chore(backlog): merge');
    const r = page(['--plan', plan, '--main', repo, '--home', home]);
    expect(r.depuis).toContain('PRECON-06 → merged');
    expect(donneesPage(r.lien.startsWith('file:') ? fileURLToPath(r.lien) : r.lien).depuis).toContain('PRECON-06 → merged');
  });

  it('`--fait` reporté d’un rendu au suivant, `--pas-fait` le retire', () => {
    // ⚠️ Mutation : ne plus relire `faites` de la page précédente → rouge au rendu 2.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const r1 = page(['--plan', plan, '--main', repo, '--home', home, '--fait', 'V1-a']);
    expect(r1.voies.find((v) => v.id === 'V1-a').marqueur).toBe('✔');
    const r2 = page(['--plan', plan, '--main', repo, '--home', home]);
    expect(r2.voies.find((v) => v.id === 'V1-a').marqueur).toBe('✔');
    const r3 = page(['--plan', plan, '--main', repo, '--home', home, '--pas-fait', 'V1-a']);
    expect(r3.voies.find((v) => v.id === 'V1-a').marqueur).toBe('○');
  });

  it('`--conv`, `--conv-orpheline`, `--signaler`, `--ecarter` rendus sur la page', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home]);
    commiter(repo, { specs: ['NAV-30'], statuts: { ...STATUTS, 'NAV-30': 'maturing' } }, 'docs(NAV-13): ouvre NAV-30');
    commiter(repo, { specs: ['PRICE-40'], statuts: { ...STATUTS, 'NAV-30': 'maturing', 'PRICE-40': 'maturing' } }, 'docs: ouvre PRICE-40');
    const r = page([
      '--plan', plan, '--main', repo, '--home', home,
      '--conv', 'V1-c=Nav en cours',
      '--conv-orpheline', 'Escalades hors lot',
      '--signaler', 'PRICE-40',
      '--ecarter', 'NAV-30',
    ]);
    const d = donneesPage(fileURLToPath(r.lien));
    const v1c = d.voies.find((v) => v.id === 'V1-c');
    expect(v1c.conversations).toEqual(['Nav en cours']);
    expect(v1c.marqueur).toBe('▶');
    expect(d.conversationsOrphelines).toEqual(['Escalades hors lot']);
    expect(d.enAttente).toEqual([expect.objectContaining({ id: 'PRICE-40', rattachement: 'signalé' })]);
  });

  it('écart reporté : un ticket écarté ne revient pas au rendu suivant sans commit', () => {
    // Le scénario du finding 1 de la revue de SKILL-143 : sans report de
    // l'écart, `bornePour` réutilise la même borne quand HEAD n'a pas bougé,
    // `ticketsNes` retrouve les mêmes tickets nés, et l'écarté revient — en
    // attente s'il était rattaché, « à juger » sinon.
    // ⚠️ Mutation : `ecartes` absent des données de la page (ou `majEcartes`
    // qui ignore les précédents) → rouge au rendu 4.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home]);
    const avecNes = { ...STATUTS, 'NAV-30': 'maturing', 'PRICE-40': 'maturing' };
    commiter(repo, { specs: ['NAV-30', 'PRICE-40'], statuts: avecNes }, 'docs(NAV-13): ouvre NAV-30 et PRICE-40');
    commiter(repo, { specs: ['GROWTH-9'], statuts: { ...avecNes, 'GROWTH-9': 'maturing' } }, 'docs: autre');
    const r2 = page(['--plan', plan, '--main', repo, '--home', home]);
    expect(r2.aJuger.map((t) => t.id)).toEqual(['GROWTH-9']);
    expect(r2.enAttente.map((t) => t.id).sort()).toEqual(['NAV-30', 'PRICE-40']);

    const r3 = page(['--plan', plan, '--main', repo, '--home', home, '--ecarter', 'NAV-30', '--ecarter', 'GROWTH-9']);
    expect(r3.aJuger).toEqual([]);
    expect(r3.enAttente.map((t) => t.id)).toEqual(['PRICE-40']);

    const r4 = lancer(['page', '--plan', plan, '--main', repo, '--home', home], home);
    expect(r4.code, r4.stderr).toBe(0);
    expect(r4.stdout).not.toMatch(/^à juger : /m);
    const d4 = donneesPage(path.join(path.dirname(plan), 'menu-bandes-cast-rate.html'));
    expect(d4.enAttente.map((t) => t.id)).toEqual(['PRICE-40']);
    expect(d4.ecartes.slice().sort()).toEqual(['GROWTH-9', 'NAV-30']);

    // Un commit fait avancer la borne au-delà des commits des écartés : ils ne
    // peuvent plus revenir, et la page les oublie.
    commiter(repo, { statuts: { ...avecNes, 'GROWTH-9': 'maturing', 'PRECON-06': 'merged' } }, 'chore(backlog): merge');
    const r5 = page(['--plan', plan, '--main', repo, '--home', home]);
    expect(r5.aJuger).toEqual([]);
    expect(r5.enAttente.map((t) => t.id)).toEqual(['PRICE-40']);
    expect(donneesPage(fileURLToPath(r5.lien)).ecartes).toEqual([]);
  });

  it('`--signaler` sur un ticket écarté le fait entrer en attente, et il y reste', () => {
    // ⚠️ Mutation : `--signaler` qui ne lève pas l'écart reporté → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home]);
    commiter(repo, { specs: ['GROWTH-9'], statuts: { ...STATUTS, 'GROWTH-9': 'maturing' } }, 'docs: autre');
    page(['--plan', plan, '--main', repo, '--home', home, '--ecarter', 'GROWTH-9']);
    const r = page(['--plan', plan, '--main', repo, '--home', home, '--signaler', 'GROWTH-9']);
    expect(r.enAttente).toEqual([expect.objectContaining({ id: 'GROWTH-9', rattachement: 'signalé' })]);
    const suivant = page(['--plan', plan, '--main', repo, '--home', home]);
    expect(suivant.enAttente.map((t) => t.id)).toEqual(['GROWTH-9']);
    expect(suivant.aJuger).toEqual([]);
  });

  it('à juger : imprimé sur la sortie, absent de la page sans `--signaler`', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    lancer(['page', '--plan', plan, '--main', repo, '--home', home], home);
    commiter(repo, { specs: ['PRICE-40'], statuts: { ...STATUTS, 'PRICE-40': 'maturing' } }, 'docs: ouvre PRICE-40');
    const r = lancer(['page', '--plan', plan, '--main', repo, '--home', home], home);
    expect(r.code, r.stderr).toBe(0);
    const lignes = r.stdout.trimEnd().split('\n');
    expect(lignes[0]).toMatch(/^◆ SUIVI — /);
    expect(lignes[1]).toMatch(/file:\/\/\//);
    expect(lignes.filter((l) => /^à juger : /.test(l))).toEqual(['à juger : PRICE-40']);
    const d = donneesPage(path.join(path.dirname(plan), 'menu-bandes-cast-rate.html'));
    expect(JSON.stringify(d)).not.toContain('PRICE-40');
  });

  it('id inconnu → exit non nul, id nommé', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    for (const [drapeau, valeur] of [
      ['--conv', 'V9-z=x'],
      ['--fait', 'V9-z'],
      ['--pas-fait', 'V9-z'],
      ['--signaler', 'NOPE-99'],
      ['--ecarter', 'NOPE-99'],
    ]) {
      const r = lancer(['page', '--plan', plan, '--main', repo, '--home', home, drapeau, valeur], home);
      expect(r.code, `${drapeau} ${valeur}`).not.toBe(0);
      expect(r.stderr).toContain(valeur.split('=')[0]);
    }
  });

  it('`backlog.json` absent → rendu sans états', () => {
    const repo = depot(STATUTS);
    git(repo, ['rm', '-q', 'backlog.json']);
    git(repo, ['commit', '-q', '-m', 'retire le backlog']);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const r = page(['--plan', plan, '--main', repo, '--home', home]);
    expect(r.ligne).toMatch(/sans états/);
  });

  it('`--main` hors git → exit non nul', () => {
    const horsGit = tmpDir('suivi-horsgit-');
    const plan = poserPlan(horsGit);
    const r = lancer(['page', '--plan', plan, '--main', horsGit, '--home', tmpDir('suivi-home-')]);
    expect(r.code).not.toBe(0);
  });

  it('page portant un SHA inconnu → « premier point » et SHA mort dit', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    fs.writeFileSync(
      path.join(path.dirname(plan), 'menu-bandes-cast-rate.html'),
      '<header data-genere="2026-09-01T00:00:00Z" data-sha="deadbeef"></header>'
    );
    const r = page(['--plan', plan, '--main', repo, '--home', tmpDir('suivi-home-')]);
    expect(r.depuis).toMatch(/premier point/);
    expect(r.depuis).toMatch(/SHA mort/);
    expect(r.derives.join('\n')).toContain('deadbeef');
  });

  it('drapeau inconnu, drapeau valué sans valeur, positionnel superflu → exit non nul', () => {
    // ⚠️ Mutation : ignorer un drapeau inconnu dans parseArgs → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const base = ['page', '--plan', plan, '--main', repo, '--home', home];
    expect(lancer([...base, '--inconnu']).code).not.toBe(0);
    expect(lancer([...base, '--fait']).code).not.toBe(0);
    expect(lancer([...base, 'superflu']).code).not.toBe(0);
    expect(lancer(['page', '--main', repo, '--home', home]).code).not.toBe(0);
    expect(lancer(['inconnu', '--plan', plan]).code).not.toBe(0);
    expect(() => parseArgs(['page', '--plan'])).toThrow(/--plan/);
  });

  it('`.gitignore` à une étoile à côté du plan et dans le home ; dépôt propre après rendu', () => {
    // ⚠️ Mutation : ne plus poser le `.gitignore` du dossier du plan → rouge
    // (`git status --porcelain` montre `.claude/`).
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home]);
    expect(fs.readFileSync(path.join(path.dirname(plan), '.gitignore'), 'utf8').trim()).toBe('*');
    expect(fs.readFileSync(path.join(home, '.claude', 'suivi', '.gitignore'), 'utf8').trim()).toBe('*');
    expect(git(repo, ['status', '--porcelain'])).toBe('');
  });
});

describe('A14 — `main page` sur un brouillon', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('écrit `<slug>.draft.html`, lit `<slug>.html` sans le modifier, ne touche pas le registre', () => {
    // ⚠️ Mutation : écrire la page d'un brouillon sous `<slug>.html` → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home, '--fait', 'V1-a']);
    const definitive = path.join(path.dirname(plan), 'menu-bandes-cast-rate.html');
    const avant = fs.readFileSync(definitive);
    const registre = path.join(home, '.claude', 'suivi', 'registre');
    const registreAvant = fs.readdirSync(registre).map((f) => fs.readFileSync(path.join(registre, f), 'utf8'));
    const brouillon = path.join(path.dirname(plan), 'menu-bandes-cast-rate.draft.json');
    fs.copyFileSync(plan, brouillon);
    const r = page(['--plan', brouillon, '--main', repo, '--home', home], '2026-09-24T13:00:00.000Z');
    const pageBrouillon = path.join(path.dirname(plan), 'menu-bandes-cast-rate.draft.html');
    expect(fs.existsSync(pageBrouillon)).toBe(true);
    expect(fileURLToPath(r.lien)).toBe(pageBrouillon);
    expect(fs.readFileSync(definitive).equals(avant)).toBe(true);
    expect(fs.readdirSync(registre).map((f) => fs.readFileSync(path.join(registre, f), 'utf8'))).toEqual(registreAvant);
    const d = donneesPage(pageBrouillon);
    expect(d.brouillon).toBe(true);
    // La page précédente a bien été lue : la voie déclarée faite l'est toujours.
    expect(d.voies.find((v) => v.id === 'V1-a').marqueur).toBe('✔');
  });
});

describe('A15 — `main brouillon`', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('copie conforme, `replan` inchangé sans `--replan-date`', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const r = lancer(['brouillon', '--plan', plan]);
    expect(r.code, r.stderr).toBe(0);
    const brouillon = plan.replace(/\.json$/, '.draft.json');
    expect(fs.readFileSync(brouillon).equals(fs.readFileSync(plan))).toBe(true);
  });

  it('`replan` posé avec `--replan-date`', () => {
    // ⚠️ Mutation : poser `replan` d'office → rouge au cas précédent.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const r = lancer(['brouillon', '--plan', plan, '--replan-date', '2026-09-24']);
    expect(r.code, r.stderr).toBe(0);
    expect(JSON.parse(fs.readFileSync(plan.replace(/\.json$/, '.draft.json'), 'utf8')).replan).toBe('2026-09-24');
    expect(lancer(['brouillon', '--plan', plan.replace(/\.json$/, '.x.json'), '--replan-date', '24/09']).code).not.toBe(0);
  });

  it('refus si le brouillon existe, le message nomme `abandonner`', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    expect(lancer(['brouillon', '--plan', plan]).code).toBe(0);
    const r = lancer(['brouillon', '--plan', plan]);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toMatch(/abandonner/);
  });

  it('refus sur un `.draft.json`', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    lancer(['brouillon', '--plan', plan]);
    expect(lancer(['brouillon', '--plan', plan.replace(/\.json$/, '.draft.json')]).code).not.toBe(0);
  });

  it('A15 amendé (SKILL-155) : la sortie porte une ligne `empreinte <hex>` égale à celle du brouillon écrit', () => {
    // ⚠️ Mutation : ne plus imprimer la ligne d'empreinte → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const r = lancer(['brouillon', '--plan', plan]);
    expect(r.code, r.stderr).toBe(0);
    const brouillon = plan.replace(/\.json$/, '.draft.json');
    const lignes = r.stdout.trimEnd().split('\n');
    expect(lignes[0]).toBe(brouillon);
    expect(lignes[1]).toBe(`empreinte ${empreinte(fs.readFileSync(brouillon))}`);
  });
});

describe('A16 — `main promouvoir`', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  function planAvecVoieRetiree() {
    const p = planType();
    p.vagues[0].voies.push({ id: 'V1-z', titre: 'vouée à disparaître', etapes: ['x'] });
    return p;
  }

  it('renomme, supprime le brouillon et sa page, rend la page définitive avec les drapeaux, met le registre à jour', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo, planAvecVoieRetiree());
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home, '--fait', 'V1-a', '--fait', 'V1-z']);
    const brouillon = plan.replace(/\.json$/, '.draft.json');
    const nouveau = planType();
    nouveau.alertes = ['nouvelle alerte'];
    fs.writeFileSync(brouillon, JSON.stringify(nouveau, null, 2) + '\n');
    const contenuBrouillon = fs.readFileSync(brouillon);
    page(['--plan', brouillon, '--main', repo, '--home', home]);
    const pageBrouillon = brouillon.replace(/\.json$/, '.html');
    expect(fs.existsSync(pageBrouillon)).toBe(true);

    const r = lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home, '--conv', 'V1-c=Nav'], home, '2026-09-24T14:00:00.000Z');
    expect(r.code, r.stderr).toBe(0);
    expect(fs.readFileSync(plan).equals(contenuBrouillon)).toBe(true);
    expect(fs.existsSync(brouillon)).toBe(false);
    expect(fs.existsSync(pageBrouillon)).toBe(false);
    const d = donneesPage(plan.replace(/\.json$/, '.html'));
    expect(d.voies.find((v) => v.id === 'V1-c').conversations).toEqual(['Nav']);
    // ⚠️ Mutation : garder les `faites` d'un id disparu → rouge.
    expect(d.faites).toEqual(['V1-a']);
    // Scopé à la ligne « voies faites gardées » depuis SKILL-163 : la sortie de
    // `promouvoir` porte désormais aussi les lignes `modifié : …`, dont
    // « V1-z : retirée » — la voie disparue y est nommée, légitimement.
    const gardees = r.stdout.split('\n').filter((l) => l.startsWith('voies faites gardées : '));
    expect(gardees.length, r.stdout).toBe(1);
    expect(gardees[0]).toMatch(/V1-a/);
    expect(gardees[0]).not.toMatch(/V1-z/);
    const registre = path.join(home, '.claude', 'suivi', 'registre');
    const entrees = fs.readdirSync(registre).filter((f) => f.endsWith('.json'));
    expect(entrees.length).toBe(1);
    expect(JSON.parse(fs.readFileSync(path.join(registre, entrees[0]), 'utf8')).horodatage).toBe('2026-09-24T14:00:00.000Z');
  });

  it('un drapeau invalide n’a aucun effet : brouillon et plan intacts', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const avant = fs.readFileSync(plan);
    const brouillon = plan.replace(/\.json$/, '.draft.json');
    fs.copyFileSync(plan, brouillon);
    const r = lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home, '--fait', 'V9-z']);
    expect(r.code).not.toBe(0);
    expect(fs.existsSync(brouillon)).toBe(true);
    expect(fs.readFileSync(plan).equals(avant)).toBe(true);
  });

  it('refus sur un fichier non `.draft.json`', () => {
    // ⚠️ Mutation : retirer la garde de suffixe → `promouvoir` sur `<slug>.json`
    // → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const r = lancer(['promouvoir', '--plan', plan, '--main', repo, '--home', tmpDir('suivi-home-')]);
    expect(r.code).not.toBe(0);
    expect(fs.existsSync(plan)).toBe(true);
  });
});

describe('A17 — `main abandonner`', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('supprime les deux fichiers de brouillon et rien d’autre', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home]);
    const brouillon = plan.replace(/\.json$/, '.draft.json');
    fs.copyFileSync(plan, brouillon);
    page(['--plan', brouillon, '--main', repo, '--home', home]);
    const dir = path.dirname(plan);
    const avant = fs.readdirSync(dir).sort();
    const r = lancer(['abandonner', '--plan', brouillon]);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.readdirSync(dir).sort()).toEqual(
      avant.filter((f) => f !== 'menu-bandes-cast-rate.draft.json' && f !== 'menu-bandes-cast-rate.draft.html')
    );
    expect(fs.existsSync(plan)).toBe(true);
  });

  it('refus sur `<slug>.json`', () => {
    // ⚠️ Mutation : retirer la garde de suffixe → le plan figé est supprimé → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    expect(lancer(['abandonner', '--plan', plan]).code).not.toBe(0);
    expect(fs.existsSync(plan)).toBe(true);
  });
});

describe('A18 — index global des plans', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('deux plans rendus → `index.html` porte deux lignes', () => {
    const home = tmpDir('suivi-home-');
    const repoA = depot(STATUTS);
    const repoB = depot(STATUTS);
    const planA = poserPlan(repoA);
    const p = planType();
    p.sujet = 'autre sujet';
    const planB = poserPlan(repoB, p, 'autre-sujet');
    page(['--plan', planA, '--main', repoA, '--home', home]);
    page(['--plan', planB, '--main', repoB, '--home', home]);
    const d = lireDonnees(fs.readFileSync(path.join(home, '.claude', 'suivi', 'index.html'), 'utf8'));
    expect(d.plans.map((e) => e.sujet).sort()).toEqual(['autre sujet', 'menu + bandes cast-rate']);
  });

  it('deux écritures d’entrée entrelacées (deux processus) → aucune entrée perdue', async () => {
    // ⚠️ Mutation : un registre en UN fichier partagé, relu-réécrit → une
    // entrée perdue dans la course → rouge (intermittent par nature ; le
    // modèle « un fichier par plan » le rend impossible par construction).
    const home = tmpDir('suivi-home-');
    const cibles = [0, 1, 2].map((i) => {
      const repo = depot(STATUTS);
      const p = planType();
      p.sujet = `sujet ${i}`;
      return { repo, plan: poserPlan(repo, p, `sujet-${i}`) };
    });
    const lancerProcessus = ({ repo, plan }) =>
      new Promise((resolve) => {
        const enfant = spawn(process.execPath, [RENDER, 'page', '--plan', plan, '--main', repo, '--home', home], { stdio: 'ignore' });
        enfant.on('close', resolve);
      });
    const codes = await Promise.all([...cibles, ...cibles].map(lancerProcessus));
    expect(codes.every((c) => c === 0)).toBe(true);
    const registre = path.join(home, '.claude', 'suivi', 'registre');
    expect(fs.readdirSync(registre).filter((f) => f.endsWith('.json')).length).toBe(3);
  }, 60000);
});

// ---------------------------------------------------------------------------
// A19 — gabarits
// ---------------------------------------------------------------------------

describe('A19 — gabarits fixes : compteur d’âge et ressources', () => {
  // Les trois assertions de S13 (SKILL-118), DÉPLACÉES ici avec le squelette
  // (qui a quitté le skill pour son domicile unique) et étendues à l'index.
  for (const [nom, chemin] of [
    ['tools/suivi/page.html', GABARIT_PAGE],
    ['tools/suivi/index.html', GABARIT_INDEX],
  ]) {
    describe(nom, () => {
      const existe = fs.existsSync(chemin);
      const html = existe ? fs.readFileSync(chemin, 'utf8') : '';

      it('existe et porte le bloc de données et l’en-tête injectables', () => {
        expect(existe, `${nom} absent`).toBe(true);
        expect(html).toContain('<script type="application/json" id="donnees-suivi"></script>');
        expect(html).toMatch(/<header[^>]*data-genere=""[^>]*data-sha=""/);
      });

      it('le compteur écrit dans un élément dédié, jamais sur un conteneur d’en-tête ou de ligne', () => {
        // ⚠️ Mutation : remettre `entete.textContent = …` → rouge.
        expect(html).toMatch(/id="age"/);
        expect(html.match(/\b(?:entete|header|ligne|row)\.textContent\s*=/g) || []).toEqual([]);
        expect(html.match(/querySelector\(['"]header['"]\)\.textContent\s*=/g) || []).toEqual([]);
      });

      it('le compteur s’affiche immédiatement, pas au bout d’une seconde', () => {
        // ⚠️ Mutation : retirer l'appel direct avant `setInterval` → rouge.
        const appel = html.indexOf('rafraichirAge();');
        const intervalle = html.indexOf('setInterval(');
        expect(appel).toBeGreaterThan(-1);
        expect(intervalle).toBeGreaterThan(-1);
        expect(appel).toBeLessThan(intervalle);
      });

      it('aucune ressource externe', () => {
        expect(html.match(/(?:src|href)\s*=\s*["']?https?:/gi) || []).toEqual([]);
        expect(html.match(/@import|url\(\s*["']?https?:/gi) || []).toEqual([]);
      });
    });
  }
});

// ---------------------------------------------------------------------------
// A19 bis — le § Gabarit du rendu du skill décrit ce que page.html rend
// ---------------------------------------------------------------------------

describe('A19 bis — le § Gabarit du rendu de commands/suivi.md décrit ce que page.html rend', () => {
  // Finding 3 de la revue de SKILL-143 : le § présentait comme rendu par le
  // gabarit fixe des éléments que ni le gabarit ni les données ne portent
  // (annotation « le goulot », « libre », âge d'une conversation, dates en FAIT,
  // « ← TOI, hors-ligne », sous-titre « fichiers disjoints ») — la
  // documentation du rendu mentait depuis que l'agent ne rédige plus la page.
  // Ce groupe tient les deux côtés ensemble : ce que la page compose doit
  // figurer au bloc, et le bloc ne montre rien que la page ne compose pas.
  const skill = fs.readFileSync(path.join(REPO_ROOT, 'commands', 'suivi.md'), 'utf8').replace(/\r\n/g, '\n');
  const debut = skill.search(/^## Gabarit du rendu\b/m);
  const bloc = debut < 0 ? '' : (skill.slice(debut).match(/```\n([\s\S]*?)\n```/) || [])[1] || '';
  const lignes = bloc.split('\n');
  const html = fs.readFileSync(GABARIT_PAGE, 'utf8');

  it('le § porte un bloc de rendu', () => {
    expect(bloc, '§ Gabarit du rendu sans bloc ``` dans commands/suivi.md').not.toBe('');
  });

  // Réécrit par SKILL-163 : les sections MAINTENANT / PUIS / FAIT ont quitté la
  // page (D3 de specs/skill-163.md). Les titres restent composés par UNE
  // fonction du gabarit, `titreSection('<libellé>', …)`, d'où ils sont
  // TOUJOURS extraits — jamais listés ici en dur — et la garde tient les deux
  // sens : un titre de la page absent du bloc, ou un titre du bloc que la page
  // ne compose pas, rougit.
  const titres = [...html.matchAll(/titreSection\('([^']+)'/g)].map((x) => x[1]);

  /** Titre de section du bloc : ligne en colonne 0, tête (avant 2 espaces) toute en capitales. */
  function titresDuBloc() {
    return lignes
      .filter((l) => /^\S/.test(l))
      .map((l) => l.split(/\s{2,}/)[0])
      .filter((tete) => /\p{Lu}/u.test(tete) && tete === tete.toUpperCase());
  }

  it('chaque titre de section que la page compose figure au bloc', () => {
    // ⚠️ Mutation : retirer la section ALERTES du bloc → rouge.
    expect(titres.length, 'aucun `titreSection(…)` dans page.html — ce test ne vérifierait rien').toBeGreaterThan(5);
    for (const t of titres) {
      expect(titresDuBloc(), `section « ${t} » absente du bloc`).toContain(t.toUpperCase());
    }
    expect(html).toContain('index des plans');
    expect(bloc).toContain('index des plans');
  });

  it('chaque titre de section du bloc est composé par la page', () => {
    // ⚠️ Mutation : rétablir une section « MAINTENANT   2 voies libres » dans le
    // bloc → rouge (la page ne compose plus ce titre).
    const composes = new Set(titres.map((t) => t.toUpperCase()));
    const duBloc = titresDuBloc();
    expect(duBloc.length, 'aucun titre de section dans le bloc').toBeGreaterThan(5);
    for (const t of duBloc) {
      expect(composes.has(t), `le bloc montre la section « ${t} », que page.html ne compose pas`).toBe(true);
    }
  });

  it('la ligne différentielle a la forme que ligneDepuis produit', () => {
    // ⚠️ Mutation : rétablir « depuis le dernier point : … · A et B ouverts »
    // (sans borne, « et » au lieu de la virgule) → rouge.
    expect(lignes).toContain(
      ligneDepuis({ borne: '9b1e0c42', transitions: [{ id: 'PARTNER-12', apres: 'merged' }], ouverts: ['ANALYTICS-13', 'PRICE-16'] })
    );
  });

  it('le sous-titre de À LANCER est le compte des voies libres, une session par voie', () => {
    // Remplace « le sous-titre de MAINTENANT… » (section disparue, SKILL-163).
    // ⚠️ Mutation : rétablir « À LANCER   2 commandes » dans le bloc → rouge.
    const l = lignes.find((x) => x.startsWith('À LANCER'));
    expect(l, 'pas de section À LANCER dans le bloc').toBeDefined();
    expect(l).toMatch(/^À LANCER\s+(?:aucune voie libre|1 voie libre|\d+ voies libres) · une session par voie$/);
    expect(html).toContain("' · une session par voie'");
  });

  it('les notes et raisons que le bloc montre sont celles que la page compose', () => {
    // Remplace « une rangée de voie finit sur son marqueur » (SKILL-163).
    // ⚠️ Mutation : écrire « PRECON-06 bloqué » comme raison dans le bloc → rouge.
    expect(bloc).toContain('← TOI, geste humain');
    expect(html).toContain("'← TOI, geste humain'");
    expect(bloc).toMatch(/conv « [^»]+ »/);
    expect(html).toContain("'conv « '");
    // Une raison de commande grisée a la forme que `deriverEtat` produit.
    const raisons = lignes.map((l) => l.trim()).filter((l) => / en cours — la suite attend$|^attend \S/.test(l));
    expect(raisons.length, 'le bloc ne montre aucune raison de commande grisée').toBeGreaterThan(0);
    // La commande d'annulation est celle du skill, recopiable.
    expect(bloc).toContain('/suivi --annuler');
  });
});

// ---------------------------------------------------------------------------
// A20 à A26 — SKILL-155 : le contenu du brouillon passe par une copie de
// travail hors dépôt (`extraire` / `deposer`), avec empreinte.
// ---------------------------------------------------------------------------

describe('A20 (SKILL-155) — empreinte : 12 hex du SHA-256 des octets', () => {
  // ⚠️ Mutation : tronquer à 8 caractères au lieu de 12 → rouge.
  it('rend 12 caractères hexadécimaux', () => {
    expect(empreinte(Buffer.from('x'))).toMatch(/^[0-9a-f]{12}$/);
  });

  it('deux contenus identiques → même empreinte', () => {
    expect(empreinte(Buffer.from('même contenu'))).toBe(empreinte(Buffer.from('même contenu')));
  });

  it('un octet de différence → une autre empreinte', () => {
    // ⚠️ Mutation : hasher une valeur constante au lieu des octets reçus → rouge.
    expect(empreinte(Buffer.from('a'))).not.toBe(empreinte(Buffer.from('b')));
  });
});

describe('A21 (SKILL-155) — `main extraire`', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('copie octet pour octet, imprime le chemin et l’empreinte du brouillon', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const brouillon = plan.replace(/\.json$/, '.draft.json');
    fs.copyFileSync(plan, brouillon);
    const copie = path.join(tmpDir('suivi-copie-'), 'copie.json');
    const r = lancer(['extraire', '--plan', brouillon, '--vers', copie]);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.readFileSync(copie).equals(fs.readFileSync(brouillon))).toBe(true);
    const lignes = r.stdout.trimEnd().split('\n');
    expect(lignes[0]).toBe(copie);
    expect(lignes[1]).toBe(`empreinte ${empreinte(fs.readFileSync(brouillon))}`);
  });

  it('crée le dossier de `--vers` s’il manque', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const brouillon = plan.replace(/\.json$/, '.draft.json');
    fs.copyFileSync(plan, brouillon);
    const dir = tmpDir('suivi-copie-');
    const copie = path.join(dir, 'sous-dossier', 'copie.json');
    const r = lancer(['extraire', '--plan', brouillon, '--vers', copie]);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.existsSync(copie)).toBe(true);
  });

  it('un `--vers` existant est écrasé (copie dérivée)', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const brouillon = plan.replace(/\.json$/, '.draft.json');
    fs.copyFileSync(plan, brouillon);
    const copie = path.join(tmpDir('suivi-copie-'), 'copie.json');
    fs.writeFileSync(copie, 'ancien contenu');
    const r = lancer(['extraire', '--plan', brouillon, '--vers', copie]);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.readFileSync(copie).equals(fs.readFileSync(brouillon))).toBe(true);
  });

  it('refus : `--plan` non `.draft.json`', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const r = lancer(['extraire', '--plan', plan, '--vers', path.join(tmpDir('suivi-copie-'), 'x.json')]);
    expect(r.code).not.toBe(0);
  });

  it('refus : brouillon absent (le chemin est nommé)', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const brouillon = plan.replace(/\.json$/, '.draft.json');
    const r = lancer(['extraire', '--plan', brouillon, '--vers', path.join(tmpDir('suivi-copie-'), 'x.json')]);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toContain(brouillon);
  });

  it('refus : `--vers` sans `.json`', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const brouillon = plan.replace(/\.json$/, '.draft.json');
    fs.copyFileSync(plan, brouillon);
    const r = lancer(['extraire', '--plan', brouillon, '--vers', path.join(tmpDir('suivi-copie-'), 'x.txt')]);
    expect(r.code).not.toBe(0);
  });

  it('refus : `--vers` dans le dossier du brouillon', () => {
    // ⚠️ Mutation : retirer la garde commune → rouge (l'Étape 1 du skill
    // compterait la copie comme un second plan).
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const brouillon = plan.replace(/\.json$/, '.draft.json');
    fs.copyFileSync(plan, brouillon);
    const r = lancer(['extraire', '--plan', brouillon, '--vers', path.join(path.dirname(brouillon), 'copie.json')]);
    expect(r.code).not.toBe(0);
  });

  it('refus : `--vers` dans le dossier du brouillon, casse différente sous win32 (plateforme injectée)', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const brouillon = plan.replace(/\.json$/, '.draft.json');
    fs.copyFileSync(plan, brouillon);
    const dirMaj = path.dirname(brouillon).toUpperCase();
    const out = [];
    const err = [];
    const code = main(['extraire', '--plan', brouillon, '--vers', path.join(dirMaj, 'copie.json')], {
      home: tmpDir('suivi-home-'),
      now: () => new Date(NOW),
      platform: 'win32',
      stdout: (s) => out.push(s),
      stderr: (s) => err.push(s),
    });
    expect(code).not.toBe(0);
  });
});

describe('A22 (SKILL-155) — `main deposer` — création', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  function copieDe(plan, contenu) {
    const dir = tmpDir('suivi-copie-');
    const copie = path.join(dir, 'copie.draft.json');
    fs.writeFileSync(copie, contenu !== undefined ? contenu : fs.readFileSync(plan));
    return copie;
  }

  it('brouillon absent → écrit, octets identiques à --depuis, .gitignore garanti, sortie chemin + empreinte', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const copie = copieDe(plan);
    const cibleBrouillon = plan.replace(/\.json$/, '.draft.json');
    const r = lancer(['deposer', '--depuis', copie, '--plan', cibleBrouillon]);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.readFileSync(cibleBrouillon).equals(fs.readFileSync(copie))).toBe(true);
    expect(fs.readFileSync(path.join(path.dirname(cibleBrouillon), '.gitignore'), 'utf8').trim()).toBe('*');
    const lignes = r.stdout.trimEnd().split('\n');
    expect(lignes[0]).toBe(cibleBrouillon);
    expect(lignes[1]).toBe(`empreinte ${empreinte(fs.readFileSync(copie))}`);
  });

  it('brouillon présent sans --empreinte → refus, brouillon intact, message nommant extraire et abandonner', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const cibleBrouillon = plan.replace(/\.json$/, '.draft.json');
    fs.copyFileSync(plan, cibleBrouillon);
    const avant = fs.readFileSync(cibleBrouillon);
    const copie = copieDe(plan);
    const r = lancer(['deposer', '--depuis', copie, '--plan', cibleBrouillon]);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toMatch(/extraire/);
    expect(r.stderr).toMatch(/abandonner/);
    expect(fs.readFileSync(cibleBrouillon).equals(avant)).toBe(true);
  });

  it('création concurrente simulée (brouillon posé entre validation et écriture) → refus, contenu de l’autre intact', () => {
    // ⚠️ Mutation : check-then-write au lieu de `{ flag: 'wx' }` → rouge
    // (écrase silencieusement au lieu de refuser).
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const copie = copieDe(plan);
    const cibleBrouillon = plan.replace(/\.json$/, '.draft.json');
    const concurrent = Buffer.from(`${JSON.stringify({ ...planType(), sujet: 'concurrent' }, null, 2)}\n`);
    const fsEspion = new Proxy(fs, {
      get(cible, prop, receveur) {
        if (prop === 'writeFileSync') {
          return (chemin, contenuEcrit, options) => {
            if (chemin === cibleBrouillon && options && options.flag === 'wx') {
              fs.writeFileSync(cibleBrouillon, concurrent);
            }
            return Reflect.apply(target_writeFileSync, cible, [chemin, contenuEcrit, options]);
          };
        }
        return Reflect.get(cible, prop, receveur);
      },
    });
    const target_writeFileSync = fs.writeFileSync;
    const out = [];
    const err = [];
    const code = main(['deposer', '--depuis', copie, '--plan', cibleBrouillon], {
      fs: fsEspion,
      home: tmpDir('suivi-home-'),
      now: () => new Date(NOW),
      stdout: (s) => out.push(s),
      stderr: (s) => err.push(s),
    });
    expect(code).not.toBe(0);
    expect(fs.readFileSync(cibleBrouillon).equals(concurrent)).toBe(true);
  });

  it('--depuis invalide (JSON cassé) → refus, aucun fichier écrit', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const copie = copieDe(plan, '{ pas du json');
    const cibleBrouillon = plan.replace(/\.json$/, '.draft.json');
    const r = lancer(['deposer', '--depuis', copie, '--plan', cibleBrouillon]);
    expect(r.code).not.toBe(0);
    expect(fs.existsSync(cibleBrouillon)).toBe(false);
  });

  it('--depuis invalide (sujet absent) → refus, aucun fichier écrit', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const p = planType();
    delete p.sujet;
    const copie = copieDe(plan, JSON.stringify(p));
    const cibleBrouillon = plan.replace(/\.json$/, '.draft.json');
    const r = lancer(['deposer', '--depuis', copie, '--plan', cibleBrouillon]);
    expect(r.code).not.toBe(0);
    expect(fs.existsSync(cibleBrouillon)).toBe(false);
  });

  it('clé inconnue → avertissement stderr, écrit quand même', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const p = planType();
    p.note = 'une note libre';
    const copie = copieDe(plan, JSON.stringify(p));
    const cibleBrouillon = plan.replace(/\.json$/, '.draft.json');
    const r = lancer(['deposer', '--depuis', copie, '--plan', cibleBrouillon]);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stderr).toMatch(/note/);
    expect(fs.existsSync(cibleBrouillon)).toBe(true);
  });

  it('--plan sans `.draft.json` → refus', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const copie = copieDe(plan);
    const r = lancer(['deposer', '--depuis', copie, '--plan', plan]);
    expect(r.code).not.toBe(0);
  });

  it('--depuis égal à --plan, dans le dossier du brouillon, ou absent du disque → refus', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const cibleBrouillon = plan.replace(/\.json$/, '.draft.json');
    expect(lancer(['deposer', '--depuis', cibleBrouillon, '--plan', cibleBrouillon]).code).not.toBe(0);
    const copieDansDossier = path.join(path.dirname(cibleBrouillon), 'copie-locale.json');
    fs.copyFileSync(plan, copieDansDossier);
    expect(lancer(['deposer', '--depuis', copieDansDossier, '--plan', cibleBrouillon]).code).not.toBe(0);
    const absent = path.join(tmpDir('suivi-copie-'), 'absent.json');
    expect(lancer(['deposer', '--depuis', absent, '--plan', cibleBrouillon]).code).not.toBe(0);
  });

  it('aucun `.tmp` résiduel dans le dossier après chaque refus', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const cibleBrouillon = plan.replace(/\.json$/, '.draft.json');
    fs.copyFileSync(plan, cibleBrouillon);
    const copie = copieDe(plan);
    lancer(['deposer', '--depuis', copie, '--plan', cibleBrouillon]); // refus : présent sans --empreinte
    lancer(['deposer', '--depuis', copie, '--plan', cibleBrouillon, '--empreinte', '0'.repeat(12)]); // refus : périmée
    const residus = fs.readdirSync(path.dirname(plan)).filter((f) => f.endsWith('.tmp'));
    expect(residus).toEqual([]);
  });
});

describe('A23 (SKILL-155) — `main deposer` — remplacement', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('--empreinte juste → remplacé, nouvelle empreinte imprimée', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const cibleBrouillon = plan.replace(/\.json$/, '.draft.json');
    fs.copyFileSync(plan, cibleBrouillon);
    const empActuelle = empreinte(fs.readFileSync(cibleBrouillon));
    const p = planType();
    p.alertes = ['neuf'];
    const dir = tmpDir('suivi-copie-');
    const copie = path.join(dir, 'copie.draft.json');
    fs.writeFileSync(copie, `${JSON.stringify(p, null, 2)}\n`);
    const r = lancer(['deposer', '--depuis', copie, '--plan', cibleBrouillon, '--empreinte', empActuelle]);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.readFileSync(cibleBrouillon).equals(fs.readFileSync(copie))).toBe(true);
    const ligneEmpreinte = r.stdout.trimEnd().split('\n')[1];
    expect(ligneEmpreinte).toBe(`empreinte ${empreinte(fs.readFileSync(copie))}`);
    expect(ligneEmpreinte).not.toBe(`empreinte ${empActuelle}`);
  });

  it('--empreinte périmée → refus, brouillon intact, les deux empreintes nommées', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const cibleBrouillon = plan.replace(/\.json$/, '.draft.json');
    fs.copyFileSync(plan, cibleBrouillon);
    const avant = fs.readFileSync(cibleBrouillon);
    const empActuelle = empreinte(avant);
    const dir = tmpDir('suivi-copie-');
    const copie = path.join(dir, 'copie.draft.json');
    fs.copyFileSync(plan, copie);
    const perimee = '0'.repeat(12);
    const r = lancer(['deposer', '--depuis', copie, '--plan', cibleBrouillon, '--empreinte', perimee]);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toContain(empActuelle);
    expect(r.stderr).toContain(perimee);
    expect(fs.readFileSync(cibleBrouillon).equals(avant)).toBe(true);
  });

  it('brouillon absent avec --empreinte → refus', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const cibleBrouillon = plan.replace(/\.json$/, '.draft.json');
    const dir = tmpDir('suivi-copie-');
    const copie = path.join(dir, 'copie.draft.json');
    fs.copyFileSync(plan, copie);
    const r = lancer(['deposer', '--depuis', copie, '--plan', cibleBrouillon, '--empreinte', '0'.repeat(12)]);
    expect(r.code).not.toBe(0);
  });
});

describe('A24 (SKILL-155) — `main promouvoir --empreinte`', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('juste → promotion comme aujourd’hui', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const brouillon = plan.replace(/\.json$/, '.draft.json');
    fs.copyFileSync(plan, brouillon);
    const emp = empreinte(fs.readFileSync(brouillon));
    const r = lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home, '--empreinte', emp]);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.existsSync(plan)).toBe(true);
    expect(fs.existsSync(brouillon)).toBe(false);
  });

  it('périmée → refus, brouillon et plan intacts, aucune page écrite', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const brouillon = plan.replace(/\.json$/, '.draft.json');
    fs.copyFileSync(plan, brouillon);
    const avantBrouillon = fs.readFileSync(brouillon);
    const avantPlan = fs.readFileSync(plan);
    const pageDefinitive = plan.replace(/\.json$/, '.html');
    const r = lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home, '--empreinte', '0'.repeat(12)]);
    expect(r.code).not.toBe(0);
    expect(fs.readFileSync(brouillon).equals(avantBrouillon)).toBe(true);
    expect(fs.readFileSync(plan).equals(avantPlan)).toBe(true);
    expect(fs.existsSync(pageDefinitive)).toBe(false);
  });

  it('sans le drapeau → comportement d’A16 inchangé', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const brouillon = plan.replace(/\.json$/, '.draft.json');
    fs.copyFileSync(plan, brouillon);
    const r = lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home]);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.existsSync(plan)).toBe(true);
  });
});

describe('A25 (SKILL-155) — parcours complet : brouillon → extraire → modification → deposer --empreinte → page → promouvoir --empreinte', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('le plan final porte la modification ; la copie de travail existe encore, inchangée', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    expect(lancer(['brouillon', '--plan', plan]).code).toBe(0);
    const brouillon = plan.replace(/\.json$/, '.draft.json');
    const copie = path.join(tmpDir('suivi-copie-'), 'copie.draft.json');
    const rExtraire = lancer(['extraire', '--plan', brouillon, '--vers', copie]);
    expect(rExtraire.code, rExtraire.stderr).toBe(0);
    const e0 = rExtraire.stdout.trimEnd().split('\n')[1].replace('empreinte ', '');
    const p = JSON.parse(fs.readFileSync(copie, 'utf8'));
    p.alertes = ['modifié'];
    fs.writeFileSync(copie, `${JSON.stringify(p, null, 2)}\n`);
    const contenuCopie = fs.readFileSync(copie);
    const rDeposer = lancer(['deposer', '--depuis', copie, '--plan', brouillon, '--empreinte', e0]);
    expect(rDeposer.code, rDeposer.stderr).toBe(0);
    page(['--plan', brouillon, '--main', repo, '--home', home]);
    const e1 = empreinte(fs.readFileSync(brouillon));
    const rPromouvoir = lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home, '--empreinte', e1]);
    expect(rPromouvoir.code, rPromouvoir.stderr).toBe(0);
    expect(JSON.parse(fs.readFileSync(plan, 'utf8')).alertes).toEqual(['modifié']);
    expect(fs.readFileSync(copie).equals(contenuCopie)).toBe(true);
  });
});

describe('A26 (SKILL-155) — parseArgs : `extraire`, `deposer`, `--empreinte`', () => {
  it('verbe inconnu nomme les dix verbes (dérivé de `Object.keys(VERBES)`) — `annuler` depuis SKILL-163, `fermer` depuis SKILL-165, `possibilites` et `verdict` depuis SKILL-169', () => {
    let message = '';
    try {
      parseArgs(['inconnu']);
    } catch (err) {
      message = err.message;
    }
    for (const v of ['page', 'promouvoir', 'brouillon', 'abandonner', 'extraire', 'deposer', 'annuler', 'fermer']) {
      expect(message, message).toMatch(new RegExp(v));
    }
  });

  it('extraire : drapeau inconnu, valeur manquante, requis manquants', () => {
    expect(() => parseArgs(['extraire', '--plan', 'x.draft.json'])).toThrow(/--vers/);
    expect(() => parseArgs(['extraire', '--vers', 'x.json'])).toThrow(/--plan/);
    expect(() => parseArgs(['extraire', '--plan', 'x.draft.json', '--vers'])).toThrow(/--vers/);
    expect(() => parseArgs(['extraire', '--plan', 'x.draft.json', '--vers', 'y.json', '--inconnu'])).toThrow(/inconnu/);
  });

  it('deposer : drapeau inconnu, valeur manquante, requis manquants', () => {
    expect(() => parseArgs(['deposer', '--plan', 'x.draft.json'])).toThrow(/--depuis/);
    expect(() => parseArgs(['deposer', '--depuis', 'y.json'])).toThrow(/--plan/);
    expect(() => parseArgs(['deposer', '--depuis', 'y.json', '--plan'])).toThrow(/--plan/);
    expect(() => parseArgs(['deposer', '--depuis', 'y.json', '--plan', 'x.draft.json', '--inconnu'])).toThrow(/inconnu/);
  });

  it('--empreinte mal formée sur `deposer` et `promouvoir` → refus', () => {
    expect(() => parseArgs(['deposer', '--depuis', 'y.json', '--plan', 'x.draft.json', '--empreinte', 'xyz'])).toThrow(
      /--empreinte/
    );
    expect(() => parseArgs(['promouvoir', '--plan', 'x.draft.json', '--main', 'm', '--empreinte', 'trop-court'])).toThrow(
      /--empreinte/
    );
  });
});

// ---------------------------------------------------------------------------
// A27 à A34 — SKILL-163 (specs/skill-163.md, § Tests) : commande copiable par
// voie (D2), page par vagues (D3), alertes rattachées par donnée (D4), plan
// écrit sans « ok » et annulable (D1).
// ---------------------------------------------------------------------------

/** Backlog `{ tickets }` avec titres : `{ id: [status, title?] }`. */
function backlogTitre(entrees) {
  return {
    tickets: Object.entries(entrees).map(([id, [status, title]]) => (title === undefined ? { id, status } : { id, status, title })),
  };
}

/** La date LOCALE (AAAA-MM-JJ) d'un instant ISO — celle que `promouvoir` pose. */
function dateLocale(iso) {
  const d = new Date(iso);
  const deux = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
}

/** Plan qui exerce toutes les branches de D2. */
function planCommandes() {
  return {
    sujet: 'commandes',
    vagues: [
      {
        id: 'V1',
        titre: 'libre',
        apres: [],
        voies: [
          { id: 'V1-a', titre: 'deux todo', tickets: ['A-1', 'A-2'] },
          { id: 'V1-b', titre: 'livré puis reste', tickets: ['B-1', 'B-2', 'B-3'] },
          { id: 'V1-c', titre: 'wip puis todo', tickets: ['C-1', 'C-2'] },
          { id: 'V1-d', titre: 'conversation', tickets: ['D-1'] },
          { id: 'V1-e', titre: 'wont et parked', tickets: ['E-1', 'E-2'] },
          { id: 'V1-f', titre: 'un id absent', tickets: ['F-1', 'NOPE-1'] },
          { id: 'V1-g', titre: 'geste', humain: true, etapes: ['relais'] },
        ],
      },
      { id: 'V2', titre: 'amont', apres: [], voies: [{ id: 'V2-a', titre: 'amont', tickets: ['G-1'] }] },
      {
        id: 'V3',
        titre: 'bloquée',
        apres: ['V2-a'],
        voies: [
          { id: 'V3-a', titre: 'attend', tickets: ['H-1'] },
          { id: 'V3-b', titre: 'wip en vague bloquée', tickets: ['I-1', 'I-2'] },
        ],
      },
    ],
  };
}

const STATUTS_COMMANDES = {
  'A-1': ['todo', 'Titre A1'],
  'A-2': ['todo'],
  'B-1': ['shipped'],
  'B-2': ['todo'],
  'B-3': ['maturing'],
  'C-1': ['wip'],
  'C-2': ['todo'],
  'D-1': ['todo'],
  'E-1': ['wont'],
  'E-2': ['parked'],
  'F-1': ['todo'],
  'G-1': ['todo'],
  'H-1': ['todo'],
  'I-1': ['wip'],
  'I-2': ['todo'],
};

describe('A27 (SKILL-163) — deriverEtat : la commande copiable de chaque voie (D2)', () => {
  const e = deriverEtat({
    plan: planCommandes(),
    backlog: backlogTitre(STATUTS_COMMANDES),
    conversations: [{ voie: 'V1-d', libelle: 'Dee' }],
    faites: [],
  });

  it('voie `todo, todo` libre → commande des deux ids, active, sans raison', () => {
    // ⚠️ Mutation : ne jamais poser `commandeActive` (toujours false) → rouge.
    expect(voie(e, 'V1-a')).toMatchObject({ commande: '/sdd-run-lot A-1 A-2', commandeActive: true, raison: null });
  });

  it('voie `shipped, todo, maturing` → les deux derniers ids, dans l’ordre de la voie', () => {
    // ⚠️ Mutation : ne pas exclure `shipped` → rouge.
    expect(voie(e, 'V1-b')).toMatchObject({ commande: '/sdd-run-lot B-2 B-3', commandeActive: true });
  });

  it('voie `wip, todo` → commande du `todo` seul, inactive, raison « … en cours — la suite attend »', () => {
    // ⚠️ Mutation : ne pas exclure `wip` → la commande relance C-1 → rouge.
    expect(voie(e, 'V1-c')).toMatchObject({
      commande: '/sdd-run-lot C-2',
      commandeActive: false,
      raison: 'C-1 en cours — la suite attend',
    });
  });

  it('voie `wip, todo` dans une vague BLOQUÉE → raison « en cours » (priorité sur « attend »)', () => {
    // ⚠️ Mutation : tester « vague bloquée » avant « wip » → rouge.
    expect(voie(e, 'V3-b')).toMatchObject({
      commande: '/sdd-run-lot I-2',
      commandeActive: false,
      raison: 'I-1 en cours — la suite attend',
    });
  });

  it('voie `todo` + `--conv` → inactive, raison conversation', () => {
    // ⚠️ Mutation : `commandeActive` = « commande non nulle et vague débloquée »
    // sans regarder le marqueur → rouge.
    expect(voie(e, 'V1-d')).toMatchObject({
      marqueur: '▶',
      commande: '/sdd-run-lot D-1',
      commandeActive: false,
      raison: 'conversation « Dee » en cours',
    });
  });

  it('voie en vague bloquée → inactive, raison « attend V2-a »', () => {
    expect(voie(e, 'V3-a')).toMatchObject({ commande: '/sdd-run-lot H-1', commandeActive: false, raison: 'attend V2-a' });
  });

  it('voie `wont, parked` → `commande: null`, `commandeActive: false`', () => {
    // ⚠️ Mutation : ne pas exclure `wont`/`parked` → rouge.
    expect(voie(e, 'V1-e')).toMatchObject({ commande: null, commandeActive: false, raison: null });
  });

  it('id absent du backlog → exclu de la commande', () => {
    // ⚠️ Mutation : garder les ids de statut `null` → `/sdd-run-lot F-1 NOPE-1` → rouge.
    expect(voie(e, 'V1-f').commande).toBe('/sdd-run-lot F-1');
  });

  it('voie humaine libre → `commande: null`, `commandeActive: false`, et comptée dans `voiesLibres`', () => {
    // ⚠️ Mutation : ne plus compter les voies humaines dans `voiesLibres` → rouge.
    expect(voie(e, 'V1-g')).toMatchObject({ marqueur: '○', commande: null, commandeActive: false });
    const seule = deriverEtat({
      plan: { sujet: 's', vagues: [{ id: 'V1', voies: [{ id: 'V1-a', humain: true, etapes: ['x'] }, { id: 'V1-b', tickets: ['W-1'] }] }] },
      backlog: backlogDe({ 'W-1': 'wip' }),
    });
    expect(seule.voiesLibres).toBe(1);
  });

  it('plan sans états → `commande: null` partout', () => {
    // ⚠️ Mutation : dériver la commande des ids bruts quand les statuts manquent → rouge.
    const s = deriverEtat({ plan: planCommandes(), backlog: null });
    expect(s.voies.every((v) => v.commande === null && v.commandeActive === false)).toBe(true);
  });

  it('titre de ticket lu dans le backlog, `null` si absent ou sans états', () => {
    // ⚠️ Mutation : ne pas lire `title` → rouge.
    expect(voie(e, 'V1-a').tickets).toEqual([
      { id: 'A-1', statut: 'todo', titre: 'Titre A1' },
      { id: 'A-2', statut: 'todo', titre: null },
    ]);
    expect(voie(e, 'V1-f').tickets[1]).toEqual({ id: 'NOPE-1', statut: null, titre: null });
    const s = deriverEtat({ plan: planCommandes(), backlog: null });
    expect(voie(s, 'V1-a').tickets[0].titre).toBeNull();
  });
});

describe('A28 (SKILL-163) — deriverEtat : état, attente et compte de chaque vague (D3)', () => {
  const plan = planType();

  function vague(etat, id) {
    const v = etat.vagues.find((x) => x.id === id);
    expect(v, `vague ${id} absente`).toBeTruthy();
    return v;
  }

  it('`etat` faite / ouverte / bloquee, et `attend`', () => {
    // ⚠️ Mutation : `etat` qui ignore `attend` (jamais `bloquee`) → rouge.
    const b = backlogDe({ 'PRECON-06': 'shipped', 'NAV-13': 'merged', 'ANALYTICS-13': 'todo', 'ANALYTICS-10': 'todo', 'NAV-17': 'todo' });
    const e = deriverEtat({ plan, backlog: b, faites: ['V1-a'] });
    expect(vague(e, 'V1')).toMatchObject({ etat: 'faite', attend: [] });
    expect(vague(e, 'V2')).toMatchObject({ etat: 'ouverte', attend: [] });
    expect(vague(e, 'V3')).toMatchObject({ etat: 'bloquee', attend: ['V2'] });
  });

  it('vague aux voies toutes ✔ mais `apres` insatisfait → `faite` (priorité)', () => {
    // ⚠️ Mutation : tester `bloquee` avant `faite` → rouge.
    const b = backlogDe({ 'PRECON-06': 'todo', 'NAV-13': 'todo', 'ANALYTICS-13': 'todo', 'ANALYTICS-10': 'todo', 'NAV-17': 'shipped' });
    const e = deriverEtat({ plan, backlog: b, faites: ['V3-a'] });
    expect(vague(e, 'V3')).toMatchObject({ etat: 'faite', attend: ['V2'] });
  });

  it('vague sans voie → jamais `faite`', () => {
    // ⚠️ Mutation : `faite` = `every(✔)` sans exiger au moins une voie → rouge.
    const p = { sujet: 's', vagues: [{ id: 'V1', voies: [] }] };
    expect(vague(deriverEtat({ plan: p, backlog: backlogDe({}) }), 'V1').etat).toBe('ouverte');
  });

  it('`attend` ne liste que les `apres` non satisfaits (vague et voie), dans l’ordre', () => {
    const p = planType();
    p.vagues[2].apres = ['V1-a', 'V2', 'V1-b'];
    const b = backlogDe({ 'PRECON-06': 'wip', 'NAV-13': 'todo', 'ANALYTICS-13': 'todo', 'ANALYTICS-10': 'todo', 'NAV-17': 'todo' });
    const e = deriverEtat({ plan: p, backlog: b, faites: ['V1-a'] });
    expect(vague(e, 'V3').attend).toEqual(['V2', 'V1-b']);
  });

  it('`ticketsFaits` / `ticketsTotal` par vague ; un ticket partagé compte dans chaque vague', () => {
    // ⚠️ Mutation : dédoublonner les tickets sur tout le plan → V2 perd NAV-13 → rouge.
    const p = planType();
    p.vagues[1].voies[0].tickets = ['ANALYTICS-13', 'NAV-13'];
    const b = backlogDe({ 'PRECON-06': 'shipped', 'NAV-13': 'merged', 'ANALYTICS-13': 'todo', 'NAV-17': 'todo' });
    const e = deriverEtat({ plan: p, backlog: b });
    expect(vague(e, 'V1')).toMatchObject({ ticketsFaits: 2, ticketsTotal: 2 });
    expect(vague(e, 'V2')).toMatchObject({ ticketsFaits: 1, ticketsTotal: 2 });
    // Le score, lui, reste celui des tickets uniques du plan.
    expect(e.progression).toEqual({ faits: 2, total: 4 });
  });

  it('sans états → `ticketsFaits`/`ticketsTotal` null, aucune vague `faite`', () => {
    const e = deriverEtat({ plan, backlog: null, faites: ['V1-a'] });
    for (const vg of e.vagues) {
      expect(vg.ticketsFaits).toBeNull();
      expect(vg.ticketsTotal).toBeNull();
      expect(vg.etat).not.toBe('faite');
    }
  });

  it('`horsVagues` enrichi : `{ id, statut, titre }`, lus par l’id cité', () => {
    // ⚠️ Mutation : laisser `horsVagues` en chaînes brutes → rouge.
    const b = backlogTitre({ 'GROWTH-15': ['todo', 'Croissance'] });
    const e = deriverEtat({ plan, backlog: b });
    expect(e.horsVagues).toEqual([
      { id: 'GROWTH-15', statut: 'todo', titre: 'Croissance' },
      { id: 'PRICE-16 (non urgent)', statut: null, titre: null },
    ]);
    const avecPrix = deriverEtat({ plan, backlog: backlogTitre({ 'PRICE-16': ['wont', 'Prix'] }) });
    expect(avecPrix.horsVagues[1]).toEqual({ id: 'PRICE-16 (non urgent)', statut: 'wont', titre: 'Prix' });
    expect(deriverEtat({ plan, backlog: null }).horsVagues[0]).toEqual({ id: 'GROWTH-15', statut: null, titre: null });
  });
});

describe('A29 (SKILL-163) — mouvements(planAvant, planApres)', () => {
  const avant = planType();
  const avec = (f) => {
    const p = planType();
    f(p);
    return p;
  };

  it('plans structurellement identiques → []', () => {
    // ⚠️ Mutation : comparer les plans par référence → rouge.
    expect(mouvements(planType(), planType())).toEqual([]);
  });

  it('`planAvant` nul → « plan créé : n vagues, m voies »', () => {
    expect(mouvements(null, planType())).toEqual(['plan créé : 3 vagues, 5 voies']);
  });

  it('vague créée, retirée, `apres` changé, titre changé', () => {
    expect(mouvements(avant, avec((p) => p.vagues.push({ id: 'V4', titre: 'x', apres: ['V3'], voies: [] })))).toEqual([
      'vague V4 : créée',
    ]);
    expect(mouvements(avant, avec((p) => p.vagues.pop()))).toEqual(['vague V3 : retirée', 'V3-a : retirée']);
    expect(mouvements(avant, avec((p) => (p.vagues[1].apres = ['V1'])))).toEqual(['vague V2 : après V1-a → V1']);
    expect(mouvements(avant, avec((p) => (p.vagues[0].apres = ['V3'])))).toEqual(['vague V1 : après (aucun) → V3']);
    expect(mouvements(avant, avec((p) => (p.vagues[1].titre = 'autre')))).toEqual(['vague V2 : titre changé']);
  });

  it('ordre relatif des vagues conservées changé → une ligne « ordre des vagues »', () => {
    // ⚠️ Mutation : ne pas comparer l'ordre des vagues → rouge.
    const p = avec((q) => {
      const [v1, v2, v3] = q.vagues;
      q.vagues = [v2, v1, v3];
    });
    expect(mouvements(avant, p)).toEqual(['ordre des vagues : V2, V1, V3']);
  });

  it('voie créée (avec ses tickets placés), retirée, déplacée, titre changé', () => {
    expect(mouvements(avant, avec((p) => p.vagues[0].voies.push({ id: 'V1-d', titre: 'd', tickets: ['NAV-40'] })))).toEqual([
      'V1-d : créée (vague V1)',
      'V1-d : + NAV-40',
    ]);
    expect(mouvements(avant, avec((p) => p.vagues[0].voies.splice(1, 1)))).toEqual(['V1-b : retirée']);
    expect(
      mouvements(
        avant,
        avec((p) => {
          const [v1c] = p.vagues[0].voies.splice(2, 1);
          p.vagues[1].voies.push(v1c);
        })
      )
    ).toEqual(['V1-c : déplacée V1 → V2']);
    expect(mouvements(avant, avec((p) => (p.vagues[0].voies[2].titre = 'autre')))).toEqual(['V1-c : titre changé']);
    expect(mouvements(avant, avec((p) => (p.vagues[0].voies[0].humain = false)))).toEqual(['V1-a : humain changé']);
    expect(mouvements(avant, avec((p) => (p.vagues[0].voies[0].etapes = ['autre'])))).toEqual(['V1-a : étapes changées']);
  });

  it('tickets ajoutés, retirés, réordonnés, et ajout + réordre ensemble (deux lignes)', () => {
    // ⚠️ Mutation : omettre la ligne de réordre quand un ajout est présent → rouge.
    expect(mouvements(avant, avec((p) => p.vagues[1].voies[0].tickets.push('NAV-50', 'NAV-51')))).toEqual([
      'V2-a : + NAV-50, NAV-51',
    ]);
    expect(mouvements(avant, avec((p) => p.vagues[1].voies[0].tickets.pop()))).toEqual(['V2-a : − ANALYTICS-10']);
    expect(mouvements(avant, avec((p) => p.vagues[1].voies[0].tickets.reverse()))).toEqual([
      'V2-a : réordonnés : ANALYTICS-10 → ANALYTICS-13',
    ]);
    expect(
      mouvements(avant, avec((p) => (p.vagues[1].voies[0].tickets = ['ANALYTICS-10', 'NAV-50', 'ANALYTICS-13'])))
    ).toEqual(['V2-a : + NAV-50', 'V2-a : réordonnés : ANALYTICS-10 → ANALYTICS-13']);
  });

  it('`fichiers` changés → une ligne `fichiers : +n −m`', () => {
    expect(mouvements(avant, avec((p) => (p.vagues[1].voies[0].fichiers = ['lib/x/', 'lib/y/'])))).toEqual([
      'V2-a : fichiers : +2 −1',
    ]);
  });

  it('`horsVagues` ajoutés / retirés ; alertes et gestes humains comptés, pas recopiés', () => {
    // ⚠️ Mutation : recopier le texte des alertes dans le mouvement → rouge.
    expect(
      mouvements(
        avant,
        avec((p) => {
          p.horsVagues = ['PRICE-16 (non urgent)', 'NAV-60'];
          p.gestesHumains.push('autre geste');
          p.alertes = ['texte neuf', { texte: 'rattachée', voies: ['V1-b'] }];
        })
      )
    ).toEqual(['hors vagues : + NAV-60', 'hors vagues : − GROWTH-15', 'gestes humains : +1 −0', 'alertes : +2 −1']);
  });

  it('ordre attendu sur un cas qui mélange création, modification et retrait', () => {
    // ⚠️ Mutation : lister les voies retirées avant les voies du nouveau plan → rouge.
    const apres = planType();
    const [v1, v2] = apres.vagues;
    v1.voies = [v1.voies[0], { id: 'V1-d', titre: 'neuve', tickets: ['NAV-40'] }];
    const v1c = planType().vagues[0].voies[2];
    v2.titre = 'nouveau titre';
    v2.apres = ['V1'];
    v2.voies = [{ ...v2.voies[0], tickets: [...v2.voies[0].tickets, 'NAV-41'] }, v1c];
    apres.vagues = [v1, v2, { id: 'V4', titre: 'fin', apres: ['V2'], voies: [{ id: 'V4-a', titre: 'nav', tickets: ['NAV-17'] }] }];
    apres.alertes = [...apres.alertes, 'une de plus'];
    expect(mouvements(planType(), apres)).toEqual([
      'vague V2 : après V1-a → V1',
      'vague V2 : titre changé',
      'vague V4 : créée',
      'vague V3 : retirée',
      'V1-d : créée (vague V1)',
      'V1-d : + NAV-40',
      'V2-a : + NAV-41',
      'V1-c : déplacée V1 → V2',
      'V4-a : créée (vague V4)',
      'V4-a : + NAV-17',
      'V1-b : retirée',
      'V3-a : retirée',
      'alertes : +1 −0',
    ]);
  });
});

describe('A30 (SKILL-163) — lirePlan : une alerte est une chaîne ou `{ texte, voies }` (D4)', () => {
  const avecAlertes = (alertes) => {
    const p = planType();
    p.alertes = alertes;
    return JSON.stringify(p);
  };

  it('alerte chaîne → acceptée', () => {
    expect(() => lirePlan(avecAlertes(['une alerte']))).not.toThrow();
  });

  it('objet valide → accepté, sans avertissement de clé inconnue', () => {
    // ⚠️ Mutation : retirer `texte` de CLES_PLAN → avertissement → rouge.
    const { avertissements } = lirePlan(avecAlertes([{ texte: 'V1-b : ordre', voies: ['V1-b', 'V2-a'] }]));
    expect(avertissements).toEqual([]);
  });

  for (const [cas, alerte, motif] of [
    ['`voies` vide', { texte: 'x', voies: [] }, /alerte n° 1/],
    ['id de voie inconnu', { texte: 'x', voies: ['V9-z'] }, /V9-z/],
    ['id de VAGUE (pas une voie)', { texte: 'x', voies: ['V1'] }, /V1/],
    ['`texte` vide', { texte: '', voies: ['V1-b'] }, /alerte n° 1/],
    ['`texte` absent', { voies: ['V1-b'] }, /alerte n° 1/],
    ['`voies` absent', { texte: 'x' }, /alerte n° 1/],
    ['nombre', 42, /alerte n° 1/],
    ['chaîne vide', '', /alerte n° 1/],
  ]) {
    it(`${cas} → refus nommant l’alerte`, () => {
      // ⚠️ Mutation : accepter toute forme d'alerte → rouge.
      expect(() => lirePlan(avecAlertes([alerte]))).toThrow(motif);
      expect(() => lirePlan(avecAlertes([alerte]))).toThrow(/alerte/);
    });
  }
});

// --- Verbes, bout en bout -------------------------------------------------------

/** Chemins dérivés d'un plan `<slug>.json`. */
function chemins(plan) {
  const base = plan.replace(/\.json$/, '');
  return { brouillon: `${base}.draft.json`, prev: `${base}.prev.json`, page: `${base}.html`, pageBrouillon: `${base}.draft.html` };
}

/** Écrit un brouillon : le plan, transformé par `f`. */
function ecrireBrouillon(plan, f) {
  const p = JSON.parse(fs.readFileSync(plan, 'utf8'));
  f(p);
  const { brouillon } = chemins(plan);
  fs.writeFileSync(brouillon, `${JSON.stringify(p, null, 2)}\n`);
  return brouillon;
}

const APRES = '2026-09-24T21:30:00.000Z';

describe('A31 (SKILL-163) — `promouvoir` : le geste d’écriture, sa `.prev` et son bandeau (D1)', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('première promotion, plan existant → `.prev` = ancien plan octet pour octet, `modification` et `etatAvant` sur la page, sortie', () => {
    // ⚠️ Mutation : ne pas écrire `.prev.json` → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home, '--fait', 'V1-a']);
    const ancien = fs.readFileSync(plan);
    const brouillon = ecrireBrouillon(plan, (p) => p.vagues[1].voies[0].tickets.push('NAV-50'));
    const r = lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home], home, APRES);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.readFileSync(chemins(plan).prev).equals(ancien)).toBe(true);
    const d = donneesPage(chemins(plan).page);
    expect(d.modification).toEqual({ date: dateLocale(APRES), mouvements: ['V2-a : + NAV-50'], creation: false });
    expect(d.etatAvant).toEqual({ enAttente: [], faites: ['V1-a'], ecartes: [] });
    const lignes = r.stdout.trimEnd().split('\n');
    expect(lignes).toContain('modifié : V2-a : + NAV-50');
    expect(lignes[lignes.length - 1]).toBe('annuler : /suivi --annuler');
  });

  it('promotion sans changement de structure → « modifié : aucun changement de structure »', () => {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const brouillon = ecrireBrouillon(plan, () => {});
    const r = lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home], home, APRES);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout).toContain('modifié : aucun changement de structure\n');
  });

  it('promotion sans plan (init) → pas de `.prev`, `creation: true`, une `.prev` orpheline est purgée', () => {
    // ⚠️ Mutation : ne pas purger la `.prev` orpheline → un `annuler`
    // ressusciterait un plan d'un geste ancien → rouge.
    const repo = depot(STATUTS);
    const dir = path.join(repo, '.claude', 'suivi');
    fs.mkdirSync(dir, { recursive: true });
    const plan = path.join(dir, 'menu-bandes-cast-rate.json');
    const { brouillon, prev, page: pageDef } = chemins(plan);
    fs.writeFileSync(brouillon, `${JSON.stringify(planType(), null, 2)}\n`);
    fs.writeFileSync(prev, '{"sujet":"orphelin","vagues":[]}\n');
    const home = tmpDir('suivi-home-');
    const r = lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home], home, APRES);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.existsSync(prev)).toBe(false);
    const d = donneesPage(pageDef);
    expect(d.modification).toEqual({ date: dateLocale(APRES), mouvements: null, creation: true });
    expect(d.etatAvant).toEqual({ enAttente: [], faites: [], ecartes: [] });
    expect(r.stdout).toContain('modifié : plan créé : 3 vagues, 5 voies\n');
    expect(r.stdout).toContain('annuler : /suivi --annuler');
  });

  it('seconde promotion du même geste (amendement) → `.prev` inchangée, `etatAvant` reporté, mouvements cumulés', () => {
    // ⚠️ Mutation : réécrire la `.prev` à chaque promotion → l'annulation ne
    // défait plus que le dernier amendement → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home, '--fait', 'V1-a']);
    const ancien = fs.readFileSync(plan);
    const b1 = ecrireBrouillon(plan, (p) => p.vagues[1].voies[0].tickets.push('NAV-50'));
    expect(lancer(['promouvoir', '--plan', b1, '--main', repo, '--home', home], home, APRES).code).toBe(0);
    expect(lancer(['brouillon', '--plan', plan]).code).toBe(0);
    const b2 = ecrireBrouillon(plan, (p) => (p.vagues[0].voies[2].titre = 'autre'));
    const r = lancer(['promouvoir', '--plan', b2, '--main', repo, '--home', home, '--pas-fait', 'V1-a'], home, APRES);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.readFileSync(chemins(plan).prev).equals(ancien)).toBe(true);
    const d = donneesPage(chemins(plan).page);
    expect(d.etatAvant).toEqual({ enAttente: [], faites: ['V1-a'], ecartes: [] });
    expect(d.faites).toEqual([]);
    expect(d.modification.creation).toBe(false);
    expect(d.modification.mouvements).toEqual(['V1-c : titre changé', 'V2-a : + NAV-50']);
  });

  it('absorption (plan dont `replan` est ancien) → `modification.date` = date du rendu, pas `replan`', () => {
    // ⚠️ Mutation : dater le bandeau par `replan` → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    expect(lancer(['brouillon', '--plan', plan]).code).toBe(0);
    const brouillon = ecrireBrouillon(plan, (p) => p.horsVagues.push('NAV-60'));
    expect(JSON.parse(fs.readFileSync(brouillon, 'utf8')).replan).toBe('2026-09-06');
    expect(lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home], home, APRES).code).toBe(0);
    expect(donneesPage(chemins(plan).page).modification.date).toBe(dateLocale(APRES));
  });

  it('empreinte périmée, ou refus de `preparerRendu` → aucune `.prev` écrite ni modifiée', () => {
    // ⚠️ Mutation : écrire la `.prev` avant `preparerRendu` → rouge sur le
    // second refus.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const { prev } = chemins(plan);
    const brouillon = ecrireBrouillon(plan, (p) => p.horsVagues.push('NAV-60'));
    expect(lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home, '--empreinte', '0'.repeat(12)]).code).not.toBe(0);
    expect(fs.existsSync(prev)).toBe(false);
    expect(lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home, '--signaler', 'NOPE-99']).code).not.toBe(0);
    expect(fs.existsSync(prev)).toBe(false);
    fs.writeFileSync(prev, 'contenu précédent\n');
    expect(lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home, '--signaler', 'NOPE-99']).code).not.toBe(0);
    expect(fs.readFileSync(prev, 'utf8')).toBe('contenu précédent\n');
  });

  it('`promouvoir --rapport` → JSON avec `mouvements` et `annulation`, rien d’autre sur la sortie', () => {
    // ⚠️ Mutation : imprimer `annuler : …` en plus du JSON → rouge (stdout non parsable).
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const brouillon = ecrireBrouillon(plan, (p) => p.horsVagues.push('NAV-60'));
    const r = lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home, '--rapport'], home, APRES);
    expect(r.code, r.stderr).toBe(0);
    const j = JSON.parse(r.stdout);
    expect(j.mouvements).toEqual(['hors vagues : + NAV-60']);
    expect(j.annulation).toBe('/suivi --annuler');
    const p = page(['--plan', plan, '--main', repo, '--home', home]);
    expect(p.mouvements).toBeNull();
    expect(p.annulation).toBeNull();
  });

  it('amendement dont la `.prev` a disparu → ni « aucun changement de structure », ni annulation promise (finding 3 de revue)', () => {
    // ⚠️ Mutation : ramener les mouvements inconnus à `[]` (l'ancien
    // `g.mvts !== null ? … : []`) → « modifié : aucun changement de structure »
    // et « annuler : /suivi --annuler » réapparaissent → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const b1 = ecrireBrouillon(plan, (p) => p.horsVagues.push('NAV-60'));
    expect(lancer(['promouvoir', '--plan', b1, '--main', repo, '--home', home], home, APRES).code).toBe(0);
    fs.unlinkSync(chemins(plan).prev);
    expect(lancer(['brouillon', '--plan', plan]).code).toBe(0);
    const b2 = ecrireBrouillon(plan, (p) => p.vagues[1].voies[0].tickets.push('NAV-50'));
    const r = lancer(['promouvoir', '--plan', b2, '--main', repo, '--home', home], home, APRES);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout).not.toContain('aucun changement de structure');
    expect(r.stdout).not.toContain('annuler : /suivi --annuler');
    const lignes = r.stdout.trimEnd().split('\n');
    expect(lignes).toContain('modifié : inconnu — copie précédente introuvable ou illisible');
    expect(lignes[lignes.length - 1]).toBe('annuler : impossible — copie précédente introuvable ou illisible');
    const d = donneesPage(chemins(plan).page);
    expect(d.modification).toEqual({ date: dateLocale(APRES), mouvements: null, creation: false });
    // L'annulation que la sortie n'a pas promise est bien refusée.
    const a = lancer(['annuler', '--plan', plan, '--main', repo, '--home', home], home, APRES);
    expect(a.code).not.toBe(0);
    expect(a.stderr).toMatch(/copie précédente introuvable/);
  });

  it('amendement dont la `.prev` a disparu, sous `--rapport` → `mouvements` et `annulation` à `null`', () => {
    // ⚠️ Mutation : `annulation` posée dès qu'il y a promotion → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const b1 = ecrireBrouillon(plan, (p) => p.horsVagues.push('NAV-60'));
    expect(lancer(['promouvoir', '--plan', b1, '--main', repo, '--home', home], home, APRES).code).toBe(0);
    fs.writeFileSync(chemins(plan).prev, 'pas du json\n');
    expect(lancer(['brouillon', '--plan', plan]).code).toBe(0);
    const b2 = ecrireBrouillon(plan, (p) => p.vagues[1].voies[0].tickets.push('NAV-50'));
    const r = lancer(['promouvoir', '--plan', b2, '--main', repo, '--home', home, '--rapport'], home, APRES);
    expect(r.code, r.stderr).toBe(0);
    const j = JSON.parse(r.stdout);
    expect(j.mouvements).toBeNull();
    expect(j.annulation).toBeNull();
  });

  it('`page` après `promouvoir` → bandeau absent : le geste est clos', () => {
    // ⚠️ Mutation : reporter `modification` d'une page à la suivante → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const brouillon = ecrireBrouillon(plan, (p) => p.horsVagues.push('NAV-60'));
    expect(lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home], home, APRES).code).toBe(0);
    page(['--plan', plan, '--main', repo, '--home', home]);
    const d = donneesPage(chemins(plan).page);
    expect(d.modification).toBeNull();
    expect(d).not.toHaveProperty('etatAvant');
  });
});

describe('A32 (SKILL-163) — `annuler` défait tout le geste, tant que le bandeau est affiché (D1)', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('après un replan → plan restauré octet pour octet, `.prev` consommée, page sans bandeau ; une voie faite élaguée revient faite', () => {
    // ⚠️ Mutation : rendre la page restaurée sans reprendre `etatAvant` → V1-z
    // ne revient pas faite → rouge.
    const repo = depot(STATUTS);
    const p0 = planType();
    p0.vagues[0].voies.push({ id: 'V1-z', titre: 'vouée à disparaître', etapes: ['x'] });
    const plan = poserPlan(repo, p0);
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home, '--fait', 'V1-z']);
    const original = fs.readFileSync(plan);
    expect(lancer(['brouillon', '--plan', plan, '--replan-date', '2026-09-30']).code).toBe(0);
    const brouillon = ecrireBrouillon(plan, (p) => p.vagues[0].voies.pop());
    expect(lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home], home, APRES).code).toBe(0);
    expect(donneesPage(chemins(plan).page).faites).toEqual([]);
    const r = lancer(['annuler', '--plan', plan, '--main', repo, '--home', home], home, APRES);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.readFileSync(plan).equals(original)).toBe(true);
    expect(fs.existsSync(chemins(plan).prev)).toBe(false);
    const d = donneesPage(chemins(plan).page);
    expect(d.modification).toBeNull();
    expect(d.faites).toEqual(['V1-z']);
    expect(d.voies.find((v) => v.id === 'V1-z').marqueur).toBe('✔');
  });

  it('après une absorption qui a placé un ticket signalé → le ticket revient dans `enAttente`', () => {
    // ⚠️ Mutation : ignorer `etatAvant.enAttente` à l'annulation → PRICE-40
    // redevient « à juger » au lieu d'« en attente » → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home]);
    commiter(repo, { specs: ['PRICE-40'], statuts: { ...STATUTS, 'PRICE-40': 'maturing' } }, 'docs: ouvre PRICE-40');
    const r2 = page(['--plan', plan, '--main', repo, '--home', home, '--signaler', 'PRICE-40']);
    expect(r2.enAttente.map((t) => t.id)).toEqual(['PRICE-40']);
    expect(lancer(['brouillon', '--plan', plan]).code).toBe(0);
    const brouillon = ecrireBrouillon(plan, (p) => p.horsVagues.push('PRICE-40'));
    expect(lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home], home, APRES).code).toBe(0);
    expect(donneesPage(chemins(plan).page).enAttente).toEqual([]);
    const r = lancer(['annuler', '--plan', plan, '--main', repo, '--home', home, '--rapport'], home, APRES);
    expect(r.code, r.stderr).toBe(0);
    const j = JSON.parse(r.stdout);
    expect(j.enAttente).toEqual([expect.objectContaining({ id: 'PRICE-40', rattachement: 'signalé' })]);
    expect(j.aJuger).toEqual([]);
  });

  it('après une absorption, `annuler --ecarter` → le ticket placé est écarté, pas remis en attente, et ne revient pas au rendu suivant (finding 1 de revue)', () => {
    // C'est le geste que l'Étape 3ter nomme pour qu'un refus d'absorption tienne.
    // ⚠️ Mutation : ignorer `--ecarter` sous `annuler` (état restauré qui
    // écraserait l'écart) → PRICE-40 revient en attente → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home]);
    commiter(repo, { specs: ['PRICE-40'], statuts: { ...STATUTS, 'PRICE-40': 'maturing' } }, 'docs: ouvre PRICE-40');
    page(['--plan', plan, '--main', repo, '--home', home, '--signaler', 'PRICE-40']);
    expect(lancer(['brouillon', '--plan', plan]).code).toBe(0);
    const brouillon = ecrireBrouillon(plan, (p) => p.horsVagues.push('PRICE-40'));
    expect(lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home], home, APRES).code).toBe(0);
    const r = lancer(['annuler', '--plan', plan, '--main', repo, '--home', home, '--ecarter', 'PRICE-40', '--rapport'], home, APRES);
    expect(r.code, r.stderr).toBe(0);
    const j = JSON.parse(r.stdout);
    expect(j.enAttente).toEqual([]);
    expect(j.aJuger).toEqual([]);
    expect(donneesPage(chemins(plan).page).ecartes).toContain('PRICE-40');
    const suivant = page(['--plan', plan, '--main', repo, '--home', home]);
    expect(suivant.enAttente).toEqual([]);
    expect(suivant.aJuger).toEqual([]);
  });

  it('après un init → plan et page supprimés, index réécrit sans l’entrée', () => {
    // ⚠️ Mutation : ne pas réécrire l'index → l'index pointe une page supprimée → rouge.
    const repo = depot(STATUTS);
    const dir = path.join(repo, '.claude', 'suivi');
    fs.mkdirSync(dir, { recursive: true });
    const plan = path.join(dir, 'menu-bandes-cast-rate.json');
    const { brouillon, page: pageDef, prev } = chemins(plan);
    fs.writeFileSync(brouillon, `${JSON.stringify(planType(), null, 2)}\n`);
    const home = tmpDir('suivi-home-');
    const autre = depot(STATUTS);
    const pAutre = planType();
    pAutre.sujet = 'autre sujet';
    page(['--plan', poserPlan(autre, pAutre, 'autre-sujet'), '--main', autre, '--home', home]);
    expect(lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home], home, APRES).code).toBe(0);
    const index = path.join(home, '.claude', 'suivi', 'index.html');
    expect(lireDonnees(fs.readFileSync(index, 'utf8')).plans.map((e) => e.sujet).sort()).toEqual(['autre sujet', 'menu + bandes cast-rate']);
    const r = lancer(['annuler', '--plan', plan, '--main', repo, '--home', home], home, APRES);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.existsSync(plan)).toBe(false);
    expect(fs.existsSync(pageDef)).toBe(false);
    expect(fs.existsSync(prev)).toBe(false);
    expect(lireDonnees(fs.readFileSync(index, 'utf8')).plans.map((e) => e.sujet)).toEqual(['autre sujet']);
  });

  it('après un `page` (geste clos) → refus « rien à annuler », rien supprimé ni renommé', () => {
    // ⚠️ Mutation : `annuler` qui se fie à la seule présence de la `.prev` → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const brouillon = ecrireBrouillon(plan, (p) => p.horsVagues.push('NAV-60'));
    expect(lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home], home, APRES).code).toBe(0);
    page(['--plan', plan, '--main', repo, '--home', home]);
    const planAvant = fs.readFileSync(plan);
    const prevAvant = fs.readFileSync(chemins(plan).prev);
    const r = lancer(['annuler', '--plan', plan, '--main', repo, '--home', home], home, APRES);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toMatch(/rien à annuler/);
    expect(fs.readFileSync(plan).equals(planAvant)).toBe(true);
    expect(fs.readFileSync(chemins(plan).prev).equals(prevAvant)).toBe(true);
  });

  it('`annuler` sous brouillon, sur un `.draft.json`, et `annuler`/`page`/`brouillon`/`extraire` sur un `.prev.json` → refus', () => {
    // ⚠️ Mutation : retirer la garde `.prev.json` de `page` → une page
    // `x.prev.html` hors registre serait rendue → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const { brouillon, prev } = chemins(plan);
    ecrireBrouillon(plan, (p) => p.horsVagues.push('NAV-60'));
    expect(lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home], home, APRES).code).toBe(0);
    expect(lancer(['brouillon', '--plan', plan]).code).toBe(0);
    const sousBrouillon = lancer(['annuler', '--plan', plan, '--main', repo, '--home', home]);
    expect(sousBrouillon.code).not.toBe(0);
    expect(sousBrouillon.stderr).toMatch(/brouillon/);
    expect(lancer(['annuler', '--plan', brouillon, '--main', repo, '--home', home]).code).not.toBe(0);
    expect(lancer(['abandonner', '--plan', brouillon]).code).toBe(0);
    expect(fs.existsSync(prev)).toBe(true);
    const planAvant = fs.readFileSync(plan);
    expect(lancer(['annuler', '--plan', prev, '--main', repo, '--home', home]).code).not.toBe(0);
    expect(lancer(['page', '--plan', prev, '--main', repo, '--home', home]).code).not.toBe(0);
    expect(fs.existsSync(prev.replace(/\.json$/, '.html'))).toBe(false);
    expect(lancer(['brouillon', '--plan', prev]).code).not.toBe(0);
    expect(lancer(['extraire', '--plan', prev, '--vers', path.join(tmpDir('suivi-copie-'), 'c.json')]).code).not.toBe(0);
    expect(fs.readFileSync(plan).equals(planAvant)).toBe(true);
    expect(fs.existsSync(prev)).toBe(true);
  });
});

describe('A33 (SKILL-163) — parseArgs : `annuler`', () => {
  it('drapeaux de `page`, `--plan` et `--main` requis, drapeau inconnu refusé', () => {
    // ⚠️ Mutation : `annuler` sans `--main` requis → rouge.
    expect(parseArgs(['annuler', '--plan', 'x.json', '--main', 'm', '--conv', 'V1-a=x', '--fait', 'V1-b']).verbe).toBe('annuler');
    expect(() => parseArgs(['annuler', '--plan', 'x.json'])).toThrow(/--main/);
    expect(() => parseArgs(['annuler', '--main', 'm'])).toThrow(/--plan/);
    expect(() => parseArgs(['annuler', '--plan', 'x.json', '--main', 'm', '--empreinte', '0'.repeat(12)])).toThrow(/--empreinte/);
    expect(() => parseArgs(['annuler', '--plan', 'x.json', '--main', 'm', '--inconnu'])).toThrow(/inconnu/);
  });
});

// ---------------------------------------------------------------------------
// A35 à A36 — SKILL-165 : `fermer` range un plan terminé dans `_termines/`.
// ---------------------------------------------------------------------------

const TOUS_SHIPPED = Object.fromEntries(Object.keys(STATUTS).map((id) => [id, 'shipped']));
// Les voies humaines / à étapes ne sont faites que déclarées : `--fait`.
const FAITS = ['--fait', 'V1-a', '--fait', 'V3-a'];

/** Les fichiers d'un plan rangé : `<dossier>/_termines/<slug>.*`. */
function termines(plan) {
  const dir = path.join(path.dirname(plan), '_termines');
  const slug = path.basename(plan, '.json');
  return { dir, plan: path.join(dir, `${slug}.json`), page: path.join(dir, `${slug}.html`), prev: path.join(dir, `${slug}.prev.json`) };
}

function dossierRegistre(home) {
  return path.join(home, '.claude', 'suivi', 'registre');
}

function entreesRegistre(home) {
  const dir = dossierRegistre(home);
  return fs.readdirSync(dir).filter((n) => n.endsWith('.json')).map((n) => JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8')));
}

/** Octets de tout ce que `fermer` toucherait : plan, page, registre, `.prev`. */
function empreinteDisque(plan, home) {
  const t = termines(plan);
  const c = chemins(plan);
  const lus = [plan, c.page, c.prev, c.brouillon, t.plan, t.page].map((f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null));
  const reg = fs.existsSync(dossierRegistre(home))
    ? fs.readdirSync(dossierRegistre(home)).sort().map((n) => [n, fs.readFileSync(path.join(dossierRegistre(home), n), 'utf8')])
    : [];
  return JSON.stringify([lus, reg]);
}

/** Dépôt + home + plan rendu une fois (page et registre posés), tous tickets `statuts`. */
function planRendu(statuts = TOUS_SHIPPED) {
  const repo = depot(statuts);
  const plan = poserPlan(repo);
  const home = tmpDir('suivi-home-');
  page(['--plan', plan, '--main', repo, '--home', home, ...FAITS]);
  return { repo, plan, home };
}

function fermer(plan, repo, home, extra = []) {
  return lancer(['fermer', '--plan', plan, '--main', repo, '--home', home, ...extra], home, APRES);
}

describe('A35 (SKILL-165) — `fermer` : le geste, le registre, l’index', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('plan terminé (tous shipped) → déplacé en `_termines/`, registre re-clé, index sur la page déplacée', () => {
    // ⚠️ Mutation : ne pas supprimer l'ancienne page, ou écrire la page à
    // l'ancien emplacement → l'absence en origine / la présence en `_termines/`
    // rougit. Mutation : écrire l'entrée au chemin d'origine → `plan` hors
    // `_termines/` ou entrée orpheline → rouge.
    const { repo, plan, home } = planRendu();
    const t = termines(plan);
    const r = fermer(plan, repo, home);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.existsSync(plan)).toBe(false);
    expect(fs.existsSync(chemins(plan).page)).toBe(false);
    expect(fs.existsSync(t.plan)).toBe(true);
    expect(fs.existsSync(t.page)).toBe(true);
    expect(r.stdout).toContain(`fermé : ${t.plan}`);
    expect(r.stdout).not.toMatch(/pas encore en production/);
    const entrees = entreesRegistre(home);
    expect(entrees).toHaveLength(1);
    expect(entrees[0].plan).toBe(path.resolve(t.plan));
    expect(entrees[0].page).toBe(path.resolve(t.page));
    expect(entrees[0].termine).toBe(true);
    const index = lireDonnees(fs.readFileSync(path.join(home, '.claude', 'suivi', 'index.html'), 'utf8'));
    expect(index.plans).toHaveLength(1);
    expect(index.plans[0].lienPage).toBe(pathToFileURL(path.resolve(t.page)).href);
    expect(r.stdout).toContain(pathToFileURL(t.page).href);
    expect(donneesPage(t.page).index).toContain('index.html');
  });

  it('tickets `merged` non `shipped` → ligne « pas encore en production » : ids triés, sans doublon', () => {
    // ⚠️ Mutation : `localeCompare` à la place de l'ordre code unit (`ZZ-09` avant
    // `ZZ_09` en code unit, l'inverse en locale), ou ne pas dédoublonner un ticket
    // cité par deux voies → ligne différente → rouge.
    const statuts = { ...TOUS_SHIPPED, 'NAV-13': 'merged', 'ANALYTICS-10': 'merged', 'PRECON-06': 'merged', 'ZZ_09': 'merged', 'ZZ-09': 'merged' };
    const repo = depot(statuts);
    const p = planType();
    p.vagues[0].voies[2].tickets.push('PRECON-06', 'ZZ_09', 'ZZ-09'); // PRECON-06 cité deux fois
    const plan = poserPlan(repo, p);
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home, ...FAITS]);
    const r = fermer(plan, repo, home);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout.split('\n')).toContain('pas encore en production : ANALYTICS-10, NAV-13, PRECON-06, ZZ-09, ZZ_09');
  });

  it('plan non terminé (un ticket `todo`) → refus « non terminé », disque intact', () => {
    // ⚠️ Mutation : retirer la garde `etat.termine` → le plan est déplacé → rouge.
    const { repo, plan, home } = planRendu({ ...TOUS_SHIPPED, 'NAV-17': 'todo' });
    const avant = empreinteDisque(plan, home);
    const r = fermer(plan, repo, home);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toMatch(/non terminé/);
    expect(empreinteDisque(plan, home)).toBe(avant);
    expect(fs.existsSync(termines(plan).dir)).toBe(false);
  });

  it('sans `backlog.json` → refus (l’état n’est pas constatable), disque intact', () => {
    // ⚠️ Mutation : traiter un plan sans états comme terminé → rouge.
    const { repo, plan, home } = planRendu();
    fs.rmSync(path.join(repo, 'backlog.json'));
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-q', '-m', 'retire backlog']);
    const avant = empreinteDisque(plan, home);
    const r = fermer(plan, repo, home);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toMatch(/non terminé/);
    expect(empreinteDisque(plan, home)).toBe(avant);
  });

  it('sans `backlog.json`, plan sans voie à tickets déclaré fait → refus aussi', () => {
    // ⚠️ Mutation : ne refuser que sur `!etat.termine` (sans `sansEtats`) → le
    // plan, tout `--fait`, est rangé → rouge.
    const repo = depot(TOUS_SHIPPED);
    const p = planType();
    for (const v of p.vagues.flatMap((x) => x.voies)) {
      delete v.tickets;
      v.etapes = v.etapes || ['à faire'];
    }
    const plan = poserPlan(repo, p);
    fs.rmSync(path.join(repo, 'backlog.json'));
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-q', '-m', 'retire backlog']);
    const home = tmpDir('suivi-home-');
    const faits = ['--fait', 'V1-a', '--fait', 'V1-b', '--fait', 'V1-c', '--fait', 'V2-a', '--fait', 'V3-a'];
    page(['--plan', plan, '--main', repo, '--home', home, ...faits]);
    const avant = empreinteDisque(plan, home);
    const r = fermer(plan, repo, home, faits);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toMatch(/pas de backlog\.json/);
    expect(empreinteDisque(plan, home)).toBe(avant);
  });

  it('brouillon présent → refus, disque intact', () => {
    // ⚠️ Mutation : retirer la garde du brouillon → rouge.
    const { repo, plan, home } = planRendu();
    expect(lancer(['brouillon', '--plan', plan]).code).toBe(0);
    const avant = empreinteDisque(plan, home);
    const r = fermer(plan, repo, home);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toMatch(/brouillon/);
    expect(empreinteDisque(plan, home)).toBe(avant);
  });

  it('cible déjà en `_termines/` → refus nommant le fichier, cible inchangée, disque intact', () => {
    // ⚠️ Mutation : écraser la cible existante → la cible pré-posée change → rouge.
    for (const cle of ['plan', 'page', 'prev']) {
      const { repo, plan, home } = planRendu();
      if (cle === 'prev') fs.writeFileSync(chemins(plan).prev, fs.readFileSync(plan));
      const t = termines(plan);
      fs.mkdirSync(t.dir, { recursive: true });
      fs.writeFileSync(t[cle], 'pré-posé');
      const avant = empreinteDisque(plan, home);
      const r = fermer(plan, repo, home);
      expect(r.code, cle).not.toBe(0);
      expect(r.stderr, cle).toContain(path.basename(t[cle]));
      expect(fs.readFileSync(t[cle], 'utf8')).toBe('pré-posé');
      expect(empreinteDisque(plan, home)).toBe(avant);
    }
  });

  it('plan déjà sous `_termines/` → refus « déjà fermé »', () => {
    // ⚠️ Mutation : retirer la garde `_termines` → le plan serait rangé dans
    // `_termines/_termines/` → rouge.
    const { repo, plan, home } = planRendu();
    expect(fermer(plan, repo, home).code).toBe(0);
    const r = fermer(termines(plan).plan, repo, home);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toMatch(/déjà fermé/);
    expect(fs.existsSync(path.join(termines(plan).dir, '_termines'))).toBe(false);
  });

  it('`.prev.json` présente → déplacée avec le plan ; `fermer` sur un `.prev.json` ou un `.draft.json` → refus', () => {
    // ⚠️ Mutation : ne pas déplacer la `.prev` → elle reste en origine → rouge.
    const { repo, plan, home } = planRendu();
    const c = chemins(plan);
    fs.writeFileSync(c.prev, fs.readFileSync(plan));
    expect(fermer(c.prev, repo, home).code).not.toBe(0);
    expect(lancer(['brouillon', '--plan', plan]).code).toBe(0);
    expect(fermer(c.brouillon, repo, home).code).not.toBe(0);
    expect(lancer(['abandonner', '--plan', c.brouillon]).code).toBe(0);
    const r = fermer(plan, repo, home);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.existsSync(c.prev)).toBe(false);
    expect(fs.existsSync(termines(plan).prev)).toBe(true);
  });

  it('geste ouvert (promouvoir) puis `fermer` → page déplacée sans bandeau ; `annuler` → « rien à annuler »', () => {
    // ⚠️ Mutation : reporter `modification` dans la page déplacée → rouge.
    const { repo, plan, home } = planRendu();
    const brouillon = ecrireBrouillon(plan, (p) => p.horsVagues.push('NAV-60'));
    expect(lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home, ...FAITS], home, APRES).code).toBe(0);
    expect(donneesPage(chemins(plan).page).modification).not.toBeNull();
    const r = fermer(plan, repo, home);
    expect(r.code, r.stderr).toBe(0);
    expect(donneesPage(termines(plan).page).modification).toBeNull();
    const a = lancer(['annuler', '--plan', termines(plan).plan, '--main', repo, '--home', home], home, APRES);
    expect(a.code).not.toBe(0);
    expect(a.stderr).toMatch(/rien à annuler/);
  });

  it('voie à étapes : `--fait` à la fermeture la compte ; sans `--fait` ni page précédente qui la porte → refus', () => {
    // ⚠️ Mutation : calculer le rendu sans `--fait`/`faites` conservées → rouge.
    const repo = depot(TOUS_SHIPPED);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const sans = fermer(plan, repo, home);
    expect(sans.code).not.toBe(0);
    expect(sans.stderr).toMatch(/non terminé/);
    expect(fs.existsSync(plan)).toBe(true);
    const avec = fermer(plan, repo, home, FAITS);
    expect(avec.code, avec.stderr).toBe(0);
    expect(fs.existsSync(termines(plan).plan)).toBe(true);
  });

  it('rouvrir à la main : remettre le plan puis `page` → l’entrée `_termines/` s’élague', () => {
    // ⚠️ Mutation : garder l'entrée `_termines/` malgré l'absence du plan → 2 entrées → rouge.
    const { repo, plan, home } = planRendu();
    expect(fermer(plan, repo, home).code).toBe(0);
    fs.renameSync(termines(plan).plan, plan);
    page(['--plan', plan, '--main', repo, '--home', home, ...FAITS]);
    const entrees = entreesRegistre(home);
    expect(entrees).toHaveLength(1);
    expect(entrees[0].plan).toBe(path.resolve(plan));
  });
});

describe('A36 (SKILL-165) — parseArgs : `fermer`', () => {
  it('`--plan` et `--main` requis ; `--rapport` et `--empreinte` : drapeau inconnu ; les drapeaux de `page` restent', () => {
    // ⚠️ Mutation : `fermer` avec `DRAPEAUX_PAGE` entier → `--rapport` accepté → rouge.
    expect(parseArgs(['fermer', '--plan', 'x.json', '--main', 'm', '--conv', 'V1-a=x', '--fait', 'V1-b', '--pas-fait', 'V1-c', '--pull-echoue', '--home', 'h']).verbe).toBe('fermer');
    expect(() => parseArgs(['fermer', '--plan', 'x.json'])).toThrow(/--main/);
    expect(() => parseArgs(['fermer', '--main', 'm'])).toThrow(/--plan/);
    expect(() => parseArgs(['fermer', '--plan', 'x.json', '--main', 'm', '--rapport'])).toThrow(/inconnu/);
    expect(() => parseArgs(['fermer', '--plan', 'x.json', '--main', 'm', '--empreinte', '0'.repeat(12)])).toThrow(/inconnu/);
  });
});

describe('A34 (SKILL-163) — gabarit `page.html` : il lit les données neuves, et le bouton Copier n’existe que pour une commande active', () => {
  const html = fs.readFileSync(GABARIT_PAGE, 'utf8');
  const script = (html.match(/<script>([\s\S]*?)<\/script>/) || [])[1] || '';

  it('le gabarit porte un script de rendu', () => {
    expect(script.length, 'aucun <script> de rendu dans page.html — ce groupe ne vérifierait rien').toBeGreaterThan(100);
  });

  for (const nom of ['commande', 'commandeActive', 'raison', 'modification', 'attend', 'etat', 'alertes', 'voies', 'ticketsFaits']) {
    it(`le script lit \`.${nom}\``, () => {
      // ⚠️ Mutation : renommer le champ côté outil sans le gabarit (ou
      // l'inverse) → rouge ici, ou page vide en silence.
      expect(script).toMatch(new RegExp(`\\.${nom}\\b`));
    });
  }

  it('`boutonCopier(` n’est appelé qu’une fois, dans la branche `if (v.commandeActive) {`', () => {
    // ⚠️ Mutation : créer le bouton hors de cette branche (par ex. appeler
    // `boutonCopier` après le `if`, ou dans le `else`) → rouge.
    const appels = [...script.matchAll(/(?<!function )boutonCopier\(/g)].map((m) => m.index);
    expect(appels.length, 'boutonCopier doit être appelé exactement une fois').toBe(1);
    expect(script).toMatch(/function boutonCopier\(/);
    const branche = script.lastIndexOf('if (v.commandeActive) {', appels[0]);
    expect(branche, 'aucune branche `if (v.commandeActive) {` avant l’appel').toBeGreaterThan(-1);
    // L'appel est DANS la branche : aucune accolade fermante entre l'ouverture
    // de la branche et l'appel.
    expect(script.slice(branche + 'if (v.commandeActive) {'.length, appels[0])).not.toContain('}');
  });

  it('le libellé « Copier » et la création d’un `button` de copie vivent dans `boutonCopier` seul', () => {
    const debut = script.indexOf('function boutonCopier(');
    expect(debut).toBeGreaterThan(-1);
    const fin = script.indexOf('\n    }\n', debut);
    const corps = script.slice(debut, fin);
    expect(corps).toContain("'Copier'");
    expect(script.split("'Copier'").length - 1, "« 'Copier' » hors de boutonCopier").toBe(corps.split("'Copier'").length - 1);
  });

  it('bandeau `modification` : une `.prev` perdue (mouvements `null` hors création) n’affiche ni « aucun changement de structure » ni `/suivi --annuler` (finding 3 de revue)', () => {
    // ⚠️ Mutation : sortir `/suivi --annuler` de la branche `else` de
    // `if (prevPerdue)`, ou retirer le prédicat `prevPerdue` → rouge.
    expect(script).toMatch(/const prevPerdue = !modif\.creation && !Array\.isArray\(modif\.mouvements\);/);
    const code = script.indexOf("'/suivi --annuler'");
    expect(code).toBeGreaterThan(-1);
    const branche = script.lastIndexOf('if (prevPerdue) {', code);
    expect(branche, 'aucune branche `if (prevPerdue) {` avant `/suivi --annuler`').toBeGreaterThan(-1);
    const entre = script.slice(branche, code);
    expect(entre, '`/suivi --annuler` doit vivre dans la branche `else` de `if (prevPerdue)`').toContain('} else {');
    expect(script).toContain('copie précédente introuvable ou illisible');
  });

  it('le repli de copie en `file://` : API presse-papier, puis sélection + `execCommand`', () => {
    expect(script).toContain('navigator.clipboard');
    expect(script).toContain("execCommand('copy')");
    expect(html).toMatch(/user-select:\s*all/);
  });
});

// ---------------------------------------------------------------------------
// A37 à A43 — SKILL-169 (specs/skill-169.md, § Tests) : rattacher un plan à une
// possibilité (`.claude/suivi.md`, `## Possibilités`) et recueillir un verdict
// à la fermeture. Le verdict est la SEULE écriture d'un fichier suivi par git
// de l'outil, commitée `--only`. Chaque dépôt jetable pose
// `core.hooksPath .git/hooks`, pour neutraliser un `core.hooksPath` global.
// ---------------------------------------------------------------------------

describe('A37 (SKILL-169) — configPossibilites', () => {
  const VIDE = { dossier: null, filtre: null, erreur: null };

  it('valeur sur la ligne de titre', () => {
    // ⚠️ Mutation : ne lire la valeur que sous le titre → `dossier: null` → rouge.
    expect(configPossibilites('# Suivi\n\n## Possibilités: specs/epics\n')).toEqual({ dossier: 'specs/epics', filtre: null, erreur: null });
  });

  it('valeur sur la première ligne non vide en dessous, rognée', () => {
    // ⚠️ Mutation : ne lire que la ligne de titre → `dossier: null` → rouge.
    expect(configPossibilites('## Possibilités\n\n  specs/epics  \n\n## Autre\nx\n').dossier).toBe('specs/epics');
  });

  it('CRLF et BOM tolérés', () => {
    // ⚠️ Mutation : découper sur `\n` seul → `\r` gardé dans la valeur → rouge.
    expect(configPossibilites('\uFEFF## Possibilités: specs/epics\r\n## Filtre: phase=possibilité\r\n')).toEqual({
      dossier: 'specs/epics',
      filtre: { cle: 'phase', valeur: 'possibilité' },
      erreur: null,
    });
    expect(configPossibilites('## Possibilités\r\n\r\nspecs/epics\r\n').dossier).toBe('specs/epics');
  });

  it('barre finale retirée', () => {
    // ⚠️ Mutation : ne pas retirer la barre finale (`dossier = brut`) → `specs/epics/` → rouge.
    expect(configPossibilites('## Possibilités: specs/epics/\n').dossier).toBe('specs/epics');
  });

  it('titre comparé sans casse ni accent : `possibilites`, `POSSIBILITÉS`', () => {
    // ⚠️ Mutation : comparer le nom du titre à l'identique → rouge.
    expect(configPossibilites('## possibilites: specs/epics\n').dossier).toBe('specs/epics');
    expect(configPossibilites('## POSSIBILITÉS: specs/epics\n').dossier).toBe('specs/epics');
  });

  it('la valeur est gardée telle quelle — jamais abaissée', () => {
    // ⚠️ Mutation : `toLowerCase()` sur la valeur (recopie du parseur de `## Deploy`) → rouge.
    expect(configPossibilites('## Possibilités: specs/Epics\n').dossier).toBe('specs/Epics');
  });

  it('section absente, texte `null`, valeur vide puis `## Autre` → pas de configuration', () => {
    // ⚠️ Mutation : prendre la ligne `## Autre` comme valeur → rouge.
    expect(configPossibilites('# rien\n')).toEqual(VIDE);
    expect(configPossibilites(null)).toEqual(VIDE);
    expect(configPossibilites('## Possibilités\n\n## Autre: x\n')).toEqual(VIDE);
    expect(configPossibilites('## Possibilités:\n')).toEqual(VIDE);
  });

  for (const v of ['/abs', '../x', 'a/../../x', 'C:\\x']) {
    it(`chemin hors dépôt « ${v} » → erreur qui cite la valeur, jamais confondue avec l’absence`, () => {
      // ⚠️ Mutation : accepter un chemin absolu ou sortant, ou rendre `erreur: null` → rouge.
      const c = configPossibilites(`## Possibilités: ${v}\n`);
      expect(c.dossier).toBeNull();
      expect(c.erreur).toEqual(expect.stringContaining(v));
    });
  }

  it('`## Filtre: phase=possibilité` → `{ cle, valeur }`, rognés', () => {
    // ⚠️ Mutation : ne pas rogner `cle` ou `valeur` → `' phase '` / `' possibilité'` → rouge ;
    // ignorer `## Filtre` → `filtre: null` → rouge.
    expect(configPossibilites('## Possibilités: specs/epics\n## Filtre:  phase = possibilité \n').filtre).toEqual({
      cle: 'phase',
      valeur: 'possibilité',
    });
  });

  it('`## Filtre` découpé au PREMIER `=`', () => {
    // ⚠️ Mutation : découper au dernier `=` → `{ cle: 'a=b' }` → rouge.
    expect(configPossibilites('## Possibilités: specs/epics\n## Filtre: a=b=c\n').filtre).toEqual({ cle: 'a', valeur: 'b=c' });
  });

  for (const f of ['phase', '=x', 'phase=']) {
    it(`\`## Filtre: ${f}\` → erreur qui cite la ligne`, () => {
      // ⚠️ Mutation : accepter un filtre sans `=` ou à un côté vide → rouge.
      const c = configPossibilites(`## Possibilités: specs/epics\n## Filtre: ${f}\n`);
      expect(c.dossier).toBeNull();
      expect(c.filtre).toBeNull();
      expect(c.erreur).toEqual(expect.stringContaining(f));
    });
  }

  it('`## Filtre` sans `## Possibilités` → pas de configuration, même invalide', () => {
    // ⚠️ Mutation : valider `## Filtre` avant de constater l'absence de
    // `## Possibilités` → `erreur` non nulle sur `## Filtre: phase` → rouge.
    expect(configPossibilites('## Filtre: phase=possibilité\n')).toEqual(VIDE);
    expect(configPossibilites('## Filtre: phase\n')).toEqual(VIDE);
  });
});

describe('A38 (SKILL-169) — frontmatterPossibilite', () => {
  it('`type: epic` lu — aucun filtre sur `type:`', () => {
    // ⚠️ Mutation : réutiliser `idDuFrontmatter` (qui rend `null` hors
    // `type: ticket`, constat ci-dessous) → rouge.
    expect(frontmatterPossibilite('---\nid: COMBO\ntype: epic\nphase: possibilité\nabandoned: false\n---\n# COMBO\n')).toEqual({
      id: 'COMBO',
      type: 'epic',
      phase: 'possibilité',
      abandoned: 'false',
    });
    expect(idDuFrontmatter('---\nid: COMBO\ntype: epic\n---\n')).toBeNull();
  });

  it('CRLF et BOM tolérés', () => {
    // ⚠️ Mutation : ne pas retirer le BOM (ligne 0 `﻿---` ≠ `---` → `null`),
    // ou découper sur `\n` seul (`\r` gardé dans les valeurs) → rouge.
    expect(frontmatterPossibilite('\uFEFF---\r\nid: X\r\ntype: epic\r\n---\r\n# X\r\n')).toEqual({ id: 'X', type: 'epic' });
  });

  it('guillemets simples ou doubles retirés : `title: "A · b"`', () => {
    // ⚠️ Mutation : ne pas retirer les guillemets → `"A · b"` → rouge.
    expect(frontmatterPossibilite('---\ntitle: "A · b"\nid: \'X\'\n---\n')).toEqual({ title: 'A · b', id: 'X' });
  });

  it('pas de bloc → `null`', () => {
    // ⚠️ Mutation : lire les lignes `cle: valeur` sans exiger le bloc `---` de
    // tête → `{ id: 'X' }` → rouge.
    expect(frontmatterPossibilite('# Titre\nid: X\n')).toBeNull();
    expect(frontmatterPossibilite(null)).toBeNull();
  });
});

describe('A39 (SKILL-169) — lirePlan : la clé `possibilite`', () => {
  it('`possibilite: "COMBO"` → aucun avertissement', () => {
    // ⚠️ Mutation : retirer `possibilite` de CLES_PLAN → « clé inconnue » → rouge.
    expect(lirePlan(JSON.stringify({ ...planType(), possibilite: 'COMBO' })).avertissements).toEqual([]);
  });

  for (const v of ['', 42, null, '  ']) {
    it(`\`possibilite: ${JSON.stringify(v)}\` → avertissement qui nomme \`possibilite\`, jamais d’Error`, () => {
      // ⚠️ Mutation : lever une `Error` sur une `possibilite` invalide, ou ne
      // rien signaler → rouge.
      let r;
      expect(() => {
        r = lirePlan(JSON.stringify({ ...planType(), possibilite: v }));
      }).not.toThrow();
      expect(r.avertissements.join('\n')).toMatch(/`possibilite` invalide — ignorée/);
    });
  }

  it('absente → aucun avertissement', () => {
    // ⚠️ Mutation : tester `possibiliteDuPlan(plan) === null` sans vérifier que
    // la clé est présente → avertissement sur tout plan non rattaché → rouge.
    expect(lirePlan(JSON.stringify(planType())).avertissements).toEqual([]);
  });
});

describe('A40 (SKILL-169) — parseArgs : `possibilites` et `verdict`', () => {
  const V = ['verdict', '--plan', 'p.json', '--main', 'm', '--verdict', 'tenu', '--ligne-depuis', 'l.txt'];

  it('verbe inconnu nomme `possibilites` et `verdict`', () => {
    // ⚠️ Mutation : retirer `possibilites` ou `verdict` de `VERBES` → absent du
    // message (dérivé de `Object.keys(VERBES)`) → rouge.
    let message = '';
    try {
      parseArgs(['inconnu']);
    } catch (err) {
      message = err.message;
    }
    expect(message).toMatch(/possibilites/);
    expect(message).toMatch(/verdict/);
  });

  it('`possibilites` exige `--main`, refuse un drapeau inconnu et un positionnel', () => {
    // ⚠️ Mutation : donner à `possibilites` les drapeaux de `page` → `--plan` accepté → rouge.
    expect(parseArgs(['possibilites', '--main', 'm']).opts.main).toBe('m');
    expect(() => parseArgs(['possibilites'])).toThrow(/--main/);
    expect(() => parseArgs(['possibilites', '--main', 'm', '--plan', 'x.json'])).toThrow(/inconnu/);
    expect(() => parseArgs(['possibilites', '--main', 'm', 'superflu'])).toThrow(/superflu/);
  });

  it('`verdict` exige ses quatre drapeaux requis', () => {
    // ⚠️ Mutation : retirer un drapeau de `requis` → rouge.
    for (const requis of ['--plan', '--main', '--verdict', '--ligne-depuis']) {
      const argv = [...V];
      argv.splice(argv.indexOf(requis), 2);
      expect(() => parseArgs(argv), requis).toThrow(new RegExp(`${requis} est requis`));
    }
  });

  it('`verdict` accepte `--possibilite` ; refuse un drapeau inconnu, sans valeur, un positionnel superflu', () => {
    // ⚠️ Mutation : retirer `--possibilite` des drapeaux de `verdict` → « drapeau
    // inconnu » → rouge ; le déclarer booléen → `--possibilite` sans valeur
    // accepté → rouge ; donner à `verdict` les drapeaux de `page` → `--home` accepté → rouge.
    expect(parseArgs([...V, '--possibilite', 'COMBO']).opts).toMatchObject({
      plan: 'p.json',
      main: 'm',
      verdict: 'tenu',
      ligneDepuis: 'l.txt',
      possibilite: 'COMBO',
    });
    expect(parseArgs(['verdict', '--plan', 'p.json', '--main', 'm', '--verdict', 'pas tenu', '--ligne-depuis', 'l.txt']).opts.verdict).toBe('pas tenu');
    expect(() => parseArgs([...V, '--home', 'h'])).toThrow(/inconnu/);
    expect(() => parseArgs([...V, '--possibilite'])).toThrow(/--possibilite attend une valeur/);
    expect(() => parseArgs([...V, 'superflu'])).toThrow(/superflu/);
  });
});

const CONFIG_POSS = '# Suivi\n\n## Possibilités: specs/epics\n';
const CONFIG_FILTRE = `${CONFIG_POSS}\n## Filtre: phase=possibilité\n`;

/** Fichier de possibilité au frontmatter réel (whereismycard : `id`, `type: epic`, `phase`, `abandoned`). */
function epic(id, champs = {}, corps = '## Valeur\n\nx\n', eol = '\n') {
  const lignes = ['---', `id: ${id}`, 'type: epic', ...Object.entries(champs).map(([k, v]) => `${k}: ${v}`), '---', `# ${id}`, ''];
  return lignes.join(eol) + corps.replace(/\n/g, eol);
}

/**
 * `b.md` en CRLF ; `c.md` sans frontmatter ; `d.md` abandonnée ; `e.md` hors
 * filtre ; `f.md` / `g.md` : `ZB` et `Zb`, que l'ordre code unit et
 * `localeCompare` rangent différemment.
 */
const EPICS = {
  'a.md': epic('AA', { title: '"Alpha · un"', phase: 'possibilité', abandoned: 'false' }),
  'b.md': epic('ZZ', { phase: 'possibilité' }, '## Valeur\n\nx\n', '\r\n'),
  'c.md': '# sans frontmatter\n',
  'd.md': epic('DD', { phase: 'possibilité', abandoned: 'true' }),
  'e.md': epic('EE', { phase: 'à-venir' }),
  'f.md': epic('ZB', { phase: 'possibilité' }),
  'g.md': epic('Zb', { phase: 'possibilité' }),
};

/** Dépôt jetable à possibilités : backlog, `.claude/suivi.md`, `specs/epics/`, tout commité. */
function depotPossibilites({ config = CONFIG_POSS, epics = EPICS, statuts = TOUS_SHIPPED } = {}) {
  const repo = depot(statuts);
  git(repo, ['config', 'core.hooksPath', '.git/hooks']);
  git(repo, ['config', 'core.autocrlf', 'false']);
  const chemins = ['specs'];
  fs.mkdirSync(path.join(repo, '.claude', 'suivi'), { recursive: true });
  // Le dossier de suivi est invisible à git, comme l'outil le garantit.
  fs.writeFileSync(path.join(repo, '.claude', 'suivi', '.gitignore'), '*\n');
  if (config !== null) {
    fs.writeFileSync(path.join(repo, '.claude', 'suivi.md'), config);
    chemins.push('.claude/suivi.md');
  }
  fs.mkdirSync(path.join(repo, 'specs', 'epics'), { recursive: true });
  for (const [nom, texte] of Object.entries(epics)) fs.writeFileSync(path.join(repo, 'specs', 'epics', nom), texte);
  git(repo, ['add', ...chemins]);
  git(repo, ['commit', '-q', '-m', 'possibilités']);
  return repo;
}

describe('A41 (SKILL-169) — verbe `possibilites`', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('pas de configuration → « aucune configuration », exit 0', () => {
    // ⚠️ Mutation : refuser (exit 1) sans configuration → rouge.
    const repo = depotPossibilites({ config: null });
    const r = lancer(['possibilites', '--main', repo]);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout).toBe('possibilités : aucune configuration (.claude/suivi.md, ## Possibilités)\n');
  });

  it('configuration invalide → exit 1, qui relaie l’erreur', () => {
    // ⚠️ Mutation : traiter une configuration invalide comme absente → exit 0 → rouge.
    const repo = depotPossibilites({ config: '## Possibilités: ../x\n' });
    const r = lancer(['possibilites', '--main', repo]);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain('../x');
  });

  it('dossier déclaré absent du disque → exit 1, qui nomme le chemin', () => {
    // ⚠️ Mutation : retirer la garde `dossierExistant` → `readdirSync` lève un
    // ENOENT brut (qui nomme bien le chemin, mais pas la cause) → rouge.
    const repo = depotPossibilites({ config: '## Possibilités: specs/absent\n' });
    const r = lancer(['possibilites', '--main', repo]);
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/dossier de possibilités introuvable/);
    expect(r.stderr).toContain(path.join(repo, 'specs', 'absent'));
  });

  it('sans filtre : une ligne par possibilité proposable, triées en code unit', () => {
    // ⚠️ Mutation : `localeCompare` (`Zb` avant `ZB`), garder une abandonnée,
    // ou compter `c.md` sans frontmatter → rouge.
    const repo = depotPossibilites();
    const r = lancer(['possibilites', '--main', repo]);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout).toBe('AA · Alpha · un\nEE\nZB\nZZ\nZb\n');
  });

  it('avec `## Filtre: phase=possibilité` : seules celles à `phase: possibilité`', () => {
    // ⚠️ Mutation : ignorer le filtre → `EE` listée → rouge.
    const repo = depotPossibilites({ config: CONFIG_FILTRE });
    const r = lancer(['possibilites', '--main', repo]);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout).toBe('AA · Alpha · un\nZB\nZZ\nZb\n');
  });

  it('aucune proposable → « aucune dans <dossier> », suivi du filtre quand il y en a un', () => {
    // ⚠️ Mutation : imprimer une sortie vide quand aucune n'est proposable, ou
    // taire le filtre (` (filtre phase=rien)`) → rouge.
    const avecFiltre = depotPossibilites({ config: `${CONFIG_POSS}## Filtre: phase=rien\n` });
    const r = lancer(['possibilites', '--main', avecFiltre]);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout).toBe('possibilités : aucune dans specs/epics (filtre phase=rien)\n');
    const sans = depotPossibilites({ epics: { 'c.md': '# rien\n' } });
    const s = lancer(['possibilites', '--main', sans]);
    expect(s.code, s.stderr).toBe(0);
    expect(s.stdout).toBe('possibilités : aucune dans specs/epics\n');
  });
});

describe('A42 (SKILL-169) — `fermer` signale le verdict à recueillir', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  /** Ferme un plan terminé ; vérifie que `git status --porcelain` n'a pas bougé. */
  function fermerAvec({ config, possibilite }) {
    const repo = depotPossibilites({ config });
    const p = planType();
    if (possibilite !== undefined) p.possibilite = possibilite;
    const plan = poserPlan(repo, p);
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home, ...FAITS]);
    const statut = git(repo, ['status', '--porcelain']);
    const r = fermer(plan, repo, home);
    expect(r.code, r.stderr).toBe(0);
    expect(git(repo, ['status', '--porcelain'])).toBe(statut);
    const lignes = r.stdout.trimEnd().split('\n');
    return { r, lignes, ferme: lignes.findIndex((l) => l.startsWith('fermé : ')), repo, home };
  }

  /**
   * Le stdout de `fermer`, rendu comparable d'un dépôt jetable à l'autre :
   * chemins (natif et `file://`) et nom du dépôt et du home remplacés par un
   * jeton, SHA de `main` aussi (chaque dépôt a ses commits).
   */
  function stdoutNormalise({ r, repo, home }) {
    let s = r.stdout;
    for (const [chemin, jeton] of [
      [repo, '<repo>'],
      [home, '<home>'],
    ]) {
      s = s.split(pathToFileURL(chemin).href).join(`file:${jeton}`).split(chemin).join(jeton);
      s = s.split(path.basename(chemin)).join(jeton);
    }
    return s.replace(/\b[0-9a-f]{7,40}\b/g, '<sha>');
  }

  it('plan rattaché + configuration → dernière ligne `verdict à recueillir : <ID>`, après `fermé :`', () => {
    // ⚠️ Mutation : ne pas ajouter la ligne, ou l'imprimer avant `fermé :` → rouge.
    const { lignes, ferme } = fermerAvec({ config: CONFIG_POSS, possibilite: 'AA' });
    expect(ferme).toBeGreaterThan(-1);
    expect(lignes.at(-1)).toBe('verdict à recueillir : AA');
    expect(lignes.indexOf('verdict à recueillir : AA')).toBeGreaterThan(ferme);
  });

  it('plan non rattaché + configuration → `verdict à recueillir : rattachement à choisir`', () => {
    // ⚠️ Mutation : n'imprimer la ligne que pour un plan rattaché, ou y écrire
    // une possibilité devinée (la première du dossier) → rouge.
    const { lignes } = fermerAvec({ config: CONFIG_POSS });
    expect(lignes.at(-1)).toBe('verdict à recueillir : rattachement à choisir');
  });

  it('`possibilite` invalide + configuration → rattachement à choisir ; le plan se ferme quand même', () => {
    // ⚠️ Mutation : refuser la fermeture d'un plan à `possibilite` invalide → rouge.
    const { r, lignes } = fermerAvec({ config: CONFIG_POSS, possibilite: 42 });
    expect(lignes.at(-1)).toBe('verdict à recueillir : rattachement à choisir');
    expect(r.stderr).toMatch(/`possibilite` invalide/);
  });

  it('configuration invalide → aucune ligne verdict, avertissement sur stderr', () => {
    // ⚠️ Mutation : traiter la configuration invalide comme valide (ou taire l'erreur) → rouge.
    const { r } = fermerAvec({ config: '## Possibilités: /abs\n', possibilite: 'AA' });
    expect(r.stdout).not.toMatch(/verdict/);
    expect(r.stderr).toMatch(/avertissement : .*\/abs/);
  });

  for (const possibilite of ['AA', undefined]) {
    it(`pas de configuration (${possibilite ? 'plan rattaché' : 'plan non rattaché'}) → sortie de \`fermer\` inchangée : \`fermé :\` reste la dernière ligne`, () => {
      // ⚠️ Mutation : imprimer `verdict à recueillir` sans configuration → rouge.
      const { r, lignes, ferme } = fermerAvec({ config: null, possibilite });
      expect(r.stdout).not.toMatch(/verdict/);
      expect(ferme).toBe(lignes.length - 1);
    });
  }

  it('pas de configuration → stdout identique octet pour octet, plan rattaché ou non, et égal à celui d’une configuration valide privé de sa ligne de verdict', () => {
    // ⚠️ Mutation : sans configuration, imprimer `rattaché : AA` (ou toute
    // ligne qui dépend de `possibilite`) avant `fermé :` → les deux stdout
    // diffèrent → rouge. Imprimer une ligne de plus sans configuration, quelle
    // qu'elle soit → différent du stdout « configuration valide » sans sa
    // dernière ligne → rouge.
    const rattache = stdoutNormalise(fermerAvec({ config: null, possibilite: 'AA' }));
    const nonRattache = stdoutNormalise(fermerAvec({ config: null }));
    expect(rattache).toBe(nonRattache);
    const avecConfig = stdoutNormalise(fermerAvec({ config: CONFIG_POSS, possibilite: 'AA' }));
    expect(avecConfig.endsWith('verdict à recueillir : AA\n')).toBe(true);
    expect(rattache).toBe(avecConfig.slice(0, -'verdict à recueillir : AA\n'.length));
  });

  it('`possibilite` entourée d’espaces + configuration → l’id rogné', () => {
    // ⚠️ Mutation : rendre la valeur brute de `possibilite` (validée rognée,
    // rendue non rognée) → `verdict à recueillir : AA ` → rouge.
    const { lignes, r } = fermerAvec({ config: CONFIG_POSS, possibilite: ' AA ' });
    expect(r.stdout).toContain('verdict à recueillir : AA\n');
    expect(lignes.at(-1)).toBe('verdict à recueillir : AA');
  });
});

/** Plan déjà fermé : écrit directement en `_termines/`. */
function planFerme(repo, plan, slug = 't') {
  const dir = path.join(repo, '.claude', 'suivi', '_termines');
  fs.mkdirSync(dir, { recursive: true });
  const p = path.join(dir, `${slug}.json`);
  fs.writeFileSync(p, JSON.stringify(plan, null, 2) + '\n');
  return p;
}

function planVerdict(extra = {}) {
  return { sujet: 't', possibilite: 'AA', vagues: [{ id: 'V1', voies: [{ id: 'V1-a', tickets: ['X-01'] }] }], ...extra };
}

/** La phrase du verdict, dans un fichier HORS du dépôt. */
function fichierPhrase(texte) {
  const f = path.join(tmpDir('suivi-phrase-'), 'phrase.txt');
  fs.writeFileSync(f, texte);
  return f;
}

function verdict(repo, plan, { v = 'tenu', phrase = 'ok', extra = [], now = NOW } = {}) {
  return lancer(['verdict', '--plan', plan, '--main', repo, '--verdict', v, '--ligne-depuis', fichierPhrase(phrase), ...extra], undefined, now);
}

function epicDe(repo, nom = 'a.md') {
  return path.join(repo, 'specs', 'epics', nom);
}

/** HEAD et octets du fichier : ce qu'un refus doit laisser intact. */
function etatDisque(repo, fichier) {
  return { head: git(repo, ['rev-parse', 'HEAD']), octets: fs.readFileSync(fichier).toString('base64') };
}

function ligneVerdict(v = 'tenu', phrase = 'ok', sujet = 't', now = NOW) {
  return `- ${dateLocale(now)} · plan « ${sujet} » · ${v} — ${phrase}`;
}

function poserHook(repo, script) {
  const f = path.join(repo, '.git', 'hooks', 'pre-commit');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, script, { mode: 0o755 });
}

describe('A43 (SKILL-169) — verbe `verdict`', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  /** Un refus : exit 1, motif sur stderr, fichier et HEAD intacts. */
  function refuse(r, motif, repo, fichier, avant) {
    expect(r.code, r.stdout).toBe(1);
    expect(r.stderr).toMatch(motif);
    expect(etatDisque(repo, fichier)).toEqual(avant);
  }

  it('nominal, section absente sans `## Pistes` → créée en fin de fichier, un commit `docs(<ID>)` borné au fichier', () => {
    // ⚠️ Mutation : commit sans `--only` / sans pathspec, ou message en
    // `feat(...)`, ou ligne hors format → rouge.
    const repo = depotPossibilites();
    const plan = planFerme(repo, planVerdict());
    const avant = fs.readFileSync(epicDe(repo), 'utf8');
    const commits = Number(git(repo, ['rev-list', '--count', 'HEAD']));
    const r = verdict(repo, plan);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.readFileSync(epicDe(repo), 'utf8')).toBe(`${avant}\n## Verdicts\n\n${ligneVerdict()}\n`);
    expect(Number(git(repo, ['rev-list', '--count', 'HEAD']))).toBe(commits + 1);
    expect(git(repo, ['log', '-1', '--format=%s'])).toBe('docs(AA): verdict plan « t »');
    expect(git(repo, ['show', '--name-only', '--format=', 'HEAD'])).toBe('specs/epics/a.md');
    expect(git(repo, ['status', '--porcelain'])).toBe('');
    const court = git(repo, ['rev-parse', '--short', 'HEAD']);
    expect(r.stdout).toBe(`verdict : specs/epics/a.md · commit ${court}\n`);
  });

  it('section absente, `## Pistes` présente → `## Verdicts` insérée juste avant', () => {
    // ⚠️ Mutation : ajouter la section en fin de fichier (après `## Pistes`) → rouge.
    const repo = depotPossibilites({ epics: { 'a.md': epic('AA', {}, '## Valeur\n\nx\n\n## Pistes\n\n- [ ] p\n') } });
    const plan = planFerme(repo, planVerdict());
    const r = verdict(repo, plan);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.readFileSync(epicDe(repo), 'utf8')).toBe(
      `${epic('AA', {}, '')}## Valeur\n\nx\n\n## Verdicts\n\n${ligneVerdict()}\n\n## Pistes\n\n- [ ] p\n`
    );
  });

  it('section présente suivie d’une autre → ligne ajoutée après sa dernière ligne non vide, lignes existantes intactes', () => {
    // ⚠️ Mutation : insérer en tête de section, ou à la fin du fichier → rouge.
    const existante = '- 2026-01-01 · plan « autre » · partiel — vieux';
    const repo = depotPossibilites({
      epics: { 'a.md': epic('AA', {}, `## Valeur\n\nx\n\n## Verdicts\n\n${existante}\n\n## Pistes\n\n- [ ] p\n`) },
    });
    const plan = planFerme(repo, planVerdict());
    const r = verdict(repo, plan);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.readFileSync(epicDe(repo), 'utf8')).toBe(
      `${epic('AA', {}, '')}## Valeur\n\nx\n\n## Verdicts\n\n${existante}\n${ligneVerdict()}\n\n## Pistes\n\n- [ ] p\n`
    );
  });

  it('`## Verdicts` dans un bloc ```` ``` ```` seulement → ignorée : la section est créée avant la vraie `## Pistes`', () => {
    // ⚠️ Mutation : reconnaître un titre dans un bloc de code clôturé → rouge.
    const corps = '## Valeur\n\n```md\n## Verdicts\n- faux\n```\n\n## Pistes\n\n- [ ] p\n';
    const repo = depotPossibilites({ epics: { 'a.md': epic('AA', {}, corps) } });
    const plan = planFerme(repo, planVerdict());
    const r = verdict(repo, plan);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.readFileSync(epicDe(repo), 'utf8')).toBe(
      `${epic('AA', {}, '')}## Valeur\n\n\`\`\`md\n## Verdicts\n- faux\n\`\`\`\n\n## Verdicts\n\n${ligneVerdict()}\n\n## Pistes\n\n- [ ] p\n`
    );
  });

  it('`## Pistes` dans un bloc `~~~` seulement → ignorée : la section va en fin de fichier', () => {
    // ⚠️ Mutation : ne reconnaître que les clôtures ```` ``` ```` (pas `~~~`) →
    // `## Pistes` du bloc prise pour la vraie, `## Verdicts` insérée dans le bloc → rouge.
    const corps = '## Valeur\n\n~~~\n## Pistes\n~~~\n';
    const repo = depotPossibilites({ epics: { 'a.md': epic('AA', {}, corps) } });
    const plan = planFerme(repo, planVerdict());
    const r = verdict(repo, plan);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.readFileSync(epicDe(repo), 'utf8')).toBe(`${epic('AA', {}, corps)}\n## Verdicts\n\n${ligneVerdict()}\n`);
  });

  it('fichier CRLF → CRLF conservé sur toutes les lignes', () => {
    // ⚠️ Mutation : écrire la ligne avec `\n` en dur → rouge.
    const repo = depotPossibilites();
    const plan = planFerme(repo, planVerdict({ possibilite: 'ZZ' }));
    const r = verdict(repo, plan);
    expect(r.code, r.stderr).toBe(0);
    const texte = fs.readFileSync(epicDe(repo, 'b.md'), 'utf8');
    expect(texte).toContain(`\r\n## Verdicts\r\n\r\n${ligneVerdict()}\r\n`);
    expect(texte.replace(/\r\n/g, '')).not.toContain('\n');
    expect(git(repo, ['status', '--porcelain'])).toBe('');
  });

  it('phrase lue par `--ligne-depuis` : `"`, `$`, backquote, et `--` en tête → écrite telle quelle', () => {
    // ⚠️ Mutation : passer la phrase par un argument shell / la rogner de son `--` → rouge.
    const phrase = '--"$HOME" et `x` · a — b';
    const repo = depotPossibilites();
    const plan = planFerme(repo, planVerdict());
    const r = verdict(repo, plan, { phrase: `${phrase}\n` });
    expect(r.code, r.stderr).toBe(0);
    expect(fs.readFileSync(epicDe(repo), 'utf8')).toContain(`${ligneVerdict('tenu', phrase)}\n`);
  });

  it('un AUTRE fichier modifié et indexé → hors du commit, et reste indexé', () => {
    // ⚠️ Mutation : `git commit` sans `--only` → `notes.txt` part dans le commit → rouge.
    const repo = depotPossibilites();
    fs.writeFileSync(path.join(repo, 'notes.txt'), 'v1\n');
    git(repo, ['add', 'notes.txt']);
    git(repo, ['commit', '-q', '-m', 'notes']);
    fs.writeFileSync(path.join(repo, 'notes.txt'), 'v2\n');
    git(repo, ['add', 'notes.txt']);
    const plan = planFerme(repo, planVerdict());
    const r = verdict(repo, plan);
    expect(r.code, r.stderr).toBe(0);
    expect(git(repo, ['show', '--name-only', '--format=', 'HEAD'])).toBe('specs/epics/a.md');
    expect(git(repo, ['diff', '--cached', '--name-only'])).toBe('notes.txt');
  });

  it('plan non rattaché + `--possibilite` proposable → écrit', () => {
    // ⚠️ Mutation : ignorer `--possibilite` (n'accepter que la clé du plan) →
    // « plan non rattaché » → rouge ; committer sous l'id d'une autre
    // possibilité → sujet de commit faux → rouge.
    const repo = depotPossibilites({ config: CONFIG_FILTRE });
    const plan = planFerme(repo, planVerdict({ possibilite: undefined }));
    const r = verdict(repo, plan, { extra: ['--possibilite', 'ZZ'] });
    expect(r.code, r.stderr).toBe(0);
    expect(git(repo, ['log', '-1', '--format=%s'])).toBe('docs(ZZ): verdict plan « t »');
  });

  for (const [cas, config, id] of [
    ['hors filtre', CONFIG_FILTRE, 'EE'],
    ['abandonnée', CONFIG_POSS, 'DD'],
  ]) {
    it(`plan non rattaché + \`--possibilite\` non proposable (${cas}) → refus`, () => {
      // ⚠️ Mutation : n'exiger qu'une possibilité (pas proposable) pour `--possibilite` → rouge.
      const repo = depotPossibilites({ config });
      const plan = planFerme(repo, planVerdict({ possibilite: undefined }));
      const fichier = epicDe(repo, id === 'EE' ? 'e.md' : 'd.md');
      const avant = etatDisque(repo, fichier);
      refuse(verdict(repo, plan, { extra: ['--possibilite', id] }), new RegExp(id), repo, fichier, avant);
    });
  }

  it('plan rattaché à une possibilité abandonnée depuis, sans `--possibilite` → écrit', () => {
    // ⚠️ Mutation : exiger « proposable » pour la clé du plan → rouge.
    const repo = depotPossibilites({ config: CONFIG_FILTRE });
    const plan = planFerme(repo, planVerdict({ possibilite: 'DD' }));
    const r = verdict(repo, plan);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.readFileSync(epicDe(repo, 'd.md'), 'utf8')).toContain(ligneVerdict());
  });

  it('`--possibilite` contraire à la clé du plan → refus qui nomme les deux', () => {
    // ⚠️ Mutation : laisser `--possibilite` l'emporter en silence → rouge.
    const repo = depotPossibilites();
    const plan = planFerme(repo, planVerdict());
    const avant = etatDisque(repo, epicDe(repo, 'b.md'));
    const r = verdict(repo, plan, { extra: ['--possibilite', 'ZZ'] });
    refuse(r, /ZZ/, repo, epicDe(repo, 'b.md'), avant);
    expect(r.stderr).toMatch(/AA/);
  });

  it('refus : fichier de possibilité modifié avant l’appel', () => {
    // ⚠️ Mutation : retirer la garde `status --porcelain` → la modification
    // de l'utilisateur part dans le commit du verdict → rouge.
    const repo = depotPossibilites();
    const plan = planFerme(repo, planVerdict());
    fs.appendFileSync(epicDe(repo), 'modif locale\n');
    const avant = etatDisque(repo, epicDe(repo));
    refuse(verdict(repo, plan), /modifié ou non suivi/, repo, epicDe(repo), avant);
  });

  it('refus : working tree en CRLF sur un index en LF, que `git status` dit propre — aucun commit qui réécrit tout le fichier', () => {
    // ⚠️ Mutation : ne garder que `status --porcelain` comme garde (retirer la
    // comparaison `hash-object` / blob de l'index) → `commit --only` rejoue le
    // working tree CRLF, le commit réécrit chaque ligne du fichier, exit 0 → rouge.
    // État réel de whereismycard : `git ls-files --eol specs/epics/` y compte
    // 16 fichiers `i/lf w/crlf`, `git status --porcelain` vide.
    const repo = depotPossibilites();
    const plan = planFerme(repo, planVerdict());
    const rel = 'specs/epics/a.md';
    fs.rmSync(epicDe(repo));
    git(repo, ['-c', 'core.autocrlf=true', 'checkout', '--', rel]);
    // mtime dans le passé, puis rafraîchi sous autocrlf : stat enregistré, hors
    // de la fenêtre « racy git » — `status` ne relira jamais le contenu.
    const passe = new Date('2020-01-01T00:00:00Z');
    fs.utimesSync(epicDe(repo), passe, passe);
    git(repo, ['-c', 'core.autocrlf=true', 'update-index', '--refresh']);
    expect(git(repo, ['status', '--porcelain'])).toBe('');
    expect(git(repo, ['ls-files', '--eol', rel])).toMatch(/i\/lf\s+w\/crlf/);
    const avant = etatDisque(repo, epicDe(repo));
    const r = verdict(repo, plan);
    refuse(r, /différent de sa version indexée/, repo, epicDe(repo), avant);
    expect(r.stderr).toContain(rel);
    expect(git(repo, ['status', '--porcelain'])).toBe('');
  });

  it('plan rattaché à une `possibilite` entourée d’espaces → l’id rogné : écrit, sans `--possibilite`', () => {
    // ⚠️ Mutation : rendre la valeur brute de `possibilite` (validée rognée,
    // rendue non rognée) → « possibilité introuvable : … AA  » → rouge.
    const repo = depotPossibilites();
    const plan = planFerme(repo, planVerdict({ possibilite: 'AA ' }));
    const r = verdict(repo, plan);
    expect(r.code, r.stderr).toBe(0);
    expect(git(repo, ['log', '-1', '--format=%s'])).toBe('docs(AA): verdict plan « t »');
    // La reprise avec l'id rogné ne contredit pas le rattachement.
    const autre = depotPossibilites();
    const r2 = verdict(autre, planFerme(autre, planVerdict({ possibilite: 'AA ' })), { extra: ['--possibilite', 'AA'] });
    expect(r2.code, r2.stderr).toBe(0);
  });

  it('refus : plan hors `_termines/`, `.prev.json` ou `.draft.json` en `_termines/`, plan d’un autre dépôt', () => {
    // ⚠️ Mutation : ne pas lier `--plan` à `--main`, ou accepter une `.prev.json` → rouge.
    const repo = depotPossibilites();
    const avant = etatDisque(repo, epicDe(repo));
    const ouvert = path.join(repo, '.claude', 'suivi', 't.json');
    fs.writeFileSync(ouvert, JSON.stringify(planVerdict()));
    refuse(verdict(repo, ouvert), /plan fermé de ce dépôt/, repo, epicDe(repo), avant);
    for (const slug of ['t.prev', 't.draft']) {
      refuse(verdict(repo, planFerme(repo, planVerdict(), slug)), /plan fermé de ce dépôt/, repo, epicDe(repo), avant);
    }
    const autre = depotPossibilites();
    refuse(verdict(repo, planFerme(autre, planVerdict())), /plan fermé de ce dépôt/, repo, epicDe(repo), avant);
  });

  it('refus : plan introuvable', () => {
    // ⚠️ Mutation : lire le plan par `readFileSync` sans `lireSiExiste` →
    // ENOENT brut, message sans « plan introuvable » → rouge.
    const repo = depotPossibilites();
    const avant = etatDisque(repo, epicDe(repo));
    refuse(verdict(repo, path.join(repo, '.claude', 'suivi', '_termines', 'absent.json')), /plan introuvable/, repo, epicDe(repo), avant);
  });

  for (const sujet of ['t\nu', 'a » b']) {
    it(`refus : sujet ${JSON.stringify(sujet)} (saut de ligne ou \`»\`)`, () => {
      // ⚠️ Mutation : retirer la garde du sujet → ligne et sujet de commit cassés → rouge.
      const repo = depotPossibilites();
      const avant = etatDisque(repo, epicDe(repo));
      refuse(verdict(repo, planFerme(repo, planVerdict({ sujet }))), /sujet/, repo, epicDe(repo), avant);
    });
  }

  it('refus : pas de configuration ; configuration invalide', () => {
    // ⚠️ Mutation : traiter l'absence de configuration comme « aucune
    // possibilité » sans refuser, ou une configuration invalide comme absente
    // (message sans la valeur `../x`) → rouge.
    const sans = depotPossibilites({ config: null });
    const a = etatDisque(sans, epicDe(sans));
    refuse(verdict(sans, planFerme(sans, planVerdict())), /aucune configuration de possibilités/, sans, epicDe(sans), a);
    const invalide = depotPossibilites({ config: '## Possibilités: ../x\n' });
    const b = etatDisque(invalide, epicDe(invalide));
    refuse(verdict(invalide, planFerme(invalide, planVerdict())), /\.\.\/x/, invalide, epicDe(invalide), b);
  });

  it('refus : plan non rattaché sans `--possibilite`', () => {
    // ⚠️ Mutation : deviner la possibilité (la première proposable du dossier)
    // au lieu de refuser → ligne écrite dans `a.md`, HEAD avancé → rouge.
    const repo = depotPossibilites();
    const avant = etatDisque(repo, epicDe(repo));
    refuse(verdict(repo, planFerme(repo, planVerdict({ possibilite: undefined }))), /plan non rattaché : passe --possibilite/, repo, epicDe(repo), avant);
  });

  it('refus : id introuvable — nomme l’id et le dossier', () => {
    // ⚠️ Mutation : retomber sur le premier fichier du dossier quand l'id est
    // introuvable → ligne écrite dans `a.md`, HEAD avancé → rouge ; message
    // sans le dossier → rouge.
    const repo = depotPossibilites();
    const avant = etatDisque(repo, epicDe(repo));
    const r = verdict(repo, planFerme(repo, planVerdict({ possibilite: 'NOPE' })));
    refuse(r, /NOPE/, repo, epicDe(repo), avant);
    expect(r.stderr).toContain('specs/epics');
  });

  it('refus : deux fichiers au même id — les nomme', () => {
    // ⚠️ Mutation : prendre le premier fichier trouvé → rouge.
    const repo = depotPossibilites({ epics: { ...EPICS, 'h.md': epic('AA', { phase: 'possibilité' }) } });
    const avant = etatDisque(repo, epicDe(repo));
    const r = verdict(repo, planFerme(repo, planVerdict()));
    refuse(r, /a\.md/, repo, epicDe(repo), avant);
    expect(r.stderr).toMatch(/h\.md/);
  });

  it('refus : `--verdict bof` — le message liste les quatre valeurs', () => {
    // ⚠️ Mutation : accepter toute valeur de `--verdict` → ligne « bof » écrite
    // et commitée → rouge ; message qui ne liste pas les quatre → rouge.
    const repo = depotPossibilites();
    const avant = etatDisque(repo, epicDe(repo));
    const r = verdict(repo, planFerme(repo, planVerdict()), { v: 'bof' });
    refuse(r, /bof/, repo, epicDe(repo), avant);
    for (const v of ['tenu', 'partiel', 'pas tenu', 'trop tôt']) expect(r.stderr).toContain(v);
  });

  it('refus : phrase vide, multi-ligne, ou fichier illisible', () => {
    // ⚠️ Mutation : ne pas rogner avant le contrôle, ou accepter `\n` → rouge.
    const repo = depotPossibilites();
    const plan = planFerme(repo, planVerdict());
    const avant = etatDisque(repo, epicDe(repo));
    refuse(verdict(repo, plan, { phrase: '  \n' }), /vide/, repo, epicDe(repo), avant);
    refuse(verdict(repo, plan, { phrase: 'a\nb\n' }), /saut de ligne/, repo, epicDe(repo), avant);
    const absent = path.join(tmpDir('suivi-phrase-'), 'absent.txt');
    refuse(
      lancer(['verdict', '--plan', plan, '--main', repo, '--verdict', 'tenu', '--ligne-depuis', absent], undefined, NOW),
      /illisible/,
      repo,
      epicDe(repo),
      avant
    );
  });

  it('rejouer avec l’horloge avancée d’un jour → refus « déjà consigné », une seule ligne', () => {
    // ⚠️ Mutation : clé anti-doublon datée → seconde ligne écrite → rouge.
    const repo = depotPossibilites();
    const plan = planFerme(repo, planVerdict());
    expect(verdict(repo, plan).code).toBe(0);
    const avant = etatDisque(repo, epicDe(repo));
    const lendemain = new Date(new Date(NOW).getTime() + 24 * 3600 * 1000).toISOString();
    refuse(verdict(repo, plan, { now: lendemain, v: 'partiel' }), /verdict déjà consigné/, repo, epicDe(repo), avant);
    expect(fs.readFileSync(epicDe(repo), 'utf8').split('\n').filter((l) => l.includes('plan « t »'))).toHaveLength(1);
  });

  it('hook `pre-commit` qui sort 1 → exit 1, fichier restauré octet pour octet, HEAD inchangé', () => {
    // ⚠️ Mutation : ne pas restaurer le fichier sur un commit en échec → rouge.
    const repo = depotPossibilites();
    poserHook(repo, '#!/bin/sh\necho "hook refuse" >&2\nexit 1\n');
    const plan = planFerme(repo, planVerdict());
    const avant = etatDisque(repo, epicDe(repo));
    refuse(verdict(repo, plan), /hook refuse/, repo, epicDe(repo), avant);
    expect(git(repo, ['status', '--porcelain'])).toBe('');
  });

  it('hook `pre-commit` qui réécrit le fichier puis sort 0 → exit 0, ligne d’avertissement', () => {
    // ⚠️ Mutation : ne pas relire `status` après le commit → avertissement absent → rouge.
    const repo = depotPossibilites();
    poserHook(repo, '#!/bin/sh\nprintf "retouche\\n" >> specs/epics/a.md\nexit 0\n');
    const plan = planFerme(repo, planVerdict());
    const r = verdict(repo, plan);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/^verdict : specs\/epics\/a\.md · commit [0-9a-f]+\n/);
    expect(r.stdout).toContain('avertissement : specs/epics/a.md modifié par un hook pendant le commit\n');
  });
});
