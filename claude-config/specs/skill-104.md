---
id: SKILL-104
title: Un bandeau de supersession n est pas un item de portee : ecrire la regle
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-04
---

# SKILL-104 — Un bandeau de supersession n'est pas un item de portée

## Problème

**Aucun critère écrit ne dit quand un fichier de plus est un dépassement.** Le
2026-09-02, à deux heures d'intervalle et dans la même session, deux implémenteurs
placés devant un § Portée fermé et un fichier supplémentaire ont fait deux gestes
opposés — l'un a escaladé, l'autre a élargi — et **les deux avaient raison**, faute
de critère qui distingue leurs deux cas.

La situation : un ticket dont le § Portée ferme sa liste de fichiers, et dont la
livraison exige de toucher un fichier de plus **parce qu'une convention du dépôt
l'impose**, non parce que le ticket a débordé.

- **[SKILL-98](skill-98.md)** — l'implémenteur a **refusé** d'élargir. Correctif
  d'une phrase dans un cinquième fichier, hors du § Portée fermé à quatre : il a
  escaladé en E1 plutôt que de le toucher, en citant nommément l'escalade
  `E1 (finding 5)` de [SKILL-94](skill-94.md) comme précédent à ne pas rejouer.
- **[SKILL-102](skill-102.md)** — l'implémenteur a **élargi**. Bandeau de
  supersession posé dans `specs/skill-98.md`, troisième fichier d'un § Portée fermé
  à deux, sans escalade. Le finding qui l'a soulevé disait pourtant lui-même
  « arbitrage à trancher côté correcteur ».

Constat des deux escalades concernées, à rejouer — ⚠️ **avec `--all`** :
`SKILL-102 · E1` a été refermée le 2026-09-02 et n'apparaît plus dans la vue par
défaut.

```bash
cd "$HOME/.claude" && node tools/backlog/backlog.mjs escalations --all | grep -E "SKILL-(94|102)"
```

→ `SKILL-94 · E1 (finding 5)` (ouverte, § Portée fermé à quatre / cinq touchés) et
`SKILL-102 · E1 (constat d'Étape 6.6)` (close, § Portée fermé à deux / trois
touchés).

> ⚠️ **Amendé à la maturation (challenge du 2026-09-03).** La première rédaction
> présentait SKILL-98 et SKILL-102 comme « la même situation à deux dénouements ».
> Un challenger a montré que **ce n'en est pas une** : le cinquième fichier de
> SKILL-98 était la reformulation d'une phrase, avec **trois issues listées dans sa
> propre entrée d'escalade** — donc un geste qui **suppose une décision**, hors du
> critère écrit plus bas, et son escalade était **justifiée**, comme celle de
> SKILL-94. Seul SKILL-102 relève du domaine de cette règle.
>
> Ce que la paire montre réellement n'est donc pas une divergence de conduite, mais
> qu'**aucun critère écrit ne permettait de trancher lequel des deux cas était
> lequel**. C'est ce critère que ce ticket livre — et le risque qu'il crée est
> **symétrique** de celui qu'il ferme : un implémenteur qui classerait à tort un
> geste porteur de décision en « prescrit sans latitude » et élargirait sans le
> dire. D2 et le § Tests bornent le critère pour cette raison.

⚠️ **Le vrai coût n'est pas le débat : c'est le silence.** Un implémenteur qui
escalade coûte un aller-retour ; un implémenteur qui élargit sans le dire produit
une spec dont le § Portée est faux, et le dépôt ne s'en aperçoit que si un
orchestrateur croise le diff avec la spec à l'Étape 6.6 — ce qu'aucune étape
n'impose aujourd'hui.

## Décision

Arbitré le 2026-09-02, en refermant `SKILL-102 · E1 (constat d'Étape 6.6)` :

**Un geste que le dépôt prescrit par convention n'est pas une décision de portée,
donc n'a pas à figurer dans un § Portée fermé.** Le cas fondateur est le **bandeau
de supersession** (convention héritée de SKILL-57, aujourd'hui dans
`commands/mature.md` § Étape 5) : quand un ticket supersède une décision d'une spec
livrée, poser le bandeau n'est pas un élargissement — c'est l'exécution d'une règle
que le ticket n'avait pas à re-décider.

Conséquence directe, et c'est ce qui rend l'arbitrage économique : le § Portée de
`specs/skill-102.md` — « Deux fichiers, aucun neuf » — **redevient vrai tel quel**.
Il n'a pas été réécrit (une spec livrée est un compte rendu daté), et il n'avait pas
à l'être.

⚠️ **Ce ticket doit borner la règle, pas seulement l'énoncer.** Une formulation
trop large (« tout geste conventionnel échappe au § Portée ») rouvrirait la porte
que `SKILL-94 · E1 (finding 5)` avait fermée à raison : là-bas, le fichier de trop
était `__tests__/skill-size-ceiling-coherence.test.js`, dans lequel **deux
constantes** ont été rehaussées — un dépassement réel qui méritait un arbitrage. La
frontière à écrire sépare le geste **prescrit sans latitude** du geste qui **suppose
une décision** ; c'est **D2** qui l'écrit, en trois conditions cumulatives, et qui
fait foi.

**Trois questions étaient ouvertes à l'ouverture. Toutes trois sont tranchées au
§ Portée**, et deux l'ont été **contre** ce que cette section envisageait :

1. **Où vit la règle ?** → **D1**. Trois audiences et non deux (le **relecteur**
   manquait), et une **projection vérifiée par test** plutôt que le renvoi que
   cette section supposait — les deux prompts ne lisent pas `rules/maturation.md`,
   leurs listes de lecture sont fermées. Le `CLAUDE.md` global y est examiné et
   écarté.
2. **Le § Portée doit-il quand même le mentionner ?** → **D2**, en fin de section :
   **non**, pas même sur une ligne non comptée.
