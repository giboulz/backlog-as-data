---
id: SKILL-26
title: Findings agreges : agregateur vierge apres les relecteurs, liste dedupliquee sans attribution
type: ticket
status: shipped
priority: should
epic: prompt-hors-skill
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-22
---

# SKILL-26

## Problème

Aujourd'hui, **c'est l'orchestrateur qui fusionne** les rapports de relecteurs. Le
skill le lui prescrit à l'Étape 6.5 : *« Fusionne les doublons entre rapports (`R`
remontées → `U` findings uniques), numérote les uniques de 1 à `U` »*.

### Ce que ça coûte, mesuré

Journée du 2026-08-21, 8 tickets livrés, dosages `light` et `deep` mélangés :

| Ticket | Dosage | R | U |
|---|---|---|---|
| SKILL-39 | light | 1 | 1 |
| SKILL-40 | deep | 9 | 5 |
| SKILL-36 | light | 3 | 3 |
| SKILL-41 | deep | 10 | 5 |
| SKILL-42 | deep | 6 | 4 |
| SKILL-43 | light | 2 | 2 |
| SKILL-44 | deep | 9 | 5 |
| BLG-07 | light | 1 | 1 |
| **Total** | | **41** | **26** |

**Quinze fusions faites à la main**, toutes en dosage `deep`, sur des rapports de
plusieurs centaines de mots chacun — puis les 26 uniques **recopiés verbatim** dans
le message de reprise.

Trois défauts, du plus mécanique au plus grave :

1. **C'est de la recopie sur contexte long** — exactement ce que cet épic supprime
   ailleurs. Un orchestrateur au 8ᵉ ticket d'une session recopie 5 findings de
   plusieurs paragraphes ; rien ne garantit qu'il n'en abrège aucun.
2. **La fusion est un jugement, sur un diff que l'orchestrateur n'a pas lu.** Décider
   que deux findings de deux relecteurs sont « le même » demande de comprendre le
   code — ce que la discipline lui interdit précisément d'avoir fait. Le 2026-08-21,
   plusieurs fusions ont été décidées sur la seule ressemblance des titres.
3. **`R` et `U` sont annoncés par celui qui les produit.** L'orchestrateur calcule
   `U = disposés` honnêtement, mais `R → U` repose sur son propre découpage : il
   atteste d'une opération dont il est l'auteur. C'est le trou que **SKILL-06** a
   fermé un étage plus bas (l'implémenteur n'atteste plus de sa propre revue) et qui
   subsiste ici.

### Et la correction naïve est interdite

Relayer les rapports **par relecteur** — sans fusion — rendrait à l'implémenteur le
nombre de relecteurs et le dosage. C'est l'objection **C6** de l'épic, arbitrée
« objection juste, conception refaite » : ça rouvrirait le trou de SKILL-06.

## Décision

**Transcription de D6 de l'épic.** Les relecteurs finissent → un **agrégateur vierge**
lit leurs rapports → il rend une liste dédupliquée et renumérotée **sans attribution**,
plus une table d'attribution séparée. L'implémenteur reçoit la liste : il ne sait ni
combien de relecteurs l'ont relu, ni à quel dosage.

### 1. Chaque relecteur écrit son rapport dans un fichier

Le prompt d'appel du relecteur gagne **une** variable : le chemin absolu du fichier
où déposer son rapport. Il continue de le rendre aussi en sortie — l'orchestrateur y
lit le compte `TOTAL: <n>` pour calculer `R` sans ouvrir les fichiers.

⛔ **Ce fichier vit hors de tout dépôt** — répertoire temporaire, jamais dans le
worktree relu. La garantie read-only de la gate est le `git status --porcelain`
avant/après (Étapes 6.2 et 6.4) : un rapport écrit dans le worktree la détruirait, et
l'Étape 6.4 s'arrêterait sur « un relecteur a écrit ».

⛔ **Un fichier par relecteur, jamais un fichier commun.** D6 est explicite : avec un
fichier partagé, le 3ᵉ relecteur lirait le 1ᵉʳ, et l'indépendance des lentilles — toute
la valeur du `deep` — serait détruite.

