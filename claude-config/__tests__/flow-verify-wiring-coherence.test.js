// SKILL-185 — câblage de la vérification déclarée (`tools/flow/verify.mjs`)
// dans les Étapes 6.6.6 et 6.7 de `commands/sdd-run-ticket.md`
// (specs/skill-185.md, § Portée 3 et 4, § Tests).
//
// Tests de FORME, ancrés à la SECTION concernée et non au fichier entier : un
// `includes` sur tout le fichier passerait au vert dès qu'un mot apparaît
// n'importe où. Les codes que l'Étape 6.6.6 nomme sont comparés aux clés de
// `EXIT_CODES`, IMPORTÉ du script : une dérive d'un seul côté rougit.
//
// ⚠️ Convention D3 : chaque assertion porte en commentaire la MUTATION qui doit
// la faire rougir.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { readNormalized, platir, sectionEntre } from './helpers/prompt-blocks.js';
import { EXIT_CODES } from '../tools/flow/verify.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SDD_FILE = 'commands/sdd-run-ticket.md';
const sdd = readNormalized(REPO_ROOT, SDD_FILE);
const registre = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'tools', 'sdd', 'points-d-arret.json'), 'utf8'));

const TITRE_666 = "## Étape 6.6.6 — Constat de la suite complète (avant l'Étape 6.7)";
const TITRE_67 = '## Étape 6.7';
const SOUS_REBASE = '### Le constat de la suite complète APRÈS le rebase de `/send`';
const SOUS_SHA_FINAL = '### Le `<sha_final>` se relève APRÈS le rebase';
const DEBUT_VERIF = '**Vérification déclarée (SKILL-185).**';

// Retire la ligne de titre : un titre ne doit pas satisfaire seul une assertion.
const corps = (s) => s.split('\n').slice(1).join('\n');

