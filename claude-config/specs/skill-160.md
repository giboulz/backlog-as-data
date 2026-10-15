---
id: SKILL-160
title: Garde-fou « service live » des implémenteurs SDD : permettre les mesures de labo en lecture seule contre une URL publique
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-09-28
---

# SKILL-160

## Problème

Ticket traitant de l'escalade E1 de DECK-VIEW-38 (dépôt `whereismycard`,
`specs/deck-view-38.md`, § Escalades (D10), fermée le 2026-09-28).

Le garde-fou générique des implémenteurs SDD
(`prompts/impl-same.md`, § « Garde-fous génériques », première puce) dit :
« Aucune commande qui touche un service live ou peut prompter. Pas de
connexion DB, pas de dev server, pas d'outil interactif/CLI qui attend une
entrée. […] Limite-toi aux commandes de test/typecheck hors-ligne du projet. »

Il ne dit pas si une **mesure de labo en lecture seule** — un Chromium
Playwright qui charge une page **publique** de production et la trace, sans
authentification, sans écriture, sans prompt
(ex. `npx tsx scripts/perf/trace-tasks.ts --url https://www.fetch-mtg.com/fr/p/atraxa-upgraded-commander-edh-bracket-3 --runs 25`
dans `whereismycard`) — est un « service live ». Trois lectures divergentes,
constatées dans le même projet à un jour d'intervalle :

- **DECK-VIEW-33** (2026-09-27) : l'implémenteur a lancé la mesure contre la
  prod, sans hésiter ;
- **DECK-VIEW-38, première passe** (2026-09-28) : l'implémenteur a refusé,
  citant ce garde-fou, et a déclaré la contradiction avec la § Vérification
  de sa spec ;
- **DECK-VIEW-38, correcteur** (même cycle, même mode d'emploi, relancé à
  neuf) : il a lancé la mesure.

Conséquence : toute spec de performance qui confie une mesure de production à
l'implémenteur a une issue aléatoire. DECK-VIEW-34 (`whereismycard`, `todo`,
son D1) est dans ce cas ; il dépend de SKILL-160 par une ligne de **corps**
(le motif « Dépend de », en gras, suivi de l'id de ce ticket — non recopié
ici : `/sdd-run-ticket` le lirait comme une dépendance de ce ticket à
lui-même), et **non** par son frontmatter `blockedBy`
(qui porte `DECK-VIEW-32, DECK-VIEW-33`) : `blockedBy` n'y admet que des
tickets du même backlog (garde EC4 de whereismycard, citée par la spec).
Constat : `git -C <whereismycard> show main:specs/deck-view-34.md | grep -n "blockedBy\|Dépend de"`.
`/sdd-run-ticket` lit ce motif de corps à son Étape 4.

**Orientation arbitrée par l'utilisateur (2026-09-28, option (a))** : le
garde-fou **permet** explicitement ces mesures de labo en lecture seule
contre une URL publique ; il continue d'interdire DB, dev server, outil
interactif et tout ce qui écrit ou s'authentifie. Le texte exact, les porteurs
du garde-fou (`prompts/impl-same.md`, `prompts/impl-cross.md`, éventuellement
`prompts/reviewer.md` et les tests de projection qui les verrouillent) et la
frontière précise se constatent et se tranchent à la maturation
(`/mature SKILL-160`).

## Décision

Frontière arbitrée par l'utilisateur le 2026-09-28, à la maturation ; révisée
le même jour par l'arbitrage du challenge (§ Challenge).

**D1 — Le garde-fou énonce une exception fermée, à cinq conditions
cumulatives.** Une **mesure de labo en lecture seule** est permise si et
seulement si **toutes** tiennent — une seule qui manque, et la commande
retombe sous l'interdit :

1. **prescrite par la spec** : la commande — URL et volume (nombre de runs)
   compris — est celle que nomme la § Vérification du ticket. L'implémenteur ne
   choisit ni la cible ni la charge : elles ont été décidées à la maturation, où
   la charge envoyée à la production est un choix de spec ;
