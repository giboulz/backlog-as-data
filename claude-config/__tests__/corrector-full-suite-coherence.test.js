// SKILL-181 — la suite COMPLÈTE est rejouée sur le SHA livré avant l'intégration
// (specs/skill-181.md, § Tests, cas CFS1 à CFS5).
//
// Contexte (specs/skill-181.md § Problème) : après un finding de la gate, le
// correcteur neuf de l'Étape 6.5 ne rejouait qu'une partie de la suite, et
// l'orchestrateur intégrait sur `main` sans que la suite complète ait tourné sur
// le SHA livré — ni `/sdd-run-ticket` ni `/send` ne l'exigeaient. Le ticket
// répartit le dispositif :
//   - les deux modes d'emploi du correcteur prescrivent la suite complète et la
//     ligne `Suite complète :` (D1, D2 — gardés par impl-fix-wiring-coherence,
//     IF-S1 et IF-S2) ;
//   - CE fichier garde la moitié ORCHESTRATEUR : le bloc d'appel (CFS1), le
//     constat avant le rebase (D3, CFS2), le constat après le rebase (D4, CFS3),
//     l'immuabilité de `/send` (D5, CFS4) et le classement des deux arrêts
//     « rouge » (CFS5).
//
// ⚠️ Nommé d'après son SUJET (la suite complète rejouée par le correcteur et
// constatée par l'orchestrateur), pas d'après le ticket — convention de ce dépôt.
//
// ⚠️ D3 du dépôt : toute liste de contrôle (ancres, locutions) est DÉCLARÉE ICI,
// jamais lue de la source qu'elle contrôle.
//
// ⚠️ Chaque assertion porte en commentaire la MUTATION qui doit la faire rougir.
// Prose enroulée à la main dans ce dépôt : `platir` avant toute recherche de
// locution (jamais sur une assertion de structure de lignes).

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import {
  readNormalized,
  extractBlockAfterMarker,
  extractSection,
  sectionEntre,
  platir,
} from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const SDD_FILE = 'commands/sdd-run-ticket.md';
const SEND_FILE = 'commands/send.md';
const ARRETS_FILE = 'tools/sdd/points-d-arret.json';
const FIX_MARKER = '<!-- APPEL:impl-fix -->';

const read = (rel) => readNormalized(REPO_ROOT, rel);
const readSkill = () => read(SDD_FILE);

// Retire la ligne de titre : un titre ne doit pas satisfaire seul une assertion
// (assertion-fenetre-coherence.test.js).
const corps = (s) => s.split('\n').slice(1).join('\n');

// D3 : entre la fin de l'Étape 6.6.5 et le début de l'Étape 6.7.
const constatAvantRebase = () =>
  platir(corps(sectionEntre(readSkill(), '## Étape 6.6.5', '## Étape 6.7', SDD_FILE)));
// D4 : dans l'Étape 6.7 — depuis SKILL-233, la re-vérification de send.mjs ;
// TITRE_D4 n'est plus qu'une ancre ABSENTE (la sous-section manuelle supprimée).
const etape67 = () => corps(sectionEntre(readSkill(), '## Étape 6.7', '## Étape 6.8', SDD_FILE));
const TITRE_D4 = "### Le constat de la suite complète APRÈS le rebase de `/send`, avant son fast-forward";

// ============================================================================
// CFS1 — le bloc d'appel du correcteur dit « relance la suite complète ».
// ============================================================================

describe('SKILL-181 — CFS1. Le bloc `APPEL:impl-fix` demande la suite complète', () => {
  const bloc = () => {
    const b = extractBlockAfterMarker(readSkill(), FIX_MARKER);
    expect(b, `${SDD_FILE} : ${FIX_MARKER} introuvable.`).not.toBeNull();
    return platir(b);
  };

  // ⚠️ Mutation : retirer « relance la suite complète » du bloc → rouge. Le bloc
  // d'appel est lu AVANT le mode d'emploi (C33) : une formule partielle ici
  // l'emporte dans l'esprit du correcteur sur la prescription de son fichier.
  it('le bloc dit « relance la suite complète »', () => {
    expect(
      bloc().includes('relance la suite complète'),
      `${SDD_FILE} : le bloc ${FIX_MARKER} ne dit plus « relance la suite complète ».`
    ).toBe(true);
  });

  // ⚠️ Mutation : rétablir « relance tests + typecheck » → rouge. C'est l'état
  // d'AVANT ce ticket.
  it('le bloc ne dit plus « relance tests + typecheck »', () => {
    expect(
      bloc().includes('relance tests + typecheck'),
      `${SDD_FILE} : le bloc ${FIX_MARKER} porte encore « relance tests + typecheck ».`
    ).toBe(false);
  });
});

