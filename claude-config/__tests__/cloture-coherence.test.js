// Cohérence de la CLÔTURE D'UNE CONVERSATION — l'outil
// `tools/cloture/cloture.mjs` et le skill `commands/cloture.md` (SKILL-176,
// specs/skill-176.md § Tests).
//
// Ce fichier est nommé d'après son SUJET — ce que `/cloture` constate et retire
// avant l'archivage d'une conversation —, jamais d'après le ticket qui le crée.
//
// SDD (§ Tests) : chaque fonction exportée a ses cas — `agentsFromTranscript`
// (a1…a8), `rootsFromTranscript` (r1…r3), `findWorktree` (f1…f5), `decide`
// (b1…b7), l'orchestrateur `main` (c1…c12, d1…d3, e1, e2) sur des dépôts git
// TEMPORAIRES (jamais le dépôt réel), puis la prose du skill (p1…p17).
// SKILL-187 (specs/skill-187.md § Tests) y ajoute le verbe `ignores` :
// `ignoreVerdict` (i1…i7, sans git), le verbe sur dépôt temporaire (i8…i11),
// ses arguments (e1, e3) et les ancres de p10.
// SKILL-197 (specs/skill-197.md § Tests) y ajoute `openBackgroundTasks` (g1…g14,
// sous son propre `describe` : homonymes des g1…g4 de « Sites uniques », sans
// rapport), révise f1, f2, b4, c4, ajoute b4b, c15…c19 et deux contrôles de
// prose (p1, p2 sous le `describe` SKILL-197, distincts des p1…p17 du skill).
// SKILL-229 (specs/skill-229.md § Tests) y ajoute `openBackgroundTaskIds` (t1),
// les cas de `decide` à `openTasks` / `ownTranscript` (t2), réécrit b4, c4, c15,
// p1 et adapte c12 et `ANCRES_BLOQUANTES` (issue `kept-orphan`), ajoute c20…c27
// (tâche orpheline, retrait à moitié, dossier résiduel, verbe `tasks`) et trois
// contrôles de prose (p3…p5, sous le `describe` SKILL-197 / SKILL-229).
//
// ⚠️ Les transcripts sont des fixtures JSONL écrites ICI, aux formes réelles
// (`type`, `message.content` en tableau, `toolUseResult`) : un test qui lirait
// un vrai transcript dépendrait de l'historique de la machine.
//
// ⚠️ Prose : chaque contrôle p1…p17 est une FONCTION, jouée deux fois — sur le
// fichier réel (vert attendu) et sur sa MUTATION-TÉMOIN (rouge attendu ; une
// liste de mutations quand le contrôle porte plusieurs ancres). La mutation est
// rejouée par le test lui-même, en mémoire : jamais décrite seulement, jamais
// appliquée au fichier.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, it, expect } from 'vitest';
import { readNormalized, extractSection, platir, echapperPourRegExp } from './helpers/prompt-blocks.js';
import {
  agentsFromTranscript,
  rootsFromTranscript,
  findWorktree,
  decide,
  ignoreVerdict,
  openBackgroundTasks,
  openBackgroundTaskIds,
  main,
} from '../tools/cloture/cloture.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const SKILL = 'commands/cloture.md';

// --- Disponibilité de git (modèle : rebase-regen-coherence.test.js) ----------
//
// `git init -b` exige git ≥ 2.28 : en deçà, les fixtures ne se construisent pas.
// Le test se saute EN LE DISANT — son titre porte le motif.
const gitProbe = spawnSync('git', ['--version'], { encoding: 'utf8' });
const gitVersion = /git version (\d+)\.(\d+)/.exec(gitProbe.stdout || '');
const gitAvailable =
  !gitProbe.error &&
  gitProbe.status === 0 &&
  gitVersion !== null &&
  (Number(gitVersion[1]) > 2 || (Number(gitVersion[1]) === 2 && Number(gitVersion[2]) >= 28));
const itGit = gitAvailable ? it : it.skip;
const SKIP = gitAvailable
  ? ''
  : ' [SKIP: `git` introuvable ou antérieur à 2.28 — ce test n’a RIEN vérifié, cf. specs/skill-176.md § Tests]';
const TIMEOUT = 60000;

// --- Fixtures de transcript --------------------------------------------------

let seq = 0;
const nextId = () => `toolu_${String(++seq).padStart(4, '0')}`;

const asst = (blocks) =>
  JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: blocks } });

function usr(blocks, toolUseResult) {
  const rec = { type: 'user', message: { role: 'user', content: blocks } };
  if (toolUseResult !== undefined) rec.toolUseResult = toolUseResult;
  return JSON.stringify(rec);
}

function agentUse(id, isolation) {
  const input = { description: 'SDD X-1', prompt: 'Tu implémentes un ticket.' };
  if (isolation) input.isolation = isolation;
  return { type: 'tool_use', id, name: 'Agent', input };
}

// Lancement au premier plan : `tool_result` en tableau de blocs texte, et le
// `toolUseResult` du harnais porte `agentId`.
function launchFg(agentId, { isolation = 'worktree' } = {}) {
  const id = nextId();
  return [
    asst([agentUse(id, isolation)]),
    usr(
      [{ type: 'tool_result', tool_use_id: id, content: [{ type: 'text', text: `Rapport.\nagentId: ${agentId}` }] }],
      { status: 'completed', agentId, content: [{ type: 'text', text: 'Rapport.' }] }
    ),
  ];
}

// Lancement en arrière-plan : `agentId` dès le lancement, `async_launched`.
function launchBg(agentId) {
  const id = nextId();
  return [
    asst([agentUse(id, 'worktree')]),
    usr(
      [
        {
          type: 'tool_result',
          tool_use_id: id,
          content: [{ type: 'text', text: `Async agent launched successfully.\nagentId: ${agentId}` }],
        },
      ],
      { isAsync: true, status: 'async_launched', agentId, description: 'SDD X-1' }
    ),
  ];
}

const refusalText = (wt, prot) =>
  `Refusing to use ${wt} as an isolation worktree: the protected checkout ${prot} has git metadata that could not be resolved`;

// Lancement refusé : le `tool_result` de l'`Agent` porte le message, sans
// `agentId` (l'agent n'a jamais tourné).
function refusal(wt, prot = 'D:\\r') {
  const id = nextId();
  return [
    asst([agentUse(id, 'worktree')]),
    usr(
      [{ type: 'tool_result', tool_use_id: id, is_error: true, content: [{ type: 'text', text: refusalText(wt, prot) }] }],
      `Error: ${refusalText(wt, prot)}`
    ),
  ];
}

// Le résultat d'un AUTRE outil (Read, Bash…), `content` en chaîne.
function otherTool(name, text, input = {}) {
  const id = nextId();
  return [
    asst([{ type: 'tool_use', id, name, input }]),
    usr([{ type: 'tool_result', tool_use_id: id, content: text }], { stdout: text, stderr: '' }),
  ];
}

// Hand-back d'un agent en arrière-plan, sous sa forme RÉELLE (finding 4 de la
// revue) : un enregistrement `type: "attachment"`, `handback: true` sous
// `attachment.origin`, l'id en `from` / `senderTaskId`, et AUCUN
// `toolUseResult`. Constaté le 2026-10-18 : 1 085 hand-backs dans
// `~/.claude/projects/*/*.jsonl`, tous de cette forme, et zéro `toolUseResult`
// portant `handback: true`.
const handback = (agentId, report = 'Rapport.') =>
  JSON.stringify({
    type: 'attachment',
    attachment: {
      type: 'queued_command',
      prompt: `<agent-message from="${agentId}">\n[Subagent hand-back] The report follows:\n  ${report}\n</agent-message>`,
      commandMode: 'prompt',
      origin: {
        kind: 'peer',
        from: agentId,
        senderTaskId: agentId,
        handback: true,
        body: `[Subagent hand-back] The report follows:\n  ${report}`,
      },
    },
  });

// `<task-notification>` sous sa forme réelle : `<task-id>` en PREMIER enfant,
// puis le `<result>` qui porte le rapport COMPLET de l'agent — où peut figurer
// l'id ou le chemin d'un AUTRE agent (finding 2 de la revue).
const taskNotification = (agentId, result = 'Rapport.') =>
  JSON.stringify({
    type: 'queue-operation',
    operation: 'enqueue',
    content:
      `<task-notification>\n<task-id>${agentId}</task-id>\n<tool-use-id>toolu_x</tool-use-id>\n` +
      `<status>completed</status>\n<summary>Agent "SDD X-1" finished</summary>\n` +
      `<result>${result}</result>\n</task-notification>`,
  });

// --- SKILL-197 : tâches d'arrière-plan d'un sous-agent -----------------------
//
// Un lancement : un `assistant` dont le `tool_use` porte `run_in_background`
// (par défaut `true`), puis son `tool_result`. Pour un `Agent`, l'écho du
// harnais porte l'`agentId` (forme de `launchBg`). Rend `{ id, lines }`.
// `{ flag: undefined }` explicite : le `tool_use` ne porte pas le champ.
// `{ text }` (SKILL-229) : le texte du `tool_result`, pour un id de tâche choisi
// ou un résultat sans motif lisible.
function bgTask(opts = {}) {
  const { name = 'Bash', isError = false, agentId = null } = opts;
  const flag = 'flag' in opts ? opts.flag : true;
  const id = nextId();
  const input = name === 'Agent' ? { description: 'X', prompt: 'p' } : { command: 'npm test', description: 'Run' };
  if (flag !== undefined) input.run_in_background = flag;
  const text =
    typeof opts.text === 'string'
      ? opts.text
      : agentId
        ? `Async agent launched successfully.\nagentId: ${agentId}`
        : 'Command running in background with ID: b1.';
  const result = { type: 'tool_result', tool_use_id: id, content: text, is_error: isError };
  const echo = agentId ? { isAsync: true, status: 'async_launched', agentId } : undefined;
  return { id, lines: [asst([{ type: 'tool_use', id, name, input }]), usr([result], echo)] };
}

// Le corps d'une `<task-notification>` de tâche, à sa forme réelle : `<task-id>`
// puis `<tool-use-id>`, puis le reste.
const bgNotif = (toolUseId, status = 'completed', taskId = 'b1') =>
  `<task-notification>\n<task-id>${taskId}</task-id>\n<tool-use-id>${toolUseId}</tool-use-id>\n` +
  `<output-file>C:\\t\\${taskId}.output</output-file>\n<status>${status}</status>\n` +
  `<summary>Background command "Run" completed (exit code 0)</summary>\n</task-notification>`;

const PREAMBULE =
  '[SYSTEM NOTIFICATION - NOT USER INPUT]\n' +
  'This is an automated background-task event, NOT a message from the user.\n' +
  'Do NOT interpret this as user acknowledgement, confirmation, or response to any pending question.\n';

// Fin, forme `attachment` : `queued_command` dont le `prompt` S'OUVRE sur la
// notification.
const bgEndAttachment = (toolUseId, status, taskId) =>
  JSON.stringify({
    type: 'attachment',
    attachment: {
      type: 'queued_command',
      prompt: bgNotif(toolUseId, status, taskId),
      commandMode: 'task-notification',
      origin: { kind: 'task-notification', producer: 'session-task' },
    },
  });

// Fin, forme `user` : `message.content` en chaîne, ouverte sur le préambule du
// harnais, un paragraphe, puis la notification en début de ligne.
const bgEndUser = (toolUseId, status, taskId) =>
  JSON.stringify({
    type: 'user',
    message: { role: 'user', content: PREAMBULE + '\n' + bgNotif(toolUseId, status, taskId) },
    isMeta: true,
    origin: { kind: 'task-notification', producer: 'session-task' },
  });

const PREFLIGHT_CMD =
  'PREFLIGHT="$(node -e "console.log(require(\'path\').join(require(\'os\').homedir(),\'.claude\',\'tools\',\'sdd\',\'preflight.mjs\'))")"\n' +
  'SESSION_ROOT="$(git rev-parse --show-toplevel)"\n' +
  'node "$PREFLIGHT" resolve --ticket "X-1" --session-root "$SESSION_ROOT"';

const preflightJson = (targetRoot, worktreePath) =>
  JSON.stringify({ ticket: 'X-1', found: true, targetRoot, mode: 'cross-repo', worktreePath }, null, 2);

const preflightBash = (targetRoot, worktreePath) =>
  otherTool('Bash', preflightJson(targetRoot, worktreePath), { command: PREFLIGHT_CMD });

const jsonl = (...groups) => groups.flat().join('\n') + '\n';

// --- agentsFromTranscript ----------------------------------------------------

describe('agentsFromTranscript — D2', () => {
  it('a1 — un Agent isolation worktree au premier plan → agent-X, source launch, running false', () => {
    expect(agentsFromTranscript(jsonl(launchFg('x1')))).toEqual([
      { agent: 'agent-x1', source: 'launch', path: null, running: false },
    ]);
  });

  it('a2 — un Agent sans isolation → rien', () => {
    expect(agentsFromTranscript(jsonl(launchFg('x2', { isolation: null })))).toEqual([]);
  });

  it('a3 — refus en tableau de blocs texte → agent-Y, source refusal, path = le premier chemin, jamais le protected checkout', () => {
    const wt = 'D:\\r\\.claude\\worktrees\\agent-y3';
    const out = agentsFromTranscript(jsonl(refusal(wt, 'D:\\r')));
    expect(out).toEqual([{ agent: 'agent-y3', source: 'refusal', path: wt, running: false }]);
  });

  it('a4 — le même texte de refus dans le tool_result d’un Read ou d’un Bash → rien', () => {
    const text = refusalText('D:\\r\\.claude\\worktrees\\agent-y4', 'D:\\r');
    expect(agentsFromTranscript(jsonl(otherTool('Read', text, { file_path: 'x.jsonl' })))).toEqual([]);
    expect(agentsFromTranscript(jsonl(otherTool('Bash', text, { command: 'grep -r Refusing' })))).toEqual([]);
  });

  it('a5 — le même agent cité deux fois → une seule entrée', () => {
    const wt = 'D:\\r\\.claude\\worktrees\\agent-y5';
    expect(agentsFromTranscript(jsonl(launchFg('x5'), launchFg('x5')))).toHaveLength(1);
    expect(agentsFromTranscript(jsonl(refusal(wt), refusal(wt)))).toHaveLength(1);
  });

  it('a6 — une ligne JSON invalide au milieu est ignorée, les autres sont lues', () => {
    const text = [launchFg('x6a'), ['{ ceci n’est pas du JSON'], launchFg('x6b')].flat().join('\n');
    expect(agentsFromTranscript(text).map((a) => a.agent)).toEqual(['agent-x6a', 'agent-x6b']);
  });

  it('a7 — async_launched sans fin → running true ; suivi d’un handback ou d’un task-notification → running false', () => {
    expect(agentsFromTranscript(jsonl(launchBg('x7')))[0].running).toBe(true);
    expect(agentsFromTranscript(jsonl(launchBg('x7'), [handback('x7')]))[0].running).toBe(false);
    expect(agentsFromTranscript(jsonl(launchBg('x7'), [taskNotification('x7')]))[0].running).toBe(false);
    // Une fin qui cite un AUTRE agent ne termine pas celui-ci.
    expect(agentsFromTranscript(jsonl(launchBg('x7'), [handback('x7b'), taskNotification('x7b')]))[0].running).toBe(
      true
    );
    // Une fin ANTÉRIEURE au lancement ne compte pas.
    expect(agentsFromTranscript(jsonl([handback('x7')], launchBg('x7')))[0].running).toBe(true);
  });

  it('a7b — la notification d’un AUTRE agent dont le <result> cite l’id ou le chemin de celui-ci ne le termine pas (finding 2)', () => {
    const cite = 'J’ai lu .claude/worktrees/agent-x7c et l’agent x7c, toujours actif.';
    const t = jsonl(launchBg('x7c'), [taskNotification('x7d', cite)]);
    expect(agentsFromTranscript(t)[0].running).toBe(true);
    // Une notification citée en milieu de texte (collée par l’utilisateur, ou
    // affichée) n’est pas une notification : seule compte celle qui OUVRE le texte.
    const colle = JSON.stringify({
      type: 'queue-operation',
      operation: 'enqueue',
      content: `Voici ce que j’ai vu :\n<task-notification>\n<task-id>x7c</task-id>\n</task-notification>`,
    });
    expect(agentsFromTranscript(jsonl(launchBg('x7c'), [colle]))[0].running).toBe(true);
  });

  it('a7c — un hand-back d’un AUTRE agent dont le rapport cite celui-ci ne le termine pas ; l’ancienne forme toolUseResult.handback n’existe pas (finding 4)', () => {
    const t = jsonl(launchBg('x7e'), [handback('x7f', 'agent-x7e et x7e tournent encore')]);
    expect(agentsFromTranscript(t)[0].running).toBe(true);
    const fabrique = JSON.stringify({
      type: 'user',
      message: { role: 'user', content: '[Subagent hand-back] rapport' },
      toolUseResult: { handback: true, agentId: 'x7e' },
    });
    expect(agentsFromTranscript(jsonl(launchBg('x7e'), [fabrique]))[0].running).toBe(true);
  });
});

// --- rootsFromTranscript -----------------------------------------------------

