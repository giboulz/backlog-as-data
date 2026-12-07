---
id: SKILL-157
title: sdd-run-lot : contrôler les blockedBy posés par /mature avant de lancer les implémentations
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: medium
  review: light
  matured: 2026-09-26
---

# SKILL-157

## Problème

`/sdd-run-lot` contrôle les `blockedBy` du lot à son **Étape 0**, avant le premier
maillon (`commands/sdd-run-lot.md`, § Étape 0 : « Un ordre donné qui contredit un
`blockedBy` interne au lot »). Or c'est la maturation — l'**Étape 1** de la passe —
qui fait apparaître la plupart des dépendances : un ticket en `maturing` n'en porte
souvent aucune au départ. Le contrôle regarde donc un état d'avant la maturation, et
une dépendance découverte pendant `/mature` n'est jamais revue avant que l'Étape 3
lance les implémentations dans l'ordre donné.

Ce qui se passe aujourd'hui, à la place : `/sdd-run-ticket` lit les dépendances de
**son** ticket à son Étape 4 (`commands/sdd-run-ticket.md`, § Étape 4 — Vérifier les
dépendances) et pose `Lancer quand même ? (oui / non)` sur une dépendance non livrée.
Dans une passe, cette question tombe **au milieu du lot**, au moment où le ticket
concerné arrive — éventuellement après plusieurs cycles déjà livrés, alors que
l'utilisateur a laissé la passe tourner seule.

Demande de l'utilisateur (2026-09-26) : « la maturation rajoute la notion de
blocked by. J'aimerais être prévenu avant de lancer le lot s'il y a un souci. »

Constat : `grep -n "blockedBy" commands/sdd-run-lot.md commands/sdd-run-ticket.md`.

## Décision

> ⚠️ **Supersédé par SKILL-234** : le domicile des motifs de dépendance n'est plus la prose de `commands/sdd-run-ticket.md` § Étape 4, mais le verbe `deps` de `tools/sdd/preflight.mjs`, que l'Étape 2.5 et `/sdd-run-ticket` appellent ; le tableau de D2 y est porté en code ([SKILL-234](skill-234.md), D2).

**D1 — Un contrôle unique des dépendances, après la maturation et avant le premier
cycle.** Nouvelle section `## Étape 2.5 — Dépendances du lot, avant le premier cycle`
dans `commands/sdd-run-lot.md`, entre l'Étape 2 et l'Étape 3. Elle s'exécute **à
chaque passe**, y compris quand les Étapes 1 et 2 sont sautées (aucun id à maturer) :
un lot déjà `todo` peut porter des dépendances tout autant.

Elle lit, pour chaque id du lot en `todo`, ses dépendances **selon
`commands/sdd-run-ticket.md`, § Étape 4** — les motifs (champ `blockedBy` du
frontmatter et motifs de corps) et la conduite de résolution cross-repo y ont leur
domicile, et **ne sont pas recopiés** : la passe y renvoie. La spec se lit dans le
**checkout principal** (§ Étape 0), où l'Étape 2 vient d'amener la maturation.

**D2 — Ce qui est un souci.** Chaque dépendance `(id, bloqueur)` se classe ainsi :

| Bloqueur | Régime |
|---|---|
| dans le lot, placé **avant** l'id dans l'ordre donné | rien : l'Étape 3 le livre avant (et s'arrête s'il ne livre pas, point 6) |
| dans le lot, placé **après** l'id | **souci** — ordre contraire |
| hors lot, `merged` ou `shipped` | rien |
| hors lot, tout autre statut | **souci** — bloqueur non livré, statut nommé |
| introuvable dans les racines scannées | **souci** — statut inconnu, pas nécessairement non livré |
| dans le lot mais **sauté** (`merged`/`shipped` au départ) | rien |

