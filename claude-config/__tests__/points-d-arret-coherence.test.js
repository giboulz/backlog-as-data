// Cohérence de l'INVENTAIRE DES POINTS D'ARRÊT des skills SDD — SKILL-149
// (specs/skill-149.md, § Tests, cas T1 à T9).
//
// Ce fichier est nommé d'après son SUJET — l'inventaire classé des lignes qui
// peuvent arrêter une passe « mature → send → sdd-run-ticket » —, jamais
// d'après le ticket qui le crée : le prochain ticket qui retire ou déplace un
// arrêt (SKILL-150, SKILL-153…) écrira ici.
//
// Le livrable est une DONNÉE, `tools/sdd/points-d-arret.json` : elle porte à la
// fois le critère (le prédicat ordonné `natures`, le `filet` lexical) et
// l'inventaire (`points`). Ce fichier-ci garde trois choses :
//   1. la FORME de la donnée (T1 à T5), dont deux planchers : le périmètre et
//      le filet s'élargissent, ils ne se rétrécissent jamais ;
//   2. la COUVERTURE : chaque ligne du périmètre attrapée par le filet est
//      classée par exactement une entrée, et chaque entrée désigne exactement
//      une ligne attrapée (T6 à T8) — c'est le rouge qui force le classement
//      d'un arrêt nouveau, et son message nomme le domicile ;
//   3. quelques POINTS D'ANCRAGE de la sémantique (T9). Le reste du classement
//      n'est PAS vérifié ici : qu'une nature soit juste est ce que la revue
//      achète (§ Hors-scope du ticket).
//
// ⚠️ Limite déclarée (D3) : un arrêt formulé HORS du vocabulaire du filet
// échappe à ce fichier. Le filet est un instrument, pas une définition — il
// est élargissable dans la donnée, jamais rétrécissable (T3 le compare, ligne à
// ligne sur le périmètre, au filet minimal de D3).
//
// ⚠️ SECTION d'une ligne (§ Portée 1 : « la ligne de titre la plus proche
// au-dessus »). Une ligne de TITRE appartient à la section qu'elle OUVRE : sa
// section est elle-même. Lue au sens strict (« strictement au-dessus »), la
// clause laissait sans section possible un titre attrapé en tête de fichier —
// cas nominal d'un `steps/*.md`, qui s'ouvre sur son `## Étape …` : aucune
// entrée ne pouvait le réclamer (finding 11 de la gate de SKILL-149). Seule une
// ligne ORDINAIRE qui précède tout titre reste sans section ; le rouge de
// couverture le dit, et nomme le remède.
//
// ⚠️ Écart déclaré au schéma de la spec — le champ optionnel `occurrence`,
// ESCALADÉ (E1) à la gate de SKILL-149 : la spec n'est pas amendée à ce jour.
// T6 exige qu'une `locution` figure sur EXACTEMENT UNE ligne de sa section ;
// or le périmètre porte des lignes attrapées STRICTEMENT IDENTIQUES dans une
// même section (les deux blocs `APPEL:impl-*`, les deux blocs du relecteur de
// `commands/sdd-run-ticket.md`, qui se terminent par la même phrase d'arrêt).
// Pour ces lignes-là, aucune sous-chaîne n'est unique, et D3 (toute ligne
// attrapée reçoit une entrée) deviendrait insatisfaisable sans toucher aux
// skills — ce que D4 interdit. Issue retenue en attendant l'arbitrage : une
// entrée PEUT porter `occurrence` (rang, à partir de 1, parmi les lignes de la
// section qui contiennent la locution), et SEULEMENT quand la ligne désignée
// est elle-même contenue dans une autre ligne de sa section — c'est-à-dire
// quand il est PROUVÉ qu'aucune locution unique n'existe. N lignes identiques
// s'encodent donc par la MÊME locution et N rangs distincts ; T8 compte
// `occurrence` dans sa clé de doublon. Partout ailleurs, la règle de T6
// s'applique à la lettre.
//
// Chaque `it()` nomme sa mutation-témoin en commentaire — la retouche qui doit
// le faire rougir, rejouée (Edit temporaire → rouge constaté → retour).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
// ⛔ Lecture normalisée LF par le lecteur PARTAGÉ, jamais recopiée (préambule
// de `recap-bandeau-gate-coherence.test.js`, registre de
// `helpers/prompt-blocks.js`).
import { readNormalized } from './helpers/prompt-blocks.js';
// ⛔ Parcours récursif d'un dossier PARTAGÉ avec `commands-shape-coherence` et
// `skill-size-ceiling-coherence` : les trois gardes voient les mêmes `steps/*.md`.
import { mdRecursifs } from './helpers/md-recursifs.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const DOMICILE = 'tools/sdd/points-d-arret.json';
const SPEC = 'specs/skill-149.md';

