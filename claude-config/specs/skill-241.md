---
id: SKILL-241
title: analyse des mesures de revue : asymétrie du relecteur C et frontière light / deep
type: ticket
status: shipped
priority: should
kind: feature
exec:
  model: opus
  effort: high
  review: light
  matured: 2026-11-20
---

# SKILL-241

## Problème

Une lecture rapide des enregistrements de cycles (dépôt `sdd-metrics`, dossier
`cycles/`, 1 343 fichiers au 2026-11-19 ; champs `dosage`, `reviewers`,
`findings[].reviewers`, `findings[].severity`) a fait sortir deux observations
que personne n'a expliquées.

**1. Le relecteur C trouve seul deux fois plus que A.** Sur les 383 cycles `deep`
à trois relecteurs, les findings attribués à un seul relecteur se répartissent :
A 330, B 378, C 650. Cause inconnue : un prompt d'appel différent, ou un artefact
de l'attribution des lettres par l'agrégateur.

**2. Un relecteur seul manque souvent un bloquant.** Sur ces mêmes cycles, 172
des 398 findings « bloquant » ne sont vus que par un relecteur, et dans 111 des
184 cycles qui portent un bloquant, le relecteur A seul en aurait manqué au moins
un. Or le dosage `light` (956 cycles) n'a qu'un relecteur. La frontière
`light` / `deep` (`commands/backlog.md`, « Quand choisir `deep` ») est-elle au
bon endroit ?

Réserves sur ces chiffres, à lever par l'analyse : la sévérité est déclarée par
le relecteur, pas vérifiée ; une partie des findings n'a pas de sévérité (schémas
anciens) ; aucun dédoublonnage par ticket ; les populations de tickets `light` et
`deep` diffèrent, donc le point 2 ne se transpose pas tel quel.

Arbitré avec l'utilisateur le 2026-11-19 (revue du workflow SDD) : ouvrir un
ticket d'analyse. Le livrable est un constat écrit, pas un changement de skill ;
tout changement de dosage qui en découlerait est un autre ticket.

À trancher à la maturation : où vit le livrable (un précédent existe dans
`sdd-metrics/analyses/`, alors que ce ticket est ouvert dans `claude-config`).

Écartée au même arbitrage, à ne pas rouvrir ici : l'expérience d'un relecteur
d'un autre modèle (proposition 6b). L'observation 1 devrait de toute façon être
expliquée avant, sans quoi elle serait illisible.

## Décision

**Constats d'entrée (2026-11-20).**

- Les enregistrements de cycles **ne sont pas versionnés** :
  `git -C "$HOME/sdd-metrics" ls-files cycles | wc -l` rend `0`, et `cycles/`
  n'est pas ignoré (`git -C "$HOME/sdd-metrics" check-ignore -v cycles/2026-11` ne
  rend rien) — il est simplement non suivi. Le corpus est local, périssable, et
  grandit en continu (1 353 fichiers le 2026-11-20 contre 1 343 la veille, par
  `ls "$HOME/sdd-metrics"/cycles/*/ | wc -l` — instrument à rejouer, pas le chiffre).
- `$HOME/sdd-metrics/README.md` porte une modification non commitée
  (`git -C "$HOME/sdd-metrics" status --porcelain`) ; elle n'appartient pas à ce
  ticket.
- Le README de `sdd-metrics` range les analyses ponctuelles sous `analyses/` :
  une note datée et figée, ses données reconstituées, ses scripts sous
  `analyses/scripts/` marqués **jetables** (§ « Ce qui vit ici » et « Ce qui ne
  vit pas ici »). Précédent : `analyses/2026-10-03-dette-vs-process.md`.
- Les lettres de relecteur naissent ainsi (`commands/sdd-run-ticket.md`, § Étape
  6.6, « Source de cette attribution ») : en `light`, `A` pour tout finding ; en
  `deep`, la correspondance `Rapport → unique` de l'Étape 6.4.5
  (`steps/review-deep.md`) donne le relecteur 1, 2 ou 3, dans l'ordre des chemins
  de rapport que l'orchestrateur a attribués à l'Étape 6.3.

