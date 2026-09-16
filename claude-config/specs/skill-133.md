---
id: SKILL-133
title: mature Etape 4 : regime de fermeture d une escalade traitee sur place
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-13
---

# SKILL-133

## Problème

`commands/mature.md` § Étape 4 décrit la fermeture d'une escalade en supposant
qu'il existe **toujours** un ticket traitant. Sa clause la plus forte l'exige
même implicitement :

> « ⛔ **Le positionnel et `--by` ne sont pas la même valeur.** Le positionnel est
> le ticket **porteur** de l'escalade […] `<TICKET_TRAITANT>` est celui qui la
> **traite**, souvent le ticket **suivant** […] lui passer le porteur par réflexe
> rend un ticket "traité par lui-même", en exit 0, et perd la seule traçabilité
> que ce marqueur existe pour porter »

Le tableau des régimes (a)…(e) de cette même étape n'a **aucune ligne** pour le cas
où l'arbitrage conclut que le travail se fait **sur place** — un bandeau
d'amendement posé dans la spec, une clause corrigée — et ne produit donc aucun
ticket traitant. La clause ci-dessus interdit alors la seule valeur disponible,
et l'outil refuse une fermeture sans `--by` :

```bash
cd "$HOME/backlog-cli" && sed -n '106p' lib/backlog/escalations-cli.ts
```

Résultat : la fermeture est injoignable et l'escalade reste ouverte alors que son
travail est fait. Cas fondateur constatable dans ce dépôt-ci,
`specs/skill-131.md:324` (`E1 (constat d'Étape 6.6)`, arbitrée le 2026-09-13,
bandeau posé au commit `e427db5`) :

```bash
cd "$HOME/.claude" && node "$HOME/.claude/tools/backlog/backlog.mjs" escalations
```

## Matière pour la maturation (non arbitrée)

- **Dépendance entrante.** Ce ticket **documente** un régime que l'outil n'offre
  pas encore : c'est [[BLG-13]] (dépôt `backlog-cli`) qui crée le verbe. Sa forme
  exacte — drapeau dédié, marqueur produit, comportement de la liste — est
  arbitrée là-bas, et ce ticket ne peut pas la préjuger : la maturation se fait
  **après**, contre le verbe réellement livré, pas contre celui qu'on imagine.
  ⛔ Ne pas figer ici le nom du drapeau.
- **Les porteurs à greper, pas seulement le § Étape 4** (contrôle 1) : la clause
  « le positionnel et `--by` ne sont pas la même valeur », le tableau des régimes,
  le § Substitutions (`<TICKET_TRAITANT>`, `<NOUVEL_ID_TRAITANT>`,
  `<DEPOT_OUVERTURE>`), le § Récap (ligne `Escalades`, ligne `Ouverture`, et
  l'énumération des cinq mutations), et le sous-titre « Le ticket traitant —
  ouvert par l'arbitrage, pas par une gate ».
- **Le régime (d) n'est pas concerné** et doit le rester : son `SKILL-NN` répond
  à un diagnostic `aucun`, pas à l'absence de traitant — deux cas distincts qui
  peuvent coexister dans la même passe (contrôle 3).
- **`rules/maturation.md`** porte le rituel de fermeture d'une E1 (« Refermer une
  escalade E1 : le diagnostic de méthode »). Vérifier s'il présuppose lui aussi un
  ticket traitant — et, si oui, que l'amendement ne crée pas une **seconde** copie
  de la règle : ce fichier est le domicile canonique de la méthode.

## Décision

### Le verbe livré, constaté et non présumé

[[BLG-13]] est `shipped` et son bundle est installé
(`chore(backlog): self-update bundle`, dépôt `claude-config`). Le régime s'appelle
`--on-site`, il est booléen, et il s'exclut de `--by`. Constaté le 2026-09-13 :

```bash
node "$HOME/.claude/tools/backlog/backlog.mjs" help | grep -A2 "escalations close"
```

