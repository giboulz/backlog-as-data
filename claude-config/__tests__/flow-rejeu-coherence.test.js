// SKILL-279 — le rejeu ciblé des fichiers rouges hors du diff
// (`tools/flow/rejeu.mjs`, specs/skill-279.md, § Portée 1 et § Tests).
//
// Nommé d'après son SUJET : les fonctions pures qui relèvent les fichiers
// rouges d'un log de vitest, décident d'un rejeu et composent la ligne du
// journal. Le mécanisme lui-même (rejeu, copie des logs, journal) est joué par
// `flow-steps-coherence` ; son câblage dans `send.mjs` et `deploy.mjs`, par
// leurs propres tests et par la garde de source en fin de fichier.
//
// ⚠️ Les logs ci-dessous ne sont PAS inventés (§ Vérification, constat d'abord).
// Constatés le 2026-12-05 sous Git Bash, dans un worktree jetable de
// whereismycard (vitest 5.0.5, deux projets `node` et `dom`, rapporteur par
// défaut, sortie redirigée dans un fichier — sans TTY, donc sans couleur) :
// `npm run test -- <3 fichiers> > log 2>&1`, deux tests rendus rouges dans un
// `.test.ts`, un dans un `.test.tsx` ; puis un second passage avec un import
// introuvable (échec de suite) et une erreur non gérée. Raccourcis aux lignes
// utiles, caractères conservés (`❯`, `×`, `⎯`).
//
// ⚠️ Convention D3 : chaque assertion porte en commentaire la MUTATION qui doit
// la faire rougir.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import {
  fichiersRouges,
  erreursHorsTest,
  nombreEchecsAnnonce,
  decider,
  ligneJournal,
  lireLigneWorkers,
  blocEchecsPlaywright,
  CHEMIN_SUR_RE,
  REJEU_MAX,
} from '../tools/flow/rejeu.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Premier passage : 2 fichiers rouges, de deux projets, l'un sur deux lignes FAIL.
const LOG_ROUGE = [
  '',
  '> whereismycard@0.0.0 test',
  '> vitest run __tests__/admin/excluded-users.test.ts __tests__/components/cast-rate-info-tooltip.test.tsx __tests__/admin/track-event-helper.test.ts',
  '',
  '',
  ' RUN  v5.0.5 D:/whereismycard/.claude/worktrees/s279-log',
  '',
  ' ❯ |node| __tests__/admin/excluded-users.test.ts (4 tests | 2 failed) 10ms',
  '   ❯ getExcludedUserIds (ADMIN-06) (4)',
  '     × retourne une liste vide si la variable est absente 7ms',
  "     × parse une liste CSV d'IDs 1ms",
  ' ❯ |dom| __tests__/components/cast-rate-info-tooltip.test.tsx (1 test | 1 failed) 28ms',
  '   ❯ CastRateInfoTooltip (1)',
  '     × ouvert, Échap → popover fermé et event.defaultPrevented 27ms',
  '',
  '⎯⎯⎯⎯⎯⎯⎯ Failed Tests 3 ⎯⎯⎯⎯⎯⎯⎯',
  '',
  ' FAIL  |node| __tests__/admin/excluded-users.test.ts > getExcludedUserIds (ADMIN-06) > retourne une liste vide si la variable est absente',
  "AssertionError: expected [] to deeply equal [ 'ROUGE-1' ]",
  '',
  ' ❯ __tests__/admin/excluded-users.test.ts:11:34',
  '',
  '⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/3]⎯',
  '',
  " FAIL  |node| __tests__/admin/excluded-users.test.ts > getExcludedUserIds (ADMIN-06) > parse une liste CSV d'IDs",
  "AssertionError: expected [ 'user_abc', 'user_def', 'user_ghi' ] to deeply equal [ 'ROUGE-2' ]",
  '',
  ' ❯ __tests__/admin/excluded-users.test.ts:16:34',
  '',
  '⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/3]⎯',
  '',
  ' FAIL  |dom| __tests__/components/cast-rate-info-tooltip.test.tsx > CastRateInfoTooltip > ouvert, Échap → popover fermé et event.defaultPrevented',
  "AssertionError: expected true to be 'ROUGE-3' // Object.is equality",
  '',
  ' ❯ __tests__/components/cast-rate-info-tooltip.test.tsx:22:36',
  '',
  '⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/3]⎯',
  '',
  '',
  ' Test Files  2 failed | 1 passed (3)',
  '      Tests  3 failed | 5 passed (8)',
  '   Start at  16:52:32',
  '   Duration  609ms (environment 43%, transform 28%, import 16%, tests 6%, setup 6%, worker 2%)',
  '',
].join('\n');

