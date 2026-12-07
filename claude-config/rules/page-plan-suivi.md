---
paths:
  - "tools/suivi/page.html"
  - "docs/maquettes/page-plan-suivi/**"
---

# Règle — la page d'un plan `/suivi`

Écran : la page HTML d'un plan, générée par `tools/suivi/render.mjs` dans le
gabarit `tools/suivi/page.html`. Un seul lecteur, qui pilote un lot de sessions
et ouvre la page plusieurs fois par jour pour décider de la suite.

Elle porte le **quoi**, vivant. Le **pourquoi**, daté, vit dans le registre de la
refonte du 2026-10-30 : `docs/revues/page-plan-suivi-2026-10-30/decisions.md`. La
maquette de référence : `docs/maquettes/page-plan-suivi/page-plan-suivi.html`.

Les principes de la famille `/suivi` (page d'un plan et index des plans) vivent
dans `rules/suivi.md` et s'appliquent ici ; ils sont cités, pas recopiés.

## Principes de l'écran

- **P1 — La page répond d'abord à « que dois-je faire maintenant ? ».** Sous
  l'en-tête, un seul bloc « Maintenant », trois groupes toujours dans cet ordre :
  **À toi** (gestes humains, avec ce qu'ils débloquent ; jusqu'à trois gestes
  « de tout le plan » en clair, puis « + N autres ↓ »), **À lancer** (les voies
  lançables avec leur commande, celles qui débloquent une vague suivante
  d'abord, et rien d'autre), **En cours** (une ligne par voie : ses tickets, puis
  sa session). Le bloc est toujours présent ; un groupe vide dit pourquoi
  (« Rien à lancer : V5-a bloquée par une dérive ↑ »). Au-dessus de
  « Maintenant », seulement l'en-tête et les anomalies d'état du dépôt (pull en
  échec, sans états, dérives). Plan terminé : « Maintenant » devient le bandeau
  « ✓ Plan terminé · reste … ».
  *Interdit :* un bloc de contexte entre l'en-tête et « Maintenant » ; un geste
  humain **à faire** seulement en bas de page ; une voie non lançable dans « À
  lancer » ; un groupe qui disparaît sans rien dire.

- **P6 — Ce qui est fini se tasse, mais reste trouvable.** Chaque vague faite
  tient en une ligne (« V3 ✓ titre · 6 tickets »), `<details>` natif qui déplie
  sa vague seule ; un bouton « tout déplier / tout replier » au-dessus. Une
  ancre vers une vague faite (frise, alerte, compteur) ouvre cette vague. Les
  tickets d'une vague repliée restent dans le DOM, trouvables par Ctrl+F. Les
  étapes d'une voie faite et les gestes qui la nomment sont repliés dans sa carte.
  Dépliées, les voies prennent la même grille que les vagues actives. Ce qui est
  déplié survit à la régénération (stockage local, par plan).
  *Interdit :* une carte par vague faite ; un mur de puces de tickets faits ; un
  ticket invisible à la recherche ; un dépliage tout-ou-rien seul.

- **P7 — Un chiffre ou un libellé ne ment jamais.**
  - Le grand compteur dit « 13 / 14 tickets livrés dans les vagues », sans
    pourcentage ; dessous, le reste du sujet par statut (« hors vagues : 4 à
    maturer · 1 parqué », « à maturer avant placement : 2 », « en attente : 1 »),
    sans les tickets livrés ni abandonnés, sans le verbe « à faire ». Un mot
    d'état suit le titre : « actif », « terminé », « terminé · reste hors
    vagues » ; un plan qui a des tickets à maturer avant placement n'est pas
    « terminé ».
  - L'état d'une vague ouverte dit ce qu'on peut y faire : ▶ en cours (une voie
    tourne) > ○ à lancer > ✋ à toi > ⊘ bloquée (rien de faisable, une voie
    bloquée, raison au survol). « ⏸ attend » est réservé à l'attente d'une autre
    vague. La frise porte le même état, par le même symbole. Une voie bridée
    par la limite de 3 voies actives n'est pas bloquée : « ○ en attente », sa
    vague reste ouverte, sa carte dit sa raison.
  - Pas d'identifiant tronqué en un autre : une étiquette de frise trop étroite est
    omise (jamais celle d'une vague non faite ni de la dernière), une commande se
    replie à la ligne.
  - Un texte qui nomme un ticket clos (livré ou abandonné) est marqué à revoir.
  - Une session dont le nom cite des tickets étrangers à sa voie est marquée « à
    vérifier ».
  - L'ordre d'exécution est dit quand il diffère de la numérotation ; « attend »
    ne cite que les prérequis directs non faits ; la raison d'un blocage est
    rangée sous la vague bloquée.
  - Un geste déclaré fait sort de « À toi » et vit, replié, dans « Gestes
    faits ».
  *Interdit :* un pourcentage qui ignore le restant ou contredit la fraction ;
  une vague « ouverte » quand rien n'y est faisable ; une troncature qui produit
  un autre identifiant ; une alerte périmée affichée comme active.

- **P9 — Le temps se dit en durées, jamais en calendrier ; rien n'est inventé.**
  Une voie en cours dit depuis quand (« ▶ en cours · 2 j »), en ambre au-delà
  d'un seuil ; une vague en cours porte une jauge de 4 px à sa fraction, piste
  visible ; une vague faite dit quand elle s'est terminée. Tout cela seulement si
  les données le portent. Aucun champ affiché sans valeur dans les données : un
  champ vide ne s'affiche pas (ni « — » ni « None »). Pas d'axe calendaire, de
  filtres, de tris, de tableau à colonnes ni d'étiquettes de catégorie.
  *Interdit :* « en cours » sans durée quand la donnée existe ; une durée ou une
  date inventée ; une frise datée ; un contrôle repris d'un autre outil sans
  décision derrière.

- **P10 — Une alerte demande une action ; le reste se consulte.** Une alerte est
  **active** si sa voie n'est pas faite et qu'aucun ticket qu'elle nomme n'est
  clos ; sinon elle est **historique**. Dans une carte de vague, les actives en
  clair (accroche en gras, puis le détail), l'historique replié derrière « ▸ N
  alertes sur du travail fait ». Index des alertes : en grand écran, les actives
  puis l'historique replié ; en portable et demi, un index compact replié sous
  « Maintenant » ; sur un plan terminé, entièrement replié. Un libellé d'index
  mène à la voie, quand l'alerte en a une, et ne répète jamais son identifiant ;
  une alerte sans voie de nature `alerte` vit dans l'index. Les actives `haute`
  d'abord. Les règles du plan (nature `regle`, explicite ou déduite d'une
  alerte sans voie) sont neutres et repliées en bas. Sections du bas dans cet
  ordre : gestes humains (au-delà des trois de « À toi ») → gestes faits → en
  attente → à maturer avant placement → hors vagues → règles. Hors vagues : des
  puces, ou une liste quand une entrée dépasse ~30 caractères.
  *Interdit :* une règle présentée comme alerte ; l'historique au même poids que
  les actives ; un ordre arbitraire des sections ; deux formes pour un même
  ticket.

