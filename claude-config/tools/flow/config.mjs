// SKILL-183 — lecture partagée de `.claude/flow.json` (specs/skill-183.md,
// § Portée 1). Pur hormis la lecture de deux fichiers (`.claude/flow.json`,
// `package.json`), sans I/O de CLI : ni sortie, ni code de sortie — l'appelant
// (`tools/flow/deploy.mjs`, `tools/flow/send.mjs`, `tools/flow/verify.mjs`)
// traduit `FlowConfigError` en exit 2.
//
// Forme admise : un objet JSON (BOM UTF-8 de tête toléré) dont les clés connues
// sont :
//   - `deploy` (SKILL-183) — un tableau non vide de noms de scripts npm, chacun
//     conforme à `SCRIPT_NAME_RE` ;
//   - `send` (SKILL-184, specs/skill-184.md § Portée 1) — `true`, et seulement
//     `true` : toute autre valeur est une faute ;
//   - `verify` (SKILL-185, specs/skill-185.md § Portée 1) — même forme et mêmes
//     refus que `deploy` ;
//   - `snapshot` (SKILL-196, specs/skill-196.md § Portée 1) — un objet
//     `{ "copy": [<chemin relatif>, …] }`, `copy` facultatif (`[]` s'il est
//     absent), aucune autre sous-clé. Chaque entrée est une chaîne non vide et
//     relative : refusée si, découpée sur `/` ET `\`, un segment vaut `..`, ou
//     si elle commence par `/`, par `\` (UNC compris) ou par une lettre de
//     lecteur. Elle n'a de sens qu'avec `deploy` : seule, elle est refusée.
//     Elle fait jouer `/deploy` sur un worktree détaché au SHA de départ
//     (`deploy.mjs`, mode snapshot) ;
//   - `verifyCible` (SKILL-278, specs/skill-278.md D1) — une chaîne non vide,
//     conforme à `SCRIPT_NAME_RE`, qui NOMME un script de la liste `verify`
//     (elle est refusée sans `verify`) : la suite de tests. Elle active le mode
//     « suite unique ». La lisent : `verify.mjs`, qui joue cette étape-là
//     ciblée (`--changed <merge-base> --passWithNoTests`) ; `send.mjs`, qui
//     joue la liste `verify` complète une fois, sous verrou, toujours ; et les
//     modes d'emploi de l'implémenteur (`prompts/impl-*.md`, étape 4), qui
//     vérifient sur la même sélection que `verify.mjs`. CONTRAT du script
//     nommé : il accepte `--changed <sha>` et `--passWithNoTests` (ceux de
//     vitest) — rien ne le détecte, la clé est opt-in ;
//   - `aBlanc` (SKILL-286, specs/skill-286.md D3) — un objet
//     `{ "sauter": [<nom de deploy>, …] }`, `sauter` facultatif (`[]` s'il est
//     absent), aucune autre sous-clé ; chaque nom de `sauter` est un nom de la
//     liste `deploy` (elle est refusée sans `deploy`). Les étapes qui ont un
//     effet hors du dépôt (base de production…) et que `/deploy --a-blanc` ne
//     doit JAMAIS lancer. Le mode à blanc EXIGE la clé (même `{ "sauter": []
//     }`) ; le mode normal l'ignore mais la valide comme toute clé — une
//     `aBlanc` invalide fait sortir en 2 `/deploy`, `/send`, `verify.mjs` et le
//     `--check-config`.
// Ensemble de clés FERMÉ : une clé neuve s'ajoute en étendant `KNOWN_KEYS` ici,
// pas ailleurs. Les clés n'engagent chacune que leur appelant : `deploy` engage
// `/deploy` (opt-in : sans elle, `/deploy` garde son propre pipeline) ; `send`
// est EXIGÉE par `/send` depuis SKILL-233 (specs/skill-233.md, D2) — sans elle,
// `send.mjs` refuse (exit 10) et `/sdd-run-ticket`/`/sdd-run-lot` s'arrêtent
// dès leur constat d'entrée `--check-config` ; `verify` engage
// `/sdd-run-ticket`, à DEUX étapes : la 6.6.6 (le constat par `verify.mjs`) et
// la 6.7, où `--reverify` = la liste `verify` et `--verified-sha` = `VERIFIED`,
// quelle que soit la forme des commandes du `CLAUDE.md`. Retirer `verify` rend
// donc le rejeu après rebase dépendant de la forme de ces commandes (scripts
// npm, sinon aucun rejeu — limite déclarée de SKILL-233, D5). Avec
// `verifyCible` (SKILL-278, D4), `verify` engage AUSSI `/send` lancé à la main,
// sans `--reverify` : `send.mjs` y joue cette liste complète sous verrou — une
// retouche de `verify` change alors le coût de tout `/send` du dépôt.

