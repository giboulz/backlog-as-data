// Cohérence — LE TEXTE DE RÉFÉRENCE SORTI DU SKILL (SKILL-170, specs/skill-170.md)
//
// `commands/sdd-run-ticket.md` est réinjecté à chaque ticket par `/sdd-run-lot`
// (invocation par l'outil `Skill`). Deux de ses sections n'étaient jamais
// exécutées — de l'explication : `## Cas d'usage typique` et
// `## Note sur les agents parallèles` (avec sa `### Doctrine de frontière de
// session`). Elles vivent désormais dans `docs/sdd-run-ticket.md`, que AUCUN
// cycle ne charge ; le skill ne garde qu'une section `## Référence hors du
// skill` de quatre lignes.
//
// ⚠️ Chaque cas porte en commentaire sa mutation-témoin. Les ancres sont
// déclarées ICI, en dur, jamais dérivées du fichier contrôlé.

import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractSection, readNormalized } from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const SKILL = 'commands/sdd-run-ticket.md';
const DOC = 'docs/sdd-run-ticket.md';
const LOT = 'commands/sdd-run-lot.md';

const readSkill = () => readNormalized(REPO_ROOT, SKILL);
const readDoc = () => readNormalized(REPO_ROOT, DOC);
const readLot = () => readNormalized(REPO_ROOT, LOT);

/** Vrai si une LIGNE du texte commence par `titre` (ancre de début de ligne). */
const aTitre = (raw, titre) => raw.split('\n').some((l) => l.startsWith(titre));

const TITRES_DEPLACES = [
  "## Cas d'usage typique",
  '## Note sur les agents parallèles',
  '### Doctrine de frontière de session',
];

// Ancre du corps déplacé, unique dans le skill d'avant (`grep -c 97cfdd24
// commands/sdd-run-ticket.md` rendait 1 à l'écriture) : l'identifiant de la
// session du tableau « motif mesuré » de la Doctrine.
const ANCRE_CORPS = '97cfdd24';

