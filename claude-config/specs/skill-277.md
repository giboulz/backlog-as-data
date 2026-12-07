---
id: SKILL-277
title: cloture : sans worktree propre, le volet 2 et les fichiers ignorés informent sans bloquer
type: ticket
status: maturing
priority: should
kind: bug
---

# SKILL-277

Ticket traitant de l'escalade `E1 (finding 1)` de SKILL-275
(`specs/skill-275.md`, § Escalades (D10)), tranchée par l'utilisateur le
2026-12-04 : option (a).

## Symptôme

Relevé par la revue de SKILL-275 (finding 1, bloquant), sur le texte livré de
`commands/cloture.md`, Condition 2 du § Archivage (repère :
`grep -n "ne joue pas ce contrôle" commands/cloture.md`). Une voie lancée par
`/go <voie> copie` n'a pas de worktree propre : elle travaille dans celui de
la conversation du plan. Son `/cloture` joue pourtant le volet 2 (dépôt sale
ou en avance sur `main`) et le contrôle des fichiers ignorés (`lost`) sur
`REPO = git rev-parse --show-toplevel`, c'est-à-dire ce worktree-là. Il n'est
pas partagé (`tools/cloture/cloture.mjs`, verbe `roots` : `shared: false`).
Dès que la conversation du plan a un fichier non commité, un commit en avance
ou un fichier ignoré propre, la voie refuse d'archiver.

## Cause racine

Ces deux contrôles supposent que la session possède `REPO` : leur motif est
« Ce contrôle ne vise que le **worktree** de la session » et « Pourquoi ces
blocages (1) : l'archivage nettoie le worktree de la session ». Une session
sans `worktreePath` n'emporte aucun dossier à l'archivage (SKILL-273,
constat 5). Le motif ne vaut pas pour elle. Diagnostic de méthode, écrit dans
l'escalade de SKILL-275 : contrôle 3.

## Correction attendue

Quand la session courante n'a pas de `worktreePath` (fiche `get_session` sur
`"self"`, déjà lue pour la puce « sessions annexes »), les lignes du volet 2
et du contrôle des fichiers ignorés qui portent sur `REPO` sont traitées comme
celles d'un checkout **partagé** : présentées « à vérifier » dans le récap,
**non bloquantes**. Avec un `worktreePath`, rien ne change.

## Portée

_(à remplir)_

## Tests

_(à remplir)_

## Vérification

_(à remplir)_