→ `escalations close <ID> (--by <ID> | --on-site) --date <YYYY-MM-DD> [--which <tag>]`

Les trois sorties du verbe se rejouent depuis un répertoire jetable portant un
`specs/<id>.md` et un `backlog.json` :

| Appel | Sortie |
|---|---|
| `--on-site` **et** `--by` | exit 1 — `--on-site et --by s'excluent (une escalade close a un seul régime)` |
| ni l'un ni l'autre | exit 1 — `--by <TICKET-ID> ou --on-site requis (…)` |
| `--on-site` seul | exit 0 — `<ID> → escalade <tag> close (sur place, <date>)`, marqueur `→ Traitée sur place (<date>).`, absente de la liste par défaut, rendue `· traitée sur place (<date>)` sous `--all` |

### D1 — le tableau de l'Étape 4 gagne le PENDANT de sa dernière ligne, pas un régime (f)

Le tableau des régimes `(a)`…`(e)` répond à une seule question : **quel écrit est
exigé avant le `close`** (diagnostic de méthode, ou arbitrage seul). L'absence de
ticket traitant n'est pas de cet ordre — elle est le **symétrique** de la ligne
qui suit le tableau (« tout régime où l'arbitrage produit du **travail** » → ticket
traitant ouvert avant le `close`).

C'est donc à **cette ligne-là** que le ticket donne son pendant : « tout régime où
l'arbitrage est traité **sur place** » → `--on-site`, **aucun** ticket à ouvrir,
rien d'autre à exiger que l'écrit déjà dû par `(a)`/`(b)`/`(c)`.

⛔ **Ne pas en faire un régime `(f)`** : le tableau se lit comme un choix
**exclusif** entre ses lignes, alors qu'une escalade traitée sur place reste
soumise au diagnostic de méthode si c'est une E1 sur clause fausse. Un `(f)` ferait
croire qu'il dispense du diagnostic — deux critères pour la même frontière.

### D2 — deux formes de la commande, la NOMINALE en premier — contrainte mécanique

Le § Étape 4 montre aujourd'hui **une** ligne exécutable. Il en montrera deux. Leur
ordre n'est pas esthétique : `__tests__/mature-skill-coherence.test.js:703` prend la
**première** ligne du § Étape 4 qui matche `/backlog\.mjs"?\s+escalations close/` et
exige que son `--by` soit un placeholder **non nul** et distinct du positionnel.

```bash
cd "$HOME/.claude" && sed -n '702,724p' __tests__/mature-skill-coherence.test.js
```

Une forme `--on-site` placée en tête n'a pas de `--by` : `expect(by).not.toBeNull()`
rougirait. La forme nominale reste donc en premier, et c'est une **non-régression à
tester explicitement**, pas une convention tacite.

### D3 — la clause du porteur gagne sa suite, elle ne change pas

> « ⛔ **Le positionnel et `--by` ne sont pas la même valeur.** […] lui passer le
> porteur par réflexe rend un ticket "traité par lui-même", en exit 0 »

Elle reste **entière** : c'est elle qui a tenu le trou pendant que l'outil n'offrait
rien d'autre. Elle gagne une phrase qui dit où va le lecteur qui n'a pas de traitant
— `--on-site`, pas le porteur. Sans cette phrase, l'interdit désigne une issue
inexistante et le lecteur retombe sur le porteur, exactement ce qu'il interdit.

### D4 — `<TICKET_TRAITANT>` devient conditionnel, et le § Récap le dit

Le § Substitutions déclare `<TICKET_TRAITANT>` sans condition ; il n'a de valeur que
dans le régime nominal. Il gagne sa borne. Le § Récap, dont la ligne `Escalades`
porte `traitée par : <TICKET_TRAITANT>`, gagne sa variante `traitée sur place`.

⛔ **L'énumération des cinq mutations du § Récap ne change pas** : son item 3
(« l'ouverture du **ticket traitant** ») était **déjà** conditionnel (« quand
l'arbitrage produit du travail plutôt qu'une simple fermeture »). Le régime sur
place est le cas où cet item ne s'affiche pas — un cas que sa rédaction couvre
déjà.