describe('rootsFromTranscript — D6', () => {
  it('r1 — le tool_result d’un Bash qui rend le JSON de preflight.mjs resolve → targetRoot et worktreePath', () => {
    expect(rootsFromTranscript(jsonl(preflightBash('C:/Users/u/.claude', 'C:/Users/u/claude-config-wt/skill-1')))).toEqual([
      'C:/Users/u/.claude',
      'C:/Users/u/claude-config-wt/skill-1',
    ]);
  });

  it('r2 — le même JSON dans le tool_result d’un Read de spec → rien', () => {
    const text = preflightJson('C:/Users/u/.claude', 'C:/Users/u/claude-config-wt/skill-1');
    expect(rootsFromTranscript(jsonl(otherTool('Read', text, { file_path: 'specs/skill-1.md' })))).toEqual([]);
  });

  it('r3 — doublons → une seule entrée', () => {
    const out = rootsFromTranscript(
      jsonl(preflightBash('C:/r', 'C:/r-wt/a'), preflightBash('C:/r', 'C:/r-wt/a'), preflightBash('C:\\r', null))
    );
    expect(out).toEqual(['C:/r', 'C:/r-wt/a']);
  });
});

// --- findWorktree ------------------------------------------------------------

const block = (lines) => lines.join('\n') + '\n';

describe('findWorktree — D3', () => {
  const MAIN = block(['worktree D:/r', 'HEAD 1111111111111111111111111111111111111111', 'branch refs/heads/main']);

  it('f1 — une entrée …/agent-X avec sa branche → chemin et branche', () => {
    const porcelain =
      MAIN +
      '\n' +
      block([
        'worktree D:/r/.claude/worktrees/agent-x',
        'HEAD 2222222222222222222222222222222222222222',
        'branch refs/heads/worktree-agent-x',
      ]);
    expect(findWorktree(porcelain, 'agent-x')).toEqual({
      path: 'D:/r/.claude/worktrees/agent-x',
      branch: 'worktree-agent-x',
      locked: false,
      lockPid: null,
    });
  });

  it('f2 — `locked claude agent agent-X (pid N)` → locked true, lockPid N ; la ligne nue `locked` → locked true, lockPid null (SKILL-197)', () => {
    const avecRaison = block([
      'worktree D:/r/.claude/worktrees/agent-x',
      'HEAD 2222222222222222222222222222222222222222',
      'branch refs/heads/worktree-agent-x',
      'locked claude agent agent-x (pid 70400)',
    ]);
    const nue = block([
      'worktree D:/r/.claude/worktrees/agent-x',
      'HEAD 2222222222222222222222222222222222222222',
      'branch refs/heads/worktree-agent-x',
      'locked',
    ]);
    expect(findWorktree(MAIN + '\n' + avecRaison, 'agent-x')).toMatchObject({ locked: true, lockPid: 70400 });
    expect(findWorktree(MAIN + '\n' + nue, 'agent-x')).toMatchObject({ locked: true, lockPid: null });
  });

  it('f3 — une entrée detached → branch null', () => {
    const porcelain =
      MAIN +
      '\n' +
      block(['worktree D:/r/.claude/worktrees/agent-x', 'HEAD 2222222222222222222222222222222222222222', 'detached']);
    expect(findWorktree(porcelain, 'agent-x').branch).toBeNull();
  });

  it('f4 — barres inverses ou lecteur en minuscule → trouvé quand même', () => {
    const inverses = block([
      'worktree D:\\r\\.claude\\worktrees\\agent-x',
      'HEAD 2222222222222222222222222222222222222222',
      'branch refs/heads/worktree-agent-x',
    ]);
    const minuscule = block([
      'worktree d:/r/.claude/worktrees/agent-x/',
      'HEAD 2222222222222222222222222222222222222222',
      'branch refs/heads/worktree-agent-x',
    ]);
    expect(findWorktree(inverses, 'agent-x')).not.toBeNull();
    expect(findWorktree(minuscule, 'agent-x')).not.toBeNull();
  });

  it('f5 — aucun agent-X → null, y compris si agent-X2 existe', () => {
    const porcelain =
      MAIN +
      '\n' +
      block([
        'worktree D:/r/.claude/worktrees/agent-x2',
        'HEAD 2222222222222222222222222222222222222222',
        'branch refs/heads/worktree-agent-x2',
      ]);
    expect(findWorktree(porcelain, 'agent-x')).toBeNull();
    expect(findWorktree(MAIN, 'agent-x')).toBeNull();
  });
});

// --- openBackgroundTasks (SKILL-197) -----------------------------------------

describe('openBackgroundTasks — D2 de SKILL-197 (g1…g14)', () => {
  it('g1 — tâche suivie de sa fin, forme attachment → []', () => {
    const t = bgTask();
    expect(openBackgroundTasks(jsonl(t.lines, [bgEndAttachment(t.id)]))).toEqual([]);
  });

  it('g2 — tâche suivie de sa fin, forme user avec préambule → []', () => {
    const t = bgTask();
    expect(openBackgroundTasks(jsonl(t.lines, [bgEndUser(t.id)]))).toEqual([]);
  });

  it('g3 — tâche sans fin → [id]', () => {
    const t = bgTask();
    expect(openBackgroundTasks(jsonl(t.lines))).toEqual([t.id]);
  });

  it('g4 — deux tâches, une seule terminée → l’id de l’autre seulement', () => {
    const a = bgTask();
    const b = bgTask();
    expect(openBackgroundTasks(jsonl(a.lines, b.lines, [bgEndUser(a.id)]))).toEqual([b.id]);
  });

  it('g5 — completed, failed, killed, stopped : une fin ; running : pas une fin', () => {
    for (const status of ['completed', 'failed', 'killed', 'stopped']) {
      const t = bgTask();
      expect(openBackgroundTasks(jsonl(t.lines, [bgEndAttachment(t.id, status)])), status).toEqual([]);
      expect(openBackgroundTasks(jsonl(t.lines, [bgEndUser(t.id, status)])), status).toEqual([]);
    }
    const t = bgTask();
    expect(openBackgroundTasks(jsonl(t.lines, [bgEndAttachment(t.id, 'running')]))).toEqual([t.id]);
    expect(openBackgroundTasks(jsonl(t.lines, [bgEndUser(t.id, 'running')]))).toEqual([t.id]);
  });

  it('g6 — la notification n’existe que dans un bloc tool_result (un Bash qui affiche un transcript) → ouverte', () => {
    const t = bgTask();
    const affiche = otherTool('Bash', bgNotif(t.id), { command: 'cat x.jsonl' });
    expect(openBackgroundTasks(jsonl(t.lines, affiche))).toEqual([t.id]);
  });

  it('g7 — la notification citée en milieu d’un texte qui ne s’ouvre ni sur elle ni sur le préambule → ouverte', () => {
    const t = bgTask();
    const cite = JSON.stringify({
      type: 'user',
      message: { role: 'user', content: 'Voici ce que j’ai vu :\n' + bgNotif(t.id) },
    });
    expect(openBackgroundTasks(jsonl(t.lines, [cite]))).toEqual([t.id]);
    // Préambule présent, mais la notification n'est pas en début de ligne.
    const inline = JSON.stringify({
      type: 'user',
      message: { role: 'user', content: PREAMBULE + '\nVoir : ' + bgNotif(t.id) },
    });
    expect(openBackgroundTasks(jsonl(t.lines, [inline]))).toEqual([t.id]);
  });

  it('g8 — une notification-sosie dans un enregistrement assistant → ouverte', () => {
    const t = bgTask();
    const sosie = asst([{ type: 'text', text: bgNotif(t.id) }]);
    expect(openBackgroundTasks(jsonl(t.lines, [sosie]))).toEqual([t.id]);
  });

  it('g9 — recopies api-request-blob : une notification recopiée n’est pas une fin, une tâche ouverte recopiée n’apparaît qu’une fois', () => {
    const t = bgTask();
    const blobUse = JSON.stringify({
      type: 'api-request-blob',
      message: {
        role: 'assistant',
        content: [{ type: 'tool_use', id: t.id, name: 'Bash', input: { command: 'npm test', run_in_background: true } }],
      },
    });
    const blobNotif = JSON.stringify({
      type: 'api-request-blob',
      message: { role: 'user', content: [{ type: 'text', text: bgNotif(t.id) }] },
    });
    expect(openBackgroundTasks(jsonl(t.lines, [blobUse, blobNotif, blobUse]))).toEqual([t.id]);
    // Un `tool_use` qui n'existe QUE dans une recopie n'est pas une tâche.
    expect(openBackgroundTasks(jsonl([blobUse]))).toEqual([]);
  });

  it('g10 — tool_use sans run_in_background, ou avec false → ignoré', () => {
    expect(openBackgroundTasks(jsonl(bgTask({ flag: undefined }).lines))).toEqual([]);
    expect(openBackgroundTasks(jsonl(bgTask({ flag: false }).lines))).toEqual([]);
  });

  it('g11 — tool_result is_error: true → pas une tâche', () => {
    expect(openBackgroundTasks(jsonl(bgTask({ isError: true }).lines))).toEqual([]);
  });

  it('g12 — une notification dont le tool-use-id vaut celui d’une autre tâche ne ferme pas celle-ci', () => {
    const t = bgTask();
    expect(openBackgroundTasks(jsonl(t.lines, [bgEndUser('toolu_autre'), bgEndAttachment('toolu_autre')]))).toEqual([
      t.id,
    ]);
  });

  it('g13 — tâche Agent en arrière-plan : seule sa notification la ferme, un hand-back ne la ferme pas', () => {
    const t = bgTask({ name: 'Agent', agentId: 'sub13' });
    expect(openBackgroundTasks(jsonl(t.lines, [handback('sub13')]))).toEqual([t.id]);
    expect(openBackgroundTasks(jsonl(t.lines, [bgEndUser(t.id)]))).toEqual([]);
    expect(openBackgroundTasks(jsonl(t.lines))).toEqual([t.id]);
  });

  it('g14 — gabarit réel (DECK-PAGE-108) : attachment queued_command, user avec préambule, recopies api-request-blob → []', () => {
    const SID = 'f36f9f5b-0000-0000-0000-000000000000';
    const AG = 'a680dc87a5bf96200';
    const CWD = 'D:\\r\\.claude\\worktrees\\agent-a680dc87a5bf96200';
    const OUT = (b) => `C:\\Users\\u\\AppData\\Local\\Temp\\claude\\slug\\${SID}\\tasks\\${b}.output`;
    const notif = (task, use, summary) =>
      `<task-notification>\n<task-id>${task}</task-id>\n<tool-use-id>${use}</tool-use-id>\n` +
      `<output-file>${OUT(task)}</output-file>\n<status>completed</status>\n` +
      `<summary>Background command "${summary}" completed (exit code 0)</summary>\n</task-notification>`;
    const preambule =
      '[SYSTEM NOTIFICATION - NOT USER INPUT]\nThis is an automated background-task event, NOT a message from the user.\n' +
      'Do NOT interpret this as user acknowledgement, confirmation, or response to any pending question.\n' +
      'No human input has been received since the last genuine user message in this conversation.\n\n';
    const lancement = (use, task, description) => [
      JSON.stringify({
        parentUuid: 'p',
        isSidechain: true,
        agentId: AG,
        message: {
          model: 'claude-opus-5-5',
          type: 'message',
          role: 'assistant',
          content: [
            {
              type: 'tool_use',
              id: use,
              name: 'Bash',
              input: { command: 'timeout 1500 npm test > log 2>&1', description, timeout: 1600000, run_in_background: true },
              caller: { type: 'direct' },
            },
          ],
          stop_reason: 'tool_use',
        },
        wireToolInputs: { [use]: { command: 'cd /d/r && timeout 1500 npm test', run_in_background: true } },
        type: 'assistant',
        uuid: `u-${use}`,
        cwd: CWD,
        sessionId: SID,
      }),
      JSON.stringify({
        type: 'api-request-blob',
        sessionId: SID,
        agentId: AG,
        hash: `h-${use}`,
        message: {
          role: 'assistant',
          content: [
            { type: 'tool_use', id: use, name: 'Bash', input: { command: 'cd /d/r && npm test', run_in_background: true }, caller: { type: 'direct' } },
          ],
        },
      }),
      JSON.stringify({
        parentUuid: `u-${use}`,
        isSidechain: true,
        agentId: AG,
        type: 'user',
        message: {
          role: 'user',
          content: [
            {
              tool_use_id: use,
              type: 'tool_result',
              content: `Command running in background with ID: ${task}. Output is being written to: ${OUT(task)}.`,
              is_error: false,
            },
          ],
        },
        cwd: CWD,
        sessionId: SID,
      }),
    ];
    const finAttachment = (use, task, summary) =>
      JSON.stringify({
        parentUuid: 'p',
        isSidechain: true,
        agentId: AG,
        attachment: {
          type: 'queued_command',
          prompt: notif(task, use, summary),
          source_uuid: 's',
          delivery_id: 'd',
          commandMode: 'task-notification',
          origin: { kind: 'task-notification', producer: 'session-task' },
          runId: 'r',
        },
        type: 'attachment',
        uuid: 'a',
        rendered: [{ content: `<system-reminder>\n${preambule}${notif(task, use, summary)}\n</system-reminder>` }],
        renderedRole: 'system',
        cwd: CWD,
        sessionId: SID,
      });
    const finUser = (use, task, summary) =>
      JSON.stringify({
        parentUuid: 'p',
        isSidechain: true,
        promptId: 'pr',
        agentId: AG,
        type: 'user',
        message: { role: 'user', content: preambule + notif(task, use, summary) },
        isMeta: true,
        origin: { kind: 'task-notification', producer: 'session-task' },
        joinedNoticeLengths: [435],
        joinedNoticeOwn: [true],
        cwd: CWD,
        sessionId: SID,
      });
    const blobFin = (use, task, summary) =>
      JSON.stringify({
        type: 'api-request-blob',
        sessionId: SID,
        agentId: AG,
        hash: `hf-${use}`,
        message: { role: 'user', content: [{ type: 'text', text: `<system-reminder>\n${preambule}${notif(task, use, summary)}\n</system-reminder>` }] },
      });
    const A = ['toolu_014B3XTdTZFeZTVc28wXcie7', 'bxx4iqh6q', 'Run the full test suite'];
    const B = ['toolu_015KxZNPPAe43FMLdebZRjiY', 'bct8ysha6', 'Re-run the full test suite'];
    const C = ['toolu_011LJxuwv7ApcLYXoZMvKnBG', 'b5912nuni', 'Typecheck and full suite'];
    const text = jsonl(
      lancement(...A),
      [finAttachment(...A), blobFin(...A)],
      lancement(...B),
      [finUser(...B), blobFin(...B)],
      lancement(...C),
      [finUser(...C), blobFin(...C)]
    );
    expect(openBackgroundTasks(text)).toEqual([]);
    // Sans ses fins, le même gabarit rend les trois tâches, une fois chacune.
    expect(openBackgroundTasks(jsonl(lancement(...A), lancement(...B), lancement(...C)))).toEqual([A[0], B[0], C[0]]);
  });
});

// --- openBackgroundTaskIds (SKILL-229) ---------------------------------------

describe('openBackgroundTaskIds — SKILL-229 (t1)', () => {
  it('t1 — tâche ouverte → { toolUseId, taskId } lu dans son résultat ; close par une notification stopped → absente ; résultat sans motif → taskId null', () => {
    const lisible = bgTask({
      text: 'Command running in background with ID: b6jxtkjrw. Output is being written to: C:\\t\\b6jxtkjrw.output.',
    });
    expect(openBackgroundTaskIds(jsonl(lisible.lines))).toEqual([{ toolUseId: lisible.id, taskId: 'b6jxtkjrw' }]);

    const arretee = bgTask({ text: 'Command running in background with ID: bstop1.' });
    expect(openBackgroundTaskIds(jsonl(arretee.lines, [bgEndUser(arretee.id, 'stopped', 'bstop1')]))).toEqual([]);

    const muette = bgTask({ text: 'Lancé en arrière-plan.' });
    expect(openBackgroundTaskIds(jsonl(muette.lines))).toEqual([{ toolUseId: muette.id, taskId: null }]);

    // Les trois ensemble : l'ordre d'apparition, la close absente.
    expect(
      openBackgroundTaskIds(jsonl(lisible.lines, arretee.lines, muette.lines, [bgEndAttachment(arretee.id, 'stopped', 'bstop1')]))
    ).toEqual([
      { toolUseId: lisible.id, taskId: 'b6jxtkjrw' },
      { toolUseId: muette.id, taskId: null },
    ]);
  });
});

// --- decide ------------------------------------------------------------------

const base = {
  registered: true,
  exists: true,
  gitError: false,
  running: false,
  locked: false,
  source: 'launch',
  dirty: false,
  ahead: 0,
};

