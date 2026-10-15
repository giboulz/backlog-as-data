// Le contrôle des dispositions `corrigé (<sha>)` à l'Étape 6.6 — l'ancre des
// SHA légitimes, et le détecteur de mauvaise cible qui le précède.
//
// SKILL-76 (2026-08-27) a établi le fond du problème : `A..HEAD` ne veut dire
// « commits ajoutés depuis A » QUE si `A` est un ancêtre de `HEAD` — condition
// qu'un `--amend` (ou un rebase) détruit sans le signaler, la plage sortant
// quand même en `exit 0` et rendant, une fois la pointe éloignée, des commits
// ÉTRANGERS au ticket. Sa réponse était un prédicat
// (`git merge-base --is-ancestor <SHA_IMPL> HEAD`) joué AVANT la plage, et DEUX
// RÉGIMES de conduite branchés sur son code de sortie.
//
// ⚠️ SKILL-80 (2026-08-28) retire cette construction à deux régimes. Le défaut
// n'était pas la règle du régime réécrit (« le SHA annoncé doit être `HEAD` »)
// mais l'ANCRE elle-même : `<SHA_IMPL>` est relevé à l'Étape 6.1 et un amend, un
// rebase ou toute réécriture le périme. Les deux régimes rattrapaient cette
// caducité après coup, chacun avec son angle mort — la plage `<SHA_IMPL>..HEAD`
// offre des commits étrangers en régime réécrit (motif de SKILL-76), et `HEAD`
// seul est trop étroit dès qu'un second commit LICITE suit l'amend (le
// `chore(backlog): new <id>` qu'un finding classé E2 impose à l'implémenteur :
// ses corrections se retrouvent alors en `HEAD~1`, et le contrôle accusait un
// travail correct — specs/skill-80.md § Symptôme).
//
// L'ancre est désormais `main..HEAD`, sans condition : les commits propres à la
// branche du ticket. Mesuré au banc le 2026-08-28 (dépôt jetable), une mesure par
// question — aucun chiffre n'est reporté d'une question à une autre :
//   - après un `--amend` : bien défini, rend le seul commit de la branche ;
//   - après un REBASE sur une pointe avancée : `main..HEAD` rend 1 commit, là où
//     l'ancienne plage `<SHA_IMPL>..HEAD` en rendait 3, dont 2 ÉTRANGERS (des
//     commits que le `main` avancé venait d'apporter). C'est de ce cas-là, et de
//     lui seul, que vient le « 3 dont 2 étrangers » ;
//   - BRANCHE SŒUR : le commit sœur est simplement ABSENT de `main..HEAD` (aucun
//     comptage de `<SHA_IMPL>..HEAD` n'a été joué sur ce cas) ; `is-ancestor`
//     rendait 1 sur ce même SHA, d'où l'insuffisance de l'issue 1 de l'escalade ;
//   - cas de l'escalade : le SHA en `HEAD~1` y figure bien.
// Le contenu se vérifie sur le SHA ANNONCÉ, jamais sur la pointe
// (specs/skill-80.md, D1/D2/D3).
//
// ⚠️ Une borne que l'appartenance à `main..HEAD` ne donne PAS, et qu'il a fallu
// écrire à part : `<SHA_IMPL>` lui-même est membre de cette plage tant que le
// commit relu reste atteignable — c'est-à-dire dans le régime le plus fréquent,
// celui où l'implémenteur AJOUTE un commit de correction. L'ancienne plage
// `<SHA_IMPL>..HEAD` l'excluait par construction (elle sortait VIDE quand rien
// n'avait été ajouté) ; `main..HEAD` ne le fait pas. Sans borne explicite, un
// implémenteur qui n'a rien corrigé et réannonce le commit relu passait le
// contrôle. Mesuré au banc le 2026-08-28 : `main..HEAD` contient bien
// `<SHA_IMPL>` (9afaf3b), quand `<SHA_IMPL>..HEAD` rend une sortie vide. La puce
// exclut donc `<SHA_IMPL>` nommément, et le test ci-dessous le verrouille.
// L'exclusion ne coûte aucun cas licite : mesuré au même banc, la vraie
// correction ajoutée (0a6569a) survit à l'exclusion, et un `<SHA_IMPL>` ne peut
// par définition porter aucune correction — c'est le commit dont les findings
// sont sortis.
//
// ⚠️ Ce que SKILL-80 ne retire PAS : le prédicat lui-même, dont le rôle devient
// la détection du seul cas qui reste un branchement — l'exit **128**
// (`<SHA_IMPL>` n'est un objet connu d'AUCUNE branche du dépôt interrogé, donc
// `<WORKTREE_IMPL>` mal résolu), mesuré au banc par SKILL-76 puis reconfirmé le
// 2026-08-28. Lire ce 128 comme « pas 0 » certifierait le `HEAD` d'un arbre
// étranger. Le test « exit 128 » ci-dessous est celui de SKILL-76, conservé SANS
// RETOUCHE. La distinction exit 0 / exit 1 subsiste comme DIAGNOSTIC, jamais
// comme aiguillage — c'est ce que le test de structure vérifie.
//
// ⚠️ Finding 3 de la gate de SKILL-76, toujours valable : n'assertionne pas la
// PRÉSENCE de sous-chaînes là où c'est la STRUCTURE qui est prescrite. Cinq
// `toContain` y étaient satisfaits par la forme même que la spec condamnait
// (0 assertion rouge sur 5, rejoué au banc). Le test de structure ci-dessous
// compte et localise ; il ne se contente pas de chercher des mots.
//
// ⚠️ Chaque test documente la MUTATION-TÉMOIN qui doit le faire rougir
// (convention du dépôt, cf. sha-final-timing-coherence.test.js et
// desuivi-only-exception-coherence.test.js) — rejouée manuellement avant ce
// commit, pas seulement décrite (specs/skill-80.md, § Vérification).
//
// ⚠️ Bornés à la SEULE puce du contrôle (« Vérifie les `corrigé (<sha>)` » →
// « Chaque ligne a exactement une disposition »), jamais à toute l'Étape 6.6 :
// un mot présent ailleurs dans une section longue satisferait trivialement une
// regex non scopée — ce dépôt s'est déjà fait prendre deux fois (SKILL-66
// finding 2, SKILL-70 finding 1), rappelé par specs/skill-80.md § Tests.
//
// ⚠️ SKILL-125 (D7) — RE-POINTAGE, jamais suppression. Les commandes `git` de
// la puce sont parties dans `tools/sdd/gate.mjs` (verbe `dispositions`) : le
// skill ne prescrit plus qu'UN appel, et lit des CHAMPS. Chaque assertion qui
// portait sur une COMMANDE devient donc une garde de COMPORTEMENT, sur fixture,
// dans `__tests__/sdd-gate-coherence.test.js` — jamais une assertion textuelle
// sur le source de `gate.mjs`, qu'un simple commentaire satisferait
// (`memory/candidates/candidate-extraction-publiee-sans-garde-de-derive.md`).
// Ce qui portait sur une DOCTRINE reste ici, ancré sur la puce, réécrit sur les
// champs. Le re-pointage s'est fait ASSERTION PAR ASSERTION, pas `it` par `it` :
// chaque destination est nommée au-dessus de l'`it` concerné, et aucune garde
// n'est partie sans domicile. Les `describe` suivants (SKILL-105, SKILL-123) ne
// portent pas sur les commandes et restent inchangés.

import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  readNormalized,
  sectionEntre,
  platir,
  extractBlockAfterMarker,
} from './helpers/prompt-blocks.js';
import { DISPOSITIONS } from '../tools/review-log/write.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const SDD_FILE = 'commands/sdd-run-ticket.md';

const readSkill = () => readNormalized(REPO_ROOT, SDD_FILE);

// Bornée à "## Étape 6.6" → "## Étape 6.6.5" pour le test de non-régression
// (dernier test) qui porte sur le contrôle `U`/`R`, HORS de la puce du contrôle
// des dispositions.
const etape66 = (raw) =>
  sectionEntre(raw, '## Étape 6.6 — Registre de revue', '## Étape 6.6.5', SDD_FILE);

