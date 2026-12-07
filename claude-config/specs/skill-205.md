---
id: SKILL-205
title: /axes-site : poser les grands axes du site avant les refontes d'écran
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-10-30
---

# SKILL-205

## Problème

`/refonte-ecran` (SKILL-199) part d'un écran. L'utilisateur l'a lancé trois
fois et le juge bon, mais il lui manque un début (2026-10-30) : **poser
d'abord les grands axes du site, puis voir localement ce qu'ils veulent dire
sur une page ou une famille de pages**. Aujourd'hui, un projet sans règles
n'obtient de règle de site que par remontée, à partir de la deuxième refonte,
et seulement pour les principes qui se répètent. Un principe qui vaut
évidemment pour tout le site reste dans la règle du premier écran.

Forme retenue le 2026-10-30 : le mode par défaut du skill frère `/axes-site`,
dont SKILL-204 pose le mode `--relire`.

**Esquisse posée en conversation, à reprendre ou challenger à la
maturation :**

| Phase | Contenu | Arrêt |
|---|---|---|
| 0. Inventaire | liste des écrans, choix de 4 à 6 écrans représentatifs (un par famille pressentie), captures et mesures ; inventaire des règles existantes | l'utilisateur valide l'échantillon |
| 1. Relecture transversale | relecteurs vierges sur l'ensemble des écrans, rôles transversaux : incohérences entre écrans, vocabulaire, parcours inter-écrans, recherche, avocat du diable sur les règles existantes | l'utilisateur lit la synthèse |
| 2. Axes | 5 à 8 axes, chacun avec ce qu'il interdit et une capture où un écran actuel le viole | axe par axe |
| 3. Familles | découpage des écrans en familles, avec leurs `paths:` et leurs principes propres | famille par famille |
| 4. Planche | chaque axe appliqué sur 2 écrans existants | l'utilisateur accepte |
| 5. Recap | `site.md`, règles de famille, registre, carte des écrans à refondre dans l'ordre (l'entrée de `/refonte-ecran`) | l'utilisateur valide |

**Critères posés en conversation :**
- Un axe qui n'interdit rien n'est pas un axe : chacun dit ce qu'il interdit
  et montre une capture où il mord.
