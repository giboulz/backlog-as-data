// Cohérence du verrou de fin de ligne du dépôt — SKILL-136 (specs/skill-136.md,
// § Tests).
//
// Ce fichier est nommé d'après son SUJET (le verrou `.gitattributes`), jamais
// d'après le ticket qui le crée. SKILL-136 corrige une fausse `SyntaxError`
// que Vite/Vitest rapporte sur `tools/sdd/gate.mjs` (importé en ESM) quand il
// est CRLF, attribuée au fichier IMPORTATEUR
// (`__tests__/sdd-gate-coherence.test.js`) plutôt qu'à `gate.mjs` lui-même.
// Le correctif est un verrou UNIVERSEL en fin de `.gitattributes` :
// `* text=auto eol=lf`.
//
// Chaque `it()` nomme sa mutation-témoin en commentaire — la mutation qui doit
// le faire rougir. Une assertion dont on n'a pas vu le rouge ne prouve rien.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { describe, it, expect } from 'vitest';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const GITATTRIBUTES = path.join(REPO_ROOT, '.gitattributes');

/**
 * Découpe une sortie `git check-attr --stdin -z <attr>` en triplets
 * [fichier, attribut, valeur]. `-z` sépare chaque champ par NUL — insensible
 * aux espaces ou deux-points dans les noms de fichiers.
 */
function parseCheckAttrZ(stdout) {
  const tokens = stdout.split('\0').filter((t) => t.length > 0);
  const out = new Map();
  for (let i = 0; i + 2 < tokens.length; i += 3) {
    out.set(tokens[i], tokens[i + 2]);
  }
  return out;
}

function gitLsFiles() {
  const res = spawnSync('git', ['ls-files', '-z'], { cwd: REPO_ROOT, encoding: 'utf8' });
  expect(res.status, 'git ls-files -z a échoué.').toBe(0);
  return res.stdout.split('\0').filter((f) => f.length > 0);
}

