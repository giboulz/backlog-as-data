// Cohérence du skill `/sdd-run-lot` — SKILL-153 (specs/skill-153.md, § Tests,
// cas L1 à L14) ; SKILL-157 (specs/skill-157.md, § Tests : L11 modifié, cas
// L19 à L22 — le contrôle des dépendances de l'Étape 2.5).
//
// Ce fichier est nommé d'après son SUJET — le verbe de chaînage séquentiel
// `/sdd-run-lot`, qui INVOQUE `/mature`, `/send` et `/sdd-run-ticket` —, jamais
// d'après le ticket qui le crée : le prochain ticket qui touche ce verbe écrira
// ici.
//
// ⛔ Ce qu'il n'est PAS :
//   - un test de forme générique sur `commands/**` —
//     `commands-shape-coherence.test.js` balaie tout le dossier (F1, F2, F3,
//     R1, D2) et `commands/sdd-run-lot.md` y entre de lui-même (`SCAN_DIRS`
//     contient `commands`) ;
//   - un test de l'inventaire des points d'arrêt — `points-d-arret-coherence
//     .test.js` en garde la forme et la couverture (le nouveau fichier est dans
//     son `PERIMETRE_MINIMAL`). Ici, seul L9 lit la donnée, pour dire que le
//     skill est bien dans son périmètre.
//
// ⚠️ Limite déclarée (§ Tests de la spec) : ce sont des tests de PRÉSENCE de
// règle, comme tous les tests de contenu de ce dépôt. Qu'une passe enchaîne
// réellement ses maillons dans le même message n'est constaté par aucun d'eux
// — c'est la vérification hors suite de la spec (§ Vérification), et la
// justesse sémantique relève de la revue `deep`. De même pour L19 à L22
// (SKILL-157) : qu'une passe pose réellement la question des dépendances au
// bon moment — après la maturation, avant le premier cycle — n'est constaté
// par aucun d'eux.
//
// Chaque `it()` nomme sa mutation-témoin en commentaire — la retouche du
// fichier lu qui doit le faire rougir, rejouée (Edit temporaire → rouge
// constaté → retour).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
// ⛔ Lecture normalisée, découpe de section et aplatissement : le registre
// PARTAGÉ, jamais recopié (en-tête de `helpers/prompt-blocks.js`).
import { readNormalized, extractSection, platir } from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const SKILL = 'commands/sdd-run-lot.md';
const INVENTAIRE = 'tools/sdd/points-d-arret.json';

// Les attentes sont déclarées ICI, en dur — jamais relues du fichier gardé.
const TITRE_ARGUMENTS = /^## Arguments\s*$/;
const TITRE_ETAPE_RESOLUTION = /^## Étape 0 — /;
const TITRE_ETAPE_MATURE = /^## Étape 1 — /;
const TITRE_ETAPE_MAIN = /^## Étape 2 — /;
const TITRE_ETAPE_DEPENDANCES = /^## Étape 2\.5 — /;
const TITRE_ETAPE_CYCLES = /^## Étape 3 — /;
const TITRE_INTERRUPTIONS = /^## Ce qui interrompt la passe\s*$/;
const TITRE_FINS_DE_TOUR = /^## Où le tour se termine — liste fermée\s*$/;
const TITRE_COMPACTION = /^## Compaction — /;
const TITRE_NOTIFICATION = /^## Notification\s*$/;
const TITRE_RECAP = /^## Récap final\s*$/;

// Lecture TOLÉRANTE à l'absence : c'est L1 qui doit rougir en nommant le
// fichier manquant, pas la collecte de vitest sur un ENOENT.
function lire(rel) {
  return fs.existsSync(path.join(REPO_ROOT, rel)) ? readNormalized(REPO_ROOT, rel) : '';
}

// Le corps d'une section `##` (titre exclu). Un titre introuvable est un rouge
// EXPLICITE, jamais une chaîne vide qui passerait les `includes` négatifs.
function section(titreRe) {
  const corps = extractSection(lire(SKILL), titreRe);
  expect(corps, `${SKILL} : aucune section dont le titre matche ${titreRe}.`).not.toBeNull();
  return corps;
}

