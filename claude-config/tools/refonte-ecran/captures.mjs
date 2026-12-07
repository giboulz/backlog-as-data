// Script de captures de `/refonte-ecran` (SKILL-199, D10).
//
//   node captures.mjs <config.json> <racine du projet>
//
// Produit, dans le dossier de sortie de la configuration, une capture pleine
// page par couple (écran, état) et un `mesures.json` : pour chaque écran, la
// position du premier élément utile (px) et la hauteur totale de la page (px).
// Une `sortie` relative se lit depuis le dossier du fichier de configuration,
// pas depuis le répertoire courant (`resoudreSortie`).
//
// Playwright est résolu depuis le `node_modules` du PROJET (deuxième argument),
// jamais depuis ce dépôt : `claude-config` ne l'installe pas. Il n'est chargé
// qu'APRÈS une validation sans erreur de la configuration.
//
// Site derrière connexion (SKILL-210) : le champ OPTIONNEL `etatSession` est le
// chemin d'un fichier d'état de stockage Playwright (`storageState` : cookies et
// `localStorage`), que l'UTILISATEUR produit lui-même — ce script ne se connecte
// jamais. Il doit se trouver dans le dossier des sessions,
// `<home>/.refonte-sessions` (`resoudreEtatSession`), hors de tout projet et de
// tout dossier lu par un relecteur ; un chemin ailleurs est refusé, quel que soit
// le skill appelant. Un chemin relatif se lit depuis le dossier du fichier de
// configuration, comme `sortie`. Avec ce champ, UN SEUL contexte sert toute la
// passe (`browser.newContext({ storageState })`) : un jeton rafraîchi par le site
// reste dans le contexte au lieu d'être rechargé périmé du fichier à chaque page.
// Fichier absent ou hors du dossier des sessions : sortie en code non nul, AVANT
// le chargement de Playwright.
//
// Sur chaque page ouverte, un premier élément utile introuvable écrit un
// avertissement sur la sortie d'erreur (écran et état nommés ; avec `etatSession`,
// « session expirée ou page de connexion ? »). Le code de sortie ne change pas.
//
// Le module exporte ses parties pures — `validerConfig`, `planCaptures`,
// `resoudreSortie` et `resoudreEtatSession` —, testables sans navigateur ; le
// point d'entrée ne s'exécute que si le fichier est lancé directement.
//
// Format de la configuration (JSON) :
//   {
//     "url": "https://…",              // http(s):// ou file:/// (maquette locale)
//     "ecrans": [{ "nom": "mobile", "largeur": 390, "hauteur": 844 }],
//     "etats": [                       // optionnel : sans état, « haut » seul
//       { "nom": "haut", "actions": [] },
//       { "nom": "feuille", "actions": [{ "clic": "#ouvrir" }, { "defilement": ".bas" }] }
//     ],
//     "premierElementUtile": ".liste li:first-child",
//     "sortie": "./captures",
//     "etatSession": "<home>/.refonte-sessions/projet-local.json"   // optionnel
//   }

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const ACTIONS = ['clic', 'defilement'];
const NOM_VALIDE = /^[A-Za-z0-9_-]+$/;
const ETAT_PAR_DEFAUT = { nom: 'haut', actions: [] };
const USAGE = 'Usage : node captures.mjs <config.json> <racine du projet>';

const estObjet = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const estTexteNonVide = (v) => typeof v === 'string' && v.trim() !== '';
const estEntierPositif = (v) => Number.isInteger(v) && v > 0;

// `new URL()` seul ne suffit pas : il prend « C:\\dossier\\m.html » pour un schéma
// `c:` et le valide, alors que `page.goto` échoue ensuite sur ce protocole. On
// n'admet donc que les trois protocoles que Chromium charge ici.
const PROTOCOLES = ['http:', 'https:', 'file:'];
const ATTENDU_URL = 'http://, https:// ou file:// — un fichier local s\'écrit file:///chemin/maquette.html';

function erreursUrl(url) {
  if (!estTexteNonVide(url)) return ['url : champ requis (adresse de la page à capturer)'];
  let analysee;
  try {
    analysee = new URL(url);
  } catch {
    analysee = null;
  }
  if (analysee === null || !PROTOCOLES.includes(analysee.protocol)) {
    return [`url : « ${url} » n'est pas une adresse valide (attendu : ${ATTENDU_URL})`];
  }
  return [];
}

