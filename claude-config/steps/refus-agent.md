## Étape 6 — Refus de l'outil Agent : rejeu borné et rollback

Ce fichier se lit seul : l'orchestrateur y arrive quand l'outil `Agent` vient de
refuser le lancement de l'implémenteur (Étape 6), avant tout geste. Valeurs déjà
résolues plus tôt dans le cycle, et reprises telles quelles, jamais redéduites.

**Substitutions** : `<TICKET-ID>` — l'argument du cycle ; `<racine_cible>` — le
champ `targetRoot` du JSON de l'Étape 1, la racine du repo qui possède le ticket ;
`<chemin_worktree>` et `<branche_cible>` — le worktree et la branche montés à
l'Étape 5.7, en cross-repo seulement.

<!-- REFUS-AGENT -->
**Si l'outil `Agent` refuse l'appel** — l'un ou l'autre mode : un message du
harnais, aucun agent lancé ; cas fondateur : « `Refusing to use <worktree> as an
isolation worktree … could not be verified` » (specs/skill-159.md). Un agent
lancé qui échoue ensuite n'est pas ce cas : l'Étape 6.1 le régit. Ici, l'Étape
5.5 a déjà posé `wip` sur `main`, sans agent pour le porter. Une tentative
refusée ne défait rien ; après le dernier refus, tu défais ce que l'Étape 5.5
a posé, et seulement cela — **si le statut lu à l'Étape 1.5 était
`todo`**, le seul cas où `hook start` a posé `wip`. Un ticket déjà `wip` à
l'Étape 1.5, relancé sur confirmation, n'est pas touché : un agent d'une
session voisine y travaille peut-être.

Un refus est **transitoire** si son message contient `so its git identity could
not be verified` **et** l'un de ces quatre motifs, en sous-chaîne littérale — la
vérification n'a pas pu se faire (délai ou lecture manqués), elle n'a rien
trouvé de cassé :

1. `has git metadata that could not be resolved`
2. `has a .git entry that could not be examined`
3. `git could not be run to resolve it`
4. `its .git entry exists but could not be examined`

Pour les autres motifs de la même famille, un rejeu ne changerait rien. Ces
quatre motifs ne sont pas une corruption : le message du harnais prescrit
« recreate the worktree (or remove the corrupt .git entry) »,
ne le suis **pas** pour un refus transitoire — ne cherche aucun `.git` fautif,
ne propose de supprimer aucun worktree ; les worktrees `locked` laissés par les
tentatives sont des résidus, jamais un préalable à la relance.

Sur un refus transitoire, tu attends une pause de 60 s : la commande `sleep 60`
par l'outil **Bash**, avec `run_in_background: true` : la notification de sa fin
relance l'étape. Puis rejoue l'appel identique : mêmes paramètres, même prompt —
le prompt d'appel figé de l'Étape 6, rempli des mêmes valeurs. Fais deux
rejeux au plus, soit trois tentatives en tout. Le `wip` de l'Étape 5.5 **reste
en place pendant les pauses et les rejeux** : un implémenteur lancé à la 2ᵉ ou
3ᵉ tentative voit le ticket `wip`, comme au chemin nominal.

Trois issues, et seulement trois :

- une tentative réussit → le cycle continue normalement, rien n'est défait.
  Dans le même message que ce lancement réussi, **nomme** les worktrees des
  tentatives refusées (les chemins cités par leurs refus), comme résidus à
  retirer par `/cloture` : au moment du succès, pas à l'Étape 7, qu'une sortie
  anticipée du cycle n'atteindrait pas. Ces résidus n'ont aucun commit
  au-delà de `main` : la localisation de l'Étape 6.1 (plage `main..HEAD`,
  `tools/sdd/preflight.mjs`) ne les retient pas ;
- les trois tentatives sont refusées de façon transitoire → le rollback
  ci-dessous, puis le message de fin ;
- une tentative rend un refus **non** transitoire → le rollback ci-dessous,
  sans nouvelle pause ni nouveau rejeu ; le compte des tentatives est clos là.

