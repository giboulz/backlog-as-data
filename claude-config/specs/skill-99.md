---
id: SKILL-99
title: Mise en caduc de mature-epic
type: ticket
status: shipped
priority: could
kind: feature
blockedBy: SKILL-98
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-02
---

# SKILL-99 — `/mature-epic` est caduc

## Problème

`/mature-epic` a été invoqué dans **5 sessions sur 1 249** (constat et commande dans
[SKILL-98](skill-98.md) § Problème). Ce n'est pas un problème de taille du skill mais
de **forme du geste** : il demande de déclarer « je vais maturer un épic » en
ouverture de session, alors que l'utilisateur part d'une conversation sur un besoin
et que le découpage émerge en cours de route — après quoi la maturation se fait par
lots, en milieu de conversation.

Son étape 5 (découpage → tickets) décrit ce qui se produit spontanément dans les
conversations-pilotes, sans qu'il soit invoqué.

## Décision

Le déclarer **caduc** une fois [SKILL-98](skill-98.md) livré, et récupérer dans
`/mature` ce qui vaut d'être gardé : la **barrière** (étape 2) et le **challenger
vierge** (étape 3), en dosage — c'est-à-dire déclenchés selon la taille du lot, pas
systématiquement.

Un skill retiré a des porteurs : la liste des skills, les tests de forme
(`__tests__/commands-shape-coherence.test.js`), et les citations dans les autres
skills et specs — dont le `CLAUDE.md` global, qui renvoie au « dosage à 3 cas dans
`/mature-epic` » pour l'échelle `review`. Ce renvoi devra désigner son nouveau
domicile. Commande de constat, à rejouer au moment d'implémenter :

```bash
grep -rn "mature-epic" ~/.claude --include=*.md --include=*.js --include=*.json
```

> **Amendement (SKILL-99, maturation).** Le renvoi « dosage à 3 cas dans
> `/mature-epic` » n'est **plus** dans `CLAUDE.md` : [SKILL-97](skill-97.md) l'a
> déplacé avec le reste de la méthode. Son porteur réel est
> `rules/maturation.md`, § « Choix du modèle à la maturation ». Le § Portée
> ci-dessous vise ce fichier-là. La commande de constat ci-dessus balaie aussi
> `projects/`, `plugins/` et `node_modules/` (non suivis) — préférer la forme
> git du § Portée.

## Portée

### D1 — Inventaire des porteurs, constaté et borné au suivi

Le nom `mature-epic` ne se cherche pas sur le disque (363 `.md` non suivis dans le
checkout live : `projects/*/memory/`, `memory/candidates/`, `plugins/marketplaces/`,
`cache/`, `backups/`) mais sur ce que le dépôt **versionne** :

```bash
cd "$HOME/.claude" && git grep -n "mature-epic" -- '*.md' '*.js' '*.json'
```

Les porteurs, par régime — la liste est à **rejouer** au moment d'implémenter, le
dépôt ayant pu bouger :

| Porteur | Régime |
|---|---|
| `commands/mature-epic.md` | **supprimé** (`git rm`) |
| `commands/mature.md` | **reçoit** ce qui est récupéré (D2, D3) |
| `rules/maturation.md` | le renvoi de l'échelle `review` désigne `/mature` (D4) |
| `commands/reflect.md` (2 sites) · `commands/improve-skill.md` (3 sites) | citations re-pointées (D5) |
| `__tests__/commands-shape-coherence.test.js` (describes H1 et M1, + 2 commentaires) | describes **déplacés**, commentaires re-pointés (D6) |
| `__tests__/mature-skill-coherence.test.js` | **reçoit** les describes déplacés + les cas neufs (§ Tests) |
| `__tests__/skill-size-ceiling-coherence.test.js` (2 lignes de commentaire) | **exempté** (D7) |
| `backlog.json` · `specs/backlog.md` | **artefacts générés**, jamais édités (D7) |
| `specs/**/*.md` (13 fichiers) | specs livrées = comptes rendus datés, **non réécrites** (D7) |

### D2 — Ce qui est récupéré dans `/mature` : barrière + challenger, en dosage

