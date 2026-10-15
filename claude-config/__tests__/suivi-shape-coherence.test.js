// SKILL-118 — garde de forme sur `commands/suivi.md`, le skill `/suivi`.
// Amendé par SKILL-143 (S7 étendu, S12 et S13 réécrits, S15 à S18 neufs) : le
// rendu de la page et le calcul de l'état ont quitté le skill pour
// `tools/suivi/render.mjs`, testé par `__tests__/suivi-render-coherence.test.js`.
// Amendé par SKILL-144 (S6 amendé, S7 étendu, S19 à S23 neufs) : l'absorption
// incrémentale des tickets nés (Étape 3ter). Limite assumée : ces gardes tiennent
// la présence et la cohérence des règles, pas la justesse d'un placement fait par
// un agent — c'est le jeu à blanc de la § Vérification de specs/skill-144.md qui
// l'exerce.
//
// Le livrable de SKILL-118 est un fichier de PROSE PRESCRIPTIVE : rien d'autre
// ne le lit à froid. `commands-shape-coherence.test.js` le balaie déjà (F1, F2,
// R1, F3, D2) parce qu'il vit sous `commands/` — mais ces gardes-là regardent la
// FORME (dollar-chiffre, `bash -n`, placeholders déclarés, tilde non portable),
// jamais les DÉCISIONS que ce skill est censé porter. Sans ce fichier, retirer
// D5 (« n'affiche pas le plan dans le fil ») ou D9 (« lis l'état dans le
// checkout main ») du skill serait un diff vert.
//
// ⚠️ Convention du dépôt (en tête de `commands-shape-coherence.test.js`, D3 de
// specs/skill-03.md) : chaque test ci-dessous documente en commentaire la
// MUTATION qui doit le faire échouer, et le rapport du ticket liste les
// mutations réellement appliquées, le rouge constaté et le retour au vert.
//
// Pièges évités (les mêmes que specs/skill-49.md § Tests) :
// - assertions scopées à une SECTION délimitée par son titre (`extractSection`,
//   helper PARTAGÉ — jamais une copie locale, ni une fenêtre d'octets), pour
//   qu'aucune ne soit satisfaite par de la prose vivant ailleurs dans le skill ;
// - texte aplati (`platir`) avant toute assertion de CONTENU : la prose de ce
//   dépôt est enroulée à la main, une locution de plus de trois mots dépend
//   sinon du point d'enroulement ;
// - jamais d'assertion VACUE : chaque test qui dépend d'une extraction (section,
//   bloc de code) fait d'abord rougir explicitement l'absence de son opérande,
//   plutôt que de passer trivialement sur une chaîne vide ou une liste vide.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import {
  declaredTokens,
  extractSection,
  platir,
  readNormalized,
} from './helpers/prompt-blocks.js';
import { estBandeauDe } from './helpers/bandeau-supersession.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const SKILL_FILE = 'commands/suivi.md';

const skillExiste = fs.existsSync(path.join(REPO_ROOT, SKILL_FILE));
const contenu = skillExiste ? readNormalized(REPO_ROOT, SKILL_FILE) : '';
const aplati = platir(contenu);

/** Extrait le corps de chaque bloc ```<langue> du fichier. */
function extractFencedBlocks(raw, langue) {
  const lines = raw.split('\n');
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() !== '```' + langue) continue;
    for (let j = i + 1; j < lines.length; j++) {
      if (lines[j].trim() === '```') {
        blocks.push(lines.slice(i + 1, j).join('\n'));
        break;
      }
    }
  }
  return blocks;
}

/** Corps de la section dont le titre matche `headingRe`, rouge explicite si absente. */
function section(headingRe) {
  const corps = extractSection(contenu, headingRe);
  expect(
    corps,
    `${SKILL_FILE} n'a aucune section dont le titre matche ${headingRe} — ` +
      `ce test n'a rien vérifié.`
  ).not.toBeNull();
  return platir(corps);
}

describe('SKILL-118 — le skill /suivi existe', () => {
  // ⚠️ Mutation : supprimer commands/suivi.md → rouge (et tous les tests
  // ci-dessous avec lui, qui liraient sinon une chaîne vide en silence).
  it(`${SKILL_FILE} existe et n'est pas vide`, () => {
    expect(skillExiste, `${SKILL_FILE} est absent du dépôt.`).toBe(true);
    expect(contenu.trim().length, `${SKILL_FILE} est vide.`).toBeGreaterThan(0);
  });
});