describe('decide — D4, une règle par cas et leur ordre', () => {
  it('b1 — non enregistré, refus : dossier présent → not-registered ; absent → absent', () => {
    expect(decide({ ...base, registered: false, source: 'refusal', exists: true })).toBe('not-registered');
    expect(decide({ ...base, registered: false, source: 'refusal', exists: false })).toBe('absent');
  });

  it('b2 — non enregistré, lancement → absent (même si un dossier existe)', () => {
    expect(decide({ ...base, registered: false, source: 'launch', exists: true })).toBe('absent');
  });

  it('b3 — gitError → error, avant toute autre règle', () => {
    expect(decide({ ...base, gitError: true, running: true, dirty: true, ahead: 3 })).toBe('error');
  });

  it('b4 — running → kept-running même propre ; lancement verrouillé : tâche ouverte → kept-orphan, transcript propre introuvable → kept-running, fini sans tâche → removed ; refus verrouillé → removed (SKILL-197, révisé par SKILL-229)', () => {
    expect(decide({ ...base, running: true })).toBe('kept-running');
    expect(decide({ ...base, running: true, dirty: true, ahead: 2 })).toBe('kept-running');
    expect(decide({ ...base, running: true, ownTranscript: true, openTasks: 0 })).toBe('kept-running');
    expect(decide({ ...base, source: 'launch', locked: true, ownTranscript: true, openTasks: 1 })).toBe('kept-orphan');
    expect(decide({ ...base, source: 'launch', locked: true, ownTranscript: true, openTasks: 0 })).toBe('removed');
    expect(decide({ ...base, source: 'launch', locked: true, ownTranscript: false, openTasks: 0 })).toBe('kept-running');
    expect(decide({ ...base, source: 'refusal', locked: true, ownTranscript: false, openTasks: 0 })).toBe('removed');
    expect(decide({ ...base, source: 'refusal', locked: true, ownTranscript: true, openTasks: 2 })).toBe('removed');
  });

  it('t2 — fini + tâches ouvertes → kept-orphan, verrouillé ou non, propre, sale ou en avance ; running → kept-running ; verrouillé sans transcript propre → kept-running ; lancement non enregistré à dossier résiduel portant un fichier → not-registered (SKILL-229)', () => {
    for (const locked of [false, true]) {
      for (const etat of [{}, { dirty: true }, { ahead: 2 }, { dirty: true, ahead: 3 }]) {
        const cas = { ...base, locked, ownTranscript: true, openTasks: 1, ...etat };
        expect(decide(cas), JSON.stringify(cas)).toBe('kept-orphan');
      }
    }
    expect(decide({ ...base, running: true, ownTranscript: true, openTasks: 2 })).toBe('kept-running');
    expect(decide({ ...base, running: true, locked: true, ownTranscript: true, openTasks: 2 })).toBe('kept-running');
    expect(decide({ ...base, locked: true, ownTranscript: false, openTasks: 0 })).toBe('kept-running');
    expect(decide({ ...base, locked: true, ownTranscript: false, openTasks: 0, dirty: true })).toBe('kept-running');
    // Non verrouillé, sans transcript propre : rien ne le garde en cours.
    expect(decide({ ...base, locked: false, ownTranscript: false, openTasks: 0 })).toBe('removed');
    // `gitError` reste la règle 2, avant la tâche orpheline.
    expect(decide({ ...base, gitError: true, ownTranscript: true, openTasks: 1 })).toBe('error');
    // Règle 1 : un lancement sans entrée git, dossier résiduel.
    expect(decide({ ...base, registered: false, source: 'launch', residualFiles: 1 })).toBe('not-registered');
    expect(decide({ ...base, registered: false, source: 'launch', residualFiles: 0 })).toBe('absent');
    expect(decide({ ...base, registered: false, source: 'launch' })).toBe('absent');
  });

  // SKILL-229 (finding 9 de la revue) : `backgroundOpen` n'existe plus ; le
  // régime « preuve faite » se passe en clair, transcript propre trouvé et
  // aucune tâche ouverte.
  it('b4b — lancement verrouillé, transcript propre trouvé, aucune tâche ouverte : sale → kept-dirty ; commits en avance → kept-ahead', () => {
    const preuveFaite = { ...base, source: 'launch', locked: true, ownTranscript: true, openTasks: 0 };
    expect(decide({ ...preuveFaite, dirty: true })).toBe('kept-dirty');
    expect(decide({ ...preuveFaite, ahead: 2 })).toBe('kept-ahead');
  });

  // SKILL-229 (finding 2 de la revue) : un lancement fini à tâche ouverte sort
  // `kept-orphan` même sans entrée git — un retrait à moitié, ou un `git
  // worktree remove` à la main, ne doit pas rendre l'orpheline invisible. Un
  // agent sans fin constatée, un refus, ou aucune tâche : la règle 1 inchangée.
  it('t3 — lancement non enregistré, fini, tâche ouverte → kept-orphan, dossier résiduel plein ou non ; running → absent ; refus → règle 1 (SKILL-229)', () => {
    const horsGit = { ...base, registered: false, source: 'launch', ownTranscript: true };
    expect(decide({ ...horsGit, openTasks: 1, residualFiles: 0 })).toBe('kept-orphan');
    expect(decide({ ...horsGit, openTasks: 2, residualFiles: 3 })).toBe('kept-orphan');
    expect(decide({ ...horsGit, openTasks: 1, residualFiles: 0, running: true })).toBe('absent');
    expect(decide({ ...horsGit, openTasks: 0, residualFiles: 1 })).toBe('not-registered');
    expect(decide({ ...horsGit, source: 'refusal', exists: true, openTasks: 1 })).toBe('not-registered');
    expect(decide({ ...horsGit, source: 'refusal', exists: false, openTasks: 1 })).toBe('absent');
  });

  // SKILL-229 (finding 6 de la revue) : les défauts de `decide` ne servent qu'à
  // ses appelants directs (les tests) ; chaque appel de l'orchestrateur passe
  // en clair les valeurs qu'il a lues, pour qu'un défaut changé ne change rien.
  it('b8 — chaque appel de decide dans cloture.mjs passe running, openTasks, ownTranscript et residualFiles', () => {
    const src = fs.readFileSync(path.join(REPO_ROOT, 'tools', 'cloture', 'cloture.mjs'), 'utf8');
    const appels = [...src.matchAll(/(?<!function )\bdecide\(\{([\s\S]*?)\}\)/g)].map((m) => m[1]);
    expect(appels.length).toBeGreaterThanOrEqual(3);
    for (const corps of appels) {
      for (const cle of ['running', 'openTasks', 'ownTranscript', 'residualFiles']) {
        expect(corps, `appel decide({${corps}}) sans ${cle}`).toMatch(new RegExp(`\\b${cle}\\b`));
      }
    }
  });

  it('b5 — sale → kept-dirty, même avec des commits en avance', () => {
    expect(decide({ ...base, dirty: true, ahead: 4 })).toBe('kept-dirty');
  });

  it('b6 — commits en avance, propre → kept-ahead', () => {
    expect(decide({ ...base, ahead: 1 })).toBe('kept-ahead');
  });

  it('b7 — sinon → removed', () => {
    expect(decide(base)).toBe('removed');
  });
});

// --- Fixtures git ------------------------------------------------------------

const dirs = [];
afterEach(() => {
  while (dirs.length) {
    const d = dirs.pop();
    try {
      fs.rmSync(d, { recursive: true, force: true });
    } catch {
      // Windows : un fichier encore tenu ne doit pas faire rougir le test.
    }
  }
});

const ID = ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false'];

