---
id: SKILL-186
title: cloture archive la conversation quand le récap est propre
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-10-18
---

# SKILL-186

## Problème

`/cloture` (SKILL-176) se joue juste avant d'archiver une conversation, mais
s'arrête au récap : son dernier geste est une phrase qui renvoie l'utilisateur à
l'app pour archiver (`commands/cloture.md`, § Récap final, dernière phrase ; et
la puce « ⛔ Ce skill n'archive pas la conversation » en tête). L'utilisateur
lance le skill **pour** archiver, et doit encore faire le geste à la main.

La décision D9 de `specs/skill-176.md` (« Le skill ne fait pas l'archivage ») ne
donne aucun motif : à sa date, l'outil d'archivage de l'app n'était pas utilisé.
Or l'app de bureau expose `mcp__ccd_session_mgmt__archive_session`, qui accepte
`session_id: "self"` pour archiver la session courante.

**Ce que dit l'outil de lui-même** (moyen de le constater : sa description et
son schéma, chargés par `ToolSearch` avec la requête
`select:mcp__ccd_session_mgmt__archive_session` ; outil différé, présent
seulement dans l'app de bureau) :

- `"self"` archive la session courante, et **la conversation se termine après le
  résultat** de l'outil ;
- l'archivage arrête le processus et, **par défaut, nettoie le worktree** de la
  session ; la session se rouvre depuis la liste des archivées. Le schéma ne
  porte que `session_id`, `reason` et un `_consent` posé par l'app : **aucun
  paramètre** ne garde le worktree ;
- les sessions annexes qui partagent son worktree, **ou qui sont finies**
  (inactives, sans pull request ouverte), sont archivées avec elle ;
- une session encore au travail (tour en cours, travail d'arrière-plan vivant)
  n'est pas archivée, et l'appel le dit ; idem pour une session épinglée, ou
  affichée à l'écran, sauf si l'utilisateur a accepté l'appel sur la carte de
  l'app, ou en mode bypass ;
- l'app demande l'approbation à chaque appel, sauf en mode auto (elle peut
  approuver sans demander) et en mode bypass ;
- l'outil ne doit être appelé qu'après un accord explicite de l'utilisateur pour
  archiver cette session.

## Décision

> ⚠️ Supersédée en partie par **SKILL-187** (`specs/skill-187.md`) : la puce « fichiers ignorés du worktree de la session » de D2. Un fichier ignoré ne bloque plus que s'il serait perdu, et c'est le verbe `cloture.mjs ignores` qui le calcule.

**D1 — Le skill archive la conversation, en dernier geste, si et seulement si le
récap est propre et que l'utilisateur a lui-même tapé `/cloture`.** Il supersède
D9 de `specs/skill-176.md`. La commande tapée par l'utilisateur vaut l'accord
explicite que l'outil exige, au même titre qu'elle vaut déjà accord pour le
retrait des worktrees d'agents. Le skill est invocable par le modèle (aucun
frontmatter dans `commands/cloture.md`) : quand il a été invoqué par le modèle
ou par un autre skill, et non tapé dans le message de l'utilisateur, il joue
ses trois volets et son récap, mais **n'appelle pas** l'outil. Le titre du skill
annonce l'archivage : « # /cloture — Clôturer une conversation puis
l'archiver », c'est la ligne affichée dans la liste des skills.

**D2 — « Récap propre » est un prédicat fermé**, lu sur les sorties des volets
1 et 2 et sur deux constats faits pour l'archivage, jamais sur un jugement.
**Bloquent l'archivage** :

- volet 1 : une ligne d'`issue` `kept-running`, `kept-dirty`, `kept-ahead`,
  `not-registered` ou `error` ; une ligne `issue: removed` avec `branch: kept`
  (échec partiel) ; un code 2 ; **l'absence de la ligne `transcript lu : …` sur
  stderr** (l'outil n'a pas tourné, `commands/cloture.md` § Volet 1). `removed`
  (avec `branch: deleted` ou `none`) et `absent` ne bloquent pas ;
- volet 2 : un dépôt **non partagé** (`shared: false`) à `status` non vide, à
  `ahead` supérieur à 0, ou à `status` ou `ahead` valant `null` (`verbRoots` de
  `tools/cloture/cloture.mjs` rend `null` quand `git status` ou `git rev-list
  main..HEAD` échoue : l'état n'a pas été lu) ; un code 2 ; un stdout vide
  (le dépôt de la session est toujours listé : vide veut dire que l'outil n'a
  pas tourné) ;
- **fichiers ignorés du worktree de la session** : une ligne `!!` de
  `git -C "$REPO" status --porcelain --ignored` hors `node_modules/` (nommée
  dans le récap) ;
- **sessions annexes** : une session liée non archivée, que rend
  `mcp__ccd_session_mgmt__list_sessions` avec `linked: true` (chargé par
  `ToolSearch`, comme l'outil d'archivage). L'archivage les emporterait avec
  leur worktree, sans qu'aucun volet ait lu leur état.

Les lignes d'un checkout **partagé** (`shared: true`, présentées « à vérifier »)
**ne bloquent pas** : l'archivage nettoie le worktree de la session, jamais un
checkout partagé, et `$HOME/.claude` porte un bruit permanent qui empêcherait
sinon tout archivage. Le volet 3 ne bloque jamais : les candidats sont écrits
hors du worktree de la session.

**Motif, en deux parties.** (1) L'archivage nettoie le worktree de la session et
celui des sessions annexes : un worktree sale, en avance sur `main`, porteur de
fichiers ignorés ou non lu partirait avec lui. (2) Le reste — un worktree
d'agent gardé, un dépôt cross-repo non partagé sale ou en avance — n'est pas
détruit par l'archivage, mais la conversation est le seul endroit qui dit où est
ce travail et pourquoi il reste : l'archiver avant de l'avoir réglé, c'est
ranger la trace avec. Un travail gardé exprès pour un `/send` ultérieur bloque
donc, par choix : l'utilisateur archive alors à la main.

**D3 — Récap propre : le récap est écrit en entier, puis l'appel est le dernier
geste.** Le message du récap, avant l'appel, annonce l'archivage et dit que
l'app nettoie le worktree de la session. Aucun texte n'est prévu après l'appel :
la conversation s'arrête au résultat. L'appel porte `session_id: "self"` et un
`reason` court (`/cloture : récap propre`).

**D4 — Récap non propre : pas d'appel.** La dernière phrase nomme ce qui bloque
(les lignes de D2 qui ont tenu), et dit à l'utilisateur de régler puis
d'archiver dans l'app, ou de relancer `/cloture`.

**D5 — Outil absent ou refus : pas de second essai.** Si `ToolSearch` ne rend
pas l'outil (session hors app de bureau, terminal `claude`), ou si l'appel
revient refusé (session au travail, épinglée, affichée sans accord sur la carte,
approbation déclinée), le skill relaie le motif rendu et termine par
l'invitation à archiver dans l'app. Il ne rejoue pas l'appel, et ne tente aucun
autre moyen d'archiver.

## Portée

1. **`commands/cloture.md`** :
   - ligne 1 : « # /cloture — Clôturer une conversation puis l'archiver » ;
   - la puce « ⛔ Ce skill **n'archive pas la conversation** … » en tête est
     remplacée par une puce qui dit que le skill archive la conversation en
     dernier geste quand le récap est propre (renvoi au § Archivage) ;
   - la puce « Son seul geste destructeur est le retrait des worktrees
     d'agents … » nomme aussi l'archivage, qui nettoie le worktree de la
     session ; la puce « L'invocation de `/cloture` vaut accord » couvre aussi
     l'archivage, et seulement quand l'utilisateur a tapé la commande (D1) ;
   - § Récap final : la dernière phrase (« la conversation peut être archivée
     dans l'app — ce skill n'archive pas la conversation lui-même ») est retirée,
     et remplacée par un renvoi au « § Archivage » ;
   - une section neuve **`## Archivage`**, **après** `## Récap final` et
     dernière section `##` du fichier, qui porte D1 (l'utilisateur a tapé la
     commande) et D2 à D5 : la liste « Bloquent l'archivage » (chaque `issue`
     bloquante en toutes lettres, l'échec partiel, `transcript lu`, `status`,
     `ahead`, `null`, les codes 2, le stdout vide, la règle des checkouts
     partagés), le bloc bash des fichiers ignorés (qui pose `REPO` lui-même,
     comme les autres blocs : contrôle p2b), la lecture des sessions annexes, le
     chargement de l'outil par `ToolSearch`
     (`select:mcp__ccd_session_mgmt__archive_session`), l'annonce « nettoie le
     worktree de la session », l'appel avec `session_id: "self"`, le cas non
     propre, le cas outil absent ou refus avec « pas de second essai », et
     l'invitation « archive-la dans l'app ».
