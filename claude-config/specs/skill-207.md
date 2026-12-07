---
id: SKILL-207
title: suivi : maquettes cliquables dans le plan (clé maquettes + geste --maquette)
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: high
  review: light
  matured: 2026-10-30
---

# SKILL-207

## Problème

Des plans `/suivi` sont liés à une maquette (typiquement produite par
`/refonte-ecran`), mais le plan n'a aucune clé pour la porter : elle n'y entre
qu'en texte libre, dans une alerte — ex. `whereismycard.old/.claude/suivi/reste-de-la-page-d-un-deck.json`,
« Maquette de référence : design-preview/deck-page-02-maquette.html ».
`tools/suivi/render.mjs` rend ce texte tel quel : pas de lien, l'utilisateur
doit aller chercher la maquette à chaque fois.

## Décision

Option A, arbitrée par l'utilisateur le 2026-10-30 (options écartées : linkifier
les chemins trouvés dans le texte des alertes — contraire au gabarit, « le
rattachement se lit dans cette donnée, jamais en cherchant un id dans le texte » ;
une clé `maquette:` dans le frontmatter des tickets — cross-repo, et une maquette
couvre souvent plusieurs voies).

1. **Clé facultative `maquettes`, au niveau du plan seulement** : une liste de
   `{ titre, chemin }`, `chemin` **relatif** au checkout `main` du dépôt hôte
   (`<chemin_main>`) et qui n'en sort pas. Une maquette par voie est écartée à
   la maturation (§ Hors-scope) : le besoin exprimé est « ne plus chercher la
   maquette », et les plans constatés n'en ont qu'une pour tout le sujet.
2. **Rendu** : la page rend chaque maquette valide en lien `file:///…` cliquable
   dans l'en-tête, à côté du lien vers l'index des plans. **Décorative, la clé ne
   bloque jamais le plan** — même régime que `possibilite` (SKILL-169), pas que
   `alertes` : une entrée invalide (forme, chemin absolu ou hors dépôt, titre en
   double) ou dont le fichier n'existe pas dans `<chemin_main>` n'est **pas**
   rendue, et elle est signalée dans **Dérives** (signalée, jamais corrigée
   seule). Le plan continue de se rendre, de se promouvoir et de se fermer. Un
   plan sans la clé reste valide, sans migration.
3. **Geste d'écriture dédié** `/suivi --maquette <chemin> [--titre "<t>"]` pour
   rattacher une maquette à un plan **déjà écrit**, sans rejouer `--replan` :
   la maquette se fait une fois, se refait rarement (un cas de refonte constaté).
   C'est un **quatrième geste d'écriture** — même brouillon, promu sans attendre,
   annulable par `/suivi --annuler` tant que la page porte le bandeau « plan
   modifié ». Trois règles, arbitrées au challenge (§ Challenge, items 1 à 3) :
   - **Titre par défaut `référence`** : sans `--titre`, l'entrée s'appelle
     `référence`, et un second `--maquette` sans titre **remplace** la première —
     la maquette refaite (`deck-page-01…` → `deck-page-02…`) n'en laisse pas une
     périmée à côté. Garder plusieurs maquettes exige un `--titre` à chacune. Une
     entrée de même `titre` (comparé rogné) voit son `chemin` remplacé ; sinon
     l'entrée s'ajoute.
   - **La maquette doit être sur `main`** : le lien pointe dans `<chemin_main>`,
     qui survit aux worktrees. Une maquette encore dans un worktree (produite par
     `/refonte-ecran`, pas encore envoyée) → arrêt, « pas encore sur main —
     `/send` d'abord ».
   - **Geste ouvert = amendement** : lancé pendant qu'un geste est ouvert (après
     `init`, `--replan` ou une absorption, avant un `/suivi` simple), `--maquette`
     amende ce geste — c'est déjà la règle du skill (point 6 de l'Étape 2 : même
     geste, diff cumulé). La sortie relaie alors tous les mouvements du geste, et
     `/suivi --annuler` défait le tout (après un `init` : le plan entier). Coût
     assumé, écrit dans l'Étape 3sexies.
   `/suivi init` et `--replan` posent aussi la clé quand une maquette est connue
   de la conversation, sous le même constat de présence que le geste.

