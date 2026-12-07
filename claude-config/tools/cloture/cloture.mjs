#!/usr/bin/env node
// tools/cloture/cloture.mjs — l'outil de `/cloture` (SKILL-176,
// specs/skill-176.md, D2 à D8).
//
// Quatre verbes, appelés par `commands/cloture.md` avant l'archivage d'une
// conversation (et, pour `tasks`, par `commands/sdd-run-ticket.md`, SKILL-228) :
//
//   node cloture.mjs agents  --repo <chemin> [--session-id <id>] [--projects-root <chemin>]
//   node cloture.mjs roots   --repo <chemin> [--session-id <id>] [--projects-root <chemin>]
//   node cloture.mjs ignores --repo <chemin>
//   node cloture.mjs tasks   --agent <agent-id> [--session-id <id>] [--projects-root <chemin>]
//
// `agents` lit, dans le transcript de la conversation (et ceux de ses
// sous-agents), les agents lancés avec `isolation: "worktree"` ; retrouve leur
// worktree dans `git worktree list --porcelain` ; retire ceux qui sont propres,
// finis, sans tâche d'arrière-plan ouverte et sans commit hors de `main` ; rend
// une ligne JSON par agent. Un agent fini dont une tâche d'arrière-plan reste
// ouverte sort `kept-orphan`, avec les ids à arrêter par `TaskStop` (SKILL-229) ;
// l'outil, lui, n'arrête rien. Un dossier résiduel SANS fichier — retrait à
// moitié, ou lancement sans entrée git — est retiré (SKILL-229).
// `tasks` (SKILL-229) rend UNE ligne JSON `{ agent, transcript, tasks }` : les
// tâches d'arrière-plan encore ouvertes dans le transcript propre d'un agent,
// sans rien modifier.
// `roots` rend une ligne JSON par dépôt touché par la conversation (D6), sans
// rien modifier.
// `ignores` (SKILL-187, specs/skill-187.md) rend une ligne JSON par entrée
// ignorée du worktree de session, avec son verdict : elle ne bloque
// l'archivage que si elle serait PERDUE par le nettoyage du worktree. Il ne lit
// aucun transcript.
//
// Trois principes :
//
//  1. **Le transcript, pas la mémoire (D2).** Il est résolu par
//     `resolveTranscript`, IMPORTÉ de `tools/review-log/write.mjs` — jamais
//     recopié. Seul le résultat d'un `Agent` peut déclarer un agent : un
//     « Refusing to use » lu dans le résultat d'un `Read` ou d'un `Bash` cite
//     l'agent d'une AUTRE session (une mesure qui dépouille des transcripts).
//  2. **Best-effort (D8).** Une fois les arguments valides, l'outil sort 0 : un
//     échec sur un agent ou un dépôt se rapporte (`issue: error`, `detail`,
//     stderr), il n'arrête pas le suivant.
//  3. **Testable sans I/O imposées.** `main(argv, deps)` rend `{ code, stdout,
//     stderr }` et c'est l'enveloppe CLI, en bas, qui appelle `process.exit`
//     (modèle : `tools/sdd/preflight.mjs`). `deps.run` injecte l'exécution de
//     git, `deps.fs` l'accès disque (modèle : le `run` de
//     `tools/review-log/write.mjs`).
//
// ⛔ Aucun `git commit`, `push`, `stash`, ni `worktree remove --force` : un
// worktree que git refuse de retirer est rapporté, jamais forcé.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { resolveTranscript } from '../review-log/write.mjs';
import { parseSession } from '../review-log/baseline.mjs';
import { toPosixPath, normalizePath, defaultRun, runGit, messageErreur } from '../sdd/preflight.mjs';

const BASE_REF = 'main';
const AGENT_TOOL = 'Agent';
const SHELL_TOOLS = new Set(['Bash', 'PowerShell']);
const AGENT_NAME_RE = /^agent-[A-Za-z0-9_-]+$/;
const AGENT_ID_RE = /^[A-Za-z0-9_-]+$/;
const REFUSAL_RE = /Refusing to use (.+?) as an isolation worktree/;
// Une commande `preflight.mjs resolve`, sous ses deux formes réelles :
// `node "$PREFLIGHT" resolve --ticket …` et `node tools/sdd/preflight.mjs resolve …`.
const PREFLIGHT_RESOLVE_RE = /preflight[\s\S]*?\bresolve\s+--/i;
const ROOT_FIELD_RE = /"(targetRoot|worktreePath)"\s*:\s*("(?:[^"\\]|\\.)*")/g;

const USAGE =
  'usage : cloture.mjs agents|roots --repo <chemin> [--session-id <id>] [--projects-root <chemin>]\n' +
  '        cloture.mjs ignores --repo <chemin>\n' +
  '        cloture.mjs tasks --agent <agent-id> [--session-id <id>] [--projects-root <chemin>]\n';

// SKILL-187, D5 — ce qui se régénère et ne vaut donc jamais un blocage : une
// constante UNIQUE, étendue quand un nouveau bruit est constaté. Ce qu'elle ne
// nomme pas continue de bloquer s'il serait perdu.
const REGENERABLE = {
  segments: ['node_modules', '.next'],
  suffixes: ['.tsbuildinfo'],
  names: ['next-env.d.ts'],
};

// --- Lecture du transcript ---------------------------------------------------

// Le parseur JSONL tolérant est celui de `tools/review-log/baseline.mjs`
// (`parseSession`, exporté et testé), IMPORTÉ et non recopié : une évolution de
// la lecture des transcripts y est faite une fois pour la mesure et pour
// `/cloture`. Seul ajout : ne garder que les enregistrements objets.
function parseRecords(text) {
  return parseSession(text).filter((rec) => rec && typeof rec === 'object' && !Array.isArray(rec));
}

function blocksOf(rec) {
  const c = rec?.message?.content;
  return Array.isArray(c) ? c : [];
}

// Le `content` d'un `tool_result`, sous ses deux formes : une chaîne, ou un
// tableau de blocs `{ type: "text", text }`.
function resultText(block) {
  const c = block?.content;
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) {
    return c
      .filter((b) => b && b.type === 'text' && typeof b.text === 'string')
      .map((b) => b.text)
      .join('\n');
  }
  return '';
}

// Tous les `tool_use` du transcript, par identifiant.
function toolUses(records) {
  const map = new Map();
  for (const rec of records) {
    for (const b of blocksOf(rec)) {
      if (b && b.type === 'tool_use' && typeof b.id === 'string') {
        map.set(b.id, { name: b.name, input: b.input && typeof b.input === 'object' ? b.input : {} });
      }
    }
  }
  return map;
}

// Chaque `tool_result` du transcript, avec l'outil qui l'a produit, l'index de
// son enregistrement et le `toolUseResult` de cet enregistrement — attribué
// seulement quand l'enregistrement ne porte qu'UN `tool_result` (sinon l'écho
// du harnais serait ambigu).
function toolResults(records) {
  const uses = toolUses(records);
  const out = [];
  records.forEach((rec, index) => {
    const results = blocksOf(rec).filter((b) => b && b.type === 'tool_result' && typeof b.tool_use_id === 'string');
    for (const block of results) {
      const use = uses.get(block.tool_use_id);
      if (!use) continue;
      out.push({
        index,
        use,
        text: resultText(block),
        echo: results.length === 1 ? rec.toolUseResult : undefined,
      });
    }
  });
  return out;
}

// Les chaînes d'un enregistrement où peut vivre une fin d'agent : tout, SAUF
// l'écho `toolUseResult` et les blocs `tool_result` (un `Bash` qui affiche un
// transcript y montrerait les notifications d'une autre session).
function notificationTexts(rec, acc = [], seen = new Set()) {
  const walk = (node) => {
    if (typeof node === 'string') {
      acc.push(node);
      return;
    }
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    if (!Array.isArray(node) && node.type === 'tool_result') return;
    const entries = Array.isArray(node) ? node.map((v) => [null, v]) : Object.entries(node);
    for (const [k, v] of entries) {
      if (k === 'toolUseResult') continue;
      walk(v);
    }
  };
  walk(rec);
  return acc;
}

