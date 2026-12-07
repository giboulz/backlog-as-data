// Cohérence du mode `--maquette` de `/refonte-ecran` — SKILL-272
// (specs/skill-272.md, § Tests, cas Q1 à Q10).
//
// Nommé d'après son SUJET : le fichier d'étape `steps/refonte-ecran-maquette.md`, que
// `commands/refonte-ecran.md` pointe et ne lit que quand le drapeau `--maquette` est
// passé. C'est de la PROSE gardée par des locutions : chaque test documente en
// commentaire la mutation qui le fait rougir, comme les autres gardes du dépôt.
//
// ⛔ Les locutions sont cherchées sur le texte APLATI (`platir`) : la prose du dépôt est
// enroulée à la main, et un point d'enroulement ne doit pas faire rougir une assertion de
// contenu. Les chaînes attendues portent l'apostrophe typographique ’, celle de la
// commande et des fichiers de `steps/`.

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readNormalized, platir, extractSection, declaredTokens } from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const MAQUETTE = 'steps/refonte-ecran-maquette.md';

const brut = () => readNormalized(REPO_ROOT, MAQUETTE);

// Une section `## <titre>` du fichier, aplatie ; rouge EXPLICITE si elle manque (jamais une
// chaîne vide, qui passerait tous les `toContain`).
function section(titre) {
  const re = new RegExp(`^## ${titre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`);
  const s = extractSection(brut(), re);
  expect(s, `${MAQUETTE} : section « ## ${titre} » introuvable.`).not.toBeNull();
  return platir(s);
}

