---
id: SKILL-101
title: Defauts du premier run de mature : dosage, spawn, gabarit de recap, Etape 6
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-03
---

# SKILL-101 — `/mature` : ce que son premier run réel a révélé

## Problème

**Quatre défauts de `commands/mature.md`, tous constatés le 2026-09-02**, lors de
la première invocation réelle du skill — `/mature SKILL-98 SKILL-99`, sur les
escalades que sa propre livraison avait produites.

Les **deux premiers** sont des escalades **E1** de [SKILL-99](skill-99.md),
arbitrées ce jour-là ; ils portent sur `## Étape 5.5 — Challenge (dosage puis
spawn)`. Les **deux derniers** ont été observés en exécutant le skill, sans passer
par la gate — ils portent sur le § Récap et sur l'Étape 6. Les quatre sont réunis
ici parce qu'ils touchent le **même fichier** et la même famille de régime (ce que
le skill fait d'un lot déjà maturé, et ce qu'il annonce avant de muter) : les
scinder paierait deux cycles SDD pour des paragraphes de prose.

**(1) La table de dosage ne couvre pas son domaine**
([`specs/skill-99.md`](skill-99.md) § Escalades, `E1 (finding 5)`). Cas 0 =
« 1 ou 2 » · cas 1 = « 3 ou 4 » · cas 3 = « cas 2 **ET** ≥ 6 ». Un lot de **5
tickets ou plus sans signal sémantique du cas 2** ne tombe dans aucune ligne :
l'orchestrateur doit remplir « Challenge : cas <0|1|2|3> » du récap et la table ne
lui répond pas. Diagnostic de méthode retenu : **contrôle 3** — la table a été
écrite ligne par ligne, jamais parcourue en sens inverse (pour chaque taille
possible, quelle ligne répond ?).

**(2) Le régime de spawn contredit le précédent qu'il cite** — escalade E1
([`specs/skill-99.md`](skill-99.md) § Escalades, `E1 (finding 13)`). La section
prescrit `run_in_background: true` puis attente des N notifications, « comme la
gate de `/sdd-run-ticket`, Étape 6.3 ». Cette gate fait l'inverse. Constat à
rejouer :

```bash
cd "$HOME/.claude" && grep -n "run_in_background" commands/sdd-run-ticket.md
```

→ l'Étape 6.3 (spawn des relecteurs) porte `run_in_background: false`, et son
dosage `deep` dit « 3 relecteurs en parallèle (un seul message, 3 appels `Agent`) » :
le parallélisme y vient du **regroupement en un message**, pas du drapeau de
background, et aucune notification n'est attendue. Diagnostic de méthode retenu :
**contrôle 5** — un fichier du dépôt visé cité sans être rouvert.

**(3) Le gabarit du § Récap ne connaît qu'une seule ouverture de ticket, celle du
régime (d).** Sa ligne `Ouverture : <NOUVEL_ID> … (régime (d))` suppose que tout
ticket ouvert pendant la passe est un `SKILL-NN` **sur la méthode**, exigé quand le
diagnostic vaut `aucun`. Or le cas fréquent est l'autre : le ticket qui **traite**
l'escalade, et qui fournit le `--by` du `close`. C'est celui qu'a produit la passe
du 2026-09-02 (ce ticket-ci), alors que les trois diagnostics valaient un numéro et
qu'aucun ticket de méthode n'était requis. Appliqué tel quel, le récap l'annonce
sous une étiquette fausse.

**(4) L'Étape 6 n'a aucun régime pour une re-maturation à triplet inchangé.** Elle
prescrit « un ticket du lot par appel » sans condition. Or refermer une escalade est
une re-maturation — le § d'ouverture du skill le dit — et le lot est alors composé
de tickets déjà maturés, souvent `shipped`, dont le triplet n'a pas bougé.
L'appliquer à la lettre rejoue `mature` pour réécrire `matured` à date identique :
une mutation sans objet, sur un checkout partagé. La passe du 2026-09-02 a dû
trancher de ne pas l'exécuter, sans que le skill l'y autorise.

⚠️ Un **cinquième** défaut a été observé le même jour et n'est **pas** traité ici :
`/mature` s'arrête sur un id absent du backlog du projet courant, alors que les
tickets `SKILL-NN` vivent par construction dans `$HOME/.claude` et se maturent
presque toujours depuis un autre projet. C'est un mécanisme (résolution du ticket,
Étape 1), pas de la prose. Il a son ticket, et il est **livré** :
[SKILL-102](skill-102.md), `shipped` le 2026-09-02 — l'Étape 1 appelle désormais
`preflight resolve`. Ne pas le rouvrir.

## Décision

Arbitrages pris le 2026-09-02, à reporter tels quels dans le § Portée à la
maturation :

**(1) Table de dosage — option 2.** Cas 1 devient « lot de **3 à 5** tickets,
aucun signal du cas 2 » ; cas 3 devient « lot de **≥ 6** tickets », **sans** exiger
le cas 2.

> ⚠️ **Amendé à la maturation (challenge du 2026-09-03).** L'arbitrage du
> 2026-09-02 écrivait cas 3 = « ≥ 6 tickets **à dépendances inter-tickets** ». Les
> deux challengers ont constaté que ce qualificatif **rouvre le trou** que
> l'option 2 devait fermer : un lot de 7 tickets **indépendants** sans signal du
> cas 2 ne tombe alors ni en cas 1 (3-5), ni en cas 2 (pas de signal), ni en cas 3
> (pas de dépendances). Le qualificatif est retiré : au-delà de 6 tickets, savoir
> **si** les tickets sont dépendants est précisément le travail de la 3ᵉ lentille —
> le faire figurer dans son déclencheur, c'est exiger la réponse pour poser la
> question.

Le domaine se referme, et — c'est le
motif réel de ce choix plutôt que de l'option 1 — un gros lot obtient la lentille
**découpage/séquencement** sans dépendre d'un signal sémantique par ailleurs : sur
un lot de 8 tickets, l'ordre et les dépendances *sont* le risque, la taille du lot
**est** le signal pour cette lentille-là.

**(2) Régime de spawn — option 1.** Aligner sur le précédent réel :
`run_in_background: **false**`, N appels `Agent` **dans un seul message**, aucune
attente de notification. C'est la forme éprouvée par la gate, et la seule qui rende
les N rapports **simultanément** — sans quoi l'arbitrage « une à une » qui suit
immédiatement dans la même étape démarrerait sur un lot d'objections incomplet.

⚠️ La valeur fausse est **verrouillée par un test** : `MAT26`, dans
`__tests__/mature-skill-coherence.test.js`, grave `run_in_background: true` en dur.
Le corriger fait partie du geste, pas d'un nettoyage ultérieur.

**(3) et (4) — non arbitrés à l'ouverture ; tranchés à la maturation**, en D3 et D4
du § Portée. Les deux pistes ci-dessous sont celles qui étaient envisagées le
2026-09-02 ; toutes deux ont été retenues **et corrigées** après confrontation au
fichier — (3) a trois porteurs de plus que sa seule ligne de gabarit, et (4)
s'indexe sur le **statut**, pas sur le triplet. Voir D3 et D4, qui font foi :

- **(3)** la ligne `Ouverture` du gabarit distingue les **deux** origines possibles
  — ticket de méthode (régime (d), imposé par `rules/maturation.md` quand le
  diagnostic vaut `aucun`) et ticket **traitant** (celui du `--by`) — plutôt que de
  supposer la première ;
