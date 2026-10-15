---
id: SKILL-161
title: /mature : rendu d'arbitrage des challengers trie par ce qui demande l'utilisateur
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-09-28
---

# SKILL-161

## Problème

`commands/mature.md`, § Étape 5.5, sous-section « Arbitrage — gardé, pas perdu
avec la conversation », prescrit : « Présenter les objections **une à une**. Pour
chacune, l'utilisateur arbitre ». Constaté par :

```bash
cd "$HOME/.claude" && grep -n "une à une" commands/mature.md
```

Rendu réel, session `/mature DECK-VIEW-26 DECK-VIEW-27 DECK-VIEW-29 DECK-VIEW-30`
de `whereismycard` (worktree `sdd-run-lot-deck-view-25-4599ea`, branche
`claude/deck-view-tickets-41897c`, transcript
`$HOME/.claude/projects/C--Users-gibou-whereismycard--claude-worktrees-sdd-run-lot-deck-view-25-4599ea/1978ef46-52cc-41e2-875a-86ae3a54ccae.jsonl`) :

- **Premier rendu** — conforme au skill : 17 objections à plat, chacune avec sa
  préco, puis « Répondez objection par objection ». L'utilisateur, qui n'a pas le
  même niveau d'attention que l'orchestrateur sur le détail, a dû demander
  « qu'est-ce qui demande mon arbitrage ».
- **Second rendu**, sur cette question : trié. « À vous de trancher » — un seul
  point (un choix produit, deux issues défendables) ; « À regarder, puisque c'est
  un confort que vous perdez » — un point ; « Le reste (1, 3 à 11, 13 à 17) : des
  trous de rédaction, de tests ou de contrôle, sans choix de produit. Je les
  traite comme je l'ai recommandé » ; puis une ligne « Donc : … » qui nomme la
  réponse attendue. L'utilisateur a répondu en une phrase, sur le seul point à
  trancher ; le reste est parti selon la préco.

Le coût est systématique : la question revient « souvent » (utilisateur,
2026-09-27). Le second rendu est celui qu'il faut produire d'emblée.

## Décision

Arbitrée par l'utilisateur le 2026-09-27, dans la conversation qui a ouvert ce
ticket :

- **D1 — changement de doctrine, accepté.** L'orchestrateur **classe** chaque
  objection ; celles sans choix produit partent selon sa préco sans réponse point
  par point. La liste complète reste visible, une ligne par objection, numérotée :
  l'utilisateur peut toujours reprendre un numéro. Coût assumé : son regard
  n'est plus **obligatoire** sur chaque objection.
- **D2 — aucune objection ne relève de l'utilisateur → aucune question.** Le rendu
  est émis et la passe **enchaîne dans le même tour** (issue (a)). Cohérent avec
  le bandeau du § Récap avant effets de bord : « le chemin nominal n'a aucune
  question ».
- **D3 — périmètre.** Seul l'arbitrage des challengers (Étape 5.5) change.
  L'arbitrage d'escalade (Étape 3 — une escalade à la fois, trois blocs) est
  inchangé : chaque escalade y est par nature une décision de l'utilisateur.

Conséquences de conception, prises à la maturation :

- **D4 — trois niveaux, critères écrits** (libellés figés, repris tels quels au
  rendu) :
  1. **« À trancher »** — l'issue est un **choix produit** : plusieurs issues
     défendables, et la réponse change ce qui est construit ou ce que
     l'utilisateur voit. Chaque item porte les options, leur coût et la préco.
  2. **« À regarder »** — l'orchestrateur a une préco, mais elle fait **subir un
     coût à l'utilisateur** (confort perdu, limite assumée, report en
     hors-scope). Chaque item porte ce coût et la préco.
  3. **« Le reste »** — un trou de rédaction, de tests ou de vérification, **sans
     choix produit**. Une ligne par objection : numéro, trou, issue (révisée ou
     défendue).

  Dans le doute entre deux niveaux, le plus haut l'emporte : sur-classer coûte une
  ligne de lecture, sous-classer retire une décision à l'utilisateur.
