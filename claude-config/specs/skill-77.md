---
id: SKILL-77
title: SKILL-56 : la condition de retrait de la doctrine de session est inapplicable, le dire
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-25
---

# SKILL-77

## Symptôme

Le § « Doctrine de frontière de session » de `commands/sdd-run-ticket.md`
promet une condition de retrait que **personne ne peut exécuter**.

Trois énoncés du même paragraphe se contredisent :

- il affirme que le champ manquant « existe désormais »
  (`shaReachableFromBranch`) et que la condition de retrait « attend une
  **population de cycles**, pas un instrument » ;
- or `shaReachableFromBranch` porte sur les **`ref` de findings**, jamais sur
  `<sha_final>` — le texte l'admet lui-même trois lignes plus bas ;
- et le **déclencheur** de retrait, resté intact, est formulé sur
  `<sha_final>` : « retirer la doctrine si … le `<sha_final>` reste atteignable
  depuis la branche du ticket concerné … Ce constat se fait sur les fichiers de
  cycle ».

Conséquence pour l'opérateur qui appliquera la procédure : il ouvrira
`~/sdd-metrics/cycles/*.json` et n'y trouvera **aucune** atteignabilité de
`<sha_final>`. Soit il reste bloqué, soit il lit `findings[].shaReachableFromBranch`
à sa place — une autre quantité, absente des cycles sans finding `corrigé` — et
retire la doctrine sur la mauvaise preuve.

C'est le symétrique exact du défaut que SKILL-53 avait corrigé sur
`shaVerified` / `controls`.

## Cause racine

Deux décisions du **même** ticket (SKILL-56) se contredisent sur le texte à
produire : la § Décision 4 demandait d'écrire que la condition « attend une
population de cycles, pas un instrument » — ce qui n'est vrai que si le
déclencheur porte sur ce que le champ mesure réellement — tandis que la
§ Décision 1 interdisait d'étendre `shaReachableFromBranch` à `<sha_final>`, et
le § Hors-scope interdisait de toucher au déclencheur. L'implémenteur a écrit ce
qu'on lui demandait et escaladé (E1, finding 2).

Arbitrage rendu par l'utilisateur le 2026-08-25 : **issue 3 — reformuler la
seule Décision 4**.

⚠️ **Le motif de cet arbitrage est technique, pas économique, et il est le cœur
de ce ticket** : l'issue 1 (étendre la mesure à `<sha_final>`) **ne marcherait
pas**. Le ⛔ de la § Décision 1 de `specs/skill-56.md` l'explique déjà —
l'atteignabilité ne discrimine pas un `<sha_final>` emprunté au ticket voisin,
puisque le SHA du voisin est lui aussi ancêtre de `main`. Un tel champ serait
**toujours vert**, donc une preuve inventée : exactement ce que tout ce
dispositif combat. L'issue 2 (réécrire le déclencheur sur les `ref` de findings)
rouvrirait un arbitrage rendu par SKILL-53.

## Correction attendue

Dire la vérité sur l'état de la mesure, dans le § « Doctrine de frontière de
session » :

1. L'instrument `shaReachableFromBranch` existe **pour son objet propre** (les
   `ref` de findings en disposition `corrigé`) — cette part du texte est juste
   et reste.
2. La **condition de retrait de la doctrine**, elle, n'est **pas applicable** :
   aucun champ enregistré ne mesure l'atteignabilité de `<sha_final>`, et — le
   point qui doit être écrit noir sur blanc — un tel champ ne **pourrait pas**
   discriminer le motif visé, un `<sha_final>` emprunté au voisin étant lui
   aussi ancêtre de `main`. Ce n'est donc pas un instrument qui manque : c'est
   ce motif-là qui n'est pas mesurable par atteignabilité.
3. Retirer, en conséquence, la phrase « attend une **population de cycles**, pas
   un instrument » — elle promet un horizon qui n'existe pas.