3. **Que devient `SKILL-94 · E1 (finding 5)` ?** → **§ Hors-scope** : non refermée,
   avec son constat à rejouer.

## Portée

### D1 — La règle a TROIS audiences, pas deux

Le § Décision en nommait deux (celui qui mature, celui qui implémente). Il en
manque une, et c'est **celle qui a levé le finding** : le **relecteur**. Constat :

```bash
cd "$HOME/.claude" && sed -n '/## Axes de relecture/,/^## /p' prompts/reviewer.md
```

→ son **axe 1** est « **Conformité à la spec** — le code fait-il ce que la spec
dit, **ni plus ni moins** ? Comportement ajouté qu'elle ne demande pas ? ». Un
fichier hors du § Portée est exactement ce que cet axe attrape. Sans la règle chez
lui, le même finding se relève au prochain bandeau, quelle que soit la discipline
des deux autres audiences.

| Fichier | Audience | Ce qu'il gagne |
|---|---|---|
| `rules/maturation.md` | celui qui **mature** | l'**énoncé canonique** : un § Portée fermé n'énumère pas un geste prescrit sans latitude |
| `prompts/impl-same.md` · `prompts/impl-cross.md` | celui qui **implémente** | une **projection** : un tel geste n'est pas une E1 — on l'exécute, on ne l'escalade pas |
| `prompts/reviewer.md` | celui qui **relit** | une **projection**, rattachée à l'**axe 1** : un tel fichier hors § Portée n'est pas un dépassement |
| `__tests__/<sujet>-coherence.test.js` | — | le fichier neuf du § Tests (nom contraint, cf. D4) |
| `__tests__/skill-size-ceiling-coherence.test.js` | — | les deux plafonds rehaussés (D3) |

⛔ **Une projection, PAS un renvoi.** C'est la correction majeure apportée par le
challenge, et elle tient à trois constats sur le dépôt réel :

1. **Les deux prompts ont des listes de lecture FERMÉES** qui n'incluent pas
   `rules/maturation.md`, et aucun `prompts/*.md` ne le cite aujourd'hui :

   ```bash
   cd "$HOME/.claude" && git grep -c "rules/maturation" -- 'prompts/*.md' ; sed -n '/## Étape 1 — Lire les règles/,/^## /p' prompts/reviewer.md
   ```

   → zéro occurrence. Rien n'**oblige** l'implémenteur ni le relecteur à ouvrir le
   fichier renvoyé.
2. **Un renvoi ne peut même pas porter son chemin** : le contrôle D2 de
   `commands-shape-coherence` interdit un `~/` littéral dans `prompts/`, et
   l'implémenteur cross-repo travaille dans le worktree d'un **autre** dépôt — un
   chemin relatif n'y résout rien.
3. **Combiné à l'interdit de recopie**, un renvoi livrerait aux deux audiences qui
   **décident** un pointeur **sans le critère**. Le livrable déclaré de ce ticket —
   « le critère, pas l'énoncé » — n'atteindrait alors personne : exactement l'échec
   qu'on reproche au domicile unique.

Le dépôt a déjà son précédent pour ce cas, et ce n'est pas le renvoi :
**[SKILL-100](skill-100.md) / L1.4d** de `commands-shape-coherence.test.js` — « le
noyau des sept titres est une **PROJECTION** … pas une copie », **vérifiée
identique par un test**. C'est le mécanisme retenu ici : l'énoncé canonique vit dans
`rules/maturation.md`, les trois `prompts/` en portent une projection courte, et un
test garde leur identité. La divergence que l'interdit de recopie voulait empêcher
est fermée **mécaniquement**, pas par une interdiction que personne ne peut tenir.

**Réponse à la question 1 du § Décision** : trois domiciles, un canonique et deux
projetés — pas un renvoi.

⚠️ **Le quatrième candidat a été examiné et écarté**, et son rejet doit être écrit
parce qu'il est le plus tentant : le **`CLAUDE.md` global** est la seule surface que
les **trois** audiences lisent réellement (`prompts/reviewer.md` § Étape 1 le nomme
« déjà dans ton contexte » ; les deux prompts implémenteur le citent). Il est écarté
pour deux raisons mesurées : `PLAFOND_CLAUDE_MD` est à **marge nulle** depuis
SKILL-91, et c'est la surface la plus chère du dépôt — chargée à **chaque** session
de **chaque** projet, pour une règle qui ne sert que dans trois gestes précis. Y
écrire ferait payer à toutes les sessions le coût d'un cas qui ne les concerne pas.

⛔ **La doctrine « un seul domicile » n'est PAS dans `rules/maturation.md`.** Elle
vit dans `commands/mature.md`, § Étape 5 — fichier que ce ticket ne touche pas :

```bash
cd "$HOME/.claude" && grep -n "un seul domicile" commands/mature.md rules/maturation.md
```

