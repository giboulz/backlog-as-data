// Cohérence du ROLLBACK SUR REFUS DE L'OUTIL `Agent` — SKILL-159
// (specs/skill-159.md, § Tests, cas 1 à 9).
//
// Ce fichier est nommé d'après son SUJET — ce que l'orchestrateur défait quand
// l'outil `Agent` refuse le lancement de l'implémenteur (Étape 6 de
// `/sdd-run-ticket`) —, jamais d'après le ticket qui le crée.
//
// Le constat (§ Problème) : l'Étape 5.5 pose `wip` sur `main` AVANT le spawn
// de l'Étape 6. Un refus du harnais (« Refusing to use <worktree> as an
// isolation worktree … could not be verified ») laissait donc un `wip` sans
// agent, sur lequel la relance `/sdd-run-lot` s'arrête en anomalie. D1 : un
// rollback compensatoire `set status=todo` + commit scopé `unstart`,
// conditionné au statut `todo` lu à l'Étape 1.5 ; D3 : aucun rejeu ; D4 : le
// worktree nommé est celui que CITE le refus ; D5 : en cross-repo, le worktree
// et la branche de l'Étape 5.7 sont nommés ; D6 : le régime « checkout live »
// admet cette troisième écriture.
//
// ⚠️ Toutes les assertions 2 à 6 portent sur le SEUL extrait borné par la paire
// `<!-- REFUS-AGENT -->` … `<!-- /REFUS-AGENT -->`, jamais sur la section
// entière : l'Étape 5.5 porte déjà `MAIN=$(git -C`, `[ -f "$TOOL" ]`, `PATHS`
// et `--only` — une assertion non bornée serait satisfaite par elle.
//
// Les ancres, lignes et locutions attendues sont déclarées ICI, en dur (D3 du
// dépôt) : un test qui lirait ses attentes de la source se validerait contre
// elle. Chaque `it()` nomme sa mutation-témoin en commentaire.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { readNormalized, sectionEntre, platir } from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const SDD = 'commands/sdd-run-ticket.md';
const LOT = 'commands/sdd-run-lot.md';
const REGISTRE = 'tools/sdd/points-d-arret.json';

const OUVRANT = '<!-- REFUS-AGENT -->';
const FERMANT = '<!-- /REFUS-AGENT -->';

const TITRE_ETAPE_6 = "## Étape 6 — Phase 1 : spawner l'implémenteur";
const FIN_ETAPE_6 = "### Deux prompts d'appel, choisis par le mode";
const ATTENTE = 'Puis **attends sa notification de fin**';

// La locution de l'entrée `anomalie` qui classe le STOP de D1 — déclarée en
// dur (§ Tests, cas 9), distincte de l'entrée `anomalie` préexistante de la
// même section (« → **stopper**, », `effort` hors énuméré).
const LOCUTION_STOP = 'Puis **STOP**';
const LOCUTION_PREEXISTANTE = '→ **stopper**,';

const lireSdd = () => readNormalized(REPO_ROOT, SDD);
const lireLot = () => readNormalized(REPO_ROOT, LOT);

const etape6 = (raw) => sectionEntre(raw, TITRE_ETAPE_6, FIN_ETAPE_6, SDD);

// L'extrait borné par la paire de marqueurs, marqueurs exclus.
function extrait(raw = lireSdd()) {
  const debut = raw.indexOf(OUVRANT);
  const fin = raw.indexOf(FERMANT);
  expect(debut, `${SDD} : marqueur ${OUVRANT} introuvable.`).not.toBe(-1);
  expect(fin, `${SDD} : marqueur ${FERMANT} introuvable, ou placé avant ${OUVRANT}.`).toBeGreaterThan(debut);
  return raw.slice(debut + OUVRANT.length, fin);
}

// La PROSE de l'extrait : ses blocs clôturés retirés (le bloc bash ET le
// gabarit du STOP). ⚠️ Le gabarit porte déjà « <chemin cité par le refus> »,
// « branche <branche_cible> » et « Étape 5.7 » : une assertion sur l'extrait
// entier resterait verte si la prose de D4 ou de D5 disparaissait (finding de
// revue de SKILL-159, n° 2). Les clauses de D1/D3/D4/D5 s'assertent ICI.
const prose = (ex) => ex.replace(/```[\s\S]*?```/g, '');

// Les blocs clôturés de l'extrait, dans l'ordre : [0] le bloc bash du
// rollback, [1] le gabarit du STOP.
const blocs = (ex) => ex.match(/```[\s\S]*?```/g) ?? [];

