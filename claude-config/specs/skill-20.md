---
id: SKILL-20
title: /reflect mode global + scan cross-projet (v2, différé)
type: ticket
status: shipped
priority: could
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-24
---

# SKILL-20

> ✅ **Titre réparé le 2026-08-24 — note close.** Le titre avait été mangé à la
> création par la conversion de chemin MSYS (`/reflect` → `C:/Program Files/Git/reflect`),
> le piège documenté depuis dans `commands/backlog.md`. BLG-05 (`backlog-cli`) ayant
> livré le verbe `set <ID> title=…`, la correction a été posée **par l'outil**, avec
> `MSYS_NO_PATHCONV=1` — le frontmatter n'a jamais été édité à la main.

## Problème

Ce ticket est la **v2 de `/reflect`** : le hors-scope explicite, et assumé, de sa v1.
SKILL-17, SKILL-18 et SKILL-19 l'écartent chacun nommément — `commands/reflect.md`
(« Mode projet uniquement. Pas de scan cross-projet ici »), `specs/skill-17.md:79`,
`specs/skill-18.md:87`, `specs/skill-19.md:81` — et le report est écrit jusque dans le
`CLAUDE.md` global (« le scan cross-projet est SKILL-20, v2 »).

⚠️ **Sa spec n'a jamais été rédigée.** Le fichier `specs/skill-20.md` a été créé après
coup, comme coquille, pour réparer une incohérence de donnée du backlog — commit
`e445755 chore(backlog): spec SKILL-20 (source manquante du backlog)`, diagnostiquée
par SKILL-33 (§ « Deuxième instance »). Il existait dans le working tree du checkout
live sans être dans aucun commit. Il a été commité pour que `snapshot` cesse de
l'effacer, pas parce que quelqu'un avait instruit le ticket.

### Ce que le découpage de SKILL-58 lui a retiré

À l'instruction du 2026-08-23, SKILL-20 recouvrait en réalité **deux travaux**, dont
l'un était un défaut et non une v2 : le pool global décrit par SKILL-17 n'a jamais
existé sur disque (22 candidats, trois pools par-projet, zéro dans le pool global).
Ce défaut est sorti dans **SKILL-58**, qui donne au pool global un chemin absolu.

⛔ **Ce ticket ne se lance qu'après le merge de SKILL-58.** Sans un pool global qui
existe, le « mode global » n'a rien à lire. Il n'y a **aucun** `blockedBy` dans le
frontmatter parce que l'outil n'a pas de verbe pour le poser (BLG-03, `backlog-cli`,
non livré) : la dépendance est portée par cette phrase, et par elle seule.

> ✅ **Note close le 2026-08-24.** Les deux faits ci-dessus ont cessé d'être vrais, et
> dans le bon sens : **SKILL-58 est livré** (`6071e9b`, `0fb8443` — le pool global
> existe), donc le prérequis est levé et la § Décision a pu être instruite ; et
> **BLG-03 est livré**, donc le verbe `set <ID> blockedBy=…` existe désormais. Le
> `blockedBy` n'a pas été posé rétroactivement : la dépendance qu'il aurait décrite
> est déjà satisfaite, l'écrire maintenant enregistrerait un blocage qui n'existe
> plus.

### Ce qui reste, donc

Deux gestes, de coûts très inégaux :

1. **Mode global du mineur** — `/reflect` sait miner le pool global en plus du pool du
   projet courant. Une fois SKILL-58 livré, c'est presque gratuit : le mineur pointe un
   chemin de plus, le rubric de tri (promotion ≥2 / rejet n=1) ne bouge pas.
2. **Scan cross-projet** — parcourir les pools **par-projet** pour repérer un candidat
   tagué `project` qui se répète dans plusieurs projets, et le **re-router** en
   `global`. C'est le geste réellement neuf : le `CLAUDE.md` global le promet déjà
   (« `/reflect` peut re-router après coup un candidat « projet » qui se répète
   ailleurs ») sans que rien ne l'implémente.

⚠️ **Le scan lit des dossiers hors du dépôt** — `~/.claude/projects/*/memory/` couvre
aujourd'hui 8 projets et 142 fichiers de mémoire, dont 22 candidats. La question du
coût de lecture, et celle de ce qu'on fait d'un projet archivé ou renommé, ne sont pas
instruites.

## Décision

Instruite le **2026-08-24**, après le merge de SKILL-58 (`6071e9b`, `0fb8443`), donc
contre un pool global qui existe : `memory/candidates/`, chemin absolu, avec son
`README.md`.

### État mesuré au moment de l'instruction — il corrige le § Problème

Le § Problème annonce « 8 projets et 142 fichiers de mémoire, dont 22 candidats ».
Relevé au frontmatter (`type: candidate`), pas au nom de fichier — **deux projets
n'emploient pas le préfixe `candidate-`, un comptage par nom les rate** :