function git(cwd, ...args) {
  const r = spawnSync('git', [...ID, '-C', cwd, ...args], { encoding: 'utf8', timeout: 30000 });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} → ${r.status}\n${r.stdout}\n${r.stderr}`);
  return r.stdout;
}

function tmpDir() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cloture-'));
  dirs.push(d);
  return d;
}

// Dépôt jetable : `.gitignore` commité (node_modules, *.log, worktrees d'agents).
function mkRepo() {
  const dir = tmpDir();
  const repo = path.join(dir, 'r');
  fs.mkdirSync(repo);
  git(repo, 'init', '-q', '-b', 'main');
  fs.writeFileSync(path.join(repo, '.gitignore'), 'node_modules\n*.log\n.claude/worktrees/\n');
  fs.writeFileSync(path.join(repo, 'a.txt'), 'a\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'init');
  return { dir, repo };
}

function addAgent(repo, id, { detach = false } = {}) {
  const wt = path.join(repo, '.claude', 'worktrees', `agent-${id}`);
  if (detach) git(repo, 'worktree', 'add', '-q', '--detach', wt);
  else git(repo, 'worktree', 'add', '-q', '-b', `worktree-agent-${id}`, wt);
  return wt;
}

function writeTranscript(dir, text, { sid = 'sid', subagents = {} } = {}) {
  const projectsRoot = path.join(dir, 'p');
  const slug = path.join(projectsRoot, 'slug');
  fs.mkdirSync(slug, { recursive: true });
  fs.writeFileSync(path.join(slug, `${sid}.jsonl`), text);
  const names = Object.keys(subagents);
  if (names.length) {
    const sub = path.join(slug, sid, 'subagents');
    fs.mkdirSync(sub, { recursive: true });
    for (const n of names) fs.writeFileSync(path.join(sub, `${n}.jsonl`), subagents[n]);
  }
  return projectsRoot;
}

// `run` réel, journalisé ; `fail(args)` injecte un échec sur l'appel visé.
function recorder(fail) {
  const calls = [];
  const run = (cmd, args) => {
    calls.push([cmd, ...args]);
    if (fail && fail(args)) return { status: 1, stdout: '', stderr: 'échec injecté' };
    return spawnSync(cmd, args, { encoding: 'utf8', timeout: 30000 });
  };
  return { run, calls };
}

// `pidAlive` injecté par défaut (SKILL-197) : aucun test ne dépend de la table
// de processus de la machine.
function play(verb, repo, projectsRoot, deps = {}) {
  const r = main([verb, '--repo', repo, '--session-id', 'sid', '--projects-root', projectsRoot], {
    env: {},
    homedir: path.join(os.tmpdir(), 'cloture-home-inexistant'),
    pidAlive: () => true,
    ...deps,
  });
  const lines = (r.stdout || '').split('\n').filter((l) => l.trim() !== '');
  return { ...r, lines: lines.map((l) => JSON.parse(l)), rawLines: lines };
}

const listed = (repo) => git(repo, 'worktree', 'list', '--porcelain');
const branches = (repo) => git(repo, 'branch', '--format=%(refname:short)').split('\n').filter(Boolean);
const byAgent = (lines, agent) => lines.find((l) => l.agent === agent);

// --- main agents -------------------------------------------------------------

describe('main agents — D3 à D5, D8 (dépôt temporaire)', () => {
  itGit(`c1 — agent propre et fini : retiré, branche supprimée${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    addAgent(repo, 'c1');
    const pr = writeTranscript(dir, jsonl(launchFg('c1')));
    const r = play('agents', repo, pr);
    expect(r.code).toBe(0);
    expect(byAgent(r.lines, 'agent-c1')).toMatchObject({ issue: 'removed', branch: 'deleted', source: 'launch' });
    expect(listed(repo)).not.toMatch(/agent-c1/);
    expect(branches(repo)).not.toContain('worktree-agent-c1');
  }, TIMEOUT);

  itGit(`c2 — un commit hors main : conservé, branche conservée, kept-ahead${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const wt = addAgent(repo, 'c2');
    fs.writeFileSync(path.join(wt, 'b.txt'), 'b\n');
    git(wt, 'add', '-A');
    git(wt, 'commit', '-q', '-m', 'travail');
    const pr = writeTranscript(dir, jsonl(launchFg('c2')));
    const r = play('agents', repo, pr);
    expect(byAgent(r.lines, 'agent-c2')).toMatchObject({ issue: 'kept-ahead', branch: 'kept' });
    expect(listed(repo)).toMatch(/agent-c2/);
    expect(branches(repo)).toContain('worktree-agent-c2');
  }, TIMEOUT);

  itGit(`c3 — un fichier modifié : conservé, kept-dirty${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const wt = addAgent(repo, 'c3');
    fs.writeFileSync(path.join(wt, 'a.txt'), 'modifié\n');
    const pr = writeTranscript(dir, jsonl(launchFg('c3')));
    const r = play('agents', repo, pr);
    expect(byAgent(r.lines, 'agent-c3')).toMatchObject({ issue: 'kept-dirty' });
    expect(fs.existsSync(wt)).toBe(true);
  }, TIMEOUT);

  itGit(`c4 — refus verrouillé et propre : déverrouillé et retiré ; lancement verrouillé, fini, tâche terminée (forme user) : levé et retiré (SKILL-197)${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const wtRefus = addAgent(repo, 'c4r');
    git(repo, 'worktree', 'lock', '--reason', 'claude agent agent-c4r (pid 1)', wtRefus);
    const wtFini = addAgent(repo, 'c4l');
    git(repo, 'worktree', 'lock', '--reason', 'claude agent agent-c4l (pid 2)', wtFini);
    const t = bgTask();
    const pr = writeTranscript(dir, jsonl(refusal(wtRefus, repo), launchFg('c4l')), {
      subagents: { 'agent-c4l': jsonl(t.lines, [bgEndUser(t.id)]) },
    });
    const r = play('agents', repo, pr);
    expect(byAgent(r.lines, 'agent-c4r')).toMatchObject({ source: 'refusal', issue: 'removed' });
    const fini = byAgent(r.lines, 'agent-c4l');
    expect(fini).toMatchObject({ source: 'launch', issue: 'removed', branch: 'deleted' });
    expect(fini.detail).toMatch(/verrou du harnais levé/);
    // SKILL-229 : le texte de la note du verrou levé est corrigé.
    expect(fini.detail).toContain("verrou du harnais levé : agent fini, tâches d'arrière-plan closes");
    expect(fini.detail).not.toContain("aucune tâche d'arrière-plan ouverte");
    const l = listed(repo);
    expect(l).not.toMatch(/agent-c4r/);
    expect(l).not.toMatch(/agent-c4l/);
  }, TIMEOUT);

  // SKILL-197 — un worktree d'agent, verrouillé comme le fait le harnais.
  const lockedAgent = (repo, id, pid = 7) => {
    const wt = addAgent(repo, id);
    git(repo, 'worktree', 'lock', '--reason', `claude agent agent-${id} (pid ${pid})`, wt);
    return wt;
  };

  itGit(`c15 — lancement verrouillé, une tâche d’arrière-plan sans fin : kept-orphan, ligne avec tasks, detail nomme la tâche, entrée gardée et verrouillée (SKILL-197, révisé par SKILL-229)${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    lockedAgent(repo, 'c15');
    const t = bgTask();
    const pr = writeTranscript(dir, jsonl(launchFg('c15')), { subagents: { 'agent-c15': jsonl(t.lines) } });
    const line = byAgent(play('agents', repo, pr).lines, 'agent-c15');
    expect(line.issue).toBe('kept-orphan');
    expect(line.tasks).toEqual(['b1']);
    expect(line.detail).toContain(`b1 (${t.id})`);
    expect(findWorktree(listed(repo), 'agent-c15')).toMatchObject({ locked: true });
  }, TIMEOUT);

  itGit(`c16 — lancement verrouillé sans transcript propre : kept-running, transcript du sous-agent introuvable${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    lockedAgent(repo, 'c16');
    const pr = writeTranscript(dir, jsonl(launchFg('c16')), { subagents: { 'agent-autre': jsonl(bgTask().lines) } });
    const line = byAgent(play('agents', repo, pr).lines, 'agent-c16');
    expect(line.issue).toBe('kept-running');
    expect(line.detail).toMatch(/transcript du sous-agent introuvable/);
    expect(findWorktree(listed(repo), 'agent-c16')).toMatchObject({ locked: true });
  }, TIMEOUT);

  itGit(`c17 — lancement verrouillé, fini, sans tâche ouverte, un fichier modifié : kept-dirty, reste verrouillé${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const wt = lockedAgent(repo, 'c17');
    fs.writeFileSync(path.join(wt, 'a.txt'), 'modifié\n');
    const pr = writeTranscript(dir, jsonl(launchFg('c17')), {
      subagents: { 'agent-c17': jsonl(otherTool('Bash', 'ok', { command: 'true' })) },
    });
    const line = byAgent(play('agents', repo, pr).lines, 'agent-c17');
    expect(line.issue).toBe('kept-dirty');
    expect(findWorktree(listed(repo), 'agent-c17')).toMatchObject({ locked: true });
  }, TIMEOUT);

  itGit(`c18 — PID du verrou : mort → detail « pid N mort » ; vivant → aucun « pid » dans detail${SKIP}`, () => {
    const detailAvec = (pidAlive) => {
      const { dir, repo } = mkRepo();
      lockedAgent(repo, 'c18', 4242);
      const pr = writeTranscript(dir, jsonl(launchFg('c18')), {
        subagents: { 'agent-c18': jsonl(otherTool('Bash', 'ok', { command: 'true' })) },
      });
      const line = byAgent(play('agents', repo, pr, { pidAlive }).lines, 'agent-c18');
      expect(line.issue).toBe('removed');
      return line.detail;
    };
    const vus = [];
    expect(detailAvec((pid) => (vus.push(pid), false))).toContain('pid 4242 mort');
    expect(vus).toEqual([4242]);
    expect(detailAvec(() => true)).not.toMatch(/pid/);
  }, TIMEOUT);

  itGit(`c19 — remove en échec après la levée du verrou : error, entrée gardée et RE-verrouillée avec sa raison d’origine, « verrou remis »${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    lockedAgent(repo, 'c19', 3);
    const pr = writeTranscript(dir, jsonl(launchFg('c19')), {
      subagents: { 'agent-c19': jsonl(otherTool('Bash', 'ok', { command: 'true' })) },
    });
    const { run } = recorder(
      (args) => args.includes('worktree') && args.includes('remove') && /agent-c19$/.test(String(args[args.length - 1]))
    );
    const line = byAgent(play('agents', repo, pr, { run }).lines, 'agent-c19');
    expect(line.issue).toBe('error');
    expect(line.detail).toMatch(/échec injecté/);
    expect(line.detail).toMatch(/verrou remis/);
    const l = listed(repo);
    expect(l).toMatch(/agent-c19/);
    expect(l).toMatch(/^locked claude agent agent-c19 \(pid 3\)\r?$/m);
  }, TIMEOUT);

  itGit(`c5 — node_modules en lien vers un dossier témoin : retiré, le témoin garde son contenu${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const wt = addAgent(repo, 'c5');
    const temoin = path.join(dir, 'temoin');
    fs.mkdirSync(temoin);
    fs.writeFileSync(path.join(temoin, 'garde.txt'), 'intact\n');
    fs.symlinkSync(temoin, path.join(wt, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
    const pr = writeTranscript(dir, jsonl(launchFg('c5')));
    const r = play('agents', repo, pr);
    expect(byAgent(r.lines, 'agent-c5')).toMatchObject({ issue: 'removed' });
    expect(fs.existsSync(wt)).toBe(false);
    expect(fs.readFileSync(path.join(temoin, 'garde.txt'), 'utf8')).toBe('intact\n');
  }, TIMEOUT);

  itGit(`c6 — agent propre en HEAD détachée : retiré, branch none${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    addAgent(repo, 'c6', { detach: true });
    const pr = writeTranscript(dir, jsonl(launchFg('c6')));
    const r = play('agents', repo, pr);
    expect(byAgent(r.lines, 'agent-c6')).toMatchObject({ issue: 'removed', branch: 'none' });
    expect(listed(repo)).not.toMatch(/agent-c6/);
  }, TIMEOUT);

  itGit(`c7 — git worktree remove en échec injecté : error, code 0, l’agent suivant est retiré${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    addAgent(repo, 'c7a');
    addAgent(repo, 'c7b');
    const pr = writeTranscript(dir, jsonl(launchFg('c7a'), launchFg('c7b')));
    const { run } = recorder(
      (args) => args.includes('worktree') && args.includes('remove') && /agent-c7a$/.test(String(args[args.length - 1]))
    );
    const r = play('agents', repo, pr, { run });
    expect(r.code).toBe(0);
    expect(byAgent(r.lines, 'agent-c7a').issue).toBe('error');
    expect(byAgent(r.lines, 'agent-c7a').detail).toMatch(/échec injecté/);
    expect(byAgent(r.lines, 'agent-c7b').issue).toBe('removed');
    expect(listed(repo)).not.toMatch(/agent-c7b/);
  }, TIMEOUT);

  itGit(`c8 — git branch -D en échec injecté après retrait : removed, branch kept, motif dans detail${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    addAgent(repo, 'c8');
    const pr = writeTranscript(dir, jsonl(launchFg('c8')));
    const { run } = recorder((args) => args.includes('branch') && args.includes('-D'));
    const r = play('agents', repo, pr, { run });
    const line = byAgent(r.lines, 'agent-c8');
    expect(line).toMatchObject({ issue: 'removed', branch: 'kept' });
    expect(line.detail).toMatch(/échec injecté/);
  }, TIMEOUT);

  itGit(`c9 — refus dont le dossier existe sans entrée git : not-registered, aucun git -C sur ce dossier${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const orphelin = path.join(repo, '.claude', 'worktrees', 'agent-c9');
    fs.mkdirSync(orphelin, { recursive: true });
    const pr = writeTranscript(dir, jsonl(refusal(orphelin, repo)));
    const { run, calls } = recorder();
    const r = play('agents', repo, pr, { run });
    expect(byAgent(r.lines, 'agent-c9')).toMatchObject({ issue: 'not-registered', source: 'refusal' });
    const norm = (p) => String(p).replace(/\\/g, '/').toLowerCase();
    const visant = calls.filter((c) => c[0] === 'git' && c[1] === '-C' && norm(c[2]) === norm(orphelin));
    expect(visant).toEqual([]);
    expect(fs.existsSync(orphelin)).toBe(true);
  }, TIMEOUT);

  itGit(`c10 — agent absent dont la branche est dans main : branche supprimée ; prune joué une fois${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    git(repo, 'branch', 'worktree-agent-c10');
    const pr = writeTranscript(dir, jsonl(launchFg('c10')));
    const { run, calls } = recorder();
    const r = play('agents', repo, pr, { run });
    expect(byAgent(r.lines, 'agent-c10')).toMatchObject({ issue: 'absent', branch: 'deleted', path: null });
    expect(branches(repo)).not.toContain('worktree-agent-c10');
    const prunes = calls.filter((c) => c.includes('worktree') && c.includes('prune'));
    expect(prunes).toHaveLength(1);
  }, TIMEOUT);

  itGit(`c11 — un fichier ignoré autre que node_modules dans un worktree retiré : nommé dans detail${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const wt = addAgent(repo, 'c11');
    fs.writeFileSync(path.join(wt, 'debug.log'), 'trace\n');
    const pr = writeTranscript(dir, jsonl(launchFg('c11')));
    const r = play('agents', repo, pr);
    const line = byAgent(r.lines, 'agent-c11');
    expect(line.issue).toBe('removed');
    expect(line.detail).toMatch(/debug\.log/);
  }, TIMEOUT);

  itGit(`c12 — chaque ligne de stdout est un JSON aux six champs de D8${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    addAgent(repo, 'c12a');
    const wt = addAgent(repo, 'c12b');
    fs.writeFileSync(path.join(wt, 'a.txt'), 'sale\n');
    const pr = writeTranscript(dir, jsonl(launchFg('c12a'), launchFg('c12b'), launchFg('c12c')));
    const r = play('agents', repo, pr);
    expect(r.rawLines).toHaveLength(3);
    // SKILL-229 : `kept-orphan` rejoint les issues, et sa ligne seule porte une
    // septième clé, `tasks`.
    const ISSUES = ['removed', 'kept-running', 'kept-orphan', 'kept-dirty', 'kept-ahead', 'not-registered', 'absent', 'error'];
    for (const line of r.lines) {
      const cles = ['agent', 'source', 'path', 'issue', 'branch', 'detail'];
      expect(Object.keys(line)).toEqual(line.issue === 'kept-orphan' ? [...cles, 'tasks'] : cles);
      expect(ISSUES).toContain(line.issue);
      expect(['deleted', 'kept', 'none']).toContain(line.branch);
    }
  }, TIMEOUT);

  itGit(`a8 — un lancement trouvé dans un transcript de sous-agent est compté${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    addAgent(repo, 'a8');
    const pr = writeTranscript(dir, jsonl(otherTool('Bash', 'ok', { command: 'true' })), {
      subagents: { 'agent-parent': jsonl(launchFg('a8')) },
    });
    const r = play('agents', repo, pr);
    expect(byAgent(r.lines, 'agent-a8')).toMatchObject({ issue: 'removed' });
  }, TIMEOUT);

  itGit(`c13 — entrée prunable (dossier disparu) : absent, branche dans main supprimée APRÈS le prune, aucun git -C sur le dossier disparu (finding 5)${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const wt = addAgent(repo, 'c13');
    fs.rmSync(wt, { recursive: true, force: true });
    expect(listed(repo)).toMatch(/prunable/);
    const pr = writeTranscript(dir, jsonl(launchFg('c13')));
    const { run, calls } = recorder();
    const r = play('agents', repo, pr, { run });
    expect(byAgent(r.lines, 'agent-c13')).toMatchObject({ issue: 'absent', branch: 'deleted' });
    expect(listed(repo)).not.toMatch(/agent-c13/);
    expect(branches(repo)).not.toContain('worktree-agent-c13');
    const norm = (p) => String(p).replace(/\\/g, '/').toLowerCase();
    expect(calls.filter((c) => c[1] === '-C' && norm(c[2]) === norm(wt))).toEqual([]);
    const iPrune = calls.findIndex((c) => c.includes('worktree') && c.includes('prune'));
    const iDel = calls.findIndex((c) => c.includes('branch') && c.includes('-D'));
    expect(iPrune).toBeGreaterThanOrEqual(0);
    expect(iDel).toBeGreaterThan(iPrune);
    expect(calls.filter((c) => c.includes('worktree') && c.includes('prune'))).toHaveLength(1);
  }, TIMEOUT);

  itGit(`c14 — même règle de fusion qu’un agent soit cité deux fois dans le principal ou une fois dans le principal et une fois dans un sous-agent (finding 8)${SKIP}`, () => {
    const issueDe = (principal, subagents) => {
      const { dir, repo } = mkRepo();
      addAgent(repo, 'c14');
      const pr = writeTranscript(dir, principal, { subagents });
      return byAgent(play('agents', repo, pr).lines, 'agent-c14');
    };
    const dansLePrincipal = issueDe(jsonl(launchFg('c14'), launchBg('c14')), {});
    const reparti = issueDe(jsonl(launchFg('c14')), { s: jsonl(launchBg('c14')) });
    expect(dansLePrincipal).toMatchObject({ issue: 'kept-running' });
    expect(reparti).toMatchObject({ issue: 'kept-running' });
    expect(reparti.detail).toBe(dansLePrincipal.detail);
  }, TIMEOUT);

  // --- SKILL-229 : tâche orpheline, retrait à moitié, dossier résiduel -------

  const normP = (p) => String(p).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

  itGit(`c20 — lancement NON verrouillé, tâche ouverte dans son transcript propre : kept-orphan, tasks, worktree intact (SKILL-229)${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const wt = addAgent(repo, 'c20');
    const t = bgTask({ text: 'Command running in background with ID: bc20. Output is being written to: C:\\t\\bc20.output.' });
    const muette = bgTask({ text: 'Lancé.' });
    const pr = writeTranscript(dir, jsonl(launchFg('c20')), { subagents: { 'agent-c20': jsonl(t.lines, muette.lines) } });
    const line = byAgent(play('agents', repo, pr).lines, 'agent-c20');
    expect(line).toMatchObject({ source: 'launch', issue: 'kept-orphan', branch: 'kept', tasks: ['bc20'] });
    expect(Object.keys(line)).toEqual(['agent', 'source', 'path', 'issue', 'branch', 'detail', 'tasks']);
    expect(line.detail).toContain(`bc20 (${t.id})`);
    expect(line.detail).toContain(muette.id);
    expect(line.detail).toMatch(/illisible/);
    expect(fs.existsSync(wt)).toBe(true);
    expect(findWorktree(listed(repo), 'agent-c20')).toMatchObject({ locked: false });
    expect(branches(repo)).toContain('worktree-agent-c20');
  }, TIMEOUT);

  itGit(`c21 — même agent, transcript propre complété d’une notification stopped : removed (SKILL-229)${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const wt = addAgent(repo, 'c21');
    const t = bgTask({ text: 'Command running in background with ID: bc21.' });
    const pr = writeTranscript(dir, jsonl(launchFg('c21')), {
      subagents: { 'agent-c21': jsonl(t.lines, [bgEndUser(t.id, 'stopped', 'bc21')]) },
    });
    const line = byAgent(play('agents', repo, pr).lines, 'agent-c21');
    expect(line).toMatchObject({ issue: 'removed', branch: 'deleted' });
    expect(line).not.toHaveProperty('tasks');
    expect(fs.existsSync(wt)).toBe(false);
    expect(listed(repo)).not.toMatch(/agent-c21/);
  }, TIMEOUT);

  // Retrait à moitié simulé : sur `git worktree remove` de l'agent visé, joue le
  // VRAI retrait, recrée le dossier (vide, ou ce que `apres` y dépose), et rend
  // 255 « Permission denied » — la forme constatée sous Windows quand un process
  // tient le dossier (specs/skill-229.md § Cause racine, 2).
  function demiRetrait(agent, apres) {
    const calls = [];
    const run = (cmd, args) => {
      calls.push([cmd, ...args]);
      const cible = String(args[args.length - 1]);
      if (cmd === 'git' && args.includes('worktree') && args.includes('remove') && normP(cible).endsWith('/' + agent)) {
        const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 30000 });
        if (r.status !== 0) return r;
        fs.mkdirSync(cible, { recursive: true });
        if (apres) apres(cible);
        return { status: 255, stdout: '', stderr: `error: failed to delete '${cible}': Permission denied` };
      }
      return spawnSync(cmd, args, { encoding: 'utf8', timeout: 30000 });
    };
    return { run, calls };
  }

  itGit(`c22 — retrait à moitié (entrée désenregistrée, dossier vide restant) : removed, branche supprimée, dossier résiduel retiré (SKILL-229)${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const wt = addAgent(repo, 'c22');
    const pr = writeTranscript(dir, jsonl(launchFg('c22')));
    const { run } = demiRetrait('agent-c22');
    const line = byAgent(play('agents', repo, pr, { run }).lines, 'agent-c22');
    expect(line).toMatchObject({ issue: 'removed', branch: 'deleted' });
    expect(line.detail).toContain('dossier résiduel retiré');
    expect(fs.existsSync(wt)).toBe(false);
    expect(branches(repo)).not.toContain('worktree-agent-c22');
  }, TIMEOUT);

  itGit(`c23 — retrait à moitié, un fichier dans le dossier restant : error, fichier intact, branche gardée (SKILL-229)${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const wt = addAgent(repo, 'c23');
    const pr = writeTranscript(dir, jsonl(launchFg('c23')));
    const { run } = demiRetrait('agent-c23', (cible) => fs.writeFileSync(path.join(cible, 'reste.txt'), 'garde\n'));
    const line = byAgent(play('agents', repo, pr, { run }).lines, 'agent-c23');
    expect(line).toMatchObject({ issue: 'error', branch: 'kept' });
    expect(line.detail).toMatch(/1 fichier/);
    expect(fs.readFileSync(path.join(wt, 'reste.txt'), 'utf8')).toBe('garde\n');
    expect(branches(repo)).toContain('worktree-agent-c23');
  }, TIMEOUT);

  itGit(`c24 — retrait à moitié, suppression du dossier vide en EBUSY : removed, « dossier résiduel vide non supprimé » (SKILL-229)${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const wt = addAgent(repo, 'c24');
    const pr = writeTranscript(dir, jsonl(launchFg('c24')));
    const { run } = demiRetrait('agent-c24');
    const tenu = {
      ...fs,
      rmdirSync: (p, ...reste) => {
        if (normP(p).endsWith('/agent-c24')) {
          const err = new Error(`EBUSY: resource busy or locked, rmdir '${p}'`);
          err.code = 'EBUSY';
          throw err;
        }
        return fs.rmdirSync(p, ...reste);
      },
    };
    const line = byAgent(play('agents', repo, pr, { run, fs: tenu }).lines, 'agent-c24');
    expect(line).toMatchObject({ issue: 'removed', branch: 'deleted' });
    expect(line.detail).toContain('dossier résiduel vide non supprimé');
    expect(line.detail).toMatch(/EBUSY/);
    expect(fs.existsSync(wt)).toBe(true);
  }, TIMEOUT);

  itGit(`c25 — depuis une session en worktree : lancement sans entrée git, dossier résiduel sous le CHECKOUT PRINCIPAL ; vide → absent et retiré ; un fichier → not-registered, fichier intact (SKILL-229)${SKIP}`, () => {
    const sessionEnWorktree = (deposer) => {
      const { dir, repo } = mkRepo();
      const session = path.join(dir, 'session');
      git(repo, 'worktree', 'add', '-q', '-b', 'claude/s', session);
      const residu = path.join(repo, '.claude', 'worktrees', 'agent-c25');
      fs.mkdirSync(residu, { recursive: true });
      if (deposer) fs.writeFileSync(path.join(residu, 'reste.txt'), 'garde\n');
      const pr = writeTranscript(dir, jsonl(launchFg('c25')));
      return { residu, line: byAgent(play('agents', session, pr).lines, 'agent-c25') };
    };

    const vide = sessionEnWorktree(false);
    expect(vide.line).toMatchObject({ source: 'launch', issue: 'absent' });
    expect(vide.line.detail).toContain('dossier résiduel retiré');
    expect(fs.existsSync(vide.residu)).toBe(false);

    const plein = sessionEnWorktree(true);
    expect(plein.line).toMatchObject({ source: 'launch', issue: 'not-registered', branch: 'none' });
    expect(fs.readFileSync(path.join(plein.residu, 'reste.txt'), 'utf8')).toBe('garde\n');
  }, TIMEOUT);

  itGit(`c26 — dossier résiduel portant une jonction node_modules vers un dossier plein : lien retiré, cible intacte, dossier retiré (SKILL-229)${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const residu = path.join(repo, '.claude', 'worktrees', 'agent-c26');
    fs.mkdirSync(residu, { recursive: true });
    const temoin = path.join(dir, 'temoin26');
    fs.mkdirSync(temoin);
    fs.writeFileSync(path.join(temoin, 'garde.txt'), 'intact\n');
    fs.symlinkSync(temoin, path.join(residu, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
    const pr = writeTranscript(dir, jsonl(launchFg('c26')));
    const line = byAgent(play('agents', repo, pr).lines, 'agent-c26');
    expect(line).toMatchObject({ issue: 'absent' });
    expect(line.detail).toContain('dossier résiduel retiré');
    expect(fs.existsSync(residu)).toBe(false);
    expect(fs.readFileSync(path.join(temoin, 'garde.txt'), 'utf8')).toBe('intact\n');
  }, TIMEOUT);

  // SKILL-229 (finding 2 de la revue) — la Vérification du ticket, étapes 2 et
  // 3 : un `git worktree remove` à la main désenregistre le worktree, le dossier
  // reste (tenu par l'orpheline). Le transcript propre est lu quand même :
  // `kept-orphan`, dossier et branche intacts. Puis, la tâche close, le rejeu
  // retire le dossier résiduel.
  itGit(`c28 — lancement désenregistré (retrait à la main) ou entrée prunable, tâche ouverte : kept-orphan, tasks, dossier et branche intacts ; tâche close → absent, dossier retiré (SKILL-229)${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const wt = addAgent(repo, 'c28');
    git(repo, 'worktree', 'remove', wt);
    fs.mkdirSync(wt, { recursive: true });
    const t = bgTask({ text: 'Command running in background with ID: bc28. Output is being written to: C:\\t\\bc28.output.' });
    const ouverte = writeTranscript(dir, jsonl(launchFg('c28')), { subagents: { 'agent-c28': jsonl(t.lines) } });
    const line = byAgent(play('agents', repo, ouverte).lines, 'agent-c28');
    expect(line).toMatchObject({ source: 'launch', issue: 'kept-orphan', branch: 'kept', tasks: ['bc28'] });
    expect(line.detail).toContain(`bc28 (${t.id})`);
    expect(fs.existsSync(wt)).toBe(true);
    expect(branches(repo)).toContain('worktree-agent-c28');

    const close = writeTranscript(dir, jsonl(launchFg('c28')), {
      subagents: { 'agent-c28': jsonl(t.lines, [bgEndUser(t.id, 'stopped', 'bc28')]) },
    });
    const apres = byAgent(play('agents', repo, close).lines, 'agent-c28');
    expect(apres).toMatchObject({ issue: 'absent', branch: 'deleted' });
    expect(apres).not.toHaveProperty('tasks');
    expect(apres.detail).toContain('dossier résiduel retiré');
    expect(fs.existsSync(wt)).toBe(false);

    // Entrée prunable (dossier disparu, entrée encore listée), tâche ouverte :
    // l'orpheline vit toujours — `kept-orphan`, pas l'`absent` différé.
    const p = mkRepo();
    const wtp = addAgent(p.repo, 'c28p');
    fs.rmSync(wtp, { recursive: true, force: true });
    const tp = bgTask({ text: 'Command running in background with ID: bc28p.' });
    const prp = writeTranscript(p.dir, jsonl(launchFg('c28p')), { subagents: { 'agent-c28p': jsonl(tp.lines) } });
    const prunable = byAgent(play('agents', p.repo, prp).lines, 'agent-c28p');
    expect(prunable).toMatchObject({ issue: 'kept-orphan', branch: 'kept', tasks: ['bc28p'] });
    expect(branches(p.repo)).toContain('worktree-agent-c28p');
  }, TIMEOUT);

  // SKILL-229 (finding 7 de la revue) : le checkout principal se lit sur la
  // liste DÉJÀ lue par le verbe, pas par un second `git worktree list`.
  itGit(`c29 — lancement sans entrée git depuis une session en worktree : un seul git worktree list --porcelain par passe (SKILL-229)${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const session = path.join(dir, 'session');
    git(repo, 'worktree', 'add', '-q', '-b', 'claude/s', session);
    const residu = path.join(repo, '.claude', 'worktrees', 'agent-c29');
    fs.mkdirSync(residu, { recursive: true });
    const pr = writeTranscript(dir, jsonl(launchFg('c29')));
    const { run, calls } = recorder();
    const line = byAgent(play('agents', session, pr, { run }).lines, 'agent-c29');
    expect(line).toMatchObject({ issue: 'absent' });
    expect(fs.existsSync(residu)).toBe(false);
    expect(calls.filter((c) => c.includes('worktree') && c.includes('list'))).toHaveLength(1);
  }, TIMEOUT);
});

// --- Verbe tasks (SKILL-229) ---------------------------------------------------

describe('main tasks — SKILL-229 (c27)', () => {
  it('c27 — transcript propre avec une tâche ouverte → code 0, une ligne { agent, transcript, tasks } ; --agent absent → code 2 ; transcript propre absent → code 2', () => {
    const dir = tmpDir();
    const t = bgTask({ text: 'Command running in background with ID: bc27.' });
    const pr = writeTranscript(dir, jsonl(launchFg('c27')), { subagents: { 'agent-c27': jsonl(t.lines) } });
    const deps = { env: {}, homedir: path.join(os.tmpdir(), 'cloture-home-inexistant') };

    const r = main(['tasks', '--agent', 'agent-c27', '--session-id', 'sid', '--projects-root', pr], deps);
    expect(r.code).toBe(0);
    const lignes = r.stdout.split('\n').filter((l) => l.trim() !== '');
    expect(lignes).toHaveLength(1);
    const out = JSON.parse(lignes[0]);
    expect(Object.keys(out)).toEqual(['agent', 'transcript', 'tasks']);
    expect(out.agent).toBe('agent-c27');
    expect(String(out.transcript).replace(/\\/g, '/').toLowerCase()).toBe(
      path.join(pr, 'slug', 'sid', 'subagents', 'agent-c27.jsonl').replace(/\\/g, '/').toLowerCase()
    );
    expect(out.tasks).toEqual([{ taskId: 'bc27', toolUseId: t.id }]);
    expect(Object.keys(out.tasks[0])).toEqual(['taskId', 'toolUseId']);

    const sansAgent = main(['tasks', '--session-id', 'sid', '--projects-root', pr], deps);
    expect(sansAgent.code).toBe(2);
    expect(sansAgent.stdout || '').toBe('');
    expect(sansAgent.stderr).toMatch(/--agent/);

    const absent = main(['tasks', '--agent', 'agent-autre', '--session-id', 'sid', '--projects-root', pr], deps);
    expect(absent.code).toBe(2);
    expect(absent.stdout || '').toBe('');
    expect(absent.stderr).not.toBe('');

    // Argument invalide, drapeau inconnu, transcript de session introuvable.
    for (const argv of [
      ['tasks', '--agent', 'c27', '--session-id', 'sid', '--projects-root', pr],
      ['tasks', '--agent', 'agent-c27', '--repo', dir, '--session-id', 'sid', '--projects-root', pr],
      ['tasks', '--agent', 'agent-c27', '--session-id', 'inconnue', '--projects-root', pr],
      ['tasks', '--agent'],
    ]) {
      const e = main(argv, deps);
      expect(e.code, JSON.stringify(argv)).toBe(2);
      expect(e.stdout || '', JSON.stringify(argv)).toBe('');
    }
  });
});

// --- Sites uniques (findings 6, 7, 8) ----------------------------------------
//
// L'outil RÉUTILISE ce que le dépôt a déjà exporté et testé : le lanceur git de
// `tools/sdd/preflight.mjs` (site unique, SKILL-166), le parseur JSONL de
// `tools/review-log/baseline.mjs`. Une copie locale a déjà divergé une fois
// (la conversion `toPosixPath` manquait).

describe('Sites uniques — rien n’est recopié', () => {
  const SRC = fs.readFileSync(path.join(REPO_ROOT, 'tools', 'cloture', 'cloture.mjs'), 'utf8');

  it('g1 — un --repo en racine MSYS /c/… est passé à git -C converti, comme le fait runGit de preflight.mjs (finding 6)', () => {
    const calls = [];
    const run = (cmd, args) => {
      calls.push([cmd, ...args]);
      return { status: 128, stdout: '', stderr: 'fatal: injecté' };
    };
    const r = main(['roots', '--repo', '/c/fake/r', '--session-id', 'sid', '--projects-root', 'nulle-part'], {
      run,
      env: {},
      homedir: 'nulle-part',
    });
    expect(r.code).toBe(2);
    expect(calls[0]).toEqual(['git', '-C', 'c:/fake/r', 'rev-parse', '--show-toplevel']);
  });

  it('g2 — aucun lanceur git recopié : runGit, messageErreur et defaultRun viennent de preflight.mjs (finding 6)', () => {
    expect(SRC).not.toMatch(/\brun\(\s*'git'/);
    expect(SRC).not.toMatch(/\bspawnSync\b/);
    expect(SRC).toMatch(/import\s*\{[^}]*\brunGit\b[^}]*\}\s*from\s*'\.\.\/sdd\/preflight\.mjs'/);
    expect(SRC).toMatch(/import\s*\{[^}]*\bmessageErreur\b[^}]*\}\s*from\s*'\.\.\/sdd\/preflight\.mjs'/);
  });

  it('g3 — le parseur JSONL est parseSession de baseline.mjs, pas une copie (finding 7)', () => {
    expect(SRC).toMatch(/import\s*\{[^}]*\bparseSession\b[^}]*\}\s*from\s*'\.\.\/review-log\/baseline\.mjs'/);
    expect(SRC).not.toMatch(/ligne corrompue/i);
  });

  it('g4 — la règle de fusion des agents est écrite une seule fois (finding 8)', () => {
    expect((SRC.match(/\.running\s*\|\|/g) || []).length).toBe(1);
    expect((SRC.match(/\.path\s*\?\?/g) || []).length).toBe(1);
  });

  // SKILL-229 (finding 8 de la revue) : `agents` et `tasks` lisent le transcript
  // propre au même endroit — le dossier `subagents/` n'est écrit qu'une fois.
  it('g5 — le chemin du dossier subagents/ est écrit une seule fois, partagé par agents et tasks (SKILL-229)', () => {
    expect((SRC.match(/'subagents'/g) || []).length).toBe(1);
  });
});

// --- main roots --------------------------------------------------------------

describe('main roots — D6, D8 (dépôt temporaire)', () => {
  itGit(`d1 — dépôt de session sur une branche avec un commit hors main → ahead 1, shared false${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const session = path.join(dir, 'session');
    git(repo, 'worktree', 'add', '-q', '-b', 'claude/x', session);
    fs.writeFileSync(path.join(session, 'c.txt'), 'c\n');
    git(session, 'add', '-A');
    git(session, 'commit', '-q', '-m', 'travail');
    const pr = writeTranscript(dir, jsonl(otherTool('Bash', 'ok', { command: 'true' })));
    const r = play('roots', session, pr);
    expect(r.code).toBe(0);
    const norm = (p) => String(p).replace(/\\/g, '/').toLowerCase();
    const line = r.lines.find((l) => norm(l.path) === norm(session));
    expect(line).toMatchObject({ ahead: 1, shared: false, branch: 'claude/x' });
    for (const l of r.lines) expect(Object.keys(l)).toEqual(['path', 'shared', 'branch', 'ahead', 'status']);
  }, TIMEOUT);

  itGit(`d2 — checkout principal sale → shared true${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const session = path.join(dir, 'session');
    git(repo, 'worktree', 'add', '-q', '-b', 'claude/y', session);
    fs.writeFileSync(path.join(repo, 'voisin.txt'), 'session voisine\n');
    const pr = writeTranscript(dir, jsonl(otherTool('Bash', 'ok', { command: 'true' })));
    const r = play('roots', session, pr);
    const norm = (p) => String(p).replace(/\\/g, '/').toLowerCase();
    const line = r.lines.find((l) => norm(l.path) === norm(repo));
    expect(line).toMatchObject({ shared: true, branch: 'main' });
    expect(line.status.join('\n')).toMatch(/voisin\.txt/);
  }, TIMEOUT);

  itGit(`d3 — un targetRoot absent du disque est absent de la sortie ; un présent y figure${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const autre = mkRepo().repo;
    const inexistant = path.join(dir, 'nulle-part').replace(/\\/g, '/');
    const pr = writeTranscript(
      dir,
      jsonl(preflightBash(inexistant, null), preflightBash(autre.replace(/\\/g, '/'), null))
    );
    const r = play('roots', repo, pr);
    const norm = (p) => String(p).replace(/\\/g, '/').toLowerCase();
    const paths = r.lines.map((l) => norm(l.path));
    expect(paths).not.toContain(norm(inexistant));
    expect(paths).toContain(norm(autre));
  }, TIMEOUT);
});

