---
id: SKILL-255
title: hook Bash : refuser l'écriture d'un fichier par heredoc, node -e ou redirection
type: ticket
status: maturing
priority: should
---

# SKILL-255

## Problème

Ouvert par `/reflect` le 2026-11-23. La règle « prose, code et spec s'écrivent
par Write/Edit, jamais par le shell » vit en mémoire durable
(`memory/feedback_ecriture_par_write_edit.md`) et dans le mode d'emploi des
implémenteurs ; elle est violée quand même, par l'orchestrateur comme par les
sous-agents, y compris règle chargée en contexte. Dégâts constatés : fichiers
commités amputés (substitution de commande du shell), encodage corrompu,
commandes bloquées sur l'entrée standard. Une règle de plus ne tiendra pas
mieux : la sortie est un refus par l'outil.

Candidats porteurs : `candidate-fichier-assemble-en-shell-malgre-la-regle`
(n=11), `candidate_heredoc_node_bash_tool` (n=4),
`candidate_bash_heredoc_long_texte_francais` (n=3),
`candidate_impl_python_cp1252_windows` (n=2), et cinq candidats à n=1.

## Décision

_(à remplir)_

## Portée

_(à remplir)_

## Hors-scope

_(à remplir)_

## Tests

_(à remplir)_

## Vérification

_(à remplir)_
