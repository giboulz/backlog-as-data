---
id: SKILL-135
title: Borner la sortie de l orchestrateur aux frontieres de gate : le tour ne se clot pas sur une intention
type: ticket
status: maturing
priority: should
---

# SKILL-135

## Problème

L'orchestrateur annonce l'action suivante — « je lance l'agrégation puis le
correcteur » — puis **termine son tour** au lieu de l'exécuter. Phrase déclarative, au
futur proche, **aucun point d'interrogation, aucun gabarit de récap impliqué** : ce
n'est pas le défaut de [SKILL-134](skill-134.md), et le traitement de SKILL-134 ne le
couvre pas.

**Occurrence constatée** — session `8b0faa77` (whereismycard, worktree
`cast-rate-bands-comparison-0a34ef`, branche `claude/perf-cpu-09-mature-send-sdd-4fbb1d`),
gate de PERF-CPU-14 :

```
19:08:51  [assistant]   registre dense : R = 11, le bloquant cité, sa conséquence
                        « Je lance l'agrégation puis le correcteur. »   ← fin du tour
19:15:45  [utilisateur] « pourquoi tu t'arrete ? note la friction »
19:15:50  [assistant]   « j'ai annoncé l'action et rendu la main au lieu de
                          l'exécuter. Deuxième fois aujourd'hui. »
```

Sept minutes perdues, et l'appel `Agent` d'agrégation part à 19:16:01 — après relance
humaine. Le candidat écrit dans la foulée
(`memory/candidates/candidate_announce_then_yield_instead_of_executing.md`) porte les
**deux** occurrences du jour ; un candidat antérieur,
`candidate-rend-la-main-apres-avoir-annonce-la-suite`, porte la même friction sur une
autre session.

**Ce que les remèdes déjà tentés ne font pas.** Le `CLAUDE.md` global le prescrit
déjà — « Challenger, oui — mais EN AMONT. Une fois qu'on est d'accord sur la suite
d'actions, on l'exécute précisément » — et il était chargé dans les deux occurrences.
Une mémoire durable est de la même classe : `candidate-relecteurs-serialises` (n=4,
dont deux récidives **avec le candidat chargé au `MEMORY.md` du projet**) a établi
qu'« une mémoire qui décrit le défaut ne le prévient pas : elle n'agit qu'à la
relecture, jamais au moment d'émettre ». Ni règle de plus, ni mémoire de plus.

**Le mécanisme, constaté dans le skill.** À cette frontière, `commands/sdd-run-ticket.md`
ne dit pas ce que l'orchestrateur **rend à l'utilisateur** : l'Étape 6.4 (l. 854)
prescrit deux commandes `git` et un contrôle de recevabilité `TOTAL:` ; l'Étape 6.4.5
(l. 883) prescrit de lire `steps/review-deep.md` et de recopier le bloc
`<!-- APPEL:aggregator -->`. **Aucune des deux ne prescrit de compte rendu narratif** —
le bloc dense de 19:08:51 est une sortie que l'agent a composée de lui-même, dans un
vide, et c'est cette composition qui a consommé le tour. Le candidat le formule ainsi :
« la rédaction du compte rendu se substitue à l'action qu'il annonce ».

Corollaire qui généralise : les étapes qui ont un **garde-fou constatable** (6.4 :
`git status` + `rev-parse` + `TOTAL:`) prescrivent aussi **leur sortie**. Celles qui
n'en ont pas laissent l'agent composer — et la prose close le tour.

Trois clauses proposées, à arbitrer à la maturation :

1. **L'étape nomme ce qu'elle rend, et c'est un état, pas un récit.** 6.4 et 6.4.5
   gagnent une ligne de sortie fermée (`R = <n> · worktree intact · HEAD <sha>`). Tout
   ce qui est narratif — contenu des findings, conséquences — appartient au registre
   de l'**Étape 6.6**, qui existe déjà pour ça et vient *après* le correcteur. Retire
   l'occasion à l'endroit exact où le défaut tire.
2. **Le tour ne se clôt pas sur une intention.** Clause de forme nommant le signal que
   le candidat a isolé : une étape de gate ne se termine jamais par une phrase au futur
   proche (« je lance… », « j'enchaîne… ») ; si la phrase est vraie, l'appel part dans
   le **même** message. ⚠️ Seule, cette clause est de la classe qui a déjà échoué — elle
   ne vaut que **portée par la clause 1**.
3. **Rendre le défaut constatable après coup.** Il ne laisse aucune trace dans les
   artefacts du cycle — même angle mort que `candidate-relecteurs-serialises`, « une
   gate qui ne coûte que du mur ne laisse pas de trace ». Mais il en laisse une dans le
   transcript : **un message assistant sans appel d'outil, suivi d'un message
   utilisateur réel, à une frontière d'étape**. Minable par `/improve-skill` (SKILL-19).
   Ça ne prévient rien — ça mesure, et sans mesure on ne saura pas si 1 et 2 marchent.

⚠️ Aucune des trois n'est un garde-fou mécanique : le harnais ne peut pas refuser un
tour qui se termine. La 1 est structurelle (retire l'occasion), la 2 déclarative, la 3
instrumentale. C'est ce que cette surface permet, et le dire fait partie du ticket.

⛔ À ne pas confondre avec le défaut **inverse** — agir sans aval. La frontière est
l'arbitrage : s'il y en a un à rendre, on s'arrête ; s'il n'y en a pas et que l'aval
est donné, on exécute.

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