import fs from 'node:fs';
import path from 'node:path';

/** Clés de premier niveau admises dans `flow.json` — ensemble fermé. */
export const KNOWN_KEYS = Object.freeze(['deploy', 'send', 'verify', 'snapshot', 'verifyCible', 'aBlanc']);

/** Sous-clés admises dans `snapshot` — ensemble fermé, comme `KNOWN_KEYS`. */
const SNAPSHOT_KEYS = Object.freeze(['copy']);

/** Sous-clés admises dans `aBlanc` (SKILL-286) — ensemble fermé. */
const A_BLANC_KEYS = Object.freeze(['sauter']);

/**
 * Jeu de caractères d'un nom de script : sous Windows, `npm run <nom>` passe
 * par un shell (cf. `deploy.mjs`) — c'est ce jeu qui borne ce qu'un nom peut y
 * injecter, pas son appartenance à `package.json.scripts`.
 */
export const SCRIPT_NAME_RE = /^[A-Za-z0-9:_.-]+$/;

export class FlowConfigError extends Error {
  constructor(file, fault) {
    super(`${file} : ${fault}`);
    this.name = 'FlowConfigError';
    this.file = file;
  }
}

/**
 * Retire un BOM UTF-8 de tête (U+FEFF), et lui seul. Exporté : `backlog-hook.mjs`
 * lit `backlog.json` par ce même helper — jamais un retrait réécrit en ligne, dont
 * le caractère littéral serait invisible à l'affichage.
 */
export const sansBom = (t) => (t.charCodeAt(0) === 0xfeff ? t.slice(1) : t);

function lireJson(file, label) {
  let texte;
  try {
    texte = fs.readFileSync(file, 'utf8');
  } catch (err) {
    throw new FlowConfigError(label, `illisible (${err.code ?? err.message})`);
  }
  try {
    return JSON.parse(sansBom(texte));
  } catch (err) {
    throw new FlowConfigError(label, `JSON invalide (${err.message})`);
  }
}

/**
 * Objet JSON non nul et non tableau. Exporté (finding 4 de la gate de
 * SKILL-185) : `verify.mjs` en a besoin pour lire les champs de dépendances —
 * jamais une copie redéfinie localement.
 */
export const estObjet = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * `{ present: false }` si `<projectRoot>/.claude/flow.json` n'existe pas ;
 * `{ present: true, deploy: string[] | null, send: true | null, verify:
 * string[] | null, snapshot: { copy: string[] } | null, verifyCible: string |
 * null, aBlanc: { sauter: string[] } | null }` sinon (`null` : clé absente).
 * Lève `FlowConfigError` — message nommant le fichier et la faute — sur toute
 * autre forme.
 */
export function readFlowConfig(projectRoot) {
  const label = path.join('.claude', 'flow.json');
  const file = path.join(projectRoot, label);
  if (!fs.existsSync(file)) return { present: false };

  const data = lireJson(file, label);
  if (!estObjet(data)) {
    const forme = data === null ? 'null' : Array.isArray(data) ? 'un tableau' : `un ${typeof data}`;
    throw new FlowConfigError(label, `un objet JSON est attendu, trouvé ${forme}`);
  }

  const inconnues = Object.keys(data).filter((k) => !KNOWN_KEYS.includes(k));
  if (inconnues.length > 0) {
    throw new FlowConfigError(
      label,
      `clé(s) inconnue(s) : ${inconnues.map((k) => JSON.stringify(k)).join(', ')} — clés admises : ${KNOWN_KEYS.join(', ')}`
    );
  }

  const deploy = lireListe(data, 'deploy', label);
  const snapshot = lireSnapshot(data, label);
  if (snapshot !== null && deploy === null) {
    throw new FlowConfigError(label, '`snapshot` sans `deploy` — le mode snapshot ne règle que la séquence `deploy`');
  }
  const verify = lireListe(data, 'verify', label);
  return {
    present: true,
    deploy,
    send: lireSend(data, label),
    verify,
    snapshot,
    verifyCible: lireVerifyCible(data, verify, label),
    aBlanc: lireABlanc(data, deploy, label),
  };
}

