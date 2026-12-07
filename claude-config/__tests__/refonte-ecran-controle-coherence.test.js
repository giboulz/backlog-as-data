// Cohérence du mode `--controle` de `/refonte-ecran` — SKILL-248
// (specs/skill-248.md, § Tests, cas C1 à C10).
//
// Nommé d'après son SUJET : le fichier d'étape `steps/refonte-ecran-controle.md`,
// que `commands/refonte-ecran.md` pointe et ne lit que quand le drapeau
// `--controle` est passé. C'est de la PROSE gardée par des locutions : chaque test
// documente en commentaire la mutation qui le fait rougir, comme les autres
// gardes du dépôt.
//
// ⛔ Les locutions sont cherchées sur le texte APLATI (`platir`) : la prose du
// dépôt est enroulée à la main, et un point d'enroulement ne doit pas faire
// rougir une assertion de contenu. Les chaînes attendues portent l'apostrophe
// typographique ’, celle de la commande et des fichiers de `steps/`.

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readNormalized, platir, extractSection, declaredTokens } from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const CONTROLE = 'steps/refonte-ecran-controle.md';

const brut = () => readNormalized(REPO_ROOT, CONTROLE);
const texte = () => platir(brut());

// Une section `## <titre>` du fichier, aplatie ; rouge EXPLICITE si elle manque (jamais
// une chaîne vide, qui passerait tous les `toContain`).
function section(titre) {
  const re = new RegExp(`^## ${titre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`);
  const s = extractSection(brut(), re);
  expect(s, `${CONTROLE} : section « ## ${titre} » introuvable.`).not.toBeNull();
  return platir(s);
}

