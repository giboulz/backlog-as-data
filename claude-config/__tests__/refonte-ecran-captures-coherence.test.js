// Script de captures de `/refonte-ecran` — SKILL-199 (specs/skill-199.md,
// § Tests, cas 1 à 6).
//
// ⚠️ Nom : la spec écrit `refonte-ecran-captures.test.js`, mais le pipeline de
// `/send` ne joue que `__tests__/**/*-coherence.test.{js,ts}`
// (`test-selection-coherence.test.js`, SKILL-65 D2, rouge sur un fichier hors
// filet). La convention du dépôt est de RENOMMER en `-coherence` plutôt que de
// déclarer une exception : ce test est rapide et sans état externe (processus
// enfant, dossier temporaire jetable), donc éligible.
//
// `tools/refonte-ecran/captures.mjs` exporte ses parties PURES (`validerConfig`,
// `planCaptures`), testables sans navigateur ; Playwright n'est chargé que par le
// point d'entrée, et seulement après une validation sans erreur. Le cas 6 le
// prouve par un PROCESSUS ENFANT et une racine de projet sans `node_modules` :
// si le script chargeait Playwright avant de valider, il sortirait en erreur de
// chargement de Playwright, pas en erreur de configuration.

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  validerConfig,
  planCaptures,
  resoudreSortie,
  resoudreEtatSession,
} from '../tools/refonte-ecran/captures.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(__dirname, '..', 'tools', 'refonte-ecran', 'captures.mjs');

// Une configuration complète, valide. Chaque test la CLONE avant de la muter.
const base = () => ({
  url: 'https://exemple.test/page',
  ecrans: [
    { nom: 'mobile', largeur: 390, hauteur: 844 },
    { nom: 'bureau', largeur: 1920, hauteur: 1080 },
  ],
  etats: [
    { nom: 'haut', actions: [] },
    { nom: 'feuille', actions: [{ clic: '#ouvrir' }, { defilement: '.bas' }] },
  ],
  premierElementUtile: '.liste li:first-child',
  sortie: './captures',
});

