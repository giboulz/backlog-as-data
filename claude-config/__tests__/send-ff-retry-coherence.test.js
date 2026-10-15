// SKILL-164 — `/send` Étape 4 : un fast-forward refusé parce que `main` a
// seulement AVANCÉ ne stoppe pas, il reboucle (Étape 3 → 3.5 → Étape 4), borné
// à 5 tentatives. Tout autre refus garde son arrêt.
//
// ⚠️ Chaque test nomme sa MUTATION-témoin (convention D3), rejouée à
// l'implémentation. Ancres bornées à leur section, jamais un `includes` sur le
// fichier entier ; texte aplati par `platir` (prose enroulée à la main).

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { readNormalized, sectionEntre, platir } from './helpers/prompt-blocks.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.join(__dirname, '..');
const SEND = 'commands/send.md';
const RUN_TICKET = 'commands/sdd-run-ticket.md';

// La tranche rendue par `sectionEntre` commence par sa ligne de titre : on la
// retire, pour qu'une locution assertée ne soit pas satisfaite par le titre.
function corps(s) {
  return s.split('\n').slice(1).join('\n');
}

function etape4() {
  return sectionEntre(
    readNormalized(REPO_ROOT, SEND),
    '## Étape 4 — Fast-forward dans main',
    '### Étape 4.5',
    SEND
  );
}

// Les blocs de code de la section (contenu seul).
function blocs(section) {
  return [...section.matchAll(/```[a-z]*\n([\s\S]*?)```/g)].map((m) => m[1]);
}

// La puce « Exit 1 » : de son repère au repère de la puce « Exit 0 ».
function puceExit1(section) {
  const flat = platir(section);
  const a = flat.indexOf('**Exit 1**');
  const b = flat.indexOf('**Exit 0**');
  expect(a, `${SEND} § Étape 4 : puce « **Exit 1** » introuvable.`).toBeGreaterThan(-1);
  expect(b, `${SEND} § Étape 4 : puce « **Exit 0** » introuvable.`).toBeGreaterThan(a);
  return flat.slice(a, b);
}

function puceExit0(section) {
  const flat = platir(section);
  const b = flat.indexOf('**Exit 0**');
  expect(b, `${SEND} § Étape 4 : puce « **Exit 0** » introuvable.`).toBeGreaterThan(-1);
  return flat.slice(b);
}