## Portée

Dépôt `claude-config` (`$HOME/.claude`). Trois fichiers livrables et deux
fichiers de test, constatés présents et suivis par
`git -C "$HOME/.claude" ls-files commands/suivi.md tools/suivi/render.mjs tools/suivi/page.html __tests__/suivi-render-coherence.test.js __tests__/suivi-shape-coherence.test.js`.
Aucun nouveau verbe de `render.mjs` : le geste réutilise `brouillon`,
`extraire`, `deposer`, `promouvoir`, `abandonner` et `annuler` tels quels.

### 1. `tools/suivi/render.mjs`

- **Garde de chemin partagée.** La garde inline de `configPossibilites` (chemin
  absolu par `path.posix.isAbsolute`, `path.win32.isAbsolute` ou
  `/^[A-Za-z]:/` — refus si **l'un quelconque** est vrai ; sortie du dépôt par
  `path.posix.normalize` égal à `..` ou commençant par `../`) est extraite en une
  fonction pure exportée, `cheminHorsDepot(brut)` → `null` si le chemin est
  relatif et reste dans le dépôt, sinon `'absolu'` ou `'sort du dépôt'`.
  `configPossibilites` l'appelle et garde **ses messages exacts** (les tests
  A37 qui les citent restent verts sans retouche). Les maquettes l'appellent
  aussi. La forme UNC `\\serveur\x` est absolue pour `path.win32.isAbsolute`.
- **`CLES_PLAN`** gagne `maquettes` et `chemin` (`titre` y est déjà). Effet de
  bord : `CLES_PLAN` est global, un `chemin` posé par erreur dans une voie n'est
  plus signalé « clé inconnue » — même limite assumée, et commentée de même, que
  `texte` et `possibilite`.
- **`maquettesDuPlan(plan)`**, fonction pure exportée → `{ valides, invalides }`.
  `valides` : `{ titre, chemin }` rognés, dans l'ordre du plan. `invalides` : une
  chaîne par défaut constaté, chacune de la forme `maquette invalide : <motif>` :
  - clé présente et pas un tableau → `clé \`maquettes\` invalide` (aucune
    valide) ;
  - entrée qui n'est pas un objet non tableau, ou dont `titre` ou `chemin` n'est
    pas une chaîne non vide après `trim` → motif `n° <i>` ;
  - `cheminHorsDepot` non nul → motif `n° <i> — « <chemin> » <absolu|sort du dépôt>` ;
  - `titre` rogné déjà vu → motif `n° <i> — titre « <titre> » en double` (la
    première occurrence est gardée).
- **`lirePlan`** n'émet **aucune** `Error` sur `maquettes` : il pousse chaque
  `invalides` de `maquettesDuPlan` dans ses `avertissements`. Il reste pur (aucun
  accès disque).
- **`preparerRendu`** pose `donnees.maquettes` : pour chaque `valides`,
  `path.resolve(main, chemin)` ; c'est un **fichier** (`fsx.statSync(…).isFile()`,
  sous `try` : absent ou dossier = non) → `{ titre, lien: lienFichier(absolu) }` ;
  sinon l'entrée n'est pas rendue et `derives` reçoit
  `maquette introuvable : <chemin>`. Chaque `invalides` est aussi poussé dans
  `derives`. Plan sans la clé → `donnees.maquettes` vaut `[]`. La dérive passe
  donc, sans autre code, dans la sortie terminal (`dérives : …`) et dans le
  `--rapport` (`derives`).
