---
id: SKILL-139
title: Recap de gate : dissocier afficher et armer le signal (iv), et remettre le transcrit cross-repo a la forme a deux blocs
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-18
---

# SKILL-139

## Problème

Ticket **traitant** des deux escalades E1 de [SKILL-134](skill-134.md), arbitrées
avec l'utilisateur le 2026-09-18. Les deux constats sont écrits en entier dans la
section `## Escalades (D10)` de `specs/skill-134.md` — avec leur preuve, leurs
issues et leur diagnostic de méthode — et ne sont pas recopiés ici : ce ticket
porte ce qui a été **tranché**, la spec de SKILL-134 porte ce qui a été
**constaté**.

⚠️ Les deux points touchent les mêmes fichiers et le **même** fichier de test
(`__tests__/recap-bandeau-gate-coherence.test.js`) : ils sont réunis dans un seul
ticket délibérément, pour qu'un seul cycle les traite au lieu de deux qui se
marcheraient dessus.

### Point 1 — dissocier « afficher » et « armer » (E1, finding 1 de SKILL-134)

Le signal (iv) de D2 — « une proposition affichée que l'utilisateur peut
override » — est **armé à chaque passe** de `/mature`, parce que la ligne
`Challenge  : cas <0|1|2|3> → <n> challenger(s) vierge(s)` est un champ
inconditionnel du bandeau et que le tableau de dosage rend toujours un cas, cas 0
compris. La gate est donc rendue à **100 %** des invocations, et la clause « aucun
signal → aucune question, le chemin est nominal » ne décrit aucun cas atteignable
pour ce skill. La friction que SKILL-134 existait pour supprimer y reste entière —
et désormais **sans défaut**, donc l'agent s'arrête pour de bon à chaque passe.

Constaté le 2026-09-18 sur le livré :

```bash
# ⚠️ Corrigé à la maturation : « arme la gate » est COUPÉ par le retour à la
# ligne dans le fichier (`arme la` / `gate**`, commands/mature.md l. 449-450),
# donc `grep -n "arme la gate"` rend ZÉRO — le moyen cité à l'ouverture ne
# constatait rien. On aplatit avant de chercher.
node -e "const s=require('fs').readFileSync('commands/mature.md','utf8');
         console.log(/arme la\s+gate/.test(s))"   # → true : la clause existe bien
grep -n "Challenge  :" commands/mature.md    # le champ, inconditionnel — celui-ci marche
```