- **(4)** l'Étape 6 gagne son régime de re-maturation : ne rappeler `mature` que
  lorsque le triplet **change**, et dire explicitement ce qu'elle fait quand il ne
  change pas. ⚠️ À vérifier avant d'écrire : le comportement réel de `mature` sur un
  ticket non-`maturing` est déjà décrit au § Récap du skill (« ne promeut que depuis
  `maturing` ») — la correction doit s'y accorder, pas le redire une seconde fois.

## Portée

**Trois fichiers, aucun neuf.**

| Fichier | Ce qui change |
|---|---|
| `commands/mature.md` | § Étape 5.5 (table de dosage, spawn), § Étape 4 (ticket traitant), § Étape 6, § Récap (ligne `Ouverture`, rappel de commit, phrase de déclenchement) |
| `__tests__/mature-skill-coherence.test.js` | `MAT15`, `MAT19`, `MAT25` et `MAT26` amendés ; **cinq familles neuves** (§ Tests, cas 2, 4, 5, 8 et 9) |
| `specs/skill-99.md` | le **bandeau de supersession** — D5bis |

⚠️ **Amendée par [[SKILL-105]]** — la ligne
`__tests__/mature-skill-coherence.test.js` du tableau ci-dessus annonce **cinq**
familles neuves (§ Tests, cas 2, 4, 5, 8 et 9) : il y en a **six**. Le cas 7
(« L'Étape 6 a son régime de re-maturation ») n'est ni dans cette liste, ni
parmi les quatre familles déclarées amendées — il n'est compté nulle part. La
ligne n'est pas réécrite (spec livrée = compte rendu daté) ; le détail de
l'arbitrage vit chez l'amendeur, [`specs/skill-105.md`](skill-105.md) § Portée,
et l'escalade qui l'a levé est ci-dessous, § Escalades (D10).

⛔ **Les ids des familles neuves ne sont PAS figés ici.** `mature-skill-coherence.test.js`
est un fichier **partagé** dont c'est le quatrième ticket consécutif, et ses numéros
sont alloués **premier-arrivé** : un ticket voisin peut poser un `MAT38` entre cette
maturation et l'implémentation. La règle d'allocation, et non la valeur : **les cinq
familles se numérotent à la suite de la dernière constatée au moment d'implémenter**.

```bash
cd "$HOME/.claude" && grep -o "MAT[0-9]\+" __tests__/mature-skill-coherence.test.js | sort -t T -k2 -n | tail -1
```

Le § Tests les désigne donc par leur **sujet** (`§ Tests 1` à `§ Tests 9`), jamais
par un numéro `MAT` — c'est le contrôle 6 de la méthode, et la première rédaction de
cette spec le violait en gravant `MAT38`…`MAT42`.

### D5bis — Le bandeau de supersession sur `specs/skill-99.md` est un item de portée

Ce ticket supersède **deux** décisions de [`specs/skill-99.md`](skill-99.md) § D2
(spec `shipped`) : la table de dosage et le régime de spawn. La convention du
dépôt impose alors un bandeau en tête de **chaque** section supersédée.

⚠️ **Il figure dans le tableau ci-dessus comme un fichier ordinaire**, et c'est un
arbitrage : [SKILL-104](skill-104.md) devait établir qu'un tel geste n'est **pas**
un item de portée, mais son critère s'est révélé ne pas qualifier ce cas-là — la
convention ne vit que dans `commands/mature.md`, que ni l'implémenteur ni le
relecteur ne lisent, donc elle n'est « citable » par aucun des deux. Le `blockedBy`
a été retiré le 2026-09-03 et ce ticket ne dépend plus de SKILL-104 : ici, le
bandeau est **déclaré, compté et testé**, comme n'importe quel fichier touché.

**Forme** — celle attestée dans le dépôt, et une seule :

```bash
cd "$HOME/.claude" && grep -n "Supersédé par" specs/skill-98.md specs/skill-28.md specs/skill-17.md
```

→ `> ⚠️ **Supersédé par SKILL-NN** : <une ligne>`, en blockquote, **en tête de la
section supersédée**, sans réécrire la section. ⛔ Ne pas confondre avec la
convention `⚠️ **Amendée par [[SKILL-NN]]**` de `specs/skill-81.md`, qui est
**non-blockquote**, porte un autre sujet (amendement, pas supersession) et a son
propre test (`amended-phrase-bandeau-coherence.test.js`).

⚠️ **Constat qui motive ce D5bis** : `specs/skill-99.md` **ne porte aucun bandeau
aujourd'hui** (`grep -n "Supersédé" specs/skill-99.md` → rien), alors que ce ticket
est maturé depuis le 2026-09-02. La passe de maturation a sauté un geste que
`commands/mature.md` § Étape 5 lui prescrivait — le poser fait donc partie de ce
ticket, pas d'un nettoyage ultérieur.

⚠️ **Aucun plafond ne mesure `commands/mature.md`** — constat à rejouer, la valeur
ayant pu bouger :

```bash
cd "$HOME/.claude" && grep -n "mature\.md" __tests__/skill-size-ceiling-coherence.test.js
```

→ aucune occurrence attendue. ⚠️ Ce grep ne prouve que l'absence d'une **chaîne
littérale** : `PLAFOND_PROMPTS` et `PLAFOND_RULES` mesurent des **dossiers** par
parcours récursif sans nommer aucun fichier, donc un futur plafond de `commands/`
lui serait invisible. Le constat qui ferme réellement la question est le message
d'échec de S1-S7, qui imprime les fichiers effectivement mesurés.

Les **cinq** autres plafonds ne bougent pas : ce ticket n'écrit ni dans `prompts/`,
ni `steps/`, ni `CLAUDE.md`, ni `rules/`, et ne touche pas `sdd-run-ticket.md` —
non-régression **énumérée**, pas un « rien d'autre ne change ».

Le troisième fichier, `specs/skill-99.md`, est le bandeau de supersession — déclaré
et compté en **D5bis** ci-dessus.

### D1 — Table de dosage : refermer le domaine (défaut 1, arbitré)

Deux bornes bougent dans la table de `## Étape 5.5` :

| Cas | Avant | Après |
|---|---|---|
| **1** | lot de **3 ou 4** tickets, aucun signal du cas 2 | lot de **3 à 5** tickets, aucun signal du cas 2 |
| **3** | cas 2 **ET** lot de ≥ 6 tickets **à dépendances inter-tickets** | lot de **≥ 6** tickets — **sans** exiger le cas 2, **et sans qualificatif de dépendance** |

⛔ **Les DEUX retraits de la ligne 3 comptent**, et pour des raisons distinctes.
Retirer « cas 2 ET » donne la 3ᵉ lentille aux gros lots sans signal sémantique.
Retirer « à dépendances inter-tickets » referme le domaine : ce qualificatif est une
**troisième variable**, et il fait retomber dans le vide tout lot de ≥ 6 tickets
indépendants. N'en retirer qu'un des deux laisse le défaut d'origine en place.

Les cas **0** et **2** sont **inchangés**, et c'est délibéré : le cas 0 borne les
tout petits lots, le cas 2 reste indexé sur les signaux sémantiques, sans borne de
taille. Domaine après correction, à **deux** variables seulement — c'est ce que le
second retrait rend vrai, et le parcours en sens inverse est le contrôle qui avait
manqué :

| Taille du lot | Sans signal du cas 2 | Avec signal du cas 2 |
|---|---|---|
| 1-2 | cas 0 | cas 2 |
| 3-5 | cas 1 | cas 2 |
| ≥ 6 | cas 3 | cas 3 |

⚠️ **Aucune case n'est vide, et c'est ce qu'il faut vérifier** — pas que chaque
ligne de la table du skill soit défendable, mais que chaque **case de celle-ci** ait
une réponse. Une troisième variable dans un déclencheur rendrait ce tableau
inexprimable, et c'est le signe qu'il ne faut pas en introduire.

⚠️ **Un cas de recouvrement, à écrire et non à laisser inférer** : un lot de ≥ 6
**avec** signal du cas 2 relève des deux lignes. Le cas 3 l'emporte — il inclut les
deux lentilles du cas 2 et y ajoute la troisième. Le skill doit le dire ; sans
cette phrase, deux lignes vraies en même temps laissent l'orchestrateur choisir.

### D2 — Régime de spawn : aligner sur le précédent réel (défaut 2, arbitré)

Dans `## Étape 5.5`, § Spawn : `run_in_background: **false**`, N appels `Agent`
**dans un seul message**, **aucune** attente de notification. La phrase « comme la
gate de `/sdd-run-ticket`, Étape 6.3 » redevient vraie. Constat de ce que fait
réellement le précédent, à rejouer :

```bash
cd "$HOME/.claude" && grep -n "run_in_background" commands/sdd-run-ticket.md
```

→ l'Étape 6.3 (spawn des relecteurs) porte `run_in_background: false` ; les deux
`true` du fichier sont ceux du spawn de l'**implémenteur** (Étape 6), un régime
différent — un agent qu'on reprendra plus tard, pas N agents dont on veut les
rapports d'un coup.

⚠️ **`MAT26` grave la valeur fausse en dur** (`.toContain('run_in_background: true')`)
**et** exige « attendre les N notifications ». Les deux assertions sont **inversées**
par ce ticket, pas supprimées : le spawn groupé (« dans un seul message ») reste
exigé, c'est lui qui porte le parallélisme.

⛔ **Le précédent a un domicile livré, à citer plutôt qu'à re-dériver.**
[SKILL-34](skill-34.md) a déjà arbitré ce point pour la gate, et son fichier dédié
`__tests__/reviewer-spawn-shape-coherence.test.js` le verrouille. Constat :

```bash
cd "$HOME/.claude" && grep -n "run_in_background" specs/skill-34.md
cd "$HOME/.claude" && grep -c "run_in_background" __tests__/reviewer-spawn-shape-coherence.test.js
```

⛔ **Deux commandes, pas une seule avec `| head`** : le fichier de test rend plus de
dix lignes à lui seul, et un `head` sur les deux opérandes tronque **avant**
d'atteindre `specs/skill-34.md` — l'implémenteur conclurait que la spec ne porte pas
l'arbitrage, et écrirait la seconde justification autonome que ce paragraphe lui
interdit.

La prose de `/mature` doit **renvoyer** à cet arbitrage, pas en produire une seconde
justification autonome : deux motivations du même invariant, et la prochaine remise
en cause n'en trouve qu'une.

⚠️ **Ce fichier verrouille aussi ce que `MAT26` ne verrouillera pas** — que le
**N** annoncé égale le nombre de relecteurs du dosage. L'équivalent pour `/mature`
(le N des challengers = le nombre de la table de dosage) est **hors scope de ce
ticket** et nommé au § Hors-scope : le noter ici pour que son absence soit un choix,
pas un oubli.

⚠️ **Écrire `run_in_background: false` sans gras dans le fichier livré.** Le § Tests
exige un `toContain('run_in_background: false')` littéral ; un `**false**` à
l'intérieur des backticks ferait rougir une assertion de présence pour une
différence purement typographique.

⛔ **La valeur fausse a DEUX porteurs dans `commands/mature.md`, pas un** :

```bash
cd "$HOME/.claude" && grep -n "run_in_background: true" commands/mature.md
```

→ la **phrase** du § Spawn, **et** le bloc d'exemple `Agent({ … })` que
l'orchestrateur recopie littéralement. Les deux changent. C'est pourquoi
l'assertion d'absence du § Tests est bornée à la **section**, jamais à la seule
phrase : bornée à la phrase, la valeur fausse survivrait dans le bloc — celui que
l'agent copie vraiment.

⚠️ **La seconde moitié de l'arbitrage a son propre porteur** : la phrase « puis
**attendre les N notifications** » doit disparaître elle aussi. Inverser le drapeau
en la laissant produirait une section auto-contradictoire, et les assertions de
présence resteraient vertes — d'où l'assertion d'**absence** que le § Tests lui
consacre.

### D3 — L'ouverture d'un ticket a DEUX origines, pas une (défaut 3)

Non arbitré à l'ouverture ; tranché ici. La ligne `Ouverture` du § Récap et
l'item 2 de l'énumération des quatre mutations supposent tous deux que le seul
ticket ouvert pendant une passe est le `SKILL-NN` du **régime (d)**. Le cas
fréquent est l'autre.

**Cause, et pas seulement symptôme** : le skill ne prescrit **nulle part**
l'ouverture du ticket **traitant** — celui qui fournit le `--by` du `close` quand la
correction arbitrée n'est pas encore faite. Corriger le seul libellé du récap
laisserait le geste non prescrit. `## Étape 4` gagne donc un paragraphe court :

- quand l'arbitrage de l'Étape 3 produit du **travail** plutôt qu'une simple
  fermeture, le `--by` désigne un ticket qui n'existe pas encore ; il s'ouvre par
  `new`, **avec la même discipline d'allocation d'id que le régime (d)** (constat
  du prochain libre juste avant l'appel, reprise de l'id proposé en cas de refus) ;
- ⛔ ce ticket-là n'est **pas** le `SKILL-NN` sur la méthode : il n'est exigé par
  aucune gate, il est **choisi par l'arbitrage**. Les deux peuvent coexister dans
  une même passe, et le § Récap doit alors montrer les deux lignes.

La ligne `Ouverture` du gabarit porte en conséquence son **origine** :

```
  Ouverture  : <NOUVEL_ID> « <TITRE_TICKET> » dans <DEPOT_OUVERTURE>   (régime (d) | ticket traitant)
```

⛔ **Trois porteurs de plus, tous obligatoires** — les nommer ici est ce qui
distingue une correction de libellé d'une correction de fond :

1. **L'item 2 de l'énumération des quatre mutations** du § Récap (« l'ouverture du
   ticket du régime (d) — `new`, **toujours dans `$HOME/.claude`** ») porte le même
   défaut que la ligne `Ouverture` et doit être corrigé avec elle. Le corriger seul
   d'un côté laisse le récap se contredire à deux paragraphes d'écart.
2. **Le compte passe de quatre à CINQ mutations.** L'ouverture du ticket traitant en
   est une de plus, et `MAT15` assert aujourd'hui que le § Récap énumère « les
   QUATRE mutations ». Le nombre change dans le skill **et** dans `MAT15`.
3. **Le § Substitutions** définit `<NOUVEL_ID>`/`<TITRE_TICKET>` comme « l'id et le
   titre du ticket ouvert **par le régime (d)** », et `<TICKET_TRAITANT>` comme un
   id « souvent hors du lot ». Après D3, `<NOUVEL_ID>` sert aux deux origines, et
   quand l'origine est « ticket traitant », `<NOUVEL_ID>` **est** la valeur passée
   ensuite en `--by` : le glossaire doit le dire, sinon on ouvre un ticket et on
   ferme avec un autre id. `<DEPOT_OUVERTURE>` est un placeholder **neuf**, à
   déclarer.

⚠️ **Le dépôt du `new` n'est plus fixe, et une phrase de l'Étape 4 devient fausse.**
Elle affirme aujourd'hui « C'est la **seule** mutation de ce skill dont la cible est
**fixe** (toujours `$HOME/.claude`) » — vrai du régime (d), faux du ticket traitant,
qui vit là où vit son livrable. Son bloc de constat d'id est d'ailleurs câblé sur
`cd "$HOME/.claude" && ls specs/skill-*.md` : pour un ticket traitant d'un autre
dépôt, le prochain id libre se constate **dans ce dépôt-là**, sur son propre motif
de nom. La phrase et le bloc sont tous deux à borner au régime (d).

⚠️ **Effet de bord sur le rappel de commit** (§ Récap, livré par
[SKILL-102](skill-102.md)) : il énumère « jusqu'à **deux** dépôts » —
`<RACINE_CIBLE>` et `$HOME/.claude`. Un ticket traitant ouvert dans un **troisième**
dépôt en laisserait un sale sans que rien ne le nomme. Le rappel doit dériver du
`<DEPOT_OUVERTURE>` réellement utilisé, pas d'une liste fermée à deux.

⚠️ Le régime (d) écrit **toujours** dans `$HOME/.claude` ; le ticket traitant, lui,
vit là où vit son livrable — souvent `<RACINE_CIBLE>`, pas systématiquement
`$HOME/.claude`. Le gabarit ne doit donc plus coder `$HOME/.claude` en dur sur cette
ligne. **Effet de bord à vérifier** : le rappel de commit du § Récap (livré par
[SKILL-102](skill-102.md)) énumère les dépôts à commiter — il doit rester d'accord
avec cette ligne, sans la redire.

### D4 — L'Étape 6 gagne son régime de re-maturation (défaut 4)

Non arbitré à l'ouverture ; tranché ici. `## Étape 6` prescrit « un ticket du lot
par appel » sans condition. Elle gagne le régime manquant :

⛔ **Le prédicat est le STATUT, pas le triplet** — et ce n'est pas un détail de
rédaction. La promotion appartient à l'outil et ne regarde que le statut :

```bash
cd "$HOME/.claude" && grep -n 'next.status === "maturing"' tools/backlog/backlog.mjs
```

→ `cmdMature` ne promeut que depuis `maturing`. Un régime indexé sur « le triplet
a-t-il changé ? » se trompe donc sur deux cas réels : un ticket remis en `maturing`
par un `set` de correction explicite (geste que le `CLAUDE.md` global légitime) y
serait classé « inchangé », `mature` ne serait pas appelé, et le ticket resterait
bloqué hors de `/sdd-run-ticket` ; symétriquement, un ticket `maturing` qui porte
déjà un triplet relèverait des deux lignes à la fois.

Le modèle d'états est fermé, et le régime doit couvrir **chacun** de ses sept
statuts — c'est le contrôle 3, appliqué ici comme D1 l'applique au dosage :

```bash
cd "$HOME/.claude" && node tools/backlog/backlog.mjs help | grep "set <ID> status"
```

| Statut | Ce que fait l'Étape 6 |
|---|---|
| `maturing` | **appeler `mature`** — c'est la maturation nominale, qu'un triplet préexiste ou non |
| `todo` · `wip` · `merged` · `shipped`, **et** triplet à changer | **appeler `mature`** — le triplet est de la donnée, on le corrige ; le statut, lui, ne bougera pas |
| `todo` · `wip` · `merged` · `shipped`, **et** triplet identique | **ne pas appeler `mature`**, et le dire dans le récap |
| `parked` · `wont` | **stopper** et le dire : l'outil refuse (`exec: interdit pour le statut « … »`), l'invariant `exec` n'admettant le triplet que sur `todo`/`wip`/`merged`, et optionnellement `shipped`. Ces deux statuts sont un **engagement**, pas une étape de cycle : un ticket parqué se dé-parque (`set status=maturing`) avant d'être maturé, il ne se mature pas en place |

⚠️ **Le motif du troisième cas, écrit correctement.** Ce n'est pas « le checkout
resterait sale » — `cmdMature` réécrit des octets identiques puis régénère
`backlog.json` et `specs/backlog.md`, un `git status` peut donc rester vide, et une
justification fausse se fait démonter au premier rejeu. Le motif est que l'appel
**réécrit `matured`** à la date du jour : sur une re-maturation qui referme une
escalade des semaines après la maturation d'origine, il **efface la date à laquelle
le triplet a réellement été décidé**, seule information que ce champ porte.

⚠️ **La ligne `Triplet` du § Récap suit ce régime** : en cas 3, elle annonce
« aucun appel » et la raison, jamais un triplet qui ne sera pas posé. Le tableau du
§ Portée nomme donc bien le § Récap parmi ce qui change.

⚠️ **Ne pas redire ce qui est déjà écrit.** Le § Récap porte déjà « `mature` ne
promeut que depuis `maturing`. Un ticket re-maturé garde son statut ». D4 est
l'**autre moitié** — quand ne pas appeler l'outil du tout — et doit s'y **accorder
sans le répéter** : une seconde copie de la règle de promotion divergerait. Le
lien se fait par renvoi, pas par recopie.

### D5 — Le déclencheur du § Récap perd son ancre quand les Étapes 3 et 4 sont sautées

**Constaté en exécutant `/mature SKILL-101 SKILL-104` le 2026-09-02**, et le
défaut a **effectivement produit** la faute : les corps de spec ont été écrits
avant que le récap soit affiché.

Le § Récap dit : « elle s'affiche **dès la fin de l'Étape 3** — avant la première
écriture ». Or l'Étape 2 prescrit de **sauter les Étapes 3 et 4** quand le lot ne
porte aucune escalade — le cas le plus fréquent d'une maturation ordinaire. Le
déclencheur nommé n'a alors **aucune ancre**, et il ne reste que la clause
générale (« avant la première écriture »), que rien ne rattache à un point du
déroulé.

**La correction porte sur UNE phrase, et une seule : celle du § Récap.** Elle
nomme aujourd'hui un déclencheur (« dès la fin de l'Étape 3 ») qui n'a pas d'ancre
sur le chemin sans escalade ; elle doit se dire par ce qui la **suit** — le récap
s'affiche **avant la première mutation, quelle qu'elle soit**.