- **`mouvements`**, section 3, après la ligne `alertes` : une ligne
  `maquettes : +<a> −<r>` quand l'écart n'est pas nul, la clé de comparaison
  étant `titre` + `chemin` des entrées brutes du plan — un remplacement de
  `chemin` sous le même `titre`, ou un changement de titre seul, compte `+1 −1` ;
  un réordonnancement seul ne produit **aucune** ligne. `mouvements(null, …)`
  (création) est inchangé.

### 2. `tools/suivi/page.html`

Dans l'en-tête, après le lien « index des plans » : pour chaque entrée de
`donnees.maquettes`, un séparateur ` · ` puis un `<a>` dont le `href` est `lien`
et le texte `maquette : <titre>`, composé par `el()`/`textContent` (jamais
`innerHTML`). `donnees.maquettes` absent ou vide → rien d'ajouté : une page
rendue par une version antérieure de l'outil reste lisible.

### 3. `commands/suivi.md`

- **Table des modes** : « Cinq modes, et aucun autre » devient « Six modes, et
  aucun autre » ; nouvelle ligne `` `/suivi --maquette <chemin> [--titre "<t>"]` ``
  — « rattache ou remplace la maquette du plan (Étape 3sexies) ; quatrième geste
  d'écriture, promu aussitôt, annulable ». La ligne `/suivi init` dit « Premier
  des quatre gestes qui écrivent le plan » ; la ligne `/suivi --annuler` cite
  « (`init`, `--replan`, absorption ou `--maquette`) ».
- **Paragraphe de l'invariant** (« trois **gestes d'écriture** — `init`,
  `--replan`, absorption ») : « quatre **gestes d'écriture** », `--maquette`
  ajouté.
- **Nouvelle § Étape 3sexies — `--maquette`**, placée après l'Étape 3quinquies.
  Elle enchaîne : Étape 0, Étape 1, puis
  1. **constat du fichier**, par l'outil `Glob` (jamais par un argument shell) :
     `<chemin>` absolu sous `<chemin_main>` → ramené en relatif ; sous un autre
     checkout du même dépôt (worktree) → **arrêt** « la maquette n'est pas
     encore sur main — `/send` d'abord » ; ailleurs, ou relatif qui sort du
     dépôt (`..`) → **arrêt**, la maquette doit vivre dans le dépôt ; relatif
     absent de `<chemin_main>` → **arrêt** avec le même message `/send` s'il
     existe dans le checkout de la session, sinon « introuvable ». Aucun arrêt
     n'écrit rien ;
  2. `brouillon --plan … <slug>.json` **sans** `--replan-date` (rattacher une
     maquette n'est pas un redécoupage), puis `extraire --vers "<copie>"`, puis
     `Read` de `<copie>` ;
  3. **éditions ciblées** de `<copie>` : titre (`--titre`, défaut `référence`,
     rogné) déjà présent → son `chemin` remplacé ; sinon ajout en fin de
     `maquettes` (clé créée si absente) ; une alerte en **chaîne** dont le texte
     cite ce même `<chemin>` est retirée d'`alertes` (elle doublerait le lien) ;
     même `titre` **et** même `chemin` sans alerte à retirer → rien à faire :
     `abandonner` le brouillon, le dire en une ligne, **pas** de promotion ;
  4. `deposer` puis `promouvoir` **sans attendre**, avec les mêmes drapeaux qu'à
     `page` ;
  5. Étape 7 — les lignes `modifié : …` et `annuler : /suivi --annuler` telles
     que l'outil les imprime.
  Un geste déjà ouvert est **amendé** (Décision 3) : la prose le dit, avec son
  coût — la sortie relaie tous les mouvements du geste, et l'annulation défait
  le tout, après un `init` le plan entier. ⛔ Pas d'Étape 6 (le titre de la
  conversation ne se rejoue pas). Brouillon déjà présent → c'est le régime de
  l'Étape 1 (l'outil refuse `brouillon`). Le `<titre>` s'écrit dans `<copie>`
  par `Edit`, jamais par un argument shell ; un titre de plusieurs mots se passe
  entre guillemets, `--titre "page deck v2"`.
