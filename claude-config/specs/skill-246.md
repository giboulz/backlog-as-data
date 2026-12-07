---
id: SKILL-246
title: refonte-ecran : décision d'ampleur après les principes, acquis dans la conformité
type: ticket
status: shipped
priority: should
blockedBy: SKILL-245
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-11-20
---

# SKILL-246

## Problème

Deux constats sur `/refonte-ecran`.

- **L'ampleur se décide à l'aveugle.** Le choix entre `--audit` et la démarche
  complète se fait à l'invocation, avant que la phase 1 ait dit ce qui ne va pas.
  Lancé sans drapeau, le skill va jusqu'à « une maquette globale », que les
  défauts trouvés soient trois retouches ou un problème de structure. NN/g pose
  l'incrémental comme défaut et réserve la refonte aux cas où les correctifs ne
  suffisent plus (« Radical redesign or incremental change? »).
- **Les acquis ne sont pas contrôlés.** La phase 1 produit un groupe « À
  protéger », que la règle finale reprend. Mais la phase 3.5 confronte la maquette
  à « chaque principe et chaque décision » : les acquis n'y figurent pas. Une
  maquette peut perdre ce que la relecture avait jugé bon sans que la conformité
  le voie.

Arbitré avec l'utilisateur le 2026-11-19 (revue des deux skills, point 5) :

