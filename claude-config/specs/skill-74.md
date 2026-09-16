---
id: SKILL-74
title: SKILL-66 finding 4 : pre-assertion avant le rm --cached de D3, controler avant de muter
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

# SKILL-74

## Symptôme

La séquence prescrite par la § D3 de `specs/skill-66.md` **écrit dans l'index du
checkout live avant d'avoir rien contrôlé** : `git rm --cached <chemin>`, puis
l'assertion `git diff --cached --name-status`, puis le commit.

Quand l'assertion échoue pour la raison même qu'elle annonce — une session
voisine a stagé autre chose —, l'opérateur s'arrête avec **sa propre
suppression stagée dans `$HOME/.claude`**, et aucun geste de réparation ne lui
est permis : `reset`, `checkout` et `stash` sont interdits par le § Règles
strictes de `commands/sdd-run-ticket.md` (« Ne jamais écrire dans un checkout
live »).

Scénario mesuré par la gate de SKILL-66 : la session B est entre son
`git add -- $PATHS` et son `commit --only` de l'Étape 5.5 ; la session A lance
D3, l'assertion rend deux lignes (`D<TAB>settings.json` + `M<TAB>backlog.json`),
A s'arrête comme prescrit. Le `D settings.json` reste stagé — le `git status` de
l'utilisateur montre une suppression qu'il n'a pas demandée, l'assertion
échouera de la même façon pour la prochaine session qui tentera un dé-suivi, et
un `merge --ff-only` de `/send` touchant ce fichier sera refusé.

C'est, des sept escalades ouvertes au 2026-08-25, **la seule qui laisse un dépôt
dans un état sale**.

## Cause racine

D3 énonce littéralement « la séquence prescrite », dans cet ordre, comme une
boîte fermée à trois lignes. L'implémenteur de SKILL-66 ne pouvait pas y ajouter
une quatrième étape sans toucher au *quoi* ; il a donc laissé la séquence
intacte et escaladé (E1, finding 4).

Arbitrage rendu par l'utilisateur le 2026-08-25 : **issue 1 — pré-assertion**.

Motif : elle supprime la **classe** de panne — contrôler avant de muter — sans
toucher au régime live, dont toute la valeur tient à ce qu'il est absolu.
L'issue 2 (autoriser `git reset -- <chemin>` comme issue de secours) ouvrirait
une exception dans cet interdit ; un interdit avec une exception se négocie
ensuite.

## Correction attendue

Faire précéder le `git rm --cached` d'une assertion qui doit rendre **vide** :
l'index du checkout live ne porte rien avant qu'on y touche. Le voisin est
alors détecté **avant** toute écriture, et l'opérateur qui s'arrête n'a rien à
défaire.

La séquence de D3 passe donc à quatre étapes, et D3 doit dire **pourquoi** cet
ordre est le bon — sans quoi un futur lecteur la « simplifiera » en trois.

⚠️ **La fenêtre résiduelle doit être écrite, pas tue** : un voisin peut stager
entre la pré-assertion et le `rm`. Elle passe de plusieurs secondes à quelques
millisecondes, mais elle n'est pas nulle. D3 dit ce qui se passe alors — et
l'issue 2 (exception `git reset -- <chemin nommé>`) a été **examinée et
écartée** à l'arbitrage : le consigner, pour que la question ne soit pas
rouverte par ignorance.

⛔ Ne pas assouplir le régime live. Ne pas introduire de `reset`, `checkout` ni
`stash`, même scopés, même en commentaire d'exemple.

## Portée

| Fichier | Geste |
|---|---|
| `specs/skill-66.md` § D3 | la pré-assertion, l'ordre justifié, la fenêtre résiduelle écrite |
| l'artefact qui **exécute** cette séquence | mise en conformité — l'implémenteur le localise (D3 est une prescription : vérifier si un skill ou un outil la porte déjà, et le dire) |
| `specs/skill-66.md` | marquer l'escalade « finding 4 » traitée, **par l'outil** (`backlog escalations close SKILL-66 --by SKILL-74 --date <jour>`) |

⚠️ `specs/skill-66.md` est une spec **livrée** : la modifier ici est légitime
parce que c'est l'objet même du ticket (corriger une décision), mais l'édition
reste **bornée à D3** et à la section d'escalade. Ne rien reformuler au passage.

## Tests

1. La séquence prescrite par D3 comporte bien une assertion **avant** toute
   commande mutante — vérifié sur l'ordre des commandes, pas sur leur présence.
   Mutation qui doit rougir : replacer le `rm --cached` en tête.
2. La séquence ne contient ni `reset`, ni `checkout`, ni `stash`, sous aucune
   forme. Mutation qui doit rougir : ajouter un `git reset -- <chemin>` comme
   issue de secours.
3. D3 énonce explicitement la fenêtre résiduelle. Mutation qui doit rougir :
   retirer ce passage — l'assertion vise le texte que **ce** ticket ajoute, pas
   une phrase préexistante de D3.

⚠️ Le fichier de test porte le suffixe `-coherence` (garde de symétrie de
SKILL-65, `__tests__/test-selection-coherence.test.js`). Étendre un fichier
existant si l'un couvre déjà `specs/skill-66.md` ; sinon en créer un, et dire
pourquoi aucun existant ne convenait.

## Vérification

1. `npm test` entièrement vert.
2. Rejouer le scénario de collision de la gate — sur des dépôts jetables, jamais
   sur `$HOME/.claude` — et constater que l'index reste **propre** après un
   arrêt sur pré-assertion.
3. `node tools/backlog/backlog.mjs escalations` : « finding 4 » de SKILL-66
   n'est plus listée parmi les ouvertes.