**D1 — Le livrable vit dans `sdd-metrics/analyses/`, hors du cycle
`/sdd-run-ticket`** (arbitré au challenge, item 1, préco acceptée par
l'utilisateur). Motifs : le README de `sdd-metrics` désigne ce domicile et y
cantonne les scripts jetables ; les données par cycle (tickets, projets tiers)
restent hors de `claude-config`, poussé sur GitHub. Écarté : `claude-config`,
`docs/analyses/`, qui contredisait ce README et y faisait entrer des scripts non
testés et des données de projets tiers.

Conséquence assumée : ce ticket **ne passe pas par `/sdd-run-ticket`** — un
implémenteur cross-repo n'écrit que dans le worktree de `claude-config`, et
`send.mjs` n'intègre pas `sdd-metrics`. L'analyse se fait à la main, dans une
session ouverte pour elle ; ses fichiers neufs sont commités dans `sdd-metrics`
(`docs(analyses): …`, sur le modèle de l'historique de ce dépôt,
`git -C "$HOME/sdd-metrics" log --oneline`) **sans** embarquer la modification
préexistante de `README.md` (commit par chemins nommés). Le statut du ticket est
ensuite posé à la main dans `claude-config` (`set SKILL-241 status=…`), correction
légitime d'un ticket livré hors `/sdd-run-ticket` (`CLAUDE.md` global, § Backlog).
Un `/sdd-run-lot` qui le contient doit le **sauter** : le lancer créerait un
worktree et un implémenteur dans le mauvais dépôt.

**D2 — Format repris du précédent.** Sous `$HOME/sdd-metrics/analyses/` :
`<date>-relecteurs-et-dosage.md` (note figée — « une nouvelle mesure fait une
nouvelle note »), `<date>-relecteurs-et-dosage.rows.json` (données reconstituées),
`scripts/<date>-*.mjs` (jetables, en-tête qui le dit) ; `<date>` = jour de
l'analyse, `AAAA-MM-JJ`. Node plutôt que Python : seul interpréteur que le harnais
suppose.

**D3 — Corpus figé et rejouable.** Coupure : une borne `writtenAt` écrite dans la
note (l'instant de l'analyse). Le `.rows.json` liste chaque cycle retenu (nom de
fichier, ticket, dosage, schéma, compteurs utiles). Les scripts prennent **cette
liste** en entrée quand elle existe, et ne relisent pas `cycles/` en entier : un
rejeu tardif retrouve les mêmes chiffres malgré les fiches arrivées depuis. Les
compteurs du § Problème (1 343, 383, A 330 / B 378 / C 650, 172 / 398, 111 / 184,
956) sont l'état observé au 2026-11-19 : **re-mesurés**, jamais recopiés ; tout
écart est dit.

**D4 — Question 1 : l'asymétrie A / B / C.** La note départage au moins trois
explications, chacune avec le constat qui la confirme ou l'infirme :

- **artefact d'attribution** — la correspondance de l'Étape 6.4.5 range-t-elle
  vers le relecteur 3 ce qui n'est pas attribuable sans ambiguïté ?
- **prompt d'appel différent** — les trois appels de l'Étape 6.3 diffèrent-ils
  autrement que par le chemin de rapport ? Lu **dans la version du skill en vigueur
  à la date de chaque cycle** (`git -C "$HOME/.claude" log --format='%h %ci' -- commands/sdd-run-ticket.md steps/review-deep.md`,
  puis `git show <sha>:<fichier>`), pas seulement dans l'état actuel ;
- **effet de population** — l'asymétrie tient-elle cycle par cycle (comparaison
  appariée), par projet, par mois et par version de `schema` ?

Issue admise : « non départagé », avec ce qui manquerait pour départager.

**D5 — Question 2 : un relecteur seul manque-t-il des bloquants ?** Conditionnée à
D4 :

- si D4 conclut que les lettres sont un **artefact**, la note ne publie **aucun**
  taux par lettre ; elle mesure ce qu'un relecteur **quelconque** aurait manqué
  (moyenne sur les trois, ou tirage), seule grandeur alors sensée ;
- sinon, la part des cycles à bloquant où chaque relecteur pris seul en aurait
  manqué au moins un, pour A, B et C séparément.

