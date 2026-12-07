// Cohérence de `/axes-site` — SKILL-204 (specs/skill-204.md, § Tests, cas 12 à
// 21 : le mode `--relire`) et SKILL-205 (specs/skill-205.md, § Tests, cas 23 à
// 36 : le mode par défaut, les fondations ; cas 37 à 39 : reprise de relecture
// du ticket, hors liste de la spec).
//
// Nommé d'après son SUJET : le skill global `/axes-site`
// (`commands/axes-site.md`). C'est de la PROSE gardée par des locutions :
// chaque test documente en commentaire la mutation qui le fait rougir, comme
// les autres gardes du dépôt.
//
// ⛔ Les locutions sont cherchées sur le texte APLATI (`platir`) : la prose du
// dépôt est enroulée à la main, et un point d'enroulement ne doit pas faire
// rougir une assertion de contenu. Les assertions de STRUCTURE (lignes d'un
// tableau, titre de section) lisent le texte brut.

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readNormalized, platir, extractSection, bashBlockContaining } from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const SKILL = 'commands/axes-site.md';
const SCRIPT = 'tools/axes-site/regles.mjs';

const skillBrut = () => readNormalized(REPO_ROOT, SKILL);
const skill = () => platir(skillBrut());

// Une section `## ` introuvable est un rouge EXPLICITE, jamais une chaîne vide
// qui passerait tous les `includes`.
function section(headingRe) {
  const s = extractSection(skillBrut(), headingRe);
  expect(s, `${SKILL} : section ${headingRe} introuvable.`).not.toBeNull();
  return platir(s);
}

// Les lignes `| ... |` d'un tableau Markdown, cellules rognées.
function lignesDeTableau(raw) {
  return raw
    .split('\n')
    .filter((l) => /^\s*\|/.test(l))
    .map((l) =>
      l
        .trim()
        .replace(/^\||\|$/g, '')
        .split('|')
        .map((c) => c.trim())
    );
}

describe('SKILL-204 — le skill existe et porte le tableau des phases (D4)', () => {
  // Mutation : retirer la ligne de la phase 3 du tableau → rouge. Elle est la
  // seule qui écrit : la perdre en silence ferait un skill qui propose sans
  // jamais appliquer.
  it('12. le tableau des phases de --relire a une ligne par phase 0 à 3, avec une colonne d’arrêt ; la phase 0 a un arrêt', () => {
    expect(fs.existsSync(path.join(REPO_ROOT, SKILL)), `${SKILL} est absent.`).toBe(true);
    const lignes = lignesDeTableau(skillBrut());
    const entete = lignes.find((c) => c[0].toLowerCase() === 'phase');
    expect(entete, 'tableau des phases : ligne d’en-tête « Phase » introuvable').toBeDefined();
    const iArret = entete.findIndex((c) => c.toLowerCase() === 'arrêt');
    expect(iArret, 'tableau des phases : colonne « Arrêt » introuvable').toBeGreaterThan(0);
    for (const phase of ['0', '1', '2', '3']) {
      const ligne = lignes.find((c) => c[0].startsWith(`${phase}.`) || c[0] === phase);
      expect(ligne, `tableau des phases : la ligne de la phase ${phase} manque`).toBeDefined();
      expect(
        (ligne[iArret] ?? '').length,
        `tableau des phases : la phase ${phase} n’a pas de cellule d’arrêt`
      ).toBeGreaterThan(0);
    }
    // La phase 0 s'arrête : l'utilisateur valide les dossiers et les niveaux.
    const phase0 = lignes.find((c) => c[0].startsWith('0'));
    const arret0 = platir(phase0[iArret]);
    expect(arret0).toContain('valide');
    expect(arret0).toContain('dossiers');
    expect(arret0).toContain('niveaux');
    // La phase 1 n'en a pas : un tiret, pas une cellule vide.
    const phase1 = lignes.find((c) => c[0].startsWith('1'));
    expect(phase1[iArret]).toBe('—');
  });

  // Mutation : retirer la phrase → rouge.
  it('le skill ne passe jamais seul au-delà d’un arrêt du tableau', () => {
    expect(skill()).toContain('ne passe jamais seul au-delà d’un arrêt');
  });

  // Mutation : retirer la phrase → rouge. Le niveau n'est pas une donnée du
  // fichier (D4) : un skill qui le déduirait en silence fausserait les
  // mouvements « monter » et « descendre ».
  it('le niveau d’une règle est proposé par le skill, validé à la phase 0, jamais calculé par le script', () => {
    const t = skill();
    expect(t).toContain('n’est pas une donnée du fichier');
    expect(t).toContain('le script ne le calcule pas');
  });
});

describe('SKILL-204 / SKILL-219 — les sept mouvements (D4)', () => {
  const MOUVEMENTS = ['monter', 'descendre', 'scinder', 'fusionner', 'citer', 'retirer', 'enrichir'];

  // Mutation : retirer la ligne « citer » ou « enrichir » du tableau, ou vider
  // la cellule du signal de « retirer » → rouge.
  it('13. les sept mouvements sont nommés, chacun avec son signal', () => {
    const lignes = lignesDeTableau(skillBrut());
    const entete = lignes.find((c) => c[0].toLowerCase() === 'mouvement');
    expect(entete, 'tableau des mouvements : ligne d’en-tête « Mouvement » introuvable').toBeDefined();
    const iSignal = entete.findIndex((c) => c.toLowerCase().startsWith('signal'));
    expect(iSignal, 'tableau des mouvements : colonne « Signal » introuvable').toBeGreaterThan(0);
    for (const m of MOUVEMENTS) {
      const ligne = lignes.find((c) => c[0] === m);
      expect(ligne, `tableau des mouvements : la ligne « ${m} » manque`).toBeDefined();
      expect((ligne[iSignal] ?? '').length, `le mouvement « ${m} » n’a pas de signal`).toBeGreaterThan(10);
    }
  });

  // Mutation : retirer « un mouvement par message » → rouge.
  it('un mouvement par message, avec ses preuves ; l’utilisateur tranche', () => {
    const t = skill();
    expect(t).toContain('un mouvement par message');
    expect(t).toContain('preuves');
  });
});

