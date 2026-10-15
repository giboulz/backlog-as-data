---
id: SKILL-173
title: mature : sortir l'historique caduc et les branches conditionnelles (spawn challenger, inventaire, gate d'ouverture)
type: ticket
status: maturing
priority: should
blockedBy: SKILL-171
---

# SKILL-173

## Problème

Même constat de coût que SKILL-170 (la relecture du contexte domine). `commands/mature.md`
pèse 64 Ko (`wc -c`). `/sdd-run-lot` l'invoque **une fois par lot** (pas par ticket),
mais il séjourne ensuite dans le contexte de toute la passe.

Fréquences sur les 234 passes `kind: spawn` de `~/sdd-metrics/challenges/**/*.json`
(constat du 2026-10-14) : `challengers` = 0 dans 139 passes (59 %), 1 dans 15, 2 dans
77, 3 dans 3 ; `mode: cross-repo` dans 16 (7 %) ; `floorApplied` dans 5 ; `lotSize`
moyen 1,5.

Texte candidat (tailles par titre `##`/`###`, `awk`) :

| Sous-section | Taille | Inutilisée dans |
|---|---|---|
| 5 › « Deux conventions héritées d'un skill d'orchestration désormais caduc (SKILL-99) » | 1,7 Ko | toujours (historique) |
| 5.5 › Spawn + Template figé du prompt challenger + Arbitrage | 6,8 Ko | 59 % (aucun challenger) |
| 5 › « Profondeur ≥ 2 — une section `## Inventaire` » | 2,5 Ko | fréquence à établir — `floorApplied` ne la mesure pas directement |
| 4 › « Régime (d) » + « Le ticket traitant » | 3,4 Ko | fréquence inconnue |

Restent dans le tronc : Dosage (il faut le calculer pour savoir qu'il vaut 0),
Barrière, Mesure (écrite même à 0 challenger).

## Décision

À trancher à la maturation ; orientation discutée le 2026-10-14 :

- sortir l'historique caduc (spec ou suppression) ;
- branches conditionnelles en fichiers d'étape, **sur le mécanisme livré par
  SKILL-171** (liste de fichiers émise par l'outil — ici le dosage — plutôt que par la
  prose ; le gabarit challenger se lit **après** le dosage et **avant** le spawn) ;
- **établir les deux fréquences inconnues avant de découper** leurs sous-sections ;
- 11 fichiers de `__tests__/` lisent `mature.md` (`grep -rl`, 2026-10-14) à repointer.

Gain attendu : ~8 à 11 Ko par passe (13–17 %), estimation à mesurer.

## Portée

_(à remplir)_

## Hors-scope

_(à remplir)_

## Tests

_(à remplir)_

## Vérification

_(à remplir)_
