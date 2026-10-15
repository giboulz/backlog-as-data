---
id: SKILL-156
title: Demonter la telemetrie OTEL : sa premisse fondatrice est perimee, les transcripts portent le cacheRead des sous-agents et remontent deux mois plus loin
type: ticket
status: shipped
priority: must
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-09-26
---

# SKILL-156

## Problème

**Arbitrage de l'utilisateur, 2026-09-26 : issue A de la voie `V7-a` du plan « vitesse du
cycle SDD » — on arrête.** Ce ticket exécute cette décision. ⛔ Il ne la rouvre pas.

### La prémisse fondatrice est périmée

SKILL-78 puis SKILL-121 ont monté le dispositif pour obtenir ce que le transcript ne
portait pas : **le `cacheRead` des sous-agents**. Constaté le 2026-09-26 sur un transcript
de sous-agent réel (`~/.claude/projects/<projet>/<session>/subagents/agent-*.jsonl`), à
chaque tour :

```json
{"input_tokens":2,"cache_creation_input_tokens":68490,"cache_read_input_tokens":0,
 "output_tokens":1,"service_tier":"standard"}
```

Le transcript le porte. Et il en porte bien davantage :

| Source | Volume | Remonte à |
|---|---|---|
| transcripts (410 sessions + 4 559 sous-agents) | 1 721 Mo | **2026-07-10** |
| télémétrie (125 instantanés) | 8,3 Mo | 2026-09-13 |

Les transcripts remontent **deux mois plus loin**, sont collectés par le harnais sans
rien à lancer, et se lisent **rétrospectivement** — l'argument « la donnée ne se collecte
que vers l'avant », qui était le dernier soutien du dispositif, ne tient pas.

### Aucun consommateur, et le seul appelant automatique est le bruit

`read.mjs` n'est invoqué par **aucun** skill, **aucun** outil, **aucune** commande —
constaté par grep sur `commands/`, `steps/` et `tools/` : seules des auto-références
internes au module. Il n'a été lancé qu'à la main, **deux fois** (horloge A le 13/09,
coupe temporelle le 14/09). **Douze jours sans aucune lecture.**

Le seul appelant automatique de tout le dispositif est `autostart.mjs status`, lancé par
`send.md` Étape 4.8 à **chaque** `/send`, sur **chaque** projet — et il ne lit aucune
donnée : il vérifie seulement la santé du collecteur. ⚠️ `send.md` écrit lui-même, à
propos de la ligne rouge que cela produit : « **cette ligne ne doit jamais devenir du
bruit de routine** ». Elle l'est devenue.

### Ce qui a réellement arbitré, et par quelle source

| Décision | Source |
|---|---|
| SKILL-125 dégelé | **télémétrie** (horloge A) |
| SKILL-132 écarté | **télémétrie** + transcripts (coupe temporelle) |
| SKILL-126 écarté | fiches (R=0 sur 136 cycles `deep`) |
| SKILL-123 livré | fiches |
| effet du batch (voie V11-a) | fiches |
| SKILL-147 écarté | transcripts (173 correcteurs neufs) |
| 52,7 % des findings vus par un seul relecteur | fiches |

**Cinq sur sept sans elle**, et les deux qui l'ont utilisée sont les plus anciennes.

### ⚠️ Ce qu'on perd, nommément

Le seau **`query_source: auxiliary`** — ce que le harnais dépense hors des tours de
l'utilisateur (titres de session, résumés de compaction). Mesuré à **5 %** des jetons par
la voie `V6-b`. **Aucun transcript ne le porte** : c'est la seule capacité réellement
perdue. Plus le confort d'une série pré-agrégée à 10 s, contre le parsing de 1,7 Go de
JSONL.

### Déjà fait à la main, hors dépôt

Le 2026-09-26, avant ce ticket : `demarrer-collecteur-sdd.vbs` **supprimé** du dossier
Démarrage, et le processus du collecteur (pid 21900, ligne de commande vérifiée)
**arrêté**. Constat : `rien n'écoute sur 127.0.0.1:4318 (ECONNREFUSED)`. ⛔ Il n'y a
**aucune tâche planifiée** à supprimer — elle n'a jamais pu être créée (élévation
refusée, testée à la racine et en sous-dossier).

⚠️ **Conséquence actuelle, et elle aggrave le bruit** : `settings.json` déclare toujours
la télémétrie vers un port mort, donc le témoin de `/send` affiche désormais **deux**
constats rouges au lieu d'un. C'est l'état à refermer.

## Décision

