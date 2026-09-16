---
id: SKILL-76
title: Controle des dispositions : la plage log SHA_IMPL..HEAD ne detecte pas un amend et peut offrir les commits du voisin
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-08-25
---

# SKILL-76

## Symptôme

À l'Étape 6.6, le contrôle qui vérifie les dispositions `corrigé (<sha>)` de
l'implémenteur — **la seule colonne du registre qui reste déclarée par lui** — repose
sur une plage git, et sur une note **factuellement fausse** à propos de cette plage.

`commands/sdd-run-ticket.md`, § Étape 6.6 :

```bash
git -C "<WORKTREE_IMPL>" log --oneline "<SHA_IMPL>..HEAD"
```

> « Note qu'après un `git commit --amend`, `<SHA_IMPL>` n'est plus atteignable : dans
> ce cas la commande sort en **erreur** et le commit amendé est à confronter à
> `git -C "<WORKTREE_IMPL>" show --stat HEAD`. »

**Cette commande ne sort pas en erreur.** Mesuré le 2026-08-25, cycle SKILL-70
(cross-repo vers `claude-config`), où l'implémenteur a **amendé** son commit
(`5aec937` → `1dfdd62`) au lieu d'en ajouter un :

| Moment | Commande | Sortie réelle |
|---|---|---|
| Étape 6.6, avant `/send` | `git log --oneline 5aec937..HEAD` | **exit 0**, une ligne : le commit amendé — indiscernable d'un commit ajouté |
| après le rebase de `/send` | la même | **exit 0**, **six** lignes, dont quatre appartenant à **d'autres tickets** (les deux `fix(SKILL-67)`, `docs(SKILL-67): escalade E1`, et les hooks `chore(backlog)`) |

L'orchestrateur applique donc un contrôle qu'il croit discriminant, obtient une
sortie plausible, et publie « vérifié » — c'est ce qui s'est passé sur SKILL-66 le
même jour, dont les six dispositions `corrigé (0f7aef8)` ont été annoncées vérifiées
alors que le contrôle ne pouvait pas distinguer l'amend du commit ajouté.

⚠️ **La gravité n'est pas dans le registre publié — elle est sur disque.** L'Étape
6.8 **persiste** le `ref` de chaque finding `corrigé` dans `~/sdd-metrics`, pour
toujours, dans un fichier que plus personne ne relira. Un contrôle qui laisse passer
une disposition fausse écrit cette fausseté définitivement.

## Cause racine

`A..HEAD` **n'est pas** « les commits ajoutés depuis A ». C'est « tout ce qui est
atteignable depuis `HEAD` et pas depuis `A` ». Les deux coïncident **uniquement**
quand `A` est un ancêtre de `HEAD` — précisément la condition qu'un `--amend` (ou un
rebase) détruit, et que la plage ne signale pas : elle rend simplement autre chose,
sans rien dire.

Deux régimes, que la note du skill confond en un seul :

1. **`<SHA_IMPL>` est ancêtre de `HEAD`** (cas nominal) → la plage veut dire ce que
   le skill lui fait dire. Le contrôle est valide.
2. **`<SHA_IMPL>` n'est plus ancêtre** (amend, rebase, branche réécrite) → la plage
   ne veut plus rien dire, **et sort quand même 0**. Plus la pointe s'éloigne, plus
   elle rend de commits étrangers — jusqu'à offrir ceux du voisin comme des
   `corrigé (<sha>)` parfaitement plausibles.

Ce qui discrimine réellement, mesuré au même banc :

```bash
git -C "<WORKTREE_IMPL>" merge-base --is-ancestor "<SHA_IMPL>" HEAD
```

exit **0** = ancêtre (régime 1) · exit **1** = plus ancêtre (régime 2). C'est un
prédicat, pas une plage : il répond à la question posée, et il y répond par son code
de sortie.

⚠️ **Ce qui n'est PAS la cause racine : l'implémenteur qui amende.** Amender est
licite et le skill le prévoit ailleurs sans réserve (§ « Le `<sha_final>` se relève
APRÈS le rebase », point 1 : « commit `fix(…)` ajouté, **ou commit amendé** »). Le
défaut est dans le contrôle, pas dans le geste contrôlé — ce ticket n'interdit pas
l'amend.

## Correction attendue

### C1 — la note fausse disparaît

La phrase « dans ce cas la commande sort en erreur » est **retirée**. Elle est fausse,
et c'est elle qui a fait croire le contrôle auto-signalant.

### C2 — le prédicat d'abord, la plage ensuite