⛔ **Ne rien ajouter côté étapes.** L'Étape 5 porte **déjà** « ⛔ Ces écritures de
corps de spec sont des mutations … elles attendent l'aval du § Récap avant effets
de bord », et les Étapes 4, 5.5 et 6 ont le leur. Les quatre renvois existent ; il
n'en manque aucun. Un cinquième serait une seconde copie de plus dans un fichier
qui en compte déjà quatre.

## Hors-scope

- **Aucun plafond de taille pour `commands/mature.md`.** Même arbitrage qu'aux
  § Hors-scope de [SKILL-98](skill-98.md) et [SKILL-102](skill-102.md) : les
  plafonds gardent des surfaces chargées à chaque session, ou le poste fixe le plus
  lourd d'un orchestrateur, et un skill lu à l'invocation n'est ni l'un ni l'autre.
  ⚠️ **Mais c'est le quatrième ticket consécutif purement additif de ce fichier**,
  et aucun instrument ne mesure l'argument : le jour où il cessera d'être vrai, rien
  ne le dira. Reconduit **en connaissance de cause**, à rouvrir si un cinquième
  ticket additif se présente.
- **La résolution cross-repo — le mécanisme — n'est pas retouchée** : `preflight
  resolve` à l'Étape 1, livré par [SKILL-102](skill-102.md), est inchangé.
  ⚠️ **En revanche ce ticket RÉÉCRIT deux textes livrés par SKILL-102** : le rappel
  de commit du § Récap (D3, de « jusqu'à deux dépôts » vers une dérivation de
  `<DEPOT_OUVERTURE>`) et le bloc de constat d'id de l'Étape 4. La première
  rédaction disait « les mêmes sections mais sur des **lignes distinctes** » : c'est
  faux, et un implémenteur qui l'aurait crue aurait laissé le rappel intact — donc
  le cas du troisième dépôt non traité, alors que D3 le diagnostique.
  ⛔ **Ce n'est pas une supersession** au sens de la convention du bandeau :
  `specs/skill-102.md` § D3 refuse les lots multi-dépôts, et ce refus **tient
  toujours** — le ticket traitant de D3 n'entre pas dans le lot, il est seulement
  ouvert pendant la passe. Aucun bandeau n'est dû sur `specs/skill-102.md`, et le
  § Portée reste à trois fichiers.
- **`/sdd-run-ticket` n'est pas touché.** D2 constate ce que fait son Étape 6.3
  pour aligner `/mature` dessus ; il ne la modifie pas.
- **Le manque d'une troisième source d'escalade** dans `/sdd-run-ticket`
  § Étape 6.6.5 — le constat que l'orchestrateur fait lui-même en croisant le diff
  avec le § Portée — est traité par **[SKILL-105](skill-105.md)**, ouvert le
  2026-09-03. Autre fichier, autre skill, autre ticket ; il n'est plus pendant.
- **La symétrie « N annoncé = N du dosage » n'est pas verrouillée.** SKILL-34 l'a
  fait pour la gate (`__tests__/reviewer-spawn-shape-coherence.test.js`,
  `DEEP_BULLET_SHAPE`) ; l'équivalent pour les challengers de l'Étape 5.5 n'existe
  pas et n'est pas créé ici. Le nombre annoncé dans la prose et celui de la table de
  dosage pourront donc diverger sans rougir — **choix assumé**, pas oubli : ce
  ticket corrige le drapeau et le domaine, pas l'outillage de symétrie.
⛔ **Il n'y a qu'UNE clause sur le plafond de `commands/mature.md`** — la première
de cette liste. La première rédaction en portait deux, de contenus différents (l'une
reconduisait sans réserve, l'autre ajoutait la condition de réouverture) : un ticket
futur aurait cité la mauvaise comme précédent.

## Tests

Dans `__tests__/mature-skill-coherence.test.js` — nommé d'après son **sujet**, c'est
son quatrième ticket ; ⛔ ne pas en ouvrir un par ticket. ⛔ **Les cas ci-dessous sont
désignés par leur SUJET, jamais par un numéro `MAT`** : ces numéros sont alloués
premier-arrivé dans un fichier partagé (§ Portée, règle d'allocation). Chaque cas
nomme sa **mutation-témoin**.

1. **Table de dosage — les bornes corrigées (D1).** Les quatre `it()` par cas
   restent (la table garde ses quatre lignes), et **trois assertions neuves**
   portent les deux retraits : le cas 1 dit « 3 à 5 » (et plus « 3 ou 4 ») ; la
   **ligne** du cas 3 ne contient plus « cas 2 » ; la **ligne** du cas 3 ne contient
   plus « dépendances ». Trois `it()` distincts — une assertion unique laisserait
   une borne se rétablir sans rougir, et le second retrait est celui qui referme le
   domaine.
   ⛔ **Les deux assertions d'absence sont bornées à la LIGNE du cas 3**, jamais à
   la section : le cas 2 ci-dessous **exige** dans cette même section une phrase
   contenant « cas 2 ». Écrites au niveau de la section, les deux familles se
   contrediraient et l'une serait rouge par construction.
   ⚠️ Mutations : rétablir « 3 ou 4 » → rouge ; rétablir « cas 2 **ET** » sur la
   ligne 3 → rouge ; rétablir « à dépendances inter-tickets » → rouge.

2. **Le recouvrement est arbitré (D1).** La section `## Étape 5.5` dit qu'un lot de
   ≥ 6 **avec** signal du cas 2 relève du cas 3. ⚠️ Mutation : retirer la phrase →
   rouge. C'est le seul cas du domaine où deux lignes sont vraies ensemble.

