// SKILL-184 — câblage de la délégation `flow.json` de `/send` dans
// `commands/send.md` et dans l'Étape 6.7 de `commands/sdd-run-ticket.md`
// (specs/skill-184.md, § Portée 5 et 6, § Tests).
//
// Tests de FORME, ancrés à la SECTION concernée et non au fichier entier : un
// `includes` sur tout le fichier passerait au vert dès qu'un mot apparaît
// n'importe où. Les codes que la section de délégation nomme sont comparés aux
// clés de `EXIT_CODES`, IMPORTÉ du script : une dérive d'un seul côté rougit.
//
// ⚠️ Convention D3 : chaque assertion porte en commentaire la MUTATION qui doit
// la faire rougir.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { readNormalized, platir, sectionEntre, extractSection, bashBlockContaining } from './helpers/prompt-blocks.js';
import { EXIT_CODES } from '../tools/flow/send.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEND_FILE = 'commands/send.md';
const SDD_FILE = 'commands/sdd-run-ticket.md';
const LOT_FILE = 'commands/sdd-run-lot.md';
// SKILL-233 : la section de délégation devient le corps du skill — le
// pipeline unique, toujours le script (specs/skill-233.md, D1).
const TITRE = '## Pipeline `send.mjs`';
const send = readNormalized(REPO_ROOT, SEND_FILE);
const sdd = readNormalized(REPO_ROOT, SDD_FILE);
const lot = readNormalized(REPO_ROOT, LOT_FILE);
const registre = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'tools', 'sdd', 'points-d-arret.json'), 'utf8'));

// Retire la ligne de titre : un titre ne doit pas satisfaire seul une assertion.
const corps = (s) => s.split('\n').slice(1).join('\n');

