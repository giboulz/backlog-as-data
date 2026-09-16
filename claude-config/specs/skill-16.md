---
id: SKILL-16
title: skill /mature-epic — orchestrer la maturation d'un épic (brief + challenger vierge + découpage)
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: think-hard
  review: light
  matured: 2026-07-26
---

# SKILL-16 — skill `/mature-epic`

## Problème

Maturer un épic se fait aujourd'hui en conversation libre : on converge sur un
besoin fixé et une liste de tickets, puis `/sdd-run-ticket` prend le relais. Deux
trous :

1. **Le cadrage s'évapore.** Le *pourquoi* (alternatives écartées, contraintes
   archi, hors-scope, rationale du découpage) ne vit que dans la conversation. Trois
   semaines plus tard, quand un ticket se code, il a disparu — l'agent le re-devine.
   Constaté sur les épics existants : `cart.md`/`suggest.md` sont richement cadrés,
   `brawl.md` a même vu ses décisions fuir dans `backlog.md` (vue générée).
2. **Aucune passe adverse avant de figer.** La gate de revue attrape les défauts
   *après* le code ; rien n'attrape les trous de cadrage *avant* les tickets, au
   moment le moins cher (éditer un `.md`). Le besoin réel de l'utilisateur : réduire
   (pas tuer) la découverte de « choses à faire en plus » en cours d'implémentation,
   en anticipant mieux au niveau épic.

INFRA-39 (verbe `epic brief`) et INFRA-40 (cohérence des sections) posent le socle
déterministe. Ce ticket ajoute l'**orchestration** par-dessus.

## Décision

Un skill `/mature-epic <EPIC-ID>`, invoqué **à la fin** de la conversation de
maturation, qui orchestre 5 étapes. Il est calqué sur la gate de revue de
`/sdd-run-ticket` : **l'orchestrateur spawne des challengers vierges**, réunit,
puis découpe. La conversation de maturation elle-même (le libre échange) reste
**hors skill** — le skill commence quand l'utilisateur dit « fige ».

Le skill est **générique** (comme `/sdd-run-ticket`) : il tourne dans le projet
courant, qui doit posséder un store d'épics (`specs/epics/`) et le backlog-as-data.
Il n'y a **pas** de fait projet en dur ici.

### Les 5 étapes

**Étape 1 — Fige le brief.** Appeler le verbe déterministe
`node "$HOME/.claude/tools/backlog/backlog.mjs" epic brief <EPIC-ID>` (cwd = racine
projet) pour scaffolder les 7 sections core dans `specs/epics/<id>.md`. Puis
l'orchestrateur **remplit** chaque section core depuis la conversation
(Problème/besoin fixé · Alternatives écartées · Contraintes & risques archi ·
Hors-scope · Découpage · Fini quand — la section `Challenge` reste vide, remplie à
l'étape 3). Tirer une section **optionnelle** (menu `EPIC_BRIEF_SECTIONS.optional` :
Gate, Reste à trancher, Historique à ne pas répéter, Rattachements) **seulement**
quand la situation l'exige.

⚠️ **Le brief doit se tenir SEUL.** Un challenger qui n'a pas vu la conversation
doit le comprendre entièrement. Si une décision n'a de sens qu'avec la
conversation, le brief est incomplet — c'est un signal, pas un détail.

**Étape 2 — Barrière (critique).** Entre le brief figé et le challenge : le
challenger lit le **fichier** `specs/epics/<id>.md`, **jamais** le transcript de la
conversation. C'est ce qui le rend utile — l'orchestrateur a été « vendu » par la
conversation, le challenger arrive vierge, exactement comme les relecteurs de la
gate ne voient que le diff.

**Étape 3 — Challenge (dosage puis spawn).** Le dosage suit une **échelle définie**
de 3 cas ; l'orchestrateur lit les signaux, **propose** le cas, l'utilisateur
override :

| Cas | Nb | Lentilles | Déclencheurs |
|---|---|---|---|
| **1** | 1 | archi + sceptique **combinées** | ≤ 4 tickets · mono-sous-système · pas de schéma DB · pas de code ressuscité · pas de gate externe |
| **2** | 2 | archi **séparée** · sceptique séparée | **au moins un** : multi-sous-systèmes · changement de schéma/modèle de données · gate/dépendance externe · code déjà retiré ressuscité |
| **3** | 3 | archi · sceptique · **découpage/séquencement** | cas 2 **ET** ≥ 6 tickets à dépendances inter-tickets / vagues |

Le **nombre de tickets** est déterministe (lu dans la section Découpage) ; les
signaux sémantiques (schéma, code ressuscité, gate externe, multi-sous-systèmes)
sont le read de l'orchestrateur. La 3ᵉ lentille (découpage) attrape un mode d'échec
distinct : le cadrage juste mais le **découpage** faux (ticket non livrable seul,
cycle de dépendances, ordre de vagues bloquant).

Puis spawner **N challengers vierges** avec l'outil `Agent` (`run_in_background:
false`, **SANS `isolation`** — read-only). Chacun ne reçoit que : l'`EPIC-ID`, le
**chemin** du brief, la racine projet, et sa lentille. Il lit le brief + le code
concerné du projet, et **attaque section par section** (besoin fixé réel ?
alternatives écartées tiennent ? contraintes archi ratées ? hors-scope honnête ou
report déguisé ? découpage livrable ?). Il rend des objections structurées
(section visée · objection · scénario), jamais une correction.

⛔ **Le prompt du challenger ne contient AUCUN contenu de la conversation** — ni
résumé, ni justification des choix, ni « où regarder ». Même vecteur de
contamination que le prompt relecteur figé de la gate.

**Étape 4 — Réunit (orchestrateur + utilisateur).** Présenter les objections une à
une. Pour chacune : l'utilisateur arbitre → **réviser** le brief (objection juste)
ou **défendre** (écrire la défense). Les deux atterrissent dans la section
`## Challenge` du brief — gardées, pas jetées avec la conversation.