// L'id d'une `<task-notification>` est son `<task-id>`, lu sur le modèle de
// `TASK_ID_RE` de `tools/review-log/write.mjs` — jamais une MENTION de l'id
// ailleurs dans le texte : le `<result>` d'une notification porte le rapport
// complet de l'agent, qui peut citer l'id ou le chemin `agent-<id>` d'un AUTRE
// agent, encore actif (finding 2 de la revue). Deux resserrements de plus :
// la notification OUVRE le texte (une notification collée ou citée en milieu
// de texte n'en est pas une), et `<task-id>` en est le PREMIER enfant — la
// forme réelle (constaté le 2026-10-18 sur `~/.claude/projects/*/*.jsonl` :
// `<task-notification>\n<task-id>…</task-id>\n<tool-use-id>…`).
const NOTIFICATION_HEAD_RE = /^\s*<task-notification>\s*<task-id>([^<]+)<\/task-id>/;

// Hand-back d'un agent en arrière-plan, sous sa forme RÉELLE : un
// enregistrement `type: "attachment"` dont `attachment.origin` porte
// `handback: true` et l'id de l'agent en `senderTaskId` (et `from`), sans
// `toolUseResult` (finding 4 de la revue ; constaté le 2026-10-18 : 1 085
// hand-backs de cette forme dans `~/.claude/projects/*/*.jsonl`, aucun
// `toolUseResult` portant `handback: true`). Le rapport de l'agent, dans
// `origin.body`, n'est jamais lu : il peut citer un autre agent.
function isHandbackOf(rec, agentId) {
  if (rec.type !== 'attachment') return false;
  const origin = rec.attachment?.origin;
  if (!origin || typeof origin !== 'object' || origin.handback !== true) return false;
  return origin.senderTaskId === agentId || origin.from === agentId;
}

// Fin constatée d'un agent lancé en arrière-plan, POSTÉRIEURE à son lancement :
// son hand-back, ou la `<task-notification>` dont il est le `<task-id>`. Un
// message d'assistant n'en est jamais une.
function endedAfter(records, agentId, launchIndex) {
  for (let i = launchIndex + 1; i < records.length; i++) {
    const rec = records[i];
    if (isHandbackOf(rec, agentId)) return true;
    if (rec.type === 'assistant') continue;
    for (const t of notificationTexts(rec)) {
      const m = NOTIFICATION_HEAD_RE.exec(t);
      if (m && m[1].trim() === agentId) return true;
    }
  }
  return false;
}

// --- Tâches d'arrière-plan d'un sous-agent (SKILL-197, D2) --------------------

// Les deux formes RÉELLES d'un texte qui porte une notification de tâche
// (constaté le 2026-10-25 sur le transcript propre de l'agent de DECK-PAGE-108,
// specs/skill-197.md § Problème) : le texte S'OUVRE sur `<task-notification>`
// (prompt d'un `attachment` `queued_command`), ou il s'ouvre sur la ligne de
// préambule du harnais et la notification commence plus loin, en DÉBUT DE
// LIGNE (`message.content` d'un `user`). Les resserrements de
// `NOTIFICATION_HEAD_RE` sont conservés : `<task-id>` est le premier enfant,
// `<tool-use-id>` le suivant. `endedAfter` garde, lui, la seule forme ouvrante.
const NOTIFICATION_PREAMBLE_RE = /^\s*\[SYSTEM NOTIFICATION - NOT USER INPUT\][^\S\r\n]*\r?\n/;
const NOTIFICATION_OPENING_RE = /^\s*<task-notification>/;
const NOTIFICATION_AT_LINE_START_RE = /^<task-notification>/m;
const TASK_NOTIFICATION_RE =
  /^<task-notification>\s*<task-id>([^<]+)<\/task-id>\s*<tool-use-id>([^<]+)<\/tool-use-id>([\s\S]*?)<\/task-notification>/;
const NOTIFICATION_STATUS_RE = /<status>([^<]*)<\/status>/;
// Statuts qui ferment une tâche ; tout autre (`running`, une progression, un
// statut inconnu) la laisse ouverte.
const TERMINAL_STATUSES = new Set(['completed', 'failed', 'killed', 'stopped']);

// La reconnaissance d'une notification de tâche, écrite UNE fois : `{ taskId,
// toolUseId, status }`, ou `null` si le texte n'a aucune des deux formes.
function taskNotificationOf(text) {
  let body = null;
  if (NOTIFICATION_OPENING_RE.test(text)) body = text.trimStart();
  else if (NOTIFICATION_PREAMBLE_RE.test(text)) {
    const at = NOTIFICATION_AT_LINE_START_RE.exec(text);
    if (at) body = text.slice(at.index);
  }
  if (body === null) return null;
  const n = TASK_NOTIFICATION_RE.exec(body);
  if (!n) return null;
  const st = NOTIFICATION_STATUS_RE.exec(n[3]);
  return { taskId: n[1].trim(), toolUseId: n[2].trim(), status: st ? st[1].trim() : null };
}

/**
 * SKILL-197, D2 — les `id` des tâches d'arrière-plan lancées dans un transcript
 * de sous-agent et sans fin constatée : sans doublon, dans l'ordre
 * d'apparition, ou `[]`. Pure.
 *
 * - Tâche lancée : un bloc `tool_use` d'un enregistrement `assistant` dont
 *   `input.run_in_background === true`, quel que soit l'outil (`Agent`
 *   compris), sauf si son `tool_result` porte `is_error: true` (elle n'a jamais
 *   tourné). Les recopies (`api-request-blob`…) ne comptent pas.
 * - Fin constatée : dans un enregistrement `user` ou `attachment` seulement,
 *   une notification à l'une des deux formes réelles, dont `<tool-use-id>` vaut
 *   l'`id` de la tâche et dont le `<status>` est terminal.
 */
export function openBackgroundTasks(text) {
  const records = parseRecords(text);
  const launched = [];
  const seen = new Set();
  const failed = new Set();
  const closed = new Set();

  for (const rec of records) {
    if (rec.type === 'assistant') {
      for (const b of blocksOf(rec)) {
        if (!b || b.type !== 'tool_use' || typeof b.id !== 'string') continue;
        if (!b.input || typeof b.input !== 'object' || b.input.run_in_background !== true) continue;
        if (seen.has(b.id)) continue;
        seen.add(b.id);
        launched.push(b.id);
      }
      continue;
    }
    if (rec.type !== 'user' && rec.type !== 'attachment') continue;

    if (rec.type === 'user') {
      const results = blocksOf(rec).filter((b) => b && b.type === 'tool_result' && typeof b.tool_use_id === 'string');
      for (const r of results) if (r.is_error === true) failed.add(r.tool_use_id);
    }

    for (const t of notificationTexts(rec)) {
      const n = taskNotificationOf(t);
      if (n && TERMINAL_STATUSES.has(n.status)) closed.add(n.toolUseId);
    }
  }

  const isOpen = (id) => !failed.has(id) && !closed.has(id);
  return launched.filter(isOpen);
}

// L'id d'une tâche d'arrière-plan, tel que le harnais le rend dans le résultat
// de l'outil qui l'a lancée : « Command running in background with ID: <id>. »
// (constaté le 2026-11-09, specs/skill-229.md § Cause racine). C'est l'id que
// prend `TaskStop`.
const BACKGROUND_TASK_ID_RE = /Command running in background with ID: ([A-Za-z0-9_-]+)/;

/**
 * SKILL-229 — les tâches que `openBackgroundTasks` rend ouvertes, chacune avec
 * l'id lu dans le résultat de son `tool_use` : `[{ toolUseId, taskId }]`, dans
 * le même ordre. Pas de motif lisible (ou pas de résultat) → `taskId: null`.
 * La reconnaissance des fins n'est PAS recopiée : elle reste celle de
 * `openBackgroundTasks`. Seuls les résultats d'un enregistrement `user` sont
 * lus (une recopie `api-request-blob` n'en est pas un). Pure.
 */
