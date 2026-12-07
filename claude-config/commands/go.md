# /go <voie> [copie] — lancer une voie d'un plan /suivi en conversation liée, depuis la conversation du plan

Joué **dans la conversation méta** d'un plan `/suivi` (celle que l'Étape 6 de
`/suivi` a titrée `◆ SUIVI — <sujet>`). `/go` lit la voie dans le plan, vérifie
qu'elle est lançable, puis la lance dans une **conversation liée** à la
conversation méta : elle apparaît rattachée à elle dans l'app, avec son propre
worktree. Plus de copier-coller depuis la page du plan.

- **C'est toujours l'utilisateur qui lance.** `/go` lance une voie, une seule,
  celle qu'il a nommée. Aucun enchaînement de la voie suivante, jamais, ni sur
  une notification de fin d'une conversation liée (§ Étape 7).
- **Le plan fait foi.** Une voie que le plan ne donne pas comme lançable n'est
  pas lancée : `/go` dit pourquoi et s'arrête. Il ne force rien.
- **Contexte vierge par défaut.** La conversation lancée part d'un brief
  construit depuis la voie du plan. La variante `copie` duplique la conversation
  méta, pour un cas qui a besoin du contexte du plan : sur demande seulement,
  elle est longue et coûteuse.
- `/go` exige l'**app de bureau** (onglet Code) : les outils de session
  n'existent que là (§ Étape 2).

**Specs** : ce fichier est un artefact de `claude-config` — toute modification
passe par un ticket `SKILL-NN` dans [`specs/`](../specs/). Sa conception :
[`specs/skill-273.md`](../specs/skill-273.md).

**Substitutions** — les valeurs que tu résous avant d'exécuter une commande ou
un appel : `<voie_tapee>` l'id de voie tel que l'utilisateur l'a tapé (la casse
peut différer du plan) ; `<chemin_main>` le chemin disque du checkout principal
du dépôt hôte (§ Étape 3) ; `<slug>` le nom de fichier du plan, sans `.json`
(`<chemin_main>/.claude/suivi/<slug>.json`) ; `<sujet>` le libellé du plan, sa
clé `sujet` ; `<VOIE>` un id de voie **canonique**, tel que le plan l'écrit
(champ `voie` de la sortie du verbe `voie`, résolu à l'Étape 3) — celui de la voie à lancer, sauf
dans un `--conv`, où c'est la voie de cette conversation-là ; `<titre>` le titre
d'une conversation liée déjà ouverte (§ Étape 4) ; `<ID>` l'id d'un ticket du
plan présent dans la sortie de `escalations` (§ Étape 5) ; `<commande>` le champ
`commande` de la sortie du verbe `voie` ; `<sessionId>` l'id de session d'une
conversation liée.

---

## Étape 1 — Arguments

- **`<voie_tapee>`** — un id de voie, obligatoire.
- **`copie`** — facultatif, le mot littéral, après l'id.

Tout autre argument (un second id, un mot inconnu, un drapeau), ou aucun id :
**stopper** sans rien résoudre, et afficher la ligne d'usage. Aucune valeur
n'est devinée : un argument inconnu fait échouer, il n'est jamais ignoré.

```
✗ Usage : /go <voie> [copie] (ex. /go v3-a, /go v3-a copie)
```

---

## Étape 2 — Les outils de l'app

Un seul `ToolSearch`, avec cette requête :

```
select:mcp__ccd_session__start_session,mcp__ccd_session_mgmt__list_sessions,mcp__ccd_session_mgmt__get_session
```

S'ils manquent (terminal `claude`, hors de l'app de bureau) : **stopper**, et
dire que `/go` exige l'app de bureau. Pour lancer la voie quand même : le bouton
**Copier** du bloc « À lancer » de la page du plan, puis coller la commande dans
une conversation ouverte à la main. Rien d'autre n'est résolu.

---

## Étape 3 — Le checkout principal et le plan

**Le checkout principal**, résolu comme à l'Étape 0 de `/suivi` :

```bash
git worktree list --porcelain
```

La première entrée `worktree …` est `<chemin_main>`. Vérifie sa branche :

```bash
git -C "<chemin_main>" rev-parse --abbrev-ref HEAD
```

