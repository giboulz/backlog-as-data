---
id: SKILL-05
title: CLAUDE.md global : doctrine backlog-as-data + regle de propriete SKILL-NN sur une surface toujours chargee
type: ticket
status: shipped
priority: must
exec:
  model: opus
  effort: think-hard
  review: deep
  matured: 2026-07-21
---

# SKILL-05 — Le `CLAUDE.md` global ment, deux fois

## Pourquoi c'est prioritaire

`~/.claude/CLAUDE.md` est le **seul fichier systématiquement chargé** dans chaque
session, sur chaque projet. Deux audits indépendants du 2026-07-21 l'ont trouvé
faux, sur deux sujets différents. Un défaut y coûte plus cher que partout ailleurs :
il s'applique par défaut, partout, avant que quiconque ait lu quoi que ce soit.

## Défaut 1 — Il prescrit le geste que le backlog-as-data interdit

Lignes ~14, ~21, ~23 :

> Chaque projet a un fichier `backlog.md` à la racine. […] **Done** — implémenté
> (déplacer les items au fur et à mesure) […] Le tenir à jour après chaque
> implémentation.

Trois choses fausses :

- l'**emplacement** : le fichier est en `specs/backlog.md`, pas à la racine ;
- la **nature** : c'est une **vue générée**, verrouillée par un sentinel
  « NE PAS ÉDITER À LA MAIN » ;
- le **geste** : « déplacer les items » est exactement ce que le système interdit.
  Le statut est un **champ** du frontmatter, muté par le CLI.

`whereismycard/CLAUDE.md` dit l'inverse, et le skill `/backlog` aussi. Mais un
projet dont le `CLAUDE.md` local ne redit pas la règle hérite du global.

**Scénario** : un agent ouvre ou crée `backlog.md` à la racine et y déplace un item
en « Done ». Soit il crée un backlog fantôme que `/admin/planning` ne lira jamais,
soit il écrase la vue générée — que le prochain `snapshot` effacera en silence.

## Défaut 2 — La règle de propriété `SKILL-NN` n'y est pas

[[SKILL-01]] a posé que le critère est **où vit l'artefact** : `lib/backlog/` →
whereismycard (`INFRA-NN`), `commands/*.md` → `claude-config` (`SKILL-NN`).

Cette règle ne vit que dans sa propre spec et dans un pointeur en tête de
`commands/sdd-run-ticket.md` — lu **uniquement** quand ce skill s'exécute. Le
`CLAUDE.md` global, lui, ne dit rien de `claude-config` ni de `SKILL-NN` ; sa
section « Identifiants de tickets » n'énonce que « `SCOPE` = préfixe du module ».

**Scénario** : une session à qui on demande « modifie `/send` pour X » lit le global,
n'y trouve rien, et ouvre un `INFRA-NN` dans whereismycard pour un livrable qui vit
dans `~/.claude/commands/`. C'est le **« ticket sans domicile »** que SKILL-01
décrit dans son § Problème et prétend empêcher — reproduit à l'identique.

> **Leçon générale à inscrire** : une décision qui n'est pas sur une surface
> toujours chargée n'est pas une décision, c'est une note.

## Décisions

### D1 — Réécrire la section « Backlog »

Remplacer la description « fichier racine + MoSCoW déplacé à la main » par la
réalité :

- source de vérité = **frontmatter** des `specs/*.md` (`type: ticket`) ;
- `specs/backlog.md` et `backlog.json` = **artefacts générés**, jamais édités ;
- muter **exclusivement** via l'outil (`node ~/.claude/tools/backlog/backlog.mjs …`
  ou le skill `/backlog`) ;
- les statuts (`parked · maturing · todo · wip · merged · shipped · wont`) sont des
  **champs**, et la moitié-arrière du cycle est posée par les hooks.

⚠️ **Rester générique.** Ce fichier s'applique à tous les projets, y compris ceux
qui n'ont **pas** adopté le backlog. Formuler « sur un projet doté d'un
`backlog.json` / `specs/` » plutôt que d'imposer le système partout. Un projet sans
backlog ne doit pas se voir prescrire un outil qu'il n'a pas.

### D2 — Ajouter la règle de propriété à « Identifiants de tickets »

Y inscrire, en quelques lignes :

| Artefact | Repo | Scope |
|---|---|---|
| Code du projet | le repo du projet | scope du module |
| Skills globaux (`~/.claude/commands/*.md`), `CLAUDE.md` global, config de `~/.claude` | `claude-config` | `SKILL-NN` |

Avec le critère explicite : **où vit l'artefact**, pas qui l'écrit ni qui s'en sert.
Et la conséquence opérationnelle : un ticket dont le livrable est un skill global
s'ouvre dans `~/.claude` (`node tools/backlog/backlog.mjs new SKILL-NN …`), pas dans
le repo depuis lequel on travaille.

### D3 — Ne pas toucher au reste

⚠️ Ce fichier porte aussi les règles de test non négociables, la doctrine des
migrations Drizzle et le workflow SDD. **Ne rien y changer d'autre.** Le ticket
corrige deux sections, il ne refond pas le fichier.

⚠️ **Il existe une modification non commitée en cours** sur ce fichier (suppression
d'une règle « Fichier > 800 lignes à découper »), d'origine inconnue et antérieure à
ce ticket. **Ne pas la valider ni l'annuler** : la signaler dans le rapport final et
laisser l'utilisateur trancher. Ne travailler que sur les deux sections visées.

## Vérification

Pas de test automatisé possible (prose d'instruction, et le test de forme de
[[SKILL-03]] ne scanne que `commands/`).

Vérification manuelle, à tracer dans le rapport :

1. Aucune occurrence résiduelle de « `backlog.md` à la racine » ni de l'instruction
   de déplacer des items à la main.
2. `SKILL-NN` et le critère de propriété apparaissent dans la section des
   identifiants de tickets.
3. Le reste du fichier est **inchangé** — le vérifier par `git diff`, section par
   section, et le dire explicitement.

## Hors périmètre

- `whereismycard/commands.md`, qui ment sur d'autres points : c'est `INFRA-35`
  **là-bas** (règle de propriété : l'artefact vit dans whereismycard).
- Toute extension du test de forme à `CLAUDE.md` : à envisager seulement si un
  second défaut y apparaît. Un test sur de la prose doctrinale est presque toujours
  vacant.
