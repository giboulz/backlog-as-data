---
id: SKILL-275
title: cloture : le partage de dossier ne bloque que si la session a son propre worktree
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-12-04
---

# SKILL-275

Ticket traitant de l'escalade `E1 (finding 1)` de SKILL-274
(`specs/skill-274.md`, § Escalades (D10)), tranchée par l'utilisateur le
2026-12-04 : option (a).

## Symptôme

Relevé par la revue de SKILL-274 (finding 1, bloquant), sur le texte livré de
`commands/cloture.md`, puce « sessions annexes » (repère :
`grep -n "sessions annexes" commands/cloture.md`). Une session **sans**
worktree propre reste bloquée par toute session de sa famille qui tourne dans
le même dossier qu'elle. Deux cas :

- une voie lancée par `/go <voie> copie` (`context: "fork"`, sans
  `use_worktree`, `commands/go.md`) tourne dans le worktree de la conversation
  du plan. Son `/cloture` voit la mère, de même `cwd`, et refuse d'archiver ;
- une session lancée dans le checkout principal est bloquée par ses voisines de
  famille qui tournent dans le même checkout.

## Cause racine

SKILL-274, P1.2, fait bloquer une ligne dont le `cwd` égale « le
`worktreePath` (ou `cwd` à défaut) » de la session courante. Le repli sur le
`cwd` est faux : une session sans `worktreePath` n'emporte aucun dossier à
l'archivage. SKILL-273, constat 5 : archiver une conversation liée sans
worktree propre laisse intact le worktree de la mère qu'elle partageait. Le
prédicat rebloque donc sur une session que l'archivage n'emporte pas.
Diagnostic de méthode, écrit dans l'escalade : contrôle 3.

## Correction attendue

Le cas « partage le worktree » ne s'applique **que si la session courante a un
`worktreePath`** (fiche `get_session` sur `"self"`). Sans `worktreePath`, il ne
bloque rien : seules les descendantes bloquent. Avec un `worktreePath`, le cas
est inchangé (comparaison au `worktreePath`, plus de repli sur `cwd`).

## Portée

Deux fichiers, dans `claude-config`.

### P1 — `commands/cloture.md`, puce « sessions annexes »

Repère : `grep -n "sessions annexes" commands/cloture.md`.

1. La sous-puce `get_session` ne parle plus de repli. Elle donne le
   `sessionId` et le `worktreePath` de la session courante, et dit qu'une
   session sans `worktreePath` n'a pas de worktree propre : elle n'en emporte
   aucun à l'archivage.
2. La sous-puce **bloque** garde le cas « descendante » inchangé. Le cas
   « partage le worktree » devient conditionnel : il ne s'applique que si la
   session courante a un `worktreePath`, et compare le `cwd` de la ligne à ce
   seul `worktreePath`, à la casse et aux séparateurs près. Sans
   `worktreePath`, seules les descendantes bloquent.
3. La sous-puce **ne bloque pas** est réécrite pour rester exacte dans les
   deux régimes. Ne bloquent pas : la mère, les sœurs et leurs descendantes
   qui ne sont pas des descendantes de la session courante, sauf, quand la
   session courante a un `worktreePath`, celles qui tournent dans ce worktree.
   La ligne informative « famille liée, non emportée par l'archivage » est
   inchangée.
4. Rien d'autre ne change dans `cloture.md`.

### P2 — `__tests__/cloture-coherence.test.js`

- Le contrôle A3 de SKILL-274 (repère :
  `grep -n "a3:" __tests__/cloture-coherence.test.js`) garde son prédicat :
  la sous-puce bloquante nomme toujours `worktreePath` et le partage du
  worktree. Il reste vert.
- Nouveaux contrôles, nommés au prochain numéro libre au codage (§ Tests).

Porteurs futurs (contrôle 1) : `grep -l "sessions annexes\|cwd à défaut"
specs/*.md`, filtré sur `^status: (todo|wip)`, ne rend aucun ticket à cette
date, hors SKILL-276 de ce lot, qui ne touche pas `cloture.md`.

## Tests

Dans `__tests__/cloture-coherence.test.js` :

- **B1 — plus de repli** : la puce « sessions annexes » ne contient plus la
  locution `cwd` à défaut, ni `(ou \`cwd\`)` accolée à `worktreePath`.
  Mutation-témoin : remettre « (ou `cwd` à défaut) » → rouge.
