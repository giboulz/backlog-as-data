---
id: SKILL-149
title: Passe non surveillee : inventorier et classer TOUS les points d arret des trois skills SDD — anomalie, arbitrage, barriere de conception
type: ticket
status: shipped
priority: must
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-25
---

# SKILL-149

## Problème

**Le besoin, énoncé par l'utilisateur le 2026-09-25** :

> « Mon workflow standard, c'est "mature ces sujets puis send puis sdd run ticket sur les
> tickets". Si y a pas de soucis, d'escalade, ou de challenge à traiter, je veux que ce
> soit traité d'une seule traite. Je ne suis pas en permanence devant la conversation, je
> veux que ça tourne, et j'interviens quand y a une vraie demande. »

Le critère est donc posé par lui, et il est clair : **une vraie demande** arrête la
passe, rien d'autre. Or il n'existe aujourd'hui **aucune liste** de ce qui a le droit
d'arrêter une passe, ni aucun critère écrit pour distinguer les trois natures d'arrêt qui
coexistent dans les trois skills.

### Ce qui est déjà établi — constaté le 2026-09-25

Un premier balayage (`grep` sur `stopper|rends la main|attends|STOP|récap` dans
`commands/mature.md` — 984 l., `commands/send.md` — 538 l., `commands/sdd-run-ticket.md`
— 1977 l.) rend de l'ordre de **60 occurrences**. Elles ne sont **pas de même nature**, et
c'est tout le problème :

| Nature | Exemples constatés | Doit-elle arrêter une passe non surveillée ? |
|---|---|---|
| **Arrêt sur anomalie** | branche `main` en same-repo · `npm install` en échec · exit non nul · `found: false` · worktree sale (`dirty !== false`) · `rangeError` non nul · index non vide sur le main partagé | **Oui** — c'est une « vraie demande » au sens de l'utilisateur |
| **Attente d'arbitrage** | `/mature` Étape 3 : « Puis **attendre**. Tu rends la main et tu ne refermes **rien** tant que l'utilisateur n'a pas tranché » — une escalade à la fois | **Oui** — l'utilisateur nomme explicitement « escalade » et « challenge » |
| **Barrière de conception** | la gate armée par le signal **(i) cross-repo**, dans `/mature` ET dans `/sdd-run-ticket` | **C'est la question**, et c'est l'objet de [SKILL-150](specs/skill-150.md) |

### Ce qui est déjà acquis et ne doit pas être re-cherché

1. **Les bandeaux ne bloquent pas.** `/mature` § Récap et `/sdd-run-ticket` Étape 5
   portent la même phrase : « Tu l'émets, puis tu **enchaînes dans le même tour** : ce
   bloc ne pose aucune question, et un skill invoqué explicitement ne redemande pas
   l'autorisation qu'il vient de recevoir. »
2. **Les listes de signaux de gate sont FERMÉES, et courtes** :
   - `/mature` : **(i)** cross-repo · **(iv)** proposition overridable (dosage de
     challenge ≥ 1, ou `review: none` proposé) ;
   - `/sdd-run-ticket` : **(i)** cross-repo — « un **seul** signal, la liste est fermée » ;
   - `/send` : **aucun** signal de gate. Que des arrêts sur anomalie.
3. **En same-repo, `/sdd-run-ticket` et `/send` n'ont aucune barrière de conception.** Le
   chemin d'une traite existe déjà pour eux. ⚠️ **Mais pas pour `/mature`** : son signal
   (iv) est indépendant du dépôt et peut s'armer en same-repo.
4. **`/sdd-run-ticket` prend UN ticket**, pas une liste (`✗ Usage : /sdd-run-ticket
   TICKET-ID [--repo <chemin>]`). Une passe de N tickets est donc N invocations, quelle
   que soit la question des gates.

### Ce qui reste entièrement à faire

L'inventaire **exhaustif et classé** des ~60 points d'arrêt. Sans lui, les tickets
suivants retireront des arrêts au jugement, un par un, sans critère — et un arrêt retiré
à tort, dans une passe non surveillée, se solde par un commit que personne n'a vu passer.

## Décision

**D1 — Le livrable est une donnée, gardée par un test ; pas un texte.** Forme (c) de la
matière ci-dessous, seule à ne pas dériver. Domicile unique :
**`tools/sdd/points-d-arret.json`**, qui porte à la fois le critère et l'inventaire.

