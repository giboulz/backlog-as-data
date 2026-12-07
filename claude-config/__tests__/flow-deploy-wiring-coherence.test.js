// SKILL-183 — câblage de la délégation `flow.json` dans `commands/deploy.md`
// (specs/skill-183.md, § Portée 3 et § Tests).
//
// Tests de FORME, ancrés à la SECTION concernée et non au fichier entier : un
// `includes` sur tout le fichier passerait au vert dès qu'un mot apparaît
// n'importe où. Les codes que l'Étape 0.2 nomme sont comparés aux clés de
// `EXIT_CODES`, IMPORTÉ du script : une dérive d'un seul côté rougit.
//
// ⚠️ Convention D3 : chaque assertion porte en commentaire la MUTATION qui doit
// la faire rougir.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { readNormalized, platir, sectionEntre, extractSection, bashBlockContaining } from './helpers/prompt-blocks.js';
import { EXIT_CODES, A_BLANC_PREFIX } from '../tools/flow/deploy.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEPLOY_FILE = 'commands/deploy.md';
const raw = readNormalized(REPO_ROOT, DEPLOY_FILE);

// Retire la ligne de titre : un titre ne doit pas satisfaire seul une assertion
// (`## Étape 0.2 — Délégation `flow.json`` nomme déjà `flow.json`).
const corps = (s) => s.split('\n').slice(1).join('\n');

describe('SKILL-183 — Étape 0.1 renvoie à l’Étape 0.2', () => {
  const s01 = corps(sectionEntre(raw, '## Étape 0.1', '## Étape 0.2', DEPLOY_FILE));

  // ⚠️ Mutation : rétablir « continuer à 0.4 » dans la ligne du tableau → rouge.
  it('la ligne « Pipeline complet » du tableau continue à 0.2', () => {
    const ligne = s01.split('\n').find((l) => l.startsWith('|') && l.includes('Pipeline complet'));
    expect(ligne, 'ligne « Pipeline complet » introuvable').toBeDefined();
    expect(ligne).toContain('continuer à 0.2');
  });

  // ⚠️ Mutation : rétablir « continuer à 0.4 » dans la puce « valeur vide » → rouge.
  it('la puce « valeur vide » continue à 0.2', () => {
    const t = platir(s01);
    expect(t).toMatch(/valeur vide[^.]*continuer à 0\.2/);
  });

  // ⚠️ Mutation : laisser un seul renvoi à 0.4 en mode pipeline complet → rouge.
  it('plus aucun « continuer à 0.4 » dans l’Étape 0.1', () => {
    expect(platir(s01)).not.toContain('continuer à 0.4');
  });
});