**Assumer que la doctrine n'a pas d'horizon de retrait mesurable aujourd'hui.**
Une doctrine sans date de péremption est plus honnête qu'une procédure de
retrait qui ne peut pas s'exécuter. Écrire ce choix, plutôt que de le laisser
implicite — sans quoi un futur lecteur rouvrira la question en croyant combler
un oubli.

⛔ Ne pas toucher au **déclencheur** de retrait lui-même ni au reste de la
doctrine (arbitrés par SKILL-53, non rouverts), ni à l'écrivain
`tools/review-log/write.mjs`, ni au format des fichiers de cycle.

## Portée

| Fichier | Geste |
|---|---|
| `commands/sdd-run-ticket.md` § « Doctrine de frontière de session » | la reformulation ci-dessus, **bornée à ce paragraphe** |
| `__tests__/skill-size-ceiling-coherence.test.js` | re-mesure du plafond, voir ci-dessous |
| `specs/skill-56.md` | marquer l'escalade traitée, **par l'outil** (`backlog escalations close SKILL-56 --by SKILL-77 --date <jour>`) |

⚠️ **Le plafond de taille du skill** : ce ticket retire une phrase et en ajoute
une autre, donc le chiffre peut monter **ou** baisser. ⛔ Une baisse n'est
admise que si du contenu a **réellement quitté le fichier** (règle écrite dans
le commentaire de `PLAFOND_SKILL`, `specs/skill-54.md` D4) : ici, retirer une
phrase fausse pour en écrire une vraie n'est pas un déménagement de contenu. Si
le chiffre baisse, le dire explicitement et le justifier ; s'il monte, c'est un
franchissement voulu (D8). Dans les deux cas, **re-mesurer avec l'instrument du
test** (`mesure()`), jamais estimer.

## Tests

⚠️ Ce ticket est **éditorial**. Ne pas écrire d'assertion qui récite la phrase
qu'on vient d'ajouter : une assertion sur un texte écrit dans le même commit ne
verrouille rien (findings 3 et 4 de la revue de SKILL-64). Les assertions
ci-dessous portent sur ce qui doit **rester faux ou absent**, ce qu'une
reformulation ultérieure pourrait défaire sans le vouloir.

1. Le § « Doctrine de frontière de session » ne contient plus la promesse
   « attend une population de cycles, pas un instrument ». Mutation qui doit
   rougir : la réintroduire.
2. Le paragraphe énonce explicitement que la condition de retrait n'est pas
   applicable **et** pourquoi (l'atteignabilité ne discrimine pas un
   `<sha_final>` emprunté). Mutation qui doit rougir : retirer la justification
   en gardant le constat — c'est elle qui empêche de rouvrir la question par
   ignorance, et c'est donc elle qu'il faut verrouiller, pas le constat seul.
3. Non-régression : le **déclencheur** de retrait et le reste de la doctrine
   sont inchangés. Mutation qui doit rougir : reformuler le déclencheur.

Le fichier de test porte le suffixe `-coherence` (garde de symétrie de
SKILL-65). Un fichier couvre déjà `commands/sdd-run-ticket.md` : l'étendre
plutôt qu'en ouvrir un, ou dire pourquoi aucun ne convenait.

## Vérification

1. `npm test` entièrement vert, plafond de taille compris.
2. `git diff` sur `commands/sdd-run-ticket.md` : seul le paragraphe visé a bougé.
3. Lire le paragraphe livré **comme si on découvrait le sujet**, et vérifier
   qu'on en ressort en sachant trois choses : que l'instrument existe pour les
   `ref`, que la condition de retrait ne s'applique pas, et pourquoi elle ne
   pourra pas s'appliquer par ce moyen. Si l'une des trois manque, le texte
   n'est pas fini.
4. `node tools/backlog/backlog.mjs escalations` : l'escalade de SKILL-56 n'est
   plus listée parmi les ouvertes.

## Escalades (D10)

### E1 (finding 4) — deux specs livrées continuent d'affirmer au présent la phrase que ce ticket retire
→ Traitée par SKILL-81 (2026-08-28).

