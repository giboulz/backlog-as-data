// Helper PARTAGÉ — LA FENÊTRE D'UNE ASSERTION (SKILL-145).
//
// Détecte, dans le SOURCE d'un fichier de test, les sites où une TRANCHE DE
// SECTION est liée à une variable puis ASSERTÉE PAR UNE LOCUTION, sans que la
// ligne de titre (ou d'ancre) en ait été retirée.
//
// Pourquoi ce prédicat, et pas un autre : une tranche rendue par un découpeur
// de section commence PAR son titre. Un titre comme
// `## Étape 4 — Gate de fermeture` satisfait à lui seul une assertion
// `/gate/i` : l'assertion est vraie d'office, quoi que dise le corps. Le garde
// est vert et ne garde rien — et sa mutation-témoin, jouée ailleurs dans la
// fenêtre, rougit quand même : elle prouve qu'un garde PEUT rougir, jamais
// qu'il n'est pas vide.
//
// ⚠️ C'est une EXPOSITION, pas un compte de défauts : il faut encore que le
// titre porte la locution cherchée pour que le site soit réellement vide. Le
// détecteur est donc une sur-approximation assumée — d'où la liste close de
// `assertion-fenetre-coherence.test.js`, qui déclare la dette au lieu de la
// masquer.
//
// ⛔ Ce module vit dans `helpers/`, pas dans le fichier de test, parce que le
// § Vérification de SKILL-145 exige de le rejouer sur une version ANTÉRIEURE
// du corpus (`git show <sha>:<fichier> | node --input-type=module …`) : une
// fonction enfermée dans un fichier de test ne s'importe pas. Le NOM `detecter`
// et la forme de ses entrées (`ligne`, `extrait`) sont le contrat consommé par
// cette commande : les changer sans la changer la rendrait non rejouable — le
// défaut même que ce ticket vise.
//
// ⛔ CE QUE LE REJEU NE RENDRA PAS, et qu'il faut savoir avant de le lancer.
// Le § Vérification de SKILL-145 demande que le rejeu sur `1fb9e4e` rende « au
// moins les deux sites que la gate de SKILL-142 avait trouvés à la main :
// celui de `R142.3` et celui du cas de `R142.4` ». Le premier est rendu ; le
// SECOND est INATTEIGNABLE PAR CONSTRUCTION, et ce n'est pas un défaut de
// réglage : la fenêtre de `R142.4` n'est pas une tranche de section mais
// `lignes.slice(Math.max(0, i - 2), i + 3)` — ±2 lignes autour d'un label, sur
// `lireOuVide(SOI).split('\n')`. Aucun découpeur de section n'y intervient,
// donc rien de ce que ce module décrit ne s'y applique. C'est exactement la
// variante que le § Hors-scope du même ticket ÉCARTE (« un voisin quelconque
// dans la fenêtre », « aucun prédicat mécanique connu »). Les deux clauses ne
// sont pas satisfiables ensemble ; l'arbitrage appartient à l'utilisateur, il
// est escaladé, et il n'est pas tranché ici en silence.
//
// Le rejeu rend bien ≥ 2 sites (14 au 2026-09-25), dont celui de `R142.3` et
// celui de la 3ᵉ assertion de `R140.5` — deux des trois findings que la gate de
// SKILL-142 a dû trouver à la main.

/**
 * Les découpeurs de section qui CONSERVENT la première ligne (titre ou ancre).
 *
 * ⛔ `extractSection` et `extractBlockAfterMarker` (`helpers/prompt-blocks.js`)
 * n'y figurent PAS, et ce n'est pas un oubli : tous deux démarrent leur tranche
 * APRÈS la ligne d'ancre (`for (let j = start + 1; …)` pour le premier), donc
 * le titre n'est jamais dans ce qu'ils rendent. Les y mettre rendrait le
 * balayage majoritairement faux.
 */
export const DECOUPEURS_A_TITRE = [
  'section',
  'sectionOuEchec',
  'trancheOuEchec',
  'sectionEntre',
  'extractBetween',
];