function erreursEcrans(ecrans) {
  if (!Array.isArray(ecrans) || ecrans.length === 0) {
    return ['ecrans : champ requis (liste non vide d\'écrans de référence)'];
  }
  const erreurs = [];
  const vus = new Set();
  ecrans.forEach((e, i) => {
    const ou = `ecrans[${i}]`;
    if (!estObjet(e)) {
      erreurs.push(`${ou} : un objet { nom, largeur, hauteur } est attendu`);
      return;
    }
    if (!estTexteNonVide(e.nom) || !NOM_VALIDE.test(e.nom)) {
      erreurs.push(`${ou}.nom : lettres, chiffres, « _ » et « - » seulement (il sert de nom de fichier)`);
    } else if (vus.has(e.nom)) {
      erreurs.push(`${ou}.nom : « ${e.nom} » est déjà le nom d'un autre écran`);
    } else {
      vus.add(e.nom);
    }
    if (!estEntierPositif(e.largeur)) erreurs.push(`${ou}.largeur : entier strictement positif attendu`);
    if (!estEntierPositif(e.hauteur)) erreurs.push(`${ou}.hauteur : entier strictement positif attendu`);
  });
  return erreurs;
}

function erreursAction(action, ou) {
  if (!estObjet(action)) return [`${ou} : un objet { clic: <sélecteur> } ou { defilement: <sélecteur> } est attendu`];
  const cles = Object.keys(action);
  if (cles.length !== 1) {
    return [`${ou} : une seule action par entrée (clic ou defilement), ${cles.length} reçues`];
  }
  const [cle] = cles;
  if (!ACTIONS.includes(cle)) {
    return [`${ou} : action inconnue « ${cle} » (attendu : ${ACTIONS.join(', ')})`];
  }
  if (!estTexteNonVide(action[cle])) return [`${ou}.${cle} : un sélecteur non vide est attendu`];
  return [];
}

function erreursEtats(etats) {
  if (etats === undefined) return [];
  if (!Array.isArray(etats)) return ['etats : une liste est attendue'];
  const erreurs = [];
  const vus = new Set();
  etats.forEach((s, i) => {
    const ou = `etats[${i}]`;
    if (!estObjet(s)) {
      erreurs.push(`${ou} : un objet { nom, actions } est attendu`);
      return;
    }
    if (!estTexteNonVide(s.nom) || !NOM_VALIDE.test(s.nom)) {
      erreurs.push(`${ou}.nom : lettres, chiffres, « _ » et « - » seulement (il sert de nom de fichier)`);
    } else if (vus.has(s.nom)) {
      erreurs.push(`${ou}.nom : « ${s.nom} » est déjà le nom d'un autre état`);
    } else {
      vus.add(s.nom);
    }
    if (s.actions === undefined) return;
    if (!Array.isArray(s.actions)) {
      erreurs.push(`${ou}.actions : une liste est attendue`);
      return;
    }
    s.actions.forEach((a, j) => erreurs.push(...erreursAction(a, `${ou}.actions[${j}]`)));
  });
  return erreurs;
}

/**
 * Valide une configuration. Rend la liste des erreurs, vide si elle est valide.
 * Chaque erreur commence par le nom du champ fautif.
 */
export function validerConfig(config) {
  if (!estObjet(config)) return ['configuration : un objet JSON est attendu'];
  return [
    ...erreursUrl(config.url),
    ...erreursEcrans(config.ecrans),
    ...erreursEtats(config.etats),
    ...(estTexteNonVide(config.premierElementUtile)
      ? []
      : ['premierElementUtile : champ requis (sélecteur du premier élément utile de la page)']),
    ...(estTexteNonVide(config.sortie) ? [] : ['sortie : champ requis (dossier des captures)']),
    ...(config.etatSession === undefined || estTexteNonVide(config.etatSession)
      ? []
      : ['etatSession : chaîne non vide attendue (chemin du fichier d\'état de session Playwright)']),
  ];
}

/**
 * Plan des captures : une entrée { ecran, etat, fichier } par couple, écran par
 * écran puis état par état. Les fichiers sont préfixés d'un numéro à deux
 * chiffres, qui les rend uniques et ordonnés. Lève sur une configuration invalide.
 */