describe('validerConfig', () => {
  // Mutation : faire rendre une erreur à une configuration complète → rouge.
  it('1. rend une liste vide pour une configuration complète', () => {
    expect(validerConfig(base())).toEqual([]);
  });

  // Mutation : ne plus exiger l'un des quatre champs → le cas du champ rougit.
  for (const champ of ['url', 'ecrans', 'premierElementUtile', 'sortie']) {
    it(`2. rend une erreur nommée quand « ${champ} » manque`, () => {
      const c = base();
      delete c[champ];
      const erreurs = validerConfig(c);
      expect(erreurs, `un champ manquant, une erreur`).toHaveLength(1);
      expect(erreurs[0]).toContain(champ);
    });
  }

  // Mutation : accepter une liste d'écrans vide → rouge.
  it('2b. rend une erreur nommée pour une liste d’écrans vide, et pour une configuration qui n’est pas un objet', () => {
    const c = base();
    c.ecrans = [];
    expect(validerConfig(c).some((e) => e.includes('ecrans'))).toBe(true);
    expect(validerConfig(null)).not.toEqual([]);
    expect(validerConfig([])).not.toEqual([]);
    expect(validerConfig('x')).not.toEqual([]);
  });

  // Mutation : retirer le contrôle d'entier strictement positif → rouge.
  for (const [libelle, ecran] of [
    ['largeur nulle', { nom: 'a', largeur: 0, hauteur: 800 }],
    ['hauteur nulle', { nom: 'a', largeur: 800, hauteur: 0 }],
    ['largeur non entière', { nom: 'a', largeur: 390.5, hauteur: 800 }],
    ['hauteur non entière', { nom: 'a', largeur: 390, hauteur: 800.2 }],
    ['largeur en chaîne', { nom: 'a', largeur: '390', hauteur: 800 }],
    ['largeur négative', { nom: 'a', largeur: -390, hauteur: 800 }],
  ]) {
    it(`3. rejette un écran à ${libelle}`, () => {
      const c = base();
      c.ecrans = [ecran];
      const erreurs = validerConfig(c);
      expect(erreurs).toHaveLength(1);
      expect(erreurs[0]).toMatch(/largeur|hauteur/);
    });
  }

  // Mutation : retirer le contrôle d'unicité des noms d'écran → rouge.
  it('3b. rejette deux écrans de même nom', () => {
    const c = base();
    c.ecrans = [
      { nom: 'mobile', largeur: 390, hauteur: 844 },
      { nom: 'mobile', largeur: 820, hauteur: 1180 },
    ];
    const erreurs = validerConfig(c);
    expect(erreurs).toHaveLength(1);
    expect(erreurs[0]).toContain('mobile');
  });

  // Mutation : laisser passer un nom qui sortirait du dossier de sortie → rouge.
  it('3c. rejette un nom d’écran ou d’état qui ne se prête pas à un nom de fichier', () => {
    const c = base();
    c.ecrans[0].nom = '../hors';
    expect(validerConfig(c).some((e) => e.includes('nom'))).toBe(true);
    const d = base();
    d.etats[0].nom = 'a b';
    expect(validerConfig(d).some((e) => e.includes('nom'))).toBe(true);
  });

  // Mutation : accepter n'importe quelle clé d'action → rouge.
  it('4. rejette une action d’état inconnue (ni clic, ni défilement)', () => {
    const c = base();
    c.etats = [{ nom: 'survol', actions: [{ survol: '.carte' }] }];
    const erreurs = validerConfig(c);
    expect(erreurs).toHaveLength(1);
    expect(erreurs[0]).toContain('survol');
  });

  // Mutation : ne plus restreindre le protocole (ou revenir à `new URL()` seul,
  // qui prend « C:\… » pour un schéma `c:`) → rouge.
  for (const url of [
    'C:\\Users\\x\\maquette.html',
    'C:/Users/x/maquette.html',
    '/tmp/refonte/maquette.html',
    'maquette.html',
    'ftp://exemple.test/m.html',
  ]) {
    it(`3d. rejette l’adresse « ${url} » en disant ce qui est attendu`, () => {
      const c = base();
      c.url = url;
      const erreurs = validerConfig(c);
      expect(erreurs).toHaveLength(1);
      expect(erreurs[0]).toContain('url');
      expect(erreurs[0]).toContain('file://');
    });
  }

  // Mutation : ne plus accepter file:// → rouge (la phase 4 capture un fichier).
  it('3e. accepte une adresse http, https ou file://', () => {
    for (const url of ['http://localhost:3000/', 'https://exemple.test/x', 'file:///tmp/refonte/m.html', 'file:///C:/Users/x/m.html']) {
      const c = base();
      c.url = url;
      expect(validerConfig(c), url).toEqual([]);
    }
  });

  // Mutation : accepter une action à sélecteur vide ou à deux clés → rouge.
  it('4b. rejette une action sans sélecteur ou à plusieurs verbes', () => {
    const c = base();
    c.etats = [{ nom: 'x', actions: [{ clic: '' }] }];
    expect(validerConfig(c)).not.toEqual([]);
    c.etats = [{ nom: 'x', actions: [{ clic: '.a', defilement: '.b' }] }];
    expect(validerConfig(c)).not.toEqual([]);
  });
});

