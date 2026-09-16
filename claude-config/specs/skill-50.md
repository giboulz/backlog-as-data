---
id: SKILL-50
title: Notes d amendement : specs/skill-13.md et specs/skill-44.md remis en accord avec SKILL-44
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: low
  review: light
  matured: 2026-08-22
---

# SKILL-50

## Problème

SKILL-44 a changé le critère qui tranche `same-repo` / `cross-repo` : ce n'est plus
l'égalité des chemins normalisés, c'est le **`git dir` commun**. Deux contrats écrits
n'ont pas suivi, et **les deux peuvent faire casser le code de bonne foi**. Ce ticket
ferme **deux escalades E1** rendues par la gate de SKILL-49 (findings 1 et 5), écrites
dans `specs/skill-49.md` § Escalades.

### 1. La note d'amendement de `specs/skill-13.md` est à l'envers

`specs/skill-13.md`:123 porte `⚠️ **Ce ticket amende [[SKILL-44]]**`, suivi de « le cas
(b) ci-dessus est **faux** depuis ce ticket ».

La convention du dépôt, telle qu'elle est écrite dans `specs/skill-03.md`:50, place
cette formule dans la spec du ticket **amendeur** — là, « ce ticket » résout vers
SKILL-03, qui amende SKILL-01. Recopiée dans `specs/skill-13.md`, **la déixis
s'inverse** : « ce ticket » y désigne SKILL-13. La note livrée se lit donc
« SKILL-13 amende SKILL-44 », et la phrase suivante « faux depuis SKILL-13 » — depuis le
ticket qui l'énonce.

Résultat : **SKILL-44, le vrai amendeur, passe pour l'amendé**, et SKILL-49, auteur de la
note, n'apparaît nulle part.

⚠️ **Le corps de la note est juste** — le repli explicite sur la comparaison de chemins y
est documenté (c'était le finding 4, corrigé). Seul l'en-tête ment.

**Scénario** : un mainteneur ouvre `specs/skill-13.md` avant de toucher `determineMode`,
lit D3 (« (b) différentes → cross-repo ») puis la note, en déduit que SKILL-13 est
postérieur à SKILL-44, retient donc D3 comme contrat en vigueur, et « rétablit » la
comparaison de chemins dans `preflight.mjs`. C'est **littéralement la mutation-témoin du
premier test de SKILL-44**, réintroduite de bonne foi.

**Pourquoi SKILL-49 n'a pas pu le corriger** : la formulation était **dictée verbatim**
par sa § Décision 2. En changer la direction, c'était changer ce que la spec prescrit.
⚠️ C'était une erreur de cette spec-là, et une erreur évitable : SKILL-31, livré le même
jour quelques heures plus tôt, pose l'interdit — « ⛔ Ne pas imposer ce contenu sous
forme de blockquote à recopier littéralement — une formule verrouillée empêche sa propre
correction si sa logique se révèle fausse ».

### 2. `specs/skill-44.md` prescrit toujours la commande mesurée en exit 128

`specs/skill-44.md`:109 § Décision 2 continue de dicter mot pour mot
`git -C <sessionRoot> merge main --ff-only`, sans aucune marque d'amendement.

**Mesuré au banc d'essai le 2026-08-22** (dépôt jetable, cas courant : worktree de
session portant un `chore(backlog): new XX-01`, `main` ayant avancé) :

| Commande | Résultat |
|---|---|
| `merge main --ff-only` | **exit 128** — `fatal: Not possible to fast-forward, aborting.` |
| `rebase main` | exit 0 — commit local conservé et rejoué, ticket de `main` visible |

SKILL-49 a remplacé la chaîne **dans `preflight.mjs`**, mais pas dans le contrat qui la
dictait.

**Scénario** : un futur ticket touchant ce message ouvre le contrat propriétaire,
`specs/skill-44.md`, lit la rédaction prescrite en § Décision 2, et rétablit
`merge main --ff-only` — la § Escalade E1.c qui documente le défaut vit 190 lignes plus
bas et se termine sur « Ce qui reste à arbitrer », **sans dire que l'arbitrage a eu
lieu**.

**Pourquoi SKILL-49 n'a pas pu le corriger** : sa § Portée autorisait « la chaîne
dictée » dans `preflight.mjs`, pas le fichier `specs/skill-44.md`.

