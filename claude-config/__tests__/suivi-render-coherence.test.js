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
  cheminHorsDepot,
  maquettesDuPlan,
  causeDuPull,
  etrangersALaVoie,
  VOIES_ACTIVES_MAX,
  ORDRE_RAISONS,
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

// SKILL-213 : chaque ticket porte son `file` (le backlog réel le fait pour tous) —
// `specs/<id minuscule>.md`, sauf si `fichiers` en nomme un autre (spec déplacée).
function backlogDe(statuts, fichiers = {}) {
  return Object.entries(statuts).map(([id, status]) => ({ id, status, file: fichiers[id] ?? `specs/${id.toLowerCase()}.md` }));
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
    // SKILL-213 : les quatre clés neuves valent `null` / `{}` sur une page d'avant le ticket.
    // SKILL-214 : `gestesFaits` vaut `[]` sur une page d'avant le ticket.
    expect(lireEtatPrecedent(html)).toEqual({
      sha: '3726cfef',
      borne: null,
      enAttente: [],
      faites: [],
      ecartes: [],
      lancables: null,
      lancablesBorne: null,
      datesWip: {},
      datesFin: {},
      gestesFaits: [],
      // SKILL-231 : les trois données neuves valent `[]` sur une page d'avant le ticket.
      escaladees: [],
      aRevoir: [],
      recouvrements: [],
    });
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
      lancables: null,
      lancablesBorne: null,
      datesWip: {},
      datesFin: {},
      gestesFaits: [],
      // SKILL-231 : les trois données neuves valent `[]` sur une page d'avant le ticket.
      escaladees: [],
      aRevoir: [],
      recouvrements: [],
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

function ecrireBacklog(repo, statuts, fichiers = {}) {
  fs.writeFileSync(path.join(repo, 'backlog.json'), JSON.stringify({ tickets: backlogDe(statuts, fichiers) }, null, 2) + '\n');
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
    // ⚠️ Mutation : rétablir une section « DÉRIVES   signalées, jamais corrigées
    // seules » dans le bloc → rouge (la page ne compose plus ce titre depuis
    // SKILL-211 : les dérives vivent dans le bandeau d'anomalies).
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

  it('le sous-titre de À LANCER est le compte des voies lançables, une session par voie', () => {
    // Remplace « le sous-titre de MAINTENANT… » (section disparue, SKILL-163).
    // Réécrit par SKILL-211 : « À lancer » ne porte plus que les voies
    // `lancable` (P1) — le compte des « voies libres » (qui inclut les voies
    // humaines et sans commande) y mentirait (P7). La forme suit la page :
    // `pluriel(lancables.length, 'voie') + ' · une session par voie'`.
    // ⚠️ Mutation : rétablir « À LANCER   2 voies libres · … » dans le bloc → rouge.
    const l = lignes.find((x) => x.startsWith('À LANCER'));
    expect(l, 'pas de section À LANCER dans le bloc').toBeDefined();
    expect(l).toMatch(/^À LANCER\s+\d+ voies? · une session par voie$/);
    expect(html).toContain("' · une session par voie'");
  });

  it('les notes et raisons que le bloc montre sont celles que la page compose', () => {
    // Remplace « une rangée de voie finit sur son marqueur » (SKILL-163).
    // SKILL-211 : « ← TOI, geste humain » disparaît au profit de « ✋ à toi »
    // (P4 : violet et ✋, jamais le rouge d'une panne), des deux côtés.
    // Réécrit par SKILL-212 : la carte de voie est compacte (identifiant, titre,
    // libellé d'état, tickets, « → débloque », fichiers) — la session d'une voie
    // n'a plus qu'un domicile, « En cours » (P2) ; l'attente se dit une fois,
    // sous la vague ⏸ (« attend » + ses prérequis directs non faits), jamais
    // répétée sur chaque carte de voie ; une voie bloquée dit sa raison.
    // ⚠️ Mutation : écrire « PRECON-06 bloqué » comme raison dans le bloc, ou
    // rétablir « conv « … » » sous une carte de voie → rouge.
    expect(bloc).toContain('✋ à toi');
    expect(html).toContain("'✋ à toi'");
    expect(bloc).not.toContain('← TOI');
    expect(html).not.toContain('← TOI');
    expect(bloc).toMatch(/session « [^»]+ »/);
    expect(html).toContain("'session « '");
    expect(bloc).not.toMatch(/conv « /);
    expect(html).not.toContain("'conv « '");
    // L'attente d'une vague ⏸ : « attend » suivi de ses prérequis directs.
    expect(lignes.some((l) => /⏸ V\d+ .* — attend V\d/.test(l)), 'le bloc ne montre aucune vague ⏸ et ce qu’elle attend').toBe(true);
    expect(html).toContain("'attend ' + vg.attend.join(', ')");
    // La raison d'une voie bloquée, de `raisonBloquee`.
    expect(lignes.some((l) => /⊘ bloquée/.test(l)), 'le bloc ne montre aucune voie ⊘ bloquée').toBe(true);
    expect(bloc).not.toMatch(/PRECON-06 bloqué/);
    // La commande d'annulation est celle du skill, recopiable.
    expect(bloc).toContain('/suivi --annuler');
  });

  it('(SKILL-207) l’en-tête du bloc nomme la maquette, le bandeau d’anomalies la maquette introuvable, et la page compose « maquette : »', () => {
    // SKILL-211 : la section DÉRIVES a quitté la page ; la dérive « maquette
    // introuvable : … » vit dans le bandeau d'anomalies, au-dessus de MAINTENANT.
    // ⚠️ Mutation : retirer « · maquette : référence » de la ligne d'en-tête du
    // bloc, ou la ligne « maquette introuvable : … » du bandeau d'anomalies → rouge.
    expect(bloc).toContain('maquette : référence');
    expect(bloc).toContain('maquette introuvable : ');
    expect(html).toContain("'maquette : '");
  });

  it('(SKILL-212) le bloc montre une vague faite en une ligne, « tout déplier », et l’historique d’alertes replié', () => {
    // ⚠️ Mutation : rétablir « ▸ déplier les vagues faites » dans le bloc → rouge.
    expect(bloc).toContain('tout déplier');
    expect(html).toContain("'▸ tout déplier'");
    expect(bloc).not.toContain('déplier les vagues faites');
    expect(lignes.some((l) => /▸ V\d+ +✓ .* · \d+ tickets?/.test(l)), 'le bloc ne montre aucune vague faite en une ligne').toBe(true);
    expect(bloc).toContain('sur du travail fait');
    expect(html).toContain(' sur du travail fait');
  });

  it('(SKILL-212, finding 2) la légende du bloc est celle du pied de page.html, et « fait » s’y dit ✓, jamais ✔', () => {
    // Un état, une forme : la frise, la ligne de vague faite et la carte de voie
    // disent « fait » par ✓ ; la puce de ticket et la légende aussi.
    // ⚠️ Mutation : rétablir « PRECON-05 ✔ » ou « ✔ fait » dans le bloc → rouge.
    const legende = (html.replace(/\r\n/g, '\n').match(/<footer>\s*<span>([^<]*)<\/span>/) || [])[1];
    expect(legende, 'pas de légende en pied de page.html').toBeDefined();
    expect(lignes[lignes.length - 1].startsWith(legende), 'la dernière ligne du bloc n’est pas la légende du pied').toBe(true);
    expect(bloc).not.toContain('✔');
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

  // SKILL-231 — recalé, motif admis par la spec : cette fixture compte 3 voies `▶`
  // (V1-c, V1-d et V3-b) ET 4 voies lançables sans la limite — plus de 3 commandes
  // actives. Avec la limite, V1-a et V1-b sont « en attente d'une voie libre » ; le
  // cas d'origine (commande active, sans raison) se rejoue sur la MÊME fixture
  // privée de ses deux `▶` par ticket (`libre`), dont la limite laisse passer V1-a
  // et V1-b.
  const libre = deriverEtat({
    plan: planCommandes(),
    backlog: backlogTitre({ ...STATUTS_COMMANDES, 'C-1': ['shipped'], 'I-1': ['shipped'] }),
    conversations: [],
    faites: [],
  });

  it('voie `todo, todo` libre → commande des deux ids, active, sans raison (et bridée quand 3 voies sont déjà `▶`)', () => {
    // ⚠️ Mutation : ne jamais poser `commandeActive` (toujours false) → rouge.
    expect(voie(libre, 'V1-a')).toMatchObject({ commande: '/sdd-run-lot A-1 A-2', commandeActive: true, raison: null });
    expect(voie(e, 'V1-a')).toMatchObject({
      commande: '/sdd-run-lot A-1 A-2',
      commandeActive: false,
      raison: "en attente d'une voie libre (V1-c, V1-d, V3-b en cours, au plus 3)",
    });
  });

  it('voie `shipped, todo, maturing` → les deux derniers ids, dans l’ordre de la voie', () => {
    // ⚠️ Mutation : ne pas exclure `shipped` → rouge.
    expect(voie(libre, 'V1-b')).toMatchObject({ commande: '/sdd-run-lot B-2 B-3', commandeActive: true });
    expect(voie(e, 'V1-b')).toMatchObject({ commande: '/sdd-run-lot B-2 B-3', commandeActive: false });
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
    // SKILL-213 : l'entrée gagne `fichier` (`null` ici : le backlog de la fixture n'a pas de `file`).
    expect(voie(e, 'V1-a').tickets).toEqual([
      { id: 'A-1', statut: 'todo', titre: 'Titre A1', fichier: null },
      { id: 'A-2', statut: 'todo', titre: null, fichier: null },
    ]);
    expect(voie(e, 'V1-f').tickets[1]).toEqual({ id: 'NOPE-1', statut: null, titre: null, fichier: null });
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
    // SKILL-213 : chaque entrée gagne `fichier` (`null` : pas de `file` dans cette fixture).
    expect(e.horsVagues).toEqual([
      { id: 'GROWTH-15', statut: 'todo', titre: 'Croissance', fichier: null },
      { id: 'PRICE-16 (non urgent)', statut: null, titre: null, fichier: null },
    ]);
    const avecPrix = deriverEtat({ plan, backlog: backlogTitre({ 'PRICE-16': ['wont', 'Prix'] }) });
    expect(avecPrix.horsVagues[1]).toEqual({ id: 'PRICE-16 (non urgent)', statut: 'wont', titre: 'Prix', fichier: null });
    expect(deriverEtat({ plan, backlog: null }).horsVagues[0]).toEqual({ id: 'GROWTH-15', statut: null, titre: null, fichier: null });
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

  it('(réécrit par SKILL-214) `voies` absent → accepté : `voies` est facultatif, la nature se déduit `regle`', () => {
    // Avant SKILL-214, `{ texte: 'x' }` était refusé (« `voies` doit citer au
    // moins une voie ») ; `voies` devient facultatif (specs/skill-214.md,
    // Portée 1), et la nature déduite d'une alerte sans voie est `regle` (A79).
    // ⚠️ Mutation : exiger `voies` dans validerAlertes → rouge.
    expect(() => lirePlan(avecAlertes([{ texte: 'x' }]))).not.toThrow();
  });

  for (const [cas, alerte, motif] of [
    ['`voies` vide', { texte: 'x', voies: [] }, /alerte n° 1/],
    ['id de voie inconnu', { texte: 'x', voies: ['V9-z'] }, /V9-z/],
    ['id de VAGUE (pas une voie)', { texte: 'x', voies: ['V1'] }, /V1/],
    ['`texte` vide', { texte: '', voies: ['V1-b'] }, /alerte n° 1/],
    ['`texte` absent', { voies: ['V1-b'] }, /alerte n° 1/],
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
    // SKILL-214 : `etatAvant` porte aussi `gestesFaits` (Portée 2, les trois sites).
    expect(d.etatAvant).toEqual({ enAttente: [], faites: ['V1-a'], ecartes: [], gestesFaits: [] });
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
    expect(d.etatAvant).toEqual({ enAttente: [], faites: [], ecartes: [], gestesFaits: [] });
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
    expect(d.etatAvant).toEqual({ enAttente: [], faites: ['V1-a'], ecartes: [], gestesFaits: [] });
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

  it('(réécrit par SKILL-211) `boutonCopier(` a exactement deux appelants, dans `blocMaintenant` : la commande d’une voie lançable, l’étape `/…` d’une voie humaine', () => {
    // SKILL-211 (D1) : la copie d'une étape `/…` de voie humaine, découpée par
    // `decouperCommande`, fait un second appelant ; la commande d'une voie
    // `lancable` n'a qu'un domicile, « À lancer » (P2). Aucun autre site.
    // ⚠️ Mutation : appeler `boutonCopier` hors de ces deux sites (par ex. dans
    // une carte de « Vagues », ou pour un geste de `gestesHumains`) → rouge.
    const appels = [...script.matchAll(/(?<!function )boutonCopier\(/g)].map((m) => m.index);
    expect(appels.length, 'boutonCopier doit avoir exactement deux appelants').toBe(2);
    expect(script).toMatch(/function boutonCopier\(/);
    const debut = script.search(/^[ \t]*function blocMaintenant\(/m);
    expect(debut, 'page.html ne déclare pas `function blocMaintenant(`').toBeGreaterThan(-1);
    const fin = debut + fonctionDe(script, 'blocMaintenant').length;
    const sites = appels
      .map((i) => {
        expect(i > debut && i < fin, 'appel de boutonCopier hors de blocMaintenant').toBe(true);
        return script.lastIndexOf('decouperCommande(', i) > script.lastIndexOf('lancables.forEach(', i) ? 'etape' : 'lancable';
      })
      .sort();
    expect(sites).toEqual(['etape', 'lancable']);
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

// ---------------------------------------------------------------------------
// A44 à A50 — SKILL-207 (specs/skill-207.md, § Tests) : maquettes cliquables.
// Clé facultative `maquettes` au niveau du plan, `[{ titre, chemin }]`, chemin
// relatif au checkout `main` ; rendue en lien dans l'en-tête de la page,
// DÉCORATIVE (régime de `possibilite`, jamais celui d'`alertes`) : une entrée
// invalide ou un fichier absent → avertissement et dérive, jamais une `Error`.
// ---------------------------------------------------------------------------

describe('A44 (SKILL-207) — cheminHorsDepot, la garde de chemin partagée', () => {
  it('relatif qui reste dans le dépôt → `null`', () => {
    // ⚠️ Mutation : traiter tout chemin à `/` comme absolu → rouge.
    expect(cheminHorsDepot('design-preview/x.html')).toBeNull();
    expect(cheminHorsDepot('a/../x.html')).toBeNull();
  });

  for (const v of ['/x.html', 'C:/x.html', 'C:x.html', '\\\\serveur\\x.html']) {
    it(`« ${v} » → 'absolu'`, () => {
      // ⚠️ Mutation : retirer `path.win32.isAbsolute` (UNC accepté) ou
      // `/^[A-Za-z]:/` (`C:x.html` accepté) de la garde → rouge.
      expect(cheminHorsDepot(v)).toBe('absolu');
    });
  }

  for (const v of ['../x.html', 'a/../../x.html', '..\\x.html']) {
    it(`« ${v} » → 'sort du dépôt'`, () => {
      // ⚠️ Mutation : ne pas normaliser avant de tester le préfixe `../` → rouge
      // sur `a/../../x.html`.
      expect(cheminHorsDepot(v)).toBe('sort du dépôt');
    });
  }

  it('non-régression : `configPossibilites` garde ses messages exacts', () => {
    // ⚠️ Mutation : faire porter à `configPossibilites` le motif brut de
    // `cheminHorsDepot` au lieu de ses messages → rouge.
    expect(configPossibilites('## Possibilités: /abs\n').erreur).toBe(
      '## Possibilités : « /abs » est un chemin absolu — un chemin relatif au dépôt est attendu'
    );
    expect(configPossibilites('## Possibilités: ../x\n').erreur).toBe(
      '## Possibilités : « ../x » sort du dépôt — un chemin relatif au dépôt est attendu'
    );
  });
});

describe('A45 (SKILL-207) — maquettesDuPlan et lirePlan : la clé `maquettes`, décorative', () => {
  const avec = (maquettes) => ({ ...planType(), maquettes });
  /** `lirePlan` ne lève JAMAIS sur `maquettes` : on le constate à chaque cas. */
  function lu(maquettes) {
    let r;
    expect(() => {
      r = lirePlan(JSON.stringify(avec(maquettes)));
    }).not.toThrow();
    return r;
  }

  it('clé absente → `{ valides: [], invalides: [] }`, aucun avertissement', () => {
    // ⚠️ Mutation : signaler l'absence de la clé → rouge.
    expect(maquettesDuPlan(planType())).toEqual({ valides: [], invalides: [] });
    expect(lirePlan(JSON.stringify(planType())).avertissements).toEqual([]);
  });

  it('deux entrées valides → deux `valides` rognées, dans l’ordre du plan, aucun avertissement', () => {
    // ⚠️ Mutation : retirer `chemin` de CLES_PLAN → « clé inconnue » → rouge ;
    // ne pas rogner → rouge.
    const m = [
      { titre: ' référence ', chemin: ' design-preview/a.html ' },
      { titre: 'v2', chemin: 'design-preview/b.html' },
    ];
    expect(maquettesDuPlan(avec(m))).toEqual({
      valides: [
        { titre: 'référence', chemin: 'design-preview/a.html' },
        { titre: 'v2', chemin: 'design-preview/b.html' },
      ],
      invalides: [],
    });
    expect(lu(m).avertissements).toEqual([]);
  });

  it('clé chaîne → un invalide `clé \\`maquettes\\` invalide`, aucune valide', () => {
    // ⚠️ Mutation : lever une `Error` sur une clé `maquettes` mal formée → rouge.
    expect(maquettesDuPlan(avec('design-preview/a.html'))).toEqual({
      valides: [],
      invalides: ['maquette invalide : clé `maquettes` invalide'],
    });
    expect(lu('design-preview/a.html').avertissements).toContain('maquette invalide : clé `maquettes` invalide');
  });

  for (const [nom, entree] of [
    ['entrée chaîne', 'design-preview/a.html'],
    ['entrée tableau', ['référence', 'design-preview/a.html']],
    ['entrée sans `titre`', { chemin: 'design-preview/a.html' }],
    ['`titre` fait d’espaces', { titre: '   ', chemin: 'design-preview/a.html' }],
    ['`chemin` vide', { titre: 'référence', chemin: '' }],
  ]) {
    it(`${nom} → un invalide nommant \`n° 2\`, la valide gardée`, () => {
      // ⚠️ Mutation : accepter une entrée qui n'est pas un objet `{ titre, chemin }`
      // à chaînes non vides → rouge.
      const m = [{ titre: 'ok', chemin: 'design-preview/ok.html' }, entree];
      const r = maquettesDuPlan(avec(m));
      expect(r.valides).toEqual([{ titre: 'ok', chemin: 'design-preview/ok.html' }]);
      expect(r.invalides).toEqual(['maquette invalide : n° 2']);
      expect(lu(m).avertissements).toContain('maquette invalide : n° 2');
    });
  }

  for (const [chemin, motif] of [
    ['/x.html', 'absolu'],
    ['C:/x.html', 'absolu'],
    ['../x.html', 'sort du dépôt'],
  ]) {
    it(`chemin « ${chemin} » → invalide « ${motif} »`, () => {
      // ⚠️ Mutation : ne pas appeler `cheminHorsDepot` sur une maquette → rouge.
      const m = [{ titre: 'référence', chemin }];
      const attendu = `maquette invalide : n° 1 — « ${chemin} » ${motif}`;
      expect(maquettesDuPlan(avec(m))).toEqual({ valides: [], invalides: [attendu] });
      expect(lu(m).avertissements).toContain(attendu);
    });
  }

  it('titres `page` et `page ` → le second invalide « en double », le premier gardé', () => {
    // ⚠️ Mutation-témoin : retirer le `trim` de la comparaison d'unicité →
    // rouge sur ce seul cas.
    const m = [
      { titre: 'page', chemin: 'design-preview/a.html' },
      { titre: 'page ', chemin: 'design-preview/b.html' },
    ];
    const r = maquettesDuPlan(avec(m));
    expect(r.valides).toEqual([{ titre: 'page', chemin: 'design-preview/a.html' }]);
    expect(r.invalides).toEqual(['maquette invalide : n° 2 — titre « page » en double']);
    expect(lu(m).avertissements).toContain('maquette invalide : n° 2 — titre « page » en double');
  });
});

describe('A46 (SKILL-207) — mouvements : la ligne `maquettes`', () => {
  const M1 = { titre: 'référence', chemin: 'design-preview/a.html' };
  const M2 = { titre: 'v2', chemin: 'design-preview/b.html' };
  function avec(maquettes, f = () => {}) {
    const p = planType();
    if (maquettes) p.maquettes = maquettes;
    f(p);
    return p;
  }

  it('ajout → `maquettes : +1 −0`', () => {
    // ⚠️ Mutation : ne pas comparer `maquettes` → aucune ligne → rouge.
    expect(mouvements(avec(null), avec([M1]))).toEqual(['maquettes : +1 −0']);
  });

  it('même titre, chemin changé → `maquettes : +1 −1`', () => {
    // ⚠️ Mutation : clé de comparaison réduite au `titre` → rouge.
    expect(mouvements(avec([M1]), avec([{ ...M1, chemin: 'design-preview/c.html' }]))).toEqual(['maquettes : +1 −1']);
  });

  it('titre seul changé → `maquettes : +1 −1`', () => {
    // ⚠️ Mutation : clé de comparaison réduite au `chemin` → rouge.
    expect(mouvements(avec([M1]), avec([{ ...M1, titre: 'autre' }]))).toEqual(['maquettes : +1 −1']);
  });

  it('ordre seul changé → aucune ligne `maquettes`', () => {
    // ⚠️ Mutation : comparer les listes dans l'ordre (JSON des tableaux) → rouge.
    expect(mouvements(avec([M1, M2]), avec([M2, M1]))).toEqual([]);
  });

  it('plans identiques → aucune ligne', () => {
    expect(mouvements(avec([M1, M2]), avec([M1, M2]))).toEqual([]);
  });

  it('la ligne suit `alertes` quand les deux bougent', () => {
    // ⚠️ Mutation : pousser la ligne `maquettes` avant celle d'`alertes` → rouge.
    expect(mouvements(avec([M1]), avec([M1, M2], (p) => p.alertes.push('nouvelle')))).toEqual([
      'alertes : +1 −0',
      'maquettes : +1 −0',
    ]);
  });

  it('`mouvements(null, …)` (création) est inchangé', () => {
    expect(mouvements(null, avec([M1]))).toEqual(['plan créé : 3 vagues, 5 voies']);
  });
});

describe('A47 (SKILL-207) — `main page` : une maquette présente devient un lien, les autres des dérives', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('quatre maquettes — présente, absente, dossier, invalide → une seule rendue, trois dérives, la page est écrite', () => {
    // ⚠️ Mutation : `existsSync` au lieu de `statSync().isFile()` → le dossier
    // est rendu en lien → rouge ; ne pas pousser les invalides dans `derives`
    // → rouge.
    const repo = depot(STATUTS);
    fs.mkdirSync(path.join(repo, 'design-preview', 'dossier'), { recursive: true });
    const fichier = path.join(repo, 'design-preview', 'deck-page-02-maquette.html');
    fs.writeFileSync(fichier, '<html></html>\n');
    const plan = poserPlan(repo, {
      ...planType(),
      maquettes: [
        { titre: 'référence', chemin: 'design-preview/deck-page-02-maquette.html' },
        { titre: 'ancienne', chemin: 'design-preview/ancienne.html' },
        { titre: 'dossier', chemin: 'design-preview/dossier' },
        { titre: 'absolue', chemin: '/x.html' },
      ],
    });
    const home = tmpDir('suivi-home-');
    const attendues = [
      'maquette introuvable : design-preview/ancienne.html',
      'maquette introuvable : design-preview/dossier',
      'maquette invalide : n° 4 — « /x.html » absolu',
    ];

    const r = lancer(['page', '--plan', plan, '--main', repo, '--home', home]);
    expect(r.code, r.stderr).toBe(0);
    expect(fs.existsSync(chemins(plan).page)).toBe(true);
    const d = donneesPage(chemins(plan).page);
    expect(d.maquettes).toEqual([{ titre: 'référence', lien: pathToFileURL(fichier).href }]);
    const ligne = r.stdout.split('\n').find((l) => l.startsWith('dérives : '));
    expect(ligne, 'aucune ligne `dérives :` dans la sortie').toBeTruthy();
    for (const a of attendues) expect(ligne).toContain(a);

    const j = page(['--plan', plan, '--main', repo, '--home', home]);
    for (const a of attendues) expect(j.derives).toContain(a);
  });

  it('maquette dans un worktree imbriqué sous `main` → pas de lien, dérive « pas encore sur main »', () => {
    // Décision 3 : le lien pointe dans `main`, qui survit aux worktrees. Un
    // worktree rangé SOUS `main` (`.claude/worktrees/<nom>`) rend le chemin
    // relatif et sans `..` : `cheminHorsDepot` le laisse passer, et le fichier
    // existe — seul le constat `git worktree list` l'écarte.
    // ⚠️ Mutation : retirer le filtre des worktrees de `preparerRendu` → la
    // maquette du worktree est rendue en lien → rouge.
    const repo = depot(STATUTS);
    const wt = path.join(repo, '.claude', 'worktrees', 'wt-x');
    git(repo, ['worktree', 'add', '-q', '-b', 'wt-x', wt]);
    fs.mkdirSync(path.join(wt, 'design-preview'), { recursive: true });
    fs.writeFileSync(path.join(wt, 'design-preview', 'deck-page-02-maquette.html'), '<html></html>\n');
    fs.mkdirSync(path.join(repo, 'design-preview'), { recursive: true });
    const surMain = path.join(repo, 'design-preview', 'deck-page-01-maquette.html');
    fs.writeFileSync(surMain, '<html></html>\n');
    const dansWt = '.claude/worktrees/wt-x/design-preview/deck-page-02-maquette.html';
    const plan = poserPlan(repo, {
      ...planType(),
      maquettes: [
        { titre: 'référence', chemin: dansWt },
        { titre: 'v1', chemin: 'design-preview/deck-page-01-maquette.html' },
      ],
    });
    const home = tmpDir('suivi-home-');

    const r = lancer(['page', '--plan', plan, '--main', repo, '--home', home]);
    expect(r.code, r.stderr).toBe(0);
    expect(donneesPage(chemins(plan).page).maquettes).toEqual([{ titre: 'v1', lien: pathToFileURL(surMain).href }]);
    const ligne = r.stdout.split('\n').find((l) => l.startsWith('dérives : '));
    expect(ligne, 'aucune ligne `dérives :` dans la sortie').toBeTruthy();
    expect(ligne).toContain(`maquette pas encore sur main : ${dansWt}`);
  });

  it('plan sans la clé → `maquettes` vaut `[]`', () => {
    // ⚠️ Mutation : ne poser `donnees.maquettes` que si la clé existe → `undefined` → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home]);
    expect(donneesPage(chemins(plan).page).maquettes).toEqual([]);
  });
});

/**
 * Le geste `--maquette` joué par l'outil : brouillon → extraire → ajout d'une
 * entrée dans la copie → deposer --empreinte → promouvoir --empreinte. Rend la
 * sortie de `promouvoir`.
 */
function gesteMaquette(plan, repo, home) {
  expect(lancer(['brouillon', '--plan', plan]).code).toBe(0);
  const { brouillon } = chemins(plan);
  const copie = path.join(tmpDir('suivi-copie-'), 'copie.draft.json');
  const rE = lancer(['extraire', '--plan', brouillon, '--vers', copie]);
  expect(rE.code, rE.stderr).toBe(0);
  const e0 = rE.stdout.trimEnd().split('\n')[1].replace('empreinte ', '');
  const p = JSON.parse(fs.readFileSync(copie, 'utf8'));
  p.maquettes = [...(p.maquettes || []), { titre: 'référence', chemin: 'design-preview/deck-page-02-maquette.html' }];
  fs.writeFileSync(copie, `${JSON.stringify(p, null, 2)}\n`);
  const rD = lancer(['deposer', '--depuis', copie, '--plan', brouillon, '--empreinte', e0]);
  expect(rD.code, rD.stderr).toBe(0);
  const e1 = empreinte(fs.readFileSync(brouillon));
  const r = lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home, '--empreinte', e1], home, APRES);
  expect(r.code, r.stderr).toBe(0);
  return r;
}

/** Un `init` promu : le brouillon d'un plan neuf, sans `maquettes`. */
function initPromu(repo, home) {
  const dir = path.join(repo, '.claude', 'suivi');
  fs.mkdirSync(dir, { recursive: true });
  const plan = path.join(dir, 'menu-bandes-cast-rate.json');
  fs.writeFileSync(chemins(plan).brouillon, `${JSON.stringify(planType(), null, 2)}\n`);
  const r = lancer(['promouvoir', '--plan', chemins(plan).brouillon, '--main', repo, '--home', home], home, APRES);
  expect(r.code, r.stderr).toBe(0);
  return plan;
}

describe('A48 (SKILL-207) — parcours du geste `--maquette`, geste clos', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('`init` promu, puis `page` (clôt le geste), puis la maquette ajoutée → `modifié : maquettes : +1 −0`, annulable', () => {
    // ⚠️ Mutation : retirer la ligne `maquettes` de `mouvements` →
    // « modifié : aucun changement de structure » → rouge.
    const repo = depot(STATUTS);
    const home = tmpDir('suivi-home-');
    const plan = initPromu(repo, home);
    page(['--plan', plan, '--main', repo, '--home', home]);
    const r = gesteMaquette(plan, repo, home);
    const lignes = r.stdout.trimEnd().split('\n');
    expect(lignes).toContain('modifié : maquettes : +1 −0');
    expect(lignes[lignes.length - 1]).toBe('annuler : /suivi --annuler');
    expect(JSON.parse(fs.readFileSync(chemins(plan).prev, 'utf8'))).not.toHaveProperty('maquettes');

    const a = lancer(['annuler', '--plan', plan, '--main', repo, '--home', home], home, APRES);
    expect(a.code, a.stderr).toBe(0);
    expect(fs.existsSync(plan)).toBe(true);
    expect(JSON.parse(fs.readFileSync(plan, 'utf8'))).not.toHaveProperty('maquettes');
  });
});

describe('A49 (SKILL-207) — parcours du geste `--maquette`, geste ouvert : il amende', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('`init` promu SANS `page`, puis la maquette ajoutée → `modifié : plan créé : …` ; `annuler` supprime le plan', () => {
    // Garde le régime écrit en Décision 3 (amendement d'un geste ouvert).
    // ⚠️ Mutation : faire clore le geste par `promouvoir` (ne plus reporter
    // `modification`) → « maquettes : +1 −0 » et le plan survit → rouge.
    const repo = depot(STATUTS);
    const home = tmpDir('suivi-home-');
    const plan = initPromu(repo, home);
    const r = gesteMaquette(plan, repo, home);
    expect(r.stdout).toContain('modifié : plan créé : 3 vagues, 5 voies\n');
    expect(r.stdout).not.toContain('maquettes : +1');
    expect(r.stdout).toContain('annuler : /suivi --annuler');

    const a = lancer(['annuler', '--plan', plan, '--main', repo, '--home', home], home, APRES);
    expect(a.code, a.stderr).toBe(0);
    expect(fs.existsSync(plan)).toBe(false);
  });
});

describe('A50 (SKILL-207) — gabarit `page.html` : les maquettes de l’en-tête', () => {
  const html = fs.readFileSync(GABARIT_PAGE, 'utf8');
  const script = (html.match(/<script>([\s\S]*?)<\/script>/) || [])[1] || '';

  it('le script lit `donnees.maquettes`, compose « maquette : », pose `href` depuis `lien`, sans `innerHTML`', () => {
    // ⚠️ Mutation : composer le lien par `innerHTML` → rouge ; retirer le
    // préfixe « maquette : » → rouge.
    const debut = script.indexOf('donnees.maquettes');
    expect(debut, 'page.html ne lit pas `donnees.maquettes`').toBeGreaterThan(-1);
    const fin = script.indexOf('// ----', debut);
    const bloc = script.slice(debut, fin < 0 ? undefined : fin);
    expect(bloc).toContain("'maquette : '");
    expect(bloc).toMatch(/\.href = \w+\.lien\b/);
    expect(bloc).toContain("' · '");
    expect(bloc).not.toContain('innerHTML');
  });
});

// ---------------------------------------------------------------------------
// A51 à A62 — SKILL-213 : les données que la page ne peut pas deviner (racine,
// `fichier`, état et cause du pull, devenu lançable, dates de transition).
// ---------------------------------------------------------------------------

describe('A51 (SKILL-213) — deriverEtat : `fichier` de chaque ticket', () => {
  const backlog = {
    tickets: [
      { id: 'PRECON-06', status: 'todo', file: 'specs/archive/precons/precon-06-x.md' },
      { id: 'NAV-13', status: 'todo', file: 42 },
      { id: 'ANALYTICS-13', status: 'todo' },
      { id: 'GROWTH-15', status: 'todo', file: 'specs/growth-15.md' },
      { id: 'PRICE-16', status: 'todo', file: 'specs/price-16.md' },
    ],
  };

  it('ticket du backlog avec `file` → `fichier` égal ; `file` non chaîne, sans `file`, ticket absent → null', () => {
    // ⚠️ Mutation : ne pas lire `file` dans `ticketsDe` → rouge.
    const e = deriverEtat({ plan: planType(), backlog });
    expect(voie(e, 'V1-b').tickets[0]).toEqual({ id: 'PRECON-06', statut: 'todo', titre: null, fichier: 'specs/archive/precons/precon-06-x.md' });
    expect(voie(e, 'V1-c').tickets[0].fichier).toBeNull(); // `file: 42`
    expect(voie(e, 'V2-a').tickets[0].fichier).toBeNull(); // pas de `file`
    expect(voie(e, 'V2-a').tickets[1]).toEqual({ id: 'ANALYTICS-10', statut: null, titre: null, fichier: null }); // absent du backlog
  });

  it('backlog `null` (sans états) → `fichier: null` partout', () => {
    // ⚠️ Mutation : lire `file` même sans backlog → ne se produit pas ; garde la valeur par défaut de `lire`.
    const e = deriverEtat({ plan: planType(), backlog: null });
    expect(e.voies.flatMap((v) => v.tickets).every((t) => t.fichier === null)).toBe(true);
  });

  it('`horsVagues` : même règle, lue sur le ticket que l’entrée cite', () => {
    // ⚠️ Mutation : ne pas porter `fichier` dans `horsVagues` → rouge.
    const e = deriverEtat({ plan: planType(), backlog });
    expect(e.horsVagues).toEqual([
      { id: 'GROWTH-15', statut: 'todo', titre: null, fichier: 'specs/growth-15.md' },
      { id: 'PRICE-16 (non urgent)', statut: 'todo', titre: null, fichier: 'specs/price-16.md' },
    ]);
    expect(deriverEtat({ plan: planType(), backlog: null }).horsVagues.map((h) => h.fichier)).toEqual([null, null]);
  });
});

describe('A52 (SKILL-213) — lireEtatPrecedent : `lancables`, `lancablesBorne`, `datesWip`, `datesFin`', () => {
  const gabarit = '<header data-genere="" data-sha=""></header><script type="application/json" id="donnees-suivi"></script>';

  it('page qui les porte → lus tels quels', () => {
    // ⚠️ Mutation : ne pas relire `lancables` / `lancablesBorne` → rouge.
    const html = injecter(
      gabarit,
      { sha: 'aaaa1111', lancables: ['V1-a', 'V2-a'], lancablesBorne: ['V1-a'], datesWip: { 'T-1': '2026-10-01T09:00:00+02:00' }, datesFin: { 'T-2': null } },
      { genere: NOW, sha: 'aaaa1111' }
    );
    const e = lireEtatPrecedent(html);
    expect(e.lancables).toEqual(['V1-a', 'V2-a']);
    expect(e.lancablesBorne).toEqual(['V1-a']);
    expect(e.datesWip).toEqual({ 'T-1': '2026-10-01T09:00:00+02:00' });
    expect(e.datesFin).toEqual({ 'T-2': null });
  });

  it('page d’ancien format (bloc sans ces clés) → `null`, `null`, `{}`, `{}` ; le reste est lu comme avant', () => {
    // ⚠️ Mutation : `lancables: d.lancables` brut (undefined) → `toBeNull` rouge.
    const html = injecter(gabarit, { sha: 'aaaa1111', borne: 'bbbb2222', faites: ['V1-a'] }, { genere: NOW, sha: 'aaaa1111' });
    const e = lireEtatPrecedent(html);
    expect(e).toMatchObject({ sha: 'aaaa1111', borne: 'bbbb2222', faites: ['V1-a'], enAttente: [], ecartes: [] });
    expect(e.lancables).toBeNull();
    expect(e.lancablesBorne).toBeNull();
    expect(e.datesWip).toEqual({});
    expect(e.datesFin).toEqual({});
  });

  it('valeurs de mauvais type → repli (`null` / `{}`), jamais une exception', () => {
    // ⚠️ Mutation : accepter un tableau pour `datesWip` → rouge.
    const html = injecter(
      gabarit,
      { sha: 'aaaa1111', lancables: 'V1-a', lancablesBorne: { a: 1 }, datesWip: ['T-1'], datesFin: 'x' },
      { genere: NOW, sha: 'aaaa1111' }
    );
    const e = lireEtatPrecedent(html);
    expect(e.lancables).toBeNull();
    expect(e.lancablesBorne).toBeNull();
    expect(e.datesWip).toEqual({});
    expect(e.datesFin).toEqual({});
  });
});

describe('A53 (SKILL-213) — parseArgs : `--pull-ok`, `--pull-echoue`, `--pull-cause-fichier`', () => {
  const base = ['--plan', 'x.json', '--main', 'm'];

  it('`page --pull-ok` et `page --pull-echoue --pull-cause-fichier x` acceptés', () => {
    // ⚠️ Mutation : retirer `--pull-ok` de `DRAPEAUX_PAGE` → rouge.
    expect(parseArgs(['page', ...base, '--pull-ok']).opts.pullOk).toBe(true);
    const o = parseArgs(['page', ...base, '--pull-echoue', '--pull-cause-fichier', 'x']).opts;
    expect(o.pullEchoue).toBe(true);
    expect(o.pullCauseFichier).toBe('x');
  });

  it('`--pull-cause-fichier` sans valeur ou répété → erreur', () => {
    // ⚠️ Mutation : déclarer `--pull-cause-fichier` en `repete: true` → le second cas ne lève plus → rouge.
    expect(() => parseArgs(['page', ...base, '--pull-echoue', '--pull-cause-fichier'])).toThrow(/--pull-cause-fichier/);
    expect(() => parseArgs(['page', ...base, '--pull-echoue', '--pull-cause-fichier', '--rapport'])).toThrow(/--pull-cause-fichier/);
    expect(() => parseArgs(['page', ...base, '--pull-echoue', '--pull-cause-fichier', 'a', '--pull-cause-fichier', 'b'])).toThrow(/deux fois/);
  });

  it('`--pull-ok` avec `--pull-echoue`, `--pull-cause-fichier` sans `--pull-echoue` → refus qui nomme les drapeaux', () => {
    // ⚠️ Mutation : ne plus refuser la combinaison → rouge.
    expect(() => parseArgs(['page', ...base, '--pull-ok', '--pull-echoue'])).toThrow(/--pull-ok.*--pull-echoue|--pull-echoue.*--pull-ok/);
    expect(() => parseArgs(['page', ...base, '--pull-cause-fichier', 'x'])).toThrow(/--pull-cause-fichier.*--pull-echoue/);
    expect(() => parseArgs(['page', ...base, '--pull-ok', '--pull-cause-fichier', 'x'])).toThrow(/--pull-cause-fichier/);
  });

  it('`fermer`, `annuler` et `promouvoir` acceptent les trois drapeaux', () => {
    // ⚠️ Mutation : retirer `--pull-ok` de `DRAPEAUX_PAGE` → `fermer`, `annuler` et `promouvoir` le refusent → rouge.
    for (const verbe of ['fermer', 'annuler', 'promouvoir']) {
      expect(parseArgs([verbe, ...base, '--pull-ok']).opts.pullOk, verbe).toBe(true);
      const o = parseArgs([verbe, ...base, '--pull-echoue', '--pull-cause-fichier', 'c.txt']).opts;
      expect(o.pullEchoue, verbe).toBe(true);
      expect(o.pullCauseFichier, verbe).toBe('c.txt');
    }
  });
});

describe('A54 (SKILL-213) — causeDuPull : la ligne qui dit pourquoi', () => {
  it('une ligne `fatal:` après `From <remote>` → la ligne `fatal:`', () => {
    // ⚠️ Mutation : prendre la première ligne non vide → « From … » → rouge.
    expect(causeDuPull('From github.com:x/y\nfatal: Not possible to fast-forward, aborting.\n')).toBe(
      'fatal: Not possible to fast-forward, aborting.'
    );
  });

  it('`error:` seule → elle ; la première des deux quand les deux figurent', () => {
    // ⚠️ Mutation : chercher la DERNIÈRE ligne `fatal:`/`error:` → le troisième cas rougit.
    expect(causeDuPull('error: Your local changes would be overwritten')).toBe('error: Your local changes would be overwritten');
    expect(causeDuPull('From x\nerror: a\nfatal: b\n')).toBe('error: a');
  });

  it('ni l’une ni l’autre → la dernière ligne non vide', () => {
    // ⚠️ Mutation : renvoyer la première ligne non vide → rouge.
    expect(causeDuPull('From x\nhint: do the thing\n\n')).toBe('hint: do the thing');
  });

  it('fins de ligne CRLF tolérées', () => {
    expect(causeDuPull('From x\r\nfatal: y\r\n')).toBe('fatal: y');
  });

  it('texte vide ou fait d’espaces → null', () => {
    // ⚠️ Mutation : renvoyer '' au lieu de null → rouge.
    expect(causeDuPull('')).toBeNull();
    expect(causeDuPull('  \n\r\n  ')).toBeNull();
  });
});

// --- Intégration : dépôt temporaire, commits datés ------------------------------

/** `depot` + le `core.hooksPath` local que prend `depotPossibilites` (aucun hook global). */
function depotDates(statuts, specs) {
  const repo = depot(statuts, specs);
  git(repo, ['config', 'core.hooksPath', '.git/hooks']);
  git(repo, ['config', 'core.autocrlf', 'false']);
  return repo;
}

/** Git avec un horodatage de commit imposé (`%cI` rend alors exactement `iso`). */
function gitAt(cwd, args, iso) {
  const res = spawnSync('git', ['-c', 'core.autocrlf=false', ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, GIT_COMMITTER_DATE: iso, GIT_AUTHOR_DATE: iso },
  });
  if (res.status !== 0) throw new Error(`git ${args.join(' ')} a échoué (${res.status}) : ${res.stderr}`);
  return res.stdout.trim();
}

/**
 * Ce que font les hooks du cycle : la ligne `status:` du frontmatter de chaque
 * spec nommée est réécrite, `backlog.json` suit, un commit daté. `etat` (id →
 * statut) est MUTÉ pour refléter le backlog après le commit.
 */
function passer(repo, etat, ids, statut, iso, message = 'chore(backlog): merge') {
  const chemins = ['backlog.json'];
  for (const id of ids) {
    const rel = `specs/${id.toLowerCase()}.md`;
    const f = path.join(repo, rel);
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/^status: .*$/m, `status: ${statut}`));
    chemins.push(rel);
    etat[id] = statut;
  }
  ecrireBacklog(repo, etat);
  gitAt(repo, ['add', ...chemins], iso);
  gitAt(repo, ['commit', '-q', '-m', message], iso);
}

const D1 = '2026-10-01T09:00:00+02:00';
const D2 = '2026-10-02T09:00:00+02:00';
const D3 = '2026-10-03T09:00:00+02:00';
const D4 = '2026-10-04T09:00:00+02:00';
const D5 = '2026-10-05T09:00:00+02:00';

/** Un rendu `page` qui doit réussir ; rend le bloc de données de la page ÉCRITE. */
function rendre(plan, repo, home, extra = [], { now = NOW, deps = {} } = {}) {
  const out = [];
  const err = [];
  const code = main(['page', '--plan', plan, '--main', repo, '--home', home, ...extra], {
    home,
    now: () => new Date(now),
    stdout: (s) => out.push(s),
    stderr: (s) => err.push(s),
    ...deps,
  });
  expect(code, err.join('')).toBe(0);
  return donneesPage(chemins(plan).page);
}

/** Un `run` qui note chaque appel git avant de le jouer pour de vrai. */
function espion(appels) {
  return (cmd, args) => {
    appels.push(args);
    return spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  };
}

/** Les lectures de date : `git log --follow …`. */
const lecturesDeDate = (appels) => appels.filter((a) => a.includes('--follow')).length;

describe('A55 (SKILL-213) — `main page` : `racine`, `fichier`, état et cause du pull', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('`racine` = le chemin du dépôt, en barres obliques ; `fichier` des tickets = `file` du backlog', () => {
    // ⚠️ Mutation : ne pas porter `racine` dans les données, ou la laisser en `\` → rouge.
    const repo = depotDates(STATUTS, ['PRECON-06']);
    const plan = poserPlan(repo);
    const d = rendre(plan, repo, tmpDir('suivi-home-'));
    expect(d.racine).toBe(path.resolve(repo).replace(/\\/g, '/'));
    expect(d.racine).not.toContain('\\');
    expect(d.voies.find((v) => v.id === 'V1-b').tickets[0].fichier).toBe('specs/precon-06.md');
    expect(d.horsVagues[0]).toMatchObject({ id: 'GROWTH-15', fichier: 'specs/growth-15.md' });
  });

  it('`--pull-ok` → `pull: "ok"`, `pullCause: null`', () => {
    // ⚠️ Mutation : `pull` déduit de `pullEchoue` seul (`ok` quand le drapeau manque) → le cas suivant rougit.
    const repo = depotDates(STATUTS, []);
    const d = rendre(poserPlan(repo), repo, tmpDir('suivi-home-'), ['--pull-ok']);
    expect(d.pull).toBe('ok');
    expect(d.pullCause).toBeNull();
    expect(d.pullEchoue).toBe(false);
  });

  it('aucun drapeau → `pull: null` (état inconnu, pas un succès)', () => {
    // ⚠️ Mutation : `pull: opts.pullEchoue ? "echec" : "ok"` → rouge.
    const repo = depotDates(STATUTS, []);
    const d = rendre(poserPlan(repo), repo, tmpDir('suivi-home-'));
    expect(d.pull).toBeNull();
    expect(d.pullCause).toBeNull();
  });

  it('`--pull-echoue --pull-cause-fichier <f>` → `echec` et la ligne `fatal:` du fichier ; `pullEchoue` et la ligne d’état inchangés', () => {
    // ⚠️ Mutation : prendre la première ligne du fichier → « From … » → rouge.
    const repo = depotDates(STATUTS, []);
    const f = path.join(tmpDir('suivi-cause-'), 'stderr.txt');
    fs.writeFileSync(f, "From github.com:x/y\nfatal: Not possible to fast-forward, aborting.\n");
    const d = rendre(poserPlan(repo), repo, tmpDir('suivi-home-'), ['--pull-echoue', '--pull-cause-fichier', f]);
    expect(d.pull).toBe('echec');
    expect(d.pullCause).toBe('fatal: Not possible to fast-forward, aborting.');
    expect(d.pullEchoue).toBe(true);
    expect(d.ligne).toContain('(état local, pull en échec)');
  });

  it('`--pull-ok` avec `--pull-echoue` → code non nul, message qui nomme les deux', () => {
    // ⚠️ Mutation : laisser passer la combinaison → rouge.
    const repo = depotDates(STATUTS, []);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const r = lancer(['page', '--plan', plan, '--main', repo, '--home', home, '--pull-ok', '--pull-echoue'], home);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toContain('--pull-ok');
    expect(r.stderr).toContain('--pull-echoue');
    expect(fs.existsSync(chemins(plan).page)).toBe(false);
  });

  it('`--pull-cause-fichier` sans `--pull-echoue` → code non nul', () => {
    // ⚠️ Mutation : ne plus exiger `--pull-echoue` avec la cause → rouge.
    const repo = depotDates(STATUTS, []);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const r = lancer(['page', '--plan', plan, '--main', repo, '--home', home, '--pull-cause-fichier', 'x'], home);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toContain('--pull-cause-fichier');
    expect(r.stderr).toContain('--pull-echoue'); // le refus nomme ce qui manque, pas « drapeau inconnu »
    expect(r.stderr).not.toMatch(/inconnu/);
  });

  it('fichier de cause absent → `pullCause: null` et une dérive nommant le chemin, pas un refus', () => {
    // ⚠️ Mutation : lever un refus quand le fichier manque → `rendre` échoue → rouge.
    const repo = depotDates(STATUTS, []);
    const absent = path.join(tmpDir('suivi-cause-'), 'nulle-part.txt');
    const d = rendre(poserPlan(repo), repo, tmpDir('suivi-home-'), ['--pull-echoue', '--pull-cause-fichier', absent]);
    expect(d.pull).toBe('echec');
    expect(d.pullCause).toBeNull();
    expect(d.derives).toContain(`cause du pull illisible : ${absent}`);
  });

  it('fichier de cause vide → `pullCause: null`, sans dérive', () => {
    const repo = depotDates(STATUTS, []);
    const f = path.join(tmpDir('suivi-cause-'), 'vide.txt');
    fs.writeFileSync(f, '');
    const d = rendre(poserPlan(repo), repo, tmpDir('suivi-home-'), ['--pull-echoue', '--pull-cause-fichier', f]);
    expect(d.pullCause).toBeNull();
    expect(d.derives.filter((x) => x.includes('cause du pull'))).toEqual([]);
  });

  it('`fermer` accepte les drapeaux de pull et en porte l’état sur la page rangée', () => {
    // ⚠️ Mutation : `DRAPEAUX_FERMER` bâti sans les drapeaux neufs → `fermer` refuse → rouge.
    const { repo, plan, home } = planRendu();
    const r = fermer(plan, repo, home, ['--pull-ok']);
    expect(r.code, r.stderr).toBe(0);
    expect(donneesPage(termines(plan).page).pull).toBe('ok');
  });
});

describe('A56 (SKILL-213) — `lancables`, `lancablesBorne`, `devenusLancables`', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  function planLancables() {
    return {
      sujet: 'lançables',
      vagues: [
        {
          id: 'V1',
          titre: 'amont',
          apres: [],
          voies: [
            { id: 'V1-a', titre: 'bloquante', tickets: ['T-1'] },
            { id: 'V1-b', titre: 'libre', tickets: ['T-2'] },
          ],
        },
        {
          id: 'V2',
          titre: 'aval',
          apres: ['V1-a'],
          voies: [
            { id: 'V2-a', titre: 'un ticket', tickets: ['T-3'] },
            { id: 'V2-h', titre: 'geste', humain: true, etapes: ['relais'] },
            { id: 'V2-b', titre: 'un autre', tickets: ['T-4'] },
          ],
        },
      ],
    };
  }
  const IDS = ['T-1', 'T-2', 'T-3', 'T-4'];
  const statuts = () => ({ 'T-1': 'todo', 'T-2': 'todo', 'T-3': 'todo', 'T-4': 'todo' });

  it('rendu 1 → `null` ; le ticket bloquant passé merged → les voies devenues libres seulement, dans l’ordre de `lancables` ; rendu 3 sans commit → identique ; voie humaine exclue', () => {
    // ⚠️ Mutation : `lancablesBorne` toujours pris dans `lancables` de la page
    // précédente → le rendu 3 est vide (HEAD inchangé) → rouge.
    // ⚠️ Mutation : `lancables` = voies `○` d'une vague débloquée (sans `commandeActive`) → V2-h y entre → rouge.
    const st = statuts();
    const repo = depotDates(st, IDS);
    const plan = poserPlan(repo, planLancables());
    const home = tmpDir('suivi-home-');
    const d1 = rendre(plan, repo, home);
    expect(d1.lancables).toEqual(['V1-a', 'V1-b']);
    expect(d1.lancablesBorne).toBeNull();
    expect(d1.devenusLancables).toBeNull();

    passer(repo, st, ['T-1'], 'merged', D2);
    const d2 = rendre(plan, repo, home);
    expect(d2.lancables).toEqual(['V1-b', 'V2-a', 'V2-b']);
    expect(d2.lancablesBorne).toEqual(['V1-a', 'V1-b']);
    expect(d2.devenusLancables).toEqual(['V2-a', 'V2-b']);
    expect(d2.devenusLancables).not.toContain('V2-h');

    const d3 = rendre(plan, repo, home);
    expect(d3.lancablesBorne).toEqual(['V1-a', 'V1-b']);
    expect(d3.devenusLancables).toEqual(['V2-a', 'V2-b']);
  });

  it('page précédente au SHA mort → `lancablesBorne` et `devenusLancables` nuls (jamais « tout est devenu lançable »)', () => {
    // ⚠️ Mutation : `lancablesBorne` pris dans la page précédente même quand la borne est morte → rouge.
    const st = statuts();
    const repo = depotDates(st, IDS);
    const plan = poserPlan(repo, planLancables());
    const home = tmpDir('suivi-home-');
    rendre(plan, repo, home);
    const html = fs.readFileSync(chemins(plan).page, 'utf8').replace(/data-sha="[0-9a-f]+"/, 'data-sha="deadbeef"');
    fs.writeFileSync(chemins(plan).page, html);
    const d = rendre(plan, repo, home);
    expect(d.depuisDetail.shaMort).toBe('deadbeef');
    expect(d.lancablesBorne).toBeNull();
    expect(d.devenusLancables).toBeNull();
    expect(d.lancables).toEqual(['V1-a', 'V1-b']);
  });

  it('page précédente d’avant le ticket (sans `lancables`) → `devenusLancables: null`, pas une exception', () => {
    // ⚠️ Mutation : traiter `lancables` absent comme `[]` → tout devient « devenu lançable » → rouge.
    const st = statuts();
    const repo = depotDates(st, IDS);
    const plan = poserPlan(repo, planLancables());
    const home = tmpDir('suivi-home-');
    rendre(plan, repo, home);
    const html = fs.readFileSync(chemins(plan).page, 'utf8');
    const d1 = lireDonnees(html);
    delete d1.lancables;
    delete d1.lancablesBorne;
    delete d1.devenusLancables;
    fs.writeFileSync(
      chemins(plan).page,
      html.replace(/(<script type="application\/json" id="donnees-suivi">)[\s\S]*?(<\/script>)/, (_m, a, b) => `${a}${JSON.stringify(d1)}${b}`)
    );
    passer(repo, st, ['T-1'], 'merged', D2);
    const d = rendre(plan, repo, home);
    expect(d.lancables).toEqual(['V1-b', 'V2-a', 'V2-b']);
    expect(d.lancablesBorne).toBeNull();
    expect(d.devenusLancables).toBeNull();
  });

  it('`annuler` après un `promouvoir` → `lancablesBorne` et `devenusLancables` lus dans la page courante', () => {
    // ⚠️ Mutation : ne pas reporter `lancables` et `lancablesBorne` dans le
    // littéral `etatPrec` d'`annuler` → `lancablesBorne` nul → rouge.
    const st = statuts();
    const repo = depotDates(st, IDS);
    const plan = poserPlan(repo, planLancables());
    const home = tmpDir('suivi-home-');
    rendre(plan, repo, home);
    passer(repo, st, ['T-1'], 'merged', D2);
    const brouillon = ecrireBrouillon(plan, (p) => {
      p.alertes = ['note'];
    });
    expect(lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home], home, APRES).code).toBe(0);
    const promu = donneesPage(chemins(plan).page);
    expect(promu.devenusLancables).toEqual(['V2-a', 'V2-b']);
    const r = lancer(['annuler', '--plan', plan, '--main', repo, '--home', home], home, APRES);
    expect(r.code, r.stderr).toBe(0);
    const d = donneesPage(chemins(plan).page);
    expect(d.lancablesBorne).toEqual(['V1-a', 'V1-b']);
    expect(d.devenusLancables).toEqual(['V2-a', 'V2-b']);
  });
});

describe('A57 (SKILL-213) — `enCoursDepuis` par voie', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  function planEnCours() {
    return {
      sujet: 'en cours',
      vagues: [
        {
          id: 'V1',
          titre: 'tout',
          apres: [],
          voies: [
            { id: 'V1-a', titre: 'deux wip', tickets: ['T-1', 'T-2'] },
            { id: 'V1-b', titre: 'un wip', tickets: ['T-3'] },
            { id: 'V1-c', titre: 'conversation', tickets: ['T-4'] },
            { id: 'V1-d', titre: 'à faire', tickets: ['T-5'] },
            { id: 'V1-e', titre: 'corps cité', tickets: ['T-6'] },
          ],
        },
      ],
    };
  }
  const IDS = ['T-1', 'T-2', 'T-3', 'T-4', 'T-5', 'T-6'];
  const statuts = () => Object.fromEntries(IDS.map((id) => [id, 'todo']));
  const voieDe = (d, id) => d.voies.find((v) => v.id === id);

  it('voie `▶` : la date du passage en `wip` ; deux tickets `wip` → la plus ancienne ; `▶` par conversation seule, `○` → null ; aucune clé `depuis` sur une voie', () => {
    // ⚠️ Mutation : prendre la date la plus récente (ou celle du premier ticket
    // listé, T-1 à D3) au lieu de la plus ancienne → V1-a ne vaut plus D1 → rouge.
    const st = statuts();
    const repo = depotDates(st, IDS);
    passer(repo, st, ['T-2'], 'wip', D1, 'chore(backlog): start T-2');
    passer(repo, st, ['T-3'], 'wip', D2, 'chore(backlog): start T-3');
    passer(repo, st, ['T-1'], 'wip', D3, 'chore(backlog): start T-1');
    const plan = poserPlan(repo, planEnCours());
    const d = rendre(plan, repo, tmpDir('suivi-home-'), ['--conv', 'V1-c=Dee']);
    expect(voieDe(d, 'V1-a')).toMatchObject({ marqueur: '▶', enCoursDepuis: D1 });
    expect(voieDe(d, 'V1-b')).toMatchObject({ marqueur: '▶', enCoursDepuis: D2 });
    expect(voieDe(d, 'V1-c')).toMatchObject({ marqueur: '▶', enCoursDepuis: null });
    expect(voieDe(d, 'V1-d')).toMatchObject({ marqueur: '○', enCoursDepuis: null });
    for (const v of d.voies) {
      expect(Object.prototype.hasOwnProperty.call(v, 'enCoursDepuis'), v.id).toBe(true);
      expect(Object.prototype.hasOwnProperty.call(v, 'depuis'), v.id).toBe(false);
    }
    expect(d.datesWip).toEqual({ 'T-1': D3, 'T-2': D1, 'T-3': D2 });
  });

  it('voie à deux tickets `wip` dont l’un n’a aucune date retenue → null (jamais la date de l’autre ticket)', () => {
    // ⚠️ Mutation : écarter les tickets sans date avant de prendre la plus
    // ancienne → V1-a affiche D3, la date de T-2, comme début du travail → rouge.
    const st = statuts();
    const repo = depotDates(st, IDS.filter((id) => id !== 'T-1'));
    // T-1 : spec CRÉÉE `wip` (migration en masse) — le passage est antérieur à l'historique.
    fs.writeFileSync(path.join(repo, 'specs', 't-1.md'), '---\nid: T-1\ntype: ticket\nstatus: wip\n---\n# T-1\n');
    st['T-1'] = 'wip';
    ecrireBacklog(repo, st);
    gitAt(repo, ['add', 'specs/t-1.md', 'backlog.json'], D1);
    gitAt(repo, ['commit', '-q', '-m', 'feat(INFRA-10): migration en frontmatter'], D1);
    passer(repo, st, ['T-2'], 'wip', D3, 'chore(backlog): start T-2');
    const d = rendre(poserPlan(repo, planEnCours()), repo, tmpDir('suivi-home-'));
    expect(voieDe(d, 'V1-a')).toMatchObject({ marqueur: '▶', enCoursDepuis: null });
    expect(d.datesWip).toEqual({ 'T-1': null, 'T-2': D3 });
  });

  it('une ligne `status: wip` citée dans le CORPS de la spec ne décale pas la date', () => {
    // ⚠️ Mutation : ne pas comparer au statut du premier parent → le commit du
    // corps (D2) devient « le plus récent passage en wip » → rouge.
    const st = statuts();
    const repo = depotDates(st, IDS);
    passer(repo, st, ['T-6'], 'wip', D1, 'chore(backlog): start T-6');
    const rel = 'specs/t-6.md';
    fs.appendFileSync(path.join(repo, rel), '\n```\nstatus: wip\n```\n');
    gitAt(repo, ['add', rel], D2);
    gitAt(repo, ['commit', '-q', '-m', 'docs(T-6): cite le statut'], D2);
    const d = rendre(poserPlan(repo, planEnCours()), repo, tmpDir('suivi-home-'));
    expect(voieDe(d, 'V1-e').enCoursDepuis).toBe(D1);
  });

  it('voie `▶` dont le ticket n’a pas de `file` dans le backlog → null (jamais une date inventée)', () => {
    // ⚠️ Mutation : chercher `specs/<id>.md` quand `fichier` est null → la date sort → rouge.
    const st = statuts();
    const repo = depotDates(st, IDS);
    passer(repo, st, ['T-3'], 'wip', D1, 'chore(backlog): start T-3');
    const b = JSON.parse(fs.readFileSync(path.join(repo, 'backlog.json'), 'utf8'));
    delete b.tickets.find((t) => t.id === 'T-3').file;
    fs.writeFileSync(path.join(repo, 'backlog.json'), JSON.stringify(b));
    gitAt(repo, ['commit', '-q', '-am', 'chore: retire le file de T-3'], D2);
    const d = rendre(poserPlan(repo, planEnCours()), repo, tmpDir('suivi-home-'));
    expect(voieDe(d, 'V1-b')).toMatchObject({ marqueur: '▶', enCoursDepuis: null });
  });

  it('plan sans états (pas de backlog.json) → `enCoursDepuis: null` sur chaque voie', () => {
    const st = statuts();
    const repo = depotDates(st, IDS);
    git(repo, ['rm', '-q', 'backlog.json']);
    git(repo, ['commit', '-q', '-m', 'retire le backlog']);
    const d = rendre(poserPlan(repo, planEnCours()), repo, tmpDir('suivi-home-'), ['--conv', 'V1-a=Dee']);
    expect(d.voies.every((v) => v.enCoursDepuis === null)).toBe(true);
  });
});