**Arbitrage retenu — issue (d), ajoutée aux trois que l'escalade proposait** :
dissocier les deux gestes. La ligne `Challenge` **reste affichée** à toutes les
passes (c'est de l'information que l'utilisateur ne lit nulle part ailleurs), mais
(iv) n'**arme** la gate que lorsque la proposition porte un arbitrage réel — cas
de dosage ≥ 1, ou `review none` proposé. Un lot en cas 0 sans proposition `none`
retrouve alors le chemin nominal : bandeau, puis enchaînement dans le même tour.

Coût assumé, à écrire dans la décision : en cas 0, le dosage cesse d'être
overridable à la volée — demander un challenge sur un petit lot devient un geste
**avant** l'invocation, pas une réponse à une question.

### Point 2 — le transcrit cross-repo montre une forme périmée (E1, finding 3 de SKILL-134)

`steps/cross-repo.md`, § « Variante cross-repo », montre un récap en **un seul
bloc** qui se ferme sur sa question, sans en-tête de gate ni ligne de signal — la
forme que D1 de SKILL-134 a remplacée par deux blocs. Or l'Étape 4.5 de
`commands/sdd-run-ticket.md` fait lire ce fichier **EN ENTIER** juste avant
l'Étape 5 : l'agent cross-repo lit donc un exemple de la forme que ses propres
tests rougissent, immédiatement avant d'émettre son récap — et c'est le seul mode
où la gate mord réellement.

SKILL-134 avait déclaré ce fichier « aucune retouche » en hors-scope actif, et l'a
verrouillé positivement par un cas de test. Sa décision D5 n'avait arbitré que la
**présence** de l'arrêt dans ce transcrit — qui reste correcte, cross-repo armant
bien la gate — jamais sa **forme**.

**Arbitrage retenu — issue (a)** : élargir la portée. Le transcrit passe à la
forme à deux blocs, **en conservant sa question** ; D5, le § Hors-scope et le cas
de test correspondant de SKILL-134 sont amendés en conséquence — le cas doit
asserter la **forme**, et non plus la seule présence de la ligne.

⚠️ La maturation de ce ticket devra dire **où** ces amendements s'écrivent :
`specs/skill-134.md` est une spec livrée (`shipped`), donc un compte rendu daté —
la convention du dépôt est le bandeau posé en tête de la section supersédée, pas
la réécriture.

## Décision

> ⚠️ **Supersédé par SKILL-150** — **borné à ce que cette section tranche sur
> `(iv)` et sur la question du transcrit cross-repo** : `(iv)` quitte la gate
> sans remplaçant, donc son prédicat d'armement (D1) n'a plus de domicile ni
> d'objet — le dosage et la revue `none` sont des **décisions** du skill,
> affichées au bandeau (D1 de specs/skill-150.md) ; le « coût assumé » (D2) ne
> vaut plus pour le seul cas 0 mais pour **tous** les cas ; et le transcrit
> cross-repo (D3) ne garde **pas** sa question — cross-repo n'arme plus la gate,
> seul un dépôt **deviné** l'arme (D2 de specs/skill-150.md). Reste vivant : la
> ligne `Challenge` affichée à toutes les passes (D2), et la méthode des
> bandeaux de supersession (D4).

**D1 — Le prédicat d'armement de (iv) a UN domicile : la ligne du signal.** La
friction vient de ce que « afficher une proposition » et « armer la gate » sont
aujourd'hui le même geste. Ils sont dissociés :

> **(iv) n'arme la gate que lorsque la proposition porte un arbitrage réel** —
> cas de dosage **≥ 1**, ou `review none` proposé. Un lot en cas 0 sans
> proposition `none` n'arme pas (iv).

⛔ Ce prédicat s'écrit **dans la prose de la ligne `(iv)` du bloc de gate**, et
les deux sites amont y **renvoient** au lieu de le redire : la clause de l'Étape
5.5 (« afficher cette proposition arme la gate ») et le renvoi de l'Étape 6
(« même format que l'Étape 5.5 »). Deux formulations du même prédicat divergent,
et c'est le mode d'échec le plus récidivant de ce dépôt.

⚠️ **La clé du signal ne change pas.** `recap-bandeau-gate-coherence.test.js`
(R2) compare la **clé** — ce qui précède le premier tiret cadratin — au motif
ancré `/^proposition overridable$/`. Le prédicat s'écrit **après** le tiret.
Élargir la clé rougirait, et à juste titre.

**D2 — La ligne `Challenge` reste affichée à toutes les passes.** C'est de
l'information que l'utilisateur ne lit nulle part ailleurs, et le bandeau est
précisément ce qui informe sans demander. Seul l'**armement** devient
conditionnel.

**Coût assumé** : en cas 0, le dosage cesse d'être overridable à la volée —
demander un challenge sur un petit lot devient un geste **avant** l'invocation,
pas une réponse à une question. C'est le prix du chemin nominal retrouvé.

**D3 — Le transcrit cross-repo passe à la forme à deux blocs, en gardant sa
question.** `steps/cross-repo.md`, § « Variante cross-repo » : le récap devient
un **bandeau** (les lignes `Repo` / `Spec` / `Isolation`, sans question) puis un
**bloc de gate** portant son en-tête, la ligne de signal `(i) cross-repo — …` et
`Procéder ? (oui / non)`, suivi de `[utilisateur] oui`.

⚠️ La question **reste** : cross-repo est le seul signal qui arme la gate de
`/sdd-run-ticket` (R3 : `SIGNAUX_SDD` vaut exactement `{cross-repo}`), donc ce
transcrit montre le cas **anormal**, où l'arrêt est correct. Ce que D5 de
SKILL-134 avait tranché — la **présence** de l'arrêt — reste vrai ; seule sa
**forme** est corrigée.

**D4 — Les amendements de `specs/skill-134.md` passent par le bandeau de
supersession, jamais par la réécriture.** La spec est `shipped`
(`sed -n '1,7p' specs/skill-134.md`), donc un compte rendu daté. **Trois** sites
portent la décision supersédée, et pas un seul :

| Site | Ce qui devient faux |
|---|---|
| `## Décision`, D5 | « aucune retouche » — la forme du transcrit change |
| `## Hors-scope`, puce `steps/cross-repo.md` | idem, et la puce dit « (D5) » |
| `## Tests`, cas 6 | il asserte la **présence**, il doit asserter la **forme** |

Le geste est celui que `commands/mature.md` § Étape 5 prescrit, dans la forme
que le dépôt a réellement posée — `> ⚠️ **Supersédé par SKILL-139** — …`, en
blockquote, en tête de la section, éventuellement indenté quand il s'attache à
une puce (`__tests__/helpers/bandeau-supersession.js` durcit cette forme ;
`grep -rn "Supersédé par" specs/skill-134.md` montre les deux déjà posés par
SKILL-134 lui-même).

**D5 — R6 asserte la FORME, pas la seule présence.** Aujourd'hui elle vérifie
que `⚠️ CROSS-REPO`, `Procéder ? (oui / non)` et `[utilisateur] oui` sont
présents **dans cet ordre**. Elle doit vérifier en plus que le transcrit porte
un **en-tête de gate** et une **ligne de signal**, entre le bandeau et la
question — sans quoi le hors-scope actif protégerait une forme périmée.

**D6 — Le moyen de constat du § Problème est corrigé, pas retiré.** `grep -n
"arme la gate"` rendait zéro : la clause est coupée par le retour à la ligne.
La correction est écrite dans le § Problème avec son motif, parce que le défaut
— citer un moyen sans le rejouer — est du même genre que ceux que ce ticket
répare.

**D7 — Dépendance aval : SKILL-140.** Maturé et commité le 2026-09-18
(`git log --oneline -- specs/skill-140.md`), il se pose **sur** l'état que ce
ticket laisse : il ajoute un signal `(vi)` à la même liste fermée et un plancher
de dosage qui, à profondeur ≥ 2, porte le cas à ≥ 1 — donc arme (iv) par le
prédicat que D1 installe. Les deux tickets sont cohérents ; ce qui ne doit pas
arriver, c'est qu'un « nettoyage » de la prose de (iv) ici retire le membre
`dosage ≥ 1` sur lequel SKILL-140 s'appuie.

## Portée

Dépôt : `claude-config` (`$HOME/.claude`). **Trois fichiers**.

**1. `commands/mature.md` — § Récap avant effets de bord.** La prose de la ligne
`(iv)` du bloc de gate porte le prédicat D1 (`dosage ≥ 1`, ou `review none`
proposé). La **clé** reste `proposition overridable`, intacte. La puce `(iv)` de
« Ce qu'« oui » autorise » est relue contre le nouveau prédicat : elle décrit ce
qu'achète un « oui » **quand (iv) est armé**, ce qui reste vrai, mais la section
doit dire que (iv) peut désormais **ne pas** l'être.

**2. `commands/mature.md` — § Étape 5.5 et § Étape 6.** La clause de l'Étape 5.5
(« Afficher cette proposition **arme la gate** … signal (iv) », l. 449-451)
cesse d'être inconditionnelle et **renvoie** au prédicat de la ligne `(iv)`. Le
renvoi de l'Étape 6 (« Même format que l'Étape 5.5 ») est relu : il reste exact,
la proposition `none` armant bien (iv).

⛔ La ligne `Challenge  :` du bandeau (l. 658) n'est **pas** touchée — D2 : elle
reste un champ inconditionnel.

**3. `steps/cross-repo.md` — § « Variante cross-repo ».** Le transcrit passe à
la forme à deux blocs (D3), question conservée.

⚠️ **Plafond.** `steps/` est sous `PLAFOND_STEPS`
(`__tests__/skill-size-ceiling-coherence.test.js`). Constat au 2026-09-18 :

```bash
cd "$HOME/.claude" && node -e "
const fs=require('fs');let t=0;
for(const f of fs.readdirSync('steps'))t+=fs.readFileSync('steps/'+f,'utf8').replace(/\r\n/g,'\n').length;
console.log(t);"
```

→ **24 882** octets pour un plafond de **25 785** : marge de **903**, l'ajout
étant de l'ordre de 150. Aucun rehaussement attendu. ⛔ S'il l'était, le
rehausser reste une **décision de portée** (`rules/maturation.md`, § Portée
conventionnelle, condition 3), avec sa re-mesure documentée dans le fichier de
plafond — jamais un geste conventionnel.

⚠️ **Amendé par la re-maturation de SKILL-139 du 2026-09-20** — fermeture sur place
de ses deux escalades E1. Le paragraphe ci-dessus est **faux**, et il est conservé tel
quel : une spec livrée est un compte rendu daté, pas un contrat vivant. Ce qu'il
fallait lire :

- le moyen de constat cité somme des unités **UTF-16** (`.length`), là où
  `mesureFichier` somme des **octets UTF-8** — d'où les 903 octets de marge annoncés ;
- `steps/` valait **25785** octets avant ce ticket, soit **exactement** l'ancien
  plafond : la marge était **nulle**. Le rehaussement à **25950** était donc
  inévitable, et il est **entériné** — `__tests__/skill-size-ceiling-coherence.test.js`
  est un **cinquième** fichier de la portée de ce ticket ;
- la marge nulle n'est **pas** un défaut : c'est la doctrine du dépôt
  (SKILL-91/93/94/100/109/127), et les **cinq** plafonds y sont à marge nulle. Le
  plafond est un cliquet qui force chaque croissance à être une décision re-mesurée.

⛔ Le seul oracle est `npx vitest run skill-size-ceiling`. ⛔ Ne jamais
pré-additionner la croissance d'un ticket voisin non livré (contrôle 6 de
`rules/maturation.md`) : le second livré re-mesure sur l'état réel de `main` au moment
de son commit — règle déjà posée pour SKILL-134/SKILL-135, citée dans le fichier de
plafond au-dessus de `PLAFOND_SKILL`.

