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
// conditionné au statut `todo` lu à l'Étape 1.5 ; D3 : (supersédé par SKILL-162,
// voir ci-dessous) ; D4 : le worktree nommé est celui que CITE le refus ; D5 :
// en cross-repo, le worktree et la branche de l'Étape 5.7 sont nommés ; D6 : le
// régime « checkout live » admet cette troisième écriture.
//
// SKILL-162 (specs/skill-162.md, cas 11 à 20) : le D3 « aucun rejeu » de
// SKILL-159 est remplacé par un rejeu borné d'un refus TRANSITOIRE — liste
// fermée de quatre motifs (D1), pause de 60 s en arrière-plan puis rejeu de
// l'appel identique, deux rejeux au plus (D2) ; le rollback `unstart` et le STOP
// n'ont lieu qu'après le dernier refus (D3) ; le STOP dit `Tentatives : <n>/3`
// et nomme chaque worktree cité, à retirer par `/cloture` (D4, D5 bis) ; le
// cross-repo ne rejoue jamais (D6) ; `/sdd-run-lot` n'ajoute aucun rejeu (D7) ;
// SKILL-159 porte un bandeau de supersession sur son D3 (D8).
//
// ⚠️ Toutes les assertions 2 à 6 portent sur le SEUL extrait borné par la paire
// `<!-- REFUS-AGENT -->` … `<!-- /REFUS-AGENT -->`, jamais sur la section
// entière : l'Étape 5.5 lance elle aussi `backlog-transition.mjs` avec
// `--repo "<racine_cible>"` (verbe `start`, SKILL-235) — une assertion non
// bornée serait satisfaite par elle.
//
// SKILL-238 (specs/skill-238.md, D1 à D3) : l'extrait a QUITTÉ le tronc
// (`commands/sdd-run-ticket.md`) pour `steps/refus-agent.md`, lu sur condition à
// l'exécution (hors du champ `steps` de `preflight`, D2). Le tronc garde un
// POINTEUR (le signal, l'ordre de lire avant tout geste, l'arrêt si le fichier
// est illisible) : c'est lui que garde le cas 22. Les cas 1, 9 et 21 sont
// réécrits ; les cas 2 à 6, 10 à 18 s'appliquent à l'extrait lu dans le step.
//
// Les ancres, lignes et locutions attendues sont déclarées ICI, en dur (D3 du
// dépôt) : un test qui lirait ses attentes de la source se validerait contre
// elle. Chaque `it()` nomme sa mutation-témoin en commentaire.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { readNormalized, sectionEntre, platir } from './helpers/prompt-blocks.js';
import { estBandeauDe } from './helpers/bandeau-supersession.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const SDD = 'commands/sdd-run-ticket.md';
const LOT = 'commands/sdd-run-lot.md';
const REGISTRE = 'tools/sdd/points-d-arret.json';

// SKILL-238 : le domicile de l'extrait, et le titre de ce fichier (la section de
// ses entrées au registre, T5 de `points-d-arret-coherence`).
const STEP = 'steps/refus-agent.md';
const TITRE_STEP = "## Étape 6 — Refus de l'outil Agent : rejeu borné et rollback";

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
const lireStep = () => readNormalized(REPO_ROOT, STEP);
const lireLot = () => readNormalized(REPO_ROOT, LOT);

const etape6 = (raw) => sectionEntre(raw, TITRE_ETAPE_6, FIN_ETAPE_6, SDD);

// Une tranche sans sa ligne de titre : une locution assertée dessus ne se garde
// pas par le titre (`assertion-fenetre-coherence`).
const corps = (s) => s.split('\n').slice(1).join('\n');