## Portée

**Deux fichiers.**

| Fichier | Ce qui change |
|---|---|
| `commands/mature.md` | § Substitutions (`:28-43`) — `<TICKET_TRAITANT>` borné au régime nominal ; § Étape 4 — la ligne « tout régime où l'arbitrage produit du travail » (`:240`) gagne son pendant, la commande (`:251`) gagne sa seconde forme **après** elle, la clause du porteur (`:254-258`) gagne sa phrase de sortie ; § Récap — la ligne `Escalades` (`:598`) gagne sa variante |
| `__tests__/mature-skill-coherence.test.js` | assertions neuves (D1, D3) + la non-régression d'ordre de D2 |

⚠️ **Aucun plafond de taille ne mesure `commands/mature.md`** — constaté, pas
supposé : les plafonds de ce dépôt portent sur `commands/sdd-run-ticket.md`,
`prompts/*`, `steps/*`, `CLAUDE.md` et `rules/*`, et sur rien d'autre.

```bash
cd "$HOME/.claude" && grep -n "  it(" __tests__/skill-size-ceiling-coherence.test.js
```

## Hors-scope

- **`steps/escalades.md`** — vérifié, pas supposé : sa seule mention du sujet
  (`:156`) dit que la fermeture *n'a pas lieu à cette étape*, ce qui reste vrai
  dans les deux régimes. `grep -n "TICKET_TRAITANT\|--by\|escalations close\|traitant" steps/escalades.md`
  ne rend que cette ligne.
- **`rules/maturation.md`** — la § Matière demandait de vérifier s'il présuppose un
  ticket traitant : **il n'en parle pas du tout**. Le même grep n'y rend **aucune**
  ligne ; son rituel de fermeture d'E1 porte sur le diagnostic de méthode, jamais
  sur `--by`. Rien à amender, donc **aucune seconde copie de la règle n'est créée**.
- **Le régime (d)** — inchangé, et c'est une clause de non-régression à tester : son
  `SKILL-NN` répond à un diagnostic `aucun`, pas à l'absence de traitant. Les deux
  peuvent coexister dans la même passe, et le § Récap montre alors deux lignes
  `Ouverture`.
- **L'outil** — livré par [[BLG-13]] (`shipped`). Ce ticket ne touche aucun `.ts` de
  `backlog-cli`.
- **Fermer l'escalade E1 de `specs/skill-131.md`** — c'est un **geste**, pas un
  livrable : il se fait par le verbe, une fois ce ticket livré ou non. Ce ticket ne
  doit pas le commettre au passage.

## Tests

Fichier : `__tests__/mature-skill-coherence.test.js` (porteur existant du § Étape 4
et du § Récap de `commands/mature.md` — ⛔ pas un fichier neuf : le sujet y a déjà
son domicile). Convention de ce dépôt : chaque assertion porte en commentaire la
**mutation-témoin** qui doit la faire rougir.

1. **Le pendant existe** — le § Étape 4 nomme `--on-site` et le lie à l'absence de
   ticket traitant. Mutation-témoin : retirer la ligne → rouge.
2. **Ce n'est pas un régime `(f)`** — la ligne des régimes `(a)`…`(e)` du tableau
   n'a pas gagné d'entrée `(f)`, et le pendant vit **hors** du tableau, avec la
   ligne « produit du travail ». Mutation-témoin : déplacer le pendant dans le
   tableau sous la forme `| (f) | … |` → rouge.
3. **Ordre des deux commandes (non-régression de D2)** — la **première** ligne
   exécutable `escalations close` du § Étape 4 porte `--by`, la seconde porte
   `--on-site`. Mutation-témoin : intervertir les deux blocs → rouge. ⚠️ Cette
   assertion est la garde explicite de la contrainte que
   `mature-skill-coherence.test.js:703` impose déjà implicitement : sans elle, un
   futur ticket qui interverti les blocs découvrirait le problème par l'échec
   **d'un autre test**, dont le message parle d'autre chose.