/**
 * Les découpeurs qui DÉMARRENT APRÈS la ligne d'ancre — le titre n'est jamais
 * dans ce qu'ils rendent.
 *
 * ⚠️ Ils ne servent pas qu'à documenter l'exclusion ci-dessus : le nom nu
 * `section` porte DEUX conventions dans ce dépôt. Il conserve le titre chez
 * `recap-bandeau-gate-coherence.test.js` et `mature-skill-coherence.test.js`
 * (découpe maison par `lignes.slice(debut, fin)`), et il le RETIRE chez
 * `send-commit-message-coherence.test.js` et `suivi-shape-coherence.test.js`,
 * qui ne sont que des enveloppes d'`extractSection`. Un détecteur indexé sur le
 * seul nom mentirait sur les seconds. `definitionsSansTitre()` tranche par la
 * DÉFINITION LOCALE, jamais par le nom.
 */
export const DECOUPEURS_SANS_TITRE = ['extractSection', 'extractBlockAfterMarker'];

/**
 * Les découpeurs dont l'ANCRE DE DÉPART est donnée par l'appelant, et le rang
 * (0-indexé) de l'argument qui la porte. Leur tranche commence à cette ancre :
 * elle n'a de TITRE que si l'ancre en est un.
 *
 * ⛔ Sans cette distinction, le détecteur réclamerait `corps(…)` sur des
 * tranches ancrées à une PUCE (`'- **(iv)**'`), dont la première ligne porte de
 * la prose assertée — et non un titre. Le geste serait alors nuisible : retirer
 * cette ligne rend le cas ROUGE au premier reflux du markdown qui y ramène la
 * phrase visée. Le défaut que ce module traque est « le TITRE satisfait
 * l'assertion à lui seul », pas « la tranche commence à son ancre ».
 *
 * Une ancre qui n'est pas un littéral de chaîne (constante, expression) est
 * traitée comme un titre : on ne sait pas, et le conservatisme va vers le
 * signalement.
 */
export const ANCRES_DE_DEPART = {
  trancheOuEchec: 1,
  sectionEntre: 1,
  extractBetween: 1,
};

