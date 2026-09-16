---
id: SKILL-122
title: Decouper commands/sdd-run-ticket.md : sortir le corps de l Etape 6.6.5 vers steps/escalades.md
type: ticket
status: shipped
priority: must
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-12
---

# SKILL-122

## Problème

`commands/sdd-run-ticket.md` fait **1 984 lignes / 111 578 octets (LF)** au 2026-09-12 —
soit **exactement** `PLAFOND_SKILL` de `__tests__/skill-size-ceiling-coherence.test.js`,
**marge nulle**. Trois tickets de la vague (SKILL-123, SKILL-125, SKILL-126) y écrivent :
chacun fera rougir ce plafond et devra le rehausser dans son propre commit. Moyen de
constater :

```bash
cd "$HOME/.claude" && node -e "const fs=require('fs');console.log(Buffer.byteLength(fs.readFileSync('commands/sdd-run-ticket.md','utf8').replace(/\r\n/g,'\n'),'utf8'))"
cd "$HOME/.claude" && grep -n "^const PLAFOND_SKILL = " __tests__/skill-size-ceiling-coherence.test.js
```

⚠️ **Le motif d'origine a changé.** La rédaction initiale s'appuyait sur « le plafond de
800 du `CLAUDE.md` global » et concluait « sans ce découpage, ils violent la règle ».
**SKILL-127 a retiré cette règle** (livré le 2026-09-12) : ces deux phrases n'ont plus
d'objet. Ce qui reste est le motif **mesuré**, et il coïncide avec la raison d'être de
`PLAFOND_SKILL` — le coût de chargement du prompt — qui, elle, est un invariant **testé** :

- l'**Étape 6.6.5** (escalades E1/E3) ne se déclenche pas à tous les cycles : **68 fiches
  sur 228** portent au moins une disposition `E1` ou `E3` au 2026-09-12. Moyen de
  constater : `find "$HOME/sdd-metrics/cycles" -name '*.json' | wc -l` pour le
  dénominateur, `grep -l '"disposition": *"E[13]"' $(find "$HOME/sdd-metrics/cycles" -name '*.json') | wc -l` pour le numérateur.
  ⚠️ Ce ratio est un **plancher, pas la mesure du déclenchement de l'étape** : la fiche
  n'enregistre que la **première** des trois sources (une disposition au registre) ; une
  escalade déclarée en première passe et un constat d'orchestrateur ne laissent aucune
  disposition. Le vrai taux est **au moins** 30 %, et personne ne le mesure aujourd'hui.

⚠️ **Deux chiffres corrigés à la maturation** : la rédaction initiale annonçait l'Étape
6.6.5 à « ~130 lignes » — elle en fait **249** — et le corpus à « 226 fiches » — il y en a
**228**, et le dénominateur grossit à chaque cycle livré.

Le motif de sortie existe déjà, il est validé et il est **gardé** : `steps/review-deep.md`
porte le corps de l'Étape 6.4.5, et `__tests__/commands-shape-coherence.test.js` (famille
O1, SKILL-54) contrôle les quatre sections déjà sorties par une table déclarée
`SECTIONS_DEPLACEES`. Ce ticket **étend cette table**, il n'invente rien.

## Décision

### D1 — Seule l'Étape **6.6.5** sort. 6.8 et 6.6 **restent**

| Section | Taille | Sort ? | Pourquoi |
|---|---|---|---|
| **6.6.5** — escalades | 249 l. · 16 088 o | **oui** | conditionnelle : 3 cycles sur 10 au moins |
| **6.8** — mesure | 111 l. · 6 741 o | ⛔ **non** | **inconditionnelle** — voir ci-dessous |
| **6.6** — registre | 157 l. · 10 355 o | non | s'exécute à tous les cycles revus, et **SKILL-123 y écrit** : la sortir déplacerait la contention au lieu de la supprimer |

⛔ **Sortir 6.8 est réfuté par le dépôt lui-même, et c'est le point qui a fait tomber la
première rédaction de ce ticket.** Deux textes, tous deux vérifiés :

- `skill-size-ceiling-coherence.test.js` **définit** `steps/` comme « la destination du
  chargement paresseux — les sections du skill dont la lecture est **CONDITIONNELLE** », et
  le message d'échec de `PLAFOND_STEPS` dit : « Le lecteur de `steps/` est
  l'**ORCHESTRATEUR** : y verser de la prose qu'il lit à chaque cycle ne comprime rien,
  **ça déplace le coût** » ;
- la table `SECTIONS_DEPLACEES` **exige un `conditionRe`** par section sortie — « la
  condition de lecture, que le pointeur doit énoncer — sans elle, l'orchestrateur lit les
  quatre fichiers à chaque cycle et la compression est annulée ».

Or l'Étape 6.8 tourne à **100 %** des cycles : le skill écrit « ⛔ Ne saute pas cette étape
en dosage `none` » (§ Étape 6.8), et l'Étape 6.2 y renvoie explicitement depuis `none`.
L'y faire entrer supposerait d'**inventer une condition fausse**, et la sortie ajouterait
un `Read`, un en-tête et une section de substitutions **à chaque cycle** : coût net
**positif**. ⛔ Cette question ne se rouvre pas dans ce ticket.

### D2 — Ce qui part et ce qui reste : l'unité n'est pas « la section »

