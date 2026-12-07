// SKILL-46 — l'Étape 6.7 relève `<sha_final>` APRÈS le rebase de `/send`,
// jamais avant.
//
// Constaté à l'intégration de SKILL-28 (2026-08-22, specs/skill-46.md
// § Problème) : l'ancienne Étape 6.7 relevait `git rev-parse HEAD` avant
// d'exécuter `/send`, dont la première commande de fond est un `git rebase
// main` — qui réécrit tous les commits de la branche. Le SHA relevé était donc
// mort au moment où il aurait été affiché ou persisté.
//
// SKILL-233 (specs/skill-233.md, D5) : l'Étape 6.7 lance toujours
// `tools/flow/send.mjs`, et `<sha_final>` EST sa ligne `SHA_FINAL`. La
// sous-section qui prescrivait le relevé manuel (après l'Étape 3 de `/send`,
// refait après chaque re-rebase, et sa conduite sur échec) est supprimée avec
// le chemin manuel. Le moment du relevé est désormais tenu par le CODE et gardé
// par `flow-send-coherence` : « SHA_FINAL présent, une fois, égal au HEAD
// fast-forwardé, écrit après le ff », « cohérence rouge APRÈS le rebase → 3,
// pas de fast-forward, pas de SHA_FINAL », « conflit, outil regen absent → 4 …
// pas de ff » (aucun `SHA_FINAL` sur un arrêt). Restent ici les gardes de prose.
//
// ⚠️ Chaque test documente la MUTATION qui doit le faire rougir (convention
// D3). Ancres bornées à la section "## Étape 6.7" → "## Étape 6.8".

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { readNormalized, sectionEntre, platir } from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const FILE = 'commands/sdd-run-ticket.md';

// La ligne de titre retirée : une locution ne doit pas être satisfaite par le titre.
const corps = (s) => s.split('\n').slice(1).join('\n');
const etape67 = () => corps(sectionEntre(readNormalized(REPO_ROOT, FILE), '## Étape 6.7', '## Étape 6.8', FILE));

describe('SKILL-46 / SKILL-233 — `<sha_final>` est la ligne `SHA_FINAL` du script', () => {
  // ⚠️ Mutation-témoin : réintroduire un `git rev-parse HEAD` dans l'Étape 6.7
  // → rougit. C'est le mode de défaillance de SKILL-28 : un SHA relevé hors du
  // script peut l'être avant le rebase.
  it('l’Étape 6.7 ne relève plus `HEAD` elle-même', () => {
    expect(
      /git rev-parse HEAD/.test(etape67()),
      `${FILE} : l'Étape 6.7 relève encore \`HEAD\` — \`<sha_final>\` est la ligne SHA_FINAL du script.`
    ).toBe(false);
  });

  // ⚠️ Mutation-témoin : retirer « écrite après le fast-forward réussi » ou
  // l'interdit du SHA relevé avant → rougit.
  it('`<sha_final>` = `SHA_FINAL`, écrite après le fast-forward réussi, jamais un SHA relevé avant', () => {
    const flat = platir(etape67());
    expect(flat).toMatch(/`<sha_final>` est la valeur de sa ligne `SHA_FINAL`, écrite après le fast-forward réussi/);
    expect(flat).toMatch(/jamais un SHA relevé avant, que le rebase rend mort/);
  });

  // ⚠️ Mutation-témoin : retirer la conduite sur arrêt (aucun `<sha_final>`) →
  // rougit. Sans elle, rien ne dit quoi faire quand le script s'arrête avant
  // d'avoir écrit `SHA_FINAL`.
  it('sur un arrêt du script : aucun `<sha_final>` à relever ni à inventer', () => {
    expect(platir(etape67())).toMatch(/aucun `<sha_final>` à relever ni à inventer/);
  });
});