// Second passage : échec de suite (import introuvable) et erreur non gérée.
const LOG_HORS_TEST = [
  ' ❯ |node| __tests__/admin/track-event-helper.test.ts (0 test)',
  ' ❯ |node| __tests__/admin/excluded-users.test.ts (5 tests | 2 failed) 36ms',
  '',
  '⎯⎯⎯⎯⎯⎯ Failed Suites 1 ⎯⎯⎯⎯⎯⎯⎯',
  '',
  ' FAIL  |node| __tests__/admin/track-event-helper.test.ts [ __tests__/admin/track-event-helper.test.ts ]',
  "Error: Cannot find package '@/lib/module-qui-n-existe-pas-s279' imported from D:/whereismycard/.claude/worktrees/s279-log/__tests__/admin/track-event-helper.test.ts",
  ' ❯ __tests__/admin/track-event-helper.test.ts:2:1',
  '',
  '⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯',
  '',
  ' FAIL  |node| __tests__/admin/excluded-users.test.ts > getExcludedUserIds (ADMIN-06) > retourne une liste vide si la variable est absente',
  '',
  '⎯⎯⎯⎯⎯⎯ Unhandled Errors ⎯⎯⎯⎯⎯⎯',
  '',
  'Vitest caught 1 unhandled error during the test run.',
  'This might cause false positive tests. Resolve unhandled errors to make sure your tests are not affected.',
  '',
  '⎯⎯⎯⎯⎯ Uncaught Exception ⎯⎯⎯⎯⎯',
  'Error: ERREUR-NON-GEREE-S279',
  ' ❯ Timeout._onTimeout __tests__/admin/excluded-users.test.ts:21:13',
  '',
  '',
  ' Test Files  2 failed (2)',
  '      Tests  2 failed | 3 passed (5)',
  '     Errors  1 error',
  '',
].join('\n');

// Playwright : lignes réelles de rapports E2E de whereismycard, citées dans ses
// specs (infra-65.md, infra-115.md) — aucun marqueur `FAIL` de vitest.
const LOG_PLAYWRIGHT = [
  'Running 220 tests using 4 workers',
  '  x  12 [chromium] › e2e\\public\\public-discover-routes.spec.ts:38:9 › PRECON-04 … /precons/brawl',
  '  ok 17 [chromium] › … /precons/brawl (retry #1)',
  '  ok 218 [chromium] › e2e\\public\\set-first-screen.spec.ts:113:9 › SETS-UX-50 — fr, 844 × 390 › au moins la moitié … (retry #1) (4.9s)',
  '',
  '  1 failed',
  '  219 passed (6.2m)',
  '',
].join('\n');

const LIGNE_WORKERS = "[vitest] workers : 2 (base 4, pris par d'autres suites 2, occupation CPU 71 %)";