L'Étape 6.6.5 n'est pas un bloc homogène. Mesures du 2026-09-12 (`grep -n` sur les ancres
citées) :

| Fragment | Taille | Sort ? | Pourquoi |
|---|---|---|---|
| le **titre** `## Étape 6.6.5 — …` | 1 l. | ⛔ **reste** | `headingRe` de la table le garde : « le retirer casserait les renvois “Étape N” ». Et `dispositions-control`, `impl-fix-wiring` et `sha-final-timing` s'en servent comme **borne de fin** d'autres sections |
| le ⛔ de **déclenchement** (trois sources) | 9 l. · 580 o | ⛔ **reste**, sous forme condensée | c'est la **condition** : sans elle dans le skill, l'orchestrateur doit ouvrir le fichier pour savoir s'il le concerne — et la compression tombe à zéro (D3) |
| le **corps** (deux régimes, contenu requis, forme du titre) | 205 l. · **14 068 o** | **part** | |
| le bloc `<!-- APPEL:escalade -->` et ses « Substitutions — liste FERMÉE » | 30 l. · 1 299 o | ⛔ **reste** | SKILL-54 D3 : « aucun bloc `APPEL:` ne vit dans `steps/*.md` — ils restent tous les cinq dans le skill » |
| la phrase de queue (« Le registre (6.6) et l'Étape 7 continuent de publier… ») | 5 l. · 141 o | ⛔ **reste** | `escalation-tag-position-coherence.test.js` s'en sert comme borne d'extraction |

**Gain net, explicitement** : ~14 068 o quittent un fichier lu à **10 cycles sur 10**, et
arrivent dans un fichier lu à **3 sur 10 au moins** ; le pointeur qui les remplace coûte
≤ 16 lignes. Ordre de grandeur du gain moyen par cycle : `14 068 − 0,30 × ~14 600 ≈ 9 700
octets`. ⚠️ C'est une **estimation**, pas une mesure — le taux de déclenchement réel est
un plancher (§ Problème). Elle est écrite pour que la livraison puisse être jugée sur son
effet, pas seulement sur son geste.

### D3 — Le pointeur porte la **condition**, et c'est tout l'enjeu

⛔ Si le pointeur ne dit pas *quand* lire, l'orchestrateur ouvre le fichier à chaque cycle
« pour voir » — et le ticket ne comprime **rien**. Le pointeur énonce donc la condition en
nommant les **trois** sources (disposition `E1`/`E3` au registre · escalade de spec
déclarée en première passe · constat d'orchestrateur), de façon **condensée**. Le détail de
chaque source — en particulier les trois conditions cumulatives de la troisième — part
avec le corps.

⚠️ **Tension réelle à arbitrer à l'implémentation, pas à découvrir** :
`POINTEUR_MAX_LIGNES = 16` compte les lignes non vides **avant** le premier marqueur
`<!-- APPEL:`. Le pointeur doit y loger : la condition à trois sources, le chemin résolu
par `homedir()`, l'ordre de lire en entier, et l'arrêt explicite. Si 16 ne suffit pas, la
constante se **rehausse et se re-mesure** comme les deux plafonds (D6) — elle ne se
contourne pas en amputant la condition, qui est la seule raison d'être du découpage.

⛔ L'**Étape 6.2** et son détour `none` ne bougent pas, et continuent de nommer 6.6.5. Un
découpage qui perd ce détour perd le signal dans le seul dosage sans gate en aval.

### D4 — Le déplacement n'est **pas** verbatim, et il faut dire où

Une phrase du corps déplacé dit « `prompt` = le bloc `<!-- APPEL:escalade -->`
**ci-dessous** ». Or `commands-shape-coherence.test.js` (SKILL-68, D3) interdit, dans
**tout** `steps/*.md` lu par `readdirSync`, une phrase mentionnant un marqueur `APPEL:`
avec une deixis relative (`ci-dessous`, `ci-dessus`, `ce bloc`) — « fausse par
construction », puisque le bloc reste dans le skill.

Cette phrase est donc **réécrite** en référence non déictique (« le bloc
`<!-- APPEL:escalade -->`, resté dans le skill »).
Sans cette clause, l'implémenteur bute sur un test rouge et n'a qu'une issue écrite —
s'arrêter et escalader — sur une collision entièrement connaissable dès la maturation.

⚠️ **Amendé le 2026-09-12 (§ Escalades, E1 déclaration première passe).** Cette clause
disait « c'est la **seule** modification de texte autorisée par ce ticket », et c'était
**faux** : le garde de SKILL-68 découpe en « phrases » **par indentation**, donc une même
puce peut contenir le marqueur `APPEL:` et *plusieurs* deixis — réécrire la seule nommée
laissait le test rouge. Le critère remplace donc le nombre :

> Est réécrite **toute deixis relative que le garde groupe avec un marqueur `APPEL:`** —
> autant qu'il en faut pour que l'assertion passe, et **aucune autre**. Toute différence
> hors de ce critère reste un défaut de découpage.

⛔ Ce critère est **calculable avant d'écrire** : il se constate en lisant le
`splitIntoPhrases` du garde, pas en découvrant un rouge. Le corps déplacé portait **neuf**
deixis relatives ; en nommer une et traiter « la deixis » comme un cas unique est ce que le
contrôle 3 de `rules/maturation.md` existe pour attraper.

### D5 — La garde est **étendue**, pas dupliquée

`SECTIONS_DEPLACEES` gagne **une cinquième entrée** (`label`, `headingRe`, `cible`,
`conditionRe`, `ancreCorps`). ⛔ **Aucun fichier de test neuf** : les sept contrôles du
motif (le pointeur nomme sa cible · résout par `homedir()` · énonce la condition · dit
`ARRÊTE-TOI` · corps absent du skill · corps présent dans la cible · pointeur ≤ 16 lignes)
existent déjà et s'appliquent à toute entrée ajoutée. Un fichier neuf les redirait —
exactement la divergence silencieuse que `specs/skill-88.md` proscrit.

⚠️ L'`ancreCorps` choisie doit être **unique dans le skill d'avant retrait** : la table le
documente (« un motif partagé rendrait l'assertion négative ininterprétable »). Le vérifier
par `grep -c` avant de l'inscrire.

### D6 — Trois constantes bougent, toutes re-mesurées **exactement**

| Constante | Aujourd'hui | Sens |
|---|---|---|
| `PLAFOND_SKILL` | 111 578 (marge nulle) | **baisse** |
| `PLAFOND_STEPS` | 10 535 (marge nulle) | **monte** |
| `POINTEUR_MAX_LIGNES` | 16 | monte **si et seulement si** D3 l'impose |

⛔ Marge nulle pour les deux plafonds — doctrine constante de ce fichier depuis SKILL-91.
⛔ **Aucune valeur n'est figée ici** (contrôle 6 de la méthode) : elles se mesurent sur les
fichiers réellement écrits. ⚠️ Le commentaire daté qui accompagne `PLAFOND_STEPS` doit dire
**ce qui est entré et pourquoi** — son en-tête met en garde contre « le déversoir que
`prompts/` a failli être ».

### D7 — Le titre du frontmatter est corrigé **à la maturation**

Il porte « (1867 lignes, plafond 800) » — un chiffre périmé et une règle supprimée — et il
est reproduit dans `backlog.json` et `specs/backlog.md`, artefacts générés où aucun bandeau
n'est possible. Corrigé par l'outil (`backlog set SKILL-122 title=…`) **dans la passe de
maturation**, donc déjà fait quand l'implémenteur démarre : le sous-agent ne touche jamais
au backlog. Il ne figure pas au § Portée.

## Portée

### `commands/sdd-run-ticket.md`

Le **corps** de l'Étape 6.6.5 est retiré et remplacé par un **pointeur** conforme au motif
O1 : condition (les trois sources, condensées — D3) · chemin résolu par
`node -e "…path.join(os.homedir(),'.claude','steps','escalades.md')"` · ordre de lire le
fichier **en entier** avec `Read` · arrêt explicite si illisible.

⛔ **Restent en place** : le titre, le ⛔ de déclenchement sous forme condensée, le bloc
`<!-- APPEL:escalade -->` avec ses « Substitutions — liste FERMÉE », et la phrase de queue
(D2). ⛔ **Ne pas toucher** : l'Étape 6.2 et son détour `none`, 6.6, 6.7, 6.8, l'Étape 7,
le § Règles strictes.

### `steps/escalades.md` — fichier neuf

Nommé d'après son **sujet**. Reprend le corps, à l'unique réécriture de D4 près. Porte en
fin la section « Substitutions déjà résolues à l'entrée de ce fichier », comme les deux
`steps/` existants.

⚠️ **N'y déclarer que ce qui est réellement résolu en amont** — `<WORKTREE_IMPL>`,
`<ABSOLUTE_SPEC_PATH>`, `<TICKET-ID>`. ⛔ Pas `<CHEMIN_ESCALADE>` ni `<TAG_ESCALADE>` : ils
sont **produits par l'étape elle-même**, et le bloc `APPEL:escalade` resté dans le skill
les déclare déjà dans sa « liste FERMÉE ». Les redéclarer ici ferait deux contrats
concurrents du même objet.

### `__tests__/commands-shape-coherence.test.js` — une entrée dans `SECTIONS_DEPLACEES`

Cinquième entrée pour `Étape 6.6.5` (D5). ⛔ Aucune assertion ajoutée, retirée ni
affaiblie : la table est le point d'extension prévu.

### `__tests__/skill-size-ceiling-coherence.test.js` — deux constantes, deux commentaires datés

`PLAFOND_SKILL` baissé, `PLAFOND_STEPS` relevé, re-mesurés exactement (D6), chacun avec le
commentaire daté qu'impose la convention du fichier. ⚠️ `session-boundary-coherence.test.js`
borne la tranche de ce commentaire par les littéraux `// Octets (LF) de
commands/sdd-run-ticket.md.` et `const PLAFOND_SKILL`, et exige le format
`Re-mesuré le <date> … (SKILL-NN`. Perdre l'ancre d'ouverture fait **cesser de collecter**
ce fichier entier.

### Les tests qui **extraient** le corps de 6.6.5 — scindés, pas repointés

⛔ « Repointer la constante de fichier » ne suffit pas, et le dire serait faux :
`escalation-wiring-coherence.test.js` utilise un seul `SDD_FILE` pour des assertions sur le
corps (qui part), sur le bloc `APPEL:escalade` (qui reste), et sur la **position** de 6.6.5
entre 6.6 et 6.7 (qui reste). Le geste est donc : **séparer, par assertion, ce qui se lit
dans le skill de ce qui se lit dans `steps/escalades.md`**. Même travail dans
`escalation-tag-position-coherence.test.js`.

Moyen d'énumérer les candidats avant d'éditer — et ⛔ il est **plus large** qu'un grep sur
deux helpers, `indexOf` nu et `extractBetween` compris :

```bash
cd "$HOME/.claude" && grep -ln "sdd-run-ticket.md" __tests__/*.js | xargs grep -ln "Étape 6\.6\.5"
```

⛔ Un test qu'on doit **affaiblir** pour le faire passer reste le signal qu'on a déplacé
plus que du texte : s'arrêter et escalader. Le **scinder** en deux sources, en revanche,
est le travail prévu — la distinction est celle-ci, et non « modifier / ne pas modifier ».

## Hors-scope

- **Sortir 6.8** — tranché non en D1, sur deux textes du dépôt. Ne pas rouvrir.
- **Sortir 6.6** — tranché non ; SKILL-123 y écrit.
- **Toucher `prompts/escalade.md`, `agents/sdd-escalade.md`, `commands/mature.md`** : ils
  **mentionnent** 6.6.5 sans en extraire quoi que ce soit. Vérifié.
- **Les tests qui citent 6.6.5 sans l'extraire** — le `grep` de § Portée les écarte. Y
  toucher serait du bruit dans le diff.
- **Changer un comportement, un seuil de gate, une assertion.** Les trois constantes de D6
  sont des **mesures re-prises**, pas des invariants changés.
- **SKILL-123, SKILL-125, SKILL-126**, qui déclarent ce ticket en `blockedBy`.
- **Mesurer le taux de déclenchement réel de 6.6.5** (§ Problème : la fiche n'enregistre
  qu'une des trois sources). C'est un ticket de mesure à soi, et son absence ne bloque pas
  celui-ci : le plancher suffit à justifier le geste.

## Tests

⛔ **Aucun fichier de test neuf** (D5). Les contrôles vivent dans les fichiers qui les
portent déjà.

**Dans `commands-shape-coherence.test.js` — la cinquième entrée**

L'ajout à `SECTIONS_DEPLACEES` déclenche mécaniquement les sept contrôles du motif sur
l'Étape 6.6.5. Rien à écrire d'autre. ⚠️ Mutations-témoins à vérifier **réellement** avant
de conclure, chacune sur l'entrée neuve : retirer la condition du pointeur → rouge ;
laisser une trace du corps dans le skill (`ancreCorps` encore présente) → rouge ; pointeur
à 17 lignes non vides → rouge.

⛔ Vérifier que ces trois mutations rougissent **par l'entrée neuve**, pas par une autre :
la table est partagée, et un rouge lu trop vite peut venir d'une des quatre entrées
existantes.

**Dans `escalation-wiring-coherence.test.js` et `escalation-tag-position-coherence.test.js`**

Après scission, **le même nombre d'assertions qu'avant**, chacune sur sa source. ⚠️ C'est
le compte de tests du § Vérification qui le prouve, pas une relecture.

**Ce qui n'a PAS de garde, et qu'il faut donc constater à la main (§ Vérification)**

⛔ `PLAFOND_SKILL` est asserté en `toBeLessThanOrEqual` : **oublier de le baisser ne
rougit nulle part**. La marge nulle côté skill n'a aucune garde automatique — c'est un
constat du § Vérification, et il est bloquant.

## Vérification

### Étape 0.5 — environnement du worktree

```bash
cd "$HOME/claude-config-wt/skill-122" && node -e "console.log(require.resolve('vitest/package.json'))"
```

Échec → `npm install` dans **ce** worktree avant tout `npm test`.

### Le compte de tests — mesuré au point de branchement, jamais à une date

⛔ **Contrôle central.** Scinder des fichiers de garde peut faire cesser l'un d'eux de
collecter sans qu'aucun test ne rougisse : un fichier qui ne s'exécute plus n'échoue pas,
il disparaît. ⚠️ La référence ne peut pas être un chiffre daté — d'autres branches de ce
dépôt sont en vol. Elle se **mesure sur le point de branchement du worktree** :

```bash
cd "$HOME/claude-config-wt/skill-122" && git merge-base HEAD main
cd "$HOME/.claude" && git stash list >/dev/null; git -C "$HOME/claude-config-wt/skill-122" log --oneline -1
```

puis, avant toute édition, dans le worktree neuf :

```bash
cd "$HOME/claude-config-wt/skill-122" && npm test 2>&1 | grep -E "Test Files|Tests "
```

→ noter les deux nombres. Après livraison, la **même** commande doit rendre **le même
nombre de fichiers** et un total **supérieur ou égal**. ⛔ Un total inférieur invalide la
livraison, même tout vert. ⚠️ `grep -E "Test Files|Tests "` et non `tail -4` : `tail`
n'affiche pas la ligne `Test Files`, donc ne permet pas de constater la moitié du critère.

### Les trois constantes, re-mesurées exactement

```bash
cd "$HOME/claude-config-wt/skill-122" && node -e "
const fs=require('fs'),path=require('path');
const o=p=>Buffer.byteLength(fs.readFileSync(p,'utf8').replace(/\r\n/g,'\n'),'utf8');
const md=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?md(path.join(d,e.name)):(e.name.endsWith('.md')?[path.join(d,e.name)]:[]));
console.log('sdd-run-ticket.md :', o('commands/sdd-run-ticket.md'));
console.log('steps/ (récursif) :', md('steps').reduce((s,f)=>s+o(f),0));
"
cd "$HOME/claude-config-wt/skill-122" && grep -n "^const PLAFOND_SKILL = \|^const PLAFOND_STEPS = \|POINTEUR_MAX_LIGNES = " __tests__/*.js
```

→ les deux premières paires **égales**, marge nulle. ⚠️ Le parcours est **récursif**, comme
`mesureSteps()` du fichier de plafonds : une mesure à plat divergerait le jour d'un
sous-dossier.

### Le pointeur est atteignable depuis le chemin `none`

⛔ Le dosage `none` n'a **jamais** été exercé sur ce poste (0 sur 228) : c'est le régime le
moins susceptible d'être rattrapé par l'usage. Constat sur le texte livré :

```bash
cd "$HOME/claude-config-wt/skill-122" && sed -n '/^## Étape 6\.2/,/^## Étape 6\.3/p' commands/sdd-run-ticket.md | grep -n "6\.6\.5\|6\.8"
```

→ l'Étape 6.2 nomme toujours **6.6.5** (son détour) **et** 6.8 (son renvoi
`reviewed: false`).

### La suite complète

```bash
cd "$HOME/claude-config-wt/skill-122" && npm test
```

Intégralement verte.

## Challenge

Deux challengers vierges (lentilles **archi** et **sceptique**), Étape 5.5 de `/mature`, le
2026-09-12, sur une rédaction qui sortait **6.6.5 et 6.8**. Les deux ont trouvé,
indépendamment, ce qui l'a fait tomber.

### L'objection décisive

| Objection | Issue |
|---|---|
| **Sortir 6.8 vers `steps/` est réfuté par le dépôt** : `steps/` est défini comme le chargement *conditionnel*, le message d'échec de `PLAFOND_STEPS` dit que « y verser de la prose lue à chaque cycle ne comprime rien, ça déplace le coût », et `SECTIONS_DEPLACEES` **exige un `conditionRe`** que 6.8 ne peut pas avoir | **Juste, vérifié sur les deux textes, et décisif.** Le ticket a été **rebâti** : seule 6.6.5 sort. D1 porte la réfutation et la déclare close |

### Objections retenues et corrigées

| Objection | Issue |
|---|---|
| Le § Portée ne nommait pas `commands-shape-coherence.test.js` / `SECTIONS_DEPLACEES` — la **garde canonique** du geste — et le fichier de test neuf l'aurait dupliquée, exactement la double-garde que la spec proscrit trois lignes plus bas | **Juste.** D5 : la table est **étendue d'une entrée**, et le fichier neuf est supprimé de la portée |
| Rien ne disait que les **titres restent** dans le skill, alors que `dispositions-control`, `impl-fix-wiring` et `sha-final-timing` s'en servent comme bornes de fin | **Juste.** D2 l'écrit, et le `headingRe` de la table l'encode déjà |
| Le corps de 6.6.5 **n'est pas contigu** : le bloc `APPEL:escalade`, ses substitutions et une phrase de queue sont dans l'intervalle, et cette queue sert de borne à `escalation-tag-position` | **Juste.** D2 découpe fragment par fragment, avec ce qui part et ce qui reste |
| Un déplacement **verbatim** rougit : le corps dit « le bloc `APPEL:escalade` **ci-dessous** », et une garde interdit toute deixis sur un marqueur `APPEL:` dans `steps/*.md` | **Juste, et la spec programmait une escalade sur une collision connaissable.** D4 : une réécriture nommée, la seule autorisée |
| « Repointer la **constante de fichier** » est mécaniquement impossible : un même fichier assert sur le corps (qui part), sur le bloc (qui reste) et sur la **position** (qui reste) | **Juste.** Le § Portée prescrit une **scission par assertion**, et distingue « scinder » (prévu) de « affaiblir » (arrêt et escalade) |
| Le `conditionRe` doit être **énoncé par le pointeur**, sinon l'orchestrateur ouvre le fichier à chaque cycle et la compression est nulle | **Juste, et c'est devenu D3** — avec la tension `POINTEUR_MAX_LIGNES = 16` nommée à l'avance plutôt que laissée à découvrir |
| Les substitutions prescrites pour `steps/escalades.md` étaient fausses sur deux entrées : `<CHEMIN_ESCALADE>` et `<TAG_ESCALADE>` sont **produits** par l'étape, et déjà déclarés dans la « liste FERMÉE » du bloc resté | **Juste.** Le § Portée les retire et dit pourquoi |
| Le commentaire daté de `PLAFOND_SKILL` est borné par des littéraux et un format que `session-boundary` vérifie — le réécrire librement fait **cesser de collecter** ce fichier | **Juste.** Nommé au § Portée |
| **Aucun chiffre de gain net** n'était posé | **Juste.** D2 porte l'arithmétique et son ordre de grandeur, étiquetée comme estimation |
| `PLAFOND_SKILL` est asserté en `toBeLessThanOrEqual` : **oublier de le baisser ne rougit nulle part** | **Juste, et c'est le trou le plus vicieux.** Le § Tests le dit, et le § Vérification en fait un constat bloquant |
| `npm test 2>&1 \| tail -4` **n'affiche pas** la ligne `Test Files` — le contrôle « central » était aveugle sur la moitié de son critère | **Juste, vérifié.** Remplacé par un `grep -E "Test Files\|Tests "` |
| La référence « 39 fichiers · 1 862 tests » est **datée et figée** sur un `main` qui bouge | **Juste.** Le § Vérification la mesure **au point de branchement**, avant toute édition |
| Le script de re-mesure de `steps/` lisait le dossier **à plat**, quand la gate mesure en **récursif** | **Juste.** Parcours récursif, et la raison écrite |
| `npm test -- decoupe-steps` ne distingue pas « des tests rougissent » de « aucun fichier ne matche » (vitest sort 1 dans les deux cas) | **Juste** — et l'objet a disparu avec le fichier de test neuf (D5) |
| Le grep de D5 ratait `extractBetween` et les `indexOf` nus | **Juste.** Le § Portée grep l'**ancre**, pas le helper |
| Les chiffres du § Problème n'avaient **aucun moyen de constat**, et le dénominateur a bougé (226 → 228) | **Juste.** Les deux commandes sont écrites, et le chiffre est daté |
| « 68 sur 228 » ne mesure que la **première** des trois sources : c'est un **plancher** présenté comme le taux de déclenchement | **Juste, et important.** Le § Problème le dit désormais, et le § Hors-scope renvoie la vraie mesure à un ticket de mesure |
| Le § Hors-scope n'énumérait aucun fichier de **test** à ne pas toucher, alors que la confusion extraction/mention était désignée comme le risque nº 1 | **Juste.** Ajouté |
| D6 affirmait que la correction du titre « est **déjà faite** » alors qu'elle ne l'était pas, et ne donnait aucune valeur | **Juste.** D7 la situe dans la passe de maturation — donc faite avant que l'implémenteur démarre, pas affirmée faite |
| Un lecteur vierge ne peut pas évaluer « SKILL-123 y écrit » sans ouvrir un autre ticket | **Juste sur le principe, et corrigé au minimum** : D1 dit ce que SKILL-123 fait de 6.6. Recopier sa spec entière serait la duplication inverse |

### Objections défendues

- **« Les fichiers qui citent les deux ancres sont 7, pas 13 »** — **faux, vérifié
  moi-même** : `grep -l "Étape 6.6.5\|Étape 6.8\|STEP_6_8" __tests__/*.js | wc -l` rend
  **13**, et le grep des extractions en rend **13** aussi. Le chiffre de la première
  rédaction était bon ; c'est l'objection qui se trompe.
- **« Sortir 6.8 alors que SKILL-123 y écrira contredit l'argument qui garde 6.6 »** —
  l'objection est **juste**, et elle est devenue sans objet : 6.8 ne sort plus. Conservée
  ici parce qu'elle redeviendrait valide si quelqu'un rouvrait la question.
- **« Rien ne teste qu'un `steps/*.md` est nommé depuis le skill »** — exact, et **laissé
  tel quel** : c'est un invariant du dossier `steps/`, pas de ce ticket. L'y ajouter ferait
  porter à SKILL-122 une garde qui concerne les cinq fichiers, dont quatre qu'il ne touche
  pas.
- **« Le ticket n'a pas de bloc `exec:` »** — c'est l'Étape 6 de `/mature`, qui suit ce
  challenge. Rien à corriger dans la spec.

## Escalades (D10)

### E1 (déclaration première passe) — D4 n'autorise qu'une réécriture, le garde de deixis en exigeait deux
→ Traitée par SKILL-122 (2026-09-12).

**La contradiction, et les deux clauses qui s'excluent.**

- `specs/skill-122.md` § D4 : « Cette phrase est donc **réécrite** en référence non
  déictique […]. ⛔ C'est la **seule** modification de texte autorisée par ce ticket ;
  toute autre différence est un défaut de découpage. »
- `specs/skill-122.md` § Portée et § Tests : « ⛔ Un test qu'on doit **affaiblir** pour le
  faire passer reste le signal qu'on a déplacé plus que du texte : s'arrêter et
  escalader » — et la livraison exige la suite verte.

Le garde de deixis de SKILL-68 (`__tests__/commands-shape-coherence.test.js`, § « deixis
+ `APPEL:` ») découpe en « phrases » **par indentation**, pas par ponctuation : dans
`steps/escalades.md`, la puce `- **Régime \`same-repo\` …` et ses sous-points 1 à 4 forment
**un seul groupe**, qui contient à la fois le marqueur `APPEL:escalade` et une **seconde**
deixis. Réécrire la seule deixis que D4 nomme laisse donc l'assertion **rouge** ;
l'affaiblir est interdit.

**Le choix tranché à l'implémentation, et pourquoi il est le plus conservatif.** Une
seconde réécriture, la plus petite qui referme la collision : rendre le groupe — au sens
du garde — non déictique, sans changer ni le sens ni la prescription. ⚠️ Ce choix a été
**contesté par la gate** (finding 1, remonté par les trois relecteurs, qui le jugeaient
gratuit) puis **re-mesuré par le correcteur** : restaurer la formulation d'origine rend
l'assertion rouge, sur cette seule assertion. La prémisse du finding était donc fausse, et
la seconde réécriture bien commandée par une garde.

**Issues possibles, non tranchées.**

1. **Amender D4** pour qu'il autorise autant de réécritures que le garde en impose, en
   nommant le critère (« toute deixis que le garde groupe avec un marqueur `APPEL:` »)
   plutôt qu'un nombre.
2. **Laisser D4 tel quel** et considérer que l'escalade, écrite ici, est la trace
   suffisante : la spec est livrée, c'est un compte rendu daté.
3. **Reformuler le corps déplacé** pour qu'aucun groupe ne mêle marqueur et deixis — plus
   de réécriture, pas moins, et sur du texte que ce ticket n'avait pas à toucher.

**Arbitrage du 2026-09-12 — option 1.** D4 est amendé : le **critère** remplace le nombre
(§ D4, bandeau « Amendé le 2026-09-12 »). Motif retenu : cette clause n'est pas un constat
daté mais une **prescription** qui gouvernera les prochains découpages du même skill —
SKILL-123, SKILL-125 et SKILL-126 y écrivent encore — et, telle qu'écrite, elle a produit
**deux** escalades dans un seul cycle. Options 2 et 3 écartées : la première laisse une
clause fausse et bloquante, la seconde traite le symptôme dans un fichier au lieu de la
règle, et impose plus de réécritures que ce qu'elle évite.

⚠️ **Constaté pendant l'arbitrage, et qui borne la portée de cet amendement** : le piège
lui-même — le garde groupe les « phrases » par indentation, donc il avale le marqueur
`APPEL:` dans la puce entière — est **déjà documenté** dans le commentaire du garde
(`__tests__/commands-shape-coherence.test.js`, § « deixis + `APPEL:` »). Amender D4 corrige
donc le compte rendu de CE ticket ; ça n'ajoute rien pour le prochain implémenteur, qui
rencontrera l'avertissement là où il travaille. Aucun ticket sur la méthode n'est requis.

**Diagnostic de méthode : contrôle 3.** « Énumérer les branches et les régimes du mécanisme
touché. » Les neuf deixis relatives du corps déplacé sont les cas du mécanisme que D4
touchait ; en nommer une et traiter « la deixis » comme un cas unique est exactement ce que
ce contrôle existe pour attraper. ⛔ Ce n'est pas `aucun` : la méthode n'a pas de trou ici,
elle n'a pas été appliquée sur ce point — et c'est le **même** diagnostic que l'escalade
`E1 (finding 4)` ci-dessous, qui porte la même clause.

---

### E1 (finding 4) — la troisième deixis reste cassée, et D4 interdit de la corriger
→ Traitée par SKILL-128 (2026-09-12).

**Ce que la gate a trouvé.** Dans `steps/escalades.md`, « les éléments dépendent de LA
SOURCE qui a déclenché cette étape (**§ ci-dessus**) » désigne l'énumération des trois
sources de déclenchement — restée dans le pointeur du skill par D3. Rien au-dessus de cette
ligne, dans le fichier de step, ne les énumère : seul le ⛔ de la **troisième** source s'y
trouve. Un orchestrateur déclenché par une disposition `E3` au registre suit le renvoi et
ne trouve que la mauvaise source, ou remonte dans le skill — l'aller-retour que la famille
O1 interdit (« un fichier chargé à la demande doit se suffire à lui-même »).

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Le corriger est une **troisième**
modification de texte, qu'aucun test ne force. Le ⛔ de D4 l'interdit en toutes lettres, et
le finding 1 de la même gate cite ce même ⛔ comme liant. Trancher, c'est décider d'amender
D4 — la décision de l'issue 1 de l'escalade ci-dessus.

**Issues possibles, non tranchées.** Les trois de l'escalade précédente s'appliquent
telles quelles : c'est la **même clause** qui bloque. S'y ajoute, propre à ce renvoi :
remplacer `§ ci-dessus` par le nom explicite de la section (geste d'une ligne), ou
rapatrier l'énumération des trois sources dans le fichier de step — ce qui la dupliquerait
avec le pointeur, et retirerait au skill la condition dont D3 fait « la seule raison d'être
du découpage ».

**Arbitrage du 2026-09-12 — nommer la section.** D4 étant amendé (escalade ci-dessus), la
correction n'est plus interdite. Retenue : remplacer `§ ci-dessus` par le titre explicite du
§ visé. Motif : cela supprime le **faux** sans dupliquer la condition dont dépend toute la
compression du ticket — un renvoi nommé se vérifie, un `ci-dessus` qui pointe ailleurs ne se
vérifie pas. ⚠️ Le renvoi reste **sortant** (le § visé vit dans le skill) : l'autonomie O1
n'est pas rétablie, elle est rendue **lisible** au lieu d'être fausse. C'est l'escalade
`E1 (finding 5)` ci-dessous qui porte la question de l'autonomie elle-même.

⛔ **Ce geste ne relève pas de cette passe de maturation** : il touche `steps/escalades.md`,
un fichier **livré**, et `/mature` n'a mandat que sur les corps de spec, les marqueurs
d'escalade et le triplet. Il est donc porté par **SKILL-128**, avec l'escalade suivante —
les deux rendent `steps/escalades.md` correct et gardé.

**Diagnostic de méthode : contrôle 3.** « Énumérer les branches et les régimes du mécanisme
touché. » ⚠️ Le corps déplacé porte **neuf** deixis relatives (constat :
`grep -n "ci-dessous\|ci-dessus\|ce bloc" steps/escalades.md`). D4 en a nommé **une**, et a
traité « la deixis » comme un cas unique. Deux des huit autres ont changé de vérité au
déplacement, et elles se sont révélées **à l'implémentation** — l'une par un test rouge,
l'autre par la gate. Les énumérer était le geste prescrit, et il aurait suffi. ⛔ Ce n'est
pas `aucun` : la méthode n'a pas de trou ici, elle n'a pas été appliquée sur ce point.

---

### E1 (finding 5) — `steps/escalades.md` ne peut pas être autonome, par construction
→ Traitée par SKILL-128 (2026-09-12).

**Ce que la gate a trouvé.** Les trois gardes par-fichier de la famille O1
(`__tests__/commands-shape-coherence.test.js`, boucle `for (const rel of [STEPS_CROSS,
STEPS_REVIEW_DEEP])`) reposent sur une **liste en dur de deux noms**. Le troisième fichier
de `steps/`, créé par ce ticket, y entre donc hors contrôle — et il n'y entre pas sans
dommage : il **échouerait** à l'assertion « est autonome — il ne renvoie pas au skill ».
Constat rejouable, fait par moi :

```bash
cd "$HOME/.claude" && node -e "const raw=require('fs').readFileSync('steps/escalades.md','utf8');console.log(/(dans|voir|cf\.?|revois|relis)\s+le skill/i.test(raw))"
```

→ `true`, sur la ligne « le bloc `<!-- APPEL:escalade -->`, **resté dans le skill** » — la
réécriture que D4 **impose**.

**Pourquoi ni l'implémenteur ni l'orchestrateur n'avaient autorité pour le corriger.** Ce
fichier n'est pas autonome **par construction** : D3 de SKILL-54 garde le bloc d'appel dans
le skill, et le pointeur doit dire où le bloc reste. L'ajouter à la boucle exige donc de
tailler une **exemption** dans une assertion existante — que le § Portée interdit en toutes
lettres (« ⛔ Aucune assertion ajoutée, retirée ni affaiblie »). Les deux clauses s'excluent,
et arbitrer entre elles est une décision de *quoi*.

⛔ **Ce n'est pas un E2.** La liste en dur est ancienne, mais c'est la **péremption** qui
est neuve : le troisième `steps/*.md` est créé par ce ticket, et le dépôt a déjà corrigé ce
patron deux fois ailleurs (SKILL-51 pour `EXPECTED_PROMPT_FILES`, SKILL-68 pour le garde-fou
de deixis, dont le commentaire dit qu'« un déplacement futur crée un `steps/*.md` DE PLUS,
qui doit tomber sous ce garde-fou **sans action** »).

**Issues possibles, non tranchées.**

1. **Dériver la liste du dossier** (`readdirSync`, comme le fait déjà le garde-fou de
   deixis) **et** assouplir l'assertion d'autonomie pour qu'elle tolère une mention d'un
   bloc d'appel resté dans le skill — deux gestes, dont un sur une assertion.
2. **Garder la liste en dur** et y ajouter le troisième nom avec une exemption nommée pour
   cette seule assertion — plus étroit, mais la liste reste à maintenir à la main, donc le
   quatrième fichier repassera dessous.
3. **Ne rien faire** : trois gardes ne couvrent pas le fichier neuf, et le prochain
   `steps/*.md` non plus.

**Arbitrage du 2026-09-12 — option 1, portée par SKILL-128.** Dériver la liste du dossier
(`readdirSync`, comme le garde de deixis le fait déjà) **et** assouplir l'assertion
d'autonomie pour qu'elle tolère la mention d'un bloc d'appel resté dans le skill. Motif :
c'est la **troisième** fois que la liste en dur coûte au dépôt (SKILL-51, SKILL-68, ici), et
l'assouplissement n'est pas un contournement mais une **correction** — un `steps/*.md` qui
cohabite avec un bloc d'appel resté dans le skill est le motif **normal** depuis SKILL-54
D3, pas une exception. L'option 2 laisse la liste à maintenir à la main, donc le quatrième
fichier repassera dessous ; l'option 3 laisse trois gardes aveugles, sans jamais un rouge.

⛔ Cet arbitrage produit du **travail** sur une gate partagée par trois assertions : il ne se
règle pas dans une passe de maturation. **SKILL-128** le porte, avec la correction du renvoi
sortant de l'escalade précédente.

**Diagnostic de méthode : contrôle 2.** « Dérouler l'effet de bord du geste prescrit : qu'est-ce
qui référence ce que j'insère ? » Le § Portée affirmait « la table est le point d'extension
prévu » — vrai de `SECTIONS_DEPLACEES`, faux des **trois autres** gardes du même fichier,
qui énumèrent `steps/` par une liste en dur. Ouvrir ce que l'insertion d'un troisième
fichier touche, et pas seulement la table qu'on étend, était le geste prescrit.