describe('SKILL-185 — sdd-run-ticket.md, Étape 6.6.6 : la vérification déclarée', () => {
  const s = corps(sectionEntre(sdd, TITRE_666, TITRE_67, SDD_FILE));
  const t = platir(s);
  // Le paragraphe de la vérification déclarée, jusqu'aux branches actuelles —
  // sa ligne d'ouverture (le libellé en gras) retirée, comme un titre.
  const v = corps(sectionEntre(s, DEBUT_VERIF, 'Le SHA **vérifié** est', SDD_FILE));
  const tv = platir(v);

  // ⚠️ Mutation : placer la vérification déclarée APRÈS les trois branches
  // actuelles (lue trop tard), ou la retirer → rouge.
  it('vient avant les trois branches actuelles', () => {
    expect(s.indexOf(DEBUT_VERIF)).toBeGreaterThan(-1);
    expect(s.indexOf('Trois branches')).toBeGreaterThan(s.indexOf(DEBUT_VERIF));
  });

  // ⚠️ Mutation : retirer l'un des jetons du lancement → rouge.
  it('cite verify.mjs (par homedir()), --config-root, --cwd, run_in_background: true', () => {
    for (const jeton of ['verify.mjs', 'homedir()', '--config-root', '--cwd', 'run_in_background: true', 'son propre appel shell']) {
      expect(tv, jeton).toContain(jeton);
    }
  });

  // ⚠️ Mutation : passer le worktree en --config-root (la liste lue dans la
  // branche jugée), ou résoudre le checkout principal autrement → rouge.
  // SKILL-278 (D0) : le critère est celui de `mainWorktree` (`send.mjs`),
  // l'entrée `branch refs/heads/main` — plus la 1re entrée, qui ferait lire à
  // `verify.mjs` un autre `flow.json` que `send.mjs` (finding 1 de sa gate).
  it('--config-root = le checkout principal (entrée `branch refs/heads/main` de `git -C "<racine_cible>" worktree list --porcelain`), --cwd = le worktree', () => {
    expect(tv).toContain('--config-root "<checkout_principal>" --cwd "<WORKTREE_IMPL>"');
    expect(tv).toContain('git -C "<racine_cible>" worktree list --porcelain');
    expect(tv).toContain('`branch refs/heads/main`');
    expect(tv).not.toMatch(/première entrée/);
    expect(tv).toMatch(/jamais dans le worktree/);
  });

  // ⚠️ Mutation : ne lancer le script que si la ligne du correcteur manque → rouge.
  it('lancé **toujours**, quelle que soit la ligne `Suite complète` du correcteur', () => {
    expect(tv).toMatch(/lance \*\*toujours\*\*/);
    expect(tv).toMatch(/quelle que soit la ligne `Suite complète` du correcteur/);
  });

  // ⚠️ Mutation : retirer la phrase, ou y faire lire la ligne du correcteur → rouge.
  it('dit que la ligne du correcteur n’est pas lue quand `verify` existe', () => {
    expect(tv).toMatch(/Quand `verify` existe, la ligne `Suite complète` du correcteur n'est\s+pas lue/);
  });

  // ⚠️ Mutation : ajouter ou retirer un code dans la section, ou dans
  // `EXIT_CODES`, d'un seul côté → rouge.
  it('les codes nommés sont exactement les clés de EXIT_CODES', () => {
    const nommes = new Set();
    for (const m of s.matchAll(/`(\d+)`/g)) nommes.add(m[1]);
    expect([...nommes].sort()).toEqual(Object.keys(EXIT_CODES).sort());
  });

  // La puce de conduite qui nomme `code` avant sa flèche.
  const puces = v.split(/\n(?=- )/).filter((p) => p.startsWith('- '));
  const puce = (code, filtre = () => true) => {
    const p = puces.filter((x) => {
      const avant = x.split('→')[0];
      return new RegExp(`\`${code}\``).test(avant) && filtre(x);
    });
    expect(p.length, `puce du code ${code} : ${p.length} trouvée(s)`).toBe(1);
    return platir(p[0]);
  };

  // ⚠️ Mutation : aller en 6.7 sur un `0` sans comparer `VERIFIED` au HEAD → rouge.
  it('`0` avec `VERIFIED` égal au HEAD → 6.7 ; différent → anomalie, STOP', () => {
    expect(puce(0, (x) => x.includes('égal au HEAD'))).toMatch(/`0` avec `VERIFIED <sha>` égal au HEAD[^→]*→[^;]*6\.7/);
    expect(puce(0, (x) => x.includes('différent du HEAD'))).toMatch(
      /`0` avec `VERIFIED` différent du HEAD → \*\*anomalie\*\*, STOP/
    );
  });

  // ⚠️ Mutation : traiter le `3` autrement que le rouge actuel → rouge.
  it('`3` → anomalie, conduite actuelle du rouge', () => {
    expect(puce(3)).toMatch(/`3` → \*\*anomalie\*\*/);
    expect(puce(3)).toMatch(/branche « rouge »/);
  });

  // ⚠️ Mutation : installer, ou relancer, sur un `9` → rouge.
  it('`9` → STOP, motif « environnement du worktree »', () => {
    expect(puce(9)).toMatch(/`9` → STOP, motif « environnement du worktree »/);
  });

  // ⚠️ Mutation : ranger `2`, `6`, `7` ou un code hors table ailleurs qu'en STOP → rouge.
  it('`2`, `6`, `7`, tout code hors table → STOP, relayés', () => {
    for (const c of [2, 6, 7]) expect(puce(c)).toMatch(/`2`, `6`, `7`, ou tout code hors table → STOP/);
    expect(puce(2)).toMatch(/relay/);
  });

  // ⚠️ Mutation : faire du `10` un arrêt → rouge.
  it('`10` → les branches actuelles de 6.6.6', () => {
    expect(puce(10)).toMatch(/`10`[^→]*→ les trois branches ci-dessous/);
  });

  // ⚠️ Mutation : revenir à « À la notification » (hors filet) → rouge.
  it('« Attends sa notification » du script, inventorié `reprise-auto`', () => {
    expect(tv).toContain('Attends sa notification');
    const e = registre.points.find((p) => p.fichier === SDD_FILE && p.section === TITRE_666 && p.nature === 'reprise-auto');
    expect(e, 'aucune entrée reprise-auto pour l’Étape 6.6.6').toBeDefined();
    expect(e.locution).toContain('Attends sa notification');
  });

  // SKILL-233 : le fichier est garanti par le constat `--check-config` de
  // l'Étape 1 — le code `10` de verify.mjs ne veut plus dire que « pas de
  // `verify` ». ⚠️ Mutation : réintroduire « ou fichier absent » → rouge.
  it('`10` = pas de clé `verify` seulement — le fichier est garanti (SKILL-233)', () => {
    expect(t).toContain('test -f "<checkout_principal>/.claude/flow.json"');
    expect(puce(10)).not.toMatch(/fichier absent/);
  });
});

// SKILL-233 (D5) : l'Étape 6.7 lance toujours `send.mjs` ; `verify` y passe en
// PREMIER cas de `--reverify`. Le rejeu « après le rebase de `/send` » joué à
// la main (et son `verify.mjs` hors délégation `send`) est supprimé avec la
// sous-section : la re-vérification sous verrou de send.mjs le garde
// (flow-send-coherence, « rebase qui change HEAD → re-vérification sur le SHA
// rebasé ; rouge → 7 », « deux tours … re-vérifié à chaque nouveau SHA »).
describe('SKILL-185 / SKILL-233 — sdd-run-ticket.md, Étape 6.7 : `verify` d’abord', () => {
  const s = corps(sectionEntre(sdd, TITRE_67, '## Étape 6.8', SDD_FILE));
  const t = platir(s);

  // ⚠️ Mutation : cumuler les deux cas (exiger encore des commandes en scripts
  // npm quand `verify` existe) → rouge.
  it('avec `verify`, `--reverify` ne dépend pas de la forme des commandes du CLAUDE.md : premier cas', () => {
    expect(t).toMatch(/1\. le `\.claude\/flow\.json` du checkout principal porte `verify` \(SKILL-185\)/);
    expect(t.indexOf('porte `verify`')).toBeLessThan(t.indexOf('6.6.6 est un script npm'));
  });

  // ⚠️ Mutation : passer les commandes du CLAUDE.md en --reverify, ou le SHA
  // du correcteur en --verified-sha → rouge.
  it('`--reverify` reçoit la liste `verify`, `--verified-sha` la valeur de `VERIFIED`', () => {
    expect(t).toMatch(/un `--reverify` par entrée de `verify`, dans l'ordre/);
    expect(t).toMatch(/`--verified-sha` la valeur de `VERIFIED`/);
  });

  // ⚠️ Mutation : réintroduire la sous-section du rejeu à la main → rouge.
  it('plus de sous-section « après le rebase de `/send` », ni de rejeu `verify.mjs` hors `send`', () => {
    expect(sdd).not.toContain(SOUS_REBASE);
    expect(sdd).not.toContain(SOUS_SHA_FINAL);
    expect(t).not.toMatch(/sans délégation `send`/);
    expect(registre.points.some((p) => p.section.startsWith(SOUS_REBASE))).toBe(false);
  });

  // Finding 4 de la gate de SKILL-233 : l'en-tête de verify.mjs ne nomme plus
  // l'appelant supprimé (le rejeu après rebase de l'Étape 6.7).
  // ⚠️ Mutation : rétablir « par le rejeu après rebase de son Étape 6.7 » → rouge.
  it('l’en-tête de verify.mjs ne nomme que l’Étape 6.6.6 comme appelant', () => {
    const src = fs.readFileSync(path.join(REPO_ROOT, 'tools', 'flow', 'verify.mjs'), 'utf8');
    const entete = src
      .split(/\r?\n/)
      .filter((l) => l.startsWith('//'))
      .map((l) => l.replace(/^\/\/\s?/, ''))
      .join(' ')
      .replace(/\s+/g, ' ');
    expect(entete).not.toMatch(/rejeu après rebase de son Étape 6\.7/);
    expect(entete).toMatch(/Lancé par l'Étape 6\.6\.6 de `commands\/sdd-run-ticket\.md`, seul appelant/);
  });
});

// SKILL-191 — le dosage `review: none` passe par l'Étape 6.6.6 quand
// `flow.json` porte `verify` (specs/skill-191.md, § Portée 1 et 2, § Tests).
describe('SKILL-191 — sdd-run-ticket.md : le dosage `none` et la vérification déclarée', () => {
  // Les tranches passent par `corps(…)` (titre/ouverture retirés, F5).
  const none = corps(sectionEntre(sdd, 'Si le dosage vaut `none`', '⚠️ **En dosage `none`, le champ `dirty`', SDD_FILE));
  const tn = platir(none);
  const s = corps(sectionEntre(sdd, TITRE_666, TITRE_67, SDD_FILE));
  const t = platir(s);

  // ⚠️ Mutation : retirer le second détour (flow.json → 6.6.6) du paragraphe
  // `none` de l'Étape 6.2 → rouge.
  it('6.2, dosage `none` : si `flow.json` existe dans le checkout principal, le cycle passe par la « Vérification déclarée » de 6.6.6', () => {
    expect(tn).toContain('test -f "<checkout_principal>/.claude/flow.json"');
    expect(tn).toContain('git -C "<racine_cible>" worktree list --porcelain');
    expect(tn).toMatch(/Vérification déclarée.{0,80}Étape 6\.6\.6/);
    // SKILL-233 : le cas « sans flow.json » est devenu impossible (constat de
    // l'Étape 1). ⚠️ Mutation : laisser la phrase → rouge.
    expect(tn).not.toMatch(/Sans `flow\.json`, le dosage `none` reste tel quel/);
  });

  // ⚠️ Mutation : retirer la nuance « en dosage `none`, le code `10` mène
  // directement à l'Étape 6.7 » de 6.6.6 → rouge.
  it('6.6.6 : en dosage `none`, le code `10` mène directement à l\'Étape 6.7', () => {
    expect(t).toMatch(/En dosage `none` sans escalade de première passe, le code `10` mène directement à l'Étape 6\.7/);
    expect(t).toContain('les trois branches ci-dessous');
  });

  // Finding 1 de la gate : le détour d'escalade (6.6.5 → 6.6.6) reste inchangé —
  // le commit d'escalade déplace le HEAD, le code `10` y garde les trois branches.
  // ⚠️ Mutation : retirer la réserve « avec escalade » → rouge.
  it('6.6.6 : avec une escalade de première passe, le code `10` garde les trois branches', () => {
    expect(t).toMatch(/Avec une escalade de première passe \(détour de l'Étape 6\.2 par 6\.6\.5\), les trois branches ci-dessous/);
  });

  // Findings 2 et 3 : le « Sinon » d'origine ne se rattache plus au second
  // détour, et « ce détour borné » désigne le détour par 6.6.5.
  // ⚠️ Mutation : réintroduire « Sinon, va directement » ou « Ce détour reste borné » → rouge.
  it('6.2, dosage `none` : ni « Sinon, va directement » ni « Ce détour reste borné » ambigus', () => {
    expect(tn).not.toMatch(/Sinon, va directement/);
    expect(tn).not.toMatch(/Ce détour reste borné/);
    expect(tn).toMatch(/Le détour par 6\.6\.5 reste borné à cette SECONDE source/);
  });
});
