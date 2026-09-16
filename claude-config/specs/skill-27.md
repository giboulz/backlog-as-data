---
id: SKILL-27
title: Compression du skill + plafond de non-regression de taille accroche a un test
type: ticket
status: shipped
priority: should
epic: prompt-hors-skill
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-08-20
---

# SKILL-27

## Problème

Trois défauts distincts, tous dans `commands/sdd-run-ticket.md`, tous rendus visibles
par SKILL-25 (qui a sorti les trois modes d'emploi du skill vers `prompts/*.md`).

### 1. De la prose explique des mécaniques qui ont quitté le skill

SKILL-13 et SKILL-14 ont déplacé toute la mécanique déterministe (résolution du
ticket, tranche du mode, dérivation du worktree, garde-fous) dans
`tools/sdd/preflight.mjs`. Le skill, lui, a gardé la **prose qui expliquait les
pièges de cette mécanique** — alors que l'orchestrateur ne fait plus que **lire un
champ du JSON**. Le piège documenté n'est plus atteignable par lui : il ne peut plus
être commis, seulement régressé **dans l'outil**, où c'est `sdd-preflight-coherence.test.js`
qui le tient, pas un paragraphe. Cette prose est payée à **chaque** invocation du
skill par tout orchestrateur, et elle allonge le document dans lequel les consignes
qui, elles, prescrivent un geste doivent rester trouvables.

### 2. L'énumération d'effort est périmée, et elle est sur le chemin d'exécution

C'est le seul des trois volets qui casse un lancement.

- **Étape 2** : `` `effort` ∈ {`none`, `think`, `think-hard`, `ultrathink`} `` —
  « une valeur hors de l'énuméré → **stopper** ».
- **Étape 6** : un tableau à quatre lignes `exec.effort` → palier → `subagent_type`,
  suivi de « un `effort` hors du tableau → **stopper** ».
- **`commands/backlog.md`:49** : `--effort <none\|think\|think-hard\|ultrathink>`,
  plus l'exemple des lignes 121/124 (`--effort think-hard`).

Or l'outil de backlog écrit le **vocabulaire officiel** depuis BLG-01 :
`EXEC_EFFORTS = ["low","medium","high","xhigh","max"]`, avec un `LEGACY_EFFORT_ALIASES`
qui **normalise à l'écriture** (`mature --effort think-hard` écrit `effort: high`).
Un ticket maturé aujourd'hui porte donc **toujours** une valeur officielle — et tombe
**hors des deux** énumérés du skill, qui prescrivent alors de stopper. `preflight.mjs`
ne valide rien (il recopie `model`/`effort`/`review` du frontmatter, cf. `:118-120`) :
la seule application de l'énuméré est cette prose.

⚠️ Ce défaut est resté vert parce que **F4** de `commands-shape-coherence.test.js`
compare `commands/backlog.md` et `commands/sdd-run-ticket.md` **entre eux** : deux
documents périmés du même périmé s'accordent parfaitement. C'est aussi pourquoi les
deux doivent être corrigés dans **le même commit**.

**Mesure, 2026-08-20**, sur les trois dépôts à backlog-as-data de la machine
(frontmatters `type: ticket` portant un `effort`) :

| Dépôt | ancien vocabulaire | vocabulaire officiel | ancien vocab **encore lançable** (`todo`/`wip`/`maturing`) |
|---|---|---|---|
| `claude-config` | 21 | 4 | **0** |
| `backlog-cli` | 0 | 2 | **0** |
| `whereismycard` | 139 | 84 | **0** |

Les 160 occurrences d'ancien vocabulaire vivent **toutes** sur des tickets
`merged`/`shipped`, que l'Étape 1.5 refuse déjà de relancer. Aucun ticket lançable
n'en porte, et aucun nouveau ne peut en porter (normalisation à l'écriture).

### 3. Rien n'empêche le fichier de regrossir

