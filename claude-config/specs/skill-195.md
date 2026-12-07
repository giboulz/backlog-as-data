---
id: SKILL-195
title: sdd-run-lot : décomposer puis réduire la mise en route d'un lot (≈ 10 M tokens avant le premier implémenteur)
type: ticket
status: wont
priority: should
kind: feature
---

# SKILL-195

## Caducité — `wont`, arbitrage de l'utilisateur du 2026-11-16

Ticket caduc : sa prémisse est démentie par la décomposition faite à sa maturation
(2026-10-24, lots whereismycard depuis le 15/10, 86 sessions avec lancement
d'implémenteur). Les ≈ 10 M avant le premier implémenteur ne sont pas un coût de
mécanique du lot : c'est surtout la maturation, un travail qui se fait de toute façon.

| Phase avant le 1er implémenteur (dernier `Skill` invoqué) | Tokens relus, médiane | Tours |
|---|---|---|
| `/mature` dans le lot | 4,8 M | 26 |
| `/send` de la maturation | 2,1 M | 8 |
| `/sdd-run-ticket` jusqu'au lancement | 0,8 M | 3 |
| `/sdd-run-lot` lui-même | 0,3 M | 3 |

Moyen de constat : dans chaque transcript de session `/sdd-run-lot`
(`~/.claude/projects/D--whereismycard*/<session>.jsonl`), sommer
`cache_read_input_tokens + cache_creation_input_tokens + input_tokens` des messages
`assistant` dédoublonnés par `message.id`, en attribuant chaque tour au dernier outil
`Skill` invoqué, jusqu'au premier `Agent` dont `subagent_type` commence par `sdd-impl`.

Le vrai poste fixe découvert en chemin est ailleurs : **chaque session démarre à
≈ 110 k tokens** de contexte avant tout travail (médiane sur 90 sessions de lot,
108 à 114 k ; `usage` du premier message `assistant`). Ce socle est composé des
schémas d'outils intégrés (≈ 133 Ko), du prompt système (≈ 33 Ko), des noms d'outils
différés des connecteurs (≈ 32 Ko), du `MEMORY.md` du projet (≈ 22 Ko), de la liste
des skills (≈ 23,5 Ko), des deux `CLAUDE.md` et du texte du skill invoqué. Il relève
d'un autre ticket, à ouvrir avec ce constat dès le départ : une bonne part s'y règle
par une voie humaine (connecteurs, mémoire), pas dans un fichier versionné.

Le constat d'origine est conservé ci-dessous tel qu'il a été écrit : il est faux sur
la cause, pas sur les chiffres par rang.

## Problème

Sur les 330 cycles `whereismycard` d'octobre 2026 (`~/sdd-metrics/cycles/2026-10/`),
le coût de l'orchestrateur se décompose, en `cacheRead` médian, en **avant le spawn de
l'implémenteur** (`tokensAtSpawn` − fin du cycle précédent) et **conduite**
(`tokens` − `tokensAtSpawn`) :

| Rang du cycle dans la session | n | Avant spawn | Conduite |
|---|---|---|---|
| 1 | 166 | **9,9 M** | 4,5 M |
| 2 | 78 | 2,5 M | 5,5 M |
| 3 | 42 | 2,4 M | 7,2 M |
| 4+ | 44 | 2,6 M | 7,1 M |

La mise en route du premier ticket (≈ 10 M) est le plus gros poste fixe de
l'orchestrateur. Il fait le plancher des petits tickets : DECK-PAGE-143 (14 lignes
livrées), 136/137 (14), 139 (58), 133 (22) ont coûté chacun 12 à 27 M tokens et 20 à
70 minutes. Ce qui le compose n'est pas mesuré — vraisemblablement le chargement des
skills (`sdd-run-lot.md` 26 Ko, `sdd-run-ticket.md` 116 Ko, `/mature`), la maturation
et le `/send` de l'Étape 1–2, le preflight —, mais rien ne le montre aujourd'hui.

⚠️ Ce constat **ne plaide pas** pour des lots plus courts : un ticket de plus dans un
lot coûte ≈ +2,7 M de conduite, un lot de plus ≈ +10 M de mise en route.

## Décision

Deux temps, à trancher à la maturation :

1. **Décomposer** la mise en route d'un lot par étape (Étape 0 à l'Étape 3 de
   `/sdd-run-lot`) sur des transcripts réels, pour savoir où vont les ≈ 10 M.
2. **Réduire** le ou les postes dominants ainsi identifiés.

Le 2 ne se prescrit pas avant le 1. Ne pas rejouer ce qui est déjà écarté par écrit :
compresser à nouveau `sdd-run-ticket.md` (SKILL-27, SKILL-54, SKILL-170/172 — le
fichier est pourtant passé de 53 Ko en juillet à 116 Ko), et invoquer chaque maillon
autrement que par l'outil `Skill` (SKILL-153, coût assumé).

## Portée

_(à remplir)_

## Hors-scope

_(à remplir)_

## Tests

_(à remplir)_

## Vérification

_(à remplir)_
