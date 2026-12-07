// SKILL-278 — le mode « suite unique » (`verifyCible`), côté PROSE
// (specs/skill-278.md, D3, D5, § Portée 5, 6 et 8, § Tests).
//
// Nommé d'après son SUJET : une seule suite complète par ticket, celle que
// `send.mjs` joue sous verrou ; l'implémenteur et le correcteur ne jouent que la
// vérification ciblée. Le côté CODE est gardé par `flow-config-coherence`,
// `flow-steps-coherence`, `flow-verify-coherence` et `flow-send-coherence`.
//
// ⚠️ D3 du dépôt : toute liste de contrôle (ancres, locutions) est DÉCLARÉE ICI,
// jamais lue de la source qu'elle contrôle.
//
// ⚠️ Chaque assertion porte en commentaire la MUTATION qui doit la faire rougir.
// Prose enroulée à la main dans ce dépôt : `platir` avant toute recherche de
// locution.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import {
  readNormalized,
  platir,
  sectionEntre,
  extractBlockAfterMarker,
} from './helpers/prompt-blocks.js';
import { estBandeauDe } from './helpers/bandeau-supersession.js';

const REPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readNormalized(REPO_ROOT, rel);

const IMPL_SAME = 'prompts/impl-same.md';
const IMPL_CROSS = 'prompts/impl-cross.md';
const SDD_FILE = 'commands/sdd-run-ticket.md';

const DEBUT_ETAPE4 = '4. **Vérification**';
const FIN_ETAPE4 = '5. **Backlog';
const TRI_DEBUT = '<!-- COMMUN:tri-findings -->';
const TRI_FIN = '<!-- /COMMUN:tri-findings -->';
const VARIANTE = '`Vérification ciblée : <commandes> → <compte vert> sur <sha>`';
const TITRE_666 = "## Étape 6.6.6 — Constat de la suite complète (avant l'Étape 6.7)";
const TITRE_67 = '## Étape 6.7';
const TITRE_68 = '## Étape 6.8';
const FIX_MARKER = '<!-- APPEL:impl-fix -->';

// Retire la ligne de titre : un titre ne doit pas satisfaire seul une assertion.
const corps = (s) => s.split('\n').slice(1).join('\n');

const etape4 = (rel) => sectionEntre(read(rel), DEBUT_ETAPE4, FIN_ETAPE4, rel);
// Ligne du marqueur retirée par `corps(…)`, comme un titre (F5 de
// assertion-fenetre-coherence) ; marqueur absent → rouge explicite.
const blocTri = (rel) => {
  expect(read(rel).includes(TRI_DEBUT), `${rel} : ${TRI_DEBUT} introuvable.`).toBe(true);
  return corps(sectionEntre(read(rel), TRI_DEBUT, TRI_FIN, rel));
};

// ============================================================================
// Les modes d'emploi, étape 4 de « Discipline SDD » (D3).
// ============================================================================