⚠️ **Amendée par [[SKILL-80]] (2026-08-28)** — cette section **ne prescrit plus
l'état courant**, et c'est le bloc `bash` ci-dessous qu'il faut cesser de lire comme
une procédure : la plage `<SHA_IMPL>..HEAD` (2a) et le `show --stat HEAD` (2b) sont
tous deux **retirés**, avec le ⛔ « en régime 2b, ne lis pas la plage » qui les
départageait. Le prédicat, lui, **reste** — mais son seul rôle est désormais de
détecter l'exit 128 (`<WORKTREE_IMPL>` mal résolu) : l'exploitation qui suit ne
« diffère » plus « selon le régime », elle est unique. Voir specs/skill-80.md,
D1/D2/D3. Le texte ci-dessous n'est pas réécrit : il reste ce que ce ticket avait
décidé à sa date.

Le contrôle passe en deux temps, dans cet ordre : d'abord `merge-base --is-ancestor`,
qui dit **dans quel régime on est** ; ensuite seulement l'exploitation de la sortie,
qui diffère selon le régime.

```bash
# 1. dans quel régime suis-je ? exit 0 = ancêtre, exit 1 = amendé/réécrit
git -C "<WORKTREE_IMPL>" merge-base --is-ancestor "<SHA_IMPL>" HEAD
# 2a. régime « ancêtre » : la plage veut dire « ajoutés depuis la revue »
git -C "<WORKTREE_IMPL>" log --oneline "<SHA_IMPL>..HEAD"
# 2b. régime « amendé » : la plage ne veut RIEN dire — ne la lis pas.
#     Le travail relu ET ses corrections sont dans le seul commit de tête.
git -C "<WORKTREE_IMPL>" show --stat HEAD
```

⛔ **En régime 2b, ne lis pas la plage** — ne la lis pas « pour voir » : c'est
précisément là qu'elle offre des commits étrangers, et un SHA étranger lu là devient
un `ref` faux persisté par l'Étape 6.8.

### C3 — ce que chaque régime autorise à écrire dans le registre

⚠️ **Amendée par [[SKILL-80]] (2026-08-28)** — cette section **ne prescrit plus
l'état courant**. La règle « le SHA annoncé **doit être `HEAD`** » est retirée : elle
bloque le cycle sur un travail correct dès qu'un second commit licite suit l'amend
(le `chore(backlog): new <id>` qu'impose un finding E2, qui laisse les corrections en
`HEAD~1`) — c'est l'escalade E1 ci-dessous, arbitrée le 2026-08-27. La construction à
**deux régimes** disparaît avec elle : l'ensemble des SHA légitimes est désormais
`main..HEAD`, sans condition, et le contenu se vérifie sur `show --stat <sha
annoncé>`, jamais sur la pointe. Voir specs/skill-80.md, D1/D2/D3. Le texte
ci-dessous n'est pas réécrit : il reste ce que ce ticket avait décidé à sa date.

- **Régime « ancêtre »** : inchangé. Un SHA annoncé qui n'apparaît pas dans la plage
  n'est pas une correction ; trois findings « corrigés » par le même commit d'une
  ligne non plus.
- **Régime « amendé »** : le SHA annoncé **doit être `HEAD`** — il n'y a pas d'autre
  candidat légitime. Tout autre SHA annoncé est à réclamer avant d'intégrer. Et
  puisque implémentation et corrections sont fondues dans un commit unique, le
  contrôle « ce commit contient-il vraiment N corrections » se fait sur le
  `show --stat` (et le message), pas sur un compte de commits.

⚠️ Ces deux régimes doivent être **écrits comme deux régimes**, avec leur conduite
respective — pas comme une note en fin de puce. C'est la forme de la note actuelle,
autant que son contenu faux, qui l'a rendue inopérante.

### C4 — ce que ce ticket ne fait pas

⛔ Aucun changement à la **définition** des dispositions, au calcul de `R`/`U`, ni au
contrôle sur `U` (une ligne manquante). ⛔ Aucun changement à l'Étape 6.8 ni au format
`--finding` : ce ticket améliore ce qui est constaté **avant** d'écrire, il ne touche
pas à l'écriture.

## Portée

| Fichier | Geste |
|---|---|
| `commands/sdd-run-ticket.md` (§ Étape 6.6, puce « Vérifie les `corrigé (<sha>)` ») | C1, C2, C3 — retrait de la note fausse, prédicat avant plage, les deux régimes et leur conduite |
| `__tests__/dispositions-control-coherence.test.js` (**nouveau**) | les tests de forme ci-dessous |
| `__tests__/skill-size-ceiling-coherence.test.js` | re-mesure de `PLAFOND_SKILL` si le texte grossit — franchissement légitime (D8) |

⚠️ **Amendée par [[SKILL-80]] (2026-08-28)** — la ligne `commands/sdd-run-ticket.md`
du tableau ci-dessus décrit le geste **livré par ce ticket-ci**, pas l'état courant du
skill : « les deux régimes et leur conduite » n'y sont plus (specs/skill-80.md, D2).
La puce du contrôle porte désormais une ancre unique et inconditionnelle,
`main..HEAD`.