export function planCaptures(config) {
  const erreurs = validerConfig(config);
  if (erreurs.length > 0) throw new Error(`configuration invalide :\n- ${erreurs.join('\n- ')}`);
  const etats = config.etats && config.etats.length > 0 ? config.etats : [ETAT_PAR_DEFAUT];
  const plan = [];
  for (const ecran of config.ecrans) {
    for (const etat of etats) {
      const numero = String(plan.length + 1).padStart(2, '0');
      plan.push({ ecran: ecran.nom, etat: etat.nom, fichier: `${numero}-${ecran.nom}-${etat.nom}.jpg` });
    }
  }
  return plan;
}

/**
 * Dossier de sortie absolu. Une sortie relative se lit depuis le dossier du
 * FICHIER de configuration, jamais depuis le répertoire courant du processus :
 * le skill écrit `config.json` dans le dossier d'orchestration (SKILL-201) et
 * lance `node` depuis où il se trouve (souvent la racine du projet) — les
 * captures n'ont pas à y atterrir. Le skill passe une sortie absolue, vers le
 * dossier de revue, que ce script conserve telle quelle.
 */
export function resoudreSortie(config, fichierConfig) {
  return path.resolve(path.dirname(path.resolve(fichierConfig)), config.sortie);
}

/**
 * Chemin absolu du fichier d'état de session de la configuration, ou `null` sans
 * le champ `etatSession`. Un chemin relatif se lit depuis le dossier du FICHIER
 * de configuration (comme `sortie`). Le chemin résolu doit être DANS
 * `dossierSessions` — comparaison sur `path.resolve`, par segments (un dossier
 * frère `.refonte-sessions-x` n'est pas dedans), insensible à la casse sous
 * `win32` — sinon la fonction lève, en nommant le chemin ET le dossier des
 * sessions. Le troisième paramètre n'existe que pour les tests : le point
 * d'entrée ne le passe pas.
 */
export function resoudreEtatSession(
  config,
  fichierConfig,
  dossierSessions = path.join(os.homedir(), '.refonte-sessions')
) {
  if (config.etatSession === undefined) return null;
  const chemin = path.resolve(path.dirname(path.resolve(fichierConfig)), config.etatSession);
  const dossier = path.resolve(dossierSessions);
  // `path.relative` tient lui-même la casse : insensible sous win32, sensible ailleurs.
  const relatif = path.relative(dossier, chemin);
  const dedans =
    relatif !== '' && relatif !== '..' && !relatif.startsWith(`..${path.sep}`) && !path.isAbsolute(relatif);
  if (!dedans) {
    throw new Error(
      `etatSession : « ${chemin} » n'est pas dans le dossier des sessions (${dossier}). ` +
        `Le fichier d'état doit y vivre, hors de tout projet et de tout dossier lu par un relecteur.`
    );
  }
  return chemin;
}

// --- Point d'entrée : tout ce qui suit n'est atteint que si le fichier est lancé ---

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

function chargerPlaywright(racine) {
  try {
    return createRequire(path.join(racine, 'package.json'))('playwright');
  } catch (e) {
    throw new Error(
      `Playwright introuvable depuis ${racine} (${e.code ?? e.message}). ` +
        `Installe-le dans le projet : ce script ne l'apporte pas.`
    );
  }
}

// `hote` est le navigateur (Chromium vierge, une page par ouverture) ou, avec
// `etatSession`, le contexte UNIQUE de la passe : sa page prend la taille de l'écran
// par `setViewportSize`, le contexte ne la portant pas.
async function ouvrir(hote, config, ecran, avecSession) {
  let page;
  if (avecSession) {
    page = await hote.newPage();
    await page.setViewportSize({ width: ecran.largeur, height: ecran.hauteur });
  } else {
    page = await hote.newPage({ viewport: { width: ecran.largeur, height: ecran.hauteur } });
  }
  await page.goto(config.url, { waitUntil: 'load' });
  await attendre(800);
  return page;
}

async function jouer(page, actions) {
  for (const action of actions ?? []) {
    if ('clic' in action) await page.click(action.clic);
    else await page.locator(action.defilement).first().scrollIntoViewIfNeeded();
    await attendre(300);
  }
}

async function mesurer(page, selecteur) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    const doc = document.documentElement;
    return {
      premierElementUtile: el ? Math.round(el.getBoundingClientRect().top + window.scrollY) : null,
      hauteurTotale: Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0),
    };
  }, selecteur);
}