1. Une décision d'ampleur à la fin de la phase 2, après le dernier principe :
   l'agent dit si les défauts `bloquant` et `important` sont séparables (chacun se
   corrige seul) ou enchevêtrés (ils tiennent à la structure de l'écran), et
   recommande « correctifs ciblés » ou « refonte ». L'utilisateur tranche ; c'est
   un arrêt. `--audit` garde son sens : s'arrêter aux règles.
2. En « correctifs ciblés », pas de nouvelle branche dans le skill : une phrase de
   périmètre. La maquette ne redessine que les blocs visés, sans obligation de
   reconstruire le reste de l'existant.
3. Les acquis entrent dans la conformité : `regles-et-choix.md` porte le groupe
   « À protéger » de la phase 1, et la phase 3.5 donne une ligne à chaque acquis,
   aux quatre statuts.

Écarté au même arbitrage, à ne pas rouvrir ici : un récap qui ordonne les
décisions actées en lots livrables. C'est le travail de la maturation, qui voit le
code.

## Décision

**D1 — La décision d'ampleur est le dernier arrêt de la phase 2.** Elle vient après
que le dernier principe a été tranché, dans son propre message. Elle part des
groupes de `synthese-existant.md` dont la **gravité retenue** est `bloquant` ou
`important` (la gravité retenue de `steps/revue-commun.md`, § La fiabilité des
constats — pas la gravité d'un relecteur seul). Le message porte, dans cet ordre :

1. la liste des **blocs** de l'écran, proposée par l'agent d'après les captures de la
   phase 0 (les zones que l'écran montre : en-tête, liste, panneau…), puis ces
   groupes, un par ligne, chacun avec le ou les blocs qu'il touche. Le découpage n'est
   ni mesuré ni calculé : c'est une proposition, que l'utilisateur corrige et valide
   dans le même arrêt que l'ampleur ;
2. le verdict : **séparables** (chaque groupe se corrige dans son bloc sans toucher
   aux autres) ou **enchevêtrés** (au moins deux groupes tiennent à la structure de
   l'écran : ordre des blocs, navigation, répartition entre écrans), avec la raison
   en une phrase par groupe enchevêtré ;
3. la recommandation : « correctifs ciblés » quand ils sont séparables, « refonte »
   sinon, et, pour « correctifs ciblés », la liste des **blocs visés**.

L'utilisateur tranche : « correctifs ciblés » (il peut corriger la liste des blocs
visés) ou « refonte ». Aucun défaut : sans réponse, la phase 3 ne part pas (règle des
arrêts).

**Régimes** :

- **`--audit`** : pas de décision d'ampleur ; le skill s'arrête après la phase 2,
  comme aujourd'hui (l'arbitrage, point 1 : « `--audit` garde son sens »).
- **Aucun groupe `bloquant` ni `important`** : le message le dit, et recommande
  « correctifs ciblés » sur les blocs que touchent les groupes restants ; le verdict
  séparables/enchevêtrés n'a alors pas d'objet et n'est pas rendu.
- **Groupes 🔎** (appui « avis seul ») : ils entrent dans la liste comme les autres,
  marqués 🔎 ; le verdict les compte, l'utilisateur tranche en le sachant (même
  règle que les principes « fondés sur un avis seul » de la phase 2).

**D2 — L'ampleur s'écrit dans `parametres.md`.** Une ligne « Ampleur : refonte » ou
« Ampleur : correctifs ciblés — blocs visés : … », ajoutée à
`<DOSSIER_ORCHESTRATION>/parametres.md` à la réponse. Elle part dans la trace avec
lui (la trace copie déjà `parametres.md`), et le récap de fin la nomme.

**D3 — « Correctifs ciblés » est une phrase de périmètre, aux phases 3 à 5.**

- Phase 3 : la maquette ne redessine que les blocs visés ; le reste de l'écran est
  repris de l'existant tel qu'il est — reproduit, ou en capture de la phase 0 —,
  jamais laissé vide, sans obligation de le reconstruire.
- Phase 3.5 : un écart constaté sur un bloc **non visé** est listé, marqué « hors
  périmètre », et n'est pas corrigé dans la maquette : l'utilisateur décide de
  l'ajouter aux blocs visés ou de le laisser — sans cette clause, la règle « corrige
  chaque écart » de la 3.5 forcerait à redessiner ce que la décision d'ampleur avait
  exclu.
- Phase 4 : un groupe de la synthèse qui ne touche **que** des blocs non visés n'est
  pas passé groupe par groupe ; il est rendu dans une liste « hors périmètre », en un
  message, après les groupes du périmètre. L'utilisateur peut en faire repasser un
  seul, à part (préco non contestée, `## Challenge`, objection 3).
- Phase 5 : un principe accepté que viole un bloc non visé s'écrit quand même dans
  la règle ; le récap de fin nomme chacun de ces écarts « hors périmètre » comme une
  **dette** de l'écran — une règle que l'écran livré ne respecte pas encore partout
  (préco non contestée, objection 4).

**D4 — Les acquis entrent dans la conformité.** À la mise à jour de
`regles-et-choix.md` de la phase 3.5, l'orchestrateur y recopie le groupe « À
protéger » de `synthese-existant.md`, sous le titre « Acquis à protéger », **un acquis
par ligne**, chacun avec son repère `[C<n>]` (SKILL-245, D4) : la cellule du groupe,
prose libre dans la synthèse, est découpée là par l'orchestrateur en acquis distincts.
Il y reste en phase 4. Il n'existe pas en phase 1 (la synthèse n'est pas encore
écrite). La consigne du rôle 3 passe aussi **chaque acquis à protéger** quand le
fichier en porte, et lui donne une ligne au tableau final, aux quatre statuts : la même
consigne sert aux phases 1, 3.5 et 4, et la clause « quand le fichier en porte » la
garde juste en phase 1.

Le rôle 4 lit le même fichier ; sa consigne ne change pas, et il peut challenger un
acquis comme un choix. Ce n'est pas une brèche de la barrière que SKILL-245 resserre :
les rôles 3 et 4 lisent déjà ce fichier (règles, fiche), et un acquis entre de toute
façon dans la règle de l'écran en phase 5 (« les acquis à protéger ») — c'est un choix
de l'équipe, pas un défaut de l'existant.

## Portée

L'état de départ est celui que livre SKILL-245 (`blockedBy`) : deux agents de
conformité en phase 3.5, et la consigne du rôle 3 qu'ils partagent.

1. **`commands/refonte-ecran.md`, tableau des phases** — ligne 2 : la cellule
   « Arrêt » devient « principe par principe, puis la décision d'ampleur » ;
   ligne 3.5 : le contenu nomme les acquis (« chaque principe, chaque décision et
   chaque acquis confrontés à la maquette »).
