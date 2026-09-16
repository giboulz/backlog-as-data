---
id: SKILL-72
title: SKILL-65 finding 3 : politique d'exemption des chemins d'une spec livree + bandeau complete
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-25
---

# SKILL-72

## Symptôme

> Anciens chemins cités ci-dessous, renommés par SKILL-65 (bandeau ajouté par SKILL-89) :
> `__tests__/send-empty-selection.test.js` en
> `__tests__/send-empty-selection-coherence.test.js`, et
> `__tests__/skill-size-ceiling.test.js` en
> `__tests__/skill-size-ceiling-coherence.test.js`.

`specs/skill-62.md` cite des noms de fichiers de test que SKILL-65 a renommés.
Mesuré le 2026-08-25, **quatre** sites subsistent :

| Ligne | Mention |
|---|---|
| 151 | `__tests__/send-empty-selection.test.js` (§ Portée) |
| 162 | `__tests__/skill-size-ceiling.test.js` |
| 188 | `__tests__/send-empty-selection.test.js` (§ Tests) |
| 258 | `__tests__/send-empty-selection.test.js` (§ Escalades) |

⚠️ L'escalade de SKILL-65 n'en citait que **trois** (151, 162, 258) : le site
188 lui avait échappé. Re-mesurer à l'outil avant de commencer, plutôt que de
faire confiance à ce tableau ou à l'escalade d'origine.

Un lecteur qui ouvre `specs/skill-62.md` au § Portée — le réflexe pour savoir
quels fichiers un ticket a touchés — voit des chemins morts, et ne rencontre le
bandeau explicatif que ~35 lignes plus bas. Ce bandeau ne couvre par ailleurs
que `send-empty-selection` : la mention de `skill-size-ceiling.test.js` n'est
expliquée par aucun bandeau.

## Cause racine

Deux exigences de `specs/skill-65.md` s'excluent sur ce fichier :

- **D1** borne le droit d'édition de `specs/skill-62.md` au seul **bandeau** ;
- la **§ Vérification 4** exige « zéro occurrence » de chaque ancien nom dans
  `specs/`.

L'implémenteur a suivi D1, donc laissé la Vérification 4 en défaut, et escaladé
(E1, finding 3). Arbitrage rendu par l'utilisateur le 2026-08-25 : **issue 2
(exempter), plus le bandeau complété (issue 3)** — les deux ensemble, pas l'une
ou l'autre.

Motif de l'arbitrage : le dépôt a déjà tranché qu'une **spec livrée est un
compte rendu daté** (`specs/skill-57.md` § D1). Réécrire ses chemins pour qu'ils
désignent l'état d'aujourd'hui la rend fausse *en tant que compte rendu* — on
gagne un lien cliquable, on perd la trace de ce qui existait à sa date. Mais
l'exemption seule laisse le lecteur devant des chemins morts : le bandeau est ce
qui rend l'exemption lisible.

## Correction attendue

> Ancien chemin cité ci-dessous, renommé par SKILL-65 (bandeau ajouté par SKILL-89) :
> `__tests__/skill-size-ceiling.test.js` en
> `__tests__/skill-size-ceiling-coherence.test.js`.

Deux gestes, indissociables.

**1. Écrire la politique.** Poser explicitement, à un endroit qui fait autorité
et que le prochain ticket de renommage lira : les chemins cités dans le corps
d'une spec **livrée** désignent l'état du dépôt à sa date ; ils ne sont pas mis
à jour par un renommage ultérieur, et une vérification « zéro occurrence de
l'ancien nom » ne s'applique pas à eux.

L'implémenteur choisit l'emplacement de cette politique et **le justifie** dans
son rapport — le critère est qu'elle soit trouvée par qui renomme, pas qu'elle
soit rangée au plus près. Candidats à examiner : `specs/skill-57.md` (§ D1, qui
porte déjà la doctrine « compte rendu daté »), le `CLAUDE.md` du dépôt, ou une
spec dédiée. ⛔ Ne pas la poser dans `specs/skill-65.md` : une spec livrée ne se
réécrit pas — c'est précisément le principe qu'on établit.

**2. Compléter le bandeau de `specs/skill-62.md`** pour qu'il couvre aussi
`skill-size-ceiling.test.js`, et le rendre atteignable depuis le § Portée (un
renvoi d'une ligne suffit — le lecteur qui voit un chemin mort doit savoir en
une ligne où est l'explication).

⛔ **Ne pas réécrire les quatre mentions.** C'est l'issue 1, écartée à
l'arbitrage. Le geste de ce ticket est d'expliquer, pas de corriger.

## Portée

| Fichier | Geste |
|---|---|
| l'emplacement retenu pour la politique | la politique, écrite |
| `specs/skill-62.md` | bandeau complété + renvoi depuis le § Portée — **rien d'autre**, les quatre mentions restent intactes |
| `specs/skill-65.md` | marquer l'escalade « finding 3 » traitée, **par l'outil** (`backlog escalations close SKILL-65 --which "E1 (finding 3)" --by SKILL-72 --date <jour>`) |

⛔ Hors portée : `__tests__/`, les renommages eux-mêmes, et le contrôle mécanisé
des références pendantes — celui-ci est SKILL-73, qui **dépend** de ce ticket
pour sa liste d'exemptions.

## Tests

⚠️ Ce ticket est **éditorial** : son livrable est de la prose. Ne pas fabriquer
un test qui récite le texte qu'on vient d'écrire — une assertion sur la présence
d'une phrase qu'on écrit dans le même commit ne verrouille rien (findings 3 et 4
de la revue de SKILL-64).

Un seul test a du sens, et il porte sur l'invariant que ce ticket **crée** :

1. `specs/skill-62.md` : chaque ancien nom de fichier encore cité dans le corps
   est couvert par le bandeau — c'est-à-dire que le bandeau nomme tous les
   anciens noms que le fichier mentionne. Mutation qui doit rougir : ajouter une
   mention d'un ancien nom sans étendre le bandeau.

Si l'implémenteur juge qu'un second test est utile, il le motive ; sinon il
écrit explicitement pourquoi un seul suffit.

## Vérification

1. `npm test` entièrement vert.
2. Les quatre mentions de `specs/skill-62.md` sont **inchangées** — `git diff`
   sur ce fichier ne montre que le bandeau et le renvoi.
3. La politique est trouvable : dire, dans le rapport, par quel chemin de
   lecture le prochain ticket de renommage tombera dessus.
4. `node tools/backlog/backlog.mjs escalations` : « finding 3 » de SKILL-65
   n'est plus listée parmi les ouvertes.
