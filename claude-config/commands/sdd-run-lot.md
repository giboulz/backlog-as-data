# /sdd-run-lot <ID...> — Passe séquentielle sur un lot (« mature ces sujets puis send puis sdd run ticket sur les tickets ») : /mature, maturation sur main, puis /sdd-run-ticket ticket par ticket, sans s'interrompre hors vraie demande

Le workflow standard de l'utilisateur est une **suite** : maturer un lot, amener la
maturation sur `main`, puis lancer `/sdd-run-ticket` sur chaque ticket du lot. Ce
skill la tient d'une seule traite : il **invoque** les trois autres skills, dans cet
ordre, et ne s'interrompt que là où un maillon pose une vraie demande, ou sur un
fait contraire à une précondition.

**Séquentiel seulement** — un ticket à la fois, dans l'ordre donné. Le mode
parallèle est hors de ce skill ([`specs/skill-153.md`](../specs/skill-153.md),
§ Problème) : l'orchestrateur est la seule chose qui ne se parallélise pas, et un
vrai parallélisme, c'est une session par ticket, ouverte à la main.

**Chaque maillon est invoqué par l'outil `Skill`, jamais exécuté de mémoire.** C'est
ce qui recharge la version **courante** d'un skill qu'un cycle précédent de la passe
vient de modifier dans le checkout live (risque écrit dans
`commands/sdd-run-ticket.md`, § Doctrine de frontière de session), et c'est ce qui
exécute ses étapes **toutes**, dans leur texte. Coût assumé : chaque invocation
réinjecte le texte du skill invoqué, ce qui rapproche la compaction (§ Compaction).

**Specs** : ce fichier est un artefact de `claude-config` — toute modification passe
par un ticket `SKILL-NN` dans [`specs/`](../specs/). Sa conception :
[`specs/skill-153.md`](../specs/skill-153.md).