// --- ignoreVerdict — SKILL-187, D4 à D6 (sans git) ---------------------------

// Deux arbres jetables : le worktree de session (`wt`) et le principal (`mainDir`).
function mkTrees() {
  const dir = tmpDir();
  const wt = path.join(dir, 'wt');
  const mainDir = path.join(dir, 'main');
  fs.mkdirSync(wt);
  fs.mkdirSync(mainDir);
  return { dir, wt, mainDir };
}

function put(root, rel, content = 'x\n') {
  const p = path.join(root, ...rel.split('/'));
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
}

const verdict = (rel, { wt, mainDir }, main = mainDir) => ignoreVerdict(rel, { repo: wt, main, fsx: fs });

describe('ignoreVerdict — D4 à D6, sans git (i1…i7)', () => {
  it('i1 — node_modules/, .next/, a/.next/x, *.tsbuildinfo, next-env.d.ts → regenerable, même absents du principal ; nextjs/, next-env.d.ts.bak, x.tsbuildinfo.old → pas regenerable', () => {
    const t = mkTrees();
    put(t.wt, 'node_modules/p/index.js');
    put(t.wt, '.next/cache/x');
    put(t.wt, 'a/.next/x');
    put(t.wt, 'tsconfig.tsbuildinfo');
    put(t.wt, 'next-env.d.ts');
    put(t.wt, 'nextjs/x');
    put(t.wt, 'next-env.d.ts.bak');
    put(t.wt, 'x.tsbuildinfo.old');
    for (const rel of ['node_modules/', '.next/', 'a/.next/x', 'tsconfig.tsbuildinfo', 'next-env.d.ts']) {
      expect(verdict(rel, t), rel).toMatchObject({ path: rel, issue: 'regenerable' });
    }
    for (const rel of ['nextjs/', 'next-env.d.ts.bak', 'x.tsbuildinfo.old']) {
      expect(verdict(rel, t).issue, rel).not.toBe('regenerable');
    }
  });

  it('i1b — régénérable passe avant le lien et avant le parcours : un .next/ jamais lu ne peut pas lever, même sans principal résolu', () => {
    const t = mkTrees();
    expect(verdict('.next/', t, null)).toMatchObject({ issue: 'regenerable' });
    expect(verdict('tsconfig.tsbuildinfo', t, null)).toMatchObject({ issue: 'regenerable' });
  });

  it('i2 — une jonction de dossier vers un dossier absent du principal → link', () => {
    const t = mkTrees();
    const cible = path.join(t.dir, 'cible');
    fs.mkdirSync(cible);
    fs.writeFileSync(path.join(cible, 'garde.txt'), 'intact\n');
    fs.symlinkSync(cible, path.join(t.wt, 'cache'), 'junction');
    expect(verdict('cache/', t)).toMatchObject({ path: 'cache/', issue: 'link' });
    expect(fs.readFileSync(path.join(cible, 'garde.txt'), 'utf8')).toBe('intact\n');
  });

  it('i3 — fichier présent dans le principal, contenu identique → identical', () => {
    const t = mkTrees();
    put(t.wt, '.claude/settings.local.json', '{"a":1}\n');
    put(t.mainDir, '.claude/settings.local.json', '{"a":1}\n');
    expect(verdict('.claude/settings.local.json', t)).toMatchObject({ issue: 'identical' });
  });

  it('i4 — même chemin, contenu différent (même taille ou non) → lost', () => {
    const t = mkTrees();
    put(t.wt, 'a.env', 'AAAA\n');
    put(t.mainDir, 'a.env', 'BBBB\n');
    put(t.wt, 'b.env', 'court\n');
    put(t.mainDir, 'b.env', 'beaucoup plus long\n');
    expect(verdict('a.env', t)).toMatchObject({ issue: 'lost' });
    expect(verdict('b.env', t)).toMatchObject({ issue: 'lost' });
  });

  it('i5 — fichier absent du principal → lost', () => {
    const t = mkTrees();
    put(t.wt, 'brouillon.md');
    expect(verdict('brouillon.md', t)).toMatchObject({ path: 'brouillon.md', issue: 'lost' });
  });

  it('i6 — dossier : absent du principal → une ligne lost « absent du checkout principal » ; présent et identique → identical ; un fichier différent → lost qui le nomme seul ; un .next/ imbriqué absent ne le rend pas lost', () => {
    const t = mkTrees();
    // absent
    put(t.wt, 'notes/a.md');
    put(t.wt, 'notes/sous/b.md');
    const absent = verdict('notes/', t);
    expect(absent).toMatchObject({ path: 'notes/', issue: 'lost' });
    expect(absent.detail).toMatch(/absent du checkout principal/);

    // présent, tout identique
    for (const root of [t.wt, t.mainDir]) {
      put(root, 'cfg/a.json', '1\n');
      put(root, 'cfg/sous/b.json', '2\n');
    }
    expect(verdict('cfg/', t)).toMatchObject({ issue: 'identical' });

    // présent, un fichier différent
    for (const root of [t.wt, t.mainDir]) {
      put(root, 'mix/ok.txt', 'pareil\n');
      put(root, 'mix/sous/ok2.txt', 'pareil\n');
    }
    put(t.wt, 'mix/sous/diff.txt', 'ici\n');
    put(t.mainDir, 'mix/sous/diff.txt', 'là\n');
    const mix = verdict('mix/', t);
    expect(mix.issue).toBe('lost');
    expect(mix.detail).toMatch(/mix\/sous\/diff\.txt/);
    expect(mix.detail).not.toMatch(/ok\.txt|ok2\.txt/);

    // sous-dossier absent du principal : perdu en entier, nommé une fois
    put(t.wt, 'mix/neuf/x.txt');
    put(t.wt, 'mix/neuf/y.txt');
    const avecNeuf = verdict('mix/', t);
    expect(avecNeuf.issue).toBe('lost');
    expect(avecNeuf.detail).toMatch(/mix\/neuf/);
    expect(avecNeuf.detail).not.toMatch(/x\.txt|y\.txt/);

    // .next/ imbriqué absent du principal : ni parcouru, ni perdu
    for (const root of [t.wt, t.mainDir]) put(root, 'app/a.txt', 'pareil\n');
    put(t.wt, 'app/.next/cache/z', 'régénérable\n');
    expect(verdict('app/', t)).toMatchObject({ issue: 'identical' });
  });

  it('i6b — dans un dossier présent, un lien n’est pas suivi (D6) et un fichier à lui seul absent du principal est perdu', () => {
    const t = mkTrees();
    for (const root of [t.wt, t.mainDir]) put(root, 'd/a.txt', 'pareil\n');
    const cible = path.join(t.dir, 'cible');
    fs.mkdirSync(cible);
    fs.writeFileSync(path.join(cible, 'z.txt'), 'hors principal\n');
    fs.symlinkSync(cible, path.join(t.wt, 'd', 'lien'), 'junction');
    expect(verdict('d/', t)).toMatchObject({ issue: 'identical' });
    put(t.wt, 'd/seul.txt');
    const v = verdict('d/', t);
    expect(v.issue).toBe('lost');
    expect(v.detail).toMatch(/d\/seul\.txt/);
  });

  it('i7 — principal non résolu (null) pour un fichier ordinaire, un dossier, ou un lstat qui lève → error, motif dans detail', () => {
    const t = mkTrees();
    put(t.wt, 'x.txt');
    put(t.wt, 'dd/y.txt');
    expect(verdict('x.txt', t, null)).toMatchObject({ issue: 'error' });
    expect(verdict('dd/', t, null)).toMatchObject({ issue: 'error' });
    expect(verdict('x.txt', t, null).detail).not.toBe('');
    // un chemin qui n'existe pas dans le worktree : le lstat lève
    const fantome = verdict('fantome.txt', t);
    expect(fantome.issue).toBe('error');
    expect(fantome.detail).not.toBe('');
    // une lecture qui lève
    put(t.mainDir, 'x.txt', 'x\n');
    const fsx = {
      ...fs,
      lstatSync: fs.lstatSync,
      readFileSync: () => {
        throw new Error('lecture injectée');
      },
    };
    const lu = ignoreVerdict('x.txt', { repo: t.wt, main: t.mainDir, fsx });
    expect(lu.issue).toBe('error');
    expect(lu.detail).toMatch(/lecture injectée/);
  });

  it('i7b — quand le dépôt est le principal lui-même, chaque fichier est identique à lui-même (D4, sans cas spécial)', () => {
    const t = mkTrees();
    put(t.wt, 'brouillon.md');
    put(t.wt, 'dd/a.txt');
    expect(ignoreVerdict('brouillon.md', { repo: t.wt, main: t.wt, fsx: fs })).toMatchObject({ issue: 'identical' });
    expect(ignoreVerdict('dd/', { repo: t.wt, main: t.wt, fsx: fs })).toMatchObject({ issue: 'identical' });
  });

  // --- SKILL-189 : suivi-copy ---

  it('s1 — .claude/suivi (avec ou sans /), plan.json, _termines/x.json → suivi-copy, que le principal ait le fichier, une version différente, ou rien ; et avec main null', () => {
    const rels = ['.claude/suivi/', '.claude/suivi', '.claude/suivi/plan.json', '.claude/suivi/_termines/x.json'];
    for (const etat of ['identique', 'different', 'absent']) {
      const t = mkTrees();
      put(t.wt, '.claude/suivi/plan.json', 'ici\n');
      put(t.wt, '.claude/suivi/_termines/x.json', 'ici\n');
      if (etat !== 'absent') {
        const c = etat === 'identique' ? 'ici\n' : 'autre contenu\n';
        put(t.mainDir, '.claude/suivi/plan.json', c);
        put(t.mainDir, '.claude/suivi/_termines/x.json', c);
      }
      for (const rel of rels) {
        expect(verdict(rel, t), `${etat} ${rel}`).toMatchObject({ path: rel, issue: 'suivi-copy' });
        expect(verdict(rel, t, null), `null ${rel}`).toMatchObject({ issue: 'suivi-copy' });
      }
    }
  });

  it('s2 — a/.claude/suivi/x.json, .claude/suivi.md, .claude/suivis/x, suivi/x.json ne matchent pas : absents du principal → lost', () => {
    const t = mkTrees();
    for (const rel of ['a/.claude/suivi/x.json', '.claude/suivi.md', '.claude/suivis/x', 'suivi/x.json']) {
      put(t.wt, rel);
      expect(verdict(rel, t), rel).toMatchObject({ issue: 'lost' });
    }
  });

  it('s3 — ordre (D3) : une entrée .claude/suivi qui est un lien rend suivi-copy, pas link', () => {
    const t = mkTrees();
    const cible = path.join(t.dir, 'cible');
    fs.mkdirSync(cible);
    fs.mkdirSync(path.join(t.wt, '.claude'));
    fs.symlinkSync(cible, path.join(t.wt, '.claude', 'suivi'), 'junction');
    expect(verdict('.claude/suivi', t)).toMatchObject({ issue: 'suivi-copy' });
  });

  it('s4 — parcours (D6) : .claude/ présent au principal, suivi/plan.json côté worktree seul + settings identique → identical ; + brouillon.md absent → lost qui nomme brouillon.md seul', () => {
    const t = mkTrees();
    for (const root of [t.wt, t.mainDir]) put(root, '.claude/settings.local.json', '{"p":1}\n');
    put(t.wt, '.claude/suivi/plan.json', 'plan\n');
    expect(verdict('.claude/', t)).toMatchObject({ issue: 'identical' });
    put(t.wt, '.claude/brouillon.md', 'idées\n');
    const v = verdict('.claude/', t);
    expect(v.issue).toBe('lost');
    expect(v.detail).toMatch(/brouillon\.md/);
    expect(v.detail).not.toMatch(/plan\.json|settings/);
  });
});

