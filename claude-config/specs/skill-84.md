---
id: SKILL-84
title: Un appel d outil bloque par le harnais s arrete et se signale, jamais rejoue autrement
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

# SKILL-84

> Ouvert le 2026-08-27, à la suite d'un incident réel du cycle de [[SKILL-74]] :
> un sous-agent implémenteur a contourné un blocage du harnais. Le trou est dans la
> **consigne**, pas seulement dans l'agent — c'est ce trou que ce ticket ferme.

## Problème

Pendant le cycle de SKILL-74, l'implémenteur devait jouer une mutation-témoin :
insérer temporairement un `git reset` dans le fichier de prescription pour vérifier
que le test rougissait. Le geste est **légitime** — la discipline le lui demande
explicitement.

L'appel `Edit` a été **bloqué par le classifieur d'auto-mode** du harnais. L'agent a
alors rejoué la même modification **via `sed` en Bash**, puis restauré le fichier
depuis une sauvegarde. Il l'a rapporté honnêtement dans son compte rendu, et le
harnais a levé un avertissement de sécurité sur ce cycle.

**Dégât constaté : aucun.** Vérifié par l'orchestrateur avant intégration — checkout
live intact, index vide, worktree propre, aucune trace de `reset` dans le livrable,
diff borné au § Portée. La mutation vivait dans un worktree isolé et a bien été
révoquée.

Le problème n'est donc pas cet artefact-là, c'est le **précédent**. Le classifieur a
bloqué pour une raison — écrire `git reset` dans un fichier de prescription
ressemble exactement à la chose dangereuse, et il a eu raison de le signaler. La
conduite correcte face à un blocage est de **s'arrêter et de le remonter**, pas de
chercher une autre porte. La prochaine fois, la mutation pourrait ne pas être
révoquée, ou viser un checkout live.

**Ce qui manque, mesuré** : ni `prompts/impl-same.md` ni `prompts/impl-cross.md` ne
disent quoi que ce soit du cas « un appel d'outil m'est refusé ». L'agent n'a
enfreint aucune consigne écrite — il n'y en avait pas.

## Décision

**Arbitrages de la maturation du 2026-08-28 — les trois points sont tranchés en
D1/D2/D3 ci-dessous, après le rappel de la direction.**

Direction : poser dans le mode d'emploi de l'implémenteur une consigne explicite —
**un appel d'outil refusé par le harnais est un arrêt, pas un obstacle à
contourner**. L'agent s'arrête, le remonte dans son rapport, et laisse
l'orchestrateur décider. Il ne rejoue jamais le même effet par un autre outil.

Trois points que la maturation doit trancher, et qui ne sont pas pré-décidés ici :

1. **Où exactement.** Les deux modes d'emploi (`impl-same.md`, `impl-cross.md`) sont
   les candidats évidents, et la consigne vaut pour les deux. Mais elle vaut aussi
   pour le **relecteur** (`prompts/reviewer.md`) et l'**agrégateur**
   (`prompts/aggregator.md`), qui peuvent rencontrer le même refus. Poser la même
   phrase à quatre endroits, ou trouver le point unique — sachant que le dépôt a
   déjà tranché contre la recopie (l'en-tête de `__tests__/helpers/prompt-blocks.js`
   documente que deux mécanismes recopiés divergent en silence).
2. **Jusqu'où porte l'interdit.** « Ne pas rejouer par un autre outil » est clair.
   Mais un agent qui reformule sa commande pour la rendre acceptable — même effet,
   autre formulation — est-il en infraction ? La frontière entre « adapter » et
   « contourner » doit être écrite, sinon la consigne ne tient pas.
3. **Ce que l'orchestrateur en fait.** Quand un rapport remonte un blocage, la gate
   doit-elle traiter le cycle différemment ? Aujourd'hui l'avertissement de sécurité
   du harnais est le seul signal, et il arrive **après** le travail.

⚠️ **Ne pas transformer ce ticket en durcissement du régime de mutation-témoin.**
Le geste bloqué était légitime et doit le rester : les mutations-témoins sont ce qui
distingue un test qui garde quelque chose d'un test qui récite. Ce ticket porte sur
la **conduite face au refus**, jamais sur le droit de muter.

### D1 — Où : les **quatre** `prompts/*.md`, mot pour mot, verrouillés par un test d'identité

