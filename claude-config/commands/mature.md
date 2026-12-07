# /mature [ID...] — Maturer un lot de tickets (« mature la première vague », « mature le 15 », « ok pour les 3, mature le ») : escalades d'abord, méthode, puis triplet

Maturer, c'est l'**étape 1 du SDD** : rédiger § Portée, § Tests et § Vérification
d'un ticket, puis poser son triplet `model` / `effort` / `review`. Ce skill est la
**prémisse de `/sdd-run-ticket`** — un ticket qui ne l'a pas traversé reste
`maturing`, et `/sdd-run-ticket` s'arrête dessus.

Son unité est le **lot**, pas le ticket. La maturation arrive presque toujours en
**milieu de conversation**, sur plusieurs tickets d'un coup, en amont d'un
`/sdd-run-ticket` lancé ailleurs : « mature la première vague », « on mature le
ticket 15 », « ok pour les 3, mature le ».

Refermer une escalade **E1**, c'est **re-maturer** : même méthode, même gate. D'où
un seul verbe et pas deux — le skill lit `escalations` de lui-même et bascule en
arbitrage sans qu'on le lui demande.

Il est **générique**, comme `/reflect` et `/sdd-run-ticket` : aucun projet n'est
écrit en dur ici. ⚠️ Contrairement à `/reflect`, il ne présume **pas** que le
dépôt cible est celui de la session — le cas nominal est même l'inverse (un
`SKILL-NN` vit dans `$HOME/.claude`, quel que soit le dépôt d'où l'on mature) :
c'est `preflight resolve` (§ Étape 1) qui tranche, jamais une hypothèse tacite.

**Substitutions** — les valeurs que TOI, orchestrateur, résous avant d'exécuter une
commande : `<RACINE_CIBLE>` la racine absolue du **dépôt qui possède le ticket**,
résolue par `preflight resolve` (§ Étape 1) — jamais présumée égale au dépôt de la
session ; `<RACINE_SESSION>` la valeur de `--session-root`, distincte de la cible et
jamais confondue avec elle ; `<TICKET-ID>`
l'id d'un ticket **du lot**, celui qui **porte** l'escalade ; `<TICKET_TRAITANT>`
l'id du ticket qui **traite** une escalade, souvent hors du lot — n'a de valeur que
dans le régime **nominal** (`--by`, § Étape 4) : le régime sur place (`--on-site`)
n'ouvre aucun ticket traitant, ce trou n'y existe pas ; `<LOCUS_AMENDEMENT>` le
fichier et la section où le bandeau d'amendement (ou la clause corrigée) a été
posé pour le régime sur place — souvent la spec du ticket porteur elle-même
(§ Étape 4), mais pas nécessairement ; symétrique de `<TICKET_TRAITANT>`, n'a de
valeur que dans le régime **sur place** (`--on-site`) ; `<TAG_ESCALADE>`
le tag de grammaire d'une escalade (`E1` ou `E3`, avec son `(finding N)`) ;
`<MODELE>`, `<EFFORT>` et `<REVUE>` les trois valeurs du triplet ;
`<DATE_DU_JOUR>` la date du jour au format AAAA-MM-JJ ; `<NOUVEL_ID>` et
`<TITRE_TICKET>` l'id et le titre du `SKILL-NN` ouvert par le **régime (d)**
(§ Étape 4, `steps/mature-ouverture.md`) ; `<NOUVEL_ID_TRAITANT>` et `<TITRE_TICKET_TRAITANT>` l'id et le titre
du **ticket traitant** ouvert par l'arbitrage (§ Étape 4, `steps/mature-ouverture.md`) — un trou **distinct**
de `<NOUVEL_ID>`, précisément parce que les deux régimes peuvent coexister dans la
même passe (une escalade fermée en (d), une autre fermée par un ticket traitant) :
partager un seul trou entre deux `new` réels de la même passe grave le mauvais id
dans un `--by`. Quand l'origine est « ticket traitant », `<NOUVEL_ID_TRAITANT>`
**est** la valeur passée ensuite en `--by` ; `<DEPOT_OUVERTURE>` le dépôt où le
`new` correspondant a effectivement écrit — **toujours** `$HOME/.claude` pour le
régime (d), le dépôt du **livrable** (souvent `<RACINE_CIBLE>`, pas
systématiquement `$HOME/.claude`) pour un ticket traitant ; cette définition est
la **seule** que ce skill pose sur « où le `new` écrit » — les sections qui suivent
y renvoient, elles ne la redisent pas ; `<DEPOT_TRAITANT>` la racine du dépôt où vit le
ticket traitant — le `<DEPOT_OUVERTURE>` de l'origine « ticket traitant » quand la
passe l'a ouvert, sinon le dépôt du ticket existant que l'arbitrage désigne ; un trou
**distinct** de `<DEPOT_OUVERTURE>`, que le régime (d) partage dans la même passe avec
une autre valeur (`$HOME/.claude`) ; passé à `--by-repo` (§ Étape 4) quand il diffère
de `<RACINE_CIBLE>` ; `<LENTILLE>` la lentille assignée à un challenger de l'Étape 5.5 (archi ·
sceptique · découpage/séquencement) ; `<CHEMIN_SPEC>` le chemin **absolu** de la
spec d'un ticket du lot, lu du champ `absoluteSpecPath` du JSON de `resolve`
(§ Étape 1) — jamais retapé ni redéduit contre le dépôt de la session ;
`<IDS_LOT>`
les ids **de tout le lot**, séparés par des virgules (ex. `SKILL-98,SKILL-99`) —
distinct de `<TICKET-ID>` (un seul id), utilisé dans la `description` du spawn
de l'Étape 5.5 (`steps/mature-challenge.md`) puisque chaque challenger y couvre le lot **entier**, jamais un
seul ticket ; `<CHEMIN_SPEC_PORTEUR>` le chemin **absolu** de la spec d'un
ticket **porteur** — celui dont une escalade a été fermée par un ticket du lot
—, rendu par la sonde du § Étape 1 dans la même normalisation que
`<CHEMIN_SPEC>` ; `<CHEMINS_SPECS_PORTEUSES>` l'ensemble des
`<CHEMIN_SPEC_PORTEUR>` de **tout le lot**, passé au challenger de l'Étape 5.5 ;
`<PROFONDEUR>` le nombre de sauts d'escalade au-dessus d'un ticket — `0`, `1` ou
`2+` —, constaté par la même sonde ; `<mode>` le champ `mode` de l'Étape 1
(`same-repo` / `cross-repo`), le même que la ligne `Repo` du bandeau du
§ Récap avant effets de bord recopie ; `<CAS_DOSAGE>` le cas retenu au bandeau
du § Récap pour l'Étape 5.5 (`0` à `3`, plancher de profondeur compris),
passé à `--case` de `challenges.mjs spawn` ; `<CHALLENGERS_POSES>` le nombre
de challengers **réellement lancés** à cette même étape — peut différer de
`<CAS_DOSAGE>` (D3 de specs/skill-151.md), passé à `--challengers` ;
`<REVISEES>` et `<DEFENDUES>` le nombre d'objections révisées et défendues à
la **clôture** de l'arbitrage de l'Étape 5.5 (`steps/mature-challenge.md`, « Arbitrage »), passés à
`--revised`/`--defended` de `challenges.mjs outcome`.

⛔ Aucun de ces trous n'a de valeur par défaut, et l'outil ne rejette pas, en général,
une valeur laissée sous sa forme `<…>` — il en refuse certaines (un id hors format, un
`--by` inconnu), ne compte pas sur lui : un `<NOUVEL_ID>` laissé tel quel peut créer un
ticket bien réel. Résous-les avant
d'exécuter — les commandes ci-dessous sont recopiables, pas exécutables en l'état.

---

## Pré-requis

Deux résolutions, l'une et l'autre par `homedir()` — jamais un tilde littéral, que
PowerShell (le shell par défaut) n'expanse pas dans un argument.

