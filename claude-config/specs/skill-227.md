---
id: SKILL-227
title: Skill revue-todoist : trier et prioriser Todoist en fin de journée ou de semaine
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-11-06
---

# SKILL-227 — `/revue-todoist` : trier et prioriser Todoist en fin de journée ou de semaine

## Problème

L'utilisateur se sert de Todoist au quotidien sans difficulté : il capture en vrac
et travaille depuis ses vues. Ce qu'il ne fait pas, c'est la **clôture** : trier
l'Inbox, cocher ce qui est fait, décider de ce qui passe en retard, préparer la
suite. Il n'arrive donc plus à répondre à « que dois-je faire aujourd'hui ? » et
« que dois-je faire assez vite ? ».

Constats du 2026-10-24 et du 2026-11-06, relevés par le connecteur Todoist :

- le 2026-10-24, 64 éléments dans l'Inbox, 35 tâches en retard dans la vue du jour
  et 42 en `@next` ;
- après un rangement complet ce jour-là, le 2026-11-06, 39 nouveaux éléments dans
  l'Inbox et 13 tâches en retard, dont une tâche « cleaner mes taches » ; `@next`
  et `@waiting` avaient tenu. Le rituel manuel du soir proposé le 24/10 n'a pas pris.

Une clôture complète a été jouée à la main le 2026-11-06, catégorie par catégorie,
avec l'utilisateur. Les décisions ci-dessous en sortent.

## Décision

### Nature du skill

Un skill global `/revue-todoist`, dans `commands/`, joué **seulement quand
l'utilisateur le demande**. Il ne change rien à l'usage quotidien de Todoist : la
capture reste libre, et rien ne tourne en dehors d'une invocation. Le nom `/cloture`
est déjà pris (`commands/cloture.md`, clôture d'une conversation, qui retire des
worktrees) : le titre du skill ne dit pas « Clôturer », pour qu'une demande comme
« clôture ma journée » ne déclenche pas l'autre skill par erreur.

Deux modes, un seul déroulé :

- `/revue-todoist` : mode journée, prépare le prochain jour ouvré ;
- `/revue-todoist semaine` : prépare le prochain lundi strictement après aujourd'hui,
  et ajoute les projets endormis et le balayage.

Un autre argument arrête le skill, avec l'usage, avant toute lecture. Cible : moins de
20 minutes en mode `semaine`, **non mesurée** (le passage du 2026-11-06 n'a pas été
chronométré et rattrapait 13 jours).

### Vocabulaire de rangement

| Horizon | Outil | Règle |
|---|---|---|
| Aujourd'hui | une date = ce jour | « je le fais ce jour-là », jamais un souhait |
| Bientôt | `@next`, plus les deadlines à moins de 14 jours | à faire bientôt, classé P1 à P4 |
| En attente | `@waiting` | dépend de quelqu'un d'autre |
| Plus tard | le projet, sans `@next`, `@waiting` ni date | le défaut |

Niveaux de priorité dans Bientôt : **P1** doit avancer cette semaine, **P2** cette
semaine si possible, **P3** la semaine d'après, **P4** pas pour tout de suite : la
tâche perd `@next` et reste dans son projet.

Une deadline est une vraie limite externe. Elle n'est pas un horizon en soi.

**Note** : `@rappel`, label existant, marque une note à garder dans son projet et non
une action. **Rituel** : une tâche récurrente. `@revu` (§ Trace du balayage) ne change
pas l'horizon d'une tâche.

### Périmètre, par exclusion

Le skill ne scanne pas **Persos**, **Amélioration** ni **Autres - SomeDay - Lecture
- NoProject**, sous-projets compris. Tout autre projet est dans le périmètre, y
compris ceux créés après l'écriture du skill : le périmètre ne se définit jamais par
une liste figée de projets à inclure. Un projet exclu introuvable (renommé, par
exemple) arrête le skill : scanner Persos sans le dire serait pire.

L'Inbox fait exception : un élément perso y est rangé pour la vider, puis n'est plus
regardé. Les tâches exclues restent visibles dans les vues Todoist ; les contrôles
du skill portent sur le périmètre.

