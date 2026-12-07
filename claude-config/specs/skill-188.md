---
id: SKILL-188
title: Maturation : une clause de non-régression grepe aussi les specs des tickets en vol
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-19
---

# SKILL-188

## Problème

Vécu sur whereismycard, CICD-03 (2026-10-19). La § Tests de sa spec affirmait :
« Aucun autre test ne pointe `core.hooksPath` (`git grep -n hooksPath -- __tests__`) ».
Le moyen de constat était cité (contrôle 7) et rendait juste à la maturation
(`5583d265`, 21:59). Mais la spec de CICD-02, maturée à 21:51 (`a5fce230`) et
alors `wip`, prescrivait un `__tests__/infra/pre-commit-hook.test.ts` qui câble
ce même `.githooks/` (`specs/cicd-02.md:255`). Ce test est arrivé sur `main` à
22:29. Il a rougi sous le hook de CICD-03, et l'implémenteur a dû retoucher un
fichier hors du § Portée fermé. Deux escalades E1 ont suivi, fermées sur place
avec le diagnostic 1 (`specs/cicd-03.md` § Escalades).

Le contrôle 1 dit « Grep le nom […] sur tout le dépôt ». Ici, le grep a été
borné à `__tests__`, l'endroit où vit l'**état présent** du code. Or un énoncé
de non-régression parle de l'état au moment du **codage**, et les tickets
`todo`/`wip` dont la spec cite le même nom sont ceux qui peuvent le rendre faux
entre-temps. La méthode ne dit pas qu'il faut grepper `specs/` pour voir ces
porteurs **futurs**, ni que faire quand on en trouve un : le nommer dans la
clause, ou poser un `blockedBy`.

## Décision

**D1 — Le contrôle 1 couvre les porteurs futurs.** Son bloc, dans
`rules/maturation.md` (§ « Méthode de maturation »), gagne une prescription :
le grep du nom couvre aussi `specs/`. La spec d'un ticket `todo` ou `wip` qui
cite le même nom est un porteur **futur** : il peut rendre faux, avant le codage,
un énoncé vrai à la maturation (une clause de non-régression, un « aucun autre
X ne … »). Chaque porteur futur trouvé est traité d'une de deux façons :

- **le nommer dans la clause** — elle dit ce que ce ticket changera, et le
  cas qu'elle invalide (même exigence que le contrôle 4) ;
- **ou poser un `blockedBy`** sur lui, quand l'énoncé ne tient qu'une fois ce
  ticket livré. Le champ existe déjà : `commands/sdd-run-ticket.md`, § Étape 4
  (`grep -n blockedBy commands/sdd-run-ticket.md`).

Les tickets `merged`/`shipped` ne sont pas des porteurs futurs : leur code est
déjà dans l'état présent que le grep de code voit. Les `maturing` non plus :
leur spec n'est pas encore un engagement de code.

**D2 — Le titre du contrôle 1 ne change pas.** « Grep le nom, pas seulement ses
porteurs connus. » le dit déjà ; seul son corps s'étend. `CLAUDE.md`, qui
projette les titres, n'est donc pas touché, et l'ancre de vie de
`__tests__/mature-skill-coherence.test.js` (`ANCRES_DE_VIE`) reste verte.

**D3 — Aucun contrôle nouveau.** Il y en a toujours sept : la prescription
complète le contrôle 1, dont c'est le trou exact (le grep borné à l'état
présent). Un huitième casserait le compte « 7 attendus » et la plage « 1 à 7 »
du diagnostic d'escalade, pour un geste qui appartient au premier.

## Portée

Fermée, dans `claude-config` (`$HOME/.claude`) :

1. `rules/maturation.md` — le bloc du contrôle 1 gagne la prescription de D1,
   en lignes de **continuation indentées** (trois espaces), sans ligne vide et
   sans ligne qui commence par `N. **` : `extractControle`
   (`__tests__/commands-shape-coherence.test.js`) borne le bloc sur ces deux
   formes, et `titresDeControle()` (`__tests__/mature-skill-coherence.test.js`)
   compterait un titre de plus. Le reste du fichier ne change pas.
