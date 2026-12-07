// SKILL-22 — cohérence des agent-defs GÉNÉRÉS ↔ disque.
//
// Contexte (specs/skill-22.md, décision point 2) : `agents/sdd-impl-*.md` sont
// des ARTEFACTS GÉNÉRÉS par `tools/agent-defs/generate.mjs`. Chaque fichier
// porte un sentinel « GÉNÉRÉ — NE PAS ÉDITER À LA MAIN ». Ce test régénère en
// mémoire et DIFFE contre le disque : toute édition manuelle ou dérive le fait
// rougir. Même pattern que `backlog.json` / `migrations-coherence` (cf.
// __tests__/impl-templates-coherence.test.js pour la convention de ce repo).
//
// ⚠️ CRLF : ce repo tourne sous Windows avec `core.autocrlf=true`. Le générateur
// écrit du LF ; `.gitattributes` force `eol=lf` sur ces fichiers, mais on
// normalise quand même les deux côtés avant de comparer — on ne reproduit pas le
// défaut non-CRLF-robuste de lib/backlog historique (feedback_h3_crlf_windows_ci).
//
// Doit rougir AVANT que les fichiers existent — étape 2 du SDD.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import {
  buildAgentDefs,
  buildReviewerDef,
  buildEscaladeDef,
  buildRelecteurEcranDef,
  writeRelecteurEcranDef,
  SHARED,
  REVIEWER_SHARED,
  ESCALADE_SHARED,
  RELECTEUR_ECRAN_SHARED,
} from '../tools/agent-defs/generate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const AGENTS_DIR = path.join(REPO_ROOT, 'agents');

const REGEN = 'régénérer : node tools/agent-defs/generate.mjs';
const normalizeEol = (s) => s.replace(/\r\n/g, '\n');

describe('SKILL-22 — cohérence agent-defs générés ↔ disque', () => {
  const defs = buildAgentDefs();

  it('un fichier par palier existe sur disque', () => {
    for (const def of defs) {
      const filePath = path.join(AGENTS_DIR, def.filename);
      expect(fs.existsSync(filePath), `${def.filename} manquant — ${REGEN}`).toBe(true);
    }
  });

  // Mutation-témoin : éditer à la main un `agents/sdd-impl-*.md` (changer une
  // ligne, retirer le sentinel, altérer le tools:) → ce test rougit tant qu'on
  // n'a pas régénéré.
  for (const def of defs) {
    it(`${def.filename} sur disque == sortie du générateur`, () => {
      const filePath = path.join(AGENTS_DIR, def.filename);
      expect(fs.existsSync(filePath), `${def.filename} manquant — ${REGEN}`).toBe(true);
      const onDisk = normalizeEol(fs.readFileSync(filePath, 'utf8'));
      expect(
        onDisk,
        `${def.filename} a dérivé du générateur (édition manuelle ?) — ${REGEN}`
      ).toBe(normalizeEol(def.content));
    });
  }

  // Mutation-témoin : déposer un `agents/sdd-impl-foo.md` que le générateur ne
  // produit pas (palier fantôme) → ce test rougit.
  it('aucun sdd-impl-*.md orphelin (non produit par le générateur) sur disque', () => {
    if (!fs.existsSync(AGENTS_DIR)) {
      throw new Error(`agents/ absent — ${REGEN}`);
    }
    const expected = new Set(defs.map((d) => d.filename));
    const onDisk = fs
      .readdirSync(AGENTS_DIR)
      .filter((f) => /^sdd-impl-.*\.md$/.test(f));
    for (const f of onDisk) {
      expect(
        expected.has(f),
        `${f} présent sur disque mais absent de la sortie du générateur — ${REGEN}`
      ).toBe(true);
    }
  });
});

