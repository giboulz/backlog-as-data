// SKILL-116 — l'Étape 1 de `/send` compose le message de commit elle-même,
// l'affiche, et ne le demande JAMAIS. Avant ce ticket, l'étape avait deux
// régimes et les deux rataient le cas réel : `$ARGUMENTS` était pris pour
// message sans aucun contrôle de forme (`/send et regarde aussi les worktrees`
// → un sujet hors convention, sans scope, donc invisible du hook `merge`), et
// sans argument le skill ATTENDAIT une réponse que l'utilisateur ne veut pas
// donner.
//
// Ce fichier garde la prescription écrite dans `commands/send.md`, pas un
// comportement exécutable : le « code » de ce ticket EST de la prose lue par un
// agent. Le verrou qui compte est le cas 9 — la liste des types promouvants
// déclarée par le skill est comparée à `COMMIT_SCOPE_RE` du bundle backlog
// COMMITÉ ici (`tools/backlog/backlog.mjs`), le consommateur réel. Le jour où
// INFRA-25 s'étend à un troisième type, ce test rougit au lieu de laisser
// `send.md` mentir.
//
// ⚠️ Style de la maison, repris de `send-empty-selection-coherence.test.js` :
// helpers PARTAGÉS `readNormalized` / `extractSection` / `platir` de
// `__tests__/helpers/prompt-blocks.js` (jamais une découpe recopiée —
// specs/skill-43.md), extraction scopée par ancre littérale, texte APLATI avant
// toute assertion de contenu — `send.md` est dur-wrappé et ses phrases clés
// sont coupées par un retour à la ligne.
//
// ⚠️ Chaque `it` documente en commentaire la mutation-témoin qui doit le faire
// rougir (convention D3 du dépôt).

// SKILL-129 — le régime « working tree propre » de l'Étape 1 ne parle plus du
// message de commit : un `$ARGUMENTS` non repris y est une demande en attente,
// pas un message écarté (D1). Une Étape 6, neuve, honore cette demande après
// l'Étape 5 — sauf arrêt prescrit ailleurs (D4) ou absence d'argument (D5).
// Cas 11 et 12 ci-dessous, ajoutés à la suite du cas 10.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { readNormalized, extractSection, extractBetween, platir } from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const FILE = 'commands/send.md';
const BUNDLE_FILE = 'tools/backlog/backlog.mjs';

const raw = readNormalized(REPO_ROOT, FILE);

// Extraction scopée : la section, en-tête exclu, jusqu'au prochain `## `. Les
// sous-titres `###` de l'Étape 1 n'interrompent PAS la découpe (`/^##\s/` ne
// matche pas `### `), ce qui est exactement voulu — ils font partie du corps.
function section(headingRe, label) {
  const body = extractSection(raw, headingRe);
  expect(body, `${FILE} : section "${label}" introuvable.`).not.toBeNull();
  return platir(body);
}