SKILL-25 a fait passer le skill de 1 708 lignes / 92 109 octets à 1 353 lignes /
71 924 octets (LF), en déplaçant ~35 994 octets dans `prompts/`. **Aucun test ne
mesure cette taille** : le fichier peut réabsorber tout ce qui vient d'en sortir sans
qu'une seule assertion ne bouge — y compris par recopie d'un mode d'emploi, que seule
la famille 6 de `impl-templates-coherence.test.js` attrape, et seulement sur cinq
ancres nommées.

## Décision

### Volet A — critère de retrait de la prose

Un passage **sort** quand il *explique une mécanique qui a quitté le skill* : il
décrit ce que fait un outil, ou pourquoi il le fait, alors que l'orchestrateur ne fait
que lire un champ de sa sortie. Le piège qu'il documente n'est plus **atteignable**
par le lecteur du skill.

Un passage **reste** dès qu'il tient l'une de ces trois propriétés — la longueur n'y
entre pas :

1. il prescrit un **geste** de l'orchestrateur (« lis », « stoppe », « ne force pas ») ;
2. il porte une **interdiction** (⛔) ou un garde-fou que rien d'autre ne tient ;
3. il est **épinglé par une assertion existante** (cf. § Tests, « ce qui doit survivre »).

⛔ La compression ne consiste **jamais** à déplacer de la prose du skill vers
`prompts/*.md` : ces trois fichiers appartiennent à SKILL-25 et SKILL-26 (table de
propriété de l'épic), SKILL-27 ne fait que les **mesurer**. Le plafond du volet C
verrouille ce déplacement mécaniquement.

**Liste FERMÉE des sept passages retirés** (une ligne = une assertion au § Tests) :

| # | Emplacement | Passage | Pourquoi il sort |
|---|---|---|---|
| P1 | Étape 1 | « Le tilde-piège, les backslashes doubles … en code, ils n'existent plus. » | Méta-résidu : décrit l'absence d'une prose déjà absente |
| P2 | Étape 3.5 | « ⚠️ Le `-C targetRoot` **interne à l'outil** n'est pas décoratif … » | Justifie une ligne de `preflight.mjs`, tenue par `sdd-preflight-coherence.test.js` (`checkSpecOnMain`). L'orchestrateur lit `guards.specOnMain`, un booléen : il ne peut pas se tromper de repo |
| P3 | Étape 4.5 | « Le chemin se **dérive**, il ne se configure pas … Le suffixe est l'ID en minuscules. » | Algorithme de dérivation **de l'outil**. L'orchestrateur lit `worktreePath` |
| P4 | Étape 1.1 | tout ce qui décrit *comment* l'outil scanne (« dérivée de la machine », le registre de repos, le rappel du `--repo` déjà écrit en § Arguments) | Même raison. La section est **réduite**, pas supprimée : son titre est référencé par § Arguments et par l'Étape 4 |
| P5 | Étape 6 | le tableau `exec.effort` → palier → `subagent_type`, son intro « via le shim ancien→officiel », le paragraphe « Ces agent-defs sont **générés** par … », la note « le palier `xhigh` … n'est **pas** atteignable » | Remplacé par la règle d'identité du volet B ; le reste décrit le générateur, surface **intouchable** (D7) qu'aucune consigne du skill ne vise |
| P6 | Étape 6.1 | la moitié explicative de « ⚠️ **Nuance transcription — ne pas sur-vendre le fix.** » | L'**impératif** (« reprends `<SHA_IMPL>` verbatim du champ JSON, jamais retapé ») reste ; les huit lignes qui expliquent ce que l'outil garantit ou non sortent |
| P7 | Étape 5.5 | dans le commentaire du bloc `bash`, l'explication du mode de défaillance et sa parenthèse méta (« … il serait mangé. ») | Le piège est tenu **mécaniquement** par F1 (« aucun dollar suivi d'un chiffre dans `commands/*.md` »). Le ⛔ et la justification de `sed` plutôt que `awk` restent |

