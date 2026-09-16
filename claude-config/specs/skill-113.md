---
id: SKILL-113
title: steps/review-deep.md : retirer le geste reprendre l implementeur
type: ticket
status: shipped
priority: should
blockedBy: SKILL-112
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-09-05
---

# SKILL-113

## Problème

Traite l'escalade **E1 (findings 8 et 9, part `steps/`)** de
[`specs/skill-111.md`](skill-111.md), refermée le 2026-09-05 par ce ticket.

SKILL-111 a supprimé de `/sdd-run-ticket` le geste « reprendre l'implémenteur » :
l'Étape 6.5 lance désormais un correcteur **neuf**, et `SendMessage` a disparu du
skill. Le nettoyage s'est arrêté à `commands/` — SKILL-111 s'était interdit d'écrire
dans `steps/` (voir plus bas). Deux clauses périmées y survivent :

- `steps/review-deep.md:29` — « Deux contrôles obligatoires, **avant de reprendre
  l'implémenteur** — l'un ne remplace pas l'autre » ;
- `steps/review-deep.md:66` — « `<FINDINGS_BRUTS>` — ce que l'Étape 6.5 passe à
  l'**implémenteur repris** ».

Constat rejouable, et **avec la liste complète des locutions**, pas deux d'entre
elles — `__tests__/impl-fix-wiring-coherence.test.js` en déclare **sept** dans
`LOCUTIONS_PERIMEES` (l. 711-722), et ne les applique aujourd'hui **qu'au skill** :

```bash
cd "$HOME/.claude" && grep -rniE "reprends (pas )?l['’]implémenteur|reprendre l['’]implémenteur|reprise de l['’]implémenteur|le reprendre avec les findings|findings à l['’]implémenteur|implémenteur repris" commands/ prompts/ steps/ rules/
```

→ ne rend que les deux lignes ci-dessus.

Ce fichier n'est pas de la documentation morte : l'Étape 6.4.5 de
`commands/sdd-run-ticket.md` en **ordonne la lecture intégrale** en dosage `deep`,
juste avant que l'orchestrateur exécute l'Étape 6.5. Il y rencontre donc le geste
que SKILL-111 vient de retirer, au moment précis où il doit appliquer son
remplaçant — et l'absence de verbe pour l'accomplir est le défaut d'origine que
SKILL-111 existait pour fermer.

