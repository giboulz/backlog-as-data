---
id: SKILL-210
title: Captures de /refonte-ecran et /axes-site sur un site derrière connexion
type: ticket
status: shipped
priority: should
kind: feature
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-10-31
---

# SKILL-210

## Problème

Constaté le 2026-10-30 sur personal-hub (`/axes-site`, fondations), dont toutes les pages sont
derrière connexion (Supabase) :

- `tools/refonte-ecran/captures.mjs` lance un Chromium vierge (`chromium.launch()`, sans
  `storageState`) : il ne capture que la page de connexion ;
- l'iframe de même origine est refusée par le site (`X-Frame-Options: DENY`,
  `frame-ancestors 'none'`) ;
- repli employé : captures par Claude in Chrome dans le navigateur connecté de l'utilisateur.
  Frictions : `resize_window` redimensionne la fenêtre principale de l'utilisateur tant que
  l'onglet n'est pas seul dans sa fenêtre ; la fenêtre ne descend pas sous 500 px (390 px
  impossible) ; la capture desktop est réduite à 1389 px ; aucun `mesures.json` produit par le
  script ;
- les relecteurs vierges, sans session, n'ont pu travailler que sur captures : le rôle
  « parcours » a joué ses tâches sur images.

La question d'entrée des deux skills ne prévoit pas le cas « site authentifié ». Exporter le jeton
de session vers un fichier lu par plusieurs agents a été écarté comme option par défaut (jeton de
production) ; la décision de la voie retenue revient à la maturation.

## Décision

> D3 et le dernier paragraphe (repli par Claude in Chrome interdit) supersédés en partie par SKILL-223 : accès « navigateur de l’utilisateur » pour `/refonte-ecran`, repris d’une revue précédente.

**D1 — Un état de session Playwright, fourni par l'utilisateur, en option du script.** La
configuration de `captures.mjs` gagne un champ **optionnel** `etatSession` : le chemin d'un
fichier d'état de stockage Playwright (`storageState` : cookies et `localStorage`). Avec ce champ,
le script ouvre **un seul contexte** pour toute la passe,
`browser.newContext({ storageState })`, et chaque page de ce contexte prend la taille de son
écran (`page.setViewportSize`) : un jeton rafraîchi par le site pendant la passe reste dans le
contexte, au lieu d'être rechargé périmé du fichier à chaque page (rotation du jeton de
rafraîchissement, Supabase compris). Moyens :
https://playwright.dev/docs/api/class-browser#browser-new-context,
https://playwright.dev/docs/api/class-page#page-set-viewport-size,
https://playwright.dev/docs/auth. Sans le champ, comportement inchangé : `browser.newPage` par
page, Chromium vierge.

