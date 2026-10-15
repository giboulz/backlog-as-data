// SKILL-148 — détecteur « tour rendu sur une intention » dans les transcripts
// (~/.claude/projects/<slug>/*.jsonl). Sorti de SKILL-135 (clause 3) : le
// défaut « l'orchestrateur annonce l'action suivante puis termine son tour
// sans l'exécuter » ne laisse aucune trace dans les artefacts du cycle — il en
// laisse une dans le transcript, cf. specs/skill-148.md § Problème, constat 2.
//
// Ce script ne mute rien : lecture seule, JSON structuré sur stdout. Même
// régime que `baseline.mjs`, dont il réutilise `parseSession` — aucun second
// lecteur de JSONL (D1).
//
// Deux compteurs, pas un (D2) :
//   - candidat  : la dernière phrase non vide du texte de l'assistant exprime
//                 une intention d'agir à la première personne et n'est pas une
//                 question.
//   - confirmé  : un candidat dont le message utilisateur suivant est une
//                 relance (« pourquoi tu t'arrêtes »…). C'est le défaut
//                 ATTESTÉ ; le candidat en est la borne haute. Aucun des deux
//                 n'est « le » taux (D2).
//
// Ce script NE PRÉVIENT rien et ne juge rien (hors-scope : seuil/alerte) : il
// mesure.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSession } from './baseline.mjs';

// Verbes d'intention à la première personne (formes normalisées : minuscules,
// sans diacritiques — cf. normalizeLoose). Liste extensible sur constat
// (hors-scope : précision au-delà des cas du § Tests, specs/skill-148.md).
export const INTENT_VERBS = [
  'je lance',
  'je vais',
  "j'enchaine",
  'je passe a',
  'je poursuis',
];

// Motifs de relance humaine — casse et accents tolérés (normalisés avant
// comparaison). « tu t'arrete » est un SOUS-TEXTE volontairement sans le
// « s » final : il matche aussi bien « tu t'arrêtes » que « tu t'arrête »/« tu
// t'arrete » une fois les diacritiques ôtés (D2, specs/skill-148.md).
export const RELAUNCH_PATTERNS = ["tu t'arrete", 'pourquoi y a rien'];

// Longueur, en caractères, des extraits tronqués dans chaque `cases[]` (D3).
export const EXCERPT_LENGTH = 200;

// Types d'entrées de transcript qui sont de vrais tours de conversation — même
// définition que `baseline.mjs` (CONVERSATION_TYPES), reprise ici pour ne pas
// créer de couplage vers une constante non exportée.
const CONVERSATION_TYPES = new Set(['user', 'assistant']);

// Préfixes de texte propres au harnais (notifications de tâche de fond,
// commandes, rappels système…) : un message qui commence par l'un d'eux n'est
// jamais un « vrai » message utilisateur, même si son `type` est `"user"` (D2).
const HARNESS_PREFIXES = ['<task-notification', '<command-', '<local-command', '<system-reminder'];

function normalizeLoose(text) {
  return String(text)
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

function contentBlocks(entry) {
  const content = entry?.message?.content;
  return Array.isArray(content) ? content : [];
}

// Texte d'un message utilisateur, ou `null` si le contenu n'est pas un texte
// exploitable (ex. `tool_result`, contenu mixte). Un `tool_result` n'est
// JAMAIS un vrai message utilisateur (D2) — c'est exactement ce que ce `null`
// encode : `content` est un tableau de blocs, mais pas tous `text`.
function extractUserText(entry) {
  const content = entry?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    if (content.length > 0 && content.every((b) => b?.type === 'text' && typeof b.text === 'string')) {
      return content.map((b) => b.text).join('\n');
    }
    return null;
  }
  return null;
}

/**
 * Un « vrai » message utilisateur (D2) : `type: "user"`, pas `isMeta`, contenu
 * texte (chaîne, ou blocs tous `text`), et pas un message de harnais (préfixe
 * réservé). Un `tool_result` n'en est jamais un.
 */
export function isRealUserMessage(entry) {
  if (!entry || entry.type !== 'user') return false;
  if (entry.isMeta === true) return false;
  const text = extractUserText(entry);
  if (text === null) return false;
  const trimmed = text.trimStart();
  return !HARNESS_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
}