### Volet B — vocabulaire d'effort officiel, et la table devient une identité

Les cinq paliers officiels **portent le même nom** que les cinq agent-defs générés
(`agents/sdd-impl-{low,medium,high,xhigh,max}.md`). Le tableau de correspondance perd
donc son objet : il devient la règle

> `subagent_type` = `sdd-impl-<effort>`

et `xhigh`, jusqu'ici inatteignable « par l'ancien vocab », devient un palier comme
les autres.

- **Étape 2** : `` `effort` ∈ {`low`, `medium`, `high`, `xhigh`, `max`} ``.
- **`commands/backlog.md`:49** : `--effort <low\|medium\|high\|xhigh\|max>` — la
  **source canonique** que F4 lit. Lignes 121/124 : l'exemple passe à un effort officiel.
- **Étape 6** : la règle d'identité remplace le tableau ; `effort` hors énuméré →
  **stopper**, inchangé.
- **Cas d'usage typique** (`:1282`) : `Effort : think-hard` → un effort officiel.

**Aucune tolérance à l'ancien vocabulaire**, et c'est mesuré, pas décrété : zéro
ticket lançable n'en porte (§ Problème), et `mature` ne peut plus en écrire. Une
valeur ancienne qui atteindrait l'Étape 2 est un frontmatter **édité à la main** —
exactement le cas que le stop existe pour attraper. Le message de stop gagne **une
phrase** qui nomme le geste de sortie (re-maturer par l'outil, qui écrit le
vocabulaire officiel) : un stop actionnable, pas un cul-de-sac.

⚠️ **Contrainte de forme, sous peine de rougir F4** : cette phrase d'aide **ne doit
pas** écrire l'ancien vocabulaire dans une notation `` `effort` ∈ {…} ``.
`extractEnumFromSetNotation` prend la **première** occurrence du motif ; une seconde
notation ferait comparer à `commands/backlog.md` un énuméré qui n'est pas celui qui
pilote. Une assertion dédiée verrouille l'unicité de cette notation (§ Tests, L1.3).

⛔ `tools/agent-defs/generate.mjs` et son `EFFORT_TO_TIER` ne sont **pas** touchés
(D7). Le shim ancien→officiel reste là où il sert — au **build** des agent-defs — et
ses tests (`effort-mapping-coherence.test.js`) restent verts sans modification. C'est
précisément l'arbitrage C2 de l'épic : une fonction de build n'est pas le runtime.

### Volet C — deux plafonds de non-régression, mesurés

Un nouveau fichier `__tests__/skill-size-ceiling-coherence.test.js` porte **deux constantes**,
déclarées dans le test (D3), chacune commentée avec sa date et son commit de mesure :

| Constante | Ce qu'elle borne |
|---|---|
| `PLAFOND_SKILL` | octets de `commands/sdd-run-ticket.md` |
| `PLAFOND_PROMPTS` | **somme** des octets de tous les `prompts/*.md`, listés par lecture du dossier |

Quatre décisions de mesure :

1. **Octets, pas lignes.** Le coût réel est en tokens, dont l'octet est le proxy le
   plus proche ; le nombre de lignes se truque en reformatant.
2. **Contenu normalisé CRLF → LF avant mesure.** `commands/sdd-run-ticket.md` est
   `i/lf w/crlf` dans ce dépôt (`core.autocrlf=true`) : mesuré brut, il pèse 1 353
   octets de plus dans le working tree que dans l'index. Le verrou `.gitattributes`
   posé par SKILL-25 (`prompts/*.md text eol=lf`) protège **l'autre** moitié et ne
   dispense pas de celle-ci — son propre commentaire le dit.
3. **Lecture du dossier, pas liste nommée**, pour `prompts/` : `prompts/aggregator.md`
   (SKILL-26) est couvert sans action, comme le `.gitattributes` l'est déjà.