| Pool | Candidats |
|---|---|
| `whereismycard` | 12 |
| `personal-hub` | 11 |
| `backlog-cli` | 9 |
| 6 autres projets | 0 |
| `memory/candidates/` (global) | **0** |
| **total** | **32, sur 3 projets** |

Deux conséquences, toutes deux décisives :

- le scan cross-projet (geste 2) a bien de la matière — **3 pools**, pas un ;
- le mode global (geste 1) n'a **rien à miner aujourd'hui**. Le pool se remplira au
  fil des sessions, mais ⛔ **ne pas construire de test sur son contenu** : il serait
  vert par vacuité et le resterait sans rien garder.

### D1 — deux gestes, deux déclenchements différents

| Geste | Déclenchement |
|---|---|
| **Mode global** — miner `memory/candidates/` | **à chaque `/reflect`**, en plus du pool du projet courant |
| **Scan cross-projet** — corréler les pools par-projet | **mode explicite**, jamais le défaut |

Le mode global est « presque gratuit » (§ Problème) et sa population est celle que
`/reflect` est déjà censé traiter : l'ajouter au défaut ne change rien au coût et
comble le trou que SKILL-17 avait laissé.

Le scan, lui, **ne s'active que sur demande**. Trois raisons, aucune cosmétique : il
lit hors du projet courant ; son coût croît avec le nombre de projets, pas avec le
travail de la session ; et sa sortie touche les pools **d'autres projets** — un effet
de bord transverse n'a pas à être le sous-produit silencieux d'un `/reflect` de
routine.

### D2 — les deux populations se trient séparément

⛔ **Ne pas fusionner le pool global et le pool du projet courant en un seul tas
avant de clusteriser.** Le seuil `≥ 2` du rubric (SKILL-18, non rouvert) se compte
**à l'intérieur de chaque population**.

Sinon un candidat `project` isolé serait promu sur la force d'un candidat `global`
qui décrit une autre friction — une promotion fabriquée, exactement ce que le seuil
existe pour empêcher.

### D3 — critère de récurrence : jugement sur la `description`, seuil en **projets distincts**

Deux candidats « se répètent » quand un agent, lisant leurs `description:`, juge
qu'ils décrivent la **même friction**. La correspondance exacte du slug `name:` est
écartée : deux sessions qui rencontrent la même friction ne la nomment presque jamais
pareil, et une garde qui ne voit que les slugs identiques ne verrait quasiment rien.

⚠️ **Le seuil se compte en projets DISTINCTS, pas en occurrences.** Trois candidats
qui décrivent la même friction mais vivent tous dans `whereismycard` ne déclenchent
**aucun** re-routage : c'est une friction de ce projet, elle est déjà au bon endroit.
Il en faut deux dans deux pools différents.

### D4 — lecture en deux temps : frontmatter d'abord, corps seulement si apparié

La passe de corrélation ne lit que `name:` et `description:` de chaque candidat. Le
**corps** n'est chargé que pour les candidats effectivement regroupés.

Motif : le coût suit alors le nombre de **correspondances**, pas la taille du pool —
qui grossit à chaque session, sans plafond. À 32 candidats, tout lire serait
indolore ; c'est précisément pourquoi il faut trancher maintenant, pendant que le
mauvais choix ne coûte encore rien.

### D5 — dossier orphelin : ignoré, et **nommé** dans le rapport

La clé d'un dossier `projects/<clé>/memory/` encode le **chemin** du projet. Un
projet renommé ou déplacé produit donc un **nouveau** dossier et laisse l'ancien
derrière lui, avec ses candidats.

Le scan vérifie que le chemin du projet existe encore sur disque. S'il n'existe
plus : le dossier est **écarté du comptage**, et ⚠️ **le rapport nomme les dossiers
écartés** — un scan qui saute des données en silence est indiscernable d'un scan qui
n'en a pas trouvé.

Sans cette règle, un projet renommé compte pour **deux** projets distincts au seuil
D3 et déclenche un re-routage sur une récurrence qui n'existe pas.

### D6 — le scan propose, il ne déplace rien

Le re-routage `project` → `global` est une **proposition**, soumise au § Étape 5 de
`commands/reflect.md` (« Proposer, pas agir ») et au récap avant effets de bord.

⛔ **Aucun déplacement de fichier sans validation explicite.** Le geste écrit dans le
dossier mémoire d'un **autre projet** que celui de la session — la seule écriture
hors-projet de tout ce dispositif. Un `/reflect` ne peut pas se l'autoriser seul.

Une fois validé, le re-routage **déplace** le fichier vers `memory/candidates/` (il ne
le copie pas) : un candidat dupliqué compterait deux fois au prochain passage.

## Portée

| Fichier | Geste |
|---|---|
| `commands/reflect.md` | § Pré-requis : le pool global s'ajoute au pool du projet (D1). § Étape 1-2 : deux populations triées séparément (D2). **Nouvelle section** : le scan cross-projet en mode explicite — critère D3, lecture D4, orphelins D5, proposition D6. § Règles strictes : le scan ne déplace rien sans validation |
| `__tests__/commands-shape-coherence.test.js` | **nouvelle famille**, aux côtés de I1 (SKILL-18) et N1 (SKILL-58) : forme du skill sur les cinq décisions ci-dessus |
| `specs/skill-20.md` | ce fichier — la coquille devient une spec |

