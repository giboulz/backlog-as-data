---
id: SKILL-153
title: Verbe de chainage SEQUENTIEL : un lot -> mature -> send -> sdd-run-ticket ticket par ticket, sans rendre la main hors vraie demande
type: ticket
status: shipped
priority: must
blockedBy: SKILL-149, SKILL-150
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-26
---

# SKILL-153

## Problème

**Le besoin, énoncé par l'utilisateur le 2026-09-25, verbatim :**

> « Mon workflow standard, c'est "mature ces sujets puis send puis sdd run ticket sur les
> tickets". Si y a pas de soucis, d'escalade, ou de challenge à traiter, je veux que ce
> soit traité d'une seule traite. Je ne suis pas en permanence devant la conversation, je
> veux que ça tourne, et j'interviens quand y a une vraie demande. »

> « Il me faut un skill sdd run ticket pour le **séquentiel seulement**. (on fait X puis Y
> puis Z) »

### Ce qui manque, exactement

`/sdd-run-ticket` prend **un seul** ticket — constaté dans son § Arguments :

```
✗ Usage : /sdd-run-ticket TICKET-ID [--repo <chemin>] (ex. /sdd-run-ticket ANALYTICS-02S)
```

Une passe de N tickets est donc **N invocations**, et la question n'est pas *quoi* mais
**qui les émet**. Aujourd'hui c'est l'utilisateur, qui doit donc être présent N fois.

### ⛔ Le mode PARALLÈLE est explicitement hors de ce ticket, et voici pourquoi

L'utilisateur avait d'abord demandé deux modes (parallèle / séquentiel), puis a retenu le
**séquentiel seul** après cette objection, qu'il faut garder écrite :

**L'orchestrateur est la seule chose qui ne se parallélise pas.** N cycles simultanés dans
une conversation, ce sont N machines à états entrelacées, chacune avec ses appels
`gate.mjs`, ses spawns de revue, sa correction, son registre, son `/send`. C'est le
terrain où l'agent est **mesurablement** le plus faible :
`candidate-relecteurs-serialises` est à **n=4**, dont deux récidives *avec le candidat
chargé en contexte*, et `candidate-etape-sautee-skill-execute-a-la-main` décrit
exactement la défaillance (exécuter les étapes d'un skill imbriqué et en oublier une,
sans aucun garde-fou de complétude).

Un vrai parallélisme voudrait **une session par ticket**, pas une conversation qui en
jongle N. L'utilisateur le fera à la main quand il le voudra ; c'est `/suivi` qui lui dit
ce qui est parallélisable, et **c'est lui qui gère le séquencement**.

### Le plafond dur du mode séquentiel : le contexte

`/suivi` plafonne lui-même les conversations d'implémentation à **3–5 tickets**, et la
mesure `V6-b` du 2026-09-14 (27 sessions captées, 1,49 G tokens) donne, dans les sessions
à cycles : **main 50 %**, sous-agents 46 %, auxiliaire 5 %. L'orchestrateur n'est donc pas
un poste marginal qu'on peut empiler indéfiniment. ⚠️ Le verbe doit **savoir s'arrêter
proprement et passer la main à une conversation neuve**, pas compacter en vol.

## Décision

