// SKILL-203 — le verrou qui sérialise les `/send` délégués sur un même dépôt
// (`tools/flow/verrou.mjs`, specs/skill-203.md, § Décision, § Portée 1 et
// § Tests, V1 à V10).
//
// Nommé d'après son SUJET : la prise par création exclusive (`openSync 'wx'`),
// l'attente sans signal (retente à intervalle fixe), le jugement d'orphelin
// (PID mort, âge), le retrait d'un orphelin sous re-lecture identique, et la
// libération qui ne retire que son propre contenu.
//
// Sur un dossier temporaire RÉEL ; horloge, `sleep`, `pidVivant` et
// `heureDemarrage` (SKILL-282) injectés —
// aucune attente réelle, aucun processus réel sauf au cas V1 « réel », qui
// rejoue sur la plateforme courante le constat de la § Décision (signal `0`
// de `process.kill` comme test d'existence).
//
// ⚠️ Convention D3 : chaque assertion porte en commentaire la MUTATION qui doit
// la faire rougir.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, afterEach } from 'vitest';
import {
  VERROU_FICHIER,
  VERROU_RETENTE_MS,
  VERROU_ATTENTE_MAX_MS,
  VERROU_PEREMPTION_MS,
  pidVivant,
  jugerOrphelin,
  prendreVerrou,
  libererVerrou,
  fichierVerrou,
  cheminsJournal,
  JOURNAL_INSTABLES,
  DOSSIER_INSTABLES,
  VERROU_RAPPEL_MS,
  BRANCHE_DEPLOY,
  fichierReservation,
  estDeploy,
  decrireBlocage,
  heureDemarrage,
  VERROU_IDENTITE_MS,
  VERROU_IDENTITE_MARGE_MS,
} from '../tools/flow/verrou.mjs';

const dossiers = [];
function tmp(prefixe) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), prefixe));
  dossiers.push(d);
  return d;
}
afterEach(() => {
  while (dossiers.length) fs.rmSync(dossiers.pop(), { recursive: true, force: true });
});

const T0 = 1_700_000_000_000;
const erreur = (code) => Object.assign(new Error(code), { code });
const detenteurJson = (o) => `${JSON.stringify(o)}\n`;

/**
 * Banc : un fichier de verrou dans un dossier temporaire, une horloge que le
 * `sleep` injecté avance de la durée demandée, un `onSleep(n)` appelé après
 * le n-ième sleep (1-based) pour faire évoluer le détenteur.
 */
function banc(opts = {}) {
  const dir = tmp('skill203-verrou-');
  const fichier = path.join(dir, VERROU_FICHIER);
  const etat = { t: T0, sleeps: [], lignes: [], lignesT: [] };
  const deps = {
    fichier,
    branche: 'claude/moi',
    pid: 4242,
    now: () => etat.t,
    sleep: async (ms) => {
      etat.sleeps.push(ms);
      // SKILL-280 : l'attente derrière un vivant est sans borne — un garde-fou
      // du banc arrête une boucle qu'une mutation rendrait infinie (sans lui,
      // des promesses résolues aussitôt affament la boucle d'événements et le
      // timeout de vitest ne tombe jamais).
      if (etat.sleeps.length > (opts.maxSleeps ?? 20_000)) throw new Error('banc : boucle d’attente sans fin');
      etat.t += opts.pas ?? ms;
      if (opts.onSleep) opts.onSleep(etat.sleeps.length, fichier, etat);
    },
    pidVivant: opts.pidVivant ?? (() => true),
    // SKILL-282 : heure de démarrage inconnue par défaut — le régime de D3
    // (SKILL-280) ; aucun processus réel interrogé.
    heureDemarrage: opts.heureDemarrage ?? (() => null),
    fs: opts.fs ?? fs,
    say: (s) => {
      etat.lignes.push(s);
      etat.lignesT.push({ t: etat.t, s });
    },
  };
  return { dir, fichier, etat, deps };
}

