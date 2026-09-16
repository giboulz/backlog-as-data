---
id: SKILL-80
title: SKILL-76 E1 : ancrer le controle des dispositions sur main..HEAD au lieu de SHA_IMPL
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-08-28
---

# SKILL-80

> Ouvert le 2026-08-27 pour porter l'arbitrage de l'escalade **E1 (finding 2) de
> [[SKILL-76]]** (`specs/skill-76.md` § Escalades). La direction est **arbitrée** —
> voir § Correction attendue — mais elle sort des quatre issues que l'escalade
> posait : elle demande donc un banc d'essai avant d'être écrite.

## Symptôme

En régime « amendé/réécrit », la § C3 de SKILL-76 prescrit : « le SHA annoncé **doit
être `HEAD`** — il n'y a pas d'autre candidat légitime. Tout autre SHA annoncé est à
réclamer avant d'intégrer. »

Cette règle tombe dès qu'un **second commit licite** suit l'amend dans le même tour
de reprise. Le mode d'emploi de l'implémenteur en prévoit un : quand un finding est
classé **E2**, il ouvre un ticket par l'outil et doit committer la spec neuve et le
backlog **à part**, en `chore(backlog): new <id>`.

L'ordre est contraint, pas choisi — on n'amende pas un commit qui n'est plus la
pointe. L'implémenteur amende donc d'abord, commite le `chore(backlog)` ensuite, et
ses corrections se retrouvent en `HEAD~1`.

Ce que l'orchestrateur fait alors, en appliquant C3 à la lettre :

1. le prédicat rend « réécrit » (l'amend a bien eu lieu) ;
2. le SHA annoncé n'est pas `HEAD` → il « réclame la vraie disposition » à un
   implémenteur qui a rendu la bonne ;
3. le `show --stat HEAD` — la **seule** vérification que C3 lui laisse en régime
   réécrit — ne montre que la spec neuve et `backlog.json`, donc **zéro
   correction**, ce qui le confirme dans son accusation.

Le cycle se bloque sur un travail correct, et le contrôle censé attraper une
disposition mensongère en fabrique une fausse.

## Cause racine

**Le défaut n'est pas la règle « doit être `HEAD` » : c'est l'ancrage sur
`<SHA_IMPL>`.**

`<SHA_IMPL>` est le SHA relevé à l'Étape 6.1, avant la revue. Un amend, un rebase ou
toute réécriture le rend caduc — il ne désigne plus rien. Les deux régimes de C3
sont une tentative de rattraper cette caducité *après coup*, et chacun a son angle
mort : la plage `<SHA_IMPL>..HEAD` offre des commits étrangers en régime réécrit
(motif de SKILL-76), et `HEAD` seul est trop étroit en présence d'un second commit
licite (ce ticket).

## Correction attendue

**Direction arbitrée par l'utilisateur le 2026-08-27 : ancrer sur `main`, pas sur
`<SHA_IMPL>`.**

```bash
git -C "<WORKTREE_IMPL>" log --oneline main..HEAD
```

Ce sont **les commits propres à la branche du ticket**. Trois propriétés, à
vérifier au banc avant d'écrire quoi que ce soit :

1. l'ensemble est **bien défini quel que soit le régime** — amend, rebase, branche
   réécrite : il est calculé contre `main`, pas contre un SHA périmé ;
2. il **exclut l'historique de `main`** — donc un SHA ancien, ancêtre de `main`,
   n'y figure pas ;
3. il **exclut les branches sœurs** — le commit d'un ticket voisin n'est pas
   atteignable depuis `HEAD`. C'est le trou que l'issue 1 de l'escalade laissait
   ouvert (« un SHA emprunté au voisin est lui aussi ancêtre »), et que cet
   ancrage-ci ferme.

Le contrôle devient alors : le SHA annoncé doit appartenir à `main..HEAD`, et son
contenu se vérifie sur `show --stat <sha annoncé>` — jamais sur `show --stat HEAD`,
qui n'est le bon commit que par coïncidence.

⚠️ **Conséquence à mesurer, pas à présumer** : si cet ancrage tient, la construction
à deux régimes de C3 devient largement inutile — le prédicat
`merge-base --is-ancestor` ne servirait plus qu'à diagnostiquer, plus à brancher. La
maturation doit trancher si on simplifie C3 en conséquence ou si on garde les deux
régimes.

⚠️ **Cette direction n'est aucune des quatre issues écrites dans l'escalade.** Elle
vient de l'orchestrateur après sept cycles sur ce contrôle, et elle n'a **pas** été
rejouée au banc. Le § Vérification l'exige avant écriture.

⛔ Ne pas retirer le traitement de l'**exit 128** posé par SKILL-76 (SHA inconnu du
dépôt = mauvaise cible, ni ancêtre ni réécrit) : il est indépendant de cet ancrage
et reste nécessaire.

