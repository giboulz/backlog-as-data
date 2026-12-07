#!/usr/bin/env node
// Manifeste de miroir — écrire (`write`) et vérifier (`check`) MIRROR.json.
//
// POURQUOI. Ce dépôt est une extraction. Ses tests publiés prouvent sa cohérence
// INTERNE ; ils ne peuvent rien dire de sa FRAÎCHEUR, parce qu'ils ne voient pas
// les dépôts sources. La dérive ne se constate donc que depuis une machine qui a
// les deux checkouts — et jusqu'ici, à la main. Ce script est cette constatation,
// en une commande.
//
//   node scripts/mirror.mjs check
//   node scripts/mirror.mjs check --claude-config /chemin/.claude --backlog-cli /chemin/backlog-cli
//   node scripts/mirror.mjs write        (régénère MIRROR.json après un rafraîchissement)
//
// `check` sort en 1 dès qu'il trouve une dérive, pour être utilisable en CI locale.
//
// ⚠️ Les empreintes sont prises sur le contenu NORMALISÉ LF. Comparer les octets
// bruts rendrait une dérive fantôme dès qu'un des deux checkouts est sur Windows
// avec autocrlf : c'est la même normalisation que celle qu'appliquent les tests
// de cohérence amont (`readNormalized`, __tests__/helpers/prompt-blocks.js).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const VITRINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MANIFESTE = path.join(VITRINE, 'MIRROR.json');

// Chaque entrée décrit UN dépôt source mirroré sous `mirrorRoot`.
//
// `horsPerimetre` : préfixes amont que la vitrine ne prétend PAS mirorer. Sous
// l'un d'eux, un fichier amont absent du manifeste n'est pas une dérive. Deux
// motifs s'y rangent, et `check` les imprime pour que la frontière soit lue
// plutôt que subie :
//   — jamais extrait, par décision éditoriale (`specs/`, la donnée de backlog) ;
//   — échantillonné (`memory/` ne publie que trois fichiers d'exemple).
// ⛔ Tout le reste est dans le périmètre : un fichier amont non mirroré y EST
// une dérive. C'est ce cas — et pas la dérive de contenu — qui a laissé
// `commands/suivi.md`, `prompts/escalade.md` et `tools/sdd/gate.mjs` hors de la
// vitrine sans que rien ne le signale. Ne grossis cette liste que pour déclarer
// une frontière, jamais pour faire taire un écart gênant.
const SOURCES = [
  {
    name: 'claude-config',
    mirrorRoot: 'claude-config',
    // `~/.claude` n'est pas une convention : c'est le chemin que le harnais
    // charge. D'où un défaut, contrairement à backlog-cli qui vit où on veut.
    defaultPath: path.join(os.homedir(), '.claude'),
    flag: '--claude-config',
    horsPerimetre: [
      ['memory', 'échantillonné : trois fichiers d’exemple, pas la mémoire privée'],
      ['backlog.json', 'donnée de backlog vivante, pas du livrable'],
      ['epics.json', 'donnée de backlog vivante, pas du livrable'],
      ['.gitignore', 'la vitrine a le sien, à sa racine'],
      ['docs/revues', 'dossiers de revue d’écran réels (captures, consignes) — pas du livrable'],
      ['docs/maquettes', 'maquettes nourries des données d’un projet réel — pas du livrable'],
      ['commands/revue-todoist.md', 'skill personnel : nomme l’organisation Todoist privée'],
      ['__tests__/revue-todoist-coherence.test.js', 'le test du skill personnel ci-dessus'],
    ],
  },
  {
    name: 'backlog-cli',
    mirrorRoot: 'backlog-cli',
    defaultPath: path.join(os.homedir(), 'backlog-cli'),
    flag: '--backlog-cli',
    horsPerimetre: [
      ['specs', 'historique de spécification interne — non publié'],
      ['backlog.json', 'donnée de backlog vivante, pas du livrable'],
      ['.claude', 'config de session du dépôt source'],
      ['.gitignore', 'la vitrine a le sien, à sa racine'],
    ],
  },
];

function empreinte(absolu) {
  const brut = fs.readFileSync(absolu);
  const lf = brut.toString('utf8').replace(/\r\n/g, '\n');
  return crypto.createHash('sha256').update(lf, 'utf8').digest('hex').slice(0, 16);
}