describe('planCaptures', () => {
  // Mutation : parcourir état par état puis écran par écran → rouge.
  it('5. rend 4 entrées pour 2 écrans et 2 états, écran par écran puis état par état', () => {
    const plan = planCaptures(base());
    expect(plan).toHaveLength(4);
    expect(plan.map((p) => [p.ecran, p.etat])).toEqual([
      ['mobile', 'haut'],
      ['mobile', 'feuille'],
      ['bureau', 'haut'],
      ['bureau', 'feuille'],
    ]);
  });

  // Mutation : numéroter sur un chiffre, ou repartir de 01 à chaque écran → rouge.
  it('5b. les noms de fichier sont préfixés par un numéro à deux chiffres et uniques', () => {
    const plan = planCaptures(base());
    const fichiers = plan.map((p) => p.fichier);
    expect(fichiers.every((f) => /^\d{2}-/.test(f))).toBe(true);
    expect(fichiers.map((f) => f.slice(0, 2))).toEqual(['01', '02', '03', '04']);
    expect(new Set(fichiers).size).toBe(fichiers.length);
    expect(fichiers[0]).toBe('01-mobile-haut.jpg');
  });

  // Mutation : ne plus fournir d'état par défaut → rouge.
  it('5c. sans état déclaré, une capture du haut de page par écran', () => {
    const c = base();
    delete c.etats;
    expect(planCaptures(c).map((p) => [p.ecran, p.etat])).toEqual([
      ['mobile', 'haut'],
      ['bureau', 'haut'],
    ]);
  });

  // Mutation : laisser planCaptures traiter une configuration invalide → rouge.
  it('5d. refuse de planifier une configuration invalide', () => {
    const c = base();
    delete c.url;
    expect(() => planCaptures(c)).toThrow(/url/);
  });
});

describe('resoudreSortie', () => {
  // Une sortie relative se lit depuis le dossier du FICHIER de configuration,
  // jamais depuis le répertoire courant du processus : le skill écrit
  // `config.json` dans le dossier d'orchestration (SKILL-201) et lance `node`
  // depuis la racine du projet — c'est là que les captures atterriraient.
  // Mutation : `path.resolve(config.sortie)` (répertoire courant) → rouge.
  it('7. résout une sortie relative depuis le dossier du fichier de configuration', () => {
    const dossier = path.join(path.parse(process.cwd()).root, 'revue', 'ecran-2026');
    const fichier = path.join(dossier, 'config.json');
    expect(resoudreSortie({ sortie: 'captures/' }, fichier)).toBe(path.resolve(dossier, 'captures/'));
    expect(resoudreSortie({ sortie: './captures' }, fichier)).toBe(path.join(dossier, 'captures'));
    expect(path.relative(process.cwd(), resoudreSortie({ sortie: 'captures/' }, fichier))).not.toBe(
      'captures'
    );
  });

  // Mutation : résoudre aussi une sortie absolue depuis le dossier → rouge.
  it('7b. laisse une sortie absolue telle quelle', () => {
    const absolu = path.join(path.parse(process.cwd()).root, 'ailleurs', 'sortie');
    expect(resoudreSortie({ sortie: absolu }, path.join(process.cwd(), 'x', 'config.json'))).toBe(absolu);
  });
});