2. **`__tests__/cloture-coherence.test.js`** :
   - le test de la ligne de titre attend la nouvelle ligne 1 ;
   - bloc « Prose de `commands/cloture.md` » : ancres, contrôles,
     mutations-témoins, REFLOW et libellés selon § Tests ; la constante
     `ARCHIVAGE` est retirée (remplacée par les ancres de p13) ;
   - le titre du `describe` (« (p1…p8) ») et les commentaires de tête (lignes 11
     et 17 au 2026-10-18, « p1…p8 ») nomment l'étendue réelle du bloc.
3. **`specs/skill-176.md`** (`shipped`) : bandeau de supersession d'une ligne en
   tête de D9, qui nomme SKILL-186 (convention de `commands/mature.md`,
   § Étape 5). D9 n'est pas réécrite, et le test p8 décrit dans la spec livrée
   reste un compte rendu daté.

Constat des porteurs (contrôle 1) : `grep -rn -i "archiv" commands docs prompts
steps tools __tests__ rules CLAUDE.md` depuis `$HOME/.claude`, filtré sur
`cloture|n'archive|archive_session|archiver`. Porteurs à toucher :
`commands/cloture.md` (lignes 1, 10 à 17 et 152-153 au 2026-10-18) et
`__tests__/cloture-coherence.test.js` (`ARCHIVAGE`, p8, sa mutation, son
REFLOW, son libellé, le test de titre, le `describe` et l'en-tête). Porteurs qui
restent vrais sans retouche : la ligne 3 de `commands/cloture.md` (« juste avant
d'archiver »), le commentaire de tête de `tools/cloture/cloture.mjs` et la
ligne 6 du test (« avant l'archivage »).

## Hors-scope

- **`tools/cloture/cloture.mjs` n'est pas modifié.** Le prédicat de D2 est lu
  par l'agent sur les sorties existantes ; les deux trous qu'une lecture laisse
  (sortie vide, valeurs `null`) sont fermés en prose par D2 et gardés par p10.
  Un verbe `verdict` qui calculerait « propre » et le testerait serait plus
  robuste, mais c'est un autre ticket.
- **Comportement « affichée à l'écran » en mode auto** : la description de
  l'outil dit qu'une session affichée est refusée sauf accord sur la carte de
  l'app. Que la carte soit proposée pour un `"self"` en mode auto n'est pas
  constatable sans archiver une vraie session : le constat est fait à la
  première utilisation (§ Vérification). S'il n'y a pas de carte, D5 rend le
  refus, et la fonctionnalité ne sert alors qu'en mode par défaut ou bypass.
- Archiver une **autre** session que la courante : jamais.

## Tests

Dans `__tests__/cloture-coherence.test.js`, bloc « Prose de
`commands/cloture.md` », chaque contrôle est vert sur le fichier et rouge sur sa
mutation-témoin (mécanique existante : `P`, `MUTATIONS`, `REFLOW`, `LIBELLES`).
Les ancres sont déclarées en dur dans le test, jamais lues de la source. Toute
ancre de plusieurs mots se cherche sur le texte aplati (`contient`) et a son
entrée REFLOW. `ARCHIVE` désigne le texte de la section `## Archivage` (extraite
comme les volets, par `extractSection`).

- **Titre** — la ligne 1 vaut « # /cloture — Clôturer une conversation puis
  l'archiver ».
- **p8 (remplacé)** — `ARCHIVE` contient `mcp__ccd_session_mgmt__archive_session`,
  `"self"` et `select:mcp__ccd_session_mgmt__archive_session`. Mutation :
  remplacer `"self"` par `"<id>"` partout.
- **p10** — `ARCHIVE` contient « Bloquent l'archivage », et chacun de
  `kept-running`, `kept-dirty`, `kept-ahead`, `not-registered`, `error`,
  `branch: kept`, `transcript lu`, `status`, `ahead`, `null`, `code 2`,
  `shared`, `--ignored`, `node_modules/`, `linked: true`. Mutations : retirer
  `kept-ahead` ; retirer `branch: kept` ; retirer `null` ; retirer
  `--ignored` (chacune rend le contrôle rouge).
- **p11** — `## Archivage` est la dernière ligne de titre `## ` du fichier, et
  elle suit `## Récap final`. Mutation : déplacer la section `## Archivage`
  avant `## Récap final`.
- **p12** — `ARCHIVE` contient « archive-la dans l'app » et « pas de second
  essai ». Mutations : retirer l'une, retirer l'autre.
- **p13** — le fichier ne contient plus « Ce skill **n'archive pas la
  conversation** » ni « ce skill n'archive pas la conversation lui-même » (les
  deux phrases retirées, et seulement elles : D4 et D5 restent libres de dire
  qu'un cas n'archive pas). Mutation : appendre l'une des deux.
- **p14** — `ARCHIVE` contient « nettoie le worktree de la session » (annonce de
  D3) et « tapé » (condition de D1). Mutations : retirer l'une, retirer l'autre.
- **p15** — la section `## Récap final` contient « § Archivage », et la puce du
  geste destructeur (le paragraphe qui contient « geste destructeur ») contient
  « archiv ». Mutations : retirer « § Archivage » du § Récap final ; retirer la
  mention de l'archivage de la puce.

Les contrôles p1 à p7, p2b et p9 restent verts sans retouche de leur code :
aucune de leurs ancres n'est touchée par la § Portée (titres des volets,
résolveur, `CLAUDE_CODE_SESSION_ID`, « transcript introuvable », « à vérifier »,
« aucune friction », repli `worktree list --porcelain`). p2b reste vert si le
bloc des fichiers ignorés pose `REPO` lui-même. p3 reste vert : `## Archivage`
ne contient aucune commande `git commit`, `git push` ni `git stash`. Le test de
titre, lui, est invalidé et mis à jour.

## Vérification

Depuis le worktree de l'implémentation (`<home>/claude-config-wt/<nom>`, où
`npm install` est un préalable explicite — `CLAUDE.md` global, § Environnement
de test) :