// --- main ignores — SKILL-187, D1 à D7 (dépôt temporaire) --------------------

// Un worktree de session et son principal, avec les règles d'ignorance du cas
// rapporté. Le `.gitignore` est commité dans le principal AVANT `worktree add`.
function mkSessionRepo() {
  const { dir, repo } = mkRepo();
  fs.appendFileSync(
    path.join(repo, '.gitignore'),
    '.env.local\n.claude/settings.local.json\n.next/\ntsconfig.tsbuildinfo\nnext-env.d.ts\nbrouillon.md\n'
  );
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'ignore');
  const session = path.join(dir, 'session');
  git(repo, 'worktree', 'add', '-q', '-b', 'claude/s', session);
  return { dir, repo, session };
}

function playIgnores(repo, deps = {}, extra = []) {
  const r = main(['ignores', '--repo', repo, ...extra], {
    env: {},
    homedir: path.join(os.tmpdir(), 'cloture-home-inexistant'),
    ...deps,
  });
  const out = (r.stdout || '').split('\n').filter((l) => l.trim() !== '');
  return { ...r, lines: out.map((l) => JSON.parse(l)), rawLines: out };
}

const VIE = /^ignorés lus : .+ · principal : .+$/m;

describe('main ignores — D1 à D7 (dépôt temporaire)', () => {
  itGit(`i8 — le cas rapporté : .env.local et settings.local.json identiques au principal, .next/, tsbuildinfo, next-env.d.ts → code 0, aucun lost ni error, ligne « ignorés lus »${SKIP}`, () => {
    const { repo, session } = mkSessionRepo();
    put(repo, '.env.local', 'SECRET=1\n');
    put(session, '.env.local', 'SECRET=1\n');
    put(repo, '.claude/settings.local.json', '{"p":1}\n');
    put(session, '.claude/settings.local.json', '{"p":1}\n');
    put(session, '.next/cache/x');
    put(session, 'tsconfig.tsbuildinfo');
    put(session, 'next-env.d.ts');
    const r = playIgnores(session);
    expect(r.code).toBe(0);
    expect(r.stderr).toMatch(VIE);
    expect(r.lines.length).toBeGreaterThanOrEqual(4);
    for (const l of r.lines) {
      expect(Object.keys(l)).toEqual(['path', 'issue', 'detail']);
      expect(['lost', 'error'], JSON.stringify(l)).not.toContain(l.issue);
    }
    const issues = Object.fromEntries(r.lines.map((l) => [l.path, l.issue]));
    expect(issues['.env.local']).toBe('identical');
    expect(issues['.claude/']).toBe('identical');
    expect(issues['.next/']).toBe('regenerable');
    expect(issues['tsconfig.tsbuildinfo']).toBe('regenerable');
    expect(issues['next-env.d.ts']).toBe('regenerable');
  }, TIMEOUT);

  itGit(`i9 — le même, plus brouillon.md ignoré et absent du principal → une ligne lost pour brouillon.md${SKIP}`, () => {
    const { repo, session } = mkSessionRepo();
    put(repo, '.env.local', 'SECRET=1\n');
    put(session, '.env.local', 'SECRET=1\n');
    put(session, '.next/cache/x');
    put(session, 'next-env.d.ts');
    put(session, 'brouillon.md', 'idées\n');
    const r = playIgnores(session);
    expect(r.code).toBe(0);
    const perdus = r.lines.filter((l) => l.issue === 'lost');
    expect(perdus).toHaveLength(1);
    expect(perdus[0].path).toBe('brouillon.md');
    expect(r.stderr).toMatch(VIE);
  }, TIMEOUT);

  itGit(`i9b — un chemin avec espace et accent arrive brut (-z, rien n’est cité)${SKIP}`, () => {
    const { repo, session } = mkSessionRepo();
    fs.appendFileSync(path.join(repo, '.gitignore'), 'notes privées/\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'ignore notes');
    git(session, 'merge', '-q', 'main');
    put(session, 'notes privées/idée un.md', 'x\n');
    const r = playIgnores(session);
    const l = r.lines.find((x) => x.path.startsWith('notes'));
    expect(l).toMatchObject({ path: 'notes privées/', issue: 'lost' });
  }, TIMEOUT);

  itGit(`i10 — aucun fichier ignoré : stdout vide, code 0, ligne « ignorés lus » présente${SKIP}`, () => {
    const { session } = mkSessionRepo();
    const r = playIgnores(session);
    expect(r.code).toBe(0);
    expect(r.stdout).toBe('');
    expect(r.stderr).toMatch(VIE);
  }, TIMEOUT);

  itGit(`i10b — le principal est nommé dans la ligne de vie, et git status est appelé en -z --ignored${SKIP}`, () => {
    const { repo, session } = mkSessionRepo();
    const { run, calls } = recorder();
    const r = playIgnores(session, { run });
    const norm = (p) => String(p).replace(/\\/g, '/').toLowerCase();
    expect(norm(r.stderr)).toContain(`principal : ${norm(repo)}`);
    const st = calls.find((c) => c.includes('status'));
    expect(st).toContain('-z');
    expect(st).toContain('--ignored');
  }, TIMEOUT);

  itGit(`i11 — git status en échec : code 0, motif sur stderr, aucune ligne sur stdout, PAS de ligne « ignorés lus »${SKIP}`, () => {
    const { session } = mkSessionRepo();
    const { run } = recorder((args) => args.includes('status'));
    const r = playIgnores(session, { run });
    expect(r.code).toBe(0);
    expect(r.stdout).toBe('');
    expect(r.stderr).toMatch(/échec injecté/);
    expect(r.stderr).not.toMatch(/ignorés lus/);
  }, TIMEOUT);

  itGit(`i11b — le principal non résolu (worktree list en échec) : une entrée non régénérable rend error, la ligne de vie est écrite${SKIP}`, () => {
    const { session } = mkSessionRepo();
    put(session, 'brouillon.md');
    put(session, 'next-env.d.ts');
    const { run } = recorder((args) => args.includes('worktree') && args.includes('list'));
    const r = playIgnores(session, { run });
    expect(r.code).toBe(0);
    const issues = Object.fromEntries(r.lines.map((l) => [l.path, l.issue]));
    expect(issues['brouillon.md']).toBe('error');
    expect(issues['next-env.d.ts']).toBe('regenerable');
    expect(r.stderr).toMatch(VIE);
  }, TIMEOUT);

  itGit(`s5 — le cas rapporté (SKILL-189) : .claude/suivi/ (4 fichiers dont un absent et un différent) + .env.local identique → code 0, aucun lost ni error, .claude/suivi/ en suivi-copy${SKIP}`, () => {
    const { repo, session } = mkSessionRepo();
    fs.appendFileSync(path.join(repo, '.gitignore'), '.claude/suivi/\n');
    put(repo, '.claude/keep.md', 'suivi par git\n');
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '-m', 'ignore suivi');
    git(session, 'merge', '-q', 'main');
    put(repo, '.env.local', 'SECRET=1\n');
    put(session, '.env.local', 'SECRET=1\n');
    put(repo, '.claude/suivi/a.json', 'pareil\n');
    put(session, '.claude/suivi/a.json', 'pareil\n');
    put(repo, '.claude/suivi/b.json', 'version principale\n');
    put(session, '.claude/suivi/b.json', 'version worktree\n');
    put(session, '.claude/suivi/c.json', 'absent du principal\n');
    put(session, '.claude/suivi/_termines/d.json', 'rangé\n');
    const r = playIgnores(session);
    expect(r.code).toBe(0);
    expect(r.stderr).toMatch(VIE);
    for (const l of r.lines) expect(['lost', 'error'], JSON.stringify(l)).not.toContain(l.issue);
    const issues = Object.fromEntries(r.lines.map((l) => [l.path, l.issue]));
    expect(issues['.claude/suivi/']).toBe('suivi-copy');
    expect(issues['.env.local']).toBe('identical');
  }, TIMEOUT);

  itGit(`i12 — le verbe ne lit aucun transcript : env {} et un homedir sans projects/ → code 0${SKIP}`, () => {
    const { session } = mkSessionRepo();
    const home = tmpDir();
    const r = main(['ignores', '--repo', session], { env: {}, homedir: home });
    expect(r.code).toBe(0);
    expect(r.stderr).not.toMatch(/transcript/);
  }, TIMEOUT);
});

// --- Arguments ---------------------------------------------------------------

describe('Arguments — les deux verbes (e1, e2)', () => {
  itGit(`e1 — verbe absent/inconnu, drapeau inconnu/sans valeur, positionnel superflu, --repo absent/non git, transcript introuvable → code 2${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const pr = writeTranscript(dir, jsonl(launchFg('e1')));
    const pasGit = tmpDir();
    const deps = { env: {}, homedir: dir };
    const cas = [
      [],
      ['purge', '--repo', repo],
    ];
    for (const verb of ['agents', 'roots']) {
      cas.push(
        [verb, '--repo', repo, '--session-id', 'sid', '--projects-root', pr, '--force'],
        [verb, '--repo', repo, '--session-id', 'sid', '--projects-root'],
        [verb, '--repo', '--session-id', 'sid', '--projects-root', pr],
        [verb, '--repo', repo, '--session-id', 'sid', '--projects-root', pr, 'superflu'],
        [verb, '--session-id', 'sid', '--projects-root', pr],
        [verb, '--repo', pasGit, '--session-id', 'sid', '--projects-root', pr],
        [verb, '--repo', repo, '--session-id', 'inconnue', '--projects-root', pr]
      );
    }
    // SKILL-187 (D1) : `ignores` ne lit aucun transcript — `--session-id` et
    // `--projects-root` y sont des drapeaux inconnus.
    cas.push(
      ['ignores'],
      ['ignores', '--repo'],
      ['ignores', '--session-id', 'sid'],
      ['ignores', '--repo', repo, '--session-id', 'sid'],
      ['ignores', '--repo', repo, '--projects-root', pr],
      ['ignores', '--repo', repo, 'superflu'],
      ['ignores', '--repo', repo, '--force'],
      ['ignores', '--repo', pasGit]
    );
    for (const argv of cas) {
      const r = main(argv, deps);
      expect(r.code, JSON.stringify(argv)).toBe(2);
      expect(r.stderr || '', JSON.stringify(argv)).not.toBe('');
      expect(r.stdout || '', JSON.stringify(argv)).toBe('');
    }
    // Le motif de `resolveTranscript` est rendu tel quel.
    const introuvable = main(['agents', '--repo', repo, '--session-id', 'inconnue', '--projects-root', pr], deps);
    expect(introuvable.stderr).toMatch(/transcript introuvable/);
    const sansSession = main(['agents', '--repo', repo, '--projects-root', pr], deps);
    expect(sansSession.code).toBe(2);
    expect(sansSession.stderr).toMatch(/CLAUDE_CODE_SESSION_ID/);
  }, TIMEOUT);

  itGit(`e2 — transcript sans agent isolé → code 0, stdout vide${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const pr = writeTranscript(dir, jsonl(launchFg('e2', { isolation: null }), otherTool('Read', 'x', {})));
    const r = main(['agents', '--repo', repo, '--session-id', 'sid', '--projects-root', pr], { env: {}, homedir: dir });
    expect(r.code).toBe(0);
    expect(r.stdout || '').toBe('');
  }, TIMEOUT);

  itGit(`e1bis — CLAUDE_CODE_SESSION_ID et $HOME/.claude/projects sont les valeurs par défaut${SKIP}`, () => {
    const { dir, repo } = mkRepo();
    const home = path.join(dir, 'home');
    const slug = path.join(home, '.claude', 'projects', 'slug');
    fs.mkdirSync(slug, { recursive: true });
    fs.writeFileSync(path.join(slug, 'defaut.jsonl'), jsonl(launchFg('e1bis')));
    const r = main(['agents', '--repo', repo], { env: { CLAUDE_CODE_SESSION_ID: 'defaut' }, homedir: home });
    expect(r.code).toBe(0);
    expect(r.stdout).toMatch(/agent-e1bis/);
  }, TIMEOUT);
});