export function openBackgroundTaskIds(text) {
  const open = openBackgroundTasks(text);
  if (open.length === 0) return [];
  const wanted = new Set(open);
  const ids = new Map();
  for (const rec of parseRecords(text)) {
    if (rec.type !== 'user') continue;
    for (const b of blocksOf(rec)) {
      if (!b || b.type !== 'tool_result' || !wanted.has(b.tool_use_id) || ids.has(b.tool_use_id)) continue;
      const m = BACKGROUND_TASK_ID_RE.exec(resultText(b));
      if (m) ids.set(b.tool_use_id, m[1]);
    }
  }
  return open.map((toolUseId) => ({ toolUseId, taskId: ids.get(toolUseId) ?? null }));
}

// La règle de fusion des agents, écrite UNE fois (finding 8 de la revue) : à
// l'intérieur d'un transcript comme entre transcripts (principal, puis
// sous-agents). Le premier vu est conservé, son `path` complété s'il manque,
// `running` cumulé par OU — un agent vu en cours quelque part reste en cours.
function mergeAgent(byAgent, entry) {
  const prev = byAgent.get(entry.agent);
  if (!prev) {
    byAgent.set(entry.agent, { ...entry });
    return;
  }
  prev.path = prev.path ?? entry.path;
  prev.running = prev.running || entry.running;
}

/**
 * D2 — les agents isolés d'un transcript : `[{ agent, source, path, running }]`,
 * sans doublon, dans l'ordre de première apparition. `source` vaut `launch`
 * (lancement réussi, `agentId` lu dans le `toolUseResult` du résultat) ou
 * `refusal` (le résultat porte « Refusing to use <chemin> as an isolation
 * worktree » et aucun `agentId`). `path` n'est connu que pour un refus : c'est
 * le PREMIER chemin du message, jamais le « protected checkout » cité ensuite.
 */
