---
id: SKILL-35
title: Test de coherence : le bundle backlog execute doit etre celui commite dans claude-config
type: ticket
status: shipped
priority: must
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-21
---

# SKILL-35

## Problème

**Verrou anti-récidive de SKILL-33**, ouvert par sa Décision (« la piste … est la
bonne, mais elle porte un numéro : SKILL-35 ») et débloqué par sa livraison. Ce
n'est pas un maillon de l'épic « prompt hors skill » ; il passe avant SKILL-34.

SKILL-33 a remis git d'accord avec le runtime. **Rien n'empêche la dérive de
recommencer**, et rien ne l'aurait vue venir la première fois : le § Problème de
SKILL-33 le dit en toutes lettres —

> Aucun test ne voit ce couple : `F4` de `commands-shape-coherence.test.js` ne
> compare que des `.md` entre eux, et le `EFFORTS_OFFICIELS` de la famille `L1`
> (SKILL-27) est déclaré en dur — délibérément, pour ne pas se valider contre le
> fichier qu'il contrôle.

Le trou est structurel, pas accidentel. Le dépôt tient aujourd'hui **deux** arêtes
d'un triangle à trois sommets, et jamais la troisième :

| Arête | Tenue par | Ce qu'elle prouve |
|---|---|---|
| `commands/backlog.md` ↔ `commands/sdd-run-ticket.md` | F4 (SKILL-04) | les deux documents s'accordent |
| `commands/backlog.md` ↔ liste en dur `EFFORTS_OFFICIELS` | L1 (SKILL-27) | la doc dit le vocabulaire officiel |
| `commands/backlog.md` ↔ **`tools/backlog/backlog.mjs`** | **personne** | l'outil accepte ce que la doc prescrit |

F4 ne peut pas boucher ce trou par construction : deux documents périmés du même
périmé s'accordent parfaitement. L1 ne le peut pas davantage, et ne doit surtout pas
essayer — sa liste est en dur **exprès** ; la brancher sur le bundle la ferait se
valider contre l'artefact qu'elle contrôle, exactement le défaut qu'elle a été écrite
pour ne pas reproduire.