⚠️ **Le nom du fichier de test n'est pas libre** : la convention du dépôt (SKILL-65,
D2) veut que tout fichier de test matche `__tests__/**/*-coherence.test.{js,ts}`, faute
de quoi il sort du filet joué par `/send` — et `test-selection-coherence.test.js`
l'attrape. Un fichier neuf est justifié ici : aucun test existant ne couvre l'Étape
6.6, et le plus proche voisin (`sha-final-timing-coherence.test.js`) verrouille une
autre prescription de la même famille.

## Hors-scope

- **Interdire à l'implémenteur d'amender** — l'amend est licite (§ Cause racine) ; le
  défaut est le contrôle.
- **Un contrôle exécutable** (un script qui vérifierait les dispositions à la place de
  l'orchestrateur) : la prescription reste textuelle, comme le reste de la gate.
- **Le `<sha_final>` emprunté au ticket voisin** — défaut connu et distinct, tracé au
  § « Doctrine de frontière de session » du skill (`shaReachableFromBranch` ne le
  discrimine pas). Ce ticket ne le ferme pas et ne prétend pas le faire.
- **Étape 6.8 et le format `--finding`** — C4.
- **Rejouer les registres passés** pour vérifier après coup les dispositions de
  SKILL-66 : les corrections y ont été vérifiées autrement (diff et message de commit
  lus). Rien à réparer rétroactivement, seulement un contrôle à rendre honnête.

## Tests

Tests de forme sur le texte de `commands/sdd-run-ticket.md`. Chacun est annoncé avec
sa **mutation-témoin** — ce qu'on retire ou affaiblit pour le faire rougir ; le témoin
est **rejoué**, pas supposé.

⚠️ **Amendée par [[SKILL-80]] (2026-08-28)** — les points **3, 4 et 5** ci-dessous
(l'ordre prédicat-avant-plage, « les deux régimes sont écrits », et la non-régression
de `log --oneline "<SHA_IMPL>..HEAD"`) ne décrivent plus les assertions en vigueur :
SKILL-80 les **réécrit dans son propre commit**, l'ancre étant passée à `main..HEAD`
et la construction à deux régimes ayant disparu (specs/skill-80.md, D1/D2). Restent
vrais tels quels : le point 1 (la note fausse), le point 2 (le prédicat, dont le rôle
se réduit au détecteur d'exit 128), le point 6, et l'avertissement de bornage
ci-dessous. La liste n'est pas réécrite : elle reste ce que ce ticket avait prescrit à
sa date.

1. La note fausse a disparu : le § Étape 6.6 ne contient plus l'affirmation qu'un
   amend fait **sortir la commande en erreur**. Témoin : la réintroduire doit rougir.
   **Rouge avant.**
2. Le prédicat est prescrit : le texte contient `merge-base --is-ancestor` avec
   `<SHA_IMPL>` et `HEAD`. **Rouge avant.**
3. **Ordre** — le prédicat est ANTÉRIEUR à l'exploitation de la plage : l'index de la
   première occurrence de `merge-base --is-ancestor` est inférieur à celui de
   `log --oneline "<SHA_IMPL>..HEAD"`. Témoin : les intervertir doit rougir.
   **Rouge avant.**
4. Les deux régimes sont écrits, chacun avec sa conduite : le texte distingue le cas
   « ancêtre » du cas « amendé/réécrit », et dit explicitement qu'en régime amendé la
   plage **ne doit pas être lue**. **Rouge avant.**
5. **Non-régression** — l'exigence de vérifier les `corrigé (<sha>)` avant de les
   recopier est **toujours présente**, et la commande `log --oneline "<SHA_IMPL>..HEAD"`
   **subsiste** (elle garde son rôle dans le régime « ancêtre »). Témoin : retirer la
   puce doit rougir. **Vert avant et après.**
6. **Non-régression** — le contrôle sur `U` (ligne manquante) et la distinction
   `R`/`U` sont inchangés. **Vert avant et après.**

⚠️ Les tests 1 à 4 portent sur la **puce du contrôle**, pas sur tout le § Étape 6.6 :
un mot présent ailleurs dans une section longue satisfait trivialement une regex, et
ce dépôt s'est déjà fait prendre deux fois (SKILL-66 finding 2, SKILL-70 finding 1).
Scoper la lecture à la puce, comme `exceptionBullet` le fait dans
`desuivi-only-exception-coherence.test.js`.

## Vérification

1. Les tests 1 à 4 sont **rouges avant** l'édition du skill ; les tests 5 et 6 sont
   **verts avant et après**.
2. Chaque mutation-témoin annoncée au § Tests est **réellement rejouée** et sa rougeur
   constatée — pas décrite en commentaire sans avoir été jouée.
3. Les trois constats du § Symptôme et du § Cause racine sont **rejoués au banc
   d'essai** sur un dépôt jetable, en lecture seule vis-à-vis de tout dépôt réel, et
   **rendus dans le message de commit** :
   - après un `git commit --amend`, `git log --oneline <SHA_AVANT>..HEAD` sort en
     **0** et rend le commit amendé (pas d'erreur) ;
   - `git merge-base --is-ancestor <SHA_AVANT> HEAD` sort en **1** dans ce même cas,
     et en **0** quand un commit a été ajouté sans amend ;
   - après un rebase sur une pointe qui a avancé, la même plage rend des commits
     **étrangers au ticket**.
4. `PLAFOND_SKILL` est **re-mesuré** sur le fichier réel (jamais estimé) si le texte
   grossit, avec sa raison en commentaire.
5. Le diff ne contient **aucun** fichier hors du § Portée.
6. La suite entière est verte.

## Escalades (D10)

### E1 (finding 2) — « le SHA annoncé doit être `HEAD` » est faux dès qu'un second commit licite suit l'amend
→ Traitée par SKILL-80 (2026-08-28).

**Ce que la gate a trouvé.** La § C3 de ce ticket prescrit, pour le régime
« amendé » : « le SHA annoncé **doit être `HEAD`** — il n'y a pas d'autre candidat
légitime. Tout autre SHA annoncé est à réclamer avant d'intégrer. »

Cette règle tient tant que le commit amendé reste la pointe. Elle tombe dès qu'un
**second commit licite** le suit dans le même tour de reprise — et le mode d'emploi
de l'implémenteur en prévoit un : quand un finding est classé **E2**, il ouvre un
ticket par l'outil et doit committer la spec neuve et le backlog **à part**, en
`chore(backlog): new <id>`.

L'ordre est contraint, pas choisi : on n'amende pas un commit qui n'est plus la
pointe. L'implémenteur amende donc d'abord, commite le `chore(backlog)` ensuite —
et ses corrections se retrouvent en `HEAD~1`.

Ce que l'orchestrateur fait alors, en appliquant C3 à la lettre :

1. le prédicat rend « réécrit » (l'amend a bien eu lieu) ;
2. le SHA annoncé n'est pas `HEAD` → il « réclame la vraie disposition » à un
   implémenteur qui a rendu la bonne ;
3. le `show --stat HEAD` — la **seule** vérification que C3 lui laisse en régime
   réécrit — ne montre que la spec neuve et `backlog.json`, donc **zéro
   correction**, ce qui le confirme dans son accusation.

Le cycle se bloque sur un travail correct, et le contrôle censé attraper une
disposition mensongère en fabrique une fausse.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** La phrase en cause est le
**texte littéral de la § C3**, pas une liberté de rédaction. La corriger — tolérer
un `HEAD~n` légitime, ou définir comment le reconnaître — change le *quoi* que la
spec impose. C'est un arbitrage, pas une mise en conformité.

**Issues possibles, non tranchées :**

1. **Élargir le candidat légitime** : en régime réécrit, le SHA annoncé doit être
   `HEAD` **ou** un ancêtre de `HEAD` atteignable depuis la branche du ticket, et
   c'est le `show --stat <sha annoncé>` — pas `show --stat HEAD` — qui sert alors
   au contrôle du contenu. Simple, et corrige les deux volets du défaut. Ouvre en
   revanche la porte à un SHA emprunté au voisin, qui est lui aussi ancêtre.
2. **Borner par la forme du commit** : n'accepter un SHA hors `HEAD` que si les
   commits qui le suivent sont tous des `chore(backlog):` — c'est-à-dire du
   non-relu par construction. Plus étroit que l'issue 1, mais fait dépendre un
   contrôle d'une convention de message de commit.
3. **Interdire l'ordre qui produit le cas** : demander à l'implémenteur de
   committer sa spec d'E2 **avant** d'amender. ⛔ Impossible en l'état — l'amend
   porterait alors sur le mauvais commit. Il faudrait prescrire un commit `fix(…)`
   ajouté plutôt qu'un amend quand une E2 est présente, ce qui restreint un geste
   que le mode d'emploi autorise explicitement.
4. **Ne rien changer** et assumer que ce cas bloque le cycle. À noter qu'il n'est
   pas théorique : il se déclenche à la première reprise qui mêle une correction et
   une E2, configuration ordinaire d'un dosage `deep`.

⚠️ Quelle que soit l'issue retenue, elle touche la § C3 de cette spec **et** la
puce du contrôle dans `commands/sdd-run-ticket.md` — les deux, jamais l'une seule,
sans quoi le texte et sa spec divergent à nouveau.
