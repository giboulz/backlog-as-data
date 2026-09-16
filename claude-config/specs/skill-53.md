---
id: SKILL-53
title: Condition de retrait : prerequis de mesure, et fondement economique de la doctrine
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-22
---

# SKILL-53

## Problème

La **doctrine de frontière de session** (§ *Note sur les agents parallèles* de
`commands/sdd-run-ticket.md`, livrée par SKILL-28) porte deux règles — maturation
continue, vagues de 3 à 5 lancements — et une **condition de retrait**. Cette condition
est défectueuse, et le motif écrit de la doctrine n'est pas le bon. Ce ticket ferme
l'escalade E1 de la gate de SKILL-28, écrite dans `specs/skill-28.md` § Escalades.

### 1. La condition de retrait est satisfaite par construction

Elle dit aujourd'hui : retirer la doctrine quand `prompt.length` et `prompt.sections`
sont « indépendants de `spawnIndex` ». Or ces deux champs sont **constants par
construction** depuis SKILL-25 : le prompt d'appel ne porte que des variables (729
caractères, les 9 sections à `false`). La condition est donc vraie dès le premier
enregistrement, et **retirerait la doctrine pour une raison que la doctrine elle-même
déclare morte**, deux paragraphes plus haut.

### 2. Sa correction évidente est fausse aussi — vérifié sur 20 cycles

La correction qui venait à l'esprit — refonder la condition sur `shaVerified` et
`controls`, les seuls champs qui touchent les motifs invoqués — a été testée contre les
données réelles avant d'être retenue. **Elle ne tient pas** :

```
20 cycles enregistrés, spawnIndex de 0 à 7
shaVerified : true  sur 20/20
controls    : tous verts sur 20/20
```

Elle serait donc **déjà satisfaite aujourd'hui**, et commanderait le retrait immédiat.

Sauf que ces contrôles **ne peuvent pas voir le défaut invoqué**. Le skill le dit
lui-même, textuellement, à l'Étape 6.8 : *« un `<sha_final>` emprunté au ticket voisin
**passe tous les contrôles** (les deux SHA existent dans le même dépôt) et reste faux
pour toujours »*. `shaVerified` vérifie qu'un SHA **existe**, pas qu'il est celui du bon
ticket. `controls` vérifie la cohérence **interne** du registre (`U` = nombre de findings,
`R ≥ U`), pas la **provenance** des valeurs.

⚠️ **Conclusion : aucune mesure actuelle ne peut valider ni invalider cette doctrine.**
20 cycles sans défaut ne prouvent rien quand l'instrument est aveugle au défaut.

### 3. Le motif écrit de la doctrine n'est pas le bon

SKILL-28 a fondé la règle sur la **fidélité** — le `<sha_final>` emprunté au voisin, le
rattachement des notifications au bon ticket, le registre, le skill qui change sous la
session. C'est plausible et invérifiable, comme le point 2 vient de le montrer.

Or il existe un fondement **économique**, lui parfaitement mesuré : le coût d'un cycle
**croît avec son rang dans la session**. Session `97cfdd24` du 2026-08-22, 5 cycles
`deep`, en `cache_read` (le terme dominant, très loin devant l'output) :

| rang | ticket | `cache_read` du cycle |
|---|---|---|
| 0 | SKILL-26 | 10,6 M |
| 1 | SKILL-28 | 14,7 M |
| 2 | SKILL-31 | **17,6 M** — +66 % sur le premier |
| 3 | SKILL-48 | 15,4 M |

C'est mécanique : chaque tour relit le contexte accumulé, qui grossit à chaque ticket.
**Découper en sessions courtes fait payer chaque cycle moins cher** — et ça, on peut le
vérifier.

⚠️ **Limites à écrire, pas à taire** : `tokens.scope` vaut `session-to-date`, ces
chiffres sont des **deltas** calculés à la main ; le 5ᵉ cycle est faussé par un
lancement parallèle ; un cycle d'une autre session porte un delta négatif (transcript
probablement compacté). Les ordres de grandeur tiennent, pas la précision fine.

