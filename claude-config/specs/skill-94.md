---
id: SKILL-94
title: Friction sur les maturations fausses : deux contrôles de plus, et une escalade E1 ne se referme plus sans diagnostic de méthode
type: ticket
status: shipped
priority: should
kind: feature
exec:
  model: opus
  effort: medium
  review: deep
  matured: 2026-08-30
---

# SKILL-94 — Friction sur les maturations fausses

## Problème

La méthode de maturation (`CLAUDE.md` global, « cinq contrôles ») n'a **aucune
boucle de retour**. Une clause fausse écrite à la maturation se paie plus tard —
en escalade E1 pendant la gate de revue, ou en dérive silencieuse — et rien ne
remonte jamais vers la méthode qui l'a laissée passer. La maturation suivante
rejoue les mêmes cinq contrôles, avec les mêmes trous.

Le cycle ONBOARD-03 du 2026-08-30 en donne deux cas, tous deux relevés par la gate
de revue et escaladés en E1 :

**Cas 1 — une valeur figée qu'un ticket concurrent a prise.** La spec prescrivait
`db/migrations/0055_…`. Le contrôle 5 avait bien été appliqué : le journal Drizzle
avait été ouvert, `0054` en était le maximum. La clause était **vraie à
l'écriture** et est devenue fausse avant l'implémentation, `0055` ayant été pris
entre-temps par TOKEN-01, livré par une session parallèle. Aucun des cinq contrôles
ne pouvait l'attraper : ils vérifient un état, pas sa durée de vie.

**Cas 2 — un régime asserté de mémoire, et deux clauses contradictoires.** La spec
affirmait « `es`/`pt-BR` ne portent que le namespace `Seo` » (périmé : ils portent
six namespaces, dont `Deck`) tout en plaçant les clés du bandeau dans `Deck`. Les
deux clauses s'excluaient. Ici les contrôles 1, 4 et 5 **existaient et auraient
dû** l'attraper — le contrôle 4 dit littéralement « relire ses propres clauses les
unes contre les autres ». Ils ont échoué parce que rien n'oblige à **prouver**
qu'on les a appliqués : un contrôle mental non tracé est indiscernable d'un
contrôle sauté.

Les deux cas ont été rattrapés par la gate de revue — donc au prix de trois
relecteurs, d'une reprise d'implémenteur et d'une escalade écrite. C'est cher pour
une phrase qu'une commande de trois secondes aurait démentie.

## Décision

Deux leviers, l'un préventif, l'autre rétroactif. Le second est la friction
proprement dite : il rend une escalade E1 **coûteuse à refermer**, ce qui est le
seul mécanisme qui fasse remonter l'information vers la méthode.

### D1 — Contrôle 6 : ne jamais figer une valeur allouée en premier-arrivé

Nouveau contrôle dans la liste du `CLAUDE.md` global. Une spec ne fige jamais une
valeur dont l'attribution est **concurrente** : index de migration, numéro
séquentiel, identifiant de ticket voisin, port, slot. Elle nomme la **règle
d'allocation** (« le prochain index libre constaté au moment d'implémenter ») et,
si c'est utile au lecteur, l'état observé à la maturation — étiqueté comme tel.

Le test mental : *entre le moment où j'écris cette valeur et le moment où
quelqu'un l'implémente, une autre session peut-elle la prendre ?* Si oui, la
valeur n'est pas une donnée de spec, c'est une donnée d'exécution.

### D2 — Contrôle 7 : une clause qui énonce un état du dépôt cite la commande qui l'établit

Nouveau contrôle. Toute clause qui **énonce un état** — une liste (« les
namespaces portés sont… »), un régime (« ici on ne touche pas X »), une
énumération, un inventaire, un seuil — est **constatée par une commande au moment
de l'écrire**, et la spec **cite cette commande**. Pas la sortie : la commande,
pour que le lecteur puisse la rejouer.

C'est le contrôle 5 rendu **traçable**. Le contrôle 5 dit « ouvre le dépôt » ; il
échoue en silence quand on croit l'avoir fait. Citer la commande transforme une
intention en artefact vérifiable, et rend visible, à la relecture, la clause qui
n'en porte aucune.

