---
id: SKILL-65
title: Selection des tests par /send : 18 fichiers sur 22 hors du filet, sans garde de symetrie
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-24
---

# SKILL-65

## Problème

> Chemins cités dans cette section, renommés depuis : `send-empty-selection.test.js`
> → `send-empty-selection-coherence.test.js` par SKILL-65 (ce ticket même) ;
> `commands-shape.test.js` → `commands-shape-coherence.test.js` par SKILL-10.
> Section non réécrite (compte rendu daté, politique SKILL-72).

Ce ticket naît de l'**escalade E1 de [[SKILL-62]]** (`specs/skill-62.md` § Escalades),
arbitrée le 2026-08-24. Le relecteur reprochait à `__tests__/send-empty-selection.test.js`
de n'être joué par aucun exécutant du pipeline. Le cadrage était trop étroit : ce fichier
n'est pas une exception, c'est **la majorité**.

### 1. Le compte réel

`/send` (Étapes 0 et 3.5) est le **seul** exécutant de tests du pipeline de
`claude-config` : `.claude/deploy.md` déclare `## Deploy: push`, donc l'Étape 4.6 pose
`shipped` et pousse — aucun `/deploy`, aucun `npm test` complet derrière. Et `/send` ne
lance qu'un filtre : `npm test -- coherence`.

Relevé le 2026-08-24 sur `main` :

| | Fichiers | Joués à la livraison |
|---|---|---|
| Nom contenant `coherence` | **4** | ✅ |
| Nom ne le contenant pas | **18** | ❌ |

Sont dehors, entre autres, **tous les tests qui gardent le contrat de
`/sdd-run-ticket` lui-même** : `session-boundary`, `sha-final-timing`,
`reviewer-spawn-shape`, `aggregator-wiring`, `escalation-wiring`, `review-log-*`,
`sdd-push*`, `skill-size-ceiling`.

### 2. C'est la réouverture, élargie, du problème de SKILL-10

`specs/skill-10.md` § Problème écrivait, mot pour mot : « **le test le plus important de
ce repo ne tourne que si un agent pense à le lancer** ». Son § D1 l'a fermé **pour un
fichier**, en le renommant `commands-shape.test.js` → `commands-shape-coherence.test.js`.

Depuis, 18 fichiers sont arrivés sans le suffixe. Rien ne l'a signalé : **le défaut est
silencieux par construction** — un fichier hors filet ne fait rien échouer, il ne fait
rien du tout. Le correctif de SKILL-10 était ponctuel, sans garde, donc il s'est dégradé
sans témoin.

### 3. La distinction « coherence » ne recouvre rien de réel ici

L'Étape 0 de `/send` justifie son exception à la règle « no tests in `/send` » par la
nature des tests visés : « Rapides (< 5 s), sans DB ni dev server […] ces tests
vérifient l'intégrité de sources, pas le comportement. »

Dans `claude-config`, **c'est vrai de tous les fichiers**, pas de quatre : ce sont tous
des tests de forme sur du markdown et des modules Node. Mesuré le 2026-08-24 : suite
complète **10,2 s / 895 tests**, contre 1,85 s / 365 tests pour les 4 fichiers
`coherence`. Le partage actuel entre « joué » et « non joué » n'est donc pas un
arbitrage — c'est le résidu de l'ordre dans lequel les fichiers ont été créés.

### 4. Une spec livrée porte une interdiction infondée

`specs/skill-62.md` § Tests prescrit : « Le nom du fichier **ne doit pas** contenir
`coherence` : il serait alors happé par le filtre […] ce qui mêlerait le contrôle et son
objet. » Cette règle n'a **aucun fondement dans le dépôt** :

- `specs/skill-57.md` § D2 pose la convention de nommage des fichiers de test — « d'après
  son sujet, jamais d'après un ticket » — et ne dit **rien** d'une interdiction du mot
  `coherence` ;
- le seul précédent écrit, SKILL-10 § D1, va dans le sens **inverse** : le suffixe *est*
  le mécanisme d'entrée dans le filet ;
- `commands-shape-coherence.test.js` asserte sur `commands/send.md` **et** est sélectionné
  par ce même filtre, depuis SKILL-10, sans effet indésirable observé.

## Décision