const LITTERAL_DE_CHAINE = /^['"`]/;
const TITRE_MARKDOWN = /^['"`]\s*#{1,6}\s/;

/** L'argument d'ancre `arg` (source BRUT) désigne-t-il un titre markdown ? */
export function ancreEstUnTitre(arg) {
  const t = arg.trim();
  if (!LITTERAL_DE_CHAINE.test(t)) return true;
  return TITRE_MARKDOWN.test(t);
}

/**
 * Les retraits de titre. Leur présence dans l'expression qui lie la tranche
 * EXEMPTE le site : c'est la conformité que ce détecteur réclame.
 *
 * ⛔ Le NOM ne suffit PAS à exempter — même raison que `DECOUPEURS_SANS_TITRE`
 * ci-dessus, et ce module se contredirait à trancher par le nom d'un côté et
 * par la définition de l'autre. `corps` n'est exporté par aucun helper partagé :
 * tout fichier qui se met en conformité écrit le sien, et rien n'empêche
 * d'écrire `const corps = (s) => s.trim();` — un retrait qui ne coupe AUCUNE
 * ligne. `retraitsNeutralises()` lit la DÉFINITION LOCALE et n'exempte que si
 * elle retire réellement la première ligne.
 */
export const RETRAITS_DE_TITRE = ['corps'];

/**
 * Ce qu'une définition de retrait de titre doit porter pour exempter : couper
 * sur les lignes, puis en jeter la première. Prédicat volontairement grossier
 * (il ne vérifie pas que les deux s'enchaînent) — il n'a pas à valider un
 * retrait, seulement à refuser un retrait qui ne retire manifestement rien.
 */
const RETRAIT_EFFECTIF = [/\.\s*split\s*\(/, /\.\s*slice\s*\(\s*1\b/];

/**
 * Les présentateurs de texte qu'une locution peut traverser : `platir(x)` rend
 * la même tranche, blancs aplatis. C'est la forme la plus répandue du dépôt —
 * la tranche est liée brute, et c'est `platir(…)` qui la présente au motif.
 */
export const PRESENTATEURS = ['platir'];

/**
 * La SECONDE forme de maison, en suffixe et non en enveloppe :
 * `tranche.replace(/\s+/g, ' ')`. Elle rend la même tranche — titre compris —
 * et un détecteur qui s'arrête au premier `.replace` perd la chaîne
 * porteur → assertion. Elle apparaît jusque dans les extraits de la liste
 * close de `assertion-fenetre-coherence.test.js`.
 *
 * ⚠️ Un `.replace(…)` PEUT retirer le titre (`.replace(/^.*\n/, '')`). Le
 * traiter comme un présentateur est donc une sur-approximation, du même côté
 * que tout le reste de ce module : vers le signalement.
 */
export const PRESENTATEURS_SUFFIXES = ['replace'];

/**
 * Les assertions de locution portées par `expect(<porteur>)` au lieu de l'être
 * par le porteur lui-même. `toContain` est une recherche de sous-chaîne et
 * `toMatch` une recherche de motif : le titre les satisfait à lui seul,
 * exactement comme `.test(…)`.
 *
 * ⛔ `toEqual` / `toBe` n'y sont PAS : ils comparent la tranche ENTIÈRE, donc la
 * fenêtre n'y est pas trop large — elle est la cible.
 */
export const MATCHEURS_DE_LOCUTION = ['toContain', 'toMatch'];

const MOTS_CLES_AVANT_REGEX = new Set([
  'return',
  'typeof',
  'instanceof',
  'in',
  'of',
  'new',
  'delete',
  'void',
  'case',
  'do',
  'else',
  'yield',
  'await',
]);

function peutOuvrirUneRegex(source, idxPrec) {
  if (idxPrec < 0) return true;
  const c = source[idxPrec];
  if (!/[\w$)\]]/.test(c)) return true;
  if (c === ')' || c === ']') return false;
  let j = idxPrec;
  while (j >= 0 && /[\w$]/.test(source[j])) j--;
  return MOTS_CLES_AVANT_REGEX.has(source.slice(j + 1, idxPrec + 1));
}

/**
 * Blanchit le CONTENU des commentaires, des chaînes, des littéraux de gabarit
 * et des littéraux d'expression régulière, en préservant la longueur et les
 * retours à la ligne. Tout le reste de ce module travaille sur ce masque.
 *
 * ⛔ Sans ce masquage, le détecteur serait inutilisable sur ce dépôt : les
 * commentaires y épellent les motifs qu'ils décrivent (`corps(`,
 * `sectionOuEchec(`, `.test(`), les messages d'échec les citent, et un fichier
 * de FIXTURES se détecterait lui-même. C'est le même piège que ce dépôt a déjà
 * payé trois fois — « une clause qui déclenche le garde qu'elle décrit ».
 *
 * `options.regex === false` laisse le CONTENU des littéraux d'expression
 * régulière en clair, tout le reste étant blanchi à l'identique. Un seul
 * consommateur : `locutionDeProse()`, qui doit LIRE le motif d'un `.match(…)`
 * pour trancher entre une locution et une extraction structurelle. Le masque
 * rendu a la MÊME LONGUEUR que le masque complet — les deux s'indexent donc
 * l'un par les bornes de l'autre, et tout le découpage structurel reste fait
 * sur le masque complet, seul sûr (`/[(]/` y est blanchi).
 */
export function masquer(source, { regex = true } = {}) {
  const out = source.split('');
  const n = source.length;
  const blanchir = (a, b) => {
    for (let k = Math.max(0, a); k < Math.min(n, b); k++) {
      if (out[k] !== '\n' && out[k] !== '\r') out[k] = ' ';
    }
  };
  let i = 0;
  let idxPrec = -1; // index du dernier caractère de code non blanc
  while (i < n) {
    const c = source[i];
    const d = source[i + 1];

    if (c === '/' && d === '/') {
      let j = i + 2;
      while (j < n && source[j] !== '\n') j++;
      blanchir(i, j);
      i = j;
      continue;
    }

    if (c === '/' && d === '*') {
      let j = i + 2;
      while (j < n && !(source[j] === '*' && source[j + 1] === '/')) j++;
      j = Math.min(n, j + 2);
      blanchir(i, j);
      i = j;
      continue;
    }

    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n) {
        if (source[j] === '\\') {
          j += 2;
          continue;
        }
        if (source[j] === c || source[j] === '\n') break;
        j++;
      }
      blanchir(i + 1, j);
      idxPrec = Math.min(j, n - 1);
      i = j + 1;
      continue;
    }

    if (c === '`') {
      // Le gabarit est blanchi EN ENTIER, interpolations comprises : une
      // interpolation qui porterait un liage de tranche est hors de portée de
      // ce détecteur, et l'y faire entrer coûterait un vrai analyseur.
      let j = i + 1;
      let prof = 0;
      while (j < n) {
        if (source[j] === '\\') {
          j += 2;
          continue;
        }
        if (source[j] === '$' && source[j + 1] === '{') {
          prof++;
          j += 2;
          continue;
        }
        if (prof > 0 && source[j] === '}') {
          prof--;
          j++;
          continue;
        }
        if (prof === 0 && source[j] === '`') break;
        j++;
      }
      blanchir(i + 1, j);
      idxPrec = Math.min(j, n - 1);
      i = j + 1;
      continue;
    }

    if (c === '/' && peutOuvrirUneRegex(source, idxPrec)) {
      let j = i + 1;
      let classe = false;
      let ferme = false;
      while (j < n) {
        const e = source[j];
        if (e === '\\') {
          j += 2;
          continue;
        }
        if (e === '\n') break;
        if (classe) {
          if (e === ']') classe = false;
          j++;
          continue;
        }
        if (e === '[') {
          classe = true;
          j++;
          continue;
        }
        if (e === '/') {
          ferme = true;
          break;
        }
        j++;
      }
      if (ferme) {
        if (regex) blanchir(i + 1, j);
        let k = j + 1;
        while (k < n && /[dgimsuvy]/.test(source[k])) k++;
        idxPrec = j;
        i = k;
        continue;
      }
    }

    if (!/\s/.test(c)) idxPrec = i;
    i++;
  }
  return out.join('');
}