2. elle vise une **URL publique en `https`** — jamais `localhost`, une IP ou un
   nom de réseau privé ;
3. **la commande** ne porte **aucune authentification ni aucun secret** qu'elle
   fournirait elle-même (cookie de session, token, en-tête d'auth, variable lue
   de `.env*`). Ce que la page chargée fait d'elle-même — un cookie anonyme posé
   par un fournisseur d'auth, un script tiers — ne compte pas : la condition
   porte sur ce que la commande **envoie**, pas sur ce que la page exécute ;
4. **la commande** n'écrit rien côté service : aucune soumission de
   formulaire, aucune requête `POST`/`PUT`/`PATCH`/`DELETE` qu'elle émet
   elle-même. Les requêtes que la page émet d'elle-même au chargement (beacons
   d'analytics, par exemple) ne comptent pas, même raison qu'en 3 ;
5. elle est **non interactive et se termine d'elle-même** : aucune entrée
   attendue, un nombre de runs fixé par la commande. Un timeout explicite n'est
   **pas** exigé — la commande qui fonde ce ticket
   (`whereismycard`, `scripts/perf/trace-tasks.ts`) n'en expose aucun
   (`grep -n "timeout" scripts/perf/trace-tasks.ts` dans `whereismycard`), et
   l'exiger reproduirait la divergence du § Problème.

L'interdit existant **reste entier** : connexion DB, dev server, outil
interactif/CLI qui attend une entrée.

**D2 — Aucun prérequis réseau.** L'exception couvre la **mesure**, pas son
installation : aucun téléchargement de navigateur ni d'outil
(`npx playwright install` exclu). Si la mesure n'est pas exécutable dans le
worktree — navigateur absent, paquet manquant —, l'implémenteur le **déclare**
dans son rapport final (« mesure non exécutée : prérequis absent », et lequel),
sans escalade et sans contournement : le constat revient à l'orchestrateur ou à
l'utilisateur.

**D3 — Même texte dans les deux modes d'emploi implémenteur.** Le bullet de
`prompts/impl-same.md` et celui de `prompts/impl-cross.md` sont **identiques
mot pour mot**, et un test le tient : les trois lectures divergentes du
§ Problème venaient d'un seul texte ambigu, deux textes les multiplieraient.

**D4 — `prompts/reviewer.md` ne change pas.** Le relecteur ne rejoue pas les
mesures : il lit la spec et le diff. Son interdit (« Ne lance aucune commande
touchant un service live (DB, dev server) ») reste tel quel.

## Portée

Dépôt : `claude-config` (`$HOME/.claude`). Porteurs constatés par
`grep -rn "service live\|hors-ligne\|dev server" prompts commands steps rules tools/agent-defs` :

- `prompts/impl-same.md` et `prompts/impl-cross.md`, § Garde-fous génériques,
  1ʳᵉ puce — **les porteurs** ;
- `prompts/reviewer.md`, § Interdictions absolues — hors portée (D4) ;
- `commands/send.md` (« sans DB ni dev server », deux lignes) — hors portée : il
  qualifie les tests de `/send`, pas la conduite d'un implémenteur ;
- `commands/suivi.md` (« étape hors-ligne ») et `tools/agent-defs/generate.mjs`
  (« aucun service live », à propos des MCP) — hors portée : ils ne parlent pas
  de ce garde-fou.

Aucun test ne verrouille aujourd'hui le texte de cette puce.

1. **`prompts/impl-same.md` et `prompts/impl-cross.md`, § Garde-fous
   génériques, 1ʳᵉ puce** — réécrite pour porter D1 et D2 : l'interdit, puis
   l'exception fermée, ses cinq conditions, la retombée sous l'interdit, et
   l'absence de prérequis réseau avec sa conduite. La phrase finale
   « Limite-toi aux commandes de test/typecheck hors-ligne du projet. » devient
   compatible avec l'exception (hors-ligne **ou** mesure qui remplit les cinq
   conditions). Texte identique dans les deux fichiers (D3).