export function agentsFromTranscript(text) {
  const records = parseRecords(text);
  const byAgent = new Map();
  const add = (entry) => mergeAgent(byAgent, entry);

  for (const r of toolResults(records)) {
    if (r.use.name !== AGENT_TOOL || r.use.input.isolation !== 'worktree') continue;
    const echo = r.echo && typeof r.echo === 'object' && !Array.isArray(r.echo) ? r.echo : null;
    const agentId = echo && typeof echo.agentId === 'string' && AGENT_ID_RE.test(echo.agentId) ? echo.agentId : null;

    if (agentId) {
      const background = echo.status === 'async_launched' || echo.isAsync === true;
      add({
        agent: `agent-${agentId}`,
        source: 'launch',
        path: null,
        running: background && !endedAfter(records, agentId, r.index),
      });
      continue;
    }

    const m = REFUSAL_RE.exec(r.text);
    if (!m) continue;
    const wt = m[1].trim().replace(/^["']|["']$/g, '');
    const name = toPosixPath(wt).split('/').pop();
    if (!AGENT_NAME_RE.test(name)) continue;
    add({ agent: name, source: 'refusal', path: wt, running: false });
  }
  return [...byAgent.values()];
}

/**
 * D6 — les `targetRoot` et `worktreePath` rendus par une commande
 * `preflight.mjs resolve` (résultat d'un `Bash` ou d'un `PowerShell`), sans
 * doublon (comparaison sur le chemin normalisé), dans l'ordre d'apparition. Le
 * même JSON lu par un `Read` ne compte pas.
 */
export function rootsFromTranscript(text) {
  const records = parseRecords(text);
  const seen = new Set();
  const out = [];
  for (const r of toolResults(records)) {
    if (!SHELL_TOOLS.has(r.use.name)) continue;
    const cmd = typeof r.use.input.command === 'string' ? r.use.input.command : '';
    if (!PREFLIGHT_RESOLVE_RE.test(cmd)) continue;
    for (const m of r.text.matchAll(ROOT_FIELD_RE)) {
      let value;
      try {
        value = JSON.parse(m[2]);
      } catch {
        continue;
      }
      if (typeof value !== 'string' || value === '') continue;
      const key = normalizePath(value);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(value);
    }
  }
  return out;
}

// --- git worktree list --porcelain -------------------------------------------

// Le PID que porte la raison d'un verrou du harnais :
// `claude agent agent-<id> (pid N)` (SKILL-197, D3).
const LOCK_PID_RE = /\(pid (\d+)\)/;

function porcelainEntries(porcelain) {
  const entries = [];
  let cur = null;
  for (const raw of String(porcelain || '').split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (line.startsWith('worktree ')) {
      cur = {
        path: line.slice('worktree '.length),
        branch: null,
        locked: false,
        lockReason: null,
        lockPid: null,
        prunable: false,
      };
      entries.push(cur);
      continue;
    }
    if (!cur) continue;
    if (line.startsWith('branch ')) cur.branch = line.slice('branch '.length).replace(/^refs\/heads\//, '');
    else if (line === 'locked' || line.startsWith('locked ')) {
      cur.locked = true;
      cur.lockReason = line === 'locked' ? null : line.slice('locked '.length);
      const pid = cur.lockReason ? LOCK_PID_RE.exec(cur.lockReason) : null;
      cur.lockPid = pid ? Number(pid[1]) : null;
    } else if (line === 'prunable' || line.startsWith('prunable ')) cur.prunable = true;
  }
  return entries;
}

// L'entrée complète d'un agent (usage interne) : ligne `prunable` comprise, et
// le verrou sous trois champs — `locked`, `lockReason` (la raison brute, `null`
// pour une ligne nue `locked` ou sans verrou) et `lockPid` (SKILL-197, D3).
function findEntry(porcelain, agent) {
  for (const e of porcelainEntries(porcelain)) {
    if (normalizePath(e.path).endsWith('/' + agent)) return e;
  }
  return null;
}

/**
 * D3 — l'entrée de `git worktree list --porcelain` dont le chemin, normalisé,
 * finit par `/<agent>` : `{ path, branch, locked, lockPid }`, ou `null`.
 * `branch` vaut `null` pour une HEAD détachée ; `locked` est vrai avec ou sans
 * raison ; `lockPid` est le nombre que porte une raison `(pid N)`, `null`
 * sinon (SKILL-197 : lu pour le rapport seulement, jamais une garde).
 */
export function findWorktree(porcelain, agent) {
  const e = findEntry(porcelain, agent);
  return e ? { path: e.path, branch: e.branch, locked: e.locked, lockPid: e.lockPid } : null;
}

/**
 * D4 — l'`issue` d'un agent, sans I/O. La première règle qui s'applique gagne.
 *
 * Règle 1 : pas d'entrée →
 *   - (SKILL-229) lancement fini à tâche(s) d'arrière-plan ouverte(s)
 *     (`openTasks` > 0) → `kept-orphan`, AVANT le reste de la règle : un
 *     worktree désenregistré (retrait à moitié, `git worktree remove` à la
 *     main) n'arrête pas l'orpheline, qui tient encore son dossier ;
 *   - `not-registered` pour un refus dont le dossier existe, ou (SKILL-229)
 *     pour un lancement dont le dossier résiduel porte au moins un fichier
 *     (`residualFiles`) ; `absent` sinon.
 * Règle 3, révisée par SKILL-229 (le `backgroundOpen` de SKILL-197 est remplacé
 * par `openTasks` et `ownTranscript`) :
 *   - `running` → `kept-running` ;
 *   - lancement fini à tâche(s) d'arrière-plan ouverte(s) dans son transcript
 *     propre (`openTasks` > 0), verrouillé ou non → `kept-orphan`, AVANT
 *     `kept-dirty` et `kept-ahead` : arrêter la tâche d'un agent fini ne perd
 *     aucun travail ;
 *   - lancement verrouillé dont le transcript propre est introuvable
 *     (`ownTranscript` faux) → `kept-running` : la preuve n'est pas faite.
 * Défauts : `running` faux, `openTasks` 0, `ownTranscript` vrai,
 * `residualFiles` 0. Ils ne servent qu'aux appelants directs (les tests) :
 * chaque appel de `processAgent` passe ces quatre valeurs en clair, ce que
 * garde le test b8 de `__tests__/cloture-coherence.test.js`.
 */
export function decide({
  registered,
  exists,
  gitError,
  running = false,
  locked,
  source,
  dirty,
  ahead,
  openTasks = 0,
  ownTranscript = true,
  residualFiles = 0,
}) {
  if (!registered) {
    if (source === 'launch' && !running && openTasks > 0) return 'kept-orphan';
    if (source === 'refusal' && exists) return 'not-registered';
    if (source === 'launch' && residualFiles > 0) return 'not-registered';
    return 'absent';
  }
  if (gitError) return 'error';
  if (running) return 'kept-running';
  if (source === 'launch' && openTasks > 0) return 'kept-orphan';
  if (source === 'launch' && locked && !ownTranscript) return 'kept-running';
  if (dirty) return 'kept-dirty';
  if (ahead !== 0) return 'kept-ahead';
  return 'removed';
}

// --- Orchestrateur -----------------------------------------------------------

// Le lanceur git est celui de `tools/sdd/preflight.mjs` — `runGit`,
// `messageErreur`, `defaultRun`, déclarés « site UNIQUE (SKILL-166) » —,
// IMPORTÉ et non recopié (finding 6 de la revue : une copie locale avait déjà
// perdu la conversion `toPosixPath` d'une racine MSYS `/c/…`). `runGit`
// n'absorbe pas les pannes d'outillage, à dessein pour `gate.mjs` ; ici, D8
// veut un outil best-effort : l'enveloppe ci-dessous traduit l'exception en
// échec rapporté, sans arrêter l'agent ou le dépôt suivant.
function makeGit(run) {
  return (cwd, ...args) => {
    let g;
    try {
      g = runGit(cwd, args, run);
    } catch (err) {
      return { ok: false, status: null, stdout: '', reason: `git indisponible : ${err.message}` };
    }
    return {
      ok: g.status === 0,
      status: g.status,
      stdout: g.stdout,
      reason: g.status === 0 ? null : messageErreur(g, `git ${args.join(' ')}`),
    };
  };
}

function parseArgs(argv) {
  const list = Array.isArray(argv) ? argv : [];
  const verb = list[0];
  if (verb !== 'agents' && verb !== 'roots' && verb !== 'ignores' && verb !== 'tasks') {
    return { error: verb === undefined ? 'verbe absent' : `verbe inconnu : ${verb}` };
  }
  // `ignores` ne lit aucun transcript (SKILL-187, D1) : `--session-id` et
  // `--projects-root` y sont des drapeaux inconnus. `tasks` (SKILL-229) ne
  // touche à aucun dépôt : `--repo` y est un drapeau inconnu.
  const FLAGS =
    verb === 'ignores'
      ? { '--repo': 'repo' }
      : verb === 'tasks'
        ? { '--agent': 'agent', '--session-id': 'sessionId', '--projects-root': 'projectsRoot' }
        : { '--repo': 'repo', '--session-id': 'sessionId', '--projects-root': 'projectsRoot' };
  const out = { verb };
  for (let i = 1; i < list.length; i++) {
    const tok = list[i];
    if (typeof tok === 'string' && tok.startsWith('--')) {
      const key = FLAGS[tok];
      if (!key) return { error: `drapeau inconnu : ${tok}` };
      const value = list[i + 1];
      if (value === undefined || (typeof value === 'string' && value.startsWith('--'))) {
        return { error: `drapeau sans valeur : ${tok}` };
      }
      out[key] = value;
      i++;
      continue;
    }
    return { error: `positionnel superflu : ${tok}` };
  }
  if (verb === 'tasks') {
    if (!out.agent) return { error: '--agent est obligatoire' };
    // Le nom du transcript propre, `agent-<id>` : jamais un chemin.
    if (!AGENT_NAME_RE.test(out.agent)) return { error: `--agent invalide (attendu agent-<id>) : ${out.agent}` };
    return { args: out };
  }
  if (!out.repo) return { error: '--repo est obligatoire' };
  return { args: out };
}

function lines(stdout) {
  return String(stdout || '')
    .split(/\r?\n/)
    .filter((l) => l.trim() !== '');
}

// Le dossier des transcripts de sous-agents d'une session, écrit UNE fois :
// `agents` (par `readTranscripts`) et `tasks` y lisent le même transcript
// propre (SKILL-229).
function subagentsDir(transcriptPath, sessionId) {
  return path.join(path.dirname(transcriptPath), sessionId, 'subagents');
}

// `texts` : le transcript principal, puis ceux des sous-agents. `subagents` :
// chaque transcript de sous-agent par son nom de fichier (`agent-<id>.jsonl`),
// pour retrouver le transcript PROPRE d'un agent (SKILL-197, D2). Un fichier
// illisible n'est dans aucun des deux.
function readTranscripts(fsx, transcriptPath, sessionId) {
  const texts = [fsx.readFileSync(transcriptPath, 'utf8')];
  const subagents = new Map();
  const subDir = subagentsDir(transcriptPath, sessionId);
  let names = [];
  try {
    names = fsx.readdirSync(subDir).filter((n) => n.endsWith('.jsonl')).sort();
  } catch {
    names = [];
  }
  for (const n of names) {
    try {
      const t = fsx.readFileSync(path.join(subDir, n), 'utf8');
      texts.push(t);
      subagents.set(n, t);
    } catch {
      // un transcript de sous-agent illisible ne masque pas les autres
    }
  }
  return { texts, subagents };
}

// SKILL-197, D3 — le PID d'un verrou n'est PAS une garde : il n'est lu que pour
// le rapport. `process.kill(pid, 0)` teste l'existence sans signaler : `ESRCH`
// = mort ; `EPERM` = vivant sans droit de signal ; toute autre issue est tenue
// pour vivante (rien n'est rapporté).
function defaultPidAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return !(err && err.code === 'ESRCH');
  }
}

// La note `pid <N> mort`, ou `null` (vivant, illisible, ou sonde en échec).
function deadPidNote(pidAlive, pid) {
  if (!Number.isInteger(pid) || pid <= 0) return null;
  let alive;
  try {
    alive = pidAlive(pid);
  } catch {
    return null;
  }
  return alive === false ? `pid ${pid} mort` : null;
}

// Fusion des agents de plusieurs transcripts (principal, puis sous-agents), par
// la même règle `mergeAgent` qu'à l'intérieur d'un transcript.
function mergeAgents(lists) {
  const byAgent = new Map();
  for (const list of lists) for (const a of list) mergeAgent(byAgent, a);
  return [...byAgent.values()];
}

// Dossier d'une entrée disparu : git le marque `prunable`, ou le disque le dit.
// Un `existsSync` qui lève ne conclut pas à la disparition (prudence : l'agent
// passe alors par les règles ordinaires).
function isGone(fsx, entry) {
  if (entry.prunable) return true;
  try {
    return !fsx.existsSync(entry.path);
  } catch {
    return false;
  }
}

function isLink(fsx, p) {
  try {
    return fsx.lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
}

// Retire le LIEN `node_modules` seul, sans suivre sa cible : `unlink`, puis
// `rmdir` (non récursif) pour une jonction que `unlink` refuserait.
function removeLink(fsx, p) {
  try {
    fsx.unlinkSync(p);
    return null;
  } catch (first) {
    try {
      fsx.rmdirSync(p);
      return null;
    } catch {
      return first.message;
    }
  }
}

function hasNodeModulesSegment(rel) {
  return rel
    .replace(/^"|"$/g, '')
    .split(/[\\/]/)
    .includes('node_modules');
}

// Branche de l'agent : supprimée si elle est dans `main` (`merge-base
// --is-ancestor`, jamais `branch -d`, dont le verdict dépend du checkout).
function settleBranch(git, repo, branch) {
  const anc = git(repo, 'merge-base', '--is-ancestor', branch, BASE_REF);
  if (anc.status === 1) return { branch: 'kept', note: `branche ${branch} gardée : absente de ${BASE_REF}` };
  if (!anc.ok) return { branch: 'kept', note: `branche ${branch} gardée : ${anc.reason}` };
  const del = git(repo, 'branch', '-D', branch);
  if (!del.ok) return { branch: 'kept', note: `branche ${branch} gardée : ${del.reason}` };
  return { branch: 'deleted', note: null };
}

function joinDetail(parts) {
  return parts.filter((p) => typeof p === 'string' && p !== '').join(' ; ');
}

// --- Dossier résiduel (SKILL-229) ---------------------------------------------
//
// Ce qui reste d'un worktree d'agent que git ne connaît plus : le dossier d'un
// retrait à moitié (`git worktree remove` a désenregistré l'entrée et vidé les
// fichiers, puis échoué sur le dossier tenu par un process), ou celui d'un
// lancement `absent`. La règle : retiré s'il ne contient AUCUN fichier ; un
// fichier → rien n'est supprimé.

// Existence par `lstat` : un lien cassé existe aussi.
function pathExists(fsx, p) {
  try {
    fsx.lstatSync(p);
    return true;
  } catch {
    return false;
  }
}

// Parcours SANS suivre les liens : `{ files, links, dirs, error }`. `dirs` est
// en ordre postfixe (la racine en dernier) : l'ordre de suppression. Une racine
// qui serait elle-même un lien n'est pas parcourue (`error`) — la parcourir
// reviendrait à juger sa cible.
function scanResidual(fsx, root) {
  const files = [];
  const links = [];
  const dirs = [];
  const walk = (dir) => {
    for (const name of fsx.readdirSync(dir)) {
      const p = path.join(dir, name);
      const st = fsx.lstatSync(p);
      if (st.isSymbolicLink()) links.push(p);
      else if (st.isDirectory()) walk(p);
      else files.push(p);
    }
    dirs.push(dir);
  };
  try {
    if (fsx.lstatSync(root).isSymbolicLink()) return { files, links, dirs, error: 'le dossier résiduel est un lien' };
    walk(root);
  } catch (err) {
    return { files, links, dirs, error: err.message };
  }
  return { files, links, dirs, error: null };
}

// Un dossier résiduel dont le contenu interdit la suppression (un fichier, ou un
// parcours en échec : rien ne prouve qu'il est vide).
function residualKept(scan) {
  return Boolean(scan.error) || scan.files.length > 0;
}

function residualKeptNote(scan) {
  if (scan.error) return `dossier résiduel illisible, rien supprimé : ${scan.error}`;
  return `dossier résiduel : ${scan.files.length} fichier(s), rien supprimé`;
}

// Retire un dossier résiduel SANS fichier : ses liens par `removeLink` (sans
// suivre leur cible), puis ses dossiers, du plus profond à la racine, par
// `rmdirSync` non récursif — un fichier apparu entre-temps le fait échouer au
// lieu d'être emporté. Rend la note du `detail`.
function clearResidual(fsx, scan) {
  for (const l of scan.links) {
    const err = removeLink(fsx, l);
    if (err) return `dossier résiduel vide non supprimé : lien ${toPosixPath(l)} non retiré : ${err}`;
  }
  for (const d of scan.dirs) {
    try {
      fsx.rmdirSync(d);
    } catch (err) {
      return `dossier résiduel vide non supprimé : ${err.message}`;
    }
  }
  return 'dossier résiduel retiré';
}

function processAgent(a, ctx) {
  const { git, fsx, repo, porcelain, listError, subagents, pidAlive, mainCheckout } = ctx;
  const row = (issue, branch, detail, p = a.path) => ({
    agent: a.agent,
    source: a.source,
    path: p ?? null,
    issue,
    branch,
    detail: detail ?? '',
  });

  if (listError) return row('error', 'none', listError);

  const entry = findEntry(porcelain, a.agent);

  // SKILL-197 (D1/D2), étendu par SKILL-229 — les tâches d'arrière-plan
  // ouvertes dans le transcript PROPRE de l'agent, lu pour TOUT lancement,
  // verrouillé ou non, enregistré ou non : une tâche orpheline tient le
  // worktree même quand le harnais a levé son verrou, et tient encore son
  // dossier quand git ne le connaît plus (retrait à moitié, `git worktree
  // remove` à la main). Introuvable → `ownTranscript` faux : la preuve n'est
  // pas faite (ce qui ne garde qu'un lancement verrouillé, D4 règle 3).
  const own = a.source === 'launch' && subagents instanceof Map ? subagents.get(`${a.agent}.jsonl`) : undefined;
  const ownTranscript = typeof own === 'string';
  const openTasks = ownTranscript ? openBackgroundTaskIds(own) : [];

  // SKILL-229 — agent fini, tâche(s) d'arrière-plan encore ouverte(s) : rien
  // n'est touché ; `tasks` porte les ids à arrêter par `TaskStop` (les ids
  // lisibles seulement), `detail` nomme chaque tâche.
  const orphanRow = (branch, p, extra = []) => {
    const named = openTasks.map((t) => (t.taskId ? `${t.taskId} (${t.toolUseId})` : `id illisible (${t.toolUseId})`));
    return {
      ...row('kept-orphan', branch, joinDetail([`agent fini, tâche(s) d'arrière-plan ouverte(s) : ${named.join(', ')}`, ...extra]), p),
      tasks: openTasks.map((t) => t.taskId).filter((id) => id !== null),
    };
  };

  // Entrée encore enregistrée dont le dossier a disparu (ligne `prunable`, ou
  // chemin absent du disque) — finding 5 de la revue. Ce n'est pas un échec :
  // le `git worktree prune` de fin de verbe la retire. Aucun `git -C` sur ce
  // chemin (il échouerait) ; l'agent est `absent` (D4 règle 1, plus de
  // worktree), et sa branche est examinée APRÈS le prune — avant, git la
  // tiendrait encore pour extraite dans ce worktree et refuserait `branch -D`.
  // Une tâche encore ouverte le fait sortir `kept-orphan` (SKILL-229), branche
  // non examinée.
  if (entry && isGone(fsx, entry)) {
    const issue = decide({
      registered: false,
      exists: false,
      source: a.source,
      running: a.running,
      openTasks: openTasks.length,
      ownTranscript,
      residualFiles: 0,
    });
    const detail = 'entrée sans dossier (prunable) : retirée par git worktree prune';
    if (issue === 'kept-orphan') return orphanRow(entry.branch ? 'kept' : 'none', entry.path, [detail]);
    if (!entry.branch) return row(issue, 'none', detail, entry.path);
    return { deferred: true, row: row(issue, 'kept', detail, entry.path), branch: entry.branch };
  }

  if (!entry) {
    let exists = false;
    if (a.source === 'refusal' && a.path) {
      try {
        exists = fsx.existsSync(a.path);
      } catch {
        exists = false;
      }
    }
    // SKILL-229 — le dossier résiduel d'un lancement : sous le CHECKOUT
    // PRINCIPAL (première entrée de `git worktree list --porcelain`, lue par
    // `mainCheckoutIn` sur la liste du verbe), jamais sous `repo`, qui est la
    // racine de la session (un worktree, quand la session en est une).
    let residualPath = null;
    let scan = null;
    if (a.source === 'launch') {
      const p = mainCheckout ? path.join(mainCheckout, '.claude', 'worktrees', a.agent) : null;
      if (p && pathExists(fsx, p)) {
        residualPath = p;
        scan = scanResidual(fsx, p);
      }
    }
    const residualFiles = scan && residualKept(scan) ? Math.max(1, scan.files.length) : 0;
    const issue = decide({
      registered: false,
      exists,
      source: a.source,
      running: a.running,
      openTasks: openTasks.length,
      ownTranscript,
      residualFiles,
    });
    const branchName = `worktree-${a.agent}`;
    // SKILL-229 — l'orpheline tient encore le dossier résiduel : ni dossier ni
    // branche ne sont touchés ; la branche est seulement lue pour le rapport.
    if (issue === 'kept-orphan') {
      const known = git(repo, 'rev-parse', '--verify', '--quiet', `refs/heads/${branchName}`);
      return orphanRow(known.ok ? 'kept' : 'none', residualPath ?? a.path, ['aucune entrée git worktree list']);
    }
    if (issue === 'not-registered') {
      // ⛔ Jamais évalué par `git -C` : il remonterait au dépôt parent.
      if (scan) {
        return row(issue, 'none', joinDetail(['dossier présent, inconnu de git worktree list', residualKeptNote(scan)]), residualPath);
      }
      return row(issue, 'none', 'dossier présent, inconnu de git worktree list');
    }
    const residualNote = scan ? clearResidual(fsx, scan) : null;
    const p = residualPath ?? a.path;
    const known = git(repo, 'rev-parse', '--verify', '--quiet', `refs/heads/${branchName}`);
    if (!known.ok) return row('absent', 'none', joinDetail(['aucune entrée git worktree list', residualNote]), p);
    const b = settleBranch(git, repo, branchName);
    return row('absent', b.branch, joinDetail(['aucune entrée git worktree list', residualNote, b.note]), p);
  }

  const keptBranch = entry.branch ? 'kept' : 'none';
  const st = git(entry.path, 'status', '--porcelain');
  const rl = git(entry.path, 'rev-list', `${BASE_REF}..HEAD`, '--count');
  const gitError = !st.ok || !rl.ok;
  const dirtyLines = st.ok ? lines(st.stdout) : [];
  const ahead = rl.ok ? Number(rl.stdout.trim()) : null;

  const launchLocked = a.source === 'launch' && entry.locked;
  const issue = decide({
    registered: true,
    exists: true,
    gitError,
    running: a.running,
    locked: entry.locked,
    source: a.source,
    dirty: dirtyLines.length > 0,
    ahead,
    openTasks: openTasks.length,
    ownTranscript,
    residualFiles: 0,
  });

  if (issue === 'error') return row(issue, keptBranch, joinDetail([st.reason, rl.reason]), entry.path);
  if (issue === 'kept-running') {
    const why = a.running
      ? 'agent en arrière-plan sans fin constatée'
      : 'verrou du harnais : transcript du sous-agent introuvable';
    return row(issue, keptBranch, why, entry.path);
  }
  if (issue === 'kept-orphan') return orphanRow(keptBranch, entry.path);
  if (issue === 'kept-dirty') {
    return row(issue, keptBranch, `${dirtyLines.length} ligne(s) de git status`, entry.path);
  }
  if (issue === 'kept-ahead') return row(issue, keptBranch, `${ahead} commit(s) hors de ${BASE_REF}`, entry.path);

  // --- D5 : le geste, dans cet ordre ---
  const notes = [];

  // 1. Fichiers ignorés qui partent avec le worktree (hors node_modules).
  const ign = git(entry.path, 'status', '--porcelain', '--ignored');
  if (ign.ok) {
    const ignored = lines(ign.stdout)
      .filter((l) => l.startsWith('!! '))
      .map((l) => l.slice(3))
      .filter((rel) => !hasNodeModulesSegment(rel));
    if (ignored.length) notes.push(`fichiers ignorés retirés avec le worktree : ${ignored.join(', ')}`);
  } else {
    notes.push(`fichiers ignorés non listés : ${ign.reason}`);
  }

  // 2. Lien node_modules : retiré seul, sans suivre sa cible.
  const nm = path.join(entry.path, 'node_modules');
  if (isLink(fsx, nm)) {
    const err = removeLink(fsx, nm);
    if (err) return row('error', keptBranch, joinDetail([...notes, `lien node_modules non retiré : ${err}`]), entry.path);
  }

  // 3. Verrou résiduel : celui d'un refus (l'agent n'a jamais tourné), ou
  // celui d'un lancement dont les deux preuves de SKILL-197 (D1) tiennent —
  // les seuls verrous qui arrivent jusqu'ici (D4 règle 3). `launchLocked`
  // désigne donc ici un verrou de lancement LEVÉ.
  const lockNotes = [];
  if (entry.locked) {
    const un = git(repo, 'worktree', 'unlock', entry.path);
    if (!un.ok) return row('error', keptBranch, joinDetail([...notes, un.reason]), entry.path);
    if (launchLocked) {
      lockNotes.push('verrou du harnais levé : agent fini, tâches d\'arrière-plan closes');
      lockNotes.push(deadPidNote(pidAlive ?? defaultPidAlive, entry.lockPid));
    }
  }

  // 4. Retrait, sans --force. Invariant de SKILL-197 (D4) : rien n'est
  // déverrouillé sans être retiré — un verrou de LANCEMENT levé est remis, avec
  // sa raison d'origine, si le retrait échoue. Celui d'un refus ne l'est pas.
  // SKILL-229 — un retrait À MOITIÉ (l'entrée a quitté `git worktree list`,
  // le dossier est resté) n'est pas cet échec : il suit la règle du dossier
  // résiduel. Une liste illisible se lit « entrée toujours là » (prudence).
  const rm = git(repo, 'worktree', 'remove', entry.path);
  let halfNotes = [];
  if (!rm.ok) {
    const again = git(repo, 'worktree', 'list', '--porcelain');
    const stillListed = !again.ok || findEntry(again.stdout, a.agent) !== null;
    if (stillListed) {
      if (!launchLocked) return row('error', keptBranch, joinDetail([...notes, rm.reason]), entry.path);
      const relock = entry.lockReason
        ? git(repo, 'worktree', 'lock', '--reason', entry.lockReason, entry.path)
        : git(repo, 'worktree', 'lock', entry.path);
      const relockNote = relock.ok ? 'verrou remis' : `verrou non remis : ${relock.reason}`;
      return row('error', keptBranch, joinDetail([...notes, rm.reason, relockNote]), entry.path);
    }
    halfNotes = [`retrait à moitié : ${rm.reason}`];
    if (pathExists(fsx, entry.path)) {
      const scan = scanResidual(fsx, entry.path);
      if (residualKept(scan)) {
        return row('error', keptBranch, joinDetail([...notes, ...lockNotes, ...halfNotes, residualKeptNote(scan)]), entry.path);
      }
      halfNotes.push(clearResidual(fsx, scan));
    }
  }

  // 5. Branche.
  const done = [...notes, ...lockNotes, ...halfNotes];
  if (!entry.branch) return row('removed', 'none', joinDetail(done), entry.path);
  const b = settleBranch(git, repo, entry.branch);
  return row('removed', b.branch, joinDetail([...done, b.note]), entry.path);
}

function verbAgents(ctx, { texts, subagents }) {
  const agents = mergeAgents(texts.map((t) => agentsFromTranscript(t)));
  const { git, repo } = ctx;
  const stderr = [];
  const list = git(repo, 'worktree', 'list', '--porcelain');
  // SKILL-229 — le checkout principal (première entrée de la liste, comme le
  // lit `mainCheckoutOf`), pris sur la liste DÉJÀ lue : pas de second `git
  // worktree list`. Liste en échec → `listError`, et aucun agent ne le lit.
  const local = {
    ...ctx,
    subagents,
    mainCheckout: list.ok ? mainCheckoutIn(list.stdout) : null,
    porcelain: list.ok ? list.stdout : '',
    listError: list.ok ? null : list.reason,
  };
  const results = agents.map((a) => processAgent(a, local));
  // Une fois, même si rien n'a été retiré : retire les entrées sans dossier.
  const prune = git(repo, 'worktree', 'prune');
  if (!prune.ok) stderr.push(prune.reason);
  // Branches des entrées sans dossier : examinées seulement maintenant.
  const out = results.map((r) => {
    if (!r.deferred) return JSON.stringify(r);
    const b = settleBranch(git, repo, r.branch);
    return JSON.stringify({ ...r.row, branch: b.branch, detail: joinDetail([r.row.detail, b.note]) });
  });
  return { out, stderr };
}

// Le checkout principal d'une sortie de `git worktree list --porcelain` : sa
// première entrée, ou `null`.
function mainCheckoutIn(porcelain) {
  const first = porcelainEntries(porcelain)[0];
  return first ? first.path : null;
}

function mainCheckoutOf(git, p) {
  const list = git(p, 'worktree', 'list', '--porcelain');
  return list.ok ? mainCheckoutIn(list.stdout) : null;
}

function verbRoots(ctx, mainText, toplevel) {
  const { git, fsx, homedir } = ctx;
  const stderr = [];
  const candidates = [toplevel];
  const main0 = mainCheckoutOf(git, toplevel);
  if (main0) candidates.push(main0);
  candidates.push(...rootsFromTranscript(mainText));

  const seen = new Set();
  const out = [];
  const home = normalizePath(path.join(homedir, '.claude'));
  for (const c of candidates) {
    const key = normalizePath(c);
    if (seen.has(key)) continue;
    seen.add(key);
    let exists = false;
    try {
      exists = fsx.existsSync(c);
    } catch {
      exists = false;
    }
    if (!exists) continue;

    const head = git(c, 'rev-parse', '--abbrev-ref', 'HEAD');
    let branch = null;
    if (head.ok) {
      const name = head.stdout.trim();
      branch = name === 'HEAD' || name === '' ? null : name;
    } else stderr.push(`${toPosixPath(c)} : ${head.reason}`);

    const st = git(c, 'status', '--porcelain');
    const status = st.ok ? lines(st.stdout) : null;
    if (!st.ok) stderr.push(`${toPosixPath(c)} : ${st.reason}`);

    let ahead = null;
    if (branch === BASE_REF) ahead = 0;
    else if (head.ok) {
      const rl = git(c, 'rev-list', `${BASE_REF}..HEAD`, '--count');
      if (rl.ok) ahead = Number(rl.stdout.trim());
      else stderr.push(`${toPosixPath(c)} : ${rl.reason}`);
    }

    const ownMain = mainCheckoutOf(git, c);
    const shared =
      branch === BASE_REF || key === home || (ownMain !== null && normalizePath(ownMain) === key);

    out.push(JSON.stringify({ path: toPosixPath(c), shared, branch, ahead, status }));
  }
  return { out, stderr };
}

// --- ignores (SKILL-187) -----------------------------------------------------

// D5 — un chemin est régénérable si l'un de ses segments est `node_modules` ou
// `.next`, ou si son nom de base finit par `.tsbuildinfo` ou vaut
// `next-env.d.ts`. Le test porte sur le chemin seul : un régénérable n'est jamais
// lu sur le disque, ni parcouru.
function isRegenerable(rel) {
  const segs = String(rel)
    .split(/[\\/]/)
    .filter((s) => s !== '');
  if (segs.length === 0) return false;
  const base = segs[segs.length - 1];
  return (
    segs.some((s) => REGENERABLE.segments.includes(s)) ||
    REGENERABLE.suffixes.some((x) => base.endsWith(x)) ||
    REGENERABLE.names.includes(base)
  );
}

// SKILL-189, D1/D4 — une copie du plan `/suivi` : le chemin relatif à la racine du
// dépôt vaut `.claude/suivi` ou commence par `.claude/suivi/`. `/suivi` n'écrit
// jamais dans un worktree : la version vivante est celle du checkout principal. Le
// test porte sur le chemin seul (D2) : rien n'est lu sur le disque.
function isSuiviCopy(rel) {
  const p = String(rel).replace(/\\/g, '/').replace(/\/+$/, '');
  return p === '.claude/suivi' || p.startsWith('.claude/suivi/');
}

const ABSENT_DU_PRINCIPAL ='absent du checkout principal';

function isMissing(err) {
  return Boolean(err) && (err.code === 'ENOENT' || err.code === 'ENOTDIR');
}

// Un fichier ordinaire du worktree contre son homologue du principal :
// `identical`, `absent`, `differs` ou `error`. Les tailles se comparent avant les
// octets ; l'identité est octet pour octet.
function compareFile(rel, { repo, main, fsx }) {
  const theirs = path.join(main, rel);
  let theirStat;
  try {
    theirStat = fsx.lstatSync(theirs);
  } catch (err) {
    if (isMissing(err)) return { state: 'absent', detail: ABSENT_DU_PRINCIPAL };
    return { state: 'error', detail: `lstat ${rel} (principal) : ${err.message}` };
  }
  if (!theirStat.isFile()) return { state: 'differs', detail: 'de type différent dans le checkout principal' };
  try {
    const mine = path.join(repo, rel);
    if (fsx.lstatSync(mine).size !== theirStat.size) return { state: 'differs', detail: 'contenu différent du checkout principal' };
    const same = Buffer.compare(fsx.readFileSync(mine), fsx.readFileSync(theirs)) === 0;
    return same
      ? { state: 'identical', detail: 'identique au checkout principal' }
      : { state: 'differs', detail: 'contenu différent du checkout principal' };
  } catch (err) {
    return { state: 'error', detail: `lecture ${rel} : ${err.message}` };
  }
}

// D4 + D6 pour UN élément (entrée de git ou fichier rencontré au parcours) :
// `{ issue, detail, lost }`, où `lost` liste les chemins relatifs perdus
// (un dossier absent du principal compte pour lui seul, suffixé de `/`).
function judge(rel, ctx) {
  const { repo, main, fsx } = ctx;
  if (isRegenerable(rel)) return { issue: 'regenerable', detail: 'régénérable', lost: [] };
  if (isSuiviCopy(rel)) {
    return { issue: 'suivi-copy', detail: 'copie du plan /suivi — la version vivante est dans le checkout principal', lost: [] };
  }

  let st;
  try {
    st = fsx.lstatSync(path.join(repo, rel));
  } catch (err) {
    return { issue: 'error', detail: `lstat ${rel} : ${err.message}`, lost: [] };
  }
  if (st.isSymbolicLink()) return { issue: 'link', detail: 'lien : sa cible survit au retrait', lost: [] };

  const isDir = st.isDirectory();
  if (!isDir && !st.isFile()) {
    return { issue: 'error', detail: `${rel} n'est ni un fichier ni un dossier`, lost: [] };
  }
  if (!main) return { issue: 'error', detail: 'checkout principal non résolu', lost: [] };

  if (!isDir) {
    const c = compareFile(rel, ctx);
    if (c.state === 'identical') return { issue: 'identical', detail: c.detail, lost: [] };
    if (c.state === 'error') return { issue: 'error', detail: c.detail, lost: [] };
    return { issue: 'lost', detail: c.detail, lost: [rel] };
  }

  // Un dossier.
  const dirRel = `${rel}/`;
  let theirStat;
  try {
    theirStat = fsx.lstatSync(path.join(main, rel));
  } catch (err) {
    if (isMissing(err)) return { issue: 'lost', detail: ABSENT_DU_PRINCIPAL, lost: [dirRel] };
    return { issue: 'error', detail: `lstat ${rel} (principal) : ${err.message}`, lost: [] };
  }
  if (!theirStat.isDirectory()) {
    return { issue: 'lost', detail: 'de type différent dans le checkout principal', lost: [dirRel] };
  }

  let names;
  try {
    names = fsx.readdirSync(path.join(repo, rel)).sort();
  } catch (err) {
    return { issue: 'error', detail: `parcours ${rel} : ${err.message}`, lost: [] };
  }
  const lost = [];
  const errors = [];
  for (const name of names) {
    const child = judge(`${rel}/${name}`, ctx);
    if (child.issue === 'error') errors.push(child.detail);
    else if (child.issue === 'lost') lost.push(...child.lost);
  }
  if (errors.length) {
    return { issue: 'error', detail: joinDetail([errors.join(' ; '), lost.length ? `perdus : ${lost.join(', ')}` : '']), lost };
  }
  if (lost.length) return { issue: 'lost', detail: lost.join(', '), lost };
  return { issue: 'identical', detail: 'identique au checkout principal', lost: [] };
}

/**
 * SKILL-187, D4 — le verdict d'UNE entrée ignorée du worktree de session :
 * `{ path, issue, detail }`, `issue` valant `regenerable`, `suivi-copy` (SKILL-189,
 * D1), `link`, `identical`, `lost` ou `error`. `rel` est le chemin relatif rendu par git (un dossier replié
 * porte un `/` final) ; `repo` le worktree de session, `main` le checkout
 * principal (`null` s'il n'a pas été résolu). Les règles s'appliquent dans
 * l'ordre de D4, la première qui s'applique l'emporte. Sans git : seul `fsx`
 * (`fs` par défaut) touche au disque.
 */
export function ignoreVerdict(rel, { repo, main, fsx = fs }) {
  const clean = String(rel).replace(/\\/g, '/').replace(/\/+$/, '');
  const v = judge(clean, { repo, main, fsx });
  return { path: rel, issue: v.issue, detail: v.detail };
}

// Les chemins des entrées `!!` de `git status --porcelain=v1 -z`. Avec `-z`, les
// chemins arrivent bruts (ni cités, ni échappés) ; l'origine d'un renommage ou
// d'une copie est un champ de plus, qu'on saute.
function ignoredEntries(stdout) {
  const fields = String(stdout || '').split('\0');
  const out = [];
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i];
    if (f.length < 4) continue;
    const xy = f.slice(0, 2);
    if (xy === '!!' && f[2] === ' ') out.push(f.slice(3));
    else if (/[RC]/.test(xy)) i++;
  }
  return out;
}