```bash
npm test -- cloture-coherence
npm test
```

Les deux sortent en code 0. Puis, à la main, une fois livré, dans l'app :

1. une conversation au récap **non propre** (un fichier modifié non commité
   dans son worktree) : `/cloture` nomme le blocage et n'appelle pas l'outil ;
2. une conversation au récap **propre** : `/cloture` annonce l'archivage puis
   appelle l'outil. Deux issues sont conformes : la carte de l'app propose
   l'archivage (ou il se fait), et la conversation apparaît dans la liste des
   archivées ; ou l'appel revient refusé et le skill relaie le motif (D5). Le
   mode de permission et l'issue constatée sont notés dans ce ticket : c'est le
   constat que le § Hors-scope renvoie ici.

## Challenge

Dosage : cas 2 (dépendance externe), challengers `archi` et `sceptique`. Numérotation
unique après fusion des deux rapports.

**À regarder** (préco non contestée, appliquée) :

1. **Mode auto et session affichée** (archi, sceptique) — en mode auto, la
   session où l'on tape `/cloture` est affichée, et la carte peut ne pas venir :
   la fonctionnalité pourrait ne servir qu'en mode par défaut. *Révisée* : le
   constat ne se fait pas sans archiver une vraie session ; il est porté par la
   § Vérification (deux issues conformes, constat noté), et la contradiction
   avec l'ancienne « ou fait, en mode auto » est levée.
