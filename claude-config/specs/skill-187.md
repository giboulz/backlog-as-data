---
id: SKILL-187
title: cloture : un fichier ignoré ne bloque l'archivage que s'il serait perdu
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-10-19
---

# SKILL-187

## Symptôme

`/cloture` refuse d'archiver une conversation dont le worktree de session porte
des fichiers ignorés par git, alors que rien n'y serait perdu et que
l'utilisateur n'a rien à régler. Cas rapporté le 2026-10-19 : le récap a bloqué
sur `.claude/settings.local.json`, `.claude/suivi/` et `.env.local`. Le message
demandait de vérifier que ces fichiers existaient aussi dans le checkout
principal, ce que l'outil peut vérifier lui-même et que l'utilisateur, lui, ne
peut pas « régler ».

Le même jour, sur les 4 worktrees de session de `cockpitLean- Risque` : tous
portent `.next/` et `next-env.d.ts`, 2 portent `tsconfig.tsbuildinfo`, et
`silly-morse-d19561` porte un `.claude/settings.local.json` identique à celui
du principal. Constat rejouable depuis `$HOME`, pour chaque worktree `W` hors
`agent-*` de `git -C "cockpitLean- Risque" worktree list --porcelain` :
`git -C "$W" status --porcelain --ignored | grep '^!!' | grep -v node_modules`,
puis `cmp "$W/.claude/settings.local.json" "cockpitLean- Risque/.claude/settings.local.json"`.
Sur un projet Next.js, `/cloture` n'archive donc à peu près jamais.

## Cause racine

Le prédicat « récap propre » de `commands/cloture.md`, § Archivage (SKILL-186,
D2, resserré par le commit `f1df62f`), bloque sur l'**existence** d'une ligne
`!!` hors `node_modules/` dans `git status --porcelain --ignored` du worktree de
session. Or le motif de ce blocage, écrit dans le même paragraphe, est la
**perte** : « ils partiraient avec le nettoyage ». Le prédicat et son motif
divergent sur trois familles de fichiers qui ne se perdent pas :

1. **les liens** : `.env.local` est un lien vers celui du principal. La cible
   survit au retrait du worktree ;
2. **les copies** : un fichier présent et identique dans le checkout principal
   (`settings.local.json` copié dans le worktree, plan de `/suivi`, qui écrit
   dans `<chemin_main>/.claude/suivi/` : `commands/suivi.md`, § Étape 1) ;
3. **les artefacts régénérables** : `.next/`, `*.tsbuildinfo`, `next-env.d.ts`.
   Seul `node_modules/` était exempté.

Le contrôle est un `grep` en prose bash, sans test : rien ne pouvait le confronter
à ces cas.

## Correction attendue

Un fichier ignoré du worktree de session bloque l'archivage **seulement s'il
serait perdu** par le nettoyage. Le calcul passe dans l'outil, dans un verbe
neuf et testé de `tools/cloture/cloture.mjs` : `ignores`. Le skill lit la sortie
de ce verbe au lieu de son `grep`.

**D1 — Le verbe.** `node cloture.mjs ignores --repo <chemin>`. Il ne lit **aucun**
transcript : ce contrôle ne dépend pas de la conversation, et un transcript
introuvable ne doit pas le rendre aveugle. Les drapeaux `--session-id` et
`--projects-root` y sont refusés (drapeau inconnu, code 2), selon l'invariant
des autres verbes.

**D2 — Les entrées.** Le verbe lit `git -C <repo> status --porcelain=v1 -z
--ignored` et ne retient que les entrées `!!`. `-z` sert à ce que les chemins ne
soient pas cités (un nom avec espace ou accent arrive brut). git replie un dossier
entièrement ignoré en **une** entrée suffixée par `/` (`!! .claude/`, `!! .next/`).
Constaté le 2026-10-19 avec git 2.53.0.windows.2 dans un dépôt jetable
(`.gitignore` à `.next/` et `.claude/settings.local.json`, puis `git status
--porcelain=v1 -z --ignored | tr '\0' '\n'`).

