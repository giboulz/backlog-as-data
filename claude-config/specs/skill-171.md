---
id: SKILL-171
title: sdd-run-ticket : branches conditionnelles en fichiers d'étape, liste steps émise par preflight
type: ticket
status: shipped
priority: should
blockedBy: SKILL-170
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-15
---

# SKILL-171

## Problème

Suite de SKILL-170 (même constat de coût : la relecture du contexte domine). Une
partie du texte de `commands/sdd-run-ticket.md` ne sert que sur des branches que la
plupart des cycles ne prennent pas. Fréquences sur les 305 cycles de
`~/sdd-metrics/cycles/**/*.json` (premier spawn, `spawnIndex` 0 ; constat du
2026-10-14) :

| Branche | Fréquence | Sections | Taille |
|---|---|---|---|
| `mode: cross-repo` | 64 / 305 (21 %) | 1.1, 4.5, 5.7, part cross de 1.2 | ~3,5 Ko + part de 1.2 |
| `dosage: deep` | 114 / 305 (37 %) | 6.4.5, passages `deep` de 6.3 et 6.6 | ~1,9 Ko + passages |
| escalade E1/E3 | 0 disposition « escal… » enregistrée | 6.6.5 | 2,9 Ko |

À **ne pas** sortir, les données le contredisent : 6.5 (correcteur) sert dans 86 % des
cycles (`u` > 0 : 262 / 305) ; le bloc revue 6.2–6.6.5 sert dans 99,7 % (`dosage:
none` : 1 / 305).

## Décision

Tranchée à la maturation (2026-10-15) : voir § Portée. De l'orientation
ci-dessous (discutée le 2026-10-14), **seul le deuxième point est retenu**, sous
la forme D1 à D4. Sont **caducs** : le premier point (les fichiers d'étape
existent déjà, sous `steps/` — ni `prompts/sdd-run-ticket/`, ni `deep.md`, ni
`escalade.md`), le « gain attendu » et la mesure `cacheRead` — ce ticket ne vise
aucun gain de taille.

- ~~fichiers d'étape lus à la demande (`cross-repo.md`, `deep.md`, `escalade.md`),
  rangés **hors de `commands/`** — un sous-dossier de `commands/` risque d'être exposé
  en commandes slash (à vérifier) ; `prompts/sdd-run-ticket/` est le candidat ;~~
- **l'outil nomme les fichiers à lire, pas la prose** : `preflight` connaît déjà le
  mode et le dosage, il émet une liste `steps: [...]` dans son JSON. Garde-fou contre
  l'étape sautée (cf. candidat mémoire « étape sautée dans un skill exécuté à la
  main ») ; un test vérifie que chaque fichier d'étape est référencé par le tronc ;
- limite à garder écrite : un fichier lu par `Read` séjourne dans le contexte comme le
  texte d'un skill — on ne gagne que sur les branches **non prises**.

~~Gain attendu pondéré par les fréquences : ~7 Ko par ticket (avec SKILL-170 : ~16,6 Ko,
≈ 14 % du fichier). Estimation — à mesurer avant/après sur `cacheRead` par cycle.~~

## Portée

