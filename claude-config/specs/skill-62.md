---
id: SKILL-62
title: send Etape 0 : detecte par glob de fichiers, execute par filtre de nom — un depot qui exclut son coherence.test se fait faussement stopper
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-24
---

# SKILL-62

## Symptôme

Constaté le 2026-08-24, à l'intégration de BLG-06 (`backlog-cli`). L'Étape 0 de
`commands/send.md` sort en **1** et sa règle stricte prescrit alors de stopper
(« Exit code non-zéro à n'importe quelle étape → stopper, expliquer, ne pas
continuer ») :

```
$ npm test -- coherence
filter:  coherence
exclude: **/node_modules/**, **/dist-backlog/**, **/__tests__/backlog/coherence.test.ts
No test files found, exiting with code 1
```

Ce n'est **pas** un garde-fou rouge : c'est une **sélection vide**. Aucun invariant
n'a été violé — aucun n'a été évalué. Or les deux sortent en 1, et `/send` ne les
distingue pas.

## Cause racine

L'Étape 0 **détecte** et **exécute** par deux mécanismes différents, et le skill le
dit lui-même sans en tirer la conséquence :

| | Mécanisme | Texte de `send.md` |
|---|---|---|
| Détection | **glob de fichiers** `__tests__/**/*-coherence.test.{js,ts}` | « la **détection** — un glob de fichiers » |
| Exécution | **filtre vitest par nom** | « l'**exécution** — un filtre vitest distinct, par nom » |

Les deux peuvent diverger, et divergent dès qu'un dépôt **exclut** un tel fichier de
son run. Le glob voit le fichier sur le disque et conclut « il y a des garde-fous à
jouer » ; vitest applique l'`exclude` de sa config et n'en trouve aucun.

**Le cas réel, et il est délibéré.** `backlog-cli/vitest.config.ts` exclut
`**/__tests__/backlog/coherence.test.ts` **depuis son tout premier commit**
(`eb9831b`, extraction step 1), avec son motif écrit :

> `coherence.test.ts` n'est PAS un test unitaire du CLI : il asserte des invariants
> sur les **DONNÉES** d'un repo hôte — il lit `process.cwd()/specs` et
> `process.cwd()/backlog.json` (le backlog de whereismycard). […] Il reste versionné
> verbatim, mais exclu du run par défaut.

Le fichier est donc **présent et volontairement non exécutable ici**. Ce n'est pas une
erreur de config à réparer : c'est un artefact copié, propriété du projet consommateur.

⚠️ **Le faux positif est structurel, pas accidentel** : il se déclenche à **chaque**
`/send` de ce dépôt, et de tout dépôt qui exclurait un `*-coherence.test.*`. Les 4
`/send` antérieurs de `backlog-cli` (BLG-01, BLG-02, BLG-07 et le `ship` associé) ont
donc tous rencontré cette sortie — sans que rien ne le trace, ce qui veut dire qu'ils
ont soit franchi la règle sans le dire, soit ne l'ont pas vue.

⚠️ **L'Étape 3.5 a exactement le même défaut** (même détection, même exécution,
même règle d'arrêt) : la corriger d'un côté seulement laisserait la moitié du trou.

## Décision

### D1 — Trois issues, pas deux

L'Étape 0 et l'Étape 3.5 tranchaient sur un booléen (`exit == 0` ?). Le réel a **trois**
issues, et le skill doit les nommer :

| Issue | Constat | Conduite |
|---|---|---|
| **Verte** | ≥ 1 fichier joué, aucun échec | continuer, sans rien afficher |
| **Sélection vide** | 0 fichier joué | **ne pas stopper** — tracer (D3), continuer |
| **Rouge** | ≥ 1 fichier joué, ≥ 1 échec | stopper (inchangé) |

Le fondement, à écrire dans le skill : *aucun invariant évalué* n'est pas *un invariant
violé*. Un garde-fou qui n'a pas tourné ne dit rien — ni oui ni non — et une sélection
vide ne devient jamais une preuve d'incohérence.

### D2 — La mécanique : `--passWithNoTests`

Les deux commandes deviennent :

```bash
npm test -- coherence --passWithNoTests
```

C'est le runner lui-même qui sépare alors les deux sorties, et il l'écrit noir sur
blanc. Vérifié sur pièce le 2026-08-24, aux deux bouts :