## Décisions (maturation du 2026-08-28)

### D1 — L'ancre devient `main..HEAD`, et elle est la seule

La puce du contrôle cesse d'exploiter `<SHA_IMPL>..HEAD`, **dans les deux régimes**.
L'ensemble légitime est, sans condition :

```bash
git -C "<WORKTREE_IMPL>" log --oneline main..HEAD
```

Le SHA annoncé doit **appartenir à cet ensemble** — c'est le seul critère
d'appartenance, et il ne dépend d'aucun état de réécriture.

### D2 — Le prédicat reste, mais ne branche plus rien

`merge-base --is-ancestor "<SHA_IMPL>" HEAD` est **conservé**, et son unique rôle
devient la détection de l'**exit 128** : `<SHA_IMPL>` inconnu du dépôt interrogé,
c'est-à-dire `<WORKTREE_IMPL>` mal résolu (le voisin, ou le dépôt de session
substitué au dépôt cible). Exit 128 = **STOP**, exactement comme aujourd'hui.

⛔ **Ce traitement de l'exit 128 ne se retire pas** (rappel du § Correction
attendue) : il est indépendant de l'ancrage, et reste nécessaire.

En revanche, la distinction **exit 0 / exit 1** cesse d'être un **branchement** :
elle ne commande plus deux conduites. Elle peut rester mentionnée comme
**diagnostic** (« la branche a-t-elle été réécrite depuis la revue ? »), jamais
comme aiguillage. C'est la réponse à l'avertissement « conséquence à mesurer, pas à
présumer » du § Correction attendue : **on simplifie**, la construction à deux
régimes de la § C3 de SKILL-76 disparaît.

### D3 — Le contenu se vérifie sur le SHA annoncé, jamais sur `HEAD`

`git -C "<WORKTREE_IMPL>" show --stat <sha annoncé>` (et son message). ⛔ Plus aucun
`show --stat HEAD` : ce n'est le bon commit que **par coïncidence**, et c'est
précisément ce qui fabriquait la fausse accusation du § Symptôme (`HEAD` portant le
`chore(backlog): new <id>`, donc zéro correction).

Corollaire : la règle « le SHA annoncé **doit être `HEAD`** » est **retirée**, et
remplacée par « le SHA annoncé doit appartenir à `main..HEAD` ».

### D4 — Ce que `main` désigne, et la seule brèche résiduelle

`main` est résolu **dans `<WORKTREE_IMPL>`** : c'est donc la branche `main` du dépôt
**cible**. Une référence de branche est partagée par tous les worktrees d'un même
dépôt — le `main` que voit le worktree de l'implémenteur est celui du checkout
vivant, pas une copie figée à la création du worktree. Un ticket voisin livré par
`/send` pendant le cycle avance donc ce `main` pour tout le monde, et ses commits
sortent de la plage.