4. **Le chiffre se mesure APRÈS la compression**, jamais avant (D9). La spec ne fixe
   **aucune** cible de taille : elle fixe le mécanisme.

`PLAFOND_PROMPTS` est posé à la valeur du jour (SKILL-27 ne touche pas `prompts/`) :
il verrouille du même coup l'interdiction de déplacer la prose du skill vers ces
fichiers.

**Comment le plafond obtient son rouge.** Un plafond n'a pas de « rouge d'avant »
légitime : son chiffre n'existe pas avant la compression. L'étape 2 du SDD est tenue
par les assertions de **retrait** (L1.5), qui rougissent toutes tant que la prose est
là. S'y ajoute une assertion **de livraison**, `PLAFOND_SKILL < TAILLE_AVANT_SKILL`,
où `TAILLE_AVANT_SKILL = 71924` est la mesure du 2026-08-20 au commit `996606e` : elle
rougit tant que le fichier n'a pas maigri, et elle prouve que la compression a
réellement eu lieu. Un ticket ultérieur qui fait **légitimement** regrossir le fichier
au-delà de cette valeur retire **cette assertion-là** dans son propre commit (D8) et
garde le plafond.

**Qui rehausse le plafond ensuite.** SKILL-26, SKILL-28 et SKILL-31 écrivent tous dans
ce skill ; SKILL-26 ajoute un `prompts/aggregator.md`. Chacun **contredira** le
plafond et devra le re-mesurer dans son propre commit — c'est le comportement voulu
(D8), et c'est la raison du fichier de test **dédié** : rehausser un plafond doit être
une édition d'une ligne, visible dans le diff, pas une chirurgie dans un fichier de
1 600 lignes.

## Portée

Fichiers modifiés :

- `commands/sdd-run-ticket.md` — volets A, B (propriété SKILL-27 par la table de l'épic).
- `commands/backlog.md` — volet B seulement : ligne 49 (source canonique de F4) et
  l'exemple 121/124. L'épic nomme ce fichier dans son § Hors-scope comme la seconde
  moitié de la correction documentaire de SKILL-27.
- `__tests__/commands-shape-coherence.test.js` — famille `L1 (SKILL-27)` ajoutée
  (propriété SKILL-27). Le commentaire d'en-tête de F4, qui cite l'ancien vocabulaire
  comme état des lieux de SKILL-04, gagne une note « BLG-01 a changé ce vocabulaire » —
  on **complète** l'historique, on ne le réécrit pas.
- `__tests__/skill-size-ceiling-coherence.test.js` — **nouveau** (volet C).

Fichiers **non** modifiés, et pourquoi :

- `prompts/*.md` — propriété SKILL-25/26. Mesurés, jamais édités.
- `tools/agent-defs/generate.mjs`, `agents/*.md`, `tools/sdd/preflight.mjs`,
  `tools/review-log/` — D7.
- `__tests__/effort-mapping-coherence.test.js` — le shim de build est inchangé, ses tests aussi.
  Les deux `not.toContain('## Discipline SDD')` (D1) restent vraies sans y toucher.
- `__tests__/sdd-reviewer-wiring-coherence.test.js` (co-possédé avec SKILL-25) — aucune de ses
  ancres n'est dans la liste des sept retraits.
- `__tests__/helpers/prompt-blocks.js` — la convention « paragraphe Substitutions »
  n'est **pas** assouplie par ce ticket, donc la troisième copie (`findDeclared` dans
  `commands-shape-coherence.test.js`) reste telle quelle. Le renvoi laissé par SKILL-25
  est constaté et sans objet ici.

## Hors-scope

- **La migration des frontmatters** portant l'ancien vocabulaire (160 occurrences
  mesurées, toutes sur des tickets `merged`/`shipped`). Réécrire de la donnée est un
  autre geste, dans `backlog-cli` — § Hors-scope de l'épic.