describe('SKILL-183 — Étape 0.2, délégation flow.json', () => {
  // ⚠️ Mutation : supprimer la section, ou la placer après l'Étape 0.4 → rouge.
  it('une section `## Étape 0.2` est placée entre l’Étape 0.1 et l’Étape 0.4', () => {
    const i01 = raw.indexOf('## Étape 0.1');
    const i02 = raw.indexOf('## Étape 0.2');
    const i04 = raw.indexOf('## Étape 0.4');
    expect(i01).toBeGreaterThan(-1);
    expect(i02).toBeGreaterThan(i01);
    expect(i04).toBeGreaterThan(i02);
  });

  const s02 = corps(sectionEntre(raw, '## Étape 0.2', '## Étape 0.4', DEPLOY_FILE));

  // ⚠️ Mutation : citer le script hors d'un bloc ```bash → rouge.
  it('cite tools/flow/deploy.mjs dans un bloc ```bash', () => {
    const bloc = bashBlockContaining(s02, "'flow','deploy.mjs'");
    expect(bloc, 'aucun bloc ```bash de l’Étape 0.2 ne résout le script').not.toBeNull();
    expect(bloc).toContain('homedir()');
    expect(s02).toContain('tools/flow/deploy.mjs');
  });

  // ⚠️ Mutation : retirer `.claude/flow.json`, `run_in_background` ou la
  // complétude de la séquence → rouge.
  it('cite `.claude/flow.json`, `run_in_background` et dit que la séquence est complète', () => {
    const t = platir(s02);
    expect(t).toContain('.claude/flow.json');
    expect(t).toContain('run_in_background: true');
    expect(t).toMatch(/séquence[^.]*complète/);
    expect(t).toContain('aucune vérification implicite');
  });

  // ⚠️ Mutation : ajouter ou retirer un code dans l'Étape 0.2, ou dans
  // `EXIT_CODES`, d'un seul côté → rouge.
  it('les codes nommés sont exactement les clés de EXIT_CODES', () => {
    const nommes = new Set();
    for (const m of s02.matchAll(/`(\d+)`/g)) nommes.add(m[1]);
    expect([...nommes].sort()).toEqual(Object.keys(EXIT_CODES).sort());
  });

  // ⚠️ Mutation : faire du `10` un arrêt, ou du `3` un simple relais → rouge.
  it('le 10 continue à l’Étape 0.4, le 3 lit le log et explique', () => {
    const lignes = s02.split('\n');
    const l10 = lignes.find((l) => /^\s*- `10`/.test(l));
    const l3 = lignes.findIndex((l) => /^\s*- `3`/.test(l));
    expect(l10, 'puce du code 10 introuvable').toBeDefined();
    expect(l10).toContain('0.4');
    expect(l3).toBeGreaterThan(-1);
    const puce3 = platir(lignes.slice(l3, l3 + 3).join('\n'));
    expect(puce3).toMatch(/log/);
    expect(puce3).toMatch(/expliquer/i);
  });
});

// SKILL-196 (§ Portée 5, W2) : W1 ci-dessus ne compare que les CLÉS ; ici, la
// conduite que chaque puce prescrit pour les codes que le mode snapshot touche.
describe('SKILL-196 — Étape 0.2 : codes du mode snapshot (W2)', () => {
  const s02 = corps(sectionEntre(raw, '## Étape 0.2', '## Étape 0.4', DEPLOY_FILE));
  // La puce d'un code : sa ligne `- \`N\`` et ses lignes de suite indentées.
  const puce = (code) => {
    const lignes = s02.split('\n');
    const i = lignes.findIndex((l) => new RegExp(`^- \`${code}\``).test(l));
    if (i < 0) return null;
    const bloc = [lignes[i]];
    for (let j = i + 1; j < lignes.length && /^\s+\S/.test(lignes[j]); j++) bloc.push(lignes[j]);
    return platir(bloc.join('\n'));
  };

  // ⚠️ Mutation : retirer « checkout live » de la puce du 6 → rouge.
  it('la puce du 6 dit « checkout live »', () => {
    const p = puce(6);
    expect(p, 'puce du code 6 introuvable').not.toBeNull();
    expect(p).toContain('checkout live');
  });

  // ⚠️ Mutation : faire du 7 ou du 9 autre chose qu'un arrêt → rouge.
  it('les puces du 7 et du 9 disent « stopper »', () => {
    for (const code of [7, 9]) {
      const p = puce(code);
      expect(p, `puce du code ${code} introuvable`).not.toBeNull();
      expect(p).toMatch(/stopper/i);
    }
  });

  // ⚠️ Mutation : une puce du 4 qui ne nomme qu'un mode, ou qui prescrit
  // `rebase --abort` sans le borner au checkout live → rouge.
  it('la puce du 4 distingue les deux modes, `rebase --abort` borné au checkout live', () => {
    const p = puce(4);
    expect(p, 'puce du code 4 introuvable').not.toBeNull();
    expect(p).toContain('checkout live');
    expect(p).toContain('snapshot');
    expect(p).toMatch(/checkout live[^.]*rebase --abort|rebase --abort[^.]*checkout live/);
  });
});