// SKILL-23 — cohérence de l'agent-def du relecteur (sdd-reviewer.md), même
// pattern que ci-dessus mais SÉPARÉ : le relecteur n'est pas un palier parmi
// d'autres (buildAgentDefs() ne l'inclut pas), et il porte model+effort figés
// que buildReviewerDef() seul construit.
describe('SKILL-23 — cohérence agent-def relecteur (sdd-reviewer.md) générée ↔ disque', () => {
  const reviewerDef = buildReviewerDef();
  const filePath = path.join(AGENTS_DIR, reviewerDef.filename);

  it('agents/sdd-reviewer.md existe sur disque', () => {
    expect(fs.existsSync(filePath), `${reviewerDef.filename} manquant — ${REGEN}`).toBe(true);
  });

  // Mutation-témoin : éditer sdd-reviewer.md à la main (changer model/effort,
  // retirer le sentinel) → ce test rougit tant qu'on n'a pas régénéré.
  it('sdd-reviewer.md sur disque == sortie du générateur', () => {
    expect(fs.existsSync(filePath), `${reviewerDef.filename} manquant — ${REGEN}`).toBe(true);
    const onDisk = normalizeEol(fs.readFileSync(filePath, 'utf8'));
    expect(
      onDisk,
      `sdd-reviewer.md a dérivé du générateur (édition manuelle ?) — ${REGEN}`
    ).toBe(normalizeEol(reviewerDef.content));
  });

  it('porte model: opus et effort: high figés (indépendant de la session)', () => {
    expect(reviewerDef.content).toMatch(/^model: opus$/m);
    expect(reviewerDef.content).toMatch(/^effort: high$/m);
  });
});