⚠️ **Son agent-def le lui interdit aujourd'hui — et cette phrase est corrigée par ce
ticket.** `tools/agent-defs/generate.mjs:140` (`REVIEWER_SHARED.body`) fait dire à
`agents/sdd-reviewer.md` : *« Suis à la lettre le prompt reçu : tu rapportes, tu ne
corriges rien, tu n’écris aucun fichier. »* Laissée telle quelle, elle contredit
frontalement ce que ce paragraphe demande — et elle le fait depuis le **system
prompt**, là où ni le prompt d'appel ni le mode d'emploi ne peuvent la joindre.

**Mesuré** (2026-08-22, sous-agent `sdd-reviewer` jetable, prompt d'appel autoportant) :
le relecteur a écrit quand même, en interprétant l'interdiction comme portant sur le
code relu — puis a signalé de lui-même, sans sollicitation : *« cette phrase du
paramétrage gagnerait à être précisée ("n'écris aucun fichier du dépôt"), sinon un
futur relecteur pourrait légitimement refuser. »* n = 1 favorable, avec aveu de
fragilité. Le mode de défaillance n'est d'ailleurs pas seulement le refus : un
relecteur qui tranche mal écrit **dans le worktree**, et la gate de l'Étape 6.4
s'arrête alors sur « un relecteur a écrit » — cycle perdu pour une phrase.

**Geste** : préciser cette chaîne de `REVIEWER_SHARED.body` en « aucun fichier **du
dépôt relu** », puis régénérer (`node tools/agent-defs/generate.mjs`). C'est une
exception à D7 : elle est arbitrée et bornée au § Décision 3.

### 2. L'agrégateur

Spawné par l'**orchestrateur**, après le contrôle d'intégrité de l'Étape 6.4, **jamais
avant** : agréger des rapports dont on n'a pas encore constaté qu'ils sont recevables
(ligne `TOTAL:` présente) reviendrait à agréger une relecture qui n'a pas eu lieu.

Il reçoit **les chemins des rapports**, pas leur contenu — c'est tout l'objet : plus
aucune recopie par l'orchestrateur. Son mode d'emploi est un **fichier**,
`prompts/aggregator.md`, qu'il lit lui-même — même dispositif que
`prompts/reviewer.md` et `prompts/impl-*.md` (SKILL-25).

Il rend **deux** choses :

- la **liste agrégée** : findings uniques, renumérotés de 1 à `U`, **sans aucune
  attribution**, chacun recopié verbatim depuis le rapport dont il vient ;
- la **correspondance** : pour chaque finding brut `k` du relecteur `j`, l'unique `i`
  auquel il aboutit. C'est ce qui permet à l'orchestrateur d'exiger que **les `R`
  bruts aient tous une destination** — la discipline « aucun rejet silencieux »,
  appliquée un étage plus haut.

### 3. Le `subagent_type` de l'agrégateur, et l'exception bornée à D7

**D7 déclare les agent-defs et leur générateur intouchables.** Créer un
`sdd-aggregator` reste **interdit** : il faut réutiliser un `subagent_type` existant.

**Retenu : `sdd-reviewer`.** Il n'y avait pas d'arbitrage à rendre — `general-purpose`
n'est pas une option coûteuse, c'est une option **fermée** :
`__tests__/sdd-reviewer-wiring-coherence.test.js:75` assène `expect(raw).not.toContain(
'general-purpose')` sur **tout** `commands/sdd-run-ticket.md`. Or la table de propriété
de l'épic donne ce fichier de test à SKILL-25 · 27, jamais à ce ticket, qui n'y a
aucune autorisation écrite. S'y engager, ce serait rougir un test qu'on n'a pas le
droit de réécrire — et reperdre au passage l'épinglage `opus`/`high` que SKILL-23 a
établi, puisque `general-purpose` hérite du modèle et de l'effort de la session.

`sdd-reviewer` apporte donc la seule propriété qui compte ici, l'épinglage. Restent
**deux** consignes parasites dans son system prompt, et elles ne sont pas cosmétiques :

1. *« tu n’écris aucun fichier »* — traitée au § Décision 1. Elle pèse sur les
   **relecteurs**, pas sur l'agrégateur (qui rend sa sortie en texte et n'écrit rien).
2. *« il te pointe vers ton mode d'emploi (`prompts/reviewer.md`) »* — codé en dur dans
   le même `REVIEWER_SHARED.body`. L'agrégateur héritera donc d'un pointeur system vers
   le **mauvais** mode d'emploi. Son prompt d'appel doit l'écraser explicitement :
   pointer `prompts/aggregator.md` **et** dire que le pointeur du paramétrage ne
   s'applique pas à ce lancement.