Une section neuve **`## Étape 5.5 — Challenge (dosage puis spawn)`** dans
`commands/mature.md`, entre l'écriture des sections de spec (Étape 5) et la pose du
triplet (Étape 6). Elle porte, repris de `/mature-epic` :

- **La barrière**, telle quelle et pour la même raison : le challenger arrive
  **vierge**, il lit les **fichiers de spec du lot** et **jamais** le transcript de
  la conversation de maturation. ⛔ Rien de la conversation ne franchit la barrière :
  le prompt du challenger ne contient ni résumé, ni justification, ni « où
  regarder ».
- **Le template figé du prompt challenger**, adapté sur un seul point : son objet
  n'est plus les 7 sections d'un brief d'épic mais les sections que la maturation
  vient d'écrire — § Portée, § Hors-scope, § Tests, § Vérification — de **chaque**
  ticket du lot, plus la cohérence du lot entre ses tickets. Il rend des objections
  **structurées** (une ligne : section visée · objection · scénario), jamais une
  réécriture.
- **Le spawn** :
  > ⚠️ **Supersédé par SKILL-101** : le régime de spawn ci-dessous
  > (`run_in_background: true` puis attente des N notifications) contredisait le
  > précédent qu'il citait ; SKILL-101 l'inverse (`run_in_background: false`,
  > aucune attente) et aligne `/mature` sur la forme réellement éprouvée.

  `Agent`, `subagent_type: "general-purpose"`, **sans `isolation`**
  (lecture seule), et — correction du précédent — les N challengers spawnés **dans
  un seul message**, jamais un par un (`run_in_background: true` puis attente des N
  notifications, comme la gate de `/sdd-run-ticket` Étape 6.3).

> ⚠️ **Supersédé par SKILL-101** : la table de dosage ci-dessous laissait un lot
> de 5 tickets ou plus sans signal du cas 2 hors de tout cas ; SKILL-101 referme
> le domaine (cas 1 = 3 à 5, cas 3 = ≥ 6 sans exiger le cas 2 ni de qualificatif
> de dépendance).

**Dosage à 4 cas, indexé sur la taille du lot** — c'est le changement de fond : le
challenge n'est plus systématique. Tu lis les signaux, tu **proposes** le cas dans
le récap ; l'utilisateur override.

| Cas | Nb | Lentilles | Déclencheurs |
|---|---|---|---|
| **0** | 0 | — | lot de **1 ou 2** tickets, **aucun** signal du cas 2 |
| **1** | 1 | archi + sceptique **combinées** | lot de **3 ou 4** tickets, aucun signal du cas 2 |
| **2** | 2 | archi séparée · sceptique séparée | **au moins un** : multi-sous-systèmes · changement de schéma / modèle de données · gate ou dépendance externe · code déjà retiré ressuscité |
| **3** | 3 | archi · sceptique · **découpage/séquencement** | cas 2 **ET** lot de **≥ 6** tickets à dépendances inter-tickets |

Le **nombre de tickets du lot** est déterministe (c'est l'argument de `/mature`) ;
les signaux sémantiques restent **ton** read. La 3ᵉ lentille attrape le mode d'échec
distinct : cadrage juste, **ordre** faux.

**L'arbitrage est gardé, pas perdu avec la conversation.** Chaque objection a une
issue écrite — révision de la section visée, ou **défense** écrite si l'objection
est à côté — dans une section **`## Challenge`** appendée au corps de la spec du
ticket visé, sur le modèle de `## Escalades (D10)` : le frontmatter reste muté
exclusivement par l'outil. Ne clore l'étape que lorsque **chaque** objection a une
issue écrite. En cas 0, aucune section `## Challenge` n'est créée — une section vide
dirait qu'un challenge a eu lieu (même défaut que la section d'escalade fabriquée à
vide, `/sdd-run-ticket` Étape 6.6.5).

### D3 — Ce qui est récupéré dans `/mature` : les deux conventions de découpage

L'Étape 5 de `/mature-epic` porte deux conventions livrées par SKILL-57. Aucun
**autre** texte prescriptif du dépôt ne les porte — `specs/skill-57.md` en est le
compte rendu daté, pas une prescription vivante. Constat (les motifs sont pris **en
tête de paragraphe** : le fichier est dur-wrappé, une phrase y porte un saut de ligne
en son milieu — c'est la raison pour laquelle M1 aplatit les blancs avant de
chercher) :