// QUATRIÈME exemplaire connu de l'échappement pour expression régulière, et il
// est DÉLIBÉRÉ — le dépôt exige de déclarer ses copies, pas de les taire.
//
// ⛔ `echapperPourRegExp` de `helpers/prompt-blocks.js` ne peut PAS être importé
// ici, et ce n'est pas une préférence : ce module-là fait `import { expect }
// from 'vitest'` (l. 85), or CE module doit s'importer HORS d'un run vitest —
// c'est ce qu'exige la commande de rejeu du § Vérification de SKILL-145
// (`git show <sha>:<fichier> | node --input-type=module -e "import { detecter }
// …"`). Constaté dans ce worktree :
//
//   node --input-type=module -e "import { echapperPourRegExp } from \
//     './__tests__/helpers/prompt-blocks.js'"
//   → Error: Vitest failed to access its internal state.
//
// ⚠️ `npm test` resterait VERT après une telle promotion (vitest fournit alors
// son état interne) : seul le rejeu hors run tomberait, et rien ne le dirait.
// C'est pourquoi l'interdit est écrit ici plutôt que laissé à constater.
function echapper(texte) {
  return texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const MOTIF_LIAGE = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/g;

/** Fin de l'instruction ouverte en `depart` : le `;` de profondeur nulle. */
function finDInstruction(masque, depart) {
  let prof = 0;
  for (let i = depart; i < masque.length; i++) {
    const c = masque[i];
    if (c === '(' || c === '[' || c === '{') prof++;
    else if (c === ')' || c === ']' || c === '}') {
      if (prof === 0) return i;
      prof--;
    } else if (c === ';' && prof === 0) return i;
  }
  return masque.length;
}

/** Fin du bloc qui ENGLOBE `depart` : la première fermeture non appariée. */
function finDuBlocEnglobant(masque, depart) {
  let prof = 0;
  for (let i = depart; i < masque.length; i++) {
    const c = masque[i];
    if (c === '(' || c === '[' || c === '{') prof++;
    else if (c === ')' || c === ']' || c === '}') {
      if (prof === 0) return i;
      prof--;
    }
  }
  return masque.length;
}

/**
 * Les arguments du PREMIER appel à `nom` dans `masqueRhs`, rendus depuis le
 * source BRUT (`brutRhs`, même longueur, mêmes indices) — le masque sert à
 * découper sur les virgules de profondeur nulle sans se faire piéger par une
 * virgule DANS une chaîne, le brut sert à LIRE l'ancre.
 * Rend `null` si l'appel est introuvable.
 */
export function argumentsDeLAppel(masqueRhs, brutRhs, nom) {
  const m = new RegExp(`\\b${echapper(nom)}\\s*\\(`).exec(masqueRhs);
  if (!m) return null;
  const debut = m.index + m[0].length;
  const args = [];
  let prof = 0;
  let depart = debut;
  for (let i = debut; i < masqueRhs.length; i++) {
    const c = masqueRhs[i];
    if (c === '(' || c === '[' || c === '{') prof++;
    else if (c === ')' || c === ']' || c === '}') {
      if (prof === 0) {
        args.push(brutRhs.slice(depart, i));
        return args;
      }
      prof--;
    } else if (c === ',' && prof === 0) {
      args.push(brutRhs.slice(depart, i));
      depart = i + 1;
    }
  }
  return null;
}

function contientAppel(texte, noms) {
  return noms.some((nom) => new RegExp(`\\b${echapper(nom)}\\s*\\(`).test(texte));
}

/**
 * Une liste d'arguments parenthésée, imbrication comprise jusqu'à trois
 * niveaux. Suffit pour `etape4(readSkill())` et `replace(/x/g, ' ')` ; un
 * quatrième niveau ferait simplement retomber le site hors du détecteur, du
 * côté conservateur pour la SOUS-détection — c'est le seul endroit de ce module
 * qui penche par là, et la liste close le rend constatable.
 */
const ARGS = '\\((?:[^()]|\\((?:[^()]|\\([^()]*\\))*\\))*\\)';

/**
 * Les écritures par lesquelles le porteur `nom` peut se présenter à une
 * locution : `nom`, `nom(…)`, les mêmes enveloppés d'un présentateur, et le
 * tout suffixé d'autant de présentateurs-méthodes qu'on veut.
 *
 * ⚠️ `nom(…)` AVEC ARGUMENTS, et ce n'est pas du zèle : l'idiome le plus
 * répandu du dépôt est l'enveloppe PARAMÉTRÉE
 * (`const etape4 = (raw) => sectionEntre(raw, '## Étape 4 …', …)`, puis
 * `const s = etape4(readSkill())`). Une écriture bornée à `nom` / `nom()` rend
 * 55 sites là où celle-ci en rend 77 (mesuré le 2026-09-25) : 22 sites de cette
 * seule forme, dont les quatre de `sdd-gate-coherence.test.js`, un fichier que
 * le commentaire de F5 a un temps décrit comme « ne portant AUCUNE entrée dans
 * la liste close ».
 *
 * Le motif TOLÈRE LES BLANCS partout plutôt que de les faire supprimer par
 * l'appelant : un liage enroulé sur trois lignes doit être vu, mais supprimer
 * les blancs collerait des identifiants voisins et rendrait le motif faux.
 */
function ecrituresDuPorteur(nom) {
  const n = echapper(nom);
  const nu = `${n}\\s*(?:${ARGS})?`;
  const presentes = PRESENTATEURS.map(
    (p) => `${echapper(p)}\\s*\\(\\s*${nu}\\s*\\)`
  );
  const suffixes = PRESENTATEURS_SUFFIXES.map(
    (s) => `\\s*\\.\\s*${echapper(s)}\\s*${ARGS}`
  ).join('|');
  return `(?:(?:${[...presentes, nu].join('|')})(?:${suffixes})*)`;
}

/** Longueur maximale d'un `extrait` — au-delà, il est rogné et suffixé `…`. */
export const LONGUEUR_EXTRAIT = 200;

function extraitDe(instruction) {
  const plat = instruction.replace(/\s+/g, ' ').trim();
  return plat.length > LONGUEUR_EXTRAIT
    ? `${plat.slice(0, LONGUEUR_EXTRAIT)}…`
    : plat;
}

/**
 * Le motif d'un `.match(…)` cherche-t-il une LOCUTION (de la prose) ou
 * découpe-t-il une STRUCTURE ?
 *
 * ⛔ C'est la seule frontière de ce module qui ne se lit pas sur la forme de
 * l'appel : `.match(…)` a DEUX emplois dans ce dépôt, et le § Portée du ticket
 * exclut le second. `s.match(/(\S+) signaux l['’]arment/i)` cherche une phrase
 * — le titre de la section peut la porter. `s.match(/```\n([\s\S]*?)\n```/)`
 * découpe le premier bloc de code — la ligne de titre y est sans effet, et
 * l'exiger passée par `corps(…)` produirait le bruit MAJORITAIRE que F3 mesure.
 *
 * Le départage est fait sur le motif, escapes et classes de caractères
 * retirées : ce qui reste porte-t-il un mot ? Un motif donné par une CONSTANTE
 * nommée porte un mot et compte donc comme locution — on ne sait pas, et le
 * conservatisme va vers le signalement.
 */
export function locutionDeProse(motifSource) {
  const sansEchappement = motifSource
    .replace(/\\./g, ' ')
    .replace(/\[[^\]]*\]/g, ' ');
  return /[A-Za-zÀ-ÖØ-öø-ÿ]{3,}/.test(sansEchappement);
}