describe('SKILL-204 — numéros figés, pierres tombales, renvois, citations (D2)', () => {
  // Mutation : retirer « garde son numéro » → rouge.
  it('14. un principe qui bouge garde son numéro, et un numéro n’est jamais réutilisé', () => {
    const t = skill();
    expect(t).toContain('garde son numéro');
    expect(t).toContain('n’est jamais réutilisé');
  });

  // Mutation (une par forme) : altérer le format de la pierre tombale de la
  // fusion, de celle du retrait, du renvoi ou de la citation → rouge.
  it('14. la fusion et le retrait laissent une pierre tombale, au format de D2 ; la citation a son format', () => {
    const t = skill();
    expect(t).toContain('`**P<n> → fusionné dans P<m>** (AAAA-MM-JJ)`');
    expect(t).toContain('`**P<n> → retiré** (AAAA-MM-JJ, raison)`');
    expect(t).toContain('`P<n> (déplacé dans <fichier>, AAAA-MM-JJ)`');
    expect(t).toContain('`P<n> (vit dans <fichier>)`');
  });

  // Mutation : remplacer `**P<n> — ` par une autre forme de définition → rouge.
  it('14. une définition est un élément de liste qui commence par `**P<n> — `', () => {
    expect(skill()).toContain('`**P<n> — `');
  });

  // Mutation : déplacer la phrase hors de § Mouvements → rouge n'est pas visé ;
  // la retirer l'est. Une pierre tombale se pose par le mouvement, pas à la main.
  it('la fusion et le retrait posent la pierre tombale à la place du principe', () => {
    const t = section(/^## Les mouvements\b/);
    expect(t).toContain('pierre tombale');
  });
});

describe('SKILL-204 — le critère de la règle du site (D4 bis)', () => {
  // Mutation : renommer le titre → rouge. SKILL-205 et SKILL-206 citent cette
  // section par ce chemin et ce titre : un titre qui bouge casse leurs renvois.
  it('15. la section `## Critère de la règle du site` existe et porte « tous les écrans, sans dérogation »', () => {
    expect(skillBrut()).toMatch(/^## Critère de la règle du site$/m);
    const s = section(/^## Critère de la règle du site$/);
    expect(s).toContain('tous les écrans, sans dérogation');
  });

  // Mutation : retirer la raison (l'injection à chaque fichier d'interface) → rouge.
  it('15. la section dit pourquoi : la règle du site est injectée dès qu’on touche un fichier d’interface', () => {
    const s = section(/^## Critère de la règle du site$/);
    expect(s).toContain('injectée');
    expect(s).toContain('chaque ligne');
  });
});

describe('SKILL-204 — le relecteur vierge (D4, phase 1)', () => {
  // Mutation : retirer `os.tmpdir()` du bloc, ou la mention « hors de tout
  // dépôt » → rouge. Une copie dans le dépôt s'injecterait chez le relecteur
  // par les `paths:` des règles — il cesserait d'être vierge.
  it('16. le relecteur vierge travaille sous os.tmpdir() sur une copie des seules règles', () => {
    const bloc = bashBlockContaining(skillBrut(), "'regles-'");
    expect(bloc, `${SKILL} : aucun bloc bash ne résout un dossier sous os.tmpdir()`).not.toBeNull();
    expect(bloc).toContain('tmpdir()');
    const t = skill();
    expect(t).toContain('hors de tout dépôt');
    expect(t).toContain('copie des seules règles');
  });

  // Le dossier ne porte que la date : une seconde relecture le même jour y
  // retrouverait le `retour.md` de la première. Mutation : retirer l'ordre de
  // vider le dossier avant la copie → rouge.
  it('16. le dossier de lecture est vidé avant la copie, pour ne pas hériter d’une passe antérieure', () => {
    const t = skill();
    expect(t).toContain('Vide-le avant la copie');
    expect(t).toContain('retour.md');
  });

  // Mutation : retirer « rien de la conversation » → rouge.
  it('16. le relecteur ne reçoit rien de la conversation', () => {
    expect(skill()).toContain('rien de la conversation');
  });
});

describe('SKILL-204 — le skill n’ouvre pas de ticket et ne commite pas (D4 bis)', () => {
  // Mutation (une par clause) : retirer « n’ouvre aucun ticket » ; retirer
  // « ne commite pas » → rouge.
  it('17. le skill n’ouvre aucun ticket et ne commite pas', () => {
    const t = skill();
    expect(t).toContain('n’ouvre aucun ticket');
    expect(t).toContain('ne commite pas');
  });

  // Mutation : retirer le chemin du registre → rouge.
  it('17. le registre des mouvements s’écrit dans le dossier des revues du projet', () => {
    const t = skill();
    expect(t).toContain('<dossier des revues>/regles-<AAAA-MM-JJ>/mouvements.md');
    expect(t).toContain('✅ acté');
    expect(t).toContain('❌ refusé');
  });

  // Le chemin ne porte que la date : une seconde relecture le même jour
  // effacerait les refus de la première. Mutation : retirer l'ordre de compléter
  // le registre existant → rouge.
  it('17. un registre du jour déjà présent est complété, jamais écrasé', () => {
    const t = skill();
    expect(t).toContain('complète-le à la suite');
    expect(t).toContain('au lieu de');
  });
});

// Le test 18 de SKILL-204 (« sans --relire, arrêt, mode pas livré ») est
// INVALIDÉ par SKILL-205 (specs/skill-205.md, § Portée 5) : il est remplacé par
// le test 23 ci-dessous, qui garde le contraire.

describe('SKILL-204 — chemins du script (D3)', () => {
  // Mutation : renommer le script → rouge.
  it('19. chaque chemin tools/ cité par le skill existe, et le script de règles est cité', () => {
    const cites = new Set(
      [...skillBrut().matchAll(/\b((?:steps|tools)\/[A-Za-z0-9_./-]+\.(?:md|mjs|json|js))/g)].map((m) => m[1])
    );
    expect(cites.has(SCRIPT), `${SKILL} ne cite pas ${SCRIPT}`).toBe(true);
    for (const c of cites) {
      expect(fs.existsSync(path.join(REPO_ROOT, c)), `${SKILL} cite ${c}, absent du dépôt`).toBe(true);
    }
  });

  // Mutation : remplacer `homedir()` par un `~/` littéral dans le bloc → rouge.
  it('19. le chemin du script se résout par homedir(), jamais par un ~/ littéral', () => {
    const bloc = bashBlockContaining(skillBrut(), "'regles.mjs'");
    expect(bloc, `${SKILL} : aucun bloc bash ne résout le chemin du script`).not.toBeNull();
    expect(bloc).toContain('homedir()');
    expect(bloc).toContain("'axes-site'");
    expect(skillBrut()).not.toMatch(/~\/\.claude/);
  });

  // Mutation : retirer un verbe → rouge.
  it('19. les trois verbes du script sont cités', () => {
    const t = skill();
    for (const v of ['inventaire', 'prochain', 'verifier']) {
      expect(t, `verbe « ${v} » absent`).toContain(`\`${v}\``);
    }
  });
});

describe('SKILL-204 — la course qui reste est écrite (D3 quater)', () => {
  // Mutation : retirer la section ou l'une des trois phrases → rouge.
  it('20. deux refontes qui appellent prochain à quelques secondes d’écart prennent le même numéro ; la phase 0 le signale', () => {
    const s = section(/^## La course qui reste\b/);
    expect(s).toContain('quelques secondes');
    expect(s).toContain('même numéro');
    expect(s).toContain('ne rattrape');
    expect(s).toContain('phase 0');
  });
});

describe('SKILL-204 — le skill est générique (D1)', () => {
  const NOMS_PROPRES = ['D:/', 'Beorn', 'deck-review'];
  const NOMS_DE_PROJET = ['whereismycard', 'Fetch', 'Moxfield', 'Archidekt', 'analyse-deck', 'deck-page', 'goldfish'];

  // Mutation : écrire `D:/whereismycard/.claude/rules` dans une consigne → rouge.
  it('21. ni D:/, ni nom de projet hors d’une ligne marquée comme exemple', () => {
    const brut = skillBrut();
    for (const nom of NOMS_PROPRES) {
      expect(brut.includes(nom), `${SKILL} contient « ${nom} »`).toBe(false);
    }
    const horsExemple = brut
      .split('\n')
      .filter((l) => NOMS_DE_PROJET.some((n) => l.includes(n)) && !/exemple/i.test(l));
    expect(horsExemple, `${SKILL} nomme un projet hors d’un exemple`).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// SKILL-205 — le mode par défaut : les fondations (specs/skill-205.md, cas 23 à 36)
// ---------------------------------------------------------------------------

const GABARITS = 'steps/axes-site-gabarits.md';
const GABARITS_REFONTE = 'steps/refonte-ecran-gabarits.md';
const CAPTURES = 'tools/refonte-ecran/captures.mjs';

const gabaritsBrut = () => readNormalized(REPO_ROOT, GABARITS);
const gabaritsRefonteBrut = () => readNormalized(REPO_ROOT, GABARITS_REFONTE);

// SKILL-242 : la barrière et le lancement des relecteurs, l'accès au site et les écrans
// de référence vivent dans le socle commun aux deux skills de revue d'écran. Les
// assertions qui gardaient ces clauses dans la commande les gardent dans leur nouveau
// domicile, section par section (`communSection`).
const COMMUN = 'steps/revue-commun.md';
const communBrut = () => readNormalized(REPO_ROOT, COMMUN);
function communSection(titre) {
  const re = new RegExp(`^## ${titre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`);
  const s = extractSection(communBrut(), re);
  expect(s, `${COMMUN} : section « ## ${titre} » introuvable.`).not.toBeNull();
  return platir(s);
}

// Le mode par défaut vit dans les sections `## Fondations — …` du skill. Une
// section absente est un rouge EXPLICITE (même convention que `section`).
function fondation(headingRe) {
  return section(headingRe);
}

// Le texte brut de TOUTES les sections `## Fondations — …`, pour les
// assertions qui portent sur le mode entier (absence d'une recopie, présence
// d'une règle stricte).
function fondationsEntieres() {
  const lignes = skillBrut().split('\n');
  const out = [];
  let dedans = false;
  for (const l of lignes) {
    if (/^## /.test(l)) dedans = /^## Fondations — /.test(l);
    if (dedans) out.push(l);
  }
  expect(out.length, `${SKILL} : aucune section « ## Fondations — … »`).toBeGreaterThan(0);
  return out.join('\n');
}

describe('SKILL-205 — /axes-site sans drapeau lance les fondations (D1)', () => {
  // Mutation : réécrire la ligne « pas encore livré » dans § Arguments, ou
  // retirer « lance les fondations » → rouge.
  it('23. /axes-site sans drapeau lance les fondations : la ligne « pas encore livré » n’existe plus', () => {
    const s = section(/^## Arguments\b/);
    expect(s).toContain('lance les fondations');
    expect(skill()).not.toContain('pas encore livré');
    expect(s).toContain('✗ Usage : /axes-site [--relire]');
    expect(s).toContain('sans rien créer');
  });

  // Mutation : retirer « dans le projet courant » → rouge. Un projet à la fois.
  it('23. un projet à la fois, dans le projet courant', () => {
    expect(fondation(/^## Fondations — mode par défaut\b/)).toContain('dans le projet courant');
  });
});

describe('SKILL-205 — la question d’entrée (D2)', () => {
  // Mutation (une par puce) : retirer l'adresse de base, les tailles d'écran,
  // les références du domaine, un des deux dossiers ou le niveau de chaque
  // règle → rouge.
  it('24. la question d’entrée nomme l’adresse de base, les tailles d’écran, les références, les deux dossiers et le niveau de chaque règle', () => {
    const s = fondation(/^## Fondations — question d’entrée\b/);
    for (const m of [
      'adresse de base',
      'tailles d’écran',
      'références du domaine',
      'dossier des règles',
      'dossier des revues',
      'niveau de chaque règle',
    ]) {
      expect(s, `question d’entrée : « ${m} » manque`).toContain(m);
    }
    expect(s).toContain('en un bloc');
  });

  // Mutation : recopier les quatre régimes au lieu de renvoyer, ou retirer le
  // renvoi → rouge.
  //
  // SKILL-242 : les régimes ont déménagé dans le socle commun ; le renvoi vise désormais
  // `steps/revue-commun.md`, § Les écrans de référence (et plus `/refonte-ecran`).
  it('24. les tailles d’écran renvoient à `steps/revue-commun.md`, § Les écrans de référence, sans recopier ses régimes', () => {
    const s = fondation(/^## Fondations — question d’entrée\b/);
    expect(s).toContain('`steps/revue-commun.md`, § Les écrans de référence');
    expect(s).toContain('sans le recopier');
    expect(s, 'les régimes du socle commun sont recopiés').not.toContain('Préséance sur une revue précédente');
  });

  // Mutation : retirer la distinction page / taille d'écran → rouge.
  it('24. « page » et « taille d’écran » ne se confondent pas', () => {
    const s = fondation(/^## Fondations — question d’entrée\b/);
    expect(s).toContain('un écran du site (une adresse)');
    expect(s).toContain('une largeur et une hauteur');
  });

  // Mutation : retirer l'attente de la réponse → rouge.
  it('24. la question attend sa réponse avant la phase 0', () => {
    const s = fondation(/^## Fondations — question d’entrée\b/);
    expect(s).toContain('attends la réponse');
    expect(s).toContain('Seule la réponse lance la phase 0');
  });
});

describe('SKILL-205 — les phases (D4)', () => {
  const PHASES = ['0', '1', '2', '3', '4', '5'];
  const ARRETS = {
    0: ['valide', 'échantillon', 'familles pressenties'],
    1: ['lit la synthèse'],
    2: ['axe par axe'],
    3: ['famille par famille'],
    4: ['accepte'],
    5: ['valide'],
  };

  // Mutation : retirer une ligne du tableau, ou vider une cellule d'arrêt → rouge.
  it('25. le tableau des phases a une ligne par phase 0 à 5, avec une colonne d’arrêt', () => {
    const brut = extractSection(skillBrut(), /^## Fondations — les phases\b/);
    expect(brut, `${SKILL} : section « Fondations — les phases » introuvable`).not.toBeNull();
    const lignes = lignesDeTableau(brut);
    const entete = lignes.find((c) => c[0].toLowerCase() === 'phase');
    expect(entete, 'tableau des phases : ligne d’en-tête « Phase » introuvable').toBeDefined();
    const iArret = entete.findIndex((c) => c.toLowerCase() === 'arrêt');
    expect(iArret, 'tableau des phases : colonne « Arrêt » introuvable').toBeGreaterThan(0);
    for (const phase of PHASES) {
      const ligne = lignes.find((c) => c[0].startsWith(`${phase}.`));
      expect(ligne, `tableau des phases : la ligne de la phase ${phase} manque`).toBeDefined();
      const arret = platir(ligne[iArret] ?? '');
      expect(arret.length, `la phase ${phase} n’a pas de cellule d’arrêt`).toBeGreaterThan(1);
      for (const mot of ARRETS[phase]) {
        expect(arret, `phase ${phase} : l’arrêt ne dit pas « ${mot} »`).toContain(mot);
      }
    }
  });

  // Mutation : retirer la règle des arrêts de la section → rouge.
  it('25. le skill ne passe jamais seul au-delà d’un arrêt du tableau', () => {
    const s = fondation(/^## Fondations — les phases\b/);
    expect(s).toContain('ne passe jamais seul au-delà d’un arrêt du tableau');
  });

  // Mutation : retirer l'une des six sections de phase → rouge.
  it('25. chaque phase a sa section', () => {
    for (const p of PHASES) {
      expect(skillBrut(), `section « Fondations — phase ${p} » manque`).toMatch(
        new RegExp(`^## Fondations — phase ${p}\\b`, 'm')
      );
    }
  });
});

describe('SKILL-205 — les deux régimes (D3)', () => {
  // Mutation : retirer le régime « aucune règle » ou le régime « complète » → rouge.
  it('26. les deux régimes sont écrits', () => {
    const s = fondation(/^## Fondations — les régimes\b/);
    expect(s).toContain('Aucune règle d’interface');
    expect(s).toContain('pose les axes');
    expect(s).toContain('complète');
    expect(s).toContain('ne réécrit rien');
  });

  // Mutation : restreindre « complète » à la règle du site → rouge.
  it('26. le régime « complète » vaut dès qu’une règle existe, quel que soit son niveau', () => {
    const s = fondation(/^## Fondations — les régimes\b/);
    expect(s).toContain('Au moins une règle existe, quel que soit son niveau');
  });

  // Mutation : retirer le renvoi du conflit à --relire, ou le trancher ici → rouge.
  it('26. un conflit avec un principe existant est renvoyé à `--relire`, sans être tranché', () => {
    const s = fondation(/^## Fondations — les régimes\b/);
    expect(s).toContain('`/axes-site --relire`');
    expect(s).toContain('sans être tranché');
  });

  // Mutation : retirer le format de citation → rouge.
  it('26. un axe qui recoupe un principe existant le cite au format de citation de SKILL-204', () => {
    const s = fondation(/^## Fondations — les régimes\b/);
    expect(s).toContain('`P<n> (vit dans <fichier>)`');
  });

  // Mutation : dire que le script calcule le régime → rouge.
  it('26. le régime se lit dans les niveaux validés à la question d’entrée, pas dans le script', () => {
    const s = fondation(/^## Fondations — les régimes\b/);
    expect(s).toContain('niveaux validés à la question d’entrée');
    expect(s).toContain('le script ne calcule pas les niveaux');
  });
});

describe('SKILL-205 — un axe doit mordre (D5)', () => {
  // Mutation (une par clause) : retirer l'énoncé, ce qu'il interdit, ou la capture → rouge.
  it('27. un axe porte son énoncé, ce qu’il interdit et une capture où il est violé ; sans capture, il n’est pas proposé', () => {
    const s = fondation(/^## Fondations — un axe doit mordre\b/);
    expect(s).toContain('son énoncé');
    expect(s).toContain('ce qu’il interdit');
    expect(s).toContain('une capture de l’échantillon où une page actuelle le viole');
    expect(s).toContain('Sans capture qui le montre violé');
    expect(s).toContain('il n’est pas proposé');
  });

  // Mutation : fixer un nombre d'axes → rouge.
  it('27. le nombre d’axes n’est pas fixé : il suit le critère', () => {
    const s = fondation(/^## Fondations — un axe doit mordre\b/);
    expect(s).toContain('Le nombre d’axes n’est pas fixé');
    expect(s).not.toMatch(/\b(5 à 8|cinq à huit)\b/);
  });

  // Mutation : retirer la mention dans la section de la phase 2 → rouge.
  it('27. la phase 2 demande, par axe, ce qu’il interdit et la capture', () => {
    const s = fondation(/^## Fondations — phase 2\b/);
    expect(s).toContain('ce qu’il interdit');
    expect(s).toContain('capture');
  });
});

describe('SKILL-205 — le critère de la règle du site est cité, pas recopié (D6)', () => {
  // Mutation : retirer le renvoi, ou recopier l'énoncé du critère dans le mode → rouge.
  it('28. le mode cite `## Critère de la règle du site` et ne recopie pas son énoncé', () => {
    const f = platir(fondationsEntieres());
    expect(f).toContain('`## Critère de la règle du site`');
    expect(f).toContain('Ce qui ne passe pas ce critère va dans une règle de famille');
    // L'énoncé et sa raison vivent dans la seule section du critère.
    expect(f, 'l’énoncé du critère est recopié').not.toContain('sans dérogation');
    expect(f, 'la raison du critère est recopiée').not.toContain('injectée');
  });
});

describe('SKILL-205 — les cinq rôles transversaux (D7)', () => {
  const ROLES = [
    ['1', 'Incohérences entre pages', false],
    ['2', 'Vocabulaire', false],
    ['3', 'Parcours inter-pages', false],
    ['4', 'Recherche', false],
    ['5', 'Avocat du diable', true],
  ];

  // Mutation (une par rôle) : retirer une ligne du tableau → rouge ; marquer un
  // autre rôle comme lisant les règles → rouge.
  it('29. les cinq rôles sont nommés ; seul le rôle 5 lit les règles', () => {
    const brut = extractSection(skillBrut(), /^## Fondations — les relecteurs\b/);
    expect(brut, `${SKILL} : section « Fondations — les relecteurs » introuvable`).not.toBeNull();
    const lignes = lignesDeTableau(brut);
    const entete = lignes.find((c) => c[0] === '#');
    expect(entete, 'tableau des rôles : en-tête « # » introuvable').toBeDefined();
    const iLit = entete.findIndex((c) => c.toLowerCase().startsWith('lit les règles'));
    expect(iLit, 'tableau des rôles : colonne « Lit les règles ? » introuvable').toBeGreaterThan(0);
    const numeros = lignes.filter((c) => /^[1-9]$/.test(c[0])).map((c) => c[0]);
    expect(numeros, 'le tableau doit porter exactement les rôles 1 à 5').toEqual(['1', '2', '3', '4', '5']);
    for (const [n, nom, lit] of ROLES) {
      const ligne = lignes.find((c) => c[0] === n);
      expect(ligne, `rôle ${n} manque`).toBeDefined();
      expect(ligne[1], `rôle ${n} : nom`).toContain(nom);
      const cellule = ligne[iLit];
      expect(/oui/i.test(cellule), `rôle ${n} : « lit les règles ? » = ${cellule}`).toBe(lit);
    }
  });

  // Mutation : retirer la phrase → rouge. Sans elle, « s'ajoutent aux rôles de
  // /refonte-ecran » redevient lisible.
  // SKILL-272 (Tests, « cas 29 d'/axes-site ») : avec huit rôles, le nombre deviendrait faux ;
  // la phrase n'en porte plus. Mutation : remettre « sept » → rouge.
  it('29. les rôles de `/refonte-ecran` ne sont pas lancés : ce mode lance ces cinq-là', () => {
    const s = fondation(/^## Fondations — les relecteurs\b/);
    expect(s).toContain('Les rôles de `/refonte-ecran` ne sont pas lancés');
    expect(s).not.toContain('Les sept rôles');
    expect(s).toContain('ces cinq-là, et eux seuls');
  });

  // Mutation : retirer la clause du rôle 5 retiré → rouge.
  it('29. le rôle 5 est retiré quand il n’y a aucune règle, et la liste le dit', () => {
    const s = fondation(/^## Fondations — les relecteurs\b/);
    expect(s).toContain('retiré quand il n’y a aucune règle');
  });
});

describe('SKILL-205 — la barrière des relecteurs vierges (D7)', () => {
  // Mutation : remplacer `tmpdir()` par `process.cwd()` dans le bloc → rouge.
  it('30. le dossier de revue est résolu sous os.tmpdir(), son frère d’orchestration aussi', () => {
    const revue = bashBlockContaining(skillBrut(), "'axes-site-'");
    expect(revue, `${SKILL} : aucun bloc bash ne résout le dossier de revue`).not.toBeNull();
    expect(revue).toContain('tmpdir()');
    const orch = bashBlockContaining(skillBrut(), "'-orchestration'");
    expect(orch, `${SKILL} : aucun bloc bash ne résout le dossier d’orchestration`).not.toBeNull();
    expect(orch).toContain('tmpdir()');
  });

  // Mutation (une par clause) : retirer « hors de tout dépôt », « rien de la
  // conversation », « tous dans un seul message », le Playwright propre ou le
  // refus de la bannière de cookies → rouge.
  //
  // SKILL-242 : ces clauses vivent dans le socle commun (§ La barrière des relecteurs
  // vierges, § Le lancement des relecteurs) ; le mode y renvoie. Mutation supplémentaire :
  // retirer l'un des deux renvois de la commande → rouge.
  it('30. rien de la conversation, tous dans un seul message, chacun son Playwright, aucune bannière de cookies acceptée', () => {
    const barriere = communSection('La barrière des relecteurs vierges');
    const lancement = communSection('Le lancement des relecteurs');
    expect(barriere).toContain('hors de tout dépôt');
    expect(lancement).toContain('rien de la conversation');
    expect(lancement).toContain('tous dans un seul message');
    expect(lancement).toContain('son propre Playwright');
    expect(lancement).toContain('aucune bannière de cookies');
    const s = fondation(/^## Fondations — les relecteurs\b/);
    expect(s).toContain('`steps/revue-commun.md`, § La barrière des relecteurs vierges');
    expect(s).toContain('`steps/revue-commun.md`, § Le lancement des relecteurs');
  });

  // Mutation : retirer la mention des fichiers de l'orchestrateur → rouge.
  it('30. ce que seul l’orchestrateur lit va dans le dossier frère', () => {
    const s = fondation(/^## Fondations — les relecteurs\b/);
    expect(s).toContain('`<DOSSIER_ORCHESTRATION>`');
    // SKILL-242 : le critère est dans le socle commun.
    expect(communSection('La barrière des relecteurs vierges')).toContain('Le critère est qui écrit le fichier et pour qui');
  });
});

describe('SKILL-205 — une configuration de captures par page de l’échantillon (D4)', () => {
  // Mutation : revenir à une seule configuration pour tout l'échantillon, ou
  // retirer la sortie propre à chaque page → rouge.
  it('31. une configuration de captures par page de l’échantillon, chacune avec sa sortie', () => {
    const s = fondation(/^## Fondations — les captures\b/);
    expect(s).toContain('une configuration par page de l’échantillon');
    expect(s).toContain('`captures/<page>/`');
    expect(s).toContain('`mesures.json`');
    expect(s).toContain('ne s’écrasent pas');
  });

  // Mutation : retirer la raison (une seule adresse par configuration) → rouge.
  it('31. la raison est écrite : le script prend une seule adresse, et ses « écrans » sont des tailles d’écran', () => {
    const s = fondation(/^## Fondations — les captures\b/);
    expect(s).toContain('une seule adresse');
    expect(s).toContain('des tailles d’écran');
  });

  // Mutation : retirer le renvoi au script → rouge.
  it('31. le script de captures est celui de `/refonte-ecran`, sortie absolue', () => {
    expect(skillBrut()).toContain(CAPTURES);
    const s = fondation(/^## Fondations — les captures\b/);
    expect(s).toContain('sortie absolue');
  });
});

describe('SKILL-205 — le recap et la carte des pages à refondre (D8, D9)', () => {
  // Mutation : retirer carte-ecrans.md, son chemin ou ses colonnes → rouge.
  it('32. le recap rend `carte-ecrans.md`, rangée avec la trace dans <dossier des revues>/site-<AAAA-MM-JJ>/', () => {
    const s = fondation(/^## Fondations — la carte des pages à refondre\b/);
    expect(s).toContain('`carte-ecrans.md`');
    expect(s).toContain('<dossier des revues>/site-<AAAA-MM-JJ>/');
    for (const m of ['sa famille', 'les axes qu’elle viole', 'un ordre proposé']) {
      expect(s, `carte : « ${m} » manque`).toContain(m);
    }
    expect(s).toContain('l’entrée des `/refonte-ecran` qui suivent');
  });

  // Mutation : retirer le renvoi à `prochain` ou autoriser un numéro retenu
  // d'avance → rouge.
  it('32. les numéros viennent de `prochain`, au moment d’écrire ; `verifier` est joué avant de rendre la main', () => {
    const s = fondation(/^## Fondations — phase 5\b/);
    expect(s).toContain('`prochain`');
    expect(s).toContain('au moment d’écrire');
    expect(s).toContain('jamais retenu d’avance');
    expect(s).toContain('`verifier`');
    expect(s).toContain('carte-ecrans.md');
  });

  // Mutation : retirer l'écriture du registre → rouge.
  it('32. le recap écrit la règle du site, les règles de famille et le registre', () => {
    const s = fondation(/^## Fondations — phase 5\b/);
    expect(s).toContain('règle du site');
    expect(s).toContain('règles de famille');
    expect(s).toContain('registre');
  });

  // Mutation (une par clause) : retirer « n’ouvre aucun ticket » ou « ne commite pas » → rouge.
  it('33. le skill n’ouvre aucun ticket et ne commite pas, dans le mode par défaut aussi', () => {
    const f = platir(fondationsEntieres());
    expect(f).toContain('n’ouvre aucun ticket');
    expect(f).toContain('ne commite pas');
  });
});

describe('SKILL-205 — le gabarit (D7, D8)', () => {
  const ROLES_GABARIT = [
    ['1', 'Incohérences entre pages'],
    ['2', 'Vocabulaire'],
    ['3', 'Parcours inter-pages'],
    ['4', 'Recherche'],
    ['5', 'Avocat du diable'],
  ];

  // Mutation : retirer le fichier, un titre de gabarit ou un titre de rôle → rouge.
  it('34. `steps/axes-site-gabarits.md` porte une consigne par rôle, le brief, le format de rendu et le gabarit de la carte', () => {
    expect(fs.existsSync(path.join(REPO_ROOT, GABARITS)), `${GABARITS} est absent.`).toBe(true);
    const g = gabaritsBrut();
    for (const [re, nom] of [
      [/^## Gabarit 1 — Brief commun et format de rendu$/m, 'brief et format de rendu'],
      [/^## Gabarit 2 — Consignes des cinq rôles$/m, 'consignes des cinq rôles'],
      [/^## Gabarit 3 — Carte des pages à refondre$/m, 'carte des pages à refondre'],
    ]) {
      expect(re.test(g), `${GABARITS} : le titre du gabarit « ${nom} » manque`).toBe(true);
    }
    const consignes = extractSection(g, /^## Gabarit 2\b/);
    const numeros = [...consignes.matchAll(/^### Rôle ([1-9]) — (.+)$/gm)].map((m) => m[1]);
    expect(numeros).toEqual(['1', '2', '3', '4', '5']);
    for (const [n, nom] of ROLES_GABARIT) {
      expect(consignes, `rôle ${n} : titre « ${nom} »`).toMatch(new RegExp(`^### Rôle ${n} — .*${nom}`, 'm'));
    }
    expect(g).toContain('Socle commun');
  });

  // Mutation : retirer une colonne de la carte → rouge.
  it('34. le gabarit de la carte porte la page, sa famille, les axes violés et l’ordre', () => {
    const c = extractSection(gabaritsBrut(), /^## Gabarit 3\b/);
    expect(c, 'gabarit 3 introuvable').not.toBeNull();
    const entete = lignesDeTableau(c).find((l) => l[0].toLowerCase() === 'page');
    expect(entete, 'carte : en-tête « Page » introuvable').toBeDefined();
    const colonnes = entete.map((x) => x.toLowerCase());
    for (const m of ['famille', 'axes violés', 'ordre']) {
      expect(colonnes.some((x) => x.includes(m)), `carte : colonne « ${m} » manque`).toBe(true);
    }
  });

  // Mutation : employer un trou non déclaré dans l'en-tête → rouge.
  it('34. chaque trou employé par un gabarit est déclaré dans l’en-tête', () => {
    const g = gabaritsBrut();
    const entete = g.slice(0, g.indexOf('## Gabarit 1'));
    const corps = g.slice(g.indexOf('## Gabarit 1'));
    const employes = new Set([...corps.matchAll(/<([A-Z][A-Z_]+)>/g)].map((m) => m[1]));
    expect(employes.size, 'aucun trou employé : le test ne garde rien').toBeGreaterThan(5);
    for (const t of employes) {
      expect(entete, `trou <${t}> employé et non déclaré dans l’en-tête`).toContain(`\`<${t}>\``);
    }
  });

  // Mutation : retirer l'interdit d'un des rôles 1 à 4, ou l'ajouter au rôle 5 → rouge.
  it('34. les rôles 1 à 4 interdisent d’ouvrir les règles ; le rôle 5 les lit', () => {
    const c = extractSection(gabaritsBrut(), /^## Gabarit 2\b/);
    const parties = c.split(/^### Rôle /m).slice(1);
    expect(parties.length).toBe(5);
    parties.forEach((p, i) => {
      // Les consignes sont des citations (`> `) enroulées à la main : on ôte le
      // marqueur de citation avant d'aplatir, sinon un retour à la ligne dans la
      // locution fait rougir le test pour une raison de mise en page.
      const interdit = platir(p.replace(/^> ?/gm, '')).includes('N’ouvre aucun fichier de règles');
      expect(interdit, `rôle ${i + 1} : interdit d’ouvrir les règles = ${interdit}`).toBe(i < 4);
    });
    expect(platir(parties[4].replace(/^> ?/gm, ''))).toContain('<REGLES_EXISTANTES>');
  });
});

describe('SKILL-205 — garde de dérive du format de rendu (D7)', () => {
  const CHAMPS = ['Thème', 'Constat', 'Preuve', 'Gravité', 'Proposition', 'Écran(s) concerné(s)'];

  // Les six lignes de champ du format de rendu, trous normalisés : les trous
  // DIFFÈRENT d'un fichier à l'autre par nature (`<THEMES>` n'a pas la même
  // valeur), la forme de la ligne non.
  function champsDeFormat(brut) {
    const g = extractSection(brut, /^## Gabarit 1\b/);
    expect(g, 'gabarit 1 introuvable').not.toBeNull();
    const out = [];
    for (const champ of CHAMPS) {
      const l = g.split('\n').find((x) => x.startsWith(`- ${champ} :`));
      expect(l, `format de rendu : le champ « ${champ} » manque`).toBeDefined();
      out.push(l.replace(/<[^>]*>/g, '<…>').trim());
    }
    return out;
  }

  // Mutation : renommer un champ, ou en changer la forme, dans un seul des deux
  // fichiers → rouge. Sans cette garde, le brief copié dérive en silence.
  it('35. les six champs du format de rendu sont identiques dans les deux fichiers de gabarits', () => {
    expect(champsDeFormat(gabaritsBrut())).toEqual(champsDeFormat(gabaritsRefonteBrut()));
  });

  // Mutation : remplacer la locution de la liste des thèmes → rouge. La liste
  // est celle des familles pressenties + « global », jamais une liste circulaire.
  it('35. les thèmes sont les familles pressenties validées en phase 0, plus « global »', () => {
    const g = platir(gabaritsBrut());
    expect(g).toContain('familles pressenties validées en phase 0, plus un thème « global »');
  });
});

describe('SKILL-205 — chemins cités (D4)', () => {
  // Mutation : renommer le gabarit, le script de captures ou le script de règles → rouge.
  it('36. chaque chemin steps/ ou tools/ cité par le skill existe, et les quatre dépendances sont citées', () => {
    const cites = new Set(
      [...skillBrut().matchAll(/\b((?:steps|tools)\/[A-Za-z0-9_./-]+\.(?:md|mjs|json|js))/g)].map((m) => m[1])
    );
    for (const attendu of [GABARITS, GABARITS_REFONTE, CAPTURES, SCRIPT]) {
      expect(cites.has(attendu), `${SKILL} ne cite pas ${attendu}`).toBe(true);
    }
    for (const c of cites) {
      expect(fs.existsSync(path.join(REPO_ROOT, c)), `${SKILL} cite ${c}, absent du dépôt`).toBe(true);
    }
  });

  // Mutation : un `~/` littéral dans un bloc bash → rouge.
  it('36. les chemins des gabarits et du script de captures se résolvent par homedir()', () => {
    const b1 = bashBlockContaining(skillBrut(), "'axes-site-gabarits.md'");
    expect(b1, `${SKILL} : aucun bloc bash ne résout le gabarit`).not.toBeNull();
    expect(b1).toContain('homedir()');
    const b2 = bashBlockContaining(skillBrut(), "'captures.mjs'");
    expect(b2, `${SKILL} : aucun bloc bash ne résout le script de captures`).not.toBeNull();
    expect(b2).toContain('homedir()');
  });
});

describe('SKILL-205 — reprise de relecture : dossiers vidés avant parametres.md', () => {
  // Mutation : remettre « Crée les deux dossiers » en phase 0, ou retirer le
  // « vide-les » de la question d'entrée → rouge. Sinon parametres.md, écrit à
  // la réponse, est effacé par le vidage de la phase 0.
  it('37. les deux dossiers sont vidés puis recréés à la réponse, avant l’écriture de parametres.md ; la phase 0 ne les vide pas', () => {
    const q = section(/^## Fondations — question d’entrée\b/);
    expect(q).toContain('vide-les puis recrée-les');
    expect(q.indexOf('vide-les puis recrée-les'), 'le vidage doit précéder l’écriture').toBeLessThan(
      q.indexOf('`parametres.md`')
    );
    const p0 = section(/^## Fondations — phase 0\b/);
    expect(p0).toContain('existent déjà');
    expect(p0).toContain('ne les vide pas');
    expect(p0).not.toMatch(/\bCrée `<DOSSIER_REVUE>`/);
  });

  // Mutation : retirer « une seule fois par passe » de la barrière → rouge.
  it('37. la barrière ne vide les dossiers qu’une fois par passe, à la réponse à la question d’entrée', () => {
    const s = section(/^## Fondations — les relecteurs\b/);
    expect(s).toContain('une seule fois par passe');
    expect(s).toContain('à la réponse à la question d’entrée');
  });
});

describe('SKILL-205 — reprise de relecture : la liste des relecteurs est présentée à la question d’entrée', () => {
  // Mutation : retirer la puce « liste des relecteurs », ou remettre « les cinq
  // rôles retenus » → rouge.
  it('38. la question d’entrée présente la liste des relecteurs, rôle 5 retiré sans règle, rôle 4 sans référence signalé', () => {
    const q = section(/^## Fondations — question d’entrée\b/);
    expect(q).toContain('liste des relecteurs');
    expect(q).toContain('rôle 5');
    expect(q).toContain('retiré');
    expect(q).toContain('rôle 4');
    expect(q).not.toContain('cinq rôles retenus');
  });
});

describe('SKILL-205 — reprise de relecture : les gabarits 3 et 4 de `/refonte-ecran` sont lus pour ce mode', () => {
  // Mutation : retirer la lecture des trous (`<ECRAN>`, `<DATE>`, `<MAQUETTES>`,
  // `<LISTE_RELECTEURS>`) ou la structure par axe et par famille → rouge.
  it('39. le mode déclare la lecture des trous et de la structure des gabarits 3 et 4 qu’il réutilise', () => {
    const s = section(/^## Fondations — mode par défaut\b/);
    for (const t of ['<ECRAN>', '<DATE>', '<MAQUETTES>', '<LISTE_RELECTEURS>']) {
      expect(s, `trou ${t} non lu pour ce mode`).toContain(`\`${t}\``);
    }
    expect(s).toContain('une section par axe, puis une par famille');
    expect(s).toContain('pas par groupe de la synthèse');
    expect(s).toContain('règle du site ou de famille');
  });

  // Mutation : retirer le renvoi de la phase 5 à cette lecture → rouge.
  it('39. la phase 5 renvoie le registre à cette lecture', () => {
    const s = section(/^## Fondations — phase 5\b/);
    expect(s).toContain('lu pour ce mode');
  });
});

describe('SKILL-205 — le gabarit est générique', () => {
  // Mutation : écrire un nom de projet dans le gabarit → rouge.
  it('le gabarit ne nomme ni projet ni chemin de disque', () => {
    const g = gabaritsBrut();
    for (const nom of ['D:/', 'Beorn', 'deck-review', 'whereismycard', 'Moxfield', 'Archidekt']) {
      expect(g.includes(nom), `${GABARITS} contient « ${nom} »`).toBe(false);
    }
  });
});

describe('SKILL-206 — le candidat site laissé par une refonte', () => {
  // Spec 50 (décalé en 51). Mutation : retirer la mention du signal « monter » → rouge.
  it('51. le signal du mouvement « monter » nomme le candidat site marqué par une refonte', () => {
    const lignes = lignesDeTableau(skillBrut());
    const ligne = lignes.find((c) => c[0] === 'monter');
    expect(ligne, 'ligne « monter » introuvable').toBeDefined();
    expect(ligne[1]).toContain('marqué candidat site par une refonte');
  });
});

describe('SKILL-208 — dossiers de travail propres à chaque projet (D1) et captures hors navigateur de l’utilisateur (D2)', () => {
  // Le code JavaScript entre `node -e "` et le `"` qui le ferme, pour chaque bloc
  // ```bash de la section brute qui résout un dossier sous `os.tmpdir()`.
  function blocsTmpdir(headingRe) {
    const raw = extractSection(skillBrut(), headingRe);
    expect(raw, `${SKILL} : section ${headingRe} introuvable.`).not.toBeNull();
    const out = [];
    for (const m of raw.matchAll(/```bash\n([\s\S]*?)```/g)) {
      const code = /node -e "([^"]*)"/.exec(m[1]);
      if (code && code[1].includes('tmpdir()')) out.push(code[1]);
    }
    return out;
  }

  // Exécuté par `spawnSync(process.execPath, ['-e', code, ...args])`, jamais par un shell.
  function resout(code, racine, date) {
    const r = spawnSync(process.execPath, ['-e', code, racine, date], { encoding: 'utf8' });
    expect(r.status, r.stderr).toBe(0);
    return r.stdout.trim();
  }

  const DATE = '2026-10-30';
  const RACINE_A = path.join(os.tmpdir(), 'skill208-a', 'projet-alpha');
  const RACINE_B = path.join(os.tmpdir(), 'skill208-b', 'projet-beta');

  const BLOCS = [
    ['regles-', /^## Phase 1 — Lecture vierge/, 0, null],
    ['axes-site- (revue)', /^## Fondations — les relecteurs/, 0, null],
    ['axes-site- (orchestration)', /^## Fondations — les relecteurs/, 1, 'orchestration'],
  ];

  // Mutation : remettre dans un bloc la forme d'avant (`'axes-site-' + process.argv[1]`,
  // date seule) → les deux racines rendent le même chemin (T1 rouge) ou le nom du
  // projet disparaît (T2 rouge).
  for (const [nom, re, idx] of BLOCS) {
    it(`52. T1/T2 — le bloc ${nom} rend deux chemins distincts pour deux racines, sous tmpdir, avec le projet et la date`, () => {
      const blocs = blocsTmpdir(re);
      expect(blocs.length, `blocs tmpdir() de ${re}`).toBeGreaterThan(idx);
      const a = resout(blocs[idx], RACINE_A, DATE);
      const b = resout(blocs[idx], RACINE_B, DATE);
      expect(a).not.toBe(b);
      for (const [chemin, projet] of [[a, 'projet-alpha'], [b, 'projet-beta']]) {
        expect(path.dirname(chemin)).toBe(os.tmpdir());
        expect(path.basename(chemin)).toContain(projet);
        expect(path.basename(chemin)).toContain(DATE);
      }
    });
  }

  // Mutation : retirer `-orchestration` du second bloc, ou changer son préfixe → rouge.
  it('52. T3 — le chemin d’orchestration est celui de revue suivi de -orchestration', () => {
    const blocs = blocsTmpdir(/^## Fondations — les relecteurs/);
    expect(blocs.length).toBe(2);
    expect(resout(blocs[1], RACINE_A, DATE)).toBe(resout(blocs[0], RACINE_A, DATE) + '-orchestration');
  });

  // Mutation : remettre l'ancienne phrase dans l'une des deux sections → rouge.
  it('53. T4 — le nom ne dépend « que du projet et de la date » (Phase 1 et Fondations — les relecteurs)', () => {
    for (const re of [/^## Phase 1 — Lecture vierge/, /^## Fondations — les relecteurs/]) {
      const s = section(re);
      expect(s, String(re)).toContain('que du projet et de la date');
      expect(s, String(re)).not.toContain('Le nom ne dépend que de la date');
    }
  });

  // Mutation : retirer la phrase de la phase 4 → rouge.
  it('54. T5 — la phase 4 interdit à l’orchestrateur le navigateur de l’utilisateur pour mesurer', () => {
    expect(section(/^## Fondations — phase 4\b/)).toContain('jamais par le navigateur de l’utilisateur');
  });

  // Mutation : retirer `<projet>-` de la mention du dossier de revue → rouge.
  it('55. T6 — la mention du dossier de revue porte <projet>', () => {
    expect(section(/^## Fondations — les relecteurs/)).toContain('<tmp>/axes-site-<projet>-<AAAA-MM-JJ>/');
  });
});

describe('SKILL-209 — le format de définition a deux formes, écrites en un seul endroit', () => {
  // Mutation : retirer la sous-chaîne de la forme titre ou la règle d'écriture → rouge.
  it('T13. § Les mouvements nomme les deux formes et la règle d’écriture', () => {
    const s = section(/^## Les mouvements/);
    expect(s).toContain('un titre `##` à `####` dont le texte commence par `P<n> — `');
    expect(s).toContain('`**P<n> — `');
    expect(s).toContain('dans la forme que son fichier emploie déjà');
  });

  // Mutation : retirer le renvoi des règles de famille → rouge.
  it('T14. § Fondations — phase 5 renvoie à « Les formats » pour les règles de famille', () => {
    const s = section(/^## Fondations — phase 5/);
    expect(s).toContain('« Les formats »');
  });
});

describe('SKILL-210 — un site derrière connexion : l’accès par état de session', () => {
  // Mutation : retirer la puce d'accès ou son renvoi → rouge. La puce CITE
  // `/refonte-ecran`, elle ne recopie ni la commande ni les emplacements.
  //
  // SKILL-242 : l'accès a déménagé dans le socle commun ; la puce cite désormais
  // `steps/revue-commun.md`, § L’accès au site, et dit (D4) que les fondations n'en
  // retiennent que deux. Mutation supplémentaire : retirer la restriction → rouge.
  it('T16. § Fondations — question d’entrée renvoie à `steps/revue-commun.md` pour l’accès, sans le recopier', () => {
    const s = section(/^## Fondations — question d’entrée/);
    expect(s).toContain('l’**accès**');
    expect(s).toContain('`steps/revue-commun.md`, § L’accès au site');
    expect(s).toContain('Les fondations n’en retiennent que ces deux');
    expect(s, 'la commande du socle commun est recopiée').not.toContain('--save-storage');
    expect(s, 'l’emplacement du socle commun est recopié').not.toContain('.refonte-sessions');
  });

  // Mutation : retirer etatSession ou l'avertissement de la section des captures → rouge.
  it('T16. § Fondations — les captures écrit etatSession dans chaque configuration et conduit l’avertissement', () => {
    const s = section(/^## Fondations — les captures/);
    expect(s).toContain('etatSession');
    expect(s).toContain('session expirée');
    expect(s).toContain('page de connexion');
    expect(s).toContain('lance pas les relecteurs');
  });

  // Mutation : retirer la phrase de remplissage de la phase 1 → rouge.
  it('T17. § Fondations — phase 1 remplit <NOTE_ACCES> sur un accès par état de session', () => {
    const s = section(/^## Fondations — phase 1/);
    expect(s).toContain('<NOTE_ACCES>');
    expect(s).toContain('site derrière connexion : tâches et mesures sur captures');
  });

  // Mutation : retirer D7 de la section qui porte le récap de fin → rouge.
  it('T16. le récap de fin nomme le fichier d’état, par renvoi à `/refonte-ecran`, § Récap de fin', () => {
    const s = section(/^## Fondations — la trace/);
    expect(s).toContain('fichier d’état');
    expect(s).toContain('`/refonte-ecran`, § Récap de fin');
  });

  // Mutation : retirer de la déclaration la clause qui lève l'ordre de jouer à l'adresse → rouge.
  it('T17b. la déclaration de <NOTE_ACCES> dit que la note lève l’ordre de jouer ou d’ouvrir à l’adresse', () => {
    const tete = platir(gabaritsBrut().split(/^## Gabarit 1\b/m)[0]);
    expect(tete).toContain('captures, pas à l’adresse');
    expect(tete).toContain('l’emporte');
  });

  // Mutation : retirer le trou du brief ou du rôle 3 → rouge.
  it('T17. le gabarit 1 et le rôle 3 (Parcours) portent <NOTE_ACCES>, déclaré en tête', () => {
    const brut = gabaritsBrut();
    const g1 = extractSection(brut, /^## Gabarit 1\b/);
    expect(g1, 'gabarit 1 introuvable').not.toBeNull();
    expect(g1).toContain('<NOTE_ACCES>');
    const g2 = extractSection(brut, /^## Gabarit 2\b/);
    const parcours = g2.split(/^### Rôle /m).slice(1).find((p) => p.startsWith('3 '));
    expect(parcours, 'rôle 3 introuvable').toBeDefined();
    expect(parcours).toContain('<NOTE_ACCES>');
    const tete = platir(brut.split(/^## Gabarit 1\b/m)[0]);
    expect(tete).toContain('`<NOTE_ACCES>`');
    expect(tete).toContain('site derrière connexion : tâches et mesures sur captures');
  });
});

describe('SKILL-216 — l’exception du candidat site dans « Les formats »', () => {
  // Mutation : retirer `## Candidats site` ou la phrase de l'exception → rouge.
  it('T2. § Les mouvements, « Les formats » : le candidat site s’écrit en liste dans `## Candidats site`, quelle que soit la forme du fichier', () => {
    const s = section(/^## Les mouvements/);
    expect(s).toContain('## Candidats site');
    // Découper le texte BRUT en puces, puis aplatir chaque puce : `section()`
    // aplatit déjà, donc un split sur `\n- ` y rendrait la section entière.
    const puces = extractSection(skillBrut(), /^## Les mouvements/).split(/\n- /).map(platir);
    const puce = puces.find((p) => p.includes('candidat site') && p.includes('## Candidats site'));
    expect(puce, 'aucune puce ne porte candidat site et la section').toBeDefined();
    expect(puce).toContain('quelle que soit la forme du fichier');
  });
});

describe('SKILL-219 — le mouvement « enrichir » (D2 à D5)', () => {
  const ligneEnrichir = () => {
    const l = lignesDeTableau(skillBrut()).find((c) => c[0] === 'enrichir');
    expect(l, 'tableau des mouvements : la ligne « enrichir » manque').toBeDefined();
    return l;
  };

  // Mutation : retirer `↪ enrichir` de la cellule → rouge.
  it('2. le signal d’enrichir nomme `↪ enrichir` et un contenu acté (✅)', () => {
    const signal = platir(ligneEnrichir()[1]);
    expect(signal).toContain('↪ enrichir');
    expect(signal).toContain('✅');
  });

  // Mutation : retirer la phrase → rouge.
  it('3. enrichir garde le numéro et le titre, et recopie le texte tel que le registre le porte', () => {
    const t = section(/^## Les mouvements\s*$/);
    expect(t).toContain('enrichir garde le numéro et le titre du principe');
    expect(t).toContain('tel que le registre le porte');
  });

  // Mutation : retirer la phrase → rouge.
  it('4. les `↪ enrichir` lus dans les registres du dossier des revues sont des candidats de l’orchestrateur seul', () => {
    const t = section(/^## Phase 2 — Mouvements\s*$/);
    expect(t).toContain('`↪ enrichir` lus dans les registres du dossier des revues');
    expect(t).toContain('à l’orchestrateur seul');
  });

  // Mutation : ajouter « enrichir » à la liste du relecteur → rouge.
  it('5. la consigne du relecteur est inchangée : six mouvements, aucun texte neuf, pas d’enrichir', () => {
    // Le blockquote de la consigne laisse des « > » dans le texte aplati.
    const t = section(/^## Phase 1 — Lecture vierge\s*$/).replace(/ > /g, ' ');
    const iDebut = t.indexOf('Tu lis les règles d’interface');
    const iFin = t.indexOf('réponds en cinq lignes au plus.');
    expect(iDebut, 'consigne du relecteur introuvable').toBeGreaterThanOrEqual(0);
    expect(iFin, 'fin de la consigne du relecteur introuvable').toBeGreaterThan(iDebut);
    const consigne = t.slice(iDebut, iFin);
    expect(consigne).toContain('ne propose aucun texte neuf');
    expect(consigne).not.toContain('enrichir');
  });

  // Mutation : retirer la clause du texte déjà présent → rouge.
  it('6. le filtre D4 écarte un `↪ enrichir` sans contenu ✅ et un texte déjà présent dans le principe', () => {
    const t = section(/^## Phase 2 — Mouvements\s*$/);
    expect(t).toContain('sans contenu ✅');
    expect(t).toContain('texte figure déjà dans le principe');
  });

  // Mutation : retirer la clause d’enrichir de la phase 3 → rouge.
  it('6 bis. la phase 3 écrit le texte acté de `enrichir` à la fin de la définition du principe', () => {
    const t = section(/^## Phase 3 — Application\s*$/);
    expect(t).toContain('mouvement `enrichir` écrit le texte acté à la fin de la');
  });

  // Mutation : retirer `↪ enrichir P<n>` de la phase 5 → rouge.
  it('7. les fondations prescrivent le marqueur `↪ enrichir P<n>` au registre de la phase 5', () => {
    const t = section(/^## Fondations — phase 5\s*$/);
    expect(t).toContain('↪ enrichir P<n>');
  });

  // Mutation : retirer la puce → rouge.
  it('8. les règles strictes portent la puce d’enrichir', () => {
    const t = section(/^## Règles strictes\s*$/);
    expect(t).toContain('enrichir');
    expect(t).toContain('jamais un texte rédigé par `--relire`');
  });

  // Mutation : retirer le renvoi des régimes → rouge.
  it('les régimes renvoient l’enrichissement au mouvement `enrichir`', () => {
    const t = section(/^## Fondations — les régimes\s*$/);
    expect(t).toContain('mouvement `enrichir`');
  });

  // Mutation : retirer le bandeau → rouge.
  it('SKILL-204 porte un bandeau de supersession nommant SKILL-219, juste avant D4', () => {
    const spec = fs.readFileSync(path.join(REPO_ROOT, 'specs/skill-204.md'), 'utf8').replace(/\r\n/g, '\n');
    const iD4 = spec.indexOf('**D4 — Le mode `--relire`');
    expect(iD4).toBeGreaterThan(0);
    const avant = spec.slice(0, iD4).trimEnd().split('\n').pop();
    expect(avant).toMatch(/^> .*Supersédé par SKILL-219/);
  });
});

// SKILL-220 — le niveau marque (specs/skill-220.md, § Tests, M1 à M7, M15, M16).
// Le domicile du niveau est `## Le niveau marque` de ce skill ; les gardes du
// côté `/refonte-ecran` vivent dans `refonte-ecran-coherence.test.js` (M8 à M14,
// M17, M18) et le garde du script dans `axes-site-regles-coherence.test.js` (M10).
describe('SKILL-220 — le niveau marque, optionnel, au-dessus du site (D1 à D6)', () => {
  const marque = () => section(/^## Le niveau marque\s*$/);

  // Mutations, une par locution (remplacée partout dans la section) : retirer
  // « actifs distinctifs » ; retirer « aucun principe numéroté » ; déplacer la
  // section après `## La course qui reste` → rouge.
  it('M1. la section nomme les quatre contenus, « aucun principe numéroté » et son domicile, entre le critère et la course', () => {
    const s = marque();
    for (const contenu of ['positionnement', 'personnalité', 'actifs distinctifs', 'voix']) {
      expect(s, `contenu « ${contenu} » absent`).toContain(contenu);
    }
    expect(s).toContain('aucun principe numéroté');
    expect(s).toContain('domicile du niveau marque');
    expect(s).toContain('la citent par son chemin (`commands/axes-site.md`) et son titre, sans la recopier');
    const brut = skillBrut();
    const iCritere = brut.indexOf('\n## Critère de la règle du site');
    const iMarque = brut.indexOf('\n## Le niveau marque');
    const iCourse = brut.indexOf('\n## La course qui reste');
    expect(iCritere).toBeGreaterThan(0);
    expect(iMarque, 'la section doit suivre le critère').toBeGreaterThan(iCritere);
    expect(iCourse, 'la section doit précéder la course').toBeGreaterThan(iMarque);
  });

  // Mutations : retirer « comme sans elle » ; retirer la ligne « pas de règle de
  // marque : niveau absent » ; retirer « ne pousse jamais à en créer une » → rouge.
  it('M2. la contrainte n°1 est une règle, la ligne « niveau absent » et « ne pousse jamais » sont écrites', () => {
    const s = marque();
    expect(s).toContain('comme sans elle');
    expect(s).toContain('pas de règle de marque : niveau absent');
    expect(s).toContain('ne pousse jamais à en créer une');
  });

  // Mutations : retirer « hors du rangement » ; retirer la phrase de D6 → rouge.
  it('M3. ni l’un ni l’autre skill n’écrit dans la marque ; hors du rangement ; refus de placement (D6)', () => {
    const s = marque();
    expect(s).toContain('ni `/axes-site` ni `/refonte-ecran` n’écrivent jamais dans la règle de marque');
    expect(s).toContain('hors du rangement');
    // D6 : `.claude/rules` ET `paths:` nommés dans la MÊME phrase.
    const phrases = s.split(/(?<=\.)\s+/);
    const d6 = phrases.find((p) => p.includes('`.claude/rules`') && p.includes('`paths:`'));
    expect(d6, 'aucune phrase ne nomme `.claude/rules` et `paths:` ensemble').toBeDefined();
    expect(d6).toContain('arrêt d’anomalie');
  });

  // Mutations : retirer la puce de la phase 0 de --relire ; retirer celle de la
  // question d’entrée des fondations → rouge (une, puis l’autre).
  it('M4. le bloc d’entrée de --relire et la question d’entrée des fondations portent la puce « règle de marque »', () => {
    const relire = section(/^## Phase 0 — Entrée et inventaire\s*$/);
    expect(relire).toContain('la **règle de marque**');
    expect(relire).toContain('## Le niveau marque');
    expect(relire).toContain('pas de niveau à valider');
    const fondations = section(/^## Fondations — question d’entrée\s*$/);
    expect(fondations).toContain('la **règle de marque**');
    expect(fondations).toContain('## Le niveau marque');
  });

  // Mutations : retirer l’exclusion de la phase 1 de --relire ; retirer celle de la
  // phase 1 des fondations → rouge (une, puis l’autre).
  it('M5. les deux phases 1 excluent le fichier de marque de leur copie', () => {
    const relire = section(/^## Phase 1 — Lecture vierge\s*$/);
    expect(relire).toContain('fichier désigné comme règle de marque');
    const fondations = section(/^## Fondations — phase 1\s*$/);
    expect(fondations).toContain('fichier désigné comme règle de marque');
  });

  // Mutation : retirer « n’en traduit aucun » → rouge.
  it('M6. la phase 2 des fondations lit la marque avant le premier axe ; chaque axe dit le trait traduit « ou qu’il n’en traduit aucun »', () => {
    const s = section(/^## Fondations — phase 2\s*$/);
    expect(s).toContain('règle de marque');
    expect(s).toContain('avant de proposer le premier axe');
    expect(s).toContain('quel trait de la marque il traduit, ou qu’il n’en traduit aucun');
  });

  // Mutation : retirer la puce → rouge.
  it('M7. les règles strictes portent la puce de la marque', () => {
    const s = section(/^## Règles strictes\s*$/);
    expect(s).toContain('n’écrit jamais dans la règle de marque');
    expect(s).toContain('comme sans elle');
    expect(s).toContain('§ Le niveau marque');
  });

  // Mutations : retirer l’exclusion de la section « Impression contre
  // personnalité » ; retirer « jamais la règle de marque » de la phase 5 → rouge.
  it('M15. le mode par défaut n’écrit pas « Impression contre personnalité » ; la phase 5 porte le trait au registre et ne touche jamais la marque', () => {
    const mode = section(/^## Fondations — mode par défaut\s*$/);
    expect(mode).toContain('n’écrit pas la section « Impression contre personnalité »');
    const p5 = section(/^## Fondations — phase 5\s*$/);
    expect(p5).toContain('ne touche jamais la règle de marque');
    expect(p5).toContain('la ligne ✅ de chaque axe acté');
    expect(p5).toContain('jamais corrigé dans la marque');
  });

  // Mutation : retirer la clause de calcul → rouge.
  it('M16. la question d’entrée des fondations calcule relecteurs et régimes sans le fichier de marque', () => {
    const s = section(/^## Fondations — question d’entrée\s*$/);
    expect(s).toContain('se calculent sans le fichier de marque');
    expect(s).toContain('la règle de marque');
    expect(s).toContain('aucune règle d’interface');
  });

  // Reprise de revue (finding 2) : le domicile ne pose pas d’interdit de copie qui
  // contredit `/refonte-ecran`, dont `regles-et-choix.md` porte la marque pour les
  // rôles 3 et 4. L’exclusion vise la copie des règles d’interface ; la marque
  // portée à part pour ces rôles est dite. Mutation : réécrire « ni une règle copiée
  // pour un relecteur » dans la section → rouge.
  it('M19. l’exclusion de copie vise les règles d’interface, et dit où la marque est portée à part', () => {
    const s = marque();
    expect(s, 'interdit de copie sans réserve').not.toContain('ni une règle copiée pour un relecteur');
    expect(s).toContain('`regles-et-choix.md`');
    expect(s).toContain('rôles 3 et 4');
  });
});

describe('SKILL-226 — une revue de mouvements lisible', () => {
  const phase2 = () => section(/^## Phase 2 — Mouvements\s*$/);
  const phases = () => section(/^## Les phases de `--relire`\s*$/);
  const phase3 = () => section(/^## Phase 3 — Application\s*$/);
  const regles = () => section(/^## Règles strictes\s*$/);

  // Mutation : retirer « en clair » de la phase 2 → rouge.
  it('A1. chaque numéro cité porte son sens en clair', () => {
    expect(phase2()).toContain('en clair');
  });

  // Mutation : retirer la locution → rouge.
  it('A2. le mouvement dit ce que ça change pour le site', () => {
    expect(phase2()).toContain('ce que ça change pour le site');
  });

  // Mutation (une par locution) : retirer l’une des deux → rouge.
  it('A3. deux paliers : à enjeu, sans effet sur le site', () => {
    const t = phase2();
    expect(t).toContain('à enjeu');
    expect(t).toContain('sans effet sur le site');
  });

  // Mutation : retirer « Dans le doute » → rouge.
  it('A4. dans le doute, le mouvement est à enjeu', () => {
    expect(phase2()).toContain('Dans le doute');
  });

  // Mutation (une par locution) : retirer l’une des deux → rouge.
  it('A5. le message groupé dit pourquoi chaque ligne est sans effet et se refuse par numéro', () => {
    const t = phase2();
    expect(t).toContain('pourquoi il est sans effet');
    expect(t).toContain('refuser par numéro');
  });

  // Mutation : retirer « à enjeu d’abord » de la ligne de la phase 2 → rouge.
  it('A6. le tableau des phases : à enjeu d’abord', () => {
    expect(phases()).toContain('à enjeu d’abord');
  });

  // Mutation : retirer la locution de la phase 3 → rouge.
  it('A7. le registre porte aussi les mouvements d’un groupe', () => {
    expect(phase3()).toContain('y compris ceux d’un groupe');
  });

  // Mutation : retirer la puce → rouge.
  it('A8. règle stricte : un mouvement n’est groupé que sans effet sur le site', () => {
    expect(regles()).toContain('n’est groupé que');
  });

  // Mutation : retirer le bandeau de specs/skill-204.md → rouge.
  it('A9. SKILL-204, § Décision, porte un bandeau qui cite SKILL-226', () => {
    const raw = readNormalized(REPO_ROOT, 'specs/skill-204.md');
    const s = extractSection(raw, /^## Décision\s*$/);
    expect(s, 'specs/skill-204.md : section Décision introuvable').not.toBeNull();
    const bandeau = s.split('\n').filter((l) => /^>/.test(l) && l.includes('SKILL-226'));
    expect(bandeau.length).toBeGreaterThan(0);
  });
});

// SKILL-243 — la fiche du site, les tâches du rôle 3 validées, la carte qui porte la
// tâche principale (specs/skill-243.md, § Tests S1 à S5). Le gras est retiré avant
// comparaison ; les consignes des gabarits sont des citations (`> `) dont on ôte le marqueur.
describe('SKILL-243 — la fiche du site et les tâches du rôle 3 dans les fondations', () => {
  const sansGras = (s) => s.replace(/\*\*/g, '');
  const fond = (re) => sansGras(fondation(re));
  const g2Parties = () =>
    extractSection(gabaritsBrut(), /^## Gabarit 2\b/)
      .split(/^### /m)
      .slice(1)
      .map((p) => platir(p.replace(/^> ?/gm, '')));

  // Mutation : retirer la puce des tâches → rouge.
  it('S1. § Fondations — question d’entrée : la fiche du site et les tâches du rôle 3 validées', () => {
    const s = fond(/^## Fondations — question d’entrée\s*$/);
    expect(s).toContain('la fiche du site');
    expect(s).toContain('`steps/revue-commun.md`, § La fiche d’objectif et l’usage');
    expect(s).toMatch(/tâches du rôle 3[^;]*validées/);
    expect(s).toContain('`<TACHES_PARCOURS>`');
  });

  // Mutation : remettre « choisis de quatre à six tâches » → rouge.
  it('S2. gabarit 2, rôle 3 : <TACHES_PARCOURS>, plus « choisis de quatre à six tâches » ; le trou est déclaré en tête', () => {
    const r3 = g2Parties().find((p) => p.startsWith('Rôle 3 '));
    expect(r3, 'rôle 3 introuvable').toBeDefined();
    expect(r3).toContain('<TACHES_PARCOURS>');
    expect(r3).toContain('joue les tâches ci-dessous');
    expect(r3).not.toContain('choisis de quatre à six tâches');
    const g = gabaritsBrut();
    expect(g.slice(0, g.indexOf('## Gabarit 1'))).toContain('`<TACHES_PARCOURS>`');
  });

  // Mutation : retirer la colonne → rouge.
  it('S3. gabarit 3 : l’en-tête est `| Page | Famille | Tâche principale | Axes violés | Ordre |` et « non établie » figure dans ses règles', () => {
    const c = extractSection(gabaritsBrut(), /^## Gabarit 3\b/);
    expect(c, 'gabarit 3 introuvable').not.toBeNull();
    const entete = lignesDeTableau(c).find((l) => l[0] === 'Page');
    expect(entete, 'carte : en-tête « Page » introuvable').toBeDefined();
    expect(entete).toEqual(['Page', 'Famille', 'Tâche principale', 'Axes violés', 'Ordre']);
    const regles = platir(c.split('```').slice(2).join(' '));
    expect(regles, 'les règles d’écriture ne portent pas « non établie »').toContain('non établie');
  });

  // Garde négative, verte d’avance. Mutation : ajouter <TACHES_PARCOURS> au rôle 1 → rouge.
  it('S4. barrière : le gabarit 1 ne contient ni <TACHES_PARCOURS> ni « fiche » ; au gabarit 2, seul le rôle 3 contient <TACHES_PARCOURS>', () => {
    const g1 = platir(extractSection(gabaritsBrut(), /^## Gabarit 1\b/) ?? '');
    expect(g1.length).toBeGreaterThan(0);
    expect(g1).not.toContain('<TACHES_PARCOURS>');
    expect(g1.toLowerCase()).not.toContain('fiche');
    const avec = g2Parties().filter((p) => p.includes('<TACHES_PARCOURS>'));
    expect(avec.length, 'exactement une partie du gabarit 2 porte <TACHES_PARCOURS>').toBe(1);
    expect(avec[0].startsWith('Rôle 3 ')).toBe(true);
  });

  // Mutation : retirer l’une des trois → rouge.
  it('S5. phase 5 : une tâche principale par page, validée avec la carte ; la trace : la phrase de D8 ; mode par défaut : pas de section à l’aveugle', () => {
    const p5 = fond(/^## Fondations — phase 5\s*$/);
    expect(p5).toContain('une tâche principale par page');
    expect(p5).toContain('avec la carte');
    expect(fond(/^## Fondations — la trace\s*$/)).toContain('aucune donnée d’usage : la synthèse ne s’appuie que sur la relecture');
    const mode = fond(/^## Fondations — mode par défaut\s*$/);
    expect(mode).toContain('n’écrit pas la section « Objectif lu à l’aveugle contre fiche »');
    expect(mode).toContain('« Usage »');
  });

  // Mutation : retirer la ligne du tableau des rôles → rouge.
  it('S6. § Fondations — les relecteurs : le rôle 3 joue « des tâches de la fiche du site qui traversent plusieurs pages »', () => {
    expect(fond(/^## Fondations — les relecteurs\s*$/)).toContain('des tâches de la fiche du site qui traversent plusieurs pages');
  });

  // Mutation : retirer la colonne de la section de la carte → rouge.
  it('S7. § Fondations — la carte : la colonne « Tâche principale »', () => {
    expect(fond(/^## Fondations — la carte des pages à refondre\s*$/)).toContain('« Tâche principale »');
  });
});

// SKILL-244 — fiabilité des constats dans les fondations (specs/skill-244.md, § Tests A1 à A3).
describe('SKILL-244 — fiabilité des constats dans les fondations', () => {
  const sansGras = (s) => s.replace(/\*\*/g, '');
  const fond = (re) => sansGras(fondation(re));
  const ligneDeChamp = (brut, nom) => {
    const g = extractSection(brut, /^## Gabarit 1\b/);
    expect(g, 'gabarit 1 introuvable').not.toBeNull();
    const l = g.split('\n').find((x) => x.startsWith(`- ${nom} :`));
    expect(l, `gabarit 1 : la ligne « ${nom} » manque`).toBeDefined();
    // Ligne comparée TELLE QUELLE : les placeholders (`<DOSSIER_REVUE>`) font partie du sens
    // de la ligne « Preuve » — les gommer (comme le cas 35 le fait pour « Écran(s) concerné(s) »)
    // laisserait passer un changement de dossier de référence fait d’un seul côté.
    return l.trim();
  };

  // Mutation : changer un mot de la ligne dans l’un des deux fichiers → rouge.
  it('A1. la ligne « Gravité » du gabarit 1 est identique à celle de steps/refonte-ecran-gabarits.md, et porte la définition', () => {
    const a = ligneDeChamp(gabaritsBrut(), 'Gravité');
    expect(a).toBe(ligneDeChamp(gabaritsRefonteBrut(), 'Gravité'));
    expect(a).toContain('empêche de faire ce pour quoi on est venu');
  });

  // Mutation : changer un mot de la ligne dans l’un des deux fichiers → rouge.
  it('A1b. la ligne « Preuve » du gabarit 1 est identique à celle de steps/refonte-ecran-gabarits.md, et porte la source', () => {
    const a = ligneDeChamp(gabaritsBrut(), 'Preuve');
    expect(a).toBe(ligneDeChamp(gabaritsRefonteBrut(), 'Preuve'));
    expect(a).toContain('chemin relatif à <DOSSIER_REVUE>');
    expect(a).toContain('quand le constat invoque une pratique');
  });

  // Mutation : retirer la citation de la phase 1, ou la phrase de la phase 2 → rouge.
  it('A2. § Fondations — phase 1 cite § La fiabilité des constats ; § Fondations — phase 2 porte « fondé sur un avis seul »', () => {
    expect(fond(/^## Fondations — phase 1\s*$/)).toContain('`steps/revue-commun.md`, § La fiabilité des constats');
    expect(fond(/^## Fondations — phase 2\s*$/)).toContain('fondé sur un avis seul');
  });

  // Mutation : retirer la puce → rouge.
  it('A3. § Fondations — mode par défaut : les colonnes d’appui et de gravité du gabarit 3, et « Non retrouvés », valent tels quels', () => {
    const s = fond(/^## Fondations — mode par défaut\s*$/);
    expect(s).toContain('« Appui »');
    expect(s).toContain('« Gravité retenue »');
    expect(s).toContain('« Non retrouvés »');
    expect(s).toContain('valent tels quels pour ce mode');
  });
});

// SKILL-245 (specs/skill-245.md, § Tests, cas 7) — le lecteur vierge de `--relire` est
// le dernier relecteur de revue d'écran lancé hors du socle : il prend lui aussi l'agent
// épinglé `relecteur-ecran`.
describe('SKILL-245 — la lecture vierge de --relire est un agent relecteur-ecran', () => {
  // Mutation : remettre `general-purpose` dans la phase 1 → rouge.
  it('7. § Phase 1 — Lecture vierge contient `relecteur-ecran` et pas `general-purpose`', () => {
    const s = section(/^## Phase 1 — Lecture vierge\s*$/);
    expect(s).toContain('Lance **un** agent `relecteur-ecran`');
    expect(s.includes('general-purpose')).toBe(false);
  });

  // Finding 1 (relecture de SKILL-245) : D1 vaut pour ce lancement hors socle — un agent
  // inconnu de la session est un arrêt d’anomalie, jamais un repli.
  // Mutation : retirer la phrase d’arrêt de la phase 1 → rouge.
  it('7b. § Phase 1 — Lecture vierge : un `relecteur-ecran` inconnu est un arrêt d’anomalie, sans repli', () => {
    const s = section(/^## Phase 1 — Lecture vierge\s*$/);
    expect(s).toContain('inconnu de la session');
    expect(s).toContain('arrêt d’anomalie');
    expect(s).toContain('relancer la session');
    expect(s).toContain('sans repli');
  });
});

// SKILL-247 (specs/skill-247.md, § Tests, cas 1 à 3) — la tâche servie et « L’emporte sur »
// dans les fondations, et leur format dans « Les formats ». Les chaînes attendues portent
// l'apostrophe typographique ’.
describe('SKILL-247 — tâche servie et « L’emporte sur » : le format et les fondations', () => {
  const sansGras = (s) => s.replace(/\*\*/g, '');
  const fond = (re) => sansGras(fondation(re));
  // Les puces de « Les mouvements », découpées sur le texte BRUT puis aplaties (le gras est
  // gardé : l'interdiction porte sur `**P<n> — `).
  const puces = () =>
    extractSection(skillBrut(), /^## Les mouvements/)
      .split(/\n- /)
      .map((p) => platir(p));

  // Mutation : retirer la puce des lignes du corps → rouge ; retirer l'interdiction de
  // commencer par `**P<n> — ` → rouge.
  it('1. « Les formats » : la puce des lignes du corps d’un principe neuf (deux formes, niveaux, contraintes)', () => {
    const puce = puces().find((p) => p.includes('Tâche servie :'));
    expect(puce, '« Les formats » : aucune puce ne porte « Tâche servie : »').toBeDefined();
    expect(puce).toContain('L’emporte sur :');
    expect(puce).toContain('aux niveaux site et famille seulement');
    expect(puce).toContain('ne commencent jamais par `**P<n> — `');
    expect(puce).toContain('un titre `P<n> — `');
    expect(puce).toContain('est une citation');
    expect(puce).toContain('aucune qualité nommée');
    expect(puce).toContain('Les règles déjà écrites ne sont pas réécrites');
  });

  // Mutation : retirer l'étendue d'une définition en liste → rouge.
  it('1b. « Les formats » : une définition en liste couvre l’élément et tous ses sous-éléments pour les mouvements', () => {
    const puce = puces().find((p) => p.includes('et tous ses sous-éléments'));
    expect(puce, '« Les formats » : l’étendue d’une définition en liste manque').toBeDefined();
    expect(puce).toContain('monter, descendre, fusionner, retirer, scinder');
    expect(puce).toContain('un enrichissement s’écrit après le dernier de ces sous-éléments');
    expect(puce).toContain('« Interdit : »');
  });

  // Mutation : retirer la phrase de la tâche ou celle de « L’emporte sur » de l'une des
  // deux phases → rouge. Le cas « un axe doit mordre » existant reste vert (trois choses).
  it('2. § Fondations — phase 2 et phase 3 : chacune porte la tâche servie et « L’emporte sur »', () => {
    for (const re of [/^## Fondations — phase 2\s*$/, /^## Fondations — phase 3\s*$/]) {
      const s = fond(re);
      expect(s, `${re} : « tâche » manque`).toContain('tâche');
      expect(s, `${re} : « L’emporte sur » manque`).toContain('L’emporte sur');
    }
    const p2 = fond(/^## Fondations — phase 2\s*$/);
    expect(p2).toContain('n’ajoutent pas une quatrième condition');
    const mordre = fond(/^## Fondations — un axe doit mordre\s*$/);
    expect(mordre).toContain('Un axe proposé porte trois choses');
    expect(mordre).not.toContain('quatre choses');
  });

  // Mutation : retirer le renvoi à « Les formats » de l'un des deux artefacts → rouge.
  it('3. § Fondations — phase 5 : la règle du site et les règles de famille s’écrivent avec les lignes de « Les formats »', () => {
    const s = fond(/^## Fondations — phase 5\s*$/);
    expect(s).toContain('« Les formats »');
    expect((s.match(/avec ses lignes/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});