- **Étape 2 et Étape 3bis** : une phrase chacune — quand une maquette du sujet
  est connue (citée par la conversation, ou par une alerte du plan au
  `--replan`), le plan la porte en `maquettes`, sous le constat du point 1 de
  l'Étape 3sexies, pas en texte d'alerte ; au `--replan`, l'alerte en chaîne qui
  la citait est retirée.
- **Étape 3quater** : la liste des gestes défaits cite `--maquette`.
- **Étape 4, « Dérives à signaler »** : la liste gagne « une maquette
  introuvable ou invalide ».
- **Étape 7** : la phrase « promotion (Étapes 2, 3bis, 3ter) » cite aussi
  l'Étape 3sexies.
- **§ Gabarit du plan** : l'exemple JSON porte
  `"maquettes": [{ "titre": "référence", "chemin": "design-preview/deck-page-02-maquette.html" }]`,
  et un paragraphe dit : facultative ; `chemin` relatif à `<chemin_main>`, sans
  en sortir ; `titre` unique ; rendue en lien dans l'en-tête ; une entrée
  invalide ou un fichier absent → dérive, jamais un échec ; la valeur du gabarit
  n'est qu'un **exemple, à ne pas recopier** (même garde que `possibilite`).
- **§ Gabarit du rendu** : la ligne d'en-tête du bloc devient
  `whereismycard · main 3726cfef · 06/09 08:14 · il y a 4 min · index des plans · maquette : référence`,
  la section DÉRIVES du bloc gagne la ligne
  `maquette introuvable : design-preview/ancienne.html`, et la prose qui suit
  nomme les maquettes dans l'en-tête.
- **§ Régimes** : trois lignes — maquette introuvable ou invalide au rendu
  (dérive, le plan se rend) ; `--maquette` arrêté (fichier absent, hors dépôt,
  pas encore sur main) ; `--maquette` sur un geste ouvert (amendement).
- **§ Règles strictes** : la première puce cite les quatre gestes.

## Hors-scope

- Une maquette **par voie** (clé `maquette` dans une voie, lien dans la carte de
  la voie) : écartée à la maturation, un seul besoin constaté au niveau du plan.
  Si le cas se présente, un ticket l'ajoutera sur la même forme `{ titre, chemin }`.
- Lier une maquette qui n'est pas sur `main` (worktree) : refusé par décision
  (Décision 3), pas reporté.