// SKILL-119 — `EnterWorktree` : l'implémenteur l'a, le relecteur NON.
//
// Contexte (specs/skill-119.md) : le harnais refuse depuis peu toute écriture
// visant un chemin situé SOUS le répertoire du checkout de base et hors du
// worktree de la session — ce qui rend l'Étape 6.5 de `/sdd-run-ticket`
// (correcteur spawné sans `isolation`, qui doit écrire dans le worktree de
// l'implémenteur) injouable en mode `same-repo`. Le geste de sortie est
// `EnterWorktree({path})`, qui DÉPLACE le droit d'écriture de l'agent. Mais la
// liste `tools:` d'un agent-def est un allowlist TERMINAL : sans le verbe dans
// `SHARED.tools`, `ToolSearch` ne le fait pas apparaître.
//
// ⛔ Le relecteur ne doit PAS hériter du verbe : `commands/sdd-run-ticket.md`
// pose qu'il « est spawné sans `isolation` » et « n'écrit jamais dans le
// worktree ». `REVIEWER_SHARED.tools` était ALIASÉ sur `SHARED.tools` — c'est
// le piège de ce ticket, et le cas 2 ci-dessous est l'assertion qui le pince.
//
// ⚠️ D3 du dépôt : les listes d'outils attendues sont DÉCLARÉES ICI, jamais
// lues de la source qu'elles contrôlent.
describe('SKILL-119 — `EnterWorktree` : dans les implémenteurs, jamais dans le relecteur', () => {
  const VERBE = 'EnterWorktree';

  // Listes ATTENDUES, déclarées ici (D3) — ordre compris.
  const OUTILS_IMPL = [
    'Read',
    'Grep',
    'Glob',
    'Bash',
    'PowerShell',
    'Edit',
    'Write',
    'NotebookEdit',
    'WebFetch',
    'WebSearch',
    'TodoWrite',
    'Skill',
    'ToolSearch',
    'EnterWorktree',
  ];
  const OUTILS_RELECTEUR = OUTILS_IMPL.filter((t) => t !== VERBE);

  const IMPL_FILES = [
    'sdd-impl-low.md',
    'sdd-impl-medium.md',
    'sdd-impl-high.md',
    'sdd-impl-xhigh.md',
    'sdd-impl-max.md',
  ];
  const REVIEWER_FILE = 'sdd-reviewer.md';

  // Lit la ligne `tools:` d'un agent-def SUR DISQUE et la découpe en verbes.
  // Rouge EXPLICITE si le fichier ou la ligne manque — jamais un tableau vide
  // qui passerait un `not.toContain`.
  const toolsSurDisque = (filename) => {
    const filePath = path.join(AGENTS_DIR, filename);
    expect(fs.existsSync(filePath), `${filename} manquant — ${REGEN}`).toBe(true);
    const content = normalizeEol(fs.readFileSync(filePath, 'utf8'));
    const m = content.match(/^tools: (.+)$/m);
    expect(m, `${filename} : ligne "tools:" introuvable — ${REGEN}`).not.toBeNull();
    return m[1].split(',').map((t) => t.trim());
  };

  // ⚠️ Mutation-témoin : retirer `EnterWorktree` de `SHARED.tools` → rouge.
  // C'est l'état d'AVANT ce ticket : le correcteur `same-repo` ne peut pas se
  // ré-ancrer, et s'arrête sur le refus du harnais à sa première écriture.
  it('1. SHARED.tools contient EnterWorktree', () => {
    expect(
      SHARED.tools.split(',').map((t) => t.trim()),
      `SHARED.tools ne porte plus ${VERBE} — le correcteur de l'Étape 6.5 ne ` +
        `peut plus se ré-ancrer sur le worktree de l'implémenteur.`
    ).toContain(VERBE);
  });

  // ⚠️ Mutation-témoin : ré-aliaser `REVIEWER_SHARED.tools` sur `SHARED.tools`
  // → rouge. Le relecteur gagnerait le droit d'écrire dans le worktree qu'il
  // relit, contre la clause de `commands/sdd-run-ticket.md`.
  it('2. REVIEWER_SHARED.tools ne contient PAS EnterWorktree (découplé de SHARED)', () => {
    expect(
      REVIEWER_SHARED.tools.split(',').map((t) => t.trim()),
      `REVIEWER_SHARED.tools porte ${VERBE} — alias sur SHARED.tools ? Le ` +
        `relecteur n'écrit JAMAIS dans le worktree qu'il relit.`
    ).not.toContain(VERBE);
  });

  // ⚠️ Mutation-témoin : ajouter le verbe au générateur sans régénérer
  // `agents/` → rouge (le fichier livré au harnais, lui, ne le porte pas).
  it(`3. chacun des cinq agents/sdd-impl-*.md porte ${VERBE} dans sa ligne tools:`, () => {
    expect(IMPL_FILES).toHaveLength(5);
    for (const filename of IMPL_FILES) {
      expect(
        toolsSurDisque(filename),
        `${filename} : ${VERBE} absent de la ligne tools: — ${REGEN}`
      ).toContain(VERBE);
    }
  });

  // ⚠️ Mutation-témoin : régénérer avec un REVIEWER_SHARED ré-aliasé → rouge.
  it(`4. agents/${REVIEWER_FILE} ne porte PAS ${VERBE}`, () => {
    expect(
      toolsSurDisque(REVIEWER_FILE),
      `${REVIEWER_FILE} : ${VERBE} présent dans la ligne tools: — le relecteur ` +
        `n'a aucune écriture à faire, donc aucun ré-ancrage à opérer.`
    ).not.toContain(VERBE);
  });

  // ⚠️ Mutation-témoin : retirer (ou réordonner) n'importe quel autre verbe de
  // `SHARED.tools` / `REVIEWER_SHARED.tools` → rouge. L'ajout d'un verbe à un
  // allowlist est exactement le geste qui, mal fait, en retire un autre en
  // silence : cette assertion ÉNUMÈRE l'attendu au lieu de le supposer
  // « inchangé ».
  it('5. non-régression : la liste complète est celle attendue dans les six fichiers', () => {
    for (const filename of IMPL_FILES) {
      expect(toolsSurDisque(filename), `${filename} : liste d'outils dérivée — ${REGEN}`).toEqual(
        OUTILS_IMPL
      );
    }
    expect(
      toolsSurDisque(REVIEWER_FILE),
      `${REVIEWER_FILE} : liste d'outils dérivée — ${REGEN}`
    ).toEqual(OUTILS_RELECTEUR);
    expect(SHARED.tools.split(',').map((t) => t.trim())).toEqual(OUTILS_IMPL);
    expect(REVIEWER_SHARED.tools.split(',').map((t) => t.trim())).toEqual(OUTILS_RELECTEUR);
  });
});