const etape1 = () => section(/^## Étape 1\b/, '## Étape 1');
// SKILL-233 : l'Étape 2 (et son § Substitutions) est supprimée avec le
// pipeline en prose ; `<message>` est désormais déclaré dans la section du
// script, qui le reçoit par `--message`.
const pipeline = () => section(/^## Pipeline `send\.mjs`/, '## Pipeline `send.mjs`');

describe('SKILL-116 — /send : le message de commit est dérivé et affiché, jamais demandé', () => {
  // Cas 1 — D1. La question a disparu.
  // ⚠️ Ancre choisie pour ne PAS entrer en collision avec le cas 7 : la
  // formulation affirmative que ce dernier exige est « n'attend aucune
  // réponse », dont « attendre sa réponse » n'est pas une sous-chaîne.
  // Mutation-témoin : réintroduire dans l'Étape 1 la puce « Sinon → demander le
  // message de commit à l'utilisateur et **attendre sa réponse** » → rouge.
  it('cas 1 — l’Étape 1 ne demande plus le message et n’attend plus de réponse', () => {
    const flat = etape1();
    expect(
      flat.includes("demander le message de commit à l'utilisateur"),
      `${FILE} : l'Étape 1 demande de nouveau le message de commit à ` +
        `l'utilisateur — D1 l'interdit : /send compose le message lui-même.`
    ).toBe(false);
    expect(
      flat.includes('attendre sa réponse'),
      `${FILE} : l'Étape 1 attend de nouveau une réponse de l'utilisateur — ` +
        `D1 l'interdit : l'affichage n'est pas une demande de confirmation.`
    ).toBe(false);
  });

  // Cas 2 — D2. `$ARGUMENTS` n'est plus le message par défaut.
  // Mutation-témoin : remettre la puce « Si `$ARGUMENTS` est fourni →
  // l'utiliser directement comme message de commit », ou retirer la phrase qui
  // écarte un argument non conforme → rouge.
  it('cas 2 — $ARGUMENTS n’est plus le message par défaut, et le texte le dit', () => {
    const flat = etape1();
    expect(
      flat.includes("l'utiliser directement comme message de commit"),
      `${FILE} : l'Étape 1 reprend de nouveau $ARGUMENTS DIRECTEMENT comme ` +
        `message de commit, sans contrôle de forme — c'est le défaut que D2 ferme.`
    ).toBe(false);
    expect(
      flat.includes("n'est pas pris pour message"),
      `${FILE} : l'Étape 1 n'énonce plus qu'un $ARGUMENTS non conforme n'est ` +
        `pas pris pour message (D2).`
    ).toBe(true);
  });

  // Cas 3 — les DEUX formes de reprise verbatim sont écrites : la grammaire
  // conventionnelle (les sept types + le scope parenthésé) et la forme `-m`.
  // Mutation-témoin : retirer la puce `-m` (le message imposé devient
  // inatteignable), ou retirer un des sept types de la grammaire → rouge.
  //
  // ⚠️ Les sept types sont cherchés DANS L'ÉNONCÉ DE LA GRAMMAIRE, jamais dans
  // toute la section (finding 3 de la revue) : `feat`, `fix`, `docs` et `chore`
  // sont cités ailleurs — « Seuls `feat` et `fix` promeuvent », puce « type » —
  // donc un `.includes()` à l'échelle de la section laissait la mutation-témoin
  // (« retirer un type DE LA GRAMMAIRE ») VERTE pour quatre types sur sept. La
  // tranche est délimitée par deux ancres de l'énoncé lui-même.
  //
  // ⚠️ Le scope est FACULTATIF (finding 5) : `type: sujet` est la forme que le
  // repli de D5 émet et que le skill déclare conventionnelle. Refuser en entrée
  // ce qu'on produit en sortie envoyait un `/send fix: …` parfaitement typé au
  // régime « contexte libre », donc en tâche fantôme.
  it('cas 3 — les deux formes de reprise verbatim sont écrites (grammaire et -m)', () => {
    const flat = etape1();
    const mGrammaire = /un type parmi(.+?)un sujet non vide/.exec(flat);
    expect(
      mGrammaire,
      `${FILE} : l'Étape 1 n'énonce plus la grammaire conventionnelle (« un ` +
        `type parmi … un sujet non vide ») — elle doit être écrite DANS le ` +
        `skill, qui est lu seul.`
    ).not.toBeNull();
    const grammaire = mGrammaire[1];
    for (const type of ['feat', 'fix', 'docs', 'chore', 'refactor', 'test', 'perf']) {
      expect(
        grammaire.includes('`' + type + '`'),
        `${FILE} : l'énoncé de la grammaire ne cite plus le type \`${type}\` — ` +
          `un type absent de la grammaire cesse d'être repris verbatim, et la ` +
          `phrase de l'utilisateur part en contexte libre.`
      ).toBe(true);
    }
    expect(
      grammaire.includes('un scope entre parenthèses'),
      `${FILE} : l'Étape 1 ne décrit plus le scope parenthésé de la grammaire.`
    ).toBe(true);
    expect(
      flat.includes('`type: sujet` est aussi conforme'),
      `${FILE} : l'Étape 1 n'accepte plus en entrée la forme SANS scope, alors ` +
        `que le repli de D5 l'émet en sortie et que le skill la déclare ` +
        `conventionnelle. Un \`/send fix: …\` retomberait en contexte libre.`
    ).toBe(true);
    expect(
      flat.includes('`-m '),
      `${FILE} : l'Étape 1 ne prévoit plus la forme \`-m \` — la seule soupape ` +
        `par laquelle l'utilisateur peut imposer un message.`
    ).toBe(true);
    expect(
      flat.includes('le reste de la chaîne est le message'),
      `${FILE} : l'Étape 1 ne dit plus ce que \`-m \` fait du reste de la chaîne.`
    ).toBe(true);
  });

  // Cas 4 — D3. Le type est gardé par sa RAISON, et son exception l'est aussi.
  // Garder l'interdit sans l'exception laisserait un futur éditeur supprimer
  // cette dernière comme une contradiction — et rendrait `chore(backlog): merge`
  // de l'Étape 4.5 formellement hors convention selon le skill lui-même.
  // Mutation-témoin : retirer la mention du hook `merge` (l'interdit devient un
  // caprice), retirer la phrase d'exception `docs`/`chore`, ou remplacer la
  // prescription de type par « le type qui décrit le mieux le diff » → rouge.
  //
  // ⚠️ Ancré sur la puce « type » de la dérivation, PAS sur la phrase « Seuls
  // `feat` et `fix` promeuvent un ticket » : cette dernière appartient au cas 9,
  // et une mutation qui y ajoute un type (le témoin A du cas 9) doit faire
  // rougir le cas 9 SEUL. Deux gardes sur la même phrase auraient rendu
  // impossible de distinguer ce qui casse.
  it('cas 4 — feat/fix prescrits, docs/chore interdits sur le travail du ticket, avec la raison et l’exception', () => {
    const flat = etape1();
    expect(
      flat.includes('`feat` si le commit apporte une capacité neuve') &&
        flat.includes("`fix` s'il corrige"),
      `${FILE} : l'Étape 1 ne prescrit plus \`feat\`/\`fix\` comme le type du ` +
        `commit qui porte le travail du ticket.`
    ).toBe(true);
    expect(
      flat.includes('Jamais `docs` ni `chore`') &&
        flat.includes('pour un commit qui porte le travail du ticket'),
      `${FILE} : l'Étape 1 n'interdit plus \`docs\`/\`chore\` pour un commit ` +
        `qui porte le travail du ticket (D3).`
    ).toBe(true);
    expect(
      flat.includes('hook `merge`'),
      `${FILE} : l'Étape 1 ne nomme plus le hook \`merge\` comme raison de ` +
        `l'interdit — une règle sans sa raison se fait supprimer.`
    ).toBe(true);
    expect(
      flat.includes('restent le type juste pour un commit qui ne porte aucun travail de ticket'),
      `${FILE} : l'Étape 1 a perdu l'exception — \`docs\`/\`chore\` restent le ` +
        `type JUSTE pour un geste hors ticket (dont \`chore(backlog): merge\` ` +
        `de l'Étape 4.5). Sans elle, le skill se contredit lui-même.`
    ).toBe(true);
  });

  // Cas 5 — D4/D5. Les deux sources du scope sont écrites DANS L'ORDRE, et le
  // repli vient après elles. Assertion positionnelle sur trois ancres
  // littérales et non ambiguës.
  // ⚠️ Ne PAS ancrer sur le jeton nu `backlog` : il apparaît ailleurs dans la
  // section (puce « type »), l'assertion serait fausse contre un texte pourtant
  // conforme.
  // Mutation-témoin : intervertir les deux sources (le nom de branche avant les
  // commits de la branche) → rouge.
  it('cas 5 — les deux sources du scope sont ordonnées, le repli après elles', () => {
    const flat = etape1();
    const iCommits = flat.indexOf('main..HEAD');
    const iBranche = flat.indexOf('nom de la branche');
    const iRepli = flat.indexOf('les deux sources sont muettes');
    expect(
      iCommits,
      `${FILE} : l'Étape 1 ne cite plus \`git log main..HEAD\` — la source 1 ` +
        `du scope (les commits déjà sur la branche) a disparu.`
    ).toBeGreaterThan(-1);
    expect(
      iBranche,
      `${FILE} : l'Étape 1 ne cite plus le nom de la branche — la source 2 du ` +
        `scope a disparu.`
    ).toBeGreaterThan(iCommits);
    expect(
      iRepli,
      `${FILE} : l'Étape 1 ne prévoit plus le repli « les deux sources sont ` +
        `muettes » APRÈS les deux sources (D5).`
    ).toBeGreaterThan(iBranche);
  });

  // Cas 6 — la définition de `<message>` au § Substitutions de l'Étape 2 suit
  // D1/D2 : elle ne renvoie plus à une demande faite à l'utilisateur.
  // Mutation-témoin : réécrire la ligne en « le message de commit — $ARGUMENTS
  // ou demandé à l'utilisateur, Étape 1 » → rouge.
  //
  // ⚠️ Troisième assertion (finding 8) : `<message>` doit rester le SEUL
  // placeholder de l'Étape 1. Le § Portée de specs/skill-116.md l'exige, et F3
  // de `commands-shape-coherence.test.js` ne l'attrape PAS ici — ses jetons
  // minuscules ne sont cherchés que dans les blocs ```bash, alors que la
  // grammaire s'écrit en prose. La conformité tenait donc à un accident de
  // placement ; ce garde-là la tient par la règle.
  // Mutation-témoin : réécrire la grammaire en `<type>(<scope>): <sujet>` →
  // rouge.
  it('cas 6 — le § Substitutions de la section du script ne définit plus <message> par une demande', () => {
    const flat = pipeline();
    expect(
      flat.includes('`<message>`'),
      `${FILE} : la section du script ne déclare plus le placeholder \`<message>\` — il ` +
        `est utilisé dans le bloc bash du lancement et doit rester déclaré (F3).`
    ).toBe(true);
    expect(
      flat.includes("demandé à l'utilisateur"),
      `${FILE} : le § Substitutions définit encore \`<message>\` comme « demandé ` +
        `à l'utilisateur » — faux depuis D1.`
    ).toBe(false);
    const orphelins = [
      ...new Set((etape1().match(/<[a-z][a-z0-9_-]{1,}>/g) || [])),
    ].filter((t) => t !== '<message>');
    expect(
      orphelins,
      `${FILE} : l'Étape 1 introduit ${JSON.stringify(orphelins)} — le ` +
        `§ Portée de specs/skill-116.md n'autorise AUCUN placeholder neuf, ` +
        `\`<message>\` reste le seul. Écrire la grammaire sans chevrons ` +
        `(\`type(scope): sujet\`) : le jour où un exemple exécutable la cite ` +
        `dans un bloc bash, F3 rougirait sur autant d'orphelins d'un coup.`
    ).toEqual([]);
  });

  // Cas 7 — D2bis. L'affichage est prescrit, il n'est PAS un point d'arrêt, et
  // il dit que l'argument non conforme n'a pas servi de message. Ce cas croise
  // volontairement le cas 2 : celui-ci garde la règle, celui-là garde qu'elle
  // est DITE à l'utilisateur — sans quoi la mention se retire comme un doublon
  // et l'utilisateur recroit que sa phrase a servi.
  // Mutation-témoin : retirer la mention « n'a pas été pris pour message » de
  // l'affichage, ou transformer l'affichage en demande de confirmation → rouge.
  //
  // ⚠️ Assertion POSITIONNELLE (finding 1) : D2bis doit être énoncée AVANT
  // l'aiguillage propre/sale, donc valoir dans les DEUX régimes. Écrite sous la
  // seule branche « Sinon » (working tree sale), elle laissait le régime le
  // plus fréquent — working tree propre, le cas nominal après /sdd-run-ticket,
  // dont l'implémenteur a déjà commité — perdre la seconde moitié de « send, et
  // regarde aussi les worktrees » SANS même en avertir l'utilisateur : la
  // panne exacte que D2bis ferme, laissée ouverte.
  // Mutation-témoin : déplacer la clause générale sous la puce « Sinon » → rouge.
  //
  // ⚠️ L'avertissement de D3bis porte sur les DEUX moitiés de la condition de
  // promotion (finding 2) : le type ET la forme d'id du scope. Testé sur le
  // seul préfixe `feat(`/`fix(`, il laissait passer sans un mot un
  // `/send fix(cli): …` repris verbatim — bon type, scope qui n'est pas un id,
  // `ID_RE.test('cli')` faux dans `tools/backlog/backlog.mjs`, donc aucun id
  // ajouté, hook à 0, ticket bloqué en `wip`. Le régime dérivé filtre bien
  // cette forme (source 1) ; le trou était entier dans le régime verbatim.
  // Mutation-témoin : réduire l'avertissement au seul préfixe du type → rouge.
  it('cas 7 — l’affichage est prescrit, signale l’argument écarté, et n’arrête pas', () => {
    const flat = etape1();
    const iGeneral = flat.indexOf('working tree propre compris');
    // SKILL-233 : l'aiguillage « propre » mène au lancement du script.
    const iAiguillage = flat.indexOf('passer directement au lancement du script');
    expect(
      iGeneral,
      `${FILE} : l'Étape 1 n'énonce plus que le sort d'un \`$ARGUMENTS\` non ` +
        `repris vaut aussi sur un working tree PROPRE (D2bis).`
    ).toBeGreaterThan(-1);
    expect(
      iAiguillage,
      `${FILE} : la clause D2bis (« … working tree propre compris ») est passée ` +
        `APRÈS l'aiguillage propre/sale — donc sous la seule branche « working ` +
        `tree sale ». Sur un working tree propre, le cas NOMINAL après ` +
        `/sdd-run-ticket, la demande de l'utilisateur serait de nouveau perdue ` +
        `en silence.`
    ).toBeGreaterThan(iGeneral);
    expect(
      flat.includes("un scope qui a la forme d'un id — avertir"),
      `${FILE} : l'avertissement de D3bis ne couvre plus les DEUX moitiés de la ` +
        `condition de promotion (le type ET la forme d'id du scope). Un ` +
        `\`fix(cli): …\` repris verbatim passerait sans un mot et ne ` +
        `promouvrait rien, en silence.`
    ).toBe(true);
    // SKILL-233 : c'est le script qui committe ; l'affichage précède son lancement.
    expect(
      flat.includes('Avant le lancement, afficher'),
      `${FILE} : l'Étape 1 ne prescrit plus d'afficher le message AVANT le lancement du script, qui committe.`
    ).toBe(true);
    expect(
      flat.includes("le message retenu et d'où il vient"),
      `${FILE} : l'affichage ne dit plus le message retenu ET sa provenance ` +
        `(repris verbatim / dérivé).`
    ).toBe(true);
    expect(
      flat.includes("n'a pas été pris pour message"),
      `${FILE} : l'affichage ne signale plus qu'un $ARGUMENTS non conforme n'a ` +
        `pas servi de message (D2bis).`
    ).toBe(true);
    expect(
      flat.includes("traité comme une demande après le `/send`"),
      `${FILE} : l'Étape 1 ne dit plus que l'argument écarté reste une ` +
        `instruction, honorée APRÈS le /send (D2bis).`
    ).toBe(true);
    expect(
      flat.includes("n'attend aucune réponse"),
      `${FILE} : l'Étape 1 ne dit plus que l'affichage n'est pas un point ` +
        `d'arrêt — c'est la moitié de D1 qui se perd en premier.`
    ).toBe(true);
  });

  // Cas 8 — le scope dérivé a la FORME d'un id, et le motif de branche n'exige
  // aucun suffixe après le numéro (les branches nominales de ce dépôt sont
  // `claude/skill-NN` tout court). Sans ce cas, un rédacteur remplace la forme
  // par « le scope du ticket » et le hook cesse de promouvoir sans qu'un test
  // bouge.
  // Mutation-témoin A : retirer le motif d'id → rouge.
  // Mutation-témoin B : rendre le suffixe obligatoire dans le motif de branche
  // (remplacer `(?:-|$)` par `-`) → rouge.
  //
  // ⚠️ Les deux motifs sont EXTRAITS du texte puis EXÉCUTÉS (finding 4), jamais
  // comparés à un littéral. Trois défauts fermés d'un coup : (a) une égalité
  // littérale rougissait à faux sur tout durcissement qui PRÉSERVE l'invariant
  // (p. ex. `[a-z][a-z0-9]*` pour accepter `claude/blg2-11`), avec un message
  // accusant une régression inexistante ; (b) le garde « pas de suffixe
  // obligatoire » était mort — il testait la présence de la sous-chaîne
  // `(?:-|$)`, que le littéral exigé par l'assertion voisine CONTIENT déjà,
  // donc il ne pouvait pas échouer seul ; (c) le § Tests de specs/skill-116.md
  // dit « ou son équivalent littéral », ce qu'une égalité de chaîne ne sait pas
  // lire. Exécuter les motifs teste l'invariant, pas sa graphie.
  it('cas 8 — le scope dérivé porte la forme d’un id, et le motif de branche n’exige pas de suffixe', () => {
    const flat = etape1();

    const mId = /`(\^\[A-Z\][^`]+\$)`/.exec(flat);
    expect(
      mId,
      `${FILE} : l'Étape 1 ne cite plus la forme d'un id pour le scope repris ` +
        `des commits de la branche — sans elle, un scope quelconque passe et le ` +
        `hook \`merge\` ne promeut rien.`
    ).not.toBeNull();
    const reId = new RegExp(mId[1]);
    for (const bon of ['SKILL-116', 'BLG-11', 'INFRA-33']) {
      expect(
        reId.test(bon),
        `${FILE} : le motif d'id cité (\`${mId[1]}\`) rejette \`${bon}\`, qui ` +
          `EST un id de ce dépôt — le scope d'un commit de ticket serait ` +
          `écarté et le hook \`merge\` ne promouvrait plus rien.`
      ).toBe(true);
    }
    for (const mauvais of ['cli', 'backlog', 'SKILL', 'skill-116']) {
      expect(
        reId.test(mauvais),
        `${FILE} : le motif d'id cité (\`${mId[1]}\`) accepte \`${mauvais}\`, ` +
          `qui n'est PAS un id — \`ID_RE\` du bundle le rejette, donc un tel ` +
          `scope ne promeut rien alors que le skill le donnerait pour bon.`
      ).toBe(false);
    }

    const mBranche = /`(\^claude\/[^`]+)`/.exec(flat);
    expect(
      mBranche,
      `${FILE} : l'Étape 1 ne cite plus le motif de dérivation du scope depuis ` +
        `le nom de branche.`
    ).not.toBeNull();
    const reBranche = new RegExp(mBranche[1]);
    // Les trois exemples que le skill donne lui-même, plus la branche nominale
    // de ce ticket. Le témoin B (`(?:-|$)` → `-`) fait échouer les deux
    // premiers ; un durcissement qui préserve l'invariant reste vert.
    for (const [branche, attendu] of [
      ['claude/skill-09', 'skill-09'],
      ['claude/skill-116', 'skill-116'],
      ['claude/blg-11-skill-64-fcd415', 'blg-11'],
    ]) {
      expect(
        reBranche.exec(branche)?.[1],
        `${FILE} : le motif de branche cité (\`${mBranche[1]}\`) ne rend pas ` +
          `\`${attendu}\` sur \`${branche}\`. Un motif qui exige un suffixe ` +
          `après le numéro raterait 100 % des branches nominales du dépôt ` +
          `(\`claude/skill-09\`, sans suffixe).`
      ).toBe(attendu);
    }
    expect(
      reBranche.test('claude/skill-send-improvement-d1b09e'),
      `${FILE} : le motif de branche cité (\`${mBranche[1]}\`) matche une ` +
        `branche SANS segment de chiffres — il fabriquerait un scope qui n'est ` +
        `pas un id, au lieu de laisser la main au repli sans scope (D5).`
    ).toBe(false);
  });

  // Cas 9 — LE verrou de D3 : la liste des types déclarés promouvants par le
  // skill est comparée à la grammaire du consommateur réel, `COMMIT_SCOPE_RE`
  // du bundle backlog commité ici. Manœuvre reprise de
  // `__tests__/backlog-bundle-coherence.test.js` (SKILL-33/35), qui lit déjà ce
  // bundle EN TEXTE pour verrouiller la prose d'un skill contre lui.
  // Mutation-témoin A : écrire « Seuls `feat`, `fix` et `docs` promeuvent un
  // ticket » dans send.md → rouge.
  // Mutation-témoin B (EN MÉMOIRE, jamais en éditant le bundle vendorisé) :
  // simuler `COMMIT_SCOPE_RE = /^(?:feat|fix|refactor)\(...` → rouge.
  //
  // ⚠️ UN SEUL `it` — le § Vérification de specs/skill-116.md chiffre la ligne
  // de base attendue avant implémentation (« 9 rouges / 1 vert », un cas = un
  // `it`). Découper ce cas en trois `it` (extractibilité, unicité, égalité)
  // ferait mentir ce compte, et deux des trois seraient verts d'emblée.
  it('cas 9 — la liste des types promouvants est verrouillée sur le bundle', () => {
    // Lecture en TEXTE, jamais en ESM (même raison que
    // backlog-bundle-coherence.test.js : le bundle pèse ~656 Ko). Une
    // extraction cassée rend `null`, JAMAIS un tableau vide qui passerait
    // trivialement l'égalité finale — le verrou doit hurler, pas se désarmer
    // en silence.
    const bundleRaw = readNormalized(REPO_ROOT, BUNDLE_FILE);
    const mBundle = /COMMIT_SCOPE_RE\s*=\s*\/\^\(\?:([^)]+)\)/.exec(bundleRaw);
    expect(
      mBundle,
      `${BUNDLE_FILE} : COMMIT_SCOPE_RE n'a pas pu être lu — la forme du ` +
        `bundle a changé (esbuild régénéré différemment ?). Le verrou doit ` +
        `hurler, pas se désarmer.`
    ).not.toBeNull();
    // ⚠️ Garde de NON-DÉGÉNÉRESCENCE (finding 4 de la revue). Un
    // `length > 0` ne gardait RIEN : `''.split('|')` rend `['']`, de longueur
    // 1 — la garde passait sur une extraction vide. Elle porte donc sur la
    // FORME de chaque jeton, seule propriété qu'une extraction dégénérée
    // (motif assoupli en `([^)]*)`, alternance devenue capturante) ne peut pas
    // satisfaire.
    const bundleTypes = mBundle[1].split('|').map((s) => s.trim());
    expect(
      bundleTypes.every((t) => /^[a-z]+$/.test(t)),
      `${BUNDLE_FILE} : l'extraction de COMMIT_SCOPE_RE rend ` +
        `${JSON.stringify(bundleTypes)}, qui n'est pas une liste de types ` +
        `conventionnels. Le motif d'extraction a dérivé, ou la forme du bundle ` +
        `a changé : le verrou doit hurler, pas comparer une liste vide.`
    ).toBe(true);

    const flat = etape1();

    // Garde d'unicité — pendant de M1.5 (backlog-bundle-coherence) : sans
    // elle, une seconde déclaration ajoutée plus bas dériverait sans
    // surveillance pendant que le test continue de lire la première.
    const count = (flat.match(/promeuvent/g) || []).length;
    expect(
      count,
      `${FILE} : l'Étape 1 porte ${count} déclaration(s) « … promeuvent … ». ` +
        `Une seule doit exister : ce test lit la PREMIÈRE, et comparerait ` +
        `alors une liste pendant qu'une autre dérive sans surveillance.`
    ).toBe(1);

    const mSkill = /Seuls\s+(.+?)\s+promeuvent/.exec(flat);
    expect(
      mSkill,
      `${FILE} : l'Étape 1 ne déclare aucune liste « Seuls \`…\` … promeuvent ` +
        `un ticket » — la règle de D3 n'est plus lisible ni verrouillable.`
    ).not.toBeNull();
    const skillTypes = (mSkill[1].match(/`([^`]+)`/g) || []).map((s) => s.replace(/`/g, ''));
    expect(
      [...skillTypes].sort(),
      `${FILE} déclare ${JSON.stringify(skillTypes)} comme types promouvants, ` +
        `mais ${BUNDLE_FILE} n'extrait un id de ticket que de ` +
        `${JSON.stringify(bundleTypes)} (COMMIT_SCOPE_RE). Aligne l'un sur ` +
        `l'autre : un commit typé hors de cette liste ne promeut rien, EN ` +
        `SILENCE (le hook sort toujours 0).`
    ).toEqual([...bundleTypes].sort());
  });

  // Cas 10 — non-régression : le régime « working tree propre » est INCHANGÉ.
  // C'est le cas nominal après /sdd-run-ticket, dont l'implémenteur a déjà
  // commité. ⚠️ Ce cas est VERT avant l'implémentation, et c'est voulu : il
  // garde un texte existant que le ticket ne doit pas emporter.
  // Mutation-témoin : supprimer la puce « working tree propre → lancement » (par
  // exemple en faisant committer /send inconditionnellement) → rouge. SKILL-233 :
  // l'étape 2 supprimée, le régime propre mène directement au lancement du script.
  it('cas 10 — le régime « working tree propre → lancement du script » est conservé', () => {
    const flat = etape1();
    expect(
      flat.includes('working tree est **propre**'),
      `${FILE} : l'Étape 1 ne distingue plus le cas du working tree propre.`
    ).toBe(true);
    expect(
      flat.includes('passer directement au lancement du script'),
      `${FILE} : l'Étape 1 ne passe plus directement au lancement du script sur un ` +
        `working tree propre — c'est le cas NOMINAL après /sdd-run-ticket.`
    ).toBe(true);
  });

  // Cas 11 — D1. Le régime « working tree propre » ne parle plus du message de
  // commit. Tranche extraite de la clause générale (« working tree propre
  // compris ») jusqu'à l'ancre littérale `- Sinon :` qui ouvre la puce
  // suivante — donc la clause générale ET la puce « propre », rien de plus.
  //
  // Mutation-témoin : réintroduire dans la puce « propre » la phrase « aucun
  // message n'est composé, donc l'argument entier tombe dans ce cas » →
  // rouge sur la QUATRIÈME assertion (`tranche.includes('message')`) —
  // pas la deuxième : la première assertion porte sur `etape1()` (le garde
  // « section introuvable », interne au helper partagé), la deuxième sur
  // `tranche` non nulle, la troisième sur sa longueur.
  it('cas 11 — le régime « working tree propre » ne parle plus du message de commit', () => {
    // Finding 7 (revue) : ancres cherchées sur `etape1()`, déjà APLATI par le
    // helper `section()` partagé — jamais sur du texte brut (`send.md` est
    // dur-wrappé, une ancre de quelques mots peut se faire couper par un
    // retour à la ligne sur un reflow qui ne change rien au sens).
    // Finding 8 (revue) : `etape1()` est le helper partagé déjà utilisé par
    // les cas 1 à 10, pas une découpe recopiée.
    const flat = etape1();
    const tranche = extractBetween(flat, 'working tree propre compris', '- Sinon :');
    expect(
      tranche,
      `${FILE} : la tranche de l'Étape 1 allant de « working tree propre ` +
        `compris » à « - Sinon : » est introuvable — l'une des deux ancres ` +
        `manque, ou elles sont dans le mauvais ordre.`
    ).not.toBeNull();
    expect(
      tranche.length,
      `${FILE} : la tranche extraite est vide — l'absence de « message » y ` +
        `serait vraie par accident de découpe, pas par la réécriture voulue.`
    ).toBeGreaterThan(0);
    expect(
      tranche.includes('message'),
      `${FILE} : la clause générale et la puce « propre » de l'Étape 1 ` +
        `parlent encore de « message » — D1 l'interdit : sur working tree ` +
        `propre, aucun message n'est jamais composé, donc rien à écarter.`
    ).toBe(false);
    expect(
      tranche.includes('Étape 6'),
      `${FILE} : la clause générale ne nomme plus l'Étape 6 comme celle qui ` +
        `honore la demande restée en attente.`
    ).toBe(true);
  });

  // Cas 12 — D3/D4/D5. L'Étape 6 existe, entre l'Étape 5 et Règles strictes,
  // exécute la demande restée en attente, et couvre le cas de l'arrêt (D4) et
  // celui de l'absence d'argument (D5).
  //
  // Finding 8 (revue) : `section()`, le helper local partagé (déjà utilisé par
  // `etape1()`/`etape2()`), remplace la découpe recopiée (`extractSection` +
  // null-check + `platir` en dur) — même garde, pas de second exemplaire.
  //
  // Finding 5 (revue) : `flat.includes('exécuter')` restait VRAI même si le
  // geste 2 (la prescription positive — « la décision centrale » D3)
  // disparaissait : la section contient aussi DEUX négations (« ne rien
  // exécuter », « sans l'exécuter ») qui, seules, suffisent à garder ce
  // `.includes()` vert. L'assertion cible donc la locution qui n'existe QUE
  // dans le geste positif.
  //
  // Mutation-témoin A : supprimer la section `## Étape 6` → rouge sur la
  // première assertion (interne à `section()`).
  // Mutation-témoin B : déplacer la section après `## Règles strictes` →
  // rouge sur la TROISIÈME assertion (`iReglesStrictes > iEtape6`) — pas la
  // seconde : `iEtape6 > iEtape5` reste vraie, l'Étape 6 restant après
  // l'Étape 5 même déplacée plus bas.
  // Mutation-témoin C : retirer la clause d'arrêt (D4) → rouge sur la
  // CINQUIÈME assertion (`reste en attente`) — pas la quatrième, qui porte la
  // locution du geste 2 (« comme si l'utilisateur venait de la formuler »),
  // intacte tant que D4 seule est retirée.
  it('cas 12 — l’Étape 6 existe, exécute, et couvre l’arrêt', () => {
    const flat = section(/^## Étape 6\b/, '## Étape 6');

    // SKILL-233 : l'Étape 5 (confirmation) est jouée par le script ; l'Étape 6
    // suit la section qui le lance.
    const iPipeline = raw.indexOf('## Pipeline `send.mjs`');
    const iEtape6 = raw.indexOf('## Étape 6');
    const iReglesStrictes = raw.indexOf('## Règles strictes');
    expect(iPipeline, `${FILE} : "## Pipeline \`send.mjs\`" introuvable.`).toBeGreaterThan(-1);
    expect(
      iEtape6,
      `${FILE} : "## Étape 6" doit apparaître APRÈS "## Pipeline \`send.mjs\`".`
    ).toBeGreaterThan(iPipeline);
    expect(
      iReglesStrictes,
      `${FILE} : "## Étape 6" doit apparaître AVANT "## Règles strictes".`
    ).toBeGreaterThan(iEtape6);

    expect(
      flat.includes("comme si l'utilisateur venait de la formuler"),
      `${FILE} : l'Étape 6 ne prescrit plus d'exécuter la demande restée en ` +
        `attente comme si l'utilisateur venait de la formuler (D3, geste 2) ` +
        `— chercher la seule sous-chaîne \`exécuter\` ne suffit pas : la ` +
        `section porte aussi deux négations (« ne rien exécuter », « sans ` +
        `l'exécuter ») qui resteraient vraies même si le geste positif disparaissait.`
    ).toBe(true);
    expect(
      flat.includes('reste en attente'),
      `${FILE} : l'Étape 6 ne porte plus la clause de D4 (arrêt avant ` +
        `l'Étape 6 → la demande reste en attente, nommée mais non exécutée).`
    ).toBe(true);
    expect(
      flat.includes('sans argument') || flat.includes('aucun argument'),
      `${FILE} : l'Étape 6 ne porte plus le no-op de D5 (aucun \`$ARGUMENTS\` ` +
        `→ aucune ligne affichée).`
    ).toBe(true);
  });
});