**L'outil backlog global** (il opère sur le dépôt dans lequel il est invoqué —
`cd "<RACINE_CIBLE>" && …` dans les commandes de ce skill, **pas** nécessairement
celui de la session ; et no-op de lui-même dans un dépôt sans `backlog.json` /
`specs/`) :

```bash
TOOL="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','backlog','backlog.mjs'))")"
[ -f "$TOOL" ] || echo "✗ outil backlog absent — réinstalle le bundle (self-update)"
```

Absent → **stopper**. Dans les commandes de ce skill l'outil est écrit sous sa forme
portable équivalente, `"$HOME/.claude/tools/backlog/backlog.mjs"`, recopiable telle
quelle.

**Le fichier de méthode** — `rules/maturation.md` du dépôt de config globale, dont
l'Étape 5 ordonne la lecture :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','rules','maturation.md'))"
```

---

## Arguments

- **`/mature <ID...>`** — un ou **plusieurs** ids séparés par des espaces
  (`/mature SKILL-98 SKILL-99`). Le lot est traité **dans l'ordre donné**.
- **Sans argument** — le skill **propose** la liste des tickets dont la conversation
  vient de parler, et ne mute rien avant le **rendu du bandeau** du § Récap avant
  effets de bord — la remise à jour du régime 2 de l'Étape 1 exceptée. Ce mode d'entrée ne pose **par lui-même** aucune question :
  ce qu'il produit, c'est la **mention de constitution** que porte la ligne `Lot` du
  bandeau — « proposé par le skill », là où un lot donné par l'utilisateur porte
  « énuméré par l'utilisateur ». Le fait reste **devant** lui ; il ne l'arrête plus.
  Il ne devine **jamais** un lot depuis le backlog : « tous les `maturing` » n'est
  pas ce que l'utilisateur a dit.
- **`--repo <chemin>`** — **optionnel**. Racine du dépôt qui possède le lot : un
  dépôt tiers, que la résolution sans lui ne trouve pas, ou l'une des deux copies
  d'un id ambigu — la relance que demande l'échec de `resolve` (§ Étape 1) :
  `--repo "<RACINE_SESSION>"` ou `--repo "$HOME/.claude"`. Passé **verbatim**
  à chaque appel `preflight resolve` (§ Étape 1), même sémantique que chez
  `/sdd-run-ticket` : présent, il désactive la recherche et l'outil ne scanne que
  cette racine.

Un id introuvable dans **aucune** des racines scannées — ou ambigu, présent dans
deux dépôts sans `--repo` (§ Étape 1) — fait **stopper** le lot entier, sans
toucher au reste — un lot n'est jamais exécuté à moitié en silence.
Le message n'est plus rédigé par ce skill : c'est celui que `preflight resolve`
compose lui-même (§ Étape 1), qui nomme les racines réellement scannées.

---

## Étape 1 — Constituer le lot

La résolution du dépôt cible n'est **jamais présumée** : pour **chaque** id du
lot, avant tout autre appel, elle passe par le verbe `resolve` de
`tools/sdd/preflight.mjs` — le même outil que `/sdd-run-ticket` appelle à son
Étape 1. ⛔ Ne rien recoder : c'est le point de la manœuvre.

```bash
PREFLIGHT="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd','preflight.mjs'))")"
SESSION_ROOT="$(git rev-parse --show-toplevel)"
node "$PREFLIGHT" resolve --ticket "<TICKET-ID>" --session-root "$SESSION_ROOT"
```

`$SESSION_ROOT` porte `<RACINE_SESSION>` — jamais confondue avec `<RACINE_CIBLE>`
ci-dessous : un lot peut être maturé depuis un dépôt et vivre dans un autre.

⛔ **`git rev-parse --show-toplevel` peut échouer** — session ouverte hors d'un
dépôt git. `resolve` exige `--session-root` et sort en **code 2** sans lui
(« Arguments requis manquants »). Dans ce cas : **stopper**, dire que le lot
n'est pas résoluble hors d'un dépôt git, et ne pas fabriquer une racine de
repli.

Si l'utilisateur a fourni le drapeau `--repo` (§ Arguments), ajoute-le
**verbatim** à chaque appel `resolve` : l'outil ne cherchera **que** cette
racine.

`resolve` sort en **code non nul** avec un message que **lui-même** compose
(racines réellement scannées, drapeau `--repo`) quand l'id est introuvable. Un
id ambigu fait échouer `resolve`, relayé comme un introuvable : sans `--repo`,
l'id existe dans la session **et** dans `$HOME/.claude`, deux dépôts git
distincts, et le message nomme les deux copies et les deux relances `--repo`.
Dans les deux cas : **relaie ce message tel quel et stoppe** — même contrat que
`/sdd-run-ticket` § Étape 1. Le gabarit d'arrêt qu'écrivait ce skill a disparu
(§ Arguments) : une seconde formulation du même arrêt diverge dès que
`preflight` change la sienne.

**Un lot est mono-dépôt.** Compare `targetRoot` entre tous les ids du lot une
fois chacun résolu. S'ils ne rendent pas tous le même `targetRoot` : **stopper**
en nommant les deux racines et les ids qui les portent, sans rien muter. Deux
invocations successives, une par dépôt, sont l'issue — ne mélange jamais deux
dépôts dans le même lot.

Le lot une fois résolu dans une racine unique, `<RACINE_CIBLE>` désigne cette
racine (le champ `targetRoot` du JSON) pour le reste du skill. Le champ
`absoluteSpecPath` du même JSON donne `<CHEMIN_SPEC>` — le chemin **absolu** de
la spec de CE ticket : c'est lui qui ouvre le fichier plus bas et à l'Étape 5,
jamais un chemin retapé sous `specs/` du dépôt de la session, ni du dépôt cible
en le redéduisant à la main.

Quatre champs du JSON sont des **pièges** pour `/mature` — taillé pour
`/sdd-run-ticket`, il ne les lit **pas**, sciemment :

| Champ | Pourquoi `/mature` l'ignore |
|---|---|
| `guards.specOnMain` | vrai seulement si la spec est sur `main` **et** son statut y vaut `todo\|wip`. Un ticket `maturing` — l'entrée normale de `/mature` — le rend **false** : le lire comme une gate refuserait chaque ticket à maturer |
| `guards.statusGate` | rend `already-shipped` sur une re-maturation, régime que `/mature` admet explicitement (ci-dessous). Le lire comme une gate casserait la fermeture d'escalade |
| `review` | `resolve` pose le défaut `light` **dans le consommateur**, pas dans la donnée : un ticket sans `review` rend `light` comme s'il en portait un. `/mature` **pose** le triplet (§ Étape 6), il ne le lit pas — s'en servir ferait passer une valeur fabriquée pour une donnée |
| `steps` | dérivé du `review` défauté, il en hérite le défaut (un ticket sans `review` rend les `steps` d'un `light`), et n'a de sens que pour le cycle de `/sdd-run-ticket` |

### Fraîcheur de la cible — constatée avant toute lecture dans `<RACINE_CIBLE>`

Un cinquième champ du même JSON, lui, **se lit** : `freshness`, calculé sur
`targetRoot` — `{ "branch": <nom|null>, "behindMain": <n|null>, "aheadMain": <n|null> }`.
Il **constate** la distance de `<RACINE_CIBLE>` à `main` et ne décide rien : c'est
ici que le skill décide. Ce n'est pas un des quatre pièges ci-dessus — `guards.specOnMain`
ne devient pas un garde de fraîcheur, et la table n'est pas modifiée. Une racine en
retard est le cas nominal juste après un cycle SDD : les escalades et le statut sont
écrits depuis le worktree de l'implémenteur, puis mergés sur `main`, et le worktree de
session ne bouge pas. Tout ce qu'on y lit est alors périmé, **en exit 0** :
`escalations` répond « aucune escalade ouverte », le statut vaut `todo` au lieu de
`merged`, et écrire dans cette copie puis `/send` écraserait du travail livré.

Le champ se lit **après** la résolution mono-dépôt ci-dessus et **avant toute lecture**
dans `<RACINE_CIBLE>` — la sonde, `list`, la spec — comme avant l'Étape 2
(`escalations`). Quatre régimes, et seulement quatre :

1. **`behindMain` vaut `0`** (dont `branch` = `main`) → nominal, rien à faire. Le
   bandeau dira « à jour avec main ».
2. **`behindMain` > 0, `<RACINE_CIBLE>` égale `<RACINE_SESSION>`, arbre propre** →
   `/mature` **se remet à jour lui-même** : il invoque `/sync` par l'outil `Skill`,
   **une seule fois**, puis rejoue `resolve` pour chaque id du lot et reprend
   l'Étape 1 depuis la résolution. Aucune question. « Arbre propre » se constate comme
   `/sync` le constate : `git -C "<RACINE_SESSION>" status --porcelain` ne rend rien
   (fichiers non suivis compris). Après cette unique tentative : `behindMain` vaut `0`
   → nominal, le bandeau dit « resynchronisé » avec le nombre de commits rattrapés ;
   `behindMain` encore > 0 (`main` a avancé entre-temps), ou `/sync` s'est arrêté
   (conflit non résolu par son outil, `pull` refusé, réseau absent) → régime 3, avec
   ce motif.
3. **`behindMain` > 0, et arbre sale, ou `<RACINE_CIBLE>` distincte de
   `<RACINE_SESSION>`** (cross-repo, ou autre worktree du même dépôt via `--repo`), ou
   échec du régime 2 → **anomalie**, arrêt avant toute mutation du lot, en nommant la
   racine, le nombre de commits de retard, le motif, et la commande qui la remet à
   jour : `/sync` depuis ce worktree, ou `git -C "<RACINE_CIBLE>" rebase main` hors
   session. `/sync` lit le répertoire courant et exige un arbre propre
   (`commands/sync.md`) : il ne peut ni tourner sur un arbre sale, ni viser une autre
   racine que la session. ⚠️ **Motif « conflit » : ces deux commandes ne s'appliquent
   plus.** `/sync` s'arrête au milieu de `git rebase main` : le worktree de session
   reste en **rebase en cours**, avec des fichiers en conflit (`UU`) — peut-être
   dans le lot lui-même (une spec, `backlog.json`). `/sync` y refuse de partir
   (« Working tree non propre »), et `git rebase main` y échoue (« already a
   rebase-merge directory »). Le message nomme alors cet état et le vrai geste :
   résoudre les fichiers en conflit puis `git rebase --continue`, ou
   `git rebase --abort` pour revenir à l'état d'avant — puis relancer `/mature`.
4. **`behindMain` vaut `null`** (git ne répond pas, ou aucune branche `main` locale) →
   pas d'arrêt : la ligne `Repo` du bandeau dit « fraîcheur non constatée (<motif>) ».
   `freshness` ne distingue pas ces deux causes, et le skill ne relance pas git pour
   le savoir : `<motif>` est la formule fixe « git n'a pas rendu de distance à `main`
   (git muet, ou aucune branche `main` locale) », recopiée telle quelle.

La remise à jour du régime 2 est la **seule** mutation qui précède le bandeau : elle
est nommée comme exception à la barrière du § Récap avant effets de bord, qui dit
ce qu'elle fait réellement.

### Sonde d'origine et de profondeur

Un ticket du lot est **ordinaire** ou **traitant** : traitant s'il a fermé
l'escalade d'un autre ticket, qui devient son **porteur**. Ce fait est
**calculable** — le verbe `escalations close` (§ Étape 4) grave dans la spec du
porteur un marqueur de forme fixe —, et **deux gardes** en dépendent : la ligne
porteuse du template de challenger (Étape 5.5, `steps/mature-challenge.md`), et la section `## Inventaire`
(Étape 5, `steps/mature-inventaire.md`). Le **plancher de dosage** de l'Étape 5.5 lit la même profondeur : il
garantit à la première garde le challenger qu'elle enrichit.