- `backlog-cli` (sélection vide) → `No test files found, exiting with code 0`, **exit 0**.
- `claude-config` (sélection non vide) → `Test Files 4 passed (4)` / `Tests 365 passed
  (365)`, **exit 0** — le drapeau ne change rien quand des fichiers sont sélectionnés,
  et ne masque donc aucun échec réel.

Portable au-delà de vitest : `--passWithNoTests` est le nom du drapeau chez vitest
**et** chez jest.

⚠️ **Ce que ce drapeau ne fait pas** : il ne réconcilie pas la détection et l'exécution
(elles restent deux mécanismes, cf. § Cause racine) — il rend la divergence **non
fatale** et **observable**. C'est délibéré : aligner le glob sur l'`exclude` du runner
supposerait de lire la config de chaque runner, ce que `/send` ne peut pas faire
portablement (§ Hors-scope).

### D3 — La sélection vide se dit, elle ne se tait pas

Le reproche du § Cause racine n'est pas seulement le faux arrêt : c'est que **rien ne
l'a tracé**. Passer silencieusement remplacerait un faux positif par un angle mort.

Sur l'issue « sélection vide », le skill affiche donc **une ligne**, et cette ligne
porte trois choses :

1. que les garde-fous structurels **n'ont pas été évalués** ;
2. **quels fichiers** le glob a vus sur le disque sans qu'ils soient joués ;
3. la cause probable — **exclus par la config du runner du projet**, ce qui peut être
   parfaitement délibéré (le cas `backlog-cli`).

Puis `/send` **continue**. Cette ligne est un constat, pas une demande de confirmation :
`/send` ne s'interrompt pas pour attendre l'utilisateur.

### D4 — Les deux sites sont corrigés dans le même commit

Étape 0 et Étape 3.5 reçoivent la **même** commande et le **même** contrat à trois
issues. Le § Cause racine le pose déjà comme une condition de la correction : n'en
traiter qu'un laisserait le trou ouvert sur l'autre.

La justification propre à l'Étape 3.5 (le rebase peut *introduire* une incohérence) est
inchangée et reste écrite : D1 ne touche pas à la raison d'être de l'étape, seulement à
la lecture de son code de sortie.

### D5 — La règle stricte de fin de fichier reste vraie

`commands/send.md` se clôt sur « Exit code non-zéro à n'importe quelle étape → stopper,
expliquer, ne pas continuer ». D2 rend cette phrase **exacte** au lieu de la contredire :
avec `--passWithNoTests`, la sélection vide ne sort plus en non-zéro. Aucune exception
n'est donc à ajouter à cette règle — et il ne faut **pas** en ajouter une, qui
affaiblirait la règle pour tous les autres sites.

## Portée

⚠️ Les chemins de test cités dans cette section ont été renommés depuis (SKILL-65) —
voir le bandeau au § Tests.

**Un seul fichier édité** : `commands/send.md` — § Étape 0 (« Exécution des coherence
tests ») et § Étape 3.5.

Fichier de test **nouveau** : `__tests__/send-empty-selection.test.js` (§ Tests).

Rien d'autre. En particulier :

- `commands/deploy.md`, `commands/deploywithchangelog.md` et `commands/fastship.md`
  lancent `npm test` **sans filtre** : pas de sélection, donc pas de sélection vide.
  Vérifié — aucun autre skill ne prescrit un `npm test` filtré.
- Le préflight environnement de l'Étape 0 (`require.resolve('vitest')` → `npm install`)
  est un dispositif **distinct** et reste tel quel : il traite un runner *absent*, pas
  une sélection *vide*.
- Aucun plafond de taille ne couvre `commands/send.md`
  (`__tests__/skill-size-ceiling.test.js` ne borne que `commands/sdd-run-ticket.md` et
  `prompts/`) : rien à re-mesurer.

## Hors-scope

- **Réconcilier détection et exécution** (faire que le glob respecte l'`exclude` du
  runner). Supposerait de lire et d'interpréter la config de chaque runner depuis un
  skill markdown ; D2 rend la divergence inoffensive, ce qui suffit au symptôme
  constaté. Si un jour un dépôt a besoin de savoir *lesquels* de ses garde-fous
  tournent vraiment, c'est un ticket à part.
- **Changer la config de `backlog-cli`.** L'exclusion y est délibérée et motivée par
  écrit ; ce ticket corrige `/send`, pas le dépôt qui l'a révélé.