function verbIgnores(ctx) {
  const { git, fsx, repo } = ctx;
  const st = git(repo, 'status', '--porcelain=v1', '-z', '--ignored');
  // D7 : sans ligne de vie, pour qu'un `git status` en échec ne se lise pas
  // « rien d'ignoré ».
  if (!st.ok) return { out: [], stderr: [st.reason] };
  const principal = mainCheckoutOf(git, repo);
  const out = ignoredEntries(st.stdout).map((rel) =>
    JSON.stringify(ignoreVerdict(rel, { repo, main: principal, fsx }))
  );
  const vie = `ignorés lus : ${toPosixPath(repo)} · principal : ${principal ? toPosixPath(principal) : 'non résolu'}`;
  return { out, stderr: [vie] };
}

// --- tasks (SKILL-229) ---------------------------------------------------------

// La résolution du transcript de la session, la même pour `agents`, `roots` et
// `tasks` : `--session-id`, à défaut `CLAUDE_CODE_SESSION_ID` ; `--projects-root`,
// à défaut `$HOME/.claude/projects`.
function sessionTranscript(args, { fsx, env, homedir }) {
  const sessionId =
    args.sessionId ?? (typeof env.CLAUDE_CODE_SESSION_ID === 'string' ? env.CLAUDE_CODE_SESSION_ID : '');
  const projectsRoot = args.projectsRoot ?? path.join(homedir, '.claude', 'projects');
  return { sessionId, transcript: resolveTranscript(sessionId, projectsRoot, { fs: fsx }) };
}