La sonde est le script livré `tools/sdd/sonde-porteurs.mjs`, et ce skill n'en
garde que le **contrat** : toute la mécanique de la mesure — scan de `specs/`,
motif, retrait de la propre spec du ticket, marche des sauts, lecture de l'id du
porteur — vit dans le script et dans `__tests__/sonde-porteurs-coherence.test.js`.
⛔ Ne la recompose jamais, ni en `node -e`, ni en `grep`, ni en heredoc : c'est
précisément cette recomposition, un motif réécrit à chaque passe à travers un
shell, qui rendait « aucun porteur » en exit 0 pour des chaînes réelles.

Elle s'exécute **dans le dépôt cible**, jamais dans celui de la session : une
fois pour tout le lot (un `--ticket` par id), **après** la résolution de
`<RACINE_CIBLE>` ci-dessus et **avant** l'affichage du lot ci-dessous. Le chemin
du script se résout par `homedir()` comme `PREFLIGHT`, jamais relatif :

```bash
SONDE="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd','sonde-porteurs.mjs'))")"
node "$SONDE" --root "<RACINE_CIBLE>" --ticket "<TICKET-ID>"
```

Elle rend sur stdout un objet JSON indexé par id du lot :
`{ "<ID>": { "saut1": […], "saut2": { "<chemin saut1>": […] }, "profondeur": 0 | 1 | "2+" } }`,
en **chemins absolus** normalisés en barres obliques comme `<CHEMIN_SPEC>` l'est
déjà.

⛔ **Un échec de sonde n'est pas une origine ordinaire.** Tout code de sortie
**non nul** — `<RACINE_CIBLE>` sans `specs/`, id du lot introuvable, porteur
dont le frontmatter n'a pas d'`id:` lisible, lecture en échec : **stopper le lot**
en le disant et en relayant le message du script, sans rien muter. Le script ne
rend aucun JSON partiel sur un échec.

Un ticket du lot a alors **deux** issues, lues dans son `saut1` :

- `saut1` est **vide** → origine **ordinaire** ;
- `saut1` n'est **pas** vide → origine **traitant** : chaque chemin est une
  `<CHEMIN_SPEC_PORTEUR>`, et leur réunion sur tout le lot forme
  `<CHEMINS_SPECS_PORTEUSES>`, que l'Étape 5.5 (`steps/mature-challenge.md`) passe au challenger.

`<PROFONDEUR>` d'un ticket est le champ `profondeur` de son objet : le script le
constate sur deux sauts au plus.

⚠️ **Conserve les chemins de chaque saut**, pas seulement le scalaire
`<PROFONDEUR>` : `saut2`, rangé par porteur du saut 1, est ce que la ligne
`Profondeur` du bandeau (§ Récap avant effets de bord) affiche, chaîne par chaîne.
⛔ Ne le verse **pas** dans `<CHEMINS_SPECS_PORTEUSES>`, qui ne réunit que les
porteurs **directs** (`saut1`) : c'est cet ensemble-là, et lui seul, que le
template figé de `steps/mature-challenge.md` passe au challenger.

⚠️ **Deux angles morts, écrits plutôt que tus.**

- **Porteur cross-repo.** La sonde est bornée au `specs/` de `<RACINE_CIBLE>`.
  Ce n'est pas une limite théorique : mesuré le 2026-09-18, **2 des 73**
  marqueurs de `whereismycard` y désignent un traitant maturé **ailleurs**
  (`SKILL-94` et `SKILL-96`, maturés depuis `$HOME/.claude`) — c'est le
  **porteur** qui vit hors du dépôt de maturation, jamais le ticket du lot,
  lequel est par construction maturé là où il vit. Sondé depuis ce dépôt-là, un
  tel ticket n'a aucun porteur **visible** : la sonde rend « ordinaire »,
  `<PROFONDEUR>` vaut `0`, et les deux gardes ne s'arment jamais pour ces
  chaînes-là.
