---
id: SKILL-232
title: cloture : reconnaître les tâches déplacées en arrière-plan, et ne plus bloquer sur une orpheline sans id
type: ticket
status: maturing
priority: must
kind: bug
---

# SKILL-232

## Symptôme

Ticket traitant des deux escalades E1 de [SKILL-229](skill-229.md) (§ Escalades (D10), findings 1
et 3 de la gate du 2026-11-09). Les preuves, transcripts et commandes de constat y sont écrits.

1. **L'orpheline réelle n'est pas reconnue.** Une commande Bash lancée au premier plan, que le
   harnais déplace en arrière-plan après 180 s, n'a pas `run_in_background` et son résultat dit
   « Command was moved to the background (ID: <id>) after running for 180s ». C'est la forme des
   tâches restées ouvertes dans 3 des 4 échecs de `/cloture` des 2026-11-08 et 09 ;
   `openBackgroundTaskIds` y rend `[]`, `/cloture` ne sort pas `kept-orphan`, et l'app refuse
   l'archivage.
2. **Une tâche `Agent` d'arrière-plan d'un sous-agent bloque l'archivage sans fin.** Aucune
   notification ne la ferme dans un transcript de sous-agent ; son résultat ne porte pas d'id de
   tâche ; la ligne sort `kept-orphan` avec `tasks: []`, et le § Archivage bloque pour toujours.

## Cause racine

`openBackgroundTasks` (`tools/cloture/cloture.mjs`) ne reconnaît une tâche lancée que par
`input.run_in_background === true`, et le motif d'id ne lit que « Command running in background
with ID: ». La maturation de SKILL-229 n'a constaté qu'une forme de lancement (diagnostic 3). Et
SKILL-229 Portée 2 a fait de toute tâche ouverte, même sans id lisible, un `kept-orphan` bloquant.

## Correction attendue

Arbitrages de l'utilisateur, 2026-11-15 (fermeture des escalades de SKILL-229) :

- **Finding 1 → (a)** : les deux formes de lancement sont reconnues dans `openBackgroundTasks`
  elle-même — `run_in_background: true`, **ou** un résultat « Command was moved to the background
  (ID: <id>) » — avec un second motif d'id. Une seule définition de « tâche ouverte » pour
  `kept-running`, `kept-orphan` et le verbe `tasks` (consommé par SKILL-228). Bandeau sur D2 de
  SKILL-197.
- **Finding 3 → (c)** : une orpheline sans aucun id lisible ne bloque pas l'archivage ; `detail`
  la nomme. Le filet reste l'app, qui refuse `archive_session` tant qu'un agent enfant travaille,
  refus que `/cloture` relaie déjà.

## Portée

_(à remplir)_

## Tests

_(à remplir)_

## Vérification

_(à remplir)_
