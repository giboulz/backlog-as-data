---
id: SKILL-236
title: preflight resolve : échec sur dépôt ambigu sans --repo, gate (i) de mature supprimée
type: ticket
status: shipped
priority: must
kind: feature
blockedBy: SKILL-234
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-11-19
---

# SKILL-236

## Problème

Quand un id de ticket existe dans deux dépôts (celui de la session et
`$HOME/.claude`), `preflight resolve` retient le dépôt de la session et rend
`ambiguous: true`. `commands/mature.md` transforme ce champ en gate : un bandeau
« (i) dépôt ambigu » suivi de « Procéder ? (oui / non) ». C'est le seul signal de
cette gate, et le skill lui consacre une cinquantaine de lignes, clauses de
non-contradiction comprises (taille issue d'un audit délégué, à recompter).

Le traitement n'est pas uniforme : `commands/sdd-run-lot.md`, § Étape 0, traite la
même ambiguïté comme une anomalie qui arrête la passe (« la passe ne répond pas à
une gate (i) dépôt ambigu à la place de l'utilisateur »).

Arbitré avec l'utilisateur le 2026-11-19 (revue du workflow SDD, proposition 2e) :
l'outil refuse au lieu que le skill demande. Sans `--repo`, `resolve` échoue sur
un id ambigu, en nommant les deux copies ; la gate (i) disparaît de `/mature`.

Conséquence acceptée : l'utilisateur ne répond plus « oui », il relance avec
`--repo`.

À recenser à la maturation : tous les lecteurs du champ `ambiguous`
(`/mature`, `/sdd-run-ticket`, `/sdd-run-lot`, et `tools/sdd/points-d-arret.json`
si la gate y est déclarée).

## Décision

**D1 — `resolve` échoue sur un id ambigu sans `--repo`.** Le cas est exactement
celui où `ambiguous` vaut aujourd'hui `true` (`preflight.mjs:800-805`) : l'id
existe dans la session **et** dans `$HOME/.claude`, et les deux arbres n'ont pas
le même `git-common-dir`. Une session dans `$HOME/.claude` ou dans un de ses
worktrees, ou hors dépôt git, n'est jamais ambiguë (garde l.187 et tests P2, P7 :
`__tests__/sdd-preflight-coherence.test.js:435-450`, `478-491`) : ces cas ne
changent pas. Code de sortie `1`, comme un id introuvable, et un message qui
nomme les deux copies (chemin absolu de chaque spec) et les deux relances
possibles (`--repo "<session>"`, `--repo "$HOME/.claude"`).

**D2 — Le champ `ambiguous` est retiré du JSON.** Sur une sortie réussie il
vaudrait toujours `false` : un champ inerte se lit comme une donnée. Ses
lecteurs sont recensés ci-dessous et tous traités.

**D3 — Les deux gates (i) disparaissent, pas seulement celle de `/mature`.**
`commands/sdd-run-ticket.md` § Étape 5 porte la même gate, armée par le même
champ (l.428-446). Sans le champ, elle est du code mort. `/sdd-run-lot`
§ Étape 0 traite déjà l'ambiguïté en anomalie : elle devient un cas du relais
« `resolve` sort en code non nul : relaie son message tel quel ».

**D4 — `/mature` n'a plus de gate au § Récap.** La liste fermée des signaux ne
comptait que `(i)` (`commands/mature.md:766-767` ; `SIGNAUX_MATURE`,
`__tests__/recap-bandeau-gate-coherence.test.js:275`). Le bandeau reste, non
interrogatif ; l'appareil de la gate (bloc, règle de réponse, « ce qu'oui
autorise », clauses « quand la gate est armée ») est retiré. Le seul arrêt
bloquant restant du skill est l'arbitrage de l'Étape 3, et la phrase « la gate
du § Récap … en est un second » (l.376-379) est réécrite en conséquence.

Recensement des lecteurs, rejouable par
`grep -rn "ambiguous\|dépôt ambigu\|(i)" commands steps tools docs __tests__ | grep -v "tools/backlog"`
(au 2026-11-19) : `commands/mature.md` (§ Arguments l.122-127, Étape 1 l.180-183,
§ Récap l.829-877 et clauses éparses), `commands/sdd-run-ticket.md` (l.143,
170-180, 428-446), `commands/sdd-run-lot.md` (l.76-78, 407-412),
`tools/sdd/points-d-arret.json` (l.73, 75, 76, 113, 132, 230),
`steps/mature-challenge.md:143-144`, `steps/mature-inventaire.md:53-54`,
`docs/mature.md` (M11, M13, M14, M15, l.57-68), et `tools/sdd/preflight.mjs`
(producteur). Après SKILL-234, s'y ajoute le verbe `lot` de `preflight`, qui
traite `ambiguous` en anomalie : il relaie désormais l'échec de `resolve`.