describe('A58 (SKILL-213) — `finieLe` par vague', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  function planFin() {
    return {
      sujet: 'fin',
      vagues: [
        {
          id: 'V1',
          titre: 'faite',
          apres: [],
          voies: [
            { id: 'V1-a', titre: 'a', tickets: ['T-1'] },
            { id: 'V1-b', titre: 'b', tickets: ['T-2'] },
          ],
        },
        { id: 'V2', titre: 'ouverte', apres: ['V1'], voies: [{ id: 'V2-a', titre: 'c', tickets: ['T-3'] }] },
        { id: 'V3', titre: 'à étapes', apres: [], voies: [{ id: 'V3-a', titre: 'd', tickets: ['T-4'], etapes: ['vérifier en prod'] }] },
      ],
    };
  }
  const IDS = ['T-1', 'T-2', 'T-3', 'T-4'];
  const statuts = () => Object.fromEntries(IDS.map((id) => [id, 'todo']));
  const vagueDe = (d, id) => d.vagues.find((v) => v.id === id);

  it('deux tickets merged à deux dates, l’un rouvert puis re-merged plus tard → le PREMIER passage à une fin ; vague non faite et vague à `etapes` → null', () => {
    // ⚠️ Mutation : prendre le dernier candidat retenu au lieu du plus ancien →
    // T-1 sort à D5 (son second passage à merged) → rouge.
    const st = statuts();
    const repo = depotDates(st, IDS);
    passer(repo, st, ['T-1'], 'merged', D1);
    passer(repo, st, ['T-2'], 'merged', D3);
    passer(repo, st, ['T-1'], 'todo', D4, 'chore(backlog): rouvre');
    passer(repo, st, ['T-1'], 'merged', D5);
    passer(repo, st, ['T-4'], 'merged', D2);
    const d = rendre(poserPlan(repo, planFin()), repo, tmpDir('suivi-home-'), ['--fait', 'V3-a']);
    expect(vagueDe(d, 'V1')).toMatchObject({ etat: 'faite', finieLe: D3 });
    expect(vagueDe(d, 'V2')).toMatchObject({ etat: 'ouverte', finieLe: null });
    expect(vagueDe(d, 'V3')).toMatchObject({ etat: 'faite', finieLe: null });
    expect(d.datesFin).toEqual({ 'T-1': D1, 'T-2': D3 });
  });

  it('migré `merged` (création, hors historique), puis `shipped` plus tard → null : un passage merged → shipped n’est pas un « premier passage à une fin »', () => {
    // ⚠️ Mutation : comparer le statut du parent au statut EXACT du commit au
    // lieu de l'ensemble cherché (`merged`/`shipped`) → le commit `ship`
    // (parent `merged`) est retenu → `finieLe` sort à D4, une date fausse → rouge.
    const st = { 'T-2': 'merged' };
    const repo = depotDates(st, ['T-2']);
    // T-1 : spec CRÉÉE merged (migration en masse) — le passage à merged est
    // antérieur à l'historique lisible.
    fs.writeFileSync(path.join(repo, 'specs', 't-1.md'), '---\nid: T-1\ntype: ticket\nstatus: merged\n---\n# T-1\n');
    st['T-1'] = 'merged';
    ecrireBacklog(repo, st);
    gitAt(repo, ['add', 'specs/t-1.md', 'backlog.json'], D1);
    gitAt(repo, ['commit', '-q', '-m', 'feat(INFRA-10): migration en frontmatter'], D1);
    passer(repo, st, ['T-1'], 'shipped', D4, 'chore(backlog): ship');
    const d = rendre(poserPlan(repo, planFin()), repo, tmpDir('suivi-home-'));
    expect(vagueDe(d, 'V1')).toMatchObject({ etat: 'faite', finieLe: null });
    expect(d.datesFin).toHaveProperty('T-1', null);
  });

  it('vague faite dont un ticket n’a aucune date retenue → null (jamais le maximum des autres)', () => {
    // ⚠️ Mutation : ignorer les tickets sans date dans le maximum → V1 vaut D1 → rouge.
    // ⚠️ Mutation : retirer l'écart des candidats dont le frontmatter porte l'`id`
    // d'un AUTRE ticket → `git log --follow` (qui détecte les copies) rattache
    // la spec fraîche de T-2, proche de celle de T-1, à l'historique de T-1 :
    // T-2 reçoit D1 (constaté au codage) → rouge.
    const st = statuts();
    const repo = depotDates(st, ['T-1', 'T-3', 'T-4']);
    passer(repo, st, ['T-1'], 'merged', D1);
    // T-2 : spec CRÉÉE merged (aucun passage lisible dans l'historique).
    fs.writeFileSync(path.join(repo, 'specs', 't-2.md'), '---\nid: T-2\ntype: ticket\nstatus: merged\n---\n# T-2\n');
    st['T-2'] = 'merged';
    ecrireBacklog(repo, st);
    gitAt(repo, ['add', 'specs/t-2.md', 'backlog.json'], D2);
    gitAt(repo, ['commit', '-q', '-m', 'feat(INFRA-10): migration en frontmatter'], D2);
    const d = rendre(poserPlan(repo, planFin()), repo, tmpDir('suivi-home-'));
    expect(vagueDe(d, 'V1')).toMatchObject({ etat: 'faite', finieLe: null });
  });
});