2. **Accord explicite** (archi, sceptique) — le skill est invocable par le
   modèle, et l'ancien titre (« avant de l'archiver ») n'annonçait pas
   l'archivage. *Révisée* : D1 ne vaut que pour une commande tapée par
   l'utilisateur ; le titre devient « puis l'archiver ». Un frontmatter
   `disable-model-invocation` a été écarté : `commands/cloture.md` n'en a aucun,
   et le test de titre épingle la ligne 1.
3. **Sessions annexes** (archi, sceptique) — l'outil archive aussi les annexes
   finies, worktree compris, sans qu'aucun volet les ait lues. *Révisée* : une
   session liée présente bloque (D2).
4. **Fichiers ignorés du worktree de la session** (archi, sceptique) — ils
   partent avec le nettoyage. *Révisée* : une ligne `!!` hors `node_modules/`
   bloque, et est nommée. Coût : un fichier ignoré légitime oblige à archiver à
   la main.
5. **Verbe `verdict`** (archi) — un prédicat en prose n'est pas testable.
   *Défendue* : les deux trous concrets (sortie vide, `null`) sont fermés en
   prose et gardés par p10 ; le verbe reste un autre ticket.

**Le reste** :

6. Sortie vide sans `transcript lu` lue comme propre (archi, sceptique) —
   *révisée* (D2).
7. `status`/`ahead` à `null` lus comme propres (archi, sceptique) — *révisée*
   (D2).
8. Motif et prédicat ne tracent pas la même frontière (archi, sceptique) —
   *révisée* : motif en deux parties (D2).
9. Paramètre pour garder le worktree (archi) — *défendue* : le schéma n'en a
   aucun, désormais écrit au § Problème.
10. p13 interdisait une locution qu'énoncent D4/D5 (archi) — *révisée* : p13
    vise les deux phrases retirées, et elles seules.
11. p10 ne vérifiait que des noms (archi, sceptique) — *révisée* : ancre
    « Bloquent l'archivage », échec partiel, `null`, ignorés, annexes, quatre
    mutations.
12. `code 2` hors texte aplati (sceptique) — *révisée* : toute ancre de
    plusieurs mots passe par `contient` et a son REFLOW.
13. `ToolSearch`, « pas de second essai », annonce de D3, renvoi du Récap final,
    puce destructrice sans contrôle (archi, sceptique) — *révisée* : p8, p12,
    p14, p15.
14. Libellés « p1…p8 » du `describe` et de l'en-tête (archi, sceptique) —
    *révisée* (§ Portée, point 2).
15. Constante `ARCHIVAGE` contre `ARCHIVE` (sceptique) — *révisée* : `ARCHIVAGE`
    retirée.
16. Vérification sans cas non propre (archi) — *révisée* : cas 1 de la
    § Vérification.