2. **`commands/refonte-ecran.md`, § Phase 2** — après l'arrêt « principe par
   principe », un paragraphe **« La décision d'ampleur »** qui porte D1 (contenu du
   message, régimes) et D2 (la ligne de `parametres.md`), puis son **Arrêt**. La
   phrase « Avec `--audit`, le skill s’arrête après la phase 2 : passe au récap de
   fin. » est gardée **telle quelle** ; une phrase **neuve**, juste après, dit qu'avec
   `--audit` la décision d'ampleur n'est pas posée. La phrase de l'arrêt « principe
   par principe, un par message » est gardée : la décision d'ampleur vient après.
3. **`commands/refonte-ecran.md`, § Phase 3** — une phrase de périmètre : en
   « correctifs ciblés », la maquette ne redessine que les blocs visés, et le reste est
   repris de l'existant, jamais vide (D3).
4. **`commands/refonte-ecran.md`, § Phase 3.5** — la mise à jour de
   `regles-et-choix.md` ajoute le groupe « À protéger » sous « Acquis à protéger »
   (D4) ; la phrase qui dit ce que les agents confrontent nomme les acquis ; la règle
   « Corrige ensuite chaque écart » porte l'exception « hors périmètre » de D3, qui
   s'applique à l'union des deux rapports.
5. **`commands/refonte-ecran.md`, § Phase 4** — la mise à jour de
   `regles-et-choix.md` garde « Acquis à protéger », comme elle garde la fiche ; en
   « correctifs ciblés », la liste « hors périmètre » de D3 (groupes qui ne touchent
   que des blocs non visés), rendue après les groupes du périmètre.
6. **`commands/refonte-ecran.md`, § Récap de fin** — nomme l'ampleur retenue (ou,
   avec `--audit`, qu'aucune n'a été décidée), et, en « correctifs ciblés », la dette :
   chaque principe accepté que viole un bloc non visé (D3).
7. **`steps/refonte-ecran-gabarits.md`, gabarit 2, rôle 3** — « Passe CHAQUE principe
   et CHAQUE décision » devient « Passe CHAQUE principe, CHAQUE décision et, quand le
   fichier porte une section « Acquis à protéger », CHAQUE acquis » ; le tableau
   final « principe ou décision → statut » devient « principe, décision ou acquis →
   statut ». Le reste de la consigne, dont les quatre statuts, est inchangé.
8. **Plafond de `steps/`** — le point 7 ajoute du texte au dossier `steps/`, borné
   par `__tests__/skill-size-ceiling-coherence.test.js` et laissé à l'octet du plafond
   par SKILL-245 (constat à refaire au codage : `cat steps/*.md | wc -c` contre la
   valeur du test). Rehausse datée, mesurée après rédaction définitive, sur le modèle
   des rehaussements SKILL-242 à SKILL-245.

## Hors-scope

- Un mode de skill propre aux correctifs ciblés (phases réduites, autre maquette) :
  écarté par l'arbitrage, point 2.
- La décision d'ampleur dans les fondations de `/axes-site` : elles ne dessinent pas
  de maquette d'écran.
- L'ordonnancement des décisions actées en lots livrables : écarté à l'arbitrage.
- Le groupe « À protéger » de la synthèse de phase 4 (`synthese.md`) : il entre déjà
  dans la règle de l'écran en phase 5 (« les acquis à protéger ») ; ce ticket ne
  touche que la conformité de la 3.5.

## Tests

Fichiers existants, complétés : `__tests__/refonte-ecran-coherence.test.js`,
`__tests__/skill-size-ceiling-coherence.test.js`.

Les chaînes attendues s'écrivent avec l'apostrophe typographique ’, celle de
`commands/refonte-ecran.md` (« décision d’ampleur »).

