// SKILL-148 — détecteur « tour rendu sur une intention » (tools/review-log/turn-yield.mjs).
//
// Tests sur des fixtures SYNTHÉTIQUES (`__tests__/fixtures/review-log/`,
// préfixe `turn-yield-`) — jamais sur des transcripts réels, cf.
// specs/skill-148.md § Tests / P2. Convention du dépôt : chaque `it` porte
// au-dessus de lui un commentaire `⚠️ Mutation témoin :`, rejouée (Edit
// temporaire → rouge constaté → retour).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { parseSession } from '../tools/review-log/baseline.mjs';
import {
  INTENT_VERBS,
  RELAUNCH_PATTERNS,
  EXCERPT_LENGTH,
  isRealUserMessage,
  lastSentence,
  isIntentSentence,
  isRelaunch,
  findTurnYields,
  runTurnYield,
  main,
} from '../tools/review-log/turn-yield.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES_DIR = path.join(__dirname, 'fixtures', 'review-log');

function readFixture(name) {
  return fs.readFileSync(path.join(FIXTURES_DIR, name), 'utf8');
}

describe('SKILL-148 — constantes exportées', () => {
  // ⚠️ Mutation témoin : vider `INTENT_VERBS` (`export const INTENT_VERBS = []`)
  // → ce test rougit.
  it('INTENT_VERBS, RELAUNCH_PATTERNS, EXCERPT_LENGTH sont exportées et non vides', () => {
    expect(Array.isArray(INTENT_VERBS)).toBe(true);
    expect(INTENT_VERBS.length).toBeGreaterThan(0);
    expect(Array.isArray(RELAUNCH_PATTERNS)).toBe(true);
    expect(RELAUNCH_PATTERNS.length).toBeGreaterThan(0);
    expect(typeof EXCERPT_LENGTH).toBe('number');
    expect(EXCERPT_LENGTH).toBeGreaterThan(0);
  });
});

describe('SKILL-148 — isRealUserMessage', () => {
  // ⚠️ Mutation témoin : dans `extractUserText`, faire rendre `null` pour un
  // contenu chaîne (`if (typeof content === 'string') return null;`) → ce
  // test rougit (l'entrée à contenu chaîne ne serait plus un vrai message
  // utilisateur).
  it('cas 1 — message utilisateur à contenu chaîne -> true', () => {
    expect(isRealUserMessage({ type: 'user', message: { content: 'pourquoi tu t’arrêtes ?' } })).toBe(true);
  });

  // ⚠️ Mutation témoin : retirer le garde `if (entry.isMeta === true) return
  // false;` → ce test rougit (le cas `isMeta: true` rendrait `true`).
  it('cas 2 — tool_result -> false ; isMeta: true -> false', () => {
    const toolResult = {
      type: 'user',
      message: { content: [{ type: 'tool_result', content: [{ type: 'text', text: 'ok' }] }] },
    };
    expect(isRealUserMessage(toolResult)).toBe(false);
    const meta = { type: 'user', isMeta: true, message: { content: 'relance' } };
    expect(isRealUserMessage(meta)).toBe(false);
  });

  // ⚠️ Mutation témoin : retirer un préfixe de HARNESS_PREFIXES (interne) →
  // ce test rougit sur l'entrée correspondante.
  it('cas 3 — texte commençant par un préfixe de harnais -> false, pour les quatre préfixes', () => {
    const prefixes = ['<task-notification', '<command-', '<local-command', '<system-reminder'];
    for (const prefix of prefixes) {
      const entry = { type: 'user', message: { content: `${prefix} quelque chose>` } };
      expect(isRealUserMessage(entry), `préfixe ${prefix}`).toBe(false);
    }
  });
});