**D1 — On démonte l'appareillage, pas les données.** Code, câblage de `/send` et tests
de la télémétrie OTEL sortent du dépôt. Les instantanés déjà captés
(`~/sdd-metrics/telemetry/`) **restent sur le disque, intouchés** : ils ne sont suivis
par aucun git (constat : `git -C ~/sdd-metrics status --porcelain` les rend en `??`),
ce ticket ne les supprime pas, et aucune suppression n'est impliquée par le démontage.

**D2 — `read.mjs` part avec le reste, et ce n'est pas rendre les données muettes.** Le
lecteur reste récupérable à l'identique dans l'historique git :
`git -C ~/.claude show <commit parent du démontage>:tools/sdd-telemetry/read.mjs`. Garder
un module sans consommateur ni test pour des données qu'on ne lit plus, c'est garder
exactement ce que le § Problème démonte. Les deux questions sont tranchées ensemble :
données gardées, lecteur dans l'historique.

**D3 — Le lanceur `.vbs` n'est pas conservé.** Il se réécrit en trois lignes ;
`collector.mjs` et `autostart.mjs`, eux, se récupèrent par l'historique comme `read.mjs`.
Relancer la collecte un jour = rouvrir un ticket, pas ressusciter un fichier orphelin.

**D4 — `settings.json` est une voie humaine, hors du diff.** Constat :
`git -C ~/.claude check-ignore -v settings.json` → ignoré par `.gitignore`. Le fichier
n'existe donc **pas** dans le worktree de l'implémenteur, et son garde (chemins absolus
préfixés par le worktree, `prompts/impl-same.md`) lui interdit d'écrire dans le checkout
live. Retirer les dix clés (`CLAUDE_CODE_ENABLE_TELEMETRY` et les neuf `OTEL_*`,
relevées par `grep -n -E "OTEL|TELEMETRY" ~/.claude/settings.json`) est à faire **à
la main** après la livraison — § Vérification, voie humaine.

**D5 — Commentaires historiques et commentaires d'état.** Un commentaire qui **raconte**
un fait daté (« le jour où `telemetry-autostart-coherence.test.js` en a eu besoin… »)
reste : il est vrai à sa date. Un commentaire ou une donnée qui **énumère l'état
courant** (liste de fichiers, porteurs réels, liste close) est retaillé : il deviendrait
faux.

## Portée

Inventaire constaté le 2026-09-26 par
`git -C ~/.claude grep -n -I -E "sdd-telemetry|autostart|4318|OTEL|TELEMETRY|[Tt]élémétrie|telemetry" -- . ':!specs'`
— à **rejouer** avant de coder (contrôle 7) : un porteur apparu depuis entre dans la
portée par le même critère que ceux-ci.

**Supprimés :**

1. `tools/sdd-telemetry/` entier — `autostart.mjs`, `collector.mjs`, `read.mjs`.
2. `__tests__/sdd-telemetry-coherence.test.js` et
   `__tests__/telemetry-autostart-coherence.test.js`.
3. `__tests__/fixtures/sdd-telemetry/` entier (quatre JSON, seuls consommés par le
   premier des deux tests ci-dessus).

**`commands/send.md` :**

4. L'**Étape 4.8** entière, titre compris (du `### Étape 4.8 —` jusqu'au `---` qui
   précède `## Étape 5`, ce séparateur restant unique entre 4.7 et 5).
5. À l'**Étape 5**, le paragraphe « **Et — quand et seulement quand** le témoin de
   l'Étape 4.8… », son bloc `⚠️ Télémétrie`, et le paragraphe « Si `TELEMETRY_EXIT`
   vaut `0`… ». ⛔ Les deux gestes 4 et 5 ensemble : l'Étape 5 lit `TELEMETRY_EXIT`.

**Données et listes closes qui énumèrent l'état courant (D5) :**

6. `tools/sdd/points-d-arret.json` — l'entrée de section
   `### Étape 4.8 — Témoin de la télémétrie OTEL (best-effort)` (locution
   `collecteur arrêté`). Sans ce retrait, T6 de `points-d-arret-coherence.test.js`
   rougit sur une section disparue.
7. `__tests__/assertion-fenetre-coherence.test.js` — l'entrée de `SITES_CONNUS` de
   fichier `__tests__/telemetry-autostart-coherence.test.js` (sinon le cas « aucune
   entrée périmée » rougit), et le fichier retiré de la liste « Porteurs réels » du
   commentaire du témoin `MATCHEURS_DE_LOCUTION`. Les comptes datés de ses
   commentaires (« 77 sites », « mesuré le 2026-09-25 ») sont des mesures à leur
   date : non retouchés. `FIXTURE_TO_CONTAIN` est une chaîne synthétique, pas un
   porteur : non retouchée.