describe('point d’entrée (processus enfant)', () => {
  let racine;
  let configInvalide;
  let configValide;

  beforeAll(() => {
    // Une racine de projet SANS node_modules : si le script cherchait Playwright
    // avant de valider, l'erreur dirait « Playwright », pas la configuration.
    racine = fs.mkdtempSync(path.join(os.tmpdir(), 'refonte-captures-'));
    configInvalide = path.join(racine, 'invalide.json');
    const invalide = base();
    delete invalide.url;
    fs.writeFileSync(configInvalide, JSON.stringify(invalide));
    configValide = path.join(racine, 'valide.json');
    const valide = base();
    valide.sortie = path.join(racine, 'sortie');
    fs.writeFileSync(configValide, JSON.stringify(valide));
  });

  afterAll(() => {
    fs.rmSync(racine, { recursive: true, force: true });
  });

  const lancer = (...args) =>
    spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', timeout: 30000 });

  // Mutation : valider APRÈS le chargement de Playwright → ce cas rougit (le
  // message parle de Playwright, pas de la configuration).
  it('6. sort en code non nul, sans Playwright, sur une configuration invalide', () => {
    const r = lancer(configInvalide, racine);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain('url');
    expect(r.stderr.toLowerCase()).not.toContain('playwright');
    expect(fs.existsSync(path.join(racine, 'sortie'))).toBe(false);
  });

  // Mutation : accepter un argument manquant → rouge.
  it('6b. sort en code non nul sur un argument manquant', () => {
    for (const args of [[], [configValide]]) {
      const r = lancer(...args);
      expect(r.status, `args ${JSON.stringify(args)}`).not.toBe(0);
      expect(r.stderr).toMatch(/Usage/);
      expect(r.stderr.toLowerCase()).not.toContain('playwright');
    }
  });

  // Mutation : ignorer un argument superflu → rouge.
  it('6c. sort en code non nul sur un argument superflu', () => {
    const r = lancer(configValide, racine, 'en-trop');
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/Usage/);
    expect(r.stderr).toContain('en-trop');
    expect(fs.existsSync(path.join(racine, 'sortie'))).toBe(false);
  });

  // Mutation : un fichier de configuration illisible n'est pas une sortie en
  // erreur → rouge.
  it('6d. sort en code non nul sur un fichier de configuration absent ou qui n’est pas du JSON', () => {
    const absent = lancer(path.join(racine, 'nexiste-pas.json'), racine);
    expect(absent.status).not.toBe(0);
    const casse = path.join(racine, 'casse.json');
    fs.writeFileSync(casse, '{ pas du json');
    const r = lancer(casse, racine);
    expect(r.status).not.toBe(0);
    expect(r.stderr.toLowerCase()).not.toContain('playwright');
  });

  it('6e. sur une configuration valide, sort non nul et nomme la racine si Playwright y est absent', () => {
    const r = lancer(configValide, racine);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain('Playwright');
    expect(r.stderr).toContain(racine);
    expect(fs.existsSync(path.join(racine, 'sortie', 'mesures.json'))).toBe(false);
  });

  // Le cas précédent n'observe que le TEXTE du message, construit avec la racine
  // quel que soit l'endroit d'où le module est résolu. Celui-ci observe d'où
  // Playwright est réellement chargé : la racine du projet contient un faux
  // `playwright` dont le lancement échoue sous un nom reconnaissable — claude-config
  // n'en a pas (aucun `node_modules/playwright` ici), donc seul un chargement
  // DEPUIS LA RACINE peut produire ce marqueur.
  // Mutation : `createRequire(import.meta.url)` à la place de
  // `createRequire(path.join(racine, 'package.json'))` → le marqueur disparaît → rouge.
  it('6f. charge Playwright depuis le node_modules de la racine du projet', () => {
    const projet = fs.mkdtempSync(path.join(os.tmpdir(), 'refonte-captures-projet-'));
    try {
      const faux = path.join(projet, 'node_modules', 'playwright');
      fs.mkdirSync(faux, { recursive: true });
      fs.writeFileSync(path.join(faux, 'package.json'), JSON.stringify({ name: 'playwright', main: 'index.js' }));
      fs.writeFileSync(
        path.join(faux, 'index.js'),
        "module.exports = { chromium: { launch: async () => { throw new Error('FAUX-PLAYWRIGHT-CHARGE-DEPUIS-LA-RACINE'); } } };\n"
      );
      const r = lancer(configValide, projet);
      expect(r.status).not.toBe(0);
      expect(r.stderr).toContain('FAUX-PLAYWRIGHT-CHARGE-DEPUIS-LA-RACINE');
      expect(r.stderr).not.toContain('introuvable');
    } finally {
      fs.rmSync(projet, { recursive: true, force: true });
    }
  });
});

// ---------------------------------------------------------------------------
// SKILL-210 — un état de session Playwright, fourni par l'utilisateur
// (specs/skill-210.md, § Tests : T1 à T14). Les libellés « T… » sont locaux à
// ce ticket.
// ---------------------------------------------------------------------------