describe('A59 (SKILL-213) — migration, déplacement, corps cité : la date reste vraie ou nulle', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  const planUn = () => ({
    sujet: 'un',
    vagues: [{ id: 'V1', titre: 'v', apres: [], voies: [{ id: 'V1-a', titre: 'a', tickets: ['T-1'] }] }],
  });

  it('spec CRÉÉE avec `status: merged` (migration en masse) → `finieLe: null`, et l’absence est reportée comme lecture réussie', () => {
    // ⚠️ Mutation : retirer `--diff-filter=M` du `git log` → le commit de
    // création devient candidat, son parent n'a pas le fichier : la lecture
    // échoue, `T-1` n'est plus reporté → `toHaveProperty` rouge.
    const st = { 'T-1': 'merged' };
    const repo = depotDates({}, []);
    fs.writeFileSync(path.join(repo, 'specs', 't-1.md'), '---\nid: T-1\ntype: ticket\nstatus: merged\n---\n# T-1\n');
    ecrireBacklog(repo, st);
    gitAt(repo, ['add', 'specs/t-1.md', 'backlog.json'], D1);
    gitAt(repo, ['commit', '-q', '-m', 'feat(INFRA-10): 401 tickets migrés en frontmatter'], D1);
    const d = rendre(poserPlan(repo, planUn()), repo, tmpDir('suivi-home-'));
    expect(d.vagues[0]).toMatchObject({ etat: 'faite', finieLe: null });
    expect(d.datesFin).toHaveProperty('T-1', null);
  });

  it('spec passée `merged`, puis DÉPLACÉE (`git mv`) → la date du passage, pas celle du déplacement', () => {
    // ⚠️ Mutation : retirer `--follow` → le log du nouveau chemin ne voit pas
    // le passage (antérieur au déplacement) → null → rouge.
    const st = { 'T-1': 'todo' };
    const repo = depotDates(st, ['T-1']);
    passer(repo, st, ['T-1'], 'merged', D1);
    fs.mkdirSync(path.join(repo, 'specs', 'archive'), { recursive: true });
    git(repo, ['mv', 'specs/t-1.md', 'specs/archive/t-1.md']);
    ecrireBacklog(repo, st, { 'T-1': 'specs/archive/t-1.md' });
    gitAt(repo, ['add', 'backlog.json'], D5);
    gitAt(repo, ['commit', '-q', '-m', 'feat(COCKPIT-49): table rase'], D5);
    const d = rendre(poserPlan(repo, planUn()), repo, tmpDir('suivi-home-'));
    expect(d.voies[0].tickets[0].fichier).toBe('specs/archive/t-1.md');
    expect(d.vagues[0].finieLe).toBe(D1);
  });

  it('un commit qui cite `status: merged` dans le CORPS AVANT le vrai passage → la date du vrai passage, pas celle de la citation', () => {
    // Le frontmatter reste `todo` à D1 : aucun passage n'a eu lieu, le corps
    // cite seulement un statut. Le vrai passage vient à D3 : c'est lui, le
    // PLUS ANCIEN candidat retenu, que la citation ne doit pas précéder.
    // ⚠️ Mutation : lire le statut par la DERNIÈRE ligne `^status: ` de toute la
    // spec (au lieu de `lireFrontmatter`) → la citation de D1 vaut `merged` et
    // diffère du parent `todo` : elle devient le plus ancien candidat retenu →
    // `finieLe` sort à D1 → rouge. (Une citation POSTÉRIEURE au passage ne
    // discriminerait rien : la règle « plus ancien » l'écarte quel que soit le
    // parseur.)
    const st = { 'T-1': 'todo' };
    const repo = depotDates(st, ['T-1']);
    fs.appendFileSync(path.join(repo, 'specs', 't-1.md'), '\n```\nstatus: merged\n```\n');
    gitAt(repo, ['add', 'specs/t-1.md'], D1);
    gitAt(repo, ['commit', '-q', '-m', 'docs(T-1): cite un statut'], D1);
    passer(repo, st, ['T-1'], 'merged', D3);
    const d = rendre(poserPlan(repo, planUn()), repo, tmpDir('suivi-home-'));
    expect(d.vagues[0].finieLe).toBe(D3);
  });
});

describe('A60 (SKILL-213) — les dates sont reportées par la page, relues seulement si la lecture a réussi', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  const planDeux = () => ({
    sujet: 'deux',
    vagues: [
      {
        id: 'V1',
        titre: 'v',
        apres: [],
        voies: [
          { id: 'V1-a', titre: 'a', tickets: ['T-1'] },
          { id: 'V1-b', titre: 'b', tickets: ['T-2'] },
        ],
      },
    ],
  });

  it('rendu 2 sans commit → aucune lecture git de date ; un ticket repassé `todo` perd son entrée ; un retour en `wip` relit', () => {
    // ⚠️ Mutation : ne pas relire `datesWip` de la page précédente → le rendu 2
    // relit (`lecturesDeDate` > 0) → rouge.
    const st = { 'T-1': 'todo', 'T-2': 'todo' };
    const repo = depotDates(st, ['T-1', 'T-2']);
    passer(repo, st, ['T-1'], 'wip', D1, 'chore(backlog): start T-1');
    const plan = poserPlan(repo, planDeux());
    const home = tmpDir('suivi-home-');
    const appels = [];
    const deps = { run: espion(appels) };

    const d1 = rendre(plan, repo, home, [], { deps });
    expect(lecturesDeDate(appels)).toBeGreaterThan(0);
    expect(d1.datesWip).toEqual({ 'T-1': D1 });

    appels.length = 0;
    const d2 = rendre(plan, repo, home, [], { deps });
    expect(lecturesDeDate(appels)).toBe(0);
    expect(d2.datesWip).toEqual({ 'T-1': D1 });
    expect(d2.voies.find((v) => v.id === 'V1-a').enCoursDepuis).toBe(D1);

    passer(repo, st, ['T-1'], 'todo', D2, 'chore(backlog): retour');
    const d3 = rendre(plan, repo, home, [], { deps });
    expect(d3.datesWip).toEqual({});

    appels.length = 0;
    passer(repo, st, ['T-1'], 'wip', D3, 'chore(backlog): start T-1');
    const d4 = rendre(plan, repo, home, [], { deps });
    expect(lecturesDeDate(appels)).toBeGreaterThan(0);
    expect(d4.datesWip).toEqual({ 'T-1': D3 });
  });

  it('`datesFin` : reportée de même, gardée tant que le ticket est merged ou shipped', () => {
    // ⚠️ Mutation : ne pas relire `datesFin` de la page précédente → le rendu 2 relit → rouge.
    const st = { 'T-1': 'todo', 'T-2': 'todo' };
    const repo = depotDates(st, ['T-1', 'T-2']);
    passer(repo, st, ['T-1', 'T-2'], 'merged', D1);
    const plan = poserPlan(repo, planDeux());
    const home = tmpDir('suivi-home-');
    const appels = [];
    const deps = { run: espion(appels) };
    const d1 = rendre(plan, repo, home, [], { deps });
    expect(d1.datesFin).toEqual({ 'T-1': D1, 'T-2': D1 });
    expect(d1.vagues[0].finieLe).toBe(D1);
    appels.length = 0;
    const d2 = rendre(plan, repo, home, [], { deps });
    expect(lecturesDeDate(appels)).toBe(0);
    expect(d2.vagues[0].finieLe).toBe(D1);
    passer(repo, st, ['T-2'], 'todo', D2, 'chore(backlog): retour');
    const d3 = rendre(plan, repo, home, [], { deps });
    expect(Object.keys(d3.datesFin)).toEqual(['T-1']);
  });

  it('git en échec sur `log --follow` → date null, le rendu réussit, aucune entrée reportée ; le rendu suivant relit', () => {
    // ⚠️ Mutation : reporter le `null` d'un échec → le rendu suivant ne relit
    // pas, `enCoursDepuis` reste null → rouge.
    const st = { 'T-1': 'todo', 'T-2': 'todo' };
    const repo = depotDates(st, ['T-1', 'T-2']);
    passer(repo, st, ['T-1'], 'wip', D1, 'chore(backlog): start T-1');
    const plan = poserPlan(repo, planDeux());
    const home = tmpDir('suivi-home-');
    const casse = {
      run: (cmd, args) =>
        args.includes('--follow') ? { status: 128, stdout: '', stderr: 'fatal: boum' } : spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }),
    };
    const d1 = rendre(plan, repo, home, [], { deps: casse });
    expect(d1.voies.find((v) => v.id === 'V1-a')).toMatchObject({ marqueur: '▶', enCoursDepuis: null });
    expect(d1.datesWip).toEqual({});
    const d2 = rendre(plan, repo, home);
    expect(d2.voies.find((v) => v.id === 'V1-a').enCoursDepuis).toBe(D1);
    expect(d2.datesWip).toEqual({ 'T-1': D1 });
  });
});

describe('A61 (SKILL-213) — `depuisDetail` : la ligne différentielle en structure', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('premier point → `borne: null` ; après une transition et un ticket né → `transitions` et `ouverts` ; `depuis` inchangé', () => {
    // ⚠️ Mutation : ne pas porter `transitions` (ou `ouverts`) dans `depuisDetail` → rouge.
    const repo = depotDates(STATUTS, ['PRECON-06']);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const d1 = rendre(plan, repo, home);
    expect(d1.depuisDetail).toEqual({ borne: null, shaMort: null, transitions: [], ouverts: [] });
    expect(d1.depuis).toBe('premier point');
    commiter(repo, { specs: ['NAV-30'], statuts: { ...STATUTS, 'NAV-30': 'maturing', 'PRECON-06': 'merged' } }, 'docs(NAV-13): ouvre NAV-30');
    const d2 = rendre(plan, repo, home, [], { now: '2026-09-24T11:00:00.000Z' });
    expect(d2.depuisDetail).toEqual({
      borne: d1.sha,
      shaMort: null,
      transitions: [{ id: 'PRECON-06', avant: 'todo', apres: 'merged' }],
      ouverts: ['NAV-30'],
    });
    expect(d2.depuis).toContain('PRECON-06 → merged');
  });
});

// ---------------------------------------------------------------------------
// A63 à A68 — SKILL-211 (specs/skill-211.md, § Tests) : la tête de la page d'un
// plan — en-tête explicite, bandeau d'anomalies, bloc « Maintenant », bandeau de
// modification, copie et stockage local. Le dépôt n'a pas de DOM de test
// (`grep -n "jsdom\|happy-dom" package.json` ne rend rien) : comme A34 et A50,
// ces groupes lisent le texte du `<script>` de `page.html`. Chaque élément testé
// y est composé dans une FONCTION NOMMÉE (`modele`, `blocMaintenant`,
// `ligneEtatPage`, `compteurLivres`, `ligneDepuisPage`, `bandeauAnomalies`,
// `bandeauModification`, `cleStockage`, et `comptesEntete` pour les compteurs),
// que `fonctionDe` délimite : de `function <nom>(` à la ligne `}` à
// l'indentation de la déclaration.
// ---------------------------------------------------------------------------

/** Texte d'une fonction nommée du script : de `function <nom>(` à la ligne `}` à son indentation. */
function fonctionDe(script, nom) {
  const m = new RegExp(`^([ \\t]*)function ${nom}\\(`, 'm').exec(script);
  if (!m) return '';
  const lignes = script.slice(m.index).split('\n');
  const fin = lignes.findIndex((l, i) => i > 0 && l.replace(/\r$/, '') === `${m[1]}}`);
  return fin < 0 ? '' : lignes.slice(0, fin + 1).join('\n');
}

/**
 * La ligne qui porte `index`, puis chaque ligne moins indentée qui la précède
 * (les lignes qui ouvrent les blocs englobants), jusqu'à la déclaration de
 * fonction qui l'enveloppe. Sert à constater qu'une lecture est gardée par un
 * `if (`, ou qu'un appel vit dans un bloc `try {`.
 */