## Décision

**Deux gestes dans la même section du skill.** Arbitrage du 2026-08-22.

### 1. La condition de retrait devient un **prérequis de mesure**

Écrire ce qui est vrai : **aucun champ actuel ne détecte le défaut**, donc la condition
ne peut pas encore être appliquée. Et nommer ce qu'il faudrait mesurer pour qu'elle le
devienne — typiquement que `<sha_final>` soit **atteignable depuis la branche du ticket
concerné**, pas seulement qu'il existe.

Une condition qui dit « voici ce qu'il faudrait mesurer, et ça n'existe pas encore » est
**vérifiable** : on peut constater que la mesure manque. Une condition qui pointe des
champs inadéquats ne l'est pas.

⛔ **Ne pas retirer la doctrine** au motif que rien ne l'étaye. Elle n'est pas invalidée,
elle est **non testée** — la retirer sur une absence de preuve produite par un instrument
aveugle serait la même erreur, en sens inverse.

⛔ **Ne pas reformuler la condition sur `shaVerified` / `controls`** : le § Problème 2
montre qu'elle serait satisfaite 20/20 dès aujourd'hui. Ce serait remplacer une condition
fausse par une condition fausse plus discrète.

⚠️ **Pas de formule dictée au mot près.** Ce qui est exigé : que la condition nomme (a)
ce qu'il faut mesurer, (b) pourquoi les champs actuels n'y suffisent pas, (c) où la
mesure devrait vivre. La rédaction appartient à l'implémenteur — leçon de l'escalade E1
de SKILL-49, où une formule verrouillée a empêché sa propre correction.

### 2. Le fondement économique s'ajoute au motif

La doctrine garde ses motifs de fidélité — ils restent vrais, seulement invérifiables —
et gagne le motif mesuré : **le coût par cycle croît avec le rang dans la session**, avec
le chiffre et sa source.

⚠️ **Écrire aussi les limites** de cette mesure (§ Problème 3). Un chiffre donné sans ses
réserves est le genre d'affirmation que la gate de ce dépôt attrape.

⛔ **Ne pas retoucher le chiffre « 3 à 5 »** ni sa qualification (« ordre de grandeur
assumé, pas un seuil mesuré »). Le fondement économique explique **pourquoi** découper,
pas **où** couper — la distribution d'usage (médiane 2, 87 % sous 5) reste la seule
source du chiffre.

### 3. Le lien avec SKILL-46, sans fusion

SKILL-46 doit faire vérifier les `ref` des findings par l'écrivain et relever le
`<sha_final>` après le rebase. C'est **le chaînon qui rendrait la condition applicable**.

⛔ **Ne pas fusionner** : SKILL-46 touche `tools/review-log/` et l'Étape 6.7, celui-ci
touche la § *Note sur les agents parallèles* et `specs/skill-28.md`. Un **renvoi** dans
chacune des deux specs suffit, et il est demandé.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `commands/sdd-run-ticket.md` | — | § *Note sur les agents parallèles* : condition de retrait réécrite en prérequis de mesure (D1) ; fondement économique ajouté au motif (D2) ; renvoi vers SKILL-46 (D3) |
| `specs/skill-28.md` | **SKILL-28** | § Escalades : l'escalade E1 porte sa **clôture** et le renvoi vers ce ticket |
| `__tests__/session-boundary-coherence.test.js` | **SKILL-28** | les assertions de la condition de retrait suivent sa réécriture |
| `__tests__/skill-size-ceiling-coherence.test.js` | **SKILL-27** | re-mesure de `PLAFOND_SKILL` si franchi. Bornée à la constante et son commentaire |

### ✅ Autorisations écrites

Données ici pour **SKILL-28** (`specs/skill-28.md`, `session-boundary-coherence.test.js`) et
**SKILL-27** (`skill-size-ceiling-coherence.test.js`), bornées aux gestes du tableau.

