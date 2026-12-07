// SKILL-164 — un fast-forward de `/send` refusé parce que `main` a seulement
// AVANCÉ ne stoppe pas, il reboucle (rebase → cohérence → fast-forward), borné
// à 5 tentatives. Tout autre refus garde son arrêt.
//
// SKILL-233 (specs/skill-233.md, § Portée 6) : l'Étape 4 de `commands/send.md`
// et la sous-section `<sha_final>` de l'Étape 6.7 de `commands/sdd-run-ticket.md`,
// seul objet des tests T1 à T7, sont supprimées avec le pipeline en prose et
// le chemin manuel. La boucle est jouée par `tools/flow/send.mjs`, gardée côté
// code par `flow-send-coherence` :
//   - T1 à T4 (prédicat `merge-base --is-ancestor`, reboucle, borne 5, arrêt
//     sur toute autre cause) → « ff refusé, main avancé ×5 → re-rebase avec
//     ligne de tentative, puis 5 et pointe de main nommée », « ff refusé, main
//     déjà ancêtre (merge-base 0) → 6, sans re-rebase », « merge-base en
//     erreur (128) → 6 » ;
//   - T5 (`--ff-only`, jamais `--no-ff`) → « ff = `git -C <chemin_main> merge
//     <branche> --ff-only` … » ;
//   - T7 (`<sha_final>` relevé après le ff réussi, le dernier seul) → « SHA_FINAL
//     présent, une fois, égal au HEAD fast-forwardé, écrit après le ff » et
//     « deux tours (main a avancé) → … SHA_FINAL = le dernier ».
// Restent ici la prose qui le dit, des deux côtés.
//
// ⚠️ Chaque test nomme sa MUTATION-témoin (convention D3).

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { readNormalized, sectionEntre, platir } from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const SEND = 'commands/send.md';
const RUN_TICKET = 'commands/sdd-run-ticket.md';
// La ligne de titre retirée : une locution ne doit pas être satisfaite par le titre.
const corps = (s) => s.split('\n').slice(1).join('\n');

describe('SKILL-164 / SKILL-233 — ff refusé parce que main a avancé : la prose', () => {
  // Mutation-témoin : retirer la borne de la section du script → rouge.
  it('send.md : la section du script dit le fast-forward retenté jusqu’à 5 fois quand `main` avance', () => {
    const s = platir(corps(sectionEntre(readNormalized(REPO_ROOT, SEND), '## Pipeline `send.mjs`', '## Étape 6', SEND)));
    expect(s).toMatch(/retenté jusqu'à 5 fois quand `main` avance/);
    expect(s).toMatch(/`5` ff refusé après 5 tentatives/);
  });

  // Mutation-témoin : écrire `--no-ff` n'importe où dans send.md → rouge.
  it('send.md : aucun `--no-ff`', () => {
    expect(readNormalized(REPO_ROOT, SEND).includes('--no-ff')).toBe(false);
  });

  // Mutation-témoin : relever `<sha_final>` ailleurs que sur la ligne
  // `SHA_FINAL` du script, ou avant le fast-forward → rouge.
  it('sdd-run-ticket.md, Étape 6.7 : `<sha_final>` = la ligne `SHA_FINAL`, écrite après le fast-forward réussi', () => {
    const s = platir(corps(sectionEntre(readNormalized(REPO_ROOT, RUN_TICKET), '## Étape 6.7', '## Étape 6.8', RUN_TICKET)));
    expect(s).toMatch(/`<sha_final>` est la valeur de sa ligne `SHA_FINAL`, écrite après le fast-forward réussi et seulement là/);
  });
});
