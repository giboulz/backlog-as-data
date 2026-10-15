---
id: SKILL-164
title: send Etape 4 : ff refuse parce que main a seulement avance -> re-rebaser et reessayer, jamais stopper
type: ticket
status: shipped
priority: must
kind: bug
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-01
---

# SKILL-164

## Symptôme

`/send` s'arrête à l'Étape 4 (`git -C <chemin_main> merge <branche> --ff-only`
→ `fatal: Not possible to fast-forward, aborting.`, exit 128) alors qu'il n'y a
**aucun conflit** : `main` a seulement avancé entre le rebase de l'Étape 3 et le
fast-forward. L'utilisateur doit relancer à la main ; sous `/sdd-run-lot`, c'est
toute la passe qui s'arrête.

Occurrences constatées (pool `~/.claude/memory/candidates/`) :

- 2026-08-25, claude-config, SKILL-64 puis SKILL-66 — fenêtre ouverte par une
  résolution de conflit de rebase (`candidate-ff-refuse-apres-resolution-de-conflits`, n=2).
- 2026-10-01, whereismycard, PRICE-18 puis ROLES-33..36 (sous `/sdd-run-lot`) —
  rebase propre ou conflit d'artefacts seuls régénéré, coherence 3.5 verte, ff
  refusé ; correction utilisateur identique les deux fois : « send ne devrait pas
  s'arrêter pour ça » (`candidate-send-ff-refuse-main-avance-pendant-rebase`, n=2).
- Effet aval connexe : `<sha_final>` relevé avant un ff qui échoue → fiche de
  mesure au SHA caduc (`candidate-sha-final-releve-avant-un-ff-qui-echoue`, n=2).

Constat de fréquence : `git -C D:/whereismycard reflog show main --date=iso`
montre, le 2026-10-01 entre 22:31 et 23:17, une écriture sur `main` toutes les
30 à 60 s (merges, `chore(backlog): start|merge`, maturations) — la fenêtre
rebase → 3.5 → ff (qui joue `npm test -- coherence`) est du même ordre.

## Cause racine

`commands/send.md` Étape 4 : « Si l'exit code est non-zéro : **stopper
immédiatement** ». Le skill traite comme anomalie un cas **attendu** sur un
checkout `main` partagé par 10–15 sessions : le ff refusé parce que `main`
contient des commits absents de la branche. Rien ne distingue ce cas des autres
échecs du merge.

## Correction attendue

Quand le ff est refusé **parce que `main` a avancé** (la pointe de `main` n'est
plus un ancêtre de `HEAD` — constatable par
`git merge-base --is-ancestor main HEAD` en exit non nul), `/send` ne stoppe
pas : il **reboucle** sur l'Étape 3 (rebase sur la nouvelle pointe, outil de
régénération en cas de conflit d'artefacts) puis 3.5, puis retente l'Étape 4 —
en boucle **bornée à 5 tentatives de fast-forward** (la première comprise),
avec une ligne affichée à chaque re-rebase (non bloquante, aucune réponse
attendue). Tout autre échec du ff, un conflit non régénérable au re-rebase, ou
un 3.5 rouge gardent leur arrêt actuel.

Décisions de maturation :

- **Borne : 5 tentatives.** Mesure de la fenêtre (reflog ci-dessus) : une
  écriture sur `main` toutes les 30–60 s ; 5 tours absorbent une rafale de
  sessions sans transformer un dérèglement en boucle infinie. À l'épuisement :
  **stopper** en nommant le nombre de tentatives et la pointe de `main` du
  dernier refus (`git rev-parse --short main`), et dire que relancer `/send`
  reprend le même mécanisme.
- **Retour de boucle = Étape 3 puis 3.5, pas la suite complète.** Les Règles
  strictes de `/send` interdisent tout test autre que les garde-fous
  `*-coherence` : la suite complète appartient à la gate de `/sdd-run-ticket`,
  jouée avant `/send`. L'aggravant de `candidate-ff-refuse-apres-resolution-de-conflits`
  (un rebase tardif fait rougir un test comportemental) reste une **limite
  déclarée** (§ Hors-scope), pas un geste de ce ticket.