**Ce que la gate a trouvé.** Ce ticket retire du skill la promesse « la condition
de retrait attend une **population de cycles**, pas un instrument ». Cette phrase
survit ailleurs, sous deux formes qu'aucune garde ne couvre — les tests posés ici
lisent `commands/sdd-run-ticket.md`, jamais une spec :

- `specs/skill-56.md` § Décision 4 la porte **à l'impératif**, comme une consigne
  encore à exécuter : « Réécrire cette phrase — et **elle seule** — pour dire que
  la mesure est disponible et que la condition attend maintenant une **population**
  de cycles, pas un instrument. » Le marqueur `→ Traitée par SKILL-77` posé par
  l'outil vit une centaine de lignes plus bas, sur le **titre de l'escalade**,
  jamais au point où la consigne est écrite.
- `specs/skill-53.md` § Clôture la porte comme **constat d'état du skill** :
  « `commands/sdd-run-ticket.md` § Doctrine de frontière de session est amendé en
  conséquence … : la condition de retrait attend désormais une **population de
  cycles**, pas un instrument. » Description devenue fausse au commit livré, et
  sans aucun renvoi vers ce ticket.

Le chemin de lecture qui fait mal n'est pas hypothétique : la doctrine livrée
**renvoie elle-même** à `specs/skill-56.md`. Le lecteur qui suit ce renvoi pour
comprendre pourquoi le champ ne couvre pas `<sha_final>` tombe sur une consigne qui
lui dit le contraire de ce qu'il vient de lire.

Précédent exact dans ce dépôt : l'escalade E1 finding 6 de SKILL-53, ouverte pour
le même motif (« `specs/skill-28.md` § Décision 3 prescrit toujours la condition
retirée »).

**Pourquoi l'implémenteur ne pouvait pas le corriger.** `specs/skill-53.md` n'est
pas au § Portée de ce ticket. Et sur `specs/skill-56.md`, le § Portée n'autorise
qu'un seul geste — « marquer l'escalade traitée, **par l'outil** » : éditer le
corps de sa § Décision 4 déborde ce mandat. Les deux fichiers sont par ailleurs des
specs **livrées**, que la doctrine du dépôt traite comme des comptes rendus datés
(`specs/skill-57.md` § D1, politique reprise par SKILL-72). Toucher à leur corps
est un arbitrage de périmètre, pas une mise en conformité.

**Issues possibles, non tranchées :**

1. **Poser un bandeau d'amendement** sur les deux sites — la convention maison
   `⚠️ **Amendée par [[SKILL-77]]**`, celle-là même que SKILL-74 vient d'appliquer
   à `specs/skill-70.md`. Cohérent avec le précédent le plus récent, et laisse le
   compte rendu daté intact. Suppose d'étendre le § Portée de ce ticket à deux
   specs livrées.
2. **Un ticket dédié**, qui traite ces deux sites et cherche s'il en existe
   d'autres — la phrase a pu essaimer ailleurs. Plus sûr sur la couverture, au prix
   d'un cycle de plus pour deux bandeaux.
3. **Mécaniser** : un contrôle qui interdit qu'une phrase retirée du skill par un
   ticket subsiste au présent dans une spec livrée sans bandeau. ⚠️ Proche de ce
   que SKILL-73 a construit pour les chemins renommés, mais sur de la **prose**,
   pas sur des noms de fichiers — la détection y est bien moins nette.
4. **Ne rien faire**, en tenant que le marqueur `→ Traitée par SKILL-77` sur le
   titre de l'escalade de `specs/skill-56.md` suffit. ⚠️ C'est le statu quo que le
   finding décrit comme trompeur, et il ne dit rien du tout de `specs/skill-53.md`.

⚠️ Ce que ce ticket a bien fermé, et qu'aucune issue ne doit rouvrir : le skill
lui-même est corrigé et gardé par un test. L'arbitrage ne porte que sur les
**specs livrées** qui décrivent son état d'avant.