// Avertissement de D6 : le premier élément utile est introuvable sur la page qu'on
// vient d'ouvrir. Il nomme l'écran et l'état ; avec un état de session, il ajoute
// la cause la plus probable. Il n'arrête rien : le code de sortie ne change pas.
function avertirSiIntrouvable(mesure, config, ecran, etat, avecSession) {
  if (mesure.premierElementUtile !== null) return;
  process.stderr.write(
    `Avertissement : premier élément utile « ${config.premierElementUtile} » introuvable ` +
      `(écran ${ecran.nom}, état ${etat})${avecSession ? ' — session expirée ou page de connexion ?' : ''}\n`
  );
}

async function principal(args) {
  if (args.length !== 2) {
    process.stderr.write(
      `${USAGE}\n${args.length < 2 ? 'Argument manquant.' : `Argument superflu : ${args.slice(2).join(' ')}`}\n`
    );
    return 1;
  }
  const [fichierConfig, racine] = args;
  let config;
  try {
    config = JSON.parse(fs.readFileSync(fichierConfig, 'utf8'));
  } catch (e) {
    process.stderr.write(`Configuration illisible (${fichierConfig}) : ${e.message}\n`);
    return 1;
  }
  const erreurs = validerConfig(config);
  if (erreurs.length > 0) {
    process.stderr.write(`Configuration invalide (${fichierConfig}) :\n- ${erreurs.join('\n- ')}\n`);
    return 1;
  }
  // L'état de session se résout et se contrôle AVANT le chargement de Playwright :
  // un fichier refusé ou absent ne doit pas coûter un lancement de navigateur.
  let etatSession;
  try {
    etatSession = resoudreEtatSession(config, fichierConfig);
  } catch (e) {
    process.stderr.write(`${e.message}\n`);
    return 1;
  }
  if (etatSession !== null && !fs.existsSync(etatSession)) {
    process.stderr.write(
      `etatSession : fichier introuvable (${etatSession}). ` +
        `Ne le crée pas : c'est l'utilisateur qui le produit, en se connectant à la main. ` +
        `Dis-lui la commande et arrête-toi : npx playwright codegen --save-storage=${etatSession} <adresse>, ` +
        `à lancer par lui depuis la racine du projet.\n`
    );
    return 1;
  }
  let playwright;
  try {
    playwright = chargerPlaywright(path.resolve(racine));
  } catch (e) {
    process.stderr.write(`${e.message}\n`);
    return 1;
  }
  const plan = planCaptures(config);
  const etats = config.etats && config.etats.length > 0 ? config.etats : [ETAT_PAR_DEFAUT];
  const sortie = resoudreSortie(config, fichierConfig);
  fs.mkdirSync(sortie, { recursive: true });
  const browser = await playwright.chromium.launch();
  // Avec un état de session : UN contexte pour toute la passe (le jeton rafraîchi
  // par le site y reste) ; sinon, le navigateur vierge ouvre une page par ouverture.
  const contexte = etatSession !== null ? await browser.newContext({ storageState: etatSession }) : null;
  const hote = contexte ?? browser;
  const mesures = [];
  try {
    for (const ecran of config.ecrans) {
      const page = await ouvrir(hote, config, ecran, contexte !== null);
      const mesure = await mesurer(page, config.premierElementUtile);
      avertirSiIntrouvable(mesure, config, ecran, 'mesure', contexte !== null);
      mesures.push({ ecran: ecran.nom, largeur: ecran.largeur, hauteur: ecran.hauteur, ...mesure });
      await page.close();
      for (const etat of etats) {
        const entree = plan.find((p) => p.ecran === ecran.nom && p.etat === etat.nom);
        const p = await ouvrir(hote, config, ecran, contexte !== null);
        avertirSiIntrouvable(await mesurer(p, config.premierElementUtile), config, ecran, etat.nom, contexte !== null);
        await jouer(p, etat.actions);
        await p.screenshot({ path: path.join(sortie, entree.fichier), fullPage: true, type: 'jpeg', quality: 85 });
        await p.close();
      }
    }
  } finally {
    if (contexte !== null) await contexte.close();
    await browser.close();
  }
  fs.writeFileSync(path.join(sortie, 'mesures.json'), `${JSON.stringify(mesures, null, 2)}\n`);
  process.stdout.write(`${plan.length} captures dans ${sortie}\n${plan.map((p) => p.fichier).join('\n')}\n`);
  return 0;
}

const lanceDirectement =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (lanceDirectement) {
  principal(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (e) => {
      process.stderr.write(`${e.stack ?? e}\n`);
      process.exitCode = 1;
    }
  );
}