describe('S1 (SKILL-118) — les deux modes sont déclarés', () => {
  // D3 : `/suivi init` construit et fige le plan ; `/suivi` sans argument met à
  // jour l'état et le rendu SANS rejouer l'analyse de disjonction ; `--replan`
  // la refait sur demande explicite.
  //
  // ⚠️ Mutation témoin (spec § Tests, S1) : retirer la mention de `--replan`
  // du skill → rouge.
  it('le skill décrit une étape d’initialisation', () => {
    const corps = section(/^##\s*Étape 2\b/);
    expect(
      corps,
      "L'Étape 2 doit être le mode d'initialisation (`/suivi init`)."
    ).toMatch(/\/suivi init/);
  });

  it('le skill décrit une étape de mise à jour', () => {
    const corps = section(/^##\s*Étape 3\b/);
    expect(
      corps,
      "L'Étape 3 doit être le mode de mise à jour (`/suivi` sans argument)."
    ).toMatch(/met(?:tre)? à jour|mise à jour/i);
  });

  it('le skill cite `--replan` et dit que la mise à jour ne rejoue pas l’analyse', () => {
    expect(
      aplati,
      `${SKILL_FILE} ne cite plus \`--replan\` : le troisième mode de D3 a ` +
        `disparu, et rien ne dit plus comment refaire l'analyse de disjonction.`
    ).toContain('--replan');
    expect(
      aplati,
      "Le skill doit dire que la mise à jour NE rejoue PAS l'analyse de " +
        'disjonction des fichiers (D3).'
    ).toMatch(/ne rejoue (?:pas|jamais) l['’]analyse/i);
  });
});

describe('S2 (SKILL-118) — le plan n’est pas rendu dans le terminal (D5)', () => {
  // ⚠️ Mutation témoin (spec § Tests, S2) : remplacer la consigne par une
  // instruction d'afficher le plan dans le fil → rouge.
  it('le skill interdit d’afficher le plan dans le fil', () => {
    const corps = section(/^##\s*Étape 7\b/);
    expect(
      corps,
      "L'Étape 7 doit porter l'interdiction de D5 : afficher le plan dans le " +
        'fil recrée le défaut 2 du § Problème (le plan défile hors de vue).'
    ).toMatch(/n['’]affiche jamais le plan dans le fil/i);
  });

  it('le skill cite le chemin de la page comme seule sortie complète', () => {
    const corps = section(/^##\s*Étape 7\b/);
    // ⚠️ Le chemin est nommé par le SLUG, pas par le libellé — cf. S9 : un
    // `<sujet>.html` produirait `menu + bandes cast-rate.html`, que le lien
    // `file:///…` de cette même étape rendrait inutilisable.
    expect(
      corps,
      "L'Étape 7 doit citer le chemin de la page HTML — c'est la sortie que " +
        'le lien du terminal désigne (D5/D6).'
    ).toContain('.claude/suivi/<slug>.html');
  });
});

describe('S3 (SKILL-118) — le `.gitignore` auto-suffisant est prescrit (D8)', () => {
  // ⚠️ Mutation témoin (spec § Tests, S3) : remplacer ce chemin par le
  // `.gitignore` du dépôt hôte → rouge.
  const blocsBash = extractFencedBlocks(contenu, 'bash');

  it('le skill écrit une étoile seule dans `.claude/suivi/.gitignore`', () => {
    expect(
      blocsBash.length,
      `${SKILL_FILE} ne contient aucun bloc \`\`\`bash — ce test n'a rien vérifié.`
    ).toBeGreaterThan(0);
    const joint = blocsBash.join('\n');
    expect(
      joint,
      "Le skill doit écrire l'étoile seule dans `.claude/suivi/.gitignore` " +
        "(D8) — c'est ce qui rend le dossier entier invisible à git, ce " +
        "`.gitignore` compris, sans toucher au `.gitignore` du dépôt hôte."
    ).toMatch(/printf\s+'\*\\n'\s*>\s*"[^"]*\.claude\/suivi\/\.gitignore"/);
  });

  it('le skill s’interdit de modifier le `.gitignore` du dépôt hôte', () => {
    expect(
      aplati,
      'Le skill doit dire explicitement (D8) qu’il ne modifie pas le ' +
        '`.gitignore` du dépôt hôte.'
    ).toMatch(/ne modifie (?:jamais|pas) le `\.gitignore` du dépôt hôte/i);
  });
});

describe('S4 (SKILL-118) — l’état se lit dans le checkout `main` (D9)', () => {
  // ⚠️ Mutation témoin (spec § Tests, S4) : retirer l'interdiction de lire
  // l'état depuis le worktree courant → rouge.
  it('le skill résout le checkout `main` par `git worktree list`', () => {
    const corps = section(/^##\s*Étape 0\b/);
    expect(
      corps,
      "L'Étape 0 doit résoudre le checkout `main` par `git worktree list` (D9)."
    ).toContain('git worktree list');
  });

  it('le skill interdit de lire l’état depuis le worktree courant', () => {
    const corps = section(/^##\s*Étape 0\b/);
    expect(
      corps,
      "L'Étape 0 doit porter l'interdiction de D9 : un worktree est en retard " +
        "sur `main` par construction, y lire l'état propage l'état d'avant."
    ).toMatch(/ne lis jamais l['’]état depuis le worktree courant/i);
  });
});

describe('S5 (SKILL-118) — le gabarit du plan ne porte aucun statut (D1)', () => {
  // Ensemble déclaré EN DUR (D3 du dépôt : jamais dérivé du fichier contrôlé),
  // recopié du § Décision / « Gabarit du plan » de specs/skill-118.md.
  const CLES_ATTENDUES = [
    'alertes',
    'apres',
    'cree',
    'etapes',
    'fichiers',
    'gestesHumains',
    'horsVagues',
    'humain',
    'id',
    // SKILL-169 (Portée 4) : rattachement facultatif à une possibilité — un
    // id, pas un statut.
    'possibilite',
    'replan',
    'sujet',
    // SKILL-163 (D4) : une alerte peut être `{ texte, voies }`.
    'texte',
    'tickets',
    'titre',
    'vagues',
    'voies',
  ];
  const CLES_DE_STATUT = ['status', 'statut', 'etat', 'état', 'state', 'done', 'fait'];

  function collecterCles(valeur, acc) {
    if (Array.isArray(valeur)) {
      for (const item of valeur) collecterCles(item, acc);
    } else if (valeur && typeof valeur === 'object') {
      for (const [cle, sous] of Object.entries(valeur)) {
        acc.add(cle);
        collecterCles(sous, acc);
      }
    }
    return acc;
  }

  const blocsJson = extractFencedBlocks(contenu, 'json');

  it('le skill porte exactement un bloc ```json de gabarit de plan, parsable', () => {
    expect(
      blocsJson.length,
      `${SKILL_FILE} doit porter UN bloc \`\`\`json (le gabarit du plan) — ` +
        `${blocsJson.length} trouvé(s). Sans lui, S5 ne vérifie rien.`
    ).toBe(1);
    expect(() => JSON.parse(blocsJson[0])).not.toThrow();
  });

  it('les clés du gabarit sont exactement l’ensemble décidé', () => {
    expect(blocsJson.length, 'aucun bloc ```json à contrôler.').toBe(1);
    const cles = [...collecterCles(JSON.parse(blocsJson[0]), new Set())].sort();
    expect(
      cles,
      `Le gabarit du plan de ${SKILL_FILE} ne porte pas exactement les clés ` +
        `décidées au § Décision de specs/skill-118.md. Une clé en trop ` +
        `(typiquement un statut) fait mentir D1 ; une clé manquante rend le ` +
        `gabarit incomplet — les deux sens comptent.`
    ).toEqual([...CLES_ATTENDUES].sort());
  });

  it('aucune clé du gabarit n’est un statut de ticket', () => {
    // ⚠️ Mutation témoin (spec § Tests, S5) : ajouter une clé `status` à une
    // voie de l'exemple → rouge (ici ET dans l'assertion d'égalité ci-dessus).
    expect(blocsJson.length, 'aucun bloc ```json à contrôler.').toBe(1);
    const cles = collecterCles(JSON.parse(blocsJson[0]), new Set());
    const fautives = CLES_DE_STATUT.filter((c) => cles.has(c));
    expect(
      fautives,
      `Le plan ne porte AUCUN statut (D1) : le fini / en cours / à faire est ` +
        `recalculé depuis le checkout main à chaque appel. Un plan qui ` +
        `stockerait l'état mentirait dès le lendemain.`
    ).toEqual([]);
  });
});

describe('S6 (SKILL-118) — le skill ne mute pas le backlog (D10)', () => {
  // ⚠️ Mutation témoin (spec § Tests, S6) : ajouter un bloc ```bash appelant
  // le verbe `set` du CLI backlog → rouge.
  const VERBES_MUTATEURS = /\b(new|mature|set|hook)\b/;
  const blocsBash = extractFencedBlocks(contenu, 'bash');

  it('aucun bloc ```bash n’invoque un verbe mutateur du CLI backlog', () => {
    expect(
      blocsBash.length,
      `${SKILL_FILE} ne contient aucun bloc \`\`\`bash — ce test n'a rien vérifié.`
    ).toBeGreaterThan(0);
    const fautives = [];
    for (const bloc of blocsBash) {
      for (const ligne of bloc.split('\n')) {
        if (/backlog/i.test(ligne) && VERBES_MUTATEURS.test(ligne)) {
          fautives.push(ligne.trim());
        }
      }
    }
    expect(
      fautives,
      `${SKILL_FILE} invoque un verbe mutateur du CLI backlog : ` +
        `${JSON.stringify(fautives)}. D10 — le skill ne mature, ne crée et ne ` +
        `\`set\` rien : il SIGNALE la dérive, l'utilisateur tranche.`
    ).toEqual([]);
  });

  // Amendé par SKILL-144 (D6, supersession partielle de D10) : un ticket
  // nouvellement apparu est signalé, et inséré SEULEMENT après accord
  // (Étape 3ter). L'assertion d'absence ferme la mutation par ajout : garder
  // l'ancienne phrase à côté de la nouvelle ferait mentir le skill sur D6.
  // Réécrit par SKILL-163 (D1) : plus d'accord attendu — le ticket est placé
  // par un patch PROMU, et l'annulation reste offerte (`/suivi --annuler`).
  //
  // ⚠️ Mutation témoin (SKILL-163) : rétablir « inséré seulement après
  // accord » à la place de la nouvelle phrase → rouge (ici, et S32).
  it('le skill dit qu’un ticket nouveau est placé par un patch promu, annulable', () => {
    expect(
      aplati,
      'D1 de SKILL-163 : un ticket nouvellement apparu est signalé, et placé par ' +
        'un patch promu, annulable (Étape 3ter).'
    ).toMatch(/placé par un patch promu, annulable/i);
    expect(
      aplati,
      '« signalé, pas inséré » est superseded par D6 de SKILL-144 : sa présence ' +
        "contredit l'Étape 3ter."
    ).not.toMatch(/signalé, pas inséré/i);
  });

  it('le skill dit qu’un ticket du plan disparu est signalé, pas retiré', () => {
    expect(
      aplati,
      'D10 (maintenu par SKILL-144) : un ticket du plan disparu de `main` est ' +
        'SIGNALÉ, pas retiré.'
    ).toMatch(/signalé, pas retiré/i);
  });
});

describe('S7 (SKILL-118, étendu par SKILL-143 et SKILL-144) — les régimes sont tous traités', () => {
  // Les huit régimes de la table du § Décision de specs/skill-118.md, plus les
  // deux régimes neufs de la Portée 3 de specs/skill-143.md (brouillon en
  // attente ; page précédente absente ou SHA mort), plus les deux de la
  // Portée 1 de specs/skill-144.md (candidat sans § Portée rédigé ; candidat
  // qui recoupe deux voies d'une même vague ou des vagues non ordonnées),
  // déclarés EN DUR ici (jamais dérivés du skill contrôlé). SKILL-144 : le
  // régime « ticket nouveau rattachable au sujet » est matché AVEC son renvoi
  // à l'Étape 3ter.
  //
  // ⚠️ Mutation témoin (spec § Tests, S7) : retirer le régime « dépôt hôte sans
  // `backlog.json` » de la table du skill → rouge. SKILL-143 : retirer la ligne
  // « brouillon en attente » → rouge.
  const REGIMES = [
    ['candidat sans § Portée rédigé', /candidat dont la spec n['’]a pas de § Portée rédigé/i],
    [
      'candidat qui recoupe deux voies d’une même vague ou des vagues non ordonnées',
      /candidat qui recoupe deux voies d['’]une même vague ou des vagues non ordonnées/i,
    ],
    ['brouillon en attente', /brouillon en attente/i],
    ['page précédente absente ou SHA mort', /page précédente absente ou SHA mort/i],
    ['aucun plan existant', /sans plan existant/i],
    ['plusieurs plans', /plusieurs plans/i],
    ['dépôt sans backlog.json', /sans `backlog\.json`/i],
    ['ticket du plan absent de main', /ticket du plan absent de `main`/i],
    // La cellule « Comportement » de CETTE ligne doit renvoyer à l'Étape 3ter.
    ['ticket nouveau rattachable', /ticket nouveau rattachable au sujet\**\s*\|[^|]*Étape 3ter/i],
    ['conversation non rattachable', /conversation non rattachable à une voie/i],
    ['main déjà à jour', /`main` déjà à jour/i],
    ['session non surveillée / titre posé', /session non surveillée, ou titre posé par l['’]utilisateur/i],
    // SKILL-155 : deux régimes neufs (worktree isolé, empreinte périmée).
    ['session ouverte dans un worktree isolé', /session ouverte dans un worktree isolé/i],
    [
      'deposer ou promouvoir refusé pour empreinte périmée',
      /`deposer` ou `promouvoir` refusé pour empreinte périmée/i,
    ],
    // SKILL-163 : les deux refus d'`annuler`.
    ['annuler refusé : geste clos', /`annuler` refusé : le geste est clos/i],
    ['annuler refusé : brouillon présent', /`annuler` refusé : brouillon présent/i],
  ];

  for (const [label, motif] of REGIMES) {
    it(`le § Régimes traite « ${label} »`, () => {
      // Extraction DANS le `it` (jamais à la collecte) : un `expect` évalué à
      // la collecte ferait tomber le fichier entier au lieu d'un test.
      const corps = section(/^##\s*Régimes\b/);
      expect(
        corps,
        `Le § Régimes de ${SKILL_FILE} ne traite pas le régime « ${label} » ` +
          `(motif ${motif}). Le skill doit dire ce qu'il fait de CHACUN des ` +
          `régimes de specs/skill-118.md et de specs/skill-143.md.`
      ).toMatch(motif);
    });
  }
});

describe('S8 (SKILL-118) — le renommage porte sa réserve (D11)', () => {
  // ⚠️ Mutation témoin (spec § Tests, S8) : retirer la réserve d'approbation
  // → rouge.
  it('le skill cite `set_session_title` et la forme du titre', () => {
    const corps = section(/^##\s*Étape 6\b/);
    expect(corps, "L'Étape 6 doit citer l'outil de renommage.").toContain(
      'set_session_title'
    );
    expect(
      corps,
      "L'Étape 6 doit citer la forme du titre et le `session_id` `self` (D11)."
    ).toContain('◆ SUIVI — <sujet>');
    expect(corps).toMatch(/`self`/);
  });

  it('le skill porte la réserve : approbation demandée, refus possible', () => {
    const corps = section(/^##\s*Étape 6\b/);
    expect(
      corps,
      'D11 : si le titre a été posé par l’utilisateur, l’application demande ' +
        'son approbation — le renommage n’est pas silencieux.'
    ).toMatch(/approuver|approbation/i);
    expect(
      corps,
      'D11 : le renommage est refusé en session non surveillée — le skill ' +
        'continue sans échouer.'
    ).toMatch(/refus/i);
  });
});

// ---------------------------------------------------------------------------
// S9 à S14 — gardes ajoutées après revue du diff de SKILL-118. Chacune ferme
// une incohérence INTERNE au skill : deux prescriptions du même fichier qui se
// contredisent, ou une prescription qui n'a pas de source. Aucune ne relève de
// la forme (F1/F2/R1/F3/D2 la couvrent déjà) ni du § Tests de la spec (S1-S8) —
// d'où leur numérotation à la suite plutôt que dans les describes existants.
// ---------------------------------------------------------------------------

describe('S9 (SKILL-118) — `<sujet>` est le libellé, `<slug>` le nom de fichier', () => {
  // Finding 1 : `<sujet>` désignait trois valeurs — un slug en § Substitutions,
  // le libellé long dans les deux gabarits et dans la clé `sujet` du plan, sans
  // règle de passage. Deux libellés pour le même plan d'un côté, un nom de
  // fichier à espaces et à `+` de l'autre (que le lien `file:///…` de l'Étape 7
  // rend inutilisable).
  //
  // ⚠️ Mutation témoin : renommer `<slug>.html` en `<sujet>.html` à l'Étape 7
  // → rouge (ici ET dans S2).
  // Amendé par SKILL-155 : `<copie>` et `<empreinte>` (six jetons au total) —
  // le contenu du brouillon passe désormais par une copie de travail hors dépôt.
  // Amendé par SKILL-169 : `<verdict>`, `<phrase>` et `<ID>` (neuf jetons) —
  // l'appel `render.mjs verdict` de l'Étape 3quinquies les substitue.
  const JETONS_ATTENDUS = [
    '<chemin_main>',
    '<sha_precedent>',
    '<slug>',
    '<sujet>',
    '<copie>',
    '<empreinte>',
    '<verdict>',
    '<phrase>',
    '<ID>',
  ];

  it('la section Substitutions déclare exactement les neuf jetons', () => {
    const declares = [...declaredTokens(contenu)].sort();
    expect(
      declares,
      `${SKILL_FILE} doit déclarer les neuf jetons du skill, et eux seuls. ` +
        `Un jeton non déclaré est aussi un rouge de F3 ` +
        `(commands-shape-coherence.test.js) ; un jeton déclaré en trop ment ` +
        `sur ce que le skill substitue.`
    ).toEqual([...JETONS_ATTENDUS].sort());
  });

  it('aucun chemin d’artefact n’est nommé par le libellé', () => {
    expect(
      contenu.match(/<slug>\.json/g) || [],
      'Le plan doit être nommé par le slug — sans ça, rien ne dit comment ' +
        'passer du libellé au nom de fichier.'
    ).not.toEqual([]);
    expect(
      contenu.match(/<slug>\.html/g) || [],
      'La page doit être nommée par le slug (le lien `file:///…` de ' +
        "l'Étape 7 ne survit pas à un nom de fichier à espaces)."
    ).not.toEqual([]);
    expect(
      contenu.match(/<sujet>\.(?:json|html)/g) || [],
      `${SKILL_FILE} nomme un artefact par le libellé : celui-ci porte des ` +
        `espaces et des signes (« menu + bandes cast-rate »), c'est le slug ` +
        `qui nomme les fichiers.`
    ).toEqual([]);
  });

  it('la règle de dérivation du slug est écrite, et elle va du libellé au slug', () => {
    expect(
      aplati,
      'Sans règle de passage, deux appels sur le même sujet écrivent deux ' +
        'fichiers différents.'
    ).toMatch(/`<slug>` se dérive de `<sujet>`/);
    expect(aplati, 'La règle doit être explicite (minuscules, tirets).').toMatch(
      /minuscules/i
    );
  });

  it('le libellé reste le libellé là où un humain le lit', () => {
    // Le titre de session (D11) et le gabarit du rendu portent le LIBELLÉ —
    // c'est justement le sens du finding : ce n'est pas le slug qui s'affiche.
    const etape6 = section(/^##\s*Étape 6\b/);
    expect(etape6).toContain('◆ SUIVI — <sujet>');
    expect(
      aplati,
      'Le gabarit du rendu affiche le libellé, pas le slug.'
    ).toContain('◆ SUIVI — menu + bandes cast-rate');
  });
});

describe('S10 (SKILL-118) — la chaîne du mode `init` est complète', () => {
  // Finding 2 : le point 6 de l'Étape 2 enchaînait « Étape 5, puis Étapes 5 à
  // 7 » — sans Étape 0 (donc sans le SHA court que l'Étape 5 exige) et sans
  // Étape 4 (donc sans les règles de dérivation des marqueurs `○ ▶ ✔` et de la
  // barre `3 / 9 tickets`). La TOUTE PREMIÈRE page était donc improvisée.
  //
  // ⚠️ Mutation témoin : rendre au point 6 sa formulation d'origine
  // (« Écrire le plan (Étape 5), puis rendre (Étapes 5 à 7) ») → rouge sur
  // Étape 4, Étape 6 et Étape 7. ⚠️ Retirer la seule mention « Étape 4 » de la
  // chaîne NE SUFFIT PAS : le ⛔ du point 6 la renomme deux lignes plus bas.
  const ETAPES_DUES = ['Étape 0', 'Étape 1', 'Étape 4', 'Étape 5', 'Étape 6', 'Étape 7'];

  for (const etape of ETAPES_DUES) {
    it(`l’Étape 2 (init) enchaîne ${etape}`, () => {
      const corps = section(/^##\s*Étape 2\b/);
      expect(
        corps,
        `La chaîne du mode \`init\` doit être énumérée EXHAUSTIVEMENT, comme ` +
          `celle de l'Étape 3 : ${etape} y manque. Une étape qu'on ne nomme ` +
          `pas est une étape que l'agent saute.`
      ).toContain(etape);
    });
  }

  it('`--replan` passe par la même chaîne que l’`init`', () => {
    const corps = section(/^##\s*Étape 3bis\b/);
    expect(
      corps,
      "L'Étape 3bis rejoue l'Étape 2 : elle doit dire qu'elle enchaîne comme " +
        "l'`init`, sinon elle hérite du trou que S10 vient de fermer."
    ).toMatch(/Étape 0/);
  });
});

describe('S11 (SKILL-118) — le renommage n’est joué qu’à l’`init`', () => {
  // Finding 3 : l'Étape 3 (le geste RÉPÉTÉ) listait « Étape 6 (titre) » dans sa
  // chaîne, quand l'Étape 6 dit « une fois, à l'`init` ». Cinq « sync et mets à
  // jour le suivi » dans la journée = cinq demandes d'approbation (réserve D11)
  // sur un titre déjà tranché.
  //
  // ⚠️ Mutation témoin : remettre « Étape 6 (titre) » dans la chaîne de
  // l'Étape 3 → rouge. Re-vérifié par SKILL-144 : la chaîne gagne l'Étape 3ter
  // (gardée par S21) et ne contient toujours pas l'Étape 6.
  it('la chaîne de la mise à jour ne joue pas l’Étape 6', () => {
    const corps = section(/^##\s*Étape 3\b/);
    const debut = corps.indexOf('Enchaîne :');
    const fin = corps.indexOf('(sortie)');
    expect(
      debut,
      "L'Étape 3 doit énumérer sa chaîne par une phrase « Enchaîne : … » — " +
        "sans elle, ce test ne vérifie rien."
    ).toBeGreaterThan(-1);
    expect(fin, "La chaîne doit se terminer par l'Étape 7 (sortie).").toBeGreaterThan(
      debut
    );
    expect(
      corps.slice(debut, fin),
      'La chaîne de la mise à jour ne doit pas rejouer le renommage : ' +
        "l'Étape 6 le réserve à l'`init`."
    ).not.toContain('Étape 6');
  });

  it('l’Étape 6 dit explicitement de ne pas le rejouer à la mise à jour', () => {
    const corps = section(/^##\s*Étape 6\b/);
    expect(
      corps,
      "L'Étape 6 doit fermer la fréquence des deux côtés : « une fois, à " +
        "l'`init` » ne suffit pas si rien n'interdit de le rejouer."
    ).toMatch(/ne le rejoue pas à la mise à jour/i);
  });
});

describe('S12 (SKILL-118, réécrit par SKILL-143) — la ligne différentielle est bornée', () => {
  // Finding 4 de SKILL-118 : le gabarit impose « depuis le dernier point : … »
  // mais la seule commande fournie rendait TOUT l'historique des specs
  // ajoutées, et rien ne mémorisait le point précédent.
  //
  // SKILL-143 : le calcul a quitté le skill pour `tools/suivi/render.mjs`. Le
  // skill ne porte plus de commande `--diff-filter=A` : l'assertion « aucune
  // commande différentielle non bornée » est partie avec elle. Son REMPLAÇANT
  // est le cas « une spec ajoutée avant la borne n'est pas née » de A13
  // (`__tests__/suivi-render-coherence.test.js`), qui mord sur l'outil lui-même.
  //
  // ⚠️ Mutation témoin : retirer `data-sha` de l'Étape 4 → rouge.
  it('l’Étape 4 dit que la borne est lue dans la page existante, par l’outil', () => {
    const corps = section(/^##\s*Étape 4\b/);
    expect(
      corps,
      "L'Étape 4 doit nommer l'outil qui calcule l'état (`render.mjs`)."
    ).toContain('render.mjs');
    expect(
      corps,
      "L'Étape 4 doit dire d'où vient la borne : le SHA porté par la page du " +
        'point précédent (`data-sha`).'
    ).toContain('data-sha');
  });

  it('le premier rendu, sans page précédente, est traité', () => {
    const corps = section(/^##\s*Étape 4\b/);
    expect(
      corps,
      'Au premier rendu (ou page effacée) il n’y a pas de dernier point : le ' +
        'skill doit le dire au lieu de fabriquer un delta.'
    ).toMatch(/premier point/i);
  });
});

describe('S13 (SKILL-118, réécrit par SKILL-143) — le squelette a un domicile unique', () => {
  // SKILL-118 (finding 5) vérifiait ici que le compteur d'âge du squelette
  // ```html du skill n'effaçait pas l'en-tête. SKILL-143 a sorti le squelette
  // du skill pour son domicile unique, le gabarit fixe `tools/suivi/page.html`
  // (D3) : les trois assertions du compteur sont DÉPLACÉES dans A19
  // (`__tests__/suivi-render-coherence.test.js`), étendues à `tools/suivi/index.html`.
  // Ce qui reste à garder ici : que le squelette ne revienne pas dans le skill —
  // deux exemplaires du même gabarit divergent en silence.
  //
  // ⚠️ Mutation témoin : recoller le squelette ```html dans l'Étape 5 → rouge.
  it('le skill ne porte aucun bloc ```html', () => {
    const blocsHtml = extractFencedBlocks(contenu, 'html');
    expect(
      blocsHtml.length,
      `${SKILL_FILE} porte ${blocsHtml.length} bloc(s) \`\`\`html : le squelette ` +
        `de la page vit dans tools/suivi/page.html, et nulle part ailleurs.`
    ).toBe(0);
  });

  it('l’Étape 5 nomme le gabarit fixe', () => {
    const corps = section(/^##\s*Étape 5\b/);
    expect(
      corps,
      "L'Étape 5 doit dire où vit le squelette qu'elle ne porte plus."
    ).toContain('tools/suivi/page.html');
  });
});

describe('S14 (SKILL-118) — l’Étape 0 vérifie la branche du checkout principal', () => {
  // Finding 6 : « première ligne de `git worktree list` » = checkout PRINCIPAL,
  // pas checkout SUR `main`. Un principal laissé sur une branche de travail
  // faisait lire un `backlog.json` d'avant le dernier lot, et la page affichait
  // quand même « main <sha> » — l'état d'avant propagé en silence sous une
  // étiquette qui affirme le contraire, exactement ce que D9 interdit.
  //
  // ⚠️ Mutation témoin : retirer de l'Étape 0 la vérification de branche
  // (`rev-parse --abbrev-ref HEAD`) → rouge.
  it('l’Étape 0 constate la branche réellement sortie', () => {
    const corps = section(/^##\s*Étape 0\b/);
    expect(
      corps,
      "L'Étape 0 doit CONSTATER que le checkout principal est bien sur la " +
        'branche d’intégration, pas le présumer : `git worktree list` donne le ' +
        'checkout principal, jamais sa branche.'
    ).toContain('rev-parse --abbrev-ref HEAD');
  });

  it('l’Étape 0 s’arrête si le checkout principal n’est pas sur `main`', () => {
    const corps = section(/^##\s*Étape 0\b/);
    expect(
      corps,
      'Le skill ne doit ni lire un état sous une étiquette fausse, ni ' +
        'basculer la branche du dépôt hôte lui-même.'
    ).toMatch(/arrête-toi/i);
    expect(
      corps,
      "Et il ne doit pas se rabattre sur un worktree qui, lui, serait sur " +
        '`main` — D9 interdit de lire l’état depuis un worktree.'
    ).toMatch(/worktree/i);
  });
});

// ---------------------------------------------------------------------------
// S15 à S18 — SKILL-143 (specs/skill-143.md, § Tests, groupe B). L'outil
// `tools/suivi/render.mjs` rend la page ; le skill ne porte plus que l'appel,
// le contrat de l'outil et ce qui reste à l'agent (conversations, jugement,
// voies faites, échec du `pull`).
// ---------------------------------------------------------------------------

describe('S15 (SKILL-143) — l’Étape 4 délègue le calcul à l’outil', () => {
  // ⚠️ Mutation témoin : remettre le `node -e` de lecture des statuts
  // (`require(…backlog.json)`) dans un bloc ```bash de l'Étape 4 → rouge.
  function blocsBashEtape4() {
    const brut = extractSection(contenu, /^##\s*Étape 4\b/);
    expect(brut, "Aucune section « Étape 4 » — ce test n'a rien vérifié.").not.toBeNull();
    return extractFencedBlocks(brut, 'bash');
  }

  it('l’Étape 4 invoque `$HOME/.claude/tools/suivi/render.mjs`', () => {
    const blocs = blocsBashEtape4();
    expect(blocs.length, "L'Étape 4 n'a aucun bloc ```bash — ce test n'a rien vérifié.").toBeGreaterThan(0);
    expect(
      blocs.join('\n'),
      "L'Étape 4 doit appeler l'outil par son chemin portable (jamais un tilde : " +
        'garde D2 de commands-shape-coherence.test.js).'
    ).toContain('"$HOME/.claude/tools/suivi/render.mjs" page');
  });

  it('aucune ligne des blocs ```bash de l’Étape 4 ne lit `backlog.json`', () => {
    const blocs = blocsBashEtape4();
    expect(blocs.length, "L'Étape 4 n'a aucun bloc ```bash — ce test n'a rien vérifié.").toBeGreaterThan(0);
    const fautives = blocs
      .flatMap((b) => b.split('\n'))
      .filter((l) => /backlog\.json/.test(l));
    expect(
      fautives,
      `L'Étape 4 relit backlog.json à la main : ${JSON.stringify(fautives)}. ` +
        "C'est l'outil qui dérive les statuts (D2 de specs/skill-143.md) — un " +
        'calcul refait par l’agent est exactement ce que ce ticket a retiré.'
    ).toEqual([]);
  });
});

describe('S16 (SKILL-143) — l’Étape 1 traite le brouillon en attente', () => {
  // ⚠️ Mutation témoin : retirer `abandonner` de l'Étape 1 → rouge.
  it('les `.draft.json` ne comptent pas comme plans', () => {
    const corps = section(/^##\s*Étape 1\b/);
    expect(
      corps,
      "L'Étape 1 doit exclure les brouillons du décompte « un seul / plusieurs » : " +
        'sinon un brouillon fait passer un dépôt à plan unique en « plusieurs plans ».'
    ).toMatch(/\.draft\.json`? ne comptent pas comme plans/);
  });

  it('un brouillon présent est signalé, avec ses deux issues', () => {
    const corps = section(/^##\s*Étape 1\b/);
    expect(corps, 'Le brouillon présent doit être SIGNALÉ.').toMatch(/proposition en attente/i);
    expect(corps, 'Première issue : reprendre le brouillon.').toMatch(/reprendre/i);
    expect(corps, 'Seconde issue : `render.mjs abandonner`.').toContain('abandonner');
  });
});

describe('S17 (SKILL-143, réécrit par SKILL-163) — la proposition passe par le brouillon, et la page définitive la montre', () => {
  // SKILL-143 : la page du brouillon portait le rendu de contrôle, et « ok » la
  // promouvait. SKILL-163 (D1) : plus de « ok » — le brouillon est promu dès
  // son dépôt, et c'est la page DÉFINITIVE, avec son bandeau de modification,
  // qui montre le plan.
  // ⚠️ Mutation témoin : rétablir « rejoue le rendu de contrôle » dans le fil
  // (point 5 de l'Étape 2) → rouge.
  it('l’Étape 2 fait de la page le rendu de contrôle, pas le fil', () => {
    const corps = section(/^##\s*Étape 2\b/);
    expect(
      corps,
      "L'Étape 2 ne doit plus rejouer le rendu de contrôle dans le fil : c'est " +
        'la page qui le porte (D4 de specs/skill-143.md, D1 de specs/skill-163.md).'
    ).not.toMatch(/rejoue le rendu de contrôle/i);
    expect(corps).toContain('<slug>.draft.json');
    expect(corps, "L'Étape 2 nomme le bandeau que la page porte après la promotion.").toMatch(/bandeau/i);
  });

  it('l’Étape 2 pose le `.gitignore` avant d’écrire le brouillon', () => {
    const corps = section(/^##\s*Étape 2\b/);
    const gitignore = corps.indexOf('.gitignore');
    const brouillon = corps.indexOf('<slug>.draft.json');
    expect(gitignore, "L'Étape 2 doit nommer le `.gitignore`.").toBeGreaterThan(-1);
    expect(brouillon).toBeGreaterThan(-1);
    expect(
      gitignore,
      'Le `.gitignore` doit être posé AVANT toute écriture du brouillon : sinon ' +
        'le dépôt hôte voit un fichier non suivi le temps de la proposition.'
    ).toBeLessThan(brouillon);
  });

  // Réécrit par SKILL-163 : « « ok » = `promouvoir`, refus = `abandonner` »
  // devient « `deposer` puis `promouvoir` sans attendre ; pas d'accord =
  // `/suivi --annuler` ».
  // ⚠️ Mutation témoin : remettre « Accord (« ok ») → promouvoir » au point 6
  // de l'Étape 2 → rouge (ici, et S32).
  it('l’Étape 2 enchaîne `promouvoir` sans attendre, et nomme `/suivi --annuler`', () => {
    const corps = section(/^##\s*Étape 2\b/);
    expect(corps).toMatch(/render\.mjs" promouvoir --plan/);
    expect(corps, "L'Étape 2 promeut sans attendre d'accord (D1 de SKILL-163).").toMatch(/sans attendre/i);
    expect(corps, "Pas d'accord → `/suivi --annuler` (D1 de SKILL-163).").toContain('/suivi --annuler');
    expect(corps).not.toMatch(/«\s*ok\s*»/);
  });

  it('l’Étape 3bis passe `--replan-date` à `brouillon`', () => {
    const corps = section(/^##\s*Étape 3bis\b/);
    expect(corps).toMatch(/render\.mjs" brouillon --plan "[^"]*" --replan-date/);
  });
});

describe('S18 (SKILL-143) — la sortie dit ce qui a vraiment été écrit', () => {
  // L'outil écrit la page, le registre et l'index — tous hors git. « Rien n'a
  // été modifié. » est devenu faux ; la phrase juste est plus étroite.
  //
  // ⚠️ Mutation témoin : rétablir « Rien n'a été modifié. » → rouge.
  for (const [nom, re] of [
    ['Étape 7', /^##\s*Étape 7\b/],
    ['Gabarit du rendu', /^##\s*Gabarit du rendu\b/],
  ]) {
    it(`§ ${nom} porte « Aucun fichier suivi par git n'a été modifié. »`, () => {
      const corps = section(re);
      expect(corps).toContain("Aucun fichier suivi par git n'a été modifié.");
      expect(corps).not.toMatch(/Rien n['’]a été modifié/);
    });
  }
});

// ---------------------------------------------------------------------------
// S19 à S23 — SKILL-144 (specs/skill-144.md, § Tests). L'Étape 3ter absorbe
// les tickets nés depuis le dernier point par un PATCH du plan : brouillon
// copié sans `--replan-date`, éditions ciblées, `promouvoir` après accord.
// ---------------------------------------------------------------------------

/** Corps BRUT (non aplati) de l'Étape 3ter, rouge explicite si absente. */
function etape3terBrute() {
  const brut = extractSection(contenu, /^##\s*Étape 3ter\b/);
  expect(brut, "Aucune section « Étape 3ter » — ce test n'a rien vérifié.").not.toBeNull();
  return brut;
}

describe('S19 (SKILL-144) — l’Étape 3ter est locale et passe par le brouillon', () => {
  // ⚠️ Mutation témoin (spec § Tests, S19) : remplacer `brouillon` par
  // « écris le plan » dans l'appel de l'Étape 3ter → rouge.
  it('l’Étape 3ter n’ouvre que les specs des tickets candidats', () => {
    const corps = section(/^##\s*Étape 3ter\b/);
    // Motif littéral, figé par specs/skill-144.md (§ Portée 1).
    expect(
      corps,
      "D2 de SKILL-144 : l'analyse est locale. Rouvrir les specs des voies " +
        "existantes, c'est rejouer l'analyse de disjonction que l'Étape 3 s'interdit."
    ).toContain("n'ouvre que les specs des tickets candidats");
  });

  it('la base de comparaison est les `fichiers` déjà écrits dans le plan', () => {
    const corps = section(/^##\s*Étape 3ter\b/);
    expect(
      corps,
      'D2 de SKILL-144 : les `fichiers` des voies, fournis par `--rapport`, sont ' +
        "la trace de l'analyse faite à l'`init` ou au `--replan`."
    ).toMatch(/`fichiers`[^.]*(?:plan|--rapport)/);
    expect(corps).toContain('--rapport');
  });

  it('le patch passe par `render.mjs brouillon`, sans `--replan-date`', () => {
    const blocs = extractFencedBlocks(etape3terBrute(), 'bash');
    expect(blocs.length, "L'Étape 3ter n'a aucun bloc ```bash — ce test n'a rien vérifié.").toBeGreaterThan(0);
    const lignes = blocs.flatMap((b) => b.split('\n'));
    const brouillon = lignes.filter((l) => /render\.mjs" brouillon --plan "[^"]*<slug>\.json"/.test(l));
    expect(
      brouillon.length,
      "L'Étape 3ter doit copier le plan par `render.mjs brouillon` (D4 de " +
        'SKILL-144) — jamais le réécrire.'
    ).toBeGreaterThan(0);
    for (const l of brouillon) {
      expect(
        l,
        "Une absorption n'est pas un redécoupage : `replan` garde sa date, donc " +
          'pas de `--replan-date` (D4 de SKILL-144).'
      ).not.toContain('--replan-date');
    }
  });

  // Réécrit par SKILL-163 (D1) : plus de « ok » ni de refus au brouillon — le
  // patch est promu dès son dépôt ; « pas d'accord » → `/suivi --annuler`.
  // ⚠️ Mutation témoin : remettre « Accord explicite (« ok ») → promouvoir »
  // dans l'Étape 3ter → rouge (ici, et S32).
  it('le patch est promu sans attendre ; l’annulation est `/suivi --annuler`', () => {
    const joint = extractFencedBlocks(etape3terBrute(), 'bash').join('\n');
    expect(joint).toMatch(/render\.mjs" promouvoir --plan "[^"]*<slug>\.draft\.json"/);
    const corps = section(/^##\s*Étape 3ter\b/);
    expect(corps).toMatch(/sans attendre/i);
    expect(corps).toContain('/suivi --annuler');
    expect(corps).not.toMatch(/«\s*ok\s*»/);
  });
});

describe('S20 (SKILL-144) — la table de placement porte les cinq cas de D3', () => {
  // Motifs déclarés EN DUR (jamais dérivés du skill contrôlé), un par cas de la
  // table de D3 de specs/skill-144.md. Chaque motif est cherché dans la RANGÉE
  // du cas (`| n |`), pas dans toute la section : un cas retiré de la table ne
  // doit pas être sauvé par une phrase qui le cite ailleurs.
  //
  // ⚠️ Mutation témoin (spec § Tests, S20) : retirer la rangée du cas 5 → rouge.
  const CAS = [
    [1, [/§ Portée non rédigé/, /horsVagues/, /à maturer avant placement/]],
    [2, [/une seule voie non ✔/, /en queue/]],
    [3, [/aucune voie non ✔/, /première vague non entièrement ✔/]],
    [4, [/plusieurs vagues/, /ordonnées/, /plus tardive/]],
    [5, [/deux voies d['’]une même vague/, /non ordonnées/, /pas de patch/, /--replan/]],
  ];

  function rangee(n) {
    const lignes = etape3terBrute()
      .split('\n')
      .filter((l) => new RegExp(`^\\|\\s*${n}\\s*\\|`).test(l));
    expect(
      lignes.length,
      `La table de placement de l'Étape 3ter n'a pas de rangée « | ${n} | ».`
    ).toBe(1);
    return lignes[0].replace(/\*/g, '');
  }

  for (const [n, motifs] of CAS) {
    it(`le cas ${n} est dans la table, avec son placement`, () => {
      const r = rangee(n);
      for (const m of motifs) {
        expect(r, `La rangée du cas ${n} ne porte pas ${m}.`).toMatch(m);
      }
    });
  }

  it('la règle de nommage des voies et vagues créées est présente', () => {
    const corps = section(/^##\s*Étape 3ter\b/).replace(/\*/g, '');
    expect(
      corps,
      'Nouvelle voie : id de la vague + tiret + la première lettre libre de ' +
        '`a` à `z` sur tout le plan (D3 de SKILL-144).'
    ).toMatch(/première lettre de `a` à `z`/);
    expect(
      corps,
      'Nouvelle vague : `V` + (plus grand numéro des ids de vague et de voie + 1).'
    ).toMatch(/plus grand numéro/);
  });
});

describe('S21 (SKILL-144) — la mise à jour enchaîne l’Étape 3ter', () => {
  // ⚠️ Mutation témoin (spec § Tests, S21) : retirer l'Étape 3ter de la chaîne
  // de l'Étape 3 → rouge.
  it('la chaîne de l’Étape 3 nomme l’Étape 3ter avant `(sortie)`', () => {
    const corps = section(/^##\s*Étape 3\b/);
    const debut = corps.indexOf('Enchaîne :');
    const fin = corps.indexOf('(sortie)');
    expect(debut, "L'Étape 3 doit énumérer sa chaîne par « Enchaîne : … ».").toBeGreaterThan(-1);
    expect(fin).toBeGreaterThan(debut);
    expect(
      corps.slice(debut, fin),
      "La chaîne de la mise à jour doit passer par l'Étape 3ter (D1 de SKILL-144)."
    ).toContain('Étape 3ter');
  });

  it('l’appel de rendu de l’Étape 3 passe `--rapport`', () => {
    const brut = extractSection(contenu, /^##\s*Étape 3\b/);
    expect(brut, "Aucune section « Étape 3 » — ce test n'a rien vérifié.").not.toBeNull();
    const lignes = extractFencedBlocks(brut, 'bash')
      .flatMap((b) => b.split('\n'))
      .filter((l) => /render\.mjs" page --plan/.test(l));
    expect(lignes.length, "L'Étape 3 doit porter son appel de rendu.").toBeGreaterThan(0);
    for (const l of lignes) {
      expect(
        l,
        "Les candidats de l'Étape 3ter viennent du `--rapport` (D1 de SKILL-144)."
      ).toContain('--rapport');
    }
  });
});

describe('S22 (SKILL-144) — `--replan` n’est plus la voie pour ranger les tickets nés', () => {
  // ⚠️ Mutation témoin (spec § Tests, S22) : retirer la phrase de l'Étape 3bis
  // → rouge.
  it('l’Étape 3bis cite le cas 5 comme déclencheur, et plus le rangement', () => {
    const corps = section(/^##\s*Étape 3bis\b/);
    expect(
      corps,
      "D5 de SKILL-144 : une disjonction cassée (cas 5 de l'Étape 3ter) est un " +
        'déclencheur de `--replan`.'
    ).toMatch(/cas 5/);
    expect(
      corps,
      "D5 de SKILL-144 : ranger des tickets nés n'est plus un déclencheur."
    ).toMatch(/ranger des tickets nés n['’]en est plus un/i);
  });

  it('l’Étape 7 admet les lignes du patch', () => {
    const corps = section(/^##\s*Étape 7\b/);
    expect(
      corps,
      "Portée 1 de SKILL-144 : les lignes du patch (une par candidat) s'ajoutent " +
        "aux lignes autorisées de l'Étape 7."
    ).toContain('Étape 3ter');
    expect(corps).toMatch(/une par candidat/i);
  });
});

describe('S23 (SKILL-144) — le bandeau de supersession partielle de D10', () => {
  // ⚠️ Mutation témoin (spec § Tests, S23) : retirer le bandeau de
  // specs/skill-118.md → rouge.
  it('specs/skill-118.md porte, sous `## Décision`, un bandeau citant SKILL-144 et D10', () => {
    const f = 'specs/skill-118.md';
    expect(fs.existsSync(path.join(REPO_ROOT, f)), `${f} est absent.`).toBe(true);
    const lignes = readNormalized(REPO_ROOT, f).split('\n');
    const i = lignes.findIndex((l) => /^##\s*Décision\s*$/.test(l));
    expect(i, `${f} n'a pas de section « ## Décision ».`).toBeGreaterThan(-1);
    // « Dans les lignes qui suivent » : avant la première décision (`**D1`).
    const fin = lignes.findIndex((l, j) => j > i && /^\*\*D1\b/.test(l));
    expect(fin, `${f} : aucune « **D1 » après « ## Décision ».`).toBeGreaterThan(i);
    const tete = lignes.slice(i + 1, fin).join(' ');
    expect(
      tete,
      'D6 de SKILL-144 : un bandeau en tête de `## Décision` nomme SKILL-144 et ' +
        'D10 — la section elle-même ne se réécrit pas.'
    ).toMatch(/SKILL-144/);
    expect(tete).toMatch(/\bD10\b/);
  });
});

describe('S24 (SKILL-144, findings de revue) — lignes du cas 5, séparateurs, exemples', () => {
  // Finding 1 : quand tous les candidats relèvent du cas 5, il n'y a pas de
  // brouillon — mais la ligne « pas de patch, --replan proposé » est due (D3
  // cas 5, D4). Les lignes par candidat ne doivent donc être conditionnées ni
  // au brouillon (Étape 3ter) ni au patch (Étape 7).
  // ⚠️ Mutation témoin : retirer « même sans brouillon » de l'Étape 3ter, ou
  // « même sans patch » de l'Étape 7 → rouge.
  it('les lignes par candidat sont dues même sans brouillon (cas 5 seul)', () => {
    const e3ter = section(/^##\s*Étape 3ter\b/);
    expect(
      e3ter,
      "Finding 1 : la ligne d'un candidat du cas 5 est due même quand aucun " +
        'brouillon n’est ouvert.'
    ).toMatch(/même sans brouillon/i);
    const e7 = section(/^##\s*Étape 7\b/);
    expect(
      e7,
      "Finding 1 : l'Étape 7 admet les lignes par candidat même sans patch proposé."
    ).toMatch(/même sans patch/i);
  });

  // Finding 2 : un `---` collé à une ligne de texte est un soulignement de titre
  // setext (CommonMark), pas un séparateur.
  // ⚠️ Mutation témoin : retirer la ligne vide avant un `---` → rouge.
  it('aucun `---` ne suit directement une ligne non vide hors bloc de code', () => {
    const lignes = contenu.split('\n');
    expect(lignes.length, `${SKILL_FILE} est vide — ce test n'a rien vérifié.`).toBeGreaterThan(1);
    let dansBloc = false;
    const fautifs = [];
    lignes.forEach((l, i) => {
      if (/^\s*```/.test(l)) dansBloc = !dansBloc;
      if (dansBloc || i === 0) return;
      if (l.trim() === '---' && lignes[i - 1].trim() !== '') fautifs.push(i + 1);
    });
    expect(fautifs, `Séparateurs collés (titre setext) aux lignes ${fautifs}.`).toEqual([]);
  });

  // Finding 3 : l'id d'exemple de l'alerte du cas 1 doit être celui que la
  // sortie d'exemple range en `horsVagues`, pas un id d'un autre cas.
  // ⚠️ Mutation témoin : remettre « NAV-20 » dans l'alerte du cas 1 → rouge.
  it('l’alerte d’exemple du cas 1 porte l’id que la sortie range en horsVagues', () => {
    const brut = etape3terBrute();
    const r1 = brut.split('\n').find((l) => /^\|\s*1\s*\|/.test(l));
    expect(r1, "Pas de rangée « | 1 | » dans l'Étape 3ter.").toBeDefined();
    const id = (r1.match(/«\s*([A-Z]+-\d+)\s*:/) || [])[1];
    expect(id, "L'alerte d'exemple du cas 1 ne porte pas d'id.").toBeDefined();
    const sortie = brut.split('\n').filter((l) => l.startsWith(`${id} →`));
    expect(sortie.length, `La sortie d'exemple n'a pas de ligne pour ${id}.`).toBe(1);
    expect(sortie[0]).toMatch(/horsVagues/);
  });
});

// ---------------------------------------------------------------------------
// S25 à S29 — SKILL-155 (specs/skill-155.md, § Tests). Le contenu du brouillon
// passe par une copie de travail hors dépôt (`<copie>`) : l'app desktop refuse
// `Write`/`Edit` dans le `.claude/` partagé depuis une session ouverte dans un
// worktree isolé, pas l'outil shell.
// ---------------------------------------------------------------------------

/** Aplatit `raw` après en avoir retiré les blocs de code (backticks triples). */
function platirSansCode(raw) {
  return platir(raw.replace(/```[\s\S]*?```/g, ' '));
}

/** Découpage grossier en « phrases » (bornées par un point suivi d'espace). */
function phrasesDe(raw) {
  return platirSansCode(raw)
    .split(/(?<=\.)\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

describe('S25 (SKILL-155) — écriture de l’agent hors de `<chemin_main>` (oracle)', () => {
  // ⚠️ Mutation témoin : rétablir « écris-le … dans
  // `<chemin_main>/.claude/suivi/<slug>.draft.json` avec l'outil d'écriture »
  // en § Étape 2 (point 4) → rouge.
  const PHRASE_RE = /outil d['’]écriture|éditions? ciblées?/i;
  const SECTIONS = [
    ['Étape 1', /^##\s*Étape 1\b/],
    ['Étape 2', /^##\s*Étape 2\b/],
    ['Étape 3bis', /^##\s*Étape 3bis\b/],
    ['Étape 3ter', /^##\s*Étape 3ter\b/],
    ['Étape 5', /^##\s*Étape 5\b/],
  ];

  for (const [nom, re] of SECTIONS) {
    it(`§ ${nom} : aucune phrase « outil d'écriture »/« édition(s) ciblée(s) » ne cite \`<chemin_main>\`, et la section nomme \`<copie>\` si elle en porte une`, () => {
      const brut = extractSection(contenu, re);
      expect(brut, `Aucune section « ${nom} » — ce test n'a rien vérifié.`).not.toBeNull();
      const phrases = phrasesDe(brut);
      const fautives = phrases.filter((p) => PHRASE_RE.test(p) && p.includes('<chemin_main>'));
      expect(
        fautives,
        `§ ${nom} : une phrase cite « outil d'écriture »/« édition ciblée » ET ` +
          `\`<chemin_main>\` — le contenu du brouillon doit passer par \`<copie>\`, ` +
          `hors du dépôt : ${JSON.stringify(fautives)}.`
      ).toEqual([]);
      if (phrases.some((p) => PHRASE_RE.test(p))) {
        expect(
          brut,
          `§ ${nom} porte « outil d'écriture »/« édition ciblée » mais ne nomme pas \`<copie>\`.`
        ).toContain('<copie>');
      }
    });
  }
});

describe('S26 (SKILL-155) — commandes des parcours : extraire, deposer, promouvoir --empreinte', () => {
  // ⚠️ Mutation témoin : retirer `--empreinte "<empreinte>"` du second `deposer`
  // ou du `promouvoir` de l'Étape 2 → rouge.
  function bashLignes(re, nom) {
    const brut = extractSection(contenu, re);
    expect(brut, `Aucune section « ${nom} » — ce test n'a rien vérifié.`).not.toBeNull();
    return extractFencedBlocks(brut, 'bash').flatMap((b) => b.split('\n'));
  }

  it('§ Étape 2 porte un `deposer` sans `--empreinte`, un avec, et un `promouvoir --empreinte`', () => {
    const lignes = bashLignes(/^##\s*Étape 2\b/, 'Étape 2');
    const deposer = lignes.filter((l) => /render\.mjs" deposer --depuis "[^"]*<copie>" --plan "[^"]*<slug>\.draft\.json"/.test(l));
    expect(deposer.length, "L'Étape 2 doit porter deux appels à `deposer`.").toBeGreaterThanOrEqual(2);
    expect(deposer.some((l) => !l.includes('--empreinte')), 'La première création est sans `--empreinte`.').toBe(true);
    expect(deposer.some((l) => l.includes('--empreinte "<empreinte>"')), "L'amendement dépose avec `--empreinte`.").toBe(true);
    expect(
      lignes.some((l) => /render\.mjs" promouvoir --plan "[^"]*<slug>\.draft\.json" --main "[^"]*" --empreinte "<empreinte>"/.test(l)),
      "L'Étape 2 doit `promouvoir` avec `--empreinte`."
    ).toBe(true);
  });

  for (const [nom, re] of [
    ['Étape 3bis', /^##\s*Étape 3bis\b/],
    ['Étape 3ter', /^##\s*Étape 3ter\b/],
  ]) {
    it(`§ ${nom} porte, APRÈS son \`brouillon\`, un \`extraire\` vers <copie>, puis un \`deposer --empreinte\``, () => {
      const lignes = bashLignes(re, nom);
      const iBrouillon = lignes.findIndex((l) => /render\.mjs" brouillon --plan/.test(l));
      expect(iBrouillon, `§ ${nom} n'invoque pas \`brouillon\`.`).toBeGreaterThan(-1);
      const iExtraire = lignes.findIndex(
        (l) => /render\.mjs" extraire --plan "[^"]*<slug>\.draft\.json" --vers "<copie>"/.test(l)
      );
      expect(
        iExtraire,
        `§ ${nom} ne tire pas la copie de travail par \`extraire\`.`
      ).toBeGreaterThan(-1);
      expect(
        iExtraire,
        `§ ${nom} : \`extraire\` doit venir APRÈS \`brouillon\`, pas avant.`
      ).toBeGreaterThan(iBrouillon);
      const iDeposer = lignes.findIndex(
        (l) => /render\.mjs" deposer --depuis "<copie>" --plan "[^"]*<slug>\.draft\.json" --empreinte "<empreinte>"/.test(l)
      );
      expect(
        iDeposer,
        `§ ${nom} ne dépose pas l'amendement avec \`--empreinte\`.`
      ).toBeGreaterThan(-1);
      expect(
        iDeposer,
        `§ ${nom} : \`deposer --empreinte\` doit venir APRÈS \`extraire\`.`
      ).toBeGreaterThan(iExtraire);
    });
  }

  it('§ Étape 1 porte un `extraire`', () => {
    const lignes = bashLignes(/^##\s*Étape 1\b/, 'Étape 1');
    expect(lignes.some((l) => /render\.mjs" extraire --plan/.test(l))).toBe(true);
  });
});

describe('S27 (SKILL-155) — relecture (`Read`) après chaque `extraire`', () => {
  // ⚠️ Mutation témoin : retirer la phrase de relecture après `extraire` en
  // § Étape 3ter → rouge. Mutation témoin (ordre) : déplacer la phrase
  // « Relis `<copie>` (`Read`) juste après » AVANT le bloc `brouillon`/
  // `extraire` en § Étape 3ter → rouge (le `Read` n'a alors plus lieu après
  // l'appel qui réécrit `<copie>`).
  for (const [nom, re] of [
    ['Étape 1', /^##\s*Étape 1\b/],
    ['Étape 3bis', /^##\s*Étape 3bis\b/],
    ['Étape 3ter', /^##\s*Étape 3ter\b/],
  ]) {
    it(`§ ${nom} prescrit un \`Read\` de <copie> APRÈS \`extraire\``, () => {
      const brut = extractSection(contenu, re);
      expect(brut, `Aucune section « ${nom} » — ce test n'a rien vérifié.`).not.toBeNull();
      const iExtraire = brut.search(/render\.mjs" extraire --plan/);
      expect(iExtraire, `§ ${nom} n'invoque pas \`extraire\`.`).toBeGreaterThan(-1);
      const iRead = brut.indexOf('Relis `<copie>` (`Read`) juste après');
      expect(
        iRead,
        `§ ${nom} ne prescrit pas de relecture de \`<copie>\` par \`Read\`.`
      ).toBeGreaterThan(-1);
      expect(
        iRead,
        `§ ${nom} : la relecture (\`Read\`) de \`<copie>\` doit suivre \`extraire\`, pas le précéder.`
      ).toBeGreaterThan(iExtraire);
    });
  }
});

describe('S28 (SKILL-155) — le motif « pas de heredoc » survit, rattaché à `<copie>`', () => {
  // ⚠️ Mutation témoin : retirer la mention de heredoc de § Étape 5 → rouge.
  it('§ Étape 5 porte `heredoc` dans une phrase qui nomme `<copie>`', () => {
    const brut = extractSection(contenu, /^##\s*Étape 5\b/);
    expect(brut, "Aucune section « Étape 5 » — ce test n'a rien vérifié.").not.toBeNull();
    const phrases = phrasesDe(brut);
    const phraseHeredoc = phrases.find((p) => /heredoc/i.test(p));
    expect(phraseHeredoc, '§ Étape 5 ne mentionne plus `heredoc`.').toBeTruthy();
    expect(phraseHeredoc).toContain('<copie>');
    expect(phraseHeredoc).not.toContain('<chemin_main>');
  });
});

describe('S29 (SKILL-155) — bandeaux de supersession : D4 de skill-143 et skill-144', () => {
  // Modèle de S23. Helper partagé `__tests__/helpers/bandeau-supersession.js`.
  // ⚠️ Mutation témoin : retirer le bandeau de tête du D4 de specs/skill-143.md
  // (ou de specs/skill-144.md) → rouge.
  // ⚠️ Mutation témoin (position) : déplacer le bandeau à la FIN du D4 de
  // specs/skill-144.md, après la clause « l'agent y applique des éditions
  // ciblées » → rouge (« en tête » n'est plus vrai, contrairement à la
  // convention de `commands/mature.md` § Étape 5).
  for (const f of ['specs/skill-143.md', 'specs/skill-144.md']) {
    it(`${f} porte, EN TÊTE de son D4 (avant la première ligne de corps), un bandeau nommant SKILL-155`, () => {
      expect(fs.existsSync(path.join(REPO_ROOT, f)), `${f} est absent.`).toBe(true);
      const lignes = readNormalized(REPO_ROOT, f).split('\n');
      const i = lignes.findIndex((l) => /^\*\*D4\b/.test(l));
      expect(i, `${f} n'a pas de « **D4 ».`).toBeGreaterThan(-1);
      // « En tête » : le titre (qui peut s'enrouler sur plusieurs lignes
      // jusqu'à la première ligne vide), puis un blockquote contigu s'il y en
      // a un — jamais le corps de la décision (les puces `-`). Un bandeau posé
      // APRÈS le corps (mutation témoin) tombe hors de ce bloc.
      let j = i + 1;
      while (j < lignes.length && lignes[j].trim() !== '') j++; // fin du titre (jusqu'à la 1ère ligne vide)
      while (j < lignes.length && lignes[j].trim() === '') j++; // saute la/les ligne(s) vide(s)
      while (j < lignes.length && /^\s*>/.test(lignes[j])) j++; // saute le blockquote contigu, s'il existe
      const finTete = j;
      expect(finTete, `${f} : D4 n'a aucune ligne de corps après son titre.`).toBeGreaterThan(i);
      const bloc = lignes.slice(i, finTete);
      expect(
        bloc.some((l) => estBandeauDe(l, 'SKILL-155')),
        `${f} : D4 ne porte pas de bandeau nommant SKILL-155 EN TÊTE (avant le corps de la décision).`
      ).toBe(true);
    });
  }
});

// ---------------------------------------------------------------------------
// S30 à S35 — SKILL-163 (specs/skill-163.md, § Tests, « Skill ») : le plan
// s'écrit sans « ok », sa version précédente est gardée (`.prev.json`), et
// l'annulation (`/suivi --annuler`) reste offerte jusqu'à la clôture du geste.
// ---------------------------------------------------------------------------

describe('S30 (SKILL-163) — les trois gestes d’écriture promeuvent sans attendre, et nomment l’annulation', () => {
  // ⚠️ Mutation témoin : retirer `/suivi --annuler` de l'Étape 3bis → rouge.
  for (const [nom, re] of [
    ['Étape 2', /^##\s*Étape 2\b/],
    ['Étape 3bis', /^##\s*Étape 3bis\b/],
    ['Étape 3ter', /^##\s*Étape 3ter\b/],
  ]) {
    it(`§ ${nom} enchaîne \`promouvoir\` sans attendre et nomme \`/suivi --annuler\``, () => {
      const corps = section(re);
      expect(corps, `§ ${nom} ne nomme pas \`promouvoir\`.`).toContain('promouvoir');
      expect(corps, `§ ${nom} : le dépôt est promu sans attendre (D1 de SKILL-163).`).toMatch(/sans attendre/i);
      expect(corps, `§ ${nom} doit nommer l'annulation.`).toContain('/suivi --annuler');
    });
  }
});

describe('S31 (SKILL-163) — l’Étape 3quater (`--annuler`) existe et appelle l’outil', () => {
  // ⚠️ Mutation témoin : retirer le bloc `render.mjs" annuler` de l'Étape
  // 3quater → rouge.
  it('§ Étape 3quater porte `render.mjs" annuler --plan`', () => {
    const brut = extractSection(contenu, /^##\s*Étape 3quater\b/);
    expect(brut, "Aucune section « Étape 3quater » — ce test n'a rien vérifié.").not.toBeNull();
    const joint = extractFencedBlocks(brut, 'bash').join('\n');
    expect(joint).toMatch(/"\$HOME\/\.claude\/tools\/suivi\/render\.mjs" annuler --plan "[^"]*<slug>\.json" --main "<chemin_main>"/);
    const corps = platir(brut);
    expect(corps, "L'Étape 3quater enchaîne l'Étape 0 et l'Étape 1.").toMatch(/Étape 0/);
    expect(corps).toMatch(/Étape 1/);
    expect(corps, "L'Étape 3quater se termine par l'Étape 7.").toMatch(/Étape 7/);
  });

  it('la table des modes déclare `--annuler`', () => {
    expect(aplati).toMatch(/\|\s*`\/suivi --annuler`\s*\|/);
    expect(aplati, '« Quatre modes » est devenu cinq (SKILL-165).').toMatch(/Cinq modes/);
  });
});

// ---------------------------------------------------------------------------
// S39 — SKILL-165 (specs/skill-165.md, § Tests, « Skill ») : `/suivi --fermer`.
// ---------------------------------------------------------------------------

describe('S39 (SKILL-165) — `/suivi --fermer` : mode, section, relais', () => {
  // ⚠️ Mutation témoin : retirer la ligne `/suivi --fermer` de la table → rouge.
  it('la table des modes déclare `/suivi --fermer`', () => {
    expect(aplati).toMatch(/\|\s*`\/suivi --fermer`\s*\|/);
  });

  // ⚠️ Mutation témoin : retirer « Pas d'Étape 6 » ou l'appel `fermer` → rouge.
  it('§ Étape 3quinquies porte `render.mjs" fermer --plan`, enchaîne Étapes 0, 1 et 7, sans Étape 6', () => {
    const brut = extractSection(contenu, /^##\s*Étape 3quinquies\b/);
    expect(brut, "Aucune section « Étape 3quinquies » — ce test n'a rien vérifié.").not.toBeNull();
    const joint = extractFencedBlocks(brut, 'bash').join('\n');
    expect(joint).toMatch(/"\$HOME\/\.claude\/tools\/suivi\/render\.mjs" fermer --plan "[^"]*<slug>\.json" --main "<chemin_main>"/);
    const corps = platir(brut);
    expect(corps).toMatch(/Étape 0/);
    expect(corps).toMatch(/Étape 1/);
    expect(corps).toMatch(/Étape 7/);
    expect(corps).toMatch(/Pas d'Étape 6/);
  });

  // ⚠️ Mutation témoin : retirer `fermé :` ou `pas encore en production` de l'Étape 7 → rouge.
  it('§ Étape 7 relaie `fermé :` et `pas encore en production`', () => {
    const corps = section(/^##\s*Étape 7\b/);
    expect(corps).toContain('fermé :');
    expect(corps).toContain('pas encore en production');
  });
});

// ---------------------------------------------------------------------------
// S40 à S47 — SKILL-169 (specs/skill-169.md, § Tests, « shape ») : rattacher un
// plan à une possibilité à l'`init`, recueillir — ou reprendre — un verdict à
// la fermeture, et l'exception bornée aux interdits « aucun fichier suivi ».
// ---------------------------------------------------------------------------

describe('S40 (SKILL-169) — § Étape 2 : rattachement facultatif à une possibilité', () => {
  // ⚠️ Mutation témoin : retirer l'appel `possibilites`, l'option `aucune` ou
  // la conduite sur refus de l'Étape 2 → rouge.
  it('§ Étape 2 appelle `render.mjs" possibilites --main "<chemin_main>"`', () => {
    const brut = extractSection(contenu, /^##\s*Étape 2\b/);
    expect(brut, "Aucune section « Étape 2 » — ce test n'a rien vérifié.").not.toBeNull();
    const joint = extractFencedBlocks(brut, 'bash').join('\n');
    expect(joint).toMatch(/"\$HOME\/\.claude\/tools\/suivi\/render\.mjs" possibilites --main "<chemin_main>"/);
  });

  it('§ Étape 2 offre l’option `aucune` et, sur refus, continue l’`init` sans rattachement', () => {
    const corps = section(/^##\s*Étape 2\b/);
    expect(corps).toMatch(/Rattacher ce plan à une possibilité \?/);
    expect(corps).toContain('`aucune`');
    expect(corps).toMatch(/continue[^.]*sans rattachement/i);
  });
});

describe('S41 (SKILL-169) — § Étape 3quinquies : verdict recueilli, ou repris', () => {
  // ⚠️ Mutation témoin : retirer l'une des formes de `verdict à recueillir`,
  // une des cinq réponses de la question — `tenu` compris, qu'un simple
  // `toContain` verrait encore dans `pas tenu`, et `passer`, qui figure aussi
  // hors de la question —, l'appel `verdict`, ou la reprise → rouge.
  it('les deux formes de `verdict à recueillir` et les cinq réponses de la question', () => {
    const corps = section(/^##\s*Étape 3quinquies\b/);
    expect(corps).toContain('verdict à recueillir : <ID>');
    expect(corps).toContain('verdict à recueillir : rattachement à choisir');
    // Les réponses se lisent DANS la question, découpées sur ` / ` : chacune
    // est un élément entier, jamais une sous-chaîne d'une autre.
    const question = corps.match(/« Verdict sur <ID> \? ([^»]*?) »/);
    expect(question, 'question « Verdict sur <ID> ? … » introuvable').not.toBeNull();
    expect(question[1].split(' / ')).toEqual(['tenu', 'partiel', 'pas tenu', 'trop tôt', 'passer']);
  });

  it('l’appel `render.mjs" verdict --plan "…_termines/<slug>.json" --main "<chemin_main>"` avec `--ligne-depuis`', () => {
    const brut = extractSection(contenu, /^##\s*Étape 3quinquies\b/);
    expect(brut, "Aucune section « Étape 3quinquies » — ce test n'a rien vérifié.").not.toBeNull();
    const appels = extractFencedBlocks(brut, 'bash')
      .join('\n')
      .split('\n')
      .filter((l) => /render\.mjs" verdict /.test(l));
    expect(appels.length, 'aucun appel `verdict` dans un bloc bash').toBeGreaterThan(0);
    for (const a of appels) {
      expect(a).toMatch(/render\.mjs" verdict --plan "[^"]*_termines\/<slug>\.json" --main "<chemin_main>"/);
      expect(a).toContain('--ligne-depuis');
    }
  });

  it('la reprise sur un plan déjà en `_termines/` n’appelle pas `fermer`', () => {
    const corps = section(/^##\s*Étape 3quinquies\b/);
    expect(corps).toMatch(/déjà fermé/);
    expect(corps).toMatch(/pas d['’]appel `fermer`/i);
  });
});

describe('S42 (SKILL-169) — § Étape 1 : en mode `--fermer`, les plans fermés sont candidats', () => {
  // ⚠️ Mutation témoin : retirer la phrase sur `_termines/*.json` en mode
  // `--fermer` → rouge.
  it('§ Étape 1 compte `_termines/*.json` en mode `--fermer`', () => {
    const corps = section(/^##\s*Étape 1\b/);
    expect(corps).toMatch(/mode `--fermer`[^.]*`\.claude\/suivi\/_termines\/\*\.json`/);
  });

  // ⚠️ Mutation témoin : rendre la règle inconditionnelle (retirer « seulement
  // sous une configuration de possibilités valide », ou la conduite sans
  // configuration) → `/suivi --fermer` change de comportement sur un dépôt
  // sans `.claude/suivi.md`, contre D1 (« strictement inchangé ») → rouge.
  it('… seulement sous une configuration de possibilités valide ; sans elle, `_termines/` n’est pas lu', () => {
    const corps = section(/^##\s*Étape 1\b/);
    expect(corps).toMatch(/mode `--fermer`[^.]*seulement sous une configuration de possibilités valide[^.]*`\.claude\/suivi\/_termines\/\*\.json`/);
    expect(corps).toMatch(/Sans configuration valide[^.]*`_termines\/` n'est pas lu/);
  });
});

describe('S43 (SKILL-169) — la table des modes : `--fermer` recueille le verdict', () => {
  // ⚠️ Mutation témoin : retirer « verdict » de la ligne `/suivi --fermer` → rouge.
  it('la ligne `/suivi --fermer` mentionne le verdict, et « Cinq modes » reste', () => {
    const ligne = contenu.split('\n').find((l) => /^\|\s*`\/suivi --fermer`\s*\|/.test(l));
    expect(ligne, 'aucune ligne `/suivi --fermer` dans la table des modes').toBeTruthy();
    expect(ligne).toMatch(/recueille, ou reprend, le verdict facultatif/);
    expect(aplati).toMatch(/Cinq modes, et aucun autre/);
  });
});

describe('S44 (SKILL-169) — les interdits « aucun fichier suivi » portent l’exception bornée', () => {
  // ⚠️ Mutation témoin : retirer l'exception d'un site (une puce de § Règles
  // strictes, ou § Ce que ce skill ne fait jamais) → rouge.
  const EXCEPTION = [/render\.mjs verdict/, /commit --only/];

  it('§ Ce que ce skill ne fait jamais : la puce « aucun autre fichier suivi par git » nomme l’exception', () => {
    const brut = extractSection(contenu, /^##\s*Ce que ce skill ne fait jamais\b/);
    expect(brut, "Aucune section « Ce que ce skill ne fait jamais ».").not.toBeNull();
    const puce = brut.split(/\n(?=- )/).find((p) => /fichier\s+suivi par git/.test(p));
    expect(puce, 'puce « aucun autre fichier suivi par git » introuvable').toBeTruthy();
    for (const re of EXCEPTION) expect(platir(puce)).toMatch(re);
  });

  for (const [nom, motif] of [
    ['toucher un fichier suivi', /jamais\*\* toucher un fichier suivi par git/],
    ['pousser ni committer', /jamais\*\* pousser/],
  ]) {
    it(`§ Règles strictes : la puce « ${nom} » nomme l’exception`, () => {
      const brut = extractSection(contenu, /^##\s*Règles strictes\b/);
      expect(brut, "Aucune section « Règles strictes ».").not.toBeNull();
      const puce = brut.split(/\n(?=- )/).find((p) => motif.test(platir(p)));
      expect(puce, `puce « ${nom} » introuvable`).toBeTruthy();
      for (const re of EXCEPTION) expect(platir(puce)).toMatch(re);
    });
  }
});

describe('S45 (SKILL-169) — § Étape 7 : la phrase de fin et sa variante après un verdict', () => {
  // ⚠️ Mutation témoin : retirer la variante, ou la phrase S18 → rouge.
  it('§ Étape 7 porte les deux phrases, et relaie les lignes du verdict', () => {
    const corps = section(/^##\s*Étape 7\b/);
    expect(corps).toContain("Aucun fichier suivi par git n'a été modifié.");
    expect(corps).toContain('Un seul fichier suivi par git a été modifié et commité');
    expect(corps).toContain('verdict à recueillir : …');
    expect(corps).toContain('verdict : …');
    expect(corps).toContain('avertissement : …');
  });
});

describe('S46 (SKILL-169) — § Régimes : configuration et verdict', () => {
  // ⚠️ Mutation témoin : retirer une de ces lignes du § Régimes → rouge.
  for (const [label, motif] of [
    ['pas de configuration', /pas de configuration de possibilités/i],
    ['configuration invalide', /configuration de possibilités invalide/i],
    ['plan fermé avant la configuration', /plan fermé avant la configuration/i],
    ['verdict refusé', /`verdict` refusé/i],
  ]) {
    it(`le § Régimes traite « ${label} »`, () => {
      expect(section(/^##\s*Régimes\b/)).toMatch(motif);
    });
  }

  // ⚠️ Mutation témoin : retirer de la ligne « pas de configuration » le fait
  // que `/suivi --fermer` ne lit pas `_termines/` → rouge.
  it('la ligne « pas de configuration » dit que `--fermer` ne compte pas les plans fermés', () => {
    const brut = extractSection(contenu, /^##\s*Régimes\b/);
    expect(brut, 'Aucune section « Régimes ».').not.toBeNull();
    const ligne = brut.split('\n').find((l) => /pas de configuration de possibilités/i.test(l));
    expect(ligne, 'ligne « pas de configuration » introuvable').toBeTruthy();
    expect(ligne).toMatch(/`\/suivi --fermer`[^|]*`_termines\/`/);
  });
});

describe('S47 (SKILL-169) — § Gabarit du plan : `possibilite` facultative, exemple à ne pas recopier', () => {
  // ⚠️ Mutation témoin : retirer la phrase sous le gabarit → rouge.
  it('la phrase sous le gabarit', () => {
    const corps = section(/^##\s*Gabarit du plan\b/);
    expect(corps).toContain('`possibilite` est facultative ; absente = plan non rattaché.');
    expect(corps).toContain("Ne la recopie dans un plan que sur une réponse de l'Étape 2");
  });
});

describe('S32 (SKILL-163) — plus aucune étape d’accord dans le skill', () => {
  // ⚠️ Mutation témoin : rétablir « Aucun accord n'est présumé » dans
  // l'Étape 3ter → rouge.
  it('aucune occurrence de « après accord », « sans accord », « accord explicite », « Aucun accord »', () => {
    const fautives = aplati.match(/après accord|sans accord|accord explicite|Aucun accord/gi) || [];
    expect(fautives, `${SKILL_FILE} garde une étape d'accord : ${JSON.stringify(fautives)}.`).toEqual([]);
  });
});

describe('S33 (SKILL-163) — § Règles strictes porte la nouvelle règle', () => {
  // ⚠️ Mutation témoin : rétablir « Ne jamais écrire le plan sans accord
  // explicite » dans § Règles strictes → rouge (ici, et S32).
  it('le plan s’écrit ; sa version précédente est gardée ; l’annulation reste offerte', () => {
    const corps = section(/^##\s*Règles strictes\b/);
    expect(corps).toMatch(/le plan s['’]écrit/i);
    expect(corps).toContain('.prev.json');
    expect(corps).toMatch(/annulation reste offerte/i);
  });
});

describe('S34 (SKILL-163) — l’Étape 1 exclut les `*.prev.json` du décompte des plans', () => {
  // ⚠️ Mutation témoin : retirer la phrase sur `*.prev.json` de l'Étape 1 → rouge.
  it('les `.prev.json` ne comptent pas comme plans', () => {
    const corps = section(/^##\s*Étape 1\b/);
    expect(corps).toMatch(/\.prev\.json`? ne comptent pas comme plans/);
  });
});

describe('S35 (SKILL-163) — l’Étape 7 relaie les lignes `modifié :` et `annuler :`', () => {
  // ⚠️ Mutation témoin : retirer la phrase sur `modifié :` de l'Étape 7 → rouge.
  it('§ Étape 7 nomme les lignes `modifié :` et `annuler :`', () => {
    const corps = section(/^##\s*Étape 7\b/);
    expect(corps).toContain('`modifié : …`');
    expect(corps).toContain('`annuler : …`');
  });
});

describe('S37 (SKILL-163, finding 1 de revue) — un refus d’absorption tient : l’issue est nommée', () => {
  // Depuis D1, l'absorption promeut sans attendre : un ticket remis en attente
  // par `annuler` est REPLACÉ d'office au `/suivi` suivant. « Reproposé » était
  // une promesse fausse ; l'issue qui fait tenir le refus doit être nommée.
  // ⚠️ Mutation témoin : retirer `--ecarter` du paragraphe « pas d'accord » de
  // l'Étape 3ter, ou rétablir « il est reproposé au `/suivi` suivant » → rouge.
  it('§ Étape 3ter : le ticket revenu en attente est replacé d’office, et `--ecarter` est l’issue d’un refus', () => {
    const corps = section(/^##\s*Étape 3ter\b/);
    expect(corps, "L'Étape 3ter ne promet plus qu'un ticket annulé est « reproposé ».").not.toMatch(/reproposé/i);
    expect(corps).toMatch(/replacé[^.]*d['’]office/i);
    expect(corps).toContain('--ecarter');
  });

  it('§ Étape 3quater : `--ecarter` sur l’appel `annuler` fait tenir le refus', () => {
    const corps = section(/^##\s*Étape 3quater\b/);
    expect(corps).toContain('--ecarter');
    expect(corps).toMatch(/d['’]office/i);
  });
});

describe('S38 (SKILL-163, finding 2 de revue) — l’Étape 7 ne décrit plus l’ancien flux d’absorption', () => {
  // L'Étape 3ter promeut : plus de brouillon rendu à relayer, plus de décision
  // en attente sur le patch.
  // ⚠️ Mutation témoin : rétablir « le lien du brouillon rendu » ou « c'est une
  // décision à prendre » dans l'Étape 7 → rouge.
  it('§ Étape 7 : ni « brouillon rendu », ni « décision à prendre »', () => {
    const corps = section(/^##\s*Étape 7\b/);
    expect(corps).not.toMatch(/brouillon rendu/i);
    expect(corps).not.toMatch(/décision à prendre/i);
    expect(corps, "Les lignes par candidat disent un patch déjà promu.").toMatch(/déjà promu/i);
  });
});

describe('S36 (SKILL-163) — bandeaux de supersession : SKILL-118 D4, SKILL-143 D2 et D4, SKILL-144 D4 et D6', () => {
  // Convention `commands/mature.md` § Étape 5 : une ligne en tête de la
  // section supersédée, nommant le ticket, la section non réécrite. Helper
  // partagé `__tests__/helpers/bandeau-supersession.js` (forme stricte).
  // « En tête » : après le titre gras (qui peut s'enrouler jusqu'à la ligne
  // qui se ferme par `**`), dans les lignes vides et blockquotes qui le
  // suivent — jamais après la première ligne de corps.
  // ⚠️ Mutation témoin : retirer le bandeau SKILL-163 du D4 de
  // specs/skill-118.md → rouge ; le déplacer après la première ligne de corps
  // → rouge.
  for (const [f, d] of [
    ['specs/skill-118.md', 'D4'],
    ['specs/skill-143.md', 'D2'],
    ['specs/skill-143.md', 'D4'],
    ['specs/skill-144.md', 'D4'],
    ['specs/skill-144.md', 'D6'],
  ]) {
    it(`${f} porte, EN TÊTE de son ${d}, un bandeau nommant SKILL-163`, () => {
      expect(fs.existsSync(path.join(REPO_ROOT, f)), `${f} est absent.`).toBe(true);
      const lignes = readNormalized(REPO_ROOT, f).split('\n');
      const i = lignes.findIndex((l) => new RegExp(`^\\*\\*${d}\\b`).test(l));
      expect(i, `${f} n'a pas de « **${d} ».`).toBeGreaterThan(-1);
      let j = i;
      while (j < lignes.length && !/\*\*$/.test(lignes[j].trim())) j++; // le titre se ferme par `**`
      j++; // première ligne après le titre
      while (j < lignes.length && (lignes[j].trim() === '' || /^\s*>/.test(lignes[j]))) j++;
      expect(j, `${f} : ${d} n'a aucune ligne de corps après son titre.`).toBeLessThan(lignes.length);
      const tete = lignes.slice(i, j);
      expect(
        tete.some((l) => estBandeauDe(l, 'SKILL-163')),
        `${f} : ${d} ne porte pas de bandeau nommant SKILL-163 EN TÊTE (avant le corps de la décision).`
      ).toBe(true);
    });
  }
});
