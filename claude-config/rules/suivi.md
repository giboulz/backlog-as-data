---
paths:
  - "tools/suivi/**"
  - "commands/suivi.md"
---

# Règle — les pages de `/suivi` (famille)

Famille : les pages HTML que `tools/suivi/render.mjs` génère — la page d'un plan
(`tools/suivi/page.html`, règle d'écran `rules/page-plan-suivi.md`) et l'index des
plans (`tools/suivi/index.html`). Elles n'ont qu'un lecteur, le pilote du lot.

Le **pourquoi**, daté : `docs/revues/page-plan-suivi-2026-10-30/decisions.md`
(refonte de la page d'un plan, 2026-10-30). Ces principes ont été tirés de cette
page-là ; l'index n'a pas encore été relu.

## Principes de la famille

- **P2 — Une information, un seul endroit.** Chaque objet — commande à copier,
  geste humain, alerte, dérive — est affiché en entier à un seul endroit ; ailleurs,
  un renvoi court qui mène à lui (« ↑ », « ✋ à toi », une ancre, un libellé d'état
  cliquable). Le domicile d'un geste humain de tout le plan est « À toi » pour les
  trois premiers, le bas de page au-delà ; celui d'une dérive, le bandeau
  d'anomalie en tête.
  *Interdit :* deux boutons Copier pour une même commande ; un même texte de
  geste, d'alerte ou de dérive répété ; une ligne de renvoi répétée sur chaque
  carte.

- **P3 — Un journal se résume en une ligne ; le détail se déplie.** Le bandeau
  « plan modifié » tient en une ligne de résumé compté (« ↻ modifié le 30/10 ·
  +2 vagues · 13 voies · alertes +9 −15 »), avec « détail » et `/suivi --annuler`
  sur la même ligne. Le détail est replié par défaut, regroupé par voie, hauteur
  plafonnée. Le bandeau est neutre (bordure grise) et l'annulation discrète, sans
  bouton Copier. « Depuis le dernier point » se résume par transition (« 7 livrés
  · 2 abandonnés · 3 ouverts »), identifiants dépliables.
  *Interdit :* un journal déplié par défaut ; une ligne par champ modifié ;
  l'annulation cachée dans le replié ; l'annulation présentée comme une commande
  de lancement.

- **P4 — Une couleur, un sens ; le rouge ne sert qu'à ce qui est cassé.**
  Rouge = cassé ou faux (pull en échec, dérive, ticket en échec). Ambre = une
  décision à prendre (voie ou vague bloquée, alerte, page à régénérer). Vert
  désaturé = fait. Cyan = une voie tourne. Bleu = à lancer. Violet, avec ✋ et
  « à toi » = geste humain, qui est une tâche et pas une panne. Gris = attend,
  neutre. Les identifiants sont neutres (clair, gras). Un état n'est jamais porté
  par la couleur seule : toujours un symbole ou un libellé (○ ▶ ✓ ⏸ ⊘ ✋ ⚠).
  *Interdit :* le rouge sur un geste humain, une note ou une page simplement
  ancienne ; l'ambre sur la routine (« attend », un identifiant, le bandeau de
  modification) ; un état en couleur seule ; un symbole rendu en emoji coloré
  qui contredit sa couleur.

- **P5 — L'état de la page se dit, il ne se déduit pas.** L'en-tête porte une
  ligne d'état explicite, succès comme échec : « à jour avec main `<sha>` · pull
  OK », « pull en échec · état local `<sha>` », ou « état du pull inconnu » quand
  la donnée manque. Un seul SHA présenté comme l'état lu. L'heure de génération
  est visible (« généré à 13:54 (il y a 9 h) »), la date complète au survol. Plan
  actif au-delà d'une heure : « régénère avant de décider : `/suivi` ». Plan
  terminé : pas d'alerte de fraîcheur. Toute anomalie vient avec son remède, à
  copier quand c'est une commande.
  *Interdit :* un succès déduit d'une absence ; un âge en minutes au-delà d'une
  heure ; une anomalie sans remède.

- **P8 — La largeur sert, rien n'est caché, les repères suivent le défilement.**
  Au-delà de ~1500 px de large, deux colonnes : à gauche les anomalies,
  « Maintenant », le bandeau de modification et l'index des alertes ; à droite la
  frise. Cette colonne n'est collante que si elle tient entière dans l'écran ;
  sinon elle défile avec la page. Sous le seuil, et sur un plan terminé à toutes
  les tailles, une seule colonne pleine largeur. Grille des voies : une colonne
  sous ~720 px, deux jusqu'à ~1100 px, trois au-delà. Sections titrées (`h2`) ;
  ancre stable par vague et par voie ; une barre compacte collante quand
  l'en-tête sort (nom, compte, compteurs d'action, segments cliquables). Le fond
  couvre au moins la hauteur de l'écran.
  *Interdit :* un défilement interne qui cache du contenu actionnable ; un
  défilement horizontal ; une largeur fixe qui ignore l'écran ; une seconde
  colonne sans contenu ; une section sans titre.