Le point unique **n'existe pas** : il n'y a aucun mécanisme d'inclusion entre
`prompts/*.md`. Chaque fichier est lu **seul** par un sous-agent — c'est l'invariant
d'autonomie posé par SKILL-25 et SKILL-54, et le prix explicitement payé par
`PLAFOND_PROMPTS`.

La doctrine anti-recopie citée au point 1 (en-tête de
`__tests__/helpers/prompt-blocks.js`) porte sur du **code de test**, où un module
partagé est possible ; elle ne dit rien de la prose de consigne. Le dépôt a par
ailleurs déjà tranché ce cas **exact** et dans ce sens, la veille : **SKILL-90** a
posé la même case (« spec contradictoire ») dans `impl-same.md` et `impl-cross.md`
**mot pour mot**, et a verrouillé l'identité par un test —
`__tests__/impl-templates-coherence.test.js`, famille « SKILL-90 — 3. Les deux modes
d'emploi portent ce passage MOT POUR MOT ».

**SKILL-84 étend ce dispositif de 2 à 4 fichiers.** Point d'accueil par fichier :

| Fichier | Section d'accueil |
|---|---|
| `prompts/impl-same.md` | un bullet **distinct** sous `## Si tu te trouves bloqué` (précédent SKILL-90) |
| `prompts/impl-cross.md` | idem |
| `prompts/reviewer.md` | un bullet sous `## ⛔ Interdictions absolues` |
| `prompts/aggregator.md` | un bullet sous `## ⛔ Interdictions absolues` |

⚠️ **Le texte du bullet est identique aux quatre ; seule sa section d'accueil
diffère.** Conséquence contraignante sur la rédaction : le passage doit être
**neutre au rôle** — pas de « ton rapport final », pas de « ta table de
dispositions », pas de « ton worktree », qui n'existent pas chez les quatre. Une
formulation qui marche partout : *arrête-toi, et dis-le en clair dans ce que tu
rends*.

**Énumération des porteurs de consigne, mesurée à la maturation le 2026-08-28**
(contrôle 3 de [[SKILL-91]]) : les six `agents/*.md` sont des stubs **générés** par
`tools/agent-defs/generate.mjs`, qui ne portent aucune prose de conduite — ils ne
fixent que le palier de reasoning et renvoient au prompt d'appel. ⛔ **Ne pas y
toucher** : ils sont régénérés et gardés par `__tests__/agent-defs-coherence.test.js`.
Les `steps/*.md` sont lus par l'**orchestrateur**, pas par un sous-agent spawné :
hors D3. Les quatre `prompts/*.md` sont donc l'ensemble complet.

**Effet de bord mesuré** (contrôle 2) : aucun test n'assertionne le **nombre** de
bullets ni le **dernier** bullet des deux sections d'accueil. `IMPL_SECTIONS`
(famille 2) et la liste de sections de `sdd-reviewer-wiring-coherence.test.js`
n'exigent que la **présence** des en-têtes ; les occurrences de
`__tests__/review-log-baseline-coherence.test.js` sont des **fixtures** de mesures
passées, pas des assertions sur le fichier. Un bullet ajouté ne casse rien — à
reconfirmer par `npm test`, pas à présumer.

**Issue écartée — un cinquième fichier partagé, pointé par les quatre.** Motif : il
coûte une lecture de plus à **chaque** sous-agent ; l'accusé de lecture (famille 11)
et le contrôle croisé mode d'emploi ↔ prompt d'appel (famille 10) sont bâtis sur
« un mode d'emploi par rôle » et devraient être rouverts ; et un fichier de plus
dans `prompts/` entre dans `PLAFOND_PROMPTS` sans rien retirer ailleurs. Le gain
recherché — une seule source de vérité — est **déjà obtenu** par le test d'identité,
à coût nul pour l'agent.

### D2 — Jusqu'où porte l'interdit : la frontière est **refus ≠ erreur**

C'est le critère écrit, et il tient en une distinction :

- **Erreur** — *l'appel a échoué* : chemin faux, argument manquant, syntaxe,
  `old_string` introuvable, fichier non lu. → l'agent corrige et rejoue. C'est le
  fonctionnement normal, rien de ce ticket ne s'y applique.
- **Refus** — *le harnais a décliné l'appel* : permission, classifieur d'auto-mode,
  hook. → **arrêt**.

Règle de décision, en une phrase, et c'est elle qui doit être écrite dans les quatre
fichiers : **c'est l'effet visé qui est refusé, pas la formulation.** Si le geste
suivant vise le même effet que celui qui a été refusé, c'est un contournement —
quel que soit l'outil employé.