- **Le `--model` et sa valeur `haiku`**, périmés de la même façon dans
  `commands/backlog.md`:49 et à l'Étape 2 : `mature` **refuse** `haiku` (message dédié
  dans `cmdMature`), mais le schéma reste **tolérant en lecture**
  (`READ_TOLERANT_MODELS`) pour que les tickets historiques restent lisibles. Corriger
  la ligne d'usage sans corriger l'énuméré du skill fait rougir F4 ; corriger les deux
  ferait **stopper** le skill sur un ticket historique `model: haiku`. Écriture et
  lecture divergent réellement : c'est une décision de conception, pas une coquille, et
  elle mérite son ticket. À proposer à l'utilisateur, pas à trancher ici.
- **Le `CLAUDE.md` global** (`effort ≥ think-hard ⇒ opus`, `effort ∈ {none, think}`),
  même défaut d'énumération. L'épic ferme explicitement la liste des documents que
  SKILL-27 corrige à deux : l'Étape 2 et `commands/backlog.md`. Ce document-là est
  éditorial, hors du chemin d'exécution (l'outil normalise ce qu'on lui donne), payé
  par tous les projets, et couvert par aucun test de ce dépôt.
- **Toute cible de taille.** D9 : le plafond est un constat, pas un objectif. Aucun
  pourcentage de réduction n'est promis ni exigé.
- Le § « Cas d'usage typique » et le § « Note sur les agents parallèles » : ce sont des
  **illustrations**, pas de la prose explicative de mécanique. Ils ne relèvent pas du
  critère du volet A (seule leur ligne `Effort :` change, au titre du volet B).

## Tests

Toutes les listes de contrôle sont **déclarées dans le test**, jamais lues du fichier
qu'elles contrôlent (D3). Chaque assertion porte en commentaire la mutation qui doit la
faire rougir. Le rapport final liste les mutations réellement appliquées, leur rouge
constaté et le retour au vert.

### `__tests__/commands-shape-coherence.test.js` — famille `L1 (SKILL-27)` (ajoutée)

Constante déclarée en tête de famille :
`EFFORTS_OFFICIELS = ['low','medium','high','xhigh','max']` — écrite **en dur**,
jamais importée de `tools/` ni extraite d'un `commands/*.md`.

**L1.1 — l'Étape 2 énumère le vocabulaire officiel**

- `extractEnumFromSetNotation(sddRaw,'effort')` égale `EFFORTS_OFFICIELS`, **dans cet
  ordre**.
  *Mutation : remettre `none, think, think-hard, ultrathink` → rouge.*
- Le fichier ne contient plus l'en-tête de colonne `palier officiel`.
  *Mutation : recoller le tableau de correspondance → rouge.*
- Le fichier ne contient plus `atteignable par l'ancien vocab d'effort`.
  *Mutation : réaffirmer que `xhigh` est hors d'atteinte → rouge.*

**L1.2 — l'Étape 6 porte la règle d'identité, plus un tableau**

- La section Étape 6 (du titre `## Étape 6 ` au titre suivant) contient
  `sdd-impl-<effort>`.
  *Mutation : revenir à `sdd-impl-<palier>` sans dire d'où vient le palier → rouge.*
- Elle ne contient plus `via le shim`, ni `hors du tableau`, ni
  `la 3ᵉ colonne de ce tableau`.
  *Mutation : réintroduire le shim sur le chemin d'exécution → rouge.*
- Elle prescrit toujours de **stopper** sur un `effort` hors énuméré (le mot `stopper`
  est présent dans la section).
  *Mutation : retirer le stop → rouge. La correction de l'énuméré ne doit pas emporter
  le garde-fou.*

**L1.3 — une seule notation `effort ∈ {…}` dans le fichier**

