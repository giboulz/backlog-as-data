---
id: SKILL-124
title: Cran doc a la maturation : proposer review none quand la portee ne touche que des fichiers de documentation
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-13
---

# SKILL-124

## Problème

Le dosage `none` existe — `/mature` le pose, `/sdd-run-ticket` § Étape 6.2 le traite
explicitement (saut des Étapes 6.3 à 6.6, détour conservé vers 6.6.5, renvoi vers 6.8
avec `reviewed: false`). Il n'est **jamais** engagé :

- sur les **199 tickets maturés** de `whereismycard` : 138 `light`, 60 `deep`,
  **1 seul `none`** ;
- sur les **226 fiches de cycle** mesurées : `light` 103, `deep` 122, **`none` 0**.

Or des tickets du corpus livrent de la documentation et rien d'autre, et paient
pourtant la gate entière — implémenteur, relecteurs, agrégateur, correcteur neuf,
registre, fiche de mesure. Trois cas réels de `whereismycard`, classés par le contenu
de leur diff (fichiers `specs/**` et `*.md` contre le reste) :

| Ticket | Titre | Diff |
|---|---|---|
| NAV-20 | « Bandeau de supersession sur nav-18.md § Tests » | 6 specs, 3 autres |
| ANALYTICS-15 | « Appliquer les arbitrages E1 d'ANALYTICS-14 : grep de vérification et citation de ligne » | 4 specs, 1 autre |
| INFRA-53 | « CLAUDE.md : écrire où se vérifie npm run build » | 3 `.md`, **0 code** |

Coût mesuré d'un cycle qu'on aurait pu éviter de faire relire : la gate seule vaut
**6,2 min en `light` et 12,3 min en `deep`** (mesure dure), et le Δ `cacheRead` d'un
cycle est de **5,2 M** (`light`) à **7,3 M** (`deep`).

## Décision

Deux questions sont tranchées ici. La première était posée au § Matière ; la seconde
ne l'était pas, et c'est elle qui déplace la moitié du livrable.

### Question 1 — proposition, pas règle

**La préco du § Matière est confirmée.** Le cran `doc` est une **proposition** faite
au § Récap, que l'utilisateur override — jamais une règle qui pose `none` sans
demander.