- **Prédicat de distinction : `git merge-base --is-ancestor main HEAD`** depuis
  le worktree courant (même dépôt git que `<chemin_main>`, donc même ref
  `main`). Exit **1** → `main` a avancé → reboucler. Exit **0** (main est déjà
  ancêtre : le refus a une autre cause) ou tout autre code (erreur git) →
  arrêt actuel.
- **Consommateur `<sha_final>`** (`commands/sdd-run-ticket.md`, Étape 6.7) : le
  relevé « immédiatement après l'Étape 3 de `/send` » devient **refait après
  chaque re-rebase**, seul le dernier valant ; l'Étape 6.8 ne part qu'après un
  fast-forward **constaté réussi**, jamais chaînée dans le même appel shell que
  lui — ferme `candidate-sha-final-releve-avant-un-ff-qui-echoue`.

## Portée

Dépôt : `claude-config` (`$HOME/.claude`). Porteurs constatés par
`git grep -n "ff-only" -- ':!specs' ':!file-history'` et
`git grep -n "commands/send.md" -- tools/sdd/points-d-arret.json`.

1. **`commands/send.md`, § Étape 4 — Fast-forward dans main** : remplacer la
   puce « Si l'exit code est non-zéro : **stopper immédiatement** » par le
   régime à trois issues ci-dessus (prédicat `--is-ancestor`, reboucle sur
   l'Étape 3 puis 3.5, borne 5, ligne affichée par tour, arrêt à
   l'épuisement avec son message). Le bloc bash reste `merge --ff-only` —
   jamais `--no-ff`, jamais de merge commit. Le re-rebase passe par l'Étape 3
   **telle qu'elle est** (outil `regen-generated.mjs` sur conflit, son arrêt
   inchangé) et l'Étape 3.5 **telle qu'elle est** (son arrêt rouge inchangé).
2. **`commands/send.md`, § Règles strictes**, puce « Exit code non-zéro à
   n'importe quelle étape » : ajouter la **seconde** exception — le
   `merge --ff-only` de l'Étape 4 refusé parce que `main` a avancé, qui
   reboucle (renvoi à l'Étape 4, sans recopier le prédicat).
3. **`commands/send.md`, § Étape 3** : une phrase indiquant qu'elle peut être
   rejouée depuis l'Étape 4 (le lecteur qui arrive à l'Étape 3 par la boucle
   doit le savoir) — sans changer ses commandes.
4. **`tools/sdd/points-d-arret.json`** : toute ligne nouvelle ou modifiée de
   `commands/send.md` attrapée par le filet reçoit son entrée (la couverture
   T6–T8 de `__tests__/points-d-arret-coherence.test.js` rougit sinon) ; le
   motif de l'entrée existante `## Étape 4 — Fast-forward dans main` est
   réécrit pour la cause qui reste un arrêt (refus d'une autre cause, ou borne
   épuisée). La ligne de reboucle, si le filet l'attrape, se classe `mention`
   (elle nie un arrêt).
5. **`commands/sdd-run-ticket.md`, sous-section « ### Le `<sha_final>` se
   relève APRÈS le rebase de `/send`, jamais avant »** (Étape 6.7) : un
   paragraphe qui prescrit (a) de refaire le relevé après chaque re-rebase que
   l'Étape 4 de `/send` déclenche, seul le dernier valant ; (b) de ne lancer
   l'Étape 6.8 qu'après le fast-forward constaté réussi, dans un appel shell
   séparé. Les phrases ancrées par `__tests__/sha-final-timing-coherence.test.js`
   restent mot pour mot : « Ne relève PAS `<sha_final>` avant d'exécuter
   `/send` », « après avoir exécuté l'Étape 3 de `/send` », « Le fast-forward
   de l'Étape 4 de `/send`, lui, ne réécrit rien », « tu n'as **aucun**
   `<sha_final>` à relever », « Exit code non-zéro à ».
