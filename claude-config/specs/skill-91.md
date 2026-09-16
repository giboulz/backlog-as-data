---
id: SKILL-91
title: Methode de maturation : quatre controles ecrits dans le CLAUDE.md global (etape 1 du SDD)
type: ticket
status: shipped
priority: should
kind: feature
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-28
---

# SKILL-91

> Ouvert le 2026-08-28, au terme d'une séance de **6 cycles** `/sdd-run-ticket`
> ([[SKILL-79]], [[SKILL-82]], [[SKILL-83]], [[SKILL-88]], [[SKILL-89]],
> [[SKILL-90]]). L'emplacement est **tranché** (§ Décision) ; le reste — portée
> exacte, formulation, tests — est à maturer.

## Problème

**La maturation d'un ticket n'a aucune méthode écrite.** `/mature-epic` couvre le
découpage d'un épic en tickets ; le `CLAUDE.md` global couvre le **choix du modèle**
(`### Choix du modèle à la maturation`, une table à trois cas). Mais la rédaction de
ce qui décide vraiment du cycle — § Portée, § Tests, § Vérification — se fait sans
aucun garde-fou.

### La mesure qui l'a révélé

Les 6 cycles du 2026-08-28 ont produit **32 findings uniques** (71 remontées brutes,
5 gates `deep` et 1 `light`). Reclassés selon qu'ils visaient l'**exécution** ou la
**maturation** :

| Ticket | Findings uniques | Imputables à la maturation |
|---|---|---|
| SKILL-79 | 8 | 3 |
| SKILL-82 | 2 | 2 |
| SKILL-83 | 2 | 2 |
| SKILL-88 | 5 | 3 |
| SKILL-89 | 6 | 2 |
| SKILL-90 | 9 | 4 |
| **Total** | **32** | **≈ 16** |

⚠️ **Ce classement est un jugement rétrospectif du rédacteur sur son propre travail**,
donc suspect par construction, et la frontière est parfois discutable. Le retenir
comme **ordre de grandeur** — environ la moitié — pas comme une donnée mesurée. Ce
qui est solide, en revanche, est le motif ci-dessous : il se vérifie finding par
finding.

### Le motif : ce qui est mesuré tient, ce qui est déduit casse

Les maturations qui ont tenu sont celles où la portée a été **comptée à l'outil** :

- SKILL-83 — 13 sites comptés, mappés à leurs sections : **8** sections, pas 13. La
  portée était exacte, et la gate n'a rendu que 2 findings.
- SKILL-88 — l'off-by-one rejoué sur les 56 sites réels : **zéro** verdict changé. Le
  ticket est devenu « correction préventive » et l'implémenteur n'a rien cherché en vain.
- SKILL-89 — variante (a) mesurée à 15 sites, avec l'interdiction explicite de
  reporter ce chiffre sur (b). La mesure de (b) a rendu 26 : l'arbitrage a été
  **confirmé**, pas présumé.

Et les seize erreurs viennent **toutes** d'un endroit où le rédacteur a raisonné au
lieu de mesurer :

| Défaut livré | Ce qui n'a pas été mesuré |
|---|---|
| Une 3ᵉ copie d'une fonction promue en helper, non migrée (SKILL-79) | le nom de la fonction, grepé sur le dépôt |
| Un commentaire de mutation-témoin devenu inexécutable (SKILL-82) | ce qui **référençait** les sites qu'on faisait supprimer |
| Un bandeau renvoyant vers un chemin lui aussi mort (SKILL-83) | les **chaînes** de renommages derrière les sites |
| Un commentaire déplacé dont la mesure devient fausse (SKILL-88) | la portée de ce que le commentaire **affirme**, une fois déplacé |
| Le dosage `review: none` aveugle à un nouveau chemin (SKILL-90) | l'énumération des **trois** régimes de `review` |
| Une clause « sans retouche » que le ticket rendait intenable (SKILL-89) | les clauses de la spec **confrontées les unes aux autres** |

Le dernier a coûté une escalade E1 et un ticket de suivi ([[SKILL-90]]).

