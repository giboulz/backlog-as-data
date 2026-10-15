---
id: SKILL-143
title: suivi : script de rendu + gabarit HTML fixe, brouillon promu par renommage, index global des plans
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: high
  review: light
  matured: 2026-09-24
---

# SKILL-143

## Problème

`/suivi` (livré par SKILL-118, `commands/suivi.md`) coûte cher en tokens produits, et
ce coût est **structurel** : l'agent rédige lui-même, à chaque appel, ce qu'un
programme pourrait produire.

1. **La page est réécrite en entier par l'agent à chaque appel**, `/suivi` simple
   compris : squelette, CSS, JS du compteur d'âge et tout le plan mis en forme.
   Les pages réelles pèsent entre 8 et 19 Ko chacune (constat au 2026-09-24 :
   `wc -c ~/whereismycard/.claude/suivi/*.html`).
2. **L'Étape 4 (dériver l'état) est un calcul déterministe fait à la main** :
   statuts lus dans `backlog.json`, marqueurs `○ ▶ ✔`, barre `3 / 9`, ligne
   différentielle bornée par `data-sha`. SKILL-118 a dû ajouter des gardes (S12)
   pour empêcher la ligne de varier d'une passe à l'autre, précisément parce
   qu'un agent la recalcule en rédigeant.
3. **Un `--replan` produit le plan trois fois** : la proposition en texte dans le
   fil (Étape 2, point 4), puis le `.json` (Étape 5, point 2), puis la page
   (Étape 5, point 3). Rien de ce qui est déjà dans le contexte ne se « recopie » :
   écrire un fichier, c'est regénérer chaque token. Après le « ok » de
   l'utilisateur, l'agent réémet donc un plan qu'il vient d'afficher.
4. **Aucune vue d'ensemble.** L'utilisateur tient 3–4 plans en parallèle, sur
   plusieurs dépôts (constat : `ls ~/*/.claude/suivi/*.json` — cinq plans dans
   `whereismycard`, un dans `cockpitLean- Risque`). Savoir où une voie est libre
   exige d'ouvrir chaque page.

## Décision

**D1 — Un outil rend la page ; l'agent ne produit plus de HTML.**
`tools/suivi/render.mjs` (dépôt `claude-config`, invoqué comme
`node "$HOME/.claude/tools/suivi/render.mjs" …`) lit le plan, le `backlog.json` et
git du checkout `main`, et écrit la page. L'agent lance une commande et relaie sa
sortie.

**D2 — L'Étape 4 passe dans l'outil, sauf ce qui exige le harnais ou le jugement.**

> ⚠️ **Supersédé par SKILL-163** : la puce « MAINTENANT = … ; PUIS = … ; FAIT = … » ci-dessous ne décrit plus que des données (`maintenant` / `puis` / `fait`, conservées pour `voiesLibres` et l'Étape 3ter) — la page ne les rend plus en sections : elle rend par vagues (« À lancer », « Vagues »). Voir specs/skill-163.md, D3.

L'outil calcule :
- les statuts des tickets du plan, les marqueurs de voie, la barre de progression,
  les vagues débloquées et les voies libres (règles ci-dessous) ;
- la **borne** du dernier point, lue dans la page précédente (`data-sha`, même
  motif qu'aujourd'hui : les pages existantes restent lisibles), et sa validité
  (`git cat-file -e`) ;
- les **transitions de statut** : `git show <borne>:backlog.json` comparé au
  `backlog.json` courant, restreint aux tickets du plan ;
- les **tickets nés** : `git log --diff-filter=A --name-only <borne>..HEAD --
  specs/`, id lu dans le frontmatter `id:` du fichier ajouté, jamais dans son nom.

**Stabilité de la ligne différentielle.** La page embarque le SHA rendu (`sha`) et
la borne qu'il a utilisée (`borne`). Au rendu suivant : si `HEAD` égale `sha` de la
page précédente, l'outil **réutilise sa `borne`** — deux rendus sans commit entre
eux produisent donc la même ligne ; sinon la nouvelle borne est `sha` de la page
précédente. (Le skill actuel promettait « deux lignes identiques » sans mécanisme
pour la tenir : la plage devenait `HEAD..HEAD`, vide.)

**Rattachement d'un ticket né.** Rattaché **automatiquement** quand le sujet du
commit qui l'a ajouté cite un id du plan, comparé **à frontière de mot**
(`BLG-1` ne matche pas `BLG-13`) ; tous les fichiers ajoutés par un tel commit sont
rattachés ensemble — assumé : le sujet du commit porte l'intention. Les autres
sont « à juger » : imprimés sur la sortie standard, **absents de la page** sans
`--signaler` (D2 de SKILL-118 : le périmètre est le sujet).

**Tickets en attente, reportés d'un point à l'autre.** Un ticket né rattaché ou
signalé, qui n'est pas dans le plan (ni dans une voie ni dans `horsVagues`), entre
dans la liste `enAttente` embarquée dans la page, et y reste de rendu en rendu
jusqu'à ce qu'il soit dans le plan ou écarté (`--ecarter`). Sans ce report, un
ticket signalé disparaîtrait à la passe suivante, la borne ayant avancé au-delà
de son commit.

> Amendé le 2026-09-24 — E1 (constat d’Étape 6.6) : l’état embarqué gagne `ecartes` (liste des tickets écartés, reportée d’un rendu au suivant), pour que `--ecarter` tienne quand `HEAD` n’a pas bougé.

**Voies déclarées faites.** Une voie qui porte des `etapes` n'est jamais dérivée
finie par ses seules étapes : l'utilisateur la déclare (`--fait`, `--pas-fait`),
et la page embarque la liste `faites`, reportée d'un rendu au suivant. **Décision
assumée** : la page est le seul dépôt de l'état du dernier rendu (`sha`, `borne`,
`enAttente`, `faites`, `ecartes`) ; le plan n'en porte aucun (D1 de SKILL-118). Page effacée
→ cet état repart de zéro et la ligne d'état le dit (« premier point »).