// Énumération par `git ls-files` et non par un parcours du disque : ce que le
// dépôt SUIT est la seule définition non arbitraire de « ce qui est publié ».
// Elle écarte `node_modules/` et les artefacts de build sans liste à maintenir,
// et elle inclut `tools/backlog/backlog.mjs`, que claude-config suit bien qu'il
// soit généré.
function fichiersSuivis(racine) {
  const sortie = execFileSync('git', ['ls-files', '-z'], { cwd: racine, maxBuffer: 64 * 1024 * 1024 });
  return sortie.toString('utf8').split('\0').filter(Boolean);
}

function tete(racine) {
  return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: racine }).toString('utf8').trim();
}

function lireArgs(argv) {
  const verbe = argv[2];
  const chemins = {};
  for (let i = 3; i < argv.length; i += 2) {
    const drapeau = argv[i];
    const source = SOURCES.find((s) => s.flag === drapeau);
    if (!source) {
      throw new Error(`drapeau inconnu : ${drapeau} (attendus : ${SOURCES.map((s) => s.flag).join(', ')})`);
    }
    if (i + 1 >= argv.length) throw new Error(`${drapeau} attend un chemin`);
    chemins[source.name] = path.resolve(argv[i + 1]);
  }
  return { verbe, chemins };
}

function resoudre(source, chemins) {
  const p = chemins[source.name] ?? source.defaultPath;
  if (!fs.existsSync(path.join(p, '.git'))) {
    throw new Error(
      `${source.name} : pas de dépôt git en ${p}. Passe ${source.flag} <chemin> pour le situer.`
    );
  }
  return p;
}

function estSousPrefixe(relatif, prefixes) {
  return prefixes.some((p) => relatif === p || relatif.startsWith(`${p}/`));
}

function ecrire(chemins) {
  const manifeste = {
    _: 'Généré par `node scripts/mirror.mjs write`. Ne pas éditer à la main.',
    _empreintes: 'sha256 (16 hex) du contenu normalisé LF.',
    genere: new Date().toISOString().slice(0, 10),
    sources: [],
  };

  for (const source of SOURCES) {
    const racine = resoudre(source, chemins);
    const mirrorAbs = path.join(VITRINE, source.mirrorRoot);
    const amont = new Set(fichiersSuivis(racine));
    const mirroresTous = fichiersSuivis(VITRINE)
      .filter((f) => f.startsWith(`${source.mirrorRoot}/`))
      .map((f) => f.slice(source.mirrorRoot.length + 1));

    const fichiers = {};
    const vitrineSeule = [];
    const prefixesHors = source.horsPerimetre.map(([p]) => p);
    for (const rel of mirroresTous) {
      // Un fichier sous un préfixe hors périmètre (l'échantillon de `memory/`)
      // n'entre pas au manifeste : `check` l'annonce « non contrôlé », et
      // l'échantillon diverge de la source par construction.
      if (estSousPrefixe(rel, prefixesHors)) continue;
      if (amont.has(rel)) fichiers[rel] = empreinte(path.join(mirrorAbs, rel));
      else vitrineSeule.push(rel);
    }

    manifeste.sources.push({
      nom: source.name,
      mirrorRoot: source.mirrorRoot,
      cheminParDefaut: source.defaultPath.replace(os.homedir(), '$HOME'),
      teteALExtraction: tete(racine),
      horsPerimetre: source.horsPerimetre,
      vitrineSeule: vitrineSeule.sort(),
      fichiers: Object.fromEntries(Object.entries(fichiers).sort(([a], [b]) => (a < b ? -1 : 1))),
    });
  }

  fs.writeFileSync(MANIFESTE, `${JSON.stringify(manifeste, null, 2)}\n`, 'utf8');
  const total = manifeste.sources.reduce((s, x) => s + Object.keys(x.fichiers).length, 0);
  console.log(`MIRROR.json écrit — ${total} fichiers mirrorés, ${manifeste.sources.length} sources.`);
}