describe('SKILL-279 — fichiersRouges (D2)', () => {
  // ⚠️ Mutation : ne relever que le premier projet, ou garder le préfixe
  // `|node|` → rouge.
  it('log réel : deux fichiers rouges de projets différents → les deux chemins', () => {
    expect(fichiersRouges(LOG_ROUGE)).toEqual([
      '__tests__/admin/excluded-users.test.ts',
      '__tests__/components/cast-rate-info-tooltip.test.tsx',
    ]);
  });

  // ⚠️ Mutation : retirer le dédoublonnage → rouge (excluded-users sur deux lignes FAIL).
  it('même fichier sur deux lignes FAIL → une fois', () => {
    const r = fichiersRouges(LOG_ROUGE);
    expect(r.filter((f) => f === '__tests__/admin/excluded-users.test.ts')).toHaveLength(1);
  });

  // ⚠️ Mutation : ne pas normaliser les `\` → rouge.
  it('chemins `\\` → `/`', () => {
    const log = LOG_ROUGE.replace(/__tests__\/admin\/excluded-users/g, '__tests__\\admin\\excluded-users');
    expect(fichiersRouges(log)).toContain('__tests__/admin/excluded-users.test.ts');
    expect(fichiersRouges(log).some((f) => f.includes('\\'))).toBe(false);
  });

  // L'échec de suite porte le chemin deux fois sur sa ligne : le premier jeton.
  it('ligne FAIL d’un échec de suite (`[ chemin ]`) → le chemin, une fois', () => {
    expect(fichiersRouges(LOG_HORS_TEST)).toEqual([
      '__tests__/admin/track-event-helper.test.ts',
      '__tests__/admin/excluded-users.test.ts',
    ]);
  });

  // ⚠️ Mutation : relever les lignes `❯ … (n failed)` ou `×` → rouge (le log
  // n'aurait plus de FAIL mais des fichiers relevés).
  it('log sans FAIL → []', () => {
    const sansFail = LOG_ROUGE.split('\n')
      .filter((l) => !/^\s*FAIL\s/.test(l))
      .join('\n');
    expect(fichiersRouges(sansFail)).toEqual([]);
    expect(fichiersRouges('')).toEqual([]);
  });

  // ⚠️ Mutation : relever tout jeton `.spec.ts` ou toute ligne qui contient un
  // chemin de test → rouge.
  it('log de Playwright → []', () => {
    expect(fichiersRouges(LOG_PLAYWRIGHT)).toEqual([]);
  });

  it('codes ANSI éventuels retirés avant lecture', () => {
    const coloree = '\u001b[41m\u001b[1m FAIL \u001b[22m\u001b[49m \u001b[30m|node|\u001b[39m __tests__/a.test.ts > x\n';
    expect(fichiersRouges(coloree)).toEqual(['__tests__/a.test.ts']);
  });

  it('extensions admises : js, mjs, ts, tsx, jsx — pas d’autre', () => {
    const log = ['js', 'mjs', 'ts', 'tsx', 'jsx', 'cjs', 'md'].map((e) => ` FAIL  t/x.test.${e} > a`).join('\n');
    expect(fichiersRouges(log)).toEqual(['t/x.test.js', 't/x.test.mjs', 't/x.test.ts', 't/x.test.tsx', 't/x.test.jsx']);
  });

  // Finding 3 de la gate : le relevé est ANCRÉ sur la position du chemin — le
  // jeton qui suit `FAIL` et l'éventuel `|projet|`. Un chemin qui ne forme pas
  // ce jeton (espace dans le nom, extension hors liste) ne fait relever RIEN,
  // jamais un fragment ou un nom de `describe` — la ligne tombe alors en
  // « résumé discordant ». ⚠️ Mutation : chercher le premier jeton `.test.<ext>`
  // n'importe où dans la ligne → rouge.
  it('chemin avec un espace → rien relevé (pas le fragment `cas.test.ts`)', () => {
    expect(fichiersRouges(' FAIL  |node| __tests__/mon cas.test.ts > d > t\n')).toEqual([]);
    expect(fichiersRouges(' FAIL  __tests__/mon cas.test.ts > d > t\n')).toEqual([]);
  });

  it('fichier `.spec.ts` dont un describe se nomme `util.test.ts` → rien relevé', () => {
    expect(fichiersRouges(' FAIL  |node| __tests__/x.spec.ts > util.test.ts > t\n')).toEqual([]);
    expect(fichiersRouges(' FAIL  __tests__/x.spec.ts > util.test.ts > t\n')).toEqual([]);
  });

  it('chemin relevé tronqué impossible : la ligne tombe en résumé discordant → pas de rejeu', () => {
    const log = ' FAIL  |node| __tests__/mon cas.test.ts > d > t\n Test Files  1 failed | 9 passed (10)\n';
    const rouges = fichiersRouges(log);
    const d = decider({ rouges, horsTest: erreursHorsTest(log), annonce: nombreEchecsAnnonce(log), diff: ['__tests__/mon cas.test.ts'], code: 1 });
    expect(d.rejouer).toBe(false);
  });
});