8. `__tests__/commands-shape-coherence.test.js`, describe `Q1 (SKILL-131…)` —
   `'__tests__/telemetry-autostart-coherence.test.js'` retiré de
   `FICHIERS_MIGRES`. Le commentaire « SKILL-134 (§ Portée 9) — CINQUIÈME
   entrée » au-dessus raconte l'ajout daté d'une entrée : récit (D5), non
   retouché.

**Bandeaux de supersession** (convention de `commands/mature.md`, § Étape 5) :

9. `specs/skill-78.md` et `specs/skill-121.md` — un bandeau d'une ligne en tête de
    leur `## Décision`, nommant SKILL-156, forme
    `> ⚠️ **Supersédé par SKILL-156** — …` (`__tests__/helpers/bandeau-supersession.js`).
    Aucune autre retouche de ces deux specs.

**Restent tels quels, constatés et nommés (contrôle 4) :**

- `__tests__/helpers/bandeau-supersession.js:~15` — « les CINQ sites qui
  détectaient déjà ce bandeau (… `telemetry-autostart-coherence.test.js` …) »
  raconte l'état au moment de la promotion du helper : récit (D5).
- `__tests__/helpers/prompt-blocks.js:~257` et
  `__tests__/sdd-push-wiring-coherence.test.js:~26` — récits datés (D5).
- `__tests__/skill-size-ceiling-coherence.test.js:~268` — récit daté d'un rouge de
  SKILL-103 ; `commands/send.md` n'y est pas plafonné (constat : `grep -n "send"`
  sur ce fichier ne rend que des commentaires).
- `tools/review-log/write.mjs:~715` — voir § Hors-scope.
- Les specs livrées ou fermées qui citent la télémétrie (`git grep -l` sur `specs/`,
  dont SKILL-132, SKILL-146, SKILL-147 en `wont` et `specs/skill-150.md:83`) :
  comptes rendus datés, non retouchés hors du geste 9. SKILL-146 n'a aucune
  référence pendante hors specs (constat : `git grep -n "SKILL-146" -- ':!specs'`
  hors `backlog.json` ne rend rien).
- `~/.claude/CLAUDE.md`, `steps/`, `prompts/` : aucune occurrence (même grep).

## Hors-scope

- **Les instantanés** `~/sdd-metrics/telemetry/` et **tout** `~/sdd-metrics/`
  (`cycles/`, `challenges/`, `baseline`, `README.md` — qui ne décrit pas la
  télémétrie) : ni supprimés ni modifiés (D1).
- **`tools/review-log/`** entier, exclu par le § Problème. ⚠️ Conséquence nommée :
  `SUBAGENT_CACHE_UNMEASURED_REASON` (`tools/review-log/write.mjs:~712`) affirme
  encore que le contexte relu d'un sous-agent « n'est exposé par aucune source
  lisible — mesure produite par la télémétrie OTEL (SKILL-78) ». Ce motif devient
  doublement faux (les transcripts le portent ; la télémétrie n'existe plus). Le
  corriger touche un écrivain de fiches et ses tests : ticket à part, à ouvrir si
  l'on veut que les fiches mesurent enfin le `cacheRead` des sous-agents depuis les
  transcripts.
- `settings.json` : voie humaine (D4), pas un geste de l'implémenteur.
- Le `.vbs` et le processus du collecteur : déjà traités à la main (§ Problème).
- Toute analyse des transcripts qui remplacerait la télémétrie.

## Tests

Ticket de retrait : pas de test neuf. Le contrat est que la suite **reste verte
après retrait**, et que les listes closes qui gardent le dépôt n'aient **ni
entrée périmée ni trou** :

1. `points-d-arret-coherence.test.js` — T6 vert **sans** l'entrée Étape 4.8 (rouge
   si l'entrée est gardée alors que la section a disparu : c'est la
   mutation-témoin du geste 6, à rejouer).
2. `assertion-fenetre-coherence.test.js` — « aucune entrée périmée » et « aucun
   site hors liste close » verts (mutation-témoin : garder l'entrée du geste 7 →
   rouge).