Le motif décisif n'est pas l'économie de mécanisme (le format « je lis les signaux →
je propose → l'utilisateur override » existe déjà à l'Étape 5.5 et
`rules/maturation.md` le désigne comme le format de l'échelle `review`), c'est
**l'absence de rattrapage en aval** : un `none` posé par règle sur un § Portée qui
déborde ensuite sur du code ne rencontre plus **aucun** relecteur. Le seul signal qui
survit au dosage `none` est celui que l'**implémenteur déclare lui-même** —
`commands/sdd-run-ticket.md`, § Étape 6.2 :

```bash
cd "$HOME/.claude" && sed -n '/^## Étape 6.2/,/^Sinon, constate/p' commands/sdd-run-ticket.md
```

→ « ⚠️ **Sauf l'Étape 6.6.5** : si l'implémenteur a déclaré une escalade de spec dans
son rapport de première passe (sa SECONDE source de déclenchement) … ⛔ Ce détour
reste borné à cette SECONDE source ». Un débordement que l'implémenteur ne déclare
pas n'est donc constaté par personne. Faire porter ce risque à l'utilisateur, **avec
le critère sous les yeux au moment où il répond au récap**, est la seule issue qui ne
supprime pas une gate en silence.

### Question 2 — le critère ne vit pas dans `/mature`

Le § Matière situe le livrable dans `commands/mature.md`, § Étape 6 et § Récap. C'est
**vrai pour la mécanique, faux pour le critère**, et l'écrire là violerait un domicile
déjà posé par écrit. `rules/maturation.md` sépare les deux moitiés de l'échelle
`review` :

```bash
cd "$HOME/.claude" && grep -n "échelle écrite" rules/maturation.md
```

→ « son **format** (`je lis les signaux → je propose → l'utilisateur override`) suit
le dosage de challenge de `/mature`, § Étape 5.5 ; son **contenu**
(`none`/`light`/`deep`, quand choisir `deep`) vit dans `commands/backlog.md`,
§ Étape 1 ». Et `commands/mature.md` § Étape 6 s'interdit lui-même la copie : « Les
trois vocabulaires et la doctrine « quand choisir `deep` » vivent chez `/backlog` …
Ce skill n'en pose pas de seconde copie. »

« Quand proposer `none` » est du **contenu**. Il s'écrit donc chez `/backlog`, à côté
de « Quand choisir `deep` » dont il est le pendant manquant ; `/mature` ne gagne que
la **mécanique** de proposition et le renvoi. C'est aussi ce qui rend le critère
disponible à l'autre lecteur de `/backlog` — une maturation faite à la main par le
CLI, hors de `/mature`.

### Le critère lui-même — trois conditions, et une exclusion qui est le cœur

> ⚠️ **Supersédé par SKILL-130** — la condition 2 porte désormais sur le rôle du fichier.

« doc-only » ne se teste pas sur l'extension. Le § Portée d'un ticket est doc-only
quand **les trois** conditions tiennent :

1. tous les fichiers que le § Portée met **en écriture** sont de la documentation —
   `specs/**`, `*.md`, un changelog, un README ;
2. **aucun** d'eux n'est lu par un agent ni exécuté par un outil au cours d'un
   cycle ;
3. le § Portée ne prescrit aucune écriture de code ni de test.

⛔ **La condition 2 est l'exclusion, et elle se constate dans le dépôt cible.** Le
markdown qui est le **livrable exécutable** d'un dépôt n'est pas de la documentation :
dans `claude-config` (`$HOME/.claude`), `commands/**`, `prompts/**`, `steps/**`,
`rules/**` et `CLAUDE.md` sont lus par un agent, et un mode d'emploi faux casse un
cycle aussi sûrement qu'un bug. Ce ticket-ci en est l'illustration : son § Portée ne
touche que du `.md` et des tests, et il n'est **pas** doc-only.

## Portée

**Trois fichiers, aucun neuf.**

| Fichier | Ce qui change |
|---|---|
| `commands/backlog.md` | § Étape 1, liste « Règles importantes » : une puce neuve **Quand choisir `none`**, insérée juste avant la puce « Quand choisir `deep` » |
| `commands/mature.md` | § Étape 6 (mécanique de proposition + renvoi) et § Récap (ligne `Triplet` du gabarit) |
| `__tests__/mature-skill-coherence.test.js` | familles neuves `MAT44` à `MAT47`, à la suite de `MAT43` |

⚠️ **Ni `commands/mature.md` ni `commands/backlog.md` n'a de plafond de taille** —
constaté :

```bash
cd "$HOME/.claude" && grep -n "PLAFOND_[A-Z_]* =" __tests__/skill-size-ceiling-coherence.test.js
```

→ cinq plafonds, sur `commands/sdd-run-ticket.md`, `prompts/`, `steps/`, `CLAUDE.md`
et `rules/` ; les deux fichiers de ce ticket n'y figurent pas (la seule occurrence de
`commands/backlog.md` dans ce fichier est un commentaire). Ce ticket allonge deux
skills sans franchir de plafond, et n'en crée pas — voir § Hors-scope.

### D1 — Le critère s'écrit chez `/backlog`, une fois

`commands/backlog.md`, § Étape 1, liste « Règles importantes » : une puce neuve
**« Quand choisir `none` »**, immédiatement avant « Quand choisir `deep` ». Elle
porte, dans cet ordre :

- les **trois conditions cumulatives** du § Décision ;
- l'**exclusion** de la condition 2, avec `claude-config` comme cas fondateur nommé
  (`commands/**`, `prompts/**`, `steps/**`, `rules/**`, `CLAUDE.md`), et la locution
  **« livrable exécutable »** qui sert d'ancre aux tests ;
- ce que `none` retire réellement, sans le redire : renvoi à
  `commands/sdd-run-ticket.md` § Étape 6.2 pour le détour conservé vers 6.6.5 et pour
  le fait que l'escalade déclarée par l'implémenteur est le **seul** signal qui
  survit.