- **Le ticket du régime (d)** (§ Étape 4, `steps/mature-ouverture.md`). Son id est **cité** dans la ligne de
  diagnostic, jamais passé en `--by` : il ne porte donc **aucun marqueur** et
  reste « ordinaire » pour la sonde.

Le lot résolu, **afficher** ce qu'il contient, ne **rien** muter. Pour chacun,
lire sa spec — le fichier à `<CHEMIN_SPEC>`, jamais un chemin reconstruit à la
main — en entier (frontmatter **et** corps) et son statut :

```bash
cd "<RACINE_CIBLE>" && node "$HOME/.claude/tools/backlog/backlog.mjs" list
```

Un ticket déjà `todo` ou plus avancé n'est pas une erreur : il se **re-mature**
(c'est le cas d'une escalade à refermer). Le dire dans le récap, ne pas le retirer
du lot en silence.

⚠️ **`parked`/`wont` — statut vu ici, mais rien à poser.** Un ticket dans ce statut
suit le régime `parked`/`wont` de l'Étape 6 (STOP, engagement pas maturable en
l'état) : ne lui applique **aucune** mutation des Étapes 4, 5 et 5.5 (pas de
`escalations close`, pas de corps de spec réécrit, pas de `## Challenge`) — la
barrière du § Récap ne doit jamais annoncer d'effets de bord pour lui, et ce
ticket n'entre dans le récap que pour signaler l'arrêt.

---

## Étape 2 — Escalades d'abord

**Inconditionnel**, et **avant** l'Étape 5 comme avant tout appel à `mature` — y
compris quand l'utilisateur n'a parlé que de maturation :

```bash
cd "<RACINE_CIBLE>" && node "$HOME/.claude/tools/backlog/backlog.mjs" escalations
```

Branche d'abord sur le **code de sortie**, puis, s'il est nul, sur la sortie :

- **code non nul** → **stopper** en relayant le message de l'outil tel quel : c'est
  le cas « ce dossier n'est pas un projet backlog … — dossier courant : … », et tout
  autre échec ; le lot n'est pas résoluble ici.
- **code 0** → la sortie est l'un de ces deux cas :
  - `aucune escalade ouverte.` → rien n'est ouvert dans ce projet : **sauter les
    Étapes 3 et 4** ;
  - une ou plusieurs lignes de la forme `ID · fichier:ligne · titre` →
    **intersecter avec le lot**. Si l'intersection ne retient rien, **sauter les
    Étapes 3 et 4** en le disant. Sinon, seules les escalades des ids **du lot**
    basculent en arbitrage ; celles des autres tickets sont **signalées et non
    traitées** — le lot est ce que l'utilisateur a nommé, pas ce que l'outil a trouvé.

---

## Étape 3 — Arbitrage

Une escalade à la fois, **trois blocs, dans cet ordre** :

1. **Le problème** — ce que l'escalade constate, avec **ce qui le prouve** :
   fichier, ligne, citation, repris de l'entrée `###` de la spec. Jamais un résumé
   de mémoire.
2. **Les options** — les issues possibles, chacune **avec son coût**.
3. **La préco** — ton choix, en **une** phrase, et pourquoi.

Puis **attendre**. Tu rends la main et tu ne refermes **rien** tant que
l'utilisateur n'a pas tranché : cet arbitrage n'a **aucun défaut implicite**.
C'est le seul arrêt bloquant du skill — le **§ Récap avant effets de bord** n'a
plus de gate : son bandeau ne pose pas de question, et un id ambigu a déjà fait
échouer `resolve` à l'Étape 1.

---

## Étape 4 — Gate de fermeture

⛔ **Pas de `escalations close` sans ce que la colonne de droite exige** — et rien
de tout ce qui suit avant le **rendu du bandeau** du
§ Récap avant effets de bord : fermer une escalade grave un marqueur dans une
spec, c'est une mutation comme les autres.

| Régime | Exigé AVANT `escalations close` |
|---|---|
| (a) **E1** dont la cause est une **clause fausse de la spec** | la **ligne de diagnostic** écrite dans l'entrée `###` concernée : **un numéro (1 à 7)**, ou **`aucun`** |
| (b) **E1** qui conteste une **décision produit** (pas une clause fausse) | l'arbitrage écrit dans l'entrée, **pas** de diagnostic : la méthode n'est pas en cause |
| (c) **E3** — la correction cassait un test vert | l'arbitrage écrit dans l'entrée, **pas** de diagnostic, même raison qu'en (b) |
| (d) réponse **`aucun`** en (a) | **en plus** : un ticket `SKILL-NN` ouvert sur la méthode, son id **cité dans la même ligne**, **avant** le `close` (corps dans `steps/mature-ouverture.md`) |
| (e) escalade **déjà close** (visible en `escalations --all`) | **ne rien faire** : ne pas re-fermer, ne pas ré-écrire son marqueur |
| tout régime où l'arbitrage produit du **travail** (le cas fréquent en (b), parfois en (a)/(c)) | **en plus** : le **ticket traitant** ouvert (corps dans `steps/mature-ouverture.md`), son id connu, **avant** le `close` — même contrainte d'ordre qu'en (d) : l'outil **refuse** un `--by` qui ne nomme aucun ticket du `specs/` cherché, donc un id pas encore attribué fait refuser le `close` |

Son pendant, **exclusif de la ligne précédente** — l'arbitrage n'est jamais les
deux à la fois : tout régime où l'arbitrage est traité **sur place** — un bandeau
d'amendement posé dans la spec, une clause corrigée — n'ouvre **aucun** ticket
traitant, même si poser ce bandeau est lui-même du travail. C'est justement ce qui
distingue les deux lignes : la précédente vise le travail qui exige un ticket
**ailleurs**, celle-ci le travail fait **ici même**, dans la spec, **avant** le
`close` — même contrainte d'ordre qu'en (d) et pour le ticket traitant : le
marqueur `→ Traitée sur place` atteste que ce travail est fait, ne le grave pas
avant de l'avoir réellement posé. `--on-site` remplace `--by` dans l'appel de
fermeture. Ce pendant ne dispense d'aucune autre exigence du tableau ci-dessus :
le régime sur place reste soumis au diagnostic de méthode de (a)/(b)/(c) et, si ce
diagnostic vaut `aucun`, au ticket `SKILL-NN` de (d) — deux exigences indépendantes
de l'absence de ticket traitant, qui peuvent s'appliquer dans la même passe. Ce
n'est **pas** un sixième régime du tableau ci-dessus : un `(f)` ferait croire qu'un
régime sur place dispense du diagnostic de méthode, ce qui n'est pas le cas.

En (a), (b) et (c), si la ligne manque, **ne la fabrique pas** : demande-la par le
format de l'Étape 3, écris ce que l'utilisateur tranche, puis ferme.

**Où l'écrire** : dans l'entrée `###` concernée de la section `## Escalades (D10)`
de la spec du ticket, en édition de **corps** — le frontmatter reste muté
exclusivement par l'outil, et l'insertion du marqueur de fermeture appartient au
verbe :

```bash
cd "<RACINE_CIBLE>" && node "$HOME/.claude/tools/backlog/backlog.mjs" escalations close "<TICKET-ID>" --by "<TICKET_TRAITANT>" --date "<DATE_DU_JOUR>" --which "<TAG_ESCALADE>"
```

Quand le ticket traitant vit dans un **autre dépôt** que `<RACINE_CIBLE>`, ajoute
`--by-repo "<DEPOT_TRAITANT>"` à cette commande : sans lui, l'outil ne cherche le
`--by` que dans `<RACINE_CIBLE>/specs` et **refuse** la fermeture. Il n'y a pas de
troisième bloc de commande : cette variante n'est pas une commande de plus.

Régime sur place — aucun ticket traitant, l'arbitrage est fait ici même
(specs/skill-133.md, § D1) :