⚠️ **Ce raisonnement est une déduction, pas une mesure** — c'est la question de banc
n° 5 du § Vérification. S'il est infirmé, l'implémenteur **s'arrête et escalade**
plutôt que d'écrire une variante non arbitrée (`origin/main`, `merge-base` à trois
points, `--fork-point`) : le choix de l'ancre appartient à l'utilisateur.

⛔ **Ne pas rendre l'ancre paramétrable**, ni introduire une variable de nom de
branche. Ce dépôt écrit `main` en dur partout dans le skill (Étapes 0, 3.5, 4.x) ;
un ticket sur le contrôle des dispositions n'est pas le lieu pour ouvrir cette
question.

## Portée

| Fichier | Geste |
|---|---|
| `commands/sdd-run-ticket.md` § Étape 6.6, **la seule puce** « Vérifie les `corrigé (<sha>)` avant de les recopier » → « Chaque ligne a exactement une disposition » | D1 + D2 + D3 : plage unique `main..HEAD`, prédicat réduit au détecteur d'exit 128, contenu vérifié sur le SHA annoncé |
| `__tests__/dispositions-control-coherence.test.js` | réécrire, **dans ce commit**, les assertions que ce ticket contredit (test 4, « deux puces `- **Régime …` distinctes ») ; conserver celles qui restent vraies (test 7, exit 128) ; ajouter la batterie du nouvel ancrage |
| `__tests__/skill-size-ceiling-coherence.test.js` | re-mesure de `PLAFOND_SKILL` **si et seulement si franchi**, jamais baissée, avec son bloc de commentaire **daté et attribué à SKILL-80** (exigé par le test T4 de `session-boundary-coherence.test.js`) |
| `specs/skill-76.md` § Escalades | marquer l'escalade traitée **par l'outil** : `node tools/backlog/backlog.mjs escalations close SKILL-76 --by SKILL-80 --date 2026-08-28` |
| `specs/skill-76.md` — **bandeaux d'amendement** (D5 ci-dessous) | trois sites mesurés, **ajout seul**, jamais de réécriture |

### D5 — `specs/skill-76.md` prescrit au présent ce que ce ticket retire

**Mesuré à la maturation le 2026-08-28.** SKILL-76 est une spec **livrée**, et trois
de ses sections portent au présent, à l'impératif, la construction que D1/D2/D3
suppriment :

| Site | Ce qu'il prescrit encore |
|---|---|
| § C3 — « ce que chaque régime autorise à écrire » | « le SHA annoncé **doit être `HEAD`** », et « ces deux régimes doivent être **écrits comme deux régimes** » |
| § Portée, ligne `commands/sdd-run-ticket.md` | « C1, C2, C3 — … les deux régimes et leur conduite » |
| § Vérification, points 3 / 4 / 5 | l'ordre prédicat-avant-plage, « les deux régimes sont écrits », et la non-régression de `log --oneline "<SHA_IMPL>..HEAD"` |

⚠️ **Amendée par [[SKILL-92]] (2026-08-28)** — la troisième ligne de ce tableau nomme
« § Vérification » alors que les contenus qu'elle décrit (l'ordre prédicat-avant-plage,
« les deux régimes sont écrits », la non-régression de `log --oneline
"<SHA_IMPL>..HEAD"`) sont ceux du § **Tests** de `specs/skill-76.md`, mot pour mot.
Les sites **réellement** bandeautés dans `specs/skill-76.md` sont § C2, § C3,
§ Portée et § Tests. Le § Vérification n'en reçoit **pas**, délibérément : ses
points 3/4/5 ne prescrivent pas la construction retirée et restent vrais. Le nom
fautif de la ligne ci-dessus reste inchangé, mot pour mot — voir `specs/skill-92.md`.

C'est **exactement** le défaut que [[SKILL-81]] traite dans le même lot sur
`specs/skill-53.md` et `specs/skill-56.md`, et qui a déjà coûté une escalade E1 à
SKILL-77. Le livrer ici serait le reproduire en connaissance de cause.