### Déroulé

D'abord le tri, ensuite les priorités. **Une catégorie à la fois** : la suivante ne
s'affiche qu'une fois la précédente appliquée. Une liste complète d'un coup a été
rejetée au test (« ça fait trop d'un coup »).

**Tri**

1. **Inbox** : d'abord un lot sans question (à clore, à ranger), puis les éléments à
   préciser. Chaque élément devient une tâche rangée dans un projet, une note
   (`@rappel` dans un projet), ou est clos.
2. **Aujourd'hui et retards** du périmètre : chaque tâche datée d'aujourd'hui ou d'avant
   et non faite reçoit une issue : fait, clore, nouvelle date, Bientôt, En attente, ou
   Plus tard. Bientôt, En attente et Plus tard retirent la date. Une récurrente garde
   toujours sa date : elle est faite, ou reportée (§ Règles de conduite).
3. **Attente** : chaque `@waiting` reçoit une décision : garder, relancer ou clore. Son
   âge de création s'affiche à titre indicatif : Todoist ne date pas la pose d'un label.
4. **Projets endormis** (mode `semaine`) : sans `@next`, sans `@waiting`, sans tâche
   datée et sans tâche ajoutée depuis 60 jours, sous-projets compris dans ce calcul.
   L'issue est « vivant », ou « clore ses tâches » ; le skill n'archive jamais, il laisse
   ce geste à l'utilisateur. Étape qu'on peut passer d'un mot : au test, l'utilisateur
   l'a passée en la jugeant bonne à garder.
5. **Balayage** (mode `semaine`) : les 5 tâches les plus anciennes du périmètre selon
   leur `addedAt`, hors `@rappel`, hors `@revu`, et hors projets endormis (calculés même
   si l'étape 4 est passée). Issues : fait, garder, note, clore.

Le mode journée saute les étapes 4 et 5.

**Priorités**

6. **Charge du jour suivant** : le prochain jour ouvré, ou le prochain lundi en mode
   `semaine`. Plafond de 3 à 5 tâches non récurrentes du périmètre ; le skill propose ce
   qui se déplace. L'utilisateur peut dater n'importe quel jour.
7. **Bientôt** : classement de P1 à P4. Plafond indicatif de 15 tâches, en comptant les
   tâches `@next` du périmètre. Le skill propose ensuite de dater des P1 si le jour
   suivant est vide, et signale tout dépassement de plafond que cette date provoque.

### Critères de fin

Le skill rapporte deux listes, sans les confondre.

**Relu dans Todoist** à la fin de la passe :

- l'Inbox est à 0 ;
- aucune tâche du périmètre n'est datée d'aujourd'hui ou d'avant ;
- aucune tâche `@next` du périmètre n'est encore en p4, valeur par défaut de Todoist ;
- le jour suivant est sous le plafond, et le rapport le précise : le plafond compte les
  tâches, pas les réunions.

**Revu pendant la passe**, déclaré sans pouvoir se relire : chaque `@waiting` a reçu une
décision. Une passe arrêtée puis relancée les redemande.

### Règles de conduite

- **Le skill propose, l'utilisateur tranche.** Rien n'est appliqué avant la réponse de
  l'utilisateur.
- **Réponse par exception.** Il donne seulement ce qui change. Ce que la réponse ne
  mentionne pas vaut accord, sauf une question. Sans réponse, rien n'est appliqué.
- **« C'est fait ? » d'abord.** Dans chaque catégorie du test, une large part des
  tâches étaient faites mais pas cochées.
- **Regrouper par sujet**, pas seulement par titre identique : quatre captures d'un même
  recrutement forment un seul point. Une tâche est gardée, les autres sont closes, et
  leur contenu passe dans la description de celle qu'on garde.
- **« À faire bientôt » passe en `@next` sans discussion** : la priorité se décide à
  l'étape 7.
- **La priorité reste le dernier mot de l'utilisateur.** Au test, les propositions de
  rangement ont bien tenu, celles de priorité ont été corrigées.
- **Rien n'est supprimé** : le skill marque terminé, ce qui reste récupérable, et annule
  sur demande. Il n'archive jamais un projet.
- **Récurrente en retard** : le report passe par `reschedule-tasks`, jamais par
  `update-tasks`, et vers sa prochaine occurrence, pas vers aujourd'hui. Le connecteur ne
  donne pas cette date : le skill affiche la date calculée dans sa proposition, pour que
  l'utilisateur la voie.
- **Récurrente abandonnée** : la marquer terminée la ferait revenir à l'occurrence
  suivante. Le skill le signale : elle est à retirer à la main dans Todoist.
- **Une information individuelle** (grade, TJM, évaluation d'une personne) ne part
  jamais dans `knowledge`, le dépôt de notes de l'utilisateur, qui interdit le nominatif.
- **Une idée produit** d'un autre projet de l'utilisateur est rangée dans le projet
  Todoist le plus proche, et le skill le signale dans sa proposition.

### Trace du balayage

Todoist ne garde pas de date de dernière relecture. Le skill pose `@revu` sur ce que
l'utilisateur garde au balayage, sans que l'utilisateur ait à le poser. Quand plus
aucune tâche du balayage n'est sans `@revu`, le skill retire les `@revu`, le dit, et le
tour recommence. Un retrait interrompu reprend à la passe suivante.

### Cas limites du déroulé

- **Jour suivant** : le prochain jour ouvré (lundi à vendredi). Un vendredi, le mode
  journée prépare donc le lundi. La date du jour vient de `user-info` (fuseau de
  l'utilisateur), pas de l'horloge de la session. Les `addedAt` sont en UTC et se
  convertissent avant d'être affichés.
- **Jours fériés** : le skill ne les connaît pas. Un jour férié compte comme ouvré et
  l'utilisateur le signale pour décaler : pas de calendrier à maintenir.
- **Mode `semaine` joué un autre jour** : les jours avant le prochain lundi gardent leurs
  dates et ne sont pas contrôlés.
- **Catégorie vide** : elle se dit en une ligne et le skill passe à la suivante.
- **Tâche à deadline de moins de 14 jours** : classée P4 ou sans `@next`, elle reste
  visible dans Bientôt par sa deadline, et le skill la présente à chaque passe. Une
  deadline **dépassée** ressort aussi dans ce filtre, et se présente comme une question.
- **Tâche récurrente dite « faite »** : elle se clôt, ce qui l'amène à sa prochaine
  occurrence.
- **Arrêt en cours de route** : l'utilisateur peut arrêter à tout moment. Le skill
  rapporte ce qui est appliqué et ce qui reste ; chaque passe repart de l'état de Todoist.
- **Échec du connecteur** : connecteur absent, le skill s'arrête en le disant, sans
  repli. Un résultat qui porte des `failures` est rapporté, tâche par tâche.

## Portée

### 1. `commands/revue-todoist.md` (nouveau)

Première ligne, forme des autres commandes (constat : `head -1 commands/*.md`) :
`# /revue-todoist [semaine] — Trier et prioriser Todoist en fin de journée ou de semaine`.

Il porte tout le § Décision comme mode d'emploi, avec les sections suivantes, **titres
exacts, dans cet ordre** :

```
## Préparation
## Étape 1 — Inbox
## Étape 2 — Aujourd'hui et retards
## Étape 3 — Attente
## Étape 4 — Projets endormis (mode semaine)
## Étape 5 — Balayage (mode semaine)
## Étape 6 — Charge du jour suivant
## Étape 7 — Bientôt
## Critères de fin
```

D'autres sections de référence (règles, vocabulaire) sont libres, avant `## Préparation`
ou après `## Critères de fin`. § Préparation lit le mode, charge les outils, lit
`user-info` et l'arbre des projets, et contrôle les projets exclus.

**Outils.** Le préfixe `mcp__<uuid>__` du connecteur change d'un compte à l'autre
(constat : liste des outils différés de la session), et le skill n'en écrit aucun en
dur. Il nomme les outils par leur **suffixe** : `user-info`, `get-overview`, `find-tasks`,
`find-tasks-by-date`, `complete-tasks`, `uncomplete-tasks`, `update-tasks`, `add-tasks`,
`reschedule-tasks`, `add-labels`, `find-labels`. Forme du chargement : repérer dans la
liste des outils différés le préfixe qui porte `reschedule-tasks` **et**
`find-tasks-by-date`, puis `ToolSearch` en `select:` sur les noms complets. Aucun préfixe
→ connecteur absent, arrêt. Deux préfixes → arrêt, en les nommant.

**Comportements du connecteur que le skill doit écrire**, constat par le schéma de chaque
outil (`ToolSearch`), sauf mention :

- `update-tasks` : `labels` **remplace tous les labels** de la tâche, le skill relit
  donc les labels existants et les renvoie ; `dueString: "remove"` retire une date ;
  25 tâches au plus par appel ;
- `update-tasks` : envoyer `projectId` ou `sectionId` sort la tâche de son parent ; le
  rattachement à un parent se fait dans un second appel, `parentId` seul ;
- `reschedule-tasks` : seul outil qui change la date d'une récurrente sans perdre sa
  récurrence ;
- `find-tasks` et `find-tasks-by-date` : 10 résultats par défaut, donc toujours
  `limit: 100` et `cursor` jusqu'au bout ; `responsibleUserFiltering: "all"`, sinon un
  `@waiting` assigné à un collaborateur disparaît ; `find-tasks` n'a pas de tri, donc le
  tri par `addedAt` se fait côté skill, après avoir parcouru tous les projets du périmètre ;
- `add-labels` : à appeler si `find-labels` ne rend pas `@revu`, champs requis à relire
  dans son schéma. Le filtrage sur `@revu` se fait côté skill, à partir des `labels` rendus ;
- `get-overview` sans argument rend l'arbre des projets. Constat, appel réel du
  2026-11-06 : la réponse porte `id`, `name`, `parentId` et `children` pour chaque projet,
  alors que le schéma annonce du Markdown. Le filtrage du périmètre se fait côté skill à
  partir de `projectId` ; le premier passage réel le reconfirme ;
- `find-tasks`, par `filter`, requêtes brutes constatées par appel réel le 2026-11-06 :
  `today | overdue`, et `@next | deadline before: +14 days`, qui rend aussi les deadlines
  dépassées (constat du 2026-11-06 sur une deadline du 30/09 présente dans une requête
  équivalente le 2026-10-24) ;
- `find-tasks` avec `filterIdOrName` a refusé l'id d'un filtre créé dans la même session
  (appel réel du 2026-10-24) : le skill passe la requête brute et ne dépend pas des filtres
  enregistrés de l'utilisateur.

⛔ Le skill n'utilise jamais `delete-object`.

Aucun sous-agent, et aucune écriture dans un dépôt : tout passe par le connecteur.

### 2. `__tests__/revue-todoist-coherence.test.js` (nouveau, nommé d'après son sujet)

Contrôles de prose sur le fichier réel, chacun joué aussi sur sa mutation-témoin en
mémoire (§ Tests), sur le modèle de `__tests__/cloture-coherence.test.js`, avec les
helpers `readNormalized`, `platir` et `extractSection` de
`__tests__/helpers/prompt-blocks.js`. Pas de découpeur de section local :
`__tests__/assertion-fenetre-coherence.test.js` lit tout `*-coherence.test.js`.

### Ce qui ne change pas

Constaté, à rejouer au moment d'implémenter, depuis la racine du dépôt :

```bash
node -e "console.log(require('./tools/sdd/points-d-arret.json').perimetre)"
git grep -l -E "'commands'|commands/\*" -- __tests__
```

- `tools/sdd/points-d-arret.json` : son `perimetre` est une liste fermée dont ce skill ne
  fait pas partie ; pas d'entrée à ajouter.
- `__tests__/skill-size-ceiling-coherence.test.js` : ses plafonds visent des fichiers
  nommés ; aucun ne vise ce nouveau skill.
- `__tests__/shell-step-isolation-coherence.test.js` : il ne vise que les skills qui
  portent la ligne « Exit code non-zéro à n'importe quelle étape » ; ce skill ne la
  porte pas.
- `__tests__/hook-spec-path-coherence.test.js` : il compte les blocs qui affectent `PATHS`
  dans `commands/*.md` ; ce skill n'en a pas.
- `__tests__/commands-shape-coherence.test.js` balaie `commands/**` et **s'applique** :
  ni placeholder positionnel, ni placeholder orphelin, ni binaire invoqué sur un chemin
  en tilde. Ce fichier de test n'est pas modifié.
- `CLAUDE.md` n'est pas modifié : le listing des skills du harnais vient de la première
  ligne du fichier de commande.

## Hors-scope

- Scanner Persos, Amélioration et Autres - SomeDay - Lecture - NoProject : exclus pour
  l'instant, décision de l'utilisateur.
- Réorganiser les projets Todoist, les archiver, créer ou modifier des filtres enregistrés.
- Déclencher le skill automatiquement ou sur un calendrier.
- Écrire dans le dépôt `knowledge` : la note de méthode, si elle est écrite, est une
  ingestion à part.
- Lire l'agenda pour estimer la charge du jour suivant : assumé, le rapport de fin le dit.
- Connaître les jours fériés : assumé, § Cas limites.
- Router une idée produit vers le backlog d'un autre dépôt.
- Un outil de code : le skill n'a aucun script, tout passe par le connecteur.

## Tests

Fichier : `__tests__/revue-todoist-coherence.test.js`. Chaque contrôle est une fonction
jouée deux fois : sur le fichier réel (vert attendu), et sur sa mutation-témoin rejouée
en mémoire (rouge attendu). Les ancres sont **littérales** et se cherchent sur la prose
aplatie par `platir`, pour qu'un retour à la ligne ne fasse pas rougir. Le skill les
porte telles quelles. Ce skill n'a aucune fonction exportée : tout son contrat est de la
prose, et ces cas la couvrent sans prouver un passage réel.

| Cas | Ancre ou contrôle | Mutation-témoin |
|---|---|---|
| p1 | la ligne 1 commence par `# /revue-todoist [semaine] — ` et ne contient pas `Clôturer` | ligne 1 en `# /cloture ` |
| p2 | `Le mode journée saute les étapes 4 et 5.` | retirer la phrase |
| p3 | les neuf titres du § Portée 1 existent, dans cet ordre | échanger Étape 2 et Étape 7 |
| p4 | `Une catégorie à la fois` | retirer la phrase |
| p5 | `Persos`, `Amélioration`, `Autres - SomeDay - Lecture - NoProject`, `par exclusion`, `Un projet exclu introuvable arrête le skill` | retirer `Amélioration` |
| p6 | `Rien n'est appliqué avant la réponse de l'utilisateur`, `Ce que la réponse ne mentionne pas vaut accord, sauf une question`, `Sans réponse, rien n'est appliqué` | retirer `, sauf une question` |
| p7 | chaque paragraphe qui contient `delete-object` commence par `⛔` ; `marque terminé` ; `n'archive jamais` | ajouter un paragraphe qui prescrit `delete-object` |
| p8 | `reschedule-tasks`, `jamais par `update-tasks``, `date calculée` | remplacer `reschedule-tasks` par `update-tasks` partout |
| p9 | `3 à 5 tâches`, `15 tâches`, `14 jours`, `60 jours`, `5 tâches les plus anciennes`, chacun en `\b` ; et `@waiting de plus de 7 jours` absent | passer `60 jours` à `90 jours` |
| p10 | `P1`, `P2`, `P3`, `P4`, `perd `@next`` | retirer `perd `@next`` |
| p11 | `remplace tous les labels`, `25 tâches au plus par appel` | retirer `remplace tous les labels` |
| p12 | `ne part jamais dans `knowledge`` | retirer la phrase |
| p13 | `connecteur absent`, `failures` | retirer `failures` |
| p14 | `pose `@revu``, `retire les `@revu`` | retirer `retire les `@revu`` |
| p15 | aucun `mcp__` suivi de 8 hexadécimaux et d'un tiret ; `ToolSearch`, `suffixe` | ajouter `mcp__f9655578-a4e1-4afb-af0d-efd3c6e13819__find-tasks` |
| p16 | § Critères de fin contient `Relu dans Todoist`, `Revu pendant la passe`, `Inbox est à 0`, `datée d'aujourd'hui ou d'avant`, `encore en p4`, `pas les réunions` | retirer `Inbox est à 0` |
| p17 | `prochain jour ouvré`, `user-info`, `UTC` | remplacer `prochain jour ouvré` par `lendemain` |
| p18 | `C'est fait ?` | retirer la phrase |
| p19 | `Regrouper par sujet` | retirer la phrase |
| p20 | `limit: 100`, `cursor`, `responsibleUserFiltering` | retirer `cursor` |
| p21 | `parentId`, `dueString: "remove"` | retirer `parentId` |
| p22 | `get-overview`, `today \| overdue`, `@next \| deadline before: +14 days` | retirer `today \| overdue` |
| p23 | `Catégorie vide`, `Aucun sous-agent` | retirer `Catégorie vide` |
| p24 | `à retirer à la main dans Todoist`, `Jours fériés` | retirer `Jours fériés` |
| p25 | `Un autre argument arrête le skill` | retirer la phrase |

Les tests de forme existants de `__tests__/commands-shape-coherence.test.js` couvrent le
nouveau fichier sans retouche, puisqu'ils balaient `commands/**`.

## Vérification

Dans le worktree du ticket, `npm install` d'abord s'il est absent (`CLAUDE.md`,
§ Environnement de test) :

```bash
npx vitest run __tests__/revue-todoist-coherence.test.js
npx vitest run __tests__/commands-shape-coherence.test.js
npm test
```

**Ce que ces tests ne couvrent pas** : ils vérifient la prose, pas un passage réel. Le
premier passage réel, avec le connecteur et l'utilisateur, se joue après livraison, et
`/improve-skill` en est le lieu d'ajustement. Ce premier passage constate :

- la forme de chargement des outils ;
- la réponse de `get-overview` et le filtrage du périmètre ;
- les deux requêtes de filtre ;
- le comportement de `add-labels`, et d'une tâche sans `@revu` ;
- le calcul de la prochaine occurrence d'une récurrente ;
- la durée de la passe, contre la cible de 20 minutes.

## Challenge

Challenge du 2026-11-06, cas 2, lentilles archi et sceptique. 24 objections après fusion.

### À regarder — préco non contestée, validée par l'utilisateur

1. **Agenda non lu** : révisée. Le plafond compte les tâches ; le rapport de fin le dit.
2. **Récurrente abandonnée** : révisée. Le skill le signale, à retirer à la main.
3. **Jours fériés** : révisée. Comptés ouvrés, l'utilisateur décale.

### Le reste — préco non contestée

4. Tâches du jour non faites oubliées : révisée, étape 2 et critère de fin.
5. Jour suivant vide : révisée, le skill propose de dater des P1 après l'étape 7.
6. Ordre des étapes 6 et 7 : **défendue**. C'est l'ordre demandé par l'utilisateur (« on vérifie qu'il y a pas trop de sujet dans demain, puis on fait le bientôt ») ; un dépassement provoqué ensuite est signalé.
7. Issues d'un retard incomplètes : révisée.
8. Date de la prochaine occurrence : révisée, date calculée et affichée.
9. Issue « note » sans destination : révisée, `@rappel`.
10. Seuil `@waiting` de 7 jours non mesurable : révisée, retiré.
11. Critères de fin non relisibles : révisée, deux listes.
12. « Bientôt classé » illisible : révisée, `@next` encore en p4.
13. Archivage : révisée, le skill n'archive jamais.
14. Sort des éléments regroupés : révisée.
15. `@rappel` et rituel non définis : révisée.
16. Listes tronquées, assignés, requêtes non écrites : révisée.
17. Parcours du périmètre et projets endormis : révisée.
18. Projet exclu introuvable : révisée, arrêt.
19. Chargement des outils : révisée, forme écrite.
20. Premier passage de `@revu` : révisée.
21. Confusion avec `/cloture` et argument inconnu : révisée.
22. Mode `semaine` et préparation : révisée.
23. Tests sans ancres et cas manquants : révisée.
24. Vérification et inventaire : révisée.
