// Le CHAMP DE SÉVÉRITÉ d'un finding — SKILL-123 (specs/skill-123.md, D2).
//
// Posé par le RELECTEUR dans son format de sortie, énuméré fermé à deux valeurs
// `bloquant` / `mineur`, il qualifie la CONSÉQUENCE du scénario. Il ne dit rien
// de la disposition : un finding `mineur` et vrai se corrige comme les autres.
// C'est la ligne de fracture de tout ce ticket — la sévérité et la disposition
// ne se rabattent JAMAIS l'une sur l'autre (la disjonction des deux énumérés est
// verrouillée côté écrivain, dans `review-log-write-coherence.test.js`).
//
// ⚠️ Ce fichier est nommé d'après son SUJET, jamais d'après le ticket
// (convention de ce dépôt) : il survivra au prochain ticket sur la sévérité.
// ⛔ Il n'est PAS versé dans `skill-size-ceiling-coherence.test.js`, réservé aux
// plafonds de taille.
//
// ⚠️ D3 du dépôt : toute liste de contrôle (ancres, valeurs attendues) est
// DÉCLARÉE ICI, jamais lue de la source qu'elle contrôle — SAUF `SEVERITES`,
// importée à dessein de `tools/review-log/write.mjs` : ce cas-là est une
// ÉGALITÉ entre deux artefacts, sur le modèle du garde D2b de SKILL-105 pour
// `disposition`. Une divergence ici, c'est un cycle qui écrit une sévérité que
// l'écrivain refusera.
//
// ⚠️ Chaque assertion porte en commentaire la MUTATION qui doit la faire rougir.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';

import { readNormalized, sectionEntre, platir } from './helpers/prompt-blocks.js';
import { SEVERITES, AXES, parseFinding } from '../tools/review-log/write.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const SDD_FILE = 'commands/sdd-run-ticket.md';
const REVIEWER = 'prompts/reviewer.md';
const AGGREGATOR = 'prompts/aggregator.md';

const read = (rel) => readNormalized(REPO_ROOT, rel);

// ============================================================================
// 1 — `prompts/reviewer.md` : le gabarit du finding porte la ligne Sévérité.
// ============================================================================

const formatReviewer = (raw) =>
  sectionEntre(raw, '## Format de sortie IMPOSÉ', '## Dépôt du rapport', REVIEWER);