// SKILL-120 — le SEPTIÈME agent-def : `sdd-escalade`, l'écrivain de l'Étape
// 6.6.5 en mode `same-repo`.
//
// Contexte (specs/skill-120.md, qui traite l'escalade E1 finding 1 de
// specs/skill-119.md) : SKILL-119 a ré-ancré le CORRECTEUR (Étape 6.5), mais
// l'Étape 6.6.5 demandait encore à l'ORCHESTRATEUR d'écrire l'escalade dans
// `<WORKTREE_IMPL>` — la même géométrie refusée. L'écriture est désormais
// déléguée à ce def, dont la liste `tools:` est la SEULE chose qui rende le
// geste jouable : un allowlist d'agent-def est TERMINAL, `ToolSearch
// select:EnterWorktree` rend `No matching deferred tools found` à un agent qui
// ne l'a pas (mesuré, SKILL-119).
//
// ⚠️ D3 : toutes les listes attendues sont DÉCLARÉES ICI, jamais lues de la
// source qu'elles contrôlent.
describe('SKILL-120 — cohérence agent-def escalade (sdd-escalade.md) générée ↔ disque', () => {
  const escaladeDef = buildEscaladeDef();
  const ESCALADE_FILE = 'sdd-escalade.md';
  const filePath = path.join(AGENTS_DIR, ESCALADE_FILE);

  // Liste ATTENDUE, déclarée ici (D3) — ordre compris. ⛔ SANS `Agent` : ce
  // sous-agent ne spawne rien.
  const OUTILS_ESCALADE = [
    'EnterWorktree',
    'ToolSearch',
    'Read',
    'Edit',
    'Write',
    'Grep',
    'Glob',
    'Bash',
  ];

  // Déclaré en dur plutôt qu'importé de `SENTINEL` : un test qui lit la
  // constante qu'il contrôle se valide contre lui-même (D3).
  const SENTINEL_ATTENDU =
    '<!-- GÉNÉRÉ par tools/agent-defs/generate.mjs — NE PAS ÉDITER À LA MAIN. -->';

  const toolsSurDisque = (filename) => {
    const p = path.join(AGENTS_DIR, filename);
    expect(fs.existsSync(p), `${filename} manquant — ${REGEN}`).toBe(true);
    const m = normalizeEol(fs.readFileSync(p, 'utf8')).match(/^tools: (.+)$/m);
    expect(m, `${filename} : ligne "tools:" introuvable — ${REGEN}`).not.toBeNull();
    return m[1].split(',').map((t) => t.trim());
  };

  // Cas 1. ⚠️ Mutation-témoin : éditer `agents/sdd-escalade.md` à la main
  // (changer un mot du corps, le `model`, la ligne `tools:`) → rouge tant
  // qu'on n'a pas régénéré.
  it('agents/sdd-escalade.md sur disque == sortie du générateur', () => {
    expect(escaladeDef.filename).toBe(ESCALADE_FILE);
    expect(fs.existsSync(filePath), `${ESCALADE_FILE} manquant — ${REGEN}`).toBe(true);
    const onDisk = normalizeEol(fs.readFileSync(filePath, 'utf8'));
    expect(
      onDisk,
      `${ESCALADE_FILE} a dérivé du générateur (édition manuelle ?) — ${REGEN}`
    ).toBe(normalizeEol(escaladeDef.content));
  });

  // Cas 2. ⚠️ Mutation-témoin : retirer `EnterWorktree` de la liste → rouge.
  // C'est l'état d'AVANT ce ticket, transposé : le sous-agent ne peut pas se
  // ré-ancrer, et s'arrête sur le refus du harnais à sa première écriture.
  // `ToolSearch` compte autant : sans lui, le verbe DIFFÉRÉ n'a aucun moyen
  // d'être chargé.
  it('2. ESCALADE_SHARED.tools contient EnterWorktree ET ToolSearch', () => {
    const outils = ESCALADE_SHARED.tools.split(',').map((t) => t.trim());
    expect(
      outils,
      `ESCALADE_SHARED.tools ne porte plus EnterWorktree — l'Étape 6.6.5 ` +
        `redevient injouable en mode same-repo.`
    ).toContain('EnterWorktree');
    expect(
      outils,
      `ESCALADE_SHARED.tools ne porte plus ToolSearch — le verbe arrive ` +
        `DIFFÉRÉ, son schéma ne peut plus être chargé.`
    ).toContain('ToolSearch');
  });

  // Cas 3. ⚠️ Mutation-témoin : ajouter `Agent` à la liste → rouge. Ce
  // sous-agent écrit et commite ; il ne spawne rien, et surtout pas une
  // seconde gate.
  it('3. ESCALADE_SHARED.tools ne contient PAS Agent', () => {
    expect(
      ESCALADE_SHARED.tools.split(',').map((t) => t.trim()),
      `ESCALADE_SHARED.tools porte Agent — ce sous-agent ne spawne rien.`
    ).not.toContain('Agent');
  });

  // Cas 4. ⚠️ Mutation-témoin : écrire `tools: SHARED.tools` (ou
  // `REVIEWER_SHARED.tools`) dans le générateur → rouge. C'est le piège que
  // SKILL-119 vient de désamorcer sur le relecteur : le rouvrir par la bande
  // donnerait à ce def des verbes qu'il n'a aucune raison d'avoir, et ferait
  // dépendre sa liste d'un ticket qui ne parle pas de lui.
  it('4. ESCALADE_SHARED.tools n’est NI SHARED.tools NI REVIEWER_SHARED.tools', () => {
    expect(
      ESCALADE_SHARED.tools,
      `ESCALADE_SHARED.tools est aliasé sur SHARED.tools.`
    ).not.toBe(SHARED.tools);
    expect(
      ESCALADE_SHARED.tools,
      `ESCALADE_SHARED.tools est aliasé sur REVIEWER_SHARED.tools.`
    ).not.toBe(REVIEWER_SHARED.tools);
    expect(ESCALADE_SHARED.tools.split(',').map((t) => t.trim())).toEqual(OUTILS_ESCALADE);
    expect(toolsSurDisque(ESCALADE_FILE)).toEqual(OUTILS_ESCALADE);
  });

  // Cas 5. ⚠️ Mutation-témoin : retirer le sentinel du corps partagé → rouge.
  // Sans lui, rien ne dit à un futur éditeur que ce fichier est un artefact.
  it('5. agents/sdd-escalade.md porte le sentinel de génération', () => {
    expect(fs.existsSync(filePath), `${ESCALADE_FILE} manquant — ${REGEN}`).toBe(true);
    expect(
      normalizeEol(fs.readFileSync(filePath, 'utf8')),
      `${ESCALADE_FILE} ne porte plus le sentinel « GÉNÉRÉ … NE PAS ÉDITER À ` +
        `LA MAIN » — ${REGEN}`
    ).toContain(SENTINEL_ATTENDU);
  });

  // Cas 6. ⚠️ Mutation-témoin : ajouter un verbe au def de l'escalade en le
  // retirant d'un autre (le geste qui, mal fait, déplace au lieu d'ajouter) →
  // rouge. Énumération, jamais « inchangé » : un septième def entre dans le
  // générateur, et les six autres doivent en sortir identiques — le relecteur
  // TOUJOURS sans `EnterWorktree`.
  it('6. non-régression : les SIX agent-defs existants gardent leur liste exacte', () => {
    const OUTILS_IMPL_ATTENDUS = [
      'Read',
      'Grep',
      'Glob',
      'Bash',
      'PowerShell',
      'Edit',
      'Write',
      'NotebookEdit',
      'WebFetch',
      'WebSearch',
      'TodoWrite',
      'Skill',
      'ToolSearch',
      'EnterWorktree',
    ];
    const OUTILS_RELECTEUR_ATTENDUS = OUTILS_IMPL_ATTENDUS.filter((t) => t !== 'EnterWorktree');
    const FICHIERS_IMPL = [
      'sdd-impl-low.md',
      'sdd-impl-medium.md',
      'sdd-impl-high.md',
      'sdd-impl-xhigh.md',
      'sdd-impl-max.md',
    ];
    expect(FICHIERS_IMPL).toHaveLength(5);
    for (const filename of FICHIERS_IMPL) {
      expect(toolsSurDisque(filename), `${filename} : liste d'outils dérivée — ${REGEN}`).toEqual(
        OUTILS_IMPL_ATTENDUS
      );
    }
    expect(
      toolsSurDisque('sdd-reviewer.md'),
      `sdd-reviewer.md : liste d'outils dérivée — ${REGEN}`
    ).toEqual(OUTILS_RELECTEUR_ATTENDUS);
    expect(
      toolsSurDisque('sdd-reviewer.md'),
      `sdd-reviewer.md porte EnterWorktree — le relecteur n'écrit JAMAIS dans ` +
        `le worktree qu'il relit.`
    ).not.toContain('EnterWorktree');
  });
});