4. **L'assertion existante `:703` reste verte** — non-régression nommée : le
   positionnel et `--by` de la première commande restent deux placeholders
   distincts et non nuls.
5. **La clause du porteur nomme la sortie** — le paragraphe « Le positionnel et
   `--by` ne sont pas la même valeur » cite `--on-site`. Mutation-témoin : retirer
   la phrase de sortie en gardant l'interdit → rouge.
6. **`<TICKET_TRAITANT>` est borné** — le § Substitutions dit que sa valeur n'existe
   que dans le régime nominal. Mutation-témoin : retirer la borne → rouge.
7. **La ligne `Escalades` du § Récap porte ses deux variantes** — `traitée par :`
   et `traitée sur place`. Mutation-témoin : retirer la seconde → rouge.
8. **Le régime (d) est intact** — son exigence (`SKILL-NN` ouvert, id cité dans la
   même ligne, avant le `close`) ne mentionne ni `--on-site` ni l'absence de
   traitant. Mutation-témoin : y injecter `--on-site` → rouge.
9. **Ancre de vie sur le bundle** — `tools/backlog/backlog.mjs` accepte bien
   `--on-site` (sur le modèle des ancres `MAT16`/`MAT17` du même fichier, qui
   vérifient que la cible réelle porte encore ce que la prose affirme).
   Mutation-témoin : chercher un drapeau inexistant → rouge.

## Vérification

1. Le porteur, puis la suite complète du dépôt :

   ```bash
   cd "$HOME/.claude" && npx vitest run mature-skill-coherence
   cd "$HOME/.claude" && npx vitest run
   ```

2. Le verbe se rejoue de bout en bout sur un répertoire jetable (hors de tout
   dépôt), dans ses trois sorties — les deux refus et le succès — et le marqueur
   produit est relu :

   ```bash
   node "$HOME/.claude/tools/backlog/backlog.mjs" escalations close <ID> --on-site --date <YYYY-MM-DD>
   ```

3. Les mutations-témoins des neuf assertions sont appliquées une à une, chacune
   constatée **rouge**, puis annulée — retour au vert vérifié. Le rapport final les
   liste avec leur résultat réel, jamais annoncé sans avoir été observé.

