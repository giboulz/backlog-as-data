---
id: SKILL-208
title: Analyses /axes-site et /refonte-ecran en parallèle sur plusieurs projets : dossiers de travail propres à chaque projet
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-30
---

# SKILL-208

## Problème

Constaté le 2026-10-30 : deux `/axes-site` (fondations) lancés le même jour sur
deux projets (whereismycard et personal-hub) ont résolu **le même** dossier de
travail. Le nom ne dépend que de la date :

- `commands/axes-site.md:502` → `<tmp>/axes-site-<AAAA-MM-JJ>/` ;
- `commands/axes-site.md:513` → `<tmp>/axes-site-<AAAA-MM-JJ>-orchestration/`.

La consigne « vide les deux dossiers avant d'écrire » (§ Fondations — les
relecteurs) a fait que la seconde session a **effacé** le travail de la
première. Les deux sessions ont migré à la main vers
`axes-site-<projet>-<AAAA-MM-JJ>`.

Même défaut, constatable par
`grep -n "tmpdir()" commands/axes-site.md commands/refonte-ecran.md` :

- `commands/axes-site.md:118` → `<tmp>/regles-<AAAA-MM-JJ>/` (`--relire`) ;
- `commands/refonte-ecran.md:105` et `:121` → `<tmp>/refonte-<écran>-<DATE>/`
  (+ `-orchestration`) : deux projets qui ont un écran du même nom se
  télescopent de même.

Second télescopage, côté navigateur : les captures faites par l'orchestrateur
dans le navigateur de l'utilisateur redimensionnent sa fenêtre ; deux passes en
parallèle doivent travailler dans deux fenêtres distinctes (contourné à la main le
2026-10-30 : un onglet détaché par session).

## Décision

> D2 supersédée en partie par SKILL-223 : pour `/refonte-ecran`, phase 0, une page en accès « navigateur de l’utilisateur » se capture dans ce navigateur.

