// SKILL-62 — `/send` détecte les garde-fous structurels par un glob de
// fichiers, mais les EXÉCUTE par un filtre vitest distinct, par nom. Les deux
// divergent dès qu'un dépôt matché par le glob EXCLUT ce même fichier de son
// propre run vitest — vitest sortait alors en 1 (« No test files found ») alors
// qu'aucun invariant n'avait été violé, seulement pas évalué.
//
// Correction (specs/skill-62.md) : `--passWithNoTests` sépare TROIS issues
// (verte / sélection vide / rouge), avant ET après le rebase.
//
// SKILL-233 (specs/skill-233.md, § Portée 6) : les Étapes 0 et 3.5 de
// `commands/send.md`, seul objet des tests de forme de ce fichier (T1 à T5),
// sont supprimées avec le pipeline en prose. Le contrat est désormais joué par
// `tools/flow/send.mjs` et gardé côté code par `flow-send-coherence` :
//   - T1 (`--passWithNoTests` porté par la commande) → « win32 → `npm test --
//     coherence --passWithNoTests` en chaîne unique » ;
//   - T2/T4 (sélection vide nommée, tracée avec ses trois éléments, la
//     séquence continue) → « sélection vide → ligne de constat (non évalués,
//     fichiers nommés, cause probable), suite jusqu'à 0 » et « sélection vide
//     après le rebase → la ligne de constat nomme les gardes de l'arbre
//     rebasé » ;
//   - T3 (le rouge arrête) → « cohérence rouge AVANT le rebase → 3 » et
//     « cohérence rouge APRÈS le rebase → 3 ».
// Restent ici la prose du skill (la sélection vide n'arrête pas) et T6 (la
// règle stricte d'arrêt ne porte aucune exception pour la sélection vide).
//
// ⚠️ Style de la maison : helpers PARTAGÉS `readNormalized`/`extractSection`
// de `__tests__/helpers/prompt-blocks.js`, texte APLATI avant assertion.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { readNormalized, extractSection } from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const FILE = 'commands/send.md';

describe('SKILL-62 / SKILL-233 — /send : sélection vide ≠ rouge', () => {
  // Mutation-témoin : faire de la sélection vide un arrêt dans la prose, ou
  // retirer l'issue → rouge.
  it('la section du script nomme les trois issues, la sélection vide sans arrêt', () => {
    const raw = readNormalized(REPO_ROOT, FILE);
    const pipeline = extractSection(raw, /^## Pipeline `send\.mjs`/);
    expect(pipeline, `${FILE} : section "## Pipeline \`send.mjs\`" introuvable.`).not.toBeNull();
    const flat = pipeline.replace(/\s+/g, ' ');
    expect(flat).toMatch(/verte, sélection vide \(constatée, la séquence continue\), rouge/);
  });

  // T6 — la règle stricte d'arrêt n'est pas amendée pour la sélection vide (D5).
  // Mutation-témoin : y ajouter « sauf sélection vide » → rouge.
  it('la règle stricte finale "Exit code non-zéro..." ne porte aucune exception pour la sélection vide', () => {
    const raw = readNormalized(REPO_ROOT, FILE);
    const reglesStrictes = extractSection(raw, /^## Règles strictes\b/);
    expect(reglesStrictes, `${FILE} : section "## Règles strictes" introuvable.`).not.toBeNull();
    const lignes = reglesStrictes.split('\n');
    const iDebut = lignes.findIndex((l) => /^- Exit code non-zéro à/.test(l));
    expect(iDebut, `${FILE} : aucune puce ne commence par "- Exit code non-zéro à".`).toBeGreaterThan(-1);
    let iFin = lignes.length;
    for (let i = iDebut + 1; i < lignes.length; i++) {
      if (/^- /.test(lignes[i])) {
        iFin = i;
        break;
      }
    }
    const clause = lignes.slice(iDebut, iFin).join(' ').replace(/\s+/g, ' ');
    expect(/sauf/i.test(clause) || /sélection vide/i.test(clause)).toBe(false);
  });
});
