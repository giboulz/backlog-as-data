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
`docs/sdd-run-ticket.md`, § Doctrine de frontière de session), et c'est ce qui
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
du JSON de `preflight lot`, commun à tout le lot ; `<CHECKOUT_PRINCIPAL>` son champ
`checkoutPrincipal` (§ Étape 0) ; `<RACINE_DEPOT>` un dépôt à commiter
(§ Étape 2) ; `<CHEMINS_MATURATION>` les chemins du lot commité dans ce dépôt,
relatifs à sa racine, **un argument quoté par chemin** (les commandes n'en montrent
qu'un) ; `<IDS_RESTANTS>` les ids de la ligne de reprise (§ Compaction) ;
`<BLOQUEUR>` l'id d'un ticket dont dépend un id du lot (§ Étape 2.5) ; `<JETON>` le
jeton du verrou de `main` pris pour un dépôt (§ Étape 2, point 4) ;
`<FICHIER_AVANT>` et `<FICHIER_APRES>` deux fichiers du répertoire temporaire de la
session, propres au cycle d'un id (§ Étape 3).

---

## Arguments

- **`<ID...>`** — un ou plusieurs ids, séparés par des espaces. Le lot est traité
  **dans l'ordre donné** : la passe ne le réordonne jamais.
- **`--repo <chemin>`** — optionnel, passé **verbatim** à chaque appel `preflight`
  (`lot`, `deps`) et à chaque maillon qui l'accepte (`/mature`, `/sdd-run-ticket`) ;
  `/send` n'en prend aucun, il lit le répertoire courant (`commands/send.md`).

Aucun id : **stopper** sans rien résoudre, et afficher :
```
✗ Usage : /sdd-run-lot <ID...> [--repo <chemin>] (ex. /sdd-run-lot SKILL-98 SKILL-99)
```

---

## Étape 0 — Résoudre le lot et relire les statuts

Avant le premier maillon, sans rien muter. **Un seul appel** sur tout le lot,
`preflight lot` — il résout chaque id comme `resolve`, l'outil que `/mature` et
`/sdd-run-ticket` appellent à leur Étape 1, puis relit son statut :

```bash
PREFLIGHT="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd','preflight.mjs'))")"
SESSION_ROOT="$(git rev-parse --show-toplevel)"
node "$PREFLIGHT" lot --ticket "<TICKET-ID>" --session-root "$SESSION_ROOT"
```

`$SESSION_ROOT` porte `<RACINE_SESSION>`. Un `--ticket` par id, dans l'ordre
donné ; `--repo`, s'il a été donné, s'ajoute verbatim. L'état du shell ne
persiste pas d'un appel à l'autre : tout bloc qui emploie `$PREFLIGHT` ou
`$SESSION_ROOT` reprend d'abord ces deux lignes. L'outil sort en `0` pour tout
constat, même défavorable ; un code non nul (argument, panne) → relaie son
message tel quel, et la passe ne part pas.

Champs lus du JSON :

| Champ | Rôle |
|---|---|
| `targetRoot` · `checkoutPrincipal` | `<RACINE_CIBLE>`, la racine commune du lot · `<CHECKOUT_PRINCIPAL>` |
| `tickets[].regime` · `tickets[].motif` | le régime de départ d'un id (table ci-dessous), et son motif |
| `tickets[].statutRelu` · `tickets[].statutSource` | le statut relu, et où il l'a été |
| `anomalies` | les préconditions en défaut — vide sur le chemin nominal |
| `aMaturer` | `<IDS_A_MATURER>` (§ Étape 1) |

**Préconditions — chacune, en défaut, est une anomalie** : une entrée
d'`anomalies`, la dernière exceptée (constat hors de `lot`).
La passe s'arrête avant le premier maillon, en relayant le `message` de chaque
entrée — il nomme l'id et le fait —, sans rien muter. L'outil constate ; ce qui
suit est ce que la passe en fait.

- `introuvable` — id introuvable ou ambigu : `resolve` sort en code non nul —
  ambigu, l'id existe dans la session **et** dans `$HOME/.claude`, deux dépôts
  git distincts, sans `--repo`. Le message est celui de `resolve`, tel qu'il le
  compose ; pour un id ambigu, il nomme les deux copies et les deux relances
  `--repo`.
- `multi-depots` — la règle est celle de `commands/mature.md`, § Étape 1
  (« Un lot est mono-dépôt »), son domicile — appliquée ici avant le premier
  maillon, pas recopiée.
- `maturation-hors-main` — une **maturation qui n'a pas atteint `main`** : un
  id que la résolution lit `todo`, dont la spec porte dans `<RACINE_CIBLE>` un
  travail que `main` n'a pas (modifiée, non suivie, ou modifiée par un commit
  de la branche absent de `main`). C'est typiquement la maturation d'une passe
  interrompue entre l'Étape 1 et la fin de l'Étape 2. La passe ne la refait
  pas — `/mature` rouvrirait un lot déjà tranché — et ne la commite pas non
  plus : sans le bandeau de `/mature`, elle ne sait pas quels fichiers la
  composent (porteurs d'escalade, tickets ouverts). L'utilisateur l'amène sur
  `main` (le commit de l'Étape 2, point 4, et, hors de `main`, `/send`), puis
  relance. Ce constat précède le régime de départ, qui ne voit pas une
  maturation non commitée.
- `statut` — un `wip` au départ est peut-être en cours ailleurs ;
  `parked`/`wont` sont un engagement, pas un cycle.
- `escalations` · `constat-git` — un constat que l'outil n'a pas pu faire : la
  passe ne présume rien à sa place.
- Un dépôt cible dont `/send` n'est **pas outillé** (SKILL-233) — la seule
  précondition que `lot` ne constate pas : jouée après lui, une fois
  `anomalies` vide, dans `<RACINE_CIBLE>` (le champ `targetRoot` ; le script
  trouve lui-même son checkout principal). Le constat ci-dessous sort en code
  non nul → anomalie : relaie sa sortie telle quelle (sur `10`, elle nomme le
  `.claude/flow.json` à créer et le commit à jouer sur `main`). Sans ce
  constat, une maturation commitée sur une branche (Étape 2, point 5) serait
  refusée à son `/send` et laissée hors de `main`. Le dépôt de la session,
  quand il diffère et reçoit une maturation, se constate à l'Étape 2, point 3.

  ```bash
  cd "<RACINE_CIBLE>" && node "$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','flow','send.mjs'))")" --check-config
  ```

Les dépendances du lot ne se contrôlent pas ici : c'est la maturation de
l'Étape 1 qui en fait apparaître la plupart. Leur contrôle unique est celui de
l'Étape 2.5, après la maturation et avant le premier cycle.

**Le checkout principal.** Les statuts se relisent dans le checkout principal du
dépôt cible, jamais dans un worktree : après un `/send`, un worktree porte l'état
d'avant le ticket. C'est la première entrée de `git worktree list`, que l'outil
lit lui-même : le champ `checkoutPrincipal`, où `lot` relit chaque statut.

Un id **absent du checkout principal** n'a jamais atteint `main` : un ticket
créé dans le worktree de la session et pas encore envoyé. Au départ, `lot` lui
donne le statut que la résolution a lu dans `<RACINE_CIBLE>`
(`statutSource` : `resolution`) — un `maturing` y est dans la passe : l'Étape 1
le mature, l'Étape 2 l'amène sur `main`. Ce repli ne vaut qu'au départ, ici et
pour la ligne de reprise (§ Compaction) : la relecture de l'Étape 3 passe
`--phase cycle`, où un id absent du checkout principal est une maturation qui
n'a pas atteint `main`.

| `regime` au départ | Ce que fait la passe |
|---|---|
| `dans-la-passe` | l'id suit les Étapes 1 à 3 |
| `saute` | ni maturé ni lancé, signalé au récap final avec son `motif` |
| `anomalie` | la passe ne part pas : elle ne lance pas le premier maillon (préconditions ci-dessus) |

---

## Étape 1 — `/mature` sur le lot

Cardinalité : **une fois**, sur le lot. Ses ids, `<IDS_A_MATURER>`, sont le champ
`aMaturer` du JSON de l'Étape 0 : ceux du lot en `maturing`, **et** ceux en `todo`
qui portent une escalade ouverte. `lot` lit lui-même `escalations` dans
`<CHECKOUT_PRINCIPAL>` — une ligne par escalade, ouverte sur l'id de son porteur.

S'il n'y a aucun id à maturer, le maillon est **sauté**, et l'Étape 2 avec lui :
la passe va directement à l'Étape 2.5, dans le même message. Une maturation d'une passe précédente qui n'a pas atteint `main` ne passe pas
par là : l'Étape 0 l'a arrêtée avant. Un id `merged`/`shipped` qui porte une
escalade ouverte reste sauté (§ Étape 0) : son champ `escaladeOuverte` vaut
`true`, le récap final le signale, sa re-maturation est un `/mature` à part.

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
**tous** les dépôts, puis les prises de verrou du point 4 — toutes avant le
premier commit : un arrêt ne laisse jamais un dépôt commité et l'autre non ;
puis les **actions** : **d'abord** les commits du point 4 des dépôts sur `main`,
dès la dernière prise — le bail d'un verrou ne couvre pas un `/send` —,
**ensuite** le commit du point 4 et le `/send` du point 5 du dépôt sur une autre
branche.

1. **Rien à commiter** — `git -C "<RACINE_DEPOT>" status --porcelain` ne rend
   aucun des `<CHEMINS_MATURATION>` : dépôt sauté.
2. **Spec référencée non suivie** — le seul cas d'arrêt des agrégats, une
   **anomalie** : une spec référencée par `backlog.json`, **pas suivie par git**,
   et hors de `<CHEMINS_MATURATION>`. Le versionner graverait une référence vers
   un fichier absent. La commande liste les specs non suivies :

   ```bash
   cd "<RACINE_DEPOT>" && git ls-files -z | node -e "const s=new Set(require('fs').readFileSync(0,'utf8').split(String.fromCharCode(0)));for(const t of require('./backlog.json').tickets)if(!s.has(t.file))console.log(t.file)"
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
     `/send` livre tout le worktree, pas le seul commit du point 4 — son script
     commite tout arbre sale par `git add -A`, amène toute la branche dans
     `main` (rebase et fast-forward), et la pousse en mode `push`
     (`commands/send.md`). La première commande ne doit rendre aucune ligne hors
     de `<CHEMINS_MATURATION>`, la seconde aucun commit :

     ```bash
     git -C "<RACINE_DEPOT>" status --porcelain
     git -C "<RACINE_DEPOT>" log --oneline main..HEAD
     ```

     Sinon : **anomalie** — la passe s'arrête sans commiter : du travail que
     l'utilisateur n'a pas demandé de livrer partirait sur `main`.

     Et seulement si `/send` est outillé dans ce dépôt (SKILL-233) : le
     constat de l'Étape 0 vise `<RACINE_CIBLE>`, qui n'est pas ce dépôt quand
     `/mature` a ouvert un ticket dans celui de la session :

     ```bash
     cd "<RACINE_DEPOT>" && node "$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','flow','send.mjs'))")" --check-config
     ```

     Code non nul → **anomalie**, la passe s'arrête sans aucun commit :
     sortie relayée telle quelle — son `/send` refuserait la maturation et la
     laisserait hors de `main`.

4. **Le commit** — sur `main`, sous le verrou de `main` (SKILL-230). C'est **la
   procédure de commit d'une maturation sur `main`** : `prendre` → `add` +
   `commit --only` → `relacher`, jouable aussi à la main hors de cette passe — une
   re-maturation d'escalade faite par un `/mature` seul, qui ne commite pas
   (`commands/mature.md`).

   Les `prendre` se jouent en fin de phase de contrôles, après les points 1 à 3
   de **tous** les dépôts, un par dépôt sur `main`, l'un après l'autre, **avant
   le premier commit** : chacun seul, par l'outil Bash avec
   `run_in_background: true` (il patiente sans borne derrière un vivant). **Attends sa
   notification de fin** ; `<JETON>` est la valeur de sa ligne `VERROU PRIS`.
   Sortie non nulle (`12` : verrou non obtenu) → **anomalie**, la passe s'arrête
   sans aucun commit — une maturation qui n'a pas atteint `main` (§ Récap final).

   Le bail (10 min) ne couvre que l'intervalle entre une prise et son commit. Si
   un `prendre` **autre que le premier** a attendu — sa sortie porte une ligne
   `en attente du verrou` —, les verrous pris avant lui ont pu expirer et passer
   à un autre écrivain : relâche-les (la dernière ligne du bloc de commit, seule),
   puis reprends-les, dans le même ordre, chacun comme ci-dessus.
   Une nouvelle attente dans cette reprise → **anomalie**, comme une sortie non nulle.
   Un `/deploy` en cours tient le verrou de `main` pendant toute sa séquence
   (SKILL-280) : la reprise patiente derrière lui, ce qui tombe sous la règle
   ci-dessus — anomalie, sans commit, à relancer une fois le deploy fini.
   Tout arrêt entre une prise et son commit relâche d'abord les verrous déjà pris,
   de la même façon.

   ```bash
   node "$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','flow','verrou-cli.mjs'))")" prendre --repo "<RACINE_DEPOT>" --porteur "<IDS_LOT> maturation" --bail 600000
   ```

   Puis `add` d'abord, parce que `commit --only` refuse un chemin que git ne suit
   pas encore (la spec d'un ticket ouvert par `/mature`), puis `--only`, qui ne
   commite que ces chemins, quoi que l'index porte d'autre, et le `relacher` dans
   le même appel shell. Sur une autre branche que `main` : pas de verrou, les deux
   premières lignes seules.

   ```bash
   git -C "<RACINE_DEPOT>" add -- "<CHEMINS_MATURATION>"
   git -C "<RACINE_DEPOT>" commit --only -m "docs(<IDS_LOT>): maturation" -- "<CHEMINS_MATURATION>"
   node "$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','flow','verrou-cli.mjs'))")" relacher --repo "<RACINE_DEPOT>" --jeton "<JETON>"
   ```

   Un `VERROU NON RELACHE (autre jeton)` ou `(absent)` après le commit dit que le
   bail avait expiré avant lui : le commit a pu se jouer en concurrence d'un
   autre écrivain de `main`. Le récap final le nomme, avec le dépôt.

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

Un arrêt de cette étape — aux points 2 ou 3, un `prendre` en échec ou une reprise
qui attend au point 4, ou
un STOP de `/send` — laisse une maturation écrite qui n'a pas atteint `main`. Le
récap final la nomme, avec, par
dépôt, ses `<CHEMINS_MATURATION>` et les commandes des points 4 et 5 qui restent
à jouer : sans elles, la relance s'arrête sur cette maturation (§ Étape 0), elle
ne la retrouve pas d'elle-même.

---

## Étape 2.5 — Dépendances du lot, avant le premier cycle

Cardinalité : **une fois**, à chaque passe — y compris quand les Étapes 1 et 2
sont sautées : un lot déjà `todo` peut porter des dépendances tout autant. C'est
le seul contrôle des dépendances de la passe ; l'Étape 0 n'en fait aucun, parce
que la maturation de l'Étape 1 en fait apparaître la plupart.

Les statuts du lot sont **relus à l'entrée de cette étape** — jamais ceux lus à
l'Étape 0 : pris avant la maturation, ils portent encore `maturing` pour les
ids que `/mature` vient de maturer, et ce sont justement ceux dont il a pu
poser les dépendances. C'est l'appel `deps` sur tout le lot qui relit, joué
**après** l'Étape 2 :

```bash
node "$PREFLIGHT" deps --ticket "<TICKET-ID>" --session-root "$SESSION_ROOT"
```

Un `--ticket` par id du lot, dans l'ordre donné ; `--repo` verbatim s'il a été
donné. `deps` est le lecteur unique des motifs de dépendance (champ `blockedBy`
du frontmatter et motifs de corps) — l'autre appelant en est
`commands/sdd-run-ticket.md`, § Étape 4. La spec se lit dans le **checkout
principal**, où l'Étape 2 vient d'amener la maturation ; le statut d'un
bloqueur, dans le checkout principal de **son** dépôt. Dans un lot de
plusieurs ids, un id relu autre que `todo` sort `non-controle` : son régime est
celui de l'Étape 3, point 1, avant son cycle — un id sauté au départ en relève.
Un lot d'un seul id prend la forme de `/sdd-run-ticket`, où l'id est contrôlé
quel que soit son statut : sauté au départ, ses soucis ne posent aucune
question — il ne sera pas lancé.

Les soucis sont le champ `soucis` du JSON, dans l'ordre du lot, sous trois
régimes de bloqueur : `ordre-contraire` (dans le lot, placé après l'id),
`non-livre` (hors lot, ni `merged` ni `shipped`), `introuvable` (statut
inconnu, pas nécessairement non livré ; `racinesScannees` nomme les racines).
Un bloqueur du lot placé avant l'id — l'Étape 3 le livre avant lui, et
s'interrompt s'il ne livre pas (point 6) — ou relu `merged`/`shipped` n'en est
pas un. La passe ne réordonne jamais l'ordre de l'utilisateur : elle signale.

Pour chaque ligne de `soucis`, la passe retient le statut relu du bloqueur, son
champ `statut` — y compris celle d'un ordre contraire, dont la ligne affichée
ne le nomme pas, et « introuvable » quand il n'y en a pas : c'est ce statut que
compare la règle du `oui` ci-dessous.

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

1. **Statut, avant** — relu par `lot` sur l'id, en phase de cycle :

   ```bash
   node "$PREFLIGHT" lot --ticket "<TICKET-ID>" --session-root "$SESSION_ROOT" --phase cycle
   ```

   Champ `regime` de l'entrée : `lancer` (`todo`) → la suite ; `saute`
   (`merged`/`shipped`) → sauté, signalé au récap final ; `anomalie` → la passe
   s'arrête sur son `motif` — un `maturing` ici, ou un id absent du checkout
   principal, est une maturation qui n'a pas atteint `main`.
2. **Compaction** — le contrôle du § Compaction, avant de lancer le ticket.
3. **Escalades, avant** — capturer `escalations` **juste avant** l'invocation du
   point 4. Jamais la lecture de l'Étape 0 : prise avant `/mature` et avant les
   cycles précédents, elle précède des réécritures de specs qui déplacent les
   marqueurs.

   ```bash
   cd "<CHECKOUT_PRINCIPAL>" && node "$HOME/.claude/tools/backlog/backlog.mjs" escalations > "<FICHIER_AVANT>"
   ```

4. **Invoquer `/sdd-run-ticket <TICKET-ID>`** par l'outil `Skill`, suivi de `--repo`
   verbatim s'il a été donné.
5. **Escalades, après** — capturer de même, puis comparer par `escalations-diff` :

   ```bash
   cd "<CHECKOUT_PRINCIPAL>" && node "$HOME/.claude/tools/backlog/backlog.mjs" escalations > "<FICHIER_APRES>"
   node "$PREFLIGHT" escalations-diff --ticket "<TICKET-ID>" --before "<FICHIER_AVANT>" --after "<FICHIER_APRES>"
   ```

   L'outil compare par clé — id, fichier, titre, sans le numéro de ligne, l'id
   comparé égal à `<TICKET-ID>`. Un champ `nouvelles` non vide interrompt la
   passe (§ Ce qui interrompt la passe). Une capture en code non nul, ici ou au
   point 3, et la passe s'arrête en relayant son message : une capture ratée
   n'est pas « aucune escalade nouvelle » (l'outil refuse aussi, en `1`, une
   capture sans aucune ligne d'`escalations`).
6. **Statut, après** — relu par l'appel du point 1 : `saute` (`merged` ou
   `shipped`) → l'id suivant, dans le même message. Tout autre régime →
   **anomalie**, la passe s'arrête : le cycle n'a pas livré. Elle relaie le
   `statutRelu` de l'entrée — un `lancer` n'a pas de `motif`.

---

## Ce qui interrompt la passe

**La passe ne franchit aucun arrêt.** Tout arrêt d'un maillon arrête la passe ;
seules les attentes de notification d'un agent ou d'une commande lancés en
`run_in_background: true` — nature `reprise-auto` de `tools/sdd/points-d-arret.json`
— reprennent sans l'utilisateur.

- Un arrêt **qui pose une question** (objection de challenge, escalade de
  `/mature`) : la réponse de l'utilisateur laisse le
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
  l'**implémenteur** (`so its git identity could not be verified` ;
  `/sdd-run-ticket`, § Étape 6) en est un, rendu après les rejeux bornés que
  `/sdd-run-ticket` fait lui-même : la passe n'ajoute aucun rejeu à celui de
  `/sdd-run-ticket`. Le cycle a alors remis le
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

1. une attente `reprise-auto` d'un maillon — la notification d'un agent ou d'une
   commande lancés en `run_in_background: true` (le `/send` délégué, SKILL-184) —,
   ou de la passe elle-même (le `prendre` du verrou, § Étape 2) ;
2. un arrêt du § Ce qui interrompt la passe ;
3. la fin de la passe — le récap final.

Hors de ces trois, la fin d'un maillon — récap final de `/mature`, message de fin de
`/send`, Étape 7 de `/sdd-run-ticket` — n'est **pas** une fin de tour : le maillon
suivant part dans le **même message**. `/mature` et `/send` n'ont pas de liste
fermée de leurs fins de tour : c'est cette clause-ci qui les enchaîne. Celle de
`/sdd-run-ticket` s'y prête déjà : sa fin de tour 4 ne vaut que « quand la consigne
reçue ne demande rien après ce cycle », et la passe demande la suite.

---

## Compaction — une anomalie, constatée avant chaque ticket

La taille d'une vague n'est pas ce skill : elle relève de la § Doctrine de frontière
de session de `docs/sdd-run-ticket.md`, son domicile. Ce skill y renvoie et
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
principal — le champ `statutRelu` d'un appel `lot` de l'Étape 0, sans
`--phase` — sont encore `maturing` ou `todo`, dans l'ordre donné, suivis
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
escalades ouvertes par la passe, d'un commit de maturation suivi d'un
`VERROU NON RELACHE` — son dépôt (§ Étape 2, point 4) —, et d'une maturation qui
n'a pas atteint `main` — par dépôt, ses `<CHEMINS_MATURATION>` et les commandes de
l'Étape 2 (points 4 et 5) à jouer avant la relance.

Sur toute réponse autre que `oui` à la question de l'Étape 2.5, le récap rend
« non lancé » les ids de la passe ; les ids sautés au départ gardent « sauté »
et leur statut, comme ailleurs dans ce tableau. Suivent les lignes de soucis de
cette question, telles qu'elles ont été posées, et la ligne de reprise.