describe('SKILL-233 — send.md : un seul pipeline, le repli en prose supprimé', () => {
  // ⚠️ Mutation : réintroduire une étape du pipeline en prose → rouge.
  it('plus aucun titre `## Étape 0`, `## Étape 2`, `## Étape 3`, `## Étape 3.5`, `## Étape 4`, `## Étape 5`', () => {
    for (const titre of ['## Étape 0', '## Étape 2', '## Étape 3', '## Étape 3.5', '## Étape 4', '## Étape 5']) {
      expect(new RegExp(`^${titre.replace('.', '\\.')}\\b`, 'm').test(send), titre).toBe(false);
    }
    expect(send.match(/^### Étape 4\.[567]/gm)).toBeNull();
  });

  // ⚠️ Mutation : supprimer l'Étape 1 ou l'Étape 6, ou en ajouter une → rouge.
  it('les titres `## Étape` restants sont exactement 1 et 6', () => {
    expect(send.match(/^## Étape \S+/gm).map((x) => x.slice('## Étape '.length))).toEqual(['1', '6']);
  });

  // ⚠️ Mutation : laisser une commande de rebase ou de fast-forward en prose → rouge.
  it('aucune occurrence de `git rebase` ni de `merge --ff-only`', () => {
    expect(send).not.toContain('git rebase');
    expect(send).not.toContain('merge --ff-only');
  });

  // ⚠️ Mutation : laisser le bloc de commit de l'Étape 1 → rouge.
  it('l’Étape 1 ne commite plus elle-même : ni `git add -A` ni `git commit` en bloc bash', () => {
    const e1 = extractSection(send, /^## Étape 1\b/);
    expect(bashBlockContaining(e1, 'git add -A')).toBeNull();
    expect(bashBlockContaining(e1, 'git commit')).toBeNull();
  });
});

describe('SKILL-184 / SKILL-233 — send.md : section « Pipeline `send.mjs` »', () => {
  // ⚠️ Mutation : supprimer la section, ou la placer avant l'Étape 1 → rouge.
  it('placée entre l’Étape 1 et l’Étape 6', () => {
    const i1 = send.indexOf('## Étape 1');
    const iDel = send.indexOf(`${TITRE}\n`);
    const i6 = send.indexOf('## Étape 6');
    expect(i1).toBeGreaterThan(-1);
    expect(iDel, `${SEND_FILE} : titre « ${TITRE} » introuvable`).toBeGreaterThan(i1);
    expect(i6).toBeGreaterThan(iDel);
  });

  const s = corps(sectionEntre(send, TITRE, '## Étape 6', SEND_FILE));
  const t = platir(s);

  // ⚠️ Mutation : citer le script hors d'un bloc ```bash, ou le résoudre par
  // un chemin en dur → rouge.
  it('cite tools/flow/send.mjs résolu par homedir() dans un bloc ```bash', () => {
    const bloc = bashBlockContaining(s, "'flow','send.mjs'");
    expect(bloc, 'aucun bloc ```bash de la section ne résout le script').not.toBeNull();
    expect(bloc).toContain('homedir()');
    expect(s).toContain('tools/flow/send.mjs');
  });

  // ⚠️ Mutation : passer `--reverify` dans le bloc, ou retirer l'interdit → rouge.
  it('dit que `--reverify` n’y est jamais passé, et le bloc ne le passe pas', () => {
    expect(t).toMatch(/\*\*jamais\*\* `--reverify`/i);
    expect(t).toContain('/sdd-run-ticket');
    expect(bashBlockContaining(s, "'flow','send.mjs'")).not.toContain('--reverify');
  });

  // ⚠️ Mutation : dire flow.json lu dans le worktree envoyé → rouge.
  it('flow.json est lu dans le checkout principal, jamais dans le worktree envoyé', () => {
    expect(t).toContain('<chemin_main>');
    expect(t).toMatch(/jamais dans le worktree envoyé/);
  });

  // ⚠️ Mutation : retirer `run_in_background`, ou l'appel shell propre → rouge.
  it('lancement en `run_in_background: true`, dans son propre appel shell', () => {
    expect(t).toContain('run_in_background: true');
    expect(t).toContain('son propre appel shell');
  });

  // ⚠️ Mutation : composer le message sur arbre propre → rouge.
  it('le message est composé selon l’Étape 1 seulement si l’arbre est sale', () => {
    expect(t).toMatch(/Étape 1[^.]*\*\*seulement si\*\* l['’]arbre est sale/);
  });

  // ⚠️ Mutation : ajouter ou retirer un code dans la section, ou dans
  // `EXIT_CODES`, d'un seul côté → rouge.
  it('les codes nommés sont exactement les clés de EXIT_CODES', () => {
    const nommes = new Set();
    for (const m of s.matchAll(/`(\d+)`/g)) nommes.add(m[1]);
    expect([...nommes].sort()).toEqual(Object.keys(EXIT_CODES).sort());
  });

  const puce = (code) => {
    const lignes = s.split('\n');
    const i = lignes.findIndex((l) => new RegExp(`^\\s*- \`${code}\` →`).test(l));
    expect(i, `puce du code ${code} introuvable`).toBeGreaterThan(-1);
    let j = i + 1;
    while (j < lignes.length && /^\s{2,}\S/.test(lignes[j]) && !/^\s*- /.test(lignes[j])) j++;
    return platir(lignes.slice(i, j).join('\n'));
  };

  // ⚠️ Mutation : faire du `0` un arrêt sans l'Étape 6 → rouge.
  it('`0` → relayer puis l’Étape 6', () => {
    expect(puce(0)).toMatch(/relayer/);
    expect(puce(0)).toContain('Étape 6');
  });

  // SKILL-233 (D2) : le `10` est un arrêt, plus un repli.
  // ⚠️ Mutation : renvoyer le `10` vers un pipeline en prose → rouge.
  it('`10` → stopper, message du script relayé tel quel, pas d’Étape 0', () => {
    expect(puce(10)).toMatch(/\*\*stopper\*\*/);
    expect(puce(10)).toMatch(/relayer tel quel/);
    expect(puce(10)).toContain('commit');
    expect(puce(10)).not.toContain('Étape 0');
  });

  // ⚠️ Mutation : relancer sans borne, ou ne pas composer → rouge.
  it('`11` → composer le message (Étape 1), relancer une fois', () => {
    expect(puce(11)).toContain('Étape 1');
    expect(puce(11)).toMatch(/relancer une fois/);
  });

  // ⚠️ Mutation : traiter le `8` comme un échec d'intégration → rouge.
  it('`8` → relayer : le fast-forward est fait, pull --rebase depuis main', () => {
    expect(puce(8)).toMatch(/fast-forward est fait/);
    expect(puce(8)).toContain('git pull --rebase origin main');
  });

  // ⚠️ Mutation : relayer sans stopper, ou oublier le log du `3` → rouge.
  it('tout autre code → stopper, relayer, nommer le sens ; sur `3`, lire le log', () => {
    expect(t).toMatch(/tout autre code → \*\*stopper\*\*/);
    expect(t).toMatch(/sur `3`, lire le log/);
  });

  // Finding 1 de la gate de SKILL-184 : l'orchestrateur de /sdd-run-ticket ne
  // doit pas tomber sur ce lancement sans ses arguments de re-vérification.
  // ⚠️ Mutation : retirer la phrase qui exclut /sdd-run-ticket de la section → rouge.
  it('ne s’applique pas sous /sdd-run-ticket (Étape 6.7), qui lance le script lui-même', () => {
    const i = t.indexOf("Sous `/sdd-run-ticket` (son Étape 6.7), cette section ne s'applique pas");
    expect(i, 'phrase d’exclusion de /sdd-run-ticket introuvable').toBeGreaterThan(-1);
    const phrase = t.slice(i, i + 300);
    expect(phrase).toContain('`--reverify`');
    expect(phrase).not.toContain("l'Étape 0");
  });

  // SKILL-233 (D4) : le skill dit ce que le script saute sans package.json.
  // ⚠️ Mutation : retirer la mention → rouge.
  it('nomme le saut du préflight et de la cohérence sans `package.json`', () => {
    expect(t).toMatch(/sans `package\.json`/);
  });

  // Finding 3 de la gate : l'attente du script lancé en arrière-plan est une
  // fin de tour — formulée pour que le filet du registre l'attrape, et classée
  // `reprise-auto`. ⚠️ Mutation : revenir à « À la notification » → rouge.
  it('« Attendre la notification » du script, inventorié `reprise-auto`', () => {
    expect(s).toContain('**Attendre la notification**');
    const e = registre.points.find((p) => p.fichier === SEND_FILE && p.section === TITRE && p.nature === 'reprise-auto');
    expect(e, 'aucune entrée reprise-auto pour la section de délégation').toBeDefined();
    expect(e.locution).toContain('Attendre la notification');
  });
});

describe('SKILL-184 / SKILL-233 — send.md : § Règles strictes et ⚠️ de l’Étape 6', () => {
  const regles = extractSection(send, /^## Règles strictes/);
  const puces = regles.split(/\n(?=- )/);

  // SKILL-233 : les exceptions qui ne visaient que des étapes supprimées
  // tombent. ⚠️ Mutation : réintroduire la « Troisième exception » du `10`,
  // ou un renvoi vers une étape supprimée → rouge.
  it('plus d’exception du code 10, plus de renvoi vers les Étapes 0, 3, 3.5, 4, 4.5, 4.6, 4.7', () => {
    const t = platir(regles);
    expect(t).not.toMatch(/Troisième exception/);
    expect(t).not.toMatch(/Étapes? (0|3|3\.5|4|4\.5|4\.6|4\.7)\b/);
    expect(t).not.toMatch(/Étapes décisives/);
  });

  // ⚠️ Mutation : retirer l'exception `--reverify`, ou l'ouvrir à tout appelant → rouge.
  it('la puce des tests nomme `--reverify`, et seulement quand `/sdd-run-ticket` le passe', () => {
    const p = puces.find((x) => x.includes('lancer de tests'));
    expect(p, 'puce des tests introuvable').toBeDefined();
    const t = platir(p);
    expect(t).toContain('`--reverify`');
    expect(t).toMatch(/seulement quand `\/sdd-run-ticket` le passe/);
  });

  // ⚠️ Mutation : retirer la section du pipeline de l'énumération des arrêts,
  // ou y laisser une étape supprimée → rouge.
  it('le ⚠️ de l’Étape 6 n’énumère plus que les arrêts restants', () => {
    const e6 = extractSection(send, /^## Étape 6\b/);
    const para = platir(e6.split('\n\n').find((p) => p.startsWith("⚠️ Cette étape n'est atteinte")) ?? '');
    expect(para, '⚠️ de l’Étape 6 introuvable').not.toBe('');
    expect(para).toMatch(/Sur tout arrêt prescrit ailleurs[^.]*Pipeline `send\.mjs`/);
    expect(para).not.toMatch(/Étapes? (0|3|3\.5|4|4\.6|5)\b/);
  });
});

describe('SKILL-233 — sdd-run-ticket.md, Étape 1 : constat `--check-config` avant toute mutation', () => {
  const e1 = extractSection(sdd, /^## Étape 1 — /);
  const t = platir(e1);

  // ⚠️ Mutation : retirer le constat, ou le rendre non bloquant → rouge.
  it('l’Étape 1 lance `send.mjs --check-config` et s’arrête en anomalie sur un code non nul', () => {
    expect(t).toContain('--check-config');
    expect(t).toMatch(/\*\*anomalie\*\*/);
    expect(bashBlockContaining(e1, '--check-config')).not.toBeNull();
  });

  // ⚠️ Mutation : déplacer le constat après l'Étape 5.5 (statut `wip`) → rouge.
  it('le constat précède l’Étape 5.5', () => {
    expect(sdd.indexOf('--check-config')).toBeLessThan(sdd.indexOf('## Étape 5.5'));
  });
});

describe('SKILL-233 — sdd-run-lot.md, Étape 0 : constat `--check-config`', () => {
  const e0 = extractSection(lot, /^## Étape 0\b/);

  // ⚠️ Mutation : retirer la précondition → rouge.
  it('précondition `send.mjs --check-config` en anomalie, dans un bloc bash', () => {
    expect(bashBlockContaining(e0, '--check-config')).not.toBeNull();
    const i = e0.indexOf('--check-config');
    expect(e0.indexOf('**Préconditions')).toBeLessThan(i);
  });
});

// Finding 6 de la gate de SKILL-233 : le `/send` de l'Étape 2 (point 5) part
// du dépôt de la SESSION, que le constat de l'Étape 0 (dépôt cible) ne couvre
// pas quand les deux diffèrent — le dépôt réellement envoyé se constate au
// point 3, avec les autres contrôles, avant tout commit.
describe('SKILL-233 — sdd-run-lot.md, Étape 2 : constat `--check-config` du dépôt envoyé', () => {
  const e2 = extractSection(lot, /^## Étape 2 — /);
  const p3 = e2.slice(e2.indexOf('3. **La branche**'), e2.indexOf('4. **Le commit**'));

  // ⚠️ Mutation : retirer le constat du point 3, ou le jouer sur
  // `<RACINE_CIBLE>` → rouge.
  it('point 3, autre branche : `send.mjs --check-config` joué dans `<RACINE_DEPOT>`, dans un bloc bash', () => {
    expect(p3, 'point 3 introuvable').not.toBe('');
    const bloc = bashBlockContaining(p3, '--check-config');
    expect(bloc, 'aucun bloc bash du point 3 ne lance --check-config').not.toBeNull();
    expect(bloc).toContain('cd "<RACINE_DEPOT>"');
  });

  // ⚠️ Mutation : faire du code non nul autre chose qu'un arrêt sans commit → rouge.
  it('code non nul → anomalie, la passe s’arrête sans commiter', () => {
    const t = platir(p3);
    const i = t.indexOf('--check-config');
    expect(t.slice(i, i + 600)).toMatch(/Code non nul → \*\*anomalie\*\*, la passe s'arrête sans aucun commit/);
  });
});

describe('SKILL-233 — sdd-run-ticket.md, Étapes 6.2 et 6.6.6 : le fichier est garanti', () => {
  // ⚠️ Mutation : laisser la phrase du cas devenu impossible → rouge.
  it('6.2 ne dit plus « Sans flow.json, le dosage none reste tel quel »', () => {
    expect(platir(extractSection(sdd, /^## Étape 6\.2\b/))).not.toMatch(/Sans `flow\.json`, le dosage/);
  });

  // ⚠️ Mutation : garder « ou fichier absent » → rouge.
  it('6.6.6 : le code `10` de verify.mjs ne porte plus « ou fichier absent »', () => {
    const t = platir(extractSection(sdd, /^## Étape 6\.6\.6\b/));
    expect(t).toMatch(/`10` \(pas de clé `verify`\) →/);
    expect(t).not.toMatch(/ou fichier absent/);
  });

  // Finding 5 de la gate : le `test -f` n'est plus une condition toujours
  // vraie sans branche « faux » — son échec (fichier retiré de `main` depuis
  // l'Étape 1) est une anomalie, et 6.2 ne laisse plus croire qu'un cycle
  // `none` peut sauter la vérification déclarée.
  // ⚠️ Mutation : retirer la conduite de l'échec, ou rétablir « ou si aucun
  // ne s'applique » → rouge.
  it('6.6.6 : `test -f` en échec → anomalie, STOP ; 6.2 : le second détour a toujours lieu', () => {
    const t = platir(extractSection(sdd, /^## Étape 6\.6\.6\b/));
    expect(t).toMatch(/S'il échoue[^.]*depuis le constat de l'Étape 1[^.]*\*\*anomalie\*\*, STOP/);
    const n = platir(extractSection(sdd, /^## Étape 6\.2\b/));
    expect(n).not.toMatch(/ou si aucun ne s'applique/);
    expect(n).toMatch(/passe \*\*toujours\*\* par le paragraphe « Vérification déclarée »/);
  });
});

describe('SKILL-184 / SKILL-233 — sdd-run-ticket.md, Étape 6.7 : toujours `send.mjs`', () => {
  const s = corps(sectionEntre(sdd, '## Étape 6.7', '## Étape 6.8', SDD_FILE));
  const t = platir(s);

  // ⚠️ Mutation : retirer l'un des jetons du lancement → rouge.
  it('cite send.mjs (par homedir()), --reverify, --verified-sha, SHA_FINAL, run_in_background', () => {
    for (const jeton of ['send.mjs', 'homedir()', '--reverify', '--verified-sha', '`SHA_FINAL`', 'run_in_background: true']) {
      expect(t, jeton).toContain(jeton);
    }
  });

  // SKILL-233 (D5) : plus de chemin manuel ni de repli sur `10`.
  // ⚠️ Mutation : réintroduire le chemin manuel → rouge.
  it('ne contient plus « chemin actuel » ni « une par une »', () => {
    expect(t).not.toMatch(/chemin actuel/);
    expect(t).not.toMatch(/une par une/);
  });

  // ⚠️ Mutation : retirer l'un des deux cas `--reverify` → rouge.
  it('`--reverify` : les entrées de `verify` d’abord, sinon les commandes de 6.6.6 quand toutes sont des scripts npm', () => {
    expect(t).toMatch(/entrée de `verify`/);
    expect(t).toMatch(/6\.6\.6 est un script npm/);
    expect(t.indexOf('entrée de `verify`')).toBeLessThan(t.indexOf('6.6.6 est un script npm'));
  });

  // ⚠️ Mutation : faire de ce cas une anomalie, ou taire les commandes non
  // rejouées → rouge.
  it('ni `verify` ni tous scripts npm → lancement sans `--reverify`, commandes non rejouées nommées à l’Étape 7', () => {
    const i = t.indexOf('ni `verify` ni tous scripts npm');
    expect(i, 'cas « ni verify ni tous scripts npm » introuvable').toBeGreaterThan(-1);
    const cas = t.slice(i, i + 500);
    expect(cas).toMatch(/\*\*sans\*\* `--reverify`/);
    expect(cas).toMatch(/non rejouées/);
    expect(cas).toContain('Étape 7');
  });

  // Finding 2 de la gate : sans `package.json` (D4), le script saute AUSSI la
  // cohérence — rien n'est rejoué après le rebase, et l'Étape 7 le dit.
  // ⚠️ Mutation : revenir à « seule la cohérence du script l'est » sans la
  // réserve `package.json` → rouge.
  it('cas 3 et dosage `none` : sans `package.json`, aucun rejeu après rebase, dit à l’Étape 7', () => {
    const i = t.indexOf('ni `verify` ni tous scripts npm');
    const cas = t.slice(i, t.indexOf('Quand aucun SHA vérifié'));
    expect(cas).toMatch(/sans `package\.json`[^.]*\*\*rien\*\* n'est rejoué après le rebase/);
    const j = t.search(/aucun SHA vérifié/i);
    expect(t.slice(j, j + 500)).toMatch(/sans `package\.json`[^.]*\*\*rien\*\* n'est rejoué/);
    expect(t).not.toMatch(/seule la cohérence du script l'est\./);
    expect(platir(extractSection(sdd, /^## Étape 7\b/))).toMatch(/non rejouées[^.]*cohérence/);
  });

  // Dosage `none` (SKILL-191) : aucun SHA vérifié → aucun `--reverify`.
  // ⚠️ Mutation : exiger `--reverify` sans SHA vérifié → rouge.
  it('aucun SHA vérifié (dosage `none`) → lancement sans `--reverify`', () => {
    expect(t).toMatch(/aucun SHA vérifié[^.;]*dosage `none`/i);
    const i = t.search(/aucun SHA vérifié/i);
    expect(t.slice(i, i + 400)).toMatch(/\*\*sans\*\* `--reverify`/);
  });

  // ⚠️ Mutation : retirer la conduite d'un des trois codes → rouge.
  it('conduite pour `0`, `7` et `8`', () => {
    expect(t).toMatch(/`0` → 6\.8 avec `SHA_FINAL`/);
    expect(t).toMatch(/`8` → 6\.8 avec `SHA_FINAL`[^;]*Étape 7/);
    expect(t).toMatch(/`7` → \*\*anomalie\*\*, STOP, ticket `wip`/);
  });

  // ⚠️ Mutation : laisser le constat « après le rebase » à l'orchestrateur en
  // plus du script, ou relever `<sha_final>` ailleurs → rouge.
  it('la re-vérification du script EST le constat après rebase, `<sha_final>` = la ligne SHA_FINAL', () => {
    expect(t).toMatch(/re-vérification \*\*est\*\* le constat/);
    expect(t).toMatch(/`<sha_final>` est la valeur de sa ligne `SHA_FINAL`/);
  });

  // ⚠️ Mutation : laisser la sous-section des commandes jouées à la main → rouge.
  it('plus de sous-section « constat APRÈS le rebase » jouée à la main', () => {
    expect(s).not.toMatch(/^### Le constat de la suite complète APRÈS le rebase/m);
  });

  // ⚠️ Mutation : retirer la mention du récap de l'Étape 7 → rouge.
  it('le récap de l’Étape 7 porte les commandes non rejouées après le rebase', () => {
    const e7 = extractSection(sdd, /^## Étape 7\b/);
    expect(e7).toMatch(/non rejouées/);
  });

  // Finding 3 de la gate. ⚠️ Mutation : revenir à « À la notification » → rouge.
  it('« Attends sa notification » du script, inventorié `reprise-auto`', () => {
    expect(t).toContain('Attends sa notification');
    const e = registre.points.find(
      (p) => p.fichier === SDD_FILE && p.section === '## Étape 6.7 — Intégration' && p.nature === 'reprise-auto'
    );
    expect(e, 'aucune entrée reprise-auto pour l’Étape 6.7').toBeDefined();
    expect(e.locution).toContain('Attends sa notification');
  });
});

describe('SKILL-184 — l’attente d’une COMMANDE lancée en arrière-plan est une fin de tour admise (finding 3)', () => {
  // SKILL-236 : l'item `run_in_background` est passé de 3 à 2 (la gate de
  // l'Étape 5 a quitté la liste fermée).
  // ⚠️ Mutation : ramener l'item 2 aux seuls agents → rouge.
  it('sdd-run-ticket.md, § Règles strictes, item 2 : agent ou commande, Étape 6.7 nommée', () => {
    const regles = extractSection(sdd, /^## Règles strictes/);
    const debut = regles.indexOf('2. **`run_in_background: true`**');
    const fin = regles.indexOf('3. un **STOP**');
    expect(debut, 'item 2 introuvable').toBeGreaterThan(-1);
    expect(fin, 'item 3 introuvable après l’item 2').toBeGreaterThan(debut);
    const item = platir(regles.slice(debut, fin));
    expect(item).toMatch(/d'un agent ou d'une commande lancés avec ce drapeau/);
    expect(item).toContain('Étape 6.7');
  });

  // ⚠️ Mutation : ramener l'une des deux clauses de sdd-run-lot.md aux seuls agents → rouge.
  it('sdd-run-lot.md : § Ce qui interrompt la passe et § Où le tour se termine admettent la commande', () => {
    const interrompt = platir(extractSection(lot, /^## Ce qui interrompt la passe/));
    expect(interrompt).toMatch(/attentes de notification d'un agent ou d'une commande lancés en `run_in_background: true`/);
    const fins = platir(extractSection(lot, /^## Où le tour se termine/));
    expect(fins).toMatch(/1\. une attente `reprise-auto` d'un maillon — la notification d'un agent ou d'une commande lancés en/);
  });

  // ⚠️ Mutation : ramener le prédicat `reprise-auto` aux seuls agents → rouge.
  it('le prédicat `reprise-auto` du registre couvre la commande', () => {
    const n = registre.natures.find((x) => x.id === 'reprise-auto');
    expect(n.predicat).toMatch(/d'un agent ou d'une commande lancés en arrière-plan/);
  });
});
