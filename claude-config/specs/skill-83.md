---
id: SKILL-83
title: Generaliser le bandeau SKILL-72 aux 13 citations de chemins morts dans des specs livrees
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-28
---

# SKILL-83

> Ouvert le 2026-08-27. Dette relevée pendant le cycle de [[SKILL-73]] et consignée
> dans son § « Dette signalée ». C'est le plus consistant des trois sujets remontés
> par ce cycle : celui que la liste d'exemptions masque aujourd'hui.

## Symptôme

La politique de [[SKILL-72]] exige **deux choses ensemble** : un chemin cité dans une
spec **livrée** ne se réécrit pas (il désigne l'état du dépôt à sa date), **et** la
section qui le cite porte un bandeau ou un renvoi qui l'explique. L'arbitrage
d'origine était explicite : « issue 2 **plus** le bandeau complété — les deux
ensemble, pas l'une ou l'autre ».

SKILL-72 n'a appliqué le second volet qu'à **un seul fichier**, `specs/skill-62.md`,
qui était son objet. La reprise de la gate de SKILL-73 a révélé **13 citations**
d'anciens chemins dans des specs livrées qui n'ont jamais reçu de bandeau ni de
renvoi :

`specs/skill-03.md` · `specs/skill-07.md` · `specs/skill-10.md` (2 sites) ·
`specs/skill-46.md` (3 sites) · `specs/skill-54.md` · `specs/skill-57.md` (3 sites)
· `specs/skill-65.md` (2 sites)

Elles sont aujourd'hui couvertes par des **exemptions motivées** dans la table du
contrôle de SKILL-73 — donc la suite est verte. C'est précisément le problème : la
liste d'exemptions les rend invisibles au contrôle **sans** les rendre lisibles au
lecteur. Un humain qui ouvre `specs/skill-54.md` § E1 et suit le chemin cité ne
trouve rien, et rien ne lui dit pourquoi.

⚠️ Le compte de 13 vient de la reprise de SKILL-73 et **n'a pas été re-mesuré
depuis**. Le re-mesurer à l'outil avant de commencer, plutôt que de faire confiance
à ce tableau.

## Cause racine

Le § Portée de SKILL-72 bornait le geste à `specs/skill-62.md` — le fichier de son
escalade d'origine. La politique, elle, est générale. L'écart entre la portée d'un
ticket et la généralité de la règle qu'il pose n'a jamais été rattrapé, et le
contrôle mécanisé de SKILL-73, arrivé après, l'a absorbé en exemptions au lieu de le
révéler comme dette — c'est son § Hors-scope qui le prescrivait ainsi (« c'est la
liste d'exemptions qui les accueille — pas les fichiers qu'on modifie »).

## Correction attendue

Direction : poser sur chaque site le bandeau ou le renvoi que la politique exige,
puis **retirer de la table les exemptions devenues sans objet** — même couplage
qu'à [[SKILL-82]], et pour la même raison mécanique : depuis la reprise de SKILL-73,
une exemption non consommée fait rougir.

⛔ **Ne pas réécrire les chemins.** C'est l'issue que l'arbitrage de SKILL-72 a
écartée : une spec livrée est un compte rendu daté, la réécrire la rend fausse en
tant que compte rendu. Le geste est d'**expliquer**, pas de corriger.

### Le compte, re-mesuré

Le § Symptôme demandait de re-mesurer avant de commencer. **Fait le 2026-08-28**, à
l'outil, sur la table du contrôle : **13** exemptions portent le motif partagé
`DETTE_COUVERTURE_SKILL72`, toutes dans `specs/`, sur **7** fichiers — le tableau du
§ Symptôme est exact et reste la référence. La table déclare 22 exemptions au total :
les 9 autres sont hors sujet (3 relèvent de [[SKILL-82]], 6 sont des motifs propres,
`.gitattributes` et commentaires du mécanisme lui-même).

Les 13 sites se répartissent sur **8 sections** — c'est le chiffre qui compte pour le
volume du geste, pas 13 :

| Fichier (tous `shipped`) | Section | Sites |
|---|---|---|
| `specs/skill-03.md` | `## Décisions` | 66 |
| `specs/skill-07.md` | `## D2 — La garde : un contrôle de forme, pas une correction ponctuelle` | 63 |
| `specs/skill-10.md` | `## Problème` | 18 |
| `specs/skill-10.md` | `## D1 — La piste retenue : aligner le nom sur ce que /send détecte` | 48 |
| `specs/skill-46.md` | `## Escalades (D10)` | 258, 270, 273 |
| `specs/skill-54.md` | `## Escalades (D10)` | 485 |
| `specs/skill-57.md` | `## Problème` | 49, 54, 59 |
| `specs/skill-65.md` | `## Problème` | 20, 47 |

⚠️ **Ce tableau ne nomme délibérément aucun ancien chemin** : cette spec-ci n'est pas
livrée, et le contrôle la ferait rougir. Le chemin en cause se lit **sur la ligne**
indiquée. Aucun des 13 sites n'est dans un préambule : les 13 tombent dans une
section `## `, donc tous sont couvrables par un bandeau local (vérifié le
2026-08-28 — c'est le point aveugle que le § Portée de [[SKILL-79]] nomme).

### Les deux questions, tranchées

**Q1 — un bandeau par section.** C'est ce que la politique de SKILL-72 dit (« sur
chaque section qui cite ») et c'est ce que le prédicat implémente : il remonte de la
ligne à sa section `## `, et n'y cherche qu'un bandeau ou un renvoi. Un bandeau
« par fichier » n'existe pas pour ce contrôle — posé en tête de fichier, il ne
couvrirait **rien**. Donc **8 bandeaux**, pas 13, et pas 7.