**4. `__tests__/recap-bandeau-gate-coherence.test.js`.** Famille **R6 amendée**
(D5) et famille neuve pour le prédicat D1 — qu'**aucun** test ne verrouille
aujourd'hui (`grep -rn "arme la" __tests__/*.js` ne rend rien sur `/mature`),
ce qui est précisément pourquoi la clause a pu rester inconditionnelle.

⛔ **Hors § Portée par convention** (`rules/maturation.md`, § « Portée
conventionnelle ») : les **trois bandeaux de supersession** de `specs/skill-134.md`
(D4). Le dépôt les prescrit sans latitude ; leur présence au diff n'est pas un
dépassement.

## Hors-scope

- **`commands/sdd-run-ticket.md`, § Récap.** Sa gate est déjà à la forme à deux
  blocs et son unique signal est `cross-repo` (R3, vert). Seul le **transcrit**
  de `steps/cross-repo.md` était périmé. Aucune retouche — et c'est un
  hors-scope **actif** : R3 l'asserte déjà positivement.
- **Le nombre de signaux de la gate de `/mature`.** Il reste à **cinq** ici. Le
  sixième est le sujet de SKILL-140 (D7), pas de celui-ci : les deux tickets
  partagent le fichier de test, et les mêler ferait exactement ce que le
  § Problème dit vouloir éviter.