const CLES_RACINE = ['perimetre', 'filet', 'natures', 'points'];
const CHAMPS_ENTREE = ['fichier', 'section', 'locution', 'nature', 'motif'];
const CHAMP_OPTIONNEL = 'occurrence';

// Les attentes ci-dessous sont déclarées ICI, en dur, jamais relues de la
// donnée : un test qui importerait ses attentes du fichier qu'il garde se
// validerait contre lui-même.

// § Portée 1 — le périmètre fixé par la spec. PLANCHER : la donnée peut
// l'étendre (§ Hors-scope : « il faudrait l'y ajouter »), jamais en retirer.
// SKILL-153 (§ Portée 3) : `commands/sdd-run-lot.md`, le verbe qui enchaîne les
// trois autres, y entre — ses propres arrêts sont ceux d'une passe.
const PERIMETRE_MINIMAL = [
  'commands/mature.md',
  'commands/send.md',
  'commands/sdd-run-ticket.md',
  'steps/',
  'commands/sdd-run-lot.md',
];

// D2, colonne de droite. ⚠️ `barriere` : « à trancher » par SKILL-149, TRANCHÉ
// par SKILL-150 (D3 de specs/skill-150.md) — `"oui"`. Il n'existe plus de
// barrière (T9d), et une barrière réintroduite arrêterait la passe comme les
// autres (cohérent avec D4 de specs/skill-153.md : la passe ne franchit aucun
// arrêt) ; son retrait est une décision de spec, jamais une traversée.
const NATURES_ATTENDUES = [
  { id: 'mention', arretePasseNonSurveillee: 'sans objet' },
  { id: 'reprise-auto', arretePasseNonSurveillee: 'non' },
  { id: 'arbitrage', arretePasseNonSurveillee: 'oui' },
  { id: 'anomalie', arretePasseNonSurveillee: 'oui' },
  { id: 'barriere', arretePasseNonSurveillee: 'oui' },
];

// D3 — le filet minimal, mot pour mot, et son vocabulaire isolé.
const FILET_MINIMAL = /stop|rends la main|rendre la main|attend|arrête|arrêt|procéder \?/i;
const MOTS_MINIMAUX = [
  'stop',
  'STOP',
  'rends la main',
  'rendre la main',
  'attend',
  'arrête',
  'ARRÊTE',
  'arrêt',
  'Procéder ?',
];

const TITRE = /^#{1,4}\s/;

// --- Lecture de la donnée ----------------------------------------------------

function lireInventaire() {
  const abs = path.join(REPO_ROOT, DOMICILE);
  if (!fs.existsSync(abs)) return { erreur: `${DOMICILE} est absent du dépôt.` };
  let inv;
  try {
    inv = JSON.parse(readNormalized(REPO_ROOT, DOMICILE));
  } catch (e) {
    return { erreur: `${DOMICILE} ne se parse pas en JSON : ${e.message}` };
  }
  return { inv };
}

function inventaire() {
  const { inv, erreur } = lireInventaire();
  if (erreur) throw new Error(erreur);
  return inv;
}

function filetDe(inv) {
  return new RegExp(inv.filet.source, inv.filet.drapeaux);
}

// Le périmètre RÉSOLU : une entrée terminée par `/` désigne tous les `*.md` du
// dossier, sous-dossiers compris, listés au moment du test — jamais une liste
// figée.
function fichiersDuPerimetre(inv) {
  const out = [];
  for (const p of inv.perimetre) {
    if (p.endsWith('/')) out.push(...mdRecursifs(REPO_ROOT, p.slice(0, -1)));
    else out.push(p);
  }
  return out;
}