// ---------------------------------------------------------------------------
describe('SKILL-203 — constantes', () => {
  // ⚠️ Mutation : changer un nom de fichier ou une durée tranchée → rouge.
  it('valent les valeurs tranchées à la maturation', () => {
    expect(VERROU_FICHIER).toBe('flow-send.lock');
    expect(VERROU_RETENTE_MS).toBe(5_000);
    expect(VERROU_ATTENTE_MAX_MS).toBe(1_800_000);
    expect(VERROU_PEREMPTION_MS).toBe(3_600_000);
    // SKILL-280 (D3, D5) : rappel toutes les 10 min, libellé du deploy.
    expect(VERROU_RAPPEL_MS).toBe(600_000);
    expect(BRANCHE_DEPLOY).toBe('/deploy');
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-203 — V1 pidVivant', () => {
  // ⚠️ Mutation : rendre false quand kill passe → rouge.
  it('kill qui passe → true, et le signal passé est 0', () => {
    const vus = [];
    expect(pidVivant(123, (p, s) => vus.push([p, s]))).toBe(true);
    expect(vus).toEqual([[123, 0]]);
  });

  // ⚠️ Mutation : traiter ESRCH comme vivant → rouge.
  it('ESRCH → false', () => {
    expect(
      pidVivant(123, () => {
        throw erreur('ESRCH');
      })
    ).toBe(false);
  });

  // ⚠️ Mutation : lire EPERM comme « mort » → rouge.
  it('EPERM → true (le processus existe, on n’a pas le droit de le signaler)', () => {
    expect(
      pidVivant(123, () => {
        throw erreur('EPERM');
      })
    ).toBe(true);
  });

  // ⚠️ Mutation : lire toute erreur comme « mort » → rouge (dans le doute, on ne vole pas).
  it('autre erreur → true', () => {
    expect(
      pidVivant(123, () => {
        throw erreur('EINVAL');
      })
    ).toBe(true);
  });

  // Constat de la § Décision rejoué sur la plateforme courante, par le
  // `process.kill` par défaut. ⚠️ Mutation : un défaut qui n'appelle pas
  // `process.kill` (ex. toujours true) → le PID d'un processus terminé passe
  // pour vivant → rouge.
  it('réel : le processus courant est vivant, un processus terminé est mort', () => {
    expect(pidVivant(process.pid)).toBe(true);
    const fini = spawnSync(process.execPath, ['-e', '0']);
    expect(fini.status).toBe(0);
    expect(pidVivant(fini.pid)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-203 — V2 jugerOrphelin', () => {
  const vivant = () => true;
  const mort = () => false;
  // SKILL-282 : heure de démarrage inconnue → jugement de SKILL-280 (D3).
  const inconnue = () => null;

  // ⚠️ Mutation : ignorer la règle du PID mort → rouge.
  it('PID mort → orphelin, motif pid-mort, détenteur rendu', () => {
    const contenu = detenteurJson({ pid: 77, branche: 'claude/b', ts: T0 });
    const j = jugerOrphelin({ contenu, mtimeMs: T0, now: T0 + 1000, pidVivant: mort });
    expect(j.orphelin).toBe(true);
    expect(j.motif).toBe('pid-mort');
    expect(j.detenteur).toMatchObject({ pid: 77, branche: 'claude/b', ts: T0 });
  });

  // SKILL-280 (D3) : la règle d'âge de SKILL-203 ne s'applique plus à un
  // détenteur lisible, sans bail, dont le PID est vivant — cas « âge 3 h »
  // de la section SKILL-280 ci-dessous. ⚠️ Mutation : la rétablir → rouge.
  it('PID vivant et ts à VERROU_PEREMPTION_MS + 1 → NON orphelin (SKILL-280, D3)', () => {
    const contenu = detenteurJson({ pid: 77, branche: 'claude/b', ts: T0 });
    const j = jugerOrphelin({ contenu, mtimeMs: T0, now: T0 + VERROU_PEREMPTION_MS + 1, pidVivant: vivant, heureDemarrage: inconnue });
    expect(j.orphelin).toBe(false);
    expect(j.motif).toBe(null);
  });

  // ⚠️ Mutation : juger orphelin un verrou récent tenu par un vivant → rouge.
  it('PID vivant et ts récent → non orphelin', () => {
    const contenu = detenteurJson({ pid: 77, branche: 'claude/b', ts: T0 });
    const j = jugerOrphelin({ contenu, mtimeMs: T0, now: T0 + VERROU_PEREMPTION_MS, pidVivant: vivant, heureDemarrage: inconnue });
    expect(j.orphelin).toBe(false);
    expect(j.motif).toBe(null);
  });

  // ⚠️ Mutation : voler un verrou illisible sans regarder son âge → rouge.
  it('contenu illisible + mtimeMs récent → non orphelin', () => {
    const j = jugerOrphelin({ contenu: '', mtimeMs: T0, now: T0 + 1000, pidVivant: mort });
    expect(j.orphelin).toBe(false);
    expect(j.motif).toBe(null);
  });

  // ⚠️ Mutation : ne jamais retirer un verrou illisible (créateur tué entre
  // l'open et l'écriture : blocage définitif) → rouge.
  it('contenu illisible + mtimeMs ancien → orphelin, motif age', () => {
    const j = jugerOrphelin({ contenu: '{"pid":', mtimeMs: T0, now: T0 + VERROU_PEREMPTION_MS + 1, pidVivant: vivant });
    expect(j.orphelin).toBe(true);
    expect(j.motif).toBe('age');
  });

  // ⚠️ Mutation : accepter un JSON sans `ts` comme lisible (âge NaN, jamais
  // périmé) → rouge.
  it('JSON sans ts ni pid numériques → traité comme illisible (mtime)', () => {
    const j = jugerOrphelin({ contenu: '{"pid":"x"}', mtimeMs: T0, now: T0 + VERROU_PEREMPTION_MS + 1, pidVivant: vivant });
    expect(j.orphelin).toBe(true);
    expect(j.motif).toBe('age');
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-203 — V3 à V9 prendreVerrou', () => {
  // ⚠️ Mutation : ne pas créer le fichier, écrire autre chose que
  // { pid, branche, ts }, ou attendre avant la première tentative → rouge.
  it('V3 — prise libre : fichier créé, contenu JSON { pid, branche, ts }, ok, aucun sleep', async () => {
    const b = banc();
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    const lu = fs.readFileSync(b.fichier, 'utf8');
    expect(lu).toBe(r.contenu);
    expect(lu.trim().split('\n')).toHaveLength(1);
    expect(JSON.parse(lu)).toEqual({ pid: 4242, branche: 'claude/moi', ts: T0 });
    expect(b.etat.sleeps).toEqual([]);
  });

  // ⚠️ Mutation : ne pas retenter, retenter à un autre intervalle, ou annoncer
  // l'attente à chaque retente → rouge.
  it('V4 — tenu par un vivant, libéré au 3ᵉ sleep → ok après exactement 3 sleep de VERROU_RETENTE_MS, une seule ligne d’attente', async () => {
    const b = banc({ onSleep: (n, f) => n === 3 && fs.unlinkSync(f) });
    fs.writeFileSync(b.fichier, detenteurJson({ pid: 999, branche: 'claude/autre', ts: T0 }));
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    expect(b.etat.sleeps).toEqual([VERROU_RETENTE_MS, VERROU_RETENTE_MS, VERROU_RETENTE_MS]);
    expect(b.etat.lignes).toHaveLength(1);
    expect(b.etat.lignes[0]).toMatch(/^\[flow\] /);
    expect(b.etat.lignes[0]).toContain('999');
    expect(b.etat.lignes[0]).toContain('claude/autre');
    expect(JSON.parse(fs.readFileSync(b.fichier, 'utf8')).pid).toBe(4242);
  });

  // ⚠️ Mutation : n'annoncer que le premier détenteur, ou annoncer à chaque
  // retente → rouge.
  it('V5 — détenteur qui change → une seconde ligne ; inchangé → pas de ligne supplémentaire', async () => {
    const b = banc({
      onSleep: (n, f) => {
        if (n === 2) fs.writeFileSync(f, detenteurJson({ pid: 1001, branche: 'claude/tiers', ts: T0 + 10_000 }));
        if (n === 5) fs.unlinkSync(f);
      },
    });
    fs.writeFileSync(b.fichier, detenteurJson({ pid: 999, branche: 'claude/autre', ts: T0 }));
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    expect(b.etat.sleeps).toHaveLength(5);
    expect(b.etat.lignes).toHaveLength(2);
    expect(b.etat.lignes[0]).toContain('999');
    expect(b.etat.lignes[1]).toContain('1001');
    expect(b.etat.lignes[1]).toContain('claude/tiers');
  });

  // Le verrou en place ne peut pas être lu (EACCES, EISDIR…) mais n'est pas
  // périmé : l'attente doit s'annoncer quand même, une seule fois.
  // ⚠️ Mutation : sentinelle d'annonce initialisée à `null` (confondue avec un
  // contenu illisible, qui vaut aussi `null`) → aucune ligne → rouge ; ou
  // annoncer à chaque retente → 3 lignes → rouge.
  it('V5 bis — verrou illisible et récent → une ligne d’attente à la première tentative refusée, pas une de plus', async () => {
    let lisible = false;
    const fsx = {
      ...fs,
      readFileSync: (f, enc) => {
        if (!lisible && f === b.fichier) throw erreur('EACCES');
        return fs.readFileSync(f, enc);
      },
    };
    const b = banc({
      fs: fsx,
      onSleep: (n, f) => {
        if (n === 3) {
          fs.unlinkSync(f);
          lisible = true;
        }
      },
    });
    fs.writeFileSync(b.fichier, detenteurJson({ pid: 999, branche: 'claude/autre', ts: T0 }));
    fs.utimesSync(b.fichier, new Date(T0), new Date(T0));
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    expect(b.etat.sleeps).toEqual([VERROU_RETENTE_MS, VERROU_RETENTE_MS, VERROU_RETENTE_MS]);
    expect(b.etat.lignes).toHaveLength(1);
    expect(b.etat.lignes[0]).toMatch(/^\[flow\] \/send en attente du verrou/);
    expect(b.etat.lignes[0]).toContain('illisible');
    expect(b.etat.lignes[0]).toContain(b.fichier);
  });

  // SKILL-280 (D3) : l'attente n'est plus bornée que derrière un contenu
  // ILLISIBLE — derrière un vivant, voir « 2 h derrière un vivant » plus bas.
  // ⚠️ Mutation : attendre sans borne derrière un illisible, rendre ok, ou
  // retirer le fichier du détenteur à l'épuisement → rouge.
  it('V6 — derrière un contenu illisible, attente épuisée → ok: false, détenteur null, fichier intact', async () => {
    const b = banc({ pas: VERROU_ATTENTE_MAX_MS + 1 });
    const contenu = '{"pid":';
    fs.writeFileSync(b.fichier, contenu);
    fs.utimesSync(b.fichier, new Date(T0), new Date(T0));
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(false);
    expect(r.detenteur).toBe(null);
    expect(r.ageMs).toBeGreaterThan(VERROU_ATTENTE_MAX_MS);
    expect(fs.readFileSync(b.fichier, 'utf8')).toBe(contenu);
    expect(b.etat.sleeps).toHaveLength(1);
  });

  // ⚠️ Mutation : attendre au lieu de retirer un orphelin, retenter après un
  // sleep, ou taire le retrait → rouge.
  it('V7 — orphelin pid-mort → retiré puis pris sans aucun sleep ; une ligne dit le retrait et son motif', async () => {
    const b = banc({ pidVivant: (p) => p !== 999 });
    fs.writeFileSync(b.fichier, detenteurJson({ pid: 999, branche: 'claude/autre', ts: T0 }));
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    expect(b.etat.sleeps).toEqual([]);
    expect(JSON.parse(fs.readFileSync(b.fichier, 'utf8')).pid).toBe(4242);
    const retrait = b.etat.lignes.filter((l) => /orphelin/.test(l));
    expect(retrait).toHaveLength(1);
    expect(retrait[0]).toContain('pid-mort');
    expect(retrait[0]).toContain('999');
  });

  // ⚠️ Mutation : ne pas retirer un orphelin illisible et périmé → blocage → rouge.
  it('V7 bis — orphelin illisible et périmé (mtime) → retiré, motif age, pris sans sleep', async () => {
    const b = banc();
    fs.writeFileSync(b.fichier, '');
    const vieux = new Date(T0 - VERROU_PEREMPTION_MS - 60_000);
    fs.utimesSync(b.fichier, vieux, vieux);
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    expect(b.etat.sleeps).toEqual([]);
    expect(b.etat.lignes.some((l) => /orphelin/.test(l) && l.includes('age'))).toBe(true);
  });

  // ⚠️ Mutation : retirer sans re-lire, ou sur un contenu différent → le
  // verrou tout juste pris par un tiers est volé → rouge.
  it('V8 — contenu changé entre jugement et retrait → pas retiré, attente', async () => {
    let lectures = 0;
    const tiers = detenteurJson({ pid: 1001, branche: 'claude/tiers', ts: T0 });
    const fsx = {
      ...fs,
      readFileSync: (f, enc) => {
        // SKILL-280 : seules les lectures du VERROU comptent — chaque tour lit
        // d'abord la réservation, qui décalerait le compte.
        if (f === b.fichier) lectures++;
        // Seconde lecture = la re-lecture d'avant retrait : un tiers a repris
        // le verrou entre-temps.
        if (f === b.fichier && lectures === 2) fs.writeFileSync(f, tiers);
        return fs.readFileSync(f, enc);
      },
    };
    const b = banc({
      fs: fsx,
      pidVivant: (p) => p !== 999,
      onSleep: (n, f) => n === 1 && fs.unlinkSync(f),
    });
    fs.writeFileSync(b.fichier, detenteurJson({ pid: 999, branche: 'claude/autre', ts: T0 }));
    const unlinks = [];
    fsx.unlinkSync = (f) => {
      unlinks.push(fs.readFileSync(f, 'utf8'));
      return fs.unlinkSync(f);
    };
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    expect(unlinks).toEqual([]);
    expect(b.etat.sleeps).toEqual([VERROU_RETENTE_MS]);
    expect(b.etat.lignes.some((l) => /orphelin/.test(l) && /retiré/.test(l))).toBe(false);
  });

  // ⚠️ Mutation : attendre sur toute erreur d'open (répertoire illisible →
  // 30 min perdues) → rouge.
  it('V9 — erreur d’openSync autre qu’EEXIST → levée, aucun sleep', async () => {
    const fsx = {
      ...fs,
      openSync: () => {
        throw erreur('EACCES');
      },
    };
    const b = banc({ fs: fsx });
    await expect(prendreVerrou(b.deps)).rejects.toMatchObject({ code: 'EACCES' });
    expect(b.etat.sleeps).toEqual([]);
  });

  // ⚠️ Mutation : laisser un fichier vide derrière un échec d'écriture → le
  // verrou bloquerait tous les /send jusqu'à péremption → rouge.
  it('écriture en échec après la création → fichier retiré, erreur levée', async () => {
    const fsx = {
      ...fs,
      writeSync: () => {
        throw erreur('ENOSPC');
      },
    };
    const b = banc({ fs: fsx });
    await expect(prendreVerrou(b.deps)).rejects.toMatchObject({ code: 'ENOSPC' });
    expect(fs.existsSync(b.fichier)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
describe('SKILL-203 — V10 libererVerrou', () => {
  // ⚠️ Mutation : ne jamais retirer → rouge.
  it('contenu à nous → fichier retiré', () => {
    const b = banc();
    const contenu = detenteurJson({ pid: 4242, branche: 'claude/moi', ts: T0 });
    fs.writeFileSync(b.fichier, contenu);
    libererVerrou({ fichier: b.fichier, contenu, fs });
    expect(fs.existsSync(b.fichier)).toBe(false);
  });

  // ⚠️ Mutation : retirer sans comparer le contenu → le verrou d'un autre est
  // volé → rouge.
  it('contenu étranger → fichier intact', () => {
    const b = banc();
    const etranger = detenteurJson({ pid: 1001, branche: 'claude/tiers', ts: T0 });
    fs.writeFileSync(b.fichier, etranger);
    libererVerrou({ fichier: b.fichier, contenu: detenteurJson({ pid: 4242, branche: 'claude/moi', ts: T0 }), fs });
    expect(fs.readFileSync(b.fichier, 'utf8')).toBe(etranger);
  });

  // ⚠️ Mutation : laisser remonter ENOENT → rouge.
  it('fichier absent → aucune exception', () => {
    const b = banc();
    expect(() => libererVerrou({ fichier: b.fichier, contenu: 'x', fs })).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// SKILL-230 (specs/skill-230.md, § Portée 1 et § Tests) — bail plafonné,
// jeton, libellé `quoi`, attente bornable `attenteMaxMs`. Sans `bail`, le
// jugement est celui de V2 (inchangé, cas ci-dessus restés tels quels).
describe('SKILL-230 — jugerOrphelin avec bail', () => {
  const mort = () => false;
  const vivant = () => true;
  const BAIL = 600_000;

  // ⚠️ Mutation-témoin 1 : retirer le saut du test de PID quand `bail` est
  // présent → le PID mort rend orphelin (motif pid-mort) → rouge.
  it('PID mort et âge < bail → non orphelin', () => {
    const contenu = detenteurJson({ pid: 77, branche: 'X start', ts: T0, bail: BAIL, jeton: 'j' });
    const j = jugerOrphelin({ contenu, mtimeMs: T0, now: T0 + BAIL - 1, pidVivant: mort });
    expect(j.orphelin).toBe(false);
    expect(j.motif).toBe(null);
  });

  // ⚠️ Mutation : ne jamais expirer un bail (attendre la péremption) → rouge.
  it('âge > bail → orphelin, motif bail (PID vivant comme mort)', () => {
    const contenu = detenteurJson({ pid: 77, branche: 'X start', ts: T0, bail: BAIL, jeton: 'j' });
    for (const pv of [vivant, mort]) {
      const j = jugerOrphelin({ contenu, mtimeMs: T0, now: T0 + BAIL + 1, pidVivant: pv });
      expect(j.orphelin).toBe(true);
      expect(j.motif).toBe('bail');
    }
  });

  // ⚠️ Mutation-témoin 2 : retirer le `min(…, VERROU_PEREMPTION_MS)` → un bail
  // de deux heures tient au-delà de la péremption → rouge.
  it('bail supérieur à VERROU_PEREMPTION_MS, âge entre les deux → orphelin', () => {
    const bail = VERROU_PEREMPTION_MS * 2;
    const contenu = detenteurJson({ pid: 77, branche: 'X start', ts: T0, bail, jeton: 'j' });
    const j = jugerOrphelin({ contenu, mtimeMs: T0, now: T0 + VERROU_PEREMPTION_MS + 1, pidVivant: vivant });
    expect(j.orphelin).toBe(true);
    expect(j.motif).toBe('bail');
  });

  // ⚠️ Mutation : accepter un bail invalide comme bail (PID ignoré) → le PID
  // mort ne rend plus orphelin → rouge ; ou un bail 0 qui expire tout → rouge
  // sur le cas vivant.
  for (const bail of [0, -5, 1.5, '600000', null]) {
    it(`bail invalide (${JSON.stringify(bail)}) → jugement sans bail`, () => {
      const contenu = detenteurJson({ pid: 77, branche: 'b', ts: T0, bail });
      const jm = jugerOrphelin({ contenu, mtimeMs: T0, now: T0 + 1000, pidVivant: mort });
      expect(jm.orphelin).toBe(true);
      expect(jm.motif).toBe('pid-mort');
      const jv = jugerOrphelin({ contenu, mtimeMs: T0, now: T0 + 1000, pidVivant: vivant, heureDemarrage: () => null });
      expect(jv.orphelin).toBe(false);
    });
  }
});

describe('SKILL-230 — prendreVerrou : bail, jeton, quoi, attenteMaxMs', () => {
  // ⚠️ Mutation : ne pas écrire bail ou jeton dans le contenu → rouge.
  it('écrit bail et jeton dans le contenu', async () => {
    const b = banc();
    const r = await prendreVerrou({ ...b.deps, bail: 600_000, jeton: 'abc-123' });
    expect(r.ok).toBe(true);
    expect(JSON.parse(fs.readFileSync(b.fichier, 'utf8'))).toEqual({
      pid: 4242,
      branche: 'claude/moi',
      ts: T0,
      bail: 600_000,
      jeton: 'abc-123',
    });
  });

  // SKILL-280 (D3) : la borne ne vaut plus que derrière un contenu illisible.
  // ⚠️ Mutation : ignorer `attenteMaxMs` (borne fixe à 30 min) → l'attente
  // dure bien plus qu'une minute → rouge.
  it('respecte attenteMaxMs (derrière un contenu illisible)', async () => {
    const b = banc();
    fs.writeFileSync(b.fichier, '');
    fs.utimesSync(b.fichier, new Date(T0), new Date(T0));
    const r = await prendreVerrou({ ...b.deps, attenteMaxMs: 60_000 });
    expect(r.ok).toBe(false);
    // 60 s / 5 s = 12 sleeps exactement, pas un de plus.
    expect(b.etat.sleeps).toHaveLength(60_000 / VERROU_RETENTE_MS);
    expect(b.etat.t - T0).toBe(60_000);
    expect(b.etat.lignes[0]).toContain('au plus 1 min');
  });

  // ⚠️ Mutation : libellé figé à `/send` → rouge ; ou défaut changé → rouge.
  // SKILL-280 (D3) : la parenthèse dit l'attente sans limite derrière un vivant.
  it('porte quoi dans sa ligne d’attente ; le défaut garde le libellé /send', async () => {
    const tenu = detenteurJson({ pid: 999, branche: 'claude/autre', ts: T0 });
    const b1 = banc({ onSleep: (n, f) => n === 1 && fs.unlinkSync(f) });
    fs.writeFileSync(b1.fichier, tenu);
    await prendreVerrou({ ...b1.deps, quoi: 'SKILL-1 start' });
    expect(b1.etat.lignes[0]).toMatch(/^\[flow\] SKILL-1 start en attente du verrou — tenu par /);

    const b2 = banc({ onSleep: (n, f) => n === 1 && fs.unlinkSync(f) });
    fs.writeFileSync(b2.fichier, tenu);
    await prendreVerrou(b2.deps);
    expect(b2.etat.lignes[0]).toBe(
      `[flow] /send en attente du verrou — tenu par PID 999, branche claude/autre, âge 0 min ` +
        `(retente toutes les 5 s, sans limite tant qu'il est vivant) : ${b2.fichier}`
    );
  });
});

// ---------------------------------------------------------------------------
// SKILL-230, finding 4 de la gate : l'EMPLACEMENT du verrou fait partie du
// protocole. Une seule résolution — `fichierVerrou`, exportée par
// `verrou.mjs` — que chaque preneur appelle, au lieu de la recopier : corrigée
// dans un seul preneur, elle ferait viser deux fichiers différents, et la
// sérialisation tomberait sans signal.
describe('SKILL-230 — fichierVerrou : une seule résolution de l’emplacement', () => {
  const gitQuiRend = (r, vus = []) => (...args) => {
    vus.push(args);
    return { stdout: '', stderr: '', ...r };
  };

  // ⚠️ Mutation : résoudre contre le cwd du processus au lieu de `racine` →
  // rouge.
  it('git-common-dir relatif (checkout principal) → résolu contre la racine', () => {
    const racine = tmp('skill230-racine-');
    const vus = [];
    const r = fichierVerrou(racine, gitQuiRend({ status: 0, stdout: '.git\n' }, vus));
    expect(vus).toEqual([['rev-parse', '--git-common-dir']]);
    expect(r.fichier).toBe(path.join(racine, '.git', VERROU_FICHIER));
  });

  it('git-common-dir absolu (worktree lié) → pris tel quel', () => {
    const commun = tmp('skill230-commun-');
    const r = fichierVerrou(tmp('skill230-wt-'), gitQuiRend({ status: 0, stdout: `${commun}\n` }));
    expect(r.fichier).toBe(path.join(commun, VERROU_FICHIER));
  });

  // ⚠️ Mutation : rendre un chemin quand git échoue → rouge.
  it('git en échec, ou sortie vide → fichier null, résultat de git rendu à l’appelant', () => {
    const echec = { status: 128, stdout: '', stderr: 'fatal: not a git repository\n' };
    const r1 = fichierVerrou(tmp('skill230-hors-'), gitQuiRend(echec));
    expect(r1.fichier).toBeNull();
    expect(r1.gcd.status).toBe(128);
    expect(r1.gcd.stderr).toContain('not a git repository');
    expect(fichierVerrou(tmp('skill230-vide-'), gitQuiRend({ status: 0, stdout: '\n' })).fichier).toBeNull();
  });

  // Garde : les preneurs passent par `fichierVerrou`, aucun ne recopie la
  // règle — `backlog-transition.mjs` (SKILL-235, revue finding 4) compris.
  // ⚠️ Mutation : remettre dans l'un d'eux son propre `git rev-parse
  // --git-common-dir` + `path.join(…, VERROU_FICHIER)` → rouge.
  const PRENEURS = [
    'tools/flow/send.mjs',
    'tools/flow/deploy.mjs',
    'tools/flow/verrou-cli.mjs',
    'tools/flow/backlog-transition.mjs',
  ];
  for (const preneur of PRENEURS) {
    it(`${preneur} : résout le verrou par fichierVerrou, sans copie de la règle`, () => {
      const src = fs.readFileSync(new URL(`../${preneur}`, import.meta.url), 'utf8');
      expect(src, `${preneur} doit appeler fichierVerrou`).toMatch(/\bfichierVerrou\(/);
      expect(src, `${preneur} ne relève pas lui-même le git-common-dir`).not.toContain("'--git-common-dir'");
      expect(src, `${preneur} ne compose pas lui-même le chemin du verrou`).not.toMatch(/\bVERROU_FICHIER\b/);
    });
  }

  // SKILL-282 (§ Portée 2) : chaque preneur reçoit `heureDemarrage` de ses
  // `deps` (défaut : la fonction réelle) et la passe à `prendreVerrou` — sans
  // quoi son banc ne pourrait plus juger un détenteur sans processus réel.
  // ⚠️ Mutation : retirer `heureDemarrage` de l'appel à `prendreVerrou` d'un
  // preneur, ou de sa lecture des `deps` → rouge.
  for (const preneur of PRENEURS) {
    it(`${preneur} : injecte heureDemarrage (deps) dans prendreVerrou`, () => {
      const src = fs.readFileSync(new URL(`../${preneur}`, import.meta.url), 'utf8');
      expect(src, `${preneur} doit lire deps.heureDemarrage`).toMatch(/deps\.heureDemarrage\s*\|\|\s*heureDemarrageParDefaut/);
      expect(src, `${preneur} doit passer heureDemarrage à prendreVerrou`).toMatch(/prendreVerrou\(\{[^}]*\bheureDemarrage\b/);
    });
  }

  // Garde de complétude (SKILL-235, revue finding 4) : tout module de
  // `tools/flow/` qui appelle `prendreVerrou` ou `fichierVerrou` figure dans
  // `PRENEURS` — un preneur de plus ne peut plus échapper à la garde ci-dessus.
  // ⚠️ Mutation : retirer `backlog-transition.mjs` de `PRENEURS` → rouge.
  it('tout module de tools/flow qui prend le verrou est dans la liste gardée', () => {
    const dossier = new URL('../tools/flow/', import.meta.url);
    const trouves = fs
      .readdirSync(dossier)
      .filter((f) => f.endsWith('.mjs') && f !== 'verrou.mjs')
      .filter((f) => /\b(?:prendreVerrou|fichierVerrou)\(/.test(fs.readFileSync(new URL(f, dossier), 'utf8')))
      .map((f) => `tools/flow/${f}`);
    expect(trouves.length).toBeGreaterThan(0);
    for (const f of trouves) expect(PRENEURS, `${f} prend le verrou sans être gardé`).toContain(f);
  });

  // La documentation de `fichierVerrou` et l'en-tête de `verrou.mjs` nomment
  // chaque preneur : un lecteur qui y cherche qui prend le verrou les trouve
  // tous (SKILL-235, revue finding 4).
  // ⚠️ Mutation : retirer `backlog-transition.mjs` de la doc de verrou.mjs → rouge.
  it('verrou.mjs nomme chaque preneur dans sa documentation', () => {
    const src = fs.readFileSync(new URL('../tools/flow/verrou.mjs', import.meta.url), 'utf8');
    for (const p of PRENEURS) expect(src, `${p} absent de la doc de verrou.mjs`).toContain(path.basename(p));
  });
});

// ---------------------------------------------------------------------------
// SKILL-279 (specs/skill-279.md, D5 et § Portée 2) : le journal des rejeux
// ciblés vit sous le répertoire git commun, comme le verrou. Ses deux chemins
// (fichier et dossier des logs copiés) sont résolus ICI, à côté de
// `fichierVerrou`, par la même règle.
describe('SKILL-279 — cheminsJournal : une seule résolution du journal', () => {
  const gitQuiRend = (r, vus = []) => (...args) => {
    vus.push(args);
    return { stdout: '', stderr: '', ...r };
  };

  it('noms fixés', () => {
    expect(JOURNAL_INSTABLES).toBe('flow-instables.jsonl');
    expect(DOSSIER_INSTABLES).toBe('flow-instables');
  });

  // ⚠️ Mutation : résoudre contre le cwd du processus au lieu de `racine` → rouge.
  it('git-common-dir relatif (checkout principal) → résolu contre la racine', () => {
    const racine = tmp('skill279-racine-');
    const vus = [];
    const r = cheminsJournal(racine, gitQuiRend({ status: 0, stdout: '.git\n' }, vus));
    expect(vus).toEqual([['rev-parse', '--git-common-dir']]);
    expect(r.fichier).toBe(path.join(racine, '.git', JOURNAL_INSTABLES));
    expect(r.dossier).toBe(path.join(racine, '.git', DOSSIER_INSTABLES));
  });

  it('git-common-dir absolu (worktree lié) → pris tel quel', () => {
    const commun = tmp('skill279-commun-');
    const r = cheminsJournal(tmp('skill279-wt-'), gitQuiRend({ status: 0, stdout: `${commun}\n` }));
    expect(r.fichier).toBe(path.join(commun, JOURNAL_INSTABLES));
    expect(r.dossier).toBe(path.join(commun, DOSSIER_INSTABLES));
  });

  // ⚠️ Mutation : rendre un chemin quand git échoue → rouge.
  it('git en échec, ou sortie vide → chemins null, résultat de git rendu', () => {
    const r = cheminsJournal(tmp('skill279-hors-'), gitQuiRend({ status: 128, stdout: '', stderr: 'fatal: not a git repository\n' }));
    expect(r.fichier).toBeNull();
    expect(r.dossier).toBeNull();
    expect(r.gcd.status).toBe(128);
    expect(cheminsJournal(tmp('skill279-vide-'), gitQuiRend({ status: 0, stdout: '\n' })).fichier).toBeNull();
  });

  // Garde : aucun autre module de `tools/flow/` ne recompose le nom du journal.
  // ⚠️ Mutation : écrire `'flow-instables.jsonl'` dans steps.mjs → rouge.
  it('aucun autre fichier de tools/flow/ ne recompose `flow-instables`', () => {
    const dossier = new URL('../tools/flow/', import.meta.url);
    const fautifs = fs
      .readdirSync(dossier)
      .filter((f) => f.endsWith('.mjs') && f !== 'verrou.mjs')
      .filter((f) => fs.readFileSync(new URL(f, dossier), 'utf8').includes('flow-instables'));
    expect(fautifs).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// SKILL-280 (specs/skill-280.md, D2, D3, D5 et § Tests) — la file attend sans
// limite derrière un détenteur vivant, le deploy y passe en priorité par une
// réservation `<verrou>.deploy`, et un seul prédicat dit « ce détenteur est un
// deploy ».
describe('SKILL-280 — D3 : jugerOrphelin', () => {
  const vivant = () => true;
  const mort = () => false;
  const TROIS_H = 3 * 3_600_000;

  // ⚠️ Mutation-témoin (§ Tests) : rétablir la règle d'âge pour un détenteur
  // vivant → ce cas rougit.
  it('détenteur lisible, sans bail, PID vivant, âge 3 h → non orphelin', () => {
    const contenu = detenteurJson({ pid: 77, branche: 'claude/b', ts: T0 });
    const j = jugerOrphelin({ contenu, mtimeMs: T0, now: T0 + TROIS_H, pidVivant: vivant, heureDemarrage: () => null });
    expect(j.orphelin).toBe(false);
    expect(j.motif).toBe(null);
    expect(j.detenteur).toMatchObject({ pid: 77 });
  });

  // ⚠️ Mutation : ne plus juger le PID → rouge.
  it('même détenteur, PID mort → orphelin pid-mort', () => {
    const contenu = detenteurJson({ pid: 77, branche: 'claude/b', ts: T0 });
    const j = jugerOrphelin({ contenu, mtimeMs: T0, now: T0 + TROIS_H, pidVivant: mort });
    expect(j).toMatchObject({ orphelin: true, motif: 'pid-mort' });
  });

  // ⚠️ Mutation : étendre l'immunité du vivant au détenteur à bail → rouge.
  it('bail échu → orphelin bail, PID vivant', () => {
    const contenu = detenteurJson({ pid: 77, branche: 'x', ts: T0, bail: 600_000, jeton: 'j' });
    const j = jugerOrphelin({ contenu, mtimeMs: T0, now: T0 + 600_001, pidVivant: vivant });
    expect(j).toMatchObject({ orphelin: true, motif: 'bail' });
  });

  // ⚠️ Mutation : retirer la règle d'âge aussi pour un illisible → blocage
  // définitif derrière un créateur tué entre l'open et l'écriture → rouge.
  it('contenu illisible, mtime au-delà de la péremption → orphelin age', () => {
    const j = jugerOrphelin({ contenu: '', mtimeMs: T0, now: T0 + VERROU_PEREMPTION_MS + 1, pidVivant: vivant });
    expect(j).toMatchObject({ orphelin: true, motif: 'age', detenteur: null });
  });
});

describe('SKILL-280 — D3 : attente sans borne derrière un vivant', () => {
  // ⚠️ Mutations : rendre `{ ok: false }` à 30 min (borne rétablie), voler le
  // verrou à 60 min (règle d'âge rétablie), ne jamais réémettre la ligne, ou la
  // réémettre à chaque retente → rouge.
  it('2 h derrière un vivant → toujours en attente ; ligne réémise à 10, 20, 30… min ; prend à la libération', async () => {
    const DEUX_H = 2 * 3_600_000;
    const b = banc({
      onSleep: (n, f, etat) => {
        if (etat.t - T0 === DEUX_H) fs.unlinkSync(f);
      },
    });
    fs.writeFileSync(b.fichier, detenteurJson({ pid: 999, branche: 'claude/autre', ts: T0 }));
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    expect(b.etat.t - T0).toBe(DEUX_H);
    expect(JSON.parse(fs.readFileSync(b.fichier, 'utf8')).pid).toBe(4242);
    // Aucun retrait d'orphelin : le vivant n'a jamais été volé.
    expect(b.etat.lignes.some((l) => /orphelin/.test(l))).toBe(false);
    // Une seule ligne d'attente (détenteur inchangé), puis un rappel par 10 min.
    expect(b.etat.lignes.filter((l) => /en attente du verrou/.test(l))).toHaveLength(1);
    const rappels = b.etat.lignesT.filter((l) => /toujours en attente depuis/.test(l.s));
    expect(rappels.map((l) => l.t - T0)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((m) => m * VERROU_RAPPEL_MS));
    // Le rappel dit depuis combien de temps, et QUEL processus arrêter.
    expect(rappels[0].s).toMatch(/^\[flow\] \/send toujours en attente depuis 10 min, détenteur vivant/);
    expect(rappels[2].s).toContain('depuis 30 min');
    for (const { s } of rappels) {
      expect(s).toContain('PID 999');
      expect(s).toContain('claude/autre');
      expect(s).toContain(b.fichier);
    }
    // Finding 5 de la gate : le PID d'un détenteur tué sans relâcher peut être
    // réattribué ; le rappel fait vérifier l'identité du PID avant de l'arrêter,
    // et dit quoi faire s'il n'est pas le détenteur. ⚠️ Mutation : rappel qui
    // désigne le PID sans cette réserve → rouge.
    expect(rappels[0].s).toMatch(/vérifié que le PID 999 est bien lui/);
    expect(rappels[0].s).toMatch(/réattribué[^:]*: retirer alors /);
  });

  // ⚠️ Mutation : appliquer la borne derrière un vivant, ou ne plus l'appliquer
  // derrière un illisible → rouge.
  it('derrière un contenu illisible au-delà de attenteMaxMs → ok: false', async () => {
    const b = banc();
    fs.writeFileSync(b.fichier, 'pas du json');
    fs.utimesSync(b.fichier, new Date(T0), new Date(T0));
    const r = await prendreVerrou({ ...b.deps, attenteMaxMs: 600_000 });
    expect(r).toMatchObject({ ok: false, detenteur: null });
    expect(b.etat.t - T0).toBe(600_000);
    expect(b.etat.lignes[0]).toContain('illisible');
    expect(b.etat.lignes[0]).toContain('au plus 10 min');
  });

  // La borne se compte derrière l'illisible, pas depuis la première tentative :
  // après une longue attente derrière un vivant, un contenu illisible
  // transitoire (créateur entre son `open` et son écriture) ne fait pas sortir.
  // ⚠️ Mutation : compter la borne depuis le début de l'attente → rouge.
  it('illisible transitoire après 1 h derrière un vivant → pas de ok: false', async () => {
    const UNE_H = 3_600_000;
    const b = banc({
      onSleep: (n, f, etat) => {
        if (etat.t - T0 === UNE_H) fs.writeFileSync(f, '');
        if (etat.t - T0 === UNE_H + 10_000) fs.unlinkSync(f);
      },
    });
    fs.writeFileSync(b.fichier, detenteurJson({ pid: 999, branche: 'claude/autre', ts: T0 }));
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    expect(b.etat.t - T0).toBe(UNE_H + 10_000);
  });
});

describe('SKILL-280 — D2 : réservation du deploy', () => {
  const resa = (b) => fichierReservation(b.fichier);
  const DEPLOY = { branche: BRANCHE_DEPLOY, quoi: BRANCHE_DEPLOY };

  // ⚠️ Mutation : changer le nom, ou le placer ailleurs qu'à côté du verrou → rouge.
  it('fichierReservation : <verrou>.deploy, dans le même dossier', () => {
    const f = path.join('x', 'y', VERROU_FICHIER);
    expect(fichierReservation(f)).toBe(path.join('x', 'y', 'flow-send.lock.deploy'));
  });

  // ⚠️ Mutation : ignorer la réservation (prendre un verrou libre malgré elle),
  // ou ne pas reprendre au tour suivant son retrait → rouge.
  it('preneur ordinaire, verrou libre, réservation vivante → ne prend pas ; réservation retirée → prend au tour suivant', async () => {
    const libre = [];
    const b = banc({
      onSleep: (n, f) => {
        libre.push(!fs.existsSync(f));
        if (n === 2) fs.unlinkSync(fichierReservation(f));
      },
    });
    fs.writeFileSync(resa(b), detenteurJson({ pid: 888, ts: T0 }));
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    expect(libre).toEqual([true, true]);
    expect(b.etat.sleeps).toEqual([VERROU_RETENTE_MS, VERROU_RETENTE_MS]);
    expect(b.etat.lignes).toHaveLength(1);
    expect(b.etat.lignes[0]).toMatch(/^\[flow\] \/send en attente du verrou/);
    expect(b.etat.lignes[0]).toContain('888');
    expect(b.etat.lignes[0]).toContain(BRANCHE_DEPLOY);
    expect(JSON.parse(fs.readFileSync(b.fichier, 'utf8')).pid).toBe(4242);
  });

  // ⚠️ Mutation : attendre derrière une réservation au PID mort, ou la
  // retirer en silence → rouge.
  it('réservation orpheline (PID mort) → retirée avec une ligne [flow], le preneur prend sans attendre', async () => {
    const b = banc({ pidVivant: (p) => p !== 888 });
    fs.writeFileSync(resa(b), detenteurJson({ pid: 888, ts: T0 }));
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    expect(b.etat.sleeps).toEqual([]);
    expect(fs.existsSync(resa(b))).toBe(false);
    const retrait = b.etat.lignes.filter((l) => /^\[flow\] réservation orpheline retirée/.test(l));
    expect(retrait).toHaveLength(1);
    expect(retrait[0]).toContain('pid-mort');
    expect(retrait[0]).toContain('888');
    expect(retrait[0]).toContain(resa(b));
  });

  // ⚠️ Mutation : retirer une réservation dont le contenu a changé entre le
  // jugement et le retrait (le deploy suivant vient de la poser) → rouge.
  it('réservation orpheline reprise entre jugement et retrait → pas retirée, attente', async () => {
    const neuve = detenteurJson({ pid: 777, ts: T0 });
    let lectures = 0;
    const fsx = {
      ...fs,
      readFileSync: (f, enc) => {
        if (f === fichierReservation(b.fichier)) {
          lectures++;
          if (lectures === 2) fs.writeFileSync(f, neuve);
        }
        return fs.readFileSync(f, enc);
      },
    };
    const b = banc({ fs: fsx, pidVivant: (p) => p !== 888, onSleep: (n, f) => n === 1 && fs.unlinkSync(fichierReservation(f)) });
    fs.writeFileSync(resa(b), detenteurJson({ pid: 888, ts: T0 }));
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    expect(b.etat.sleeps).toEqual([VERROU_RETENTE_MS]);
    expect(b.etat.lignes.some((l) => /orpheline retirée/.test(l))).toBe(false);
  });

  // ⚠️ Mutations : ne pas réserver, réserver un autre contenu, ne pas retirer
  // la réservation une fois le verrou tenu → rouge.
  it('preneur deploy, verrou tenu → crée la réservation { pid, ts }, prend à la libération, la retire', async () => {
    let resaAuSleep1 = null;
    const b = banc({
      onSleep: (n, f) => {
        if (n === 1) resaAuSleep1 = fs.readFileSync(fichierReservation(f), 'utf8');
        if (n === 2) fs.unlinkSync(f);
      },
    });
    fs.writeFileSync(b.fichier, detenteurJson({ pid: 999, branche: 'claude/autre', ts: T0 }));
    const r = await prendreVerrou({ ...b.deps, ...DEPLOY });
    expect(r.ok).toBe(true);
    expect(JSON.parse(resaAuSleep1)).toEqual({ pid: 4242, ts: T0 });
    expect(fs.existsSync(resa(b))).toBe(false);
    expect(JSON.parse(fs.readFileSync(b.fichier, 'utf8'))).toMatchObject({ pid: 4242, branche: BRANCHE_DEPLOY });
  });

  // ⚠️ Mutation : réserver même quand le verrou est libre → rouge.
  it('preneur deploy, verrou libre → pris sans réservation', async () => {
    const ouverts = [];
    const fsx = { ...fs, openSync: (f, m) => (ouverts.push(f), fs.openSync(f, m)) };
    const b = banc({ fs: fsx });
    const r = await prendreVerrou({ ...b.deps, ...DEPLOY });
    expect(r.ok).toBe(true);
    expect(ouverts).toEqual([b.fichier]);
    expect(fs.existsSync(resa(b))).toBe(false);
  });

  // ⚠️ Mutation : laisser la réservation derrière une sortie `ok: false` → les
  // preneurs ordinaires resteraient bloqués jusqu'à la mort du processus → rouge.
  it('preneur deploy, contenu illisible au-delà de la borne → ok: false, réservation retirée', async () => {
    const b = banc({ pas: VERROU_ATTENTE_MAX_MS + 1 });
    fs.writeFileSync(b.fichier, '');
    fs.utimesSync(b.fichier, new Date(T0), new Date(T0));
    const r = await prendreVerrou({ ...b.deps, ...DEPLOY });
    expect(r.ok).toBe(false);
    expect(fs.existsSync(resa(b))).toBe(false);
  });

  // ⚠️ Mutation : retirer la réservation hors d'un `finally` → rouge.
  it('preneur deploy, exception pendant l’attente → levée, réservation retirée', async () => {
    let opensVerrou = 0;
    const fsx = {
      ...fs,
      openSync: (f, m) => {
        if (f === b.fichier && ++opensVerrou === 2) throw erreur('EACCES');
        return fs.openSync(f, m);
      },
    };
    const b = banc({ fs: fsx });
    fs.writeFileSync(b.fichier, detenteurJson({ pid: 999, branche: 'claude/autre', ts: T0 }));
    await expect(prendreVerrou({ ...b.deps, ...DEPLOY })).rejects.toMatchObject({ code: 'EACCES' });
    expect(b.etat.sleeps).toEqual([VERROU_RETENTE_MS]);
    expect(fs.existsSync(resa(b))).toBe(false);
  });

  // Deux deploys et un `/send`, concurrents dans le même processus, sur des
  // fichiers réels : le second deploy retente la réservation tant que le
  // premier la tient, la prend dès que le premier tient le verrou, et passe
  // devant le `/send` qui attendait. ⚠️ Mutations : un second deploy qui ne
  // retente pas sa réservation, ou un `/send` qui ignore la réservation →
  // l'ordre de prise s'inverse → rouge.
  it('deux deploys : le second retente la réservation, la prend quand le premier tient le verrou, passe devant un /send en attente', async () => {
    const dir = tmp('skill280-file-');
    const fichier = path.join(dir, VERROU_FICHIER);
    const reservation = fichierReservation(fichier);
    const h = { t: T0, n: 0 };
    const tour = () => new Promise((r) => setImmediate(r));
    const preneur = (pid, branche) => ({
      fichier,
      branche,
      pid,
      now: () => h.t,
      sleep: async (ms) => {
        if (++h.n > 10_000) throw new Error('banc : boucle d’attente sans fin');
        h.t += ms;
        await tour();
      },
      pidVivant: () => true,
      heureDemarrage: () => null,
      fs,
      say: () => {},
      quoi: branche,
    });
    const tours = async (n) => {
      for (let i = 0; i < n; i++) await tour();
    };
    const pidDe = (f) => JSON.parse(fs.readFileSync(f, 'utf8')).pid;

    // Départ : un `/send` (100) tient le verrou, le premier deploy (111) a
    // réservé — tous deux simulés par leurs fichiers.
    fs.writeFileSync(fichier, detenteurJson({ pid: 100, branche: 'claude/a', ts: T0 }));
    fs.writeFileSync(reservation, detenteurJson({ pid: 111, ts: T0 }));
    const ordre = [];
    const pD2 = prendreVerrou(preneur(222, BRANCHE_DEPLOY)).then((r) => (ordre.push('D2'), r));
    const pS = prendreVerrou(preneur(333, 'claude/s')).then((r) => (ordre.push('S'), r));
    await tours(5);
    expect(pidDe(reservation)).toBe(111); // le second deploy n'a pas volé la réservation

    // Le premier deploy prend le verrou, puis retire sa réservation.
    fs.writeFileSync(fichier, detenteurJson({ pid: 111, branche: BRANCHE_DEPLOY, ts: h.t }));
    fs.unlinkSync(reservation);
    await tours(5);
    expect(pidDe(reservation)).toBe(222); // le second deploy a réservé à son tour

    // Le premier deploy libère : le second prend, devant le `/send`.
    fs.unlinkSync(fichier);
    const r2 = await pD2;
    expect(r2.ok).toBe(true);
    expect(ordre).toEqual(['D2']);
    expect(pidDe(fichier)).toBe(222);
    expect(fs.existsSync(reservation)).toBe(false);

    libererVerrou({ fichier, contenu: r2.contenu, fs });
    const rS = await pS;
    expect(rS.ok).toBe(true);
    expect(ordre).toEqual(['D2', 'S']);
    expect(pidDe(fichier)).toBe(333);
  });
});

describe('SKILL-280 — findings de la gate : qui bloque, et qui nommer', () => {
  // Finding 1 : derrière une RÉSERVATION illisible, la sortie `ok: false` dit
  // quel fichier bloquait — pas le verrou, que l'opérateur irait retirer à tort.
  // ⚠️ Mutations : rendre `ok: false` sans la cible, ou avec le chemin du
  // verrou ; `decrireBlocage` qui nomme le verrou → rouge.
  it('réservation illisible au-delà de la borne → ok: false, cible = la réservation, décrite comme telle', async () => {
    const b = banc();
    const resa = fichierReservation(b.fichier);
    fs.writeFileSync(resa, '');
    fs.utimesSync(resa, new Date(T0), new Date(T0));
    const r = await prendreVerrou({ ...b.deps, attenteMaxMs: 600_000 });
    expect(r).toMatchObject({ ok: false, detenteur: null, cible: resa, reservation: true });
    expect(fs.existsSync(b.fichier)).toBe(false);
    const d = decrireBlocage(r);
    expect(d).toMatch(/réservation de \/deploy illisible/);
    expect(d.endsWith(`: ${resa}`)).toBe(true);
  });

  // ⚠️ Mutation : cible absente, ou réservation dite à tort → rouge.
  it('verrou illisible au-delà de la borne → ok: false, cible = le verrou, « détenteur illisible »', async () => {
    const b = banc();
    fs.writeFileSync(b.fichier, '');
    fs.utimesSync(b.fichier, new Date(T0), new Date(T0));
    const r = await prendreVerrou({ ...b.deps, attenteMaxMs: 600_000 });
    expect(r).toMatchObject({ ok: false, detenteur: null, cible: b.fichier, reservation: false });
    const d = decrireBlocage(r);
    expect(d).toMatch(/^un détenteur illisible \(âge \d+ min\)/);
    expect(d.endsWith(`: ${b.fichier}`)).toBe(true);
  });

  // Finding 2 : une lecture en échec (EBUSY, antivirus) de SA propre
  // réservation ne la fait pas passer pour étrangère — sinon le deploy
  // attendrait derrière lui-même, sans borne, et la laisserait derrière lui.
  // ⚠️ Mutation : tenir la réservation pour perdue sur une lecture en échec → le
  // banc tourne sans fin → rouge.
  it('preneur deploy, une lecture de sa réservation en échec → toujours la sienne : prend à la libération, la retire', async () => {
    let lectures = 0;
    const fsx = {
      ...fs,
      readFileSync: (f, enc) => {
        if (f === fichierReservation(b.fichier) && ++lectures === 2) throw erreur('EBUSY');
        return fs.readFileSync(f, enc);
      },
    };
    const b = banc({ fs: fsx, maxSleeps: 50, onSleep: (n, f) => n === 3 && fs.unlinkSync(f) });
    fs.writeFileSync(b.fichier, detenteurJson({ pid: 999, branche: 'claude/autre', ts: T0 }));
    const r = await prendreVerrou({ ...b.deps, branche: BRANCHE_DEPLOY, quoi: BRANCHE_DEPLOY });
    expect(lectures).toBeGreaterThanOrEqual(2);
    expect(r.ok).toBe(true);
    expect(b.etat.sleeps).toHaveLength(3);
    expect(fs.existsSync(fichierReservation(b.fichier))).toBe(false);
    expect(b.etat.lignes.some((l) => /réservé par un \/deploy \(PID 4242/.test(l))).toBe(false);
  });

  // Finding 3 : un détenteur à BAIL n'est pas jugé sur son PID (celui d'un
  // `verrou-cli prendre` déjà sorti) ; le rappel ne le dit pas vivant et ne
  // fait arrêter aucun processus. ⚠️ Mutation : rappel « détenteur vivant…
  // arrêter » pour un bail → rouge.
  it('détenteur à bail, PID mort → rappel sans « vivant » ni processus à arrêter, il nomme le bail', async () => {
    const b = banc({ pidVivant: () => false });
    fs.writeFileSync(b.fichier, detenteurJson({ pid: 111, branche: 'essai', ts: T0, bail: 3_600_000, jeton: 'j' }));
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    const rappels = b.etat.lignes.filter((l) => /toujours en attente depuis/.test(l));
    expect(rappels.length).toBeGreaterThanOrEqual(5);
    for (const s of rappels) {
      expect(s).not.toMatch(/vivant|arrêter/);
      expect(s).toMatch(/détenteur à bail : tenu par PID 111, branche essai/);
      expect(s).toMatch(/échéance de son bail/);
    }
  });

  // Finding 6 : derrière une réservation, le processus à arrêter est le
  // DÉTENTEUR DU VERROU, que le deploy attend lui aussi — pas le deploy.
  // ⚠️ Mutations : ne lire que la réservation (le détenteur du verrou n'est
  // nommé nulle part), ou désigner le deploy comme le processus à arrêter → rouge.
  it('derrière une réservation, verrou tenu → la ligne et le rappel nomment le détenteur du verrou comme processus à arrêter', async () => {
    const b = banc({
      onSleep: (n, f, etat) => {
        if (etat.t - T0 === 25 * 60_000) {
          fs.unlinkSync(f);
          fs.unlinkSync(fichierReservation(f));
        }
      },
    });
    fs.writeFileSync(b.fichier, detenteurJson({ pid: 100, branche: 'claude/a', ts: T0 }));
    fs.writeFileSync(fichierReservation(b.fichier), detenteurJson({ pid: 111, ts: T0 }));
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    const attente = b.etat.lignes.filter((l) => /en attente du verrou —/.test(l));
    expect(attente).toHaveLength(1);
    expect(attente[0]).toMatch(/réservé par un \/deploy \(PID 111[^)]*\), en attente lui aussi du verrou tenu par PID 100, branche claude\/a/);
    const rappels = b.etat.lignes.filter((l) => /toujours en attente depuis/.test(l));
    expect(rappels).toHaveLength(2);
    for (const s of rappels) {
      expect(s).toMatch(/détenteur vivant : tenu par PID 100, branche claude\/a[^;]*c'est ce processus qu'il faut arrêter/);
      expect(s).toMatch(/; devant \/send, réservé par un \/deploy \(PID 111[^)]*\), en attente lui aussi/);
      expect(s).not.toMatch(/PID 111[^;]*c'est ce processus/);
    }
  });
});

describe('SKILL-280 — D5 : estDeploy, un seul prédicat', () => {
  // Les motifs de la garde ci-dessous, déclarés UNE fois et partagés avec
  // l'auto-test qui les éprouve (finding 8 de la gate) : une retouche qui
  // affaiblit le motif de la garde affaiblit aussi celui de l'auto-test, qui
  // rougit alors sur une forme interdite.
  const LIT = String.raw`['"\x60]/deploy['"\x60]`;
  const COMPARAISON = new RegExp(
    String.raw`[!=]==?\s*${LIT}|${LIT}\s*[!=]==?|\.(?:includes|startsWith|endsWith|indexOf)\(\s*['"\x60]/deploy`
  );
  const RECOMPOSITION = /lock\.deploy|['"\x60]\.deploy['"\x60]|RESERVATION_SUFFIXE/;

  // ⚠️ Mutation : comparer par inclusion, ou accepter un détenteur illisible → rouge.
  it('/deploy → vrai ; /send, branche quelconque, /deploy ship, détenteur illisible → faux', () => {
    expect(estDeploy({ pid: 1, branche: '/deploy', ts: T0 })).toBe(true);
    expect(estDeploy({ pid: 1, branche: '/send', ts: T0 })).toBe(false);
    expect(estDeploy({ pid: 1, branche: 'claude/skill-280', ts: T0 })).toBe(false);
    expect(estDeploy({ pid: 1, branche: '/deploy ship', ts: T0 })).toBe(false);
    expect(estDeploy(null)).toBe(false);
    expect(estDeploy(undefined)).toBe(false);
  });

  // Garde : aucun fichier de `tools/flow/` autre que `verrou.mjs` ne compare
  // le libellé `'/deploy'` lui-même, ni ne recompose le nom de la réservation.
  // ⚠️ Mutation : écrire `branche === '/deploy'` dans send.mjs, ou
  // `fichier + '.deploy'` dans deploy.mjs → rouge.
  it('aucun autre fichier de tools/flow/ ne compare `/deploy` ni ne recompose la réservation', () => {
    const dossier = new URL('../tools/flow/', import.meta.url);
    const fautifs = fs
      .readdirSync(dossier)
      .filter((f) => f.endsWith('.mjs') && f !== 'verrou.mjs')
      .filter((f) => {
        const src = fs.readFileSync(new URL(f, dossier), 'utf8');
        return COMPARAISON.test(src) || RECOMPOSITION.test(src);
      });
    expect(fautifs).toEqual([]);
  });

  // Le garde-fou ci-dessus rougit bien sur une comparaison ou une
  // recomposition réelles — sur SES motifs, pas sur une copie.
  it('le motif de la garde reconnaît les formes interdites', () => {
    expect(COMPARAISON.test("if (d.branche === '/deploy')")).toBe(true);
    expect(COMPARAISON.test("'/deploy' !== b")).toBe(true);
    expect(COMPARAISON.test("b.startsWith('/deploy')")).toBe(true);
    expect(COMPARAISON.test("b.includes('/deploy')")).toBe(true);
    expect(COMPARAISON.test("say('✗ /deploy ne se lance que depuis main')")).toBe(false);
    expect(RECOMPOSITION.test("const r = `${fichier}.deploy`; fs.openSync('flow-send.lock.deploy')")).toBe(true);
    expect(RECOMPOSITION.test("fichier + '.deploy'")).toBe(true);
    expect(RECOMPOSITION.test("import { fichierReservation } from './verrou.mjs'")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// SKILL-282 (specs/skill-282.md, C1 à C4 et § Tests) — un détenteur lisible,
// sans bail, dont le PID est vivant mais dont le processus a démarré APRÈS le
// `ts` du contenu, au-delà de la marge `VERROU_IDENTITE_MARGE_MS` (SKILL-284,
// qui amende C1), n'est pas celui qui a pris le verrou : son PID a été
// réattribué → orphelin, motif `pid-reattribue`. Démarrage dans la marge
// (bornes incluses) ou antérieur → vivant. Heure de démarrage inconnue →
// régime de SKILL-280 (D3), jamais un vol.
//
// ⚠️ Mutation-témoin (§ Tests) : inverser la comparaison (démarrage < `ts` →
// orphelin) → les cas « démarrage < ts » et « démarrage > ts + marge »
// rougissent tous deux.
describe('SKILL-282 — C1 : jugerOrphelin, identité du détenteur', () => {
  const vivant = () => true;
  const contenu = detenteurJson({ pid: 77, branche: 'claude/b', ts: T0 });

  // ⚠️ Mutation : orphelin quand le démarrage précède `ts` → rouge.
  it('lisible sans bail, PID vivant, démarrage < ts → non orphelin', () => {
    const vus = [];
    const j = jugerOrphelin({
      contenu,
      mtimeMs: T0,
      now: T0 + 1000,
      pidVivant: vivant,
      heureDemarrage: (p) => (vus.push(p), T0 - 5_000),
    });
    expect(j).toMatchObject({ orphelin: false, motif: null });
    expect(vus).toEqual([77]);
  });

  // SKILL-284 (C1) : amendé — sous SKILL-282 ce cas (`ts` + 500 ms) affirmait
  // l'orphelin ; il est maintenant DANS la marge → vivant.
  // ⚠️ Mutation : retirer la marge (`depart > ts`) → rouge.
  it('SKILL-284 — démarrage = ts + 500 ms (dans la marge) → non orphelin', () => {
    const j = jugerOrphelin({ contenu, mtimeMs: T0, now: T0 + 1000, pidVivant: vivant, heureDemarrage: () => T0 + 500 });
    expect(j).toMatchObject({ orphelin: false, motif: null });
  });

  // SKILL-284 (C1) : borne incluse. ⚠️ Mutation : retirer la marge, ou comparer
  // en `>=` → rouge.
  it('SKILL-284 — démarrage = ts + VERROU_IDENTITE_MARGE_MS (borne incluse) → non orphelin', () => {
    const j = jugerOrphelin({ contenu, mtimeMs: T0, now: T0 + 1000, pidVivant: vivant, heureDemarrage: () => T0 + VERROU_IDENTITE_MARGE_MS });
    expect(j).toMatchObject({ orphelin: false, motif: null });
  });

  // ⚠️ Mutation : ne pas consulter l'heure de démarrage, un autre motif, ou une
  // marge trop large → rouge.
  it('lisible sans bail, PID vivant, démarrage > ts + marge → orphelin, motif pid-reattribue', () => {
    const j = jugerOrphelin({
      contenu,
      mtimeMs: T0,
      now: T0 + 1000,
      pidVivant: vivant,
      heureDemarrage: () => T0 + VERROU_IDENTITE_MARGE_MS + 1,
    });
    expect(j).toMatchObject({ orphelin: true, motif: 'pid-reattribue' });
    expect(j.detenteur).toMatchObject({ pid: 77, ts: T0 });
  });

  // SKILL-284 (C1/C3) : la marge est nommée et vaut 5 s.
  it('SKILL-284 — VERROU_IDENTITE_MARGE_MS vaut 5 000', () => {
    expect(VERROU_IDENTITE_MARGE_MS).toBe(5_000);
  });

  // SKILL-284 (Portée 5) : la durée écrite dans commands/send.md est celle de
  // la constante. ⚠️ Mutation : changer l'une sans l'autre → rouge.
  it('SKILL-284 — commands/send.md écrit la durée de la marge', () => {
    const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const send = fs.readFileSync(path.join(racine, 'commands', 'send.md'), 'utf8');
    // Écrite EN LETTRES : P1 (SKILL-75, commands-shape-coherence) interdit tout
    // « <n> s » / « <n> secondes » chiffré dans send.md ; ce test est le garde
    // qui manquait à ce chiffre-ci (il le lie à la constante).
    const EN_LETTRES = { trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10 };
    const m = /démarré\s+plus\s+de\s+([a-zé]+)\s+secondes\s+après\s+la\s+prise\s+du\s+verrou/.exec(send);
    expect(m).not.toBeNull();
    expect(EN_LETTRES[m[1]]).toBeDefined();
    expect(EN_LETTRES[m[1]] * 1000).toBe(VERROU_IDENTITE_MARGE_MS);
  });

  // C1 : « antérieure ou égale → vivant ». Depuis SKILL-284 la borne n'est plus
  // `ts` mais `ts` + marge : ce cas ne garde donc plus la comparaison large
  // (`>=`), que seul « borne incluse » (`ts` + marge) fait rougir.
  // ⚠️ Mutation : inverser la comparaison (démarrage < borne → orphelin) → rouge.
  it('démarrage = ts → non orphelin', () => {
    const j = jugerOrphelin({ contenu, mtimeMs: T0, now: T0 + 1000, pidVivant: vivant, heureDemarrage: () => T0 });
    expect(j).toMatchObject({ orphelin: false, motif: null });
  });

  // ⚠️ Mutation : lire `null` comme « réattribué » (vol), ou comme 0 → rouge.
  it('démarrage null (inconnu) → non orphelin : repli sur D3', () => {
    const j = jugerOrphelin({ contenu, mtimeMs: T0, now: T0 + 3 * 3_600_000, pidVivant: vivant, heureDemarrage: () => null });
    expect(j).toMatchObject({ orphelin: false, motif: null });
  });

  // ⚠️ Mutation : interroger l'heure de démarrage d'un PID mort (coût inutile),
  // ou faire primer l'identité sur la mort → rouge.
  it('PID mort → pid-mort, sans interroger l’heure de démarrage', () => {
    const vus = [];
    const j = jugerOrphelin({ contenu, mtimeMs: T0, now: T0 + 1000, pidVivant: () => false, heureDemarrage: (p) => (vus.push(p), T0 + 500) });
    expect(j).toMatchObject({ orphelin: true, motif: 'pid-mort' });
    expect(vus).toEqual([]);
  });

  // C4 — ⚠️ Mutation : juger un détenteur à bail sur son identité → le bail
  // valide d'un `verrou-cli prendre` déjà sorti serait volé → rouge.
  it('bail valide et démarrage > ts → jugé sur le bail, pas sur l’identité', () => {
    const vus = [];
    const aBail = detenteurJson({ pid: 77, branche: 'X start', ts: T0, bail: 600_000, jeton: 'j' });
    const j = jugerOrphelin({ contenu: aBail, mtimeMs: T0, now: T0 + 1000, pidVivant: vivant, heureDemarrage: (p) => (vus.push(p), T0 + 500) });
    expect(j).toMatchObject({ orphelin: false, motif: null });
    expect(vus).toEqual([]);
  });
});

describe('SKILL-282 — C1/C3 : prendreVerrou devant un PID réattribué', () => {
  // ⚠️ Mutation : ne pas passer `heureDemarrage` au jugement → le verrou reste
  // tenu, attente → rouge.
  it('verrou au PID réattribué → retiré avec une ligne pid-reattribue, puis pris sans attendre', async () => {
    const b = banc({ heureDemarrage: (p) => (p === 999 ? T0 + VERROU_IDENTITE_MARGE_MS + 1 : null) });
    fs.writeFileSync(b.fichier, detenteurJson({ pid: 999, branche: 'claude/autre', ts: T0 }));
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    expect(b.etat.sleeps).toEqual([]);
    expect(JSON.parse(fs.readFileSync(b.fichier, 'utf8')).pid).toBe(4242);
    const retrait = b.etat.lignes.filter((l) => /orphelin/.test(l));
    expect(retrait).toHaveLength(1);
    expect(retrait[0]).toMatch(/^\[flow\] verrou orphelin retiré \(pid-reattribue\) — /);
    expect(retrait[0]).toContain('999');
    expect(retrait[0]).toContain(b.fichier);
  });

  // ⚠️ Mutation : ne juger l'identité que pour le verrou, pas pour la
  // réservation → le preneur attend derrière une réservation abandonnée → rouge.
  it('réservation au PID réattribué → orpheline et retirée, le preneur prend sans attendre', async () => {
    const b = banc({ heureDemarrage: (p) => (p === 888 ? T0 + VERROU_IDENTITE_MARGE_MS + 1 : null) });
    const resa = fichierReservation(b.fichier);
    fs.writeFileSync(resa, detenteurJson({ pid: 888, ts: T0 }));
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    expect(b.etat.sleeps).toEqual([]);
    expect(fs.existsSync(resa)).toBe(false);
    const retrait = b.etat.lignes.filter((l) => /^\[flow\] réservation orpheline retirée/.test(l));
    expect(retrait).toHaveLength(1);
    expect(retrait[0]).toContain('(pid-reattribue)');
    expect(retrait[0]).toContain('888');
  });

  // C3 — ⚠️ Mutation : interroger à chaque retente (61 appels), ne jamais
  // re-vérifier (1 appel, et un détenteur réattribué plus tard ne serait plus
  // reconnu — cf. cas suivant), ou ne pas vérifier aussitôt un nouveau contenu
  // → rouge.
  it('cache : 5 min derrière le même contenu → au plus 6 appels, au plus un par minute', async () => {
    const appels = [];
    const b = banc({
      heureDemarrage: (p) => (appels.push({ t: b.etat.t, p }), T0 - 1_000),
      onSleep: (n, f, etat) => etat.t - T0 === 300_000 && fs.unlinkSync(f),
    });
    fs.writeFileSync(b.fichier, detenteurJson({ pid: 999, branche: 'claude/autre', ts: T0 }));
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    expect(b.etat.sleeps).toHaveLength(60);
    expect(appels[0].t).toBe(T0);
    expect(appels.length).toBeGreaterThanOrEqual(2);
    expect(appels.length).toBeLessThanOrEqual(6);
    for (let i = 1; i < appels.length; i++) expect(appels[i].t - appels[i - 1].t).toBeGreaterThanOrEqual(VERROU_IDENTITE_MS);
  });

  // C3 : la réponse gardée n'est qu'une réponse ; passé l'intervalle, l'identité
  // est re-vérifiée — un PID réattribué pendant l'attente finit reconnu.
  // ⚠️ Mutation : garder la réponse pour toujours → attente sans fin → rouge.
  it('re-vérification après VERROU_IDENTITE_MS : détenteur reconnu réattribué en cours d’attente', async () => {
    const b = banc({
      maxSleeps: 200,
      heureDemarrage: () => (b.etat.t - T0 >= 90_000 ? T0 + VERROU_IDENTITE_MARGE_MS + 1 : T0 - 1),
    });
    fs.writeFileSync(b.fichier, detenteurJson({ pid: 999, branche: 'claude/autre', ts: T0 }));
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    expect(b.etat.t - T0).toBeGreaterThanOrEqual(90_000);
    expect(b.etat.t - T0).toBeLessThanOrEqual(90_000 + VERROU_IDENTITE_MS);
    expect(b.etat.lignes.some((l) => /verrou orphelin retiré \(pid-reattribue\)/.test(l))).toBe(true);
  });

  // ⚠️ Mutation : cache par PID ou global au lieu de par contenu → le nouveau
  // détenteur n'est pas vérifié aussitôt → rouge.
  it('changement de contenu → vérification immédiate du nouveau détenteur', async () => {
    const appels = [];
    const b = banc({
      heureDemarrage: (p) => (appels.push({ t: b.etat.t, p }), b.etat.t - 1),
      onSleep: (n, f, etat) => {
        if (etat.t - T0 === 20_000) fs.writeFileSync(f, detenteurJson({ pid: 1001, branche: 'claude/tiers', ts: T0 + 20_000 }));
        if (etat.t - T0 === 40_000) fs.unlinkSync(f);
      },
    });
    fs.writeFileSync(b.fichier, detenteurJson({ pid: 999, branche: 'claude/autre', ts: T0 }));
    const r = await prendreVerrou(b.deps);
    expect(r.ok).toBe(true);
    expect(appels).toEqual([
      { t: T0, p: 999 },
      { t: T0 + 20_000, p: 1001 },
    ]);
  });
});

describe('SKILL-282 — C2 : heureDemarrage', () => {
  const COMMANDE_WIN = (pid) =>
    `(Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}').CreationDate.ToUniversalTime().ToString('o')`;
  const lanceur = (r, vus = []) => (cmd, args, opts) => {
    vus.push({ cmd, args, opts });
    if (r instanceof Error) throw r;
    return { status: 0, stdout: '', stderr: '', ...r };
  };

  it('VERROU_IDENTITE_MS vaut 60 s (C3)', () => {
    expect(VERROU_IDENTITE_MS).toBe(60_000);
  });

  // ⚠️ Mutation : autre commande, autre exécutable, pas de délai borné → rouge.
  it('win32 : la commande PowerShell de C2, délai 5 s ; sortie ISO → millisecondes', () => {
    const vus = [];
    const ms = heureDemarrage(1234, {
      platform: 'win32',
      spawnSync: lanceur({ stdout: '2026-12-05T18:05:55.5752640Z\r\n' }, vus),
    });
    expect(ms).toBe(Date.parse('2026-12-05T18:05:55.575Z'));
    expect(vus).toHaveLength(1);
    expect(vus[0].cmd).toBe('powershell.exe');
    expect(vus[0].args).toEqual(['-NoProfile', '-NonInteractive', '-Command', COMMANDE_WIN(1234)]);
    expect(vus[0].opts).toMatchObject({ timeout: 5_000, encoding: 'utf8' });
  });

  // ⚠️ Mutation : PowerShell hors Windows, ou autre format de `ps` → rouge.
  it('autre plateforme : ps -o lstart= -p <pid>, délai 5 s ; sortie de ps → millisecondes', () => {
    const vus = [];
    const ms = heureDemarrage(1234, {
      platform: 'linux',
      spawnSync: lanceur({ stdout: 'Sat Dec  5 18:05:55 2026\n' }, vus),
    });
    expect(ms).toBe(new Date(2026, 11, 5, 18, 5, 55).getTime());
    expect(vus).toHaveLength(1);
    expect(vus[0].cmd).toBe('ps');
    expect(vus[0].args).toEqual(['-o', 'lstart=', '-p', '1234']);
    expect(vus[0].opts).toMatchObject({ timeout: 5_000, encoding: 'utf8' });
  });

  // ⚠️ Mutation : rendre autre chose que `null` sur un échec (NaN, 0, levée) → rouge.
  for (const plateforme of ['win32', 'linux']) {
    const cas = [
      ['sortie vide', { stdout: '\r\n' }],
      ['code non nul', { status: 1, stdout: '2026-12-05T18:05:55.5752640Z\n' }],
      ['délai dépassé (error, status null)', { status: null, error: Object.assign(new Error('t'), { code: 'ETIMEDOUT' }), stdout: '' }],
      ['sortie non analysable', { stdout: 'pas une date\n' }],
      ['exception du lanceur', new Error('ENOENT')],
    ];
    for (const [nom, r] of cas) {
      it(`${plateforme} : ${nom} → null`, () => {
        expect(heureDemarrage(1234, { platform: plateforme, spawnSync: lanceur(r) })).toBe(null);
      });
    }
  }

  // ⚠️ Mutation : ne pas valider le PID avant de l'insérer dans la commande →
  // un contenu de verrou forgé injecterait du PowerShell → rouge.
  for (const pid of [1.5, -3, 0, Number.NaN, '123', "1'); Remove-Item x; ('", null, undefined]) {
    it(`pid non entier strictement positif (${String(pid)}) → null, aucun lancement`, () => {
      const vus = [];
      expect(heureDemarrage(pid, { platform: 'win32', spawnSync: lanceur({ stdout: '2026-12-05T18:05:55Z' }, vus) })).toBe(null);
      expect(vus).toEqual([]);
    });
  }
});
