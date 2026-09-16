---
id: SKILL-01
title: Adopter le backlog-as-data sur claude-config : regle de propriete des artefacts globaux
type: ticket
status: shipped
priority: should
---

# SKILL-01 — Adoption backlog + règle de propriété des artefacts globaux

## Problème

`claude-config` (ce repo, `~/.claude`) portait des artefacts — les skills
`commands/*.md` — sans jamais porter les **décisions** qui les façonnent.

Cas déclencheur (2026-07-20) : la **gate de revue** de `/sdd-run-ticket` a été
conçue et livrée sous le ticket `INFRA-31` du repo **whereismycard**, alors que son
unique livrable est `commands/sdd-run-ticket.md`, **ici**. Conséquences vécues :

- rien dans `commands/sdd-run-ticket.md` ne pointe vers sa spec — qui lit le fichier
  et se demande « pourquoi E2 est défini comme ça ? » n'a aucun chemin ;
- le ticket n'a jamais pu être promu par les hooks (aucun commit `feat(INFRA-31)`
  ne pouvait atterrir sur le main de whereismycard) : statut posé **à la main** ;
- le `/send` du sous-agent SDD ne pouvait rien transporter → le livrable a été édité
  manuellement par l'orchestrateur, hors de tout cycle.

Un ticket dont l'artefact vit dans un autre repo que sa spec est **sans domicile**.

## Règle de propriété

Le critère est **où vit l'artefact**, pas qui l'a écrit ni qui s'en sert.

| Artefact | Repo propriétaire | Scope | Vérification |
|---|---|---|---|
| `lib/backlog/`, `scripts/`, le code dont le bundle est compilé | **whereismycard** | `INFRA-NN` | tests unitaires (`npm test`) |
| `commands/*.md` (skills globaux), `CLAUDE.md` global, config de ce repo | **claude-config** | `SKILL-NN` | manuelle (pas de runner ici) |

Le premier n'est pas un choix : l'`ADOPTION_README` du bundle pose déjà que
« whereismycard reste la **source canonique** du code (`lib/backlog/`) ». Le bundle
`tools/backlog/backlog.mjs` versionné ici est un **artefact compilé**, jamais édité
à la main — il arrive par `npm run backlog:install` depuis whereismycard. Il n'a
donc pas de ticket propre ici ; c'est le ticket `INFRA-NN` qui l'a produit.

Relecture des tickets du 2026-07-20 sous cette règle :

- `INFRA-30` (champ `exec.review` dans `lib/backlog/`) → whereismycard ✅
- `INFRA-32` (`--review` requis dans `cmdMature`) → whereismycard ✅
- `INFRA-31` (gate de revue, pur `commands/*.md`) → **aurait dû être `SKILL-NN` ici** ❌

## Ce qui est livré

1. **`backlog init`** sur ce repo → `.gitattributes` (`backlog.json text eol=lf`),
   `backlog.json`, `specs/`.
2. **`.claude/deploy.md`** portant `## Deploy: push`. Ce repo n'a pas de cible de
   déploiement : le remote (`giboulz/claude-config`) **est** la livraison. `/send`
   pose donc `shipped` lui-même et pousse — aucun `/deploy` derrière.
   ⚠️ Le chemin est bien `~/.claude/.claude/deploy.md` : la convention lit
   `<racine-repo>/.claude/deploy.md`, et la racine est ici `~/.claude`. Redondant à
   l'œil, correct pour le parseur.
3. **Scope `SKILL-NN`** pour tout ticket dont le livrable est un skill.

## Ce qui n'est PAS fait, et pourquoi

- **`INFRA-31` n'est pas rapatrié.** Il est `merged` dans whereismycard, avec son
  historique de commits et ses amendements. Le rejouer ici falsifierait deux
  historiques pour un gain nul. Il reste la trace de conception de la gate ; ce
  ticket-ci est la trace de la **règle** qui empêche que ça se reproduise.
- **Pas de test automatisé.** Aucun runner dans ce repo. Le SDD y est donc
  spec → modification → **vérification manuelle**. Ce n'est pas une dégradation :
  c'est déjà exactement ce qu'était `INFRA-31`.

## Limite connue

`/admin/planning` (le board de whereismycard) ne lit que `backlog.json` **de
whereismycard**. Les tickets `SKILL-NN` sont donc **invisibles du board** — ils se
consultent en terminal :

```bash
cd ~/.claude && node tools/backlog/backlog.mjs list
```

Accepté en l'état : le volume de tickets skill est faible et leur cycle est court.
Si ça devient gênant, la piste est une lecture multi-repo côté board, pas un
rapatriement des specs.