4. Aucune spec n'a bougé (ce ticket ne touche que `commands/` et `__tests__/`) :

   ⚠️ **Amendée par l'escalade `E1 (constat d'Étape 6.6)` de ce ticket**
   (2026-09-13) — la commande ci-dessous est fausse : elle compare à la **pointe**
   de `main` et rend donc tout fichier que `main` a reçu depuis le branchement,
   que la branche n'a jamais touché. La forme juste est celle que le dépôt emploie
   déjà (`specs/skill-102.md:342`, `specs/skill-105.md:735`, `specs/skill-108.md:318`,
   et le registre de `specs/skill-105.md:784` qui l'a arbitrée) :
   `git diff --name-only main...HEAD` — trois points, le point de divergence.
   ⚠️ Le `main..HEAD` de `commands/sdd-run-ticket.md:1174` n'est **pas** le même
   défaut : il énumère des **commits**, où deux points sont légitimes.

   ```bash
   git diff --name-only main -- specs/
   ```

   Attendu : aucune ligne autre que `specs/skill-133.md` si la spec elle-même a été
   amendée pendant le cycle.

## Escalades (D10)

### E1 (constat d'Étape 6.6) — le § Vérification 4 compare deux POINTES, et rend un faux positif dès que `main` avance
→ Traitée sur place (2026-09-13).

**Ancrage.** Ce constat ne vient d'**aucune disposition `escaladé`** : les neuf
findings de la gate sont tous disposés `corrigé (05d2601)`. Il naît de la
vérification du `corrigé (<sha>)` prescrite à l'Étape 6.6 — en jouant
`git diff --name-only main..HEAD` pour contrôler le périmètre du commit annoncé,
j'ai obtenu **trois** fichiers là où le § Portée en annonce deux, et le
rapprochement avec la clause ci-dessus a montré que c'est la **clause** qui est
fausse, pas le diff.

**Ce que le constat a trouvé.** Le § Vérification 4 de cette spec prescrit :

```bash
git diff --name-only main -- specs/
```

Cette forme compare l'arbre de travail à la **pointe** de `main`, et non au point
de divergence. Elle rend donc tout fichier que `main` a reçu **après** le
branchement du worktree, que la branche n'a jamais touché. Mesure rejouable dans
le worktree de ce ticket :

```bash
git diff --name-only main..HEAD                          # rend 3 fichiers
git diff --name-only "$(git merge-base main HEAD)"..HEAD # rend les 2 vrais
git log --oneline "$(git merge-base main HEAD)"..main    # dit POURQUOI : f7f293a
```

Le troisième fichier est `specs/skill-131.md`, arrivé sur `main` au commit
`f7f293a` pendant que ce cycle tournait. Un lecteur qui joue la clause telle
qu'elle est écrite conclut à un **dépassement de portée** qui n'a pas eu lieu.
L'implémenteur l'a d'ailleurs rencontré et l'a écarté à la main dans ses
« arbitrages délibérés », sans que la clause soit corrigée : le prochain cycle
retombera dessus.

⚠️ Ce n'est pas un défaut théorique : c'est **exactement** le mode de constat qui
a produit l'escalade `E1 (constat d'Étape 6.6)` de [[SKILL-131]] — là, le compte
du § Portée était faux ; ici, c'est l'instrument de mesure.

**Pourquoi ni l'implémenteur ni moi n'avions autorité pour le corriger.** La
clause vit dans le § Vérification de la spec : l'interdit qui borne E1 défend à
l'implémenteur d'y toucher, et la corriger au moment de livrer reviendrait à
réécrire le contrat en le mettant en œuvre. Le choix de la forme juste est en
outre une décision de *quoi* vérifier — deux points, trois points, ou
`merge-base` explicite ne disent pas la même chose et ne se valent pas selon
qu'on veut « ce que la branche a fait » ou « ce qui diffère de la prod ».

**Issues possibles, non tranchées.**

1. **Corriger la clause de cette spec** par bandeau d'amendement (la spec est
   livrée à la fermeture de cette escalade). Coût : ne répare que ce ticket-ci.
2. **Corriger le geste là où il est prescrit pour tous** — la forme à deux points
   se retrouve dans les § Vérification d'autres specs du dépôt, et le contrôle de
   périmètre de l'Étape 6.6 de `commands/sdd-run-ticket.md` prescrit lui-même
   `git -C "<WORKTREE_IMPL>" log --oneline main..HEAD` pour « l'ensemble
   légitime ». Coût : un ticket sur le skill, et l'arbitrage de savoir si la
   forme à deux points y est fautive ou voulue (elle y sert à énumérer des
   **commits**, pas des fichiers — ce n'est peut-être pas le même défaut).
3. **Ne rien corriger** et considérer que l'écart se rattrape à la lecture. Coût :
   il ne s'est pas rattrapé — il a coûté un aller-retour d'arbitrage à
   l'implémenteur de ce cycle, et le même à l'orchestrateur.

**Diagnostic de méthode** (`rules/maturation.md`, rituel de fermeture d'une E1) :
**contrôle 7** — « Une clause qui énonce un fait constatable […] cite le moyen de
le constater […] et est **constatée avant l'écriture** ». La clause cite bien un
moyen — c'est ce que le contrôle demande —, mais son **attendu** (« aucune ligne
autre que `specs/skill-133.md` ») a été écrit sans jouer la commande : au moment
de la maturation, le worktree n'existait pas encore et `main` n'avait pas avancé.
Citer un moyen sans le rejouer satisfait la lettre du contrôle et manque ce qu'il
protège.
