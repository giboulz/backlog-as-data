---
id: SKILL-137
title: Reference pendante M2 dans specs/skill-136.md — deux anciens noms de test cités en exemple
type: ticket
status: wont
priority: should
kind: bug
---

# SKILL-137

## Symptôme

Constaté le 2026-09-16 en implémentant SKILL-136 : `commands-shape-coherence.test.js`
(cas `M2`) rougit sur `specs/skill-136.md`, qui cite en toutes lettres — dans
son § Tests, cas 3 — les deux anciens noms de fichier de test que ce cas 3
interdit précisément de citer dans le fichier de test neuf. Ils y apparaissent
comme EXEMPLES de ce qu'il ne faut PAS écrire, sans bandeau/renvoi
(politique SKILL-72) ni entrée dans la table d'exemptions de M2.

⛔ Ce ticket-même ne cite PAS ces deux noms — les nommer ici les ajouterait
comme troisième site pendant, l'erreur exacte que ce ticket documente. Le
moyen de les retrouver, sans les recopier :
```bash
grep -n "cas 3" specs/skill-136.md
```

Rejoué à la baseline (avant tout changement de SKILL-136, `git stash` des
modifications de ce dernier) : le même rouge est déjà présent — dette
préexistante, introduite par la maturation de SKILL-136 elle-même
(`chore(backlog): start SKILL-136`), pas par son implémentation.

C'est une occurrence du motif « clause qui déclenche le garde qu'elle
décrit » : la prose qui explique le garde de M2 contient elle-même le motif
que ce garde interdit.

Hors § Portée de SKILL-136 (qui ne touche que `.gitattributes` et le fichier
de test neuf `eol-lock-coherence.test.js`) : corriger exigerait de toucher
`specs/skill-136.md`, une spec en cours d'implémentation par un autre agent.

## Cause racine

_(à remplir)_

## Correction attendue

_(à remplir)_

## Portée

_(à remplir)_

## Tests

_(à remplir)_

## Vérification

_(à remplir)_

## Caduc — traité sur place le 2026-09-17

⛔ Ce ticket ne sera pas implémenté : **son objet a disparu**, pas été reporté.

Ce qui a été fait, dans le cycle de SKILL-136 et par son orchestrateur — l'auteur
de la maturation qui avait introduit le défaut, donc du texte fautif lui-même :
un **bandeau d'exemption** `>` a été posé en tête de chacune des deux sections de
`specs/skill-136.md` qui citent un ancien nom de fichier de test (§ Tests et
§ Challenge). C'est la forme que le dépôt sanctionne pour une spec obligée de
citer un ancien chemin — `__tests__/helpers/legacy-path-policy.js`, politique
SKILL-72 corrigée par SKILL-79, dont l'arbitrage note explicitement qu'avant lui
une spec non livrée n'avait « aucune échappatoire autre que de scinder le nom
littéral ».

**Mesuré après le geste**, dans `claude-config-wt/skill-136` :

```
npx vitest run __tests__/commands-shape-coherence.test.js   → 420/420, 0 échec
npm test                                                     → 43/43 fichiers, 2069/2069 tests
```

Le rouge que ce ticket existait pour fermer n'existe plus, et aucune ligne de
code n'a changé pour ça.

**Pourquoi sur place plutôt qu'en cycle SDD.** Le défaut était une contradiction
de la spec avec elle-même — la clause qui interdit d'écrire un motif l'écrivait —
introduite une heure plus tôt par la maturation de SKILL-136, dans un fichier
dont l'orchestrateur est l'auteur. Le corriger ne tranchait aucune décision de
*quoi* : la clause dit désormais ce qu'elle disait déjà, sans se contredire.
Arbitré avec l'utilisateur avant le geste, sous la condition explicite que le
rouge disparaisse — condition constatée ci-dessus.

⚠️ **Ce que ce ticket garde d'utile** : il reste le seul endroit du dépôt où ce
mode de défaillance est nommé et daté — la prose qui explique un garde contient
le motif que ce garde interdit. C'est une occurrence de plus d'un motif déjà
suivi en mémoire ; le ticket est `wont`, son § Symptôme reste lisible.