Tranché à la maturation (2026-10-15, par l'utilisateur) : **périmètre A** — la
liste `steps` émise par `preflight` et le test de référencement, rien d'autre ;
puis, à l'arbitrage du challenge, **forme B** — `steps` est une
**contre-vérification**, pas un critère (D3).

Motif : le § Problème est en partie périmé. Les trois fichiers d'étape qu'il
propose existent déjà, sous `steps/` : `steps/cross-repo.md` (corps des Étapes
4.5 et 5.7), `steps/review-deep.md` (Étape 6.4.5) et `steps/escalades.md`
(Étape 6.6.5), sortis par SKILL-54 puis SKILL-122 ; le skill n'en garde que des
**pointeurs** (constat : `ls steps/` ; `git log --oneline -- steps/` ;
`grep -n "Pointeur — lecture conditionnelle" commands/sdd-run-ticket.md`). Le
gain de taille annoncé est donc déjà acquis. Ce qui reste est le garde-fou :
**l'outil nomme les fichiers à lire**, et le cycle constate qu'il les a lus.

- **D1 — champ `steps` du JSON de `resolve`.** `preflight resolve` émet un champ
  `steps` : tableau de chemins **relatifs à `$HOME/.claude`** — et non à
  `targetRoot`, contrairement à `specPath` du même objet —, de forme
  `steps/<nom>.md`, dans l'ordre où le cycle les lit :
  - `steps/cross-repo.md` si et seulement si le `mode` émis vaut `cross-repo` ;
  - `steps/review-deep.md` si et seulement si le `review` **émis** vaut
    exactement `deep` — le `review` défauté (`light` quand le frontmatter n'en
    porte pas), celui que l'Étape 6.2 du skill prend pour dosage, jamais le
    champ brut.

  Les deux se cumulent (`cross-repo` + `deep` → les deux, dans cet ordre).
  Aucun régime → `[]`, jamais absent ni `null`. Toute autre valeur de `review`
  (`none`, `light`, ou hors vocabulaire comme `Deep`) → aucun fichier de revue ;
  `stepsFor` ne lève jamais. Un `review` hors vocabulaire est stoppé par
  l'Étape 2 du skill ; s'il passait, l'écart serait attrapé par D3.
- **D2 — `steps/escalades.md` n'entre pas dans `steps`.** Sa condition (une
  disposition `escaladé — E1`/`E3` au registre, une escalade déclarée par
  l'implémenteur, un constat d'orchestrateur — Étape 6.6.5) naît **pendant** le
  cycle ; `preflight`, appelé à l'Étape 1, ne peut pas la connaître. Son
  pointeur n'est pas touché. Le test de référencement le déclare dans une
  **liste d'exceptions** — une constante unique, qui n'en compte qu'une
  aujourd'hui : tout futur fichier de `steps/` hors de `stepsFor` doit y être
  déclaré explicitement.
- **D3 — `steps` contre-vérifie, il ne décide pas.** Le critère de lecture
  reste celui qu'énoncent aujourd'hui les pointeurs des Étapes 4.5, 5.7 et
  6.4.5 (mode `cross-repo` ; dosage `deep`), et partout ailleurs dans le skill
  (table de l'Étape 1.2, relecteurs de l'Étape 6.3, aiguillage de l'Étape
  6.4) : **un seul critère**, inchangé. `steps` en est le **contrôle** :
  - chacun de ces trois pointeurs gagne une phrase : `steps` (Étape 1) doit
    nommer ce fichier **exactement** quand la condition du pointeur tient ; un
    écart — fichier nommé sans la condition, ou condition sans le fichier — est
    une **anomalie** : STOP, en nommant le champ et la condition ;
  - l'**Étape 7** gagne une ligne de compte dans son bloc de confirmation,
    `Étapes lues : <les entrées de steps, ou « aucune »>`, que l'orchestrateur
    ne remplit qu'avec les fichiers qu'il a **effectivement lus** pendant le
    cycle ; un fichier de `steps` non lu y apparaît marqué `non lu`, jamais
    omis. C'est ce compte de fin de cycle qui rend visible une étape sautée.
- **D4 — une fonction pure, un seul calcul.** La correspondance vit dans une
  fonction exportée de `tools/sdd/preflight.mjs`, `stepsFor({ mode, review })`
  → `string[]`, appelée par `mainResolve` avec le `mode` et le `review` défauté
  qu'il émet. Sous D3, la prose du skill ne calcule pas de liste : elle énonce
  une condition et la confronte à celle de l'outil.

`steps` est la liste du cycle de `/sdd-run-ticket`, rien d'autre : aucun autre
consommateur de `resolve` n'en tire de sens.

Gestes, dans le dépôt `claude-config` (`$HOME/.claude`) :

1. **`tools/sdd/preflight.mjs`** — `stepsFor` (D4) ; champ `steps` dans l'objet
   émis par `mainResolve`, placé juste après `review` ; un paragraphe
   d'en-tête `SKILL-171` à la suite de ceux de SKILL-14/SKILL-166, sur leur
   modèle (ce que le contrat gagne, base des chemins comprise). Le commentaire
   de tête de `mainResolve` (« SKILL-150 y ajoute deux clés au JSON, `source`
   et `ambiguous` — aucune autre ne change », constat : `grep -n "aucune
   autre ne change" tools/sdd/preflight.mjs`) devient faux : il est complété
   par la clé `steps` de SKILL-171. L'en-tête SKILL-14 (« le verbe `resolve`
   n'est pas modifié par cet ajout ») reste vrai — il parle de l'ajout de
   SKILL-14 — et n'est pas touché. Le verbe `locate` n'est pas touché.