> Anciens chemins cités ci-dessous, renommés par ce ticket même (SKILL-65) — bandeau
> ajouté par SKILL-89 : `__tests__/skill-49-mode-criterion.test.js` en
> `__tests__/mode-criterion-coherence.test.js`, `__tests__/review-log-baseline.test.js`
> en `__tests__/review-log-baseline-coherence.test.js`, `__tests__/sdd-push.test.js` en
> `__tests__/sdd-push-coherence.test.js`, et `__tests__/sdd-push-wiring.test.js` en
> `__tests__/sdd-push-wiring-coherence.test.js`.

### D1 — Geste 1 : le fichier de SKILL-62 rejoint le filet, et sa spec est superséée

Deux gestes, indissociables :

1. `git mv __tests__/send-empty-selection.test.js __tests__/send-empty-selection-coherence.test.js`.
   ⚠️ **Renommage pur** — ⛔ aucune assertion ajoutée, retirée ni réécrite ; le compte de
   tests du fichier est **identique** avant et après (même discipline que SKILL-57 § D2).
   Seule exception autorisée : l'en-tête du fichier justifie aujourd'hui son nom par
   l'interdiction que D1 lève — cette justification est corrigée, pas supprimée.
2. **Bandeau d'une ligne en tête du § Tests de `specs/skill-62.md`**, nommant SKILL-65
   comme superséant l'interdiction de nommage. ⛔ Le corps du § Tests n'est **pas**
   réécrit : `specs/skill-57.md` § D1 veut qu'une spec livrée reste un compte rendu daté.

**Autorisation écrite** : ce ticket a le droit de toucher `specs/skill-62.md`, borné au
**bandeau**, et `__tests__/send-empty-selection.test.js`, borné au **renommage**.

### D2 — La garde de symétrie : liste du dossier vs sélection du filtre

Le cœur du ticket. Un **fichier de test neuf**,
`__tests__/test-selection-coherence.test.js`, qui asserte que **tout** fichier
`__tests__/*.test.{js,ts}` du dépôt est soit **sélectionné par le pipeline**, soit
**déclaré en exception avec son motif**.

C'est le pattern que le dépôt emploie déjà : `specs/skill-51.md` verrouille
`EXPECTED_PROMPT_FILES` « par symétrie liste vs dossier ». Même mécanique ici, même
raison : ce qui n'est pas énuméré doit faire rougir, pas disparaître.

⚠️ **La garde vérifie les DEUX moitiés, jamais une seule** — c'est l'avertissement
explicite de `specs/skill-10.md` § D1 (« Les deux, ou rien »), et c'est exactement le
défaut que [[SKILL-62]] vient de traiter dans `/send` :

| Moitié | Mécanisme | Ce qu'un fichier doit satisfaire |
|---|---|---|
| **Détection** | glob `__tests__/**/*-coherence.test.{js,ts}` | le nom porte `-coherence` **avec le tiret littéral** |
| **Exécution** | filtre vitest par nom | le chemin contient la sous-chaîne `coherence` |

Un fichier nommé `coherence.test.js` satisferait la seconde et **pas** la première — le
cas réel de `backlog-cli` documenté par `specs/skill-62.md` § Cause racine. La garde doit
donc l'attraper.

⚠️ **La garde est elle-même dans le filet** : son nom porte `-coherence`, sinon elle ne
tournerait pas à la livraison — une garde qu'on ne joue pas ne garde rien, et ce serait
la reproduction exacte du défaut qu'elle ferme.

**La liste d'exceptions est déclarée en dur dans ce fichier**, chaque entrée portant son
**motif écrit**. ⛔ Une exception sans motif est un rejet silencieux déguisé : la garde
doit échouer sur une entrée dont le motif est vide.

### D3 — Les 17 autres : renommés, ou déclarés en exception avec leur motif

Chacun des 17 fichiers restants est passé au **critère d'éligibilité** ci-dessous, et le
résultat est **écrit** — soit par le renommage, soit par une entrée dans la liste de D2.

**Critère d'éligibilité** (celui de l'Étape 0 de `/send`, cf. § Problème 3) : rapide,
sans DB ni dev server, et **sans dépendance à un état externe non versionné** (transcripts
de session, contenu de `~/sdd-metrics`, réseau). Un test qui lit un tel état est
légitimement hors filet — il serait instable dans un worktree neuf.

