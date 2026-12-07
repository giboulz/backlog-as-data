// La règle de la suite convenue (CLAUDE.md global, § Comportement — séquences
// d'instructions convenues) : une suite donnée par l'utilisateur, ou l'appel
// explicite d'un skill, vaut feu vert. Ce fichier garde le TEXTE de la puce ; il
// ne prouve pas le comportement (que seul l'usage montre) ni la
// non-contradiction avec les puces voisines (que règle le texte de la puce).
//
// Convention du dépôt : chaque `it` porte en commentaire la mutation-témoin
// qui doit le faire rougir.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { readNormalized, platir } from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const TITRE = '## Comportement — séquences d\'instructions convenues';

const claude = readNormalized(REPO_ROOT, 'CLAUDE.md');

// Section bornée de son titre au titre `##` suivant.
function section() {
  const debut = claude.indexOf(`\n${TITRE}\n`);
  expect(debut, `CLAUDE.md : titre "${TITRE}" introuvable`).toBeGreaterThanOrEqual(0);
  const corps = claude.slice(debut + 1);
  const suite = corps.slice(TITRE.length).search(/\n## /);
  return suite === -1 ? corps : corps.slice(0, TITRE.length + suite);
}

// Les puces de premier niveau de la section, chacune aplatie.
function puces() {
  return section()
    .split(/\n(?=- )/)
    .slice(1)
    .map((p) => platir(p).trim());
}

const DEBUT_PUCE =
  "- **Une suite que l'utilisateur a donnée, ou l'appel explicite d'un skill, vaut feu vert.**";

function puceNouvelle() {
  return puces().find((p) => p.startsWith(DEBUT_PUCE));
}

describe('suite convenue : puce de CLAUDE.md', () => {
  // Cas 1. Témoin : retirer la puce → rouge.
  it('la section porte la puce « vaut feu vert »', () => {
    expect(puceNouvelle()).toBeDefined();
  });

  // Cas 2. Témoins : retirer « un arrêt écrit (échec, anomalie) » → rouge ;
  // retirer « gate, » de la première phrase → rouge.
  it('la puce porte les trois fins de tour légitimes et la règle de la question', () => {
    const puce = puceNouvelle();
    expect(puce).toBeDefined();
    for (const phrase of [
      "une question (gate, arbitrage, choix que l'utilisateur s'est réservé)",
      'un arrêt écrit (échec, anomalie)',
      'une attente (un agent ou une commande en arrière-plan, une étape « attendre »)',
      'appelle une réponse en mots',
      'on attend sa réponse avant de la jouer',
    ]) {
      expect(puce, `phrase absente : ${phrase}`).toContain(phrase);
    }
  });

  // Cas 3. Témoins : supprimer la puce « attendre » → rouge ; placer la
  // nouvelle puce en dernier → rouge.
  it('les quatre puces sont dans l\'ordre voulu', () => {
    const ps = puces();
    const debuts = [
      '- **Challenger, oui',
      DEBUT_PUCE,
      '- **Une étape « attendre » veut dire attendre.**',
      "- **Ne pas fabriquer d'urgence.**",
    ];
    const index = debuts.map((d) => ps.findIndex((p) => p.startsWith(d)));
    expect(index.every((i) => i >= 0), `puce manquante : ${JSON.stringify(index)}`).toBe(true);
    expect([...index].sort((a, b) => a - b)).toEqual(index);
  });

  // Cas 4. Témoin : la dupliquer sous « ## Workflow obligatoire (SDD) » → rouge.
  it('la puce n\'apparaît qu\'une fois dans CLAUDE.md', () => {
    const occurrences = platir(claude).split(DEBUT_PUCE.slice(2)).length - 1;
    expect(occurrences).toBe(1);
  });
});