- **Traiter le cas « le runner ne connaît pas `--passWithNoTests` ».** Il sortirait en
  non-zéro sur une option inconnue → arrêt, avec la sortie du runner affichée : bruyant,
  mais sûr et immédiatement diagnostiquable. Aucun dépôt en usage n'est dans ce cas
  (tous sont sous vitest).
- **Rejouer a posteriori les garde-fous des 4 `/send` antérieurs de `backlog-cli`.**
  Le § Cause racine les mentionne comme preuve que le défaut est structurel, pas comme
  une dette à rattraper.

## Tests

> ⚠️ **Superseté par SKILL-65** (`specs/skill-65.md` § D1) : l'interdiction du mot
> `coherence` dans le nom du fichier, ci-dessous, n'a plus cours. Deux des noms
> cités dans cette spec ont été renommés par SKILL-65 :
> `send-empty-selection.test.js` en `send-empty-selection-coherence.test.js`, et
> (§ Portée) `skill-size-ceiling.test.js` en `skill-size-ceiling-coherence.test.js`.

Fichier **nouveau** `__tests__/send-empty-selection.test.js`, tests de forme sur
`commands/send.md`, dans le style de la maison : helpers **partagés**
`readNormalized`/`extractSection` de `__tests__/helpers/prompt-blocks.js` (jamais une
découpe recopiée — specs/skill-43.md), extraction **scopée à la section** par ancre
littérale (pas de `.*` en mode `s` reliant deux ancres éloignées), texte **aplati**
(`\s+` → un espace) avant assertion — `send.md` est dur-wrappé et une phrase-clé y est
coupée par un retour à la ligne.

⚠️ Le nom du fichier **ne doit pas** contenir `coherence` : il serait alors happé par le
filtre `npm test -- coherence` que ce ticket même modifie, ce qui mêlerait le contrôle
et son objet.