**D1 — Le nom de chaque dossier de travail porte le projet.** Les cinq
dossiers résolus sous `os.tmpdir()` par les deux skills prennent un segment
`<projet>`, placé avant la date (ou avant l'écran pour `/refonte-ecran`) :

| Skill | Avant | Après |
|---|---|---|
| `/axes-site --relire` | `regles-<AAAA-MM-JJ>` | `regles-<projet>-<AAAA-MM-JJ>` |
| `/axes-site` (fondations) | `axes-site-<AAAA-MM-JJ>` (+ `-orchestration`) | `axes-site-<projet>-<AAAA-MM-JJ>` (+ `-orchestration`) |
| `/refonte-ecran` | `refonte-<écran>-<DATE>` (+ `-orchestration`) | `refonte-<projet>-<écran>-<DATE>` (+ `-orchestration`) |

`<projet>` est le **nom du dossier** de `<RACINE_PROJET>` (`path.basename`),
calculé **par la commande elle-même** : elle reçoit `<RACINE_PROJET>` en
argument, jamais un nom que l'orchestrateur tape. C'est la forme que les deux
sessions du 2026-10-30 ont adoptée à la main (`axes-site-<projet>-<date>`), et
elle reste lisible dans `os.tmpdir()`.

Deux worktrees du même projet ont deux noms de dossier distincts : deux passes
parallèles dans deux worktrees ne se télescopent plus non plus. Une même passe
relancée dans la même racine le même jour retombe sur le même dossier — c'est le
cas que le vidage existant traite, inchangé.

**D2 — Les mesures et captures de l'orchestrateur ne passent jamais par le
navigateur de l'utilisateur.** Les relecteurs ont déjà « leur propre Playwright
en Node, jamais un panneau de navigateur partagé » (`commands/axes-site.md`,
`commands/refonte-ecran.md`, § des relecteurs). L'orchestrateur, lui, n'a
aucune consigne : quand il mesure la maquette ou la planche (bascule de taille
d'écran du gabarit 5), il a pris le navigateur de l'utilisateur et redimensionné
sa fenêtre. La même règle s'étend à lui : tout ce qu'il capture ou mesure
lui-même passe par Playwright en Node — le script de captures, ou un script à
lui —, jamais par le navigateur de l'utilisateur. Montrer une page à
l'utilisateur n'est pas une mesure : la consigne ne l'interdit pas.

## Portée

Constat des sites : `grep -n "tmpdir()" commands/axes-site.md commands/refonte-ecran.md`,
et `grep -n "ne dépend que de la date" commands/axes-site.md`. Lignes constatées
le 2026-10-30, à relire au codage.

1. **`commands/axes-site.md`, § Phase 1 — Lecture vierge** (bloc `'regles-'`,
   ~l.118) : la commande devient
   ```bash
   node -e "const p=require('path');console.log(p.join(require('os').tmpdir(), 'regles-' + p.basename(p.resolve(process.argv[1])) + '-' + process.argv[2]))" "<RACINE_PROJET>" "<AAAA-MM-JJ>"
   ```
   La phrase « Le nom ne dépend que de la date : une relecture précédente du
   même jour y a laissé… » (~l.121) devient « Le nom ne dépend que du projet et
   de la date : une relecture précédente du même jour, dans ce projet, y a
   laissé… ». La consigne « **Vide-le avant la copie** » est inchangée.
2. **`commands/axes-site.md`, § Fondations — les relecteurs** (~l.497-519) :
   - la mention `<tmp>/axes-site-<AAAA-MM-JJ>/` devient
     `<tmp>/axes-site-<projet>-<AAAA-MM-JJ>/`, avec une phrase qui définit
     `<projet>` (le nom du dossier de `<RACINE_PROJET>`, calculé par la
     commande) et dit pourquoi (deux projets, ou deux worktrees, le même jour) ;
   - les deux blocs (`'axes-site-'` puis `'-orchestration'`) prennent la même
     forme que le point 1 : `'axes-site-' + p.basename(p.resolve(process.argv[1])) + '-' + process.argv[2]`
     (+ `'-orchestration'` pour le second), arguments `"<RACINE_PROJET>" "<AAAA-MM-JJ>"` ;
   - « Le nom ne dépend que de la date : une revue précédente du même jour… »
     devient « … que du projet et de la date : une revue précédente du même
     jour, dans ce projet, … ». Le vidage (« **Vide les deux dossiers avant
     d’écrire** », « une seule fois par passe ») est inchangé.
3. **`commands/axes-site.md`, § Fondations — phase 4** (planche) : ajouter,
   après la phrase « Tout chiffre que tu annonces dessus se mesure. », la
   consigne D2 : « Ce que tu mesures ou captures toi-même passe par Playwright
   en Node (le script de captures, ou un script à toi), jamais par le
   navigateur de l’utilisateur : le redimensionner gênerait une autre passe
   lancée en parallèle. »
4. **`commands/refonte-ecran.md`, § Les relecteurs** (~l.99-122) : la mention
   `<tmp>/refonte-<écran>-<DATE>/` et son frère `-orchestration` deviennent
   `<tmp>/refonte-<projet>-<écran>-<DATE>/` (+ `-orchestration`), avec la même
   phrase de définition de `<projet>` qu'au point 2 ; les deux blocs :
   ```bash
   node -e "const p=require('path');console.log(p.join(require('os').tmpdir(), 'refonte-' + p.basename(p.resolve(process.argv[1])) + '-' + process.argv[2] + '-' + process.argv[3]))" "<RACINE_PROJET>" "<ECRAN>" "<DATE>"
   ```
   (+ `+ '-orchestration'` pour le second). ⚠️ L'ordre des deux blocs reste
   celui d'aujourd'hui : le test 5 de `refonte-ecran-coherence.test.js` lit le
   **premier** bloc qui contient `require('os').tmpdir()` — les deux formes
   ci-dessus contiennent encore cette sous-chaîne (`require('os').tmpdir()`),
   à garder telle quelle.
5. **`commands/refonte-ecran.md`, § Phase 3 — Maquette** (paragraphe « Montrer plutôt que décrire »)
   (~l.284-290) : ajouter, après « Chaque chiffre que tu annonces sur la
   maquette se mesure avec cet outil. », la même consigne D2 qu'au point 3.
6. **`__tests__/axes-site-coherence.test.js`** et
   **`__tests__/refonte-ecran-coherence.test.js`** — les tests du § Tests,
   ajoutés à ces deux fichiers existants (nommés d'après leur sujet).

Non-régression des tests existants (constat : `grep -n "'regles-'\|'axes-site-'\|'-orchestration'\|tmpdir\|Vide-le\|vide-les" __tests__/axes-site-coherence.test.js __tests__/refonte-ecran-coherence.test.js`) :
restent verts **sans retouche** les tests 16 (bloc `'regles-'` + `tmpdir()`,
« Vide-le avant la copie »), 30 et 37 de `axes-site-coherence.test.js`, et 5 et
29 de `refonte-ecran-coherence.test.js` — chaque nouvelle commande garde les
sous-chaînes qu'ils cherchent (`'regles-'`, `'axes-site-'`, `'-orchestration'`,
`tmpdir()`, `require('os').tmpdir()`), et les phrases de vidage ne changent pas.
Le test 16 qui lit `<dossier des revues>/regles-<AAAA-MM-JJ>/mouvements.md`
(l.212) vise le dossier de **trace** du projet, pas `os.tmpdir()` : hors de ce
ticket, inchangé. Si l'un d'eux rougit quand même, c'est une escalade, pas une
retouche du test.

## Hors-scope

- Les dossiers de **trace** dans le dépôt (`<dossier des revues>/site-<AAAA-MM-JJ>/`,
  `<dossier des revues>/regles-<AAAA-MM-JJ>/`, `<DOSSIER_TRACE>/<écran>-<DATE>/`) :
  ils vivent dans le projet, donc déjà séparés par projet.
- Deux projets distincts dont les racines portent **le même nom de dossier** :
  ils se télescopent encore. Limite déclarée, non traitée — un hash du chemin
  rendrait le nom illisible pour un cas non constaté.
- `commands/suivi.md` et `tools/flow/*.mjs` : ils passent déjà par
  `mkdtempSync` (nom unique), constat par la même commande `grep -n "tmpdir()"`
  élargie à `commands/` et `tools/`.
- Ajouter un vidage à `/refonte-ecran`, qui n'en a pas : le télescopage y
  mêlait des fichiers, il n'effaçait rien ; le nom par projet suffit.
- Interdire de **montrer** une page à l'utilisateur dans son navigateur.

## Tests

Dans `__tests__/axes-site-coherence.test.js` (numérotés à la suite des
existants) et `__tests__/refonte-ecran-coherence.test.js` (idem). Chaque test
porte en commentaire sa mutation-témoin.

**Comportement des commandes — exécutées, pas seulement lues.** Pour chacun des
cinq blocs (`'regles-'`, `'axes-site-'` revue, `'axes-site-'` +
`'-orchestration'`, `'refonte-'` revue, `'refonte-'` + `'-orchestration'`) : le
test extrait le code JavaScript entre `node -e "` et le `"` qui le ferme, puis
l'exécute par `spawnSync(process.execPath, ['-e', code, ...args])` — jamais
par un shell —, avec des racines fabriquées (deux chemins absolus de noms de
dossier différents, sous `os.tmpdir()`, sans les créer) et une date fixe :

- T1 — deux racines différentes, même date (et même écran pour
  `/refonte-ecran`) → deux chemins **différents** ;
- T2 — chaque chemin rendu est sous `os.tmpdir()` et son nom de dossier
  contient le nom de dossier de la racine passée **et** la date ;
- T3 — le chemin d'orchestration est celui de revue suivi de `-orchestration`,
  pour une même racine et une même date.

Mutation-témoin de T1 : remettre dans un bloc la forme d'avant (`'axes-site-' +
process.argv[1]`, argument date seul) → T1 rouge (les deux racines rendent le
même chemin… ou le chemin n'a plus le nom du projet, T2 rouge).

**Prose.**

- T4 (`axes-site`) — § Phase 1 et § Fondations — les relecteurs contiennent
  « que du projet et de la date », et plus « Le nom ne dépend que de la date ».
  Mutation : remettre l'ancienne phrase → rouge.
- T5 (`axes-site` § Fondations — phase 4, `refonte-ecran` § Phase 3 — Maquette) —
  chacune contient « jamais par le navigateur de l’utilisateur ». Mutation :
  retirer la phrase d'une des deux sections → rouge.
- T6 (les deux skills) — la mention textuelle du dossier de revue porte
  `<projet>` (`<tmp>/axes-site-<projet>-<AAAA-MM-JJ>/`,
  `<tmp>/refonte-<projet>-<écran>-<DATE>/`). Mutation : retirer `<projet>-`
  de la mention → rouge.

## Vérification

1. `npm test` complet dans le worktree (après `npm install` — `node_modules/`
   est gitignoré dans les worktrees de `claude-config`), vert, sans pipe.
2. Rejouer à la main l'une des commandes livrées depuis deux racines de noms
   différents, même date : deux chemins distincts.
3. `grep -n "tmpdir()" commands/axes-site.md commands/refonte-ecran.md` : chaque
   bloc qui résout un dossier prend `<RACINE_PROJET>` en premier argument.