- **B2 — partage conditionnel** : la sous-puce bloquante subordonne le cas de
  partage à la présence d'un `worktreePath` de la session courante (locution
  « si la session courante a un `worktreePath` »). Mutation-témoin : retirer la
  condition → rouge.
- **B3 — sans worktree, descendantes seules** : la puce dit que, sans
  `worktreePath`, seules les descendantes bloquent. Mutation-témoin : retirer
  la phrase → rouge.

Chaque ancre de plusieurs mots entre dans `REFLOW`. Mutations-témoins
rejouées au codage, restaurées par un `Edit` inverse, jamais par
`git checkout`.

## Vérification

1. Dans le worktree de l'implémenteur : `npm install`, préalable explicite
   (`CLAUDE.md` global), puis `npm test`. Toute la suite est verte, y compris
   `cloture-coherence`.
2. Relecture de la puce contre les deux cas du § Symptôme : une voie `copie`
   (pas de `worktreePath`, mère de même `cwd`) n'est plus bloquée ; une voie à
   worktree propre reste bloquée par une descendante, et par une session qui
   tournerait dans son worktree.
3. **À vérifier au déploiement, par l'utilisateur, dans l'app** : `/cloture`
   dans une voie lancée par `/go <voie> copie`, récap propre, archive la
   conversation.

## Escalades (D10)

### E1 (finding 1) — une voie `copie` reste bloquée par le volet 2 et le contrôle des fichiers ignorés
→ Traitée par SKILL-277 (2026-12-04).

- **Registre de l'Étape 6.6** : finding 1, disposé `escaladé — E1`, sévérité
  `bloquant` (relecteur), axe 1.
- **Ce que la gate a trouvé.** Le correctif rend juste la puce « sessions
  annexes ». Mais deux autres contrôles de la Condition 2 de
  `commands/cloture.md` (lignes 244-261 au commit relu `98a9b37`) bloquent
  toujours sur `REPO = git rev-parse --show-toplevel` : le volet 2 (dépôt sale
  ou en avance sur `main`) et le contrôle des fichiers ignorés (`lost`). Pour
  une voie `copie`, ce `REPO` est le worktree de la conversation du plan. Il
  n'est pas partagé (`roots` le rend `shared: false`,
  `tools/cloture/cloture.mjs` l. 1096-1097), donc ces contrôles s'appliquent.
  Leur motif (« Ce contrôle ne vise que le **worktree** de la session », l.
  257-258 ; « Pourquoi ces blocages (1) », l. 302-305) suppose que la session
  possède ce worktree. Or la nouvelle sous-puce `get_session` dit qu'une
  session sans `worktreePath` n'en emporte aucun à l'archivage (SKILL-273,
  constat 5). Dès que la conversation du plan a un fichier non commité, un
  commit en avance ou un fichier ignoré propre, `/cloture` dans la voie
  `copie` refuse d'archiver. La Vérification 3 échoue dans ce cas.
- **Pourquoi l'implémenteur ne pouvait pas le corriger.** P1.4 de cette spec
  dit « Rien d'autre ne change dans `cloture.md` », et la Portée se limite à
  la puce « sessions annexes ». Toucher le volet 2 et le contrôle des fichiers
  ignorés étend la Portée.
- **Issues possibles, non tranchées.**
  - (a) Sans `worktreePath` (constaté par `get_session` sur `"self"`), le
    volet 2 et le contrôle des fichiers ignorés traitent `REPO` comme un
    checkout partagé : présenté « à vérifier », non bloquant. Le travail de la
    conversation du plan est nommé, sans bloquer la voie.
  - (b) Sans `worktreePath`, ces deux contrôles ne sont pas joués du tout.
    C'est plus simple, mais le récap ne dit plus rien du dossier où la voie a
    travaillé.
  - (c) Laisser tel quel, et déclarer comme limite qu'une voie `copie` ne se
    clôt par `/cloture` que si le worktree de la conversation du plan est
    propre.
- **Diagnostic de méthode** : la cause est une clause fausse de la spec (P1.4,
  et une Portée bornée à une puce). Contrôle **3** (« énumérer les branches et
  les régimes du mécanisme touché ») : la maturation n'a énuméré le régime
  « session sans worktree propre » que pour la puce « sessions annexes », pas
  pour les autres contrôles de la même Condition 2 qui supposent ce worktree.
- **Arbitrage** (utilisateur, 2026-12-04) : option (a). Sans `worktreePath`, le
  volet 2 et le contrôle des fichiers ignorés traitent `REPO` comme un checkout
  partagé : « à vérifier », non bloquant. Traité par SKILL-277.
