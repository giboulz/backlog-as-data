// Cohérence de la règle « une étape décisive, un appel shell » — SKILL-177
// (specs/skill-177.md, § Tests, cas SSI1 à SSI6).
//
// Nommé d'après son SUJET : la règle qui interdit d'enchaîner (`;`, `&&`) ou de
// masquer par un pipe (`| tail`) une commande dont le code de sortie décide de la
// suite. Elle s'écrit dans § Règles strictes de chaque skill qui porte la ligne
// « Exit code non-zéro à n'importe quelle étape », et l'Étape 6.7 de
// `/sdd-run-ticket` y renvoie.

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readNormalized, platir, sectionEntre, extractSection } from './helpers/prompt-blocks.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const LIGNE_ARRET = "Exit code non-zéro à n'importe quelle étape";

// Corps de la section `## ` qui contient la ligne portant LIGNE_ARRET, lu ligne
// à ligne (jamais sur prose aplatie : `sdd-run-ticket.md` cite la phrase coupée
// par un saut de ligne et ne doit pas compter).
function sectionDeLaLigneArret(raw) {
  const lines = raw.split('\n');
  const idx = lines.findIndex((l) => l.includes(LIGNE_ARRET));
  if (idx === -1) return null;
  let debut = idx;
  while (debut > 0 && !/^## /.test(lines[debut])) debut--;
  let fin = idx + 1;
  while (fin < lines.length && !/^## /.test(lines[fin])) fin++;
  return lines.slice(debut, fin).join('\n');
}

// D1 : les locutions que chaque porteur doit contenir (sur texte aplati).
const D1 = [
  'son propre appel shell',
  'jamais enchaînée',
  'pipe',
  'remplace son code de sortie',
  'le code de sortie avant de lancer l\'étape suivante',
  '> <fichier> 2>&1',
  "jamais dans l'arbre de travail",
];
// D2 : ce qui n'est pas un enchaînement d'étapes.
const D2 = [
  'cd "<dossier>" &&',
  'affectation d\'une variable',
  'même appel',
  "bloc que le skill écrit lui-même comme une seule unité, tant qu'aucune de ses lignes ne dépend du code de sortie",
];

// Retire la ligne de titre : un titre ne doit pas satisfaire seul une assertion.
const corps = (s) => s.split('\n').slice(1).join('\n');

function manque(texte, locutions) {
  const t = platir(texte);
  return locutions.filter((l) => !t.includes(l));
}

const porteurs = fs
  .readdirSync(path.join(repoRoot, 'commands'))
  .filter((f) => f.endsWith('.md'))
  .filter((f) =>
    readNormalized(repoRoot, `commands/${f}`)
      .split('\n')
      .some((l) => l.includes(LIGNE_ARRET))
  );

describe('SKILL-177 — une étape décisive, un appel shell', () => {
  const sendRaw = readNormalized(repoRoot, 'commands/send.md');
  const sendRegles = extractSection(sendRaw, /^## Règles strictes/);
  it('SSI0 — send.md a une section Règles strictes', () => expect(sendRegles).not.toBeNull());

  it('SSI1 — send.md § Règles strictes porte D1', () => {
    expect(manque(sendRegles, D1)).toEqual([]);
  });

  // SKILL-233 : les étapes décisives de D5 (Étapes 0, 1, 3, 3.5, 4, 4.6) et la
  // lecture de `MODE` sont supprimées avec le pipeline en prose ; leurs
  // commandes sont jouées par `tools/flow/send.mjs`, chacune conditionnée à la
  // précédente (gardé par flow-send-coherence). La seule commande décisive du
  // skill est le lancement du script.
  // ⚠️ Mutation : réintroduire la liste des étapes décisives, ou retirer le
  // lancement du script comme commande décisive → rouge.
  it('SSI2 — send.md nomme le lancement du script comme commande décisive, sans liste d’étapes supprimées', () => {
    const t = platir(sendRegles);
    expect(t).toMatch(/ici, le lancement du script/);
    expect(t).not.toMatch(/Étapes décisives/);
    expect(t).not.toMatch(/`MODE`/);
  });

  for (const f of ['sync.md', 'deploy.md', 'fastship.md', 'deploywithchangelog.md']) {
    it(`SSI3 — ${f} porte D1 et D2 dans la section de sa ligne d'exit`, () => {
      const sec = sectionDeLaLigneArret(readNormalized(repoRoot, `commands/${f}`));
      expect(sec, `${f} : ligne « ${LIGNE_ARRET} » introuvable`).not.toBeNull();
      expect(manque(sec, [...D1, ...D2])).toEqual([]);
    });
  }

  it('SSI4 — tout skill dont UNE ligne porte la ligne d\'exit porte D1 + D2', () => {
    expect(porteurs.length).toBeGreaterThanOrEqual(5);
    for (const f of porteurs) {
      const sec = sectionDeLaLigneArret(readNormalized(repoRoot, `commands/${f}`));
      expect(manque(sec, [...D1, ...D2]), f).toEqual([]);
    }
  });

  it('SSI5 — sdd-run-ticket.md Étape 6.7 : son propre appel shell + renvoi à send.md', () => {
    const raw = readNormalized(repoRoot, 'commands/sdd-run-ticket.md');
    const sec = platir(corps(sectionEntre(raw, '## Étape 6.7', '## Étape 6.8', 'commands/sdd-run-ticket.md')));
    expect(sec).toContain('son propre appel shell');
    expect(sec).toMatch(/send\.md[^.]*Règles strictes/);
  });

  it('SSI6 — send.md écrit D2', () => {
    expect(manque(sendRegles, D2)).toEqual([]);
  });
});