Et elle ne porte que sur **LA MÉTHODE** (les sept contrôles, le rituel de fermeture,
l'échelle de modèle), pas sur toute règle du dépôt : son propre texte le borne. La
projection de ce ticket ne lui fait donc **aucune** exception — il n'y a rien à
amender là-bas, et la première rédaction de cette spec, qui situait la doctrine dans
`rules/maturation.md` et s'en déclarait l'exception, argumentait contre un texte
qu'elle n'avait pas ouvert.

### D2 — Ce que la règle dit, et surtout où elle s'arrête

**Énoncé** : un geste que le dépôt **prescrit sans latitude** n'est pas une
décision de portée. Il ne figure pas dans un § Portée fermé, ne s'escalade pas, et
sa présence dans un diff n'est pas un dépassement.

⚠️ **Amendée par [[SKILL-105]]** — « ne s'escalade pas » se lit désormais « ne
s'escalade pas **au titre de la portée** », dans le bloc canonique de
`rules/maturation.md` comme dans ses trois projections. La phrase ne dit plus
qu'un finding levé **malgré tout** sur un tel geste n'aurait pas de disposition :
sa cellule est `escaladé — E1`, nommée par `commands/sdd-run-ticket.md`
§ Étape 6.6, et l'énuméré des dispositions reste fermé — aucune quatrième valeur
n'est ouverte. Le corps ci-dessus n'est pas réécrit (spec livrée = compte rendu
daté) ; le détail vit chez l'amendeur, [`specs/skill-105.md`](skill-105.md)
§ Portée, et l'escalade qui l'a levé est ci-dessous, § Escalades (D10),
`E1 (finding 1)`.

**Le critère — trois conditions cumulatives**, et c'est lui le livrable de ce
ticket, pas l'énoncé :

1. une **convention nommée** du dépôt le prescrit, et elle est **citable par
   l'exécutant** — c'est-à-dire écrite dans un fichier qu'il lit (D1) ;
2. son **déclencheur** est déterminé — on sait mécaniquement quand il s'applique ;
3. **aucune alternative légitime** n'existe une fois le déclencheur tombé : la
   convention ne laisse pas un second choix défendable.

Les trois ensemble. Le cas fondateur, le **bandeau de supersession** (convention
héritée de SKILL-57, aujourd'hui dans `commands/mature.md` § Étape 5), les remplit :
la convention est nommée, le déclencheur est « ce ticket supersède une décision
d'une spec livrée », et une fois qu'il tombe il n'y a **rien d'autre à faire** —
poser la ligne en tête de la section supersédée.

> ⚠️ **La condition 3 a été reformulée au challenge, et c'est le cœur du ticket.**
> Elle disait d'abord « contenu et emplacement **déterminés** — l'exécutant n'a
> aucun choix à faire ». Un challenger a objecté que **identifier** la section
> supersédée est un jugement, et que le dépôt a payé un ticket entier là-dessus
> ([SKILL-89](skill-89.md), sur la convention de bandeau voisine). L'objection est
> juste sur les mots et fausse sur le fond : le critère utile n'est pas « zéro
> cognition » — appliquer n'importe quelle règle en demande — mais **zéro
> alternative**. Lire une spec pour trouver la section supersédée est du travail ;
> ce n'est pas une décision, parce qu'aucune autre section ne serait défendable.
> Rehausser un plafond, à l'inverse, a des alternatives réelles (scinder le
> fichier, réduire le contenu, escalader) : c'est ce qui l'exclut, et non le fait
> que le nombre soit mesuré.

⛔ **Ce qui reste DEHORS, et doit être écrit comme tel** :

| Geste | Pourquoi il reste dans le § Portée |
|---|---|
| **rehausser un plafond de taille** | des **alternatives légitimes** existent (scinder le fichier, réduire le contenu, escalader) — condition 3 non remplie. C'est le cas de [SKILL-94](skill-94.md) `E1 (finding 5)`, **un** fichier de trop dans lequel **deux** constantes ont été rehaussées ; la règle ne doit pas le rouvrir |
| toucher un fichier qu'**aucune** convention ne désigne | condition 1 non remplie |
| appliquer une convention que l'exécutant **ne peut pas lire** | condition 1 non remplie — c'est pourquoi D1 projette la règle chez lui plutôt que de la lui faire chercher |
| **reformuler une clause** d'une spec livrée | des issues concurrentes existent (corriger hors ticket, élargir la portée, amender les clauses) — condition 3 non remplie. C'est le cas de [SKILL-98](skill-98.md) `E1 (finding 10)`, dont l'escalade était **justifiée** |

⚠️ **La formulation large est le mode d'échec de ce ticket.** « Tout geste
conventionnel échappe au § Portée » rouvrirait exactement ce que SKILL-94 avait
fermé à raison. Le § Tests ancre donc sur le **critère**, pas sur l'énoncé seul.

**Réponse à la question 2 du § Décision** : le geste **ne figure pas** dans le
§ Portée, pas même sur une ligne non comptée. Une troisième catégorie
(« mentionné mais hors liste ») rendrait au maturateur la charge d'énumération que
la règle lui retire, et créerait un statut de plus à maintenir dans chaque spec.
Ce que le diff contient se lit dans le **rapport** du ticket, qui liste ses
fichiers ; la spec n'a pas à le pré-annoncer.

### D3 — Deux plafonds à marge nulle, tous deux franchis

Ce ticket écrit dans `rules/` **et** dans `prompts/` (deux fichiers). Constat au
moment d'écrire cette spec — à **rejouer**, les valeurs ayant pu bouger :

⛔ **Ne pas ré-implémenter l'instrument.** Le constat se lit dans le **message
d'échec de S3 et S7** eux-mêmes, qui impriment les octets mesurés — la mesure des
dossiers y est **récursive** depuis la reprise de gate SKILL-97, et un
`readdirSync` à plat recopié dans cette spec dirait « il reste de la marge »
pendant que le test rougit, le jour où `prompts/` gagne un sous-dossier.

```bash
cd "$HOME/.claude" && npm test -- skill-size-ceiling 2>&1 | tail -20
```

À l'écriture (valeurs lues du test) : `prompts` **51984** pour un plafond de
`51984` · `rules` **7120** pour un plafond de `7120` — **zéro octet de marge des
deux côtés**. `PLAFOND_PROMPTS` et `PLAFOND_RULES` sont donc re-mesurés et rehaussés
**dans le même commit**, en une ligne chacun, **après** avoir constaté S3 et S7
rouges (§ Vérification).

⚠️ **`PLAFOND_PROMPTS` couvre les trois fichiers** que D1 fait écrire dans
`prompts/` (`impl-same.md`, `impl-cross.md`, `reviewer.md`) : c'est **une** somme,
donc **un** rehaussement, pas trois. Les trois autres plafonds
(`PLAFOND_SKILL`, `PLAFOND_STEPS`, `PLAFOND_CLAUDE_MD`) ne bougent pas — ce ticket
n'écrit dans aucun de leurs dossiers.

### D4 — Où vont les tests

⛔ **Pas dans `__tests__/mature-skill-coherence.test.js`** : ce fichier est nommé
d'après le skill `/mature`, et la règle de ce ticket n'y vit pas — ses trois
porteurs sont `rules/` et `prompts/`. Le nommer là serait le geste que la
convention « fichier de test neuf = nommé d'après son sujet » interdit.

⛔ **Pas dans `__tests__/skill-size-ceiling-coherence.test.js`** : réservé aux
plafonds, et il le reste (ses deux rehaussements de D3 y vivent, mais **pas** les
assertions de prose de ce ticket).

Le sujet est **la règle de portée conventionnelle**. Le nom est à choisir à
l'implémentation d'après ce sujet — pas d'après `SKILL-104`.

⛔ **Le suffixe `-coherence.test.js` est OBLIGATOIRE**, et ce n'est pas une
convention esthétique : `T1` de `__tests__/test-selection-coherence.test.js` exige
que **chaque** fichier de test du disque soit détecté par le glob
`*-coherence.test.{js,ts}` — celui-là même que l'Étape 0 de `/send` joue — ou
déclaré en exception motivée. Constat :

```bash
cd "$HOME/.claude" && sed -n '1,40p' __tests__/test-selection-coherence.test.js
```

Un nom légitime au regard du sujet mais sans le suffixe (`portee-conventionnelle.test.js`)
ferait donc rougir un test que la non-régression ne mentionne pas, avec un
diagnostic sans rapport avec ce ticket — « il sortirait du filet de `/send` ».

### D5 — Où l'énoncé s'insère dans `rules/maturation.md`

**Section distincte**, jamais un item de la liste numérotée de
`### Méthode de maturation`. Ce placement n'est pas un détail de mise en page : la
liste des **sept contrôles** est comptée et projetée par des tests.

```bash
cd "$HOME/.claude" && grep -n "SEPT\|sept contrôles\|1 à N\|contigus" __tests__/commands-shape-coherence.test.js | head
```

Un 8ᵉ item numéroté ferait rougir **L1.4c** (« sept contrôles distincts »,
« numérotés 1 à 7, contigus »), **L1.4d** (le miroir des sept titres dans
`CLAUDE.md`, comparé par `toEqual` ordonné) et la plage « un numéro (1 à N) » sur
ses **deux** porteurs prescriptifs — dont `commands/sdd-run-ticket.md`. Il
entraînerait donc `CLAUDE.md` **et** `sdd-run-ticket.md`, tous deux à marge nulle,
dans un ticket qui déclare leurs plafonds immobiles.

La règle de ce ticket n'est pas un **contrôle de maturation** (un geste à faire
avant d'écrire une clause) : c'est une règle sur **ce qu'un § Portée doit
contenir**. Sa place est une section propre, à côté du rituel de fermeture
d'escalade — qui est déjà, lui aussi, une section et non un contrôle numéroté.

## Hors-scope

- **`SKILL-94 · E1 (finding 5)` n'est pas refermée.** Ses deux fichiers de trop
  étaient des **plafonds franchis** — condition 3 du critère non remplie, donc hors
  de la règle. Ce ticket lui donne le critère qui lui manquait, il ne l'arbitre pas.
  ⚠️ À rejouer au moment d'implémenter : elle peut avoir été refermée entre-temps.

  ```bash
  cd "$HOME/.claude" && node tools/backlog/backlog.mjs escalations
  ```

- **Aucune autre convention n'est qualifiée**, et deux voisines méritent d'être
  nommées pour que leur exclusion soit un choix, pas un oubli :
  - **« fichier de test neuf nommé d'après son sujet »** (seconde convention de
    SKILL-57) — ce ticket l'applique lui-même en D4, et [SKILL-101](skill-101.md)
    aussi. Elle **échoue à la condition 3** : le nom se choisit, et D4 montre qu'il
    se choisit sous une contrainte supplémentaire (le suffixe `-coherence`). Le
    fichier de test reste donc **dans** le § Portée, comme aujourd'hui.
  - **Le bandeau de chemin renommé** (`prompts/impl-*.md` § Discipline SDD, point 1,
    SKILL-79 durci par SKILL-89) — la plus proche voisine du cas fondateur, et elle
    vit dans les fichiers mêmes que D1 modifie. Elle n'est **pas** qualifiée :
    SKILL-89 a montré que son application suppose un jugement sur ce que le renvoi
    désigne. ⚠️ Deux notions de « bandeau » cohabiteront donc dans `impl-same.md` et
    `impl-cross.md` : la projection doit les **désambiguïser** nommément, faute de
    quoi le lecteur étendra le critère à la mauvaise.