Portée délibérément **bornée** : ne s'applique qu'aux clauses qui énoncent un état
du dépôt, pas aux clauses de conception (« on choisit un bac à sable plutôt que
des coach-marks »), qui sont des décisions et non des constats. Étendre le contrôle
à toute clause en ferait une formalité qu'on remplirait sans la faire — exactement
le mode d'échec qu'il corrige.

### D3 — La friction : une escalade E1 ne se referme pas sans diagnostic de méthode

C'est le cœur du ticket. Aujourd'hui, fermer une escalade coûte une commande
(`backlog escalations close`). Demain, quand l'escalade a pour **cause une clause
fausse de la spec** (par opposition à une escalade qui conteste une décision
produit), sa fermeture exige d'écrire, dans la section `## Escalades (D10)` du
ticket, **une ligne de diagnostic** répondant à une question fermée :

> **Quel contrôle de la méthode aurait dû l'attraper ?**
> — un numéro (1 à 7), **ou** `aucun`.

Et si la réponse est `aucun`, la fermeture exige en plus **l'ouverture d'un ticket
`SKILL-NN` sur la méthode elle-même**, dont l'id est cité dans la même ligne. Un
trou de méthode constaté et non ticketé est un trou qu'on reverra.

C'est une friction assumée : elle rend la fermeture d'escalade plus chère que le
fait de la laisser ouverte. C'est voulu — une escalade ouverte reste visible dans
`backlog escalations`, une escalade fermée sans diagnostic est de l'information
perdue.

Sur le cas 1 ci-dessus, la réponse aurait été `aucun` → ticket de méthode → c'est
précisément SKILL-94. Sur le cas 2, la réponse aurait été `4` (et `5`), sans ticket
de méthode : les contrôles existaient, ils n'ont pas été appliqués. **La distinction
entre ces deux réponses est toute la valeur du dispositif** : elle sépare « la
méthode a un trou » de « je ne l'ai pas suivie », deux problèmes qui appellent des
réponses opposées.

### D4 — Documentaire, pas outillé

La friction est portée par le `CLAUDE.md` global (la méthode) et par le skill
`/sdd-run-ticket` (son Étape 6.6.5, qui écrit les escalades). **Aucune modification
du CLI de backlog** : sa source vit dans un troisième dépôt
(`github.com/giboulz/backlog-cli`), un flag `--cause` sur `escalations close` y
serait un aller-retour cross-repo pour un gain marginal — la ligne de diagnostic
vit de toute façon dans la spec, que le CLI ne lit pas.

Si l'usage montre que la ligne de diagnostic est régulièrement oubliée, **alors**
l'outiller deviendra justifié, avec l'usage comme argument. Pas avant.

## Portée