⚠️ **Un bandeau doit nommer *chaque* ancien chemin que sa section cite.** Le prédicat
teste `bandeau.includes(<ancien nom>)`, nom par nom. Les trois sections à sites
multiples (`skill-46.md`, `skill-57.md`, `skill-65.md`) citent des chemins
**différents** entre leurs sites : un bandeau qui n'en nomme qu'un laisse les autres
pendants. Le repli `porteUnRenvoi` (une ligne hors bloc `>` contenant le mot
« bandeau ») rattraperait mécaniquement le cas — ⛔ ne pas s'en servir comme
échappatoire : il rend le contrôle vert sans rien expliquer au lecteur, ce qui est
exactement le défaut que ce ticket corrige.

**Q2 — les 13 d'un coup, un seul commit.** Le découpage par lots est écarté : le
couplage bandeau ↔ retrait d'exemption est déjà l'unité atomique, le volume réel est
de 8 bandeaux dans 7 fichiers voisins, et un lot intermédiaire n'achèterait qu'un
risque de laisser la suite rouge entre deux commits.

## Portée

**1. Les 7 specs livrées, 8 sections — bandeaux uniquement.** Sur chaque section du
tableau ci-dessus, un bandeau d'une à deux lignes (bloc `>`) nommant **chaque**
ancien chemin cité dans cette section et le ticket qui l'a renommé.

⛔ **Ne toucher à rien d'autre dans ces fichiers.** Pas un chemin réécrit, pas une
phrase reformulée, pas un frontmatter. Ce sont des comptes rendus datés et livrés :
le geste est d'**ajouter** une explication, jamais de corriger le récit.

⚠️ Les numéros de ligne valent au 2026-08-28. Insérer un bandeau **décale** les sites
suivants du même fichier : se repérer au titre de section, jamais au numéro, et
traiter un fichier de bas en haut si un repère numérique est utilisé malgré tout.

**2. `__tests__/commands-shape-coherence.test.js`.** Retirer les **13** exemptions
portant `DETTE_COUVERTURE_SKILL72`, puis la **constante elle-même** — sans emploi
après ce retrait — et le commentaire de plusieurs lignes qui la précède et la motive
(« sites où la politique SKILL-72, dans sa moitié (b), n'a jamais été appliquée…
signalée au rapport final, pas de ticket ouvert ici »). Ce commentaire décrit une
dette que ce ticket ferme : le laisser en place serait une prescription devenue
fausse.

⛔ **Hors portée** : les renommages et la table `RENAMES` elle-même (ses 22 entrées
restent, seules leurs listes `exemptions` maigrissent) · le mécanisme d'exemption et
son contrôle de consommation · le prédicat `estCitationSpecCouverte` et son point
aveugle sur les préambules ([[SKILL-79]]) · les trois commentaires de [[SKILL-82]] et
les trois exemptions qui les couvrent.

**Indépendance.** Ce ticket ne dépend **pas** de [[SKILL-79]] : ses 7 specs sont
toutes `shipped`, donc le prédicat les couvre déjà dès qu'un bandeau est posé
(vérifié le 2026-08-28). Si SKILL-79 et SKILL-82 sont passés avant, la seule
différence est le compte de départ des exemptions déclarées — 19 au lieu de 22.

## Tests

⚠️ Ticket **éditorial** : ne pas fabriquer un test qui récite les bandeaux qu'on
vient d'écrire. Le filet existe déjà et il est le bon — le contrôle de SKILL-73 doit
rester vert **après** retrait des exemptions, ce qui n'est possible que si chaque
site est réellement couvert. C'est la reprise de SKILL-73 (finding 3) qui a rendu ce
contrôle capable de l'attester : il vérifie les deux moitiés de la politique, pas
seulement le statut.

⛔ **Aucun fichier de test créé, aucune assertion ajoutée.** Le retrait des 13
exemptions **est** le test : chacune était un blanc-seing, et le contrôle recalcule
chaque site sans elle.

## Vérification

1. `npm test` entièrement vert depuis `~/.claude`, **exemptions retirées** — c'est
   l'attestation. (⚠️ `node_modules` y est gitignoré : cf. `CLAUDE.md` global,
   § « Environnement de test » — le vérifier plutôt que le présumer.)
2. Le compte d'exemptions de la table a diminué de **13** — exactement les sites que
   ce ticket couvre. Départ : 22 si ce ticket passe seul, 19 si [[SKILL-82]] est
   passé avant (mesures du 2026-08-28). Un écart se **justifie**, il ne se contourne
   pas.
3. `DETTE_COUVERTURE_SKILL72` n'existe plus dans le fichier, ni son commentaire de
   motivation. Une occurrence résiduelle signale une exemption oubliée.
4. Ouvrir deux des specs traitées au hasard et suivre un chemin mort comme le ferait
   un lecteur : l'explication doit être atteignable sans quitter la section.

⚠️ **Ce qui n'est pas un signal d'alarme** : le nombre total de lignes rendues par un
`git grep` sur un ancien nom **augmente**, puisque chaque bandeau écrit nomme le
chemin qu'il explique. Ces lignes neuves sont couvertes par le bandeau qui les porte —
c'est le mécanisme, pas une régression.