/**
 * Fin de la liste d'arguments dont la parenthèse ouvrante précède `depart` :
 * l'index de la parenthèse fermante. C'est `finDuBlocEnglobant` sous un nom qui
 * dit ce qu'on en attend ICI — les trois appels ci-dessous cherchent la fin
 * d'un APPEL, pas celle d'un bloc, et la confusion se paierait en un site
 * silencieusement manqué.
 *
 * ⚠️ À appeler sur le masque COMPLET seulement : les parenthèses d'un littéral
 * d'expression régulière y sont blanchies, donc le comptage de profondeur est
 * sûr. Sur `masqueEnClair`, `/(\S+)/` en fausserait le décompte.
 */
function finDesArguments(masque, depart) {
  return finDuBlocEnglobant(masque, depart);
}

/**
 * Une locution est-elle assertée sur `nom` dans la portée ?
 *
 * @param {string} portee la portée, prise sur le masque COMPLET
 * @param {string} porteeEnClair la MÊME tranche, prise sur le masque qui
 *   conserve les littéraux d'expression régulière (mêmes indices)
 */
function locutionAssertee(portee, porteeEnClair, nom) {
  const e = ecrituresDuPorteur(nom);
  if (new RegExp(`\\.\\s*test\\s*\\(\\s*${e}\\s*\\)`).test(portee)) return true;
  if (new RegExp(`${e}\\s*\\.\\s*includes\\s*\\(`).test(portee)) return true;

  // `expect(<porteur>[, message]).toContain(…)` / `.toMatch(…)`, `.not.` compris.
  const matcheurs = MATCHEURS_DE_LOCUTION.map(echapper).join('|');
  const suite = new RegExp(`^\\s*(?:\\.\\s*not\\s*)?\\.\\s*(?:${matcheurs})\\s*\\(`);
  const ouvre = new RegExp(`\\bexpect\\s*\\(\\s*${e}\\s*[,)]`, 'g');
  let m;
  while ((m = ouvre.exec(portee)) !== null) {
    const parenthese = portee.indexOf('(', m.index);
    const fin = finDesArguments(portee, parenthese + 1);
    if (suite.test(portee.slice(fin + 1))) return true;
  }

  // `<porteur>.match(<motif>)`, quand le motif cherche de la prose.
  const appelMatch = new RegExp(`${e}\\s*\\.\\s*match\\s*\\(`, 'g');
  while ((m = appelMatch.exec(portee)) !== null) {
    const debut = m.index + m[0].length;
    const fin = finDesArguments(portee, debut);
    if (locutionDeProse(porteeEnClair.slice(debut, fin))) return true;
  }
  return false;
}