- Linkifier les chemins présents dans le texte libre (alertes, étapes).
- Une clé maquette dans le frontmatter des tickets / le CLI backlog.
- Migrer les plans existants (`whereismycard.old/.claude/suivi/*.json` portent
  la maquette en texte d'alerte) : elle s'y rattache par le nouveau geste, à la
  main de l'utilisateur — qui retire au passage l'alerte qui la citait (§ Portée
  3, point 3).
- Retirer une maquette d'un plan : `--replan`, ou `/suivi --annuler` tant que le
  geste est ouvert. Pas de verbe de retrait.
- L'index global des plans (`index.html`) : il ne montre pas les maquettes.

## Tests

Les deux fichiers de test existants, nommés d'après leur sujet ; aucun fichier
neuf. Numéros de groupe : les prochains libres **au codage** (A43 et S47 sont
les derniers constatés à la maturation, par
`grep -n "^describe('[AS][0-9]" __tests__/suivi-*.test.js`), préfixés
`(SKILL-207)`.

### `__tests__/suivi-render-coherence.test.js`

1. **`cheminHorsDepot`** : `design-preview/x.html` → `null` ; `/x.html`,
   `C:/x.html`, `C:x.html`, `\\serveur\x.html` → `'absolu'` ; `../x.html`,
   `a/../../x.html` → `'sort du dépôt'`. Et **non-régression** : les tests A37
   de `configPossibilites` (absolu, sortie du dépôt) restent verts sans
   retouche, mêmes messages.
2. **`maquettesDuPlan` et `lirePlan`** : clé absente → `{ valides: [], invalides: [] }`,
   aucun avertissement ; deux entrées valides → deux `valides` rognées ; clé
   chaîne → un invalide `clé \`maquettes\` invalide` ; entrée chaîne, entrée
   tableau, entrée sans `titre`, `titre` fait d'espaces, `chemin` vide → un
   invalide chacun, nommant `n° <i>` ; chemins absolu et `../` → invalides ;
   titres `page` et `page ` → le second invalide « en double », le premier
   gardé. Dans chaque cas, `lirePlan` **ne lève pas** et porte l'invalide dans
   ses `avertissements`. Mutation-témoin : retirer le `trim` de la comparaison
   d'unicité → rouge sur le seul cas `page`/`page `.
3. **`mouvements` — maquettes** : ajout → `maquettes : +1 −0` ; même titre,
   chemin changé → `+1 −1` ; titre seul changé → `+1 −1` ; ordre seul changé →
   aucune ligne `maquettes` ; plans identiques → aucune ; la ligne suit
   `alertes` quand les deux bougent.
4. **`main page` sur un dépôt temporaire** (harnais de A13 : `git init`,
   `lancer`) : plan à quatre maquettes — un fichier présent, un absent, un
   dossier, une entrée invalide — → `lireDonnees` de la page donne `maquettes`
   à **une** entrée, `lien` égal à `pathToFileURL(<fichier>).href` ; la ligne
   `dérives :` de la sortie porte `maquette introuvable : <absent>`,
   `maquette introuvable : <dossier>` et l'invalide ; avec `--rapport`,
   `derives` porte les trois. Plan sans la clé → `maquettes` vaut `[]`. La page
   est écrite (le plan ne bloque pas).
5. **Parcours du geste, geste clos** (modèle A25/A31) : `promouvoir` d'un plan
   sans `maquettes`, **puis `page`** (clôt le geste de création), puis
   `brouillon` → `extraire` → ajout d'une entrée → `deposer --empreinte` →
   `promouvoir --empreinte` : la sortie porte `modifié : maquettes : +1 −0` et
   `annuler : /suivi --annuler` ; la `.prev` n'a pas `maquettes` ; `annuler` →
   le plan n'a plus `maquettes` et existe toujours.
6. **Parcours du geste, geste ouvert** : `promouvoir` d'un plan neuf **sans**
   `page`, puis le même ajout promu : la sortie porte `modifié : plan créé : …`
   (amendement d'une création) ; `annuler` supprime le plan. Garde le régime
   écrit en Décision 3.
7. **`page.html` lit `donnees.maquettes`** (modèle A34, lecture du gabarit) :
   le script référence `donnees.maquettes`, compose `'maquette : '`, pose
   `href` depuis `lien`, et aucun `innerHTML` n'apparaît dans le bloc qui les
   compose.
8. **A2** (code inchangé) reste vert parce que le gabarit du plan porte
   `maquettes` **et** `CLES_PLAN` les a ; **A19 bis** reste vert (aucun titre de
   section ajouté) et gagne une assertion : le bloc contient
   `maquette : référence` et `maquette introuvable : `, page.html contient
   `'maquette : '`.

### `__tests__/suivi-shape-coherence.test.js`

- **S31** et **S43** assertent aujourd'hui « Cinq modes » : ce ticket les
  **invalide** ; ils passent à `/Six modes/` et `/Six modes, et aucun autre/`
  (le message d'erreur de S31 dit « est devenu six (SKILL-207) »).
- **S30** (« les trois gestes d'écriture ») : la boucle gagne
  `['Étape 3sexies', /^##\s*Étape 3sexies\b/]` et le titre dit « quatre ».
- **S25, S26, S27** : leurs listes de sections gagnent l'Étape 3sexies (pas
  d'« édition ciblée » qui cite `<chemin_main>`, `<copie>` nommée ; `extraire`
  après `brouillon`, `deposer --empreinte` après `extraire` ; `Read` après
  `extraire`, dans cet ordre).
- **Nouveau groupe S (SKILL-207)** :
  - la table des modes porte une ligne `` `/suivi --maquette `` ;
  - § Étape 3sexies existe ; ses blocs `bash` portent `render.mjs" brouillon --plan`
    **sans** `--replan-date`, `extraire`, `deposer`, `promouvoir`, `abandonner` ;
    le corps cite `Glob`, `Read`, `référence`, `/send`, Étape 0, Étape 1,
    Étape 7, et `Pas d'Étape 6` ; il nomme l'amendement d'un geste ouvert ;
  - « quatre » gestes est écrit dans le paragraphe de l'invariant, la ligne
    `/suivi init` et la première puce des § Règles strictes ; la ligne
    `/suivi --annuler` et § Étape 3quater citent `--maquette` ; § Étape 7 cite
    `3sexies` ; § Étape 4 cite `maquette introuvable` ; § Régimes cite
    `--maquette` ;
  - § Gabarit du plan cite `maquettes` et « à ne pas recopier » près d'elle.
  Mutations-témoins : ajouter `--replan-date` au `brouillon` de l'Étape 3sexies
  → rouge ; retirer « Pas d'Étape 6 » de l'Étape 3sexies → rouge.

Les autres groupes S* et A* restent verts sans retouche : seuls S25, S26, S27,
S30, S31 et S43 portent sur les listes de gestes ou de modes que ce ticket
change (constaté par `grep -n "Cinq modes\|trois gestes\|3ter'" __tests__/suivi-*.js`),
et S5 (`CLES_ATTENDUES`) sur les clés du gabarit du plan : il gagne `chemin` et
`maquettes` (amendé le 2026-12-05, escalade E1 ci-dessous).

## Vérification

Dans le worktree d'implémentation de `claude-config` (hors de son
arborescence, `node_modules` gitignoré : l'installation est un préalable) :

```bash
npm install
npx vitest run __tests__/suivi-render-coherence.test.js __tests__/suivi-shape-coherence.test.js
npm test
```

Les trois commandes rendent exit 0 ; `npm test` est la suite complète.

## Challenge

Dosage cas 2 (2026-10-30) : deux challengers vierges, lentilles archi et
sceptique. Objections fusionnées et numérotées par l'orchestrateur.

**À regarder** — préco présentée à l'utilisateur, acceptée (« ok ») :

1. `--maquette` sur un geste ouvert l'amende (sortie cumulée, annulation du
   tout) → **révisée** : régime écrit (Décision 3, Étape 3sexies, test 6).
   Tranchée par l'utilisateur.
2. Maquette produite dans un worktree, absente de `main` → **révisée** : arrêt
   « `/send` d'abord », lien toujours dans `main`. Tranchée par l'utilisateur.
3. Titre par défaut = nom de fichier : la maquette refaite s'ajoutait au lieu de
   remplacer, et deux homonymes s'écrasaient → **révisée** : titre par défaut
   `référence`. Tranchée par l'utilisateur.

**Le reste** — préco non contestée :

4. Chemin relatif qui sort du dépôt, `C:x`, UNC acceptés → **révisée** : garde
   `cheminHorsDepot` extraite de `configPossibilites`.
5. Un dossier rendu en lien → **révisée** : `statSync().isFile()`.
6. Une entrée décorative invalide bloquait tout le plan, à rebours de
   `possibilite` → **révisée** : avertissement + dérive, jamais d'`Error`.
7. Unicité du titre, brut ou rogné → **révisée** : rogné.
8. `init`/`--replan` posaient la clé sans constat → **révisée** : même constat.
9. Exemple du gabarit sans « à ne pas recopier » → **révisée**.
10. Alerte en texte libre qui double le lien → **révisée** : retirée par le geste
    et au `--replan`.
11. `<chemin>` passé au shell par `ls` → **révisée** : constat par `Glob`.
12. Délimitation de `--titre` → **révisée** : guillemets.
13. Étape 4 (Dérives) et § Régimes non mis à jour → **révisée**.
14. Cas d'erreur de `lirePlan` non couverts → **révisée** (test 2).
15. S48 sans « Pas d'Étape 6 » ni cas identique → **révisée**.
16. `mouvements` : titre seul, ordre seul → **révisée** (test 3).
17. `npm install` hors du bloc rejouable → **révisée**.
18. Point de départ du parcours ambigu (geste de création resté ouvert) →
    **révisée** : `page` intermédiaire (test 5), cas ouvert à part (test 6).
19. « `win32` **et** `posix` » lisible comme une conjonction → **révisée** :
    « si l'un quelconque est vrai ».
20. S25–S27 ne couvraient pas l'Étape 3sexies → **révisée**.
21. Retouches de prose (« quatre gestes », lignes de table, Étape 7, Règles
    strictes) sans garde → **révisée** : assertions du nouveau groupe S.

## Escalades (D10)

### E1 (déclaration première passe) — S5 recopie les clés du gabarit du plan, contre « restent verts sans retouche »
→ Traitée sur place (2026-12-05).

**La contradiction.** `specs/skill-207.md`, § Portée 3 (« § Gabarit du plan :
l'exemple JSON porte `"maquettes": [{ "titre": …, "chemin": … }]` ») et § Tests,
point 8 (ligne 264 : « le gabarit du plan porte `maquettes` ») exigent que le
gabarit gagne les clés `maquettes` et `chemin`. Or § Tests, ligne 296, affirme :
« Les autres groupes S* et A* restent verts sans retouche : seuls S25, S26, S27,
S30, S31 et S43 portent sur les listes de gestes ou de modes que ce ticket
change ». Le groupe S5 (SKILL-118) de `__tests__/suivi-shape-coherence.test.js`
(`CLES_ATTENDUES`, ligne 205) recopie en dur les clés de ce même gabarit : toute
implémentation conforme au § Portée le fait rougir. Le grep de la maturation
(`Cinq modes\|trois gestes\|3ter'`) ne visait que les modes et gestes, pas les
clés du gabarit.

**Le choix de l'implémenteur.** `chemin` et `maquettes` ajoutés à `CLES_ATTENDUES`
de S5, avec un commentaire SKILL-207 — le geste que SKILL-163 et SKILL-169 ont
déjà fait pour leurs clés. Le plus conservatif : l'autre issue, retirer
`maquettes` du gabarit, violerait une clause explicite du § Portée et ferait
rougir A2.

**Issues possibles, non tranchées.**
- Ratifier la retouche de S5 telle quelle, et corriger la clause de la ligne 296
  pour qu'elle nomme S5.
- Faire dériver S5 de `CLES_PLAN` (ou de A2) plutôt que d'une liste recopiée,
  pour qu'un prochain ajout de clé ne rejoue pas la même contradiction — un
  ticket à part.

**Diagnostic de méthode** : contrôle **1** (« Grep le nom, pas seulement ses
porteurs connus ») — la recherche de la maturation visait les modes et les gestes
(`Cinq modes\|trois gestes\|3ter'`), pas les clés `maquettes` et `chemin` que le
ticket ajoutait au gabarit.

**Arbitrage (2026-12-05, tranché par l'utilisateur)** : première issue — la
retouche de S5 est ratifiée, et la clause du § Tests est corrigée sur place pour
nommer S5. Écartée : faire dériver S5 de `CLES_PLAN` ; la recopie est ce qui fait
de S5 une garde, chaque nouvelle clé du gabarit devant y être actée.