**D0 — Les deux préalables, constatés le 2026-09-26.** [SKILL-149](specs/skill-149.md) est
`shipped` (`tools/sdd/points-d-arret.json`). [SKILL-152](specs/skill-152.md) est **caduc**
(`wont`) : SKILL-111 (`8794bb8`) a déjà fait du correcteur neuf le seul mode de l'Étape 6.5
de `/sdd-run-ticket`, et `__tests__/impl-fix-wiring-coherence.test.js` interdit le mot
`SendMessage` dans le skill. La reprise de la correction ne dépend donc d'aucun contexte
vivant. Préalable ajouté : [SKILL-150](specs/skill-150.md), qui fait qu'après lui **tout**
arrêt restant des trois skills est une vraie demande (aucune entrée `barriere` dans
l'inventaire, T9d de SKILL-150). Constat : `node tools/backlog/backlog.mjs list`.

**D1 — Un skill distinct, `/sdd-run-lot <ID...>`, qui INVOQUE les trois autres.** Nouveau
fichier `commands/sdd-run-lot.md`. Chaque maillon est invoqué par l'outil `Skill`, jamais
exécuté de mémoire : c'est ce qui recharge la version **courante** d'un skill qu'un cycle
précédent de la passe vient de modifier dans le checkout live (risque écrit dans
`commands/sdd-run-ticket.md`, § Doctrine de frontière de session), et c'est ce qui écarte
`candidate-etape-sautee-skill-execute-a-la-main`. **Coût assumé** : chaque invocation
réinjecte le texte du skill — de l'ordre de 111 Ko pour `/sdd-run-ticket`
(`PLAFOND_SKILL`) —, ce qui rapproche la compaction de D5 ; c'est le prix de la version
courante et d'étapes complètes. Constat de faisabilité, 2026-09-26 : l'outil `Skill` est
dans l'inventaire d'outils d'une session **pendant** l'exécution d'un skill (la passe qui a
maturé ce ticket l'avait en exécutant `/mature`). Le risque qu'un skill imbriqué, une fois
injecté, fasse rendre la main à sa propre fin est fermé par D4bis, pas présumé absent.

> ⚠️ **Supersédé par SKILL-157** : la précondition « ordre donné contre `blockedBy` interne » de D2 est retirée de l'Étape 0 ; les dépendances se contrôlent à l'Étape 2.5, après la maturation ([SKILL-157](skill-157.md), D5).

> ⚠️ **Supersédé par SKILL-236** : borné à la précondition « `resolve` rend
> `ambiguous: true` » — le champ a disparu ; l'id ambigu fait échouer `resolve`,
> cas de la précondition « id introuvable ».

**D2 — Cardinalité de chaque maillon, et régime de chaque statut.** Les statuts se
relisent **dans le checkout principal du dépôt cible** (la première entrée de
`git -C <targetRoot> worktree list`), jamais dans un worktree : après un `/send`, un
worktree porte l'état d'avant le ticket (`candidate-backlog-list-depuis-un-worktree`).

| Maillon | Cardinalité | Invocation |
|---|---|---|
| `/mature` | le lot | une fois, sur les ids du lot en `maturing` **et** ceux qui portent une escalade ouverte (`backlog.mjs escalations`) ; sautée s'il n'y en a aucun |
| maturation vers `main` | chaque dépôt que `/mature` a touché | une fois par dépôt (D3) |
| `/sdd-run-ticket` | un ticket | une fois par id en `todo`, **dans l'ordre donné** |

| Statut au départ | Régime |
|---|---|
| `maturing` · `todo` | dans la passe |
| `merged` · `shipped` | sauté, signalé au récap final |
| `wip` · `parked` · `wont` | **anomalie** avant le premier maillon (un `wip` est peut-être en cours ailleurs ; `parked`/`wont` sont un engagement, pas un cycle) |

Préconditions vérifiées avant le premier maillon, chacune une **anomalie** : un id
introuvable, un id dont `resolve` rend `ambiguous: true` ([SKILL-150](specs/skill-150.md))
sans `--repo`, un lot multi-dépôts (la règle est celle de `/mature` Étape 1, son domicile
— pas recopiée), un ordre donné qui contredit un `blockedBy` interne au lot (ticket placé
avant l'un de ses bloqueurs du lot : la passe ne réordonne pas l'ordre de l'utilisateur).
`--repo`, s'il est donné, est passé **verbatim** à chaque maillon et à chaque `resolve`.

**D3 — Amener la maturation sur `main`.** Le lot commité est l'ensemble des fichiers que le
bandeau de `/mature` nomme dans ses dépôts à commiter (`commands/mature.md`, « les dépôts à
commiter se **dérivent** ») : specs du lot, specs porteuses d'un marqueur
`escalations close`, spec de chaque ticket ouvert, `backlog.json` et `specs/backlog.md` —
**dans chaque dépôt** qu'il nomme. Par dépôt, constat de
`git -C <racine> rev-parse --abbrev-ref HEAD` :
- `main` (cas nominal d'un `SKILL-NN` depuis un autre dépôt) → `git commit --only` sur
  ces chemins, sans `/send` (rien à envoyer :
  `candidate-mature-cross-repo-puis-send-inapplicable`) ;
- une autre branche → le même commit, puis `/send` invoqué par l'outil `Skill` —
  **seulement si** cette racine est celle de la session (`/send` lit le répertoire courant,
  `commands/send.md`) ; sinon **anomalie**.

`backlog.json` et `specs/backlog.md` sont des agrégats : ils partent entiers, mutations de
sessions parallèles comprises. Seul cas d'arrêt (**anomalie**) : une spec référencée par
`backlog.json` qui n'est **pas suivie par git** et n'appartient pas à ce commit — le
versionner graverait une référence vers un fichier absent (`git ls-files --error-unmatch`).

Type de commit : `docs(<IDS>): maturation`, **jamais** `feat`/`fix` — le hook `merge` de
`/send` promeut les ids des sujets `feat`/`fix` (`commands/send.md`, « Seuls `feat` et
`fix` promeuvent un ticket »).

> ⚠️ **Supersédé par SKILL-236** : borné à la gate `(i)` des arrêts qui posent une
> question — elle a disparu ; l'id ambigu est un arrêt sans question (échec de `resolve`).

**D4 — La passe ne franchit AUCUN arrêt.** Tout arrêt d'un maillon arrête la passe ; seules
les attentes de notification d'un agent lancé en `run_in_background: true` (nature
`reprise-auto` de `tools/sdd/points-d-arret.json`) reprennent sans l'utilisateur. Un arrêt
**qui pose une question** (objection de challenge, escalade de `/mature`, gate
`(i) dépôt ambigu`) : la réponse de l'utilisateur laisse le maillon finir, puis la passe
continue. Un arrêt **sans question** (STOP d'anomalie) : la passe ne reprend pas d'elle-même.
La passe s'arrête aussi après un cycle qui a **ouvert** une escalade : la liste de
`backlog.mjs escalations` est lue **avant et après** chaque cycle, et seule une entrée
nouvelle de l'id du cycle compte.

**D4bis — Liste fermée des fins de tour de la passe.** Le tour ne se termine que sur :
(1) une attente `reprise-auto` d'un maillon ; (2) un arrêt de D4 ; (3) la fin de la passe.
Hors de ces trois, la fin d'un maillon — récap final de `/mature`, message de fin de
`/send`, Étape 7 de `/sdd-run-ticket` — n'est **pas** une fin de tour : le maillon suivant
part dans le même message. `/mature` et `/send` n'ont pas de liste fermée de leurs fins de
tour (`grep -n "tour se termine" commands/mature.md commands/send.md` ne rend rien) : c'est
cette clause-ci qui les enchaîne.

**D5 — La compaction est une anomalie ; la taille de vague n'est pas ce skill.** La taille
d'une vague relève de la § Doctrine de frontière de session de `commands/sdd-run-ticket.md`,
son domicile : `/sdd-run-lot` y renvoie et **n'écrit aucun nombre de tickets**. Une
compaction survenue pendant la passe est un fait contraire à une précondition (le contexte
de la passe est entier) : **anomalie**, constatée **avant de lancer chaque ticket**. Moyen
de la constater : le harnais remplace l'historique par un message de résumé qui s'ouvre
sur « This session is being continued from a previous conversation that ran out of
context » ; dans le transcript de la session
(`$HOME/.claude/projects/<projet>/<session>.jsonl`) il porte `"isCompactSummary":true`
(constaté le 2026-09-26 sur un transcript réel). À l'arrêt, la passe rend la ligne de
reprise `/sdd-run-lot <ids>` où `<ids>` sont les ids du lot **relus des statuts** (D2) encore
en `maturing`/`todo`, plus les `wip` signalés « à vérifier ». Relancer `/sdd-run-lot` avec
les mêmes ids est donc **toujours** sûr : tout se recalcule depuis la donnée git, aucun état
de conversation n'est requis.

⚠️ **Limite déclarée.** Une compaction survenue **en cours de cycle** n'est vue qu'au
ticket suivant ; et le résumé peut ne pas garder la consigne de contrôle elle-même.
`/sdd-run-ticket` y est exposé à l'identique aujourd'hui ; un garde plus fort (pendant le
cycle) serait un autre ticket.

**D6 — La notification est un confort, jamais un arrêt.** À chaque arrêt de la passe (et
à sa fin), si l'outil `PushNotification` est disponible (`ToolSearch "select:PushNotification"`),
la passe envoie une ligne qui nomme l'arrêt ; absent, rien — le message final suffit.

## Portée

1. **Créer `commands/sdd-run-lot.md`** : titre en ligne 1 (sa description de
   déclenchement) ; § Arguments (`/sdd-run-lot <ID...> [--repo <chemin>]`, message
   d'usage sur zéro id) ; résolution de chaque id par `preflight resolve` ; D1 à D6 ; récap
   final (un tableau id → issue : `shipped` / `merged` / arrêt et motif / sauté).
2. **`tools/sdd/points-d-arret.json`** : `perimetre` reçoit `commands/sdd-run-lot.md`, et
   chaque ligne du nouveau fichier attrapée par le filet reçoit son entrée (T7 de
   SKILL-149). ⛔ Aucune entrée `barriere` (T9d de SKILL-150) : les arrêts de D2, D3 et D5
   sont des `anomalie`, ceux de D4 renvoient aux maillons.
3. **`__tests__/points-d-arret-coherence.test.js`** : `PERIMETRE_MINIMAL` reçoit le
   nouveau fichier.
4. **Créer `__tests__/sdd-run-lot-coherence.test.js`** (nommé d'après son sujet), cas au
   § Tests.

## Hors-scope

- **Le mode parallèle** — § Problème : une session par ticket, à la main.
- **Retirer ou reclasser un arrêt** — [SKILL-150](specs/skill-150.md) ;
  cette passe consomme le résultat.
- **Un refus transitoire du lancement `Agent`** (« worktree could not be verified »,
  `candidate-reprise-agent-refusee-transitoirement`) : c'est une anomalie qui arrête la
  passe (D4). Un rejeu automatique serait un autre ticket.
- **Un garde de compaction en cours de cycle** — limite déclarée de D5.
- **Un plafond de taille** pour `commands/sdd-run-lot.md` : aucun `commands/*.md` hors
  `sdd-run-ticket.md` n'en porte (`grep -n PLAFOND __tests__/skill-size-ceiling-coherence.test.js`).
- **Modifier `/mature`, `/send` ou `/sdd-run-ticket`** : D4bis enchaîne les maillons depuis
  ce skill, et la fin de tour 5 de `/sdd-run-ticket` (« quand la consigne reçue ne demande
  rien après ce cycle ») s'y prête déjà.

## Tests

> ⚠️ **Supersédé par SKILL-236** : borné à la précondition `ambiguous` de L11 — le champ
> a disparu ; L11 asserte désormais son absence de § Étape 0.

Fichier `__tests__/sdd-run-lot-coherence.test.js`, lecture normalisée par `readNormalized`
(`__tests__/helpers/prompt-blocks.js`). Chaque `it` porte son `⚠️ Mutation témoin :`,
rejouée. Ce sont des tests de présence de règle, comme tous les tests de contenu de ce
dépôt : la justesse sémantique relève de la revue `deep`.

- L1 — le fichier existe ; ligne 1 = `# /sdd-run-lot …` ; § Arguments porte la ligne
  d'usage.
- L2 — il nomme `/mature`, `/sdd-run-ticket` et `/send`, et prescrit l'outil `Skill` pour
  les invoquer.
- L3 — aucune ligne ne porte `Procéder ?` (pas de barrière propre).
- L4 — D3 : le type `docs(` est prescrit pour le commit de maturation, et `feat`/`fix` y
  sont nommés comme interdits avec le motif du hook `merge` ; `--only` est prescrit.
- L5 — D4 : le fichier nomme `reprise-auto` et `escalations`, et dit « avant et après ».
- L6 — D5 : le critère nomme la compaction et `isCompactSummary` ; **aucun** nombre de
  tickets dans le fichier (`/\d\s*(?:[–-]|à)?\s*\d*\s+tickets?\b/` absent), et il renvoie à
  la « Doctrine de frontière de session ».
- L7 — D5 : la ligne de reprise dérive les ids restants des statuts, relus dans le checkout
  principal (`worktree list`).
- L8 — D6 : `PushNotification` est nommé, avec la clause « jamais un arrêt ».
- L9 — `tools/sdd/points-d-arret.json` `perimetre` contient `commands/sdd-run-lot.md`.
- L10 — D2 : les régimes `merged`, `shipped` (sautés) et `wip`, `parked`, `wont`
  (anomalie) sont nommés ; `/mature` est sauté sans id à maturer.
- L11 — D2 : les préconditions `ambiguous`, `blockedBy` et le renvoi à `/mature` Étape 1
  pour le multi-dépôts sont présents ; `--repo` est dit passé **verbatim**.
- L12 — D3 : la bifurcation sur `rev-parse --abbrev-ref HEAD` et la condition « racine de
  la session » pour `/send` sont présentes.
- L13 — D4bis : une liste fermée de **trois** fins de tour, et la phrase qui dit que la fin
  d'un maillon n'en est pas une.
- L14 — récap final : le tableau id → issue est présent.

Les contrôles génériques de `__tests__/commands-shape-coherence.test.js` (F1, F2, F3, R1,
D2) s'appliquent d'eux-mêmes au nouveau fichier (`SCAN_DIRS` contient `commands`).

## Vérification

Dans le worktree de `claude-config` (`npm install` préalable, `CLAUDE.md` global
§ Environnement de test) :

```bash
node -e "console.log(require.resolve('vitest/package.json'))" || npm install
npx vitest run __tests__/sdd-run-lot-coherence.test.js __tests__/points-d-arret-coherence.test.js __tests__/commands-shape-coherence.test.js
npm test
```

Hors suite automatique, à la première utilisation : une passe `/sdd-run-lot` sur deux
tickets `todo` enchaîne les deux `/sdd-run-ticket` par l'outil `Skill` sans question entre
eux. Un échec de ce constat est une escalade E1 sur D1.

## Matière pour la maturation (non arbitrée)

> ⚠️ Section d'origine, conservée telle quelle : SKILL-152 y figure comme préalable, il est
> **caduc** depuis (§ Décision D0).

⚠️ **Deux préalables, tous deux bloquants, tous deux déjà ouverts :**

- [SKILL-152](specs/skill-152.md) — la reprise. Sans repli écrit, une passe non
  surveillée qui perd `SendMessage` laisse un ticket `wip`, des findings non disposés et
  un worktree monté, **et la file ne repart jamais**.
- [SKILL-149](specs/skill-149.md) — la liste **fermée** de ce qui a le droit d'arrêter une
  passe. ⛔ Sans elle, ce verbe décidera au jugement, ticket par ticket, ce qu'il traverse
  et ce qu'il respecte.

**Pistes, à vérifier avant de prescrire — aucune n'a été ouverte.**

- **Nouveau skill, ou drapeau sur l'existant ?** ⚠️ `commands/sdd-run-ticket.md` fait
  **1977 lignes**. Le `CLAUDE.md` de `backlog-cli` porte la règle « découper **avant**
  d'y ajouter ». Un skill distinct qui **invoque** `/sdd-run-ticket` N fois est
  probablement la forme juste — à condition de vérifier qu'un skill peut en invoquer un
  autre dans ce harnais, ce qui **n'est pas acquis** : le constater, ne pas le présumer.
- **Ce que le verbe fait du lot n'est pas symétrique.** `/mature` prend déjà un **lot**
  (« le lot est ce que l'utilisateur a nommé »), `/send` est par worktree, et
  `/sdd-run-ticket` est par ticket. Écrire la cardinalité de chaque maillon avant de
  décrire la boucle.
- **Le plafond de contexte doit être un critère, pas un nombre.** ⛔ Ne pas écrire « 5
  tickets maximum » : cf. `candidate-clause-qui-fige-un-nombre-au-lieu-d-un-critere`
  (n=2). Chercher un signal observable (fenêtre restante, compaction déjà survenue) et
  dire comment on le constate — contrôle 7 de `rules/maturation.md`.
- **La passe de main à une conversation neuve** est le point le plus dur, et il est voisin
  de [SKILL-152](specs/skill-152.md) : les deux demandent de reprendre un état sans
  contexte vivant. Vérifier s'ils ne partagent pas un mécanisme avant d'en écrire deux.
- **La notification.** L'utilisateur n'est pas devant l'écran : « j'interviens quand y a
  une vraie demande ». Constater ce dont le harnais dispose (les sous-agents
  `run_in_background` notifient déjà en fin de course) plutôt que d'inventer un canal.
- ⚠️ **`/send` n'a aucun signal de gate** — que des arrêts sur anomalie. C'est le maillon
  le plus simple de la chaîne, et il ne demande rien à ce ticket.

**Ce que ce ticket ne doit pas faire** : retirer des arrêts. C'est l'objet de
[SKILL-149](specs/skill-149.md) (le critère) et de [SKILL-150](specs/skill-150.md) (les
deux signaux de gate). Ce verbe **consomme** leur résultat, il ne le décide pas.

## Challenge

Maturation du 2026-09-26, cas 2 (challengers vierges archi · sceptique). Objections
dédoublonnées, arbitrées par l'utilisateur en un lot (« ok » sur les issues proposées).

- **Commit de maturation incomplet (porteurs, tickets ouverts, autres dépôts)** → **révisée** (D3).
- **`backlog.json` embarque les sessions parallèles** → **révisée** : arrêt seulement sur
  spec référencée non suivie (D3).
- **`/send` par `Skill` agit sur le cwd de la session** → **révisée** : admis seulement si la
  racine est la session, sinon anomalie (D3).
- **Compaction et « vagues de 3 à 5 » : deux critères pour une frontière** → **révisée** :
  la taille de vague reste chez `/sdd-run-ticket` (renvoi) ; la compaction est une anomalie (D5).
- **Compaction en cours de cycle vue trop tard** → **défendue** : exposition identique de
  `/sdd-run-ticket` aujourd'hui ; écrite en limite déclarée (D5).
- **Marqueur de compaction non cité ; consigne perdue au résumé** → **révisée** : marqueur et
  `isCompactSummary` cités, limite déclarée.
- **Coût du rechargement (~111 Ko par ticket)** → **révisée** : coût nommé et défendu (D1).
- **Statut `wip` non traité** → **révisée** : anomalie au départ, signalé à la reprise (D2, D5).
- **Escalade préexistante prise pour une escalade du cycle** → **révisée** : avant/après (D4).
- **« Reprendre au maillon interrompu » = état de conversation** → **révisée** : relance
  sans état, tout se recalcule depuis les statuts (D4, D5).
- **`/mature` et `/send` n'ont pas de liste fermée des fins de tour** → **révisée** : D4bis.
- **Ordre donné contre `blockedBy` interne** → **révisée** : anomalie (D2).
- **Règle mono-dépôt recopiée de `/mature`** → **révisée** : renvoi à son domicile (D2).
- **Tests muets sur D2/D3/récap/multi-dépôts** → **révisée** : L10–L14.
- **L6 non mécanisable ; « 3–5 tickets » le fait rougir** → **révisée** : aucun nombre de
  tickets dans le fichier.
- **Faisabilité de D1 non constatée avant livraison** → **défendue** : `Skill` constaté
  disponible pendant l'exécution d'un skill ; la supplantation est fermée par D4bis ; un
  échec au premier usage est une E1.
- **Exemplaire du backlog relu non dit** → **révisée** : checkout principal (D2).
- **Un `todo` à escalade ouverte saute `/mature`** → **révisée** : il y entre (D2).
- **`--repo` non transmis** → **révisée** : verbatim à chaque maillon (D2).
- **`ambiguous` non traité** → **révisée** : anomalie avant le premier maillon (D2).
- **L5 ne teste que des mots** → **défendue** : nature des tests de contenu du dépôt ; la
  sémantique relève de la revue `deep`.
- **§ Matière présente SKILL-152 comme bloquant** → **révisée** : ligne de renvoi à D0.
- **Dépendance au plafond de `sdd-run-ticket.md` modifié par SKILL-150** → **défendue** :
  SKILL-153 ne touche pas ce fichier ; le plafond est traité par SKILL-150 (Portée 6).