2. **`commands/sdd-run-ticket.md`, § Étape 1** — une ligne `steps` dans la
   table « Champs lus du JSON » : les fichiers d'étape de ce cycle, chemins
   relatifs à `$HOME/.claude`, contrôlés aux Étapes 4.5, 5.7 et 6.4.5 et comptés
   à l'Étape 7.
3. **Pointeurs des Étapes 4.5, 5.7 et 6.4.5** — la phrase de contrôle de D3.
   Leur condition actuelle n'est pas réécrite. Le pointeur de l'Étape 6.6.5
   n'est pas touché (D2).
4. **`commands/sdd-run-ticket.md`, § Étape 7** — la ligne `Étapes lues` dans le
   bloc de confirmation, et une phrase de prose qui en dit la règle (D3).
5. **`commands/mature.md`, § Étape 1** — la table des champs « pièges »
   (« Trois champs du JSON sont des **pièges** pour `/mature` », constat :
   `grep -n "sont des \*\*pièges\*\*" commands/mature.md`) gagne une ligne
   `steps` : dérivé du `review` défauté, il en hérite le défaut, et n'a de sens
   que pour `/sdd-run-ticket`. Le compte de l'intitulé passe à quatre.
6. **`PLAFOND_SKILL`** (`__tests__/skill-size-ceiling-coherence.test.js`) —
   à la maturation, 108246, égal à la taille du skill : marge nulle (constat :
   `grep -n "PLAFOND_SKILL = " __tests__/skill-size-ceiling-coherence.test.js` ;
   `wc -c commands/sdd-run-ticket.md`). Les gestes 2 à 4 ajoutent du texte :
   après rédaction définitive, le plafond est **rehaussé à la taille mesurée**,
   avec son entrée de commentaire datée (convention du fichier). Mesure par
   `npx vitest run skill-size-ceiling`, jamais estimée par delta. Le plafond de
   taille de `commands/mature.md`, s'il en a un dans ce fichier (constat :
   `grep -n "mature.md" __tests__/skill-size-ceiling-coherence.test.js`), suit
   la même règle.
7. **Tests** — § Tests.

## Hors-scope

- **Sortir d'autres passages du skill** (§ Problème : Étape 1.1, part
  cross-repo de 1.2, passages `deep` de 6.3 et 6.6) — écarté au choix du
  périmètre : ces passages sont entrelacés avec les blocs `APPEL:` qui restent
  dans le tronc, pour un gain de l'ordre de 1 à 2 Ko.
