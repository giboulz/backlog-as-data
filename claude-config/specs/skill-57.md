---
id: SKILL-57
title: Conventions de depot : statut d une spec livree, nommage des fichiers de test
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: low
  review: deep
  matured: 2026-08-23
---

# SKILL-57

## Problème

> Chemins cités dans cette section, renommés depuis : `skill-size-ceiling.test.js`
> → `skill-size-ceiling-coherence.test.js` par SKILL-65 ;
> `skill-46-sha-final-timing.test.js` → `sha-final-timing.test.js` par SKILL-57
> (ce ticket même) → `sha-final-timing-coherence.test.js` par SKILL-65. Section
> non réécrite (compte rendu daté, politique SKILL-72).

Deux escalades E1 du 2026-08-22 — le finding 6 de la gate de SKILL-53 et le finding 5
de celle de SKILL-46 — ne sont pas des défauts de leur ticket : ce sont **deux
conventions manquantes**, que chaque ticket re-tranche à sa manière parce qu'elles ne
sont écrites nulle part. Les traiter au cas par cas les ferait revenir indéfiniment ;
c'est l'arbitrage de l'utilisateur qui a demandé de les poser une fois.

### 1. Une spec livrée continue de prescrire ce qu'elle a décidé

`specs/skill-28.md` § Décision 3 porte, à l'impératif — *« La condition, telle qu'elle
doit être écrite dans le skill : »* — un blockquote prescrivant la condition de retrait
fondée sur `prompt.length` / `prompt.sections`. SKILL-53 l'a retirée du skill parce
qu'elle est **vraie par construction**. Le paragraphe voisin, non amendé, affirme encore
*« En attendant, la condition de retrait est livrée telle quelle dans le skill »*.

Le contrat et le livrable se contredisent, et c'est le contrat qui a la forme
impérative. Un relecteur a écrit le scénario : une passe de conformité relit la spec
propriétaire, trouve un blockquote « à écrire dans le skill » que le skill ne contient
plus, conclut à une régression, et **ré-applique la condition défectueuse**.

⚠️ **Ce n'est pas un cas isolé.** Le dépôt porte une cinquantaine de specs livrées, dont
le § Décision est écrit à l'impératif. `specs/skill-29.md` va plus loin et se déclare
« Schéma du fichier (**figé par ce ticket**) » — SKILL-56 y ajoute deux champs. Chaque
ticket qui corrige une décision antérieure recrée la contradiction.

⛔ **L'issue « chaque ticket met à jour toutes les specs qu'il contredit » a été
écartée**, et le motif compte : ces specs valent par ce qu'elles enregistrent — *quel*
arbitrage a été pris, *à quelle date*, *avec quelles données*. Les réécrire
rétroactivement détruit la seule trace qui rend un arbitrage relisible.

### 2. Où vivent les mutations-témoins d'un ticket qui touche un skill

Le § Tests de SKILL-46 plaçait ses assertions « Dans `__tests__/skill-size-ceiling.test.js`
et sur le skill » (citation verbatim — ce fichier a depuis été renommé
`__tests__/skill-size-ceiling-coherence.test.js` par SKILL-65, sans rapport avec
cette section) ; son § Portée n'autorisait dans ce fichier que « la constante et son
commentaire » (propriété SKILL-27). **Les deux lectures étaient hors des clous**, et
l'implémenteur a tranché en silence en créant `__tests__/skill-46-sha-final-timing.test.js`,
chemin absent du tableau de portée.

Il a justifié ce nom par « la convention du dépôt : un fichier dédié par ticket ».
**Mesuré, c'est à moitié faux** : sur 19 fichiers de `__tests__/`, **2 seulement**
portent un numéro de ticket (`skill-46-sha-final-timing`, `skill-49-mode-criterion`).
Les 17 autres sont nommés d'après leur **sujet** — `aggregator-wiring`,
`escalation-wiring`, `session-boundary`, `effort-mapping`, `reviewer-report-drop` (créé
par SKILL-45 dans la même vague). Fichier dédié : oui. Nommé par ticket : non.

### 3. Où poser ces deux règles — C4 de l'épic a déjà tranché