⛔ **Ne rejoue pas l'appel** pour tout autre refus (autres motifs de la famille,
refus `config_unreadable`, tout autre refus du harnais), ni dans `/sdd-run-lot`,
qui n'ajoute aucun rejeu au tien. **Cross-repo** : pas de rejeu — l'implémenteur
y est lancé sans `isolation` (Étape 5.7), la vérification d'isolation n'y a pas
lieu, et tout refus y reste définitif.

Le rollback est joué après le dernier refus par `backlog-transition.mjs unstart`
(SKILL-235) : `set "<TICKET-ID>" status=todo` puis le commit `chore(backlog):
unstart <TICKET-ID>`, dans le même checkout et sous le même verrou qu'à l'Étape
5.5, qu'il prend et relâche lui-même. Lance-le seul, par l'outil Bash avec
`run_in_background: true`. **Attends sa notification de fin**, qui relance l'étape ;
puis lis la première ligne de sa sortie.

```bash
node "$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','flow','backlog-transition.mjs'))")" unstart --repo "<racine_cible>" --ticket "<TICKET-ID>"
```

La ligne `Backlog` du message ci-dessous suit ce qui s'est **réellement**
passé, lu sur cette première ligne :

- `UNSTART OK` → « revenu en `todo` » ;
- `UNSTART NON COMMITE` (suivie des chemins) → « `todo` écrit, NON commité »
  avec les chemins listés : `main` porte `wip` commité sous un `todo` non
  commité. C'est l'arbre sale de l'Étape 5.5 : signale-le, ne « répare » rien
  là-dedans — il gênerait le fast-forward d'un `/send` ;
- `UNSTART ECHEC SET` (id legacy — suivie de la sortie de `set`), `UNSTART
  SANS EFFET` (rien à committer, ou projet sans backlog : `set` n'y est pas
  joué) ou `UNSTART SANS OUTIL` → « rollback non fait », avec ce que le script
  a dit ;
- code `12` → « rollback non fait — verrou non obtenu » : il est à rejouer ;
  code `2` ou `1` → « rollback non fait », avec ce que le script a dit ;
- ticket déjà `wip` à l'Étape 1.5 → script non lancé, « rollback sans objet ».

Le worktree que le harnais laisse `locked`, à chaque refus, est le chemin **cité
par le message de refus** — jamais une entrée `locked` lue dans `git worktree
list` : le harnais pose le même verrou sur ceux des agents vivants des sessions
voisines. Chaque tentative refusée en cite un, et le message de fin les énumère
tous. Un refus n'en cite aucun → dis-le, n'en devine pas. Tu ne les nettoies
pas : `/cloture` les retire, en relevant dans le transcript chaque refus
« Refusing to use <chemin> as an isolation worktree ». En **cross-repo**, le
worktree et la branche montés à l'Étape 5.7 survivent au rollback, et la
relance les refuserait (`steps/cross-repo.md`, gardes `worktreePathFree` et
`branchFree`) : nomme-les avec le geste qui les libère, sans le jouer.

Les deux dernières issues mènent au même message. Puis **STOP** (item 3 de la
liste fermée des fins de tour), sur ce message :

```
✗ <TICKET-ID> : l'outil Agent a refusé le lancement de l'implémenteur — aucun agent lancé.
  Tentatives : <n>/3
  Refus    : <message du harnais, verbatim — celui du dernier refus>
  Backlog  : revenu en `todo` (commit chore(backlog): unstart <TICKET-ID>)
           | `todo` écrit, NON commité — main sale : <chemins listés par le script>
           | rollback non fait — <ce que le script a dit>
           | rollback non fait — verrou non obtenu : à rejouer, l'unstart de l'Étape 6
           | rollback sans objet — déjà `wip` à l'Étape 1.5
  Worktree du harnais (locked) : <chaque chemin cité par chaque refus> → /cloture
           | aucun chemin cité par les refus
  Cross-repo — worktree <chemin_worktree> et branche <branche_cible> (Étape 5.7),
  à libérer avant toute relance :
    git -C "<racine_cible>" worktree remove "<chemin_worktree>"
    git -C "<racine_cible>" branch -D "<branche_cible>"
```
<!-- /REFUS-AGENT -->