⚠️ `session-boundary-coherence.test.js` **doit** bouger : ses assertions T2 vérifient que la
condition nomme `spawnIndex`, `prompt.length`, `prompt.sections`, `controls`. La
condition changeant de nature, ces assertions changent avec elle — sinon la suite rougit.
C'est attendu, pas un débordement.

⚠️ **D7 — surfaces intouchables** : la sortie JSON de `preflight.mjs`, le contrat d'appel
de `/send`, les hooks backlog, les agent-defs et leur générateur. Aucune ne bouge.

### Plafond de taille

Ce ticket **réécrit** une section et lui ajoute un paragraphe : le solde sera légèrement
positif. `PLAFOND_SKILL` est **sans marge** par construction.

- **Franchi** → re-mesurer avec `mesure()`, poser la valeur sans marge, dater et
  attribuer à SKILL-53. ⛔ Pas un motif d'arrêt (D8).
- **Non franchi** → ne rien toucher. ⛔ **Ne pas baisser le plafond** : S2 est un plafond
  de non-régression, pas une cible (D9).
- **`PLAFOND_PROMPTS` ne bouge pas** : rien n'est écrit dans `prompts/`.

**Commit scopé, obligatoire** — `--only` sur les chemins nommés. `$HOME/.claude` est un
checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **Retirer la doctrine** (§ Décision 1).
- **Instrumenter la mesure manquante** → SKILL-46. Ce ticket **écrit le besoin**, il ne
  le comble pas.
- **Analyser les mesures** (rapport, agrégation, ajustement de dosage) : explicitement
  hors-scope de l'épic `prompt-hors-skill`, et traité ailleurs.
- **Toucher au chiffre 3–5** ni à la distribution qui le fonde.
- **Comprimer le skill** : le vrai gisement de tokens est là (82 585 octets relus à
  chaque tour), mais c'est un autre sujet et il n'a pas de ticket aujourd'hui.

## Tests

Dans `__tests__/session-boundary-coherence.test.js`, convention D3 (ancres déclarées dans le test,
un commentaire-témoin par assertion) :