**T1 — la commande porte le drapeau, aux deux sites.** Pour chacune des sections
`## Étape 0` et `## Étape 3.5` : le corps contient
`npm test -- coherence --passWithNoTests`. *Mutation-témoin :* retirer le drapeau d'**un
seul** des deux sites → rouge (c'est exactement la moitié de trou que D4 interdit).

**T2 — la sélection vide n'arrête plus.** Chacune des deux sections nomme l'issue
« sélection vide » et la conduite associée (**continuer**), distinctement de l'issue
rouge. *Mutation-témoin :* réintroduire, dans l'une des deux, une règle d'arrêt
booléenne (« si l'exit code est non-zéro : stopper » comme **seule** lecture du
résultat, sans le cas de la sélection vide) → rouge.

**T3 — l'issue rouge stoppe toujours.** Chacune des deux sections continue de prescrire
l'arrêt quand des tests **échouent**. *Mutation-témoin :* remplacer l'arrêt par une
poursuite → rouge. Ce test garde D2 d'un excès de zèle : `--passWithNoTests` ne doit
jamais devenir « ne jamais stopper ».

**T4 — la ligne de trace (D3) est prescrite, avec ses trois éléments.** L'Étape 0
prescrit d'afficher, sur sélection vide, une ligne qui (a) dit que les garde-fous n'ont
pas été évalués, (b) nomme les fichiers vus par le glob et non joués, (c) attribue la
cause à l'exclusion par la config du runner. *Mutation-témoin :* remplacer la trace par
un saut silencieux (« étape sautée silencieusement ») → rouge.

**T5 — le fondement est écrit, pas seulement la règle.** L'Étape 0 énonce que *ne rien
avoir évalué n'est pas avoir constaté une violation*. *Mutation-témoin :* supprimer
cette phrase en gardant la règle → rouge. Sans elle, un futur éditeur relit la tolérance
comme un relâchement et la retire.

**T6 — la règle stricte de fin de fichier n'est pas amendée (D5).** La clause finale
« Exit code non-zéro à n'importe quelle étape → stopper » est toujours présente **sans**
exception introduite pour les coherence tests. *Mutation-témoin :* y ajouter « sauf
sélection vide » → rouge.

**Non testé, et volontairement** : le comportement runtime de `--passWithNoTests`. Il
appartient à vitest, pas à ce dépôt ; il est constaté au § Vérification, pas asserté.

## Vérification

1. `npm test` **complet** dans `claude-config` — vert, y compris
   `commands-shape-coherence.test.js` (239 tests portant sur `commands/`, dont la
   famille G1 sur `send.md`), qu'il ne faut pas casser au passage.
2. Chaque mutation-témoin de T1..T6 rejouée à la main : appliquée → rouge, annulée →
   vert. Une assertion qui reste verte sous sa mutation ne garde rien.
3. Constat sur pièce des deux issues (relevé, pas asserté) :
   - depuis `backlog-cli` : `npm test -- coherence --passWithNoTests` → `No test files
     found, exiting with code 0`, exit **0** ;
   - depuis `claude-config` : la même commande → 4 fichiers, 365 tests, exit **0**.
4. Relecture des deux sections éditées côte à côte : elles doivent porter le **même**
   contrat à trois issues. C'est le point que D4 protège, et que seul un œil attrape si
   la rédaction diverge sans que les ancres de T1..T3 bougent.

## Escalades (D10)

⚠️ Les chemins de test cités ci-dessous ont été renommés depuis (SKILL-65) —
voir le bandeau au § Tests.

> Ancien chemin cité ci-dessous, renommé par SKILL-10 (bandeau ajouté par SKILL-89) :
> `commands-shape.test.js` en `__tests__/commands-shape-coherence.test.js`.

### E1 (finding 2) — la contrainte de nommage du § Tests rend le garde-fou inexécutable dans le pipeline de ce dépôt
→ Traitée par SKILL-65 (2026-08-25).

**Ce que la gate a trouvé.** Le § Tests de cette spec prescrit : « Le nom du
fichier **ne doit pas** contenir `coherence` : il serait alors happé par le filtre
`npm test -- coherence` que ce ticket même modifie, ce qui mêlerait le contrôle et
son objet. » L'implémenteur a suivi cette prescription
(`__tests__/send-empty-selection.test.js`). Conséquence relevée par la revue :
**aucun exécutant du pipeline de livraison de `claude-config` ne joue ce fichier**.
Le `.claude/deploy.md` du dépôt déclare `## Deploy: push` — l'Étape 4.6 de `/send`
pose `shipped` et pousse `origin/main`, sans `/deploy` derrière, donc sans
`npm test` complet ; et les Règles strictes de `/send` lui interdisent de lancer
autre chose que le filtre `coherence`. Une régression sur T1..T6 franchirait donc
la livraison sans qu'aucune assertion ne tourne.

**Ce qui le rend vrai.** Le précédent inverse est dans le dépôt et documenté :
`specs/skill-10.md` § D1 a **renommé** `commands-shape.test.js` en
`commands-shape-coherence.test.js` exactement pour cette raison. Ce fichier
asserte sur `commands/send.md` (famille G1) **et** est sélectionné par
`npm test -- coherence`, sans effet indésirable observé depuis. La crainte de
« mêler le contrôle et son objet » que porte le § Tests s'appliquerait donc
identiquement à lui — or elle n'a jamais été retenue contre lui.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Corriger, ici, c'est
renommer le fichier pour qu'il contienne `coherence` — c'est-à-dire **contredire
une prescription explicite du § Tests de la spec**. L'implémenteur ne touche pas
au *quoi* ; il a donc appliqué la spec telle qu'écrite et escaladé.

**Issues possibles, non tranchées.**

1. **Renommer** (ex. `send-empty-selection-coherence.test.js`) et retirer du
   § Tests l'interdiction de nommage. Le garde-fou tourne alors à chaque `/send`
   du dépôt, comme `commands-shape-coherence.test.js`. Reste à dire si la crainte
   d'origine — un test happé par le filtre qu'il contrôle — porte un risque réel
   qui aurait échappé au précédent SKILL-10, ou si elle était infondée.
2. **Garder le nom** et accepter que ce garde-fou ne soit joué que par un
   `npm test` complet, lancé à la main. C'est le statu quo livré : cohérent avec
   la spec, mais laisse la régression franchissable en livraison.
3. **Traiter le problème à sa racine** — que le pipeline `push` de `claude-config`
   n'a aucun exécutant de tests complet — dans un ticket à part. Le nommage de ce
   fichier-ci cesse alors d'être la question.

⚠️ Cette escalade porte sur la spec elle-même, pas sur le code livré : le commit
`f869281` est conforme au contrat tel qu'il est écrit aujourd'hui.
