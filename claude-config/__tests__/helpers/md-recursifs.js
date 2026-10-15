// Helper PARTAGÉ : les `*.md` d'un dossier du dépôt, lus RÉCURSIVEMENT.
//
// Promu par SKILL-149 (finding 9 de sa gate), au TROISIÈME appelant réel —
// au-delà du seuil en vigueur dans ce dépôt (le DEUXIÈME appelant :
// `prompt-blocks.js`, en-tête D3 ; `bandeau-amendement.js`, en-tête). Les trois
// appelants, qui dérivent tous la liste de `steps/` (entre autres) et doivent
// donc rester d'accord sur ce qu'elle contient :
//   - `listCommandFiles()` de `commands-shape-coherence.test.js` (scanner des
//     familles F/G/…/O1 sur `SCAN_DIRS`) ;
//   - `listeMdRecursive()` de `skill-size-ceiling-coherence.test.js` (liste
//     mesurée par `mesureDossier()`, donc par `PLAFOND_STEPS`/`PLAFOND_RULES`) ;
//   - `fichiersDuPerimetre()` de `points-d-arret-coherence.test.js` (les
//     fichiers que l'inventaire des points d'arrêt doit couvrir).
// Avant la promotion, chacun portait sa copie — et elles divergeaient déjà
// (la troisième exigeait `isFile()`, pas les deux autres). Une évolution de la
// dérivation (exclure un sous-dossier, suivre un lien) portée dans une seule
// copie ferait voir aux gardes des ensembles de fichiers différents, en
// silence — la divergence que `commands-shape-coherence.test.js` décrit déjà
// pour un parcours de dossier recodé (famille O1, dérivation de `steps/`).
//
// Sémantique, celle des deux copies d'origine, à l'identique : un répertoire
// est descendu, toute autre entrée dont le nom finit par `.md` est retenue.
// Chemins rendus RELATIFS À LA RACINE DU DÉPÔT, préfixés par `relDir`,
// séparateur `/` quel que soit l'OS, triés par unité de code.
//
// ⚠️ Ce module ne porte AUCUNE liste de dossiers : chaque appelant garde la
// sienne, en dur (même règle D3 que `prompt-blocks.js`).

import fs from 'node:fs';
import path from 'node:path';

export function mdRecursifs(repoRoot, relDir) {
  const out = [];
  const walk = (absDir, rel) => {
    for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
      const enfant = `${rel}/${entry.name}`;
      if (entry.isDirectory()) walk(path.join(absDir, entry.name), enfant);
      else if (entry.name.endsWith('.md')) out.push(enfant);
    }
  };
  walk(path.join(repoRoot, relDir), relDir);
  return out.sort();
}
