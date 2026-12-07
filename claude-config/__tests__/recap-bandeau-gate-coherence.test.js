// Cohérence du régime BANDEAU / GATE des récaps de skill — SKILL-134
// (specs/skill-134.md, § Tests, cas 1 à 9 et 11).
//
// Ce fichier est nommé d'après son SUJET — le régime « bandeau informatif
// toujours rendu, gate bloquante rendue seulement sur signal », partagé par
// `/mature` et `/sdd-run-ticket` — jamais d'après le ticket qui le crée : le
// prochain skill qui adoptera ce régime écrira ici.
//
// ⛔ Ce qu'il n'est PAS :
//   - un test de plafond de taille (`skill-size-ceiling-coherence.test.js`
//     reste seul à porter les plafonds) ;
//   - un test de forme générique sur `commands/**`
//     (`commands-shape-coherence.test.js` balaie le dossier) ;
//   - un test du skill `/mature` en général : `mature-skill-coherence.test.js`
//     garde ses familles MAT, dont MAT13 (le bandeau n'est pas interrogatif —
//     domicile historique de cette mutation-témoin) et MAT46 (le contenu du
//     bandeau). Ici on ne vérifie que le RÉGIME lui-même, des deux côtés.
//
// ⚠️ Limite déclarée (D9 de specs/skill-134.md) : toutes les assertions de ce
// fichier portent sur le TEXTE des fichiers. Qu'un agent enchaîne réellement
// dans le même tour après avoir rendu le bandeau n'est constaté par aucune
// d'entre elles — c'est le périmètre de SKILL-135.
//
// Chaque `it()` nomme sa mutation-témoin en commentaire — la retouche DU
// FICHIER QU'IL LIT qui doit le faire rougir.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { estBandeauDe, texteBandeau } from './helpers/bandeau-supersession.js';
// ⛔ La découpe par ancres littérales et l'aplatissement sont DÉJÀ promus dans
// le registre partagé — `sectionEntre` (ex-`extractBetween` + sa traduction du
// `null` en rouge explicite) et `platir`. Les recopier ici rouvrirait la
// divergence silencieuse que `specs/skill-34.md` § Décision D a fixé un seuil
// pour empêcher, et que `specs/skill-43.md` § Amendement a déjà payée une fois
// (tolérance CRLF divergente entre six copies) : le prochain durcissement du
// module ne serait pas appliqué à la copie, qui resterait VERTE en lisant selon
// l'ancienne sémantique.
import { platir, sectionEntre } from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const MATURE_FILE = 'commands/mature.md';
// SKILL-173 : le corps de trois sous-sections de /mature vit dans ces fichiers
// d'étape. Une clause de PRÉSENCE y est repointée ; une clause d'ABSENCE (R8)
// étend son périmètre à tous.
const MATURE_STEPS = [
  'steps/mature-challenge.md',
  'steps/mature-inventaire.md',
  'steps/mature-ouverture.md',
];
const SDD_FILE = 'commands/sdd-run-ticket.md';
// SKILL-170 : `## Cas d'usage typique` a quitté le skill pour ce fichier.
const SDD_DOC_FILE = 'docs/sdd-run-ticket.md';
const CROSS_REPO_FILE = 'steps/cross-repo.md';
const REFLECT_FILE = 'commands/reflect.md';
const IMPROVE_FILE = 'commands/improve-skill.md';
const SKILL98_FILE = 'specs/skill-98.md';
const SKILL134_FILE = 'specs/skill-134.md';
const SKILL139_FILE = 'specs/skill-139.md';
const SKILL140_FILE = 'specs/skill-140.md';
const SKILL141_FILE = 'specs/skill-141.md';
// Ce fichier-ci, lu comme DONNÉE par le cas 12 de SKILL-139 : le titre et le
// commentaire de R6 doivent dire la FORME, pas la seule présence.
const SOI = '__tests__/recap-bandeau-gate-coherence.test.js';

const RECAP_MATURE = 'Récap avant effets de bord';
const RECAP_SDD = 'Étape 5 — Récap avant lancement';

function lire(rel) {
  const abs = path.join(REPO_ROOT, rel);
  if (!fs.existsSync(abs)) return null;
  return fs.readFileSync(abs, 'utf8').replace(/\r\n/g, '\n');
}

function lireOuVide(rel) {
  return lire(rel) ?? '';
}

// L'index de la ligne de BANDEAU DE SUPERSESSION nommant `id` dans `rel`,
// cherchée STRICTEMENT entre `iAncre` et `iBorne` (`-1` = jusqu'à la fin du
// fichier) ; `-1` si aucune. ⛔ Hissé au niveau module par SKILL-141 (finding de
// revue) : R139.13-14 et R141.5 en avaient chacun leur copie, l'une fermée sur
// `specs/skill-134.md` et `SKILL-139`. Le préambule de ce fichier interdit
// nommément cette recopie — le prochain durcissement d'`estBandeauDe` ne serait
// pas appliqué à la copie, qui resterait VERTE en lisant selon l'ancienne
// sémantique (précédent chiffré : les six copies de `specs/skill-43.md`).
//
// ⚠️ Ce qui est hissé est la RECHERCHE dans un intervalle, jamais la définition
// des bornes : la POSITION reste locale à chaque appelant, comme le veut
// `helpers/bandeau-supersession.js` (son en-tête : « RIEN de la découpe en
// sections ni de la POSITION »).
function bandeauEntre(rel, id, iAncre, iBorne) {
  return lireOuVide(rel)
    .split('\n')
    .findIndex(
      (l, i) =>
        i > iAncre && (iBorne === -1 || i < iBorne) && estBandeauDe(l.trim(), id)
    );
}

// Découpe une section de niveau `##` : du titre qui CONTIENT `titre` jusqu'au
// prochain `## ` — les sous-titres `### ` restent DANS la section (même
// convention que `mature-skill-coherence.test.js`, recopiée plutôt
// qu'importée : style de la maison, chaque fichier déclare sa découpe).
function section(raw, titre) {
  const lignes = raw.split('\n');
  const debut = lignes.findIndex((l) => l.startsWith('## ') && l.includes(titre));
  if (debut === -1) return null;
  let fin = lignes.length;
  for (let i = debut + 1; i < lignes.length; i++) {
    if (lignes[i].startsWith('## ')) {
      fin = i;
      break;
    }
  }
  return lignes.slice(debut, fin).join('\n');
}

function sectionOuEchec(rel, titre) {
  const s = section(lireOuVide(rel), titre);
  expect(
    s,
    `${rel} : aucune section \`## …${titre}…\` — l'ancre de SKILL-134 est morte. ` +
      `D1 décide que le TITRE ne change pas : si la section a été renommée, ce ` +
      `sont dix assertions qui lisent dans le vide, pas seulement celle-ci.`
  ).not.toBeNull();
  return s;
}

// Tranche littérale `[debut, fin)` — simple adaptation de `sectionEntre` du
// registre partagé (lecture du fichier + son libellé dans le message d'échec) :
// la découpe elle-même, sa garde `end <= start` et sa traduction du `null` en
// rouge explicite vivent là-bas, en un seul exemplaire.
function trancheOuEchec(rel, debut, fin) {
  return sectionEntre(lireOuVide(rel), debut, fin, rel);
}