// `aBlanc` (SKILL-286, D3) : `{ sauter: string[] }`, chaque nom pris dans
// `deploy`. Un nom hors `deploy` n'y sauterait rien, en silence — c'est une
// faute de frappe, refusée. Le refus d'un `sauter` qui couvre toute la
// séquence n'est PAS ici : le mode normal l'ignore, seul `/deploy --a-blanc`
// le refuse (`deploy.mjs`).
function lireABlanc(data, deploy, label) {
  if (!Object.hasOwn(data, 'aBlanc')) return null;
  const a = data.aBlanc;
  if (!estObjet(a)) {
    throw new FlowConfigError(label, `\`aBlanc\` doit être un objet { "sauter": [...] } (trouvé ${JSON.stringify(a)})`);
  }
  const intruses = Object.keys(a).filter((k) => !A_BLANC_KEYS.includes(k));
  if (intruses.length > 0) {
    throw new FlowConfigError(
      label,
      `\`aBlanc\` : sous-clé(s) non admise(s) : ${intruses.map((k) => JSON.stringify(k)).join(', ')} — admise : ${A_BLANC_KEYS.join(', ')}`
    );
  }
  if (deploy === null) {
    throw new FlowConfigError(label, '`aBlanc` sans `deploy` — `aBlanc.sauter` nomme des étapes de la séquence `deploy`');
  }
  if (!Object.hasOwn(a, 'sauter')) return { sauter: [] };
  if (!Array.isArray(a.sauter)) {
    throw new FlowConfigError(label, '`aBlanc.sauter` doit être un tableau de noms de la liste `deploy`');
  }
  a.sauter.forEach((nom, i) => {
    if (typeof nom !== 'string' || !deploy.includes(nom)) {
      throw new FlowConfigError(
        label,
        `\`aBlanc.sauter[${i}]\` = ${JSON.stringify(nom)} absent de \`deploy\` (${deploy.join(', ')})`
      );
    }
  });
  return { sauter: [...a.sauter] };
}

// `verifyCible` (SKILL-278, D1) : le nom d'un script de `verify`. Le jeu de
// caractères est contrôlé AVANT l'appartenance : le message nomme la faute
// réelle d'un nom qui n'aurait rien à faire sur une ligne de shell.
function lireVerifyCible(data, verify, label) {
  if (!Object.hasOwn(data, 'verifyCible')) return null;
  const v = data.verifyCible;
  if (typeof v !== 'string' || v.length === 0) {
    throw new FlowConfigError(
      label,
      `\`verifyCible\` doit être le nom non vide d'un script de \`verify\` (trouvé ${JSON.stringify(v)})`
    );
  }
  if (!SCRIPT_NAME_RE.test(v)) {
    throw new FlowConfigError(label, `\`verifyCible\` = ${JSON.stringify(v)} hors du jeu de caractères ${SCRIPT_NAME_RE}`);
  }
  if (verify === null) {
    throw new FlowConfigError(label, '`verifyCible` sans `verify` — elle nomme un script de la liste `verify`');
  }
  if (!verify.includes(v)) {
    throw new FlowConfigError(
      label,
      `\`verifyCible\` = ${JSON.stringify(v)} absente de \`verify\` (${verify.join(', ')})`
    );
  }
  return v;
}