**Pourquoi SKILL-111 ne l'a pas corrigé.** Sa propre spec l'interdisait, deux fois :
son § Tests, cas 9 (« `PLAFOND_STEPS` reste **inchangé** : aucun point de la portée
n'écrit dans `steps/` ») et son § Vérification (« la valeur de `steps/` doit être
identique à celle d'avant le ticket »). Toute correction change la taille du
dossier. L'implémenteur a tenu la spec plutôt que de la violer — c'était le bon
choix — et a laissé `steps/` à 10525 octets.

## Décision

Corriger les deux clauses **ici**, dans un ticket dont `steps/review-deep.md` est la
seule portée, et qui relève `PLAFOND_STEPS` **à son propre compte**.

⛔ **`specs/skill-111.md` n'est pas réécrite.** Elle est `shipped` : c'est un compte
rendu daté, pas un contrat vivant (convention du dépôt, `commands/mature.md`,
§ Étape 5). Amender son § Tests après coup maquillerait un contrat qui a été
honoré ; le trou se comble par un ticket qui l'assume, pas par une retouche
rétroactive.

**Séquencé après [SKILL-112](skill-112.md)** (`blockedBy`). Motif : les deux tickets
écrivent dans `__tests__/skill-size-ceiling-coherence.test.js`, dont les trois
plafonds sont à marge zéro. Les mener en parallèle produit un conflit de merge sur
ce fichier, et fait rougir chez l'un un plafond que l'autre vient légitimement de
déplacer.

## Portée

⛔ **`PLAFOND_STEPS` est une valeur allouée en premier-arrivé et n'est pas figée
ici** — **10525** au moment de cette maturation, égale à la taille de `steps/`
(marge zéro). Un autre ticket peut écrire dans `steps/` d'ici l'implémentation. La
règle d'allocation est **re-mesurer après écriture** et poser le plafond à la taille
constatée. ⚠️ **La re-mesure ne présume pas d'une hausse** : la reformulation peut
laisser la taille inchangée, voire la réduire. Le geste prescrit est « poser la
valeur constatée », pas « rehausser » — et si la taille ne bouge pas, le point 3
est un no-op légitime, jamais un motif de padding.

1. **`steps/review-deep.md:29`** — la clause des deux contrôles obligatoires ne dit
   plus « avant de reprendre l'implémenteur » mais **nomme le geste réel** de
   l'Étape 6.5 : lancer le correcteur. ⚠️ Deux exigences, et la seconde n'est pas
   optionnelle : le **fond** de la clause (les deux contrôles, et le fait que l'un
   ne remplace pas l'autre) est inchangé, **et** la ligne continue de dire à
   l'orchestrateur quel geste vient après. Une reformulation qui retirerait le geste
   (« avant de poursuivre ») satisfait la lettre et rouvre le défaut.

2. **`steps/review-deep.md:66`** — la définition de `<FINDINGS_BRUTS>` au
   § « Substitutions déjà résolues à l'entrée de ce fichier » nomme le destinataire
   réel : le correcteur. ⚠️ Ce paragraphe existe pour que le fichier **se lise
   seul** — il nomme déjà « l'Étape 6.5 », et continuer à la nommer est légitime.
   Ce qui est proscrit est de **remplacer** la définition par un renvoi (« voir
   l'Étape 6.5 ») : le lecteur doit toujours apprendre ici ce que la valeur est et à
   qui elle va, sans ouvrir le skill. ⛔ Ne cite **aucun marqueur `APPEL:`** dans ce
   fichier : `__tests__/commands-shape-coherence.test.js` (garde-fou D3) rougit sur
   un `steps/*.md` qui nomme un marqueur avec une deixis relative.

3. **`__tests__/skill-size-ceiling-coherence.test.js`** — `PLAFOND_STEPS` posé à la
   taille re-mesurée après écriture, avec son commentaire daté selon la convention
   en place dans ce fichier. Explicitement dans la portée, et non conventionnel :
   `rules/maturation.md`, § Portée conventionnelle, classe « rehausser un plafond de
   taille » parmi ce qui **reste** dans le § Portée (condition 3). `PLAFOND_SKILL`
   et `PLAFOND_PROMPTS` ne sont **pas touchés**.

4. **`__tests__/impl-fix-wiring-coherence.test.js`** — la famille qui applique
   `LOCUTIONS_PERIMEES` au skill est **étendue à `steps/review-deep.md`**, avec les
   **sept** locutions, pas deux. C'est le geste que l'escalade diagnostique comme
   manquant (contrôle 1 : greper le nom, pas seulement ses porteurs connus).
   ⚠️ L'extension vise `steps/review-deep.md` **nommément** : `steps/cross-repo.md`
   n'est pas dans la portée et ne doit pas devenir rouge par ricochet.

## Hors-scope

- **Réécrire `specs/skill-111.md`** — ni son § Tests cas 9, ni son § Vérification,
  ni son entrée d'escalade (que le verbe `escalations close` a déjà marquée). Voir
  le § Décision. ⚠️ La convention du dépôt prévoit un **bandeau de supersession**
  d'une ligne en tête d'une section livrée qu'un ticket supersède : ici rien n'est
  supersédé — SKILL-111 a décrit correctement ce qu'il faisait, il ne faisait
  simplement pas ceci. Ne pose donc **aucun** bandeau.
- **L'issue 2 de l'escalade** — durcir l'Étape 6.5 pour qu'un orchestrateur ayant lu
  la ligne périmée n'en tire pas la mauvaise conduite. Écartée à l'arbitrage :
  corriger la source vaut mieux que compenser en aval. ⚠️ Conséquence assumée et
  nommée : une session **déjà en cours** sur un checkout antérieur continue de lire
  la ligne périmée jusqu'à sa prochaine synchronisation. Rien ici ne la rattrape, et
  c'est le prix de l'option choisie.
- **`commands/sdd-run-ticket.md`** — ses sites du même geste ont déjà été corrigés
  par SKILL-111 (`9784187`) ; le grep du § Problème ne les rend plus. Aucun octet
  n'y est écrit, et `PLAFOND_SKILL` ne bouge pas.
- **`prompts/impl-same.md` et `prompts/impl-cross.md`, bloc « Deux régimes de
  reprise »** — le régime « repris en contexte » n'est plus productible par
  `/sdd-run-ticket`, mais SKILL-111 l'a **délibérément conservé** et
  `__tests__/impl-fix-wiring-coherence.test.js` § 5 l'asserte présent dans les deux
  fichiers. Le rouvrir est une décision de *quoi*, pas un nettoyage ; hors de ce
  ticket.
- **La mesure de l'Étape 6.8** — l'autre escalade de SKILL-111, traitée par
  [SKILL-112](skill-112.md), dont ce ticket dépend.
- **`steps/cross-repo.md`** — l'autre fichier de `steps/`, que le grep du § Problème
  ne rend pas. Il entre dans le total du plafond, jamais dans le geste d'écriture.

## Tests

Pas de fichier neuf, et **pas d'assertion de prose ajoutée à
`__tests__/skill-size-ceiling-coherence.test.js`** : ce fichier est réservé aux
plafonds de taille dans ce dépôt (convention rappelée par `commands/mature.md`,
§ Étape 5).

**`__tests__/impl-fix-wiring-coherence.test.js`** :

1. `steps/review-deep.md` ne contient **aucune** des sept locutions de
   `LOCUTIONS_PERIMEES` (point 4 de la portée). Mutation-témoin : réintroduire
   `implémenteur repris` → rouge. ⚠️ L'assertion nomme `steps/review-deep.md`, pas
   un balayage de `steps/`.
2. **Cas positif** : la l. 29 nomme le geste réel — elle contient le correcteur et
   le verbe qui le lance. Sans ce cas, la ligne pourrait devenir « avant de
   poursuivre », le cas 1 resterait vert, et le fichier ne dirait plus à
   l'orchestrateur ce qu'il doit faire ensuite : le défaut d'origine sous une autre
   forme.
3. **Non-régression du fond** : `steps/review-deep.md` porte toujours ses **deux**
   contrôles obligatoires, la phrase disant que l'un ne remplace pas l'autre, et sa
   définition de `<FINDINGS_BRUTS>`. Sans ce cas, le cas 1 serait satisfait en
   supprimant les paragraphes au lieu de les reformuler.
4. `steps/review-deep.md` ne contient **aucun** marqueur `APPEL:` (borne du point 2,
   qui protège le garde-fou D3 de `commands-shape-coherence.test.js`).

**`__tests__/skill-size-ceiling-coherence.test.js`** :

5. L'assertion de taille de `steps/` passe avec le `PLAFOND_STEPS` re-mesuré, et
   celles de `commands/` et `prompts/` passent avec leurs constantes **inchangées**.

**Non-régression, cas par cas** :

- Les autres cas d'`__tests__/impl-fix-wiring-coherence.test.js` — dont la famille 12
  (`LOCUTIONS_PERIMEES` appliquées au skill) et le § 5 (les deux régimes de reprise
  présents dans les deux modes d'emploi) — restent verts : aucun point de la portée
  ne touche `commands/` ni `prompts/`.
- `__tests__/commands-shape-coherence.test.js` — reste vert : il ne fige ni taille ni
  contenu de `review-deep.md`, seulement le pointeur côté skill (constaté le
  2026-09-05 par `grep -n "review-deep" __tests__/commands-shape-coherence.test.js`).
  Le cas 4 ci-dessus protège la seule façon connue de le faire rougir depuis
  `steps/`.

## Vérification

Depuis le worktree du ticket, dans `claude-config` (`$HOME/.claude`).

**Préalable — `node_modules`.** Les worktrees de ce dépôt vivent en
`<home>/claude-config-wt/<nom>`, **hors** de son arborescence, et `node_modules/`
est gitignoré. Constater, ne pas présumer :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

Échec → `npm install` dans **ce** worktree.

```bash
npm test
```

Suite **complète** (`package.json` de `claude-config` déclare `"test": "vitest run"`,
constaté le 2026-09-05). Pas de `typecheck` — ce dépôt n'en déclare pas.

Puis les deux constats que la suite ne fait pas :

```bash
grep -rniE "reprends (pas )?l['’]implémenteur|reprendre l['’]implémenteur|reprise de l['’]implémenteur|le reprendre avec les findings|findings à l['’]implémenteur|implémenteur repris" commands/ prompts/ steps/ rules/
```

→ doit ne **rien** rendre (exit 1). Les **sept** locutions, sur tout le corpus de
conduite : le cas 1 ne couvre que `steps/review-deep.md`, et c'est exactement le
grep dont l'absence, dans SKILL-111, a produit cette escalade.

```bash
s=0; for f in steps/*.md; do s=$((s+$(LC_ALL=C tr -d '\r' < "$f" | wc -c))); done; echo "$s"
git diff --stat main -- commands/ prompts/
```

→ la première valeur doit égaler le `PLAFOND_STEPS` re-mesuré. ⚠️ Pour `commands/`
et `prompts/`, le constat est « **ce ticket n'y a écrit aucun octet** » — le
`git diff --stat` doit être **vide** — et **non** une égalité avec une valeur
d'avant : ces plafonds bougent sous d'autres tickets (dont SKILL-112, qui précède
celui-ci), et une égalité stricte rougirait sur un fait étranger.

## Challenge

Deux challengers vierges (lentilles archi · sceptique), passés le 2026-09-05 sur ce
lot. Objections dédupliquées ; chacune a une issue.

**Révisées**

1. *Le grep ne cherchait que deux locutions alors que `LOCUTIONS_PERIMEES` en déclare
   sept — la même erreur de méthode (contrôle 1) que celle diagnostiquée par
   l'escalade* — retenue, et c'était la plus coûteuse. Le § Problème, le cas 1, le
   point 4 de la portée et le grep du § Vérification utilisent désormais les sept.
2. *Aucun cas ne vérifie que la l. 29 nomme le geste réel ; « avant de poursuivre »
   passerait* — cas 2 ajouté, et le point 1 de la portée porte l'exigence.
3. *Le point 2 se contredisait : « nommer le destinataire réel » sans « renvoi vers
   le skill », alors que la phrase nomme déjà l'Étape 6.5* — la contrainte est
   reformulée : nommer l'étape reste permis, **remplacer** la définition par un
   renvoi est proscrit. Et l'interdit réel — citer un marqueur `APPEL:`, qui
   déclenche le garde-fou D3 — est écrit, avec le cas 4 qui le garde.
4. *Le sens de la re-mesure n'était pas tranché : la reformulation peut ne pas faire
   bouger la taille, et « rehausser » ne couvre ni l'égalité ni la baisse* — le
   § Portée dit désormais « poser la valeur constatée », et qu'un no-op est légitime.
5. *L'issue 2 de l'escalade n'était pas discutée* — écartée explicitement au
   § Hors-scope, avec sa conséquence assumée (une session en cours sur un checkout
   antérieur lit encore la ligne périmée).
6. *Aucun ordre déclaré avec SKILL-112, qui édite le même fichier de plafonds à marge
   zéro ; chacun exigeait une égalité stricte sur la constante de l'autre* —
   `blockedBy: SKILL-112` posé, motif écrit au § Décision, et le § Vérification
   remplace l'égalité par « ce ticket n'y a écrit aucun octet », constatable par
   `git diff --stat`.

**Défendues**

7. *Le geste survit ailleurs sous d'autres mots — le bloc « Deux régimes de reprise »
   de `prompts/impl-*.md` porte un régime que `/sdd-run-ticket` ne produit plus* —
   **défendue**. L'objection est juste sur le fait, fausse sur la portée : SKILL-111
   a conservé ce bloc délibérément, et `impl-fix-wiring-coherence.test.js` § 5
   l'asserte présent dans les deux modes d'emploi. Le retirer est une décision de
   *quoi*, pas un nettoyage de locution périmée. Nommé au § Hors-scope pour que
   personne ne le prenne pour un oubli.
8. *Le lot ferme deux escalades avant implémentation ; si l'un des tickets est
   abandonné, `specs/skill-111.md` porte une fermeture fausse* — **défendue**. C'est
   le fonctionnement voulu du marqueur `→ Traitée par …` : il trace **qui prend en
   charge**, pas qui a fini — `commands/mature.md`, § Étape 4, l'ouvre explicitement
   sur un ticket traitant « souvent le ticket suivant », donc pas encore livré. Le
   risque nommé (SKILL-112 bloqué par une dépendance externe) a d'ailleurs disparu :
   le bump de schéma qui le créait a été retiré de SKILL-112.