const lignes = (s) => s.split('\n');
const estCommentaire = (l) => l.trim().startsWith('#');

const occurrences = (raw, aiguille) => raw.split(aiguille).length - 1;

describe(`${SDD} — Étape 6 : rollback sur refus de l'outil Agent (SKILL-159)`, () => {
  // ⚠️ Mutation témoin : retirer le marqueur fermant → rouge ; déplacer le bloc
  // (marqueurs compris) après « Puis **attends sa notification de fin** » →
  // rouge.
  it('1 — la paire de marqueurs existe une fois, dans l’Étape 6, avant « Puis attends »', () => {
    const raw = lireSdd();
    expect(occurrences(raw, OUVRANT), `${OUVRANT} doit figurer exactement une fois dans ${SDD}.`).toBe(1);
    expect(occurrences(raw, FERMANT), `${FERMANT} doit figurer exactement une fois dans ${SDD}.`).toBe(1);
    const section = etape6(raw);
    const iOuvrant = section.indexOf(OUVRANT);
    const iFermant = section.indexOf(FERMANT);
    const iAttente = section.indexOf(ATTENTE);
    expect(iOuvrant, `${OUVRANT} doit être dans « ${TITRE_ETAPE_6} ».`).not.toBe(-1);
    expect(iFermant, `${FERMANT} doit être dans « ${TITRE_ETAPE_6} ».`).toBeGreaterThan(iOuvrant);
    expect(iAttente, `« ${ATTENTE} » introuvable dans l'Étape 6.`).not.toBe(-1);
    expect(iFermant, `Le bloc ${OUVRANT} doit précéder « ${ATTENTE} ».`).toBeLessThan(iAttente);
    // Après les deux blocs `Agent({…})` (§ Portée 1).
    const iDernierAgent = section.lastIndexOf('Agent({');
    expect(iOuvrant, 'Le bloc doit suivre les deux blocs `Agent({…})`.').toBeGreaterThan(iDernierAgent);
  });

  // ⚠️ Mutation témoin : retirer `--only` de la ligne de commit `unstart` →
  // rouge (un commentaire qui garderait le jeton ne suffit pas).
  it('2 — l’extrait porte la ligne de commit exacte, scopée par --only', () => {
    const attendu = 'commit -q --only -m "chore(backlog): unstart <TICKET-ID>"';
    const porteuses = lignes(extrait()).filter((l) => !estCommentaire(l) && l.includes(attendu));
    expect(porteuses.length, `L'extrait ${OUVRANT} doit porter une ligne de commande contenant ${attendu}.`).toBe(1);
  });

  // ⚠️ Mutation témoin : écrire `MAIN=$(git worktree list` (sans `-C`) →
  // rouge.
  it('3 — l’extrait calcule MAIN par git -C "<racine_cible>" worktree list', () => {
    const attendu = 'MAIN=$(git -C "<racine_cible>" worktree list';
    const porteuses = lignes(extrait()).filter((l) => !estCommentaire(l) && l.includes(attendu));
    expect(porteuses.length, `L'extrait ${OUVRANT} doit affecter MAIN par « ${attendu} … ».`).toBe(1);
  });

  // ⚠️ Mutation témoin : remplacer la valeur de `PATHS` par `backlog.json
  // specs/` → rouge.
  it('4 — set status=todo par l’outil, garde [ -f "$TOOL" ], PATHS nommant backlog.json et la spec, jamais specs/ entier', () => {
    const ex = extrait();
    const commandes = lignes(ex).filter((l) => !estCommentaire(l));
    expect(
      commandes.some((l) => l.includes('set "<TICKET-ID>" status=todo')),
      'L’extrait doit rejouer le statut par l’outil : set "<TICKET-ID>" status=todo.'
    ).toBe(true);
    expect(commandes.some((l) => l.includes('[ -f "$TOOL" ]')), 'La garde [ -f "$TOOL" ] manque.').toBe(true);
    const affectations = commandes.filter((l) => /^\s*PATHS="/.test(l));
    expect(affectations.length, 'L’extrait doit affecter PATHS une fois (PATHS="…").').toBe(1);
    const paths = affectations[0];
    expect(paths, 'PATHS doit nommer backlog.json.').toContain('backlog.json');
    // SKILL-168 : le chemin de la spec se LIT dans backlog.json (champ `file`),
    // il n'est plus calculé par concaténation.
    expect(
      commandes.some((l) => l.includes("require('./backlog.json')") && l.includes('.file')),
      'Le chemin de la spec doit être lu dans backlog.json.'
    ).toBe(true);
    expect(
      commandes.some((l) => /PATHS="\$PATHS \$F"/.test(l)),
      'PATHS doit être alimenté par la lecture de backlog.json ($F).'
    ).toBe(true);
    expect(paths, 'PATHS ne doit jamais viser specs/ entier (le specs/*.md en cours d’une session voisine).').not.toMatch(
      /specs\/(\s|"|$)/
    );
  });

  // Assertions sur la PROSE seule (blocs clôturés retirés) : le gabarit du
  // STOP satisfait déjà « cité par le refus » et ne doit pas masquer la
  // disparition de la clause de D4.
  // ⚠️ Mutation témoin : retirer l'une des quatre clauses (condition `todo` de
  // l'Étape 1.5, interdit de rejeu, chemin cité par le refus, renvoi à
  // l'Étape 6.1) → rouge ; supprimer tout le paragraphe « Le worktree que le
  // harnais laisse `locked` … » → rouge (le gabarit du STOP ne compte pas).
  it('5 — condition todo de l’Étape 1.5, aucun rejeu, chemin cité par le refus, agent lancé puis en échec exclu', () => {
    const s = platir(prose(extrait()));
    expect(s, 'Le rollback doit être conditionné au statut `todo` lu à l’Étape 1.5 (D1).').toMatch(
      /statut lu à l['’]Étape 1\.5 était `todo`/
    );
    expect(s, 'L’extrait doit interdire le rejeu de l’appel (D3).').toMatch(/ne rejoue pas|aucun rejeu/i);
    expect(s, 'Le worktree nommé doit être celui que cite le message de refus (D4).').toMatch(
      /cit[ée] par le (message de )?refus/i
    );
    expect(s, 'D4 : jamais une entrée `locked` trouvée par un scan de `git worktree list`.').toMatch(
      /jamais une entrée `locked`/
    );
    expect(s, 'L’agent lancé puis en échec relève de l’Étape 6.1, pas de ce paragraphe.').toMatch(/Étape 6\.1\b/);
  });

  // La prose porte D5 ; le gabarit du STOP nomme les deux valeurs. Les deux
  // s'assertent SÉPARÉMENT : le gabarit ne couvre pas la prose.
  // ⚠️ Mutation témoin : retirer « branche » de la prose → rouge ; supprimer
  // la phrase « En **cross-repo**, le worktree et la branche montés à
  // l'Étape 5.7 … sans le jouer » → rouge.
  it('6 — en cross-repo, l’extrait nomme le worktree ET la branche de l’Étape 5.7', () => {
    const ex = extrait();
    const s = platir(prose(ex));
    expect(s, 'La prose doit renvoyer à l’Étape 5.7 (D5).').toMatch(/Étape 5\.7\b/);
    expect(s, 'La prose doit nommer le worktree de l’Étape 5.7 (D5).').toMatch(/\bworktree\b/);
    expect(s, 'La prose doit nommer la branche de l’Étape 5.7 (D5).').toMatch(/\bbranche\b/);
    expect(s, 'D5 : le geste qui les libère est nommé, jamais joué.').toMatch(/sans le jouer/);
    const gabarit = blocs(ex).at(-1) ?? '';
    expect(gabarit, 'Le gabarit du STOP doit nommer le worktree de l’Étape 5.7.').toContain('<chemin_worktree>');
    expect(gabarit, 'Le gabarit du STOP doit nommer la branche de l’Étape 5.7.').toContain('<branche_cible>');
  });

  // Finding de revue n° 1 : `set` réécrit les fichiers AVANT le commit. Un
  // `add`/`commit` en échec (index.lock d'une session voisine, hook) laisse le
  // checkout `main` porter un `todo` NON commité sous le `wip` commité — ni
  // « revenu en `todo` », ni « rollback non fait ». Le bloc le constate
  // (état de l'arbre sur les PATHS, jamais présumé) et le STOP le dit.
  // ⚠️ Mutation témoin : retirer la ligne `status --porcelain -- $PATHS` du
  // bloc → rouge ; retirer l'issue « non commité » du gabarit → rouge.
  it('10 — set réussi mais commit en échec : l’arbre sale est constaté et nommé dans le STOP', () => {
    const ex = extrait();
    const [bash = '', gabarit = ''] = blocs(ex);
    const commandes = lignes(bash).filter((l) => !estCommentaire(l));
    expect(
      commandes.some((l) => l.includes('status --porcelain -- $PATHS')),
      'Le bloc doit constater l’état des PATHS après le commit : status --porcelain -- $PATHS.'
    ).toBe(true);
    expect(
      commandes.some((l) => l.includes('UNSTART NON COMMITE')),
      'Le bloc doit afficher un constat distinct quand les PATHS restent modifiés.'
    ).toBe(true);
    expect(gabarit, 'Le gabarit du STOP doit porter l’issue « non commité ».').toMatch(/NON commité/);
    const s = platir(prose(ex));
    expect(s, 'La prose doit dire quoi faire de `UNSTART NON COMMITE`.').toContain('UNSTART NON COMMITE');
    expect(s, 'Arbre sale dans un checkout live : on le signale, on ne répare rien (Étape 5.5).').toMatch(
      /ne « répare » rien/
    );
  });
});

describe(`${LOT} — § Ce qui interrompt la passe : refus de l'implémenteur (SKILL-159)`, () => {
  const puce = (raw) => sectionEntre(raw, '- Un arrêt **sans question**', '- Un cycle qui a **ouvert**', LOT);

  // ⚠️ Mutation témoin : retirer le renvoi à l'Étape 6 de `/sdd-run-ticket`,
  // ou « figure dans la ligne de reprise », ou « aucun rejeu automatique » →
  // rouge.
  it('7 — la phrase du refus vise l’implémenteur, met le ticket dans la ligne de reprise, et garde « aucun rejeu automatique »', () => {
    const s = platir(puce(lireLot()));
    expect(s, 'La phrase doit viser le lancement de l’implémenteur.').toMatch(/implémenteur/);
    expect(s, 'La phrase doit renvoyer à `/sdd-run-ticket`, § Étape 6.').toMatch(/`\/sdd-run-ticket`, § Étape 6(?![.\d])/);
    expect(s, 'La phrase doit dire que le ticket figure dans la ligne de reprise.').toMatch(
      /figure dans la ligne de reprise/
    );
    expect(s, '« aucun rejeu automatique » doit rester (D3).').toContain('aucun rejeu automatique');
  });
});

describe(`${SDD} — § Règles strictes, écritures permises dans un checkout live (SKILL-159, D6)`, () => {
  // ⚠️ Mutation témoin : rétablir « seules deux écritures » → rouge.
  it('8 — la puce « Ne jamais écrire dans un checkout live » nomme le commit unstart, et ne dit plus « seules deux écritures »', () => {
    const bullet = platir(
      sectionEntre(lireSdd(), '- **Ne jamais écrire dans un checkout live.**', '- **Exception au `--only`', SDD)
    );
    expect(bullet, 'Le commit `unstart` de l’Étape 6 doit figurer parmi les écritures permises.').toContain('unstart');
    expect(bullet, '« seules deux écritures » est devenu faux (D6).').not.toMatch(/seules deux écritures/);
  });
});

describe(`${REGISTRE} — le STOP du refus est classé \`anomalie\` (SKILL-159)`, () => {
  // ⚠️ Mutation témoin : passer la nature de l'entrée « Puis **STOP** » à
  // `mention` → rouge.
  it('9 — une entrée `anomalie` de l’Étape 6, distincte de l’entrée préexistante, désigne une ligne de l’extrait', () => {
    const inv = JSON.parse(readNormalized(REPO_ROOT, REGISTRE));
    expect(extrait(), `La locution « ${LOCUTION_STOP} » doit être une sous-chaîne de l'extrait ${OUVRANT}.`).toContain(
      LOCUTION_STOP
    );
    expect(LOCUTION_STOP).not.toBe(LOCUTION_PREEXISTANTE);
    const entrees = inv.points.filter(
      (e) => e.fichier === SDD && e.section === TITRE_ETAPE_6 && e.locution === LOCUTION_STOP
    );
    expect(entrees.length, `${REGISTRE} doit porter une entrée « ${LOCUTION_STOP} » dans « ${TITRE_ETAPE_6} ».`).toBe(1);
    expect(entrees[0].nature, 'Le STOP de D1 constate un fait contraire à une précondition : `anomalie`.').toBe(
      'anomalie'
    );
    // L'entrée préexistante (`effort` hors énuméré) reste là, et reste une
    // anomalie : la nouvelle ne la remplace pas.
    const preexistante = inv.points.find(
      (e) => e.fichier === SDD && e.section === TITRE_ETAPE_6 && e.locution === LOCUTION_PREEXISTANTE
    );
    expect(preexistante?.nature).toBe('anomalie');
  });
});

// Garde de lecture : le registre est lisible depuis ce test (évite un faux vert
// si le chemin changeait).
it('le registre des points d’arrêt existe', () => {
  expect(fs.existsSync(path.join(REPO_ROOT, REGISTRE))).toBe(true);
});