// UNE ligne JSON `{ agent, transcript, tasks: [{ taskId, toolUseId }] }` : les
// tâches d'arrière-plan encore ouvertes dans le transcript propre
// `<session>/subagents/<agent>.jsonl` (dossier rendu par `subagentsDir`, comme
// pour `readTranscripts`). Code 2 : transcript de session ou transcript propre
// introuvable. Ne modifie rien.
function verbTasks(args, { fsx, env, homedir }) {
  const { sessionId, transcript } = sessionTranscript(args, { fsx, env, homedir });
  if (!transcript.path) return { code: 2, stdout: '', stderr: `✗ ${transcript.reason}\n` };
  const own = path.join(subagentsDir(transcript.path, sessionId), `${args.agent}.jsonl`);
  let text;
  try {
    text = fsx.readFileSync(own, 'utf8');
  } catch (err) {
    return { code: 2, stdout: '', stderr: `✗ transcript propre introuvable (${own}) : ${err.message}\n` };
  }
  const tasks = openBackgroundTaskIds(text).map((t) => ({ taskId: t.taskId, toolUseId: t.toolUseId }));
  const head = [`transcript lu : ${transcript.path}`];
  if (transcript.reason) head.push(transcript.reason);
  return {
    code: 0,
    stdout: JSON.stringify({ agent: args.agent, transcript: own, tasks }) + '\n',
    stderr: head.join('\n') + '\n',
  };
}

