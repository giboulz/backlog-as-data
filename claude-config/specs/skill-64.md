---
id: SKILL-64
title: Etape 6.6.5 : imposer le tag E1/E3 en tete du titre du ### d escalade, et reparer skill-56
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-24
---

# SKILL-64

## Problème

**Le format d'escalade que ce dépôt produit n'a jamais dit où mettre le tag — et un
lecteur mécanique existe désormais qui en dépend.**

L'Étape 6.6.5 de [`commands/sdd-run-ticket.md`](../commands/sdd-run-ticket.md)
(SKILL-31) fixe le **contenu requis** d'une escalade et refuse délibérément d'en fixer
la forme :

> « **Contenu requis, pas de gabarit littéral** à recopier au mot près (une formule
> verrouillée empêche sa propre correction si sa logique se révèle fausse) — quatre
> éléments : le **numéro du finding** dans le registre de l'Étape 6.6 et son type
> (E1 ou E3) ; … »

Ce refus est juste pour la **prose**. Mais il laisse indéterminé un point qui n'est pas
de la prose : **la position du tag `E1`/`E3` dans le titre du `###`**. Or `BLG-08`
(dépôt `backlog-cli`, livré le 2026-08-24) a livré `backlog escalations`, un lecteur
qui reconnaît une escalade à « un `###` fils dont le titre **commence par** `E1`, `E3`
ou `E1/E3` ». Ce que le producteur ne garantit pas, le lecteur l'a inféré.

Mesuré le 2026-08-24 sur `specs/` de ce dépôt, avec le code livré par BLG-08 :

| | |
|---|---|
| `###` sous `## Escalades (D10)` | 19 |
| reconnus (tag en tête) | 16 |
| non reconnus | 3 |
| dont **prose légitime** | 2 — `specs/skill-48.md:256` et `specs/skill-49.md:287`, tous deux `### Leçon…` |
| dont **escalade réelle invisible** | **1** — `specs/skill-56.md:308`, `### Finding 2 de la gate — E1` |

`specs/skill-56.md:308` est une escalade **ouverte** (aucun marqueur `→ Traitée par`),
écrite le 2026-08-24 par un orchestrateur qui suivait l'Étape 6.6.5 **à la lettre** :
son titre porte bien le numéro du finding et son type, simplement pas dans cet ordre.
Elle est donc invisible à `backlog escalations`, et l'opérateur qui lance l'outil
conclut qu'aucun arbitrage n'est en attente sur SKILL-56 — exactement le défaut
« write-only » que SKILL-31 et BLG-08 existent l'un et l'autre pour fermer.

⚠️ Ce n'est pas le rapport 1/19 qui motive ce ticket, c'est **laquelle** : la spec la
plus récente du corpus. Et le précédent est déjà consigné — `specs/skill-50.md`, écrit
**après** SKILL-31, est resté en famille B (`## Escalade …`, sans conteneur) sans que
rien ne rougisse. Une convention que rien n'applique dérive.

## Décision

**Le producteur fixe la position du tag ; il ne délègue pas ce point à l'inférence du
lecteur.**

### D1 — ce qui devient prescrit, et ce qui reste libre

L'Étape 6.6.5 gagne **une** contrainte de forme, et une seule : le titre du `###` d'une
escalade **commence par** son tag — `E1`, `E3` ou `E1/E3`, éventuellement suffixé
(`E1-a`, `E1.b`, `E1 (finding 2)`) — suivi du reste du titre.

```
### E1 (finding 2) — la position du tag dans le titre
```

⛔ **Rien d'autre ne change.** Les quatre éléments de contenu restent « requis, pas de
gabarit littéral » : ce ticket ne verrouille pas une phrase, il verrouille un
**préfixe**. La raison invoquée par SKILL-31 pour refuser le gabarit (« une formule
verrouillée empêche sa propre correction ») ne s'applique pas à un préfixe de trois
caractères, qui ne porte aucun jugement.

### D2 — pourquoi ici et pas dans le lecteur

