// Cohérence du socle commun des revues d'écran — SKILL-242
// (specs/skill-242.md, § Tests, cas C1 à C8).
//
// Nommé d'après son SUJET : `steps/revue-commun.md`, le fichier d'étape que lisent
// les deux commandes de revue d'écran (`commands/refonte-ecran.md` et le mode
// fondations de `commands/axes-site.md`) pour ce qu'elles partagent : la barrière
// des relecteurs vierges, leur lancement, l'accès au site, les écrans de référence.
// C'est de la PROSE gardée par des locutions : chaque test documente en commentaire
// la mutation qui le fait rougir, comme les autres gardes du dépôt.
//
// ⛔ Les locutions sont cherchées sur le texte APLATI (`platir`) : la prose du dépôt
// est enroulée à la main. Les assertions de STRUCTURE (titres, lignes) lisent le
// texte brut.

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  readNormalized,
  platir,
  extractSection,
  bashBlockContaining,
  declaredTokens,
} from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');

const COMMUN = 'steps/revue-commun.md';
const REFONTE = 'commands/refonte-ecran.md';
const AXES = 'commands/axes-site.md';
const COMMANDES = [REFONTE, AXES];

// Les titres, dans l'ordre, avec l'apostrophe typographique ’ des commandes
// (jamais la droite : C3 résout les renvois contre ces chaînes EXACTES). SKILL-243
// ajoute le cinquième : une commande qui renvoie à la fiche d'objectif nomme un titre
// du fichier commun, et C3 ne connaît que cette liste.
const TITRES = [
  'La barrière des relecteurs vierges',
  'Le lancement des relecteurs',
  'L’accès au site',
  'Les écrans de référence',
  'La fiche d’objectif et l’usage',
  // SKILL-244 : le sixième, en dernière position — les commandes le citent aux étapes de synthèse.
  'La fiabilité des constats',
];

const communBrut = () => readNormalized(REPO_ROOT, COMMUN);
const communPlat = () => platir(communBrut());
const brut = (rel) => readNormalized(REPO_ROOT, rel);

// Les titres `## ` du fichier, dans l'ordre. Un titre dans un bloc ``` n'en est pas un.
function titresDeuxDièses(raw) {
  const out = [];
  let dansBloc = false;
  for (const l of raw.split('\n')) {
    if (/^```/.test(l.trim())) dansBloc = !dansBloc;
    if (dansBloc) continue;
    const m = /^##\s+(.+?)\s*$/.exec(l);
    if (m) out.push(m[1]);
  }
  return out;
}

// `sousSuite(a, b)` : les éléments de `a` figurent dans `b`, dans cet ordre (pas
// nécessairement contigus).
function sousSuite(a, b) {
  let i = 0;
  for (const x of b) if (i < a.length && x === a[i]) i++;
  return i === a.length;
}

describe('SKILL-242 — le fichier commun porte les quatre sections (Portée 1)', () => {
  // Mutation : renommer un titre (« La barrière » → « La barriere ») → rouge.
  // ⚠️ SOUS-SUITE des titres du fichier, jamais égalité de liste : SKILL-243 et
  // SKILL-244 y ajoutent des sections.
  it('C1. steps/revue-commun.md existe et porte les titres `##` de TITRES, dans l’ordre, chacun ouvert par « Cette section est le domicile de »', () => {
    expect(fs.existsSync(path.join(REPO_ROOT, COMMUN)), `${COMMUN} est absent.`).toBe(true);
    const raw = communBrut();
    const titres = titresDeuxDièses(raw);
    expect(
      sousSuite(TITRES, titres),
      `${COMMUN} : les titres ${JSON.stringify(TITRES)} ne figurent pas dans cet ordre parmi ${JSON.stringify(titres)}`
    ).toBe(true);
    for (const t of TITRES) {
      const corps = extractSection(raw, new RegExp(`^## ${t}\\s*$`));
      expect(corps, `${COMMUN} : section « ${t} » introuvable`).not.toBeNull();
      expect(
        platir(corps).trim().startsWith('Cette section est le domicile de'),
        `${COMMUN} : la section « ${t} » ne s’ouvre pas par « Cette section est le domicile de »`
      ).toBe(true);
    }
  });
});