// Bornée à la SEULE puce du contrôle des `corrigé (<sha>)` — pas toute
// l'Étape 6.6, qui cite légitimement "corrigé" et des exemples de SHA
// ailleurs (le squelette du registre, la ligne "Chaque ligne a exactement une
// disposition").
const controlBullet = (raw) =>
  sectionEntre(
    raw,
    '- **Vérifie les `corrigé (<sha>)` avant de les recopier.**',
    '- Chaque ligne a exactement une disposition',
    SDD_FILE
  );

/** Nombre d'occurrences d'un motif global dans une tranche de texte. */
const compte = (texte, motif) => (texte.match(motif) || []).length;

/**
 * Les SOUS-PUCES de la puce du contrôle : toute ligne qui ouvre un item de
 * liste, la puce-racine elle-même exclue. C'est la forme qu'un branchement de
 * conduite prend dans ce skill (`- **Régime « ancêtre » (exit 0)** : …`), et
 * c'est donc elle qu'on inspecte plutôt qu'un mot-clé.
 */
const sousPuces = (bullet) =>
  bullet
    .split('\n')
    .slice(1)
    .filter((l) => /^\s*[-*] /.test(l));

// --- Détection d'un branchement écrit en PROSE (assertion (d) ci-dessous) -----
//
// Une conjonction de subordination HYPOTHÉTIQUE. `quand` en est volontairement
// absent : c'est la conjonction qui DÉCRIT les conditions d'apparition d'une
// valeur (« `ancestry` vaut `"unknown-object"` quand `<SHA_IMPL>` est inconnu »),
// ce qui n'est pas brancher une conduite dessus.
// ⚠️ SKILL-125 : cette exclusion ne se règle plus sur une phrase existante. Elle
// visait « sort en 128, pas en 1, QUAND `<SHA_IMPL>` est inconnu », partie avec
// les codes de sortie ; aucune phrase de la puce n'emploie plus `quand`
// aujourd'hui. Elle est maintenue par PRÉCAUTION, pour la même raison de fond.
const HYPOTHESE = /\b(si|s['’]il|sinon|selon que|selon le|dans ce cas|auquel cas)\b/i;

// Une référence au DIAGNOSTIC, ou à l'une de ses deux issues DIAGNOSTIQUES.
//
// ⚠️ SKILL-125 — RE-POINTÉ, et c'est le nerf de (d). Le prédicat
// `merge-base --is-ancestor` et ses codes de sortie ont quitté la puce : ils
// vivent dans `ancestryOf` (`tools/sdd/gate.mjs`), et la puce ne lit plus qu'un
// CHAMP, `ancestry`. Laissée sur l'ancien vocabulaire, cette regex ne matchait
// plus RIEN dans la puce — mesuré : zéro occurrence sur les 4 205 caractères
// qu'en rend `controlBullet` — donc (d) filtrait un ensemble VIDE quoi qu'on
// écrive, et la construction à deux régimes serait revenue dans le vocabulaire
// neuf (« Si `ancestry` vaut `"ancestor"`, … ; s'il vaut `"not-ancestor"`, … »)
// sans le moindre rouge. L'ancien vocabulaire est CONSERVÉ à côté du neuf : il
// reste la forme exacte qu'une régression restaurerait.
//
// ⛔ Seules les deux valeurs DIAGNOSTIQUES y figurent (`"ancestor"` et
// `"not-ancestor"`). `"unknown-object"` et `"error"` en sont absentes à dessein :
// ce sont les deux valeurs sur lesquelles une conduite DOIT se brancher (un
// STOP), et leur paragraphe est précisément la zone exemptée ci-dessous.
const ISSUE_DU_DIAGNOSTIC =
  /(`?ancestry`?|"ancestor"|"not-ancestor"|prédicat|is-ancestor|exit ?[01]\b|sorti[e]? en [01]\b|sort en [01]\b|code de sortie)/i;

/**
 * Le label qu'une sous-puce de BRANCHEMENT porte en tête (assertion (a)).
 * ⚠️ SKILL-125 : aux deux formes historiques — `- **Régime « ancêtre » (exit 0)**
 * : …` — s'ajoute celle du vocabulaire neuf, `- **`ancestry: "not-ancestor"`** :
 * …`, qu'aucune des deux premières n'attrape. Les deux valeurs de STOP en sont
 * exclues pour la même raison qu'en (d) : une sous-puce portant le STOP de
 * `"unknown-object"` serait légitime, pas un régime.
 */
const LABEL_DE_BRANCHEMENT = /\*\*Régime|exit 0|exit 1|"ancestor"|"not-ancestor"/;

/**
 * Le paragraphe ⛔ du mauvais arbre : la seule zone qui parle légitimement de ce
 * que vaut un diagnostic. ⚠️ SKILL-125 : son ancre était `⛔ **Exit 128` ; le
 * code de sortie a cédé la place au CHAMP `ancestry`, dont `"unknown-object"`
 * est la valeur qui porte ce 128. Ré-ancrer était obligatoire, pas cosmétique —
 * une ancre introuvable rend `''`, et `horsAvertissement128` découperait alors
 * la puce CARACTÈRE PAR CARACTÈRE (`split('')`), rendant l'assertion (d)
 * trivialement verte sur n'importe quel branchement.
 */
const ANCRE_AVERTISSEMENT = '⛔ **`ancestry: "unknown-object"`';
const avertissementMauvaisArbre = (bullet) => {
  const debut = bullet.indexOf(ANCRE_AVERTISSEMENT);
  if (debut === -1) return '';
  const fin = bullet.indexOf('\n\n', debut);
  return bullet.slice(debut, fin === -1 ? undefined : fin);
};

const horsAvertissement = (bullet) => {
  const zone = avertissementMauvaisArbre(bullet);
  return zone === '' ? bullet : bullet.split(zone).join(' ');
};

/**
 * Découpe en phrases. La borne exige une espace (ou une fin) APRÈS le point :
 * `main..HEAD` et `<SHA_IMPL>..HEAD` ne sont donc pas coupés en deux. Le
 * point-virgule est une borne à part entière — c'est lui qui sépare les deux
 * branches d'un branchement écrit en une seule phrase.
 */
const phrases = (texte) =>
  texte
    .split(/(?:[.;!?](?=\s|$)|\n\n)/)
    .map((p) => p.trim())
    .filter(Boolean);

describe('SKILL-80 — le contrôle des dispositions s’ancre sur `main..HEAD`, sans régime', () => {
  // Hérité de SKILL-76 (test 1) : la note fausse — « après un `--amend`, la
  // commande sort en erreur » — reste absente. Elle est ce qui avait fait
  // croire le contrôle auto-signalant (mesuré faux sur SKILL-70).
  // ⚠️ Mutation-témoin : réintroduire « dans ce cas la commande sort en
  // erreur » dans la puce → rouge. Rejouée.
  it('ne prétend plus qu’un `--amend` fait sortir la plage en erreur', () => {
    const bullet = controlBullet(readSkill());
    expect(
      bullet,
      'la puce affirme encore qu’un `--amend` fait sortir `log --oneline` en erreur — c’est faux (mesuré SKILL-70)'
    ).not.toMatch(/sort en erreur/i);
  });

  // Hérité de SKILL-76 (test 2), rôle redéfini par SKILL-80 (D2) : le prédicat
  // reste prescrit, mais pour détecter l'exit 128 — pas pour aiguiller.
  //
  // ⚠️ SKILL-125 (D7) — RE-POINTÉ. Le prédicat lui-même a quitté la puce : il
  // vit dans `ancestryOf` (`tools/sdd/gate.mjs`), et son COMPORTEMENT — les
  // quatre valeurs, et surtout `"unknown-object"` distinct de `"not-ancestor"` —
  // est gardé sur fixture par les tests 11 à 15 de
  // `__tests__/sdd-gate-coherence.test.js`. Ce qui reste ici est la DOCTRINE :
  // la puce doit nommer le champ `ancestry` et ses quatre valeurs, faute de quoi
  // l'orchestrateur lirait un JSON dont rien ne lui dit quoi faire.
  // ⚠️ Mutation-témoin : retirer du texte l'une des quatre valeurs (ou le nom du
  // champ) → rouge.
  it('nomme le champ `ancestry` et ses quatre valeurs', () => {
    const bullet = controlBullet(readSkill());
    expect(bullet, 'la puce ne nomme pas le champ `ancestry`').toMatch(/`ancestry`/);
    for (const valeur of ['ancestor', 'not-ancestor', 'unknown-object', 'error']) {
      expect(
        bullet,
        `la puce ne nomme pas la valeur \`"${valeur}"\` du champ \`ancestry\``
      ).toMatch(new RegExp(`"${valeur}"`));
    }
  });

  // Test 1 de specs/skill-80.md § Tests (D1) : l'ancre est `main..HEAD`, et
  // `<SHA_IMPL>..HEAD` n'est PLUS une commande à jouer — dans aucun régime.
  // C'est la plage qui offrait les commits d'un voisin une fois la pointe
  // éloignée (banc du 2026-08-28 : 3 commits rendus dont 2 étrangers, contre 1
  // pour `main..HEAD`).
  // ⚠️ SKILL-125 (D7) — RE-POINTÉ. La commande a quitté la puce : `rangeOf`
  // calcule la plage contre `--ref`, et c'est le COMPORTEMENT qui est gardé, sur
  // fixture — tests 17 (un commit déjà dans la ref est absent), 18 (un commit de
  // branche sœur est absent) et 20 (`--ref master` honoré) de
  // `__tests__/sdd-gate-coherence.test.js`. Le DÉFAUT `main`, lui, est gardé par
  // le test 31 (`parseArgs`), dans un champ nommé — ⛔ jamais par la recherche
  // d'un littéral `main..HEAD` dans le source de `gate.mjs`, qui n'y existera
  // jamais (la ref est paramétrée) et qu'un commentaire satisferait.
  // Reste ici la DOCTRINE : la puce dit toujours contre QUOI la plage se
  // calcule, et ne rappelle plus la plage périmée.
  // ⚠️ Mutation-témoin : réintroduire `<SHA_IMPL>..HEAD` dans la puce → rouge
  // (seconde assertion) ; retirer la mention du calcul contre `main` → rouge
  // (première).
  it('dit que la plage se calcule contre `main`, et ne rappelle plus `"<SHA_IMPL>..HEAD"`', () => {
    const bullet = controlBullet(readSkill());
    expect(
      platir(bullet),
      'la puce ne dit plus contre quoi `range` est calculé — l’ancre de D1 (`main`) est absente'
    ).toMatch(/`range` calcule contre\s+`main`/);
    expect(
      bullet,
      'la puce prescrit encore la plage `<SHA_IMPL>..HEAD`, périmée par tout amend ou rebase (D1)'
    ).not.toMatch(/<SHA_IMPL>\.\.HEAD/);
  });

  // Borne que l'appartenance à `main..HEAD` ne donne pas (cf. l'en-tête) :
  // `<SHA_IMPL>` est MEMBRE de la plage dans le régime le plus fréquent — celui
  // où l'implémenteur ajoute un commit de correction sans rien réécrire. Or il ne
  // peut porter aucune correction : c'est le commit relu, celui dont les findings
  // sont sortis. L'ancienne plage `<SHA_IMPL>..HEAD` l'excluait gratuitement (elle
  // sortait vide) ; la nouvelle doit l'exclure NOMMÉMENT, sans quoi une
  // disposition mensongère — la plus facile à produire — passe le contrôle.
  // ⚠️ Mutation-témoin : retirer de la puce la clause qui exclut `<SHA_IMPL>`
  // (« … n'est jamais une correction ») → rouge. Rejouée.
  it('exclut nommément `<SHA_IMPL>` — le commit relu n’est jamais une correction', () => {
    const bullet = controlBullet(readSkill());
    expect(
      bullet,
      'la puce n’exclut pas `<SHA_IMPL>` du jeu des SHA annonçables : il APPARTIENT pourtant à ' +
        '`main..HEAD` tant que le commit relu reste atteignable, et un implémenteur qui n’a rien ' +
        'corrigé peut le réannoncer sans être détecté'
    // Les `\s+` sont indispensables : la puce est enveloppée à ~80 colonnes, et
    // la clause tombe à cheval sur deux lignes. Une regex à espaces littéraux
    // passerait au vert le jour où un mot de plus décale l'enveloppe.
    ).toMatch(/<SHA_IMPL>[\s\S]{0,300}?n['’]est\s+(jamais|pas)\s+une\s+correction/);
    expect(
      bullet,
      'la puce n’explique pas POURQUOI `<SHA_IMPL>` est exclu (c’est le commit RELU) — sans la ' +
        'raison, la borne se relit comme une bizarrerie et se fera retirer'
    ).toMatch(/commit\s+\*{0,2}relu/i);
  });

  // Test 2 de specs/skill-80.md § Tests (D3) : le contenu se vérifie sur le SHA
  // ANNONCÉ. `show --stat HEAD` est ce qui fabriquait la fausse accusation du
  // § Symptôme — la pointe portant le `chore(backlog): new <id>`, il montrait
  // « zéro correction » sur un travail correct (banc du 2026-08-28 :
  // `show --stat HEAD` → `spec-e2.md | 1 +` ; `show --stat <sha annoncé>` →
  // `work.txt | 3 +++`).
  // ⚠️ SKILL-125 (D7) — RE-POINTÉ. `show --stat` a quitté la puce : c'est
  // `describeAnnounced` qui le joue, sur le SHA ANNONCÉ, et le COMPORTEMENT est
  // gardé sur fixture par le test 25 de `__tests__/sdd-gate-coherence.test.js`
  // (une fixture où `HEAD` diffère du SHA annoncé : `stat` et `subject` sont
  // ceux de l'annoncé). Reste ici la DOCTRINE : la puce dit sur QUOI le contenu
  // se lit — les champs `stat`/`subject` de l'entrée annoncée — et interdit
  // toujours la pointe.
  // ⚠️ Mutation-témoin : remettre « vérifie sur `show --stat HEAD` » (ou faire
  // lire le contenu « sur la pointe ») dans la puce → rouge.
  it('vérifie le contenu sur le SHA annoncé, jamais sur la pointe', () => {
    const bullet = controlBullet(readSkill());
    const plat = platir(bullet);
    expect(
      plat,
      'la puce ne dit plus que le contenu se lit sur les champs `stat`/`subject` du SHA ANNONCÉ (D3)'
    ).toMatch(/`stat`[\s\S]{0,80}?`subject`[\s\S]{0,120}?SHA \*\*annoncé\*\*/);
    expect(
      plat,
      'la puce n’interdit plus de vérifier le contenu SUR LA POINTE : celle-ci ne porte le bon commit que par coïncidence (D3)'
    ).toMatch(/pas sur la pointe/);
    expect(
      bullet,
      'la puce renvoie encore vers `show --stat HEAD` : ce n’est le bon commit que par coïncidence (D3)'
    ).not.toMatch(/show --stat HEAD/);
  });

  // Test 3 de specs/skill-80.md § Tests (D3, corollaire) : la règle « le SHA
  // annoncé doit être `HEAD` » a disparu — c'est elle qui bloquait le cycle sur
  // un travail correct dès qu'un second commit licite suivait l'amend.
  // ⚠️ Mutation-témoin : réintroduire « Le SHA annoncé **doit être `HEAD`** »
  // dans la puce → rouge. Rejouée.
  it('ne prescrit plus que le SHA annoncé doive être `HEAD`', () => {
    const bullet = controlBullet(readSkill());
    expect(
      bullet,
      'la puce impose encore que le SHA annoncé soit `HEAD` — faux dès qu’un `chore(backlog): new <id>` licite suit l’amend (D3)'
    ).not.toMatch(/doit être `HEAD`/);
  });

  // Test 4 de specs/skill-80.md § Tests (D2) — RÉÉCRITURE de l'assertion de
  // SKILL-76 (« deux puces `- **Régime …` distinctes, chacune portant sa propre
  // conduite »), devenue fausse : ce ticket la réécrit dans le même commit
  // plutôt que de la supprimer en silence (D8 du dépôt).
  //
  // Vérifie la STRUCTURE, pas la présence de sous-chaînes (finding 3 de la gate
  // de SKILL-76) : aucune conduite ne se branche sur le code de sortie, donc
  // (a) aucune sous-puce ne porte de label de régime ni de code de sortie,
  // (b) le mot « régime » n'apparaît plus qu'UNE fois — dans l'avertissement sur
  // l'exit 128, qui nie précisément en être un —
  // (c) chaque commande d'exploitation est prescrite UNE seule fois, donc pas
  // une fois par branche, et
  // (d) AUCUNE PHRASE ne conditionne quoi que ce soit au résultat du prédicat.
  //
  // (d) est le point qui manquait : (a)/(b)/(c) ne voient qu'un branchement écrit
  // en LISTE, ou qui emploie le mot « régime », ou qui redonne une commande par
  // branche. Or « une note en fin de puce » — de la PROSE — est exactement la
  // forme que specs/skill-76.md § C3 désignait comme celle qui avait rendu le
  // contrôle inopérant. Une phrase du type « Si le prédicat est sorti en 0, …
  // s'il est sorti en 1, … » défait D1, D2 et D3 d'un coup sans employer aucune
  // des chaînes que les autres tests cherchent. (d) l'attrape par sa FORME :
  // une conjonction de subordination hypothétique dans la même phrase qu'une
  // référence au prédicat ou à ses codes de sortie.
  //
  // Le ⛔ de l'exit 128 est la seule zone exemptée de (d) — c'est le seul endroit
  // qui doive légitimement parler des codes de sortie et de ce qu'ils valent. Pour
  // que cette exemption ne devienne pas la cachette du branchement qu'on vient
  // d'interdire, elle est bornée en retour : ce paragraphe ne prescrit RIEN sur le
  // SHA annoncé (assertion finale). Sa conduite à lui est un STOP, pas un choix de
  // contrôle.
  //
  // ⚠️ Mutation-témoin : restaurer la puce livrée par SKILL-76 (les deux puces
  // `- **Régime « ancêtre » (exit 0)** : …` / `- **Régime « amendé/réécrit »
  // (exit 1)** : …` avec leur conduite respective) → rouge. REJOUÉE, et voici ce
  // qu'elle rougit exactement, mesuré et non supposé : (a) deux sous-puces de
  // branchement au lieu de zéro, et (b) SEPT occurrences de « régime » au lieu
  // d'une. Les deux comptes de commandes, eux, restent à 1 dans cette forme
  // précise — SKILL-76 ne prescrivait qu'une plage et qu'un `show --stat`, la
  // seconde branche se contentant d'INTERDIRE la lecture de la première. Ils
  // gardent le cas voisin, non couvert par (a) et (b) : une conduite qui
  // redonnerait sa propre commande à chaque branche.
  //
  // ⚠️ SKILL-125 (D7) — RE-POINTAGE ASSERTION PAR ASSERTION. (a), (b), (d) et la
  // contre-borne restent ICI, intactes dans leur rôle : elles portent sur la
  // FORME de la puce, qui existe toujours. (c) — les deux `toBe(1)` comptant que
  // `log` et `show --stat` ne sont prescrits QU'UNE fois — part avec les
  // commandes : son domicile est désormais le source de `gate.mjs`, seul porteur
  // de ces commandes, et le compte y est fait par le `describe` « D7 — une seule
  // occurrence de chaque commande git d'exploitation dans gate.mjs » de
  // `__tests__/sdd-gate-coherence.test.js`. Garde conservée à l'identique (« une
  // conduite qui redonnerait sa propre commande à chaque branche »), seul son
  // porteur change. ⚠️ L'ancre de la zone exemptée change elle aussi : le code
  // de sortie 128 est devenu la valeur `"unknown-object"` du champ `ancestry` —
  // cf. `avertissementMauvaisArbre` en tête de fichier.
  //
  // ⚠️ « Intactes dans leur rôle » ne voulait PAS dire « inchangées dans leur
  // texte » : (a) et (d) sont des DÉTECTEURS, et leurs regards étaient réglés
  // sur le vocabulaire que ce ticket retire. Laissés tels quels, ils ne
  // matchaient plus rien dans la puce — (d) filtrait un ensemble vide, (a) un
  // label qui ne s'écrit plus — et ils auraient gardé le vide. Les deux motifs
  // sont donc re-pointés sur le champ `ancestry` et ses deux valeurs
  // DIAGNOSTIQUES, l'ancien vocabulaire conservé à côté ; cf.
  // `ISSUE_DU_DIAGNOSTIC` et `LABEL_DE_BRANCHEMENT` en tête de fichier. Le titre
  // de cet `it` nomme la forme historique ; sa portée est celle des deux motifs.
  //
  // ⚠️ Seconde mutation-témoin, celle qui a motivé (d) : remplacer la phrase
  // « Le SHA annoncé doit **appartenir** à cette plage : c'est le seul critère. »
  // par « Si le prédicat est sorti en 0, le SHA annoncé doit **appartenir** à
  // cette plage ; s'il est sorti en 1, ⛔ ne lis pas la plage — le SHA annoncé
  // doit alors être la pointe, et rien d'autre. » → rouge sur (d) SEULEMENT.
  // Rejouée : avant (d), cette mutation laissait la suite ENTIÈREMENT VERTE
  // (0 assertion sur 4, et les tests 1/2/3 muets puisqu'elle n'emploie aucune de
  // leurs chaînes) — c'est-à-dire une puce ayant repris les deux régimes.
  //
  // ⚠️ Troisième mutation-témoin, la même TRADUITE dans le vocabulaire neuf —
  // c'est elle qui a montré que (d) ne gardait plus rien : remplacer « Chaque
  // entrée d'`announced` porte ce qu'il faut lire : … » par « Si `ancestry` vaut
  // `"ancestor"`, le SHA annoncé doit **appartenir** à la plage ; s'il vaut
  // `"not-ancestor"`, ⛔ ne lis pas la plage — il doit alors être la pointe. »
  // → rouge sur (d). REJOUÉE, avant et après le re-pointage : AVANT, la suite
  // restait entièrement verte (la phrase n'emploie ni « prédicat », ni
  // « is-ancestor », ni « exit 0/1 », ni « code de sortie ») ; APRÈS, (d) la
  // rougit. Variante en sous-puces (`- **`ancestry: "ancestor"`** : …`) → rouge
  // sur (a).
  it('ne branche aucune conduite sur exit 0 / exit 1 — plus de construction à deux régimes', () => {
    const bullet = controlBullet(readSkill());

    const puceDeBranchement = sousPuces(bullet).filter((l) => LABEL_DE_BRANCHEMENT.test(l));
    expect(
      puceDeBranchement,
      'une sous-puce de la puce du contrôle porte encore un label de régime, un code de sortie, ou ' +
        'une valeur DIAGNOSTIQUE du champ `ancestry` : la conduite y est branchée sur le ' +
        'diagnostic (D2 la retire)'
    ).toEqual([]);

    expect(
      compte(bullet, /[Rr]égime/g),
      'le mot « régime » apparaît plus d’une fois dans la puce : la seule occurrence légitime est ' +
        'l’avertissement qui nie que le mauvais arbre en soit un (D2)'
    ).toBe(1);

    // (c) Les deux comptes de commandes ont suivi les commandes : ils vivent
    // dans `__tests__/sdd-gate-coherence.test.js` (cf. l'en-tête de cet `it`).

    // (d) Aucune PHRASE ne conditionne une conduite au résultat du diagnostic.
    const fautives = phrases(horsAvertissement(bullet)).filter(
      (p) => HYPOTHESE.test(p) && ISSUE_DU_DIAGNOSTIC.test(p)
    );
    expect(
      fautives,
      'une phrase de la puce conditionne la conduite au résultat du diagnostic (« si `ancestry` ' +
        'vaut `"ancestor"` … ; s’il vaut `"not-ancestor"` … », ou son ancêtre « si … exit 0 … ; ' +
        'si … exit 1 … ») : c’est la construction à deux régimes, réécrite en prose. D2 la retire ' +
        'dans TOUTES ses formes, pas seulement en sous-puces'
    ).toEqual([]);

    // Contre-borne de l'exemption ci-dessus : le ⛔ du mauvais arbre ne prescrit
    // rien sur le SHA annoncé — sinon il devient la cachette du branchement.
    expect(
      avertissementMauvaisArbre(bullet),
      'l’avertissement sur le mauvais arbre prescrit quelque chose au sujet du SHA annoncé : sa ' +
        'seule conduite est un STOP, et cette zone est exemptée du contrôle (d) — y écrire une ' +
        'règle de contrôle la sortirait de toute vérification'
    ).not.toMatch(/SHA annoncé/);
  });

  // Test 7 (finding 1 de la gate de reprise du 2026-08-27) : `merge-base
  // --is-ancestor` rend aussi 128 (pas seulement 0/1) quand `<SHA_IMPL>` est
  // inconnu du dépôt interrogé — mesuré au banc le 2026-08-27 :
  // `fatal: Not a valid commit name …`, exit 128. Un 128 lu comme « pas 0 »
  // certifierait le `HEAD` d'un arbre étranger (mauvais `<WORKTREE_IMPL>`).
  //
  // ⚠️ SKILL-125 (D7) — RÉÉCRIT sur le champ. Ce 128 est désormais la valeur
  // `ancestry: "unknown-object"`, et le triage qui la produit — une
  // pré-résolution `rev-parse --verify`, jamais une lecture de stderr — est
  // gardé sur fixture par les tests 13 et 14 de
  // `__tests__/sdd-gate-coherence.test.js`. L'AVERTISSEMENT, lui, reste dans la
  // puce, et il GAGNE le court-circuit de D3.3 : sur mauvais arbre, `range` et
  // `announced` sortent à `null`, donc il n'y a plus rien à exploiter — c'est
  // ce que l'ancien ordre textuel « le prédicat précède la plage » cherchait à
  // obtenir sans y parvenir.
  // ⚠️ Mutation-témoin : retirer l'avertissement, son `arrête-toi`, ou la phrase
  // du court-circuit → rouge.
  it('avertit que `ancestry: "unknown-object"` n’est PAS le régime amendé — arrête-toi', () => {
    const bullet = controlBullet(readSkill());
    const plat = platir(bullet);
    expect(
      bullet,
      'la valeur `"unknown-object"` n’est plus mentionnée dans la puce'
    ).toMatch(/"unknown-object"/);
    expect(
      plat,
      'la puce ne dit plus explicitement que `"unknown-object"` N’EST PAS le régime « amendé »'
    ).toMatch(/"unknown-object"`\*{0,2} n['’]est PAS le régime/i);
    expect(bullet, 'aucune instruction d’arrêt n’accompagne le mauvais arbre').toMatch(
      /arrête-toi/i
    );
    expect(
      plat,
      'la puce ne dit plus que sur mauvais arbre l’outil ne calcule RIEN d’autre (court-circuit D3.3) : ' +
        'sans cette phrase, l’orchestrateur exploiterait des faits vrais à propos du mauvais dépôt'
    ).toMatch(/`range` et `announced` sortent à `null`/);
  });

  // NON-RÉGRESSION (hérité de SKILL-76, test 5, ré-ancré par D1) : l'exigence
  // de vérifier avant de recopier subsiste.
  //
  // ⚠️ SKILL-125 (D7) — la seconde moitié de cet `it` (« le prédicat précède la
  // plage ») est REMPLACÉE par une garde plus forte, et non supprimée : le
  // COURT-CIRCUIT réel de D3.3, testé sur fixture par le test 47 de
  // `__tests__/sdd-gate-coherence.test.js` (`range: null` ET `announced: null`
  // sur `"unknown-object"`). L'ordre TEXTUEL ne garantissait plus rien une fois
  // les trois constats groupés dans un seul appel : les commandes ne sont plus
  // jouées l'une après l'autre par un lecteur, elles sont calculées par un
  // programme — c'est lui qui doit refuser de calculer.
  // ⚠️ Mutation-témoin : retirer la puce entière → rouge.
  it('non-régression — l’exigence de vérifier avant de recopier subsiste', () => {
    const raw = readSkill();
    expect(
      raw,
      'la puce "Vérifie les `corrigé (<sha>)` avant de les recopier." a disparu'
    ).toMatch(/Vérifie les `corrigé \(<sha>\)` avant de les recopier\./);
  });

  // NON-RÉGRESSION (hérité de SKILL-76, test 6) : le contrôle sur `U` (ligne
  // manquante) et la distinction `R`/`U` sont inchangés. Bornée à l'Étape 6.6
  // entière, HORS de la puce du contrôle des dispositions.
  // ⚠️ Mutation-témoin : retirer la ligne "Contrôle : U uniques = U disposés"
  // du squelette de registre, ou la définition de `R`/`U` → rouge. Vert avant
  // et après ce ticket.
  it('non-régression — le contrôle `U` et la distinction `R`/`U` restent inchangés', () => {
    const section = etape66(readSkill());
    expect(
      section,
      'la ligne "Contrôle : U uniques = U disposés" a disparu du squelette de registre'
    ).toMatch(/Contrôle : U uniques = U disposés/);
    expect(
      section,
      'la définition de `R` (remontées brutes) a disparu'
    ).toMatch(/`R` = les \*\*remontées brutes\*\*/);
    expect(
      section,
      'la définition de `U` (findings uniques après fusion) a disparu'
    ).toMatch(/`U` = les\s+findings\s+\*\*uniques après fusion\*\*/);
  });
});

// ============================================================================
// SKILL-105 (D2b) — la CELLULE du geste de portée conventionnelle.
//
// `SKILL-104 · E1 (finding 1)` : la règle de portée conventionnelle, projetée
// chez l'implémenteur et le relecteur, écrit qu'un tel geste « ne s'escalade
// pas » ; la section qui l'accueille impose l'inverse pour TOUT finding
// (« Chaque ligne a exactement une disposition, jamais vide »). Un finding levé
// dessus n'avait donc AUCUNE cellule. L'arbitrage n'ouvre pas de quatrième
// valeur : il NOMME celle que l'énuméré fournissait déjà — `escaladé — E1`.
// ============================================================================

// Bornée à la SEULE puce des dispositions, jamais à toute l'Étape 6.6 : la
// section cite légitimement `corrigé`, `E1` et `E2` ailleurs (le squelette du
// registre, la puce du contrôle des SHA) — une regex non scopée y serait
// trivialement verte. Même doctrine que `controlBullet` ci-dessus.
const puceDispositions = (raw) =>
  sectionEntre(
    raw,
    '- Chaque ligne a exactement une disposition',
    '- `0 finding` est une sortie parfaitement valide',
    SDD_FILE
  );

describe('SKILL-105 — D2b : l’Étape 6.6 nomme la cellule du geste conventionnel', () => {
  // ⚠️ Mutation-témoin : retirer la cellule → rouge.
  it('un finding levé sur un geste de PORTÉE CONVENTIONNELLE se dispose `escaladé — E1`', () => {
    const puce = platir(puceDispositions(readSkill()));
    expect(
      /portée conventionnelle/i.test(puce),
      `${SDD_FILE} § 6.6 : la puce des dispositions ne nomme plus le cas du ` +
        `geste de PORTÉE CONVENTIONNELLE — un finding levé dessus retrouve son ` +
        `absence de cellule (SKILL-104 · E1, finding 1).`
    ).toBe(true);
    expect(
      /se\s*dispose `escaladé — E1`/.test(puce),
      `${SDD_FILE} § 6.6 : la puce ne dit plus que ce finding se dispose ` +
        `\`escaladé — E1\`.`
    ).toBe(true);
  });

  // ⚠️ Mutation-témoin : rabattre le cas sur `corrigé` → rouge ici seulement.
  // Un `corrigé` sans correction brouille la seule colonne que le registre
  // existe pour porter (issue 2 de l'escalade, écartée à l'arbitrage).
  it('`corrigé` est explicitement écarté, AVEC son motif', () => {
    const puce = platir(puceDispositions(readSkill()));
    expect(
      /Pas `corrigé`/.test(puce),
      `${SDD_FILE} § 6.6 : la puce n'écarte plus explicitement \`corrigé\` ` +
        `pour ce cas.`
    ).toBe(true);
    expect(
      /brouille la seule colonne que le registre existe pour porter/.test(puce),
      `${SDD_FILE} § 6.6 : le MOTIF de l'exclusion de \`corrigé\` a disparu — ` +
        `une exclusion sans raison se fait retirer au ticket suivant.`
    ).toBe(true);
  });

  // Le déclenchement de l'Étape 6.6.5 qui s'ensuit est VOULU, pas un effet de
  // bord : « ce geste est-il vraiment conventionnel ? » est un arbitrage que
  // l'utilisateur doit rendre une fois.
  // ⚠️ Mutation-témoin : retirer la clause de déclenchement → rouge ici seule.
  it('le déclenchement de 6.6.5 est déclaré VOULU, avec sa source et l’omission de son 5e élément', () => {
    const puce = platir(puceDispositions(readSkill()));
    expect(
      /déclenchement de l'Étape\s*6\.6\.5[^.]*est \*\*voulu\*\*/.test(puce),
      `${SDD_FILE} § 6.6 : la puce ne déclare plus VOULU le déclenchement de ` +
        `l'Étape 6.6.5 que cette disposition entraîne — un lecteur le prendrait ` +
        `pour un effet de bord et chercherait à l'éviter.`
    ).toBe(true);
    expect(
      /source applicable est « \*\*registre\*\* »/.test(puce),
      `${SDD_FILE} § 6.6 : la puce ne nomme plus la source applicable en ` +
        `6.6.5 (« registre ») — l'orchestrateur ne sait pas quels éléments ` +
        `écrire.`
    ).toBe(true);
    expect(
      /diagnostic de méthode[^.]*\*\*omis\*\*/.test(puce),
      `${SDD_FILE} § 6.6 : la puce ne dit plus que le cinquième élément de la ` +
        `source « registre » (le diagnostic de méthode) est OMIS ici, sa ` +
        `condition n'étant pas remplie : la cause n'est pas une clause fausse ` +
        `de la spec.`
    ).toBe(true);
  });
});

describe('SKILL-105 — D2b : l’énuméré du skill est IDENTIQUE à `DISPOSITIONS` de write.mjs', () => {
  // C'est le garde de la frontière sur laquelle repose TOUT le refus de la
  // quatrième disposition (§ Hors-scope de specs/skill-105.md), et il n'existait
  // pas : l'énuméré du § Étape 6.8 et la constante de `tools/review-log/write.mjs`
  // — qui rejette à l'exécution toute valeur hors liste — pouvaient diverger
  // sans qu'aucun test ne bouge.
  //
  // ⛔ Écrit comme une ÉGALITÉ, jamais comme une présence : un test qui vérifie
  // seulement que les quatre valeurs sont là reste vert quand une cinquième
  // s'ajoute.
  //
  // ⚠️ Mutations : ajouter une valeur à l'énuméré du § 6.8 → rouge ; en ajouter
  // une à `DISPOSITIONS` → rouge.
  it('l’énuméré littéral du § Étape 6.8 est exactement `DISPOSITIONS`, ni plus ni moins', () => {
    const raw = readSkill();
    const section68 = sectionEntre(raw, '## Étape 6.8', '## Étape 7', SDD_FILE);
    const m = /`disposition` est un énuméré fermé\s*\n?\s*\(([^)]+)\)/.exec(section68);
    expect(
      m,
      `${SDD_FILE} § 6.8 : l'énuméré fermé des dispositions est introuvable — ` +
        `sans lui, ce test ne compare RIEN.`
    ).not.toBeNull();
    const litteral = m[1]
      .split('·')
      .map((s) => s.trim().replace(/^`|`$/g, ''))
      .filter((s) => s.length > 0);
    expect(
      litteral,
      `${SDD_FILE} § 6.8 : l'énuméré littéral (${litteral.join(', ')}) diffère ` +
        `de la constante DISPOSITIONS de tools/review-log/write.mjs ` +
        `(${DISPOSITIONS.join(', ')}), qui REJETTE à l'exécution toute valeur ` +
        `hors liste. Une divergence ici, c'est un cycle qui écrit une ` +
        `disposition que l'écrivain refusera — ou une quatrième cellule ouverte ` +
        `en prose sans son porteur.`
    ).toEqual([...DISPOSITIONS]);
  });
});

// ============================================================================
// SKILL-123 — la QUATRIÈME disposition, `écarté`, côté prose.
//
// Elle est posée par le CORRECTEUR pour un finding **faux** : son scénario ne se
// produit pas, ou son constat est démenti par le code. Ce n'est pas la case de
// « juste, mais pas grave » — ce cas-là reste `corrigé`.
//
// ⚠️ Le test d'égalité SKILL-105 · D2b ci-dessus n'est PAS modifié : il importe
// la constante. Mais il EXIGE que la prose du § 6.8 suive le passage de
// `DISPOSITIONS` à cinq valeurs. Ce n'est donc pas une non-régression à
// constater ici — c'est l'ORACLE de l'édition prescrite en D1 de
// specs/skill-123.md.
// ============================================================================

// Bornée à la SEULE puce du Contrôle `U`, distincte de `controlBullet`
// ci-dessus (qui borne la puce des `corrigé (<sha>)`) : c'est elle qui porte la
// clause de rejeu « Pour ça, et pour ça seulement ».
const puceControleU = (raw) =>
  sectionEntre(
    raw,
    '- La ligne **Contrôle** est obligatoire',
    '- La ligne **`git status` pendant la revue**',
    SDD_FILE
  );

// Le ⛔ de déclenchement de l'Étape 6.6.5 — son PREMIER paragraphe, jamais
// toute l'étape : le bloc `APPEL:escalade` et la prose qui suit citent
// légitimement d'autres dispositions.
const declencheur665 = (raw) =>
  sectionEntre(
    raw,
    "⛔ **Ne s'exécute que si le registre de l'Étape 6.6 porte au moins",
    '**Sous cette condition, et sous elle seule**',
    SDD_FILE
  );

// La puce **Verbatim** du bloc d'appel du correcteur — celle qui employait
// « écarter » pour nommer l'acte exactement INTERDIT.
const puceVerbatim = (raw) =>
  sectionEntre(raw, '- **Verbatim.**', '- **Sans attribution ni comptage.**', SDD_FILE);

// La puce du § Règles strictes qui redisait la règle réécrite.
const puceRejetSilencieux = (raw) =>
  sectionEntre(
    raw,
    "  - Aucun finding n'est **rejeté en silence**",
    '  - **Un seul tour** de revue.',
    SDD_FILE
  );

describe('SKILL-123 — la puce des dispositions ouvre la cellule `écarté`', () => {
  // ⚠️ Mutation-témoin : retirer la cellule → rouge.
  it('la puce nomme la cellule `écarté — hors critère`', () => {
    const puce = platir(puceDispositions(readSkill()));
    expect(
      /`écarté — hors critère : <justification>`/.test(puce),
      `${SDD_FILE} § 6.6 : la puce des dispositions n'ouvre pas la cellule ` +
        `\`écarté — hors critère : <justification>\` — la quatrième disposition ` +
        `reste inatteignable depuis le registre.`
    ).toBe(true);
  });

  // La seule fondation légitime d'un `écarté` est la FAUSSETÉ CONSTATÉE, et sa
  // justification CITE le constat. Sans cette exigence, la case devient celle de
  // « pas grave » — exactement ce que le ⛔ « Aucun rejet silencieux »
  // protégeait.
  // ⚠️ Mutation-témoin : retirer l'exigence de citation → rouge.
  it('la puce exige que la justification CITE un constat, et dit quoi faire sinon', () => {
    const puce = platir(puceDispositions(readSkill()));
    expect(
      /\*\*cite\*\*\s+(le|un) constat/.test(puce),
      `${SDD_FILE} § 6.6 : la puce n'exige plus que la justification d'un ` +
        `\`écarté\` CITE un constat — la case redevient celle du confort.`
    ).toBe(true);
    expect(
      /fichier:ligne/.test(puce),
      `${SDD_FILE} § 6.6 : la puce ne dit plus ce qu'est un constat cité ` +
        `(\`fichier:ligne\`, ou une commande et ce qu'elle rend).`
    ).toBe(true);
    expect(
      /réclam/i.test(puce),
      `${SDD_FILE} § 6.6 : la puce ne dit plus ce que fait l'orchestrateur ` +
        `quand la justification ne cite rien — le contrôle de forme n'a plus ` +
        `de conduite.`
    ).toBe(true);
  });

  // ⛔ La clause de NON-CONFUSION : un finding levé sur un geste de portée
  // conventionnelle reste `escaladé — E1`. Il n'est pas faux — il est hors
  // critère DE PORTÉE, ce qui est une décision de *quoi*. Sans cette clause, la
  // cellule neuve périme l'arbitrage de SKILL-105 (D2b) au commit suivant.
  // ⚠️ Mutation-témoin : rabattre ce cas sur `écarté` → rouge.
  it('la puce MAINTIENT la non-confusion : portée conventionnelle → `escaladé — E1`, pas `écarté`', () => {
    const puce = platir(puceDispositions(readSkill()));
    expect(
      /portée conventionnelle/i.test(puce) && /se\s*dispose `escaladé — E1`/.test(puce),
      `${SDD_FILE} § 6.6 : le geste de portée conventionnelle ne se dispose ` +
        `plus \`escaladé — E1\` — SKILL-105 · D2b est périmé.`
    ).toBe(true);
    expect(
      /`écarté` ne l['’]absorbe pas/.test(puce),
      `${SDD_FILE} § 6.6 : la puce ne dit plus que \`écarté\` N'ABSORBE PAS le ` +
        `cas du geste conventionnel — les deux cases se confondront.`
    ).toBe(true);
  });
});

// ============================================================================
// SKILL-123 — la non-confusion est aussi écrite CHEZ LE CORRECTEUR.
// ============================================================================
//
// ⛔ La clause ci-dessus vit dans le skill, que le CORRECTEUR ne lit jamais : le
// bloc `<!-- APPEL:impl-fix -->` ne lui fait lire que son mode d'emploi, § « Si
// tu es repris avec des findings ». Et l'orchestrateur, qui lit le skill,
// s'interdit explicitement de juger si un finding est faux (« tu n'as pas lu le
// diff ») : la clause y est INERTE, et absente là où la disposition se décide.
//
// Son domicile chez le correcteur est le ⚠️ qui suit la projection
// `PROJECTION:portee-conventionnelle` — celui qui donne sa case au finding levé
// malgré tout sur un tel geste. Son ⛔ énumérait les cases qu'il FERME
// (`corrigé`, sans suite) et n'avait pas été amendé pour la quatrième.
//
// ⚠️ Les DEUX modes d'emploi sont contrôlés : ce ⚠️ est hors du bloc
// `COMMUN:tri-findings`, donc rien d'autre ne garde son identité entre eux.
// ⚠️ Mutation-témoin : retirer `écarté` du ⛔ dans un SEUL des deux fichiers →
// rouge sur ce fichier-là, vert sur l'autre.

const MODES_EMPLOI = ['prompts/impl-same.md', 'prompts/impl-cross.md'];

// Bornée au SEUL ⚠️ qui donne sa case au geste conventionnel — pas à tout le
// fichier : le mot `écarté` y est partout légitime (c'est la quatrième ligne de
// la table de tri), une recherche plein-fichier serait vacue.
const puceCaseConventionnelle = (raw, fichier) =>
  sectionEntre(
    raw,
    '⚠️ **Un finding levé malgré tout sur un tel geste a bien une case**',
    '⚠️ **Trois « bandeaux » cohabitent dans ce fichier',
    fichier
  );

describe('SKILL-123 — la non-confusion `écarté` / portée conventionnelle est écrite CHEZ LE CORRECTEUR', () => {
  for (const fichier of MODES_EMPLOI) {
    it(`${fichier} : le ⛔ ferme aussi la case \`écarté\``, () => {
      const puce = platir(puceCaseConventionnelle(readNormalized(REPO_ROOT, fichier), fichier));
      // Non-régression : la case reste `E1`, et les deux cases déjà fermées le
      // restent.
      expect(
        /ligne \*\*E1\*\*/.test(puce),
        `${fichier} : le ⚠️ ne renvoie plus à la ligne **E1** de la table de tri.`
      ).toBe(true);
      expect(
        /ni `corrigé`/.test(puce),
        `${fichier} : le ⛔ ne ferme plus la case \`corrigé\`.`
      ).toBe(true);
      expect(
        /ni sans suite/.test(puce),
        `${fichier} : le ⛔ ne ferme plus le classement sans suite.`
      ).toBe(true);
      // Le geste conventionnel n'est pas FAUX — il est hors critère DE PORTÉE,
      // ce qui est une décision de *quoi*. C'est pourquoi `écarté` ne l'absorbe
      // pas : sans ce ⛔, un correcteur qui lit « son constat est démenti par le
      // code » (ligne `écarté` de la table) dispose `écarté — hors critère` avec
      // un `fichier:ligne` cité, la forme passe le contrôle de l'Étape 6.6, et
      // l'arbitrage que SKILL-105 · D2b voulait faire remonter une fois à
      // l'utilisateur n'est jamais demandé.
      expect(
        /ni `écarté`/.test(puce),
        `${fichier} : le ⛔ ne ferme PAS la case \`écarté\` pour un finding levé ` +
          `sur un geste de portée conventionnelle. C'est le seul endroit que le ` +
          `CORRECTEUR lit quand il pose la disposition : la clause du skill ` +
          `(§ 6.6) ne lui parvient jamais, et l'Étape 6.6.5 ne se déclenche pas ` +
          `sur un \`écarté\` — l'escalade que SKILL-105 · D2b exige disparaît.`
      ).toBe(true);
      expect(
        /hors critère \*?de portée\*?|hors critère \*de portée\*/i.test(puce),
        `${fichier} : le ⛔ ne dit plus POURQUOI \`écarté\` ne convient pas — le ` +
          `geste n'est pas FAUX, il est hors critère *de portée*, ce qui est une ` +
          `décision de *quoi*.`
      ).toBe(true);
    });
  }
});

describe('SKILL-123 — la puce Contrôle nomme DEUX motifs de rejeu, et rien de plus', () => {
  // ⚠️ Mutation-témoin : retirer le « et pour ça seulement » → rouge. Sans lui,
  // la clause devient une boucle de polissage — exactement ce que l'interdit
  // « un seul tour » ferme.
  it('la clause reste FERMÉE (« et pour ça seulement »)', () => {
    const puce = platir(puceControleU(readSkill()));
    expect(
      /et pour ça seulement/.test(puce),
      `${SDD_FILE} § 6.6 : la puce Contrôle ne borne plus le rejeu du bloc ` +
        `\`APPEL:impl-fix\` — elle ouvre une boucle de polissage.`
    ).toBe(true);
  });

  // ⚠️ Mutation : retirer le second motif → rouge. Un `écarté` informe A une
  // disposition : la clause d'origine (« restés sans disposition ») ne le
  // couvrait pas, donc le contrôle de forme de D1 n'aurait eu aucun geste.
  it('les DEUX motifs sont nommés : disposition manquante, et disposition informe', () => {
    const puce = platir(puceControleU(readSkill()));
    expect(
      /sans disposition/.test(puce),
      `${SDD_FILE} § 6.6 : le premier motif de rejeu (disposition MANQUANTE) a ` +
        `disparu.`
    ).toBe(true);
    expect(
      /disposition présente mais \*\*informe\*\*/.test(puce),
      `${SDD_FILE} § 6.6 : le second motif de rejeu (disposition présente mais ` +
        `INFORME) n'est pas nommé — un \`écarté\` sans constat cité n'a aucun ` +
        `geste pour être réclamé.`
    ).toBe(true);
  });

  // ⛔ La barrière d'intégration couvre les DEUX motifs. Celle d'origine était
  // conditionnée au seul écart numérique (« si les deux nombres diffèrent …
  // n'intègre pas ») ; le second motif, greffé APRÈS elle, déclenchait le rejeu
  // sans rien interdire. Or un `écarté` informe laisse l'équation boucler `✓`,
  // et l'Étape 6.7 n'a pour préconditions qu'un registre BOUCLÉ et un
  // `git status` propre — deux conditions qu'un tel registre satisfait. Sans
  // cette clause, le ticket s'intègre avec un `écarté` non fondé, et la fiche de
  // l'Étape 6.8 enregistre `disposition: "écarté"` sur un finding jamais
  // justifié — ce qui fausse le dépouillement que ce ticket existe pour rendre
  // falsifiable.
  // ⚠️ Mutation-témoin : retirer cette clause → rouge.
  it('la barrière « n’intègre pas » couvre AUSSI le second motif', () => {
    const puce = platir(puceControleU(readSkill()));
    expect(
      /vaut pour les DEUX motifs/.test(puce),
      `${SDD_FILE} § 6.6 : la barrière \`n'intègre pas\` reste conditionnée au ` +
        `seul écart numérique. Un \`écarté\` informe laisse l'équation boucler ` +
        `\`✓\` : le rejeu est prescrit, mais rien n'interdit d'enchaîner ` +
        `l'Étape 6.7 sans avoir obtenu la justification.`
    ).toBe(true);
    expect(
      /Étape 6\.7/.test(puce),
      `${SDD_FILE} § 6.6 : la clause ne nomme plus l'Étape 6.7 — l'orchestrateur ` +
        `ne sait pas ce qu'il doit retenir.`
    ).toBe(true);
    expect(
      /registre \*\*bouclé\*\*[\s\S]{0,80}?git status|git status[\s\S]{0,80}?registre \*\*bouclé\*\*/.test(
        puce
      ),
      `${SDD_FILE} § 6.6 : la clause ne dit plus POURQUOI elle est nécessaire — ` +
        `que les deux préconditions écrites de l'Étape 6.7 sont satisfaites par ` +
        `un registre à \`écarté\` informe.`
    ).toBe(true);
  });

  // ⛔ L'interdit « un seul tour » porte sur les RELECTEURS et reste intact :
  // aucun relecteur n'est respawné par ce rejeu.
  // ⚠️ Mutation : retirer ce rappel → rouge.
  it('l’interdit « un seul tour » sur les relecteurs est redit intact', () => {
    const puce = platir(puceControleU(readSkill()));
    // ⚠️ La borne est en NOMBRE DE CARACTÈRES, pas en `[^.]*` : la prose cite
    // « l'Étape 6.5 », dont le point couperait la phrase en deux et rendrait
    // l'assertion trivialement fausse.
    expect(
      /un seul tour[\s\S]{0,120}?relecteurs/i.test(puce),
      `${SDD_FILE} § 6.6 : la puce Contrôle ne redit plus que l'interdit ` +
        `« un seul tour » porte sur les RELECTEURS — le rejeu se lira comme une ` +
        `seconde vague de revue.`
    ).toBe(true);
  });
});

describe('SKILL-123 — `écarté` ne déclenche PAS l’Étape 6.6.5', () => {
  // C'est un CONSTAT, pas un oubli : `écarté` ne remonte rien à l'utilisateur.
  // ⚠️ Mutation-témoin : ajouter la disposition au ⛔ de déclenchement → rouge.
  it('le ⛔ de déclenchement ne mentionne pas `écarté`', () => {
    const bloc = declencheur665(readSkill());
    expect(
      /écart/i.test(bloc),
      `${SDD_FILE} § 6.6.5 : le ⛔ de déclenchement mentionne \`écarté\` — cette ` +
        `disposition ne remonte rien et ne doit ouvrir aucune escalade.`
    ).toBe(false);
    // Les trois sources restent celles d'avant ce ticket.
    expect(/escaladé — E1/.test(bloc)).toBe(true);
    expect(/escaladé — E3/.test(bloc)).toBe(true);
  });
});

describe('SKILL-123 — le § Règles strictes et le bloc d’appel cessent de contredire le tri à quatre cases', () => {
  // Le § Règles strictes redisait la règle réécrite, et devenait faux sur ses
  // DEUX moitiés : quatre dispositions désormais, et un relecteur qui pose bien
  // une sévérité. L'énumération des cases est RETIRÉE plutôt que rallongée — le
  // mode d'emploi de l'implémenteur en est le domicile, une troisième copie
  // divergerait.
  // ⚠️ Mutations-témoins : remettre « (E1/E2/E3) » ou « Personne ne juge la
  // gravité » dans la puce → rouge.
  it('la puce n’énumère plus les cases et ne dit plus « personne ne juge la gravité »', () => {
    const puce = platir(puceRejetSilencieux(readSkill()));
    expect(
      /\(E1\/E2\/E3\)/.test(puce),
      `${SDD_FILE} § Règles strictes : la puce énumère encore trois cases, ` +
        `alors que le tri en compte quatre — troisième copie divergente.`
    ).toBe(false);
    expect(
      /[Pp]ersonne ne juge la gravité/.test(puce),
      `${SDD_FILE} § Règles strictes : la puce dit encore « personne ne juge ` +
        `la gravité », alors que le relecteur POSE désormais une sévérité.`
    ).toBe(false);
    // Ce qui reste : le rejet silencieux est toujours interdit, et la gravité
    // se CONSTATE sans décider d'aucune disposition.
    expect(/rejeté en silence/.test(puce)).toBe(true);
    expect(
      /gravité se \*\*constate\*\*/.test(puce),
      `${SDD_FILE} § Règles strictes : la puce ne dit pas que la gravité se ` +
        `CONSTATE (le relecteur la pose) sans décider d'aucune disposition.`
    ).toBe(true);
  });

  // Le bloc d'appel ordonnait littéralement « trie (E1/E2/E3) » : consigne à
  // trois cases contre un mode d'emploi à quatre. Le parenthésage est retiré —
  // « trie » suffit, le tri est décrit dans le mode d'emploi que ce même bloc
  // fait lire.
  // ⚠️ Mutation-témoin : restaurer le parenthésage → rouge. Sans cette
  // retouche, la case `écarté` reste inatteignable pour qui suit son prompt.
  it('le bloc `APPEL:impl-fix` n’ordonne plus « trie (E1/E2/E3) »', () => {
    const bloc = extractBlockAfterMarker(readSkill(), '<!-- APPEL:impl-fix -->');
    expect(bloc, `${SDD_FILE} : bloc \`APPEL:impl-fix\` introuvable.`).not.toBeNull();
    expect(
      /trie \(E1\/E2\/E3\)/.test(bloc),
      `${SDD_FILE} § 6.5 : le bloc d'appel du correcteur énumère encore trois ` +
        `cases — il recevrait une consigne à trois cases et un mode d'emploi à ` +
        `quatre.`
    ).toBe(false);
    expect(
      /\btrie\b/.test(bloc),
      `${SDD_FILE} § 6.5 : le bloc d'appel n'ordonne plus de TRIER du tout.`
    ).toBe(true);
  });
});

describe('SKILL-123 — « écarter » ne désigne plus le rejet silencieux', () => {
  // Collision de vocabulaire, fermée dans le même commit : le mot « écarter »
  // désignait, dans ce fichier, l'acte exactement INTERDIT. Le verbe devient
  // « retirer » — sens inchangé, et `écarté` cesse de nommer deux actes opposés
  // dans le même corpus.
  // ⚠️ Mutation-témoin : restaurer « n'en écartes aucun » → rouge.
  it('la puce Verbatim dit « n’en retires aucun », jamais « n’en écartes aucun »', () => {
    const puce = platir(puceVerbatim(readSkill()));
    expect(
      /n['’]en écartes aucun/.test(puce),
      `${SDD_FILE} § 6.5 : la puce **Verbatim** emploie encore « écarter » pour ` +
        `l'acte INTERDIT, alors que \`écarté\` est désormais une disposition ` +
        `LÉGITIME. Le même mot nomme deux actes opposés.`
    ).toBe(false);
    expect(
      /finding écarté ici/.test(puce),
      `${SDD_FILE} § 6.5 : « un finding écarté ici est un rejet silencieux » ` +
        `subsiste — même collision.`
    ).toBe(false);
    expect(
      /n['’]en retires aucun/.test(puce),
      `${SDD_FILE} § 6.5 : la puce **Verbatim** n'interdit plus de retirer un ` +
        `finding au moment de composer \`<FINDINGS_BRUTS>\`.`
    ).toBe(true);
    expect(
      /finding retiré ici est un rejet silencieux/.test(puce),
      `${SDD_FILE} § 6.5 : le motif de l'interdit (« un rejet silencieux dont ` +
        `personne ne verrait la trace ») a disparu avec le verbe.`
    ).toBe(true);
  });
});
