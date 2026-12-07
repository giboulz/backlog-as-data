---
id: SKILL-231
title: /suivi : au plus 3 voies actives et disjonction refaite après re-maturation d'escalade
type: ticket
status: shipped
priority: should
kind: feature
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-11-15
---

# SKILL-231

## Problème

`/suivi` découpe une vague en voies parallèles aux fichiers disjoints
(`commands/suivi.md`, « Faire l'analyse de disjonction »), et l'utilisateur lance
un `/sdd-run-lot` par voie. Deux trous sont apparus le 2026-11-14 au soir, avec
cinq conversations sur whereismycard :

1. **Aucune limite de voies actives.** Chaque `/send` délégué tient le verrou de
   `main` 10 à 25 min, à cause de la re-vérification. Constat en direct : un
   détenteur l'a gardé ~12 min pendant que trois autres attendaient. Au-delà d'un
   certain nombre de voies, la file grossit plus vite qu'elle ne se vide, et une
   attente de plus de 30 min fait abandonner `send.mjs` avec le code 12
   (`VERROU_ATTENTE_MAX_MS`, `tools/flow/verrou.mjs`).
2. **L'escalade casse la disjonction sans que personne le voie.** Une escalade
   arrête la passe de sa voie (`commands/sdd-run-lot.md`, « Un cycle qui a ouvert
   une escalade »). L'arbitrage re-mature la spec en pleine vague, et la nouvelle
   § Portée peut toucher des fichiers d'une voie encore active. La disjonction
   calculée au départ devient fausse, et rien ne la recalcule. Le soir du
   2026-11-14 : escalades sur BREW-47, DECK-PAGE-181 et POSS-10.

## Décision

Arbitrée en conversation le 2026-11-15 :

- **Au plus 3 voies actives à la fois** (chiffre validé par l'utilisateur). `/suivi`
  ne propose que 3 voies à lancer ; les suivantes sont affichées « en attente
  d'une voie libre ». Une voie arrêtée sur une escalade libère sa place.
- **Après une re-maturation d'escalade, la disjonction est refaite** : la nouvelle
  § Portée est comparée aux voies encore actives. Pas de recouvrement : la voie
  repart. Recouvrement : elle attend la fin de la voie concurrente, et le plan le
  montre.
- Verrou des écrivains de `main` : SKILL-230 (BLG-17, dans `backlog-cli`, est
  caduc et sa décision y est passée le 2026-11-15).

## Portée

Dépend de SKILL-230 : la consigne de la Portée 5 renvoie à la procédure de
commit de maturation sous verrou que SKILL-230 écrit dans
`commands/sdd-run-lot.md`, Étape 2.

Constats faits à la maturation (2026-11-15), à rejouer au codage, dans
`tools/suivi/render.mjs` :
- `grep -n "commandeActive" tools/suivi/render.mjs` : la commande d'une voie est
  calculée dans `deriverEtat`. Elle est active si la voie est `○` dans une vague
  débloquée, sans limite de nombre. Ses consommateurs sont `lancables` /
  `devenusLancables` (SKILL-213) et la section « À lancer » de la page.
- `voiesLibres` compte les voies `○` des vagues débloquées.
- `grep -n "faites" tools/suivi/render.mjs` : les sites où les voies faites sont
  lues, reportées et restaurées (lecture de la page précédente, sortie,
  amendement, restauration par `annuler`).
- Les drapeaux de `page` sont dans `DRAPEAUX_PAGE`, dont héritent `promouvoir`,
  `annuler` et `fermer` (table `VERBES`).
- `tools/suivi/page.html` range dans `bloquee` toute voie `○` d'une vague
  débloquée sans commande active (`grep -n "bloquee" tools/suivi/page.html`).

### 1. Au plus 3 voies actives : la limite est calculée par l'outil

`tools/suivi/render.mjs`, `deriverEtat` :

- Constante exportée `VOIES_ACTIVES_MAX = 3`, le chiffre de la § Décision.
- Une voie est **active** quand elle est non humaine, marquée `▶`, et **pas
  arrêtée sur une escalade** (point 2). Les voies humaines ne comptent pas et ne
  sont pas limitées. La limite vaut **par plan**.
- `places = max(0, VOIES_ACTIVES_MAX − nombre de voies actives)`. Parmi les voies
  non humaines dont la commande serait active selon la règle actuelle, seules les
  `places` premières **dans l'ordre du plan** (vagues, puis voies, dans l'ordre du
  fichier) gardent `commandeActive = true`. Les autres passent à `false`, avec la
  raison `en attente d'une voie libre (<voies actives, séparées par des virgules>
  en cours, au plus 3)`. Nommer les voies qui occupent les places rend visible un
  `wip` résiduel. Cette raison ne s'applique qu'à une voie qui, sans la limite,
  aurait été lançable.
- `voiesLibres` compte désormais les voies lançables **après** la limite, plus
  les voies humaines libres. Sinon la ligne d'état annoncerait des voies
  qu'« À lancer » ne montre pas. **Régime sans `backlog.json`** : aucune commande
  n'existe (`commandeDe` rend `null`), la limite ne s'applique pas, et
  `voiesLibres` garde sa règle actuelle.
- `lancables` / `devenusLancables` suivent `commandeActive` : une voie bridée
  n'est pas « devenue lançable ».
- `tools/suivi/page.html` : une voie bridée par la limite n'entre pas dans
  `bloquee`, et sa vague ne s'affiche pas « bloquée » pour cette seule raison.
  Elle reste `ouverte`, et la carte de la voie porte sa raison.
  `rules/page-plan-suivi.md` dit ce régime. Si ce fichier est sous un plafond de
  `__tests__/skill-size-ceiling-coherence.test.js`, le rehausser est permis,
  après re-mesure par l'instrument du dépôt, selon la convention du fichier.

### 2. Voie arrêtée sur une escalade : elle libère sa place

- Deux drapeaux ajoutés à `DRAPEAUX_PAGE`, et donc acceptés par `page`,
  `promouvoir`, `annuler` et `fermer` :
  - `--escalations-lues` (sans valeur) : l'agent atteste avoir lancé
    `node "$HOME/.claude/tools/backlog/backlog.mjs" escalations` depuis
    `<chemin_main>` pour ce rendu ;
  - `--escalade <ID>` (répétable) : un ticket **du plan** qui figure dans cette
    sortie. Son id est le premier champ de la ligne, jusqu'au premier ` · `,
    comparé **égal**. Un id hors du plan fait échouer la commande, comme les autres
    drapeaux. `--escalade` sans `--escalations-lues` → refus.
- `commands/suivi.md`, Étape 4, table « Ce qui reste à l'agent » : une ligne pour
  ces deux drapeaux.
- Une voie **non `✔`** dont un ticket est passé en `--escalade` est **arrêtée sur
  escalade**. Une voie `✔` ne l'est jamais : son escalade relève d'un ticket
  traitant, pas de la voie. Une voie arrêtée sur escalade ne compte pas parmi les
  actives. Sa commande est inactive, avec la raison `escalade ouverte sur <ID> —
  à arbitrer`, qui passe avant toutes les autres raisons. Un ticket présent dans
  deux voies arrête les deux.

### 3. Disjonction refaite après une re-maturation d'escalade

- Trois données nouvelles, **reportées par tous les chemins qui reportent
  `faites`** (lecture de la page précédente, sortie, amendement, restauration).
  Chacune est filtrée sur les voies du plan courant ; une page d'avant le ticket
  les lit vides :
  - `escaladees` : les voies arrêtées sur escalade ;
  - `aRevoir` : les voies dont la disjonction est à refaire ;
  - `recouvrements` : des paires `voie → concurrentes`.
- **Mise à jour d'`escaladees`, seulement si `--escalations-lues` est passé.**
  `escaladees` est alors l'ensemble calculé au point 2. Chaque voie présente dans
  l'`escaladees` précédente et absente du nouvel ensemble, sans être `✔`, entre
  dans `aRevoir`. **Sans `--escalations-lues`**, `escaladees` est reportée telle
  quelle et aucune voie n'entre dans `aRevoir` : un succès ne se déduit pas d'une
  absence (le principe déjà appliqué à `--pull-ok`).
- Une voie de `aRevoir` a une commande inactive, avec la raison `re-maturée après
  escalade — disjonction à refaire`. L'outil imprime pour elle une ligne
  `disjonction à refaire : <voie>`.
- Deux drapeaux, ajoutés à `DRAPEAUX_PAGE`, lèvent cet état, et seulement eux :
  - `--disjoint <voie>` : la voie sort de `aRevoir` ;
  - `--recouvre <voie>=<concurrente>`, **répétable** (une voie peut attendre
    plusieurs concurrentes) : la voie sort de `aRevoir`, et ses concurrentes
    entrent dans `recouvrements`. Sa commande reste inactive, avec la raison
    `attend <concurrentes> (recouvrement après re-maturation)`, tant qu'une de
    ses concurrentes n'est pas `✔`. Une concurrente retirée du plan est oubliée.
  - Refus : voie hors du plan ; voie qui n'est pas en `aRevoir` ; concurrente
    égale à la voie ; forme sans `=` ; concurrente d'une vague dont l'`apres`
    atteint, directement ou par transitivité, la vague de la voie (interblocage :
    la concurrente attendrait la voie qui l'attend).
- **Le jugement reste à l'agent.** `commands/suivi.md`, Étape 3 (mode mise à
  jour), gagne la consigne : pour chaque `disjonction à refaire`, ouvrir la
  § Portée re-maturée du ticket porteur **et**, si l'escalade a été fermée par un
  ticket traitant (marqueur `→ Traitée par <ID>` de la spec porteuse), la § Portée
  de ce traitant. Les comparer aux `fichiers` de **toutes les voies non `✔`** du
  plan, bridées comprises, puis relancer le rendu avec `--disjoint` ou
  `--recouvre`. Un traitant hors plan entre par le mécanisme existant des tickets
  « en attente ». Ce n'est pas un `--replan` : le plan ne change pas.

### 4. Le texte de `/suivi`

`commands/suivi.md` :

- § Étape 4, « Ce que l'outil calcule — son contrat » : la limite, l'état
  « arrêtée sur escalade » et les trois données reportées.
- Le paragraphe « Commande par voie » liste les raisons par ordre de priorité :
  escalade, puis `wip`, conversation, vague bloquée, disjonction à refaire,
  recouvrement, et en dernier « en attente d'une voie libre ».
- § Régimes : une ligne par nouveau régime.

### 5. Consigne « maturer toute la vague avant les runs »

C'est la décision de SKILL-230 (§ Décision, troisième puce), confiée à ce
ticket. Elle reste une **consigne de méthode**, sans mécanisme. Elle entre dans
`commands/suivi.md`, Étape 2 (point 4, au moment de proposer le découpage), et
dans § Règles strictes : avant de lancer les voies d'une vague, ses tickets
`maturing` se maturent en un seul `/mature`, puis la maturation est amenée sur
`main` par la procédure de commit sous verrou de `commands/sdd-run-lot.md`, Étape
2 (SKILL-230). En cours de vague, seule la re-maturation qui répond à une
escalade reste permise, par la même procédure. La dérivation des commandes
(statuts `todo` et `maturing`) n'est pas modifiée.

## Hors-scope

- **Le verrou des écrivains de `main`** : SKILL-230.
- **Une limite par dépôt.** La limite vaut par plan : deux plans `/suivi` sur le
  même dépôt peuvent avoir 3 voies actives chacun. Le goulot (le verrou) est par
  dépôt, mais une limite par dépôt exigerait de lire tous les plans à chaque
  rendu. C'est une limite acceptée au challenge (item 6).
- **Détecter l'escalade sans l'agent.** `render.mjs` ne lance pas le CLI de
  backlog, et ses tests tournent sur des fixtures. L'agent atteste
  (`--escalations-lues`), comme il passe déjà `--conv`.
- **La fidélité de `▶`** : une voie dont la conversation n'est pas déclarée en
  `--conv` entre deux tickets compte comme libre. C'est une limite déjà inhérente
  à `/suivi`, que l'heuristique de rattachement documente.
- **Un garde mécanique sur la consigne de maturation** (Portée 5) : c'est une
  consigne de méthode.
- **Rendre la limite de 3 configurable** : le chiffre est arbitré.

## Tests

`__tests__/suivi-render-coherence.test.js`, en appelant `deriverEtat` et les
verbes de rendu sur des plans de fixture :

- **Limite.** Avec 0, 2, 3 et 4 voies actives, et des voies libres en attente :
  - 0 active → les 3 premières dans l'ordre du plan ont leur commande active ;
  - 2 actives → 1 seule ;
  - 3 ou 4 actives → aucune, et la raison nomme les voies actives ;
  - une voie humaine `▶` n'est pas comptée ;
  - `voiesLibres` suit la nouvelle règle ;
  - une voie bridée n'entre pas dans `lancables` ;
  - sans `backlog.json` : aucune limite, `voiesLibres` inchangé ;
  - page : une voie bridée n'est pas dans `bloquee`, et sa vague reste ouverte.
- **Escalade.**
  - `--escalade` sur un ticket d'une voie `▶` : la voie ne compte plus, et une
    voie bridée devient lançable ;
  - la raison d'escalade passe avant `wip` ;
  - une voie `✔` portant un ticket en `--escalade` n'est pas arrêtée ;
  - un ticket présent dans deux voies arrête les deux ;
  - refus : `--escalade` hors du plan, `--escalade` sans `--escalations-lues`.
- **Disjonction.**
  - Page précédente avec `escaladees: ["V1-b"]`, et `--escalations-lues` sans
    `--escalade` sur V1-b → V1-b en `aRevoir`, ligne imprimée, commande inactive.
  - **Même page précédente, sans `--escalations-lues`** → pas d'`aRevoir`, et
    `escaladees` reportée telle quelle.
  - Rendu suivant sans drapeau → V1-b toujours en `aRevoir`.
  - `--disjoint V1-b` → levée.
  - `--recouvre V1-b=V1-c --recouvre V1-b=V1-d` → raison qui nomme les deux.
    Encore active quand V1-c est `✔` mais pas V1-d ; levée quand les deux le
    sont.
  - Concurrente retirée du plan par un amendement → oubliée.
  - Refus : chaque forme invalide de la Portée 3, dont l'interblocage avec une
    vague postérieure.
  - Report : `escaladees`, `aRevoir` et `recouvrements` survivent à
    `promouvoir`, à un amendement et à `annuler` (restauration), comme `faites`.
  - Page d'avant le ticket → trois données vides.
- **Démonstration nommée**, un cas `démonstration limite et disjonction` :
  - plan de fixture à 5 voies libres → 3 commandes dans « À lancer » et 2 cartes
    « en attente d'une voie libre » ;
  - `--escalations-lues --escalade` sur une voie active → une voie bridée devient
    lançable ;
  - rendu suivant avec `--escalations-lues` sans `--escalade` → `disjonction à
    refaire`.
- > Amendé le 2026-11-15 (escalade E1, déclaration première passe) : un troisième
  > motif de recalage est admis, l'ajout des clés reportées à un objet comparé à
  > l'identique (cas A3).
- **Non-régression**, constatée **après** l'implémentation : `npx vitest run
  suivi-render` puis la suite complète. Chaque cas existant qui rougit est
  examiné un par un. Il n'est recalé que s'il comptait plus de 3 commandes
  actives ou un `voiesLibres` au-delà de la limite. Le rapport les énumère avec
  ce motif. Tout autre rouge est un défaut.
- `__tests__/suivi-shape-coherence.test.js` : l'ordre des raisons écrit dans
  `commands/suivi.md` (Portée 4) est celui que code `deriverEtat`. On le garde par
  un test qui compare les deux listes, ou, à défaut de pouvoir le lire dans le
  code, par une liste exportée de `render.mjs` dont le texte est extrait.
- **Mutations-témoins**, rejouées :
  1. compter les voies humaines dans les actives → le cas « voie humaine `▶` non
     comptée » rougit ;
  2. faire entrer une voie en `aRevoir` sans `--escalations-lues` → le cas « sans
     `--escalations-lues` » rougit ;
  3. retirer le report de `aRevoir` dans la restauration d'`annuler` → son cas
     de report rougit.

## Vérification

Dans le worktree du ticket (`npm install` d'abord) :

```bash
npm test
```

Puis rejouer seul le cas de démonstration et relire sa page produite :

```bash
npx vitest run suivi-render -t "démonstration limite et disjonction"
```

## Challenge

Challenge de maturation du 2026-11-15, dosage cas 2 : deux challengers vierges,
lentilles archi et sceptique, fusionnés sous une numérotation unique, commune
avec la section `## Challenge` de SKILL-230. Les items propres à ce ticket sont
tous des **précos non contestées** (« ok »).

6. **La limite est par plan, pas par dépôt** (sceptique). **Défendue** comme
   limite acceptée, écrite au Hors-scope.
16. **Une escalade ouverte n'arrête pas une voie finie** : les escalades de
    tickets `merged` attendent un traitant (archi : sortie réelle
    d'`escalations`). **Révisée** : une voie `✔` n'est jamais arrêtée
    (Portée 2).
17. **La fermeture se déduisait de l'absence d'un drapeau** (les deux).
    **Révisée** : `--escalations-lues` atteste la lecture. Sans lui, rien ne
    bascule (Portée 3).
18. **Données reportées sans règle de survie** (les deux). **Révisée** : tous
    les chemins de report de `faites`, filtre sur les voies du plan, concurrente
    retirée oubliée (Portée 3).
19. **Un `wip` résiduel occupe une place sans le dire** (archi). **Révisée** :
    la raison nomme les voies actives (Portée 1).
20. **Régime sans `backlog.json`** (sceptique). **Révisée** (Portée 1).
21. **Voie bridée affichée « bloquée » par la page** (sceptique). **Révisée** :
    `page.html` et `rules/page-plan-suivi.md` (Portée 1).
22. **La comparaison ignorait le traitant et les voies bridées** (sceptique).
    **Révisée** (Portée 3).
23. **`--recouvre` unique et sans garde d'interblocage** (sceptique).
    **Révisée** : répétable, refus de l'interblocage (Portée 3).
24. **Verbes des nouveaux drapeaux non dits** (les deux). **Révisée** :
    `DRAPEAUX_PAGE`, donc `page`, `promouvoir`, `annuler` et `fermer`.
25. **Non-régression constatée avant l'implémentation, donc aveugle**
    (sceptique). **Révisée** : constatée après, cas par cas.
26. **Démonstration non rejouable** (les deux). **Révisée** : un cas de test
    nommé, rejoué seul par `-t` (§ Vérification).
27. **La fidélité de `▶` dépend de `--conv`** (archi). **Défendue** : limite
    inhérente à `/suivi`, écrite au Hors-scope.
28. **L'ordre des raisons n'était gardé par aucun test** (archi). **Révisée** :
    garde dans `suivi-shape-coherence.test.js`.
29. **La consigne de maturation renvoyait à une procédure sans verrou**
    (les deux). **Révisée** : SKILL-230 écrit la procédure jouable à la main, et
    ce ticket en dépend (Portée 5).
30. **« 3 voies » ne garantit pas une attente sous 30 min** (sceptique).
    **Défendue** : limite écrite dans SKILL-230 (Hors-scope, item 5), et la tenue
    du verrou y est fortement raccourcie.

## Escalades (D10)

### E1 (déclaration première passe) — la non-régression interdit de recaler A3, que la Portée 3 oblige à étendre
→ Traitée sur place (2026-11-15).

**La contradiction.** Deux clauses de cette spec s'excluent pour le test A3 de
`__tests__/suivi-render-coherence.test.js`, qui compare à l'identique l'objet
rendu par `lireEtatPrecedent` :

- § Portée 3 (`specs/skill-231.md:127`) : les trois données nouvelles sont
  reportées, et « une page d'avant le ticket les lit vides ».
  `lireEtatPrecedent` rend donc désormais `escaladees`, `aRevoir` et
  `recouvrements`.
- § Tests, non-régression (`specs/skill-231.md:248`) : un cas existant ne peut
  être recalé que s'il comptait plus de 3 commandes actives ou un `voiesLibres`
  au-delà de la limite. « Tout autre rouge est un défaut. »

A3 rougit pour un troisième motif : son égalité exacte ne connaît pas les trois
clés neuves. Il ne peut être ni recalé (§ Tests) ni laissé vert sans violer la
Portée 3.

**Le choix de l'implémenteur, et pourquoi il est le plus conservatif.** Les deux
`toEqual` d'A3 sont étendus des trois clés à `[]`. C'est le geste que SKILL-213
et SKILL-214 ont fait pour leurs propres clés reportées : la Portée 3 est tenue,
et le cas garde son sens (l'objet exact d'une page d'avant le ticket).
L'alternative, ne pas ajouter les clés, violait la Portée 3. Le même rapport
signale une seconde lecture faite sans clause explicite : « voies humaines
libres » a été pris comme `humain === true` et marqueur `○` dans une vague
débloquée.

**Les issues possibles, non tranchées.**
- Ratifier l'extension d'A3 et amender la clause de non-régression pour admettre
  un troisième motif : l'ajout de clés reportées à un objet comparé à
  l'identique.
- Écrire la règle une fois pour toutes, hors de ce ticket : un test qui compare
  à l'identique l'objet de `lireEtatPrecedent` se met à jour par convention à
  chaque nouvelle clé reportée, et une clause de non-régression n'a pas à le
  lister.
- Refuser l'extension, et exiger que la nouvelle donnée ne passe pas par
  `lireEtatPrecedent`, au prix de réécrire le report de la Portée 3.

**Arbitrage (2026-11-15, tranché par l'utilisateur).** Première issue :
l'extension d'A3 est ratifiée, et la clause de non-régression du § Tests est
amendée sur place (bandeau en tête de la puce) pour admettre ce troisième motif.

**Diagnostic de méthode : 4.** Le contrôle « relire ses propres clauses les unes
contre les autres » aurait dû l'attraper. La clause de non-régression énumérait
ses motifs de recalage sans se relire contre la Portée 3, qui ajoutait des clés à
un objet que des tests existants comparent à l'identique.
