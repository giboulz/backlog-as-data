#!/usr/bin/env node
// tools/suivi/render.mjs — SKILL-143 (specs/skill-143.md).
//
// Rend la page du skill `/suivi` à la place de l'agent : l'agent lance une
// commande et relaie sa sortie, il ne produit plus de HTML (D1). L'outil lit le
// plan, le `backlog.json` et git du checkout `main`, dérive l'état (D2), injecte
// les données dans un gabarit FIXE (`page.html`, D3), et tient un index global
// des plans (`index.html` + un fichier de registre par plan, D5).
//
// Verbes — liste FERMÉE, comme leurs drapeaux (Portée 1) :
//   page        rend `<slug>.html` (ou `<slug>.draft.html` pour un brouillon) ;
//               rendre le plan simple CLÔT un geste d'écriture (SKILL-163)
//   brouillon   copie `<slug>.json` en `<slug>.draft.json`
//   promouvoir  renomme le brouillon en `<slug>.json` et rend la page définitive ;
//               à la PREMIÈRE promotion d'un geste, garde le plan d'avant en
//               `<slug>.prev.json` et l'état de page d'avant (SKILL-163, D1)
//   abandonner  supprime `<slug>.draft.json` et `<slug>.draft.html`, rien d'autre
//   extraire    copie un brouillon vers une copie de travail (SKILL-155)
//   deposer     dépose une copie de travail comme brouillon (SKILL-155)
//   annuler     défait le geste d'écriture ouvert : restaure `<slug>.prev.json`
//               et l'état de page d'avant, ou supprime le plan né du geste
//               (SKILL-163, D1) — refusé une fois le geste clos
//   fermer      range un plan TERMINÉ (plan, `.prev`, page) dans `_termines/`,
//               re-clé son entrée de registre et réécrit l'index (SKILL-165) ;
//               sous une configuration de possibilités valide, signale le
//               verdict à recueillir (SKILL-169)
//   possibilites liste les possibilités proposables du dossier que déclare
//               `<main>/.claude/suivi.md` (`## Possibilités`, SKILL-169)
//   verdict     ajoute une ligne de verdict à la section `## Verdicts` d'une
//               possibilité, pour un plan FERMÉ, et la commite seule
//               (`commit --only`, SKILL-169)
//
// Le GESTE d'écriture (SKILL-163, D1) : il court de la première promotion
// jusqu'au prochain `page` du plan définitif. Tant qu'il est ouvert, la page
// définitive porte `modification` (et `etatAvant`) — c'est la page, et non la
// présence d'une `.prev.json` sur disque, qui dit si l'annulation est offerte.
// `brouillon`, `page`, `extraire`, `annuler` refusent un `--plan` en
// `.prev.json` : la copie précédente n'est jamais un plan qu'on rend.
//
// Invariants :
//   - aucun fichier suivi par git n'est écrit : la page vit à côté du plan, dans
//     un dossier dont l'outil garantit le `.gitignore` à une étoile ; registre
//     et index vivent sous `<home>/.claude/suivi/`, avec leur propre `.gitignore` ;
//     EXCEPTION : `extraire --vers` écrit là où on le lui demande, sans vérifier
//     que la cible est hors de git — un `--vers` qui pointe dans un dépôt suivi
//     écrase silencieusement un fichier suivi ; l'interdit (jamais dans un dépôt)
//     est porté par la prose de `<copie>` (`commands/suivi.md`, § Substitutions),
//     pas par une garde mécanique de cet outil (SKILL-155) ;
//     EXCEPTION BORNÉE ET NOMMÉE (SKILL-169) : la ligne de verdict de
//     l'Étape 3quinquies, écrite et commitée par l'outil (`render.mjs
//     verdict`), un seul fichier, `commit --only`, jamais poussée ;
//   - `git` est invoqué en lecture seule, toujours avec `-C <main>` — sauf le
//     `commit --only` de `verdict` (même exception), seul appel git en
//     écriture, et jamais un `push` ;
//   - système de fichiers, horloge, home et exécution de git sont INJECTÉS dans
//     `main` (même modèle que `tools/review-log/write.mjs`) ;
//   - la page est le seul dépôt de l'état du dernier rendu (`sha`, `borne`,
//     `enAttente`, `faites`, et `ecartes` — sans lui un ticket écarté
//     reviendrait au rendu suivant, cf. `majEcartes`) : le plan n'en porte
//     aucun (D1 de SKILL-118). SKILL-213 y ajoute `lancables` / `lancablesBorne`
//     (l'ensemble de référence de `devenusLancables`) et les dates de transition
//     déjà lues, `datesWip` / `datesFin` (un `git log` par ticket sur la vie du
//     plan, pas un par rendu). SKILL-214 y ajoute `gestesFaits`, les gestes
//     humains déclarés faits (`--geste-fait`), en paires `{ id, texte }`.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));

/** Les clés du gabarit de plan de `commands/suivi.md` — et elles seules (A2). */
export const CLES_PLAN = new Set([
  // SKILL-262 (D1) : les tickets rattachés au plan et à faire, que l'absorption
  // n'a pas pu placer faute de § Portée rédigé — des ids nus.
  'aMaturer',
  'alertes',
  'apres',
  // SKILL-207 : une maquette est `{ titre, chemin }`, au niveau du plan.
  // Limite assumée : `CLES_PLAN` est global, un `chemin` posé par erreur dans
  // une voie n'est plus signalé « clé inconnue » (même limite que `texte` et
  // `possibilite`).
  'chemin',
  'cree',
  'etapes',
  'fichiers',
  'gestesHumains',
  // SKILL-214 : la gravité d'une alerte (`haute` / `normale`), facultative.
  'gravite',
  'horsVagues',
  'humain',
  // SKILL-214 : un geste humain peut être `{ id, texte }` — `id` est une clé de
  // structure (l'état d'un geste n'est PAS dans le plan, D1 de SKILL-118).
  'id',
  // SKILL-207 : maquettes rattachées au plan, rendues en lien dans l'en-tête.
  'maquettes',
  // SKILL-214 : la nature d'une alerte (`alerte` / `regle`), facultative ;
  // absente, elle se déduit de `voies` (`natureAlerte`).
  'nature',
  // SKILL-169 : rattachement facultatif du plan à une possibilité (un id).
  // Limite assumée : `CLES_PLAN` est global, une `possibilite` posée par erreur
  // dans une voie n'est plus signalée « clé inconnue » (même limite que `texte`).
  'possibilite',
  'replan',
  'sujet',
  // SKILL-163 (D4) : une alerte est une chaîne ou `{ texte, voies }`.
  'texte',
  'tickets',
  'titre',
  'vagues',
  'voies',
]);

/** La commande d'annulation d'un geste d'écriture (SKILL-163, D1). */
export const ANNULATION = '/suivi --annuler';

/**
 * Le constat d'une promotion dont la `.prev` a disparu en cours de geste : ni
 * mouvements calculables, ni annulation possible. Même libellé côté gabarit
 * (`page.html`, bandeau `modification`).
 */
const PREV_PERDUE = 'copie précédente introuvable ou illisible';

export const FAIT = '✔';
export const EN_COURS = '▶';
export const A_FAIRE = '○';

const STATUTS_FINIS = new Set(['merged', 'shipped']);

/**
 * Format de `git log` consommé par `ticketsNes` : chaque commit ouvre par un
 * séparateur d'enregistrement (0x1E), le SHA court, un séparateur d'unité
 * (0x1F) et le sujet ; `--name-only` ajoute ensuite les fichiers, un par ligne.
 */
export const FORMAT_GIT_LOG = '%x1e%h%x1f%s';

/** Motif d'un id de ticket (`NAV-13`, `DECK-VERSION-WIZARD-20`). */
const MOTIF_ID = /[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d+/g;

/** SKILL-262 : une chaîne qui EST un id, rien d'autre (`MOTIF_ID` ancré). */
const ID_NU = new RegExp(`^${MOTIF_ID.source}$`);

// ---------------------------------------------------------------------------
// Plan
// ---------------------------------------------------------------------------

function estTableau(v) {
  return Array.isArray(v);
}

function collecterClesInconnues(valeur, ou, acc) {
  if (Array.isArray(valeur)) {
    for (const v of valeur) collecterClesInconnues(v, ou, acc);
    return acc;
  }
  if (valeur && typeof valeur === 'object') {
    const ici = typeof valeur.id === 'string' ? valeur.id : ou;
    for (const [cle, sous] of Object.entries(valeur)) {
      if (!CLES_PLAN.has(cle)) acc.push(`clé inconnue \`${cle}\` (${ici}) — tolérée, ignorée`);
      collecterClesInconnues(sous, ici, acc);
    }
  }
  return acc;
}

/**
 * Parse et valide un plan. Rend `{ plan, avertissements }` ; lève une `Error`
 * dont le message nomme la clé ou l'id fautif. Une clé hors `CLES_PLAN` n'est
 * jamais bloquante : elle produit un avertissement.
 */
export function lirePlan(texte) {
  let plan;
  try {
    plan = JSON.parse(texte);
  } catch (err) {
    throw new Error(`plan illisible : ${err.message}`);
  }
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) {
    throw new Error('plan illisible : un objet JSON est attendu');
  }
  if (typeof plan.sujet !== 'string' || plan.sujet.trim() === '') {
    throw new Error('plan invalide : clé `sujet` absente ou vide');
  }
  if (!estTableau(plan.vagues)) {
    throw new Error('plan invalide : clé `vagues` absente (un tableau est attendu)');
  }
  const idsVagues = new Set();
  const idsVoies = new Set();
  plan.vagues.forEach((vague, i) => {
    if (!vague || typeof vague.id !== 'string' || vague.id === '') {
      throw new Error(`plan invalide : vague n° ${i + 1} — clé \`id\` absente`);
    }
    if (!estTableau(vague.voies)) {
      throw new Error(`plan invalide : vague ${vague.id} — clé \`voies\` absente (un tableau est attendu)`);
    }
    idsVagues.add(vague.id);
    vague.voies.forEach((voie, j) => {
      if (!voie || typeof voie.id !== 'string' || voie.id === '') {
        throw new Error(`plan invalide : vague ${vague.id}, voie n° ${j + 1} — clé \`id\` absente`);
      }
      if (!estTableau(voie.tickets) && !estTableau(voie.etapes)) {
        throw new Error(`plan invalide : voie ${voie.id} — ni \`tickets\` ni \`etapes\``);
      }
      idsVoies.add(voie.id);
    });
  });
  for (const vague of plan.vagues) {
    if (vague.apres === undefined) continue;
    if (!estTableau(vague.apres)) {
      throw new Error(`plan invalide : vague ${vague.id} — \`apres\` doit être un tableau`);
    }
    for (const id of vague.apres) {
      if (!idsVagues.has(id) && !idsVoies.has(id)) {
        throw new Error(`plan invalide : vague ${vague.id} — \`apres\` cite « ${id} », ni vague ni voie du plan`);
      }
    }
  }
  validerGestes(plan.gestesHumains);
  validerAlertes(plan.alertes, idsVoies);
  validerAMaturer(plan);
  const avertissements = collecterClesInconnues(plan, 'plan', []);
  // SKILL-169 : une `possibilite` invalide n'est jamais une `Error` — le plan
  // continue de se rendre et de se fermer ; seul `verdict` la refuse.
  if (Object.prototype.hasOwnProperty.call(plan, 'possibilite') && possibiliteDuPlan(plan) === null) {
    avertissements.push('clé `possibilite` invalide — ignorée');
  }
  // SKILL-207 : `maquettes` est décorative, même régime que `possibilite` —
  // jamais une `Error`, un avertissement par défaut constaté. `lirePlan` reste
  // pur : la présence du fichier se constate au rendu (`preparerRendu`).
  avertissements.push(...maquettesDuPlan(plan).invalides);
  return { plan, avertissements };
}

/**
 * Garde de chemin partagée (SKILL-207, extraite de `configPossibilites`) :
 * `null` si `brut` est relatif et reste dans le dépôt ; sinon `'absolu'`
 * (absolu pour `path.posix`, pour `path.win32` — UNC compris — ou préfixé d'une
 * lettre de lecteur, `C:x` compris : refus si L'UN QUELCONQUE est vrai) ou
 * `'sort du dépôt'` (normalisé, il vaut `..` ou commence par `../`).
 */
export function cheminHorsDepot(brut) {
  if (path.posix.isAbsolute(brut) || path.win32.isAbsolute(brut) || /^[A-Za-z]:/.test(brut)) return 'absolu';
  const normalise = path.posix.normalize(brut.replace(/\\/g, '/'));
  if (normalise === '..' || normalise.startsWith('../')) return 'sort du dépôt';
  return null;
}

/**
 * Les maquettes du plan (SKILL-207), fonction pure : `{ valides, invalides }`.
 * `valides` — `{ titre, chemin }` rognés, dans l'ordre du plan ; `invalides` —
 * une chaîne `maquette invalide : <motif>` par défaut constaté. Une entrée
 * invalide n'est jamais rendue ; un titre (rogné) déjà porté par une entrée
 * VALIDE est en double, et seule la première occurrence est gardée.
 */
export function maquettesDuPlan(plan) {
  const out = { valides: [], invalides: [] };
  if (!plan || !Object.prototype.hasOwnProperty.call(plan, 'maquettes')) return out;
  const brutes = plan.maquettes;
  if (!estTableau(brutes)) {
    out.invalides.push('maquette invalide : clé `maquettes` invalide');
    return out;
  }
  const vus = new Set();
  brutes.forEach((e, i) => {
    const n = `n° ${i + 1}`;
    const forme =
      e && typeof e === 'object' && !estTableau(e) &&
      typeof e.titre === 'string' && e.titre.trim() !== '' &&
      typeof e.chemin === 'string' && e.chemin.trim() !== '';
    if (!forme) {
      out.invalides.push(`maquette invalide : ${n}`);
      return;
    }
    const titre = e.titre.trim();
    const chemin = e.chemin.trim();
    const hors = cheminHorsDepot(chemin);
    if (hors !== null) {
      out.invalides.push(`maquette invalide : ${n} — « ${chemin} » ${hors}`);
      return;
    }
    // Clé d'unicité : le titre ROGNÉ (`page` et `page ` sont le même titre).
    const cle = titre;
    if (vus.has(cle)) {
      out.invalides.push(`maquette invalide : ${n} — titre « ${titre} » en double`);
      return;
    }
    vus.add(cle);
    out.valides.push({ titre, chemin });
  });
  return out;
}

/**
 * La `possibilite` du plan, ROGNÉE, si c'est une chaîne non vide une fois
 * rognée ; sinon `null` (SKILL-169). Validée et rendue sous la même forme : un
 * `"COMBO "` vaut `COMBO` partout (`fermer`, `verdict`), jamais un id qu'aucun
 * `id:` ne porte.
 */
function possibiliteDuPlan(plan) {
  const v = plan ? plan.possibilite : undefined;
  if (typeof v !== 'string') return null;
  const id = v.trim();
  return id !== '' ? id : null;
}

/** SKILL-214 : le vocabulaire fermé de `nature` et de `gravite` d'une alerte. */
const NATURES = ['alerte', 'regle'];
const GRAVITES = ['haute', 'normale'];

/**
 * SKILL-214 : `gestesHumains` est absent ou un tableau ; un geste humain est une
 * chaîne (état non dit), ou un objet `{ id, texte }` — `id` chaîne non vide,
 * UNIQUE parmi les gestes du plan ; `texte` chaîne non vide. Toute autre forme
 * lève une `Error` qui nomme le geste (son rang, et son texte quand il y en a
 * un) — même régime que `validerAlertes`. Un `id` de geste peut coïncider avec
 * un id de voie ou de vague : ses drapeaux (`--geste-fait`) sont distincts de
 * `--fait`.
 */
function validerGestes(gestes) {
  if (gestes === undefined) return;
  if (!estTableau(gestes)) throw new Error('plan invalide : `gestesHumains` doit être un tableau');
  const vus = new Set();
  gestes.forEach((g, i) => {
    const nom = `geste humain n° ${i + 1}`;
    if (typeof g === 'string') return;
    if (!g || typeof g !== 'object' || estTableau(g)) {
      throw new Error(`plan invalide : ${nom} — une chaîne ou un objet \`{ id, texte }\` est attendu`);
    }
    const cite = typeof g.texte === 'string' && g.texte.trim() !== '' ? ` (« ${g.texte.slice(0, 60)} »)` : '';
    if (typeof g.id !== 'string' || g.id.trim() === '') {
      throw new Error(`plan invalide : ${nom}${cite} — \`id\` absent ou vide`);
    }
    if (typeof g.texte !== 'string' || g.texte.trim() === '') {
      throw new Error(`plan invalide : ${nom} (${g.id}) — \`texte\` absent ou vide`);
    }
    if (vus.has(g.id)) {
      throw new Error(`plan invalide : ${nom}${cite} — \`id\` « ${g.id} » déjà porté par un autre geste`);
    }
    vus.add(g.id);
  });
}

/** SKILL-214 : les gestes objets du plan, `id` → `texte` (un geste en chaîne n'a pas d'id). */
function gestesObjets(plan) {
  const m = new Map();
  for (const g of plan.gestesHumains || []) {
    if (g && typeof g === 'object') m.set(g.id, g.texte);
  }
  return m;
}

/**
 * SKILL-214 : la nature RÉSOLUE d'une alerte — explicite, sinon déduite :
 * `voies` non vide → `alerte`, sinon `regle`. Une chaîne est une règle.
 */
function natureAlerte(a) {
  if (!a || typeof a !== 'object') return 'regle';
  if (a.nature !== undefined) return a.nature;
  return estTableau(a.voies) && a.voies.length > 0 ? 'alerte' : 'regle';
}

/**
 * D4 de SKILL-163, étendue par SKILL-214 : une alerte est une chaîne non vide,
 * ou un objet `{ texte, voies?, nature?, gravite? }` — `texte` chaîne non vide ;
 * `voies`, présent, cite au moins une VOIE du plan ; `nature` dans `NATURES`,
 * `gravite` dans `GRAVITES` ; une `gravite` sur une règle (nature explicite OU
 * déduite) est refusée : une règle se consulte, elle n'a pas de gravité (P10).
 * Toute autre forme lève une `Error` qui nomme l'alerte (son rang, et son texte
 * quand il y en a un) — même régime que `apres`.
 */
function validerAlertes(alertes, idsVoies) {
  if (alertes === undefined) return;
  if (!estTableau(alertes)) throw new Error('plan invalide : `alertes` doit être un tableau');
  alertes.forEach((a, i) => {
    const nom = `alerte n° ${i + 1}`;
    if (typeof a === 'string') {
      if (a.trim() === '') throw new Error(`plan invalide : ${nom} — chaîne vide`);
      return;
    }
    if (!a || typeof a !== 'object' || estTableau(a)) {
      throw new Error(`plan invalide : ${nom} — une chaîne ou un objet \`{ texte, voies }\` est attendu`);
    }
    const cite = typeof a.texte === 'string' && a.texte.trim() !== '' ? ` (« ${a.texte.slice(0, 60)} »)` : '';
    if (typeof a.texte !== 'string' || a.texte.trim() === '') {
      throw new Error(`plan invalide : ${nom} — \`texte\` absent ou vide`);
    }
    if (a.voies !== undefined) {
      if (!estTableau(a.voies) || a.voies.length === 0) {
        throw new Error(`plan invalide : ${nom}${cite} — \`voies\` doit citer au moins une voie`);
      }
      for (const id of a.voies) {
        if (!idsVoies.has(id)) {
          throw new Error(`plan invalide : ${nom}${cite} — \`voies\` cite « ${id} », qui n'est pas une voie du plan`);
        }
      }
    }
    if (a.nature !== undefined && !NATURES.includes(a.nature)) {
      throw new Error(`plan invalide : ${nom}${cite} — \`nature\` « ${a.nature} » inconnue (attendu : ${NATURES.join(', ')})`);
    }
    if (a.gravite !== undefined) {
      if (!GRAVITES.includes(a.gravite)) {
        throw new Error(`plan invalide : ${nom}${cite} — \`gravite\` « ${a.gravite} » inconnue (attendu : ${GRAVITES.join(', ')})`);
      }
      if (natureAlerte(a) === 'regle') {
        throw new Error(
          `plan invalide : ${nom}${cite} — \`gravite\` sur une règle : une règle se consulte, elle n'a pas de gravité ; ` +
            `écris \`"nature": "alerte"\` si elle demande une action`
        );
      }
    }
  });
}

/**
 * Une alerte normalisée pour la page : `{ texte, voies, nature, gravite }` —
 * `voies: []` pour une chaîne ou sans la clé, `nature` toujours résolue
 * (`natureAlerte`), `gravite` la valeur ou `null` (SKILL-214).
 */
function normaliserAlerte(a) {
  if (typeof a === 'string') return { texte: a, voies: [], nature: 'regle', gravite: null };
  return { texte: a.texte, voies: [...(a.voies || [])], nature: natureAlerte(a), gravite: a.gravite ?? null };
}

/**
 * SKILL-214 : un geste pour la page, `{ texte, id, fait }` — `id` celui du geste
 * objet, `null` pour une chaîne ; `fait` `true` si la paire (`id`, `texte`) est
 * dans `gestesFaits`, `false` pour un autre geste objet, `null` pour une chaîne
 * (état non dit).
 */