2. **`__tests__/skill-size-ceiling-coherence.test.js`, `PLAFOND_PROMPTS`** —
   rehaussé à la somme mesurée des `prompts/*.md` définitifs, **sans marge**,
   avec son paragraphe daté `Rehaussé le … (SKILL-160)` sur le modèle des
   précédents. Constat à la maturation : la somme vaut **exactement**
   `PLAFOND_PROMPTS` (85003 octets LF ; mesure :
   `node -e "const fs=require('fs');let s=0;for(const f of fs.readdirSync('prompts'))if(f.endsWith('.md'))s+=Buffer.byteLength(fs.readFileSync('prompts/'+f,'utf8').replace(/\r\n/g,'\n'));console.log(s)"`)
   — tout ajout la franchit. ⚠️ Cette valeur n'est pas stable : un autre
   ticket peut modifier `prompts/` avant l'implémentation ; la valeur
   à poser est celle que mesure l'implémenteur sur **son** fichier définitif.
3. **Nouveau fichier de test** `__tests__/garde-fou-service-live-coherence.test.js`
   (§ Tests).

Non-régression : restent verts sans retouche d'assertion
`__tests__/impl-templates-coherence.test.js` (sections obligatoires, accusés de
lecture — l'accusé `Mode d'emploi : impl-…` ne change pas : aucun test n'exige
qu'il bouge avec le contenu) et `__tests__/portee-conventionnelle-coherence.test.js`
(la projection n'est pas touchée).

## Hors-scope

- **`prompts/reviewer.md`** (D4).
- **La règle de maturation** (`rules/maturation.md`, contrôle 5) : elle renvoie
  déjà aux garde-fous génériques comme seconde source de permission ; elle les
  lira à jour sans retouche. Qu'une spec de perf nomme sa commande de mesure
  (condition 1) en découle : c'est déjà ce que le contrôle 5 fait vérifier.
- **`whereismycard`** : aucune retouche de DECK-VIEW-34, dont la dépendance à
  ce ticket est déjà écrite (§ Problème).
- **La permission du harnais** sur la commande réseau (permission, classifieur
  d'auto-mode) : elle se règle hors de ce dépôt ; ce ticket lève
  l'ambiguïté du mode d'emploi, pas un refus du harnais (§ Vérification).
- **Un outil qui vérifie mécaniquement les cinq conditions** sur une
  commande : l'implémenteur les applique en lisant ; aucun garde exécutable.

## Tests

Nouveau fichier `__tests__/garde-fou-service-live-coherence.test.js`, nommé
d'après son sujet. Listes et jetons attendus déclarés dans le test, jamais
importés de la source ; chaque `it()` porte sa mutation-témoin en commentaire.
La « puce » est la 1ʳᵉ puce de `## Garde-fous génériques`, extraite de sa
première ligne jusqu'à la puce suivante :

1. La puce est **identique** entre `prompts/impl-same.md` et
   `prompts/impl-cross.md` — mutation : retoucher un mot dans un seul des deux
   → rouge.
2. Elle garde l'interdit : elle nomme la connexion DB, le dev server et l'outil
   interactif — mutation : retirer « dev server » → rouge.
3. Elle porte les **cinq** conditions, chacune par un jeton déclaré dans le
   test et choisi **absent du reste de la puce** — le test l'assure lui-même
   en comptant une seule occurrence par jeton (ex. « § Vérification » pour la
   condition 1, « `https` » hors de tout exemple d'URL pour la 2,
   « secret » pour la 3, « `POST` » pour la 4, « d'elle-même » ou « nombre de
   runs » pour la 5) — mutation : retirer une condition → rouge, et le jeton
   n'y survit pas ailleurs.
4. Elle dit qu'une condition manquante fait retomber sous l'interdit (motif
   déclaré, ex. `/cumulativ|une seule (qui )?manque/i`) — mutation : retirer la
   phrase → rouge.
5. Elle exclut l'installation de prérequis (motif déclaré, ex.
   `/playwright install|aucun téléchargement/i`) et prescrit de le déclarer
   au rapport — mutation : retirer l'un ou l'autre → rouge.
