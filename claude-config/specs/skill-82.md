---
id: SKILL-82
title: Deux commentaires pendants citent un ancien nom de fichier de test sans son suffixe
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: low
  review: light
  matured: 2026-08-28
---

# SKILL-82

> Ouvert le 2026-08-27. Dette relevée pendant le cycle de [[SKILL-73]] et consignée
> dans son § « Dette signalée » — délibérément sans ticket à l'époque, l'implémenteur
> n'ayant pas le droit d'en ouvrir un depuis son worktree.

## Symptôme

> Ce chemin a été renommé par SKILL-65 : `escalation-wiring.test.js` est cité ici
> délibérément, comme nom mort — ce ticket porte sur des références pendantes à ce
> nom, pas sur une prescription active.

Deux fichiers de test portent, dans leurs **commentaires**, une référence à
`escalation-wiring.test.js` — un fichier de test qui n'existe plus, faute du
suffixe `-coherence` que le renommage lui a donné.

| Fichier | Lignes |
|---|---|
| `__tests__/desuivi-only-exception-coherence.test.js` | 23 et 40 |
| `__tests__/escalation-tag-position-coherence.test.js` | 46 |

Ces trois sites sont aujourd'hui couverts par une **exemption motivée** dans la
table `RENAMES` du groupe M2 de `__tests__/commands-shape-coherence.test.js` — donc
la suite est verte, et le contrôle les connaît. Ce sont des chemins morts assumés,
pas une régression silencieuse.

⚠️ Portée réelle du préjudice, à ne pas gonfler : ce sont des **commentaires**, pas
du code exécuté ni de la prescription. Un lecteur qui suit la référence ne trouve
rien et doit deviner le nouveau nom. C'est de la dette de lisibilité, pas un défaut
de comportement — d'où la priorité `should` et non `must`.

## Cause racine

Le renommage qui a produit ces sites n'était pas déclaré dans la table des
renommages avant la reprise de la gate de SKILL-73 : la table couvrait 19
renommages, l'historique git en portait 22. Les trois manquants ont été ajoutés
pendant cette reprise, ce qui a **révélé** ces trois références au lieu de les
créer.

## Correction attendue

La direction est évidente et le geste minuscule : mettre les trois commentaires à
jour vers le nom courant, puis **retirer de la table `RENAMES` les exemptions
devenues sans objet**.

⚠️ Le second geste n'est pas facultatif : depuis la reprise de SKILL-73, une
exemption déclarée doit être **consommée** — vérifiée contre une occurrence réelle
et actuelle, sinon rouge. Corriger les commentaires sans retirer les exemptions fera
donc rougir la suite. Les deux vont ensemble.

**Identification du renommage, mesurée le 2026-08-28** — l'entrée concernée de
`RENAMES` est celle dont le `new` est
`__tests__/escalation-wiring-coherence.test.js` ; le renommage a été fait par
**SKILL-65** (commit `2d0fd03`, « filet de `/send` élargi aux 22 fichiers de test »).
C'est ce numéro de ticket que le bandeau du geste 3 doit nommer. Le mesurer plutôt
que le recopier reste licite (`git log --diff-filter=R --follow`), mais il n'y a
rien à chercher pour trouver *quels* sites corriger : le tableau du § Symptôme les
donne, et `git grep -F` sur l'ancien nom les confirme en une commande (**4**
occurrences le 2026-08-28, dont une dans la table elle-même, structurellement
exemptée).

> **D1 — la circonlocution est levée, et le nom mort revient en clair.** Le bandeau
> de tête de cette spec annonce que la circonlocution « devient inutile » une fois
> [[SKILL-79]] livré. Deux lectures étaient possibles ; celle-ci est tranchée :
>
> - ⛔ **Écartée** — garder une périphrase plus douce (« le nom courant privé de son
>   suffixe ») : ça reste une circonlocution, et ça n'utilise pas ce que SKILL-79
>   vient d'acheter.
> - ✅ **Retenue** — écrire le nom mort **littéralement**, dans une section, sous un
>   bandeau d'une ligne qui le nomme et nomme SKILL-65. C'est mot pour mot le motif 3
>   de l'arbitrage de SKILL-79 (« un bandeau *ce chemin a été renommé par SKILL-NN,
>   cité ici délibérément* est exactement vrai dans un ticket de dette »), et c'est
>   la **démonstration vivante** que SKILL-79 fonctionne : sans lui, cette spec en
>   `maturing` rougirait.
>
> ⚠️ **Le nom littéral va dans une section `## `, jamais dans le bandeau de tête.**
> Le prédicat d'exemption ne rattache une citation qu'à une section de niveau 2 : une
> citation placée avant le premier `## ` n'est couverte par aucun bandeau, fût-il
> juste au-dessus d'elle (§ Portée de [[SKILL-79]], hors-portée nommé). Le préambule
> de cette spec perd donc son avertissement, et le § Symptôme accueille le nom
> littéral **plus** son bandeau.