- `site.md` reste court (injecté sur tout fichier d'interface) : n'y entre
  que ce qui vaut pour tous les écrans, sans exception.
- Le skill réutilise ce que SKILL-199 a déjà livré : la barrière des
  relecteurs vierges, `tools/refonte-ecran/captures.mjs`,
  `steps/refonte-ecran-gabarits.md`.
- Sur un projet qui a déjà une règle de site (whereismycard), le mode part de
  l'inventaire et complète ; il ne réécrit pas.

## Décision

**Dépend de** : SKILL-204, qui crée `commands/axes-site.md`, sa section
`## Critère de la règle du site`, et le script `tools/axes-site/regles.mjs`
dont ce mode se sert.

**D1 — Le mode par défaut de `/axes-site`.** `/axes-site` sans drapeau lance les
fondations. Il remplace l'arrêt « mode pas encore livré » que SKILL-204 a posé.
Un projet à la fois, dans le projet courant ; whereismycard n'y figure que comme
exemple.

> ⚠️ **Supersédé par SKILL-242** (sur le seul domicile des régimes des écrans de référence) : ils ne sont plus à `/refonte-ecran`, § Question d'entrée, mais à `steps/revue-commun.md`, § Les écrans de référence, que la question d'entrée des fondations cite.

**D2 — La question d'entrée, avant la phase 0.** Le skill présente en un bloc,
avec des valeurs proposées d'après le dépôt, et attend la réponse :

- l'**adresse de base** du site ;
- les **tailles d'écran** de référence, selon les régimes de
  `/refonte-ecran`, § Question d'entrée, qu'il cite au lieu de les recopier ;
- les **références du domaine**, lues par le rôle 4 ;
- le **dossier des règles** et le **dossier des revues** ;
- le **niveau de chaque règle existante** (site, famille, écran), comme en
  phase 0 de `/axes-site --relire`.

« Page » désigne ici un écran du site (une adresse), et « taille d'écran » une
largeur et une hauteur : les deux mots ne se confondent pas.

**D3 — Deux régimes, constatés après la question d'entrée.**

- **Aucune règle d'interface** : le mode pose les axes.
- **Au moins une règle existe, quel que soit son niveau** : le mode
  **complète** et ne réécrit rien. Un axe proposé qui recoupe un principe
  existant le cite au format de citation de SKILL-204 au lieu de le redire. Un
  conflit avec un principe existant est présenté comme un mouvement à faire
  par `/axes-site --relire`, sans être tranché ici.

Le régime se lit dans les niveaux validés à la question d'entrée, pas dans le
script, qui ne calcule pas les niveaux (SKILL-204, D4). Constat de départ sur
whereismycard : `site.md` porte P1, P2, P4, P5, P7 à P12, P15 et P27 ; P3,
P6, P13 et P14 sont dans `deck-page.md` (commande :
`grep -n -E "\*\*P[0-9]+ — " D:/whereismycard/.claude/rules/*.md`). Régime
« complète ».

**D4 — Les phases.**

| Phase | Contenu | Arrêt |
|---|---|---|
| 0. Inventaire | `inventaire` des règles ; liste des pages du projet ; échantillon proposé : une page par famille pressentie, plus la page la plus visitée si elle est connue ; familles pressenties | l'utilisateur valide l'échantillon et les familles pressenties |
| 1. Relecture transversale | captures de l'échantillon, relecteurs vierges aux cinq rôles transversaux, synthèse par thème | l'utilisateur lit la synthèse |
| 2. Axes | les axes proposés, chacun avec ce qu'il interdit et une capture de l'échantillon où une page actuelle le viole | axe par axe |
| 3. Familles | les familles de pages, avec leurs `paths:` proposés et leurs principes propres | famille par famille |
| 4. Planche | une page qui montre chaque axe appliqué aux pages de l'échantillon où il mord, avant et après | l'utilisateur accepte |
| 5. Recap | règle du site et règles de famille écrites, numéros pris par `prochain`, `verifier` joué, registre, carte des pages à refondre | l'utilisateur valide |

Le skill ne passe jamais seul au-delà d'un arrêt du tableau.

**Captures.** Le script `tools/refonte-ecran/captures.mjs` prend une seule
adresse par configuration, et ses « écrans » sont des tailles d'écran
(constat : `grep -n "url\|largeur" tools/refonte-ecran/captures.mjs`). La phase
1 écrit donc **une configuration par page de l'échantillon**, chacune avec sa
propre sortie (`captures/<page>/`), pour que les `mesures.json` ne
s'écrasent pas.

**D5 — Un axe doit mordre.** Un axe proposé porte trois choses : son énoncé, ce
qu'il interdit, et au moins une capture de l'échantillon où une page actuelle
le viole. Sans capture qui le montre violé, ce n'est pas un axe et il n'est pas
proposé. Le nombre d'axes n'est pas fixé : il suit ce critère, et celui de la
règle du site.

**D6 — Le critère de la règle du site.** Le mode cite la section
`## Critère de la règle du site` du même fichier (SKILL-204, D4 bis), sans la
recopier. Ce qui ne passe pas ce critère va dans une règle de famille.

> ⚠️ **Supersédé par SKILL-242** (sur le seul domicile de la barrière et du lancement) : « sa barrière » n'est plus celle de `/refonte-ecran` mais celle de `steps/revue-commun.md`, § La barrière des relecteurs vierges et § Le lancement des relecteurs, que les deux skills lisent.

**D7 — Les cinq rôles transversaux, et eux seuls.** Les sept rôles de
`/refonte-ecran` ne sont pas lancés : ce mode lance ces cinq-là. Ils reprennent
sa barrière : dossier sous `os.tmpdir()`, rien de la conversation, tous lancés
dans un seul message, chacun son Playwright, aucune bannière de cookies
acceptée.

| # | Rôle | Lit les règles ? |
|---|---|---|
| 1 | **Incohérences entre pages** : un même objet montré ou nommé de plusieurs façons | non |
| 2 | **Vocabulaire** : libellés d'une page à l'autre, mots du domaine | non |
| 3 | **Parcours inter-pages** : des tâches qui traversent plusieurs pages | non |
| 4 | **Recherche** : principes reconnus du domaine, sources à l'appui, avant de regarder le site | non |
| 5 | **Avocat du diable** sur les règles existantes : retiré quand il n'y en a pas | oui |

Leurs consignes vivent dans `steps/axes-site-gabarits.md`. Le brief commun et le
format de rendu y sont repris de `steps/refonte-ecran-gabarits.md` ; un test
garde que les six champs du format de rendu restent identiques entre les deux
fichiers. La liste fixe des thèmes du format de rendu est celle des
**familles pressenties validées en phase 0, plus « global »**.

**D8 — La carte des pages à refondre.** Le recap rend `carte-ecrans.md` :
chaque page, sa famille, les axes qu'elle viole d'après la relecture, et un
ordre proposé. C'est l'entrée des `/refonte-ecran` qui suivent. Elle se range
avec la trace, dans `<dossier des revues>/site-<AAAA-MM-JJ>/`.

**D9 — Ce qui ne change pas.** Le skill n'ouvre aucun ticket et ne commite
pas. Les numéros se prennent au script (`prochain`), au moment d'écrire, et
`verifier` est joué avant de rendre la main, comme dans `/refonte-ecran` après
SKILL-204.

## Portée

1. **`commands/axes-site.md`** : D1 à D9. Le mode par défaut remplace l'arrêt
   « pas encore livré ».
2. **`steps/axes-site-gabarits.md`** (nouveau) : les consignes des cinq rôles,
   le brief commun, le format de rendu, le gabarit de `carte-ecrans.md`.
3. **`__tests__/commands-shape-coherence.test.js`** : `steps/axes-site-gabarits.md`
   n'est émis par aucun `stepsFor` : il entre dans `STEPS_EXCEPTIONS`, sur le
   modèle de `STEPS_REFONTE` (constat : `grep -n "STEPS_REFONTE"
   __tests__/commands-shape-coherence.test.js`).
4. **`__tests__/skill-size-ceiling-coherence.test.js`** : `PLAFOND_STEPS` est
   rehaussé de la taille du nouveau fichier. La valeur se mesure par
   `npx vitest run skill-size-ceiling` après rédaction définitive, marge nulle,
   avec un commentaire daté comme les rehaussements précédents. Elle n'est pas
   fixée ici : `steps/` peut bouger d'ici le codage.
5. **`__tests__/axes-site-coherence.test.js`** : les tests de ce mode, ajoutés
   au fichier créé par SKILL-204, numérotés à la suite des siens (23 et
   suivants). Le test 18 de SKILL-204 (« sans `--relire`, arrêt, mode pas
   livré ») est invalidé par ce ticket et remplacé par le test 23 ci-dessous.

`__tests__/points-d-arret-coherence.test.js` classe comme point d'arrêt toute
ligne de `steps/` qui matche son `FILET_MINIMAL`
(`/stop|rends la main|rendre la main|attend|arrête|arrêt|procéder \?/i`,
constat : `grep -n "FILET_MINIMAL =" __tests__/points-d-arret-coherence.test.js`).
Les arrêts du mode vivent donc dans `commands/axes-site.md`, jamais dans le
gabarit, qui évite ces mots (« inattendu » compris).

## Hors-scope

- Le mode `--relire` et le script : SKILL-204.
- Le niveau par principe dans `/refonte-ecran` : SKILL-206.
- Un outil de planche générique : la planche dépend des pages, comme la
  maquette de `/refonte-ecran`. Le skill en décrit les exigences.
- Faire prendre plusieurs adresses au script de captures : une configuration
  par page suffit (D4).
- Poser les axes de whereismycard : un usage, pas un livrable.

## Tests

**`__tests__/axes-site-coherence.test.js`** — chaque test documente la mutation
qui le fait rougir :

23. `/axes-site` sans drapeau lance les fondations : la ligne « pas encore
    livré » n'existe plus ;
24. la question d'entrée nomme l'adresse de base, les tailles d'écran (avec le
    renvoi à `/refonte-ecran`), les références du domaine, les deux dossiers et
    le niveau de chaque règle ;