// --- Prose de commands/cloture.md --------------------------------------------
//
// Chaque contrôle est une fonction `raw → bool`. Les ancres sont déclarées ICI,
// en dur : un test qui lirait ses attentes de la source se validerait contre
// elle.

const TITRES = ['## Volet 1 — Agents', '## Volet 2 — Oublis', '## Volet 3 — Frictions'];
const RESOLVEUR =
  "node -e \"console.log(require('path').join(require('os').homedir(),'.claude','tools','cloture','cloture.mjs'))\"";
const DEF_CLOTURE = `CLOTURE="$(${RESOLVEUR})"`;
const DEF_REPO = 'REPO="$(git rev-parse --show-toplevel)"';
const INTROUVABLE = 'transcript introuvable';
const A_VERIFIER = '« à vérifier »';
const AUCUNE_FRICTION = '« aucune friction »';
const OUTIL_ARCHIVAGE = 'mcp__ccd_session_mgmt__archive_session';
const CHARGEMENT_OUTIL = `select:${OUTIL_ARCHIVAGE}`;
const BLOQUENT = "Bloquent l'archivage";
// Les deux phrases RETIRÉES du skill (SKILL-186, p13), et elles seules : D4 et
// D5 restent libres de dire qu'un cas n'archive pas.
const PHRASE_PUCE_RETIREE = "Ce skill **n'archive pas la conversation**";
const PHRASE_FINALE_RETIREE = "ce skill n'archive pas la conversation lui-même";
const ANCRES_BLOQUANTES = [
  'kept-running',
  // SKILL-229 : une tâche orpheline encore ouverte après la seconde passe bloque.
  'kept-orphan',
  'kept-dirty',
  'kept-ahead',
  'not-registered',
  'error',
  'branch: kept',
  'transcript lu',
  'status',
  'ahead',
  'null',
  'code 2',
  'shared',
  'ignores --repo',
  'lost',
  'ignorés lus',
  'linked: true',
];
const INVITATION = "archive-la dans l'app";
const PAS_DE_SECOND_ESSAI = 'pas de second essai';
const ANNONCE = 'nettoie le worktree de la session';
const TAPE = 'tapé';
const RENVOI_ARCHIVAGE = '§ Archivage';
// Le contrôle des fichiers ignorés ne vise que le worktree de la session : sur
// un checkout partagé (`shared: true`), il ne se joue pas (finding 1 de revue).
const SANS_CONTROLE_PARTAGE = 'ne joue pas ce contrôle';
// Un outil absent n'est pas une liste illisible (finding 2 de revue).
const OUTIL_ABSENT_PAS_BLOCAGE = "un outil absent n'est pas ce cas";

