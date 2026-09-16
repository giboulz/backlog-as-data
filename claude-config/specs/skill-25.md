---
id: SKILL-25
title: prompts/ : sortir les trois templates du skill vers des fichiers pointes par le prompt d appel
type: ticket
status: shipped
priority: should
epic: prompt-hors-skill
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-08-20
---

# SKILL-25

## Problème

`/sdd-run-ticket` demande à l'orchestrateur d'être une **photocopieuse verbatim sur un
contexte long** : à chaque lancement il recopie ~10 000 caractères de template
implémenteur (Template A ou B), puis le template relecteur pour chaque relecteur.
Mesuré sur une session réelle de 18 lancements (épic `prompt-hors-skill`, § Problème) :
à partir du **10ᵉ** spawn le prompt perd **30 %** de sa masse, et la section perdue est
« Si tu es repris avec des findings » — celle qui porte les exceptions fermées
E1/E2/E3, l'interdiction de rejet silencieux et le format de la table de dispositions.
Les implémenteurs 10 à 18 ont donc été repris avec des findings **sans les règles qui
encadrent leur traitement**, et rien ne l'a signalé. La dégradation commence **avant**
la compaction : la cause est la **distance** (~1000 messages) entre l'injection du
template et sa recopie, pas la perte de contexte.

Ce ticket est le **correctif central** de l'épic (forme C, arbitrage C1) : ce qui est
invariant cesse d'être recopié et devient un **fichier que le sous-agent lit
lui-même**. L'orchestrateur ne transmet plus que les variables. La fidélité devient
**structurelle** — il n'y a plus de recopie, donc plus rien à rater.

### Préalable D6, vérifié avant d'écrire cette spec

L'épic conditionnait la forme C à une question non vérifiée : **un sous-agent lancé en
`isolation: "worktree"` peut-il lire un chemin absolu hors de son worktree, et écrire
hors de tout dépôt ?** Le Template A documente aujourd'hui un refus des chemins absolus
(« Si un outil refuse un chemin **absolu**, c'est que tu pointes hors de ton
worktree → repasse en **relatif** »), et le cycle de SKILL-29 ne répondait pas à la
question : il tournait en cross-repo, donc **sans** `isolation`.

Sonde réelle, le **2026-08-20**, sur un sous-agent lancé en `isolation: "worktree"`
(worktree attribué `…/worktrees/agent-<id>`, branche `worktree-agent-<id>`) :

| Essai | Résultat |
|---|---|
| `Read` sur un chemin absolu **hors de tout dépôt git** | **succès** (jeton relu) |
| `Read` sur un chemin absolu **dans un autre dépôt git** (`~/.claude/specs/…`) | **succès** (517 lignes rendues) |
| `Read` avec séparateurs POSIX (`C:/…`) | **succès** |
| `cat` via Bash sur le même chemin absolu | **succès** |
| `Write` sur un chemin absolu **hors de tout dépôt** | **succès** |
| écriture via Bash hors de tout dépôt | **succès** |

**Conclusion : la forme C est réalisable.** La lecture par chemin absolu hors du
worktree isolé — le mécanisme dont dépend tout ce ticket — fonctionne, par l'outil
`Read` comme par Bash, en séparateurs Windows comme POSIX.

⚠️ **Ce que la sonde n'établit PAS**, et qu'il ne faut donc pas conclure : elle n'a
**pas** tenté d'écrire dans un autre worktree du même dépôt, ni dans un checkout live.
La prose du Template A sur le refus des chemins absolus **en écriture** n'est donc ni
confirmée ni infirmée : elle est **déplacée telle quelle**, pas réécrite. Une seule
phrase de réconciliation est ajoutée (voir Décision), parce que le mode d'emploi est
désormais lui-même lu par un chemin absolu hors du worktree — une contradiction
apparente qu'un agent ne doit pas avoir à arbitrer seul.

## Décision

Trois fichiers **maintenus à la main** (D1), lus par le sous-agent lui-même :