Le statut d'un bloqueur se relit dans le checkout principal de **son** dépôt
(règle de l'Étape 0, « Le checkout principal »).

**D3 — La question, une seule fois, avant le premier cycle.** Aucun souci → aucune
question, l'Étape 3 part dans le même message. Au moins un souci → la passe liste
**tous** les soucis du lot d'un bloc, puis pose :

```
⚠️ Dépendances du lot :
   <TICKET-ID> dépend de <BLOQUEUR> — <motif : ordre contraire | status: <statut>, pas encore livré | introuvable (racines scannées : …)>
   … une ligne par souci
Lancer le lot quand même ? (oui / non)
```

`oui` → l'Étape 3 part. **Toute autre réponse, y compris l'absence de réponse** →
la passe s'arrête avant l'Étape 3 : récap final (les ids de la passe « non
lancé », les ids sautés au départ « sauté » — tableau du § Récap final ;
amendé le 2026-09-26, escalade E1 (constat d'Étape 6.6)) et ligne de reprise. Aucun défaut. Nature d'arrêt : **`anomalie`** (fait constaté
contraire à une précondition du chemin nominal, avec question posée —
`tools/sdd/points-d-arret.json`, prédicat de `anomalie`), jamais `barriere` : la
question n'est rendue que sur un fait constaté, jamais sur le chemin nominal. La
passe garde donc la propriété de SKILL-153 « pas de barrière propre » (L3 reste
vert, et vrai).

**D4 — Le « oui » vaut pour la même question chez `/sdd-run-ticket`.** Quand
l'Étape 4 d'un `/sdd-run-ticket` invoqué par la passe pose sa question sur une
dépendance **identique** à une ligne que l'utilisateur a acceptée à l'Étape 2.5 —
même id, même bloqueur, **même statut relu** —, la passe y répond `oui` sans la
reposer : c'est la réponse de l'utilisateur, pas une réponse à sa place. Tout écart
(un autre bloqueur, un statut qui a changé, une dépendance absente de la liste
acceptée) → la question est relayée à l'utilisateur, comme tout arrêt de maillon
qui pose une question (§ Ce qui interrompt la passe). Motif : une question reposée
à chaque maillon sur un fait déjà tranché est la friction que l'utilisateur a
signalée (« ces gate me saoulent »).

**D5 — Le contrôle d'ordre de l'Étape 0 est retiré, supplanté par D1.** Garder les
deux ferait deux critères pour la même frontière : un ordre contraire connu **avant**
la maturation serait une anomalie sans question (Étape 0), le même ordre découvert
**pendant** la maturation une question (Étape 2.5). L'Étape 2.5 voit les deux cas.
Coût assumé : un ordre contraire déjà présent au départ n'arrête plus la passe
avant `/mature` — il est signalé après la maturation, avant tout cycle, c'est-à-dire
toujours avant la première implémentation. Cette décision supplante la clause
correspondante de D2 de [SKILL-153](skill-153.md) (spec livrée : bandeau de
supersession, convention de `commands/mature.md`, § Étape 5).

## Portée

1. `commands/sdd-run-lot.md` :
   - **Étape 0** : retirer la précondition « Un ordre donné qui contredit un
     `blockedBy` interne au lot » (D5).
   - **Nouvelle § Étape 2.5** (D1, D2, D3, D4), entre l'Étape 2 et l'Étape 3, avec
     le renvoi à `commands/sdd-run-ticket.md`, § Étape 4, le tableau de D2, le
     gabarit de question de D3 et la règle de réponse de D4.
   - **Étape 1** : sa dernière phrase (« l'Étape 2 part dans le même message »)
     et **Étape 2** (« l'Étape 3 part dans le même message ») — la fin de l'Étape 2,
     ou de l'Étape 1 quand l'Étape 2 est sautée, enchaîne désormais sur l'Étape 2.5.
   - **§ Ce qui interrompt la passe** : la question de l'Étape 2.5 comme arrêt qui
     pose une question, avec son issue « non » (arrêt sans reprise, récap final et
     ligne de reprise) ; et l'exception de D4 à « la réponse de l'utilisateur laisse
     le maillon finir ».
   - **§ Récap final** : un « non » à l'Étape 2.5 rend les lignes de soucis avec le
     récap.
2. `tools/sdd/points-d-arret.json` : une entrée pour l'arrêt de l'Étape 2.5
   (`nature: "anomalie"`), et le `motif` de l'entrée de l'Étape 0 (`locution`
   « la passe s'arrête avant ») amendé : il ne cite plus l'ordre contraire à un
   `blockedBy`. Toute autre ligne nouvelle attrapée par le filet de l'inventaire
   (`points-d-arret-coherence.test.js`) y reçoit son entrée — l'implémenteur la
   constate en lançant ce test, il ne la présume pas.
3. `specs/skill-153.md` : bandeau d'une ligne en tête de § Décision, **D2**,
   nommant SKILL-157 comme supplantant la précondition « ordre donné contre
   `blockedBy` interne » ; la section n'est pas réécrite.
4. `__tests__/sdd-run-lot-coherence.test.js` : cas L19 à L22 (§ Tests), et **L11
   modifié** (il exige `blockedBy` dans § Étape 0 ; le ticket l'invalide).

## Hors-scope

- `commands/sdd-run-ticket.md` : ni ses motifs de dépendance ni sa question ne
  changent. D4 est une règle de la passe, qui exécute les étapes du maillon ; hors
  d'une passe, `/sdd-run-ticket` pose sa question comme aujourd'hui.
- `/mature` : il ne gagne aucun contrôle de dépendance. Le moment où l'on prévient
  est « avant le premier cycle », pas « pendant la maturation ».
- Réordonner le lot : la passe ne réordonne jamais l'ordre de l'utilisateur ; elle
  le signale.
- Les dépendances de corps que les motifs de `/sdd-run-ticket` § Étape 4 ne
  reconnaissent pas : l'Étape 2.5 n'en voit pas plus que lui, par construction.

## Tests

> ⚠️ **Supersédé par SKILL-236** : borné au maintien de `ambiguous` dans L11 — le champ
> a disparu ; § Étape 0 range l'id ambigu sous « id introuvable ou ambigu ».

Dans `__tests__/sdd-run-lot-coherence.test.js`, chaque cas avec sa mutation-témoin
nommée en commentaire et rejouée (convention du fichier) :

- **L11 (modifié)** — § Étape 0 porte toujours `ambiguous` et le renvoi à
  `commands/mature.md`, § Étape 1, mais **ne contient plus** `` `blockedBy` ``.
  Témoin : réinsérer la précondition d'ordre dans § Étape 0 → rouge.
- **L19** — une section dont le titre matche `/^## Étape 2\.5 — /` existe, placée
  **après** § Étape 2 et **avant** § Étape 3 dans le fichier ; elle contient
  `` `blockedBy` `` et le renvoi `` `commands/sdd-run-ticket.md`, § Étape 4 ``, et
  nomme le checkout principal. Témoin : déplacer la section après § Étape 3 → rouge ;
  retirer le renvoi → rouge.
- **L20** — § Étape 2.5 classe les trois soucis de D2 : un bloqueur du lot placé
  **après**, un bloqueur hors lot non livré (`merged`/`shipped` nommés comme seuls
  statuts livrés), un bloqueur **introuvable**. Témoin : retirer la ligne
  « introuvable » → rouge.
- **L21** — § Étape 2.5 porte la ligne `Lancer le lot quand même ? (oui / non)`, et
  dit que toute réponse autre que `oui`, absence comprise, arrête la passe avant
  l'Étape 3 ; § Ce qui interrompt la passe nomme l'Étape 2.5. Témoin : retirer
  « absence » de la règle de réponse → rouge.
- **L22** — D4 : § Étape 2.5 (ou § Ce qui interrompt la passe) dit que le `oui` vaut
  pour la question de `/sdd-run-ticket` § Étape 4 à **même id, même bloqueur, même
  statut**, et que tout écart est relayé. Témoin : retirer « même statut » → rouge.
- **L3 inchangé et vert** : aucune ligne `Procéder ?` (la question de D3 ne l'emploie
  pas).
- `__tests__/points-d-arret-coherence.test.js` — inchangé : il rougit de lui-même
  sur toute ligne d'arrêt nouvelle non inventoriée (Portée 2) ; il doit finir vert.

Limite déclarée (en-tête du fichier de test) : tests de présence de règle ; qu'une
passe pose réellement la question au bon moment n'est constaté par aucun d'eux.

## Vérification

Dans le worktree `claude-config` (hors arborescence : `npm install` préalable,
`CLAUDE.md` global, § Environnement de test) :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
npx vitest run __tests__/sdd-run-lot-coherence.test.js __tests__/points-d-arret-coherence.test.js
npm test
```

Les trois verts. Constat complémentaire : `grep -n "blockedBy" commands/sdd-run-lot.md`
ne rend plus aucune ligne dans § Étape 0, et en rend dans § Étape 2.5.

## Escalades (D10)

### E1 (constat d'Étape 6.6) — D3 marque « non lancé » des ids sautés au départ
→ Traitée sur place (2026-09-26).

**Ancrage.** Ce constat vient du finding 2 du registre de la gate, disposé
`corrigé (094bfbe)`. Ce n'est pas une disposition `escaladé`.

**Ce que le constat a trouvé.** § Décision, D3, dit encore : « la passe s'arrête
avant l'Étape 3 : récap final (tous les ids « non lancé ») ». Le correctif
`094bfbe` a mis `commands/sdd-run-lot.md` en accord avec le tableau du § Récap
final, qui existait déjà : il donne « sauté — le statut au départ » aux ids
`merged`/`shipped` au départ, et réserve « non lancé » aux ids de la passe
(lignes de l'Étape 2.5 et du tableau du récap). Le skill livré contredit donc la
lettre de D3. Constat rejouable : `grep -n "non lancé" specs/skill-157.md
commands/sdd-run-lot.md`.

**Pourquoi ni l'implémenteur ni l'orchestrateur n'avaient autorité pour
corriger.** Reformuler D3, c'est réécrire le contrat du ticket pendant sa mise
en œuvre. Le mode d'emploi interdit à l'implémenteur de toucher à la spec, et
l'orchestrateur rend l'arbitrage possible sans le prendre.

**Issues possibles, non tranchées.**
- Amender D3 sur place pour dire « non lancé » seulement pour les ids de la passe,
  et « sauté » pour les ids sautés au départ. Cela aligne la spec sur le skill et
  sur le tableau du récap, qui existait déjà.
- Tenir la lettre de D3 et revenir sur le correctif du finding 2. Le récap
  contredirait alors son propre tableau.

**Diagnostic de méthode : 3.** Il fallait énumérer les régimes des ids d'un lot
à l'arrêt, y compris le régime « sauté au départ », au lieu de ne penser qu'aux
ids de la passe.