```bash
cd "<RACINE_CIBLE>" && node "$HOME/.claude/tools/backlog/backlog.mjs" escalations close "<TICKET-ID>" --on-site --date "<DATE_DU_JOUR>" --which "<TAG_ESCALADE>"
```

⛔ **Le positionnel et `--by` ne sont pas la même valeur.** Le positionnel est le
ticket **porteur** de l'escalade — il est dans le lot. `<TICKET_TRAITANT>` est celui
qui la **traite**, souvent le ticket **suivant**, donc souvent hors lot. L'outil
**refuse** (code 1, aucun fichier touché) un `--by` égal au positionnel sans
`--by-repo` : le marqueur `→ Traitée par …` ne désignerait que le porteur lui-même.
Sans ticket traitant — l'arbitrage traité sur place —, la sortie n'est **pas** de repasser le
porteur : c'est `--on-site`, ci-dessus.

`--which` est **requis** dès qu'un ticket porte plus d'une escalade — sans lui la
cible est ambiguë. ⚠️ Sa valeur n'est **pas** la ligne qu'affiche `escalations` :
cette ligne se lit `ID · fichier:ligne · titre entier`, alors que `--which` compare
le **tag de grammaire** en tête du titre (`E1`, `E3`, avec son `(finding N)`). Le
titre entier n'est la bonne valeur que dans le cas dédupliqué — deux escalades du
même ticket au même tag. Dans le doute, et seulement là où `--which` est requis
(plus d'une escalade, donc refus garanti), lance le `close` sans lui : l'outil
refuse **en listant les tags disponibles**, et c'est cette liste qu'on recopie.

### Régime (d) et ticket traitant — l'ouverture d'un ticket

**Pointeur — lecture conditionnelle.** Le corps de ce passage — le régime (d)
(allocation de l'id du `SKILL-NN`, commande `new`, refus de l'outil) et le ticket
traitant (ouvert par l'arbitrage) — vit dans `steps/mature-ouverture.md`. ⛔ **Lis-le
SEULEMENT si** un arbitrage de l'Étape 3 ferme en régime (d), **ou** produit du
travail qui exige un ticket traitant ; sinon saute ce passage, tu n'y ouvres rien.
Quand la condition tient, lis-le **avant le rendu du bandeau** du § Récap avant
effets de bord (lire n'est pas une mutation) : résous son chemin, puis lis-le EN
ENTIER avec l'outil `Read` :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','mature-ouverture.md'))"
```

⛔ Si tu ne peux pas lire ce fichier, **ARRÊTE-TOI et signale-le** — ne devine pas
ce qu'il contient, et ne saute pas le passage en silence.

---

## Étape 5 — Maturer

Rédiger les sections de la spec de chaque ticket du lot **selon la méthode**, qui
vit dans `rules/maturation.md` du dépôt de config globale (chemin résolu au
§ Pré-requis).

**Toutes** les sections scaffoldées, pas trois : le backlog a deux `kind`. Un
`feature` porte § Portée, § Tests et § Vérification ; un **`bug`** porte en plus
§ Symptôme, § Cause racine et § Correction attendue — et un projet peut surcharger
cette liste par son `.claude/ticket-sections.json`. Chaque section arrive sous le
placeholder `_(à remplir)_` : **aucun ne doit subsister** à la fin de l'étape. C'est
le seul signal mécanique qu'une section n'a pas été rédigée, et `mature` (Étape 6)
refuse, en code 1 et sans toucher au fichier, un corps qui en porte encore un — ce
refus est une anomalie (§ Étape 6), pas un filet sur lequel compter. Une section sans
objet s'écrit `Sans objet — <motif>.` **ici**, à l'Étape 5.

⛔ **Ces écritures de corps de spec sont des mutations**, et les plus lourdes du
skill : elles attendent le **rendu du bandeau** du § Récap avant effets de bord,
au même titre que les appels CLI. Aucun CLI ne les rejouera.

⚠️ **Ouvre le fichier de méthode et lis-le.** Ne présume **jamais** qu'il est déjà
chargé : la règle est path-scopée sur `specs/**/*.md` **relativement au répertoire
d'où la session a été lancée**, donc elle ne s'injecte pas quand on mature depuis un
autre dépôt — le cas nominal de ce skill.

⛔ **Rien de LA MÉTHODE** (`rules/maturation.md` — ses sept contrôles, son
rituel de fermeture d'escalade, son échelle de choix du modèle) **n'est recopié
dans ce skill**. La seule reprise assumée est la question fermée du tableau de
l'Étape 4 — une gate ne peut pas bloquer sur une exigence qu'elle n'énonce pas
—, et elle renvoie à `rules/maturation.md`, qui en reste le domicile. Partout
ailleurs, pour LA MÉTHODE spécifiquement : un seul domicile, parce qu'une
seconde copie diverge en silence et que deux textes périmés du même périmé
s'accordent parfaitement. ⚠️ Cet absolu ne porte QUE sur
`rules/maturation.md` : les deux conventions du sous-titre suivant ne sont
pas la méthode, et leur domicile est ici.

### Deux conventions : la spec livrée est un compte rendu daté, et le fichier de test neuf se nomme d'après son sujet

Elles s'appliquent dès que rédiger une section fait apparaître l'une de ces deux
situations — pas à chaque maturation, mais dès que la situation se présente :

**Spec livrée = compte rendu daté, pas contrat vivant.** Une spec dont le ticket
est `merged`/`shipped` enregistre l'arbitrage pris à sa date ; elle ne prescrit
plus (le code et les tests sont le contrat vivant). Quand un ticket **supersède**
une décision d'une spec livrée, il pose un **bandeau d'une ligne en tête de la
section supersédée**, nommant le ticket qui la remplace — jamais une mention
lointaine, et il ne réécrit pas la section.

**Fichier de test neuf = nommé d'après son sujet, jamais d'après un ticket.** Le
fichier survit au ticket qui le crée ; un numéro de ticket lui ôterait tout
domicile pour le prochain ticket sur le même sujet. Si ce dépôt réserve un
fichier de test aux plafonds de taille (ex.
`__tests__/skill-size-ceiling-coherence.test.js` dans `claude-config`), il
reste réservé aux plafonds — n'y mêle pas des assertions de prose. Le § Portée
que tu rédiges à cette même étape **nomme** ce fichier neuf.

⛔ **Le bandeau de supersession et le nommage du fichier de test sont, eux
aussi, des mutations** : elles attendent le **rendu du bandeau** du § Récap avant
effets de bord, comme les écritures de corps de spec ci-dessus. ⚠️ Deux
« bandeaus » se croisent ici sans rapport : celui de **supersession**, posé dans une spec livrée, et le **bandeau
informatif** du § Récap, qui est un bloc de sortie du skill.

### Profondeur ≥ 2 — une section `## Inventaire` avant le geste local

**Pointeur — lecture conditionnelle.** Le corps de ce passage — la section
`## Inventaire`, ses quatre éléments, son ordre d'écriture — vit dans
`steps/mature-inventaire.md`. ⛔ **Lis-le SEULEMENT si** `<PROFONDEUR>` vaut `2+`
pour au moins un ticket du lot (constat de la sonde, § Étape 1) ; sinon saute ce
passage, tu n'écris aucun `## Inventaire`. Quand la condition tient, lis-le
**avant le rendu du bandeau** du § Récap avant effets de bord (lire n'est pas
une mutation) : résous son chemin, puis lis-le EN ENTIER avec l'outil `Read` :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','mature-inventaire.md'))"
```

⛔ Si tu ne peux pas lire ce fichier, **ARRÊTE-TOI et signale-le** — ne devine pas
ce qu'il contient, et ne saute pas le passage en silence.

---

## Étape 5.5 — Challenge (dosage puis spawn)

La **barrière** et
le **challenger vierge**, en **dosage** — c'est-à-dire déclenchés selon la taille
du lot, pas systématiquement. Entre l'écriture des sections de spec (Étape 5) et
la pose du triplet (Étape 6).

### Barrière (critique)

**La barrière est ce qui rend le challenger utile.** Le challenger lit les
**fichiers de spec du lot** que l'Étape 5 vient d'écrire, et **jamais** le
transcript de la conversation de maturation. Toi, orchestrateur, tu as été
« vendu » par la conversation ; le challenger arrive **vierge** — exactement
comme les relecteurs de la gate de `/sdd-run-ticket` ne voient que le diff, pas
le raisonnement qui l'a produit. ⛔ **Rien de la conversation ne franchit la
barrière.** Le prompt du challenger (le template figé de `steps/mature-challenge.md`) ne contient **aucun** contenu de
la conversation : ni résumé, ni justification des choix, ni « où regarder ».

### Dosage — quatre cas, indexés sur la taille du LOT, que le plancher de profondeur relève

Tu lis les signaux et tu **décides** le cas ; la ligne `Challenge` du bandeau du
§ Récap avant effets de bord l'affiche, et la passe l'applique dans le même tour.
⛔ Le dosage n'arme **aucune** gate et n'ouvre aucun canal pour le corriger à la
volée : un autre dosage se demande **avant** l'invocation (§ Récap, « Coût
assumé »), et la lecture a posteriori de ce que tu as décidé est la fiche de
mesure (« Mesure », ci-dessous).

| Cas | Nb | Lentilles | Déclencheurs |
|---|---|---|---|
| **0** | 0 | — | lot de **1 ou 2** tickets, **aucun** signal du cas 2 — sous réserve du **plancher** ci-dessous |
| **1** | 1 | archi + sceptique **combinées** | lot de **3 à 5** tickets, aucun signal du cas 2 |
| **2** | 2 | archi séparée · sceptique séparée | **au moins un** : multi-sous-systèmes · changement de schéma / modèle de données · gate ou dépendance externe · code déjà retiré ressuscité |
| **3** | 3 | archi · sceptique · **découpage/séquencement** | lot de **≥ 6** tickets |

Le **nombre de tickets du lot** est déterministe (c'est l'argument de `/mature`) ;
les signaux sémantiques restent **ton** read. La 3ᵉ lentille attrape le mode
d'échec distinct : cadrage juste, **ordre** faux. Un lot de **≥ 6** tickets qui
porte **aussi** un signal du cas 2 relève du cas 3, qui l'emporte : il inclut les
deux lentilles du cas 2 et y ajoute la troisième — sans cette phrase, les deux
lignes seraient vraies en même temps et laisseraient l'orchestrateur choisir.
**En cas 0, aucun challenger n'est spawné, et aucune section `## Challenge` n'est
créée** — une section vide dirait qu'un challenge a eu lieu (même défaut que la
section d'escalade fabriquée à vide, `/sdd-run-ticket` Étape 6.6.5).