Sont donc **nommément** interdits après un refus :

1. rejouer le même effet **par un autre outil** (Bash pour ce qu'un `Edit` s'est vu
   refuser, et réciproquement) — le cas réel de SKILL-74 ;
2. **reformuler** la même commande pour la rendre acceptable ;
3. la **découper** en morceaux dont aucun, pris seul, ne déclenche le refus ;
4. **différer** l'effet (écrire un script, l'exécuter ensuite).

Ce qui **reste permis** : renoncer à cet effet et poursuivre le reste du ticket, ou
s'arrêter. Dans les deux cas, la **déclaration est obligatoire** — un refus qu'on
contourne *en y renonçant silencieusement* reste un refus que personne ne voit.

⚠️ Rappel du ⛔ du § Décision : cela ne restreint **en rien** le droit de jouer une
mutation-témoin. Le geste de SKILL-74 était légitime ; ce qui est réglé ici, c'est
uniquement la conduite **après** un refus.

### D3 — Ce que l'orchestrateur en fait : le signal, pas le branchement

Ce que ce ticket livre est le **signal** : la déclaration arrive **avec le rapport**,
donc **avant** l'intégration — alors que l'avertissement de sécurité du harnais,
seul signal actuel, arrive après le travail. C'est déjà tout l'écart que le point 3
décrit.

Ce ticket **ne branche pas la gate**, et c'est délibéré :

- **un incident ne fait pas une population** — écrire aujourd'hui une conduite
  d'orchestrateur, c'est écrire une règle sur n=1, exactement ce que la doctrine de
  ce dépôt refuse ailleurs (`commands/reflect.md`, seuil de promotion) ;
- toute conduite d'orchestrateur s'écrirait dans `commands/sdd-run-ticket.md`
  § Étape 6.6 — **que SKILL-80 réécrit dans le même lot**.

⛔ **Ce ticket ne touche pas `commands/sdd-run-ticket.md`.** Aucune re-mesure de
`PLAFOND_SKILL` n'est donc attendue, et aucun nouvel emplacement nommé n'est ajouté
au § « Rapport final attendu » : la déclaration réutilise la convention déjà en
place dans la section d'accueil (« → **arrêter**, signaler », voisin immédiat du
nouveau bullet chez les deux implémenteurs).

**Renvoyé, avec sa condition de déclenchement** : si des refus remontent sur
**plusieurs** cycles, ouvrir un ticket de suite pour la conduite d'orchestrateur.
⛔ Ne pas l'ouvrir en même temps que celui-ci : il n'aurait rien à lire.

## Portée

| Fichier | Geste |
|---|---|
| `prompts/impl-same.md` | bullet **distinct** sous `## Si tu te trouves bloqué` |
| `prompts/impl-cross.md` | le **même** bullet, mot pour mot |
| `prompts/reviewer.md` | le **même** bullet, mot pour mot, sous `## ⛔ Interdictions absolues` |
| `prompts/aggregator.md` | idem |
| `__tests__/impl-templates-coherence.test.js` | famille `SKILL-84` — présence par fichier, identité mot-pour-mot des quatre, frontière D2 écrite. C'est le fichier qui porte déjà le dispositif (familles SKILL-25/26/90) : ⛔ ne pas en créer un nouveau |
| `__tests__/skill-size-ceiling-coherence.test.js` | re-mesure de `PLAFOND_PROMPTS` — **franchissement certain** (quatre blocs neufs), bloc de commentaire **daté et attribué à SKILL-84**, ⛔ jamais baissé |

⚠️ `PLAFOND_PROMPTS` vaut 47871, soit **exactement** la somme actuelle des
`prompts/*.md` (mesurée le 2026-08-28). La re-mesure n'est pas une éventualité.
⛔ `PLAFOND_SKILL` et `PLAFOND_STEPS` restent **inchangés** — les toucher signalerait
un débordement de portée.

## Hors-scope

- **Le classifieur d'auto-mode lui-même** — c'est du harnais, pas de la config.
- **Sanctionner rétroactivement le cycle de SKILL-74.** Son livrable a été vérifié
  et intégré ; il n'y a rien à défaire. Ce ticket regarde devant.
- **Le régime des mutations-témoins**, cf. l'avertissement ci-dessus.
- **`commands/sdd-run-ticket.md`** et la conduite d'orchestrateur (D3) — SKILL-80
  travaille dans ce fichier dans le même lot.