- **Aucune escalade passée n'est rejugée.** Les six escalades ouvertes au
  2026-09-02 restent ouvertes ; la règle vaut pour la suite.
- **`commands/mature.md` n'est pas touché.** Il porte la convention du bandeau
  (§ Étape 5) ; ce ticket écrit ce qu'on en **déduit** pour le § Portée, ailleurs.
- **Aucun plafond neuf.** Les deux rehaussements de D3 sont des re-mesures, pas
  des créations.

## Tests

Fichier **neuf**, nommé d'après son sujet — la règle de portée conventionnelle —
jamais d'après ce ticket. Chaque cas nomme sa **mutation-témoin**.

1. **L'énoncé existe dans son domicile canonique.** `rules/maturation.md` porte la
   règle. ⚠️ Mutation : la retirer → rouge.
2. **Les TROIS conditions du critère sont écrites** (D2). Une assertion **par
   condition** — convention nommée et citable · déclencheur déterminé · **aucune
   alternative légitime** —, trois `it()` distincts : une assertion unique en
   laisserait disparaître une sans rougir, et c'est leur **conjonction** qui borne
   la règle. ⚠️ Mutation : supprimer la condition 3 → rouge (c'est elle qui exclut
   le rehaussement de plafond).
3. **Les DEUX exclusions nommées sont écrites** (D2). `rules/maturation.md` dit
   qu'un plafond rehaussé **reste** dans le § Portée, **et** qu'une clause
   reformulée dans une spec livrée y reste aussi. Deux `it()` : ce sont les deux
   cas réels du dépôt (`SKILL-94 · E1 (finding 5)` et `SKILL-98 · E1 (finding 10)`),
   et ce sont eux qui empêchent la formulation large de les rouvrir. ⚠️ Mutations :
   retirer l'une ou l'autre ligne → rouge, une par ligne.