**Substitutions** — les valeurs que TOI, orchestrateur, résous avant d'exécuter une
commande : `<TICKET-ID>` un id du lot ; `<IDS_LOT>` les ids du lot, dans l'ordre
donné, séparés par des virgules dans un sujet de commit ; `<IDS_A_MATURER>` les ids
que l'Étape 1 passe à `/mature` ; `<RACINE_SESSION>` la racine du dépôt de la
session (`git rev-parse --show-toplevel`) ; `<RACINE_CIBLE>` le champ `targetRoot`
du JSON de `resolve`, commun à tout le lot ; `<SPEC_PATH>` le champ `specPath` du
JSON de `resolve` d'un id, relatif à `<RACINE_CIBLE>` ; `<CHECKOUT_PRINCIPAL>` le checkout
principal du dépôt cible (§ Étape 0) ; `<RACINE_DEPOT>` un dépôt à commiter
(§ Étape 2) ; `<CHEMINS_MATURATION>` les chemins du lot commité dans ce dépôt,
relatifs à sa racine, **un argument quoté par chemin** (les commandes n'en montrent
qu'un) ; `<IDS_RESTANTS>` les ids de la ligne de reprise (§ Compaction) ;
`<BLOQUEUR>` l'id d'un ticket dont dépend un id du lot (§ Étape 2.5).

---

## Arguments

- **`<ID...>`** — un ou plusieurs ids, séparés par des espaces. Le lot est traité
  **dans l'ordre donné** : la passe ne le réordonne jamais.
- **`--repo <chemin>`** — optionnel, passé **verbatim** à chaque `resolve` de
  l'Étape 0 et à chaque maillon qui l'accepte (`/mature`, `/sdd-run-ticket`) ;
  `/send` n'en prend aucun, il lit le répertoire courant (`commands/send.md`).

Aucun id : **stopper** sans rien résoudre, et afficher :
```
✗ Usage : /sdd-run-lot <ID...> [--repo <chemin>] (ex. /sdd-run-lot SKILL-98 SKILL-99)
```

---

## Étape 0 — Résoudre le lot et relire les statuts

Avant le premier maillon, sans rien muter. Pour **chaque** id, la résolution passe
par `preflight resolve` — le même outil que `/mature` et `/sdd-run-ticket` appellent
à leur Étape 1 :

```bash
PREFLIGHT="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd','preflight.mjs'))")"
SESSION_ROOT="$(git rev-parse --show-toplevel)"
node "$PREFLIGHT" resolve --ticket "<TICKET-ID>" --session-root "$SESSION_ROOT"
```

`$SESSION_ROOT` porte `<RACINE_SESSION>`. Si `--repo` a été donné, il s'ajoute
verbatim à chaque appel.

**Préconditions — chacune, en défaut, est une anomalie** : la passe s'arrête avant
le premier maillon, en nommant l'id et le fait, sans rien muter.

- Un id **introuvable** — `resolve` sort en code non nul : relaie son message tel
  quel.
- Un id dont le JSON porte **`ambiguous`** à `true`, sans `--repo` : la passe ne
  répond pas à une gate `(i) dépôt ambigu` à la place de l'utilisateur. L'autre
  copie se prend par `--repo`.
- Un lot **multi-dépôts** : la règle est celle de `commands/mature.md`, § Étape 1
  (« Un lot est mono-dépôt »), son domicile — appliquée ici avant le premier
  maillon, pas recopiée.
- Une **maturation qui n'a pas atteint `main`** — un id que la résolution lit
  `todo` dans `<RACINE_CIBLE>`, et dont la spec y porte un travail que `main`
  n'a pas : modifiée ou non suivie (première commande), ou modifiée par un
  commit de la branche absent de `main` (seconde commande, sans objet quand
  `<RACINE_CIBLE>` est sur `main`). Une sortie non vide suffit :

  ```bash
  git -C "<RACINE_CIBLE>" status --porcelain -- "<SPEC_PATH>"
  git -C "<RACINE_CIBLE>" log --oneline main..HEAD -- "<SPEC_PATH>"
  ```

  C'est typiquement la maturation d'une passe interrompue entre l'Étape 1 et la
  fin de l'Étape 2. La passe ne la refait pas — `/mature` rouvrirait un lot déjà
  tranché — et ne la commite pas non plus : sans le bandeau de `/mature`, elle
  ne sait pas quels fichiers la composent (porteurs d'escalade, tickets
  ouverts). L'utilisateur l'amène sur `main` (le commit de l'Étape 2, point 4,
  et, hors de `main`, `/send`), puis relance. Ce contrôle précède la table des
  régimes ci-dessous, qui ne voit pas une maturation non commitée.

`<RACINE_CIBLE>` désigne ensuite la racine commune du lot.

Les dépendances du lot ne se contrôlent pas ici : c'est la maturation de
l'Étape 1 qui en fait apparaître la plupart. Leur contrôle unique est celui de
l'Étape 2.5, après la maturation et avant le premier cycle.

**Le checkout principal.** Les statuts se relisent dans le checkout principal du
dépôt cible, jamais dans un worktree : après un `/send`, un worktree porte l'état
d'avant le ticket. C'est la première entrée de `git worktree list` :

```bash
git -C "<RACINE_CIBLE>" worktree list --porcelain | sed -n '1s/^worktree //p'
```

**Relire un statut** — `resolve` pointé sur ce checkout, champ `status` :

```bash
node "$PREFLIGHT" resolve --ticket "<TICKET-ID>" --session-root "<CHECKOUT_PRINCIPAL>" --repo "<CHECKOUT_PRINCIPAL>"
```

Cette relecture n'est pas une résolution : le dépôt est déjà tranché, et `--repo`
y nomme son checkout principal — seule forme de `resolve` qui ne reprend pas le
`--repo` de l'utilisateur, parce qu'un `--repo` qui nommerait un worktree
relirait l'état d'avant le ticket.

Un id **absent du checkout principal** — la relecture sort en code non nul
alors que la résolution l'a trouvé dans `<RACINE_CIBLE>` — n'a jamais atteint
`main` : un ticket créé dans le worktree de la session et pas encore envoyé. La
relecture n'a pas de statut à rendre ; le sien est celui que la résolution a lu
dans `<RACINE_CIBLE>`, et la table ci-dessous s'y applique. Un `maturing` y est
dans la passe : l'Étape 1 le mature, l'Étape 2 l'amène sur `main`. Ce repli ne
vaut qu'au départ, ici et pour la ligne de reprise (§ Compaction) : à
l'Étape 3, un id absent du checkout principal est une maturation qui n'a pas
atteint `main`.

| Statut relu au départ | Régime |
|---|---|
| `maturing` · `todo` | dans la passe |
| `merged` · `shipped` | sauté — ni maturé ni lancé, signalé au récap final |
| `wip` · `parked` · `wont` | **anomalie** avant le premier maillon : un `wip` est peut-être en cours ailleurs ; `parked`/`wont` sont un engagement, pas un cycle |

---

## Étape 1 — `/mature` sur le lot

Cardinalité : **une fois**, sur le lot. Ses ids, `<IDS_A_MATURER>` : ceux du lot en
`maturing`, **et** ceux en `todo` qui portent une escalade ouverte — une ligne par
escalade, ouverte sur l'id de son porteur :

```bash
cd "<CHECKOUT_PRINCIPAL>" && node "$HOME/.claude/tools/backlog/backlog.mjs" escalations
```

S'il n'y a aucun id à maturer, le maillon est **sauté**, et l'Étape 2 avec lui :
la passe va directement à l'Étape 2.5, dans le même message. Une maturation d'une passe précédente qui n'a pas atteint `main` ne passe pas
par là : l'Étape 0 l'a arrêtée avant. Un id `merged`/`shipped` qui porte une
escalade ouverte reste sauté (§ Étape 0) : le récap final le signale, sa
re-maturation est un `/mature` à part.

Sinon : invoquer `/mature <IDS_A_MATURER>` par l'outil `Skill`, dans l'ordre donné,
suivi de `--repo` verbatim s'il a été donné. Sa fin — le récap final de `/mature` —
n'est pas une fin de tour (§ Où le tour se termine) : l'Étape 2 part dans le même
message.

Pas de relecture des statuts ici : tant que l'Étape 2 n'a pas amené la maturation
sur `main`, le checkout principal peut encore porter `maturing` pour un id que
`/mature` a maturé dans la session. C'est l'Étape 2.5 qui relit la première,
après l'Étape 2 ; puis l'Étape 3, point 1, avant chaque cycle.

---

## Étape 2 — Amener la maturation sur `main`

Sautée avec l'Étape 1. `/sdd-run-ticket` ne voit que ce qui est commité sur `main`
(son Étape 3.5) : la maturation doit y être avant le premier cycle.

**Le lot commité** est l'ensemble des fichiers que le bandeau de `/mature` nomme
dans ses dépôts à commiter (`commands/mature.md`, « les dépôts à commiter se
**dérivent** ») : specs du lot, specs porteuses d'un marqueur `escalations close`,
spec de chaque ticket ouvert, `backlog.json` et `specs/backlog.md` — **dans chaque
dépôt** qu'il nomme. `backlog.json` et `specs/backlog.md` sont des agrégats : ils
partent entiers, mutations de sessions parallèles comprises.

Par dépôt `<RACINE_DEPOT>` : d'abord les **contrôles** (points 1 à 3), sur
**tous** les dépôts avant le premier commit — un arrêt ne laisse jamais un dépôt
commité et l'autre non ; puis les **actions**, dépôt par dépôt : le commit du
point 4, **ensuite** le `/send` du point 5.

1. **Rien à commiter** — `git -C "<RACINE_DEPOT>" status --porcelain` ne rend
   aucun des `<CHEMINS_MATURATION>` : dépôt sauté.
2. **Spec référencée non suivie** — le seul cas d'arrêt des agrégats, une
   **anomalie** : une spec référencée par `backlog.json`, **pas suivie par git**,
   et hors de `<CHEMINS_MATURATION>`. Le versionner graverait une référence vers
   un fichier absent. La commande liste les specs non suivies :

   ```bash
   cd "<RACINE_DEPOT>" && node -e "for (const t of require('./backlog.json').tickets) console.log(t.file)" | while read -r f; do git ls-files --error-unmatch -- "$f" >/dev/null 2>&1 || echo "$f"; done
   ```

3. **La branche** du dépôt décide de la suite :

   ```bash
   git -C "<RACINE_DEPOT>" rev-parse --abbrev-ref HEAD
   ```

   - `main` (cas nominal d'un `SKILL-NN` depuis un autre dépôt) → le commit du
     point 4, **sans** `/send` : il n'y a rien à envoyer ;
   - une autre branche → le commit du point 4, puis le `/send` du point 5 —
     **seulement si** cette racine est la racine de la session
     (`<RACINE_DEPOT>` égale `<RACINE_SESSION>`) : `/send` lit le répertoire
     courant (`commands/send.md`). Sinon : **anomalie**, la passe s'arrête sans
     commiter.

     Et seulement si la branche ne porte **rien d'autre** que la maturation :
     `/send` livre tout le worktree, pas le seul commit du point 4 — son Étape 1
     commite tout arbre sale par `git add -A`, ses Étapes 3 et 4 amènent toute la
     branche dans `main`, et son Étape 4.6 la pousse en mode `push`
     (`commands/send.md`). La première commande ne doit rendre aucune ligne hors
     de `<CHEMINS_MATURATION>`, la seconde aucun commit :

     ```bash
     git -C "<RACINE_DEPOT>" status --porcelain
     git -C "<RACINE_DEPOT>" log --oneline main..HEAD
     ```

     Sinon : **anomalie** — la passe s'arrête sans commiter : du travail que
     l'utilisateur n'a pas demandé de livrer partirait sur `main`.

4. **Le commit** — `add` d'abord, parce que `commit --only` refuse un chemin que
   git ne suit pas encore (la spec d'un ticket ouvert par `/mature`), puis `--only`,
   qui ne commite que ces chemins, quoi que l'index porte d'autre :

   ```bash
   git -C "<RACINE_DEPOT>" add -- "<CHEMINS_MATURATION>"
   git -C "<RACINE_DEPOT>" commit --only -m "docs(<IDS_LOT>): maturation" -- "<CHEMINS_MATURATION>"
   ```

   Type `docs(`, **jamais** `feat`/`fix` : le hook `merge` de `/send` promeut les
   ids des sujets `feat`/`fix` (`commands/send.md`, « Seuls `feat` et `fix`
   promeuvent un ticket »), et un commit de maturation n'est la livraison d'aucun
   ticket.

5. **Le `/send`** — sur une autre branche que `main` seulement (point 3) :
   `/send` invoqué par l'outil `Skill`, **après** le commit du point 4. Avant lui,
   son Étape 1 commiterait la maturation elle-même, sous un type qu'elle dérive
   (`feat`/`fix`, jamais `docs`) — et le point 4 ne trouverait plus rien.

La fin de cette étape — le commit du point 4, ou la fin de `/send` — n'est pas
une fin de tour : l'Étape 2.5 part dans le même message.

Un arrêt de cette étape — aux points 2 ou 3, ou un STOP de `/send` — laisse une
maturation écrite qui n'a pas atteint `main`. Le récap final la nomme, avec, par
dépôt, ses `<CHEMINS_MATURATION>` et les commandes des points 4 et 5 qui restent
à jouer : sans elles, la relance s'arrête sur cette maturation (§ Étape 0), elle
ne la retrouve pas d'elle-même.

---

## Étape 2.5 — Dépendances du lot, avant le premier cycle

Cardinalité : **une fois**, à chaque passe — y compris quand les Étapes 1 et 2
sont sautées : un lot déjà `todo` peut porter des dépendances tout autant. C'est
le seul contrôle des dépendances de la passe ; l'Étape 0 n'en fait aucun, parce
que la maturation de l'Étape 1 en fait apparaître la plupart.

Les statuts du lot sont **relus à l'entrée de cette étape** (§ Étape 0,
« Relire un statut »), pour chaque id qui n'a pas été sauté au départ —
jamais ceux lus à l'Étape 0 : pris avant la maturation, ils portent encore
`maturing` pour les ids que `/mature` vient de maturer, et ce sont justement
ceux dont il a pu poser les dépendances. Un id relu autre que `todo` n'est pas
contrôlé ici : son régime est celui de l'Étape 3, point 1, avant son cycle.

Pour chaque id relu `todo`, lire ses dépendances **selon
`commands/sdd-run-ticket.md`, § Étape 4** — les motifs (champ `blockedBy` du
frontmatter et motifs de corps) et la conduite de résolution cross-repo y ont
leur domicile, et ne sont pas recopiés ici. La spec se lit dans le **checkout
principal** (§ Étape 0), où l'Étape 2 vient d'amener la maturation — jamais dans
un worktree. Le statut d'un bloqueur se relit dans le checkout principal de
**son** dépôt (§ Étape 0, « Le checkout principal »).

Chaque dépendance `(id, bloqueur)` se classe ainsi :

| Bloqueur | Régime |
|---|---|
| dans le lot, placé **avant** l'id dans l'ordre donné | rien : l'Étape 3 le livre avant lui, et s'interrompt s'il ne livre pas (point 6) |
| dans le lot, placé **après** l'id | **souci** — ordre contraire |
| hors lot, `merged` ou `shipped` | rien : seuls ces deux statuts sont livrés |
| hors lot, tout autre statut | **souci** — bloqueur non livré, statut nommé |
| introuvable dans les racines scannées | **souci** — statut inconnu, pas nécessairement non livré |
| dans le lot mais **sauté** (`merged`/`shipped` au départ) | rien |

La passe ne réordonne jamais l'ordre de l'utilisateur : elle signale.

Pour chaque ligne de souci, la passe retient le statut relu du bloqueur — y
compris celle d'un ordre contraire, dont la ligne affichée ne le nomme pas, et
« introuvable » quand il n'y en a pas : c'est ce statut que compare la règle
du `oui` ci-dessous.

**Aucun souci** → aucune question, l'Étape 3 part dans le même message.

**Au moins un souci** → la passe liste **tous** les soucis du lot d'un bloc,
puis pose une seule question :

```
⚠️ Dépendances du lot :
   <TICKET-ID> dépend de <BLOQUEUR> — <motif : ordre contraire | status: <statut>, pas encore livré | introuvable (racines scannées : …)>
   … une ligne par souci
Lancer le lot quand même ? (oui / non)
```

`oui` → l'Étape 3 part. **Toute autre réponse, y compris l'absence de réponse**
→ la passe s'arrête avant l'Étape 3 : récap final — les ids de la passe
« non lancé », les ids sautés au départ « sauté » (§ Récap final) —, et ligne de
reprise (§ Compaction). Aucun défaut. C'est une **anomalie** — un
fait constaté contraire à une précondition du chemin nominal, avec question
posée —, jamais une barrière : la question n'est rendue que sur un fait
constaté, jamais sur le chemin nominal.

**Le `oui` vaut pour la même question chez `/sdd-run-ticket`.** Quand l'Étape 4
d'un `/sdd-run-ticket` invoqué par la passe pose sa question
(`Lancer quand même ? (oui / non)`) sur une dépendance **identique** à une ligne
que l'utilisateur a acceptée ici — même id, même bloqueur, **même statut relu** —,
la passe y répond `oui` sans la reposer : c'est la réponse de l'utilisateur, pas
une réponse à sa place. Tout écart — un autre bloqueur, un statut qui a changé,
une dépendance absente de la liste acceptée — → la question est relayée à
l'utilisateur, comme toute question d'un maillon (§ Ce qui interrompt la passe).

---

## Étape 3 — `/sdd-run-ticket`, un ticket à la fois

Cardinalité : une fois par id en `todo`, **dans l'ordre donné**. Pour chaque id :

1. **Statut, avant** — relu (§ Étape 0). `todo` → la suite ; `merged`/`shipped` →
   sauté, signalé au récap final ; tout autre → **anomalie**, la passe s'arrête —
   un `maturing` ici, ou un id absent du checkout principal, est une maturation
   qui n'a pas atteint `main`.
2. **Compaction** — le contrôle du § Compaction, avant de lancer le ticket.
3. **Escalades, avant** — relire `escalations` (la commande de l'Étape 1)
   **juste avant** l'invocation du point 4, et retenir cette sortie. Jamais celle
   de l'Étape 1 : prise avant `/mature` et avant les cycles précédents, elle
   précède des réécritures de specs qui déplacent les marqueurs.
4. **Invoquer `/sdd-run-ticket <TICKET-ID>`** par l'outil `Skill`, suivi de `--repo`
   verbatim s'il a été donné.
5. **Escalades, après** — relire `escalations`, puis comparer les deux lectures
   par **clé**. Une ligne se lit `<id> · <fichier>:<ligne> · <titre>` ; sa clé est
   l'`<id>`, le `<fichier>` et le `<titre>`, **sans** le numéro de ligne — une
   réécriture de spec décale une escalade préexistante sans l'ouvrir. L'`<id>`
   est le **premier champ**, jusqu'au premier ` · `, et se compare **égal** à
   `<TICKET-ID>` — jamais « la ligne contient l'id » : `SKILL-15` est une
   sous-chaîne de `SKILL-153`, et un titre peut citer un autre ticket. Une clé
   d'`<id>` égal à `<TICKET-ID>`, plus fréquente après qu'avant, interrompt la
   passe (§ Ce qui interrompt la passe). Une ligne qui n'a pas cette forme
   (« aucune escalade ouverte. ») n'est pas une escalade.
6. **Statut, après** — relu : `merged` ou `shipped` → l'id suivant, dans le même
   message. Tout autre statut → **anomalie**, la passe s'arrête : le cycle n'a
   pas livré.

---

## Ce qui interrompt la passe

**La passe ne franchit aucun arrêt.** Tout arrêt d'un maillon arrête la passe ;
seules les attentes de notification d'un agent lancé en `run_in_background: true` —
nature `reprise-auto` de `tools/sdd/points-d-arret.json` — reprennent sans
l'utilisateur.

- Un arrêt **qui pose une question** (objection de challenge, escalade de
  `/mature`, gate `(i) dépôt ambigu`) : la réponse de l'utilisateur laisse le
  maillon finir, puis la passe continue au maillon suivant. Une exception : la
  question de dépendance de `/sdd-run-ticket`, § Étape 4, à même id, même
  bloqueur, **même statut relu** qu'une ligne acceptée à l'Étape 2.5 — la passe
  y répond `oui`, c'est la réponse que l'utilisateur a déjà donnée ; tout écart
  est relayé à l'utilisateur (§ Étape 2.5).
- La question des **dépendances du lot**, à l'Étape 2.5 : posée une seule fois,
  avant le premier cycle. `oui` → l'Étape 3 part ; toute autre réponse, absence
  comprise → la passe ne lance aucun cycle et ne reprend pas d'elle-même : récap
  final, avec les lignes de soucis, et ligne de reprise (§ Compaction).
- Un arrêt **sans question** (STOP d'anomalie, d'un maillon ou de la passe) : la
  passe ne reprend pas d'elle-même. Elle rend le récap final et la ligne de reprise
  (§ Compaction). Un refus, par le harnais, du lancement `Agent` de
  l'**implémenteur** (« worktree could not be verified » ; `/sdd-run-ticket`,
  § Étape 6) en est un : aucun rejeu automatique. Le cycle a alors remis le
  ticket en `todo` s'il l'était au départ : il figure dans la ligne de reprise
  — en cross-repo, relançable une fois libérés le worktree et la branche que
  le cycle a nommés. Un refus aux Étapes 6.3, 6.5 ou 6.6.5 laisse le ticket `wip`
  (un travail est commité) : une anomalie à la relance (§ Étape 0), inchangée.
- Un cycle qui a **ouvert** une escalade : la liste de `escalations` est lue
  **avant et après** chaque cycle (§ Étape 3), et seule une entrée nouvelle de l'id
  du cycle compte — comparée par clé (§ Étape 3, point 5) : une escalade
  préexistante, même déplacée, n'interrompt rien. La passe s'arrête
  après ce cycle, sur le récap final : l'escalade est à arbitrer par l'utilisateur.

---

## Où le tour se termine — liste fermée

Le tour ne se termine que sur :

1. une attente `reprise-auto` d'un maillon — la notification d'un agent lancé en
   `run_in_background: true` ;
2. un arrêt du § Ce qui interrompt la passe ;
3. la fin de la passe — le récap final.

Hors de ces trois, la fin d'un maillon — récap final de `/mature`, message de fin de
`/send`, Étape 7 de `/sdd-run-ticket` — n'est **pas** une fin de tour : le maillon
suivant part dans le **même message**. `/mature` et `/send` n'ont pas de liste
fermée de leurs fins de tour : c'est cette clause-ci qui les enchaîne. Celle de
`/sdd-run-ticket` s'y prête déjà : sa fin de tour 5 ne vaut que « quand la consigne
reçue ne demande rien après ce cycle », et la passe demande la suite.

---

## Compaction — une anomalie, constatée avant chaque ticket

La taille d'une vague n'est pas ce skill : elle relève de la § Doctrine de frontière
de session de `commands/sdd-run-ticket.md`, son domicile. Ce skill y renvoie et
n'écrit aucun nombre : le lot est celui que l'utilisateur a nommé.

Une **compaction** survenue pendant la passe est un fait contraire à une
précondition — le contexte de la passe est entier : **anomalie**, la passe s'arrête.
Elle se constate **avant de lancer chaque ticket** (§ Étape 3). Moyen : le harnais
remplace l'historique par un message de résumé qui s'ouvre sur « This session is
being continued from a previous conversation that ran out of context » ; dans le
transcript de la session (`$HOME/.claude/projects/<projet>/<session>.jsonl`), ce
message porte `"isCompactSummary":true`.

À l'arrêt, la passe rend la **ligne de reprise** `/sdd-run-lot <IDS_RESTANTS>` —
`<IDS_RESTANTS>` sont les ids du lot dont les statuts relus dans le checkout
principal (§ Étape 0) sont encore `maturing` ou `todo`, dans l'ordre donné, suivis
de `--repo` verbatim s'il a été donné. Les `wip` sont signalés à part, « à
vérifier », hors de la ligne : un `wip` au départ est une anomalie (§ Étape 0).
Relancer `/sdd-run-lot` dans une conversation neuve est donc toujours sûr : tout se
recalcule depuis la donnée git, aucun état de conversation n'est requis. Une
maturation écrite qui n'a pas atteint `main` — arrêt entre l'Étape 1 et la fin de
l'Étape 2 — n'est ni refaite ni ignorée : la relance la constate à l'Étape 0 et
s'y arrête, jusqu'à ce que l'utilisateur l'ait amenée sur `main` (§ Étape 2, les
commandes que le récap final lui rend).

⚠️ **Limite déclarée.** Une compaction survenue **en cours de cycle** n'est vue
qu'au ticket suivant ; et le résumé peut ne pas garder la consigne de contrôle
elle-même. `/sdd-run-ticket` y est exposé à l'identique ; un garde pendant le cycle
serait un autre ticket.

---

## Notification

La notification est un **confort, jamais un arrêt**. À chaque arrêt de la passe, et
à sa fin, si l'outil `PushNotification` est disponible
(`ToolSearch "select:PushNotification"`), la passe envoie une ligne qui nomme
l'arrêt — l'id, le maillon, le motif ; absent, rien : le message final suffit.

---

## Récap final

Rendu à la fin de la passe et à tout arrêt sans question — une anomalie, ou une
escalade ouverte par un cycle —, une ligne par id du lot, dans l'ordre donné :

| Id | Issue |
|---|---|
| `<TICKET-ID>` | une parmi : `shipped` · `merged` · arrêt — le maillon et son motif · sauté — le statut au départ · non lancé — la passe s'est interrompue avant lui |

Suivi, s'il y a lieu : de la ligne de reprise (§ Compaction), des `wip` « à
vérifier », des ids sautés qui portent une escalade ouverte (§ Étape 1), des
escalades ouvertes par la passe, et d'une maturation qui n'a pas atteint `main` —
par dépôt, ses `<CHEMINS_MATURATION>` et les commandes de l'Étape 2 (points 4
et 5) à jouer avant la relance.

Sur toute réponse autre que `oui` à la question de l'Étape 2.5, le récap rend
« non lancé » les ids de la passe ; les ids sautés au départ gardent « sauté »
et leur statut, comme ailleurs dans ce tableau. Suivent les lignes de soucis de
cette question, telles qu'elles ont été posées, et la ligne de reprise.
