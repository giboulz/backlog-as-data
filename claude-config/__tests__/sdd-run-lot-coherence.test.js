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
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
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
  // SKILL-234 (§ Portée 5) : réécrit sur l'appel au verbe. La commande
  // `worktree list` de l'Étape 0 a quitté la prose pour `checkoutPrincipal`
  // (tools/sdd/preflight.mjs), gardée par CP-1 de
  // `sdd-preflight-coherence.test.js` ; la prose lit le champ.
  // ⚠️ Mutation témoin (SKILL-234) : retirer `statutRelu` de § Compaction → rouge.
  it('L7 — D5 : la ligne de reprise dérive les ids restants des statuts relus dans le checkout principal, champ `statutRelu` de `preflight lot`', () => {
    const compaction = platir(section(TITRE_COMPACTION));
    expect(compaction).toContain('ligne de reprise');
    expect(compaction).toMatch(/`\/sdd-run-lot <IDS_RESTANTS>`/);
    expect(compaction, 'ids restants dérivés des statuts').toMatch(/statuts relus dans le checkout principal/);
    expect(compaction, 'le statut relu est un champ de `lot`').toContain('`statutRelu`');
    const resolution = section(TITRE_ETAPE_RESOLUTION);
    expect(resolution, 'l’Étape 0 est un appel à `preflight lot`').toContain('node "$PREFLIGHT" lot --ticket "<TICKET-ID>"');
    expect(platir(resolution), 'le checkout principal est un champ du JSON').toContain('`checkoutPrincipal`');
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

  // SKILL-234 (§ Portée 5) : réécrit sur l'appel au verbe. La table statut →
  // régime a quitté la prose pour `regimeDe` (tools/sdd/preflight.mjs),
  // gardée par LOT-1 à LOT-4 de `sdd-preflight-coherence.test.js`. La prose
  // garde ce que fait la passe de chaque `regime` que rend `lot`.
  // ⚠️ Mutation témoin : retirer la ligne `saute` de la table de § Étape 0 →
  // rouge ; et, séparément, remplacer « le maillon est **sauté** » par « le
  // maillon est ignoré » dans § Étape 1 → rouge ; et, séparément, remettre
  // dans la table une ligne dont la première cellule porte `wip` → rouge.
  it('L10 — D2 : la passe lit le `regime` de `lot` (`dans-la-passe`, `saute`, `anomalie`) ; `/mature` sauté sans id à maturer', () => {
    // Le régime est lu dans la PREMIÈRE cellule, la conduite dans la seconde.
    const lignes = section(TITRE_ETAPE_RESOLUTION)
      .split('\n')
      .filter((l) => l.startsWith('|'))
      .map((l) => l.split('|').map((c) => c.trim()))
      .map(([, regime = '', conduite = '']) => ({ regime, conduite }));
    const ligne = (r) => lignes.filter((l) => l.regime === `\`${r}\``);
    expect(ligne('dans-la-passe'), 'une ligne `dans-la-passe`').toHaveLength(1);
    expect(ligne('saute'), 'une ligne `saute`').toHaveLength(1);
    expect(ligne('saute')[0].conduite).toMatch(/récap final/);
    expect(ligne('anomalie'), 'une ligne `anomalie`').toHaveLength(1);
    expect(ligne('anomalie')[0].conduite).toMatch(/premier maillon/);
    expect(
      lignes.filter((l) => /`(?:wip|parked|wont|merged|shipped)`/.test(l.regime)),
      'la table statut → régime vit dans le code (`regimeDe`), plus dans la prose'
    ).toEqual([]);
    expect(platir(section(TITRE_ETAPE_MATURE)), '/mature sauté quand aucun id n’est à maturer').toMatch(
      /aucun id à maturer, le maillon est \*\*sauté\*\*/
    );
  });

  // ⚠️ Mutation témoin : retirer « **verbatim** » de § Arguments → rouge ; et,
  // séparément, retirer le renvoi à `/mature` § Étape 1 → rouge ; et,
  // séparément, réinsérer dans § Étape 0 la précondition « Un ordre donné qui
  // contredit un **`blockedBy`** interne au lot » → rouge (SKILL-157, D5 : le
  // contrôle d'ordre vit à l'Étape 2.5).
  // ⚠️ AMENDÉE par SKILL-236 (D2/D3) : le champ `ambiguous` a quitté le JSON de
  // `resolve` ; l'id ambigu est un cas de l'anomalie `introuvable` — `resolve`
  // sort en code non nul, son message est relayé. Mutation témoin : rétablir
  // une précondition qui lit `ambiguous` → rouge ; retirer « ambigu » de la
  // puce `introuvable` → rouge.
  it('L11 — D2 : id introuvable ou ambigu (SKILL-236), renvoi à `/mature` Étape 1, plus de `blockedBy` à l’Étape 0 (SKILL-157) ; `--repo` passé verbatim', () => {
    const resolution = platir(section(TITRE_ETAPE_RESOLUTION));
    expect(resolution, 'SKILL-236, D2 : le champ `ambiguous` n’existe plus').not.toContain('`ambiguous`');
    expect(resolution).toMatch(/`introuvable` — id introuvable ou ambigu : `resolve` sort en code non nul/);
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

  // SKILL-234 (§ Portée 5) : réécrit sur l'appel au verbe. Les deux commandes
  // git du constat ont quitté la prose pour `constatMaturation`
  // (tools/sdd/preflight.mjs), gardées par LOT-8 et LOT-9 de
  // `sdd-preflight-coherence.test.js` ; la prose garde ce que fait la passe de
  // l'anomalie `maturation-hors-main`.
  // ⚠️ Mutation témoin : retirer `maturation-hors-main` de § Étape 0 → rouge ;
  // et, séparément, retirer « ni refaite ni ignorée » de § Compaction → rouge ;
  // et, séparément, remettre la commande `status --porcelain -- "<SPEC_PATH>"`
  // dans § Étape 0 → rouge (une seconde copie du constat).
  it('L15 — une maturation écrite qui n’a pas atteint `main` est une anomalie au départ, et la relance le dit (finding 1)', () => {
    const resolution = section(TITRE_ETAPE_RESOLUTION);
    expect(resolution, 'le type d’anomalie que rend `lot`').toContain('`maturation-hors-main`');
    expect(resolution, 'le constat est fait par l’outil, plus par la prose').not.toContain('status --porcelain');
    expect(resolution, 'le constat est fait par l’outil, plus par la prose').not.toContain('main..HEAD');
    expect(platir(resolution)).toMatch(/\*\*maturation qui n'a pas atteint `main`\*\*/);
    expect(platir(section(TITRE_COMPACTION)), 'la promesse de relance nomme ce cas').toMatch(
      /ni refaite ni ignorée/
    );
  });

  // SKILL-234 (§ Portée 5) : réécrit sur l'appel au verbe. Le repli a quitté
  // la prose pour `constatLot` (`statutSource: 'resolution'`), gardé par
  // LOT-10 et CYC-1/CYC-3 de `sdd-preflight-coherence.test.js`.
  // ⚠️ Mutation témoin : retirer la phrase « **absent du checkout principal**
  // … » de § Étape 0 → rouge ; et, séparément, retirer `--phase cycle` de
  // § Étape 3 → rouge.
  it('L16 — un id absent du checkout principal prend le statut lu par la résolution au départ ; au cycle, `--phase cycle` (finding 2)', () => {
    const plat = platir(section(TITRE_ETAPE_RESOLUTION));
    expect(plat).toMatch(/\*\*absent du checkout principal\*\*/);
    expect(plat).toMatch(/le statut que la résolution a lu dans `<RACINE_CIBLE>`/);
    expect(plat, 'le champ qui le dit').toContain('`statutSource`');
    expect(section(TITRE_ETAPE_CYCLES), 'la relecture du cycle').toContain(
      'node "$PREFLIGHT" lot --ticket "<TICKET-ID>" --session-root "$SESSION_ROOT" --phase cycle'
    );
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

  // SKILL-234 (§ Portée 5) : réécrit sur l'appel au verbe. La comparaison par
  // clé (« **sans** le numéro de ligne », id du « **premier champ** » comparé
  // égal) a quitté la prose pour `diffEscalations` (tools/sdd/preflight.mjs),
  // gardée par ESC-D2 et ESC-D3 (mutation `includes`) de
  // `sdd-preflight-coherence.test.js`. La prose garde les deux captures et
  // l'appel.
  // ⚠️ Mutation témoin : retirer « **juste avant** l'invocation » → rouge ;
  // et, séparément, retirer `--before "<FICHIER_AVANT>"` de l'appel → rouge.
  it('L18 — escalades : capture d’avant prise juste avant le cycle, diff par `escalations-diff`, champ `nouvelles` (findings 3 et 4)', () => {
    const etape = section(TITRE_ETAPE_CYCLES);
    const plat = platir(etape);
    expect(plat).toMatch(/\*\*juste avant\*\* l'invocation/);
    expect(etape).toContain('escalations > "<FICHIER_AVANT>"');
    expect(etape).toContain('escalations > "<FICHIER_APRES>"');
    expect(etape).toContain(
      'node "$PREFLIGHT" escalations-diff --ticket "<TICKET-ID>" --before "<FICHIER_AVANT>" --after "<FICHIER_APRES>"'
    );
    expect(plat, 'la passe lit le champ du JSON').toContain('`nouvelles`');
  });

  // --- L19 à L22 : SKILL-157 — les dépendances, après la maturation ---------
  // specs/skill-157.md, § Tests. Même nature que L1–L18 : des tests de
  // PRÉSENCE de règle.

  // SKILL-234 (§ Portée 5) : réécrit sur l'appel au verbe. Le domicile des
  // motifs n'est plus la prose de `/sdd-run-ticket` § Étape 4, mais le verbe
  // `deps`, que les deux skills appellent (D2) ; le renvoi à
  // `/sdd-run-ticket` § Étape 4 nomme l'autre appelant.
  // ⚠️ Mutation témoin : déplacer § Étape 2.5 après § Étape 3 → rouge ; et,
  // séparément, retirer l'appel `deps` → rouge.
  it('L19 — D1 : § Étape 2.5 existe entre § Étape 2 et § Étape 3, appelle `preflight deps` (lecteur des `blockedBy` partagé avec `/sdd-run-ticket` § Étape 4), dans le checkout principal', () => {
    const lignes = lire(SKILL).split('\n');
    const rang = (re) => lignes.findIndex((l) => re.test(l));
    const deux = rang(TITRE_ETAPE_MAIN);
    const deuxCinq = rang(TITRE_ETAPE_DEPENDANCES);
    const trois = rang(TITRE_ETAPE_CYCLES);
    expect(deuxCinq, `${SKILL} : aucune section dont le titre matche ${TITRE_ETAPE_DEPENDANCES}.`).toBeGreaterThan(-1);
    expect(deuxCinq, '§ Étape 2.5 suit § Étape 2').toBeGreaterThan(deux);
    expect(deuxCinq, '§ Étape 2.5 précède § Étape 3').toBeLessThan(trois);
    const etape = section(TITRE_ETAPE_DEPENDANCES);
    const plat = platir(etape);
    expect(etape, 'l’appel `deps` sur le lot').toContain('node "$PREFLIGHT" deps --ticket "<TICKET-ID>" --session-root "$SESSION_ROOT"');
    expect(plat).toContain('`blockedBy`');
    expect(plat, 'l’autre appelant du même lecteur').toContain('`commands/sdd-run-ticket.md`, § Étape 4');
    expect(plat, 'la spec se lit dans le checkout principal').toMatch(/checkout principal/);
  });

  // SKILL-234 (§ Portée 5) : réécrit sur l'appel au verbe. La table bloqueur →
  // régime a quitté la prose pour `classerDependances`
  // (tools/sdd/preflight.mjs), gardée par CLS-1 et DEP-1 à DEP-11 de
  // `sdd-preflight-coherence.test.js`. La prose nomme les trois régimes
  // « souci » que porte le champ `soucis`.
  // ⚠️ Mutation témoin : retirer `introuvable` de § Étape 2.5 → rouge ; et,
  // séparément, remettre la table bloqueur → régime (une ligne de table) →
  // rouge.
  it('L20 — D2 : les trois soucis du champ `soucis` — `ordre-contraire`, `non-livre`, `introuvable`', () => {
    const etape = section(TITRE_ETAPE_DEPENDANCES);
    const plat = platir(etape);
    expect(plat).toContain('`soucis`');
    for (const r of ['`ordre-contraire`', '`non-livre`', '`introuvable`']) {
      expect(plat, `régime de souci ${r}`).toContain(r);
    }
    expect(
      etape.split('\n').filter((l) => l.startsWith('|')),
      'la table bloqueur → régime vit dans le code (`classerDependances`), plus dans la prose'
    ).toEqual([]);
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

  // SKILL-234 (§ Portée 5) : réécrit sur l'appel au verbe. Le renvoi
  // « Relire un statut » (§ Étape 0, une commande `resolve` de prose) a
  // disparu : c'est `deps` qui relit, par son appel après l'Étape 2 — gardé par
  // DEP-8 et DEP-10 de `sdd-preflight-coherence.test.js`.
  // ⚠️ Mutation témoin : retirer de § Étape 2.5 la phrase qui relit les
  // statuts à son entrée → rouge ; et, séparément, remettre dans § Étape 1
  // « C'est l'Étape 3, point 1, qui relit. » → rouge.
  it('L23 — § Étape 2.5 relit les statuts à son entrée, par `deps` après l’Étape 2, jamais ceux de l’Étape 0 ; § Étape 1 le dit (finding 1)', () => {
    const plat = platir(section(TITRE_ETAPE_DEPENDANCES));
    expect(plat, 'relecture à l’entrée de l’Étape 2.5').toMatch(/relus à l'entrée de cette étape/);
    expect(plat, 'la relecture est l’appel `deps`, après l’Étape 2').toMatch(/`deps`[^.]*\*\*après\*\* l'Étape 2/);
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

  // SKILL-234 (§ Portée 5) : réécrit sur l'appel au verbe. Le statut relu
  // est le champ `statut` de chaque ligne de `soucis` (« introuvable » s'il
  // n'y en a pas) — gardé par DEP-2 et DEP-5 de `sdd-preflight-coherence.test.js`.
  // ⚠️ Mutation témoin : retirer « y compris celle d'un ordre contraire » de
  // § Étape 2.5 → rouge ; et, séparément, retirer le champ `statut` → rouge.
  it('L25 — la passe retient le statut relu du bloqueur de chaque ligne de `soucis`, champ `statut`, ordre contraire compris (finding 3)', () => {
    const plat = platir(section(TITRE_ETAPE_DEPENDANCES));
    expect(plat).toMatch(/retient le statut relu du bloqueur[^.]*y compris celle d'un ordre contraire/);
    expect(plat, 'le champ du JSON').toMatch(/champ `statut`/);
  });

  // --- L27 : SKILL-234 (D2) — un seul lecteur des motifs, deux appelants ----
  // Les motifs de dépendance vivent dans le verbe `deps` de
  // `tools/sdd/preflight.mjs`. `/sdd-run-ticket` § Étape 4 l'appelle ; une
  // liste de motifs restée en prose y serait une seconde copie qui diverge.
  // ⚠️ Mutation témoin : remettre dans § Étape 4 de `/sdd-run-ticket` la ligne
  // de motifs `- \`⛔ **Bloqué** par TICKET-X\`` → rouge ; et, séparément,
  // retirer l'appel `deps` → rouge.
  it('L27 — `/sdd-run-ticket` § Étape 4 appelle `preflight deps --ticket <TICKET-ID>`, et ne recopie plus les motifs', () => {
    const SDD = 'commands/sdd-run-ticket.md';
    const etape4 = extractSection(lire(SDD), /^## Étape 4 — /);
    expect(etape4, `${SDD} : aucune section « ## Étape 4 — ».`).not.toBeNull();
    expect(etape4).toContain('node "$PREFLIGHT" deps --ticket "<TICKET-ID>" --session-root "$SESSION_ROOT"');
    expect(platir(etape4), 'le champ lu').toContain('`soucis`');
    expect(etape4, 'plus de liste de motifs en prose').not.toContain('Bloqué** par TICKET-X');
    expect(etape4, 'plus de liste de motifs en prose').not.toContain('`Dépend de : TICKET-X`');
  });

  // --- L28 à L31 : règles nées de la gate de revue de SKILL-234 -------------

  // Finding 2 : l'état du shell ne persiste pas d'un appel à l'autre ;
  // `$PREFLIGHT` et `$SESSION_ROOT`, définis à l'Étape 1, sont vides à
  // l'Étape 4 — et `node "" deps …` sort en 0 sans rien écrire.
  // ⚠️ Mutation témoin : retirer la ligne `PREFLIGHT=` du bloc de l'Étape 4 →
  // rouge ; et, séparément, retirer « sortie vide » → rouge.
  it('L28 — `/sdd-run-ticket` § Étape 4 : le bloc `deps` définit `PREFLIGHT` et `SESSION_ROOT` lui-même ; sortie vide ou code non nul → stop', () => {
    const etape4 = extractSection(lire('commands/sdd-run-ticket.md'), /^## Étape 4 — /);
    expect(etape4).not.toBeNull();
    const bloc = /```bash\n([\s\S]*?)\n```/.exec(etape4);
    expect(bloc, 'un bloc bash dans § Étape 4').not.toBeNull();
    expect(bloc[1]).toMatch(/^PREFLIGHT="/m);
    expect(bloc[1]).toMatch(/^SESSION_ROOT="/m);
    expect(platir(etape4)).toMatch(/[Cc]ode non nul ou sortie vide → [^.]*\*\*stoppe\*\*/);
  });

  // Finding 3 : la parenthèse de la question « introuvable » énumère les
  // racines que `deps` a réellement scannées — la racine de session comprise.
  // ⚠️ Mutation témoin : retirer la phrase qui renvoie à `racinesScannees`
  // sous la question → rouge.
  it('L29 — `/sdd-run-ticket` § Étape 4 : la parenthèse de la question « introuvable » énumère `racinesScannees`', () => {
    const etape4 = extractSection(lire('commands/sdd-run-ticket.md'), /^## Étape 4 — /);
    expect(platir(etape4)).toMatch(/La parenthèse énumère `racinesScannees`/);
  });

  // Finding 5 : une capture d'`escalations` en échec n'est pas « rien de
  // nouveau » ; la passe en lit le code de sortie.
  // ⚠️ Mutation témoin : retirer la phrase sur le code non nul d'une capture → rouge.
  it('L30 — § Étape 3 : une capture `escalations` en code non nul arrête la passe', () => {
    expect(platir(section(TITRE_ETAPE_CYCLES))).toMatch(/[Uu]ne capture en code non nul[^.]*s'arrête/);
  });

  // Finding 4 : au point 6, le constat porte sur l'APRÈS du cycle ; un `todo`
  // relu (`lancer`) n'a pas de motif. La passe relaie le statut relu.
  // ⚠️ Mutation témoin : retirer `statutRelu` du point 6 → rouge.
  it('L31 — § Étape 3, point 6 : tout régime autre que `saute` arrête la passe, qui relaie `statutRelu`', () => {
    const etape = platir(section(TITRE_ETAPE_CYCLES));
    const i = etape.indexOf('**Statut, après**');
    expect(i, 'le point 6').toBeGreaterThan(-1);
    expect(etape.slice(i)).toMatch(/`statutRelu`/);
  });

  // --- L26 : SKILL-192 — le contrôle des specs non suivies, un seul git ------
  // Le bloc `bash` qui suit « Spec référencée non suivie » (§ Étape 2, point 2).
  function commandeSpecsNonSuivies() {
    const corps = section(TITRE_ETAPE_MAIN);
    const idx = corps.indexOf('Spec référencée non suivie');
    expect(idx, 'SKILL-192 : le point « Spec référencée non suivie » est introuvable.').toBeGreaterThanOrEqual(0);
    const m = /^[ \t]*```bash\n([\s\S]*?)\n[ \t]*```/m.exec(corps.slice(idx));
    expect(m, 'SKILL-192 : aucun bloc bash après « Spec référencée non suivie ».').not.toBeNull();
    return m[1].trim();
  }

  const sondeBash = spawnSync('bash', ['-n'], { input: '', encoding: 'utf8' });
  const itBash = sondeBash.error ? it.skip : it;
  const skipReason = sondeBash.error
    ? ' [SKIP: binaire `bash` introuvable sur cette machine — ce test n\'a RIEN vérifié du cas D2 (chemin non ASCII), cf. commands-shape-coherence.test.js]'
    : '';

  // ⚠️ Mutations témoins : (a) remettre l'ancienne boucle (`while read` /
  // `--error-unmatch`) → rouge ; (b) retirer `-z` de la commande SEULEMENT
  // rougit aussi, mais sans isoler D2 (la sortie, séparée par des retours à la
  // ligne, n'est plus coupée sur NUL : les trois chemins sortent). La mutation
  // qui isole D2 : retirer `-z` ET couper sur le retour à la ligne → seul
  // `specs/é.md` sort (core.quotepath), et il rougit si on le retire du test.
  it('L26a — la commande du point 2 est un seul `git ls-files -z`, sans boucle par ticket', () => {
    const cmd = commandeSpecsNonSuivies();
    expect(cmd).toContain('git ls-files -z');
    expect(cmd).not.toContain('while read');
    expect(cmd).not.toContain('--error-unmatch');
  });

  itBash(`L26b — sur un dépôt temporaire, seule la spec non indexée sort ; un chemin non ASCII indexé ne sort pas${skipReason}`, () => {
    const cmd = commandeSpecsNonSuivies();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sdd-run-lot-l26-'));
    try {
      const git = (...args) => {
        const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
        expect(r.status, `git ${args.join(' ')} : ${r.stderr}`).toBe(0);
      };
      git('init', '-q');
      fs.mkdirSync(path.join(dir, 'specs'));
      for (const f of ['a.md', 'é.md', 'b.md']) fs.writeFileSync(path.join(dir, 'specs', f), '# x\n');
      fs.writeFileSync(
        path.join(dir, 'backlog.json'),
        JSON.stringify({ tickets: [{ file: 'specs/a.md' }, { file: 'specs/é.md' }, { file: 'specs/b.md' }] })
      );
      git('add', 'specs/a.md', 'specs/é.md');
      const res = spawnSync('bash', ['-c', cmd.replace('<RACINE_DEPOT>', dir.replace(/\\/g, '/'))], {
        encoding: 'utf8',
      });
      expect(res.status, res.stderr).toBe(0);
      expect(res.stdout.trim()).toBe('specs/b.md');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }, 120000);
});
