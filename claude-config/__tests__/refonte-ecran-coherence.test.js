// Cohérence de `/refonte-ecran` — SKILL-199 (specs/skill-199.md, § Tests,
// `refonte-ecran-coherence.test.js`, cas 1 à 12 ; les cas 13 à 18 portent les
// clauses de D1, D3, D4, D7, D8, D9, D10 et D11 que la spec énonce sans les
// lister parmi les douze).
//
// Nommé d'après son SUJET : le skill global de refonte d'écran
// (`commands/refonte-ecran.md`) et ses gabarits
// (`steps/refonte-ecran-gabarits.md`). C'est de la PROSE gardée par des
// locutions : chaque test documente en commentaire la mutation qui le fait
// rougir, comme les autres gardes du dépôt.
//
// ⛔ Les locutions sont cherchées sur le texte APLATI (`platir`) : la prose du
// dépôt est enroulée à la main, et un point d'enroulement ne doit pas faire
// rougir une assertion de contenu.

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readNormalized, platir, extractSection, bashBlockContaining } from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const SKILL = 'commands/refonte-ecran.md';
const GABARITS = 'steps/refonte-ecran-gabarits.md';
// SKILL-242 : la barrière et le lancement des relecteurs, l'accès au site et les
// écrans de référence ont déménagé dans le socle commun aux deux skills de revue
// d'écran. Les assertions qui gardaient ces clauses dans la commande les gardent
// dans leur nouveau domicile, section par section (`communSection`).
const COMMUN = 'steps/revue-commun.md';

const skillBrut = () => readNormalized(REPO_ROOT, SKILL);
const skill = () => platir(skillBrut());
const gabaritsBrut = () => readNormalized(REPO_ROOT, GABARITS);
const communBrut = () => readNormalized(REPO_ROOT, COMMUN);

// Une section `## <titre>` du fichier commun, rendue brute ; `null` en rouge EXPLICITE.
function communSectionBrute(titre) {
  const re = new RegExp(`^## ${titre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`);
  const s = extractSection(communBrut(), re);
  expect(s, `${COMMUN} : section « ## ${titre} » introuvable.`).not.toBeNull();
  return s;
}
const communSection = (titre) => platir(communSectionBrute(titre));

// Les sections du skill sont des `## ` ; `extractSection` rend le corps jusqu'au
// prochain `## `. Une section introuvable rend `null` : on la transforme en
// rouge EXPLICITE, jamais en chaîne vide qui passerait tous les `includes`.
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

describe('SKILL-199 — le skill existe et porte le tableau des phases (D2)', () => {
  // Mutation : retirer la ligne de la phase 3.5 du tableau → rouge. C'est la
  // phase née d'un raté (§ Problème) : la perdre en silence est le défaut que
  // le ticket existe pour empêcher.
  it('1. commands/refonte-ecran.md existe et son tableau a une ligne par phase, chacune avec un arrêt', () => {
    expect(fs.existsSync(path.join(REPO_ROOT, SKILL)), `${SKILL} est absent.`).toBe(true);
    const lignes = lignesDeTableau(skillBrut());
    const entete = lignes.find((c) => c[0].toLowerCase() === 'phase');
    expect(entete, 'tableau des phases : ligne d’en-tête « Phase » introuvable').toBeDefined();
    const iArret = entete.findIndex((c) => c.toLowerCase() === 'arrêt');
    expect(iArret, 'tableau des phases : colonne « Arrêt » introuvable').toBeGreaterThan(0);
    for (const phase of ['0', '1', '2', '3', '3.5', '4', '5']) {
      const ligne = lignes.find((c) => c[0] === phase);
      expect(ligne, `tableau des phases : la ligne de la phase ${phase} manque`).toBeDefined();
      expect(
        (ligne[iArret] ?? '').length,
        `tableau des phases : la phase ${phase} n’a pas de cellule d’arrêt`
      ).toBeGreaterThan(0);
    }
  });

  // Mutation : retirer la phrase → rouge.
  it('2. le skill énonce qu’il ne passe jamais seul à la phase suivante', () => {
    expect(skill()).toContain('ne passe jamais seul à la phase suivante');
  });

  // Mutation : remplacer « phase 2 » par « phase 3 » dans la clause → rouge.
  it('3. le mode --audit est déclaré et le skill s’arrête après la phase 2', () => {
    const t = skill();
    expect(t).toContain('/refonte-ecran <écran> --audit');
    expect(t).toContain('s’arrête après la phase 2');
  });
});

describe('SKILL-199 — les huit rôles (D4 ; le rôle 8 par SKILL-272)', () => {
  // Le tableau des rôles se reconnaît à sa colonne « Lit les règles ? » : celui
  // des phases porte aussi des lignes dont la première cellule est un chiffre.
  const rows = () => {
    const toutes = lignesDeTableau(skillBrut());
    const iEntete = toutes.findIndex((c) => (c[2] ?? '').toLowerCase().includes('lit les règles'));
    expect(iEntete, 'tableau des rôles : colonne « Lit les règles ? » introuvable').toBeGreaterThan(-1);
    const out = [];
    for (const c of toutes.slice(iEntete + 1)) {
      if (/^-+$/.test(c[0].replace(/[:\s]/g, ''))) continue;
      if (!/^[1-8]$/.test(c[0])) break;
      out.push(c);
    }
    return out;
  };

  // Mutation : marquer le rôle 1 « ✅ oui » dans le tableau des rôles → rouge.
  // SKILL-272 (Tests 5) : le tableau va de 1 à 8, le rôle 8 s'appelle « accessibilité »
  // et ne lit pas les règles (D4). Mutation : marquer le rôle 8 « ✅ oui » → rouge.
  it('4. les huit rôles sont nommés, et seuls les rôles 3 et 4 lisent les règles', () => {
    const lignes = rows();
    expect(lignes.map((c) => c[0])).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
    const noms = lignes.map((c) => c[1].replace(/\*/g, '').toLowerCase());
    for (const attendu of [
      'regard vierge',
      'recherche',
      'conformité',
      'avocat du diable',
      'concurrent a',
      'concurrent b',
      'inspection par parcours',
      'accessibilité',
    ]) {
      expect(noms.some((n) => n.includes(attendu)), `rôle « ${attendu} » absent du tableau`).toBe(true);
    }
    const lisentLesRegles = lignes.filter((c) => /oui/i.test(c[2])).map((c) => c[0]);
    expect(lisentLesRegles).toEqual(['3', '4']);
    const neLisentPas = lignes.filter((c) => /non/i.test(c[2])).map((c) => c[0]);
    expect(neLisentPas).toEqual(['1', '2', '5', '6', '7', '8']);
  });

  // Mutation : retirer « Sans règle écrite … rôles 3 et 4 sont retirés » → rouge.
  it('15. sans règle écrite les rôles 3 et 4 sont retirés ; sans référence du domaine les rôles 5 et 6', () => {
    const t = skill();
    expect(t).toMatch(/Sans règle écrite[^.]*rôles 3 et 4 sont retirés/);
    expect(t).toMatch(/Sans référence du domaine[^.]*rôles 5 et 6 sont retirés/);
    expect(t, 'la liste retenue doit DIRE ce qui est retiré').toMatch(/la liste le dit/);
  });
});

describe('SKILL-199 — la barrière des relecteurs vierges (D5)', () => {
  // Mutation : remplacer `os.tmpdir()` par un chemin du projet — dans la phrase
  // de la barrière ET dans la commande qui résout le chemin — → rouge.
  //
  // ⚠️ La locution `os.tmpdir()` figure AUSSI ailleurs (§ Trace dans le dépôt :
  // « Les deux dossiers de `os.tmpdir()` servent au travail »). Un `toContain` nu
  // sur tout le texte resterait donc vrai après la mutation : on cible la phrase
  // de la barrière et un bloc `bash` de résolution, qui s'écrit
  // `require('os').tmpdir()` et ne contient pas la locution. Deux blocs en
  // contiennent (<DOSSIER_REVUE>, puis `-orchestration`) : `bashBlockContaining`
  // rend le PREMIER, celui de <DOSSIER_REVUE> — l'ordre des deux blocs compte.
  //
  // SKILL-242 : le principe, sa raison et le critère sont dans le socle commun
  // (§ La barrière des relecteurs vierges) ; la commande garde le bloc `bash` de
  // résolution et le renvoi. La raison est reformulée par D3 (« la maquette » →
  // « ce que le relecteur lit », valable aussi pour les règles que lit `/axes-site`).
  // Mutations supplémentaires : retirer le renvoi de la commande → rouge ; remettre
  // « couvrent la maquette » dans le socle → rouge (la locution générique manque).
  it('5. le dossier de revue est résolu sous os.tmpdir(), hors de tout dépôt, et le skill dit pourquoi', () => {
    const t = skill();
    const c = communSection('La barrière des relecteurs vierges');
    expect(c).toContain('sous le dossier temporaire du système (`os.tmpdir()`)');
    const commande = bashBlockContaining(skillBrut(), "require('os').tmpdir()");
    expect(commande, 'la commande qui résout le dossier de revue doit passer par os.tmpdir()').not.toBeNull();
    expect(commande).not.toContain('process.cwd()');
    expect(c).toContain('hors de tout dépôt');
    // La raison : une règle dont les `paths:` couvrent ce que le relecteur lit
    // s'injecterait chez un relecteur censé être vierge.
    expect(c).toMatch(/`paths:` couvrent ce que le relecteur lit/);
    expect(c).toMatch(/s’injecterait chez un relecteur/);
    expect(t).toContain('`steps/revue-commun.md`, § La barrière des relecteurs vierges');
  });

  // Mutation (une par clause) : retirer « tous dans un seul message » ; retirer
  // l'interdit du panneau partagé ; retirer l'interdit de la bannière → rouge.
  //
  // SKILL-242 : ces trois clauses vivent dans le socle commun (§ Le lancement des
  // relecteurs), la commande y renvoie. Mutation supplémentaire : retirer le renvoi
  // de la commande → rouge.
  it('6. relecteurs lancés dans un seul message ; ni panneau de navigateur partagé ni bannière de cookies', () => {
    const c = communSection('Le lancement des relecteurs');
    expect(c).toContain('tous dans un seul message');
    expect(c).toContain('jamais un panneau de navigateur partagé');
    expect(c).toContain('n’accepte aucune bannière de cookies');
    expect(skill()).toContain('`steps/revue-commun.md`, § Le lancement des relecteurs');
  });
});