## Décision

**Écrire les quatre contrôles dans le `CLAUDE.md` global, sous
`## Workflow obligatoire (SDD)`.**

### Les quatre contrôles

1. **Grep de l'entité, pas seulement de ses porteurs connus.** Avant d'écrire la
   § Portée, chercher **le nom** de ce que le ticket modifie — fonction, constante,
   chemin, phrase prescriptive — sur tout le dépôt, **commentaires et
   mutations-témoins compris**. *(4 des 16.)*
2. **Dérouler l'effet de bord du geste prescrit.** Pour chaque geste : *qu'est-ce qui
   référence ce que j'insère, déplace ou supprime ?* Insérer décale des lignes ;
   déplacer un commentaire **élargit la portée de ce qu'il affirme** ; supprimer un
   site périme ce qui le cite. *(6 des 16 — la plus grosse famille.)*
3. **Énumérer les branches et les régimes du mécanisme touché.** Une portée qui touche
   un prédicat, un dosage ou une machine à états doit dire ce qu'elle fait de
   **chacun** de ses cas — pas seulement de celui qui a motivé le ticket. *(4 des 16.)*
4. **Relire ses propres clauses les unes contre les autres.** Ne jamais écrire « X est
   inchangé » ou « sans retouche » sans vérifier que le geste prescrit ne touche pas
   X. *(2 des 16, dont l'escalade.)*

### Pourquoi le `CLAUDE.md` global, et pas `prompts/`

> **D1 — `prompts/maturation.md` n'aurait aucun lecteur.** Chaque fichier de
> `~/.claude/prompts/` n'est lu que parce qu'un **spawn injecte son chemin** :
> `impl-same.md`, `impl-cross.md`, `reviewer.md`, `aggregator.md` sont tous pointés
> par un prompt d'appel de `commands/sdd-run-ticket.md` (6 occurrences, vérifié).
> La maturation, elle, **n'est pas spawnée** : elle se fait dans la conversation de
> l'orchestrateur, sans prompt d'appel. Un mode d'emploi sans chemin de lecture
> n'existe pas — c'est le défaut que [[SKILL-25]] avait corrigé dans l'autre sens.
>
> Le `CLAUDE.md` global, lui, est chargé à chaque session de chaque projet : il est
> présent **au moment où on mature**, sans déclencheur à inventer. Et il porte déjà
> de la doctrine de maturation inter-projet (`### Choix du modèle à la maturation`).

> **D2 — sous `## Workflow obligatoire (SDD)`, jamais sous `## Backlog`.** La
> rubrique du choix du modèle vit sous `## Backlog`, dont le texte précise que sur un
> projet **sans** backlog-as-data « on ne prescrit rien de ce qui précède ». Or ces
> quatre contrôles relèvent de l'**étape 1 du SDD** (« Spec »), qui s'applique
> partout — le même fichier l'écrit : « Cela ne dispense **pas** de l'étape 1 du
> SDD : la spec s'écrit là où ce projet range ses specs. » Les ranger sous
> `## Backlog` les rendrait muets sur tous les projets sans backlog-as-data.

### Réserve à consigner

⚠️ **Les quatre contrôles sont dérivés d'un seul dépôt.** Les 16 findings viennent
tous de `claude-config`, atypique : specs en prose dense, tests de forme sur du
markdown, plafonds de taille en octets. Que les contrôles se généralisent (à une
migration Drizzle, à une route API) est un **raisonnement**, pas une mesure. Les
écrire en termes de gestes (« grep le nom », « énumère les branches ») plutôt
qu'en termes d'artefacts de ce dépôt est ce qui doit rendre cette généralisation
vraie — c'est un critère de rédaction, pas un détail.

## Portée

> **Les quatre contrôles ont été appliqués à cette maturation même** — c'est leur
> premier essai, et il a produit les quatre constats ci-dessous. Chacun est signé du
> contrôle qui l'a trouvé.

**1. `CLAUDE.md` global — une section `###` sous `## Workflow obligatoire (SDD)`.**
Insertion après « Ne jamais sauter une étape. Ne jamais écrire du code sans spec
d'abord. », avant `## Backlog`.

Contenu : un préambule d'une phrase (à quel geste ça s'applique) puis les **quatre
contrôles** du § Décision. Volume cible ~35 lignes, calé sur la rubrique voisine
`### Choix du modèle à la maturation` (~30 lignes) — indicatif, pas un couperet.