- **D5 — forme du rendu.** Numérotation unique sur tout le lot (celle du rapport
  des challengers). Ordre : « À trancher », « À regarder », « Le reste ». Les
  items des deux premiers niveaux sont écrits en termes d'**effet visible**
  (produit, usage), pas de mécanique d'implémentation. Le rendu se clôt par une
  ligne **« Donc : … »** qui nomme exactement la réponse attendue, item par item
  (ex. « ton choix sur le 12, et un ok/non sur le 2 »). Sans item des deux
  premiers niveaux, cette ligne dit que les précos s'appliquent (D2).
- **D6 — défauts, par niveau.** « À trancher » n'a **aucun défaut** : une réponse
  qui ne le couvre pas fait reposer **ce seul item**, rien n'est écrit pour lui
  entre-temps. « À regarder » et « Le reste » : sans contestation, la préco
  s'applique — c'est exactement le régime observé dans le rendu de référence
  (« avec les autres révisions sur lesquelles vous n'avez rien contesté »).
- **D7 — trace.** Chaque issue écrite dans `## Challenge` dit **qui l'a
  décidée** : tranchée par l'utilisateur, ou préco non contestée. L'exigence
  existante (« chaque objection a une issue écrite », révision **ou** défense)
  est inchangée.

## Portée

1. **`commands/mature.md`, § Étape 5.5, sous-section « Arbitrage — gardé, pas
   perdu avec la conversation »** — réécrire le paragraphe « Présenter les
   objections une à une… » pour porter D1, D2, D4, D5, D6 et D7. Conserver
   verbatim les phrases que MAT28 (`__tests__/mature-skill-coherence.test.js`)
   épingle : « chaque objection a une issue écrite », la **défense** d'une
   objection à côté, le nom `## Challenge`. Le paragraphe « ⛔ Cette écriture est
   une mutation … » qui suit est inchangé. Le titre de la sous-section est
   inchangé (il est la clé `section` du registre, point 2).
2. **`tools/sdd/points-d-arret.json`** — le registre fermé des points d'arrêt
   classe chaque ligne du périmètre attrapée par son `filet`
   (`stop|… |attend|arrête|… |utilisateur (arbitre|tranche)|pas tranché`,
   drapeau `i`). Constater les lignes à classer par
   `cd "<racine du worktree>" && npx vitest run __tests__/points-d-arret-coherence.test.js`
   (T6/T7 les listent en rouge après le point 1). Pour la sous-section
   « Arbitrage — gardé… » :
   - l'entrée de locution `l'utilisateur arbitre` (nature `arbitrage`) : son
     `motif` affirme « chaque objection de challenge attend la décision de
     l'utilisateur », faux après ce ticket. Réécrire son motif — ou, si la
     locution disparaît du texte, remplacer l'entrée — pour dire que l'arrêt
     n'existe **que** s'il y a au moins un item « À trancher » ou « À regarder »,
     nature `arbitrage` (la réponse détermine ce qui est écrit) ;
   - toute ligne nouvelle attrapée par le filet (ex. une clause D2 « aucune
     question… enchaîne », une clause D6 « aucun défaut… ») reçoit son entrée,
     nature `mention` quand elle nie ou décrit un arrêt sans le prescrire ;
   - l'entrée `elle attend` (nature `mention`) reste si sa ligne reste.
3. **`__tests__/mature-skill-coherence.test.js`** — un nouveau `describe`
   (`MAT64` observé comme prochain libre à la maturation ; numéro à re-constater
   à l'implémentation par
   `grep -o "describe('MAT[0-9]*" __tests__/mature-skill-coherence.test.js | sort -t T -k2 -n | tail -1`),
   cas listés au § Tests.

## Hors-scope

- **Étape 3 (arbitrage d'escalade)** — inchangée (D3), y compris sa phrase « Ce
  n'est plus le dernier arrêt bloquant du skill — la gate … en est un second »,
  qui ne compte déjà pas l'arbitrage de challenge ; elle est épinglée par MAT7 et
  ne prescrit rien que ce ticket change. Inexactitude de décompte connue,
  laissée en l'état.
- **`commands/sdd-run-lot.md`, § Ce qui interrompt la passe** — cite
  « objection de challenge » parmi les arrêts « qui posent une question » :
  reste vrai, puisque l'arrêt n'a lieu que lorsqu'une question est posée (D2).
  Aucune retouche ; `__tests__/sdd-run-lot-coherence.test.js` reste vert.
- **Template figé du prompt challenger** — inchangé : le challenger rend ses
  objections à plat ; le classement est le travail de l'orchestrateur, après la
  barrière.
- **`challenges.mjs outcome`** (`--revised`/`--defended`) — inchangé : chaque
  objection a toujours une issue révisée ou défendue, quel que soit son niveau.
- Plafond de taille : `commands/mature.md` n'est pas mesuré par
  `__tests__/skill-size-ceiling-coherence.test.js` (`PLAFOND_SKILL` ne vise que
  `SKILL_FILE`) — constater par
  `grep -n "SKILL_FILE =" __tests__/skill-size-ceiling-coherence.test.js`.

## Tests

Dans `__tests__/mature-skill-coherence.test.js`, nouveau `describe` sur la
sous-section « Arbitrage » de l'Étape 5.5 (extraite par `sectionOuEchec` sur
`ETAPE_5_5`, puis bornée à la sous-section). Chaque `it()` nomme sa
mutation-témoin en commentaire, selon la convention du fichier. Tous rouges
avant le point 1 de la Portée :

1. **Plus de présentation « une à une »** — la sous-section ne contient plus
   `une à une`. Mutation-témoin : rétablir la phrase → rouge.
2. **Les trois niveaux sont nommés** — « À trancher », « À regarder », « Le
   reste » présents, dans cet ordre. Mutation-témoin : retirer « À regarder » →
   rouge.
3. **Critère du premier niveau** — « À trancher » est associé à « choix
   produit ». Mutation-témoin : retirer « choix produit » → rouge.
4. **Doute → niveau le plus haut** (D4). Mutation-témoin : retirer la phrase →
   rouge.
5. **Ligne de clôture « Donc : »** prescrite (D5). Mutation-témoin : la retirer
   → rouge.
6. **Aucun item des deux premiers niveaux → aucune question, même tour** (D2) :
   la sous-section dit « aucune question » et « même tour ». Mutation-témoin :
   retirer « même tour » → rouge.
7. **« À trancher » sans défaut** (D6) : « aucun défaut » présent dans la
   sous-section. Mutation-témoin : le retirer → rouge.
8. **Trace de qui décide** (D7) : la sous-section exige que l'issue écrite dans
   `## Challenge` dise si elle est tranchée par l'utilisateur ou préco non
   contestée. Mutation-témoin : retirer la clause → rouge.

Non-régression, sans retouche de test : MAT28 (issue écrite pour chaque
objection, défense, `## Challenge`), MAT29 (cas 0 sans section vide), MAT7
(Étape 3), et `__tests__/points-d-arret-coherence.test.js` T1–T9 une fois le
registre mis à jour (Portée, point 2).

## Vérification

```bash
cd "<racine du worktree>" && npm install
cd "<racine du worktree>" && npx vitest run __tests__/mature-skill-coherence.test.js __tests__/points-d-arret-coherence.test.js
cd "<racine du worktree>" && npm test
cd "<racine du worktree>" && grep -n "une à une" commands/mature.md
```

La dernière commande ne rend **aucune** ligne. `npm install` est un préalable
explicite dans un worktree de `claude-config` (`CLAUDE.md` global, § Environnement
de test).