| Fichier | Lu par | Contenu |
|---|---|---|
| `prompts/impl-same.md` | implémenteur, mode « même repo » | l'actuel Template A |
| `prompts/impl-cross.md` | implémenteur, mode cross-repo | l'actuel Template B |
| `prompts/reviewer.md` | relecteur (tous dosages) | l'actuel template figé **plus les 4 axes** |

Le prompt d'appel devient un **pointeur + les variables**, ≤ **25 lignes** (D9).

⛔ **`prompts/aggregator.md` n'est pas de ce ticket** : il est livré par SKILL-26.

### Le pointeur — comment le sous-agent trouve son mode d'emploi

D4 : **le chemin du fichier de prompt n'est pas une variable.** Il est écrit en dur dans
le prompt d'appel, et l'agent le **résout lui-même** depuis son propre home, par
l'idiome déjà en usage à l'Étape 6.8 pour l'écrivain de mesures :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','prompts','impl-same.md'))"
```

- **Jamais un `~/…` passé à un binaire** : non portable sous PowerShell (`CLAUDE.md`
  global, et D2 de SKILL-07 — déjà verrouillé par `commands-shape-coherence.test.js`).
- **Jamais un chemin relatif** : l'agent travaille dans le worktree d'un autre dépôt.
- **Jamais le chemin du worktree de l'agent** : un implémenteur d'un ticket
  `claude-config` a une copie de `prompts/*.md` dans **son** worktree. Il doit lire
  celle du **home** — le mode d'emploi en vigueur, pas celui qu'il est peut-être en
  train d'éditer.

Conséquence assumée, identique à celle du skill lui-même : `~/.claude` est un checkout
**live**, donc `prompts/*.md` est lu **à chaud** par les agents des autres dépôts. Une
édition prend effet au **prochain** lancement, jamais sur un agent en vol (il a lu le
fichier à son Étape 0). C'est le statut qu'ont déjà `commands/*.md` et le `CLAUDE.md`
global — pas une nouvelle classe de couplage.

### Le mode de défaillance que la forme C introduit, et sa fermeture

Un agent qui **ne lit pas** le fichier improviserait tout le SDD. C'est le seul risque
neuf de ce ticket, et il se ferme dans le prompt d'appel, en une consigne :

> ⛔ Si tu ne peux pas lire ce fichier, **ARRÊTE-TOI** et signale-le. N'improvise pas
> la suite, ne travaille pas de mémoire.

Et, côté mode d'emploi implémenteur, par un **accusé de lecture** : le bloc de
`## Rapport final attendu` gagne une ligne

```
Mode d'emploi : impl-same-XXXX
```

où `XXXX` est un code court **choisi une fois**, distinct entre `impl-same.md` et
`impl-cross.md`, et qui **n'apparaît nulle part dans `commands/sdd-run-ticket.md`** —
donc indevinable depuis le seul prompt d'appel. Sa raison d'être est exactement celle,
déjà écrite, de la ligne `Modèle utilisé :` : rendre vérifiable **par l'utilisateur**,
sur le rapport final, un fait que l'agent seul connaîtrait.

⛔ **Pas d'accusé dans `prompts/reviewer.md`** : son format de sortie est délibérément
**fermé** (« Ton rapport ne contient que des findings et le `TOTAL:` »). Une ligne de
plus y serait lue comme du contenu, fausserait le comptage `R` et perturberait
l'agrégateur de SKILL-26.

⚠️ **Le contrôle mécanique de cet accusé par l'orchestrateur n'est pas de ce ticket** :
il exigerait une étape de vérification dans `commands/sdd-run-ticket.md`, au-delà de ce
que D4 et D9 demandent. Voir Hors-scope.

### Le prompt d'appel — forme et liste fermée de variables (D4)

Quatre blocs, chacun repéré par un marqueur-commentaire stable et délimité par
**quatre** backticks (ils contiennent un extrait à trois) :

| Marqueur | Quand | Variables |
|---|---|---|
| `<!-- APPEL:impl-same -->` | mode « même repo » | `<TICKET-ID>` · `<ABSOLUTE_SPEC_PATH>` · `<effort>` |
| `<!-- APPEL:impl-cross -->` | mode cross-repo | les trois ci-dessus **plus** `<chemin_worktree>` · `<branche_cible>` |
| `<!-- APPEL:reviewer-light -->` | dosage `light` | `<TICKET-ID>` · `<ABSOLUTE_SPEC_PATH>` · `<WORKTREE_IMPL>` · `<SHA_IMPL>` |
| `<!-- APPEL:reviewer-deep -->` | dosage `deep` | les quatre ci-dessus **plus** `<AXE_PRIORITAIRE>` |

Les anciens marqueurs `<!-- TEMPLATE:same-repo -->` / `<!-- TEMPLATE:cross-repo -->`
sont **renommés** : ils ne repèrent plus un template, mais un prompt d'appel. Le
renommage rend honnête le rouge du test qui les cherche.

**Lecture de D4 retenue** (interprétation, pas réouverture) : la liste fermée
`TICKET_ID · ABSOLUTE_SPEC_PATH · EFFORT · WORKTREE_PATH · TARGET_BRANCH` décrit le
prompt d'appel de l'**implémenteur** — elle ne porte ni `SHA_IMPL` ni `WORKTREE_IMPL`,
sans lesquels un relecteur ne peut pas faire son assertion de localisation, et elle
porte `EFFORT`, qui n'a pas de sens pour un relecteur épinglé. Le prompt d'appel du
relecteur **conserve donc ses quatre substitutions mécaniques actuelles**, perd
`<AXES>` (les axes deviennent invariants) et gagne, en `deep` seulement, l'index de
lentille que D4 nomme explicitement. Les noms de jetons déjà en usage dans le skill
(`<effort>`, `<chemin_worktree>`, `<branche_cible>`) sont **conservés tels quels** :
les renommer en majuscules toucherait les Étapes 4.5 et 5.7, hors du périmètre.

**Deux blocs relecteur plutôt qu'un bloc et une ligne conditionnelle.** En `light`
aucune lentille n'est attribuée (le relecteur unique balaie les 4 axes dans l'ordre) ;
en `deep` chacun en reçoit une. Un bloc unique dont on retire une ligne selon le dosage
est exactement la **chirurgie** que SKILL-12 a supprimée (« chaque template est complet
et autonome »). Coût assumé : ~12 lignes dupliquées, tenues cohérentes par test.

### Ce que les fichiers d'invariant contiennent

Le texte actuel des trois templates, **déplacé verbatim**, aux différences suivantes et
à aucune autre :

1. **En-tête.** Une ligne de titre, un sentinel de propriété (« artefact de
   `claude-config` — toute modification passe par un ticket `SKILL-NN` ; lu à chaud par
   les sous-agents, une édition prend effet au prochain lancement »), et une phrase
   disant au lecteur pourquoi il est là : ce fichier est la source de vérité de sa
   conduite.
2. **Une section `## Substitutions — les valeurs que ton prompt d'appel te donne`**,
   qui lie chaque jeton à l'étiquette sous laquelle le prompt d'appel le fournit
   (`<TICKET-ID>` → la ligne **Ticket**, etc.). Elle sert trois fois : au lecteur, à la
   convention « Substitutions » de `commands-shape-coherence.test.js` (F3), et au
   contrôle croisé invariant ↔ prompt d'appel (voir Tests).
   ⚠️ Le titre et la liste doivent former **un seul bloc sans ligne vide** : F3 cherche
   le mot « Substitutions » dans le **paragraphe** qui porte les jetons.
3. **Les lignes d'en-tête substituées** (« Chemin spec (absolu) : … », « Effort
   attendu : … ») disparaissent du corps : leurs valeurs arrivent par le prompt d'appel
   et sont référencées par jeton.
4. **L'énumération d'effort périmée est retirée, pas corrigée** : le parenthétique
   `(none = direct ; think/think-hard/ultrathink = réfléchis avant de coder)` cite un
   vocabulaire mort depuis BLG-01. On ne **recopie pas une liste fausse dans un fichier
   neuf** ; on écrit « calibre ta profondeur de réflexion là-dessus », qui ne nomme
   aucun vocabulaire. ⛔ Cela ne préempte pas SKILL-27, qui possède la correction de
   l'énumération de l'**Étape 2** et de `commands/backlog.md`.
5. **Une phrase de réconciliation** dans « Outils de fichiers » du mode d'emploi
   `impl-same` : le mode d'emploi lui-même est lu par un **chemin absolu hors du
   worktree**, en lecture seule, et c'est la seule exception à la règle des chemins
   relatifs. Sans elle, l'agent lit une consigne que son propre premier geste
   contredit.
6. **L'accusé de lecture** (voir ci-dessus), dans les deux modes d'emploi implémenteur
   uniquement.
7. **`prompts/reviewer.md` absorbe les 4 axes** : `<AXES>` cesse d'être une injection.
   L'invariant dit aussi quoi faire quand **aucune** lentille n'est donnée (dosage
   `light`) — balayer les quatre dans l'ordre.

### Ce que `commands/sdd-run-ticket.md` perd et gagne

**Perd** : les deux blocs de template implémenteur, le template relecteur, la section
« Les 4 axes (à injecter en `<AXES>`) », et la prose de recopie (« recopie le Template
A ci-dessous, verbatim, placeholders substitués », l'avertissement sur les quatre
backticks qui n'a plus d'objet à cet endroit).

**Gagne** : les quatre blocs de prompt d'appel, leurs paragraphes « Substitutions », et
une ligne doctrinale qui ferme la boucle — ⛔ **ne recopie jamais le contenu d'un mode
d'emploi dans un prompt d'appel** : c'est la recopie que ce dispositif supprime.

**Change, parce que le déplacement le contredit** : l'Étape 6.5 dit aujourd'hui
« Applique la section « Si tu es repris avec des findings » **de ton prompt initial** ».
Cette section n'est plus dans le prompt initial. Le message de reprise dit désormais
**de ton mode d'emploi**, et ajoute une phrase qui vaut à elle seule le ticket :
**« ton mode d'emploi est un fichier : relis-le plutôt que de te fier à ta mémoire »** —
la reprise est précisément l'endroit où la section perdue manquait.

⚠️ **Rien d'autre n'est touché dans le skill.** En particulier : l'Étape 6.8
(SKILL-29), l'Étape 6.7 (SKILL-32), le tableau effort→palier, le contrat de `/send`,
les hooks.
⚠️ Le jeton `<PROMPT_TEMPLATE>` est **conservé** (il est exempté par F3) plutôt que
renommé : le renommer imposerait de toucher la liste `EXEMPT` sans rien gagner.
⚠️ `review-log-wiring-coherence.test.js` interdit la chaîne `Étapes 6.2 à 6.7` **partout** dans
le fichier : ne pas la réintroduire en réécrivant une plage d'étapes.

### Couverture de forme : `prompts/` entre dans le périmètre scanné

`commands-shape-coherence.test.js` scanne `commands/` et `skills/`. Les ~490 lignes
déplacées **sortiraient donc silencieusement** de F1 (dollar-chiffre), F2 (`bash -n`
sur chaque bloc, y compris les blocs imbriqués — vérifié : `extractBashBlocks` les
attrape aujourd'hui), R1 (placeholder nu en fin de ligne) et F3 (placeholder déclaré).
Perdre cette couverture en déplaçant du texte est une régression, pas un effet de bord
acceptable : **`SCAN_DIRS` gagne `prompts`**, et un test vérifie que les fichiers
d'invariant sont bien dans la liste balayée.

⚠️ Note de propriété : la table de l'épic attribue ce fichier de test à SKILL-27. Ce
ticket n'y fait **que** l'ajout ci-dessus, imposé par D8 (« chaque ticket réécrit dans
son propre commit les tests dont il contredit l'assertion ») ; le plafond de taille
reste à SKILL-27.

### Verrou de fin de ligne

`.gitattributes` gagne `prompts/*.md text eol=lf`. Deux raisons : les assertions de
cohérence portent sur des ancres **multi-lignes** (le bloc `npm install` de B), et
SKILL-27 mesurera une **taille** — une dérive CRLF/LF la ferait bouger sans qu'aucun
mot ne change. Le verrou ne dispense pas de normaliser à la lecture dans les tests
(convention déjà en place) : les deux protègent des choses différentes.

## Portée

- **`prompts/impl-same.md`**, **`prompts/impl-cross.md`**, **`prompts/reviewer.md`** —
  nouveaux, maintenus à la main, sans frontmatter.
- **`commands/sdd-run-ticket.md`** — Étape 6 (blocs d'appel implémenteur et doctrine),
  Étape 6.3 (bloc d'appel relecteur, retrait du template et des axes), Étape 6.5 (le
  renvoi au mode d'emploi). Rien d'autre.
- **`__tests__/impl-templates-coherence.test.js`** — réécrit (même commit, D8).
- **`__tests__/sdd-reviewer-wiring-coherence.test.js`** — étendu (les 7 ancres existantes restent
  vraies et ne sont pas relâchées).
- **`__tests__/commands-shape-coherence.test.js`** — `SCAN_DIRS` gagne `prompts`, plus
  le test de couverture correspondant.
- **`.gitattributes`** — une ligne.

Inchangés, et à vérifier verts : `effort-mapping-coherence.test.js` (ses deux
`not.toContain('## Discipline SDD')` deviennent le garde-fou anti-re-duplication dans
les agent-defs — D1), `review-log-wiring-coherence.test.js`, `agent-defs-coherence.test.js`,
`sdd-preflight-coherence.test.js`, `review-log-write-coherence.test.js`, `review-log-baseline-coherence.test.js`.

## Hors-scope

- **`prompts/aggregator.md` et l'agrégation des findings** (D6) : SKILL-26.
- **Le plafond de taille du skill** et la compression de sa prose (D9) : SKILL-27.
- **L'énumération d'effort périmée de l'Étape 2** et de `commands/backlog.md` :
  SKILL-27. Ce ticket se contente de ne pas la recopier ailleurs.
- **`EXPECTED_PROMPT_SECTIONS` de `tools/review-log/baseline.mjs`** : **ne pas y
  toucher.** SKILL-29 l'écrit noir sur blanc — après ce ticket les sections vivront
  dans `prompts/*.md` et seront **légitimement absentes** du prompt d'appel ; le champ
  enregistre ce qui a été émis, il ne le juge pas. Voir Vérification : leur passage à
  `false` et la chute de `prompt.length` sont la **preuve mesurée** que le ticket a
  atterri.
- **Le contrôle mécanique de l'accusé de lecture par l'orchestrateur** : il demanderait
  une étape de vérification dans le skill, au-delà de ce que D4 et D9 exigent. À ouvrir
  en ticket si un rapport sans accusé est observé.
- **La correction du `subagentTokens` du baseline commité** (défaut connu, facteur
  2,13×) : décision de l'utilisateur, hors de toute chaîne.
- **Les agent-defs, leur générateur, `preflight.mjs`, le contrat de `/send`, les hooks
  backlog** (D7).
- **La forme A** (réinvoquer le skill à chaque ticket) reste un palliatif de conduite ;
  elle ne s'écrit nulle part ici.

## Tests

⚠️ Chaque assertion porte en commentaire la **mutation** qui doit la faire rougir (D3,
convention déjà en usage dans `impl-templates-coherence.test.js` et
`commands-shape-coherence.test.js`). Le rapport final liste les mutations réellement
appliquées et leur résultat.

⚠️ **D3, appliqué sans exception** : toute liste de contrôle (sections obligatoires,
ancres, jetons attendus) est **déclarée dans le test**, jamais importée de la source
qu'elle contrôle — ni de `baseline.mjs`, dont `EXPECTED_PROMPT_SECTIONS` doit pouvoir
diverger. La duplication est **voulue** et doit être commentée comme telle.

⚠️ Toute lecture de fichier est **normalisée CRLF → LF** avant assertion.

### `__tests__/impl-templates-coherence.test.js` (réécrit)

**1. Les deux modes d'emploi existent et sont autonomes**
- `prompts/impl-same.md` et `prompts/impl-cross.md` existent, non vides, **sans
  frontmatter** (pas de `---` en première ligne). ⚠️ Mutation : les supprimer.
- Les deux fichiers sont **différents** l'un de l'autre.
- Chacun porte le sentinel de propriété (`claude-config`, `SKILL-NN`).

**2. Sections obligatoires — liste déclarée dans le test (D3)**
Les 9 titres du mode d'emploi implémenteur (`## Étape 0`, `## Étape 0.1`,
`## Étape 0.5`, `## Outils de fichiers`, `## Discipline SDD`,
`## Si tu es repris avec des findings`, `## Garde-fous génériques`,
`## Rapport final attendu`, `## Si tu te trouves bloqué`) **plus** la section
`## Substitutions`, présents dans **A et dans B**. ⚠️ Mutation, une par entrée :
retirer cette section d'un seul des deux fichiers.
⚠️ Comparaison **en début de ligne**, pas `includes` : `## Étape 0` est un préfixe de
`## Étape 0.1`, un `includes` rendrait la seconde assertion trivialement vraie.

**3. Ancres communes** (reprises telles quelles de la version SKILL-12) :
`## Discipline SDD` · `Si tu es repris avec des findings` · `ARRÊTE-TOI` ·
`Modèle utilisé :` · `N'écris JAMAIS de fichiers via`. ⚠️ Mutation : en retirer une
d'un seul fichier (mode « on a corrigé A, oublié B »).

**4. Ancres propres à A, absentes de B** : `.agent_worktree_probe_` ·
`git rebase main` · `chemins RELATIFS`. Les deux sens sont testés. ⚠️ Mutation :
ajouter `.agent_worktree_probe_` à B (croisement A→B).

**5. Ancres propres à B, absentes de A** : `<branche_cible>` · le **bloc bash**
`npm install` inconditionnel (pas la sous-chaîne nue — A en parle au conditionnel) ·
`chemins ABSOLUS`. ⚠️ Mutation : ajouter à A le bloc `npm install` inconditionnel.

**6. Anti-re-duplication — le skill ne porte plus le mode d'emploi**
`commands/sdd-run-ticket.md` ne contient **plus** les ancres de **corps** du mode
d'emploi : `.agent_worktree_probe_` · `git rebase main` ·
`Tu as carte blanche dans le worktree` · `N'écris JAMAIS de fichiers via` ·
`Modèle utilisé :`. C'est le pendant, côté skill, des deux
`not.toContain('## Discipline SDD')` de `effort-mapping-coherence.test.js` (D1). ⚠️ Mutation :
recoller un template dans le skill « pour que l'agent l'ait sous les yeux ».
⚠️ **La liste ne contient aucun titre de section** : le skill garde le droit de
**nommer** « Si tu es repris avec des findings » (l'Étape 6.5 y renvoie). Interdire le
titre interdirait le renvoi — le test doit viser le corps, pas la référence.

**7. Le prompt d'appel tient en ≤ 25 lignes (D9)**
Pour chacun des quatre blocs `<!-- APPEL:* -->` : marqueur présent, suivi d'une fence à
quatre backticks, contenu **≤ 25 lignes**. ⚠️ Mutation : rallonger un bloc à 26 lignes.
⚠️ Un marqueur non suivi d'une fence rend `null` et **rougit explicitement** — jamais
une chaîne vide qui passerait tous les `includes`.

**8. Le prompt d'appel pointe, et dit quoi faire s'il ne peut pas lire**
Chaque bloc implémenteur : nomme son fichier (`impl-same.md` / `impl-cross.md`),
ordonne la lecture **avec l'outil Read** et **en entier**, contient la commande de
résolution par `homedir()`, et porte la consigne d'**arrêt** en cas de lecture
impossible. ⚠️ Mutations : retirer l'ordre d'arrêt (l'agent improviserait tout le
SDD) ; remplacer la résolution par un `~/…` (non portable, déjà interdit par D2 de
SKILL-07) ; croiser les fichiers (le bloc `same` pointant `impl-cross.md`).

**9. Liste fermée de variables (D4)**
L'ensemble des jetons `<…>` de chaque bloc d'appel est **exactement** la liste attendue,
déclarée dans le test. ⚠️ Mutation, deux sens : ajouter une 4ᵉ variable au bloc `same`
(toute variable supplémentaire est un ticket) ; en retirer une.
⚠️ Assertion complémentaire : **le chemin du mode d'emploi n'est pas une variable** —
aucun jeton du bloc ne le porte.

**10. Contrôle croisé invariant ↔ prompt d'appel**
Pour chaque couple (mode d'emploi, bloc d'appel) : l'ensemble des jetons déclarés dans
la section « Substitutions » du mode d'emploi **égale** l'ensemble des jetons du bloc
d'appel. ⚠️ Mutation : renommer un jeton d'un seul côté — c'est le trou qui laisserait
un agent lire une consigne dont la valeur n'est jamais fournie.

**11. Accusé de lecture**
Chaque mode d'emploi implémenteur porte **exactement une** ligne
`Mode d'emploi : impl-(same|cross)-<code>`, les deux codes sont **distincts**, et
**aucun des deux n'apparaît dans `commands/sdd-run-ticket.md`**. ⚠️ Mutations : rendre
les deux codes identiques ; écrire le code dans le prompt d'appel (il deviendrait
devinable sans lire le fichier).
Et : `prompts/reviewer.md` ne porte **aucun** accusé (son format de sortie est fermé).

### `__tests__/sdd-reviewer-wiring-coherence.test.js` (étendu)

Les 7 ancres SKILL-23 existantes restent, **inchangées et vertes** — si l'une rougit,
c'est la réécriture de l'Étape 6.3 qui est fautive, pas l'ancre. Ajouts :

- `prompts/reviewer.md` existe, sans frontmatter, avec ses sections obligatoires
  déclarées dans le test : `## Étape 0` · `## Étape 1` · `## Étape 2` ·
  `## ⛔ Interdictions absolues` · `## Axes de relecture` ·
  `## Format de sortie IMPOSÉ` · `## Substitutions`. ⚠️ Mutation, une par entrée.
- Il porte **les 4 axes en entier** (une ancre par axe) et la consigne « tu les reçois
  TOUS ». ⚠️ Mutation : en retirer un — c'est précisément ce que l'ancienne injection
  rendait possible.
- Il porte le format de sortie imposé, la ligne `TOTAL:`, l'interdiction d'écrire et
  l'interdiction des remarques « en passant ». ⚠️ Mutation : retirer l'interdiction
  d'écrire d'un relecteur réputé read-only.
- Il dit quoi faire **sans lentille** (dosage `light`). ⚠️ Mutation : retirer la
  phrase — le relecteur `light` resterait devant un `<AXE_PRIORITAIRE>` non résolu.
- L'Étape 6.3 **ne contient plus** le corps du template relecteur (ancres :
  `Format de sortie IMPOSÉ`, `TOTAL:`, `Interdictions absolues`), et **`<AXES>`
  n'apparaît plus nulle part dans le skill**. ⚠️ Mutation : réintroduire l'injection.
- L'Étape 6.3 nomme `prompts/reviewer.md` et ordonne sa lecture.
- Le bloc `APPEL:reviewer-deep` porte `<AXE_PRIORITAIRE>`, le bloc
  `APPEL:reviewer-light` ne le porte **pas**. ⚠️ Mutation : mettre la lentille dans le
  bloc `light` — le relecteur unique cesserait de balayer les quatre axes à égalité.

### `__tests__/commands-shape-coherence.test.js` (étendu)

- `listCommandFiles()` **inclut** `prompts/impl-same.md`, `prompts/impl-cross.md` et
  `prompts/reviewer.md`. ⚠️ Mutation : retirer `prompts` de `SCAN_DIRS` → ~490 lignes
  quitteraient F1/F2/R1/F3 en silence. Assertion **comportementale** (sur la liste
  rendue), jamais sur la constante elle-même : un test qui lit la constante qu'il
  contrôle se valide contre lui-même (D3).
- F1, F2, R1 et F3 s'appliquent alors aux trois fichiers **sans logique dupliquée** :
  aucun cas propre à écrire, mais le rapport final doit constater qu'ils y tournent
  (nombre de blocs `bash` effectivement passés à `bash -n` dans `prompts/`).
- ⚠️ Piège à vérifier pendant l'implémentation, pas après : F3 exige que **tout** jeton
  déclaré apparaisse **au moins une fois hors de sa déclaration**. Les jetons
  `<ABSOLUTE_SPEC_PATH>` et `<effort>` doivent donc être **utilisés** dans le corps du
  mode d'emploi (la Discipline SDD nomme la spec par son jeton, la consigne d'effort
  nomme `<effort>`), pas seulement listés.

### Non-régression, sans modification

`effort-mapping-coherence.test.js` · `review-log-wiring-coherence.test.js` · `agent-defs-coherence.test.js`
· `sdd-preflight-coherence.test.js` · `review-log-write-coherence.test.js` · `review-log-baseline-coherence.test.js`
restent **verts sans être touchés**. Un rouge sur l'un d'eux est un défaut de ce
ticket, pas un test à réécrire (D8).

## Vérification

`npm test` **vert avant commit**, sur la suite **entière** — le `main` de
`claude-config` est un checkout live, un `npm test` rouge y est une panne (D8).

⚠️ `claude-config` place ses worktrees **hors** de son arborescence et `node_modules/`
y est gitignoré : `npm install` est un préalable **explicite** dans le worktree, pas un
no-op (`CLAUDE.md`, § environnement de test). Vérifier avant de présumer :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

Vérifications manuelles attendues dans le rapport final :

1. **La résolution du chemin marche vraiment sur cette machine** : lancer la commande
   `node -e` de chacun des prompts d'appel et constater que chacune imprime un chemin
   **qui existe**. Une faute de frappe dans un segment donnerait un chemin plausible et
   introuvable, et l'agent s'arrêterait — à chaque lancement.
2. **Le compte de lignes de chacun des quatre blocs d'appel**, chiffre par chiffre,
   face au plafond de 25 (D9).
3. **Le diff de déplacement est bien un déplacement** : pour chacun des trois fichiers,
   la liste **exhaustive** des différences avec le template d'origine, chacune
   rattachée à l'un des 7 points de « Ce que les fichiers d'invariant contiennent ».
   Toute différence non rattachable est une dérive à annuler.
4. **Les mutations D3 réellement appliquées**, avec leur rouge constaté et le retour au
   vert. Au minimum : la mutation anti-re-duplication (point 6), la mutation de contrôle
   croisé (point 10) et la mutation `SCAN_DIRS`.
5. **`prompts/` n'est pas un répertoire réservé par le harnais** : vérifier qu'aucun
   comportement de Claude Code ne charge `~/.claude/prompts/` automatiquement (le
   répertoire n'existe pas aujourd'hui). Si c'était le cas, le nom serait à changer — et
   ce serait une escalade E1, pas une décision d'implémentation.

⚠️ **Ce que le cycle de ce ticket ne peut pas vérifier**, et qu'il ne faut donc pas
prétendre : l'orchestrateur qui lance SKILL-25 lit le skill **tel qu'il est sur disque
à l'invocation**, c'est-à-dire l'**ancienne** forme. La forme C n'est réellement
exercée qu'au **maillon suivant** (SKILL-27). C'est le « risque de conduite » nommé par
l'épic ; le palliatif reste la réinvocation du skill à chaque maillon.

**Observation attendue au premier cycle qui utilisera la nouvelle forme** — à constater,
pas à corriger : le fichier de mesure de SKILL-29 rapportera un `prompt.length` d'un
ordre de grandeur plus petit et **toutes** les entrées de `prompt.sections` à `false`.
C'est la preuve mesurée que ce ticket a atterri, pas une régression : les sections
vivent désormais dans `prompts/*.md`, et `baseline.mjs` reste **inchangé**.