// L'extrait borné par la paire de marqueurs, marqueurs exclus — lu dans le
// STEP (SKILL-238), jamais dans le tronc.
function extrait(raw = lireStep()) {
  const debut = raw.indexOf(OUVRANT);
  const fin = raw.indexOf(FERMANT);
  expect(debut, `${STEP} : marqueur ${OUVRANT} introuvable.`).not.toBe(-1);
  expect(fin, `${STEP} : marqueur ${FERMANT} introuvable, ou placé avant ${OUVRANT}.`).toBeGreaterThan(debut);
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

describe(`${STEP} — rollback sur refus de l'outil Agent (SKILL-159, SKILL-238)`, () => {
  // SKILL-238 — cas 1 RÉÉCRIT (invalidé : il exigeait la paire dans l'Étape 6 du
  // tronc, avant « Puis attends »). La paire de marqueurs vit UNE fois dans le
  // step, et ZÉRO fois dans le tronc : le pointeur du tronc (cas 22) ne la nomme
  // pas.
  // ⚠️ Mutation témoin : retirer le marqueur fermant du step → rouge ; recopier
  // un marqueur dans `commands/sdd-run-ticket.md` → rouge.
  it('1 — la paire de marqueurs existe une fois dans le step, zéro fois dans le tronc', () => {
    const step = lireStep();
    expect(occurrences(step, OUVRANT), `${OUVRANT} doit figurer exactement une fois dans ${STEP}.`).toBe(1);
    expect(occurrences(step, FERMANT), `${FERMANT} doit figurer exactement une fois dans ${STEP}.`).toBe(1);
    expect(step.indexOf(FERMANT), `${FERMANT} doit suivre ${OUVRANT} dans ${STEP}.`).toBeGreaterThan(
      step.indexOf(OUVRANT)
    );
    const tronc = lireSdd();
    expect(occurrences(tronc, OUVRANT), `${OUVRANT} ne doit plus figurer dans ${SDD}.`).toBe(0);
    expect(occurrences(tronc, FERMANT), `${FERMANT} ne doit plus figurer dans ${SDD}.`).toBe(0);
  });

  // SKILL-238, D3 — NEUF. Le refus survient en cours de cycle, après `resolve` :
  // le champ `steps` ne peut pas le garder. Le tronc garde donc le SIGNAL et
  // l'ORDRE de lire le step avant tout geste, AVANT l'attente de l'implémenteur :
  // sans lui, l'extraction reproduit la friction « étape sautée dans un skill
  // exécuté à la main ».
  // ⚠️ Mutations témoins : retirer le pointeur → rouge ; le placer après « Puis
  // **attends sa notification de fin** » → rouge ; retirer « avant tout geste »
  // → rouge ; remplacer la résolution par `~/.claude/steps/refus-agent.md` →
  // rouge.
  it('22 — le pointeur du tronc : signal, avant tout geste, ARRÊTE-TOI, résolution homedir(), AVANT « Puis attends »', () => {
    const section = corps(etape6(lireSdd()));
    const iAttente = section.indexOf(ATTENTE);
    expect(iAttente, `« ${ATTENTE} » introuvable dans l'Étape 6.`).not.toBe(-1);
    const paragraphes = section.slice(0, iAttente).split(/\n\s*\n/).map(platir);
    const pointeur = paragraphes.find(
      (p) =>
        p.includes('Refusing to use') &&
        p.includes('could not be verified') &&
        p.includes('avant tout geste') &&
        p.includes('ARRÊTE-TOI') &&
        /homedir\(\)[^`]*'steps','refus-agent\.md'/.test(p)
    );
    expect(
      pointeur,
      `Aucun paragraphe de l'Étape 6, AVANT « ${ATTENTE} », ne porte ensemble le signal ` +
        '(`Refusing to use` et `could not be verified`), `avant tout geste`, `ARRÊTE-TOI` et la ' +
        "résolution `homedir()` de `'steps','refus-agent.md'`."
    ).toBeDefined();
    // D3 : dans cet ordre — le signal, l'ordre de lire, l'arrêt.
    const iSignal = pointeur.indexOf('Refusing to use');
    const iOrdre = pointeur.indexOf('avant tout geste');
    const iArret = pointeur.indexOf('ARRÊTE-TOI');
    expect(iSignal, 'Le signal doit précéder l’ordre de lire.').toBeLessThan(iOrdre);
    expect(iOrdre, 'L’ordre de lire doit précéder l’arrêt.').toBeLessThan(iArret);
    // La frontière : un agent lancé qui échoue ensuite relève de l'Étape 6.1.
    expect(pointeur, 'Le pointeur doit tenir la frontière : un agent lancé qui échoue relève de l’Étape 6.1.').toMatch(
      /Étape 6\.1\b/
    );
    // Jamais un `~` littéral, que PowerShell n'expanse pas.
    expect(pointeur, 'Le chemin ne se résout jamais par un `~` littéral.').not.toContain('~/.claude/steps/refus-agent.md');
  });

  // SKILL-235 : le bloc bash du rollback (MAIN, garde `[ -f "$TOOL" ]`, `set`,
  // PATHS lus dans backlog.json, commit `--only`, constat) est remplacé par UN
  // lancement de `tools/flow/backlog-transition.mjs unstart`. Les anciens cas
  // 2 (ligne de commit `--only`), 3 (`MAIN=$(git -C …)`) et 4 (`set`, garde,
  // PATHS) sont RÉÉCRITS sur l'appel au script ; ce qu'ils gardaient dans la
  // prose est désormais gardé par le code (`backlog-transition-coherence` :
  // commit `chore(backlog): unstart <ID>` des seuls chemins nommés, `--only`
  // avec sa mutation-témoin, checkout principal résolu depuis `--repo`).
  const BACKLOG_TRANSITION = "'backlog-transition.mjs'";

  // ⚠️ Mutation témoin : lancer `start` au lieu d'`unstart`, ou retirer la
  // ligne → rouge.
  it('2 — l’extrait lance `backlog-transition.mjs unstart` par une seule ligne de commande', () => {
    const [bash = ''] = blocs(extrait());
    const commandes = lignes(bash).filter((l) => !estCommentaire(l) && !/^```/.test(l.trim()) && l.trim() !== '');
    expect(commandes.length, 'Le bloc du rollback doit être UNE ligne de commande.').toBe(1);
    expect(commandes[0], `Le bloc doit résoudre ${BACKLOG_TRANSITION}.`).toContain(BACKLOG_TRANSITION);
    expect(commandes[0], 'Le verbe doit être `unstart`.').toMatch(/\)"\s+unstart\s/);
    expect(commandes[0]).toContain('--ticket "<TICKET-ID>"');
  });

  // ⚠️ Mutation témoin : retirer `--repo "<racine_cible>"` (le script
  // résoudrait le checkout principal du repo de la SESSION) → rouge.
  it('3 — l’appel nomme le repo cible : unstart --repo "<racine_cible>"', () => {
    const [bash = ''] = blocs(extrait());
    expect(bash).toContain('unstart --repo "<racine_cible>"');
  });

  // ⚠️ Mutation témoin : retirer une des sorties de la liste, ou la consigne
  // de lancement en arrière-plan → rouge.
  it('4 — la prose lit chaque sortie du script, et le lance en arrière-plan', () => {
    const s = platir(prose(extrait()));
    for (const sortie of ['UNSTART OK', 'UNSTART NON COMMITE', 'UNSTART ECHEC SET', 'UNSTART SANS EFFET', 'UNSTART SANS OUTIL']) {
      expect(s, `La prose doit dire quoi faire de \`${sortie}\`.`).toContain(sortie);
    }
    expect(s, 'Le code 12 (verrou non obtenu) doit être lu.').toMatch(/`12`/);
    const paragraphes = prose(extrait()).split(/\n\s*\n/).map(platir);
    expect(
      paragraphes.some((p) => p.includes('backlog-transition.mjs') && p.includes('`run_in_background: true`')),
      'Un même paragraphe doit nommer backlog-transition.mjs et son lancement en `run_in_background: true`.'
    ).toBe(true);
  });

  // Assertions sur la PROSE seule (blocs clôturés retirés) : le gabarit du
  // STOP satisfait déjà « cité par le refus » et ne doit pas masquer la
  // disparition de la clause de D4.
  // ⚠️ Mutation témoin : retirer l'une des quatre clauses (condition `todo` de
  // l'Étape 1.5, interdit de rejeu, chemin cité par le refus, renvoi à
  // l'Étape 6.1) → rouge ; supprimer tout le paragraphe « Le worktree que le
  // harnais laisse `locked` … » → rouge (le gabarit du STOP ne compte pas).
  // SKILL-162 : l'interdit de rejeu ne vaut plus que pour TOUT AUTRE refus
  // (« ne rejoue pas »), et la justification « la cause du refus n'est pas
  // établie » a disparu (la cause racine l'est). Témoin : retirer « Ne rejoue
  // pas » → rouge ; rétablir « la cause du refus n'est pas établie » → rouge.
  it('5 — condition todo de l’Étape 1.5, interdit de rejeu pour tout autre refus, chemin cité par le refus, agent lancé puis en échec exclu', () => {
    const s = platir(prose(extrait()));
    expect(s, 'Le rollback doit être conditionné au statut `todo` lu à l’Étape 1.5 (D1).').toMatch(
      /statut lu à l['’]Étape 1\.5 était `todo`/
    );
    expect(s, 'L’extrait doit garder l’interdit de rejeu pour tout autre refus (D1).').toMatch(/ne rejoue pas/i);
    expect(s, 'La justification « cause non établie » est périmée (SKILL-162).').not.toMatch(
      /la cause du refus n['’]est pas établie/
    );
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
  // SKILL-235 : le constat de l'arbre (`status --porcelain` des chemins
  // nommés) vit dans le code (`commitTransitions`, `backlog-hook.mjs`), gardé
  // par `backlog-transition-coherence` (« commit en échec → UNSTART NON
  // COMMITE »). Ce cas garde la LECTURE de ce constat par la prose et le STOP.
  // ⚠️ Mutation témoin : retirer l'issue « non commité » du gabarit → rouge ;
  // retirer `UNSTART NON COMMITE` de la prose → rouge.
  it('10 — set réussi mais commit en échec : l’arbre sale est constaté et nommé dans le STOP', () => {
    const ex = extrait();
    const gabarit = blocs(ex).at(-1) ?? '';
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

  // SKILL-162, D7 — réécrit : la puce ne dit plus « aucun rejeu automatique »
  // (l'assertion que ce ticket invalide) ; elle dit que le rejeu borné vit dans
  // `/sdd-run-ticket`, que la passe n'y ajoute aucun rejeu, et cite le texte
  // RÉEL du refus. ⚠️ Mutation témoin : retirer la clause D7 (« n'ajoute aucun
  // rejeu à celui de `/sdd-run-ticket` »), ou le renvoi à l'Étape 6, ou « figure
  // dans la ligne de reprise », ou la citation → rouge ; rétablir « aucun rejeu
  // automatique » → rouge.
  it('7 — la puce vise l’implémenteur, renvoie à /sdd-run-ticket § Étape 6, met le ticket dans la ligne de reprise, n’ajoute aucun rejeu (D7)', () => {
    const s = platir(puce(lireLot()));
    expect(s, 'La phrase doit viser le lancement de l’implémenteur.').toMatch(/implémenteur/);
    expect(s, 'La phrase doit renvoyer à `/sdd-run-ticket`, § Étape 6.').toMatch(/`\/sdd-run-ticket`, § Étape 6(?![.\d])/);
    expect(s, 'La phrase doit dire que le ticket figure dans la ligne de reprise.').toMatch(
      /figure dans la ligne de reprise/
    );
    expect(s, 'D7 : la passe n’ajoute aucun rejeu à celui de /sdd-run-ticket.').toMatch(
      /n['’]ajoute aucun rejeu à celui de `\/sdd-run-ticket`/
    );
    expect(s, 'D7 : la puce cite le texte réel du refus.').toContain('so its git identity could not be verified');
    expect(s, '« aucun rejeu automatique » est l’assertion que SKILL-162 invalide.').not.toContain(
      'aucun rejeu automatique'
    );
  });
});

// --- SKILL-162 : rejeu borné d'un refus transitoire --------------------------

// Les quatre motifs « n'a pas pu se faire » (D1), déclarés en dur.
const SUFFIXE_FAMILLE = 'so its git identity could not be verified';
const MOTIFS_TRANSITOIRES = [
  'has git metadata that could not be resolved',
  'has a .git entry that could not be examined',
  'git could not be run to resolve it',
  'its .git entry exists but could not be examined',
];
// Les motifs qui CONCLUENT : jamais dans la liste (D1).
const MOTIFS_QUI_CONCLUENT = [
  'it is a bare repository',
  'it is a symbolic link',
  'a .git entry exists there but git could not resolve it',
];

describe(`${STEP} — rejeu borné d'un refus transitoire (SKILL-162, SKILL-238)`, () => {
  // ⚠️ Mutation témoin : retirer l'un des quatre motifs → rouge ; ajouter
  // `it is a bare repository` à la liste → rouge.
  it('11 — la prose porte le suffixe de la famille et exactement les quatre motifs transitoires, aucun motif qui conclut', () => {
    const s = platir(prose(extrait()));
    expect(s, 'D1 : le suffixe de la famille « invérifiable » manque.').toContain(SUFFIXE_FAMILLE);
    for (const m of MOTIFS_TRANSITOIRES) {
      expect(s, `D1 : le motif transitoire « ${m} » manque.`).toContain(m);
    }
    for (const m of MOTIFS_QUI_CONCLUENT) {
      expect(s, `D1 : « ${m} » conclut — il ne doit pas figurer dans la liste.`).not.toContain(m);
    }
  });

  // ⚠️ Mutation témoin : écrire `trois rejeux au plus` → rouge ; écrire
  // `Tentatives : <n>/4` → rouge.
  it('12 — pause `sleep 60` en arrière-plan, appel identique, deux rejeux au plus ; le STOP dit Tentatives : <n>/3', () => {
    const ex = extrait();
    const s = platir(prose(ex));
    expect(s, 'D2 : la pause est `sleep 60`.').toContain('`sleep 60`');
    expect(s, 'D2 : la pause se lance avec `run_in_background: true`.').toContain('`run_in_background: true`');
    expect(s, 'D2 : le rejeu est celui de l’appel identique.').toContain('l\'appel identique');
    expect(s, 'D2 : deux rejeux au plus.').toContain('deux rejeux au plus');
    const gabarit = blocs(ex).at(-1) ?? '';
    expect(gabarit, 'D4 : le gabarit du STOP porte le compte des tentatives.').toContain('Tentatives : <n>/3');
  });

  // ⚠️ Mutation témoin : déplacer la clause « deux rejeux au plus » après le
  // bloc bash → rouge ; retirer « sans nouvelle pause ni nouveau rejeu » →
  // rouge ; rétablir « Tu défais ce qu'elle a posé » sans « après le dernier
  // refus » dans le paragraphe d'ouverture → rouge.
  it('13 — le régime précède le bloc bash du rollback, qui n’a lieu qu’après le dernier refus', () => {
    const ex = extrait();
    // Aplati : la clause peut être coupée par un retour à la ligne de la source.
    const plat = platir(ex);
    const iRejeux = plat.indexOf('deux rejeux au plus');
    const iBash = plat.indexOf('```');
    expect(iRejeux, 'D2 : « deux rejeux au plus » introuvable dans l’extrait.').not.toBe(-1);
    expect(iBash, 'L’extrait doit porter un bloc clôturé (le rollback).').not.toBe(-1);
    expect(iRejeux, 'Le régime de rejeu doit précéder le bloc bash du rollback.').toBeLessThan(iBash);
    const s = platir(prose(ex));
    expect(s, 'D3 : le rollback a lieu après le dernier refus.').toContain('après le dernier refus');
    expect(s, 'D3 : un refus non transitoire est rendu sans nouvelle pause ni nouveau rejeu.').toContain(
      'sans nouvelle pause ni nouveau rejeu'
    );
    // Le paragraphe d'ouverture ne prescrit plus de défaire avant le dernier refus.
    const ouverture = platir(ex.trim().split(/\n\s*\n/)[0]);
    const iDernier = ouverture.indexOf('après le dernier refus');
    const iDefais = ouverture.search(/\bdéfais\b/i);
    expect(iDefais, 'Le paragraphe d’ouverture doit encore parler du rollback (« défais »).').not.toBe(-1);
    expect(iDernier, 'Le paragraphe d’ouverture doit conditionner le rollback à « après le dernier refus ».').not.toBe(-1);
    expect(iDernier, '« après le dernier refus » doit précéder « défais » dans le paragraphe d’ouverture.').toBeLessThan(
      iDefais
    );
  });

  // ⚠️ Mutation témoin : remettre `→ /worktree-clean` dans le gabarit → rouge.
  it('14 — la ligne Worktree du harnais énumère chaque chemin cité et pointe /cloture, plus /worktree-clean (D4, D5 bis)', () => {
    const ex = extrait();
    const gabarit = blocs(ex).at(-1) ?? '';
    const ligne = lignes(gabarit).find((l) => l.includes('Worktree du harnais (locked)')) ?? '';
    expect(ligne, 'Le gabarit doit porter la ligne « Worktree du harnais (locked) ».').not.toBe('');
    expect(ligne, 'D4 : la ligne énumère chaque chemin cité par chaque refus.').toContain(
      'chaque chemin cité par chaque refus'
    );
    expect(ligne, 'D5 bis : la ligne pointe /cloture.').toContain('/cloture');
    expect(ligne, 'D5 bis : /worktree-clean ne sait pas retirer un worktree locked.').not.toContain('/worktree-clean');
    expect(prose(ex), 'D5 bis : la prose de l’extrait ne nomme plus /worktree-clean.').not.toContain('/worktree-clean');
    expect(platir(prose(ex)), 'D5 bis : la prose nomme /cloture.').toContain('`/cloture`');
  });

  // ⚠️ Mutation témoin : retirer la phrase → rouge.
  it('14 bis — le wip reste en place pendant les pauses et les rejeux (D2)', () => {
    expect(platir(prose(extrait()))).toContain('reste en place pendant les pauses et les rejeux');
  });

  // ⚠️ Mutation témoin : retirer la phrase → rouge.
  it('15 — ces refus ne sont pas une corruption : pas de .git fautif à chercher, aucun worktree à supprimer (D5)', () => {
    const s = platir(prose(extrait()));
    expect(s, 'D5 : ces motifs ne sont pas une corruption.').toContain('ne sont pas une corruption');
    expect(s, 'D5 : ne chercher aucun `.git` fautif.').toMatch(/ne cherche aucun `\.git` fautif/);
    expect(s, 'D5 : ne proposer de supprimer aucun worktree.').toMatch(/supprimer aucun worktree/);
  });

  // ⚠️ Mutation témoin : remettre « tu défais ce qu'elle a posé » (antécédent
  // « Une tentative refusée ») → rouge ; remettre « (un défaut réel) » pour les
  // autres motifs de la famille → rouge.
  it('15 bis — le rollback défait ce que l’Étape 5.5 a posé (pas ce que les tentatives ont posé) ; les motifs non classés ne sont pas diagnostiqués « défaut réel »', () => {
    const s = platir(prose(extrait()));
    expect(s, 'Le rollback porte sur ce que l’Étape 5.5 a posé : « elle » aurait « une tentative refusée » pour antécédent.').toContain(
      "tu défais ce que l'Étape 5.5 a posé"
    );
    expect(s, 'Le rollback ne défait pas « ce qu’elle a posé » (ambigu).').not.toContain('ce qu\'elle a posé');
    expect(s, 'D5 : aucun diagnostic « défaut réel » pour les motifs que la spec ne classe pas.').not.toContain('défaut réel');
  });

  // ⚠️ Mutation témoin : retirer la phrase → rouge.
  it('16 — en cross-repo, pas de rejeu (D6)', () => {
    const s = platir(prose(extrait()));
    expect(s, 'D6 : le cross-repo n’a pas de rejeu.').toMatch(/\*\*Cross-repo\*\* : pas de rejeu/);
  });

  // ⚠️ Mutation témoin : retirer la phrase → rouge.
  it('17 — au lancement réussi, le message nomme les worktrees des tentatives refusées (D3)', () => {
    const s = platir(prose(extrait()));
    expect(s, 'D3 : les worktrees refusés sont nommés dans le message du lancement réussi.').toContain(
      'Dans le même message que ce lancement réussi, **nomme** les worktrees des tentatives refusées'
    );
  });

  // ⚠️ Mutation témoin : ajouter un bloc clôturé à l'extrait → rouge ; ajouter
  // un second `Puis **STOP**` → rouge.
  it('18 — l’extrait porte exactement un « Puis **STOP** » et deux blocs clôturés', () => {
    const ex = extrait();
    expect(occurrences(ex, LOCUTION_STOP), `« ${LOCUTION_STOP} » doit figurer exactement une fois (registre, cas 9).`).toBe(1);
    expect(blocs(ex).length, 'L’extrait porte exactement deux blocs clôturés : [bash, gabarit] (cas 6 et 10).').toBe(2);
  });
});

describe('specs/skill-159.md — bandeau de supersession sur D3 (SKILL-162, D8)', () => {
  // ⚠️ Mutation témoin : retirer le bandeau → rouge.
  it('19 — la dernière ligne non vide avant D3 est un bandeau nommant SKILL-162, isolé par des lignes vides', () => {
    const l = readNormalized(REPO_ROOT, 'specs/skill-159.md').split('\n');
    const iD3 = l.findIndex((x) => x.startsWith('**D3 — Aucun rejeu'));
    expect(iD3, 'specs/skill-159.md : « **D3 — Aucun rejeu » introuvable.').not.toBe(-1);
    let i = iD3 - 1;
    while (i >= 0 && l[i].trim() === '') i--;
    expect(estBandeauDe(l[i], 'SKILL-162'), `Bandeau SKILL-162 attendu avant D3, trouvé : « ${l[i]} ».`).toBe(true);
    expect(l[i + 1].trim(), 'Une ligne vide doit suivre le bandeau (pas de fusion avec D3).').toBe('');
    expect(l[i - 1].trim(), 'Une ligne vide doit précéder le bandeau (pas de fusion avec D2).').toBe('');
    expect(i + 1, 'Le bandeau est collé à D3 sans ligne vide.').toBeLessThan(iD3);
  });
});

describe(`${SDD} — § Règles strictes : liste fermée des fins de tour (SKILL-162)`, () => {
  // SKILL-236 : l'item de la gate de l'Étape 5 a quitté la liste — l'item
  // `run_in_background` passe de 3 à 2, le STOP de 4 à 3.
  // ⚠️ Mutation témoin : retirer « pause avant un rejeu » de l'item 2 → rouge.
  it('20 — l’item `run_in_background` nomme la pause de l’Étape 6', () => {
    const raw = lireSdd();
    const debut = raw.indexOf('2. **`run_in_background: true`**');
    const fin = raw.indexOf('3. un **STOP**', debut);
    expect(debut, 'Item 2 de la liste fermée introuvable.').not.toBe(-1);
    expect(fin, 'Item 3 de la liste fermée introuvable après l’item 2.').toBeGreaterThan(debut);
    expect(platir(raw.slice(debut, fin)), 'L’item 2 doit nommer « Étape 6, pause avant un rejeu ».').toContain(
      'Étape 6, pause avant un rejeu'
    );
  });

  // Finding de revue SKILL-236 n° 1 : le STOP du refus renvoie à la liste par
  // son NUMÉRO d'item ; retirer un item (la gate de l'Étape 5) a décalé le
  // STOP sans que le renvoi suive. Le test relit l'item que le renvoi désigne
  // et exige que ce soit celui du STOP.
  // SKILL-238 — cas 21 RÉÉCRIT (invalidé : il lisait le renvoi dans le tronc) :
  // le renvoi est lu dans l'extrait du STEP, la liste fermée reste lue dans le
  // tronc.
  // ⚠️ Mutation témoin : rétablir « (item 4 de la liste fermée des fins de
  // tour) » dans le step → rouge (l'item 4 est celui de l'Étape 7) ; changer N → rouge.
  it('21 — le renvoi « item N » du STOP du refus, lu dans le step, désigne l’item STOP de la liste fermée du tronc', () => {
    const raw = lireSdd();
    const renvoi = platir(extrait(lireStep())).match(/\(item (\d+) de la liste fermée des fins de tour\)/);
    expect(renvoi, 'Le STOP du refus doit renvoyer à la liste fermée des fins de tour par son numéro d’item.').not.toBe(
      null
    );
    const n = renvoi[1];
    const re = new RegExp(`^  ${n}\\. (.*)$`, 'm');
    const liste = sectionEntre(raw, '- **Où ton tour se termine — liste fermée.**', '- **Gate de revue', SDD);
    const item = liste.match(re);
    expect(item, `Item ${n} introuvable dans la liste fermée des fins de tour.`).not.toBe(null);
    expect(item[1], `Le renvoi désigne l’item ${n}, qui n’est pas celui du STOP : « ${item[1]} ».`).toMatch(
      /^un \*\*STOP\*\*/
    );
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
  // SKILL-238 — cas 9 RÉÉCRIT (invalidé : l'entrée vivait dans le tronc, sous le
  // titre de l'Étape 6) : elle est cherchée sur le STEP, sous son titre, et sa
  // locution est lue dans l'extrait du step. L'entrée PRÉEXISTANTE (`effort` hors
  // énuméré) reste, elle, au tronc.
  // ⚠️ Mutation témoin : passer la nature de l'entrée « Puis **STOP** » à
  // `mention` → rouge ; laisser l'entrée sur l'ancien fichier (le tronc) → rouge.
  it('9 — une entrée `anomalie` du step, distincte de l’entrée préexistante du tronc, désigne une ligne de l’extrait', () => {
    const inv = JSON.parse(readNormalized(REPO_ROOT, REGISTRE));
    expect(extrait(), `La locution « ${LOCUTION_STOP} » doit être une sous-chaîne de l'extrait ${OUVRANT}.`).toContain(
      LOCUTION_STOP
    );
    expect(LOCUTION_STOP).not.toBe(LOCUTION_PREEXISTANTE);
    const entrees = inv.points.filter(
      (e) => e.fichier === STEP && e.section === TITRE_STEP && e.locution === LOCUTION_STOP
    );
    expect(entrees.length, `${REGISTRE} doit porter une entrée « ${LOCUTION_STOP} » dans « ${TITRE_STEP} » de ${STEP}.`).toBe(1);
    expect(
      inv.points.filter((e) => e.fichier === SDD && e.locution === LOCUTION_STOP),
      `${REGISTRE} ne doit plus porter « ${LOCUTION_STOP} » sur ${SDD}.`
    ).toEqual([]);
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