⛔ **Rien dans `memory/candidates/`** : SKILL-58 l'a matérialisé, ce ticket le lit.
⛔ **`CLAUDE.md` n'est pas touché** — sa phrase « `/reflect` peut re-router après coup
un candidat « projet » qui se répète ailleurs » devient **vraie** par ce ticket, elle
n'a pas à changer. Le vérifier, ne pas le modifier.

## Hors-scope

- **Matérialiser le pool global** — c'est SKILL-58, prérequis de ce ticket.
- **La clé mémoire des sessions de worktree** — relevée par SKILL-58 comme aggravant,
  sans ticket à ce jour.
- **Re-router les 22 candidats existants** — écarté par SKILL-58 ; s'il faut le
  rouvrir, ce sera contre le scan une fois qu'il existe, pas avant.
- **Le rubric de tri** (seuil ≥2, promotion `feedback`/`project`, rejet n=1) — posé par
  SKILL-18, non rouvert.
- **`/improve-skill`** — destination du routeur, pas du scan (SKILL-19 § Hors scope).
- **Le déclenchement automatique** — `/reflect` reste manuel (SKILL-19).

## Tests

`__tests__/commands-shape-coherence.test.js`, **nouvelle famille** sur
`commands/reflect.md`, dans la forme de I1 (SKILL-18) et N1 (SKILL-58) — mêmes
helpers, même `describe` nommé par le ticket.

Une assertion par décision, chacune avec sa **mutation-témoin** (retirer la phrase
visée du skill → rouge) :

- **D1 — le scan n'est pas le défaut.** Le skill nomme le scan comme un mode
  explicite. ⚠️ Mutation-témoin obligatoire ici : c'est l'assertion la plus facile à
  rendre verte par accident, puisque le mot « scan » apparaîtra de toute façon.
- **D2 — les deux populations sont triées séparément.** Le skill dit que le seuil se
  compte dans chaque population.
- **D3 — le seuil est en projets distincts.** Le skill contient `distinct` (ou
  `distincts`) à portée du seuil.
- **D4 — lecture en deux temps.** Le skill nomme `description` comme ce que lit la
  passe de corrélation, et le corps comme différé.
- **D5 — les dossiers écartés sont nommés.** Le skill dit que le rapport nomme les
  dossiers orphelins écartés.
- **D6 — le scan ne déplace rien sans validation**, et le re-routage **déplace** (pas
  ne copie).
- **Le chemin du pool global** `memory/candidates/` apparaît dans le § Pré-requis —
  ⚠️ **ne pas dupliquer N1** : N1 (SKILL-58) assert déjà sa présence dans le fichier.
  Cette assertion-ci porte sur la **section** qui le mine, pas sur le fichier. Le dire
  dans le commentaire, sinon la famille suivante croira l'une des deux redondante et
  en retirera une.

⛔ **Asserter des jetons stables, jamais une formulation entière** — précédent
SKILL-31 : « une formule verrouillée empêche sa propre correction si sa logique se
révèle fausse ». Les assertions portent sur des mots que le sens impose
(`memory/candidates`, `distinct`, `description`), pas sur des phrases.

⛔ **Aucun test sur le CONTENU du pool global** : il est vide (§ Décision), un tel
test serait vert par vacuité et le resterait sans rien garder. Ce ticket teste la
**forme du skill**, pas des données.

```bash
npm test
```

## Vérification

1. **Rouge d'abord** : chaque assertion de la famille écrite et **rouge** contre le
   `commands/reflect.md` actuel — il ne porte encore aucune des six décisions.
2. `npm test` vert en entier dans `claude-config`.
3. **Relire `commands/reflect.md` en entier**, pas au `grep` : le mode projet
   d'origine (SKILL-18) est intact, le mode global s'y ajoute sans le remplacer, et
   le scan est une section distincte qu'on ne peut pas déclencher par mégarde.
4. **Le rubric de tri n'a pas bougé** — seuil `≥ 2`, promotion `feedback`/`project`,
   rejet n=1 (SKILL-18, § Hors-scope de ce ticket). Le vérifier explicitement : c'est
   la régression la plus probable d'un ticket qui touche au mineur.
5. `CLAUDE.md` est **inchangé** et sa phrase sur le re-routage est désormais vraie.
6. **Essai à blanc du scan** sur les 3 pools réels (`whereismycard`, `personal-hub`,
   `backlog-cli`, 32 candidats) : il produit une proposition lisible, nomme les
   dossiers écartés, et **ne déplace aucun fichier**. ⚠️ Constater l'absence de
   déplacement par `git status` et par la liste des fichiers, pas en croyant le
   rapport.
7. Le diff ne contient **aucun fichier hors du § Portée** — en particulier rien sous
   `memory/candidates/` ni `projects/*/memory/`.