// ============================================================================
// CFS2 — le constat de l'orchestrateur, avant le rebase (D3).
// ============================================================================

describe('SKILL-181 — CFS2. Le constat D3 entre la fin de 6.6.5 et le début de 6.7', () => {
  // ⚠️ Mutation : retirer le titre `## Étape 6.6.6` ou le déplacer après 6.7 →
  // rouge. Le constat se joue AVANT le rebase de `/send`, escalades écrites.
  it('une section dédiée précède « Étape 6.7 » et suit « Étape 6.6.5 »', () => {
    const raw = readSkill();
    const i665 = raw.indexOf('## Étape 6.6.5');
    const i666 = raw.indexOf('## Étape 6.6.6');
    const i67 = raw.indexOf('## Étape 6.7');
    expect(i666, `${SDD_FILE} : « ## Étape 6.6.6 » introuvable.`).toBeGreaterThan(i665);
    expect(i666).toBeLessThan(i67);
  });

  // ⚠️ Mutation : retirer « une seule des deux … partielle » → rouge (C34).
  it('« une seule des deux » commandes est une ligne partielle', () => {
    const t = constatAvantRebase();
    expect(/une seule des deux/.test(t), `${SDD_FILE} : « une seule des deux » a disparu.`).toBe(true);
    expect(/\*\*partielle\*\*/.test(t), `${SDD_FILE} : « partielle » n'est plus défini.`).toBe(true);
  });

  // ⚠️ Mutation : retirer la branche « complète au bon sha → suite » → rouge.
  it('branche 1 : ligne complète au bon `<sha>` → suite', () => {
    const t = constatAvantRebase();
    expect(
      t.includes('`<sha>` égal au HEAD du worktree'),
      `${SDD_FILE} : la branche « ligne complète, <sha> égal au HEAD » a disparu.`
    ).toBe(true);
    expect(/→ suite : va en 6\.7/.test(t), `${SDD_FILE} : la branche 1 ne conclut plus par « suite ».`).toBe(true);
  });

  // ⚠️ Mutation (témoin du ticket) : supprimer la branche « absente/partielle »
  // → rouge. C'est celle qui rattrape le défaut constaté.
  it('branche 2 : ligne absente, partielle ou autre `<sha>` → l’orchestrateur rejoue lui-même, dans le worktree', () => {
    const t = constatAvantRebase();
    expect(
      t.includes('ligne absente, partielle, ou `<sha>` différent du HEAD'),
      `${SDD_FILE} : la branche « absente, partielle, ou <sha> différent » a disparu.`
    ).toBe(true);
    expect(/joue \*\*toi-même\*\*/.test(t), `${SDD_FILE} : « joue toi-même » a disparu.`).toBe(true);
    expect(
      t.includes("dans le worktree de l'implémenteur"),
      `${SDD_FILE} : la branche 2 ne dit plus de rejouer dans le worktree de l'implémenteur.`
    ).toBe(true);
    expect(
      t.includes('un commit d’escalade de 6.6.5 compris') || t.includes("un commit d'escalade de 6.6.5 compris"),
      `${SDD_FILE} : le commit d'escalade de 6.6.5 n'est plus nommé comme cas de sha différent.`
    ).toBe(true);
    expect(/chacune dans son propre appel shell/.test(t), `${SDD_FILE} : « chacune dans son propre appel shell » a disparu.`).toBe(true);
  });

  // ⚠️ Mutation : retirer « avant l'Étape 6.7 » ou « reste `wip` » → rouge.
  it('branche 3 : rouge → anomalie, arrêt avant 6.7, ticket `wip`, escalades conservées', () => {
    const t = constatAvantRebase();
    expect(/rouge → \*\*anomalie\*\*/.test(t), `${SDD_FILE} : la branche « rouge → anomalie » a disparu.`).toBe(true);
    expect(t.includes("avant l'Étape 6.7"), `${SDD_FILE} : « avant l'Étape 6.7 » a disparu.`).toBe(true);
    expect(t.includes('reste `wip`'), `${SDD_FILE} : « reste \`wip\` » a disparu.`).toBe(true);
    expect(t.includes('escalades déjà écrites'), `${SDD_FILE} : le sort des escalades 6.6.5 n'est plus dit.`).toBe(true);
  });

  // ⚠️ Mutation : retirer le cas sans correcteur (`<SHA_IMPL>`) → rouge.
  it('sans correcteur, le SHA vérifié est `<SHA_IMPL>`', () => {
    expect(
      constatAvantRebase().includes('`<SHA_IMPL>`'),
      `${SDD_FILE} : le cas sans correcteur (SHA vérifié par l'implémenteur) a disparu.`
    ).toBe(true);
  });
});