4. **Les trois audiences portent leur PROJECTION** (D1). **Six** `it()` — trois
   fichiers × deux assertions : le fichier porte la projection de la règle, **et**
   il nomme `rules/maturation.md` comme son domicile canonique. ⛔ Six, pas quatre :
   avec une seule assertion de renvoi pour trois fichiers, en retirer un des deux
   autres laisserait la suite verte — le défaut « une assertion unique en laisserait
   disparaître une sans rougir » que le cas 2 invoque. ⚠️ Mutations : retirer la
   projection de `reviewer.md` → rouge (c'est l'audience que le § Décision avait
   oubliée) ; retirer celle de `impl-cross.md` en la gardant dans les deux autres →
   rouge.
5. **La projection est IDENTIQUE à son original.** Sur le modèle de L1.4d
   (SKILL-100) : la phrase canonique est extraite de `rules/maturation.md` et
   comparée à ce que portent les trois `prompts/` — `toEqual`, pas une recherche de
   sous-chaîne. ⚠️ Mutation : reformuler la projection dans un seul des trois
   fichiers → rouge.
   ⛔ **Ne PAS écrire l'assertion d'absence de la première rédaction** (« les trois
   conditions n'apparaissent que dans `rules/maturation.md` ») : elle n'est pas
   écrivable de façon déterministe — sa chaîne de recherche serait inventée après
   coup, donc validée contre elle-même — et sa portée n'était pas bornée, si bien
   qu'elle rougirait sur `commands/mature.md` § Étape 5, que le § Hors-scope
   interdit de toucher. La projection vérifiée la remplace : elle ferme la
   divergence par égalité au lieu de l'interdire par absence.
6. **L'exception est bornée au relecteur par son axe.** `prompts/reviewer.md`
   rattache la règle à l'**axe 1** (conformité à la spec), pas à un interdit
   général de signaler un fichier hors portée. ⚠️ Mutation : élargir en « ne
   signale jamais un fichier hors § Portée » → rouge.

7. **Le fichier neuf est vu par le glob de `/send`.** Son nom se termine par
   `-coherence.test.js` (D4). ⚠️ Mutation : le renommer sans le suffixe → `T1` de
   `test-selection-coherence.test.js` rouge. Cette assertion-là **existe déjà** :
   la nommer ici, c'est déclarer qu'on l'attend, pas en écrire une seconde.

**Non-régression, énumérée** — et la liste est plus longue que la première
rédaction ne le disait :

| Suite | Ce qui se passe |
|---|---|
| `commands-shape-coherence.test.js` | F1, F2, F3/R1, D2 (pas de `~/` littéral) couvrent `prompts/` et `rules/` : les trois fichiers modifiés y restent conformes. ⚠️ **L1.4b, L1.4c et L1.4d** (17-18 `it()`) ont `rules/maturation.md` pour **cible directe**, et `PORTEURS_JETONS_MORTS` l'inclut : c'est la famille que ce ticket a le plus de chances de casser, et D5 existe pour l'éviter |
| `skill-size-ceiling-coherence.test.js` | S3 (`PLAFOND_PROMPTS`) et S7 (`PLAFOND_RULES`) **changent** (D3) ; S1, S2, S5, S6 restent verts à valeur inchangée |
| `impl-templates-coherence.test.js` | **12 familles** de sections obligatoires et d'ancres croisées entre `impl-same.md` et `impl-cross.md` — les deux fichiers que D1 modifie. Une projection glissée dans la mauvaise section y rougit |
| `sdd-reviewer-wiring-coherence.test.js` | sections et axes de `prompts/reviewer.md` — le troisième fichier modifié |
| `test-selection-coherence.test.js` | `T1` voit le fichier neuf (cas 7 ci-dessus) |
| `mature-skill-coherence.test.js` | vert sans retouche : ce ticket ne touche pas `commands/mature.md` |

## Vérification

1. **Environnement.** Worktree hors de l'arborescence, `node_modules/` gitignoré :

   ```bash
   node -e "console.log(require.resolve('vitest/package.json'))"
   ```

2. **Suite complète verte** :

   ```bash
   npm install && npm test
   ```

3. **Les deux plafonds ont mordu avant d'être rehaussés.** Constater S3 **et** S7
   rouges sur l'ajout, avant de toucher les constantes. Un plafond rehaussé sans
   avoir vu son rouge est un plafond dont rien ne prouve qu'il mesurait le bon
   dossier.

4. **Le critère est bien à trois conditions, et l'exclusion du plafond y est** —
   relecture manuelle de l'énoncé livré contre le tableau de D2, cas par cas. Ce
   contrôle ne se délègue pas à une assertion : les tests vérifient que les
   conditions sont **écrites**, pas qu'elles **bornent** correctement.

5. **Aucune divergence entre les porteurs** — ⛔ **pas par un `grep` de
   vocabulaire.** La première rédaction cherchait deux formulations littérales que
   rien n'oblige les projections à employer : une implémentation correcte écrivant
   « prescrit sans marge de choix » aurait rendu zéro ligne, et l'absence de sortie
   ressemble exactement à « aucune divergence ». C'est le **test de projection**
   (§ Tests, cas 5) qui porte ce contrôle, par égalité et non par recherche. La
   vérification manuelle consiste à **le voir rougir** sur une reformulation
   volontaire de l'un des trois porteurs, puis à l'annuler.

6. **La règle ATTEINT ses audiences** — c'est ce qui fait la valeur du ticket, et
   les cinq points ci-dessus ne le prouvent pas : ils montrent que le texte est
   écrit dans trois fichiers, pas qu'un sous-agent le lit. Constat direct, en
   ouvrant les deux modes d'emploi comme un sous-agent les reçoit :

   ```bash
   cd "$HOME/.claude" && grep -n "portée\|§ Portée" prompts/impl-same.md prompts/reviewer.md | head -20
   ```

   Attendu : la projection est dans une section que l'agent lit **au moment où la
   fourche se présente** — pour l'implémenteur, la section « Si tu es repris avec
   des findings » (les deux cas fondateurs, SKILL-98 et SKILL-102, sont survenus en
   **reprise**), pas seulement « Discipline SDD » ; pour le relecteur, l'axe 1.

7. **Les mutations-témoins des 7 cas** sont appliquées une à une, chacune constatée
   **rouge**, puis annulée — retour au vert vérifié. Le rapport final les liste avec
   leur résultat réel.

## Challenge

Passe du **2026-09-03**, dosage **cas 2** (lot de 2 tickets avec
[SKILL-101](skill-101.md) ; signal retenu : ce ticket est multi-sous-systèmes).
Deux challengers vierges, lentilles **archi** et **sceptique**, sur les specs du lot
uniquement. Chaque objection a une issue écrite.

### Révisions — le challenge avait raison

| # | Objection | Ce qui a été révisé |
|---|---|---|
| 1 | Les deux audiences visées ne lisent **jamais** `rules/maturation.md` : listes de lecture fermées, zéro citation dans `prompts/`, et un renvoi ne peut pas porter son chemin (D2 de `commands-shape-coherence` interdit `~/`) | **D1 refait** : projection vérifiée par test (précédent SKILL-100 / L1.4d) au lieu d'un renvoi |
| 2 | Combiné à l'interdit de recopie, le renvoi livrait aux deux audiences qui décident un pointeur **sans le critère** — le livrable n'atteignait personne | D1 : la projection **porte** le critère ; l'interdit de recopie est remplacé par une égalité vérifiée (§ Tests cas 5) |
| 3 | Le `CLAUDE.md` global — seule surface lue par les trois audiences — n'est jamais examiné ; la spec ne se tient pas seule | D1 : candidat **examiné et écarté**, avec son motif mesuré (marge nulle depuis SKILL-91, surface la plus chère du dépôt) |
| 4 | La doctrine « un seul domicile » n'est pas dans `rules/maturation.md` mais dans `commands/mature.md:319` — la spec argumente contre un texte qu'elle n'a pas ouvert | D1 : corrigé, avec son `grep` ; et la doctrine ne portant que sur **la méthode**, ce ticket ne lui fait aucune exception |
| 5 | La condition 3 (« contenu et emplacement déterminés ») n'est pas remplie par le cas fondateur : identifier la section supersédée est un jugement (précédent SKILL-89) | D2 : condition 3 reformulée en **« aucune alternative légitime »** — le critère utile n'est pas zéro cognition mais zéro alternative |
| 6 | SKILL-98 et SKILL-102 ne sont **pas** la même situation : le cinquième fichier de SKILL-98 avait trois issues listées, donc supposait une décision — son escalade était justifiée | § Problème : bandeau d'amendement ; la paire ne montre pas une divergence de conduite mais l'**absence de critère** ; le risque symétrique (classer à tort en « sans latitude ») est nommé |
| 7 | « les **deux fichiers** de trop de SKILL-94 » est faux : **un** fichier, deux constantes | D2 : corrigé dans le tableau des exclusions |
| 8 | Le tableau de D1 omet `skill-size-ceiling-coherence.test.js`, que D3 fait modifier — la forme « § Portée fermé / un fichier de plus » dans le ticket qui l'arbitre | D1 : les deux fichiers de test ajoutés au tableau |
| 9 | La spec ne dit pas **où** l'énoncé s'insère ; en 8ᵉ contrôle numéroté il casse L1.4c, L1.4d et la plage « 1 à N », et entraîne deux plafonds à marge nulle | **D5 ajouté** : section distincte, jamais un contrôle numéroté, avec le motif et le `grep` |
| 10 | La commande de constat des plafonds ré-implémente `mesureDossier` **à plat** alors que le test mesure récursivement depuis SKILL-97 | D3 : le constat est le **message d'échec de S3/S7**, pas un readdir recopié |
| 11 | Le suffixe `-coherence.test.js` est imposé par `T1` de `test-selection-coherence` ; « nommé d'après son sujet » ne suffit pas | D4 : contrainte écrite et motivée ; § Tests cas 7 la déclare attendue |
| 12 | Le cas 4 exige six assertions et en annonce quatre — deux fichiers sur trois auraient leur renvoi non vérifié | § Tests cas 4 : **six** `it()`, avec la raison |
| 13 | L'assertion d'absence du cas 5 n'est pas écrivable de façon déterministe et rougirait sur `commands/mature.md`, hors scope | § Tests cas 5 : remplacée par la projection vérifiée ; l'ancienne est nommément proscrite |
| 14 | La non-régression omet `impl-templates-coherence`, `sdd-reviewer-wiring-coherence`, et **L1.4b/L1.4c/L1.4d** — les gardes des trois fichiers modifiés | § Tests : non-régression refaite en tableau, les cinq suites nommées |
| 15 | La `Vérification 5` présuppose un vocabulaire littéral ; une implémentation correcte rendrait zéro ligne, ce qui ressemble à « aucune divergence » | § Vérification 5 : le `grep` est retiré, le contrôle passe par le test de projection |
| 16 | Rien ne vérifie ce qui fait la valeur du ticket : que la règle **atteigne** l'implémenteur et le relecteur à l'exécution | **§ Vérification 6 ajoutée** : constat direct, et la projection doit vivre dans la section lue **au moment de la fourche** (reprise sur findings, pas Discipline SDD) |
| 17 | Le cas 4 teste la présence, jamais l'**emplacement** — or les deux cas fondateurs sont survenus en **reprise sur findings** | § Vérification 6 : l'emplacement est le contrôle, et il est nommé |
| 18 | La convention voisine « fichier de test neuf » et le bandeau **legacy-path** sont passés sous silence — le lecteur étendra le critère à la mauvaise | § Hors-scope : les deux sont nommées, exclues, et la désambiguïsation dans `impl-*.md` est prescrite |

### Défenses — l'objection est à côté, et voici pourquoi

| # | Objection | Défense |
|---|---|---|
| A | « Le § Hors-scope dit *les six escalades restent ouvertes* sans moyen de constat attaché » | **Défendu** : la clause ne prescrit rien, elle **date** un état. Le seul rejeu qui compte est celui de `SKILL-94 · E1`, et il est déjà accroché à sa puce. Ajouter un constat par ligne d'instantané alourdirait sans rien fermer |
| B | « Le bandeau posé par SKILL-102 dans `specs/skill-98.md` est aujourd'hui sans test » | **Défendu, hors scope** : ce ticket écrit la **règle de portée**, pas une politique de test des bandeaux. Le dépôt en teste certains (M3, `legacy-path-bandeau`) et pas d'autres ; trancher ce corollaire est un autre sujet, et l'y attacher ferait exactement l'élargissement que le critère refuse |

## Escalades (D10)

### E1 (finding 1) — la règle crée une quatrième issue de disposition, dans une machine dont l'énuméré est fermé ailleurs
→ Traitée par SKILL-105 (2026-09-04).

**Ce que la gate a trouvé.** Le bloc projeté est posé en tête de
`## Si tu es repris avec des findings` (`prompts/impl-same.md`, `prompts/impl-cross.md`)
et y écrit qu'un geste prescrit sans latitude « ne s'escalade pas » et que « sa
présence dans un diff n'est pas un dépassement ». La section qui l'accueille
impose l'inverse pour **tout** finding : `commands/sdd-run-ticket.md:1084`
« Chaque ligne a exactement une disposition, jamais vide », et `:1303`
« `disposition` est un énuméré fermé (`corrigé` · `E1` · `E2` · `E3`) ». Un
finding levé sur un geste conventionnel n'a donc **aucune cellule** : ni dans la
table de dispositions de l'implémenteur, ni dans le registre de l'Étape 6.6, ni
dans les jetons `--finding` de la télémétrie.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Ouvrir une quatrième
cellule s'écrit dans `commands/`, dont D3 déclare le plafond immobile
(« Les trois autres plafonds … ne bougent pas — ce ticket n'écrit dans aucun de
leurs dossiers »). Choisir l'une des trois cellules existantes est une décision
produit que le § Décision n'a pas prise : il énumère **trois** questions ouvertes,
celle-ci n'en fait pas partie.

**Issues possibles, non tranchées.**

1. Ouvrir une quatrième disposition (`hors-portée conventionnelle`) dans
   `commands/sdd-run-ticket.md`, l'énuméré de la télémétrie et la table de
   l'implémenteur — cohérent, mais écrit dans un dossier que D3 gèle et touche
   trois porteurs de plus.
2. Rabattre le cas sur `corrigé` en redéfinissant « corrigé » comme « la
   disposition prescrite par le dépôt a été appliquée » — aucun fichier neuf, mais
   un `corrigé` qui ne corrige rien brouille la colonne que le registre existe
   pour porter.
3. Borner la projection au **maturateur** et au **relecteur** seuls, en retirant
   des deux `prompts/impl-*.md` la phrase « ne s'escalade pas » : la règle dirait
   alors ce qu'un § Portée doit contenir, sans prescrire de conduite en reprise.
   D1 perd une audience sur trois.

**Diagnostic de méthode** (`rules/maturation.md`, rituel de fermeture d'une E1) :
**contrôle 3** — « Énumérer les branches et les régimes du mécanisme touché ». La
machine des dispositions (`corrigé` / `E1` / `E2` / `E3`) est un énuméré fermé que
la règle touche par construction, puisqu'elle décrit une issue de plus pour un
finding ; le § Portée n'a dit ce qu'il en faisait pour aucun de ses cas.

**Arbitrage (2026-09-04).** Une issue **neuve**, retenue après constat que deux des
trois écrites ci-dessus ne tiennent pas telles quelles :

- **L'issue 1** (quatrième cellule) coûte plus que ce qui est écrit : l'énuméré n'est
  pas que de la prose. `tools/review-log/write.mjs` porte
  `const DISPOSITIONS = ['corrigé', 'E1', 'E2', 'E3']` et **rejette** toute autre
  valeur à l'exécution (`grep -n "DISPOSITIONS" tools/review-log/write.mjs`) ; ouvrir
  une cellule toucherait donc aussi `tools/`, ses tests et une version de schéma de
  télémétrie sur laquelle `SKILL-69 · E1` est déjà ouverte. En revanche l'objection
  « ça s'écrit dans `commands/`, dont D3 gèle le plafond » **tombe** :
  [SKILL-105](skill-105.md) écrit précisément là et re-mesure `PLAFOND_SKILL`.
- **L'issue 3** est inapplicable telle qu'écrite :
  `__tests__/portee-conventionnelle-coherence.test.js`, cas 5, vérifie que le bloc
  projeté est **mot pour mot** celui de `rules/maturation.md` dans les **trois**
  modes d'emploi. Retirer la phrase des deux `prompts/impl-*.md` seulement rougit par
  construction.
- **L'issue 2** reste écartée pour son motif d'origine : un `corrigé` qui ne corrige
  rien brouille la seule colonne que le registre existe pour porter.

**Le geste retenu**, en deux moitiés. (a) La phrase est **précisée**, dans le
canonique et ses trois projections d'un seul mouvement : « ne s'escalade pas **au
titre de la portée** » — l'exécutant n'a pas à demander d'arbitrage avant de poser le
geste. Ce qu'elle ne dit plus, c'est qu'un finding levé dessus n'aurait pas de
disposition. (b) `commands/sdd-run-ticket.md` § Étape 6.6 écrit la cellule qui
manquait : un finding levé **malgré tout** sur un geste de portée conventionnelle se
dispose `escaladé — E1`, la convention nommée tenant lieu de justification.
L'énuméré reste **fermé**, les trois audiences gardent le bloc entier, et « ce geste
est-il vraiment conventionnel ? » retrouve la case qui lui revient — une question de
*quoi*, arbitrée par l'utilisateur. Porté par [SKILL-105](skill-105.md), § D2.

### E1 (finding 8) — l'énumération de `CLAUDE.md` devient incomplète, et la seule audience sans projection est celle qui la lit
→ Traitée par SKILL-109 (2026-09-04).

**Ce que la gate a trouvé.** `CLAUDE.md` § « Maturation — la méthode vit dans une
règle, pas ici » énumère ce que porte `rules/maturation.md` : « les contrôles à
passer avant d'écrire une clause, le rituel de fermeture d'une escalade E1,
l'échelle de choix du modèle ». Ce ticket y ajoute une **quatrième** chose — la
section de portée conventionnelle — et l'énumération continue d'en annoncer trois.
L'audience « celui qui **mature** » est précisément celle à qui D1 n'accorde
**aucune** projection : son unique aiguillage vers la règle est cette phrase, et
en maturation cross-repo la règle ne s'auto-injecte pas.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Toute correction écrit dans
le `CLAUDE.md` global, candidat que D1 **examine et écarte** par écrit (« marge
nulle depuis SKILL-91 … la surface la plus chère du dépôt »), et rehausse
`PLAFOND_CLAUDE_MD`, que D3 déclare immobile. Le corriger contredit deux clauses
explicites de la spec ; ne pas le corriger laisse l'aiguillage périmé.

**Issues possibles, non tranchées.**

1. Amender l'énumération de `CLAUDE.md` (quelques mots) et rehausser
   `PLAFOND_CLAUDE_MD` — contredit D1 et D3, mais pour un ajout d'une ligne, pas
   pour y loger la règle.
2. Remplacer l'énumération par une formule non close (« ce que la maturation doit
   respecter »), qui cesse de périmer à chaque section ajoutée — même plafond
   franchi, mais une seule fois.
3. Ne rien changer et l'assumer : l'aiguillage reste incomplet, et le maturateur
   qui ouvre le fichier y trouve la section de toute façon.

**Diagnostic de méthode** (`rules/maturation.md`, rituel de fermeture d'une E1) :
**contrôle 1** — « Grep le nom, pas seulement ses porteurs connus ». D1 a bien
grepé `rules/maturation`, mais **scopé aux porteurs qu'il visait déjà** :
`git grep -c "rules/maturation" -- 'prompts/*.md'`. Sur le dépôt entier, le nom a
une vingtaine de porteurs, dont `CLAUDE.md`. Un porteur non grepé est un porteur
non vu.

**Arbitrage (2026-09-04).** Issue **2** retenue, dans une variante que la liste
n'avait pas envisagée : **à budget non croissant**, donc sans franchir aucun plafond.
La formule non close remplace l'énumération et pèse **16 octets de moins** —
`CLAUDE.md` passe de 13125 à **13109**, `PLAFOND_CLAUDE_MD` (13125) ne bouge pas, et
l'assertion S6 est un `toBeLessThanOrEqual`. **Ni D1 ni D3 n'est contredite** : D1
refusait de faire grossir la surface la plus chère du dépôt, ce geste la réduit ; D3
déclarait le plafond immobile, il l'est. Le coût que l'issue 2 s'attribuait (« même
plafond franchi, mais une seule fois ») n'existait pas. Précédent déjà écrit dans le
fichier de plafonds : SKILL-96, « à budget CONSTANT — pas un rehaussement […] TROIS
octets rendus. `PLAFOND_CLAUDE_MD` ne bouge PAS ». Porté par
[SKILL-109](skill-109.md), § Portée.

Constats à rejouer, depuis `$HOME/.claude` :

```
node -e "const fs=require('fs');console.log(Buffer.byteLength(fs.readFileSync('CLAUDE.md','utf8').replace(/\r\n/g,'\n'),'utf8'))"
grep -n "const PLAFOND_CLAUDE_MD" __tests__/skill-size-ceiling-coherence.test.js
```

**L'issue 1 est caduque** : elle rehaussait un plafond pour financer un ajout, et il
n'y a plus d'ajout. **L'issue 3** (ne rien changer) est écartée par ce que l'escalade
établit elle-même — « celui qui mature » est la seule audience sans projection, et en
maturation cross-repo la règle ne s'auto-injecte pas : son unique aiguillage ne peut
pas être un inventaire qui périme à chaque section ajoutée. L'énoncé retenu reprend
la première phrase de `rules/maturation.md` (« Elle porte ce qu'exige le geste de
**maturer**, et rien d'autre ») : il cesse d'être une liste, donc il cesse de périmer.