- **Faire de `steps` le critère partout** (forme A′, écartée à l'arbitrage) :
  la table de l'Étape 1.2, l'Étape 6.3, l'aiguillage de 6.4 et les titres
  « (CROSS-REPO uniquement) » / « (dosage `deep` uniquement) » gardent leur
  critère actuel.
- **Mesure `cacheRead` avant/après** — sans objet : le ticket ne vise aucun
  gain de taille.
- **`/sdd-run-lot`** appelle aussi `resolve` et ignore `steps` :
  `commands/sdd-run-lot.md` n'est pas touché. **`/mature`** ignore `steps`
  (geste 5 le range parmi ses pièges, rien de plus). Ce que SKILL-173 fera pour
  `/mature` est son affaire : ce ticket ne lui prépare ni champ, ni signature.
- **`steps/escalades.md`** — hors de la liste (D2).
- **Bandeaux d'amendement** sur les specs livrées qui décrivent le JSON de
  `resolve` (`specs/skill-13.md` § D2) : aucun. Un champ ajouté ne rend faux
  aucun des points qu'elles listent ; précédent SKILL-150, qui a ajouté
  `source` et `ambiguous` sans bandeau (constat : `grep -n "SKILL-150"
  specs/skill-13.md` ne rend rien). La table `POINTS` de
  `__tests__/preflight-contract-bandeau-coherence.test.js` ne gagne aucune
  entrée.

## Tests

**`__tests__/sdd-preflight-coherence.test.js`** (sujet : `preflight.mjs`) — un
`describe` neuf `stepsFor({ mode, review })` :

- **S1** — `same-repo` + `light` → `[]`.
- **S2** — `same-repo` + `none` → `[]`.
- **S3** — `same-repo` + `deep` → `['steps/review-deep.md']`.
- **S4** — `cross-repo` + `light` → `['steps/cross-repo.md']`.
- **S5** — `cross-repo` + `none` → `['steps/cross-repo.md']`.
- **S6** — `cross-repo` + `deep` → `['steps/cross-repo.md',
  'steps/review-deep.md']`, ordre compris.
- **S7** — `main(['resolve', …])` sur une fixture same-repo dont le frontmatter
  porte `review: deep` : le JSON porte `steps` égal à
  `['steps/review-deep.md']`.
- **S8** — `main(['resolve', …])` sur une fixture sans `review` : `steps` vaut
  `[]` et c'est un tableau (`Array.isArray`), jamais absent ni `null`.
- **S9** — `review` hors vocabulaire (`'Deep'`, `'"deep"'`) → `[]`, sans
  exception levée.

**`__tests__/commands-shape-coherence.test.js`**, `describe` O1 (il porte déjà
`stepsMarkdownFiles()` et `SECTIONS_DEPLACEES`) — référencement :

- **R1** — chaque chemin que rend `stepsFor` sur le produit
  {`same-repo`, `cross-repo`} × {`none`, `light`, `deep`} existe sous la racine
  du dépôt, et est nommé par le pointeur d'au moins une entrée de
  `SECTIONS_DEPLACEES`.
- **R2** — l'union de ces chemins et de la liste d'exceptions (D2, aujourd'hui
  `steps/escalades.md` seul) est **égale** à l'ensemble que rend
  `stepsMarkdownFiles()`. Un `steps/*.md` neuf, ni émis ni déclaré exception,
  rougit ; un chemin émis sans fichier aussi.
- **R3** — les pointeurs des Étapes 4.5, 5.7 et 6.4.5 matchent
  `` /`steps`/ `` (le nom du champ entre backticks, que `` `steps/cross-repo.md` ``
  ne satisfait pas) **et** le mot `anomalie` (D3) ; le pointeur de l'Étape
  6.6.5 ne matche pas `` /`steps`/ `` (D2). Constat à rejouer par
  l'implémenteur : R3 est rouge sur le skill d'avant le geste 3.
- **R4** — la table « Champs lus du JSON » de l'Étape 1 porte une ligne dont la
  première cellule est `` `steps` ``.
- **R5** — le bloc de confirmation de l'Étape 7 porte une ligne
  `Étapes lues :`.

**`__tests__/mature-skill-coherence.test.js`** (sujet : `commands/mature.md`) —
**M1** : la table des champs « pièges » de l'Étape 1 porte une ligne dont la
première cellule est `` `steps` ``.

Mutations-témoins, rejouées par l'implémenteur : retirer la branche
`cross-repo` de `stepsFor` → S4, S5, S6 et R2 rouges ; comparer `review` en
insensible à la casse → S9 rouge ; retirer la phrase de contrôle du pointeur
5.7 → R3 rouge ; retirer la ligne `Étapes lues` → R5 rouge.

Non-régression : les gardes O1 existantes restent vertes **sans retouche de
leur table** — cible nommée, `conditionRe` (`/cross-repo/i` pour 4.5 et 5.7,
`` /`deep`/ `` pour 6.4.5, qui restent la condition de lecture, D3),
`POINTEUR_MAX_LIGNES` (20 lignes non vides ; 12 à 14 à la maturation pour les
trois pointeurs touchés), `ancreCorps`, et les gardes du même `describe` qui
contraignent ces pointeurs : cohabitation du pointeur 6.4.5 avec le bloc
`<!-- APPEL:aggregator -->`, prescription du chemin `light` (`R = U`,
`<FINDINGS_BRUTS>`, « Étape 6.5 »), et « même fichier / déjà lu » du pointeur
5.7. `PLAFOND_SKILL` (et, s'il y en a un, le plafond de `commands/mature.md`)
est le seul nombre de test modifié (geste 6).

## Vérification

Dans le worktree d'implémentation de `claude-config` :

1. `npm install` — préalable explicite dans ce dépôt (`CLAUDE.md` global,
   § « Environnement de test ») ; constat :
   `node -e "console.log(require.resolve('vitest/package.json'))"`.
2. `npx vitest run sdd-preflight commands-shape mature-skill skill-size-ceiling`
   — vert.
3. `npm test` — suite complète verte.
4. Contrôle manuel du champ, depuis le worktree, sur la spec du worktree :

   ```bash
   WT="$(git rev-parse --show-toplevel)"
   node tools/sdd/preflight.mjs resolve --ticket SKILL-171 --session-root "$WT" --repo "$WT"
   node tools/sdd/preflight.mjs resolve --ticket SKILL-171 --session-root "$HOME/backlog-cli" --repo "$WT"
   ```

   Premier appel : `"mode": "same-repo"`, et `steps` vaut `[]` si le `review`
   émis n'est pas `deep`, `["steps/review-deep.md"]` s'il l'est. Second appel
   (`$HOME/backlog-cli` : un autre dépôt git ; à défaut, tout autre dépôt git
   hors de `claude-config`) : `"mode": "cross-repo"`, et `steps` commence par
   `"steps/cross-repo.md"`, suivi de `"steps/review-deep.md"` si le `review`
   émis est `deep`.

## Challenge

Cas 2 — deux challengers vierges (archi, sceptique), 2026-10-15. Objections
fusionnées sous une numérotation unique.

1. **Une seule source de critère, et rien ne constate la lecture** (archi,
   sceptique) — D3 ne faisait de `steps` le critère que dans trois pointeurs,
   la même frontière restant tranchée ailleurs (1.2, 6.3, 6.4, titres) ; et
   aucune lecture n'était constatée. **Révisée — tranchée par l'utilisateur**
   (forme B) : `steps` contre-vérifie (STOP sur écart), le critère reste
   unique et inchangé, et l'Étape 7 compte les fichiers lus. D3, gestes 3 et 4,
   R3, R5.
2. **`steps` hérite du défaut de `review`, piège pour `/mature`** — **révisée,
   préco non contestée** : geste 5, M1 ; Hors-scope corrigé.
3. **« SKILL-173 réutilise le mécanisme » sans point d'extension** —
   **révisée, préco non contestée** : la phrase est retirée ; `steps` est la
   liste du cycle `/sdd-run-ticket`, et ce ticket ne prépare rien pour SKILL-173.
4. **R2 « seule exception » contraint les fichiers futurs de `steps/`** —
   **révisée, préco non contestée** : liste d'exceptions déclarées (D2) ; la
   contrainte de déclaration explicite est voulue.
5. **Commentaires de `preflight.mjs` rendus faux** — **révisée, préco non
   contestée** : le commentaire de `mainResolve` est nommé au geste 1 ;
   l'en-tête SKILL-14, qui parle de son propre ajout, reste vrai.
6. **Base des chemins de `steps` différente de `specPath`** — **révisée, préco
   non contestée** : D1, geste 1 et geste 2 la nomment.
7. **Motif de R3 non fixé, inopérant sur l'état actuel** — **révisée, préco
   non contestée** : `` /`steps`/ `` et `anomalie`, rouge constaté avant geste.
8. **`review` hors vocabulaire non spécifié** — **révisée, préco non
   contestée** : D1, S9 ; un écart résiduel est attrapé par D3.
9. **Vérification 4 : `review` prédit, dépôt non nommé, lecture sur `main`** —
   **révisée, préco non contestée** : `--repo` sur le worktree, dépôt nommé,
   résultat attendu conditionné au `review` émis.
10. **§ Décision non barrée** — **révisée, préco non contestée** : points
    caducs barrés et nommés.
11. **Gardes O1 omises de la non-régression** — **révisée, préco non
    contestée** : nommées au § Tests.
12. **D4 « aucun autre site ne recalcule » sans test** — **défendue, préco non
    contestée** : sous la forme B, la prose ne calcule pas de liste ; elle
    énonce une condition que R3 et le STOP de D3 confrontent à l'outil.
13. **Commentaire de `conditionRe` rendu faux par D3** — **défendue, préco non
    contestée** : sous la forme B, `conditionRe` reste la condition de lecture,
    son commentaire reste vrai.