⛔ La puce ne redéfinit **pas** `none`/`light`/`deep` : cette énumération est déjà
deux puces plus haut, et F4 (`__tests__/commands-shape-coherence.test.js`) lit la
ligne `mature <ID> --review <none\|light\|deep>` de la même section comme **source
canonique** du vocabulaire. Ni la ligne d'usage ni l'énumération ne sont touchées.

### D2 — `/mature` § Étape 6 propose, et renvoie

`commands/mature.md`, § Étape 6, après le paragraphe « Un ticket du lot par appel … »
qui porte déjà le renvoi des vocabulaires à `/backlog` : un paragraphe qui prescrit de
**lire le § Portée que l'Étape 5 vient d'écrire**, et, quand il satisfait le critère,
de **proposer** `review none` dans la ligne `Triplet` du récap, avec son motif.

Le format est celui de l'Étape 5.5, **pointé et non refondé** : « tu lis les signaux,
tu proposes le cas dans le récap ; l'utilisateur peut override ». Le paragraphe
**renvoie** à `commands/backlog.md` § Étape 1 pour le critère.

⛔ **Aucune copie du critère dans `commands/mature.md`** : ni les trois conditions, ni
l'exclusion, ni la locution « livrable exécutable ». C'est la même interdiction que
celle que l'Étape 6 s'applique déjà pour « quand choisir `deep` », et `MAT45` la
mécanise.

### D3 — La ligne `Triplet` du gabarit de récap porte la proposition

`commands/mature.md`, § Récap, bloc de gabarit : la ligne `Triplet` gagne une
**variante**, à côté des deux qu'elle porte déjà (« aucun appel — triplet déjà posé et
inchangé », « STOP — statut `parked`/`wont` ») :

```
  Triplet    : <TICKET-ID> → model <MODELE> · effort <EFFORT> · review <REVUE>
               | ⚠️ proposition `none` — § Portée doc-only : <les fichiers qui la satisfont>
```

Le **motif est affiché**, pas seulement la valeur : c'est ce qui rend l'override
informé, et c'est la seule fenêtre où l'utilisateur voit le cran avant qu'il ne
devienne de la donnée.

### D4 — Les quatre régimes de l'Étape 6, chacun nommé

La proposition est **adossée à l'appel `mature`**, pas au statut : elle n'existe que
là où l'Étape 6 appelle réellement l'outil. Le paragraphe de D2 le dit pour les
**quatre** lignes du tableau « Régime de re-maturation » :

| Statut | Proposition `none` |
|---|---|
| `maturing` | **proposée** si le critère tient — c'est le cas nominal |
| statut avancé, **triplet à changer** | **proposée** : l'appel a lieu, le triplet est de la donnée qu'on corrige |
| statut avancé, **triplet identique** | **aucune proposition** — il n'y a pas d'appel `mature` à informer, et la ligne `Triplet` porte déjà sa variante « aucun appel » |
| `parked` · `wont` | **aucune proposition** — le régime est un STOP, la ligne `Triplet` porte déjà sa variante |

### D5 — Ce que ce ticket ne change pas, et pourquoi ça se vérifie

- **Le compte de cinq mutations du § Récap est inchangé.** Afficher une proposition
  n'est pas muter : le seul effet de bord reste la pose du triplet (mutation 5), qui
  existait déjà. `MAT15` compte ces cinq items et doit rester vert **sans retouche**.
- **Le dosage de challenge de l'Étape 5.5 n'est pas touché** — ni ses quatre cas, ni
  sa table, ni son spawn. Le cran `doc` emprunte son **format** (D2) ; il ne modifie
  pas le mécanisme dont il l'emprunte. `MAT25`, `MAT26`, `MAT27` restent verts.
- **`rules/maturation.md` n'est pas touché.** Sa phrase de renvoi (`MAT31`) désigne
  déjà `commands/backlog.md` comme domicile du contenu de l'échelle `review` : ce
  ticket **s'y conforme**, il ne la réécrit pas.
- **`commands/sdd-run-ticket.md` n'est pas touché** — voir § Hors-scope. C'est aussi
  ce qui rend ce ticket indépendant des deux autres de sa vague (SKILL-125,
  SKILL-126), qui y écrivent tous les deux.

## Hors-scope

