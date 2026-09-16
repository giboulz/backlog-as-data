---
id: SKILL-07
title: Messages d erreur de sdd-run-ticket proposent une commande non portable + garde de forme
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: think
  review: light
  matured: 2026-07-21
---

# SKILL-07 — Une commande inexécutable, au pire moment

## Problème (vérifié en réel, 2026-07-21)

PowerShell — le shell **par défaut** de cet environnement — n'expanse **pas** le
tilde dans un **argument** :

```powershell
PS> node ~/.claude/tools/backlog/backlog.mjs help
node:internal/modules/cjs/loader:1459 → MODULE_NOT_FOUND
```

Git Bash l'expanse, ce qui masque le défaut à quiconque teste depuis bash.

`commands/sdd-run-ticket.md` porte cette forme à **deux endroits**, et les deux
sont des **messages d'erreur** :

| Ligne | Contexte |
|---|---|
| ~100 | « Ticket introuvable → `node ~/… list` » |
| ~125 | « Ticket pas maturé → `node ~/… mature …` » |

C'est le pire endroit possible : la commande est proposée **au moment précis où
l'utilisateur est déjà bloqué**. Elle échoue à son tour, avec une erreur Node
opaque qui ne dit rien du vrai problème. Deux impasses au lieu d'une.

Trouvé par les relecteurs de [[SKILL-05]].

## D1 — La forme portable

```bash
node "$HOME/.claude/tools/backlog/backlog.mjs" <cmd>
```

Vérifiée **dans les deux shells** : PowerShell expanse `$HOME` comme bash. Les
guillemets sont obligatoires.

⚠️ **Vérifier soi-même, dans les deux shells, avant de livrer.** Livrer une forme
testée dans un seul shell est exactement la faute qui a produit ce ticket.

⚠️ Ne corriger que les **arguments de commande**. Un tilde dans une phrase
descriptive (« le bundle vit dans `~/.claude/tools/` ») est correct et doit rester :
il n'est jamais exécuté, et il est plus lisible.

## D2 — La garde : un contrôle de forme, pas une correction ponctuelle

> Ce chemin a été renommé par SKILL-10 : `commands-shape.test.js` est cité ici
> délibérément, comme nom mort — compte rendu daté (politique SKILL-72), pas une
> prescription active.

Sans garde, la forme au tilde reviendra — elle est plus courte à écrire et elle
marche dans le shell où on la teste.

Ajouter un contrôle à `__tests__/commands-shape.test.js` : **aucun `commands/*.md`
ne contient `node ~/`**.

⚠️ **Portée à instruire, pas à décréter.** Le motif exact est à établir en lisant
le corpus réel : le contrôle doit attraper un binaire invoqué sur un chemin au
tilde, sans hurler sur la prose descriptive ni sur `cd ~/...` (qui, lui, **marche**
en PowerShell — c'est bien l'argument d'un exécutable qui pose problème, pas le
tilde en soi). Vérifier ce point avant de figer le motif.

**Mutation à exécuter réellement** : réintroduire la forme fautive dans un
`commands/*.md` → constater le rouge → revenir au vert. Le rapporter. Un test qu'on
n'a pas vu rougir ne compte pas.

## D3 — Ne pas déborder

- `commands/backlog.md` résout déjà le chemin par un `node -e` renvoyant un chemin
  **absolu** : correct. Ne pas y toucher.
- Les mêmes occurrences dans `lib/backlog/render-md.ts` et
  `lib/backlog/adoption-readme.ts` appartiennent au repo **whereismycard** :
  c'est `INFRA-37` là-bas (règle de propriété : où vit l'artefact).
- ⚠️ `specs/backlog.md` de ce repo est une **vue générée** : il porte la forme
  fautive parce que `render-md.ts` la produit. Elle disparaîtra d'elle-même au
  prochain `snapshot` **après** qu'INFRA-37 soit livré et le bundle réinstallé.
  **Ne pas l'éditer à la main** — le sentinel l'interdit, et ce serait corriger un
  symptôme.

## Tests

Le contrôle de D2 **est** le livrable testable. Plus :

- `npm test` vert (101 tests attendus au départ, cf. [[SKILL-04]]).
- Le contrôle échoue **avant** le correctif de D1 (il y a bien 2 occurrences à
  attraper) — le vérifier, c'est la preuve que le test n'est pas vacant.

## Hors périmètre

- Toute autre forme de non-portabilité shell (`&&` en PowerShell 5.1, redirections,
  here-strings) : réelle, mais un sujet à part. Si le corpus en révèle, **signaler**
  plutôt qu'élargir ce ticket.