- **Le tableau de dosage de l'Étape 5.5.** Ce ticket change **quand une
  proposition arme**, jamais **quel cas est proposé**. Les quatre lignes du
  tableau, leurs déclencheurs et l'indexation sur la taille du lot sont
  inchangés — MAT25 reste verte sans amendement.
- **`commands/reflect.md` et `commands/improve-skill.md`** — hors-scope actif de
  SKILL-134 (D8), asserté positivement par son § Tests 7. Rien ici ne les
  concerne, et le geste « nettoyer par symétrie » est le même piège.
- **L'unification des deux familles de bandeau** (`Supersédé par` / `Amendée
  par`) — sujet déclaré de SKILL-88, pas d'ici.

## Tests

> ⚠️ **Supersédé par SKILL-150** — **borné aux cas 1 à 6 et 9 à 11** : `(iv)` a
> quitté la gate sans remplaçant (D1 de specs/skill-150.md) — il n'a plus ni
> clé, ni prose, ni prédicat d'armement, et le « Reste vivant : la clé ancrée
> `/^proposition overridable$/` » des bandeaux du cas 2 ne tient plus. Le
> chemin nominal n'a **aucune** question, quel que soit le dosage, et le coût
> assumé couvre tous les cas, plus le seul cas 0 (cas 5 et 6). Le transcrit
> cross-repo ne porte plus d'en-tête de gate, de signal, de question ni de
> réponse : bandeau, puis enchaînement du cycle — `(i)` ne s'arme plus que sur
> un dépôt **deviné**, sous la clé `dépôt ambigu` (D2, cas 9 à 11). Reste
> vivant : les cas 7, 8 et 12 à 14.

> ⚠️ **Supersédé par SKILL-236** : `(i)` a quitté la gate avec la gate
> elle-même — un id ambigu fait échouer `resolve` ; le chemin nominal reste
> sans question, et le dosage n'a plus de gate à ne pas désarmer.

Tous dans `__tests__/recap-bandeau-gate-coherence.test.js`. Chaque cas nomme en
commentaire la mutation qui doit le faire rougir.

**Prédicat d'armement (D1) — famille neuve**

1. **La ligne `(iv)` porte le prédicat dans sa PROSE.** Les deux membres
   (`dosage ≥ 1` et `review none`) sont présents après le tiret cadratin. Une
   assertion par membre — une assertion unique les laisserait disparaître à
   moitié. ⚠️ Témoin : retirer le membre `dosage ≥ 1` → rouge (c'est celui dont
   SKILL-140 dépend).
2. **La CLÉ de (iv) est inchangée.** R2 est rejouée : `attendreSignaux` compare
   toujours la clé à `/^proposition overridable$/`, et la liste vaut toujours
   exactement cinq signaux. ⚠️ Témoin : écrire le prédicat **avant** le tiret
   (élargir la clé) → rouge.
   > ⚠️ **Supersédé par SKILL-140** — **borné au COMPTE** (« la liste vaut
   > toujours exactement **cinq** signaux ») : elle en vaut désormais **six**,
   > le sixième étant `(vi) profondeur d'escalade` (D5 de specs/skill-140.md),
   > et le `it()` que cet item décrit est réécrit en conséquence. Reste vivant :
   > la clé ancrée `/^proposition overridable$/`, l'égalité d'ensembles, et la
   > mutation-témoin de l'élargissement de clé, que SKILL-140 ne relâche pas.

   > ⚠️ **Supersédé par SKILL-141** — **borné au COMPTE, encore** : trois signaux
   > ont quitté la liste (`(ii)`, `(iii)`, `(v)`), qui n'en vaut plus le nombre
   > qu'aucun de ces deux bandeaux ne fige désormais. Le `it()` que cet item
   > décrit ne NOMME plus de compte du tout — le mot-compte se dérive de la liste
   > réellement présente, des deux côtés (skill et test). Reste vivant, et
   > inchangé : la clé ancrée `/^proposition overridable$/`, l'égalité
   > d'ensembles assertée par `attendreSignaux`, et la mutation-témoin de
   > l'élargissement de clé.

   > ⚠️ **Supersédé par SKILL-142** — **borné à l'APPARTENANCE de `(vi)`**, que
   > les deux bandeaux ci-dessus laissaient intacte : le premier le nomme « le
   > sixième » et le second ne corrige que le COMPTE. Le signal `profondeur
   > d'escalade` a depuis QUITTÉ la liste, qui ne porte plus que `(i)` et `(iv)`.
   > Reste vivant, et inchangé : la clé ancrée `/^proposition overridable$/`,
   > l'égalité d'ensembles assertée par `attendreSignaux`, et la mutation-témoin
   > de l'élargissement de clé.