- Éligible → `git mv` vers `<sujet>-coherence.test.js`. **Renommage pur**, mêmes règles
  qu'en D1 ; les références en prose (specs, commentaires d'autres tests) suivent.
- Non éligible → entrée dans la liste d'exceptions de D2, **avec le motif constaté**
  (lequel état externe, et pourquoi il rend le test instable hors du poste de travail).

⛔ **Ne pas trancher ce partage d'avance, ni de mémoire** : le constater fichier par
fichier. ⚠️ Deux candidats à l'exception sont *suspectés*, pas décidés —
`review-log-baseline.test.js` (dépouille des transcripts, SKILL-30) et
`sdd-push.test.js` / `sdd-push-wiring.test.js` (contrat de poussée externe, SKILL-55) —
et c'est au ticket de le vérifier, pas de recopier ce soupçon.

**`skill-49-mode-criterion.test.js` est inclus**, et son renommage porte **deux**
corrections à la fois : le suffixe, et le nommage d'après un numéro de ticket que
`specs/skill-57.md` § D2 interdit. SKILL-57 l'avait laissé hors-scope faute de
déclencheur (« À faire un jour, pas ici ») — le déclencheur existe désormais.

### D4 — `/send` n'est pas modifié

⛔ Aucun geste sur `commands/send.md`. `specs/skill-10.md` § D2 pose le motif, et il tient
toujours : ce fichier est utilisé par whereismycard, pathexilemarket, cockpitLean et tout
projet adoptant. Lui faire lancer `npm test` complet serait **non additif** — un projet à
suite lente ou à DB verrait sa livraison changer de nature sans l'avoir demandé.

Corollaire : le levier de ce ticket est **le nom des fichiers**, et lui seul.

### D5 — Aucun hook `settings.json`

⛔ Écarté, et le motif est déjà écrit dans `specs/skill-10.md` § D3 : les hooks de
`~/.claude/settings.json` sont **globaux à toutes les sessions**, pas scopés à ce dépôt —
ils tourneraient partout pour un test qui ne concerne qu'ici. SKILL-10 demandait
explicitement de consigner ce raisonnement « sans lui, l'idée sera re-proposée ». Elle
l'est ici, et re-écartée pour la même raison.

### D6 — La réserve, assumée et écrite

Le dispositif encode dans le **nom** d'un fichier s'il est joué à la livraison. C'est un
couplage laid, et à contre-courant de `specs/skill-57.md` § D2, pour qui le nom dit le
**sujet**. Il est retenu parce que c'est le **seul levier disponible tant que `/send` est
global** (D4).

⛔ Ne pas le présenter comme élégant dans le fichier de garde ni dans les commentaires :
écrire la contrainte qui l'impose, pour que le jour où `/send` cessera d'être partagé —
ou acquerra un mécanisme de sélection par dépôt — la question puisse être rouverte sans
avoir à redécouvrir pourquoi elle a été tranchée ainsi.

## Portée

| Fichier | Geste |
|---|---|
| `__tests__/send-empty-selection.test.js` → `-coherence` | renommage pur (D1) |
| `specs/skill-62.md` | bandeau en tête du § Tests, **borné au bandeau** (D1) |
| `__tests__/test-selection-coherence.test.js` | **fichier neuf** — la garde de symétrie (D2) |
| les 17 fichiers de `__tests__/` hors filet | `git mv` vers `-coherence`, ou entrée d'exception motivée (D3) |
| les références en prose aux fichiers renommés | suivent le renommage (specs, commentaires) |

- **Renommages par `git mv`**, jamais delete + create : l'historique du fichier doit
  suivre (même exigence que `specs/skill-57.md` § Portée).
- **Commit scopé** (`--only` sur les chemins nommés) : `$HOME/.claude` est un checkout
  partagé par 10-15 sessions ; ⛔ ni `stash` ni `clean`.
- **Aucun plafond n'est concerné** : `PLAFOND_SKILL` porte sur
  `commands/sdd-run-ticket.md`, `PLAFOND_PROMPTS` sur `prompts/*.md`. ⛔ Ne pas les
  re-mesurer « au cas où » — une valeur rehaussée sans franchissement est une régression
  du garde-fou.

## Hors-scope