describe('SKILL-123 — 1. `prompts/reviewer.md` : le gabarit du finding porte la Sévérité', () => {
  // ⚠️ Mutation : retirer la ligne `- **Sévérité** :` du gabarit → rouge. Sans
  // elle, aucun relecteur ne pose jamais le champ, et la colonne du registre
  // reste vide pour toujours.
  it('le gabarit porte la ligne `- **Sévérité** : <bloquant|mineur>`', () => {
    const section = formatReviewer(read(REVIEWER));
    expect(
      section.includes('- **Sévérité** : <bloquant|mineur>'),
      `${REVIEWER} § Format de sortie IMPOSÉ : la ligne ` +
        `\`- **Sévérité** : <bloquant|mineur>\` est absente du gabarit du finding.`
    ).toBe(true);
  });

  // ⚠️ Mutation : retirer l'une des deux valeurs → rouge.
  it('les deux valeurs `bloquant` et `mineur` sont nommées', () => {
    const section = platir(formatReviewer(read(REVIEWER)));
    for (const valeur of ['bloquant', 'mineur']) {
      expect(
        section.includes(`\`${valeur}\``),
        `${REVIEWER} § Format de sortie IMPOSÉ : la valeur \`${valeur}\` n'est ` +
          `plus définie — un relecteur qui ne la connaît pas en inventera une.`
      ).toBe(true);
    }
  });

  // La définition est ancrée sur la CONSÉQUENCE du scénario, pas sur l'effort de
  // correction : `bloquant` = le scénario produit un résultat faux, une perte,
  // ou met en échec un lecteur ou un opérateur ; `mineur` = le scénario tient, et
  // le coût de ne pas corriger est une gêne.
  // ⚠️ Mutation : remplacer la définition par un critère d'effort (« facile à
  // corriger ») → rouge.
  it('la définition est ancrée sur la CONSÉQUENCE du scénario', () => {
    const section = platir(formatReviewer(read(REVIEWER)));
    expect(
      /conséquence du scénario/i.test(section),
      `${REVIEWER} § Format de sortie IMPOSÉ : la sévérité n'est plus ancrée sur ` +
        `la CONSÉQUENCE du scénario — elle se rabattra sur le coût de la correction.`
    ).toBe(true);
    expect(
      /le scénario tient/.test(section),
      `${REVIEWER} § Format de sortie IMPOSÉ : la définition de \`mineur\` ne dit ` +
        `plus que le scénario TIENT.`
    ).toBe(true);
  });

  // ⛔ La sévérité n'AUTORISE RIEN au correcteur : un `mineur` ne fonde aucun
  // `écarté`. Sans ce ⛔, le champ devient la porte dérobée du rejet silencieux
  // que tout ce dispositif refuse.
  // ⚠️ Mutation-témoin : retirer ce ⛔ → rouge.
  it('un ⛔ dit que la sévérité n’AUTORISE RIEN au correcteur', () => {
    const section = platir(formatReviewer(read(REVIEWER)));
    expect(
      /n['’]autorise rien/i.test(section),
      `${REVIEWER} § Format de sortie IMPOSÉ : le ⛔ disant que la sévérité ` +
        `n'autorise rien au correcteur a disparu — un \`mineur\` se lira comme ` +
        `un permis d'écarter.`
    ).toBe(true);
    expect(
      /correcteur/i.test(section),
      `${REVIEWER} § Format de sortie IMPOSÉ : le ⛔ ne nomme plus le CORRECTEUR, ` +
        `donc on ne sait plus à qui il retire quoi.`
    ).toBe(true);
  });

  // NON-RÉGRESSION — les ancres de `sdd-reviewer-wiring-coherence.test.js` et le
  // reste du format sont intacts : la ligne finale `TOTAL:`, l'axe, et
  // l'interdiction des remarques « en passant ».
  // ⚠️ Mutation : remplacer `**Axe**` par la sévérité (au lieu de l'ajouter
  // APRÈS) → rouge.
  it('non-régression — `**Axe**` et la ligne `TOTAL:` sont intacts, la Sévérité s’AJOUTE après', () => {
    const section = formatReviewer(read(REVIEWER));
    expect(section.includes('- **Axe** : <numéro>')).toBe(true);
    expect(section.includes('TOTAL: <n> finding(s)')).toBe(true);
    const iAxe = section.indexOf('- **Axe** :');
    const iSev = section.indexOf('- **Sévérité** :');
    expect(iAxe, `${REVIEWER} : la ligne **Axe** du gabarit a disparu.`).toBeGreaterThanOrEqual(0);
    expect(
      iSev,
      `${REVIEWER} : la ligne **Sévérité** ne suit pas **Axe** dans le gabarit ` +
        `(D2 : « après **Axe** »).`
    ).toBeGreaterThan(iAxe);
  });
});

// ============================================================================
// 2 — `prompts/aggregator.md` : QUATRE énumérations de champs, quatre
// assertions INDÉPENDANTES.
// ============================================================================
//
// ⛔ C'est un garde de PRÉSENCE, pas d'identité : rien n'attache aujourd'hui la
// liste de champs de `aggregator.md` au gabarit de `reviewer.md`, et ce ticket
// ne l'ouvre pas. La question est posée ICI pour que le prochain champ ajouté ne
// retombe pas dans le même trou : fermer cette classe suppose de choisir un
// domicile canonique du gabarit de finding et d'en faire une projection
// vérifiée (le dispositif `PROJECTION:`) — un ticket, pas une puce de celui-ci.
//
// ⚠️ Mutation-témoin d'ensemble : n'en retoucher que trois sur quatre → rouge
// sur le quatrième. L'Étape 1 est celle qu'on oublie, parce qu'elle décrit ce
// que l'agrégateur LIT et non ce qu'il rend.
//
// ⛔ Chaque entrée porte son `motif` — l'ÉNUMÉRATION elle-même, littérale — et
// jamais un simple `/Sévérité/` sur la tranche. Motif, constaté sur le commit
// relu : la tranche `Étape 2 → Étape 3` contient AUSSI le paragraphe ⚠️ de la
// divergence, qui emploie le mot « Sévérité ». Un `/Sévérité/` de tranche y
// reste donc vert quand `, Sévérité` quitte l'énumération — l'assertion
// survivrait à la disparition de ce qu'elle prétend ancrer, et l'agrégateur
// littéral cesserait de recopier le champ sans que rien ne rougisse.
// ⚠️ Le motif se teste sur la tranche APLATIE : deux de ces énumérations sont
// coupées par un retour à la ligne dans le fichier source.

const QUATRE_ENDROITS = [
  {
    nom: 'Étape 1 — la description de ce que l’agrégateur LIT',
    debut: '### Étape 1 — Lire les trois rapports',
    fin: '### Étape 2 — Dédupliquer',
    motif: /\(numéro, titre, Où, Ce qui casse, Scénario, Axe, Sévérité\)/,
  },
  {
    nom: 'Étape 2 — la recopie verbatim du corps du finding',
    debut: '### Étape 2 — Dédupliquer',
    fin: '### Étape 3 — La correspondance',
    motif: /\(titre, Où, Ce qui casse, Scénario, Axe, Sévérité\)/,
  },
  {
    nom: 'Format de sortie IMPOSÉ — le gabarit de la liste agrégée',
    debut: '## Format de sortie IMPOSÉ',
    fin: '## ⛔ Interdictions absolues',
    motif: /Où \/ Ce qui casse \/ Scénario \/ Axe \/ Sévérité/,
  },
  {
    nom: '⛔ Interdictions absolues — le champ manquant dans le rapport source',
    debut: '## ⛔ Interdictions absolues',
    fin: "- **Appel d'outil refusé par le harnais**",
    motif: /\(Où, Scénario, Axe, Sévérité\)/,
  },
];

describe('SKILL-123 — 2. `prompts/aggregator.md` porte `Sévérité` aux QUATRE endroits', () => {
  for (const endroit of QUATRE_ENDROITS) {
    // ⚠️ Mutation : retirer `Sévérité` de CETTE énumération seulement → rouge
    // ici, vert sur les trois autres.
    it(`${endroit.nom}`, () => {
      const tranche = platir(
        sectionEntre(read(AGGREGATOR), endroit.debut, endroit.fin, AGGREGATOR)
      );
      expect(
        endroit.motif.test(tranche),
        `${AGGREGATOR} : l'énumération des champs d'un finding de « ${endroit.nom} » ` +
          `ne nomme pas \`Sévérité\` (motif attendu : ${endroit.motif}) — un ` +
          `agrégateur littéral perdrait le champ en silence.`
      ).toBe(true);
    });
  }

  // La sévérité suit la règle qui gouverne déjà tout le corps du finding :
  // recopiée VERBATIM de l'occurrence source retenue. L'agrégateur n'ARBITRE
  // PAS entre deux relecteurs qui la posent différemment — prendre le maximum
  // serait un jugement que son propre ⛔ lui interdit.
  // ⚠️ Mutation : y écrire « prends la plus forte » → rouge.
  //
  // ⛔ L'assertion porte sur le PARAGRAPHE DE LA DIVERGENCE, pas sur une
  // proximité `[Ss]évérité … verbatim` cherchée dans tout le fichier. Motif,
  // constaté sur le commit relu : l'énumération de l'Étape 2 (« recopie
  // **verbatim** le reste du texte (… Axe, Sévérité) ») satisfait à elle seule
  // une telle proximité. Supprimer le paragraphe entier laissait donc la suite
  // VERTE, alors que la règle « l'agrégateur n'arbitre pas » (D2) n'était plus
  // écrite nulle part et que deux relecteurs divergents laissaient l'agrégateur
  // sans conduite.
  it('la sévérité est RECOPIÉE verbatim, jamais arbitrée', () => {
    const raw = platir(read(AGGREGATOR));
    const divergence = platir(
      sectionEntre(
        read(AGGREGATOR),
        '### Étape 2 — Dédupliquer',
        '### Étape 3 — La correspondance',
        AGGREGATOR
      )
    );
    expect(
      /[Dd]eux occurrences peuvent porter deux sévérités différentes/.test(divergence),
      `${AGGREGATOR} § Étape 2 : le cas « deux relecteurs posent deux sévérités ` +
        `différentes » n'est plus traité — l'agrégateur est sans conduite devant ` +
        `une divergence.`
    ).toBe(true);
    expect(
      /\*\*recopiée verbatim de l['’]occurrence source retenue\*\*/.test(divergence),
      `${AGGREGATOR} § Étape 2 : rien ne dit que la sévérité est RECOPIÉE ` +
        `verbatim de l'occurrence source retenue.`
    ).toBe(true);
    expect(
      /prends? la plus (forte|grave)|maximum des sévérités/i.test(raw),
      `${AGGREGATOR} : l'agrégateur ARBITRE la sévérité — c'est un jugement que ` +
        `son ⛔ « Ne juge pas le fond des findings » lui interdit.`
    ).toBe(false);
  });

  // NON-RÉGRESSION — le ⛔ « Ne juge pas le fond des findings » est INTACT.
  // ⚠️ Mutation : lui ouvrir une exception « sauf pour la sévérité » → rouge.
  it('non-régression — le ⛔ « Ne juge pas le fond des findings » est intact', () => {
    const raw = read(AGGREGATOR);
    expect(raw.includes('**Ne juge pas le fond des findings.**')).toBe(true);
  });
});

// ============================================================================
// 3 — La collision de vocabulaire, fermée dans `prompts/aggregator.md`.
// ============================================================================

describe('SKILL-123 — 3. « écarter » ne désigne plus le rejet silencieux dans l’agrégateur', () => {
  // Le mot « écarter » désignait ici l'acte exactement INTERDIT, alors que
  // `écarté` devient une disposition LÉGITIME du correcteur. Le verbe devient
  // « retirer » : sens inchangé, et `écarté` cesse de nommer deux actes opposés
  // dans le même corpus.
  // ⚠️ Mutation-témoin : restaurer « tu n'écartes aucun finding » → rouge.
  it('l’interdiction emploie « retirer », jamais « écarter »', () => {
    const raw = platir(read(AGGREGATOR));
    expect(
      /tu n['’]écartes aucun finding/.test(raw),
      `${AGGREGATOR} : l'interdiction emploie encore « écarter » pour l'acte ` +
        `INTERDIT, alors que \`écarté\` est désormais une disposition légitime.`
    ).toBe(false);
    expect(
      /finding écarté ici/.test(raw),
      `${AGGREGATOR} : « un finding écarté ici est un rejet silencieux » subsiste.`
    ).toBe(false);
    expect(
      /tu ne retires aucun finding/.test(raw),
      `${AGGREGATOR} : l'interdiction de retirer un finding pour le rendre plus ` +
        `présentable a disparu avec le verbe.`
    ).toBe(true);
    expect(
      /finding retiré ici est un rejet silencieux/.test(raw),
      `${AGGREGATOR} : le motif de l'interdit (« un rejet silencieux dont ` +
        `personne ne verrait la trace ») a disparu.`
    ).toBe(true);
  });
});

// ============================================================================
// 4 — `commands/sdd-run-ticket.md` § Étape 6.6 : la colonne du registre.
// ============================================================================

const etape66 = (raw) =>
  sectionEntre(raw, '## Étape 6.6 — Registre de revue', '## Étape 6.6.5', SDD_FILE);

describe('SKILL-123 / SKILL-251 — 4. Le gabarit du registre porte `Sévérité` après `Disposition`, puis `Axe` EN DERNIER', () => {
  // ⛔ L'assertion porte sur la LIGNE D'EN-TÊTE ENTIÈRE, jamais sur la présence
  // du mot : c'est l'ORDRE qui casse silencieusement, puisque l'orchestrateur lit
  // ce gabarit positionnellement pour composer chaque objet de son fichier de
  // findings (SKILL-235 ; avant lui, son `--finding`). L'ordre des colonnes suit
  // celui des clés de cet objet pour les champs communs (relecteur →
  // disposition → sévérité → axe), le titre restant en tête pour la lisibilité
  // du registre publié.
  // SKILL-251 (D4) — amendé, pas doublé : la colonne `Axe` vient APRÈS
  // `Sévérité`, comme la clé `axis` après `severity`.
  // ⚠️ Mutation : insérer `Sévérité` entre `Relecteur` et `Disposition`, ou
  // `Axe` avant `Sévérité` → rouge.
  it('la ligne d’en-tête est exactement `| # | Finding (titre court) | Relecteur | Disposition | Sévérité | Axe |`', () => {
    const section = etape66(read(SDD_FILE));
    const ligne = section
      .split('\n')
      .find((l) => l.trim().startsWith('| # |'));
    expect(
      ligne,
      `${SDD_FILE} § 6.6 : la ligne d'en-tête du gabarit du registre est introuvable.`
    ).toBeDefined();
    expect(
      ligne.trim(),
      `${SDD_FILE} § 6.6 : l'ordre des colonnes du registre a changé. Il doit ` +
        `épouser celui des clés d'un finding du fichier de findings pour les champs communs — une ` +
        `divergence d'ordre entre les deux artefacts que l'orchestrateur lit et ` +
        `écrit est un décalage silencieux.`
    ).toBe('| # | Finding (titre court) | Relecteur | Disposition | Sévérité | Axe |');
  });

  // ⚠️ Mutation : laisser le séparateur Markdown à cinq colonnes → rouge (le
  // tableau ne rend plus la sixième). Amendé par SKILL-251 (cinq → six).
  it('le séparateur du tableau compte SIX colonnes', () => {
    const section = etape66(read(SDD_FILE));
    const lignes = section.split('\n');
    const iEntete = lignes.findIndex((l) => l.trim().startsWith('| # |'));
    expect(iEntete).toBeGreaterThanOrEqual(0);
    expect(
      lignes[iEntete + 1].trim(),
      `${SDD_FILE} § 6.6 : le séparateur du tableau ne compte pas six colonnes.`
    ).toBe('|---|---|---|---|---|---|');
  });

  // ⛔ Les LIGNES D'EXEMPLE ne doivent pas apparier la sévérité à la
  // disposition. C'est l'exemple qu'on recopie ligne à ligne — le § 6.8 du même
  // fichier le reconnaît, et un cas de test y est consacré ci-dessous
  // (« l'exemple littéral … porte exactement les sept clés »). Un gabarit qui
  // alignerait les dispositions correctives sur `bloquant` et les autres sur
  // `mineur` enseignerait par l'exemple le rabattement que tout ce ticket
  // existe pour empêcher — et en particulier l'appariement `écarté` + `mineur`,
  // que `prompts/reviewer.md` et les deux modes d'emploi interdisent de lire
  // comme un fondement.
  // ⚠️ Mutation-témoin : réaligner les lignes (`corrigé`/`E2` → `bloquant`,
  // `E1`/`écarté` → `mineur`) → rouge.
  it('les lignes d’exemple CROISENT sévérité et disposition, elles ne les apparient pas', () => {
    const section = etape66(read(SDD_FILE));
    const lignes = section
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /^\| \d+ \|/.test(l))
      .map((l) => l.split('|').map((c) => c.trim()));
    expect(
      lignes.length,
      `${SDD_FILE} § 6.6 : aucune ligne d'exemple dans le gabarit du registre — ` +
        `ce test ne compare RIEN.`
    ).toBeGreaterThanOrEqual(4);
    // Colonnes (SKILL-251) : ['', '#', 'titre', 'relecteur', 'disposition',
    // 'sévérité', 'axe', ''] — huit cellules ; la sévérité est c[5], PAS
    // l'avant-dernière cellule (c[c.length - 2] est l'axe).
    const couples = lignes.map((c) => ({ disposition: c[4], severite: c[5] }));
    const estCorrective = (d) => /^corrigé|^ticket créé — E2/.test(d);
    expect(
      couples.some((c) => estCorrective(c.disposition) && c.severite === 'mineur'),
      `${SDD_FILE} § 6.6 : aucune ligne d'exemple ne montre une disposition ` +
        `CORRECTIVE portant \`mineur\`. Le gabarit enseigne alors qu'un finding ` +
        `\`mineur\` ne se corrige pas — or « un finding mineur et vrai se corrige ` +
        `comme les autres ».`
    ).toBe(true);
    expect(
      couples.some((c) => !estCorrective(c.disposition) && c.severite === 'bloquant'),
      `${SDD_FILE} § 6.6 : aucune ligne d'exemple ne montre une disposition NON ` +
        `corrective (escalade, \`écarté\`) portant \`bloquant\`. Le gabarit ` +
        `enseigne alors qu'on n'écarte que du \`mineur\` — le rabattement exact ` +
        `que la § Décision interdit.`
    ).toBe(true);
    // Le motif du croisement est ÉCRIT, pas seulement montré : sans lui, un
    // lecteur prendrait l'exemple pour une table de correspondance inverse.
    expect(
      /croisé exprès/.test(platir(etape66(read(SDD_FILE)))),
      `${SDD_FILE} § 6.6 : rien ne dit que l'appariement du gabarit est CROISÉ ` +
        `EXPRÈS et n'énonce aucune règle.`
    ).toBe(true);
  });

  // La colonne est RECOPIÉE du rapport (dosage `light`) ou de la liste agrégée
  // (dosage `deep`) — l'orchestrateur ne la FORME pas, au même titre qu'il ne
  // forme pas le titre court.
  // ⚠️ Mutation : retirer cette phrase → rouge, l'orchestrateur se croirait
  // autorisé à juger la gravité lui-même.
  it('la colonne est déclarée RECOPIÉE, jamais formée par l’orchestrateur', () => {
    const section = platir(etape66(read(SDD_FILE)));
    expect(
      /[Ss]évérité[^.]*recopiée|colonne est \*\*recopiée\*\*/.test(section),
      `${SDD_FILE} § 6.6 : rien ne dit que la colonne Sévérité est RECOPIÉE — ` +
        `l'orchestrateur la formerait, donc jugerait la gravité.`
    ).toBe(true);
  });
});

// ============================================================================
// 5 — `commands/sdd-run-ticket.md` § Étape 6.8 : la forme d'un finding dans le
// fichier de findings.
//
// SKILL-235 (D3) — `--finding` (une chaîne à six champs séparés par des barres,
// répétable) est remplacé par `--findings-file` : un tableau JSON d'objets
// `{i, reviewers, disposition, severity, ref, title}` (sept clés depuis
// SKILL-251 : `axis` après `severity`). Les deux cas qui
// gardaient la grammaire à barres (chaîne exacte, exemple à six champs) sont
// RÉÉCRITS sur la forme des objets : l'ordre des clés, et l'exemple passé au
// VRAI validateur de l'écrivain (`parseFinding`).
// ============================================================================

const etape68 = (raw) => sectionEntre(raw, '## Étape 6.8', '## Étape 7', SDD_FILE);

// SKILL-251 (D1) — sept clés : `axis` après `severity`. Amendé, pas doublé.
const CLES = ['i', 'reviewers', 'disposition', 'severity', 'axis', 'ref', 'title'];

// L'exemple littéral : le premier span de code du § 6.8 qui s'ouvre sur `[{`.
function exemple(section) {
  const m = /`(\[\{[^`]+\}\])`/.exec(section);
  return m ? m[1] : null;
}

describe('SKILL-123 / SKILL-235 — 5. Un finding du fichier de findings porte la sévérité', () => {
  // ⚠️ Mutation : intervertir `severity` et `ref` dans l'exemple, ou retirer
  // une clé → rouge. L'ordre suit celui des colonnes du registre pour les
  // champs communs (relecteur → disposition → sévérité), le titre en dernier.
  it('l’exemple littéral est un tableau JSON dont l’objet porte exactement les sept clés, dans l’ordre', () => {
    const section = etape68(read(SDD_FILE));
    const ex = exemple(section);
    expect(ex, `${SDD_FILE} § 6.8 : l'exemple littéral du fichier de findings est introuvable — ce test ne compare RIEN.`).not.toBeNull();
    const tableau = JSON.parse(ex);
    expect(Array.isArray(tableau)).toBe(true);
    expect(tableau.length).toBeGreaterThan(0);
    for (const objet of tableau) expect(Object.keys(objet)).toEqual(CLES);
  });

  // L'EXEMPLE est ce que l'orchestrateur recopie : passé au VRAI validateur.
  // ⚠️ Mutation-témoin : écrire `"severity": "critique"` dans l'exemple → rouge.
  it('chaque objet de l’exemple est accepté par `parseFinding` (le validateur de l’écrivain)', () => {
    const tableau = JSON.parse(exemple(etape68(read(SDD_FILE))));
    for (const objet of tableau) {
      const res = parseFinding(objet);
      expect(res.ok, `${SDD_FILE} § 6.8 : l'exemple ${JSON.stringify(objet)} est REJETÉ (${res.error}).`).toBe(true);
    }
  });

  // ⛔ L'énuméré littéral de `severity` est EXACTEMENT `SEVERITES` — même forme
  // d'égalité que le garde D2b existant pour `disposition`, et même motif : une
  // divergence ici, c'est un cycle qui écrit une sévérité que l'écrivain
  // refusera.
  // ⚠️ Mutations : ajouter une valeur à l'énuméré du § 6.8 → rouge ; en ajouter
  // une à `SEVERITES` → rouge.
  it('l’énuméré littéral de `severity` est exactement `SEVERITES`, ni plus ni moins', () => {
    const section = etape68(read(SDD_FILE));
    const m = /`severity` est `null` ou un énuméré fermé\s*\n?\s*\(([^)]+)\)/.exec(section);
    expect(
      m,
      `${SDD_FILE} § 6.8 : l'énuméré fermé des sévérités est introuvable — sans ` +
        `lui, ce test ne compare RIEN.`
    ).not.toBeNull();
    const litteral = m[1]
      .split('·')
      .map((s) => s.trim().replace(/^`|`$/g, ''))
      .filter((s) => s.length > 0);
    expect(
      litteral,
      `${SDD_FILE} § 6.8 : l'énuméré littéral (${litteral.join(', ')}) diffère de ` +
        `la constante SEVERITES de tools/review-log/write.mjs ` +
        `(${SEVERITES.join(', ')}), qui REJETTE à l'exécution toute valeur hors ` +
        `liste.`
    ).toEqual([...SEVERITES]);
  });

  // La conduite de l'ORCHESTRATEUR quand la sévérité est ABSENTE — pas
  // seulement celle de l'écrivain. Un rapport peut arriver sans ligne
  // `**Sévérité**` (relecteur hors format, cas que `prompts/aggregator.md`
  // prévoit explicitement) : `severity` à `null` (SKILL-235 : la forme JSON du
  // « champ laissé vide » de la grammaire à barres), cellule du registre à `—`.
  // ⛔ Jamais `mineur` par défaut : ce serait la coercition que tout ce
  // dispositif refuse, déplacée de l'écrivain vers l'orchestrateur.
  // ⚠️ Mutation-témoin : retirer cette phrase → rouge, l'orchestrateur n'aurait
  // plus que le choix d'inventer ou de s'arrêter.
  it('une sévérité ABSENTE donne `severity` à `null`, et la cellule du registre à `—`', () => {
    const section = platir(etape68(read(SDD_FILE)));
    expect(
      /sévérité[^.]*absente|absente[^.]*sévérité/i.test(section),
      `${SDD_FILE} § 6.8 : le cas « rapport sans ligne **Sévérité** » n'est plus ` +
        `traité — l'orchestrateur n'a plus que le choix d'inventer ou de s'arrêter.`
    ).toBe(true);
    expect(
      /\*\*`severity` vaut `null`\*\*/.test(section),
      `${SDD_FILE} § 6.8 : la conduite « \`severity\` vaut \`null\` » a disparu.`
    ).toBe(true);
    expect(
      /cellule du registre porte `—`/.test(section),
      `${SDD_FILE} § 6.8 : la cellule du registre ne porte plus \`—\` pour une ` +
        `sévérité absente.`
    ).toBe(true);
    expect(
      /[Jj]amais `mineur` par défaut/.test(section),
      `${SDD_FILE} § 6.8 : le ⛔ « jamais \`mineur\` par défaut » a disparu — la ` +
        `coercition refusée chez l'écrivain se rouvre chez l'orchestrateur.`
    ).toBe(true);
  });
});