3. **Le prédicat n'a qu'UN domicile.** La clause de l'Étape 5.5 **renvoie** à la
   ligne `(iv)` et ne réécrit ni « ≥ 1 » ni « review none ». ⚠️ Témoin : recopier
   le prédicat dans l'Étape 5.5 → rouge. C'est l'assertion qui empêche la
   divergence silencieuse entre deux formulations.
4. **L'Étape 5.5 ne dit plus que l'affichage arme inconditionnellement.** ⚠️
   Témoin : rétablir « Afficher cette proposition **arme la gate** … » sans
   condition → rouge. ⚠️ Le motif du test **aplatit les blancs** (`\s+`) : la
   phrase est coupée par un retour à la ligne dans le fichier, et un motif
   littéral `arme la gate` serait **vert d'office**, donc faux (c'est le défaut
   exact que D6 corrige dans le § Problème).
5. **Le cas 0 sans proposition `none` est nommé comme chemin nominal** — bandeau
   puis enchaînement dans le même tour, sans question. ⚠️ Témoin : supprimer la
   phrase → rouge : la clause « aucun signal → aucune question » redeviendrait
   sans cas atteignable.
6. **Le coût est écrit.** La section dit qu'en cas 0 le dosage cesse d'être
   overridable à la volée. ⚠️ Témoin : retirer la phrase → rouge : un arbitrage
   dont le prix n'est pas écrit se re-litige au premier agacement.
7. **La ligne `Challenge` du bandeau reste inconditionnelle** (D2). ⚠️ Témoin :
   la rendre conditionnelle au dosage → rouge.
8. **Le bandeau ne pose toujours aucune question** — R1 rejouée contre la
   section amendée. ⚠️ Témoin : supprimer ce cas → une régression de R1
   introduite par cet amendement passerait inaperçue.

**Transcrit cross-repo (D3, D5) — R6 amendée**