function normaliserGeste(g, gestesFaits) {
  if (typeof g === 'string') return { texte: g, id: null, fait: null };
  return { texte: g.texte, id: g.id, fait: gestesFaits.some((p) => p.id === g.id && p.texte === g.texte) };
}

/**
 * SKILL-214 : `gestesFaits` du rendu — (paires précédentes dont l'`id` désigne
 * ENCORE un geste objet du plan de même `texte`, moins `pasFait`) ∪ (`fait`,
 * chaque id pris avec le `texte` courant de son geste), ordre de première
 * apparition. La paire, pas l'id seul : un geste neuf qui reprendrait l'id d'un
 * geste retiré n'hérite pas de son état. Limite assumée : corriger le texte
 * d'un geste fait le rend non fait — à redéclarer.
 */
function majGestesFaits(precedents, gestes, { fait = [], pasFait = [] } = {}) {
  const out = [];
  const vus = new Set();
  const ajouter = (id, texte) => {
    if (vus.has(id)) return;
    vus.add(id);
    out.push({ id, texte });
  };
  for (const p of precedents) {
    if (gestes.get(p.id) === p.texte && !pasFait.includes(p.id)) ajouter(p.id, p.texte);
  }
  for (const id of fait) {
    if (gestes.has(id)) ajouter(id, gestes.get(id));
  }
  return out;
}

/**
 * SKILL-262 (D1) : `aMaturer` est absent ou un tableau dont chaque entrée est
 * une chaîne ÉGALE à un id (`ID_NU`) — toute autre forme lève une `Error` qui
 * nomme `aMaturer`. Un id a un seul domicile dans le plan : une voie,
 * `horsVagues` (un id qu'une entrée y cite) ou `aMaturer` (une seule fois) ;
 * sinon une `Error` qui nomme l'id.
 */
function validerAMaturer(plan) {
  const liste = plan.aMaturer;
  if (liste === undefined) return;
  if (!estTableau(liste)) throw new Error('plan invalide : `aMaturer` doit être un tableau d\'ids');
  liste.forEach((id, i) => {
    if (typeof id !== 'string' || !ID_NU.test(id)) {
      throw new Error(`plan invalide : \`aMaturer\`, entrée n° ${i + 1} — un id nu est attendu (« NAV-60 »), rien d'autre`);
    }
  });
  const ailleurs = new Map();
  for (const vague of plan.vagues) {
    for (const voie of vague.voies) {
      for (const t of voie.tickets || []) ailleurs.set(t, `la voie ${voie.id}`);
    }
  }
  for (const entree of plan.horsVagues || []) {
    for (const m of String(entree).matchAll(MOTIF_ID)) if (!ailleurs.has(m[0])) ailleurs.set(m[0], '`horsVagues`');
  }
  const vus = new Set();
  for (const id of liste) {
    if (ailleurs.has(id)) {
      throw new Error(`plan invalide : ${id} est dans \`aMaturer\` et dans ${ailleurs.get(id)} — un id n'a qu'un domicile`);
    }
    if (vus.has(id)) throw new Error(`plan invalide : ${id} est deux fois dans \`aMaturer\``);
    vus.add(id);
  }
}

/**
 * Les ids de ticket du plan : ceux des voies, ceux cités dans `horsVagues`, et
 * (SKILL-262) ceux de `aMaturer` — une entrée de `aMaturer` est AU plan : elle
 * sort de `enAttente`, `--escalade` l'accepte, ses transitions sont
 * rapportées et un ticket né d'un commit qui la cite est rattaché.
 */
export function idsDuPlan(plan) {
  const ids = new Set();
  for (const vague of plan.vagues || []) {
    for (const voie of vague.voies || []) {
      for (const t of voie.tickets || []) ids.add(t);
    }
  }
  for (const entree of plan.horsVagues || []) {
    for (const m of String(entree).matchAll(MOTIF_ID)) ids.add(m[0]);
  }
  for (const id of plan.aMaturer || []) ids.add(id);
  return ids;
}

/**
 * SKILL-215 — le prédicat de P7 (`rules/page-plan-suivi.md`), calculé comme la
 * page le calcule (`page.html`, « session à vérifier ») : les ids cités par le
 * libellé (`MOTIF_ID`), dédupliqués dans l'ordre d'apparition, privés des
 * `tickets` de la voie. Non vide → la session est à vérifier. Un libellé sans
 * id ne l'est jamais ; une voie sans `tickets` n'en exclut aucun.
 */
export function etrangersALaVoie(libelle, tickets) {
  const voie = new Set(tickets || []);
  const cites = [...new Set(String(libelle).match(MOTIF_ID) || [])];
  return cites.filter((id) => !voie.has(id));
}

function toutesLesVoies(plan) {
  return plan.vagues.flatMap((vague) => vague.voies.map((voie) => ({ vague, voie })));
}

/**
 * SKILL-231 : pour chaque vague, l'ensemble des vagues qu'elle attend, DIRECTEMENT
 * ou par transitivité. Un id d'`apres` se résout d'abord comme vague, sinon comme
 * voie (celle de sa vague) — la même lecture que `satisfait` de `deriverEtat`.
 * Sert à refuser un `--recouvre` qui ferait attendre une voie par la voie qui
 * l'attend déjà (interblocage).
 */
function vaguesAttendues(plan) {
  const idsVagues = new Set(plan.vagues.map((vg) => vg.id));
  const vagueDeVoie = new Map(toutesLesVoies(plan).map(({ vague, voie }) => [voie.id, vague.id]));
  const directes = new Map(
    plan.vagues.map((vg) => [
      vg.id,
      (vg.apres || []).map((id) => (idsVagues.has(id) ? id : vagueDeVoie.get(id))).filter((id) => id !== undefined),
    ])
  );
  const atteintes = new Map();
  for (const vg of plan.vagues) {
    const vus = new Set();
    const pile = [...directes.get(vg.id)];
    while (pile.length > 0) {
      const id = pile.pop();
      if (vus.has(id)) continue;
      vus.add(id);
      pile.push(...(directes.get(id) || []));
    }
    atteintes.set(vg.id, vus);
  }
  return atteintes;
}

// ---------------------------------------------------------------------------
// Page précédente
// ---------------------------------------------------------------------------

const BLOC_DONNEES = /<script type="application\/json" id="donnees-suivi">([\s\S]*?)<\/script>/;

/** Les données embarquées d'une page (ou de l'index), ou `null`. */
export function lireDonnees(html) {
  if (typeof html !== 'string') return null;
  const m = html.match(BLOC_DONNEES);
  if (!m || m[1].trim() === '') return null;
  try {
    return JSON.parse(m[1]);
  } catch {
    return null;
  }
}

/**
 * L'état du dernier rendu, lu dans sa page : `sha` (attribut `data-sha`, le même
 * motif que les pages de SKILL-118) et, si présentes, les données reportées.
 * Page absente ou sans `data-sha` → `null`.
 */
export function lireEtatPrecedent(html) {
  if (typeof html !== 'string' || html === '') return null;
  const m = html.match(/data-sha="([0-9a-f]{4,40})"/);
  if (!m) return null;
  const d = lireDonnees(html) || {};
  return {
    sha: m[1],
    borne: typeof d.borne === 'string' && d.borne !== '' ? d.borne : null,
    enAttente: Array.isArray(d.enAttente) ? d.enAttente : [],
    faites: Array.isArray(d.faites) ? d.faites : [],
    ecartes: Array.isArray(d.ecartes) ? d.ecartes.filter((id) => typeof id === 'string') : [],
    // SKILL-213 : l'ensemble de référence de `devenusLancables` et les dates de
    // transition déjà lues. Absents (page d'avant le ticket) → `null` / `{}`.
    lancables: listeDIds(d.lancables),
    lancablesBorne: listeDIds(d.lancablesBorne),
    datesWip: tableDeDates(d.datesWip),
    datesFin: tableDeDates(d.datesFin),
    // SKILL-214 : les gestes déclarés faits, en paires `{ id, texte }`. Absent
    // (page d'avant le ticket) → `[]`.
    gestesFaits: pairesDeGestes(d.gestesFaits),
    // SKILL-231 : les voies arrêtées sur escalade, celles dont la disjonction est
    // à refaire, et les recouvrements `{ voie, concurrentes }`. Absents (page
    // d'avant le ticket) ou mal typés → `[]`.
    escaladees: listeDIds(d.escaladees) ?? [],
    aRevoir: listeDIds(d.aRevoir) ?? [],
    recouvrements: pairesDeRecouvrement(d.recouvrements),
  };
}

/**
 * SKILL-231 : `[{ voie, concurrentes }]` tel que lu dans une page — une entrée
 * dont `voie` n'est pas une chaîne est écartée, les concurrentes non chaînes
 * aussi, une entrée sans concurrente reste vide (le rendu l'élague) ; absent ou
 * mauvais type → `[]`.
 */
function pairesDeRecouvrement(v) {
  if (!Array.isArray(v)) return [];
  return v
    .filter((p) => p && typeof p === 'object' && typeof p.voie === 'string' && Array.isArray(p.concurrentes))
    .map((p) => ({ voie: p.voie, concurrentes: p.concurrentes.filter((c) => typeof c === 'string') }));
}

/**
 * SKILL-214 : `[{ id, texte }]` tel que lu dans une page — une entrée dont `id`
 * ou `texte` n'est pas une chaîne est écartée ; absent ou mauvais type → `[]`.
 */
function pairesDeGestes(v) {
  if (!Array.isArray(v)) return [];
  return v
    .filter((p) => p && typeof p === 'object' && typeof p.id === 'string' && typeof p.texte === 'string')
    .map((p) => ({ id: p.id, texte: p.texte }));
}

/** Un tableau de chaînes tel que lu dans une page, ou `null` (absent, mauvais type). */
function listeDIds(v) {
  return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : null;
}

/** `{ <id>: <iso|null> }` tel que lu dans une page ; absent ou mauvais type → `{}`. */
function tableDeDates(v) {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return {};
  const out = {};
  for (const [id, date] of Object.entries(v)) {
    if (date === null || typeof date === 'string') out[id] = date;
  }
  return out;
}

function memeCommit(a, b) {
  if (!a || !b) return false;
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  return x.startsWith(y) || y.startsWith(x);
}

/**
 * Règle de stabilité (D2) : si `HEAD` n'a pas bougé depuis le rendu précédent,
 * on réutilise SA borne — deux rendus sans commit entre eux rendent donc la
 * même ligne ; sinon la borne est le SHA du rendu précédent.
 */
export function bornePour(etatPrecedent, head) {
  if (!etatPrecedent || !etatPrecedent.sha) return null;
  if (memeCommit(etatPrecedent.sha, head)) return etatPrecedent.borne || null;
  return etatPrecedent.sha;
}

// ---------------------------------------------------------------------------
// Dérivation de l'état
// ---------------------------------------------------------------------------

/**
 * Une seule lecture du backlog : `id → { statut, titre, fichier }` (SKILL-163
 * étend la lecture au `title`, SKILL-213 au `file`, sans second parse), ou `null`
 * sans backlog lisible.
 */
function ticketsDe(backlog) {
  if (!backlog) return null;
  const tickets = Array.isArray(backlog) ? backlog : backlog.tickets;
  if (!Array.isArray(tickets)) return null;
  const m = new Map();
  for (const t of tickets) {
    if (t && typeof t.id === 'string') {
      // SKILL-213 : `fichier` = le `file` du ticket, relatif à la racine de main
      // (jamais composé depuis l'id : des dépôts rangent leurs specs ailleurs que
      // `specs/<id>.md`), lu au même passage que `status` et `title`.
      m.set(t.id, {
        statut: t.status ?? null,
        titre: typeof t.title === 'string' ? t.title : null,
        fichier: typeof t.file === 'string' ? t.file : null,
      });
    }
  }
  return m;
}

function statutsDe(backlog) {
  const index = ticketsDe(backlog);
  if (!index) return null;
  return new Map([...index].map(([id, t]) => [id, t.statut]));
}

/** Statuts qui ont leur place dans une commande `/sdd-run-lot` (D2 de SKILL-163). */
const STATUTS_LANCABLES = new Set(['todo', 'maturing']);

/**
 * La commande copiable d'une voie (D2 de SKILL-163) : les ids de ses tickets,
 * dans l'ordre, dont le statut est `todo` ou `maturing` — liste BLANCHE :
 * `merged`, `shipped`, `wont`, `parked`, `wip`, un id absent du backlog
 * (statut `null`) et tout statut hors du cycle connu sont exclus. `null` si
 * aucun id ne reste, pour une voie humaine, et en plan sans états.
 */
function commandeDe(voieRendue, sansEtats) {
  if (sansEtats || voieRendue.humain) return null;
  const ids = voieRendue.tickets.filter((t) => STATUTS_LANCABLES.has(t.statut)).map((t) => t.id);
  return ids.length > 0 ? `/sdd-run-lot ${ids.join(' ')}` : null;
}

/**
 * SKILL-231 — au plus 3 voies ACTIVES à la fois, par plan : chaque `/send`
 * délégué tient le verrou de `main` 10 à 25 min, et au-delà la file grossit plus
 * vite qu'elle ne se vide (specs/skill-231.md, § Problème).
 */
export const VOIES_ACTIVES_MAX = 3;

/**
 * SKILL-231 — les raisons d'une commande inactive, dans leur ORDRE DE PRIORITÉ :
 * la première qui s'applique gagne. Une table, pas une chaîne de `if` : l'ordre
 * écrit dans `commands/suivi.md` (§ Étape 4, « Ordre des raisons ») est celui de
 * `ORDRE_RAISONS`, gardé par `suivi-shape-coherence.test.js` (S49) — réordonner
 * cette table réordonne ce que le test compare.
 * `ctx` : `{ v, arretees, attenteDe, aRevoir, attendues, bridees, occupantes }`.
 */
const RAISONS = [
  {
    cle: 'escalade',
    texte: ({ v, arretees }) => (arretees.has(v.id) ? `escalade ouverte sur ${arretees.get(v.id).join(', ')} — à arbitrer` : null),
  },
  {
    cle: 'wip',
    texte: ({ v }) => {
      const enCours = v.tickets.filter((t) => t.statut === 'wip').map((t) => t.id);
      return enCours.length > 0 ? `${enCours.join(', ')} en cours — la suite attend` : null;
    },
  },
  {
    cle: 'conversation',
    texte: ({ v }) => (v.conversations.length > 0 ? `conversation « ${v.conversations.join(' », « ')} » en cours` : null),
  },
  {
    cle: 'vague bloquée',
    texte: ({ v, attenteDe }) => (attenteDe.get(v.vague).length > 0 ? `attend ${attenteDe.get(v.vague).join(', ')}` : null),
  },
  {
    cle: 'disjonction à refaire',
    texte: ({ v, aRevoir }) => (aRevoir.has(v.id) ? 're-maturée après escalade — disjonction à refaire' : null),
  },
  {
    cle: 'recouvrement',
    texte: ({ v, attendues }) => {
      const a = attendues.get(v.id) || [];
      return a.length > 0 ? `attend ${a.join(', ')} (recouvrement après re-maturation)` : null;
    },
  },
  {
    cle: "en attente d'une voie libre",
    texte: ({ v, bridees, occupantes }) =>
      bridees.has(v.id)
        ? `en attente d'une voie libre (${occupantes.length > 0 ? occupantes.join(', ') : 'aucune'} en cours, au plus ${VOIES_ACTIVES_MAX})`
        : null,
  },
];

/** L'ordre de priorité des raisons, tel que `deriverEtat` l'applique (A85, S49). */
export const ORDRE_RAISONS = RAISONS.map((r) => r.cle);

/**
 * SKILL-262 (D5, D6) : les entrées de `aMaturer` (enrichies) qui retiennent le
 * plan — ni livrées, ni `wont`, ni `parked`. Sans états (`statut` à `null`),
 * toute entrée retient. Le compteur de la page applique la même règle.
 */
function aMaturerRetenus(aMaturer) {
  return aMaturer.filter((e) => !STATUTS_FINIS.has(e.statut) && e.statut !== 'wont' && e.statut !== 'parked');
}

/** Les ids de `liste` qui sont des voies du plan, dédupliqués, dans l'ordre reçu. */
function voiesDuPlan(liste, dansPlan) {
  return [...new Set(liste)].filter((id) => dansPlan.has(id));
}

/**
 * Règles de D2. `backlog` : tableau de tickets (`{ id, status }`), objet
 * `{ tickets }`, ou `null` (pas de `backlog.json` → rendu sans états).
 * `conversations` : `[{ voie, libelle }]`. `faites` : ids de voies déclarées faites.
 *
 * SKILL-231 — l'état de l'escalade et de la disjonction entre par :
 * `escalationsLues` (l'agent atteste avoir lu `escalations` pour ce rendu),
 * `escalades` (les tickets du plan qui y figurent), `escaladeesPrec` /
 * `aRevoirPrec` / `recouvrementsPrec` (l'état reporté par la page précédente),
 * `disjoint` (voies à lever) et `recouvre` (`[{ voie, concurrente }]`). Elle
 * sort par `escaladees`, `aRevoir` et `recouvrements`.
 */