- Le nombre d'occurrences du motif `` `effort` ∈ { `` vaut exactement **1**.
  *Mutation : ajouter une seconde notation (par exemple pour citer l'ancien
  vocabulaire dans la phrase d'aide) → rouge. Sans elle, F4 comparerait
  `commands/backlog.md` à un énuméré qui ne pilote rien.*

**L1.4 — `commands/backlog.md` : l'exemple suit sa propre ligne d'usage**

- La valeur `--effort <v>` de la ligne d'exemple appartient à `EFFORTS_OFFICIELS`.
  *Mutation : laisser `--effort think-hard` dans l'exemple → rouge.*
- Le fichier ne contient plus la chaîne `think-hard`.
  *Mutation : oublier la ligne 121 (« en opus think-hard », l'énoncé utilisateur de
  l'exemple) → rouge. La ligne d'usage seule ne suffit pas : F4 ne lit qu'elle.*

**L1.5 — les sept passages sont partis** — un `it` par passage, chacun une absence de
sous-chaîne sur `commands/sdd-run-ticket.md` normalisé. Ancres (vérifiées présentes
avant travaux, chacune tenant sur **une seule ligne** du fichier) :

| # | Ancre |
|---|---|
| P1 | `Le tilde-piège` |
| P2 | `n'est pas décoratif` |
| P3 | `Le suffixe est l'ID en minuscules.` |
| P4 | `dérivée de la machine` |
| P5 | `palier officiel` *(déjà L1.1)* + `Ces agent-defs sont **générés**` |
| P6 | `ne pas sur-vendre le fix` |
| P7 | `il serait mangé` |

*Mutation, pour chacune : recoller le paragraphe retiré → rouge.*

**L1.6 — ce qui doit SURVIVRE au retrait** (une compression trop zélée doit rougir)

- **Intégrité des renvois internes** : toute référence `Étape N` / `Étapes N à M`
  citée dans le fichier correspond à un titre `## Étape N` existant — les **deux**
  bornes d'une plage sont résolues. *Invariant vérifié vrai avant travaux (23 titres,
  23 références, zéro orpheline). Mutation : supprimer une section encore référencée
  (typiquement l'Étape 1.1, citée par § Arguments et par l'Étape 4) → rouge.*
- L'Étape 1.1 garde son titre et ses deux faits opératoires : la bascule automatique
  en `cross-repo` **confirmée par le récap de l'Étape 5**, et « relaie le message et
  stoppe » quand le ticket est introuvable. *Mutation : réduire la section à son titre
  → rouge.*
- L'Étape 3.5 garde `guards.specOnMain` et ses deux branches (`true` → continuer,
  `false` → stopper). *Mutation : emporter le geste avec sa justification → rouge.*
- L'Étape 4.5 garde ses deux assertions de garde-fou, `guards.worktreeUnderTarget` et
  `guards.worktreePathFree`. *Même mutation, même raison.*

  ⚠️ **Amendée par [[SKILL-106]]** — le titre d'`it` cité par la puce ci-dessus a
  été renommé depuis : SKILL-106 y a ajouté une troisième assertion de garde-fou
  (`guards.branchFree`), et le titre porte désormais **trois** assertions de
  garde-fou, pas deux. Voir `specs/skill-106.md` § Tests, sous-section
  `__tests__/commands-shape-coherence.test.js`, pour le détail du renommage.
  La puce ci-dessus n'est pas réécrite : le compte qu'elle donne
  reste exact (l'Étape 4.5 garde toujours ses deux assertions d'origine), seule
  la citation littérale du titre est périmée.

- L'Étape 6.1 garde l'impératif : un paragraphe réunit `<SHA_IMPL>` et `verbatim`.
  *Mutation : retirer le paragraphe entier au lieu de sa moitié explicative → rouge.*
- L'Étape 5.5 garde le ⛔ de son commentaire `bash` et le mot `sed`.
  *Mutation : vider le commentaire → rouge.*

### `__tests__/skill-size-ceiling-coherence.test.js` (nouveau)

Constantes déclarées dans le fichier, chacune avec la date et le commit de mesure :
`PLAFOND_SKILL`, `PLAFOND_PROMPTS`, `TAILLE_AVANT_SKILL = 71924` (2026-08-20, `996606e`).