### Ce qui relie les deux

Les deux disent la même chose : **un contrat écrit ailleurs survit au code qu'il
décrit**. Et les deux vivent dans des specs que SKILL-49 n'avait pas le droit de
toucher. Un seul geste les ferme, parce que la correction de (1) consiste précisément à
écrire la note **dans `specs/skill-44.md`** — le fichier de (2).

## Décision

**Un ticket, un commit, deux fichiers.** Arbitrage du 2026-08-22.

### 1. La note d'amendement va chez l'amendeur

Écrire la note dans **`specs/skill-44.md`** — le ticket qui a changé le critère, donc
celui que la convention désigne. `specs/skill-44.md`:293 le reconnaît d'ailleurs
lui-même : la convention « n'a pas été appliquée » par SKILL-44.

Dans `specs/skill-13.md`, ne laisser qu'un **renvoi** à cet endroit, à la suite de la D3.

⛔ **Aucune formule dictée au mot près dans cette spec.** Ce qui est exigé, ce sont les
trois éléments que la note doit rendre identifiables — la leçon de l'escalade qu'on
ferme :

- **qui amende** (SKILL-44, par le changement de critère) ;
- **qui est amendé** (la D3 de `specs/skill-13.md`, cas (b)) ;
- **qui pose la note et quand** (ce ticket, à sa date).

Toute rédaction qui rend ces trois-là lisibles sans ambiguïté déictique convient. Un
lecteur doit pouvoir répondre « qui a changé quoi » sans ouvrir un troisième fichier.

⚠️ **Ne pas réécrire la D3 elle-même** comme si elle avait toujours dit le nouveau
critère : on perdrait la trace de ce que le contrat disait quand le code a été écrit.
Elle est amendée, pas corrigée.

### 2. `specs/skill-44.md` § Décision 2 : marquer la commande amendée

Marquer la § Décision 2 comme amendée, et donner la commande retenue —
`git -C "<sessionRoot>" rebase main` — avec le résultat mesuré qui la fonde (table du
§ Problème). ⛔ **Ne pas supprimer la rédaction d'origine** : elle explique pourquoi le
message d'erreur existe.

### 3. Clore la § Escalade E1.c de `specs/skill-44.md`

Son arbitrage **a eu lieu** (2026-08-22, sur mesure). La section se termine aujourd'hui
sur « Ce qui reste à arbitrer », ce qui la fait passer pour ouverte : y ajouter la
mention de clôture et le renvoi vers ce ticket.

⚠️ **C'est un cas général, pas un détail de ce ticket** : le dispositif écrit les
escalades (SKILL-31) mais **rien ne les ferme**. Ne pas généraliser ici — `BLG-08`
(`backlog-cli`) doit outiller « lister / relancer / fermer », et il est débloqué depuis la
livraison de SKILL-31. Ce ticket ferme **la seule** escalade qu'il touche.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `specs/skill-44.md` | **SKILL-44** | note d'amendement (D1) ; § Décision 2 marquée amendée avec la commande retenue (D2) ; § Escalade E1.c close (D3) |
| `specs/skill-13.md` | **SKILL-13 / SKILL-14** | la note actuelle (l.123) devient un **renvoi** vers `specs/skill-44.md` ; la D3 n'est pas réécrite |

### ✅ Autorisations écrites

Données ici pour **SKILL-44** et **SKILL-13/14**, **bornées** aux gestes du tableau.
Reste interdit : toute autre section de ces deux specs, et le corps de la D3.

⚠️ **Portée volontairement au niveau du fichier, pas de la section.** Leçon directe de
SKILL-48 : y borner à « cette section précise » a produit **trois escalades sur quatre
findings**, toutes parce que le défaut débordait d'une ligne. Si la gate remonte un
passage voisin **de même nature** dans l'un de ces deux fichiers, il est **dans** la
portée.

⚠️ **D7 — surfaces intouchables** : la sortie JSON de `preflight.mjs`, le contrat d'appel
de `/send`, les hooks backlog, les agent-defs et leur générateur. Aucune ne bouge.

⚠️ **Aucun code n'est touché.** `tools/sdd/preflight.mjs` porte déjà la bonne commande
depuis SKILL-49 ; ce ticket ne fait que mettre les contrats en accord avec lui. Si le
geste demande d'éditer du code : **arrêter et signaler**.

