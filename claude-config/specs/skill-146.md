---
id: SKILL-146
title: Constat n1 de telemetrie : mesurer le demarrage automatique, pas le mecanisme — le lanceur du dossier Demarrage rend le temoin rouge sur un systeme vert
type: ticket
status: wont
priority: should
---

# SKILL-146

> ⛔ **Caduc (`wont`, 2026-09-26).** Par le critère que le § Matière de ce ticket posait
> lui-même : « si l'issue A est retenue, ce ticket est **caduc** et se ferme en `wont` ».
> L'utilisateur a tranché l'issue **A** de la voie `V7-a` — on démonte la télémétrie — sur
> trois constats : la prémisse fondatrice est périmée (les transcripts portent le
> `cacheRead` des sous-agents et remontent deux mois plus loin, 1,7 Go contre 8,3 Mo),
> `read.mjs` n'a **aucun** appelant automatique, et cinq des sept arbitrages de mesure
> se sont faits **sans** elle.
>
> Réparer le constat nº 1 n'a donc plus d'objet : le témoin entier disparaît avec
> l'Étape 4.8 de `send.md`. Le § Problème ci-dessous reste **vrai** — il est d'ailleurs
> repris comme motif dans [SKILL-156](specs/skill-156.md), qui exécute le démontage.

## Problème

Le témoin de télémétrie de `/send` (`commands/send.md`, ligne 468) est **rouge à chaque
livraison**, sur un système dont tout le reste est vert. Constaté le 2026-09-25 par
`node "$HOME/.claude/tools/sdd-telemetry/autostart.mjs" status` (sortie 1) :

```
✗ tache-planifiee — tâche sdd-telemetry-collector introuvable ou illisible
                    — schtasks /Query /TN sdd-telemetry-collector : code 1
✓ collecteur-a-l-ecoute — connexion TCP acceptée sur 127.0.0.1:4318 ET verrou :
                    pid 21900, port 4318, depuis 2026-09-25T05:24:42.046Z (pid vivant)
✓ telemetrie-configuree
✓ endpoint-vise-le-collecteur
✓ instantane-de-session — dernier instantané : 2026-09-25T12:38:42.998Z
⛔ témoin ROUGE — constats en échec : tache-planifiee
```

**Le collecteur tourne.** Il écoute, il est visé, il écrit des instantanés du jour même.
Le seul constat rouge cherche une **tâche planifiée Windows** — un mécanisme auquel on a
délibérément renoncé : `schtasks /Create` exige l'élévation sur cette machine, vérifié à
la racine **et** en sous-dossier. Le démarrage automatique passe désormais par un lanceur
du dossier Démarrage :

```
C:\Users\gibou\AppData\Roaming\Microsoft\Windows\Start Menu\Programs\Startup\demarrer-collecteur-sdd.vbs
```

Le constat nº 1 (`CHECK_TASK = 'tache-planifiee'`,
`tools/sdd-telemetry/autostart.mjs:104`) pose donc une question **périmée** : il demande
« y a-t-il une tâche planifiée ? » là où l'exigence réelle est « le collecteur
démarre-t-il seul au prochain logon ? ».

### Pourquoi ce n'est pas du bruit, mais un défaut

Un faux rouge coûte plus qu'un silence. Le plan de suivi porte un **geste humain**
explicite, écrit précisément pour vivre avec ce défaut :

> « Surveiller la ligne ⚠️ Télémétrie de chaque `/send` : tant qu'elle ne cite QUE
> `tache-planifiee`, tout va bien »

C'est-à-dire : l'utilisateur doit, à chaque livraison, **lire le témoin et l'ignorer
sélectivement**. Un témoin qu'on apprend à ignorer ne témoigne plus — le jour où un
second constat tombe, la ligne aura exactement la même forme qu'hier.

## Décision

_(à remplir)_

## Portée

_(à remplir)_

## Hors-scope

_(à remplir)_

## Tests

_(à remplir)_

## Vérification

_(à remplir)_

## Matière pour la maturation (non arbitrée)

⚠️ **La première question n'est pas technique : ce ticket a-t-il un objet ?** Le plan
« vitesse du cycle SDD » porte une voie `V7-a` — **« la télémétrie reste-t-elle ? »** —
dont une des issues démonte tout l'appareillage. Si cette issue est retenue, ce ticket
est **caduc** et se ferme en `wont`. ⛔ Ne pas écrire de portée avant d'avoir regardé où
en est `V7-a`. Inversement, si la télémétrie reste, ce ticket est la condition pour que
son témoin redevienne lisible.

**Pistes, à vérifier avant de prescrire — aucune n'a été ouverte.**

- Le nom du constat est une **constante exportée** (`CHECK_TASK`,
  `tools/sdd-telemetry/autostart.mjs:104`), et le commentaire qui l'entoure annonce
  « les cinq constats de D3 ». Renommer ou dédoubler ce constat touche donc un contrat
  documenté : greper `CHECK_TASK` et `tache-planifiee` avant de décider —
  `commands/send.md:464` le cite **en exemple** dans sa prose, ce qui n'est pas la même
  chose qu'en dépendre.
- Trois formes possibles, à trancher, **pas** à cumuler :
  1. le constat accepte **l'un ou l'autre** mécanisme et **nomme celui qu'il a trouvé**
     (tâche planifiée, ou lanceur du dossier Démarrage) ;
  2. le constat est **remplacé** par une question sur l'effet et non sur le moyen —
     « le collecteur redémarrera-t-il au prochain logon ? » — ce qui suppose de savoir
     constater cette promesse sans logon ;
  3. le constat est **retiré**, les quatre autres suffisant à prouver que le collecteur
     vit *maintenant*. ⚠️ Mais aucun des quatre ne dit qu'il **reviendra** : c'est
     exactement le trou que le constat nº 1 existe pour couvrir. Le retirer, c'est
     accepter qu'un collecteur mort au prochain logon passe en vert.
- ⛔ `install` / `uninstall` écrivent la tâche planifiée. Si le mécanisme retenu devient
  le dossier Démarrage, **le verbe qui l'installe n'existe pas** : le `.vbs` a été posé à
  la main. Décider si ce ticket le crée, ou s'il se borne au constat — et le dire.
- ⚠️ Le `.vbs` actuel code en dur `C:\Program Files\nodejs\node.exe` et le chemin du
  collecteur. `resolveNodeBinary()` / `resolveCollectorScript(homedir)` existent déjà dans
  `autostart.mjs` et portent un garde écrit (⛔ jamais `import.meta.url`, D5 — une tâche
  enregistrée contre un chemin de worktree survit à sa suppression). Tout verbe qui
  génèrerait le `.vbs` doit passer par eux.
- ⚠️ `collector.mjs` et `read.mjs` portent un garde scopé en dur (« aucun lanceur de
  processus : ni import, ni appel », `__tests__/sdd-telemetry-coherence.test.js`) —
  vérifier ce qu'il autorise avant de déplacer quoi que ce soit entre ces fichiers et
  `autostart.mjs`.
- L'invariant du dossier reste dû : **une absence de mesure reste une absence, jamais un
  zéro**. Un mécanisme de démarrage non constatable rend son motif, jamais un vert par
  défaut.

**Ce que ce ticket ne doit pas faire** : rétablir la tâche planifiée. Elle a été écartée
sur constat — élévation refusée, testée à la racine et en sous-dossier — et ce n'est pas
ce ticket qui rouvre cet arbitrage.