**D2 — Le skill ne se connecte jamais.** Ni le skill ni le script n'entrent un identifiant ou un
mot de passe, ni ne créent le fichier. L'utilisateur le produit lui-même, en se connectant à la
main dans une fenêtre que Playwright enregistre, **depuis la racine du projet** (pour employer le
Playwright et les navigateurs du projet, que le script exige déjà) :
`npx playwright codegen --save-storage=<fichier> <adresse>` (moyen :
https://playwright.dev/docs/codegen#preserve-authenticated-state). Le skill donne la commande,
l'utilisateur la joue.

**D3 — Pas de jeton de production par défaut, à chaque revue.** La question d'entrée de chaque
skill demande l'**accès** : public (défaut, aucun `etatSession`) ; ou état de session, avec
**l'environnement** qu'il ouvre. Le skill recommande un environnement hors production (serveur
local, préproduction, compte de test). Une session de production n'est employée que si
l'utilisateur la choisit explicitement à la question d'entrée ; son choix s'écrit dans
`parametres.md` avec l'environnement. L'accès **n'est jamais repris** d'une revue précédente :
là où les autres champs reprennent le `parametres.md` le plus récent, l'accès proposé est
toujours « public ».

**D4 — Le fichier vit dans un dossier dédié, imposé par le script.** Seul le script de
captures, lancé par l'orchestrateur, le lit. Il vit dans le **dossier des sessions**,
`path.join(os.homedir(), '.refonte-sessions')` — hors de tout projet, hors de `<DOSSIER_REVUE>`
(lu par les relecteurs), hors de `<DOSSIER_ORCHESTRATION>` (vidé à chaque passe, et dont la
trace copie les configurations dans le dépôt). Nom recommandé : `<projet>-<environnement>.json`.
Garde mécanique, dans le script : un `etatSession` dont le chemin résolu n'est **pas dans** le
dossier des sessions est refusé, quel que soit le skill appelant. Un `etatSession` relatif se lit
depuis le dossier du fichier de configuration, comme `sortie` (`resoudreSortie`), puis passe la
même garde. Un fichier absent fait sortir le script en code non nul en nommant le chemin. Garde
et existence se contrôlent **avant le chargement de Playwright**. Le script ne crée pas le
dossier des sessions ; la commande de D2 l'y écrit
(`--save-storage=<dossier des sessions>/<projet>-<environnement>.json`).

**D5 — Les relecteurs restent sans session.** Ils travaillent sur les captures communes. Sur un
site derrière connexion, et pour les seules phases qui relisent **le site** (`/refonte-ecran`
phase 1, `/axes-site` Fondations phase 1), le brief commun et les consignes de rôle leur disent
que le site est derrière connexion : les tâches se jouent sur captures, pas à l'adresse. La
maquette en `file://` (phases 3.5 et 4 de `/refonte-ecran`) reste jouable comme aujourd'hui.

**D6 — Une session expirée se voit.** Sur **chaque** page ouverte — la page de mesure et chaque
page de capture —, quand le premier élément utile est introuvable, le script écrit sur la sortie
d'erreur un avertissement qui nomme l'écran et l'état ; avec `etatSession`, il ajoute « session
expirée ou page de connexion ? ». Le code de sortie ne change pas. Avec un accès par état de
session, le sélecteur du premier élément utile est **obligatoire** et doit être propre à la page
connectée (absent de la page de connexion) : la question d'entrée le demande ainsi. En phase 0
(et en Fondations — les captures pour `/axes-site`), l'orchestrateur lit l'avertissement : il
regarde la capture, et si c'est la page de connexion, il s'arrête et le dit, au lieu de lancer
les relecteurs sur elle.

**D7 — Le fichier se nomme au récap de fin.** Le récap de fin de chaque skill nomme le fichier
d'état employé et son environnement, et, s'il ouvre la production, rappelle à l'utilisateur
qu'il reste valide sur disque et qu'il lui revient de le supprimer.

Le repli par Claude in Chrome reste interdit pour ce que l'orchestrateur capture, inchangé :
`commands/refonte-ecran.md` (§ Phase 3) et `commands/axes-site.md` disent déjà « jamais par le
navigateur de l'utilisateur » (constat : `grep -n "navigateur de l" commands/refonte-ecran.md commands/axes-site.md`).

## Portée

Dépôt `claude-config` (`$HOME/.claude`). Aucun ticket `todo`/`wip` ne cite `captures.mjs`,
`refonte-ecran.md` ni `axes-site.md` (constat :
`grep -lE "captures\.mjs|refonte-ecran\.md|axes-site\.md" specs/*.md` puis le `status:` de
chacun) ; SKILL-209, du même lot, touche `refonte-ecran.md` § Phase 5 et `axes-site.md`
§ Les mouvements et § Fondations — phase 5 — sections que ce ticket ne touche pas —, et ajoute
des cas aux mêmes fichiers de test.

1. `tools/refonte-ecran/captures.mjs`
   - `validerConfig` : `etatSession` optionnel ; présent, une chaîne non vide, sinon erreur
     nommée `etatSession : …`.
   - nouvelle fonction pure exportée
     `resoudreEtatSession(config, fichierConfig, dossierSessions = <dossier des sessions de D4>)` :
     rend `null` sans le champ ; sinon le chemin absolu (relatif lu depuis le dossier du fichier
     de configuration) ; lève, avec un message qui nomme le chemin **et** le dossier des
     sessions, s'il n'est pas dans `dossierSessions`. Comparaison sur `path.resolve`, par
     segments (un dossier frère `.refonte-sessions-x` n'est pas dedans), insensible à la casse
     sous `win32`. Le troisième paramètre n'existe que pour les tests ; le point d'entrée ne le
     passe pas.
   - point d'entrée : résout l'état de session et contrôle l'existence du fichier après la
     validation et **avant** `chargerPlaywright` ; avec `etatSession`, un seul contexte
     (`newContext({ storageState })`), une page par ouverture, `setViewportSize` à l'écran ;
     avertissement de D6 sur chaque page.
   - docblock : le champ `etatSession` dans le format de configuration.
2. `commands/refonte-ecran.md`
   - § Question d'entrée : une puce **accès** (D3) — public, ou état de session avec
     l'environnement et le chemin du fichier ; la commande de D2 ; la recommandation hors
     production ; l'emplacement exigé (D4) ; le sélecteur propre à la page connectée (D6) ;
     l'accès jamais repris d'une revue précédente (D3).
   - § Phase 0 : la configuration porte `etatSession` quand l'accès le retient ; la conduite de
     l'avertissement (D6).
   - § Récap de fin : D7.
3. `commands/axes-site.md`
   - § Fondations — question d'entrée : la puce **accès**, par renvoi à `/refonte-ecran`,
     § Question d'entrée (cité, non recopié — même régime que les tailles d'écran).
   - § Fondations — les captures : chaque configuration porte `etatSession` quand l'accès le
     retient ; la conduite de l'avertissement (D6).
   - son récap de fin : D7, par renvoi.
4. `steps/refonte-ecran-gabarits.md` et `steps/axes-site-gabarits.md` (D5) : le brief commun
   (gabarit 1, qui dit aujourd'hui « Pour le voir, ouvre <OBJET> ») et les consignes de rôle qui
   prescrivent de jouer à l'adresse (`/refonte-ecran` : rôle 7 Testeur par tâches et rôle 3
   Conformité ; `/axes-site` : rôle 3 Parcours, « Joue-les à l'adresse <ADRESSE_BASE> ») portent
   un trou que l'orchestrateur remplit, sur accès par état de session et en phase de relecture
   du site, par la phrase « site derrière connexion : tâches et mesures sur captures ». Constat
   des lieux : `grep -nE "ouvre <OBJET>|Playwright en Node|Joue-les" steps/refonte-ecran-gabarits.md steps/axes-site-gabarits.md`.
   Si `steps/axes-site-gabarits.md` garde des passages identiques à ceux de
   `steps/refonte-ecran-gabarits.md` (test de copie identique), les deux bougent ensemble.
5. `__tests__/skill-size-ceiling-coherence.test.js` : `PLAFOND_STEPS` pèse exactement la somme
   des `steps/*.md` (constat du 2026-10-31 : `cat steps/*.md | tr -d '\r' | wc -c` rend `66141`,
   égal au plafond). Le point 4 l'oblige à **rehausser** `PLAFOND_STEPS`, avec un commentaire daté
   sur le modèle des rehausses précédentes (motif : un trou de gabarit, pas de la prose
   déplaçable), re-mesuré par `npx vitest run skill-size-ceiling` **après** rédaction définitive,
   jamais estimé par delta.

## Hors-scope

- **Donner une session aux relecteurs** : D4 l'exclut. Un parcours authentifié joué par un
  relecteur vierge serait un autre ticket, avec sa propre décision de sécurité.
- **Créer, rafraîchir ou supprimer le fichier d'état** : D2 et D7. Le skill ne se connecte
  jamais et ne supprime rien ; il nomme le fichier et rappelle sa suppression.
- **Un `iframe` de même origine** (`X-Frame-Options`, `frame-ancestors`) : décision du site, pas
  du skill.

## Tests

Fichier existant dont le sujet est le script : `__tests__/refonte-ecran-captures-coherence.test.js`.
Fichiers de prose existants : `__tests__/refonte-ecran-coherence.test.js`,
`__tests__/axes-site-coherence.test.js`. Chaque ajout dans un `describe('SKILL-210 — …')` (les
libellés ci-dessous sont locaux à ce ticket).

`validerConfig` :
- T1 — configuration sans `etatSession` : aucune erreur (cas 1 inchangé).
- T2 — `etatSession` chaîne vide, nombre, ou objet : une erreur qui commence par `etatSession`.

`resoudreEtatSession` :
- T3 — sans le champ → `null`.
- T4 — chemin relatif → résolu depuis le dossier du fichier de configuration, pas depuis `cwd`.
- T5 — chemin absolu dans `dossierSessions` (dossier temporaire passé en paramètre) → rendu
  tel quel.
- T6 — chemin hors de `dossierSessions` (dans un dossier de sortie, dans un projet) → lève,
  message qui nomme le chemin et le dossier des sessions.
- T7 — chemin relatif qui, résolu depuis le dossier de la configuration, tombe dans
  `dossierSessions` → rendu ; qui tombe ailleurs → lève.
- T8 — un dossier frère dont le nom **commence** par celui du dossier des sessions
  (`<dossierSessions>-x/…`) n'est **pas** dedans → lève.
- T9 — sous `win32` seulement (`it.runIf(process.platform === 'win32')`) : un chemin dans
  `dossierSessions` écrit avec une autre casse → rendu.
- T9b — sans troisième argument, le dossier par défaut est `path.join(os.homedir(), '.refonte-sessions')`.

Point d'entrée (processus enfant, faux `playwright` dans un projet temporaire, harnais du cas
6f) — le faux module écrit un **marqueur de chargement** dans un fichier dès son évaluation
(effet de bord au niveau du module), et enregistre les appels `launch`, `newContext`, `newPage`,
`setViewportSize` avec leurs options :
- T10 — `etatSession` vers un fichier absent → code non nul, chemin nommé, et le marqueur de
  chargement **absent**.
- T11 — `etatSession` hors du dossier des sessions → code non nul, marqueur de chargement
  absent. Le processus enfant reçoit `HOME` et `USERPROFILE` pointés sur un dossier temporaire,
  pour que `os.homedir()` — et donc le dossier des sessions — ne touche jamais le vrai home ;
  T10 et T12 reçoivent le même environnement, avec le fichier d'état posé (T12) ou non (T10)
  dans `<home temporaire>/.refonte-sessions/`.
- T12 — `etatSession` valide : `newContext` est appelé **une fois**, avec `storageState` égal au
  chemin résolu ; chaque page reçoit `setViewportSize` à la taille de son écran.
- T13 — sans `etatSession` : aucun `newContext` ; `newPage` reçoit son `viewport` et pas de
  `storageState` (comportement actuel).
- T14 — le faux `evaluate` rend `premierElementUtile: null` sur une page de capture : la sortie
  d'erreur nomme l'écran et l'état ; avec `etatSession`, elle contient « session expirée » ; le
  code de sortie reste `0`.

Prose :
- T15 (`refonte-ecran-coherence`) — § Question d'entrée porte la puce d'accès, la commande
  `codegen --save-storage`, « depuis la racine du projet », l'interdit d'emplacement (hors
  projet, hors `<DOSSIER_REVUE>`) et « jamais repris » ; § Phase 0 nomme `etatSession` ; § Récap
  de fin nomme le fichier d'état.
- T16 (`axes-site-coherence`) — § Fondations — question d'entrée renvoie à `/refonte-ecran`,
  § Question d'entrée pour l'accès ; § Fondations — les captures nomme `etatSession`.
- T15 exige aussi `.refonte-sessions` dans la puce d'accès de `/refonte-ecran`.
- T17 (`refonte-ecran-coherence` ou le fichier qui couvre déjà les gabarits) — le gabarit 1 des
  deux fichiers de gabarits porte le trou de D5.

Mutations-témoins (rejouées) : passer `storageState` à chaque `newPage` au lieu d'un contexte
unique → T12 rougit ; retirer la garde du dossier des sessions → T6 et T11 rougissent ;
comparer par préfixe de chaîne sans séparateur → T8 rougit ; contrôler l'existence après
`chargerPlaywright` → T10 rougit.

## Vérification

Dans le worktree du ticket, après avoir constaté ses `node_modules`
(`node -e "console.log(require.resolve('vitest/package.json'))"`, sinon `npm install` —
`CLAUDE.md` global, § Environnement de test) :

```bash
npx vitest run refonte-ecran-captures refonte-ecran-coherence axes-site-coherence skill-size-ceiling
npm test
```

À vérifier à l'usage, par l'utilisateur, sur un site derrière connexion : la commande de D2,
lancée depuis la racine du projet, produit un fichier, et une capture faite avec lui montre la
page connectée.

## Challenge

Dosage cas 2 (archi, sceptique), 2026-10-31. Numérotation de l'arbitrage du lot.

- 1 — la garde « sortie ou projet » laissait passer `<DOSSIER_REVUE>` et
  `<DOSSIER_ORCHESTRATION>` : **révisée** (D4 : dossier dédié `~/.refonte-sessions` imposé par
  le script, option (a)) — tranchée par l'utilisateur.
- 2 — un accès « production » repris d'une revue précédente : **révisée** (D3 : l'accès n'est
  jamais repris) — préco acceptée par l'utilisateur.