## Portée

**1. Les deux fichiers de test du § Symptôme — commentaires uniquement.** Trois
sites : `__tests__/desuivi-only-exception-coherence.test.js` lignes 23 et 40,
`__tests__/escalation-tag-position-coherence.test.js` ligne 46. Y remplacer l'ancien
nom par le nom courant. ⛔ Ne rien changer d'autre dans ces fichiers : aucune
assertion, aucune ancre, aucun reformatage de confort.

⚠️ Les numéros de ligne du tableau valent au 2026-08-28. Corriger le site de la
ligne 23 **avant** celui de la ligne 40 dans le même fichier peut décaler le second
si le commentaire se replie sur une ligne de plus : se repérer au texte, pas au
numéro.

**2. `__tests__/commands-shape-coherence.test.js`, table `RENAMES`.** Retirer les
**trois** exemptions de l'entrée concernée, qui se retrouve avec `exemptions: []` —
forme déjà présente dans la table pour d'autres entrées. L'entrée elle-même **reste**.

**3. Cette spec.** Retirer le bandeau de circonlocution du préambule, et écrire au
§ Symptôme le nom littéral sous un bandeau d'une ligne (cf. D1). Prérequis :
[[SKILL-79]] livré — sans lui, ce geste seul fait rougir M2.

⛔ **Hors portée** : la table des renommages elle-même (ses 22 entrées restent) · le
mécanisme d'exemption et son contrôle de consommation · la constante
`DETTE_COUVERTURE_SKILL72` et les 13 exemptions qui la portent — c'est [[SKILL-83]],
qui est **indépendant** de ce ticket (ses 7 specs sont `shipped`, donc déjà couvertes
par le prédicat sans rien devoir à SKILL-79).

## Tests

⚠️ Ticket **éditorial** portant sur des commentaires. Le seul filet qui vaut existe
déjà : le contrôle de SKILL-73 doit rester vert après le double geste (commentaires
corrigés **et** exemptions retirées). Ne pas fabriquer un test qui récite le nouveau
commentaire.

Ce filet-là n'est pas nominal, il est **structurel** : le contrôle de consommation
des exemptions (« une exemption qui ne correspond plus à aucune occurrence → rouge »)
est précisément ce qui rend le couple indissociable. Corriger les trois commentaires
sans retirer les trois exemptions → rouge ; retirer les exemptions sans corriger les
commentaires → rouge aussi, par référence pendante. Aucun test neuf n'ajouterait à ça.

⛔ **Aucun fichier de test créé, aucune assertion ajoutée.** Si l'implémentation
semble en réclamer un, c'est le signe que la portée a débordé — s'arrêter et
signaler.

## Vérification

1. `npm test` entièrement vert depuis `~/.claude` — c'est le contrôle de SKILL-73 qui
   atteste que les exemptions retirées n'avaient effectivement plus d'objet.
   (⚠️ `node_modules` y est gitignoré : cf. `CLAUDE.md` global, § « Environnement de
   test » — le vérifier plutôt que le présumer.)
2. `git grep --untracked -n -F` sur l'ancien nom complet ne rend plus que **deux**
   occurrences, et les deux sont légitimes : la ligne `old:` de la table `RENAMES`,
   et la citation sous bandeau du § Symptôme de cette spec. Contre **quatre** avant
   le ticket (mesuré le 2026-08-28). Un écart se **justifie**, il ne se contourne pas.
3. Le compte d'exemptions déclarées de la table passe de **22** à **19** (mesuré le
   2026-08-28). Les 13 exemptions portant `DETTE_COUVERTURE_SKILL72` sont intactes —
   elles appartiennent à [[SKILL-83]].