3. **Régime de spawn inversé (D2).** **Cinq** assertions : le spawn groupé (« dans
   un seul message ») **reste** exigé ; `run_in_background: false` est présent ;
   `run_in_background: true` est **absent de la SECTION** (elle en porte deux
   occurrences aujourd'hui — la phrase et le bloc `Agent({…})` — et une assertion
   bornée à la phrase laisserait survivre celle que l'orchestrateur recopie) ;
   « attendre les N notifications » est **absent** ; le renvoi à
   [SKILL-34](skill-34.md) est présent.
   ⚠️ Mutations : rétablir `true` dans le bloc seulement → rouge ; retirer « dans un
   seul message » → rouge ; laisser « attendre les N notifications » → rouge.

4. **L'ouverture a ses deux origines (D3).** Trois assertions : la ligne `Ouverture`
   du gabarit nomme les deux origines ; `## Étape 4` prescrit l'ouverture du **ticket
   traitant** ; elle le distingue explicitement du `SKILL-NN` du régime (d) (« n'est
   exigé par aucune gate »). ⚠️ Mutations : retirer le paragraphe du ticket traitant
   → rouge ; ramener la ligne `Ouverture` à la seule mention du régime (d) → rouge.

5. **L'ouverture nomme son dépôt (D3).** Trois assertions : la ligne `Ouverture` ne
   code plus `$HOME/.claude` en dur (absence, bornée à cette ligne) ; le
   § Substitutions déclare `<DEPOT_OUVERTURE>` ; `## Étape 4` borne au **régime (d)**
   la phrase « seule mutation à cible fixe » **et** le bloc de constat d'id
   (`ls specs/skill-*.md`). ⚠️ Mutations : rétablir `dans $HOME/.claude` sur la ligne
   `Ouverture` → rouge ; laisser la phrase « seule mutation à cible fixe » non bornée
   → rouge. Sans la troisième assertion, l'Étape 4 continuerait d'affirmer une cible
   fixe en contradiction directe avec le paragraphe que le cas 4 vient de valider.

6. **Le compte des mutations du § Récap (D3).** Le nombre passe de **quatre** à
   **cinq**. ⛔ **Une assertion NEUVE, pas un amendement** : dans `MAT15`, « QUATRE »
   n'est que dans le **titre** de l'`it()` — l'assertion, elle, boucle sur quatre
   paires `[quoi, motif]` et ne lit jamais le mot-compte dans le skill. Ajouter une
   cinquième paire laisserait donc « les quatre mutations » survivre **vert** dans la
   prose. Il faut une assertion qui lise le **mot-compte littéral** du § Récap.
   ⚠️ Mutation : ajouter la cinquième entrée en laissant « quatre » dans la prose →
   rouge (et cette mutation-là est **inatteignable** sans l'assertion neuve : c'est
   ce qui la justifie).

7. **L'Étape 6 a son régime de re-maturation (D4).** Quatre assertions : `## Étape 6`
   porte les **quatre** lignes du tableau de D4, ancrées sur le **statut** —
   `maturing` ; `todo`/`wip`/`merged`/`shipped` avec triplet à changer ; les mêmes
   avec triplet identique ; `parked`/`wont` qui **stoppent**. Plus une assertion
   d'**absence** : la formule « ne promeut que depuis `maturing` » n'est pas recopiée
   dans l'Étape 6.
   ⛔ **Ne pas asserter « l'Étape 6 renvoie au § Récap »** : `MAT15` l'impose déjà
   depuis SKILL-98, l'assertion serait **verte avant toute implémentation**.
   ⚠️ Mutations : supprimer une ligne du tableau → rouge (une par ligne) ; recopier
   la règle de promotion dans l'Étape 6 → rouge.

8. **Le déclencheur du récap ne dépend plus d'une étape sautable (D5).** Deux
   assertions : le § Récap **ne** nomme **plus** « dès la fin de l'Étape 3 »
   (absence) ; il dit s'afficher avant la **première mutation**. ⚠️ Mutation :
   rétablir « dès la fin de l'Étape 3 » → rouge. L'assertion d'absence est la moitié
   qui compte : ajouter la bonne phrase sans retirer la fausse laisserait deux
   déclencheurs contradictoires, dont l'un n'a pas d'ancre sur le chemin sans
   escalade.

9. **Le bandeau de supersession est posé (D5bis).** Deux assertions sur
   `specs/skill-99.md` : il porte un bandeau `> ⚠️ **Supersédé par SKILL-101**`, et
   il en porte **deux** — un par section supersédée (la table de dosage et le régime
   de spawn de son § D2). ⚠️ Mutation : n'en poser qu'un → rouge.
   ⛔ **Sans ce cas, rien nulle part ne constate le bandeau** : l'implémenteur
   pourrait livrer les deux autres fichiers, la suite verte et les huit autres
   mutations rouges-puis-vertes, et le bandeau n'existerait pas. C'est exactement ce
   qui s'est produit à la maturation de ce ticket.

**Non-régression, énumérée** : `MAT1`…`MAT14`, `MAT16`…`MAT18`, `MAT20`…`MAT24`,
`MAT27`…`MAT37` restent vertes sans retouche.

⚠️ **Quatre familles CHANGENT**, et c'est écrit ici pour qu'un rouge sur elles
pendant l'implémentation se lise comme **attendu**, jamais comme une régression :

| Famille | Pourquoi elle change |
|---|---|
| `MAT15` | le compte des mutations du § Récap passe à cinq (cas 6) |
| `MAT19` | son unique assertion est `/\$HOME\/\.claude/` sur le § Récap, et D3 réécrit le rappel de commit pour le faire **dériver** de `<DEPOT_OUVERTURE>` au lieu d'une liste fermée à deux dépôts — la chaîne littérale peut disparaître. L'assertion doit être **reformulée**, pas supprimée : elle garde le fait que le récap nomme les dépôts à commiter |
| `MAT25` | les deux bornes du dosage (cas 1) |
| `MAT26` | le régime de spawn (cas 3) |

La suite complète du dépôt reste verte, `commands-shape-coherence.test.js` compris —
`commands/mature.md` y est déjà couvert par F1, F2, F3/R1 et D2, et les blocs de
code bash ajoutés par ce ticket doivent y rester conformes.

⚠️ **Cette phrase a été réécrite le 2026-09-03, après livraison.** Sa première
version commençait la ligne par trois backticks pour citer le langage d'un bloc :
elle ouvrait donc un fence que rien ne fermait, et **tout ce qui suivait dans le
fichier — dont la section `## Escalades (D10)` — devenait invisible au lecteur
mécanique** de `backlog escalations`, qui n'a jamais listé l'escalade E1 de ce
ticket. La correction est éditoriale ; ne pas la faire aurait perdu l'escalade.


## Vérification

1. **Environnement.** Worktree hors de l'arborescence du dépôt, `node_modules/`
   gitignoré : `npm install` est un préalable, pas un no-op. Constater :

   ```bash
   node -e "console.log(require.resolve('vitest/package.json'))"
   ```

2. **Suite complète verte** :

   ```bash
   npm install && npm test
   ```

3. **Les DEUX domaines sont couverts** — parcours en sens inverse, cas par cas,
   contre les tables livrées. Ce contrôle est manuel et c'est voulu : c'est celui
   qui a manqué à la maturation de [SKILL-99](skill-99.md), et aucune assertion ne
   le remplace.

   **(a) Table de dosage** (D1) — tailles **1, 2, 3, 4, 5, 6, 7, 8**, avec et sans
   signal du cas 2. Le **4** est la seule taille dont la description change ; le
   **7** est celle que le bandeau d'amendement du § Décision prend pour cas d'école
   (« un lot de 7 tickets indépendants ») — omettre l'un ou l'autre, c'est ne pas
   repasser sur ce qui a servi à démontrer le trou. Chaque taille doit tomber dans
   **exactement une** ligne, sauf le recouvrement arbitré en D1 (≥ 6 avec signal →
   cas 3), qui doit être **écrit**.

   **(b) Tableau de l'Étape 6** (D4) — les **sept** statuts du modèle d'états
   (`parked · maturing · todo · wip · merged · shipped · wont`), chacun × triplet
   inchangé / à changer. Aucune case vide : c'est le même contrôle qu'en (a), et ne
   l'appliquer qu'au dosage laisserait passer exactement le trou que D4 vient de
   fermer sur `parked`/`wont`.

4. **Les deux valeurs fausses ont disparu**, et le constat porte sur la **section**
   `## Étape 5.5`, pas sur le fichier entier :

   ```bash
   cd "$HOME/.claude" && sed -n '/^## Étape 5.5/,/^## Étape 6/p' commands/mature.md | grep -c "run_in_background: true\|attendre les N notifications" || true
   ```

   Attendu : `0`. ⚠️ Deux précautions, chacune pour sa raison. Le `|| true` :
   `grep -c` sort en **code 1** quand il ne compte rien, c'est-à-dire **exactement
   quand le ticket a réussi** — sans lui, la commande recopiée dans un `&&` se lit
   comme un échec. Le `sed` de bornage : `commands/mature.md` peut légitimement
   gagner un jour un spawn en `true` dans une **autre** section (un agent repris
   plus tard, régime que `sdd-run-ticket.md` reconnaît) ; un constat fichier-entier
   rougirait alors à tort et finirait désarmé.

5. **Le bandeau est réellement posé** (D5bis) :

   ```bash
   cd "$HOME/.claude" && grep -n "Supersédé par SKILL-101" specs/skill-99.md
   ```

   Attendu : **deux** lignes, une par section supersédée du § D2. C'est la seule
   étape qui constate le troisième fichier du § Portée — sans elle, un livrable
   complet par ailleurs pourrait ne pas le contenir du tout.

6. **Les mutations-témoins des NEUF cas** du § Tests sont appliquées une à une,
   chacune constatée **rouge**, puis annulée — retour au vert vérifié. Le rapport
   final les liste **par leur sujet** (pas par un numéro `MAT`, alloué à
   l'implémentation) avec leur résultat réel, jamais annoncé sans avoir été observé.

## Challenge

Passe du **2026-09-03**, dosage **cas 2** (lot de 2 tickets ; signal retenu :
[SKILL-104](skill-104.md) est multi-sous-systèmes). Deux challengers vierges,
lentilles **archi** et **sceptique**, sur les specs du lot uniquement — jamais la
conversation. ~45 objections sur les deux tickets, dont celles ci-dessous pour
SKILL-101. Chaque objection a une issue écrite : **révision** ou **défense**.

### Révisions — le challenge avait raison

| # | Objection | Ce qui a été révisé |
|---|---|---|
| 1 | Le cas 3 garde « à dépendances inter-tickets » : un lot de 7 tickets indépendants sans signal du cas 2 ne tombe nulle part — le trou survit, déplacé d'une variable | D1 : **second retrait** ajouté et motivé ; la table de domaine redevient à deux variables, et le § Décision porte un bandeau d'amendement |
| 2 | D3 ne nomme que la ligne `Ouverture` alors que l'item 2 de l'énumération des mutations porte le même défaut | D3 : les **trois** porteurs supplémentaires sont énumérés (item 2, le compte 4→5, le § Substitutions) |
| 3 | L'ouverture du ticket traitant est une **cinquième** mutation ; `MAT15` grave « QUATRE » | D3 + § Tests cas 7 : `MAT15` amendé, le compte change dans le skill et dans le test |
| 4 | « le gabarit ne doit plus coder `$HOME/.claude` en dur » et « effet de bord à vérifier » sont deux décisions laissées ouvertes **dans** un § Portée fermé | D3 : `<DEPOT_OUVERTURE>` déclaré, la phrase « seule mutation à cible fixe » et le bloc de constat d'id sont bornés au régime (d), le rappel de commit dérive du dépôt réel ; `MAT42` les garde |
| 5 | D4 discrimine sur le **triplet** alors que `cmdMature` ne promeut que depuis `maturing` — un ticket remis en `maturing` par `set` resterait bloqué | D4 : prédicat réécrit sur le **statut**, tableau à trois cas, constat `grep` cité |
| 6 | Le motif « réécrire `matured` à date identique … sur un checkout partagé » est faux : `cmdMature` réécrit des octets identiques, `git status` peut rester vide | D4 : motif remplacé — l'appel **efface la date à laquelle le triplet a réellement été décidé** |
| 7 | D5 se contredit (« l'Étape 5 y renvoie » puis « ne pas ajouter un second renvoi ») | D5 : réécrit — la correction porte sur **une** phrase, celle du § Récap ; les quatre renvois côté étapes existent déjà |
| 8 | § Problème et § Hors-scope donnent deux statuts au cinquième défaut ; aucun ticket ouvert n'existe | § Problème : SKILL-102 nommé, `shipped` |
| 9 | Le manque de la 3ᵉ source d'escalade est renvoyé à un ticket qui n'existe pas | [SKILL-105](skill-105.md) ouvert le 2026-09-03 ; § Hors-scope corrigé |
| 10 | § Tests énumère six familles, § Vérification en exige cinq | § Vérification 5 : **huit** familles nommées une par une |
| 11 | `grep -c` rend `0` **et sort en code 1** — la vérification « échoue » quand le ticket réussit | § Vérification 4 : `\|\| true` ajouté, avec sa raison |
| 12 | Le parcours du domaine saute la taille **4**, seule taille dont la description change | § Vérification 3 : `4` ajouté, motivé |
| 13 | SKILL-34 et `reviewer-spawn-shape-coherence.test.js` ont déjà arbitré le drapeau ; D2 re-dérive au lieu de citer | D2 : renvoi ajouté, constat `grep` cité, et la symétrie « N = dosage » nommée au § Hors-scope comme non couverte |
| 14 | `run_in_background: **false**` en gras **dans** les backticks ferait rougir une assertion littérale | D2 : consigne d'écrire sans gras dans le fichier livré |
| 15 | L'assertion « le cas 3 ne conditionne plus au cas 2 » se contredirait avec `MAT38`, qui exige « cas 2 » dans la même section | § Tests cas 1 : les deux assertions d'absence sont bornées **à la ligne** du cas 3 |
| 16 | « l'Étape 6 renvoie au § Récap » est déjà vert par `MAT15` — l'assertion ne garde rien | § Tests cas 5 : assertion retirée, seule l'absence porte ; le tableau à trois cas est asserté ligne par ligne |
| 17 | Le grep « aucun plafond ne mesure `mature.md` » ne prouve que l'absence d'une chaîne littérale ; « les quatre autres plafonds » en compte cinq | § Portée : les deux corrigés, le message d'échec de S1-S7 nommé comme le vrai constat |
| 18 | Le bandeau de supersession sur `specs/skill-99.md` fait un troisième fichier hors du § Portée fermé — la fourche SKILL-98/SKILL-102 rejouée | § Portée : `blockedBy: SKILL-104` posé, et le geste **écrit** (poser le bandeau, ne pas l'escalader) |

### Défenses — l'objection est à côté, et voici pourquoi

| # | Objection | Défense |
|---|---|---|
| A | « Aucun plafond sur `commands/mature.md`, quatrième ticket additif consécutif » | **Gardé tel quel, mais l'objection est enregistrée** : l'argument (surface lue à l'invocation, pas à chaque session) reste vrai et aucune mesure ne le contredit aujourd'hui. Le § Hors-scope dit désormais que c'est reconduit **en connaissance de cause**, à rouvrir au cinquième ticket additif. Poser un plafond ici serait une décision de portée que ce ticket n'a pas à prendre au passage |
| B | « La non-régression retombe sur un blanc-seing (*la suite complète reste verte*) » | **Partiellement défendu** : les familles `MAT` sont énumérées, et `commands-shape-coherence` couvre `commands/` par des contrôles **génériques** (F1, F2, F3/R1, D2) qu'aucune énumération ne peut lister ticket par ticket — les nommer par famille est le grain juste. La phrase finale est conservée, précédée de l'énumération réelle |
| C | « SKILL-101 ne cite pas SKILL-104 » | **Corrigé par le fond, pas par une citation** : le `blockedBy` est posé et le § Portée écrit le geste. Une simple mention croisée aurait laissé l'implémenteur trancher |

### Second round — challenge du 2026-09-03 (specs révisées)

Même dosage (cas 2), mêmes lentilles, sur les specs **après** la première
révision. Le lot était alors `SKILL-104 + SKILL-101` ; il a été **découplé** à
l'issue de ce round (voir ci-dessous). Objections portant sur SKILL-101 :

| # | Objection | Issue |
|---|---|---|
| 19 | Les ids `MAT38`…`MAT42` sont **figés** alors qu'ils sont alloués premier-arrivé dans un fichier partagé — contrôle 6 violé dans la spec même | **Révision** : § Portée pose la **règle d'allocation** et son constat ; le § Tests désigne ses neuf cas par leur **sujet** |
| 20 | Le cas 7 affirme que « `MAT15` grave QUATRE » : faux, le mot n'est que dans le **titre** de l'`it()` — la mutation-témoin annoncée est inatteignable | **Révision** : cas 6 exige une assertion **neuve** lisant le mot-compte littéral, et le dit |
| 21 | `MAT19` (`/\$HOME\/\.claude/` sur le § Récap) rougira quand D3 réécrira le rappel de commit, alors qu'il est déclaré vert « sans retouche » | **Révision** : `MAT19` passe dans le tableau des **quatre familles qui changent**, avec le motif |
| 22 | D3 contredit le § Hors-scope (« lignes distinctes » vs réécriture du rappel de commit livré par SKILL-102) | **Révision** : le § Hors-scope dit ce qui est réellement réécrit, et pourquoi ce n'est **pas** une supersession |
| 23 | D4 laisse `parked` et `wont` hors de toute ligne — le trou que D1 ferme sur le dosage, rouvert sur l'Étape 6 | **Révision** : quatrième ligne (l'outil refuse, l'invariant `exec` l'interdit), et § Vérification 3(b) parcourt les **sept** statuts |
| 24 | Les cas du § Tests sont numérotés 1,2,3,4,5,**7,8,6** | **Révision** : § Tests réécrit dans l'ordre, neuf cas |
| 25 | « `MAT15`, `MAT25` et `MAT26` changent — ce sont les **deux** familles » : trois nommées, deux comptées | **Révision** : tableau à **quatre** familles (`MAT19` ajoutée) |
| 26 | La § Vérification 3 saute la taille **7**, celle que le § Décision prend pour cas d'école | **Révision** : 7 ajouté, et le motif écrit |
| 27 | `grep … skill-34.md \| head` n'affiche **jamais** `skill-34.md` (le fichier de test rend >10 lignes) | **Révision** : deux commandes séparées, avec le motif |
| 28 | `run_in_background: true` a **deux** porteurs dans `commands/mature.md` (la phrase **et** le bloc `Agent({…})`), un seul est nommé | **Révision** : D2 nomme les deux, et le § Tests borne l'assertion d'absence à la **section** |
| 29 | `MAT26` porte « attendre les N notifications » ; le cas 3 le laisse tomber sans assertion d'absence | **Révision** : cinquième assertion au cas 3 |
| 30 | Les deux bornages d'Étape 4 prescrits par D3 (« seule mutation à cible fixe », bloc de constat d'id) ne sont couverts par aucune famille | **Révision** : troisième assertion au cas 5 |
| 31 | La § Vérification 4 est fichier-entier alors que D2 arbitre une **section** ; elle rougira à tort au premier spawn `true` légitime ailleurs | **Révision** : bornée par `sed` à `## Étape 5.5`, avec le motif |
| 32 | Deux puces du § Hors-scope portent sur le plafond de `mature.md`, de contenus différents | **Révision** : une seule clause, avec la condition de réouverture |
| 33 | `specs/skill-99.md` est déclaré touché mais **aucun test ni aucune vérification** ne constate le bandeau | **Révision** : cas 9 du § Tests **et** § Vérification 5 |
| 34 | Le bandeau est absent de `specs/skill-99.md` alors que le ticket est maturé — la passe de maturation a sauté son propre geste prescrit | **Révision** : D5bis le constate, le déclare item de portée et le fait poser par ce ticket |
| 35 | `blockedBy: SKILL-104` sérialise le lot sans rien acheter, et si le critère de SKILL-104 ne qualifie pas le bandeau, l'instruction de SKILL-101 contredit la règle dont il dépend | **Révision — découplage** : `blockedBy` retiré le 2026-09-03. Le critère de SKILL-104 s'est révélé ne **pas** qualifier le bandeau (sa condition 1 exige une convention citable par l'exécutant ; elle ne vit que dans `commands/mature.md`, qu'aucun prompt ne lit). Le bandeau redevient un item de portée ordinaire (D5bis) |
| 36 | Le lot livre en même temps la leçon (`\|\| true` de SKILL-101) et sa violation (`git grep -c` nu de SKILL-104) | **Sans objet après découplage** — reste à traiter dans SKILL-104 |

**Défense** — objection écartée :

| # | Objection | Défense |
|---|---|---|
| D | « Le § Problème annonce **quatre** défauts et D5 en livre un cinquième, constaté lors d'un autre run » | **Défendu** : D5 est bien annoncé — le § Portée le porte comme section à part entière, et son texte date et nomme le run qui l'a produit (`/mature SKILL-101 SKILL-104`, 2026-09-03). Renuméroter le § Problème en « cinq défauts » effacerait le fait que quatre viennent d'un run et le cinquième d'un autre, ce qui est précisément l'information utile |

## Escalades (D10)

### E1 (déclaration première passe) — le § Portée compte cinq familles neuves et en omet une
→ Traitée par SKILL-105 (2026-09-04).

**Source « première passe »** : l'implémenteur l'a déclarée dans son rapport initial,
avant la gate. Trois éléments, pas les cinq d'une escalade issue du registre — cette
source n'a ni numéro de finding ni « ce que la gate a trouvé », la gate n'ayant pas
encore eu lieu au moment de la déclaration.

**La contradiction, avec les deux clauses qui s'excluent.**

- Le **§ Portée**, tableau des fichiers, annonce pour
  `__tests__/mature-skill-coherence.test.js` : « `MAT15`, `MAT19`, `MAT25` et
  `MAT26` amendés ; **cinq familles neuves** (§ Tests, cas 2, 4, 5, 8 et 9) ».
- Le **§ Tests** compte **neuf** cas, dont le **cas 7** — « L'Étape 6 a son régime de
  re-maturation (D4) », quatre assertions sur les quatre lignes du tableau plus une
  assertion d'absence. Ce cas 7 n'est **ni** dans la liste des cinq familles neuves,
  **ni** parmi les quatre familles déclarées amendées.

Le cas 7 n'a donc aucune existence dans le § Portée : il n'est compté nulle part.
Le § Vérification 3(b) l'exige pourtant explicitement (parcourir les sept statuts du
modèle d'états), et le § Vérification 6 impose de constater rouge la mutation-témoin
des **neuf** cas.

**Le choix tranché par l'implémenteur, et pourquoi il est le plus conservatif.** Il a
créé une **sixième** famille neuve pour le cas 7, et l'a documenté en commentaire à
l'endroit concerné. C'est le choix conservatif : l'inverse — omettre la couverture
pour respecter le compte de « cinq » — aurait laissé le régime de l'Étape 6 sans
aucune assertion, alors que c'est le défaut (4) du § Problème et que rien avant ce
ticket ne le couvrait au-delà des quatre drapeaux de l'appel `mature`. Constat :

```bash
cd "<worktree>" && git show main:__tests__/mature-skill-coherence.test.js | grep -c "Étape 6"
```

**Les issues possibles, non tranchées.**

1. **Corriger le § Portée** : « **six** familles neuves (§ Tests, cas 2, 4, 5, 7, 8
   et 9) ». Le compte redevient vrai, le livrable ne bouge pas. C'est une
   réécriture du § Portée d'un ticket en cours de livraison.
2. **Ne rien corriger** et enregistrer l'écart ici seulement : le compte reste faux
   dans une spec qui sera `shipped`, mais l'escalade en garde la trace datée.
3. **Retirer le compte** du tableau et n'y laisser que la nature du changement
   (« familles neuves ; `MAT15`, `MAT19`, `MAT25`, `MAT26` amendés »), le § Tests
   restant seul porteur de l'énumération. Supprime la classe entière de ce défaut
   plutôt que sa seule occurrence — un compte dupliqué entre deux sections
   diverge à chaque ajout de cas.

**Diagnostic de méthode — contrôle 4.** « Relire ses propres clauses les unes contre
les autres. » Le § Portée et le § Tests de cette spec ont été écrits dans la même
passe, le second après le premier, et le compte du premier n'a pas été rejoué contre
l'énumération du second. Ce n'est pas un trou de la méthode : le contrôle 4 couvre
exactement ce cas, il n'a pas été appliqué. Aucun ticket `SKILL-NN` sur la méthode
n'est requis pour refermer cette escalade.

⚠️ **Récidive à noter, parce qu'elle porte le même numéro.** Le challenge du
2026-09-03 avait déjà relevé sur cette spec deux défauts de comptage — « § Tests
énumère six familles, § Vérification en exige cinq » et « `MAT15`, `MAT25` et
`MAT26` changent : ce sont les **deux** familles » (§ Challenge, objections 10 et 25).
Les deux ont été corrigés, et un troisième compte a survécu dans la section voisine.

**Arbitrage (2026-09-04).** Une issue **neuve**, hors des trois écrites ci-dessus, et
c'est une contrainte d'état qui l'impose : ce ticket est `shipped` depuis le constat
(constaté dans `backlog.json`), donc les issues **1** et **3** — corriger le compte,
retirer le compte — réécriraient une section d'une spec livrée, ce que la convention
« spec livrée = compte rendu daté » interdit (`commands/mature.md` § Étape 5) ; et
l'issue **2** laisserait le § Portée seul lu, et faux. Le geste retenu est le
**bandeau d'amendement adjacent** à la ligne du tableau — `⚠️ **Amendée par
[[SKILL-105]]**` — disant le compte réel (**six** familles neuves : cas 2, 4, 5,
**7**, 8 et 9) sans réécrire la ligne. Porté par [SKILL-105](skill-105.md), § Portée.

**Ce que l'arbitrage ne fait pas.** La récidive notée ci-dessus — trois défauts de
comptage sur la même spec — n'est pas mécanisée : aucune règle « un compte ne vit que
dans une seule section » n'est écrite ici. Le diagnostic vaut **contrôle 4**, pas
`aucun` : la méthode couvre exactement ce défaut, elle n'a pas été appliquée, et
aucun ticket `SKILL-NN` sur la méthode n'est dû.