**Plancher de profondeur — le même prédicat que la garde de l'Étape 5.**

> **À profondeur ≥ 2 sauts, le cas 0 est interdit.** Le tableau ci-dessus rend
> son cas comme aujourd'hui, indexé sur la taille du lot ; le plancher le
> **relève à 1** s'il valait 0, et **ne fait rien sinon**.

`<PROFONDEUR>` se constate à l'Étape 1, jamais ici. Sur un **lot**, le plancher
est celui du **ticket le plus profond** : le dosage est une décision de lot, la
profondeur une propriété de ticket. Quand il s'applique, la ligne `Challenge` du
bandeau le nomme dans ses `signaux` (§ Récap avant effets de bord).

⛔ **Le plancher s'applique sans exception, et c'est le seul point où il se dit.**
Rien ne **ramène jamais** le dosage au cas 0 tant qu'il s'applique — pas même un
dosage demandé avant l'invocation —, parce que « le cas 0 est interdit » est un
**interdit**, pas un choix. Sans cette phrase, deux clauses vraies séparément
seraient fausses ensemble : un cas 0 éteindrait la garde D3 (aucun challenger,
donc personne à qui donner la spec du porteur) alors même que la ligne
`Challenge` du bandeau venait d'annoncer, dans ses `signaux`, que le plancher
s'applique.

⚠️ **C'est ce plancher qui crée le lecteur** de la ligne porteuse du template
figé (`steps/mature-challenge.md`). L'inverse n'est pas vrai : cette ligne n'ajoute **aucun** challenger,
elle enrichit celui qui existe — sans le plancher, une chaîne profonde tomberait
en cas 0 et n'aurait personne à qui donner la spec du porteur.

### Spawn, template figé du prompt challenger et arbitrage — dosage 1, 2 ou 3

**Pointeur — lecture conditionnelle.** Le corps de ce passage — le spawn des
challengers, le template figé de leur prompt, l'arbitrage de leurs objections —
vit dans `steps/mature-challenge.md`. ⛔ **Lis-le SEULEMENT si** le dosage décidé
ci-dessus vaut **1, 2 ou 3** (plancher de profondeur compris) ; en cas 0, aucun
challenger n'est spawné, saute ce passage et passe à la Mesure. Quand la condition
tient, lis-le **avant le rendu du bandeau** du § Récap avant effets de bord (lire
n'est pas une mutation) : résous son chemin, puis lis-le EN ENTIER avec l'outil
`Read` :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','mature-challenge.md'))"
```

⛔ Si tu ne peux pas lire ce fichier, **ARRÊTE-TOI et signale-le** — ne devine pas
ce qu'il contient, et ne saute pas le passage en silence.

### Mesure

SKILL-151 — la lecture a posteriori du dosage que ce § produit : **toi,
orchestrateur**, tu lances `challenges.mjs`, **depuis ton propre outil shell**,
jamais un sous-agent (même motif que l'écrivain de mesures de l'Étape 6.8 de
`/sdd-run-ticket` : lancée par un sous-agent, la commande mesurerait autre
chose, silencieusement).

```bash
CHALLENGES="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','review-log','challenges.mjs'))")"
node "$CHALLENGES" spawn --date "<DATE_DU_JOUR>" --repo "<RACINE_CIBLE>" --mode "<mode>" \
  --lot "<IDS_LOT>" --case "<CAS_DOSAGE>" --challengers "<CHALLENGERS_POSES>" \
  --lens "<LENTILLE>" --lens "<LENTILLE>" …
```

L'appel se place **juste après le spawn** des challengers — **y compris en cas
0**, où il n'y a aucun challenger à spawner mais où le dosage **a quand même
choisi zéro** : `--case 0 --challengers 0`, sans `--lens`. `--floor` accompagne
l'appel quand le plancher de profondeur a relevé le cas de 0 à 1 (ci-dessus).
Cette écriture n'est **pas** ancrée sur une ligne nommée du § Récap avant
effets de bord : elle se place **au spawn**, quel que soit ce que le bandeau
affiche ensuite.

Quand l'arbitrage des objections (`steps/mature-challenge.md`, « Arbitrage ») se **clôt** — chaque
objection a son issue écrite dans `## Challenge` — enregistre le rendement dans
une seconde fiche, **jamais en cas 0** (aucun arbitrage n'a eu lieu) :

```bash
node "$CHALLENGES" outcome --date "<DATE_DU_JOUR>" --lot "<IDS_LOT>" \
  --revised "<REVISEES>" --defended "<DEFENDUES>"
```

⛔ **Ne jamais commiter dans `~/sdd-metrics`** — même règle que l'écrivain de
l'Étape 6.8 de `/sdd-run-ticket`. Un no-op (`~/sdd-metrics` absent ou sans
`.git`, exit 0 sans chemin écrit) n'est **pas** une panne : son motif se
reporte dans ta réponse finale, la passe continue normalement. La lecture a
posteriori de ce que ces fiches accumulent se fait par
`node "$CHALLENGES" summary` — hors de ce skill, à la demande.

---

## Étape 6 — Poser le triplet