⚖️ **Exception à D7, arbitrée le 2026-08-22 (utilisateur).** Le geste 1 modifie
`tools/agent-defs/generate.mjs` et régénère `agents/sdd-reviewer.md`. D7 cède, **et
seulement sur ce point**. Ce qui borne l'exception :

- une **chaîne** de `REVIEWER_SHARED.body`, isolée dans `generate.mjs:122-143` ;
- **un seul** agent-def régénéré — les cinq `sdd-impl-*` ne partagent pas ce body ;
- **aucun renommage**, donc le motif qui avait fait retirer D2 de l'épic (casser le
  registre d'agents des 10 à 15 sessions en vol) ne s'applique pas ;
- le générateur reste **la** source : on ne touche jamais `agents/*.md` à la main, et
  `__tests__/agent-defs-coherence.test.js` doit rester vert.

⛔ Ce qui ne cède **pas** : la sortie JSON de `preflight.mjs`, le contrat d'appel de
`/send`, les hooks backlog, la nomenclature des agent-defs, et la création de tout
nouvel agent-def.

### 4. Ce que l'orchestrateur calcule lui-même — l'attestation tient

- `R` = **somme des comptes annoncés** par les relecteurs (leur ligne `TOTAL: <n>`,
  qu'il lit déjà à l'Étape 6.4 pour juger de la recevabilité) ;
- `U` = **nombre d'entrées de la liste agrégée**, qu'il lit de toute façon pour la
  relayer ;
- `U = disposés` : **inchangé** ;
- **contrôle neuf** : chaque finding brut de la correspondance a une destination.
  Si `R` bruts ≠ `R` destinations, **stopper** — l'agrégateur a perdu un finding, et
  c'est un rejet silencieux.

### 5. En dosage `light`, il n'y a pas d'agrégateur

Un seul rapport, rien à fusionner : `R = U`, la liste relayée est le rapport, et
l'orchestrateur n'en recopie que les findings — comme aujourd'hui. Ajouter un
agrégateur pour un seul rapport coûterait un aller-retour pour zéro déduplication.

## Prérequis de D6 — mesuré le 2026-08-22, la forme tient

D6 portait un point non vérifié dont toute la forme dépendait :

> ⚠️ **À vérifier** : un sous-agent peut-il **lire** un chemin absolu hors de son
> worktree, et **écrire** hors de tout dépôt ?