// SKILL-245 — le HUITIÈME agent-def : `relecteur-ecran`, le relecteur vierge de
// revue d'écran (`steps/revue-commun.md`, § Le lancement des relecteurs, et la
// lecture vierge de `/axes-site --relire`), épinglé `opus` / `high` comme
// `sdd-reviewer` (specs/skill-245.md, D1 et D2).
//
// ⚠️ D3 du dépôt : les littéraux attendus (nom, model, effort, liste d'outils,
// sentinel) sont DÉCLARÉS ICI, jamais importés de la constante qu'ils contrôlent.
describe('SKILL-245 — cohérence agent-def relecteur d’écran (relecteur-ecran.md) générée ↔ disque', () => {
  const FICHIER = 'relecteur-ecran.md';
  const filePath = path.join(AGENTS_DIR, FICHIER);

  // Liste ATTENDUE (specs/skill-245.md, § Portée 1), comparée EN ENSEMBLE. ⛔ Ni
  // `Agent`, ni `Skill`, ni `EnterWorktree`.
  const OUTILS_ATTENDUS = [
    'Read',
    'Grep',
    'Glob',
    'Bash',
    'PowerShell',
    'Write',
    'Edit',
    'WebFetch',
    'WebSearch',
    'ToolSearch',
  ];
  const INTERDITS = ['Agent', 'Skill', 'EnterWorktree'];

  const SENTINEL_ATTENDU =
    '<!-- GÉNÉRÉ par tools/agent-defs/generate.mjs — NE PAS ÉDITER À LA MAIN. -->';

  const ligneTools = (contenu) => {
    const m = normalizeEol(contenu).match(/^tools: (.+)$/m);
    expect(m, `${FICHIER} : ligne "tools:" introuvable — ${REGEN}`).not.toBeNull();
    return m[1].split(',').map((t) => t.trim());
  };

  // Cas 1. Mutation-témoin : éditer une ligne de `agents/relecteur-ecran.md` → rouge.
  it('1. agents/relecteur-ecran.md sur disque == sortie du générateur', () => {
    expect(buildRelecteurEcranDef().filename).toBe(FICHIER);
    expect(fs.existsSync(filePath), `${FICHIER} manquant — ${REGEN}`).toBe(true);
    expect(
      normalizeEol(fs.readFileSync(filePath, 'utf8')),
      `${FICHIER} a dérivé du générateur (édition manuelle ?) — ${REGEN}`
    ).toBe(normalizeEol(buildRelecteurEcranDef().content));
  });

  // Cas 2. Mutation-témoin : `effort: medium` dans `RELECTEUR_ECRAN`, puis
  // régénérer → rouge (le disque ET la sortie du générateur portent medium).
  it('2. le frontmatter porte model: opus et effort: high (littéraux déclarés ici)', () => {
    expect(fs.existsSync(filePath), `${FICHIER} manquant — ${REGEN}`).toBe(true);
    const surDisque = normalizeEol(fs.readFileSync(filePath, 'utf8'));
    const front = surDisque.split(/^---$/m)[1] ?? '';
    expect(front).toMatch(/^name: relecteur-ecran$/m);
    expect(front).toMatch(/^model: opus$/m);
    expect(front).toMatch(/^effort: high$/m);
    expect(buildRelecteurEcranDef().content).toMatch(/^model: opus$/m);
    expect(buildRelecteurEcranDef().content).toMatch(/^effort: high$/m);
  });

  // Cas 3. Mutation-témoin : aliaser `tools:` sur `SHARED.tools` → rouge.
  it('3. sa ligne tools: est exactement la liste du § Portée 1 (en ensemble), sans Agent, Skill ni EnterWorktree', () => {
    expect(fs.existsSync(filePath), `${FICHIER} manquant — ${REGEN}`).toBe(true);
    const surDisque = ligneTools(fs.readFileSync(filePath, 'utf8'));
    expect([...surDisque].sort()).toEqual([...OUTILS_ATTENDUS].sort());
    for (const interdit of INTERDITS) {
      expect(surDisque, `${FICHIER} porte ${interdit}`).not.toContain(interdit);
    }
    const dansLeGenerateur = RELECTEUR_ECRAN_SHARED.tools.split(',').map((t) => t.trim());
    expect([...dansLeGenerateur].sort()).toEqual([...OUTILS_ATTENDUS].sort());
    expect(
      RELECTEUR_ECRAN_SHARED.tools,
      'RELECTEUR_ECRAN_SHARED.tools est aliasé sur SHARED.tools.'
    ).not.toBe(SHARED.tools);
    expect(
      RELECTEUR_ECRAN_SHARED.tools,
      'RELECTEUR_ECRAN_SHARED.tools est aliasé sur REVIEWER_SHARED.tools.'
    ).not.toBe(REVIEWER_SHARED.tools);
    expect(
      RELECTEUR_ECRAN_SHARED.tools,
      'RELECTEUR_ECRAN_SHARED.tools est aliasé sur ESCALADE_SHARED.tools.'
    ).not.toBe(ESCALADE_SHARED.tools);
  });

  // Cas 4. Mutation-témoin : retirer le sentinel du corps → rouge.
  it('4. il porte le sentinel de génération', () => {
    expect(fs.existsSync(filePath), `${FICHIER} manquant — ${REGEN}`).toBe(true);
    expect(normalizeEol(fs.readFileSync(filePath, 'utf8'))).toContain(SENTINEL_ATTENDU);
  });

  // Cas 5. `writeRelecteurEcranDef(dir)` : un seul fichier, contenu == build, et
  // deux appels successifs donnent le même contenu octet à octet.
  it('5. writeRelecteurEcranDef écrit un seul fichier, égal à la sortie du générateur, idempotent', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'relecteur-ecran-'));
    try {
      writeRelecteurEcranDef(dir);
      expect(fs.readdirSync(dir)).toEqual([FICHIER]);
      const premier = fs.readFileSync(path.join(dir, FICHIER));
      expect(premier.toString('utf8')).toBe(buildRelecteurEcranDef().content);
      writeRelecteurEcranDef(dir);
      expect(fs.readdirSync(dir)).toEqual([FICHIER]);
      expect(fs.readFileSync(path.join(dir, FICHIER)).equals(premier)).toBe(true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