- **Aucune détection mécanique du diff.** Rien ici ne classe des fichiers
  automatiquement, ni à la maturation (le diff n'existe pas encore), ni à
  l'intégration. Le critère est lu par l'orchestrateur sur un § Portée qu'il vient
  d'écrire, et arbitré par l'utilisateur. Un classement outillé serait un autre
  ticket, et il devrait d'abord dire où il s'exécute.
- **`commands/sdd-run-ticket.md` n'est pas modifié.** Le traitement du dosage `none`
  y est déjà écrit et testé (§ Étape 6.2, § Étape 6.8) ; ce ticket **alimente** ce
  chemin, il ne le change pas. En particulier, le détour vers 6.6.5 et sa borne à la
  seconde source restent tels quels.
- **Aucune rétro-maturation.** Les tickets déjà maturés en `light` ne sont pas
  re-examinés : le régime « triplet identique » de l'Étape 6 réécrirait `matured` à
  la date du jour, et le gain d'un cycle déjà lancé est nul.
- **Aucun plafond de taille créé** pour `commands/mature.md` ni `commands/backlog.md`
  — constat en § Portée. Même arbitrage qu'au § Hors-scope de
  [SKILL-102](skill-102.md), inchangé : un skill lu à l'invocation n'est ni une
  surface chargée à chaque session, ni le poste fixe d'un orchestrateur.
- **Le vocabulaire `none|light|deep` et le CLI ne bougent pas.** `mature --review
  none` fonctionne déjà ; ce ticket écrit **quand** le proposer, pas comment l'écrire.
- **Pas de `--review-why`.** L'idée est explicitement écartée par
  `commands/backlog.md` § Étape 1 (« Ne pas la re-proposer ») ; la puce neuve ne
  demande aucune justification écrite.

## Tests

Dans `__tests__/mature-skill-coherence.test.js` — le fichier est nommé d'après son
**sujet** et c'est son cinquième ticket ; ⛔ ne pas en ouvrir un par ticket. Familles
neuves `MAT44` à `MAT47`, à la suite de `MAT43`. Chaque cas nomme la
**mutation-témoin** qui doit le faire rougir.

⚠️ **Deux de ces familles assertent sur `commands/backlog.md`**, un fichier qui n'est
pas `/mature`. C'est délibéré et ce n'est pas neuf : `MAT31` asserte déjà sur
`rules/maturation.md`, pour la même raison — un **renvoi** et sa **cible** ne se
testent pas séparément, sinon le pointeur survit à la disparition du texte pointé.
Déclarer la constante `BACKLOG_FILE = 'commands/backlog.md'` près de `MATURE_FILE`.

1. **`MAT44` — le critère existe chez `/backlog` (D1).** Trois `it()`, une assertion
   par élément : une assertion unique en laisserait disparaître deux sans rougir
   (même raison que `MAT9` et `MAT37`).
   - la section `## Étape 1` de `commands/backlog.md` contient une puce
     « Quand choisir `none` » ;
   - cette section contient la locution **« livrable exécutable »** — l'ancre de
     l'exclusion ;
   - elle nomme au moins deux des dossiers du cas fondateur (`commands/`,
     `prompts/`, `steps/`, `rules/`) **et** `CLAUDE.md`.
   ⚠️ Mutation-témoin : retirer la puce → rouge sur les trois ; garder la puce en
   supprimant sa phrase d'exclusion → rouge sur les deux dernières seulement, et
   c'est précisément le défaut qu'on veut voir (un critère par extension).
2. **`MAT45` — `/mature` propose et renvoie, sans recopier (D2).** Quatre `it()` sur
   la section `## Étape 6 — Poser le triplet` :
   - elle contient `propose` **et** `override` — le format de l'Étape 5.5 ;
   - elle nomme `commands/backlog.md` — le renvoi au critère ;
   - elle nomme `none` **et** `§ Portée` — la proposition a bien un objet ;
   - elle ne contient **pas** la locution « livrable exécutable » — assertion
     `.toBe(false)` : c'est la garde anti-seconde-copie, et sa disparition est
     exactement ce que l'Étape 6 s'interdit par écrit pour « quand choisir `deep` ».
   ⚠️ Mutation-témoin : recopier la phrase d'exclusion de `backlog.md` dans
   l'Étape 6 → rouge sur la quatrième ; retirer le renvoi `commands/backlog.md` en
   laissant la proposition → rouge sur la deuxième (pointeur mort).
3. **`MAT46` — le gabarit de récap porte la proposition et son MOTIF (D3).** Deux
   `it()`, bornés au **bloc de gabarit** de la section `## Récap avant effets de
   bord` (le bloc clôturé par `Procéder ?`), pas à la section entière — la prose de
   la section nomme `none` par ailleurs et absorberait la disparition de la ligne :
   - une ligne du gabarit réunit `Triplet` (ou sa continuation) et `none` ;
   - cette même ligne porte un **motif**, ancré sur `Portée` — la valeur seule ne
     suffit pas, c'est le motif qui rend l'override informé.
   ⚠️ Mutation-témoin : réduire la variante à `| none` sans motif → rouge sur la
   seconde, vert sur la première.
4. **`MAT47` — les quatre régimes sont couverts (D4).** Deux `it()` sur la section
   `## Étape 6` : elle dit explicitement qu'**aucune proposition** n'est faite quand
   `mature` n'est pas appelé (ancre : `triplet identique`), et qu'aucune n'est faite
   sur `parked`/`wont`. ⚠️ Mutation-témoin : retirer la phrase des régimes → rouge ;
   c'est le cas où le récap annoncerait un `none` qui ne sera jamais écrit.

**Non-régression**, nommément — et pas « toutes, sans retouche » :

- `MAT15` (les **cinq** mutations du § Récap) reste vert **sans retouche** : ce ticket
  n'ajoute aucune mutation (D5). Si `MAT15` rougit, c'est que le § Récap a été édité
  au mauvais endroit.
- `MAT31` (renvoi de `rules/maturation.md` vers `commands/backlog.md`) reste vert :
  ce ticket écrit **dans** la cible du renvoi, il ne le déplace pas.
- `MAT25`/`MAT26`/`MAT27` (dosage de challenge, spawn, barrière) restent verts : le
  format est emprunté, pas modifié.
- `F4` et `L1` de `__tests__/commands-shape-coherence.test.js` restent verts : la
  ligne d'usage `--review <none\|light\|deep>` n'est pas touchée, et `none` **nu**
  n'est pas un token gardé par `L1` (constat : le commentaire de `L1` le dit —
  « `none` et `think` nus ne sont pas » gardés ; seuls `think-hard` et `ultrathink`
  le sont).