describe('SKILL-242 — chaque commande résout et cite le fichier commun (D1, Portée 2 et 3)', () => {
  // Mutation : retirer la ligne de résolution de l'une des deux commandes → rouge.
  for (const cmd of COMMANDES) {
    it(`C2. ${cmd} porte un bloc bash qui résout 'steps','revue-commun.md' par homedir()`, () => {
      const bloc = bashBlockContaining(brut(cmd), "'steps','revue-commun.md'");
      expect(bloc, `${cmd} : aucun bloc bash ne résout steps/revue-commun.md`).not.toBeNull();
      expect(bloc).toContain('homedir()');
      expect(bloc).toContain("'.claude'");
    });
  }

  // Les renvois : « `steps/revue-commun.md`, § <titre> » (un ou plusieurs « § », liés
  // par « et »). Pour chaque occurrence du chemin, la tranche qui suit jusqu'à la
  // première ponctuation `. ; : )` est découpée sur « § » : chaque morceau doit
  // COMMENCER par un titre du fichier commun, suivi d'une frontière.
  function renvois(raw) {
    const t = platir(raw);
    const out = [];
    const ancre = '`steps/revue-commun.md`';
    let from = 0;
    for (;;) {
      const i = t.indexOf(ancre, from);
      if (i === -1) break;
      from = i + ancre.length;
      const reste = t.slice(from);
      const fin = reste.search(/[.;:)]/);
      const tranche = fin === -1 ? reste : reste.slice(0, fin);
      const parties = tranche.split('§ ').slice(1);
      for (const p of parties) out.push(p.trim());
    }
    return out;
  }

  // Mutation : renvoyer à « § Les écrans » au lieu de « § Les écrans de référence » → rouge.
  for (const cmd of COMMANDES) {
    it(`C3. chaque renvoi \`steps/revue-commun.md\`, § <titre> de ${cmd} nomme un titre qui existe dans le fichier commun`, () => {
      const cites = renvois(brut(cmd));
      expect(cites.length, `${cmd} : aucun renvoi « \`steps/revue-commun.md\`, § <titre> »`).toBeGreaterThan(0);
      for (const c of cites) {
        const t = TITRES.find((titre) => c.startsWith(titre) && /^(\s|,|$)/.test(c.slice(titre.length)));
        expect(t, `${cmd} : le renvoi « § ${c} » ne nomme aucun titre de ${COMMUN}`).toBeDefined();
      }
    });
  }

  // C8 — Mutation : retirer le fichier commun de cette phrase dans l'une → rouge.
  // La phrase est celle qui nomme aussi le fichier des gabarits : de « Lis » à
  // « ; reviens », sans point-virgule entre les deux.
  for (const cmd of COMMANDES) {
    it(`C8. ${cmd} dit lire le fichier commun en entier, une fois, à la question d’entrée`, () => {
      const t = platir(brut(cmd));
      const phrases = [...t.matchAll(/Lis [^;]*?gabarits[^;]*; reviens[^.]*\./g)].map((m) => m[0]);
      expect(phrases.length, `${cmd} : la phrase « Lis … gabarits … ; reviens … » est introuvable`).toBe(1);
      const p = phrases[0];
      expect(p, `${cmd} : la phrase de lecture ne nomme pas ${COMMUN}`).toContain('`steps/revue-commun.md`');
      expect(p).toContain('en entier');
      expect(p).toMatch(/une (seule )?fois/);
      expect(p).toContain('question d’entrée');
    });
  }
});

