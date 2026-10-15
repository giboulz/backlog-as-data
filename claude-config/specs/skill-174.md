---
id: SKILL-174
title: mature : séparer le quoi du pourquoi (récap, sonde, gate de fermeture)
type: ticket
status: maturing
priority: could
blockedBy: SKILL-172, SKILL-173
---

# SKILL-174

## Problème

Après SKILL-173, les plus gros blocs de `commands/mature.md` servent à chaque passe :
`## Récap avant effets de bord` (10,4 Ko), `### Sonde d'origine et de profondeur`
(7,6 Ko), `## Étape 4 — Gate de fermeture` hors sous-sections (5,0 Ko) — tailles
`awk` par titre, 2026-10-14. Comme pour `sdd-run-ticket` (SKILL-172), règle et
justification y sont entremêlées.

## Décision

À trancher à la maturation ; orientation discutée le 2026-10-14 :

- même méthode que SKILL-172, dont ce ticket attend le retour d'expérience ;
- **le récap est une barrière de confirmation** et porte déjà deux candidats mémoire
  (« récap-barrière inobservable en un tour », « récap défaut oui traité comme
  bloquant ») : y toucher en dernier, et tout passage qui y est coupé doit montrer
  qu'il ne change pas le comportement de confirmation ;
- gain non chiffré tant que l'inventaire des passages « pourquoi » n'est pas fait.

## Portée

_(à remplir)_

## Hors-scope

_(à remplir)_

## Tests

_(à remplir)_

## Vérification

_(à remplir)_