6. **`__tests__/skill-size-ceiling-coherence.test.js`** : `commands/sdd-run-ticket.md`
   est à son plafond exact (`PLAFOND_SKILL = 116441`, constaté par
   `wc -c commands/sdd-run-ticket.md` à la maturation, état étiqueté comme tel) ;
   le point 5 le dépasse → rehausser `PLAFOND_SKILL` à la taille re-mesurée
   par `npx vitest run skill-size-ceiling` **après rédaction définitive**, avec
   son commentaire daté sur le modèle des précédents. Alternative écartée :
   compresser ailleurs dans le fichier (hors sujet, risque de toucher des
   ancres d'autres tests).
7. **Nouveau fichier de test** `__tests__/send-ff-retry-coherence.test.js`
   (nommé d'après son sujet) — cas au § Tests.

Régimes du mécanisme (contrôle 3), tous couverts par le point 1 :

| Issue du `merge --ff-only` | `--is-ancestor main HEAD` | Conduite |
|---|---|---|
| exit 0 | — | Étape 4.5, inchangé |
| non nul, tentative < 5 | exit 1 | ligne affichée → Étape 3 → 3.5 → Étape 4 |
| non nul, tentative = 5 | exit 1 | **stopper** (borne épuisée) |
| non nul | exit 0 ou autre | **stopper** (arrêt actuel) |
| re-rebase en conflit non régénérable | — | arrêt de l'Étape 3, inchangé |
| 3.5 rouge au retour de boucle | — | arrêt de l'Étape 3.5, inchangé |

Non touchés, constatés : `commands/suivi.md:143` (`git pull --ff-only` du
checkout main depuis le remote — autre geste, autre cause) ;
`commands/sdd-run-lot.md` (invoque `/send` et s'arrête sur ses arrêts ; ne
voit plus l'arrêt supprimé, sans retouche nécessaire) ;
`commands/sdd-run-ticket.md` ligne « conflit → **arrête et signale** » de
l'Étape 6.7 (vise un conflit, pas ce refus).

## Hors-scope

- **Suite complète après un re-rebase** : limite déclarée. `/send` reste borné
  aux garde-fous `coherence` ; un test comportemental qu'un re-rebase tardif
  ferait rougir sur `main` n'est pas attrapé par `/send` (il ne l'était pas
  avant ce ticket non plus).
- `commands/suivi.md` `pull --ff-only` : pas le même mécanisme.

## Tests

Fichier `__tests__/send-ff-retry-coherence.test.js`, lecture LF par le lecteur
partagé (`__tests__/helpers/prompt-blocks.js` : `readNormalized`,
`sectionEntre`, `platir`), ancres bornées à leur section — jamais un `includes`
sur le fichier entier. Chaque `it()` nomme sa mutation-témoin, rejouée.

- **T1** — § Étape 4 de `commands/send.md` porte le prédicat
  `git merge-base --is-ancestor main HEAD` dans un bloc de code. Mutation :
  le retirer → rouge.
- **T2** — § Étape 4 prescrit le retour à l'Étape 3 **et** à l'Étape 3.5 sur
  l'exit 1 du prédicat. Mutation : retirer la mention de 3.5 → rouge.
- **T3** — § Étape 4 énonce la borne `5` et l'arrêt à l'épuisement. Mutation :
  retirer la borne → rouge.
- **T4** — § Étape 4 garde un arrêt pour l'exit 0 / autre code du prédicat.
  Mutation : supprimer cette branche → rouge.
- **T5** — § Étape 4 n'introduit ni `--no-ff` ni `git merge` sans `--ff-only`.
  Mutation : écrire `--no-ff` → rouge.
- **T6** — § Règles strictes nomme l'exception de l'Étape 4 à côté de celle de
  l'Étape 3. Mutation : la retirer → rouge.
- **T7** — sous-section `<sha_final>` de `commands/sdd-run-ticket.md` prescrit
  le relevé refait après chaque re-rebase **et** l'Étape 6.8 après un ff
  constaté réussi. Mutation : retirer l'une des deux phrases → rouge.

Tests existants qui doivent rester verts sans retouche :
`sha-final-timing-coherence`, `rebase-regen-coherence`,
`send-empty-selection-coherence`, `send-commit-message-coherence`,
`sdd-run-lot-coherence`, `commands-shape-coherence`. Retouchés par le ticket :
`points-d-arret-coherence` (via la donnée, point 4) et
`skill-size-ceiling-coherence` (point 6).

## Vérification

Depuis le worktree d'implémentation de `claude-config` (après `npm install`
dans ce worktree, cf. `CLAUDE.md` global § Environnement de test) :

```bash
npx vitest run send-ff-retry points-d-arret sha-final-timing skill-size-ceiling
npm test
```

Les deux en vert. Rejeu des mutations-témoins T1–T7 (Edit temporaire → rouge
constaté → retour).