describe('SKILL-279 — erreursHorsTest (D1, condition 2)', () => {
  // ⚠️ Mutation : ne pas chercher le bloc « Unhandled Error(s) » → rouge.
  it('log réel avec bloc « Unhandled Errors » → true', () => {
    expect(erreursHorsTest(LOG_HORS_TEST)).toBe(true);
  });

  it('forme au singulier « Unhandled Error » → true', () => {
    expect(erreursHorsTest('⎯⎯⎯ Unhandled Error ⎯⎯⎯\nError: x\n')).toBe(true);
  });

  // ⚠️ Mutation : ignorer un seuil de couverture manqué → rouge.
  it('seuil de couverture manqué → true', () => {
    expect(erreursHorsTest('ERROR: Coverage for lines (41.2%) does not meet global threshold (80%)\n')).toBe(true);
  });

  // Finding 1 de la gate : toutes les formes que compose vitest 5
  // (`reportThresholdViolations`, constaté dans
  // `D:/whereismycard/node_modules/vitest/dist/chunks/cli-api.De07GUeT.js`) —
  // `label` vaut `global`, `per-file` ou `"<glob>"`, `for <fichier>` suit
  // quand le seuil est par fichier ; un seuil négatif donne `Uncovered …
  // exceed`. ⚠️ Mutation : ne reconnaître que la forme `global` → rouge.
  for (const ligne of [
    'ERROR: Coverage for lines (60%) does not meet per-file threshold (90%) for lib/foo.ts',
    'ERROR: Coverage for lines (60%) does not meet "lib/**" threshold (90%)',
    'ERROR: Coverage for lines (60%) does not meet "lib/**" threshold (90%) for lib/foo.ts',
    'ERROR: Uncovered lines (12) exceed global threshold (10)',
    'ERROR: Uncovered branches (3) exceed per-file threshold (0) for lib/foo.ts',
    'ERROR: Uncovered functions (4) exceed "lib/**" threshold (1) for lib/foo.ts',
  ]) {
    it(`seuil de couverture manqué, forme « ${ligne} » → true`, () => {
      expect(erreursHorsTest(`${LOG_ROUGE}\n${ligne}\n`)).toBe(true);
    });
  }

  // ⚠️ Mutation : répondre `true` par défaut → rouge.
  it('log réel sans erreur hors test → false', () => {
    expect(erreursHorsTest(LOG_ROUGE)).toBe(false);
  });
});

describe('SKILL-279 — nombreEchecsAnnonce (D1, condition 2)', () => {
  // ⚠️ Mutation : lire la ligne `Tests` au lieu de `Test Files` → rouge (3 ≠ 2).
  it('résumé présent → le nombre de fichiers en échec', () => {
    expect(nombreEchecsAnnonce(LOG_ROUGE)).toBe(2);
    expect(nombreEchecsAnnonce(LOG_HORS_TEST)).toBe(2);
  });

  it('résumé sans échec de fichier → 0', () => {
    expect(nombreEchecsAnnonce(' Test Files  3 passed (3)\n')).toBe(0);
  });

  // ⚠️ Mutation : rendre 0 sur un résumé absent → rouge.
  it('résumé absent → null', () => {
    expect(nombreEchecsAnnonce(LOG_PLAYWRIGHT)).toBeNull();
    expect(nombreEchecsAnnonce('')).toBeNull();
  });
});