// ============================================================================
// 6 — SKILL-251 : l'AXE recopié au registre (§ Étape 6.6) et les LENTILLES
// passées à l'écrivain (§ Étape 6.8). specs/skill-251.md § Tests, cas 8 et 9.
//
// ⚠️ Comme `SEVERITES`, `AXES` est IMPORTÉE de l'écrivain à dessein : le
// domaine écrit dans la prose est une ÉGALITÉ entre deux artefacts — une
// divergence, c'est un orchestrateur qui recopie un axe que l'écrivain refuse.
// ============================================================================

// Les deux blocs de commande du § 6.8 : `light`/`deep` d'abord, `none` ensuite.
function blocsBash(section) {
  return [...section.matchAll(/```bash\n([\s\S]*?)```/g)].map((m) => m[1]);
}

describe('SKILL-251 — 6. L’axe au registre, les lentilles à l’écrivain', () => {
  // Cas 8. ⚠️ Mutation-témoin : retirer `--lenses` de la commande → rouge.
  // Sans lui, toute fiche dit `lenses: null` et SKILL-252 l'exclut.
  it('la commande de l’écrivain (dosages relus) porte `--lenses "<lentilles>"`, celle de `none` ne le porte pas', () => {
    const blocs = blocsBash(etape68(read(SDD_FILE)));
    expect(blocs.length, `${SDD_FILE} § 6.8 : les deux commandes de l'écrivain sont introuvables.`).toBe(2);
    expect(
      blocs[0].includes('--lenses "<lentilles>"'),
      `${SDD_FILE} § 6.8 : la commande de l'écrivain ne passe pas \`--lenses "<lentilles>"\`.`
    ).toBe(true);
    // D2 : « En dosage `none`, pas de drapeau (aucun relecteur) » — l'écrivain
    // le REFUSE en `none`.
    expect(
      blocs[1].includes('--lenses'),
      `${SDD_FILE} § 6.8 : la commande du dosage \`none\` passe \`--lenses\`, que l'écrivain refuse.`
    ).toBe(false);
  });

  // Cas 8, suite. La substitution dit d'où viennent les lentilles : celles
  // RÉELLEMENT données à l'Étape 6.3, dans l'ordre de lancement.
  // ⚠️ Mutation : retirer `<lentilles>` de la liste fermée des substitutions →
  // rouge.
  it('la liste des substitutions nomme `<lentilles>` et renvoie à l’Étape 6.3', () => {
    const section = platir(etape68(read(SDD_FILE)));
    expect(
      /`<lentilles>` \([^)]*réellement données[^)]*Étape 6\.3/.test(section),
      `${SDD_FILE} § 6.8 : la substitution \`<lentilles>\` ne dit pas qu'elle recopie ` +
        `les lentilles RÉELLEMENT données à l'Étape 6.3.`
    ).toBe(true);
  });

  // Cas 9. ⚠️ Mutation-témoin : retirer la phrase ⛔ → rouge. Sans elle,
  // l'orchestrateur devant « 2, 4 » ou une ligne absente choisirait un axe.
  it('§ 6.6 écrit la règle « Axe absent ou multiple → `—` / `axis: null` », « jamais » dans la même phrase', () => {
    const section = platir(etape66(read(SDD_FILE)));
    expect(
      /`\*\*Axe\*\*` absente[^.]*`—`[^.]*`axis: null`[^.]*⛔ jamais/.test(section),
      `${SDD_FILE} § 6.6 : la règle « ligne \`**Axe**\` absente ou multiple → \`—\` ` +
        `au registre, \`axis: null\` au fichier, ⛔ jamais un axe choisi » n'est plus ` +
        `écrite d'un seul tenant.`
    ).toBe(true);
  });

  // Cas 9, suite. ⚠️ Mutation-témoin : écrire `1` à `5` dans la prose → rouge.
  it('le domaine de l’axe écrit au § 6.6 égale `AXES` (lu de l’écrivain)', () => {
    const section = platir(etape66(read(SDD_FILE)));
    const m = /chiffre de `(\d+)` à `(\d+)`/.exec(section);
    expect(m, `${SDD_FILE} § 6.6 : le domaine de l'axe (« chiffre de \`1\` à \`4\` ») est introuvable.`).not.toBeNull();
    expect(
      [Number(m[1]), Number(m[2])],
      `${SDD_FILE} § 6.6 : le domaine de l'axe écrit (${m[1]} à ${m[2]}) diffère de AXES ` +
        `(${AXES.join(', ')}), que l'écrivain applique.`
    ).toEqual([AXES[0], AXES[AXES.length - 1]]);
  });
});