> Ancien chemin cité ci-dessous, renommé par ce ticket même (SKILL-65) — bandeau ajouté
> par SKILL-89 : `__tests__/skill-size-ceiling.test.js` en
> `__tests__/skill-size-ceiling-coherence.test.js`.

- **Modifier `commands/send.md`** — D4. Y compris « juste élargir le glob » : le glob
  couvre déjà `.js` et `.ts` depuis SKILL-10.
- **Un hook dans `settings.json`** — D5.
- **Réécrire le § Tests de `specs/skill-62.md`** — D1 : le bandeau, et rien d'autre.
- **Toucher au contenu des assertions** des fichiers renommés. Renommage pur, D1/D3. Si
  une assertion demande à bouger, la portée a débordé → **arrêter et signaler**.
- **`__tests__/skill-size-ceiling.test.js` reste réservé aux plafonds**
  (`specs/skill-57.md` § D2) : il peut être **renommé** s'il est éligible, mais ⛔ la
  garde de D2 ne s'écrit pas dedans — un rouge y deviendrait ambigu.
- **Étendre la garde aux autres dépôts** (whereismycard, backlog-cli…). Chacun a son
  pipeline ; celui-ci ne parle que de `claude-config`.

## Tests

Le fichier neuf `__tests__/test-selection-coherence.test.js` **est** le livrable
principal — il se teste donc lui-même par ses mutations-témoins. Style de la maison :
helpers **partagés** de `__tests__/helpers/prompt-blocks.js` là où ils s'appliquent,
⛔ jamais une découpe recopiée.

**T1 — symétrie liste vs sélection.** Lister `__tests__/*.test.{js,ts}` **depuis le
disque** (jamais une liste en dur du contenu attendu, qui divergerait en silence). Chaque
fichier est soit sélectionné, soit dans la liste d'exceptions. *Mutation-témoin :*
ajouter un fichier de test bidon sans suffixe et hors liste → rouge.

**T2 — les deux moitiés, pas une.** Un nom qui satisfait le filtre mais pas le glob de
détection (`coherence.test.js`, sans tiret) est **refusé**. *Mutation-témoin :*
n'asserter que la sous-chaîne `coherence` → le cas sans tiret passe → la mutation doit
être détectable en rejouant T2 sur un nom témoin.

**T3 — une exception sans motif est refusée.** Une entrée de la liste d'exceptions dont
le motif est vide (ou blanc) fait échouer la garde. *Mutation-témoin :* vider un motif
→ rouge. ⚠️ C'est l'assertion qui empêche la liste de devenir une trappe : sans elle,
« déclarer une exception » redevient « rejeter en silence ».

