// SKILL-183 — lecture partagée de `.claude/flow.json` (`tools/flow/config.mjs`,
// specs/skill-183.md, § Portée 1 et § Tests).
//
// Nommé d'après son SUJET : la forme admise de `flow.json` et la présence des
// scripts npm qu'il nomme. Fichiers écrits dans un dossier temporaire par test,
// jamais dans l'arbre de ce dépôt — que SKILL-233 lit seulement, pour son
// propre `.claude/flow.json`.
//
// ⚠️ Convention D3 : chaque assertion porte en commentaire la MUTATION qui doit
// la faire rougir.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, afterEach } from 'vitest';
import * as config from '../tools/flow/config.mjs';

const { readFlowConfig, checkScripts, FlowConfigError } = config;
// Construit par son code, jamais écrit en littéral : un U+FEFF est invisible à
// l'affichage (finding 3 de la revue de SKILL-183).
const BOM = String.fromCharCode(0xfeff);

const dossiers = [];
function projet({ flow, pkg } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill183-config-'));
  dossiers.push(dir);
  if (flow !== undefined) {
    fs.mkdirSync(path.join(dir, '.claude'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.claude', 'flow.json'), flow);
  }
  if (pkg !== undefined) fs.writeFileSync(path.join(dir, 'package.json'), pkg);
  return dir;
}
afterEach(() => {
  while (dossiers.length) fs.rmSync(dossiers.pop(), { recursive: true, force: true });
});

// Lève-t-il une FlowConfigError dont le message nomme le fichier ?
function attendreErreur(fn, fichier) {
  let err = null;
  try {
    fn();
  } catch (e) {
    err = e;
  }
  expect(err, 'une FlowConfigError était attendue').not.toBeNull();
  expect(err).toBeInstanceOf(FlowConfigError);
  expect(err.message).toContain(fichier);
  return err;
}

// SKILL-184 (§ Tests existants retouchés) : les `toEqual` stricts sur le retour
// de `readFlowConfig` passent en `toMatchObject` plus une assertion explicite
// sur la clé testée — une clé ajoutée (`send` ici, `verify` en SKILL-185) ne les
// fait plus rougir. `{ present: false }` reste en `toEqual` : un fichier absent
// ne porte aucune clé, quelle que soit la liste de `KNOWN_KEYS`.
describe('SKILL-183 — readFlowConfig : formes acceptées', () => {
  // ⚠️ Mutation : lever sur fichier absent, ou rendre `{ present: true }` → rouge.
  it('fichier absent → { present: false }', () => {
    expect(readFlowConfig(projet())).toEqual({ present: false });
  });

  // ⚠️ Mutation : rendre `deploy` trié, filtré ou recopié autrement → rouge.
  it('{ "deploy": ["a"] } → deploy: ["a"]', () => {
    const r = readFlowConfig(projet({ flow: '{ "deploy": ["a"] }' }));
    expect(r).toMatchObject({ present: true });
    expect(r.deploy).toEqual(['a']);
  });

  // ⚠️ Mutation : traiter un objet vide comme une config invalide → rouge.
  it('{} → deploy: null (clé absente)', () => {
    const r = readFlowConfig(projet({ flow: '{}' }));
    expect(r).toMatchObject({ present: true });
    expect(r.deploy).toBeNull();
  });

  // ⚠️ Mutation : retirer le retrait du BOM de tête → JSON.parse lève → rouge.
  it('même contenu précédé d’un BOM UTF-8 → accepté', () => {
    const r1 = readFlowConfig(projet({ flow: BOM + '{ "deploy": ["a"] }' }));
    expect(r1).toMatchObject({ present: true });
    expect(r1.deploy).toEqual(['a']);
    const r2 = readFlowConfig(projet({ flow: BOM + '{}' }));
    expect(r2).toMatchObject({ present: true });
    expect(r2.deploy).toBeNull();
  });

  // ⚠️ Mutation : restreindre le jeu de caractères (ex. refuser `:` ou `.`) → rouge.
  it('noms du jeu de caractères admis (`:`, `_`, `.`, `-`) → acceptés dans l’ordre', () => {
    const r = readFlowConfig(projet({ flow: '{ "deploy": ["lint:ratchet", "type_check", "e2e.ci", "b-1"] }' }));
    expect(r).toMatchObject({ present: true });
    expect(r.deploy).toEqual(['lint:ratchet', 'type_check', 'e2e.ci', 'b-1']);
  });
});

describe('SKILL-184 — readFlowConfig : clé `send`', () => {
  // ⚠️ Mutation : laisser `send` hors de `KNOWN_KEYS` → FlowConfigError → rouge.
  it('{ "send": true } → send: true', () => {
    const r = readFlowConfig(projet({ flow: '{ "send": true }' }));
    expect(r).toMatchObject({ present: true });
    expect(r.send).toBe(true);
  });

  // ⚠️ Mutation : rendre `false` ou `undefined` pour une clé absente → rouge.
  it('clé absente → send: null', () => {
    const r1 = readFlowConfig(projet({ flow: '{}' }));
    expect(r1).toMatchObject({ present: true });
    expect(r1.send).toBeNull();
    const r2 = readFlowConfig(projet({ flow: '{ "deploy": ["a"] }' }));
    expect(r2.send).toBeNull();
  });

  // L'opt-in est PAR CLÉ : `send` seul n'engage pas `/deploy`.
  // ⚠️ Mutation : déduire `deploy` de `send` → rouge.
  it('{ "send": true } seul → deploy: null', () => {
    expect(readFlowConfig(projet({ flow: '{ "send": true }' })).deploy).toBeNull();
  });

  // ⚠️ Mutation : accepter toute valeur vraie (`!!x`) ou `false` → rouge.
  for (const [nom, valeur] of [
    ['false', 'false'],
    ['1', '1'],
    ['"oui"', '"oui"'],
    ['null', 'null'],
  ]) {
    it(`send = ${nom} → FlowConfigError nommant le fichier et la clé`, () => {
      const err = attendreErreur(
        () => readFlowConfig(projet({ flow: `{ "send": ${valeur} }` })),
        path.join('.claude', 'flow.json')
      );
      expect(err.message).toContain('send');
      // SKILL-233 (Portée 1) : retirer la clé ne décline plus, elle fait
      // refuser /send. ⚠️ Mutation : garder « retirer la clé pour décliner » → rouge.
      expect(err.message).not.toContain('décliner');
    });
  }

  // ⚠️ Mutation : faire de `send` et `deploy` deux clés exclusives → rouge.
  it('{ "deploy": [...], "send": true } accepté, les deux clés rendues', () => {
    const r = readFlowConfig(projet({ flow: '{ "deploy": ["lint", "build"], "send": true }' }));
    expect(r).toMatchObject({ present: true });
    expect(r.deploy).toEqual(['lint', 'build']);
    expect(r.send).toBe(true);
  });
});

describe('SKILL-185 — readFlowConfig : clé `verify`', () => {
  const FICHIER = path.join('.claude', 'flow.json');

  // ⚠️ Mutation : laisser `verify` hors de `KNOWN_KEYS` → FlowConfigError → rouge ;
  // la rendre triée, filtrée ou recopiée autrement → rouge.
  it('{ "verify": [...] } → verify: la liste, dans l’ordre', () => {
    const r = readFlowConfig(projet({ flow: '{ "verify": ["typecheck", "test", "lint:ratchet"] }' }));
    expect(r).toMatchObject({ present: true });
    expect(r.verify).toEqual(['typecheck', 'test', 'lint:ratchet']);
  });

  // ⚠️ Mutation : rendre `undefined` ou `[]` pour une clé absente → rouge.
  it('clé absente → verify: null', () => {
    const r1 = readFlowConfig(projet({ flow: '{}' }));
    expect(r1).toMatchObject({ present: true });
    expect(r1.verify).toBeNull();
    const r2 = readFlowConfig(projet({ flow: '{ "deploy": ["a"], "send": true }' }));
    expect(r2.verify).toBeNull();
  });

  // L'opt-in est PAR CLÉ : `verify` seul n'engage ni `/deploy` ni `/send`.
  // ⚠️ Mutation : déduire `deploy` ou `send` de `verify` → rouge.
  it('{ "verify": [...] } seul → deploy: null, send: null', () => {
    const r = readFlowConfig(projet({ flow: '{ "verify": ["test"] }' }));
    expect(r.deploy).toBeNull();
    expect(r.send).toBeNull();
  });

  // Même forme et mêmes refus que `deploy`.
  const cas = [
    // ⚠️ Mutation : accepter un tableau vide → rouge.
    ['verify vide', '{ "verify": [] }'],
    // ⚠️ Mutation : accepter une chaîne ou null → rouge.
    ['verify non-tableau (chaîne)', '{ "verify": "test" }'],
    ['verify non-tableau (null)', '{ "verify": null }'],
    // ⚠️ Mutation : ne pas vérifier le type des éléments → rouge.
    ['élément non-chaîne', '{ "verify": ["test", 3] }'],
    // ⚠️ Mutation : accepter la chaîne vide → rouge.
    ['élément vide', '{ "verify": ["test", ""] }'],
    // ⚠️ Mutation : retirer le contrôle SCRIPT_NAME_RE sur `verify` → rouge.
    ['hors jeu de caractères (a&b)', '{ "verify": ["a&b"] }'],
    ['hors jeu de caractères (espace)', '{ "verify": ["a b"] }'],
  ];
  for (const [nom, contenu] of cas) {
    it(`${nom} → FlowConfigError nommant le fichier et la clé`, () => {
      const err = attendreErreur(() => readFlowConfig(projet({ flow: contenu })), FICHIER);
      expect(err.message).toContain('verify');
    });
  }

  // ⚠️ Mutation : faire de `verify` une clé exclusive de `deploy` ou `send` → rouge.
  it('coexistence `deploy` + `send` + `verify` : les trois clés rendues', () => {
    const r = readFlowConfig(projet({ flow: '{ "deploy": ["lint", "build"], "send": true, "verify": ["test"] }' }));
    expect(r).toMatchObject({ present: true });
    expect(r.deploy).toEqual(['lint', 'build']);
    expect(r.send).toBe(true);
    expect(r.verify).toEqual(['test']);
  });
});

// SKILL-278 (specs/skill-278.md, D1, § Portée 1) — `verifyCible` : le nom du
// script de `verify` qui est la suite de tests, ciblé par `verify.mjs` et
// joué complet par `send.mjs` sous verrou.
describe('SKILL-278 — readFlowConfig : clé `verifyCible`', () => {
  const FICHIER = path.join('.claude', 'flow.json');

  // ⚠️ Mutation : laisser `verifyCible` hors de `KNOWN_KEYS` → FlowConfigError
  // → rouge ; la rendre transformée → rouge.
  it('verifyCible présente dans `verify` → rendue telle quelle', () => {
    const r = readFlowConfig(projet({ flow: '{ "send": true, "verify": ["typecheck", "test"], "verifyCible": "test" }' }));
    expect(r).toMatchObject({ present: true });
    expect(r.verifyCible).toBe('test');
    expect(r.verify).toEqual(['typecheck', 'test']);
  });

  // ⚠️ Mutation : rendre `undefined` pour une clé absente, ou altérer une autre
  // clé quand elle est absente → rouge.
  it('verifyCible absente → verifyCible: null, autres clés inchangées', () => {
    const r = readFlowConfig(projet({ flow: '{ "deploy": ["a"], "send": true, "verify": ["test"] }' }));
    expect(r.verifyCible).toBeNull();
    expect(r.deploy).toEqual(['a']);
    expect(r.send).toBe(true);
    expect(r.verify).toEqual(['test']);
    expect(r.snapshot).toBeNull();
    expect(readFlowConfig(projet({ flow: '{}' })).verifyCible).toBeNull();
  });

  const refus = [
    // ⚠️ Mutation : accepter un nombre → rouge.
    ['nombre', '{ "verify": ["test"], "verifyCible": 3 }'],
    // ⚠️ Mutation : accepter un tableau (forme de `verify`) → rouge.
    ['tableau', '{ "verify": ["test"], "verifyCible": ["test"] }'],
    // ⚠️ Mutation : accepter null → rouge.
    ['null', '{ "verify": ["test"], "verifyCible": null }'],
    // ⚠️ Mutation : accepter la chaîne vide → rouge.
    ['chaîne vide', '{ "verify": ["test"], "verifyCible": "" }'],
    // ⚠️ Mutation : ne pas exiger l'appartenance à `verify` → rouge.
    ['absente de verify', '{ "verify": ["typecheck"], "verifyCible": "test" }'],
    // ⚠️ Mutation : accepter la clé sans `verify` → rouge.
    ['verify absent', '{ "send": true, "verifyCible": "test" }'],
  ];
  for (const [nom, contenu] of refus) {
    it(`${nom} → FlowConfigError nommant le fichier et la clé`, () => {
      const err = attendreErreur(() => readFlowConfig(projet({ flow: contenu })), FICHIER);
      expect(err.message).toContain('verifyCible');
      // Le refus de la FORME, pas celui d'une clé inconnue.
      expect(err.message).not.toContain('clé(s) inconnue(s)');
    });
  }

  // Le jeu de caractères est contrôlé AVANT l'appartenance à `verify` : le
  // message nomme le jeu, pas l'absence. ⚠️ Mutation : retirer le contrôle
  // SCRIPT_NAME_RE (le refus retombe sur « absente de verify ») → rouge.
  it('hors SCRIPT_NAME_RE → FlowConfigError qui nomme le jeu de caractères', () => {
    const err = attendreErreur(
      () => readFlowConfig(projet({ flow: '{ "verify": ["test"], "verifyCible": "a&b" }' })),
      FICHIER
    );
    expect(err.message).toContain('verifyCible');
    expect(err.message).toContain('jeu de caractères');
  });
});

describe('SKILL-196 — readFlowConfig : clé `snapshot`', () => {
  const FICHIER = path.join('.claude', 'flow.json');

  // C1 — ⚠️ Mutation : laisser `snapshot` hors de `KNOWN_KEYS` → FlowConfigError
  // → rouge ; rendre `copy` trié ou filtré → rouge ; rendre `undefined` au lieu
  // de `[]` quand `copy` est absent → rouge.
  it('C1 — { deploy, snapshot: { copy } } → copy rendu tel quel ; snapshot: {} → copy: []', () => {
    const r1 = readFlowConfig(projet({ flow: '{ "deploy": ["a"], "snapshot": { "copy": [".env.local", "cfg/x.json"] } }' }));
    expect(r1.snapshot).toEqual({ copy: ['.env.local', 'cfg/x.json'] });
    expect(r1.deploy).toEqual(['a']);
    const r2 = readFlowConfig(projet({ flow: '{ "deploy": ["a"], "snapshot": {} }' }));
    expect(r2.snapshot).toEqual({ copy: [] });
  });

  // C2 — ⚠️ Mutation : accepter `snapshot` sans `deploy` → rouge.
  // Le refus doit être celui de la RÈGLE, pas celui d'une clé inconnue de
  // premier niveau (refus que rendrait un `KNOWN_KEYS` sans `snapshot`).
  it('C2 — snapshot sans deploy → FlowConfigError nommant les deux clés', () => {
    for (const flow of ['{ "snapshot": {} }', '{ "send": true, "snapshot": { "copy": [".env.local"] } }']) {
      const err = attendreErreur(() => readFlowConfig(projet({ flow })), FICHIER);
      expect(err.message).toContain('snapshot');
      expect(err.message).toContain('deploy');
      expect(err.message).not.toContain('clé(s) inconnue(s)');
    }
  });

  // C3 — refus. Chaque cas a sa mutation : accepter un non-objet, un `copy`
  // non tableau, une entrée vide ou non chaîne, un `..` derrière `/` ou `\`, un
  // chemin absolu (racine, UNC, lettre de lecteur) → rouge.
  const refus = [
    ['snapshot non objet (tableau)', '"snapshot": [".env.local"]'],
    ['snapshot non objet (chaîne)', '"snapshot": ".env.local"'],
    ['snapshot non objet (null)', '"snapshot": null'],
    ['snapshot non objet (true)', '"snapshot": true'],
    ['copy non tableau (chaîne)', '"snapshot": { "copy": ".env.local" }'],
    ['copy non tableau (null)', '"snapshot": { "copy": null }'],
    ['entrée vide', '"snapshot": { "copy": [""] }'],
    ['entrée non chaîne', '"snapshot": { "copy": [3] }'],
    ['.. en tête (../x)', '"snapshot": { "copy": ["../x"] }'],
    ['.. au milieu (a/../b)', '"snapshot": { "copy": ["a/../b"] }'],
    ['.. derrière \\ (a\\..\\b)', '"snapshot": { "copy": ["a\\\\..\\\\b"] }'],
    ['.. seul', '"snapshot": { "copy": [".."] }'],
    ['absolu /x', '"snapshot": { "copy": ["/x"] }'],
    ['absolu \\x', '"snapshot": { "copy": ["\\\\x"] }'],
    ['UNC \\\\srv\\x', '"snapshot": { "copy": ["\\\\\\\\srv\\\\x"] }'],
    ['lecteur C:/x', '"snapshot": { "copy": ["C:/x"] }'],
    ['lecteur C:\\x', '"snapshot": { "copy": ["C:\\\\x"] }'],
    ['lecteur sans séparateur C:x', '"snapshot": { "copy": ["C:x"] }'],
    // Ensemble de sous-clés fermé, comme celui de premier niveau : une faute de
    // frappe (`cpoy`) ne doit pas faire un snapshot sans copie en silence.
    ['sous-clé inconnue', '"snapshot": { "cpoy": [".env.local"] }'],
  ];
  for (const [nom, frag] of refus) {
    it(`C3 — ${nom} → FlowConfigError nommant le fichier et la clé`, () => {
      const err = attendreErreur(() => readFlowConfig(projet({ flow: `{ "deploy": ["a"], ${frag} }` })), FICHIER);
      expect(err.message).toContain('snapshot');
      // Pas le refus d'une clé de premier niveau inconnue : celui de la forme.
      expect(err.message).not.toContain('clé(s) inconnue(s)');
    });
  }

  // Le refus de `..` porte sur un SEGMENT, pas sur une sous-chaîne : un nom de
  // fichier qui contient deux points reste admis. ⚠️ Mutation : refuser sur
  // `includes('..')` → rouge.
  it('C3 — un segment qui contient « .. » sans valoir « .. » est admis', () => {
    const r = readFlowConfig(projet({ flow: '{ "deploy": ["a"], "snapshot": { "copy": ["a..b/c", ".env..local"] } }' }));
    expect(r.snapshot.copy).toEqual(['a..b/c', '.env..local']);
  });

  // C4 — ⚠️ Mutation : rendre `undefined` ou `{ copy: [] }` pour une clé
  // absente → rouge.
  it('C4 — snapshot absent → snapshot: null', () => {
    expect(readFlowConfig(projet({ flow: '{ "deploy": ["a"] }' })).snapshot).toBeNull();
    expect(readFlowConfig(projet({ flow: '{}' })).snapshot).toBeNull();
  });
});

// SKILL-286 (specs/skill-286.md, D3 et § Portée 3) — `aBlanc: { sauter }`, les
// étapes que `/deploy --a-blanc` ne lance jamais. Le mode normal l'ignore mais
// la valide, comme toute clé.
describe('SKILL-286 — readFlowConfig : clé `aBlanc`', () => {
  const FICHIER = path.join('.claude', 'flow.json');

  // 7 — ⚠️ Mutation : laisser `aBlanc` hors de `KNOWN_KEYS` → FlowConfigError →
  // rouge ; rendre `sauter` trié ou filtré → rouge.
  it('7 — aBlanc admise et rendue, `sauter` dans l’ordre', () => {
    const r = readFlowConfig(projet({ flow: '{ "deploy": ["test", "build", "packages:sync"], "aBlanc": { "sauter": ["packages:sync", "test"] } }' }));
    expect(r.aBlanc).toEqual({ sauter: ['packages:sync', 'test'] });
    expect(r.deploy).toEqual(['test', 'build', 'packages:sync']);
  });

  // 7 — ⚠️ Mutation : rendre `undefined`, ou `{ sauter: [] }`, pour une clé
  // absente → rouge.
  it('7 — aBlanc absente → aBlanc: null', () => {
    const r = readFlowConfig(projet({ flow: '{ "deploy": ["a"] }' }));
    expect(r).toHaveProperty('aBlanc');
    expect(r.aBlanc).toBeNull();
  });

  // 7 — ⚠️ Mutation : rendre `undefined` au lieu de `[]` quand `sauter` est absent → rouge.
  it('7 — `sauter` absent → []', () => {
    expect(readFlowConfig(projet({ flow: '{ "deploy": ["a"], "aBlanc": {} }' })).aBlanc).toEqual({ sauter: [] });
  });

  // 7 — le test « fichier absent → { present: false } » (SKILL-183, plus haut)
  // reste vert sans retouche : aucun champ `aBlanc` sur un fichier absent.

  // 8 — refus. ⚠️ Mutation : accepter un non-objet, une sous-clé intruse, un
  // `sauter` non tableau, un nom hors `deploy`, ou `aBlanc` sans `deploy` → rouge.
  // Le refus est celui de la FORME, jamais celui d'une clé de premier niveau inconnue.
  const refus = [
    ['aBlanc non objet (tableau)', '{ "deploy": ["a"], "aBlanc": ["a"] }'],
    ['aBlanc non objet (null)', '{ "deploy": ["a"], "aBlanc": null }'],
    ['aBlanc non objet (true)', '{ "deploy": ["a"], "aBlanc": true }'],
    ['sous-clé intruse', '{ "deploy": ["a"], "aBlanc": { "sautre": ["a"] } }'],
    ['sauter non tableau (chaîne)', '{ "deploy": ["a"], "aBlanc": { "sauter": "a" } }'],
    ['sauter non tableau (null)', '{ "deploy": ["a"], "aBlanc": { "sauter": null } }'],
    ['nom hors deploy', '{ "deploy": ["a"], "aBlanc": { "sauter": ["b"] } }'],
    ['nom non chaîne', '{ "deploy": ["a"], "aBlanc": { "sauter": [3] } }'],
    ['aBlanc sans deploy', '{ "send": true, "aBlanc": { "sauter": [] } }'],
  ];
  for (const [nom, flow] of refus) {
    it(`8 — ${nom} → FlowConfigError nommant le fichier et \`aBlanc\``, () => {
      const err = attendreErreur(() => readFlowConfig(projet({ flow })), FICHIER);
      expect(err.message).toContain('aBlanc');
      expect(err.message).not.toContain('clé(s) inconnue(s)');
    });
  }

  // 8 — le message d'un nom hors `deploy` nomme ce nom.
  // ⚠️ Mutation : un message générique (« `aBlanc.sauter` porte un nom absent
  // de `deploy` »), sans le nom refusé → rouge.
  it('8 — nom hors deploy : le message nomme le nom refusé', () => {
    const err = attendreErreur(
      () => readFlowConfig(projet({ flow: '{ "deploy": ["a"], "aBlanc": { "sauter": ["packages:sync"] } }' })),
      FICHIER
    );
    expect(err.message).toContain('packages:sync');
  });
});

describe('SKILL-183 — readFlowConfig : config invalide → FlowConfigError', () => {
  const FICHIER = path.join('.claude', 'flow.json');
  const cas = [
    // ⚠️ Mutation : avaler l'erreur de JSON.parse → rouge.
    ['JSON invalide', '{ "deploy": [ '],
    // ⚠️ Mutation : `typeof x === 'object'` sans exclure null → rouge.
    ['null', 'null'],
    // ⚠️ Mutation : ne pas exclure les tableaux du « c'est un objet » → rouge.
    ['[]', '[]'],
    ['"x"', '"x"'],
    // ⚠️ Mutation : ignorer les clés inconnues (ensemble ouvert) → rouge.
    ['clé inconnue (deplyo)', '{ "deplyo": ["a"] }'],
    // ⚠️ Mutation : accepter un tableau vide → rouge.
    ['deploy vide', '{ "deploy": [] }'],
    ['deploy non-tableau (chaîne)', '{ "deploy": "a" }'],
    ['deploy non-tableau (null)', '{ "deploy": null }'],
    // ⚠️ Mutation : ne pas vérifier le type des éléments → rouge.
    ['élément non-chaîne', '{ "deploy": ["a", 3] }'],
    // ⚠️ Mutation : accepter la chaîne vide → rouge.
    ['élément vide', '{ "deploy": ["a", ""] }'],
    // ⚠️ Mutation : retirer le contrôle `^[A-Za-z0-9:_.-]+$` → rouge.
    ['hors jeu de caractères (a&b)', '{ "deploy": ["a&b"] }'],
    ['hors jeu de caractères (espace)', '{ "deploy": ["a b"] }'],
  ];
  for (const [nom, contenu] of cas) {
    it(`${nom} → FlowConfigError nommant le fichier`, () => {
      const dir = projet({ flow: contenu });
      attendreErreur(() => readFlowConfig(dir), FICHIER);
    });
  }

  // SKILL-185 (§ Tests existants retouchés) : `verify` y devient admise ; le cas
  // prend une autre clé inconnue.
  // ⚠️ Mutation : un message générique qui ne nomme pas la clé fautive → rouge.
  it('le message d’une clé inconnue nomme la clé', () => {
    const err = attendreErreur(() => readFlowConfig(projet({ flow: '{ "deploy": ["a"], "verifie": ["b"] }' })), FICHIER);
    expect(err.message).toContain('verifie');
  });

  // ⚠️ Mutation : un message qui ne nomme pas l'élément fautif → rouge.
  it('le message d’un nom hors jeu de caractères nomme ce nom', () => {
    const err = attendreErreur(() => readFlowConfig(projet({ flow: '{ "deploy": ["a&b"] }' })), FICHIER);
    expect(err.message).toContain('a&b');
  });
});

describe('SKILL-183 — checkScripts', () => {
  const PKG = JSON.stringify({ scripts: { lint: 'x', build: 'y', 'lint:ratchet': 'z' } });

  // ⚠️ Mutation : rendre `null` ou les noms présents → rouge.
  it('tous présents → []', () => {
    expect(checkScripts(['lint', 'build', 'lint:ratchet'], projet({ pkg: PKG }))).toEqual([]);
  });

  // ⚠️ Mutation : rendre les présents au lieu des absents → rouge.
  it('un absent → son nom', () => {
    expect(checkScripts(['lint', 'e2e', 'build'], projet({ pkg: PKG }))).toEqual(['e2e']);
  });

  // ⚠️ Mutation : lever sur `scripts` absent au lieu de tout déclarer absent → rouge.
  it('package.json sans scripts → tous', () => {
    expect(checkScripts(['a', 'b'], projet({ pkg: '{ "name": "x" }' }))).toEqual(['a', 'b']);
  });

  // ⚠️ Mutation : une clé héritée d'Object.prototype (`toString`) comptée présente → rouge.
  it('un nom hérité du prototype n’est pas un script présent', () => {
    expect(checkScripts(['toString'], projet({ pkg: PKG }))).toEqual(['toString']);
  });

  // ⚠️ Mutation : rendre tous absents au lieu de lever → rouge.
  it('package.json absent → FlowConfigError', () => {
    attendreErreur(() => checkScripts(['a'], projet()), 'package.json');
  });

  // ⚠️ Mutation : avaler l'erreur de JSON.parse → rouge.
  it('package.json JSON invalide → FlowConfigError', () => {
    attendreErreur(() => checkScripts(['a'], projet({ pkg: '{ "scripts": ' })), 'package.json');
  });

  // ⚠️ Mutation : ne pas retirer le BOM de package.json → rouge.
  it('package.json précédé d’un BOM → lu', () => {
    expect(checkScripts(['lint', 'e2e'], projet({ pkg: BOM + PKG }))).toEqual(['e2e']);
  });
});

describe('SKILL-183 — sansBom (exporté, partagé avec deploy.mjs)', () => {
  // ⚠️ Mutation : ne plus l'exporter (deploy.mjs réécrirait son propre retrait),
  // ou retirer un autre caractère que U+FEFF de tête → rouge.
  it('retire un BOM de tête et lui seul', () => {
    expect(typeof config.sansBom).toBe('function');
    expect(config.sansBom(BOM + '{}')).toBe('{}');
    expect(config.sansBom('{}')).toBe('{}');
    expect(config.sansBom('x' + BOM)).toBe('x' + BOM);
    expect(config.sansBom('')).toBe('');
  });
});

// SKILL-233 (§ Portée 3) — `/send` exige `flow.json` : ce dépôt porte le sien,
// suivi par git, avec `send`. Lu en place (lecture seule), jamais écrit.
describe('SKILL-233 — le .claude/flow.json de ce dépôt', () => {
  const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

  // ⚠️ Mutation : supprimer le fichier, ou le gitignorer → rouge.
  it('existe et est suivi par git', () => {
    expect(fs.existsSync(path.join(REPO_ROOT, '.claude', 'flow.json'))).toBe(true);
    const r = spawnSync('git', ['ls-files', '.claude/flow.json'], { cwd: REPO_ROOT, encoding: 'utf8' });
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout.trim()).toBe('.claude/flow.json');
  });

  // ⚠️ Mutation : retirer la clé `send` → rouge.
  it('readFlowConfig le lit avec send === true', () => {
    const r = readFlowConfig(REPO_ROOT);
    expect(r.present).toBe(true);
    expect(r.send).toBe(true);
  });
});