/** L'expression `rhs` n'est-elle QUE le porteur `nom` (re-liage) ? */
function estReliage(rhs, nom) {
  return new RegExp(`^\\s*${ecrituresDuPorteur(nom)}\\s*$`).test(rhs);
}

/**
 * Les CORPS des définitions locales de `nom` dans `masque` — `function nom(…)
 * {…}` comme `const nom = …;`. Rend une liste, éventuellement vide : un nom
 * qu'aucune définition locale ne porte est importé, et ce module n'a alors rien
 * à trancher.
 */
export function definitionsLocales(masque, nom) {
  const n = echapper(nom);
  const corpsDefs = [];
  for (const [motif, estFonction] of [
    [new RegExp(`function\\s+${n}\\s*\\(`, 'g'), true],
    [new RegExp(`(?:const|let|var)\\s+${n}\\s*=`, 'g'), false],
  ]) {
    let m;
    while ((m = motif.exec(masque)) !== null) {
      const apres = m.index + m[0].length;
      if (estFonction) {
        const finParams = finDuBlocEnglobant(masque, apres);
        const accolade = masque.indexOf('{', finParams);
        if (accolade === -1) continue;
        corpsDefs.push(
          masque.slice(accolade + 1, finDuBlocEnglobant(masque, accolade + 1))
        );
      } else {
        corpsDefs.push(masque.slice(apres, finDInstruction(masque, apres)));
      }
    }
  }
  return corpsDefs;
}