export function deriverEtat({
  plan,
  backlog,
  conversations = [],
  faites = [],
  escalationsLues = false,
  escalades = [],
  escaladeesPrec = [],
  aRevoirPrec = [],
  recouvrementsPrec = [],
  disjoint = [],
  recouvre = [],
}) {
  const index = ticketsDe(backlog);
  const sansEtats = index === null;
  const declarees = new Set(faites);
  const derives = [];
  const vus = new Set();
  const lire = (id) => (sansEtats || !index.has(id) ? { statut: null, titre: null, fichier: null } : index.get(id));

  const voies = toutesLesVoies(plan).map(({ vague, voie }) => {
    const tickets = (voie.tickets || []).map((id) => {
      if (!sansEtats && !index.has(id) && !vus.has(id)) {
        derives.push(`${id} absent du backlog de main`);
        vus.add(id);
      }
      const { statut, titre, fichier } = lire(id);
      return { id, statut, titre, fichier };
    });
    const convs = conversations.filter((c) => c.voie === voie.id).map((c) => c.libelle);
    const aDesEtapes = estTableau(voie.etapes) && voie.etapes.length > 0;
    const ticketsConnus = !sansEtats || tickets.length === 0;
    const ticketsFinis = tickets.every((t) => STATUTS_FINIS.has(t.statut));
    const fini = ticketsConnus && ticketsFinis && (!aDesEtapes || declarees.has(voie.id)) &&
      (tickets.length > 0 || declarees.has(voie.id));
    let marqueur;
    if (fini) marqueur = FAIT;
    else if (convs.length > 0 || tickets.some((t) => t.statut === 'wip')) marqueur = EN_COURS;
    else if (!ticketsConnus) marqueur = null;
    else marqueur = A_FAIRE;
    return {
      id: voie.id,
      vague: vague.id,
      titre: voie.titre ?? '',
      humain: voie.humain === true,
      marqueur,
      tickets,
      etapes: voie.etapes || [],
      fichiers: voie.fichiers || [],
      conversations: convs,
    };
  });

  const parVoie = new Map(voies.map((v) => [v.id, v]));
  const voiesDeVague = new Map(plan.vagues.map((vg) => [vg.id, vg.voies.map((x) => parVoie.get(x.id))]));
  const satisfait = (id) => {
    if (voiesDeVague.has(id)) return voiesDeVague.get(id).every((v) => v.marqueur === FAIT);
    const v = parVoie.get(id);
    return Boolean(v) && v.marqueur === FAIT;
  };

  const vagues = plan.vagues.map((vg) => {
    const siennes = voiesDeVague.get(vg.id);
    // D3 de SKILL-163 : `attend` = ids de `apres` non satisfaits, dans l'ordre
    // où `apres` les cite ; `etat`, première règle qui s'applique.
    const attend = (vg.apres || []).filter((id) => !satisfait(id));
    const faite = siennes.length > 0 && siennes.every((v) => v.marqueur === FAIT);
    let ticketsFaits = null;
    let ticketsTotal = null;
    if (!sansEtats) {
      // Tickets uniques DE CETTE VAGUE : un ticket présent dans deux vagues
      // compte dans chacune (la barre segmentée n'additionne pas au score).
      const uniques = new Map();
      for (const v of siennes) for (const t of v.tickets) uniques.set(t.id, t.statut);
      ticketsTotal = uniques.size;
      ticketsFaits = [...uniques.values()].filter((s) => STATUTS_FINIS.has(s)).length;
    }
    return {
      id: vg.id,
      titre: vg.titre ?? '',
      apres: vg.apres || [],
      debloquee: attend.length === 0,
      attend,
      etat: faite ? 'faite' : attend.length > 0 ? 'bloquee' : 'ouverte',
      faites: siennes.filter((v) => v.marqueur === FAIT).length,
      total: siennes.length,
      ticketsFaits,
      ticketsTotal,
    };
  });
  const debloquee = new Map(vagues.map((vg) => [vg.id, vg.debloquee]));
  const attenteDe = new Map(vagues.map((vg) => [vg.id, vg.attend]));

  // SKILL-231 — escalade et disjonction (Portée 2 et 3). Une voie NON `✔` dont un
  // ticket est passé en `--escalade` est ARRÊTÉE sur escalade ; ces voies ne
  // comptent pas parmi les actives. `escaladees` n'est recalculée que si l'agent
  // atteste avoir lu `escalations` pour ce rendu : sans cela elle est reportée
  // telle quelle, et aucune voie n'entre en `aRevoir` — un succès ne se déduit
  // pas d'une absence (le principe de `--pull-ok`).
  const dansPlan = new Set(voies.map((v) => v.id));
  const escaladeesAvant = voiesDuPlan(escaladeesPrec, dansPlan);
  const idsEscalade = new Set(escalationsLues ? escalades : []);
  const arretees = new Map();
  for (const v of voies) {
    if (v.marqueur === FAIT) continue;
    const ids = v.tickets.map((t) => t.id).filter((id) => idsEscalade.has(id));
    if (ids.length > 0) arretees.set(v.id, ids);
    // Sans `--escalations-lues`, `escaladees` est reportée telle quelle ET ses voies
    // restent arrêtées (elle EST « les voies arrêtées sur escalade ») : le rendu ne
    // sait pas quel ticket porte l'escalade, la raison nomme donc les tickets non
    // finis de la voie.
    else if (!escalationsLues && escaladeesAvant.includes(v.id)) {
      const ouverts = v.tickets.filter((t) => !STATUTS_FINIS.has(t.statut)).map((t) => t.id);
      arretees.set(v.id, ouverts.length > 0 ? ouverts : v.tickets.map((t) => t.id));
    }
  }
  const escaladees = escalationsLues ? [...arretees.keys()] : escaladeesAvant;
  const aRevoir = new Set(voiesDuPlan(aRevoirPrec, dansPlan));
  if (escalationsLues) {
    for (const id of escaladeesAvant) {
      if (!arretees.has(id) && parVoie.get(id).marqueur !== FAIT) aRevoir.add(id);
    }
  }
  const recouvrements = new Map();
  for (const { voie, concurrentes } of recouvrementsPrec) {
    if (!dansPlan.has(voie) || parVoie.get(voie).marqueur === FAIT) continue;
    const gardees = voiesDuPlan(concurrentes, dansPlan).filter((id) => id !== voie);
    if (gardees.length > 0) recouvrements.set(voie, gardees);
  }
  // Les deux drapeaux qui lèvent l'état `aRevoir`, et seulement eux.
  for (const id of [...disjoint, ...recouvre.map((r) => r.voie)]) {
    if (!aRevoir.has(id)) {
      throw new Refus(`${id} : pas de disjonction à refaire — la voie n'est pas en \`aRevoir\` (--disjoint / --recouvre ne lèvent que cet état)`);
    }
  }
  for (const id of disjoint) {
    aRevoir.delete(id);
    recouvrements.delete(id);
  }
  const posees = new Map();
  for (const { voie, concurrente } of recouvre) posees.set(voie, [...new Set([...(posees.get(voie) || []), concurrente])]);
  for (const [voie, concurrentes] of posees) {
    aRevoir.delete(voie);
    recouvrements.set(voie, concurrentes);
  }
  for (const id of [...aRevoir]) if (parVoie.get(id).marqueur === FAIT) aRevoir.delete(id);
  // Les concurrentes qu'une voie attend encore : celles qui ne sont pas `✔`.
  const attendues = new Map();
  for (const [voie, concurrentes] of recouvrements) {
    attendues.set(voie, concurrentes.filter((id) => parVoie.get(id).marqueur !== FAIT));
  }
  // Interblocage : une voie qu'on vient de poser en attente de `c` ne doit pas être
  // atteinte depuis `c` — par un recouvrement (direct ou en chaîne, posé à ce rendu
  // ou à un précédent) ni par l'ordre des vagues (la voie attend alors la voie qui
  // l'attend). Un cycle de plus de deux voies ne serait levé par aucun drapeau.
  const vaguesDe = vaguesAttendues(plan);
  const atteignables = (depart) => {
    const vusV = new Set();
    const pile = [depart];
    while (pile.length > 0) {
      const id = pile.pop();
      if (vusV.has(id)) continue;
      vusV.add(id);
      pile.push(...(attendues.get(id) || []));
      for (const vg of vaguesDe.get(parVoie.get(id).vague)) {
        for (const w of voiesDeVague.get(vg)) if (w.marqueur !== FAIT) pile.push(w.id);
      }
    }
    return vusV;
  };
  for (const [voie, concurrentes] of posees) {
    for (const c of concurrentes) {
      if (parVoie.get(c).marqueur !== FAIT && atteignables(c).has(voie)) {
        throw new Refus(`--recouvre ${voie}=${c} : interblocage — ${c} attend, directement ou non, ${voie}`);
      }
    }
  }

  // D2 de SKILL-163 : la commande de chaque voie, active seulement si la voie
  // est libre — marqueur `○` dans une vague débloquée. SKILL-231 : et si elle
  // n'est ni arrêtée sur escalade, ni à revoir, ni en attente d'une concurrente.
  for (const v of voies) {
    v.commande = commandeDe(v, sansEtats);
    const libre = v.commande !== null && v.marqueur === A_FAIRE && debloquee.get(v.vague) === true;
    v.commandeActive = libre && !arretees.has(v.id) && !aRevoir.has(v.id) && (attendues.get(v.id) || []).length === 0;
    v.bridee = false;
    v.raison = null;
  }
  // SKILL-231 — la limite. Actives : non humaines, `▶`, pas arrêtées sur escalade.
  // Des voies lançables, seules les `places` premières (ordre du plan) le restent.
  const occupantes = voies.filter((v) => !v.humain && v.marqueur === EN_COURS && !arretees.has(v.id)).map((v) => v.id);
  const places = Math.max(0, VOIES_ACTIVES_MAX - occupantes.length);
  const bridees = new Set();
  for (const v of voies.filter((x) => x.commandeActive).slice(places)) {
    v.commandeActive = false;
    v.bridee = true;
    bridees.add(v.id);
  }
  const contexte = { arretees, attenteDe, aRevoir, attendues, bridees, occupantes };
  for (const v of voies) {
    if (v.commande !== null && !v.commandeActive) {
      v.raison = RAISONS.map((r) => r.texte({ v, ...contexte })).find((t) => t !== null) ?? null;
    }
  }

  // `horsVagues` enrichi (D3 de SKILL-163) : l'entrée telle qu'écrite, et le
  // statut / titre du ticket qu'elle cite (le premier id qu'elle porte — la
  // même lecture qu'`idsDuPlan`), `null` si aucun, absent, ou sans états.
  const horsVagues = (plan.horsVagues || []).map((entree) => {
    const texte = String(entree);
    const cite = texte.match(new RegExp(MOTIF_ID.source));
    const { statut, titre, fichier } = cite ? lire(cite[0]) : { statut: null, titre: null, fichier: null };
    return { id: texte, statut, titre, fichier };
  });
  // SKILL-262 : `aMaturer` enrichi, par la même lecture — l'entrée EST l'id.
  const aMaturer = (plan.aMaturer || []).map((id) => {
    const { statut, titre, fichier } = lire(id);
    return { id, statut, titre, fichier };
  });

  const maintenant = [];
  const puis = [];
  const fait = [];
  for (const v of voies) {
    if (v.marqueur === FAIT) fait.push(v.id);
    else if (debloquee.get(v.vague)) maintenant.push(v.id);
    else puis.push(v.id);
  }
  // SKILL-231 : les voies LANÇABLES après la limite, plus les voies humaines
  // libres — sinon la ligne d'état annoncerait des voies que « À lancer » ne
  // montre pas. Sans `backlog.json` aucune commande n'existe, la limite ne
  // s'applique pas : la règle d'avant (voies `○` des vagues débloquées) demeure.
  const voiesLibres = sansEtats
    ? maintenant.filter((id) => parVoie.get(id).marqueur === A_FAIRE).length
    : voies.filter((v) => v.commandeActive).length +
      maintenant.filter((id) => parVoie.get(id).humain && parVoie.get(id).marqueur === A_FAIRE).length;

  let progression = null;
  if (!sansEtats) {
    const uniques = new Map();
    for (const v of voies) for (const t of v.tickets) uniques.set(t.id, t.statut);
    progression = {
      faits: [...uniques.values()].filter((s) => STATUTS_FINIS.has(s)).length,
      total: uniques.size,
    };
  }

  return {
    voies,
    vagues,
    maintenant,
    puis,
    fait,
    voiesLibres,
    progression,
    derives,
    sansEtats,
    horsVagues,
    aMaturer,
    // SKILL-262 (D6) : un plan dont `aMaturer` retient encore une entrée n'est
    // pas terminé — sans états, toute entrée de `aMaturer` retient.
    termine: voies.length > 0 && voies.every((v) => v.marqueur === FAIT) && aMaturerRetenus(aMaturer).length === 0,
    // SKILL-231 : l'état de l'escalade et de la disjonction, dans l'ordre du plan.
    escaladees,
    aRevoir: voies.map((v) => v.id).filter((id) => aRevoir.has(id)),
    recouvrements: voies
      .filter((v) => recouvrements.has(v.id))
      .map((v) => ({ voie: v.id, concurrentes: recouvrements.get(v.id) })),
  };
}

// ---------------------------------------------------------------------------
// Mouvements d'un geste d'écriture (D1 de SKILL-163)
// ---------------------------------------------------------------------------

function pluriel(n, mot) {
  return `${n} ${mot}${n > 1 ? 's' : ''}`;
}

function listeOuAucun(ids) {
  return ids.length > 0 ? ids.join(', ') : '(aucun)';
}

/** Écart de deux multi-ensembles de clés : `{ ajoutes, retires }` (comptes). */
function ecartCompte(avant, apres) {
  const reste = new Map();
  for (const k of avant) reste.set(k, (reste.get(k) || 0) + 1);
  let ajoutes = 0;
  for (const k of apres) {
    if (reste.get(k) > 0) reste.set(k, reste.get(k) - 1);
    else ajoutes++;
  }
  const retires = [...reste.values()].reduce((s, n) => s + n, 0);
  return { ajoutes, retires };
}

/**
 * SKILL-214 : la clé d'une alerte intègre sa `nature` RÉSOLUE (écrire une
 * `nature` égale à la déduite n'est pas un mouvement) et sa `gravite` (absente
 * → `null`) : changer l'une ou l'autre compte `+1 −1`, comme changer `voies`.
 */
function cleAlerte(a) {
  if (typeof a === 'string') return JSON.stringify([a, [], 'regle', null]);
  return JSON.stringify([a && a.texte, (a && a.voies) || [], natureAlerte(a), (a && a.gravite) ?? null]);
}

/**
 * SKILL-214 : la clé d'un geste humain est son `texte`, quelle que soit sa
 * forme — donner un `id` à un geste en chaîne (`--replan`) n'est pas un
 * mouvement ; déclarer un geste fait non plus (c'est un état, pas le plan).
 */
function cleGeste(g) {
  return g && typeof g === 'object' ? String(g.texte) : String(g);
}

function voiesAvecVague(plan) {
  const m = new Map();
  for (const vague of (plan && plan.vagues) || []) {
    for (const voie of vague.voies || []) m.set(voie.id, { voie, vague: vague.id });
  }
  return m;
}

/**
 * Ce qui a bougé entre deux plans — liste ORDONNÉE et DÉTERMINISTE de lignes,
 * calculée par l'outil (jamais rédigée par l'agent), pour le bandeau de la page
 * et la sortie de `promouvoir` (D1 de SKILL-163). Ordre :
 *   1. vagues, dans l'ordre de `planApres` : créée ; `apres` changé ; titre
 *      changé — puis vagues retirées (ordre de `planAvant`) — puis l'ordre des
 *      vagues, si l'ordre relatif des vagues conservées a changé ;
 *   2. voies, dans l'ordre de `planApres` : créée (et ses tickets placés) ;
 *      déplacée ; titre ; `humain` ; `etapes` ; tickets ajoutés, retirés,
 *      réordonnés ; `fichiers` — puis voies retirées (ordre de `planAvant`) ;
 *   3. `horsVagues` ajoutés / retirés ; `aMaturer` ajoutés / retirés
 *      (SKILL-262) ; gestes humains, alertes et maquettes (SKILL-207), comptés.
 * `planAvant` nul (création) → une ligne `plan créé : n vagues, m voies`.
 */
export function mouvements(planAvant, planApres) {
  const vaguesApres = (planApres && planApres.vagues) || [];
  if (!planAvant) {
    const nVoies = vaguesApres.reduce((s, v) => s + (v.voies || []).length, 0);
    return [`plan créé : ${pluriel(vaguesApres.length, 'vague')}, ${pluriel(nVoies, 'voie')}`];
  }
  const vaguesAvant = planAvant.vagues || [];
  const out = [];

  // 1. Vagues.
  const avantParId = new Map(vaguesAvant.map((v) => [v.id, v]));
  const idsApres = new Set(vaguesApres.map((v) => v.id));
  for (const vg of vaguesApres) {
    const av = avantParId.get(vg.id);
    if (!av) {
      out.push(`vague ${vg.id} : créée`);
      continue;
    }
    const a0 = av.apres || [];
    const a1 = vg.apres || [];
    if (JSON.stringify(a0) !== JSON.stringify(a1)) out.push(`vague ${vg.id} : après ${listeOuAucun(a0)} → ${listeOuAucun(a1)}`);
    if ((av.titre ?? '') !== (vg.titre ?? '')) out.push(`vague ${vg.id} : titre changé`);
  }
  for (const av of vaguesAvant) if (!idsApres.has(av.id)) out.push(`vague ${av.id} : retirée`);
  const conserveesAvant = vaguesAvant.filter((v) => idsApres.has(v.id)).map((v) => v.id);
  const conserveesApres = vaguesApres.filter((v) => avantParId.has(v.id)).map((v) => v.id);
  if (JSON.stringify(conserveesAvant) !== JSON.stringify(conserveesApres)) {
    out.push(`ordre des vagues : ${vaguesApres.map((v) => v.id).join(', ')}`);
  }

  // 2. Voies.
  const voiesAvant = voiesAvecVague(planAvant);
  const voiesApres = voiesAvecVague(planApres);
  for (const [id, { voie, vague }] of voiesApres) {
    const tickets1 = voie.tickets || [];
    const prec = voiesAvant.get(id);
    if (!prec) {
      out.push(`${id} : créée (vague ${vague})`);
      if (tickets1.length > 0) out.push(`${id} : + ${tickets1.join(', ')}`);
      continue;
    }
    const v0 = prec.voie;
    if (prec.vague !== vague) out.push(`${id} : déplacée ${prec.vague} → ${vague}`);
    if ((v0.titre ?? '') !== (voie.titre ?? '')) out.push(`${id} : titre changé`);
    if ((v0.humain === true) !== (voie.humain === true)) out.push(`${id} : humain changé`);
    if (JSON.stringify(v0.etapes || []) !== JSON.stringify(voie.etapes || [])) out.push(`${id} : étapes changées`);
    const tickets0 = v0.tickets || [];
    const ajoutes = tickets1.filter((t) => !tickets0.includes(t));
    const retires = tickets0.filter((t) => !tickets1.includes(t));
    if (ajoutes.length > 0) out.push(`${id} : + ${ajoutes.join(', ')}`);
    if (retires.length > 0) out.push(`${id} : − ${retires.join(', ')}`);
    const gardes0 = tickets0.filter((t) => tickets1.includes(t));
    const gardes1 = tickets1.filter((t) => tickets0.includes(t));
    if (JSON.stringify(gardes0) !== JSON.stringify(gardes1)) out.push(`${id} : réordonnés : ${gardes1.join(' → ')}`);
    const f = ecartCompte(new Set(v0.fichiers || []), new Set(voie.fichiers || []));
    if (f.ajoutes > 0 || f.retires > 0) out.push(`${id} : fichiers : +${f.ajoutes} −${f.retires}`);
  }
  for (const [id] of voiesAvant) if (!voiesApres.has(id)) out.push(`${id} : retirée`);

  // 3. Hors vagues, à maturer, gestes humains, alertes.
  const hv0 = (planAvant.horsVagues || []).map(String);
  const hv1 = ((planApres && planApres.horsVagues) || []).map(String);
  const hvPlus = hv1.filter((x) => !hv0.includes(x));
  const hvMoins = hv0.filter((x) => !hv1.includes(x));
  if (hvPlus.length > 0) out.push(`hors vagues : + ${hvPlus.join(', ')}`);
  if (hvMoins.length > 0) out.push(`hors vagues : − ${hvMoins.join(', ')}`);
  // SKILL-262 : `aMaturer`, juste après `horsVagues`, avant les gestes humains.
  const am0 = (planAvant.aMaturer || []).map(String);
  const am1 = ((planApres && planApres.aMaturer) || []).map(String);
  const amPlus = am1.filter((x) => !am0.includes(x));
  const amMoins = am0.filter((x) => !am1.includes(x));
  if (amPlus.length > 0) out.push(`à maturer : + ${amPlus.join(', ')}`);
  if (amMoins.length > 0) out.push(`à maturer : − ${amMoins.join(', ')}`);
  const g = ecartCompte((planAvant.gestesHumains || []).map(cleGeste), ((planApres && planApres.gestesHumains) || []).map(cleGeste));
  if (g.ajoutes > 0 || g.retires > 0) out.push(`gestes humains : +${g.ajoutes} −${g.retires}`);
  const a = ecartCompte((planAvant.alertes || []).map(cleAlerte), ((planApres && planApres.alertes) || []).map(cleAlerte));
  if (a.ajoutes > 0 || a.retires > 0) out.push(`alertes : +${a.ajoutes} −${a.retires}`);
  // SKILL-207 : clé = `titre` + `chemin` des entrées BRUTES — un chemin
  // remplacé sous le même titre compte +1 −1 ; un réordonnancement seul, rien.
  const m = ecartCompte(maquettesBrutes(planAvant).map(cleMaquette), maquettesBrutes(planApres).map(cleMaquette));
  if (m.ajoutes > 0 || m.retires > 0) out.push(`maquettes : +${m.ajoutes} −${m.retires}`);
  return out;
}

function maquettesBrutes(plan) {
  return plan && estTableau(plan.maquettes) ? plan.maquettes : [];
}

function cleMaquette(e) {
  return JSON.stringify([e && e.titre, e && e.chemin]);
}