## Portée

1. **`tools/sdd/preflight.mjs`** — `mainResolve` (l.738-858) : D1 et D2 ; le
   calcul (l.792-805) devient la condition d'échec ; les commentaires qui
   nomment le champ (l.174 « en tire `ambiguous` », l.736 « SKILL-150 y ajoute …
   `ambiguous` », l.832-834 « `ambiguous` arme la gate des deux skills ») sont
   réécrits ou retirés ; le verbe `lot` (SKILL-234, livré avant ce ticket :
   `blockedBy`) relaie l'échec au lieu de lire le champ. Le verbe `deps`
   (SKILL-234) n'est **pas** touché : un bloqueur présent dans deux racines y
   reste résolu au premier trouvé, sans échec — une dépendance n'a pas de
   `--repo` pour lever l'ambiguïté, et la question qu'elle pose ne porte que sur
   un statut.
2. **`commands/mature.md`** — § Arguments : `--repo` ne parle plus de « gate du
   § Récap » mais de la relance demandée par l'échec ; Étape 1 : la phrase sur
   `ambiguous` (l.180-183) remplacée par « un id ambigu fait échouer `resolve`,
   relayé comme un introuvable » — donc, par la règle existante du § Arguments
   (« un id introuvable … fait stopper le lot entier »), un seul id ambigu
   arrête tout le lot, sans rien muter ; Étape 3 (l.376-379) réécrite (D4) ;
   Étapes 4, 5, 6 et § Récap : chaque « et, quand la gate y est armée, la
   réponse à cette gate » retiré ; § Récap : bloc « La gate » (l.829-877) retiré,
   la ligne `Repo` du bandeau n'a plus la variante « ← même dépôt que la
   session » comme illustration d'un signal ; « ⚠️ Coût assumé » reste.
3. **`steps/mature-challenge.md:143-144`**, **`steps/mature-inventaire.md:53-54`**
   — la clause conditionnelle sur la gate retirée.
4. **`commands/sdd-run-ticket.md`** — Étape 1 (l.143, 170-180) : la table des
   champs perd `ambiguous`, la confirmation conditionnée disparaît, l'échec de
   `resolve` est relayé comme un introuvable ; Étape 5 : la gate (l.428-446)
   retirée, le bandeau reste. Taille ≤ `PLAFOND_SKILL`, sans rehausse.
5. **`commands/sdd-run-lot.md`** — Étape 0 (l.76-78) : la précondition
   `ambiguous` fusionnée dans « id introuvable ou ambigu — `resolve` sort en code
   non nul » ; § Ce qui interrompt (l.407-412) : « gate `(i) dépôt ambigu` »
   retirée des arrêts qui posent une question.
6. **`tools/sdd/points-d-arret.json`** — entrées l.73, 75, 76 (mature), 113, 132
   (sdd-run-ticket) retirées ou recalées ; l.230 (sdd-run-lot) : motif mis à
   jour.
7. **`docs/mature.md`** — M11, M13, M14, M15 : chacun reçoit en tête une ligne
   « Supersédé par SKILL-236 : … » quand son objet disparaît (M11 : bandeau et
   gate ; M14 : marquage et armement ; M15 : ce qu'oui autorise) ; M13 garde son
   principe s'il est illustré autrement, sinon même traitement. Les ancres de
   `__tests__/reference-hors-skill-coherence.test.js:237-241` suivent.
8. **Bandeaux de supersession** — `specs/skill-150.md` D2, D3, D4 (l.133, 151,
   162 : « La section « La gate » survit dans les deux skills ») ; liste
   complétée par `grep -ln "ambiguous\|dépôt ambigu" specs/*.md` au moment
   d'implémenter (aujourd'hui : 134, 150, 153, 157, 171), chaque section
   renversée recevant son bandeau d'une ligne. Les tests G3, R141.5, R142.5 de
   `recap-bandeau-gate-coherence` qui imposent ces bandeaux suivent.