6. `prompts/reviewer.md` garde son interdit inchangé (« Ne lance aucune
   commande touchant un service live ») et **ne** porte **pas** l'exception
   (aucun des jetons du test 3) — mutation : y recopier la puce implémenteur →
   rouge.

## Vérification

Depuis le worktree de l'implémenteur, après `npm install` (préalable explicite
dans ce dépôt) :

```bash
npx vitest run __tests__/garde-fou-service-live-coherence.test.js __tests__/impl-templates-coherence.test.js __tests__/skill-size-ceiling-coherence.test.js
npm test
```

**À vérifier à l'usage (utilisateur)** : au prochain cycle de DECK-VIEW-34
(`whereismycard`), l'implémenteur lance la mesure que prescrit sa
§ Vérification, contre l'URL publique, sans refuser ni escalader au titre du
garde-fou — **sous réserve** que le harnais permette la commande réseau à
l'agent en arrière-plan : un refus de permission reste un arrêt, que ce ticket
ne lève pas.

## Challenge

Challenge du 2026-09-28, cas 2 (lentilles archi et sceptique), arbitré par
l'utilisateur le même jour.

- **`blockedBy: SKILL-160` affirmé à tort** (archi, sceptique) — le frontmatter
  de DECK-VIEW-34 sur `main` porte `DECK-VIEW-32, DECK-VIEW-33`. **Révisé** :
  la dépendance est une ligne de corps « **Dépend de** », `blockedBy` n'y admet
  pas un id d'un autre backlog ; § Problème cite le moyen de le constater.
- **Condition « timeout » non remplie par le cas fondateur** (archi,
  sceptique) — `trace-tasks.ts` n'expose aucun timeout. **Révisé** : D1
  condition 5, « se termine d'elle-même », timeout explicite non exigé.
- **Requêtes et cookies émis par la page elle-même** (archi, sceptique) —
  cookie anonyme d'un fournisseur d'auth, beacons d'analytics. **Révisé** : D1
  conditions 3 et 4 portent sur ce que la commande envoie.
- **Charge non bornée sur la production** (archi, sceptique) — « runs fini »
  acceptait n'importe quel volume, et l'implémenteur pouvait choisir sa cible.
  **Révisé**, par décision de l'utilisateur : D1 condition 1, la mesure est
  celle que prescrit la spec, URL et volume compris.
- **Prérequis réseau non couverts** (archi, sceptique) — installation de
  navigateur. **Révisé**, par décision de l'utilisateur : D2, aucune
  installation, déclaration au rapport ; test 5.
- **Refus possible par le harnais** (sceptique) — la promesse de la
  vérification à l'usage en dépendait sans le dire. **Révisé** : réserve en
  § Vérification, exclusion en § Hors-scope.
- **Grep sur un seul libellé** (sceptique) — la complétude des porteurs
  reposait sur « service live ». **Révisé** : grep élargi à « hors-ligne » et
  « dev server », porteurs supplémentaires classés en § Portée.
- **Jetons de test faibles** (archi, sceptique) — « écrit » ou « `https` »
  survivaient ailleurs dans la puce. **Révisé** : test 3, jetons à occurrence
  unique, contrôlée par le test.
- **Plafond partagé avec SKILL-159** (archi, sceptique). **Défendu** :
  constantes distinctes et éloignées, chacune mesurée par son implémenteur sur
  son propre fichier définitif (§ Portée point 2).