describe('SKILL-164 — /send Étape 4 : ff refusé parce que main a avancé', () => {
  // Mutation-témoin : retirer la commande `git merge-base --is-ancestor main
  // HEAD` du bloc de code → rouge.
  it('T1 — le prédicat `git merge-base --is-ancestor main HEAD` est dans un bloc de code', () => {
    const dansBloc = blocs(etape4()).some((b) => b.includes('git merge-base --is-ancestor main HEAD'));
    expect(dansBloc, `${SEND} § Étape 4 : le prédicat n'est dans aucun bloc de code.`).toBe(true);
  });

  // Mutation-témoin : retirer « rejouer l'Étape 3 » ou la mention de l'Étape 3.5
  // de la puce « Exit 1 » → rouge.
  it('T2 — l\'exit 1 prescrit de rejouer l\'Étape 3 ET renvoie à l\'Étape 3.5', () => {
    const puce = puceExit1(etape4());
    expect(/rejouer l'Étape 3(?![.\d])/.test(puce), `${SEND} : la puce « Exit 1 » ne renvoie plus à l'Étape 3.`).toBe(true);
    expect(puce.includes('Étape 3.5'), `${SEND} : la puce « Exit 1 » ne renvoie plus à l'Étape 3.5.`).toBe(true);
  });

  // Mutation-témoin : retirer la borne `5 tentatives` (ou l'arrêt à
  // l'épuisement) de la puce « Exit 1 » → rouge.
  it('T3 — la borne 5 et l\'arrêt à l\'épuisement sont énoncés', () => {
    const puce = puceExit1(etape4());
    expect(puce.includes('5 tentatives'), `${SEND} : la borne « 5 tentatives » a disparu.`).toBe(true);
    expect(puce.includes('**stopper**'), `${SEND} : l'arrêt à l'épuisement de la borne a disparu.`).toBe(true);
    expect(
      puce.includes('git rev-parse --short main'),
      `${SEND} : le message d'épuisement ne nomme plus la pointe de main.`
    ).toBe(true);
  });

  // Mutation-témoin : supprimer la branche « Exit 0 / autre code » → rouge.
  it('T4 — l\'exit 0 ou un autre code du prédicat garde un arrêt', () => {
    const puce = puceExit0(etape4());
    expect(puce.includes('autre code'), `${SEND} : la branche « exit 0 / autre code » a disparu.`).toBe(true);
    expect(puce.includes('**stopper'), `${SEND} : cette branche ne stoppe plus.`).toBe(true);
  });

  // Mutation-témoin : écrire `--no-ff` (ou un `git merge` sans `--ff-only`)
  // dans la section → rouge.
  it('T5 — aucun `--no-ff`, tout `git merge` porte `--ff-only`', () => {
    const section = etape4();
    expect(section.includes('--no-ff'), `${SEND} § Étape 4 : \`--no-ff\` présent.`).toBe(false);
    const merges = section.split('\n').filter((l) => /git (-C \S+ )?merge(?!-)\s/.test(l));
    expect(merges.length, `${SEND} § Étape 4 : aucune commande \`git merge\` trouvée.`).toBeGreaterThan(0);
    for (const l of merges) {
      expect(l.includes('--ff-only'), `${SEND} § Étape 4 : « ${l.trim()} » sans --ff-only.`).toBe(true);
    }
  });

  // Mutation-témoin : retirer l'exception de l'Étape 4 de la puce « Exit code
  // non-zéro » des Règles strictes → rouge.
  it('T6 — les Règles strictes nomment l\'exception de l\'Étape 4 à côté de celle de l\'Étape 3', () => {
    const regles = platir(
      readNormalized(REPO_ROOT, SEND).slice(readNormalized(REPO_ROOT, SEND).indexOf('## Règles strictes'))
    );
    const i = regles.indexOf('Exit code non-zéro à n\'importe quelle étape');
    expect(i, `${SEND} : la puce « Exit code non-zéro » a disparu.`).toBeGreaterThan(-1);
    const puce = regles.slice(i);
    expect(puce.includes('Étape 3'), `${SEND} : l'exception de l'Étape 3 a disparu.`).toBe(true);
    expect(
      puce.includes('merge --ff-only') && puce.includes('Étape 4'),
      `${SEND} : l'exception du fast-forward de l'Étape 4 n'est plus nommée.`
    ).toBe(true);
  });

  // Mutation-témoin : retirer l'une des deux phrases (relevé refait après
  // chaque re-rebase ; Étape 6.8 après un ff constaté réussi) → rouge.
  it('T7 — la sous-section `<sha_final>` prescrit le relevé refait ET l\'Étape 6.8 après ff réussi', () => {
    const sous = platir(
      corps(
        sectionEntre(
          readNormalized(REPO_ROOT, RUN_TICKET),
          "### Le `<sha_final>` se relève APRÈS le rebase de `/send`, jamais avant",
          '---',
          RUN_TICKET
        )
      )
    );
    expect(
      sous.includes('refais ce relevé après chaque re-rebase'),
      `${RUN_TICKET} : le relevé refait après chaque re-rebase n'est plus prescrit.`
    ).toBe(true);
    expect(
      sous.includes('seul le dernier vaut'),
      `${RUN_TICKET} : « seul le dernier vaut » a disparu.`
    ).toBe(true);
    expect(
      sous.includes("n'enchaîne l'Étape 6.8 qu'après un fast-forward constaté réussi"),
      `${RUN_TICKET} : l'Étape 6.8 n'est plus conditionnée à un ff constaté réussi.`
    ).toBe(true);
    expect(
      sous.includes('appel shell séparé'),
      `${RUN_TICKET} : l'appel shell séparé n'est plus prescrit.`
    ).toBe(true);
  });
});
