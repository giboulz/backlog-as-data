// Cohérence de forme du skill `/mature` — SKILL-98 (specs/skill-98.md, § Tests).
//
// Ce fichier est nommé d'après son SUJET (le skill `/mature`), jamais d'après le
// ticket qui le crée : il survivra à SKILL-98, et SKILL-99 (barrière, challenger
// vierge, dosage) y écrira à son tour.
//
// ⛔ Ce qu'il n'est PAS :
//   - un test de plafond de taille — `__tests__/skill-size-ceiling-coherence.test.js`
//     est réservé aux plafonds, on n'y mêle aucune assertion de prose ;
//   - un test de forme générique sur `commands/**` —
//     `__tests__/commands-shape-coherence.test.js` (déjà > 4 200 lignes) balaie
//     tout le dossier pour F1/F2/F3/R1/D2, et `commands/mature.md` y entre
//     automatiquement par `listCommandFiles()`. Ici on ne vérifie que ce qui est
//     PROPRE à `/mature` : les décisions D1 à D10 de sa spec.
//
// Chaque `it()` nomme sa mutation-témoin en commentaire — la mutation qui doit le
// faire rougir. Une assertion dont on n'a pas vu le rouge ne prouve rien.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { describe, it, expect } from 'vitest';
import { estBandeauDe, texteBandeau } from './helpers/bandeau-supersession.js';
// ⛔ La découpe par ancres littérales et l'aplatissement sont DÉJÀ promus dans
// le registre partagé (`sectionEntre`, `platir`). Les recopier ici rouvrirait
// la divergence silencieuse que specs/skill-43.md a déjà payée une fois.
// ⚠️ Des aplatissements `.replace(/\s+/g, ' ')` écrits INLINE subsistent plus
// bas : ceux-là PRÉEXISTENT à SKILL-140 (SKILL-99) et ne sont pas re-touchés
// par lui. Tout aplatissement NEUF passe par `platir` — c'est le cas des trois
// que SKILL-140 crée (`etape1Plat`, `etape5Plat`, `etape55Plat`), sans quoi un
// durcissement futur du registre les laisserait comparer sur une normalisation
// périmée pendant que `plancher()`, lui, suivrait la neuve.
import { platir, sectionEntre } from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const MATURE_FILE = 'commands/mature.md';
const SDD_FILE = 'commands/sdd-run-ticket.md';
const REGLE_FILE = 'rules/maturation.md';
const BACKLOG_FILE = 'commands/backlog.md';

// Lecture TOLÉRANTE à l'absence (rend `null`) : c'est le cas 1 ci-dessous qui doit
// rougir en NOMMANT le fichier manquant, pas la phase de collecte de vitest qui
// exploserait sur un ENOENT au chargement du module.
function lire(rel) {
  const abs = path.join(REPO_ROOT, rel);
  if (!fs.existsSync(abs)) return null;
  return fs.readFileSync(abs, 'utf8').replace(/\r\n/g, '\n');
}

function lireOuVide(rel) {
  return lire(rel) ?? '';
}

// Les contrôles de la méthode sont une liste numérotée dont chaque titre est en
// gras : `1. **Grep le nom, …**`. On extrait les titres, pas leur numérotation.
//
// ⛔ Helper de MODULE, jamais recopié dans une famille : MAT4 (« le skill n'en
// recopie aucun ») et MAT60 (« § Étape 5 n'en recopie aucun ») s'en servent
// tous les deux. Une seconde copie garderait l'ancien motif le jour où
// `rules/maturation.md` change la forme de ses titres — MAT4 serait corrigé
// (son ancre de vie l'y force), la copie non, et elle resterait VERTE sur un
// titre qu'elle ne voit plus. C'est la divergence silencieuse que l'en-tête de
// `helpers/prompt-blocks.js` existe pour empêcher.
function titresDeControle() {
  const regle = lire(REGLE_FILE) ?? '';
  const titres = [];
  const re = /^\d+\.\s+\*\*(.+?)\*\*/gm;
  let m;
  while ((m = re.exec(regle)) !== null) titres.push(m[1]);
  return titres;
}

// Découpe une section de niveau `##` : du titre qui CONTIENT `titre` jusqu'au
// prochain `## ` (les sous-titres `### ` restent DANS la section — c'est là que
// vit le régime (d) de la gate, D8).
function section(raw, titre) {
  const lignes = raw.split('\n');
  const debut = lignes.findIndex((l) => l.startsWith('## ') && l.includes(titre));
  if (debut === -1) return null;
  let fin = lignes.length;
  for (let i = debut + 1; i < lignes.length; i++) {
    if (lignes[i].startsWith('## ')) {
      fin = i;
      break;
    }
  }
  return lignes.slice(debut, fin).join('\n');
}

function sectionOuEchec(raw, titre, nomFichier = MATURE_FILE) {
  const s = section(raw, titre);
  expect(s, `${nomFichier} : aucune section \`## …${titre}…\` — la structure de D2 ` +
    `n'est pas une suggestion, le § Tests s'y ancre.`).not.toBeNull();
  return s;
}

// SKILL-173 — les trois fichiers d'étape de /mature (steps/mature-*.md). Le corps
// des sous-sections déplacées y vit ; le tronc (commands/mature.md) n'en garde
// qu'un pointeur. Une assertion de PRÉSENCE sur un passage déplacé lit ces
// fichiers, jamais le tronc — même fond, autre lieu.
const STEP_CHALLENGE_FILE = 'steps/mature-challenge.md';
const STEP_INVENTAIRE_FILE = 'steps/mature-inventaire.md';
const STEP_OUVERTURE_FILE = 'steps/mature-ouverture.md';

// Le tronc ET les trois fichiers d'étape : le périmètre d'une assertion d'ABSENCE
// (aucun titre de contrôle recopié, aucun id littéral dans un bloc bash, aucun
// `~/.claude`). Une assertion d'absence posée sur `commands/mature.md` seul reste
// verte quand le texte part — sans plus rien garder : elle s'étend donc aux
// fichiers qui l'ont reçu.
const MATURE_ET_STEPS = [MATURE_FILE, STEP_CHALLENGE_FILE, STEP_INVENTAIRE_FILE, STEP_OUVERTURE_FILE];

// Corps entier d'un fichier d'étape, ou échec NOMMANT le fichier manquant.
function stepOuEchec(rel) {
  const s = lire(rel);
  expect(
    s,
    `${rel} est absent — le corps déplacé de commands/mature.md n'a plus de domicile.`
  ).not.toBeNull();
  return s;
}

// Extraction dédiée au format « liste de puces contiguës » de
// `commands/backlog.md` § Étape 1 — même fonction que
// `extractBulletContaining` de `__tests__/backlog-skill-msys-coherence.test.js`
// (non partagée entre les deux fichiers, pas de module commun à ce jour) : on
// repère la ligne de tête de la puce qui contient `needle` (une ligne
// commençant par `- `), puis on capture jusqu'à la ligne suivante qui
// commence elle-même par `- ` (puce suivante) ou une ligne vide (fin de
// liste) — jamais au-delà.
function extractBulletContaining(text, needle) {
  const lines = text.split('\n');
  const startIdx = lines.findIndex((l) => l.includes(needle));
  if (startIdx === -1) return null;
  let bulletStart = startIdx;
  while (bulletStart > 0 && !/^-\s/.test(lines[bulletStart])) bulletStart--;
  if (!/^-\s/.test(lines[bulletStart])) return null;
  let bulletEnd = bulletStart + 1;
  while (bulletEnd < lines.length && !/^-\s/.test(lines[bulletEnd]) && lines[bulletEnd].trim() !== '') {
    bulletEnd++;
  }
  return lines.slice(bulletStart, bulletEnd).join('\n');
}

describe('MAT1 (SKILL-98, D2) — le skill /mature existe', () => {
  // ⚠️ Mutation-témoin : supprimer commands/mature.md → rouge.
  it(`${MATURE_FILE} existe et n'est pas vide`, () => {
    const raw = lire(MATURE_FILE);
    expect(raw, `${MATURE_FILE} est absent — le skill /mature est le livrable de ` +
      `SKILL-98.`).not.toBeNull();
    expect(
      raw.trim().length,
      `${MATURE_FILE} existe mais son contenu est blanc.`
    ).toBeGreaterThan(0);
  });
});

describe('MAT2 (SKILL-98, D1) — la description EST la ligne 1', () => {
  // Un commands/*.md de ce dépôt n'a pas de frontmatter : la description offerte
  // au modèle pour le déclenchement en langage naturel est le titre `#` de la
  // ligne 1 (constat : `head -1 commands/*.md` contre le listing de skills).
  //
  // DEUX assertions séparées, délibérément : une seule les laisserait disparaître
  // à moitié (le titre sans les déclencheurs, ou l'inverse).
  const ligne1 = () => lireOuVide(MATURE_FILE).split('\n')[0] ?? '';

  // ⚠️ Mutation-témoin : remplacer la ligne 1 par un paragraphe sans `# ` → rouge.
  it('la ligne 1 est un titre `# ` et nomme /mature', () => {
    const l = ligne1();
    expect(l.startsWith('# '), `${MATURE_FILE} ligne 1 = ${JSON.stringify(l)} — ` +
      `ce n'est pas un titre \`# \`, donc ce n'est pas la description du skill.`).toBe(true);
    expect(l, `${MATURE_FILE} ligne 1 ne nomme pas /mature.`).toContain('/mature');
  });

  // ⚠️ Mutation-témoin : réduire la ligne 1 à `# /mature — maturer un ticket`
  // → rouge (plus aucun mot de lot, donc plus aucun déclencheur « mature la
  // première vague » / « ok pour les 3, mature le »).
  it('la ligne 1 porte au moins un mot de LOT (déclencheur en langage naturel)', () => {
    const l = ligne1();
    expect(
      /lot|vague|plusieurs/i.test(l),
      `${MATURE_FILE} ligne 1 = ${JSON.stringify(l)} — elle ne porte aucun mot de ` +
        `lot (lot · vague · plusieurs). L'unité de /mature est le LOT (D3) et la ` +
        `ligne 1 est le SEUL endroit où ce déclencheur se place (D1).`
    ).toBe(true);
  });
});

