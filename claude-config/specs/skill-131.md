---
id: SKILL-131
title: Promouvoir le detecteur de bandeau Supersede par en helper partage et migrer ses cinq porteurs
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-13
---

# SKILL-131

## Problème

Le bandeau de supersession — `> ⚠️ **Supersédé par SKILL-NN**`, posé en tête d'une
section d'une spec livrée dont un ticket supersède la décision
(`commands/mature.md` § Étape 5) — est détecté par **cinq assertions
indépendantes**, chacune avec son propre motif recopié. Constat :

```bash
cd "$HOME/.claude" && grep -rc "Supersédé par" __tests__/*.js | grep -v ":0"
```

→ quatre fichiers, cinq détecteurs (`mature-skill-coherence.test.js` en porte
**deux**, `MAT43` et `MAT48`) :

| # | Site | Ticket | Forme exigée | Position exigée |
|---|---|---|---|---|
| 1 | `commands-shape-coherence.test.js:1356` (M3) | SKILL-57 | `/Supersédé par SKILL-\d+/` — **ni `>` ni `⚠️`**, id **générique** | premier **paragraphe** de la section |
| 2 | `decoupe-fichier-coherence.test.js:257` | SKILL-127 | `/^>\s*⚠️\s*\*\*Supersédé par SKILL-127\*\*/` | **première ligne non vide** de la section |
| 3 | `telemetry-autostart-coherence.test.js:1422` | SKILL-121 | `/Supersédé par SKILL-121/` sur texte aplati — **ni `>` ni `⚠️`** | dans les **6 premières lignes** |
| 4 | `mature-skill-coherence.test.js:1880` (MAT43) | SKILL-101 | `/^>\s*⚠️\s*\*\*Supersédé par SKILL-101\*\*/` sur `ligne.trim()` | la **ligne précédente** est la puce `- **Le spawn**` |
| 5 | `mature-skill-coherence.test.js:2256` (MAT48) | SKILL-130 | idem | la **ligne précédente** est le titre `### Le critère lui-même …` |

Ils ont **déjà divergé**, sur les deux axes : trois niveaux d'exigence de forme (deux
sites n'exigent ni le `>` ni le `⚠️`) et trois sémantiques de position. Le jour où la
convention évolue, le correcteur met à jour la copie qu'il a sous les yeux ; les
quatre autres restent vertes sur l'ancienne forme et cessent de garder quoi que ce
soit, **sans un seul rouge**.

Ce dépôt a pourtant un seuil écrit, et il est franchi depuis longtemps —
`__tests__/helpers/bandeau-amendement.js`, en-tête :

> « Promu au **DEUXIÈME appelant réel** — seuil en vigueur dans ce dépôt
> (`prompt-blocks.js`, en-tête D3) »

Escaladé en **E1** à la gate de [SKILL-130](skill-130.md) (finding 2), arbitré le
2026-09-13 : issue 1, un ticket dédié. Diagnostic de méthode posé à la fermeture :
**contrôle 1** — le § Tests de SKILL-130 prescrivait « sur le modèle exact de
`MAT43` » sans greper le motif.

## Décision

### Le helper porte la FORME, jamais la POSITION

C'est le partage que `bandeau-amendement.js` a déjà tranché pour la famille voisine,
et son en-tête en donne le motif :

> « Ce module exporte le STRICT nécessaire … et **RIEN de la découpe en sections** :
> celle-ci reste locale à chaque fichier consommateur, qui a ses propres raisons de
> découper autrement »

Ici le motif est **vérifié**, pas emprunté : les cinq positions ne sont pas
réductibles à une seule. Le bandeau de `specs/skill-99.md:100` est attaché à une
**puce** (`- **Le spawn**`) et **indenté** (`  > ⚠️ …`), pas à un titre de section —
un prédicat « première ligne non vide de la section » y serait faux. Constat :