describe('SKILL-242 — aucune commande ne renvoie plus à l’autre pour les quatre sujets (D1, D2)', () => {
  // Mutations : remettre « Elle reprend celle de `/refonte-ecran` » ; ou écrire
  // « la barrière des relecteurs vierges » dans la phrase « Le mode réutilise » → rouge.
  it('C4a. commands/axes-site.md ne renvoie plus à `/refonte-ecran`, § Question d’entrée, ni à sa barrière', () => {
    const t = platir(brut(AXES));
    expect(t).not.toContain('`/refonte-ecran`, § Question d’entrée');
    expect(t).not.toContain('Elle reprend celle de `/refonte-ecran`');
    const debut = t.indexOf('Le mode réutilise ce que `/refonte-ecran` livre déjà');
    expect(debut, `${AXES} : la phrase « Le mode réutilise ce que \`/refonte-ecran\` livre déjà » est introuvable`).toBeGreaterThan(-1);
    const fin = t.indexOf('. ', debut);
    const phrase = t.slice(debut, fin === -1 ? undefined : fin);
    expect(/barrière/i.test(phrase), `${AXES} : « Le mode réutilise » nomme encore la barrière : ${phrase}`).toBe(false);
  });

  // Mutation : remplacer, dans commands/refonte-ecran.md, « `commands/axes-site.md`,
  // `## Le niveau marque` » par un renvoi à « `commands/axes-site.md` » seul → rouge.
  // Un renvoi est une occurrence de `commands/axes-site.md` hors bloc bash ; son
  // paragraphe ou élément de liste porte l'un des trois titres de D2.
  it('C4b. commands/refonte-ecran.md ne renvoie à `commands/axes-site.md` que pour les trois sections de D2', () => {
    const raw = brut(REFONTE).replace(/```bash[\s\S]*?```/g, '');
    const morceaux = raw.split(/\n\s*\n|\n(?=\s*- )/);
    const titres = ['## Critère de la règle du site', '## Le niveau marque', '« Les formats »'];
    let n = 0;
    for (const m of morceaux) {
      if (!m.includes('commands/axes-site.md')) continue;
      n++;
      const plat = platir(m);
      expect(
        titres.some((t) => plat.includes(t)),
        `${REFONTE} : renvoi à commands/axes-site.md sans l'un des trois titres de D2 : ${plat.slice(0, 160)}`
      ).toBe(true);
    }
    expect(n, `${REFONTE} ne cite plus commands/axes-site.md`).toBeGreaterThan(0);
  });
});

describe('SKILL-242 — les régimes ne sont écrits qu’une fois (Portée 1.4)', () => {
  // Mutation : recopier le régime 1 (ou la production explicite) dans
  // commands/refonte-ecran.md → rouge.
  for (const [nom, phrase] of [
    ['le régime 1', 'liste proposée **est** celle que la règle du site déclare'],
    [
      'la production explicite de la puce d’accès',
      'une session de production n’est employée que si l’utilisateur la choisit explicitement ici',
    ],
  ]) {
    it(`C5. ${nom} figure dans le fichier commun et dans aucune des deux commandes`, () => {
      expect(communPlat(), `${COMMUN} ne porte plus « ${phrase} »`).toContain(phrase);
      for (const cmd of COMMANDES) {
        expect(platir(brut(cmd)), `${cmd} recopie « ${phrase} »`).not.toContain(phrase);
      }
    });
  }
});