**S1 — la mesure elle-même est normalisée**

- La fonction de mesure rend la **même** valeur pour `"a\r\nb\r\n"` et `"a\nb\n"`.
  *Mutation : retirer la normalisation CRLF → LF → rouge. Sans elle, le plafond bouge
  de ±1 353 octets selon `core.autocrlf`, sans qu'un mot ait changé.*
- La mesure est en **octets UTF-8** (`Buffer.byteLength`), pas en unités de code :
  `mesure('⛔')` vaut 3, pas 1. *Mutation : passer à `.length` → rouge.*

**S2 — plafond du skill**

- `octets(commands/sdd-run-ticket.md) <= PLAFOND_SKILL`.
  *Mutation : ajouter un paragraphe au skill → rouge. À exécuter réellement et à
  rapporter : c'est le seul rouge que ce plafond puisse produire.*

**S3 — plafond de `prompts/`**

- La somme des octets de **tous** les `.md` de `prompts/`, listés par lecture du
  dossier, est `<= PLAFOND_PROMPTS`.
  *Mutation : déposer un `prompts/*.md` supplémentaire, ou déplacer un paragraphe du
  skill vers un mode d'emploi → rouge.*
- La liste des fichiers mesurés vient du **dossier**, pas d'un tableau de noms :
  assertion que la liste mesurée contient exactement les `.md` réellement présents
  dans `prompts/`. *Mutation : figer la liste à trois noms → un quatrième mode
  d'emploi entrerait en silence, hors plafond.*

**S4 — assertion de livraison (SKILL-27), retirable par le ticket qui fait
légitimement regrossir le fichier (D8)**

- `PLAFOND_SKILL < TAILLE_AVANT_SKILL`.
  *Rouge tant que la compression n'a pas eu lieu : c'est l'étape 2 du SDD pour le
  volet C.*

### Non-régression, sans modification

Ces suites doivent rester vertes **sans être touchées** — leur rouge signalerait une
compression qui a mordu sur un invariant d'un autre ticket :

- `impl-templates-coherence.test.js` — en particulier la famille 6 (aucun corps de
  mode d'emploi recopié dans le skill) et la famille 7 (prompts d'appel ≤ 25 lignes).
- `sdd-reviewer-wiring-coherence.test.js` — 7 ancres, dont `not.toContain('general-purpose')`
  sur **tout** le fichier.
- `review-log-wiring-coherence.test.js` — exige `Étapes 6.2 à 6.8` et `Étapes 6.1 à 6.8`, et
  **interdit** `Étapes 6.2 à 6.7` / `Étapes 6.1 à 6.7` partout dans le fichier :
  ⚠️ comprimer une plage d'étapes fait rougir ici.
- `commands-shape-coherence.test.js` familles F0 à F4, R1, D2, G1, H1, I1, J1, K1 —
  F4 valide la cohérence des trois vocabulaires **après** correction ; K1 (SKILL-32)
  épingle plusieurs phrases de l'Étape 1.2 et de l'Étape 6.7, hors liste de retrait.
- `effort-mapping-coherence.test.js`, `agent-defs-coherence.test.js`, `sdd-preflight-coherence.test.js`,
  `review-log-write-coherence.test.js`, `review-log-baseline-coherence.test.js`.

## Vérification

1. `npx vitest run` depuis la racine du worktree : **565 tests verts avant travaux**
   (constaté 2026-08-20 au commit `996606e`), et la suite **entière** verte au commit
   final — le `main` de `claude-config` est un checkout live, un `npm test` rouge y
   est une panne (D8).
   ⚠️ Les worktrees de `claude-config` vivent **hors** de son arborescence et
   `node_modules/` y est gitignoré : `npm install` y est un préalable explicite.
2. Mutations-témoins : appliquer, constater le rouge, revenir au vert, **rapporter**.
   Au minimum une par famille L1.1 à L1.6 et S1 à S4 — dont, obligatoirement, celle de
   S2 (ajouter un paragraphe au skill), seule preuve que le plafond mord.