```bash
cd "$HOME/.claude" && grep -rn "Supersédé par" specs/*.md
```

⛔ Ce ticket **n'unifie donc pas** la sémantique de position. Il unifie la **forme**,
et c'est là que la divergence est réelle et dangereuse : deux détecteurs sur cinq
accepteraient aujourd'hui un `Supersédé par SKILL-NN` écrit en texte courant, sans
blockquote ni `⚠️`, c'est-à-dire un bandeau que personne ne verrait comme tel.

### La forme unifiée, constatée sur les bandeaux réels

Les cinq bandeaux réellement posés (grep ci-dessus) sont tous de la forme
`> ⚠️ **Supersédé par SKILL-NN**`, avec **deux variations à absorber** :

- **indentation possible** en tête de ligne — `specs/skill-99.md:100` porte
  `  > ⚠️ …` (bandeau attaché à une puce) ;
- **séparateur libre** après les `**` — `:` pour quatre d'entre eux, `—` pour
  `specs/skill-124.md:97`. Le motif ne le fige pas.

### Migrer les deux détecteurs laxistes est un RENFORCEMENT, et il passe

Les sites 1 et 3 n'exigent ni `>` ni `⚠️`. Les faire consommer le helper rend leur
assertion **plus stricte**. Ce n'est sans risque que parce que les bandeaux qu'ils
visent sont déjà à la forme stricte — constaté, pas supposé :

```bash
cd "$HOME/.claude" && sed -n '125,131p' specs/skill-28.md ; sed -n '58,63p' specs/skill-78.md ; sed -n '198,203p' specs/skill-78.md
```

→ `specs/skill-28.md:129`, `specs/skill-78.md:62` et `specs/skill-78.md:202` sont
tous trois `> ⚠️ **Supersédé par SKILL-NN** : …`, en première ligne non vide de leur
section. Aucun des deux sites ne rougira du fait de la migration.

### L'id reste générique là où il l'était

Le site 1 exige `SKILL-\d+`, **pas** un id figé, et son commentaire en donne la
raison (« leçon des findings 3/4 de la gate de SKILL-28, re-prise en défaut par le
finding 3 de celle de SKILL-53 »). Le helper doit donc exporter **les deux** : une
amorce générique (id non figé) **et** un prédicat nommant un id précis — même
découpage que `bandeau-amendement.js` (`AMORCE_BANDEAU` + `texteBandeau(id)`).
⛔ Ne pas forcer le site 1 à nommer un id : ce serait défaire un arbitrage écrit.

## Portée