Résultat mesuré à l'ouverture de SKILL-33 : sur un checkout propre, le bundle commité
**refusait** les cinq valeurs que `commands/backlog.md:49` prescrit
(`z.enum(EXEC_EFFORTS)` sur l'ancien vocabulaire), et la suite était **verte**.

### Ce qui recommencerait à l'identique

`tools/backlog/backlog.mjs` est un artefact **généré** dans un autre dépôt
(`backlog-cli` → `esbuild` → `self-update`). Il entre ici par copie. Toute évolution
de son vocabulaire d'exécution — une valeur d'`effort` ajoutée, retirée, renommée —
arrive donc **sans** que rien dans `claude-config` n'oblige à toucher la ligne 49 de
`commands/backlog.md`, ni l'inverse. C'est précisément ce qui s'est produit avec
BLG-01, et rien n'a changé au dispositif depuis.

### État mesuré le 2026-08-21 (re-mesuré, non recopié)

L'invariant de SKILL-33 tient :

```
git -C ~/.claude show HEAD:tools/backlog/backlog.mjs | sha256sum
  → 85bfb6aaed399552d4d9ae03e88fe9b66854c42e6b3588f03a41aca4bbd16311
sha256sum ~/.claude/tools/backlog/backlog.mjs
  → 85bfb6aaed399552d4d9ae03e88fe9b66854c42e6b3588f03a41aca4bbd16311
```

Vocabulaires en présence — bundle (`tools/backlog/backlog.mjs:15274-15284`) contre
doc (`commands/backlog.md:49`) :

| Axe | Bundle commité | `commands/backlog.md:49` | Verdict |
|---|---|---|---|
| `effort` | `EXEC_EFFORTS = ["low","medium","high","xhigh","max"]` | `<low\|medium\|high\|xhigh\|max>` | **identiques** |
| `review` | `EXEC_REVIEWS = ["none","light","deep"]` | `<none\|light\|deep>` | **identiques** |
| `model` | `EXEC_MODELS = ["fable","opus","sonnet"]` (+ `LEGACY_EXEC_MODELS = ["haiku"]`, lecture seule) | `<fable\|opus\|sonnet\|haiku>` | **divergents** |

Le ticket naît donc vert sur `effort` et `review`, et rouge sur `model` — cette
dernière divergence étant l'escalade E1/E3 de SKILL-33, en attente d'arbitrage
utilisateur *(⚠️ à l'écriture de ce ticket — **levé depuis** par SKILL-41/SKILL-48,
voir § M1.4 plus bas)*. Cf. § Décision, elle décide de la portée du verrou.

## Décision

Deux conceptions étaient sur la table. **Une seule est retenue** ; la seconde est
écartée avec sa raison, pas laissée en réserve.

### Retenu — épingler la doc contre le bundle **commité**, sur `effort` et `review`

Un test nouveau compare l'énuméré littéral de `commands/backlog.md:49` aux constantes
du bundle **lu comme du texte**. C'est la troisième arête du triangle, et rien
d'autre : hermétique, déterministe, local au checkout, vrai sur n'importe quel clone.

Avec L1 déjà en place, la fermeture est transitive et **sans court-circuit** :

```
EFFORTS_OFFICIELS (en dur, L1) ──── commands/backlog.md:49 ──── EXEC_EFFORTS (bundle)
        SKILL-27                          SKILL-35 (ici)
```

`EFFORTS_OFFICIELS` **n'est pas** factorisé contre le bundle, et ne doit jamais
l'être : c'est la seule déclaration du dépôt qui ne dépende d'aucun fichier
contrôlé. M1 s'y ajoute, ne la remplace pas.

**Trois axes, trois traitements distincts** — table lisible plutôt que trois
silences :

| Axe | Traité ici ? | Pourquoi |
|---|---|---|
| `effort` | **oui** | l'axe du défaut de SKILL-33 ; vert à la naissance |
| `review` | **oui** | même mécanisme, même risque de dérive, aucun obstacle : vert à la naissance. L'exclure serait reproduire l'omission qui a produit SKILL-33 (« `specs/skill-27.md` avait déjà inventorié le point … et la proposition n'a jamais été faite ») |
| `model` | **non** (⚠️ *à l'écriture de ce ticket — **levé depuis** par SKILL-41/SKILL-48, voir § M1.4 ci-dessous*) | prémisse expirée depuis BLG-01, arbitrage utilisateur en cours (§ ci-dessous) |

### Écarté — la comparaison `$HOME` ↔ dépôt

L'autre piste — comparer `$HOME/.claude/tools/backlog/backlog.mjs` au bundle du
dépôt — porte littéralement le titre du ticket. Elle est écartée pour quatre raisons,
dont les trois premières sont vérifiées et la quatrième décisive.

1. **Tautologie dans `~/.claude`.** Le chemin du dépôt et le chemin `$HOME` y
   désignent **le même fichier** ; l'assertion y passe sans rien prouver, et ne mord
   que depuis un worktree.
2. **Faux positif permanent depuis un worktree.** Les deux chemins divergent
   **légitimement** dès que le worktree a forké avant une mise à jour du bundle. On
   peut l'atténuer — comparer contre la réf partagée `main` plutôt que contre le
   `HEAD` du worktree, les worktrees partageant les réfs — mais c'est un rafistolage
   qui suppose que le checkout live est sur `main` et propre sur ces chemins.
3. **Absence légitime hors de ce poste.** Sur un clone frais ou en CI,
   `~/.claude/tools/backlog/backlog.mjs` peut ne pas exister : il faudrait un skip
   propre, sur le modèle de la garde `existsSync` de `COHERENCE_CHECK_SCRIPT`
   (BLG-02, `lib/backlog/cli.ts:549-558`).
4. **Décisif — son sujet est un fichier hors du dépôt.** Un rouge n'y est pas
   réparable par la branche en revue : le geste correctif est un commit dans
   `$HOME`, que le worktree ne peut pas faire. Le test bloquerait donc la gate d'un
   ticket sans rapport, sur un état que ce ticket ne peut pas corriger. Et partout
   ailleurs — clone frais, CI, poste neuf — il se sauterait tout seul, c'est-à-dire
   **exactement là où le défaut de SKILL-33 mordait** (« sur un checkout propre,
   l'outil rejette les cinq valeurs d'effort »). Un verrou qui ne peut rougir que là
   où personne ne peut le réparer, et se tait partout où il servirait, n'est pas un
   verrou.

**Conséquence à noter, parce qu'elle inverse une intuition** : le troisième piège
ci-dessus est un piège **de la piste écartée uniquement**. Dans la conception
retenue, le bundle lu est celui du dépôt — **commité, donc présent dans tout
clone**. Il n'y a rien à sauter : un bundle absent est un dépôt cassé, et doit être
**rouge**, jamais un `exit 0`. Aucune garde `existsSync` n'entre dans ce ticket.

**Ce qui n'est pas laissé à découvert.** L'invariant « bundle exécuté ↔ bundle
commité » reste tenu par le § Vérification de SKILL-33 (points 2 et 3), une check-list
manuelle. Le transformer en test est un travail distinct, aux contraintes propres ;
ce ticket ne le fait pas et ne le propose pas.

**Le titre du ticket reflète la piste écartée.** Il a été posé à l'ouverture, avant
que la Décision de SKILL-33 ne désigne l'autre piste sous ce numéro. Il n'est **pas**
corrigé ici : le frontmatter ne se mute que par l'outil, et le bundle commité n'a pas
de verbe `set <ID> title=` (c'est BLG-04/BLG-05, ouverts dans `backlog-cli`). Signalé,
pas retouché à la main.

### Le fichier lu est celui du **working tree**, pas `git show HEAD:`

Sous-décision, avec son coût assumé.

Les deux sources coïncident sur tout checkout propre — donc sur tout worktree, et sur
tout clone. Elles ne divergent que sur le checkout **live** `$HOME`, où le working
tree peut porter une sortie de `self-update` non commitée : là, `git show HEAD:`
verrait le défaut de SKILL-33 et le working tree ne le verrait pas.

C'est le working tree qui est retenu :

- **La gate doit valider le changement en revue, pas son parent.** Un test qui lit
  `HEAD` est structurellement incapable de voir l'édition qu'un ticket fait à
  `commands/backlog.md:49` : il serait vert sur le commit qui casse la cohérence, et
  rouge à la gate du ticket **suivant**, en accusant le mauvais changement.
- **Hermétique.** Aucun sous-processus `git`, aucune dépendance à un dépôt : le test
  tourne sur une archive exportée comme sur un clone.
- **Le cas manqué appartient à la piste écartée.** « Working tree sale sur `$HOME` »
  est le sujet de la piste `$HOME`, tranchée ci-dessus et couverte par le
  § Vérification de SKILL-33.

### `model` reste dehors, et ce n'est pas un oubli

> ⚠️ **Levé par SKILL-41, arbitrage clos par SKILL-48 (2026-08-22)** : la section
> ci-dessous décrit l'arbitrage **tel qu'il se posait à l'écriture de ce ticket**.
> Il a eu lieu depuis : `--model` **est** épinglé contre `EXEC_MODELS` (et
> `LEGACY_EXEC_MODELS`) par la famille **M1.5**
> (`__tests__/backlog-bundle-coherence.test.js`, voir `specs/skill-41.md` § M1.5), et
> la suite est verte. Voir § M1.4 plus bas pour le détail de la levée. Le texte qui
> suit reste pour mémoire du raisonnement d'origine, il ne décrit plus l'état actuel.

Épingler `--model` contre `EXEC_MODELS` rendrait le test **rouge à sa naissance** :
la doc prescrit `haiku`, le bundle le refuse à l'écriture (`EXEC_MODELS` sans
`haiku`, `cmdMature` rejetant explicitement la valeur). C'est l'escalade E1/E3 de
SKILL-33, en attente d'arbitrage utilisateur — un arbitrage de **portée** qui
recouvre trois pièces couplées, dont la forme de F4.

Un assouplissement était possible et est **rejeté** : comparer la doc à
`READ_TOLERANT_MODELS` (= `EXEC_MODELS ∪ LEGACY_EXEC_MODELS`) serait vert aujourd'hui
— mais bénirait le défaut. La ligne 49 documente une commande d'**écriture** ; y
lister une valeur que `mature` refuse est précisément ce que l'escalade demande de
trancher. Un test qui la fige rendrait la correction future rouge, c'est-à-dire
rendrait l'arbitrage plus coûteux au lieu de le laisser libre.

M1 est donc muet sur `model`. F4 n'est **pas** touché : sa moitié `effort ∈ {…}`
reste fondée, sa moitié `model` reste au dossier de l'escalade.

### Le constant lu doit être porteur

Lire `EXEC_EFFORTS = [...]` ne prouve pas que cette constante pilote quoi que ce
soit : un bundle où le schéma serait recâblé sur une autre liste laisserait le test
vert. Le test assertera donc aussi que la constante est **branchée sur le schéma**
(`enum(EXEC_EFFORTS)` / `enum(EXEC_REVIEWS)` présents dans le bundle,
`tools/backlog/backlog.mjs:15330-15331`).

### Lecture en **texte**, jamais en ESM

Le bundle pèse **656 524 octets** (mesuré). Il n'est ni importé ni exécuté : il est
lu en `utf8` et regexé, comme un fichier de données. Deux raisons :

- **SKILL-14** : un `.mjs` en CRLF fait rapporter à Vitest une fausse `SyntaxError` à
  l'import ESM — vérifié en réel.
- Un `import` chargerait 656 Ko de code dans le processus de test pour en extraire
  deux tableaux littéraux.

`.gitattributes` porte **déjà** `tools/backlog/* text eol=lf`, posé par SKILL-33
expressément pour que ce ticket le trouve en place. **Ne pas le reposer, ne pas le
« corriger ».** Sans lui, ce test serait vert ici et rouge sur un clone frais. Cela
ne dispense pas de normaliser CRLF → LF à la lecture, selon la convention du dépôt
(`__tests__/helpers/prompt-blocks.js:35`) : les deux protègent des choses
différentes.

### Fichier de test neuf, pas une famille de plus dans `commands-shape-coherence.test.js`

Deux raisons :

- **Propriété.** `__tests__/commands-shape-coherence.test.js` appartient à SKILL-27 ;
  la convention du dépôt est qu'un ticket tiers n'y touche que sur autorisation
  écrite (cf. `__tests__/helpers/prompt-blocks.js`, note de propriété sur `F3`).
- **Sujet.** Ce fichier contrôle la forme des `commands/*.md` **entre eux**. M1
  traverse `commands/` × `tools/` — un sujet distinct, comme
  `agent-defs-coherence.test.js` traverse `agents/` × `tools/agent-defs/`.

Lettre de famille : **`M`**, libre (familles occupées : `D2 F0-F4 G1 H1 I1 J1 K1 L1
R1 S1-S4`).

## Portée

**Un seul dépôt : `~/.claude` (claude-config). Un seul fichier, neuf.**

| Fichier | Nature | Geste |
|---|---|---|
| `__tests__/backlog-bundle-coherence.test.js` | source, **nouveau** | créé |

Rien d'autre. En particulier :

- `commands/backlog.md` — **non modifié**. Sa ligne 49 est la source canonique lue,
  et elle est déjà juste sur `effort` et `review`.
- `tools/backlog/backlog.mjs` — **non modifié**. Artefact généré, lu seulement.
- `.gitattributes` — **non modifié** (l'attribut est déjà posé, SKILL-33).
- `__tests__/commands-shape-coherence.test.js` — **non modifié** (F4 et L1 intacts).

**Commit scopé, obligatoire.** `$HOME/.claude` est un checkout **vivant** qui porte en
permanence des modifications étrangères au ticket (`settings.json`,
`scheduled-tasks/` — SKILL-39). `--only` sur les chemins nommés, jamais autre chose ;
ni `stash` ni `clean`.

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence
(`<home>/claude-config-wt/<nom>`) et gitignore `node_modules/` : `npm install` y est
un préalable **explicite** à `npm test`, pas un no-op comme sur un worktree imbriqué.

## Hors-scope

- **La comparaison `$HOME` ↔ dépôt** — tranchée et écartée (§ Décision). Ne pas la
  rajouter « en plus » : les deux pistes ne couvrent pas la même chose, et le cumul
  ferait entrer dans la suite un test non hermétique dont le rouge n'est pas
  réparable depuis la branche en revue.
- **`--model` / `EXEC_MODELS` / la forme de F4** — escalade E1/E3 de SKILL-33, en
  attente d'arbitrage utilisateur *(⚠️ à l'écriture de ce ticket — **levé depuis**
  par SKILL-41/SKILL-48, voir § M1.4 plus bas : `--model` est désormais épinglé par
  la famille M1.5)*. Ni épinglé, ni assoupli, ni contourné **par ce ticket**.
- **`backlog-cli`** — aucun `lib/`, aucun test, aucune version, aucun `build`, aucun
  `self-update`. Ce ticket lit le bundle tel qu'il est commité ; il ne le régénère
  pas.
- **`.gitattributes`** — déjà posé par SKILL-33. Ne pas le reposer.
- **`EFFORTS_OFFICIELS` de L1** — déclaré en dur délibérément. Ne pas le factoriser
  contre le bundle : ce serait détruire la seule référence indépendante du dépôt.
- **`settings.json`, `scheduled-tasks/`** — état vivant du checkout, sujet de
  SKILL-39 (ouvert, non maturé). Ne pas les commiter, ne pas les stasher, ne pas les
  nettoyer.
- **Le titre du ticket** — désaligné avec la conception retenue, signalé au
  § Décision. Le frontmatter ne se mute que par l'outil, qui n'a pas de verbe
  `set title` (BLG-04/BLG-05, ouverts ailleurs).

## Tests

Fichier neuf : `__tests__/backlog-bundle-coherence.test.js`, famille **`M1`**.

Conventions reprises du dépôt : `REPO_ROOT` dérivé de `import.meta.url`
(`commands-shape-coherence.test.js:23`), lecture `utf8` normalisée CRLF → LF, message
d'assertion explicite portant la cause **et** le geste correctif.

Deux extracteurs, tous deux locaux à ce fichier (copie délibérée, même convention que
la copie locale de `extractEnumFromSetNotation` dans L1 : F4 appartient à SKILL-04 et
ne doit pas être touché) :

- `extractUsageEnum(raw, flag)` — la ligne d'usage `mature` de
  `commands/backlog.md` ; forme `--effort <low\|medium\|high\|xhigh\|max>`, le `|`
  d'une table markdown étant échappé par un backslash **littéral**.
- `extractBundleConst(raw, name)` — le tableau littéral affecté à la constante :
  motif `NAME = [ ... ]`. ⚠️ Doit viser l'**affectation**, pas la ligne
  `var A, B, EXEC_EFFORTS, …;` (l'entête de hoisting d'esbuild, ligne 15259) ni
  l'usage `enum(EXEC_EFFORTS)` (ligne 15330) — le `= [` les exclut tous deux.

### M1.1 — les deux sources existent et sont lisibles

| Cas | Attendu |
|---|---|
| `tools/backlog/backlog.mjs` présent | oui — **rouge** sinon, jamais un skip (le bundle est commité : absent = dépôt cassé) |
| `commands/backlog.md:49` cite un `--effort <…>` littéral non vide | oui |
| `commands/backlog.md:49` cite un `--review <…>` littéral non vide | oui |
| `EXEC_EFFORTS = [...]` extractible du bundle | oui — **rouge** sinon (la forme du bundle a changé : le verrou doit hurler, pas se désarmer) |
| `EXEC_REVIEWS = [...]` extractible du bundle | oui — idem |

⚠️ Mutation D3 : remplacer le motif d'extraction par un motif qui ne matche jamais →
ces assertions doivent **rougir**, pas rendre un tableau vide qui passerait
trivialement les égalités de M1.2.

### M1.2 — la doc prescrit exactement ce que le bundle accepte

| Test | Comparaison |
|---|---|
| `effort` | `--effort <…>` de `commands/backlog.md` **==** `EXEC_EFFORTS` du bundle, **valeurs et ordre** |
| `review` | `--review <…>` de `commands/backlog.md` **==** `EXEC_REVIEWS` du bundle, **valeurs et ordre** |

Égalité **stricte**, pas une inclusion. `LEGACY_EFFORT_ALIASES`
(`none|think|think-hard|ultrathink`) n'entre **pas** dans la comparaison : ce sont des
alias normalisés à l'écriture, que L1 interdit précisément de citer dans
`commands/backlog.md` (« `ne contient plus la chaîne "think-hard"` »). Comparer à
l'ensemble accepté en entrée, et non à l'ensemble canonique, autoriserait la doc à
republier le vocabulaire d'avant BLG-01.

⚠️ Mutations D3, une par axe :
- remplacer `xhigh` par `ultra` dans la ligne 49 de `commands/backlog.md`, sans
  toucher au bundle → **rouge** (c'est le sens « la doc dérive ») ;
- remplacer `"deep"` par `"heavy"` dans `EXEC_REVIEWS` du bundle, sans toucher la doc
  → **rouge** (c'est le sens « l'outil dérive », celui que SKILL-33 a subi et
  qu'aucun test existant ne voit) ;
- réordonner l'un des deux énumérés sans changer les valeurs → **rouge** (l'ordre
  porte du sens : c'est l'échelle de dosage).

### M1.3 — la constante lue est branchée sur le schéma

| Test | Attendu |
|---|---|
| le bundle contient `enum(EXEC_EFFORTS)` | oui |
| le bundle contient `enum(EXEC_REVIEWS)` | oui |

⚠️ Mutation D3 : recâbler le schéma sur une liste littérale
(`enum(["a","b"])`) en laissant `EXEC_EFFORTS` intact → **rouge**. Sans cette
famille, M1.2 validerait une constante morte.

### M1.4 — `model` est explicitement hors du verrou (⚠️ LEVÉE — voir SKILL-41/SKILL-48)

⚠️ **Levée** (SKILL-48, arbitrage 2026-08-22, escalade E1.a de SKILL-41) : cette
section décrivait un état qui n'existe plus. Elle affirmait que le fichier ne
contient pas `EXEC_MODELS` et que la mutation-témoin décrite ci-dessous rougirait
— c'est **faux depuis SKILL-41** : la famille M1.5
(`__tests__/backlog-bundle-coherence.test.js`) fait exactement cette comparaison
`--model` ↔ `EXEC_MODELS` (et `LEGACY_EXEC_MODELS`), et la suite est verte. Section
conservée (non supprimée) pour tracer pourquoi ce verrou n'existe plus ici : voir
`specs/skill-41.md` § M1.5 pour l'état actuel.

| Test | Attendu |
|---|---|
| ce fichier ne compare aucun énuméré `model` | assertion documentée : le fichier ne contient pas `EXEC_MODELS` |

Garde-fou de **non-régression de portée**, pas de cohérence : elle empêche un futur
ticket de « compléter la famille » par symétrie apparente et de la rendre rouge à sa
naissance, sans avoir lu l'escalade E1/E3. Son message d'échec pointe
`specs/skill-33.md`, § « Escalade E1/E3 ».

⚠️ Mutation D3 (historique, ne s'applique plus) : ajouter un test `--model` ↔
`EXEC_MODELS` → **rouge** (et il l'aurait été deux fois : par lui-même, et par cette
garde). C'est précisément ce que SKILL-41 a fait, en connaissance de cause.

### Ce que ce ticket **n'ajoute pas**

Aucun test sur `$HOME`, aucune garde `existsSync`, aucun sous-processus `git`, aucune
modification de F4 ni de L1.

## Vérification

Dans cet ordre, dans le worktree :

1. **La suite entière est verte** (le préalable `npm install` est explicite sur ce
   dépôt) :
   ```bash
   npm install && npm test
   ```

2. **Le nouveau fichier tourne bien et n'est pas vide** :
   ```bash
   npx vitest run __tests__/backlog-bundle-coherence.test.js
   ```
   attendu : famille `M1`, au moins 9 assertions, 0 skip.

3. **Aucune assertion ne passe par vacuité** — les deux extracteurs rendent des
   valeurs non vides. Vérifié par M1.1, à confirmer par mutation manuelle d'au moins
   **une** des mutations D3 listées ci-dessus (rouge constaté, puis annulée).

4. **Le verrou mord dans le sens qui manquait** : muter `"deep"` → `"heavy"` dans
   `EXEC_REVIEWS` du bundle du worktree → `npm test` **rouge** ; `git checkout --
   tools/backlog/backlog.mjs` pour annuler. C'est le sens « l'outil dérive, la doc ne
   bouge pas » qu'aucun test du dépôt ne voyait.

5. **F4 et L1 sont intacts** :
   ```bash
   git diff --stat main -- __tests__/commands-shape-coherence.test.js
   ```
   attendu : **vide**.

6. **Le commit est scopé** : `git show --stat HEAD` ne liste que
   `__tests__/backlog-bundle-coherence.test.js` (plus `specs/skill-35.md` et les
   artefacts de backlog si le hook les régénère). `settings.json` et
   `scheduled-tasks/` restent modifiés / non-suivis.

7. **Le bundle n'a pas bougé** :
   ```bash
   git -C ~/.claude status --porcelain -- tools/backlog/
   ```
   attendu : **vide**.
