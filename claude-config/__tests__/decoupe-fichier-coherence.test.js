// SKILL-127 — La règle « Fichier > 800 lignes à découper avant d'y ajouter »
// (CLAUDE.md, § Règles de test) a été supprimée par décision utilisateur le
// 2026-08-01 (`projects/…/memory/feedback_800_line_rule_removed.md`, hors
// dépôt car `projects/` est gitignoré) mais n'a jamais été répercutée dans
// `CLAUDE.md` : le texte du seuil y a survécu six semaines de plus, jusqu'à ce
// que la gate `deep` de SKILL-121 le cite pour ouvrir une escalade E1 sur un
// module de 953 lignes qui revient en un SEUL appel `Read`, complet — la
// preuve que « navigue mal au-delà de 800 lignes » est faux (specs/skill-127.md,
// § Problème). Ce fichier est la garde qui a manqué pendant toute la vie de la
// règle : sans lui, la prose de `CLAUDE.md` n'est tenue par rien.
//
// Convention du dépôt : chaque `it` porte en commentaire la mutation-témoin
// qui doit le faire rougir.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { readNormalized, extractSection, echapperPourRegExp } from './helpers/prompt-blocks.js';
import { estBandeauDe, texteBandeau as texteBandeauSupersession } from './helpers/bandeau-supersession.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const CLAUDE_FILE = 'CLAUDE.md';

// Échappe une ligne littérale pour l'utiliser comme RegExp exacte — PROMU au
// troisième appelant réel dans `./helpers/prompt-blocks.js` (SKILL-131) : ne
// plus recopier localement, cf. son en-tête.
const echapper = echapperPourRegExp;