**D3 — Le principal.** Le checkout principal est la première entrée de `git -C
<repo> worktree list --porcelain`, résolue par la fonction existante
`mainCheckoutOf` de `cloture.mjs`, jamais recopiée.

> ⚠️ **Supersédé par SKILL-189** (en partie : la table ci-dessous) : une règle `suivi-copy` (non bloquante) s'insère en position 2, les suivantes se décalent d'un cran.

**D4 — Le verdict d'une entrée.** Une ligne JSON par entrée `!!`,
`{ path, issue, detail }`. `path` est le chemin relatif rendu par git. Les règles
s'appliquent **dans cet ordre**, et la première qui s'applique l'emporte :

| Ordre | Cas | `issue` | Bloque |
|---|---|---|---|
| 1 | l'entrée est **régénérable** (D5) | `regenerable` | non |
| 2 | `lstat` dit lien symbolique ou jonction | `link` | non |
| 3 | fichier ordinaire, présent dans le principal au même chemin relatif, contenu **octet pour octet identique** | `identical` | non |
| 4 | fichier ordinaire absent du principal, ou dont le contenu diffère | `lost` | oui |
| 5 | dossier absent du principal | `lost`, `detail` « absent du checkout principal » | oui |
| 6 | dossier présent dans le principal : parcouru (D6) ; `lost` si au moins un de ses fichiers l'est, sinon `identical` | `lost` / `identical` | si `lost` |
| 7 | un `lstat`, une lecture ou un parcours lève, ou le principal n'a pas été résolu | `error`, motif dans `detail` | oui |

Un `lost` de dossier liste dans `detail` les chemins relatifs des fichiers perdus.

Quand `<repo>` est lui-même le principal, chaque fichier est trivialement
identique à lui-même : le verbe rend `identical`, sans cas spécial. Ce cas ne se
joue d'ailleurs pas : le skill ne lance pas ce contrôle sur un checkout partagé
(§ Archivage, inchangé sur ce point).

**D5 — Régénérable.** Une constante unique de `cloture.mjs`, testée. Une entrée,
ou un fichier rencontré pendant un parcours, est régénérable si :

- un de ses segments vaut `node_modules` ou `.next` ;
- ou son nom de base finit par `.tsbuildinfo` ;
- ou son nom de base vaut `next-env.d.ts`.

La liste s'étend quand un nouveau bruit est constaté. Ce qu'elle ne nomme pas
continue de bloquer s'il serait perdu : c'est l'arbitrage pris avec
l'utilisateur le 2026-10-19 (option A). L'option B, où aucun fichier ignoré ne
bloquerait, a été écartée parce qu'un brouillon non suivi partirait sans arrêt.
La règle 1 passe **avant** le parcours : un `.next/` n'est jamais parcouru.

**D6 — Le parcours d'un dossier présent dans le principal.** Récursif, sans
jamais suivre un lien. Chaque élément rencontré suit les règles 1, 2, 3, 4 et 7
de D4 : un lien n'est pas suivi, un régénérable n'est pas parcouru, et un
sous-dossier absent du principal compte comme perdu en entier, sans être
parcouru.

**D7 — Signal de vie et sorties.**

- Arguments invalides, ou `--repo` qui n'est pas un dépôt git → code 2, comme
  les autres verbes.
- `git status` en échec → code 0, motif sur stderr, aucune ligne sur stdout,
  **sans** ligne de vie.
- Sinon, une ligne sur stderr, `ignorés lus : <repo> · principal : <principal>`,
  écrite même quand il n'y a aucune entrée. Elle distingue « rien d'ignoré »
  d'un outil qui n'a pas tourné, sur le modèle de `transcript lu : …`.

**D8 — Le prédicat du skill.** Dans `commands/cloture.md`, § Archivage, la puce
« fichiers ignorés du worktree de la session » prend la forme suivante.
**Bloquent** : une ligne d'`issue` `lost` ou `error` (nommée dans le récap avec
son `detail`), un code non nul, ou l'absence de la ligne `ignorés lus : …` sur
stderr. `regenerable`, `link` et `identical` ne bloquent pas. L'exemption du
checkout partagé (« ne joue pas ce contrôle ») reste telle quelle.