/**
 * Les noms de `DECOUPEURS_A_TITRE` que CE source redéfinit localement comme de
 * simples enveloppes d'un découpeur SANS titre. Pour ce fichier-là, ces noms ne
 * sont pas des découpeurs à titre — c'est la définition qui tranche, pas le nom.
 */
export function definitionsSansTitre(masque) {
  const exclus = new Set();
  for (const nom of DECOUPEURS_A_TITRE) {
    for (const corpsDef of definitionsLocales(masque, nom)) {
      if (contientAppel(corpsDef, DECOUPEURS_SANS_TITRE)) exclus.add(nom);
    }
  }
  return exclus;
}

/**
 * Les noms de `RETRAITS_DE_TITRE` que CE source définit localement SANS que la
 * définition retire quoi que ce soit. Pour ce fichier-là, ces noms n'exemptent
 * plus : c'est la définition qui tranche, pas le nom — symétrique exact de
 * `definitionsSansTitre()`, et pour la même raison.
 *
 * ⛔ Un nom SANS définition locale n'est pas neutralisé : il vient d'un import,
 * que ce module ne suit pas. Le défaut visé ici est celui qu'on peut lire dans
 * le fichier balayé — `const corps = (s) => s.trim();` posé pour exempter
 * vingt et un sites sans en retirer un seul titre.
 */
export function retraitsNeutralises(masque) {
  const neutralises = new Set();
  for (const nom of RETRAITS_DE_TITRE) {
    const corpsDefs = definitionsLocales(masque, nom);
    if (corpsDefs.length === 0) continue;
    const retire = corpsDefs.some((c) => RETRAIT_EFFECTIF.every((r) => r.test(c)));
    if (!retire) neutralises.add(nom);
  }
  return neutralises;
}

/**
 * Les sites de `source` où une tranche à titre est assertée par une locution.
 *
 * @param {string} source le source d'un fichier de test
 * @returns {{ligne:number, extrait:string, variable:string, decoupeur:string}[]}
 *   un site par LIAGE fautif, dans l'ordre des lignes. `ligne` est 1-indexé et
 *   désigne la ligne où le liage COMMENCE ; `extrait` est l'instruction de
 *   liage entière, blancs aplatis, rognée à `LONGUEUR_EXTRAIT`.
 */
