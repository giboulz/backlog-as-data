## Étape 4 — Ouverture d'un ticket : régime (d) et ticket traitant

Ce fichier porte le corps de deux sous-sections de l'Étape 4 de
`commands/mature.md` : « Régime (d) » et « Le ticket traitant ». On le lit quand
un arbitrage de l'Étape 3 ferme en régime (d), **ou** produit du travail qui
exige un ticket traitant. Le tableau de la gate de fermeture, son paragraphe
« sur place » et les deux commandes `escalations close` restent dans
`commands/mature.md`, § Étape 4.

**Substitutions déjà résolues à l'entrée de ce fichier** : `<NOUVEL_ID>`,
`<TITRE_TICKET>`, `<NOUVEL_ID_TRAITANT>`, `<TITRE_TICKET_TRAITANT>`,
`<DEPOT_OUVERTURE>` et `<RACINE_CIBLE>` sont définis dans `commands/mature.md`, § Substitutions — ils
ne sont pas redéfinis ici.

### Régime (d) — l'id du `SKILL-NN` est alloué au moment de l'ouverture

⛔ **N'invente aucun id, et n'en pré-écris aucun** : surtout pas dérivé d'un `list`
lu plus tôt dans la conversation — entre les deux, une session parallèle peut avoir
pris le numéro, et l'attente bloquante de l'Étape 3 rend ce délai arbitrairement
long. Constate le **prochain libre** juste avant d'appeler `new`, jamais avant
l'arbitrage.

```bash
cd "$HOME/.claude" && ls specs/skill-*.md | sort -V | tail -3
cd "$HOME/.claude" && node tools/backlog/backlog.mjs new "<NOUVEL_ID>" --title "<TITRE_TICKET>" --priority should
```

⚠️ **`<NOUVEL_ID>` est un trou, pas une valeur.** L'outil accepte n'importe quel
identifiant bien formé et créerait, ici, un ticket réel dans le checkout **live** de
la config globale — celui que le harnais a chargé pendant que tu travailles.

`new` refuse de trois façons, et **une seule** propose une issue :

| Refus | Ce que tu fais |
|---|---|
| `… existe déjà sur main — prochain id libre : …` | **reprends l'id qu'il propose**, sans incrémenter de toi-même |
| `… existe déjà` — un ticket du dépôt porte cet id | **re-constate** le prochain libre, puis rejoue `new` : aucun id n'est proposé ici |
| `… existe déjà sur le disque` — le fichier existe sans ticket découvert | idem : **re-constate**, puis rejoue |

Dans les deux derniers cas l'outil ne propose rien, et « re-constater puis rejouer »
est l'issue — elle ne contredit pas l'interdit ci-dessus, puisque c'est encore
l'outil qui arbitre, jamais un compteur mental.

C'est la **seule mutation du régime (d)** dont la cible est **fixe** (toujours
`$HOME/.claude`, jamais `<RACINE_CIBLE>`) — `<DEPOT_OUVERTURE>` en donne la
définition unique (`commands/mature.md`, § Substitutions), reprise ici sans être
redite. Elle laisse **trois** artefacts non commités dans `$HOME/.claude` — le
§ Récap avant effets de bord de `commands/mature.md` dit lesquels.
Le bloc de constat d'id ci-dessus (`ls specs/skill-*.md`) est lui aussi **borné
au régime (d)** : c'est un motif de nom propre à `$HOME/.claude`, pas au dépôt du
ticket traitant ci-dessous.

### Le ticket traitant — ouvert par l'arbitrage, pas par une gate

Quand l'arbitrage de l'Étape 3 produit du **travail** plutôt qu'une simple
fermeture, le `--by` de `escalations close` (`commands/mature.md`, § Étape 4,
commande de fermeture) désigne un ticket qui
n'existe pas encore. Il s'ouvre par `new`, **avant** le `close` (colonne de
droite du tableau de la gate de fermeture, `commands/mature.md`, § Étape 4) et **avec la même discipline d'allocation d'id que
le régime (d)** (constat du prochain libre juste avant l'appel, reprise de l'id
proposé en cas de refus), sous les placeholders `<NOUVEL_ID_TRAITANT>` /
`<TITRE_TICKET_TRAITANT>` — distincts de `<NOUVEL_ID>` / `<TITRE_TICKET>` du
régime (d), pour la raison donnée à `commands/mature.md`, § Substitutions : les deux `new` peuvent
coexister dans la même passe. Sa cible n'est **pas** fixe : `<DEPOT_OUVERTURE>`
en donne la définition (`commands/mature.md`, § Substitutions) ; le prochain id libre se constate
**dans ce dépôt-là**, sur son propre motif de nom.

⛔ Ce ticket-là **n'est pas** le `SKILL-NN` du régime (d) : il n'est exigé par
**aucune** gate, il est **choisi** par l'arbitrage. Les deux peuvent coexister
dans une même passe — une escalade fermée en (d) faute de diagnostic, une autre
fermée par un ticket traitant qui porte la correction — et le § Récap avant
effets de bord de `commands/mature.md` montre alors les deux lignes.