describe('SKILL-279 — decider (D1)', () => {
  const R = '__tests__/a.test.ts';
  const base = { rouges: [R], horsTest: false, annonce: 1, diff: ['lib/x.ts'], code: 1 };
  const non = (o) => {
    const d = decider({ ...base, ...o });
    expect(d.rejouer).toBe(false);
    expect(typeof d.motif).toBe('string');
    expect(d.motif.length).toBeGreaterThan(0);
    return d.motif;
  };

  it('1 rouge hors du diff, résumé concordant → rejouer', () => {
    expect(decider(base)).toEqual({ rejouer: true, motif: null });
  });

  // Mutation-témoin du § Tests : supprimer la condition 3 de D1 → ce cas rougit.
  it('1 rouge dans le diff → non (motif : dans le diff)', () => {
    expect(non({ diff: ['lib/x.ts', R] })).toMatch(/diff/);
  });

  it('2 rouges dont 1 dans le diff → non', () => {
    expect(non({ rouges: [R, '__tests__/b.test.ts'], annonce: 2, diff: ['__tests__/b.test.ts'] })).toMatch(/diff/);
  });

  // Finding 2 de la gate : vitest imprime ses chemins depuis la racine de SON
  // projet (`root`), `git diff --name-only` depuis la racine du dépôt. Racine
  // de vitest sous celle du dépôt (`root: 'app'`) → le chemin du diff se
  // termine par `/<relevé>` ; racine au-dessus → l'inverse. Dans les deux cas :
  // dans le diff. ⚠️ Mutation : revenir à l'égalité exacte → rouge.
  it('racine de vitest sous celle du dépôt : `app/<relevé>` dans le diff → non', () => {
    expect(non({ rouges: ['__tests__/panier.test.ts'], diff: ['app/__tests__/panier.test.ts'] })).toMatch(/diff/);
  });

  it('racine de vitest au-dessus du dépôt : `<relevé>` = `repo/<chemin du diff>` → non', () => {
    expect(non({ rouges: ['repo/__tests__/x.test.ts'], diff: ['__tests__/x.test.ts'] })).toMatch(/diff/);
  });

  it('suffixe sans frontière de segment → pas une appartenance (`xa.test.ts` ≠ `a.test.ts`)', () => {
    expect(decider({ ...base, rouges: ['__tests__/a.test.ts'], diff: ['__tests__/xa.test.ts', 'lib/__tests__/xa.test.ts'] }).rejouer).toBe(true);
  });

  // Un chemin relevé hors de la racine de vitest (`..`) ou absolu ne se
  // rapporte pas au diff : appartenance non établie. ⚠️ Mutation : laisser
  // passer `..` ou un chemin absolu → rouge.
  for (const hors of ['../lib/x.test.ts', 'a/../../x.test.ts', '/abs/x.test.ts']) {
    it(`chemin relevé hors de la racine de vitest (${hors}) → non`, () => {
      expect(non({ rouges: [hors] })).toMatch(/racine/);
    });
  }

  // ⚠️ Mutation : passer la borne à 6, ou `>=` au lieu de `>` → rouge.
  it('6 hors du diff → non (« panne large ») ; 5 → rejouer', () => {
    const six = Array.from({ length: 6 }, (_, i) => `__tests__/f${i}.test.ts`);
    expect(non({ rouges: six, annonce: 6 })).toMatch(/panne large/);
    expect(decider({ ...base, rouges: six.slice(0, 5), annonce: 5 }).rejouer).toBe(true);
    expect(REJEU_MAX).toBe(5);
  });

  it('0 rouge → non', () => {
    expect(non({ rouges: [], annonce: 0 })).toMatch(/aucun fichier/);
  });

  it('erreur hors test → non', () => {
    expect(non({ horsTest: true })).toMatch(/hors test/);
  });

  // ⚠️ Mutation : tolérer un résumé absent ou discordant → rouge.
  it('résumé discordant ou absent → non', () => {
    expect(non({ annonce: 2 })).toMatch(/résumé/);
    expect(non({ annonce: null })).toMatch(/résumé/);
  });

  // ⚠️ Mutation : rejouer une étape tuée → rouge.
  it('`code` nul (signal) → non', () => {
    expect(non({ code: null })).toMatch(/signal/);
  });

  // ⚠️ Mutation : retirer le contrôle du jeu sûr → rouge.
  for (const mauvais of ['__tests__/a b.test.ts', '__tests__/a&calc.test.ts', '__tests__/$(x).test.ts', "__tests__/a'.test.ts"]) {
    it(`chemin hors du jeu sûr (${mauvais}) → non`, () => {
      expect(non({ rouges: [mauvais] })).toMatch(/jeu/);
    });
  }

  it('le jeu sûr admet lettres, chiffres, / . _ - @ +', () => {
    expect(CHEMIN_SUR_RE.test('__tests__/@scope/a-b_c+d.1.test.tsx')).toBe(true);
    expect(CHEMIN_SUR_RE.test('a;b.test.ts')).toBe(false);
  });

  // ⚠️ Mutation : présumer « hors du diff » quand git a échoué → rouge.
  it('diff inconnu (git diff en échec, `null`) → non', () => {
    expect(non({ diff: null })).toMatch(/git diff/);
  });
});