3. `commands-shape-coherence.test.js`, `Q1` — vert sans le fichier supprimé
   (mutation-témoin : garder l'entrée du geste 8 → rouge, fichier illisible).
4. Aucun fichier de `__tests__/` n'importe plus `tools/sdd-telemetry/` :
   `git grep -n "tools/sdd-telemetry" -- __tests__ tools commands` ne rend rien.
5. La suite complète verte.

## Vérification

Dans le worktree (après `npm install`, préalable explicite dans ce dépôt — voir
`CLAUDE.md` global) :

```bash
npm test
git grep -n -I -E "sdd-telemetry|autostart\.mjs|4318|OTEL_|TELEMETRY_EXIT" -- . ':!specs'
git grep -n "Étape 4.8" -- commands/send.md tools/sdd/points-d-arret.json
```

Attendu : suite verte ; le second `git grep` ne rend rien ; le premier rend
**exactement deux** lignes, simulées le 2026-09-26 en excluant du grep les fichiers
que la portée supprime ou retaille : `__tests__/assertion-fenetre-coherence.test.js`
(`FIXTURE_TO_CONTAIN`, chaîne synthétique — geste 7) et
`__tests__/skill-size-ceiling-coherence.test.js` (récit daté de SKILL-103 — D5).
Toute autre ligne est un porteur oublié.

**Voie humaine, après `/send`** (D4) — faite par l'utilisateur, pas par
l'implémenteur :

1. retirer de `~/.claude/settings.json` les dix clés de
   `grep -n -E "OTEL|TELEMETRY" ~/.claude/settings.json`, puis rejouer ce grep :
   il ne rend rien ;
2. au `/send` suivant, sur n'importe quel projet : aucune ligne `⚠️ Télémétrie`
   ni `TELEMETRY_EXIT=` dans la sortie.

## Matière pour la maturation (non arbitrée)

**L'inventaire de ce qui reste, relevé le 2026-09-26 — à vérifier, pas à recopier tel
quel.**

- `settings.json`, lignes 54-63 : le bloc `CLAUDE_CODE_ENABLE_TELEMETRY` et les neuf
  variables `OTEL_*`. ⚠️ C'est la **configuration active de l'utilisateur** : régime
  « checkout live », commit scopé.
- `commands/send.md` : l'**Étape 4.8** entière, **et** la clause conditionnelle de
  l'Étape 5 qui imprime la ligne `⚠️ Télémétrie`. ⛔ Les deux, pas l'une : l'Étape 5 lit
  `TELEMETRY_EXIT`, qui n'existerait plus.
- `tools/sdd-telemetry/` : `autostart.mjs`, `collector.mjs`, `read.mjs`.
- `__tests__/sdd-telemetry-coherence.test.js` et
  `__tests__/telemetry-autostart-coherence.test.js`.
- Bandeaux de supersession sur `specs/skill-78.md` et `specs/skill-121.md` —
  ⚠️ **poser un bandeau, pas réécrire** : ces specs racontent une décision qui a été
  juste à sa date.
- ⛔ **Greper `sdd-telemetry`, `autostart`, `4318` et `OTEL` dans tout le dépôt avant de
  figer la portée** : le `CLAUDE.md` global et d'autres skills peuvent les citer. Le
  contrôle 1 de `rules/maturation.md` — greper le nom, pas seulement ses porteurs
  connus — s'applique en plein.

**Questions à trancher, aucune n'est ouverte.**

- **Que fait-on des 125 instantanés déjà captés** (`~/sdd-metrics/telemetry/`, 8,3 Mo) ?
  La voie `V7-a` disait « les instantanés déjà captés restent lisibles dans les deux
  issues ». ⛔ Une suppression de données est irréversible et n'est pas impliquée par le
  démontage de l'appareillage : la proposer, ne pas la présumer. ⚠️ Et `read.mjs` est ce
  qui sait les lire — le supprimer les rend muets même si on les garde. Trancher les deux
  ensemble.
- **`~/sdd-metrics/` porte aussi `cycles/`** — les fiches de revue, qui sont **vivantes**
  et ont fourni cinq des sept arbitrages ci-dessus. ⛔ Ne toucher à rien sous `cycles/`,
  ni au `README.md` du dossier s'il décrit les deux.
- **SKILL-146 est fermé en `wont`** par cet arbitrage (son § Matière posait lui-même ce
  critère : « issue A retenue, ce ticket est caduc »). Vérifier qu'aucune référence
  pendante ne subsiste — c'est le motif de SKILL-137.
- **Le `.vbs` est déjà supprimé** : le ticket ne le refait pas. Mais sa **sauvegarde** vit
  dans un scratchpad de session, qui ne survivra pas. Si l'on veut pouvoir redémarrer la
  collecte un jour, le dire et décider où ce lanceur est conservé — ou assumer qu'il se
  réécrit en trois lignes.

**Ce que ce ticket ne doit pas faire** : rouvrir l'arbitrage, ni toucher aux **fiches**
(`~/sdd-metrics/cycles/`), ni à `tools/review-log/`, qui n'ont rien à voir avec OTEL et
portent l'essentiel de la mesure réellement utilisée.