describe('SKILL-272 — le fichier du mode --maquette', () => {
  // Mutation : supprimer le fichier, ou retirer son paragraphe « Substitutions », ou le placer
  // après le premier `## `, ou retirer l'un des deux trous propres au mode → rouge.
  it('Q1. le fichier existe, ouvre sur un titre et déclare `<FICHIER_MAQUETTE>` et `<NOM_MAQUETTE>` en tête', () => {
    expect(fs.existsSync(path.join(REPO_ROOT, MAQUETTE)), `${MAQUETTE} est absent.`).toBe(true);
    const lignes = brut().split('\n');
    const premiere = lignes.find((l) => l.trim() !== '');
    expect(/^#\s+\S/.test(premiere ?? ''), `${MAQUETTE} n’ouvre pas sur un titre (${premiere})`).toBe(true);
    const iPremierH2 = lignes.findIndex((l) => /^##\s/.test(l));
    expect(iPremierH2, `${MAQUETTE} : aucune section « ## »`).toBeGreaterThan(-1);
    const enTete = lignes.slice(0, iPremierH2).join('\n');
    expect(
      /substitutions/i.test(enTete),
      `${MAQUETTE} : les substitutions ne sont pas déclarées avant la première section`
    ).toBe(true);
    const declares = declaredTokens(enTete);
    for (const t of ['<FICHIER_MAQUETTE>', '<NOM_MAQUETTE>']) {
      expect(declares.has(t), `${MAQUETTE} ne déclare pas ${t} en tête`).toBe(true);
    }
    // Les autres renvoient à la commande : les trous des dossiers y sont déclarés aussi.
    for (const t of ['<ECRAN>', '<DATE>', '<DOSSIER_REVUE>', '<DOSSIER_ORCHESTRATION>', '<DOSSIER_TRACE>']) {
      expect(declares.has(t), `${MAQUETTE} ne déclare pas ${t} en tête`).toBe(true);
    }
  });

  // Mutation : écrire `D:/`, `Beorn`, `deck-review`, `Moxfield`, `Archidekt` ou `whereismycard`
  // dans le fichier → rouge (même garde que le cas 12 de la commande, qui exempte seulement
  // une ligne qui se déclare EXEMPLE : ici aucune).
  it('Q2. le fichier est générique : aucun nom propre du projet d’origine', () => {
    const b = brut();
    for (const nom of ['D:/', 'Beorn', 'deck-review', 'Moxfield', 'Archidekt', 'whereismycard']) {
      expect(b.includes(nom), `${MAQUETTE} contient « ${nom} »`).toBe(false);
    }
  });
});

describe('SKILL-272 — la question d’entrée du mode', () => {
  // Mutation (une par champ) : retirer le périmètre jugé, `<FACTICE>`, les états à capturer, le
  // dossier des revues, les profils et tâches du rôle 7, la règle de l'écran, le préalable, ou
  // « attends la réponse » → rouge.
  it('Q3. la question d’entrée nomme le périmètre jugé, le factice, les états, le dossier, la fiche, la règle de l’écran, le préalable ; elle attend la réponse', () => {
    const s = section('Question d’entrée');
    expect(s).toContain('périmètre jugé');
    expect(s).toContain('neuf');
    expect(s).toContain('reproduit');
    expect(s).toContain('`<FACTICE>`');
    expect(s).toContain('états à capturer');
    expect(s).toContain('premier élément utile');
    expect(s).toContain('dossier des revues');
    expect(s).toContain('`<DOSSIER_TRACE>`');
    expect(s).toContain('fiche d’objectif');
    expect(s).toContain('ce qu’on sait de l’usage');
    expect(s).toContain('profils et tâches du rôle 7');
    expect(s).toContain('règle de l’écran');
    expect(s).toContain('existante');
    expect(s).toContain('à créer');
    expect(s).toContain('variante');
    expect(s).toContain('question ouverte');
    expect(s).toContain('`steps/revue-commun.md`, § La fiche d’objectif et l’usage');
    expect(s).toContain('`steps/revue-commun.md`, § Les écrans de référence');
    expect(s).toContain('attends la réponse');
  });

  // Mutation (une par arrêt) : retirer celui du préalable → rouge ; retirer celui de « aucun
  // relecteur » → rouge ; et de même pour chacun des quatre autres.
  it('Q4. les six arrêts d’anomalie, un par assertion', () => {
    const s = section('Question d’entrée');
    expect(s, 'arrêt 1 : la maquette absente du projet').toContain('`<FICHIER_MAQUETTE>` absent du projet');
    expect(s, 'arrêt 2 : la maquette non autonome').toContain('ressource relative');
    expect(s, 'arrêt 2 : le gabarit 5, « Autonome »').toContain('« Autonome »');
    expect(s, 'arrêt 3 : le préalable non confirmé').toContain('préalable non confirmé, ou démenti par la réponse');
    expect(s, 'arrêt 4 : aucun relecteur restant').toContain('aucun relecteur restant après les retraits');
    expect(s, 'arrêt 5 : le dossier déjà présent').toContain('`<DOSSIER_REVUE>` déjà présent');
    expect(s, 'arrêt 6 : l’agent inconnu').toContain('agent `relecteur-ecran` inconnu');
    expect(s, 'arrêt 6 : renvoi au lancement').toContain('`steps/revue-commun.md`, § Le lancement des relecteurs');
  });

  // Reprise de revue (finding 4) : `parametres.md` s'écrit APRÈS les arrêts d'anomalie qui se
  // constatent avant toute capture, sinon « sans rien créer » est faux (et, dossier déjà présent,
  // la trace d'une passe précédente serait écrasée).
  // Mutation : replacer l'écriture de `parametres.md` avant le paragraphe des arrêts → rouge ;
  // retirer « avant d’écrire quoi que ce soit » → rouge.
  it('Q4b. `parametres.md` s’écrit après les arrêts d’anomalie, jamais avant', () => {
    const s = section('Question d’entrée');
    const iArrets = s.indexOf('**Arrêts d’anomalie**');
    const iEcriture = s.indexOf('Écris les paramètres retenus dans `parametres.md`');
    expect(iArrets, 'les arrêts d’anomalie manquent').toBeGreaterThan(-1);
    expect(iEcriture, 'l’écriture de `parametres.md` manque').toBeGreaterThan(-1);
    expect(iArrets, 'l’écriture de `parametres.md` précède les arrêts d’anomalie').toBeLessThan(iEcriture);
    expect(s).toContain('avant toute capture et avant d’écrire quoi que ce soit');
  });

  // Mutation : retirer « § Les règles » de la liste des renvois → rouge (la commande dit que le
  // mode le cite : § Mode --maquette).
  it('Q4c. la liste des renvois cite § Les règles, comme la commande le promet', () => {
    const s = section('Ce que le mode réutilise');
    expect(s).toContain('§ Les règles');
    // La commande et le fichier d'étape disent la même chose.
    const c = platir(readNormalized(REPO_ROOT, 'commands/refonte-ecran.md'));
    expect(c).toContain('§ Les règles ;');
  });

  // Mutation : retirer le jeu par défaut, ou l'un des trois rôles → rouge ; le lancement ne
  // renvoie plus à `steps/revue-commun.md` → rouge ; écrire `general-purpose` → rouge.
  it('Q6. les relecteurs par défaut sont les rôles 3, 7 et 8 ; le lancement renvoie à `steps/revue-commun.md` ; aucun `general-purpose`', () => {
    const e = section('Question d’entrée');
    expect(e).toContain('conformité (rôle 3), parcours (rôle 7), accessibilité (rôle 8)');
    expect(e).toContain('un seul relecteur');
    expect(e).toContain('le rôle 1');
    const d = section('Le déroulé');
    expect(d).toContain('`steps/revue-commun.md`, § Le lancement des relecteurs');
    expect(d).toContain('dans un seul message');
    expect(d).toContain('`steps/revue-commun.md`, § La fiabilité des constats');
    expect(brut().includes('general-purpose'), `${MAQUETTE} contient « general-purpose »`).toBe(false);
  });
});

describe('SKILL-272 — le déroulé du mode', () => {
  // Finding 3 : le gabarit 2 fixe le prompt d'un relecteur — « le socle commun, puis la
  // consigne de son rôle » ; « consigne seule » se lisait « sans socle », donc sans le brief.
  // Mutation : réécrire « reçoit sa consigne seule » → rouge ; retirer le socle → rouge.
  it('Q6b. le rôle 8 reçoit le socle commun puis sa consigne : « consigne seule » est proscrit', () => {
    const s = section('Le déroulé');
    expect(s).not.toContain('consigne seule');
    expect(s).toContain('Le rôle 8 reçoit le socle commun, puis sa consigne');
    expect(s).toContain('`regles-et-choix.md`');
  });

  // Finding 5 : « chaque section omise est nommée dans le fichier d'étape » (Portée 3) ; le
  // gabarit 3 exige « Impression contre personnalité » dès qu'une règle de marque est retenue,
  // avec les réponses de R1 ET R2 — or R2 n'est jamais proposé en `--maquette`.
  // Mutation : retirer « Impression contre personnalité » des sections omises → rouge.
  it('Q6c. la synthèse nomme « Impression contre personnalité » parmi les sections omises, avec son motif', () => {
    const s = section('Le déroulé');
    expect(s).toContain('« Impression contre personnalité »');
    expect(s).toMatch(/« Impression contre personnalité »[^;.]*rôle 2/);
    for (const omise of ['« Avant / après »', '« À protéger »', '« Objectif lu à l’aveugle contre fiche »']) {
      expect(s, `section omise non nommée : ${omise}`).toContain(omise);
    }
  });

  // Mutation : retirer `<ECRAN>-maquette-<NOM_MAQUETTE>`, ou la copie dans `<DOSSIER_REVUE>`, ou
  // le nom du script, ou `file://`, ou `captures-maquette/` → rouge.
  it('Q5. dossiers par les blocs de la commande avec `<ECRAN>-maquette-<NOM_MAQUETTE>` ; copie de la maquette ; captures par le script, en `file://`', () => {
    const s = section('Le déroulé');
    expect(s).toContain('`<ECRAN>-maquette-<NOM_MAQUETTE>`');
    expect(s).toContain('`commands/refonte-ecran.md`, § Les relecteurs');
    expect(s).toContain('copiée dans `<DOSSIER_REVUE>`');
    expect(s).toContain('ne lisent qu’elle');
    expect(s).toContain('`tools/refonte-ecran/captures.mjs`');
    expect(s).toContain('`file://`');
    expect(s).toContain('`<DOSSIER_REVUE>/captures-maquette/`');
    expect(s).toContain('sortie absolue');
  });

  // Mutation : retirer « signale si le neuf les répète » → rouge ; retirer la section → rouge ;
  // donner un repère `[C<n>]` à la section → rouge (la phrase qui le dit manque).
  it('Q5b. `regles-et-choix.md` porte la section des parties reproduites et sa ligne, mot pour mot', () => {
    const s = section('Le déroulé');
    expect(s).toContain('« Parties reproduites de l’existant »');
    expect(s).toContain('« ces parties existent déjà dans le produit : signale si le neuf les répète »');
    expect(s).toContain('ne prend pas de repère');
    expect(s).toContain('`[C<n>]`');
    expect(s).toContain('« Objectif de l’écran »');
  });

  // Mutation : faire passer les `important` avec les mineurs → rouge ; retirer « hors périmètre »
  // → rouge ; retirer « en un seul message » → rouge.
  it('Q7. le tri : `bloquant` et `important` un par message, `mineur` en un seul message, « hors périmètre »', () => {
    const s = section('Le tri');
    expect(s).toMatch(/groupes `bloquant` et `important`[^.]*un par message/);
    expect(s).toMatch(/groupes `mineur`[^.]*en un seul message/);
    expect(s).not.toMatch(/groupes `important` et `mineur`/);
    expect(s).toContain('« hors périmètre »');
    expect(s).toContain('`commands/refonte-ecran.md`, § Phase 4');
  });

  // Mutation : retirer « les décisions en vigueur », « aucun principe numéroté », la section
  // « Mineurs passés ensemble » ou les candidats du récap → rouge ; autoriser la règle de
  // famille → rouge.
  it('Q8. la fin : décisions dans la règle de l’écran, créée au besoin ; aucun principe ; « Mineurs passés ensemble » ; candidats au récap', () => {
    const s = section('La fin');
    expect(s).toContain('« les décisions en vigueur »');
    expect(s).toContain('`<EMPLACEMENT_REGLES>/<ECRAN>.md`');
    expect(s).toContain('`paths:`');
    expect(s).toContain('validés');
    expect(s).toContain('aucun principe numéroté');
    expect(s).toContain('ni la règle de famille, du site ou de la marque');
    expect(s).not.toMatch(/(écrit|écrire|écrivent)[^.]*dans la règle de (la )?famille/);
    expect(s).toContain('« Mineurs passés ensemble »');
    expect(s).toContain('candidat');
    expect(s).toContain('`/axes-site --relire`');
    expect(s).toContain('gabarit 4');
  });

  // Mutation : retirer le nom du dossier de trace, ou la clause « sans `synthese-existant.md` »,
  // « `retours/existant/` » ou « `acquis-phase-1/` » → rouge.
  it('Q9. la trace `<DOSSIER_TRACE>/<ECRAN>-maquette-<NOM_MAQUETTE>-<DATE>/`, sans `synthese-existant.md` ni `acquis-phase-1/`', () => {
    const s = section('La trace');
    expect(s).toContain('`<DOSSIER_TRACE>/<ECRAN>-maquette-<NOM_MAQUETTE>-<DATE>/`');
    expect(s).toContain('`commands/refonte-ecran.md`, § Trace dans le dépôt');
    expect(s).toContain('sans `synthese-existant.md`, `retours/existant/` ni `acquis-phase-1/`');
  });

  // Mutation : citer `steps/revue-communs.md` → rouge (chemin inexistant) ; retirer « ne commite
  // pas », « n’ouvre aucun ticket » ou « ne relit pas la prod » → rouge.
  it('Q10. le mode ne relit pas la prod, n’ouvre aucun ticket, ne commite pas ; chaque chemin cité existe', () => {
    const s = section('Ce que le mode ne fait pas');
    expect(s).toContain('ne relit pas la prod');
    expect(s).toContain('n’ouvre aucun ticket');
    expect(s).toContain('ne commite pas');
    expect(s).toContain('n’écrit aucun principe');
    expect(s).toContain('ni de trace contrôlée à `--controle`');
    const cites = new Set(
      [...brut().matchAll(/\b((?:steps|tools|commands)\/[A-Za-z0-9_./-]+\.(?:md|mjs|json|js))/g)].map((m) => m[1])
    );
    for (const attendu of [
      'steps/revue-commun.md',
      'steps/refonte-ecran-gabarits.md',
      'commands/refonte-ecran.md',
      'tools/refonte-ecran/captures.mjs',
    ]) {
      expect(cites.has(attendu), `${MAQUETTE} ne cite pas ${attendu}`).toBe(true);
    }
    for (const c of cites) {
      expect(fs.existsSync(path.join(REPO_ROOT, c)), `${MAQUETTE} cite ${c}, absent du dépôt`).toBe(true);
    }
  });
});