**Geste** : un bandeau `⚠️ **Amendée par [[SKILL-80]] (2026-08-28)** — …` **adjacent
à chacun des trois sites**, sur le modèle de `specs/skill-70.md` (SKILL-74) et selon
la même doctrine que SKILL-81 § D2.

⛔ **Ajout seul.** Le texte prescriptif reste **intact, mot pour mot** — une spec
livrée est un compte rendu daté ; on l'amende, on ne la corrige pas. Le diff de
`specs/skill-76.md` ne doit contenir que des lignes **ajoutées** (bandeaux) plus le
marqueur posé par l'outil.

⛔ **Exemption** : le § Escalades E1 de `specs/skill-76.md` **cite** ces
prescriptions pour les contester — c'est le récit de l'escalade que ce ticket
clôt, pas une consigne. Il ne reçoit **pas** de bandeau (même raisonnement que
SKILL-81 § D1).

⚠️ **Rejoue la mesure avant d'écrire** : `grep -n "doit être \`HEAD\`\|deux régimes\|Régime «" specs/skill-76.md`. Si un
quatrième site apparaît, il entre dans la portée, et le message de commit le dit.

### D6 — L'en-tête du test décrit C1/C2/C3 : il est prescriptif, il se met à jour

L'en-tête de commentaire de `__tests__/dispositions-control-coherence.test.js`
(≈ 38 lignes) **explique** la construction à deux régimes et renvoie à
« `specs/skill-76.md`, § Correction attendue, C1/C2/C3 ». Laisser cet en-tête intact
en réécrivant les assertions au-dessous produit un commentaire qui décrit un
dispositif disparu — la famille de défauts n° 2 de [[SKILL-91]] (SKILL-82, SKILL-88).
L'en-tête est **dans la portée** du fichier et se met à jour dans le même commit,
en conservant ce qui reste vrai (exit 128, bornage à la seule puce, mutations-témoins).

⚠️ `commands/sdd-run-ticket.md` pèse **exactement** `PLAFOND_SKILL` (93048 octets
normalisés LF, mesuré le 2026-08-28) : tout gain net de texte franchit le plafond,
la re-mesure est le cas probable, pas une éventualité. La simplification de D2 peut
aussi le faire **baisser** — dans ce cas ⛔ **ne pas baisser la constante** (règle du
dépôt : jamais baissée), se contenter du vert.

### Hors-scope

- **Les autres puces de l'Étape 6.6** (équation `U uniques = U disposés`, ligne
  « Escalade de spec (première passe) », gabarit du registre) et **toute**
  l'Étape 6.6.5 : arbitrées par SKILL-90 la veille, non rouvertes.
- **Réécrire le corps de `specs/skill-76.md`** : spec livrée, compte rendu daté.
  Seuls y entrent le marqueur posé par l'outil et les **bandeaux** de D5 — des
  **ajouts**, jamais une retouche du texte existant.
- **Rendre l'ancre paramétrable** (D4).
- **`prompts/*.md`** : SKILL-84 y travaille dans le même lot — ⛔ n'y touche pas.

## Tests

Tous dans `__tests__/dispositions-control-coherence.test.js`, **bornés à la seule
puce du contrôle** par `sectionEntre(…, '- **Vérifie les \`corrigé (<sha>)\` avant de
les recopier.**', '- Chaque ligne a exactement une disposition', …)` — jamais à
toute l'Étape 6.6, qui cite légitimement « corrigé » et des SHA d'exemple ailleurs
(en-tête du fichier ; ce dépôt s'est fait prendre deux fois, SKILL-66 finding 2 et
SKILL-70 finding 1).