function verifier(chemins) {
  if (!fs.existsSync(MANIFESTE)) {
    console.error('MIRROR.json absent — lance `node scripts/mirror.mjs write` d’abord.');
    return 1;
  }
  const manifeste = JSON.parse(fs.readFileSync(MANIFESTE, 'utf8'));
  let derives = 0;

  for (const source of SOURCES) {
    const enregistre = manifeste.sources.find((s) => s.nom === source.name);
    if (!enregistre) {
      console.log(`${source.name} : absent du manifeste — régénère-le.`);
      derives += 1;
      continue;
    }
    const racine = resoudre(source, chemins);
    const mirrorAbs = path.join(VITRINE, source.mirrorRoot);
    const amont = fichiersSuivis(racine);
    const amontSet = new Set(amont);

    const lignes = [];
    let identiques = 0;

    for (const [rel, attendu] of Object.entries(enregistre.fichiers)) {
      const amontAbs = path.join(racine, rel);
      const mirrorFichier = path.join(mirrorAbs, rel);
      if (!amontSet.has(rel)) {
        lignes.push(['DISPARU-AMONT', rel, 'le fichier mirroré n’existe plus dans la source']);
        continue;
      }
      if (!fs.existsSync(mirrorFichier)) {
        lignes.push(['MANQUE-VITRINE', rel, 'inscrit au manifeste mais absent du miroir']);
        continue;
      }
      const ici = empreinte(mirrorFichier);
      const la = empreinte(amontAbs);
      if (ici !== attendu) {
        lignes.push(['MIROIR-MODIFIÉ', rel, 'le miroir a changé depuis le manifeste — régénère']);
      } else if (ici !== la) {
        lignes.push(['DÉRIVÉ', rel, 'la source a bougé depuis l’extraction']);
      } else {
        identiques += 1;
      }
    }

    for (const rel of amont) {
      if (enregistre.fichiers[rel] !== undefined) continue;
      if (enregistre.vitrineSeule.includes(rel)) continue;
      if (estSousPrefixe(rel, enregistre.horsPerimetre.map(([p]) => p))) continue;
      lignes.push(['NON-MIRRORÉ', rel, 'suivi en amont, jamais extrait ici']);
    }

    const teteCourante = tete(racine);
    console.log('');
    console.log(`${source.name}  (source : ${racine})`);
    console.log(
      `  extrait de ${enregistre.teteALExtraction.slice(0, 9)} · HEAD actuel ${teteCourante.slice(0, 9)}` +
        (enregistre.teteALExtraction === teteCourante ? '  (identique)' : '')
    );
    if (lignes.length === 0) {
      console.log(`  ✓ ${identiques} fichiers à jour, aucune dérive.`);
    } else {
      for (const [etat, rel, motif] of lignes.sort()) {
        console.log(`  ${etat.padEnd(15)} ${rel}`);
        if (process.env.MIRROR_VERBOSE) console.log(`  ${''.padEnd(15)}   ${motif}`);
      }
      console.log(`  — ${lignes.length} écart(s), ${identiques} à jour.`);
      derives += lignes.length;
    }
    if (enregistre.vitrineSeule.length) {
      console.log(`  vitrine seule, déclarés : ${enregistre.vitrineSeule.join(', ')}`);
    }
    // Imprimé à CHAQUE passage, vert compris : une frontière qu'on ne lit plus
    // redevient un angle mort. C'est ici que se lit ce que ce contrôle ne
    // couvre pas — donc ce que le vert ne prouve pas.
    console.log('  hors périmètre (non contrôlé) :');
    for (const [prefixe, motif] of enregistre.horsPerimetre) {
      console.log(`    ${prefixe.padEnd(14)} ${motif}`);
    }
  }

  console.log('');
  if (derives === 0) {
    console.log('Aucune dérive. Le miroir dit ce que disent les sources.');
    return 0;
  }
  console.log(`${derives} écart(s). Rafraîchis les fichiers, puis \`node scripts/mirror.mjs write\`.`);
  return 1;
}

function principal() {
  let args;
  try {
    args = lireArgs(process.argv);
  } catch (e) {
    console.error(e.message);
    return 2;
  }
  try {
    if (args.verbe === 'write') {
      ecrire(args.chemins);
      return 0;
    }
    if (args.verbe === 'check') return verifier(args.chemins);
  } catch (e) {
    console.error(e.message);
    return 2;
  }
  console.error('Usage : node scripts/mirror.mjs <write|check> [--claude-config <chemin>] [--backlog-cli <chemin>]');
  return 2;
}

process.exit(principal());