// SKILL-280 (§ Portée 4, § Tests) : l'Étape 0.2 nomme le code 12 et sa
// conduite, et dit que le deploy tient le verrou de `main` pendant toute la
// séquence. La concordance des CLÉS avec `EXIT_CODES` est W1 ci-dessus.
describe('SKILL-280 — Étape 0.2 : le code 12 et la tenue du verrou', () => {
  const s02 = corps(sectionEntre(raw, '## Étape 0.2', '## Étape 0.4', DEPLOY_FILE));
  const puce = (code) => {
    const lignes = s02.split('\n');
    const i = lignes.findIndex((l) => new RegExp(`^- \`${code}\``).test(l));
    if (i < 0) return null;
    const bloc = [lignes[i]];
    for (let j = i + 1; j < lignes.length && /^\s+\S/.test(lignes[j]); j++) bloc.push(lignes[j]);
    return platir(bloc.join('\n'));
  };

  // ⚠️ Mutation : retirer la puce du 12, en faire autre chose qu'un arrêt, ou
  // taire que rien n'a été poussé → rouge.
  it('la puce du 12 dit « stopper », « relayer », « illisible » et que rien n’a été poussé', () => {
    expect(EXIT_CODES[12]).toBe('verrou non obtenu');
    const p = puce(12);
    expect(p, 'puce du code 12 introuvable').not.toBeNull();
    expect(p).toMatch(/stopper/i);
    expect(p).toMatch(/relayer/i);
    expect(p).toMatch(/illisible/);
    expect(p).toMatch(/rien n'a été poussé/);
  });

  // ⚠️ Mutation : retirer la phrase qui dit la tenue de bout en bout → rouge.
  it('dit que le deploy tient le verrou de `main` pendant toute la séquence', () => {
    expect(platir(s02)).toMatch(/verrou de `main` pendant toute la séquence/);
  });
});

// SKILL-196 (§ Portée 6) : les snapshots éphémères de `/deploy` ne sont ni
// rebasés par `/sync-all`, ni proposés à la suppression par `/worktree-clean`.
// Rangé ici, avec le câblage du mode snapshot qui motive l'exclusion : les tests
// de forme génériques de `commands-shape-coherence` ne figent aucun texte
// propre à ces deux skills.
describe('SKILL-196 — exclusion des snapshots `flow-deploy-*` dans /sync-all et /worktree-clean', () => {
  for (const [fichier, debut, fin] of [
    ['commands/sync-all.md', '## Étape 2', '## Étape 3'],
    ['commands/worktree-clean.md', '## Étape 1 ', '## Étape 1bis'],
  ]) {
    // ⚠️ Mutation : retirer l'exclusion, ou la déplacer hors de l'étape qui
    // liste les worktrees → rouge.
    it(`${fichier} : l’étape de liste exclut les worktrees flow-deploy-* et dit pourquoi`, () => {
      const t = platir(corps(sectionEntre(readNormalized(REPO_ROOT, fichier), debut, fin, fichier)));
      expect(t).toContain('flow-deploy-');
      expect(t).toMatch(/snapshots? éphémères?/);
      expect(t).toContain('/deploy');
    });
  }

  // Finding 2 de la gate : l'exclusion ne vaut que pour un snapshot que git
  // ENREGISTRE (il peut appartenir à un run en cours). Un dossier
  // `flow-deploy-*` absent de `git worktree list` n'appartient à aucun run — le
  // reste d'un retrait à moitié raté (fichier verrouillé) — et seul
  // `/worktree-clean` le voit : il est ORPHELIN comme les autres.
  // ⚠️ Mutations : soustraire un tel dossier à la classification ORPHELIN, ou
  // ne pas renvoyer l'Étape 1 vers l'Étape 1bis pour ces dossiers → rouge.
  it('commands/worktree-clean.md : un dossier flow-deploy-* absent de la liste git reste ORPHELIN', () => {
    const fichier = 'commands/worktree-clean.md';
    const src = readNormalized(REPO_ROOT, fichier);
    const e1 = platir(corps(sectionEntre(src, '## Étape 1 ', '## Étape 1bis', fichier)));
    const e1bis = platir(corps(sectionEntre(src, '## Étape 1bis', '## Étape 2', fichier)));
    expect(e1).toContain('1bis');
    expect(e1).not.toMatch(/ici comme à l'Étape 1bis/);
    expect(e1bis).toContain('flow-deploy-');
    expect(e1bis).not.toMatch(/jamais classé ORPHELIN/);
    expect(e1bis).toMatch(/flow-deploy-\*`? absent de la liste git[^.]*ORPHELIN/);
  });
});

// SKILL-281 (C3) : l'interdit de `git worktree remove` sur un snapshot
// `flow-deploy-*` dont les liens n'ont pas été retirés, écrit dans la section du
// mode snapshot — là où l'agent qui lance `/deploy` le lit.
describe('SKILL-281 — Étape 0.2 : interdit de git worktree remove sur un flow-deploy-* jonctionné', () => {
  const s02 = platir(corps(sectionEntre(raw, '## Étape 0.2', '## Étape 0.4', DEPLOY_FILE)));
  const phrases = s02.split(/(?<=[.:;])\s+/);

  // ⚠️ Mutation : retirer l'interdit, ou en éclater les trois éléments sur des
  // phrases différentes → rouge.
  it('une même phrase nomme git worktree remove, flow-deploy-* et le retrait préalable des liens', () => {
    const p = phrases.find((x) => x.includes('git worktree remove') && x.includes('flow-deploy-'));
    expect(p, 'phrase de l’interdit introuvable dans l’Étape 0.2').toBeDefined();
    expect(p).toContain('⛔');
    expect(p).toMatch(/sans avoir d'abord retiré ses liens/);
    expect(p).toContain('.next/node_modules');
  });

  // ⚠️ Mutation : omettre la voie normale (relancer /deploy) → rouge.
  it('la voie normale est de relancer /deploy, qui retire les restes d’un run mort', () => {
    expect(s02).toMatch(/relancer `\/deploy`, qui retire les restes d'un run mort/);
  });
});

// SKILL-281 (C4) : l'Étape 5.0 de `/worktree-clean` retire aussi les liens de
// `.next/node_modules/` (jonctions que `next build` crée vers le `node_modules`
// du checkout principal) ; l'Étape 1 ne dit plus que `/deploy` « le signale
// lui-même » seul.
describe('SKILL-281 — /worktree-clean : liens de .next/node_modules et reste d’un run mort', () => {
  const fichier = 'commands/worktree-clean.md';
  const src = readNormalized(REPO_ROOT, fichier);

  // ⚠️ Mutation : retirer le retrait des liens de `.next/node_modules` de
  // l'Étape 5.0, ou l'y nommer sans le geste (pas d'avant `git worktree remove`) → rouge.
  it('l’Étape 5.0 nomme .next/node_modules et le retire sans suivre la cible, avant l’Étape 5.1', () => {
    const e50 = platir(corps(sectionEntre(src, '### ⚠️ Étape 5.0', '### Étape 5.1', fichier)));
    expect(e50).toContain('.next/node_modules');
    expect(e50).toMatch(/sans suivre (leur|la) cible/);
    expect(e50).toMatch(/isSymbolicLink/);
  });

  // Findings 1 et 2 de la gate : la commande de l'Étape 5.0 est JOUÉE, pas
  // seulement lue — extraite du bloc `bash`, son `<chemin>` remplacé par un
  // worktree factice. Un lien rangé sous un dossier (`@scope/pkg-<hash>`) est
  // retiré ; un lien qui résiste arrête la commande en échec (le `git worktree
  // remove` de l'Étape 5.1 ne doit pas suivre), sans épargner les liens suivants.
  const e50brut = sectionEntre(src, '### ⚠️ Étape 5.0', '### Étape 5.1', fichier);
  const bloc = bashBlockContaining(e50brut, 'isSymbolicLink');
  const m = bloc === null ? null : /node -e "(.*)" "<chemin>\/\.next\/node_modules"/.exec(bloc);
  const lancer = (racine, extra = '') =>
    spawnSync(process.execPath, ['-e', extra + m[1], path.join(racine, '.next', 'node_modules')], {
      encoding: 'utf8',
    });
  const fabriquer = () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'skill281-wc-'));
    const cible = path.join(tmp, 'cible');
    fs.mkdirSync(path.join(cible, 'sous'), { recursive: true });
    fs.writeFileSync(path.join(cible, 'precieux.txt'), 'x');
    const nm = path.join(tmp, 'wt', '.next', 'node_modules');
    fs.mkdirSync(path.join(nm, '@scope'), { recursive: true });
    return { tmp, cible, nm, wt: path.join(tmp, 'wt') };
  };
  const lien = (cible, l) => fs.symlinkSync(cible, l, process.platform === 'win32' ? 'junction' : 'dir');

  it('la commande de l’Étape 5.0 est extractible du bloc bash', () => {
    expect(bloc, 'bloc bash de la commande introuvable').not.toBeNull();
    expect(m, 'commande node -e introuvable dans le bloc').not.toBeNull();
  });

  // ⚠️ Mutation : ne parcourir que le premier niveau de `.next/node_modules` → rouge.
  it('retire un lien rangé sous un dossier (@scope/pkg-<hash>) sans toucher sa cible', () => {
    const { tmp, cible, nm, wt } = fabriquer();
    try {
      lien(cible, path.join(nm, 'prettier-aaa'));
      lien(cible, path.join(nm, '@scope', 'pkg-bbb'));
      const r = lancer(wt);
      expect(r.status).toBe(0);
      expect(fs.readdirSync(nm).sort()).toEqual(['@scope']);
      expect(fs.readdirSync(path.join(nm, '@scope'))).toEqual([]);
      expect(fs.existsSync(path.join(cible, 'precieux.txt'))).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  // ⚠️ Mutation : avaler l'échec (`catch{}` extérieur, ou `|| true` rétabli) → rouge.
  it('un lien qui résiste fait échouer la commande, le nomme, et les liens suivants sont tout de même traités', () => {
    const { tmp, cible, nm, wt } = fabriquer();
    try {
      lien(cible, path.join(nm, 'a-zzz'));
      lien(cible, path.join(nm, 'prettier-aaa'));
      // `unlinkSync` et `rmdirSync` lèvent EPERM pour `a-zzz` seulement.
      const faux =
        "const fs0=require('fs');for(const f of ['unlinkSync','rmdirSync']){const o=fs0[f];" +
        "fs0[f]=(x,...a)=>{if(String(x).includes('a-zzz')){const e=new Error('EPERM');e.code='EPERM';throw e}return o(x,...a)}};";
      const r = lancer(wt, faux);
      expect(r.status).not.toBe(0);
      expect(r.stderr).toContain('a-zzz');
      expect(fs.existsSync(path.join(nm, 'prettier-aaa'))).toBe(false);
      expect(fs.existsSync(path.join(cible, 'precieux.txt'))).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('sans .next/node_modules : rien à faire, succès', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'skill281-wc-'));
    try {
      expect(lancer(tmp).status).toBe(0);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  // ⚠️ Mutation : retirer la consigne de ne pas poursuivre vers l'Étape 5.1 → rouge.
  it('l’Étape 5.0 dit qu’un échec de la commande interdit le git worktree remove de ce worktree', () => {
    const e50 = platir(corps(e50brut));
    expect(e50).toMatch(/échoue[^.]*(ne pas|jamais)[^.]*Étape 5\.1/i);
    expect(e50).not.toMatch(/node_modules" \|\| true/);
  });

  // ⚠️ Mutation : rétablir « /deploy le signale lui-même » seul → rouge.
  // SKILL-283 : sous le verrou de `main` (SKILL-280), `/deploy` retire tout reste
  // au run suivant, sans condition sur son run — rétablir « si son run est mort,
  // le signale sinon » → rouge.
  it('l’Étape 1 dit que /deploy retire le reste lui-même au run suivant, sans condition', () => {
    const e1 = platir(corps(sectionEntre(src, '## Étape 1 ', '## Étape 1bis', fichier)));
    expect(e1).toMatch(/le retire lui-même au run suivant/);
    expect(e1).not.toContain('le signale sinon');
    expect(e1).not.toContain('si son run est mort');
    expect(e1).not.toMatch(/le signale lui-même au run suivant/);
  });
});

// SKILL-283 : sous le verrou de `main` (SKILL-280), `/deploy` retire tout reste
// `flow-deploy-*`, sans jugement de PID — la puce de l'Étape 0.2 ne dit plus de
// l'attendre (« une fois ce run terminé ») ni de distinguer un run vivant.
describe('SKILL-283 — Étape 0.2 : /deploy retire tout reste flow-deploy-*, sans jugement de PID', () => {
  const s02 = platir(corps(sectionEntre(raw, '## Étape 0.2', '## Étape 0.4', DEPLOY_FILE)));

  // ⚠️ Mutation : rétablir « une fois ce run terminé » → rouge.
  it('ne dit plus d’attendre qu’un run se termine', () => {
    expect(raw).not.toContain('une fois ce run terminé');
    expect(s02).not.toMatch(/dont le run vit/);
  });

  // ⚠️ Mutation : retirer la puce, ou omettre « liens d'abord » / « à chaque » → rouge.
  it('dit que les restes sont retirés, liens d’abord, à chaque /deploy', () => {
    expect(s02).toMatch(/retirés, liens d'abord, à chaque `\/deploy`/);
  });
});

// SKILL-286 (§ Portée 5, test 22) : `/deploy --a-blanc` a sa propre section,
// AVANT l'Étape 0.1 — hors de la plage Étape 0.2 → Étape 0.4 que lisent W1, W2
// et `puce(code)` ci-dessus, dont aucune puce ne change.
describe('SKILL-286 — /deploy --a-blanc : section « Mode à blanc »', () => {
  const TITRE = '## Mode à blanc';
  const iMab = raw.indexOf(TITRE);
  // Le corps de la section seule, jusqu'au `## ` suivant.
  const sab = extractSection(raw, /^## Mode à blanc/) ?? '';
  const puce = (code) => {
    const lignes = sab.split('\n');
    const i = lignes.findIndex((l) => new RegExp(`^- \`${code}\``).test(l));
    if (i < 0) return null;
    const bloc = [lignes[i]];
    for (let j = i + 1; j < lignes.length && /^\s+\S/.test(lignes[j]); j++) bloc.push(lignes[j]);
    return platir(bloc.join('\n'));
  };

  // ⚠️ Mutation : retirer la section, ou la placer après l'Étape 0.1 → rouge.
  it('la section `## Mode à blanc` existe et précède l’Étape 0.1', () => {
    expect(iMab, 'section « Mode à blanc » introuvable').toBeGreaterThan(-1);
    expect(iMab).toBeLessThan(raw.indexOf('## Étape 0.1'));
  });

  // ⚠️ Mutation : retirer le renvoi du Prérequis → rouge.
  it('le Prérequis renvoie `--a-blanc` à la section `## Mode à blanc`', () => {
    const pre = platir(extractSection(raw, /^## Prérequis/) ?? '');
    expect(pre).toContain('--a-blanc');
    expect(pre).toContain('Mode à blanc');
  });

  // ⚠️ Mutation : ne pas nommer `aBlanc`, lancer le script sans le drapeau ou
  // au premier plan → rouge.
  it('nomme `aBlanc`, lance `node "$TOOL" --a-blanc` dans un bloc bash, en arrière-plan', () => {
    const t = platir(sab);
    expect(t).toContain('aBlanc');
    const bloc = bashBlockContaining(sab, 'node "$TOOL" --a-blanc');
    expect(bloc, 'aucun bloc ```bash ne lance --a-blanc').not.toBeNull();
    expect(bloc).toContain("'flow','deploy.mjs'");
    expect(t).toContain('run_in_background: true');
  });

  // ⚠️ Mutation : faire du 10 une continuation vers l'Étape 0.4 (le pipeline
  // historique pousse) → rouge.
  it('la puce du `10` dit « stopper », sans renvoi à une Étape 0.4', () => {
    const p = puce(10);
    expect(p, 'puce du code 10 introuvable').not.toBeNull();
    expect(p).toMatch(/stopper/i);
    expect(p).not.toContain('0.4');
  });

  // ⚠️ Mutation : n'expliquer que le premier rouge → rouge.
  it('la puce du `3` relaie le bilan et explique chaque étape rouge', () => {
    const p = puce(3);
    expect(p, 'puce du code 3 introuvable').not.toBeNull();
    expect(p).toMatch(/expliquer\*?\*? chaque/i);
    expect(p).toContain('log');
  });

  // ⚠️ Mutation : renvoyer le mode `none`/`push`, ou un flow.json absent, vers
  // un pipeline → rouge.
  it('mode none/push et flow.json absent → stopper', () => {
    // L'item de liste qui nomme le mode `none` : sa ligne et ses lignes de suite.
    const lignes = sab.split('\n');
    const i = lignes.findIndex((l) => /^\s*(?:-|\d+\.)\s.*`none`/.test(l));
    expect(i, 'item du mode `none` introuvable').toBeGreaterThan(-1);
    const bloc = [lignes[i]];
    for (let j = i + 1; j < lignes.length && /^\s+\S/.test(lignes[j]) && !/^\s*(?:-|\d+\.)\s/.test(lignes[j]); j++) bloc.push(lignes[j]);
    const t = platir(bloc.join('\n'));
    expect(t).toContain('`push`');
    expect(t).toContain('flow.json` absent');
    expect(t).toMatch(/stopper/i);
  });

  // ⚠️ Mutation : taire que le run ne bloque personne et peut rendre de faux
  // rouges → rouge.
  it('dit que le run ne prend pas le verrou et peut rendre de faux rouges sous la charge', () => {
    const t = platir(sab);
    expect(t).toMatch(/faux rouges/);
    expect(t).toMatch(/ne prend pas le verrou/);
  });

  // Finding 2 de la gate : un run à blanc tué avant son `finally` laisse un
  // `flow-a-blanc-*`, que seul un `/deploy --a-blanc` suivant retire (D5 ; un
  // `/deploy` réel ne le voit pas, test 17). La section le dit, avec l'interdit
  // de `git worktree remove` à la main — sans quoi la seule consigne écrite
  // (« relancer `/deploy` », Étape 0.2) pousse une livraison et laisse le reste.
  // ⚠️ Mutation : renvoyer le reste à « relancer `/deploy` », ou taire qu'un
  // `/deploy` réel ne le retire pas → rouge.
  it('dit qu’un reste flow-a-blanc-* se retire par un /deploy --a-blanc suivant, pas par un /deploy réel', () => {
    const t = platir(sab);
    expect(t).toContain(`${A_BLANC_PREFIX}*`);
    expect(t).toMatch(/relancer `\/deploy --a-blanc`/);
    expect(t).toMatch(/`\/deploy` réel ne (le|les) (voit|retire) pas/);
  });

  // ⚠️ Mutation : retirer l'interdit, ou en éclater les éléments sur des
  // phrases différentes → rouge.
  it('une même phrase interdit git worktree remove sur un flow-a-blanc-* sans retrait préalable des liens', () => {
    const phrases = platir(sab).split(/(?<=[.:;])\s+/);
    const p = phrases.find((x) => x.includes('git worktree remove') && x.includes(A_BLANC_PREFIX));
    expect(p, 'phrase de l’interdit introuvable dans la section « Mode à blanc »').toBeDefined();
    expect(p).toContain('⛔');
    expect(p).toMatch(/sans avoir d'abord retiré ses liens/);
    expect(p).toContain('.next/node_modules');
  });
});

// SKILL-286, finding 1 de la gate : en mode snapshot, un run à blanc crée un
// worktree détaché de même nature qu'un `flow-deploy-*`, sous `A_BLANC_PREFIX`
// — et SANS verrou (D5) : rien ne le protège pendant ses minutes d'étapes.
// `/sync-all` le rebaserait (contenu changé sous les étapes, bilan attribué à
// un X qui n'est plus celui joué), `/worktree-clean` le proposerait à la
// suppression. L'exclusion des deux skills couvre donc ce préfixe aussi — lu
// dans `deploy.mjs`, jamais recopié.
describe('SKILL-286 — exclusion des snapshots `flow-a-blanc-*` dans /sync-all et /worktree-clean', () => {
  for (const [fichier, debut, fin] of [
    ['commands/sync-all.md', '## Étape 2', '## Étape 3'],
    ['commands/worktree-clean.md', '## Étape 1 ', '## Étape 1bis'],
  ]) {
    // ⚠️ Mutation : borner l'exclusion à `flow-deploy-*`, ou ne pas dire qu'il
    // s'agit du snapshot d'un `/deploy --a-blanc` → rouge.
    it(`${fichier} : l’étape de liste exclut aussi les worktrees ${A_BLANC_PREFIX}*`, () => {
      const t = platir(corps(sectionEntre(readNormalized(REPO_ROOT, fichier), debut, fin, fichier)));
      expect(t).toContain(`\`${A_BLANC_PREFIX}*\``);
      expect(t).toContain('/deploy --a-blanc');
    });
  }

  // ⚠️ Mutation : dire qu'un `/deploy` réel retire un reste `flow-a-blanc-*`,
  // ou taire qui le retire → rouge.
  it('commands/worktree-clean.md : un reste flow-a-blanc-* n’est retiré que par un /deploy --a-blanc suivant', () => {
    const fichier = 'commands/worktree-clean.md';
    const e1 = platir(corps(sectionEntre(readNormalized(REPO_ROOT, fichier), '## Étape 1 ', '## Étape 1bis', fichier)));
    expect(e1).toMatch(/`flow-a-blanc-\*`[^.]*n'est retiré que par un `\/deploy --a-blanc` suivant/);
    expect(e1).toMatch(/`\/deploy` réel ne le voit pas/);
  });

  // ⚠️ Mutation : soustraire un dossier `flow-a-blanc-*` absent de la liste git
  // à la classification ORPHELIN → rouge.
  it('commands/worktree-clean.md : un dossier flow-a-blanc-* absent de la liste git est ORPHELIN', () => {
    const fichier = 'commands/worktree-clean.md';
    const e1bis = platir(corps(sectionEntre(readNormalized(REPO_ROOT, fichier), '## Étape 1bis', '## Étape 2', fichier)));
    expect(e1bis).toMatch(/`flow-a-blanc-\*`[^.]*absent de la liste git[^.]*ORPHELIN/);
  });
});

describe('SKILL-183 — § Règles strictes : exception du code 10', () => {
  const regles = extractSection(raw, /^## Règles strictes/);

  // ⚠️ Mutation : retirer l'exception de la ligne d'exit → rouge.
  it('la ligne « Exit code non-zéro » nomme l’exception du code 10 de l’Étape 0.2', () => {
    expect(regles).not.toBeNull();
    const puces = regles.split(/\n(?=- )/);
    const puce = puces.find((p) => p.includes("Exit code non-zéro à n'importe quelle étape"));
    expect(puce, 'puce de la ligne d’exit introuvable').toBeDefined();
    const t = platir(puce);
    expect(t).toContain('`10`');
    expect(t).toContain('Étape 0.2');
    expect(t).toMatch(/pas un échec/);
  });

  // SKILL-286 (§ Portée 5, test 22) : l'exception est bornée au mode normal —
  // à blanc, le `10` est un arrêt. ⚠️ Mutation : retirer la borne → rouge.
  it('l’exception du code 10 est bornée au mode normal', () => {
    const puce = regles.split(/\n(?=- )/).find((p) => p.includes("Exit code non-zéro à n'importe quelle étape"));
    const t = platir(puce);
    expect(t).toMatch(/mode normal/);
    expect(t).toContain('--a-blanc');
  });
});