/** Changements de statut entre deux backlogs, restreints aux tickets du plan. */
export function transitions(backlogAvant, backlogApres, idsPlan) {
  const avant = statutsDe(backlogAvant);
  const apres = statutsDe(backlogApres);
  if (!avant || !apres) return [];
  const out = [];
  for (const id of idsPlan) {
    if (!avant.has(id) || !apres.has(id)) continue;
    if (avant.get(id) !== apres.get(id)) out.push({ id, avant: avant.get(id), apres: apres.get(id) });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Tickets nés
// ---------------------------------------------------------------------------

function echapperRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Le sujet cite-t-il `id` à frontière de mot ? (`BLG-1` ne matche pas `BLG-13`.) */
export function citeId(sujet, id) {
  return new RegExp(`(?<![A-Za-z0-9-])${echapperRegExp(id)}(?![A-Za-z0-9])`).test(sujet);
}

/**
 * L'id du frontmatter d'une spec, ou `null` : pas de frontmatter, pas d'`id:`,
 * ou un `type:` qui n'est pas `ticket`.
 */
export function idDuFrontmatter(texte) {
  const fm = lireFrontmatter(texte);
  if (fm === null) return null;
  const { champs } = fm;
  if (champs.type !== undefined && champs.type !== 'ticket') return null;
  return champs.id ? champs.id : null;
}

/**
 * Le texte privé de son BOM de tête (U+FEFF, octets `EF BB BF` — un fichier
 * enregistré « UTF-8 avec BOM », par le Bloc-notes par exemple). Écrit par son
 * code numérique, jamais par le caractère lui-même : invisible à l'écran, il
 * ferait lire `replace(/^/, '')`, une opération qui ne fait rien.
 */
function sansBom(texte) {
  return texte.charCodeAt(0) === 0xfeff ? texte.slice(1) : texte;
}

/**
 * Le SEUL parseur de frontmatter de l'outil \u2014 `idDuFrontmatter` (tickets) et
 * `frontmatterPossibilite` (possibilit\u00E9s) le partagent, pour qu'un correctif de
 * lecture d'un champ vaille pour les deux. Les lignes `cle: valeur` du bloc
 * `---` de t\u00EAte (BOM et CRLF tol\u00E9r\u00E9s, guillemets simples ou doubles autour
 * d'une valeur retir\u00E9s) : `{ champs, ferme }` \u2014 `ferme` dit si le bloc a sa
 * ligne `---` de cl\u00F4ture \u2014, ou `null` sans bloc de t\u00EAte.
 */
function lireFrontmatter(texte) {
  if (typeof texte !== 'string') return null;
  const lignes = sansBom(texte).split(/\r?\n/);
  if (lignes[0].trim() !== '---') return null;
  const champs = {};
  for (let i = 1; i < lignes.length; i++) {
    if (lignes[i].trim() === '---') return { champs, ferme: true };
    const m = lignes[i].match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
    if (m) champs[m[1]] = m[2].trim().replace(/^(['"])(.*)\1$/, '$2');
  }
  return { champs, ferme: false };
}

/**
 * Les tickets nés dans la plage, depuis la sortie de `git log --diff-filter=A
 * --name-only --format=FORMAT_GIT_LOG`. `lireFrontmatter(fichier, commit)` rend
 * l'id de la spec ajoutée (lu dans son frontmatter, jamais dans son nom) ou
 * `null`. Rattaché quand le sujet du commit cite un id du plan — tous les
 * fichiers d'un tel commit ensemble — ou quand le ticket est lui-même au plan ;
 * sinon « à juger ».
 */
export function ticketsNes(sortieGitLog, lireFrontmatter, idsPlan) {
  const rattaches = [];
  const aJuger = [];
  const vus = new Set();
  for (const bloc of String(sortieGitLog || '').split('\x1e')) {
    if (bloc.trim() === '') continue;
    const lignes = bloc.split(/\r?\n/);
    const [commit, ...reste] = lignes[0].split('\x1f');
    const sujet = reste.join('\x1f');
    const cite = [...idsPlan].some((id) => citeId(sujet, id));
    for (const fichier of lignes.slice(1).map((l) => l.trim()).filter(Boolean)) {
      if (!fichier.endsWith('.md')) continue;
      const id = lireFrontmatter(fichier, commit);
      if (!id || vus.has(id)) continue;
      vus.add(id);
      const entree = { id, commit, sujet, fichier };
      if (cite || idsPlan.has(id)) rattaches.push(entree);
      else aJuger.push(entree);
    }
  }
  return { rattaches, aJuger };
}

/**
 * La liste `enAttente` reportée d'un rendu au suivant : un ticket rattaché ou
 * signalé y entre, y reste, et n'en sort que quand il est au plan (voie,
 * `horsVagues` ou `aMaturer`) ou écarté.
 */
export function majEnAttente(precedente, { rattaches = [], signales = [], ecartes = [], idsPlan = new Set() } = {}) {
  const out = (precedente || []).map((e) => ({ ...e }));
  const ids = new Set(out.map((e) => e.id));
  for (const r of rattaches) {
    if (ids.has(r.id)) continue;
    out.push({ id: r.id, commit: r.commit ?? null, rattachement: 'automatique' });
    ids.add(r.id);
  }
  for (const s of signales) {
    const e = typeof s === 'string' ? { id: s, commit: null } : s;
    if (ids.has(e.id)) continue;
    out.push({ id: e.id, commit: e.commit ?? null, rattachement: 'signalé' });
    ids.add(e.id);
  }
  const ecartesSet = new Set(ecartes);
  return out.filter((e) => !idsPlan.has(e.id) && !ecartesSet.has(e.id));
}

/**
 * Les tickets écartés, reportés d'un rendu au suivant par la page (D2 : un
 * ticket écarté ne revient pas). Sans ce report, un rendu sans commit réutilise
 * la même borne (`bornePour`), retrouve les mêmes tickets nés, et l'écarté
 * reviendrait — en attente s'il était rattaché, « à juger » sinon.
 *
 * `precedents` : les écarts de la page précédente ; `ecarter` / `signaler` : les
 * drapeaux du rendu courant (`--signaler` lève un écart) ; `nes` : les ids des
 * tickets nés dans la plage courante. Un écart n'est gardé que tant que son
 * ticket est encore né dans la plage : une fois la borne passée au-delà de son
 * commit, il ne peut plus revenir, et la liste ne grossit pas à jamais.
 */
export function majEcartes(precedents, { ecarter = [], signaler = [], nes = [] } = {}) {
  const leves = new Set(signaler);
  const dansLaPlage = new Set(nes);
  const cumul = [...(precedents || []).filter((id) => !leves.has(id)), ...ecarter];
  return [...new Set(cumul)].filter((id) => dansLaPlage.has(id));
}

// ---------------------------------------------------------------------------
// Gabarits
// ---------------------------------------------------------------------------

function echapperAttribut(v) {
  return String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/**
 * Injecte les données dans un gabarit fixe (D3) : le bloc JSON unique, chaque
 * chevron ouvrant échappé en séquence unicode pour qu'aucune valeur ne ferme la
 * balise, et `data-genere` / `data-sha` sur le premier `<header>`.
 */
export function injecter(gabarit, donnees, { genere, sha }) {
  const vide = '<script type="application/json" id="donnees-suivi"></script>';
  const occurrences = gabarit.split(vide).length - 1;
  if (occurrences !== 1) {
    throw new Error(`gabarit invalide : ${occurrences} bloc(s) de données vide(s), un seul attendu`);
  }
  const entete = gabarit.match(/<header\b[^>]*>/);
  if (!entete || !/data-genere="[^"]*"/.test(entete[0]) || !/data-sha="[^"]*"/.test(entete[0])) {
    throw new Error('gabarit invalide : `<header>` sans `data-genere` ni `data-sha`');
  }
  const nouvelEntete = entete[0]
    .replace(/data-genere="[^"]*"/, () => `data-genere="${echapperAttribut(genere)}"`)
    .replace(/data-sha="[^"]*"/, () => `data-sha="${echapperAttribut(sha)}"`);
  const json = JSON.stringify(donnees).replace(/</g, '\\u003c');
  return gabarit
    .replace(entete[0], () => nouvelEntete)
    .replace(vide, () => `<script type="application/json" id="donnees-suivi">${json}</script>`);
}

// ---------------------------------------------------------------------------
// Lignes
// ---------------------------------------------------------------------------

function voiesLibresTexte(n) {
  if (n === 0) return 'aucune voie libre';
  return n === 1 ? '1 voie libre' : `${n} voies libres`;
}

/** Le moule de l'Étape 7 : `◆ SUIVI — <sujet> · <dépôt> main <sha> · 3/9 · 3 voies libres`. */
export function ligneEtat({ sujet, depot, sha, progression, voiesLibres = 0, sansEtats = false, pullEchoue = false, brouillon = false, termine = false }) {
  const morceaux = [`◆ SUIVI — ${sujet}`];
  morceaux.push(`${depot} main ${sha}${pullEchoue ? ' (état local, pull en échec)' : ''}`);
  if (sansEtats || !progression) morceaux.push('sans états (pas de backlog.json)');
  else morceaux.push(`${progression.faits}/${progression.total}`);
  morceaux.push(termine ? 'plan terminé' : voiesLibresTexte(voiesLibres));
  if (brouillon) morceaux.push("PROPOSITION — rien n'est figé");
  return morceaux.join(' · ');
}

/** La ligne « depuis le dernier point » de la page. */
export function ligneDepuis({ borne, shaMort, transitions: trans = [], ouverts = [] }) {
  if (shaMort) {
    return `premier point — la page précédente portait ${shaMort}, inconnu du dépôt (SHA mort)`;
  }
  if (!borne) return 'premier point';
  const parts = trans.map((t) => `${t.id} → ${t.apres}`);
  if (ouverts.length === 1) parts.push(`${ouverts[0]} ouvert`);
  else if (ouverts.length > 1) parts.push(`${ouverts.join(', ')} ouverts`);
  return `depuis le dernier point (${borne.slice(0, 8)}) : ${parts.length > 0 ? parts.join(' · ') : 'rien de neuf'}`;
}

/**
 * La cause d'un `pull` en échec (SKILL-213), lue dans le stderr que l'agent a posé
 * dans un fichier : la PREMIÈRE ligne qui commence par `fatal:` ou `error:`, sinon
 * la dernière ligne non vide — la première ligne d'un `pull` en échec est souvent
 * `From <remote>`, qui ne dit rien de la cause. `null` pour un texte vide. Le
 * texte de git tel quel, jamais un diagnostic rédigé.
 */
export function causeDuPull(texte) {
  if (typeof texte !== 'string') return null;
  const lignes = texte.split(/\r?\n/).map((l) => l.trim()).filter((l) => l !== '');
  if (lignes.length === 0) return null;
  return lignes.find((l) => l.startsWith('fatal:') || l.startsWith('error:')) ?? lignes[lignes.length - 1];
}

// ---------------------------------------------------------------------------
// Dates de transition (SKILL-213)
// ---------------------------------------------------------------------------

const STATUT_WIP = new Set(['wip']);

/**
 * `{ id, statut }` du frontmatter d'une spec (jamais une ligne du corps ; `null`
 * pour un champ absent ou un bloc non fermé).
 */
function champsDuFrontmatter(texte) {
  const fm = lireFrontmatter(texte);
  const champs = fm !== null && fm.ferme ? fm.champs : {};
  return {
    id: typeof champs.id === 'string' ? champs.id : null,
    statut: typeof champs.status === 'string' ? champs.status : null,
  };
}

/**
 * La date de passage d'un ticket à un statut `cherches` (`Set`), lue dans
 * l'historique git de `main` pour la spec `fichier`. Les hooks du cycle écrivent
 * le statut dans le frontmatter, un commit par transition.
 *
 * Candidats : `git log --follow --diff-filter=M -G'^status: '` — `--follow`
 * traverse les déplacements de la spec, `--diff-filter=M` écarte le commit qui la
 * CRÉE (migration en masse) ou la déplace. Un candidat n'est RETENU que si le
 * statut du frontmatter, lu par `git show <sha>:<chemin à ce commit>`, est dans
 * `cherches` et n'y était pas déjà au premier parent (comparaison à l'ENSEMBLE,
 * pas au statut exact : `merged` → `shipped` n'est pas un passage) : une ligne `status:` du
 * corps d'une spec ne fait pas un passage. `wip` : le retenu le plus récent ;
 * `merged`/`shipped` : le plus ancien (le PREMIER passage à une fin).
 *
 * ⚠️ Constaté au codage : `--follow` détecte aussi les COPIES (git lui impose
 * `find_copies_harder`) — le log d'une spec fraîchement créée, de contenu proche
 * de celui d'une spec voisine, remonte dans l'historique de cette voisine. Un
 * candidat dont le frontmatter porte l'`id` d'un AUTRE ticket que `id` est donc
 * écarté : sa date serait celle d'un autre ticket.
 *
 * `{ ok, date }` : `ok: false` si un appel git échoue (la date est alors `null`
 * et l'appelant ne la reporte pas : elle sera relue) ; `ok: true` avec `date:
 * null` quand aucun candidat n'est retenu (transition antérieure à une
 * migration) — une absence constatée, qui se reporte.
 */
function lireDateTransition(run, main, id, fichier, cherches) {
  const echec = { ok: false, date: null };
  const log = gitLecture(run, main, [
    'log',
    '--follow',
    '--diff-filter=M',
    '--format=%x1e%H%x1f%cI',
    '--name-only',
    '-G^status: ',
    '--',
    fichier,
  ]);
  if (!log.ok) return echec;
  const retenus = [];
  for (const bloc of log.stdout.split('\x1e')) {
    if (bloc.trim() === '') continue;
    const lignes = bloc.split(/\r?\n/);
    const [sha, date] = lignes[0].split('\x1f');
    const chemin = lignes.slice(1).map((l) => l.trim()).find((l) => l !== '');
    if (!sha || !date || !chemin) return echec;
    const apres = gitLecture(run, main, ['show', `${sha}:${chemin}`]);
    if (!apres.ok) return echec;
    const { id: idLu, statut } = champsDuFrontmatter(apres.stdout);
    if (idLu !== null && idLu !== id) continue;
    if (!cherches.has(statut)) continue;
    const avant = gitLecture(run, main, ['show', `${sha}^:${chemin}`]);
    if (!avant.ok) return echec;
    // Le parent est comparé à l'ENSEMBLE cherché, pas au statut exact du commit :
    // `merged` → `shipped` n'est pas un passage à une fin (le premier passage à
    // `merged` est antérieur à l'historique lisible → `null`, jamais une date fausse).
    if (cherches.has(champsDuFrontmatter(avant.stdout).statut)) continue;
    retenus.push(date);
  }
  if (retenus.length === 0) return { ok: true, date: null };
  return { ok: true, date: cherches === STATUT_WIP ? retenus[0] : retenus[retenus.length - 1] };
}

const instant = (iso) => Date.parse(iso);

/** La plus ancienne (`sens` = -1) ou la plus récente (`sens` = 1) de dates ISO ; `null` sans date. */
function extremeDe(dates, sens) {
  let meilleure = null;
  for (const d of dates) {
    if (meilleure === null || (instant(d) - instant(meilleure)) * sens > 0) meilleure = d;
  }
  return meilleure;
}

/**
 * Les dates de transition de la page (SKILL-213), posées sur `etat` : `enCoursDepuis`
 * sur chaque voie, `finieLe` sur chaque vague. `precedent` : `datesWip` / `datesFin`
 * de la page précédente — une entrée reportée n'est PAS relue (coût borné : un
 * `git log` par ticket sur la vie du plan, ~0,2 s sur un gros dépôt). `lire(id,
 * fichier, cherches)` : `lireDateTransition`. Rend ce qu'il faut reporter : `datesWip`
 * (gardé tant que le ticket est `wip`) et `datesFin` (tant qu'il est `merged` ou
 * `shipped`) ; une entrée n'est écrite qu'après une lecture réussie.
 *
 * `datesFin` n'est lue que pour les tickets d'une vague `faite` sans voie à
 * `etapes` : seuls ceux-là servent un `finieLe`.
 */
function appliquerDates(etat, precedent, lire) {
  const parId = new Map();
  for (const v of etat.voies) for (const t of v.tickets) if (!parId.has(t.id)) parId.set(t.id, t);
  const aDesEtapes = (v) => estTableau(v.etapes) && v.etapes.length > 0;
  const reportee = (table, id) => Object.prototype.hasOwnProperty.call(table, id);

  const datesWip = {};
  const wip = new Map();
  for (const [id, t] of parId) {
    if (t.statut !== 'wip') continue;
    if (reportee(precedent.datesWip, id)) {
      datesWip[id] = precedent.datesWip[id];
      wip.set(id, precedent.datesWip[id]);
    } else if (t.fichier === null) {
      wip.set(id, null);
    } else {
      const r = lire(id, t.fichier, STATUT_WIP);
      wip.set(id, r.date);
      if (r.ok) datesWip[id] = r.date;
    }
  }
  for (const v of etat.voies) {
    const dates = v.marqueur === EN_COURS ? v.tickets.filter((t) => t.statut === 'wip').map((t) => wip.get(t.id)) : [];
    // Un ticket `wip` sans date retenue rend la voie `null` : jamais la date d'un
    // autre ticket (plus récente) affichée comme début du travail — même choix que `finieLe`.
    v.enCoursDepuis = dates.length > 0 && dates.every((d) => typeof d === 'string') ? extremeDe(dates, -1) : null;
  }

  const servis = new Set();
  const idsDeVague = new Map();
  for (const vg of etat.vagues) {
    const voies = etat.voies.filter((v) => v.vague === vg.id);
    const ids = [...new Set(voies.flatMap((v) => v.tickets.map((t) => t.id)))];
    idsDeVague.set(vg.id, ids);
    if (vg.etat === 'faite' && !voies.some(aDesEtapes)) for (const id of ids) servis.add(id);
  }
  const datesFin = {};
  const fin = new Map();
  for (const [id, t] of parId) {
    if (!STATUTS_FINIS.has(t.statut)) continue;
    if (reportee(precedent.datesFin, id)) {
      datesFin[id] = precedent.datesFin[id];
      fin.set(id, precedent.datesFin[id]);
    } else if (!servis.has(id)) {
      continue;
    } else if (t.fichier === null) {
      fin.set(id, null);
    } else {
      const r = lire(id, t.fichier, STATUTS_FINIS);
      fin.set(id, r.date);
      if (r.ok) datesFin[id] = r.date;
    }
  }
  for (const vg of etat.vagues) {
    vg.finieLe = null;
    if (vg.etat !== 'faite') continue;
    const voies = etat.voies.filter((v) => v.vague === vg.id);
    if (voies.some(aDesEtapes)) continue;
    const dates = idsDeVague.get(vg.id).map((id) => fin.get(id) ?? null);
    if (dates.length === 0 || dates.some((d) => typeof d !== 'string')) continue;
    vg.finieLe = extremeDe(dates, 1);
  }
  return { datesWip, datesFin };
}

// ---------------------------------------------------------------------------
// Possibilités (SKILL-169)
// ---------------------------------------------------------------------------

/** Le fichier de configuration de `/suivi` d'un dépôt, relatif à `<main>`. */
const FICHIER_CONFIG = '.claude/suivi.md';

/** Les quatre verdicts, valeurs exactes (format PILOTAGE-09 D2). */
const VERDICTS = ['tenu', 'partiel', 'pas tenu', 'trop tôt'];

/** Ordre code unit — jamais `localeCompare` (diffs stables d'une machine à l'autre). */
function parCodeUnit(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function possede(objet, cle) {
  return Object.prototype.hasOwnProperty.call(objet, cle);
}

/** Un nom de titre comparé sans casse ni accent (`Possibilités` = `possibilites`). */
function nomNormalise(s) {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * Les sections `## <Nom>` d'un fichier de configuration. Grammaire du parseur
 * de `## Deploy` (`commands/deploy.md`, Étape 0.1) pour la FORME : valeur sur la
 * ligne de titre après un `:` facultatif, sinon première ligne non vide en
 * dessous, avant le prochain `## `. Le nom se compare sans casse ni accent ; la
 * valeur est rognée et gardée TELLE QUELLE — jamais abaissée, contrairement au
 * parseur de Deploy. Rend `Map(nom normalisé → { valeur, ligne })`, première
 * occurrence de chaque nom ; `ligne` est la ligne d'où vient la valeur.
 */
function sectionsConfig(texte) {
  const lignes = sansBom(texte).split(/\r?\n/);
  const sections = new Map();
  for (let i = 0; i < lignes.length; i++) {
    const m = /^##(?!#)\s*([^\s:]+)\s*:?\s*(.*)$/.exec(lignes[i]);
    if (!m) continue;
    const nom = nomNormalise(m[1]);
    if (sections.has(nom)) continue;
    let valeur = m[2].trim();
    let ligne = lignes[i].trim();
    if (valeur === '') {
      for (let j = i + 1; j < lignes.length; j++) {
        if (/^##\s/.test(lignes[j])) break;
        if (lignes[j].trim() !== '') {
          valeur = lignes[j].trim();
          ligne = valeur;
          break;
        }
      }
    }
    sections.set(nom, { valeur, ligne });
  }
  return sections;
}

/**
 * La configuration de possibilités d'un dépôt, depuis le contenu de
 * `.claude/suivi.md` (ou `null`). Rend `{ dossier, filtre, erreur }` :
 *   - pas de configuration (fichier, section ou valeur absents) → tout `null` ;
 *   - configuration invalide → `dossier: null`, `erreur` qui cite la valeur ou
 *     la ligne — jamais confondue avec l'absence ;
 *   - sinon `dossier` (relatif à `<main>`, barre finale retirée) et `filtre`
 *     (`{ cle, valeur }`, ou `null` sans `## Filtre`).
 * Un `## Filtre` sans `## Possibilités` est sans effet.
 */
export function configPossibilites(texte) {
  const vide = { dossier: null, filtre: null, erreur: null };
  if (typeof texte !== 'string') return vide;
  const sections = sectionsConfig(texte);
  const poss = sections.get('possibilites');
  if (!poss || poss.valeur === '') return vide;
  const invalide = (erreur) => ({ dossier: null, filtre: null, erreur });
  const brut = poss.valeur;
  const dossier = brut.replace(/[\\/]+$/, '');
  // Garde partagée avec les maquettes (SKILL-207) ; les messages restent ceux-ci.
  const hors = dossier === '' ? 'absolu' : cheminHorsDepot(brut);
  if (hors === 'absolu') {
    return invalide(`## Possibilités : « ${brut} » est un chemin absolu — un chemin relatif au dépôt est attendu`);
  }
  if (hors === 'sort du dépôt') {
    return invalide(`## Possibilités : « ${brut} » sort du dépôt — un chemin relatif au dépôt est attendu`);
  }
  let filtre = null;
  const f = sections.get('filtre');
  if (f && f.valeur !== '') {
    const i = f.valeur.indexOf('=');
    const cle = i < 0 ? '' : f.valeur.slice(0, i).trim();
    const valeur = i < 0 ? '' : f.valeur.slice(i + 1).trim();
    if (cle === '' || valeur === '') {
      return invalide(`## Filtre : « ${f.ligne} » — attendu <clé>=<valeur>, aucune des deux vide`);
    }
    filtre = { cle, valeur };
  }
  return { dossier, filtre, erreur: null };
}

/**
 * Le frontmatter d'une possibilité : `{ cle: valeur }` des lignes `cle: valeur`
 * du bloc `---` de tête (BOM et CRLF tolérés, guillemets simples ou doubles
 * autour d'une valeur retirés), ou `null` sans bloc refermé. AUCUN filtre sur
 * `type:` — une possibilité porte `type: epic`, qu'`idDuFrontmatter` écarte.
 * Même parseur que lui (`lireFrontmatter`), sans son filtre.
 */
export function frontmatterPossibilite(texte) {
  const fm = lireFrontmatter(texte);
  return fm !== null && fm.ferme ? fm.champs : null;
}

function dossierExistant(fsx, dir) {
  try {
    return fsx.statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Les possibilités d'un dossier, NON récursif : chaque `.md` dont le
 * frontmatter porte un `id:` non vide. `proposable` : `abandoned` ne vaut pas
 * `true` et, sous un filtre, `frontmatter[cle] === valeur` (comparaison exacte,
 * guillemets retirés). Ordre : nom de fichier, code unit.
 */
function possibilitesDuDossier(fsx, dir, filtre) {
  const out = [];
  for (const nom of fsx.readdirSync(dir).filter((n) => n.endsWith('.md')).sort(parCodeUnit)) {
    const fichier = path.join(dir, nom);
    try {
      if (!fsx.statSync(fichier).isFile()) continue;
    } catch {
      continue;
    }
    const fm = frontmatterPossibilite(lireSiExiste(fsx, fichier));
    if (!fm || !possede(fm, 'id') || fm.id === '') continue;
    const abandonnee = possede(fm, 'abandoned') && fm.abandoned === 'true';
    const retenue = !filtre || (possede(fm, filtre.cle) && fm[filtre.cle] === filtre.valeur);
    const titre = possede(fm, 'title') && fm.title !== '' ? fm.title : null;
    out.push({ fichier, nom, id: fm.id, titre, proposable: !abandonnee && retenue });
  }
  return out;
}

function lireConfig(fsx, main) {
  return configPossibilites(lireSiExiste(fsx, path.join(main, FICHIER_CONFIG)));
}

/**
 * Le prélude commun de `possibilites` et `verdict` — un seul libellé par
 * refus, que le skill relaie tel quel des deux côtés : configuration invalide
 * → `Refus` ; sinon la configuration (`dossier: null` = pas de configuration,
 * que chaque verbe traite à sa façon).
 */
function configValide(fsx, main) {
  const config = lireConfig(fsx, main);
  if (config.erreur !== null) throw new Refus(`configuration de possibilités invalide (${FICHIER_CONFIG}) : ${config.erreur}`);
  return config;
}

/** Le dossier déclaré, résolu sous `<main>` ; absent du disque → `Refus` qui le nomme. */
function dossierDesPossibilites(fsx, main, config) {
  const dir = path.resolve(main, config.dossier);
  if (!dossierExistant(fsx, dir)) throw new Refus(`dossier de possibilités introuvable : ${dir}`);
  return dir;
}

/** Les lignes d'un texte avec leur terminaison (`\r\n`, `\n`, ou `''` pour la dernière). */
function lignesAvecFin(texte) {
  const parts = texte.split('\n');
  const lignes = [];
  for (let i = 0; i < parts.length; i++) {
    const derniere = i === parts.length - 1;
    if (derniere) {
      if (parts[i] !== '') lignes.push({ contenu: parts[i], fin: '' });
    } else if (parts[i].endsWith('\r')) {
      lignes.push({ contenu: parts[i].slice(0, -1), fin: '\r\n' });
    } else {
      lignes.push({ contenu: parts[i], fin: '\n' });
    }
  }
  return lignes;
}

/** Les titres `## ` HORS des blocs de code clôturés (```` ``` ```` ou `~~~`) : `[{ i, texte }]`. */
function titresHorsCode(lignes) {
  const titres = [];
  let cloture = null;
  // Pas de retrait de BOM ici : le fichier a passé `frontmatterPossibilite`,
  // sa ligne 0 est `---` (BOM ou non) — ni un titre, ni une clôture.
  lignes.forEach((l, i) => {
    const c = l.contenu;
    const m = /^ {0,3}(`{3,}|~{3,})/.exec(c);
    if (cloture) {
      if (m && m[1][0] === cloture.car && m[1].length >= cloture.n && /^ {0,3}(`{3,}|~{3,})\s*$/.test(c)) cloture = null;
      return;
    }
    if (m) {
      cloture = { car: m[1][0], n: m[1].length };
      return;
    }
    if (/^##(?!#)\s/.test(c)) titres.push({ i, texte: c.slice(2).trim() });
  });
  return titres;
}

/** Bornes `[debut, fin[` de la première section `## <nom>` hors code, ou `null`. */
function bornesSection(lignes, titres, nom) {
  const k = titres.findIndex((t) => t.texte === nom);
  if (k < 0) return null;
  return { debut: titres[k].i, fin: k + 1 < titres.length ? titres[k + 1].i : lignes.length };
}

/**
 * Anti-doublon de `verdict` : la section `## Verdicts` porte-t-elle déjà une
 * ligne `- … · plan « <sujet> » · …` ? Clé SANS date : une reprise le
 * lendemain ne double pas la ligne.
 */
function verdictDejaConsigne(texte, sujet) {
  const lignes = lignesAvecFin(texte);
  const s = bornesSection(lignes, titresHorsCode(lignes), 'Verdicts');
  if (!s) return false;
  const motif = ` · plan « ${sujet} » · `;
  for (let i = s.debut + 1; i < s.fin; i++) {
    if (lignes[i].contenu.startsWith('- ') && lignes[i].contenu.includes(motif)) return true;
  }
  return false;
}

/**
 * Insère la ligne de verdict (Portée 10) : en fin de `## Verdicts` (après sa
 * dernière ligne non vide) ; sinon une section neuve juste avant `## Pistes` ;
 * sinon une section neuve en fin de fichier, après un seul saut de ligne
 * final. Fins de ligne : celles de la première ligne du fichier.
 */
function insererVerdict(texte, ligne) {
  const lignes = lignesAvecFin(texte);
  const eol = lignes.length > 0 && lignes[0].fin === '\r\n' ? '\r\n' : '\n';
  const titres = titresHorsCode(lignes);
  const rendre = (ls) => ls.map((l) => l.contenu + l.fin).join('');
  const verdicts = bornesSection(lignes, titres, 'Verdicts');
  if (verdicts) {
    let dernier = verdicts.debut;
    for (let i = verdicts.debut + 1; i < verdicts.fin; i++) if (lignes[i].contenu.trim() !== '') dernier = i;
    const finale = lignes[dernier].fin === '';
    if (finale) lignes[dernier] = { ...lignes[dernier], fin: eol };
    lignes.splice(dernier + 1, 0, { contenu: ligne, fin: finale ? '' : eol });
    return rendre(lignes);
  }
  const pistes = bornesSection(lignes, titres, 'Pistes');
  if (pistes) {
    lignes.splice(
      pistes.debut,
      0,
      { contenu: '## Verdicts', fin: eol },
      { contenu: '', fin: eol },
      { contenu: ligne, fin: eol },
      { contenu: '', fin: eol }
    );
    return rendre(lignes);
  }
  const corps = rendre(lignes).replace(/(\r?\n)+$/, '');
  return `${corps}${eol}${eol}## Verdicts${eol}${eol}${ligne}${eol}`;
}

// ---------------------------------------------------------------------------
// Registre et index (D5)
// ---------------------------------------------------------------------------

/** Chemin résolu, séparateurs `/`, minuscules sous Windows. */
export function normaliserChemin(chemin, plateforme = process.platform) {
  const p = plateforme === 'win32' ? path.win32 : path.posix;
  const r = p.resolve(chemin).split('\\').join('/');
  return plateforme === 'win32' ? r.toLowerCase() : r;
}

/** Nom de fichier de l'entrée d'un plan : empreinte de son chemin normalisé. */
export function cleRegistre(cheminPlan, plateforme = process.platform) {
  return crypto.createHash('sha256').update(normaliserChemin(cheminPlan, plateforme)).digest('hex').slice(0, 20);
}

/**
 * Empreinte d'un contenu (SKILL-155) : 12 hex du SHA-256 de ses OCTETS —
 * jamais un texte re-sérialisé. Deux contenus aux octets identiques ont la
 * même empreinte : elle atteste le CONTENU, pas l'historique des écritures.
 */
export function empreinte(octets) {
  return crypto.createHash('sha256').update(octets).digest('hex').slice(0, 12);
}

/**
 * `chemin` résout-il dans le dossier du brouillon (`path.dirname` de
 * `cheminPlan`) ? Garde commune à `extraire --vers` et `deposer --depuis`
 * (SKILL-155) : la copie de travail n'est jamais un artefact du dossier de
 * suivi, où l'Étape 1 du skill la compterait comme un second plan.
 */
function dansDossierDuBrouillon(chemin, cheminPlan, plateforme = process.platform) {
  return normaliserChemin(path.dirname(chemin), plateforme) === normaliserChemin(path.dirname(cheminPlan), plateforme);
}

function lireOctetsSiExiste(fsx, fichier) {
  try {
    return fsx.readFileSync(fichier);
  } catch {
    return null;
  }
}

function patienter(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

// Écriture par fichier temporaire + renommage : un lecteur (le navigateur, un
// `/suivi` concurrent) ne voit jamais un fichier à moitié écrit. Sous Windows,
// deux renommages simultanés sur la même cible peuvent échouer en EPERM /
// EACCES / EBUSY le temps que l'autre se termine : on réessaie, brièvement.
function ecrireAtomique(fsx, cible, contenu) {
  const tmp = path.join(path.dirname(cible), `.${path.basename(cible)}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`);
  fsx.writeFileSync(tmp, contenu);
  for (let essai = 1; ; essai++) {
    try {
      fsx.renameSync(tmp, cible);
      return;
    } catch (err) {
      if (essai >= 20 || !err || !['EPERM', 'EACCES', 'EBUSY'].includes(err.code)) {
        try {
          fsx.unlinkSync(tmp);
        } catch {
          // rien à nettoyer
        }
        throw err;
      }
      patienter(10 * essai);
    }
  }
}

/** Écrit (ou remplace) l'entrée d'un plan, un fichier par plan. */
export function ecrireEntreeRegistre(dir, entree, deps = {}) {
  const fsx = deps.fs || fs;
  const plateforme = deps.platform || process.platform;
  fsx.mkdirSync(dir, { recursive: true });
  const cible = path.join(dir, `${cleRegistre(entree.plan, plateforme)}.json`);
  ecrireAtomique(fsx, cible, `${JSON.stringify(entree, null, 2)}\n`);
  return cible;
}

/**
 * Relit tout le registre. Une entrée dont le plan n'existe plus est supprimée
 * au passage ; une entrée illisible est ignorée.
 */
export function lireRegistre(dir, existe, deps = {}) {
  const fsx = deps.fs || fs;
  if (!fsx.existsSync(dir)) return [];
  const entrees = [];
  for (const nom of fsx.readdirSync(dir)) {
    if (!nom.endsWith('.json') || nom.startsWith('.')) continue;
    const fichier = path.join(dir, nom);
    let entree;
    try {
      entree = JSON.parse(fsx.readFileSync(fichier, 'utf8'));
    } catch {
      continue;
    }
    if (!entree || typeof entree.plan !== 'string' || !existe(entree.plan)) {
      try {
        fsx.unlinkSync(fichier);
      } catch {
        // déjà supprimée par un rendu concurrent
      }
      continue;
    }
    entrees.push(entree);
  }
  return entrees.sort(
    (a, b) => String(b.horodatage).localeCompare(String(a.horodatage)) || String(a.plan).localeCompare(String(b.plan))
  );
}

// ---------------------------------------------------------------------------
// Rapport (D6)
// ---------------------------------------------------------------------------

/**
 * Le JSON de `--rapport` : le contrat que SKILL-144 consomme. SKILL-163 y
 * ajoute `mouvements` (la liste de `mouvements()`, `null` hors promotion) et
 * `annulation` (la commande d'annulation, `null` hors promotion).
 */
export function rapport({
  etat,
  enAttente = [],
  aJuger = [],
  derives = [],
  sessionsAVerifier = [],
  ligne,
  lien,
  depuis = null,
  faitesGardees = [],
  mouvements: mvts = null,
  annulation = null,
  aRevoir = [],
}) {
  return {
    mouvements: mvts,
    annulation,
    ligne,
    lien,
    depuis,
    voies: etat.voies.map((v) => ({
      id: v.id,
      vague: v.vague,
      marqueur: v.marqueur,
      tickets: v.tickets.map((t) => t.id),
      etapes: v.etapes,
      fichiers: v.fichiers,
    })),
    enAttente: enAttente.map((e) => ({ id: e.id, commit: e.commit ?? null, rattachement: e.rattachement })),
    aJuger: aJuger.map((t) => ({ id: t.id, commit: t.commit, sujet: t.sujet })),
    derives,
    // SKILL-215 : les sessions dont le libellé cite un ticket étranger à leur voie.
    sessionsAVerifier: sessionsAVerifier.map((s) => ({ voie: s.voie, libelle: s.libelle, etrangers: s.etrangers })),
    // SKILL-231 : les voies dont la disjonction est à refaire (ligne « disjonction à refaire »).
    aRevoir,
    faitesGardees,
  };
}

// ---------------------------------------------------------------------------
// Arguments
// ---------------------------------------------------------------------------

const DRAPEAUX_PAGE = {
  '--plan': { cle: 'plan', valeur: true },
  '--main': { cle: 'main', valeur: true },
  '--conv': { cle: 'conv', valeur: true, repete: true },
  '--conv-orpheline': { cle: 'convOrpheline', valeur: true, repete: true },
  '--signaler': { cle: 'signaler', valeur: true, repete: true },
  '--ecarter': { cle: 'ecarter', valeur: true, repete: true },
  '--fait': { cle: 'fait', valeur: true, repete: true },
  '--pas-fait': { cle: 'pasFait', valeur: true, repete: true },
  // SKILL-214 : un geste humain objet déclaré fait, ou plus fait — par son
  // `id`, reporté par la page (`gestesFaits`), jamais écrit dans le plan.
  // Distincts de `--fait`, qui ne vise que des voies.
  '--geste-fait': { cle: 'gesteFait', valeur: true, repete: true },
  '--geste-pas-fait': { cle: 'gestePasFait', valeur: true, repete: true },
  // SKILL-213 : l'état du `pull` de l'Étape 0 a trois valeurs — réussi, échoué,
  // inconnu (aucun des deux drapeaux) —, car un succès ne se déduit pas d'une
  // absence (P5). La cause vient d'un FICHIER (le stderr de git porte apostrophes
  // et guillemets), jamais d'un argument shell : même choix que `--ligne-depuis`.
  '--pull-ok': { cle: 'pullOk', valeur: false },
  '--pull-echoue': { cle: 'pullEchoue', valeur: false },
  '--pull-cause-fichier': { cle: 'pullCauseFichier', valeur: true },
  // SKILL-231 : l'agent atteste avoir lancé `escalations` pour CE rendu, puis
  // nomme les tickets du plan qui y figurent ; `--disjoint` / `--recouvre` lèvent
  // l'état « disjonction à refaire » d'une voie. Hérités par `promouvoir`,
  // `annuler` et `fermer`.
  '--escalations-lues': { cle: 'escalationsLues', valeur: false },
  '--escalade': { cle: 'escalade', valeur: true, repete: true },
  '--disjoint': { cle: 'disjoint', valeur: true, repete: true },
  '--recouvre': { cle: 'recouvre', valeur: true, repete: true },
  '--rapport': { cle: 'rapport', valeur: false },
  '--home': { cle: 'home', valeur: true },
};

const DRAPEAUX_FERMER = Object.fromEntries(Object.entries(DRAPEAUX_PAGE).filter(([nom]) => nom !== '--rapport'));

const DRAPEAUX_PROMOUVOIR = { ...DRAPEAUX_PAGE, '--empreinte': { cle: 'empreinte', valeur: true } };

const DRAPEAUX_EXTRAIRE = {
  '--plan': { cle: 'plan', valeur: true },
  '--vers': { cle: 'vers', valeur: true },
};

const DRAPEAUX_DEPOSER = {
  '--depuis': { cle: 'depuis', valeur: true },
  '--plan': { cle: 'plan', valeur: true },
  '--empreinte': { cle: 'empreinte', valeur: true },
};

/**
 * SKILL-273 — la liste FERMÉE du verbe `voie`, en lecture seule. Hors de la
 * liste, en particulier, les drapeaux de `page` qui CHANGENT l'état que la page
 * enregistre (`--fait`, `--pas-fait`, `--disjoint`, `--recouvre`, `--signaler`,
 * `--ecarter`, `--geste-fait`, `--geste-pas-fait`) et `--rapport` : un verbe qui
 * n'écrit rien ne doit pas calculer sur un état que rien n'enregistre.
 * Exportée : `commands/go.md` est gardé contre elle (G1, suivi-voie-coherence).
 */
export const DRAPEAUX_VOIE = Object.freeze([
  '--plan',
  '--voie',
  '--main',
  '--conv',
  '--conv-orpheline',
  '--escalations-lues',
  '--escalade',
  '--pull-ok',
  '--pull-echoue',
  '--pull-cause-fichier',
  '--home',
]);

const DRAPEAUX_VERBE_VOIE = Object.fromEntries(
  DRAPEAUX_VOIE.map((nom) => [nom, nom === '--voie' ? { cle: 'voie', valeur: true } : DRAPEAUX_PAGE[nom]])
);

const VERBES = {
  page: { drapeaux: DRAPEAUX_PAGE, requis: ['--plan', '--main'] },
  promouvoir: { drapeaux: DRAPEAUX_PROMOUVOIR, requis: ['--plan', '--main'] },
  brouillon: {
    drapeaux: {
      '--plan': { cle: 'plan', valeur: true },
      '--replan-date': { cle: 'replanDate', valeur: true },
    },
    requis: ['--plan'],
  },
  abandonner: { drapeaux: { '--plan': { cle: 'plan', valeur: true } }, requis: ['--plan'] },
  extraire: { drapeaux: DRAPEAUX_EXTRAIRE, requis: ['--plan', '--vers'] },
  deposer: { drapeaux: DRAPEAUX_DEPOSER, requis: ['--depuis', '--plan'] },
  // SKILL-163 (D1) : mêmes drapeaux que `page` — la page restaurée se rend
  // avec les conversations et voies faites que l'agent seul voit.
  annuler: { drapeaux: DRAPEAUX_PAGE, requis: ['--plan', '--main'] },
  // SKILL-165 : mêmes drapeaux que `page` SAUF `--rapport` — le rapport est le
  // contrat d'absorption (Étape 3ter), sans objet à la fermeture.
  fermer: { drapeaux: DRAPEAUX_FERMER, requis: ['--plan', '--main'] },
  // SKILL-273 : l'état d'UNE voie, en lecture seule (`verbeVoie`) — liste fermée
  // `DRAPEAUX_VOIE`.
  voie: { drapeaux: DRAPEAUX_VERBE_VOIE, requis: ['--plan', '--voie', '--main'] },
  // SKILL-169 : listes fermées propres — ni `--home` (aucun registre touché),
  // ni les drapeaux de rendu. La phrase du verdict vient d'un FICHIER
  // (`--ligne-depuis`), jamais d'un argument shell.
  possibilites: { drapeaux: { '--main': { cle: 'main', valeur: true } }, requis: ['--main'] },
  verdict: {
    drapeaux: {
      '--plan': { cle: 'plan', valeur: true },
      '--main': { cle: 'main', valeur: true },
      '--verdict': { cle: 'verdict', valeur: true },
      '--ligne-depuis': { cle: 'ligneDepuis', valeur: true },
      '--possibilite': { cle: 'possibilite', valeur: true },
    },
    requis: ['--plan', '--main', '--verdict', '--ligne-depuis'],
  },
};

/**
 * Liste fermée : un verbe inconnu, un drapeau inconnu, un drapeau valué sans
 * valeur, un drapeau non répétable répété ou un positionnel superflu lèvent
 * une `Error` — jamais de valeur inventée, jamais de jeton avalé en silence.
 */
export function parseArgs(argv) {
  const [verbe, ...reste] = argv;
  if (!verbe || !Object.prototype.hasOwnProperty.call(VERBES, verbe)) {
    throw new Error(`verbe inconnu « ${verbe ?? ''} » — attendu : ${Object.keys(VERBES).join(', ')}`);
  }
  const { drapeaux, requis } = VERBES[verbe];
  const opts = {};
  for (const d of Object.values(drapeaux)) {
    if (d.repete) opts[d.cle] = [];
  }
  for (let i = 0; i < reste.length; i++) {
    const jeton = reste[i];
    if (!jeton.startsWith('--')) throw new Error(`positionnel superflu « ${jeton} »`);
    const d = drapeaux[jeton];
    if (!d) throw new Error(`drapeau inconnu pour \`${verbe}\` : ${jeton}`);
    let valeur = true;
    if (d.valeur) {
      const suivant = reste[i + 1];
      if (suivant === undefined || suivant.startsWith('--')) throw new Error(`${jeton} attend une valeur`);
      valeur = suivant;
      i++;
    }
    if (d.repete) opts[d.cle].push(valeur);
    else if (opts[d.cle] !== undefined) throw new Error(`${jeton} donné deux fois`);
    else opts[d.cle] = valeur;
  }
  for (const r of requis) {
    if (opts[drapeaux[r].cle] === undefined) throw new Error(`${r} est requis pour \`${verbe}\``);
  }
  if (opts.pullOk === true && opts.pullEchoue === true) {
    throw new Error('--pull-ok et --pull-echoue s’excluent : le pull a réussi ou échoué, pas les deux');
  }
  if (opts.pullCauseFichier !== undefined && opts.pullEchoue !== true) {
    throw new Error('--pull-cause-fichier exige --pull-echoue : une cause n’existe que pour un pull en échec');
  }
  if (opts.escalade !== undefined && opts.escalade.length > 0 && opts.escalationsLues !== true) {
    throw new Error('--escalade exige --escalations-lues : une escalade ne se déclare que sur la lecture de `escalations` pour ce rendu');
  }
  if (opts.replanDate !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(opts.replanDate)) {
    throw new Error(`--replan-date attend AAAA-MM-JJ, reçu « ${opts.replanDate} »`);
  }
  if (opts.empreinte !== undefined && !/^[0-9a-f]{12}$/.test(opts.empreinte)) {
    throw new Error(`--empreinte attend 12 hex, reçu « ${opts.empreinte} »`);
  }
  return { verbe, opts };
}

// ---------------------------------------------------------------------------
// Orchestrateur
// ---------------------------------------------------------------------------

function defaultRun(cmd, args) {
  return spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
}

class Refus extends Error {}

/**
 * SKILL-273 : la voie demandée n'est pas dans un plan qui, lui, se rend — code
 * de sortie 2, distinct du 1 de tout autre refus (`main`).
 */
class VoieIntrouvable extends Error {}

/** Lecture git. Le seul appel en écriture de l'outil est `gitCommitOnly` (SKILL-169). */
function gitLecture(run, main, args) {
  return appelGit(run, main, args);
}

/**
 * Le SEUL appel git en écriture de l'outil (SKILL-169, `verdict`) : un commit
 * borné au chemin nommé (`--only`), jamais un `push`. `--only` rejoue le
 * WORKING TREE du chemin : d'où la garde `status --porcelain` qui le précède.
 */
function gitCommitOnly(run, main, message, relatif) {
  return appelGit(run, main, ['commit', '--only', '-m', message, '--', relatif]);
}

function appelGit(run, main, args) {
  let res;
  try {
    res = run('git', ['-C', main, '-c', 'core.quotepath=false', ...args]);
  } catch (err) {
    return { ok: false, stdout: '', stderr: err.message };
  }
  if (!res || res.error) return { ok: false, stdout: '', stderr: res?.error?.message ?? 'git indisponible' };
  return { ok: res.status === 0, stdout: res.stdout || '', stderr: res.stderr || '' };
}

function lireSiExiste(fsx, fichier) {
  try {
    return fsx.readFileSync(fichier, 'utf8');
  } catch {
    return null;
  }
}

/** Garantit un `.gitignore` à une étoile dans `dir` avant toute écriture. */
function garantirGitignore(fsx, dir) {
  fsx.mkdirSync(dir, { recursive: true });
  const cible = path.join(dir, '.gitignore');
  const actuel = lireSiExiste(fsx, cible);
  if (actuel !== null && actuel.trim() === '*') return;
  try {
    fsx.writeFileSync(cible, '*\n');
  } catch (err) {
    // Un rendu concurrent a pu le poser au même instant : seul compte le résultat.
    const relu = lireSiExiste(fsx, cible);
    if (relu === null || relu.trim() !== '*') throw err;
  }
}

function baseDuPlan(chemin) {
  if (chemin.endsWith('.draft.json')) return chemin.slice(0, -'.draft.json'.length);
  if (chemin.endsWith('.json')) return chemin.slice(0, -'.json'.length);
  return null;
}

function lienFichier(chemin) {
  return pathToFileURL(chemin).href;
}

/** `enfant` est `parent` lui-même ou vit dessous (comparaison de chemins résolus). */
function contientChemin(parent, enfant) {
  const rel = path.relative(parent, enfant);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
}

/**
 * Les worktrees du dépôt AUTRES que `main` (SKILL-207, Décision 3), lus par
 * `git worktree list --porcelain`. Un worktree peut être rangé SOUS `main`
 * (`.claude/worktrees/<nom>`) : un chemin relatif sans `..` y entre alors, et
 * seul ce constat l'écarte. Lecture en échec → aucun (rien n'est écarté).
 */
function worktreesHorsMain(run, main) {
  const r = gitLecture(run, main, ['worktree', 'list', '--porcelain']);
  if (!r.ok) return [];
  return r.stdout
    .split(/\r?\n/)
    .filter((l) => l.startsWith('worktree '))
    .map((l) => path.resolve(l.slice('worktree '.length)))
    .filter((wt) => path.relative(main, wt) !== '');
}

/**
 * Tout le calcul d'un rendu, SANS aucune écriture : un refus ici laisse le
 * disque intact (c'est ce qui rend `promouvoir` sûr à rater).
 */
function preparerRendu({ opts, planTexte, cheminPlan, brouillon, fsx, run, home, now, etatRestaure = null }) {
  const { plan, avertissements } = lirePlan(planTexte);
  const main = path.resolve(opts.main);
  const head = gitLecture(run, main, ['rev-parse', 'HEAD']);
  if (!head.ok) throw new Refus(`--main n'est pas un dépôt git lisible : ${main} (${head.stderr.trim()})`);
  const shaHead = head.stdout.trim();
  const shaCourt = shaHead.slice(0, 8);

  const texteBacklog = lireSiExiste(fsx, path.join(main, 'backlog.json'));
  let backlog = null;
  if (texteBacklog !== null) {
    try {
      backlog = JSON.parse(texteBacklog);
    } catch (err) {
      throw new Refus(`backlog.json illisible dans ${main} : ${err.message}`);
    }
  }
  const statuts = statutsDe(backlog);

  const idsVoies = new Set(toutesLesVoies(plan).map(({ voie }) => voie.id));
  const conversations = opts.conv.map((c) => {
    const i = c.indexOf('=');
    if (i <= 0 || i === c.length - 1) throw new Refus(`--conv attend voie=libellé, reçu « ${c} »`);
    return { voie: c.slice(0, i), libelle: c.slice(i + 1) };
  });
  for (const id of [...conversations.map((c) => c.voie), ...opts.fait, ...opts.pasFait]) {
    if (!idsVoies.has(id)) throw new Refus(`voie inconnue du plan : ${id}`);
  }
  // SKILL-215 : un libellé qui cite un ticket étranger à sa voie est signalé à
  // l'agent (jamais refusé : le rattachement reste fait).
  const ticketsDeVoie = new Map(toutesLesVoies(plan).map(({ voie }) => [voie.id, voie.tickets || []]));
  const sessionsAVerifier = [];
  for (const c of conversations) {
    const tickets = ticketsDeVoie.get(c.voie);
    const etrangers = etrangersALaVoie(c.libelle, tickets);
    if (etrangers.length > 0) sessionsAVerifier.push({ voie: c.voie, libelle: c.libelle, etrangers, porte: tickets });
  }
  for (const id of opts.fait) {
    if (opts.pasFait.includes(id)) throw new Refus(`--fait et --pas-fait sur la même voie : ${id}`);
  }
  // SKILL-214 : un id de `--geste-fait` / `--geste-pas-fait` désigne un geste
  // OBJET du plan (même régime que « voie inconnue du plan » de `--fait`).
  const gesteFait = opts.gesteFait || [];
  const gestePasFait = opts.gestePasFait || [];
  const gestesDuPlan = gestesObjets(plan);
  for (const id of [...gesteFait, ...gestePasFait]) {
    if (!gestesDuPlan.has(id)) throw new Refus(`geste inconnu du plan : ${id}`);
  }
  for (const id of gesteFait) {
    if (gestePasFait.includes(id)) throw new Refus(`--geste-fait et --geste-pas-fait sur le même geste : ${id}`);
  }

  // SKILL-231 : `--escalade` désigne un ticket DU PLAN (même régime que « voie
  // inconnue du plan ») ; `--disjoint` et `--recouvre` ne visent que des voies
  // du plan, et jamais une voie contre elle-même ni contre une concurrente qui
  // l'attend déjà par l'ordre des vagues (interblocage).
  const idsPlan = idsDuPlan(plan);
  const escalades = opts.escalade || [];
  for (const id of escalades) {
    if (!idsPlan.has(id)) throw new Refus(`--escalade : ticket inconnu du plan : ${id}`);
  }
  const disjoint = opts.disjoint || [];
  const recouvre = (opts.recouvre || []).map((s) => {
    const i = s.indexOf('=');
    if (i <= 0 || i === s.length - 1) throw new Refus(`--recouvre attend voie=concurrente, reçu « ${s} »`);
    return { voie: s.slice(0, i), concurrente: s.slice(i + 1) };
  });
  for (const id of [...disjoint, ...recouvre.flatMap((r) => [r.voie, r.concurrente])]) {
    if (!idsVoies.has(id)) throw new Refus(`voie inconnue du plan : ${id}`);
  }
  for (const r of recouvre) {
    if (r.voie === r.concurrente) throw new Refus(`--recouvre ${r.voie}=${r.concurrente} : la concurrente est la voie elle-même`);
    if (disjoint.includes(r.voie)) throw new Refus(`--disjoint et --recouvre sur la même voie : ${r.voie}`);
  }
  const attenduesParVague = vaguesAttendues(plan);
  const vagueDeVoie = new Map(toutesLesVoies(plan).map(({ vague, voie }) => [voie.id, vague.id]));
  for (const r of recouvre) {
    if (attenduesParVague.get(vagueDeVoie.get(r.concurrente)).has(vagueDeVoie.get(r.voie))) {
      throw new Refus(
        `--recouvre ${r.voie}=${r.concurrente} : interblocage — la vague de ${r.concurrente} attend, directement ou non, la vague de ${r.voie}`
      );
    }
  }

  const base = baseDuPlan(cheminPlan);
  const pageDefinitive = `${base}.html`;
  const pageSortie = brouillon ? `${base}.draft.html` : pageDefinitive;
  let etatPrec = lireEtatPrecedent(lireSiExiste(fsx, pageDefinitive));
  if (etatRestaure) {
    // `annuler` (D1 de SKILL-163) : la borne reste celle de la page courante
    // (le delta depuis le dernier point), mais l'état reporté est celui
    // d'AVANT le geste — un ticket placé par le geste revient en attente, une
    // voie faite élaguée revient faite.
    etatPrec = {
      sha: etatPrec ? etatPrec.sha : null,
      borne: etatPrec ? etatPrec.borne : null,
      enAttente: etatRestaure.enAttente,
      faites: etatRestaure.faites,
      ecartes: etatRestaure.ecartes,
      // SKILL-213 : comme `sha` et `borne`, ces quatre-là restent ceux de la page
      // COURANTE — `lancablesBorne` est lié à la borne, qui est reprise d'elle.
      lancables: etatPrec ? etatPrec.lancables : null,
      lancablesBorne: etatPrec ? etatPrec.lancablesBorne : null,
      datesWip: etatPrec ? etatPrec.datesWip : {},
      datesFin: etatPrec ? etatPrec.datesFin : {},
      // SKILL-214 : comme `faites`, l'état d'AVANT le geste.
      gestesFaits: etatRestaure.gestesFaits,
      // SKILL-231 : de même, l'état d'AVANT le geste.
      escaladees: etatRestaure.escaladees,
      aRevoir: etatRestaure.aRevoir,
      recouvrements: etatRestaure.recouvrements,
    };
  }

  let borne = bornePour(etatPrec, shaHead);
  let shaMort = null;
  if (borne && !gitLecture(run, main, ['cat-file', '-e', `${borne}^{commit}`]).ok) {
    shaMort = borne;
    borne = null;
  }

  let nes = { rattaches: [], aJuger: [] };
  let trans = [];
  if (borne) {
    const log = gitLecture(run, main, ['log', '--diff-filter=A', '--name-only', `--format=${FORMAT_GIT_LOG}`, `${borne}..HEAD`, '--', 'specs/']);
    if (log.ok) {
      const lire = (fichier, commit) => {
        const r = gitLecture(run, main, ['show', `${commit}:${fichier}`]);
        return r.ok ? idDuFrontmatter(r.stdout) : null;
      };
      nes = ticketsNes(log.stdout, lire, idsPlan);
    }
    const avant = gitLecture(run, main, ['show', `${borne}:backlog.json`]);
    if (avant.ok && backlog) {
      try {
        trans = transitions(JSON.parse(avant.stdout), backlog, idsPlan);
      } catch {
        trans = [];
      }
    }
  }

  const enAttentePrec = etatPrec ? etatPrec.enAttente : [];
  const connus = new Set(statuts ? statuts.keys() : []);
  for (const id of opts.signaler) {
    if (!connus.has(id)) throw new Refus(`--signaler : ticket inconnu du backlog : ${id}`);
  }
  for (const id of opts.ecarter) {
    if (!connus.has(id) && !enAttentePrec.some((e) => e.id === id)) {
      throw new Refus(`--ecarter : ticket inconnu du backlog : ${id}`);
    }
  }
  const signales = opts.signaler.map((id) => {
    const ne = nes.aJuger.find((t) => t.id === id) || nes.rattaches.find((t) => t.id === id);
    return { id, commit: ne ? ne.commit : null };
  });
  const ecartes = majEcartes(etatPrec ? etatPrec.ecartes : [], {
    ecarter: opts.ecarter,
    signaler: opts.signaler,
    nes: [...nes.rattaches, ...nes.aJuger].map((t) => t.id),
  });
  // Les écarts du rendu courant s'appliquent tous, même ceux qu'il est inutile
  // de reporter (ticket en attente venu d'une plage plus ancienne).
  const ecartesEffectifs = new Set([...ecartes, ...opts.ecarter]);
  const enAttente = majEnAttente(enAttentePrec, {
    rattaches: nes.rattaches,
    signales,
    ecartes: [...ecartesEffectifs],
    idsPlan,
  });
  const dansEnAttente = new Set(enAttente.map((e) => e.id));
  const aJuger = nes.aJuger.filter((t) => !dansEnAttente.has(t.id) && !ecartesEffectifs.has(t.id));

  const faitesPrec = etatPrec ? etatPrec.faites : [];
  const faitesGardees = faitesPrec.filter((id) => idsVoies.has(id) && !opts.pasFait.includes(id));
  const faites = [...new Set([...faitesGardees, ...opts.fait])].filter((id) => idsVoies.has(id));
  // SKILL-214 : `faites` reste voies seulement ; les gestes ont leur propre état.
  const gestesFaits = majGestesFaits(etatPrec ? etatPrec.gestesFaits : [], gestesDuPlan, {
    fait: gesteFait,
    pasFait: gestePasFait,
  });

  const etat = deriverEtat({
    plan,
    backlog,
    conversations,
    faites,
    escalationsLues: opts.escalationsLues === true,
    escalades,
    escaladeesPrec: etatPrec ? etatPrec.escaladees : [],
    aRevoirPrec: etatPrec ? etatPrec.aRevoir : [],
    recouvrementsPrec: etatPrec ? etatPrec.recouvrements : [],
    disjoint,
    recouvre,
  });
  const derives = [...etat.derives];
  for (const titre of opts.convOrpheline) derives.push(`conversation non rattachée : « ${titre} »`);
  if (shaMort) derives.push(`SHA mort : la page précédente portait ${shaMort}, inconnu du dépôt — premier point`);

  // SKILL-213 : l'état du pull (`ok` / `echec` / `null` = inconnu) et sa cause,
  // reçus de l'agent. Un fichier de cause illisible est une dérive, pas un refus.
  let pull = null;
  if (opts.pullOk === true) pull = 'ok';
  else if (opts.pullEchoue === true) pull = 'echec';
  let pullCause = null;
  if (opts.pullCauseFichier !== undefined) {
    const texteCause = lireSiExiste(fsx, path.resolve(opts.pullCauseFichier));
    if (texteCause === null) derives.push(`cause du pull illisible : ${opts.pullCauseFichier}`);
    else pullCause = causeDuPull(texteCause);
  }

  // SKILL-213 : les voies lançables, et celles qui le sont devenues depuis le
  // dernier point. La référence est liée à la borne : nulle quand la borne l'est
  // (premier point, SHA mort, page d'avant le ticket) ; `HEAD` inchangé depuis le
  // rendu précédent → SA référence (la branche de `bornePour` qui réutilise la
  // borne) ; sinon les lançables de ce rendu-là.
  const lancables = etat.voies.filter((v) => v.commandeActive).map((v) => v.id);
  let lancablesBorne = null;
  if (borne !== null && etatPrec) {
    lancablesBorne = (memeCommit(etatPrec.sha, shaHead) ? etatPrec.lancablesBorne : etatPrec.lancables) ?? null;
  }
  const devenusLancables = lancablesBorne === null ? null : lancables.filter((id) => !lancablesBorne.includes(id));

  // SKILL-213 : dates de transition, lues dans l'historique git de `main` et
  // reportées par la page (cf. `appliquerDates`).
  const { datesWip, datesFin } = appliquerDates(
    etat,
    { datesWip: etatPrec ? etatPrec.datesWip : {}, datesFin: etatPrec ? etatPrec.datesFin : {} },
    (id, fichier, cherches) => lireDateTransition(run, main, id, fichier, cherches)
  );

  // SKILL-207 : une maquette n'est rendue que si c'est un FICHIER de `main` —
  // pas d'un worktree rangé sous `main`, dont le lien mourrait avec lui ;
  // sinon, et pour chaque entrée invalide, une dérive — jamais un refus.
  const { valides: maquettesValides, invalides: maquettesInvalides } = maquettesDuPlan(plan);
  const maquettes = [];
  const worktrees = maquettesValides.length > 0 ? worktreesHorsMain(run, main) : [];
  for (const { titre, chemin } of maquettesValides) {
    const absolu = path.resolve(main, chemin);
    if (worktrees.some((wt) => contientChemin(wt, absolu))) {
      derives.push(`maquette pas encore sur main : ${chemin}`);
      continue;
    }
    let fichier = false;
    try {
      fichier = fsx.statSync(absolu).isFile();
    } catch {
      fichier = false;
    }
    if (fichier) maquettes.push({ titre, lien: lienFichier(absolu) });
    else derives.push(`maquette introuvable : ${chemin}`);
  }
  derives.push(...maquettesInvalides);

  const ouverts = [...nes.rattaches, ...nes.aJuger]
    .map((t) => t.id)
    .filter((id) => idsPlan.has(id) || dansEnAttente.has(id));
  const depuis = ligneDepuis({ borne, shaMort, transitions: trans, ouverts });
  const depot = path.basename(main);
  const ligne = ligneEtat({
    sujet: plan.sujet,
    depot,
    sha: shaCourt,
    progression: etat.progression,
    voiesLibres: etat.voiesLibres,
    sansEtats: etat.sansEtats,
    pullEchoue: opts.pullEchoue === true,
    brouillon,
    termine: etat.termine,
  });

  const genere = now().toISOString();
  const dirSuivi = path.join(home, '.claude', 'suivi');
  const indexHtml = path.join(dirSuivi, 'index.html');
  const donnees = {
    version: 1,
    sujet: plan.sujet,
    depot,
    sha: shaCourt,
    borne,
    genere,
    brouillon,
    pullEchoue: opts.pullEchoue === true,
    pull,
    pullCause,
    // SKILL-213 : le chemin absolu du checkout main, en barres obliques.
    racine: main.replace(/\\/g, '/'),
    sansEtats: etat.sansEtats,
    depuis,
    // La ligne différentielle en structure (les valeurs mêmes de `ligneDepuis`).
    depuisDetail: { borne, shaMort, transitions: trans, ouverts },
    lancables,
    lancablesBorne,
    devenusLancables,
    datesWip,
    datesFin,
    ligne,
    progression: etat.progression,
    vagues: etat.vagues,
    voies: etat.voies,
    maintenant: etat.maintenant,
    puis: etat.puis,
    fait: etat.fait,
    voiesLibres: etat.voiesLibres,
    termine: etat.termine,
    horsVagues: etat.horsVagues,
    // SKILL-262 : `[{ id, statut, titre, fichier }]`, `[]` sans la clé.
    aMaturer: etat.aMaturer,
    // SKILL-214 : `[{ texte, id, fait }]` et `[{ texte, voies, nature, gravite }]`.
    gestesHumains: (plan.gestesHumains || []).map((g) => normaliserGeste(g, gestesFaits)),
    alertes: (plan.alertes || []).map(normaliserAlerte),
    // SKILL-207 : `{ titre, lien }` des maquettes présentes dans `main` ; `[]` sans la clé.
    maquettes,
    // Posée par `promouvoir` seul, tant que le geste d'écriture est ouvert
    // (D1 de SKILL-163) ; tout autre rendu la laisse à `null` et clôt le geste.
    modification: null,
    enAttente,
    conversationsOrphelines: opts.convOrpheline,
    derives,
    faites,
    ecartes,
    // SKILL-214 : reporté d'un rendu au suivant, comme `faites`.
    gestesFaits,
    // SKILL-231 : reportés d'un rendu au suivant, comme `faites`.
    escaladees: etat.escaladees,
    aRevoir: etat.aRevoir,
    recouvrements: etat.recouvrements,
    index: lienFichier(indexHtml),
  };

  return {
    avertissements,
    etat,
    aRevoir: etat.aRevoir,
    donnees,
    enAttente,
    aJuger,
    derives,
    sessionsAVerifier,
    ligne,
    depuis,
    genere,
    shaCourt,
    depot,
    pageSortie,
    dirSuivi,
    indexHtml,
    faitesGardees,
    sujet: plan.sujet,
    plan,
  };
}

function ecrireRendu(r, { cheminPlan, brouillon, fsx, platform, gabaritPage, gabaritIndex }) {
  garantirGitignore(fsx, path.dirname(r.pageSortie));
  fsx.writeFileSync(r.pageSortie, injecter(gabaritPage, r.donnees, { genere: r.genere, sha: r.shaCourt }));
  if (brouillon) return;
  garantirGitignore(fsx, r.dirSuivi);
  const dirRegistre = path.join(r.dirSuivi, 'registre');
  ecrireEntreeRegistre(
    dirRegistre,
    {
      plan: path.resolve(cheminPlan),
      page: path.resolve(r.pageSortie),
      sujet: r.sujet,
      depot: r.depot,
      ligne: r.ligne,
      horodatage: r.genere,
      sha: r.shaCourt,
      termine: r.etat.termine,
    },
    { fs: fsx, platform }
  );
  ecrireIndex(fsx, r.dirSuivi, gabaritIndex, r.genere);
}

/**
 * Réécrit l'index global depuis le registre. `lireRegistre` élague au passage
 * toute entrée dont le plan n'existe plus — c'est ce qui retire de l'index un
 * plan supprimé par `annuler` après un `init` (SKILL-163).
 */
function ecrireIndex(fsx, dirSuivi, gabaritIndex, genere) {
  garantirGitignore(fsx, dirSuivi);
  const dirRegistre = path.join(dirSuivi, 'registre');
  const plans = lireRegistre(dirRegistre, (p) => fsx.existsSync(p), { fs: fsx }).map((e) => ({
    ...e,
    lienPage: lienFichier(e.page),
  }));
  ecrireAtomique(fsx, path.join(dirSuivi, 'index.html'), injecter(gabaritIndex, { version: 1, plans }, { genere, sha: '' }));
}

/**
 * `mvts` : les lignes de mouvement d'une promotion (SKILL-163, D1) — `null`
 * hors promotion. Sans `--rapport`, elles suivent les lignes habituelles, une
 * `modifié : …` chacune, puis la ligne `annuler : …` ; avec `--rapport`, elles
 * n'existent que dans le JSON (`mouvements`, `annulation`).
 * `prevPerdue` : promotion d'un geste ouvert dont la `.prev` est illisible —
 * les mouvements sont inconnus et l'annulation impossible ; la sortie le dit
 * (`--rapport` : `mouvements` et `annulation` à `null`).
 */
function sortie(r, { rapportDemande, stdout, lien, promotion, mvts = null, prevPerdue = false, lignesFin = [] }) {
  if (rapportDemande) {
    stdout(
      `${JSON.stringify(
        rapport({
          etat: r.etat,
          enAttente: r.enAttente,
          aJuger: r.aJuger,
          derives: r.derives,
          sessionsAVerifier: r.sessionsAVerifier,
          ligne: r.ligne,
          lien,
          depuis: r.depuis,
          faitesGardees: promotion ? r.faitesGardees : [],
          aRevoir: r.aRevoir,
          mouvements: mvts,
          annulation: mvts === null ? null : ANNULATION,
        })
      )}\n`
    );
    return;
  }
  const lignes = [r.ligne, `  ${lien}`];
  if (r.aJuger.length > 0) lignes.push(`à juger : ${r.aJuger.map((t) => t.id).join(', ')}`);
  for (const s of r.sessionsAVerifier) {
    const porte = s.porte.length > 0 ? `la voie porte ${s.porte.join(', ')}` : 'la voie ne porte aucun ticket';
    lignes.push(`session à vérifier : « ${s.libelle} » (${s.voie}) nomme ${s.etrangers.join(', ')}, ${porte}`);
  }
  // SKILL-231 : une ligne par voie dont la disjonction est à refaire.
  for (const id of r.aRevoir) lignes.push(`disjonction à refaire : ${id}`);
  if (r.derives.length > 0) lignes.push(`dérives : ${r.derives.join(' · ')}`);
  if (promotion && r.faitesGardees.length > 0) lignes.push(`voies faites gardées : ${r.faitesGardees.join(', ')}`);
  if (prevPerdue) {
    lignes.push(`modifié : inconnu — ${PREV_PERDUE}`);
    lignes.push(`annuler : impossible — ${PREV_PERDUE}`);
  } else if (mvts !== null) {
    if (mvts.length === 0) lignes.push('modifié : aucun changement de structure');
    for (const m of mvts) lignes.push(`modifié : ${m}`);
    lignes.push(`annuler : ${ANNULATION}`);
  }
  lignes.push(...lignesFin);
  stdout(`${lignes.join('\n')}\n`);
}

function refuserPrev(verbe, chemin) {
  if (chemin.endsWith('.prev.json')) {
    throw new Refus(`${verbe} refuse une copie précédente .prev.json — ce n'est pas un plan : ${chemin}`);
  }
}

/** La date LOCALE (AAAA-MM-JJ) d'un instant — celle du rendu, jamais `replan`. */
function dateLocale(d) {
  const deux = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
}

function parserSiPossible(texte) {
  if (texte === null) return null;
  try {
    return JSON.parse(texte);
  } catch {
    return null;
  }
}

/**
 * Le geste d'écriture d'une promotion (D1 de SKILL-163), calculé SANS écrire.
 * Page courante sans `modification` → PREMIÈRE promotion du geste : la `.prev`
 * sera le plan actuel (s'il existe), `etatAvant` l'état de la page courante.
 * `modification` présente → amendement du même geste : `.prev`, `etatAvant` et
 * `creation` reportés ; les mouvements sont recalculés contre la `.prev`
 * (diff CUMULÉ du geste).
 */
/**
 * SKILL-231 : les trois données d'escalade et de disjonction, pour `etatAvant`,
 * SEULEMENT quand elles ne sont pas vides — un `etatAvant` d'avant le ticket, ou
 * sans escalade en cours, reste octet pour octet celui que SKILL-214 écrivait.
 */
function disjonctionAvant({ escaladees, aRevoir, recouvrements }) {
  const o = {};
  if (escaladees.length > 0) o.escaladees = escaladees;
  if (aRevoir.length > 0) o.aRevoir = aRevoir;
  if (recouvrements.length > 0) o.recouvrements = recouvrements;
  return o;
}

function gestePromotion({ fsx, cheminPlan, planApres, pageDefinitive }) {
  const prev = `${baseDuPlan(cheminPlan)}.prev.json`;
  const htmlPage = lireSiExiste(fsx, pageDefinitive);
  const donneesPage = lireDonnees(htmlPage) || {};
  const ouvert = donneesPage.modification && typeof donneesPage.modification === 'object';
  if (ouvert) {
    const creation = donneesPage.modification.creation === true;
    const ea = donneesPage.etatAvant || {};
    const etatAvant = {
      enAttente: Array.isArray(ea.enAttente) ? ea.enAttente : [],
      faites: Array.isArray(ea.faites) ? ea.faites : [],
      ecartes: Array.isArray(ea.ecartes) ? ea.ecartes : [],
      // SKILL-214 : reporté par l'amendement, comme `faites`.
      gestesFaits: pairesDeGestes(ea.gestesFaits),
      // SKILL-231 : de même ; absents quand ils sont vides (`disjonctionAvant`).
      ...disjonctionAvant({
        escaladees: listeDIds(ea.escaladees) ?? [],
        aRevoir: listeDIds(ea.aRevoir) ?? [],
        recouvrements: pairesDeRecouvrement(ea.recouvrements),
      }),
    };
    // `.prev` illisible alors que le geste la suppose : pas de diff inventé
    // (`null`), et la sortie ne promet pas l'annulation (`prevPerdue`) —
    // `annuler` refuserait, « copie précédente introuvable ».
    const planAvant = creation ? null : parserSiPossible(lireSiExiste(fsx, prev));
    const mvts = creation || planAvant === null ? null : mouvements(planAvant, planApres);
    return { premiere: false, prev, creation, etatAvant, mvts, octetsPlan: null };
  }
  const octetsPlan = lireOctetsSiExiste(fsx, cheminPlan);
  const creation = octetsPlan === null;
  const precedent = lireEtatPrecedent(htmlPage);
  const etatAvant = {
    enAttente: precedent ? precedent.enAttente : [],
    faites: precedent ? precedent.faites : [],
    ecartes: precedent ? precedent.ecartes : [],
    // SKILL-214 : l'état des gestes d'avant le geste d'écriture.
    gestesFaits: precedent ? precedent.gestesFaits : [],
    // SKILL-231 : l'état de l'escalade et de la disjonction d'avant le geste.
    ...disjonctionAvant(precedent || { escaladees: [], aRevoir: [], recouvrements: [] }),
  };
  const mvts = creation ? null : mouvements(parserSiPossible(octetsPlan.toString('utf8')) || { vagues: [] }, planApres);
  return { premiere: true, prev, creation, etatAvant, mvts, octetsPlan };
}

function verbeRendu(verbe, opts, ctx) {
  const { fsx, stdout, stderr } = ctx;
  const cheminArg = path.resolve(opts.plan);
  const estBrouillon = cheminArg.endsWith('.draft.json');
  if (!cheminArg.endsWith('.json')) throw new Refus(`--plan attend un fichier .json : ${cheminArg}`);
  refuserPrev(verbe, cheminArg);
  if (verbe === 'promouvoir' && !estBrouillon) {
    throw new Refus(`promouvoir attend un brouillon .draft.json, reçu : ${cheminArg}`);
  }
  const planTexte = lireSiExiste(fsx, cheminArg);
  if (planTexte === null) throw new Refus(`plan introuvable : ${cheminArg}`);

  const promotion = verbe === 'promouvoir';
  if (promotion && opts.empreinte !== undefined) {
    // Comparée AVANT toute écriture (Portée 1) : un refus ici laisse le
    // brouillon et le plan intacts, aucune page n'est écrite.
    const empActuelle = empreinte(fsx.readFileSync(cheminArg));
    if (empActuelle !== opts.empreinte) {
      throw new Refus(
        `empreinte périmée : le brouillon est à ${empActuelle}, reçu ${opts.empreinte} — voir \`extraire\``
      );
    }
  }
  const cheminPlan = promotion ? `${baseDuPlan(cheminArg)}.json` : cheminArg;
  const brouillon = !promotion && estBrouillon;
  const r = preparerRendu({ opts, planTexte, cheminPlan, brouillon, fsx, run: ctx.run, home: ctx.home, now: ctx.now });
  for (const a of r.avertissements) stderr(`avertissement : ${a}\n`);

  let mvts = null;
  let prevPerdue = false;
  if (promotion) {
    // APRÈS `preparerRendu` (toutes ses validations : un refus n'écrit aucune
    // `.prev`) et AVANT le renommage (D1 de SKILL-163).
    const g = gestePromotion({ fsx, cheminPlan, planApres: r.plan, pageDefinitive: r.pageSortie });
    if (g.premiere) {
      if (!g.creation) ecrireAtomique(fsx, g.prev, g.octetsPlan);
      else if (fsx.existsSync(g.prev)) fsx.unlinkSync(g.prev); // `.prev` orpheline : jamais ressuscitée
    }
    r.donnees.modification = { date: dateLocale(new Date(r.genere)), mouvements: g.mvts, creation: g.creation };
    r.donnees.etatAvant = g.etatAvant;
    // Amendement dont la `.prev` est illisible : les mouvements restent
    // inconnus (`prevPerdue`) — jamais « aucun changement de structure », et
    // aucune annulation promise, qu'`annuler` refuserait.
    prevPerdue = !g.creation && g.mvts === null;
    mvts = g.creation ? mouvements(null, r.plan) : g.mvts;
    fsx.renameSync(cheminArg, cheminPlan);
    const pageBrouillon = `${baseDuPlan(cheminArg)}.draft.html`;
    if (fsx.existsSync(pageBrouillon)) fsx.unlinkSync(pageBrouillon);
  }
  ecrireRendu(r, { cheminPlan, brouillon, fsx, platform: ctx.platform, gabaritPage: ctx.gabaritPage(), gabaritIndex: ctx.gabaritIndex() });
  sortie(r, { rapportDemande: opts.rapport === true, stdout, lien: lienFichier(r.pageSortie), promotion, mvts, prevPerdue });
}

/**
 * SKILL-273 — `voie` : l'état d'UNE voie, tel que `page` le rendrait sur ces
 * drapeaux, en une ligne JSON. Lecture seule : aucune page, aucune `.prev`,
 * aucun registre ni index — `preparerRendu` ne fait aucune écriture, et ce verbe
 * n'appelle jamais `ecrireRendu`.
 *
 * Le calcul est CELUI de `preparerRendu`, page précédente comprise (`faites`,
 * `aRevoir`, `recouvrements`, `escaladees`, lus par `lireEtatPrecedent`) : aucun
 * prédicat de `commandeActive` / `raison` n'est recodé ici, et `deriverEtat` seul
 * perdrait l'état reporté par la page.
 *
 * Les drapeaux de `page` qui changent l'état sont hors de la liste fermée : leurs
 * clés sont posées vides, comme si `page` était lancé sans eux.
 *
 * L'id de voie se compare sans tenir compte de la casse ; la sortie rend l'id
 * canonique, tel que le plan l'écrit. Voie introuvable dans un plan qui se rend
 * → `VoieIntrouvable` (code 2), message qui liste les ids de voie du plan.
 */
function verbeVoie(opts, ctx) {
  const { fsx, stdout, stderr } = ctx;
  const cheminPlan = path.resolve(opts.plan);
  if (!cheminPlan.endsWith('.json')) throw new Refus(`--plan attend un fichier .json : ${cheminPlan}`);
  refuserPrev('voie', cheminPlan);
  if (cheminPlan.endsWith('.draft.json')) {
    throw new Refus(`voie refuse un brouillon .draft.json — on ne lance pas une voie d'un brouillon : ${cheminPlan}`);
  }
  const planTexte = lireSiExiste(fsx, cheminPlan);
  if (planTexte === null) throw new Refus(`plan introuvable : ${cheminPlan}`);

  const optsRendu = {
    ...opts,
    fait: [],
    pasFait: [],
    signaler: [],
    ecarter: [],
    gesteFait: [],
    gestePasFait: [],
    disjoint: [],
    recouvre: [],
  };
  const r = preparerRendu({ opts: optsRendu, planTexte, cheminPlan, brouillon: false, fsx, run: ctx.run, home: ctx.home, now: ctx.now });
  for (const a of r.avertissements) stderr(`avertissement : ${a}\n`);

  const voies = r.etat.voies;
  const cherche = opts.voie.toLowerCase();
  let v = voies.find((x) => x.id === opts.voie);
  if (!v) {
    const parCasse = voies.filter((x) => x.id.toLowerCase() === cherche);
    if (parCasse.length > 1) {
      throw new Refus(`--voie ${opts.voie} : ambiguë sans la casse — ${parCasse.map((x) => x.id).join(', ')}`);
    }
    v = parCasse[0];
  }
  if (!v) {
    const ids = voies.map((x) => x.id);
    throw new VoieIntrouvable(
      `voie introuvable dans ${path.basename(cheminPlan)} : ${opts.voie} — voies du plan : ${ids.length > 0 ? ids.join(', ') : 'aucune'}`
    );
  }

  const titre = typeof v.titre === 'string' && v.titre.trim() !== '' ? v.titre : null;
  const ligne = {
    plan: path.basename(baseDuPlan(cheminPlan)),
    sujet: r.sujet,
    voie: v.id,
    titre,
    vague: v.vague,
    marqueur: v.marqueur,
    humain: v.humain,
    tickets: v.tickets.map((t) => ({ id: t.id, statut: t.statut })),
    fichiers: v.fichiers,
    commande: v.commande,
    lancable: v.commandeActive === true,
    raison: v.raison,
  };
  stdout(`${JSON.stringify(ligne)}\n`);
}

/**
 * `annuler` (D1 de SKILL-163) : défait TOUT le geste d'écriture ouvert. Exige
 * que la page courante porte `modification` — c'est elle, pas la `.prev` sur
 * disque, qui dit que le geste est ouvert. Refusé aussi sur un `--plan` en
 * `.draft.json` / `.prev.json`, sans plan, ou sous un brouillon présent.
 *   - geste né d'un `init` (`creation`) → supprime le plan, sa page et une
 *     éventuelle `.prev`, puis réécrit l'index (le registre élague l'entrée) ;
 *   - sinon → renomme `.prev.json` sur le plan et rend la page en reprenant
 *     `etatAvant` comme état précédent ; la page rendue n'a pas de bandeau.
 * Toutes les vérifications, et le calcul du rendu, précèdent la première
 * écriture.
 */
function verbeAnnuler(opts, ctx) {
  const { fsx, stdout, stderr } = ctx;
  const plan = path.resolve(opts.plan);
  if (plan.endsWith('.draft.json') || !plan.endsWith('.json')) {
    throw new Refus(`annuler attend un plan <slug>.json (pas un brouillon) : ${plan}`);
  }
  refuserPrev('annuler', plan);
  if (!fsx.existsSync(plan)) throw new Refus(`plan introuvable : ${plan}`);
  const base = baseDuPlan(plan);
  const brouillon = `${base}.draft.json`;
  if (fsx.existsSync(brouillon)) {
    throw new Refus(`un brouillon est présent : ${brouillon} — tranche-le d'abord (reprendre ou \`abandonner\`), puis annule`);
  }
  const pageDefinitive = `${base}.html`;
  const d = lireDonnees(lireSiExiste(fsx, pageDefinitive)) || {};
  if (!d.modification || typeof d.modification !== 'object') {
    throw new Refus('rien à annuler — le geste est clos (la page ne porte plus de bandeau de modification)');
  }
  const prev = `${base}.prev.json`;

  if (d.modification.creation === true) {
    const cibles = [plan, pageDefinitive, prev].filter((f) => fsx.existsSync(f));
    for (const f of cibles) fsx.unlinkSync(f);
    ecrireIndex(fsx, path.join(ctx.home, '.claude', 'suivi'), ctx.gabaritIndex(), ctx.now().toISOString());
    stdout(`annulé : plan né du geste supprimé — ${cibles.join(', ')}\n`);
    return;
  }

  const texte = lireSiExiste(fsx, prev);
  if (texte === null) throw new Refus(`copie précédente introuvable : ${prev} — rien à restaurer`);
  const ea = d.etatAvant || {};
  const etatRestaure = {
    enAttente: Array.isArray(ea.enAttente) ? ea.enAttente : [],
    faites: Array.isArray(ea.faites) ? ea.faites : [],
    ecartes: Array.isArray(ea.ecartes) ? ea.ecartes.filter((id) => typeof id === 'string') : [],
    // SKILL-214 : les gestes faits d'avant le geste, comme `faites`.
    gestesFaits: pairesDeGestes(ea.gestesFaits),
    // SKILL-231 : l'escalade et la disjonction d'avant le geste, comme `faites`.
    escaladees: listeDIds(ea.escaladees) ?? [],
    aRevoir: listeDIds(ea.aRevoir) ?? [],
    recouvrements: pairesDeRecouvrement(ea.recouvrements),
  };
  const r = preparerRendu({
    opts,
    planTexte: texte,
    cheminPlan: plan,
    brouillon: false,
    fsx,
    run: ctx.run,
    home: ctx.home,
    now: ctx.now,
    etatRestaure,
  });
  for (const a of r.avertissements) stderr(`avertissement : ${a}\n`);
  fsx.renameSync(prev, plan);
  ecrireRendu(r, { cheminPlan: plan, brouillon: false, fsx, platform: ctx.platform, gabaritPage: ctx.gabaritPage(), gabaritIndex: ctx.gabaritIndex() });
  sortie(r, {
    rapportDemande: opts.rapport === true,
    stdout,
    lien: lienFichier(r.pageSortie),
    promotion: false,
    lignesFin: ['annulé : plan précédent restauré'],
  });
}

/**
 * `fermer` (SKILL-165) : range un plan TERMINÉ dans `<dossier>/_termines/` —
 * plan, `.prev` éventuelle et page —, écrit l'entrée de registre au chemin
 * neuf (le nom d'une entrée est l'empreinte du chemin du plan : on re-clé, on
 * n'édite pas ; l'ancienne s'élague d'elle-même au réécrire de l'index) et
 * réécrit l'index. Toutes les vérifications, et le calcul du rendu, précèdent
 * la première écriture.
 */
function verbeFermer(opts, ctx) {
  const { fsx, stdout, stderr } = ctx;
  const plan = path.resolve(opts.plan);
  if (plan.endsWith('.draft.json') || !plan.endsWith('.json')) {
    throw new Refus(`fermer attend un plan <slug>.json (pas un brouillon) : ${plan}`);
  }
  refuserPrev('fermer', plan);
  if (path.basename(path.dirname(plan)) === '_termines') {
    throw new Refus(`plan déjà fermé : ${plan}`);
  }
  if (!fsx.existsSync(plan)) throw new Refus(`plan introuvable : ${plan}`);
  const base = baseDuPlan(plan);
  const brouillon = `${base}.draft.json`;
  if (fsx.existsSync(brouillon)) {
    throw new Refus(`un brouillon est présent : ${brouillon} — tranche-le d'abord (reprendre ou \`abandonner\`), puis ferme`);
  }
  const dirTermines = path.join(path.dirname(plan), '_termines');
  const nom = path.basename(base);
  const prev = `${base}.prev.json`;
  const aDeplacer = fsx.existsSync(prev);
  const cibles = [`${nom}.json`, `${nom}.html`, ...(aDeplacer ? [`${nom}.prev.json`] : [])];
  for (const c of cibles) {
    if (fsx.existsSync(path.join(dirTermines, c))) {
      throw new Refus(`cible déjà présente en _termines/ : ${c} — pas d'écrasement (${path.join(dirTermines, c)})`);
    }
  }

  const r = preparerRendu({
    opts,
    planTexte: fsx.readFileSync(plan, 'utf8'),
    cheminPlan: plan,
    brouillon: false,
    fsx,
    run: ctx.run,
    home: ctx.home,
    now: ctx.now,
  });
  if (r.etat.sansEtats || !r.etat.termine) {
    // SKILL-262 (D6) : des voies toutes `✔` ne suffisent pas — tant que
    // `aMaturer` retient une entrée, le plan n'est pas terminé ; le refus les nomme.
    const voiesFaites = r.etat.voies.length > 0 && r.etat.voies.every((v) => v.marqueur === FAIT);
    const retenus = aMaturerRetenus(r.etat.aMaturer).map((e) => e.id);
    if (!r.etat.sansEtats && voiesFaites && retenus.length > 0) {
      throw new Refus(
        `plan non terminé : ${retenus.length} à maturer avant placement : ${retenus.join(', ')} — ` +
          'fermer ne range un plan qu\'une fois ces tickets placés, ou sortis par un --replan'
      );
    }
    const detail = r.etat.sansEtats
      ? 'états indisponibles (pas de backlog.json dans --main)'
      : `${r.etat.progression.faits}/${r.etat.progression.total}`;
    throw new Refus(`plan non terminé : ${detail} — fermer ne range qu'un plan dont toutes les voies sont faites`);
  }
  for (const a of r.avertissements) stderr(`avertissement : ${a}\n`);
  const nonShipped = [
    ...new Set(r.etat.voies.flatMap((v) => v.tickets).filter((t) => t.statut === 'merged').map((t) => t.id)),
  ].sort(parCodeUnit); // code unit, jamais `localeCompare`
  // SKILL-169 : lecture seule — la configuration ne change ni les gardes ni
  // les écritures de `fermer`, seulement ses lignes de fin.
  const config = lireConfig(fsx, path.resolve(opts.main));

  garantirGitignore(fsx, dirTermines);
  const planFerme = path.join(dirTermines, `${nom}.json`);
  const pageFermee = path.join(dirTermines, `${nom}.html`);
  fsx.renameSync(plan, planFerme);
  if (aDeplacer) fsx.renameSync(prev, path.join(dirTermines, `${nom}.prev.json`));
  const pageAncienne = `${base}.html`;
  if (fsx.existsSync(pageAncienne)) fsx.unlinkSync(pageAncienne);
  ecrireRendu({ ...r, pageSortie: pageFermee }, {
    cheminPlan: planFerme,
    brouillon: false,
    fsx,
    platform: ctx.platform,
    gabaritPage: ctx.gabaritPage(),
    gabaritIndex: ctx.gabaritIndex(),
  });
  const lignesFin = [`fermé : ${planFerme}`];
  if (nonShipped.length > 0) lignesFin.push(`pas encore en production : ${nonShipped.join(', ')}`);
  // SKILL-169 (Portée 7) : sans configuration, sortie inchangée octet pour
  // octet ; configuration invalide → avertissement, aucune ligne de verdict.
  if (config.erreur !== null) {
    stderr(`avertissement : ${config.erreur}\n`);
  } else if (config.dossier !== null) {
    const rattache = possibiliteDuPlan(r.plan);
    lignesFin.push(`verdict à recueillir : ${rattache !== null ? rattache : 'rattachement à choisir'}`);
  }
  sortie(r, { rapportDemande: false, stdout, lien: lienFichier(pageFermee), promotion: false, lignesFin });
}

/**
 * `possibilites` (SKILL-169, Portée 5) : les possibilités PROPOSABLES du
 * dossier que déclare `<main>/.claude/suivi.md`, une par ligne
 * (`<id> · <title>`, ou `<id>`), triées en code unit de l'id. N'écrit rien.
 */
function verbePossibilites(opts, { fsx, stdout }) {
  const main = path.resolve(opts.main);
  const config = configValide(fsx, main);
  if (config.dossier === null) {
    stdout(`possibilités : aucune configuration (${FICHIER_CONFIG}, ## Possibilités)\n`);
    return;
  }
  const dir = dossierDesPossibilites(fsx, main, config);
  const proposables = possibilitesDuDossier(fsx, dir, config.filtre)
    .filter((p) => p.proposable)
    .sort((a, b) => parCodeUnit(a.id, b.id));
  if (proposables.length === 0) {
    const f = config.filtre ? ` (filtre ${config.filtre.cle}=${config.filtre.valeur})` : '';
    stdout(`possibilités : aucune dans ${config.dossier}${f}\n`);
    return;
  }
  stdout(`${proposables.map((p) => (p.titre !== null ? `${p.id} · ${p.titre}` : p.id)).join('\n')}\n`);
}

/**
 * `verdict` (SKILL-169, Portée 8 à 10) : ajoute UNE ligne à la section
 * `## Verdicts` d'une possibilité, pour un plan FERMÉ, et la commite seule
 * (`commit --only`). Tous les contrôles précèdent la première écriture ; un
 * commit en échec restaure le fichier octet pour octet. Le plan fermé n'est
 * jamais réécrit : la ligne de verdict suffit à l'anti-doublon.
 */
function verbeVerdict(opts, { fsx, stdout, run, now, platform }) {
  const main = path.resolve(opts.main);
  const plan = path.resolve(opts.plan);

  // 1. Un plan fermé DE CE DÉPÔT.
  const nom = path.basename(plan);
  const dirTermines = path.join(main, '.claude', 'suivi', '_termines');
  const dansTermines = normaliserChemin(path.dirname(plan), platform) === normaliserChemin(dirTermines, platform);
  if (!dansTermines || !nom.endsWith('.json') || nom.endsWith('.prev.json') || nom.endsWith('.draft.json')) {
    throw new Refus(
      `verdict ne s'écrit que sur un plan fermé de ce dépôt (${path.join(dirTermines, '<slug>.json')}) — reçu : ${plan}`
    );
  }
  const planTexte = lireSiExiste(fsx, plan);
  if (planTexte === null) throw new Refus(`plan introuvable : ${plan}`);

  // 2. Le plan, et un sujet qui ne casse ni la ligne ni le sujet du commit.
  let lu;
  try {
    lu = lirePlan(planTexte);
  } catch (err) {
    throw new Refus(err.message);
  }
  const sujet = lu.plan.sujet;
  if (/[\r\n»]/.test(sujet)) {
    throw new Refus(`sujet du plan inutilisable pour un verdict (saut de ligne ou « » ») : ${JSON.stringify(sujet)}`);
  }

  // 3. La configuration.
  const config = configValide(fsx, main);
  if (config.dossier === null) {
    throw new Refus(`aucune configuration de possibilités (${FICHIER_CONFIG}, ## Possibilités)`);
  }

  // 4 et 5. La possibilité visée, et son fichier unique.
  const cle = possibiliteDuPlan(lu.plan);
  const demandee = opts.possibilite;
  if (demandee === undefined && cle === null) throw new Refus('plan non rattaché : passe --possibilite');
  if (demandee !== undefined && cle !== null && demandee !== cle) {
    throw new Refus(`--possibilite ${demandee} contredit le rattachement du plan à ${cle}`);
  }
  const id = demandee !== undefined ? demandee : cle;
  // Rattachement du plan : une possibilité, proposable ou non (un rattachement
  // valide à l'`init` ne se perd pas parce qu'elle a été abandonnée depuis).
  // `--possibilite` sur un plan non rattaché : une possibilité PROPOSABLE.
  const proposableExigee = cle === null;
  const dir = dossierDesPossibilites(fsx, main, config);
  const trouvees = possibilitesDuDossier(fsx, dir, config.filtre).filter((p) => p.id === id);
  if (trouvees.length === 0) throw new Refus(`possibilité introuvable : aucun fichier d'id ${id} dans ${config.dossier}`);
  if (trouvees.length > 1) {
    throw new Refus(`id ${id} porté par plusieurs fichiers de ${config.dossier} : ${trouvees.map((p) => p.nom).join(', ')}`);
  }
  const cible = trouvees[0];
  if (proposableExigee && !cible.proposable) {
    const filtre = config.filtre ? `, ou hors filtre ${config.filtre.cle}=${config.filtre.valeur}` : '';
    throw new Refus(`--possibilite ${id} n'est pas proposable (abandonnée${filtre}) : ${cible.nom}`);
  }

  // 6. Le verdict et la phrase.
  if (!VERDICTS.includes(opts.verdict)) {
    throw new Refus(`--verdict « ${opts.verdict} » inconnu — attendu : ${VERDICTS.join(', ')}`);
  }
  const source = path.resolve(opts.ligneDepuis);
  let phrase;
  try {
    phrase = fsx.readFileSync(source, 'utf8').trim();
  } catch (err) {
    throw new Refus(`--ligne-depuis illisible : ${source} (${err.message})`);
  }
  if (phrase === '') throw new Refus(`phrase du verdict vide : ${source}`);
  if (/[\r\n]/.test(phrase)) throw new Refus(`phrase du verdict sur plusieurs lignes (saut de ligne) : ${source}`);

  // 7. Le fichier de possibilité est propre : `commit --only` rejoue le working tree.
  const relatif = path.relative(main, cible.fichier).split(path.sep).join('/');
  const statut = gitLecture(run, main, ['status', '--porcelain', '--', relatif]);
  if (!statut.ok) throw new Refus(`--main n'est pas un dépôt git lisible : ${main} (${statut.stderr.trim()})`);
  if (statut.stdout.trim() !== '') {
    throw new Refus(`fichier de possibilité modifié ou non suivi : committe ou range-le d'abord — ${relatif}`);
  }
  // `status` se fie au cache stat de l'index : un working tree en CRLF sur un
  // index en LF (`ls-files --eol` : `i/lf w/crlf`), au stat propre, y passe
  // pour propre — et `commit --only` committerait alors TOUT le fichier
  // converti. Le blob que `git add` produirait du working tree (`hash-object`,
  // filtres et conversions de fins de ligne du dépôt appliqués) doit être
  // celui de l'index.
  const blobDisque = gitLecture(run, main, ['hash-object', '--', relatif]);
  const blobIndex = gitLecture(run, main, ['rev-parse', `:${relatif}`]);
  if (!blobDisque.ok || !blobIndex.ok) {
    throw new Refus(`blob de ${relatif} illisible : ${(blobDisque.ok ? blobIndex : blobDisque).stderr.trim()}`);
  }
  if (blobDisque.stdout.trim() !== blobIndex.stdout.trim()) {
    throw new Refus(
      `fichier de possibilité différent de sa version indexée, alors que \`git status\` le dit propre ` +
        `(fins de ligne ?) — \`commit --only\` en réécrirait tout le contenu : réaligne-le d'abord ` +
        `(si seules les fins de ligne diffèrent : git -C "${main}" checkout -- ${relatif}) — ${relatif}`
    );
  }

  // 8. Anti-doublon, clé sans date.
  const octets = fsx.readFileSync(cible.fichier);
  const texte = octets.toString('utf8');
  if (verdictDejaConsigne(texte, sujet)) throw new Refus(`verdict déjà consigné pour le plan « ${sujet} » dans ${relatif}`);

  // 10. Écriture, puis commit borné au seul fichier.
  const ligne = `- ${dateLocale(now())} · plan « ${sujet} » · ${opts.verdict} — ${phrase}`;
  fsx.writeFileSync(cible.fichier, insererVerdict(texte, ligne));
  const commit = gitCommitOnly(run, main, `docs(${id}): verdict plan « ${sujet} »`, relatif);
  if (!commit.ok) {
    fsx.writeFileSync(cible.fichier, octets);
    throw new Refus(`commit du verdict en échec — ${relatif} restauré : ${(commit.stderr || commit.stdout).trim()}`);
  }
  const head = gitLecture(run, main, ['rev-parse', '--short', 'HEAD']);
  const lignes = [`verdict : ${relatif} · commit ${head.ok ? head.stdout.trim() : 'inconnu'}`];
  const apres = gitLecture(run, main, ['status', '--porcelain', '--', relatif]);
  if (apres.ok && apres.stdout.trim() !== '') lignes.push(`avertissement : ${relatif} modifié par un hook pendant le commit`);
  stdout(`${lignes.join('\n')}\n`);
}

function verbeBrouillon(opts, { fsx, stdout }) {
  const plan = path.resolve(opts.plan);
  if (plan.endsWith('.draft.json') || !plan.endsWith('.json')) {
    throw new Refus(`brouillon attend un plan <slug>.json (pas un brouillon) : ${plan}`);
  }
  refuserPrev('brouillon', plan);
  const texte = lireSiExiste(fsx, plan);
  if (texte === null) throw new Refus(`plan introuvable : ${plan}`);
  const cible = `${baseDuPlan(plan)}.draft.json`;
  if (fsx.existsSync(cible)) {
    throw new Refus(
      `un brouillon existe déjà : ${cible} — tranche d'abord : reprends-le, ou supprime-le par ` +
        `\`render.mjs abandonner --plan ${cible}\``
    );
  }
  let contenu = texte;
  if (opts.replanDate !== undefined) {
    let objet;
    try {
      objet = JSON.parse(texte);
    } catch (err) {
      throw new Refus(`plan illisible : ${err.message}`);
    }
    objet.replan = opts.replanDate;
    contenu = `${JSON.stringify(objet, null, 2)}\n`;
  }
  garantirGitignore(fsx, path.dirname(cible));
  try {
    fsx.writeFileSync(cible, contenu, { flag: 'wx' });
  } catch (err) {
    if (err && err.code === 'EEXIST') throw new Refus(`un brouillon existe déjà : ${cible} — voir \`abandonner\``);
    throw err;
  }
  stdout(`${cible}\n`);
  stdout(`empreinte ${empreinte(Buffer.from(contenu))}\n`);
}

function verbeAbandonner(opts, { fsx, stdout }) {
  const plan = path.resolve(opts.plan);
  if (!plan.endsWith('.draft.json')) {
    throw new Refus(`abandonner n'accepte qu'un brouillon .draft.json : ${plan}`);
  }
  const cibles = [plan, `${baseDuPlan(plan)}.draft.html`].filter((f) => fsx.existsSync(f));
  if (cibles.length === 0) throw new Refus(`aucun brouillon à abandonner : ${plan}`);
  for (const f of cibles) fsx.unlinkSync(f);
  stdout(`supprimé : ${cibles.join(', ')}\n`);
}

/**
 * `extraire` (SKILL-155) : copie un brouillon (`--plan`) vers une copie de
 * travail (`--vers`), octet pour octet. Aucune écriture sur `--plan`.
 */
function verbeExtraire(opts, { fsx, stdout, platform }) {
  const plan = path.resolve(opts.plan);
  if (!plan.endsWith('.draft.json')) {
    throw new Refus(`extraire attend un brouillon .draft.json pour --plan : ${plan}`);
  }
  const octets = lireOctetsSiExiste(fsx, plan);
  if (octets === null) throw new Refus(`brouillon introuvable : ${plan}`);
  const vers = path.resolve(opts.vers);
  if (!vers.endsWith('.json')) throw new Refus(`--vers attend un fichier .json : ${vers}`);
  if (dansDossierDuBrouillon(vers, plan, platform)) {
    throw new Refus(`--vers ne peut pas résoudre dans le dossier du brouillon : ${vers}`);
  }
  fsx.mkdirSync(path.dirname(vers), { recursive: true });
  fsx.writeFileSync(vers, octets);
  stdout(`${vers}\n`);
  stdout(`empreinte ${empreinte(octets)}\n`);
}

/**
 * `deposer` (SKILL-155) : dépose une copie de travail (`--depuis`) comme
 * brouillon (`--plan`), octets tels quels — jamais un JSON re-sérialisé.
 * **Sans** `--empreinte` : création exclusive (`wx`), comme `brouillon`.
 * **Avec** `--empreinte` : remplacement, refusé si le brouillon est absent ou
 * si son empreinte actuelle diffère. Un refus laisse toujours le **contenu du
 * brouillon** intact (aucune écriture sur `plan` avant l'issue) — la
 * validation (`lirePlan`) précède l'écriture de `plan` lui-même. Ce n'est PAS
 * vrai du dossier qui le contient : `garantirGitignore` (dossier créé, et son
 * `.gitignore` réécrit s'il n'est pas exactement `*`) s'exécute AVANT les
 * trois refus de fin de fonction (`EEXIST`, brouillon absent, empreinte
 * périmée), donc même sur un refus.
 */
function verbeDeposer(opts, { fsx, stdout, stderr, platform }) {
  const plan = path.resolve(opts.plan);
  if (!plan.endsWith('.draft.json')) {
    throw new Refus(`deposer attend un brouillon .draft.json pour --plan : ${plan}`);
  }
  const depuis = path.resolve(opts.depuis);
  if (normaliserChemin(depuis, platform) === normaliserChemin(plan, platform)) {
    throw new Refus(`--depuis ne peut pas être --plan : ${depuis}`);
  }
  if (dansDossierDuBrouillon(depuis, plan, platform)) {
    throw new Refus(`--depuis ne peut pas résoudre dans le dossier du brouillon : ${depuis}`);
  }
  const octets = lireOctetsSiExiste(fsx, depuis);
  if (octets === null) throw new Refus(`--depuis introuvable : ${depuis}`);

  let avertissements;
  try {
    ({ avertissements } = lirePlan(octets.toString('utf8')));
  } catch (err) {
    throw new Refus(err.message);
  }
  for (const a of avertissements) stderr(`avertissement : ${a}\n`);

  garantirGitignore(fsx, path.dirname(plan));
  const emp = empreinte(octets);
  if (opts.empreinte === undefined) {
    try {
      fsx.writeFileSync(plan, octets, { flag: 'wx' });
    } catch (err) {
      if (err && err.code === 'EEXIST') {
        throw new Refus(
          `un brouillon existe déjà : ${plan} — voir \`extraire\` pour le récupérer, ou \`abandonner\` pour le jeter`
        );
      }
      throw err;
    }
  } else {
    const actuels = lireOctetsSiExiste(fsx, plan);
    if (actuels === null) {
      throw new Refus(`aucun brouillon à remplacer : ${plan} — voir \`extraire\``);
    }
    const empActuelle = empreinte(actuels);
    if (empActuelle !== opts.empreinte) {
      throw new Refus(
        `empreinte périmée : le brouillon est à ${empActuelle}, reçu ${opts.empreinte} — voir \`extraire\``
      );
    }
    ecrireAtomique(fsx, plan, octets);
  }
  stdout(`${plan}\n`);
  stdout(`empreinte ${emp}\n`);
}

/**
 * Codes de sortie : 0 succès ; 1 refus (arguments, plan invalide, `--main` hors
 * git, id inconnu, brouillon déjà présent, garde de suffixe…) ; 2 — verbe
 * `voie` seulement (SKILL-273) — voie introuvable dans un plan qui se rend.
 * Le 2 est distinct du 1 : `/go` ne doit pas prendre un plan qui ne se rend pas
 * pour un plan qui ne porte pas la voie. Une voie trouvée sort en 0, même non
 * lançable : c'est son champ `lancable` qui le dit.
 */
export function main(argv = process.argv.slice(2), deps = {}) {
  const fsx = deps.fs || fs;
  const stdout = deps.stdout || ((s) => process.stdout.write(s));
  const stderr = deps.stderr || ((s) => process.stderr.write(s));
  try {
    const { verbe, opts } = parseArgs(argv);
    const ctx = {
      fsx,
      stdout,
      stderr,
      run: deps.run || defaultRun,
      now: deps.now || (() => new Date()),
      platform: deps.platform || process.platform,
      home: opts.home !== undefined ? path.resolve(opts.home) : deps.home || os.homedir(),
      gabaritPage: () => fsx.readFileSync(deps.gabaritPage || path.join(ICI, 'page.html'), 'utf8'),
      gabaritIndex: () => fsx.readFileSync(deps.gabaritIndex || path.join(ICI, 'index.html'), 'utf8'),
    };
    if (verbe === 'brouillon') verbeBrouillon(opts, ctx);
    else if (verbe === 'abandonner') verbeAbandonner(opts, ctx);
    else if (verbe === 'extraire') verbeExtraire(opts, ctx);
    else if (verbe === 'deposer') verbeDeposer(opts, ctx);
    else if (verbe === 'annuler') verbeAnnuler(opts, ctx);
    else if (verbe === 'fermer') verbeFermer(opts, ctx);
    else if (verbe === 'possibilites') verbePossibilites(opts, ctx);
    else if (verbe === 'verdict') verbeVerdict(opts, ctx);
    else if (verbe === 'voie') verbeVoie(opts, ctx);
    else verbeRendu(verbe, opts, ctx);
    return 0;
  } catch (err) {
    stderr(`render.mjs : ${err.message}\n`);
    return err instanceof VoieIntrouvable ? 2 : 1;
  }
}

const estPrincipal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (estPrincipal) {
  process.exitCode = main();
}