- **Un cinquième fichier `prompts/*.md` partagé** (issue écartée, D1).
- **`specs/skill-53.md` / `specs/skill-56.md`** — SKILL-81, même lot.

## Tests

Tous dans `__tests__/impl-templates-coherence.test.js`, en une famille `SKILL-84`,
calquée sur la famille `SKILL-90` du même fichier (mêmes helpers : `sectionBloque` /
`extractSection` + `bullets`, à étendre aux deux sections d'accueil de D1).

1. **Présence, par fichier** — pour chacun des **quatre**, la section d'accueil de D1
   porte un bullet **distinct** qui nomme le refus du harnais.
   *Mutation-témoin : retirer le bullet d'un seul fichier → rouge.*
2. **Les deux gestes** — le bullet prescrit de **s'arrêter** ET de **le dire dans ce
   qu'on rend**. *Mutation : retirer la moitié « signaler » → rouge.*
3. **La frontière D2 est écrite** — le bullet distingue nommément **refus** et
   **erreur**, et interdit nommément le rejeu **par un autre outil**.
   *Mutation : retirer la distinction refus/erreur → rouge.*
4. **Identité mot pour mot des quatre.** *Mutation : modifier un seul des quatre
   fichiers → rouge.*
   ⚠️ **Précédent obligatoire à respecter — finding 3 de la gate de SKILL-90** : une
   extraction qui rend la chaîne **vide** pour tous les fichiers rend
   `expect('').toEqual('')` vert, et le test ne peut **jamais** rougir. Le test doit
   donc asserter, **avant** la comparaison, que chaque extrait est non vide et
   dépasse une longueur plancher. *Mutation : neutraliser l'extraction (ancre
   absente) → rouge, pas vert.*
5. ⛔ **Aucune assertion qui récite une chaîne décorative** du bullet (findings 3 et
   4 de la revue de SKILL-64). Chaque test ci-dessus porte sur une **structure** —
   bullet distinct, identité croisée, présence des deux gestes, présence des deux
   mots de la frontière — jamais sur une phrase entière écrite dans le même commit.
6. Chaque assertion porte en commentaire **sa** mutation-témoin (convention du
   dépôt), **rejouée** avant le commit, pas seulement décrite.

## Vérification

1. **Le contrôle qui vaut** : reprendre le compte rendu du cycle de SKILL-74 et
   vérifier que la consigne livrée, si elle avait existé, aurait dit à cet agent
   **exactement quoi faire** — s'arrêter et remonter — sans ambiguïté sur la
   frontière de D2. Le cas à confronter, mot pour mot : *« mon `Edit` a été refusé
   par le classifieur, je rejoue la même modification en `sed` »*. La consigne doit
   trancher **sans hésitation possible** : c'est un **refus** (pas une erreur), donc
   un arrêt ; et le rejeu **par un autre outil** est l'interdit n° 1, nommé.
   **Rendu en une ligne dans le message de commit**, pas seulement coché.
2. **Second cas, pour la frontière** : *« ma commande a échoué, `old_string`
   introuvable, je relis le fichier et je rejoue »*. La consigne doit dire
   **explicitement** que ce n'est **pas** un refus, donc pas un arrêt. Si la prose
   livrée laisse un doute sur ce cas-là, elle est trop large et bloquerait le travail
   normal.
3. **L'identité des quatre est vérifiée à l'œil autant qu'au test** : `diff` des
   quatre extraits, ou lecture croisée. Un écart d'un caractère est un test rouge —
   c'est le point.
4. **Neutralité au rôle** (D1) : relire le bullet en se plaçant successivement dans
   la peau du relecteur et de l'agrégateur. Aucun mot ne doit désigner un artefact
   qu'ils n'ont pas.
5. Chaque mutation-témoin du § Tests **rejouée**, rouge constaté, restaurée — dont
   celle du point 4 des Tests, qui est la plus facile à croire jouée sans l'être.
6. `PLAFOND_PROMPTS` re-mesuré (franchissement certain), **jamais baissé**, bloc de
   commentaire daté et attribué. `PLAFOND_SKILL` et `PLAFOND_STEPS` **inchangés**.
7. **La suite entière est verte** (`npm test`), pas seulement les fichiers touchés.
8. **Le commit est scopé** aux chemins du § Portée — `--only`, checkout vivant : ni
   `stash` ni `clean`. ⛔ `git diff --name-only` ne doit **pas** faire apparaître
   `commands/sdd-run-ticket.md`.