/**
 * Orchestrateur. `deps` : `{ run, fs, env, homedir, pidAlive }`, tous
 * optionnels. `pidAlive(pid)` (booléen, SKILL-197 D3) sonde le PID d'un verrou
 * levé, pour le rapport seulement ; son défaut est `process.kill(pid, 0)`.
 * Rend `{ code, stdout, stderr }` — 2 sur argument invalide ou transcript
 * introuvable, 0 sinon.
 */
export function main(argv = process.argv.slice(2), deps = {}) {
  const fsx = deps.fs || fs;
  const env = deps.env || process.env;
  const homedir = deps.homedir || os.homedir();
  const git = makeGit(deps.run || defaultRun);
  const pidAlive = typeof deps.pidAlive === 'function' ? deps.pidAlive : defaultPidAlive;

  const parsed = parseArgs(argv);
  if (parsed.error) return { code: 2, stdout: '', stderr: `✗ ${parsed.error}\n${USAGE}` };
  const args = parsed.args;

  // SKILL-229 : `tasks` ne touche à aucun dépôt — aiguillé avant git.
  if (args.verb === 'tasks') return verbTasks(args, { fsx, env, homedir });

  const top = git(args.repo, 'rev-parse', '--show-toplevel');
  if (!top.ok) {
    return { code: 2, stdout: '', stderr: `✗ --repo n'est pas un dépôt git : ${args.repo} (${top.reason})\n` };
  }
  const repo = top.stdout.trim() || args.repo;

  // D1 : `ignores` est aiguillé AVANT la résolution du transcript — un
  // transcript introuvable ne doit pas le rendre aveugle.
  if (args.verb === 'ignores') {
    const res = verbIgnores({ git, fsx, repo });
    return {
      code: 0,
      stdout: res.out.length ? res.out.join('\n') + '\n' : '',
      stderr: res.stderr.join('\n') + '\n',
    };
  }

  const { sessionId, transcript } = sessionTranscript(args, { fsx, env, homedir });
  if (!transcript.path) return { code: 2, stdout: '', stderr: `✗ ${transcript.reason}\n` };

  let transcripts;
  try {
    transcripts = readTranscripts(fsx, transcript.path, sessionId);
  } catch (err) {
    return { code: 2, stdout: '', stderr: `✗ transcript illisible (${transcript.path}) : ${err.message}\n` };
  }

  const head = [`transcript lu : ${transcript.path}`];
  if (transcript.reason) head.push(transcript.reason);
  const ctx = { git, fsx, homedir, repo, pidAlive };
  const res = args.verb === 'agents' ? verbAgents(ctx, transcripts) : verbRoots(ctx, transcripts.texts[0], repo);
  return {
    code: 0,
    stdout: res.out.length ? res.out.join('\n') + '\n' : '',
    stderr: [...head, ...res.stderr].join('\n') + '\n',
  };
}

// Enveloppe CLI : n'exécute `main` que si le module est lancé directement.
const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
  const r = main(process.argv.slice(2));
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr);
  process.exit(r.code);
}