describe('SKILL-170 — le texte de référence a un domicile hors du skill', () => {
  // Cas 1. Mutation : supprimer l'un des trois titres de docs/ → rouge.
  for (const titre of TITRES_DEPLACES) {
    it(`${DOC} porte « ${titre} »`, () => {
      expect(
        aTitre(readDoc(), titre),
        `${DOC} ne porte plus « ${titre} » — le texte sorti du skill a été perdu ` +
          `au lieu d'être rangé.`
      ).toBe(true);
    });
  }

  // Cas 2. Mutation : remettre l'un de ces titres (ou la Variante) dans le
  // skill → rouge.
  for (const titre of [...TITRES_DEPLACES, '### Variante cross-repo']) {
    it(`${SKILL} ne porte plus « ${titre} »`, () => {
      expect(
        aTitre(readSkill(), titre),
        `${SKILL} porte de nouveau « ${titre} » — le texte de référence est ` +
          `revenu dans un skill que /sdd-run-lot réinjecte à chaque ticket.`
      ).toBe(false);
    });
  }

  // Cas 3. Mutations : retirer le chemin → rouge ; ajouter une 5ᵉ ligne → rouge.
  it(`${SKILL} porte « ## Référence hors du skill », qui nomme ${DOC}, en ≤ 4 lignes non vides`, () => {
    const section = extractSection(readSkill(), /^## Référence hors du skill/);
    expect(section, `${SKILL} n'a pas de section « ## Référence hors du skill ».`).not.toBeNull();
    expect(
      section.includes('$HOME/.claude/docs/sdd-run-ticket.md'),
      `${SKILL} § Référence hors du skill ne nomme pas $HOME/.claude/docs/sdd-run-ticket.md.`
    ).toBe(true);
    // Le séparateur `---` qui précède la section suivante n'est pas du texte.
    const lignes = section.split('\n').filter((l) => l.trim() !== '' && l.trim() !== '---');
    expect(
      lignes.length,
      `${SKILL} § Référence hors du skill fait ${lignes.length} lignes non vides ` +
        `(max 4) : ce qui dépasse appartient à ${DOC}.`
    ).toBeLessThanOrEqual(4);
  });

  // Cas 4. Mutation : retirer la phrase de renvoi (D3) → rouge.
  it(`${DOC} renvoie l'exemple cross-repo à steps/cross-repo.md, § « Variante cross-repo »`, () => {
    const doc = readDoc();
    const ligne = doc
      .split('\n')
      .find((l) => l.includes('steps/cross-repo.md') && l.includes('Variante cross-repo'));
    expect(
      ligne,
      `${DOC} ne renvoie plus l'exemple cross-repo à steps/cross-repo.md, § ` +
        `« Variante cross-repo » (D3) — le pointeur n'est pas recopié, une ligne suffit.`
    ).toBeDefined();
  });

  // Cas 5. Mutation : restaurer l'ancien renvoi du § Compaction → rouge.
  it(`${LOT} situe la Doctrine dans ${DOC}, jamais dans ${SKILL}`, () => {
    const lot = readLot();
    expect(lot.includes(`\`${DOC}\`, § Doctrine de frontière de session`)).toBe(true);
    const fautives = lot
      .split('\n')
      .map((l, i) => ({ l, i }))
      .filter(({ l }) => l.includes('frontière de session') && l.includes(SKILL));
    expect(
      fautives.map(({ i }) => i + 1),
      `${LOT} : ligne(s) qui situent encore la Doctrine dans ${SKILL}.`
    ).toEqual([]);
    // Le renvoi du § Compaction coupe sa phrase sur deux lignes : on le
    // cherche aplati.
    const plat = lot.replace(/\s+/g, ' ');
    expect(plat).not.toMatch(/Doctrine de frontière de session de `commands\/sdd-run-ticket\.md`/);
    expect(plat).toMatch(/Doctrine de frontière de session de `docs\/sdd-run-ticket\.md`/);
  });

  // Cas 6. Mutation : recopier l'ancre dans le skill → rouge.
  it(`l'ancre « ${ANCRE_CORPS} » du corps déplacé est absente du skill et présente dans ${DOC}`, () => {
    expect(readSkill().includes(ANCRE_CORPS), `${SKILL} contient de nouveau « ${ANCRE_CORPS} ».`).toBe(
      false
    );
    expect(readDoc().includes(ANCRE_CORPS), `${DOC} ne contient pas « ${ANCRE_CORPS} ».`).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// SKILL-172 (specs/skill-172.md) — l'ARGUMENTAIRE des §§ 6.6 et 6.8 sorti du
// skill. Même sujet que ci-dessus : du texte qui ne prescrit rien quitte le
// skill (réinjecté à chaque ticket) pour `docs/sdd-run-ticket.md`.
// Comparaisons sur le texte APLATI (espaces et sauts de ligne fusionnés) : une
// ancre peut tenir sur deux lignes. Ancres déclarées ICI, en dur.
// ---------------------------------------------------------------------------

const plat = (s) => s.replace(/\s+/g, ' ');

// Ancres des passages déplacés (Mn de l'inventaire), chacune UNIQUE dans le
// skill aplati d'avant le déplacement (constaté à l'écriture du test).
// D4 : une ancre dont le passage est remis dans le skill sort de cette liste.
// Repli D4 appliqué : M3 gardé (rouge sur `dispositions-control-coherence.test.js:933`)
// et M11 gardé (rouge sur `session-boundary-coherence.test.js:241`) — leurs ancres
// `Les deux seules préconditions écrites` et `relevé AVANT le rebase` sont sorties.
const ANCRES_DEPLACEES = [
  ['M1', 'pas une préférence de lecture'],
  ['M2', 'Un gabarit qui les alignerait'],
  ['M4', 'ne laisserait aucune trace'],
  ['M5', 'Le défaut explicite est le garde-fou'],
  ['M6', 'la disposition mensongère la plus facile'],
  ['M7', 'ne porte le bon commit que par coïncidence'],
  ['M8', 'jamais une ligne **mensongère**'],
  ['M9', 'ce geste est-il vraiment conventionnel'],
  ['M10', 'la coercition que tout ce dispositif refuse'],
  ['M12', 'près de la moitié'],
  ['M13', 'faux pour toujours'],
  ['M14', "L'absence de mesure est une mesure"],
  ['M15', 'le registre inventé'],
  ['M16', '10 à 15 sessions'],
  ['M17', 'biaiserait'],
];

describe('SKILL-172 — le motif des règles des Étapes 6.6 et 6.8 a un domicile hors du skill', () => {
  // Cas 7. Mutation : retirer l'un des trois titres de docs/ → rouge.
  it(`${DOC} porte les trois titres des motifs, dans l'ordre, après la Doctrine`, () => {
    const titres = [
      '### Doctrine de frontière de session',
      '## Motifs des règles — Étapes 6.6 et 6.8',
      '### Étape 6.6',
      '### Étape 6.8',
    ];
    const lignes = readDoc().split('\n');
    const idx = titres.map((t) => lignes.findIndex((l) => l.startsWith(t) && (t !== '### Étape 6.6' || l.trim() === t)));
    expect(idx.every((i) => i >= 0), `${DOC} : titre manquant parmi ${titres.join(' | ')} (${idx})`).toBe(true);
    expect(idx, `${DOC} : titres hors ordre`).toEqual([...idx].sort((a, b) => a - b));
  });

  // Cas 8. Mutations : recopier une ancre dans le skill → rouge ; la retirer
  // de docs/ → rouge.
  for (const [id, ancre] of ANCRES_DEPLACEES) {
    it(`${id} — « ${ancre} » est absente du skill et présente dans ${DOC}`, () => {
      expect(plat(readSkill()).includes(ancre), `${SKILL} contient de nouveau « ${ancre} » (${id}).`).toBe(false);
      expect(plat(readDoc()).includes(ancre), `${DOC} ne contient pas « ${ancre} » (${id}).`).toBe(true);
    });
  }

  // Cas 9. Mutation : retirer l'une de ces règles du skill → rouge.
  // SKILL-235 (D3) : la règle des guillemets simples autour de `--finding` et
  // de l'apostrophe typographique disparaît avec son risque — les findings
  // passent par un fichier JSON écrit par l'outil `Write`. Ses deux ancres
  // sont remplacées par celles de la règle qui lui succède ; le motif (M12,
  // « près de la moitié ») reste dans docs/, rattaché à la nouvelle règle.
  const GARDEES = [
    [/^## Étape 6\.6 — Registre de revue/, ['croisé exprès', 'pas sur la pointe',
      "Le déclenchement de l'Étape 6.6.5 qui s'ensuit est **voulu**"]],
    [/^## Étape 6\.8 — Mesure/, ['severity: null', "par l'outil `Write`", 'jamais assemblé en shell']],
  ];
  for (const [re, ancres] of GARDEES) {
    for (const ancre of ancres) {
      it(`${SKILL} ${re.source.slice(1, 25)}… garde « ${ancre} »`, () => {
        const section = extractSection(readSkill(), re);
        expect(section, `${SKILL} : section introuvable (${re}).`).not.toBeNull();
        expect(plat(section).includes(ancre), `${SKILL} a perdu la règle gardée « ${ancre} ».`).toBe(true);
      });
    }
  }

  // Cas 10. Mutation : retirer la mention de 6.6 ou de 6.8 → rouge.
  it(`${SKILL} § Référence hors du skill mentionne 6.6 et 6.8`, () => {
    const section = extractSection(readSkill(), /^## Référence hors du skill/);
    expect(section).not.toBeNull();
    expect(section.includes('6.6'), 'la mention de 6.6 manque').toBe(true);
    expect(section.includes('6.8'), 'la mention de 6.8 manque').toBe(true);
  });
});

// ---------------------------------------------------------------------------
// SKILL-174 (specs/skill-174.md) — l'ARGUMENTAIRE de la sonde, de l'Étape 4 et
// du récap de `commands/mature.md` sorti du skill vers `docs/mature.md`. Même
// méthode que SKILL-172. Comparaisons sur le texte APLATI ; ancres en dur.
// ---------------------------------------------------------------------------

const SKILL_MAT = 'commands/mature.md';
const DOC_MAT = 'docs/mature.md';
const readSkillMat = () => readNormalized(REPO_ROOT, SKILL_MAT);
const readDocMat = () => readNormalized(REPO_ROOT, DOC_MAT);

// Ancres des passages déplacés (Mn), chacune UNIQUE dans le skill aplati d'avant
// le déplacement. D4 : une ancre dont le passage est remis dans le skill sort
// de cette liste.
// SKILL-178 (D7) : M2 (« faux porteur ») et M6 (« le CLI lui-même lit ») sortent de
// cette liste — l'ancrage du motif et la lecture de l'`id:` du porteur ne sont
// plus énoncés par le skill, ils sont PORTÉS par `tools/sdd/sonde-porteurs.mjs`
// (gardés par SP6 et SP8 de `sonde-porteurs-coherence.test.js`) ; leur motif n'a
// plus de prose à justifier, et `docs/mature.md` ne le cite plus.
const ANCRES_MATURE = [
  ['M1', 'doublement échappée'],
  ['M3', "s'éteindraient en silence"],
  ['M4', 'insensible aux cycles'],
  ['M5', 'précisément pas le maillon'],
  ['M7', 'état de conviction'],
  ['M8', 'traité par lui-même'],
  ['M9', 'écrite en dernier'],
  ['M10', 'ne protège de rien'],
  ['M11', 'un seul tour d\'agent'],
  ['M12', 'reste vrai même pour un effet de bord'],
  ['M13', 're-choisi trois fois'],
  ['M14', 'vraies séparément et fausses ensemble'],
  ['M15', 'indétermination coûteuse'],
  ['M16', 'laissé sale'],
];

describe('SKILL-174 — le motif des règles de la sonde, de l\'Étape 4 et du récap a un domicile hors du skill', () => {
  // Cas 1. Mutation : retirer un titre de docs/mature.md → rouge.
  it(`${DOC_MAT} porte les titres des motifs, dans l'ordre`, () => {
    const titres = [
      '# Référence de /mature — hors du skill',
      '## Motifs des règles — sonde, Étape 4 et récap',
      "### Sonde d'origine et de profondeur",
      '### Étape 4 — Gate de fermeture',
      '### Récap avant effets de bord',
    ];
    const lignes = readDocMat().split('\n');
    const idx = titres.map((t) => lignes.findIndex((l) => l.trim() === t));
    expect(idx.every((i) => i >= 0), `${DOC_MAT} : titre manquant parmi ${titres.join(' | ')} (${idx})`).toBe(true);
    expect(idx, `${DOC_MAT} : titres hors ordre`).toEqual([...idx].sort((a, b) => a - b));
  });

  // Cas 2. Mutations : recopier une ancre dans le skill → rouge ; la retirer
  // de docs/ → rouge.
  for (const [id, ancre] of ANCRES_MATURE) {
    it(`${id} — « ${ancre} » est absente du skill et présente dans ${DOC_MAT}`, () => {
      expect(plat(readSkillMat()).includes(ancre), `${SKILL_MAT} contient de nouveau « ${ancre} » (${id}).`).toBe(false);
      expect(plat(readDocMat()).includes(ancre), `${DOC_MAT} ne contient pas « ${ancre} » (${id}).`).toBe(true);
    });
  }

  // Cas 3. Mutation : retirer l'une de ces règles du skill → rouge.
  // SKILL-178 (D6) : « littéral de regex… jamais en chaîne passée à `new RegExp` »,
  // « jamais une sous-chaîne » et « jamais déduit du nom de fichier » ne sont plus
  // des règles du skill — le script les porte, SP6 et SP8 les gardent.
  // SKILL-236 (D4) : « **Ce qu'« oui » autorise, signal par signal** » sort de la
  // liste — la gate du § Récap a disparu avec elle ; son motif (M15) reste
  // dans docs/mature.md, sous bandeau de supersession.
  const REGLES_GARDEES = [
    '--by-repo "<DEPOT_TRAITANT>"',
    'Ce n\'est **pas** un sixième régime',
    'Elle s\'affiche **avant la première mutation, quelle qu\'elle soit**',
  ];
  for (const regle of REGLES_GARDEES) {
    it(`${SKILL_MAT} garde la règle « ${regle} »`, () => {
      expect(plat(readSkillMat()).includes(regle), `${SKILL_MAT} a perdu la règle gardée « ${regle} ».`).toBe(true);
    });
  }

  // Cas 4. Mutations : retirer le chemin → rouge ; ajouter une 5ᵉ ligne → rouge.
  it(`${SKILL_MAT} porte « ## Référence hors du skill », qui nomme ${DOC_MAT}, en ≤ 4 lignes non vides`, () => {
    const section = extractSection(readSkillMat(), /^## Référence hors du skill/);
    expect(section, `${SKILL_MAT} n'a pas de section « ## Référence hors du skill ».`).not.toBeNull();
    expect(
      section.includes('$HOME/.claude/docs/mature.md'),
      `${SKILL_MAT} § Référence hors du skill ne nomme pas $HOME/.claude/docs/mature.md.`
    ).toBe(true);
    const lignes = section.split('\n').filter((l) => l.trim() !== '' && l.trim() !== '---');
    expect(
      lignes.length,
      `${SKILL_MAT} § Référence hors du skill fait ${lignes.length} lignes non vides (max 4).`
    ).toBeLessThanOrEqual(4);
  });
});