**Mesuré au challenge, avant maturation** — délibérément là plutôt qu'en première
action de l'implémenteur : un échec aurait condamné la conception entière, pas
seulement l'implémentation. Deux sous-agents jetables du `subagent_type` réellement
retenu (`sdd-reviewer`, spawnés **sans** `isolation`), sur
`C:\Users\gibou\AppData\Local\Temp\sdd-prereq-d6\` — où `git rev-parse --show-toplevel`
répond `fatal: not a git repository`, donc hors de tout dépôt :

| Capacité | Résultat | Ce qui a été constaté |
|---|---|---|
| **Écrire** hors de tout dépôt | ✅ | outil `Write`, retour `File created successfully`, dossier parent créé sans `mkdir` préalable, **aucun** prompt de permission |
| **Lire** ces chemins absolus | ✅ | outil `Read` **et** `cat` via Bash, deux fichiers, contenus exacts, aucun blocage |

Le cwd du lecteur était un worktree d'un **autre** dépôt (`backlog-cli`) tandis que les
fichiers vivaient sous `AppData\Local\Temp` : la traversée mesurée est bien celle dont
D6 a besoin, pas une lecture voisine. Répertoire de test nettoyé ; `~/.claude` est
resté propre pendant toute la mesure.

⛔ **L'implémenteur ne refait pas cette mesure** — elle est faite, et son résultat est
ci-dessus. Ce qu'il doit en revanche traiter, parce que la mesure l'a révélé : la
contradiction du system prompt du relecteur (§ Décision 1) et le pointeur en dur vers
`prompts/reviewer.md` (§ Décision 3).

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `commands/sdd-run-ticket.md` | — | Étapes 6.3 / 6.4 / 6.5 : les blocs `APPEL:reviewer-*` gagnent la variable de chemin de sortie ; l'Étape 6.5 cesse de prescrire la fusion et spawne l'agrégateur en `deep` ; le contrôle « tous les bruts ont une destination » est ajouté |
| `prompts/aggregator.md` | **créé par ce ticket** | mode d'emploi de l'agrégateur |
| `prompts/reviewer.md` | **SKILL-25** | le relecteur dépose son rapport dans le fichier indiqué, **et** le rend en sortie |
| `__tests__/impl-templates-coherence.test.js` | **SKILL-25** | `prompts/aggregator.md` entre dans le périmètre scanné (F0) ; contrôle croisé jetons déclarés ↔ jetons du prompt d'appel |
| `__tests__/reviewer-spawn-shape-coherence.test.js` | **SKILL-34** | famille N1 : la nouvelle variable ne doit pas casser l'assertion de forme du spawn `deep` |
| `tools/agent-defs/generate.mjs` | **exception D7** (§ Décision 3) | la chaîne « tu n’écris aucun fichier » de `REVIEWER_SHARED.body` devient « aucun fichier **du dépôt relu** ». Cette ligne, rien d'autre |
| `agents/sdd-reviewer.md` | **généré** | **régénéré** par `node tools/agent-defs/generate.mjs`, jamais édité à la main. `agent-defs-coherence.test.js` reste vert |
| `__tests__/skill-size-ceiling-coherence.test.js` | **SKILL-27** | re-mesure de `PLAFOND_SKILL` et `PLAFOND_PROMPTS` — voir le bloc « Plafonds » ci-dessous. Autorisation bornée aux **constantes** et au retrait éventuel de S4 |

### ✅ Autorisations écrites

Données ici pour **SKILL-25** (`prompts/reviewer.md`, `impl-templates-coherence.test.js`),
**SKILL-34** (`reviewer-spawn-shape-coherence.test.js`) et **SKILL-27**
(`skill-size-ceiling-coherence.test.js`), **bornées** aux gestes du tableau. Reste interdit : le
corps des `it` qui ne portent pas sur la forme du spawn, et toute autre famille.

⚠️ **D7 — surfaces intouchables** : la sortie JSON de `preflight.mjs`, le contrat
d'appel de `/send`, les hooks backlog, la **nomenclature** des agent-defs et la
création de tout nouvel agent-def. Aucune ne bouge. **Seule exception**, arbitrée le
2026-08-22 et bornée au § Décision 3 : la chaîne d'interdiction d'écriture de
`REVIEWER_SHARED.body`.

### Plafonds de taille — les re-mesurer, pas s'arrêter dessus

Ce ticket **ajoute** de la prose à `commands/sdd-run-ticket.md` **et** crée
`prompts/aggregator.md`. Il franchit donc S2 **et** S3 — pas « peut-être » :
**mesuré le 2026-08-22, la marge est de zéro octet sur les deux**.

```
skill (LF)   = 68 521  /  PLAFOND_SKILL   = 68 521  →  marge 0
prompts (LF) = 35 994  /  PLAFOND_PROMPTS = 35 994  →  marge 0
```

⛔ **Ce franchissement n'est pas un motif d'arrêt** — c'est le comportement que
SKILL-27 a voulu, et il l'a écrit en tête de son propre test : *« SKILL-26, SKILL-28 et
SKILL-31 écrivent tous dans ce skill — chacun contredira le plafond et devra le
RE-MESURER dans son propre commit. C'est le comportement voulu (D8), pas un
accident. »* Le message d'échec de S2 le répète : *« re-mesure et rehausse
PLAFOND_SKILL dans TON commit »*. Un plafond de non-régression n'est pas un mur
d'arbitrage.

Le geste, donc — dans **ce** commit, avec la fonction `mesure()` du test, jamais en
retranchant un delta CRLF lu quelque part :

1. **`PLAFOND_SKILL`** — re-mesurer `commands/sdd-run-ticket.md` après modification et
   poser la valeur obtenue, **sans marge**.
2. **`PLAFOND_PROMPTS`** — idem pour la somme de `prompts/*.md`. La liste vient de la
   lecture du dossier, donc `prompts/aggregator.md` y entre **sans action** ; le test
   le dit lui-même. Rien à câbler, seulement à re-mesurer.
3. **S4** (`PLAFOND_SKILL < TAILLE_AVANT_SKILL`, 71 924 octets, marge **3 403**) : tant
   que le skill reste dessous, S4 est vert et **reste**. S'il passe au-dessus, S4 est
   **retiré dans ce commit** — le test prévoit nommément ce retrait « par le ticket qui
   fait LÉGITIMEMENT regrossir le skill au-delà de TAILLE_AVANT_SKILL (D8), dans SON
   commit, et lui seul ». Le retrait de S4 n'emporte jamais celui de S2.

⚠️ Chaque re-mesure porte, en commentaire au-dessus de sa constante, **sa date et son
ticket** — convention déjà en place dans ce fichier. Le seul motif d'arrêt qui subsiste
ici : constater qu'on est en train de **déplacer** de la prose du skill vers
`prompts/` plutôt que d'en ajouter là où elle doit vivre. C'est ce que S3 existe pour
attraper, et ça, c'est une décision.

**Commit scopé, obligatoire** — `--only` sur les chemins nommés. `$HOME/.claude` est
un checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **Créer un agent-def `sdd-aggregator`** → interdit par D7 (§ Décision 3). L'exception
  accordée à ce ticket porte sur **une chaîne** de `REVIEWER_SHARED.body`, pas sur la
  population des agent-defs : leur nombre et leurs noms sont inchangés.
- **Toucher les cinq `sdd-impl-*`** ou leur part du générateur : ils ne partagent pas
  `REVIEWER_SHARED`, ils n'ont donc aucune raison de bouger — et c'est la borne de
  l'exception D7.
- **Changer le dosage `light`** (§ Décision 5).
- **`prompts/impl-*.md`** : l'implémenteur reçoit la même chose qu'avant — une liste
  numérotée sans attribution. Son mode d'emploi n'a aucune raison de bouger, et c'est
  la preuve que ce ticket ne change rien pour lui.
- **SKILL-28** (frontière de session) et **SKILL-31** (escalades) : suivants dans la
  chaîne, ils réécrivent le même fichier. **Jamais en parallèle.**

## Tests

À écrire par l'implémenteur selon la convention D3 (liste des sections déclarée
**dans le test**, un commentaire-témoin par assertion). Les axes que ce ticket doit
garder :

- **Le prompt d'appel du relecteur** porte la variable de chemin de sortie, et sa
  liste de substitutions est **fermée** (contrôle croisé de SKILL-25).
- **`prompts/aggregator.md` existe, est scanné** (F0), et ses jetons déclarés
  correspondent à ceux de son prompt d'appel.
- **L'Étape 6.5 ne prescrit plus la fusion** à l'orchestrateur — mutation-témoin :
  réintroduire « Fusionne les doublons » → rouge.
- **Le contrôle « tous les bruts ont une destination »** est prescrit —
  mutation-témoin : le retirer → rouge.
- **N1 (SKILL-34) reste vert** : le spawn `deep` garde ses trois appels en un message
  et son `run_in_background: false`.
- **Le dosage `light` ne spawne pas d'agrégateur** — mutation-témoin : rendre
  l'agrégateur inconditionnel → rouge.
- **L'agent-def du relecteur n'interdit plus l'écriture de son rapport** —
  mutation-témoin : remettre « tu n’écris aucun fichier » sans la borne « du dépôt
  relu » dans `REVIEWER_SHARED.body` → rouge. L'assertion porte sur le **générateur**,
  pas sur `agents/sdd-reviewer.md`, qui est produit.
- **`agent-defs-coherence.test.js` reste vert** : le fichier généré sur disque
  correspond à ce que le générateur produit — c'est ce qui prouve que la régénération
  a bien été lancée, et non l'agent-def édité à la main.
- **Le prompt d'appel de l'agrégateur écrase le pointeur du system prompt** — il
  nomme `prompts/aggregator.md` et dit que le pointeur du paramétrage ne vaut pas pour
  ce lancement (§ Décision 3, consigne parasite 2).

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence et gitignore
`node_modules/` : `npm install` y est un préalable **explicite**.

## Vérification

1. **Le prérequis de D6 est déjà mesuré** (§ Prérequis) : ne pas le refaire. En
   revanche, la régénération de l'agent-def est **constatée**, pas supposée —
   `git diff agents/sdd-reviewer.md` montre la phrase corrigée, et
   `node tools/agent-defs/generate.mjs` relancé une seconde fois ne produit aucun
   diff (idempotence).
2. **Rouge d'abord** : les tests de forme sont écrits avant la modification du skill.
3. **Les mutations-témoins** sont appliquées réellement, le rouge constaté, puis
   révoquées.
4. **Aucune recopie de findings ne subsiste dans le skill** :
   ```bash
   grep -n "Fusionne les doublons\|numérote les uniques" commands/sdd-run-ticket.md
   ```
   attendu : **rien**.
5. **Les plafonds sont re-mesurés, pas contournés** : `PLAFOND_SKILL` et
   `PLAFOND_PROMPTS` portent la valeur rendue par `mesure()` **après** modification,
   sans marge, chacun daté et attribué à SKILL-26 en commentaire ; S4 traité selon le
   § Portée. Contrôle : la suite est verte **et** ajouter un octet au skill la fait
   rougir — un plafond qui ne mord pas n'est pas un plafond.
6. **La suite entière est verte** et **le commit est scopé** aux chemins du § Portée —
   `--only`, sur un `$HOME/.claude` qui est un checkout vivant : ni `stash` ni `clean`.

## Escalades (D10) — arbitrage utilisateur requis

Écrites par l'orchestrateur après la fermeture de la gate, avant `/send`, en commit
séparé. Gate `deep` du 2026-08-22 : R = 17 remontées → U = 13 uniques, 12 corrigés,
1 escaladé.

### E1 — la § Portée désigne le mauvais fichier pour F0, et n'autorise pas celui qu'il faut
→ Traitée par SKILL-48 (2026-08-24).

**Ce que la gate a trouvé** (finding 8) : `prompts/aggregator.md` n'entre pas dans la
liste déclarée de **F0**. Cette liste est `EXPECTED_PROMPT_FILES`, dans
`__tests__/commands-shape-coherence.test.js`:115-119, et elle est restée aux trois
fichiers de SKILL-25. Le nouveau mode d'emploi n'est balayé par F1 (dollar-chiffre),
F2 (`bash -n`), R1 et F3 que par **effet de bord** du `readdirSync` de
`listCommandFiles()`, sans témoin déclaré. Un ticket ultérieur qui restreindrait ce
`readdirSync` — filtre, liste blanche, exclusion d'un sous-dossier — le ferait sortir
du périmètre **en silence**, F0 restant vert. C'est exactement la régression que F0
existe pour attraper.

**Pourquoi ce n'est pas corrigeable dans ce ticket** : la § Portée attribue le geste
« `prompts/aggregator.md` entre dans le périmètre scanné (F0) » à la ligne
`__tests__/impl-templates-coherence.test.js`. **C'est une erreur de cette spec** : F0
ne vit pas dans ce fichier, il vit dans `commands-shape-coherence.test.js`, qui
n'apparaît nulle part dans la § Portée ni dans les Autorisations écrites. L'implémenteur
a donc buté sur une autorisation que la spec croyait avoir donnée, et s'est arrêté au
lieu d'élargir son propre périmètre — c'est le bon geste.

Les assertions ajoutées à `impl-templates-coherence.test.js`:562-591 (existence,
frontmatter, sentinel) sont réelles mais d'une **autre famille** : elles ne couvrent
pas F0. Le défaut décrit ci-dessus subsiste donc dans le livrable.

**Ce qui reste à arbitrer** — deux issues, aucune prise ici :

1. **Étendre l'autorisation** de SKILL-26 à `__tests__/commands-shape-coherence.test.js`,
   bornée à l'ajout de `prompts/aggregator.md` dans `EXPECTED_PROMPT_FILES`. La table
   de propriété de l'épic donne ce fichier à **SKILL-27** ; l'épic devrait donc
   l'enregistrer comme une autorisation croisée de plus, à la manière de celles déjà
   accordées à SKILL-25 et SKILL-34.
2. **Ouvrir un ticket dédié.** ⛔ Non fait : le point d'arrêt du 2026-08-21 interdit
   d'ouvrir un ticket sans arbitrage — une escalade ne devient pas un ticket d'elle-même.

⚠️ Tant que l'une des deux n'est pas tranchée, `prompts/aggregator.md` reste dans F1,
F2, R1 et F3 par effet de bord, et hors de F0.