- **La condition nomme ce qu'il faut mesurer et pourquoi les champs actuels n'y suffisent
  pas** — mutation-témoin : la remplacer par une condition portant sur `prompt.length` /
  `prompt.sections` (l'ancienne) → **rouge**.
- **Le motif porte le fondement économique** (le coût croît avec le rang) —
  mutation-témoin : le retirer → rouge.
- **Les motifs de fidélité subsistent** : la mutation qui les retirerait rougit toujours.
- **`PLAFOND_SKILL` re-mesuré si franchi** : la suite est verte **et** un octet de plus
  au skill la fait rougir ; l'attribution est contrôlée en **forme**
  (`Re-mesuré le AAAA-MM-JJ (SKILL-NN)`), jamais en valeur.

### ⛔ Comment écrire ces mutations-témoins

Quatre pièges déjà pris en défaut sur la chaîne `prompt-hors-skill` :

1. ⛔ Pas de `.*` en mode `s` reliant deux ancres éloignées.
2. ⛔ Pas d'`includes` qu'un titre de section suffit à satisfaire.
3. ⛔ Pas d'assertion satisfaite par de la prose préexistante : scoper l'extraction à la
   section, échec explicite si l'ancre manque.
4. ⛔ Pas de fenêtre glissante en octets : ancrer sur des délimiteurs littéraux.

⚠️ Le skill est **dur-wrappé à ~78 colonnes** : tester sur du texte **aplati**
(`\s+` → un espace), ou garder la phrase-clé sur une seule ligne source.

⚠️ **Utiliser le helper partagé** `__tests__/helpers/prompt-blocks.js` (`extractSection`,
`readNormalized`) — ne pas en réimplémenter une copie : c'est le finding 9 de la gate de
SKILL-49.

⚠️ Chaque mutation est appliquée **réellement**, le rouge constaté, puis révoquée par
l'édition inverse. ⛔ Jamais par `git checkout -- <fichier>`.

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence et gitignore
`node_modules/` : `npm install` y est un préalable **explicite**.

## Vérification

1. **Rouge d'abord** : les assertions réécrites de `session-boundary-coherence.test.js` sont rouges
   avant la réécriture de la section.
2. **La condition est vérifiable** : un lecteur peut constater **que la mesure manque**,
   sans avoir à interpréter. Critère concret — la condition nomme au moins un champ ou un
   contrôle qui **n'existe pas encore** dans les fichiers de cycle.
3. **Aucune formule n'est dictée** : la spec exige des éléments, pas une phrase. Si
   l'implémenteur ne peut pas corriger une formulation sans sortir de son rôle, c'est que
   ce ticket a reproduit le défaut de SKILL-49 — **le signaler**.
4. **Les mutations-témoins** sont appliquées réellement, chaque rouge constaté, puis
   révoquées — sans `git checkout --`.
5. **`PLAFOND_SKILL`** re-mesuré **si et seulement si** franchi ; jamais baissé.
   `PLAFOND_PROMPTS` inchangé.
6. **La suite entière est verte** et **le commit est scopé** aux chemins du § Portée —
   `--only`, checkout vivant : ni `stash` ni `clean`.

## Escalades (D10)

Deux escalades E1 issues de la gate `deep` du 2026-08-22 (3 relecteurs, 18
remontées, 12 findings uniques). Elles demandent un arbitrage sur le *quoi* et ne
sont pas tranchées ici.

### E1 — finding 1 : personne ne porte la mesure `shaReachableFromBranch`
→ Traitée par SKILL-56 (2026-08-24).

**Ce que la gate a trouvé** (2 relecteurs sur 3, indépendamment). Le prérequis de
mesure écrit par ce ticket renvoie à SKILL-46 comme au ticket qui
« l'instrumenterait ». Or SKILL-46 est `status: shipped`, et son § Hors-scope
réserve nommément ce contrôle à SKILL-53 : « Vérifier que le `<sha_final>` est
celui du bon ticket (atteignable depuis la branche du ticket, pas seulement
existant) : c'est le contrôle que **SKILL-53** nomme comme prérequis de sa
condition de retrait ». Son escalade E1 (finding 8 de sa propre gate) le répète :
« Le contrôle qui fermerait ce trou […] est nommément réservé à **SKILL-53** ».

Les deux specs se renvoient donc l'une à l'autre, et **aucun ticket ouvert ne
porte le champ**. Le prérequis, tel qu'écrit, ne peut jamais devenir applicable.

⚠️ Aggravé par ce que SKILL-46 a livré entre-temps : son `verifyRef` ne vérifie
que l'**existence** dans la base d'objets. Sa propre gate a montré (finding 8,
reproduit en réel) qu'un commit orphelin d'un rebase y survit — donc
`refVerified: true` sur un `ref` mort, dans le cas nominal. La mesure manquante
n'est pas seulement absente : ce qui existe à sa place peut être lu à tort comme
la fournissant.

**Ce qui a été corrigé dans le rôle.** Le skill et la clôture de
`specs/skill-28.md` déclarent désormais explicitement le renvoi croisé et le fait
que personne ne l'instrumente ; le champ attendu est nommé (`shaReachableFromBranch`),
ce qui rend le besoin actionnable pour qui le reprendra.

**Pourquoi l'implémenteur ne pouvait pas aller plus loin.** Décider *qui*
instrumente exige de rouvrir un § Hors-scope — celui de SKILL-46 (ticket clos) ou
celui de ce ticket — ou d'ouvrir un ticket dédié. Les trois sont des arbitrages
sur le *quoi*.

**Issues possibles, non tranchées.**
1. Ouvrir un ticket dédié `SKILL-NN` qui porte `shaReachableFromBranch` dans
   `tools/review-log/write.mjs` — l'option la plus propre : chaque spec garde son
   hors-scope, et le renvoi cesse d'être circulaire en pointant un ticket ouvert.
2. Rouvrir le § Hors-scope de SKILL-46 par un ticket de suite, puisque son
   `verifyRef` est déjà le lieu naturel du contrôle.
3. Élargir ce ticket-ci — écarté de fait, il est en cours d'intégration, et sa
   Décision 1 dit explicitement qu'il **écrit le besoin** sans le combler.

**Clôture (SKILL-56, arbitrage du 2026-08-23)** : option 1. `SKILL-56` porte
`shaReachableFromBranch` dans `tools/review-log/write.mjs`, aux côtés de
`refVerified` — pour chaque `ref` de finding en disposition `corrigé`, constat
d'atteignabilité depuis `main` du dépôt cible, jamais bloquant. Le renvoi croisé
entre `specs/skill-46.md` et cette spec cesse d'être circulaire : un ticket ouvert
(et désormais livré) porte la mesure. `commands/sdd-run-ticket.md` § Doctrine de
frontière de session est amendé en conséquence — le prérequis de mesure ne dit
plus que le champ manque, et nomme sa limite (il ne couvre pas `<sha_final>`
lui-même, cf. `specs/skill-56.md` § Décision 1, § Hors-scope) : la condition de
retrait attend désormais une **population de cycles**, pas un instrument.

⚠️ **Amendée par [[SKILL-77]] (2026-08-27)** — la phrase ci-dessus (« la condition de
retrait attend désormais une population de cycles, pas un instrument ») n'est plus
vraie : SKILL-77 l'a retirée de `commands/sdd-run-ticket.md` (voir `specs/skill-77.md`
§ Correction attendue). Le paragraphe ci-dessus n'est pas réécrit : il reste le compte
rendu de ce que ce ticket avait décidé et livré à sa date. Bandeau posé par
[[SKILL-81]] (arbitrage du 2026-08-28).