## Portée

1. **`tools/cloture/cloture.mjs`** :
   - le verbe `ignores` (D1 à D7), avec sa constante de motifs régénérables (D5) ;
   - `parseArgs` accepte `ignores` et y refuse `--session-id` et
     `--projects-root` ;
   - `main` aiguille `ignores` **avant** la résolution du transcript ;
   - `USAGE` et le commentaire de tête (« Deux verbes ») nomment le troisième.
   Le verdict d'une entrée est une fonction exportée, testée sans git.
2. **`commands/cloture.md`**, § Archivage :
   - la puce des fichiers ignorés suit D8 ; son bloc bash pose `CLOTURE` et
     `REPO` lui-même puis appelle `node "$CLOTURE" ignores --repo "$REPO"`, et
     remplace le bloc `git status --porcelain --ignored | grep` ;
   - le paragraphe « Pourquoi ces blocages » dit « fichiers ignorés qui seraient
     perdus » là où il dit « porteur de fichiers ignorés ».
3. **`__tests__/cloture-coherence.test.js`** : les cas de § Tests, et dans le bloc
   « Prose » les ancres de p10 qui changent (§ Tests).
4. **`specs/skill-186.md`** (`shipped`) : le bandeau de supersession d'une ligne,
   en tête de `## Décision`, qui nomme SKILL-187 pour la puce « fichiers ignorés
   du worktree de la session » de D2, **est déjà posé à la maturation**
   (convention de `commands/mature.md`, § Étape 5). L'implémentation n'y touche
   pas, et D2 n'est pas réécrite.

Constat des porteurs (contrôle 1), depuis `$HOME/.claude` :
`git grep -n -e "--ignored" -e "fichiers ignorés" -- ':!projects'`. Résultat au
2026-10-19 :

- `commands/cloture.md` lignes 72, 199 à 211 et 230 : à toucher, sauf la ligne 72 ;
- `specs/skill-186.md` : à toucher par le bandeau ;
- `specs/skill-176.md` lignes 151-152 : compte rendu daté du volet 1, hors du
  contrôle visé, laissé intact ;
- `tools/cloture/cloture.mjs` lignes 545 à 553, `__tests__/cloture-coherence.test.js`
  lignes 874, 883, 1011, 1059 et 1122 : voir ci-dessous.

**Laissé tel quel, sciemment** : l'étape 1 de `processAgent` (`cloture.mjs` vers
la ligne 545) et la ligne 72 de `commands/cloture.md`, qui **notent** les
fichiers ignorés partis avec un worktree d'**agent** retiré. Ces notes ne
bloquent rien, et leur filtre `hasNodeModulesSegment` est inchangé.

## Hors-scope

- Les worktrees d'agents (volet 1) : leurs fichiers ignorés sont notés, jamais
  bloquants (voir § Portée).
- Rendre le prédicat entier calculable par l'outil (un verbe `verdict`) : c'est
  le hors-scope déjà écrit dans `specs/skill-186.md`, qui reste ouvert.
- Ouvrir la liste des motifs régénérables par projet (fichier de config) : pas
  avant qu'un second projet en ait besoin.

## Tests

Tous dans `__tests__/cloture-coherence.test.js`, le fichier de test existant de
l'outil et du skill.

**Verdict d'une entrée, sans git** (fonction exportée, `fs` réel sur dossiers
temporaires) :

- **i1, régénérable** : `node_modules/`, `.next/`, `a/.next/x`,
  `tsconfig.tsbuildinfo`, `next-env.d.ts` → `regenerable`, **même absents du
  principal** ; `nextjs/`, `next-env.d.ts.bak`, `x.tsbuildinfo.old` → **pas**
  `regenerable`.