describe('SKILL-248 — le fichier du mode --controle', () => {
  // Mutation : supprimer le fichier, ou retirer son paragraphe « Substitutions », ou
  // le placer après le premier `## ` → rouge.
  it('C1. le fichier existe, ouvre sur un titre et déclare ses substitutions en tête', () => {
    expect(fs.existsSync(path.join(REPO_ROOT, CONTROLE)), `${CONTROLE} est absent.`).toBe(true);
    const lignes = brut().split('\n');
    const premiere = lignes.find((l) => l.trim() !== '');
    expect(/^#\s+\S/.test(premiere ?? ''), `${CONTROLE} n’ouvre pas sur un titre (${premiere})`).toBe(true);
    const iPremierH2 = lignes.findIndex((l) => /^##\s/.test(l));
    expect(iPremierH2, `${CONTROLE} : aucune section « ## »`).toBeGreaterThan(-1);
    const enTete = lignes.slice(0, iPremierH2).join('\n');
    expect(/substitutions/i.test(enTete), `${CONTROLE} : les substitutions ne sont pas déclarées avant la première section`).toBe(true);
    const declares = declaredTokens(enTete);
    // Les trous propres au mode : la date de la trace contrôlée, l'adresse de la page livrée.
    for (const t of ['<AAAA-MM-JJ>', '<ADRESSE_LIVREE>']) {
      expect(declares.has(t), `${CONTROLE} ne déclare pas ${t} en tête`).toBe(true);
    }
    // Les autres renvoient à la commande : les trous des dossiers y sont déclarés aussi.
    for (const t of ['<ECRAN>', '<DATE>', '<DOSSIER_REVUE>', '<DOSSIER_ORCHESTRATION>', '<DOSSIER_TRACE>']) {
      expect(declares.has(t), `${CONTROLE} ne déclare pas ${t} en tête`).toBe(true);
    }
  });

  // Mutation : écrire `D:/` ou `Beorn` ou `deck-review` ou `Moxfield` ou `Archidekt` dans
  // le fichier → rouge (même garde que le cas 12 de la commande, qui exempte seulement
  // une ligne qui se déclare EXEMPLE : ici aucune).
  it('C2. le fichier est générique : aucun nom propre du projet d’origine', () => {
    const b = brut();
    for (const nom of ['D:/', 'Beorn', 'deck-review', 'Moxfield', 'Archidekt']) {
      expect(b.includes(nom), `${CONTROLE} contient « ${nom} »`).toBe(false);
    }
  });
});

describe('SKILL-248 — la question d’entrée du mode (D4)', () => {
  // Mutation : retirer « attends la réponse », ou le renvoi à § L’accès au site, ou
  // « à la date la plus grande » → rouge.
  it('C3. la trace à la date la plus grande, l’adresse d’après `url`, l’accès par renvoi, et l’attente de la réponse', () => {
    const s = section('Question d’entrée');
    expect(s).toContain('à la date la plus grande');
    expect(s).toContain('champ `url`');
    expect(s).toContain('configuration de la phase 0');
    expect(s).toContain('`steps/revue-commun.md`, § L’accès au site');
    expect(s).toContain('un état de session n’est jamais repris');
    expect(s).toContain('attends la réponse');
    expect(s).toContain('le seul arrêt du mode avant son rendu final');
  });

  // Finding 2 de la revue (SKILL-248) : une trace faite par le navigateur de l'utilisateur
  // n'a pas de configuration de phase 0 (`config.json` ne sert pas à cet accès) ; la seule
  // `config-maquette.json` a pour `url` le `file://` de la maquette. Mutation : retirer la
  // clause qui nomme `config-maquette.json`, ou celle qui renvoie à `parametres.md` → rouge.
  it('C3b. une trace sans configuration de phase 0 : l’adresse et les écrans se lisent dans `parametres.md`, jamais dans `config-maquette.json`', () => {
    const s = section('Question d’entrée');
    expect(s).toContain('`config-maquette.json`');
    expect(s).toContain('le `file://` de la maquette');
    expect(s).toContain('se lit alors dans `parametres.md` de la trace');
    expect(s).toContain('navigateur de l’utilisateur ne porte pas cette configuration');
  });

  // Mutation (une par arrêt) : retirer l'arrêt de la ligne « Ampleur : » → rouge ; retirer
  // « n’écrase rien » → rouge.
  it('C4. les cinq arrêts d’anomalie, chacun nommé, avant toute capture', () => {
    const s = section('Question d’entrée');
    expect(s, 'arrêt 1 : aucune trace de cet écran').toContain('aucune trace de cet écran');
    expect(s, 'arrêt 2 : une trace sans decisions.md').toContain('une trace sans `decisions.md`');
    expect(s, 'arrêt 3 : parametres.md sans ligne « Ampleur : »').toContain(
      'ne porte pas de ligne « Ampleur : »'
    );
    expect(s, 'arrêt 3 : la raison, une trace d’--audit').toContain('`--audit`');
    expect(s, 'arrêt 4 : la règle de l’écran absente').toContain('`<EMPLACEMENT_REGLES>/<ECRAN>.md`');
    expect(s, 'arrêt 5 : un dossier controle-<DATE>/ déjà présent').toContain('`controle-<DATE>/` déjà présent');
    expect(s, 'arrêt 5 : le mode n’écrase rien').toContain('n’écrase rien');
    expect(s).toContain('avant toute capture');
  });
});

// SKILL-272 (specs/skill-272.md, § Tests, cas neuf de `refonte-ecran-controle`, Portée 11) :
// une trace `--maquette` n'est pas une trace contrôlée.
describe('SKILL-272 — la trace contrôlée n’est jamais une trace `--maquette`', () => {
  // Mutation : retirer la clause de la question d'entrée → rouge.
  it('C4b. la question d’entrée exclut des traces contrôlées les dossiers dont le nom contient `-maquette-`', () => {
    const s = section('Question d’entrée');
    expect(s).toContain('un dossier dont le nom contient `-maquette-` n’est jamais une trace contrôlée');
  });
});

describe('SKILL-248 — le déroulé du mode (D5)', () => {
  // Mutation : retirer `<ECRAN>-controle`, ou le nom du script, ou `captures-livre/` → rouge.
  it('C5. dossiers par les blocs de la commande avec `<ECRAN>-controle` ; captures par le script, sortie `captures-livre/`', () => {
    const s = section('Le déroulé');
    expect(s).toContain('`<ECRAN>-controle`');
    expect(s).toContain('`commands/refonte-ecran.md`, § Les relecteurs');
    expect(s).toContain('`tools/refonte-ecran/captures.mjs`');
    expect(s).toContain('`<DOSSIER_REVUE>/captures-livre/`');
    expect(s).toContain('sortie absolue');
  });

  // Findings 1 et 2 de la revue (SKILL-248) : la configuration rejouée ne reprend jamais
  // l'`etatSession` de la trace (règle de reprise de `steps/revue-commun.md`), et une trace
  // sans configuration de phase 0 voit la sienne écrite d'après `parametres.md`.
  // Mutation : retirer la clause de l'`etatSession`, ou celle de `parametres.md` → rouge.
  it('C5b. la configuration rejouée sans l’`etatSession` de la trace ; écrite d’après `parametres.md` quand la trace n’en porte pas', () => {
    const s = section('Le déroulé');
    expect(s).toContain('L’`etatSession` de la trace n’est **jamais** repris');
    expect(s).toContain('le seul chemin que l’utilisateur désigne à la question d’entrée de ce contrôle');
    expect(s).toContain('s’écrit comme à la phase 0 de la commande, d’après `parametres.md`');
    expect(s).toContain('jamais d’après `config-maquette.json`');
  });

  // Mutation : retirer « Décisions du registre », ou ouvrir aux lignes ❌ → rouge.
  it('C6. `regles-et-choix.md` : décisions du registre (✅ seulement), objectif de l’écran, repères [C<n>]', () => {
    const s = section('Le déroulé');
    expect(s).toContain('`regles-et-choix.md`');
    expect(s).toContain('« Décisions du registre »');
    expect(s).toContain('les lignes ✅ du `decisions.md` de la trace');
    expect(s).toContain('ni ❌, ni 🔎, ni 🎫');
    expect(s).toContain('« Objectif de l’écran »');
    expect(s).toContain('`[C<n>]`');
  });

  // Mutation : remplacer « mot pour mot » par « reformulées » → rouge ; écrire le nom du
  // type d'agent générique → rouge.
  it('C7. deux relecteurs dans un seul message, rôles 3 et 7, profils et tâches mot pour mot, « la page livrée »', () => {
    const s = section('Le déroulé');
    expect(s).toContain('dans un seul message');
    expect(s).toContain('`steps/revue-commun.md`, § Le lancement des relecteurs');
    expect(s).toContain('rôle 3');
    expect(s).toContain('rôle 7');
    expect(s).toContain('recopié **mot pour mot** du `parametres.md` de la trace');
    expect(s).toContain('« la page livrée »');
    expect(s).toContain('Aucun autre rôle');
    expect(texte(), `${CONTROLE} nomme le type d’agent générique`).not.toContain('general-purpose');
  });
});

describe('SKILL-248 — ce que le mode rend (D6)', () => {
  // Mutation : retirer « fait foi », ou l'une des deux réserves, ou « Hypothèses » → rouge.
  it('C8. `controle.md` : écarts (la conformité fait foi, hors périmètre), tableau, hypothèses, deux réserves', () => {
    const s = section('Ce que le mode rend');
    expect(s).toContain('`controle.md`');
    expect(s).toContain('fait foi');
    expect(s).toContain('« hors périmètre »');
    expect(s).toContain('« Hypothèses »');
    expect(s).toContain('« absent de la trace »');
    expect(s).toContain('« Un écart entre deux passes de parcours peut venir de la passe, pas du design. »');
    expect(s).toContain('« La maquette et la page livrée ne portent pas les mêmes données. »');
  });
});

describe('SKILL-248 — la trace et le registre (D7), ce que le mode ne fait pas (D8)', () => {
  // Mutation : retirer `## Contrôles`, ou la forme « Contrôlé le » → rouge.
  it('C9. copie dans `controle-<DATE>/` de la trace ; ligne « Contrôlé le » sous `## Contrôles`', () => {
    const s = section('La trace et le registre');
    expect(s).toContain('`controle-<DATE>/`');
    expect(s).toContain('`## Contrôles`');
    expect(s).toContain('Contrôlé le <DATE> sur <ADRESSE_LIVREE> : <n> écart(s), dont <m> hors périmètre');
    expect(s).toContain('controle-<DATE>/controle.md');
    expect(s).toContain('la seule écriture du mode');
  });

  // Mutation : citer `steps/revue-communs.md` → rouge (chemin inexistant) ; retirer
  // « ne commite pas » → rouge.
  it('C10. le mode ne corrige rien, n’ouvre aucun ticket, ne commite pas ; chaque chemin cité existe', () => {
    const s = section('Ce que le mode ne fait pas');
    expect(s).toContain('ne corrige rien');
    expect(s).toContain('n’ouvre aucun ticket');
    expect(s).toContain('ne commite pas');
    const cites = new Set(
      [...brut().matchAll(/\b((?:steps|tools|commands)\/[A-Za-z0-9_./-]+\.(?:md|mjs|json|js))/g)].map((m) => m[1])
    );
    for (const attendu of [
      'steps/revue-commun.md',
      'steps/refonte-ecran-gabarits.md',
      'commands/refonte-ecran.md',
      'tools/refonte-ecran/captures.mjs',
    ]) {
      expect(cites.has(attendu), `${CONTROLE} ne cite pas ${attendu}`).toBe(true);
    }
    for (const c of cites) {
      expect(fs.existsSync(path.join(REPO_ROOT, c)), `${CONTROLE} cite ${c}, absent du dépôt`).toBe(true);
    }
  });
});