9. **R6 asserte la FORME : bandeau, puis en-tête de gate, puis signal, puis
   question, puis réponse**, dans cet ordre. Les trois ancres actuelles
   (`⚠️ CROSS-REPO`, `Procéder ? (oui / non)`, `[utilisateur] oui`) sont
   **conservées** ; deux s'ajoutent. ⚠️ Témoin : retirer la ligne de signal du
   transcrit → rouge.
10. **La question est toujours là** (hors-scope actif de SKILL-134, maintenu).
    ⚠️ Témoin : retirer `Procéder ? (oui / non)` de `steps/cross-repo.md` →
    rouge. C'est l'assertion qui empêche le nettoyage par symétrie, et ce ticket
    ne la relâche pas.
11. **Le signal du transcrit est `cross-repo`, et lui seul.** Cohérent avec R3
    (`SIGNAUX_SDD` = `{cross-repo}`). ⚠️ Témoin : ajouter un second signal au
    transcrit → rouge.
12. **Le titre et le commentaire de R6 disent la forme**, pas la seule présence.
    Assertion sur le **texte du fichier de test** : sans elle, R6 asserterait la
    forme en se décrivant comme un test de présence. ⚠️ Témoin : laisser le
    commentaire « contient toujours … » seul → rouge.

**Supersession (D4)**

13. **Les trois sites de `specs/skill-134.md` portent un bandeau nommant
    SKILL-139**, détecté par le helper partagé
    `__tests__/helpers/bandeau-supersession.js` — jamais par un motif recopié.
    Une assertion **par site** (`## Décision`/D5, `## Hors-scope`, `## Tests`).
    ⚠️ Témoin : retirer l'un des trois → rouge, en nommant le site.
14. **Ce fichier de test importe le helper.** Il figure déjà dans
    `FICHIERS_MIGRES` de `commands-shape-coherence.test.js` (famille Q1) : le
    cas 13 doit passer par le helper, pas par une regex locale, sinon Q1 devient
    un verrou vide sur ce fichier. ⚠️ Témoin : réécrire le motif en dur ici →
    rouge (Q1).

**Rejoués, non modifiés, et nommés comme condition de sortie** : R2 (les cinq
signaux et leurs clés), R3 (`/sdd-run-ticket`, signal unique), R4 (aucun défaut
« oui »), MAT25 (le tableau de dosage, intact), et Q1 de
`commands-shape-coherence.test.js`.

## Vérification

Dans le worktree du ticket. ⚠️ Les worktrees de ce dépôt vivent **hors** de son
arborescence (`CLAUDE.md` global, § « Environnement de test ») et `node_modules/`
y est gitignoré : `npm install` y est un **préalable réel**. ⛔ Ne pas chercher
cette preuve dans `preflight resolve` : son champ `worktreePath` n'est calculé
qu'en **cross-repo** et vaut `null` en same-repo. Constat correct :

```bash
cd "$HOME/.claude" && git worktree list
```

Puis, dans le worktree, constater plutôt que présumer :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

Échec → `npm install` dans CE worktree, puis :

```bash
npm test
```

Suite **entière** verte, sans exception. Les fichiers concernés, à jouer aussi
isolément pendant le cycle :

```bash
npm test -- recap-bandeau-gate
npm test -- commands-shape
npm test -- skill-size-ceiling
npm test -- mature-skill
```

Le plafond de `steps/` est re-constaté **après** l'ajout, pas estimé avant :

```bash
cd "$HOME/.claude" && node -e "
const fs=require('fs');let t=0;
for(const f of fs.readdirSync('steps'))t+=fs.readFileSync('steps/'+f,'utf8').replace(/\r\n/g,'\n').length;
console.log(t, '/ 25785');"
```

⚠️ **Amendé par la re-maturation de SKILL-139 du 2026-09-20.** La commande ci-dessus
n'est **pas** rejouable : elle somme des unités UTF-16 et cite un plafond périmé
(`25785`, désormais `25950`). Le seul oracle du dépôt est `npx vitest run
skill-size-ceiling` ; pour un constat chiffré, sommer
`Buffer.byteLength(contenu.replace(/\r\n/g,'\n'),'utf8')` sur `steps/`, et le comparer
à `PLAFOND_STEPS` lu dans le fichier de plafond — jamais à une valeur recopiée ici.

Enfin, le prédicat D1 est **rejoué à la main** sur les deux régimes qu'il sépare,
puisque aucun test ne peut observer un agent en train de s'arrêter :

- un lot de **1 sans signal** (`/mature <un ticket ordinaire>`) → le bandeau
  s'affiche, **aucune question**, la passe enchaîne dans le même tour ;