// Les blocs de code clôturés d'un texte, dans l'ORDRE — c'est l'ordre qui
// porte D1 (« le bandeau d'abord, la gate ensuite »), décidé explicitement et
// non inféré.
function blocsDeCode(texte) {
  const blocs = [];
  let courant = null;
  for (const ligne of texte.split('\n')) {
    if (courant === null) {
      if (/^\s*```/.test(ligne)) courant = [];
      continue;
    }
    if (/^\s*```\s*$/.test(ligne)) {
      blocs.push(courant.join('\n'));
      courant = null;
      continue;
    }
    courant.push(ligne);
  }
  return blocs;
}

// Le CORPS d'une section, ligne de titre EXCLUE. ⛔ Ne jamais asserter une
// locution sur la tranche rendue par `section()` : celle-ci inclut le titre, et
// un titre comme `## Étape 4 — Gate de fermeture` satisferait À LUI SEUL une
// assertion `/gate/i` — l'assertion serait vraie d'office, quoi que dise le
// corps (faux vert trouvé en revue).
//
// ⚠️ SKILL-145 — cette règle n'est plus seulement écrite ici, elle est
// MÉCANISÉE : `helpers/fenetre-assertion.js` détecte les tranches à titre
// assertées par une locution, et `assertion-fenetre-coherence.test.js` le passe
// sur tout le corpus, liste close. Ce fichier-ci ÉCRIT la règle depuis le
// finding qui l'a causée, et ne la suivait que sur 7 de ses 35 lectures de
// tranche (mesuré le 2026-09-25, § Symptôme de specs/skill-145.md) — ⚠️ ce
// n'est PAS le fichier le moins conforme du dépôt,
// `mature-skill-coherence.test.js` n'appelle aucun `corps()` du tout ; c'est
// celui dont l'écart entre la règle écrite et la règle suivie était le plus
// criant.
//
// ⚠️ DEUX DÉNOMINATEURS, qu'il ne faut pas rabouter. La mesure ci-dessus compte
// les LIGNES qui appellent un découpeur : elle rend 17 / 18 sur le fichier
// livré, et non 35 / 0 — la mise en conformité de SKILL-145 ne visait pas les
// lectures STRUCTURELLES ni celles qu'aucune locution n'asserte, où la ligne de
// titre est sans effet. Ce que le ticket a rendu vrai, c'est le compte du
// DÉTECTEUR : il ne rend plus AUCUN site sur ce fichier. En ajouter un qui ne
// passe pas par `corps(…)` rougit dans le balayage, plus seulement dans ce
// commentaire.
//
// ⛔ `corps` n'est pas exempté par son NOM : `retraitsNeutralises()` lit la
// définition ci-dessous et refuse d'exempter un `corps` qui ne retirerait pas
// la première ligne. La changer en `(s) => s.trim()` fait apparaître 19 sites
// dans ce fichier.
function corps(s) {
  return s.split('\n').slice(1).join('\n');
}

// --- Le régime lui-même : bandeau puis gate -------------------------------

// Un SIGNAL est une ligne du bloc de gate de la forme
// `(<romain>) <clé> — <prose>`. La CLÉ (avant le premier tiret cadratin) EST
// le signal ; la prose qui suit l'explique. Cette frontière est ce qui rend
// l'égalité des ensembles vérifiable : élargir une clé (« cross-repo ou
// statut wip ») rougit au même titre que réintroduire une ligne `(vi)`, signal
// que SKILL-142 a démoté.
const LIGNE_SIGNAL = /^\s*\(([ivx]+)\)\s+([^—]+?)\s*—/;

function signauxDe(blocGate) {
  const trouves = [];
  for (const ligne of blocGate.split('\n')) {
    const m = ligne.match(LIGNE_SIGNAL);
    if (m) trouves.push({ label: m[1], cle: m[2].trim(), ligne });
  }
  return trouves;
}

// ⛔ SKILL-236 (D3/D4 de specs/skill-236.md) — la gate des deux skills a
// disparu avec son dernier signal, `(i) dépôt ambigu` : un id ambigu fait
// échouer `resolve`, relayé comme un introuvable. Avec elle sont partis
// `attendreSignaux` (l'égalité d'ensembles des signaux d'un bloc de gate) et la
// constante `SIGNAUX_MATURE` (la liste fermée de `/mature`), dont plus aucun
// bloc ne porte d'instance. `LIGNE_SIGNAL` et `signauxDe` restent : R6 s'en
// sert pour constater qu'un transcrit n'affiche AUCUNE ligne de signal.

// Le mot-compte français d'un petit entier, jamais pour figer une valeur : G4
// en dérive ce que la prose du skill doit écrire. ⛔ Ne jamais recopier un de
// ces mots en dur dans un titre d'assertion : c'est exactement ce que SKILL-140
// puis SKILL-141 ont dû corriger, deux tickets de suite. (Ses deux autres
// lecteurs, R140.1 et R140.2, sont partis avec la gate — SKILL-236.)
const MOTS_COMPTE = [
  'zéro',
  'un',
  'deux',
  'trois',
  'quatre',
  'cinq',
  'six',
  'sept',
  'huit',
  'neuf',
  'dix',
];

// SKILL-236 : `ORDINAUX_COMPTE`, `motCompte`, `ordinalCompte`, `entreeSignal`
// et `proseDeSignal` sont partis avec la gate — ils ne lisaient que son bloc
// (R140.1, R140.2, G2).

// Un CHAMP du bandeau est une ligne indentée de DEUX espaces exactement,
// portant `<Nom> : …` ; ses continuations sont indentées davantage. L'entrée
// d'un champ, c'est la ligne et ses continuations — la ligne `Challenge  :`
// porte une continuation `signaux : …` qu'un test ancré sur la seule première
// ligne ne verrait pas.
const EST_CHAMP_BANDEAU = /^ {2}\S[^:]*:/;

function entreeBandeau(bandeau, champ) {
  const lignes = bandeau.split('\n');
  const debut = lignes.findIndex(
    (l) => l.startsWith(`  ${champ}`) && EST_CHAMP_BANDEAU.test(l)
  );
  if (debut === -1) return null;
  let fin = debut + 1;
  while (
    lignes[fin] !== undefined &&
    lignes[fin].trim() !== '' &&
    !EST_CHAMP_BANDEAU.test(lignes[fin])
  ) {
    fin++;
  }
  return lignes.slice(debut, fin).join('\n');
}

// Le RENDU d'un champ du bandeau : sa première ligne et ses éventuelles lignes
// de variante (`| ⚠️ …`, comme celles de `Triplet`), SANS sa sous-entrée
// `signaux : …`.
//
// ⚠️ Cette frontière n'est pas cosmétique : D2 de specs/skill-139.md décide que
// le champ `Challenge` est AFFICHÉ à toutes les passes — c'est son rendu, donc
// ces lignes-là, qui ne doivent porter aucune condition. Le CONTENU de la
// sous-entrée `signaux :`, lui, énumère ce que l'agent a lu et n'est gouverné
// par aucune décision de ce ticket. Y interdire les mêmes mots ferait rougir
// [SKILL-140](../specs/skill-140.md) — son § Portée, item 4, prescrit que « la
// ligne `Challenge` du bandeau nomme le plancher dans ses `signaux` QUAND il
// s'applique » — avec un diagnostic FAUX, puisque le champ y resterait affiché
// à toutes les passes.
// ⛔ On RETIRE la sous-entrée, on ne TRONQUE pas à son premier mot : tout ce qui
// suivrait `signaux :` sans lui appartenir — une ligne de variante `| …` posée
// après elle — sortirait alors du verrou sans que rien ne le dise. La
// sous-entrée, ce sont la ligne `signaux :` et les lignes PLUS indentées
// qu'elle ; une ligne revenue à son indentation est du rendu, et le reste.
function indentDe(ligne) {
  return ligne.match(/^\s*/)[0].length;
}

function renduDuChamp(entree) {
  const lignes = entree.split('\n');
  const debut = lignes.findIndex((l) => /^\s*signaux\s*:/i.test(l));
  if (debut === -1) return entree;
  let fin = debut + 1;
  while (
    lignes[fin] !== undefined &&
    lignes[fin].trim() !== '' &&
    indentDe(lignes[fin]) > indentDe(lignes[debut])
  ) {
    fin++;
  }
  return [...lignes.slice(0, debut), ...lignes.slice(fin)].join('\n');
}

// Le BANDEAU de `/mature` — premier bloc de code du § Récap (D1 de
// specs/skill-134.md : bandeau PUIS gate).
//
// ⛔ Ne JAMAIS refaire `blocsDeCode(sectionOuEchec(…))[0]` en ligne. Sans la
// garde ci-dessous, la disparition ou le déplacement du premier bloc rend
// `undefined` : l'appelant jette alors un `TypeError` (`Cannot read properties
// of undefined`), ou pire, passe à vide sur un `/…/.test(undefined)` — au lieu
// du rouge EXPLICITE que tout le reste de ce fichier prend soin de composer.
function bandeauMature() {
  const blocs = blocsDeCode(sectionOuEchec(MATURE_FILE, RECAP_MATURE));
  expect(
    blocs.length,
    `${MATURE_FILE} § ${RECAP_MATURE} : aucun bloc de code — le bandeau a disparu.`
  ).toBeGreaterThan(0);
  return blocs[0];
}

// ⛔ SKILL-236 (D4) : `gateMature()` et `gateSdd()` — le second bloc de code de
// chaque récap, où vivait la gate — sont partis avec elle. Le § Récap de
// `/mature` et l'Étape 5 de `/sdd-run-ticket` n'ont plus qu'un bloc, le
// bandeau ; G236 en asserte le compte.

// Le JUMEAU de `bandeauMature()` pour `/sdd-run-ticket`, § Étape 5 — hissé par
// finding de revue de SKILL-150 : R3 recopiait en ligne la découpe
// `blocsDeCode(sectionOuEchec(SDD_FILE, RECAP_SDD))[0]`. Même consigne, même
// raison : la LOCALISATION du bandeau (« le premier bloc ») vit ici en un seul
// exemplaire, sous une garde qui rougit en nommant la découpe le jour où un
// bloc est inséré ou retiré.
function bandeauSdd() {
  const blocs = blocsDeCode(sectionOuEchec(SDD_FILE, RECAP_SDD));
  expect(
    blocs.length,
    `${SDD_FILE} § ${RECAP_SDD} : aucun bloc de code — le bandeau a disparu.`
  ).toBeGreaterThan(0);
  return blocs[0];
}

describe('R1 (SKILL-134, § Tests 1) — le bandeau de /mature ne porte aucune interrogation', () => {
  // ⚠️ Mutation-témoin : réintroduire `Procéder ? (oui / non — défaut oui)`
  // dans le PREMIER bloc de code du § Récap de commands/mature.md → rouge.
  it(`${MATURE_FILE} § ${RECAP_MATURE} : le premier bloc de code ne pose aucune question`, () => {
    const bandeau = bandeauMature();
    expect(
      /Procéder \?/.test(bandeau),
      `${MATURE_FILE} § ${RECAP_MATURE} : le BANDEAU (premier bloc) porte « Procéder ? ». ` +
        `Le bandeau informe, il ne demande pas — la dernière chose qu'un agent ` +
        `émet ne doit pas être une question sur le chemin nominal (D1).`
    ).toBe(false);
    const interrogatives = bandeau.split('\n').filter((l) => /\?\s*$/.test(l));
    expect(
      interrogatives,
      `${MATURE_FILE} § ${RECAP_MATURE} : le bandeau porte une ou plusieurs lignes ` +
        `interrogatives — « jamais interrogatif » ne se mesure pas à la seule ` +
        `chaîne « Procéder ? » (D1).`
    ).toEqual([]);
  });
});

// R2 (SKILL-134, § Tests 2 — « la gate de /mature existe, et sa liste de
// signaux est EXHAUSTIVE ») : RETIRÉ par SKILL-236 (D4). La gate a disparu avec
// `(i) dépôt ambigu`, son dernier signal ; l'absence du bloc de gate est
// assertée par G236 (« un seul bloc de code — le bandeau »).

describe('R3 (SKILL-134, § Tests 3, amendée par SKILL-150 puis SKILL-236) — le bandeau de /sdd-run-ticket ne pose aucune question', () => {
  // ⚠️ SKILL-236 (D3) : le second `it` de R3 — « la gate existe et sa liste de
  // signaux vaut EXACTEMENT {dépôt ambigu} » — est RETIRÉ avec la gate de
  // l'Étape 5 ; G236 asserte qu'il n'en reste ni question ni bloc.

  // ⚠️ Mutation-témoin, DANS commands/sdd-run-ticket.md : réintroduire
  // `Procéder ?` dans le premier bloc → rouge.
  it(`${SDD_FILE} § ${RECAP_SDD} : le premier bloc de code ne pose aucune question`, () => {
    const bandeau = bandeauSdd();
    expect(
      /Procéder \?/.test(bandeau),
      `${SDD_FILE} § ${RECAP_SDD} : le BANDEAU (premier bloc) porte « Procéder ? » — ` +
        `sur le chemin nominal (same-repo), le lancement n'a aucune autorisation ` +
        `à redemander (D1).`
    ).toBe(false);
    expect(
      bandeau.split('\n').filter((l) => /\?\s*$/.test(l)),
      `${SDD_FILE} § ${RECAP_SDD} : le bandeau porte une ligne interrogative.`
    ).toEqual([]);
  });
});

describe('R4 (SKILL-134, § Tests 4) — plus aucun défaut, ni en chaîne ni en sémantique', () => {
  // ⛔ BORNÉ AUX DEUX SECTIONS que ce ticket décide. Ce n'est pas un interdit
  // transverse sur `commands/` : aucune Décision ne le porte, et `/reflect`
  // ou un skill neuf pourrait légitimement vouloir le franchir un jour.
  //
  // ⚠️ SKILL-236 (D3/D4) : les deux sections balayées n'ont PLUS de gate — ni
  // question, ni règle de réponse. Le motif de ce cas reste dû (un défaut
  // « oui » n'a nulle part où s'attacher), mais ses messages ne prescrivent
  // plus d'écrire une règle d'arrêt : la correction d'un rouge est de RETIRER
  // la clause, jamais de la réécrire en règle de réponse d'une gate disparue.
  //
  // ⚠️ Mutation-témoin : écrire « Sinon **continuer** » à l'Étape 5 de
  // /sdd-run-ticket → rouge. C'est la mutation qu'un cas borné à la seule
  // chaîne `défaut oui` laissait passer : un défaut « oui » sous une autre
  // graphie.
  for (const [rel, titre] of [
    [MATURE_FILE, RECAP_MATURE],
    [SDD_FILE, RECAP_SDD],
  ]) {
    it(`${rel} § ${titre} : ni « défaut oui », ni « Sinon continuer »`, () => {
      const plat = platir(corps(sectionOuEchec(rel, titre)));
      expect(
        /d[ée]faut oui/i.test(plat),
        `${rel} § ${titre} porte encore « défaut oui » — cette section n'a plus ` +
          `de gate (SKILL-236, D3/D4) et son bandeau ne pose aucune question à ` +
          `laquelle un défaut pourrait s'attacher : retirer la clause.`
      ).toBe(false);
      expect(
        /sinon\s*\*{0,2}\s*continuer/i.test(plat),
        `${rel} § ${titre} porte « Sinon continuer » — un défaut « oui » sous une ` +
          `autre graphie. Cette section n'a plus de gate (SKILL-236, D3/D4) : il ` +
          `n'y a aucune réponse à régler, retirer la clause — ne pas la réécrire ` +
          `en règle d'arrêt d'une gate.`
      ).toBe(false);
    });
  }

  // ⛔ RETIRÉ par SKILL-150 (§ Tests de specs/skill-150.md) : le `it` « l'override
  // de (iv) ARRÊTE la passe, il ne la poursuit pas ». Son sujet a disparu avec
  // le signal : le dosage et la revue `none` sont des DÉCISIONS du skill,
  // affichées au bandeau (D1), et il n'existe plus de canal d'override à la
  // volée — un autre dosage se demande AVANT l'invocation. Depuis SKILL-236,
  // plus aucune gate ne subsiste dans ces deux sections ; les deux `it`
  // ci-dessus gardent qu'aucun défaut n'y revienne.
});

// --- Les deux transcrits d'exemple : un nettoyé, un INTACT ----------------

describe('R5 (SKILL-134, § Tests 5) — le transcrit same-repo ne montre plus l’arrêt', () => {
  // Borné par la SECTION, jamais par la chaîne `← même repo que la session` :
  // celle-ci apparaît DEUX fois dans le fichier (gabarit de l'Étape 5, et ce
  // transcrit), et un test ancré dessus lirait le bandeau de l'Étape 5 — déjà
  // vert par R3 — sans jamais regarder le transcrit. Même découpage que
  // `escalation-wiring-coherence.test.js` applique déjà à ce transcrit.
  //
  // ⚠️ Mutation-témoin : remettre `Procéder ? (oui / non)` dans CETTE
  // section → rouge.
  it(`${SDD_DOC_FILE} § Cas d’usage typique : ni « Procéder ? » ni « [utilisateur] oui »`, () => {
    const t = corps(
      trancheOuEchec(SDD_DOC_FILE, "## Cas d'usage typique", '## Note sur les agents parallèles')
    );
    expect(
      /Procéder \?/.test(t),
      `${SDD_DOC_FILE} § Cas d'usage typique : le transcrit SAME-REPO montre encore ` +
        `l'arrêt. Sous D2, ce lancement est le chemin nominal : aucun signal ne ` +
        `l'arme, donc aucune question — l'exemple contredirait la règle.`
    ).toBe(false);
    expect(
      /\[utilisateur\] oui/.test(t),
      `${SDD_DOC_FILE} § Cas d'usage typique : la réplique « [utilisateur] oui » ` +
        `survit sans question à laquelle répondre.`
    ).toBe(false);
  });
});

describe('R6 (SKILL-134 § Tests 6, amendée par SKILL-139 puis SKILL-150) — le transcrit cross-repo montre la FORME du chemin nominal : bandeau, puis enchaînement, sans gate', () => {
  // ⚠️ RÉÉCRITE par SKILL-150 (D2 de specs/skill-150.md). Jusque-là, cette
  // famille verrouillait la FORME à deux blocs du transcrit — bandeau, PUIS
  // en-tête de gate, PUIS ligne de signal `(i) cross-repo`, PUIS question, PUIS
  // réponse (SKILL-139, D5) —, parce que cross-repo était le cas que la gate
  // déclarait anormal. Ce n'est plus vrai : un id trouvé SEULEMENT dans
  // `$HOME/.claude` est une résolution DÉTERMINISTE, et le régime nominal de
  // l'utilisateur (ses `SKILL-NN`) est précisément celui-là. Le transcrit
  // montre donc la forme du chemin nominal : le bandeau (ligne `Repo … ⚠️
  // CROSS-REPO`, seule trace du changement de dépôt), PUIS le cycle qui
  // enchaîne — aucun en-tête de gate, aucune question, aucune réponse.
  //
  // L'argument de SKILL-139 tient toujours, retourné : l'Étape 4.5 de
  // commands/sdd-run-ticket.md fait lire steps/cross-repo.md EN ENTIER juste
  // avant l'Étape 5. Un exemple qui montrerait encore la gate enseignerait à
  // l'agent cross-repo une question que son skill ne pose plus.
  //
  // ⚠️ Mutation-témoin : remettre `Procéder ? (oui / non)` dans le transcrit
  // → rouge.
  // ⚠️ Mutation-témoin 2 : retirer la ligne `Repo … ⚠️ CROSS-REPO` du
  // transcrit → rouge (le bandeau est la seule trace du changement de dépôt).

  const transcrit = () =>
    corps(
      trancheOuEchec(
        CROSS_REPO_FILE,
        '### Variante cross-repo',
        '## Substitutions déjà résolues'
      )
    );

  // Les deux ancres de la FORME nominale, EN REGEX (jamais `indexOf` sur un
  // littéral) : le bandeau, puis la première action du cycle.
  const ANCRES_FORME = [
    ['le bandeau (ligne `Repo … ⚠️ CROSS-REPO`)', /⚠️ CROSS-REPO/],
    ['la première action du cycle (`✓ worktree monté …`)', /✓ worktree monté/],
  ];

  it(`${CROSS_REPO_FILE} § Variante cross-repo : bandeau, PUIS enchaînement du cycle — DANS CET ORDRE`, () => {
    const t = transcrit();
    const positions = ANCRES_FORME.map(([quoi, motif]) => {
      const i = t.search(motif);
      expect(
        i,
        `${CROSS_REPO_FILE} § Variante cross-repo : ${quoi} a disparu du ` +
          `transcrit. Il enseigne la forme du chemin nominal cross-repo : le ` +
          `bandeau (seule trace du changement de dépôt), puis le cycle.`
      ).toBeGreaterThan(-1);
      return i;
    });
    expect(
      positions[0] < positions[1],
      `${CROSS_REPO_FILE} § Variante cross-repo : ${ANCRES_FORME[0][0]} ne précède ` +
        `plus ${ANCRES_FORME[1][0]}. Le bandeau est rendu AVANT le premier effet ` +
        `de bord, jamais après.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : remettre `Procéder ? (oui / non)`, l'en-tête
  // `⛔ Gate — …`, une ligne de signal `(i) … — …` ou `[utilisateur] oui` dans
  // le transcrit → rouge, en nommant ce qui est revenu.
  it(`${CROSS_REPO_FILE} § Variante cross-repo : ni gate, ni question, ni réponse`, () => {
    const t = transcrit();
    for (const [quoi, motif] of [
      ["l'en-tête de gate (`⛔ Gate — …`)", /⛔ Gate/],
      ['la question `Procéder ?`', /Procéder \?/],
      ['la réponse `[utilisateur] oui`', /\[utilisateur\] oui/],
    ]) {
      expect(
        motif.test(t),
        `${CROSS_REPO_FILE} § Variante cross-repo : ${quoi} est encore là. Un id ` +
          `trouvé seulement dans \`$HOME/.claude\` est une résolution DÉTERMINISTE ` +
          `— aucune gate (D2 de specs/skill-150.md) : l'exemple enseignerait une ` +
          `question que le skill ne pose plus.`
      ).toBe(false);
    }
    expect(
      signauxDe(t),
      `${CROSS_REPO_FILE} § Variante cross-repo : le transcrit porte une ligne de ` +
        `signal de gate — aucun signal ne s'arme sur ce cas.`
    ).toEqual([]);
  });

  // Finding de revue SKILL-236 n° 4 : « rien n'a été deviné, aucune gate »
  // présentait l'absence de gate comme une CONSÉQUENCE de la résolution non
  // devinée — donc un dépôt deviné en armerait une. Depuis SKILL-236 (D3/D4),
  // il n'existe plus de gate à l'Étape 5, dans aucun cas : un dépôt qui serait
  // deviné fait échouer `resolve` dès l'Étape 1. Le transcrit ne rattache donc
  // plus rien à « deviné ».
  //
  // ⚠️ Mutation-témoin : rétablir « rien n'a été deviné, aucune gate » dans le
  // transcrit → rouge.
  it(`${CROSS_REPO_FILE} § Variante cross-repo : l'absence de gate n'est pas conditionnée à un dépôt non deviné`, () => {
    expect(
      /deviné/.test(transcrit()),
      `${CROSS_REPO_FILE} § Variante cross-repo : le transcrit parle encore d'un ` +
        `dépôt « deviné » — il laisse entendre qu'un dépôt deviné armerait une gate, ` +
        `or un id ambigu fait échouer \`resolve\` à l'Étape 1 (D1 de specs/skill-236.md) ` +
        `et l'Étape 5 n'a plus de gate.`
    ).toBe(false);
  });

  // Le titre et le commentaire de CETTE famille, lus comme donnée dans le
  // source de ce fichier. Sans ce cas, R6 asserterait la forme tout en se
  // décrivant comme un test de présence — et le prochain lecteur, croyant la
  // présence seule verrouillée, « simplifierait » les deux ancres ajoutées.
  //
  // ⚠️ Mutation-témoin : laisser le titre et le commentaire de R6 parler de
  // « contient toujours … » sans jamais nommer la FORME → rouge.
  it(`${SOI} : le titre et le commentaire de R6 disent la FORME, pas la seule présence`, () => {
    const lignes = lireOuVide(SOI).split('\n');
    const iDescribe = lignes.findIndex((l) => /^describe\('R6 /.test(l));
    expect(
      iDescribe,
      `${SOI} : aucun \`describe('R6 …\` — l'ancre de ce cas est morte.`
    ).toBeGreaterThan(-1);
    expect(
      /forme/i.test(lignes[iDescribe]),
      `${SOI} : le titre de R6 ne nomme pas la FORME (trouvé : ` +
        `${JSON.stringify(lignes[iDescribe])}). Une famille qui asserte la forme ` +
        `en se disant test de présence invite à retirer ce qu'elle vient de gagner.`
    ).toBe(true);
    // Le commentaire de tête de la famille : les lignes `//` contiguës qui
    // suivent immédiatement la ligne du `describe`.
    let k = iDescribe + 1;
    const commentaire = [];
    while (lignes[k] !== undefined && /^\s*\/\//.test(lignes[k])) {
      commentaire.push(lignes[k]);
      k++;
    }
    expect(
      /forme/i.test(commentaire.join('\n')),
      `${SOI} : le commentaire de tête de R6 ne nomme pas la FORME — il n'y a ` +
        `alors nulle part où lire POURQUOI deux ancres se sont ajoutées aux ` +
        `trois de SKILL-134 (SKILL-139, D5).`
    ).toBe(true);
  });
});

describe('R7 (SKILL-134, § Tests 7) — /reflect et /improve-skill gardent leur régime au cas par cas', () => {
  // Leur question est le PRODUIT du skill (promouvoir / ouvrir / passer ?),
  // pas une autorisation redondante : D1 ne s'y applique pas (D8).
  //
  // ⛔ Bornée à LEUR section — pas de lecture du fichier entier : « au cas par
  // cas » existe SEPT fois dans commands/reflect.md, dont trois seulement dans
  // la section (constaté le 2026-09-15 : lignes 315, 333, 345 ; les quatre
  // autres sont aux Étapes 5 et au § Scan cross-projet). Un test non borné
  // resterait vert après suppression de celles de la section.
  //
  // ⚠️ Mutation-témoin : retirer « au cas par cas » DE LA SECTION de
  // commands/reflect.md (les trois occurrences) → rouge.
  for (const rel of [REFLECT_FILE, IMPROVE_FILE]) {
    it(`${rel} § ${RECAP_MATURE} : « au cas par cas » y est, « défaut oui » n’y est pas`, () => {
      const plat = platir(corps(sectionOuEchec(rel, RECAP_MATURE)));
      expect(
        /au cas par cas/i.test(plat),
        `${rel} § ${RECAP_MATURE} : la locution « au cas par cas » a disparu — ` +
          `c'est elle qui distingue cette question (le PRODUIT du skill) de ` +
          `l'autorisation redondante que SKILL-134 supprime ailleurs (D8).`
      ).toBe(true);
      expect(
        /d[ée]faut oui/i.test(plat),
        `${rel} § ${RECAP_MATURE} : « défaut oui » y est apparu — ce récap-ci ` +
          `n'a jamais porté de défaut, et D8 le laisse hors-scope.`
      ).toBe(false);
    });
  }
});

// --- Le vocabulaire de l'aval, et la phrase de D9 -------------------------

describe('R8 (SKILL-134, § Tests 8) — le vocabulaire de l’aval a suivi la question', () => {
  // Retirer la question sans retirer ce qui l'invoque laisserait le dépôt
  // prescrire d'attendre une chose qui n'existe plus — et MAT15 resterait
  // VERTE, puisqu'elle n'asserte que la PRÉSENCE de la chaîne « Récap avant
  // effets de bord » dans les quatre étapes mutantes. C'est le cas qui
  // manquait entièrement.
  //
  // Les trois graphies réellement présentes avant ce ticket (`grep -n
  // "aval" commands/mature.md`, 2026-09-15 : l. 236, 375, 415, 540, 556, plus
  // la prose du § Récap l. 602). ⛔ Le motif ne peut PAS être le mot `aval`
  // nu : `commands/mature.md` § Étape 5 porte légitimement « rien en aval ne
  // le rattrape », au sens « en aval du flux », qui n'a rien à voir.
  //
  // ⛔ SKILL-236 (D4) : plus AUCUNE graphie d'aval n'est légitime. Jusqu'ici le
  // motif exemptait, par un lookahead, « l'aval de cette/la gate » — l'aval de
  // la gate du § Récap, qui existait quand un signal l'armait (D10). Cette gate
  // a disparu avec son dernier signal : une clause qui attendrait « l'aval de
  // la gate » prescrirait d'attendre une réponse jamais posée — exactement ce
  // que `CONDITION_GATE`, plus bas, interdit dans les sections qu'il balaie.
  // L'exemption retirée, ce motif garde aussi les sections que `CONDITION_GATE`
  // ne balaie pas (Étape 1, Étape 5.5, fichiers d'étape). Seul « en aval » (au
  // sens du flux, ci-dessus) reste hors motif — il n'est précédé d'aucun
  // déterminant visé.
  const AVAL = /(?:l['’]|son |m[êe]me )aval/g;

  // ⚠️ Mutation-témoin : restaurer « avant l'aval du § Récap avant effets de
  // bord » sec à l'Étape 4 de /mature → rouge.
  // ⚠️ Mutation-témoin 2 (SKILL-236) : écrire « la pose du triplet attend
  // l'aval de la gate » à l'Étape 5.5 de /mature → rouge (vert tant que le
  // lookahead exemptait la gate).
  it(`${MATURE_FILE} : plus aucune clause ne prescrit d’attendre « l’aval » du récap`, () => {
    // Aplati : la prose de ce dépôt est enroulée à la main, et « l'aval de
    // cette gate » peut tomber à cheval sur deux lignes — un scan ligne à ligne
    // rougirait sur un simple point d'enroulement.
    // SKILL-173 : le périmètre s'étend aux fichiers d'étape de /mature.
    const plat = platir([MATURE_FILE, ...MATURE_STEPS].map(lireOuVide).join('\n'));
    const occurrences = [...plat.matchAll(AVAL)].map((m) =>
      plat.slice(Math.max(0, m.index - 70), m.index + 70)
    );
    expect(
      occurrences,
      `${MATURE_FILE} : une clause attend encore « l'aval » de quelque chose. ` +
        `L'aval du § Récap N'EXISTE PLUS : le bandeau ne demande rien, et la gate ` +
        `du § Récap a disparu (SKILL-236, D4) — « l'aval de la gate » n'est pas ` +
        `une issue. La mutation se borne au RENDU DU BANDEAU, sans autre condition.`
    ).toEqual([]);
  });

  // La moitié CONDITIONNELLE de la distinction, et elle se mesure sur le CORPS
  // de la section, titre exclu. ⛔ Ni `/gate/i` nu, ni lecture titre compris :
  // le site « Étape 4 — Gate de fermeture » porte le mot dans son PROPRE TITRE,
  // et l'assertion y serait vraie d'office — une compression de la clause en
  // « … avant le rendu du bandeau du § Récap : fermer une escalade … », qui
  // supprime toute la moitié conditionnelle, resterait VERTE (faux vert trouvé
  // en revue, même mode d'échec que celui documenté par MAT47).
  //
  // ⚠️ INVERSÉE par SKILL-236 (D4) : la gate du § Récap a disparu, et chaque
  // « et, quand la gate y est armée, la réponse à cette gate » avec elle. La
  // moitié « rendu du bandeau » reste due ; la moitié conditionnelle est
  // désormais INTERDITE — une clause qui conditionnerait encore une mutation à
  // une gate qui n'existe plus prescrirait d'attendre une réponse jamais posée.
  const CONDITION_GATE = /quand (?:la gate|elle) (?:y )?est arm[ée]e/i;

  // ⚠️ REJOUÉE telle quelle contre les sections AMENDÉES par SKILL-140
  // (§ Tests 30) : ce ticket réécrit quatre des cinq sections balayées ici
  // (Étape 5 gagne le régime `## Inventaire`, Étape 5.5 le plancher et la
  // ligne porteuse, le § Récap la ligne `Profondeur` et le signal (vi) — ce
  // dernier depuis démoté par SKILL-142, les trois autres intacts). La
  // boucle est l'assertion — aucune n'est ajoutée : ce qu'elle garde, c'est
  // que ces réécritures n'emportent pas la distinction « rendu du bandeau » /
  // « réponse à la gate » au passage.
  //
  // ⚠️ Mutation-témoin : retirer « rendu du bandeau » d'UNE des sections →
  // rouge, en nommant cette section.
  // ⚠️ Mutation-témoin 2 (SKILL-236) : rétablir à l'Étape 4 « ni, quand la
  // gate y est armée, avant la réponse à cette gate » → rouge.
  for (const titre of [
    'Étape 4 — Gate de fermeture',
    'Étape 5 — Maturer',
    'Étape 6 — Poser le triplet',
    RECAP_MATURE,
  ]) {
    it(`${MATURE_FILE} § ${titre} : borne la mutation au rendu du bandeau, sans réponse à une gate`, () => {
      const plat = platir(corps(sectionOuEchec(MATURE_FILE, titre)));
      expect(
        /rendu du bandeau/i.test(plat),
        `${MATURE_FILE} § ${titre} ne nomme pas le « rendu du bandeau » — c'est ` +
          `lui, et non un aval, qui borne la première mutation (D10).`
      ).toBe(true);
      expect(
        CONDITION_GATE.test(plat),
        `${MATURE_FILE} § ${titre} conditionne encore une mutation à la gate du ` +
          `§ Récap (« quand la gate est armée ») — elle a disparu (SKILL-236, D4).`
      ).toBe(false);
    });
  }

  // SKILL-173 : la clause de l'Étape 5.5 (écriture de `## Challenge`) et celle de
  // `## Inventaire` ont quitté le tronc avec leur corps — elles sont repointées
  // vers leur fichier d'étape, même assertion, même fond.
  for (const rel of ['steps/mature-challenge.md', 'steps/mature-inventaire.md']) {
    it(`${rel} : borne la mutation au rendu du bandeau, sans réponse à une gate`, () => {
      const plat = platir(lireOuVide(rel));
      expect(plat, `${rel} est absent ou vide.`).not.toBe('');
      expect(
        /rendu du bandeau/i.test(plat),
        `${rel} ne nomme pas le « rendu du bandeau » (D10).`
      ).toBe(true);
      expect(
        CONDITION_GATE.test(plat),
        `${rel} conditionne encore une écriture à la gate du § Récap — elle a ` +
          `disparu (SKILL-236, D4 ; § Portée 3).`
      ).toBe(false);
    });
  }

  // SIXIÈME site, invisible aux deux greps du § Re-constat comme aux motifs
  // ci-dessus : le § Arguments n'a JAMAIS porté le mot « aval », il disait
  // « ne mute rien avant le récap » — locution qui, depuis D10, désigne deux
  // choses distinctes. La moitié « rendu du bandeau » reste due ici, et c'est
  // elle que ce cas garde (trouvé en revue sur SKILL-134).
  //
  // ⚠️ RÉÉCRIT par SKILL-141 (§ Tests 7), jamais supprimé : sa seconde moitié
  // assertait que ce régime arme TOUJOURS la gate par le signal (v). (v) est
  // démoté — le fait qu'il portait (« ce lot, personne ne l'a énuméré ») se lit
  // désormais sur la ligne `Lot` du bandeau, et ce mode d'entrée n'arme plus
  // rien. Supprimer le cas rendrait la puce muette sur ce qu'elle produit ; le
  // réécrire est ce qui l'en empêche.
  //
  // ⚠️ Mutation-témoin 1 : réécrire « ne mute rien avant le récap » sec au
  // § Arguments → rouge.
  // ⚠️ Mutation-témoin 2 : rétablir « que ce régime arme **toujours** par le
  // signal (v) » → rouge.
  it(`${MATURE_FILE} § Arguments : « sans argument » nomme le rendu du bandeau, et n’arme plus la gate`, () => {
    const plat = platir(corps(sectionOuEchec(MATURE_FILE, 'Arguments')));
    expect(
      /rendu du bandeau/i.test(plat),
      `${MATURE_FILE} § Arguments : la clause « sans argument » dit encore « avant ` +
        `le récap » sec. Depuis D10 cette locution désigne DEUX choses — le rendu ` +
        `du bandeau et la réponse à la gate — et l'agent peut satisfaire la clause ` +
        `à la lettre en mutant juste après le bandeau.`
    ).toBe(true);
    expect(
      /signal \(v\)|arme\s*\*{0,2}\s*toujours|toujours\s*\*{0,2}\s*par le signal/i.test(
        plat
      ),
      `${MATURE_FILE} § Arguments : la clause dit encore que ce régime arme la ` +
        `gate par le signal (v). Ce signal est DÉMOTÉ (SKILL-141) : la clause ` +
        `prescrirait un arrêt que le § Récap ne rend plus, sur un mode d'entrée ` +
        `que le titre du skill met lui-même en avant.`
    ).toBe(false);
    expect(
      /mention\s*\*{0,2}\s*de constitution/i.test(plat),
      `${MATURE_FILE} § Arguments : la clause ne dit pas ce que ce régime produit ` +
        `À LA PLACE — la MENTION DE CONSTITUTION que porte la ligne \`Lot\` du ` +
        `bandeau. Retirer l'armement sans écrire ce qui le remplace laisse la ` +
        `puce muette sur le seul fait que (v) rendait visible.`
    ).toBe(true);
  });

  // Hors-scope ACTIF de SKILL-141 (§ Tests 8), assertion POSITIVE : la seconde
  // moitié de la puce est une CONDUITE, pas un armement — elle ne bouge pas.
  // Le geste le plus probable d'un implémenteur pressé est de réécrire la puce
  // EN ENTIER et d'emporter l'interdit avec l'armement démoté.
  //
  // ⚠️ Mutation-témoin : retirer « Il ne devine jamais un lot depuis le
  // backlog » du § Arguments → rouge.
  it(`${MATURE_FILE} § Arguments : « sans argument » interdit toujours de DEVINER un lot depuis le backlog`, () => {
    const plat = platir(corps(sectionOuEchec(MATURE_FILE, 'Arguments')));
    expect(
      /ne devine\s*\*{0,2}\s*jamais\*{0,2}\s*un lot/i.test(plat),
      `${MATURE_FILE} § Arguments : la clause n'interdit plus de deviner un lot ` +
        `depuis le backlog. C'est une CONDUITE, que SKILL-141 ne relâche pas : ` +
        `démoter le signal (v) retire un arrêt, jamais la règle qui empêche le ` +
        `skill de se fabriquer un lot que personne n'a demandé.`
    ).toBe(true);
    expect(
      /backlog/i.test(plat),
      `${MATURE_FILE} § Arguments : la clause ne nomme plus le BACKLOG — c'est ` +
        `de lui, nommément, que le lot ne se devine pas (« tous les \`maturing\` » ` +
        `n'est pas ce que l'utilisateur a dit).`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : restaurer « contrairement au récap de fin, dont le
  // défaut est « oui » » → rouge.
  // ⚠️ RÉÉCRIT par SKILL-236 (D4) : la gate du § Récap a disparu, l'arbitrage
  // REDEVIENT le seul arrêt bloquant du skill — la phrase qui disait « la gate
  // … en est un second » est réécrite. Mutation-témoin 2 : la restaurer →
  // rouge.
  it(`${MATURE_FILE} § Étape 3 : seul arrêt bloquant, sans gate au § Récap ni récap à défaut « oui »`, () => {
    const plat = platir(corps(sectionOuEchec(MATURE_FILE, 'Étape 3 — Arbitrage')));
    expect(
      /seul\*{0,2}\s*\*{0,2}arr[êe]t bloquant/i.test(plat),
      `${MATURE_FILE} § Étape 3 ne dit plus que l'arbitrage est le seul arrêt ` +
        `bloquant du skill — c'est vrai depuis que la gate du § Récap a disparu ` +
        `(SKILL-236, D4).`
    ).toBe(true);
    expect(
      /en est un second/i.test(plat),
      `${MATURE_FILE} § Étape 3 dit encore que la gate du § Récap est un second ` +
        `arrêt bloquant — elle a disparu (SKILL-236, D4).`
    ).toBe(false);
    expect(
      /d[ée]faut est «\s*oui\s*»|d[ée]faut oui/i.test(plat),
      `${MATURE_FILE} § Étape 3 dit encore que le récap de fin a « oui » pour ` +
        `défaut — il n'a plus de défaut du tout (D3/D10).`
    ).toBe(false);
    expect(
      /aucun d[ée]faut implicite/i.test(plat),
      `${MATURE_FILE} § Étape 3 : l'arbitrage d'escalade ne dit plus n'avoir ` +
        `« aucun défaut implicite » — c'est la clause qui RESTE vraie, et la ` +
        `réécriture ne doit pas l'emporter avec le reste.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : restaurer « attend une confirmation explicite, donc
  // aucun changement de repo n'a lieu en silence » sec → rouge.
  // ⚠️ RÉÉCRIT par SKILL-150 (D2), puis par SKILL-236 (D1/D3) : la
  // confirmation a été « conditionnée au mode », puis « à `ambiguous` » ; elle
  // n'existe plus. Un id ambigu fait échouer `resolve`, relayé comme un
  // introuvable — aucune question.
  // ⚠️ Mutation-témoin 2 : rétablir « conditionnée au mode » ou « conditionnée
  // à `ambiguous` » → rouge.
  it(`${SDD_FILE} § Étape 1.1 : plus de confirmation — l'id ambigu fait échouer \`resolve\``, () => {
    const plat = platir(corps(sectionOuEchec(SDD_FILE, 'Étape 1.1')));
    expect(
      /conditionn[ée]e (?:à `?ambiguous`?|au mode)/i.test(plat),
      `${SDD_FILE} § Étape 1.1 conditionne encore une confirmation — au mode ou à ` +
        `\`ambiguous\`. Le champ a quitté le JSON et la gate de l'Étape 5 a ` +
        `disparu (SKILL-236, D2/D3).`
    ).toBe(false);
    expect(
      /ambigu\*{0,2}, et `resolve` sort en non-zéro/i.test(plat),
      `${SDD_FILE} § Étape 1.1 ne dit pas qu'un id ambigu (deux dépôts git ` +
        `distincts) fait sortir \`resolve\` en non-zéro (SKILL-236, D1).`
    ).toBe(true);
    expect(
      /sans aucune question/i.test(plat),
      `${SDD_FILE} § Étape 1.1 ne dit pas que le cas \`same-repo\` à racines de ` +
        `chemin différentes change l'arbre affiché par la ligne \`Repo\` SANS ` +
        `aucune question — c'est le cas que cette même section admet, et le seul ` +
        `où le bandeau est la seule trace du changement (D10).`
    ).toBe(true);
  });
});

describe('R9 (SKILL-134, § Tests 9) — la phrase de D9 est écrite, pas seulement décidée', () => {
  // Sans assertion, le seul garde-fou contre la récidive n=3 du candidat
  // `recap-barriere-inobservable-en-un-tour` serait de la prose.
  //
  // ⚠️ Mutation-témoin : retirer la phrase du § Récap de commands/mature.md
  // → rouge.
  it(`${MATURE_FILE} § ${RECAP_MATURE} : le bandeau, non interrogatif, est rendu avant les mutations dans le même tour`, () => {
    const plat = platir(corps(sectionOuEchec(MATURE_FILE, RECAP_MATURE)));
    expect(
      /rendu avant les mutations dans le m[êe]me tour/i.test(plat),
      `${MATURE_FILE} § ${RECAP_MATURE} ne dit pas que le bandeau est « rendu ` +
        `avant les mutations dans le même tour ». C'est la phrase qui rend la ` +
        `barrière SATISFAISABLE : « avant la première mutation » et « défaut ` +
        `oui » ne l'étaient pas ensemble (D9).`
    ).toBe(true);
    expect(
      /n['’]est pas interrogatif/i.test(plat),
      `${MATURE_FILE} § ${RECAP_MATURE} : la RAISON (le bandeau n'est pas ` +
        `interrogatif, donc il n'attend aucune réponse) a disparu — sans elle, ` +
        `le prochain lecteur réintroduit la question pour « rendre la barrière ` +
        `réelle » (D9).`
    ).toBe(true);
  });
});

// --- Le renversement de D9 (SKILL-98) est marqué chez lui -----------------

describe('R11 (SKILL-134, § Tests 11) — les TROIS bandeaus de supersession sont posés et bornés', () => {
  // Via `estBandeauDe` du helper partagé — jamais une regex locale (Q1 de
  // commands-shape-coherence.test.js, qui liste ce fichier parmi les migrés).
  //
  // Le dépôt a déjà écrit qu'« un bandeau oublié ne rougit NULLE PART »
  // (specs/skill-125.md) ; MAT43 et MAT48 sont les précédents qui l'assertent.
  const lignesBandeau = () =>
    lireOuVide(SKILL98_FILE)
      .split('\n')
      .filter((l) => l.includes(texteBandeau('SKILL-134')));

  // TROIS sites, pas deux : le § Re-constat du ticket n'en avait compté que
  // deux, et la cellule `| ## Récap avant effets de bord | récap +
  // confirmation, défaut oui (D9) |` du tableau de structure de « ### D2 »
  // restait NUE — un lecteur qui ouvre specs/skill-98.md pour connaître la
  // structure contractuelle de commands/mature.md y lisait, en tête de fichier,
  // un contrat que MAT13 et R4 rougissent désormais (trouvé en revue ; « un
  // bandeau oublié ne rougit NULLE PART », specs/skill-125.md).
  //
  // ⚠️ Mutation-témoin : retirer l'un des trois bandeaus → rouge.
  it(`${SKILL98_FILE} porte TROIS bandeaus nommant SKILL-134 — un par section supersédée`, () => {
    const lignes = lignesBandeau();
    expect(
      lignes.length,
      `${SKILL98_FILE} : ${lignes.length} bandeau(x) nommant SKILL-134, trois ` +
        `attendus — un en tête de « ### D2 » (la ligne du récap dans le tableau ` +
        `de structure), un en tête de « ### D9 », un sur l'item 13 du § Tests. Le ` +
        `précédent du dépôt est un bandeau PAR SECTION supersédée, pas un par ` +
        `ticket (specs/skill-101.md en a posé deux sur specs/skill-99.md).`
    ).toBe(3);
    for (const ligne of lignes) {
      expect(
        estBandeauDe(ligne.trim(), 'SKILL-134'),
        `${SKILL98_FILE} : la ligne ${JSON.stringify(ligne)} n'est pas de la ` +
          `forme canonique du dépôt (blockquote, ⚠️, gras).`
      ).toBe(true);
    }
  });

  // ⚠️ Mutation-témoin : déplacer le bandeau de D9 ailleurs qu'en tête de sa
  // section, ou celui de l'item 13 hors du § Tests → rouge.
  it(`${SKILL98_FILE} : chaque bandeau est ATTACHÉ à la section qu’il supersède`, () => {
    const lignes = lireOuVide(SKILL98_FILE).split('\n');

    const iD2 = lignes.findIndex((l) => /^### D2 —/.test(l));
    expect(iD2, `${SKILL98_FILE} : la section « ### D2 — … » est introuvable.`).toBeGreaterThan(-1);
    let k = iD2 + 1;
    while (lignes[k] !== undefined && lignes[k].trim() === '') k++;
    expect(
      estBandeauDe((lignes[k] ?? '').trim(), 'SKILL-134'),
      `${SKILL98_FILE} : la première ligne non vide de « ### D2 » n'est pas le ` +
        `bandeau (trouvé : ${JSON.stringify(lignes[k])}). Le tableau de structure ` +
        `de cette section porte la cellule « récap + confirmation, défaut oui ` +
        `(D9) », rendue FAUSSE par SKILL-134 : sans bandeau, elle se lit comme le ` +
        `contrat vivant de commands/mature.md.`
    ).toBe(true);

    const iD9 = lignes.findIndex((l) => /^### D9 —/.test(l));
    expect(iD9, `${SKILL98_FILE} : la section « ### D9 — … » est introuvable.`).toBeGreaterThan(-1);
    // Première ligne non vide après le titre : ce doit être le bandeau.
    let j = iD9 + 1;
    while (lignes[j] !== undefined && lignes[j].trim() === '') j++;
    expect(
      estBandeauDe((lignes[j] ?? '').trim(), 'SKILL-134'),
      `${SKILL98_FILE} : la première ligne non vide de « ### D9 » n'est pas le ` +
        `bandeau (trouvé : ${JSON.stringify(lignes[j])}). Un bandeau détaché de ` +
        `sa section ne supersède rien de repérable.`
    ).toBe(true);

    const iItem13 = lignes.findIndex((l) => /^13\. /.test(l));
    expect(
      iItem13,
      `${SKILL98_FILE} : l'item 13 du § Tests est introuvable — l'ancre du ` +
        `second bandeau est morte.`
    ).toBeGreaterThan(-1);
    const iBandeau13 = lignes.findIndex(
      (l, i) => i > iItem13 && estBandeauDe(l.trim(), 'SKILL-134')
    );
    const iItem14 = lignes.findIndex((l) => /^14\. /.test(l));
    expect(
      iBandeau13 > iItem13 && (iItem14 === -1 || iBandeau13 < iItem14),
      `${SKILL98_FILE} : aucun bandeau entre l'item 13 et l'item 14 du § Tests. ` +
        `L'item 13 (« Récap + confirmation à défaut oui ») est rendu FAUX par ` +
        `SKILL-134 : sans bandeau, il se lit comme un contrat vivant.`
    ).toBe(true);
  });

  // ⛔ Un bandeau se cherche APRÈS le titre de sa section, jamais par le
  // PREMIER `estBandeauDe` du fichier : depuis qu'un troisième bandeau est posé
  // en tête de « ### D2 », qui précède D9, un `findIndex` nu lirait le mauvais
  // blockquote et asserterait la borne de D9 sur le texte de D2.
  const blockquoteApres = (lignes, reTitre) => {
    const iTitre = lignes.findIndex((l) => reTitre.test(l));
    expect(iTitre, `${SKILL98_FILE} : section ${reTitre} introuvable.`).toBeGreaterThan(-1);
    const i = lignes.findIndex((l, k) => k > iTitre && estBandeauDe(l.trim(), 'SKILL-134'));
    expect(
      i,
      `${SKILL98_FILE} : aucun bandeau SKILL-134 après ${reTitre}.`
    ).toBeGreaterThan(-1);
    // Le blockquote entier : la ligne du bandeau et toutes les lignes `>` qui
    // la suivent. ⛔ Les marqueurs `>` sont RETIRÉS avant l'aplatissement : sans
    // cela, une locution enroulée entre deux lignes du blockquote devient
    // « restent > vivantes » et aucune assertion de contenu ne la retrouve —
    // faux rouge qui dépend du seul point d'enroulement.
    let fin = i;
    while (lignes[fin + 1] !== undefined && lignes[fin + 1].trim().startsWith('>')) fin++;
    const sansChevrons = lignes
      .slice(i, fin + 1)
      .map((l) => l.replace(/^\s*>\s?/, ''))
      .join('\n');
    return platir(sansChevrons);
  };

  // ⚠️ Mutation-témoin : retirer de ce bandeau la mention des autres lignes du
  // tableau → rouge. Un bandeau non borné déclarerait périmés les onze autres
  // titres de section, que le § Tests de skill-98 utilise encore comme ancres.
  it(`${SKILL98_FILE} : le bandeau de D2 BORNE ce qu’il supersède`, () => {
    const plat = blockquoteApres(lireOuVide(SKILL98_FILE).split('\n'), /^### D2 —/);
    expect(
      /Récap avant effets de bord/.test(plat),
      `${SKILL98_FILE} : le bandeau de D2 ne nomme pas la LIGNE du tableau qu'il ` +
        `supersède (« ## Récap avant effets de bord »).`
    ).toBe(true);
    expect(
      /restent vivantes/i.test(plat),
      `${SKILL98_FILE} : le bandeau de D2 n'est pas BORNÉ — il ne dit pas que les ` +
        `autres lignes du tableau de structure restent vivantes. SKILL-134 ne ` +
        `renomme aucune section : un bandeau non borné périmerait des ancres que ` +
        `le § Tests de ce ticket-là utilise encore.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer la borne du bandeau de D9 (le réduire à
  // « Supersédé par SKILL-134 : … » sans nommer ce qui RESTE vivant) → rouge.
  it(`${SKILL98_FILE} : le bandeau de D9 BORNE ce qu’il supersède`, () => {
    const plat = blockquoteApres(lireOuVide(SKILL98_FILE).split('\n'), /^### D9 —/);
    expect(
      /r[ée]cap/i.test(plat),
      `${SKILL98_FILE} : le bandeau de D9 ne dit pas que c'est la clause de ` +
        `RÉCAP qu'il supersède.`
    ).toBe(true);
    expect(
      /--date/.test(plat) && /restent vivantes/i.test(plat),
      `${SKILL98_FILE} : le bandeau de D9 n'est pas BORNÉ — il ne dit pas que ` +
        `les deux autres clauses de la section (l'appel \`mature\` par l'outil, ` +
        `le \`--date\` obligatoire) restent vivantes. MAT12 les tient vertes en ` +
        `se réclamant nommément de « SKILL-98, D9 » : un bandeau non borné ` +
        `déclarerait périmé un contrat que le dépôt teste encore.`
    ).toBe(true);
  });
});

// --- SKILL-139 : « afficher » et « armer » sont deux gestes ---------------
//
// D1 de specs/skill-139.md. Avant ce ticket, la ligne `Challenge  : cas
// <0|1|2|3> → …` était un champ INCONDITIONNEL du bandeau et le tableau de
// dosage rend toujours un cas, cas 0 compris : le signal du dosage était donc
// armé à CHAQUE passe, la gate rendue à 100 % des invocations, et la clause
// « aucun signal → aucune question, le chemin est nominal » ne décrivait aucun
// cas atteignable pour `/mature`. Le geste d'AFFICHER une proposition et celui
// d'ARMER la gate ont été dissociés : la ligne reste affichée (D2), seul
// l'armement devenait conditionnel.
//
// ⛔ SKILL-150 (D1 de specs/skill-150.md) va au bout de cette dissociation : le
// dosage et la revue `none` ne sont plus des PROPOSITIONS que la gate
// arbitrerait, mais des DÉCISIONS du skill, affichées au bandeau et appliquées
// dans le même tour. Le signal qui les gardait a quitté la liste, et avec lui
// les familles R139.1-2 (« le prédicat d'armement vit dans la prose du
// signal ») et R139.3-4 (« l'Étape 5.5 renvoie au prédicat ») — RETIRÉES par
// le § Tests de specs/skill-150.md, faute de sujet : il n'y a plus de prédicat
// d'armement du dosage, ni ici ni ailleurs. R139.5-8 ci-dessous est RÉÉCRITE :
// le chemin nominal n'a plus AUCUNE question, quel que soit le dosage.
//
// ⛔ Aucun test ne peut observer un agent en train de s'arrêter : ces cas
// portent sur le TEXTE, comme tout ce fichier (limite déclarée en tête).

describe('R139.5-8 (SKILL-139, § Tests 5 à 8, réécrite par SKILL-150) — le chemin nominal n’a aucune question, et son prix est écrit', () => {
  // ⚠️ Mutation-témoin : supprimer la phrase → rouge. Sans elle, la clause
  // « aucun signal → aucune question, le chemin est nominal » du § Récap
  // redevient une règle dont rien ne dit qu'elle couvre le dosage et la revue.
  it(`${MATURE_FILE} § ${RECAP_MATURE} : le chemin nominal est NOMMÉ, et il n’a aucune question`, () => {
    const plat = platir(corps(sectionOuEchec(MATURE_FILE, RECAP_MATURE)));
    expect(
      /le chemin nominal n['’]a aucune question/i.test(plat),
      `${MATURE_FILE} § ${RECAP_MATURE} : la section ne nomme pas le chemin ` +
        `nominal comme SANS question. Le dosage et la revue sont des décisions ` +
        `du skill (D1 de specs/skill-150.md) : aucun signal ne s'arme sur eux.`
    ).toBe(true);
    expect(
      /aucune question n['’]est posée/i.test(plat),
      `${MATURE_FILE} § ${RECAP_MATURE} : la section ne dit pas qu'aucune ` +
        `question n'est posée sur le chemin nominal — le lecteur suivant relira ` +
        `la gate comme inconditionnelle.`
    ).toBe(true);
    expect(
      /le cas 0 sans proposition/i.test(plat),
      `${MATURE_FILE} § ${RECAP_MATURE} : la section borne encore le chemin ` +
        `nominal au « cas 0 sans proposition \`none\` ». Depuis SKILL-150, il ne ` +
        `dépend plus du dosage : aucun cas n'arme la gate.`
    ).toBe(false);
  });

  // ⚠️ RÉÉCRIT par SKILL-236 (D4). Ce cas gardait que « le dosage ne désarme
  // pas la gate » : (i) lui était orthogonal, et une phrase qui déduisait « pas
  // de gate » du seul dosage faisait sauter la confirmation que (i) obtenait.
  // La gate a disparu : le dépôt deviné n'atteint plus le § Récap, `resolve`
  // échoue à l'Étape 1. Ce qui reste à garder, c'est que la section le DISE —
  // sans quoi « chemin nominal sans question » se relirait comme une exception
  // au dépôt deviné, qui partirait en silence.
  //
  // ⚠️ Mutation-témoin 1 : rétablir « le dosage ne désarme pas la gate » →
  // rouge. ⚠️ Mutation-témoin 2 : retirer la phrase qui renvoie l'id ambigu à
  // l'échec de `resolve` → rouge.
  it(`${MATURE_FILE} § ${RECAP_MATURE} : plus de gate — le dépôt deviné s'arrête à l'échec de \`resolve\``, () => {
    const plat = platir(corps(sectionOuEchec(MATURE_FILE, RECAP_MATURE)));
    expect(
      /le dosage ne désarme pas la gate/i.test(plat),
      `${MATURE_FILE} § ${RECAP_MATURE} : la section parle encore d'une gate que ` +
        `le dosage ne désarmerait pas — elle a disparu (SKILL-236, D4).`
    ).toBe(false);
    expect(
      /id ambigu a fait échouer `resolve`/i.test(plat),
      `${MATURE_FILE} § ${RECAP_MATURE} : la section ne dit pas pourquoi le dépôt ` +
        `deviné n'a plus besoin de gate — l'id ambigu a fait échouer \`resolve\` ` +
        `à l'Étape 1 (SKILL-236, D1).`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer la phrase de coût, ou la re-borner au seul
  // cas 0 (« En cas 0, le dosage cesse … ») → rouge. Un arbitrage dont le prix
  // n'est pas écrit se re-litige au premier agacement — et SKILL-150 étend ce
  // prix à TOUS les cas (D1).
  it(`${MATURE_FILE} § ${RECAP_MATURE} : le COÛT assumé est écrit, et il couvre tous les cas`, () => {
    const plat = platir(corps(sectionOuEchec(MATURE_FILE, RECAP_MATURE)));
    expect(
      /le dosage cesse d['’]être overridable à la volée/i.test(plat),
      `${MATURE_FILE} § ${RECAP_MATURE} : le coût n'est pas écrit. Demander un ` +
        `challenge ou un autre dosage devient un geste AVANT l'invocation, pas ` +
        `une réponse à une question (« Coût assumé »).`
    ).toBe(true);
    expect(
      /dans tous les cas/i.test(plat),
      `${MATURE_FILE} § ${RECAP_MATURE} : le coût assumé n'est pas étendu à ` +
        `TOUS les cas. SKILL-150 retire l'override à la volée partout, pas ` +
        `seulement en cas 0 (D1 de specs/skill-150.md).`
    ).toBe(true);
    expect(
      /en cas 0, le dosage cesse/i.test(plat),
      `${MATURE_FILE} § ${RECAP_MATURE} : le coût est encore borné au cas 0.`
    ).toBe(false);
  });

  // Finding de revue de SKILL-150 : le « Coût assumé » renvoyait TOUT ce qui a
  // été décidé à `challenges.mjs summary`, qui n'enregistre que les fiches du
  // dosage de challenge (en-tête de tools/review-log/challenges.mjs) — la revue
  // `none` décidée n'y figure pas. Chaque décision nomme donc SON canal de
  // lecture a posteriori : `summary` pour le dosage, `exec.review` du ticket
  // pour la revue.
  //
  // ⚠️ Mutation-témoin : réécrire la fin du paragraphe en « Ce qui a été
  // décidé se lit a posteriori par `challenges.mjs summary` » → rouge.
  it(`${MATURE_FILE} § ${RECAP_MATURE} : le coût assumé nomme un canal a posteriori PAR décision`, () => {
    const plat = platir(corps(sectionOuEchec(MATURE_FILE, RECAP_MATURE)));
    const m = plat.match(/Coût assumé\.(.*?)(?:⛔|$)/);
    expect(m, `${MATURE_FILE} § ${RECAP_MATURE} : paragraphe « Coût assumé » introuvable.`).not.toBeNull();
    const para = m?.[1] ?? '';
    for (const [quoi, motif] of [
      ['le dosage → `challenges.mjs summary`', /dosage décidé se lit a posteriori par `challenges\.mjs summary`/],
      ['la revue → `exec.review` du ticket', /revue décidée, dans le `exec\.review`/],
    ]) {
      expect(
        motif.test(para),
        `${MATURE_FILE} § ${RECAP_MATURE}, « Coût assumé » : ne nomme pas le canal ` +
          `a posteriori de ${quoi}. \`summary\` n'enregistre que le dosage de ` +
          `challenge ; y renvoyer la revue annonce un contrôle qui ne la contient pas.`
      ).toBe(true);
    }
  });

  // D2 de specs/skill-139.md : la ligne `Challenge` du bandeau reste un champ
  // INCONDITIONNEL — c'est de l'information que l'utilisateur ne lit nulle part
  // ailleurs, et le bandeau est précisément ce qui informe sans demander.
  // SKILL-150 n'y touche pas : c'est même désormais le SEUL endroit où le
  // dosage décidé est visible avant la mutation.
  //
  // ⚠️ Mutation-témoin 1 : retirer le cas `0` du gabarit (`cas <1|2|3>`) →
  // rouge. ⚠️ Mutation-témoin 2 : conditionner la ligne au dosage (lui ajouter
  // une variante `| ⚠️ omise en cas 0`, ou un « seulement si … ») → rouge.
  //
  // ⛔ Le verrou « inconditionnelle » porte sur le RENDU du champ
  // (`renduDuChamp`, cf. son commentaire), jamais sur le contenu de sa
  // sous-entrée `signaux :` : D2 décide que le champ est AFFICHÉ à toutes les
  // passes, rien de plus. Interdire « quand » dans ce que l'agent déclare avoir
  // lu serait un verrou plus large que la décision qu'il porte — et il
  // rougirait sur SKILL-140 avec un diagnostic faux.
  it(`${MATURE_FILE} § ${RECAP_MATURE} : la ligne \`Challenge\` du bandeau reste INCONDITIONNELLE`, () => {
    const entree = entreeBandeau(bandeauMature(), 'Challenge');
    expect(
      entree,
      `${MATURE_FILE} § ${RECAP_MATURE} : le bandeau ne porte plus de champ ` +
        `\`Challenge\`. C'est le seul endroit où le dosage DÉCIDÉ est visible ` +
        `avant la première mutation.`
    ).not.toBeNull();
    // ⚠️ Asserté sur `renduDuChamp(entree)` et non sur `entree` : outre le
    // gabarit, cette assertion garantit que la découpe n'a pas rendu le verrou
    // suivant VIDE — un `renduDuChamp` qui rendrait la chaîne nulle laisserait
    // passer n'importe quelle conditionnalité sans qu'aucun test ne bouge.
    const rendu = renduDuChamp(entree);
    expect(
      /Challenge\s+: cas <0\|1\|2\|3> →/.test(rendu),
      `${MATURE_FILE} § ${RECAP_MATURE} : le gabarit de la ligne \`Challenge\` ` +
        `n'est plus \`cas <0|1|2|3> → …\` (trouvé : ${JSON.stringify(rendu)}). ` +
        `Le cas 0 en fait partie, et il continue de s'afficher (D2 de ` +
        `specs/skill-139.md).`
    ).toBe(true);
    expect(
      /⚠️|⛔/.test(entree),
      `${MATURE_FILE} § ${RECAP_MATURE} : la ligne \`Challenge\` a gagné un ` +
        `marqueur de variante. Seule la ligne \`Triplet\` en porte — elle a des ` +
        `régimes ; \`Challenge\` est inconditionnelle (D2).`
    ).toBe(false);
    expect(
      /\b(?:si|quand|seulement|uniquement|sauf)\b/i.test(rendu),
      `${MATURE_FILE} § ${RECAP_MATURE} : le RENDU de la ligne \`Challenge\` ` +
        `(trouvé : ${JSON.stringify(rendu)}) a été rendu CONDITIONNEL. Le champ ` +
        `est AFFICHÉ à toutes les passes (D2). ⚠️ Ce verrou ne lit PAS la ` +
        `sous-entrée \`signaux : …\` — un plancher nommé « quand il s'applique » ` +
        `y est légitime.`
    ).toBe(false);
  });

  // R1 REJOUÉE contre la section amendée, et c'est délibérément redondant :
  // SKILL-139 puis SKILL-150 réécrivent de la prose dans ce §. Sans ce cas ici,
  // une régression de R1 introduite PAR un amendement se lirait comme un échec
  // d'une famille d'un autre ticket.
  //
  // ⚠️ Mutation-témoin : ajouter une ligne interrogative au bandeau → rouge
  // ici ET dans R1.
  it(`${MATURE_FILE} § ${RECAP_MATURE} : le bandeau AMENDÉ ne pose toujours aucune question`, () => {
    const bandeau = bandeauMature();
    expect(
      /Procéder \?/.test(bandeau),
      `${MATURE_FILE} § ${RECAP_MATURE} : le bandeau porte « Procéder ? ». Le ` +
        `bandeau informe, il ne demande pas (D1 de specs/skill-134.md).`
    ).toBe(false);
    expect(
      bandeau.split('\n').filter((l) => /\?\s*$/.test(l)),
      `${MATURE_FILE} § ${RECAP_MATURE} : le bandeau a gagné une ligne ` +
        `interrogative.`
    ).toEqual([]);
  });
});

describe('R139.13-14 (SKILL-139, § Tests 13 et 14) — les TROIS sites supersédés de specs/skill-134.md portent leur bandeau', () => {
  // `specs/skill-134.md` est `shipped` : un compte rendu daté, jamais réécrit.
  // SKILL-139 supersède sa décision sur la FORME du transcrit cross-repo, et
  // TROIS sites la portent — la décision D5, la puce de § Hors-scope qui s'y
  // réclame, et le cas 6 du § Tests qui assertait la seule présence. Le
  // précédent du dépôt est un bandeau PAR SECTION supersédée, pas un par
  // ticket (specs/skill-101.md en a posé deux sur specs/skill-99.md ; SKILL-134
  // lui-même en a posé trois sur specs/skill-98.md — R11 ci-dessus).
  //
  // ⛔ Détection par `estBandeauDe` du helper PARTAGÉ, jamais par un motif
  // recopié : ce fichier figure dans `FICHIERS_MIGRES` de
  // `commands-shape-coherence.test.js` (famille Q1), qui interdit toute regex
  // locale sur ce littéral ici. Réécrire le motif en dur rougirait Q1 — et
  // c'est POURQUOI la moitié négative du § Tests 14 vit là-bas : ce fichier ne
  // peut pas écrire le motif qu'il s'interdit.
  const lignes = () => lireOuVide(SKILL134_FILE).split('\n');

  // Le bandeau attendu APRÈS une ligne d'ancre, avant une ligne de borne : la
  // forme canonique tolère l'indentation (précédents `specs/skill-99.md:100`,
  // attaché à une puce, et `specs/skill-98.md:382`, attaché à un item numéroté).
  // ⛔ La recherche elle-même passe par `bandeauEntre` au niveau MODULE depuis
  // SKILL-141 : ce qui reste local ici, ce sont les bornes.
  const bandeauSkill139 = (iAncre, iBorne) =>
    bandeauEntre(SKILL134_FILE, 'SKILL-139', iAncre, iBorne);

  // ⚠️ Mutation-témoin : retirer le bandeau de « ### D5 » → rouge, en nommant
  // CE site. Une assertion par site, jamais un compte global : un compte de
  // trois resterait vert si deux bandeaux tombaient sur la même section.
  it(`${SKILL134_FILE} § Décision, « ### D5 » : bandeau SKILL-139 en tête de section`, () => {
    const l = lignes();
    const iD5 = l.findIndex((ligne) => /^### D5 —/.test(ligne));
    expect(
      iD5,
      `${SKILL134_FILE} : la section « ### D5 — … » est introuvable — l'ancre du ` +
        `premier bandeau est morte.`
    ).toBeGreaterThan(-1);
    let k = iD5 + 1;
    while (l[k] !== undefined && l[k].trim() === '') k++;
    expect(
      estBandeauDe((l[k] ?? '').trim(), 'SKILL-139'),
      `${SKILL134_FILE} : la première ligne non vide de « ### D5 » n'est pas le ` +
        `bandeau (trouvé : ${JSON.stringify(l[k])}). D5 déclare le transcrit ` +
        `cross-repo « aucune retouche » : rendu FAUX par SKILL-139, qui en change ` +
        `la forme. Sans bandeau, cette phrase se lit comme le contrat vivant.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer le bandeau attaché à la puce
  // `steps/cross-repo.md` du § Hors-scope → rouge, en nommant CE site.
  it(`${SKILL134_FILE} § Hors-scope, puce \`steps/cross-repo.md\` : bandeau SKILL-139 attaché à la puce`, () => {
    const l = lignes();
    const iHorsScope = l.findIndex((ligne) => /^## Hors-scope/.test(ligne));
    expect(
      iHorsScope,
      `${SKILL134_FILE} : la section « ## Hors-scope » est introuvable.`
    ).toBeGreaterThan(-1);
    const iPuce = l.findIndex(
      (ligne, i) => i > iHorsScope && /^- \*\*`steps\/cross-repo\.md`\*\*/.test(ligne)
    );
    expect(
      iPuce,
      `${SKILL134_FILE} § Hors-scope : la puce \`steps/cross-repo.md\` est ` +
        `introuvable — l'ancre du deuxième bandeau est morte.`
    ).toBeGreaterThan(-1);
    const iPuceSuivante = l.findIndex((ligne, i) => i > iPuce && /^- /.test(ligne));
    const iBandeau = bandeauSkill139(iPuce, iPuceSuivante);
    expect(
      iBandeau,
      `${SKILL134_FILE} § Hors-scope : aucun bandeau SKILL-139 entre la puce ` +
        `\`steps/cross-repo.md\` et la puce suivante. Cette puce dit « aucune ` +
        `retouche (D5) » et se réclame du § Tests 6 : les deux sont supersédés.`
    ).toBeGreaterThan(-1);
  });

  // ⚠️ Mutation-témoin : retirer le bandeau de l'item 6 du § Tests → rouge, en
  // nommant CE site.
  it(`${SKILL134_FILE} § Tests, item 6 : bandeau SKILL-139 attaché à l’item`, () => {
    const l = lignes();
    const iTests = l.findIndex((ligne) => /^## Tests/.test(ligne));
    expect(
      iTests,
      `${SKILL134_FILE} : la section « ## Tests » est introuvable.`
    ).toBeGreaterThan(-1);
    const iItem6 = l.findIndex((ligne, i) => i > iTests && /^6\. /.test(ligne));
    expect(
      iItem6,
      `${SKILL134_FILE} § Tests : l'item 6 est introuvable — l'ancre du ` +
        `troisième bandeau est morte.`
    ).toBeGreaterThan(-1);
    const iItem7 = l.findIndex((ligne, i) => i > iItem6 && /^7\. /.test(ligne));
    const iBandeau = bandeauSkill139(iItem6, iItem7);
    expect(
      iBandeau,
      `${SKILL134_FILE} § Tests : aucun bandeau SKILL-139 entre l'item 6 et ` +
        `l'item 7. L'item 6 asserte la seule PRÉSENCE de trois ancres ; R6 ` +
        `asserte désormais la FORME — l'item est rendu faux tel qu'il est écrit.`
    ).toBeGreaterThan(-1);
  });

  // § Tests 14 — moitié POSITIVE. La moitié négative (« aucune regex locale sur
  // ce littéral ») vit dans Q1 de `commands-shape-coherence.test.js`, qui liste
  // ce fichier dans `FICHIERS_MIGRES` : elle ne peut pas vivre ici sans que ce
  // fichier écrive le motif qu'il s'interdit.
  //
  // ⚠️ L'ancre est CONCATÉNÉE, jamais écrite d'un seul tenant : une chaîne
  // littérale complète serait présente dans ce fichier du seul fait de ce test,
  // et l'assertion resterait vraie après suppression de l'import — le défaut
  // « test qui se valide contre lui-même ».
  //
  // ⚠️ Mutation-témoin : retirer la ligne d'import du helper → rouge ici ET
  // dans Q1.
  it(`${SOI} : importe le helper partagé bandeau-supersession.js`, () => {
    const ancre = "from '." + '/helpers/bandeau-supersession.js';
    expect(
      lireOuVide(SOI).includes(ancre),
      `${SOI} : n'importe plus ./helpers/bandeau-supersession.js. Les trois cas ` +
        `ci-dessus passeraient alors par un motif local — et Q1 de ` +
        `commands-shape-coherence.test.js deviendrait un verrou vide sur ce ` +
        `fichier (SKILL-139, § Tests 14).`
    ).toBe(true);
  });
});

// --- SKILL-140 : la ligne `Profondeur` du bandeau, et ce qui en reste --------
//
// D5 de specs/skill-140.md : les deux gardes ne créent AUCUN arrêt nouveau. Le
// signal `profondeur d'escalade`, depuis retiré de la liste, la rejoignait pour
// cela plutôt que d'ouvrir un troisième point d'arrêt dans un skill qui en a
// déjà deux. ⚠️ SKILL-141 n'y touchait pas — il se contentait de ne pas figer
// le nombre qui le comptait, et les familles ci-dessous en ont été RE-DÉRIVÉES
// pour cette seule raison. ⛔ SKILL-142 l'a depuis DÉMOTÉ, et l'intention de D5
// en sort intacte : le plancher de dosage armait déjà le signal du dosage
// partout où ce signal s'armait, de sorte que la démotion ne retire aucun
// arrêt. R140.4 (« la puce (vi) est bornée à l'observable ») a été retirée avec
// lui, faute de sujet — son motif était écrit en tête de R140.5, elle-même
// retirée par SKILL-150 (voir plus bas).
//
// Ce qui SURVIT, et qui est le sujet des familles ci-dessous : la profondeur
// est rendue visible dans le BANDEAU (ligne `Profondeur`), jamais dans la gate.
// C'est elle que lisent le plancher de dosage (Étape 5.5) et le régime
// `## Inventaire` (Étape 5) — sans elle, l'utilisateur ne pourrait constater
// nulle part le fait sur lequel ces deux gardes s'arment.

// R140.1 (SKILL-140 § Tests 26 — le titre et la mutation-témoin de R2
// s'accordent avec `SIGNAUX_MATURE`) et R140.2 (§ Tests 27 — le mot-compte de la
// phrase d'ouverture de la gate suit la liste) : RETIRÉS par SKILL-236 (D4). R2,
// `SIGNAUX_MATURE` et la phrase « Un signal l'arme » sont partis avec la gate ;
// il ne reste ni titre, ni constante, ni liste à accorder.

describe('R140.3 (SKILL-140, § Tests 28) — le bandeau porte la ligne `Profondeur`', () => {
  // ⛔ ASSERTIONS INCHANGÉES par SKILL-142 — seul le MOTIF est réécrit. Cette
  // ligne était la donnée que la gate ne montrait pas ; depuis la démotion du
  // signal de profondeur d'escalade, elle est le SEUL endroit où la profondeur
  // se lit, et c'est sur elle que s'arment le plancher de dosage (Étape 5.5) et
  // le régime `## Inventaire` (Étape 5). La supprimer rendrait ces deux gardes
  // inconstatables par l'utilisateur — la démotion, elle, ne relâche rien.
  //
  // ⚠️ Mutation-témoin : supprimer la ligne `Profondeur` du bandeau → rouge.
  it(`${MATURE_FILE} § ${RECAP_MATURE} : le bandeau porte un champ \`Profondeur\`, non interrogatif`, () => {
    const entree = entreeBandeau(bandeauMature(), 'Profondeur');
    expect(
      entree,
      `${MATURE_FILE} § ${RECAP_MATURE} : le bandeau ne porte aucun champ ` +
        `\`Profondeur\`. C'est LUI qui rend visible la profondeur d'escalade ` +
        `(nombre de sauts, et chaîne porteuse quand elle existe) — le fait sur ` +
        `lequel s'arment le plancher de dosage de l'Étape 5.5 et le régime ` +
        `\`## Inventaire\` de l'Étape 5. Sans lui, l'utilisateur ne peut le ` +
        `constater nulle part.`
    ).not.toBeNull();
    expect(
      entree,
      `${MATURE_FILE} § ${RECAP_MATURE} : le champ \`Profondeur\` ne porte pas le ` +
        `trou \`<PROFONDEUR>\` — il afficherait une valeur qui n'est reliée à ` +
        `aucune sonde.`
    ).toContain('<PROFONDEUR>');
    expect(
      entree.split('\n').filter((l) => /\?\s*$/.test(l)),
      `${MATURE_FILE} § ${RECAP_MATURE} : le champ \`Profondeur\` pose une ` +
        `question. Le bandeau informe, il ne demande pas (D1 de ` +
        `specs/skill-134.md) — la question, c'est la gate.`
    ).toEqual([]);
  });

  // La CHAÎNE, pas son premier maillon. `<CHEMINS_SPECS_PORTEUSES>` ne réunit
  // que les porteurs DIRECTS (§ Substitutions) : alimentée par lui, la ligne
  // annonce `2+` en n'affichant que le saut 1 — précisément pas le maillon qui
  // fait passer de 1 à 2+. L'utilisateur répondrait « oui » à un fait qu'il ne
  // peut pas recouper, ce que D5 pose comme le défaut à fermer.
  //
  // ⚠️ Mutation-témoin : réalimenter la ligne de continuation par
  // `<CHEMINS_SPECS_PORTEUSES>` (les porteurs directs seuls) → rouge.
  it(`${MATURE_FILE} § ${RECAP_MATURE} : la chaîne porteuse montre TOUS les sauts, pas le seul saut 1`, () => {
    const entree = entreeBandeau(bandeauMature(), 'Profondeur') ?? '';
    expect(
      /saut 2/i.test(entree),
      `${MATURE_FILE} § ${RECAP_MATURE} : la chaîne porteuse de la ligne ` +
        `\`Profondeur\` ne montre aucun saut 2 (trouvé : ${JSON.stringify(entree)}). ` +
        `À \`2+\`, elle n'affiche alors qu'un maillon sous une étiquette qui en ` +
        `promet une chaîne.`
    ).toBe(true);
    expect(
      entree.includes('<CHEMINS_SPECS_PORTEUSES>'),
      `${MATURE_FILE} § ${RECAP_MATURE} : la ligne \`Profondeur\` est alimentée ` +
        `par \`<CHEMINS_SPECS_PORTEUSES>\`, qui ne réunit que les porteurs ` +
        `DIRECTS de tout le lot — un seul saut, et agrégés sous une étiquette au ` +
        `singulier alors que la ligne au-dessus est indexée par ticket.`
    ).toBe(false);
    expect(
      /<TICKET-ID>/.test(entree),
      `${MATURE_FILE} § ${RECAP_MATURE} : la chaîne porteuse n'est pas indexée ` +
        `par \`<TICKET-ID>\`. Sur un lot multi-tickets, elle agrégerait les ` +
        `porteurs de tous les ids en une liste dont rien ne dit à qui chacun ` +
        `appartient.`
    ).toBe(true);
  });
});

// ⛔ R140.5 (SKILL-140, findings de revue — « l'override du signal du dosage ne
// descend pas sous le plancher ») a été RETIRÉE par SKILL-150 (§ Tests de
// specs/skill-150.md), comme R140.4 l'avait été par SKILL-142 : son sujet a
// disparu. Elle gardait la puce qui ouvrait le canal d'override à la gate, et
// son renvoi au plancher de l'Étape 5.5 ; le dosage est désormais une DÉCISION
// du skill (D1), il n'existe plus de canal d'override à la volée, donc plus
// rien à borner. ⚠️ Ce qu'elle gardait n'est PAS relâché pour autant : le
// plancher s'applique sans exception — MAT59 de `mature-skill-coherence.test.js`
// l'asserte sur son domicile unique, l'Étape 5.5.

// --- SKILL-141 : trois signaux quittent la liste fermée --------------------
//
// (ii) `parked/wont`, (iii) `escalades hors lot` et (v) `lot non énuméré`
// rapportaient un FAIT que la passe traite de la même façon quelle que soit la
// réponse : leur conduite est fixée par l'Étape 6 (le STOP est maintenu),
// l'Étape 2 (les escalades hors lot restent signalées et non traitées) et le
// § Arguments (le lot ne se devine jamais depuis le backlog). « oui » n'y
// achetait rien — la question ne pouvait que STOPPER.
//
// Leur fait, lui, reste devant l'utilisateur : le bandeau le portait déjà pour
// (ii) (ligne `Triplet`, variante `⛔ STOP`) et (iii) (ligne `Escalades`,
// « hors lot, signalées et NON traitées »). (v) est le seul dont le fait
// n'était écrit nulle part — d'où la MENTION DE CONSTITUTION que la ligne `Lot`
// gagne ici, et sans laquelle la démotion serait une perte.
//
// ⛔ Aucune conduite n'est relâchée. Ce qui change, et rien d'autre : ces trois
// faits cessent de produire un arrêt bloquant.

// R141.1 (SKILL-141, § Tests 4 — « Ce qu'« oui » autorise » a exactement une
// puce par signal armé) : RETIRÉ par SKILL-236 (D4). La liste « Ce qu'« oui »
// autorise » est partie avec la gate dont elle donnait la sémantique ; il n'y a
// plus ni puce ni signal à apparier.

describe('R141.2 (SKILL-141, § Tests 5) — le bandeau porte la MENTION DE CONSTITUTION du lot', () => {
  // C'est ce qui rend la démotion de (v) sans perte : le fait « ce lot, personne
  // ne l'a énuméré » n'apparaissait NULLE PART dans le bandeau — la ligne `Lot`
  // affichait les ids, jamais leur provenance. Sans cette mention, la démotion
  // retirerait de la vue le seul des trois faits qui n'était écrit nulle part
  // ailleurs.
  //
  // ⚠️ Mutation-témoin : retirer la mention de la ligne `Lot` → rouge.
  it(`${MATURE_FILE} § ${RECAP_MATURE} : la ligne \`Lot\` dit si le lot est ÉNUMÉRÉ ou PROPOSÉ`, () => {
    const entree = entreeBandeau(bandeauMature(), 'Lot');
    expect(
      entree,
      `${MATURE_FILE} § ${RECAP_MATURE} : le bandeau ne porte aucun champ \`Lot\`.`
    ).not.toBeNull();
    const plat = platir(entree ?? '');
    expect(
      /énuméré/i.test(plat),
      `${MATURE_FILE} § ${RECAP_MATURE} : la ligne \`Lot\` ne dit pas le cas ` +
        `« énuméré par l'utilisateur » (trouvé : ${JSON.stringify(plat)}).`
    ).toBe(true);
    expect(
      /proposé/i.test(plat),
      `${MATURE_FILE} § ${RECAP_MATURE} : la ligne \`Lot\` ne dit pas le cas ` +
        `« proposé par le skill ». C'est le fait que le signal (v) portait, et ` +
        `le seul des trois démotés qui n'est écrit nulle part ailleurs : sans ` +
        `lui, la démotion devient une PERTE d'information (trouvé : ` +
        `${JSON.stringify(plat)}).`
    ).toBe(true);
  });

  // La puce (v) portait DEUX conduites, pas une : l'interdit de deviner un lot
  // depuis le backlog (§ Arguments, asserté plus haut) ET « le lot affiché EST
  // le lot : aucun id ne s'y ajoute ensuite ». La seconde n'avait aucun autre
  // domicile — la démoter sans la réécrire quelque part la ferait disparaître,
  // alors que le ticket ⛔ ne relâche AUCUNE conduite. Son domicile est la ligne
  // `Lot` du bandeau, le seul endroit où l'utilisateur voit ce qui va être muté.
  //
  // ⚠️ Mutation-témoin (finding de revue) : retirer « aucun id ne s'y ajoute
  // ensuite » de la ligne `Lot` → rouge.
  it(`${MATURE_FILE} § ${RECAP_MATURE} : la ligne \`Lot\` dit que le lot affiché EST le lot`, () => {
    const plat = platir(entreeBandeau(bandeauMature(), 'Lot') ?? '');
    expect(
      /aucun id ne s['’]y ajoute ensuite/i.test(plat),
      `${MATURE_FILE} § ${RECAP_MATURE} : la ligne \`Lot\` ne dit plus que le ` +
        `lot affiché est FIGÉ (« aucun id ne s'y ajoute ensuite »). C'est la ` +
        `seconde conduite que portait la puce (v) — distincte de l'interdit de ` +
        `deviner un lot depuis le backlog —, et elle n'a aucun autre domicile : ` +
        `sans elle, la ligne \`Lot\` devient un affichage non tenant, et la ` +
        `démotion relâche une conduite (trouvé : ${JSON.stringify(plat)}).`
    ).toBe(true);
  });

  // R1 rejouée contre la section AMENDÉE (§ Tests 6) : le bandeau gagne une
  // mention, il ne gagne pas une question. Sans ce rejeu, une régression de R1
  // introduite par cet amendement passerait inaperçue.
  //
  // ⚠️ Mutation-témoin : écrire la mention sous forme interrogative
  // (`Lot : énuméré ou proposé ?`) → rouge.
  it(`${MATURE_FILE} § ${RECAP_MATURE} : la ligne \`Lot\` amendée ne pose aucune question`, () => {
    const entree = entreeBandeau(bandeauMature(), 'Lot') ?? '';
    expect(
      /\?/.test(entree),
      `${MATURE_FILE} § ${RECAP_MATURE} : la ligne \`Lot\` porte un « ? ». Le ` +
        `bandeau informe, il ne demande pas (D1 de specs/skill-134.md) — et la ` +
        `mention de constitution est précisément ce qui REMPLACE une question.`
    ).toBe(false);
  });
});

// R141.3 (SKILL-141, § Tests 9 et 10 — la clause du dosage ne cite que des
// signaux existants ; la liste reste FERMÉE et SEUL critère) : RETIRÉ par
// SKILL-236 (D4). La clause « le dosage ne désarme pas la gate » et la phrase
// « La liste est fermée, et c'est le seul critère » sont parties avec la gate ;
// R139.5-8 garde ce que la section dit à leur place.

describe('R141.4 (SKILL-141, durcie par SKILL-236) — aucune PROSE du § Récap ne nomme un signal de gate', () => {
  // Le mode d'échec que ce dépôt répète le plus : on corrige la clause, jamais
  // le commentaire qui la porte. Trois sites de ce § nommaient des signaux
  // SANS les asserter — la puce de sémantique, la clause du cas 0, et le ⛔ qui
  // interdit un second critère visuel (« … et le signal (iii) n'a aucun
  // marqueur »). ⛔ Ce dernier ne se répare PAS en re-choisissant un exemple :
  // l'instance citée avait déjà dû l'être deux fois, et SKILL-142 (D4) a fait
  // porter la clause par la PROPRIÉTÉ — marquage et armement sont indépendants
  // —, une instance ne survivant qu'en illustration. R142.1 gardait ce
  // point-là, sur la clause elle-même : RETIRÉ par SKILL-236 (D4), la clause
  // « marquage et armement » a quitté le § avec la gate — aucun signal n'arme
  // plus rien. Ce cas-ci ne garde que l'absence de label orphelin dans toute
  // la prose du §.
  //
  // ⛔ Assertion DÉRIVÉE, et volontairement transverse aux trois sites : figer
  // ici la liste des labels démotés la re-périmerait au prochain ticket qui
  // touche la gate.
  //
  // ⚠️ DURCIE par SKILL-236 (D4) : la gate n'a plus AUCUN signal — l'ensemble
  // des labels admis est vide, et tout label romain cité dans la prose du §
  // est un orphelin.
  //
  // ⚠️ Mutation-témoin : rétablir « (i) » dans la prose du § Récap (par exemple
  // « ainsi de (i) : un dépôt ambigu retient la session ») → rouge, en nommant
  // `i`.
  it(`${MATURE_FILE} § ${RECAP_MATURE} : aucun label romain de signal cité hors bloc de code`, () => {
    const sansBlocs = sectionOuEchec(MATURE_FILE, RECAP_MATURE).replace(
      /```[\s\S]*?```/g,
      ''
    );
    const cites = [...new Set([...sansBlocs.matchAll(/\(([ivx]+)\)/g)].map((m) => m[1]))];
    expect(
      cites,
      `${MATURE_FILE} § ${RECAP_MATURE} : la prose nomme ${JSON.stringify(cites)}, ` +
        `alors que la gate a disparu avec son dernier signal (SKILL-236). Une ` +
        `prose qui survit au retrait du signal qu'elle cite reste VERTE et ` +
        `devient FAUSSE — c'est elle que le prochain lecteur croira.`
    ).toEqual([]);
  });
});

describe('R141.5 (SKILL-141, § Tests 12) — TOUS les sites supersédés portent leur bandeau', () => {
  // `specs/skill-134.md`, `specs/skill-139.md` et `specs/skill-140.md` sont
  // `shipped` : des comptes rendus datés, jamais réécrits. SKILL-141 supersède
  // la décision de la liste des signaux et TOUTES les clauses qui en comptent
  // les membres. Le dépôt prescrit ce geste sans latitude —
  // `commands/mature.md`, § Étape 5.
  //
  // ⛔ Un fichier, ce n'est PAS un site : le bandeau se pose par SECTION
  // supersédée. `specs/skill-140.md` § Tests 25 de ce dépôt le dit en toutes
  // lettres pour son propre ticket (« il y a DEUX sites, pas un »), et le
  // finding de revue de SKILL-141 a attrapé l'inverse : un bandeau posé sur la
  // seule décision, pendant que le § Portée et le § Tests du MÊME fichier
  // continuaient d'affirmer un compte faux.
  //
  // ⛔ Détection par `estBandeauDe` du helper PARTAGÉ, jamais par un motif
  // recopié : ce fichier figure dans `FICHIERS_MIGRES` de
  // `commands-shape-coherence.test.js` (famille Q1), qui interdit toute regex
  // locale sur ce littéral ici. La recherche dans l'intervalle passe par
  // `bandeauEntre`, hissé au niveau module.
  //
  // ⛔ Une assertion PAR SITE, jamais un compte global : un compte resterait
  // vert si deux bandeaux tombaient sur la même section. Le tableau ci-dessous
  // porte les BORNES de chaque site — `depuis` cadre la recherche de l'ancre
  // sur la bonne section (`2.` existe dans trois sections de la même spec).
  const SITES_SUPERSEDES = [
    {
      fichier: SKILL134_FILE,
      ou: '§ Décision, « ### D2 »',
      ancre: /^### D2 —/,
      borne: /^### /,
      pourquoi:
        'D2 énumère la liste des signaux qui arment la gate de `/mature` et la ' +
        'déclare fermée ; ce ticket en retire trois.',
    },
    {
      fichier: SKILL134_FILE,
      ou: '§ Portée, item 1',
      depuis: /^## Portée/,
      ancre: /^1\. \*\*`commands\/mature\.md`/,
      borne: /^2\. /,
      pourquoi:
        "L'item dit la section « armée par les **cinq** signaux de D2 » — un " +
        'compte que SKILL-140 avait déjà supersédé et que celui-ci change encore.',
    },
    {
      fichier: SKILL134_FILE,
      ou: '§ Tests, item 2',
      depuis: /^## Tests/,
      ancre: /^2\. \*\*/,
      borne: /^3\. /,
      pourquoi:
        "L'item prescrit « il nomme les **cinq** signaux de D2 » et une " +
        'mutation-témoin qui ajoute « un sixième ».',
    },
    {
      fichier: SKILL139_FILE,
      ou: '§ Tests, item 2',
      depuis: /^## Tests/,
      ancre: /^2\. \*\*/,
      borne: /^3\. /,
      pourquoi:
        "L'item asserte que « la liste vaut toujours exactement cinq signaux ».",
    },
    {
      fichier: SKILL140_FILE,
      ou: '§ Décision, D5',
      ancre: /^\*\*D5 —/,
      borne: /^\*\*D6 —/,
      pourquoi:
        'D5 fait rejoindre le signal `profondeur d’escalade` — depuis démoté ' +
        'par SKILL-142 — à « la **liste fermée** de la gate (qui passe de cinq ' +
        'à six) ».',
    },
    {
      fichier: SKILL140_FILE,
      ou: '§ Portée, item 7',
      depuis: /^## Portée/,
      ancre: /^\*\*7\. /,
      borne: /^\*\*8\. /,
      pourquoi:
        "L'item prescrit « `SIGNAUX_MATURE` passe à six paires » et un titre de " +
        '`it` écrit à la main.',
    },
    {
      fichier: SKILL140_FILE,
      ou: '§ Tests, item 25',
      depuis: /^## Tests/,
      ancre: /^25\. \*\*/,
      borne: /^26\. /,
      pourquoi:
        "L'item asserte « La gate porte EXACTEMENT six signaux » et un témoin " +
        'qui en ajoute un septième.',
    },
    {
      fichier: SKILL140_FILE,
      ou: '§ Tests, item 26',
      depuis: /^## Tests/,
      ancre: /^26\. \*\*/,
      borne: /^27\. /,
      pourquoi:
        "L'item prescrit que le titre du `it` et le commentaire de témoin de R2 " +
        'disent « six » — ils DÉRIVENT désormais leur mot-compte.',
    },
    {
      fichier: SKILL140_FILE,
      ou: '§ Tests, item 27',
      depuis: /^## Tests/,
      ancre: /^27\. \*\*/,
      borne: /^28\. /,
      pourquoi:
        "L'item prescrit une assertion LITTÉRALE (« dit « Six signaux " +
        "l'arment » ») que ce ticket remplace par une assertion dérivée : un " +
        'lecteur qui « répare » le test selon ce texte casse la dérivation.',
    },
  ];

  // ⚠️ Mutation-témoin : retirer le bandeau de l'un quelconque de ces sites →
  // rouge, en nommant CE site — jamais « un bandeau manque quelque part ».
  for (const site of SITES_SUPERSEDES) {
    it(`${site.fichier} ${site.ou} : bandeau SKILL-141`, () => {
      const l = lireOuVide(site.fichier).split('\n');
      let iDepuis = -1;
      if (site.depuis) {
        iDepuis = l.findIndex((ligne) => site.depuis.test(ligne));
        expect(
          iDepuis,
          `${site.fichier} : la section ${JSON.stringify(String(site.depuis))} ` +
            `est introuvable — le cadrage du site « ${site.ou} » est mort.`
        ).toBeGreaterThan(-1);
      }
      const iAncre = l.findIndex((ligne, i) => i > iDepuis && site.ancre.test(ligne));
      expect(
        iAncre,
        `${site.fichier} ${site.ou} : l'ancre ${JSON.stringify(String(site.ancre))} ` +
          `est introuvable — l'ancre de ce bandeau est morte.`
      ).toBeGreaterThan(-1);
      const iBorne = l.findIndex((ligne, i) => i > iAncre && site.borne.test(ligne));
      expect(
        bandeauEntre(site.fichier, 'SKILL-141', iAncre, iBorne),
        `${site.fichier} ${site.ou} : aucun bandeau SKILL-141. ${site.pourquoi} ` +
          `Sans bandeau, cette clause se lit comme le contrat vivant — et le ` +
          `prochain ticket écrira son § Portée sur un compte faux.`
      ).toBeGreaterThan(-1);
    });
  }
});

// R141.6 (SKILL-141, § Tests 13 — le commentaire de `SIGNAUX_MATURE` ne nomme
// pas la longueur de la liste) : RETIRÉ par SKILL-236 (D4). La constante et son
// commentaire de tête sont partis avec la gate.

// --- SKILL-142 : le dernier signal de NATURE 2 quitte la liste fermée -------
//
// `profondeur d'escalade` rapportait un FAIT que le bandeau portait déjà — la
// ligne `Profondeur`, avec le nombre de sauts et la chaîne porteuse — et
// annonçait une conduite que le § Étape 5 prescrit sur le MÊME prédicat : la
// passe rédige une `## Inventaire` par ticket à `2+`, que la réponse soit
// « oui » ou non. « oui » n'y achetait donc rien ; la question ne pouvait que
// STOPPER.
//
// ⛔ Et elle ne stoppait jamais seule : à `2+`, le plancher de l'Étape 5.5
// relève le cas de dosage à 1, donc `proposition overridable` est armé partout
// où ce signal l'était. Il n'ajoutait aucune passe où la gate aurait été rendue
// sans lui — seulement une LIGNE de plus dans un bloc déjà rendu. C'est ce fait
// mécanique, et non le seul critère de nature, qui referme la décision explicite
// de SKILL-140 (son D5 : rejoindre la liste fermée « plutôt que de créer un
// arrêt propre ») : l'intention de D5 est intégralement satisfaite SANS lui.
//
// ⛔ Aucune conduite n'est relâchée : ni le régime `## Inventaire` (Étape 5), ni
// le plancher de dosage et sa non-overridabilité (Étape 5.5), ni la ligne
// `Profondeur` du bandeau. Les trois sont des hors-scope ACTIFS, assertés
// positivement ci-dessous.

// R142.1 (SKILL-142, § Tests 5 — le ⛔ « pas de second critère » porte la
// PROPRIÉTÉ « marquage et armement sont indépendants ») et R142.2 (§ Tests 6 —
// « Ce qu'« oui » autorise » ne porte aucune puce hors de la liste fermée) :
// RETIRÉS par SKILL-236 (D4). La clause, la liste fermée et la liste « Ce
// qu'« oui » autorise » sont parties avec la gate ; R141.4 garde, sur toute la
// prose du §, qu'aucun label de signal n'y survit.

// --- SKILL-150 : une gate à un signal, armée sur un dépôt DEVINÉ -------------
//
// D1 de specs/skill-150.md : le signal du dosage disparaît, sans remplaçant —
// le dosage (Étape 5.5) et la revue `none` (Étape 6) sont des DÉCISIONS du
// skill, affichées au bandeau et appliquées dans le même tour ; la lecture a
// posteriori du dosage est `challenges.mjs summary` (SKILL-151), celle de la
// revue le `exec.review` du ticket — `summary` ne l'enregistre pas. D2 : (i) change de
// prédicat — il s'arme sur un dépôt DEVINÉ (id trouvé dans la session ET dans
// `$HOME/.claude`, deux dépôts git distincts), jamais sur un dépôt différent.

describe('G1 (SKILL-150, § Tests) — le signal du dosage a quitté les deux skills', () => {
  // Assertion MÉCANISABLE sur la chaîne elle-même, pas sur une paraphrase : le
  // label romain du signal retiré n'apparaît plus nulle part dans les deux
  // skills — ni dans le bloc de gate, ni dans « Ce qu'« oui » autorise », ni
  // dans les renvois de l'Étape 5.5, de l'Étape 6 ou de la « Mesure ».
  //
  // ⚠️ Mutation-témoin : réintroduire « — signal (iv) compris — » dans la
  // « Mesure » de l'Étape 5.5 de commands/mature.md → rouge, en nommant la
  // ligne.
  const RETIRE = '(' + 'iv)';
  for (const rel of [MATURE_FILE, SDD_FILE]) {
    it(`${rel} : la chaîne « ${RETIRE} » est absente`, () => {
      const lignes = lireOuVide(rel)
        .split('\n')
        .map((l, i) => [i + 1, l])
        .filter(([, l]) => l.includes(RETIRE));
      expect(
        lignes.map(([n, l]) => `${rel}:${n} — ${l.trim()}`),
        `${rel} nomme encore le signal retiré ${RETIRE}. SKILL-150 (D1) le retire ` +
          `SANS remplaçant : une mention survivante enseignerait un canal ` +
          `d'override qui n'existe plus.`
      ).toEqual([]);
    });
  }
});

// G2 (SKILL-150, § Tests — la prose du signal (i) nomme les DEUX racines et
// `--repo`) : RETIRÉ par SKILL-236 (D1/D3). Le signal a disparu des deux
// skills ; ce qu'il nommait — les deux copies et la relance `--repo` — vit
// désormais dans le message d'échec de `resolve`, que P1 de
// `sdd-preflight-coherence.test.js` asserte (les deux chemins absolus de spec et
// `--repo`).

describe('G3 (SKILL-150, § Portée 7) — chaque site supersédé porte son bandeau SKILL-150', () => {
  // Les specs livrées dont une section tranchait sur (i) cross-repo ou sur le
  // signal du dosage — liste constatée par
  // `grep -ln "(iv) proposition overridable\|(i) cross-repo" specs/skill-*.md`,
  // specs non livrées exclues (`skill-150.md` lui-même) — sont des comptes
  // rendus datés, jamais réécrits. Le dépôt prescrit le geste sans latitude
  // (`commands/mature.md`, § Étape 5).
  //
  // ⚠️ Ce grep ne suffit PAS à trouver les sites — finding de revue : il rate
  // les sections qui affirment les CLÉS ancrées (`/^cross-repo$/`,
  // `/^proposition overridable$/`) ou qui fondent un raisonnement sur « (iv)
  // armé » sans écrire le libellé complet (§ Tests 2 de skill-141 et
  // skill-142, D1 et § Vérification de skill-142). Grep complémentaire :
  // `grep -n "proposition overridable\|/^cross-repo\|cas de dosage ≥ 1\|(iv)"`
  // sur les specs livrées, puis tri par section dont le contrat est remplacé.
  //
  // ⛔ Un fichier n'est pas un site : le bandeau se pose par SECTION dont la
  // DÉCISION est remplacée (précédent de R141.5). Détection par `estBandeauDe`
  // du helper PARTAGÉ, recherche par `bandeauEntre` au niveau module ; une
  // assertion PAR SITE, jamais un compte global.
  const SITES_SUPERSEDES = [
    {
      fichier: SKILL134_FILE,
      ou: '§ Décision, « ### D2 »',
      ancre: /^### D2 —/,
      borne: /^### /,
      pourquoi:
        'D2 énumère les signaux de la gate — dont (i) `mode: cross-repo` et le ' +
        'signal du dosage, qui « restent armants » selon ses bandeaux.',
    },
    {
      fichier: SKILL134_FILE,
      ou: '§ Décision, « ### D5 »',
      ancre: /^### D5 —/,
      borne: /^### /,
      pourquoi:
        'D5 garde l’arrêt dans le transcrit cross-repo (« le seul signal qui ' +
        'arme la gate de `/sdd-run-ticket` ») ; ce transcrit ne montre plus de gate.',
    },
    {
      fichier: SKILL139_FILE,
      ou: '§ Décision',
      ancre: /^## Décision/,
      borne: /^## /,
      pourquoi:
        'D1 loge le prédicat d’armement du signal du dosage dans sa prose, D2 ' +
        'borne le coût assumé au cas 0, D3 garde la question du transcrit cross-repo.',
    },
    {
      fichier: 'specs/skill-149.md',
      ou: '§ Décision, D2 (colonne de droite de `barriere`)',
      ancre: /^\*\*D2 —/,
      borne: /^\*\*D3 —/,
      pourquoi:
        'D2 classe la gate (i) cross-repo en `barriere` et laisse son verdict ' +
        '« à trancher » ; la gate s’arme désormais sur un dépôt deviné (anomalie), ' +
        'et le verdict est tranché (« oui »).',
    },
    {
      fichier: SKILL134_FILE,
      ou: '§ Tests (cas 2, 3, 6, 8)',
      ancre: /^## Tests/,
      borne: /^## /,
      pourquoi:
        'Ses cas 3 et 6 tiennent la gate de `/sdd-run-ticket` à `{CROSS-REPO}` et ' +
        'l’arrêt du transcrit cross-repo ; son cas 8 conditionne l’Étape 1.1 au mode.',
    },
    {
      fichier: SKILL139_FILE,
      ou: '§ Tests (cas 1 à 6, 9 à 11)',
      ancre: /^## Tests/,
      borne: /^## /,
      pourquoi:
        'Ses cas 1 à 6 tiennent la clé et le prédicat du signal du dosage ; ses ' +
        'cas 9 à 11 la question du transcrit cross-repo.',
    },
    {
      fichier: SKILL141_FILE,
      ou: '§ Tests (cas 2, 9, 11)',
      ancre: /^## Tests/,
      borne: /^## /,
      pourquoi:
        'Son cas 2 déclare inchangées les clés ancrées `/^cross-repo$/` et ' +
        '`/^proposition overridable$/`.',
    },
    {
      fichier: 'specs/skill-142.md',
      ou: '§ Décision, D1',
      ancre: /^## Décision/,
      borne: /^\*\*D2 —/,
      pourquoi:
        'D1 fonde la démotion sur « dosage ≥ 1 ⟹ signal du dosage armé », ' +
        'un maillon que ce ticket retire.',
    },
    {
      fichier: 'specs/skill-142.md',
      ou: '§ Tests (cas 2, 6, 8, 11)',
      ancre: /^## Tests/,
      borne: /^## /,
      pourquoi:
        'Son cas 2 déclare inchangées les clés des deux signaux ; son cas 6 garde ' +
        'le renvoi au plancher dans la puce du signal du dosage.',
    },
    {
      fichier: 'specs/skill-142.md',
      ou: '§ Vérification',
      ancre: /^## Vérification/,
      borne: /^## /,
      pourquoi:
        'Elle déclare qu’un `false` sur `cas de dosage ≥ 1` retire un arrêt réel ; ' +
        'cette chaîne a disparu volontairement.',
    },
  ];

  // ⚠️ Mutation-témoin : retirer le bandeau de l'un quelconque de ces sites →
  // rouge, en nommant CE site.
  for (const site of SITES_SUPERSEDES) {
    it(`${site.fichier} ${site.ou} : bandeau SKILL-150`, () => {
      const l = lireOuVide(site.fichier).split('\n');
      const iAncre = l.findIndex((ligne) => site.ancre.test(ligne));
      expect(
        iAncre,
        `${site.fichier} ${site.ou} : l'ancre ${JSON.stringify(String(site.ancre))} ` +
          `est introuvable — l'ancre de ce bandeau est morte.`
      ).toBeGreaterThan(-1);
      const iBorne = l.findIndex((ligne, i) => i > iAncre && site.borne.test(ligne));
      expect(
        bandeauEntre(site.fichier, 'SKILL-150', iAncre, iBorne),
        `${site.fichier} ${site.ou} : aucun bandeau SKILL-150. ${site.pourquoi} ` +
          `Sans bandeau, cette clause se lit comme le contrat vivant.`
      ).toBeGreaterThan(-1);
    });
  }
});

describe('G4 (SKILL-150, findings de revue) — les textes voisins de la gate ont suivi D1 et D2', () => {
  // Trois péremptions nées de ce ticket, hors des sections qu'il réécrivait :
  // chacune laissait deux consignes contraires pour le même geste.

  // Finding 3. ⚠️ Mutation-témoin 1 : rétablir « Deux issues » → rouge.
  // ⚠️ Mutation-témoin 2 : retirer « **seulement** » de la première puce →
  // rouge (elle s'appliquerait alors aussi à la collision, avec la conclusion
  // opposée à celle de la puce suivante).
  it(`${SDD_FILE} § Étape 1.1 : le compte annoncé égale les puces, et la puce du harnais est bornée`, () => {
    const s = corps(sectionOuEchec(SDD_FILE, 'Étape 1.1 —'));
    const puces = s.split('\n').filter((l) => /^- /.test(l));
    const m = s.match(/^(\S+) issues, lues du résultat de l'Étape 1/m);
    expect(m, `${SDD_FILE} § Étape 1.1 : phrase « <N> issues, lues du résultat… » introuvable.`).not.toBeNull();
    expect(
      (m?.[1] ?? '').toLowerCase(),
      `${SDD_FILE} § Étape 1.1 : l'ouverture annonce « ${m?.[1]} issues » pour ` +
        `${puces.length} puces — les issues se lisent comme exclusives, et une ` +
        `puce hors compte se lit comme un ajout, pas comme un cas.`
    ).toBe(MOTS_COMPTE[puces.length]);
    const harnais = puces.find((l) => /dans `\$HOME\/\.claude`/.test(l) && !/session/.test(l));
    expect(harnais, `${SDD_FILE} § Étape 1.1 : aucune puce « trouvé dans \`$HOME/.claude\` ».`).toBeDefined();
    expect(
      /\*\*seulement\*\*/.test(harnais ?? '') && /source: harness/.test(harnais ?? ''),
      `${SDD_FILE} § Étape 1.1 : la puce du harnais n'est pas bornée à « trouvé ` +
        `**seulement** dans \`$HOME/.claude\` » (\`source: harness\`) — elle ` +
        `s'applique aussi à la collision, où \`targetRoot\` est la SESSION.`
    ).toBe(true);
  });

  // Finding 4. ⚠️ Mutation-témoin : rétablir « quand ce n'est ni la session
  // ni le dépôt harnais » dans la puce `--repo` → rouge.
  // ⚠️ AMENDÉ par SKILL-236 (D1) : la relance `--repo` n'est plus prescrite par
  // la gate du § Récap (disparue) mais par l'échec de `resolve` ; elle nomme
  // les DEUX copies. Mutation-témoin 2 : retirer `--repo "<RACINE_SESSION>"` de
  // la puce → rouge.
  it(`${MATURE_FILE} § Arguments : \`--repo\` sert AUSSI à prendre l'une des deux copies d'un id ambigu`, () => {
    const s = platir(corps(sectionOuEchec(MATURE_FILE, 'Arguments')));
    const m = s.match(/\*\*`--repo <chemin>`\*\*(.*?)(?:Un id introuvable|$)/);
    expect(m, `${MATURE_FILE} § Arguments : puce \`--repo\` introuvable.`).not.toBeNull();
    const puce = m?.[1] ?? '';
    expect(
      /ni la session ni le dépôt harnais/.test(puce),
      `${MATURE_FILE} § Arguments : \`--repo\` y est encore réservé à un dépôt ` +
        `tiers, alors que l'échec de \`resolve\` sur un id ambigu le prescrit ` +
        `vers l'une des deux copies.`
    ).toBe(false);
    for (const relance of ['--repo "<RACINE_SESSION>"', '--repo "$HOME/.claude"']) {
      expect(
        puce.includes(relance),
        `${MATURE_FILE} § Arguments : la puce \`--repo\` ne nomme pas la relance ` +
          `\`${relance}\` que demande l'échec de \`resolve\` (SKILL-236, D1).`
      ).toBe(true);
    }
    expect(
      /gate du § Récap/.test(puce),
      `${MATURE_FILE} § Arguments : la puce \`--repo\` renvoie encore à la gate du ` +
        `§ Récap — elle a disparu (SKILL-236, D4).`
    ).toBe(false);
  });

  // Finding 2. ⚠️ Mutation-témoin 1 : rétablir « je propose → l'utilisateur
  // override » dans rules/maturation.md → rouge. ⚠️ Mutation-témoin 2 :
  // retirer l'exception « sauf sous `/mature` » de commands/backlog.md → rouge.
  it('rules/maturation.md et commands/backlog.md ne décrivent plus /mature comme « l’utilisateur override »', () => {
    const regle = platir(lireOuVide('rules/maturation.md'));
    expect(
      /je propose → l'utilisateur override`?\) suit le dosage de challenge de `\/mature`/.test(regle),
      'rules/maturation.md : le format de `review` est encore « je propose → ' +
        "l'utilisateur override », calqué sur l'Étape 5.5 de /mature — qui ne " +
        'propose plus, elle DÉCIDE (D1 de specs/skill-150.md).'
    ).toBe(false);
    expect(
      /je décide → le bandeau l'affiche`?\) suit le dosage de challenge de `\/mature`/.test(regle),
      'rules/maturation.md : le format de `review` ne dit pas « je décide → le ' +
        "bandeau l'affiche »."
    ).toBe(true);
    const backlog = platir(lireOuVide('commands/backlog.md'));
    expect(
      /l'utilisateur override — sauf sous `\/mature`, où c'est une \*\*décision\*\*/.test(backlog),
      'commands/backlog.md, « Choix du modèle » : « tu proposes, l’utilisateur ' +
        'override » n’y porte pas l’exception de /mature, où le triplet est une ' +
        'décision affichée au bandeau.'
    ).toBe(true);
  });
});

describe('R142.3 (SKILL-142, § Tests 9) — hors-scope ACTIF : le régime `## Inventaire` de l’Étape 5 est intact', () => {
  // ⛔ RE-ASSERTÉ ICI DÉLIBÉRÉMENT, et ce n'est pas une recopie de confort :
  // MAT60 (`mature-skill-coherence.test.js`) tient ce régime au titre de la
  // LIVRAISON de SKILL-140 ; ce cas-ci le tient au titre de la DÉMOTION — la
  // conduite que la puce démotée annonçait doit survivre à la disparition de
  // son annonceur. Les deux familles lisent le MÊME fichier et le même § : elles
  // ne peuvent pas diverger en silence, seulement rougir ensemble.
  //
  // ⚠️ Mutation-témoin : retirer la clause de prédicat du § Étape 5 → rouge.
  // Sans ce cas, un diff qui « nettoie » la profondeur d'escalade pourrait
  // emporter la conduite en même temps que le signal, et la gate ne dirait rien.
  //
  // ⛔ La tranche lue est le CORPS de la sous-section, TITRE EXCLU — finding de
  // revue, et c'est exactement le faux-vert contre lequel `corps()` met en garde
  // en tête de ce fichier. Le sous-titre `### Profondeur ≥ 2 — une section
  // `## Inventaire` avant le geste local` porte À LUI SEUL les deux locutions
  // assertées ci-dessous : lues sur la section entière, elles étaient vraies
  // d'office, et la mutation-témoin déclarée ne rougissait pas — on pouvait
  // vider tout le corps du régime en gardant la ligne de titre.
  const ETAPE_5 = 'Étape 5 — Maturer';
  const SOUS_TITRE_INVENTAIRE = '### Profondeur ≥ 2 —';
  // SKILL-173 : le corps de la sous-section vit dans steps/mature-inventaire.md,
  // dont c'est la dernière sous-section aujourd'hui. Borne de fin : le PROCHAIN
  // titre (niveau ≤ 3) s'il en vient un — jamais « la fin du fichier » seule, qui
  // laisserait un texte ajouté après la sous-section satisfaire l'assertion.
  const INVENTAIRE_FILE = 'steps/mature-inventaire.md';
  const etape5 = () => {
    const raw = lireOuVide(INVENTAIRE_FILE);
    const i = raw.indexOf(SOUS_TITRE_INVENTAIRE);
    expect(i, `${INVENTAIRE_FILE} : « ${SOUS_TITRE_INVENTAIRE} » introuvable.`).toBeGreaterThan(-1);
    const apres = raw.slice(i);
    const finRel = apres.slice(1).search(/\n#{1,3} /);
    return platir(corps(finRel === -1 ? apres : apres.slice(0, finRel + 1)));
  };

  it(`${INVENTAIRE_FILE} § ${ETAPE_5} : le régime \`## Inventaire\` est toujours armé sur la profondeur ≥ 2`, () => {
    const plat = etape5();
    expect(
      plat,
      `${INVENTAIRE_FILE} § ${ETAPE_5} : la section \`## Inventaire\` n'est plus ` +
        `nommée. La démotion du signal a emporté la conduite qu'il annonçait — ` +
        `or « oui » n'autorisait déjà pas à la sauter.`
    ).toContain('## Inventaire');
    expect(
      /profondeur ≥ 2/i.test(plat) || /`2\+`/.test(plat),
      `${INVENTAIRE_FILE} § ${ETAPE_5} : le régime \`## Inventaire\` n'est plus armé ` +
        `sur la profondeur. C'est le MÊME prédicat que le plancher de l'Étape 5.5 ` +
        `— celui-là même qui rend la démotion sans perte d'arrêt.`
    ).toBe(true);
  });

  for (const [motif, quoi] of [
    [/\*{0,2}mécanisme\*{0,2} en cause/i, 'le mécanisme en cause'],
    [/\*{0,2}tous ses chemins\*{0,2}/i, 'tous ses chemins'],
    [/\*{0,2}ce qui est fermé\*{0,2}/i, 'ce qui est fermé'],
    [/\*{0,2}ce qui ne l['’]est pas\*{0,2}/i, "ce qui ne l'est pas"],
  ]) {
    it(`${INVENTAIRE_FILE} § ${ETAPE_5} : \`## Inventaire\` porte toujours « ${quoi} »`, () => {
      expect(
        motif.test(etape5()),
        `${INVENTAIRE_FILE} § ${ETAPE_5} : \`## Inventaire\` n'énumère plus ` +
          `« ${quoi} ». Les quatre contenus sont hors-scope ACTIF de SKILL-142 : ` +
          `ils peuvent disparaître un par un sans que rien d'autre ne rougisse.`
      ).toBe(true);
    });
  }

  // POSITION et ORDRE ne sont pas la même chose — et c'est l'ORDRE qui est la
  // garde : un inventaire écrit après le § Portée ne fait que décrire ce que la
  // portée a déjà décidé.
  it(`${INVENTAIRE_FILE} § ${ETAPE_5} : l’ORDRE D’ÉCRITURE (avant le § Portée) est toujours prescrit`, () => {
    expect(
      /rédigée avant\*{0,2} que le § Portée/i.test(etape5()),
      `${INVENTAIRE_FILE} § ${ETAPE_5} : l'ordre d'écriture de \`## Inventaire\` ` +
        `(rédigée AVANT le § Portée) n'est plus prescrit.`
    ).toBe(true);
  });
});

describe('R142.4 (SKILL-142, § Tests 10) — aucun commentaire ni message de ce fichier ne présente le signal démoté comme armant la gate', () => {
  // Le mode d'échec que ce dépôt répète le plus, appliqué cette fois à CE
  // fichier : on corrige la constante, jamais le commentaire qui la porte. Un
  // message d'échec qui dit « le fait sur lequel (vi) arme » reste VERT et
  // devient faux — et c'est ce texte-là que le prochain lecteur croira.
  //
  // ⛔ Indexé sur le SIGNAL que CE ticket démote, et pas dérivé de
  // `SIGNAUX_MATURE` : la démotion de SKILL-141 a laissé dans ce fichier des
  // narrations légitimes de (ii), (iii) et (v), qu'un garde dérivé forcerait à
  // réécrire — hors du § Portée de ce ticket. Le garde est un CLIQUET, posé au
  // moment où ce signal quitte la liste.
  //
  // ⛔ GARDE DE TRI : ce qui est visé, c'est la MENTION DU SIGNAL DÉMOTÉ sans
  // marqueur de démotion. Les commentaires et messages qui parlent de la ligne
  // `Profondeur` ou du plancher ne le désignent pas : ils restent vrais, et la
  // TROISIÈME assertion vérifie qu'ils n'ont pas été emportés au passage.
  //
  // ⛔ DEUX DÉSIGNATEURS, jamais le seul label — finding de revue : la première
  // passe n'indexait que le littéral `(vi)`, et ce même commit avait migré deux
  // textes vers le NOM du signal (« le signal `profondeur d'escalade` »), qui
  // sortaient ainsi du balayage en silence. Le cliquet aurait été contournable
  // par simple renommage. ⚠️ Le nom ne compte que qualifié par « signal » : le
  // FAIT — la profondeur d'escalade d'un ticket — survit intégralement à la
  // démotion et se nomme au présent sans rien de faux, c'est même lui que la
  // ligne `Profondeur` rend constatable.
  //
  // ⛔ DEUX ASSERTIONS LÀ OÙ IL N'Y EN AVAIT QU'UNE, sur finding de revue. La
  // version d'origine exemptait toute mention accompagnée d'un mot de démotion
  // dans les DEUX LIGNES voisines, quel que soit le signal dont ce mot parlait :
  // elle ne reliait jamais le marqueur au désignateur, et restait VERTE sur sa
  // propre mutation-témoin. Ce qui la remplace :
  //   1. le désignateur n'est JAMAIS le sujet d'un verbe d'ARMEMENT au présent.
  //      ⛔ Aucune exemption sur ce point — c'est LE cliquet, et c'est lui que
  //      le témoin du § Tests 10 (« rétablir un message disant « (vi) arme la
  //      gate » ») fait rougir ;
  //   2. toute autre mention porte un marqueur de démotion DANS SA PROPOSITION,
  //      et non plus « quelque part à deux lignes de là ».
  // ⚠️ La proposition est approchée par la ponctuation de fin de phrase et par
  // le `champ:` d'un objet littéral. Dans une zone de CODE elle peut rester
  // large, donc l'assertion 2 y est plus lâche — c'est précisément pourquoi
  // l'assertion 1 existe sans exemption, et pourquoi le verbe d'armement doit y
  // être ADJACENT au désignateur : au-delà d'une incise, le verbe est celui
  // d'un autre sujet (« … sans retirer le moindre arrêt (le plancher de l'Étape
  // 5.5 arme `proposition overridable` …) » est vrai et doit rester vert).
  //
  // ⛔ CETTE FAMILLE S'EXCLUT ELLE-MÊME DU BALAYAGE, et ce n'est pas une
  // commodité : décrire un garde oblige à épeler le motif qu'il interdit, et le
  // garde se déclenche alors sur sa propre description — ce dépôt l'a déjà payé
  // trois fois, dont une sur un parseur. Le découpage est explicite (du
  // `describe` de cette famille au `describe` suivant) plutôt que tacite, et il
  // est sans trou : cette famille ne porte AUCUNE assertion sur le contrat
  // vivant — elle ne fait que nommer ce qu'elle proscrit ailleurs.
  //
  // ⚠️ Mutation-témoin (assertion 1) : écrire, dans une AUTRE famille, un
  // commentaire ou un message disant « (vi) arme la gate » → rouge. Écrire la
  // même chose sous le NOM du signal (« le signal `profondeur d'escalade` arme
  // la gate ») → rouge aussi, et c'est ce second témoin que la première passe
  // ne rendait pas.
  // ⚠️ Mutation-témoin (assertion 2) : écrire, dans une AUTRE famille, « la
  // liste fermée porte (vi) » sans marqueur de démotion → rouge.
  // ⚠️ Témoin INVERSE : retirer un commentaire qui parle de la ligne
  // `Profondeur` → reste VERT sur les deux premières assertions, ce qui prouve
  // que le garde ne déborde pas sur le SUJET, et rouge sur la troisième.
  const MARQUEUR_DEMOTION =
    /démot|quitt|retir|réintrodu|supprim|disparu|supersédé|périmé|renvers|caduc|n['’]est plus|n['’]a plus|n['’]existe plus/i;

  // Le LABEL, et le NOM quand il désigne le SIGNAL (qualifié par « signal ») —
  // jamais le nom nu, qui désigne le FAIT et reste vrai au présent.
  const DESIGNATEUR_DEMOTE =
    /\(vi\)|signal(?:\s+(?:de|du))?\s*`?\s*profondeur\s+d['’]escalade/gi;

  // Un verbe d'ARMEMENT au PRÉSENT. ⛔ Les formes narratives en sont exclues à
  // dessein (`armait`, `armerait`, `était armé`, `s'armait`) : elles ne
  // présentent rien comme vivant, elles racontent l'état d'avant.
  const ARMEMENT_AU_PRESENT =
    /\b(?:arme|arment)\b|s['’]arme\b|est\s+un\s+signal|signal\s+(?:vivant|actif)/i;

  // Fin de proposition : ponctuation de phrase, ou `champ:` d'un objet littéral.
  const FIN_PROPOSITION = /\.(?=\s|$)|[;!?→]|\w:/;

  // La portée d'ADJACENCE sujet → verbe, en caractères. Un sujet et son verbe
  // ne sont pas séparés par plus d'une incise dans la prose de ce fichier ;
  // au-delà, le verbe rencontré est celui d'un AUTRE sujet.
  const ADJACENCE = 70;

  // Le texte balayé, avec DEUX normalisations longueur-préservée : elles
  // neutralisent le préfixe `//` et la concaténation de littéraux
  // (`'…' +` / `'…'`) sans décaler un seul index — de sorte qu'un désignateur
  // coupé par un retour à la ligne soit détecté, ET que le numéro de ligne
  // rendu au rouge reste celui du fichier.
  function texteBalaye() {
    const toutes = lireOuVide(SOI).split('\n');
    const iSoi = toutes.findIndex((l) => /^describe\('R142\.4 /.test(l));
    expect(
      iSoi,
      `${SOI} : le \`describe\` de R142.4 est introuvable — l'auto-exclusion ne ` +
        `sait plus ce qu'elle exclut, et balaierait sa propre description.`
    ).toBeGreaterThan(-1);
    const iFin = toutes.findIndex((l, i) => i > iSoi && /^describe\(/.test(l));
    // Les lignes de cette famille sont BLANCHIES, jamais supprimées : un
    // `slice` décalerait tous les numéros de ligne rendus en dessous.
    const lignes = toutes.map((l, i) =>
      i >= iSoi && (iFin === -1 || i < iFin) ? ' '.repeat(l.length) : l
    );
    const brut = lignes.join('\n');
    return brut
      .replace(/\/\//g, '  ')
      .replace(/['"`]\s*\+\s*['"`]/g, (m) => ' '.repeat(m.length))
      .replace(/\n/g, ' ');
  }

  function numeroLigne(brut, idx) {
    return brut.slice(0, idx).split('\n').length;
  }

  function occurrences(plat) {
    const trouvees = [];
    const motif = new RegExp(DESIGNATEUR_DEMOTE.source, 'gi');
    let m;
    while ((m = motif.exec(plat)) !== null) {
      trouvees.push({ debut: m.index, fin: m.index + m[0].length, texte: m[0] });
    }
    return trouvees;
  }

  // Les bornes de la PROPOSITION qui porte `index` : de la fin de phrase
  // précédente à la suivante.
  function proposition(plat, index) {
    const delim = new RegExp(FIN_PROPOSITION.source, 'g');
    let debut = 0;
    let fin = plat.length;
    let m;
    while ((m = delim.exec(plat)) !== null) {
      if (m.index < index) debut = m.index + m[0].length;
      else {
        fin = m.index;
        break;
      }
    }
    return plat.slice(debut, fin);
  }

  it(`${SOI} : le signal démoté n’est JAMAIS sujet d’un verbe d’armement au présent`, () => {
    const plat = texteBalaye();
    const brut = lireOuVide(SOI);
    const fautifs = [];
    for (const { fin, texte } of occurrences(plat)) {
      const apres = plat
        .slice(fin, fin + ADJACENCE)
        .split(FIN_PROPOSITION)[0];
      if (ARMEMENT_AU_PRESENT.test(apres)) {
        fautifs.push(
          `${numeroLigne(brut, fin)} : ${JSON.stringify(texte + apres)}`
        );
      }
    }
    expect(
      fautifs,
      `${SOI} : ces textes font du signal DÉMOTÉ le sujet d'un verbe ` +
        `d'armement, au présent (${JSON.stringify(fautifs)}). La liste fermée ` +
        `ne le porte plus : ils sont VERTS et FAUX, et c'est eux que le ` +
        `prochain lecteur croira. ⛔ Aucun marqueur de démotion voisin ne ` +
        `rachète cette forme-là — si la phrase raconte l'état d'AVANT, elle ` +
        `s'écrit au passé (« armait », « était armé »).`
    ).toEqual([]);
  });

  it(`${SOI} : toute autre mention du signal démoté porte un marqueur de démotion dans sa proposition`, () => {
    const plat = texteBalaye();
    const brut = lireOuVide(SOI);
    const fautifs = [];
    for (const { debut, texte } of occurrences(plat)) {
      const prop = proposition(plat, debut);
      if (!MARQUEUR_DEMOTION.test(prop)) {
        fautifs.push(`${numeroLigne(brut, debut)} : ${JSON.stringify(texte)}`);
      }
    }
    expect(
      fautifs,
      `${SOI} : ces textes nomment le signal démoté sans qu'aucun marqueur de ` +
        `démotion ne l'accompagne DANS SA PROPOSITION ` +
        `(${JSON.stringify(fautifs)}). Ils le présentent donc comme un signal ` +
        `vivant de la gate, alors que la liste fermée ne le porte plus : ` +
        `VERTS et FAUX. ⚠️ Un marqueur deux lignes plus loin ne compte pas — ` +
        `c'est précisément le trou que ce cas a été réécrit pour fermer.`
    ).toEqual([]);
  });

  it(`${SOI} : les commentaires et messages qui parlent de la ligne \`Profondeur\` et du plancher n’ont pas été emportés`, () => {
    const texte = lireOuVide(SOI);
    for (const [motif, quoi] of [
      [/ligne `Profondeur`/, 'la ligne `Profondeur` du bandeau'],
      [/plancher/i, 'le plancher de dosage de l’Étape 5.5'],
    ]) {
      expect(
        motif.test(texte),
        `${SOI} : plus aucun commentaire ni message ne parle de ${quoi}. Le ` +
          `nettoyage du label démoté a débordé sur le SUJET : ces textes-là ` +
          `restaient vrais — c'est même eux qui portent ce qui rend la démotion ` +
          `sans perte.`
      ).toBe(true);
    }
  });
});

describe('R142.5 (SKILL-142, § Tests 12) — TOUS les sites supersédés portent leur bandeau', () => {
  // `specs/skill-134.md`, `specs/skill-139.md`, `specs/skill-140.md` et
  // `specs/skill-141.md` sont `shipped` : des comptes rendus datés, jamais
  // réécrits. Le dépôt prescrit le bandeau sans latitude —
  // `commands/mature.md`, § Étape 5.
  //
  // ⛔ Un fichier, ce n'est PAS un site : le bandeau se pose par SECTION
  // supersédée. Le finding de revue de SKILL-141 a attrapé exactement l'inverse
  // — des bandeaux posés sur deux sites quand neuf étaient dus.
  //
  // ⛔ La table ci-dessous se DÉRIVE du déclencheur, jamais d'une liste de
  // fichiers recopiée du § Portée : le déclencheur est « une clause qui énonce
  // la composition de la liste fermée ». Tout site de la table de R141.5 en
  // relève par construction — c'est le MÊME déclencheur mécanique. Or un
  // bandeau SKILL-141 qui ne corrige que le COMPTE laisse intacte
  // l'appartenance de `(vi)`, que CE ticket retire. `specs/skill-134.md`
  // § Décision D2 va jusqu'à écrire « Restent armants : (i), (iv) et (vi) » —
  // trois labels donnés pour armants, dont le dernier est démoté ici. Les trois
  // sites que R141.5 porte et que R142.5 n'avait pas sont donc dus ici AUSSI,
  // et la première passe de ce ticket les avait manqués — exactement le
  // sous-comptage que le finding de revue de SKILL-141 avait attrapé.
  // ⚠️ Le § Portée de `specs/skill-142.md` énumère `skill-140.md` et
  // `skill-141.md` ; il prescrit dans la même phrase de se fier à la table de
  // R141.5 « jamais à une liste recopiée » — c'est cette seconde clause qui fait
  // foi, l'énumération n'étant qu'un rappel.
  //
  // ⛔ Détection par `estBandeauDe` du helper PARTAGÉ (recherche d'intervalle
  // par `bandeauEntre`, hissé au niveau module), jamais par un motif recopié :
  // ce fichier figure dans `FICHIERS_MIGRES` de `commands-shape-coherence.test.js`
  // (famille Q1), qui interdit toute regex locale sur ce littéral ici.
  //
  // ⛔ Une assertion PAR SITE, jamais un compte global : un compte resterait
  // vert si deux bandeaux tombaient sur la même section.
  const SITES_SUPERSEDES = [
    {
      fichier: SKILL134_FILE,
      ou: '§ Décision, « ### D2 »',
      ancre: /^### D2 —/,
      borne: /^### /,
      pourquoi:
        'D2 est le domicile canonique de « la liste est fermée et énumérée », et ' +
        'son bandeau SKILL-141 écrit « Restent armants : (i), (iv) et (vi) » — ' +
        'le signal démoté y figure donc parmi les armants, noir sur blanc.',
    },
    {
      fichier: SKILL134_FILE,
      ou: '§ Portée, item 1',
      depuis: /^## Portée/,
      ancre: /^1\. \*\*`commands\/mature\.md`/,
      borne: /^2\. /,
      pourquoi:
        'Le bandeau SKILL-140 de cet item nomme le signal démoté comme « le ' +
        'sixième » de la liste, et celui de SKILL-141 ne corrige que le COMPTE : ' +
        'son appartenance y reste déclarée vivante.',
    },
    {
      fichier: SKILL139_FILE,
      ou: '§ Tests, item 2',
      depuis: /^## Tests/,
      ancre: /^2\. \*\*/,
      borne: /^3\. /,
      pourquoi:
        'Même configuration : le bandeau SKILL-140 y nomme le signal démoté ' +
        '« le sixième », celui de SKILL-141 ne corrige que le COMPTE.',
    },
    {
      fichier: SKILL140_FILE,
      ou: '§ Décision, D5',
      ancre: /^\*\*D5 —/,
      borne: /^\*\*D6 —/,
      pourquoi:
        'D5 fait rejoindre le signal démoté à la liste fermée « plutôt que de ' +
        'créer un arrêt propre » — c’est la décision que ce ticket renverse, et ' +
        'le ⚠️ qui la suit borne ce que « oui » y achetait.',
    },
    {
      fichier: SKILL140_FILE,
      ou: '§ Portée, item 5',
      depuis: /^## Portée/,
      ancre: /^\*\*5\. /,
      borne: /^\*\*6\. /,
      pourquoi:
        "L'item prescrit que « la gate gagne `(vi) profondeur d'escalade — …` » " +
        'et que « la liste « Ce qu’« oui » autorise » gagne sa puce (vi) » — ' +
        'ligne et puce toutes deux retirées ici.',
    },
    {
      fichier: SKILL140_FILE,
      ou: '§ Portée, item 7',
      depuis: /^## Portée/,
      ancre: /^\*\*7\. /,
      borne: /^\*\*8\. /,
      pourquoi:
        "L'item prescrit `SIGNAUX_MATURE` « avec la clé ancrée du signal (vi) », " +
        'et le bandeau SKILL-141 déjà posé déclare cette clé ancrée « vivante » — ' +
        'elle est retirée ici.',
    },
    {
      fichier: SKILL140_FILE,
      ou: '§ Tests, item 25',
      depuis: /^## Tests/,
      ancre: /^25\. \*\*/,
      borne: /^26\. /,
      pourquoi:
        "L'item asserte « la gate porte EXACTEMENT six signaux, `(vi)` compris, " +
        'clé ancrée », et son témoin 2 propose d’élargir cette clé — signal ' +
        'démoté ici.',
    },
    {
      fichier: SKILL140_FILE,
      ou: '§ Tests, item 26',
      depuis: /^## Tests/,
      ancre: /^26\. \*\*/,
      borne: /^27\. /,
      pourquoi:
        "L'item prescrit ce que le titre du `it` et la mutation-témoin de R2 " +
        'annoncent — deux textes dont ce ticket change la valeur dérivée.',
    },
    {
      fichier: SKILL140_FILE,
      ou: '§ Tests, item 27',
      depuis: /^## Tests/,
      ancre: /^27\. \*\*/,
      borne: /^28\. /,
      pourquoi:
        "L'item prescrit le mot-compte de la phrase d'ouverture du skill — " +
        'la valeur que ce ticket change à nouveau.',
    },
    {
      fichier: SKILL140_FILE,
      ou: '§ Tests, item 28',
      depuis: /^## Tests/,
      ancre: /^28\. \*\*/,
      borne: /^29\. /,
      pourquoi:
        "L'assertion reste due — la ligne `Profondeur` est hors-scope ACTIF — " +
        'mais son témoin la justifie par « (vi) armerait sur un fait que ' +
        'l’utilisateur ne peut pas constater » : ce motif-là est périmé, le ' +
        'signal étant démoté ; le plancher et le régime `## Inventaire` ont pris ' +
        'sa place comme lecteurs de cette ligne.',
    },
    {
      fichier: SKILL140_FILE,
      ou: '§ Tests, item 29',
      depuis: /^## Tests/,
      ancre: /^29\. \*\*/,
      borne: /^30\. /,
      pourquoi:
        "L'item prescrit R140.4 (« la puce (vi) est bornée à l'observable ») — " +
        'la puce est supprimée et la famille retirée ici, faute de sujet.',
    },
    {
      fichier: SKILL141_FILE,
      ou: '§ Correction attendue, la puce « La liste fermée conserve »',
      depuis: /^## Correction attendue/,
      ancre: /^- La liste fermée conserve/,
      borne: /^- Le mot de dénombrement/,
      pourquoi:
        'La puce réserve une place au signal démoté (« plus `(vi)` s’il est déjà ' +
        'livré ») : la réserve est caduque, la liste fermée ne conservant que ' +
        '`(i)` et `(iv)`.',
    },
    {
      fichier: SKILL141_FILE,
      ou: '§ Portée, item 1, la puce « Ce qu’« oui » autorise »',
      depuis: /^## Portée/,
      ancre: /^- la liste « Ce qu/,
      borne: /^- le \*\*bandeau\*\*/,
      pourquoi:
        'La puce déclare `(vi)` INCHANGÉE dans « Ce qu’« oui » autorise » — elle ' +
        'est supprimée ici, et la borne de fin que deux familles y prenaient a ' +
        'dû être ré-ancrée.',
    },
    {
      fichier: SKILL141_FILE,
      ou: '§ Hors-scope, la puce du signal démoté',
      depuis: /^## Hors-scope/,
      ancre: /^- \*\*Le signal `\(vi\)`\*\*/,
      borne: /^- \*\*La gate de/,
      pourquoi:
        'La puce déclare le signal MAINTENU, nomme ce ticket-ci comme celui qui ' +
        'tranchera, et écrit ⛔ « ce ticket ne la tranche pas ». Elle est ' +
        'désormais tranchée.',
    },
  ];

  // ⚠️ Mutation-témoin : retirer le bandeau de l'un quelconque de ces sites →
  // rouge, en nommant CE site — jamais « un bandeau manque quelque part ».
  for (const site of SITES_SUPERSEDES) {
    it(`${site.fichier} ${site.ou} : bandeau SKILL-142`, () => {
      const l = lireOuVide(site.fichier).split('\n');
      let iDepuis = -1;
      if (site.depuis) {
        iDepuis = l.findIndex((ligne) => site.depuis.test(ligne));
        expect(
          iDepuis,
          `${site.fichier} : la section ${JSON.stringify(String(site.depuis))} ` +
            `est introuvable — le cadrage du site « ${site.ou} » est mort.`
        ).toBeGreaterThan(-1);
      }
      const iAncre = l.findIndex((ligne, i) => i > iDepuis && site.ancre.test(ligne));
      expect(
        iAncre,
        `${site.fichier} ${site.ou} : l'ancre ${JSON.stringify(String(site.ancre))} ` +
          `est introuvable — l'ancre de ce bandeau est morte.`
      ).toBeGreaterThan(-1);
      const iBorne = l.findIndex((ligne, i) => i > iAncre && site.borne.test(ligne));
      expect(
        bandeauEntre(site.fichier, 'SKILL-142', iAncre, iBorne),
        `${site.fichier} ${site.ou} : aucun bandeau SKILL-142. ${site.pourquoi} ` +
          `Sans bandeau, cette clause se lit comme le contrat vivant — et le ` +
          `prochain ticket écrira son § Portée sur une liste fausse.`
      ).toBeGreaterThan(-1);
    });
  }
});

describe('RB-F1 (SKILL-179, D4, amendée par SKILL-236) — la ligne `Repo` du bandeau porte la fraîcheur', () => {
  // La ligne `Repo` du bandeau de /mature gagne trois variantes de fraîcheur. Ce
  // n'est PAS un signal de gate — et depuis SKILL-236 il n'y a plus de gate du
  // tout : le dernier `it` de cette famille (« la gate reste à (i) seul ») est
  // RETIRÉ ; G236 asserte que le § n'a plus que le bandeau.
  //
  // ⚠️ Mutation-témoin : retirer l'une des trois variantes de la ligne `Repo` →
  // rouge (une assertion PAR variante).
  const ligneRepo = () => {
    const l = bandeauMature().split('\n');
    const i = l.findIndex((x) => /^\s*Repo\s*:/.test(x));
    expect(i, `${MATURE_FILE} § ${RECAP_MATURE} : le bandeau ne porte pas de ligne \`Repo :\`.`)
      .toBeGreaterThan(-1);
    // La ligne et ses continuations (plus indentées qu'elle), pas la suivante.
    let fin = i + 1;
    while (l[fin] !== undefined && l[fin].trim() !== '' && indentDe(l[fin]) > indentDe(l[i])) fin++;
    return l.slice(i, fin).join('\n');
  };

  for (const [quoi, motif] of [
    ['`à jour avec main`', /à jour avec main/],
    ['`resynchronisé (<n> commits rattrapés)`', /resynchronisé \(<n> commits rattrapés\)/],
    ['`fraîcheur non constatée (<motif>)`', /fraîcheur non constatée \(<motif>\)/],
  ]) {
    it(`${MATURE_FILE} § ${RECAP_MATURE} : la ligne \`Repo\` porte la variante ${quoi}`, () => {
      expect(
        motif.test(ligneRepo()),
        `${MATURE_FILE} § ${RECAP_MATURE} : la ligne \`Repo\` du bandeau ne porte pas la ` +
          `variante de fraîcheur ${quoi} (D4, specs/skill-179.md).`
      ).toBe(true);
    });
  }
});

describe('G236 (SKILL-236, § Tests « Prose ») — les deux gates (i) ont disparu, l’ambiguïté est un échec de `resolve`', () => {
  // D1 de specs/skill-236.md : `resolve` échoue sur un id ambigu sans `--repo`,
  // et nomme les deux relances. D3/D4 : la question qui transformait le champ
  // en arrêt disparaît des deux skills qui la posaient, et `/sdd-run-lot` relaie
  // l'échec au lieu de refuser de répondre à une question à la place de
  // l'utilisateur.
  //
  // ⚠️ Mutation-témoin : réintroduire `Procéder ? (oui / non)` dans le § Récap
  // de commands/mature.md → rouge ; une ligne `(i) dépôt ambigu — …` dans le
  // § Étape 5 de commands/sdd-run-ticket.md → rouge ; « gate `(i) dépôt
  // ambigu` » dans commands/sdd-run-lot.md → rouge.
  for (const rel of [MATURE_FILE, ...MATURE_STEPS]) {
    it(`${rel} : ni \`Procéder ?\` ni \`dépôt ambigu\``, () => {
      const raw = lireOuVide(rel);
      expect(raw.length, `${rel} : fichier introuvable ou vide.`).toBeGreaterThan(0);
      for (const motif of [/Procéder \?/, /dépôt ambigu/]) {
        expect(
          motif.test(raw),
          `${rel} : porte encore ${motif} — la gate (i) de /mature a disparu (D4, ` +
            `specs/skill-236.md) : un id ambigu fait échouer \`resolve\`, relayé ` +
            `comme un introuvable.`
        ).toBe(false);
      }
    });
  }

  it(`${MATURE_FILE} § ${RECAP_MATURE} : un seul bloc de code — le bandeau, sans bloc de gate`, () => {
    const blocs = blocsDeCode(sectionOuEchec(MATURE_FILE, RECAP_MATURE));
    expect(
      blocs.length,
      `${MATURE_FILE} § ${RECAP_MATURE} : ${blocs.length} blocs de code — le bloc ` +
        `« La gate » a été retiré (D4) ; seul le bandeau, non interrogatif, reste.`
    ).toBe(1);
  });

  it(`${SDD_FILE} § ${RECAP_SDD} : ni \`Procéder ?\` ni \`dépôt ambigu\`, un seul bloc de code`, () => {
    const s = corps(sectionOuEchec(SDD_FILE, RECAP_SDD));
    for (const motif of [/Procéder \?/, /dépôt ambigu/]) {
      expect(
        motif.test(s),
        `${SDD_FILE} § ${RECAP_SDD} : porte encore ${motif} — la gate de l'Étape 5 ` +
          `était armée par le champ \`ambiguous\`, retiré du JSON (D2/D3).`
      ).toBe(false);
    }
    expect(blocsDeCode(s).length, `${SDD_FILE} § ${RECAP_SDD} : un bloc de gate subsiste.`).toBe(1);
  });

  it('commands/sdd-run-lot.md : plus de gate `(i)`', () => {
    const raw = lireOuVide('commands/sdd-run-lot.md');
    expect(raw.length).toBeGreaterThan(0);
    expect(
      /gate `\(i\)/.test(raw),
      'commands/sdd-run-lot.md : nomme encore une gate `(i)` — l\'ambiguïté est un ' +
        'échec de `resolve`, relayé comme un introuvable (D3, specs/skill-236.md).'
    ).toBe(false);
  });

  // § Portée 7 et 8 de specs/skill-236.md : chaque section RENVERSÉE d'une spec
  // livrée — ou motif de docs/mature.md dont l'objet disparaît — porte son
  // bandeau de supersession. Liste constatée par
  // `grep -ln "ambiguous\|dépôt ambigu" specs/*.md` (2026-11-19), triée par
  // section dont le contrat est renversé ; les sections § Problème et
  // § Challenge (journaux datés), et celles qui ne tranchent rien sur la gate
  // (specs/skill-171.md, specs/skill-234.md), n'en reçoivent pas. Même
  // détection que G3 : `estBandeauDe`, une assertion PAR SITE.
  //
  // Le bandeau se pose EN TÊTE de la section (`commands/mature.md` § Étape 5),
  // et la position fait partie du contrat (finding de revue SKILL-236 n° 3) :
  // un bandeau posé en queue se lit comme celui de la section SUIVANTE. Deux
  // formes de tête, selon l'ancre :
  // - section à TITRE (`##`, `###`, puce `- **…** (Mnn)`) : le bandeau est dans
  //   la suite de lignes vides ou de blockquote qui SUIT immédiatement le titre
  //   (empilé, le cas échéant, sous les bandeaux d'autres tickets) ;
  // - décision en PARAGRAPHE GRAS (`**D2 — …`) : le bandeau est dans la suite
  //   de lignes vides ou de blockquote qui PRÉCÈDE immédiatement le paragraphe
  //   — précédent du même dépôt : le bandeau SKILL-157 avant `**D2 —` de
  //   specs/skill-153.md, et le test 19 d'agent-refusal-rollback-coherence
  //   (bandeau SKILL-162 avant D3 de specs/skill-159.md).
  //
  // ⚠️ Mutation-témoin : retirer le bandeau SKILL-236 de l'un quelconque de ces
  // sites → rouge, en nommant CE site. Déplacer le bandeau de D4 de
  // specs/skill-153.md juste au-dessus de `**D4bis —` (sa position d'avant le
  // finding n° 3) → rouge.
  const SITES_236 = [
    { fichier: SKILL134_FILE, ou: '§ Décision, « ### D2 »', ancre: /^### D2 —/, tete: 'apres' },
    { fichier: SKILL134_FILE, ou: '§ Tests', ancre: /^## Tests/, tete: 'apres' },
    { fichier: SKILL139_FILE, ou: '§ Tests', ancre: /^## Tests/, tete: 'apres' },
    { fichier: SKILL141_FILE, ou: '§ Tests', ancre: /^## Tests/, tete: 'apres' },
    { fichier: 'specs/skill-142.md', ou: '§ Tests', ancre: /^## Tests/, tete: 'apres' },
    { fichier: 'specs/skill-150.md', ou: '§ Décision, D2', ancre: /^\*\*D2 —/, tete: 'avant' },
    { fichier: 'specs/skill-150.md', ou: '§ Décision, D3', ancre: /^\*\*D3 —/, tete: 'avant' },
    { fichier: 'specs/skill-150.md', ou: '§ Décision, D4', ancre: /^\*\*D4 —/, tete: 'avant' },
    { fichier: 'specs/skill-150.md', ou: '§ Portée', ancre: /^## Portée/, tete: 'apres' },
    { fichier: 'specs/skill-150.md', ou: '§ Tests', ancre: /^## Tests/, tete: 'apres' },
    { fichier: 'specs/skill-153.md', ou: '§ Décision, D2', ancre: /^\*\*D2 —/, tete: 'avant' },
    { fichier: 'specs/skill-153.md', ou: '§ Décision, D4', ancre: /^\*\*D4 —/, tete: 'avant' },
    { fichier: 'specs/skill-153.md', ou: '§ Tests', ancre: /^## Tests/, tete: 'apres' },
    { fichier: 'specs/skill-157.md', ou: '§ Tests', ancre: /^## Tests/, tete: 'apres' },
    { fichier: 'docs/mature.md', ou: 'M11', ancre: /\(M11\)/, tete: 'apres' },
    { fichier: 'docs/mature.md', ou: 'M13', ancre: /\(M13\)/, tete: 'apres' },
    { fichier: 'docs/mature.md', ou: 'M14', ancre: /\(M14\)/, tete: 'apres' },
    { fichier: 'docs/mature.md', ou: 'M15', ancre: /\(M15\)/, tete: 'apres' },
  ];
  // Indice de la ligne de bandeau `id` dans la tête de la section ancrée en
  // `iAncre`, ou -1 : on marche depuis l'ancre (vers le bas si `apres`, vers
  // le haut si `avant`) tant que les lignes sont vides ou de blockquote.
  function bandeauEnTete(lignes, id, iAncre, tete) {
    const pas = tete === 'avant' ? -1 : 1;
    for (let i = iAncre + pas; i >= 0 && i < lignes.length; i += pas) {
      const t = lignes[i].trim();
      if (t === '') continue;
      if (!t.startsWith('>')) return -1;
      if (estBandeauDe(t, id)) return i;
    }
    return -1;
  }
  for (const site of SITES_236) {
    it(`${site.fichier} ${site.ou} : bandeau SKILL-236 en tête de section`, () => {
      const l = lireOuVide(site.fichier).split('\n');
      const iAncre = l.findIndex((ligne) => site.ancre.test(ligne));
      expect(
        iAncre,
        `${site.fichier} ${site.ou} : l'ancre ${JSON.stringify(String(site.ancre))} ` +
          `est introuvable — l'ancre de ce bandeau est morte.`
      ).toBeGreaterThan(-1);
      expect(
        bandeauEnTete(l, 'SKILL-236', iAncre, site.tete),
        `${site.fichier} ${site.ou} : aucun bandeau SKILL-236 en tête de section ` +
          `(${site.tete === 'avant' ? 'juste avant le paragraphe gras' : 'juste après le titre'}) — ` +
          `absent, la section se lit encore comme le contrat vivant d'une gate qui a ` +
          `disparu ; posé ailleurs, il se lit comme celui d'une autre section.`
      ).toBeGreaterThan(-1);
    });
  }
});