| Fichier | Geste |
|---|---|
| `CLAUDE.md` | § « Méthode de maturation » : « cinq contrôles » → « sept contrôles » (**deux occurrences** : le titre `###` l. 28 et la phrase d'intro l. 33), ajout des contrôles 6 (D1) et 7 (D2), ajout du rituel de fermeture d'escalade (D3) |
| `commands/sdd-run-ticket.md` | Étape 6.6.5 : le contenu requis d'une escalade **de source « registre »** passe de quatre à cinq éléments — le cinquième étant la ligne de diagnostic de D3. La source « première passe » (trois éléments) est **inchangée** : à ce stade la gate n'a pas eu lieu, il n'y a pas encore de contrôle à incriminer |
| `__tests__/commands-shape-coherence.test.js` | bloc L1.4c — **le test de comptage et la borne de `extractControle`**, cf. ci-dessous |
| `specs/skill-94.md` | ce fichier |

### Les porteurs du nombre « cinq » — constatés, pas présumés

Commande de constat (contrôle 7 de D2, appliqué à ce ticket lui-même) :

```bash
grep -rn "cinq contrôles\|5 contrôles" ~/.claude --include=*.md
```

Trois porteurs au 2026-08-30, avec trois conduites **différentes** :

1. `CLAUDE.md:28` (titre `###`) → **mis à jour** en « sept contrôles ».
2. `CLAUDE.md:33` (phrase d'intro) → **mise à jour**.
3. `specs/skill-93.md:140` → **laissé tel quel**. C'est le § Tests d'un ticket
   livré, qui relate l'état attendu à SA date ; le réécrire falsifierait un
   compte rendu. Le test anti-régression 9 (§ Tests) doit donc l'exempter
   nommément, au même titre que `specs/skill-94.md`.

### L'effet de bord que le grep a révélé — `extractControle` (contrôle 2)

`specs/skill-93.md` a conduit à `__tests__/commands-shape-coherence.test.js`, bloc
**L1.4c**, qui n'est pas un simple compteur :

- l'assertion de comptage attend **exactement `5`** (`.toBe(5)`) et son message
  d'erreur cite « 5 attendus » → passe à **`7`**, message inclus ;
- l'helper `extractControle(corps, n)` borne un item sur le prochain item numéroté
  **ou** sur une ligne vide, ce second cas ayant été ajouté par SKILL-93
  **spécifiquement parce que le contrôle 5 était le DERNIER de la liste** et
  absorbait sinon toute prose de clôture. Ce ticket **périme cette prémisse** : le
  contrôle 5 cesse d'être le dernier (le 7 le devient), et retombe dans le régime
  ordinaire des items 1 à 4, bornés par l'item suivant.

Conséquences à traiter explicitement, sans en sauter une :

- Le **mécanisme** de `extractControle` reste correct et **n'est pas modifié** : la
  borne « ligne vide » devient simplement inopérante pour le contrôle 5 et
  opérante pour le contrôle 7. Ne pas la retirer — elle protège désormais le 7.
- Les **commentaires** qui affirment « le contrôle 5 est le DERNIER item de la
  liste » (au-dessus de `extractControle`, et au-dessus du cas du contrôle 5)
  deviennent **faux** et doivent être réécrits pour désigner le contrôle 7.
- Les assertions bornées existantes sur les contrôles **1, 4 et 5** restent vertes
  et **ne sont pas retouchées** : les libellés de ces items sont inchangés
  (§ Hors-scope). Si l'une d'elles rougit, c'est qu'un libellé existant a été
  modifié — ce que ce ticket interdit.
- ⚠️ **Rouge d'abord** : passer le comptage à `7` **avant** d'écrire les deux
  contrôles dans `CLAUDE.md` doit donner « 5 contrôle(s) trouvé(s), 7 attendus ».
  Le rapport d'implémentation cite ce rouge.

### Ce que ce ticket ne prétend pas résoudre

La demande d'origine était plus large : « il y a un taff pour rationaliser la
maturation d'un ticket ». Ce ticket traite la **boucle de retour** (les maturations
fausses ne coûtent rien à personne), pas la **rationalisation** de la maturation
elle-même — format de spec, gabarit par type de ticket, dosage de la profondeur
selon l'enjeu. C'est un sujet distinct, à ouvrir séparément.

## Hors-scope

- Toute modification du CLI de backlog (D4), y compris un flag `--cause` sur
  `escalations close`.
- Toute automatisation qui *vérifierait* la présence de la ligne de diagnostic :
  la friction est humaine par conception à ce stade.
- Le format de spec, les gabarits par type de ticket, le dosage de profondeur de
  maturation — cf. « ce que ce ticket ne prétend pas résoudre ».
- Les escalades **E3**, et les escalades de source « première passe » : le
  diagnostic de D3 ne porte que sur les E1 dont la cause est une clause fausse.
- Toute réécriture rétroactive des escalades déjà fermées.
- Les cinq contrôles existants : leur libellé n'est pas retouché.

## Tests

Ce dépôt teste ses artefacts documentaires par des tests de forme
(`__tests__/*.test.js`). Les tests ci-dessous suivent ce régime.

⛔ **Ne pas créer de nouveau fichier de test pour la méthode de maturation** : le
bloc **L1.4c** de `__tests__/commands-shape-coherence.test.js` couvre déjà cette
section (comptage + assertions bornées sur les contrôles 1, 4 et 5). Les cas 1 à 5
ci-dessous **étendent ce bloc**. Constat à l'appui (contrôle 7) :

```bash
grep -rln "6\.6\.5\|Méthode de maturation" ~/.claude/__tests__
```

Pour l'Étape 6.6.5, le même constat désigne `escalation-wiring-coherence.test.js`
et `escalation-tag-position-coherence.test.js` : les cas 6 et 7 vont dans celui des
deux qui porte déjà le contenu requis de l'escalade, pas dans un troisième fichier.

### Contrôles sur `CLAUDE.md` — bloc L1.4c étendu

1. **Comptage** : `items` vaut **7** (assertion `.toBe(7)`, message d'erreur mis à
   jour). ⚠️ Rouge d'abord attendu : « 5 contrôle(s) trouvé(s), 7 attendus ».
2. La section contient sept items numérotés `1.` à `7.`, contigus et dans l'ordre.
3. **Non-régression des libellés existants** : les assertions bornées déjà en place
   sur les contrôles 1, 4 et 5 restent vertes **sans être retouchées**. C'est la
   preuve exécutable que ce ticket n'a pas réécrit les cinq contrôles d'origine.
4. Le contrôle 6, **borné par `extractControle(corps, 6)`**, nomme « index de
   migration » et la notion d'allocation concurrente. ⚠️ Mutation qui doit rougir :
   reformuler le 6 en prescription vague (« attention aux valeurs qui changent »)
   qui ne nomme ni l'un ni l'autre.
5. Le contrôle 7, **borné par `extractControle(corps, 7)`**, exige explicitement de
   **citer la commande**. ⚠️ Mutation qui doit rougir : le reformuler en « vérifier
   l'état du dépôt » sans l'obligation de citation — c'est cette obligation qui
   distingue le 7 du 5, sans elle il est redondant.
6. Le rituel de fermeture d'escalade (D3) est présent et énonce les **deux** issues :
   un numéro de contrôle, **ou** `aucun` + ouverture d'un `SKILL-NN`. ⚠️ Une
   assertion sur la seule présence du mot « escalade » ne suffit pas : les deux
   issues doivent être vérifiées séparément, sinon la moitié du dispositif peut
   disparaître sans rougir.

### Contrôles sur `commands/sdd-run-ticket.md`

7. L'Étape 6.6.5 énumère **cinq** éléments requis pour la source « registre » (au
   lieu de quatre), le cinquième étant le diagnostic.