- La suite complète du dépôt reste verte.

## Vérification

1. **Environnement.** Un worktree de `claude-config` vit en
   `<home>/claude-config-wt/<nom>`, **hors** de l'arborescence du dépôt, et
   `node_modules/` y est gitignoré : `npm install` y est un préalable explicite à
   `npm test`. Constater plutôt que présumer :

   ```bash
   node -e "console.log(require.resolve('vitest/package.json'))"
   ```

2. **Suite complète verte**, depuis la racine du worktree :

   ```bash
   npm install && npm test
   ```

3. **Le critère est chez `/backlog`, et nulle part ailleurs** — la garde de D2 se
   constate directement :

   ```bash
   cd "$HOME/.claude" && grep -c "livrable exécutable" commands/backlog.md commands/mature.md
   ```

   Attendu : `commands/backlog.md` ≥ 1, `commands/mature.md` **0**.

4. **Le renvoi de `/mature` désigne un texte qui existe** :

   ```bash
   cd "$HOME/.claude" && grep -n "commands/backlog.md" commands/mature.md && grep -n "Quand choisir .none." commands/backlog.md
   ```

   Attendu : les deux rendent au moins une ligne.

5. **Aucun plafond franchi** — re-constater qu'aucun des deux fichiers n'en a :

   ```bash
   cd "$HOME/.claude" && grep -n "commands/mature.md\|commands/backlog.md" __tests__/skill-size-ceiling-coherence.test.js
   ```

   Attendu : aucune ligne de déclaration de plafond (seulement des commentaires).

6. **Les mutations-témoins des 4 familles** sont appliquées une à une, chacune
   constatée **rouge**, puis annulée — retour au vert vérifié. Le rapport final les
   liste avec leur résultat réel, jamais annoncé sans avoir été observé.