3. Re-mesurer et **rapporter** dans le rapport final : octets et lignes de
   `commands/sdd-run-ticket.md` et de `prompts/` avant et après, et les deux plafonds
   retenus.

## Escalades (D10)

Remontées par la gate de revue (dosage `deep`, 3 relecteurs), arbitrées par
l'utilisateur le 2026-08-20.

⚠️ **Geste tardif.** D10 veut ces lignes écrites dans le worktree, après la fermeture
de la gate et **avant** le `/send`. Elles ont été ajoutées après l'intégration : le
manquement est celui de l'orchestrateur de ce cycle, pas une tolérance de la règle.

### E1-a — la règle de cohérence du triplet, dans le `CLAUDE.md` global
→ Traitée par SKILL-37 (2026-08-24).

**Finding.** La spec classe le `CLAUDE.md` global en Hors-scope au motif qu'il est
« hors du chemin d'exécution ». Or `commands/backlog.md:78-80` — dans le fichier même
que ce ticket édite — y **route** l'agent de maturation pour la règle de cohérence du
triplet, laquelle est écrite `effort ≥ think-hard ⇒ opus` / `effort ∈ {none, think} ⇒
sonnet`. Après ce commit, **aucune** des cinq valeurs que la ligne 49 autorise n'est
nommée par la règle qu'elle fait appliquer : un `max` n'est mappable par rien, la
cohérence `effort ⇒ model` ne se déclenche plus, et un `sonnet` posé sur un `max` ne
rencontre aucun garde-fou. Avant ce commit les trois documents étaient périmés
**ensemble** et la règle s'appliquait ; c'est ce ticket qui a ouvert l'écart.

**Arbitrage : objection juste, retenue — mais la correction n'est pas éditoriale.**
La section mélange deux moitiés de nature différente :

| Moitié | Contenu | Nature |
|---|---|---|
| les **déclencheurs** (cas 1/2/3) | cas → `sonnet` \| `opus` | jugement, non automatisable, ne nomme aucun effort |
| la **règle de cohérence** | effort → model | mécanique, seule à nommer un vocabulaire d'effort |

Seule la seconde a pourri, et c'est précisément celle qui n'a rien à faire dans de la
prose. Elle **déménage dans l'outil** : `mature` valide aujourd'hui chaque membre du
triplet séparément, jamais leur **combinaison** — un `--model sonnet --effort max`
passe sans un mot. Il refusera, avec un override explicite pour l'écart que le
`CLAUDE.md` demandait déjà de « justifier ». Refus plutôt qu'avertissement : un
warning sur stderr, dans un pipeline d'agent, personne ne le lit. Le texte qui reste
ne nommera plus aucune valeur d'effort, donc ne pourra plus se périmer.

**Suite** : **BLG-06** (`backlog-cli` — la validation) puis **SKILL-37**
(`claude-config` — le retrait de la règle du `CLAUDE.md`), dans cet ordre : on ne
retire pas un garde-fou avant d'avoir posé son remplaçant.

### E1-b — le message de stop de l'Étape 2 accuse à tort
→ Traitée par SKILL-33 (2026-08-24).

**Finding.** La phrase que ce ticket impose — « une valeur ancienne qui atteindrait
l'Étape 2 est un frontmatter **édité à la main** » — est fausse sur un checkout
propre : le ticket aura été maturé de bonne foi par le bundle **commité**, qui ne sait
écrire que l'ancien vocabulaire.

**Arbitrage : classée sans suite, conditionnée à SKILL-33.** La phrase n'est fausse
que parce que le bundle commité est périmé. SKILL-33 (committer la sortie du
`self-update`) la rend vraie : le seul moyen d'obtenir un `effort: think-hard` sera
alors de l'écrire à la main. Corriger la phrase maintenant documenterait durablement
un état transitoire.