`specs/epics/prompt-hors-skill.md` § C4 pose la règle de placement, et
`__tests__/session-boundary-coherence.test.js`:13 la rappelle en tête de fichier :

> la doctrine va dans `/sdd-run-ticket`, seul endroit dont l'audience est concernée et
> déjà chargé quand la règle s'applique, au lieu du `CLAUDE.md` global payé par tous les
> projets.

⛔ **Ni l'une ni l'autre de ces deux conventions ne va donc dans le `CLAUDE.md` global.**
Elles ne concernent ni tous les projets ni toutes les sessions : elles s'appliquent au
moment où l'on **découpe un épic en tickets** et où l'on écrit un § Portée et un
§ Tests. Cette audience-là est celle de `/mature-epic`, et elle y est déjà chargée.

## Décision

**Deux conventions dans `commands/mature-epic.md`, et une application mécanique
chacune.** Arbitrage utilisateur du 2026-08-23 (option 2 pour les deux escalades).

### 1. Une spec livrée est un compte rendu daté, pas un contrat vivant

À écrire dans `/mature-epic`, Étape 5 (Découpage → tickets) :

- Une spec dont le ticket est `merged`/`shipped` **enregistre** l'arbitrage pris à sa
  date. Elle ne prescrit plus. Le contrat vivant, ce sont **le code et les tests** — ce
  qui est déjà tout le dispositif des mutations-témoins de ce dépôt.
- Quand un ticket **supersède** une décision d'une spec livrée, il pose un **bandeau
  d'une ligne en tête de la section supersédée**, nommant le ticket qui la remplace.
  ⛔ Il ne réécrit pas la section, et ⛔ il ne se contente pas d'une mention dans une
  section lointaine : le lecteur qui tombe sur la prescription périmée doit le voir
  **là**, pas 190 lignes plus bas — c'est exactement ce qui a manqué à SKILL-53.
- Le bandeau est le geste **mécanique** qui remplace la règle : personne n'a besoin de
  se souvenir de la doctrine pour être protégé par lui.

⚠️ **Pas de formule dictée au mot près.** Ce qui est exigé : que la section de
`/mature-epic` dise (a) qu'une spec livrée n'est plus prescriptive, (b) que superséder
oblige à poser un bandeau, (c) que le bandeau va **en tête de la section supersédée**.
La rédaction appartient à l'implémenteur — leçon de l'escalade E1 de SKILL-49, où une
formule verrouillée a empêché sa propre correction.

**Application** : poser le bandeau sur `specs/skill-28.md` § Décision 3 — la section qui
a déclenché l'escalade — en nommant SKILL-53.

### 2. Un fichier de test est nommé d'après son sujet, jamais d'après un ticket

À écrire au même endroit :

- Un ticket qui a besoin d'un fichier de test **neuf** le nomme d'après son **sujet**
  (`sha-final-timing`, `reviewer-report-drop`, `session-boundary`), ⛔ jamais d'après le
  numéro du ticket qui le crée : le fichier survit, le ticket ferme, et le prochain
  ticket qui touche le même sujet n'aurait plus de domicile naturel.
- ⛔ `__tests__/skill-size-ceiling-coherence.test.js` reste **réservé aux plafonds**. Y mêler des
  assertions de prose rendrait ses échecs ambigus — on ne saurait plus si le rouge dit
  « le skill a grossi » ou « une phrase a bougé ».
- Le § Portée d'un ticket **nomme ce fichier neuf** dans son tableau. C'est le manquement
  précis qui a produit l'escalade : la spec de SKILL-46 exigeait des assertions sans leur
  donner de domicile autorisé.

**Application** : renommer `__tests__/skill-46-sha-final-timing.test.js` en
`__tests__/sha-final-timing.test.js` (renommé depuis en `__tests__/sha-final-timing-coherence.test.js` par SKILL-65), et mettre à jour l'unique référence, dans
`specs/skill-46.md` (§ Escalades et § Portée).