## Matière pour la maturation (non arbitrée)

> ⚠️ **Arbitrée depuis** : le § Décision tranche les deux questions ci-dessous — la
> première (proposition vs règle) telle qu'elle est posée, la seconde (« où ça vit »)
> **contre** ce que cette section suppose. Section conservée comme matière datée.

**Où ça vit.** `commands/mature.md`, § Étape 6 (pose du triplet) et § Récap avant
effets de bord. Le triplet se pose **par l'outil** (`backlog mature … --review none`),
jamais par une édition à la main du frontmatter — l'invariant du CLI tient.

**Ce qui est à trancher, et c'est le cœur du ticket.** Un « § Portée doc-only » n'est
pas une donnée mécanique : à l'Étape 6, le § Portée vient d'être **écrit par
l'orchestrateur lui-même** (Étape 5), il n'est pas encore exécuté, et rien ne garantit
que le diff s'y tiendra. Le ticket doit donc décider s'il s'agit :

- d'une **proposition** faite au récap, que l'utilisateur override — ce que fait déjà
  le dosage des challengers de l'Étape 5.5, dont c'est le motif écrit : « Tu lis les
  signaux, tu **proposes** le cas dans le récap ; l'utilisateur peut override » ;
- ou d'une **règle** qui pose `none` sans demander. Auquel cas dire ce qui rattrape un
  § Portée doc-only qui déborde sur du code à l'exécution — `none` n'a **aucune** gate
  en aval, c'est précisément ce que l'Étape 6.2 rappelle.

Ma préco, à confirmer ou à casser à la maturation : **proposition, pas règle**. Le
motif de l'Étape 5.5 est déjà dans le fichier, il n'y a pas de second mécanisme à
inventer.

**Piège de définition.** « doc-only » ne se teste pas sur l'extension seule : un
`tools/**/*.mjs` est du code, un `specs/*.md` est de la doc, mais `CLAUDE.md` et les
`prompts/*.md` de `claude-config` sont **le livrable exécutable** de ce dépôt-là — un
mode d'emploi faux casse un agent aussi sûrement qu'un bug. Le critère doit nommer ce
cas, ou l'exclure explicitement.

**Ne pas confondre avec `parked`/`wont`.** L'Étape 1 et l'Étape 6 de `mature.md` ont
déjà un régime pour ces statuts, avec interdiction de toute mutation des Étapes 4, 5 et
5.5. Le cran `doc` est orthogonal.

**Contrainte de séquence.** Ce ticket ne touche pas `commands/sdd-run-ticket.md` : il
est le seul de la vague à ne rien partager avec les autres. À la fin, `/mature` doit
rester utilisable sur un lot de n'importe quelle taille, dans les quatre cas de dosage
de challenge.

## Escalades (D10)

### E1 (finding 5) — les conditions 1 et 2 du critère doc-only rendent un verdict opposé sur `specs/**`
→ Traitée par SKILL-130 (2026-09-13).

**Ce que la gate a trouvé.** Le critère écrit au § Décision (« Le critère lui-même —
trois conditions, et une exclusion qui est le cœur ») pose deux conditions qui se
contredisent sur la même classe de fichiers :

- **condition 1** — « tous les fichiers que le § Portée met **en écriture** sont de la
  documentation — `specs/**`, `*.md`, un changelog, un README » : `specs/**` est
  explicitement rangé du côté documentation ;
- **condition 2** — « **aucun** d'eux n'est lu par un agent ni exécuté par un outil au
  cours d'un cycle ».

Or une spec **est** lue par un agent au cours d'un cycle, et par deux acteurs plutôt
qu'un. Constat rejouable :

```bash
cd "$HOME/.claude" && grep -n "Spec de référence\|contrat" prompts/reviewer.md | head -5
cd "$HOME/.claude" && grep -n "ABSOLUTE_SPEC_PATH" commands/sdd-run-ticket.md | head -5
```

→ le relecteur reçoit `Spec de référence (contrat) : <ABSOLUTE_SPEC_PATH>` et
l'implémenteur `Spec (absolu) : <ABSOLUTE_SPEC_PATH>`. La condition 2, lue
littéralement, exclut donc `specs/**` que la condition 1 venait d'inclure.