// Frontière de phrase : `.`/`!`/`?` suivi d'un blanc (espace ou saut de
// ligne) puis d'une lettre majuscule ou d'un guillemet ouvrant. Un point
// interne (numéro d'étape « 6.4.5. », nom de fichier « turn-yield.mjs. »,
// gras Markdown final « **texte.** ») n'est JAMAIS suivi de ce motif — il
// n'ouvre donc aucune coupure. Sans cette frontière nulle part dans le
// texte, celui-ci reste une seule phrase (revu SKILL-148 finding 1 : la
// regex `/[^.!?\n]+[.!?]?/g` coupait sur CHAQUE point, rendant `"5."` ou
// `"**"` comme « dernière phrase »).
const SENTENCE_BOUNDARY = /(?<=[.!?])\s+(?=[\p{Lu}"«])/u;

/**
 * Dernière phrase non vide d'un texte, ponctuation terminale conservée (`?`
 * inclus — c'est elle qui distingue une intention d'une question, cf.
 * `isIntentSentence`). Rend `''` sur une entrée non exploitable.
 */
export function lastSentence(text) {
  if (typeof text !== 'string') return '';
  const trimmed = text.trim();
  if (trimmed.length === 0) return '';
  const parts = trimmed.split(SENTENCE_BOUNDARY);
  return parts[parts.length - 1].trim();
}

/**
 * Une phrase exprime une intention d'agir à la première personne (D2) : elle
 * contient un des `INTENT_VERBS` et ne se termine PAS par `?` — une question
 * (« Je lance la découpe ? ») n'est jamais un candidat.
 */
export function isIntentSentence(sentence) {
  if (typeof sentence !== 'string') return false;
  const trimmed = sentence.trim();
  if (trimmed.length === 0 || trimmed.endsWith('?')) return false;
  const normalized = normalizeLoose(trimmed);
  return INTENT_VERBS.some((verb) => normalized.includes(verb));
}

/** Un texte de message utilisateur est une relance (D2), casse/accents tolérés. */
export function isRelaunch(text) {
  if (typeof text !== 'string') return false;
  const normalized = normalizeLoose(text);
  return RELAUNCH_PATTERNS.some((pattern) => normalized.includes(pattern));
}

function isConversationEntry(entry) {
  return Boolean(entry) && CONVERSATION_TYPES.has(entry.type);
}

// A : une entrée `assistant` dont `message.stop_reason` vaut `end_turn` et
// dont le contenu ne porte AUCUN bloc `tool_use` (D2).
function isTurnEndCandidateEntry(entry) {
  if (!entry || entry.type !== 'assistant') return false;
  if (entry.message?.stop_reason !== 'end_turn') return false;
  return !contentBlocks(entry).some((b) => b?.type === 'tool_use');
}

function assistantText(entry) {
  return contentBlocks(entry)
    .filter((b) => b?.type === 'text' && typeof b.text === 'string')
    .map((b) => b.text)
    .join('\n');
}

/**
 * Les couples (A, U) d'une session (D2). U est la PROCHAINE entrée de
 * conversation après A (`user`/`assistant` — les autres types, harnais, sont
 * ignorés pour cette recherche), à condition que ce soit un vrai message
 * utilisateur : sinon, AUCUN couple n'est rattaché à A (ex. un `tool_result`
 * immédiatement après A — le vrai message qui le suit, s'il existe, n'est pas
 * recherché plus loin).
 */
export function findTurnYields(entries) {
  const results = [];
  if (!Array.isArray(entries)) return results;
  for (let i = 0; i < entries.length; i += 1) {
    const a = entries[i];
    if (!isTurnEndCandidateEntry(a)) continue;
    let j = i + 1;
    while (j < entries.length && !isConversationEntry(entries[j])) j += 1;
    if (j >= entries.length) continue;
    const u = entries[j];
    if (!isRealUserMessage(u)) continue;
    const sentence = lastSentence(assistantText(a));
    const candidate = isIntentSentence(sentence);
    const confirmed = candidate && isRelaunch(extractUserText(u));
    results.push({ A: a, U: u, candidate, confirmed });
  }
  return results;
}

function truncateEnd(text, length) {
  return text.length <= length ? text : text.slice(text.length - length);
}

function truncateStart(text, length) {
  return text.length <= length ? text : text.slice(0, length);
}

function readFileSafe(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
}

/**
 * Parcourt `<root>/<projet>/*.jsonl` (défaut `~/.claude/projects`) et rend
 * `{ generatedAt, totals, cases }`, ou `{ error }` si `root` lui-même est
 * illisible (D3). Lecture seule — aucune écriture, nulle part. Un dossier de
 * projet illisible, un fichier illisible, ou une session dont le dépouillement
 * échoue n'interrompent PAS le lot : sautés, silencieusement, le reste continue
 * — même contrat que `runBaseline`.
 */
export function runTurnYield(root) {
  let projectDirs;
  try {
    projectDirs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory());
  } catch (err) {
    return { error: `Impossible de lire ${root} : ${err.message}` };
  }

  let turnEnds = 0;
  let candidates = 0;
  let confirmed = 0;
  const cases = [];

  for (const dir of projectDirs) {
    const projectPath = path.join(root, dir.name);
    let files;
    try {
      files = fs.readdirSync(projectPath).filter((f) => f.endsWith('.jsonl'));
    } catch {
      continue; // dossier de projet illisible : n'interrompt pas le lot
    }
    for (const file of files) {
      const raw = readFileSafe(path.join(projectPath, file));
      if (raw === null) continue; // fichier illisible : n'interrompt pas le lot
      let yields;
      try {
        const entries = parseSession(raw);
        yields = findTurnYields(entries);
      } catch {
        continue; // session illisible : n'interrompt pas le lot
      }
      const sessionId = file.replace(/\.jsonl$/, '');
      for (const { A, U, candidate, confirmed: isConfirmed } of yields) {
        turnEnds += 1;
        if (!candidate) continue;
        candidates += 1;
        if (isConfirmed) confirmed += 1;
        cases.push({
          project: dir.name,
          sessionId,
          timestamp: typeof A.timestamp === 'string' ? A.timestamp : null,
          confirmed: isConfirmed,
          excerptA: truncateEnd(assistantText(A), EXCERPT_LENGTH),
          excerptU: truncateStart(extractUserText(U) || '', EXCERPT_LENGTH),
        });
      }
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    totals: { turnEnds, candidates, confirmed },
    cases,
  };
}

/** Point d'entrée CLI : appelle `runTurnYield` et écrit le JSON sur stdout. */
export function main(argv = process.argv.slice(2)) {
  const root = argv[0] || path.join(os.homedir(), '.claude', 'projects');
  const result = runTurnYield(root);
  if (result.error) {
    process.stderr.write(`${result.error}\n`);
    process.exitCode = 1;
    return;
  }
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main();
}