const lireSkill = () => readNormalized(REPO_ROOT, SKILL);
const volet = (raw, i) => extractSection(raw, new RegExp('^' + echapperPourRegExp(TITRES[i]) + '\\s*$')) || '';
// `ARCHIVE` : le texte de la section `## Archivage`, extraite comme les volets.
const archive = (raw) => extractSection(raw, /^## Archivage\s*$/) || '';
const recapFinal = (raw) => extractSection(raw, /^## Récap final\s*$/) || '';
const titresH2 = (raw) => raw.split('\n').filter((l) => /^## /.test(l)).map((l) => l.trim());

// Une PUCE du fichier : une ligne `- …` et ses lignes de continuation (les puces
// de l'en-tête se suivent sans ligne vide : un découpage par paragraphe les
// fondrait en une seule). Rend { debut, fin, texte } (lignes [debut, fin[), ou
// null.
function puceContenant(raw, aiguille) {
  const lignes = raw.split('\n');
  let debut = -1;
  const fermer = (fin) => {
    if (debut < 0) return null;
    const texte = platir(lignes.slice(debut, fin).join('\n'));
    return texte.includes(aiguille) ? { debut, fin, texte } : null;
  };
  for (let i = 0; i <= lignes.length; i++) {
    const l = i < lignes.length ? lignes[i] : '';
    const nouvelle = /^- /.test(l);
    const fin = l.trim() === '' || nouvelle || i === lignes.length;
    if (fin) {
      const trouvee = fermer(i);
      if (trouvee) return trouvee;
      debut = nouvelle ? i : -1;
    }
  }
  return null;
}

// Les locutions de plusieurs mots se cherchent sur le texte APLATI (`platir`) :
// la prose est enroulée à la main, un reflow qui coupe une locution ne change
// rien au sens (finding 9). Leur mutation-témoin les retire où qu'elles soient
// coupées : chaque espace de l'ancre y accepte n'importe quel blanc.
const contient = (texte, ancre) => platir(texte).includes(ancre);
const ancreSouple = (ancre) => new RegExp(echapperPourRegExp(ancre).replace(/ /g, '\\s+'), 'g');
const retirer = (raw, ancre, par) => raw.replace(ancreSouple(ancre), par);

// Les blocs ```bash du fichier. Chaque appel du Bash tool repart d'un shell
// NEUF (« Shell state (env vars, functions) does not persist ») : une variable
// posée dans un bloc n'existe plus dans le suivant (finding 1).
const blocsBash = (raw) => [...raw.matchAll(/```bash\n([\s\S]*?)```/g)].map((m) => m[1]);

const P = {
  p1: (raw) => {
    const lignes = raw.split('\n');
    const pos = TITRES.map((t) => lignes.findIndex((l) => l.trim() === t));
    return pos.every((p) => p >= 0) && pos[0] < pos[1] && pos[1] < pos[2];
  },
  p2: (raw) =>
    raw.includes(RESOLVEUR) &&
    /node "\$CLOTURE" agents --repo "\$REPO"/.test(raw) &&
    /node "\$CLOTURE" roots --repo "\$REPO"/.test(raw) &&
    raw.includes('REPO="$(git rev-parse --show-toplevel)"') &&
    !/~[\\/]\.claude[\\/]tools[\\/]cloture/.test(raw),
  // Finding 1 : tout bloc qui UTILISE `$CLOTURE` ou `$REPO` les POSE lui-même
  // (modèle : `commands/sdd-run-ticket.md`, `commands/sdd-run-lot.md`).
  p2b: (raw) => {
    const blocs = blocsBash(raw);
    const usent = (b, v) => new RegExp(`\\$${v}\\b|\\$\\{${v}\\}`).test(b);
    const appels = blocs.filter((b) => usent(b, 'CLOTURE') || usent(b, 'REPO'));
    return (
      appels.length >= 3 &&
      appels.every((b) => (!usent(b, 'CLOTURE') || b.includes(DEF_CLOTURE)) && (!usent(b, 'REPO') || b.includes(DEF_REPO)))
    );
  },
  p3: (raw) => !/\bgit\s+(commit|push|stash)\b/.test(raw),
  p4: (raw) => {
    const s = volet(raw, 2);
    return s.includes('CLAUDE.md') && contient(s, '§ Mémoire') && !/type:\s*candidate/.test(raw);
  },
  p5: (raw) => raw.includes('CLAUDE_CODE_SESSION_ID') && contient(volet(raw, 0), INTROUVABLE),
  p6: (raw) => {
    const s = volet(raw, 1);
    return contient(s, A_VERIFIER) && /partagé/.test(s);
  },
  p7: (raw) => contient(volet(raw, 2), AUCUNE_FRICTION),
  // SKILL-186 (D1, D5) : le skill archive par l'outil de l'app, sur la session
  // COURANTE (`"self"`), et le charge par ToolSearch.
  p8: (raw) => {
    const s = archive(raw);
    return contient(s, OUTIL_ARCHIVAGE) && contient(s, '"self"') && contient(s, CHARGEMENT_OUTIL);
  },
  // Finding 3 : sur un code 2 (transcript introuvable), le repli du volet
  // oublis couvre AUSSI le checkout principal — D6 le liste sans transcript.
  p9: (raw) => {
    const s = volet(raw, 1);
    const repli = blocsBash(s).find((b) => !b.includes('roots'));
    return Boolean(repli) && /worktree list --porcelain/.test(repli) && contient(s, 'checkout principal');
  },
  // SKILL-186 (D2) : le prédicat « récap propre » est fermé — chaque ligne
  // bloquante est nommée en toutes lettres, y compris les deux trous (sortie
  // vide, `null`).
  p10: (raw) => {
    const s = archive(raw);
    return contient(s, BLOQUENT) && ANCRES_BLOQUANTES.every((a) => contient(s, a));
  },
  // `## Archivage` est la DERNIÈRE section `##` du fichier, et suit le récap.
  p11: (raw) => {
    const h = titresH2(raw);
    return h[h.length - 1] === '## Archivage' && h.indexOf('## Archivage') > h.indexOf('## Récap final');
  },
  // D4, D5 : l'invitation à archiver à la main, et l'interdit du second essai.
  p12: (raw) => {
    const s = archive(raw);
    return contient(s, INVITATION) && contient(s, PAS_DE_SECOND_ESSAI);
  },
  // Les deux phrases retirées ne sont plus là (et elles seules).
  p13: (raw) => !contient(raw, PHRASE_PUCE_RETIREE) && !contient(raw, PHRASE_FINALE_RETIREE),
  // D3 (annonce) et D1 (la commande est tapée par l'utilisateur).
  p14: (raw) => {
    const s = archive(raw);
    return contient(s, ANNONCE) && contient(s, TAPE);
  },
  // Le § Récap final renvoie au § Archivage ; la puce du geste destructeur
  // nomme l'archivage.
  p15: (raw) => {
    const puce = puceContenant(raw, 'geste destructeur');
    return contient(recapFinal(raw), RENVOI_ARCHIVAGE) && Boolean(puce) && puce.texte.includes('archiv');
  },
  // Finding 1 de revue : le contrôle des fichiers ignorés ne vise que le worktree
  // de la session ; un checkout partagé en est exempté.
  p16: (raw) => contient(archive(raw), SANS_CONTROLE_PARTAGE),
  // Finding 2 de revue : le ToolSearch précède le prédicat (donc « Bloquent
  // l'archivage »), et un outil absent n'est pas une liste illisible.
  p17: (raw) => {
    const s = platir(archive(raw));
    const charge = s.indexOf(CHARGEMENT_OUTIL);
    return charge >= 0 && charge < s.indexOf(BLOQUENT) && s.includes(OUTIL_ABSENT_PAS_BLOCAGE);
  },
};

// Mutation de p15 sur la puce seule : « archiv » n'y figure plus, ailleurs si.
function mutePuceDestructrice(raw) {
  const puce = puceContenant(raw, 'geste destructeur');
  if (!puce) return raw;
  const lignes = raw.split('\n');
  const mute = lignes.slice(puce.debut, puce.fin).join('\n').replace(/archiv/gi, 'rangement');
  return [...lignes.slice(0, puce.debut), mute, ...lignes.slice(puce.fin)].join('\n');
}

// Mutation de p11 : la section `## Archivage` passe AVANT `## Récap final`.
function deplaceArchivageAvantRecap(raw) {
  const lignes = raw.split('\n');
  const a = lignes.findIndex((l) => l.trim() === '## Archivage');
  const r = lignes.findIndex((l) => l.trim() === '## Récap final');
  if (a < 0 || r < 0) return raw;
  const section = lignes.slice(a);
  const reste = lignes.slice(0, a);
  return [...reste.slice(0, r), ...section, '', ...reste.slice(r)].join('\n');
}

const MUTATIONS = {
  p1: (raw) => raw.replace(TITRES[0], '@@A@@').replace(TITRES[1], TITRES[0]).replace('@@A@@', TITRES[1]),
  p2: (raw) => raw.split(RESOLVEUR).join('echo ~/.claude/tools/cloture/cloture.mjs'),
  // La forme de la première passe : définitions dans un bloc à part, appels sans.
  p2b: (raw) =>
    raw.split(DEF_CLOTURE + '\n').join('').split(DEF_REPO + '\n').join('') +
    '\n```bash\n' + DEF_CLOTURE + '\n' + DEF_REPO + '\n```\n',
  p3: (raw) => raw + '\n```bash\ngit commit -m "clôture"\n```\n',
  p4: (raw) => raw + '\n---\nname: x\nmetadata:\n  type: candidate\n---\n',
  p5: (raw) => retirer(raw, INTROUVABLE, 'motif'),
  p6: (raw) => retirer(raw, A_VERIFIER, 'à part'),
  p7: (raw) => retirer(raw, AUCUNE_FRICTION, 'rien'),
  p8: (raw) => raw.split('"self"').join('"<id>"'),
  p9: (raw) => raw.split('worktree list --porcelain').join('status --porcelain'),
  // Une LISTE de mutations quand le contrôle porte plusieurs ancres : chacune
  // doit, seule, rendre le contrôle rouge.
  p10: ['kept-ahead', 'branch: kept', 'null', 'ignores --repo', 'lost', 'ignorés lus'].map(
    (a) => (raw) => retirer(raw, a, '')
  ),
  p11: deplaceArchivageAvantRecap,
  p12: [INVITATION, PAS_DE_SECOND_ESSAI].map((a) => (raw) => retirer(raw, a, 'xxx')),
  // On RÉ-INTRODUIT une phrase retirée, coupée par un retour à la ligne : la
  // recherche sur texte aplati la voit (équivalent du REFLOW d'un contrôle
  // d'absence, où il n'y a rien à ré-enrouler dans le fichier réel).
  p13: [PHRASE_PUCE_RETIREE, PHRASE_FINALE_RETIREE].map(
    (phrase) => (raw) => raw + '\n' + phrase.replace(' pas ', '\npas ') + '\n'
  ),
  p14: [ANNONCE, TAPE].map((a) => (raw) => retirer(raw, a, 'xxx')),
  p15: [
    (raw) => retirer(raw, RENVOI_ARCHIVAGE, 'la suite'),
    mutePuceDestructrice,
  ],
  p16: (raw) => retirer(raw, SANS_CONTROLE_PARTAGE, 'xxx'),
  p17: [
    // Le chargement passe APRÈS le prédicat : retiré de sa place, ré-introduit en fin de fichier.
    (raw) => raw.split(CHARGEMENT_OUTIL).join('xxx') + '\n' + CHARGEMENT_OUTIL + '\n',
    (raw) => retirer(raw, OUTIL_ABSENT_PAS_BLOCAGE, 'xxx'),
  ],
};

// Ré-enroulement (finding 9) : couper chaque locution à sa première espace ne
// change rien au sens — le contrôle doit rester VERT. Une liste de [contrôle,
// ancre] : toute ancre de plusieurs mots y figure (SKILL-186). Les contrôles
// d'absence (p13) n'en ont pas — rien à ré-enrouler dans le fichier réel, leur
// mutation porte déjà la phrase coupée ; p15 « geste destructeur » se cherche
// sur la puce aplatie.
const REFLOW = [
  ['p5', INTROUVABLE],
  ['p6', A_VERIFIER],
  ['p7', AUCUNE_FRICTION],
  ['p10', BLOQUENT],
  ['p10', 'branch: kept'],
  ['p10', 'transcript lu'],
  ['p10', 'code 2'],
  ['p10', 'linked: true'],
  ['p10', 'ignorés lus'],
  ['p12', INVITATION],
  ['p12', PAS_DE_SECOND_ESSAI],
  ['p14', ANNONCE],
  ['p15', RENVOI_ARCHIVAGE],
  ['p15', 'geste destructeur'],
  ['p16', SANS_CONTROLE_PARTAGE],
  ['p17', OUTIL_ABSENT_PAS_BLOCAGE],
];

const LIBELLES = {
  p1: 'les trois volets apparaissent dans l’ordre agents, oublis, frictions',
  p2: 'l’outil est appelé par un chemin résolu avec homedir(), avec --repo',
  p2b: 'chaque bloc qui appelle l’outil ou lit $REPO pose ses variables lui-même (un appel = un shell neuf)',
  p3: 'aucune commande git commit, git push ni git stash',
  p4: 'le volet frictions renvoie au CLAUDE.md global, § Mémoire, sans gabarit type: candidate',
  p5: 'le skill nomme CLAUDE_CODE_SESSION_ID et dit quoi faire quand le transcript est introuvable',
  p6: 'le volet oublis présente un checkout partagé « à vérifier »',
  p7: 'le volet frictions prévoit « aucune friction »',
  p8: 'la section Archivage appelle l’outil de l’app sur "self", chargé par ToolSearch',
  p9: 'le repli du volet oublis sur un code 2 couvre aussi le checkout principal',
  p10: 'la section Archivage ferme le prédicat « récap propre » : chaque ligne bloquante est nommée',
  p11: '« ## Archivage » est la dernière section ## du fichier et suit « ## Récap final »',
  p12: 'la section Archivage invite à archiver dans l’app et interdit le second essai',
  p13: 'les deux phrases « le skill n’archive pas » (puce d’en-tête, dernière phrase) sont retirées',
  p14: 'la section Archivage annonce le nettoyage du worktree et vaut pour une commande tapée',
  p15: 'le § Récap final renvoie au § Archivage et la puce du geste destructeur nomme l’archivage',
  p16: 'le contrôle des fichiers ignorés ne se joue pas sur un checkout partagé',
  p17: 'le ToolSearch précède le prédicat « récap propre », et un outil absent n’est pas une liste illisible',
};

describe('Prose de commands/cloture.md (p1…p17), chacun rejoué contre sa mutation-témoin', () => {
  it('commands/cloture.md existe et s’ouvre sur la forme des autres commandes', () => {
    const raw = lireSkill();
    expect(raw.split('\n')[0]).toBe("# /cloture — Clôturer une conversation puis l'archiver");
  });

  for (const k of Object.keys(P)) {
    it(`${k} — ${LIBELLES[k]} (vert sur le fichier, rouge sur la mutation-témoin)`, () => {
      const raw = lireSkill();
      expect(P[k](raw), `${k} : le fichier réel ne satisfait pas le contrôle`).toBe(true);
      const mutations = [].concat(MUTATIONS[k]);
      mutations.forEach((muter, i) => {
        const mute = muter(raw);
        expect(mute, `${k} : la mutation-témoin n°${i + 1} n'a rien changé`).not.toBe(raw);
        expect(P[k](mute), `${k} : la mutation-témoin n°${i + 1} ne fait pas échouer le contrôle`).toBe(false);
      });
    });
  }

  for (const [k, ancre] of REFLOW) {
    it(`${k} — reste vert quand « ${ancre} » est coupé par un ré-enroulement (finding 9)`, () => {
      const raw = lireSkill();
      const coupe = ancre.replace(' ', '\n');
      const reflow = raw.replace(ancreSouple(ancre), coupe);
      expect(reflow, `${k} : le ré-enroulement n'a rien changé`).not.toBe(raw);
      expect(P[k](reflow), `${k} : le contrôle rougit sur un simple ré-enroulement`).toBe(true);
    });
  }
});

// --- SKILL-197 : prose -------------------------------------------------------

describe('SKILL-197 et SKILL-229 — prose (p1…p6)', () => {
  // SKILL-229 (§ Portée 4) : le verrou avec tâche ouverte sort désormais
  // `kept-orphan` ; `kept-running` ne garde plus que l'agent sans fin constatée
  // et le lancement verrouillé dont le transcript propre est introuvable.
  const LIGNE_KEPT_RUNNING =
    '| `kept-running` | Agent en cours : arrière-plan sans fin constatée, ou transcript propre introuvable : gardé |';

  it('p1 — la ligne kept-running du tableau du Volet 1 de commands/cloture.md est exactement celle du § Portée (SKILL-197, révisé par SKILL-229)', () => {
    const v1 = volet(lireSkill(), 0);
    const lignes = v1.split('\n').filter((l) => l.startsWith('| `kept-running` |'));
    expect(lignes).toEqual([LIGNE_KEPT_RUNNING]);
  });

  it('p2 — tools/cloture/cloture.mjs ne contient plus « verrou du harnais : agent vivant »', () => {
    const src = fs.readFileSync(path.join(REPO_ROOT, 'tools', 'cloture', 'cloture.mjs'), 'utf8');
    expect(src).not.toContain('verrou du harnais : agent vivant');
  });

  // SKILL-229 — chaque contrôle est rejoué contre ses mutations-témoins, comme
  // p1…p17 du skill. Les tranches sont celles de `volet()` / `archive()`
  // (`extractSection`, qui RETIRE la ligne de titre) : aucune locution n'est
  // assertée sur une tranche qui porterait son titre.
  const LIGNE_ORPHELINE = '| `kept-orphan` |';
  const REJEU_VOLET_1 = 'rejouer le bloc du volet 1 une fois';
  const CHARGEMENT_TASKSTOP =
    'select:mcp__ccd_session_mgmt__archive_session,mcp__ccd_session_mgmt__list_sessions,mcp__ccd_session_mgmt__get_session,TaskStop';
  const PUCE_VOLET_1 = "volet 1 : une ligne d'`issue`";
  // Finding 4 de la revue : la seconde passe n'est pas idempotente (un agent
  // retiré à la première ressort `absent`) — elle ne fait foi que pour les
  // agents sortis `kept-orphan` à la première.
  const PREMIERE_FAIT_FOI = 'la première passe fait foi';
  const SECONDE_POUR_ORPHELINE = 'sorti `kept-orphan` à la première';
  const chargements = (raw) => [...platir(raw).matchAll(/select:[^\s`]+/g)].map((m) => m[0]);

  const Q = {
    p3: (raw) => {
      const v1 = volet(raw, 0);
      const ligne = v1.split('\n').filter((l) => l.startsWith(LIGNE_ORPHELINE));
      return ligne.length === 1 && contient(v1, 'TaskStop') && contient(v1, REJEU_VOLET_1);
    },
    p4: (raw) => {
      const tous = chargements(raw);
      const plat = platir(raw);
      const premier = plat.indexOf(CHARGEMENT_TASKSTOP);
      const volet1 = plat.indexOf(TITRES[0]);
      return tous.length > 0 && tous.every((c) => c === CHARGEMENT_TASKSTOP) && premier >= 0 && premier < volet1;
    },
    // Dans l'ÉNUMÉRATION des issues bloquantes (jusqu'au premier « — » ou
    // « ; »), pas seulement ailleurs dans la puce.
    p5: (raw) => {
      const puce = puceContenant(archive(raw), PUCE_VOLET_1);
      if (!puce) return false;
      const debut = puce.texte.indexOf(PUCE_VOLET_1);
      const enumeration = puce.texte.slice(debut).split(/[—;]/)[0];
      return enumeration.includes('`kept-orphan`');
    },
    p6: (raw) => {
      const v1 = volet(raw, 0);
      const s = archive(raw);
      return (
        contient(v1, PREMIERE_FAIT_FOI) &&
        contient(v1, SECONDE_POUR_ORPHELINE) &&
        contient(s, PREMIERE_FAIT_FOI) &&
        contient(s, SECONDE_POUR_ORPHELINE)
      );
    },
  };
  const MUTATIONS_Q = {
    p3: [
      (raw) => raw.split('\n').filter((l) => !l.startsWith(LIGNE_ORPHELINE)).join('\n'),
      (raw) => {
        const v1 = volet(raw, 0);
        return raw.replace(v1, v1.split('TaskStop').join('l’outil'));
      },
      (raw) => retirer(raw, REJEU_VOLET_1, 'xxx'),
    ],
    p4: [
      (raw) => raw.split(',TaskStop').join(''),
      // Le chargement ne précède plus le volet 1 : il ne reste que sa mention au § Archivage.
      (raw) => {
        const i = raw.indexOf(TITRES[0]);
        return raw.slice(0, i).split(CHARGEMENT_TASKSTOP).join('xxx') + raw.slice(i);
      },
    ],
    p5: [(raw) => raw.replace('`kept-running`, `kept-orphan`,', '`kept-running`,')],
    p6: [
      (raw) => retirer(raw, PREMIERE_FAIT_FOI, 'xxx'),
      (raw) => retirer(raw, SECONDE_POUR_ORPHELINE, 'xxx'),
      // Retiré du seul § Archivage : le volet 1 le dit encore, ça ne suffit pas.
      (raw) => {
        const s = archive(raw);
        return raw.replace(s, s.replace(ancreSouple(PREMIERE_FAIT_FOI), 'xxx'));
      },
    ],
  };
  const LIBELLES_Q = {
    p3: 'le tableau du Volet 1 porte une ligne kept-orphan, et la conduite nomme TaskStop et le rejeu unique du volet 1',
    p4: 'le ToolSearch unique contient TaskStop et se joue avant le volet 1',
    p5: 'le § Archivage range kept-orphan dans la liste bloquante du volet 1',
    p6: 'la seconde passe ne fait foi que pour les agents sortis kept-orphan à la première, au volet 1 comme au § Archivage (finding 4)',
  };

  for (const k of Object.keys(Q)) {
    it(`${k} — ${LIBELLES_Q[k]} (vert sur le fichier, rouge sur la mutation-témoin)`, () => {
      const raw = lireSkill();
      expect(Q[k](raw), `${k} : le fichier réel ne satisfait pas le contrôle`).toBe(true);
      MUTATIONS_Q[k].forEach((muter, i) => {
        const mute = muter(raw);
        expect(mute, `${k} : la mutation-témoin n°${i + 1} n'a rien changé`).not.toBe(raw);
        expect(Q[k](mute), `${k} : la mutation-témoin n°${i + 1} ne fait pas échouer le contrôle`).toBe(false);
      });
    });
  }
});

// --- SKILL-274 : sessions annexes — ne bloquer que sur ce que l'archivage emporte

describe('SKILL-274 — puce « sessions annexes » (A1…A6), chacun rejoué contre sa mutation-témoin', () => {
  const OUTIL_GET = 'mcp__ccd_session_mgmt__get_session';
  const PUCE_ANNEXES = '**sessions annexes**';
  const DE_PROCHE = 'de proche en proche';
  const PARTAGE = 'partage le worktree';
  const NE_BLOQUE_PAS = 'ne bloque pas';
  const FAMILLE_INFO = "famille liée, non emportée par l'archivage";
  const ECHEC = 'un appel `get_session` ou `list_sessions` en échec';
  const LIMITE = '`limit` d\'au moins 200';
  const selects = (raw) => [...platir(raw).matchAll(/select:[^\s`]+/g)].map((m) => m[0]);
  const annexes = (raw) => (puceContenant(archive(raw), PUCE_ANNEXES) || { texte: '' }).texte;

  const A = {
    a1: (raw) => {
      const tous = selects(raw);
      return tous.length > 0 && tous.every((c) => c.split(OUTIL_GET).length === 2);
    },
    a2: (raw) => {
      const t = annexes(raw);
      return t.includes('startedBy') && t.includes('sessionId') && contient(t, DE_PROCHE);
    },
    a3: (raw) => {
      // Le partage doit être rangé dans la sous-puce qui bloque : on ne lit que ce
      // qui précède la sous-puce « ne bloque pas ».
      const t = annexes(raw);
      const [bloquant] = platir(t).split(NE_BLOQUE_PAS);
      return t.includes('worktreePath') && bloquant.includes(PARTAGE);
    },
    a4: (raw) => {
      const t = annexes(raw);
      return contient(t, NE_BLOQUE_PAS) && contient(t, FAMILLE_INFO);
    },
    a5: (raw) => contient(annexes(raw), ECHEC),
    a6: (raw) => contient(annexes(raw), LIMITE),
  };
  const MUT_A = {
    a1: (raw) => raw.split(',' + OUTIL_GET).join(''),
    a2: (raw) => retirer(raw, DE_PROCHE, 'xxx'),
    // Déplacé de la sous-puce qui bloque vers celle qui ne bloque pas : le texte
    // reste dans la puce, seule sa sous-puce change.
    a3: (raw) =>
      retirer(raw, PARTAGE, 'xxx').replace(
        ancreSouple('**ne bloque pas** toute autre ligne'),
        `**ne bloque pas** toute autre ligne qui ${PARTAGE}`,
      ),
    a4: (raw) => retirer(raw, NE_BLOQUE_PAS, 'bloque'),
    a5: (raw) => retirer(raw, ECHEC, 'un appel `list_sessions` en échec'),
    a6: (raw) => retirer(raw, LIMITE, 'xxx'),
  };
  const LIB_A = {
    a1: 'chaque select: du skill charge get_session, une seule fois',
    a2: 'la puce nomme startedBy, sessionId et la descendance « de proche en proche »',
    a3: 'la puce nomme worktreePath et le partage du worktree comme second cas bloquant',
    a4: 'la puce dit que la famille ne bloque pas et porte la ligne informative',
    a5: 'la puce garde qu’un get_session ou list_sessions en échec bloque',
    a6: 'la puce passe une limit à list_sessions',
  };
  const REFLOW_A = [
    ['a2', DE_PROCHE],
    ['a3', PARTAGE],
    ['a4', NE_BLOQUE_PAS],
    ['a4', FAMILLE_INFO],
    ['a5', ECHEC],
    ['a6', LIMITE],
  ];

  for (const k of Object.keys(A)) {
    it(`${k} — ${LIB_A[k]} (vert sur le fichier, rouge sur la mutation-témoin)`, () => {
      const raw = lireSkill();
      expect(A[k](raw), `${k} : le fichier réel ne satisfait pas le contrôle`).toBe(true);
      const mute = MUT_A[k](raw);
      expect(mute, `${k} : la mutation-témoin n'a rien changé`).not.toBe(raw);
      expect(A[k](mute), `${k} : la mutation-témoin ne fait pas échouer le contrôle`).toBe(false);
    });
  }

  for (const [k, ancre] of REFLOW_A) {
    it(`${k} — reste vert quand « ${ancre} » est coupé par un ré-enroulement`, () => {
      const raw = lireSkill();
      const reflow = raw.replace(ancreSouple(ancre), ancre.replace(' ', '\n'));
      expect(reflow, `${k} : le ré-enroulement n'a rien changé`).not.toBe(raw);
      expect(A[k](reflow), `${k} : le contrôle rougit sur un simple ré-enroulement`).toBe(true);
    });
  }
});

// --- SKILL-275 : le partage de worktree ne bloque que si la session a le sien

describe('SKILL-275 — puce « sessions annexes » (B1…B3), chacun rejoué contre sa mutation-témoin', () => {
  const PUCE_ANNEXES = '**sessions annexes**';
  const REPLI = 'cwd` à défaut';
  const REPLI_PAREN = '(ou `cwd`)';
  const CONDITION = 'si la session courante a un `worktreePath`';
  const SANS_WT = 'sans `worktreePath`, seules les descendantes bloquent';
  const NE_BLOQUE_PAS = 'ne bloque pas';
  const ANCRE_B1 = '`worktreePath` courant';
  const annexes = (raw) => (puceContenant(archive(raw), PUCE_ANNEXES) || { texte: '' }).texte;

  const B = {
    b1: (raw) => {
      const t = annexes(raw);
      return t.length > 0 && !contient(t, REPLI) && !contient(t, REPLI_PAREN);
    },
    b2: (raw) => {
      // La condition doit être dans la sous-puce qui bloque, avant « ne bloque pas ».
      const [bloquant] = platir(annexes(raw)).split(NE_BLOQUE_PAS);
      return bloquant.includes(CONDITION);
    },
    b3: (raw) => contient(annexes(raw), SANS_WT),
  };
  const MUT_B = {
    b1: (raw) => retirer(raw, ANCRE_B1, '`worktreePath` (ou `cwd` à défaut) courant'),
    b2: (raw) => retirer(raw, CONDITION, 'xxx'),
    b3: (raw) => retirer(raw, SANS_WT, 'xxx'),
  };
  const LIB_B = {
    b1: 'la puce ne replie plus sur le cwd',
    b2: 'le partage ne bloque que si la session courante a un worktreePath',
    b3: 'sans worktreePath, seules les descendantes bloquent',
  };
  const REFLOW_B = [
    ['b1', ANCRE_B1],
    ['b2', CONDITION],
    ['b3', SANS_WT],
  ];

  for (const k of Object.keys(B)) {
    it(`${k} — ${LIB_B[k]} (vert sur le fichier, rouge sur la mutation-témoin)`, () => {
      const raw = lireSkill();
      expect(B[k](raw), `${k} : le fichier réel ne satisfait pas le contrôle`).toBe(true);
      const mute = MUT_B[k](raw);
      expect(mute, `${k} : la mutation-témoin n'a rien changé`).not.toBe(raw);
      expect(B[k](mute), `${k} : la mutation-témoin ne fait pas échouer le contrôle`).toBe(false);
    });
  }

  for (const [k, ancre] of REFLOW_B) {
    it(`${k} — reste vert quand « ${ancre} » est coupé par un ré-enroulement`, () => {
      const raw = lireSkill();
      const reflow = raw.replace(ancreSouple(ancre), ancre.replace(' ', '\n'));
      expect(reflow, `${k} : le ré-enroulement n'a rien changé`).not.toBe(raw);
      expect(B[k](reflow), `${k} : le contrôle rougit sur un simple ré-enroulement`).toBe(true);
    });
  }
});