Autre chose que `main` (ou le nom que ce dépôt donne à sa branche
d'intégration) : **stopper**, et le dire. Ne bascule pas la branche toi-même.

```bash
git -C "<chemin_main>" pull --ff-only
```

Un `pull` en échec n'arrête pas : retiens son issue. Elle passe au verbe à
l'Étape 5, comme `/suivi` le fait pour `page`.

**Le plan est celui de cette conversation.** `mcp__ccd_session_mgmt__get_session`
sur `"self"` rend son titre et son `worktreePath` (retiens-le : l'Étape 6 en a
besoin pour `copie`). Un titre de la forme `◆ SUIVI — <sujet>` désigne le plan
de `<chemin_main>/.claude/suivi/*.json` dont la clé `sujet` est égale à
`<sujet>`. Les brouillons (`*.draft.json`) et les copies précédentes
(`*.prev.json`) ne sont jamais des plans.

**La voie dans le plan, et son id canonique `<VOIE>`.** Le verbe `voie` constate,
en lecture seule, qu'un plan porte la voie :

```bash
node "$HOME/.claude/tools/suivi/render.mjs" voie --plan "<chemin_main>/.claude/suivi/<slug>.json" --main "<chemin_main>" --voie "<voie_tapee>"
```

Il compare l'id sans la casse et rend l'id **canonique** dans son champ `voie` :
c'est `<VOIE>`. Les Étapes 4, 5 et 6 n'emploient que `<VOIE>`, jamais
`<voie_tapee>` : un titre comparé ou un `--conv` écrit avec la casse tapée ne
reconnaîtrait pas la conversation déjà lancée.

- **Plan désigné par le titre** : un appel, sur ce plan. Code 0 : `<VOIE>` est
  son champ `voie`. Code 2, la voie n'est pas dans le plan de cette
  conversation : **stopper**, en rendant le message du verbe, qui liste les ids
  de voie du plan. Ne la cherche pas dans un autre plan : un même id peut
  exister dans deux plans, et le titre de la conversation a désigné le sien.
  Code 1, le plan ne se rend pas : **stopper**, en rendant le message du verbe.
- **Titre d'une autre forme, ou aucun plan de ce sujet** : **demander** à
  l'utilisateur quel plan, en listant les plans candidats, ceux qui portent la
  voie, par un appel par plan. Code 0, la voie y est ; code 2, elle n'y est
  pas ; code 1, le plan ne se rend pas : nomme-le dans la liste avec son
  message, jamais compté comme « ne porte pas la voie ». Aucun candidat :
  **stopper**, en nommant les plans lus. Le plan que l'utilisateur choisit
  donne `<VOIE>` : le champ `voie` de son appel.

---

## Étape 4 — Conversations déjà lancées

`mcp__ccd_session_mgmt__list_sessions` avec `{"linked": true, "limit": 200}` :
la limite par défaut est trop courte pour un plan vivant. Le titre d'une
conversation lancée par `/go` est `<VOIE> · <sujet>` : il s'écrit à l'Étape 6
et se lit ici, à l'identique, par la même règle de coupe.

- Une conversation liée **non archivée** titrée `<VOIE> · <sujet>` pour la voie
  demandée (son id canonique, résolu à l'Étape 3) et ce plan → **stopper** : la voie est déjà lancée. Donne son lien,
  `[titre](#<sessionId>)`.
- Toutes les conversations liées non archivées titrées `<VOIE> · <sujet>`, où
  `<VOIE>` est une voie de ce plan, passent chacune en `--conv "<VOIE>=<titre>"`
  au verbe (Étape 5) : il compte ainsi les voies actives, comme `/suivi`.

⚠️ **Limite.** Une voie lancée autrement (bouton Copier, autre conversation)
n'est vue que lorsqu'un de ses tickets est `wip`. Mélanger les deux gestes sur
une même voie peut donc la lancer deux fois.

---

## Étape 5 — Escalades, puis état de la voie

Dans `<chemin_main>` :

```bash
cd "<chemin_main>" && node "$HOME/.claude/tools/backlog/backlog.mjs" escalations
```

Chaque ligne se lit `ID · fichier:ligne · titre` : l'id est ce qui précède le
premier ` · `. Puis appelle le verbe `voie`, avec `--escalations-lues`, plus un
`--escalade "<ID>"` par ticket du plan présent dans cette sortie, et les `--conv` de l'Étape 4 :

```bash
node "$HOME/.claude/tools/suivi/render.mjs" voie --plan "<chemin_main>/.claude/suivi/<slug>.json" --main "<chemin_main>" --voie "<VOIE>" --pull-ok --escalations-lues --escalade "<ID>" --conv "<VOIE>=<titre>"
```

`--pull-ok` si le `pull` de l'Étape 3 a réussi, `--pull-echoue` s'il a échoué.
Les `--escalade` et les `--conv` sont répétables, et absents s'il n'y en a
aucun.

La sortie est une ligne JSON : `voie`, `sujet`, `titre`, `vague`, `marqueur`,
`humain`, `tickets` (avec leurs statuts), `fichiers`, `commande`, `lancable`,
`raison`. Le verbe sort en code 0 dès que la voie est trouvée, lançable ou non.

- **Code 1** (un `--conv` ou un `--escalade` refusé, un plan qui ne se rend
  plus) ou **code 2** (la voie a quitté le plan depuis l'Étape 3) : **stopper**,
  en rendant le message du verbe. Ne retouche pas l'appel pour le faire passer,
  et ne lance rien.
- `lancable: false` → **stopper**, en rendant `marqueur` et `raison`. Une
  `raison` nulle : donne ton propre motif, « voie humaine » si `humain`, sinon
  « aucun ticket à lancer », avec les statuts de `tickets`. Le plan fait foi :
  `/go` ne force rien. Lancer quand même reste possible à la main, avec la
  commande copiée de la page.
- `lancable: true` → Étape 6.

---

## Étape 6 — Lancement

Un appel `mcp__ccd_session__start_session`, avec :

- `initiation: "user_asked"` — l'utilisateur a tapé `/go`, c'est sa demande en
  mots ;
- `title` : `<VOIE> · <sujet>`, d'au plus 59 caractères. Si besoin, le sujet est
  coupé à droite, sans points de suspension, jamais l'id de voie. **Aucun
  `name`** n'est passé : l'outil en dérive un du titre, et un nom imposé
  entrerait en collision entre deux plans ou lors d'une relance ;
- sans `copie` : `context: "fresh"` et `use_worktree: true`. La conversation
  lancée a toujours son propre worktree, même quand la conversation méta tourne
  dans le checkout principal ;
- avec `copie` : `context: "fork"`, sans `use_worktree` (l'outil le refuse avec
  une copie). Une copie depuis une conversation méta **sans** worktree
  partagerait son dossier : si le `worktreePath` lu à l'Étape 3 est absent,
  **refuse** `copie`, en le disant, et ne lance rien ;
- `prompt` : le brief ci-dessous, verbatim, trous remplis ;
- `background` (contexte vierge seulement) : au moins 80 caractères. Il porte le
  sujet et le slug du plan, l'id et le titre de la voie, ses tickets avec leurs
  statuts, et ses `fichiers`.

**Le brief**, gabarit figé :

```text
Joue <commande>

Si une maturation ou un arbitrage devient trop compliqué à trancher ici :
arrête-toi, dis-le, et donne le lien vers la conversation du plan. Ce lien
s'obtient par mcp__ccd_session_mgmt__get_session sur "self", champ
parentSessionId, sous la forme [conversation du plan](#<parentSessionId>).
N'écris jamais à la conversation du plan de ta propre initiative.

Seulement si l'utilisateur te demande d'aller parler à la conversation du plan :
envoie-lui un message autoportant (ce qui bloque, ce qui est déjà fait, la
question) par mcp__ccd_session_mgmt__send_message, avec session_id: "parent".
```

En `copie` seulement, une ligne de plus, à la fin du brief :

```text
Tu es la conversation d'implémentation de la voie. La clause « Réveils » de /go que tu as héritée vise la conversation du plan, pas toi.
```

Après l'appel, rends **une ligne** : le lien de la conversation lancée,
`[titre](#<sessionId>)`, avec l'id de session que rend l'outil.

---

## Étape 7 — Réveils de la conversation méta

Cette clause s'applique aux tours qui suivent un `/go`, et à **toute**
conversation liée de la conversation méta, quelle que soit son origine.

L'app réveille la conversation méta quand une conversation liée qu'elle a lancée
finit un tour, au moins le premier arrêt de la voie ; aucun réglage ne
l'empêche. L'utilisateur ne veut pas que la conversation méta suive les voies :

- **Une note de fin de tour** d'une conversation liée (bloc
  `<side-sessions-event>`, précédé du début du rapport) : ne fais **rien**.
  Aucun outil, aucune relecture, aucune mise à jour du plan, et **une ligne** de
  réponse au plus. Le point sur une voie se fait quand l'utilisateur te parle ;
  et un rapport n'est pas une preuve : `/suivi` constate l'état (statuts, commits
  sur `main`) avant de marquer une voie faite.
- **Un message** d'une conversation liée (bloc `<cross-session-message …>`) a
  été demandé par l'utilisateur (règle du brief). Réponds-y en mots : reprends
  la question, donne ta préco si tu en as une, et attends l'utilisateur. N'agis
  pas.

⚠️ **Limite.** Une compaction de la conversation méta peut effacer cette clause
si `/go` n'a pas été rejoué depuis — comme pour `/sdd-run-lot` (§ Compaction).