function gitCheckAttrStdin(files, attr) {
  const res = spawnSync('git', ['check-attr', '--stdin', '-z', attr], {
    cwd: REPO_ROOT,
    input: files.join('\0'),
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  expect(res.status, `git check-attr --stdin -z ${attr} a échoué.`).toBe(0);
  return parseCheckAttrZ(res.stdout);
}

/**
 * Détection de binaire INDÉPENDANTE de l'attribut `eol` sous test : un octet
 * NUL dans les 8000 premiers octets (l'heuristique de git lui-même pour
 * `text=auto`). Un buffer VIDE n'a, par construction, aucun octet NUL : il
 * n'est donc PAS classé binaire ici — un fichier vide est un fichier texte
 * de zéro ligne, pas un binaire (mesuré :
 * `__tests__/fixtures/review-log/empty-session.jsonl`, 0 octet, est un
 * fixture JSONL texte, et `git check-attr text eol` le confirme : `text:
 * auto` / `eol: lf`, comme tout autre fichier suivi). Ne s'appuie jamais sur
 * la valeur `unspecified` de l'attribut testé — sinon la mutation-témoin
 * (retirer la ligne universelle) tolérerait à tort TOUS les fichiers
 * redevenus `unspecified`, binaires ou non, et ce cas resterait vert malgré
 * la mutation.
 *
 * ⚠️ **Actuellement du code mort, délibérément.** `git check-attr` ne fait
 * que résoudre les motifs de `.gitattributes` — il ne lit jamais le contenu
 * d'un fichier — donc sous `* text=auto eol=lf` (motif universel, dernière
 * ligne gagne), `eolByFile.get(f)` vaut `'lf'` pour TOUS les chemins suivis,
 * binaires compris : la branche `unspecified && isLikelyBinaryOnDisk(...)`
 * ci-dessous n'est mécaniquement jamais prise (mesuré : 286 `lf`, 0
 * `unspecified` sur ce dépôt). Conservée quand même, à coût nul : c'est ce
 * que le § Tests de la spec (SKILL-136) prescrit comme comportement voulu
 * pour un éventuel binaire suivi, et l'assertion reste vraie que la branche
 * soit prise ou non.
 */
function isLikelyBinaryOnDisk(relPath) {
  const abs = path.join(REPO_ROOT, relPath);
  let buf;
  try {
    buf = fs.readFileSync(abs);
  } catch {
    return false;
  }
  return buf.subarray(0, 8000).includes(0);
}

describe('SKILL-136 — verrou universel de fin de ligne (.gitattributes)', () => {
  // Cas 1 — tout fichier suivi reçoit eol: lf, liste DÉRIVÉE de git ls-files.
  // ⚛ Mutation-témoin : retirer la ligne `* text=auto eol=lf` de
  // `.gitattributes` → ce test rougit, en nommant les fichiers redevenus
  // `unspecified`.
  it("tout fichier suivi par git reçoit eol: lf, sauf les binaires détectés (unspecified)", () => {
    const files = gitLsFiles();
    expect(files.length, 'git ls-files -z a rendu une liste vide.').toBeGreaterThan(0);

    const eolByFile = gitCheckAttrStdin(files, 'eol');

    const offenders = [];
    for (const f of files) {
      const eol = eolByFile.get(f);
      if (eol === 'lf') continue;
      if (eol === 'unspecified' && isLikelyBinaryOnDisk(f)) continue;
      offenders.push(`${f} → eol: ${eol}`);
    }
    expect(
      offenders,
      `Fichiers texte dont eol n'est pas "lf" (les binaires détectés sont tolérés ` +
        `à "unspecified") :\n${offenders.join('\n')}`
    ).toEqual([]);
    // ⚠️ Pas de garde « vert par vide » séparée ici : `expect(files.length)
    // .toBeGreaterThan(0)` ci-dessus la couvre déjà, et toute assertion
    // supplémentaire sur `offenders` ne serait jamais évaluée en cas d'échec
    // — `expect(offenders).toEqual([])` interrompt le test avant elle.
  });

  // Cas 2 — la ligne universelle est la DERNIÈRE ligne active de
  // `.gitattributes` (commentaires et lignes vides exclus). C'est ce qui lui
  // donne sa précédence sur les entrées nommées ci-dessus.
  // ⚛ Mutation-témoin : insérer une entrée nommée (ex. `foo.txt text eol=lf`)
  // APRÈS la ligne universelle → ce test rougit.
  it('la ligne `* text=auto eol=lf` est la dernière ligne active de .gitattributes', () => {
    const lines = fs.readFileSync(GITATTRIBUTES, 'utf8').split(/\r\n|\n/);
    const activeLines = lines
      .map((text, idx) => ({ text: text.trim(), lineNumber: idx + 1 }))
      .filter((l) => l.text.length > 0 && !l.text.startsWith('#'));

    expect(activeLines.length, '.gitattributes ne porte aucune ligne active.').toBeGreaterThan(0);

    const lastActive = activeLines[activeLines.length - 1];
    expect(
      lastActive.text,
      `La dernière ligne active de .gitattributes (ligne ${lastActive.lineNumber}) ` +
        `n'est pas le verrou universel attendu.`
    ).toBe('* text=auto eol=lf');
  });

  // Cas 3 — la ligne universelle est située après la 36ᵉ ligne du fichier.
  // Assertion sur l'INDICE seul — aucun texte de ligne de .gitattributes
  // n'est cité ici, pour ne pas devenir soi-même une référence pendante
  // scannée par M2 (commands-shape-coherence.test.js).
  // ⚛ Mutation-témoin : déplacer la ligne universelle avant la 36ᵉ ligne →
  // ce test rougit (et M2 rougit aussi, séparément).
  it('la ligne universelle est positionnée après la 36ᵉ ligne de .gitattributes', () => {
    const lines = fs.readFileSync(GITATTRIBUTES, 'utf8').split(/\r\n|\n/);
    const universalLineIndex = lines.findIndex((l) => l.trim() === '* text=auto eol=lf');
    expect(universalLineIndex, "la ligne universelle n'a pas été trouvée dans .gitattributes.").toBeGreaterThanOrEqual(0);

    const universalLineNumber = universalLineIndex + 1;
    expect(
      universalLineNumber,
      `La ligne universelle est en ligne ${universalLineNumber} : elle doit être ` +
        `après la 36ᵉ ligne (les exemptions de M2 y épinglent deux ancres).`
    ).toBeGreaterThan(36);
  });
});