describe('SKILL-210 — validerConfig : etatSession optionnel', () => {
  // Mutation : exiger etatSession → rouge.
  it('T1. une configuration sans etatSession ne rend aucune erreur', () => {
    expect(validerConfig(base())).toEqual([]);
  });

  // Mutation : accepter un etatSession qui n'est pas une chaîne non vide → rouge.
  for (const [libelle, valeur] of [
    ['une chaîne vide', ''],
    ['une chaîne blanche', '   '],
    ['un nombre', 42],
    ['un objet', { chemin: 'x.json' }],
  ]) {
    it(`T2. rejette etatSession ${libelle} par une erreur qui commence par « etatSession »`, () => {
      const c = base();
      c.etatSession = valeur;
      const erreurs = validerConfig(c);
      expect(erreurs).toHaveLength(1);
      expect(erreurs[0].startsWith('etatSession')).toBe(true);
    });
  }

  it('T1b. une configuration avec un etatSession en chaîne non vide est valide', () => {
    const c = base();
    c.etatSession = 'projet-local.json';
    expect(validerConfig(c)).toEqual([]);
  });
});

describe('SKILL-210 — resoudreEtatSession : le dossier des sessions est imposé', () => {
  const racine = path.parse(process.cwd()).root;
  const base210 = path.join(racine, 'revue-210');
  const sessions = path.join(base210, '.refonte-sessions');
  const fichierConfig = path.join(base210, 'orchestration', 'config.json');

  // Le message de l'erreur levée par `appel` ; un appel qui ne lève pas est un rouge explicite.
  const messageLeve = (appel) => {
    try {
      appel();
    } catch (e) {
      return e.message;
    }
    throw new Error('aucune erreur levée');
  };

  it('T3. sans le champ, rend null', () => {
    expect(resoudreEtatSession({}, fichierConfig, sessions)).toBeNull();
    expect(resoudreEtatSession(base(), fichierConfig, sessions)).toBeNull();
  });

  // Mutation : `path.resolve(config.etatSession)` (répertoire courant) → rouge.
  it('T4. un chemin relatif se résout depuis le dossier du fichier de configuration, pas depuis cwd', () => {
    const cfg = path.join(sessions, 'sous', 'config.json');
    const r = resoudreEtatSession({ etatSession: 'x.json' }, cfg, sessions);
    expect(r).toBe(path.join(sessions, 'sous', 'x.json'));
    expect(r).not.toBe(path.resolve('x.json'));
  });

  // Mutation : résoudre un chemin absolu depuis le dossier de configuration → rouge.
  it('T5. un chemin absolu dans le dossier des sessions est rendu tel quel', () => {
    const f = path.join(sessions, 'projet-local.json');
    expect(resoudreEtatSession({ etatSession: f }, fichierConfig, sessions)).toBe(f);
  });

  // Mutation : retirer la garde du dossier des sessions → rouge (T6, T7, T8, T11).
  for (const [libelle, f] of [
    ['un dossier de sortie', path.join(base210, 'captures', 'etat.json')],
    ['un projet', path.join(racine, 'projet', 'etat.json')],
    ['le dossier de revue', path.join(base210, 'revue', 'etat.json')],
  ]) {
    it(`T6. un chemin dans ${libelle} lève, en nommant le chemin et le dossier des sessions`, () => {
      const message = messageLeve(() => resoudreEtatSession({ etatSession: f }, fichierConfig, sessions));
      expect(message).toContain(f);
      expect(message).toContain(sessions);
    });
  }

  it('T7. un chemin relatif qui tombe dans le dossier des sessions est rendu ; ailleurs, il lève', () => {
    const dedans = resoudreEtatSession({ etatSession: '../.refonte-sessions/p-e.json' }, fichierConfig, sessions);
    expect(dedans).toBe(path.join(sessions, 'p-e.json'));
    expect(() => resoudreEtatSession({ etatSession: '../ailleurs/p-e.json' }, fichierConfig, sessions)).toThrow(
      /ailleurs/
    );
  });

  // Mutation : comparer par préfixe de chaîne sans séparateur → rouge.
  it('T8. un dossier frère dont le nom commence par celui du dossier des sessions n’est pas dedans', () => {
    const f = path.join(`${sessions}-x`, 'etat.json');
    const message = messageLeve(() => resoudreEtatSession({ etatSession: f }, fichierConfig, sessions));
    expect(message).toContain(f);
    expect(message).toContain(sessions);
  });

  it('T8b. le dossier des sessions lui-même n’est pas un fichier d’état', () => {
    expect(() => resoudreEtatSession({ etatSession: sessions }, fichierConfig, sessions)).toThrow();
  });

  // Garde de non-régression : la casse sous win32 est tenue par `path.relative` de Node
  // (constaté : path.win32.relative('C:\\A\\b', 'c:\\a\\B\\x') rend « x »), pas par un code
  // du script — aucune mutation du script ne rougit ce cas.
  it.runIf(process.platform === 'win32')('T9. sous win32, la casse du chemin ne compte pas', () => {
    const dossier = 'C:\\Revue-210\\.refonte-sessions';
    const f = 'c:\\REVUE-210\\.REFONTE-SESSIONS\\etat.json';
    expect(resoudreEtatSession({ etatSession: f }, 'C:\\x\\config.json', dossier)).toBe(path.resolve(f));
  });

  // Mutation : un autre nom de dossier par défaut → rouge.
  it('T9b. sans troisième argument, le dossier par défaut est <home>/.refonte-sessions', () => {
    const defaut = path.join(os.homedir(), '.refonte-sessions');
    const dedans = path.join(defaut, 'projet-local.json');
    expect(resoudreEtatSession({ etatSession: dedans }, fichierConfig)).toBe(dedans);
    const message = messageLeve(() =>
      resoudreEtatSession({ etatSession: path.join(base210, 'etat.json') }, fichierConfig)
    );
    expect(message).toContain(defaut);
  });
});