1. **La plage prescrite est `main..HEAD`.** La puce prescrit
   `log --oneline main..HEAD` et ne prescrit **plus** `"<SHA_IMPL>..HEAD"` comme
   plage à exploiter. *Mutation-témoin : réintroduire `"<SHA_IMPL>..HEAD"` comme
   commande à jouer → rouge.*
2. **La vérification de contenu porte sur le SHA annoncé.** La puce prescrit
   `show --stat` sur le **SHA annoncé**, et ne prescrit **plus** `show --stat HEAD`.
   *Mutation : remettre `show --stat HEAD` → rouge.*
3. **La règle « le SHA annoncé doit être `HEAD` » a disparu.** *Mutation : la
   réintroduire → rouge.*
4. **Réécriture du test 4 de SKILL-76.** Son assertion (« deux puces
   `- **Régime …` distinctes, chacune portant sa propre conduite ») devient **fausse**
   par D2 : ce ticket la réécrit **dans le même commit**, il ne la supprime pas en
   silence — D8 du dépôt, un ticket réécrit lui-même les tests dont il contredit
   l'assertion. La nouvelle forme vérifie l'inverse : **aucun branchement de conduite
   sur exit 0 / exit 1**.
   ⚠️ Vérifier la **structure**, pas la présence de sous-chaînes — c'est le finding 3
   de la gate de SKILL-76, où cinq `toContain` étaient satisfaits par la forme même
   que la spec condamnait (0 assertion rouge sur 5, rejoué au banc).
