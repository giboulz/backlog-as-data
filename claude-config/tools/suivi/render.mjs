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
//     aucun (D1 de SKILL-118).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));

/** Les clés du gabarit de plan de `commands/suivi.md` — et elles seules (A2). */
export const CLES_PLAN = new Set([
  'alertes',
  'apres',
  'cree',
  'etapes',
  'fichiers',
  'gestesHumains',
  'horsVagues',
  'humain',
  'id',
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
  validerAlertes(plan.alertes, idsVoies);
  const avertissements = collecterClesInconnues(plan, 'plan', []);
  // SKILL-169 : une `possibilite` invalide n'est jamais une `Error` — le plan
  // continue de se rendre et de se fermer ; seul `verdict` la refuse.
  if (Object.prototype.hasOwnProperty.call(plan, 'possibilite') && possibiliteDuPlan(plan) === null) {
    avertissements.push('clé `possibilite` invalide — ignorée');
  }
  return { plan, avertissements };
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

/**
 * D4 de SKILL-163 : une alerte est une chaîne non vide, ou un objet
 * `{ texte: <chaîne non vide>, voies: [<id de VOIE du plan>, ≥ 1] }`. Toute
 * autre forme lève une `Error` qui nomme l'alerte (son rang, et son texte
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
    if (!estTableau(a.voies) || a.voies.length === 0) {
      throw new Error(`plan invalide : ${nom}${cite} — \`voies\` doit citer au moins une voie`);
    }
    for (const id of a.voies) {
      if (!idsVoies.has(id)) {
        throw new Error(`plan invalide : ${nom}${cite} — \`voies\` cite « ${id} », qui n'est pas une voie du plan`);
      }
    }
  });
}

/** Une alerte normalisée pour la page : `{ texte, voies }` (`voies: []` pour une chaîne). */
function normaliserAlerte(a) {
  return typeof a === 'string' ? { texte: a, voies: [] } : { texte: a.texte, voies: [...a.voies] };
}

/** Les ids de ticket du plan : ceux des voies, et ceux cités dans `horsVagues`. */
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
  return ids;
}

function toutesLesVoies(plan) {
  return plan.vagues.flatMap((vague) => vague.voies.map((voie) => ({ vague, voie })));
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
  };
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
 * Une seule lecture du backlog : `id → { statut, titre }` (SKILL-163 étend la
 * lecture au `title`, sans second parse), ou `null` sans backlog lisible.
 */
function ticketsDe(backlog) {
  if (!backlog) return null;
  const tickets = Array.isArray(backlog) ? backlog : backlog.tickets;
  if (!Array.isArray(tickets)) return null;
  const m = new Map();
  for (const t of tickets) {
    if (t && typeof t.id === 'string') {
      m.set(t.id, { statut: t.status ?? null, titre: typeof t.title === 'string' ? t.title : null });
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
 * Règles de D2. `backlog` : tableau de tickets (`{ id, status }`), objet
 * `{ tickets }`, ou `null` (pas de `backlog.json` → rendu sans états).
 * `conversations` : `[{ voie, libelle }]`. `faites` : ids de voies déclarées faites.
 */
export function deriverEtat({ plan, backlog, conversations = [], faites = [] }) {
  const index = ticketsDe(backlog);
  const sansEtats = index === null;
  const declarees = new Set(faites);
  const derives = [];
  const vus = new Set();
  const lire = (id) => (sansEtats || !index.has(id) ? { statut: null, titre: null } : index.get(id));

  const voies = toutesLesVoies(plan).map(({ vague, voie }) => {
    const tickets = (voie.tickets || []).map((id) => {
      if (!sansEtats && !index.has(id) && !vus.has(id)) {
        derives.push(`${id} absent du backlog de main`);
        vus.add(id);
      }
      const { statut, titre } = lire(id);
      return { id, statut, titre };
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

  // D2 de SKILL-163 : la commande de chaque voie, active seulement si la voie
  // est libre — marqueur `○` dans une vague débloquée, le prédicat même qui
  // compte `voiesLibres`.
  for (const v of voies) {
    v.commande = commandeDe(v, sansEtats);
    v.commandeActive = v.commande !== null && v.marqueur === A_FAIRE && debloquee.get(v.vague) === true;
    v.raison = null;
    if (v.commande !== null && !v.commandeActive) {
      const enCours = v.tickets.filter((t) => t.statut === 'wip').map((t) => t.id);
      if (enCours.length > 0) v.raison = `${enCours.join(', ')} en cours — la suite attend`;
      else if (v.conversations.length > 0) v.raison = `conversation « ${v.conversations.join(' », « ')} » en cours`;
      else if (attenteDe.get(v.vague).length > 0) v.raison = `attend ${attenteDe.get(v.vague).join(', ')}`;
    }
  }

  // `horsVagues` enrichi (D3 de SKILL-163) : l'entrée telle qu'écrite, et le
  // statut / titre du ticket qu'elle cite (le premier id qu'elle porte — la
  // même lecture qu'`idsDuPlan`), `null` si aucun, absent, ou sans états.
  const horsVagues = (plan.horsVagues || []).map((entree) => {
    const texte = String(entree);
    const cite = texte.match(new RegExp(MOTIF_ID.source));
    const { statut, titre } = cite ? lire(cite[0]) : { statut: null, titre: null };
    return { id: texte, statut, titre };
  });

  const maintenant = [];
  const puis = [];
  const fait = [];
  for (const v of voies) {
    if (v.marqueur === FAIT) fait.push(v.id);
    else if (debloquee.get(v.vague)) maintenant.push(v.id);
    else puis.push(v.id);
  }
  const voiesLibres = maintenant.filter((id) => parVoie.get(id).marqueur === A_FAIRE).length;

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
    termine: voies.length > 0 && voies.every((v) => v.marqueur === FAIT),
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

function cleAlerte(a) {
  return typeof a === 'string' ? JSON.stringify([a, []]) : JSON.stringify([a && a.texte, (a && a.voies) || []]);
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
 *   3. `horsVagues` ajoutés / retirés ; gestes humains et alertes, comptés.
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

  // 3. Hors vagues, gestes humains, alertes.
  const hv0 = (planAvant.horsVagues || []).map(String);
  const hv1 = ((planApres && planApres.horsVagues) || []).map(String);
  const hvPlus = hv1.filter((x) => !hv0.includes(x));
  const hvMoins = hv0.filter((x) => !hv1.includes(x));
  if (hvPlus.length > 0) out.push(`hors vagues : + ${hvPlus.join(', ')}`);
  if (hvMoins.length > 0) out.push(`hors vagues : − ${hvMoins.join(', ')}`);
  const g = ecartCompte((planAvant.gestesHumains || []).map(String), ((planApres && planApres.gestesHumains) || []).map(String));
  if (g.ajoutes > 0 || g.retires > 0) out.push(`gestes humains : +${g.ajoutes} −${g.retires}`);
  const a = ecartCompte((planAvant.alertes || []).map(cleAlerte), ((planApres && planApres.alertes) || []).map(cleAlerte));
  if (a.ajoutes > 0 || a.retires > 0) out.push(`alertes : +${a.ajoutes} −${a.retires}`);
  return out;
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
 * signalé y entre, y reste, et n'en sort que quand il est au plan (voie ou
 * `horsVagues`) ou écarté.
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
 * de `## Deploy` (`commands/send.md`, Étape 4.6) pour la FORME : valeur sur la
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
  if (dossier === '' || path.posix.isAbsolute(brut) || path.win32.isAbsolute(brut) || /^[A-Za-z]:/.test(brut)) {
    return invalide(`## Possibilités : « ${brut} » est un chemin absolu — un chemin relatif au dépôt est attendu`);
  }
  const normalise = path.posix.normalize(dossier.replace(/\\/g, '/'));
  if (normalise === '..' || normalise.startsWith('../')) {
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
  ligne,
  lien,
  depuis = null,
  faitesGardees = [],
  mouvements: mvts = null,
  annulation = null,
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
  '--pull-echoue': { cle: 'pullEchoue', valeur: false },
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
  for (const id of opts.fait) {
    if (opts.pasFait.includes(id)) throw new Refus(`--fait et --pas-fait sur la même voie : ${id}`);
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
    };
  }

  const idsPlan = idsDuPlan(plan);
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

  const etat = deriverEtat({ plan, backlog, conversations, faites });
  const derives = [...etat.derives];
  for (const titre of opts.convOrpheline) derives.push(`conversation non rattachée : « ${titre} »`);
  if (shaMort) derives.push(`SHA mort : la page précédente portait ${shaMort}, inconnu du dépôt — premier point`);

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
    sansEtats: etat.sansEtats,
    depuis,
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
    gestesHumains: plan.gestesHumains || [],
    alertes: (plan.alertes || []).map(normaliserAlerte),
    // Posée par `promouvoir` seul, tant que le geste d'écriture est ouvert
    // (D1 de SKILL-163) ; tout autre rendu la laisse à `null` et clôt le geste.
    modification: null,
    enAttente,
    conversationsOrphelines: opts.convOrpheline,
    derives,
    faites,
    ecartes,
    index: lienFichier(indexHtml),
  };

  return {
    avertissements,
    etat,
    donnees,
    enAttente,
    aJuger,
    derives,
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
          ligne: r.ligne,
          lien,
          depuis: r.depuis,
          faitesGardees: promotion ? r.faitesGardees : [],
          mouvements: mvts,
          annulation: mvts === null ? null : ANNULATION,
        })
      )}\n`
    );
    return;
  }
  const lignes = [r.ligne, `  ${lien}`];
  if (r.aJuger.length > 0) lignes.push(`à juger : ${r.aJuger.map((t) => t.id).join(', ')}`);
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
 * git, id inconnu, brouillon déjà présent, garde de suffixe…).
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
    else verbeRendu(verbe, opts, ctx);
    return 0;
  } catch (err) {
    stderr(`render.mjs : ${err.message}\n`);
    return 1;
  }
}

const estPrincipal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (estPrincipal) {
  process.exitCode = main();
}
