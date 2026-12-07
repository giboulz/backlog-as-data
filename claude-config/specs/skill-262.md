---
id: SKILL-262
title: suivi : un ticket à maturer avant placement ne se range plus sous « hors vagues »
type: ticket
status: shipped
priority: should
kind: feature
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-11-25
---

# SKILL-262

## Problème

Dès qu'on ajoute des tickets à un plan de `/suivi`, ils atterrissent « hors
vagues ». Demande de l'utilisateur, le 2026-11-23 : « pour moi hors vagues, ça
veut dire pas à faire. Je comprends que certains tickets demandent une maturation
avant d'être placés, mais le hors vague me gêne. »

**D'où vient le comportement.** L'absorption des tickets nés (`commands/suivi.md`,
§ Étape 3ter, posée par SKILL-144, D3) range un ticket dont le § Portée n'est pas
rédigé — cas 1 de sa table — dans la clé `horsVagues` du plan, avec une alerte en
chaîne « <ID> : à maturer avant placement ». Or un ticket qui vient de naître est
presque toujours `maturing`, sans § Portée : le cas 1 est le cas nominal, pas
l'exception.

**Cas concret.** Plan « revue du workflow SDD — prose vers le code »
(`$HOME/.claude/.claude/suivi/`), mises à jour des 2026-11-20 et 2026-11-23 :
douze tickets signalés au plan (SKILL-250 à SKILL-261), douze rangés « hors
vagues ». Deux (SKILL-250, SKILL-251) ont depuis reçu une voie (V3-i) ; dix
restent hors vagues, chacun avec son alerte (constat du 2026-11-23 :
`node -e "const p=require('./.claude/suivi/revue-du-workflow-sdd-prose-vers-le-code.json');console.log(p.horsVagues)"`
depuis `$HOME/.claude`). Tous sont des tickets que l'utilisateur veut faire ;
neuf sortent d'une passe `/reflect` et sont le travail à venir du plan. La page
les affiche sous le titre « Hors vagues », à côté du compteur des tickets livrés
« dans les vagues », et l'état du plan dit « aucune voie libre ».

**Ce qui se mélange.** La même clé et la même section portent deux populations
que rien ne distingue à la lecture :

- les tickets que l'`init` ou un `--replan` a jugés **hors du découpage** — on
  les connaît, on ne les planifie pas ici ;
- les tickets **à faire**, qui attendent seulement leur maturation pour recevoir
  une voie.

La seule marque de la seconde population est une alerte en chaîne, que la page
replie en bas sous « Règles du plan » : elle ne se voit pas là où le ticket est
listé.

**Effet attendu.** Un ticket rattaché au plan et pas encore plaçable se lit comme
« à faire, à maturer d'abord », jamais comme « pas à faire ». « Hors vagues »
garde un seul sens. Le nom, l'emplacement sur la page et la forme dans le plan
sont à décider à la maturation.

**À constater à la maturation, non tranché à l'ouverture :**

- la page a déjà une section « En attente » (« nés depuis un point précédent,
  rattachés au sujet — pas encore placés ») : un ticket la quitte aujourd'hui dès
  que le patch du cas 1 l'écrit dans `horsVagues`. Est-ce le domicile cherché, ou
  faut-il un état distinct « à maturer » ?
- ce que devient le retour du ticket parmi les candidats une fois son § Portée
  rédigé (§ Étape 3ter, point 1, seconde source), qui repose aujourd'hui sur la
  paire `horsVagues` + alerte ;
- les lecteurs de `horsVagues` et du libellé « à maturer avant placement » :
  `commands/suivi.md`, `tools/suivi/render.mjs`, `tools/suivi/page.html`,
  `rules/page-plan-suivi.md`, les tests `suivi-*`, et les specs qui ont posé la
  règle (SKILL-144, puis SKILL-163 et SKILL-214 qui la citent) ;
- les plans déjà écrits qui portent des tickets de la seconde population :
  migration, ou lecture tolérante de l'ancienne forme.