describe(`${SKILL} — le skill de chaînage séquentiel (SKILL-153)`, () => {
  // ⚠️ Mutation témoin : remplacer la ligne 1 par `# /sdd-run-batch …` → rouge ;
  // et, séparément, retirer `[--repo <chemin>]` de la ligne d'usage → rouge.
  it('L1 — le fichier existe, sa ligne 1 est `# /sdd-run-lot …`, et § Arguments porte la ligne d’usage', () => {
    expect(fs.existsSync(path.join(REPO_ROOT, SKILL)), `${SKILL} est absent du dépôt.`).toBe(true);
    const premiere = lire(SKILL).split('\n')[0];
    expect(premiere, 'la ligne 1 est la description de déclenchement du skill').toMatch(/^# \/sdd-run-lot /);
    const args = section(TITRE_ARGUMENTS);
    expect(args, '§ Arguments : ligne d’usage attendue').toContain('✗ Usage : /sdd-run-lot <ID...> [--repo <chemin>]');
    expect(platir(args), '§ Arguments : le message d’usage est rendu sur zéro id').toMatch(/aucun id/i);
  });

  // ⚠️ Mutation témoin : remplacer « par l'outil `Skill` » par « de mémoire »
  // dans la phrase de D1 → rouge.
  it('L2 — il nomme les trois maillons et prescrit l’outil `Skill` pour les invoquer', () => {
    const plat = platir(lire(SKILL));
    for (const maillon of ['/mature', '/sdd-run-ticket', '/send']) {
      expect(plat, `${SKILL} ne nomme pas le maillon ${maillon}`).toContain(maillon);
    }
    expect(plat, 'D1 : chaque maillon est invoqué par l’outil `Skill`').toMatch(
      /Chaque maillon est invoqué par l'outil `Skill`, jamais exécuté de mémoire/
    );
  });

  // ⚠️ Mutation témoin : ajouter une ligne `Procéder ? (oui / non)` dans
  // § Étape 0 → rouge.
  it('L3 — aucune ligne ne porte `Procéder ?` : la passe n’a pas de barrière propre', () => {
    const lignes = lire(SKILL)
      .split('\n')
      .map((l, i) => ({ n: i + 1, l }))
      .filter(({ l }) => /procéder\s*\?/i.test(l));
    expect(lignes.map(({ n, l }) => `${SKILL}:${n} — ${l.trim()}`), 'une question de barrière dans la passe').toEqual([]);
  });

  // ⚠️ Mutation témoin : remplacer `docs(<IDS_LOT>): maturation` par
  // `feat(<IDS_LOT>): maturation` → rouge ; et, séparément, retirer `--only`
  // de la commande de commit → rouge.
  it('L4 — D3 : commit de maturation en `docs(`, `feat`/`fix` interdits au motif du hook `merge`, `--only` prescrit', () => {
    const etape = section(TITRE_ETAPE_MAIN);
    const plat = platir(etape);
    expect(etape, 'le type `docs(` du commit de maturation').toMatch(/commit --only -m "docs\(<IDS_LOT>\): maturation"/);
    expect(plat, '`feat`/`fix` nommés comme interdits').toMatch(/\*\*jamais\*\* `feat`\/`fix`/);
    expect(plat, 'le motif : le hook `merge` de `/send` promeut les `feat`/`fix`').toMatch(/hook `merge`/);
    expect(plat, 'le motif cite son domicile').toContain('commands/send.md');
  });

  // ⚠️ Mutation témoin : remplacer « **avant et après** » par « après » dans
  // § Ce qui interrompt la passe → rouge.
  it('L5 — D4 : `reprise-auto`, `escalations`, et la lecture « avant et après » chaque cycle', () => {
    const plat = platir(section(TITRE_INTERRUPTIONS));
    expect(plat).toContain('`reprise-auto`');
    expect(plat).toContain('escalations');
    expect(plat, 'la liste des escalades est lue avant ET après le cycle').toMatch(/\*\*avant et après\*\*/);
  });

  // ⚠️ Mutation témoin : écrire « au plus 5 tickets » dans § Compaction →
  // rouge ; et, séparément, retirer `isCompactSummary` → rouge ; et,
  // séparément, supprimer la phrase de renvoi de § Compaction (« La taille
  // d'une vague n'est pas ce skill … n'écrit aucun nombre ») → rouge. Le
  // renvoi se cherche dans § Compaction, pas dans le fichier entier : la
  // locution figure aussi dans le paragraphe de D1 (risque du checkout live),
  // qui la gardait verte sans le renvoi de D5 (finding 7 de la gate).
  it('L6 — D5 : la compaction et `isCompactSummary` ; aucun nombre de tickets ; renvoi à la Doctrine de frontière de session', () => {
    const tout = lire(SKILL);
    const compaction = platir(section(TITRE_COMPACTION));
    expect(compaction).toMatch(/compaction/i);
    expect(compaction).toContain('isCompactSummary');
    expect(compaction, 'le marqueur du résumé est cité').toContain('This session is being continued from a previous conversation');
    const nombres = tout
      .split('\n')
      .map((l, i) => ({ n: i + 1, l }))
      .filter(({ l }) => /\d\s*(?:[–-]|à)?\s*\d*\s+tickets?\b/.test(l));
    expect(
      nombres.map(({ n, l }) => `${SKILL}:${n} — ${l.trim()}`),
      'D5 : la taille de vague relève de /sdd-run-ticket — ce skill n’écrit aucun nombre de tickets'
    ).toEqual([]);
    expect(compaction, 'D5 : § Compaction renvoie la taille de vague à son domicile').toContain(
      'Doctrine de frontière de session'
    );
  });

  // ⚠️ Mutation témoin : remplacer « relus dans le checkout principal » par
  // « relus dans la conversation » dans § Compaction → rouge.
  it('L7 — D5 : la ligne de reprise dérive les ids restants des statuts relus dans le checkout principal', () => {
    const compaction = platir(section(TITRE_COMPACTION));
    expect(compaction).toContain('ligne de reprise');
    expect(compaction).toMatch(/`\/sdd-run-lot <IDS_RESTANTS>`/);
    expect(compaction, 'ids restants dérivés des statuts').toMatch(/statuts relus dans le checkout principal/);
    expect(platir(section(TITRE_ETAPE_RESOLUTION)), 'checkout principal = première entrée de `worktree list`').toMatch(
      /worktree list/
    );
  });

  // ⚠️ Mutation témoin : retirer « jamais un arrêt » de § Notification → rouge.
  it('L8 — D6 : `PushNotification`, confort et jamais un arrêt', () => {
    const plat = platir(section(TITRE_NOTIFICATION));
    expect(plat).toContain('PushNotification');
    expect(plat).toMatch(/jamais un arrêt/);
  });

  // ⚠️ Mutation témoin : retirer `"commands/sdd-run-lot.md"` du `perimetre`
  // de tools/sdd/points-d-arret.json → rouge.
  it('L9 — tools/sdd/points-d-arret.json : `perimetre` contient le skill', () => {
    const inv = JSON.parse(readNormalized(REPO_ROOT, INVENTAIRE));
    expect(inv.perimetre, `${INVENTAIRE} : le skill doit entrer dans le périmètre de l’inventaire`).toContain(SKILL);
  });

  // ⚠️ Mutation témoin : retirer `parked` de la PREMIÈRE cellule de la ligne
  // d'anomalie de la table des régimes → rouge (la seconde cellule cite encore
  // `parked` : une recherche sur la ligne entière restait verte, constaté) ;
  // et, séparément, remplacer « le maillon est **sauté** » par « le maillon est
  // ignoré » dans § Étape 1 → rouge.
  it('L10 — D2 : régimes `merged`/`shipped` sautés, `wip`/`parked`/`wont` en anomalie ; `/mature` sauté sans id à maturer', () => {
    // Les statuts sont lus dans la PREMIÈRE cellule de la ligne, le régime dans
    // la seconde : la seconde cellule peut citer un statut dans sa justification
    // (« `parked`/`wont` sont un engagement »), qui ne dit pas à quel statut la
    // ligne s'applique.
    const lignes = section(TITRE_ETAPE_RESOLUTION)
      .split('\n')
      .filter((l) => l.startsWith('|'))
      .map((l) => l.split('|').map((c) => c.trim()))
      .map(([, statuts = '', regime = '']) => ({ statuts, regime }));
    const porte = (statuts, attendus) => attendus.every((s) => statuts.includes(`\`${s}\``));
    const sautes = lignes.filter((l) => porte(l.statuts, ['merged', 'shipped']));
    expect(sautes.length, 'une ligne de table a `merged` et `shipped` en première cellule').toBe(1);
    expect(sautes[0].regime).toMatch(/sauté/);
    const anomalies = lignes.filter((l) => porte(l.statuts, ['wip', 'parked', 'wont']));
    expect(anomalies.length, 'une ligne de table a `wip`, `parked` et `wont` en première cellule').toBe(1);
    expect(anomalies[0].regime).toMatch(/anomalie/);
    expect(platir(section(TITRE_ETAPE_MATURE)), '/mature sauté quand aucun id n’est à maturer').toMatch(
      /aucun id à maturer, le maillon est \*\*sauté\*\*/
    );
  });

  // ⚠️ Mutation témoin : retirer « **verbatim** » de § Arguments → rouge ; et,
  // séparément, retirer le renvoi à `/mature` § Étape 1 → rouge ; et,
  // séparément, réinsérer dans § Étape 0 la précondition « Un ordre donné qui
  // contredit un **`blockedBy`** interne au lot » → rouge (SKILL-157, D5 : le
  // contrôle d'ordre vit à l'Étape 2.5).
  it('L11 — D2 : précondition `ambiguous`, renvoi à `/mature` Étape 1, plus de `blockedBy` à l’Étape 0 (SKILL-157) ; `--repo` passé verbatim', () => {
    const resolution = platir(section(TITRE_ETAPE_RESOLUTION));
    expect(resolution).toContain('`ambiguous`');
    expect(resolution, 'SKILL-157, D5 : le contrôle des `blockedBy` a quitté l’Étape 0 pour l’Étape 2.5').not.toContain(
      '`blockedBy`'
    );
    expect(resolution, 'multi-dépôts : la règle vit chez /mature, § Étape 1').toMatch(
      /`commands\/mature\.md`, § Étape 1/
    );
    expect(platir(section(TITRE_ARGUMENTS)), '`--repo` passé verbatim').toMatch(/--repo[^.]*\*\*verbatim\*\*/);
  });

  // ⚠️ Mutation témoin : retirer la condition « racine de la session » de
  // § Étape 2 → rouge.
  it('L12 — D3 : bifurcation sur `rev-parse --abbrev-ref HEAD`, et `/send` seulement si la racine est celle de la session', () => {
    const etape = section(TITRE_ETAPE_MAIN);
    expect(etape).toContain('rev-parse --abbrev-ref HEAD');
    expect(platir(etape)).toMatch(/\*\*seulement si\*\* cette racine est la racine de la session/);
  });

  // ⚠️ Mutation témoin : ajouter un quatrième item numéroté à la liste fermée
  // → rouge ; et, séparément, retirer la phrase « n'est **pas** une fin de
  // tour » → rouge.
  it('L13 — D4bis : une liste fermée de trois fins de tour, et la fin d’un maillon n’en est pas une', () => {
    const corps = section(TITRE_FINS_DE_TOUR);
    const items = corps.split('\n').filter((l) => /^\d+\.\s/.test(l));
    expect(items.length, 'la liste fermée des fins de tour compte trois items').toBe(3);
    expect(platir(corps)).toMatch(/la fin d'un maillon[^.]*n'est \*\*pas\*\* une fin de tour/);
  });

  // ⚠️ Mutation témoin : supprimer la ligne d'en-tête du tableau du récap
  // final → rouge.
  it('L14 — récap final : le tableau id → issue', () => {
    const recap = section(TITRE_RECAP);
    expect(recap).toMatch(/^\| Id \| Issue \|$/m);
    const plat = platir(recap);
    for (const issue of ['`shipped`', '`merged`', 'sauté', 'arrêt']) {
      expect(plat, `issue « ${issue} » du tableau`).toContain(issue);
    }
  });

  // --- L15 à L18 : règles nées de la gate de revue de SKILL-153 -------------
  // Hors de la liste L1–L14 du § Tests de la spec : chacune garde la
  // correction d'un finding de la revue `deep`, pour qu'elle ne régresse pas en
  // silence. Même nature que L1–L14 : des tests de PRÉSENCE de règle.

  // ⚠️ Mutation témoin : supprimer la ligne `git -C "<RACINE_CIBLE>" log
  // --oneline main..HEAD -- "<SPEC_PATH>"` de § Étape 0 → rouge ; et,
  // séparément, retirer « ni refaite ni ignorée » de § Compaction → rouge.
  it('L15 — une maturation écrite qui n’a pas atteint `main` est une anomalie au départ, et la relance le dit (finding 1)', () => {
    const resolution = section(TITRE_ETAPE_RESOLUTION);
    expect(resolution, 'travail non commité sur la spec du lot').toContain(
      'git -C "<RACINE_CIBLE>" status --porcelain -- "<SPEC_PATH>"'
    );
    expect(resolution, 'travail commité sur la branche, absent de `main`').toContain(
      'git -C "<RACINE_CIBLE>" log --oneline main..HEAD -- "<SPEC_PATH>"'
    );
    expect(platir(resolution)).toMatch(/\*\*maturation qui n'a pas atteint `main`\*\*/);
    expect(platir(section(TITRE_COMPACTION)), 'la promesse de relance nomme ce cas').toMatch(
      /ni refaite ni ignorée/
    );
  });

  // ⚠️ Mutation témoin : retirer la phrase « **absent du checkout principal**
  // … » de § Étape 0 → rouge.
  it('L16 — un id absent du checkout principal prend le statut lu par la résolution (finding 2)', () => {
    const plat = platir(section(TITRE_ETAPE_RESOLUTION));
    expect(plat).toMatch(/\*\*absent du checkout principal\*\*/);
    expect(plat).toMatch(/celui que la résolution a lu dans `<RACINE_CIBLE>`/);
  });

  // ⚠️ Mutation témoin : remettre « puis `/send` invoqué par l'outil `Skill` »
  // dans le point 3 de § Étape 2 (avant la commande de commit) → rouge ; et,
  // séparément, supprimer la ligne `git -C "<RACINE_DEPOT>" log --oneline
  // main..HEAD` → rouge.
  it('L17 — `/send` ne part qu’après le commit, et sur une branche qui ne porte rien d’autre que la maturation (findings 5 et 6)', () => {
    const etape = section(TITRE_ETAPE_MAIN);
    const plat = platir(etape);
    const commit = etape.indexOf('commit --only -m');
    const send = etape.indexOf("invoqué par l'outil `Skill`");
    expect(commit, 'la commande de commit').toBeGreaterThan(-1);
    expect(send, 'l’invocation de `/send`').toBeGreaterThan(-1);
    expect(send, 'l’invocation de `/send` suit la commande de commit').toBeGreaterThan(commit);
    expect(plat, 'contrôles d’abord, actions ensuite').toMatch(/les \*\*contrôles\*\* \(points 1 à 3\)/);
    expect(etape, 'aucun commit de la branche hors de `main`').toContain('git -C "<RACINE_DEPOT>" log --oneline main..HEAD');
    expect(plat, 'aucune ligne sale hors du lot commité').toMatch(/aucune ligne hors de `<CHEMINS_MATURATION>`/);
  });

  // ⚠️ Mutation témoin : retirer « **sans** le numéro de ligne » de § Étape 3
  // → rouge ; et, séparément, retirer « **juste avant** l'invocation » → rouge.
  it('L18 — escalades : lecture d’avant prise juste avant le cycle, comparaison sur l’id du premier champ, sans numéro de ligne (findings 3 et 4)', () => {
    const plat = platir(section(TITRE_ETAPE_CYCLES));
    expect(plat).toMatch(/\*\*juste avant\*\* l'invocation/);
    expect(plat).toMatch(/\*\*sans\*\* le numéro de ligne/);
    expect(plat).toMatch(/\*\*premier champ\*\*/);
  });

  // --- L19 à L22 : SKILL-157 — les dépendances, après la maturation ---------
  // specs/skill-157.md, § Tests. Même nature que L1–L18 : des tests de
  // PRÉSENCE de règle.

  // ⚠️ Mutation témoin : déplacer § Étape 2.5 après § Étape 3 → rouge ; et,
  // séparément, retirer le renvoi `commands/sdd-run-ticket.md`, § Étape 4 →
  // rouge.
  it('L19 — D1 : § Étape 2.5 existe entre § Étape 2 et § Étape 3, lit les `blockedBy` selon `/sdd-run-ticket` § Étape 4, dans le checkout principal', () => {
    const lignes = lire(SKILL).split('\n');
    const rang = (re) => lignes.findIndex((l) => re.test(l));
    const deux = rang(TITRE_ETAPE_MAIN);
    const deuxCinq = rang(TITRE_ETAPE_DEPENDANCES);
    const trois = rang(TITRE_ETAPE_CYCLES);
    expect(deuxCinq, `${SKILL} : aucune section dont le titre matche ${TITRE_ETAPE_DEPENDANCES}.`).toBeGreaterThan(-1);
    expect(deuxCinq, '§ Étape 2.5 suit § Étape 2').toBeGreaterThan(deux);
    expect(deuxCinq, '§ Étape 2.5 précède § Étape 3').toBeLessThan(trois);
    const plat = platir(section(TITRE_ETAPE_DEPENDANCES));
    expect(plat).toContain('`blockedBy`');
    expect(plat, 'les motifs de dépendance ont leur domicile chez /sdd-run-ticket').toContain(
      '`commands/sdd-run-ticket.md`, § Étape 4'
    );
    expect(plat, 'la spec se lit dans le checkout principal').toMatch(/checkout principal/);
  });

  // ⚠️ Mutation témoin : retirer la ligne « introuvable » du tableau de
  // § Étape 2.5 → rouge.
  it('L20 — D2 : les trois soucis — bloqueur du lot placé après, bloqueur hors lot non livré, bloqueur introuvable', () => {
    const rangees = section(TITRE_ETAPE_DEPENDANCES)
      .split('\n')
      .filter((l) => l.startsWith('|'))
      .map((l) => l.split('|').map((c) => c.trim()))
      .map(([, bloqueur = '', regime = '']) => ({ bloqueur, regime }));
    const souci = (re) => rangees.filter((r) => re.test(r.bloqueur) && /souci/.test(r.regime));
    expect(souci(/dans le lot.*\*\*après\*\*/).length, 'souci : bloqueur du lot placé après l’id').toBe(1);
    expect(souci(/hors lot, tout autre statut/).length, 'souci : bloqueur hors lot non livré').toBe(1);
    expect(souci(/introuvable/).length, 'souci : bloqueur introuvable').toBe(1);
    const livres = rangees.filter((r) => /hors lot/.test(r.bloqueur) && /`merged`/.test(r.bloqueur) && /`shipped`/.test(r.bloqueur));
    expect(livres.length, '`merged`/`shipped` nommés comme seuls statuts livrés d’un bloqueur hors lot').toBe(1);
    expect(livres[0].regime).not.toMatch(/souci/);
  });

  // ⚠️ Mutation témoin : retirer « absence » de la règle de réponse de
  // § Étape 2.5 → rouge.
  it('L21 — D3 : la question `Lancer le lot quand même ? (oui / non)`, toute autre réponse — absence comprise — arrête avant l’Étape 3', () => {
    const etape = section(TITRE_ETAPE_DEPENDANCES);
    expect(etape).toMatch(/^Lancer le lot quand même \? \(oui \/ non\)$/m);
    expect(platir(etape), 'toute réponse autre que `oui`, absence comprise, arrête la passe').toMatch(
      /Toute autre réponse, y compris l'absence de réponse\*\* → la passe s'arrête avant l'Étape 3/
    );
    expect(platir(section(TITRE_INTERRUPTIONS)), '§ Ce qui interrompt la passe nomme l’Étape 2.5').toMatch(/Étape 2\.5/);
  });

  // ⚠️ Mutation témoin : retirer « même statut » de la règle de D4 → rouge. La
  // règle est portée à DEUX endroits (§ Étape 2.5 et § Ce qui interrompt la
  // passe), et le test accepte l'un ou l'autre (spec, § Tests) : la mutation
  // la retire des deux — la retirer d'un seul reste vert, constaté.
  it('L22 — D4 : le `oui` vaut pour la question de `/sdd-run-ticket` § Étape 4 à même id, même bloqueur, même statut ; tout écart est relayé', () => {
    const plat = platir(section(TITRE_ETAPE_DEPENDANCES)) + '\n' + platir(section(TITRE_INTERRUPTIONS));
    expect(plat).toMatch(/`\/sdd-run-ticket`/);
    expect(plat, 'D4 : même id, même bloqueur, même statut').toMatch(/même id, même bloqueur, \*\*même statut relu\*\*/);
    expect(plat, 'D4 : tout écart est relayé à l’utilisateur').toMatch(/Tout écart[^.]*relayée à l'utilisateur/);
  });

  // --- L23 à L25 : règles nées de la gate de revue de SKILL-157 -------------
  // Hors de la liste L19–L22 du § Tests de la spec : chacune garde la
  // correction d'un finding de la revue, pour qu'elle ne régresse pas en
  // silence. Même nature : des tests de PRÉSENCE de règle.

  // ⚠️ Mutation témoin : retirer de § Étape 2.5 la phrase qui relit les
  // statuts à son entrée → rouge ; et, séparément, remettre dans § Étape 1
  // « C'est l'Étape 3, point 1, qui relit. » → rouge.
  it('L23 — § Étape 2.5 relit les statuts à son entrée, jamais ceux de l’Étape 0 ; § Étape 1 le dit (finding 1)', () => {
    const plat = platir(section(TITRE_ETAPE_DEPENDANCES));
    expect(plat, 'relecture à l’entrée de l’Étape 2.5').toMatch(/relus à l'entrée de cette étape/);
    expect(plat, 'renvoi à la règle de relecture').toMatch(/« Relire un statut »/);
    expect(plat, 'pas les statuts lus au départ').toMatch(/jamais ceux lus à l'Étape 0/);
    const mature = platir(section(TITRE_ETAPE_MATURE));
    expect(mature, '§ Étape 1 nomme l’Étape 2.5 comme première relecture').toMatch(/C'est l'Étape 2\.5 qui relit/);
    expect(mature).not.toMatch(/C'est l'Étape 3, point 1, qui relit\./);
  });

  // ⚠️ Mutation témoin : remettre « tous les ids « non lancé » » dans
  // § Récap final → rouge.
  it('L24 — un « non » à l’Étape 2.5 garde « sauté » aux ids sautés au départ (finding 2)', () => {
    for (const re of [TITRE_ETAPE_DEPENDANCES, TITRE_RECAP]) {
      const plat = platir(section(re));
      expect(plat, `${re} : jamais « tous les ids « non lancé » »`).not.toMatch(/tous les ids « non lancé »/);
    }
    expect(platir(section(TITRE_RECAP)), 'les ids sautés au départ restent « sauté »').toMatch(
      /ids sautés au départ gardent « sauté »/
    );
  });

  // ⚠️ Mutation témoin : retirer « y compris celle d'un ordre contraire » de
  // § Étape 2.5 → rouge.
  it('L25 — la passe retient le statut relu du bloqueur de chaque ligne, ordre contraire compris (finding 3)', () => {
    const plat = platir(section(TITRE_ETAPE_DEPENDANCES));
    expect(plat).toMatch(/retient le statut relu du bloqueur[^.]*y compris celle d'un ordre contraire/);
  });
});