```bash
cd "$HOME/.claude" && git grep -n "compte rendu daté, pas contrat vivant" -- '*.md' && git grep -n "nommé d'après son sujet" -- '*.md'
```

Elles sont **déplacées telles quelles** dans `## Étape 5 — Maturer` de
`commands/mature.md` :

1. **Spec livrée = compte rendu daté, pas contrat vivant** — et le geste mécanique
   qui va avec : un ticket qui supersède une décision d'une spec livrée **pose un
   bandeau d'une ligne en tête de la section supersédée**, nommant le ticket qui la
   remplace ; il ne réécrit pas la section.
2. **Fichier de test neuf = nommé d'après son sujet, jamais d'après un ticket** —
   avec sa réserve : un fichier réservé aux plafonds de taille le reste.

Ce déplacement **renforce** les deux conventions au lieu de les diluer : elles
passent d'un skill invoqué 5 fois sur 1 249 sessions à celui que le § Problème de
[SKILL-98](skill-98.md) mesure à 65 exécutions — c'est exactement l'arbitrage déjà
pris par SKILL-72 pour la politique « chemin cité par une spec livrée », sortie de
`/mature-epic` vers `prompts/impl-*.md` pour ce motif.

### D4 — `rules/maturation.md` : le renvoi désigne son nouveau domicile

Une phrase, § « Choix du modèle à la maturation » : « `review` a une échelle écrite
(dosage à 3 cas dans `/mature-epic`) » devient un renvoi au dosage de `/mature`.

⚠️ **Le référent de cette phrase est ambigu, et il faut trancher les deux
lectures.** Constat :

```bash
cd "$HOME/.claude" && grep -n "3 cas" rules/maturation.md commands/mature-epic.md specs/skill-24.md && grep -rn "Quand choisir" commands/backlog.md
```

La **seule** table à 3 cas de `/mature-epic` (Étape 3) dose le **nombre de
challengers**, pas `review` ; le seul texte qui traite réellement de
`none|light|deep` est `commands/backlog.md` § Étape 1 (« Quand choisir `deep` »), et
`sdd-run-ticket.md` § Étape 6.2 ne fait que **lire** le champ. `specs/skill-24.md`
§ Problème, qui a produit la phrase, désigne pourtant bien la table de
`/mature-epic` comme « l'échelle de `review` » — conflation faite là-bas, qu'on ne
rejuge pas ici. La réécriture **ferme les deux lectures d'un coup**, et ne laisse
rien pendre :