⚠️ **Renommage pur** : ⛔ aucune assertion n'est ajoutée, retirée ni réécrite au passage.
Le compte de tests du fichier est **identique** avant et après. Si une assertion demande
à bouger, la portée a débordé — **arrêter et signaler**.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `commands/mature-epic.md` | — | Étape 5 : les deux conventions (D1, D2) |
| `specs/skill-28.md` | **SKILL-28** | bandeau de supersession en tête du § Décision 3, nommant SKILL-53 (D1) |
| `__tests__/skill-46-sha-final-timing.test.js` → `__tests__/sha-final-timing.test.js` (→ `__tests__/sha-final-timing-coherence.test.js` par SKILL-65) | **SKILL-46** | renommage pur (D2) |
| `specs/skill-46.md` | **SKILL-46** | la référence au fichier renommé suit |
| `__tests__/commands-shape-coherence.test.js` | **SKILL-27** | assertions de forme sur les deux conventions ajoutées à `/mature-epic` |

### ✅ Autorisations écrites

Données ici pour **SKILL-28** (`specs/skill-28.md`, bornée au **bandeau** — ⛔ le corps
du § Décision 3 n'est pas réécrit), **SKILL-46** (le fichier de test renommé et la
référence dans sa spec, bornées au renommage), et **SKILL-27**
(`commands-shape-coherence.test.js`, bornée aux assertions des deux conventions).

⚠️ **Aucun plafond n'est concerné.** `PLAFOND_SKILL` porte sur
`commands/sdd-run-ticket.md`, `PLAFOND_PROMPTS` sur `prompts/*.md` ; ce ticket ne touche
ni l'un ni l'autre. ⛔ Ne pas les re-mesurer « au cas où » : une valeur rehaussée sans
franchissement est une régression du garde-fou.

⚠️ **D7 — surfaces intouchables** : la sortie JSON de `preflight.mjs`, le contrat d'appel
de `/send`, les hooks backlog, les agent-defs et leur générateur. Aucune ne bouge.

⚠️ **`commands/mature-epic.md` est un skill lu à chaque maturation** : les deux
conventions tiennent en **quelques lignes chacune**. Si la section double de taille, la
règle a été surdimensionnée — **arrêter et signaler**.

**Commit scopé, obligatoire** — `--only` sur les chemins nommés. Le renommage se fait par
`git mv` pour que l'historique du fichier suive. `$HOME/.claude` est un checkout vivant ;
ni `stash` ni `clean`.

## Hors-scope

> Ancien chemin cité ci-dessous, renommé depuis (bandeau ajouté par SKILL-89) :
> `__tests__/skill-49-mode-criterion.test.js` en
> `__tests__/mode-criterion-coherence.test.js` (SKILL-65).

- **Réécrire `specs/skill-28.md` § Décision 3** : c'est l'issue explicitement écartée
  (§ Problème 1). Le bandeau, et rien d'autre.
- **Poser des bandeaux sur les autres specs livrées** : la convention vaut pour l'avenir ;
  une passe rétroactive sur ~50 specs est un autre travail, et elle n'a pas de
  déclencheur. ⛔ Ne pas la commencer « tant qu'on y est ».
- **`specs/skill-29.md` § Schéma « figé par ce ticket »** : traité par **SKILL-56**, qui y
  ajoute les champs manquants. ⚠️ Les deux tickets touchent des specs différentes et ne se
  marchent pas dessus, mais ⛔ ne pas y toucher ici.
- **Renommer `__tests__/skill-49-mode-criterion.test.js`** : même défaut de nommage, mais
  aucune escalade ne le porte et le geste n'est pas gratuit (référence dans sa spec).
  À faire un jour, pas ici. ⚠️ Fait depuis, par SKILL-65 (renommé
  `__tests__/mode-criterion-coherence.test.js`, en même temps que le suffixe `-coherence`).
- **Écrire ces conventions dans le `CLAUDE.md` global** : C4 de l'épic l'interdit
  (§ Problème 3).
- **Toute modification d'assertion** dans le fichier renommé (§ Décision 2).

## Tests

Dans `__tests__/commands-shape-coherence.test.js`, sur `commands/mature-epic.md` :

- **La convention « spec livrée » est écrite et nomme le bandeau** — mutation-témoin :
  retirer la phrase qui impose le bandeau en gardant celle qui dit qu'une spec livrée
  n'est plus prescriptive → **rouge**. ⚠️ C'est l'assertion qui compte : une doctrine
  sans son geste mécanique est exactement ce que ce ticket refuse de livrer.
