---
id: SKILL-19
title: skill /improve-skill — loop d'amélioration d'un skill jeune (rapport de run + agent neuf, rubric pattern/n=1)
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: think-hard
  review: light
  matured: 2026-07-26
---

# SKILL-19 — skill `/improve-skill`

## Problème

Le design d'un skill jeune est souvent faux d'une manière que **seul l'usage réel
révèle**. Aujourd'hui, rien ne réinjecte systématiquement la friction d'usage d'un
skill dans son amélioration. `/reflect` (SKILL-18) **route** la friction récurrente
« skill précis » vers `/improve-skill`, mais `/improve-skill` est le **mécanisme** qui
transforme cette friction en une **proposition d'edit** du skill — via un améliorateur
vierge.

Cette session en a déjà produit la matière : les deux limites de `/mature-epic`
trouvées au dogfood (mono-projet, pas de garde « projet sans store d'épics ») sont le
type exact d'entrée qu'`/improve-skill` doit traiter.

## Décision

Un skill `/improve-skill <name>`, **manuel/volontaire** (jamais automatique). Il :

**Étape 1 — Rassembler les entrées** :
- (a) le **rapport de run structuré** de l'orchestrateur sur les usages récents de
  `<name>` — frictions, ambiguïtés, endroits où j'ai improvisé, endroits où la gate
  de revue a rattrapé un truc que le skill aurait dû empêcher ;
- (b) les **transcripts atteignables** — mais ils sont **volumineux** (le harnais
  interdit même de les lire en entier ; tranché au spike S0). Donc : **extraits
  distillés / ciblés**, jamais un dump brut ;
- (c) le **fichier skill** actuel ;
- (d) le **log des propositions précédentes** pour `<name>` (ne pas re-proposer une
  idée déjà rejetée).

**Étape 2 — Améliorateur vierge.** Spawner un **agent neuf** (`Agent`, sans
`isolation`, read-only sur le repo) qui reçoit : le fichier skill + le rapport de run
+ la friction atteignable. Rubric imposé : pour chaque friction → **un edit concret**
du skill **+** un label `pattern` / `artefact n=1` **+** un flag « ce que le rapport
de l'orchestrateur a peut-être minimisé ». ⚠️ Deux angles morts complémentaires : le
rapport connaît **l'intention** mais normalise les bricolages de l'orchestrateur ;
l'agent neuf voit les bricolages mais rate l'intention → on lui donne **les deux**, et
sa mission inclut d'attraper ce que le rapport a rationalisé.

**Étape 3 — Proposer, pas patcher.** Sortie = une **proposition** (diff du skill +
rationale), **pas un commit**. L'utilisateur approuve. Ce qui passe **atterrit comme
un ticket `SKILL-NN`** normal (l'amélioration est elle-même un ticket, suit le SDD).
⛔ **Jamais de hot-patch** : on ne ré-écrit pas le skill à chaud.

**Étape 4 — Garde-fous.**
- ⚠️ **Pas d'amélioration sur n=1.** Une friction vue une fois ne devient pas une
  règle ; le rubric down-weight l'occurrence unique. Un jeune skill retouché à chaque
  run oscille.
- C'est un **outil de rodage** : usage intense sur les ~5-10 premiers runs d'un skill
  jeune, quasi-nul une fois stabilisé. Ne pas le lancer en boucle sur un skill mûr.

### Récap avant effets de bord
Avant de créer le ticket d'amélioration, afficher la proposition (edits + labels) et
demander l'aval.

## Portée

1. **`commands/improve-skill.md`** (nouveau skill) — les 4 étapes, le rubric de
   l'améliorateur (pattern/n=1 + flag rationalisation), l'interdiction de hot-patch,
   la sortie en ticket `SKILL-NN`. Générique.
2. **Argument** : `<name>` (le skill à améliorer). Absent → usage.

## Hors scope

- **La capture / le minage de candidats** (SKILL-17/18) — `/improve-skill` est une
  **destination** du routeur de `/reflect`, mais s'invoque aussi seul sur un skill
  jeune. Il ne lit pas le palier candidat.
- **`/reflect` global** (SKILL-20, v2).
- **Déclenchement automatique** — manuel uniquement.
- ⛔ **Aucune modification directe** du skill : `/improve-skill` propose un ticket, le
  SDD normal dispose.

## Tests (`__tests__/commands-shape-coherence.test.js`, test de forme)

Réutiliser `readCommandFile`/`extractBashBlocks`. Tournures **robustes** (pas
d'`includes` naïf) — escalader plutôt qu'un test fragile (cf. SKILL-15/16).

1. **Le skill existe et prend un skill en argument.** `commands/improve-skill.md`
   existe et référence son argument `<name>` (usage) + lit le fichier skill cible.
   *Mutation* : retirer la lecture du skill cible → rouge.
2. **Améliorateur vierge sur deux entrées.** Le fichier réunit « agent
   neuf/vierge » **et** « rapport de run » (les deux angles morts). *Mutation* :
   retirer l'agent neuf, ou ne lui passer qu'une seule entrée → rouge.
3. **Le rubric pattern/n=1 est écrit.** Co-présence de `pattern` **et**
   `n=1`/`artefact`. *Mutation* : retirer le garde-fou n=1 → rouge.
4. **Propose un ticket, ne patche pas.** Co-présence : `proposition`/`propose` +
   `SKILL-`/`ticket` + une négation de hot-patch (`jamais`/`pas de hot-patch`/`ne
   ré-écrit pas`). *Mutation* : faire éditer le skill directement → rouge.

## Vérification

- `npm test -- coherence` (pipeline `/send`). Tests 1-4 rouges avant, verts après.
- ⚠️ **Environnement claude-config** : `npm install` préalable (worktrees hors arborescence).

**Dépend de** : rien de logique (s'invoque seul). ⚠️ **Vague après SKILL-18** : les
deux touchent `__tests__/commands-shape-coherence.test.js` (fichier partagé) → ne pas
lancer en parallèle, sous peine de conflit au `/send` (règle des vagues de
`/sdd-run-ticket`).