**T4 — la garde est elle-même dans le filet.** Le nom de
`test-selection-coherence.test.js` satisfait les deux moitiés de D2. *Mutation-témoin :*
le renommer sans `-coherence` → rouge (il s'exclut lui-même, ce que T1 doit voir).

**T5 — le fichier de SKILL-62 est sélectionné** (D1). Assertion directe sur sa présence
sous son nouveau nom. *Mutation-témoin :* revenir à l'ancien nom → rouge, par T1.

**T6 — la contrainte de D6 est écrite.** Le fichier de garde énonce **pourquoi** le nom
porte l'exécution (`/send` est global, D4), pas seulement **que** c'est la règle.
*Mutation-témoin :* supprimer cette justification en gardant la règle → rouge. Même
raison qu'au T5 de [[SKILL-62]] : sans le motif, un futur éditeur lit la contrainte comme
une lubie et la retire.

**Non testé, et volontairement** : que vitest sélectionne réellement les fichiers
attendus. C'est le comportement du runner, pas de ce dépôt ; il est **constaté** au
§ Vérification, pas asserté (asserter le runner reviendrait à réimplémenter son parseur
de filtre, qui divergerait).

## Vérification

1. `npm test` **complet** — vert, et le compte de tests **augmente** du seul apport de la
   garde : les renommages étant purs (D1/D3), ils n'ajoutent ni ne retirent aucun test.
   Relever les deux comptes (avant : 895 / 22 fichiers) et **justifier le delta**. Un
   delta inexpliqué signale une assertion touchée au passage — la portée a débordé.
2. **La mesure qui prouve le ticket** : `npm test -- coherence --passWithNoTests` sélectionne
   désormais **tous les fichiers éligibles**, pas 4. Relever le compte réel avant/après.
3. Chaque mutation-témoin de T1..T6 rejouée à la main : appliquée → rouge, annulée → vert.
4. **Aucune référence périmée** après les renommages : `grep -rn` sur chaque ancien nom
   dans `specs/`, `commands/`, `prompts/`, `__tests__/` → zéro occurrence. C'est le
   contrôle que `specs/skill-10.md` § Tests exigeait déjà pour un seul renommage ; il y
   en a jusqu'à 18 ici.
5. **Bout en bout, en réel** : lancer `/send` depuis le worktree et **constater** dans sa
   sortie le nouveau nombre de fichiers joués à l'Étape 0 — sortie à l'appui dans le
   rapport. C'est le seul moyen de prouver que le filet est branché ; le raisonnement ne
   suffit pas (`specs/skill-10.md` § Tests, même exigence).

## Escalades (D10)

> Ancien chemin cité ci-dessous, renommé par ce ticket même (SKILL-65) — bandeau ajouté
> par SKILL-89 : `skill-size-ceiling.test.js` en
> `__tests__/skill-size-ceiling-coherence.test.js`.

### E1 (finding 3) — D1 et la Vérification 4 se contredisent sur `specs/skill-62.md`
→ Traitée par SKILL-72 (2026-08-25).

**Ce que la gate a trouvé.** Les **trois** relecteurs, indépendamment, ont relevé le
même défaut : `specs/skill-62.md` porte des noms de fichiers renommés par ce commit —
`__tests__/send-empty-selection.test.js` (§ Portée, l. 151), `skill-size-ceiling.test.js`
(§ Portée, l. 162) et une mention en § Escalades (l. 258) — tous **hors** du bandeau
que D1 autorise.

**Ce qui le rend vrai.** Deux exigences de cette spec, incompatibles sur ce fichier :

- **D1** : « ce ticket a le droit de toucher `specs/skill-62.md`, borné au **bandeau** »,
  et le § Hors-scope répète « le bandeau, et rien d'autre » ;
- **§ Vérification 4** : « zéro occurrence » de chaque ancien nom dans `specs/`.

Le bandeau posé ne couvre par ailleurs que `send-empty-selection` : la mention de
`skill-size-ceiling.test.js` (l. 162) n'est expliquée par **aucun** bandeau. Un lecteur
qui ouvre `specs/skill-62.md` au § Portée — le réflexe pour savoir quels fichiers un
ticket a touchés — voit trois chemins morts et ne rencontre le bandeau que ~35 lignes
plus bas.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Corriger, c'est éditer
`specs/skill-62.md` hors du bandeau — précisément ce que D1 lui interdit. Il a suivi
D1, donc laissé la Vérification 4 en défaut. Le § Hors-scope prescrivait « arrêter et
signaler » ; c'est ce que fait cette escalade.

**Issues possibles, non tranchées.**

1. **Élargir D1 à ces trois sites nommés** (l. 151, 162, 258), en restant borné — pas
   d'autorisation sur le corps entier.
2. **Exempter nommément `specs/skill-62.md`** de la Vérification 4 pour tout ce qui est
   hors bandeau, et écrire le motif : une spec livrée est un compte rendu daté
   (`specs/skill-57.md` § D1), ses chemins peuvent légitimement désigner l'état du dépôt
   à sa date.
3. **Poser un second bandeau** couvrant les mentions non expliquées, plutôt que de
   toucher aux lignes elles-mêmes.

⚠️ Le finding 11 **dépend** de cet arbitrage : mécaniser le contrôle « aucune référence
pendante » suppose une politique d'exemption, et la fixer maintenant figerait le point
que cette escalade laisse ouvert.

### E1 (finding 10) — le ticket rend faux un énoncé de `/send` que D4 interdit de corriger
→ Traitée par SKILL-75 (2026-08-27).

**Ce que la gate a trouvé.** `commands/send.md` justifie son exception à la règle
« no tests in `/send` » par « Rapides (**< 5 s**) » (l. 26), et l'Étape 3.5 conseille de
rejouer les garde-fous « (coût **< 5 s**) » (l. 142). Ce ticket fait passer la sélection
de 4 à 23 fichiers : les deux énoncés deviennent faux sur `claude-config`.

**Ce qui le rend vrai.** Mesuré sur le commit relu :
`npm test -- coherence --passWithNoTests` → 23 fichiers, **10,32 s** — dont
`sdd-preflight-coherence.test.js` seul à ~9,3 s (il monte des dépôts git jetables via
`spawnSync`). Avant ce ticket : 1,85 s / 4 fichiers (§ Problème 3). Et le coût est payé
**deux fois** par `/send`, à l'Étape 0 puis à l'Étape 3.5.

⚠️ C'est une conséquence **directe et prévisible** de ce qui a été décidé ici, que la
spec n'a pas anticipée. Le § Problème 3 ne défendait que la moitié « vérifient
l'intégrité de sources, pas le comportement » de cette justification ; la moitié
« < 5 s » tombe, sans arbitrage écrit.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** **D4** interdit explicitement
de modifier `commands/send.md`, sans exception pour la prose. Le corriger exige de lever
ou d'amender D4 — une décision de conception, pas d'implémentation.

**Issues possibles, non tranchées.**

1. **Amender D4** pour autoriser la seule correction de ces deux énoncés chiffrés. Mais
   `commands/send.md` est **global** (whereismycard, pathexilemarket, cockpitLean…) :
   « < 5 s » y reste vrai pour un dépôt à 4 fichiers, et le remplacer par un chiffre
   propre à `claude-config` serait faux ailleurs. Une reformulation non chiffrée
   (« rapides, sans DB ni dev server ») est possible — c'est un geste sur un artefact
   partagé, donc un ticket à part.
2. **Accepter le coût et ne rien changer** : ~10 s deux fois par `/send`, sur un dépôt
   qui en fait quelques-uns par jour. L'énoncé reste faux ici, et le prochain lecteur le
   découvrira au chronomètre.
3. **Traiter la cause plutôt que l'énoncé** : `sdd-preflight-coherence.test.js` porte à
   lui seul 90 % du coût. Le sortir du filet (entrée d'exception motivée) ramènerait la
   sélection sous la seconde — mais retirerait du filet un test qui garde l'outil de
   préflight, ce qui va contre l'objet même de ce ticket.

### E1 (finding 11) — mécaniser le contrôle des références pendantes, mais pas avant le finding 3
→ Traitée par SKILL-73 (2026-08-25).

**Ce que la gate a trouvé.** Le dépôt possède déjà, pour **un seul** renommage
(SKILL-57), un contrôle mécanisé des références pendantes : `git grep --untracked -l`
sur l'ancien nom, avec une liste `EXEMPTED` motivée — `__tests__/commands-shape-coherence.test.js`,
groupe M2. SKILL-65 en fait **18** et retombe sur un `grep -rn` manuel (§ Vérification 4),
c'est-à-dire un contrôle ponctuel sans témoin.

**Ce qui le rend vrai.** Ce contrôle manuel a **déjà échoué sur ce commit** : trois
références pendantes ont survécu au premier jet (finding 2), retrouvées par la gate et
non par la vérification. C'est la forme même que le § Problème 2 de cette spec reproche
à SKILL-10 — « le correctif était ponctuel, sans garde, donc il s'est dégradé sans
témoin ». Le patron réutilisable est à trente lignes de là, dans un fichier déjà joué à
la livraison.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Écrire ce contrôle suppose de
fixer une **liste d'exemptions** : les citations verbatim de specs livrées (finding 8,
corrigé en restaurant les noms d'époque) doivent y figurer, et surtout les trois sites de
`specs/skill-62.md` — dont le sort est **précisément** ce que le finding 3 laisse à
arbitrer. Le construire maintenant figerait une politique d'exemption sur un point
encore ouvert.

**Issues possibles, non tranchées.**

1. **Ouvrir un ticket de suite**, à instruire **après** la clôture du finding 3, qui
   porte le contrôle mécanisé et sa liste d'exemptions.
2. **L'ajouter ici**, en tranchant le finding 3 dans le même geste — plus rapide, mais
   c'est faire décider par l'implémentation ce qui relève de l'arbitrage.
3. **S'en tenir au contrôle manuel** : le moins cher, et le seul dont on sache déjà
   qu'il a échoué une fois sur ce ticket même.