describe('SKILL-242 — l’en-tête déclare ses trous (Portée 1)', () => {
  // Mutation : employer dans le corps un trou `<NON_DECLARE>` absent de l'en-tête → rouge.
  it('C6. l’en-tête déclare chaque trou que le fichier emploie, au moins les quatre du régime 1', () => {
    const raw = communBrut();
    const iPremier = raw.search(/^## /m);
    expect(iPremier, `${COMMUN} : aucune section \`##\``).toBeGreaterThan(0);
    const entete = raw.slice(0, iPremier);
    const corps = raw.slice(iPremier).replace(/```[\s\S]*?```/g, '');
    const declares = declaredTokens(entete);
    for (const t of ['<DOSSIER_REVUE>', '<DOSSIER_ORCHESTRATION>', '<RACINE_PROJET>', '<EMPLACEMENT_REGLES>']) {
      expect(declares.has(t), `${COMMUN} : l'en-tête ne déclare pas ${t}`).toBe(true);
    }
    const employes = new Set(corps.match(/<[A-Z][A-Z0-9_]+>/g) ?? []);
    const orphelins = [...employes].filter((t) => !declares.has(t));
    expect(orphelins, `${COMMUN} emploie ${JSON.stringify(orphelins)} sans le déclarer dans l'en-tête`).toEqual([]);
  });
});

describe('SKILL-242 — le fichier commun est générique (D3)', () => {
  // Même liste de noms interdits que le cas 12 de `refonte-ecran-coherence.test.js`
  // (SKILL-199) : recopiée, avec ce commentaire qui le cite.
  const NOMS_PROPRES = ['D:/', 'Beorn', 'deck-review'];

  // Mutation : écrire « whereismycard » hors d'une ligne d'exemple → rouge.
  it('C7. aucun nom propre au projet d’origine hors d’une ligne marquée « exemple »', () => {
    const raw = communBrut();
    for (const nom of NOMS_PROPRES) {
      expect(raw.includes(nom), `${COMMUN} contient « ${nom} »`).toBe(false);
    }
    const horsExemple = raw
      .split('\n')
      .filter((l) => /whereismycard|Moxfield|Archidekt/i.test(l) && !/exemple/i.test(l));
    expect(horsExemple, `${COMMUN} nomme le projet d’origine hors d’un exemple`).toEqual([]);
  });
});

// SKILL-243 — la fiche d'objectif et l'usage (specs/skill-243.md, D1, D2, D8 ; § Tests F1 à F3).
// Locutions cherchées sur le texte APLATI, par section ; le gras (`**`) est retiré avant
// comparaison : il découpe une locution sans changer son sens.
describe('SKILL-243 — la section « La fiche d’objectif et l’usage » (D1, D2, D8)', () => {
  const TITRE_FICHE = 'La fiche d’objectif et l’usage';
  // `\\s*` : dans un littéral de gabarit, `\s` seul donne `s` et le motif perd sa tolérance aux blancs.
  const reTitreFiche = () => new RegExp(`^## ${TITRE_FICHE}\\s*$`);
  const sectionFiche = () => {
    const s = extractSection(communBrut(), reTitreFiche());
    expect(s, `${COMMUN} : section « ## ${TITRE_FICHE} » introuvable`).not.toBeNull();
    return platir(s).replace(/\*\*/g, '');
  };

  // Mutations : retirer « non mesurable aujourd’hui » → rouge ; retirer « ce qu’elle dit » → rouge.
  it('F1. la section nomme les cinq champs, « une seule », « non mesurable aujourd’hui », `aucune` et « ce qu’elle dit »', () => {
    const s = sectionFiche();
    for (const champ of [
      'utilisateur visé',
      'tâche principale',
      'tâches secondaires',
      'signal de réussite',
      'ce qu’on sait de l’usage',
    ]) {
      // Les champs s'énoncent en tête d'item, donc avec une majuscule : on compare en minuscules.
      expect(s.toLowerCase(), `la section ne nomme pas le champ « ${champ} »`).toContain(champ);
    }
    expect(s).toContain('une seule');
    expect(s).toContain('non mesurable aujourd’hui');
    expect(s).toContain('`aucune`');
    expect(s).toContain('ce qu’elle dit');
  });

  // Mutation : retirer la restriction d’un en-tête de gabarits, ou de la section → rouge.
  it('F3. la section porte la règle de <DESCRIPTION_SITE>, et les deux en-têtes de gabarits redéfinissent ce trou', () => {
    const s = sectionFiche();
    expect(s).toContain('<DESCRIPTION_SITE>');
    expect(s).toContain('jamais l’utilisateur visé ni la tâche');
    for (const fichier of ['steps/refonte-ecran-gabarits.md', 'steps/axes-site-gabarits.md']) {
      const entete = platir(readNormalized(REPO_ROOT, fichier).split(/^## Gabarit 1\b/m)[0]);
      expect(entete, `${fichier} : l’en-tête ne redéfinit plus <DESCRIPTION_SITE>`).toContain('`<DESCRIPTION_SITE>` ce que le site est et ce qu’il montre');
      expect(entete, `${fichier} : l’en-tête ne restreint plus <DESCRIPTION_SITE>`).toContain('sans l’utilisateur visé ni la tâche');
    }
  });

  // Mutation : retirer la phrase de l’usage → rouge ; retirer celle de la fiche → rouge.
  it('F2. la section dit que l’usage ne va à aucun relecteur et que la fiche n’entre pas dans le brief', () => {
    const s = sectionFiche();
    expect(s).toMatch(/données d’usage ne vont à aucun relecteur/);
    expect(s).toMatch(/fiche n’entre jamais dans le brief commun/);
  });

  // Mutation : retirer la phrase de D8 → rouge.
  it('F4. la section porte la phrase de D8 pour un usage `aucune`', () => {
    expect(sectionFiche()).toContain('aucune donnée d’usage : la synthèse ne s’appuie que sur la relecture');
  });

  // Mutation : retirer la phrase de la fiche du site → rouge. Les fondations de /axes-site
  // ne demandent que trois champs : la section commune ne doit pas leur en prescrire cinq.
  it('F5. la section dit que la fiche du site n’a que trois champs : ni tâches secondaires ni signal de réussite', () => {
    const s = sectionFiche();
    expect(s).toMatch(/pour le site, la fiche n’a que trois champs/i);
    expect(s).toMatch(/tâches clés/);
    expect(s).toMatch(/ni tâches secondaires ni signal de réussite/);
  });

  // Mutation : remettre la chaîne de gabarit (`\s` perdu) → rouge.
  it('F6. le titre de la section se retrouve malgré une espace en fin de ligne', () => {
    const brut = communBrut().replace(/^(## La fiche d’objectif et l’usage)$/m, '$1 ');
    expect(brut).toContain('l’usage \n');
    expect(extractSection(brut, reTitreFiche())).not.toBeNull();
  });
});

// SKILL-244 — la fiabilité des constats (specs/skill-244.md, D3 à D6 ; § Tests V1 à V6).
// Locutions cherchées sur le texte APLATI de la section ; le gras et les accents graves
// sont retirés avant comparaison (ils découpent une locution sans changer son sens).
describe('SKILL-244 — la section « La fiabilité des constats » (D3 à D6)', () => {
  const TITRE_FIABILITE = 'La fiabilité des constats';
  const reTitreFiabilite = () => new RegExp(`^## ${TITRE_FIABILITE}\\s*$`);
  const sectionFiabilite = () => {
    const s = extractSection(communBrut(), reTitreFiabilite());
    expect(s, `${COMMUN} : section « ## ${TITRE_FIABILITE} » introuvable`).not.toBeNull();
    return platir(s).replace(/\*\*|`/g, '');
  };

  // Mutation : retirer « Non retrouvés » → rouge ; retirer « jamais supprimé en silence » → rouge.
  it('V1. la section nomme les trois issues, « Non retrouvés », et dit « jamais supprimé en silence »', () => {
    const s = sectionFiabilite();
    expect(s).toContain('Trois issues');
    expect(s).toContain('retrouvé →');
    expect(s).toContain('non retrouvé');
    expect(s).toContain('non vérifié');
    expect(s).toContain('« Non retrouvés »');
    expect(s).toContain('jamais supprimé en silence');
  });

  // Mutation : retirer « usage » de la liste → rouge. Les quatre valeurs, la plus forte d’abord.
  it('V2. les quatre valeurs d’appui, dans l’ordre mesure, source, usage, avis seul', () => {
    const brut = extractSection(communBrut(), reTitreFiabilite());
    expect(brut).not.toBeNull();
    const t = platir(brut);
    const idx = ['**mesure**', '**source**', '**usage**', '**avis seul**'].map((v) => t.indexOf(v));
    for (const [i, v] of ['mesure', 'source', 'usage', 'avis seul'].entries()) {
      expect(idx[i], `la valeur d’appui « ${v} » est absente (en gras)`).toBeGreaterThan(-1);
    }
    expect(idx, 'les quatre valeurs ne sont pas dans l’ordre mesure, source, usage, avis seul').toEqual(
      [...idx].sort((a, b) => a - b)
    );
  });

  // Mutation : retirer l’exception du défaut de maquette → rouge ; retirer l’application
  // aux phases 1 → rouge.
  it('V3. le 🔎 d’office : avis seul, quel que soit le nombre de relecteurs, exception du défaut de maquette, phases 1', () => {
    const s = sectionFiabilite();
    expect(s).toContain('avis seul 🔎');
    expect(s).toContain('quel que soit le nombre de relecteurs');
    expect(s).toContain('un défaut de maquette, non');
    expect(s).toContain('en phase 1 de /refonte-ecran');
    expect(s).toContain('en phase 1 des fondations');
  });

  // Mutation : retirer la phrase de l’écart → rouge.
  it('V4. l’écart entre gravité retenue et gravité des relecteurs se dit (« ⚠️ écart »)', () => {
    expect(sectionFiabilite()).toContain('⚠️ écart');
  });

  // Mutation : retirer l’une des trois phrases → rouge.
  it('V5. un non retrouvé ne compte ni dans « Qui » ni dans la répartition ; la gravité retenue ordonne ; un groupe recalé est vérifié', () => {
    const s = sectionFiabilite();
    expect(s).toContain('ne compte ni dans « Qui » ni dans la répartition');
    expect(s).toContain('la gravité retenue ordonne les groupes');
    expect(s).toContain('retour d’un groupe que tu recales en bloquant ou important');
  });

  // Mutation : remplacer « tous » par « un » → rouge ; retirer « la réunion des appuis » → rouge.
  it('V6. la réunion des appuis ; le 🔎 quand tous les retours graves du groupe sont « avis seul »', () => {
    const s = sectionFiabilite();
    expect(s).toContain('la réunion des appuis');
    expect(s).toContain('quand tous ses retours bloquant ou important retrouvés sont « avis seul »');
  });

  // Reprise de revue : l’issue « non vérifié » entre dans la synthèse (elle n’est pas vidée de
  // « Qui », de la répartition et de l’appui, que seul le non retrouvé quitte).
  // Mutation : retirer « comme un retour retrouvé » ou « retours retenus » → rouge.
  it('V7. « non vérifié » entre dans la synthèse : Qui, répartition et appui portent les retours retenus', () => {
    const s = sectionFiabilite();
    expect(s).toContain('il entre dans la synthèse comme un retour retrouvé');
    expect(s).toContain('ne compte ni dans « Qui » ni dans la répartition de son groupe, ni dans son appui');
    expect(s).toContain('la réunion des appuis de ses retours retenus');
    expect(s).toContain('retours retenus seulement');
  });

  // Reprise de revue : l’appui d’un groupe est la réunion des appuis de TOUS ses retours
  // retenus, retours moins graves compris ; la cellule porte donc le 🔎 à la suite de cet appui.
  // Mutation : retirer « mesure 🔎 » → rouge.
  it('V8. le 🔎 se pose à la suite de l’appui du groupe (« mesure 🔎 » quand un retour moins grave apporte un appui)', () => {
    const s = sectionFiabilite();
    expect(s).toContain('à la suite de l’appui du groupe');
    expect(s).toContain('« avis seul 🔎 »');
    expect(s).toContain('« mesure 🔎 »');
  });

  // SKILL-272 (Tests, cas neuf de `revue-commun`, Portée 12) : la preuve d'un constat peut être
  // un fichier de sortie de mesure écrit par le relecteur, ouvert comme une capture ; « Tu ne
  // remesures rien » est gardé. Sans cette phrase, les constats du rôle 8 que montre aucune
  // capture (focus, Échap, nom lu) partent en « Non retrouvés ».
  // Mutation : retirer la phrase du fichier de sortie → rouge ; retirer « Tu ne remesures rien » → rouge.
  it('V9. la preuve peut être un fichier de sortie de mesure, vérifié comme une capture ; « Tu ne remesures rien » est gardé', () => {
    const s = sectionFiabilite();
    expect(s).toContain('fichier de sortie de mesure');
    expect(s).toContain('écrit par le relecteur');
    expect(s).toContain('se vérifie comme elle');
    expect(s).toContain('outil Read');
    expect(s).toContain('le fichier montre-t-il ce que le constat dit');
    expect(s).toContain('Tu ne remesures rien');
    expect(s).toContain('on lit la sortie, on ne rejoue pas le script');
  });

  // SKILL-272 (finding 2 de la gate) : la puce « non retrouvé » juge la PREUVE CITÉE — capture
  // ou fichier de mesure —, pas la seule capture : un constat du rôle 8 (focus, Échap, nom lu)
  // cite une capture qui ne le montre pas et un fichier qui le montre.
  // Mutation : rétablir « (la capture ne le montre pas, aucune capture n’est citée » → rouge.
  it('V10. « non retrouvé » vise la preuve citée, fichier de mesure compris', () => {
    const s = sectionFiabilite();
    expect(s).toContain('non retrouvé (ni la capture ni le fichier de mesure cités ne le montrent');
    expect(s).not.toContain('(la capture ne le montre pas, aucune capture n’est citée');
    expect(s).toContain('aucune preuve n’est citée');
  });

  // SKILL-272 (finding 1 de la gate) : la reprise de l'accès « navigateur de l'utilisateur » lit
  // le `parametres.md` le plus récent ; une passe `--maquette` n'en porte aucun accès (la question
  // d'entrée du mode ne le demande pas) : ses dossiers `-maquette-` sont ignorés ici aussi.
  // Mutation : retirer la clause `-maquette-` de § L’accès au site → rouge.
  it('V11. la reprise de l’accès ignore les dossiers `-maquette-`', () => {
    const brutSection = extractSection(communBrut(), /^## L’accès au site\s*$/);
    expect(brutSection, `${COMMUN} : section « ## L’accès au site » introuvable`).not.toBeNull();
    const s = platir(brutSection).replace(/\*\*|`/g, '');
    expect(s).toContain('la reprise ignore les dossiers dont le nom contient -maquette-');
    expect(s).toContain('--maquette');
  });
});

// SKILL-245 (specs/skill-245.md, § Tests, cas 6) — les relecteurs de revue d'écran sont des
// agents `relecteur-ecran`, épinglés par leur agent-def ; un agent inconnu est un arrêt
// d'anomalie, jamais un repli.
describe('SKILL-245 — le lancement épingle les relecteurs (D1, D2)', () => {
  const lancement = () =>
    platir(
      extractSection(communBrut(), /^## Le lancement des relecteurs\s*$/) ??
        (() => {
          throw new Error(`${COMMUN} : section « ## Le lancement des relecteurs » introuvable.`);
        })()
    );

  // Mutations : remettre `general-purpose` → rouge ; retirer « sans repli » → rouge ;
  // remettre « le complément » au singulier → rouge.
  it('6. § Le lancement des relecteurs : `relecteur-ecran`, « les compléments », l’arrêt sans repli, pas de `general-purpose`', () => {
    const s = lancement();
    expect(s).toContain('`relecteur-ecran`');
    expect(s).toContain('`subagent_type: "relecteur-ecran"`');
    expect(s).toContain('épinglés par leur agent-def, quel que soit le réglage de la session');
    expect(s).toContain('les compléments que la commande prévoit pour ce rôle, rien d’autre');
    expect(s).toContain('arrêt d’anomalie');
    expect(s).toContain('sans repli');
    expect(s.includes('general-purpose')).toBe(false);
  });
});