function englobantes(script, index) {
  const lignes = script.split('\n');
  let n = script.slice(0, index).split('\n').length - 1;
  const indent = (l) => l.length - l.trimStart().length;
  const chaine = [lignes[n]];
  let niveau = indent(lignes[n]);
  while (--n >= 0 && niveau > 0) {
    const l = lignes[n];
    if (l.trim() === '' || indent(l) >= niveau) continue;
    chaine.push(l);
    niveau = indent(l);
    if (/^\s*function \w+\(/.test(l)) break;
  }
  return chaine;
}

function scriptDePage() {
  const html = fs.readFileSync(GABARIT_PAGE, 'utf8').replace(/\r\n/g, '\n');
  return (html.match(/<script>([\s\S]*?)<\/script>/) || [])[1] || '';
}

describe('A63 (SKILL-211) — `modele` : les prédicats du lot, le motif d’id, un geste un domicile', () => {
  const script = scriptDePage();
  const modele = fonctionDe(script, 'modele');

  it('`modele` est une fonction nommée du script', () => {
    expect(modele.length, 'page.html ne déclare pas `function modele(`').toBeGreaterThan(200);
  });

  it('les prédicats `lancable`, `aToi`, `bloquee`, `attend` existent dans `modele`, et `lancable` lit `.commandeActive`', () => {
    // ⚠️ Mutation : définir `lancable` sur `v.marqueur === '○'` → rouge.
    for (const p of ['lancable', 'aToi', 'bloquee', 'attend', 'tourne', 'debloque', 'clos', 'rattacher', 'raisonBloquee', 'etatVague']) {
      expect(modele, `prédicat \`${p}\` absent de modele`).toMatch(new RegExp(`(?:const|function) ${p}\\b`));
    }
    expect(modele).toMatch(/const lancable = [^;\n]*\.commandeActive/);
    for (const cle of ['gestesLibres', 'gestesVoieOuverte', 'derives', 'actives', 'historiques', 'regles', 'horsParStatut']) {
      expect(modele, `\`${cle}\` absent de modele`).toContain(cle);
    }
  });

  it('un geste, un domicile : `gestesLibres` exclut les gestes que `rattacher` rattache à une voie', () => {
    // ⚠️ Mutation : `const gestesLibres = gestes;` → rouge.
    // SKILL-214 : un geste des données est `{ texte, id, fait }` ; `modele` lit
    // son `texte` (et son `fait`, A80), jamais le geste entier comme une chaîne.
    expect(modele).toMatch(/texte: g\.texte, fait: g\.fait, voie: rattacher\(g\.texte\)/);
    expect(modele).toMatch(/const gestesLibres = gestes\.filter\([^;\n]*!g\.voie/);
  });

  it('les dérives disent ce qu’elles bloquent : les voies non faites dont elles citent un ticket', () => {
    // ⚠️ Mutation : `bloque: []` → rouge.
    expect(modele).toMatch(/bloque: voiesCitees\(d\)\.filter\([^;\n]*!faite\(/);
  });

  it('la reconnaissance d’une voie ou d’une vague dans un texte passe par les ids réels, jamais par un motif `V\\d`', () => {
    // Un plan peut nommer ses voies `API-a` (spec, § Portée 4).
    // ⚠️ Mutation : réintroduire `const RE_VOIE = /\bV\d+-[a-z]\b/g;` → rouge.
    expect(script).not.toContain('V\\d');
  });

  it('le motif d’id de ticket a le texte ET les drapeaux de `MOTIF_ID` de render.mjs', () => {
    // `MOTIF_ID` n'est pas exporté : `grep -n "const MOTIF_ID" tools/suivi/render.mjs`.
    // ⚠️ Mutations : altérer le texte du motif de la page, ou retirer son `g` → rouge.
    const render = fs.readFileSync(RENDER, 'utf8');
    const source = render.match(/^const MOTIF_ID = \/(.+)\/([a-z]*);$/m);
    expect(source, 'const MOTIF_ID introuvable dans render.mjs').not.toBeNull();
    const page = script.match(/const RE_TICKET = \/(.+)\/([a-z]*);/);
    expect(page, 'const RE_TICKET introuvable dans page.html').not.toBeNull();
    expect(page[1]).toBe(source[1]);
    expect(page[2]).toBe(source[2]);
    expect(modele).toContain('RE_TICKET');
  });

  it('les compteurs de l’en-tête ne lisent que les prédicats de `modele` ; ⚠ compte les alertes `actives`', () => {
    // ⚠️ Mutation : compter `D.alertes.length` → rouge.
    const comptes = fonctionDe(script, 'comptesEntete');
    expect(comptes.length, 'page.html ne déclare pas `function comptesEntete(`').toBeGreaterThan(50);
    for (const p of ['aToi', 'lancable', 'tourne', 'bloquee', 'attend']) {
      expect(comptes).toMatch(new RegExp(`M\\.voies\\.filter\\(M\\.${p}\\)\\.length`));
    }
    expect(comptes).toContain('M.gestesVoieOuverte.length');
    expect(comptes).toMatch(/termine \? 0 : M\.gestesLibres\.length/);
    expect(comptes).toContain('M.actives.length');
    expect(comptes).not.toMatch(/alertes\.length|\.marqueur|\.commandeActive|\.humain\b/);
  });
});

describe('A64 (SKILL-211) — `blocMaintenant` : À toi · À lancer · En cours (P1)', () => {
  const script = scriptDePage();
  const bloc = fonctionDe(script, 'blocMaintenant');

  it('`blocMaintenant` est une fonction nommée du script', () => {
    expect(bloc.length, 'page.html ne déclare pas `function blocMaintenant(`').toBeGreaterThan(200);
  });

  it('ordre de P1 : « À toi », puis « À lancer », puis « En cours », dans l’ordre de source', () => {
    // ⚠️ Mutation : inverser « À lancer » et « En cours » → rouge.
    const toi = bloc.indexOf("titreSection('À toi'");
    const lancer = bloc.indexOf("titreSection('À lancer'");
    const cours = bloc.indexOf("titreSection('En cours'");
    expect(toi).toBeGreaterThan(-1);
    expect(lancer).toBeGreaterThan(toi);
    expect(cours).toBeGreaterThan(lancer);
    expect(bloc).toContain("titreSection('Maintenant'");
  });

  it('« À lancer » = les voies `lancable` de `modele`, celles qui débloquent une vague d’abord', () => {
    // ⚠️ Mutations : filtrer par `tourne` → rouge ; retirer le tri → rouge.
    expect(bloc).toMatch(/M\.voies\.filter\(M\.lancable\)\.sort\([^;]*debloque\(/);
  });

  it('un groupe vide dit pourquoi : « Rien à lancer », « Rien en cours », « Rien à toi »', () => {
    // ⚠️ Mutation : retirer l'un des trois libellés → rouge.
    for (const vide of ['Rien à lancer', 'Rien en cours', 'Rien à toi']) expect(bloc).toContain(vide);
  });

  it('trois gestes de tout le plan en clair, puis « autres ↓ » ; la section du bas porte le reste, seulement s’il existe', () => {
    // ⚠️ Mutation : `slice(0, 4)` → rouge.
    expect(bloc).toContain('M.gestesLibres.slice(0, 3)');
    expect(bloc).toContain('autres ↓');
    expect(bloc).toContain("'#gestes-bas'");
    expect(script).toMatch(/const gestesBas = M\.gestesLibres\.slice\(3\);\s*if \(gestesBas\.length > 0\) \{[^}]*titreSection\('⚠ Geste humain'/);
  });

  it('plan terminé : « Plan terminé » sous `termine`, qui garde les trois gestes de tout le plan', () => {
    // ⚠️ Mutation : retirer l'appel `gestesEnClair(` de la branche terminée → rouge.
    const debut = bloc.indexOf('if (D.termine) {');
    expect(debut).toBeGreaterThan(-1);
    const branche = bloc.slice(debut, bloc.indexOf('return maint;', debut));
    expect(branche).toContain('Plan terminé');
    expect(branche).toContain('gestesEnClair(');
    expect(fonctionDe(script, 'gestesEnClair')).toContain('M.gestesLibres.slice(0, 3)');
  });

  it('« En cours » : « session à vérifier » est composé ; « depuis » passe en ambre au-delà d’un jour', () => {
    // ⚠️ Mutations : retirer le libellé → rouge ; retirer le seuil 86400 → rouge.
    expect(bloc).toContain("'session à vérifier");
    expect(bloc).toMatch(/enCoursDepuis[\s\S]{0,400}86400/);
    expect(bloc).toMatch(/86400[^\n]*'vieux'/);
  });

  it('une étape `/…` de voie humaine est découpée par `decouperCommande`, jamais le texte libre d’un geste', () => {
    // ⚠️ Mutation : copier `g.texte` → rouge (A34 compterait un troisième appelant).
    expect(bloc).toMatch(/charAt\(0\) === '\/'[\s\S]{0,200}decouperCommande\(/);
    expect(script).toMatch(/function decouperCommande\(/);
  });
});

describe('A65 (SKILL-211) — en-tête : ligne d’état (P5), fraîcheur, compteur, « Depuis »', () => {
  const script = scriptDePage();

  it('`ligneEtatPage` lit `.pull`, jamais `pullEchoue`, et dit les trois états', () => {
    // ⚠️ Mutation : composer « pull OK » sur `!donnees.pullEchoue` → rouge.
    const c = fonctionDe(script, 'ligneEtatPage');
    expect(c.length, 'page.html ne déclare pas `function ligneEtatPage(`').toBeGreaterThan(50);
    expect(c).toMatch(/\.pull\b/);
    expect(c).not.toContain('pullEchoue');
    expect(c).toContain("'pull OK'");
    expect(c).toContain('pull en échec · état local');
    expect(c).toContain('état du pull inconnu');
    expect(script).not.toContain('pullEchoue');
  });

  it('fraîcheur : « régénère avant de décider » sous une condition qui lit `termine` et le seuil d’une heure', () => {
    // ⚠️ Mutation : retirer la garde `termine` → rouge.
    const c = fonctionDe(script, 'ligneEtatPage');
    expect(c).toMatch(/if \((?=[^\n]*termine)(?=[^\n]*3600)[^\n]*\n[^\n]*régénère avant de décider/);
    expect(c).toContain('généré à ');
    expect(c).toMatch(/appendChild\(age\)/);
  });

  it('`compteurLivres` : « tickets livrés dans les vagues », sans pourcentage', () => {
    // ⚠️ Mutation : y composer `pct + ' %'` → rouge.
    const c = fonctionDe(script, 'compteurLivres');
    expect(c.length, 'page.html ne déclare pas `function compteurLivres(`').toBeGreaterThan(50);
    expect(c).toContain('tickets livrés dans les vagues');
    expect(c).toContain('horsParStatut');
    expect(c).not.toContain('%');
  });

  it('`ligneDepuisPage` lit `depuisDetail` et ne reparse jamais la phrase `depuis`', () => {
    // ⚠️ Mutation : reparser `D.depuis` par `.match(/^depuis le dernier point …/)` → rouge.
    const c = fonctionDe(script, 'ligneDepuisPage');
    expect(c.length, 'page.html ne déclare pas `function ligneDepuisPage(`').toBeGreaterThan(50);
    expect(c).toContain('depuisDetail');
    expect(c).not.toMatch(/\.(?:match|exec|test|split|search|replace)\(|new RegExp/);
    expect(c).toContain('devenu lançable');
  });
});

describe('A66 (SKILL-211) — bandeaux : anomalies (P1, P4) et modification (P3)', () => {
  const script = scriptDePage();

  it('la section « Dérives » est supprimée ; les dérives sont lues dans `bandeauAnomalies`', () => {
    // ⚠️ Mutation : rétablir `titreSection('Dérives', …)` → rouge.
    expect(script).not.toContain("titreSection('Dérives'");
    const c = fonctionDe(script, 'bandeauAnomalies');
    expect(c.length, 'page.html ne déclare pas `function bandeauAnomalies(`').toBeGreaterThan(50);
    expect(c).toContain('M.derives');
    expect(c).toContain('.bloque');
    expect(c).toContain('Pull de main en échec');
    expect(c).toContain('Sans états');
  });

  it('`bandeauModification` reconnaît le préfixe de voie par les ids de `voies`, jamais par `V\\d`', () => {
    // ⚠️ Mutation : réintroduire `/^V\d+-[a-z] : /` → rouge.
    const c = fonctionDe(script, 'bandeauModification');
    expect(c.length, 'page.html ne déclare pas `function bandeauModification(`').toBeGreaterThan(50);
    expect(c).toMatch(/\.voies \|\| \[\]\)\.map\(function \(v\) \{ return v\.id; \}\)/);
    expect(c).not.toContain('V\\d');
    expect(c).toContain("'plan'");
    expect(c).toContain('détail');
    expect(c).not.toContain('boutonCopier');
  });

  it('la colonne gauche est re-mesurée quand sa hauteur change (« détail » déplié), pas seulement au chargement et au redimensionnement (P8)', () => {
    // Finding de revue SKILL-211 : déplier le détail du bandeau de modification
    // agrandit la colonne sans nouvelle mesure, qui restait collante sans tenir.
    // ⚠️ Mutation : retirer l'observation de la hauteur de `aside` → rouge.
    expect(script).toMatch(/function ajusterColonne\(\)/);
    expect(script).toContain("window.addEventListener('resize', ajusterColonne);");
    expect(script).toMatch(/new ResizeObserver\(ajusterColonne\)\.observe\(aside\)/);
  });
});

describe('A67 (SKILL-211) — copie, stockage local et cartes de « Vagues »', () => {
  const script = scriptDePage();

  it('chaque `localStorage.` du script est dans un bloc `try`', () => {
    // ⚠️ Mutation : retirer un `try` → rouge.
    const occ = [...script.matchAll(/localStorage\./g)];
    expect(occ.length, 'aucun `localStorage.` dans page.html').toBeGreaterThan(0);
    for (const o of occ) {
      const chaine = englobantes(script, o.index);
      const debutLigne = script.lastIndexOf('\n', o.index) + 1;
      const avant = script.slice(debutLigne, o.index);
      const garde = /\btry \{/.test(avant) || chaine.slice(1).some((l) => /\btry \{/.test(l));
      expect(garde, `localStorage hors d’un try : ${chaine[0].trim()}`).toBe(true);
    }
  });

  it('`cleStockage` compose `suivi:<depot>:<sujet>:<usage>` ; la trace de copie est par génération, et les autres sont purgées', () => {
    // ⚠️ Mutation : retirer la purge (`removeItem`) → rouge.
    const c = fonctionDe(script, 'cleStockage');
    expect(c.length, 'page.html ne déclare pas `function cleStockage(`').toBeGreaterThan(20);
    expect(c).toContain("'suivi:'");
    expect(c).toContain('.depot');
    expect(c).toContain('.sujet');
    expect(script).toMatch(/cleStockage\('copie:' \+ entete\.dataset\.genere\)/);
    expect(script).toContain('localStorage.removeItem(');
    expect(script).toContain('copiée à ');
    expect(script).toContain("'Copié ✓'");
  });

  it('le brouillon et la page définitive d’un même plan ont chacun leur famille de traces, et ne purgent que la leur', () => {
    // Finding de revue SKILL-211 : même `depot`, même `sujet`, `genere`
    // différents — avec une seule famille, chacune des deux pages, ouvertes côte
    // à côte pendant un --replan, effaçait les traces de l'autre à chaque
    // rechargement.
    // ⚠️ Mutation : purger par `cleStockage('copie:')` quelle que soit la page → rouge.
    const purge = fonctionDe(script, 'purgerTraces');
    expect(purge.length, 'page.html ne déclare pas `function purgerTraces(`').toBeGreaterThan(20);
    expect(purge).toContain("cleStockage(D.brouillon ? 'copie-brouillon:' : 'copie:')");
    expect(script).toContain(
      "D.brouillon ? cleStockage('copie-brouillon:' + entete.dataset.genere) : cleStockage('copie:' + entete.dataset.genere)"
    );
  });

  it('commands/suivi.md ne décrit plus la commande grisée sans bouton, ni les trois paliers de vieillissement', () => {
    // Findings de revue SKILL-211 : la page ne montre plus une commande non
    // active (« À lancer » ne porte que les voies `lancable`, les cartes de
    // « Vagues » aucune commande), et l'âge n'est plus marqué qu'au-delà d'une
    // heure sur un plan actif (P5 : pas d'alerte de fraîcheur sur un plan
    // terminé ; P4 : jamais de rouge sur une page simplement ancienne).
    // ⚠️ Mutation : rétablir « l'affiche grisée, sans bouton » ou « neutre sous
    // 15 min » dans commands/suivi.md → rouge.
    const skill = fs.readFileSync(path.join(REPO_ROOT, 'commands', 'suivi.md'), 'utf8').replace(/\r\n/g, '\n');
    expect(skill).not.toMatch(/grisée,\s+sans\s+bouton/);
    expect(skill).not.toMatch(/neutre\s+sous\s+15\s+min/);
    expect(skill).not.toMatch(/franchement\s+marqué/);
  });

  it('les cartes de voie de « Vagues » n’appellent ni `boutonCopier` ni `blocCommande` ; une voie lançable y renvoie à « Maintenant »', () => {
    // ⚠️ Mutation : rétablir `blocCommande(v)` dans la carte de voie → rouge.
    const debut = script.indexOf("titreSection('Vagues'");
    expect(debut).toBeGreaterThan(-1);
    const fin = script.indexOf('\n    // ----', debut);
    const vagues = script.slice(debut, fin < 0 ? undefined : fin);
    expect(vagues).not.toMatch(/boutonCopier\(|blocCommande\(/);
    expect(vagues).toContain("'#maint-'");
    expect(vagues).toContain("'○ à lancer'");
  });
});

describe('A68 (SKILL-211) — P9 : les champs de SKILL-213 ne s’affichent que présents', () => {
  const script = scriptDePage();

  for (const champ of ['pull', 'pullCause', 'depuisDetail', 'devenusLancables', 'enCoursDepuis']) {
    it(`chaque lecture de \`.${champ}\` est gardée par un test de présence (ou une comparaison stricte)`, () => {
      // ⚠️ Mutation : `el('span', null, D.pullCause || '— ')` hors d'un `if (D.pullCause)` → rouge.
      const occ = [...script.matchAll(new RegExp(`\\.${champ}\\b`, 'g'))];
      expect(occ.length, `page.html ne lit pas \`.${champ}\``).toBeGreaterThan(0);
      const garde = new RegExp(`\\bif \\([^\\n]*\\.${champ}\\b`);
      const comparaison = new RegExp(`\\.${champ}\\s*===\\s*'`);
      for (const o of occ) {
        const chaine = englobantes(script, o.index);
        const ok = comparaison.test(chaine[0]) || chaine.some((l) => garde.test(l));
        expect(ok, `lecture non gardée de .${champ} : ${chaine[0].trim()}`).toBe(true);
      }
    });
  }

  it('aucun libellé de remplacement pour une donnée absente (ni « — » ni « None »)', () => {
    // ⚠️ Mutation : afficher `'— '` quand la valeur manque → rouge.
    expect(script).not.toMatch(/'—\s*'|'None'/);
  });
});

// ---------------------------------------------------------------------------
// A69 à A73 — SKILL-212 (specs/skill-212.md, § Tests) : le bas de la page d'un
// plan — frise des vagues, vagues faites en une ligne, cartes de voie compactes,
// liens de puce, alertes actives / historique, index des alertes, règles du plan,
// ordre du bas. Même méthode que A63 à A68 : le texte du `<script>` de
// `page.html`, chaque élément testé composé dans une FONCTION NOMMÉE
// (`etatVague` de `modele`, `etiquetteFrise`, `frise`, `vagueFaite`,
// `carteVoie`, `lienTicket`, `alertesDe`, `indexAlertes`, `sectionsDuBas`,
// `ouvrirVers`) que `fonctionDe` délimite. Quand une fonction ne lit que ses
// arguments (`lienTicket`, `libelleIndex`), elle est aussi JOUÉE : son texte est
// évalué hors de la page, sur des entrées construites ici.
// ---------------------------------------------------------------------------

/** Évalue des fonctions nommées du script hors de la page ; `globales` = noms libres qu'elles lisent. */
function jouer(script, noms, retour, globales = {}) {
  const src = noms.map((n) => fonctionDe(script, n)).join('\n');
  const cles = Object.keys(globales);
  return new Function(...cles, `${src}\nreturn ${retour};`)(...cles.map((k) => globales[k]));
}

describe('A69 (SKILL-212) — frise des vagues : états, étiquettes, vague courante, ordre d’exécution (P7)', () => {
  const html = fs.readFileSync(GABARIT_PAGE, 'utf8').replace(/\r\n/g, '\n');
  const script = scriptDePage();
  const etat = fonctionDe(script, 'etatVague');
  const frise = fonctionDe(script, 'frise');
  const etiquette = fonctionDe(script, 'etiquetteFrise');
  const segments = fonctionDe(script, 'segmentsFrise');

  it('`frise`, `segmentsFrise`, `etiquetteFrise` et `etatVague` sont des fonctions nommées du script', () => {
    expect(frise.length, 'page.html ne déclare pas `function frise(`').toBeGreaterThan(200);
    expect(segments.length, 'page.html ne déclare pas `function segmentsFrise(`').toBeGreaterThan(200);
    expect(etiquette.length, 'page.html ne déclare pas `function etiquetteFrise(`').toBeGreaterThan(50);
    expect(etat.length, '`modele` ne déclare pas `function etatVague(`').toBeGreaterThan(50);
  });

  it('ordre des états de vague : ▶ `tourne`, puis ○ `lancable`, puis ✋ `aToi`, puis ⊘ `bloquee` ; `etat === bloquee` rend ⏸', () => {
    // ⚠️ Mutation : tester `bloquee` avant `lancable` dans `etatVague` → rouge.
    const pos = ['tourne', 'lancable', 'aToi', 'bloquee'].map((p) => etat.indexOf(`s.some(${p})`));
    for (const p of pos) expect(p, 'un prédicat manque à etatVague').toBeGreaterThan(-1);
    expect(pos[0] < pos[1] && pos[1] < pos[2] && pos[2] < pos[3], `ordre de source : ${pos.join(' < ')}`).toBe(true);
    expect(etat).toMatch(/if \(vg\.etat === 'bloquee'\) return 'attend';/);
    const sym = script.match(/const SYMBOLE_VAGUE = \{([^}]*)\}/);
    expect(sym, 'const SYMBOLE_VAGUE introuvable').not.toBeNull();
    for (const [k, s] of [['tourne', '▶'], ['lancer', '○'], ['toi', '✋'], ['bloquee', '⊘'], ['attend', '⏸'], ['faite', '✓']]) {
      expect(sym[1], `SYMBOLE_VAGUE.${k}`).toContain(`${k}: '${s}'`);
    }
  });

  it('la frise et la pastille de la vague portent le même état : `etatVague`, par `SYMBOLE_VAGUE`', () => {
    // ⚠️ Mutation : composer le libellé de frise depuis `vg.etat` brut → rouge.
    expect(etiquette).toContain('SYMBOLE_VAGUE[');
    expect(etiquette).toContain('etatVague(');
    const carte = fonctionDe(script, 'carteVague');
    expect(carte.length, 'page.html ne déclare pas `function carteVague(`').toBeGreaterThan(100);
    expect(carte).toContain('SYMBOLE_VAGUE[');
    expect(carte).toContain('etatVague(');
  });

  it('⊘, pas ⛔ : le script ne contient pas l’emoji', () => {
    expect(script).not.toContain('⛔');
  });

  it('étiquette omise, jamais coupée : `etiquetteFrise` rend le libellé entier ou rien, jamais pour une vague non faite ni la dernière', () => {
    // ⚠️ Mutations : y appeler `couper(` → rouge ; retirer l'exclusion de la
    // dernière (`!derniere`) → rouge.
    expect(etiquette).not.toMatch(/slice\(|substring\(|couper\(/);
    expect(etiquette).toMatch(/if \((?=[^\n]*\.etat === 'faite')(?=[^\n]*!derniere)[^\n]*\) return '';/);
    expect(etiquette).toContain('vg.id');
    // Le texte d'un libellé de frise n'est écrit que par `etiquetteFrise`.
    expect(script).toMatch(/\.textContent = etiquetteFrise\(/);
  });

  it('vague courante : `frise` choisit la première vague, dans l’ordre du plan, dont `etat !== faite` ; son point est cerclé', () => {
    // ⚠️ Mutation : `M.vagues.find(function (vg) { return vg.etat === 'ouverte'; })` → rouge.
    expect(frise).toMatch(/const courante = M\.vagues\.find\(function \(vg\) \{ return vg\.etat !== 'faite'; \}\);/);
    expect(frise).toContain('vg === courante');
    expect(html).toMatch(/\.wave\.courant::before\{[^}]*box-shadow/);
  });

  it('ordre d’exécution : la note `note-ordre` est composée sous une condition qui compare `apres` à la numérotation', () => {
    // ⚠️ Mutation : retirer la condition (note toujours composée) → rouge.
    expect(frise).toMatch(/if \([^\n]*\.apres\b[^\n]*numero\([^\n]*>[^\n]*numero\([^\n]*\n[^\n]*'note-ordre'/);
    expect(fonctionDe(script, 'numero').length, 'page.html ne déclare pas `function numero(`').toBeGreaterThan(20);
  });

  it('segments cliquables, ⊘ avec sa raison au survol, ⏸ avec ce qu’elle attend ; dans la barre collante aussi', () => {
    // ⚠️ Mutation : ne pas poser les segments dans la barre collante → rouge.
    expect(segments).toMatch(/lien\('#' \+ vg\.id/);
    expect(segments).toContain('raisonBloquee(');
    expect(segments).toContain('.attend');
    expect(script).toMatch(/barre\.appendChild\(segmentsFrise\(/);
    expect(html).toMatch(/#barre-collante \.segbar\{[^}]*flex:1/);
  });
});

describe('A70 (SKILL-212) — vagues faites : une ligne `<details>`, tout déplier, ancre qui ouvre, dépliage mémorisé (P6)', () => {
  const script = scriptDePage();
  const vf = fonctionDe(script, 'vagueFaite');
  const ov = fonctionDe(script, 'ouvrirVers');

  it('`vagueFaite` et `ouvrirVers` sont des fonctions nommées du script', () => {
    expect(vf.length, 'page.html ne déclare pas `function vagueFaite(`').toBeGreaterThan(100);
    expect(ov.length, 'page.html ne déclare pas `function ouvrirVers(`').toBeGreaterThan(50);
  });

  it('une vague faite = un `details` natif, ancré à son id, qui porte ses puces dans le DOM dès le rendu', () => {
    // ⚠️ Mutation : ne créer les puces qu'à l'événement `toggle` → rouge.
    expect(vf).toMatch(/el\('details', 'wave faite'\)/);
    expect(vf).toMatch(/\.id = vg\.id/);
    expect(vf).toContain('corpsVague(');
    expect(vf).not.toMatch(/'toggle'/);
    expect(vf).not.toMatch(/display|hidden/);
    expect(fonctionDe(script, 'corpsVague')).toContain('carteVoie(');
    // « V3 ✓ titre · 6 tickets » : repliée par défaut, le mur de puces disparaît.
    expect(vf).toContain("pluriel(vg.ticketsTotal, 'ticket')");
    expect(vf).not.toMatch(/\.open = /);
  });

  it('« finie il y a … » seulement quand `finieLe` est présent (P9)', () => {
    // ⚠️ Mutation : composer « finie il y a » sans garde → rouge (A73, P9).
    expect(vf).toContain("'finie il y a '");
    expect(vf).toMatch(/if \(vg\.finieLe/);
  });

  it('un bouton « tout déplier / tout replier » au-dessus des vagues', () => {
    // ⚠️ Mutation : retirer le bouton → rouge.
    expect(script).toContain("'▸ tout déplier'");
    expect(script).toContain("'▾ tout replier'");
    expect(script).toContain("querySelectorAll('details.wave.faite')");
  });

  it('`ouvrirVers` ouvre les `details` ancêtres avant le défilement ; branché sur `hashchange` et sur le clic', () => {
    // ⚠️ Mutation : défiler avant d'ouvrir → rouge ; retirer l'écoute de `hashchange` → rouge.
    expect(ov).toContain("tagName === 'DETAILS'");
    const ouvre = ov.indexOf('.open = true');
    const defile = ov.indexOf('scrollIntoView(');
    expect(ouvre).toBeGreaterThan(-1);
    expect(defile).toBeGreaterThan(ouvre);
    expect(script).toMatch(/addEventListener\('hashchange', [\s\S]{0,200}ouvrirVers\(/);
    expect(script).toMatch(/addEventListener\('click', [\s\S]{0,400}ouvrirVers\(/);
  });

  it('le dépliage est mémorisé sous `cleStockage(\'ouvert\')`, par les accès sous `try` de SKILL-211', () => {
    // ⚠️ Mutation : mémoriser sous une autre clé (`'suivi-ouvert'`) → rouge.
    expect(script).toContain("cleStockage('ouvert')");
    const mem = fonctionDe(script, 'memoriser');
    expect(mem.length, 'page.html ne déclare pas `function memoriser(`').toBeGreaterThan(20);
    expect(mem).toContain('lireStockage(');
    expect(mem).toContain('ecrireStockage(');
    expect(mem).not.toContain('localStorage');
    for (const n of ['lireStockage', 'ecrireStockage']) expect(fonctionDe(script, n)).toContain('try {');
    const rest = fonctionDe(script, 'restaurerDepliage');
    expect(rest.length, 'page.html ne déclare pas `function restaurerDepliage(`').toBeGreaterThan(50);
    expect(rest).toContain('details[data-memo]');
    expect(rest).toMatch(/addEventListener\('toggle'[\s\S]{0,120}memoriser\(/);
  });
});

describe('A71 (SKILL-212) — cartes de voie compactes et puces de ticket (P2, P8, P9)', () => {
  const html = fs.readFileSync(GABARIT_PAGE, 'utf8').replace(/\r\n/g, '\n');
  const style = (html.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '';
  const script = scriptDePage();
  const cv = fonctionDe(script, 'carteVoie');
  const lt = fonctionDe(script, 'lienTicket');

  it('`carteVoie` et `lienTicket` sont des fonctions nommées du script', () => {
    expect(cv.length, 'page.html ne déclare pas `function carteVoie(`').toBeGreaterThan(200);
    expect(lt.length, 'page.html ne déclare pas `function lienTicket(`').toBeGreaterThan(50);
  });

  it('lien de puce : composé depuis `.racine` et `.fichier`, `vscode://file/`, `#` et `?` échappés, sous garde des deux', () => {
    // ⚠️ Mutations : composer `'specs/' + t.id.toLowerCase() + '.md'` → rouge ;
    // retirer l'échappement de `#` → rouge.
    expect(lt).toContain("'vscode://file/'");
    expect(lt).toMatch(/encodeURI\(D\.racine \+ '\/' \+ t\.fichier\)/);
    expect(lt).toMatch(/if \(D\.racine && t\.fichier\)/);
    expect(lt).not.toContain('toLowerCase()');
    expect(lt).not.toContain("'specs/'");
    expect(fonctionDe(script, 'pastille')).toContain('lienTicket(');
  });

  it('lien de puce, joué : le `file` du ticket tel quel, espaces encodés, `#` et `?` échappés ; sans racine ni fichier, pas de lien', () => {
    // ⚠️ Mutation : retirer `.replace(/#/g, '%23')` → rouge (le `#` ouvrirait un fragment).
    const D = { racine: 'C:/Users/gibou/cockpitLean- Risque' };
    const lienTicket = jouer(script, ['lienTicket'], 'lienTicket', { D });
    expect(lienTicket({ id: 'RISQUE-11', fichier: 'docs/tickets/risque#11?.md' }))
      .toBe('vscode://file/C:/Users/gibou/cockpitLean-%20Risque/docs/tickets/risque%2311%3F.md');
    expect(lienTicket({ id: 'RISQUE-11', fichier: null })).toBeNull();
    expect(lienTicket({ id: 'RISQUE-11' })).toBeNull();
    const sansRacine = jouer(script, ['lienTicket'], 'lienTicket', { D: { racine: null } });
    expect(sansRacine({ id: 'RISQUE-11', fichier: 'specs/risque-11.md' })).toBeNull();
  });

  it('un seul Copier par commande : `carteVoie` n’appelle ni `boutonCopier` ni `blocCommande`', () => {
    // ⚠️ Mutation : y rappeler `blocCommande(v.commande)` → rouge.
    expect(cv).not.toMatch(/boutonCopier\(|blocCommande\(/);
    expect(cv).not.toContain('.commande');
  });

  it('libellé d’état cliquable vers sa ligne de « Maintenant » ; « → débloque » composé depuis `debloque(`', () => {
    // ⚠️ Mutation : composer « → débloque » depuis `vg.attend` → rouge.
    expect(cv).toMatch(/'#maint-' \+ v\.id/);
    for (const lib of ["'○ à lancer'", "'▶ en cours'", "'✋ à toi'", "'⊘ bloquée'", "'⏸ attend'", "'✓ fait'"]) expect(cv).toContain(lib);
    expect(cv).toMatch(/M\.debloque\(v\)/);
    expect(cv).toContain("'→ débloque '");
  });

  it('voie bloquée : sa raison (`raisonBloquee`) et un renvoi au bandeau d’anomalies', () => {
    // ⚠️ Mutation : retirer le renvoi `#anomalies` → rouge.
    expect(cv).toContain('M.raisonBloquee(v)');
    expect(cv).toContain("'#anomalies'");
  });

  it('les étapes d’une voie faite sont repliées dans sa carte', () => {
    // ⚠️ Mutation : rendre les étapes d'une voie faite en clair → rouge.
    expect(cv).toMatch(/M\.faite\(v\)[\s\S]{0,300}el\('details', 'notes-pliees'\)/);
  });

  it('grille 1 / 2 / 3 colonnes (~720 / ~1100 px de contenu) ; jauge de vague de 4 px, piste visible', () => {
    // ⚠️ Mutations : retirer le palier de 1100 px → rouge ; jauge à 10 px → rouge.
    expect(style).toMatch(/\.main\{[^}]*container-type:inline-size/);
    expect(style).toMatch(/@container \(min-width:720px\)\{[^@]*repeat\(2,1fr\)/);
    expect(style).toMatch(/@container \(min-width:1100px\)\{[^@]*repeat\(3,1fr\)/);
    expect(style).toMatch(/\.jauge\{[^}]*height:4px[^}]*background:var\(--ink-line\)/);
    expect(fonctionDe(script, 'carteVague')).toContain("'jauge'");
  });

  it('rules/page-plan-suivi.md, « Tickets » : le lien suit le `file` du ticket, plus `specs/<id>.md`', () => {
    // Constat de maturation de SKILL-212 : dans `cockpitLean- Risque`, 164
    // tickets sur 185 ont un `file` hors de `specs/<id>.md`. La règle s'injecte
    // à chaque édition de page.html : fausse, elle prescrirait l'erreur.
    // ⚠️ Mutation : rétablir `vscode://file/<checkout main>/specs/<id>.md` → rouge.
    const regle = fs.readFileSync(path.join(REPO_ROOT, 'rules', 'page-plan-suivi.md'), 'utf8');
    expect(regle).not.toContain('specs/<id>.md');
    expect(regle).toContain('vscode://file/<racine>/<fichier>');
  });
});

describe('A72 (SKILL-212) — alertes actives / historique, index des alertes, règles du plan, « à revoir » (P7, P10)', () => {
  const script = scriptDePage();
  const ad = fonctionDe(script, 'alertesDe');
  const ix = fonctionDe(script, 'indexAlertes');
  const modele = fonctionDe(script, 'modele');

  it('`alertesDe` et `indexAlertes` sont des fonctions nommées du script', () => {
    expect(ad.length, 'page.html ne déclare pas `function alertesDe(`').toBeGreaterThan(100);
    expect(ix.length, 'page.html ne déclare pas `function indexAlertes(`').toBeGreaterThan(100);
  });

  it('`alertesDe` lit `actives` et `historiques` de `modele`, sans prédicat redéfini ; l’historique est replié', () => {
    // ⚠️ Mutation : recalculer l'historique par `faite(` ou `.historique` dans alertesDe → rouge.
    expect(ad).toMatch(/M\.actives\.filter\(/);
    expect(ad).toMatch(/M\.historiques\.filter\(/);
    expect(ad).not.toMatch(/\.historique\b|faite\(|clos\(texte\)/);
    expect(ad).toContain(' sur du travail fait');
    expect(ad).toMatch(/el\('details'/);
    expect(ad).toMatch(/el\('strong'/);
    expect(ad).toContain('accroche(');
  });

  it('une alerte, un domicile : rattachée à la vague de `voies[0]`, poussée dans une seule vague', () => {
    // ⚠️ Mutation : pousser l'alerte dans chaque vague de ses voies (dans
    // `modele` par `vs.forEach(`, ou dans `alertesDe` par `.voies`) → rouge.
    expect(modele).toMatch(/const v = voieParId\[vs\[0\]\] \|\| null;/);
    expect(modele.split('.push(item)').length - 1).toBe(2); // une règle, ou une vague
    expect(modele).not.toMatch(/vs\.(?:forEach|map)\(/);
    expect(ad).not.toMatch(/\.voies\b/);
    expect(script).not.toContain('alertesRattachees');
  });

  it('index des alertes : replié tout entier sous `termine` ; actives en clair et historique replié en grand écran seulement', () => {
    // ⚠️ Mutation : composer la section en clair même sous `termine` → rouge.
    expect(ix).toMatch(/if \(!D\.termine\) \{[\s\S]*'index-alertes grand-seul'/);
    expect(ix).toContain('petit-seul');
    expect(ix).not.toMatch(/\.open = true/);
    expect(ix).toContain("titreSection('Alertes'");
  });

  it('plan terminé (finding 3) : aucun `details` de l’index ne porte de `data-memo` — un dépliage mémorisé du plan actif ne le rouvre pas', () => {
    // La clé `ouvert` est commune à tout le plan : un `data-memo` posé aussi
    // sous `termine` restaurerait au chargement le dépliage de la vie active.
    // ⚠️ Mutation : poser `compact.dataset.memo` sans garde de `termine` → rouge.
    function noeud(tag, classe, texte) {
      return { tag, classe, texte, dataset: {}, enfants: [], appendChild(c) { this.enfants.push(c); return c; } };
    }
    const globales = {
      el: noeud,
      lien: (href, texte, classe) => Object.assign(noeud('a', classe, texte), { href }),
      titreSection: (libelle, sous) => noeud('h2', null, libelle + (sous ? ' ' + sous : '')),
    };
    const indexAlertes = jouer(script, ['pluriel', 'couper', 'accroche', 'libelleIndex', 'indexAlertes'], 'indexAlertes', globales);
    const M = {
      voieParId: { 'V1-a': {}, 'V1-b': {} }, vagueParId: { V1: {} },
      actives: [{ voie: 'V1-a', vague: 'V1', texte: 'Cache : relancer la purge' }],
      historiques: [{ voie: 'V1-b', vague: 'V1', texte: 'Ancien : PRECON-05 livré' }],
    };
    const memos = (noeuds) => noeuds.flatMap(function tous(n) { return [n.dataset.memo, ...n.enfants.flatMap(tous)]; }).filter(Boolean);
    expect(memos(indexAlertes(M, { termine: false })), 'plan actif : le dépliage de l’index doit rester mémorisé').toContain('alertes-compact');
    expect(memos(indexAlertes(M, { termine: true }))).toEqual([]);
  });

  it('§ Gabarit du plan de commands/suivi.md (finding 1) : l’alerte est décrite là où la page la rend', () => {
    // Le paragraphe des alertes du § Gabarit du plan est lu par l'agent qui
    // rédige un plan : il doit dire où la page range une alerte chaîne (règle
    // du plan, repliée) et une alerte objet (la seule vague de sa première voie).
    // ⚠️ Mutation : rétablir « reste dans la section globale « Alertes »,
    // numérotée » ou « une seule fois par vague » → rouge.
    const skill = fs.readFileSync(path.join(REPO_ROOT, 'commands', 'suivi.md'), 'utf8').replace(/\r\n/g, '\n');
    const debut = skill.search(/^## Gabarit du plan\b/m);
    const fin = skill.search(/^## Gabarit du rendu\b/m);
    expect(debut, 'pas de § Gabarit du plan').toBeGreaterThan(-1);
    const paragraphe = skill.slice(debut, fin).split(/\n\n/).find((p) => p.startsWith('Une alerte est une chaîne')) || '';
    expect(paragraphe, 'pas de paragraphe « Une alerte est une chaîne »').not.toBe('');
    expect(paragraphe).not.toMatch(/« Alertes »,\s+numérotée/);
    expect(paragraphe).not.toMatch(/une seule fois\s+par vague/);
    expect(paragraphe).not.toMatch(/jamais en cherchant un id/);
    expect(paragraphe).toContain('Règles du plan');
    expect(paragraphe).toMatch(/première\s+voie/);
    expect(paragraphe).toMatch(/sur du travail\s+fait/);
  });

  it('un libellé d’index mène à la voie et ne répète pas son identifiant', () => {
    // ⚠️ Mutation : composer `'→ ' + a.voie` dans le libellé → rouge.
    expect(ix).toMatch(/lien\('#' \+ a\.voie, libelleIndex\(a, M\)/);
    expect(fonctionDe(script, 'libelleIndex')).not.toMatch(/\.voie\b/);
    const M = { voieParId: { 'API-a': {}, 'V1-b': {} }, vagueParId: { V1: {} } };
    const libelleIndex = jouer(script, ['couper', 'accroche', 'libelleIndex'], 'libelleIndex');
    const a = libelleIndex({ voie: 'V1-b', texte: 'V1-b : PRECON-06 touche le cache des précons, relancer la purge après livraison' }, M);
    expect(a).not.toContain('V1-b');
    expect(a.startsWith('PRECON-06 touche')).toBe(true);
    // Une voie nommée autrement que `Vn-x` est reconnue par les ids réels.
    expect(libelleIndex({ voie: 'API-a', texte: 'API-a — contrat à figer avant la V2' }, M)).not.toContain('API-a');
    // Une accroche qui n'est pas un identifiant reste le libellé.
    expect(libelleIndex({ voie: 'V1-b', texte: 'Cache des précons : relancer la purge' }, M)).toBe('Cache des précons');
    // Une accroche qui s'OUVRE sur l'identifiant (constaté au rendu réel de
    // `audit-code` : « V5-i passe par les hubs … ») le perd en tête.
    // ⚠️ Mutation : retirer le retrait de l'identifiant de tête → rouge.
    expect(libelleIndex({ voie: 'V1-b', texte: 'V1-b passe par les hubs du cache, que PRECON-06 retouche : détail' }, M))
      .toBe('passe par les hubs du cache, que PRECON-06 retouche');
  });

  it('règle du plan (alerte sans voie) : neutre, repliée en bas ; la section « Alertes » numérotée disparaît', () => {
    // ⚠️ Mutation : rétablir `el('ol', 'alerts')` → rouge.
    const bas = fonctionDe(script, 'sectionsDuBas');
    expect(bas).toContain('M.regles');
    expect(bas).toMatch(/el\('details', 'regles'\)/);
    expect(script).not.toContain("el('ol', 'alerts')");
    expect(script).not.toContain('règles transverses du plan');
  });

  it('marque « à revoir » : composée depuis `clos(`, sur une alerte, une étape, un geste, une règle', () => {
    // ⚠️ Mutation : retirer l'appel `M.clos(` de `marqueARevoir` → rouge.
    const mr = fonctionDe(script, 'marqueARevoir');
    expect(mr.length, 'page.html ne déclare pas `function marqueARevoir(`').toBeGreaterThan(50);
    expect(mr).toMatch(/M\.clos\(/);
    expect(mr).toContain('à revoir');
    expect(ad).toContain('marqueARevoir(');
    expect(fonctionDe(script, 'carteVoie')).toContain('marqueARevoir(');
    expect(fonctionDe(script, 'sectionsDuBas').split('marqueARevoir(').length - 1).toBeGreaterThanOrEqual(2);
  });
});

describe('A73 (SKILL-212) — bas de page : ordre fixe (P10) ; P9 sur les champs de SKILL-213 lus ici', () => {
  const script = scriptDePage();
  const bas = fonctionDe(script, 'sectionsDuBas');

  it('`sectionsDuBas` est une fonction nommée du script', () => {
    expect(bas.length, 'page.html ne déclare pas `function sectionsDuBas(`').toBeGreaterThan(200);
  });

  it('(réécrit par SKILL-214, puis SKILL-262) ordre du bas : gestes → gestes faits → en attente → à maturer avant placement → hors vagues → règles, dans l’ordre de source', () => {
    // ⚠️ Mutation : permuter « En attente » et « Hors vagues » → rouge ; placer
    // « Gestes faits » après « En attente » → rouge ; permuter « À maturer avant
    // placement » et « Hors vagues » → rouge (SKILL-262, Test 13).
    const pos = [
      "titreSection('⚠ Geste humain'",
      "titreSection('Gestes faits'",
      "titreSection('En attente'",
      "titreSection('À maturer avant placement'",
      "titreSection('Hors vagues'",
      "titreSection('Règles du plan'",
    ].map((t) => bas.indexOf(t));
    for (const p of pos) expect(p, 'une section du bas manque à sectionsDuBas').toBeGreaterThan(-1);
    expect(pos.every((p, i) => i === 0 || pos[i - 1] < p), `ordre de source : ${pos.join(' < ')}`).toBe(true);
  });

  it('légende complète en pied (finding 2) : chaque symbole d’état que la page pose y figure, « fait » par ✓', () => {
    // ⚠️ Mutations : laisser « ✔ fait » au pied → rouge ; garder `shipped: '✔'`
    // dans LIBELLE_STATUT (la puce dirait ✔ ce que la frise dit ✓) → rouge.
    const html = fs.readFileSync(GABARIT_PAGE, 'utf8').replace(/\r\n/g, '\n');
    const legende = (html.match(/<footer>\s*<span>([^<]*)<\/span>/) || [])[1] || '';
    expect(legende, 'pas de légende en pied de page.html').not.toBe('');
    const sym = (script.match(/const SYMBOLE_VAGUE = \{([^}]*)\}/) || [])[1] || '';
    for (const [k, lib] of [['lancer', 'à lancer'], ['tourne', 'en cours'], ['faite', 'fait'], ['attend', 'attend'], ['bloquee', 'bloquée'], ['toi', 'à toi']]) {
      const s = (sym.match(new RegExp(`\\b${k}: '([^']+)'`)) || [])[1];
      expect(s, `SYMBOLE_VAGUE.${k} introuvable`).toBeDefined();
      expect(legende, `la légende ne dit pas « ${s} ${lib} »`).toContain(`${s} ${lib}`);
    }
    expect(legende).toContain('⚠ alerte');
    expect(legende).not.toContain('✔');
    const statut = (script.match(/const LIBELLE_STATUT = \{([^}]*)\}/) || [])[1] || '';
    expect(statut).toContain("shipped: '✓'");
    expect(statut).toContain("merged: '✓'");
    // ✔ ne survit que comme valeur de donnée (`marqueur`, posé par render.mjs), jamais affiché.
    expect(script.replace(/v\.marqueur === '✔'/g, '')).not.toContain('✔');
  });

  it('hors vagues : des puces, ou une liste dès qu’une entrée dépasse ~30 caractères', () => {
    // ⚠️ Mutation : retirer la bascule en liste → rouge.
    expect(bas).toMatch(/\.length > 30/);
    expect(bas).toContain("'hors-liste'");
  });

  for (const champ of ['finieLe', 'racine', 'fichier']) {
    it(`chaque lecture de \`.${champ}\` est gardée par un test de présence`, () => {
      // ⚠️ Mutation : lire `vg.finieLe` hors d'un `if (vg.finieLe …)` → rouge.
      const occ = [...script.matchAll(new RegExp(`\\.${champ}\\b`, 'g'))];
      expect(occ.length, `page.html ne lit pas \`.${champ}\``).toBeGreaterThan(0);
      const garde = new RegExp(`\\bif \\([^\\n]*\\.${champ}\\b`);
      for (const o of occ) {
        const chaine = englobantes(script, o.index);
        expect(chaine.some((l) => garde.test(l)), `lecture non gardée de .${champ} : ${chaine[0].trim()}`).toBe(true);
      }
    });
  }
});

// ---------------------------------------------------------------------------
// A74 à A81 — SKILL-214 (specs/skill-214.md, § Tests) : le format du plan porte
// un `id` par geste humain et une nature / gravité par alerte ; l'état d'un
// geste n'est PAS dans le plan (D1 de SKILL-118) : il est déclaré par
// `--geste-fait` / `--geste-pas-fait` et reporté par la page (`gestesFaits`,
// en paires `{ id, texte }`), sur le modèle de `--fait` / `faites`.
// ---------------------------------------------------------------------------

describe('A74 (SKILL-214) — lirePlan : un geste humain est une chaîne ou `{ id, texte }`', () => {
  const avecGestes = (gestes) => {
    const p = planType();
    p.gestesHumains = gestes;
    return JSON.stringify(p);
  };

  it('chaîne → acceptée (état non dit)', () => {
    // ⚠️ Mutation : retirer la sortie anticipée `typeof g === 'string'` de
    // `validerGestes` (une chaîne tombe dans le refus de forme) → rouge.
    expect(() => lirePlan(avecGestes(['POST /api/admin/recompute']))).not.toThrow();
  });

  it('`{ id, texte }` → accepté, sans avertissement de clé inconnue', () => {
    // ⚠️ Mutation : refuser tout geste qui n'est pas une chaîne (le refus de
    // forme de `validerGestes` sans sa branche objet) → rouge.
    const { avertissements } = lirePlan(avecGestes([{ id: 'G1', texte: 'purger le cache' }, 'POST /x']));
    expect(avertissements).toEqual([]);
  });

  for (const [cas, gestes, motif] of [
    ['objet sans `id`', [{ texte: 'purger le cache' }], /geste humain n° 1[\s\S]*purger le cache/],
    ['`id` vide', [{ id: '', texte: 'purger le cache' }], /geste humain n° 1[\s\S]*purger le cache/],
    ['`texte` vide', [{ id: 'G1', texte: '' }], /geste humain n° 1/],
    ['`texte` absent', [{ id: 'G1' }], /geste humain n° 1/],
    ['`id` en double', [{ id: 'G1', texte: 'a' }, { id: 'G1', texte: 'b' }], /geste humain n° 2[\s\S]*G1/],
    ['nombre', [42], /geste humain n° 1/],
    ['tableau', [['G1', 'a']], /geste humain n° 1/],
  ]) {
    it(`${cas} → refus nommant le geste`, () => {
      // ⚠️ Mutation : ne pas contrôler l'unicité des `id` → rouge (cas « `id` en double »).
      expect(() => lirePlan(avecGestes(gestes))).toThrow(motif);
    });
  }

  for (const [cas, valeur] of [['chaîne', 'purger le cache'], ['objet', { id: 'G1', texte: 'x' }]]) {
    it(`\`gestesHumains\` ${cas} (pas un tableau) → refus nommant la clé`, () => {
      // ⚠️ Mutation : ne pas contrôler que `gestesHumains` est un tableau → rouge
      // (aujourd'hui une chaîne casse le `.map` du rendu).
      expect(() => lirePlan(avecGestes(valeur))).toThrow(/gestesHumains/);
    });
  }
});

describe('A75 (SKILL-214) — lirePlan : nature et gravité d’une alerte', () => {
  const avecAlertes = (alertes) => {
    const p = planType();
    p.alertes = alertes;
    return JSON.stringify(p);
  };

  it('objet sans `voies` → accepté', () => {
    // ⚠️ Mutation : rendre `voies` obligatoire (garde `a.voies !== undefined` de
    // `validerAlertes` remplacée par `true`, la règle d'avant SKILL-214) → rouge.
    expect(() => lirePlan(avecAlertes([{ texte: 'gel des déploiements', nature: 'alerte' }]))).not.toThrow();
  });

  it('`voies: []` → refusé (règle de `validerAlertes`)', () => {
    // ⚠️ Mutation : retirer `|| a.voies.length === 0` de `validerAlertes` → rouge.
    expect(() => lirePlan(avecAlertes([{ texte: 'x', voies: [] }]))).toThrow(/alerte n° 1/);
  });

  it('`nature` hors vocabulaire → refus qui la nomme', () => {
    // ⚠️ Mutation : ne pas contrôler le vocabulaire de `nature` → rouge.
    expect(() => lirePlan(avecAlertes([{ texte: 'x', nature: 'urgente' }]))).toThrow(/alerte n° 1[\s\S]*urgente/);
  });

  it('`gravite` hors vocabulaire → refus qui la nomme', () => {
    // ⚠️ Mutation : ne pas contrôler le vocabulaire de `gravite` → rouge.
    expect(() => lirePlan(avecAlertes([{ texte: 'x', voies: ['V1-b'], gravite: 'critique' }]))).toThrow(/alerte n° 1[\s\S]*critique/);
  });

  it('`gravite` avec `nature: "regle"` → refus', () => {
    // ⚠️ Mutation : ne refuser la gravité que sur une règle DÉDUITE (tester
    // `voies` au lieu de `natureAlerte(a)`) → rouge — l'alerte a des voies,
    // seule sa `nature` explicite en fait une règle.
    expect(() => lirePlan(avecAlertes([{ texte: 'x', voies: ['V1-b'], nature: 'regle', gravite: 'haute' }]))).toThrow(/alerte n° 1/);
  });

  it('`gravite` sans `voies` ni `nature` (règle déduite) → refus qui dit d’écrire `"nature": "alerte"`', () => {
    // ⚠️ Mutation : ne refuser la gravité que sur une `nature` EXPLICITE → rouge.
    expect(() => lirePlan(avecAlertes([{ texte: 'gel des déploiements', gravite: 'haute' }]))).toThrow(/"nature": "alerte"/);
  });

  it('`gravite` avec `nature: "alerte"` sans voies, `gravite` sur une alerte à voies, `nature: "regle"` à voies → acceptés, sans avertissement', () => {
    // ⚠️ Mutation : retirer `nature` ou `gravite` de CLES_PLAN → avertissement → rouge.
    const { avertissements } = lirePlan(
      avecAlertes([
        { texte: 'gel des déploiements', nature: 'alerte', gravite: 'haute' },
        { texte: 'V1-b : purge', voies: ['V1-b'], gravite: 'normale' },
        { texte: 'V1-c : convention', voies: ['V1-c'], nature: 'regle' },
      ])
    );
    expect(avertissements).toEqual([]);
    expect(CLES_PLAN.has('nature')).toBe(true);
    expect(CLES_PLAN.has('gravite')).toBe(true);
  });
});

describe('A76 (SKILL-214) — parseArgs : `--geste-fait` et `--geste-pas-fait`', () => {
  const base = ['--plan', 'x.json', '--main', 'm'];

  it('`page --geste-fait G1 --geste-pas-fait G2` accepté ; les deux sont répétables', () => {
    // ⚠️ Mutation : retirer `--geste-fait` de DRAPEAUX_PAGE → rouge.
    const { opts } = parseArgs(['page', ...base, '--geste-fait', 'G1', '--geste-fait', 'G3', '--geste-pas-fait', 'G2']);
    expect(opts.gesteFait).toEqual(['G1', 'G3']);
    expect(opts.gestePasFait).toEqual(['G2']);
  });

  it('drapeau sans valeur → erreur qui le nomme', () => {
    // ⚠️ Mutations : déclarer `--geste-fait` sans valeur (`valeur: false` dans
    // DRAPEAUX_PAGE) → rouge ; retirer `|| suivant.startsWith('--')` de
    // `parseArgs` (`--rapport` avalé comme valeur) → rouge.
    expect(() => parseArgs(['page', ...base, '--geste-fait'])).toThrow(/--geste-fait/);
    expect(() => parseArgs(['page', ...base, '--geste-pas-fait', '--rapport'])).toThrow(/--geste-pas-fait/);
  });

  for (const verbe of ['promouvoir', 'annuler', 'fermer']) {
    it(`\`${verbe}\` accepte les deux drapeaux`, () => {
      // ⚠️ Mutation : déclarer les deux drapeaux sur le seul verbe `page`
      // (`{ ...DRAPEAUX_PAGE, '--geste-fait': … }` dans VERBES.page, retirés de
      // DRAPEAUX_PAGE) → rouge pour les trois verbes.
      const { opts } = parseArgs([verbe, ...base, '--geste-fait', 'G1', '--geste-pas-fait', 'G2']);
      expect(opts.gesteFait).toEqual(['G1']);
      expect(opts.gestePasFait).toEqual(['G2']);
    });
  }
});

describe('A77 (SKILL-214) — lireEtatPrecedent : `gestesFaits`', () => {
  const gabarit = '<header data-genere="" data-sha=""></header><script type="application/json" id="donnees-suivi"></script>';
  const pageAvec = (gestesFaits) => injecter(gabarit, { sha: 'aaaa1111', gestesFaits }, { genere: NOW, sha: 'aaaa1111' });

  it('page portant `gestesFaits` → les paires lues ; une entrée sans `id` ou `texte` chaînes → écartée', () => {
    // ⚠️ Mutation : relire `d.gestesFaits` sans filtrer ses entrées → rouge.
    const lu = lireEtatPrecedent(pageAvec([{ id: 'G1', texte: 'a' }, { id: 'G2' }, { texte: 'b' }, 'G3', { id: 4, texte: 'c' }, null]));
    expect(lu.gestesFaits).toEqual([{ id: 'G1', texte: 'a' }]);
  });

  it('absente ou d’un mauvais type → `[]`', () => {
    // ⚠️ Mutation : `gestesFaits: d.gestesFaits` (absente → `undefined`) → rouge.
    expect(lireEtatPrecedent(pageAvec(undefined)).gestesFaits).toEqual([]);
    expect(lireEtatPrecedent(pageAvec('G1')).gestesFaits).toEqual([]);
  });
});

describe('A78 (SKILL-214) — mouvements : la clé d’un geste est son texte ; celle d’une alerte, sa nature résolue et sa gravité', () => {
  const avec = (f) => {
    const p = planType();
    f(p);
    return p;
  };

  it('un geste objet ajouté → `gestes humains : +1 −0` ; deux gestes objets distincts → `+2 −0`, et `+2 −1` à la place d’un troisième', () => {
    // ⚠️ Mutation : garder `.map(String)` pour les gestes (`cleGeste` → `String(g)`)
    // → rouge sur la TROISIÈME assertion seulement (`+1 −0`). Les deux premières
    // restent vertes sous cette mutation : `ecartCompte` compte en multiensemble,
    // deux `'[object Object]'` ajoutés font encore `+2`. Seul un geste objet
    // retiré du plan d'avant rend la clé `[object Object]` visible.
    // ⚠️ Mutation : ne compter que les gestes chaînes (filtrer les objets avant
    // `ecartCompte`) → rouge dès la première assertion.
    expect(mouvements(planType(), avec((p) => p.gestesHumains.push({ id: 'G1', texte: 'purger' })))).toEqual(['gestes humains : +1 −0']);
    expect(
      mouvements(planType(), avec((p) => p.gestesHumains.push({ id: 'G1', texte: 'purger' }, { id: 'G2', texte: 'relire' })))
    ).toEqual(['gestes humains : +2 −0']);
    expect(
      mouvements(
        avec((p) => (p.gestesHumains = [{ id: 'G0', texte: 'trier' }])),
        avec((p) => (p.gestesHumains = [{ id: 'G1', texte: 'purger' }, { id: 'G2', texte: 'relire' }]))
      )
    ).toEqual(['gestes humains : +2 −1']);
  });

  it('texte d’un geste objet changé → `+1 −1` (et non une clé `[object Object]` inchangée)', () => {
    // ⚠️ Mutation : garder `.map(String)` pour les gestes → rouge.
    const a = avec((p) => (p.gestesHumains = [{ id: 'G1', texte: 'purger' }]));
    const b = avec((p) => (p.gestesHumains = [{ id: 'G1', texte: 'purger le cache' }]));
    expect(mouvements(a, b)).toEqual(['gestes humains : +1 −1']);
  });

  it('geste chaîne devenu `{ id, texte }` de même texte → aucun mouvement', () => {
    // ⚠️ Mutation : clé `[id, texte]` → `+1 −1` → rouge.
    expect(mouvements(planType(), avec((p) => (p.gestesHumains = [{ id: 'G1', texte: 'POST /api/admin/recompute' }])))).toEqual([]);
  });

  it('`nature` explicite égale à la déduite → aucun mouvement', () => {
    // ⚠️ Mutation : `cleAlerte` sur la `nature` BRUTE (absente ≠ explicite) → rouge.
    const a = avec((p) => (p.alertes = ['règle', { texte: 'V1-b : purge', voies: ['V1-b'] }]));
    const b = avec((p) => (p.alertes = [{ texte: 'règle', nature: 'regle' }, { texte: 'V1-b : purge', voies: ['V1-b'], nature: 'alerte' }]));
    expect(mouvements(a, b)).toEqual([]);
  });

  it('gravité changée, ou nature effective changée → `alertes : +1 −1`', () => {
    // ⚠️ Mutation : `cleAlerte` qui ignore la gravité → rouge.
    const a = avec((p) => (p.alertes = [{ texte: 'V1-b : purge', voies: ['V1-b'] }]));
    expect(mouvements(a, avec((p) => (p.alertes = [{ texte: 'V1-b : purge', voies: ['V1-b'], gravite: 'haute' }])))).toEqual([
      'alertes : +1 −1',
    ]);
    expect(mouvements(planType(), avec((p) => (p.alertes = [{ texte: 'ANALYTICS-12 : prémisse fausse', nature: 'alerte' }])))).toEqual([
      'alertes : +1 −1',
    ]);
  });
});

/** Plan de SKILL-214 : deux gestes objets, un geste chaîne ; alertes des quatre formes. */
function planGestes() {
  const p = planType();
  p.gestesHumains = [{ id: 'G1', texte: 'purger le cache' }, { id: 'G2', texte: 'relire la page tarifs' }, 'POST /api/admin/recompute'];
  p.alertes = [
    'ANALYTICS-12 : prémisse fausse',
    { texte: 'V1-b : relancer la purge', voies: ['V1-b'] },
    { texte: 'gel des déploiements', nature: 'alerte', gravite: 'haute' },
    { texte: 'V1-c : convention de nommage', voies: ['V1-c'], nature: 'regle' },
  ];
  return p;
}

describe('A79 (SKILL-214) — `main page` : l’état d’un geste, reporté par la page ; nature et gravité des alertes', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  /** Rend la page (helper `page`, code 0 exigé) et lit le bloc de la page ÉCRITE. */
  function rendu(plan, repo, home, extra = []) {
    const r = page(['--plan', plan, '--main', repo, '--home', home, ...extra], home);
    return donneesPage(fileURLToPath(r.lien));
  }
  const fait = (d, id) => d.gestesHumains.find((g) => g.id === id).fait;

  it('`--geste-fait G1` → G1 `fait: true`, un geste objet non déclaré `fait: false`, une chaîne `id: null, fait: null` ; `gestesFaits` porte la paire', () => {
    // ⚠️ Mutation : transmettre `plan.gestesHumains` tel quel à la page → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo, planGestes());
    const home = tmpDir('suivi-home-');
    const d = rendu(plan, repo, home, ['--geste-fait', 'G1']);
    expect(d.gestesHumains).toEqual([
      { texte: 'purger le cache', id: 'G1', fait: true },
      { texte: 'relire la page tarifs', id: 'G2', fait: false },
      { texte: 'POST /api/admin/recompute', id: null, fait: null },
    ]);
    expect(d.gestesFaits).toEqual([{ id: 'G1', texte: 'purger le cache' }]);
  });

  it('report : sans drapeau G1 reste fait ; `--geste-pas-fait G1` le retire ; un geste retiré du plan sort de `gestesFaits`', () => {
    // ⚠️ Mutation : ne pas relire `gestesFaits` de la page précédente → rouge au rendu 2.
    const repo = depot(STATUTS);
    const p = planGestes();
    const plan = poserPlan(repo, p);
    const home = tmpDir('suivi-home-');
    rendu(plan, repo, home, ['--geste-fait', 'G1', '--geste-fait', 'G2']);
    expect(fait(rendu(plan, repo, home), 'G1')).toBe(true);
    const d3 = rendu(plan, repo, home, ['--geste-pas-fait', 'G1']);
    expect(fait(d3, 'G1')).toBe(false);
    expect(fait(d3, 'G2')).toBe(true);
    expect(d3.gestesFaits).toEqual([{ id: 'G2', texte: 'relire la page tarifs' }]);
    p.gestesHumains = p.gestesHumains.filter((g) => g.id !== 'G2');
    poserPlan(repo, p);
    expect(rendu(plan, repo, home).gestesFaits).toEqual([]);
  });

  it('id réattribué : G1 retiré, un geste neuf de texte différent reçoit G1 → le neuf est `fait: false`', () => {
    // ⚠️ Mutation : reporter par `id` seul (sans comparer le `texte`) → rouge.
    const repo = depot(STATUTS);
    const p = planGestes();
    const plan = poserPlan(repo, p);
    const home = tmpDir('suivi-home-');
    rendu(plan, repo, home, ['--geste-fait', 'G1']);
    p.gestesHumains[0] = { id: 'G1', texte: 'prévenir le support' };
    poserPlan(repo, p);
    const d = rendu(plan, repo, home);
    expect(fait(d, 'G1')).toBe(false);
    expect(d.gestesFaits).toEqual([]);
  });

  it('`--geste-fait G9` / `--geste-pas-fait G9` (inconnu), ou les deux sur G1 → code non nul, id nommé, aucune page écrite', () => {
    // ⚠️ Mutation : ne pas contrôler l'id contre les gestes objets du plan → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo, planGestes());
    const home = tmpDir('suivi-home-');
    for (const drapeau of ['--geste-fait', '--geste-pas-fait']) {
      const r = lancer(['page', '--plan', plan, '--main', repo, '--home', home, drapeau, 'G9'], home);
      expect(r.code, `${drapeau} G9`).not.toBe(0);
      expect(r.stderr).toContain('G9');
    }
    // Un geste en chaîne n'a pas d'id : son texte n'en est pas un.
    const chaine = lancer(['page', '--plan', plan, '--main', repo, '--home', home, '--geste-fait', 'POST /api/admin/recompute'], home);
    expect(chaine.code).not.toBe(0);
    const deux = lancer(['page', '--plan', plan, '--main', repo, '--home', home, '--geste-fait', 'G1', '--geste-pas-fait', 'G1'], home);
    expect(deux.code).not.toBe(0);
    expect(deux.stderr).toContain('G1');
    expect(fs.existsSync(chemins(plan).page)).toBe(false);
  });

  it('`annuler` après un `promouvoir` → `gestesFaits` d’avant le geste ; et après un second `promouvoir` (amendement du geste ouvert)', () => {
    // ⚠️ Mutation : ne pas reporter `gestesFaits` dans la branche « amendement »
    // de `gestePromotion` → rouge au second cas.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo, planGestes());
    const home = tmpDir('suivi-home-');
    const avant = [{ id: 'G1', texte: 'purger le cache' }];
    rendu(plan, repo, home, ['--geste-fait', 'G1']);
    const promouvoir = (extra) => {
      const r = lancer(['promouvoir', '--plan', chemins(plan).brouillon, '--main', repo, '--home', home, ...extra], home, APRES);
      expect(r.code, r.stderr).toBe(0);
    };
    const annuler = () => {
      const r = lancer(['annuler', '--plan', plan, '--main', repo, '--home', home], home, APRES);
      expect(r.code, r.stderr).toBe(0);
      return donneesPage(chemins(plan).page).gestesFaits;
    };

    ecrireBrouillon(plan, (p) => p.horsVagues.push('NAV-60'));
    promouvoir(['--geste-fait', 'G2']);
    expect(donneesPage(chemins(plan).page).gestesFaits.map((g) => g.id)).toEqual(['G1', 'G2']);
    expect(annuler()).toEqual(avant);

    ecrireBrouillon(plan, (p) => p.horsVagues.push('NAV-60'));
    promouvoir(['--geste-fait', 'G2']);
    ecrireBrouillon(plan, (p) => p.horsVagues.push('NAV-61'));
    promouvoir(['--geste-pas-fait', 'G1']);
    expect(donneesPage(chemins(plan).page).gestesFaits.map((g) => g.id)).toEqual(['G2']);
    expect(annuler()).toEqual(avant);
  });

  it('`faites` reste voies seulement : aucun id de geste n’y entre ; la ligne « voies faites gardées » ne cite pas G1', () => {
    // ⚠️ Mutation : verser les ids de `--geste-fait` dans `faites` → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo, planGestes());
    const home = tmpDir('suivi-home-');
    expect(rendu(plan, repo, home, ['--fait', 'V1-a', '--geste-fait', 'G1']).faites).toEqual(['V1-a']);
    const brouillon = ecrireBrouillon(plan, (p) => p.horsVagues.push('NAV-60'));
    const r = lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home], home, APRES);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout.split('\n').find((l) => l.startsWith('voies faites gardées'))).toBe('voies faites gardées : V1-a');
    expect(donneesPage(chemins(plan).page).faites).toEqual(['V1-a']);
  });

  it('`alertes` : `nature` déduite (`alerte` avec voies, `regle` sans) ou explicite, `gravite` à `null` quand absente', () => {
    // ⚠️ Mutation : `normaliserAlerte` qui ne résout pas la nature déduite → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo, planGestes());
    const d = rendu(plan, repo, tmpDir('suivi-home-'));
    expect(d.alertes).toEqual([
      { texte: 'ANALYTICS-12 : prémisse fausse', voies: [], nature: 'regle', gravite: null },
      { texte: 'V1-b : relancer la purge', voies: ['V1-b'], nature: 'alerte', gravite: null },
      { texte: 'gel des déploiements', voies: [], nature: 'alerte', gravite: 'haute' },
      { texte: 'V1-c : convention de nommage', voies: ['V1-c'], nature: 'regle', gravite: null },
    ]);
  });
});

describe('A80 (SKILL-214) — page.html : un geste fait a un seul domicile ; une alerte se range par sa nature', () => {
  const html = fs.readFileSync(GABARIT_PAGE, 'utf8').replace(/\r\n/g, '\n');
  const script = scriptDePage();
  const modeleTexte = fonctionDe(script, 'modele');
  const RE_TICKET = /[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d+/g;
  const LIVRE = { shipped: true, merged: true };
  function noeud(tag, classe, texte) {
    return { tag, classe, texte, dataset: {}, enfants: [], appendChild(c) { this.enfants.push(c); return c; } };
  }
  const tous = (n) => [n, ...n.enfants.flatMap(tous)];
  const globalesDom = {
    el: noeud,
    lien: (href, texte, classe) => Object.assign(noeud('a', classe, texte), { href }),
    titreSection: (libelle, sous) => noeud('h2', null, libelle + (sous ? ' ' + sous : '')),
    document: { createTextNode: (t) => noeud('#text', null, t) },
  };
  /** `modele` du script, JOUÉ sur des données construites ici. */
  function modele(D) {
    return jouer(script, ['uniques', 'premierCite', 'trierParGravite', 'modele'], 'modele', { RE_TICKET, LIVRE })(D);
  }
  const D = {
    voies: [
      { id: 'V1-a', vague: 'V1', marqueur: '○', tickets: [{ id: 'NAV-1', statut: 'todo' }] },
      { id: 'V1-b', vague: 'V1', marqueur: '○', tickets: [{ id: 'NAV-2', statut: 'todo' }] },
    ],
    vagues: [{ id: 'V1', etat: 'ouverte', debloquee: true }],
    gestesHumains: [
      { texte: 'purger le cache', id: 'G1', fait: true },
      { texte: 'V1-b : relancer le cron', id: 'G2', fait: true },
      { texte: 'V1-b : vérifier la purge', id: 'G3', fait: false },
      { texte: 'relire la page', id: null, fait: null },
    ],
    alertes: [
      { texte: 'convention V1-a', voies: ['V1-a'], nature: 'regle', gravite: null },
      { texte: 'normale A', voies: ['V1-b'], nature: 'alerte', gravite: null },
      { texte: 'gel des déploiements', voies: [], nature: 'alerte', gravite: 'haute' },
      { texte: 'haute B', voies: ['V1-a'], nature: 'alerte', gravite: 'haute' },
      { texte: 'règle sans voie', voies: [], nature: 'regle', gravite: null },
    ],
  };
  const textes = (l) => l.map((x) => x.texte);

  it('`modele` lit `g.texte` et `g.fait` ; `M.gestes` ne garde que les gestes non faits, `M.gestesFaits` les autres', () => {
    // ⚠️ Mutation : retirer le filtre `fait !== true` de `M.gestes` → rouge.
    expect(modeleTexte).toMatch(/texte: g\.texte, fait: g\.fait/);
    const M = modele(D);
    expect(textes(M.gestes)).toEqual(['V1-b : vérifier la purge', 'relire la page']);
    expect(textes(M.gestesFaits)).toEqual(['purger le cache', 'V1-b : relancer le cron']);
    // Tout ce qui se calcule sur `M.gestes` ignore un geste fait.
    expect(textes(M.gestesVoieOuverte)).toEqual(['V1-b : vérifier la purge']);
    expect(textes(M.gestesLibres)).toEqual(['relire la page']);
  });

  it('`gestesIci` (carte d’une voie) part de `M.gestes`, jamais d’une liste qui garderait les faits', () => {
    // ⚠️ Mutation : `gestesIci` sur une liste de tous les gestes → un geste fait
    // exclu de `gestesVoieOuverte` y basculerait en avertissement à faire → rouge.
    expect(fonctionDe(script, 'carteVoie')).toMatch(/const gestesIci = M\.gestes\.filter\(/);
  });

  it('section « Gestes faits » : un `<details>` alimenté par `M.gestesFaits`, après `#gestes-bas` et avant « En attente », chaque geste marqué ✓ fait', () => {
    // ⚠️ Mutation : rendre les gestes faits hors d'un `<details>` → rouge.
    const bas = fonctionDe(script, 'sectionsDuBas');
    const gestesBas = bas.indexOf("s.id = 'gestes-bas'");
    const faits = bas.indexOf("el('details', 'gestes-faits')");
    const attente = bas.indexOf("titreSection('En attente'");
    expect(gestesBas).toBeGreaterThan(-1);
    expect(faits, 'pas de `el(\'details\', \'gestes-faits\')` dans sectionsDuBas').toBeGreaterThan(gestesBas);
    expect(attente).toBeGreaterThan(faits);
    const section = bas.slice(faits, attente);
    expect(section).toContain('M.gestesFaits');
    expect(section).toContain("titreSection('Gestes faits'");
    expect(section).toContain("'✓ fait'");
    expect(bas).toMatch(/if \(M\.gestesFaits\.length > 0\) \{/);
  });

  it('les règles se rangent par `nature === \'regle\'`, avec ou sans voies ; jamais par l’absence de voie', () => {
    // ⚠️ Mutation : ranger par `!v` (`if (!v) { regles.push(item); return; }`) → rouge.
    expect(modeleTexte).toMatch(/if \(nature === 'regle'\) \{ regles\.push\(item\); return; \}/);
    expect(modeleTexte).not.toMatch(/if \(!v\) \{ regles\.push/);
    const M = modele(D);
    expect(textes(M.regles)).toEqual(['convention V1-a', 'règle sans voie']);
    expect(textes(M.alertesVague.V1)).toEqual(['normale A', 'haute B']);
  });

  it('une alerte de nature `alerte` sans voie entre dans `actives` (index, compteur ⚠), dans aucune carte de vague', () => {
    // ⚠️ Mutation : ne garder dans `actives` que les alertes d'une vague → rouge.
    const M = modele(D);
    const gel = M.actives.find((a) => a.texte === 'gel des déploiements');
    expect(gel, '`gel des déploiements` absent des actives').toBeDefined();
    expect(gel.voie).toBeNull();
    expect(gel.vague).toBeNull();
    const alertesDe = jouer(script, ['pluriel', 'accroche', 'marqueARevoir', 'alertesDe'], 'alertesDe', globalesDom);
    const enCarte = alertesDe({ id: 'V1' }, M).flatMap(tous).map((n) => n.texte || '').join('|');
    expect(enCarte).not.toContain('gel des déploiements');
  });

  it('index : le libellé d’une alerte sans voie n’est pas un lien ; aucun `#null` ; le lien du compteur ⚠ vise la première active À VOIE', () => {
    // ⚠️ Mutation : lien inconditionnel (`lien('#' + a.voie, …)` sans garde, ou
    // `premiereAlerte = M.actives[0]`) → `#null` → rouge.
    const M = modele(D);
    const indexAlertes = jouer(script, ['pluriel', 'couper', 'accroche', 'libelleIndex', 'indexAlertes'], 'indexAlertes', globalesDom);
    const noeuds = indexAlertes(M, { termine: false }).flatMap(tous);
    const gel = noeuds.filter((n) => n.texte === 'gel des déploiements');
    expect(gel.length).toBeGreaterThan(0);
    for (const n of gel) expect(n.tag).not.toBe('a');
    expect(noeuds.filter((n) => n.tag === 'a').map((n) => n.href)).not.toContain('#null');
    expect(noeuds.find((n) => n.texte === 'normale A' && n.tag === 'a').href).toBe('#V1-b');

    const compteurs = jouer(script, ['compteurs'], 'compteurs', globalesDom);
    const N = { toi: 0, lancer: 0, cours: 0, bloquee: 0, attend: 0, alertes: M.actives.length };
    const lienAlertes = (m) => compteurs(m, N, false).enfants.find((n) => /^c-alertes/.test(n.classe)).href;
    expect(lienAlertes(M)).toBe('#V1-a'); // `gel` (sans voie) d'abord, puis `haute B` (V1-a)
    expect(lienAlertes(modele({ ...D, alertes: [D.alertes[2]] }))).toBe('#maintenant');
    // Aucune composition `'#' + … .voie` sans garde de la voie, dans tout le script.
    for (const m of script.matchAll(/'#' \+ (\w+)\.voie\b(?!\.)/g)) {
      const ligne = script.slice(script.lastIndexOf('\n', m.index) + 1, script.indexOf('\n', m.index));
      expect(ligne, `composition non gardée : ${ligne.trim()}`).toMatch(new RegExp(`\\b${m[1]}(?:\\.voie)? \\?`));
    }
  });

  it('une active `haute` porte « prioritaire » devant son accroche, en carte et dans l’index ; l’historique ignore la gravité', () => {
    // ⚠️ Mutation : retirer le mot « prioritaire » → rouge ; le poser aussi sur l'historique → rouge.
    const M = modele(D);
    const alertesDe = jouer(script, ['pluriel', 'accroche', 'marqueARevoir', 'alertesDe'], 'alertesDe', globalesDom);
    const blocs = alertesDe({ id: 'V1' }, M);
    const fort = (b) => b.enfants.find((n) => n.tag === 'strong').texte;
    expect(fort(blocs[0])).toContain('prioritaire');
    expect(blocs[0].enfants.map((n) => n.texte).join('')).toContain('haute B');
    expect(fort(blocs[1])).not.toContain('prioritaire');
    const indexAlertes = jouer(script, ['pluriel', 'couper', 'accroche', 'libelleIndex', 'indexAlertes'], 'indexAlertes', globalesDom);
    const li = indexAlertes(M, { termine: false })[0].enfants.flatMap(tous).filter((n) => n.tag === 'li');
    expect(li[0].enfants.map((n) => n.texte).join('')).toMatch(/^prioritaire.*gel des déploiements$/);
    // Historique : la voie V1-a est faite → `haute B` est historique, sans « prioritaire ».
    const Mh = modele({ ...D, voies: [{ ...D.voies[0], marqueur: '✔' }, D.voies[1]] });
    expect(textes(Mh.historiques)).toEqual(['haute B']);
    const pli = alertesDe({ id: 'V1' }, Mh).find((b) => b.tag === 'details');
    expect(pli.enfants.flatMap(tous).map((n) => n.texte || '').join('|')).not.toContain('prioritaire');
  });

  it('les commentaires « en attendant SKILL-214 » sont retirés', () => {
    // ⚠️ Mutation : réinsérer dans le script de page.html une ligne de
    // commentaire qui porte ces trois mots (sur deux lignes ou non) → rouge.
    expect(html.replace(/\/\/|\s+/g, ' ')).not.toMatch(/en +attendant +SKILL-214/);
  });

  it('commands/suivi.md (Étape 4) déclare `--geste-fait` / `--geste-pas-fait` ; rules/page-plan-suivi.md amende P1 (« à faire ») et l’ordre du bas de P10', () => {
    // ⚠️ Mutation : retirer la ligne `--geste-fait` du tableau de l'Étape 4 → rouge.
    const skill = fs.readFileSync(path.join(REPO_ROOT, 'commands', 'suivi.md'), 'utf8').replace(/\r\n/g, '\n');
    expect(skill).toMatch(/^\| `--geste-fait` \/ `--geste-pas-fait` \(répétables\) \|/m);
    const regle = fs.readFileSync(path.join(REPO_ROOT, 'rules', 'page-plan-suivi.md'), 'utf8').replace(/\s+/g, ' ');
    expect(regle).toContain('un geste humain **à faire** seulement en bas de page');
    // SKILL-262 (Test 15) : « à maturer avant placement » entre « en attente » et « hors vagues ».
    expect(regle).toMatch(/gestes humains \(au-delà des trois de « À toi »\) → gestes faits → en attente → à maturer avant placement → hors vagues/);
  });
});

describe('A81 (SKILL-214) — tri des actives par gravité : fonction nommée, exécutée', () => {
  const script = scriptDePage();

  it('`trierParGravite` : `haute` d’abord, ordre du plan conservé à gravité égale', () => {
    // ⚠️ Mutations : comparateur inversé → rouge ; tri non stable (un groupe
    // renversé) → rouge.
    const trier = jouer(script, ['trierParGravite'], 'trierParGravite');
    expect(typeof trier).toBe('function');
    const e = (texte, gravite) => ({ texte, gravite });
    expect(trier([e('A', 'normale'), e('B', 'haute'), e('C', 'normale'), e('D', 'haute')]).map((x) => x.texte)).toEqual(['B', 'D', 'A', 'C']);
    expect(trier([e('A', null), e('B', 'haute'), e('C', null)]).map((x) => x.texte)).toEqual(['B', 'A', 'C']);
  });

  it('`modele` trie les actives, jamais l’historique', () => {
    // ⚠️ Mutation : trier aussi l'historique → rouge.
    const modele = fonctionDe(script, 'modele');
    expect(modele).toMatch(/const actives = trierParGravite\(/);
    expect(modele).toMatch(/const historiques = toutesAlertes\.filter\(/);
    expect(modele).not.toMatch(/const historiques = trierParGravite\(/);
  });
});

// ---------------------------------------------------------------------------
// A82 à A84 — SKILL-215 (specs/skill-215.md, § Tests) : une session dont le
// libellé cite un ticket étranger à sa voie est signalée À LA SOURCE.
// ---------------------------------------------------------------------------

describe('A82 (SKILL-215) — `etrangersALaVoie` : le prédicat de P7', () => {
  it('libellé qui cite un ticket hors voie → cet id ; ticket de la voie → []', () => {
    // ⚠️ Mutation : prédicat « aucun ticket de la voie » (`[]` dès qu'un id de la
    // voie est cité) → « run GOLDFISH-11 GOLDFISH-19 » rend `[]` → rouge.
    expect(etrangersALaVoie('SDD run lot GOLDFISH-19', ['GOLDFISH-11'])).toEqual(['GOLDFISH-19']);
    expect(etrangersALaVoie('SDD run ticket GOLDFISH-11', ['GOLDFISH-11'])).toEqual([]);
    expect(etrangersALaVoie('run GOLDFISH-11 GOLDFISH-19', ['GOLDFISH-11'])).toEqual(['GOLDFISH-19']);
  });

  it('libellé sans id → [] ; voie sans tickets → l’id cité ; id répété → une fois', () => {
    // ⚠️ Mutations : traiter `Précons` comme étranger → rouge ; ne pas dédupliquer → rouge ;
    // `tickets` indéfini qui jette → rouge.
    expect(etrangersALaVoie('Précons', ['PRECON-06'])).toEqual([]);
    expect(etrangersALaVoie('relais NAV-99', undefined)).toEqual(['NAV-99']);
    expect(etrangersALaVoie('relais NAV-99', [])).toEqual(['NAV-99']);
    expect(etrangersALaVoie('NAV-99 puis NAV-98 puis NAV-99', ['NAV-13'])).toEqual(['NAV-99', 'NAV-98']);
  });
});

describe('A83 (SKILL-215) — `--conv` : la ligne « session à vérifier », `sessionsAVerifier`', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  function rendu() {
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    return { repo, plan, home, base: ['--plan', plan, '--main', repo, '--home', home] };
  }

  it('sortie texte : la ligne, après « à juger » et avant « dérives »', () => {
    // ⚠️ Mutation : pousser la ligne après « dérives » → rouge.
    const { repo, plan, home, base } = rendu();
    lancer(['page', ...base], home);
    commiter(repo, { specs: ['PRICE-40'], statuts: { ...STATUTS, 'PRICE-40': 'maturing' } }, 'docs: ouvre PRICE-40');
    const r = lancer(['page', ...base, '--conv', 'V1-b=run NAV-99', '--conv-orpheline', 'Orpheline'], home);
    expect(r.code, r.stderr).toBe(0);
    const lignes = r.stdout.trimEnd().split('\n');
    const i = lignes.findIndex((l) => l.startsWith('session à vérifier : '));
    expect(lignes[i]).toBe('session à vérifier : « run NAV-99 » (V1-b) nomme NAV-99, la voie porte PRECON-06');
    expect(lignes.findIndex((l) => l.startsWith('à juger : '))).toBeLessThan(i);
    expect(i).toBeLessThan(lignes.findIndex((l) => l.startsWith('dérives : ')));
    expect(fs.existsSync(chemins(plan).page)).toBe(true);
  });

  it('voie d’étapes : « la voie ne porte aucun ticket »', () => {
    // ⚠️ Mutation : toujours « la voie porte » (liste vide) → rouge.
    const { home, base } = rendu();
    const r = lancer(['page', ...base, '--conv', 'V1-a=run NAV-99'], home);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout).toContain('session à vérifier : « run NAV-99 » (V1-a) nomme NAV-99, la voie ne porte aucun ticket');
  });

  it('`--rapport` : `sessionsAVerifier` la porte, le rattachement reste fait (pas un refus)', () => {
    // ⚠️ Mutation : en faire un `Refus` → code 1 → rouge.
    const { plan, base } = rendu();
    const r = page([...base, '--conv', 'V1-b=run NAV-99']);
    expect(r.sessionsAVerifier).toEqual([{ voie: 'V1-b', libelle: 'run NAV-99', etrangers: ['NAV-99'] }]);
    expect(JSON.stringify(donneesPage(chemins(plan).page))).toContain('run NAV-99');
  });

  it('libellé sans id ou ticket de la voie → aucune ligne, `sessionsAVerifier: []`', () => {
    // ⚠️ Mutation : signaler aussi les libellés sans id → rouge.
    const { home, base } = rendu();
    const r = lancer(['page', ...base, '--conv', 'V1-b=Précons', '--conv', 'V1-c=run NAV-13'], home);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout).not.toContain('session à vérifier');
    expect(page([...base, '--conv', 'V1-b=Précons']).sessionsAVerifier).toEqual([]);
  });

  it('`fermer` sur un plan terminé imprime aussi la ligne', () => {
    // ⚠️ Mutation : calculer dans `verbeRendu` de `page` seulement → rouge.
    const { repo, plan, home } = planRendu();
    const r = fermer(plan, repo, home, ['--conv', 'V1-b=run NAV-99']);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout).toContain('session à vérifier : « run NAV-99 » (V1-b) nomme NAV-99, la voie porte PRECON-06');
  });

  it('`rapport` : `sessionsAVerifier` est présent et à `[]` par défaut', () => {
    // ⚠️ Mutation : retirer la clé de `rapport()` → rouge.
    const etat = deriverEtat({ plan: planType(), backlog: backlogDe({}), conversations: [], faites: [] });
    const r = rapport({ etat, ligne: 'L', lien: 'x' });
    expect(r.sessionsAVerifier).toEqual([]);
  });
});

describe('A84 (SKILL-215) — un seul motif d’id entre la source et la page', () => {
  it('`MOTIF_ID` de render.mjs et `RE_TICKET` de page.html ont la même source', () => {
    // ⚠️ Mutation : élargir `MOTIF_ID` seul → rouge.
    const render = fs.readFileSync(RENDER, 'utf8');
    const source = render.match(/^const MOTIF_ID = \/(.+)\/([a-z]*);$/m);
    expect(source, 'const MOTIF_ID introuvable dans render.mjs').not.toBeNull();
    const html = fs.readFileSync(path.join(path.dirname(RENDER), 'page.html'), 'utf8');
    const pageRe = html.match(/const RE_TICKET = \/(.+)\/([a-z]*);/);
    expect(pageRe, 'const RE_TICKET introuvable dans page.html').not.toBeNull();
    expect(pageRe[1]).toBe(source[1]);
  });
});

// ---------------------------------------------------------------------------
// A85 à A90 — SKILL-231 (specs/skill-231.md, § Tests) : au plus 3 voies actives
// par plan, une voie arrêtée sur une escalade libère sa place, et la disjonction
// est refaite après la re-maturation d'une escalade.
// ---------------------------------------------------------------------------

const LETTRES = 'abcdefgh';

/** Une vague `V1` de `n` voies non humaines `V1-a`… ; tickets `L-1`…`L-n`, un par voie. */
function planVoiesLibres(n, { humaines = 0 } = {}) {
  const voies = [];
  for (let i = 0; i < n; i++) voies.push({ id: `V1-${LETTRES[i]}`, titre: `voie ${i}`, tickets: [`L-${i + 1}`], fichiers: [`f${i}/`] });
  for (let i = 0; i < humaines; i++) voies.push({ id: `V1-h${i}`, titre: `humaine ${i}`, humain: true, etapes: ['à la main'] });
  return { sujet: 'limite', vagues: [{ id: 'V1', titre: 'tout', apres: [], voies }] };
}

/** Statuts des tickets `L-1`…`L-n` : `wip` pour les index donnés, `todo` sinon. */
function statutsVoies(n, wip = []) {
  return Object.fromEntries(Array.from({ length: n }, (_, i) => [`L-${i + 1}`, wip.includes(i) ? 'wip' : 'todo']));
}

const actives = (e) => e.voies.filter((v) => v.commandeActive).map((v) => v.id);
const RAISON_LIMITE = (noms) => `en attente d'une voie libre (${noms} en cours, au plus 3)`;

describe('A85 (SKILL-231) — deriverEtat : au plus 3 voies actives par plan (Portée 1)', () => {
  it('`VOIES_ACTIVES_MAX` vaut 3', () => {
    // ⚠️ Mutation : exporter 4 → rouge.
    expect(VOIES_ACTIVES_MAX).toBe(3);
  });

  it('0 voie active → les 3 premières du plan ont leur commande active, les suivantes sont en attente d’une voie libre', () => {
    // ⚠️ Mutation : ne pas borner (toutes actives) → rouge.
    const e = deriverEtat({ plan: planVoiesLibres(5), backlog: backlogDe(statutsVoies(5)) });
    expect(actives(e)).toEqual(['V1-a', 'V1-b', 'V1-c']);
    for (const id of ['V1-d', 'V1-e']) {
      expect(voie(e, id)).toMatchObject({ commandeActive: false, bridee: true, raison: RAISON_LIMITE('aucune') });
    }
    expect(voie(e, 'V1-a')).toMatchObject({ commandeActive: true, bridee: false, raison: null });
  });

  it('2 voies actives (`wip`) → une seule voie lançable ; la raison nomme les voies actives', () => {
    // ⚠️ Mutation : `places` calculé sans retrancher les voies actives → rouge.
    const e = deriverEtat({ plan: planVoiesLibres(5), backlog: backlogDe(statutsVoies(5, [0, 1])) });
    expect(actives(e)).toEqual(['V1-c']);
    expect(voie(e, 'V1-d')).toMatchObject({ commandeActive: false, bridee: true, raison: RAISON_LIMITE('V1-a, V1-b') });
    expect(voie(e, 'V1-e').raison).toBe(RAISON_LIMITE('V1-a, V1-b'));
    // une voie `wip` n'est pas « bridée » : elle OCCUPE une place
    expect(voie(e, 'V1-a')).toMatchObject({ bridee: false, commandeActive: false });
    // et quand elle a une suite `todo`, elle garde SA raison, pas celle de la limite
    const plan = planVoiesLibres(5);
    plan.vagues[0].voies[0].tickets.push('L-9');
    const suite = deriverEtat({ plan, backlog: backlogDe({ ...statutsVoies(5, [0, 1]), 'L-9': 'todo' }) });
    expect(voie(suite, 'V1-a')).toMatchObject({ bridee: false, raison: 'L-1 en cours — la suite attend' });
  });

  it('3 voies actives, puis 4 → aucune voie lançable, la raison nomme les voies actives', () => {
    // ⚠️ Mutation : `places = 1` plancher → rouge.
    const e3 = deriverEtat({ plan: planVoiesLibres(5), backlog: backlogDe(statutsVoies(5, [0, 1, 2])) });
    expect(actives(e3)).toEqual([]);
    expect(voie(e3, 'V1-d').raison).toBe(RAISON_LIMITE('V1-a, V1-b, V1-c'));
    const e4 = deriverEtat({ plan: planVoiesLibres(6), backlog: backlogDe(statutsVoies(6, [0, 1, 2, 3])) });
    expect(actives(e4)).toEqual([]);
    expect(voie(e4, 'V1-e').raison).toBe(RAISON_LIMITE('V1-a, V1-b, V1-c, V1-d'));
  });

  it('une voie `▶` par conversation compte aussi ; une voie humaine `▶` n’est pas comptée', () => {
    // ⚠️ Mutation 1 du ticket : compter les voies humaines dans les actives → rouge.
    const plan = planVoiesLibres(4, { humaines: 1 });
    const e = deriverEtat({
      plan,
      backlog: backlogDe(statutsVoies(4)),
      conversations: [{ voie: 'V1-h0', libelle: 'relais' }, { voie: 'V1-a', libelle: 'run L-1' }],
    });
    expect(voie(e, 'V1-h0').marqueur).toBe('▶');
    expect(voie(e, 'V1-a').marqueur).toBe('▶');
    // seule V1-a compte : 2 places pour V1-b, V1-c ; V1-d attend, et la raison ne nomme pas la voie humaine.
    expect(actives(e)).toEqual(['V1-b', 'V1-c']);
    expect(voie(e, 'V1-d').raison).toBe(RAISON_LIMITE('V1-a'));
  });

  it('`voiesLibres` = les voies lançables après la limite + les voies humaines libres', () => {
    // ⚠️ Mutation : garder l'ancienne règle (toutes les voies `○`) → rouge.
    const e = deriverEtat({ plan: planVoiesLibres(5, { humaines: 1 }), backlog: backlogDe(statutsVoies(5)) });
    expect(e.voiesLibres).toBe(3 + 1);
    const e2 = deriverEtat({ plan: planVoiesLibres(5, { humaines: 1 }), backlog: backlogDe(statutsVoies(5, [0, 1, 2])) });
    expect(e2.voiesLibres).toBe(0 + 1);
  });

  it('une voie qui n’aurait pas été lançable sans la limite n’est jamais « en attente d’une voie libre »', () => {
    // ⚠️ Mutation : appliquer la raison de limite à toute voie `○` → rouge.
    const plan = planVoiesLibres(4);
    plan.vagues.push({ id: 'V2', titre: 'après', apres: ['V1'], voies: [{ id: 'V2-a', titre: 'aval', tickets: ['L-9'] }] });
    const e = deriverEtat({ plan, backlog: backlogDe({ ...statutsVoies(4, [0, 1, 2]), 'L-9': 'todo' }) });
    expect(voie(e, 'V2-a')).toMatchObject({ bridee: false, raison: 'attend V1' });
  });

  it('sans `backlog.json` : aucune limite, `voiesLibres` garde sa règle (voies `○` des vagues débloquées)', () => {
    // ⚠️ Mutation : appliquer la limite sans états → rouge.
    const plan = { sujet: 's', vagues: [{ id: 'V1', voies: [1, 2, 3, 4, 5].map((i) => ({ id: `V1-${i}`, humain: true, etapes: ['x'] })) }] };
    const e = deriverEtat({ plan, backlog: null });
    expect(e.voiesLibres).toBe(5);
    expect(e.voies.every((v) => v.commande === null && v.bridee === false)).toBe(true);
    const avecTickets = deriverEtat({ plan: planVoiesLibres(5), backlog: null });
    expect(avecTickets.voies.every((v) => v.bridee === false && v.raison === null)).toBe(true);
  });

  it('`ORDRE_RAISONS` : l’ordre de priorité que `deriverEtat` applique, et que `commands/suivi.md` écrit', () => {
    // ⚠️ Mutation : réordonner la table de raisons → le texte de la raison change (cas A87) → rouge.
    expect(ORDRE_RAISONS).toEqual([
      'escalade',
      'wip',
      'conversation',
      'vague bloquée',
      'disjonction à refaire',
      'recouvrement',
      'en attente d\'une voie libre',
    ]);
  });
});

describe('A86 (SKILL-231) — `main page` : une voie bridée n’est ni « devenue lançable », ni « bloquée » pour la page', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  const IDS = ['L-1', 'L-2', 'L-3', 'L-4', 'L-5'];

  /** `modele` de page.html, joué sur les données d'un rendu. */
  function modeleDePage() {
    return jouer(
      scriptDePage(),
      ['modele', 'uniques', 'positionDe', 'premierCite', 'trierParGravite'],
      'modele',
      { RE_TICKET: /[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d+/g, LIVRE: { shipped: true, merged: true }, LIBELLE_STATUT: {} }
    );
  }

  it('`lancables` ne porte que les voies non bridées ; une voie bridée n’entre pas dans `devenusLancables`', () => {
    // ⚠️ Mutation : `lancables` = voies `○` d'une vague débloquée → rouge.
    const st = statutsVoies(5);
    const repo = depotDates(st, IDS);
    const plan = poserPlan(repo, planVoiesLibres(5));
    const home = tmpDir('suivi-home-');
    const d1 = rendre(plan, repo, home);
    expect(d1.lancables).toEqual(['V1-a', 'V1-b', 'V1-c']);
    expect(d1.voiesLibres).toBe(3);
    // V1-a passe `wip` : elle occupe une place, V1-b et V1-c restent lançables, V1-d et V1-e bridées.
    passer(repo, st, ['L-1'], 'wip', D2, 'chore(backlog): start');
    const d2 = rendre(plan, repo, home);
    expect(d2.lancables).toEqual(['V1-b', 'V1-c']);
    expect(d2.devenusLancables).toEqual([]);
    expect(d2.voiesLibres).toBe(2);
  });

  it('page : une voie bridée n’entre pas dans `bloquee` et sa vague reste « ouverte » ; la carte porte sa raison', () => {
    // ⚠️ Mutation : retirer `!v.bridee` de `bloquee` → la vague passe « bloquee » → rouge.
    const modele = modeleDePage();
    const st = statutsVoies(5, [0, 1, 2]);
    const repo = depotDates(st, IDS);
    const plan = poserPlan(repo, planVoiesLibres(5));
    const home = tmpDir('suivi-home-');
    const d = rendre(plan, repo, home);
    const M = modele(d);
    const bridee = M.voieParId['V1-d'];
    expect(bridee.bridee).toBe(true);
    expect(bridee.raison).toBe(RAISON_LIMITE('V1-a, V1-b, V1-c'));
    expect(M.bloquee(bridee)).toBe(false);
    expect(M.etatVague(M.vagueParId.V1)).toBe('tourne');
    // Sans voie en cours : toutes bridées, la vague reste ouverte (jamais « bloquée »).
    const seule = {
      ...d,
      voies: d.voies.map((v) => ({
        ...v,
        marqueur: '○',
        conversations: [],
        tickets: v.tickets.map((t) => ({ ...t, statut: 'todo' })),
        commandeActive: false,
        bridee: true,
      })),
    };
    const S = modele(seule);
    expect(S.voies.some(S.bloquee)).toBe(false);
    expect(S.etatVague(S.vagueParId.V1)).toBe('ouverte');
    // la carte d'une voie bridée dit sa raison
    expect(fonctionDe(scriptDePage(), 'carteVoie')).toMatch(/M\.bridee\(v\)[\s\S]*v\.raison/);
  });
});

describe('A87 (SKILL-231) — escalade : `--escalations-lues` et `--escalade` (Portée 2)', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('parseArgs : `page`, `promouvoir`, `annuler` et `fermer` acceptent les quatre drapeaux ; `--escalade` sans `--escalations-lues` → refus', () => {
    // ⚠️ Mutation : ne les déclarer que sur `page` → rouge ; ne pas exiger `--escalations-lues` → rouge.
    for (const verbe of ['page', 'promouvoir', 'annuler', 'fermer']) {
      const base = [verbe, '--plan', 'p.json', '--main', 'm'];
      const { opts } = parseArgs([...base, '--escalations-lues', '--escalade', 'L-1', '--escalade', 'L-2', '--disjoint', 'V1-a', '--recouvre', 'V1-b=V1-c']);
      expect(opts.escalationsLues, verbe).toBe(true);
      expect(opts.escalade, verbe).toEqual(['L-1', 'L-2']);
      expect(opts.disjoint, verbe).toEqual(['V1-a']);
      expect(opts.recouvre, verbe).toEqual(['V1-b=V1-c']);
      expect(() => parseArgs([...base, '--escalade', 'L-1']), verbe).toThrow(/--escalations-lues/);
    }
    expect(parseArgs(['page', '--plan', 'p.json', '--main', 'm']).opts).toMatchObject({ escalade: [], disjoint: [], recouvre: [] });
    expect(() => parseArgs(['page', '--plan', 'p.json', '--main', 'm', '--escalations-lues', 'x'])).toThrow(/positionnel/);
  });

  it('`--escalade` sur le ticket d’une voie `▶` : la voie ne compte plus, une voie bridée devient lançable', () => {
    // ⚠️ Mutation : compter les voies arrêtées parmi les actives → rouge.
    const plan = planVoiesLibres(5);
    const backlog = backlogDe(statutsVoies(5, [0, 1, 2]));
    const sans = deriverEtat({ plan, backlog });
    expect(actives(sans)).toEqual([]);
    const avec = deriverEtat({ plan, backlog, escalationsLues: true, escalades: ['L-1'] });
    expect(actives(avec)).toEqual(['V1-d']);
    expect(avec.escaladees).toEqual(['V1-a']);
    expect(voie(avec, 'V1-e').raison).toBe(RAISON_LIMITE('V1-b, V1-c'));
  });

  it('la raison d’escalade passe avant `wip`', () => {
    // ⚠️ Mutation : tester `wip` avant l'escalade → rouge.
    // V1-a porte un ticket `wip` (L-1) ET une suite `todo` (L-9) : elle a une commande, donc une raison.
    const plan = planVoiesLibres(2);
    plan.vagues[0].voies[0].tickets.push('L-9');
    const e = deriverEtat({ plan, backlog: backlogDe({ ...statutsVoies(2, [0]), 'L-9': 'todo' }), escalationsLues: true, escalades: ['L-1'] });
    expect(voie(e, 'V1-a')).toMatchObject({ commandeActive: false, raison: 'escalade ouverte sur L-1 — à arbitrer' });
    const sans = deriverEtat({ plan, backlog: backlogDe({ ...statutsVoies(2, [0]), 'L-9': 'todo' }) });
    expect(voie(sans, 'V1-a').raison).toBe('L-1 en cours — la suite attend');
  });

  it('une voie `✔` portant un ticket en `--escalade` n’est pas arrêtée', () => {
    // ⚠️ Mutation : ne pas exclure les voies `✔` → rouge.
    const e = deriverEtat({ plan: planVoiesLibres(2), backlog: backlogDe({ 'L-1': 'merged', 'L-2': 'todo' }), escalationsLues: true, escalades: ['L-1', 'L-2'] });
    expect(voie(e, 'V1-a').marqueur).toBe('✔');
    expect(e.escaladees).toEqual(['V1-b']);
  });

  it('un ticket présent dans deux voies arrête les deux', () => {
    // ⚠️ Mutation : s'arrêter à la première voie qui porte le ticket → rouge.
    const plan = planVoiesLibres(2);
    plan.vagues[0].voies[1].tickets = ['L-1', 'L-2'];
    const e = deriverEtat({ plan, backlog: backlogDe(statutsVoies(2)), escalationsLues: true, escalades: ['L-1'] });
    expect(e.escaladees).toEqual(['V1-a', 'V1-b']);
    expect(voie(e, 'V1-b').raison).toBe('escalade ouverte sur L-1 — à arbitrer');
  });

  it('refus : `--escalade` hors du plan nomme l’id, aucune page écrite ; sans `--escalations-lues`, refus', () => {
    // ⚠️ Mutation : ignorer un id inconnu → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const r = lancer(['page', '--plan', plan, '--main', repo, '--home', home, '--escalations-lues', '--escalade', 'ZZZ-99'], home);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toContain('ZZZ-99');
    expect(fs.existsSync(chemins(plan).page)).toBe(false);
    const sans = lancer(['page', '--plan', plan, '--main', repo, '--home', home, '--escalade', 'NAV-13'], home);
    expect(sans.code).not.toBe(0);
    expect(sans.stderr).toContain('--escalations-lues');
  });

  it('page : `escaladees` calculée au rendu, la voie arrêtée dit sa raison et laisse sa place', () => {
    // ⚠️ Mutation : ne pas poser `escaladees` dans les données de la page → rouge.
    const repo = depot(STATUTS);
    const plan = poserPlan(repo);
    const home = tmpDir('suivi-home-');
    const d = rendre(plan, repo, home, ['--escalations-lues', '--escalade', 'PRECON-06']);
    expect(d.escaladees).toEqual(['V1-b']);
    expect(d.voies.find((v) => v.id === 'V1-b')).toMatchObject({ commandeActive: false, raison: 'escalade ouverte sur PRECON-06 — à arbitrer' });
    expect(d.lancables).toEqual(['V1-c']);
  });
});

/** Plan de disjonction : V1 = V1-b, V1-c, V1-d ; V2 (après V1) = V2-a. Un ticket `P-n` par voie. */
function planDisjonction() {
  return {
    sujet: 'disjonction',
    vagues: [
      {
        id: 'V1',
        titre: 'parallèle',
        apres: [],
        voies: [
          { id: 'V1-b', titre: 'b', tickets: ['P-1'], fichiers: ['b/'] },
          { id: 'V1-c', titre: 'c', tickets: ['P-2'], fichiers: ['c/'] },
          { id: 'V1-d', titre: 'd', tickets: ['P-3'], fichiers: ['d/'] },
        ],
      },
      { id: 'V2', titre: 'aval', apres: ['V1'], voies: [{ id: 'V2-a', titre: 'a', tickets: ['P-4'], fichiers: ['a/'] }] },
    ],
  };
}
const IDS_DISJ = ['P-1', 'P-2', 'P-3', 'P-4'];
const statutsDisj = () => ({ 'P-1': 'todo', 'P-2': 'todo', 'P-3': 'todo', 'P-4': 'todo' });
const ESC = ['--escalations-lues', '--escalade'];

describe('A88 (SKILL-231) — disjonction refaite après une re-maturation d’escalade (Portée 3)', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  /** Dépôt, plan et home ; un premier rendu a vu l'escalade ouverte sur P-1 (V1-b). */
  function escaladeV1b() {
    const st = statutsDisj();
    const repo = depotDates(st, IDS_DISJ);
    const plan = poserPlan(repo, planDisjonction());
    const home = tmpDir('suivi-home-');
    const d1 = rendre(plan, repo, home, [...ESC, 'P-1']);
    expect(d1.escaladees).toEqual(['V1-b']);
    return { st, repo, plan, home, base: ['page', '--plan', plan, '--main', repo, '--home', home] };
  }
  const voieDe = (d, id) => d.voies.find((v) => v.id === id);

  it('page précédente `escaladees: ["V1-b"]`, puis `--escalations-lues` sans `--escalade` → V1-b en `aRevoir`, ligne imprimée, commande inactive', () => {
    // ⚠️ Mutation : ne pas faire entrer la voie dans `aRevoir` → rouge.
    const { base, home, plan } = escaladeV1b();
    const r = lancer([...base, '--escalations-lues'], home);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout.split('\n')).toContain('disjonction à refaire : V1-b');
    const d = donneesPage(chemins(plan).page);
    expect(d.aRevoir).toEqual(['V1-b']);
    expect(d.escaladees).toEqual([]);
    expect(voieDe(d, 'V1-b')).toMatchObject({ commandeActive: false, raison: 're-maturée après escalade — disjonction à refaire' });
    expect(d.lancables).toEqual(['V1-c', 'V1-d']);
  });

  it('la ligne vient après « session à vérifier » et avant « dérives » ; `--rapport` porte `aRevoir`', () => {
    // ⚠️ Mutation : imprimer la ligne avant « session à vérifier » → rouge ; retirer `aRevoir` du rapport → rouge.
    const { base, home } = escaladeV1b();
    const r = lancer([...base, '--escalations-lues', '--conv', 'V1-c=run P-9', '--conv-orpheline', 'Orpheline'], home);
    const lignes = r.stdout.trimEnd().split('\n');
    const i = lignes.indexOf('disjonction à refaire : V1-b');
    expect(i).toBeGreaterThan(lignes.findIndex((l) => l.startsWith('session à vérifier')));
    expect(i).toBeLessThan(lignes.findIndex((l) => l.startsWith('dérives : ')));
    const json = JSON.parse(lancer([...base, '--rapport'], home).stdout);
    expect(json.aRevoir).toEqual(['V1-b']);
  });

  it('même page précédente SANS `--escalations-lues` → pas d’`aRevoir`, `escaladees` reportée telle quelle', () => {
    // ⚠️ Mutation 2 du ticket : faire entrer la voie en `aRevoir` sans `--escalations-lues` → rouge.
    const { base, home, plan } = escaladeV1b();
    const r = lancer(base, home);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout).not.toContain('disjonction à refaire');
    const d = donneesPage(chemins(plan).page);
    expect(d.aRevoir).toEqual([]);
    expect(d.escaladees).toEqual(['V1-b']);
  });

  it('sans `--escalations-lues`, une voie de l’`escaladees` reportée reste ARRÊTÉE : raison d’escalade, pas de commande, pas de place occupée (finding 1)', () => {
    // ⚠️ Mutation : n'arrêter une voie que sur les `--escalade` du rendu courant → rouge.
    const st = statutsDisj();
    const repo = depotDates(st, IDS_DISJ);
    const plan = poserPlan(repo, planDisjonction());
    const home = tmpDir('suivi-home-');
    rendre(plan, repo, home, [...ESC, 'P-1', '--escalade', 'P-2']);
    const d2 = rendre(plan, repo, home, [...ESC, 'P-2']);
    expect(d2.aRevoir).toEqual(['V1-b']);
    expect(d2.escaladees).toEqual(['V1-c']);
    // rendu 3 : l'agent relance avec --disjoint V1-b, SANS --escalations-lues
    const d3 = rendre(plan, repo, home, ['--disjoint', 'V1-b']);
    expect(d3.escaladees).toEqual(['V1-c']);
    expect(voieDe(d3, 'V1-c')).toMatchObject({ commandeActive: false, raison: 'escalade ouverte sur P-2 — à arbitrer' });
    expect(d3.lancables).toEqual(['V1-b', 'V1-d']);
    // la voie arrêtée sur une escalade reportée libère sa place, même sans le drapeau
    const e = deriverEtat({
      plan: planVoiesLibres(5),
      backlog: backlogDe(statutsVoies(5, [0, 1, 2])),
      escaladeesPrec: ['V1-a'],
    });
    expect(actives(e)).toEqual(['V1-d']);
    expect(e.escaladees).toEqual(['V1-a']);
  });

  it('rendu suivant sans drapeau → V1-b toujours en `aRevoir`', () => {
    // ⚠️ Mutation : ne pas relire `aRevoir` de la page précédente → rouge.
    const { base, home, plan } = escaladeV1b();
    lancer([...base, '--escalations-lues'], home);
    const r = lancer(base, home);
    expect(r.stdout.split('\n')).toContain('disjonction à refaire : V1-b');
    expect(donneesPage(chemins(plan).page).aRevoir).toEqual(['V1-b']);
  });

  it('une voie `✔` de l’`escaladees` précédente n’entre pas en `aRevoir`', () => {
    // ⚠️ Mutation : ne pas exclure les voies `✔` → rouge.
    const { base, home, plan, st, repo } = escaladeV1b();
    passer(repo, st, ['P-1'], 'merged', D2);
    lancer([...base, '--escalations-lues'], home);
    expect(donneesPage(chemins(plan).page).aRevoir).toEqual([]);
  });

  it('`--disjoint V1-b` → levée : la voie sort de `aRevoir`, sa commande redevient active', () => {
    // ⚠️ Mutation : `--disjoint` sans effet → rouge.
    const { base, home, plan } = escaladeV1b();
    lancer([...base, '--escalations-lues'], home);
    const r = lancer([...base, '--disjoint', 'V1-b'], home);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout).not.toContain('disjonction à refaire');
    const d = donneesPage(chemins(plan).page);
    expect(d.aRevoir).toEqual([]);
    expect(voieDe(d, 'V1-b')).toMatchObject({ commandeActive: true, raison: null });
  });

  it('`--recouvre V1-b=V1-c --recouvre V1-b=V1-d` → raison qui nomme les deux ; active tant qu’une concurrente n’est pas `✔`', () => {
    // ⚠️ Mutation : lever le recouvrement dès qu'UNE concurrente est `✔` → rouge au second rendu.
    const { base, home, plan, st, repo } = escaladeV1b();
    lancer([...base, '--escalations-lues'], home);
    const r = lancer([...base, '--recouvre', 'V1-b=V1-c', '--recouvre', 'V1-b=V1-d'], home);
    expect(r.code, r.stderr).toBe(0);
    const d1 = donneesPage(chemins(plan).page);
    expect(d1.aRevoir).toEqual([]);
    expect(d1.recouvrements).toEqual([{ voie: 'V1-b', concurrentes: ['V1-c', 'V1-d'] }]);
    expect(voieDe(d1, 'V1-b')).toMatchObject({ commandeActive: false, raison: 'attend V1-c, V1-d (recouvrement après re-maturation)' });
    passer(repo, st, ['P-2'], 'merged', D2);
    const d2 = rendre(plan, repo, home);
    expect(voieDe(d2, 'V1-b')).toMatchObject({ commandeActive: false, raison: 'attend V1-d (recouvrement après re-maturation)' });
    passer(repo, st, ['P-3'], 'merged', D3);
    const d3 = rendre(plan, repo, home);
    expect(voieDe(d3, 'V1-b')).toMatchObject({ commandeActive: true, raison: null });
  });

  it('concurrente retirée du plan par un amendement → oubliée ; plus aucune concurrente → la paire disparaît', () => {
    // ⚠️ Mutation : ne pas filtrer les concurrentes sur les voies du plan → rouge.
    const { base, home, plan, repo } = escaladeV1b();
    lancer([...base, '--escalations-lues'], home);
    lancer([...base, '--recouvre', 'V1-b=V1-c', '--recouvre', 'V1-b=V1-d'], home);
    const amender = (f) => {
      const brouillon = ecrireBrouillon(plan, f);
      const r = lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home], home, APRES);
      expect(r.code, r.stderr).toBe(0);
      return donneesPage(chemins(plan).page);
    };
    const d1 = amender((p) => {
      p.vagues[0].voies = p.vagues[0].voies.filter((v) => v.id !== 'V1-d');
    });
    expect(d1.recouvrements).toEqual([{ voie: 'V1-b', concurrentes: ['V1-c'] }]);
    const d2 = amender((p) => {
      p.vagues[0].voies = p.vagues[0].voies.filter((v) => v.id !== 'V1-c');
    });
    expect(d2.recouvrements).toEqual([]);
    expect(voieDe(d2, 'V1-b').commandeActive).toBe(true);
  });

  it('refus : hors plan, pas en `aRevoir`, concurrente égale, sans `=`, interblocage — chaque forme nomme sa cause, aucune page écrite', () => {
    // ⚠️ Mutation : retirer l'une des gardes → son cas rougit.
    const { base, home, plan } = escaladeV1b();
    lancer([...base, '--escalations-lues'], home);
    const avant = fs.readFileSync(chemins(plan).page, 'utf8');
    const refus = (extra, motif) => {
      const r = lancer([...base, ...extra], home);
      expect(r.code, extra.join(' ')).not.toBe(0);
      expect(r.stderr, extra.join(' ')).toMatch(motif);
      expect(fs.readFileSync(chemins(plan).page, 'utf8'), extra.join(' ')).toBe(avant);
    };
    refus(['--disjoint', 'V9-z'], /V9-z/);
    refus(['--recouvre', 'V9-z=V1-c'], /V9-z/);
    refus(['--recouvre', 'V1-b=V9-z'], /V9-z/);
    refus(['--disjoint', 'V1-c'], /V1-c[^\n]*disjonction/);
    refus(['--recouvre', 'V1-c=V1-d'], /V1-c[^\n]*disjonction/);
    refus(['--recouvre', 'V1-b=V1-b'], /V1-b[^\n]*elle-même/);
    refus(['--recouvre', 'V1-b'], /--recouvre attend/);
    refus(['--recouvre', 'V1-b=V2-a'], /interblocage/);
    refus(['--disjoint', 'V1-b', '--recouvre', 'V1-b=V1-c'], /V1-b/);
  });

  it('une concurrente d’une vague AMONT n’est pas un interblocage', () => {
    // ⚠️ Mutation : refuser toute concurrente d'une autre vague → rouge.
    const st = statutsDisj();
    const repo = depotDates(st, IDS_DISJ);
    const plan = poserPlan(repo, planDisjonction());
    const home = tmpDir('suivi-home-');
    // V2-a en `aRevoir` attend V1-b (vague amont de sa propre vague) : légitime.
    rendre(plan, repo, home, [...ESC, 'P-4']);
    rendre(plan, repo, home, ['--escalations-lues']);
    const d = rendre(plan, repo, home, ['--recouvre', 'V2-a=V1-b']);
    expect(d.recouvrements).toEqual([{ voie: 'V2-a', concurrentes: ['V1-b'] }]);
  });

  it('deux voies qui s’attendent l’une l’autre par recouvrement → refus (interblocage direct)', () => {
    // ⚠️ Mutation : ne pas regarder les recouvrements déjà posés → rouge.
    const { base, home, plan } = escaladeV1b();
    lancer([...base, '--escalations-lues', '--escalade', 'P-1', '--escalade', 'P-2'], home);
    lancer([...base, '--escalations-lues'], home);
    expect(donneesPage(chemins(plan).page).aRevoir).toEqual(['V1-b', 'V1-c']);
    expect(lancer([...base, '--recouvre', 'V1-b=V1-c'], home).code).toBe(0);
    const r = lancer([...base, '--recouvre', 'V1-c=V1-b'], home);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toMatch(/interblocage/);
  });

  it('un cycle de recouvrements de plus de deux voies → refus (interblocage), y compris par transitivité avec l’ordre des vagues (finding 2)', () => {
    // ⚠️ Mutation : ne tester que le cycle direct (`recouvrements.get(c).includes(voie)`) → rouge.
    const { base, home, plan } = escaladeV1b();
    lancer([...base, '--escalations-lues', '--escalade', 'P-1', '--escalade', 'P-2', '--escalade', 'P-3'], home);
    lancer([...base, '--escalations-lues'], home);
    expect(donneesPage(chemins(plan).page).aRevoir).toEqual(['V1-b', 'V1-c', 'V1-d']);
    const avant = fs.readFileSync(chemins(plan).page, 'utf8');
    // trois voies en cycle dans un même rendu
    const r = lancer([...base, '--recouvre', 'V1-b=V1-c', '--recouvre', 'V1-c=V1-d', '--recouvre', 'V1-d=V1-b'], home);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toMatch(/interblocage/);
    expect(fs.readFileSync(chemins(plan).page, 'utf8')).toBe(avant);
    // le cycle se ferme sur des recouvrements posés à des rendus différents
    expect(lancer([...base, '--recouvre', 'V1-b=V1-c'], home).code).toBe(0);
    expect(lancer([...base, '--recouvre', 'V1-c=V1-d'], home).code).toBe(0);
    const ferme = lancer([...base, '--recouvre', 'V1-d=V1-b'], home);
    expect(ferme.code).not.toBe(0);
    expect(ferme.stderr).toMatch(/interblocage/);
    // une chaîne sans cycle reste acceptée
    expect(donneesPage(chemins(plan).page).recouvrements).toEqual([
      { voie: 'V1-b', concurrentes: ['V1-c'] },
      { voie: 'V1-c', concurrentes: ['V1-d'] },
    ]);
  });

  it('page d’avant le ticket (sans les trois données) → trois données vides, pas une exception', () => {
    // ⚠️ Mutation : lire `d.aRevoir` sans garde de type → rouge.
    const html = '<header data-sha="abcd1234"></header><script type="application/json" id="donnees-suivi">{"faites":["V1-a"]}</script>';
    expect(lireEtatPrecedent(html)).toMatchObject({ escaladees: [], aRevoir: [], recouvrements: [] });
    const mauvais =
      '<header data-sha="abcd1234"></header><script type="application/json" id="donnees-suivi">' +
      '{"escaladees":"x","aRevoir":{"a":1},"recouvrements":[{"voie":3},{"voie":"V1-b","concurrentes":["V1-c",4]},"y"]}</script>';
    expect(lireEtatPrecedent(mauvais)).toMatchObject({ escaladees: [], aRevoir: [], recouvrements: [{ voie: 'V1-b', concurrentes: ['V1-c'] }] });
  });
});

describe('A89 (SKILL-231) — report : `escaladees`, `aRevoir` et `recouvrements` survivent comme `faites`', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  /** État : `escaladees` [V1-d], `aRevoir` [V1-b], `recouvrements` [V1-c → V1-d]. */
  function etatRiche() {
    const st = statutsDisj();
    const repo = depotDates(st, IDS_DISJ);
    const plan = poserPlan(repo, planDisjonction());
    const home = tmpDir('suivi-home-');
    rendre(plan, repo, home, [...ESC, 'P-1', '--escalade', 'P-2']);
    rendre(plan, repo, home, ['--escalations-lues']);
    const d = rendre(plan, repo, home, [...ESC, 'P-3', '--recouvre', 'V1-c=V1-d']);
    expect(d.escaladees).toEqual(['V1-d']);
    expect(d.aRevoir).toEqual(['V1-b']);
    expect(d.recouvrements).toEqual([{ voie: 'V1-c', concurrentes: ['V1-d'] }]);
    return { repo, plan, home };
  }
  const trois = (d) => ({ escaladees: d.escaladees, aRevoir: d.aRevoir, recouvrements: d.recouvrements });
  const ETAT = { escaladees: ['V1-d'], aRevoir: ['V1-b'], recouvrements: [{ voie: 'V1-c', concurrentes: ['V1-d'] }] };

  it('`promouvoir` sans drapeau → les trois données reportées', () => {
    // ⚠️ Mutation : ne pas relire les trois données de la page précédente → rouge.
    const { repo, plan, home } = etatRiche();
    const brouillon = ecrireBrouillon(plan, (p) => {
      p.horsVagues = ['NAV-60'];
    });
    const r = lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home], home, APRES);
    expect(r.code, r.stderr).toBe(0);
    expect(trois(donneesPage(chemins(plan).page))).toEqual(ETAT);
  });

  it('`annuler` après un `promouvoir` qui a changé l’état → l’état d’avant le geste ; de même après un amendement', () => {
    // ⚠️ Mutation 3 du ticket : retirer le report de `aRevoir` dans la restauration d'`annuler` → rouge.
    // ⚠️ Mutation : ne pas reporter les trois dans `etatAvant` de l'amendement → rouge au second cas.
    const { repo, plan, home } = etatRiche();
    const promouvoir = (extra) => {
      const r = lancer(['promouvoir', '--plan', chemins(plan).brouillon, '--main', repo, '--home', home, ...extra], home, APRES);
      expect(r.code, r.stderr).toBe(0);
    };
    const annuler = () => {
      const r = lancer(['annuler', '--plan', plan, '--main', repo, '--home', home], home, APRES);
      expect(r.code, r.stderr).toBe(0);
      return trois(donneesPage(chemins(plan).page));
    };

    ecrireBrouillon(plan, (p) => {
      p.horsVagues = ['NAV-60'];
    });
    promouvoir(['--disjoint', 'V1-b', '--escalations-lues']);
    // `--escalations-lues` sans `--escalade` : V1-d, arrêtée avant, passe en `aRevoir` ; V1-b est levée.
    expect(trois(donneesPage(chemins(plan).page))).toMatchObject({ aRevoir: ['V1-d'], escaladees: [] });
    expect(annuler()).toEqual(ETAT);

    ecrireBrouillon(plan, (p) => {
      p.horsVagues = ['NAV-60'];
    });
    promouvoir(['--disjoint', 'V1-b']);
    ecrireBrouillon(plan, (p) => {
      p.horsVagues = ['NAV-60', 'NAV-61'];
    });
    promouvoir(['--escalations-lues']);
    expect(annuler()).toEqual(ETAT);
  });

  it('une voie retirée du plan par le geste sort des trois données', () => {
    // ⚠️ Mutation : ne pas filtrer sur les voies du plan courant → rouge.
    const { repo, plan, home } = etatRiche();
    const brouillon = ecrireBrouillon(plan, (p) => {
      p.vagues[0].voies = p.vagues[0].voies.filter((v) => v.id !== 'V1-b' && v.id !== 'V1-d');
    });
    const r = lancer(['promouvoir', '--plan', brouillon, '--main', repo, '--home', home], home, APRES);
    expect(r.code, r.stderr).toBe(0);
    expect(trois(donneesPage(chemins(plan).page))).toEqual({ escaladees: [], aRevoir: [], recouvrements: [] });
  });
});

describe('A90 (SKILL-231) — démonstration limite et disjonction', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  // ⚠️ Rejouée seule : `npx vitest run suivi-render -t "démonstration limite et disjonction"`.
  // La page du dernier rendu est copiée dans le dossier temporaire de l'OS, chemin
  // imprimé, pour être relue (§ Vérification de specs/skill-231.md).
  it('démonstration limite et disjonction : 5 voies libres → 3 commandes et 2 cartes en attente ; une escalade libère une place ; sa clôture demande la disjonction', () => {
    const st = statutsVoies(5);
    const repo = depotDates(st, ['L-1', 'L-2', 'L-3', 'L-4', 'L-5']);
    const plan = poserPlan(repo, planVoiesLibres(5));
    const home = tmpDir('suivi-home-');
    const modele = jouer(
      scriptDePage(),
      ['modele', 'uniques', 'positionDe', 'premierCite', 'trierParGravite'],
      'modele',
      { RE_TICKET: /[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d+/g, LIVRE: { shipped: true, merged: true }, LIBELLE_STATUT: {} }
    );

    // 1. Cinq voies libres : trois commandes dans « À lancer », deux cartes en attente.
    const d1 = rendre(plan, repo, home);
    const M1 = modele(d1);
    expect(M1.voies.filter(M1.lancable).map((v) => v.id)).toEqual(['V1-a', 'V1-b', 'V1-c']);
    const enAttente = d1.voies.filter((v) => v.raison && v.raison.startsWith("en attente d'une voie libre"));
    expect(enAttente.map((v) => v.id)).toEqual(['V1-d', 'V1-e']);
    expect(enAttente.every((v) => !M1.bloquee(v))).toBe(true);
    expect(M1.etatVague(M1.vagueParId.V1)).toBe('lancer');

    // 2. V1-a passe `wip` puis s'arrête sur une escalade : sa place est libérée, V1-d devient lançable.
    passer(repo, st, ['L-1'], 'wip', D2, 'chore(backlog): start');
    const avant = rendre(plan, repo, home);
    expect(avant.lancables).toEqual(['V1-b', 'V1-c']);
    const d2 = rendre(plan, repo, home, ['--escalations-lues', '--escalade', 'L-1']);
    expect(d2.escaladees).toEqual(['V1-a']);
    expect(d2.lancables).toEqual(['V1-b', 'V1-c', 'V1-d']);
    expect(d2.devenusLancables).toEqual(['V1-d']);

    // 3. L'escalade est refermée : la disjonction est à refaire.
    const sortieTexte = lancer(['page', '--plan', plan, '--main', repo, '--home', home, '--escalations-lues'], home);
    expect(sortieTexte.code, sortieTexte.stderr).toBe(0);
    expect(sortieTexte.stdout.split('\n')).toContain('disjonction à refaire : V1-a');
    expect(donneesPage(chemins(plan).page).aRevoir).toEqual(['V1-a']);

    const copie = path.join(os.tmpdir(), 'suivi-demonstration-skill-231.html');
    fs.copyFileSync(chemins(plan).page, copie);
    console.info(`page de la démonstration : ${copie}`);
  });
});

// ---------------------------------------------------------------------------
// A91 à A95 — SKILL-262 (specs/skill-262.md, § Tests) : la clé de plan
// `aMaturer` porte les tickets RATTACHÉS au plan et À FAIRE que l'absorption
// (Étape 3ter) n'a pas pu placer faute de § Portée rédigé ; `horsVagues` ne
// porte plus que ce que l'`init` ou un `--replan` a jugé hors du découpage. Un
// id a un seul domicile : une voie, `horsVagues` ou `aMaturer` (D1). Un plan
// qui a des tickets à maturer avant placement n'est pas terminé (D6).
// ---------------------------------------------------------------------------

/** `planType()` augmenté d'une clé `aMaturer`. */
function planAMaturer(ids = ['NAV-60']) {
  const p = planType();
  p.aMaturer = ids;
  return p;
}

describe('A91 (SKILL-262) — `aMaturer` est au plan : `idsDuPlan` et ses effets (Tests 1 à 4)', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  // ⚠️ Mutation commune aux quatre cas : retirer la boucle sur `aMaturer`
  // d'`idsDuPlan` → rouge.
  it('`idsDuPlan` rend les ids de `aMaturer` en plus des voies et de `horsVagues`', () => {
    const ids = idsDuPlan(planAMaturer(['NAV-60', 'NAV-61']));
    for (const id of ['NAV-60', 'NAV-61', 'PRECON-06', 'NAV-17', 'GROWTH-15', 'PRICE-16']) {
      expect(ids.has(id), `${id} absent d'idsDuPlan`).toBe(true);
    }
  });

  it('`majEnAttente` : un ticket en attente présent dans `aMaturer` en sort', () => {
    const precedente = [
      { id: 'NAV-60', commit: 'abc1234', rattachement: 'automatique' },
      { id: 'NAV-70', commit: null, rattachement: 'signalé' },
    ];
    const r = majEnAttente(precedente, { idsPlan: idsDuPlan(planAMaturer()) });
    expect(r.map((e) => e.id)).toEqual(['NAV-70']);
  });

  it('`transitions` rapporte un `maturing → todo` d’une entrée de `aMaturer` ; `ticketsNes` rattache un ticket né d’un commit qui la cite', () => {
    const idsPlan = idsDuPlan(planAMaturer());
    expect(transitions(backlogDe({ 'NAV-60': 'maturing' }), backlogDe({ 'NAV-60': 'todo' }), idsPlan)).toEqual([
      { id: 'NAV-60', avant: 'maturing', apres: 'todo' },
    ]);
    const log = '\x1eabc1234\x1fdocs(NAV-60): scinde le sujet\nspecs/nav-61.md\n';
    const nes = ticketsNes(log, () => 'NAV-61', idsPlan);
    expect(nes.rattaches.map((t) => t.id)).toEqual(['NAV-61']);
    expect(nes.aJuger).toEqual([]);
  });

  it('`--escalade` sur un id de `aMaturer` est accepté (pas « ticket inconnu du plan »)', () => {
    const repo = depot({ ...STATUTS, 'NAV-60': 'maturing' });
    const plan = poserPlan(repo, planAMaturer());
    const home = tmpDir('suivi-home-');
    const r = lancer(['page', '--plan', plan, '--main', repo, '--home', home, '--escalations-lues', '--escalade', 'NAV-60'], home);
    expect(r.code, r.stderr).toBe(0);
    expect(r.stderr).not.toMatch(/inconnu du plan/);
  });
});

describe('A92 (SKILL-262) — `lirePlan` : la clé `aMaturer` (Tests 5 et 6)', () => {
  const avec = (valeur) => {
    const p = planType();
    p.aMaturer = valeur;
    return JSON.stringify(p);
  };

  it('`aMaturer: ["NAV-60"]` passe, sans avertissement de clé inconnue', () => {
    // ⚠️ Mutation : retirer `aMaturer` de `CLES_PLAN` → avertissement → rouge.
    const { plan, avertissements } = lirePlan(avec(['NAV-60']));
    expect(plan.aMaturer).toEqual(['NAV-60']);
    expect(avertissements).toEqual([]);
  });

  for (const [libelle, valeur] of [
    ['une chaîne au lieu d’un tableau', 'NAV-60'],
    ['une entrée non chaîne', [12]],
    ['une chaîne vide', ['']],
    ['un id suivi de texte', ['NAV-60 (urgent)']],
  ]) {
    it(`${libelle} → échec nommant \`aMaturer\``, () => {
      // ⚠️ Mutation : ne pas ancrer le motif d'id → le cas « id suivi de texte » passe → rouge.
      expect(() => lirePlan(avec(valeur))).toThrow(/aMaturer/);
    });
  }

  for (const [libelle, valeur, id] of [
    ['présent aussi dans une voie', ['NAV-13'], 'NAV-13'],
    ['cité dans `horsVagues`', ['PRICE-16'], 'PRICE-16'],
    ['deux fois dans `aMaturer`', ['NAV-60', 'NAV-60'], 'NAV-60'],
  ]) {
    it(`domicile unique : un id ${libelle} → échec nommant l’id`, () => {
      // ⚠️ Mutation : retirer le contrôle de domicile unique → rouge.
      expect(() => lirePlan(avec(valeur))).toThrow(new RegExp(id));
    });
  }

  it('domicile unique : trois ids distincts, un par domicile → valide', () => {
    const p = planType(); // NAV-13 dans une voie, GROWTH-15 en `horsVagues`
    p.aMaturer = ['NAV-60', 'NAV-61', 'NAV-62'];
    expect(() => lirePlan(JSON.stringify(p))).not.toThrow();
  });
});

/** Un plan dont toutes les voies sont à étapes, déclarables faites sans backlog. */
function planAEtapes() {
  const p = planType();
  for (const v of p.vagues.flatMap((x) => x.voies)) {
    delete v.tickets;
    v.etapes = v.etapes || ['à faire'];
  }
  return p;
}
const TOUTES_FAITES = ['V1-a', 'V1-b', 'V1-c', 'V2-a', 'V3-a'];

describe('A93 (SKILL-262) — `deriverEtat` : `aMaturer` enrichi, `termine` (D6) ; `fermer` refuse (Tests 7 à 9)', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  it('`aMaturer` enrichi `{ id, statut, titre, fichier }` lu dans le backlog ; `null`s sans backlog ; `[]` sans la clé', () => {
    // ⚠️ Mutation : rendre les chaînes brutes → rouge.
    const plan = planAMaturer(['NAV-60', 'NAV-61']);
    const backlog = [{ id: 'NAV-60', status: 'maturing', title: 'Nav suite', file: 'specs/nav-60.md' }];
    expect(deriverEtat({ plan, backlog }).aMaturer).toEqual([
      { id: 'NAV-60', statut: 'maturing', titre: 'Nav suite', fichier: 'specs/nav-60.md' },
      { id: 'NAV-61', statut: null, titre: null, fichier: null },
    ]);
    expect(deriverEtat({ plan, backlog: null }).aMaturer[0]).toEqual({ id: 'NAV-60', statut: null, titre: null, fichier: null });
    expect(deriverEtat({ plan: planType(), backlog }).aMaturer).toEqual([]);
  });

  it('`termine` (D6) : vrai sans entrée retenue ; faux tant qu’une entrée `maturing` ou `todo` reste ; sans états, toute entrée retient', () => {
    // ⚠️ Mutation : `termine` sur les seules voies → rouge.
    const faites = ['V1-a', 'V3-a'];
    const base = TOUS_SHIPPED;
    expect(deriverEtat({ plan: planType(), backlog: backlogDe(base), faites }).termine).toBe(true);
    expect(deriverEtat({ plan: planAMaturer([]), backlog: backlogDe(base), faites }).termine).toBe(true);
    for (const statut of ['maturing', 'todo']) {
      const e = deriverEtat({ plan: planAMaturer(), backlog: backlogDe({ ...base, 'NAV-60': statut }), faites });
      expect(e.termine, `une entrée ${statut}`).toBe(false);
    }
    for (const statut of ['wont', 'parked', 'merged', 'shipped']) {
      const e = deriverEtat({ plan: planAMaturer(), backlog: backlogDe({ ...base, 'NAV-60': statut }), faites });
      expect(e.termine, `une seule entrée ${statut}`).toBe(true);
    }
    // Sans états : un plan à étapes toutes déclarées faites est terminé — sauf s'il porte une entrée.
    expect(deriverEtat({ plan: planAEtapes(), backlog: null, faites: TOUTES_FAITES }).termine).toBe(true);
    const p = planAEtapes();
    p.aMaturer = ['NAV-60'];
    expect(deriverEtat({ plan: p, backlog: null, faites: TOUTES_FAITES }).termine).toBe(false);
  });

  it('`fermer` : voies toutes `✔`, une entrée `maturing` dans `aMaturer` → refus nommant « à maturer avant placement » et l’id ; rien en `_termines/`', () => {
    // ⚠️ Mutation : `termine` sur les seules voies → le plan est rangé → rouge.
    const repo = depot({ ...TOUS_SHIPPED, 'NAV-60': 'maturing' });
    const plan = poserPlan(repo, planAMaturer());
    const home = tmpDir('suivi-home-');
    page(['--plan', plan, '--main', repo, '--home', home, ...FAITS]);
    const avant = empreinteDisque(plan, home);
    const r = fermer(plan, repo, home, FAITS);
    expect(r.code).not.toBe(0);
    expect(r.stderr).toMatch(/non terminé/);
    expect(r.stderr).toContain('à maturer avant placement');
    expect(r.stderr).toContain('NAV-60');
    expect(empreinteDisque(plan, home)).toBe(avant);
    expect(fs.existsSync(termines(plan).dir)).toBe(false);
  });
});

describe('A94 (SKILL-262) — `mouvements` : la ligne `à maturer` (Test 10)', () => {
  it('un id ajouté → `à maturer : + NAV-60` ; retiré → `à maturer : − NAV-60`', () => {
    // ⚠️ Mutation : ne pas différ `aMaturer` → rouge.
    expect(mouvements(planType(), planAMaturer())).toEqual(['à maturer : + NAV-60']);
    expect(mouvements(planAMaturer(), planType())).toEqual(['à maturer : − NAV-60']);
  });

  it('ordre : `hors vagues`, puis `à maturer`, puis `gestes humains`', () => {
    // ⚠️ Mutation : pousser la ligne `à maturer` en fin de liste → rouge.
    const apres = planAMaturer();
    apres.horsVagues = [...apres.horsVagues, 'NAV-70'];
    apres.gestesHumains = [...apres.gestesHumains, 'relire la page'];
    expect(mouvements(planType(), apres)).toEqual(['hors vagues : + NAV-70', 'à maturer : + NAV-60', 'gestes humains : +1 −0']);
  });

  it('le commentaire de tête de `mouvements` nomme `aMaturer` dans sa liste ordonnée', () => {
    const src = fs.readFileSync(RENDER, 'utf8').replace(/\r\n/g, '\n');
    const tete = src.slice(src.lastIndexOf('/**', src.indexOf('export function mouvements(')), src.indexOf('export function mouvements('));
    expect(tete).toMatch(/`horsVagues`[^.]*`aMaturer`/);
  });
});

describe('A95 (SKILL-262) — page : données, section « À maturer avant placement », compteur (Tests 11, 12, 14)', () => {
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
  });

  const script = scriptDePage();
  const RE_TICKET = /[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d+/g;
  const LIVRE = { shipped: true, merged: true };
  const LIBELLE_STATUT = { shipped: '✓', merged: '✓', wip: '▶ wip', todo: 'todo', maturing: 'à maturer', parked: 'parqué', wont: 'abandonné' };
  function noeud(tag, classe, texte) {
    return { tag, classe, texte, dataset: {}, enfants: [], appendChild(c) { this.enfants.push(c); return c; } };
  }
  const tous = (n) => [n, ...n.enfants.flatMap(tous)];
  const globales = {
    el: noeud,
    lien: (href, texte, classe) => Object.assign(noeud('a', classe, texte), { href }),
    titreSection: (libelle, sous) => noeud('h2', null, libelle + (sous ? ' ' + sous : '')),
    document: { createTextNode: (t) => noeud('#text', null, t) },
    D: { racine: null },
    LIBELLE_STATUT,
    RE_TICKET,
    LIVRE,
  };
  const modele = (D) => jouer(script, ['uniques', 'premierCite', 'trierParGravite', 'modele'], 'modele', globales)(D);
  const bas = (M, D) => jouer(script, ['pluriel', 'lienTicket', 'pastille', 'marqueARevoir', 'sectionsDuBas'], 'sectionsDuBas', globales)(M, D);
  const compteur = (D, M) => jouer(script, ['compteurLivres'], 'compteurLivres', globales)(D, M);
  const entree = (id, statut) => ({ id, statut, titre: null, fichier: null });

  it('données de la page : le rendu passe `aMaturer` enrichi au gabarit', () => {
    // ⚠️ Mutation : ne pas passer `aMaturer` aux données de la page → rouge.
    const repo = depot({ ...STATUTS, 'NAV-60': 'maturing' });
    const plan = poserPlan(repo, planAMaturer());
    const home = tmpDir('suivi-home-');
    const d = rendre(plan, repo, home);
    expect(d.aMaturer).toEqual([{ id: 'NAV-60', statut: 'maturing', titre: null, fichier: 'specs/nav-60.md' }]);
  });

  it('section « À maturer avant placement » : une pastille par entrée, statut lu par la table `statut` ; absente sans entrée', () => {
    // ⚠️ Mutations : supprimer la section → rouge ; ne pas alimenter `statut`
    // depuis `aMaturer` → pastilles sans statut → rouge.
    const D = { voies: [], vagues: [], aMaturer: [entree('NAV-60', 'maturing'), entree('NAV-61', 'todo')] };
    const M = modele(D);
    expect(M.statut['NAV-60']).toBe('maturing');
    const noeuds = tous(bas(M, D));
    const titre = noeuds.find((n) => n.tag === 'h2' && String(n.texte).startsWith('À maturer avant placement'));
    expect(titre, 'pas de section « À maturer avant placement »').toBeDefined();
    expect(titre.texte).toContain('rattachés au sujet — pas encore dans une voie');
    const puces = noeuds.filter((n) => /^chip\b/.test(String(n.classe)));
    expect(puces.map((n) => [n.texte, n.classe])).toEqual([['NAV-60', 'chip maturing'], ['NAV-61', 'chip todo']]);
    expect(puces[0].enfants.map((n) => n.texte)).toEqual(['à maturer']);
    const vide = { voies: [], vagues: [], aMaturer: [] };
    expect(tous(bas(modele(vide), vide)).some((n) => n.tag === 'h2' && String(n.texte).startsWith('À maturer avant placement'))).toBe(false);
  });

  it('compteur : `à maturer avant placement : 2` pour deux entrées `maturing` / `todo` ; livrées, `wont` et `parked` non comptées ; aucune part sans entrée comptée', () => {
    // ⚠️ Mutations : retirer la part → rouge ; compter les `wont` → rouge.
    const D = {
      voies: [],
      vagues: [],
      progression: { faits: 1, total: 2 },
      horsVagues: [{ id: 'GROWTH-15', statut: 'todo' }],
      enAttente: [{ id: 'NAV-30' }],
      aMaturer: [entree('NAV-60', 'maturing'), entree('NAV-61', 'todo'), entree('NAV-62', 'shipped'), entree('NAV-63', 'wont'), entree('NAV-64', 'parked')],
    };
    const parts = compteur(D, modele(D)).enfants.filter((n) => n.tag === 'span').map((n) => n.texte);
    expect(parts).toEqual(['tickets livrés dans les vagues', 'hors vagues : 1 todo', 'à maturer avant placement : 2', 'en attente : 1']);
    const D2 = { ...D, aMaturer: [entree('NAV-63', 'wont'), entree('NAV-62', 'merged'), entree('NAV-64', 'parked')] };
    expect(compteur(D2, modele(D2)).enfants.map((n) => String(n.texte)).join('|')).not.toContain('à maturer avant placement');
  });
});