export function detecter(source) {
  const masque = masquer(source);
  // Le MÊME masque, littéraux d'expression régulière en clair : même longueur,
  // mêmes indices. Seul `locutionDeProse()` le lit.
  const masqueEnClair = masquer(source, { regex: false });
  const exclus = definitionsSansTitre(masque);
  const decoupeurs = DECOUPEURS_A_TITRE.filter((nom) => !exclus.has(nom));
  const neutralises = retraitsNeutralises(masque);
  const retraits = RETRAITS_DE_TITRE.filter((nom) => !neutralises.has(nom));
  const debutsDeLigne = [];
  {
    let pos = 0;
    for (const l of masque.split('\n')) {
      debutsDeLigne.push(pos);
      pos += l.length + 1;
    }
  }
  const numeroDeLigne = (idx) => {
    let lo = 0;
    let hi = debutsDeLigne.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (debutsDeLigne[mid] <= idx) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };

  // 1. Tous les liages du fichier, avec leur expression et leur portée.
  const liages = [];
  MOTIF_LIAGE.lastIndex = 0;
  let m;
  while ((m = MOTIF_LIAGE.exec(masque)) !== null) {
    const apresEgal = m.index + m[0].length;
    const fin = finDInstruction(masque, apresEgal);
    liages.push({
      nom: m[1],
      debut: m.index,
      fin,
      rhs: masque.slice(apresEgal, fin),
      rhsBrut: source.slice(apresEgal, fin),
      portee: masque.slice(fin, finDuBlocEnglobant(masque, fin)),
      porteeEnClair: masqueEnClair.slice(fin, finDuBlocEnglobant(masque, fin)),
    });
  }

  // 2. Les porteurs de tranche : un liage dont l'expression appelle un
  //    découpeur à titre SANS retrait de titre, puis, par propagation, tout
  //    re-liage de ce porteur (`const plat = etape5();`).
  const porteurs = [];
  for (const l of liages) {
    if (!contientAppel(l.rhs, decoupeurs)) continue;
    if (contientAppel(l.rhs, retraits)) continue;
    const decoupeur = decoupeurs.find((nom) =>
      new RegExp(`\\b${echapper(nom)}\\s*\\(`).test(l.rhs)
    );
    // L'ancre de départ, quand l'appelant la fournit : la tranche n'a de TITRE
    // que si cette ancre en est un.
    const rang = ANCRES_DE_DEPART[decoupeur];
    if (rang !== undefined) {
      const args = argumentsDeLAppel(l.rhs, l.rhsBrut, decoupeur);
      if (args && args.length > rang && !ancreEstUnTitre(args[rang])) continue;
    }
    porteurs.push({
      source: l,
      nom: l.nom,
      portee: l.portee,
      porteeEnClair: l.porteeEnClair,
      decoupeur,
    });
  }
  for (let passe = 0; passe < 4; passe++) {
    let ajout = false;
    for (const p of [...porteurs]) {
      for (const l of liages) {
        if (l.debut < p.source.debut) continue;
        if (porteurs.some((q) => q.source === l && q.nom === l.nom)) continue;
        if (!estReliage(l.rhs, p.nom)) continue;
        if (!p.portee.includes(l.rhs)) continue;
        porteurs.push({
          source: p.source,
          nom: l.nom,
          portee: l.portee,
          porteeEnClair: l.porteeEnClair,
          decoupeur: p.decoupeur,
        });
        ajout = true;
      }
    }
    if (!ajout) break;
  }

  // 3. Un site par LIAGE d'origine dont un porteur — lui-même ou un re-liage —
  //    est asserté par une locution. L'exclusion STRUCTURELLE est là : une
  //    tranche découpée en blocs, comptée, ou lue par tout autre moyen que
  //    l'assertion d'une locution ne produit AUCUN site, parce que la ligne de
  //    titre y est sans effet.
  const retenus = new Map();
  for (const p of porteurs) {
    if (!locutionAssertee(p.portee, p.porteeEnClair, p.nom)) continue;
    if (retenus.has(p.source)) continue;
    retenus.set(p.source, p.decoupeur);
  }

  return [...retenus.entries()]
    .map(([liage, decoupeur]) => {
      const ligne = numeroDeLigne(liage.debut);
      return {
        ligne,
        // L'INSTRUCTION de liage entière, blancs aplatis — pas sa seule
        // première ligne : un liage enroulé se réduirait sinon à un
        // `const tranche = platir(` sans information, et la liste close du
        // balayage s'en trouverait aveugle à ce qui change dedans.
        extrait: extraitDe(source.slice(liage.debut, liage.fin)),
        variable: liage.nom,
        decoupeur,
      };
    })
    .sort((a, b) => a.ligne - b.ligne);
}