describe('SKILL-199 — la phase 3.5 n’admet pas de « question ouverte » (D6)', () => {
  // Mutation : ajouter `question ouverte` à la ligne des statuts → rouge.
  it('7. la phase 3.5 énumère les quatre statuts et dit qu’il n’y en a pas de cinquième', () => {
    const s = section(/^## Phase 3\.5\b/);
    const ligne = skillBrut()
      .split('\n')
      .find((l) => /^\*\*Statuts\*\*/.test(l.trim()) || /^- \*\*Statuts\*\*/.test(l.trim()));
    expect(ligne, 'phase 3.5 : la ligne « **Statuts** » manque').toBeDefined();
    const jetons = [...ligne.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    expect(jetons).toEqual(['respecté', 'partiel', 'violé', 'absent']);
    expect(s).toContain('pas de cinquième statut');
  });
});

describe('SKILL-199 — trois niveaux de règles, numéros figés (D7)', () => {
  // Mutation : retirer « on ne renumérote jamais » → rouge.
  it('8. la numérotation est figée et le prochain numéro se constate sur l’ensemble des règles du projet', () => {
    const t = skill();
    expect(t).toContain('on ne renumérote jamais');
    expect(t).toContain('ensemble des règles du projet');
    expect(t).toContain('jamais retenu d’avance');
    // SKILL-204 (D5) : le prochain numéro se prend au verbe `prochain` du
    // script, plus à un grep — qui ne voyait pas les règles non commitées des
    // autres worktrees. Mutation : remettre « un grep des `P<n>` » → rouge.
    expect(t, 'le prochain numéro se prend au verbe `prochain` du script').toContain('verbe `prochain`');
    expect(t, 'le script est nommé par son chemin').toContain('tools/axes-site/regles.mjs');
    expect(t, 'le grep des `P<n>` est remplacé, pas conservé').not.toMatch(/grep des `P<n>`/);
  });

  // SKILL-204, cas 22. Mutation : retirer `verifier` du récap de fin → rouge.
  it('44. (SKILL-204, cas 22) § Les règles cite le verbe `prochain` et le chemin du script ; le récap de fin cite `verifier`', () => {
    const regles = section(/^## Les règles\b/);
    expect(regles).toContain('verbe `prochain`');
    expect(regles).toContain('tools/axes-site/regles.mjs');
    expect(regles).not.toMatch(/grep des `P<n>`/);
    const phase5 = section(/^## Phase 5\b/);
    expect(phase5, '§ Phase 5 : le numéro vient de `prochain`').toContain('`prochain`');
    expect(phase5).not.toMatch(/grep des `P<n>`/);
    const recap = section(/^## Récap de fin\b/);
    expect(recap).toContain('`verifier`');
  });

  // Mutation : retirer « propose de remonter » → rouge. Déplacer l'exemple « tout
  // ce qui affiche des cartes » de la famille vers l'écran (la parenthèse après
  // « l'écran ») → rouge : c'est l'exemple d'une FAMILLE (§ Problème, D7), et le
  // lire comme un écran brouille la hiérarchie dont dépendent les remontées.
  it('16. le skill lit les trois niveaux en phase 2 et propose de remonter un principe répété', () => {
    const t = skill();
    expect(t).toContain(
      'le site, une famille de fonctionnalités (par exemple tout ce qui affiche des cartes), l’écran'
    );
    expect(t).toContain('propose de remonter');
  });
});

describe('SKILL-199 — règle, registre, trace (D8, D9)', () => {
  // Mutation (une par clause) : retirer « n’ouvre aucun ticket » ; retirer
  // « ne commite pas » → rouge.
  it('9. le skill n’ouvre aucun ticket et ne commite pas', () => {
    const t = skill();
    expect(t).toContain('n’ouvre aucun ticket');
    expect(t).toContain('ne commite pas');
  });

  // Mutation : retirer les `paths:` de la règle, ou la mention de ce qui est
  // refusé dans le registre → rouge.
  it('17. la règle porte le quoi (paths:), le registre le pourquoi daté avec ce qui a été refusé', () => {
    const s = section(/^## Phase 5\b/);
    expect(s).toContain('`paths:`');
    expect(s).toContain('decisions.md');
    for (const marque of ['✅', '❌', '🔎', '🎫']) {
      expect(s, `phase 5 : la marque ${marque} du registre manque`).toContain(marque);
    }
    expect(s).toMatch(/ce qui a été \*\*refusé\*\*/);
  });

  // Mutation : retirer `mesures.json` de la liste de la trace → rouge.
  it('18. la trace dans le dépôt liste ses fichiers et exclut les captures propres à chaque relecteur', () => {
    const s = section(/^## Trace dans le dépôt\b/);
    for (const f of [
      'parametres.md',
      'synthese.md',
      'decisions.md',
      'mesures.json',
      'retours/',
      'JPEG',
    ]) {
      expect(s, `trace : « ${f} » manque`).toContain(f);
    }
    expect(s).toMatch(/captures que chaque relecteur fait pour lui-même ne sont \*\*pas\*\* copiées/);
  });
});

describe('SKILL-199 — arguments et question d’entrée (D1, D3)', () => {
  // Mutation : retirer la ligne d'usage ou « ne devine jamais l'écran » → rouge.
  it('13. un drapeau inconnu ou un argument manquant échoue avec la ligne d’usage ; l’écran n’est jamais deviné', () => {
    const t = skill();
    // SKILL-248 (D2, cas 1) : la ligne d'usage nomme aussi `--controle`, exclusif de
    // `--audit`. SKILL-272 (Tests 1) : elle nomme `--maquette <fichier>` en troisième.
    // Mutation : remettre `[--audit | --controle]` seul → rouge.
    expect(t).toContain('✗ Usage : /refonte-ecran <écran> [--audit | --controle | --maquette <fichier>]');
    expect(t).toMatch(/drapeau inconnu/);
    expect(t).toContain('ne devine jamais l’écran');
  });

  // Mutation : retirer l'un des cinq paramètres de la liste → rouge.
  it('14. la question d’entrée présente en un bloc les cinq paramètres, le dossier des revues et la liste des relecteurs, avant la phase 0', () => {
    const s = section(/^## Question d’entrée\b/);
    for (const p of [
      'écran visé',
      'écrans de référence',
      'références du domaine',
      'emplacement des règles',
      'données réelles',
      'dossier des revues',
      'liste des relecteurs',
      'parametres.md',
    ]) {
      expect(s, `question d’entrée : « ${p} » manque`).toContain(p);
    }
    const brut = skillBrut();
    expect(
      brut.search(/^## Question d’entrée\b/m),
      'la question d’entrée doit précéder la phase 0'
    ).toBeLessThan(brut.search(/^## Phase 0\b/m));
  });
});

describe('SKILL-199 — les leçons sont des consignes au point où elles s’appliquent (D11)', () => {
  // Mutation : retirer `mesures.json` de la phase 0 → rouge.
  it('19. mesurer plutôt qu’estimer — phase 0', () => {
    const s = section(/^## Phase 0\b/);
    expect(s).toContain('`mesures.json`');
    expect(s).toContain('jamais d’une estimation');
  });

  // Mutation : retirer « données réelles » ou « maquette ou une mini-maquette »
  // de la phase 3 → rouge.
  it('20. maquettes sur données réelles ; montrer plutôt que décrire — phase 3', () => {
    const s = section(/^## Phase 3 —/);
    expect(s).toContain('données réelles');
    expect(s).toContain('maquette ou une mini-maquette');
  });

  // Mutation : retirer « avant que l’utilisateur acte » de la phase 4 → rouge.
  it('21. challenger avant d’accepter — phase 4', () => {
    const s = section(/^## Phase 4\b/);
    expect(s).toContain('avis de l’agent');
    expect(s).toContain('avant que l’utilisateur acte');
  });
});

describe('SKILL-199 — chemins et gabarits (D10)', () => {
  // Mutation : renommer le gabarit → rouge.
  it('10. chaque chemin steps/ ou tools/ cité par le skill existe dans le dépôt', () => {
    const cites = new Set(
      [...skillBrut().matchAll(/\b((?:steps|tools)\/[A-Za-z0-9_./-]+\.(?:md|mjs|json|js))/g)].map(
        (m) => m[1]
      )
    );
    expect(cites.has(GABARITS), `${SKILL} ne cite pas ${GABARITS}`).toBe(true);
    expect(
      cites.has('tools/refonte-ecran/captures.mjs'),
      `${SKILL} ne cite pas le script de captures`
    ).toBe(true);
    for (const c of cites) {
      expect(fs.existsSync(path.join(REPO_ROOT, c)), `${SKILL} cite ${c}, absent du dépôt`).toBe(true);
    }
  });

  // Mutation : retirer le titre du registre → rouge.
  it('11. les gabarits portent les cinq gabarits de D10, un titre chacun', () => {
    const g = gabaritsBrut();
    const titres = [
      [/^## Gabarit 1 — Brief commun et format de rendu$/m, 'brief et format de rendu'],
      // SKILL-272 (Tests 3) : le rôle 8 porte le titre à « huit rôles ».
      [/^## Gabarit 2 — Consignes des huit rôles$/m, 'consignes des huit rôles'],
      [/^## Gabarit 3 — Synthèse$/m, 'synthèse'],
      [/^## Gabarit 4 — Registre des décisions$/m, 'registre'],
      [/^## Gabarit 5 — Exigences de l’outil de maquette$/m, 'exigences de l’outil de maquette'],
    ];
    for (const [re, nom] of titres) {
      expect(re.test(g), `${GABARITS} : le titre du gabarit « ${nom} » manque`).toBe(true);
    }
  });

  // Mutation : retirer le titre « Rôle 5 » → rouge. SKILL-272 (Tests 6) : la liste va
  // de 1 à 8 ; mutation : retirer le titre « Rôle 8 » → rouge.
  it('22. le gabarit des consignes porte un titre par rôle, 1 à 8', () => {
    const s = extractSection(gabaritsBrut(), /^## Gabarit 2\b/);
    expect(s, 'gabarit 2 introuvable').not.toBeNull();
    const numeros = [...s.matchAll(/^### Rôle ([1-8]) — /gm)].map((m) => m[1]);
    expect(numeros).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
  });

  // Mutation : retirer le champ « Gravité » du format de rendu → rouge.
  it('23. le format de rendu obligatoire porte les six champs', () => {
    const s = platir(extractSection(gabaritsBrut(), /^## Gabarit 1\b/) ?? '');
    for (const champ of ['Thème', 'Constat', 'Preuve', 'Gravité', 'Proposition', 'Écran(s) concerné(s)']) {
      expect(s, `format de rendu : le champ « ${champ} » manque`).toContain(`- ${champ} :`);
    }
  });

  // Mutation : retirer « échelle » du gabarit 5 → rouge.
  it('24. les exigences de l’outil de maquette nomment la bascule d’écran, de lecteur, la mesure et l’échelle', () => {
    const s = platir(extractSection(gabaritsBrut(), /^## Gabarit 5\b/) ?? '').toLowerCase();
    for (const e of [
      'bascule d’écran',
      'bascule de lecteur',
      'premier élément utile',
      'échelle',
    ]) {
      expect(s, `gabarit 5 : « ${e} » manque`).toContain(e);
    }
  });
});

describe('SKILL-199 — l’ordre des fichiers du dossier de revue entre les phases (reprise de revue)', () => {
  // Les rôles 3 et 4 relisent la prod dès la phase 1 (D4) et leur consigne
  // leur fait lire `regles-et-choix.md` : le fichier doit exister AVANT le
  // lancement de la phase 1, pas seulement en phase 3.5.
  // Mutation : retirer l'écriture de `regles-et-choix.md` de la phase 1, ou la
  // placer après « lance les relecteurs » → rouge.
  it('25. la phase 1 écrit regles-et-choix.md AVANT de lancer les relecteurs', () => {
    const s = section(/^## Phase 1\b/);
    const iRegles = s.indexOf('regles-et-choix.md');
    const iLance = s.search(/lance les relecteurs/i);
    expect(iRegles, 'phase 1 : regles-et-choix.md n’est pas écrit').toBeGreaterThan(-1);
    expect(iLance, 'phase 1 : « lance les relecteurs » introuvable').toBeGreaterThan(-1);
    expect(iRegles, 'phase 1 : regles-et-choix.md doit précéder le lancement').toBeLessThan(iLance);
  });

  // Les consignes écrivent toutes dans `retours/<n>-<rôle>.md` : la phase 3.5
  // (rôle 3) et la phase 4 réécriraient le rapport de la phase 1, et la trace
  // présenterait le rapport sur la maquette comme celui de l'existant.
  // Mutation : retirer l'archivage de la phase 1, ou celui des rapports de la 3.5 → rouge.
  // SKILL-245 (cas réécrit, nommé au message de commit) : la garde sur
  // `retours/existant/` nu ne tenait plus (le rangement va dans
  // `<DOSSIER_ORCHESTRATION>`), et la 3.5 compte deux rapports, `-a` et `-b`.
  it('26. les rapports de la phase 1 sont rangés à la fin de la phase 1, ceux de la 3.5 sous leurs propres noms', () => {
    const p1 = section(/^## Phase 1\b/);
    expect(p1).toContain('`<DOSSIER_ORCHESTRATION>/retours/existant/`');
    expect(p1).toContain('`synthese-existant.md`');
    const p35 = section(/^## Phase 3\.5\b/);
    expect(p35).toContain('`retours/conformite-3-5-a.md`');
    expect(p35).toContain('`retours/conformite-3-5-b.md`');
    const p4 = section(/^## Phase 4\b/);
    expect(p4, 'phase 4 : le rangement des rapports de la phase 1 est fait en phase 1').not.toMatch(
      /range les rapports de la phase 1/
    );
  });

  // Les consignes décrivent l'objet relu par un trou, pas par « la maquette » :
  // en phase 1 il s'agit de la page existante.
  // Mutation : réintroduire « la maquette » dans une consigne de rôle, ou retirer
  // la déclaration du trou → rouge.
  it('27. les consignes des rôles ne disent pas « maquette » en dur ; le trou <OBJET> est déclaré', () => {
    const g = gabaritsBrut();
    const consignes = extractSection(g, /^## Gabarit 2\b/);
    expect(consignes, 'gabarit 2 introuvable').not.toBeNull();
    expect(consignes.match(/maquette/gi) ?? [], 'gabarit 2 : « maquette » en dur').toEqual([]);
    expect(consignes).toContain('<OBJET>');
    const entete = g.slice(0, g.indexOf('## Gabarit 1'));
    expect(entete, 'en-tête : le trou <OBJET> n’est pas déclaré').toContain('`<OBJET>`');
    expect(skill()).toContain('`<OBJET>`');
  });

  // Mutation : retirer la précision `file://` de la phase 4, ou celle du dossier
  // de la configuration en phase 0 → rouge.
  it('28. la phase 4 dit que l’adresse de la maquette est une URL file:// ; la sortie se résout depuis le dossier de la configuration', () => {
    expect(section(/^## Phase 4\b/)).toContain('`file://`');
    expect(section(/^## Phase 0\b/)).toContain('dossier du fichier de configuration');
  });
});

describe('SKILL-199 — le skill est générique (D1, D10)', () => {
  const NOMS_PROPRES = ['D:/', 'Beorn', 'deck-review'];

  // Mutation : réintroduire `D:/tmp/deck-review` dans un gabarit → rouge.
  it('12. aucun nom propre au projet d’origine ne subsiste hors de son marquage comme exemple', () => {
    for (const [fichier, brut] of [
      [SKILL, skillBrut()],
      [GABARITS, gabaritsBrut()],
    ]) {
      for (const nom of NOMS_PROPRES) {
        expect(brut.includes(nom), `${fichier} contient « ${nom} »`).toBe(false);
      }
    }
    // Les concurrents du projet d'origine : jamais dans les gabarits ; dans le
    // skill, seulement sur une ligne qui se déclare EXEMPLE.
    expect(/Moxfield|Archidekt/.test(gabaritsBrut()), `${GABARITS} nomme un concurrent`).toBe(false);
    const horsExemple = skillBrut()
      .split('\n')
      .filter((l) => /Moxfield|Archidekt/.test(l) && !/exemple/i.test(l));
    expect(horsExemple, `${SKILL} nomme un concurrent hors d’un exemple`).toEqual([]);
  });
});

describe('SKILL-201 — le dossier de revue ne porte que ce que lit un relecteur', () => {
  const ORCH = '<DOSSIER_ORCHESTRATION>';

  // A. Mutation : retirer la phrase du critère (« Le critère est qui écrit le
  // fichier et pour qui ») → rouge.
  it('29. § Les relecteurs : un bloc bash résout <DOSSIER_ORCHESTRATION> sous os.tmpdir() (suffixe -orchestration) et le critère est énoncé', () => {
    const commande = bashBlockContaining(skillBrut(), "'-orchestration'");
    expect(commande, 'aucun bloc bash ne résout le dossier d’orchestration').not.toBeNull();
    expect(commande).toContain("require('os').tmpdir()");
    // SKILL-242 : le critère vit dans le socle commun (§ La barrière des relecteurs vierges).
    expect(communSection('La barrière des relecteurs vierges')).toContain(
      'Le critère est qui écrit le fichier et pour qui, pas sa sensibilité estimée'
    );
  });

  // B. Mutation : remplacer <DOSSIER_ORCHESTRATION> par <DOSSIER_REVUE> dans la
  // phrase qui écrit parametres.md → rouge.
  it('30. § Question d’entrée : parametres.md s’écrit dans <DOSSIER_ORCHESTRATION>', () => {
    expect(section(/^## Question d’entrée\b/)).toContain(`dans \`parametres.md\` de \`${ORCH}\``);
  });

  // C. Mutation : rendre la sortie relative (`captures/`) → rouge.
  it('31. § Phase 0 : config.json dans <DOSSIER_ORCHESTRATION>, sortie absolue <DOSSIER_REVUE>/captures/', () => {
    const s = section(/^## Phase 0\b/);
    expect(s).toContain(`(\`config.json\` dans \`${ORCH}\`)`);
    expect(s).toContain('sortie absolue `<DOSSIER_REVUE>/captures/`');
  });

  // D. Mutation : rendre la sortie relative (`captures-maquette/`) → rouge.
  it('32. § Phase 4 : sortie absolue <DOSSIER_REVUE>/captures-maquette/', () => {
    expect(section(/^## Phase 4\b/)).toContain('sortie absolue `<DOSSIER_REVUE>/captures-maquette/`');
  });

  // E. Mutation : retirer le préfixe <DOSSIER_ORCHESTRATION>/ de la ligne « Fichier » du gabarit 2
  // (`Fichier `consignes-relecteurs.md``) → rouge. ⚠️ Ne PAS la remettre sous <DOSSIER_REVUE>/ :
  // ce texte est précisément celui que la garde négative du cas 36 détecte, deux cas rougiraient.
  it('33. gabarits : l’en-tête déclare <DOSSIER_ORCHESTRATION> ; les gabarits 2, 3 et 4 écrivent sous lui', () => {
    const g = gabaritsBrut();
    expect(g.slice(0, g.indexOf('## Gabarit 1')), 'en-tête : trou non déclaré').toContain(`\`${ORCH}\``);
    for (const [titre, fichier] of [
      [/^## Gabarit 2\b/, 'consignes-relecteurs.md'],
      [/^## Gabarit 3\b/, 'synthese.md'],
      [/^## Gabarit 4\b/, 'decisions.md'],
    ]) {
      const s = extractSection(g, titre);
      expect(s, `${titre} introuvable`).not.toBeNull();
      expect(platir(s), `${fichier} doit être sous ${ORCH}`).toContain(`Fichier \`${ORCH}/${fichier}\``);
    }
  });

  // F. Mutation : retirer <DOSSIER_ORCHESTRATION> de la phrase de synthese-existant.md → rouge.
  it('34. § Phase 1 : synthese-existant.md s’écrit dans <DOSSIER_ORCHESTRATION>', () => {
    expect(section(/^## Phase 1\b/)).toContain(`écris \`synthese-existant.md\` dans \`${ORCH}\``);
  });

  // G. Mutation : retirer la mention de <DOSSIER_ORCHESTRATION> de la trace → rouge.
  it('35. § Trace dans le dépôt : la copie part des deux dossiers', () => {
    expect(section(/^## Trace dans le dépôt\b/)).toContain(`copié depuis \`<DOSSIER_REVUE>\` et \`${ORCH}\``);
  });

  // H. Garde négative. Mutation : ajouter « `<DOSSIER_REVUE>/parametres.md` » dans la trace → rouge.
  it('36. aucun fichier d’orchestration n’est désigné sous <DOSSIER_REVUE>/', () => {
    for (const [fichier, brut] of [
      [SKILL, skillBrut()],
      [GABARITS, gabaritsBrut()],
    ]) {
      const trouves = brut.match(/<DOSSIER_REVUE>\/(parametres|consignes-relecteurs|config|synthese|decisions)/g) ?? [];
      expect(trouves, `${fichier} place un fichier d’orchestration sous <DOSSIER_REVUE>/`).toEqual([]);
    }
  });
});

// SKILL-242 : les quatre régimes et le paragraphe de recalcul vivent dans le socle
// commun (§ Les écrans de référence), assertions inchangées ; la question d'entrée
// de la commande y renvoie (`puces`, ci-dessous).
describe('SKILL-200 — les écrans de référence viennent de la règle du site', () => {
  const entree = () => communSection('Les écrans de référence');

  // A. Mutation : retirer la phrase du régime 1 (« liste proposée **est** celle que la règle du site déclare ») → rouge.
  it('37. régime 1 : la liste est celle de la règle du site, entière, et la question cite le fichier et la section', () => {
    const s = entree();
    expect(s).toContain('liste proposée **est** celle que la règle du site déclare, entière');
    expect(s).toContain('question d’entrée cite le fichier et la section d’où elle la tient');
  });

  // B. Mutation : retirer la phrase du régime 2 (« ne fournit plus les écrans ») → rouge.
  it('38. régime 2 : une revue précédente ne fournit plus les écrans quand la règle en déclare, et l’écart se nomme', () => {
    const s = entree();
    expect(s).toContain('ne fournit plus les écrans');
    expect(s).toContain('nomme l’écart');
  });

  // C. Mutation : retirer la phrase du régime 3 (« aucune règle du site n’en déclare ») → rouge.
  it('39. régime 3 : sans règle du site qui en déclare, le repli s’applique et la question le dit', () => {
    const s = entree();
    expect(s).toContain('Sans règle du site qui déclare des écrans de référence, le repli s’applique');
    expect(s).toContain('dis qu’aucune règle du site n’en déclare');
  });

  // D. Mutation : retirer la phrase du régime 4 (« écris dans `parametres.md` l’écran retiré ») → rouge.
  it('40. régime 4 : parametres.md porte la source de la liste et chaque écran de la règle retiré, avec sa raison', () => {
    const s = entree();
    expect(s).toContain('un écran de la règle que la réponse retire s’écrit dans `parametres.md`');
    expect(s).toContain('avec la raison donnée');
    expect(s).toContain('à côté de la source de la liste');
  });

  // E. Mutation : retirer la phrase de recalcul (« recalcule la liste des écrans ») → rouge.
  it('41. une réponse qui corrige l’emplacement des règles refait lire la règle du site avant les paramètres retenus', () => {
    const s = entree();
    expect(s).toContain('la réponse corrige l’emplacement des règles');
    expect(s).toContain('recalcule la liste des écrans');
  });

  // SKILL-242. Mutations : retirer le renvoi de l'une des deux puces → rouge ; recopier
  // « Préséance sur une revue précédente » ou `etatSession` dans la question d'entrée → rouge.
  it('42b. § Question d’entrée : les puces « écrans de référence » et « accès » renvoient au socle commun sans le recopier', () => {
    const brut = extractSection(skillBrut(), /^## Question d’entrée\b/);
    expect(brut, `${SKILL} : § Question d’entrée introuvable.`).not.toBeNull();
    // Chaque renvoi est cherché dans SA puce, pas dans toute la section : « Propose des
    // valeurs » cite aussi les deux sections et ne garderait pas le renvoi de la puce.
    const puce = (debut, fin) => {
      const i = brut.indexOf(debut);
      const j = brut.indexOf(fin);
      expect(i, `puce « ${debut} » introuvable`).toBeGreaterThanOrEqual(0);
      expect(j, `puce suivante « ${fin} » introuvable`).toBeGreaterThan(i);
      return platir(brut.slice(i, j));
    };
    expect(puce('- les **écrans de référence**', '- les **références du domaine**')).toContain(
      '`steps/revue-commun.md`, § Les écrans de référence'
    );
    expect(puce('- l’**accès** au site', '- la **règle de marque**')).toContain(
      '`steps/revue-commun.md`, § L’accès au site'
    );
    const s = platir(brut);
    expect(s, 'les régimes sont recopiés dans la commande').not.toContain('Préséance sur une revue précédente');
    expect(s, 'la puce d’accès est recopiée dans la commande').not.toContain('etatSession');
  });
});

describe('SKILL-202 — l’écran retiré est lu par les rôles 3 et 4', () => {
  // A. Mutation : remettre la fin de phrase d’avant (« — les relecteurs qui lisent la règle
  // ne le découvrent pas en phase 4 ») à la place du renvoi → rouge.
  it('42. § Question d’entrée, régime 4 : la promesse renvoie à regles-et-choix.md', () => {
    const s = section(/^## Question d’entrée\b/);
    expect(s).toContain('les relecteurs le lisent dans `regles-et-choix.md`, que la phase 1 écrit');
    expect(s).not.toContain('ne le découvrent pas en phase 4');
  });

  // B. Mutation : retirer de la phase 1 la mention des écrans retirés à la question d’entrée → rouge.
  it('43. § Phase 1 : regles-et-choix.md porte aussi les écrans retirés à la question d’entrée, avec leur raison', () => {
    expect(section(/^## Phase 1\b/)).toContain('les écrans de la règle retirés à la question d’entrée, avec leur raison');
  });
});

// SKILL-206 (specs/skill-206.md, § Tests, cas 44 à 49 de la spec). Le cas 44 de
// la spec est déjà pris par SKILL-204 (cas 22) : les cas de ce ticket sont
// décalés d'un rang, 45 à 50 ci-dessous (la spec prévoit ce décalage). Le cas 50
// de la spec (axes-site) devient le 51 de `axes-site-coherence.test.js`.
describe('SKILL-206 — un niveau proposé (site, famille, écran) pour chaque principe', () => {
  // Spec 44. Mutation : retirer « niveau proposé » de la phase 2 → rouge.
  it('45. § Phase 2 : chaque principe porte un niveau proposé avec sa raison, validé dans le même arrêt', () => {
    const s = section(/^## Phase 2\b/);
    expect(s).toContain('niveau proposé');
    expect(s).toContain('site, famille ou écran');
    expect(s).toContain('avec sa raison');
    expect(s).toContain('dans le même arrêt');
  });

  // Spec 45. Mutation : retirer le bloc bash qui résout axes-site.md → rouge.
  it('46. § Phase 2 : le critère du site se lit dans `## Critère de la règle du site` par un bloc `homedir()`', () => {
    const s = section(/^## Phase 2\b/);
    expect(s).toContain('## Critère de la règle du site');
    expect(s).toContain('commands/axes-site.md');
    const bloc = bashBlockContaining(extractSection(skillBrut(), /^## Phase 2\b/), "'axes-site.md'");
    expect(bloc, 'aucun bloc bash ne résout commands/axes-site.md').not.toBeNull();
    expect(bloc).toContain('homedir()');
    expect(bloc).toContain("'commands'");
  });

  // Spec 46. Mutation : retirer « candidat site » de la phase 5 → rouge.
  it('47. § Phase 5 : un principe de niveau site s’écrit dans la règle de l’écran, marqué `(candidat site)`, jamais dans la règle du site', () => {
    const s = section(/^## Phase 5\b/);
    expect(s).toContain('**P<n> — Titre.** (candidat site)');
    expect(s).toContain('jamais dans la règle du site');
  });

  // Spec 47. Mutation : remettre l'arrêt de la phase 5 au singulier → rouge.
  it('48. § Phase 5 : règle de famille absente créée avec `paths:` validés, citation `(vit dans <fichier>)`, arrêt au pluriel', () => {
    const s = section(/^## Phase 5\b/);
    expect(s).toContain('règle de la famille');
    expect(s).toMatch(/Si elle n’existe pas, crée-la, avec des\s+`paths:` proposés/);
    expect(s).toContain('P<n> (vit dans <fichier>)');
    expect(s).toContain('l’utilisateur valide les règles touchées');
    expect(s).not.toContain('l’utilisateur valide la règle, les `paths:`');
  });

  // Spec 48. Mutation : citer un `commands/` inexistant → rouge.
  it('49. chaque chemin commands/ cité par le skill existe dans le dépôt', () => {
    const cites = new Set(
      [...skillBrut().matchAll(/\b(commands\/[A-Za-z0-9_./-]+\.(?:md|mjs|json|js))/g)].map((m) => m[1])
    );
    expect(cites.has('commands/axes-site.md'), `${SKILL} ne cite pas commands/axes-site.md`).toBe(true);
    for (const c of cites) {
      expect(fs.existsSync(path.join(REPO_ROOT, c)), `${SKILL} cite ${c}, absent du dépôt`).toBe(true);
    }
  });

  // Finding 1 (relecture). Mutation : remettre « la règle écrite et ses `paths:` » au singulier → rouge.
  it('50b. récap et trace : les règles écrites ou créées (famille comprise) sont listées avec leurs `paths:`, jamais « une seule règle »', () => {
    const recap = section(/^## Récap de fin\b/);
    expect(recap).toContain('les règles écrites ou créées et leurs `paths:`');
    expect(recap).not.toContain('la règle écrite et ses `paths:`');
    const trace = section(/^## Trace dans le dépôt\b/);
    expect(trace).toContain('les règles écrites ou créées sont laissées en arbre de travail');
    expect(trace).not.toContain('la trace et la règle sont laissées');
    const p5 = section(/^## Phase 5\b/);
    expect(p5).not.toContain('écris deux artefacts');
  });

  // Spec 49. Mutation : retirer le renvoi à `--relire` du récap → rouge.
  it('50. § Récap de fin : le cas `--audit` écrit au niveau validé ; renvoi à `/axes-site --relire` si candidat site ou plusieurs niveaux', () => {
    const s = section(/^## Récap de fin\b/);
    expect(s).toContain('les règles touchées ne portent que ces principes');
    expect(s).not.toContain('la règle ne porte que ses principes');
    expect(s).toContain('`/axes-site --relire`');
    expect(s).toContain('candidat site');
    expect(s).toContain('plus d’un niveau');
  });
});

describe('SKILL-208 — dossiers de travail propres à chaque projet (D1) et captures hors navigateur de l’utilisateur (D2)', () => {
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
  function resout(code, racine, ecran, date) {
    const r = spawnSync(process.execPath, ['-e', code, racine, ecran, date], { encoding: 'utf8' });
    expect(r.status, r.stderr).toBe(0);
    return r.stdout.trim();
  }

  const DATE = '2026-10-30';
  const ECRAN = 'panier';
  const RACINE_A = path.join(os.tmpdir(), 'skill208-a', 'projet-alpha');
  const RACINE_B = path.join(os.tmpdir(), 'skill208-b', 'projet-beta');
  const RE = /^## Les relecteurs/;

  // Mutation : remettre la forme d'avant (`'refonte-' + process.argv[1] + …`, sans
  // racine) → les deux racines rendent le même chemin (T1 rouge) ou le projet
  // disparaît du nom (T2 rouge).
  for (const [nom, idx] of [['revue', 0], ['orchestration', 1]]) {
    it(`51. T1/T2 — le bloc refonte- (${nom}) rend deux chemins distincts pour deux racines, sous tmpdir, avec projet, écran et date`, () => {
      const blocs = blocsTmpdir(RE);
      expect(blocs.length).toBeGreaterThan(idx);
      const a = resout(blocs[idx], RACINE_A, ECRAN, DATE);
      const b = resout(blocs[idx], RACINE_B, ECRAN, DATE);
      expect(a).not.toBe(b);
      for (const [chemin, projet] of [[a, 'projet-alpha'], [b, 'projet-beta']]) {
        expect(path.dirname(chemin)).toBe(os.tmpdir());
        expect(path.basename(chemin)).toContain(projet);
        expect(path.basename(chemin)).toContain(ECRAN);
        expect(path.basename(chemin)).toContain(DATE);
      }
    });
  }

  // Mutation : retirer `-orchestration` du second bloc → rouge.
  it('51. T3 — le chemin d’orchestration est celui de revue suivi de -orchestration', () => {
    const blocs = blocsTmpdir(RE);
    expect(blocs.length).toBe(2);
    expect(resout(blocs[1], RACINE_A, ECRAN, DATE)).toBe(resout(blocs[0], RACINE_A, ECRAN, DATE) + '-orchestration');
  });

  // Mutation : retirer la phrase de la Phase 3 — Maquette → rouge.
  it('52. T5 — la Phase 3 — Maquette interdit à l’orchestrateur le navigateur de l’utilisateur pour mesurer', () => {
    expect(section(/^## Phase 3 — Maquette/)).toContain('jamais par le navigateur de l’utilisateur');
  });

  // Mutation : retirer `<projet>-` de la mention du dossier de revue → rouge.
  it('53. T6 — la mention du dossier de revue porte <projet>', () => {
    expect(section(RE)).toContain('<tmp>/refonte-<projet>-<écran>-<DATE>/');
  });
});

describe('SKILL-209 — les principes s’écrivent au format de définition de /axes-site', () => {
  // Mutation : retirer le renvoi de la phase 5 → rouge.
  it('T15. § Phase 5 renvoie au format de définition de `/axes-site` (§ Les mouvements)', () => {
    const s = section(/^## Phase 5\b/);
    expect(s).toContain('format de définition de `/axes-site`');
    expect(s).toContain('§ Les mouvements');
  });
});

describe('SKILL-210 — un site derrière connexion : l’accès par état de session', () => {
  // Mutation (une par morceau) : retirer de la puce d'accès la commande, la racine du
  // projet, le dossier des sessions, l'interdit d'emplacement, la recommandation hors
  // production, le sélecteur propre à la page connectée ou « jamais repris » → rouge.
  //
  // SKILL-242 : la puce d'accès vit dans le socle commun (§ L’accès au site) ; la
  // première locution est reformulée par D3 (« l’**accès** » devient « L’**accès** »,
  // début de phrase au lieu de début de puce) — mutation rejouée : remettre « l’accès »
  // sans gras → rouge.
  it('T15. § L’accès au site porte la puce d’accès, sa commande, son emplacement et sa règle de reprise', () => {
    const s = communSection('L’accès au site');
    for (const m of [
      'L’**accès**',
      'etatSession',
      'npx playwright codegen --save-storage',
      'depuis la racine du projet',
      '.refonte-sessions',
      'hors du projet',
      'hors de `<DOSSIER_REVUE>`',
      'hors production',
      'propre à la page connectée',
      'ne se connecte jamais',
      'jamais repris',
    ]) {
      expect(s, `§ L’accès au site : « ${m} » manque`).toContain(m);
    }
    // La puce de la commande garde son nom et son renvoi.
    expect(section(/^## Question d’entrée/)).toContain('l’**accès** au site');
  });

  // Mutation : retirer le choix explicite de la production → rouge.
  it('T15. la production n’est employée que si l’utilisateur la choisit explicitement, et son choix s’écrit dans parametres.md', () => {
    const s = communSection('L’accès au site');
    expect(s).toContain('choisit explicitement');
    expect(s).toContain('`parametres.md`');
  });

  // Mutation : retirer le renvoi de la phase 0 → rouge.
  it('T15. § Phase 0 écrit etatSession dans la configuration et conduit l’avertissement de session expirée', () => {
    const s = section(/^## Phase 0\b/);
    expect(s).toContain('etatSession');
    expect(s).toContain('session expirée');
    expect(s).toContain('page de connexion');
    expect(s).toContain('lance pas les relecteurs');
  });

  // Mutation : retirer D7 du récap de fin → rouge.
  it('T15. § Récap de fin nomme le fichier d’état employé, son environnement et le rappel de suppression', () => {
    const s = section(/^## Récap de fin/);
    expect(s).toContain('fichier d’état');
    expect(s).toContain('environnement');
    expect(s).toContain('supprimer');
  });

  // Mutation : retirer le trou de l'un des deux gabarits 1 → rouge.
  it('T17. le gabarit 1 porte le trou <NOTE_ACCES> et le déclare', () => {
    const g = extractSection(gabaritsBrut(), /^## Gabarit 1\b/);
    expect(g, 'gabarit 1 introuvable').not.toBeNull();
    expect(g).toContain('<NOTE_ACCES>');
    const tete = gabaritsBrut().split(/^## Gabarit 1\b/m)[0];
    expect(platir(tete)).toContain('`<NOTE_ACCES>`');
    expect(platir(tete)).toContain('site derrière connexion : tâches et mesures sur captures');
  });

  // Mutation : retirer de la déclaration la clause qui lève l'ordre de jouer à l'adresse → rouge.
  it('T17b. la déclaration de <NOTE_ACCES> dit que la note lève l’ordre de jouer ou d’ouvrir à l’adresse', () => {
    const tete = platir(gabaritsBrut().split(/^## Gabarit 1\b/m)[0]);
    expect(tete).toContain('captures, pas à l’adresse');
    expect(tete).toContain('l’emporte');
  });

  // Mutation : retirer le trou d'une consigne qui prescrit de jouer sur le site → rouge.
  it('T17. les rôles 3 (Conformité) et 7 (Inspection par parcours) portent <NOTE_ACCES>', () => {
    const c = extractSection(gabaritsBrut(), /^## Gabarit 2\b/);
    const parties = c.split(/^### Rôle /m).slice(1);
    for (const n of [3, 7]) {
      const p = parties.find((x) => x.startsWith(`${n} `));
      expect(p, `rôle ${n} introuvable`).toBeDefined();
      expect(p, `rôle ${n} : <NOTE_ACCES> manque`).toContain('<NOTE_ACCES>');
    }
  });

  // Mutation : retirer l'instruction de remplissage de la phase 1 → rouge.
  it('T17. § Phase 1 dit à l’orchestrateur de remplir <NOTE_ACCES> sur un accès par état de session', () => {
    const s = section(/^## Phase 1\b/);
    expect(s).toContain('<NOTE_ACCES>');
    expect(s).toContain('site derrière connexion : tâches et mesures sur captures');
  });
});

describe('SKILL-216 — les candidats site s’écrivent dans une section `## Candidats site`', () => {
  // Mutation : retirer `## Candidats site` de la puce Site → rouge.
  it('T1. § Phase 5 : le candidat site va dans `## Candidats site`, dernière section, au format inchangé', () => {
    const s = section(/^## Phase 5\b/);
    expect(s).toContain('## Candidats site');
    expect(s).toContain('dernière section');
    expect(s).toContain('**P<n> — Titre.** (candidat site)');
  });
});

// SKILL-220 — le niveau marque, côté `/refonte-ecran` (specs/skill-220.md, § Tests,
// M8, M9, M11 à M14, M17, M18). Le domicile du niveau est `commands/axes-site.md`,
// `## Le niveau marque` : ce skill-ci le CITE, sans le recopier (M8).
describe('SKILL-220 — le niveau marque est cité, optionnel, lu en phase 2 et appliqué en 3', () => {
  // Mutations : retirer la citation du titre → rouge ; écrire « le positionnement »
  // dans § Les règles → rouge.
  it('M8. § Les règles cite `## Le niveau marque` et `commands/axes-site.md` sans recopier la liste des contenus', () => {
    const s = section(/^## Les règles\b/);
    expect(s).toContain('`## Le niveau marque`');
    expect(s).toContain('`commands/axes-site.md`');
    expect(s).toContain('niveau marque optionnel');
    // « positionnement » est propre à la liste de contenus du domicile : il ne figure
    // nulle part dans ce skill (Portée 2 ne l’emploie pas).
    expect(skill().includes('positionnement'), 'la liste de contenus est recopiée').toBe(false);
  });

  // Reprise de revue (finding 1) : le paragraphe marque ne s’intercale pas entre
  // « Le skill lit et alimente trois niveaux… » et la liste dont le sujet « il » est
  // le skill. Mutation : le remonter avant la première puce → rouge.
  it('M20. le paragraphe marque suit la liste de § Les règles, il ne change pas le sujet de ses puces', () => {
    // Texte brut (non aplati) : les puces se repèrent à leur début de ligne.
    const s = extractSection(skillBrut(), /^## Les règles\b/);
    expect(s, 'section « Les règles » introuvable').not.toBeNull();
    const iMarque = s.search(/niveau marque\s+optionnel/);
    const iPremierePuce = s.indexOf('\n- ');
    const iDernierePuce = s.lastIndexOf('\n- ');
    expect(iMarque).toBeGreaterThan(0);
    expect(iPremierePuce).toBeGreaterThan(0);
    expect(iMarque, 'le paragraphe marque précède des puces dont le sujet est le skill').toBeGreaterThan(iDernierePuce);
  });

  // Une assertion par clause, chacune avec sa mutation (retirer la clause → rouge).
  describe('M9. une clause de Portée 2 par assertion', () => {
    it('2.2 — la puce « règle de marque » de la question d’entrée', () => {
      const s = section(/^## Question d’entrée\b/);
      expect(s).toContain('la **règle de marque**');
      expect(s).toContain('pas de règle de marque : niveau absent');
      expect(s).toContain('`## Le niveau marque`');
    });

    it('2.3 — la règle de retrait : « ni règle de marque retenue »', () => {
      const s = section(/^## Les relecteurs\b/);
      expect(s).toMatch(/Sans règle écrite[^.]*ni règle de marque retenue[^.]*rôles 3 et 4 sont retirés/);
      expect(s).toContain('Seuls les rôles 3 et 4 lisent les règles');
    });

    // SKILL-242 : « Le lancement » est dans le socle commun, qui énumère ce que porte le
    // prompt « et le complément que la commande prévoit pour ce rôle, rien d’autre » ; la
    // commande dit quel est ce complément chez elle. Phrase reformulée par D3 — mutations
    // rejouées : retirer « quand une règle de marque est retenue » de la commande → rouge ;
    // retirer « rien d’autre » du socle → rouge.
    //
    // SKILL-245 (cas réécrit, nommé au message de commit) : les compléments d'un rôle
    // sont désormais au pluriel (marque, 3.5, phase 4), au socle comme à la commande.
    it('2.4 — « Le lancement » ajoute le complément marque du rôle, quand une règle de marque est retenue', () => {
      const s = section(/^## Les relecteurs\b/);
      expect(s).toContain(
        'le complément marque de son rôle (gabarit 2), quand une règle de marque est retenue'
      );
      expect(communSection('Le lancement des relecteurs')).toContain(
        'et les compléments que la commande prévoit pour ce rôle, rien d’autre'
      );
    });

    it('2.5 — § Phase 1 : regles-et-choix.md porte la marque, une seule fois, et les compléments sont collés', () => {
      const s = section(/^## Phase 1\b/);
      expect(s).toContain('copiée telle quelle');
      expect(s).toContain('une seule fois');
      expect(s).toContain('compléments marque du gabarit 2');
    });

    it('2.6 — § Phase 2 lit la marque avec les trois niveaux, avant de proposer un principe', () => {
      const s = section(/^## Phase 2\b/);
      expect(s).toContain('lis-la avec les trois niveaux, avant de proposer un principe');
      expect(s).toContain('traduit un trait de la marque');
    });

    it('2.7 — § Phase 3 applique d’office les actifs distinctifs et la voix', () => {
      const s = section(/^## Phase 3 —/);
      expect(s).toContain('applique d’office les actifs distinctifs et la voix');
      // Pas de trou `<FACTICE>` ici : il est déclaré dans les gabarits, pas dans ce skill (F3).
      expect(s).toContain('la liste du factice du brief (gabarit 1) ne les déclare pas factices');
    });

    it('2.8 — § Phase 3.5 applique le complément du rôle 3 à l’agent de conformité ; § Phase 4 garde la marque', () => {
      const s35 = section(/^## Phase 3\.5\b/);
      expect(s35).toContain('complément marque du rôle 3');
      expect(s35).toContain('agent de conformité');
      expect(s35).toContain('non vérifiée');
      const s4 = section(/^## Phase 4\b/);
      expect(s4).toContain('règle de marque');
    });

    it('2.9 — § Phase 5 n’écrit jamais dans la règle de marque', () => {
      const s = section(/^## Phase 5\b/);
      expect(s).toContain('n’écrit jamais dans la règle de marque');
    });

    it('2.10 — § Récap de fin rend les écarts à la marque et les langues non vérifiées', () => {
      const s = section(/^## Récap de fin\b/);
      expect(s).toContain('écarts à la marque signalés');
      expect(s).toContain('langues non vérifiées');
    });

    it('2.11 — § Règles strictes : la marque comprise, les rôles 1 et 2 n’en reçoivent que la question des trois mots', () => {
      const s = section(/^## Règles strictes\b/);
      expect(s).toContain('la règle de marque comprise');
      expect(s).toContain('n’en reçoivent que la question des trois mots');
    });
  });

  // Mutation : retirer le recalcul → rouge.
  it('M17. la règle de marque peut être reprise d’une revue précédente, n’entre pas dans les régimes, et son changement recalcule la liste des relecteurs', () => {
    const s = section(/^## Question d’entrée\b/);
    expect(s).toContain('peut être reprise d’une revue précédente');
    expect(s).toContain('n’entre pas dans les régimes des écrans de référence');
    expect(s).toContain('la liste des relecteurs se recalcule');
  });

  // Le bloc `### Compléments marque` du gabarit 2 : tout ce qui le suit jusqu’à la
  // fin du gabarit 2 (le prochain `## `).
  const complements = () => {
    const g2 = extractSection(gabaritsBrut(), /^## Gabarit 2\b/);
    expect(g2, 'gabarit 2 introuvable').not.toBeNull();
    const parts = g2.split(/^### Compléments marque\s*$/m);
    expect(parts.length, 'le bloc `### Compléments marque` manque (ou est en double)').toBe(2);
    return parts[1];
  };

  // Mutation : retirer « en trois mots » → rouge.
  it('M11. le bloc `### Compléments marque` est ouvert par « seulement quand une règle de marque est retenue » et porte les trois compléments', () => {
    const c = platir(complements());
    expect(c.slice(0, 400)).toContain('seulement quand une règle de marque est retenue');
    expect(c).toContain('en trois mots');
    expect(c).toContain('dans chaque langue que <OBJET> montre');
    expect(c).toContain('non vérifiée');
    expect(c).toContain('challenger la marque elle-même');
  });

  // Mutation : ajouter « marque » dans la consigne du rôle 3 → rouge.
  // SKILL-272 (Tests 4) : le rôle 8 entre dans la liste ; il garde qu'aucune consigne ne
  // contient « marque ». Mutation : écrire « marque » dans la consigne du rôle 8 → rouge.
  it('M12. contrainte n°1 : aucune consigne `### Rôle 1` à `### Rôle 8` ne contient le mot « marque »', () => {
    const g2 = extractSection(gabaritsBrut(), /^## Gabarit 2\b/);
    const lignes = g2.split('\n');
    const consignes = new Map();
    let courant = null;
    for (const l of lignes) {
      const m = /^### Rôle (\d)\b/.exec(l);
      if (m) {
        courant = m[1];
        consignes.set(courant, []);
        continue;
      }
      // Bornage : le prochain `### ` (hors rôle) ou `## ` ferme la consigne.
      if (/^#{2,3} /.test(l)) {
        courant = null;
        continue;
      }
      if (courant) consignes.get(courant).push(l);
    }
    expect([...consignes.keys()]).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
    for (const [n, corps] of consignes) {
      expect(/marque/i.test(corps.join('\n')), `la consigne du rôle ${n} contient « marque »`).toBe(false);
    }
  });

  // Mutation : écrire « la marque » dans le texte cité de la puce → rouge (et
  // seulement ce cas : la glose qui suit le tiret est hors du test).
  it('M13. barrière : le texte cité du complément des rôles 1 et 2 ne contient pas le mot « marque »', () => {
    const puces = complements().split(/\n- /);
    const puce = puces.find((p) => /^\*\*rôles 1 et 2\*\*/.test(p));
    expect(puce, 'puce « rôles 1 et 2 » introuvable').toBeDefined();
    const plat = platir(puce);
    const iTiret = plat.indexOf(' — ');
    expect(iTiret, 'la puce doit séparer le texte cité de sa glose par « — »').toBeGreaterThan(0);
    const cite = plat.slice(0, iTiret);
    expect(cite).toContain('« Termine ton rapport par une section « Impression »');
    expect(/marque/i.test(cite), `le texte cité nomme la marque : ${cite}`).toBe(false);
  });

  // Mutations : retirer « seulement quand une règle de marque est retenue » du
  // gabarit 3 ; retirer la phrase du trait du gabarit 4 → rouge.
  it('M14. le gabarit 3 porte « Impression contre personnalité » (si marque) ; le gabarit 4 la phrase du trait', () => {
    const g3 = platir(extractSection(gabaritsBrut(), /^## Gabarit 3\b/));
    expect(g3).toContain('Impression contre personnalité');
    expect(g3).toContain('seulement quand une règle de marque est retenue');
    const g4 = platir(extractSection(gabaritsBrut(), /^## Gabarit 4\b/));
    expect(g4).toContain('la ligne ✅ d’un principe acté porte aussi le trait de la marque qu’il traduit');
    expect(g4).toContain('« aucun trait »');
  });

  // Mutation : retirer la mention de l’en-tête → rouge.
  it('M18. l’en-tête du gabarit 2 (« rien d’autre ») mentionne le complément marque', () => {
    const g2 = extractSection(gabaritsBrut(), /^## Gabarit 2\b/);
    const entete = platir(g2.slice(0, g2.indexOf('### Socle commun')));
    expect(entete).toContain('rien d’autre');
    // SKILL-245 (cas réécrit, nommé au message de commit) : les compléments au pluriel,
    // la marque parmi eux.
    expect(entete).toContain('les compléments de son rôle (marque, 3.5, phase 4');
    expect(entete).toContain('`### Compléments marque`');
  });
});

// SKILL-223 — un troisième accès : « navigateur de l’utilisateur » (Claude in Chrome),
// en lecture seule (specs/skill-223.md, § Tests, N1 à N12). Prose gardée par locutions
// sur texte aplati ; chaque test documente la mutation qui le fait rougir. Les
// locutions sont absentes de leur section avant le ticket (reconstaté au codage) :
// une locution déjà présente ne garderait rien.
describe('SKILL-223 — accès par le navigateur de l’utilisateur', () => {
  const teteGabarits = () => platir(gabaritsBrut().split(/^## Gabarit 1\b/m)[0]);

  // Section « Décision » d’une spec : lignes `>` (bandeaux), cherchées dans toute la
  // section, pas en première position.
  function bandeauxDecision(relPath) {
    const raw = extractSection(readNormalized(REPO_ROOT, relPath), /^## Décision\b/);
    expect(raw, `${relPath} : section ## Décision introuvable.`).not.toBeNull();
    return raw.split('\n').filter((l) => /^>/.test(l));
  }

  // Mutation : remettre « un accès par état de session » → rouge.
  it('N1. l’en-tête définit <NOTE_ACCES> sur « état de session ou navigateur de l’utilisateur »', () => {
    const tete = platir(skillBrut().split(/^## Les phases\b/m)[0]);
    expect(tete).toContain('<NOTE_ACCES>');
    expect(tete).toContain('état de session ou navigateur de l’utilisateur');
  });

  // Mutation (une par locution) : retirer la locution de la puce d’accès → rouge.
  // ⚠️ Cherchée dans la PUCE d’accès seule, pas dans toute la § Question d’entrée :
  // « navigateur de l’utilisateur » figure aussi au paragraphe de reprise (D4), qui
  // aurait laissé le test vert après le retrait de la locution de la puce.
  //
  // SKILL-242 : la puce d'accès vit dans le socle commun (§ L’accès au site) : son
  // paragraphe va de « L’**accès** au site » au paragraphe de reprise (« L’accès « état
  // de session » … »), sans lui.
  it('N2. la puce d’accès nomme le navigateur de l’utilisateur, Claude in Chrome, la lecture seule, le refus des clics qui écrivent', () => {
    const brut = communSectionBrute('L’accès au site');
    const debut = brut.indexOf('L’**accès** au site');
    const fin = brut.indexOf('\n\nL’accès « état de session »');
    expect(debut, 'puce d’accès introuvable').toBeGreaterThanOrEqual(0);
    expect(fin, 'paragraphe de reprise (état de session) introuvable').toBeGreaterThan(debut);
    const puce = platir(brut.slice(debut, fin));
    for (const m of ['navigateur de l’utilisateur', 'Claude in Chrome', 'lecture seule', 'clic écrit']) {
      expect(puce, `puce d’accès : « ${m} » manque`).toContain(m);
    }
    // L’énumération des accès, en tête de puce : la locution y figure aussi plus bas
    // (la phrase qui décrit le mode), qui ne garderait pas l’entrée de l’énumération.
    const enumeration = puce.slice(0, puce.indexOf('pour un site derrière connexion'));
    for (const m of ['public', 'navigateur de l’utilisateur', 'état de session']) {
      expect(enumeration, `puce d’accès, énumération des accès : « ${m} » manque`).toContain(m);
    }
  });

  // Mutation : remettre « l’accès proposé est toujours “public” » sans ces deux phrases → rouge.
  //
  // SKILL-242 : la phrase de reprise vit dans le socle commun (§ L’accès au site).
  it('N3. la reprise : « état de session » jamais repris ; navigateur repris avec sa source et son environnement', () => {
    const s = communSection('L’accès au site');
    expect(s).toContain('« état de session » n’est jamais repris');
    expect(s).toContain('affiche avec sa source et son environnement');
  });

  // Mutation : remettre « Contrairement à l’accès, elle peut être reprise » → rouge.
  it('N4. la règle de marque ne s’oppose plus à « l’accès » entier', () => {
    const s = section(/^## Question d’entrée\b/);
    expect(s).not.toContain('Contrairement à l’accès');
  });

  // Mutation (une par locution) : retirer la locution du paragraphe → rouge.
  it('N5. § Phase 0 : le paragraphe de l’accès par le navigateur de l’utilisateur', () => {
    const s = section(/^## Phase 0\b/);
    for (const m of [
      'son propre onglet',
      'jamais la fenêtre',
      'innerWidth',
      '-reduit',
      'zoom',
      'save_to_disk',
      '-e1',
      'même forme que celui du script',
      'ni `.click()`',
    ]) {
      expect(s, `§ Phase 0 : « ${m} » manque`).toContain(m);
    }
  });

  // Mutation : remettre « Ouvre son propre onglet » à la 2e personne, sans antécédent
  // (« son » se lit alors comme l’onglet de l’utilisateur, que « referme-le » fermerait)
  // → rouge.
  it('N5b. § Phase 0 : « son propre onglet » a pour antécédent le mode, jamais un onglet déjà ouvert de l’utilisateur', () => {
    const s = section(/^## Phase 0\b/);
    expect(s).toContain('Le mode a son propre onglet');
    expect(s).toContain('jamais un onglet que l’utilisateur a déjà ouvert');
  });

  // Mutation : retirer l’une des deux → rouge.
  it('N6. § Phase 0 : cadre refusé et pas de repli', () => {
    const s = section(/^## Phase 0\b/);
    expect(s).toContain('cadre refusé');
    expect(s).toContain('sans repli');
  });

  // Mutation : restreindre la phrase de <NOTE_ACCES> à l’état de session → rouge.
  it('N7. § Phase 1 : <NOTE_ACCES> vaut sa phrase aussi pour le navigateur de l’utilisateur', () => {
    const s = section(/^## Phase 1\b/);
    expect(s).toContain('<NOTE_ACCES>');
    expect(s).toContain('navigateur de l’utilisateur');
  });

  // Mutation : retirer l’exception → rouge.
  it('N8. § Phase 3 — Maquette : la seule exception est la capture de la phase 0 ; la maquette, jamais', () => {
    expect(section(/^## Phase 3 — Maquette/)).toContain('la maquette, jamais');
  });

  // Mutation : retirer la parenthèse PNG → rouge.
  it('N9. § Trace dans le dépôt : PNG pour une page capturée dans le navigateur de l’utilisateur', () => {
    expect(section(/^## Trace dans le dépôt/)).toContain('en PNG pour une page capturée dans le navigateur');
  });

  // Mutation (une par locution) : retirer l’une → rouge.
  it('N10. § Récap de fin : aucun fichier d’état écrit ; § Règles strictes : jamais la fenêtre redimensionnée', () => {
    expect(section(/^## Récap de fin/)).toContain('aucun fichier d’état n’a été écrit');
    expect(section(/^## Règles strictes/)).toContain('jamais la fenêtre redimensionnée');
  });

  // Mutation : remettre l’ancienne forme dans la tête des gabarits → rouge.
  it('N11. la déclaration de <NOTE_ACCES> (gabarits) vise toute page derrière connexion', () => {
    const tete = teteGabarits();
    expect(tete).toContain('sur une page derrière connexion');
    expect(tete).not.toContain('accès par état de session en phase 1');
  });

  // Mutation : retirer un bandeau, ou `D3` du second → rouge.
  it('N12. les bandeaux de supersession de SKILL-208 (D2) et SKILL-210 (D3) citent SKILL-223', () => {
    const b208 = bandeauxDecision('specs/skill-208.md');
    expect(
      b208.some((l) => l.includes('SKILL-223') && l.includes('D2')),
      'specs/skill-208.md : ## Décision sans ligne `>` citant SKILL-223 et D2'
    ).toBe(true);
    const b210 = bandeauxDecision('specs/skill-210.md');
    expect(
      b210.some((l) => l.includes('SKILL-223') && l.includes('D3')),
      'specs/skill-210.md : ## Décision sans ligne `>` citant SKILL-223 et D3'
    ).toBe(true);
  });
});

// SKILL-224 — l’échelle d’une capture réduite (accès « navigateur de l’utilisateur »)
// se constate sur le fichier, s’écrit dans l’index des captures et seulement là ;
// le brief ne promet plus « taille réelle » sans réserve. Locutions uniques,
// cherchées PAR SECTION sur texte aplati (jamais d’extraction de paragraphe).
describe('SKILL-224 — échelle des captures dans l’index', () => {
  // Mutation : retirer la phrase de l’échelle → rouge.
  it('E1. § Phase 0 : l’échelle est la largeur du PNG', () => {
    expect(section(/^## Phase 0\b/)).toContain('largeur du PNG');
  });

  // Mutation : retirer l’arrondi → rouge.
  it('E2. § Phase 0 : l’échelle est arrondie à deux décimales', () => {
    expect(section(/^## Phase 0\b/)).toContain('arrondie à deux décimales');
  });

  // Mutation : retirer la précision → rouge.
  it('E3. § Phase 0 : les mesures de mesures.json sont non réduites', () => {
    expect(section(/^## Phase 0\b/)).toContain('non réduites');
  });

  // Mutation : retirer le moyen de constat → rouge.
  it('E4. § Phase 0 : la innerWidth du cadre reste égale à la largeur de l’écran', () => {
    expect(section(/^## Phase 0\b/)).toContain('reste égale à la largeur');
  });

  // Mutation : retirer la règle de lecture → rouge.
  it('E5. § Phase 1 : une longueur lue sur la capture se divise par l’échelle', () => {
    expect(section(/^## Phase 1\b/)).toContain('se divise par l’échelle');
  });

  // Mutation : remettre l’ancienne puce → rouge.
  it('E6. gabarit 1 : « taille réelle sauf échelle indiquée dans l’index »', () => {
    const g1 = platir(extractSection(gabaritsBrut(), /^## Gabarit 1\b/) ?? '');
    expect(g1).toContain('sauf échelle indiquée dans l’index');
  });

  // Garde, verte par construction. Mutation : ajouter `echelle` à la liste des clés
  // de mesures.json (§ Phase 0) → rouge.
  it('E7. § Phase 0 : mesures.json ne gagne aucune clé `echelle`', () => {
    expect(section(/^## Phase 0\b/)).not.toContain('`echelle`');
  });
});

// SKILL-243 — fiche d'objectif, tâches validées, données d'usage (specs/skill-243.md,
// § Tests O1 à O12). Locutions cherchées PAR SECTION sur texte aplati ; le gras est retiré
// avant comparaison (il découpe une locution sans changer son sens).
describe('SKILL-243 — la fiche d’objectif et l’usage dans /refonte-ecran', () => {
  const sansGras = (s) => s.replace(/\*\*/g, '');
  const entree = () => sansGras(section(/^## Question d’entrée\b/));
  const g1 = () => platir(extractSection(gabaritsBrut(), /^## Gabarit 1\b/) ?? '');
  const g2Brut = () => extractSection(gabaritsBrut(), /^## Gabarit 2\b/);
  // Les parties `### ` du gabarit 2 : le socle, les huit rôles, les compléments. Les
  // consignes sont des citations (`> `) enroulées à la main : le marqueur de citation
  // s'ôte avant d'aplatir, sinon il coupe une locution à chaque retour à la ligne.
  const parties = () =>
    g2Brut()
      .split(/^### /m)
      .slice(1)
      .map((p) => platir(p.replace(/^> ?/gm, '')));
  const role = (n) => {
    const p = parties().find((x) => x.startsWith(`Rôle ${n} `));
    expect(p, `gabarit 2 : rôle ${n} introuvable`).toBeDefined();
    return p;
  };

  // Mutation : retirer la puce de l’usage → rouge.
  it('O1. § Question d’entrée : puces « fiche d’objectif », « ce qu’on sait de l’usage », profils et tâches du rôle 7 validés', () => {
    const s = entree();
    expect(s).toContain('la fiche d’objectif');
    expect(s).toContain('ce qu’on sait de l’usage');
    expect(s).toMatch(/profils et tâches du rôle 7[^;]*validés/);
    expect(s).toContain('`steps/revue-commun.md`, § La fiche d’objectif et l’usage');
  });

  // Mutation : inverser les deux premières sources → rouge.
  it('O2. l’ordre de reprise : carte-ecrans.md, puis parametres.md d’une revue précédente, puis ce que le dépôt montre, dans une phrase', () => {
    const s = entree();
    const debut = s.indexOf('champ par champ');
    expect(debut, '« champ par champ » est introuvable').toBeGreaterThan(-1);
    const fin = s.indexOf('. ', debut);
    const phrase = s.slice(debut, fin === -1 ? undefined : fin);
    const iCarte = phrase.indexOf('carte-ecrans.md');
    const iRevue = phrase.indexOf('`parametres.md` d’une revue précédente');
    const iDepot = phrase.indexOf('ce que le dépôt montre');
    expect(iCarte, 'la phrase ne nomme pas carte-ecrans.md').toBeGreaterThan(-1);
    expect(iRevue, 'la phrase ne nomme pas le parametres.md d’une revue précédente').toBeGreaterThan(iCarte);
    expect(iDepot, 'la phrase ne finit pas sur ce que le dépôt montre').toBeGreaterThan(iRevue);
  });

  // Garde négative, verte d’avance. Mutation : coller `<USAGE>` dans le brief → rouge.
  it('O3. gabarit 1 : ni « Objectif de l’écran », ni <PROFILS_ET_TACHES>, ni <USAGE> (barrière)', () => {
    const g = g1();
    expect(g.length).toBeGreaterThan(0);
    for (const interdit of ['Objectif de l’écran', '<PROFILS_ET_TACHES>', '<USAGE>']) {
      expect(g, `le brief commun contient « ${interdit} »`).not.toContain(interdit);
    }
  });

  // Mutation : remettre « aucune intention de l’équipe » → rouge.
  it('O3b. gabarit 1 : « aucune intention de la refonte », plus « intention de l’équipe »', () => {
    const g = g1();
    expect(g).toContain('aucune intention de la refonte');
    expect(g).not.toContain('intention de l’équipe');
  });

  // Mutation : ajouter <PROFILS_ET_TACHES> au rôle 5 → rouge.
  it('O4. gabarit 2 : seule la consigne du rôle 7 contient <PROFILS_ET_TACHES> ; aucune ne contient <USAGE>', () => {
    const avec = parties().filter((p) => p.includes('<PROFILS_ET_TACHES>'));
    expect(avec.length, 'exactement une partie du gabarit 2 porte <PROFILS_ET_TACHES>').toBe(1);
    expect(avec[0].startsWith('Rôle 7 ')).toBe(true);
    for (const p of parties()) expect(p, `une consigne porte <USAGE> : ${p.slice(0, 40)}`).not.toContain('<USAGE>');
  });

  // Mutation : déplacer la question en fin de consigne → rouge.
  it('O5. gabarit 2, rôle 1 : « À quoi sert cet écran, et pour qui ? » précède « ce qui est BIEN », titre « À quoi sert cet écran »', () => {
    const r = role(1);
    const iQuestion = r.indexOf('À quoi sert cet écran, et pour qui ?');
    const iBien = r.indexOf('ce qui est BIEN');
    expect(iQuestion, 'la question à l’aveugle est absente').toBeGreaterThan(-1);
    expect(iBien, 'l’ancre « ce qui est BIEN » est absente').toBeGreaterThan(-1);
    expect(iQuestion).toBeLessThan(iBien);
    expect(r).toContain('sous le titre « À quoi sert cet écran »');
  });

  // Mutation : retirer la phrase du rôle 3 → rouge.
  it('O9. gabarit 2 : le rôle 3 dit que l’objectif « ne prend pas de ligne au tableau » ; le rôle 4 nomme « l’objectif de l’écran »', () => {
    expect(role(3)).toContain('ne prend pas de ligne au tableau');
    expect(role(4)).toContain('l’objectif de l’écran');
  });

  // Mutation : retirer la mention de la phase 4 → rouge.
  it('O10. § Phase 3.5 et § Phase 4 : regles-et-choix.md garde « Objectif de l’écran »', () => {
    expect(section(/^## Phase 3\.5\b/)).toContain('Objectif de l’écran');
    expect(section(/^## Phase 4\b/)).toContain('Objectif de l’écran');
  });

  // Mutation : retirer la puce → rouge.
  it('O11. § Règles strictes : la fiche ne va qu’aux rôles 3, 4 et 7, l’usage à aucun relecteur', () => {
    const s = section(/^## Règles strictes\b/);
    expect(s).toContain('ne va qu’aux rôles 3, 4 et 7');
    expect(s).toContain('l’usage à aucun relecteur');
  });

  // Mutation : retirer « champ par champ » → rouge.
  it('O12. § Question d’entrée : la source de chaque champ est affichée, et l’ordre est « champ par champ »', () => {
    const s = entree();
    expect(s).toContain('champ par champ');
    expect(s).toContain('la source de chaque champ');
  });

  // Mutation : retirer « usage compris » → rouge. L’usage n’est pas une revue « du même
  // projet » : il suit la règle champ par champ, comme le reste de la fiche.
  it('O13. § Question d’entrée : la phrase des exceptions à la reprise nomme l’usage avec la fiche', () => {
    const s = entree();
    const debut = s.indexOf('font exception');
    expect(debut, '« font exception » est introuvable').toBeGreaterThan(-1);
    const fin = s.indexOf('. ', debut);
    const phrase = s.slice(debut, fin === -1 ? undefined : fin);
    expect(phrase).toContain('fiche d’objectif, usage compris');
  });

  // Mutation : remettre « Agis comme un humain » → rouge.
  it('O6. gabarit 2, rôle 7 : « Inspection par parcours », les quatre questions, « visuellement », plus « Agis comme un humain »', () => {
    const r = role(7);
    expect(r.startsWith('Rôle 7 — Inspection par parcours')).toBe(true);
    for (const q of [
      'cherchera-t-il à faire ce geste',
      'verra-t-il le contrôle',
      'fera-t-il le lien entre le contrôle et ce qu’il veut',
      'comprendra-t-il, après le geste, qu’il avance',
    ]) {
      expect(r, `rôle 7 : la question « ${q} » est absente`).toContain(q);
    }
    expect(r).toContain('visuellement');
    expect(r).not.toContain('Agis comme un humain');
    expect(r).toContain('`retours/7-taches.md`');
  });

  // Mutation : retirer la mention → rouge.
  it('O7. § Phase 1 : regles-et-choix.md porte « Objectif de l’écran »', () => {
    expect(section(/^## Phase 1\b/)).toContain('Objectif de l’écran');
  });

  // Mutation : retirer la phrase du récap → rouge.
  it('O8. gabarit 3 : la section « Objectif lu à l’aveugle contre fiche » et la ligne « Usage » ; § Récap de fin : « aucune donnée d’usage »', () => {
    const g3 = platir(extractSection(gabaritsBrut(), /^## Gabarit 3\b/));
    expect(g3).toContain('Objectif lu à l’aveugle contre fiche');
    expect(g3).toContain('Usage : <USAGE>');
    expect(g3).toContain('R7 inspection par parcours');
    expect(section(/^## Récap de fin\b/)).toContain('aucune donnée d’usage');
  });

  // Garde de renommage : le gabarit 5 ne parle plus du testeur.
  it('O13. gabarit 5 : « pour les captures et l’inspection par parcours »', () => {
    const g5 = platir(extractSection(gabaritsBrut(), /^## Gabarit 5\b/));
    expect(g5).toContain('pour les captures et l’inspection par parcours');
    expect(g5).not.toContain('le testeur');
  });
});

// SKILL-244 — fiabilité des constats (specs/skill-244.md, § Tests G1 à G5). Locutions
// cherchées PAR SECTION sur texte aplati ; les lignes de champ du gabarit 1 se lisent
// sur le texte brut (une ligne de champ = une ligne du fichier).
describe('SKILL-244 — fiabilité des constats dans /refonte-ecran', () => {
  const champ = (nom) => {
    const g = extractSection(gabaritsBrut(), /^## Gabarit 1\b/);
    expect(g, 'gabarit 1 introuvable').not.toBeNull();
    const l = g.split('\n').find((x) => x.startsWith(`- ${nom} :`));
    expect(l, `gabarit 1 : la ligne « ${nom} » manque`).toBeDefined();
    return l;
  };
  const g3Brut = () => extractSection(gabaritsBrut(), /^## Gabarit 3\b/);

  // Mutation : retirer la définition de `important` → rouge.
  it('G1. gabarit 1 : la ligne « Gravité » porte les trois définitions de D2', () => {
    const l = champ('Gravité');
    expect(l).toContain('bloquant (empêche de faire ce pour quoi on est venu)');
    expect(l).toContain('important (le rend nettement plus difficile)');
    expect(l).toContain('mineur (le reste)');
  });

  // Mutation : retirer le chemin relatif → rouge.
  it('G1b. gabarit 1 : la ligne « Preuve » porte « chemin relatif à <DOSSIER_REVUE> » et la source « quand le constat invoque une pratique »', () => {
    const l = champ('Preuve');
    expect(l).toMatch(/chemin relatif à `?<DOSSIER_REVUE>`?/);
    expect(l).toContain('quand le constat invoque une pratique');
  });

  // Mutation : remettre « Gravité max » → rouge.
  it('G2. gabarit 3 : l’en-tête porte Appui, Gravité (répartition), Gravité retenue, plus « Gravité max » ; la section « Non retrouvés » suit celle de l’objectif lu à l’aveugle', () => {
    const g3 = g3Brut();
    expect(g3, 'gabarit 3 introuvable').not.toBeNull();
    const entete = lignesDeTableau(g3).find((l) => l[0] === '#');
    expect(entete, 'gabarit 3 : en-tête « # » introuvable').toBeDefined();
    expect(entete).toEqual(['#', 'Groupe', 'Qui', 'Appui', 'Gravité (répartition)', 'Gravité retenue']);
    expect(platir(gabaritsBrut())).not.toContain('Gravité max');
    expect(platir(g3)).not.toContain('gravité maximale');
    const t = platir(g3);
    const iObjectif = t.indexOf('« Objectif lu à l’aveugle contre fiche »');
    const iNonRetrouves = t.indexOf('« Non retrouvés »');
    expect(iNonRetrouves, 'gabarit 3 : la section « Non retrouvés » est absente').toBeGreaterThan(-1);
    expect(iNonRetrouves).toBeGreaterThan(iObjectif);
  });

  // Mutation : retirer la puce → rouge.
  it('G5. § Règles strictes : aucun constat `bloquant` ou `important` n’entre dans une synthèse sans que sa preuve ait été ouverte', () => {
    expect(section(/^## Règles strictes\b/).toLowerCase()).toContain(
      'aucun constat `bloquant` ou `important` n’entre dans une synthèse sans que sa preuve ait été ouverte'
    );
  });

  // Mutation : retirer la citation de la phase 1 → rouge.
  it('G3. § Phase 1 et § Phase 4 citent `steps/revue-commun.md`, § La fiabilité des constats', () => {
    for (const re of [/^## Phase 1\b/, /^## Phase 4\b/]) {
      expect(section(re)).toContain('`steps/revue-commun.md`, § La fiabilité des constats');
    }
  });

  // Mutation : retirer la phrase de la phase 2 → rouge.
  it('G4. § Phase 4 : le 🔎 d’office sur les défauts de conception ; § Phase 2 : « fondé sur un avis seul »', () => {
    const p4 = section(/^## Phase 4\b/);
    expect(p4).toContain('d’office');
    expect(p4).toContain('avis seul');
    expect(p4).toContain('un défaut de conception');
    expect(p4).toContain('son appui et sa gravité retenue');
    // Reprise de revue : la condition de la section commune pour un groupe à plusieurs retours.
    expect(p4).toContain('quand tous ses retours graves retrouvés le sont');
    expect(section(/^## Phase 2\b/)).toContain('fondé sur un avis seul');
  });
});

// SKILL-245 — conformité doublée en 3.5, relecteurs épinglés, phase 4 allégée
// (specs/skill-245.md, § Tests, cas 8 à 16 ; les cas 1 à 5 sont dans
// `agent-defs-coherence`, le 6 dans `revue-commun-coherence`, le 7 dans
// `axes-site-coherence`, le 17 dans `skill-size-ceiling-coherence`). Prose gardée par
// locutions sur texte aplati ; chaque test documente la mutation qui le fait rougir.
describe('SKILL-245 — deux agents de conformité en 3.5, repères, acquis de la phase 1, relecteur épinglé', () => {
  const CINQ_FICHIERS = [
    'commands/refonte-ecran.md',
    'commands/axes-site.md',
    'steps/revue-commun.md',
    'steps/refonte-ecran-gabarits.md',
    'steps/axes-site-gabarits.md',
  ];

  // Une sous-section `### <titre>` du gabarit 2, de son titre au prochain `### ` ou `## `.
  function sousSectionGabarit2(titreRe) {
    const g2 = extractSection(gabaritsBrut(), /^## Gabarit 2\b/);
    expect(g2, 'gabarit 2 introuvable').not.toBeNull();
    const lignes = g2.split('\n');
    const debut = lignes.findIndex((l) => titreRe.test(l));
    expect(debut, `gabarit 2 : sous-section ${titreRe} introuvable`).toBeGreaterThan(-1);
    const out = [];
    for (let i = debut + 1; i < lignes.length; i++) {
      if (/^#{2,3} /.test(lignes[i])) break;
      out.push(lignes[i]);
    }
    // Les consignes sont des citations `> ` : le marqueur de ligne ne doit pas couper une locution.
    return platir(out.map((l) => l.replace(/^>\s?/, '')).join('\n'));
  }

  // Mutation : réintroduire `general-purpose` dans l'un des cinq fichiers → rouge.
  it('8. aucun des cinq fichiers de revue d’écran ne contient `general-purpose` (§ Portée 5)', () => {
    for (const rel of CINQ_FICHIERS) {
      expect(readNormalized(REPO_ROOT, rel).includes('general-purpose'), `${rel} contient general-purpose`).toBe(false);
    }
  });

  // Mutations : retirer l'un des deux noms, « au moins un » ou `[C<n>]` ; remettre
  // « renomme son rapport » → rouge.
  it('9. § Phase 3.5 : deux agents, leurs deux rapports, l’union « au moins un », les repères ; plus de renommage', () => {
    const s = section(/^## Phase 3\.5\b/);
    expect(s).toContain('`retours/conformite-3-5-a.md`');
    expect(s).toContain('`retours/conformite-3-5-b.md`');
    expect(s).toContain('au moins un');
    expect(s).toContain('[C<n>]');
    expect(s).toContain('deux agents de conformité');
    expect(s).toContain('à chaque agent de conformité');
    expect(s).not.toContain('renomme son rapport');
  });

  // Mutation : retirer la nouvelle destination de la phase 1 ou de la phase 4 → rouge.
  it('10. § Phase 1 range dans <DOSSIER_ORCHESTRATION>/retours/existant/ ; § Phase 4 le dit aussi, et pose les repères', () => {
    const p1 = section(/^## Phase 1\b/);
    expect(p1).toContain('`<DOSSIER_ORCHESTRATION>/retours/existant/`');
    expect(p1).toContain('[C<n>]');
    const p4 = section(/^## Phase 4\b/);
    expect(p4).toContain('`<DOSSIER_ORCHESTRATION>/retours/existant/`');
    expect(p4).not.toContain('sont déjà dans `retours/existant/`');
    expect(p4).toContain('[C<n>]');
  });

  // Mutation : retirer l'une des trois entrées, l'un des trois cas de repli ou la
  // limite assumée → rouge.
  it('11. § Phase 4 : acquis-phase-1/, ses trois entrées, les trois cas de repli, la limite assumée', () => {
    const s = section(/^## Phase 4\b/);
    expect(s).toContain('`<DOSSIER_REVUE>/acquis-phase-1/`');
    expect(s).toContain('`bonnes-pratiques.md`');
    expect(s).toContain('`concurrent-a/`');
    expect(s).toContain('`concurrent-b/`');
    expect(s).toContain('rôle non lancé en phase 1');
    expect(s).toContain('section absente du rapport');
    expect(s).toContain('dossier de captures sans image');
    expect(s).toContain('Limite assumée');
    for (const ext of ['.png', '.jpg', '.jpeg', '.webp']) {
      expect(s, `phase 4 : l’extension ${ext} manque`).toContain(`\`${ext}\``);
    }
  });

  // Mutation : retirer l'un des trois compléments, ou remettre l'ancienne phrase → rouge.
  it('12. § Les relecteurs, « Le lancement » nomme les trois compléments', () => {
    const s = section(/^## Les relecteurs\b/);
    expect(s).toContain('complément marque');
    expect(s).toContain('complément 3.5');
    expect(s).toContain('complément phase 4');
    expect(s).not.toContain('sans règle de marque, le prompt n’en porte aucun');
  });

  // Mutation : remettre `retours/existant/` nu à la ligne 1, ou retirer « deux agents
  // de conformité » de la ligne 3.5 → rouge.
  it('13. tableau des phases : ligne 1 dans <DOSSIER_ORCHESTRATION>, ligne 3.5 « deux agents de conformité »', () => {
    const lignes = lignesDeTableau(skillBrut());
    const l1 = lignes.find((c) => c[0] === '1');
    const l35 = lignes.find((c) => c[0] === '3.5');
    expect(l1, 'ligne 1 introuvable').toBeDefined();
    expect(l35, 'ligne 3.5 introuvable').toBeDefined();
    expect(l1.join(' | ')).toContain('`<DOSSIER_ORCHESTRATION>/retours/existant/`');
    expect(l35.join(' | ')).toContain('deux agents de conformité');
  });

  // Mutations : retirer `<X>` de l'en-tête ; l'une des deux sous-sections ; la préséance
  // sur le brief ; un rôle de la liste fermée du complément phase 4 (ou en ajouter un
  // autre) ; les repères de la consigne du rôle 3 ; le dossier du rôle 6 ; la mention
  // du repli de la légende → rouge.
  describe('14. gabarits', () => {
    it('l’en-tête des substitutions déclare `<X>`', () => {
      const tete = platir(gabaritsBrut().split(/^## Gabarit 1\b/m)[0]);
      expect(tete).toContain('`<X>`');
    });

    it('l’en-tête du gabarit 2 nomme les compléments au pluriel', () => {
      const g2 = extractSection(gabaritsBrut(), /^## Gabarit 2\b/);
      const entete = platir(g2.slice(0, g2.indexOf('### Socle commun')));
      expect(entete).toContain('les compléments de son rôle (marque, 3.5, phase 4');
    });

    it('`### Complément phase 3.5` : ses noms l’emportent sur ceux du brief et de la consigne', () => {
      const c = sousSectionGabarit2(/^### Complément phase 3\.5\s*$/);
      expect(c).toContain('retours/conformite-3-5-<X>.md');
      expect(c).toContain('retours/scripts-3-5-<X>/');
      expect(c).toContain('l’emportent sur ceux du brief et de ta consigne');
    });

    it('`### Compléments phase 4` nomme les rôles 2, 5 et 6, et aucun autre', () => {
      const c = sousSectionGabarit2(/^### Compléments phase 4\s*$/);
      for (const n of ['2', '5', '6']) expect(c, `rôle ${n} absent`).toContain(`**rôle ${n}**`);
      expect(c.match(/\*\*rôle \d\*\*/g)).toEqual(['**rôle 2**', '**rôle 5**', '**rôle 6**']);
      expect(c).toContain('acquis-phase-1/bonnes-pratiques.md');
      expect(c).toContain('acquis-phase-1/concurrent-a/');
      expect(c).toContain('acquis-phase-1/concurrent-b/');
      expect(c).toContain('seulement quand leur acquis existe');
    });

    it('la consigne du rôle 3 indexe le tableau final par les repères `[C<n>]`', () => {
      const r3 = sousSectionGabarit2(/^### Rôle 3 — Conformité\s*$/);
      expect(r3).toContain('`[C<n>]`');
      expect(r3).toContain('une ligne par repère, aucune ligne sans repère');
    });

    it('la consigne du rôle 6 range ses captures dans `retours/concurrent-b/`', () => {
      const r6 = sousSectionGabarit2(/^### Rôle 6 — Concurrent B\s*$/);
      expect(r6).toContain('`retours/concurrent-b/`');
    });

    it('le gabarit 3 dit le repli en une mention après le rôle, sans colonne de plus', () => {
      const g3 = platir(extractSection(gabaritsBrut(), /^## Gabarit 3\b/));
      expect(g3).toContain('R2 recherche (recherche refaite : acquis absent)');
      expect(g3).toContain('| # | Groupe | Qui | Appui | Gravité (répartition) | Gravité retenue |');
    });
  });

  // Mutation : retirer la mention des deux dossiers ou de `bonnes-pratiques.md` → rouge.
  it('15. § Trace dans le dépôt : `retours/` depuis les deux dossiers, `acquis-phase-1/bonnes-pratiques.md`', () => {
    const s = section(/^## Trace dans le dépôt\b/);
    expect(s).toContain('`<DOSSIER_ORCHESTRATION>/retours/`');
    expect(s).toContain('`<DOSSIER_REVUE>/retours/`');
    expect(s).toContain('`acquis-phase-1/bonnes-pratiques.md`');
    expect(s).toContain('`acquis-phase-1/concurrent-*/`');
  });

  // Mutation : retirer la puce → rouge.
  it('16. § Règles strictes nomme `relecteur-ecran` et l’arrêt sur agent inconnu', () => {
    const s = section(/^## Règles strictes\b/);
    expect(s).toContain('`relecteur-ecran`');
    expect(s).toContain('un agent inconnu arrête la passe');
  });
});

// SKILL-246 — décision d'ampleur après les principes, acquis dans la conformité
// (specs/skill-246.md, § Tests, cas 1 à 9 ; le cas 10 est dans
// `skill-size-ceiling-coherence`). Prose gardée par locutions sur texte aplati, avec
// l'apostrophe typographique ’ de `commands/refonte-ecran.md` ; chaque test documente la
// mutation qui le fait rougir. Les numéros sont ceux de la spec, préfixés `A`.
describe('SKILL-246 — décision d’ampleur en phase 2, acquis dans la conformité', () => {
  // Une sous-section `### <titre>` du gabarit 2, de son titre au prochain `### ` ou `## `.
  function sousSectionGabarit2(titreRe) {
    const g2 = extractSection(gabaritsBrut(), /^## Gabarit 2\b/);
    expect(g2, 'gabarit 2 introuvable').not.toBeNull();
    const lignes = g2.split('\n');
    const debut = lignes.findIndex((l) => titreRe.test(l));
    expect(debut, `gabarit 2 : sous-section ${titreRe} introuvable`).toBeGreaterThan(-1);
    const out = [];
    for (let i = debut + 1; i < lignes.length; i++) {
      if (/^#{2,3} /.test(lignes[i])) break;
      out.push(lignes[i]);
    }
    return platir(out.map((l) => l.replace(/^>\s?/, '')).join('\n'));
  }

  const PRINCIPE_PAR_PRINCIPE = 'principe par principe, un par message';

  // Le paragraphe de la décision d'ampleur : du titre en gras à la phrase `--audit` gardée.
  function paragrapheAmpleur() {
    const p2 = section(/^## Phase 2\b/);
    const debut = p2.indexOf('**La décision d’ampleur');
    expect(debut, '§ Phase 2 : paragraphe « La décision d’ampleur » introuvable').toBeGreaterThan(-1);
    const fin = p2.indexOf('Avec `--audit`, le skill s’arrête après la phase 2', debut);
    expect(fin, '§ Phase 2 : la phrase `--audit` gardée doit suivre le paragraphe').toBeGreaterThan(debut);
    return p2.slice(debut, fin);
  }

  // Mutation : retirer « décision d’ampleur » de la cellule d'arrêt de la phase 2, ou
  // « acquis » du contenu de la 3.5 → rouge.
  it('A1. tableau des phases : l’arrêt de la phase 2 nomme la décision d’ampleur ; la 3.5 nomme les acquis', () => {
    const lignes = lignesDeTableau(skillBrut());
    const entete = lignes.find((c) => c[0].toLowerCase() === 'phase');
    const iArret = entete.findIndex((c) => c.toLowerCase() === 'arrêt');
    const iContenu = entete.findIndex((c) => c.toLowerCase() === 'contenu');
    const l2 = lignes.find((c) => c[0] === '2');
    const l35 = lignes.find((c) => c[0] === '3.5');
    expect(l2[iArret]).toContain('décision d’ampleur');
    expect(l35[iContenu]).toContain('acquis');
  });

  // Mutation : retirer l'un des mots → rouge.
  it('A2. § Phase 2 : la décision d’ampleur, ses deux verdicts, ses deux recommandations, sa source et sa trace', () => {
    const s = section(/^## Phase 2\b/);
    for (const m of [
      'décision d’ampleur',
      'séparables',
      'enchevêtrés',
      'correctifs ciblés',
      'refonte',
      'blocs visés',
      'gravité retenue',
      '`parametres.md`',
      'Ampleur : ',
    ]) {
      expect(s, `§ Phase 2 : « ${m} » manque`).toContain(m);
    }
    const p = paragrapheAmpleur();
    expect(p).toContain('proposée');
    expect(p).toContain('validée dans le même arrêt');
  });

  // Mutations : retirer la phrase du régime 🔎, celle du régime sans groupe grave, ou celle
  // du régime `--audit` → rouge. Le cas 3 existant (« s’arrête après la phase 2 ») reste vert.
  it('A3. § Phase 2 : les régimes sans groupe grave, 🔎 et --audit', () => {
    const p = paragrapheAmpleur();
    expect(p).toContain('Aucun groupe `bloquant` ni `important`');
    expect(p).toContain('Les groupes 🔎');
    expect(p).toContain('le verdict les compte');
    const s = section(/^## Phase 2\b/);
    expect(s).toContain('Avec `--audit`, le skill s’arrête après la phase 2 : passe au récap de fin.');
    expect(s).toContain('Avec `--audit`, la décision d’ampleur n’est pas posée');
  });

  // Mutation : déplacer le paragraphe avant l'arrêt « principe par principe » → rouge.
  it('A4. § Phase 2 : la décision d’ampleur vient après la phrase « principe par principe »', () => {
    const s = section(/^## Phase 2\b/);
    const iPrincipe = s.indexOf(PRINCIPE_PAR_PRINCIPE);
    const iAmpleur = s.indexOf('**La décision d’ampleur');
    expect(iPrincipe, 'phrase « principe par principe » introuvable').toBeGreaterThan(-1);
    expect(iAmpleur, 'paragraphe de la décision d’ampleur introuvable').toBeGreaterThan(-1);
    expect(iAmpleur).toBeGreaterThan(iPrincipe);
  });

  // Mutation : retirer l'une des trois locutions → rouge.
  it('A5. § Phase 3 : en « correctifs ciblés », la maquette ne redessine que les blocs visés, jamais vide', () => {
    const s = section(/^## Phase 3\b(?!\.)/);
    expect(s).toContain('correctifs ciblés');
    expect(s).toContain('blocs visés');
    expect(s).toContain('jamais vide');
  });

  // Mutation : remplacer « n’est pas corrigé » par « est corrigé » → rouge. Le cas 7
  // existant (quatre statuts, pas de cinquième) reste vert.
  it('A6. § Phase 3.5 : « Acquis à protéger », le groupe « À protéger », l’écart hors périmètre non corrigé', () => {
    const s = section(/^## Phase 3\.5\b/);
    expect(s).toContain('« Acquis à protéger »');
    expect(s).toContain('« À protéger »');
    expect(s).toContain('hors périmètre');
    expect(s).toContain('n’est pas corrigé dans la maquette');
    expect(s).toContain('l’union des deux rapports');
    expect(s).toContain('chaque acquis');
  });

  // Mutation : retirer « Acquis à protéger » ou la liste « hors périmètre » → rouge.
  it('A7. § Phase 4 : « Acquis à protéger » est gardé ; la liste « hors périmètre » vient après les groupes du périmètre', () => {
    const s = section(/^## Phase 4\b/);
    expect(s).toContain('« Acquis à protéger »');
    expect(s).toContain('liste « hors périmètre »');
    expect(s).toContain('après les groupes du périmètre');
  });

  // Mutation : retirer « ampleur » ou « dette » du récap → rouge.
  it('A8. § Récap de fin : l’ampleur retenue et la dette', () => {
    const s = section(/^## Récap de fin\b/);
    expect(s).toContain('ampleur');
    expect(s).toContain('dette');
  });

  // Mutation : retirer « CHAQUE acquis » ou remettre « principe ou décision → statut » → rouge.
  it('A9. gabarit 2, rôle 3 : CHAQUE acquis, tableau « principe, décision ou acquis », quatre statuts inchangés', () => {
    const r3 = sousSectionGabarit2(/^### Rôle 3 — Conformité\s*$/);
    expect(r3).toContain('CHAQUE acquis');
    expect(r3).toContain('quand le fichier porte une section « Acquis à protéger »');
    expect(r3).toContain('principe, décision ou acquis');
    expect(r3).not.toContain('« principe ou décision → statut »');
    expect(r3).toContain('respecté, partiel, violé, absent');
    expect(r3).toContain('il n’y a pas de cinquième statut');
  });

  // Finding 1 de la revue : un bloc ajouté aux blocs visés en 3.5 doit être pris en charge.
  // Mutation : retirer la phrase de mise à jour de la ligne « Ampleur » en 3.5, ou celle de
  // la correction de l'écart dans la maquette → rouge.
  it('A10. § Phase 3.5 : un bloc ajouté aux blocs visés met à jour la ligne « Ampleur » et corrige l’écart', () => {
    const s = section(/^## Phase 3\.5\b/);
    expect(s).toContain('mets à jour la ligne « Ampleur » de `parametres.md`');
    expect(s).toContain('corrige ses écarts dans la maquette');
    expect(s).toContain('avant la phase 4');
    expect(s).toContain('il y décide aussi des écarts « hors périmètre »');
    const p4 = section(/^## Phase 4\b/);
    expect(p4).toContain('ligne « Ampleur » de `parametres.md`');
    const recap = section(/^## Récap de fin\b/);
    expect(recap).toContain('à jour de la phase 3.5');
  });

  // Finding 2 de la revue : les groupes « hors périmètre » de la phase 4 ont leur place au
  // registre, sans statut, et la phase 5 ne les attend pas.
  // Mutation : retirer la section « Hors périmètre » du registre ou la précision de la
  // phrase d'entrée de la phase 5 → rouge.
  it('A11. § Phase 5 : les groupes « hors périmètre » ont une section du registre, sans statut', () => {
    const s = section(/^## Phase 5\b/);
    expect(s).toContain('ceux du périmètre');
    expect(s).toContain('section « Hors périmètre »');
    expect(s).toContain('sans statut ✅/❌/🔎/🎫');
    expect(s).toContain('ni présentés un par un ni tranchés');
  });
});

// SKILL-247 (specs/skill-247.md, § Tests, cas 4 à 10) — principe ou décision, tâche servie,
// ce qu'un principe fait céder. Les chaînes attendues portent l'apostrophe typographique ’.
describe('SKILL-247 — principe ou décision, tâche servie, « L’emporte sur » en phase 2', () => {
  const phase2 = () => section(/^## Phase 2\b/);
  // Les phrases de la section aplatie, découpées sur le point suivi d'une espace.
  const phrases = (s) => s.split(/\.\s/);

  // Mutation : retirer l'un des mots, ou la phrase « sans numéro » → rouge. Les cas 45
  // (niveau proposé) et 3 (« principe par principe, un par message ») existants restent verts.
  it('4. § Phase 2 : le test « principe ou décision », la tâche servie, « L’emporte sur » ; la décision n’a pas de numéro', () => {
    const s = phase2();
    for (const m of [
      'principe ou décision',
      'cas que cette refonte n’a pas vus',
      'Tâche servie',
      'L’emporte sur',
      'sans numéro',
      'principe par principe, un par message',
    ]) {
      expect(s, `§ Phase 2 : « ${m} » manque`).toContain(m);
    }
    expect(s).toContain('une décision vaut pour l’écran');
    expect(s).toContain('décision proposée passe dans le même arrêt, un élément par message');
  });

  // Mutation : retirer « site ou famille » de la phrase de « L’emporte sur » → rouge, même
  // si « site ou famille » subsiste ailleurs dans la section.
  it('5. § Phase 2 : la restriction de « L’emporte sur » s’ancre sur une phrase dédiée qui dit « site ou famille »', () => {
    const p = phrases(phase2()).find((x) => x.includes('L’emporte sur') && x.includes('site ou famille'));
    expect(p, '§ Phase 2 : aucune phrase ne porte à la fois « L’emporte sur » et « site ou famille »').toBeDefined();
    expect(p).toContain('ne se pose qu’');
  });

  // Mutation : retirer la phrase du changement de niveau → rouge.
  it('6. § Phase 2 : un principe monté de niveau par l’utilisateur reçoit son « L’emporte sur » dans le même arrêt', () => {
    const p = phrases(phase2()).find((x) => x.includes('fait passer un principe d’écran au niveau famille ou site'));
    expect(p, '§ Phase 2 : la phrase du changement de niveau manque').toBeDefined();
    expect(p).toContain('propose son « L’emporte sur » avant de l’écrire, dans le même arrêt');
  });

  // Mutation : remettre « le dernier principe a été tranché » → rouge (l'ampleur viendrait
  // avant une décision encore à trancher).
  it('4b. § Phase 2 : la décision d’ampleur vient après le dernier élément tranché, principe ou décision', () => {
    const p = paragrapheAmpleurPhase2();
    expect(p).toContain('le dernier élément, principe ou décision, a été tranché');
    expect(p).not.toContain('le dernier principe a été tranché');
  });

  // Mutation : retirer la suite d'une décision de la phase 2 → rouge.
  it('4c. § Phase 2 : la suite d’une décision (3.5, règle de l’écran, registre, --audit)', () => {
    const s = phase2();
    expect(s).toContain('entre dans `regles-et-choix.md` à la 3.5');
    expect(s).toContain('« les décisions en vigueur »');
    expect(s).toContain('Avec `--audit`, la phase 5 réduite écrit aussi ces décisions');
  });

  // Mutation : retirer les décisions de la phase 2 de la phrase d'entrée → rouge.
  it('7. § Phase 3.5 : les décisions acceptées en phase 2 entrent dans regles-et-choix.md avec celles de la phase 3', () => {
    const s = section(/^## Phase 3\.5\b/);
    expect(s).toContain('les décisions acceptées en phase 2');
    expect(s).toContain('les décisions actées en phase 3');
  });

  // Mutation : retirer « issues du test » de la phrase des décisions, ou « avec ses lignes » → rouge.
  it('8. § Phase 5 : les principes au format de définition avec ses lignes ; les décisions issues du test vont dans « les décisions en vigueur »', () => {
    const s = section(/^## Phase 5\b/);
    expect(s).toContain('les décisions en vigueur');
    expect(s).toContain('les décisions issues du test');
    expect(s).toContain('avec ses lignes');
    expect(s).toContain('le candidat site porte les deux');
    expect(s).toContain('« Décisions de la phase 2 »');
  });

  // Finding 1 : la phrase des « décisions en vigueur » AJOUTE celles de la phase 2, elle ne
  // restreint pas le bloc à la phase 3 (les décisions de la phase 4 en font partie).
  // Mutation : réécrire en « (celles de la phase 3 et … phase 2) » → rouge.
  it('8b. § Phase 5 : « les décisions en vigueur » reste non restreint, les décisions du test s’y ajoutent', () => {
    const s = section(/^## Phase 5\b/);
    expect(s).toContain('les décisions en vigueur, y compris les décisions issues du test');
    expect(s).not.toContain('celles de la phase 3');
  });

  // Mutation : retirer les décisions du cas `--audit` → rouge. Le cas 50 existant reste vert.
  it('9. § Récap de fin, cas `--audit` : les règles portent ces principes et les décisions issues du test ; le registre les deux', () => {
    const s = section(/^## Récap de fin\b/);
    expect(s).toContain('ne portent que ces principes et les décisions issues du test');
    expect(s).toContain('les principes et les décisions acceptés et refusés');
  });

  // Mutation : retirer la section du gabarit, ou la placer après « À protéger » → rouge.
  it('10. gabarit 4 : la section « Décisions de la phase 2 » vient avant « À protéger »', () => {
    const g4 = extractSection(gabaritsBrut(), /^## Gabarit 4\b/);
    expect(g4, 'gabarit 4 introuvable').not.toBeNull();
    const iDecisions = g4.indexOf('### Décisions de la phase 2');
    const iProteger = g4.indexOf('### N. À protéger');
    expect(iDecisions, 'gabarit 4 : section « Décisions de la phase 2 » introuvable').toBeGreaterThan(-1);
    expect(iProteger, 'gabarit 4 : section « À protéger » introuvable').toBeGreaterThan(-1);
    expect(iDecisions).toBeLessThan(iProteger);
    const corps = platir(g4.slice(iDecisions, iProteger));
    expect(corps).toContain('✅');
    expect(corps).toContain('❌');
    expect(corps).toContain('raison');
  });

  // Le paragraphe de la décision d'ampleur, du titre en gras à la phrase `--audit` gardée.
  function paragrapheAmpleurPhase2() {
    const p2 = phase2();
    const debut = p2.indexOf('**La décision d’ampleur');
    const fin = p2.indexOf('Avec `--audit`, le skill s’arrête après la phase 2', debut);
    expect(debut, '§ Phase 2 : paragraphe « La décision d’ampleur » introuvable').toBeGreaterThan(-1);
    expect(fin).toBeGreaterThan(debut);
    return p2.slice(debut, fin);
  }
});

// SKILL-248 (specs/skill-248.md, § Tests, cas 1 à 5 ; C1 à C10 sont dans
// `refonte-ecran-controle-coherence.test.js`) — le tableau avant / après de la phase 4 et le
// mode `--controle`. Le cas 1 est la retouche du cas 13 de SKILL-199 (ligne d'usage), plus haut.
// Les chaînes attendues portent l'apostrophe typographique ’.
describe('SKILL-248 — tableau avant / après et mode --controle', () => {
  // Mutation : retirer la puce → rouge.
  // SKILL-272 (Tests 2) : « les deux drapeaux ensemble » devient « plus d’un des trois
  // drapeaux » (la phrase d'erreur de la Portée 1), le titre nomme `--maquette <fichier>`.
  // La puce `--controle` est gardée. Mutation : remettre « les deux drapeaux ensemble » → rouge.
  it('2. § Arguments : la puce `--controle`, et plus d’un des trois drapeaux est une erreur d’usage', () => {
    const s = section(/^## Arguments\b/);
    expect(s).toContain('/refonte-ecran <écran> --controle');
    expect(s).toContain('plus d’un des trois drapeaux');
    expect(skill()).toContain('# /refonte-ecran <écran> [--audit | --controle | --maquette <fichier>]');
  });

  // Mutation : renommer le fichier cité dans la section → rouge ici, et au cas 10 existant
  // (chaque chemin `steps/` cité existe) ; déplacer la section après § Les phases → rouge.
  it('3. § Mode --controle : après § Arguments, avant § Les phases ; cite le fichier, son bloc homedir(), et ne joue aucune phase', () => {
    const brut = skillBrut();
    const iArguments = brut.search(/^## Arguments\b/m);
    const iMode = brut.search(/^## Mode --controle\s*$/m);
    const iPhases = brut.search(/^## Les phases\b/m);
    expect(iMode, '§ Mode --controle introuvable').toBeGreaterThan(-1);
    expect(iMode, '§ Mode --controle doit venir après § Arguments').toBeGreaterThan(iArguments);
    expect(iMode, '§ Mode --controle doit venir avant § Les phases').toBeLessThan(iPhases);
    const raw = extractSection(brut, /^## Mode --controle\s*$/);
    const s = platir(raw);
    expect(s).toContain('steps/refonte-ecran-controle.md');
    expect(s).toContain('aucune des phases 0 à 5 n’est jouée');
    expect(s).toContain('seulement');
    // L'aiguille porte les apostrophes du `join` : la première mention nue du fichier est en prose.
    const bloc = bashBlockContaining(raw, "'refonte-ecran-controle.md'");
    expect(bloc, '§ Mode --controle : le chemin du fichier doit se résoudre dans un bloc bash').not.toBeNull();
    expect(bloc).toContain('homedir()');
    expect(s).toMatch(/illisible[^.]*stopper/);
  });

  // Mutation : retirer « Avant / après » de la phase 4, ou la puce des règles strictes → rouge.
  it('4. § Phase 4 nomme « Avant / après », présentée avant le premier groupe ; § Règles strictes : la puce du mode', () => {
    const p4 = section(/^## Phase 4\b/);
    expect(p4).toContain('« Avant / après »');
    expect(p4).toContain('avant le premier groupe');
    expect(section(/^## Règles strictes\b/)).toContain(
      '`--controle` ne corrige rien et n’écrit que sa trace et sa ligne du registre'
    );
    // La puce existante est gardée telle quelle : elle vaut pour le mode.
    expect(section(/^## Règles strictes\b/)).toContain('Le skill n’ouvre aucun ticket et ne commite pas.');
  });

  // Mutation : déplacer la section après « Non retrouvés » → rouge ; retirer l'un des
  // noms de source ou l'une des phrases → rouge.
  it('5. gabarit 3 : la section « Avant / après » vient avant « Non retrouvés », avec ses sources, ses régimes et sa réserve', () => {
    const g3 = extractSection(gabaritsBrut(), /^## Gabarit 3\b/);
    expect(g3, 'gabarit 3 introuvable').not.toBeNull();
    const iAvantApres = g3.indexOf('Une section **« Avant / après »**');
    const iNonRetrouves = g3.indexOf('Une section **« Non retrouvés »**');
    expect(iAvantApres, 'gabarit 3 : la section « Avant / après » est absente').toBeGreaterThan(-1);
    expect(iNonRetrouves, 'gabarit 3 : la section « Non retrouvés » est absente').toBeGreaterThan(-1);
    expect(iAvantApres, 'la section « Avant / après » s’écrit avant « Non retrouvés »').toBeLessThan(iNonRetrouves);
    const s = platir(g3.slice(iAvantApres, iNonRetrouves));
    for (const source of [
      'retours/existant/7-taches.md',
      'retours/7-taches.md',
      'captures/mesures.json',
      'captures-maquette/mesures.json',
      'premierElementUtile',
    ]) {
      expect(s, `gabarit 3, « Avant / après » : la source « ${source} » manque`).toContain(source);
    }
    expect(s).toContain('non rendu');
    expect(s).toContain('recopiés et jamais recalculés');
    // Les quatre régimes : rôle 7 retiré, cellule non rendue, phase 1 sur captures, --audit.
    expect(s).toContain('Tâches non comparées : rôle 7 retiré, ou rapport absent d’une des deux phases.');
    expect(s).toContain(
      'Gestes de la phase 1 comptés sur captures (site derrière connexion), ceux de la phase 4 sur la maquette jouable.'
    );
    expect(s).toContain('`--audit`');
    expect(s).toContain('« Un écart entre deux passes de parcours peut venir de la passe, pas du design. »');
    expect(s).toContain('seulement dans `synthese.md`');
    // `synthese-existant.md` ne la porte pas.
    expect(s).toContain('`synthese-existant.md`');
  });
});

// SKILL-272 (specs/skill-272.md, § Tests, cas neufs 7 à 12) — le mode `--maquette`, le
// rôle 8 « le doigt et l'accessibilité » et la reprise de revue qui ignore les traces
// `--maquette`. Les cas 1 à 6 de la spec sont des retouches de cas existants, plus haut
// (cas 13, cas 2 de SKILL-248, cas 11, M12, cas 4, cas 22). Les chaînes attendues portent
// l'apostrophe typographique ’.
describe('SKILL-272 — le mode --maquette et le rôle 8 dans /refonte-ecran', () => {
  const g2Lignes = () => {
    const g2 = extractSection(gabaritsBrut(), /^## Gabarit 2\b/);
    expect(g2, 'gabarit 2 introuvable').not.toBeNull();
    return g2.split('\n');
  };
  // Le corps du `### Rôle 8`, borné par le prochain `### ` ou `## `.
  const role8Lignes = () => {
    const out = [];
    let dedans = false;
    for (const l of g2Lignes()) {
      if (/^### Rôle 8\b/.test(l)) {
        dedans = true;
        continue;
      }
      if (dedans && /^#{2,3} /.test(l)) break;
      if (dedans) out.push(l);
    }
    expect(out.length, 'gabarit 2 : la partie « ### Rôle 8 » est introuvable ou vide').toBeGreaterThan(0);
    return out;
  };
  const role8 = () => platir(role8Lignes().join('\n').replace(/^> ?/gm, ''));

  // Mutation : retirer la puce → rouge ; remettre « les deux drapeaux ensemble » → rouge
  // (cas 2 de SKILL-248, retouché).
  it('7. § Arguments : la puce `--maquette <fichier>`, et plus d’un des trois drapeaux est une erreur d’usage', () => {
    const s = section(/^## Arguments\b/);
    expect(s).toContain('/refonte-ecran <écran> --maquette <fichier>');
    expect(s).toContain('aucune des phases 0 à 5 n’est jouée');
    expect(s).toContain('plus d’un des trois drapeaux');
    expect(s).toContain('`--maquette` sans fichier');
    expect(s).toContain('Les trois drapeaux sont exclusifs deux à deux');
  });

  // Mutation : renommer le fichier cité → rouge ici, et au cas 10 existant (chaque chemin
  // `steps/` cité existe) ; déplacer la section après § Les phases → rouge.
  it('8. § Mode --maquette : après § Mode --controle, avant § Les phases ; cite le fichier, son bloc homedir(), et ne joue aucune phase', () => {
    const brut = skillBrut();
    const iControle = brut.search(/^## Mode --controle\s*$/m);
    const iMode = brut.search(/^## Mode --maquette\s*$/m);
    const iPhases = brut.search(/^## Les phases\b/m);
    expect(iMode, '§ Mode --maquette introuvable').toBeGreaterThan(-1);
    expect(iMode, '§ Mode --maquette doit venir après § Mode --controle').toBeGreaterThan(iControle);
    expect(iMode, '§ Mode --maquette doit venir avant § Les phases').toBeLessThan(iPhases);
    const raw = extractSection(brut, /^## Mode --maquette\s*$/);
    const s = platir(raw);
    expect(s).toContain('steps/refonte-ecran-maquette.md');
    expect(s).toContain('aucune des phases 0 à 5 n’est jouée');
    expect(s).toContain('seulement');
    const bloc = bashBlockContaining(raw, "'refonte-ecran-maquette.md'");
    expect(bloc, '§ Mode --maquette : le chemin du fichier doit se résoudre dans un bloc bash').not.toBeNull();
    expect(bloc).toContain('homedir()');
    expect(s).toMatch(/illisible[^.]*stopper/);
    // Les renvois de la Portée 2, cités et non recopiés.
    for (const renvoi of [
      '§ Les relecteurs',
      '§ Les règles',
      '§ Question d’entrée',
      '§ Phase 0',
      '§ Phase 3.5',
      '§ Phase 4',
      '§ Phase 5',
    ]) {
      expect(s, `§ Mode --maquette : le renvoi « ${renvoi} » manque`).toContain(renvoi);
    }
  });

  // Mutation : remettre « Sept rôles » → rouge ; retirer la phrase du rôle 8 → rouge ;
  // retirer la puce des règles strictes → rouge.
  it('9. § Les relecteurs : « Huit rôles », le rôle 8 retenu seulement si la question d’entrée le retient ; § Règles strictes : la puce de `--maquette`', () => {
    const s = section(/^## Les relecteurs\b/);
    expect(s).toContain('Huit rôles');
    expect(s).not.toContain('Sept rôles');
    expect(s).toContain('Seuls les rôles 3 et 4 lisent les règles');
    expect(s).toMatch(/dans la refonte complète, le rôle 8 n’est retenu que si la question d’entrée le retient/);
    expect(s).toContain('proposé, jamais retenu d’office');
    expect(s).toMatch(/en `--maquette`, il l’est/);
    expect(section(/^## Question d’entrée\b/)).toMatch(/liste des relecteurs[^;]*rôle 8/);
    expect(section(/^## Règles strictes\b/)).toContain(
      '`--maquette` n’écrit que la maquette corrigée, des décisions dans la règle de l’écran'
    );
    expect(section(/^## Règles strictes\b/)).toContain('aucun principe numéroté');
  });

  // Mutation : retirer l'interdit de lecture → rouge ; ajouter une locution du filet de
  // `tools/sdd/points-d-arret.json` à la consigne → rouge (le filet est lu dans la donnée).
  it('10. gabarit 2, rôle 8 : aucun fichier de règles ni de dépôt, <NOTE_ACCES>, « Non vérifié », ses deux chemins, aucune locution du filet', () => {
    const r = role8();
    expect(r).toMatch(/⛔ N’ouvre aucun fichier de règles ni de dépôt/);
    expect(r).toContain('<NOTE_ACCES>');
    expect(r).toContain('« Non vérifié »');
    expect(r).toContain('retours/8-accessibilite.md');
    expect(r).toContain('retours/scripts-8/');
    expect(r).toContain('Playwright en Node');
    // Le filet est la donnée du dépôt : le test la lit, il ne la recopie pas.
    const filet = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'tools/sdd/points-d-arret.json'), 'utf8')).filet;
    const re = new RegExp(filet.source, filet.drapeaux);
    for (const l of role8Lignes()) {
      expect(re.test(l), `la consigne du rôle 8 contient une locution du filet : « ${l.trim()} »`).toBe(false);
    }
  });

  // Mutation : retirer « R8 accessibilité » de la légende → rouge ; le placer avant R7 → rouge.
  it('11. gabarit 3 : la légende porte « R8 accessibilité » après « R7 inspection par parcours »', () => {
    const g3 = platir(extractSection(gabaritsBrut(), /^## Gabarit 3\b/) ?? '');
    const iR7 = g3.indexOf('R7 inspection par parcours');
    const iR8 = g3.indexOf('R8 accessibilité');
    expect(iR7, 'gabarit 3 : « R7 inspection par parcours » manque').toBeGreaterThan(-1);
    expect(iR8, 'gabarit 3 : « R8 accessibilité » manque').toBeGreaterThan(-1);
    expect(iR8, '« R8 accessibilité » vient après « R7 inspection par parcours »').toBeGreaterThan(iR7);
  });

  // Mutation : retirer la clause des dossiers `-maquette-` → rouge.
  it('12. § Question d’entrée : la reprise du `parametres.md` d’une revue précédente ignore les dossiers dont le nom contient `-maquette-`', () => {
    const s = section(/^## Question d’entrée\b/);
    expect(s).toMatch(/`parametres.md` le plus récent[^.]*ignore[^.]*`-maquette-`/);
  });
});
