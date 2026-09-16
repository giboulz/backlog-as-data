---
id: SKILL-11
title: Fences du template relecteur : deux sections de l orchestrateur avalees dans un bloc de code
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: think
  review: light
  matured: 2026-07-21
---

# SKILL-11 — Deux sections de l'orchestrateur avalées par une fence

## Problème (mesuré, 2026-07-21)

En **CommonMark strict**, une fence fermante ne peut pas porter d'info-string :
` ```bash ` **n'est pas** une fermeture valide de ` ``` `. Un bloc ouvert à trois
backticks qui contient un extrait ` ```bash ` n'est donc refermé qu'au prochain
` ``` ` **nu** — en avalant tout ce qui sépare les deux.

Le **template relecteur** de `commands/sdd-run-ticket.md` est dans ce cas. Deux
sections de niveau **orchestrateur** — pas du contenu de template — s'y trouvent
absorbées :

| Ligne | Section avalée |
|---|---|
| ~1215 | `### Les 4 axes (à injecter en <AXES>)` |
| ~1250 | `## Étape 6.4 — Contrôle d'intégrité (c'est TOI qui constates)` |

Vérifié par simulation des règles CommonMark sur le fichier livré. Ces deux titres
disparaissent de la structure du document : invisibles dans la table des matières,
rendus en texte inerte, noyés dans un bloc de code qui n'a rien à voir avec eux.

**Dette préexistante** : le défaut est antérieur à [[SKILL-09]], qui l'a
correctement classé E2 et signalé sans y toucher (il a réparé au passage
`## Étape 6.1`, qui souffrait du même mal, parce que celui-là était dans son
périmètre).

## Pourquoi ça compte

`## Étape 6.4` est le **contrôle d'intégrité** — l'étape où l'orchestrateur
constate qu'aucun relecteur n'a écrit dans le worktree. C'est une des trois preuves
sur lesquelles repose l'attestation de [[SKILL-06]].

**Scénario** : un lecteur — humain sur GitHub, ou agent parcourant la structure du
document — ne voit pas cette étape comme une étape. Il enchaîne 6.3 (spawn) sur 6.5
(reprise), en sautant le seul contrôle qui garantit que la revue s'est déroulée sans
écriture parasite. La gate perd sa preuve, silencieusement.

## D1 — Le correctif

Passer la fence **ouvrante et fermante** du template relecteur à **quatre
backticks**, contenu strictement inchangé. C'est exactement le remède appliqué par
[[SKILL-09]] à ses propres blocs, et il est validé : une fence à quatre backticks
n'est refermée que par quatre backticks nus, donc les ` ```bash ` internes
redeviennent du contenu.

⚠️ **Le template relecteur est figé** ([[SKILL-06]] D4). On change ses **délimiteurs**,
pas un mot de son contenu. Si tu te retrouves à reformuler quoi que ce soit à
l'intérieur, tu es sorti du périmètre — **arrête et signale**.

⚠️ **Piège récursif** : tu corriges un problème de fences dans un fichier saturé de
fences imbriquées. **Vérifie par simulation, pas à l'œil.** L'œil ne compte pas les
backticks sur 1600 lignes.

## D2 — Balayer, ne pas se limiter aux deux connus

Les deux occurrences ci-dessus sont celles qu'on a trouvées. Le fichier fait ~1600
lignes et a été réécrit trois fois aujourd'hui.

**Simule les règles CommonMark sur le fichier entier** et liste **tous** les titres
de niveau `##`/`###` qui se retrouvent à l'intérieur d'un bloc.

⚠️ **Tous ne sont pas des défauts.** Les templates de prompt contiennent
légitimement leurs propres titres (`## Étape 0`, `## Discipline SDD`, `## Format de
sortie IMPOSÉ`…) : ceux-là **doivent** rester dans leur bloc. Le défaut, c'est un
titre de **niveau orchestrateur** — une étape du skill lui-même — piégé dans un
bloc. Distingue les deux, et **dis** dans ton rapport lesquels tu as classés
légitimes et pourquoi.

## D3 — Ne pas déborder

- Ne pas toucher au **contenu** des templates ([[SKILL-06]] D4).
- Ne pas « améliorer » la structure du fichier au passage : son découpage en
  fichiers séparés est **parqué** ([[SKILL-09]] hors périmètre).
- Ne pas ajouter de contrôle automatisé de fences : ce serait utile mais c'est un
  autre ticket. ⚠️ **Signale-le** si tu penses qu'il faut l'ouvrir — le mentionner
  vaut mieux que l'improviser ici.

## Tests

- `npm test` vert (133 attendus au départ, cf. [[SKILL-09]]).
- **Preuve avant/après** : la simulation CommonMark doit lister les deux sections
  comme avalées **avant**, et ne plus les lister **après**. Sortie réelle à l'appui
  dans le rapport — c'est la seule preuve recevable, le raisonnement ne suffit pas.
- Le compte de blocs `bash` détectés par F2 ne doit **pas** chuter : si passer à
  quatre backticks fait disparaître des blocs du périmètre du test, on a échangé un
  défaut de rendu contre un trou de couverture. **Vérifier et rapporter ce compte.**

## Hors périmètre

- Le contenu de tout template.
- Toute autre non-conformité Markdown (tables, listes imbriquées) : signaler, ne pas
  corriger.