describe('SKILL-210 — point d’entrée avec etatSession (processus enfant, faux playwright)', () => {
  let tmp;
  let home;
  let sessions;
  let projet;
  let dossierConfigs;
  let marqueur;
  let journal;

  // Le faux module écrit un MARQUEUR dès son évaluation (effet de bord de niveau
  // module) : s'il n'existe pas, Playwright n'a pas été chargé. Il journalise
  // ensuite ses appels, avec leurs options.
  const FAUX = `
const fs = require('node:fs');
fs.writeFileSync(process.env.FAUX_PW_MARQUEUR, 'charge');
const appels = [];
const noter = (type, donnees) => {
  appels.push({ type, ...donnees });
  fs.writeFileSync(process.env.FAUX_PW_JOURNAL, JSON.stringify(appels));
};
const page = () => ({
  goto: async () => {},
  evaluate: async () => ({
    premierElementUtile: process.env.FAUX_PW_SANS_ELEMENT === '1' ? null : 120,
    hauteurTotale: 2000,
  }),
  click: async () => {},
  locator: () => ({ first: () => ({ scrollIntoViewIfNeeded: async () => {} }) }),
  screenshot: async () => {},
  close: async () => {},
  setViewportSize: async (taille) => noter('setViewportSize', { taille }),
});
const navigateur = {
  newContext: async (options) => {
    noter('newContext', { options });
    return { newPage: async () => { noter('newPage', { options: null, via: 'contexte' }); return page(); }, close: async () => {} };
  },
  newPage: async (options) => { noter('newPage', { options, via: 'navigateur' }); return page(); },
  close: async () => {},
};
module.exports = { chromium: { launch: async () => { noter('launch', {}); return navigateur; } } };
`;

  const configAvec = (etat, nomSortie) => {
    const c = base();
    c.sortie = path.join(tmp, nomSortie);
    c.etats = [{ nom: 'haut', actions: [] }]; // une page de mesure + une page de capture par écran
    if (etat !== undefined) c.etatSession = etat;
    const fichier = path.join(dossierConfigs, `${nomSortie}.json`);
    fs.writeFileSync(fichier, JSON.stringify(c));
    return fichier;
  };

  beforeAll(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'refonte-captures-210-'));
    home = path.join(tmp, 'home');
    sessions = path.join(home, '.refonte-sessions');
    projet = path.join(tmp, 'projet');
    dossierConfigs = path.join(tmp, 'configs');
    marqueur = path.join(tmp, 'marqueur.txt');
    journal = path.join(tmp, 'journal.json');
    fs.mkdirSync(sessions, { recursive: true });
    fs.mkdirSync(dossierConfigs, { recursive: true });
    const faux = path.join(projet, 'node_modules', 'playwright');
    fs.mkdirSync(faux, { recursive: true });
    fs.writeFileSync(path.join(faux, 'package.json'), JSON.stringify({ name: 'playwright', main: 'index.js' }));
    fs.writeFileSync(path.join(faux, 'index.js'), FAUX);
    fs.writeFileSync(path.join(sessions, 'present.json'), '{"cookies":[],"origins":[]}');
    fs.writeFileSync(path.join(tmp, 'hors-sessions.json'), '{"cookies":[],"origins":[]}');
  });

  afterAll(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  // HOME et USERPROFILE pointent sur le dossier temporaire : os.homedir() — donc le
  // dossier des sessions — ne touche jamais le vrai home.
  const lancerAvecHome = (fichierConfig, extra = {}) => {
    fs.rmSync(marqueur, { force: true });
    fs.rmSync(journal, { force: true });
    return spawnSync(process.execPath, [SCRIPT, fichierConfig, projet], {
      encoding: 'utf8',
      timeout: 60000,
      env: {
        ...process.env,
        HOME: home,
        USERPROFILE: home,
        FAUX_PW_MARQUEUR: marqueur,
        FAUX_PW_JOURNAL: journal,
        FAUX_PW_SANS_ELEMENT: '0',
        ...extra,
      },
    });
  };
  const appels = () => JSON.parse(fs.readFileSync(journal, 'utf8'));

  // Mutation : contrôler l'existence APRÈS chargerPlaywright → le marqueur existe → rouge.
  it('T10. un etatSession vers un fichier absent : code non nul, chemin nommé, Playwright non chargé', { timeout: 60000 }, () => {
    const absent = path.join(sessions, 'absent.json');
    const r = lancerAvecHome(configAvec(absent, 'sortie-t10'));
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain(absent);
    expect(fs.existsSync(marqueur), 'Playwright a été chargé avant le contrôle').toBe(false);
  });

  // Mutation : remettre « Produis-le toi-même » dans le message → rouge. Le message est lu par
  // l'orchestrateur : D2 réserve la commande à l'utilisateur, le skill dit de s'arrêter.
  it('T10b. le fichier absent : le message n’ordonne pas à l’orchestrateur de produire le fichier', { timeout: 60000 }, () => {
    const absent = path.join(sessions, 'absent-t10b.json');
    const r = lancerAvecHome(configAvec(absent, 'sortie-t10b'));
    expect(r.status).not.toBe(0);
    expect(r.stderr).not.toMatch(/Produis-le/i);
    expect(r.stderr).toMatch(/ne le (cr[ée]e|produis) pas/i);
    expect(r.stderr).toContain('--save-storage');
  });

  // Mutation : retirer la garde du dossier des sessions → le script charge Playwright → rouge.
  it('T11. un etatSession hors du dossier des sessions : code non nul, Playwright non chargé', { timeout: 60000 }, () => {
    const hors = path.join(tmp, 'hors-sessions.json');
    const r = lancerAvecHome(configAvec(hors, 'sortie-t11'));
    expect(r.status).not.toBe(0);
    expect(r.stderr).toContain(hors);
    expect(r.stderr).toContain(sessions);
    expect(fs.existsSync(marqueur), 'Playwright a été chargé malgré la garde').toBe(false);
  });

  // Mutation : passer `storageState` à chaque `newPage` au lieu d'un contexte unique → rouge.
  it('T12. un etatSession valide : un seul contexte, storageState au chemin résolu, setViewportSize par page', { timeout: 60000 }, () => {
    const present = path.join(sessions, 'present.json');
    const r = lancerAvecHome(configAvec(present, 'sortie-t12'));
    expect(r.status, r.stderr).toBe(0);
    const a = appels();
    expect(a.filter((x) => x.type === 'launch')).toHaveLength(1);
    const contextes = a.filter((x) => x.type === 'newContext');
    expect(contextes).toHaveLength(1);
    expect(contextes[0].options).toEqual({ storageState: path.resolve(present) });
    const pages = a.filter((x) => x.type === 'newPage');
    expect(pages.length).toBe(4);
    for (const p of pages) {
      expect(p.via).toBe('contexte');
      expect(p.options).toBeNull();
    }
    expect(a.filter((x) => x.type === 'setViewportSize').map((x) => x.taille)).toEqual([
      { width: 390, height: 844 },
      { width: 390, height: 844 },
      { width: 1920, height: 1080 },
      { width: 1920, height: 1080 },
    ]);
  });

  // Mutation : toujours passer par un contexte → rouge.
  it('T13. sans etatSession : aucun newContext, newPage reçoit son viewport et pas de storageState', { timeout: 60000 }, () => {
    const r = lancerAvecHome(configAvec(undefined, 'sortie-t13'));
    expect(r.status, r.stderr).toBe(0);
    const a = appels();
    expect(a.some((x) => x.type === 'newContext')).toBe(false);
    expect(a.some((x) => x.type === 'setViewportSize')).toBe(false);
    const pages = a.filter((x) => x.type === 'newPage');
    expect(pages.length).toBe(4);
    expect(pages.map((p) => p.options)).toEqual([
      { viewport: { width: 390, height: 844 } },
      { viewport: { width: 390, height: 844 } },
      { viewport: { width: 1920, height: 1080 } },
      { viewport: { width: 1920, height: 1080 } },
    ]);
    for (const p of pages) expect(p.options).not.toHaveProperty('storageState');
  });

  // Mutation : n'avertir que sur la page de mesure, ou omettre la mention de session → rouge.
  it('T14. premier élément utile introuvable : avertissement par page, session expirée avec etatSession, code 0', { timeout: 60000 }, () => {
    const present = path.join(sessions, 'present.json');
    const avec = lancerAvecHome(configAvec(present, 'sortie-t14a'), { FAUX_PW_SANS_ELEMENT: '1' });
    expect(avec.status, avec.stderr).toBe(0);
    const lignes = avec.stderr.split('\n').filter((l) => l.includes('Avertissement'));
    expect(lignes, 'une page de mesure et une page de capture par écran').toHaveLength(4);
    expect(lignes.some((l) => l.includes('mobile') && l.includes('haut'))).toBe(true);
    expect(lignes.some((l) => l.includes('bureau') && l.includes('haut'))).toBe(true);
    for (const l of lignes) expect(l).toContain('session expirée');

    const sans = lancerAvecHome(configAvec(undefined, 'sortie-t14b'), { FAUX_PW_SANS_ELEMENT: '1' });
    expect(sans.status, sans.stderr).toBe(0);
    const lignesSans = sans.stderr.split('\n').filter((l) => l.includes('Avertissement'));
    expect(lignesSans).toHaveLength(4);
    expect(lignesSans.some((l) => l.includes('mobile') && l.includes('haut'))).toBe(true);
    expect(sans.stderr).not.toContain('session expirée');
  });
});