// `snapshot` : `{ copy: string[] }` (SKILL-196). Une entrée de `copy` est un
// chemin RELATIF au checkout : `deploy.mjs` la copie du checkout principal vers
// le snapshot, et un `..` ou un absolu ferait écrire hors du snapshot. Les deux
// séparateurs sont découpés quelle que soit la plateforme : sous Windows, `\`
// est un séparateur, et un `a\..\b` passerait un découpage sur `/` seul.
function lireSnapshot(data, label) {
  if (!Object.hasOwn(data, 'snapshot')) return null;
  const s = data.snapshot;
  if (!estObjet(s)) {
    throw new FlowConfigError(label, `\`snapshot\` doit être un objet { "copy": [...] } (trouvé ${JSON.stringify(s)})`);
  }
  const intruses = Object.keys(s).filter((k) => !SNAPSHOT_KEYS.includes(k));
  if (intruses.length > 0) {
    throw new FlowConfigError(
      label,
      `\`snapshot\` : sous-clé(s) non admise(s) : ${intruses.map((k) => JSON.stringify(k)).join(', ')} — admise : ${SNAPSHOT_KEYS.join(', ')}`
    );
  }
  if (!Object.hasOwn(s, 'copy')) return { copy: [] };
  if (!Array.isArray(s.copy)) {
    throw new FlowConfigError(label, '`snapshot.copy` doit être un tableau de chemins relatifs');
  }
  s.copy.forEach((entree, i) => {
    const ou = `\`snapshot.copy[${i}]\``;
    if (typeof entree !== 'string') throw new FlowConfigError(label, `${ou} n'est pas une chaîne (${JSON.stringify(entree)})`);
    if (entree.length === 0) throw new FlowConfigError(label, `${ou} est vide`);
    if (/^[/\\]/.test(entree) || /^[A-Za-z]:/.test(entree)) {
      throw new FlowConfigError(label, `${ou} = ${JSON.stringify(entree)} est absolu — un chemin relatif au checkout est attendu`);
    }
    if (entree.split(/[/\\]/).includes('..')) {
      throw new FlowConfigError(label, `${ou} = ${JSON.stringify(entree)} contient un segment \`..\``);
    }
  });
  return { copy: [...s.copy] };
}

// Une liste de noms de scripts npm (`deploy`, `verify`) : tableau non vide,
// chaque élément une chaîne non vide conforme à `SCRIPT_NAME_RE`. Une seule
// lecture pour les deux clés : leurs refus ne peuvent pas diverger.
function lireListe(data, cle, label) {
  if (!Object.hasOwn(data, cle)) return null;
  const liste = data[cle];
  if (!Array.isArray(liste)) throw new FlowConfigError(label, `\`${cle}\` doit être un tableau de noms de scripts npm`);
  if (liste.length === 0) throw new FlowConfigError(label, `\`${cle}\` est vide`);
  liste.forEach((nom, i) => {
    if (typeof nom !== 'string') {
      throw new FlowConfigError(label, `\`${cle}[${i}]\` n'est pas une chaîne (${JSON.stringify(nom)})`);
    }
    if (nom.length === 0) throw new FlowConfigError(label, `\`${cle}[${i}]\` est vide`);
    if (!SCRIPT_NAME_RE.test(nom)) {
      throw new FlowConfigError(label, `\`${cle}[${i}]\` = ${JSON.stringify(nom)} hors du jeu de caractères ${SCRIPT_NAME_RE}`);
    }
  });
  return [...liste];
}

// `true` et seulement `true` : ni `false`, ni une valeur « vraie » (`1`,
// `"oui"`) qu'un lecteur prendrait pour un réglage. Depuis SKILL-233, retirer
// la clé ne décline plus rien : `/send` refuse sans elle.
function lireSend(data, label) {
  if (!Object.hasOwn(data, 'send')) return null;
  if (data.send !== true) {
    throw new FlowConfigError(
      label,
      `\`send\` doit valoir true (trouvé ${JSON.stringify(data.send)}) — seule valeur admise : /send l'exige`
    );
  }
  return true;
}

/**
 * `<projectRoot>/package.json`, parsé (BOM de tête toléré). Absent, illisible
 * ou JSON invalide → `FlowConfigError`. Exporté (finding 4 de la gate de
 * SKILL-185) : un appelant qui a besoin du contenu ET du contrôle des scripts
 * lit le fichier UNE fois, ici, et passe les données à `checkScripts`.
 */
export function readPackageJson(projectRoot) {
  return lireJson(path.join(projectRoot, 'package.json'), 'package.json');
}

/**
 * Les noms de `names` absents de `<projectRoot>/package.json` → `scripts`
 * (`[]` si tous y sont). `scripts` absent ou non-objet → tous absents.
 * `package.json` absent ou JSON invalide → `FlowConfigError`. `data` : le
 * `package.json` déjà lu par `readPackageJson` — fourni, il n'est pas relu.
 */
export function checkScripts(names, projectRoot, data = readPackageJson(projectRoot)) {
  const scripts = estObjet(data) && estObjet(data.scripts) ? data.scripts : {};
  return names.filter((n) => !Object.hasOwn(scripts, n));
}
