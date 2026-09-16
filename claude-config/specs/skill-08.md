---
id: SKILL-08
title: Garde de forme aveugle au tilde quote : node avec guillemets echappe au controle
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: think
  review: light
  matured: 2026-07-21
---

# SKILL-08 — Le tilde **entre guillemets** passe à travers la garde

## Problème (mesuré, 2026-07-21)

[[SKILL-07]] a posé un contrôle interdisant `<binaire> ~/…` dans `commands/*.md`.
Son motif : `/([A-Za-z][A-Za-z0-9._-]*)[ \t]+~\//g`, avec `cd` exclu.

Vérifié à la main sur l'état livré :

| Forme insérée dans un `commands/*.md` | Attendu | Constaté |
|---|---|---|
| `node ~/.claude/…/backlog.mjs list` | rouge | ✅ rouge |
| `cd ~/.claude/tools` | vert | ✅ vert |
| `node "~/.claude/…/backlog.mjs" list` | **rouge** | ❌ **vert** |

Le motif exige un tilde **immédiatement** après l'espace. Un guillemet s'intercale
et le contrôle ne voit plus rien.

**Or le tilde entre guillemets n'est expansé par aucun des deux shells** — la forme
est donc tout aussi cassée que la forme nue.

## Pourquoi ce n'est pas théorique

C'est la forme qu'un correcteur produirait **par mimétisme**. La forme portable
retenue par [[SKILL-07]] et `INFRA-37` est `node "$HOME/…"` — **avec** guillemets.
Quelqu'un qui corrige `node ~/…` en gardant le tilde et en ajoutant les guillemets
obtient `node "~/…"` : il croit avoir appliqué la règle, la garde le confirme en
restant verte, et la commande reste cassée.

La garde valide alors précisément la mauvaise correction.

## D1 — Élargir le motif

Tolérer un guillemet simple ou double optionnel entre le binaire et le tilde.

⚠️ **Ne pas se contenter d'ajouter `["']?` sans instruire le corpus.** [[SKILL-07]]
a établi sa portée en listant les non-matchs qu'il fallait préserver :

- la prose (« le bundle vit dans `` `~/.claude/tools/` `` ») — tilde précédé d'un
  backtick ;
- `commands/backlog.md` (`$TOOL = ~/.claude/…`) — `=` sépare le mot du tilde ;
- `~1 Ko`, `~3-5 min` — pas de `/` après le tilde ;
- `cd ~/…` — exclu explicitement, **et il fonctionne**.

Refaire ce travail avec le nouveau motif : vérifier qu'aucun de ces cas ne se met à
rougir. Un élargissement qui produit des faux positifs sera contourné, puis
désactivé — c'est le mécanisme exact qui a vidé F2 ([[SKILL-04]]).

## D2 — Trancher le cas `cd "~/…"`

⚠️ **À vérifier en réel, pas à supposer.** `cd ~/…` fonctionne en PowerShell (vérifié
par [[SKILL-07]] : `cd ~/.claude` puis `Get-Location` → `C:\Users\gibou\.claude`).
Mais `cd "~/…"`, avec guillemets, n'a **pas** été testé.

Deux issues, selon le résultat :

- si `cd "~/…"` **fonctionne** → garder `cd` dans les exclusions, quelle que soit la
  forme ;
- s'il **échoue** → `cd` ne doit plus être exclu **quand le tilde est quoté**, et
  l'exclusion devient conditionnelle à la forme.

Exécuter le test dans PowerShell **et** en Git Bash, et **écrire les sorties** dans
le rapport. C'est le genre d'asymétrie qui ne se devine pas.

## D3 — Ne pas déborder

- Ce ticket ne corrige **aucune** occurrence : à ce jour, aucun `commands/*.md` ne
  porte la forme quotée. Il ferme un trou de **garde**, pas un défaut vivant.
  ⚠️ Si le nouveau motif en révèle une, c'est un **finding**, pas un no-op : la
  corriger et le signaler.
- Ne pas toucher aux autres contrôles (F1-F4) — c'est [[SKILL-04]], livré.
- Ne pas étendre `SCAN_DIRS` à `tools/` : décision prise et documentée par
  [[SKILL-07]] (fichier généré depuis un autre repo).

## Tests

Le contrôle **est** le livrable. Discipline non négociable :

> Pour chaque forme, exécuter réellement la mutation, constater le rouge (ou le
> vert attendu), revenir à l'état initial, et le rapporter.

Matrice minimale à couvrir et à rapporter, une ligne par cas :

| Forme insérée | Attendu |
|---|---|
| `node ~/…` | rouge |
| `node "~/…"` | rouge *(le trou que ce ticket ferme)* |
| `node '~/…'` | rouge |
| `cd ~/…` | selon D2 |
| `cd "~/…"` | selon D2 |
| prose entre backticks | vert |
| `$TOOL = ~/…` | vert |
| `~3-5 min` | vert |

État de départ : **110 tests verts** ([[SKILL-07]]). Le compte doit augmenter, pas
seulement rester vert.

## Hors périmètre

- Toute autre non-portabilité shell (`&&` en PowerShell 5.1, here-strings,
  redirections) : réelle, mais un sujet distinct. **Signaler** si le corpus en
  révèle, ne pas élargir ce ticket.