describe('SKILL-278 — impl-same.md et impl-cross.md, étape 4 : la vérification en mode suite unique', () => {
  for (const rel of [IMPL_SAME, IMPL_CROSS]) {
    const t = () => platir(etape4(rel));

    // ⚠️ Mutation : retirer le paragraphe du mode suite unique de l'étape 4 → rouge.
    it(`${rel} : l'étape 4 nomme \`verifyCible\`, lue dans le flow.json du checkout principal (entrée refs/heads/main)`, () => {
      expect(t()).toContain('`verifyCible`');
      expect(t()).toContain('`.claude/flow.json` du checkout principal');
      // D0 : jamais « la première entrée ».
      expect(t()).toContain('`branch refs/heads/main`');
      expect(t()).not.toMatch(/première entrée/);
    });

    // ⚠️ Mutation : cibler sur `main` au lieu du merge-base, ou omettre
    // `--passWithNoTests` → rouge.
    it(`${rel} : l'étape cible se joue \`--changed\` sur le merge-base, \`--passWithNoTests\``, () => {
      expect(t()).toContain('`npm run <verifyCible> -- --changed <base> --passWithNoTests`');
      expect(t()).toContain('`git merge-base main HEAD`');
    });

    // ⚠️ Mutation : ne jouer que `verifyCible` (oublier typecheck, lint…) → rouge.
    it(`${rel} : les autres scripts de \`verify\` se jouent nus`, () => {
      expect(t()).toMatch(/chaque script de sa liste `verify`, joué `npm run <script>`/);
      expect(t()).toMatch(/sauf `verifyCible`/);
    });

    // ⚠️ Mutation : retirer le cas sans la clé (comportement actuel) → rouge.
    it(`${rel} : sans la clé, les commandes du \`CLAUDE.md\`, comme avant`, () => {
      expect(t()).toMatch(/Sans la clé : les commandes du `CLAUDE\.md`/);
    });

    // ⚠️ Mutation : déplacer la vérification après le commit → rouge.
    it(`${rel} : la vérification reste AVANT le commit`, () => {
      expect(t()).toMatch(/\*\*vertes AVANT\*\* de commit/);
    });

    // Finding 2 de la gate : l'étape 4 nomme le MOYEN de la lecture — le
    // fichier du checkout principal, jamais l'homonyme du worktree.
    // ⚠️ Mutation : retirer la phrase de lecture → rouge.
    it(`${rel} : l'étape 4 dit comment lire ce flow.json (lecture seule, chemin absolu, jamais l'homonyme du worktree)`, () => {
      expect(t()).toMatch(/en lecture seule, à son chemin absolu/);
      expect(t()).toMatch(/jamais l'homonyme de ton worktree/);
    });
  }

  // Finding 2 de la gate : la liste FERMÉE des lectures par chemin absolu
  // d'impl-same admet la lecture que l'étape 4 prescrit — sinon les deux se
  // contredisent. ⚠️ Mutation : revenir à « Deux exceptions », ou retirer la
  // troisième → rouge.
  it(`${IMPL_SAME} : la liste fermée des lectures par chemin absolu admet le flow.json du checkout principal`, () => {
    const outils = platir(corps(sectionEntre(read(IMPL_SAME), '## Outils de fichiers', '## Discipline SDD', IMPL_SAME)));
    expect(outils).toMatch(/\*\*Trois exceptions, en LECTURE SEULE, et la liste est fermée\*\*/);
    expect(outils).not.toMatch(/Deux exceptions/);
    expect(outils).toMatch(/\(3\) le `\.claude\/flow\.json` du checkout principal, que lit l'étape 4/);
  });

  // Hors bloc `COMMUN`, rien d'autre ne garde leur identité.
  // ⚠️ Mutation : retoucher l'étape 4 dans un seul des deux fichiers → rouge.
  it("l'étape 4 est identique dans les deux modes d'emploi", () => {
    expect(etape4(IMPL_CROSS)).toBe(etape4(IMPL_SAME));
  });
});

// ============================================================================
// La variante de la ligne `Suite complète :` du correcteur (D3).
// ============================================================================

describe('SKILL-278 — la variante `Vérification ciblée :` du correcteur', () => {
  for (const rel of [IMPL_SAME, IMPL_CROSS]) {
    // ⚠️ Mutation : retirer la variante, ou la sortir du bloc commun → rouge.
    it(`${rel} : la variante vit dans le bloc COMMUN:tri-findings, après la ligne \`Suite complète :\``, () => {
      const b = blocTri(rel);
      const t = platir(b);
      expect(t).toContain(VARIANTE);
      expect(t.indexOf(VARIANTE)).toBeGreaterThan(t.indexOf('Suite complète : <commande(s)>'));
      expect(t).toMatch(/En mode suite unique \(étape 4\), elle s'écrit/);
    });
  }

  // ⚠️ Mutation : écrire la variante dans un seul des deux fichiers → rouge.
  it('le bloc qui porte la variante est identique dans les deux modes d’emploi', () => {
    expect(blocTri(IMPL_CROSS)).toBe(blocTri(IMPL_SAME));
  });
});

// ============================================================================
// L'orchestrateur : Étapes 6.6.6 et 6.7, bloc d'appel du correcteur (D5, Portée 6).
// ============================================================================

describe('SKILL-278 — sdd-run-ticket.md', () => {
  const sdd = read(SDD_FILE);

  // ⚠️ Mutation : retirer la phrase du mode suite unique de 6.6.6 → rouge.
  it('Étape 6.6.6 : en mode suite unique, `VERIFIED` atteste une vérification ciblée', () => {
    const t = platir(corps(sectionEntre(sdd, TITRE_666, TITRE_67, SDD_FILE)));
    expect(t).toContain('`verifyCible`');
    expect(t).toMatch(/`VERIFIED` atteste alors une vérification ciblée/);
    expect(t).toMatch(/la suite complète est celle de `send\.mjs`/);
  });

  // ⚠️ Mutation : dire la re-vérification jouée seulement quand le rebase
  // change HEAD, ou taire qu'elle est la seule → rouge.
  it('Étape 6.7 : la re-vérification de `send.mjs` est la SEULE suite complète, jouée même sans changement de HEAD', () => {
    const t = platir(corps(sectionEntre(sdd, TITRE_67, TITRE_68, SDD_FILE)));
    expect(t).toContain('`verifyCible`');
    expect(t).toMatch(/la \*\*seule\*\* suite complète du ticket/);
    expect(t).toMatch(/même quand le rebase ne change pas HEAD/);
  });

  // Finding 1 de la gate : D0 tenu à l'Étape 6.6.6 — `verify.mjs` lit
  // `verifyCible` dans le MÊME `flow.json` que `send.mjs` (`mainWorktree`).
  // ⚠️ Mutation : rétablir « la première entrée » comme critère du checkout
  // principal, en 6.6.6 ou dans son rappel de l'Étape 6.2 → rouge.
  it('Étape 6.6.6 et son rappel en 6.2 : `<checkout_principal>` est l’entrée `branch refs/heads/main` (D0)', () => {
    const verif = platir(
      corps(sectionEntre(sdd, '**Vérification déclarée (SKILL-185).**', 'Le SHA **vérifié** est', SDD_FILE))
    );
    expect(verif).toContain('`branch refs/heads/main`');
    expect(verif).toContain('`mainWorktree`');
    expect(verif).not.toMatch(/première entrée/);
    const rappel = platir(
      sectionEntre(sdd, 'Si le dosage vaut `none`', '⚠️ **En dosage `none`, le champ `dirty`', SDD_FILE)
    );
    expect(rappel).toContain('`branch refs/heads/main`');
    expect(rappel).not.toMatch(/première entrée/);
  });

  // Finding 4 de la gate : l'ouverture de 6.6.6 ne dit plus, sans réserve, que
  // le constat de la suite complète est le tien.
  // ⚠️ Mutation : retirer la réserve du mode suite unique de l'ouverture → rouge.
  it('Étape 6.6.6, ouverture : la règle « ce constat est le tien » porte la réserve du mode suite unique', () => {
    const ouverture = platir(corps(sectionEntre(sdd, TITRE_666, 'Relève-le :', SDD_FILE)));
    expect(ouverture).toMatch(/ce constat est le tien/);
    expect(ouverture).toMatch(/\*\*Sauf en mode suite unique\*\* \(`verifyCible`, SKILL-278\)/);
    expect(ouverture).toMatch(/tu ne joues jamais toi-même la suite complète/);
  });

  // ⚠️ Mutation : retirer le renvoi au mode d'emploi du bloc d'appel → rouge.
  it('le bloc `APPEL:impl-fix` renvoie à son mode d’emploi pour le mode suite unique', () => {
    const b = extractBlockAfterMarker(sdd, FIX_MARKER);
    expect(b, `${SDD_FILE} : ${FIX_MARKER} introuvable.`).not.toBeNull();
    expect(platir(b)).toMatch(
      /relance la suite complète \(en mode `verifyCible`, la vérification ciblée de ton mode d'emploi\)/
    );
  });
});

// ============================================================================
// Ce que D4 rend périmé hors du § Portée : `/send` à la main (finding 3) et le
// commentaire de tête de `config.mjs` (finding 5).
// ============================================================================

describe('SKILL-278 — `/send` à la main et l’en-tête de config.mjs disent la suite de D4', () => {
  const SEND_FILE = 'commands/send.md';
  const send = read(SEND_FILE);

  // ⚠️ Mutation : retirer la suite du mode suite unique de la liste des étapes
  // du script → rouge.
  it('send.md, « Pipeline `send.mjs` » : le script joue la liste `verify` sous verrou en mode suite unique, même sans `--reverify`', () => {
    const t = platir(corps(sectionEntre(send, '## Pipeline `send.mjs`', '## Étape 6', SEND_FILE)));
    expect(t).toMatch(/en mode suite unique \(`verifyCible` dans le `flow\.json` de `<chemin_main>`, SKILL-278\), la liste `verify` complète, sous le verrou de `main`/);
    expect(t).toMatch(/même sans `--reverify`/);
    expect(t).not.toMatch(/seule exception à « pas de tests dans `\/send` »\)/);
  });

  // ⚠️ Mutation : laisser `--reverify` seul cas de tests hors cohérence → rouge.
  it('send.md, § Règles strictes : la puce des tests nomme la seconde exception, `verifyCible`', () => {
    const regles = platir(corps(sectionEntre(send, '## Règles strictes', '- Ne **jamais** toucher à `lib/changelog.ts`', SEND_FILE)));
    expect(regles).not.toMatch(/seul cas où le script lance d'autres tests/);
    expect(regles).toMatch(/en mode suite unique \(`verifyCible`/);
    expect(regles).toMatch(/peut sortir en `7`/);
  });

  // ⚠️ Mutation : rétablir « `verify` n'engage que `/sdd-run-ticket` » sans
  // réserve → rouge.
  it('config.mjs, en-tête : `verify` engage aussi un `/send` lancé à la main en mode suite unique', () => {
    const entete = fs
      .readFileSync(path.join(REPO_ROOT, 'tools', 'flow', 'config.mjs'), 'utf8')
      .split(/\r?\n/)
      .filter((l) => l.startsWith('//'))
      .map((l) => l.replace(/^\/\/\s?/, ''))
      .join(' ')
      .replace(/\s+/g, ' ');
    expect(entete).not.toMatch(/`verify` n'engage que/);
    expect(entete).toMatch(/`verify` engage AUSSI `\/send` lancé à la main/);
  });
});

// ============================================================================
// Bandeaux de supersession (Portée 8).
// ============================================================================

describe('SKILL-278 — bandeaux de supersession sur les specs livrées', () => {
  // La ligne de tête (première non vide) d'une section, titre exclu.
  const tete = (rel, titre, fin) => {
    const s = corps(sectionEntre(read(rel), titre, fin, rel));
    return s.split('\n').find((l) => l.trim() !== '') ?? '';
  };

  for (const [rel, titre, fin] of [
    ['specs/skill-181.md', '## Décision', '## Portée'],
    ['specs/skill-185.md', '### 2. `tools/flow/verify.mjs` (neuf)', '### 3. `commands/sdd-run-ticket.md`'],
    ['specs/skill-230.md', '### 6. `send.mjs` : une seule re-vérification', '## Hors-scope'],
  ]) {
    // ⚠️ Mutation : retirer le bandeau, ou le poser ailleurs qu'en tête → rouge.
    it(`${rel} « ${titre} » : bandeau en tête, nommant SKILL-278 et le mode \`verifyCible\``, () => {
      const l = tete(rel, titre, fin);
      expect(estBandeauDe(l, 'SKILL-278'), `${rel} : ligne de tête « ${l} »`).toBe(true);
      expect(l).toContain('En mode `verifyCible` (SKILL-278), supersédée :');
    });
  }
});