- **Le bandeau est prescrit *en tête de la section supersédée*** — mutation-témoin :
  retirer la mention de l'emplacement → rouge. Sans elle, la convention autorise le
  « 190 lignes plus bas » qui a produit l'escalade.
- **La convention de nommage interdit le numéro de ticket** — mutation-témoin : retirer
  l'interdit en gardant « nommé d'après son sujet » → rouge. ⚠️ Tester la **polarité**,
  pas la présence des mots : c'est le finding 2 de la gate de SKILL-45.
- **`skill-size-ceiling-coherence.test.js` est nommé comme réservé aux plafonds** —
  mutation-témoin : retirer cette réserve → rouge.

Sur le renommage :

- **`__tests__/sha-final-timing.test.js` (depuis SKILL-65 : `__tests__/sha-final-timing-coherence.test.js`) existe et `skill-46-sha-final-timing.test.js`
  n'existe plus** ; le **compte de tests du fichier est identique** à celui d'avant le
  renommage (le noter dans le test, pas seulement dans le commit).
- **Aucune référence pendante** : plus aucune occurrence de l'ancien nom dans le dépôt.

Sur le bandeau :

- **`specs/skill-28.md` § Décision 3 porte un bandeau nommant SKILL-53** —
  mutation-témoin : le retirer → rouge. ⚠️ Assertion **scopée au § Décision 3**, échec
  explicite si l'ancre manque, et motif **générique** pour l'identifiant (`SKILL-\d+`),
  ⛔ jamais `SKILL-53` figé : c'est la leçon des findings 3 et 4 de la gate de SKILL-28,
  re-prise en défaut par le finding 3 de celle de SKILL-53.

### ⛔ Comment écrire ces mutations-témoins

1. ⛔ Pas de `.*` en mode `s` reliant deux ancres éloignées.
2. ⛔ Pas d'`includes` qu'un titre de section suffit à satisfaire.
3. ⛔ Pas d'assertion satisfaite par de la prose préexistante : scoper l'extraction à la
   section, échec explicite si l'ancre manque.
4. ⛔ Pas de fenêtre glissante en octets : ancrer sur des délimiteurs littéraux.
5. ⛔ Pas de valeur figée là où un motif générique dit la même chose.

⚠️ **Utiliser le helper partagé** `__tests__/helpers/prompt-blocks.js` (`extractSection`,
`readNormalized`) — ⛔ ne pas en réimplémenter une copie : finding 9 de la gate de
SKILL-49, finding 10 de celle de SKILL-53.

⚠️ Chaque mutation est appliquée **réellement**, le rouge constaté, puis révoquée par
l'édition inverse. ⛔ Jamais par `git checkout -- <fichier>`.

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence et gitignore
`node_modules/` : `npm install` y est un préalable **explicite**.

## Vérification

1. **Rouge d'abord** pour chaque assertion nommée au § Tests.
2. **Les mutations-témoins** sont appliquées réellement, chaque rouge constaté, puis
   révoquées — sans `git checkout --`.
3. **Le renommage est pur** : le compte de tests du fichier est **identique** avant et
   après, et `git log --follow` sur le nouveau nom retrouve l'historique (donc `git mv`,
   pas suppression + création).
4. **Le bandeau se lit sans chercher** : ouvrir `specs/skill-28.md` au § Décision 3 et
   constater qu'on sait, **à la première ligne**, que la prescription est supersédée.
5. **Le corps du § Décision 3 est inchangé** — `git diff` sur ce fichier ne montre que
   l'ajout du bandeau.
6. **Les deux conventions restent courtes** : quelques lignes chacune dans
   `/mature-epic`. Si la section a doublé, **arrêter et signaler**.
7. **Aucun plafond n'a bougé** : `PLAFOND_SKILL` et `PLAFOND_PROMPTS` sont **identiques**
   à leur valeur d'avant le ticket.
8. **La suite entière est verte** et **le commit est scopé** aux chemins du § Portée —
   `--only`, checkout vivant : ni `stash` ni `clean`.