8. L'énumération de la source « première passe » compte toujours **trois**
   éléments — non contaminée par l'ajout.

### Garde anti-régression transverse

9. Aucun fichier `.md` du dépôt ne cite « cinq contrôles » ni « 5 contrôles », **à
   deux exceptions nommées** : `specs/skill-94.md` (qui cite la formule d'origine
   dans son § Problème) et `specs/skill-93.md` (compte rendu d'un ticket livré, cf.
   § Portée). Ce test est la version exécutable du grep de la § Portée : il empêche
   qu'un porteur oublié ressuscite le nombre périmé. ⛔ L'exemption est une **liste
   fermée de deux chemins**, jamais un motif large du type « tout `specs/` » — qui
   laisserait passer exactement le cas qu'on veut attraper.

## Vérification

⚠️ Les worktrees de ce dépôt vivent **hors** de son arborescence et
`node_modules/` y est gitignoré : `npm install` est un **préalable explicite** à
`npm test`, pas un no-op. Vérifier avant de présumer :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

Puis :

```bash
npm test
```

Commit préfixé `feat(SKILL-94):`.

## Escalades (D10)

### E1 (finding 5) — le § Portée ferme sa liste à quatre fichiers, et le ticket en touche cinq : deux plafonds de taille franchis sans arbitrage
→ Traitée par SKILL-94 (2026-09-04).

