---
id: SKILL-225
title: /refonte-ecran sur un composant transversal (navigation, pied, cadre) : plusieurs pages, règle de famille
type: ticket
status: maturing
priority: should
---

# SKILL-225

## Problème

`/refonte-ecran` suppose un écran : une adresse, une règle d'écran. La passe `/refonte-ecran navigation` de whereismycard (2026-11-01 → 04) a porté sur un composant présent sur toutes les pages, et a dû s'écarter du skill, à la question d'entrée et ensuite :

- **Plusieurs adresses** : une configuration de captures par page (visiteur et connecté), alors que le skill n'en prévoit qu'une.
- **Règle de fin au niveau famille** : les `paths:` visent le composant (`app/*/layout.tsx`, `components/layout/**`), pas une page. Le skill écrit `<EMPLACEMENT_REGLES>/<ECRAN>.md` comme règle d'écran.
- **Maquette** : elle doit montrer le composant sur plus de vingt pages (listes, pages filles, perso), et jouer le défilement réel, sinon les relecteurs jugent des états fixes.
- **Mesures** : le script de captures ne convient pas (capture du cadre, plusieurs lecteurs, langues, états) ; un script d'appoint a été écrit à chaque phase. Les seuils du composant se décident à la langue la plus longue et aux bords de palier, pas aux écrans de référence seuls.
- **Relecture d'un composant existant** : deux principes actés reposaient sur une hypothèse que le code démentait (menu du compte, onglets de la liste d'achats). Ouvrir les composants visés avant la phase 2 aurait évité ces reprises.

Trace de cette passe : `design-preview/revues/navigation-2026-11-01/` dans whereismycard (`decisions.md`, `parametres.md`, `configs/`). Voir aussi SKILL-223 (captures connectées dans le navigateur de l'utilisateur).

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