describe('SKILL-279 — lireLigneWorkers (D5)', () => {
  it('présente → rendue', () => {
    expect(lireLigneWorkers(`${LOG_ROUGE}\n${LIGNE_WORKERS}\n`)).toBe(LIGNE_WORKERS);
  });

  // ⚠️ Mutation : rendre '' au lieu de null → rouge.
  it('absente → null', () => {
    expect(lireLigneWorkers(LOG_ROUGE)).toBeNull();
  });
});

describe('SKILL-279 — ligneJournal (D5)', () => {
  // ⚠️ Mutation : omettre un champ, ou terminer par un saut de ligne → rouge.
  it('JSON d’une ligne, tous les champs de D5', () => {
    const entree = {
      ts: '2026-12-05T16:52:32.000Z',
      outil: 'send',
      etape: 'test',
      head: 'a'.repeat(40),
      base: 'main',
      fichiers: ['__tests__/a.test.ts'],
      issue: 'vert',
      logs: { etape: '/g/flow-instables/1-etape.log', rejeu: '/g/flow-instables/1-rejeu.log' },
      workers: null,
    };
    const l = ligneJournal(entree);
    expect(typeof l).toBe('string');
    expect(l).not.toContain('\n');
    const o = JSON.parse(l);
    expect(Object.keys(o)).toEqual(['ts', 'outil', 'etape', 'head', 'base', 'fichiers', 'issue', 'logs', 'workers']);
    expect(o).toEqual(entree);
  });
});

// ---------------------------------------------------------------------------
// SKILL-286 (specs/skill-286.md, D7 et § Portée 2) — les blocs « N failed »
// d'une sortie Playwright, repris au bilan d'un `/deploy --a-blanc`. Forme
// CONSTATÉE (D7) : `grep -n -A8 "^ *[0-9]\+ failed"
// ~/fetch-e2e-logs/2026-12-06T12-48-33Z.log` — une ligne `  6 failed`, des
// lignes de cas `    [projet] › fichier:l:c › titre` (espace final compris),
// jusqu'à la ligne de compte suivante. Raccourci à deux cas, caractères
// conservés.
const BLOC_6 = [
  '  6 failed',
  "    [chromium] › e2e\\public\\header-headroom.spec.ts:128:7 › NAV-36 — 390 × 844 › NAV-36-01: deck public — une seule barre en lisant ",
  '    [chromium-auth] › e2e\\auth\\version-wizard-widths.spec.ts:560:7 › DVW-69 — téléphone tourné, 844 × 390 › Relire (en) ',
];
const LOG_E2E_ROUGE = [
  'Running 398 tests using 4 workers',
  '  ok 1 [chromium] › e2e\\public\\home.spec.ts:10:5 › accueil (1.2s)',
  '',
  ...BLOC_6,
  '  3 flaky',
  '    [chromium-auth] › e2e\\auth\\deck-bottom-bar.spec.ts:280:7 › DECK-PAGE-97 › DECK-PAGE-162-01 ',
  '  8 skipped',
  '  381 passed (3.4m)',
  '',
].join('\n');