// ============================================================================
// CFS3 — le constat de l'orchestrateur, après le rebase de `/send` (D4).
// ============================================================================

// SKILL-233 (D5) : la sous-section D4, jouée à la main (relevés avant/après
// rebase, comparaison, rejeu), est supprimée avec le chemin manuel de 6.7. Le
// constat D4 EST la re-vérification de `send.mjs` (`--reverify`), gardée côté
// code par flow-send-coherence (« rebase qui change HEAD → re-vérification sur
// le SHA rebasé ; rouge → 7, pas de ff ni SHA_FINAL », « deux tours (main a
// avancé) → re-vérifié à chaque nouveau SHA »). La prose garde le renvoi.
describe('SKILL-181 / SKILL-233 — CFS3. Le constat D4 est la re-vérification de send.mjs', () => {
  const t = () => platir(etape67());

  // ⚠️ Mutation : retirer l'identification du constat à la re-vérification → rouge.
  it('la re-vérification du script EST le constat de la suite complète après le rebase', () => {
    expect(t()).toMatch(/Sa re-vérification \*\*est\*\* le constat de la suite complète après le rebase/);
  });

  // ⚠️ Mutation : ne la dire jouée qu'au premier rebase → rouge.
  it('rejouée sur chaque SHA rebasé, avant chaque fast-forward, re-rebase compris', () => {
    expect(t()).toMatch(/sur chaque SHA rebasé, avant chaque fast-forward, re-rebase compris/);
  });

  // ⚠️ Mutation : retirer l'anomalie du `7` → rouge.
  it('rouge (`7`) → anomalie, STOP, ticket `wip`', () => {
    expect(t()).toMatch(/`7` → \*\*anomalie\*\*, STOP, ticket `wip`/);
  });

  // ⚠️ Mutation : réintroduire la sous-section manuelle → rouge.
  it('plus de sous-section manuelle « APRÈS le rebase »', () => {
    expect(etape67()).not.toContain(TITRE_D4);
  });
});

// ============================================================================
// CFS4 — D5 : `/send` reste inchangé.
// ============================================================================

