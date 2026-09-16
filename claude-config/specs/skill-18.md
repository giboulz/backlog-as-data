---
id: SKILL-18
title: skill /reflect mode projet — miner les candidats du projet courant, router les propositions
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: think-hard
  review: light
  matured: 2026-07-26
---

# SKILL-18 — skill `/reflect` (mode projet)

## Problème

SKILL-17 a posé le palier `candidate` (friction brute accumulée à bas seuil), mais
**rien ne mine ces candidats**. Sans passe périodique qui détecte le récurrent et le
route, le palier candidat n'est qu'un dépotoir write-only. `/reflect` est le
**mineur**.

Rappel du cadrage (maturé en conversation) : on ne cherche pas « une amélioration »
(non borné → mush), on cherche **une friction qui se répète et n'a pas encore de
règle**. Le mineur n'est pas un cerveau qui refait le monde : c'est un **routeur**
qui dispatche le récurrent vers le mécanisme qui existe déjà (mémoire durable,
backlog, CLAUDE.md).

## Décision

Un skill `/reflect`, **manuel/volontaire** (jamais automatique — overfitting + coût),
qui, sur le **projet courant** :

**Étape 1 — Lire.** Charger les mémoires `type: candidate` du dossier mémoire du
projet courant, **plus** les mémoires durables existantes (`feedback`/`project`) —
ces dernières servent à **ne pas re-proposer** ce qui est déjà une règle.

**Étape 2 — Clusteriser.** Regrouper les candidats par thème de friction (jugement
sémantique de l'orchestrateur). Pour chaque cluster, compter les occurrences.

**Étape 3 — Trancher pattern vs n=1.** Un cluster **≥ 2** sans règle existante = un
**pattern** à router. Un candidat vu **une seule fois** = **artefact n=1** : on ne
grave pas une règle dessus (on le laisse mûrir ou on le jette). ⚠️ C'est le
garde-fou central : un jeune système qu'on retouche sur n=1 oscille.

**Étape 4 — Router (le cœur).** Pour chaque pattern, une **proposition** dirigée vers
son domicile existant :

| Friction récurrente… | Domicile |
|---|---|
| comportement (l'utilisateur corrige pareil souvent) | mémoire `feedback`/`project` durable |
| un skill précis | ticket `SKILL-NN` (ou `/improve-skill`, SKILL-19) |
| l'outillage (CLI, tests, migrations) | ticket projet |
| le workflow lui-même | proposition de diff `CLAUDE.md` |

**Étape 5 — Proposer, pas agir.** Sortir une **liste rangée** de propositions
(pattern · nb d'occurrences · domicile · action concrète). L'utilisateur **approuve
au cas par cas**. Rien n'est gravé sans son aval : promouvoir un candidat en mémoire
durable (écrire le fichier + pointeur `MEMORY.md`, retirer le candidat) ou créer un
ticket (`backlog new`). ⛔ **Jamais de hot-patch** : `/reflect` ne modifie pas un
skill ni CLAUDE.md de lui-même — il **propose** un ticket qui suivra le SDD normal.

**Étape 6 — Nettoyer.** Les candidats promus sont retirés ; les candidats n=1 datés
peuvent être purgés à l'aval de l'utilisateur (pas de purge silencieuse).

### Déclenchement

Manuel. Nudge possible quand le nombre de candidats non minés franchit un seuil —
mais **jamais** de lancement automatique. C'est un **outil de rodage** : usage
intense sur un système jeune, quasi-nul une fois stabilisé.

### Récap avant effets de bord

Avant toute promotion/création de ticket, afficher les propositions et demander
l'aval — au cas par cas, pas un « tout ou rien ».

## Portée

1. **`commands/reflect.md`** (nouveau skill) — les 6 étapes, la table de routage, le
   garde-fou pattern/n=1, le récap. **Mode projet uniquement.** Générique (tourne
   dans le projet courant, lit son dossier mémoire).
2. Localiser le dossier mémoire du projet courant : `~/.claude/projects/<projet>/memory/`
   (le skill décrit comment le dériver, sans le coder en dur pour un projet donné).

## Hors scope

- **Mode global + scan cross-projet** (SKILL-20, v2) — ici, projet courant seulement.
- **La capture des candidats** — c'est la convention SKILL-17 + le comportement de
  l'orchestrateur ; `/reflect` ne fait que **miner**, jamais capturer.
- **`/improve-skill`** (SKILL-19) — c'est une **destination** du routeur, pas
  implémentée ici. Une friction « skill précis » peut proposer de lancer
  `/improve-skill`, mais ce skill est livré séparément.
- ⛔ **Aucune modification directe** de skill/CLAUDE.md/code : `/reflect` propose, le
  SDD normal dispose.

## Tests (`__tests__/commands-shape-coherence.test.js`, test de forme)

Réutiliser `readCommandFile`/`extractBashBlocks`. Chaque cas indique la mutation qui
doit le faire rougir. Cibler des tournures **robustes** (pas d'`includes` naïf sur un
mot courant) — escalader plutôt qu'un test fragile (cf. SKILL-15/16).

1. **Le skill existe et lit les candidats.** `commands/reflect.md` existe et
   référence le type `candidate` (l'entrée de la mine). *Mutation* : retirer la
   lecture des candidats → rouge.
2. **Le garde-fou pattern/n=1 est écrit.** Le fichier porte la distinction
   récurrent-≥2 vs artefact-n=1 (co-présence de marqueurs robustes : un seuil
   numérique `2` **et** `n=1`/`artefact`). *Mutation* : retirer le garde-fou → rouge.
3. **La table de routage est présente.** Les 4 domiciles apparaissent (mémoire ·
   ticket/`SKILL`/`backlog` · CLAUDE.md), reliés au mot `router`/`routage`.
   *Mutation* : réduire à « propose une amélioration » sans routage → rouge.
4. **Propose, ne grave pas.** Le fichier contient l'interdiction de hot-patch
   (co-présence : `propose`/`proposition` **et** une négation de modification directe
   type `jamais`/`ne modifie pas`/`pas de hot-patch`). *Mutation* : faire écrire
   directement le skill/CLAUDE.md → rouge.

## Vérification

- `npm test -- coherence` (pipeline `/send`). Tests 1-4 rouges avant (fichier
  absent), verts après.
- ⚠️ **Environnement claude-config** : worktrees hors arborescence, `node_modules/`
  gitignoré → `npm install` préalable.

**Dépend de** : SKILL-17 (`merged`/`shipped` — consomme le palier `candidate` + la
classification projet/global).