// Un titre de section est cherché EN DÉBUT DE LIGNE, `^##\s` (niveau `##`
// STRICT, pas `###`) — sinon la borne « la plus proche AVANT `## Migrations
// Drizzle` » attraperait un `###` au lieu du `##` qui nous intéresse.
function ligneDeTitrePrecedente(lignes, avantIdx) {
  for (let i = avantIdx - 1; i >= 0; i--) {
    if (/^##\s/.test(lignes[i])) return { idx: i, texte: lignes[i] };
  }
  return null;
}

// « Aucun entier » est la substance de l'invariant (D1/§ Tests de
// specs/skill-127.md) : la règle réécrite ne porte AUCUN seuil chiffré, quelle
// que soit sa forme littérale (« 100 » comme « 40 Ko »). Exemptés AVANT le
// comptage, par construction (ils ne sont pas des seuils) : une date
// `AAAA-MM-JJ` (la provenance du constat, § Portée) et un identifiant
// `SKILL-NN` (la même provenance) — sans quoi la date ou le ticket qui
// doivent OBLIGATOIREMENT figurer dans la section feraient rougir ce test à
// eux seuls, ce qui n'est pas ce qu'il vérifie.
function sansDatesNiTickets(texte) {
  return texte.replace(/\b\d{4}-\d{2}-\d{2}\b/g, '').replace(/SKILL-\d+/g, '');
}

// ⚠️ fix findings (revue SKILL-127) : un seuil de « ≥ 100 » ne voit pas un
// seuil exprimé en unité (« 40 Ko », « 8 Ko », « au-delà de 50 Ko ») — la
// forme même prise par la PREMIÈRE rédaction de ce ticket, que D1/§ Challenge
// documente. D1 est sans ambiguïté : « aucun nombre » (ni lignes, ni octets,
// ni tokens), pas seulement aucun nombre à trois chiffres. Après exemption des
// deux provenances légitimes (date, ticket), tout entier restant — quelle que
// soit sa valeur — est donc un seuil chiffré réintroduit.
function contientUnSeuilChiffre(texte) {
  const nombres = sansDatesNiTickets(texte).match(/\d+/g) || [];
  return nombres.length > 0;
}

describe("SKILL-127 — CLAUDE.md : la raison fausse du seuil a disparu", () => {
  const raw = readNormalized(REPO_ROOT, CLAUDE_FILE);

  // ⚠️ Mutation-témoin : restaurer la section d'origine (« seuil ergonomique
  // pour l'agent […] navigue mal au-delà de 800 (offset/limit ciblés, repères
  // perdus) ») → rouge.
  it('ne contient plus « navigue mal »', () => {
    expect(raw.includes('navigue mal')).toBe(false);
  });

  it('ne contient plus « repères perdus »', () => {
    expect(raw.includes('repères perdus')).toBe(false);
  });

  it('ne contient plus « 800 lignes »', () => {
    expect(raw.includes('800 lignes')).toBe(false);
  });
});

// Ancre partagée entre les 2ᵉ et 3ᵉ `describe` — fix finding (revue
// SKILL-127) : deux littéraux identiques auraient pu diverger sous une
// correction qui n'en toucherait qu'un.
const MIGRATIONS_HEADING = '## Migrations Drizzle (tout projet utilisant Drizzle)';

describe('SKILL-127 — CLAUDE.md : placement de la section (D4)', () => {
  const raw = readNormalized(REPO_ROOT, CLAUDE_FILE);
  const lignes = raw.split('\n');

  const ENV_HEADING = "### Environnement de test — `node_modules`, vérifier avant de présumer";
  const REGLES_TEST_HEADING = '## Règles de test (non-négociables)';

  const envIdx = lignes.findIndex((l) => l === ENV_HEADING);
  const migrationsIdx = lignes.findIndex((l) => l === MIGRATIONS_HEADING);

  // Garde de la garde : si ces deux ancres, INCHANGÉES par ce ticket,
  // disparaissent, la batterie entière perd son repère — signaler
  // explicitement plutôt que de laisser les tests suivants échouer sur un
  // `idx === -1` muet.
  it('les deux ancres de bornage (inchangées par ce ticket) existent toujours', () => {
    expect(envIdx, `${CLAUDE_FILE} : ancre "${ENV_HEADING}" introuvable.`).toBeGreaterThanOrEqual(0);
    expect(
      migrationsIdx,
      `${CLAUDE_FILE} : ancre "${MIGRATIONS_HEADING}" introuvable.`
    ).toBeGreaterThanOrEqual(0);
  });

  const titre = ligneDeTitrePrecedente(lignes, migrationsIdx);

  // ⚠️ Mutation-témoin (le cœur de D4) : laisser la section en `###` à sa
  // place d'origine, SOUS `## Règles de test (non-négociables)`, entre
  // `### Routes API` et `### Environnement de test` → rouge. Sans réécriture,
  // le `##` le plus proche AVANT `## Migrations Drizzle` reste
  // `## Règles de test (non-négociables)` lui-même : ce test le détecte.
  it('un `##` distinct de `## Règles de test (non-négociables)` précède `## Migrations Drizzle`', () => {
    expect(titre, `${CLAUDE_FILE} : aucun titre "## " trouvé avant "${MIGRATIONS_HEADING}".`).not.toBeNull();
    expect(
      titre.texte,
      `${CLAUDE_FILE} : le titre "## " précédant "${MIGRATIONS_HEADING}" est encore ` +
        `"${REGLES_TEST_HEADING}" — la section de découpe n'a pas été promue en "## " ` +
        `distinct (D4).`
    ).not.toBe(REGLES_TEST_HEADING);
  });

  it('cette section est bien placée APRÈS `### Environnement de test`', () => {
    expect(titre.idx).toBeGreaterThan(envIdx);
  });

  // ⚠️ Mutation-témoin : retirer le nombre dans le titre ne suffit pas à
  // vérifier ceci — CE test vérifie spécifiquement que le TITRE (et non le
  // corps) ne porte aucun chiffre. Écrire un titre du type
  // « Découper un fichier de plus de 40 Ko » → rouge.
  it('le titre de la section ne porte aucun chiffre', () => {
    expect(/\d/.test(titre.texte)).toBe(false);
  });

  // Les trois `###` du bloc « Règles de test » restent intacts : la
  // promotion ne doit rien casser autour d'elle.
  it('les trois `###` de `## Règles de test (non-négociables)` sont intacts', () => {
    const sousTitresAttendus = [
      '### lib/ et db/repo/ — test obligatoire dans le même commit',
      '### Routes API — test unitaire obligatoire',
      ENV_HEADING,
    ];
    for (const st of sousTitresAttendus) {
      expect(lignes.includes(st), `${CLAUDE_FILE} : sous-titre manquant : "${st}".`).toBe(true);
    }
  });
});

describe('SKILL-127 — CLAUDE.md : contenu de la section réécrite', () => {
  const raw = readNormalized(REPO_ROOT, CLAUDE_FILE);
  const lignes = raw.split('\n');
  const migrationsIdx = lignes.findIndex((l) => l === MIGRATIONS_HEADING);
  const titre = ligneDeTitrePrecedente(lignes, migrationsIdx);
  // fix finding (revue SKILL-127) : `titre` peut être `null` (ancre bougée ou
  // renommée) — dérférencer `titre.texte` ICI, dans le corps du `describe`,
  // jetterait un `TypeError` synchrone qui tuerait la COLLECTE de tout le
  // fichier (les 2e et 1er `describe` inclus), au lieu de faire simplement
  // rougir les `it` de CE bloc. Le calcul de `headingRe`/`corps` est donc
  // gardé, et le premier `it` signale explicitement l'ancre manquante.
  const headingRe = titre ? new RegExp('^' + echapper(titre.texte) + '\\s*$') : null;
  const corps = headingRe ? extractSection(raw, headingRe) : null;

  it('le titre de la section (ancre D4) a été trouvé avant `## Migrations Drizzle`', () => {
    expect(
      titre,
      `${CLAUDE_FILE} : aucun titre "## " trouvé avant "${MIGRATIONS_HEADING}" — la garde de ` +
        `placement (D4) a-t-elle été déplacée ou renommée ?`
    ).not.toBeNull();
  });

  it('extractSection isole bien un corps non nul pour ce titre', () => {
    expect(
      corps,
      `${CLAUDE_FILE} : section "${titre && titre.texte}" introuvable via extractSection.`
    ).not.toBeNull();
  });

  // ⚠️ C'est l'assertion CENTRALE du ticket (D1) : sans elle, un futur
  // rédacteur réintroduit un seuil « pour être concret » et la décision du
  // 1ᵉʳ août se reperd. Mutation-témoin : écrire, dans le corps, « au-delà de
  // 40 Ko » (la forme prise par la PREMIÈRE rédaction de ce ticket,
  // specs/skill-127.md § Challenge) → rouge — tout comme « 40 960 octets »,
  // « au-delà de 8 Ko » ou toute autre forme portant un entier. La date de
  // constat et le ticket de provenance, seuls chiffres légitimes de la
  // section, sont exemptés par construction (`sansDatesNiTickets`) et ne
  // peuvent donc pas faire passer ce test au vert à tort.
  it('la section ne porte aucun entier, quelle que soit sa valeur (aucun seuil chiffré)', () => {
    expect(
      contientUnSeuilChiffre(corps),
      `${CLAUDE_FILE} : la section "${titre.texte}" contient un entier — ` +
        `un seuil chiffré a été réintroduit, ce que D1 de specs/skill-127.md interdit.`
    ).toBe(false);
  });

  // ⚠️ Mutation-témoin : retirer toute mention de troncature du corps → rouge.
  it('elle nomme la troncature d\'une lecture intégrale comme la contrainte réelle', () => {
    expect(/tronqu/.test(corps)).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer la mention du message/avertissement de
  // l'outil → rouge.
  it("elle renvoie au message de l'outil comme signal, pas à un seuil", () => {
    expect(/message|avertissement|prévien/.test(corps)).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer « jugement » du corps → rouge.
  it("elle prescrit le jugement de l'agent", () => {
    expect(/jugement/.test(corps)).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer l'un des deux ⛔ → rouge.
  it('elle porte les deux interdits opératoires (D3)', () => {
    const interdits = corps.split('⛔').length - 1;
    expect(
      interdits,
      `${CLAUDE_FILE} : ${interdits} occurrence(s) de "⛔" dans la section, deux attendues ` +
        `(pas de ticket "fichier > N lignes" par automatisme, pas de finding de revue obligatoire).`
    ).toBeGreaterThanOrEqual(2);
  });

  it('elle porte le premier interdit : pas de ticket par automatisme', () => {
    expect(/automatisme/.test(corps)).toBe(true);
  });

  it('elle porte le second interdit : pas de finding de revue obligatoire', () => {
    expect(/obligatoire/.test(corps)).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer la réserve → rouge.
  it('elle conserve la réserve « ne pas découper prématurément »', () => {
    expect(/prématuré/.test(corps)).toBe(true);
  });

  // ⚠️ Mutation-témoin : retirer la date de constat → rouge.
  it('elle porte une date de constat', () => {
    expect(/\b\d{4}-\d{2}-\d{2}\b/.test(corps)).toBe(true);
  });
});

describe('SKILL-127 — specs/skill-121.md : le bandeau de supersession (D6)', () => {
  const SKILL121_FILE = 'specs/skill-121.md';
  const raw = readNormalized(REPO_ROOT, SKILL121_FILE);
  const corpsD4 = extractSection(
    raw,
    /^### D4 — Le témoin est câblé dans `\/send`, best-effort, \*\*et il remonte\*\*\s*$/
  );

  it('extractSection isole bien le corps de `### D4`', () => {
    expect(corpsD4, `${SKILL121_FILE} : section "### D4" introuvable.`).not.toBeNull();
  });

  // ⚠️ Mutation-témoin : retirer le bandeau de `### D4` → rouge.
  it('la première ligne non vide de `### D4` est le bandeau `> ⚠️ **Supersédé par SKILL-127**`', () => {
    const premiereLigneNonVide = corpsD4
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.length > 0);
    expect(
      premiereLigneNonVide && estBandeauDe(premiereLigneNonVide, 'SKILL-127'),
      `${SKILL121_FILE} : la première ligne non vide de "### D4" est ` +
        `${JSON.stringify(premiereLigneNonVide)}, pas de la forme blockquote attendue ` +
        `« > ⚠️ **Supersédé par SKILL-127** ».`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : réduire le bandeau à sa seule première ligne, sans
  // nommer ce qui NE bouge pas (la décision `/send` vs `/sdd-run-ticket`) →
  // rouge. Sans cette clause, le bandeau se lit comme une rétractation pure
  // de D4 au lieu d'un simple changement d'appui (D6).
  it('le bandeau nomme ce qui ne bouge pas, pas seulement ce qui périme', () => {
    const toutesLesLignes = corpsD4.split('\n');
    const debutBandeau = toutesLesLignes.findIndex((l) => l.includes(texteBandeauSupersession('SKILL-127')));
    expect(debutBandeau, `${SKILL121_FILE} : bandeau "Supersédé par SKILL-127" introuvable.`).toBeGreaterThanOrEqual(0);
    // Le bandeau est un paragraphe blockquote de plusieurs lignes (`>` en
    // tête) : la clause « ne bouge pas » peut tomber sur n'importe laquelle,
    // pas nécessairement celle qui nomme le ticket.
    const paragrapheBandeau = [];
    for (let i = debutBandeau; i < toutesLesLignes.length; i++) {
      if (!toutesLesLignes[i].trim().startsWith('>')) break;
      paragrapheBandeau.push(toutesLesLignes[i]);
    }
    const texteBandeau = paragrapheBandeau
      .map((l) => l.trim().replace(/^>\s*/, ''))
      .join(' ');
    expect(
      /ne bouge pas/.test(texteBandeau),
      `${SKILL121_FILE} : le bandeau ne dit pas explicitement ce qui NE bouge pas.`
    ).toBe(true);
  });

  it('le bandeau est en blockquote (chaque ligne commence par `>`)', () => {
    // fix finding (revue SKILL-127) : filtrer les lignes vides AVANT de
    // `slice(0, 3)` contrôlait « les 3 premières lignes non vides », pas « les
    // lignes du paragraphe-bandeau avant la première ligne vide » que le
    // commentaire annonçait — deux ensembles différents dans les deux sens
    // (un bandeau de 2 lignes laisse fuiter la prose qui suit ; un bandeau de
    // 4 lignes, comme celui réellement livré en specs/skill-121.md § D4,
    // laisse sa 4ᵉ ligne hors contrôle). On avance donc d'abord au-delà des
    // lignes vides de tête, puis on prend le paragraphe jusqu'à la PROCHAINE
    // ligne vide — sans borne arbitraire sur le nombre de lignes.
    const toutesLesLignes = corpsD4.split('\n');
    let i = 0;
    while (i < toutesLesLignes.length && toutesLesLignes[i].trim() === '') i++;
    const ligneBandeau = [];
    for (; i < toutesLesLignes.length; i++) {
      if (toutesLesLignes[i].trim() === '') break;
      ligneBandeau.push(toutesLesLignes[i]);
    }
    expect(
      ligneBandeau.length,
      `${SKILL121_FILE} : aucun paragraphe-bandeau trouvé en tête de "### D4".`
    ).toBeGreaterThan(0);
    for (const l of ligneBandeau) {
      expect(l.trim().startsWith('>'), `${SKILL121_FILE} : ligne hors blockquote dans le bandeau : ${JSON.stringify(l)}.`).toBe(true);
    }
  });
});