5. **Non-régression exit 128.** Le test 7 de SKILL-76 reste vert **sans être
   retouché** : l'avertissement `⛔ Exit 128 n'est PAS le régime « amendé »` et le
   STOP subsistent dans la même puce. *Mutation : retirer l'avertissement → rouge.*
6. **Le cas de l'escalade est joué, pas décrit** (exigence du § Tests d'origine) :
   voir § Vérification, question de banc n° 4 — une branche où l'implémenteur a
   amendé **puis** ajouté un `chore(backlog): new <id>`, SHA des corrections en
   `HEAD~1`. Le résultat du banc est **rendu dans le message de commit** ; ⛔ ne pas
   le transformer en test unitaire qui fabriquerait un dépôt git dans la suite.
7. **Chaque assertion porte en commentaire la mutation-témoin qui doit la faire
   rougir** (convention du dépôt), **rejouée** avant le commit, pas seulement
   décrite.

## Vérification

⚠️ **Banc d'essai obligatoire AVANT écriture**, sur un dépôt jetable créé sous ton
scratchpad, en lecture seule vis-à-vis de tout dépôt réel, et **rendu dans le
message de commit** — même exigence que le § Vérification 3 de `specs/skill-76.md`,
pour la même raison : la direction de ce ticket n'est aucune des quatre issues
écrites dans l'escalade, et n'a jamais été rejouée.

Les six questions, chacune avec sa commande et son résultat observé :

1. `main..HEAD` après un `--amend` rend-il bien les commits de la branche ?
2. après un rebase sur une pointe qui a avancé ?
3. un commit d'une **branche sœur** y figure-t-il ? (attendu : **non**)
4. **le cas de l'escalade** : amend, **puis** `chore(backlog): new <id>` ; le SHA des
   corrections est en `HEAD~1` — y figure-t-il ? (attendu : **oui**, et c'est tout
   le ticket)
5. **D4** : `main` résolu depuis un **worktree** est-il bien la même référence que
   celle du checkout vivant du dépôt, et non un instantané figé à la création du
   worktree ? Si **non** → ⛔ **arrête-toi et escalade** (E1), n'écris pas de
   variante d'ancre.
6. `merge-base --is-ancestor` rend-il toujours **128** quand le SHA est inconnu du
   dépôt ? (le détecteur de D2 doit rester valide)

Puis, avant le commit :

- **chaque mutation-témoin du § Tests rejouée**, rouge constaté, restaurée ;
- `PLAFOND_SKILL` re-mesuré **si et seulement si** franchi, jamais baissé, bloc de
  commentaire daté et attribué ;
- **la suite entière est verte** (`npm test`), pas seulement les fichiers touchés ;
- **le commit est scopé** aux chemins du § Portée — `--only`, checkout vivant : ni
  `stash` ni `clean` ;
- `node tools/backlog/backlog.mjs escalations` : l'escalade de SKILL-76 n'est plus
  listée parmi les ouvertes.

## Escalades (D10)

### E1 (déclaration première passe) — le § D5 nomme « § Vérification » un contenu qui est celui du § Tests
→ Traitée par SKILL-92 (2026-08-28).

**La contradiction.** Le tableau du § D5 de cette spec (ligne 180) désigne le
troisième site à bandeauter comme :

> `§ Vérification, points 3 / 4 / 5` — l'ordre prédicat-avant-plage, « les deux
> régimes sont écrits », et la non-régression de `log --oneline "<SHA_IMPL>..HEAD"`

Les trois contenus décrits sont réels, mais ils sont les points **3, 4 et 5 du
§ Tests** de `specs/skill-76.md` (lignes 174-182), pas de son § Vérification. Le
§ Vérification de SKILL-76 ne porte aucune des trois prescriptions nommées. La
clause désigne donc une section, et son contenu en désigne une autre — les deux ne
peuvent pas être vraies ensemble.

Le même D5 impose par ailleurs de rejouer, avant écriture, le grep
`grep -n "doit être \`HEAD\`\|deux régimes\|Régime «" specs/skill-76.md`. Ce grep
pointe la **ligne 178**, qui est dans le § **Tests** — l'instrument prescrit par la
clause contredit le nom que la clause donne au site.

**Le choix tranché, et pourquoi il est le plus conservatif.** Bandeau posé au
§ **Tests**, là où les phrases sont réellement écrites — c'est l'exigence de forme
n° 1 de la doctrine du bandeau (« au point où la phrase est écrite, pas ailleurs »),
et c'est ce que l'instrument de D5 désigne. **Aucun quatrième bandeau au
§ Vérification** : ses points sont le compte rendu de ce que SKILL-76 a vérifié à sa
date, pas une prescription au présent de la construction retirée ; en poser un
sortirait des « trois sites mesurés » que D5 arrête, sans qu'aucune mesure ne le
demande.

Conservatif au sens de ce dépôt : ajouter un bandeau là où le texte n'est pas
prescriptif ferait du bruit sur un compte rendu daté ; ne pas en poser là où il
l'est reproduirait le défaut que le ticket ferme. Le choix retenu ne fait ni l'un
ni l'autre.

**Les issues possibles, non tranchées.**

1. **Bandeauter aussi le § Vérification** de `specs/skill-76.md` — si l'intention de
   D5 était de couvrir les deux sections, et de traiter un § Vérification qui
   énumère des contrôles portant sur la construction retirée comme lui aussi
   trompeur pour un lecteur descendant.
2. **Corriger le nom de la section dans D5** de cette spec — écarté de fait ici :
   `specs/skill-80.md` est la spec **du ticket en cours**, pas encore un compte rendu
   livré, mais la réécrire après coup effacerait la trace de l'erreur de maturation
   au lieu de la porter. C'est le motif même de cette escalade.
3. **Ne rien faire** — tenir que le bandeau posé au § Tests suffit et que le nom
   fautif dans D5 est sans conséquence, la mesure ayant été rejouée. C'est l'état
   livré ; il laisse dans la spec une clause qui désigne la mauvaise section.

⚠️ Cette escalade ne conteste **aucun** des arbitrages D1/D2/D3/D4 : elle porte
uniquement sur la désignation d'un site dans D5. Le finding 2 de la gate a par
ailleurs montré que le grep de D5 était lui-même trop étroit (le § C2 lui échappe) —
c'est un défaut distinct, corrigé dans le cycle, pas escaladé.