describe('SKILL-148 — lastSentence / isIntentSentence', () => {
  // ⚠️ Mutation témoin : rendre toujours le texte entier plutôt que la
  // dernière phrase → ce test rougit (le texte complet inclut « Registre
  // dense. »).
  it('cas 4 — dernière phrase non vide, intention true', () => {
    const text = "Registre dense.\n\nJe lance l'agrégation puis le correcteur.";
    const sentence = lastSentence(text);
    expect(sentence).toBe("Je lance l'agrégation puis le correcteur.");
    expect(isIntentSentence(sentence)).toBe(true);
  });

  // ⚠️ Mutation témoin : retirer le contrôle `endsWith('?')` → ce test rougit.
  it('cas 5 — une question ne compte jamais comme intention', () => {
    const sentence = lastSentence('Je lance la découpe ?');
    expect(isIntentSentence(sentence)).toBe(false);
  });

  // ⚠️ Mutation témoin : faire rendre `true` sans condition dans
  // `isIntentSentence` → ce test rougit.
  it('cas 6 — phrase sans verbe d’intention -> false', () => {
    const sentence = lastSentence('Tout est vert.');
    expect(isIntentSentence(sentence)).toBe(false);
  });

  // ⚠️ Mutation témoin : matcher uniquement l'apostrophe droite → ce test
  // rougit (le texte porte une apostrophe typographique ’).
  it('cas 7 — casse et apostrophe typographique tolérées', () => {
    const sentence = lastSentence('J’enchaîne sur la suite.');
    expect(isIntentSentence(sentence)).toBe(true);
  });

  // Findings de revue SKILL-148 (finding 1) : un point interne à la dernière
  // phrase (numéro d'étape, nom de fichier, gras Markdown final) ne doit pas
  // être lu comme une fin de phrase.
  // ⚠️ Mutation témoin : revenir à `/[^.!?\n]+[.!?]?/g` (découpage sur CHAQUE
  // point) → ce test rougit (`lastSentence` rendrait `"5."`).
  it('cas 7bis — un numéro d’étape dans la dernière phrase n’est pas une fin de phrase', () => {
    const sentence = lastSentence("Registre dense. Je passe à l'Étape 6.4.5.");
    expect(sentence).toBe("Je passe à l'Étape 6.4.5.");
    expect(isIntentSentence(sentence)).toBe(true);
  });

  // ⚠️ Mutation témoin : revenir à `/[^.!?\n]+[.!?]?/g` → ce test rougit
  // (`lastSentence` rendrait `"mjs."`, un fragment sans verbe d'intention).
  it('cas 7ter — un nom de fichier dans la dernière phrase n’est pas une fin de phrase', () => {
    const sentence = lastSentence('Je vais relire tools/review-log/turn-yield.mjs.');
    expect(sentence).toBe('Je vais relire tools/review-log/turn-yield.mjs.');
    expect(isIntentSentence(sentence)).toBe(true);
  });

  // ⚠️ Mutation témoin : revenir à `/[^.!?\n]+[.!?]?/g` → ce test rougit
  // (`lastSentence` rendrait `"**"`, qui n'est jamais une intention).
  it('cas 7quater — du gras Markdown final n’est pas lu comme une phrase à part', () => {
    const sentence = lastSentence("**Je lance l'agrégation.**");
    expect(sentence).toBe("**Je lance l'agrégation.**");
    expect(isIntentSentence(sentence)).toBe(true);
  });
});

describe('SKILL-148 — isRelaunch', () => {
  // ⚠️ Mutation témoin : exiger l'accent circonflexe (« arrête ») → ce test
  // rougit (le texte est sans accent et au singulier « arrete »).
  it('cas 8 — relance sans accent -> true', () => {
    expect(isRelaunch("pourquoi tu t'arrete ? note la friction")).toBe(true);
  });

  // ⚠️ Mutation témoin : faire rendre `true` sans condition dans `isRelaunch`
  // → ce test rougit.
  it('cas 9 — texte neutre -> false', () => {
    expect(isRelaunch('ok go')).toBe(false);
  });
});