Deux domiciles écartés, par constat :

- `rules/` — `PLAFOND_RULES` de `__tests__/skill-size-ceiling-coherence.test.js`
  (« Somme des octets (LF) de TOUS les rules/*.md ») est tenu à **marge nulle** ; un second
  fichier de règle impose un franchissement que ce plafond existe pour refuser
  (`grep -n "PLAFOND_RULES" __tests__/skill-size-ceiling-coherence.test.js`).
- `steps/` — même régime (`PLAFOND_STEPS`), et son lecteur est l'orchestrateur en cours de
  cycle : l'inventaire n'est pas de la prose qu'il doit lire à chaque passe.

Une injection au moment où l'on écrit un nouvel arrêt n'est pas nécessaire : c'est le
**rouge** du test (D4) qui force le classement, et son message nomme le domicile.
`tools/sdd/` héberge déjà les outils consommés par les skills SDD (`preflight.mjs`,
`gate.mjs` — `git ls-files tools/sdd`), et le verbe de chaînage de
[SKILL-153](specs/skill-153.md) pourra lire ce fichier sans parser de prose.

**D2 — Le critère est un prédicat ordonné, pas une liste d'exemples.** Cinq natures,
**évaluées dans cet ordre** ; la première qui tient classe la ligne :

> ⚠️ **Supersédé par SKILL-150** — **borné à la ligne `barriere` et à l'exemple
> de la gate (i)** : la colonne de droite de `barriere` n'est plus « à trancher »
> mais **« oui »** — il n'existe plus de barrière, et une barrière réintroduite
> arrêterait la passe comme les autres (D3 de specs/skill-150.md). La gate du
> signal (i) ne s'arme plus sur cross-repo, condition nominale, mais sur un id
> résolu dans **deux** dépôts — un fait contraire à une précondition : elle est
> classée `anomalie`, plus `barriere`. Reste vivant, intégralement : les cinq
> natures, leur ordre d'évaluation, et les prédicats des quatre autres.

| Ordre | Nature (`id`) | Prédicat | Arrête-t-elle une passe non surveillée ? |
|---|---|---|---|
| 1 | `mention` | la ligne **parle** d'un arrêt (le décrit, le nie, le justifie) sans en prescrire un à cet endroit | sans objet |
| 2 | `reprise-auto` | le tour se termine, mais la passe **reprend sans l'utilisateur** — sur la notification d'un agent lancé en arrière-plan | **non** |
| 3 | `arbitrage` | l'arrêt existe pour obtenir une décision que le skill **n'a pas le droit** de prendre (escalade, objection de challenge, choix produit) : la réponse détermine **ce qui** est fait | **oui** — « escalade », « challenge » |
| 4 | `anomalie` | l'arrêt est déclenché par un **fait constaté** contraire à une précondition du chemin nominal (exit non nul, garde défavorable, id introuvable, fichier absent, worktree sale), avec ou sans question posée | **oui** — « soucis » |
| 5 | `barriere` | tout le reste : un arrêt posé **sur le chemin nominal**, par conception, pour faire confirmer ce qui est déjà déterminé — la réponse ne détermine que **si** | **à trancher** — objet de [SKILL-150](specs/skill-150.md) |

La colonne de droite reprend le critère de l'utilisateur (§ Problème) et n'en ajoute
aucun. ⚠️ L'ordre 3 avant 4 est voulu : une escalade est aussi un « fait », mais c'est un
produit **nominal** du cycle qui attend une décision, pas une précondition violée.
Exemples tranchés par cet ordre : `/sdd-run-ticket` Étape 1.5 (ticket déjà `wip`) et
Étape 4 (dépendance non livrée) posent une question, mais sur un fait contraire à une
précondition → `anomalie`. La gate du signal (i) cross-repo s'arme sur une condition que
le skill **supporte** nominalement → `barriere`.

**D3 — L'unité d'inventaire est la LIGNE, et la couverture est totale.** Un *filet
lexical* repère les lignes candidates ; **chaque** ligne qu'il attrape dans le périmètre
reçoit exactement une entrée, y compris celles qui ne sont pas des arrêts (nature
`mention`). Classer par section laisserait passer un arrêt ajouté dans une section déjà
couverte — exactement la dérive que ce ticket existe pour fermer.

Le filet est une **donnée du fichier** (champ `filet`, source de regex + drapeaux), pas
une constante du test : un seul domicile. Il est **au minimum** aussi large que
`stop|rends la main|rendre la main|attend|arrête|arrêt|procéder \?`, insensible à la casse.
L'implémenteur peut l'élargir, jamais le rétrécir. État observé à la maturation,
étiqueté comme tel : ce filet attrape **de l'ordre de 140 lignes** sur le périmètre —
ordre de grandeur, **pas** un engagement de dénombrement ; il se rejoue par :

```bash
cd "$HOME/.claude" && node -e "const fs=require('fs');const f=['commands/mature.md','commands/send.md','commands/sdd-run-ticket.md',...fs.readdirSync('steps').filter(x=>x.endsWith('.md')).map(x=>'steps/'+x)];const re=/stop|rends la main|rendre la main|attend|arrête|arrêt|procéder \?/i;for(const p of f)console.log(p,fs.readFileSync(p,'utf8').split(/\r?\n/).filter(l=>re.test(l)).length)"
```

⚠️ **Limite déclarée** : un arrêt formulé hors du vocabulaire du filet échappe au test.
Le filet est un instrument, pas une définition — c'est pourquoi il est élargissable.

**D4 — Ce ticket ne retire, ne déplace et ne reformule AUCUN arrêt.** Il ne touche ni
`commands/` ni `steps/` ni `prompts/`. Il rend possible d'en enlever ; il n'en enlève pas.

## Portée

> ⚠️ **Amendé à l'implémentation, voir § Escalades (E1 (finding 1))** : une entrée de
> `points` porte un sixième champ **optionnel**, `occurrence` — le rang (à partir de 1)
> de la ligne voulue parmi celles de sa section qui contiennent la `locution`. Il n'est
> admis que lorsque la ligne désignée n'a **aucune** locution unique (lignes strictement
> identiques dans une même section) ; l'unicité de la `locution` (point 1, T6) vaut
> partout ailleurs, et la clé de doublon de T8 est (`fichier`, `section`, `locution`,
> `occurrence`). Section conservée telle qu'écrite : c'est un compte rendu daté.

1. **Créer `tools/sdd/points-d-arret.json`**, un objet JSON à quatre clés :
   - `perimetre` — `["commands/mature.md", "commands/send.md",
     "commands/sdd-run-ticket.md", "steps/"]` ; une entrée terminée par `/` désigne
     **tous** les `*.md` du dossier, listés par lecture du dossier au moment du test,
     jamais par une liste figée ;
   - `filet` — `{ "source": "<regex>", "drapeaux": "i" }`, conforme à D3 ;
   - `natures` — tableau **ordonné** (ordre d'évaluation de D2) d'objets
     `{ "id", "predicat", "arretePasseNonSurveillee" }`, les cinq `id` de D2 exactement,
     `arretePasseNonSurveillee` ∈ `"oui" | "non" | "sans objet" | "a trancher"` selon la
     colonne de droite de D2 ;
   - `points` — tableau d'entrées `{ "fichier", "section", "locution", "nature", "motif" }` :
     - `fichier` : chemin relatif à la racine du dépôt, dans le périmètre ;
     - `section` : le texte **exact** de la ligne de titre Markdown (`#` à `####`, dièses
       compris) la plus proche **au-dessus** de la ligne classée, titres situés dans un
       bloc de code clôturé exclus ;
     - `locution` : une sous-chaîne de la ligne classée, qui ne figure sur **aucune autre**
       ligne de la même section ;
     - `nature` : un `id` de `natures` ;
     - `motif` : une phrase qui dit **quel prédicat** de D2 tient, et pourquoi les
       précédents dans l'ordre ne tiennent pas quand ce n'est pas évident.
2. **Classer toutes les lignes attrapées par le filet** sur le périmètre, selon D2 — une
   entrée par ligne. Les lignes situées **dans** un bloc de code clôturé sont classées
   comme les autres (un message d'arrêt `✗ …` y vit souvent) ; seule la détection des
   titres les ignore.
3. **Créer `__tests__/points-d-arret-coherence.test.js`** (nommé d'après son sujet,
   convention de `commands/mature.md` § Étape 5), cas listés au § Tests. Il réutilise
   `readNormalized` de `__tests__/helpers/prompt-blocks.js` pour la lecture normalisée LF
   — pas de lecteur recopié (préambule de
   `__tests__/recap-bandeau-gate-coherence.test.js`).
4. **Messages de rouge actionnables** : un rouge de couverture nomme le fichier, le
   numéro de ligne, le texte de la ligne et le domicile `tools/sdd/points-d-arret.json` ;
   c'est la seule documentation que rencontre celui qui ajoute un arrêt.

## Hors-scope

- **Retirer ou modifier un arrêt**, y compris les deux signaux de gate :
  [SKILL-150](specs/skill-150.md). Le verbe de chaînage : [SKILL-153](specs/skill-153.md).
  Le repli de reprise sans `SendMessage` : [SKILL-152](specs/skill-152.md).
- **`prompts/`** : les consignes des sous-agents. Un arrêt d'agent rend la main à
  l'orchestrateur, jamais à l'utilisateur ; c'est l'orchestrateur qui décide ensuite, et
  cette décision vit dans le périmètre. Report assumé, non déguisé : si un prompt
  prescrivait un jour de rendre la main à l'utilisateur, il faudrait l'y ajouter.
- **Les autres skills** (`/reflect`, `/suivi`, `/improve-skill`…) : hors de la passe
  « mature → send → sdd-run-ticket ».
- **Les arrêts subis mais non écrits** (candidats de mémoire cités plus bas : récap traité
  comme bloquant, confirmation après le go) : ce sont des écarts de conduite, pas des
  lignes de skill ; aucune ligne à inventorier. Le candidat
  `candidate-mature-cross-repo-puis-send-inapplicable`, lui, décrit un arrêt réel mais
  **absent** de tout skill — sa correction est un ajout de chemin, pas un classement.
- **La cohérence avec la « liste fermée » des cinq fins de tour** de
  `commands/sdd-run-ticket.md` § Règles strictes : ses lignes sont inventoriées comme les
  autres, mais aucun test ne lie les deux listes.
- **La sémantique du classement** : le test garantit que chaque ligne est classée et que
  l'inventaire suit le texte, pas que la nature choisie est juste — hormis les
  points d'ancrage du cas T9. C'est ce que la revue `deep` achète.

## Tests

Fichier : `__tests__/points-d-arret-coherence.test.js`. Convention du dépôt : chaque `it`
porte au-dessus de lui un commentaire `⚠️ Mutation témoin :` décrivant la retouche qui
le fait rougir, **rejouée** (Edit temporaire → rouge constaté → retour), pas seulement
décrite.

- **T1 — forme du fichier.** `tools/sdd/points-d-arret.json` existe, se parse, porte les
  quatre clés ; `filet.source` compile en `RegExp` avec `filet.drapeaux`. Témoin : retirer
  la clé `filet`.
- **T2 — natures.** Les `id` de `natures` sont exactement, **dans cet ordre**, `mention`,
  `reprise-auto`, `arbitrage`, `anomalie`, `barriere` ; chacune a un `predicat` non vide
  et un `arretePasseNonSurveillee` de la valeur fixée par D2. Témoin : permuter
  `arbitrage` et `anomalie`.
- **T3 — filet minimal.** Le filet attrape chacun des mots de D3 (`stop`, `rends la main`,
  `rendre la main`, `attend`, `arrête`, `arrêt`, `Procéder ?`). Témoin : retirer `arrêt`
  de la source.
- **T4 — champs d'entrée.** Chaque entrée de `points` a ses cinq champs non vides, une
  `nature` connue et un `fichier` dans le périmètre (dossier `steps/` résolu par lecture).
  Témoin : `nature: "autre"` sur une entrée.
- **T5 — section existante.** Chaque `section` est une ligne de titre de son fichier, hors
  bloc de code. Témoin : altérer un caractère d'une `section`.
- **T6 — locution unique.** Dans sa section, chaque `locution` figure sur **exactement
  une** ligne, et cette ligne est attrapée par le filet. Témoin : remplacer une locution
  par un mot présent sur deux lignes de sa section.
- **T7 — couverture totale.** Toute ligne du périmètre attrapée par le filet est réclamée
  par **exactement une** entrée ; le message de rouge suit la Portée, point 4. Témoin :
  supprimer une entrée de `points`.
- **T8 — pas de doublon.** Aucun couple d'entrées ne partage (`fichier`, `section`,
  `locution`), et aucune ligne n'est réclamée deux fois. Témoin : dupliquer une entrée.
- **T9 — points d'ancrage du classement** (les exemples du § Problème, pour que le
  prédicat soit tenu au moins là où il a été constaté) :
  - la ligne de la gate `(i) cross-repo` dans `commands/mature.md` (§ Récap avant effets de
    bord) et celle de `commands/sdd-run-ticket.md` (Étape 5) → `barriere` ;
  - l'attente de `commands/mature.md` § Étape 3 (« Puis **attendre** ») → `arbitrage` ;
  - au moins une entrée de `commands/send.md` est `anomalie`, et **aucune** n'est
    `barriere` ni `arbitrage` (`/send` n'a aucun signal de gate, § Problème, acquis 2).
  Témoin : passer l'entrée de la gate (i) de `/mature` en `anomalie`.
- **T10 — aucun arrêt retiré par ce ticket.** Non automatisable dans un test de contenu :
  constaté au § Vérification.

## Vérification

Dans le worktree de `claude-config` (hors de son arborescence, `node_modules/` gitignoré :
l'installation est un préalable, `CLAUDE.md` global § Environnement de test) :

```bash
node -e "console.log(require.resolve('vitest/package.json'))" || npm install
npx vitest run __tests__/points-d-arret-coherence.test.js
npm test
git diff --stat main -- commands steps prompts
```

La dernière commande doit rendre **vide** (D4).

## Matière pour la maturation (non arbitrée)

⚠️ **Ce ticket produit un document et un critère, pas un allègement.** Il n'enlève aucun
arrêt : il rend possible d'en enlever. Si sa portée se met à retirer des arrêts, elle
empiète sur [SKILL-150](specs/skill-150.md) et sur les tickets de chaînage et de reprise.

**Pistes, à vérifier avant de prescrire — aucune n'a été ouverte.**

- **Où vit le livrable ?** Un inventaire figé dans une spec se périme au premier
  changement de skill. Trois formes à trancher : (a) une section des skills eux-mêmes ;
  (b) un `rules/` dédié, comme `rules/maturation.md` ; (c) un **test de cohérence** qui
  énumère les arrêts et échoue quand un arrêt non classé apparaît. ⚠️ La forme (c) est la
  seule qui ne dérive pas — cf. `candidate-extraction-publiee-sans-garde-de-derive`
  (« la source a 35 tests de cohérence, la vitrine zéro : six semaines et elle affirme le
  contraire du système »). Ce dépôt a déjà des tests de ce genre :
  `__tests__/recap-bandeau-gate-coherence.test.js`, `__tests__/assertion-fenetre-coherence.test.js`.
- **Le critère de classement doit être un prédicat, pas une liste d'exemples.** ⛔ Ne pas
  figer un nombre (« les 60 arrêts ») : cf.
  `candidate-clause-qui-fige-un-nombre-au-lieu-d-un-critere` (n=2, dont une intra-spec —
  un § Portée qui s'ouvre par un compte que son propre § Tests dément). Le balayage de
  ~60 ci-dessus est un ordre de grandeur, **pas** un engagement de dénombrement.
- ⛔ **Ne pas épeler, dans la prose de ce ticket ou de son livrable, les motifs que les
  gardes existants interdisent** — cf. `candidate-clause-qui-declenche-le-garde-qu-elle-decrit`
  (n=3, la 3ᵉ sur un parseur, sans aucun rouge). Un inventaire d'arrêts cite
  nécessairement leurs formulations : vérifier avant d'écrire ce que
  `__tests__/**-coherence.test.js` scanne.
- **Ne pas confondre avec la « vitesse du cycle SDD ».** Ce plan-là mesure des **jetons**.
  Ce ticket porte sur l'**attente et l'attention**. Deux axes, deux sujets — l'utilisateur
  l'a demandé « en urgence dans le flux », ce qui est un ordre de priorité, pas un
  rattachement au plan existant.
- **La liste des candidats de mémoire à verser au dossier** (135 candidats au
  2026-09-25) : `candidate-recap-defaut-oui-traite-comme-bloquant`,
  `candidate-confirmation-apres-le-go` (n=2),
  `candidate-recap-barriere-inobservable-en-un-tour` (n=2),
  `candidate-mature-cross-repo-puis-send-inapplicable` (**n=4, marqué à promouvoir**),
  `candidate-sendmessage-desactive-casse-la-reprise`,
  `candidate-etape-sautee-skill-execute-a-la-main`. ⚠️ Les lire **avant** d'écrire la
  portée : plusieurs décrivent des arrêts subis qui ne figurent dans aucun skill.

**Ce que ce ticket ne doit pas faire** : toucher à l'attente d'arbitrage de l'Étape 3 de
`/mature`. L'utilisateur a nommé « escalade » et « challenge » comme les vraies demandes
qui justifient de l'interrompre — cet arrêt-là est **le cas nominal du besoin**, pas son
obstacle.

## Escalades (D10)

### E1 (finding 1) — § Portée 1 exige une locution unique que le périmètre ne permet pas
→ Traitée sur place (2026-09-25).

Même objet que l'escalade déclarée par l'implémenteur en première passe : les deux
sources sont réunies dans cette seule entrée.

- **Finding** : n° 1 du registre de revue du 2026-09-25, disposé `escaladé — E1`.
- **Ce que la gate a trouvé.** Trois clauses de cette spec s'excluent :
  - § Portée 1 : une entrée est `{ fichier, section, locution, nature, motif }`, et la
    `locution` est « une sous-chaîne de la ligne classée, qui ne figure sur **aucune
    autre** ligne de la même section » (repris par T6) ;
  - D3 / T7 : **chaque** ligne attrapée par le filet reçoit exactement une entrée ;
  - D4 : ce ticket ne touche ni `commands/` ni `steps/`.

  Or `commands/sdd-run-ticket.md` porte des lignes attrapées **strictement identiques**
  dans une même section : « ⛔ Si tu ne peux pas lire ce fichier, ARRÊTE-TOI et
  signale-le. N'improvise pas la » aux lignes 608 et 638 (blocs `APPEL:impl-same` et
  `APPEL:impl-cross`, section `### Deux prompts d'appel, choisis par le mode…`), et de même
  aux lignes 852 et 882 (les deux blocs d'appel du relecteur). Aucune sous-chaîne de ces
  lignes n'est unique. Constat rejouable :
  `sed -n '608p;638p;852p;882p' commands/sdd-run-ticket.md`.
- **Pourquoi l'implémenteur ne pouvait pas le corriger.** Toute issue change le *quoi* :
  élargir le schéma d'entrée, lever l'unicité, ou toucher au skill (interdit par D4).
- **Choix provisoire de l'implémenteur, en place.** Un sixième champ **optionnel**,
  `occurrence` : le rang (à partir de 1) de la ligne voulue parmi celles de la section qui
  contiennent la locution, admis par le test **seulement** quand la ligne désignée n'a
  aucune locution unique. T8 inclut `occurrence` dans sa clé de doublon. Il est le plus
  conservatif : la couverture totale de D3 tient, et l'exception ne peut pas servir de
  raccourci ailleurs. L'en-tête du test le déclare escaladé.
- **Issues possibles, non tranchées** :
  1. amender § Portée 1 pour y inscrire `occurrence` tel qu'implémenté (schéma à cinq
     champs + un optionnel, règle d'admission comprise) ;
  2. changer l'unité : une entrée peut réclamer **plusieurs** lignes identiques d'une même
     section (champ `lignes` ou compte), au prix d'un classement commun obligatoire ;
  3. lever D4 pour ce seul cas, en rendant les lignes distinctes dans le skill — ce qui
     déborde sur le périmètre de SKILL-150/153.
- **Diagnostic de méthode** (la cause est une clause fausse de la spec) : **3** — le
  mécanisme touché (désigner une ligne par une sous-chaîne) a un régime « lignes
  identiques » que la maturation n'a pas énuméré, alors que les blocs d'appel jumeaux
  étaient dans le périmètre.
- **Arbitrage (utilisateur, 2026-09-25)** : issue 1 retenue — `occurrence` est inscrit au
  § Portée 1 tel qu'implémenté (bandeau d'amendement en tête de la section). Le livré est
  déjà conforme : aucun ticket traitant.