⚠️ **(C1) Deux chaînes sont interdites dans ce fichier** et le resteront :
`think-hard` et `ultrathink`, vocabulaire d'avant BLG-01, gardés par le groupe des
jetons morts de `__tests__/commands-shape-coherence.test.js` (`const CLAUDE_FILE`).
Ne pas les employer, même en exemple.

✅ **(C1) L'insertion ne décale rien de testé** : aucun test n'ancre le `CLAUDE.md`
global par numéro de ligne — le seul groupe qui l'assertionne teste des **absences**
de chaînes. Vérifié le 2026-08-28.

**2. Un test de forme**, dans ce même groupe de
`__tests__/commands-shape-coherence.test.js` : il porte déjà `CLAUDE_FILE` et son
`readNorm`. ⛔ Ne pas créer de fichier de test neuf pour quatre assertions sur un
fichier déjà couvert là.

**3. Un plafond de taille sur le `CLAUDE.md` global — à poser dans ce ticket.**

> **D3 — pourquoi maintenant, et pas « plus tard si ça grossit ».** Mesuré le
> 2026-08-28 **(C2)** : 16 076 octets, 291 lignes. Ce ticket y ajoute ~2 000 octets,
> soit **+12 %** sur la surface la plus chère du dépôt — le seul fichier chargé à
> **chaque session de chaque projet**, backlog-as-data ou non.
>
> Le dépôt a un précédent explicite : `PLAFOND_STEPS` a été posé **avec** le dossier
> `steps/`, délibérément — « sans lui, `steps/` devient le déversoir que `prompts/` a
> failli être, et la compression du skill se retourne en déménagement au commit
> suivant » (`__tests__/skill-size-ceiling-coherence.test.js`). Ce ticket est
> exactement ce moment-là pour le `CLAUDE.md` global : le premier qui y verse de la
> méthode plutôt que de la règle.
>
> Forme : une constante `PLAFOND_CLAUDE_MD` dans le même fichier que ses trois
> sœurs, mesurée **après** l'ajout, avec le commentaire daté que ce fichier exige de
> tout plafond — même contrat, même message d'erreur (« si ce grossissement est
> LÉGITIME, re-mesure et rehausse dans TON commit »).

⛔ **Hors portée** (cf. § Hors-scope) et, en plus : `### Choix du modèle à la
maturation` ne bouge pas — **(C4)** vérifié, le geste prescrit ne le touche pas, il
vit sous une autre section (`## Backlog`).

## Hors-scope

- **Le skill `/mature-ticket`.** Différé délibérément : ce ticket-ci teste d'abord si
  quatre contrôles écrits suffisent. Le jour où ce skill existe, `prompts/maturation.md`
  redevient le bon emplacement — il y aura enfin un spawn pour injecter le pointeur, et
  le `CLAUDE.md` global n'aura plus à en porter le poids.
- **Une gate de maturation** (un relecteur vierge sur la spec avant lancement).
  Examinée et écartée : la gate de revue trouve **déjà** ces défauts — les 16 ont tous
  été attrapés. Elle coûterait un agent par ticket (~100-130k tokens, mesuré sur les
  relecteurs de cette séance) pour anticiper ce qui est rattrapé en aval. Le gain réel
  d'une spec juste n'est pas « moins de findings » mais « l'implémenteur ne construit
  pas sur du faux » — réel, mais diffus.