⚠️ **Plafonds** : ni `commands/sdd-run-ticket.md` ni `prompts/` ne sont touchés —
`PLAFOND_SKILL` et `PLAFOND_PROMPTS` sont **inchangés**. Si l'un bouge, la portée a
débordé : arrêter.

**Commit scopé, obligatoire** — `--only` sur les chemins nommés. `$HOME/.claude` est un
checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **Changer le comportement de `determineMode`** : seuls ses **contrats écrits** sont
  corrigés. Le code est juste.
- **Généraliser la clôture des sections « Ce qui reste à arbitrer »** (§ Décision 3) →
  `BLG-08`.
- **Les escalades de SKILL-48** (F0, `specs/skill-40.md`, `specs/skill-35.md`) : deux
  autres tickets, sans aucun fichier en commun — parallélisables avec celui-ci.
- **Corriger la § Décision 2 de `specs/skill-49.md`** (qui a dicté la formule fautive) :
  la leçon est déjà écrite dans son § Escalades ; y revenir n'ajouterait rien.

## Tests

Ce ticket ne touche que des specs : **aucun test de comportement n'est concerné**, et
c'est le résultat attendu.

- **La suite entière reste verte, au même compte** avant et après. Si un test bouge, la
  portée a débordé — c'est le seul signal mécanique de ce ticket, et il faut le
  constater explicitement.
- ⛔ **Ne pas écrire de test de forme sur la rédaction des notes.** Un test qui figerait
  la formulation reproduirait le défaut qu'on corrige : une formule verrouillée qui
  empêche sa propre correction. La vérification est humaine ici, et c'est assumé.

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence et gitignore
`node_modules/` : `npm install` y est un préalable **explicite**.

## Vérification

1. **La question « qui a changé quoi, et quand » se répond sans ouvrir un troisième
   fichier**, depuis `specs/skill-13.md` comme depuis `specs/skill-44.md`. C'est le
   critère, pas la présence d'une formule.
2. **Aucune déixis ambiguë ne subsiste** : plus aucune occurrence de « ce ticket » dont
   le référent dépende du fichier où on la lit, dans les deux specs touchées.
3. **La D3 de `specs/skill-13.md` est intacte** — amendée, pas réécrite :
   ```bash
   git diff main -- specs/skill-13.md
   ```
   le cas (b) d'origine doit toujours y figurer.
4. **La § Escalade E1.c de `specs/skill-44.md` porte sa clôture** et ne se termine plus
   sur un « reste à arbitrer » sans suite.
5. **La suite entière est verte au même compte qu'avant**, et **aucun fichier de code
   n'est dans le diff**.
6. **Le commit est scopé** aux deux chemins du § Portée — `--only`, checkout vivant :
   ni `stash` ni `clean`.

## Escalade E3 — un test existant verrouillait le défaut que ce ticket corrige
→ Traitée par SKILL-50 (2026-08-24).

Remontée par la gate de revue (finding 2) : le § Portée ne nomme que
`specs/skill-44.md` et `specs/skill-13.md`, et prescrit un commit `--only` sur ces
deux chemins. Or `__tests__/mode-criterion-coherence.test.js` (issu de SKILL-49)
asserte littéralement `expect(contenu).toContain('⚠️ **Ce ticket amende
[[SKILL-44]]**')` sur `specs/skill-13.md` — exactement la chaîne que la § Décision 1
ordonne de supprimer. Le geste demandé par ce ticket est donc **inévitablement** en
conflit avec un test vert préexistant : cas **E3** (`prompts/impl-cross.md` § « Si tu
es repris avec des findings »).

**Disposition** : le test a été mis à jour pour vérifier le contrat corrigé (l'ancienne
déixis a disparu, `specs/skill-13.md` renvoie vers `specs/skill-44.md`, la D3 reste
intacte), sans figer la rédaction des nouvelles notes (conformément au § Tests
ci-dessus). Le nombre de cas de test dans ce fichier est resté identique
(3 `it` dans le describe concerné, avant comme après). Le commit inclut donc trois
fichiers, pas deux — l'écart au § Portée est **documenté ici**, pas seulement dans le
message de commit, pour qu'un opérateur appliquant la § Vérification 5 puisse
distinguer ce débordement légitime d'un débordement subi.