- **i2, lien** : une jonction de dossier (`fs.symlinkSync(cible, p, 'junction')`,
  qui ne demande aucun privilège sous Windows) vers un dossier absent du
  principal → `link`.
- **i3, fichier identique** → `identical` ; **i4** même chemin, contenu
  différent → `lost` ; **i5** absent du principal → `lost`.
- **i6, dossier** : absent du principal → une seule ligne `lost`, `detail`
  « absent du checkout principal » ; présent, avec tous ses fichiers identiques
  → `identical` ; présent, avec un fichier différent → `lost`, et `detail` nomme
  ce fichier et lui seul ; un `.next/` imbriqué et absent du principal ne rend
  pas son dossier `lost` (D6).
- **i7, erreur** : principal non résolu (`null`) pour un fichier ordinaire →
  `error`.

**Verbe `ignores`, dépôt temporaire** (`mkRepo` et un `git worktree add` comme
d1) :

- **i8** : un worktree de session qui porte `.env.local` (jonction ou fichier
  identique), `.claude/settings.local.json` identique, `.next/x`,
  `tsconfig.tsbuildinfo` et `next-env.d.ts` → code 0, aucune ligne `lost` ni
  `error`, ligne `ignorés lus :` sur stderr. C'est la non-régression du cas
  rapporté.
- **i9** : le même, plus `brouillon.md` ignoré et absent du principal → une
  ligne `lost` pour `brouillon.md`.
- **i10** : aucun fichier ignoré → stdout vide, code 0, ligne `ignorés lus :`
  présente.
- **i11** : `git status` en échec (`run` injecté, sur le modèle de g1) → aucune
  ligne `ignorés lus :`, motif sur stderr.

**Arguments** : ajouter à e1 `ignores` sans `--repo`, avec `--session-id`, avec
`--projects-root`, avec un positionnel superflu, et sur un `--repo` non git →
code 2 chacun. Le verbe ne lit aucun transcript : `ignores --repo <dépôt>` avec
`env: {}` et un `homedir` sans `projects/` rend code 0.

**Prose de `commands/cloture.md`** :

- **p10** : dans `ANCRES_BLOQUANTES`, `--ignored` et `node_modules/` sont
  **retirés** (le skill ne les écrit plus) et remplacés par `ignores --repo`,
  `lost` et `ignorés lus`. La mutation `--ignored` de p10 devient la mutation
  `ignores --repo`. **Invalidés** par le ticket : ces deux ancres et cette
  mutation. Le REFLOW de p10 gagne `ignorés lus`.
- **p2b** reste vert : le nouveau bloc pose `CLOTURE` et `REPO` lui-même.
- **p16** reste vert : « ne joue pas ce contrôle » est conservé.
- p1 à p9, p11 à p15 et p17 restent verts sans retouche : aucune de leurs ancres
  n'est dans la puce touchée (titres, résolveur, « transcript introuvable »,
  « à vérifier », « aucune friction », `"self"`, ordre des sections,
  invitation, « pas de second essai », phrases retirées, annonce, « tapé »,
  « § Archivage », « geste destructeur », `select:…`, « un outil absent n'est
  pas ce cas »).
- g1 à g4 restent verts : le verbe neuf passe par `runGit` et n'ajoute ni
  `spawnSync` ni seconde règle de fusion.

## Vérification

Depuis le worktree de l'implémentation (`<home>/claude-config-wt/<nom>`, où
`npm install` est un préalable explicite, selon le `CLAUDE.md` global,
§ Environnement de test) :

```bash
npm test -- cloture-coherence
npm test
```

Les deux doivent sortir en code 0. Puis, à la main, une fois livré : depuis un
worktree de session de `cockpitLean- Risque` (ceux du § Symptôme),
`node "$HOME/.claude/tools/cloture/cloture.mjs" ignores --repo .` ne doit rendre
aucune ligne `lost` pour `.next/`, `next-env.d.ts`, `tsconfig.tsbuildinfo` ni
`.claude/settings.local.json` quand celui-ci est identique au principal.