Reste à l'agent, passé en argument : les conversations ouvertes
(`list_sessions` n'existe que dans le harnais) et leur rattachement heuristique ;
le jugement « à juger → signaler ou écarter » ; les voies déclarées faites ;
l'échec du `pull` de l'Étape 0.

**Règles de dérivation.**
- Une voie **porte des tickets**, **des étapes**, ou **les deux** (constat :
  `roles-de-carte-breakdown-par-usage.json`, voies `V11`–`V13`). Elle est ✔ quand
  tous ses tickets sont `merged`/`shipped` **et**, si elle porte des étapes,
  qu'elle est déclarée faite. ▶ quand une conversation lui est rattachée ou qu'un
  de ses tickets est `wip`. ○ sinon.
- `apres` cite des **vagues ou des voies** (constat :
  `menu-bandes-cast-rate.json`, `V2 apres ["V1-a"]` et `V3 apres ["V2"]`). Un id se
  résout d'abord comme vague (satisfait quand toutes ses voies sont ✔), sinon
  comme voie (satisfait quand elle est ✔) ; un id qui ne résout ni l'un ni
  l'autre est une **erreur de plan** (exit non nul, id nommé). Une vague est
  **débloquée** quand tous les ids de son `apres` sont satisfaits.
- MAINTENANT = voies non ✔ des vagues débloquées ; PUIS = voies non ✔ des vagues
  non débloquées ; FAIT = voies ✔. « voies libres » = voies ○ de MAINTENANT.

Constat des formes réelles, rejouable depuis `~/whereismycard/.claude/suivi` :
`node -e 'for(const f of require("fs").readdirSync(".").filter(f=>f.endsWith(".json"))){const p=require("./"+f);console.log(f,p.vagues.map(v=>v.id+"<"+JSON.stringify(v.apres)).join(" "))}'`.

**D3 — Gabarit fixe, données seules.**
`tools/suivi/page.html` est versionné et ne change pas d'un appel à l'autre.
L'outil y injecte un unique bloc `<script type="application/json"
id="donnees-suivi">` (tout chevron ouvrant du JSON échappé en séquence unicode
`u003c` précédée d'un antislash, pour qu'aucune valeur ne ferme la balise) et
renseigne `data-genere` / `data-sha` sur le `<header>` ; le JS du gabarit
construit le DOM. Le gabarit porte le compteur d'âge de D7 (SKILL-118) avec ses
deux corrections (S13) : écriture dans `id="age"` seulement, appel immédiat avant
`setInterval`. La structure visible reste le § Gabarit du rendu de
`commands/suivi.md`.

**D4 — Une proposition s'écrit une fois, en brouillon, et « ok » la promeut par
renommage.**

> ⚠️ **Supersédé par SKILL-155** : la clause « l'agent écrit la proposition
> directement dans `<chemin_main>/.claude/suivi/<slug>.draft.json` (outil
> d'écriture de fichiers) » ci-dessous, **et** les deux clauses qui prescrivent
> d'amender le brouillon lui-même par « éditions ciblées » (`--replan` et
> « Amendement ») — le contenu du brouillon passe désormais par une copie de
> travail hors du dépôt (`<copie>`), déposée par l'outil (`render.mjs
> deposer`). Voir specs/skill-155.md.

> ⚠️ **Supersédé par SKILL-163** : « Accord : `render.mjs promouvoir` … » et l'invariant « `<slug>.json` n'est écrit qu'après accord explicite » ci-dessous — le brouillon est promu dès son dépôt, sans « ok » ; la première promotion d'un geste garde le plan d'avant en `<slug>.prev.json`, et `/suivi --annuler` défait le geste tant que la page en porte le bandeau. Voir specs/skill-163.md, D1.

- `init` : après avoir constaté qu'aucun `<slug>.draft.json` n'existe (Étape 1) et
  posé `.claude/suivi/.gitignore` (le `printf` de D8 de SKILL-118, **avant**
  toute écriture), l'agent écrit la proposition directement dans
  `<chemin_main>/.claude/suivi/<slug>.draft.json` (outil d'écriture de fichiers).
- `--replan` : `render.mjs brouillon` **copie** le plan en `<slug>.draft.json` ;
  l'agent l'amende par éditions ciblées, jamais par réécriture complète.
- `render.mjs page` sur un brouillon rend `<slug>.draft.html`, avec un bandeau
  « PROPOSITION — rien n'est figé ». Il **lit** `<slug>.html` (s'il existe) comme
  page précédente et ne l'**écrit** jamais ; il ne touche pas le registre (D5).
  C'est lui, et non le fil, qui porte le rendu de contrôle ; le fil ne reçoit que
  le lien et, au `--replan`, la liste de ce qui bouge (voies créées, déplacées,
  retirées), jamais le plan.
- Amendement : éditions ciblées du brouillon, puis nouveau rendu du brouillon.
- Accord : `render.mjs promouvoir` renomme le brouillon en `<slug>.json`, supprime
  `<slug>.draft.html`, puis rend la page définitive **avec les mêmes drapeaux que
  `page`** (conversations, signalements, voies faites, `pull` en échec). Les ids de
  `faites` absents du nouveau plan sont écartés, et la sortie liste ceux qui sont
  gardés, pour que l'utilisateur voie un « fait » hérité par un id réutilisé.
- Refus, ou brouillon orphelin qu'on abandonne : `render.mjs abandonner` supprime
  les deux fichiers de brouillon, et rien d'autre.

L'invariant de SKILL-118 D4 tient : `<slug>.json` n'est écrit qu'après accord
explicite — le brouillon est un autre fichier.

**D5 — Un index global des plans, qui relit et ne recalcule pas.**
À chaque rendu **définitif** (jamais d'un brouillon), l'outil écrit **une entrée
par plan** dans `<home>/.claude/suivi/registre/`, un fichier par plan — sur le
modèle « un fichier par cycle » de `tools/review-log/write.mjs`, pour que deux
`/suivi` simultanés dans deux dépôts ne s'écrasent pas. Le nom du fichier est une
empreinte du chemin du plan **normalisé** (résolu, séparateurs `/`, minuscules
sous Windows) : `C:\…`, `C:/…` et `c:/…` désignent la même entrée. L'entrée porte :
chemin du plan, chemin de la page, libellé `sujet`, nom du dépôt, ligne d'état,
horodatage, SHA, `termine` (toutes les voies ✔). Puis l'outil régénère
`<home>/.claude/suivi/index.html` depuis le gabarit fixe `tools/suivi/index.html`
(même injection qu'en D3), en relisant **tout le dossier** `registre/` : une ligne
par plan, lien vers sa page, **propre** âge calculé côté client. Un plan `termine`
est grisé, pas retiré. Une entrée dont le fichier de plan n'existe plus est
supprimée au passage.

L'index ne fait **aucun** `pull` et ne relit **aucun** `backlog.json` d'un autre
dépôt : un `/suivi` dans un projet ne touche pas le checkout d'un autre. Limite
assumée : le marqueur ▶ d'un plan reflète son dernier `/suivi`, pas l'instant
présent — c'est son âge affiché qui le dit.

`<home>/.claude/suivi/` vit **dans** le checkout de `claude-config` : l'outil y
pose son propre `.gitignore` à une étoile (même mécanisme que D8 de SKILL-118), et
le `.gitignore` racine de `claude-config` n'est pas modifié. La page de chaque plan
porte un lien vers l'index.

**D6 — Sortie pour l'agent.** `page` et `promouvoir` impriment, dans cet ordre :
la ligne d'état (moule de l'Étape 7), le lien `file:///…` de la page, puis **au
plus une** ligne « à juger : A, B, C » et **au plus une** ligne de dérives. Avec
`--rapport`, ils impriment **à la place** un JSON unique : voies (id, vague,
marqueur, `tickets`, `etapes`, `fichiers`), tickets `enAttente` (id, commit
d'origine, rattachement automatique ou signalé), tickets à juger, dérives, ligne
d'état, lien. C'est le contrat que SKILL-144 consomme ; l'agent n'a jamais à relire
la page ni à recalculer.

**D7 — Pas de supersession de SKILL-118.** Aucune décision D1–D12 de
`specs/skill-118.md` n'est contredite : D4 (plan écrit seulement après accord),
D5 (plan absent du fil), D7 (la page dit son âge), D8 (hors git), D10 (aucune
mutation du backlog, ticket né signalé et non inséré) tiennent tels quels. Ce qui
change est l'**exécutant** — l'outil plutôt que l'agent — et l'emplacement du
squelette : c'est de la portée, pas une décision. Aucun bandeau n'est donc posé
dans `specs/skill-118.md`.

## Portée

> Amendé le 2026-09-24 — E1 (finding 2) : le fichier de test est `__tests__/suivi-render-coherence.test.js` (suffixe imposé par `__tests__/test-selection-coherence.test.js`, SKILL-65 D2) ; E1 (constat d’Étape 6.6) : `majEcartes` ajoutée aux exports.

Dans le dépôt `claude-config` (`$HOME/.claude`) :

1. **`tools/suivi/render.mjs`** (neuf). Verbes et drapeaux — la liste est
   **fermée** : tout autre drapeau, un drapeau valué sans valeur ou un positionnel
   superflu font échouer la commande (exit non nul).

   | Verbe | Drapeaux |
   |---|---|
   | `page` | `--plan` fichier (requis) · `--main` dossier (requis) · `--conv` voie=libellé (répétable) · `--conv-orpheline` titre (répétable) · `--signaler` id (répétable) · `--ecarter` id (répétable) · `--fait` voie (répétable) · `--pas-fait` voie (répétable) · `--pull-echoue` · `--rapport` · `--home` dossier |
   | `brouillon` | `--plan` fichier `.json` non brouillon (requis) · `--replan-date` AAAA-MM-JJ (optionnel : seul cas où `replan` est posé) |
   | `promouvoir` | `--plan` fichier `.draft.json` (requis) + tous les drapeaux de `page` sauf `--plan` |
   | `abandonner` | `--plan` fichier `.draft.json` (requis) |

   `--home` vaut `os.homedir()` par défaut ; il est déclaré pour que la
   vérification et les tests n'écrivent jamais dans le vrai `~/.claude/suivi`
   (écart assumé avec `write.mjs`, qui ne l'expose pas). `brouillon` ne pose
   **jamais** `replan` de lui-même : l'Étape 3bis passe `--replan-date`,
   l'absorption de SKILL-144 ne le passe pas.

   Fonctions **exportées** (testables sans sous-processus ; système de fichiers,
   horloge, home et exécution de git **injectés**, comme dans
   `tools/review-log/write.mjs`) :
   - `CLES_PLAN` — l'ensemble des clés du gabarit de plan ;
   - `lirePlan(texte)` — parse et valide : `sujet`, `vagues` ; chaque vague `id`,
     `voies` ; chaque voie `id` et au moins un de `tickets` / `etapes` ; chaque id
     de `apres` résoluble (D2). Clé hors `CLES_PLAN` (constat : `note` dans
     `menu-bandes-cast-rate.json`) → **tolérée et signalée** sur la sortie
     d'erreur, jamais bloquante ;
   - `lireEtatPrecedent(html)` — `sha` (motif `data-sha`), et si présentes les
     données embarquées (`borne`, `enAttente`, `faites`) ; page absente ou
     illisible → `null` ;
   - `bornePour(etatPrecedent, head)` — règle de stabilité de D2 ;
   - `deriverEtat({ plan, backlog, conversations, faites })` — règles de D2 ;
   - `transitions(backlogAvant, backlogApres, idsPlan)` ;
   - `ticketsNes(sortieGitLog, lireFrontmatter, idsPlan)` → `{ rattaches, aJuger }` ;
   - `majEnAttente(precedente, { rattaches, signales, ecartes, idsPlan })` ;
   - `majEcartes(precedents, { ecarter, signaler, nes })` — cumule les écarts d’un rendu à l’autre ; un `--signaler` lève l’écart ; un écart est oublié quand le ticket ne figure plus parmi les nés de la fenêtre (la borne a dépassé son commit) ;
   - `injecter(gabarit, donnees, { genere, sha })` — D3, échappement compris ;
   - `ligneEtat(...)` — le moule de l'Étape 7 ;
   - `cleRegistre(cheminPlan, plateforme)` — normalisation et empreinte de D5 ;
   - `lireRegistre(dir, existe)` → entrées, en supprimant celles dont le plan
     n'existe plus ;
   - `rapport(...)` — le JSON de D6 ;
   - `main(argv, deps)` — orchestrateur des quatre verbes.

   Régimes que `main` traite, chacun avec son issue :
   - plan illisible, clé obligatoire absente, id de `apres` non résoluble → exit
     non nul, message nommant la clé ou l'id ;
   - `--main` qui n'est pas un dépôt git → exit non nul ;
   - `backlog.json` absent → page rendue **sans états**, et la ligne d'état le dit
     (régime existant de SKILL-118) ;
   - pas de page précédente → « premier point » ; SHA de la page inconnu du dépôt
     → « premier point » **et** le dire (SHA mort) ;
   - `brouillon` quand `<slug>.draft.json` existe déjà → exit non nul, le message
     nomme `abandonner` ;
   - `promouvoir` / `abandonner` sur un fichier qui ne finit pas par `.draft.json`
     → exit non nul (garde contre la suppression de `<slug>.json`) ;
   - `--fait` / `--pas-fait` / `--conv` sur une voie inconnue, `--signaler` /
     `--ecarter` sur un ticket inconnu du backlog → exit non nul, id nommé.

   La page est écrite **à côté du plan** (le dossier de `--plan`), jamais
   ailleurs, et l'outil garantit que ce dossier porte un `.gitignore` à une étoile
   avant d'y écrire.
2. **`tools/suivi/page.html`** et **`tools/suivi/index.html`** (neufs) — gabarits
   fixes de D3 et D5, sans aucune ressource externe (page `file://`).
3. **`commands/suivi.md`** :
   - **Étape 1** — les `*.draft.json` ne comptent **pas** comme plans dans le
     décompte « un seul / plusieurs ». Un brouillon présent est **signalé**
     (« proposition en attente ») et l'agent demande : **reprendre** (rendre le
     brouillon, continuer l'amendement) ou **abandonner** (`render.mjs
     abandonner`). En mode `init`, un brouillon existant pour ce sujet interdit
     d'écrire le nouveau tant que l'utilisateur n'a pas tranché ;
   - **Étape 2, points 4 à 6, et Étape 3bis** — le brouillon de D4 remplace le
     rendu de contrôle dans le fil ; `.gitignore` posé avant l'écriture du
     brouillon ; « ok » = `promouvoir` ; refus = `abandonner` ; l'Étape 3bis passe
     `--replan-date` à `brouillon` ;
   - **Étape 4** — remplace les blocs de calcul (`node -e` du statut, `sed` du
     `data-sha`, `cat-file`, `git log --diff-filter=A`, `git diff … backlog.json`)
     par l'appel à `render.mjs page` ; garde ce qui reste à l'agent (D2) ; les
     règles de dérivation de D2 y restent **énoncées** (contrat de l'outil), sans
     commande de calcul ;
   - **Étape 5** — la page est produite par l'outil ; le squelette ```html est
     **retiré** du skill (il vit dans `tools/suivi/page.html`) ; l'avertissement
     « outil d'écriture, pas heredoc » ne vaut plus que pour le brouillon d'`init` ;
   - **Étape 7** — la sortie est celle de D6, relayée telle quelle ; « Rien n'a été
     modifié. » devient « Aucun fichier suivi par git n'a été modifié. » (l'outil
     écrit la page, le registre et l'index — tous hors git) — dans l'Étape 7
     **et** dans le § Gabarit du rendu ;
   - **§ Régimes** — deux lignes neuves : « brouillon en attente » (reprendre ou
     abandonner, jamais promu ni écrasé en silence) et « page précédente absente
     ou SHA mort » (premier point, et le dire) ;
   - **§ Ce que ce skill ne fait jamais** — ajouter que le skill ne rédige jamais
     la page ;
   - **aucun chevron hors des quatre jetons déclarés** (`<chemin_main>`,
     `<sujet>`, `<slug>`, `<sha_precedent>`), ni dans les blocs bash ni dans la
     prose : les valeurs variables s'écrivent en exemples concrets
     (`--conv "V1-b=Précons"`, `--fait V1-a`). Les chemins s'écrivent
     `$HOME/.claude/tools/suivi/render.mjs` (jamais un tilde, garde D2 de
     `commands-shape-coherence.test.js`) ; `<slug>.draft.json` réutilise `<slug>`.
     Un jeton ajouté ferait rougir F3 (non déclaré) ou S9 (qui en fige quatre).
4. **`__tests__/suivi-shape-coherence.test.js`** — amendements (§ Tests, groupe B).
5. **`__tests__/suivi-render-coherence.test.js`** (neuf, nommé d'après son sujet) — § Tests,
   groupe A.

## Hors-scope

- **L'absorption incrémentale des tickets nés** (proposer leur placement dans le
  plan) — c'est SKILL-144, qui consomme `--rapport`, `brouillon` (sans
  `--replan-date`), `promouvoir` et `abandonner`. Ici, un ticket né reste signalé,
  pas inséré (D10 de SKILL-118).
- **L'Étape 0** (résolution de `<chemin_main>`, vérification de branche, `pull`)
  reste dans le skill : ses arrêts sont des décisions à dire à l'utilisateur, et
  elle ne produit pas de texte coûteux.
- **Le renommage de session** (Étape 6) — inchangé.
- **Aucun sélecteur multi-plans dans une page**, aucune agrégation du contenu des
  plans : l'index ne porte que des lignes d'état (arbitré en conversation le
  2026-09-24 : un sélecteur ne montre qu'un plan à la fois, comme des onglets).
- **Aucun rafraîchissement autonome**, aucune métrique (Hors-scope de SKILL-118,
  maintenu — l'index n'est pas un tableau de bord).
- **Aucun code dans `backlog-cli`**, aucun verbe CLI backlog (Hors-scope de
  SKILL-118, maintenu).
- **Migration des plans existants** : aucune. Les `.json` actuels sont au gabarit
  (clé `note` tolérée) et leurs pages portent déjà `data-sha`. Un dossier
  `archive/` sous `.claude/suivi/` (constat : `personal-hub`) n'est pas un `.json`
  de premier niveau : ignoré par l'Étape 1 comme aujourd'hui.

## Tests

> Amendé le 2026-09-24 — E1 (finding 2) : fichier de test renommé `suivi-render-coherence.test.js`.

Convention D3 du dépôt : chaque test documente en commentaire la mutation qui doit
le faire rougir ; le rapport liste les mutations rejouées et le rouge constaté.

**Groupe A — `__tests__/suivi-render-coherence.test.js`** (fonctions de `render.mjs`, puis
`main` sur des dépôts git **temporaires** créés par le test, home temporaire —
jamais le vrai `~/.claude/suivi`) :

- A1 `lirePlan` : plan conforme → objet ; `sujet`, `vagues`, `voies` absents, voie
  sans `tickets` ni `etapes` → erreur nommant la clé ; voie à `tickets` **et**
  `etapes` acceptée ; `apres` citant une voie accepté ; id de `apres` inconnu →
  erreur nommant l'id ; clé inconnue (`note`) → accepté + avertissement.
- A2 `CLES_PLAN` égale l'ensemble des clés du bloc ```json de `commands/suivi.md`
  (extrait comme S5), et ce bloc passe `lirePlan` **sans** avertissement.
  Mutation : ajouter une clé au gabarit du skill sans toucher `render.mjs` → rouge.
- A3 `lireEtatPrecedent` : page de l'ancien format (squelette de SKILL-118,
  `data-sha` seul) → `sha` lu, reste vide ; nouveau format → `sha`, `borne`,
  `enAttente`, `faites` ; absente → `null`.
- A4 `bornePour` : `HEAD` = `sha` précédent → `borne` précédente réutilisée ;
  sinon → `sha` précédent ; pas d'état → aucune borne.
- A5 `deriverEtat` : un cas par marqueur (✔, ▶ par `wip`, ▶ par conversation, ○) ;
  voie à étapes ○ par défaut, ✔ si déclarée faite ; voie mixte ✔ seulement si
  tickets finis **et** déclarée faite ; vague bloquée par un `apres` de vague,
  par un `apres` de voie, débloquée quand ils sont satisfaits ; répartition
  MAINTENANT / PUIS / FAIT et compte des voies libres ; ticket du plan absent du
  backlog → dérive.
- A6 `transitions` : seuls les tickets du plan ; aucune transition → vide.
- A7 `ticketsNes` : rattaché quand le sujet du commit cite un id du plan ;
  `BLG-1` au plan ne rattache pas un commit citant `BLG-13` ; commit ajoutant
  trois specs → trois rattachés ; id lu dans le frontmatter quand le nom de
  fichier diffère ; sinon « à juger ».
- A8 `majEnAttente` : un rattaché hors plan entre ; il reste au rendu suivant sans
  nouveau commit ; il sort quand il est dans le plan (voie ou `horsVagues`) ou
  écarté.
- A9 `injecter` : une valeur contenant `</script>` ne ferme pas la balise ;
  `data-genere` et `data-sha` renseignés.
- A10 `ligneEtat` : moule de l'Étape 7 ; variantes « sans états » (pas de
  `backlog.json`) et « état local » (`--pull-echoue`).
- A11 `cleRegistre` / `lireRegistre` : `C:\x\p.json`, `C:/x/p.json` et
  `c:/x/p.json` → même clé sous `win32`, distinctes sous `linux` quand la casse
  diffère ; entrée dont le plan n'existe plus supprimée ; entrée `termine`
  conservée.
- A12 `rapport` : porte voies (marqueur, `fichiers`), `enAttente`, à juger,
  dérives, ligne, lien.
- A13 `main page` (intégration, dépôt temporaire) :
  - deux rendus sans commit entre eux → même ligne différentielle et même ligne
    d'état (hors horodatage) ;
  - une spec ajoutée **avant** la borne n'apparaît pas comme née, une spec ajoutée
    après apparaît — mutation : retirer la borne de `git log` → rouge (c'est ce
    cas qui remplace l'assertion « non bornée » de S12) ;
  - ticket passé `merged` entre deux rendus → transition affichée ;
  - `--fait V1-a` au rendu 1, aucun drapeau au rendu 2 → V1-a toujours ✔ ;
    `--pas-fait V1-a` au rendu 3 → ○ ;
  - `--conv`, `--conv-orpheline`, `--signaler`, `--ecarter` rendus sur la page ;
    id inconnu → exit non nul ;
  - `backlog.json` absent → rendu sans états ; `--main` hors git → exit non nul ;
    page portant un SHA inconnu → « premier point » et SHA mort dit ;
  - drapeau inconnu, drapeau valué sans valeur, positionnel superflu → exit non
    nul ;
  - le dossier du plan et `<home>/.claude/suivi/` reçoivent un `.gitignore` égal à
    `*` ; `git status --porcelain` du dépôt temporaire est vide après rendu.
- A14 `main` sur un brouillon : écrit `<slug>.draft.html` ; lit `<slug>.html`
  comme page précédente sans le modifier (octets identiques) ; ne touche pas le
  registre.
- A15 `main brouillon` : copie conforme, `replan` inchangé sans `--replan-date`,
  posé avec ; refus si le brouillon existe (message nommant `abandonner`) ; refus
  sur un `.draft.json`.
- A16 `main promouvoir` : `<slug>.json` = contenu du brouillon, brouillon et
  `.draft.html` supprimés, page définitive écrite avec les drapeaux passés,
  registre mis à jour ; `faites` d'un id disparu écarté et id gardé listé ; refus
  sur un fichier non `.draft.json`.
- A17 `main abandonner` : supprime les deux fichiers de brouillon et rien
  d'autre ; refus sur `<slug>.json`.
- A18 `main` index : deux plans rendus → `index.html` porte deux lignes ; deux
  écritures d'entrée entrelacées → aucune entrée perdue.
- A19 gabarits : dans `tools/suivi/page.html` **et** `tools/suivi/index.html`,
  compteur écrit dans un élément dédié, aucun `textContent` assigné sur un
  conteneur d'en-tête ou de ligne, appel direct avant `setInterval` (les trois
  assertions de S13, **déplacées** ici et étendues à l'index) ; aucune ressource
  externe (`src=` / `href=` en `http`).

**Groupe B — `__tests__/suivi-shape-coherence.test.js`**, amendements :

- **S12** — réécrit : l'Étape 4 cite `render.mjs`, `data-sha` et « premier
  point » ; l'assertion « aucune commande `--diff-filter=A` non bornée » quitte
  le skill avec la commande, et le commentaire nomme son remplaçant (A13,
  second point).
- **S13** — devient : le skill ne porte **aucun** bloc ```html (le squelette a un
  domicile unique, le gabarit). Mutation : recoller le squelette dans l'Étape 5 →
  rouge.
- **S7** — étendu des deux régimes neufs de la Portée 3.
- **S9** — inchangé (quatre jetons) ; il devient la garde de « aucun chevron
  nouveau ».
- **S15 (neuf)** — l'Étape 4 invoque `$HOME/.claude/tools/suivi/render.mjs` et
  aucune ligne de ses blocs bash ne lit `backlog.json` directement. Mutation :
  remettre le `node -e` de lecture des statuts → rouge.
- **S16 (neuf)** — l'Étape 1 exclut `.draft.json` du décompte, signale un
  brouillon présent et nomme les deux issues (reprendre, `abandonner`). Mutation :
  retirer `abandonner` → rouge.
- **S17 (neuf)** — l'Étape 2 fait du brouillon le rendu de contrôle, pose le
  `.gitignore` avant de l'écrire, et fait de `promouvoir` le geste d'accord ;
  l'Étape 3bis passe `--replan-date`. Mutation : rétablir « rejoue le rendu de
  contrôle » dans le fil → rouge.
- **S18 (neuf)** — l'Étape 7 et le § Gabarit du rendu portent « Aucun fichier
  suivi par git n'a été modifié. » Mutation : rétablir « Rien n'a été modifié. »
  → rouge.
- Restent verts **sans retouche**, énumérés : S1, S2, S3 (le `printf` reste dans
  le skill), S4, S5 (gabarit JSON inchangé), S6, S8, S10, S11, S14.

## Vérification

> Amendé le 2026-09-24 — E1 (finding 2) : fichier de test renommé `suivi-render-coherence.test.js`.

Dans le worktree du ticket (hors de l'arborescence de `claude-config`,
`node_modules/` gitignoré) :

```bash
node -e "console.log(require.resolve('vitest/package.json'))" || npm install
npx vitest run __tests__/suivi-render-coherence.test.js __tests__/suivi-shape-coherence.test.js
npm test
```

Rendu réel, **sans écrire dans aucun dépôt hôte ni dans le vrai home** : plan réel
copié dans un dossier temporaire, `--main` pointé sur son dépôt en lecture seule,
home temporaire :

```bash
T="$(mktemp -d)"; mkdir -p "$T/plans" "$T/home"
git -C "$HOME/whereismycard" status --porcelain > "$T/avant.txt"
cp "$HOME/whereismycard/.claude/suivi/menu-bandes-cast-rate.json" "$T/plans/"
node tools/suivi/render.mjs page --plan "$T/plans/menu-bandes-cast-rate.json" --main "$HOME/whereismycard" --home "$T/home"
git -C "$HOME/whereismycard" status --porcelain > "$T/apres.txt"
diff "$T/avant.txt" "$T/apres.txt" && ls "$T/plans" "$T/home/.claude/suivi" "$T/home/.claude/suivi/registre"
```

Attendu : `diff` muet ; `menu-bandes-cast-rate.html` et `.gitignore` à côté du
plan ; `index.html`, `registre/` et `.gitignore` dans le home temporaire ; ligne
d'état et lien imprimés ; avertissement sur la clé `note`. Le chemin
`$HOME/whereismycard` est celui du poste de l'utilisateur ; ailleurs, prendre
n'importe quel dépôt doté d'un `.claude/suivi/*.json` et d'un `backlog.json`.

## Challenge

Deux challengers vierges (lentilles archi et sceptique), 2026-09-24. Objections
regroupées ; arbitrées par l'utilisateur en bloc sur préconisation.

1. **`apres` cite des voies, des voies portent tickets et étapes** (archi,
   constaté sur les plans réels) — **révisé** : résolution vague puis voie, id
   inconnu en erreur ; voie mixte ✔ si tickets finis et déclarée faite (D2, A1,
   A5).
2. **Deux rendus sans commit ne rendent pas la même ligne** (sceptique : la plage
   devient `HEAD..HEAD`) — **révisé** : `borne` embarquée et réutilisée quand
   `HEAD` n'a pas bougé (D2, `bornePour`, A4, A13).
3. **Un ticket signalé disparaît à la passe suivante** (les deux) — **révisé** :
   liste `enAttente` reportée, `--ecarter` (D2, A8).
4. **`promouvoir` perd les entrées de l'agent ; borne d'un brouillon non dite**
   (les deux) — **révisé** : mêmes drapeaux que `page` ; le brouillon lit
   `<slug>.html` sans l'écrire (D4, A14, A16).
5. **Brouillon orphelin sans issue ; refus par suppression à la main** (les deux)
   — **révisé** : verbe `abandonner`, Étape 1 « reprendre ou abandonner », garde
   à l'`init` (D4, Portée 3, A17, S16).
6. **Brouillon écrit avant le `.gitignore` à l'`init`** (les deux) — **révisé** :
   `.gitignore` d'abord, et l'outil le garantit (D4, Portée 1, A13, S17).
7. **Registre partagé en lecture-écriture concurrente, clé non normalisée** (les
   deux) — **révisé** : un fichier par plan, clé normalisée (D5, A11, A18).
8. **`--home`, `--main`, `--date` non déclarés** (les deux) — **révisé** : table
   fermée des drapeaux ; `--home` déclaré, écart avec `write.mjs` assumé
   (Portée 1).
9. **Placeholders des drapeaux contre F3/S9** (les deux) — **révisé** : aucun
   chevron hors des quatre jetons, exemples concrets (Portée 3).
10. **Rattachement automatique fragile** (archi) — **révisé** : frontière de mot,
    commit multi-specs assumé (D2, A7).
11. **État « fait » stocké dans une page jetable** (les deux) — **défendu et
    révisé** : décision assumée, la page est le seul dépôt de l'état du dernier
    rendu comme l'était déjà `data-sha` ; `promouvoir` écarte les ids disparus
    et liste les gardés (D2, D4, A16).
12. **Étape 7 : liste « à juger » sur N lignes ; « Rien n'a été modifié » faux**
    (archi) — **révisé** : une ligne « à juger » ; nouvelle phrase (D6,
    Portée 3, S18).
13. **§ Régimes non amendé** (les deux) — **révisé** : deux lignes, S7 étendu.
14. **Trous de tests** (`ligneEtat`, drapeaux au niveau `main`, report de
    `--fait`, compteur de l'index, deux sources de clés) — **révisé** : A2, A10,
    A13, A19.
15. **S12 transféré à un test qui ne mord pas** (archi) — **révisé** : cas « spec
    ajoutée avant la borne » (A13).
16. **Vérification sans capture « avant »** (archi) — **révisé**.
17. **Contrat de sortie insuffisant pour SKILL-144 ; `brouillon` qui pose
    `replan` d'office** (les deux) — **révisé** : `--rapport` (D6, A12),
    `--replan-date` optionnel (Portée 1, A15).

## Escalades (D10)

### E1 (finding 2) — le fichier de test nommé par la spec sort du filet de `/send`
→ Traitée sur place (2026-09-24).

Déclarée aussi par l'implémenteur en première passe ; une seule entrée pour les deux sources.

- **Numéro et type** : finding 2 du registre de revue (2026-09-24), E1.
- **Ce que la gate a trouvé** : la spec nomme le fichier de test `__tests__/suivi-render.test.js` (§ Portée point 5, ligne 294 ; § Tests, groupe A, ligne 324 ; § Vérification, ligne 436). Le fichier livré s'appelle `__tests__/suivi-render-coherence.test.js`. La commande de § Vérification, rejouée telle quelle, ne joue donc que `suivi-shape-coherence.test.js` et rend un vert trompeur : vitest filtre par sous-chaîne du chemin.
- **La contradiction** : `__tests__/test-selection-coherence.test.js` (SKILL-65, D2) exige que tout fichier de test finisse par `-coherence.test.{js,ts}` ou figure dans sa liste `EXCEPTIONS`, parce que `/send` ne joue que `npm test -- coherence`. Le nom prescrit par la spec fait rougir cette garde.
- **Le choix de l'implémenteur, et pourquoi c'est le plus conservatif** : il a renommé le fichier en `suivi-render-coherence.test.js`. Ce choix ne touche pas la garde existante et garde les tests dans ce que `/send` joue. Une entrée `EXCEPTIONS` détournerait une liste réservée aux tests dépendant de l'état de la machine, et sortirait ces tests de la livraison en silence.
- **Pourquoi l'implémenteur ne pouvait pas corriger** : la correction est un amendement de la spec, qui lui est interdit.
- **Issues possibles, non tranchées** :
  - (a) amender la spec aux trois lignes citées (`suivi-render.test.js` devient `suivi-render-coherence.test.js`) et accepter le nom livré ;
  - (b) garder le nom de la spec et ajouter une entrée `EXCEPTIONS`, au prix de sortir ces tests de `/send` ;
  - (c) faire évoluer la garde SKILL-65, hors de ce ticket.
- **Diagnostic de méthode** : **5**. En ouvrant le dépôt cible, la maturation aurait vu que `test-selection-coherence.test.js` impose le suffixe `-coherence` à tout fichier de test neuf.

### E1 (constat d'Étape 6.6) — l'état porté par la page gagne un champ que D2 n'énumère pas
→ Traitée sur place (2026-09-24).

- **Ancrage** : la disposition `corrigé (77958cd)` du finding 1, vérifiée à l'Étape 6.6, croisée avec D2 (§ Décision, « Voies déclarées faites ») : « la page est le seul dépôt de l'état du dernier rendu (`sha`, `borne`, `enAttente`, `faites`) ». Ce constat n'est pas une disposition `escaladé`.
- **Ce que le constat a trouvé** : pour que `--ecarter` tienne d'un rendu à l'autre quand `HEAD` n'a pas bougé (finding 1), le correcteur a ajouté un cinquième champ, `ecartes`, à l'état embarqué, ainsi que la fonction exportée `majEcartes` (`tools/suivi/render.mjs`, commit 77958cd). L'énumération de D2 et la liste des exports de la § Portée point 1 ne mentionnent ni l'un ni l'autre.
- **Pourquoi personne n'avait autorité pour corriger** : l'énumération de D2 est une décision de la spec. Le correcteur ne peut pas l'amender, et l'orchestrateur ne tranche pas : il écrit l'escalade.
- **Issues possibles, non tranchées** :
  - (a) amender D2 et la § Portée point 1 pour y inscrire `ecartes` et `majEcartes`, ce qui entérine le correctif ;
  - (b) déplacer la mémoire des écarts ailleurs que dans la page, ce qui rouvre la décision « la page est le seul dépôt ».
- **Diagnostic de méthode** : **3**. En énumérant les régimes de `--ecarter` (rendu suivant sans commit, donc même borne), la maturation aurait vu que l'écart devait lui aussi être reporté.