25. le tableau des phases a une ligne par phase 0 à 5, avec une colonne
    d'arrêt ;
26. les deux régimes sont écrits ; le régime « complète » vaut dès qu'une règle
    existe, quel que soit son niveau, et renvoie un conflit à `--relire` ;
27. un axe porte ce qu'il interdit et une capture où il est violé ; sans
    capture, il n'est pas proposé ;
28. le mode cite `## Critère de la règle du site` et ne recopie pas son
    énoncé ;
29. les cinq rôles transversaux sont nommés, seul le rôle 5 lit les règles, et
    le skill dit que les sept rôles de `/refonte-ecran` ne sont pas lancés ;
30. la barrière (sous `os.tmpdir()`, rien de la conversation, un seul message)
    est écrite pour ce mode ;
31. une configuration de captures par page de l'échantillon, chacune avec sa
    sortie ;
32. le recap rend `carte-ecrans.md` et les numéros viennent de `prochain` ;
33. le skill n'ouvre aucun ticket et ne commite pas ;
34. `steps/axes-site-gabarits.md` porte une consigne par rôle, le brief, le
    format de rendu et le gabarit de la carte ;
35. les six champs du format de rendu sont identiques dans
    `steps/axes-site-gabarits.md` et `steps/refonte-ecran-gabarits.md` (garde
    de dérive) ;