**Étape 5 — Découpage → tickets.** Une fois le brief stable :

- Créer un ticket par item de la section Découpage, via l'**outil backlog**
  (`node "$HOME/.claude/tools/backlog/backlog.mjs" new <SCOPE-NN> --title … --priority …`),
  **en `maturing`** : titre + une ligne de rationale + dépendances **seulement**.
  ⛔ **Pas de spec de ticket écrite ici** — chaque ticket se mature séparément plus
  tard (son propre triplet model/effort/review). Le skill ne pose pas le triplet.
- Rattacher chaque ticket à l'épic (champ `epic:` du frontmatter si le projet le
  porte).
- Basculer l'épic en acté : `… epic set <EPIC-ID> phase=à-venir`.
- **S'ARRÊTER.** Le skill ne lance pas `/sdd-run-ticket`.

### Récap avant effets de bord

Comme `/sdd-run-ticket`, afficher un récap (épic, nb de challengers proposé +
signaux, liste des tickets à créer) et demander confirmation **avant** de créer les
tickets et de basculer la phase.

## Portée

1. **`commands/mature-epic.md`** (nouveau skill) — les 5 étapes ci-dessus, le récap,
   la table de dosage, l'avertissement de barrière, le template figé du prompt
   challenger (SANS contenu de conversation). Générique, aucun fait projet en dur.
2. **Enregistrement du skill** là où claude-config liste ses commandes utilisateur
   (même mécanisme que les autres `commands/*.md` — vérifier comment `/send`,
   `/sdd-run-ticket` sont exposés, et suivre à l'identique).

## Hors scope

- **La conversation de maturation** ([A]) reste hors skill — texte libre, pas de QCM.
- **N'écrit pas les specs de tickets** — seulement découpage + titre + rationale +
  deps, en `maturing`.
- **Ne force pas** un brief sur les épics non actés (concern forward-only d'INFRA-40).
- **Ne lance pas `/sdd-run-ticket`** ni ne pose de triplet exec.
- **Pas de gate CLI** à la transition `phase=à-venir` (ticket ultérieur éventuel).
- **Le méta-loop `/reflect` et `/improve-skill`** (autre piste) ne sont pas ici.

## Tests (`__tests__/commands-shape-coherence.test.js`, test de forme)

But : la structure du skill ne doit pas **disparaître en silence**. Réutiliser les
helpers existants (`readCommandFile`, `extractBashBlocks`). Chaque cas indique la
mutation qui doit le faire rougir.

1. **Le skill existe et appelle le verbe déterministe.** `commands/mature-epic.md`
   existe et contient la sous-chaîne `epic brief` (l'étape 1 délègue la structure au
   CLI, pas au LLM). *Mutation* : retirer l'appel `epic brief` → rouge.
2. **La barrière est écrite.** Le fichier contient, dans un même voisinage, l'idée
   « le challenger lit le fichier/brief » **et** « pas la conversation/le
   transcript » (mots-clés robustes : `barrière` + `conversation`/`transcript`).
   Garde contre la suppression du principe qui rend le challenger utile. *Mutation* :
   retirer l'avertissement de barrière → rouge.
3. **L'échelle de dosage est présente.** Le fichier porte la table à 3 cas (présence
   des trois marqueurs de cas et du mot `challenger`/`relecteur`). *Mutation* :
   réduire à « 1 challenger par défaut » sans les cas → rouge.
4. **Les tickets sortent en `maturing`, sans triplet.** Le fichier contient à la
   fois l'appel `backlog … new` et le mot `maturing`, et **ne** pose **pas** de
   triplet (`mature` avec `--model` n'apparaît pas dans l'étape de découpage).
   *Mutation* : faire créer les tickets en `todo`/poser un triplet → rouge.

⚠️ Cibler des tournures **robustes** (pas un `includes` naïf sur un mot courant) —
si une assertion n'est pas trouvable sans faux positif, escalader plutôt que poser
un test fragile (cf. SKILL-15 test 4).

## Vérification

- `npm test -- coherence` (tourne dans le pipeline `/send` de claude-config). Les
  tests 1-4 doivent **rater avant** l'implémentation (le fichier n'existe pas),
  passer après.
- ⚠️ **Environnement claude-config** : worktrees hors arborescence, `node_modules/`
  gitignoré → `npm install` est un préalable explicite à `npm test` (CLAUDE.md
  global, cas `claude-config`).

**Dépend de** : INFRA-39 + INFRA-40 (repo whereismycard, tous deux `merged`). Le
verbe `epic brief` qu'appelle l'étape 1 est déjà **dans le bundle global**
(`~/.claude/tools/backlog/backlog.mjs`, reinstallé). Le résolveur de dépendances de
`/sdd-run-ticket` scanne claude-config + `$HOME/.claude`, pas whereismycard : il
rendra ces deux ID « introuvables » → confirmer le lancement (ils sont livrés, et
le runtime les a déjà via le bundle).