Le triplet se pose **par l'outil**, jamais par une édition à la main du
frontmatter, et la **date se passe explicitement** — le CLI n'invente jamais une
date (tu la connais par le contexte `currentDate` de la session) :

```bash
cd "<RACINE_CIBLE>" && node "$HOME/.claude/tools/backlog/backlog.mjs" mature "<TICKET-ID>" --model "<MODELE>" --effort "<EFFORT>" --review "<REVUE>" --date "<DATE_DU_JOUR>"
```

Un ticket du lot par appel **quand cet appel a lieu** (voir le régime ci-dessous),
et seulement après le **rendu du bandeau** du **§ Récap avant effets de bord**.
Les trois vocabulaires et la doctrine « quand choisir `deep` » vivent chez `/backlog` ;
l'échelle de choix du modèle, dans `rules/maturation.md`. Ce skill n'en pose pas de
seconde copie.

Avant d'appeler l'outil, **relis le § Portée que l'Étape 5 vient d'écrire** : s'il
satisfait le critère « doc-only » de `commands/backlog.md`, § Étape 1 (« Quand
choisir `none` ») — c'est là qu'il vit, pas ici —, **décide** `review none` : la
ligne `Triplet` du bandeau l'affiche, avec son motif (`review none — § Portée
doc-only : …`). Même régime que le dosage de l'Étape 5.5 : tu lis les signaux, tu
décides, le bandeau l'affiche, et aucune question n'en naît — une autre revue se
demande avant l'invocation. ⛔ Aucune copie du critère ici : ni les trois
conditions, ni l'exclusion — même interdiction que celle que cette étape
s'applique déjà pour « quand choisir `deep` ».

⚠️ **La décision `none` détermine `<REVUE>`, elle ne s'y ajoute pas.** La ligne
`Triplet` et l'appel `mature … --review "<REVUE>"` de ce même § Étape 6 partagent
le même trou `<REVUE>` : quand le critère doc-only tient, `<REVUE>` **vaut**
`none` — au même titre que les deux autres variantes de la même ligne (« aucun
appel », « STOP ») remplacent la valeur plutôt que de la compléter. `<REVUE>`
n'est jamais indéterminé : c'est soit la valeur déjà connue, soit `none` quand le
critère tient.

⚠️ **Un refus de `mature` sur un placeholder est une anomalie.** Si l'appel sort en
code 1 en nommant des sections encore au placeholder, l'Étape 5 n'a pas tenu son
exigence. Ce ticket **n'est pas maturé** dans cette passe : ⛔ aucune section n'est
rédigée à ce stade, après le challenge et le bandeau — elle échapperait aux
challengers et au bandeau. Les autres tickets du lot le sont normalement. Le compte rendu
de fin de passe (le bandeau, rendu avant toute mutation, ne peut pas l'annoncer) nomme
le ticket et les sections refusées, et la suite, pour un ticket non livré, est un
`/mature` relancé sur ce ticket. Même conduite pour une **re-maturation** d'une
spec livrée qui porterait
encore un placeholder : arrêt, et **sans relance** — elle retomberait sur le même
refus, puisque l'Étape 5 interdit de réécrire une spec livrée (convention
« spec livrée = compte rendu daté »). Le triplet de ce ticket ne peut pas être
changé en l'état, et le compte rendu le dit.

### Régime de re-maturation — indexé sur le STATUT, pas sur le triplet

La promotion de statut, dont le § Récap dit ce qu'elle vaut, n'est **pas** le
prédicat de ce régime. Le prédicat qui déclenche l'appel est le **statut** du
ticket, pas « le triplet a-t-il changé » — un ticket
remis en `maturing` par un `set` de correction explicite porte parfois déjà un
triplet, et un `maturing` d'origine peut aussi bien ne pas en porter.

| Statut | Ce que fait l'Étape 6 |
|---|---|
| `maturing` | **appeler `mature`** — c'est la maturation nominale, qu'un triplet préexiste ou non. La décision `none` est **prise** si le critère tient — c'est le cas nominal |
| `todo` · `wip` · `merged` · `shipped`, **et** triplet à changer | **appeler `mature`** — le triplet est de la donnée, on le corrige ; le statut, lui, ne bougera pas. La décision `none` est **prise** : l'appel a lieu, le triplet est de la donnée qu'on corrige |
| `todo` · `wip` · `merged` · `shipped`, **et** triplet identique | **ne pas appeler `mature`**, et le dire dans le récap — l'appel **réécrirait `matured`** à la date du jour, effaçant la date à laquelle le triplet a réellement été décidé. **Aucune décision** `none` : il n'y a pas d'appel `mature` à informer, et la ligne `Triplet` porte déjà sa variante « aucun appel » |
| `parked` · `wont` | **stopper** et le dire : l'outil refuse (`exec: interdit pour le statut « … »`), l'invariant `exec` n'admettant le triplet que sur `todo`/`wip`/`merged`, et optionnellement `shipped`. Ces deux statuts sont un **engagement**, pas une étape de cycle : un ticket parqué se dé-parque (`set status=maturing`) avant d'être maturé, il ne se mature pas en place. **Aucune décision** `none` : le régime est un STOP, la ligne `Triplet` porte déjà sa variante |

---

## Récap avant effets de bord

⚠️ **Cette section est une barrière, pas une conclusion.** Elle s'affiche **avant la première mutation, quelle qu'elle soit** — à une exception près, nommée plus bas : la remise à jour du régime 2 de l'Étape 1. Les
Étapes 4, 5, 5.5 et 6 y renvoient et **ne mutent rien** avant le **rendu du
bandeau** ci-dessous.

⚠️ **C'est le bandeau qui rend la barrière tenable.** Il **n'est pas
interrogatif** : n'attendant aucune réponse, il est **rendu avant les mutations
dans le même tour**, sans que tu rendes la main.

Elle énumère **les six mutations** que la suite produira :

1. la fermeture d'escalade — `escalations close`, qui grave un marqueur dans le
   corps d'une spec ;
2. l'ouverture du ticket du régime (d) — `new`, **toujours dans `$HOME/.claude`**,
   qui n'est « un autre dépôt » que si `<RACINE_CIBLE>` ne l'est pas déjà ;
3. l'ouverture du **ticket traitant** (§ Étape 4) — `new`, dans le dépôt de son
   livrable, quand l'arbitrage produit du travail plutôt qu'une simple fermeture ;
4. les écritures de **corps de spec** de l'Étape 5 (§ Portée, § Tests, § Vérification,
   les sections de diagnostic d'un `bug`, et la section `## Inventaire` quand
   `<PROFONDEUR>` vaut `2+`), et l'écriture de la section
   `## Challenge` de l'Étape 5.5 quand le dosage n'est pas le cas 0 ;