- ~~**La règle de rédaction des clauses de non-régression**~~ — **tranché à la
  maturation : ABSORBÉE par le contrôle 4**, pas un sujet distinct. La règle héritée
  de `specs/skill-90.md` (« une clause énumère les cas qui restent verts et nomme ceux
  que le ticket invalide ») est la **forme concrète** que prend le contrôle 4 quand la
  clause porte sur des tests. L'écrire comme un cinquième contrôle dupliquerait le
  quatrième ; l'invariant 4 du § Tests l'ancre à l'intérieur de celui-ci. Ce point,
  laissé ouvert par SKILL-90, est donc fermé ici.
- Le `### Choix du modèle à la maturation` existant, qui ne bouge pas.

## Tests

**Dans le groupe `CLAUDE_FILE` existant de
`__tests__/commands-shape-coherence.test.js`.** Cinq invariants, chacun avec sa
mutation-témoin écrite en commentaire :

| # | Invariant | Mutation-témoin |
|---|---|---|
| 1 | le fichier porte une section de méthode de maturation **sous** `## Workflow obligatoire (SDD)`, pas sous `## Backlog` | la déplacer sous `## Backlog` → rouge |
| 2 | cette section porte les **quatre** contrôles, distincts | en fusionner deux → rouge |
| 3 | le contrôle 1 prescrit de chercher **le nom** de l'entité modifiée, commentaires compris | retirer « commentaires » → rouge |
| 4 | le contrôle 4 prescrit d'énumérer les cas d'une clause de non-régression au lieu d'écrire « tous, sans retouche » | retirer cette prescription → rouge |
| 5 | le `CLAUDE.md` global tient sous `PLAFOND_CLAUDE_MD` | ajouter 3 000 octets → rouge |

⚠️ **(C3) Les invariants 1 à 4 doivent tester le CONTENU, jamais la seule présence du
titre.** Une section vide sous le bon `##` passerait un test de titre et ne
prescrirait rien — c'est du texte prescriptif, il se teste comme tel.

⚠️ **Clause de non-régression, énumérée** (application du contrôle 4 à ce ticket
même) : tous les tests existants restent verts sans retouche, **à la seule exception**
du fichier de plafonds, qui gagne une constante. Si un **autre** test exige d'être
modifié, c'est un débordement — **s'arrêter et signaler**.

## Vérification

1. `npm test` entièrement vert depuis `~/.claude` (⚠️ `node_modules` y est gitignoré :
   cf. `CLAUDE.md` global, § « Environnement de test » — le vérifier plutôt que le
   présumer).
2. `PLAFOND_CLAUDE_MD` existe, mesuré **après** l'ajout, avec son commentaire daté
   nommant ce ticket. Départ : **16 076** octets avant ce ticket (mesuré le
   2026-08-28).
3. Ni `think-hard` ni `ultrathink` n'apparaissent dans le `CLAUDE.md` global — le
   groupe des jetons morts reste vert. C'est la prise que **(C1)** a identifiée avant
   d'écrire une ligne.
4. **Lire la section comme le ferait quelqu'un qui mature un ticket sur un projet
   sans backlog-as-data** : elle doit être applicable telle quelle. **(C3)** — les
   deux régimes sont les projets **avec** et **sans** backlog-as-data, et la section
   vaut pour les deux, c'est le motif entier de D2. Un contrôle rédigé en artefacts
   de ce dépôt (bandeau, exemption, plafond) échouerait à ce test de lecture.

⚠️ **Ce qui ne se vérifie pas dans ce ticket, et qu'il ne faut pas prétendre
vérifier** : que les quatre contrôles réduisent effectivement la part des findings de
maturation. Cela s'observe sur **plusieurs** cycles suivants, pas ici. La seule chose
que ce ticket peut attester est que les contrôles sont écrits, testés, et lisibles
hors de `claude-config`.

*(Premier essai déjà fait : les quatre contrôles ont été appliqués à la maturation de
ce ticket-ci — voir les marques `(C1)` à `(C4)` du § Portée et du § Tests. Ils ont
rendu deux prises réelles — les jetons interdits, et l'absence d'ancrage par numéro
de ligne — et tranché la question du plafond. Un essai n'est pas une mesure.)*