9. **Tests** — `sdd-preflight-coherence` (P1 inversé ; P5 l.1001-1006 et l.1042
   adaptés au retrait du champ) ; `recap-bandeau-gate-coherence` (R2, R3, R8 et
   `CONDITION_GATE`, R139.5-8, R140.x, R141.x, R142.x, G2, G4, RB-F1 : réécrits
   sur l'absence de gate ou retirés, chaque retrait nommé au rapport) ;
   `points-d-arret-coherence` T9a ; `sdd-turn-boundaries-coherence:147` ;
   `sdd-run-lot-coherence` L11 ; `mature-skill-coherence` MAT13/MAT46 (les
   commentaires l.538 et l.2243 qui disent « survit dans le bloc de GATE ») ;
   `skill-size-ceiling-coherence` l.618-620 (commentaire du tableau des champs
   et de la confirmation conditionnée). Cette liste n'est pas close : le constat
   qui fait foi est `npm test`, chaque test rougi hors liste nommé au rapport.

Numéros de ligne de ce ticket : relevés le 2026-11-19, avant SKILL-233, 234 et
235 (qui touchent `sdd-run-ticket.md`, `sdd-run-lot.md`, `preflight.mjs` et
`points-d-arret.json`) ; l'ancre qui fait foi est le titre de section ou la
locution citée.

## Hors-scope

- Une désambiguïsation interactive (proposer les deux copies et choisir) :
  écartée par l'arbitrage, l'utilisateur relance avec `--repo`.
- Un troisième dépôt scanné par défaut : `resolve` ne scanne que la session et
  `$HOME/.claude`, inchangé.

## Tests

Fichier existant par sujet : `__tests__/sdd-preflight-coherence.test.js`.

- **P1 inversé** : id présent dans la session (dépôt git A) et dans le harnais
  (dépôt git B, via `setHome`) → code `1`, stdout vide, stderr contient les deux
  chemins absolus de spec et `--repo`.
- Même id avec `--repo` sur l'une ou l'autre racine → code `0`, `targetRoot`
  = cette racine.
- P2 (worktree de la même racine), P7 (session hors git), harnais seul : code
  `0`, inchangés sauf l'absence du champ.
- Le JSON de `resolve` ne contient plus la clé `ambiguous` (P5).
- Mutation-témoin : rétablir le retour `0` dans le cas ambigu fait rougir P1.
- `lot` (SKILL-234) sur un id ambigu → anomalie dont le message est celui de
  `resolve` (le cas existant « id ambigu → anomalie » de SKILL-234 est mis à
  jour, pas dupliqué).
- `deps` : bloqueur présent dans la racine cible et dans `$HOME/.claude` →
  statut relu dans la racine cible, aucun échec (non-régression).
- Prose : `commands/mature.md` ne contient plus `Procéder ?` ni
  `dépôt ambigu` ; `commands/sdd-run-ticket.md` § Étape 5 non plus ;
  `commands/sdd-run-lot.md` ne contient plus `gate \`(i)`.

## Vérification

```bash
npx vitest run sdd-preflight recap-bandeau-gate points-d-arret sdd-turn-boundaries sdd-run-lot mature-skill reference-hors-skill skill-size-ceiling
npm test
grep -rnw "ambiguous" commands steps tools/sdd/preflight.mjs tools/sdd/points-d-arret.json
```

Le dernier `grep` ne rend **aucune ligne**. `docs/` et `specs/` en sont exclus :
ils gardent, sous bandeau de supersession, la trace datée du champ.

## Challenge

Maturation du 2026-11-19, dosage cas 2 (archi · sceptique) ; numéros propres à
ce ticket. Toutes les issues : préco non contestée.

1. Critère du `grep` de vérification non binaire, commentaires l.174/l.736 hors
   Portée — révisée : zéro ligne attendue, commentaires dans la Portée 1.
2. `skill-size-ceiling-coherence` l.618-620 non listé — révisée, liste
   déclarée non close.
3. Cas `lot` conditionnel malgré `blockedBy: SKILL-234` — révisée :
   inconditionnel.
4. Lot de `/mature` dont un seul id est ambigu — révisée : tout le lot s'arrête
   (règle existante de l'id introuvable).
5. Effet sur `deps` non tranché — révisée : `deps` inchangé, premier trouvé,
   testé en non-régression.
6. Numéros de ligne relevés avant les autres tickets du lot — révisée (note de
   datation).