- 12 — `cd "$HOME/.claude"` testait `main` : **révisée** (§ Vérification, dans le worktree) —
  préco non contestée.
- 13 — libellés de tests en collision : **révisée** (`describe` préfixés par l'id) — préco non
  contestée.
- 14 — les consignes des gabarits ordonnent de jouer à l'adresse : **révisée** (D5 ; § Portée,
  4 et 5 : gabarits et `PLAFOND_STEPS`) — préco non contestée.
- 15 — une page par `newPage` recharge un jeton périmé : **révisée** (D1 : contexte unique) —
  préco non contestée.
- 16 — avertissement limité à la page de mesure, sélecteur générique : **révisée** (D6 : chaque
  page, sélecteur propre à la page connectée) — préco non contestée.
- 17 — « Chrome ni prescrit ni interdit » faux : **révisée** (déjà interdit, inchangé) — préco
  non contestée.
- 18 — le cycle de vie du fichier absent : **révisée** (D7) — préco non contestée.
- 19 — T9 ne prouvait pas l'absence de chargement ; casse sans test : **révisée** (marqueur au
  chargement du module, T9 casse) — préco non contestée.
- 20 — `npx codegen` hors projet : **révisée** (D2 : depuis la racine du projet) — préco non
  contestée.
- 21 — mêmes fichiers de test que SKILL-209 : **défendue** — `/sdd-run-lot` est séquentiel —
  préco non contestée.