36. chaque chemin `steps/` ou `tools/` cité par le skill existe.

Tests rouges avant implémentation : le gabarit n'existe pas et le mode par
défaut s'arrête.

## Vérification

1. `npm test` dans le worktree de `claude-config`, après `npm install` : suite
   complète verte, dont `commands-shape-coherence`, `skill-size-ceiling` et
   `points-d-arret-coherence`.
2. **À vérifier au premier usage, hors cycle** : lancer `/axes-site` sur
   whereismycard, et constater que la phase 0 aboutit au régime « complète ».

## Challenge

Challenge vierge du 2026-10-30 (cas 1, une lentille archi + sceptique) sur le
lot SKILL-204, SKILL-205, SKILL-206. Numérotation unique du lot.

| # | Objection | Issue | Décidée par |
|---|---|---|---|
| 14 | D2 : la liste des principes de `site.md` de whereismycard est fausse et sans moyen de constat | révisée : liste corrigée, commande citée (D3) | préco non contestée |
| 15 | le régime est dit « constaté par l'`inventaire` », qui ne calcule pas les niveaux | révisée : le régime se lit dans les niveaux validés à la question d'entrée (D3) | préco non contestée |
| 16 | le régime « aucune règle du site » ignore les règles d'écran ou de famille existantes | révisée : « complète » dès qu'une règle existe, quel que soit son niveau (D3) | préco non contestée |
| 17 | « s'ajoutent aux rôles de `/refonte-ecran` » est ambigu ; brief copié sans garde de dérive | révisée : cinq rôles et eux seuls ; test de dérive sur le format de rendu (D7, test 35) | préco non contestée |
| 18 | la liste des thèmes du format de rendu est circulaire | révisée : familles pressenties validées en phase 0, plus « global » (D7) | préco non contestée |
| 19 | le script de captures prend une adresse par configuration ; « écran » désigne deux choses | révisée : une configuration par page ; « page » et « taille d'écran » distingués (D2, D4) | préco non contestée |
| 20 | aucune question d'entrée (adresse, tailles, références, dossiers) | révisée : D2 | préco non contestée |
| 21 | « ne passe jamais seul » contredit les phases sans arrêt de `--relire` | révisée : rattaché aux arrêts du tableau (D4) | préco non contestée |
| 22 | numéros de tests en collision avec ceux de SKILL-204 | révisée : numérotés à la suite (23 et suivants) | préco non contestée |