L'issue courte serait d'élargir le lecteur (accepter le tag n'importe où). Elle est
écartée **dans `BLG-11`**, pour deux raisons qui tiennent aussi vues d'ici :

1. elle transformerait la règle en « tout titre mentionnant `E1` est une escalade », ce
   qui ferait de `### Leçon : ne pas confondre E1 et E2` une escalade fantôme ;
2. le lecteur n'est pas propriétaire du format. La règle de propriété
   ([`specs/skill-01.md`](skill-01.md)) veut que l'artefact décide chez lui : le format
   d'escalade vit dans `commands/sdd-run-ticket.md`, donc ici.

⚠️ **Ce ticket ne se suffit pas à lui-même**, et c'est assumé : prescrire sans rien qui
fasse rougir la dérive suivante, c'est répéter `skill-50`. La moitié **lecteur** est
`BLG-11` (dépôt `backlog-cli`) — un `###` sous conteneur qui contient un token E sans
commencer par lui déclenche un avertissement. Les deux moitiés sont nécessaires ; aucune
ne bloque l'autre (ordre de livraison indifférent).

### D3 — `specs/skill-56.md` est réparé dans ce ticket

Le titre de `specs/skill-56.md:308` passe de `### Finding 2 de la gate — E1` à la forme
prescrite par D1. ⛔ **Seul le titre change** : le corps de l'escalade, son constat, ses
issues et le reste du fichier sont intacts. L'escalade **reste ouverte** — la réparer,
c'est la rendre visible, pas la traiter.

⚠️ Ne pas ajouter de marqueur `→ Traitée par` : ce marqueur appartient à l'outil
(`escalations close`), et l'escalade de SKILL-56 n'a pas été arbitrée.

### D4 — pas de rattrapage de la famille B

Les 7 titres de famille B (`## Escalade …`, sans conteneur) ne sont **pas** touchés. Ils
sont lus par `backlog escalations` (BLG-08 lit les deux familles) : ils ne sont
invisibles à personne, donc rien ne presse. Les convertir est un geste distinct, sans
urgence mesurée.

## Portée

| Fichier | Geste |
|---|---|
| `commands/sdd-run-ticket.md` (§ Étape 6.6.5) | la prescription D1 — le titre du `###` commence par son tag, avec l'exemple |
| `specs/skill-56.md` | **le seul titre** de la ligne 308, mis en conformité (D3) |
| `__tests__/…` | le test de forme qui verrouille la présence de la prescription dans le skill |

⚠️ Ce dépôt verrouille ses skills par des **tests de forme** sur le texte des
`commands/*.md` : la prescription doit en avoir un, sans quoi elle est exactement aussi
fragile que ce qu'elle remplace.

## Hors-scope

- **Élargir le lecteur** (`GRAMMAR_TAG_RE` de `backlog-cli`) — c'est `BLG-11`, et c'est
  écarté là-bas comme solution unique.
- **L'avertissement sur un `###` non conforme** — moitié lecteur, `BLG-11`.
- **Convertir les 7 titres de famille B** — D4.
- **Traiter l'escalade de SKILL-56** : ce ticket la rend visible, il ne l'arbitre pas.
- **Verrouiller les quatre éléments de contenu** de l'Étape 6.6.5 : SKILL-31 les laisse
  libres pour une raison qu'il écrit, et cette raison tient.

## Tests

1. Test de forme : le § Étape 6.6.5 de `commands/sdd-run-ticket.md` contient la
   prescription D1 (le titre commence par le tag) et son exemple. Rouge avant l'édition.
2. Test de forme : la prescription nomme les trois tags acceptés (`E1`, `E3`, `E1/E3`)
   et mentionne la suffixation.
3. `specs/skill-56.md` : le titre de la ligne visée satisfait la grammaire — un `###`
   sous `## Escalades (D10)` dont le titre commence par `E1`.
4. `specs/skill-56.md` : **aucune** autre ligne du fichier n'a changé (assertion sur le
   diff, pas sur la lecture à l'œil).
5. Non-régression : le fichier ne porte toujours **aucun** marqueur `→ Traitée par`
   (l'escalade reste ouverte, D3).

## Vérification

1. Les tests 1 et 2 sont **rouges avant** l'édition du skill.
2. Confrontation sur le corpus, en lecture seule : après le geste D3, le compte de
   `###` sous conteneur reconnus par la grammaire de BLG-08 passe de **16 à 17** sur
   19, et les 2 non reconnus restants sont les deux `### Leçon…` (prose légitime,
   attendue). Un écart se **justifie** — il ne se contourne pas.
3. `git diff --stat` sur `specs/skill-56.md` : **1 insertion, 1 suppression**. Plus que
   ça, c'est que le corps a bougé.
4. Le diff ne contient **aucun** fichier hors du § Portée.
5. La suite entière est verte.