2. `__tests__/commands-shape-coherence.test.js` — un `it` nouveau, voisin de
   celui qui garde déjà le contrôle 1 (« le contrôle 1 prescrit de chercher LE
   NOM de l'entité, commentaires compris »), § Tests.
3. `__tests__/skill-size-ceiling-coherence.test.js` — `PLAFOND_RULES`
   **seulement si** la mesure le franchit. État observé à la maturation : 9016
   octets pour un plafond de 9657 (instrument : `mesureDossier()` du même
   fichier ; rejouable par
   `node -e "const fs=require('fs');console.log(Buffer.byteLength(fs.readFileSync('rules/maturation.md','utf8').replace(/\r\n/g,'\n')))"`).
   S'il est franchi, rehausser à la valeur exacte mesurée après rédaction, avec
   le paragraphe daté que les rehaussements précédents portent.

**Porteurs constatés** — `git grep -n -E "Grep le nom|porteurs connus|sur tout le dépôt" -- ':!specs'`
dans `$HOME/.claude` rend `CLAUDE.md:37` (titre seul, D2),
`rules/maturation.md:23-26` (le bloc amendé), et deux tests qui restent verts :
`commands-shape-coherence.test.js` (« le nom », « commentaires », « grep » restent
dans le bloc) et `mature-skill-coherence.test.js` (ancre de vie du titre).
`commands/mature.md` ne recopie rien de la méthode (MAT4) : non touché. Les
specs des tickets `todo`/`wip` de ce dépôt ne citent ni `rules/maturation`, ni
« contrôle 1 », ni « Grep le nom » — constaté à la maturation par
`node -e "const b=require('./backlog.json');for(const t of b.tickets) if(['todo','wip'].includes(t.status)) console.log(t.file)" | xargs grep -l -E "rules/maturation|contrôle 1|Grep le nom"`,
à rejouer au codage : aucune ne prescrit de modifier ce bloc.

## Hors-scope

- Un outil qui grepe `specs/` à la place du rédacteur (une sonde des porteurs
  futurs) : la méthode prescrit le geste, elle ne l'automatise pas.
- La projection de la méthode dans d'autres fichiers : les prompts de
  sous-agent ne portent que la portée conventionnelle, pas les sept contrôles.
- Rejouer CICD-03 ou toucher `whereismycard` : ses escalades sont fermées
  (diagnostic 1), le cas n'y sert que de motif.

## Tests

Dans `__tests__/commands-shape-coherence.test.js`, sous le `describe` qui porte
déjà les tests du contrôle 1, un `it` borné au bloc du contrôle 1
(`extractControle(corps, 1)`), sur la même extraction que son voisin :

- **T1** — le bloc nomme `specs/` **et** les statuts `todo` et `wip`. Mutation :
  retirer la phrase de D1 → rouge.
- **T2** — le bloc nomme les deux issues : `blockedBy` **et** le fait de nommer le
  porteur dans la clause (la sous-chaîne « nommer »). Mutation : retirer l'une
  des deux → rouge.
- **T3** — l'assertion est bornée au contrôle 1 : déplacer la phrase sous le
  contrôle 4 laisse T1 rouge. C'est la même borne que le test voisin, pas une
  assertion de plus ; la vérifier par la mutation-témoin.

Restent verts sans retouche, chacun parce que D2/D3 le garantit : le compte
« 7 attendus », la numérotation contiguë 1 à 7, le test « LE NOM … commentaires
compris », l'ancre de vie `Grep le nom, pas seulement ses porteurs connus.`, la
projection des titres dans `CLAUDE.md`. `PLAFOND_RULES` reste vert, rehaussé ou
non (Portée, point 3).

## Vérification

Dans le worktree de `claude-config` : `npm install` (préalable explicite,
`CLAUDE.md` global § Environnement de test), puis `npm test` — suite complète
verte. Mutations-témoins de T1, T2 et T3 rejouées, rouges puis restaurées.