## Décision

**D1 — Une clé de plan dédiée, `aMaturer`.** Le plan gagne une clé facultative
`aMaturer` : un tableau ordonné de chaînes, chacune l'**id nu** d'un ticket
(`"SKILL-252"`, rien d'autre — pas de texte libre, contrairement à `horsVagues`).
Elle porte les tickets **rattachés au plan et à faire**, que l'absorption n'a pas
pu placer faute de § Portée rédigé. `horsVagues` ne porte plus que la première
population — ce que l'`init` ou un `--replan` a jugé hors du découpage. Absente =
vide, sans migration. Un id a **un seul domicile** dans le plan : une voie,
`horsVagues` ou `aMaturer`.

Pourquoi une clé de plan et pas la section « En attente » (`enAttente`) :
`enAttente` est de l'**état reporté** par la page (un ticket y entre au rendu, en
sort dès qu'il est au plan), et chaque `/suivi` replace d'office ce qu'il contient
— il dit « pas encore absorbé ». « À maturer avant placement » est un **jugement
écrit** de l'absorption (« il est au plan, il attend sa maturation ») : il vit
dans le plan, comme `horsVagues`, survit à la perte d'une page et se diffe dans
les mouvements. Un ticket de `aMaturer` est au plan : `idsDuPlan` le compte, il
ne revient donc ni en attente ni « à juger ».

Le nom `aMaturer` existe déjà, dans un autre sens, dans `tools/sdd/preflight.mjs`
(champ du JSON de `preflight lot`) et `commands/sdd-run-lot.md` (constat :
`git grep -n aMaturer -- tools/sdd commands`) : deux outils distincts, sans
lecteur commun ; la clé de plan garde ce nom.

**D2 — Le cas 1 de l'absorption range en `aMaturer`, sans alerte.** Le cas 1 de la
table de l'Étape 3ter (`commands/suivi.md`) devient : `aMaturer`, aucune entrée
`alertes` ; la rangée garde un id d'exemple (« `aMaturer` (ex. ANALYTICS-13) »).
La ligne du fil devient `ANALYTICS-13 → aMaturer`. L'alerte « <ID> : à maturer
avant placement » n'est plus jamais écrite.

**D3 — Retour parmi les candidats, et sorties de `aMaturer`.** La seconde source de
candidats (Étape 3ter, point 1) devient : les entrées de `aMaturer` dont la spec a
**désormais** un § Portée rédigé (même critère unique, point 3) **et** dont le
statut n'est ni `wont` ni `parked`. Placée (cas 2 à 4), l'entrée est retirée de
`aMaturer`. En cas 5 (disjonction cassée), elle **reste** dans `aMaturer`, avec la
ligne « pas de patch, --replan proposé » — sa pastille dit alors `todo` (limite
assumée : la page ne dit pas « --replan »). Deux autres sorties :

- une entrée dont le statut est `wont` est **retirée** de `aMaturer` par
  l'absorption, avec sa ligne au fil (`SKILL-255 → retiré de aMaturer (wont)`) ;
  une entrée `parked` reste, affichée avec sa pastille, jamais placée, jamais
  comptée ;
- un `--replan` (Étape 3bis) peut placer une entrée de `aMaturer` dans une voie,
  ou la ranger en `horsVagues` : il la retire alors de `aMaturer` dans le même
  geste (l'outil refuse sinon le plan, D1).

**D4 — Les plans déjà écrits : conversion au premier `/suivi`, par l'absorption.**
L'**ancienne forme** est une entrée de `horsVagues` égale à un id nu `X`, **et** une
alerte dont le texte commence par `X : à maturer avant placement` — alerte en
chaîne, **ou** objet (son `texte`), forme qu'un `--replan` a pu lui donner. À
l'Étape 3ter, chaque entrée de l'ancienne forme est candidate comme une entrée de
`aMaturer` (mêmes exclusions de statut) : § Portée rédigé → placée selon la table
(son entrée `horsVagues` et son alerte retirées) ; sinon, ou en cas 5, ou
`parked` → **convertie** : retirée de `horsVagues`, son alerte retirée
d'`alertes`, l'id ajouté en queue de `aMaturer` ; `wont` → entrée et alerte
retirées. La conversion est un placement : elle ouvre le brouillon à elle seule
(point 4), et elle a sa ligne au fil (`SKILL-252 → aMaturer (ancienne forme
convertie)`). Aucun code de migration dans `render.mjs` : un plan non encore
converti se rend comme aujourd'hui (ses entrées sous « Hors vagues », son alerte
sous « Règles du plan ») jusqu'à sa première mise à jour, qui joue toujours
l'Étape 3ter. Le geste reste dans la prose de l'agent : il ne se joue qu'une fois
par plan, et un seul plan réel le porte (§ Problème).

**D5 — La page.** Une section **« À maturer avant placement »** — sous-titre
« rattachés au sujet — pas encore dans une voie » — entre « En attente » et
« Hors vagues » : une pastille par ticket, avec son statut et son lien de spec,
la forme des pastilles de « Hors vagues ». Vide → non rendue. Le grand compteur
gagne la part `à maturer avant placement : N`, entre la part `hors vagues` et
`en attente` — N compte les entrées ni livrées, ni `wont`, ni `parked`. Le libellé
long évite la collision avec le statut `maturing`, que la page libelle déjà
« à maturer » (`LIBELLE_STATUT` de `tools/suivi/page.html`) dans la part
`hors vagues`.

**D6 — Un plan qui a des tickets à maturer n'est pas terminé** (tranché par
l'utilisateur, 2026-11-25, challenge 1). `termine` vaut : au moins une voie,
toutes `✔`, **et** aucune entrée de `aMaturer` comptée (D5) — sans états
(`sansEtats`), toute entrée de `aMaturer` compte. Par effet : la ligne d'état ne
dit pas « plan terminé », le mot d'état reste « actif », l'index ne grise pas le
plan, et `fermer` le **refuse** en nommant les entrées qui le retiennent
(`plan non terminé : N à maturer avant placement : <ids>`). Un tel plan ne se
ferme qu'une fois ces tickets placés, ou sortis par un `--replan`.

## Portée

Dépôt : `claude-config` (`$HOME/.claude`). Lecteurs de `horsVagues` et du libellé
recensés par `git grep -n -E "horsVagues|hors vagues|Hors vagues|à maturer avant placement" -- . ':!specs/backlog.md'`
(constat du 2026-11-23, à rejouer au codage) ; aucun ticket `todo`/`wip` ne cite
ces noms (constat : la même commande bornée aux specs listées par
`node -e "const b=require('./backlog.json');for(const t of b.tickets)if(['todo','wip'].includes(t.status))console.log(t.file)"`).
SKILL-154 (`maturing`, hors engagement) touche aussi `render.mjs` : signalé pour
l'ordre de lancement, pas un `blockedBy`.

### 1. `tools/suivi/render.mjs`

- `CLES_PLAN` : ajouter `aMaturer`.
- Validation du plan (le lecteur qui refuse en nommant la clé ou l'id fautif) :
  `aMaturer`, présent, est un tableau dont chaque entrée est une chaîne **égale à
  un id** (`MOTIF_ID` ancré au début et à la fin) ; toute autre forme — chaîne
  vide, id suivi de texte, non-chaîne, non-tableau — fait échouer l'outil en
  nommant `aMaturer`. Un id de `aMaturer` présent aussi dans une voie, cité dans
  `horsVagues`, ou deux fois dans `aMaturer`, fait échouer l'outil en nommant
  l'id (D1, domicile unique).
- `idsDuPlan` : ajoute les ids de `aMaturer` (commentaire de tête mis à jour).
  Effets, chacun voulu : `majEnAttente` sort de `enAttente` un ticket de
  `aMaturer` ; `--escalade` l'accepte comme ticket du plan ; `transitions` rapporte
  ses changements de statut (ligne « Depuis le dernier point ») ; `ticketsNes`
  rattache au plan les tickets nés d'un commit dont le sujet le cite.
- `deriverEtat` : rend `aMaturer` enrichi `[{ id, statut, titre, fichier }]`, lu
  par la même fonction `lire` que `horsVagues` ; `[]` si la clé est absente ;
  `statut`/`titre`/`fichier` à `null` sans états. `termine` suit D6.
- `fermer` : le message de refus nomme les entrées de `aMaturer` qui retiennent un
  plan dont toutes les voies sont `✔` (D6).
- Les données de la page (là où `horsVagues: etat.horsVagues` est passé au
  gabarit) : passer `aMaturer`.
- `mouvements` : `à maturer : + <ids>` / `à maturer : − <ids>`, juste après les
  lignes `hors vagues` et avant `gestes humains` ; le commentaire de tête de la
  fonction (sa liste ordonnée, point 3) mis à jour.
- Le `--rapport` n'est pas étendu : l'Étape 3ter lit `aMaturer` dans le fichier de
  plan, comme elle y lit déjà `horsVagues` et `alertes` (amendement E1 de
  SKILL-144).

### 2. `tools/suivi/page.html`

- Section « À maturer avant placement » (D5), entre « En attente » et « Hors
  vagues » ; le commentaire d'ordre des sections du bas mis à jour.
- `statut` (table des statuts par id) : alimentée aussi par `aMaturer`, comme par
  `horsVagues`.
- Grand compteur : part `à maturer avant placement : N` (D5).

### 3. `commands/suivi.md`

- Étape 3ter : point 1 (seconde source, D3, plus l'ancienne forme de D4), phrase
  « Un ticket déjà au plan », rangée 1 de la table (D2), paragraphe de retrait
  après la table (D3, sorties `wont`/`parked`), point 4 (la conversion ouvre le
  brouillon ; la phrase « sauf l'alerte « à maturer avant placement » du cas 1,
  qui reste une chaîne » est retirée), exemple de sortie
  (`ANALYTICS-13 → aMaturer`), et la conversion de D4.
- Étape 3bis : la phrase de D3 sur `--replan`.
- Étape 3quinquies (`--fermer`) : le refus de D6.
- Gabarit du plan : `"aMaturer": ["ANALYTICS-13"]` dans l'exemple, et un paragraphe
  qui en dit la forme (id nu, domicile unique), le sens (D1) et l'absence de
  migration.
- Le paragraphe des alertes : la phrase « « à maturer avant placement » d'un
  ticket hors vagues (Étape 3ter, cas 1) compris » est **retirée**.
- Gabarit du rendu : compteur d'exemple et ordre du bas (… **En attente**,
  **À maturer avant placement**, **Hors vagues** …) ; la vue d'exemple garde ce
  que le groupe A19 bis exige d'elle ; le mot d'état « terminé » dit D6.
- Régimes : la rangée « candidat dont la spec n'a pas de § Portée rédigé » dit
  `aMaturer`.

### 4. `rules/page-plan-suivi.md`

P7 : le reste du sujet sous le compteur gagne `à maturer avant placement : N`, et
un plan qui a des tickets à maturer avant placement n'est pas « terminé » (D6).
P10 : l'ordre du bas devient gestes humains → gestes faits → en attente → à
maturer avant placement → hors vagues → règles. Le plafond `PLAFOND_RULES` de
`__tests__/skill-size-ceiling-coherence.test.js` peut être **rehaussé**, après
re-mesure par l'instrument du dépôt (`npx vitest run skill-size-ceiling`) APRÈS
rédaction définitive, sans marge, avec son bloc de commentaire daté sur le modèle
des précédents (permission écrite de cette spec, pas une escalade).

### 5. Bandeaux de supersession (convention, `commands/mature.md` § Étape 5)

Une ligne en tête de `## Décision` de `specs/skill-144.md` (cas 1 de D3 et seconde
source de D1, supersédés par SKILL-262), et une en tête de la sous-section
`### 6. commands/suivi.md` du § Portée de `specs/skill-214.md` — elle porte les
deux clauses supersédées, « L'alerte « à maturer avant placement » de l'Étape 3ter
reste une chaîne » et l'ordre du bas (constat :
`grep -n -E "reste une chaîne|en attente → hors vagues|^### " specs/skill-214.md`).
`specs/skill-163.md` cite la règle sans la décider : pas de bandeau.

### 6. Tests (voir § Tests)

Dans `__tests__/suivi-render-coherence.test.js` et
`__tests__/suivi-shape-coherence.test.js`, fichiers existants : les groupes neufs
prennent le prochain identifiant libre constaté au codage.

## Hors-scope

- Les maquettes et comptes rendus de revue (`docs/maquettes/page-plan-suivi/**`,
  `docs/revues/page-plan-suivi-2026-10-30/**`) : comptes rendus datés, aucun test ne
  les lit (constat : `git grep -n "docs/maquettes\|source.html" -- __tests__`). La
  maquette que `rules/page-plan-suivi.md` désigne comme référence n'aura pas la
  section « À maturer avant placement » : elle reste la référence de la forme, et
  pour l'ordre des sections du bas c'est P10, amendé, qui fait foi.
- La conversion des plans réels (`.claude/suivi/*.json` du checkout principal, dont
  les dix entrées de l'ancienne forme du plan « revue du workflow SDD ») : elle se
  fait au premier `/suivi` qui suit la livraison (D4), pas par ce ticket — qui ne
  touche à aucun plan réel.
- L'`init` (Étape 2) : il continue de placer des tickets `maturing` dans des voies
  (« maturer toute la vague avant les runs ») — il découpe tout le sujet d'un coup ;
  l'absorption, elle, n'a que le § Portée pour juger la disjonction, d'où
  `aMaturer`, qui ne s'écrit qu'à l'absorption.
- `--ecarter` : inchangé, il n'agit que sur `enAttente` ; sortir une entrée de
  `aMaturer` sans la placer passe par un `--replan` (D3).
- La ligne d'état hors du cas « plan terminé » de D6 : inchangée.

## Tests

`__tests__/suivi-render-coherence.test.js` — chaque cas avec sa mutation-témoin :

1. `idsDuPlan` : rend les ids de `aMaturer` en plus des voies et de `horsVagues`.
   *Mutation : retirer la boucle sur `aMaturer` → rouge.*
2. `majEnAttente(precedente, { idsPlan: idsDuPlan(plan) })` : un ticket en attente
   présent dans `aMaturer` en sort. *Même mutation → rouge.*
3. `transitions` : un `maturing → todo` d'une entrée de `aMaturer` est rapporté ;
   `ticketsNes` : un ticket né d'un commit dont le sujet cite une entrée de
   `aMaturer` est rattaché. *Même mutation → rouge.*
4. `--escalade <id>` sur un id de `aMaturer` : accepté (pas de « ticket inconnu du
   plan »). *Même mutation → rouge.*
5. Validation : `aMaturer: ["NAV-60"]` passe sans avertissement de clé inconnue ;
   `"NAV-60"`, `[12]`, `[""]` et `["NAV-60 (urgent)"]` échouent, message nommant
   `aMaturer`. *Mutations : retirer `aMaturer` de `CLES_PLAN` → rouge
   (avertissement) ; ne pas ancrer le motif → rouge (le cas avec texte passe).*
6. Domicile unique : un id à la fois dans `aMaturer` et dans une voie, cité dans
   `horsVagues`, ou deux fois dans `aMaturer` → échec nommant l'id ; trois ids
   distincts répartis → valide. *Mutation : retirer le contrôle → rouge.*
7. `deriverEtat` : `aMaturer` enrichi `{ id, statut, titre, fichier }` lu dans le
   backlog ; `null`s sans backlog ; `[]` sans la clé. *Mutation : rendre les chaînes
   brutes → rouge.*
8. `deriverEtat`, `termine` (D6) : toutes voies `✔` et `aMaturer` vide → `true` ;
   une entrée `maturing` ou `todo` → `false` ; une seule entrée `wont`, `parked`
   ou livrée → `true` ; sans états, une entrée → `false`. *Mutation : `termine`
   sur les seules voies → rouge.*
9. `fermer` : un plan aux voies toutes `✔` avec une entrée `maturing` dans
   `aMaturer` est refusé, message portant `à maturer avant placement` et l'id ; rien
   n'est déplacé dans `_termines/`. *Même mutation → rouge.*
10. `mouvements` : un id ajouté à `aMaturer` → `à maturer : + NAV-60` ; retiré →
    `à maturer : − NAV-60` ; quand `horsVagues`, `aMaturer` et `gestesHumains`
    bougent ensemble, l'ordre est `hors vagues`, `à maturer`, `gestes humains`.
    *Mutations : ne pas différ `aMaturer` → rouge ; ligne ajoutée en fin de liste
    → rouge.*
11. Données de la page : le rendu passe `aMaturer` enrichi au gabarit. *Mutation :
    ne pas le passer → rouge.*
12. Page : la section « À maturer avant placement » est rendue avec une pastille
    par entrée, statut lu par la table `statut` ; absente quand `aMaturer` est
    vide. *Mutations : supprimer la section → rouge ; ne pas alimenter `statut`
    depuis `aMaturer` → rouge.*
13. Page, ordre du bas : le test existant « ordre du bas : gestes → gestes faits →
    en attente → hors vagues → règles » est **réécrit** avec « À maturer avant
    placement » entre « En attente » et « Hors vagues ». *Mutation : permuter les
    deux → rouge.*
14. Page, compteur : `à maturer avant placement : 2` pour deux entrées `maturing`
    / `todo` ; une entrée livrée, `wont` ou `parked` n'est pas comptée ; pas de
    part sans entrée comptée. *Mutations : retirer la part → rouge ; compter les
    `wont` → rouge.*
15. Le test existant qui contrôle P7/P10 de `rules/page-plan-suivi.md` (« amende P1
    (« à faire ») et l'ordre du bas de P10 ») attend `en attente → à maturer avant
    placement → hors vagues`.

`__tests__/suivi-shape-coherence.test.js` :

16. S20, rangée du cas 1 : motifs `/§ Portée non rédigé/` et `/aMaturer/` ; la
    rangée ne contient plus `/à maturer avant placement/`. *Mutation : remettre
    `horsVagues` dans la rangée 1 → rouge.*
17. Le test « l'alerte d'exemple du cas 1 porte l'id que la sortie range en
    horsVagues » est **réécrit** : l'id d'exemple de la rangée 1, lu dans
    `(ex. <ID>)`, a exactement une ligne de sortie, qui porte `aMaturer`.
    *Mutation : sortie `→ horsVagues` → rouge.*
18. La liste des clés du gabarit du plan contient `aMaturer`.
19. Étape 3ter : la conversion de l'ancienne forme (D4) est écrite — motifs
    `ancienne forme`, `horsVagues`, `à maturer avant placement`, `aMaturer`, et la
    forme objet (`texte`). *Mutation : retirer le paragraphe → rouge.*
20. Étape 3ter : les sorties `wont` / `parked` de D3 sont écrites. *Mutation :
    retirer la phrase → rouge.*
21. Régimes : la rangée « candidat dont la spec n'a pas de § Portée rédigé » porte
    `aMaturer`.

Restent verts sans retouche : les tests `horsVagues` de `deriverEtat`, `mouvements`
(`hors vagues : + NAV-60`), du brouillon et de la promotion (ils écrivent
`horsVagues` pour un ticket hors découpage, ce qui reste valide), et ceux de
`termine` / `fermer` dont les plans n'ont pas de `aMaturer`. Invalidés et réécrits :
les cas 13, 15, 16 et 17 ci-dessus.

## Vérification

> Amendé le 2026-11-25 — E1 (finding 3) : la Vérification 3 admet aussi, hors de l'Étape 3ter, la part du compteur `à maturer avant placement : N` (D5 : `tools/suivi/page.html`, `rules/page-plan-suivi.md` P7, compteur d'exemple du gabarit du rendu de `commands/suivi.md`), la phrase de P7 et l'ordre du bas de P10 (§ Portée 4) ; tout autre site du libellé reste un écart.

1. Dans le worktree, `npm install` préalable (règle de `CLAUDE.md`), puis la suite
   complète : `npm test` — vert, sans pipe sur la commande décisive.
2. `npx vitest run skill-size-ceiling` — vert (plafond `rules/` re-mesuré si rehaussé).
3. `git grep -n "à maturer avant placement" -- commands tools rules` ne rend, dans
   `commands/suivi.md`, que des lignes de l'Étape 3ter (seconde source et
   conversion de l'ancienne forme, D4) ; dans `tools/`, `rules/` et le reste de
   `commands/suivi.md`, le libellé n'apparaît que sous sa forme de section
   « À maturer avant placement » (D5) ou du refus de `fermer` (D6).
4. Geste humain, après livraison : au premier `/suivi` du plan « revue du workflow
   SDD — prose vers le code », les entrées de l'ancienne forme passent sous
   « À maturer avant placement » et leurs alertes disparaissent de « Règles du
   plan ».

## Challenge

Dosage : cas 2 (changement de modèle de données), deux challengers vierges —
archi, sceptique. Objections fusionnées et numérotées par l'orchestrateur.

1. Un plan aux voies toutes `✔` mais avec des entrées `aMaturer` se disait
   « terminé », et `fermer` l'archivait (archi, sceptique). → **révisé** (D6) :
   pas terminé, `fermer` refuse — **tranchée par l'utilisateur** (option a).
2. « à maturer » désignait à la fois le statut `maturing` et la nouvelle section
   dans le compteur (sceptique). → **révisé** (D5) : « À maturer avant
   placement » — préco non contestée.
3. Une entrée `todo` en cas 5 reste sous un titre qui la dit à maturer (archi,
   sceptique). → **révisé** (D3, D5) : sous-titre « pas encore dans une voie »,
   limite assumée — préco non contestée.
4. Aucune sortie pour une entrée `wont` / `parked` (archi, sceptique). →
   **révisé** (D3) : `wont` retiré, `parked` gardé non compté, jamais placé —
   préco non contestée.
5. Effets de `idsDuPlan` sur `transitions` et `ticketsNes` non nommés ni testés
   (archi). → **révisé** (§ Portée 1, Tests 3-4) — préco non contestée.
6. La validation acceptait toute chaîne, contre « id nu » (archi, sceptique). →
   **révisé** (§ Portée 1, Test 5) — préco non contestée.
7. Aucune garde de domicile unique (archi, sceptique). → **révisé** (D1, § Portée
   1, Test 6) — préco non contestée.
8. L'ancienne forme ne reconnaissait que l'alerte en chaîne (sceptique). →
   **révisé** (D4, Test 19) — préco non contestée.
9. La conversion reste en prose, sans code ni test de comportement (archi). →
   **défendu** : geste unique par plan, un seul plan réel, constaté par la
   Vérification 4 — préco non contestée.
10. La rangée 1 sans id rendait le test réécrit inapplicable (sceptique). →
    **révisé** (D2, Test 17) — préco non contestée.
11. Deux critères pour le libellé ancien : Portée « réduit » contre Vérification 3
    (archi, sceptique). → **révisé** (§ Portée 3 : retiré ; Vérification 3
    reformulée) — préco non contestée.
12. Clause « reste une chaîne » de `specs/skill-214.md` sans bandeau ; commande de
    constat insuffisante (sceptique). → **révisé** (§ Portée 5) — préco non
    contestée.
13. Collision du nom `aMaturer` avec `preflight` (sceptique). → **défendu** (D1) :
    outils distincts, constat cité — préco non contestée.
14. Page : table `statut`, exclusion des livrés / `wont`, passage des données non
    testés (sceptique). → **révisé** (Tests 11, 12, 14) — préco non contestée.
15. Place de la ligne `à maturer` dans `mouvements` et commentaire de tête non
    couverts (sceptique). → **révisé** (§ Portée 1, Test 10) — préco non contestée.
16. La maquette de référence contredira P10 (sceptique). → **défendu**
    (§ Hors-scope) : référence de forme, P10 fait foi pour l'ordre — préco non
    contestée.
17. `init` et absorption donnent deux domiciles à des tickets de même état
    (sceptique). → **défendu** (§ Hors-scope) : l'`init` découpe tout le sujet,
    l'absorption n'a que le § Portée — préco non contestée.
18. § Problème « douze » contre § Hors-scope « dix » (archi). → **révisé**
    (§ Problème) — préco non contestée.
19. SKILL-154 touche la même zone sans ordre fixé (archi). → **défendu** :
    `maturing`, pas un engagement ; signalé au § Portée — préco non contestée.

## Escalades (D10)

### E1 (finding 3) — la Vérification 3 contredit les formes que D5 et le § Portée 4 imposent
→ Traitée sur place (2026-11-25).

- **Finding** : n° 3 du registre de la gate (`deep`, 3 relecteurs), disposé
  `escaladé — E1`.
- **Ce que la gate a trouvé** : la Vérification 3 n'admet le libellé « à maturer
  avant placement », hors de l'Étape 3ter, que sous la forme de section
  « À maturer avant placement » (D5) ou dans le refus de `fermer` (D6). Or la
  même spec impose trois formes en minuscules : la part du compteur
  `à maturer avant placement : N` (D5, § Portée 2 et 3, Test 14 —
  `tools/suivi/page.html:743`, `rules/page-plan-suivi.md:51`, ligne de compteur
  d'exemple du gabarit du rendu de `commands/suivi.md`), la phrase de P7
  (§ Portée 4 — `rules/page-plan-suivi.md:54`) et l'ordre du bas de P10
  (§ Portée 4, Test 15 — `rules/page-plan-suivi.md:100`). Rejouer
  `git grep -n "à maturer avant placement" -- commands tools rules` rend ces
  lignes : la vérification se lit rouge sur un livrable conforme au § Portée.
- **Pourquoi l'implémenteur ne pouvait pas le corriger** : aucune implémentation
  ne satisfait à la fois D5 / § Portée 4 et la Vérification 3 ; rendre la grep
  verte supprimerait des formes que la spec prescrit, ou réécrirait la clause de
  Vérification — une décision sur le *quoi*, hors de son autorité.
- **Issues possibles, non tranchées** : (a) amender la Vérification 3 pour
  admettre la part du compteur et les formes de P7 et P10 (le livrable reste
  inchangé) ; (b) changer les formes prescrites (libellé du compteur, de P7, de
  P10) pour qu'elles échappent à la grep — touche D5, le § Portée 4 et les
  Tests 14 et 15 ; (c) retirer la Vérification 3, les Tests 16 à 21 gardant déjà
  la place du libellé dans `commands/suivi.md`.
- **Diagnostic de méthode** : contrôle **4** (relire ses propres clauses les unes
  contre les autres) — la Vérification 3 a été réécrite à l'arbitrage du
  challenge (objection 11) sans être relue contre D5 et le § Portée 4 révisés
  dans la même passe.
- **Arbitrage** (tranché par l'utilisateur, 2026-11-25) : issue (a) — la
  Vérification 3 est amendée par un bandeau en tête de § Vérification, qui admet
  la part du compteur et les formes de P7 et P10 ; le livrable ne change pas.