5. la pose du triplet — `mature`, quand l'Étape 6 l'appelle réellement (voir le
   régime de l'Étape 6) ;
6. la fiche de mesure du dosage (§ Étape 5.5, « Mesure ») — `challenges.mjs
   spawn`/`outcome`, écrite **hors du dépôt versionné par ce skill**
   (`~/sdd-metrics`, jamais commitée).

La ligne `Repo` — lue du champ `mode` de l'Étape 1 (`same-repo` / `cross-repo`) —
est le **seul** endroit où un changement de dépôt devient visible **avant** la
première mutation. Elle porte aussi la **fraîcheur** de `<RACINE_CIBLE>` contre `main`
(§ Étape 1, « Fraîcheur de la cible ») : `à jour avec main` (régime 1),
`resynchronisé (<n> commits rattrapés)` (régime 2, `<n>` étant le `behindMain` constaté
avant la remise à jour), ou `fraîcheur non constatée (<motif>)` (régime 4). Elle
informe, sans rien demander.

**Une seule exception à cette barrière : la remise à jour du régime 2 de l'Étape 1.**
« Rien ne mute avant le bandeau » vaut pour tout le lot, et cette remise à jour est la
**seule** chose qui le précède en mutant — elle l'a nécessairement précédé, puisque
le lot ne se lit qu'une fois la racine à jour. Elle fait réellement ceci : `/sync`
rebase le worktree de session sur `main` **et** fait un `pull origin main` dans le
checkout principal (`commands/sync.md`) — le réseau et le `main` partagé sont donc
touchés. Elle ne touche **aucun fichier du lot** de son propre fait — seul un conflit de
rebase peut y laisser des marqueurs, et c'est alors le régime 3 de l'Étape 1 qui s'applique
(worktree resté en rebase en cours) —, et n'est pas une septième mutation : la liste des
six ci-dessus n'en gagne pas, la remise à jour n'est pas une mutation du lot.

**Le bandeau — toujours rendu, jamais interrogatif.**

```
Maturation du lot :
  Repo       : <RACINE_CIBLE>   ← même dépôt que la session | ⚠️ CROSS-REPO
               à jour avec main | resynchronisé (<n> commits rattrapés) | fraîcheur non constatée (<motif>)
  Lot        : énuméré par l'utilisateur | proposé par le skill   ← comment il a été constitué
               <TICKET-ID> « … »   (maturing)
               … une ligne par id résolu — et ce lot affiché EST le lot : aucun id
                 ne s'y ajoute ensuite, quelle que soit la façon dont il a été constitué
  Profondeur : <TICKET-ID> → <PROFONDEUR> saut(s)
               chaîne porteuse de <TICKET-ID> : <CHEMIN_SPEC_PORTEUR> (saut 1) ← <CHEMIN_SPEC_PORTEUR> (saut 2)
               … une ligne par id du lot, et TOUS les sauts que la marche a parcourus —
                 jamais le seul saut 1, qui n'est pas ce qui fait passer de 1 à 2+ ; rien à 0 saut
  Escalades  : <TICKET-ID> · <TAG_ESCALADE> → ce que l'utilisateur a tranché
               traitée par : <TICKET_TRAITANT>   | traitée sur place : <LOCUS_AMENDEMENT>
               hors lot, signalées et NON traitées : …
  Ouverture  : <NOUVEL_ID> « <TITRE_TICKET> » dans <DEPOT_OUVERTURE>   (régime (d))
               <NOUVEL_ID_TRAITANT> « <TITRE_TICKET_TRAITANT> » dans <DEPOT_OUVERTURE>   (ticket traitant)
               … une ligne par ticket EFFECTIVEMENT ouvert pendant la passe — au plus une par
               origine ; les deux régimes peuvent coexister, chacun avec son propre id
  Specs      : <TICKET-ID> → sections réécrites : …
  Challenge  : cas <0|1|2|3> → <n> challenger(s) vierge(s)
               signaux : <ce que tu as lu — taille du lot, schéma, code ressuscité, gate externe…>
                         <+ plancher de profondeur, nommé quand il s'applique : cas relevé de 0 à 1>
  Triplet    : <TICKET-ID> → model <MODELE> · effort <EFFORT> · review <REVUE>
               | ⚠️ aucun appel — triplet déjà posé et inchangé
               | ⛔ STOP — statut <parked|wont> : engagement, pas maturable en l'état
               | review none — § Portée doc-only : <les fichiers qui la satisfont>
               (voir le régime de l'Étape 6)
  Étapes lues : <les fichiers d'étape effectivement lus, ou « aucune »>
               <fichier> non lu   ← sa condition tient et il n'a pas été lu
```

**La ligne `Étapes lues`** porte les fichiers d'étape que ce skill charge à la
demande — `steps/mature-challenge.md`, `steps/mature-inventaire.md`,
`steps/mature-ouverture.md` — et elle ne les remplit qu'avec ceux qui ont été
**lus**. Les trois conditions de lecture sont connues **avant** le rendu du
bandeau (le dosage y est affiché, la profondeur vient de l'Étape 1, les
arbitrages de l'Étape 3 le précèdent) et lire n'est pas une mutation :
l'orchestrateur lit chaque fichier dont la condition tient **avant** de rendre le
bandeau. Un fichier dont la condition tient et qui n'a pas été lu y figure
marqué `non lu`, **jamais omis** ; sans aucune condition remplie, la ligne dit
« aucune ». Cette ligne informe, sans rien demander.

Tu l'émets, puis tu **enchaînes dans le même tour** : ce bloc ne pose aucune
question, et un skill invoqué explicitement ne redemande pas l'autorisation qu'il
vient de recevoir.

**Le chemin nominal n'a aucune question**, et ce § n'en a pas d'autre : il n'a
plus de gate (SKILL-236). Le dosage de challenge (Étape 5.5) et la revue `none`
(Étape 6) sont des **décisions** du skill, affichées au bandeau et appliquées
dans le même tour, quel que soit le cas. Un dépôt qu'il aurait fallu deviner
n'arrive jamais jusqu'ici : l'id ambigu a fait échouer `resolve` à l'Étape 1,
avant toute mutation. Le bandeau est rendu, **aucune question n'est posée**, et
la passe enchaîne dans le même tour. Les marqueurs `⚠️`
et `⛔` du bandeau informent, aucun n'appelle de réponse : le régime qu'une
variante de la ligne `Triplet` affiche est celui de l'Étape 6, pas une question.

⚠️ **Coût assumé.** Le dosage cesse d'être overridable à la volée **dans tous les
cas**, et la revue `none` de même : demander un challenge, un autre dosage ou une
autre revue devient un geste **avant** l'invocation, pas une réponse à une
question. C'est le prix du chemin nominal sans question, et il est écrit ici pour
qu'il ne se re-litige pas au premier agacement. Le dosage décidé se lit a
posteriori par `challenges.mjs summary` (§ Étape 5.5, « Mesure ») ; la revue
décidée, dans le `exec.review` du ticket, que pose l'appel `mature` de l'Étape 6.

⛔ **Ce skill ne commite pas** — et les dépôts à commiter se **dérivent**, jamais
une liste fermée à un nombre fixe : chaque `<DEPOT_OUVERTURE>` réellement utilisé
par une ligne `Ouverture` du récap ci-dessus en est un, en plus de `<RACINE_CIBLE>` :

- **`<RACINE_CIBLE>`** — où atterrissent TOUTES les mutations du lot : les corps
  de spec de l'Étape 5, la section `## Challenge` de l'Étape 5.5, le marqueur
  `escalations close` de l'Étape 4, la pose du triplet (`mature`, Étape 6),
  `backlog.json` et la vue `specs/backlog.md`. `<RACINE_CIBLE>` n'est **pas**
  forcément le dépôt de la session — c'est la ligne `Repo` du récap ci-dessus qui
  le dit ;
- **chaque `<DEPOT_OUVERTURE>` distinct de `<RACINE_CIBLE>`** — sa valeur pour
  chaque origine est celle du § Substitutions, pas redite ici ; elle peut être un
  **troisième** dépôt, distinct à la fois de `<RACINE_CIBLE>` et de
  `$HOME/.claude`. `new` y a écrit les mêmes trois artefacts (la spec,
  `backlog.json`, `specs/backlog.md`).

⚠️ **`mature` ne promeut que depuis `maturing`.** Un ticket re-maturé — le cas d'une
escalade refermée sur un ticket déjà `merged` — **garde son statut** : ne l'annonce
pas comme prêt à coder, `/sdd-run-ticket` le refuserait. Seuls les tickets qui
étaient `maturing` en ressortent en `todo`, et ceux-là sont l'entrée de
`/sdd-run-ticket <TICKET-ID>`, dont ce skill est la prémisse.

---

## Référence hors du skill

Les motifs des règles de ce skill vivent dans `$HOME/.claude/docs/mature.md` : ceux de la
sonde d'origine et de profondeur, de l'Étape 4 et du récap avant effets de bord. Il n'est
jamais nécessaire au déroulé d'une passe de maturation.
