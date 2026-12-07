---
id: SKILL-202
title: refonte-ecran : l'écran de référence retiré à la question d'entrée est écrit dans regles-et-choix.md
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-30
---

# SKILL-202

## Problème

Ticket traitant de l'escalade E1 (finding 1) de SKILL-200
(`specs/skill-200.md`, § Escalades (D10)), arbitrée le 2026-10-30 : option 1.

`commands/refonte-ecran.md`, § Question d'entrée, régime 4 : quand la réponse
retire un écran de la règle du site, cet écran et sa raison sont écrits dans
`parametres.md`, en promettant que les relecteurs qui lisent la règle ne le
découvriront pas en phase 4. Depuis SKILL-201, `parametres.md` vit dans
`<DOSSIER_ORCHESTRATION>`, que les relecteurs ne lisent pas. Les rôles 3 et 4
lisent `regles-et-choix.md` (et le brief). Le relecteur 3 voit donc tous les
paliers de la règle, un écran de moins dans le brief, et aucune raison : il
signale l'écran manquant.

Arbitrage retenu : la phase 1, qui écrit `regles-et-choix.md` avant de lancer
les relecteurs, y écrit aussi chaque écran de la règle retiré à la réponse,
avec sa raison. La promesse du régime 4 renvoie à ce fichier. Seul
`commands/refonte-ecran.md` change. Le brief (`steps/`, à marge nulle sous
`PLAFOND_STEPS`) est écarté.

## Décision

**D1 — `regles-et-choix.md` porte les écrans retirés.** La phase 1 écrit
`regles-et-choix.md` avant de lancer les relecteurs. Elle y ajoute, à côté des
règles des trois niveaux, chaque écran de la règle retiré à la question d'entrée,
avec la raison donnée (régime 4). Les phases 3.5 et 4 **complètent** ce fichier
(« ajoute-y », « mets à jour ») sans le réécrire : le retrait reste visible des
rôles 3 et 4 jusqu'à la fin de la revue.

**D2 — `parametres.md` garde le retrait.** Le régime 4 continue de l'écrire dans
`parametres.md`, à côté de la source de la liste : c'est la trace de la décision
(§ Trace dans le dépôt). Seule change la promesse : elle ne dit plus que les
relecteurs ne découvriront pas le retrait grâce à `parametres.md`, elle renvoie à
`regles-et-choix.md`.

**Bandeau de supersession.** SKILL-200 est `shipped`. Le régime 4 de sa
§ Correction attendue (`specs/skill-200.md`) promet que les relecteurs ne
découvrent plus le retrait, par `parametres.md` seul. SKILL-202 le complète :
un bandeau d'une ligne se pose en tête de § Correction attendue, nommant
SKILL-202, sans réécrire la section. C'est un geste conventionnel de
`commands/mature.md`, § Étape 5, d'où son absence du § Portée.

## Portée

Fichiers mis en écriture, et eux seuls :

1. **`commands/refonte-ecran.md`** :
   - **§ Question d'entrée, régime 4** : la fin de la phrase (« — les relecteurs
     qui lisent la règle ne le découvrent pas en phase 4 ») renvoie à
     `regles-et-choix.md`, que la phase 1 écrit (D1). Les locutions gardées
     par le cas 40 restent telles quelles : « un écran de la règle que la
     réponse retire s’écrit dans `parametres.md` », « avec la raison donnée »,
     « à côté de la source de la liste ».
   - **§ Phase 1**, première phrase : `regles-et-choix.md` reçoit aussi les
     écrans de la règle retirés à la question d'entrée, avec leur raison (D1).
     La première occurrence de `regles-et-choix.md` reste avant « lance les
     relecteurs » (cas 25).
   - Aucune autre section. Le fichier n'a pas de plafond de taille (constat :
     `git -C "$HOME/.claude" grep -n "refonte-ecran" -- __tests__/skill-size-ceiling-coherence.test.js`
     ne nomme que `steps/refonte-ecran-gabarits.md`).
2. **`__tests__/refonte-ecran-coherence.test.js`** : un `describe` neuf (§ Tests).
   Aucun fichier de test neuf.

Non-régression du fichier de test (constat :
`grep -n "it('" __tests__/refonte-ecran-coherence.test.js`) :

- **restent verts sous condition** : 40 (ses trois locutions sont gardées
  telles quelles) ; 25 (`regles-et-choix.md` est toujours écrit avant
  « lance les relecteurs ») ; 14 et 37 à 39, 41 (le § Question d'entrée ne perd
  aucune de leurs locutions) ; 36 (aucun `<DOSSIER_REVUE>/` suivi d'un fichier
  d'orchestration n'est ajouté) ; 12 (aucun nom propre du projet d'origine) ;
- **tous les autres cas** gardent des sections que le geste ne touche pas.

Porteurs futurs (contrôle 1 :
`git -C "$HOME/.claude" grep -ln "regles-et-choix\|parametres.md" -- specs`,
croisé avec `backlog.mjs list`) : `specs/skill-199.md`, `skill-200.md` et
`skill-201.md` sont `shipped`, et la vue `specs/backlog.md` est générée. Aucun
ticket `todo`/`wip` ne cite ces noms à la maturation.

## Hors-scope

- **Le brief** (`steps/refonte-ecran-gabarits.md`, gabarit 1) : écarté à
  l'arbitrage. Il est à marge nulle sous `PLAFOND_STEPS`, et les rôles 3 et 4
  sont les seuls qui comparent la liste à la règle.
- **Les phases 3.5 et 4** : elles complètent déjà `regles-et-choix.md` sans le
  réécrire (D1). Aucun texte n'y change.
- **Le format de `regles-et-choix.md`** : inchangé, hormis l'ajout.

## Tests

Dans `__tests__/refonte-ecran-coherence.test.js`, un `describe` neuf
« SKILL-202 — l'écran retiré est lu par les rôles 3 et 4 », au style du fichier :
une locution par clause, et en commentaire la mutation qui fait rougir le cas.
Les cas se numérotent à la suite du dernier cas du fichier, constaté au codage
(41 à la maturation).

| Cas | Ce qu'il garde | Mutation-témoin (rougit CE cas seul) |
|---|---|---|
| A | § Question d'entrée, régime 4 : la promesse renvoie à `regles-et-choix.md`, et le texte ne dit plus « ne le découvrent pas en phase 4 » sans ce renvoi | remettre la fin de phrase d'avant (« — les relecteurs qui lisent la règle ne le découvrent pas en phase 4 ») |
| B | § Phase 1 : l'écriture de `regles-et-choix.md` y porte les écrans retirés à la question d'entrée, avec leur raison | retirer cette mention de la phase 1 |

Les deux cas sont **rouges** avant la retouche : les locutions n'existent pas.
Chaque mutation ne retire que la locution de son cas, et ne touche aucune
locution des cas 25 et 40.

## Vérification

Dans le worktree de `claude-config` (`<home>/claude-config-wt/<nom>`, hors de
l'arborescence du dépôt) : `npm install` d'abord, préalable explicite du
`CLAUDE.md` global (`node_modules/` y est gitignoré).

1. Avant la retouche : `npx vitest run refonte-ecran-coherence` : A et B
   rouges, les autres verts.
2. Après : la même commande, tout vert.
3. Rejouer les deux mutations-témoins, une à la fois : chacune ne rougit que son
   cas. Restaurer par `Edit`, jamais par `git checkout`.
4. `npm test` complet, sans pipe sur la commande.
5. Lecture : le bandeau de supersession est en tête de § Correction attendue de
   `specs/skill-200.md`, et la section n'est pas réécrite.