// Analyse d'un texte : pour chaque ligne, son texte et la SECTION qui la porte
// — texte exact de la ligne de titre `#` à `####` la plus proche au-dessus,
// hors bloc de code clôturé, une ligne de titre portant sa propre section
// (cf. en-tête) ; `null` pour une ligne ordinaire qui précède tout titre.
// Les lignes situées DANS un bloc clôturé sont analysées comme les autres
// (§ Portée 2) : seule la détection des titres les ignore.
// Une clôture ne se referme que par le même caractère, au moins aussi long,
// sans rien derrière (les blocs ```` d'appel contiennent des ``` ``` ```).
function analyserTexte(rel, contenu) {
  const titres = new Set();
  const out = [];
  let cloture = null;
  let section = null;
  contenu.split('\n').forEach((texte, i) => {
    const m = /^\s*(`{3,}|~{3,})(.*)$/.exec(texte);
    if (cloture === null && m) cloture = m[1];
    else if (
      cloture !== null &&
      m &&
      m[1][0] === cloture[0] &&
      m[1].length >= cloture.length &&
      m[2].trim() === ''
    )
      cloture = null;
    else if (cloture === null && TITRE.test(texte)) {
      section = texte;
      titres.add(texte);
    }
    out.push({ fichier: rel, n: i + 1, texte, section });
  });
  return { lignes: out, titres };
}

const cacheAnalyse = new Map();
function analyse(rel) {
  if (!cacheAnalyse.has(rel)) cacheAnalyse.set(rel, analyserTexte(rel, readNormalized(REPO_ROOT, rel)));
  return cacheAnalyse.get(rel);
}

// Les entrées dont le fichier est dans le périmètre RÉSOLU — les seules
// qu'on peut analyser sans lever. Une entrée qui vise un fichier renommé ou
// retiré est le rouge de T4 ; elle ne doit pas masquer, par une exception de
// lecture, le rouge de couverture de T7 qui liste les lignes à reclasser.
function pointsDuPerimetre(inv) {
  const perimetre = new Set(fichiersDuPerimetre(inv));
  return inv.points.filter((e) => perimetre.has(e.fichier));
}

// Les lignes de la section d'une entrée qui contiennent sa locution.
function candidates(entree) {
  return analyse(entree.fichier).lignes.filter(
    (l) => l.section === entree.section && l.texte.includes(entree.locution)
  );
}

// La ligne que désigne une entrée — `null` si la désignation n'est pas unique.
function ligneDesignee(entree) {
  const c = candidates(entree);
  if (entree[CHAMP_OPTIONNEL] === undefined) return c.length === 1 ? c[0] : null;
  return c[entree[CHAMP_OPTIONNEL] - 1] ?? null;
}

function lignesAttrapees(inv, filet = filetDe(inv)) {
  const out = [];
  for (const rel of fichiersDuPerimetre(inv)) {
    for (const l of analyse(rel).lignes) if (filet.test(l.texte)) out.push(l);
  }
  return out;
}

const cle = (l) => `${l.fichier}:${l.n}`;

// Pour comparer un motif au nom de sa nature : casse et diacritiques ignorés
// (« Barrière » nomme `barriere`).
const sansAccents = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// --- Les contrôles, en fonctions pures de l'inventaire -------------------------
// Séparés des `it()` pour que la robustesse de leurs messages se teste sur une
// donnée mutée EN MÉMOIRE (dernier `describe`).

function fautesFiletMinimal(inv) {
  const filet = filetDe(inv);
  const fautes = MOTS_MINIMAUX.filter((m) => !filet.test(m)).map((m) => `le filet rate le mot « ${m} »`);
  // D3 : « au minimum aussi large » se juge sur le PÉRIMÈTRE, pas sur neuf
  // chaînes isolées — un `stop\b` attrape encore « stop » mais plus
  // « stopper ».
  for (const l of lignesAttrapees(inv, FILET_MINIMAL)) {
    if (!filet.test(l.texte)) fautes.push(`${l.fichier}:${l.n} — « ${l.texte.trim()} » : attrapée par le filet minimal de D3, ratée par le filet de ${DOMICILE}`);
  }
  return fautes;
}

function messageNonClassee(l) {
  if (l.section === null) {
    return (
      `${l.fichier}:${l.n} — « ${l.texte.trim()} » est attrapée par le filet mais PRÉCÈDE TOUT TITRE de son fichier : ` +
      `aucune entrée de ${DOMICILE} ne peut la réclamer, le schéma (${SPEC}, § Portée 1) exigeant une section qui est ` +
      `une ligne de titre. Place un titre (# à ####) au-dessus d'elle dans ${l.fichier} ; n'écris pas de section vide ou inventée.`
    );
  }
  return (
    `${l.fichier}:${l.n} — « ${l.texte.trim()} » est attrapée par le filet mais classée par AUCUNE ` +
    `entrée de ${DOMICILE}. Ajoute-y une entrée { fichier, section, locution, nature, motif } ` +
    `(section = « ${l.section} ») : les natures et leur prédicat ordonné sont dans le même fichier.`
  );
}

function fautesCouverture(inv) {
  const reclamants = new Map();
  for (const e of pointsDuPerimetre(inv)) {
    const d = ligneDesignee(e);
    if (d) reclamants.set(cle(d), [...(reclamants.get(cle(d)) ?? []), e]);
  }
  const fautes = [];
  for (const l of lignesAttrapees(inv)) {
    const r = reclamants.get(cle(l)) ?? [];
    if (r.length === 0) fautes.push(messageNonClassee(l));
    else if (r.length > 1) {
      fautes.push(`${l.fichier}:${l.n} — « ${l.texte.trim()} » est classée par ${r.length} entrées de ${DOMICILE}, il en faut une.`);
    }
  }
  return fautes;
}

function fautesDoublons(inv) {
  const vus = new Set();
  const fautes = [];
  // Clé : le quadruplet — deux lignes identiques d'une même section partagent
  // leur locution et ne diffèrent que par `occurrence` (cf. en-tête).
  for (const e of inv.points) {
    const k = JSON.stringify([e.fichier, e.section, e.locution, e[CHAMP_OPTIONNEL] ?? null]);
    if (vus.has(k)) fautes.push(`doublon (fichier, section, locution, ${CHAMP_OPTIONNEL}) : ${k}`);
    vus.add(k);
  }
  const lignes = new Map();
  for (const e of pointsDuPerimetre(inv)) {
    const d = ligneDesignee(e);
    if (!d) continue;
    if (lignes.has(cle(d))) fautes.push(`${cle(d)} réclamée deux fois : « ${lignes.get(cle(d))} » et « ${e.locution} »`);
    lignes.set(cle(d), e.locution);
  }
  return fautes;
}

// --- T1 à T5 : la forme -------------------------------------------------------

describe(`${DOMICILE} — forme de la donnée`, () => {
  // ⚠️ Mutation témoin : retirer la clé `filet` du JSON → rouge (clés racine).
  it('T1 — le fichier existe, se parse, porte les quatre clés, et son filet compile', () => {
    const { inv, erreur } = lireInventaire();
    expect(erreur, erreur).toBeUndefined();
    expect(
      Object.keys(inv).sort(),
      `${DOMICILE} doit porter exactement les clés ${CLES_RACINE.join(', ')}.`
    ).toEqual([...CLES_RACINE].sort());
    expect(Array.isArray(inv.perimetre) && inv.perimetre.length > 0).toBe(true);
    const absents = inv.perimetre.filter((p) => !fs.existsSync(path.join(REPO_ROOT, p)));
    expect(absents, `Entrées du périmètre absentes du dépôt : ${absents.join(', ')}`).toEqual([]);
    expect(typeof inv.filet.source === 'string' && inv.filet.source.length > 0).toBe(true);
    expect(typeof inv.filet.drapeaux).toBe('string');
    // `g` et `y` rendent `RegExp.prototype.test` dépendant de `lastIndex` : un
    // filet ainsi drapé sauterait une ligne sur deux, sans rouge.
    expect(inv.filet.drapeaux, 'drapeaux `g`/`y` interdits : `test()` deviendrait à état.').not.toMatch(/[gy]/);
    expect(() => filetDe(inv), 'filet.source ne compile pas avec filet.drapeaux.').not.toThrow();
    expect(Array.isArray(inv.natures)).toBe(true);
    expect(Array.isArray(inv.points)).toBe(true);
  });

  // ⚠️ Mutation témoin : retirer `"steps/"` de `perimetre` → rouge.
  it('T1b — le périmètre contient au minimum celui que fixe la spec (il s’étend, il ne se réduit pas)', () => {
    const inv = inventaire();
    const retires = PERIMETRE_MINIMAL.filter((p) => !inv.perimetre.includes(p));
    expect(
      retires,
      `Le périmètre de ${DOMICILE} est FIXÉ par ${SPEC} (§ Portée 1) : il peut s'étendre, jamais perdre ` +
        `${retires.join(', ')}. Si un fichier du périmètre a été renommé ou déplacé, reclasse ses lignes ` +
        `(le rouge de T7 les liste) — ne supprime pas ses entrées.`
    ).toEqual([]);
  });

  // ⚠️ Mutation témoin : permuter `arbitrage` et `anomalie` dans `natures` → rouge.
  it('T2 — natures : les cinq id de D2, dans l’ordre d’évaluation, avec leur verdict', () => {
    const inv = inventaire();
    expect(
      inv.natures.map((n) => n.id),
      'natures doit porter les cinq id de D2, DANS L’ORDRE où le prédicat les évalue.'
    ).toEqual(NATURES_ATTENDUES.map((n) => n.id));
    inv.natures.forEach((n, i) => {
      expect(typeof n.predicat === 'string' && n.predicat.trim().length > 0, `predicat vide pour ${n.id}`).toBe(true);
      expect(n.arretePasseNonSurveillee, `verdict de ${n.id}`).toBe(
        NATURES_ATTENDUES[i].arretePasseNonSurveillee
      );
    });
  });

  // ⚠️ Mutation témoin : retirer `arrêt` de `filet.source` → rouge (mot raté) ;
  // et, séparément, remplacer `stop` par `stop\\b` → rouge (les lignes en
  // « stopper », que le filet minimal attrape, sont ratées).
  it('T3 — le filet est au minimum aussi large que celui de D3, mot à mot ET ligne à ligne sur le périmètre', () => {
    const fautes = fautesFiletMinimal(inventaire());
    expect(fautes, `Le filet ne peut être qu'élargi (D3) :\n${fautes.join('\n')}`).toEqual([]);
  });

  // ⚠️ Mutation témoin : `"nature": "autre"` sur une entrée → rouge.
  it('T4 — chaque entrée a ses cinq champs non vides, une nature connue, un fichier du périmètre', () => {
    const inv = inventaire();
    const ids = new Set(inv.natures.map((n) => n.id));
    const perimetre = new Set(fichiersDuPerimetre(inv));
    const fautes = [];
    inv.points.forEach((e, i) => {
      const ou = `points[${i}] (${e.fichier} · ${e.locution})`;
      for (const c of CHAMPS_ENTREE) {
        if (typeof e[c] !== 'string' || e[c].trim() === '') fautes.push(`${ou} : champ « ${c} » vide ou absent`);
      }
      const inconnus = Object.keys(e).filter((k) => !CHAMPS_ENTREE.includes(k) && k !== CHAMP_OPTIONNEL);
      if (inconnus.length) fautes.push(`${ou} : champ(s) inconnu(s) ${inconnus.join(', ')}`);
      if (e[CHAMP_OPTIONNEL] !== undefined && !(Number.isInteger(e[CHAMP_OPTIONNEL]) && e[CHAMP_OPTIONNEL] >= 1)) {
        fautes.push(`${ou} : « ${CHAMP_OPTIONNEL} » doit être un entier ≥ 1`);
      }
      if (!ids.has(e.nature)) fautes.push(`${ou} : nature « ${e.nature} » inconnue de natures`);
      if (!perimetre.has(e.fichier)) {
        fautes.push(
          `${ou} : fichier hors du périmètre résolu. Renommé ou déplacé ? Corrige \`fichier\` (et \`section\`) — ` +
            `ne supprime pas l'entrée : son arrêt existe toujours, et T7 liste ses lignes non classées.`
        );
      }
    });
    expect(fautes, fautes.join('\n')).toEqual([]);
  });

  // ⚠️ Mutation témoin : remplacer le préfixe « Anomalie : » d'un motif
  // d'anomalie par « Mention : » → rouge.
  it('T4b — chaque motif s’ouvre sur le nom de sa nature : il dit quel prédicat de D2 tient', () => {
    const inv = inventaire();
    const fautes = inv.points
      .filter((e) => typeof e.motif === 'string' && typeof e.nature === 'string')
      .filter((e) => !sansAccents(e.motif).startsWith(sansAccents(e.nature)))
      .map((e) => `${e.fichier} · « ${e.locution} » : le motif doit s'ouvrir sur « ${e.nature} » (§ Portée 1 : il dit quel prédicat tient).`);
    expect(fautes, fautes.join('\n')).toEqual([]);
  });

  // ⚠️ Mutation témoin : altérer un caractère d'une `section` → rouge.
  it('T5 — chaque section est une ligne de titre de son fichier, hors bloc de code', () => {
    const fautes = pointsDuPerimetre(inventaire())
      .filter((e) => !analyse(e.fichier).titres.has(e.section))
      .map((e) => `${e.fichier} : « ${e.section} » n'est pas une ligne de titre (# à ####) hors bloc de code.`);
    expect(fautes, fautes.join('\n')).toEqual([]);
  });
});

// --- T6 à T8 : la couverture --------------------------------------------------

describe(`${DOMICILE} — couverture du périmètre`, () => {
  // ⚠️ Mutation témoin : remplacer une locution par un mot présent sur deux
  // lignes de sa section (ex. `stopper` dans « ## Étape 1 — Constituer le lot »
  // de commands/mature.md) → rouge.
  it('T6 — chaque locution désigne exactement une ligne de sa section, attrapée par le filet', () => {
    const inv = inventaire();
    const filet = filetDe(inv);
    const fautes = [];
    for (const e of pointsDuPerimetre(inv)) {
      const ou = `${e.fichier} · ${e.section} · « ${e.locution} »`;
      const c = candidates(e);
      if (e[CHAMP_OPTIONNEL] === undefined) {
        if (c.length !== 1) {
          fautes.push(`${ou} : figure sur ${c.length} ligne(s) de la section (${c.map((l) => l.n).join(', ')}), il en faut exactement une.`);
          continue;
        }
      } else {
        // L'exception n'est licite que si AUCUNE locution unique n'existe : la
        // ligne désignée est elle-même contenue dans une autre de sa section.
        const d = ligneDesignee(e);
        if (c.length < 2 || !d) {
          fautes.push(`${ou} : « ${CHAMP_OPTIONNEL}: ${e[CHAMP_OPTIONNEL]} » ne désigne rien (${c.length} ligne(s) candidate(s)).`);
          continue;
        }
        const soeurs = analyse(e.fichier).lignes.filter(
          (l) => l.section === e.section && l.n !== d.n && l.texte.includes(d.texte)
        );
        if (soeurs.length === 0) {
          fautes.push(`${ou} : « ${CHAMP_OPTIONNEL} » réservé aux lignes sans locution unique possible — la ligne ${d.n} en a une, utilise-la.`);
          continue;
        }
      }
      const d = ligneDesignee(e);
      if (!filet.test(d.texte)) fautes.push(`${ou} : la ligne ${d.n} n'est pas attrapée par le filet.`);
    }
    expect(fautes, fautes.join('\n')).toEqual([]);
  });

  // ⚠️ Mutation témoin : supprimer une entrée de `points` → rouge, avec
  // fichier, ligne, texte et domicile dans le message.
  it('T7 — toute ligne attrapée par le filet est classée par exactement une entrée', () => {
    const fautes = fautesCouverture(inventaire());
    expect(fautes, fautes.join('\n')).toEqual([]);
  });

  // ⚠️ Mutation témoin : dupliquer une entrée de `points` → rouge.
  it('T8 — aucun doublon : ni quadruplet (fichier, section, locution, occurrence), ni ligne réclamée deux fois', () => {
    const fautes = fautesDoublons(inventaire());
    expect(fautes, fautes.join('\n')).toEqual([]);
  });
});

// --- T9 : points d'ancrage du classement ---------------------------------------

describe(`${DOMICILE} — points d'ancrage du classement (§ Problème)`, () => {
  const MATURE = 'commands/mature.md';
  const SDD = 'commands/sdd-run-ticket.md';
  const SEND = 'commands/send.md';
  const RECAP_MATURE = '## Récap avant effets de bord';
  const RECAP_SDD = '## Étape 5 — Récap avant lancement';
  const ARBITRAGE_MATURE = '## Étape 3 — Arbitrage';

  // L'entrée qui classe la ligne de `section` contenant `aiguille` — la ligne
  // est cherchée dans le SKILL, pas dans la donnée, puis on demande à la
  // donnée qui la réclame.
  function natureDeLaLigne(fichier, section, aiguille) {
    const inv = inventaire();
    const lignes = analyse(fichier).lignes.filter((l) => l.section === section);
    const cibles = lignes.filter((l) => l.texte.includes(aiguille));
    expect(
      cibles.length,
      `${fichier} · ${section} : « ${aiguille} » doit figurer sur exactement une ligne (le point d'ancrage a bougé).`
    ).toBe(1);
    const e = inv.points.find((x) => x.fichier === fichier && ligneDesignee(x)?.n === cibles[0].n);
    expect(e, `${fichier}:${cibles[0].n} n'est classée par aucune entrée.`).toBeDefined();
    return { nature: e.nature, lignes };
  }

  // RÉÉCRIT par SKILL-150 (D2/D3 de specs/skill-150.md), puis par SKILL-236
  // (D1/D3) : l'id résolu dans deux dépôts reste une `anomalie` — un fait
  // contraire à une précondition du chemin nominal (un id désigne UN ticket) —,
  // mais ce n'est plus une gate du récap : `resolve` échoue, et l'arrêt est
  // celui du relais de son message, à l'Étape 1 de /mature et à l'Étape 1.1 de
  // /sdd-run-ticket. Les deux récaps n'ont plus de question.
  //
  // ⚠️ Mutation témoin : repasser l'entrée « et stoppe** ; » de l'Étape 1.1 de
  // /sdd-run-ticket en `mention` → rouge ; réintroduire `Procéder ?` dans un
  // des deux récaps → rouge.
  it('T9a — l’id ambigu est une `anomalie` relayée à la résolution, et aucun des deux récaps ne pose de question', () => {
    for (const [fichier, section] of [
      [MATURE, RECAP_MATURE],
      [SDD, RECAP_SDD],
    ]) {
      const lignes = analyse(fichier).lignes.filter((l) => l.section === section);
      expect(lignes.length, `${fichier} · ${section} : section introuvable.`).toBeGreaterThan(0);
      expect(
        lignes.filter((l) => l.texte.includes('Procéder ?')).map((l) => l.n),
        `${fichier} · ${section} : la gate (i) a disparu (SKILL-236, D3/D4) — plus de « Procéder ? ».`
      ).toEqual([]);
    }
    for (const [fichier, section, aiguille] of [
      [MATURE, '## Étape 1 — Constituer le lot', 'et stoppe**'],
      [SDD, "## Étape 1.1 — Résolution cross-repo : l'outil scanne déjà le repo harnais", 'et stoppe** ;'],
    ]) {
      const { nature } = natureDeLaLigne(fichier, section, aiguille);
      expect(
        nature,
        `${fichier} · ${section} : l'échec de \`resolve\` sur un id ambigu est une anomalie (SKILL-236, D1).`
      ).toBe('anomalie');
    }
  });

  // ⚠️ Mutation témoin : passer l'entrée « Puis **attendre** » de /mature en
  // `barriere` → rouge.
  it('T9b — l’attente de l’Étape 3 de /mature est un `arbitrage`', () => {
    const { nature } = natureDeLaLigne(MATURE, ARBITRAGE_MATURE, 'Puis **attendre**');
    expect(nature).toBe('arbitrage');
  });

  // SKILL-150 (D3) : après lui, aucune barrière de conception ne subsiste dans
  // le périmètre. La nature reste DÉCLARÉE dans `natures` (T2 fixe les cinq
  // `id`) — c'est son USAGE qui disparaît.
  // ⚠️ Mutation témoin : passer n'importe quelle entrée de `points` en
  // `barriere` → rouge, en nommant l'entrée.
  it('T9d — aucune entrée de `points` n’a la nature `barriere`', () => {
    const barrieres = inventaire()
      .points.filter((e) => e.nature === 'barriere')
      .map((e) => `${e.fichier} · ${e.section} · « ${e.locution} »`);
    expect(
      barrieres,
      `SKILL-150 retire la dernière barrière de conception ; une entrée \`barriere\` réintroduite ` +
        `arrêterait une passe non surveillée (natures[barriere].arretePasseNonSurveillee = "oui") :\n` +
        barrieres.join('\n')
    ).toEqual([]);
  });

  // ⚠️ Mutation témoin : passer une entrée de commands/send.md en `barriere`
  // (ex. « point d'arrêt ») → rouge.
  it('T9c — /send : au moins une `anomalie`, aucune `barriere` ni `arbitrage`', () => {
    const natures = inventaire().points.filter((e) => e.fichier === SEND).map((e) => e.nature);
    expect(natures.filter((n) => n === 'anomalie').length, '/send doit porter au moins un arrêt sur anomalie.').toBeGreaterThan(0);
    expect(
      natures.filter((n) => n === 'barriere' || n === 'arbitrage'),
      '/send n’a aucun signal de gate (§ Problème, acquis 2) : ni barrière ni arbitrage.'
    ).toEqual([]);
  });
});

// --- Robustesse des rouges : contrôles rejoués sur une donnée mutée EN MÉMOIRE --
// Rien n'est écrit sur disque : la donnée est clonée, mutée, puis passée aux
// mêmes fonctions que T3, T7 et T8.

describe(`${DOMICILE} — les rouges restent actionnables`, () => {
  // ⚠️ Mutation témoin : dans `fautesFiletMinimal`, retirer la boucle sur
  // `lignesAttrapees(inv, FILET_MINIMAL)` → rouge (plus aucune faute).
  it('un filet rétréci qui attrape encore les mots isolés de D3 est refusé', () => {
    const inv = structuredClone(inventaire());
    inv.filet.source = inv.filet.source.replace(/^stop\|/, 'stop\\b|');
    expect(inv.filet.source, 'la mutation n’a pas pris : le filet ne commence plus par `stop|`').toMatch(/^stop\\b\|/);
    const fautes = fautesFiletMinimal(inv);
    expect(fautes.length).toBeGreaterThan(0);
    expect(fautes.some((f) => /stopper/i.test(f))).toBe(true);
  });

  // ⚠️ Mutation témoin : dans `fautesCouverture` et `fautesDoublons`,
  // remplacer `pointsDuPerimetre(inv)` par `inv.points` → rouge (ENOENT).
  it('une entrée qui vise un fichier renommé ne fait pas lever T7/T8 : T7 liste les lignes à reclasser et nomme le domicile', () => {
    const inv = structuredClone(inventaire());
    const cible = 'steps/escalades.md';
    const entrees = inv.points.filter((e) => e.fichier === cible);
    expect(entrees.length, `${cible} n'a plus d'entrée : choisis un autre fichier pour ce test.`).toBeGreaterThan(0);
    for (const e of entrees) e.fichier = 'steps/escalades-renomme.md';
    let couverture;
    expect(() => (couverture = fautesCouverture(inv))).not.toThrow();
    expect(() => fautesDoublons(inv)).not.toThrow();
    const surCible = couverture.filter((f) => f.startsWith(`${cible}:`));
    expect(surCible.length, 'chaque ligne du fichier renommé doit être listée à reclasser').toBe(entrees.length);
    for (const f of surCible) expect(f).toContain(DOMICILE);
  });

  // ⚠️ Mutation témoin : dans `analyserTexte`, pousser la ligne AVANT de
  // relever le titre (section « strictement au-dessus ») → rouge.
  it('une ligne de titre porte sa propre section — même en tête de fichier', () => {
    const titre = '## Étape 7 — Confirmation';
    const { lignes } = analyserTexte('steps/exemple.md', `${titre}\n\nTexte.\n### Sous-titre d'arrêt\n`);
    expect(lignes[0].section).toBe(titre);
    expect(lignes[2].section).toBe(titre);
    expect(lignes[3].section).toBe("### Sous-titre d'arrêt");
  });

  // ⚠️ Mutation témoin : dans `messageNonClassee`, supprimer la branche
  // `section === null` → rouge (le message prescrit « section = « null » »).
  it('une ligne ordinaire qui précède tout titre : le rouge nomme le remède, jamais une section « null »', () => {
    const { lignes } = analyserTexte('steps/exemple.md', 'Préambule : stopper ici.\n## Étape 1\n');
    expect(lignes[0].section).toBeNull();
    const m = messageNonClassee(lignes[0]);
    expect(m).not.toContain('null');
    expect(m).toContain('PRÉCÈDE TOUT TITRE');
    expect(m).toContain(DOMICILE);
    expect(m).toContain('steps/exemple.md:1');
  });
});