describe('SKILL-181 — CFS4. `/send` ne joue toujours que les garde-fous structurels', () => {
  // ⚠️ Mutation : retirer la garde « Ne jamais lancer de tests … » de `/send`
  // § Règles strictes (ou y autoriser la suite complète) → rouge. D3 et D4 sont
  // des gestes de `/sdd-run-ticket`, pas de `/send`. Reformulée par SKILL-233 :
  // le skill ne lance plus aucun test lui-même, le script joue les garde-fous.
  it('commands/send.md § Règles strictes porte la garde sur les tests', () => {
    const section = extractSection(read(SEND_FILE), /^## Règles strictes/);
    expect(section, `${SEND_FILE} : « ## Règles strictes » introuvable.`).not.toBeNull();
    const t = platir(section);
    expect(
      t.includes('Ne **jamais** lancer de tests soi-même : les seuls que `/send` joue sont les garde-fous structurels'),
      `${SEND_FILE} : la garde « Ne jamais lancer de tests soi-même … garde-fous structurels » a changé.`
    ).toBe(true);
  });

  // ⚠️ Mutation : écrire le rejeu dans `commands/send.md` → rouge. Le constat
  // vit dans le skill de l'orchestrateur.
  it('commands/send.md ne porte aucune trace du constat de la suite complète', () => {
    expect(
      /Suite complète|suite complète/.test(read(SEND_FILE)),
      `${SEND_FILE} nomme « suite complète » — D5 : le constat est un geste de /sdd-run-ticket.`
    ).toBe(false);
  });
});

// ============================================================================
// CFS5 — les deux arrêts « rouge » sont classés `anomalie`.
// ============================================================================

describe('SKILL-181 — CFS5. Les arrêts « rouge » de D3 et D4 sont classés `anomalie`', () => {
  const entrees = () => JSON.parse(read(ARRETS_FILE)).points.filter((p) => p.fichier === SDD_FILE);

  // ⚠️ Mutation : reclasser l'une des deux entrées en `mention`, ou la retirer →
  // rouge (et rouge aussi dans points-d-arret-coherence, T6/T7 : ligne attrapée
  // sans entrée).
  // SKILL-233 : l'arrêt D4 vit désormais dans l'Étape 6.7 elle-même (`7` →
  // anomalie), la sous-section qui le portait étant supprimée.
  for (const [label, section] of [
    ['D3 (avant le rebase)', '## Étape 6.6.6 — Constat de la suite complète (avant l’Étape 6.7)'],
    ['D4 (après le rebase)', '## Étape 6.7 — Intégration'],
  ]) {
    it(`${label} : une entrée \`anomalie\` dans « ${section} »`, () => {
      const sectionNorm = (s) => s.replace(/[’']/g, "'");
      const trouvees = entrees().filter((p) => sectionNorm(p.section) === sectionNorm(section) && p.nature === 'anomalie');
      expect(
        trouvees.length,
        `${ARRETS_FILE} : aucune entrée \`anomalie\` pour la section « ${section} » — l'arrêt « rouge » ` +
          `${label} n'est pas classé.`
      ).toBeGreaterThan(0);
    });
  }
});

// ============================================================================
// Revue de la première passe — findings 1 à 4.
// ============================================================================

describe('SKILL-181 — revue : le dosage `none` lit aussi l’Étape 6.6.6', () => {
  const etape62 = () => platir(corps(sectionEntre(readSkill(), '## Étape 6.2', '## Étape 6.3', SDD_FILE)));

  // ⚠️ Mutation : retirer le renvoi à 6.6.6 de l'Étape 6.2 → rouge. Sans lui, un
  // cycle `none` qui a écrit un commit d'escalade en 6.6.5 entre en 6.7 sans
  // constat, et la branche « égaux » de D4 invoque un constat jamais fait.
  it('l’Étape 6.2 renvoie le dosage `none` à l’Étape 6.6.6 après 6.6.5', () => {
    const t = etape62();
    expect(
      t.includes('6.6.6'),
      `${SDD_FILE} : l'Étape 6.2 ne nomme pas l'Étape 6.6.6 — le dosage \`none\` entre en 6.7 sans constat ` +
        `de la suite complète sur le commit d'escalade.`
    ).toBe(true);
    expect(
      /SEUL cas où un dosage `none` lit encore une étape entre 6\.2 et 6\.7/.test(t),
      `${SDD_FILE} : l'Étape 6.2 affirme encore que 6.6.5 est le SEUL détour du dosage \`none\`.`
    ).toBe(false);
  });
});

describe('SKILL-181 — revue : « une seule des deux » suppose deux commandes', () => {
  // ⚠️ Mutation : rétablir la règle absolue « une seule des deux est partielle »
  // sans la borner → rouge. Un projet qui ne nomme qu'UNE commande (claude-config :
  // `npm test`) verrait sa ligne complète classée partielle.
  it('l’Étape 6.6.6 traite le projet qui ne nomme qu’une commande de vérification', () => {
    const t = constatAvantRebase();
    expect(
      /n['’]en nomme qu['’]une/.test(t),
      `${SDD_FILE} : l'Étape 6.6.6 ne dit pas qu'une ligne portant l'unique commande nommée est complète.`
    ).toBe(true);
  });
});

describe('SKILL-181 — revue : 6.6.6 respecte la table de ciblage de l’Étape 1.2', () => {
  // ⚠️ Mutation : remettre `cd "<WORKTREE_IMPL>" && git` dans 6.6.6 → rouge. Cette
  // forme est réservée à l'Étape 6.7 (repérage visuel, tests de forme).
  it('6.6.6 ne porte aucune commande `cd … && git`', () => {
    expect(
      /cd "<WORKTREE_IMPL>" && git/.test(constatAvantRebase()),
      `${SDD_FILE} : l'Étape 6.6.6 emploie \`cd … && git\`, forme réservée à l'Étape 6.7.`
    ).toBe(false);
  });

  // ⚠️ Mutation : retirer 6.6.6 de la ligne `git -C` de la table → rouge.
  it('la table de l’Étape 1.2 range 6.6.6 sous la forme `git -C`', () => {
    const ligne = readSkill()
      .split('\n')
      .find((l) => l.startsWith('| `git -C "<racine_cible>"`'));
    expect(ligne, `${SDD_FILE} : ligne \`git -C\` de la table introuvable.`).toBeTruthy();
    expect(ligne.includes('6.6.6'), `${SDD_FILE} : la table ne range pas l'Étape 6.6.6.`).toBe(true);
  });
});

describe('SKILL-181 — revue : le compte des préconditions de l’Étape 6.7', () => {
  // ⚠️ Mutation : rétablir « Les deux seules préconditions écrites de l'Étape 6.7 »
  // → rouge. L'Étape 6.6.6 pose un arrêt de plus avant 6.7.
  it('le skill n’affirme plus que 6.7 n’a que deux préconditions écrites', () => {
    expect(
      platir(readSkill()).includes('Les deux seules préconditions écrites de l’Étape 6.7') ||
        platir(readSkill()).includes("Les deux seules préconditions écrites de l'Étape 6.7"),
      `${SDD_FILE} : « Les deux seules préconditions écrites de l'Étape 6.7 » — faux depuis l'Étape 6.6.6.`
    ).toBe(false);
  });
});