**Ce que la gate a trouvé.** Le commit relu modifie
`__tests__/skill-size-ceiling-coherence.test.js` — `PLAFOND_SKILL` (l. 217-226) et
`PLAFOND_CLAUDE_MD` (l. 323-333) — alors que le tableau du § Portée de ce fichier
est une liste fermée de quatre fichiers qui ne le nomme pas. Le ticket précédent
sur la même section, SKILL-93, listait au contraire ce fichier nommément et
bornait le geste (« la seule constante `PLAFOND_CLAUDE_MD` (D3). ⛔ Aucun autre
plafond du fichier n'est touché ») ; ce ticket-ci en touche deux, sans borne. Les
mesures, elles, sont exactes : `CLAUDE.md` valait exactement 18160 octets et
`commands/sdd-run-ticket.md` exactement 93805 avant le ticket — marge nulle des
deux côtés, par doctrine SKILL-91/93.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Les deux issues lui sont
fermées. Ajouter la ligne manquante au § Portée avec sa borne, c'est **modifier la
spec** — l'interdit qui borne E1. Ne pas franchir les plafonds est matériellement
impossible : les deux fichiers étaient à marge nulle, donc tout contenu prescrit
par D1, D2 et D3 les franchit, et la suite serait rouge sans rehaussement. Il a
donc rehaussé, mesuré après ajout, marge nulle, chaque constante isolée et portant
sur place le commentaire qui nomme le ticket, la date et la raison — rien n'est
masqué, mais rien n'est arbitré.

**Les issues possibles, non tranchées.**

1. Élargir le § Portée à `__tests__/skill-size-ceiling-coherence.test.js` en
   fixant une borne explicite, comme SKILL-93 l'avait fait pour son unique
   plafond — la spec entérine alors +2377 octets (+13 %) sur `PLAFOND_CLAUDE_MD`
   et +970 sur `PLAFOND_SKILL` (94209 après la première passe, 94775 après la
   correction du finding 1).
2. Resserrer le contenu prescrit par D1/D2/D3 pour tenir sous les plafonds
   actuels — `CLAUDE.md` est la surface chargée à chaque session de chaque
   projet, ce qui est précisément ce que ce plafond protège.
3. Renoncer à porter le rituel D3 dans `CLAUDE.md` et ne le laisser que dans
   l'Étape 6.6.5 du skill — au prix de la moitié préventive du dispositif.

**Diagnostic de méthode (D3 de ce ticket, appliqué à lui-même).** Quel contrôle
aurait dû l'attraper ? — **2** (« dérouler l'effet de bord du geste prescrit ») :
ajouter de la prose à un fichier plafonné référence mécaniquement son plafond, et
le § Portée cite déjà, dans sa propre § « effet de bord », le commentaire de L1.4c
qui **nomme** `skill-size-ceiling-coherence.test.js`. Le trou n'est donc pas dans
la méthode — le contrôle existait et n'a pas été appliqué : aucun `SKILL-NN` de
méthode n'est à ouvrir à la fermeture de cette escalade.

**Arbitrage (2026-09-04) — issue 1 sur le fond, sans la réécriture.** Les deux
plafonds rehaussés sont **entérinés tels que livrés**. Le § Portée, lui, n'est
**pas** rouvert : une spec livrée est un compte rendu daté, pas un document qu'on
redresse après coup — précédent posé à la fermeture de `SKILL-102 · E1` et repris
par [SKILL-104](skill-104.md). L'escalade avait raison sur le fond : rehausser un
plafond suppose une décision, donc a sa place au § Portée. C'est précisément le
critère qui manquait ici, et c'est SKILL-104 qui l'écrit ; cette fermeture ne le
préjuge pas — son § Hors-scope prévoyait d'ailleurs le cas (« elle peut avoir été
refermée entre-temps »).

Les deux autres issues sont écartées, chacune parce que la suite du dépôt les a
rendues sans objet :

- **Issue 2 (resserrer D1/D2/D3)** — inutile. Les +2377 octets mis en cause sur
  `PLAFOND_CLAUDE_MD` ont été **plus que réabsorbés** par le dégraissage de
  [SKILL-97](skill-97.md), qui a sorti le texte de la méthode de `CLAUDE.md` vers
  `rules/maturation.md` : 20537 → 11578, et 13125 aujourd'hui. Constat à rejouer :
  `git log --oneline -S 'const PLAFOND_CLAUDE_MD' -- __tests__/skill-size-ceiling-coherence.test.js`.
  Le contenu prescrit par D1/D2/D3 n'a donc pas eu à être resserré.
  ⚠️ **La symétrie n'existe pas côté `PLAFOND_SKILL`** : les +970 octets n'ont
  jamais été rendus, et ce plafond a continué de monter depuis (94775 → 95291).
  L'entérinement porte aussi sur ce point, dit franchement plutôt que tu.
- **Issue 3 (renoncer au rituel D3 dans `CLAUDE.md`)** — obtenue **sans** son prix.
  SKILL-97 puis [SKILL-100](skill-100.md) ont laissé dans `CLAUDE.md` les sept
  titres et un pointeur, et déplacé le **texte** du rituel dans
  `rules/maturation.md` — `grep -n "Refermer une escalade E1" CLAUDE.md rules/maturation.md`
  ne rend que `rules/maturation.md`. La moitié préventive du dispositif est
  intacte : elle a changé de domicile, elle n'a pas été abandonnée.

Le diagnostic de méthode ci-dessus est inchangé et fait foi : **contrôle 2**, aucun
`SKILL-NN` de méthode à ouvrir.