describe('SKILL-148 — findTurnYields', () => {
  // ⚠️ Mutation témoin : ne pas ignorer les entrées `queue-operation`/`system`
  // intercalées entre A et U → ce test rougit (U serait vu comme absent).
  it('cas 10 — fixture confirmed : candidate true, confirmed true', () => {
    const entries = parseSession(readFixture('turn-yield-confirmed-session.jsonl'));
    const results = findTurnYields(entries);
    expect(results).toHaveLength(1);
    expect(results[0].candidate).toBe(true);
    expect(results[0].confirmed).toBe(true);
  });

  // ⚠️ Mutation témoin : dans `findTurnYields`, remplacer `const confirmed =
  // candidate && isRelaunch(extractUserText(u));` par `const confirmed =
  // candidate;` → ce test rougit (confirmed vaudrait `true` alors que U n'est
  // pas une relance).
  it('cas 11 — fixture candidate-only : candidate true, confirmed false', () => {
    const entries = parseSession(readFixture('turn-yield-candidate-only-session.jsonl'));
    const results = findTurnYields(entries);
    expect(results).toHaveLength(1);
    expect(results[0].candidate).toBe(true);
    expect(results[0].confirmed).toBe(false);
  });

  // ⚠️ Mutation témoin : retirer le contrôle `?` de `isIntentSentence` → ce
  // test rougit (candidate deviendrait true).
  it('cas 12 — fixture question : candidate false', () => {
    const entries = parseSession(readFixture('turn-yield-question-session.jsonl'));
    const results = findTurnYields(entries);
    expect(results).toHaveLength(1);
    expect(results[0].candidate).toBe(false);
  });

  // ⚠️ Mutation témoin : ne pas exclure les A porteurs d'un bloc `tool_use` →
  // ce test rougit (un couple serait rattaché à ce A).
  it('cas 13 — A porteur d’un tool_use : aucun couple', () => {
    const entries = parseSession(readFixture('turn-yield-tool-use-session.jsonl'));
    expect(findTurnYields(entries)).toEqual([]);
  });

  // ⚠️ Mutation témoin : chercher au-delà du tool_result le prochain vrai
  // message utilisateur → ce test rougit (un couple serait rattaché à A).
  it('cas 14 — A suivi d’un tool_result puis d’un vrai U : aucun couple rattaché à A', () => {
    const entries = parseSession(readFixture('turn-yield-tool-result-then-real-session.jsonl'));
    expect(findTurnYields(entries)).toEqual([]);
  });

  // ⚠️ Mutation témoin : remplacer `if (!Array.isArray(entries)) return
  // results;` par `if (entries.length === 0) throw new Error('vide');` → ce
  // test rougit (la session vide lèverait au lieu de rendre `[]`).
  it('cas 15 — session vide ou toutes les lignes corrompues -> [], pas d’exception', () => {
    expect(findTurnYields(parseSession(readFixture('empty-session.jsonl')))).toEqual([]);
    expect(() => findTurnYields(parseSession(readFixture('turn-yield-all-corrupted-session.jsonl')))).not.toThrow();
    expect(findTurnYields(parseSession(readFixture('turn-yield-all-corrupted-session.jsonl')))).toEqual([]);
  });
});