⚠️ **Amendée par l'escalade `E1 (constat d'Étape 6.6)` de ce ticket** (2026-09-13) —
le compte ci-dessous est faux : le § Tests prescrit un **sixième** fichier
(`__tests__/bandeau-supersession-coherence.test.js`), et la gate en a produit un
**septième**, `__tests__/helpers/prompt-blocks.js`, que ce § Portée aurait dû nommer.
Lire « **sept** fichiers, dont deux neufs ». ⚠️ Variation de forme assumée : la
convention d'amendement (`specs/skill-105.md:302`) est un paragraphe
`⚠️ **Amendée par [[SKILL-NN]]**` adjacent au point amendé — ici l'amendeur n'est
**pas un autre ticket** mais l'escalade de celui-ci, donc pas de wiki-link. Aucun
précédent d'auto-amendement dans le dépôt (`grep -rn "Amendée par" specs/*.md`).

**Cinq fichiers, dont un neuf.**

| Fichier | Ce qui change |
|---|---|
| `__tests__/helpers/bandeau-supersession.js` | **neuf** — la forme du bandeau, et elle seule |
| `__tests__/commands-shape-coherence.test.js` | M3 (SKILL-57) consomme le helper, en mode **id générique** |
| `__tests__/decoupe-fichier-coherence.test.js` | le détecteur de SKILL-127 consomme le helper |
| `__tests__/telemetry-autostart-coherence.test.js` | le détecteur de SKILL-121 consomme le helper |
| `__tests__/mature-skill-coherence.test.js` | `MAT43` **et** `MAT48` consomment le helper — deux familles, pas une |

⚠️ **Aucun plafond de taille ne mesure `__tests__/`** — re-constaté :

```bash
cd "$HOME/.claude" && grep -n "PLAFOND_[A-Z_]* =" __tests__/skill-size-ceiling-coherence.test.js
```

→ cinq plafonds, sur `commands/sdd-run-ticket.md`, `prompts/`, `steps/`, `CLAUDE.md`
et `rules/`. Aucun ne couvre les tests ni les helpers.

### D1 — Le fichier neuf, et ce qu'il exporte

`__tests__/helpers/bandeau-supersession.js`, nommé d'après son **sujet** (la famille
de bandeau), jamais d'après ce ticket. Son en-tête dit, sur le modèle de
`bandeau-amendement.js` : la convention qu'il porte, le seuil de promotion qui le
justifie, et — explicitement — qu'il **ne porte pas la position**, avec le cas
`specs/skill-99.md:100` (bandeau sur une puce, indenté) comme raison nommée.

Trois exports, et pas davantage :

1. `AMORCE_BANDEAU_SUPERSESSION` — motif d'une ligne de bandeau, **id générique**
   (`SKILL-\d+`), tolérant l'indentation de tête et n'imposant aucun séparateur
   après les `**`. C'est ce qu'exige le site 1.
2. `texteBandeau(id)` — le texte littéral `Supersédé par <id>`.
3. `estBandeauDe(ligne, id)` — la ligne est-elle un bandeau de forme stricte nommant
   `id` ? C'est ce qu'exigent les sites 2, 4 et 5.

⛔ **Rien de la découpe en sections**, rien de la position : voir § Décision.

### D2 — Les cinq migrations, une par une

Chaque site **remplace son motif local** par un appel au helper, et **conserve sa
propre logique de position**, inchangée :

| Site | Remplace | Conserve |
|---|---|---|
| 1 — M3 | `/Supersédé par SKILL-\d+/` → `AMORCE_BANDEAU_SUPERSESSION` | « premier paragraphe de la section » |
| 2 — SKILL-127 | son motif littéral → `estBandeauDe(ligne, 'SKILL-127')` | « première ligne non vide » |
| 3 — SKILL-121 | `/Supersédé par SKILL-121/` → `estBandeauDe(...)` sur les lignes de la section | « dans les 6 premières lignes » |
| 4 — MAT43 | son motif littéral → `estBandeauDe(ligne, 'SKILL-101')` | « la ligne précédente est `- **Le spawn**` », et le **compte de deux** bandeaux |
| 5 — MAT48 | son motif littéral → `estBandeauDe(ligne, 'SKILL-130')` | « la ligne précédente est le titre » |

⚠️ **Le site 3 change d'unité de lecture** : il applique aujourd'hui son motif à un
texte **aplati** (`platir(section…)`), où le `>` de début de ligne a disparu. Un
prédicat de forme stricte ne peut pas s'y appliquer — il faut le faire porter sur les
**lignes** de la section, pas sur leur concaténation. C'est la seule migration qui
touche autre chose que le motif lui-même, et c'est pour ça qu'elle est nommée ici.

### D3 — Ce que ce ticket ne change pas

- **Aucun bandeau de `specs/**` n'est édité.** Ce ticket ne touche que des tests et
  un helper ; les bandeaux réels sont déjà à la forme stricte (§ Décision, constat).
- **La sémantique de position de chaque site est inchangée** — y compris celle,
  laxiste, du site 3 (« 6 premières lignes »). La resserrer serait un autre ticket,
  et il devrait d'abord dire pourquoi 6.
- **`__tests__/helpers/bandeau-amendement.js` n'est pas touché.** Famille
  **distincte** : son motif est un **paragraphe** `⚠️ **Amendée par [[SKILL-NN]]**`,
  jamais un blockquote — son propre en-tête sépare explicitement les deux
  conventions, et cite `legacy-path-policy.js` comme troisième famille encore
  distincte. ⛔ Ne pas les fusionner : l'unification éventuelle est le sujet déclaré
  de SKILL-88, pas de celui-ci.
- **`commands/mature.md` § Étape 5 n'est pas touché** : la convention du bandeau y
  est écrite et ne change pas. Ce ticket ne fait que la détecter d'une seule manière.

## Hors-scope

- **Unifier la position.** Motivé et constaté au § Décision (`specs/skill-99.md:100`
  est attaché à une puce). Les trois sémantiques restent locales.
- **Resserrer le site 3.** Sa fenêtre de 6 lignes est plus laxiste que « première
  ligne non vide » ; la migration ne la touche pas.
- **La famille `Amendée par [[…]]` et la famille des chemins renommés**
  (`legacy-path-policy.js`). Trois familles, trois modules — SKILL-88 porte la
  question de leur unification.
- **Aucun plafond de taille créé** pour `__tests__/` ni pour `__tests__/helpers/`.
- **Aucune nouvelle règle de convention.** Ce ticket ne décide pas ce qu'est un
  bandeau — `commands/mature.md` § Étape 5 le dit déjà — il fait en sorte qu'un seul
  motif le reconnaisse.

## Tests

Deux volets, dans des fichiers distincts et pour des raisons distinctes.

### Volet A — un test dédié du helper : `__tests__/bandeau-supersession-coherence.test.js`

Fichier **neuf**, nommé d'après son **sujet**. ⚠️ Ce dépôt n'a **pas** de test dédié
pour `bandeau-amendement.js` — constat :

```bash
cd "$HOME/.claude" && grep -rln "AMORCE_BANDEAU\|portesLeBandeauDe" __tests__/
```

→ le helper et ses trois consommateurs, aucun fichier de test propre. Ce ticket-ci
en écrit un quand même, et le motif est **spécifique** : le défaut qu'on redoute est
un helper **trop laxiste**, qui rendrait les cinq sites verts à tort. Un helper
laxiste exercé seulement par ses consommateurs ne rougit nulle part — c'est le mode
d'échec exact que la promotion doit fermer, pas en ouvrir un nouveau.

Cas, chacun avec sa mutation-témoin :

1. **Les cinq formes réelles sont acceptées.** Table de cas construite sur les lignes
   réellement présentes dans `specs/` (séparateur `:` et `—`, indentation de
   `skill-99.md:100`), passées à `estBandeauDe` avec leur id. ⚠️ Mutation-témoin :
   ancrer le motif sur `^>` sans tolérer l'espace de tête → rouge sur le cas indenté.
2. **Les formes dégradées sont refusées.** `estBandeauDe` rend `false` sur : la même
   phrase **sans** `>` ; sans `⚠️` ; sans les `**` ; avec un **autre** id. Quatre
   assertions, quatre `it()` — une assertion unique en laisserait disparaître trois
   sans rougir. ⚠️ Mutation-témoin : rendre le `>` optionnel dans le motif → rouge
   sur le premier cas seulement. **C'est le cas le plus important du volet** : sans
   lui, rien n'empêche la promotion d'assouplir ce qu'elle unifie.
3. **`AMORCE_BANDEAU_SUPERSESSION` accepte un id quelconque** (`SKILL-1`,
   `SKILL-999`) et **refuse** une ligne sans id (`Supersédé par` nu). ⚠️
   Mutation-témoin : figer un id dans l'amorce → rouge.

### Volet B — la migration est réelle, pas annoncée

Dans `__tests__/commands-shape-coherence.test.js`, famille neuve à la suite des
existantes. Le contrôle est **mécanique et porte sur les fichiers de test
eux-mêmes** : aucun des cinq sites ne doit garder un motif local.

4. **Zéro motif local survivant.** Pour chacun des quatre fichiers de test migrés :
   il **importe** `./helpers/bandeau-supersession.js`, et il ne contient **aucune**
   occurrence du littéral `Supersédé par` **dans une expression régulière** — le
   texte en commentaire et en message d'erreur reste permis, c'est le motif qui est
   proscrit. Ancre : une regex qui cherche `/…Supersédé par…/` (délimiteurs de
   regex), pas la chaîne nue. ⚠️ Mutation-témoin : rétablir le motif local d'**un
   seul** des cinq sites → rouge, en nommant ce fichier.
   ⛔ Ce contrôle est la seule chose qui rend la promotion **complète** : sans lui,
   migrer quatre sites sur cinq laisse la suite verte, et le cinquième redevient le
   porteur divergent de demain.

**Non-régression**, nommément :

- `M3` (SKILL-57), le détecteur de SKILL-127, celui de SKILL-121, `MAT43` et `MAT48`
  restent **verts** : la migration est un renforcement, et le § Décision constate que
  les trois bandeaux visés par les sites laxistes sont déjà à la forme stricte.
- `MAT1`…`MAT47` restent verts : `mature-skill-coherence.test.js` ne change que sur
  les deux familles nommées.
- Les trois consommateurs de `bandeau-amendement.js`
  (`amended-phrase-…`, `escalade-arbitrage-…`, `preflight-contract-…`) restent verts :
  ce helper-là n'est pas touché (D3).
- La suite complète du dépôt reste verte.

## Vérification

1. **Environnement.** Un worktree de `claude-config` vit en
   `<home>/claude-config-wt/<nom>`, **hors** de l'arborescence du dépôt, et
   `node_modules/` y est gitignoré : `npm install` y est un préalable explicite à
   `npm test`. Constater plutôt que présumer :

   ```bash
   node -e "console.log(require.resolve('vitest/package.json'))"
   ```

2. **Suite complète verte**, depuis la racine du worktree :

   ```bash
   npm install && npm test
   ```

3. **Le helper est le seul porteur du motif** — aucune regex locale survivante :

   ```bash
   cd "$HOME/.claude" && grep -rn "/\[^/\]*Supersédé par" __tests__/*.js
   ```

   Attendu : aucune ligne. (Le littéral en commentaire ou en message d'erreur reste
   présent et légitime — ce grep vise les délimiteurs de regex.)

4. **Les cinq sites importent le helper** :

   ```bash
   cd "$HOME/.claude" && grep -rln "bandeau-supersession" __tests__/*.js
   ```

   Attendu : les quatre fichiers de test migrés, plus le fichier de test du helper.

5. **Les bandeaux réels n'ont pas bougé** — ce ticket ne touche aucune spec :

   ```bash
   cd "$HOME/.claude" && git diff --name-only main -- specs/
   ```

   Attendu : aucune ligne.

6. **Les mutations-témoins des 4 cas** sont appliquées une à une, chacune constatée
   **rouge**, puis annulée — retour au vert vérifié. Le rapport final les liste avec
   leur résultat réel, jamais annoncé sans avoir été observé.

## Escalades (D10)

### E1 (constat d'Étape 6.6) — le § Portée annonce cinq fichiers, le diff en touche sept
→ Traitée sur place (2026-09-13).

**Ancrage.** Ce constat ne vient d'**aucune disposition `escaladé`** : les treize
findings de la gate sont tous disposés `corrigé (3611fd1)`. Il naît de la
vérification du `corrigé (<sha>)` prescrite à l'Étape 6.6 — en jouant
`git show --stat 3611fd1` puis `git diff --name-only main..HEAD` pour contrôler que
le commit annoncé porte bien des corrections, j'ai constaté le **périmètre** du
diff, qui n'est pas celui que la spec annonce.

**Ce que le constat a trouvé.** Le § Portée de cette spec titre « **Cinq fichiers,
dont un neuf** » et en liste exactement cinq dans sa table. Le diff de la branche en
touche **sept** :

```bash
cd "$HOME/claude-config-wt/skill-131" && git diff --name-only main..HEAD
```

→ les cinq annoncés, plus deux :

1. **`__tests__/bandeau-supersession-coherence.test.js`** — le fichier de test neuf
   du **Volet A**. Il n'est pas un dépassement : mon propre § Tests le prescrit
   explicitement (« Fichier **neuf**, nommé d'après son **sujet** »). C'est le
   **compte du § Portée qui est faux** : il annonce cinq fichiers alors que la spec,
   deux sections plus bas, en prescrit un sixième. Les deux clauses ne s'accordent
   pas.
2. **`__tests__/helpers/prompt-blocks.js`** — celui-ci n'est nommé **nulle part** :
   ni dans le § Portée, ni dans le § Tests, ni dans le § Hors-scope. Il entre par la
   disposition du finding 11 (`echapperPourRegExp`, troisième copie locale), que le
   correcteur a traité en **promouvant** la fonction dans ce module partagé
   (`prompt-blocks.js:280-288`, en-tête « PROMU au troisième appelant réel ») plutôt
   qu'en supprimant la copie.

**Pourquoi ni l'implémenteur ni moi n'avions autorité pour le corriger.** Le geste
du finding 11 avait **deux issues défendables** — promouvoir (et toucher un fichier
hors portée) ou renoncer à la copie locale en consommant l'`echapper` existant de
`decoupe-fichier-coherence.test.js`. Choisir entre elles, c'est arbitrer le
périmètre du ticket, donc une décision de *quoi*. Et corriger le compte du § Portée
reviendrait à réécrire le contrat au moment de le livrer. Je ne suis d'ailleurs pas
en position de juger le fond : je n'ai pas lu le diff.

⚠️ Ce geste n'est **pas** de portée conventionnelle. Le seuil « deuxième appelant
réel » est bien une convention nommée et citable du dépôt (en-tête de
`helpers/bandeau-amendement.js`, repris par `prompt-blocks.js`), et son déclencheur
est déterminé — mais la **troisième** condition n'est pas remplie : une alternative
légitime subsistait (ne pas créer la copie du tout). Elle reste donc dans le
§ Portée, et son absence y est un dépassement.

**Issues possibles, non tranchées.**

1. **Amender le § Portée de ce ticket** — corriger le compte en « sept fichiers,
   dont deux neufs » et y nommer `prompt-blocks.js`. Coût : la spec est livrée à la
   fermeture de cette escalade, donc l'amendement se fait par bandeau, pas par
   réécriture.
2. **Garder la promotion, et ne corriger que le compte** — le sixième fichier
   (Volet A) est prescrit par la spec, seul le septième déborde. Coût : le
   dépassement reste non arbitré, et le précédent « une correction de gate peut
   toucher un fichier hors portée » s'installe sans être nommé.
3. **Défaire la promotion** dans un ticket suivant, et traiter le finding 11
   autrement. Coût : un cycle pour revenir sur un geste que la convention du dépôt
   approuve par ailleurs.
4. **Amender la méthode plutôt que le ticket** — écrire qu'un § Portée fermé doit
   compter les fichiers que le § Tests prescrit. Coût : c'est une règle de plus,
   là où le contrôle 4 la couvre déjà.

**Diagnostic de méthode** (`rules/maturation.md`, rituel de fermeture d'une E1) :
**contrôle 4** — « Relire ses propres clauses les unes contre les autres. » Le
§ Portée et le § Tests de cette spec ont été écrits dans la même passe ; le premier
énonce un **compte**, le second crée un fichier qui n'y entre pas. Aucune des deux
clauses n'est fausse isolément — c'est leur mise en regard qui ne tient pas, et
c'est exactement ce que le contrôle 4 nomme. ⚠️ Troisième occurrence de ce même
contrôle dans la chaîne SKILL-124 → 130 → 131.

**Arbitrage (2026-09-13) — l'issue 1 est retenue.** Le § Portée est amendé **par
bandeau**, sans réécriture : la spec est livrée, c'est un compte rendu daté. Le
bandeau est posé adjacent au point amendé (le titre « Cinq fichiers, dont un
neuf. »), il corrige le compte à **sept** et nomme explicitement
`__tests__/helpers/prompt-blocks.js`, le fichier qu'aucune section ne nommait.

Motif du choix : c'est la seule issue qui **nomme** le septième fichier sans coûter
un cycle. L'issue 2 refermait sur un dépassement non arbitré ; l'issue 3 reviendrait
sur un geste que la convention du dépôt approuve par ailleurs (seuil du deuxième
appelant réel) ; l'issue 4 est écartée **pour ce ticket-ci**, pas sur le fond —
voir la réserve ci-dessous.

**Variation de forme, assumée et constatée.** La convention d'amendement
(`specs/skill-105.md:302`) veut `⚠️ **Amendée par [[SKILL-NN]]**` : un wiki-link
vers le ticket **amendeur**. Ici il n'y a pas de ticket amendeur — c'est l'escalade
de ce ticket-ci qui amende son propre § Portée. Le bandeau nomme donc l'escalade au
lieu d'un id, et le dit. Constat : aucun précédent d'auto-amendement dans le dépôt
(`grep -rn "Amendée par" specs/*.md` — les cinq occurrences nomment toutes un autre
ticket).

⛔ **Cette escalade N'EST PAS refermée, et le blocage est dans l'outil.** L'arbitrage
ne produit **aucun ticket traitant** : le travail — le bandeau ci-dessus — est fait
sur place. Or `escalations close` exige `--by <TICKET-ID>` :

```bash
cd "$HOME/.claude" && grep -n '\-\-by' tools/backlog/backlog.mjs
```

→ `tools/backlog/backlog.mjs:16296`, `if (!flags.by) return err("--by <TICKET-ID> requis")`.
Et `commands/mature.md` § Étape 4 interdit d'y passer le porteur (« lui passer le
porteur par réflexe rend un ticket "traité par lui-même", en exit 0, et perd la
seule traçabilité que ce marqueur existe pour porter »). Les deux clauses ensemble
rendent **injoignable** la fermeture d'une escalade traitée sur place. L'escalade
reste donc **ouverte**, visible dans `backlog escalations`, et c'est le moindre mal :
un `--by` fabriqué serait un mensonge gravé.

⚠️ **Amendée par [[BLG-13]]** (2026-09-13) — le blocage décrit ci-dessus est levé,
et le paragraphe qui précède vaut désormais comme **compte rendu daté**, pas comme
état courant. `escalations close` accepte un régime `--on-site`, exclusif de `--by`,
qui grave `→ Traitée sur place (<date>).` : c'est précisément le trou que ce
paragraphe nomme, ouvert comme ticket dans `backlog-cli` puis livré. Cette escalade
a été refermée par ce verbe le 2026-09-13 — son marqueur est en tête de l'entrée.
Le pendant côté skill (`commands/mature.md` § Étape 4, qui ne documente pas encore
ce régime) est [[SKILL-133]].

**Réserve sur le fond, à instruire à froid.** Trois diagnostics « contrôle 4 »
consécutifs dans la chaîne SKILL-124 → 130 → 131. Trois fois le même contrôle
manquant n'est plus un accident de ticket. L'issue 4 (amender la méthode) est
écartée **ici** parce qu'elle demande d'arbitrer la méthode, pas ce ticket — mais
elle reste la seule des quatre qui adresse la récurrence.