- un lot de **3 à 5** (cas 1) → le bandeau s'affiche **et** la gate est rendue.

⚠️ Ce constat se fait sur une invocation réelle, pas en lisant le skill : c'est
exactement la distinction que le § Problème reproche à SKILL-134 d'avoir
manquée.

## Escalades (D10)

### E1 (finding 2, et déclaration de première passe) — le rehaussement de `PLAFOND_STEPS` est une décision de portée, hors du § Portée de ce ticket
→ Traitée sur place (2026-09-20).

**Ce que la gate a trouvé.** Les trois relecteurs ont remonté, indépendamment, que
le commit `13bb32e` rehausse `PLAFOND_STEPS` de `25785` à `25950`
(`__tests__/skill-size-ceiling-coherence.test.js:975`) dans un fichier que le
§ Portée de cette spec n'énumère pas — il en liste quatre, et celui-ci n'en fait
pas partie. Le § Portée avait pourtant anticipé le cas nommément :

> ⛔ S'il l'était, le rehausser reste une **décision de portée**
> (`rules/maturation.md`, § Portée conventionnelle, condition 3), avec sa
> re-mesure documentée dans le fichier de plafond — jamais un geste conventionnel.

La projection de `rules/maturation.md` dans le mode d'emploi de l'implémenteur
range explicitement « rehausser un plafond de taille » **dans** le § Portée par la
condition 3 : scinder le fichier, réduire le contenu ou escalader sont des
alternatives réelles.

**La contradiction, citée des deux côtés.** Deux clauses du même § Portée
s'excluent une fois le dépôt mesuré :

1. « **3.** `steps/cross-repo.md` — Le transcrit passe à la forme à deux blocs
   (D3) » — obligatoire, et impossible sans ajouter au moins deux lignes
   (en-tête de gate + ligne de signal).
2. « → **24 882** octets pour un plafond de **25 785** : marge de **903**, l'ajout
   étant de l'ordre de 150. Aucun rehaussement attendu. »

La clause 2 est **fausse** : la marge réelle était **nulle**. Moyen de constat,
rejouable depuis un worktree du ticket — il somme des **octets UTF-8**, comme
`mesureFichier` du fichier de plafond, et non des unités UTF-16 :

```bash
node -e "
const {execSync}=require('child_process');
function mesure(ref){
  const noms=execSync('git ls-tree --name-only '+ref+' steps/',{encoding:'utf8'}).trim().split('\n');
  let t=0; for(const n of noms){ const b=execSync('git show '+ref+':'+n,{encoding:'buffer'}); t+=Buffer.byteLength(b.toString('utf8').replace(/\r\n/g,'\n'),'utf8'); }
  return t;
}
console.log('main', mesure('main'), '| HEAD', mesure('HEAD'));"
```

Constaté le 2026-09-18 : `main` = **25785** octets — soit **exactement** l'ancien
plafond, marge nulle — et `HEAD` = **25950**, soit **+165**. Le commentaire
préexistant du fichier de plafond le disait déjà (« le dossier atteint EXACTEMENT
ce plafond (marge nulle) ») ; c'est le moyen de constat de la spec qui l'a masqué.

**Le choix tranché par l'implémenteur en première passe**, déclaré par lui et non
découvert après coup : rehausser `PLAFOND_STEPS` à **25950**, re-mesuré après
rédaction définitive (jamais estimé par delta), avec dans le fichier de plafond un
commentaire nommant SKILL-139, le motif, le `+165` et l'avertissement de ne plus
re-constater ce plafond avec `.length`. Motif de conservatisme : l'alternative —
raboter 165 octets ailleurs dans `steps/` — aurait supprimé du contenu qu'aucune
décision ne demande de supprimer, dans un fichier lu à chaque cycle cross-repo.

**Pourquoi ni l'implémenteur ni l'orchestrateur ne pouvaient le corriger.** Les
deux seules issues sont des décisions de *quoi* : renoncer au rehaussement suppose
de retrancher du contenu ou de scinder `steps/` ; l'inscrire au § Portée suppose de
réécrire le contrat de ce ticket en le mettant en œuvre. C'est un défaut
d'**autorité**, pas de capacité.

**Les issues possibles, non tranchées.**

- **(a)** Entériner le rehaussement : amender le § Portée de cette spec pour y
  inscrire `__tests__/skill-size-ceiling-coherence.test.js` comme cinquième
  fichier, et remplacer la clause « Aucun rehaussement attendu » par la mesure
  réelle. Coût : la spec d'un ticket `merged` est amendée après coup — le bandeau
  d'amendement s'applique.