### E1 — finding 6 : `specs/skill-28.md` § Décision 3 prescrit toujours la condition retirée
→ Traitée par SKILL-53 (2026-08-24).

**Ce que la gate a trouvé.** Le § Décision 3 de `specs/skill-28.md` porte, en
forme impérative (« La condition, telle qu'elle doit être écrite dans le skill : »),
un blockquote qui prescrit la condition fondée sur `prompt.length` /
`prompt.sections` / « indépendants de `spawnIndex` » — celle que ce ticket vient
de retirer parce qu'elle est vraie par construction. Le paragraphe voisin, non
amendé, affirme encore « ⚠️ En attendant, la condition de retrait **est livrée
telle quelle** dans le skill ».

Le contrat et le livrable se contredisent frontalement, et c'est le contrat qui a
la forme impérative : une passe de conformité conclurait à une régression et
ré-appliquerait la condition défectueuse.

**Ce qui a été corrigé dans le rôle.** Le § Escalades de `specs/skill-28.md` — la
seule partie de ce fichier que le § Portée de ce ticket autorise — déclare
désormais que le § Décision 3 et le paragraphe « livrée telle quelle » sont
*superseded* par SKILL-53.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Réécrire le § Décision 3
lui-même sort de l'autorisation écrite, bornée au § Escalades.

**Issues possibles, non tranchées.**
1. Un ticket de suite autorisé sur `specs/skill-28.md` § Décision 3, qui remplace
   le blockquote par un renvoi à SKILL-53.
2. Considérer la mention *superseded* comme suffisante — une spec livrée est un
   compte rendu daté, pas un document vivant qu'on réécrit rétroactivement. Dans
   ce cas, poser la règle générale quelque part, pour que le prochain lecteur
   sache qu'un § Décision d'un ticket `shipped` n'est plus prescriptif.
3. Traiter la question au niveau de la doctrine du dépôt : « une spec livrée
   décrit-elle ce qui a été fait, ou ce qui doit être ? » — décision de fond, qui
   dépasse ce ticket et conditionne les deux options précédentes.