Dans les deux cas, la part des findings `bloquant` vus par un seul relecteur. Chaque
réserve a son traitement écrit : sévérité déclarée (dite, non corrigible) ; sévérité
absente (comptée à part, jamais fondue) ; doublons par ticket (règle explicite, ex.
dernier cycle par ticket, résultat avec et sans) ; **dédoublonnage de
l'agrégateur** (un même défaut éclaté en deux « uniques » gonfle « vu par un seul »
et l'asymétrie — dit comme réserve, borné si un échantillon de registres le
permet) ; populations `light` / `deep` différentes (pas de transposition à `light`,
la note dit ce qu'il faudrait pour la faire).

**D6 — La note constate, elle ne change rien.** Sa conclusion peut recommander un
changement de dosage ou de frontière `light` / `deep` (`commands/backlog.md`,
« Quand choisir `deep` ») : elle le formule comme un ticket à ouvrir, sans
l'ouvrir et sans toucher à un skill.

## Portée

Dans `$HOME/sdd-metrics` uniquement :

1. `analyses/<date>-relecteurs-et-dosage.md` — Question · Corpus et méthode · Q1 ·
   Q2 · Réserves · Conclusion · Rejouer.
2. `analyses/<date>-relecteurs-et-dosage.rows.json` — les cycles retenus (D3).
3. `analyses/scripts/<date>-*.mjs` — scripts jetables (D2).

Dans `claude-config` : seulement le statut de ce ticket, posé par l'outil (D1).
Rien dans `commands/`, `steps/`, `prompts/`, `rules/`, `tools/`, `docs/`.

## Hors-scope

- Tout changement de skill, de dosage ou de frontière `light` / `deep` (D6) : un
  autre ticket.
- L'expérience d'un relecteur d'un autre modèle (proposition 6b), écartée à
  l'arbitrage du 2026-11-19.
- Versionner le corpus `cycles/` de `sdd-metrics`, et la modification préexistante
  de son `README.md`.
- Mesurer ce que les relecteurs ont **manqué** au-delà de ce que les autres ont vu :
  limite du schéma, écrite dans le README de `sdd-metrics`.

## Tests

Sans objet — livrable de constat, hors du cycle `/sdd-run-ticket` (D1) : aucun code
de harnais n'est modifié, les scripts sont jetables par la règle du README de
`sdd-metrics`, et ce dépôt n'a pas de suite de tests.

## Vérification

1. Chaque script de `analyses/scripts/` rejoué sur le `.rows.json`, ses sorties
   comparées aux chiffres de la note : aucun chiffre de la note qui ne sorte d'un
   script ou du `.rows.json`.
2. Cohérence interne : les compteurs par relecteur, par sévérité et par cycle se
   recomposent (sommes égales aux totaux annoncés).
3. `git -C "$HOME/sdd-metrics" show --stat HEAD` ne nomme que les fichiers de la
   § Portée (le `README.md` préexistant n'y figure pas).

## Challenge

Passe `/mature` du 2026-11-20, lot SKILL-237 · SKILL-238 · SKILL-241, cas 2
(lentilles archi et sceptique). Numérotation unique du lot.

- **1 (à trancher)** — domicile du livrable : `claude-config/docs/analyses/`
  contredisait le README de `sdd-metrics` et y versionnait des données de projets
  tiers. **Révisée** : `sdd-metrics/analyses/`, hors `/sdd-run-ticket` (D1) —
  **tranchée par l'utilisateur** (préco (b)).
- **20** — description fausse des gardes de forme de `docs/`. **Sans objet après
  l'item 1** : la note ne vit plus dans `claude-config/docs/` — préco non
  contestée.
- **21** — coupure « présents le jour de l'analyse » non rejouable. **Révisée**
  (D3 : borne `writtenAt`, scripts sur la liste du `.rows.json`) — préco non
  contestée.
- **22** — prompts lus dans leur état actuel pour des cycles d'août à novembre.
  **Révisée** (D4 : version git à la date du cycle) — préco non contestée.
- **23** — Q2 par lettre insensée si Q1 conclut à un artefact. **Révisée** (D5
  conditionnée à D4) — préco non contestée.
- **24** — réserve manquante sur le dédoublonnage de l'agrégateur. **Révisée**
  (D5) — préco non contestée.