- le **format** (« je lis les signaux → je propose → l'utilisateur override ») renvoie
  au dosage de challenge de `/mature`, § Étape 5.5 — successeur direct de la table
  citée — et le nombre passe de **« 3 cas » à « 4 cas »** (D2) ;
- le **contenu** de `review` renvoie à `commands/backlog.md` § Étape 1.

⛔ Ne pas garder « 3 cas » en pointant `/mature` : le nombre serait faux le jour même.

⚠️ **`rules/` est à marge nulle sous `PLAFOND_RULES`.** Constat à rejouer :

```bash
cd "$HOME/.claude" && node -e "const fs=require('fs');let s=0;for(const f of fs.readdirSync('rules'))if(f.endsWith('.md'))s+=Buffer.byteLength(fs.readFileSync('rules/'+f,'utf8').replace(/\r\n/g,'\n'),'utf8');console.log(s)" && grep -n 'const PLAFOND_RULES' __tests__/skill-size-ceiling-coherence.test.js
```

À l'écriture : `6925` octets pour un plafond de `6925` — **zéro octet de marge**. La
réécriture ci-dessus porte deux renvois là où il y en avait un : elle **rallonge**.
`PLAFOND_RULES` est donc re-mesuré et rehaussé **dans le même commit**, en une
ligne — après avoir constaté S7 rouge (§ Vérification 7).

### D5 — Citations dans les deux autres skills

- `commands/reflect.md` — « générique (comme `/mature-epic` et `/sdd-run-ticket`) »
  et « créer un ticket … (comme `/mature-epic`) » : les deux désignent `/mature`.
- `commands/improve-skill.md` — même tournure « générique », **et** les deux
  exemples d'argument (`ex. mature-epic, reflect` ; `✗ Usage : /improve-skill <name>
  (ex. /improve-skill mature-epic)`) : un exemple d'usage qui nomme un skill
  inexistant est une prescription impossible.

Ces deux fichiers n'ont **aucun plafond de taille** (seul `sdd-run-ticket.md` en a
un parmi les `commands/`) — vérifié par la liste `PLAFOND_*` de
`skill-size-ceiling-coherence.test.js`.

### D6 — Les deux describes de `commands-shape-coherence.test.js`

- **H1 (SKILL-16)** — son test 1 (« appelle le verbe déterministe `epic brief` »)
  **disparaît avec le skill** : `/mature` ne scaffolde pas d'épic. Ses autres cas
  (barrière ; échelle de dosage ; sortie en `maturing` sans triplet) sont
  **déplacés** dans `mature-skill-coherence.test.js`, re-pointés sur
  `commands/mature.md` et sur la section `## Étape 5.5`. La sortie « en `maturing`
  sans triplet » n'a plus d'objet non plus (`/mature` **pose** le triplet, c'est son
  Étape 6) : elle disparaît, et le cas 12 du § Tests de [SKILL-98](skill-98.md) tient
  déjà l'invariant inverse.
- **M1 (SKILL-57)** — déplacé intégralement, ancré sur `## Étape 5` de
  `commands/mature.md`. ⚠️ La borne de **fin** de `extractSection` devient
  `## Étape 5.5` (D2) au lieu de `## Récap avant effets de bord` : la zone scannée
  change de taille, ce qui est sans effet sur les assertions (elles cherchent des
  phrases, pas une longueur) mais doit être écrit — le finding 9 de la gate SKILL-57
  avait déjà noté que cette borne n'est contrôlée par aucune assertion.
- **Deux commentaires** citent `commands/mature-epic.md` comme exemple de fichier du
  dépôt (l. ~2399 : le domicile de la convention « un fichier de plafonds le
  reste » ; l. ~3090 : la mutation-témoin qui écrit l'**ancien nombre** de contrôles
  de la méthode dans n'importe quel autre `.md` du dépôt). Les deux désignent
  `commands/mature.md`.

  ⚠️ **Ne jamais épeler ce nombre périmé dans un `.md`** — ni ici, ni dans le
  rapport de ce ticket, ni dans une entrée d'escalade. Le garde L1 le cherche par
  le motif `/(?:cinq|5)\s+contrôles/` sur **tout** `.md` suivi par git, avec une
  exemption fermée à deux chemins qu'il interdit d'élargir. La première rédaction
  de cette clause l'épelait : elle a fait rougir `npm test` sur `main`, et bloqué
  le `/send` de [SKILL-98](skill-98.md) (cf. son `## Escalades (D10)`). Le fichier
  de tests, lui, est un `.js` — hors du périmètre du garde ; le commentaire de
  l. ~3090 se re-pointe donc sans précaution particulière.

### D7 — Ce qui cite `mature-epic` et n'est PAS réécrit — liste fermée, motivée

| Porteur | Motif |
|---|---|
| `specs/**/*.md` (13 fichiers, dont `skill-16` et `skill-24`) | specs livrées = comptes rendus datés (D3, convention 1) : les réécrire falsifierait le compte rendu de tickets livrés |
| `backlog.json` · `specs/backlog.md` | **artefacts générés** (`snapshot`) ; les occurrences y sont les *titres* de SKILL-16, SKILL-24 et de ce ticket-ci, qui ne changent pas |
| `__tests__/skill-size-ceiling-coherence.test.js` l. ~255-258 | commentaire qui **relate** pourquoi une politique a été **sortie** de `/mature-epic` (les tickets nés hors de lui ne la rencontraient jamais) : la re-pointer sur `/mature` inverserait le sens du récit |
| `specs/skill-98.md`, `specs/skill-99.md` | les deux specs de cette paire, qui prennent `/mature-epic` pour sujet |

Cette liste est **fermée** : elle s'énumère, elle ne se décrit pas par un motif large
du type « tout `specs/` » — c'est la contrainte que `commands-shape-coherence.test.js`
s'impose déjà pour ses propres exemptions (§ garde anti-régression transverse).

## Hors-scope

- **Le store d'épics survit.** `specs/epics/`, `epics.json`, le champ `epic:` du
  frontmatter d'un ticket et les verbes `epic new|set|start|abandon|brief|epic-snapshot`
  du CLI (dépôt `backlog-cli`, hors de ce dépôt) sont **inchangés**. Retirer le skill
  d'orchestration ne retire ni la donnée ni l'outil ; `epic brief` reste appelable à
  la main, il perd seulement son unique appelant prescriptif.
- **L'étape 5 « découpage → tickets » n'est pas récupérée.** Créer un ticket
  (`new`), le rattacher à un épic, basculer la phase de l'épic : `/backlog` couvre
  déjà `new` et `set`, et le § Problème constate que le découpage se produit
  spontanément hors skill. `/mature` mature un lot **existant** ; il ne le crée pas.
- **L'étape 1 (scaffold + table des 7 sections core) n'est pas récupérée.** La
  structure d'un brief d'épic appartient au CLI (`epic brief`), qui la pose
  déterministe ; la prose qui l'accompagnait était de l'orchestration, et
  `specs/skill-16.md` en garde le compte rendu.
- **Aucun `status: wont` posé sur SKILL-16.** Un ticket livré reste livré ; sa
  caducité est enregistrée par **ce** ticket, pas par une mutation rétroactive de
  son statut.
- **Aucune redirection ni alias `/mature-epic` → `/mature`.** Le fichier est
  supprimé, pas remplacé par un stub : un skill qui existe pour dire qu'il n'existe
  plus est une surface à maintenir, et le § Tests interdit sa résurrection.
- **`commands/backlog.md` n'est pas modifié.** D4 le **désigne** comme porteur du
  dosage `review` ; il l'était déjà.

## Tests

Dans `__tests__/mature-skill-coherence.test.js` (créé par
[SKILL-98](skill-98.md)) — ⛔ ne pas rouvrir un fichier par ticket : ce fichier est
nommé d'après son **sujet** et c'est son deuxième ticket. Chaque cas nomme sa
**mutation-témoin**.

1. **`/mature-epic` a disparu du dépôt.** `commands/mature-epic.md` est absent, et
   `listCommandFiles()` ne le rend plus. Deux assertions (le fichier ; le scanner —
   l'un peut mentir sans l'autre). ⚠️ Mutation : restaurer le fichier → rouge.
2. **Aucune citation pendante.** Aucun fichier **suivi par git** hors de la liste
   fermée de D7 ne contient la chaîne `mature-epic`. La liste des fichiers vient de
   `git ls-files` (jamais d'un `readdirSync` récursif, qui balaierait les 363 `.md`
   non suivis du checkout live), et les exemptions sont **énumérées avec leur
   motif**, jamais un préfixe large. ⚠️ Mutation : écrire `/mature-epic` dans
   `commands/reflect.md` → rouge.
3. **La barrière est écrite (D2).** Un même paragraphe de
   `## Étape 5.5` de `commands/mature.md` réunit l'idée de **barrière** et
   l'interdit du **transcript / de la conversation**. ⚠️ Mutation : retirer la
   phrase « rien de la conversation ne franchit la barrière » → rouge.
4. **Le dosage a ses QUATRE cas, et le cas 0 existe (D2).** Une assertion par cas
   (0, 1, 2, 3) — quatre `it()`, pour la raison de D3 de SKILL-94 : une assertion
   unique les laisserait disparaître à moitié. Le cas 0 a son `it()` **nommé** :
   c'est lui qui porte le « pas systématiquement » du § Décision. ⚠️ Mutation :
   supprimer la ligne du cas 0 → rouge.
5. **Le dosage est indexé sur la taille du LOT (D2).** La table nomme le lot, pas
   un nombre de tickets d'épic. ⚠️ Mutation : réécrire les déclencheurs en
   « tickets de l'épic » → rouge.
6. **Les N challengers sont spawnés en UN message (D2).** La section porte
   l'exigence explicite (spawn groupé / `run_in_background: true` puis attente des N
   notifications), pas seulement le mot « parallèle ». ⚠️ Mutation : retirer la
   phrase → rouge. Motif : c'est une friction observée et récidivante sur la gate de
   `/sdd-run-ticket`.
7. **Le challenger est vierge et lit des FICHIERS (D2).** Le template figé nomme les
   chemins des specs du lot comme seule source, et interdit le transcript. ⚠️
   Mutation : ajouter « voici le contexte de la conversation » au template → rouge.
8. **L'arbitrage est gardé (D2).** La section impose une issue écrite pour **chaque**
   objection — révision **ou** défense — dans `## Challenge`. Trois assertions
   (l'exhaustivité ; la défense gardée ; la section nommée). ⚠️ Mutation : retirer
   « défense » → rouge (une passe adverse dont seules les révisions survivent perd
   la moitié de son intérêt).
9. **Le cas 0 ne fabrique pas de section vide (D2).** ⚠️ Mutation : retirer la
   phrase → rouge.
10. **Les deux conventions de découpage ont survécu (D3).** Les assertions de M1
    passent, désormais ancrées sur `## Étape 5` de `commands/mature.md` : « une spec
    livrée ne prescrit plus » **et** « pose un bandeau » **en tête de la section
    supersédée** ; « fichier de test neuf nommé d'après son sujet » **et** sa réserve
    « un fichier de plafonds le reste ». ⚠️ Mutations reprises telles quelles de M1 :
    retirer la phrase du bandeau en gardant celle de la doctrine → rouge ; affaiblir
    « en tête de la section supersédée » → rouge.
11. **`rules/maturation.md` a été re-pointé, dans les deux lectures (D4).** Trois
    assertions : il ne contient plus `mature-epic` ; il renvoie au dosage de
    challenge de `/mature` ; il renvoie à `commands/backlog.md` pour `review`. ⚠️
    Mutations : retirer l'un des deux renvois en laissant la phrase amputée → rouge
    (une par renvoi — une assertion unique en laisserait disparaître un sans
    rougir). ⚠️ Mutation : garder « 3 cas » en pointant `/mature` → rouge, le
    nombre étant devenu faux (assertion sur l'absence de « 3 cas » dans la phrase
    re-pointée).

**Non-régression, énumérée** (ce qui reste vert, et ce que ce ticket invalide) :
`commands-shape-coherence.test.js` — les describes **H1 et M1 disparaissent** de ce
fichier (c'est le ticket qui les déplace, pas une régression) ; tout le reste (F1,
F2, F3/R1, D2, M2, la garde anti-régression transverse) reste vert, `commands/mature.md`
y étant déjà entré par [SKILL-98](skill-98.md) et un fichier en moins ne pouvant que
réduire le périmètre balayé. `skill-size-ceiling-coherence.test.js` — S7
(`PLAFOND_RULES`) **peut changer** (D4) ; S2, S3, S5, S6 restent verts à valeur
inchangée, aucun de leurs dossiers n'étant écrit — `commands/mature-epic.md` n'est
mesuré par **aucun** plafond (seul `sdd-run-ticket.md` l'est parmi les `commands/`).

## Vérification

1. **Environnement** — même préalable que [SKILL-98](skill-98.md) : un worktree de
   `claude-config` vit hors de l'arborescence du dépôt, `node_modules/` y est
   gitignoré. Constater avant de présumer :

   ```bash
   node -e "console.log(require.resolve('vitest/package.json'))"
   ```

2. **Suite complète verte**, depuis la racine du worktree :

   ```bash
   npm install && npm test
   ```

3. **Inventaire rejoué, et vide hors exemptions** — le grep du § Portée D1 ne rend
   plus que les porteurs de la liste fermée de D7 :

   ```bash
   cd "$HOME/.claude" && git grep -n "mature-epic" -- '*.md' '*.js' '*.json'
   ```

4. **Le fichier est supprimé dans l'index, pas seulement sur le disque** :

   ```bash
   cd "$HOME/.claude" && git status --porcelain -- commands/mature-epic.md && git ls-files -- commands/
   ```

5. **Les mutations-témoins des 11 cas** sont appliquées une à une, chacune constatée
   **rouge**, puis annulée — retour au vert vérifié. Le rapport final les liste avec
   leur résultat réel.

6. **Rien n'a été perdu au déménagement.** Relire `commands/mature-epic.md` dans
   l'historique git (`git show HEAD~1:commands/mature-epic.md`, ou le SHA du commit
   de suppression) **contre** `commands/mature.md`, et énumérer explicitement, dans
   le rapport, ce qui a été (a) déplacé, (b) délibérément abandonné avec son motif
   (§ Hors-scope). C'est le seul contrôle qu'aucun test ne peut rendre : un test
   vérifie ce qu'on a pensé à lui demander, pas ce qu'on a oublié.

7. **Plafond `rules/`** — si la réécriture de D4 rallonge, constater S7 rouge
   **avant** de rehausser `PLAFOND_RULES`. Si elle raccourcit, ne pas abaisser le
   plafond : ce serait une mesure qui n'a pas d'objet ici.

## Escalades (D10)

### E1 (finding 5) — la table de dosage de D2 ne couvre pas son domaine : un lot de 5 tickets sans signal ne tombe dans aucun cas
→ Traitée par SKILL-101 (2026-09-02).

**Finding 5 du registre de l'Étape 6.6**, type **E1**.

**Ce que la gate a trouvé.** Les quatre lignes de la table de D2
(`specs/skill-99.md`, § « Dosage à 4 cas, indexé sur la taille du lot ») laissent un
trou :

| Cas | Déclencheur de taille |
|---|---|
| 0 | lot de **1 ou 2**, aucun signal du cas 2 |
| 1 | lot de **3 ou 4**, aucun signal du cas 2 |
| 2 | conditionné à un **signal sémantique**, sans borne de taille |
| 3 | cas 2 **ET** lot de **≥ 6** |

Un lot de **5 tickets ou plus** sans aucun signal du cas 2 n'est décrit par aucune
ligne. La table de `/mature-epic` dont celle-ci hérite n'avait pas ce trou : son
cas 1 disait « ≤ 4 tickets » et s'appliquait par défaut, faute de cas 0. C'est la
**scission** en cas 0 / cas 1 introduite par ce ticket qui l'ouvre — et elle
l'ouvre sur un verbe mesuré à 65 exécutions, contre 5 pour celui qu'il remplace
(§ Problème de [SKILL-98](skill-98.md)).

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Toute correction déplace
une **borne numérique de la spec** — étendre le cas 1 à « 3 à 5 », ou faire du
cas 1 le défaut de tout lot sans signal. C'est un choix de dosage, donc le *quoi* :
l'implémenteur a reproduit la table verbatim, ce que D2 lui demandait.

**Issues possibles, non tranchées.**

1. Cas 1 = « **3 ou plus**, aucun signal du cas 2 » — le cas 1 redevient le défaut,
   comme dans `/mature-epic`, et le cas 0 reste l'exception bornée aux tout petits
   lots. Le trou se referme sans ajouter de ligne.
2. Cas 1 = « 3 à 5 » et cas 3 = « ≥ 6 » **sans** exiger le cas 2 — le seuil de 6
   devient une borne de taille pure, et la 3ᵉ lentille (découpage/séquencement) se
   déclenche sur les gros lots même sans signal sémantique.
3. Laisser la table telle quelle et écrire que **le cas 1 est le défaut** de tout
   lot non décrit — corrige le domaine par une phrase plutôt que par les bornes.

**Diagnostic de méthode — contrôle 3.** « Énumérer les branches et les régimes du
mécanisme touché : une portée qui touche un dosage doit dire ce qu'elle fait de
**chacun** de ses cas. » La table a bien été écrite cas par cas, mais son domaine
n'a jamais été parcouru dans l'autre sens — pour chaque taille de lot possible,
quelle ligne répond ? Le contrôle existe et couvre exactement ce défaut ; il a été
appliqué aux **lignes**, pas au **domaine**. Aucun ticket `SKILL-NN` sur la méthode
n'est requis.

**Arbitrage (2026-09-02).** Issue **2** retenue : cas 1 = « lot de **3 à 5**
tickets, aucun signal du cas 2 » ; cas 3 = « lot de **≥ 6** tickets à dépendances
inter-tickets », **sans** exiger le cas 2. Motif du choix contre l'issue 1, qui
refermait le domaine à moindres frais : le trou de domaine n'est que le symptôme.
Le défaut de fond est qu'un lot de 8 tickets — où l'ordre et les dépendances *sont*
le risque — n'obtenait la lentille découpage/séquencement que si un signal
sémantique se présentait par ailleurs. La **taille du lot est** le signal pour cette
lentille-là. Porté par [SKILL-101](skill-101.md).

### E1 (finding 13) — D2 prescrit `run_in_background: true` en se réclamant d'une gate qui fait l'inverse
→ Traitée par SKILL-101 (2026-09-02).

**Finding 13 du registre de l'Étape 6.6**, type **E1**.

**Ce que la gate a trouvé.** D2 (`specs/skill-99.md`, puce « Le spawn ») prescrit :

> les N challengers spawnés **dans un seul message**, jamais un par un
> (`run_in_background: true` puis attente des N notifications, comme la gate de
> `/sdd-run-ticket` Étape 6.3).

Le précédent invoqué prescrit l'inverse. Constat :

```bash
cd "$HOME/.claude" && grep -n "run_in_background" commands/sdd-run-ticket.md
```

→ l'Étape 6.3 (spawn des relecteurs) porte `run_in_background: false`, et son
dosage `deep` dit « **3** relecteurs **en parallèle** (un seul message, 3 appels
`Agent`) ». Le parallélisme y vient du **regroupement en un message**, pas du
drapeau de background ; aucune notification n'est attendue.

La clause de D2 est donc fausse sur deux plans : elle attribue au précédent un
comportement qu'il n'a pas, et elle prescrit un régime différent en s'en réclamant.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Deux corrections sont
possibles et elles ne portent pas sur le même axe : réparer la **citation** (le
*comment* — dire que la gate fait `false`) ou aligner le **comportement prescrit**
sur le précédent réel (le *quoi* — passer `/mature` en `false`). Le second est une
décision de conception. L'implémenteur a de plus verrouillé le texte livré par un
test (MAT26 grave `run_in_background: true`), ce qui rend le choix d'autant plus
explicite à prendre.

**Issues possibles, non tranchées.**

1. Aligner `/mature` sur le précédent : `run_in_background: false`, N appels
   `Agent` dans un seul message, aucune notification attendue. C'est la forme
   éprouvée, et elle rend les N rapports d'un coup — ce dont l'Étape 5.5 a besoin
   pour présenter les objections « une à une » juste après.
2. Garder `true` + attente des notifications, et **retirer** la citation de la
   gate : `/mature` tourne en milieu de conversation, régime où rendre la main
   pendant l'attente peut se défendre. La clause devient vraie faute de prétendre
   copier quoi que ce soit.
3. Garder `true` et corriger la citation en la retournant (« contrairement à la
   gate, qui spawne en `false` ») — conserve le comportement et répare le fait
   énoncé, sans trancher lequel des deux régimes est le bon.

**Diagnostic de méthode — contrôle 5.** « Ouvrir le dépôt que la spec vise : ce
qu'une clause prescrit *dans* un dépôt se vérifie *dans* ce dépôt, avant de
l'écrire. » La clause énonce un fait sur `commands/sdd-run-ticket.md` — un fichier
du dépôt visé — et ce fichier n'a pas été rouvert au moment de l'écrire ; la
prescription a été recopiée d'une mémoire de la gate, pas de la gate. Le contrôle
couvre exactement ce cas. Aucun ticket `SKILL-NN` sur la méthode n'est requis.

⚠️ Ces deux escalades portent sur des clauses de la **même section** (D2), écrites
dans la même passe de maturation. Elles se referment ensemble ou séparément, mais
chacune exige sa propre réponse.

**Arbitrage (2026-09-02) — `E1 (finding 13)`.** Issue **1** retenue : aligner
`/mature` sur le précédent réel — `run_in_background: **false**`, N appels `Agent`
dans un **seul message**, aucune attente de notification. Motif du choix contre les
issues 2 et 3, qui gardaient `true` : c'est la seule forme qui rende les N rapports
**simultanément**, ce dont l'arbitrage « une à une » de la même étape a besoin pour
démarrer sur un lot d'objections complet — et c'est la forme éprouvée en production
par la gate elle-même. La correction inclut `MAT26`, qui grave aujourd'hui la valeur
fausse en dur. Porté par [SKILL-101](skill-101.md).