## Principes de la famille qui s'appliquent

P2 (vit dans `rules/suivi.md`) · P3 (vit dans `rules/suivi.md`) · P4 (vit dans
`rules/suivi.md`) · P5 (vit dans `rules/suivi.md`) · P8 (vit dans
`rules/suivi.md`).

## Décisions en vigueur

- **En-tête.** Fil d'Ariane « ← index des plans » au-dessus du titre. Sous la
  ligne d'état, une ligne de compteurs « ✋ à toi · ○ à lancer · ▶ en cours ·
  ⊘ bloquée · ⏸ attendent · ⚠ alertes », chacun lien vers sa section ; à 0, gris ;
  « ⊘ bloquée » coloré seulement au-dessus de 0. Ces compteurs font office de
  légende en tête ; la légende complète reste en pied de page.
- **Dérives.** Dans le bandeau d'anomalie en tête, rouge, avec ce qu'elles
  bloquent ; pas de section « Dérives » en bas. La carte d'une voie bloquée dit
  sa raison et renvoie au bandeau.
- **Voies dans leur vague.** Carte compacte : identifiant, titre, libellé d'état
  (lien vers sa ligne de « Maintenant » quand elle y est), tickets, « → débloque
  Vn », fichiers repliés. Pas de ligne « ↑ commande dans Maintenant ».
- **Tickets.** Lien `vscode://file/<racine>/<fichier>` (`file` de
  `backlog.json`) ; sans l'un des deux, pas de lien.
- **Copie.** Le bouton Copier affiche « Copié ✓ » ; la ligne copiée est atténuée et
  porte « copiée à HH:MM » (stockage local du navigateur, effacé à la génération
  suivante ; libellé « copiée », jamais « lancée »), y compris pour les commandes
  d'un geste humain.
- **Typographie.** Cinq tailles (12 / 13 / 15 / 20 / 32 px), plancher à 12 px ;
  police à chasse fixe réservée aux identifiants, commandes et SHA ; polices
  système seulement.
- **Vague courante.** Son point sur la ligne de vie est plus gros, cerclé de la
  couleur de son état.

## Acquis à protéger

- « Maintenant » dans le premier écran, à environ 210 px du haut, avec les
  commandes à copier. Garde-fou : tout nouveau bloc de contexte va sous la frise
  ou dans un repli, jamais entre l'en-tête et « Maintenant ».
- « À toi » distinct (violet, ✋) ; « → débloque Vn » comme critère de lancement ;
  « Rien à lancer : … » qui explique le vide.
- Le Copier fiable et sa trace « copiée à ».
- « Depuis le dernier point », la fraîcheur, l'état du pull et sa reprise.
- La frise par vagues, sans dates, proportionnelle aux tickets.
- La barre collante ; une seule colonne propre en 960 px, sans défilement
  horizontal.
- Un état par élément, dit par une forme et une couleur.