1. Tableau des phases : la cellule « Arrêt » de la phase 2 contient « décision
   d’ampleur » ; le contenu de la 3.5 contient « acquis ». Mutation : retirer
   « décision d’ampleur » de la cellule → rouge. Le cas 1 existant (une cellule
   d'arrêt par phase) reste vert.
2. § Phase 2 : contient « décision d’ampleur », « séparables », « enchevêtrés »,
   « correctifs ciblés », « refonte », « blocs visés », « gravité retenue » ; nomme
   `parametres.md` et la ligne « Ampleur : » ; dit que la liste des blocs est
   proposée et validée dans le même arrêt.
3. § Phase 2 : le régime sans groupe `bloquant` ni `important` est écrit ; le régime
   🔎 aussi (chaîne « 🔎 » dans le paragraphe de la décision) ; le régime `--audit`
   dit que la décision n'est pas posée. Le cas 3 existant (`s’arrête après la
   phase 2`) reste vert : la phrase est gardée. Mutation : retirer la phrase du
   régime 🔎 → rouge.
4. § Phase 2 : la décision d’ampleur vient **après** la phrase « principe par
   principe » (indice dans la section). Mutation : déplacer le paragraphe avant →
   rouge.
5. § Phase 3 : contient « correctifs ciblés », « blocs visés » et « jamais vide ».
6. § Phase 3.5 : contient « Acquis à protéger », « À protéger », « hors périmètre »,
   et la phrase qui dit qu'un écart hors périmètre **n'est pas corrigé**. Mutation :
   la remplacer par « est corrigé » → rouge. Le cas 7 existant (quatre statuts, pas de
   cinquième) reste vert.
7. § Phase 4 : contient « Acquis à protéger » et la liste « hors périmètre ».
8. § Récap de fin : contient « ampleur » et « dette ».
9. Gabarit 2, consigne du rôle 3 : contient « CHAQUE acquis » et « principe, décision
   ou acquis » ; ses quatre statuts sont inchangés.
10. Plafond de `steps/` rehaussé à la mesure, commentaire daté citant
    `specs/skill-246.md` ; la mesure se refait sur l'état rebasé, jamais reprise d'une
    valeur écrite dans une spec.

Les tests 1 à 9 rougissent avant l'implémentation.

## Vérification

Depuis la racine de `claude-config` (le worktree du ticket, `npm install` fait) :

```bash
npx vitest run refonte-ecran skill-size-ceiling
npm test
```

Attendu : les deux fichiers et la suite complète verts.

## Challenge

Dosage cas 2, deux challengers vierges (archi, sceptique), 2026-11-20. Numérotation
unique du lot (voir aussi `specs/skill-245.md` et `specs/skill-247.md`).

- **3** (À regarder) en « correctifs ciblés », la phase 4 refait trancher les défauts
  des blocs non visés → **révisé** : liste « hors périmètre » en phase 4 (D3, Portée 5).
  Préco non contestée.
- **4** (À regarder) principe accepté violé par un bloc non visé, règle née violée →
  **révisé** : règle écrite, dette nommée au récap (D3, Portée 6). Préco non contestée.
- **15** « blocs » jamais définis → **révisé** : liste proposée et validée dans le même
  arrêt (D1). Préco non contestée.
- **16** ce que porte la maquette à la place des blocs non visés → **révisé** : repris
  de l'existant, jamais vide (D3). Préco non contestée.
- **17** « À protéger » en prose libre, sans ligne par acquis → **révisé** : un acquis
  par ligne, repère `[C<n>]` (D4). Préco non contestée.
- **18** le rôle 4 challenge les acquis ; exception à la barrière de SKILL-245 →
  **défendu** : les rôles 3 et 4 lisent déjà ce fichier, un acquis est un choix qui
  entre dans la règle (D4). Préco non contestée.
- **19** phrase `--audit` « telle quelle » et « dit en plus » → **révisé** : phrase
  gardée, phrase neuve à côté (Portée 2). Préco non contestée.
- **20** apostrophe ASCII dans les chaînes attendues → **révisé** (Tests). Préco non
  contestée.
- **21** aucun cas pour le régime 🔎 ni pour « non corrigé » → **révisé** : Tests 3 et
  6. Préco non contestée.
- **30** ancrage sur « principe par principe », que SKILL-247 pourrait réécrire →
  **révisé** : la phrase est gardée (Portée 2), SKILL-247 la garde aussi. Préco non
  contestée.