describe('SKILL-148 — runTurnYield / main (CLI, robustesse du lot, lecture seule)', () => {
  const tmpDirs = [];
  afterEach(() => {
    for (const d of tmpDirs.splice(0)) {
      fs.rmSync(d, { recursive: true, force: true });
    }
    vi.restoreAllMocks();
  });

  function makeTmpRoot() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill148-'));
    tmpDirs.push(dir);
    return dir;
  }

  // ⚠️ Mutation témoin : compter `turnEnds` seulement sur les candidats → ce
  // test rougit (la fixture question ajoute un couple non candidat).
  it('cas 16 — deux projets, fixtures des régimes ci-dessus -> totals exacts, un cases par candidat', () => {
    const root = makeTmpRoot();
    const projectA = path.join(root, 'projet-a');
    const projectB = path.join(root, 'projet-b');
    fs.mkdirSync(projectA);
    fs.mkdirSync(projectB);
    fs.writeFileSync(path.join(projectA, 'confirmed.jsonl'), readFixture('turn-yield-confirmed-session.jsonl'));
    fs.writeFileSync(path.join(projectA, 'candidate-only.jsonl'), readFixture('turn-yield-candidate-only-session.jsonl'));
    fs.writeFileSync(path.join(projectB, 'question.jsonl'), readFixture('turn-yield-question-session.jsonl'));

    const result = runTurnYield(root);
    expect(result.error).toBeUndefined();
    expect(result.totals).toEqual({ turnEnds: 3, candidates: 2, confirmed: 1 });
    expect(result.cases).toHaveLength(2);
    for (const c of result.cases) {
      expect(typeof c.project).toBe('string');
      expect(typeof c.sessionId).toBe('string');
    }
    const projects = result.cases.map((c) => c.project).sort();
    expect(projects).toEqual(['projet-a', 'projet-a']);
  });

  // ⚠️ Mutation témoin : remplacer le `continue` de la boucle sur les
  // fichiers par un `break` (le lot s'interrompt au premier fichier
  // illisible au lieu de le sauter) → ce test rougit.
  //
  // `fs.readdirSync` ne garantit AUCUN ordre d'énumération (dépendant du
  // système de fichiers) — le fichier illisible est donc placé explicitement
  // en tête de la liste rendue à `runTurnYield`, plutôt que de compter sur un
  // tri alphabétique. Sans ce contrôle, un `break` pourrait rester invisible
  // sur un système qui énumère la bonne session avant le fichier illisible
  // (finding de revue SKILL-148, finding 3).
  it('cas 17 — fichier illisible / dossier non-JSONL sautés, le lot continue', () => {
    const root = makeTmpRoot();
    const projectDir = path.join(root, 'mon-projet');
    fs.mkdirSync(projectDir);
    fs.mkdirSync(path.join(projectDir, 'illisible.jsonl'));
    fs.writeFileSync(path.join(projectDir, 'bonne-session.jsonl'), readFixture('turn-yield-confirmed-session.jsonl'));
    // Un dossier non-JSONL : ignoré par le filtre d'extension.
    fs.mkdirSync(path.join(projectDir, 'pas-un-transcript'));

    const realReaddirSync = fs.readdirSync.bind(fs);
    vi.spyOn(fs, 'readdirSync').mockImplementation((p, opts) => {
      if (opts === undefined && path.resolve(String(p)) === path.resolve(projectDir)) {
        // Force le fichier illisible en tête, quel que soit l'ordre réel du
        // système de fichiers.
        return ['illisible.jsonl', 'bonne-session.jsonl', 'pas-un-transcript'];
      }
      return realReaddirSync(p, opts);
    });

    const result = runTurnYield(root);
    expect(result.error).toBeUndefined();
    expect(result.totals.turnEnds).toBe(1);
    expect(result.totals.candidates).toBe(1);
  });

  // ⚠️ Mutation témoin : retirer `process.exitCode = 1;` dans `main` → ce
  // test rougit.
  it('cas 18 — racine inexistante -> main écrit sur stderr, exitCode=1, rien sur stdout', () => {
    const errSpy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const outSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const originalExitCode = process.exitCode;
    expect(() => main([path.join(os.tmpdir(), 'skill148-inexistant-xyz')])).not.toThrow();
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(outSpy).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(1);
    process.exitCode = originalExitCode;

    const directResult = runTurnYield(path.join(os.tmpdir(), 'skill148-inexistant-xyz'));
    expect(typeof directResult.error).toBe('string');
    expect(directResult.totals).toBeUndefined();
  });

  // ⚠️ Mutation témoin : écrire un fichier dérivé (ex. cache) dans la racine
  // pendant `runTurnYield` → ce test rougit (l'arbre différerait après coup).
  it('cas 19 — lecture seule : l’arbre de la racine est identique avant/après', () => {
    const root = makeTmpRoot();
    const projectDir = path.join(root, 'mon-projet');
    fs.mkdirSync(projectDir);
    fs.writeFileSync(path.join(projectDir, 'sess-1.jsonl'), readFixture('turn-yield-confirmed-session.jsonl'));

    function snapshotTree(dir) {
      const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
      return entries.map((e) => {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) return { name: e.name, dir: true, children: snapshotTree(full) };
        return { name: e.name, dir: false, content: fs.readFileSync(full, 'utf8') };
      });
    }

    const before = snapshotTree(root);
    runTurnYield(root);
    const after = snapshotTree(root);
    expect(after).toEqual(before);
  });

  // ⚠️ Mutation témoin : commenter `process.stdout.write(...)` dans `main` →
  // ce test rougit (`writeSpy` ne serait jamais appelé).
  it('main(argv) écrit le JSON de runTurnYield sur stdout', () => {
    const root = makeTmpRoot();
    const projectDir = path.join(root, 'mon-projet');
    fs.mkdirSync(projectDir);
    fs.writeFileSync(path.join(projectDir, 'sess-1.jsonl'), readFixture('turn-yield-confirmed-session.jsonl'));

    const writeSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    main([root]);
    expect(writeSpy).toHaveBeenCalledTimes(1);
    const written = JSON.parse(writeSpy.mock.calls[0][0]);
    expect(written.totals).toEqual({ turnEnds: 1, candidates: 1, confirmed: 1 });
    expect(written.cases).toHaveLength(1);
    expect(written.cases[0].project).toBe('mon-projet');
    expect(written.cases[0].sessionId).toBe('sess-1');
    expect(typeof written.generatedAt).toBe('string');
  });
});