describe('SKILL-286 — blocEchecsPlaywright (D7)', () => {
  const sansFin = (ls) => ls.map((l) => l.replace(/\s+$/, ''));

  // ⚠️ Mutation : ne pas s'arrêter à la ligne de compte suivante (`3 flaky`),
  // ou omettre la ligne de compte → rouge.
  it('un bloc : la ligne `6 failed` et ses cas, arrêt à `3 flaky`', () => {
    expect(sansFin(blocEchecsPlaywright(LOG_E2E_ROUGE))).toEqual(sansFin(BLOC_6));
  });

  // ⚠️ Mutation : ne rendre que le premier (ou le dernier) bloc → rouge.
  it('deux blocs dans un même log → les deux, dans l’ordre', () => {
    const second = ['  1 failed', '    [chromium] › e2e\\x.spec.ts:1:1 › SECOND-BLOC '];
    const log = `${LOG_E2E_ROUGE}\n${second.join('\n')}\n  219 passed (6.2m)\n`;
    expect(sansFin(blocEchecsPlaywright(log))).toEqual(sansFin([...BLOC_6, ...second]));
  });

  // ⚠️ Mutation : rendre `null` ou lever sans bloc → rouge.
  it('aucun bloc → []', () => {
    expect(blocEchecsPlaywright('  219 passed (6.2m)\n')).toEqual([]);
    expect(blocEchecsPlaywright('')).toEqual([]);
  });

  // ⚠️ Mutation : découper sur `\n` seul (un `\r` resté en fin de ligne casse
  // la reconnaissance de la ligne de compte) → rouge.
  it('`\\r\\n` admis', () => {
    expect(sansFin(blocEchecsPlaywright(LOG_E2E_ROUGE.replace(/\n/g, '\r\n')))).toEqual(sansFin(BLOC_6));
  });

  // ⚠️ Mutation : reconnaître tout `N failed` sur la ligne (sans ancrage) → rouge.
  it('la ligne vitest `Tests  2 failed | 10 passed` n’est pas un bloc', () => {
    expect(blocEchecsPlaywright('      Tests  2 failed | 10 passed (12)\n Test Files  1 failed | 3 passed (4)\n')).toEqual([]);
    expect(blocEchecsPlaywright(LOG_ROUGE)).toEqual([]);
  });

  // Le log Playwright déjà figé plus haut (`1 failed` sans ligne de cas).
  // ⚠️ Mutation : ne rendre la ligne `N failed` qu'à sa première ligne de cas
  // (un bloc sans cas disparaît) → rouge.
  it('`1 failed` suivi d’une ligne de compte → la seule ligne de compte', () => {
    expect(sansFin(blocEchecsPlaywright(LOG_PLAYWRIGHT))).toEqual(['  1 failed']);
  });
});

// ---------------------------------------------------------------------------
// Câblage (§ Tests, dernier paragraphe) : seuls `send.mjs` et `deploy.mjs`
// passent l'option `rejeu` ; jamais `verify.mjs` (D0). Le comportement est joué
// par `flow-send-coherence` et `flow-deploy-coherence` ; ceci garde la source.
describe('SKILL-279 — câblage de l’option rejeu', () => {
  const src = (rel) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');

  // ⚠️ Mutation : passer `rejeu` dans verify.mjs → rouge.
  it('verify.mjs ne passe pas `rejeu` à runSteps (D0)', () => {
    expect(src('tools/flow/verify.mjs')).not.toMatch(/\brejeu\s*:/);
  });

  it('send.mjs passe `rejeu` avec la base `main`', () => {
    expect(src('tools/flow/send.mjs')).toMatch(/rejeu[^\n]*\{\s*base:\s*'main',\s*outil:\s*'send'\s*\}/);
  });

  it('deploy.mjs passe `rejeu` avec la base `origin/main`, dans les deux modes', () => {
    const occ = src('tools/flow/deploy.mjs').match(/rejeu:\s*\{\s*base:\s*'origin\/main',\s*outil:\s*'deploy'\s*\}/g) ?? [];
    expect(occ).toHaveLength(2);
  });
});