- **(b)** Refuser le rehaussement : ouvrir un ticket qui retranche ≥ 165 octets de
  `steps/`, ou qui scinde le dossier, et rétablir `PLAFOND_STEPS` à `25785`. Coût :
  supprimer du contenu qu'aucune décision ne demande de supprimer, ou un chantier
  de découpage qu'aucun ticket ne porte aujourd'hui.
- **(c)** Traiter le plafond lui-même : ce garde-fou à marge nulle bloque, par
  construction, tout ticket qui touche `steps/`. Un ticket dédié pourrait décider
  si `steps/` doit rester sous un plafond unique.

**Diagnostic de méthode (`rules/maturation.md`) : contrôle 1**, tranché le
2026-09-20. Ce n'est pas le contrôle 7 : un moyen de constat **était** cité. C'est le
contrôle 1 — « grep le nom, pas seulement ses porteurs connus ; un porteur non grepé
est un porteur non vu ». Le fichier de plafond portait **déjà**, avant ce ticket, la
trace de cette erreur exacte commise sur un ticket antérieur :

```bash
cd "$HOME/.claude" && git show 13bb32e~1:__tests__/skill-size-ceiling-coherence.test.js | sed -n '556,557p'
```

→ « avec `Buffer.byteLength` — la PREMIÈRE maturation de ce ticket avait mesuré en
unités de code UTF-16 avec `.length` et annoncé 3584 octets de marge qui… ». Greper
`PLAFOND_STEPS` avant d'écrire le § Portée aurait rendu d'un coup l'instrument, la
doctrine de marge nulle et l'avertissement décrivant le piège. La méthode avait le
contrôle qu'il fallait : la réponse n'est **pas** `aucun`, et aucun ticket `SKILL-NN`
sur la méthode n'est dû.

### E1 (finding 5) — le moyen de constat du plafond, dans cette spec, compte des unités UTF-16
→ Traitée sur place (2026-09-20).

**Ce que la gate a trouvé.** Deux blocs de cette spec — § Portée (⚠️ Plafond) et
§ Vérification (« Le plafond de `steps/` est re-constaté **après** l'ajout ») —
prescrivent de sommer `readFileSync(…,'utf8').length` et d'afficher « / 25785 ».
Les deux sont faux sur les deux termes : l'instrument (unités UTF-16, là où
`mesureFichier` somme des octets UTF-8) et la valeur du plafond, qui vaut
désormais `25950`. Un lecteur qui rejoue le bloc du § Vérification lit
`25037 / 25785` et en conclut qu'il reste 748 octets de marge, là où il n'en reste
**aucun**. Le piège se rejoue à l'inverse pour qui voudra ajouter du contenu à
`steps/` en se croyant sous le plafond.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** La correction vit
**entièrement** dans cette spec, et aucun autre emplacement ne satisfait ce que le
finding demande — il reproche précisément que la correction ne vive que dans un
commentaire de test. Or corriger une clause de la spec en la mettant en œuvre est
exactement ce que l'interdit E1 borne. Le commit `1d31df3` a donc laissé les deux
blocs intacts.

**Les issues possibles, non tranchées.**

- **(a)** Corriger les deux blocs de cette spec : instrument (`Buffer.byteLength`
  sur le contenu UTF-8, normalisé LF) et valeur du plafond, alignée sur ce que
  l'arbitrage du finding 2 aura décidé. Cette issue est **couplée** à celui-ci : la
  valeur à écrire dépend de (a), (b) ou (c) ci-dessus.
- **(b)** Ne rien corriger dans cette spec — une spec livrée est un compte rendu
  daté — et porter la correction uniquement dans le fichier de plafond, où le
  commentaire de `1d31df3` la porte déjà. Coût : le § Vérification de ce ticket
  reste non rejouable, et c'est le premier endroit où le lecteur suivant ira.
- **(c)** Sortir le moyen de constat de cette spec et le loger une seule fois dans
  le fichier de plafond, les specs y renvoyant. Coût : un ticket de plus, sur un
  motif (« un seul domicile pour un moyen de constat ») que ce dépôt applique déjà
  aux prédicats.

**Diagnostic de méthode (`rules/maturation.md`) : contrôle 1**, tranché le
2026-09-20, pour la même raison que l'entrée précédente dont cette escalade est la
face « compte rendu » : les deux se referment par le même amendement de spec. Pas de
ticket `SKILL-NN` sur la méthode.
