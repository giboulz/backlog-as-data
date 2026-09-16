---
id: SKILL-90
title: Case manquante spec contradictoire : E1 declaree en premiere passe, et son chemin cote orchestrateur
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

# SKILL-90

> Ouvert le 2026-08-28 pour porter l'arbitrage de l'escalade **E1 (finding 1) de
> [[SKILL-89]]** (`specs/skill-89.md` § Escalades). L'arbitrage est **rendu** — issue
> C, voir § Correction attendue.

## Symptôme

Le mode d'emploi de l'implémenteur (`prompts/impl-same.md` et
`prompts/impl-cross.md`, § « Si tu te trouves bloqué ») prévoit deux situations
voisines et **aucune pour une troisième**, pourtant distincte :

| Situation | Conduite prescrite aujourd'hui |
|---|---|
| Spec **ambiguë** sur un point | choisir l'interprétation la plus conservative, documenter le choix dans le commit |
| **Tests existants cassés** par le changement | corriger les tests **si la spec l'exige**, sinon **arrêter** et signaler |
| Spec **contradictoire** (deux clauses qui s'excluent) | *(rien)* |

Une contradiction ressemble de près à une ambiguïté. Faute de case propre,
l'implémenteur prend la case la plus proche — « ambiguë » — tranche, et documente
son choix dans un commentaire. Le signal que la clause contradictoire réservait à
l'utilisateur n'est jamais émis.

### Le cas qui l'a produit, mesuré

`specs/skill-89.md` § Tests posait « les cinq cas existants de [[SKILL-79]] restent
verts **sans retouche** […] s'arrêter et signaler », alors que sa § Correction
attendue exigeait un durcissement du prédicat dont le **cas 3** exerçait exactement
la branche supprimée. Les deux clauses étaient **mathématiquement incompatibles** :
toute implémentation correcte en violait une.

L'implémenteur a tranché (correctement, minimalement) et consigné sa justification
dans un commentaire de code. Ce sont les **trois relecteurs de la gate** qui ont
relevé l'écart, en aval — l'information existait pourtant dès la première passe, et
elle s'est perdue faute d'un endroit où la déposer.

### Ce que ça coûte, à l'échelle du dépôt

Mesuré le 2026-08-28, sur 88 specs `type: ticket` :

| Constat | Valeur |
|---|---|
| Specs portant une clause de non-régression (« sans retouche », « restent verts ») | **21** (24 %) |
| Escalades `E1`/`E3` du dépôt, closes et ouvertes | 41 |
| — dont le titre nomme **la spec** comme fautive | **11** (27 %) |

Le défaut de spec est déjà la **première famille d'escalades** du dépôt. Les onze ont
toutes été détectées **par la gate**, jamais par l'implémenteur — non parce qu'il ne
les voit pas, mais parce qu'il n'a nulle part où les mettre.

## Cause racine

Le dispositif d'escalade (`commands/sdd-run-ticket.md`, Étape 6.6.5) est **entièrement
en aval de la gate** : son corps « ne s'exécute que si le registre de l'Étape 6.6
porte au moins une disposition `escaladé — E1` ou `escaladé — E3` ». Or une
contradiction de spec se découvre **en amont**, à la lecture, avant même le premier
commit.

Il n'existe donc aucun chemin entre « l'implémenteur voit un défaut de spec en
première passe » et « l'utilisateur est saisi ». Les deux endroits où un implémenteur
peut spontanément l'écrire — un commentaire de code, un message de commit — ont été
essayés lors du cycle de SKILL-89 : ni l'un ni l'autre n'est lu par la chaîne de
revue.

## Correction attendue

**Arbitrage rendu par l'utilisateur le 2026-08-28 : issue C — ouvrir la case
manquante, et lui donner un chemin jusqu'à l'utilisateur.**

Trois issues écartées, à consigner pour qu'elles ne soient pas rouvertes :

- **Ne rien faire** (traiter le cas de SKILL-89 comme une erreur de rédaction
  ponctuelle) — 21 specs portent déjà une clause de cette forme ; rien n'empêche la
  prochaine d'être fausse de la même façon.
- **Règle de rédaction côté spec** (« une clause de non-régression énumère les cas
  qui restent verts et nomme ceux que le ticket invalide », dans le `CLAUDE.md`
  global) — attaque la famille des 11/41 à la source, mais reste une exhortation à
  mieux rédiger. Le rédacteur de `specs/skill-89.md` avait spécifié ces cinq cas
  lui-même deux tickets plus tôt et s'est trompé quand même. **Non écartée sur le
  fond** : recevable comme complément ultérieur, hors de ce ticket.
- **Faire arrêter l'implémenteur** (comme la case « tests cassés » voisine) — perd
  tout le travail du cycle pour un défaut dont la résolution est souvent triviale.
  L'issue retenue préserve le commit **et** produit le signal.

> **D1 — où l'implémenteur dépose sa déclaration : le rapport final, nulle part
> ailleurs.** Une section optionnelle du § « Rapport final attendu », à côté de
> « Difficultés rencontrées (s'il y en a) » — absente quand il n'y a rien à déclarer.
>
> ⛔ **Ni un commentaire de code, ni un message de commit.** Les deux ont été essayés
> pendant le cycle de SKILL-89 et n'ont produit aucun signal : la chaîne de revue ne
> les lit pas. Le rapport final, lui, est lu par l'orchestrateur à chaque cycle — c'est
> le seul canal qui existe déjà.

> **D2 — la conduite : trancher ET déclarer, pas arrêter.** Une contradiction n'admet
> pas d'interprétation conservative — les deux branches sont prescrites, toute décision
> viole une clause écrite. L'implémenteur tranche donc au plus conservatif pour ne pas
> perdre le cycle, **et** déclare. C'est ce couple qui distingue la nouvelle case de
> ses deux voisines : « ambiguë » tranche sans déclarer, « tests cassés » arrête sans
> trancher.

> **D3 — le chemin côté orchestrateur : une seconde source pour l'Étape 6.6.5.** Sa
> condition d'exécution devient « le registre porte une disposition `escaladé —
> E1`/`E3` **OU** l'implémenteur a déclaré une escalade de spec dans son rapport de
> première passe ». Le reste de l'étape — où écrire, la forme du `###`, le commit
> `docs(<TICKET-ID>): escalade` séparé — est **inchangé**.
>
> ⚠️ **Cette escalade ne rejoint PAS l'équation du registre.** L'Étape 6.6 contrôle
> `U uniques = U disposés` ; une escalade de première passe n'est pas un finding et
> ferait diverger l'équation. Elle apparaît au registre comme une **ligne distincte,
> hors équation** — au même titre que la ligne « git status pendant la revue ».

## Portée

**1. `prompts/impl-same.md` et `prompts/impl-cross.md` — deux endroits chacun.**

- § « Si tu te trouves bloqué » : la case manquante, insérée **entre** « Spec ambiguë »
  et « Tests existants cassés » — c'est entre ces deux-là qu'elle se confond, donc là
  qu'elle doit se lire.
- § « Rapport final attendu » : la section optionnelle de déclaration (D1).

⚠️ **Les deux fichiers portent aujourd'hui ces sections à l'identique et doivent
continuer.** Un test l'ancre déjà (`__tests__/impl-templates-coherence.test.js`) ;
vérifier après coup, ne pas le présumer.

**2. `commands/sdd-run-ticket.md` — deux endroits.**

- Étape 6.6.5 : la condition d'exécution gagne sa seconde source (D3).
- Étape 6.6 : la ligne hors équation, et l'avertissement qui interdit de l'ajouter
  aux `U`.

**3. Les deux plafonds de taille — les deux à zéro de marge.** Mesuré le 2026-08-28 :

| Constante | Valeur = taille actuelle | Fichier |
|---|---|---|
| `PLAFOND_PROMPTS` | **46155** | `__tests__/skill-size-ceiling-coherence.test.js` |
| `PLAFOND_SKILL` | **90513** | idem |

Ce ticket ajoute du texte aux deux surfaces : **les deux seront franchis**, et les
deux doivent être re-mesurés et rehaussés **dans le même commit**, chacun avec le
commentaire daté que ce fichier exige de tout rehaussement. Ce n'est pas un incident —
c'est la procédure normale d'un ajout légitime. Ne pas le découvrir au `npm test`.

**4. `specs/skill-89.md`** — marquer l'escalade traitée, **par l'outil**, jamais à la
main :

```bash
node "$HOME/.claude/tools/backlog/backlog.mjs" escalations close SKILL-89 --by SKILL-90 --date <jour>
```

⛔ **Hors portée** : la règle de rédaction côté spec (issue écartée ci-dessus, non sur
le fond) · le § Tests de `specs/skill-89.md`, spec livrée qu'on ne réécrit pas
(politique [[SKILL-72]], moitié (a)) · la retouche du cas 3 elle-même, dont le fond est
établi et confirmé par la gate · les deux autres cases du § « Si tu te trouves
bloqué », qui ne changent pas.

## Tests

**1. La case, dans les deux prompts** — `__tests__/impl-templates-coherence.test.js`,
qui porte déjà les assertions sur ces deux fichiers. Trois invariants :

| # | Invariant | Mutation-témoin |
|---|---|---|
| 1 | chaque prompt porte, au § « Si tu te trouves bloqué », une case nommant le cas **contradictoire** et distincte de « ambiguë » | retirer la case → rouge |
| 2 | cette case prescrit **les deux** gestes : trancher **et** déclarer au rapport | retirer la moitié « déclarer » → rouge |
| 3 | les deux fichiers portent ce passage **mot pour mot** | modifier un seul des deux → rouge |

**2. La seconde source, côté skill** — `__tests__/escalation-wiring-coherence.test.js`,
qui porte déjà les assertions sur l'Étape 6.6.5. Deux invariants :

| # | Invariant | Mutation-témoin |
|---|---|---|
| 4 | la condition d'exécution de 6.6.5 nomme **deux** sources, dont la déclaration de première passe | retirer la seconde source → rouge |
| 5 | l'Étape 6.6 interdit explicitement d'ajouter cette escalade aux `U` | retirer l'interdit → rouge |

⛔ **Ne pas créer de fichier de test neuf** : les deux fichiers d'accueil existent et
sont les bons. Un troisième fichier sur les mêmes surfaces rouvrirait la
fragmentation que [[SKILL-88]] vient de fermer.

⚠️ **Clause de non-régression, énoncée en connaissance de cause.** Ce ticket
**n'altère aucun comportement testé** : il ajoute de la prose et élargit une condition
d'exécution rédigée en prose. Tous les tests existants doivent donc rester verts sans
retouche — **à l'exception des deux constantes de plafond**, dont le rehaussement est
prescrit au § Portée point 3 et n'est pas une régression. Si un **autre** test exige
d'être modifié, c'est un débordement : **s'arrêter et signaler**.

*(Cette formulation est délibérée : la clause qui a produit ce ticket disait « tous,
sans retouche » sans nommer les exceptions qu'elle rendait pourtant inévitables.)*

## Vérification

1. `npm test` entièrement vert depuis `~/.claude` (⚠️ `node_modules` y est gitignoré :
   cf. `CLAUDE.md` global, § « Environnement de test » — le vérifier plutôt que le
   présumer).
2. Les deux constantes de plafond ont été **rehaussées**, chacune avec un commentaire
   daté du 2026-08-28 nommant ce ticket et ce qu'il ajoute. Une seule des deux
   rehaussée signale que l'une des deux surfaces n'a pas reçu son texte.
3. `diff` des passages ajoutés entre `prompts/impl-same.md` et `prompts/impl-cross.md`
   → **vide**. Les deux fichiers diffèrent par ailleurs, normalement.
4. Lire la nouvelle case comme le ferait un implémenteur qui vient de buter sur une
   contradiction : elle doit dire **quoi faire** (trancher au plus conservatif) et
   **où le dire** (le rapport final, nommé), sans renvoyer à un autre fichier.
5. `escalations --all` montre l'escalade E1 de SKILL-89 close par SKILL-90.