describe('MAT3 (SKILL-98, D3) — les deux régimes d’appel sont écrits', () => {
  const args = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Arguments');

  // ⚠️ Mutation-témoin : retirer la forme variadique de § Arguments → rouge.
  it('§ Arguments porte la forme variadique (N ids)', () => {
    expect(
      /<ID\.\.\.>|plusieurs ids|N ids/i.test(args()),
      `${MATURE_FILE} § Arguments ne dit pas que le verbe prend N ids — l'unité ` +
        `de /mature est le lot, pas le ticket (D3).`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer le paragraphe « sans argument » → rouge.
  it('§ Arguments porte le cas SANS argument', () => {
    expect(
      /sans argument/i.test(args()),
      `${MATURE_FILE} § Arguments ne traite pas l'appel sans argument — le régime ` +
        `le plus fréquent en milieu de conversation (D3).`
    ).toBe(true);
  });
});

describe('MAT4 (SKILL-98, D4) — la méthode est POINTÉE, jamais recopiée', () => {
  // Deux titres de contrôle LITTÉRAUX, recopiés ici en dur — et c'est assumé :
  // ils ne servent qu'à prouver que l'EXTRACTEUR ci-dessous voit encore quelque
  // chose. Si la règle les reformule, le premier `it` rougit en demandant de les
  // ré-ancrer ; il ne valide jamais le vide.
  //
  // ⛔ Ce qu'ils ne sont PAS : la liste sur laquelle « n'en recopie aucun » est
  // vérifié. Cette liste-là est EXTRAITE de rules/maturation.md à chaque run
  // (`titresDeControle()`), sinon un ticket qui reformule un contrôle DANS la
  // règle et recopie la nouvelle formulation dans le skill passerait au vert — le
  // second `it` ne connaîtrait que les littéraux d'origine. C'est le scénario
  // exact de SKILL-99, qui réécrit `rules/maturation.md`.
  const ANCRES_DE_VIE = [
    'Grep le nom, pas seulement ses porteurs connus.',
    'Ne jamais figer une valeur allouée en premier-arrivé.',
  ];

  // `titresDeControle()` vit au niveau MODULE (en tête de ce fichier) : MAT60
  // le rejoue contre la § Étape 5 amendée, et une seconde copie divergerait en
  // silence le jour où la forme des titres change.

  it(`${REGLE_FILE} porte bien les deux titres de contrôle servant d'ancre de vie`, () => {
    const regle = lire(REGLE_FILE);
    expect(regle, `${REGLE_FILE} est absent — ce test n'a RIEN vérifié.`).not.toBeNull();
    for (const ancre of ANCRES_DE_VIE) {
      expect(
        regle,
        `${REGLE_FILE} ne porte plus ${JSON.stringify(ancre)} : l'ancre de vie de ` +
          `MAT4 est morte, ré-ancre-la sur un titre de contrôle réel plutôt que de ` +
          `la laisser valider le vide.`
      ).toContain(ancre);
    }
  });

  // ⚠️ Mutation-témoin : casser le motif d'extraction (retirer le gras d'un titre
  // dans rules/maturation.md) → rouge, au lieu de rendre une liste vide en silence.
  it(`les titres de contrôle sont EXTRAITS de ${REGLE_FILE}, pas figés ici`, () => {
    const titres = titresDeControle();
    expect(
      titres.length,
      `L'extracteur ne rend AUCUN titre de contrôle depuis ${REGLE_FILE} — le ` +
        `format de la liste a changé, et le troisième \`it\` de MAT4 ne vérifierait ` +
        `plus rien tout en restant vert.`
    ).toBeGreaterThan(0);
    for (const ancre of ANCRES_DE_VIE) {
      expect(
        titres,
        `L'extracteur ne retrouve pas ${JSON.stringify(ancre)} parmi les titres ` +
          `qu'il rend (${JSON.stringify(titres)}) — il lit le mauvais motif.`
      ).toContain(ancre);
    }
  });

  // ⚠️ Mutation-témoin : recopier les contrôles de la méthode dans le skill → rouge.
  it(`${MATURE_FILE} cite rules/maturation.md et n'en recopie aucun contrôle`, () => {
    const raw = lireOuVide(MATURE_FILE);
    expect(
      raw,
      `${MATURE_FILE} ne cite pas ${REGLE_FILE} — la méthode n'a qu'un domicile, ` +
        `le skill y renvoie (D4).`
    ).toContain('rules/maturation.md');
    // SKILL-173 : l'absence couvre le tronc ET les trois steps/mature-*.md.
    const tout = MATURE_ET_STEPS.map(lireOuVide).join('\n');
    const recopies = titresDeControle().filter((t) => tout.includes(t));
    expect(
      recopies,
      `${MATURE_ET_STEPS.join(' + ')} recopie ${JSON.stringify(recopies)} — un titre de contrôle ` +
        `de la méthode, LU dans ${REGLE_FILE} à l'instant. Une seconde copie diverge ` +
        `en silence : pointe, ne recopie pas.`
    ).toEqual([]);
  });
});

describe('MAT5 (SKILL-98, D4) — aucun `~/` littéral pour résoudre la méthode', () => {
  // Redondant avec D2 de commands-shape-coherence.test.js, et DÉLIBÉRÉMENT : ce
  // test-ci nomme la RAISON (PowerShell n'expanse pas le tilde dans un argument,
  // et ni bash ni PowerShell ne l'expansent entre guillemets), l'autre balaie le
  // dossier sans savoir pourquoi ce fichier-là y tient.
  //
  // ⚠️ Mutation-témoin : écrire `~/.claude/rules/maturation.md` dans le skill → rouge.
  it(`${MATURE_FILE} résout par homedir() et ne porte aucun \`~/.claude\``, () => {
    const raw = lireOuVide(MATURE_FILE);
    // SKILL-173 : l'absence couvre le tronc ET les trois steps/mature-*.md.
    const tildes = MATURE_ET_STEPS.map(lireOuVide).join('\n').match(/~\/\.claude/g) ?? [];
    expect(
      tildes,
      `${MATURE_FILE} porte ${tildes.length} occurrence(s) de \`~/.claude\` — ` +
        `PowerShell (shell par défaut) n'expanse pas le tilde dans un argument ; ` +
        `résous par homedir(), ou écris "$HOME/.claude".`
    ).toEqual([]);
    expect(
      raw,
      `${MATURE_FILE} ne résout le fichier de méthode par aucun homedir() — le ` +
        `chemin de rules/maturation.md se CALCULE, il ne s'écrit pas (D4).`
    ).toContain('homedir()');
  });
});

describe('MAT6 (SKILL-98, D5) — `escalations` précède la maturation', () => {
  const ESCALADES = "Étape 2 — Escalades d'abord";
  const TRIPLET = 'Étape 6 — Poser le triplet';

  // ⚠️ Mutation-témoin : déplacer l'étape des escalades après l'étape du triplet
  // → rouge.
  it(`« ${ESCALADES} » est écrite AVANT « ${TRIPLET} »`, () => {
    const raw = lireOuVide(MATURE_FILE);
    const iEsc = raw.indexOf(`## ${ESCALADES}`);
    const iTri = raw.indexOf(`## ${TRIPLET}`);
    expect(iEsc, `${MATURE_FILE} : section « ${ESCALADES} » introuvable.`).toBeGreaterThan(-1);
    expect(iTri, `${MATURE_FILE} : section « ${TRIPLET} » introuvable.`).toBeGreaterThan(-1);
    expect(
      iEsc,
      `${MATURE_FILE} : l'étape des escalades doit précéder celle du triplet — ` +
        `lire les escalades APRÈS avoir maturé, c'est ne pas les avoir lues (D5).`
    ).toBeLessThan(iTri);
  });

  // Ancrage sur l'APPEL CLI, pas sur la sous-chaîne « escalations » en prose (même
  // principe que MAT16 pour `new`, ci-dessous) : une section qui parle
  // d'escalades sans jamais interroger l'outil ne fait rien.
  //
  // ⚠️ Mutation-témoin : retirer l'appel `backlog.mjs … escalations` de l'Étape 2
  // → rouge.
  it(`« ${ESCALADES} » appelle réellement backlog.mjs escalations`, () => {
    const s = sectionOuEchec(lireOuVide(MATURE_FILE), ESCALADES);
    expect(
      /backlog\.mjs"?\s+escalations/.test(s),
      `${MATURE_FILE} § « ${ESCALADES} » ne contient aucun appel ` +
        `\`backlog.mjs … escalations\` — la bascule en arbitrage est ` +
        `INCONDITIONNELLE, elle ne se raconte pas, elle s'exécute (D5).`
    ).toBe(true);
  });
});

describe('MAT7 (SKILL-98, D6) — le format d’arbitrage est figé, attente comprise', () => {
  const arb = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 3 — Arbitrage');

  // ⚠️ Mutation-témoin : retirer « préco » → rouge ; retirer l'attente → rouge.
  it('§ Étape 3 porte le bloc « problème »', () => {
    expect(/problème/i.test(arb()), `${MATURE_FILE} § Étape 3 : bloc « problème » ` +
      `absent (D6).`).toBe(true);
  });

  it('§ Étape 3 porte le bloc « options »', () => {
    expect(/options/i.test(arb()), `${MATURE_FILE} § Étape 3 : bloc « options » ` +
      `absent (D6) — sans les issues possibles et leur coût, la préco n'est pas ` +
      `un arbitrage mais une décision prise à la place de l'utilisateur.`).toBe(true);
  });

  it('§ Étape 3 porte le bloc « préco »', () => {
    expect(/préco/i.test(arb()), `${MATURE_FILE} § Étape 3 : bloc « préco » absent ` +
      `(D6) — c'est le format que l'utilisateur redemande systématiquement.`).toBe(true);
  });

  it('§ Étape 3 rend la main et ATTEND', () => {
    expect(
      /attendre|attente/i.test(arb()),
      `${MATURE_FILE} § Étape 3 : l'attente a disparu — c'est le SEUL point ` +
        `d'arrêt bloquant du skill, sans défaut implicite (D6). Un arbitrage ` +
        `affiché puis refermé tout seul n'est pas un arbitrage.`
    ).toBe(true);
  });
});

describe('MAT8 (SKILL-98, D7 a) — la gate conditionne réellement le `close`', () => {
  const gate = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 4 — Gate de fermeture');

  // ⚠️ Mutation-témoin : garder l'appel `escalations close` en retirant la phrase
  // qui le conditionne → rouge. Une gate sans son geste bloquant est exactement ce
  // que SKILL-98 refuse de livrer.
  it('§ Étape 4 réunit `escalations close`, `Escalades (D10)` et la phrase qui conditionne', () => {
    const s = gate();
    expect(s, `${MATURE_FILE} § Étape 4 n'appelle pas \`escalations close\`.`).toContain(
      'escalations close'
    );
    expect(
      s,
      `${MATURE_FILE} § Étape 4 ne nomme pas la section \`## Escalades (D10)\` — ` +
        `la gate ne dit pas OÙ la ligne de diagnostic s'écrit (D7).`
    ).toContain('Escalades (D10)');
    expect(
      s,
      `${MATURE_FILE} § Étape 4 : la phrase qui BLOQUE le close a disparu. ` +
        `Sans elle il reste un appel CLI documenté, pas une gate.`
    ).toContain('Pas de `escalations close` sans');
    expect(
      s,
      `${MATURE_FILE} § Étape 4 n'exige aucune « ligne de diagnostic ».`
    ).toContain('ligne de diagnostic');
  });
});

describe('MAT9 (SKILL-98, D7 a) — les DEUX issues du diagnostic sont écrites', () => {
  // Deux `it()` distincts, pour la raison exacte de D3 de SKILL-94 : une assertion
  // unique les laisserait disparaître à moitié sans rougir.
  const gate = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 4 — Gate de fermeture');

  // ⚠️ Mutation-témoin : retirer « un numéro (1 à 7) » → rouge.
  it('§ Étape 4 écrit la première issue : un numéro (1 à 7)', () => {
    expect(
      gate(),
      `${MATURE_FILE} § Étape 4 : la première issue de la question fermée a ` +
        `disparu. « Quel contrôle aurait dû l'attraper ? » n'a que deux réponses.`
    ).toContain('un numéro (1 à 7)');
  });

  // ⚠️ Mutation-témoin : retirer `aucun` → rouge. L'ancrage exige les deux issues
  // sur la MÊME ligne : `aucun` écrit ailleurs dans la section (le régime (d) le
  // cite aussi) ne suffit pas à rendre la question fermée.
  it('§ Étape 4 écrit la seconde issue : `aucun`, à côté de la première', () => {
    expect(
      /un numéro \(1 à 7\)[^\n]{0,80}`aucun`/.test(gate()),
      `${MATURE_FILE} § Étape 4 : la seconde issue (\`aucun\`) ne figure pas aux ` +
        `côtés de la première. Sans elle, « la méthode a un trou » devient ` +
        `indiscernable de « je ne l'ai pas suivie » — deux problèmes aux réponses ` +
        `opposées.`
    ).toBe(true);
  });
});

describe('MAT10 (SKILL-98, D7 b/c/e) — les trois autres régimes sont couverts', () => {
  const gate = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 4 — Gate de fermeture');

  // ⚠️ Mutation-témoin : supprimer la ligne (b) → rouge.
  it('§ Étape 4 traite (b) — une E1 qui conteste une décision produit', () => {
    expect(
      /décision produit/i.test(gate()),
      `${MATURE_FILE} § Étape 4 ne dit pas ce qu'elle fait d'une E1 qui conteste ` +
        `une décision PRODUIT : la méthode n'y est pas en cause, exiger un ` +
        `diagnostic y serait un rituel vide (D7 b).`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : supprimer la ligne E3 → rouge.
  it('§ Étape 4 traite (c) — une E3', () => {
    expect(
      /\(c\)[^\n]*\bE3\b/.test(gate()),
      `${MATURE_FILE} § Étape 4 ne dit pas ce qu'elle fait d'une E3 (la correction ` +
        `cassait un test vert) — le rituel de rules/maturation.md ne porte que sur ` +
        `le premier régime, la gate doit couvrir les cinq (D7 c).`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : supprimer la ligne (e) → rouge.
  it('§ Étape 4 traite (e) — une escalade déjà close', () => {
    expect(
      /déjà close/i.test(gate()),
      `${MATURE_FILE} § Étape 4 ne dit pas ce qu'elle fait d'une escalade DÉJÀ ` +
        `close (visible en \`escalations --all\`) : ne rien faire, ne pas ` +
        `re-fermer (D7 e).`
    ).toBe(true);
  });
});

describe('MAT11 (SKILL-98, D8) — l’id du SKILL-NN de (d) n’est pas figé', () => {
  // SKILL-173 : le régime (d) vit dans steps/mature-ouverture.md.
  const gate = () => stepOuEchec(STEP_OUVERTURE_FILE);

  // ⚠️ Mutation-témoin : remplacer la règle d'allocation par un id littéral → rouge.
  it('§ Étape 4 pose l’INTERDIT (aucun id inventé ni pré-écrit)', () => {
    expect(
      /n'invente aucun id|jamais pré-écrit|n'en pré-écris aucun/i.test(gate()),
      `${STEP_OUVERTURE_FILE} n'interdit pas d'inventer l'id du SKILL-NN ` +
        `ouvert en (d) — un id dérivé d'un \`list\` lu plus tôt est une course ` +
        `perdue face à une session parallèle (contrôle 6 de la méthode).`
    ).toBe(true);
  });

  it('§ Étape 4 pose la RÈGLE D’ALLOCATION (constat au moment d’ouvrir, reprise de l’id proposé)', () => {
    const s = gate();
    expect(
      /prochain libre/i.test(s),
      `${STEP_OUVERTURE_FILE} ne dit pas de constater le prochain id libre AU ` +
        `MOMENT d'ouvrir le ticket (D8).`
    ).toBe(true);
    expect(
      /reprends l'id|reprendre l'id/i.test(s),
      `${STEP_OUVERTURE_FILE} ne dit pas de REPRENDRE l'id que \`new\` propose ` +
        `quand il refuse — incrémenter de soi-même rejoue la course (D8).`
    ).toBe(true);
  });
});

describe('MAT12 (SKILL-98, D9) — le triplet passe par l’outil, avec --date', () => {
  const etape6 = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 6 — Poser le triplet');

  // ⚠️ Mutation-témoin : retirer `--date` → rouge. Le CLI n'invente JAMAIS une
  // date : sans le drapeau la commande échoue à l'exécution, et rien ne l'aurait
  // dit avant.
  it('§ Étape 6 appelle backlog.mjs mature avec --model, --effort, --review et --date', () => {
    const s = etape6();
    expect(
      /backlog\.mjs"?\s+mature/.test(s),
      `${MATURE_FILE} § Étape 6 ne passe pas par l'outil : le triplet ne s'écrit ` +
        `JAMAIS à la main dans le frontmatter (D9).`
    ).toBe(true);
    for (const flag of ['--model', '--effort', '--review', '--date']) {
      expect(
        s,
        `${MATURE_FILE} § Étape 6 : ${flag} manquant. Maturer, c'est poser le ` +
          `TRIPLET et dater — un drapeau manquant, c'est la commande qui échoue ` +
          `chez l'utilisateur.`
      ).toContain(flag);
    }
  });
});

// ⚠️ RÉÉCRIT par SKILL-134 (D4) — pas supprimé. Ce describe exigeait la chaîne
// `défaut oui` dans le § Récap : c'était la décision D9 de SKILL-98, que
// SKILL-134 RENVERSE (« le chemin nominal ne porte aucune interrogation »).
// Renversement assumé, marqué par un bandeau de supersession en tête de
// `### D9` de specs/skill-98.md et sur l'item 13 de son § Tests.
//
// Il garde son numéro et son domicile : la mutation-témoin « réintroduire la
// question dans le bandeau » doit rester rouge quelque part, et MAT13 en est
// l'adresse historique. Le RÉGIME complet (bandeau puis gate, liste fermée de
// signaux, sémantique de la réponse) vit dans son fichier de sujet,
// `__tests__/recap-bandeau-gate-coherence.test.js`.
describe('MAT13 (SKILL-134, D1/D3) — le bandeau du récap ne pose aucune question', () => {
  // ⚠️ Mutation-témoin : réintroduire `Procéder ? (oui / non — défaut oui)`
  // dans le PREMIER bloc de code de la section → rouge.
  it('§ Récap avant effets de bord existe et son PREMIER bloc n’est pas interrogatif', () => {
    const s = sectionOuEchec(lireOuVide(MATURE_FILE), 'Récap avant effets de bord');
    // Le premier bloc clôturé de la section — le bandeau. Même borne que
    // `gabarit()` de MAT46 ci-dessous, pour la même raison (D6) : ne PAS
    // passer par « Procéder ? », qui survivait dans le bloc de GATE et
    // élargissait la fenêtre jusqu'à lui — bloc retiré par SKILL-236 (D4),
    // mais la borne au premier bloc reste la seule qui désigne le bandeau.
    const m = s.match(/```\n([\s\S]*?)\n```/);
    expect(
      m,
      `${MATURE_FILE} § Récap avant effets de bord : aucun bloc de code — le ` +
        `bandeau a disparu.`
    ).not.toBeNull();
    expect(
      /Procéder \?/.test(m[1]),
      `${MATURE_FILE} § Récap avant effets de bord : le BANDEAU porte « Procéder ? ». ` +
        `Un skill invoqué EXPLICITEMENT ne redemande pas l'autorisation qu'il ` +
        `vient de recevoir : sur le chemin nominal il n'y a aucune question, ` +
        `donc plus rien à quoi un défaut pourrait s'attacher (SKILL-134, D1/D3).`
    ).toBe(false);
    expect(
      s,
      `${MATURE_FILE} § Récap avant effets de bord porte encore « défaut oui » — ` +
        `la gate conditionnelle n'a AUCUN défaut, dans aucune de ses deux ` +
        `moitiés (SKILL-134, D3).`
    ).not.toContain('défaut oui');
  });
});

describe('MAT14 (SKILL-98, D10) — la prémisse est écrite dans les DEUX sens', () => {
  // ⚠️ Mutation-témoin : retirer `/mature` de la cellule `maturing` → rouge.
  it(`${MATURE_FILE} nomme /sdd-run-ticket`, () => {
    expect(
      lireOuVide(MATURE_FILE),
      `${MATURE_FILE} ne nomme pas /sdd-run-ticket — /mature EST sa prémisse, et ` +
        `le dire est la moitié du câblage (D10).`
    ).toContain('/sdd-run-ticket');
  });

  it(`${SDD_FILE} nomme /mature dans sa cellule \`maturing\``, () => {
    const raw = lireOuVide(SDD_FILE);
    const cellule = raw
      .split('\n')
      .find((l) => l.startsWith('| `maturing` |'));
    expect(
      cellule,
      `${SDD_FILE} : la cellule \`maturing\` du tableau de l'Étape 1.5 est ` +
        `introuvable — l'ancre de MAT14 est morte.`
    ).toBeDefined();
    // `(?![-A-Za-z])` : un skill dont le nom PROLONGE `mature` par un tiret
    // (ex. un futur `/mature-quelquechose`) ne compte pas pour `/mature`.
    expect(
      /\/mature(?![-A-Za-z])/.test(cellule),
      `${SDD_FILE} : la cellule \`maturing\` ne nomme pas /mature. C'est le seul ` +
        `endroit où un utilisateur bloqué sur un ticket non maturé apprend que le ` +
        `verbe existe (D10) — la commande CLI nue reste derrière, en équivalent.`
    ).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Familles MAT15 à MAT21 — gate de revue de SKILL-98.
//
// Elles gardent des défauts que la première passe avait laissés passer, et qui
// ont TOUS le même mode de défaillance : le skill décrit un comportement de
// l'outil `backlog.mjs` que l'outil n'a pas. D'où la forme récurrente ci-dessous
// — une assertion sur le skill, DOUBLÉE d'une assertion de vie sur le bundle
// vendorisé `tools/backlog/backlog.mjs`, qui vit dans CE dépôt. Sans la seconde,
// l'ancre meurt le jour où le bundle change de message et le test continue de
// valider une prose devenue fausse (contrôle 7 de la méthode : une clause qui
// énonce un fait constatable cite le moyen de le constater).
//
// ⛔ Le bundle porte ses chaînes accentuées sous forme d'échappements `\xE9` :
// n'y ancre QUE des sous-chaînes sans accent, sous peine d'un faux rouge.
// ---------------------------------------------------------------------------

const BUNDLE_FILE = 'tools/backlog/backlog.mjs';

function bundle() {
  const raw = lire(BUNDLE_FILE);
  expect(
    raw,
    `${BUNDLE_FILE} est absent — les ancres de vie de MAT15+ ne vérifient RIEN.`
  ).not.toBeNull();
  return raw;
}

// Même extraction que F2/F3 de commands-shape-coherence.test.js, refaite ici
// plutôt qu'importée : ce fichier appartient à SKILL-98 et ne doit pas coupler
// sa collecte à un helper d'un autre ticket (style de la maison, cf. la triple
// copie de `findDeclared`).
function blocsBash(raw) {
  const blocs = [];
  let courant = null;
  for (const ligne of raw.split('\n')) {
    if (/^\s*```bash\s*$/.test(ligne)) {
      courant = [];
      continue;
    }
    if (courant !== null && /^\s*```\s*$/.test(ligne)) {
      blocs.push(courant.join('\n'));
      courant = null;
      continue;
    }
    if (courant !== null) courant.push(ligne);
  }
  return blocs;
}

describe('MAT15 (gate) — aucune mutation avant le récap', () => {
  // Le skill s'exécute section par section : les CINQ étapes qui MUTENT
  // (Étape 4 `escalations close` et `new`, Étape 5 les corps de spec, Étape 5.5
  // la section `## Challenge`, Étape 6 `mature`) sont toutes écrites AVANT le
  // § Récap. Le récap ne peut donc pas tenir sa promesse (« avant toute
  // mutation ») par sa seule position — chaque étape mutante doit y RENVOYER,
  // comme /reflect le fait inline.
  //
  // ⚠️ Gate de revue, finding 10 (SKILL-99) : l'Étape 5.5 (nouvelle, § Challenge
  // — dosage puis spawn) MUTE elle aussi (elle écrit `## Challenge` dans le
  // corps des specs) et l'affirme explicitement (« ⛔ Cette écriture est une
  // mutation… »), mais la boucle ne la balayait pas — un ticket qui aurait
  // retiré son renvoi serait resté invisible. Ajoutée à la liste.
  //
  // ⚠️ Mutation-témoin : retirer le renvoi au récap d'une des CINQ étapes →
  // rouge (Étape 5.5 comprise : retirer sa phrase « ⛔ Cette écriture est une
  // mutation… » → rouge).
  for (const titre of [
    'Étape 4 — Gate de fermeture',
    'Étape 5 — Maturer',
    'Étape 5.5 — Challenge (dosage puis spawn)',
    'Étape 6 — Poser le triplet',
  ]) {
    it(`§ ${titre} renvoie au récap avant de muter`, () => {
      const s = sectionOuEchec(lireOuVide(MATURE_FILE), titre);
      expect(
        s,
        `${MATURE_FILE} § ${titre} mute sans renvoyer au « Récap avant effets de ` +
          `bord », qui est écrit APRÈS elle. Répondre « non » à un récap déjà ` +
          `dépassé n'annule rien.`
      ).toContain('Récap avant effets de bord');
    });
  }

  // ⚠️ Mutation-témoin : retirer `new` ou les écritures de corps de l'énumération
  // du récap → rouge. La première passe n'énumérait que `escalations close` et
  // `mature` — les deux mutations les plus lourdes n'étaient pas annoncées.
  // ⚠️ SKILL-101, D3 : le ticket TRAITANT est une cinquième mutation — l'énumération
  // passe de quatre à cinq paires.
  it('§ Récap énumère les CINQ mutations, pas seulement les deux appels CLI', () => {
    const section4 = sectionOuEchec(lireOuVide(MATURE_FILE), 'Récap avant effets de bord');
    // L'ÉNUMÉRATION elle-même, pas la section entière : `new` et `mature` sont
    // nommés ailleurs dans le § Récap (rappel de commit, clause de promotion) et
    // absorberaient la disparition d'un item de la liste.
    const enumeration = section4
      .split('\n')
      .filter((l) => /^\d+\.\s/.test(l) || /^\s{3,}\S/.test(l))
      .join('\n');
    expect(
      enumeration.trim().length,
      `${MATURE_FILE} § Récap ne porte aucune énumération numérotée des mutations.`
    ).toBeGreaterThan(0);
    const s = enumeration;
    for (const [quoi, motif] of [
      ['la fermeture d’escalade', /escalations close/],
      // ⚠️ Gate de revue (finding 5) : /\bnew\b/ ne distingue plus l'item 2 de
      // l'item 3 depuis l'ajout du ticket traitant — les DEUX items contiennent
      // « new ». Ancré sur « régime (d) », discriminant propre à l'item 2.
      ['l’ouverture du ticket du régime (d)', /r[ée]gime \(d\)/],
      ['l’ouverture du ticket traitant', /ticket traitant/],
      ['les écritures de corps de spec', /corps de spec|sections? de spec|§ Portée/],
      ['la pose du triplet', /\bmature\b/],
    ]) {
      expect(
        motif.test(s),
        `${MATURE_FILE} § Récap n'annonce pas ${quoi}. Un récap qui n'énumère ` +
          `qu'une partie des effets de bord fait dire « oui » à ce qu'on n'a pas lu.`
      ).toBe(true);
    }
  });

  // ⛔ Assertion NEUVE (SKILL-101, § Tests cas 6), pas seulement un amendement de
  // la boucle ci-dessus : celle-ci vérifie les paires de l'énumération, jamais le
  // mot-compte LITTÉRAL de la phrase qui l'introduit. Ajouter une cinquième paire
  // à l'énumération sans corriger « quatre » dans cette phrase laisserait « les
  // quatre mutations » survivre VERT dans la prose.
  //
  // ⚠️ Mutation-témoin : ajouter la sixième entrée à l'énumération en laissant
  // « cinq » dans la phrase qui l'introduit → rouge (mutation inatteignable
  // sans cette assertion précise — c'est ce qui la justifie).
  //
  // ⛔ AMENDEMENT SKILL-151 : le compte est passé de cinq à SIX avec l'ajout de
  // la fiche de mesure du dosage (§ Étape 5.5, « Mesure »).
  it(`${MATURE_FILE} § Récap dit « six », pas « cinq », dans la phrase qui introduit l'énumération`, () => {
    const s = sectionOuEchec(lireOuVide(MATURE_FILE), 'Récap avant effets de bord');
    const phraseIntro = s
      .split('\n')
      .find((l) => /mutations?\*{0,2} que la suite produira/i.test(l));
    expect(
      phraseIntro,
      `${MATURE_FILE} § Récap : aucune phrase n'introduit l'énumération des ` +
        `mutations par « … mutations que la suite produira » — l'ancre du ` +
        `mot-compte est morte.`
    ).toBeDefined();
    expect(
      /six/i.test(phraseIntro ?? ''),
      `${MATURE_FILE} § Récap : la phrase d'introduction de l'énumération ne dit ` +
        `pas « six ».`
    ).toBe(true);
    expect(
      /cinq/i.test(phraseIntro ?? ''),
      `${MATURE_FILE} § Récap : la phrase d'introduction de l'énumération dit ` +
        `encore « cinq » — le compte est passé à six avec la fiche de mesure du ` +
        `dosage (SKILL-151).`
    ).toBe(false);
  });

  // ⛔ AMENDEMENT SKILL-140 (§ Tests 22), et sur cette seule moitié : la
  // section `## Inventaire` de l'Étape 5 EST une écriture de corps de spec,
  // donc l'item 4 de cette même énumération — jamais un SIXIÈME item. Le
  // compte des mutations et le mot-compte littéral « cinq » restent chez
  // MAT15, à leur domicile actuel (les deux `it()` ci-dessus) : SKILL-140 ne
  // les déplace pas et ne les dédouble pas.
  //
  // ⚠️ Mutation-témoin : promouvoir `## Inventaire` en sixième item de
  // l'énumération → rouge (sur les deux assertions de ce cas, et sur le
  // mot-compte « cinq » de l'`it()` précédent).
  it(`${MATURE_FILE} § Récap : \`## Inventaire\` est nommée DANS l'item 4, pas comme un sixième`, () => {
    const s = sectionOuEchec(lireOuVide(MATURE_FILE), 'Récap avant effets de bord');
    const lignes = s.split('\n');
    const iItem4 = lignes.findIndex((l) => /^4\.\s/.test(l));
    expect(
      iItem4,
      `${MATURE_FILE} § Récap : l'item 4 de l'énumération des mutations est ` +
        `introuvable — l'ancre de cet amendement est morte.`
    ).toBeGreaterThan(-1);
    let fin = iItem4 + 1;
    while (fin < lignes.length && !/^\d+\.\s/.test(lignes[fin]) && lignes[fin].trim() !== '') fin++;
    const item4 = lignes.slice(iItem4, fin).join(' ');
    expect(
      item4,
      `${MATURE_FILE} § Récap : l'item 4 (« les écritures de corps de spec ») ne ` +
        `nomme pas \`## Inventaire\`. Elle EST une écriture de corps de spec : ` +
        `l'annoncer ailleurs — ou nulle part — ferait dire « oui » à un effet de ` +
        `bord non énuméré (SKILL-140, D5).`
    ).toContain('## Inventaire');
    const items = lignes.filter((l) => /^\d+\.\s/.test(l));
    expect(
      items.length,
      `${MATURE_FILE} § Récap : l'énumération ne compte plus SIX items (trouvé ` +
        `${items.length}). \`## Inventaire\` se range SOUS l'item 4 ; lui ouvrir ` +
        `un item séparé rendrait faux le mot-compte « six » de la phrase qui ` +
        `introduit l'énumération (SKILL-151 a déjà porté le compte de cinq à six ` +
        `avec la fiche de mesure du dosage, item 6).`
    ).toBe(6);
  });
});

describe('MAT16 (gate) — aucun bloc exécutable ne porte d’id littéral', () => {
  // `SKILL-NN` n'est un trou que pour un lecteur humain : l'outil l'accepte
  // (`ID_BODY = "[A-Z][A-Z0-9]*(?:-[A-Za-z0-9]+)+"`), et le § Pré-requis annonce
  // que les commandes du skill sont recopiables telles quelles. Un bloc du régime
  // (d) recopié verbatim crée donc un ticket RÉEL d'id `SKILL-NN` dans le
  // checkout LIVE de claude-config.
  //
  // ⚠️ Mutation-témoin : remettre `new "SKILL-NN"` dans le bloc bash → rouge.
  it(`${MATURE_FILE} : aucun identifiant SCOPE-NN littéral dans un bloc \`\`\`bash`, () => {
    const fautifs = [];
    // SKILL-173 : le bloc `new "<NOUVEL_ID>"` vit dans steps/mature-ouverture.md —
    // l'absence s'étend aux trois fichiers d'étape.
    for (const bloc of MATURE_ET_STEPS.flatMap((rel) => blocsBash(lireOuVide(rel)))) {
      // Les placeholders `<…>` sont des trous DÉCLARÉS (F3 de
      // commands-shape-coherence.test.js les garde) : on les retire avant de
      // chercher un id nu, sinon `<TICKET-ID>` serait un faux positif.
      const sansPlaceholders = bloc.replace(/<[^>]*>/g, '');
      for (const m of sansPlaceholders.match(/\b[A-Z][A-Z0-9]*-[A-Za-z0-9]+\b/g) ?? []) {
        fautifs.push(m);
      }
    }
    expect(
      fautifs,
      `${MATURE_FILE} : ${JSON.stringify(fautifs)} apparaî(ssen)t en clair dans un ` +
        `bloc \`\`\`bash. L'outil ACCEPTE un id de cette forme — un bloc recopié ` +
        `verbatim crée un vrai ticket. Utilise un placeholder déclaré.`
    ).toEqual([]);
  });

  it(`${BUNDLE_FILE} accepte bien un id de la forme SCOPE-NN (ancre de vie)`, () => {
    expect(
      bundle(),
      `${BUNDLE_FILE} ne porte plus ID_BODY — l'ancre de MAT16 est morte : ` +
        `re-constate ce que l'outil accepte comme id avant de relâcher ce test.`
    ).toContain('ID_BODY');
  });

  // ⚠️ Mutation-témoin : ré-employer `<TICKET-ID>` pour `--by` → rouge.
  it('la commande `escalations close` distingue le ticket PORTEUR du ticket TRAITANT', () => {
    const s = sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 4 — Gate de fermeture');
    // La COMMANDE, pas la prose qui la nomme : l'intro de la gate contient elle
    // aussi « escalations close », et c'est la ligne exécutable qu'on inspecte.
    const ligne = s
      .split('\n')
      .find((l) => /backlog\.mjs"?\s+escalations close/.test(l));
    expect(ligne, `${MATURE_FILE} § Étape 4 : appel \`escalations close\` introuvable.`)
      .toBeDefined();
    const positionnel = /escalations close "(<[^"]+>)"/.exec(ligne);
    const by = /--by "(<[^"]+>)"/.exec(ligne);
    expect(positionnel, `${MATURE_FILE} : le positionnel de \`escalations close\` ` +
      `n'est pas un placeholder déclaré.`).not.toBeNull();
    expect(by, `${MATURE_FILE} : \`--by\` n'est pas un placeholder déclaré.`).not.toBeNull();
    expect(
      by[1],
      `${MATURE_FILE} : le positionnel (ticket PORTEUR de l'escalade) et \`--by\` ` +
        `(ticket qui la TRAITE, « souvent le ticket suivant », donc hors lot) ` +
        `partagent le placeholder ${positionnel[1]}. Substitué littéralement, le ` +
        `marqueur « Traitée par … » désigne le porteur lui-même : la traçabilité ` +
        `que ce marqueur existe pour porter est perdue — l'outil durci (BLG-19) refuse ` +
        `désormais ce \`--by\` égal au positionnel, mais le texte ne doit pas y inviter.`
    ).not.toEqual(positionnel[1]);
  });
});

describe('MAT17 (gate) — l’Étape 2 branche sur la sortie RÉELLE de `escalations`', () => {
  // `escalations` n'a pas de sortie vide : sans escalade ouverte il imprime
  // `aucune escalade ouverte.` (code 0), et hors projet backlog il sort en code 1
  // avec le message « pas un projet backlog … — dossier courant : … » (BLG-18). Brancher sur « sortie vide », c'est
  // brancher sur un état que l'outil ne produit jamais — le cas NOMINAL tombe
  // alors dans la branche « intersecter avec le lot », et l'instruction « sauter
  // les Étapes 3 et 4 » est morte.
  //
  // ⚠️ Mutation-témoin : revenir à « Sortie vide → … » → rouge.
  it('§ Étape 2 nomme la sortie « aucune escalade ouverte. », pas une sortie vide', () => {
    const s = sectionOuEchec(lireOuVide(MATURE_FILE), "Étape 2 — Escalades d'abord");
    expect(
      s,
      `${MATURE_FILE} § Étape 2 ne cite pas la sortie réelle de l'outil quand rien ` +
        `n'est ouvert. Le prédicat de bascule de D5 doit être vrai.`
    ).toContain('aucune escalade ouverte.');
    expect(
      /sortie vide/i.test(s),
      `${MATURE_FILE} § Étape 2 branche encore sur une « sortie vide » — ` +
        `\`escalations\` n'en produit jamais.`
    ).toBe(false);
  });

  it(`${BUNDLE_FILE} imprime bien « aucune escalade ouverte. » (ancre de vie)`, () => {
    expect(
      bundle(),
      `${BUNDLE_FILE} n'imprime plus « aucune escalade ouverte. » — l'ancre de ` +
        `MAT17 est morte : re-constate la sortie réelle avant de retoucher l'Étape 2.`
    ).toContain('aucune escalade ouverte.');
  });
});

describe('MAT18 (gate) — les trois refus de `new` sont écrits, pas seulement celui de main', () => {
  // `cmdNew` refuse pour trois raisons et ne PROPOSE un id libre que pour la
  // troisième (collision sur `main`). Le skill interdisant par ailleurs
  // d'incrémenter soi-même, les deux premiers régimes n'avaient aucune issue
  // écrite — dans le cas précis où l'attente bloquante de l'Étape 3 rend la
  // course la plus probable.
  //
  // ⚠️ Mutation-témoin : retirer la mention du refus « sur le disque » → rouge.
  it('§ Étape 4 dit quoi faire des refus SANS id proposé', () => {
    // SKILL-173 : les trois refus de `new` vivent dans steps/mature-ouverture.md.
    const s = stepOuEchec(STEP_OUVERTURE_FILE);
    expect(s, `${STEP_OUVERTURE_FILE} : le refus « existe déjà sur le disque » n'est pas ` +
      `écrit.`).toContain('sur le disque');
    expect(s, `${STEP_OUVERTURE_FILE} : le refus « existe déjà sur main » — le SEUL qui ` +
      `propose un id — n'est pas distingué des deux autres.`).toContain('sur main');
    expect(
      /re-?constate|recommence|rejoue/i.test(s),
      `${STEP_OUVERTURE_FILE} : aucune issue écrite quand \`new\` refuse SANS ` +
        `proposer d'id. Le skill interdit d'incrémenter soi-même — sans issue, ` +
        `l'agent est bloqué ou désobéit.`
    ).toBe(true);
  });

  it(`${BUNDLE_FILE} : seul le refus « sur main » propose un id (ancre de vie)`, () => {
    const raw = bundle();
    expect(raw, `${BUNDLE_FILE} : refus « sur le disque » introuvable.`).toContain(
      'sur le disque'
    );
    expect(
      raw,
      `${BUNDLE_FILE} : « prochain id libre » introuvable — l'ancre de MAT18 est ` +
        `morte, re-constate les trois refus de \`new\`.`
    ).toContain('prochain id libre');
  });
});

describe('MAT19 (gate) — le rappel de commit DÉRIVE les dépôts à commiter', () => {
  // Le régime (d) écrit trois artefacts dans `$HOME/.claude` (la spec,
  // `backlog.json`, `specs/backlog.md`), pas dans le projet courant. Un rappel de
  // commit au singulier de dépôt laisse le checkout live sale, et la ligne de
  // diagnostic du projet courant cite alors un id qui n'a jamais été livré.
  //
  // ⚠️ SKILL-101, D3 : le rappel ne se borne plus à « jusqu'à deux dépôts » — un
  // ticket traitant peut ouvrir un TROISIÈME dépôt. Le rappel doit DÉRIVER de
  // `<DEPOT_OUVERTURE>`, pas énumérer une liste fermée à deux.
  //
  // ⚠️ Mutation-témoin : retirer la mention du régime (d) / `$HOME/.claude`, ou
  // retirer la dérivation par `<DEPOT_OUVERTURE>` → rouge.
  it('§ Récap rappelle de commiter le régime (d) ET dérive du dépôt du ticket traitant', () => {
    const s = sectionOuEchec(lireOuVide(MATURE_FILE), 'Récap avant effets de bord');
    expect(
      /\$HOME\/\.claude/.test(s),
      `${MATURE_FILE} § Récap : le rappel de commit ne nomme plus le dépôt du ` +
        `régime (d). La mutation cross-dépôt du régime (d) resterait non commitée, ` +
        `et l'id cité dans la ligne de diagnostic n'aurait jamais existé.`
    ).toBe(true);
    expect(
      s,
      `${MATURE_FILE} § Récap : le rappel de commit ne DÉRIVE plus de ` +
        `<DEPOT_OUVERTURE> — un ticket traitant ouvert dans un TROISIÈME dépôt ` +
        `resterait non nommé par une liste fermée à deux.`
    ).toContain('<DEPOT_OUVERTURE>');
  });
});

describe('MAT20 (gate) — l’Étape 5 couvre les DEUX kind de ticket', () => {
  // `new --kind bug` scaffolde Symptôme / Cause racine / Correction attendue en
  // plus de Portée / Tests / Vérification, chacune sous `_(à remplir)_`. Une
  // Étape 5 qui n'énumère que les trois sections d'un `feature` laisse la moitié
  // d'un ticket `bug` vide, et l'Étape 6 le promeut quand même.
  //
  // ⚠️ Mutation-témoin : retirer la mention de `bug` → rouge.
  it('§ Étape 5 nomme le régime `bug` et le placeholder qui reste à remplir', () => {
    const s = sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 5 — Maturer');
    expect(
      /\bbug\b/i.test(s),
      `${MATURE_FILE} § Étape 5 ne connaît qu'un des deux \`kind\` du backlog — ` +
        `un ticket \`bug\` partirait en \`todo\` avec ses sections de diagnostic vides.`
    ).toBe(true);
    expect(
      s,
      `${MATURE_FILE} § Étape 5 ne nomme pas le placeholder \`_(à remplir)_\` que ` +
        `\`new\` laisse dans CHAQUE section scaffoldée — c'est le seul signal ` +
        `mécanique qu'une section n'a pas été rédigée.`
    ).toContain('à remplir');
  });

  it(`${BUNDLE_FILE} scaffolde bien les sections de diagnostic d'un bug (ancre de vie)`, () => {
    const raw = bundle();
    for (const ancre of ['Cause racine', 'Correction attendue']) {
      expect(
        raw,
        `${BUNDLE_FILE} ne scaffolde plus « ${ancre} » — l'ancre de MAT20 est ` +
          `morte, re-constate les sections core d'un \`kind: bug\`.`
      ).toContain(ancre);
    }
  });
});

describe('MAT21 (gate) — la sortie ne promet pas `todo` en re-maturation', () => {
  // `cmdMature` ne promeut QUE depuis `maturing`. Un ticket re-maturé — le cas
  // explicitement admis à l'Étape 1, celui d'une escalade à refermer — garde son
  // statut. Promettre « le lot maturé est en todo » envoie l'opérateur sur un
  // `/sdd-run-ticket` qui refusera.
  //
  // ⚠️ Mutation-témoin : revenir à « Le lot maturé est en `todo` » sec → rouge.
  it('§ Récap dit que la promotion ne vaut QUE depuis `maturing`', () => {
    const s = sectionOuEchec(lireOuVide(MATURE_FILE), 'Récap avant effets de bord');
    expect(
      /ne promeut que|seuls? les tickets `?maturing|depuis `maturing`/i.test(s),
      `${MATURE_FILE} § Récap promet un lot en \`todo\` sans dire que la promotion ` +
        `ne s'applique qu'aux tickets \`maturing\`. Un ticket \`merged\` re-maturé ` +
        `pour refermer son escalade reste \`merged\`, et /sdd-run-ticket le refuse.`
    ).toBe(true);
  });

  it(`${BUNDLE_FILE} ne promeut que depuis \`maturing\` (ancre de vie)`, () => {
    expect(
      bundle(),
      `${BUNDLE_FILE} : la garde \`next.status === "maturing"\` a disparu — ` +
        `l'ancre de MAT21 est morte, re-constate ce que \`mature\` promeut.`
    ).toContain('next.status === "maturing"');
  });
});

// ---------------------------------------------------------------------------
// Familles MAT22 à MAT31 — SKILL-99 (specs/skill-99.md, § Tests, cas 1 à 11).
//
// L'ancien skill d'orchestration de maturation d'épic est déclaré caduc : la
// barrière et le challenger vierge, en dosage, sont récupérés dans `/mature`
// (§ Étape 5.5) ; les deux conventions de découpage de SKILL-57 sont déplacées
// telles quelles dans `/mature` (§ Étape 5, remplaçant les describes H1/M1
// retirés de commands-shape-coherence.test.js) ; le renvoi de
// `rules/maturation.md` est re-pointé.
//
// ⚠️ Ce fichier NOMME l'ancien chemin, mais `NOM_SKILL_CADUC` ci-dessous est
// construit par CONCATÉNATION pour ne JAMAIS apparaître comme substring
// contiguë dans ce fichier : la recherche `git grep -l` du cas 2 ne peut donc
// jamais LE rendre, et il n'a besoin d'AUCUNE exemption à la liste fermée D7
// (gate de revue, finding 7 : une exemption motivée par « ce fichier doit se
// nommer lui-même » était à la fois fausse — la branche n'était jamais
// atteinte — et un élargissement non nécessaire de D7, retirée).
// ---------------------------------------------------------------------------

const NOM_SKILL_CADUC = ['mature', 'epic'].join('-');
const OLD_FILE = `commands/${NOM_SKILL_CADUC}.md`;
const ETAPE_5_5 = 'Étape 5.5 — Challenge (dosage puis spawn)';
const ETAPE_5 = 'Étape 5 — Maturer';

describe(`MAT22 (SKILL-99, cas 1) — l'ancien skill a disparu du dépôt`, () => {
  // ⚠️ Mutation-témoin : restaurer commands/<NOM_SKILL_CADUC>.md sur le disque → rouge.
  it(`${OLD_FILE} est absent du disque`, () => {
    expect(
      fs.existsSync(path.join(REPO_ROOT, OLD_FILE)),
      `${OLD_FILE} existe encore — le skill caduc (SKILL-99) doit être ` +
        `supprimé, pas laissé sur le disque.`
    ).toBe(false);
  });

  // ⚠️ Mutation-témoin : `git add -f` le fichier restauré sans le committer
  // (présent dans l'index, absent du working tree resterait invisible au test
  // ci-dessus) → rouge. L'un peut mentir sans l'autre, d'où les deux assertions.
  it(`${OLD_FILE} n'est plus suivi par git`, () => {
    const res = spawnSync('git', ['ls-files', '--', 'commands/'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    });
    expect(res.status, 'git ls-files -- commands/ a échoué.').toBe(0);
    const fichiers = res.stdout.split('\n').map((l) => l.trim()).filter(Boolean);
    expect(
      fichiers,
      `${OLD_FILE} figure encore dans l'INDEX git (git ls-files -- commands/) — ` +
        `la suppression n'a pas été committée.`
    ).not.toContain(OLD_FILE);
  });
});

describe('MAT23 (SKILL-99, cas 2) — aucune citation pendante hors de la liste fermée D7', () => {
  // ⚠️ Gate de revue, finding 1 : la liste ne se décrit PLUS par un motif large
  // (`/^specs\/.*\.md$/`), qui absorbait n'importe quelle spec FUTURE — y
  // compris une spec VIVANTE (un brief d'épic `phase: à-venir`, prescriptif,
  // pas un compte rendu daté) qui citerait l'ancien skill. Les 13 fichiers
  // `specs/**/*.md` de D7 sont donc ÉNUMÉRÉS un par un, comme le reste de la
  // liste — c'est la même exigence ("elle s'énumère, elle ne se décrit pas par
  // un motif large") qui s'applique déjà à `commands-shape-coherence.test.js`
  // pour sa propre garde anti-régression transverse.
  const SPECS_LIVREES_D7 = new Set([
    'specs/epics/prompt-hors-skill.md',
    'specs/skill-16.md',
    'specs/skill-19.md',
    'specs/skill-24.md',
    'specs/skill-31.md',
    'specs/skill-37.md',
    'specs/skill-57.md',
    'specs/skill-59.md',
    'specs/skill-91.md',
    'specs/skill-93.md',
    'specs/skill-97.md',
    'specs/skill-98.md',
    'specs/skill-99.md',
  ]);

  const EXEMPTIONS = [
    {
      motif: (f) => SPECS_LIVREES_D7.has(f),
      raison:
        'specs livrées = comptes rendus datés (D3, convention 1) : les réécrire ' +
        'falsifierait le compte rendu de tickets livrés — liste ÉNUMÉRÉE (13 ' +
        'fichiers), jamais un préfixe specs/',
    },
    {
      motif: (f) => f === 'backlog.json' || f === 'specs/backlog.md',
      raison: 'artefacts générés (snapshot) : les occurrences sont des TITRES qui ne changent pas',
    },
    {
      motif: (f) => f === '__tests__/skill-size-ceiling-coherence.test.js',
      raison:
        "commentaire qui RELATE pourquoi une politique a été sortie de l'ancien " +
        'skill — la re-pointer sur /mature inverserait le sens du récit',
    },
  ];

  function fichiersCitantSkillCaduc() {
    // git grep, PAS un readdirSync récursif : seuls les fichiers SUIVIS comptent
    // (363 .md non suivis vivent dans le checkout live — projects/*/memory/,
    // memory/candidates/, plugins/marketplaces/, cache/, backups/).
    //
    // ⚠️ Gate de revue, finding 8 : AUCUN pathspec d'extension (le § Tests cas 2
    // de specs/skill-99.md dit « aucun fichier suivi par git », sans borne
    // d'extension — un pathspec `*.md *.js *.json` laisse hors périmètre les
    // `.mjs` suivis (`tools/backlog/backlog.mjs`, `tools/sdd/preflight.mjs`,
    // etc.), qui nomment déjà des skills en clair). `git grep -l` sans
    // pathspec balaie TOUT le contenu suivi, quelle que soit son extension.
    const res = spawnSync('git', ['grep', '-l', NOM_SKILL_CADUC], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    });
    // git grep : exit 1 = aucune correspondance (pas une erreur) ; exit > 1 = erreur réelle.
    if (res.status === 1) return [];
    expect(
      res.status,
      `git grep -l ${NOM_SKILL_CADUC} a échoué de façon inattendue (code ${res.status}) : ${res.stderr}`
    ).toBe(0);
    return res.stdout.split('\n').map((l) => l.trim()).filter(Boolean);
  }

  // ⚠️ Mutation-témoin : écrire le nom de l'ancien skill dans commands/reflect.md
  // → rouge.
  it("aucun fichier suivi par git ne cite l'ancien skill hors de la liste fermée D7", () => {
    const fichiers = fichiersCitantSkillCaduc();
    const nonExemptes = fichiers.filter((f) => !EXEMPTIONS.some((e) => e.motif(f)));
    expect(
      nonExemptes,
      `Fichier(s) suivi(s) par git citant encore l'ancien skill hors de la liste ` +
        `fermée D7 (specs/skill-99.md) : ${JSON.stringify(nonExemptes)}.`
    ).toEqual([]);
  });

  // ⚠️ Mutation-témoin (finding 1 de la gate) : un futur brief d'épic VIVANT
  // (`specs/epics/<id>.md`, `phase: à-venir`, non livré) qui citerait l'ancien
  // skill DOIT rougir — il n'est dans AUCUNE des 13 entrées énumérées. C'est
  // exactement le scénario que le finding décrit (une section Découpage qui
  // invoquerait l'ancien skill par son nom) : la garde ne doit plus l'absorber
  // par un motif large `specs/`.
  it("un fichier specs/ HORS des 13 entrées énumérées n'est jamais exempté (pas de motif large)", () => {
    for (const hypothetique of [
      'specs/epics/un-futur-epic.md',
      'specs/skill-999.md',
      'specs/backlog/quelque-chose.md',
    ]) {
      expect(
        EXEMPTIONS.some((e) => e.motif(hypothetique)),
        `${hypothetique} matche une exemption — la liste D7 doit être une ` +
          `énumération FERMÉE de chemins exacts, jamais un motif \`specs/\` ` +
          `large qui absorberait n'importe quelle spec future.`
      ).toBe(false);
    }
  });
});

describe('MAT24 (SKILL-99, cas 3) — la barrière de § Étape 5.5 est écrite', () => {
  // Ancrage DIRECT sur l'INTERDIT explicite (pas la co-présence lâche de deux
  // mots dans un paragraphe, qui resterait vraie même après avoir retiré cette
  // phrase précise — « barrière » et « transcript »/« conversation » cohabitent
  // par ailleurs dans le paragraphe d'ouverture de la section).
  //
  // ⚠️ Mutation-témoin : retirer « rien de la conversation ne franchit la
  // barrière » → rouge.
  it(`§ ${ETAPE_5_5} pose l'interdit explicite : rien de la conversation ne franchit la barrière`, () => {
    // Aplati (le skill est dur-wrappé, la phrase peut porter un saut de ligne
    // en son milieu — même convention que sha-final-timing-coherence.test.js).
    const s = sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5).replace(/\s+/g, ' ');
    expect(
      /rien de la conversation ne franchit la barri[èe]re/i.test(s),
      `${MATURE_FILE} § ${ETAPE_5_5} : l'interdit « rien de la conversation ne ` +
        `franchit la barrière » a disparu — le principe (le challenger lit les ` +
        `fichiers de spec, jamais le transcript) n'est plus qu'implicite.`
    ).toBe(true);
  });
});

// ⚠️ AMENDÉE par SKILL-140 (§ Tests 23) : le titre ci-dessous disait que le
// dosage est indexé sur la SEULE taille du lot, ce que D2 rend incomplet — un
// PLANCHER de profondeur relève le cas à 1 quand la profondeur vaut deux sauts
// ou plus. La moitié neuve ne vit PAS dans cette famille : le plancher s'écrit
// HORS du tableau (§ Étape 5.5, entre la table et `### Spawn`) et MAT59 le
// garde là-bas. Ici, seuls le titre et ce commentaire changent — les
// assertions de MAT25 restent vertes et inchangées, et MAT61 les rejoue pour
// que leur mort passe pour un rouge et non pour un silence.
describe('MAT25 (SKILL-99, cas 4/5 ; amendée SKILL-140) — le dosage a ses QUATRE cas, indexés sur la taille du LOT, que le PLANCHER de profondeur relève', () => {
  const etape55 = () => sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5);

  // Une assertion PAR CAS (0, 1, 2, 3) — même raison que D3 de SKILL-94 : une
  // assertion unique les laisserait disparaître à moitié sans rougir. Le cas 0
  // est nommé explicitement : c'est lui qui porte le « pas systématiquement » du
  // § Décision de specs/skill-99.md.
  for (const cas of ['0', '1', '2', '3']) {
    // ⚠️ Mutation-témoin : supprimer la ligne de table du cas ${cas} → rouge
    // (pour le cas 0 : supprimer sa ligne → rouge, comme l'exige le § Tests).
    it(`§ ${ETAPE_5_5} porte le cas ${cas} de la table de dosage`, () => {
      const lignes = etape55().split(/\r?\n/);
      const trouve = lignes.some((l) => new RegExp(`^\\|\\s*\\*\\*${cas}\\*\\*\\s*\\|`).test(l));
      expect(
        trouve,
        `${MATURE_FILE} § ${ETAPE_5_5} : la ligne de table du cas ${cas} est ` +
          `introuvable (« | **${cas}** | »).`
      ).toBe(true);
    });
  }

  // ⚠️ Mutation-témoin : réécrire les déclencheurs en « tickets de l'épic » →
  // rouge. /mature n'a pas d'épic ; son unité est le LOT (argument de /mature).
  it(`§ ${ETAPE_5_5} indexe le dosage sur la taille du LOT, jamais sur des « tickets de l'épic »`, () => {
    const s = etape55();
    expect(
      /lot de/i.test(s),
      `${MATURE_FILE} § ${ETAPE_5_5} : aucun déclencheur n'indexe sur « lot de … tickets ».`
    ).toBe(true);
    expect(
      /tickets de l'épic/i.test(s),
      `${MATURE_FILE} § ${ETAPE_5_5} indexe le dosage sur des « tickets de ` +
        `l'épic » — /mature n'a pas d'épic, son unité est le LOT.`
    ).toBe(false);
  });

  // ⛔ SKILL-101, § Tests cas 1 (D1) : trois assertions NEUVES, ajoutées à cette
  // même famille (amendée, pas une nouvelle) — cf. § Portée : « MAT25 …
  // amendés ». Les DEUX assertions d'absence sont bornées à la LIGNE du cas 3,
  // jamais à la section : la section porte légitimement « cas 2 » dans le
  // paragraphe de recouvrement (MAT38 ci-dessous), et une assertion bornée à la
  // section se contredirait avec lui.
  //
  // ⚠️ Mutation-témoin : rétablir « 3 ou 4 » → rouge.
  it(`§ ${ETAPE_5_5} : le cas 1 dit « 3 à 5 », pas « 3 ou 4 » (D1)`, () => {
    const lignes = etape55().split(/\r?\n/);
    const ligneCas1 = lignes.find((l) => /^\|\s*\*\*1\*\*\s*\|/.test(l));
    expect(ligneCas1, `${MATURE_FILE} § ${ETAPE_5_5} : la ligne du cas 1 est introuvable.`)
      .toBeDefined();
    expect(
      ligneCas1,
      `${MATURE_FILE} § ${ETAPE_5_5} : la ligne du cas 1 ne dit pas « 3 à 5 » (D1).`
    ).toMatch(/3 à 5/);
    expect(
      ligneCas1,
      `${MATURE_FILE} § ${ETAPE_5_5} : la ligne du cas 1 dit encore « 3 ou 4 » (D1).`
    ).not.toMatch(/3 ou 4/);
  });

  // ⚠️ Mutation-témoin : rétablir « cas 2 ET » sur la ligne du cas 3 → rouge.
  it(`§ ${ETAPE_5_5} : la LIGNE du cas 3 ne conditionne plus au cas 2 (D1)`, () => {
    const lignes = etape55().split(/\r?\n/);
    const ligneCas3 = lignes.find((l) => /^\|\s*\*\*3\*\*\s*\|/.test(l));
    expect(ligneCas3, `${MATURE_FILE} § ${ETAPE_5_5} : la ligne du cas 3 est introuvable.`)
      .toBeDefined();
    expect(
      /cas 2/i.test(ligneCas3),
      `${MATURE_FILE} § ${ETAPE_5_5} : la ligne du cas 3 mentionne encore « cas 2 » ` +
        `— le cas 3 doit s'appliquer SANS exiger le cas 2 (D1).`
    ).toBe(false);
  });

  // ⚠️ Mutation-témoin : rétablir « à dépendances inter-tickets » → rouge.
  it(`§ ${ETAPE_5_5} : la LIGNE du cas 3 ne porte plus de qualificatif de dépendance (D1)`, () => {
    const lignes = etape55().split(/\r?\n/);
    const ligneCas3 = lignes.find((l) => /^\|\s*\*\*3\*\*\s*\|/.test(l));
    expect(
      /d[ée]pendance/i.test(ligneCas3 ?? ''),
      `${MATURE_FILE} § ${ETAPE_5_5} : la ligne du cas 3 porte encore un ` +
        `qualificatif de dépendance — ce second retrait referme le domaine sur ` +
        `les gros lots INDÉPENDANTS (D1) ; sans lui le trou d'origine survit, ` +
        `déplacé d'une variable.`
    ).toBe(false);
  });
});

describe('MAT26 (SKILL-99/SKILL-101, cas 6) — les N challengers sont spawnés en UN message, régime aligné sur SKILL-34', () => {
  // ⚠️ SKILL-101, D2 : le régime de spawn est INVERSÉ — `run_in_background: false`,
  // aucune attente de notification, alignés sur le précédent réel de la gate
  // (`sdd-run-ticket.md` Étape 6.3) et sur l'arbitrage de SKILL-34. Cinq
  // assertions : le spawn groupé reste exigé ; `run_in_background: false` est
  // présent ; `run_in_background: true` est ABSENT de la SECTION (elle en porte
  // deux occurrences avant ce ticket — la phrase et le bloc `Agent({…})` — une
  // assertion bornée à la seule phrase laisserait survivre celle que
  // l'orchestrateur recopie) ; « attendre les N notifications » est ABSENT ; le
  // renvoi à SKILL-34 est présent.
  //
  // ⚠️ Mutations-témoins : rétablir `true` dans le bloc `Agent({…})` seulement →
  // rouge ; retirer « dans un seul message » → rouge ; laisser « attendre les N
  // notifications » → rouge ; retirer le renvoi à SKILL-34 → rouge.
  it(`§ ${ETAPE_5_5} exige un spawn groupé, \`run_in_background: false\`, aucune attente, et renvoie à SKILL-34`, () => {
    const s = stepOuEchec(STEP_CHALLENGE_FILE);
    expect(
      /dans un seul message/i.test(s),
      `${STEP_CHALLENGE_FILE} n'exige plus un spawn dans UN SEUL message ` +
        `— le mot « parallèle » seul ne suffit pas (D2).`
    ).toBe(true);
    expect(
      s,
      `${STEP_CHALLENGE_FILE} ne porte pas \`run_in_background: false\`.`
    ).toContain('run_in_background: false');
    expect(
      s.includes('run_in_background: true'),
      `${STEP_CHALLENGE_FILE} porte encore \`run_in_background: true\` ` +
        `quelque part dans la SECTION — la phrase et le bloc \`Agent({…})\` sont ` +
        `DEUX porteurs distincts, et le second est celui que l'orchestrateur ` +
        `recopie littéralement.`
    ).toBe(false);
    expect(
      /attendre les n notifications/i.test(s),
      `${STEP_CHALLENGE_FILE} exige encore d'attendre les N notifications ` +
        `— le régime inversé (SKILL-101, D2) n'attend plus rien.`
    ).toBe(false);
    expect(
      /skill-34/i.test(s),
      `${STEP_CHALLENGE_FILE} ne renvoie pas à SKILL-34, qui a déjà arbitré ` +
        `ce point pour la gate — une seconde justification autonome diverge de sa source.`
    ).toBe(true);
  });
});

describe('MAT27 (SKILL-99, cas 7) — le challenger est vierge et lit des FICHIERS', () => {
  // ⚠️ Gate de revue, finding 6 : APLATIR avant de tester l'assertion NÉGATIVE
  // (« contexte de la conversation » ne doit PAS apparaître). Le skill est
  // dur-wrappé : sur le texte BRUT, la phrase légitime d'interdit (« jamais un
  // transcript, jamais le contexte de la\nconversation. ») coupe elle-même la
  // chaîne interdite par un retour à la ligne — l'assertion négative passait
  // par accident de mise en page, pas par une vraie absence de polarité, et un
  // reflow cosmétique aurait pu la faire rougir à tort (ou, plus grave, un
  // AJOUT réel de fuite qui se ferait couper au même endroit serait passé
  // inaperçu). Même aplatissement que MAT24/MAT29/MAT30, tous voisins du même
  // dur-wrap.
  function etape55() {
    return stepOuEchec(STEP_CHALLENGE_FILE).replace(/\s+/g, ' ');
  }

  // ⚠️ Mutation-témoin : ajouter « voici le contexte de la conversation » au
  // template → rouge.
  it(`§ ${ETAPE_5_5} : le template nomme les CHEMINS des specs comme seule source, et interdit le transcript`, () => {
    const s = etape55();
    expect(
      s,
      `${STEP_CHALLENGE_FILE} : le template ne nomme pas <CHEMINS_SPECS>.`
    ).toContain('<CHEMINS_SPECS>');
    expect(
      /jamais un transcript/i.test(s),
      `${STEP_CHALLENGE_FILE} : le template n'interdit plus explicitement ` +
        `le transcript.`
    ).toBe(true);
    // ⚠️ Polarité, pas la seule présence de « contexte de la conversation » :
    // l'interdit légitime ci-dessus CONTIENT déjà cette sous-chaîne (« jamais
    // le contexte de la conversation »), une fois aplatie — un `.toBe(false)`
    // sur cette seule sous-chaîne rougirait sur la phrase même qui protège la
    // barrière. On cible le marqueur POSITIF d'une fuite (introduire le
    // contexte au lieu de l'interdire), même formulation que la mutation-témoin
    // (specs/skill-99.md, § Tests cas 7).
    expect(
      /voici le contexte/i.test(s),
      `${STEP_CHALLENGE_FILE} : le template fait fuir le contexte de la ` +
        `conversation vers le challenger — la barrière est rompue.`
    ).toBe(false);
  });

  // ⚠️ Gate de revue, finding 3 : D2 n'autorise qu'UNE adaptation du template
  // figé (son objet), tout le reste doit survivre — l'auto-suffisance de la
  // spec (rendement opérationnel de la barrière) avait été perdue au lieu
  // d'être ajoutée. ⚠️ Mutation-témoin : retirer « chaque spec doit se tenir
  // SEULE » → rouge.
  it(`§ ${ETAPE_5_5} : le template exige que chaque spec se tienne SEULE`, () => {
    expect(
      /se tenir seule/i.test(etape55()),
      `${STEP_CHALLENGE_FILE} : le template n'exige plus qu'une spec se ` +
        `tienne SEULE — le rendement opérationnel de la barrière (détecter une ` +
        `décision qui ne se comprend que par la conversation) a disparu.`
    ).toBe(true);
  });

  // ⚠️ Gate de revue, finding 14 : le template nommait § Hors-scope (confirmé
  // légitime — `tools/backlog/backlog.mjs`, `TICKET_SPEC_SECTIONS.feature.core`
  // la scaffolde bien) mais ratait les trois sections propres à un ticket
  // `bug`, que le § Récap de /mature annonce pourtant comme mutation possible.
  // ⚠️ Mutation-témoin : retirer la ligne « Ticket bug : … » → rouge.
  it(`§ ${ETAPE_5_5} : le template attaque aussi les TROIS sections d'un ticket bug`, () => {
    const s = etape55();
    for (const section of ['Symptôme', 'Cause racine', 'Correction attendue']) {
      expect(
        s,
        `${STEP_CHALLENGE_FILE} : le template n'attaque pas § ${section} ` +
          `d'un ticket \`bug\` — la passe adverse ne couvrirait qu'un ticket ` +
          `\`feature\`.`
      ).toContain(section);
    }
  });
});

describe('MAT28 (SKILL-99, cas 8) — l’arbitrage est gardé (révision OU défense, pour CHAQUE objection)', () => {
  const etape55 = () => stepOuEchec(STEP_CHALLENGE_FILE);

  // ⚠️ Mutation-témoin : retirer « chaque objection a une issue écrite » → rouge.
  it(`§ ${ETAPE_5_5} exige une issue écrite pour CHAQUE objection`, () => {
    expect(
      /chaque\s+objection\s+a\s+une\s+issue\s+écrite/i.test(etape55()),
      `${STEP_CHALLENGE_FILE} n'exige plus une issue écrite pour CHAQUE objection.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer « défense » → rouge (une passe adverse dont
  // seules les révisions survivent perd la moitié de son intérêt).
  it(`§ ${ETAPE_5_5} garde la DÉFENSE d'une objection à côté, pas seulement la révision`, () => {
    expect(
      /d[ée]fendre|d[ée]fense/i.test(etape55()),
      `${STEP_CHALLENGE_FILE} ne garde plus la défense d'une objection à ` +
        `côté — seules les révisions survivraient.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : renommer la section `## Challenge` → rouge.
  it(`§ ${ETAPE_5_5} nomme la section \`## Challenge\` où l'arbitrage s'écrit`, () => {
    expect(
      etape55(),
      `${STEP_CHALLENGE_FILE} ne nomme pas \`## Challenge\`.`
    ).toContain('## Challenge');
  });
});

describe('MAT29 (SKILL-99, cas 9) — le cas 0 ne fabrique pas de section vide', () => {
  // ⚠️ Mutation-témoin : retirer la phrase qui exempte le cas 0 → rouge.
  it(`§ ${ETAPE_5_5} dit qu'en CAS 0, aucune section \`## Challenge\` n'est créée`, () => {
    const flat = sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5).replace(/\s+/g, ' ');
    expect(
      /cas 0.{0,150}aucune section `?## Challenge`? n'est cr[ée][ée]e/i.test(flat),
      `${MATURE_FILE} § ${ETAPE_5_5} ne dit plus qu'en cas 0 aucune section ` +
        `\`## Challenge\` n'est créée — une section vide dirait qu'un challenge a ` +
        `eu lieu.`
    ).toBe(true);
  });
});

describe('MAT30 (SKILL-99, cas 10) — les deux conventions de découpage ont survécu (SKILL-57, déplacées)', () => {
  // Reprise TELLE QUELLE des assertions de l'ancien describe M1 de
  // commands-shape-coherence.test.js (retiré, cf. D6 de specs/skill-99.md),
  // ancrées désormais sur `## Étape 5` de commands/mature.md.
  //
  // ⚠️ D6 (specs/skill-99.md) : la borne de FIN de `sectionOuEchec`/`section()`
  // devient `## Étape 5.5` (le prochain `## ` après `## Étape 5`) au lieu de
  // l'ancien `## Récap avant effets de bord` de l'ancien skill caduc — la
  // zone scannée change de taille, SANS effet sur les assertions ci-dessous
  // (elles cherchent des phrases, pas une longueur), MAIS cette borne de fin
  // n'est contrôlée par AUCUNE assertion ici (reprise du finding 9 de la gate
  // SKILL-57, jamais fermé). Un `## Étape 5.6` intercalé, ou un renommage de
  // `## Étape 5.5`, changerait la zone scannée par MAT30 sans faire rougir un
  // seul test.
  function etape5() {
    const s = sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5);
    // Aplati (espaces/retours à la ligne réduits à un seul espace) — le skill
    // est dur-wrappé. Les marqueurs de gras Markdown (`**`) sont aussi retirés :
    // les tests contrôlent le FOND, jamais la typographie (finding 4, gate SKILL-57).
    return s.replace(/\s+/g, ' ').replace(/\*\*/g, '');
  }

  // ⚠️ Mutation-témoin : retirer la phrase qui impose le bandeau en gardant
  // celle qui dit qu'une spec livrée n'est plus prescriptive → rougit.
  it(`${MATURE_FILE} dit qu'une spec livrée n'est plus prescriptive ET impose le bandeau`, () => {
    const s = etape5();
    expect(
      /ne prescrit plus/i.test(s),
      `${MATURE_FILE} § ${ETAPE_5} ne dit plus qu'une spec livrée n'est plus prescriptive.`
    ).toBe(true);
    expect(
      /pose un bandeau/i.test(s),
      `${MATURE_FILE} § ${ETAPE_5} n'impose plus le geste du bandeau lors d'une supersession.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer « en tête de la section supersédée » → rougit.
  it(`${MATURE_FILE} prescrit le bandeau EN TÊTE de la section supersédée`, () => {
    expect(
      /en tête de la section supersédée/i.test(etape5()),
      `${MATURE_FILE} § ${ETAPE_5} ne prescrit plus explicitement que le bandeau ` +
        `va en tête de la section supersédée.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer l'interdit (« jamais d'après un ticket ») en
  // gardant « nommé d'après son sujet » → rougit (POLARITÉ, pas seule présence).
  it(`${MATURE_FILE} interdit de nommer un fichier de test neuf d'après son ticket`, () => {
    const s = etape5();
    expect(
      /nommé d'après son sujet/i.test(s),
      `${MATURE_FILE} § ${ETAPE_5} ne dit plus qu'un fichier de test neuf se ` +
        `nomme d'après son sujet.`
    ).toBe(true);
    expect(
      /jamais d'après un ticket/i.test(s),
      `${MATURE_FILE} § ${ETAPE_5} n'interdit plus explicitement de nommer un ` +
        `fichier de test d'après le ticket qui le crée.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : affaiblir la réserve, ou la déancrer du nom de fichier
  // → rougit (POLARITÉ, bornée à la même PHRASE — finding 2, gate SKILL-57).
  it(`${MATURE_FILE} nomme explicitement skill-size-ceiling-coherence.test.js comme réservé aux plafonds`, () => {
    const s = etape5();
    const sentences = s.split(/(?<=[.!?])\s+/);
    const reserveSentence = sentences.find((p) => p.includes('skill-size-ceiling-coherence.test.js'));
    expect(
      reserveSentence,
      `${MATURE_FILE} § ${ETAPE_5} : aucune phrase ne nomme skill-size-ceiling-coherence.test.js.`
    ).toBeTruthy();
    expect(
      /\breste réservé aux plafonds\b/i.test(reserveSentence || ''),
      `${MATURE_FILE} § ${ETAPE_5} : la phrase qui nomme ` +
        `skill-size-ceiling-coherence.test.js ne dit plus, EXPLICITEMENT et ` +
        `POSITIVEMENT, qu'il « reste réservé aux plafonds ».`
    ).toBe(true);
  });

  // ⚠️ Gate de revue, finding 15 (SKILL-99) : D3 exige que les deux conventions
  // soient déplacées TELLES QUELLES — la 2ᵉ avait perdu son GESTE MÉCANIQUE (le
  // § Portée doit NOMMER le fichier neuf), ne gardant que la doctrine. C'est
  // exactement le défaut que la mutation-témoin de la 1ʳᵉ convention (bandeau)
  // refuse déjà : une doctrine sans son geste n'est pas une convention
  // appliquée. ⚠️ Mutation-témoin : retirer la phrase « le § Portée … nomme ce
  // fichier neuf » → rouge.
  it(`${MATURE_FILE} exige que le § Portée NOMME le fichier de test neuf`, () => {
    expect(
      /§ portée.{0,60}nomme|nomme.{0,60}§ portée/is.test(etape5()),
      `${MATURE_FILE} § ${ETAPE_5} : la convention du fichier de test neuf n'a ` +
        `plus son geste mécanique — rien n'exige plus que le § Portée le nomme.`
    ).toBe(true);
  });
});

describe('MAT31 (SKILL-99, cas 11) — rules/maturation.md a été re-pointé, dans les DEUX lectures', () => {
  const regle = () => lireOuVide(REGLE_FILE);

  // ⚠️ Mutation : restaurer la phrase « (dosage à 3 cas dans /<NOM_SKILL_CADUC>) »
  // → rouge.
  it(`${REGLE_FILE} ne cite plus l'ancien skill caduc`, () => {
    expect(
      regle(),
      `${REGLE_FILE} cite encore l'ancien skill caduc (${NOM_SKILL_CADUC}).`
    ).not.toContain(NOM_SKILL_CADUC);
  });

  // ⚠️ Mutation-témoin : retirer le renvoi FORMAT (dosage de challenge de
  // /mature) en laissant la phrase amputée → rouge — une par renvoi, une
  // assertion unique en laisserait disparaître un sans rougir.
  it(`${REGLE_FILE} renvoie le FORMAT de l'échelle \`review\` au dosage de challenge de /mature`, () => {
    expect(
      /\/mature.{0,80}[ée]tape 5\.5|[ée]tape 5\.5.{0,80}\/mature/is.test(regle()),
      `${REGLE_FILE} ne renvoie plus le format de l'échelle \`review\` au dosage ` +
        `de challenge de /mature, § Étape 5.5.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer le renvoi CONTENU (commands/backlog.md) en
  // laissant la phrase amputée → rouge.
  it(`${REGLE_FILE} renvoie le CONTENU de l'échelle \`review\` à commands/backlog.md`, () => {
    expect(
      regle(),
      `${REGLE_FILE} ne renvoie plus le contenu de l'échelle \`review\` à commands/backlog.md.`
    ).toContain('commands/backlog.md');
  });

  // ⚠️ Gate de revue, finding 4 : le § Tests cas 11 borne l'assertion à « la
  // phrase re-pointée », pas au fichier entier — `rules/maturation.md` porte
  // légitimement, DEUX lignes plus bas, une échelle de MODÈLE à 3 cas
  // (`1 — mécanique`, `2 — porteur`, `3 — exceptionnel`) qui n'a rien à voir
  // avec `/mature`. On isole donc le PARAGRAPHE qui renvoie sur `review`
  // (contient « review » et « échelle écrite »), pas tout le fichier.
  function phraseReview() {
    const paragraphe = regle()
      .split(/\r?\n\r?\n/)
      .find((p) => /`review`/.test(p) && /échelle écrite/i.test(p));
    expect(
      paragraphe,
      `${REGLE_FILE} : aucun paragraphe ne réunit \`review\` et « échelle ` +
        `écrite » — l'ancre de MAT31 est morte.`
    ).toBeTruthy();
    return paragraphe;
  }

  // ⚠️ Mutation-témoin : garder « 3 cas » en pointant /mature DANS la phrase
  // re-pointée → rouge, le nombre étant devenu faux (/mature a QUATRE cas,
  // D2). ⛔ Ne mutation-témoin PAS en ajoutant « 3 cas » ailleurs dans le
  // fichier (ex. la table de modèle) : cette assertion est bornée exprès à ne
  // pas y rougir (§ Tests cas 11 : « dans la phrase re-pointée »).
  it(`${REGLE_FILE} ne garde pas "3 cas" dans la phrase re-pointée`, () => {
    expect(
      /3\s*cas/i.test(phraseReview()),
      `${REGLE_FILE} : la phrase re-pointée contient encore « 3 cas » — ` +
        `/mature a QUATRE cas de dosage (SKILL-99, D2), garder « 3 cas » en ` +
        `pointant /mature serait faux.`
    ).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// SKILL-102 — /mature ne résout pas le ticket cross-repo : brancher le verbe
// `resolve` de preflight. Familles MAT32 à MAT37, à la suite de MAT31.
// ---------------------------------------------------------------------------

// Ancrage sur l'APPEL réel du verbe `resolve`, pas sur la sous-chaîne « resolve »
// en prose : la commande recopiée de `/sdd-run-ticket` passe par la variable
// `$PREFLIGHT` (résolue juste au-dessus par homedir()), jamais par le chemin
// littéral suivi de `resolve` — même principe d'ancrage robuste que MAT6 pour
// `escalations`, adapté à cette forme d'appel.
const APPEL_RESOLVE = /"\$PREFLIGHT"\s+resolve\b/;

describe('MAT32 (SKILL-102, D1) — l’Étape 1 appelle réellement preflight resolve', () => {
  const etape1 = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 1 — Constituer le lot');

  // ⚠️ Mutation-témoin : retirer la ligne d'appel `"$PREFLIGHT" resolve` en
  // laissant la mention en prose → rouge.
  it(`${MATURE_FILE} § Étape 1 contient l'appel CLI \`"$PREFLIGHT" resolve\``, () => {
    const s = etape1();
    expect(
      s.includes('preflight.mjs'),
      `${MATURE_FILE} § Étape 1 ne résout jamais le chemin de \`preflight.mjs\`.`
    ).toBe(true);
    expect(
      APPEL_RESOLVE.test(s),
      `${MATURE_FILE} § Étape 1 ne contient aucun appel \`"$PREFLIGHT" resolve\` ` +
        `— la résolution du dépôt cible ne se raconte pas, elle s'exécute (D1).`
    ).toBe(true);
  });

  it(`${MATURE_FILE} § Étape 1 porte le drapeau \`--session-root\``, () => {
    expect(
      etape1(),
      `${MATURE_FILE} § Étape 1 n'appelle pas \`resolve\` avec \`--session-root\`.`
    ).toContain('--session-root');
  });
});

describe('MAT33 (SKILL-102, D1) — le `list` seul ne suffit plus', () => {
  const etape1 = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 1 — Constituer le lot');

  // ⚠️ Mutation-témoin : remettre `list` en tête et retirer `resolve` → rouge.
  it(`${MATURE_FILE} § Étape 1 : si \`list\` subsiste, il vient APRÈS \`resolve\``, () => {
    const s = etape1();
    const iResolve = s.search(APPEL_RESOLVE);
    const iList = s.search(/backlog\.mjs"\s+list/);
    expect(iResolve, `${MATURE_FILE} § Étape 1 : aucun appel \`resolve\` trouvé.`).toBeGreaterThan(
      -1
    );
    if (iList !== -1) {
      expect(
        iList,
        `${MATURE_FILE} § Étape 1 : \`list\` apparaît AVANT \`resolve\` — \`list\` ` +
          `suppose le dépôt déjà résolu, c'est précisément ce qui manque (D1).`
      ).toBeGreaterThan(iResolve);
    }
  });
});

describe('MAT34 (SKILL-102, D2) — <RACINE_PROJET> a disparu du skill', () => {
  // ⚠️ Mutation-témoin : rétablir un seul des six sites → rouge. Deux
  // assertions — l'absence seule laisserait passer un renommage vers un nom
  // quelconque.
  it(`${MATURE_FILE} ne porte plus \`RACINE_PROJET\`, et porte \`RACINE_CIBLE\``, () => {
    const raw = lireOuVide(MATURE_FILE);
    // SKILL-173 (geste 6) : l'absence vaut aussi pour les fichiers d'étape — le
    // template challenger, l'un des six sites, y vit désormais.
    for (const f of [MATURE_FILE, STEP_OUVERTURE_FILE, STEP_INVENTAIRE_FILE, STEP_CHALLENGE_FILE]) {
      expect(
        lireOuVide(f).includes('RACINE_PROJET'),
        `${f} contient encore \`RACINE_PROJET\` — le renommage de D2 n'est ` +
          `pas complet.`
      ).toBe(false);
    }
    expect(
      raw.includes('RACINE_CIBLE'),
      `${MATURE_FILE} ne contient aucun \`RACINE_CIBLE\` — le nouveau placeholder ` +
        `n'a jamais été introduit.`
    ).toBe(true);
  });
});

describe('MAT35 (SKILL-102, D3) — le lot est mono-dépôt', () => {
  const etape1 = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 1 — Constituer le lot');

  // Gate de revue (finding 5, SKILL-102) : l'ancrage précédent testait la
  // présence de `targetRoot` et de « deux invocations » N'IMPORTE OÙ dans la
  // section — une mutation qui retire SEULEMENT la phrase d'arrêt (en laissant
  // intactes la phrase de comparaison qui mentionne aussi `targetRoot`, et la
  // phrase d'issue « Deux invocations » juste après) restait verte. On ancre
  // maintenant sur la phrase d'arrêt ELLE-MÊME — divergence de `targetRoot` →
  // `stopper` → « sans rien muter » — et sur la proximité immédiate de l'issue
  // avec elle, pas sur des occurrences disjointes du même mot.
  //
  // ⚠️ Mutation-témoin : retirer la phrase d'arrêt complète (« S'ils ne
  // rendent pas tous le même `targetRoot` : **stopper** … sans rien muter. »)
  // en laissant la phrase de comparaison ET la phrase d'issue intactes →
  // rouge sur les DEUX assertions ci-dessous (elles sont ancrées sur la même
  // phrase composite, chacune y coupe à un point différent).
  it(`${MATURE_FILE} § Étape 1 stoppe sur des \`targetRoot\` divergents, sans rien muter`, () => {
    expect(
      /targetRoot`\s*:\s*\*\*stopper\*\*[\s\S]{0,200}sans rien muter\./.test(etape1()),
      `${MATURE_FILE} § Étape 1 ne contient pas la phrase d'arrêt complète — ` +
        `« targetRoot divergent → stopper → sans rien muter » (D3). Une simple ` +
        `mention isolée de \`targetRoot\` ailleurs dans la section ne suffit pas.`
    ).toBe(true);
  });

  it(`${MATURE_FILE} § Étape 1 donne l'issue « deux invocations » à la SUITE immédiate de l'arrêt`, () => {
    expect(
      /sans rien muter\.[\s\S]{0,20}deux\s+invocations/i.test(etape1()),
      `${MATURE_FILE} § Étape 1 : l'issue « deux invocations » n'est pas ` +
        `accolée à la phrase d'arrêt — une occurrence de « deux invocations » ` +
        `ailleurs dans la section, sans lien avec l'arrêt lui-même, ne suffit pas ` +
        `(D3).`
    ).toBe(true);
  });
});

describe('MAT36 (SKILL-102, D4) — l’arrêt est relayé, et --repo existe', () => {
  const etape1 = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 1 — Constituer le lot');
  const args = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Arguments');

  // ⚠️ Mutation : réintroduire le gabarit supprimé → rouge.
  it(`${MATURE_FILE} : le gabarit "est absent du backlog de ce projet" a disparu`, () => {
    expect(
      lireOuVide(MATURE_FILE),
      `${MATURE_FILE} contient encore le gabarit d'arrêt supprimé par D4 — une ` +
        `seconde formulation du même arrêt diverge dès que preflight change la sienne.`
    ).not.toContain('est absent du backlog de ce projet');
  });

  it(`${MATURE_FILE} § Étape 1 prescrit de relayer le message de l'outil`, () => {
    expect(
      /relaie/i.test(etape1()),
      `${MATURE_FILE} § Étape 1 ne prescrit pas de relayer tel quel le message de ` +
        `\`preflight resolve\` (D4).`
    ).toBe(true);
  });

  // ⚠️ Mutation : retirer --repo du § Arguments → rouge (le message relayé le
  // prescrirait sans qu'il existe).
  it(`${MATURE_FILE} § Arguments déclare --repo`, () => {
    expect(
      args(),
      `${MATURE_FILE} § Arguments ne déclare pas \`--repo\` — le message relayé ` +
        `de \`preflight resolve\` le prescrit pourtant (D4).`
    ).toContain('--repo');
  });
});

describe('MAT37 (SKILL-102, D5) — les trois pièges du JSON sont écrits', () => {
  const etape1 = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 1 — Constituer le lot');

  // ⚠️ Mutation-témoin : supprimer la ligne `review` du tableau → rouge. Une
  // assertion PAR champ — trois `it()` distincts — même raison que MAT9 : une
  // assertion unique les laisserait disparaître à moitié sans rougir.
  it(`${MATURE_FILE} § Étape 1 explique pourquoi \`guards.specOnMain\` est ignoré`, () => {
    expect(
      etape1(),
      `${MATURE_FILE} § Étape 1 ne dit rien de \`guards.specOnMain\` (D5) — le lire ` +
        `comme une gate refuserait chaque ticket à maturer.`
    ).toContain('specOnMain');
  });

  it(`${MATURE_FILE} § Étape 1 explique pourquoi \`guards.statusGate\` est ignoré`, () => {
    expect(
      etape1(),
      `${MATURE_FILE} § Étape 1 ne dit rien de \`guards.statusGate\` (D5) — le lire ` +
        `comme une gate casserait la fermeture d'escalade.`
    ).toContain('statusGate');
  });

  it(`${MATURE_FILE} § Étape 1 explique pourquoi \`review\` (champ JSON) est ignoré`, () => {
    expect(
      etape1(),
      `${MATURE_FILE} § Étape 1 ne dit rien du champ \`review\` du JSON (D5) — ` +
        `\`/mature\` POSE le triplet, il ne le lit pas.`
    ).toContain('review');
  });
});

// ---------------------------------------------------------------------------
// Familles MAT38 à MAT43 — SKILL-101 (specs/skill-101.md, § Tests, cas 2, 4, 5,
// 7, 8 et 9). Les cas 1 (bornes du dosage), 3 (régime de spawn) et 6 (compte des
// mutations) sont des assertions NEUVES ajoutées aux describes AMENDÉS
// (MAT25, MAT26, MAT15 respectivement, plus haut dans ce fichier) plutôt que des
// familles séparées — cf. § Portée de specs/skill-101.md : « MAT15, MAT19,
// MAT25 et MAT26 amendés ; cinq familles neuves (cas 2, 4, 5, 8 et 9) ».
//
// ⚠️ Le cas 7 (D4, régime de re-maturation de l'Étape 6) n'apparaît dans AUCUNE
// des deux listes ci-dessus (ni « amendé », ni dans les cinq « neuves »
// énumérées) — lecture la plus conservative retenue : le contenu du régime D4
// est entièrement nouveau (aucun test existant ne couvrait l'Étape 6 au-delà de
// --model/--effort/--review/--date, MAT12) et le § Vérification 3(b) comme le
// § Tests l'exigent explicitement ; l'absence du cas 7 dans le compte de la
// Portée se lit comme une omission de comptage, pas comme une dispense de
// test — une sixième famille neuve (MAT41) le couvre.
// ---------------------------------------------------------------------------

describe('MAT38 (SKILL-101, § Tests 2) — le recouvrement du cas 3 est arbitré et écrit (D1)', () => {
  // ⚠️ Mutation-témoin : retirer la phrase de recouvrement → rouge.
  it(`§ ${ETAPE_5_5} dit qu'un lot de ≥ 6 AVEC signal du cas 2 relève du cas 3`, () => {
    const s = sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5).replace(/\s+/g, ' ');
    expect(
      /≥\s*6.{0,200}cas 2.{0,100}cas 3|cas 2.{0,200}≥\s*6.{0,100}cas 3/i.test(s),
      `${MATURE_FILE} § ${ETAPE_5_5} ne dit pas explicitement qu'un lot de ≥ 6 ` +
        `tickets portant AUSSI un signal du cas 2 relève du cas 3 — sans cette ` +
        `phrase, deux lignes du domaine seraient vraies en même temps et ` +
        `laisseraient l'orchestrateur choisir (D1).`
    ).toBe(true);
  });
});

describe('MAT39 (SKILL-101, § Tests 4) — l’ouverture a ses DEUX origines (D3)', () => {
  const recap = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Récap avant effets de bord');
  // SKILL-173 : le ticket traitant et le régime (d) vivent dans le fichier d'étape.
  const etape4 = () => stepOuEchec(STEP_OUVERTURE_FILE);

  // ⚠️ Mutation-témoin : ramener la ligne `Ouverture` à la seule mention du
  // régime (d) → rouge. Le gabarit porte désormais DEUX lignes (une par
  // origine, D3/finding 10) — aplati avant de chercher, comme le reste du
  // fichier dur-wrappé.
  it('la ligne `Ouverture` du gabarit nomme les DEUX origines', () => {
    const s = recap().replace(/\s+/g, ' ');
    expect(
      /Ouverture\s*:.{0,120}\(r[ée]gime \(d\)\).{0,200}\(ticket traitant\)/.test(s),
      `${MATURE_FILE} § Récap : la ligne \`Ouverture\` du gabarit ne nomme pas ` +
        `les DEUX origines (régime (d) | ticket traitant) — elle suppose encore ` +
        `que tout ticket ouvert vient du régime (d) (D3).`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer le paragraphe du ticket traitant → rouge.
  it('§ Étape 4 prescrit l’ouverture du TICKET TRAITANT', () => {
    expect(
      /ticket traitant/i.test(etape4()),
      `${STEP_OUVERTURE_FILE} § Étape 4 ne prescrit nulle part l'ouverture du ticket ` +
        `TRAITANT — le cas fréquent (celui qui fournit le --by) n'est prescrit ` +
        `par aucun paragraphe (D3).`
    ).toBe(true);
  });

  // ⚠️ Gate de revue (finding 6) : l'ancienne disjonction était satisfaite par
  // la première branche seule (« n'est pas … le SKILL-NN du régime (d) »), et
  // la seconde moitié — « n'est exigé par aucune gate », que le § Tests cas 4
  // cite entre guillemets — n'était vérifiée par rien. Conjonction, pas
  // disjonction : LES DEUX phrases doivent être présentes.
  //
  // ⚠️ Mutation-témoin : retirer « n'est exigé par aucune gate » en laissant
  // « n'est pas … le SKILL-NN du régime (d) » → rouge (c'est exactement la
  // mutation que la disjonction précédente laissait passer).
  it('§ Étape 4 distingue le ticket traitant du SKILL-NN du régime (d) ET dit qu’il n’est exigé par aucune gate', () => {
    const s = etape4();
    expect(
      /n'est pas.{0,40}SKILL-NN.{0,80}r[ée]gime \(d\)/is.test(s),
      `${STEP_OUVERTURE_FILE} § Étape 4 ne dit pas explicitement que le ticket traitant ` +
        `n'est pas le SKILL-NN du régime (d) (D3).`
    ).toBe(true);
    expect(
      /n'est.{0,80}exig[ée].{0,40}\*{0,2}aucune\*{0,2} gate/is.test(s),
      `${STEP_OUVERTURE_FILE} § Étape 4 ne dit pas que le ticket traitant « n'est exigé ` +
        `par aucune gate » (D3, § Tests cas 4 — cité entre guillemets) — cette ` +
        `moitié de la distinction ne doit pas dépendre de la première pour ` +
        `rester vraie.`
    ).toBe(true);
  });
});

describe('MAT40 (SKILL-101, § Tests 5) — l’ouverture nomme son dépôt (D3)', () => {
  const recap = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Récap avant effets de bord');
  // SKILL-173 : le régime (d) et son bloc de constat d'id vivent dans le fichier d'étape.
  const etape4 = () => stepOuEchec(STEP_OUVERTURE_FILE);

  // ⚠️ Mutation-témoin : rétablir « dans $HOME/.claude » sur la ligne `Ouverture`
  // → rouge.
  it('la ligne `Ouverture` du gabarit ne code plus `$HOME/.claude` en dur', () => {
    const s = recap();
    const ligneOuverture = s.split('\n').find((l) => l.trim().startsWith('Ouverture'));
    expect(
      ligneOuverture,
      `${MATURE_FILE} § Récap : la ligne \`Ouverture\` du gabarit est introuvable.`
    ).toBeDefined();
    expect(
      /\$HOME\/\.claude/.test(ligneOuverture ?? ''),
      `${MATURE_FILE} § Récap : la ligne \`Ouverture\` du gabarit code encore ` +
        `\`$HOME/.claude\` en dur — un ticket traitant vit là où vit son ` +
        `livrable, pas systématiquement \`$HOME/.claude\` (D3).`
    ).toBe(false);
  });

  // ⚠️ Gate de revue (finding 3) : l'assertion précédente portait sur le
  // FICHIER ENTIER, or `<DEPOT_OUVERTURE>` est déjà UTILISÉ deux fois dans le
  // § Récap (ligne `Ouverture`, rappel de commit) — elle était donc verte SANS
  // aucune déclaration au § Substitutions. Bornée au paragraphe qui commence par
  // « **Substitutions** » et finit avant `## Pré-requis`.
  //
  // ⚠️ Mutation-témoin : retirer intégralement le fragment qui déclare
  // `<DEPOT_OUVERTURE>` du § Substitutions (en le laissant utilisé ailleurs) →
  // rouge.
  it('§ Substitutions (et LUI SEUL) déclare `<DEPOT_OUVERTURE>`', () => {
    const raw = lireOuVide(MATURE_FILE);
    const lignes = raw.split('\n');
    const debut = lignes.findIndex((l) => l.startsWith('**Substitutions**'));
    const fin = lignes.findIndex((l) => l.startsWith('## Pré-requis'));
    expect(
      debut,
      `${MATURE_FILE} : le paragraphe \`**Substitutions**\` est introuvable.`
    ).toBeGreaterThan(-1);
    expect(
      fin,
      `${MATURE_FILE} : la borne de fin \`## Pré-requis\` est introuvable.`
    ).toBeGreaterThan(debut);
    const substitutions = lignes.slice(debut, fin).join('\n');
    expect(
      substitutions,
      `${MATURE_FILE} § Substitutions ne déclare pas \`<DEPOT_OUVERTURE>\` — le ` +
        `placeholder est déjà UTILISÉ ailleurs (§ Récap), ce qui rendrait une ` +
        `assertion fichier-entier verte sans aucune déclaration (D3).`
    ).toContain('<DEPOT_OUVERTURE>');
  });

  // ⚠️ Mutation-témoin : laisser la phrase « seule mutation à cible fixe » non
  // bornée → rouge. Sans cette borne, l'Étape 4 continuerait d'affirmer une
  // cible fixe en contradiction directe avec le paragraphe du ticket traitant.
  it('§ Étape 4 borne au régime (d) la phrase « seule mutation à cible fixe » ET le bloc de constat d’id', () => {
    const s = etape4();
    expect(
      /seule mutation du r[ée]gime \(d\)/i.test(s),
      `${STEP_OUVERTURE_FILE} § Étape 4 : la phrase « seule mutation … à cible fixe » ` +
        `n'est plus bornée au régime (d) — elle contredirait le paragraphe du ` +
        `ticket traitant, qui n'écrit pas toujours dans \`$HOME/.claude\` (D3).`
    ).toBe(true);
    expect(
      /born[ée].{0,80}r[ée]gime \(d\)|r[ée]gime \(d\).{0,80}born[ée]/is.test(s),
      `${STEP_OUVERTURE_FILE} § Étape 4 : le bloc de constat d'id (\`ls specs/skill-*.md\`) ` +
        `n'est pas explicitement borné au régime (d) — pour un ticket traitant ` +
        `d'un autre dépôt, le prochain id libre se constate DANS ce dépôt-là (D3).`
    ).toBe(true);
  });
});

describe('MAT41 (SKILL-101, § Tests 7) — l’Étape 6 a son régime de re-maturation, ancré sur le STATUT (D4, sixième famille neuve — cf. note ci-dessus)', () => {
  const etape6 = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 6 — Poser le triplet');

  // Une assertion par ligne du tableau — quatre `it()` distincts, même raison
  // que MAT9/MAT37 : une assertion unique en laisserait disparaître une sans
  // rougir.
  it('§ Étape 6 : la ligne `maturing` — appeler `mature`', () => {
    expect(
      /`maturing`[^\n|]*\|[^\n|]*appeler `mature`/.test(etape6()),
      `${MATURE_FILE} § Étape 6 : la ligne du tableau pour le statut \`maturing\` ` +
        `est absente ou ne prescrit pas d'appeler \`mature\` (D4).`
    ).toBe(true);
  });

  it('§ Étape 6 : la ligne statut avancé + triplet À CHANGER — appeler `mature`', () => {
    const s = etape6();
    expect(
      /triplet à changer[^\n|]*\|[^\n|]*appeler `mature`/.test(s),
      `${MATURE_FILE} § Étape 6 : la ligne « statut avancé, triplet à changer » ` +
        `est absente ou ne prescrit pas d'appeler \`mature\` (D4).`
    ).toBe(true);
  });

  it('§ Étape 6 : la ligne statut avancé + triplet IDENTIQUE — ne pas appeler `mature`', () => {
    const s = etape6();
    expect(
      /triplet identique[^\n|]*\|[^\n|]*ne pas appeler `mature`/.test(s),
      `${MATURE_FILE} § Étape 6 : la ligne « statut avancé, triplet identique » ` +
        `est absente ou n'interdit pas d'appeler \`mature\` (D4).`
    ).toBe(true);
  });

  it('§ Étape 6 : la ligne `parked`/`wont` — STOPPER', () => {
    const s = etape6();
    expect(
      /`parked`[^\n|]*`wont`[^\n|]*\|[^\n|]*stopper/i.test(s),
      `${MATURE_FILE} § Étape 6 : la ligne pour les statuts \`parked\`/\`wont\` ` +
        `est absente ou ne prescrit pas de STOPPER (D4) — l'invariant \`exec\` ` +
        `n'admet le triplet que sur todo/wip/merged, et optionnellement shipped.`
    ).toBe(true);
  });

  // ⛔ Ne pas asserter « l'Étape 6 renvoie au § Récap » : MAT15 l'impose déjà.
  //
  // ⚠️ Mutation-témoin : recopier « ne promeut que depuis maturing » dans
  // l'Étape 6 → rouge.
  it('§ Étape 6 ne RECOPIE PAS la formule de promotion du § Récap', () => {
    expect(
      /ne promeut que depuis/i.test(etape6()),
      `${MATURE_FILE} § Étape 6 recopie la formule « ne promeut que depuis … » ` +
        `du § Récap — une seconde copie de la règle de promotion divergerait (D4).`
    ).toBe(false);
  });
});

describe('MAT42 (SKILL-101, § Tests 8) — le déclencheur du récap ne dépend plus d’une étape sautable (D5)', () => {
  // ⚠️ Mutation-témoin : rétablir « dès la fin de l'Étape 3 » → rouge.
  it('§ Récap ne nomme plus « dès la fin de l’Étape 3 » et dit « avant la première mutation »', () => {
    const s = sectionOuEchec(lireOuVide(MATURE_FILE), 'Récap avant effets de bord');
    expect(
      /d[èe]s la fin de l'[ée]tape 3/i.test(s),
      `${MATURE_FILE} § Récap nomme encore « dès la fin de l'Étape 3 » — ce ` +
        `déclencheur n'a AUCUNE ancre sur le chemin sans escalade, où les ` +
        `Étapes 3 et 4 sont sautées (D5).`
    ).toBe(false);
    expect(
      /avant la premi[èe]re mutation/i.test(s),
      `${MATURE_FILE} § Récap ne dit pas s'afficher « avant la première ` +
        `mutation, quelle qu'elle soit » (D5).`
    ).toBe(true);
  });
});

describe('MAT43 (SKILL-101, § Tests 9) — le bandeau de supersession est posé sur specs/skill-99.md (D5bis)', () => {
  const SKILL99_FILE = 'specs/skill-99.md';

  // ⚠️ Mutation-témoin : retirer un des deux bandeaux → rouge.
  it(`${SKILL99_FILE} porte DEUX bandeaux « Supersédé par SKILL-101 » — un par section supersédée`, () => {
    const raw = lireOuVide(SKILL99_FILE);
    // Comptage par découpe sur le texte littéral — pas une regex — pour ne
    // pas réintroduire un motif local que le helper est censé être seul à
    // porter (§ Tests, Volet B, cas 4).
    const nbOccurrences = raw.split(texteBandeau('SKILL-101')).length - 1;
    expect(
      nbOccurrences,
      `${SKILL99_FILE} : ${nbOccurrences} bandeau(x) « Supersédé par ` +
        `SKILL-101 » trouvé(s), deux attendus — un pour la table de dosage (D1), ` +
        `un pour le régime de spawn (D2). Sans les deux, une des deux sections ` +
        `supersédées reste présentée comme un contrat toujours vivant.`
    ).toBe(2);
  });

  // ⚠️ Mutation-témoin : écrire le bandeau ailleurs qu'en tête de section, ou
  // hors blockquote → rouge.
  it(`${SKILL99_FILE} : chaque bandeau est en blockquote, forme \`> ⚠️ **Supersédé par SKILL-101**\``, () => {
    const raw = lireOuVide(SKILL99_FILE);
    const lignesBandeau = raw
      .split('\n')
      .filter((l) => l.includes(texteBandeau('SKILL-101')));
    expect(lignesBandeau.length).toBeGreaterThan(0);
    for (const ligne of lignesBandeau) {
      expect(
        estBandeauDe(ligne.trim(), 'SKILL-101'),
        `${SKILL99_FILE} : la ligne ${JSON.stringify(ligne)} n'est pas de la ` +
          `forme blockquote attendue « > ⚠️ **Supersédé par SKILL-101** ».`
      ).toBe(true);
    }
  });

  // ⚠️ Gate de revue (finding 7) : les deux `it()` ci-dessus ne contrôlent NI le
  // compte par section NI la POSITION — la mutation-témoin déclarée par le
  // § Tests cas 9 (« écrire le bandeau ailleurs qu'en tête de section, ou hors
  // blockquote ») restait donc inatteignable pour la moitié « position ». Un
  // bandeau doit être ATTACHÉ à la section qu'il supersède : la ligne
  // IMMÉDIATEMENT PRÉCÉDENTE (une fois les lignes vides ignorées) doit être le
  // début de cette section.
  //
  // ⚠️ Mutation-témoin : déplacer les deux bandeaux en tête de fichier, l'un
  // sous l'autre, hors de tout § D2 → rouge sur les deux assertions.
  it(`${SKILL99_FILE} : le bandeau du spawn est ATTACHÉ à la puce « Le spawn », celui du dosage à son paragraphe`, () => {
    const lignes = lireOuVide(SKILL99_FILE).split('\n');
    const iSpawnBandeau = lignes.findIndex((l) =>
      l.includes(texteBandeau('SKILL-101')) && l.includes('régime de spawn')
    );
    const iDosageBandeau = lignes.findIndex((l) =>
      l.includes(texteBandeau('SKILL-101')) && l.includes('table de dosage')
    );
    expect(iSpawnBandeau, `${SKILL99_FILE} : bandeau du spawn introuvable.`).toBeGreaterThan(-1);
    expect(iDosageBandeau, `${SKILL99_FILE} : bandeau du dosage introuvable.`).toBeGreaterThan(-1);
    // Le bandeau du spawn est la ligne qui suit IMMÉDIATEMENT « - **Le spawn** »
    // (attaché à sa puce, indenté sous elle — pas un blockquote de premier
    // niveau qui se romprait sur la puce PRÉCÉDENTE, cf. finding 11).
    expect(
      lignes[iSpawnBandeau - 1],
      `${SKILL99_FILE} : le bandeau du spawn (ligne ${iSpawnBandeau + 1}) n'est ` +
        `pas la ligne qui suit immédiatement « - **Le spawn** » — il pourrait ` +
        `s'attacher à la puce précédente au lieu de la section qu'il supersède.`
    ).toMatch(/^- \*\*Le spawn\*\*/);
    // Le bandeau du dosage précède, à ses propres lignes `>` et aux lignes
    // vides près, le paragraphe « **Dosage à 4 cas … » qu'il supersède —
    // sauter le RESTE du blockquote (toutes les lignes `>` qui suivent),
    // pas seulement la ligne suivante.
    let j = iDosageBandeau + 1;
    while (lignes[j] !== undefined && (lignes[j].trim() === '' || lignes[j].trim().startsWith('>'))) j++;
    expect(
      lignes[j],
      `${SKILL99_FILE} : la ligne qui suit le bandeau du dosage (au-delà des ` +
        `lignes vides) n'est pas le paragraphe « **Dosage à 4 cas … » qu'il est ` +
        `censé superséder — il pourrait être détaché de sa section.`
    ).toMatch(/^\*\*Dosage à 4 cas/);
  });
});

// Familles MAT44 à MAT47 — SKILL-124 (specs/skill-124.md, § Tests, cas 1 à 4).
//
// ⚠️ Deux de ces familles assertent sur `commands/backlog.md`, un fichier qui
// n'est pas `/mature`. C'est délibéré et ce n'est pas neuf : `MAT31` asserte déjà
// sur `rules/maturation.md`, pour la même raison — un renvoi et sa cible ne se
// testent pas séparément, sinon le pointeur survit à la disparition du texte
// pointé.

describe('MAT44 (SKILL-124, § Tests 1) — le critère « doc-only » existe chez /backlog (D1)', () => {
  const etape1 = () => sectionOuEchec(lireOuVide(BACKLOG_FILE), 'Étape 1', BACKLOG_FILE);

  // ⚠️ Mutation-témoin : retirer la puce « Quand choisir `none` » → rouge sur
  // les trois `it()` de cette famille (même raison que MAT9/MAT37 : une
  // assertion unique en laisserait disparaître deux sans rougir).
  it(`${BACKLOG_FILE} § Étape 1 porte une puce « Quand choisir \`none\` »`, () => {
    const s = etape1();
    expect(
      /Quand choisir `none`/.test(s),
      `${BACKLOG_FILE} § Étape 1 ne porte aucune puce « Quand choisir \`none\` » ` +
        `— le critère doc-only de SKILL-124 (D1) n'y est pas écrit.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : garder la puce en supprimant sa phrase d'exclusion →
  // rouge sur cette assertion et la suivante seulement (c'est précisément le
  // défaut qu'on veut voir : un critère jugé par extension).
  it(`${BACKLOG_FILE} § Étape 1 porte la locution « livrable exécutable » (ancre de l'exclusion)`, () => {
    const s = etape1();
    expect(
      s.includes('livrable exécutable'),
      `${BACKLOG_FILE} § Étape 1 ne porte pas la locution « livrable exécutable » ` +
        `— l'exclusion de la condition 2 (D1) n'est pas ancrée.`
    ).toBe(true);
  });

  // ⚠️ Bornée à la PUCE elle-même (pas à la section entière) : `commands/` et
  // `rules/` apparaissent tous deux ailleurs dans la section « Étape 1 » pour
  // d'autres raisons (renvoi `commands/sdd-run-ticket.md` de cette même puce,
  // et puce « Choix du modèle » qui nomme `rules/maturation.md`) — une
  // assertion sur la section entière resterait verte même si l'énumération
  // du cas fondateur disparaissait de la puce (finding de revue SKILL-124).
  it(`${BACKLOG_FILE} § Étape 1 nomme au moins deux dossiers du cas fondateur et CLAUDE.md`, () => {
    const puce = extractBulletContaining(etape1(), 'Quand choisir `none`');
    expect(
      puce,
      `${BACKLOG_FILE} § Étape 1 : aucune puce « Quand choisir \`none\` » à borner.`
    ).not.toBeNull();
    const dossiers = ['commands/', 'prompts/', 'steps/', 'rules/'];
    const nommes = dossiers.filter((d) => puce.includes(d));
    expect(
      nommes.length,
      `${BACKLOG_FILE} § Étape 1, puce « Quand choisir \`none\` » : ne nomme que ` +
        `${nommes.length} dossier(s) du cas fondateur (${dossiers.join(', ')}) — au ` +
        `moins deux attendus.`
    ).toBeGreaterThanOrEqual(2);
    expect(
      puce.includes('CLAUDE.md'),
      `${BACKLOG_FILE} § Étape 1, puce « Quand choisir \`none\` » : ne nomme pas ` +
        `CLAUDE.md — le cas fondateur de l'exclusion (D1) n'est pas complet.`
    ).toBe(true);
  });
});

describe('MAT45 (SKILL-124, § Tests 2, réécrite par SKILL-150) — /mature décide et renvoie, sans recopier (D2)', () => {
  const etape6 = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 6 — Poser le triplet');

  // ⚠️ RÉÉCRIT par SKILL-150 (D1 de specs/skill-150.md) : la revue `none` n'est
  // plus une PROPOSITION que l'utilisateur override à la gate, mais une
  // DÉCISION du skill, affichée au bandeau — même régime que le dosage de
  // l'Étape 5.5. Le corps de la section (titre EXCLU, `corps()` de SKILL-145)
  // dit « décide », et ne parle plus ni de proposition ni d'override.
  //
  // ⚠️ Mutation-témoin 1 : rétablir « **propose** `review none` » → rouge.
  // ⚠️ Mutation-témoin 2 : rétablir « l'utilisateur peut override » → rouge.
  it(`${MATURE_FILE} § Étape 6 porte le régime « décide … bandeau » de l'Étape 5.5, sans proposition ni override`, () => {
    const s = corps(etape6());
    expect(/\bdécid/i.test(s), `${MATURE_FILE} § Étape 6 ne dit pas que le skill DÉCIDE la revue \`none\`.`).toBe(true);
    expect(
      /\bpropos/i.test(s),
      `${MATURE_FILE} § Étape 6 parle encore de PROPOSITION : la revue \`none\` est ` +
        `une décision du skill, affichée au bandeau (D1 de specs/skill-150.md).`
    ).toBe(false);
    expect(
      /override/i.test(s),
      `${MATURE_FILE} § Étape 6 nomme encore un OVERRIDE : il n'existe plus de ` +
        `canal d'override à la volée — une autre revue se demande avant l'invocation.`
    ).toBe(false);
  });

  // ⚠️ Mutation-témoin : retirer le renvoi `commands/backlog.md` en laissant la
  // proposition → rouge (pointeur mort).
  it(`${MATURE_FILE} § Étape 6 renvoie à ${BACKLOG_FILE} pour le critère`, () => {
    const s = etape6();
    expect(
      s.includes(BACKLOG_FILE),
      `${MATURE_FILE} § Étape 6 ne nomme pas ${BACKLOG_FILE} — le renvoi au ` +
        `critère doc-only (D1) est absent.`
    ).toBe(true);
  });

  it(`${MATURE_FILE} § Étape 6 nomme \`none\` et le § Portée — la décision a un objet`, () => {
    const s = etape6();
    expect(/`none`/.test(s), `${MATURE_FILE} § Étape 6 ne nomme pas \`none\`.`).toBe(true);
    expect(/§ Portée/.test(s), `${MATURE_FILE} § Étape 6 ne nomme pas « § Portée ».`).toBe(true);
  });

  // ⚠️ Mutation-témoin : recopier la phrase d'exclusion de backlog.md dans
  // l'Étape 6 → rouge. C'est la même interdiction que celle que l'Étape 6
  // s'applique déjà pour « quand choisir `deep` ».
  it(`${MATURE_FILE} § Étape 6 NE recopie PAS la locution « livrable exécutable »`, () => {
    const s = etape6();
    expect(
      s.includes('livrable exécutable'),
      `${MATURE_FILE} § Étape 6 recopie la locution « livrable exécutable » — ` +
        `c'est une seconde copie du critère que D2 interdit explicitement.`
    ).toBe(false);
  });

  // D2 interdit la copie « dans `commands/mature.md` » — le FICHIER entier,
  // pas la seule section « Étape 6 » — et la Vérification 3 de la spec la
  // mesure sur le fichier entier (`grep -c "livrable exécutable"
  // commands/mature.md`, attendu 0). L'assertion ci-dessus, bornée à la
  // section, laisserait passer une copie ajoutée ailleurs dans le fichier
  // (§ Récap, Étape 5.5…) — celle-ci ferme ce trou (finding de revue SKILL-124).
  // ⚠️ Mutation-témoin : ajouter la locution « livrable exécutable » ailleurs
  // dans commands/mature.md (hors § Étape 6) → rouge ici, vert sur l'assertion
  // ci-dessus.
  it(`${MATURE_FILE} entier NE recopie PAS la locution « livrable exécutable » (Vérification 3)`, () => {
    const raw = lireOuVide(MATURE_FILE);
    expect(
      raw.includes('livrable exécutable'),
      `${MATURE_FILE} recopie la locution « livrable exécutable » quelque part ` +
        `dans le fichier — la Vérification 3 de specs/skill-124.md attend 0 ` +
        `occurrence.`
    ).toBe(false);
  });
});

describe('MAT46 (SKILL-124, § Tests 3) — le gabarit de récap porte la proposition et son MOTIF (D3)', () => {
  // Bornée au BANDEAU — le PREMIER bloc de code de la section —, pas à la
  // section entière : la prose nomme `none` par ailleurs et absorberait la
  // disparition de la ligne.
  //
  // ⚠️ RÉ-ANCRÉ par SKILL-134 (D6), et c'est un FAUX VERT qu'il ferme, pas un
  // rouge. L'ancre d'origine était `/```\n([\s\S]*?Procéder \?[\s\S]*?)\n```/`
  // — le bloc « clôturé par Procéder ? ». D3 supprime `défaut oui`, PAS
  // `Procéder ?`, qui SURVIVAIT dans le bloc de gate de la même section : ce
  // motif matchait donc encore, mais sur une fenêtre élargie traversant la fence
  // fermante du bandeau, la prose intermédiaire et l'ouverture du bloc de gate.
  // ⚠️ SKILL-236 (D4) retire ce bloc de gate : l'ancienne ancre ne matcherait
  // plus rien du tout ; la nouvelle, au premier bloc, reste la bonne.
  //
  // MESURÉ le 2026-09-15 sur le fichier livré, les deux ancres jouées côte à
  // côte sur la même section :
  //   - ancienne ancre → fenêtre de 43 lignes (bandeau + fence + prose + gate),
  //     et MAT46 VERT. C'est le faux vert : l'assertion passe pendant que sa
  //     borne déclarée (« le bloc de gabarit ») est devenue fausse ;
  //   - nouvelle ancre → fenêtre de 19 lignes = le bandeau seul, MAT46 vert lui
  //     aussi. Les deux assertions de fond sont donc inchangées, comme D6 l'exige.
  //
  // ⚠️ Mutation-témoin du ré-ancrage (specs/skill-134.md, § Tests 10) :
  // déplacer le groupe `Triplet : … | ⚠️ proposition \`none\` — § Portée
  // doc-only : …` du bandeau vers le bloc de GATE (second bloc) → ROUGE ici.
  //
  // ⛔ CONSTAT qui CORRIGE le § Tests 10 de specs/skill-134.md, rejoué et non
  // présumé : ce cas prédit que la même mutation « passait au VERT » sous
  // l'ancienne ancre. C'est FAUX sur le fichier livré — elle y est rouge AUSSI,
  // mais pour l'autre défaut que D6 nomme : dans la fenêtre élargie,
  // `blocDepuisTriplet` s'arrête sur la PREMIÈRE ligne contenant « Triplet »,
  // qui est alors la phrase de PROSE du ⛔ de D2 (« la ligne `Triplet` porte
  // déjà deux variantes marquées ⚠️ »), et lit donc de la prose hors gabarit.
  // La mutation reste le témoin exigé — elle rougit bien CE cas — mais elle ne
  // discrimine pas les deux ancres : c'est la mesure ci-dessus qui le fait.
  const gabarit = () => {
    const s = sectionOuEchec(lireOuVide(MATURE_FILE), 'Récap avant effets de bord');
    const m = s.match(/```\n([\s\S]*?)\n```/);
    expect(
      m,
      `${MATURE_FILE} § Récap avant effets de bord : aucun bloc de code clôturé ` +
        `trouvé — le bandeau a disparu.`
    ).not.toBeNull();
    return m[1];
  };

  // Borne le bloc `Triplet` par un CRITÈRE — la première ligne blanche APRÈS
  // la ligne `Triplet`, à défaut la fin du bandeau —, pas par un nombre de
  // lignes figé : le bloc réel grandit à chaque variante ajoutée (SKILL-124 en
  // est la troisième) sans qu'aucun repère structurel ne bouge (finding de
  // revue SKILL-124 — une fenêtre `+5` fige un compte qui n'a pas vocation à
  // l'être). ⚠️ Le repère de fin n'est PLUS « la ligne blanche qui sépare le
  // dernier champ de « Procéder ? » » (SKILL-134, D6) : cette question n'est
  // plus dans le bandeau, et nommer un repère absent aurait fait dériver la
  // borne au premier lecteur qui l'aurait cherché.
  function blocDepuisTriplet(lignes) {
    const iTriplet = lignes.findIndex((l) => l.includes('Triplet'));
    expect(iTriplet, `${MATURE_FILE} : le gabarit ne porte pas de ligne \`Triplet\`.`).toBeGreaterThan(-1);
    let fin = iTriplet + 1;
    while (fin < lignes.length && lignes[fin].trim() !== '') fin++;
    return lignes.slice(iTriplet, fin).join('\n');
  }

  // ⚠️ Mutation-témoin : réduire la variante à `| none` sans motif → vert ici,
  // rouge sur l'assertion suivante.
  it('une ligne du gabarit réunit `Triplet` (ou sa continuation) et `none`', () => {
    const g = gabarit();
    const lignes = g.split('\n');
    const blocTriplet = blocDepuisTriplet(lignes);
    expect(
      /`none`|\bnone\b/.test(blocTriplet),
      `${MATURE_FILE} : le bloc \`Triplet\` du gabarit ne porte aucune variante ` +
        `\`none\` — la proposition de SKILL-124 (D3) n'y est pas écrite.`
    ).toBe(true);
  });

  // ⚠️ AJOUTÉ par SKILL-150 (§ Portée 3, Étape 6) : la variante `none` de la
  // ligne `Triplet` est une DÉCISION affichée (`review none — § Portée
  // doc-only : …`), plus une proposition que la gate arbitrerait.
  // ⚠️ Mutation-témoin : rétablir `| ⚠️ proposition \`none\` — § Portée
  // doc-only : …` → rouge.
  it('le bloc `Triplet` affiche la variante `none` comme une décision, sans le mot « proposition »', () => {
    const blocTriplet = blocDepuisTriplet(gabarit().split('\n'));
    expect(
      /review none — § Portée doc-only/.test(blocTriplet),
      `${MATURE_FILE} : le bloc \`Triplet\` ne porte pas la variante ` +
        `\`review none — § Portée doc-only : …\` (trouvé : ${JSON.stringify(blocTriplet)}).`
    ).toBe(true);
    expect(
      /proposition/i.test(blocTriplet),
      `${MATURE_FILE} : le bloc \`Triplet\` parle encore de « proposition » — la ` +
        `revue \`none\` est une décision du skill (D1 de specs/skill-150.md).`
    ).toBe(false);
  });

  // ⚠️ Mutation-témoin : réduire la variante à `| none` sans motif → rouge.
  it('cette même ligne porte un motif, ancré sur `Portée`', () => {
    const g = gabarit();
    const lignes = g.split('\n');
    const blocTriplet = blocDepuisTriplet(lignes);
    const ligneTriplet = blocTriplet.split('\n')[0];
    const ligneNone = blocTriplet
      .split('\n')
      .find((l) => /\bnone\b/.test(l) && l !== ligneTriplet);
    expect(
      ligneNone,
      `${MATURE_FILE} : aucune ligne dédiée à la variante \`none\` (distincte de ` +
        `la ligne \`Triplet\` elle-même) dans le bloc — le motif n'a nulle part où ` +
        `s'écrire.`
    ).toBeDefined();
    expect(
      /Portée/.test(ligneNone ?? ''),
      `${MATURE_FILE} : la ligne de la variante \`none\` (${JSON.stringify(ligneNone)}) ` +
        `ne porte pas de motif ancré sur « Portée » — la valeur seule ne suffit pas.`
    ).toBe(true);
  });
});

describe('MAT47 (SKILL-124, § Tests 4) — les quatre régimes de l’Étape 6 sont couverts (D4)', () => {
  const etape6 = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 6 — Poser le triplet');

  // Chaque régime tient sur une ligne de la table « Régime de re-maturation »
  // (une ligne `| Statut | ... |` par régime). ⚠️ Chercher `/aucune proposition/i`
  // sur la SECTION ENTIÈRE ne co-localise pas la clause avec le régime qu'elle
  // vise : la locution apparaît deux fois (une par régime), et `triplet
  // identique`/`parked`/`wont` préexistaient au ticket — un `it()` qui teste
  // les deux motifs indépendamment sur toute la section reste vert tant qu'UNE
  // SEULE des deux clauses subsiste, y compris celle de l'autre régime
  // (finding de revue SKILL-124). On isole donc la ligne de table concernée et
  // on exige les deux motifs SUR CETTE LIGNE.
  function ligneDuRegime(motifRegime) {
    const lignes = etape6().split('\n');
    return lignes.find((l) => l.startsWith('|') && motifRegime.test(l));
  }

  // ⚠️ RÉÉCRITS par SKILL-150 (§ Portée 3 : « le tableau du régime de
  // re-maturation parle de décision, plus de proposition ») : la locution
  // cherchée passe de « aucune proposition » à « aucune décision ». Le reste
  // du verrou — co-localisation sur la ligne du régime — est inchangé.
  //
  // ⚠️ Mutation-témoin : retirer « Aucune décision … » de la ligne « triplet
  // identique » (en gardant celle de `parked`/`wont`) → rouge.
  it(`${MATURE_FILE} § Étape 6, ligne « triplet identique » : dit explicitement qu'aucune décision \`none\` n'est prise`, () => {
    const ligne = ligneDuRegime(/triplet identique/i);
    expect(
      ligne,
      `${MATURE_FILE} § Étape 6 : aucune ligne de table ne nomme le régime ` +
        `« triplet identique ».`
    ).toBeDefined();
    expect(
      /aucune décision/i.test(ligne ?? ''),
      `${MATURE_FILE} § Étape 6 : la ligne du régime « triplet identique » ` +
        `(${JSON.stringify(ligne)}) ne dit pas explicitement qu'aucune décision ` +
        `\`none\` n'est prise quand \`mature\` n'est pas appelé.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer « Aucune décision … » de la ligne
  // `parked`/`wont` (en gardant celle de « triplet identique ») → rouge.
  it(`${MATURE_FILE} § Étape 6, ligne \`parked\`/\`wont\` : dit explicitement qu'aucune décision \`none\` n'est prise`, () => {
    const ligne = ligneDuRegime(/parked/i);
    expect(
      ligne,
      `${MATURE_FILE} § Étape 6 : aucune ligne de table ne nomme le régime ` +
        `\`parked\`/\`wont\`.`
    ).toBeDefined();
    expect(
      /aucune décision/i.test(ligne ?? '') && /wont/i.test(ligne ?? ''),
      `${MATURE_FILE} § Étape 6 : la ligne du régime \`parked\`/\`wont\` ` +
        `(${JSON.stringify(ligne)}) ne dit pas explicitement qu'aucune décision ` +
        `\`none\` n'est prise sur ces statuts.`
    ).toBe(true);
  });
});

// Famille MAT48 — SKILL-130 (specs/skill-130.md, § Tests, cas 1 à 3).
//
// SKILL-124 a livré la condition 2 du critère doc-only avec un prédicat faux
// (« lu par un agent … au cours d'un cycle ») qui excluait `specs/**` alors
// même que la condition 1 venait de l'inclure : aucun ticket touchant une
// spec n'était jamais doc-only. SKILL-130 corrige le prédicat pour qu'il
// porte sur le RÔLE (mode d'emploi vs contrat), pas sur la lecture.

const SKILL124_FILE = 'specs/skill-124.md';

// Partagée entre MAT48 (§ Tests 1) et MAT48 (§ Tests 2) : les deux bornent la
// même puce « Quand choisir `none` », une seule extraction évite deux
// littéraux d'ancrage à tenir d'accord.
const puce = () =>
  extractBulletContaining(
    sectionOuEchec(lireOuVide(BACKLOG_FILE), 'Étape 1', BACKLOG_FILE),
    'Quand choisir `none`'
  );

describe('MAT48 (SKILL-130, § Tests 1) — la condition 2 porte sur le RÔLE (D1)', () => {
  // ⚠️ Mutation-témoin : retirer la formulation de rôle en laissant le reste
  // → rouge sur cette assertion, la seconde restant verte.
  it(`${BACKLOG_FILE}, puce « Quand choisir \`none\` » : la condition 2 porte « comme mode d'emploi » ou « prescrit une conduite »`, () => {
    const p = puce();
    expect(p, `${BACKLOG_FILE} : aucune puce « Quand choisir \`none\` » à borner.`).not.toBeNull();
    expect(
      /comme mode d'emploi/.test(p) || /prescrit une conduite/.test(p),
      `${BACKLOG_FILE}, puce « Quand choisir \`none\` » : ne porte ni « comme mode ` +
        `d'emploi » ni « prescrit une conduite » — la condition 2 ne porte pas sur ` +
        `le RÔLE du fichier (SKILL-130, D1).`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : réintroduire « au cours d'un cycle » dans la puce →
  // rouge sur cette seule assertion.
  it(`${BACKLOG_FILE}, puce « Quand choisir \`none\` » : NE porte PLUS « au cours d'un cycle »`, () => {
    const p = puce();
    expect(p, `${BACKLOG_FILE} : aucune puce « Quand choisir \`none\` » à borner.`).not.toBeNull();
    expect(
      p.includes("au cours d'un cycle"),
      `${BACKLOG_FILE}, puce « Quand choisir \`none\` » : porte encore « au cours ` +
        `d'un cycle » — c'est le quantificateur indéfini qui a produit l'E1 de ` +
        `SKILL-124 (exclusion de \`specs/**\`), il doit disparaître (SKILL-130, D1).`
    ).toBe(false);
  });
});

describe("MAT48 (SKILL-130, § Tests 2) — specs/ est nommé du côté documentation (D2)", () => {
  // ⚠️ Mutation-témoin : corriger la condition 2 SANS ajouter la phrase sur les
  // specs → rouge sur ce seul `it()`, les deux de MAT48 (§ Tests 1) restant
  // verts — c'est exactement le demi-correctif qu'on veut voir refusé.
  it(`${BACKLOG_FILE}, puce « Quand choisir \`none\` » : porte « contrat » (specs/** nommé côté documentation)`, () => {
    const p = puce();
    expect(p, `${BACKLOG_FILE} : aucune puce « Quand choisir \`none\` » à borner.`).not.toBeNull();
    expect(
      p.includes('contrat'),
      `${BACKLOG_FILE}, puce « Quand choisir \`none\` » : ne porte pas « contrat » ` +
        `— le bord entrant (\`specs/**\` reste de la documentation) n'est pas nommé ` +
        `(SKILL-130, D2).`
    ).toBe(true);
  });
});

describe(`MAT48 (SKILL-130, § Tests 3) — le bandeau de supersession est posé sur ${SKILL124_FILE}`, () => {
  // ⚠️ Mutation-témoin : retirer le bandeau → rouge.
  it(`${SKILL124_FILE} porte le bandeau « Supersédé par SKILL-130 », forme blockquote`, () => {
    const raw = lireOuVide(SKILL124_FILE);
    const lignesBandeau = raw
      .split('\n')
      .filter((l) => l.includes(texteBandeau('SKILL-130')));
    expect(
      lignesBandeau.length,
      `${SKILL124_FILE} : aucun bandeau « Supersédé par SKILL-130 » trouvé.`
    ).toBeGreaterThan(0);
    for (const ligne of lignesBandeau) {
      expect(
        estBandeauDe(ligne.trim(), 'SKILL-130'),
        `${SKILL124_FILE} : la ligne ${JSON.stringify(ligne)} n'est pas de la forme ` +
          `blockquote attendue « > ⚠️ **Supersédé par SKILL-130** ».`
      ).toBe(true);
    }
  });

  // ⚠️ Mutation-témoin : déplacer le bandeau en tête de fichier → rouge.
  it(`${SKILL124_FILE} : le bandeau est ATTACHÉ au titre « Le critère lui-même … »`, () => {
    const lignes = lireOuVide(SKILL124_FILE).split('\n');
    const iBandeau = lignes.findIndex((l) => l.includes(texteBandeau('SKILL-130')));
    expect(iBandeau, `${SKILL124_FILE} : bandeau introuvable.`).toBeGreaterThan(-1);
    let j = iBandeau - 1;
    while (j >= 0 && lignes[j].trim() === '') j--;
    expect(
      lignes[j],
      `${SKILL124_FILE} : la ligne qui précède le bandeau (lignes vides ignorées) ` +
        `n'est pas le titre « ### Le critère lui-même … » qu'il est censé superséder.`
    ).toMatch(/^### Le critère lui-même/);
  });
});

// ---------------------------------------------------------------------------
// SKILL-133 — le régime de fermeture d'une escalade traitée SUR PLACE
// (`--on-site`, livré par BLG-13) : § Étape 4 gagne le pendant de sa dernière
// ligne, pas un régime `(f)` ; la clause du porteur cite la sortie ; le
// § Substitutions borne `<TICKET_TRAITANT>` au régime nominal ; le § Récap
// porte les deux variantes de sa ligne `Escalades`.
// ---------------------------------------------------------------------------

describe('MAT49 (SKILL-133, D1) — le pendant de la ligne « produit du travail » existe, hors tableau', () => {
  const gate = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 4 — Gate de fermeture');

  // ⚠️ Mutation-témoin : retirer la ligne qui nomme `--on-site` et l'absence de
  // ticket traitant → rouge. Ancrée sur la phrase du PENDANT elle-même (pas sur
  // `--on-site` / « sur place » seuls, qui réapparaissent ailleurs dans la
  // section — l'intro de la seconde commande de MAT50) : sinon la mutation ne
  // rougit pas, faute de discrimination.
  it('§ Étape 4 nomme `--on-site` et le lie à l’absence de ticket traitant', () => {
    const s = gate().replace(/\n/g, ' ');
    expect(
      /n'ouvre \*{0,2}aucun\*{0,2} ticket traitant/.test(s),
      `${MATURE_FILE} § Étape 4 : le pendant de la ligne « produit du travail » ` +
        `n'affirme pas que le régime sur place n'ouvre AUCUN ticket traitant ` +
        `(SKILL-133, D1).`
    ).toBe(true);
    expect(
      /--on-site.{0,40}remplace.{0,10}--by/.test(s),
      `${MATURE_FILE} § Étape 4 : rien ne dit que \`--on-site\` REMPLACE \`--by\` ` +
        `pour le régime traité sur place (SKILL-133, D1).`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : déplacer le pendant dans le tableau sous la forme
  // `| (f) | … |` → rouge.
  it('le pendant n’est PAS un régime `(f)` du tableau', () => {
    const lignes = gate().split('\n');
    const ligneF = lignes.find((l) => /^\|\s*\(f\)/.test(l.trim()));
    expect(
      ligneF,
      `${MATURE_FILE} § Étape 4 : une ligne \`| (f) | … |\` est apparue dans le ` +
        `tableau des régimes. Le tableau se lit comme un choix EXCLUSIF entre ses ` +
        `lignes — un \`(f)\` ferait croire qu'il dispense du diagnostic de méthode ` +
        `(a), ce qui n'est pas le cas : le pendant vit hors du tableau, avec la ` +
        `ligne « produit du travail » (SKILL-133, D1).`
    ).toBeUndefined();
  });

  // ⚠️ Mutation-témoin : déplacer le pendant DANS une ligne de tableau sans
  // libellé `(f)` (ex. une ligne `| tout régime traité **sur place** | … |`
  // ajoutée au tableau des régimes) → rouge. Complète l'assertion précédente,
  // qui ne garde que l'orthographe `(f)` : celle-ci garde le fait que le
  // pendant est un PARAGRAPHE, pas une ligne de tableau, quel que soit son
  // libellé (gate de revue, finding 6).
  it('le pendant vit hors du tableau — ce n’est pas une ligne `| … |`', () => {
    const lignes = gate().split('\n');
    const iPendant = lignes.findIndex((l) => l.includes('Son pendant'));
    expect(
      iPendant,
      `${MATURE_FILE} § Étape 4 : la phrase « Son pendant » est introuvable.`
    ).toBeGreaterThan(-1);
    expect(
      lignes[iPendant].trim().startsWith('|'),
      `${MATURE_FILE} § Étape 4 : la ligne « Son pendant » commence par \`|\` — ` +
        `le pendant a migré DANS une ligne du tableau, ce que D1 refuse même sans ` +
        `le libellé \`(f)\` : un régime tabulaire, quel que soit son nom, se lit ` +
        `comme exclusif des autres lignes (SKILL-133, D1).`
    ).toBe(false);
  });

  // ⚠️ Mutation-témoin : retirer la clause « ne dispense d'aucune autre
  // exigence … ticket SKILL-NN de (d) » ou la contrainte d'ordre « avant le
  // `close` » du pendant → rouge (gate de revue, findings 1 et 3).
  it('le pendant ne dispense ni du diagnostic (a)/(b)/(c) ni du ticket `SKILL-NN` de (d), et pose l’ordre « avant le `close` »', () => {
    const s = gate();
    const debut = s.indexOf('Son pendant');
    expect(debut, `${MATURE_FILE} § Étape 4 : « Son pendant » introuvable.`)
      .toBeGreaterThan(-1);
    const finParagraphe = s.indexOf('\n\n', debut);
    const paragraphe = (
      finParagraphe === -1 ? s.slice(debut) : s.slice(debut, finParagraphe)
    ).replace(/\n/g, ' ');
    expect(
      /ticket `SKILL-NN` de \(d\)/.test(paragraphe),
      `${MATURE_FILE} § Étape 4 : le pendant ne dit plus explicitement qu'il ne ` +
        `dispense pas du ticket \`SKILL-NN\` de (d) — un diagnostic \`aucun\` sur ` +
        `une escalade traitée sur place resterait sans garde-fou écrit ` +
        `(SKILL-133, D1 — gate de revue, finding 1).`
    ).toBe(true);
    expect(
      /avant\*{0,2} le `close`/.test(paragraphe),
      `${MATURE_FILE} § Étape 4 : le pendant ne pose plus la contrainte d'ordre ` +
        `« avant le \`close\` » sur le travail fait sur place — ses deux frères ` +
        `du tableau ((d), ticket traitant) la portent, le pendant devrait la ` +
        `garder (SKILL-133, D1 — gate de revue, finding 3).`
    ).toBe(true);
  });
});

describe('MAT50 (SKILL-133, D2) — deux formes de la commande, la NOMINALE en premier', () => {
  const gate = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 4 — Gate de fermeture');

  // ⚠️ Scanne la SECTION ENTIÈRE (prose + blocs bash), pas seulement les blocs
  // bash : c'est l'extraction que fait déjà mature-skill-coherence.test.js:703
  // (MAT16, « la commande `escalations close` distingue le ticket PORTEUR du
  // ticket TRAITANT ») pour trouver SA première ligne. Une extraction bornée
  // aux seuls blocs bash divergerait de MAT16 dès qu'une ligne `escalations
  // close` apparaît dans la PROSE avant les blocs — gate de revue, finding 8.
  function commandesClose() {
    return gate()
      .split('\n')
      .filter((l) => /backlog\.mjs"?\s+escalations close/.test(l));
  }

  // ⚠️ Mutation-témoin : intervertir les deux blocs → rouge. Non-régression
  // explicite de la contrainte que mature-skill-coherence.test.js:703 (MAT16)
  // impose déjà implicitement à la PREMIÈRE ligne — sans cette assertion-ci, un
  // futur ticket qui intervertit les blocs le découvrirait par l'échec d'un
  // AUTRE test, dont le message parle d'autre chose.
  it('la PREMIÈRE commande `escalations close` du § Étape 4 porte `--by`, la SECONDE porte `--on-site`', () => {
    const cmds = commandesClose();
    expect(
      cmds.length,
      `${MATURE_FILE} § Étape 4 : ${cmds.length} commande(s) \`escalations close\` ` +
        `trouvée(s), deux attendues — la forme nominale (\`--by\`) et la forme sur ` +
        `place (\`--on-site\`) (SKILL-133, D2).`
    ).toBe(2);
    expect(
      cmds[0],
      `${MATURE_FILE} § Étape 4 : la PREMIÈRE commande \`escalations close\` ne ` +
        `porte pas \`--by\` — l'ordre nominal-puis-sur-place est une contrainte ` +
        `mécanique (mature-skill-coherence.test.js:703 prend la première ligne) ` +
        `(SKILL-133, D2).`
    ).toMatch(/--by/);
    expect(
      cmds[0],
      `${MATURE_FILE} § Étape 4 : la première commande porte déjà \`--on-site\` ` +
        `— ce n'est pas la forme nominale (SKILL-133, D2).`
    ).not.toMatch(/--on-site/);
    expect(
      cmds[1],
      `${MATURE_FILE} § Étape 4 : la SECONDE commande \`escalations close\` ne ` +
        `porte pas \`--on-site\` (SKILL-133, D2).`
    ).toMatch(/--on-site/);
    expect(
      cmds[1],
      `${MATURE_FILE} § Étape 4 : la seconde commande porte encore \`--by\` — ` +
        `\`--on-site\` et \`--by\` s'excluent (SKILL-133, D2).`
    ).not.toMatch(/--by/);
  });
});

describe('MAT51 (SKILL-133, D3) — la clause du porteur nomme la sortie `--on-site`', () => {
  const gate = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 4 — Gate de fermeture');

  // ⚠️ Mutation-témoin : retirer la phrase de sortie en gardant l'interdit →
  // rouge.
  it('le paragraphe « Le positionnel et `--by` ne sont pas la même valeur » cite `--on-site`', () => {
    const s = gate();
    const debut = s.indexOf('Le positionnel et');
    expect(
      debut,
      `${MATURE_FILE} § Étape 4 : la clause du porteur (« Le positionnel et ` +
        `\`--by\` ne sont pas la même valeur ») est introuvable.`
    ).toBeGreaterThan(-1);
    const finParagraphe = s.indexOf('\n\n', debut);
    const paragraphe = s.slice(debut, finParagraphe === -1 ? undefined : finParagraphe);
    expect(
      /--on-site/.test(paragraphe),
      `${MATURE_FILE} § Étape 4 : la clause du porteur n'indique pas où va le ` +
        `lecteur qui n'a PAS de ticket traitant. Sans cette phrase, l'interdit ` +
        `désigne une issue inexistante et le lecteur retombe sur le porteur — ` +
        `exactement ce qu'il interdit (SKILL-133, D3).`
    ).toBe(true);
  });
});

describe('MAT52 (SKILL-133, D4) — `<TICKET_TRAITANT>` est borné au régime nominal', () => {
  // ⚠️ Bornée au paragraphe `**Substitutions**` → `## Pré-requis` (même borne
  // que le test D3 voisin, « § Substitutions (et LUI SEUL) déclare
  // `<DEPOT_OUVERTURE>` », posé après un finding de revue pour le MÊME motif) :
  // `<TICKET_TRAITANT>` est aussi UTILISÉ ailleurs dans le fichier (§ Étape 4,
  // § Récap), où « nominal » et « on-site »/« sur place » peuvent cohabiter
  // sans borner la déclaration — un `indexOf` fichier-entier serait vert sans
  // qu'aucune des deux occurrences n'ait rien de bornant (gate de revue,
  // finding 7).
  function substitutions() {
    const lignes = lireOuVide(MATURE_FILE).split('\n');
    const debut = lignes.findIndex((l) => l.startsWith('**Substitutions**'));
    const fin = lignes.findIndex((l) => l.startsWith('## Pré-requis'));
    expect(
      debut,
      `${MATURE_FILE} : le paragraphe \`**Substitutions**\` est introuvable.`
    ).toBeGreaterThan(-1);
    expect(
      fin,
      `${MATURE_FILE} : la borne de fin \`## Pré-requis\` est introuvable.`
    ).toBeGreaterThan(debut);
    return lignes.slice(debut, fin).join('\n');
  }

  // ⚠️ Mutation-témoin : retirer la borne → rouge.
  it('§ Substitutions dit que `<TICKET_TRAITANT>` n’a de valeur que dans le régime nominal (`--by`)', () => {
    const raw = substitutions();
    const debut = raw.indexOf('`<TICKET_TRAITANT>`');
    expect(
      debut,
      `${MATURE_FILE} § Substitutions : \`<TICKET_TRAITANT>\` n'y est pas déclaré.`
    ).toBeGreaterThan(-1);
    const fenetre = raw.slice(debut, debut + 400);
    expect(
      /nominal/.test(fenetre) && /on-site/.test(fenetre),
      `${MATURE_FILE} § Substitutions : la déclaration de \`<TICKET_TRAITANT>\` ` +
        `ne borne pas sa valeur au régime NOMINAL (par opposition à \`--on-site\`) ` +
        `— le trou est déclaré sans condition alors qu'il n'a de valeur que dans ` +
        `un des deux régimes (SKILL-133, D4).`
    ).toBe(true);
  });
});

describe('MAT53 (SKILL-133, D4) — la ligne `Escalades` du § Récap porte ses DEUX variantes', () => {
  const recap = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Récap avant effets de bord');

  // ⚠️ Mutation-témoin : retirer la seconde variante → rouge.
  it('§ Récap porte « traitée par : » ET « traitée sur place »', () => {
    const s = recap();
    expect(
      s,
      `${MATURE_FILE} § Récap : la ligne \`Escalades\` a perdu sa variante ` +
        `« traitée par : <TICKET_TRAITANT> » (régime nominal).`
    ).toContain('traitée par :');
    expect(
      s,
      `${MATURE_FILE} § Récap : la ligne \`Escalades\` ne porte pas « traitée ` +
        `sur place » — le régime \`--on-site\` n'a aucune trace dans le gabarit ` +
        `de récap (SKILL-133, D4).`
    ).toContain('traitée sur place');
  });

  // ⚠️ Mutation-témoin : retirer `<LOCUS_AMENDEMENT>` de la ligne `Escalades`
  // en gardant « traitée sur place » → rouge. Sans lui, la variante « traitée
  // sur place » n'a aucun artefact nommé à confronter — contrairement à
  // « traitée par : <TICKET_TRAITANT> », un id vérifiable — et l'opérateur qui
  // lit le BANDEAU du § Récap ne peut pas distinguer un bandeau réellement posé
  // d'un bandeau seulement annoncé (gate de revue, finding 4).
  // ⚠️ Ce commentaire qualifiait le § Récap de « barrière à défaut « oui » » :
  // ce régime-là est SUPPRIMÉ par SKILL-134 (D3 — le bandeau ne pose aucune
  // question, donc ne porte aucun défaut ; la gate n'en a pas davantage), et le
  // décrire encore ici enseignerait l'état d'AVANT le commit qui le contient.
  // MAT53 elle-même reste vraie sans retouche : seule sa motivation était périmée.
  it('la variante « traitée sur place » nomme un artefact — `<LOCUS_AMENDEMENT>`', () => {
    const s = recap();
    expect(
      /traitée sur place\s*:\s*<LOCUS_AMENDEMENT>/.test(s),
      `${MATURE_FILE} § Récap : « traitée sur place » ne porte pas ` +
        `\`<LOCUS_AMENDEMENT>\` — aucun locus constatable pour l'opérateur ` +
        `(SKILL-133, D4 — gate de revue, finding 4).`
    ).toBe(true);
    const raw = lireOuVide(MATURE_FILE);
    const lignes = raw.split('\n');
    const debutSub = lignes.findIndex((l) => l.startsWith('**Substitutions**'));
    const finSub = lignes.findIndex((l) => l.startsWith('## Pré-requis'));
    const substitutions = lignes.slice(debutSub, finSub).join('\n');
    expect(
      substitutions,
      `${MATURE_FILE} § Substitutions ne déclare pas \`<LOCUS_AMENDEMENT>\` — le ` +
        `placeholder est UTILISÉ au § Récap sans y être déclaré (SKILL-133, D4).`
    ).toContain('<LOCUS_AMENDEMENT>');
  });
});

describe('MAT54 (SKILL-133) — le régime (d) reste intact (non-régression)', () => {
  const gate = () => sectionOuEchec(lireOuVide(MATURE_FILE), 'Étape 4 — Gate de fermeture');

  // ⚠️ Mutation-témoin : injecter `--on-site` dans la ligne (d) du tableau →
  // rouge.
  it('la ligne (d) du tableau ne mentionne ni `--on-site` ni l’absence de traitant', () => {
    const lignes = gate().split('\n');
    const ligneD = lignes.find((l) => /^\|\s*\(d\)/.test(l.trim()));
    expect(ligneD, `${MATURE_FILE} § Étape 4 : la ligne (d) du tableau a disparu.`)
      .toBeDefined();
    expect(
      /--on-site/.test(ligneD),
      `${MATURE_FILE} § Étape 4 : la ligne (d) mentionne \`--on-site\` — (d) ` +
        `répond à un diagnostic \`aucun\`, pas à l'absence de ticket traitant. ` +
        `Les deux régimes sont distincts et peuvent coexister dans la même passe ` +
        `(SKILL-133, hors-scope).`
    ).toBe(false);
  });
});

describe('MAT55 (SKILL-133, ancre de vie) — le bundle accepte bien `--on-site`', () => {
  // ⚠️ Mutation-témoin : chercher un drapeau inexistant (ex. `--nulle-part`) →
  // rouge.
  it(`${BUNDLE_FILE} porte bien \`--on-site\` (ancre de vie, sur le modèle de MAT16/MAT17)`, () => {
    expect(
      bundle(),
      `${BUNDLE_FILE} ne porte plus \`on-site\` — l'ancre de MAT55 est morte : ` +
        `re-constate ce que le verbe \`escalations close\` accepte réellement ` +
        `avant de relâcher ce test (SKILL-133).`
    ).toContain('on-site');
  });
});

// ---------------------------------------------------------------------------
// Familles MAT56 à MAT61 — SKILL-140 (specs/skill-140.md, § Tests, cas 1 à 24).
//
// Deux gardes contre les cascades d'escalade, armées sur la PROFONDEUR :
//   - § Étape 1 gagne une SONDE (D1) qui calcule l'origine (ordinaire ou
//     traitant) et la profondeur de chaque id du lot, depuis le marqueur ancré
//     que `escalations close` grave. ⚠️ SKILL-178 (D6) : la sonde est le SCRIPT
//     livré `tools/sdd/sonde-porteurs.mjs` ; MAT56 à MAT58 ne gardent plus que
//     le CONTRAT du skill (l'appel, les deux issues, l'échec qui stoppe le lot,
//     les chemins de chaque saut, les angles morts) — la mécanique est gardée par
//     `sonde-porteurs-coherence.test.js` ;
//   - § Étape 5.5 gagne un PLANCHER de dosage (D2) et une ligne porteuse
//     conditionnelle dans son template (D3) ;
//   - § Étape 5 gagne le régime `## Inventaire` (D4) ;
//   - § Récap gagne la ligne `Profondeur` du bandeau — elle vit chez
//     `recap-bandeau-gate-coherence.test.js`, son fichier de sujet.
//     ⚠️ SKILL-140 y ajoutait AUSSI un signal de gate et sa puce ; SKILL-142 les
//     a démotés, et il n'y a donc plus rien à chercher de ce côté-là : leur
//     absence est intentionnelle, jamais une perte de couverture. La conduite
//     qu'ils annonçaient — le régime `## Inventaire` — reste gardée ici, par
//     MAT60, et là-bas au titre de la démotion.
//
// ⛔ La dérive du FORMAT du marqueur n'est pas gardée ici : elle l'est par
// exécution du bundle sur fixture, dans `marqueur-fermeture-coherence.test.js`
// (D6). Un test textuel se tromperait de littéral — le bundle porte un lecteur
// ET un écrivain, et l'écrivain est échappé par le bundler.
// ---------------------------------------------------------------------------

const ETAPE_1 = 'Étape 1 — Constituer le lot';
const RECAP = 'Récap avant effets de bord';

// Le fichier de test LUI-MÊME, lu comme DONNÉE par le cas 23 : l'amendement de
// MAT25 porte sur son titre et son commentaire, pas sur ses assertions.
const SOI_MATURE = '__tests__/mature-skill-coherence.test.js';

// ⛔ Aplatissement par `platir` (registre partagé), jamais un `.replace` inline :
// ces trois-là sont NEUFS (SKILL-140), donc le seuil de l'en-tête s'y applique.
const etape1 = () => sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_1);
const etape1Plat = () => platir(etape1());
// (SKILL-173 : `etape5Plat` a disparu — le corps de `## Inventaire` qu'elle aplatissait
// vit dans steps/mature-inventaire.md, cf. `inventairePlat` ci-dessous.)
const etape55Plat = () => platir(sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5));
// SKILL-173 : le corps déplacé de l'Étape 5 et de l'Étape 5.5, aplati — il vit dans
// les fichiers d'étape, plus dans le tronc.
const inventairePlat = () => platir(stepOuEchec(STEP_INVENTAIRE_FILE));
const challengePlat = () => platir(stepOuEchec(STEP_CHALLENGE_FILE));

// Le BLOC de la sonde — celui des blocs ```bash de § Étape 1 qui appelle le
// script livré `sonde-porteurs.mjs` (SKILL-178). ⛔ Ne PAS prendre « le dernier
// bloc » ni un index figé : § Étape 1 en porte déjà deux (preflight resolve,
// `list`), et un troisième intercalé déplacerait la cible sans faire rougir
// quoi que ce soit.
function blocSonde() {
  const blocs = blocsBash(etape1()).filter((b) => /sonde-porteurs\.mjs/.test(b));
  expect(
    blocs.length,
    `${MATURE_FILE} § ${ETAPE_1} : ${blocs.length} bloc(s) \`\`\`bash appellent ` +
      `\`sonde-porteurs.mjs\`, UN seul attendu — à zéro, la sonde de D1 n'est ` +
      `plus appelée et les deux gardes de SKILL-140 n'ont aucune donnée d'entrée ; ` +
      `à deux ou plus, rien ne dit lequel est la sonde.`
  ).toBe(1);
  return blocs[0];
}

describe('MAT56 (SKILL-140, § Tests 1 à 3 ; réécrit SKILL-178, D6) — § Étape 1 appelle le script livré, plus de sonde recomposée', () => {
  // ⚠️ Mutation-témoin : remplacer l'appel du script par un `node -e` qui
  // recompose le motif → rouge (un `new RegExp` apparaît, ou un `node -e` sans
  // `homedir()`).
  it(`§ ${ETAPE_1} : un SEUL bloc appelle \`sonde-porteurs.mjs\`, par un chemin résolu par \`homedir()\``, () => {
    const bloc = blocSonde();
    expect(
      /require\('os'\)\.homedir\(\)/.test(bloc) &&
        /'\.claude'\s*,\s*'tools'\s*,\s*'sdd'\s*,\s*'sonde-porteurs\.mjs'/.test(bloc),
      `${MATURE_FILE} § ${ETAPE_1} : le bloc de la sonde ne résout pas le chemin ` +
        `du script par \`homedir()\` (\`.claude/tools/sdd/sonde-porteurs.mjs\`). ` +
        `Un chemin relatif donnerait MODULE_NOT_FOUND contre un dépôt cible ` +
        `arbitraire.`
    ).toBe(true);
    expect(
      /node "\$SONDE" --root "<RACINE_CIBLE>" --ticket "<TICKET-ID>"/.test(bloc),
      `${MATURE_FILE} § ${ETAPE_1} : le bloc de la sonde n'appelle pas le ` +
        `script avec \`--root "<RACINE_CIBLE>" --ticket "<TICKET-ID>"\`.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : remettre le bloc `node -e` de l'ancienne sonde → rouge.
  it(`§ ${ETAPE_1} : plus aucun \`node -e\` de sonde, ni \`new RegExp\`, ni \`grep\``, () => {
    // `corps()` : le TITRE de la section est retiré avant toute locution
    // assertée (SKILL-145) — un titre n'a pas à satisfaire une assertion de prose.
    const section = corps(etape1());
    expect(
      /new RegExp/.test(section),
      `${MATURE_FILE} § ${ETAPE_1} : \`new RegExp\` est revenu dans la section — ` +
        `la sonde recomposée par l'agent, dont SKILL-178 a livré le remplaçant, ` +
        `perd ses antislashs à travers le shell.`
    ).toBe(false);
    const blocs = blocsBash(section);
    expect(
      blocs.filter((b) => /Trait[ée]e par|const re\b/.test(b)),
      `${MATURE_FILE} § ${ETAPE_1} : un bloc \`\`\`bash porte de nouveau le motif ` +
        `du marqueur — il vit dans le script, pas dans le skill.`
    ).toEqual([]);
    // Tout `node -e` de la section est une RÉSOLUTION DE CHEMIN par `homedir()`.
    const intrus = blocs
      .flatMap((b) => b.split('\n'))
      .filter((l) => /node -e/.test(l) && !/homedir\(\)/.test(l));
    expect(
      intrus,
      `${MATURE_FILE} § ${ETAPE_1} : un \`node -e\` autre qu'une résolution de ` +
        `chemin par \`homedir()\` — c'est une sonde recomposée.`
    ).toEqual([]);
    const avecGrep = blocs.filter((b) => /(^|[\s|(])grep\b/m.test(b));
    expect(
      avecGrep,
      `${MATURE_FILE} § ${ETAPE_1} : un bloc \`\`\`bash appelle \`grep\` — le ` +
        `shell par défaut est PowerShell, où il n'existe pas.`
    ).toEqual([]);
  });
});

describe('MAT57 (SKILL-140, § Tests 4 à 6 ; réécrit SKILL-178, D6) — les DEUX issues, et l’échec', () => {
  // Une assertion PAR ISSUE : une assertion unique en laisserait disparaître
  // une sans rougir.
  // ⚠️ Mutation-témoin : retirer l'une des deux issues → rouge.
  for (const [motif, quoi] of [
    [/`saut1` est \*{0,2}vide\*{0,2} → origine \*{0,2}ordinaire\*{0,2}/i, 'vide → ordinaire'],
    [/`saut1` n['’]est \*{0,2}pas\*{0,2} vide → origine \*{0,2}traitant\*{0,2}/i, 'non vide → traitant'],
  ]) {
    it(`§ ${ETAPE_1} : l'issue « ${quoi} » est écrite`, () => {
      expect(
        motif.test(etape1Plat()),
        `${MATURE_FILE} § ${ETAPE_1} : l'issue « ${quoi} » a disparu. Le retrait ` +
          `préalable ne laisse que DEUX issues ; en perdre une rend l'origine ` +
          `indéterminée pour la moitié des tickets.`
      ).toBe(true);
    });
  }

  // ⚠️ Mutation-témoin : remplacer le stop par un repli « origine ordinaire »
  // → rouge sur les deux assertions.
  it(`§ ${ETAPE_1} : un ÉCHEC de sonde n'est pas une origine ordinaire, et stoppe le lot`, () => {
    const plat = etape1Plat();
    expect(
      /échec de sonde n['’]est pas une origine ordinaire/i.test(plat),
      `${MATURE_FILE} § ${ETAPE_1} : rien ne distingue un échec de sonde d'une ` +
        `origine ordinaire. Sans cette clause, un dépôt sans \`specs/\` éteint ` +
        `les deux gardes EN SILENCE.`
    ).toBe(true);
    expect(
      /stopper le lot/i.test(plat),
      `${MATURE_FILE} § ${ETAPE_1} : l'échec de sonde ne fait pas stopper le lot.`
    ).toBe(true);
  });
});

describe('MAT58 (SKILL-140, § Tests 7 à 10 ; réécrit SKILL-178, D6) — les chemins de chaque saut et les angles morts', () => {
  // ⛔ Retirés par SKILL-178 (D6) : la borne à deux sauts, la lecture de l'`id:`
  // du porteur dans le frontmatter (jamais dans le nom de fichier) et le
  // MAXIMUM sur les branches ne sont plus prescrits par le skill. Ils vivent
  // dans `tools/sdd/sonde-porteurs.mjs` et sont gardés par SP3, SP8 et SP9 de
  // `sonde-porteurs-coherence.test.js`.

  // La marche ne rend pas qu'un SCALAIRE : les porteurs du saut 2 ne sont
  // capturés par aucun autre résultat — `<CHEMINS_SPECS_PORTEUSES>` ne réunit
  // que les porteurs DIRECTS (saut 1, § Substitutions). Sans cette clause, la
  // ligne `Profondeur` du bandeau annonce `2+` en n'affichant qu'un maillon,
  // et l'utilisateur répond « oui » à un fait qu'il ne peut pas recouper.
  //
  // ⚠️ Mutation-témoin : supprimer la clause de conservation → rouge.
  it(`§ ${ETAPE_1} : la marche CONSERVE les chemins de chaque saut, pas le seul scalaire`, () => {
    const plat = etape1Plat();
    expect(
      /conserve les chemins de \*{0,2}chaque saut\*{0,2}/i.test(plat),
      `${MATURE_FILE} § ${ETAPE_1} : rien ne prescrit de conserver les chemins ` +
        `trouvés à CHAQUE saut. Seul \`<PROFONDEUR>\` survivrait à la marche, et ` +
        `la ligne \`Profondeur\` du bandeau ne pourrait montrer que le saut 1 — ` +
        `soit exactement le maillon qui ne fait PAS passer de 1 à 2+.`
    ).toBe(true);
    expect(
      /porteurs \*{0,2}directs\*{0,2}/i.test(plat),
      `${MATURE_FILE} § ${ETAPE_1} : la clause ne distingue pas les chemins de ` +
        `la marche de \`<CHEMINS_SPECS_PORTEUSES>\`, qui ne réunit que les ` +
        `porteurs DIRECTS. Confondus, les porteurs du saut 2 partiraient au ` +
        `challenger, que D3 borne aux porteurs du lot.`
    ).toBe(true);
  });

  // Une assertion PAR ANGLE MORT — celui du cross-repo AVEC son chiffre.
  // ⚠️ Mutation-témoin : supprimer l'angle mort du régime (d) → rouge.
  it(`§ ${ETAPE_1} : l'angle mort du porteur CROSS-REPO est écrit, avec son chiffre`, () => {
    const plat = etape1Plat();
    expect(
      /cross-repo/i.test(plat),
      `${MATURE_FILE} § ${ETAPE_1} : l'angle mort du porteur cross-repo n'est ` +
        `pas écrit — la sonde est bornée à \`specs/\` du dépôt cible.`
    ).toBe(true);
    expect(
      /2 des 73/.test(plat),
      `${MATURE_FILE} § ${ETAPE_1} : l'angle mort cross-repo n'est pas CHIFFRÉ. ` +
        `Une limite écrite sans sa mesure se relit comme théorique, puis se ` +
        `supprime ; celle-ci est mesurée (2 marqueurs sur 73, whereismycard).`
    ).toBe(true);
    // ⚠️ L'extrémité du lien, pas seulement son existence : c'est le PORTEUR
    // qui vit hors du dépôt de maturation. Dire l'inverse (« un traitant qui
    // vit dans un autre dépôt que celui où le ticket est maturé ») décrit une
    // situation impossible — le ticket du lot EST le traitant —, et le lecteur
    // conclut que l'angle mort ne le vise pas.
    expect(
      /c['’]est le \*{0,2}porteur\*{0,2} qui vit hors du dépôt de maturation/i.test(plat),
      `${MATURE_FILE} § ${ETAPE_1} : l'angle mort cross-repo ne nomme pas la ` +
        `bonne extrémité du lien. C'est le PORTEUR qui vit dans un autre dépôt ` +
        `que celui où le ticket du lot est maturé ; l'inverse est impossible, et ` +
        `un lecteur qui mature depuis \`$HOME/.claude\` en conclut que la limite ` +
        `ne le concerne pas.`
    ).toBe(true);
    expect(
      /rend « ?ordinaire/i.test(plat),
      `${MATURE_FILE} § ${ETAPE_1} : l'angle mort cross-repo ne dit pas ce que ` +
        `la sonde RÉPOND dans ce cas (« ordinaire »). Sans le mécanisme, la ` +
        `limite se relit comme un oubli et se re-litige.`
    ).toBe(true);
  });

  it(`§ ${ETAPE_1} : l'angle mort du ticket du régime (d) est écrit`, () => {
    const plat = etape1Plat();
    expect(
      /régime \(d\)/i.test(plat),
      `${MATURE_FILE} § ${ETAPE_1} : le second angle mort — le ticket du régime ` +
        `(d), cité dans la ligne de diagnostic et jamais passé en \`--by\` — n'est ` +
        `pas écrit. Il ne porte aucun marqueur et reste « ordinaire » pour la ` +
        `sonde, bien qu'il soit rédigé dans le même état de conviction.`
    ).toBe(true);
    expect(
      /aucun marqueur/i.test(plat),
      `${MATURE_FILE} § ${ETAPE_1} : rien ne dit POURQUOI le ticket du régime ` +
        `(d) échappe à la sonde (il ne porte aucun marqueur) — la limite se lit ` +
        `alors comme un oubli.`
    ).toBe(true);
  });
});

describe('MAT59 (SKILL-140, § Tests 11 à 17) — le plancher de dosage et le template porteur', () => {
  // Le plancher a son propre domicile, entre la table de dosage et `### Spawn` :
  // une assertion bornée à la SECTION laisserait un « ≥ 2 » écrit n'importe où
  // la satisfaire.
  function plancher() {
    return platir(
      sectionEntre(
        lireOuVide(MATURE_FILE),
        '**Plancher de profondeur',
        '### Spawn, template figé du prompt challenger et arbitrage',
        MATURE_FILE
      )
    );
  }

  // Le TEMPLATE FIGÉ seul — le bloc délimité par QUATRE backticks, celui dont
  // le contrat est d'être recopié verbatim dans le prompt du challenger.
  // ⛔ Distinct de `etape55Plat()`, qui inclut l'INSTRUCTION au-dessus de la
  // fence : c'est justement leur confusion qui autorise une condition
  // d'émission à se glisser dans ce que le challenger lit.
  function templateFige() {
    // SKILL-173 : le template figé vit dans steps/mature-challenge.md.
    const lignes = stepOuEchec(STEP_CHALLENGE_FILE).split('\n');
    const i = lignes.findIndex((l) => /^````\s*$/.test(l));
    const j = lignes.findIndex((l, k) => k > i && /^````\s*$/.test(l));
    expect(
      i > -1 && j > i,
      `${STEP_CHALLENGE_FILE} : le bloc à QUATRE backticks du template ` +
        `figé est introuvable — l'ancre de ce cas est morte, et il ne vérifierait ` +
        `plus rien tout en restant vert.`
    ).toBe(true);
    return lignes.slice(i + 1, j).join('\n');
  }

  // ⚠️ Mutation-témoin : réécrire le déclencheur en « origine traitant » →
  // rouge. C'est l'assertion qui grave l'arbitrage D2 : la garde du constat
  // d'ouverture (« tout traitant passe au minimum en cas 1 ») a été ÉCARTÉE.
  it(`§ ${ETAPE_5_5} : le plancher est armé sur la PROFONDEUR ≥ 2, jamais sur l'origine`, () => {
    const p = plancher();
    expect(
      /profondeur ≥ 2/i.test(p),
      `${MATURE_FILE} § ${ETAPE_5_5} : le plancher n'est pas armé sur ` +
        `« profondeur ≥ 2 » (trouvé : ${JSON.stringify(p)}).`
    ).toBe(true);
    expect(
      /origine\s+\*{0,2}traitant/i.test(p),
      `${MATURE_FILE} § ${ETAPE_5_5} : le plancher est réarmé sur l'ORIGINE ` +
        `(« tout traitant … »). D2 l'a écartée : elle pèse 48 tickets sur ce ` +
        `dépôt pour un bénéfice que le § Problème mesure non mesurable, et que ` +
        `son constat B contredit. Le prédicat retenu est la profondeur (23).`
    ).toBe(false);
  });

  // ⚠️ Mutation-témoin : rétablir la ligne du cas 0 sans renvoi (et redire le
  // plancher dedans) → rouge.
  it(`§ ${ETAPE_5_5} : le plancher s'écrit en UNE règle, et la ligne du cas 0 y RENVOIE`, () => {
    const p = plancher();
    expect(
      /le cas 0 est interdit/i.test(p),
      `${MATURE_FILE} § ${ETAPE_5_5} : la règle du plancher (« le cas 0 est ` +
        `interdit ») n'est pas écrite.`
    ).toBe(true);
    expect(
      /relève à 1\*{0,2} s['’]il valait 0/i.test(p),
      `${MATURE_FILE} § ${ETAPE_5_5} : la règle ne dit pas ce qu'elle FAIT ` +
        `(relever le cas à 1 s'il valait 0, et rien sinon) — un interdit sans ` +
        `sa conséquence laisse l'orchestrateur choisir entre 1, 2 et 3.`
    ).toBe(true);
    const ligneCas0 = sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5)
      .split('\n')
      .find((l) => /^\|\s*\*\*0\*\*\s*\|/.test(l));
    expect(ligneCas0, `${MATURE_FILE} § ${ETAPE_5_5} : la ligne du cas 0 a disparu.`)
      .toBeDefined();
    expect(
      /plancher/i.test(ligneCas0 ?? ''),
      `${MATURE_FILE} § ${ETAPE_5_5} : la ligne du cas 0 ne RENVOIE pas au ` +
        `plancher. Un lecteur qui s'arrête au tableau applique le cas 0 sans ` +
        `jamais voir la règle qui le lui interdit.`
    ).toBe(true);
    expect(
      /profondeur ≥ 2/i.test(ligneCas0 ?? ''),
      `${MATURE_FILE} § ${ETAPE_5_5} : la ligne du cas 0 REDIT le plancher au ` +
        `lieu d'y renvoyer — deux formulations du même prédicat divergent au ` +
        `premier amendement.`
    ).toBe(false);
  });

  // ⚠️ RÉÉCRIT par SKILL-150 (§ Portée 3 : la clause « est réduite à ce qui
  // reste vrai sans canal d'override »). Avant lui, le plancher relevait le
  // dosage à 1, ce qui armait le signal du dosage à la gate, dont la puce
  // ouvrait un canal d'override : la clause devait dire que ce canal ne
  // redescendait jamais au cas 0. Ce canal n'existe plus — le dosage est une
  // DÉCISION du skill (D1 de specs/skill-150.md) —, et ce qui reste vrai est
  // plus simple : le plancher s'applique, SANS EXCEPTION, et rien ne ramène le
  // dosage au cas 0 tant qu'il s'applique — pas même un dosage demandé avant
  // l'invocation.
  //
  // ⚠️ Mutation-témoin 1 : retirer « s'applique sans exception » → rouge.
  // ⚠️ Mutation-témoin 2 : y rétablir un renvoi au canal d'override de la
  // gate (« … il arme le signal (iv) du § Récap — dont la puce ouvre le canal
  // d'override ») → rouge.
  it(`§ ${ETAPE_5_5} : le plancher s'applique SANS EXCEPTION, et ne parle d'aucun canal d'override`, () => {
    const p = plancher();
    expect(
      /s['’]applique\s*\*{0,2}\s*sans exception/i.test(p),
      `${MATURE_FILE} § ${ETAPE_5_5} : rien ne dit que le plancher s'applique ` +
        `SANS EXCEPTION (trouvé : ${JSON.stringify(p)}).`
    ).toBe(true);
    expect(
      /jamais\*{0,2} au cas 0|ramène \*{0,2}jamais\*{0,2}/i.test(p),
      `${MATURE_FILE} § ${ETAPE_5_5} : la clause ne dit pas ce qui est interdit ` +
        `(ramener le dosage au cas 0). Un « sans exception » sans son objet se lit ` +
        `aussi comme « aucun dosage n'est recevable ».`
    ).toBe(true);
    expect(
      /override|\(iv\)/i.test(p),
      `${MATURE_FILE} § ${ETAPE_5_5} : le plancher parle encore d'un canal ` +
        `d'override ou du signal retiré — il n'existe plus de canal d'override à ` +
        `la volée (D1 de specs/skill-150.md).`
    ).toBe(false);
  });

  // Le titre de la sous-section, pas seulement le commentaire de la famille de
  // test : c'est l'artefact que l'orchestrateur LIT. Un lecteur qui parcourt
  // les titres pour choisir son dosage s'arrête là et n'a aucune raison de
  // descendre dix lignes plus bas jusqu'au bloc du plancher.
  //
  // ⚠️ Mutation-témoin : rétablir « ### Dosage — quatre cas, indexés sur la
  // taille du LOT » seul → rouge.
  it(`§ ${ETAPE_5_5} : le TITRE du sous-§ Dosage nomme le plancher, pas la seule taille du lot`, () => {
    const titre = sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5)
      .split('\n')
      .find((l) => /^### Dosage/.test(l));
    expect(
      titre,
      `${MATURE_FILE} § ${ETAPE_5_5} : le titre « ### Dosage … » est ` +
        `introuvable — l'ancre de ce cas est morte.`
    ).toBeDefined();
    expect(
      /plancher/i.test(titre ?? ''),
      `${MATURE_FILE} § ${ETAPE_5_5} : le titre du sous-§ Dosage dit encore que ` +
        `les quatre cas sont indexés sur la SEULE taille du lot ` +
        `(${JSON.stringify(titre)}). C'est l'amendement que MAT25 a reçu côté ` +
        `test : un titre périmé décrit un état que la suite n'asserte plus.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : supprimer la clause → rouge. Le quantificateur
  // manquant est le trou d'origine : le plancher est par TICKET, le dosage
  // par LOT.
  it(`§ ${ETAPE_5_5} : sur un LOT, le plancher est celui du ticket le plus profond`, () => {
    expect(
      /ticket le plus profond/i.test(plancher()),
      `${MATURE_FILE} § ${ETAPE_5_5} : le plancher d'un LOT n'est pas arbitré. ` +
        `La profondeur est une propriété de ticket, le dosage une décision de ` +
        `lot : sans quantificateur, un lot mixte n'a pas de règle.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer la ligne porteuse du template → rouge.
  it(`§ ${ETAPE_5_5} : le template nomme \`<CHEMINS_SPECS_PORTEUSES>\` et son point de mission`, () => {
    const plat = challengePlat();
    expect(
      plat,
      `${STEP_CHALLENGE_FILE} : le template ne nomme pas ` +
        `\`<CHEMINS_SPECS_PORTEUSES>\` — le challenger d'un traitant ne lit ` +
        `toujours que les specs du lot, et ne peut pas voir que le même ` +
        `invariant a déjà échoué chez le porteur (D3).`
    ).toContain('<CHEMINS_SPECS_PORTEUSES>');
    expect(
      /le même invariant a-t-il déjà échoué chez le porteur/i.test(plat),
      `${STEP_CHALLENGE_FILE} : le point de mission qui accompagne la ` +
        `ligne porteuse a disparu. Un chemin donné sans question à lui poser ` +
        `n'est qu'un fichier de plus à lire.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : rendre la ligne porteuse INCONDITIONNELLE → rouge.
  it(`§ ${ETAPE_5_5} : la ligne porteuse du template est CONDITIONNELLE`, () => {
    const plat = challengePlat();
    expect(
      /quand le lot n['’]a \*{0,2}aucun\*{0,2} porteur.{0,120}ne sont \*{0,2}pas émis\*{0,2}/i.test(plat),
      `${STEP_CHALLENGE_FILE} : rien ne dit que la ligne porteuse et son ` +
        `point de mission ne sont PAS émis quand le lot n'a aucun porteur. Un ` +
        `template qui nomme un chemin vide dirait au challenger qu'un porteur a ` +
        `été lu (D3).`
    ).toBe(true);
  });

  // Le contrat du bloc figé est d'être recopié VERBATIM au challenger : une
  // condition d'émission écrite DEDANS s'adresse à l'orchestrateur et part
  // pourtant dans le prompt d'un agent dont le même § répète qu'on n'y met
  // « rien » d'étranger. Et côté maintenance : trois énoncés du même prédicat
  // (l'instruction au-dessus de la fence en porte déjà la règle entière), dont
  // l'amendement d'un seul laisse deux textes contradictoires.
  //
  // ⚠️ Mutation-témoin : réécrire « (ligne émise SEULEMENT si le lot a un
  // porteur) » dans le bloc figé → rouge.
  it(`§ ${ETAPE_5_5} : le TEMPLATE FIGÉ ne porte aucune condition d'émission`, () => {
    const fuites = templateFige()
      .split('\n')
      .filter((l) => /émise?\b|seulement si|seulement avec/i.test(l));
    expect(
      fuites,
      `${STEP_CHALLENGE_FILE} : le template figé porte une condition ` +
        `d'émission (${JSON.stringify(fuites)}). Elle s'adresse à ` +
        `l'orchestrateur depuis un bloc recopié VERBATIM au challenger, et elle ` +
        `est la TROISIÈME formulation d'un prédicat que l'instruction au-dessus ` +
        `de la fence porte déjà en entier.`
    ).toEqual([]);
  });

  // Une assertion PAR CLAUSE amendée — les deux sont rendues fausses par D3, et
  // l'une peut être corrigée sans l'autre.
  // ⚠️ Mutation-témoin : rétablir « ne reçoit que : les chemins des specs du
  // lot, la racine projet et sa lentille » (fermé sur trois éléments) → rouge.
  it(`§ ${ETAPE_5_5} : la clause « ne reçoit QUE … » nomme aussi les specs porteuses`, () => {
    const plat = challengePlat();
    const clause = /ne reçoit que\s*:([^.]*)\./i.exec(plat);
    expect(
      clause,
      `${STEP_CHALLENGE_FILE} : la clause « Chaque challenger ne reçoit ` +
        `que : … » est introuvable — l'ancre de ce cas est morte.`
    ).not.toBeNull();
    expect(
      /porteuses/i.test(clause?.[1] ?? ''),
      `${STEP_CHALLENGE_FILE} : la clause « ne reçoit que … » est restée ` +
        `fermée sur trois éléments (chemins du lot, racine, lentille) alors que ` +
        `D3 en ajoute un quatrième. Une clause exhaustive devenue fausse est pire ` +
        `qu'absente : elle autorise à retirer la ligne porteuse « pour être ` +
        `conforme ».`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : rétablir « verbatim, placeholders substitués — rien
  // d'autre. » sans son exception → rouge.
  it(`§ ${ETAPE_5_5} : la clause « verbatim … rien d'autre » porte son exception, et ELLE SEULE`, () => {
    const plat = challengePlat();
    expect(
      /rien d['’]autre\*{0,2},? à une \*{0,2}seule\*{0,2} exception près/i.test(plat),
      `${STEP_CHALLENGE_FILE} : « verbatim … rien d'autre » ne porte pas ` +
        `son exception. Une ligne CONDITIONNELLE dans un template déclaré ` +
        `verbatim donne à l'orchestrateur deux conduites contradictoires pour le ` +
        `même geste (D3).`
    ).toBe(true);
  });

  // Les assertions de MAT24/MAT27 REJOUÉES contre la section amendée, et c'est
  // délibérément redondant : D3 ajoute une source au challenger, et le geste le
  // plus probable est d'en relâcher la barrière au passage. Sans ce cas ici, une
  // régression de barrière introduite PAR cet amendement se lirait comme
  // l'échec d'une famille d'un autre ticket.
  // ⚠️ Mutation-témoin : supprimer ce cas → la régression de barrière
  // redevient invisible depuis SKILL-140.
  it(`§ ${ETAPE_5_5} : la BARRIÈRE est préservée par l'amendement (MAT24/MAT27 rejouées)`, () => {
    // La barrière (tronc) et le template (fichier d'étape) : les deux, aplatis.
    const plat = `${etape55Plat()} ${challengePlat()}`;
    expect(
      /rien de la conversation ne franchit la barri[èe]re/i.test(plat),
      `${MATURE_FILE} § ${ETAPE_5_5} : l'interdit de barrière a disparu avec ` +
        `l'amendement de D3.`
    ).toBe(true);
    expect(
      /jamais un transcript/i.test(plat),
      `${STEP_CHALLENGE_FILE} § ${ETAPE_5_5} : le template n'interdit plus le transcript.`
    ).toBe(true);
    expect(
      /voici le contexte/i.test(plat),
      `${STEP_CHALLENGE_FILE} § ${ETAPE_5_5} : le template fait fuir le contexte de la ` +
        `conversation — une spec porteuse est un ARTEFACT VERSIONNÉ, pas un ` +
        `transcript : l'ajouter n'entame pas la barrière, la contourner si.`
    ).toBe(false);
    expect(
      /se tenir seule/i.test(plat),
      `${STEP_CHALLENGE_FILE} § ${ETAPE_5_5} : le template n'exige plus qu'une spec se ` +
        `tienne SEULE.`
    ).toBe(true);
    for (const s of ['Symptôme', 'Cause racine', 'Correction attendue']) {
      expect(
        plat,
        `${STEP_CHALLENGE_FILE} § ${ETAPE_5_5} : le template n'attaque plus § ${s} d'un ` +
          `ticket \`bug\`.`
      ).toContain(s);
    }
  });
});

describe('MAT60 (SKILL-140, § Tests 18 à 21) — § Étape 5 porte le régime `## Inventaire`', () => {
  // ⚠️ Mutation-témoin : réécrire le prédicat en « origine traitant » → rouge.
  it(`§ ${ETAPE_5} : le régime \`## Inventaire\` est armé sur la profondeur ≥ 2`, () => {
    const plat = inventairePlat();
    expect(
      plat,
      `${STEP_INVENTAIRE_FILE} : la section \`## Inventaire\` n'est nommée ` +
        `nulle part — la garde 2 de SKILL-140 n'existe pas.`
    ).toContain('## Inventaire');
    expect(
      /profondeur ≥ 2/i.test(plat) || /`2\+`/.test(plat),
      `${STEP_INVENTAIRE_FILE} : le régime \`## Inventaire\` n'est pas armé ` +
        `sur la profondeur. Un seul prédicat est partagé avec le plancher de ` +
        `l'Étape 5.5 — deux critères sur la même frontière sont vrais séparément ` +
        `et faux ensemble.`
    ).toBe(true);
  });

  // Une assertion PAR CONTENU : les quatre sont énumérés par D4, et l'un peut
  // disparaître sans les autres.
  // ⚠️ Mutation-témoin : retirer « ce qui ne l'est pas » → rouge.
  for (const [motif, quoi] of [
    [/\*{0,2}mécanisme\*{0,2} en cause/i, 'le mécanisme en cause'],
    [/\*{0,2}tous ses chemins\*{0,2}/i, 'tous ses chemins'],
    [/\*{0,2}ce qui est fermé\*{0,2}/i, 'ce qui est fermé'],
    [/\*{0,2}ce qui ne l['’]est pas\*{0,2}/i, "ce qui ne l'est pas"],
  ]) {
    it(`§ ${ETAPE_5} : \`## Inventaire\` porte « ${quoi} »`, () => {
      expect(
        motif.test(inventairePlat()),
        `${STEP_INVENTAIRE_FILE} : \`## Inventaire\` n'énumère plus « ${quoi} ». ` +
          `Le constat C de specs/skill-140.md nomme ce trou : chaque maillon a ` +
          `fermé UN chemin d'un invariant, l'inventaire n'a jamais été écrit une ` +
          `fois — et c'est « ce qui ne l'est pas » qui porte tout le rendement.`
      ).toBe(true);
    });
  }

  // ⚠️ Mutation-témoin : fusionner les deux en « insérée avant le § Portée »
  // → rouge.
  it(`§ ${ETAPE_5} : la POSITION (fin de corps) est distinguée de l'ORDRE (avant le § Portée)`, () => {
    const plat = inventairePlat();
    expect(
      /appendue en fin de corps/i.test(plat),
      `${STEP_INVENTAIRE_FILE} : la POSITION de \`## Inventaire\` n'est plus ` +
        `« appendue en fin de corps » — la convention du dépôt (\`## Escalades ` +
        `(D10)\`, \`## Challenge\`) est perdue.`
    ).toBe(true);
    expect(
      /rédigée avant\*{0,2} que le § Portée/i.test(plat),
      `${STEP_INVENTAIRE_FILE} : l'ORDRE D'ÉCRITURE (rédigée AVANT le ` +
        `§ Portée) n'est plus prescrit. C'est lui qui est la garde : un ` +
        `inventaire écrit après coup ne fait que décrire ce que la portée a ` +
        `déjà décidé. Position et ordre ne sont pas la même chose.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : la supprimer → rouge : sans elle la garde punit le cas
  // nominal (16,4 % du dépôt est un maillon).
  it(`§ ${ETAPE_5} : la clause de RELÂCHEMENT est écrite (sujets étrangers → une ligne)`, () => {
    const plat = inventairePlat();
    expect(
      /armer sur le calcul, relâcher par l['’]écrit/i.test(plat),
      `${STEP_INVENTAIRE_FILE} : le régime « armer sur le calcul, relâcher ` +
        `par l'écrit » n'est pas écrit.`
    ).toBe(true);
    expect(
      /sujets \*{0,2}étrangers\*{0,2}.{0,160}\*{0,2}en une ligne\*{0,2}/i.test(plat),
      `${STEP_INVENTAIRE_FILE} : la clause de relâchement a disparu. Aucun ` +
        `prédicat mécanique ne distingue trois maillons sur un même mécanisme de ` +
        `trois maillons sans rapport : sans issue écrite, la garde punit le cas ` +
        `nominal.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : recopier le titre du contrôle 3 de rules/maturation.md
  // dans § Étape 5 → rouge ICI (l'interdit n'est plus écrit n'est PAS le cas
  // testé) et rouge dans MAT4 (la recopie elle-même). Les deux assertions sont
  // donc distinctes et toutes deux nécessaires.
  it(`§ ${ETAPE_5} : l'interdit de recopie d'un titre de contrôle est écrit, et MAT4 est REJOUÉE`, () => {
    expect(
      /ne \*{0,2}recopie aucun titre de contrôle\*{0,2}/i.test(inventairePlat()),
      `${STEP_INVENTAIRE_FILE} : rien n'avertit que la rédaction de ` +
        `\`## Inventaire\` ne doit recopier aucun titre de contrôle de la ` +
        `méthode. Le geste prescrit en est VOISIN : c'est exactement la ` +
        `situation où la recopie arrive.`
    ).toBe(true);
    // ⚠️ L'interdit porte sur la SPEC que la passe écrit ; le constat offert
    // (MAT4, et le présent cas) porte sur `commands/mature.md`. Un renvoi qui
    // laisse croire qu'un test attrape la recopie dans la spec produite est
    // pire qu'aucun renvoi : l'orchestrateur recopie en comptant sur un rouge
    // qui ne viendra pas, et la seconde copie de la méthode part en production.
    expect(
      /aucun test ne regarde la spec/i.test(inventairePlat()),
      `${STEP_INVENTAIRE_FILE} : l'interdit de recopie offre un constat ` +
        `(MAT4) sans dire qu'il observe CE fichier-ci, jamais la spec produite. ` +
        `Aucun test ne lit la \`## Inventaire\` écrite dans \`specs/…\` : ` +
        `l'interdit s'exerce sur l'écrivain, et la clause doit le dire.`
    ).toBe(true);
    // MAT4 rejouée contre la section AMENDÉE : les titres sont LUS dans
    // rules/maturation.md à l'instant, jamais figés ici — et par le MÊME
    // extracteur que MAT4 (`titresDeControle()`, au niveau module), jamais une
    // copie qui garderait l'ancien motif après un changement de forme.
    const titres = titresDeControle();
    expect(
      titres.length,
      `${REGLE_FILE} : l'extracteur ne rend aucun titre de contrôle — ce cas ` +
        `ne vérifierait plus rien tout en restant vert.`
    ).toBeGreaterThan(0);
    // SKILL-173 : l'absence s'étend aux trois fichiers d'étape de /mature — le corps
    // de `## Inventaire` n'est plus dans le tronc.
    const section5 = [
      corps(sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5)),
      stepOuEchec(STEP_CHALLENGE_FILE),
      stepOuEchec(STEP_INVENTAIRE_FILE),
      stepOuEchec(STEP_OUVERTURE_FILE),
    ].join('\n');
    const recopies = titres.filter((t) => section5.includes(t));
    expect(
      recopies,
      `${MATURE_FILE} § ${ETAPE_5} (ou un steps/mature-*.md) recopie ${JSON.stringify(recopies)} — un titre ` +
        `de contrôle de la méthode, LU dans ${REGLE_FILE} à l'instant. Le geste ` +
        `de \`## Inventaire\` est voisin du contrôle 3 ; il ne le cite pas.`
    ).toEqual([]);
  });
});

describe('MAT61 (SKILL-140, § Tests 23 et 24) — MAT25 amendée, sans régression', () => {
  // ⚠️ Mutation-témoin : rétablir « indexés sur la taille du LOT » seul dans le
  // titre de MAT25 → rouge. Assertion sur le TEXTE de ce fichier de test, pas
  // sur son exécution : sans elle, le titre décrirait un état que la famille
  // n'asserte plus.
  it(`${SOI_MATURE} : le titre ET le commentaire de MAT25 nomment le PLANCHER`, () => {
    const source = fs.readFileSync(path.join(REPO_ROOT, SOI_MATURE), 'utf8');
    const lignes = source.split('\n');
    const iTitre = lignes.findIndex((l) => /^describe\('MAT25 /.test(l));
    expect(
      iTitre,
      `${SOI_MATURE} : la famille MAT25 est introuvable — l'ancre de ce cas est morte.`
    ).toBeGreaterThan(-1);
    expect(
      /plancher/i.test(lignes[iTitre]),
      `${SOI_MATURE} : le titre de MAT25 dit encore que le dosage est indexé sur ` +
        `la SEULE taille du lot. Depuis D2, un plancher de profondeur le relève : ` +
        `le titre décrirait un état que la famille n'asserte plus.`
    ).toBe(true);
    let debut = iTitre;
    while (debut > 0 && /^\/\//.test(lignes[debut - 1])) debut--;
    const commentaire = lignes.slice(debut, iTitre).join('\n');
    expect(
      /plancher/i.test(commentaire),
      `${SOI_MATURE} : le commentaire d'en-tête de MAT25 ne nomme pas le ` +
        `plancher de profondeur. Le titre seul se relit comme une coquille ; ` +
        `c'est le commentaire qui dit où vit la moitié qui manque (§ Étape 5.5, ` +
        `hors du tableau).`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : supprimer ce cas → une régression de MAT25 introduite
  // par l'amendement ci-dessus passerait inaperçue (le titre serait à jour, les
  // assertions mortes).
  it(`§ ${ETAPE_5_5} : les assertions existantes de MAT25 restent VERTES (rejouées)`, () => {
    const s = sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5);
    const lignes = s.split(/\r?\n/);
    for (const cas of ['0', '1', '2', '3']) {
      expect(
        lignes.some((l) => new RegExp(`^\\|\\s*\\*\\*${cas}\\*\\*\\s*\\|`).test(l)),
        `${MATURE_FILE} § ${ETAPE_5_5} : la ligne de table du cas ${cas} a ` +
          `disparu avec l'ajout du plancher.`
      ).toBe(true);
    }
    expect(
      /lot de/i.test(s),
      `${MATURE_FILE} § ${ETAPE_5_5} : plus aucun déclencheur n'indexe sur ` +
        `« lot de … tickets » — le plancher s'écrit EN PLUS de la taille du lot, ` +
        `jamais à sa place.`
    ).toBe(true);
    expect(
      /tickets de l'épic/i.test(s),
      `${MATURE_FILE} § ${ETAPE_5_5} : le dosage est réindexé sur des « tickets ` +
        `de l'épic ».`
    ).toBe(false);
    const ligneCas1 = lignes.find((l) => /^\|\s*\*\*1\*\*\s*\|/.test(l));
    expect(ligneCas1, `${MATURE_FILE} § ${ETAPE_5_5} : ligne du cas 1 introuvable.`).toBeDefined();
    expect(ligneCas1).toMatch(/3 à 5/);
    const ligneCas3 = lignes.find((l) => /^\|\s*\*\*3\*\*\s*\|/.test(l));
    expect(ligneCas3, `${MATURE_FILE} § ${ETAPE_5_5} : ligne du cas 3 introuvable.`).toBeDefined();
    expect(
      /cas 2/i.test(ligneCas3 ?? ''),
      `${MATURE_FILE} § ${ETAPE_5_5} : la ligne du cas 3 reconditionne au cas 2.`
    ).toBe(false);
    expect(
      /d[ée]pendance/i.test(ligneCas3 ?? ''),
      `${MATURE_FILE} § ${ETAPE_5_5} : la ligne du cas 3 a retrouvé un ` +
        `qualificatif de dépendance.`
    ).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// SKILL-145 (F5) : une assertion par locution ne porte jamais sur la tranche
// BRUTE d'une section — sa ligne de titre satisferait certaines locutions à
// elle seule (« Challenge » contient déjà des mots que des regex larges
// pourraient matcher). `corps()` retire cette première ligne avant toute
// assertion — même helper que `recap-bandeau-gate-coherence.test.js` /
// `sdd-turn-boundaries-coherence.test.js`, non partagé en module commun à ce
// jour (chaque fichier de cette famille le redéfinit localement).
function corps(s) {
  return s.split('\n').slice(1).join('\n');
}

describe('MAT62 (SKILL-151) — § Étape 5.5 cite challenges.mjs (spawn/outcome), résolu par homedir()', () => {
  it('nomme spawn ET outcome, résout le chemin par homedir(), passe --date', () => {
    const s = corps(sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5));
    expect(s).toMatch(/challenges\.mjs["'`)]?\s+spawn|CHALLENGES"\s+spawn/);
    expect(s).toMatch(/challenges\.mjs.*outcome|outcome.*challenges\.mjs/s);
    expect(s).toMatch(/homedir\(\)/);
    expect(s).toMatch(/--date/);
  });

  // ⚠️ Mutation : retirer la phrase qui dit « au spawn » (donc pas sur le
  // § Récap) -> rougit (SKILL-150 retire le signal (iv), SKILL-236 la gate
  // elle-même ; l'ancre doit survivre aux deux retraits).
  it('l’écriture est ancrée sur le SPAWN — la phrase le dit explicitement', () => {
    const s = corps(sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5));
    expect(s).toMatch(/après le spawn/);
    expect(s).toMatch(/n'est\s+\*\*pas\*\*\s+ancrée sur/);
    expect(s).toMatch(/\*\*au spawn\*\*/);
  });

  it('dit l’écriture AUSSI en cas 0', () => {
    const s = corps(sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5));
    expect(s).toMatch(/y compris en cas\s*0|aussi en cas\s*0/);
  });

  it('interdit le commit dans ~/sdd-metrics', () => {
    const s = corps(sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5));
    expect(s).toMatch(/jamais commiter dans.*sdd-metrics|ne jamais commiter/i);
  });

  it('cite `summary` pour la lecture a posteriori', () => {
    const s = corps(sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5_5));
    expect(s).toMatch(/\bsummary\b/);
  });
});

describe('MAT63 (SKILL-151) — § Récap nomme la fiche de mesure dans son énumération', () => {
  it('l’énumération des mutations nomme la fiche de mesure, hors dépôt versionné, jamais commitée', () => {
    const s = corps(sectionOuEchec(lireOuVide(MATURE_FILE), 'Récap avant effets de bord'));
    expect(s).toMatch(/fiche de mesure/);
    expect(s).toMatch(/jamais commit[ée]e/);
  });
});

// --- MAT64 (SKILL-161) : le rendu d'arbitrage des challengers trie par ce qui
// demande l'utilisateur ---------------------------------------------------------
//
// Borné à la SOUS-section « ### Arbitrage — gardé, pas perdu avec la
// conversation » (pas toute l'Étape 5.5, qui porte aussi Dosage/Spawn/Mesure),
// par `sectionEntre` sur les deux ancres littérales des titres qui l'encadrent.
describe('MAT64 (SKILL-161) — le rendu d’arbitrage classe, il ne présente plus « une à une »', () => {
  const ARBITRAGE_DEBUT = '### Arbitrage — gardé, pas perdu avec la conversation';
  // SKILL-173 : l'arbitrage vit dans steps/mature-challenge.md, dont il est la
  // dernière sous-section aujourd'hui. Borne de fin : le PROCHAIN titre (niveau
  // ≤ 3) s'il en vient un — jamais « la fin du fichier » seule, qui laisserait un
  // texte ajouté après l'Arbitrage satisfaire l'assertion.
  const arbitrage = () => {
    const raw = stepOuEchec(STEP_CHALLENGE_FILE);
    const i = raw.indexOf(ARBITRAGE_DEBUT);
    expect(i, `${STEP_CHALLENGE_FILE} : « ${ARBITRAGE_DEBUT} » introuvable.`).toBeGreaterThan(-1);
    const apres = raw.slice(i);
    const finRel = apres.slice(1).search(/\n#{1,3} /);
    return corps(finRel === -1 ? apres : apres.slice(0, finRel + 1));
  };

  // ⚠️ Mutation-témoin : rétablir « une à une » → rouge.
  it('ne présente plus les objections « une à une »', () => {
    expect(
      /une\s+à\s+une/i.test(arbitrage()),
      `${STEP_CHALLENGE_FILE} § ${ARBITRAGE_DEBUT} : « une à une » est encore là (D1).`
    ).toBe(false);
  });

  // ⚠️ Mutation-témoin : retirer « À regarder » → rouge.
  it('nomme les trois niveaux, dans l’ordre « À trancher » puis « À regarder » puis « Le reste »', () => {
    const s = arbitrage();
    const iTrancher = s.indexOf('À trancher');
    const iRegarder = s.indexOf('À regarder');
    const iReste = s.indexOf('Le reste');
    expect(
      iTrancher,
      `${STEP_CHALLENGE_FILE} § ${ARBITRAGE_DEBUT} : « À trancher » absent (D4).`
    ).toBeGreaterThan(-1);
    expect(
      iRegarder,
      `${STEP_CHALLENGE_FILE} § ${ARBITRAGE_DEBUT} : « À regarder » absent (D4).`
    ).toBeGreaterThan(-1);
    expect(
      iReste,
      `${STEP_CHALLENGE_FILE} § ${ARBITRAGE_DEBUT} : « Le reste » absent (D4).`
    ).toBeGreaterThan(-1);
    expect(
      iTrancher < iRegarder && iRegarder < iReste,
      `${STEP_CHALLENGE_FILE} § ${ARBITRAGE_DEBUT} : les trois niveaux ne sont pas dans ` +
        `l'ordre « À trancher », « À regarder », « Le reste » (D5).`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer « choix produit » → rouge.
  it('« À trancher » est associé à un choix produit', () => {
    const flat = platir(arbitrage());
    expect(
      /À trancher.{0,200}choix produit/i.test(flat),
      `${STEP_CHALLENGE_FILE} § ${ARBITRAGE_DEBUT} : « À trancher » n'est plus associé à ` +
        `« choix produit » (D4).`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer la phrase « le niveau le plus haut l'emporte » → rouge.
  it('dans le doute entre deux niveaux, le plus haut l’emporte (D4)', () => {
    const flat = platir(arbitrage());
    expect(
      /doute.{0,80}plus haut.{0,20}l'emporte/i.test(flat),
      `${STEP_CHALLENGE_FILE} § ${ARBITRAGE_DEBUT} : la règle « dans le doute, le niveau ` +
        `le plus haut l'emporte » a disparu (D4).`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer la ligne « Donc : … » → rouge.
  it('se clôt par une ligne « Donc : … » qui nomme la réponse attendue (D5)', () => {
    expect(
      /\*\*«?\s*Donc\s*:/i.test(arbitrage()),
      `${STEP_CHALLENGE_FILE} § ${ARBITRAGE_DEBUT} : la ligne de clôture « Donc : … » a ` +
        `disparu (D5).`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer « même tour » → rouge (D2).
  it('sans item des deux premiers niveaux, aucune question n’est posée et la passe enchaîne dans le même tour (D2)', () => {
    const s = arbitrage();
    expect(
      /aucune question/i.test(s),
      `${STEP_CHALLENGE_FILE} § ${ARBITRAGE_DEBUT} : « aucune question » a disparu (D2).`
    ).toBe(true);
    expect(
      /même tour/i.test(s),
      `${STEP_CHALLENGE_FILE} § ${ARBITRAGE_DEBUT} : « même tour » a disparu (D2).`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer « aucun défaut » → rouge (D6).
  it('« À trancher » n’a aucun défaut', () => {
    const flat = platir(arbitrage());
    expect(
      /aucun défaut/i.test(flat),
      `${STEP_CHALLENGE_FILE} § ${ARBITRAGE_DEBUT} : « aucun défaut » a disparu — « À ` +
        `trancher » ne doit reposer que sur ce seul item tant qu'il n'a pas de ` +
        `réponse (D6).`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer la clause de trace (« qui l'a décidée ») → rouge (D7).
  it('chaque issue écrite dans `## Challenge` dit qui l’a décidée (D7)', () => {
    const flat = platir(arbitrage());
    expect(
      /qui l'a décidée.{0,120}(tranch[ée]e par l'utilisateur|préco non contest[ée]e)/i.test(flat) ||
        /(tranch[ée]e par l'utilisateur).{0,40}(préco non contest[ée]e)/i.test(flat),
      `${STEP_CHALLENGE_FILE} § ${ARBITRAGE_DEBUT} : la trace de qui a décidé chaque ` +
        `issue (tranchée par l'utilisateur, ou préco non contestée) a disparu (D7).`
    ).toBe(true);
  });
});

describe('M1 (SKILL-171) — la table des champs « pièges » de l’Étape 1 range `steps`', () => {
  // Mutation-témoin : retirer la ligne `steps` de la table → rouge.
  it(`${MATURE_FILE} § Étape 1 : une ligne dont la première cellule est \`steps\``, () => {
    const raw = lireOuVide(MATURE_FILE);
    const i = raw.indexOf('sont des **pièges**');
    expect(i, `${MATURE_FILE} : l'intitulé de la table des pièges a disparu.`).toBeGreaterThan(-1);
    expect(/^\| `steps` \|/m.test(raw.slice(i, i + 3000))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// MS1 à MS8 (SKILL-173) — les fichiers d'étape de /mature : trois sous-sections
// (spawn/template/arbitrage, inventaire, ouverture) ont quitté `commands/mature.md`
// pour `steps/mature-*.md`. Le tronc n'en garde qu'un POINTEUR sous un titre `###`.
//
// Texte comparé APLATI (retours à la ligne et blancs réduits à une espace, `**`
// retirés) — au modèle d'`etape5Plat()`, qu'une coupure d'enroulement ne doit pas
// faire rougir à tort.
// ---------------------------------------------------------------------------
describe('MS (SKILL-173) — les fichiers d’étape de /mature', () => {
  const platSansGras = (s) => platir(s).replace(/\*\*/g, '');

  // Une table unique, trois entrées : D1 de specs/skill-173.md.
  const FICHIERS_ETAPE = [
    {
      fichier: STEP_CHALLENGE_FILE,
      titreRe: /^### Spawn, template figé du prompt challenger et arbitrage/,
      conditionRes: [/cas\s*[123]|1, 2 ou 3/],
      ancreCorps: 'Tu es un challenger VIERGE',
    },
    {
      fichier: STEP_INVENTAIRE_FILE,
      titreRe: /^### Profondeur ≥ 2 — une section `## Inventaire`/,
      conditionRes: [/<PROFONDEUR>`?\s*vaut\s*`?2\+/],
      ancreCorps: "armer sur le calcul, relâcher par l'écrit",
    },
    {
      fichier: STEP_OUVERTURE_FILE,
      titreRe: /^### Régime \(d\) et ticket traitant/,
      conditionRes: [/régime \(d\)/, /ticket traitant/],
      ancreCorps: 're-constater puis rejouer',
    },
  ];

  // Le pointeur = la section sous son titre `###` du tronc : de ce titre au
  // prochain titre (`#` à `###`), les lignes `---` de séparation exclues.
  function pointeurDe(titreRe) {
    const lignes = lireOuVide(MATURE_FILE).split('\n');
    const debut = lignes.findIndex((l) => titreRe.test(l));
    expect(
      debut,
      `${MATURE_FILE} : aucun titre \`###\` ne matche ${titreRe} — le pointeur n'a plus de ` +
        `titre propre, donc plus de section délimitable (D2).`
    ).toBeGreaterThan(-1);
    let fin = lignes.length;
    for (let i = debut + 1; i < lignes.length; i++) {
      if (/^#{1,3}\s/.test(lignes[i])) {
        fin = i;
        break;
      }
    }
    return lignes.slice(debut + 1, fin).filter((l) => l.trim() !== '' && l.trim() !== '---');
  }

  // ⚠️ Mutation-témoin : supprimer un des trois fichiers, le vider, ou lui ôter
  // son titre `##` → rouge.
  for (const { fichier } of FICHIERS_ETAPE) {
    it(`MS1 — ${fichier} existe, n’est pas vide, et s’ouvre sur un titre \`##\``, () => {
      const raw = stepOuEchec(fichier);
      expect(raw.trim().length, `${fichier} est vide.`).toBeGreaterThan(0);
      const premiere = raw.split('\n').find((l) => l.trim() !== '');
      expect(
        /^## \S/.test(premiere ?? ''),
        `${fichier} ne s'ouvre pas sur un titre \`##\` (première ligne non vide : ` +
          `${JSON.stringify(premiere)}) — D1 le prescrit, au modèle des steps/*.md existants.`
      ).toBe(true);
    });
  }

  // ⚠️ Mutations-témoins : retirer le pointeur de l'inventaire → rouge ; inverser la
  // condition du pointeur de challenge en « cas 0 » → rouge.
  for (const { fichier, titreRe, conditionRes } of FICHIERS_ETAPE) {
    it(`MS2 — le pointeur de ${fichier} nomme le fichier et énonce sa condition`, () => {
      const p = platSansGras(pointeurDe(titreRe).join('\n'));
      expect(p, `${MATURE_FILE} : le pointeur de ${fichier} ne nomme pas son chemin.`).toContain(
        fichier
      );
      for (const re of conditionRes) {
        expect(
          re.test(p),
          `${MATURE_FILE} : le pointeur de ${fichier} n'énonce pas sa condition de ` +
            `lecture (${re}). Sans elle, l'orchestrateur lit à tout hasard, ou jamais.`
        ).toBe(true);
      }
    });
  }

  // ⚠️ Mutation-témoin : remettre le template dans le tronc → rouge.
  for (const { fichier, ancreCorps } of FICHIERS_ETAPE) {
    it(`MS3 — l’ancre « ${ancreCorps} » est absente du tronc et présente dans ${fichier}`, () => {
      expect(
        platSansGras(lireOuVide(MATURE_FILE)).includes(ancreCorps),
        `${MATURE_FILE} porte encore l'ancre « ${ancreCorps} » : le corps déplacé est ` +
          `revenu dans le tronc (ou n'en est jamais parti).`
      ).toBe(false);
      expect(
        platSansGras(stepOuEchec(fichier)).includes(ancreCorps),
        `${fichier} ne porte pas l'ancre « ${ancreCorps} » : le corps déplacé n'a pas ` +
          `atterri ici.`
      ).toBe(true);
    });
  }

  // ⚠️ Mutations-témoins : écrire `$HOME/.claude/steps/mature-challenge.md` dans le
  // pointeur → rouge ; retirer « ARRÊTE-TOI » → rouge.
  for (const { fichier, titreRe } of FICHIERS_ETAPE) {
    it(`MS4 — le pointeur de ${fichier} : ARRÊTE-TOI, homedir(), aucun chemin littéral, ≤ 20 lignes`, () => {
      const lignes = pointeurDe(titreRe);
      const p = lignes.join('\n');
      expect(p, `${MATURE_FILE} : le pointeur de ${fichier} ne dit pas quoi faire si la ` +
        `lecture échoue.`).toContain('ARRÊTE-TOI');
      expect(p, `${MATURE_FILE} : le pointeur de ${fichier} ne résout pas le chemin par ` +
        `homedir().`).toContain('homedir()');
      const litteraux = p.match(/(?:\$HOME|~)\/[^\s'"`]*steps\//g) ?? [];
      expect(
        litteraux,
        `${MATURE_FILE} : le pointeur de ${fichier} écrit un chemin littéral vers steps/ ` +
          `(${JSON.stringify(litteraux)}) — \`Read\` n'expanse ni $HOME ni ~.`
      ).toEqual([]);
      expect(
        lignes.length,
        `${MATURE_FILE} : le pointeur de ${fichier} fait ${lignes.length} lignes non ` +
          `vides — ce qui dépasse 20 appartient au fichier d'étape, pas au tronc.`
      ).toBeLessThanOrEqual(20);
    });
  }

  // ⚠️ Mutation-témoin : remettre « (SKILL-99) » dans le titre des conventions → rouge.
  it('MS5 — D4 : l’historique caduc est sorti, les deux conventions restent dans l’Étape 5', () => {
    const tronc = platSansGras(lireOuVide(MATURE_FILE));
    for (const mort of ['désormais caduc', '(SKILL-99)', "Repris d'un skill d'orchestration", 'SKILL-57']) {
      expect(
        tronc.includes(mort),
        `${MATURE_FILE} porte encore « ${mort} » — D4 sort cet historique du tronc.`
      ).toBe(false);
    }
    // Corps de la section, TITRE EXCLU : le titre ne doit pas valoir, à lui seul, preuve.
    const etape5 = platSansGras(corps(sectionOuEchec(lireOuVide(MATURE_FILE), ETAPE_5)));
    expect(etape5, `${MATURE_FILE} § ${ETAPE_5} : la convention « spec livrée » a disparu.`)
      .toContain('Spec livrée = compte rendu daté');
    expect(etape5, `${MATURE_FILE} § ${ETAPE_5} : la convention « fichier de test neuf » a ` +
      `disparu.`).toContain('Fichier de test neuf');
    expect(
      etape5,
      `${MATURE_FILE} § ${ETAPE_5} : la phrase de remplacement de D4 (« leur domicile est ici ») ` +
        `a disparu — le paragraphe « Rien de LA MÉTHODE » perd son objet.`
    ).toContain('leur domicile est ici');
  });

  // ⚠️ Mutation-témoin : retirer le renvoi au Récap de l'un des deux fichiers → rouge.
  for (const fichier of [STEP_CHALLENGE_FILE, STEP_INVENTAIRE_FILE]) {
    it(`MS6 — ${fichier} : « Cette écriture est une mutation » renvoie au Récap avant effets de bord`, () => {
      expect(
        /Cette écriture est une mutation.{0,400}Récap avant effets de bord/i.test(
          platSansGras(stepOuEchec(fichier))
        ),
        `${fichier} : la phrase « Cette écriture est une mutation » ne renvoie plus au ` +
          `« Récap avant effets de bord » — ce que MAT15 gardait dans le tronc.`
      ).toBe(true);
    });
  }

  // ⚠️ Mutation-témoin : retirer la ligne `Étapes lues` du bandeau → rouge.
  it('MS7 — D5 : le bandeau porte une ligne `Étapes lues :`, et la prose qui la règle dit `non lu`', () => {
    const recap = sectionOuEchec(lireOuVide(MATURE_FILE), 'Récap avant effets de bord');
    const blocs = [...recap.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map((m) => m[1]);
    expect(blocs.length, `${MATURE_FILE} § Récap : aucun bloc de code.`).toBeGreaterThan(0);
    expect(
      /^\s*Étapes lues\s*:/m.test(blocs[0]),
      `${MATURE_FILE} § Récap : le bandeau (premier bloc) ne porte pas de ligne ` +
        `\`Étapes lues :\` (D5).`
    ).toBe(true);
    const prose = platSansGras(recap.replace(/```[^\n]*\n[\s\S]*?```/g, ''));
    expect(
      prose.includes('non lu'),
      `${MATURE_FILE} § Récap : la prose qui règle la ligne \`Étapes lues\` ne dit pas ` +
        `qu'un fichier dont la condition tient et qui n'a pas été lu y figure marqué ` +
        `\`non lu\` (D5).`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : remettre la définition de `<CHEMINS_SPECS>` dans le § Substitutions
  // du tronc, ou retirer le paragraphe « Substitutions » d'un fichier d'étape → rouge.
  it('MS8 — D6 : `<CHEMINS_SPECS>` a déménagé, et chaque fichier d’étape porte un paragraphe « Substitutions »', () => {
    const lignes = lireOuVide(MATURE_FILE).split('\n');
    const debut = lignes.findIndex((l) => l.startsWith('**Substitutions**'));
    const fin = lignes.findIndex((l) => l.startsWith('## Pré-requis'));
    expect(debut, `${MATURE_FILE} : le paragraphe \`**Substitutions**\` est introuvable.`)
      .toBeGreaterThan(-1);
    expect(fin).toBeGreaterThan(debut);
    expect(
      lignes.slice(debut, fin).join('\n').includes('`<CHEMINS_SPECS>`'),
      `${MATURE_FILE} § Substitutions définit encore \`<CHEMINS_SPECS>\` : D6 le fait ` +
        `déménager vers ${STEP_CHALLENGE_FILE}, son seul domicile.`
    ).toBe(false);
    for (const { fichier } of FICHIERS_ETAPE) {
      const paragraphes = stepOuEchec(fichier).split(/\r?\n\r?\n/);
      expect(
        paragraphes.some((p) => /substitutions/i.test(p) && /`<[^`>]+>`/.test(p)),
        `${fichier} ne porte aucun paragraphe « Substitutions » qui déclare ses trous ` +
          `(F3 de commands-shape-coherence les exige dans les deux sens).`
      ).toBe(true);
    }
    expect(
      stepOuEchec(STEP_CHALLENGE_FILE).split(/\r?\n\r?\n/).some(
        (p) => /substitutions/i.test(p) && p.includes('`<CHEMINS_SPECS>`')
      ),
      `${STEP_CHALLENGE_FILE} ne définit pas \`<CHEMINS_SPECS>\` : il en est le domicile (D6).`
    ).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// MAT65 (SKILL-179, § Tests 8 à 12) — § Étape 1 lit le champ `freshness` de
// `preflight resolve` (D1) et en tire QUATRE régimes (D2) ; § Récap nomme la
// remise à jour comme l'unique exception à la barrière (D3).
// ---------------------------------------------------------------------------
describe('MAT65 (SKILL-179, § Tests 8 à 12) — fraîcheur de la cible : constat, quatre régimes, exception nommée', () => {
  const TITRE_FRAICHEUR = '### Fraîcheur de la cible';

  // La sous-section `### Fraîcheur de la cible …` de § Étape 1, jusqu'au
  // prochain titre `###`/`##`. Découpe par ancre littérale, sans regex dynamique.
  function fraicheur() {
    const l = etape1().split('\n');
    const debut = l.findIndex((x) => x.startsWith(TITRE_FRAICHEUR));
    expect(
      debut,
      `${MATURE_FILE} § ${ETAPE_1} : aucune sous-section \`${TITRE_FRAICHEUR} …\` — ` +
        `D2 de specs/skill-179.md la prescrit.`
    ).toBeGreaterThan(-1);
    let fin = l.length;
    for (let i = debut + 1; i < l.length; i++) {
      if (/^#{2,3}\s/.test(l[i])) {
        fin = i;
        break;
      }
    }
    return l.slice(debut, fin).join('\n');
  }

  // Les quatre régimes : les puces numérotées `1.`…`4.` de la sous-section, chacune
  // avec ses lignes de continuation (indentées), jusqu'à la puce suivante.
  function regimes() {
    const l = fraicheur().split('\n');
    const idx = l.map((x, i) => (/^\d+\.\s/.test(x) ? i : -1)).filter((i) => i >= 0);
    return idx.map((d, k) => platir(l.slice(d, idx[k + 1] ?? l.length).join('\n')));
  }

  // MAT-F1. Mutation-témoin : déplacer la sous-section APRÈS le bloc de la sonde,
  // ou après `list` → rouge.
  it('MAT-F1 — § Étape 1 lit `freshness` AVANT la sonde, avant `list`, et avant l’Étape 2', () => {
    const raw = lireOuVide(MATURE_FILE);
    const iFresh = raw.indexOf(TITRE_FRAICHEUR);
    const iMono = raw.indexOf('**Un lot est mono-dépôt.**');
    const iSonde = raw.indexOf('node "$SONDE"');
    const iList = raw.indexOf('backlog.mjs" list');
    const iEtape2 = raw.indexOf('## Étape 2 — Escalades d');
    for (const [nom, i] of [
      ['la sous-section de fraîcheur', iFresh],
      ['la phrase « Un lot est mono-dépôt »', iMono],
      ['l’appel `node "$SONDE"`', iSonde],
      ['l’appel `backlog.mjs list`', iList],
      ['le titre de l’Étape 2', iEtape2],
    ]) {
      expect(i, `${MATURE_FILE} : ${nom} est introuvable — l'ancre de MAT-F1 est morte.`)
        .toBeGreaterThan(-1);
    }
    expect(iFresh, 'la fraîcheur se lit APRÈS la résolution mono-dépôt').toBeGreaterThan(iMono);
    expect(iFresh, 'la fraîcheur se lit AVANT la sonde').toBeLessThan(iSonde);
    expect(iFresh, 'la fraîcheur se lit AVANT `list`').toBeLessThan(iList);
    expect(iFresh, 'la fraîcheur se lit AVANT l’Étape 2').toBeLessThan(iEtape2);
    expect(
      fraicheur().includes('freshness') && fraicheur().includes('behindMain'),
      `${MATURE_FILE} § ${ETAPE_1} : la sous-section ne nomme pas le champ \`freshness\` ` +
        `et son sous-champ \`behindMain\`.`
    ).toBe(true);
  });

  // MAT-F2. Mutation-témoin : retirer le prédicat d'un régime (l'égalité
  // RACINE_CIBLE / RACINE_SESSION, le constat `git status --porcelain`, l'outil
  // `Skill`, « une seule fois », le renvoi au régime 3) → rouge.
  it('MAT-F2 — les quatre régimes de D2 sont écrits, chacun avec son prédicat', () => {
    const r = regimes();
    expect(
      r.length,
      `${MATURE_FILE} § ${ETAPE_1} (fraîcheur) : ${r.length} régime(s) numérotés, QUATRE ` +
        `attendus — « et seulement quatre » (D2).`
    ).toBe(4);
    const [r1, r2, r3, r4] = r;
    expect(/behindMain` vaut `0`/.test(r1) && /nominal/.test(r1), 'régime 1 : `behindMain` vaut `0` → nominal').toBe(true);
    expect(r1.includes('`main`'), 'régime 1 : nomme `branch` = `main` comme cas du nominal').toBe(true);

    expect(/behindMain` > 0/.test(r2), 'régime 2 : prédicat `behindMain` > 0').toBe(true);
    expect(
      /`<RACINE_CIBLE>` égale `<RACINE_SESSION>`/.test(r2),
      'régime 2 : l’égalité `<RACINE_CIBLE>` égale `<RACINE_SESSION>`'
    ).toBe(true);
    expect(
      r2.includes('git -C "<RACINE_SESSION>" status --porcelain'),
      'régime 2 : constat d’arbre propre par `git status --porcelain`'
    ).toBe(true);
    expect(/non suivis/.test(r2), 'régime 2 : les fichiers non suivis comptent').toBe(true);
    expect(
      r2.includes('/sync') && /outil `Skill`/.test(r2),
      'régime 2 : `/sync` est invoqué par l’outil `Skill`'
    ).toBe(true);
    expect(/une seule fois/.test(r2), 'régime 2 : `/sync` UNE SEULE fois').toBe(true);
    expect(
      /rejou\w+ `resolve`/.test(r2) && /chaque id du lot/.test(r2),
      'régime 2 : `resolve` rejoué pour chaque id du lot'
    ).toBe(true);
    expect(
      /behindMain` encore > 0/.test(r2) && /régime 3/.test(r2),
      'régime 2 : retard persistant → régime 3'
    ).toBe(true);
    expect(
      /\/sync` s'est arrêté/.test(r2) && /conflit/.test(r2) && /`pull`/.test(r2) && /réseau/.test(r2),
      'régime 2 : `/sync` arrêté (conflit, `pull` refusé, réseau absent) → régime 3'
    ).toBe(true);

    expect(
      /arbre sale/.test(r3) && /distincte de `<RACINE_SESSION>`/.test(r3),
      'régime 3 : arbre sale OU racine cible distincte de la session'
    ).toBe(true);
    expect(
      /anomalie/.test(r3) && /avant toute mutation/.test(r3),
      'régime 3 : anomalie, avant toute mutation du lot'
    ).toBe(true);
    expect(
      r3.includes('git -C "<RACINE_CIBLE>" rebase main') && /`\/sync`/.test(r3),
      'régime 3 : nomme la commande qui remet à jour (`/sync` ou `git -C … rebase main`)'
    ).toBe(true);
    expect(
      /nombre de commits de retard/.test(r3) && /motif/.test(r3),
      'régime 3 : nomme le retard et le motif'
    ).toBe(true);

    expect(/behindMain` vaut `null`/.test(r4), 'régime 4 : `behindMain` vaut `null`').toBe(true);
    expect(
      r4.includes('fraîcheur non constatée (<motif>)'),
      'régime 4 : la ligne `Repo` dit « fraîcheur non constatée (<motif>) »'
    ).toBe(true);
  });

  // MAT-F3. Mutation-témoin : écrire « demande à l'utilisateur » dans le régime 2 → rouge.
  it('MAT-F3 — le régime 2 ne pose aucune question', () => {
    const r2 = regimes()[1] ?? '';
    expect(/Aucune question/.test(r2), 'régime 2 : doit dire « Aucune question »').toBe(true);
    expect(
      /Procéder|demande (à|confirmation)|\(oui \/ non\)|confirmation/i.test(r2),
      'régime 2 : porte une demande — la remise à jour est un geste déterminé, rien n’est à arbitrer'
    ).toBe(false);
  });

  // MAT-F4. Garde de D5 : la table des champs ignorés garde `specOnMain` et
  // `statusGate`, et `freshness` n'y entre PAS (champ distinct). Les tests
  // existants MAT37 / M1 restent verts, NON modifiés.
  // Mutation-témoin : verser `freshness` dans la table des pièges → rouge.
  it('MAT-F4 — `freshness` n’est pas un piège : la table des champs ignorés garde ses lignes, sans lui', () => {
    const raw = lireOuVide(MATURE_FILE);
    const i = raw.indexOf('sont des **pièges**');
    expect(i, `${MATURE_FILE} : l'intitulé de la table des pièges a disparu.`).toBeGreaterThan(-1);
    const fin = raw.indexOf('\n\n###', i);
    const table = raw.slice(i, fin === -1 ? raw.length : fin);
    expect(/^\| `guards\.specOnMain` \|/m.test(table), 'la table garde la ligne `guards.specOnMain`').toBe(true);
    expect(/^\| `guards\.statusGate` \|/m.test(table), 'la table garde la ligne `guards.statusGate`').toBe(true);
    expect(
      /^\| `freshness` \|/m.test(table),
      'la table des pièges porte `freshness` : D5 en fait un champ DISTINCT, lu, jamais ignoré'
    ).toBe(false);
  });

  // MAT-F5. Mutation-témoin : retirer l'exception, ou la ranger comme septième
  // mutation de la liste → rouge.
  it('MAT-F5 — § Récap nomme la remise à jour comme SEULE exception à la barrière, avec `pull` et rebase', () => {
    const brut = corps(sectionOuEchec(lireOuVide(MATURE_FILE), RECAP));
    const s = platir(brut);
    const i = s.search(/seule exception/i);
    expect(
      i,
      `${MATURE_FILE} § ${RECAP} : aucune « seule exception » à la barrière n'est nommée (D3).`
    ).toBeGreaterThan(-1);
    const exception = s.slice(i, i + 1200);
    expect(/rien ne mute avant le bandeau/i.test(s),'la barrière est citée : « rien ne mute avant le bandeau »').toBe(true);
    expect(/`\/sync`/.test(exception), 'l’exception nomme `/sync`').toBe(true);
    expect(/rebase/.test(exception), 'l’exception dit que `/sync` rebase le worktree de session').toBe(true);
    expect(/`pull origin main`/.test(exception), 'l’exception dit le `pull origin main` du checkout principal').toBe(true);
    expect(/réseau/.test(exception), 'l’exception nomme le réseau').toBe(true);
    expect(/aucun fichier du lot/.test(exception), 'l’exception dit qu’elle ne touche aucun fichier du lot').toBe(true);
    const phraseIntro = brut
      .split('\n')
      .find((l) => /mutations?\*{0,2} que la suite produira/i.test(l));
    expect(/six/i.test(phraseIntro ?? ''), 'la liste des mutations du lot reste à SIX').toBe(true);
    expect(
      brut.split('\n').filter((l) => /^\d+\.\s/.test(l)).length,
      'la liste numérotée ne gagne pas de septième item'
    ).toBe(6);
  });

  // MAT-F6 (reprise de revue, finding 1). Un conflit de `/sync` laisse le worktree
  // de session EN REBASE EN COURS (fichiers `UU`) : ni `/sync` (arbre non propre)
  // ni `git rebase main` (« already a rebase-merge directory ») ne s'y appliquent.
  // Le régime 3 doit nommer cet état et le vrai geste ; et « aucun fichier du lot »
  // ne peut pas être absolu quand un conflit y laisse des marqueurs.
  // Mutation-témoin : retirer le cas « rebase en cours » du régime 3 → rouge.
  it('MAT-F6 — le régime 3 nomme le worktree resté en rebase en cours après un conflit, et son geste', () => {
    const r3 = regimes()[2] ?? '';
    expect(/rebase en cours/.test(r3), 'régime 3 : nomme l’état « rebase en cours »').toBe(true);
    expect(
      /git rebase --continue/.test(r3) && /git rebase --abort/.test(r3),
      'régime 3 : nomme le geste réel (`git rebase --continue` / `git rebase --abort`)'
    ).toBe(true);
    expect(
      /already a rebase-merge directory/.test(r3),
      'régime 3 : dit que `git rebase main` échoue dans cet état (« already a rebase-merge directory »)'
    ).toBe(true);
    const s = platir(corps(sectionOuEchec(lireOuVide(MATURE_FILE), RECAP)));
    const i = s.search(/seule exception/i);
    expect(i).toBeGreaterThan(-1);
    const exception = s.slice(i, i + 1600);
    expect(
      /aucun fichier du lot/.test(exception) && /marqueurs/.test(exception) && /régime 3/.test(exception),
      'l’exception D3 ne dit pas « aucun fichier du lot » en absolu : un conflit y laisse des marqueurs (régime 3)'
    ).toBe(true);
  });

  // MAT-F7 (finding 2). `freshness` ne distingue pas « git muet » de « aucune
  // branche main locale » : le motif du régime 4 est donc une formule FIXE qui dit
  // les deux, que l'orchestrateur recopie sans deviner ni relancer git.
  // Mutation-témoin : retirer l'une des deux causes de la formule → rouge.
  it('MAT-F7 — le motif du régime 4 est une formule fixe qui couvre les deux causes sans les départager', () => {
    const r4 = regimes()[3] ?? '';
    expect(
      /git n'a pas rendu de distance à `main`/.test(r4),
      'régime 4 : la formule fixe du motif manque'
    ).toBe(true);
    expect(
      /git muet/.test(r4) && /aucune branche `main` locale/.test(r4),
      'régime 4 : la formule couvre « git muet » ET « aucune branche `main` locale »'
    ).toBe(true);
    expect(
      /ne distingue pas/.test(r4) && /ne relance pas git/.test(r4),
      'régime 4 : dit que `freshness` ne distingue pas les causes et que l’orchestrateur ne relance pas git'
    ).toBe(true);
  });

  // MAT-F8 (finding 3). La barrière est énoncée à trois endroits ; l'exception D3
  // doit être portée par les deux autres énoncés absolus (§ Arguments, ouverture du
  // § Récap), sinon le skill se contredit.
  // Mutation-témoin : retirer la mention d'exception de l'un des deux → rouge.
  it('MAT-F8 — les énoncés absolus de la barrière (§ Arguments, ouverture du § Récap) portent l’exception D3', () => {
    const args = platir(sectionOuEchec(lireOuVide(MATURE_FILE), 'Arguments'));
    const iArgs = args.search(/ne mute rien avant le \*{0,2}rendu du bandeau/);
    expect(iArgs, '§ Arguments : l’énoncé « ne mute rien avant le rendu du bandeau » a disparu').toBeGreaterThan(-1);
    expect(
      /remise à jour du régime 2/.test(args.slice(iArgs, iArgs + 400)),
      '§ Arguments : l’énoncé absolu ne porte pas l’exception de la remise à jour du régime 2'
    ).toBe(true);
    const recap = platir(sectionOuEchec(lireOuVide(MATURE_FILE), RECAP));
    const iRecap = recap.search(/avant la première mutation, quelle qu'elle soit/);
    expect(iRecap, '§ Récap : l’énoncé « avant la première mutation, quelle qu’elle soit » a disparu').toBeGreaterThan(-1);
    expect(
      /remise à jour du régime 2/.test(recap.slice(iRecap, iRecap + 500)),
      '§ Récap (ouverture) : l’énoncé absolu ne porte pas l’exception de la remise à jour du régime 2'
    ).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// MAT66 (SKILL-237, specs/skill-237.md, § Tests 1 à 8) — les avertissements que le
// durcissement du CLI (BLG-18, BLG-19, BLG-20) a rendus caducs sont retirés de
// /mature et de /backlog, et les branchements passent sur le code de sortie.
//
// Chaque section est lue SANS sa ligne de titre (règle de
// `assertion-fenetre-coherence.test.js`) : le titre ne satisfait aucune locution.
// ---------------------------------------------------------------------------
// `corps()` (défini plus haut, retrait de la ligne de titre) est le seul nom que le
// détecteur de `assertion-fenetre-coherence.test.js` reconnaît comme tel.
describe('MAT66 (SKILL-237) — le CLI durci dispense /mature de ses avertissements', () => {
  const corpsDe = (titre) => corps(sectionOuEchec(lireOuVide(MATURE_FILE), titre));

  // 1. Mutations-témoins : rétablir « toujours en exit 0 » → rouge ; retirer la
  // puce « code non nul » → rouge.
  it('§ Étape 2 branche sur le code de sortie, puis sur la sortie', () => {
    const s = corpsDe("Étape 2 — Escalades d'abord");
    const plat = platir(s);
    expect(plat.includes('toujours en exit 0'), 'Étape 2 : « toujours en exit 0 » est faux depuis BLG-18').toBe(false);
    expect(plat.includes("malgré l'exit 0"), "Étape 2 : « malgré l'exit 0 » est faux depuis BLG-18").toBe(false);
    const puce = s.split('\n').some((l) => l.startsWith('- ') && l.includes('non nul') && l.includes('**stopper**'));
    expect(puce, 'Étape 2 : aucune puce unique ne porte `non nul` ET `**stopper**`').toBe(true);
    expect(s.includes('aucune escalade ouverte.'), 'Étape 2 : « aucune escalade ouverte. » a disparu').toBe(true);
  });

  // 2. Mutations-témoins : rétablir « sans rien valider » → rouge ; déplacer la
  // prose `--by-repo` après la seconde commande → rouge.
  it('§ Étape 4 ne dit plus que `--by` n’est pas validé, et nomme `--by-repo` entre les deux commandes', () => {
    const s = corpsDe('Étape 4 — Gate de fermeture');
    const plat = platir(s);
    expect(plat.includes('sans rien valider'), 'Étape 4 : « sans rien valider » est faux depuis BLG-19').toBe(false);
    expect(plat.includes('sans validation'), 'Étape 4 : « sans validation » est faux depuis BLG-19').toBe(false);
    const re = /backlog\.mjs"?\s+escalations close/g;
    const m1 = re.exec(s);
    const m2 = re.exec(s);
    expect(m1 && m2, 'Étape 4 : deux commandes `escalations close` attendues').toBeTruthy();
    const fin1 = s.indexOf('```', m1.index) + 3;
    const debut2 = s.lastIndexOf('```bash', m2.index);
    expect(fin1 > 2 && debut2 > fin1, 'Étape 4 : blocs de commande introuvables').toBe(true);
    expect(
      s.slice(fin1, debut2).includes('--by-repo "<DEPOT_TRAITANT>"'),
      'Étape 4 : la prose entre les deux commandes ne prescrit pas `--by-repo "<DEPOT_TRAITANT>"`'
    ).toBe(true);
  });

  // 3. Mutation-témoin : ajouter une troisième commande avec `--by-repo` → rouge
  // (assertion existante de MAT50, « la PREMIÈRE … la SECONDE porte `--on-site` »).

  // 4. Mutations-témoins : retirer la déclaration → rouge ; rétablir la phrase → rouge.
  it('§ Substitutions déclare `<DEPOT_TRAITANT>` et ne dit plus « n’en rejette aucun »', () => {
    const raw = lireOuVide(MATURE_FILE);
    const fin = raw.indexOf('\n## Pré-requis');
    expect(fin, 'Pré-requis introuvable').toBeGreaterThan(-1);
    const sub = platir(corps(raw.slice(0, fin)));
    expect(sub.includes('<DEPOT_TRAITANT>'), '§ Substitutions ne déclare pas <DEPOT_TRAITANT>').toBe(true);
    expect(sub.includes("n'en rejette aucun"), '§ Substitutions : « n\'en rejette aucun » est faux depuis BLG-19').toBe(false);
  });

  // 5. Mutations-témoins : rétablir la phrase → rouge ; retirer `anomalie` de la
  // conduite → rouge.
  it('§ Étape 5 ne dit plus « rien en aval » ; § Étape 6 traite le refus de placeholder en anomalie', () => {
    expect(
      platir(corpsDe('Étape 5 — Maturer')).includes('rien en aval ne le'),
      'Étape 5 : « rien en aval ne le rattrape » est faux depuis BLG-20'
    ).toBe(false);
    const para = corpsDe('Étape 6 — Poser le triplet')
      .split(/\n\s*\n/)
      .some((p) => p.includes('placeholder') && p.includes('anomalie') && p.includes('/mature'));
    expect(para, 'Étape 6 : aucun paragraphe ne porte `placeholder`, `anomalie` et `/mature`').toBe(true);
  });

  // 6. Mutation-témoin : chercher une ancre absente → rouge.
  it(`${BUNDLE_FILE} porte les ancres de vie du durcissement (by-repo, placeholder, dossier courant)`, () => {
    const b = bundle();
    for (const ancre of ['by-repo', 'encore au placeholder','dossier courant']) {
      expect(b.includes(ancre), `${BUNDLE_FILE} ne porte plus « ${ancre} » — MAT66 est morte`).toBe(true);
    }
  });

  // 7. Mutation-témoin : rétablir le motif « … malgré l'exit 0 » → rouge.
  it('le registre des points d’arrêt ne motive plus l’Étape 2 par `exit 0`', () => {
    const reg = JSON.parse(lireOuVide('tools/sdd/points-d-arret.json'));
    const entree = reg.points.find(
      (e) => e.fichier === MATURE_FILE && e.section.includes('Étape 2 — Escalades d\'abord')
    );
    expect(entree, "registre : l'entrée § Étape 2 de commands/mature.md a disparu").toBeDefined();
    expect(entree.motif.includes('exit 0'), 'registre : le motif de § Étape 2 cite encore `exit 0`').toBe(false);
  });

  // 8. Mutation-témoin : retirer la conduite → rouge.
  it('commands/backlog.md nomme le code 1 d’`escalations` et la conduite sur le refus de placeholder', () => {
    const raw = platir(lireOuVide(BACKLOG_FILE));
    expect(
      /escalations[^.]{0,200}code 1|code 1[^.]{0,200}escalations/.test(raw),
      'backlog.md : le code 1 d’`escalations` hors projet n’est pas nommé'
    ).toBe(true);
    const para = lireOuVide(BACKLOG_FILE)
      .split(/\n\s*\n|\n(?=- )/)
      .some((p) => p.includes('placeholder') && p.includes('mature') && p.includes('/mature'));
    expect(para, 'backlog.md : aucune conduite sur le refus de placeholder de `mature`').toBe(true);
  });
});