**Les deux lectures, et pourquoi elles ne s'arbitrent pas toutes seules.** Le
quantificateur « un cycle » est indéfini :

- lu comme « *n'importe quel* cycle », aucun ticket touchant `specs/**` n'est jamais
  doc-only — le cran est **mort-né** pour le cas même que le § Problème chiffre
  (NAV-20, ANALYTICS-15 : des bandeaux et des arbitrages écrits dans des specs) ;
- lu comme « **ce** cycle-ci », `specs/**` est doc-only et la proposition part.

Et l'exclusion qui suit immédiatement (`commands/**`, `prompts/**`, `steps/**`,
`rules/**`, `CLAUDE.md`) ne tranche pas : elle ne mentionne pas `specs/**`.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** La condition 2 est recopiée
**verbatim** du § Décision de cette spec ; la corriger, c'est choisir laquelle des deux
lectures fait foi — donc réécrire le contrat en le mettant en œuvre. C'est une décision
sur le *quoi*, hors du § Portée, qui ne liste que « la puce neuve porte les trois
conditions cumulatives du § Décision ».

**Issues possibles, non tranchées.**

1. **Restreindre le prédicat de la condition 2 au rôle, pas à la lecture** : « lu par un
   agent **comme mode d'emploi** » — ce qui exclut `commands/**`, `prompts/**`,
   `steps/**`, `rules/**` et `CLAUDE.md` (ils prescrivent une conduite) et laisse
   `specs/**` du côté documentation (une spec est le **contrat** d'un cycle, pas la
   conduite d'un agent). Coût : la frontière « mode d'emploi » vs « contrat » devient la
   nouvelle chose à savoir lire.
2. **Borner le quantificateur au cycle courant** : « lu par un agent au cours **de ce**
   cycle ». Coût : le prédicat devient temporel et donc toujours vrai de la spec du
   ticket lui-même, qu'aucun § Portée ne met pourtant en écriture — il faut alors dire
   que la spec du ticket courant n'entre pas dans le compte.
3. **Nommer `specs/**` dans l'exclusion, du côté documentation**, par une clause
   explicite qui prime sur la condition 2. Coût : une exception nommée en dur, qui ne
   vaut que pour les dépôts dont les specs ne sont pas exécutables.
4. **Retirer `specs/**` de la condition 1** et assumer que le cran ne couvre que les
   `*.md` hors `specs/`. Coût : ampute le cran de sa population majoritaire — c'est la
   lecture « mort-né » ci-dessus, assumée plutôt que subie.

**Diagnostic de méthode** (`rules/maturation.md`, rituel de fermeture d'une E1) :
**contrôle 4** — « Relire ses propres clauses les unes contre les autres. » Les deux
conditions ont été écrites dans la même liste, à trois lignes d'intervalle, et n'ont
jamais été relues l'une contre l'autre. Le contrôle 4 nomme précisément ce geste ; il
n'a pas été appliqué à la liste que la maturation venait de composer.

**Arbitrage (2026-09-13) — l'issue 1 est retenue.** Le prédicat de la condition 2
porte sur le **rôle** du fichier, pas sur le fait qu'un agent le lise : « lu par un
agent **comme mode d'emploi** ». Motif : c'est la seule des quatre issues qui répare
la **cause** — le prédicat portait sur le mauvais attribut — au lieu d'ajouter une
exception à une frontière fausse (issues 3 et 4) ou de rendre le prédicat temporel
(issue 2). La frontière qu'elle introduit est en outre celle que le dépôt applique
déjà de fait : `commands/**`, `prompts/**`, `steps/**` et `rules/**` **prescrivent
une conduite** à un agent, `specs/**` porte le **contrat** d'un cycle. Les issues 2,
3 et 4 sont écartées.

Le diagnostic ci-dessus étant un **numéro** (4) et non `aucun`, la fermeture n'exige
aucun ticket sur la méthode. Le travail que cet arbitrage produit — amender la puce
« Quand choisir `none` » de `commands/backlog.md`, le § Décision de cette spec, et
l'assertion de `MAT44` qui ancre l'exclusion — est porté par **SKILL-130**.
