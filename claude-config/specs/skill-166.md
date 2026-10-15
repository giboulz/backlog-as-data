---
id: SKILL-166
title: gate start : localiser le commit du ticket sur toute la branche, pas sur le seul sujet du HEAD
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: opus
  effort: high
  review: light
  matured: 2026-10-02
---

# SKILL-166

## Symptôme

Constaté le 2026-10-02 dans `whereismycard`, cycle `/sdd-run-ticket DECK-PAGE-24`
(mode same-repo, lancé par `/sdd-run-lot`). L'implémenteur a livré et commité
proprement sur sa branche `worktree-agent-a27a3f7e700331022` :

```
304d3918 chore(backlog): new DECK-PAGE-52, DECK-PAGE-53, DECK-PAGE-54, DECK-PAGE-55, DECK-PAGE-56
6ae0d898 feat(DECK-PAGE-24): mesures de vitesse et SEO de la page deck après la refonte
```

(moyen : `git -C <worktree> log --oneline main..HEAD`, arbre propre). L'Étape 6.1
du skill appelle `node tools/sdd/gate.mjs start --ticket DECK-PAGE-24 --mode same-repo --session-root <racine>`,
qui rend `found: false` — le skill prescrit alors un STOP : ni relecteur ni
intégration. Rejoué avec `--worktree <ce worktree>` : même `found: false`.

## Cause racine

1. **La localisation ne lit que le sujet du HEAD.** `gate.mjs start` importe
   `locateImplementer` (`tools/sdd/preflight.mjs`, `export function locateImplementer`).
   En same-repo, elle parcourt les worktrees et retient le premier dont **le sujet
   du dernier commit** (`git log -1 --pretty=%s`, `commitSubjectAt`) contient
   `(<ID>)` (`subjectMatchesTicket`). Le reste de la branche n'est jamais regardé.
2. **Le mode d'emploi de l'implémenteur fait légitimement occuper la pointe par
   un autre commit.** `prompts/impl-same.md` (§ E2, « commite-les **à part**, en
   `chore(backlog): new <nouvel-id>` ») et `prompts/impl-cross.md` (même clause)
   imposent un commit séparé pour tout ticket ouvert par l'outil. Quand la spec
   fait ouvrir des tickets **dès la première passe** (ticket de constat sur le
   modèle de DECK-VIEW-22 : un ticket par critère « à amender »), ce commit
   arrive après le `feat(<ID>)` et occupe le HEAD.
3. **Le cas est déjà connu ailleurs dans le skill, pas ici.**
   `commands/sdd-run-ticket.md` (Étape 6.6, contrôle des `corrigé`) et
   `specs/skill-125.md` (« jamais sur la pointe — un `chore(backlog): new <id>`
   licite peut l'occuper ») en tiennent compte pour la vérification des
   dispositions, pas pour la localisation. Tant que ces commits n'arrivaient
   qu'en correction (après l'Étape 6.1), l'angle mort ne coûtait rien.
4. **Aucun recours manuel en same-repo.** `--worktree` est ignoré par
   construction en same-repo (commentaire de `locateImplementer` : « `worktreePath`
   ignoré par construction »), seulement vérifié en cross-repo.

Voisin, même mécanisme : le cas du worktree **résiduel** retenu sur le seul
sujet de son HEAD (candidat PRECON-07, rendu visible par `rangeCount: 0` dans
`gate.mjs start`, sans correction de `locate` — « ce serait un changement de
contrat »).

## Correction attendue

**Arrêtée à la maturation (2026-10-02), tranchée par l'utilisateur** :

- **(a) seul.** Un worktree est retenu ssi **au moins un** sujet de sa plage
  `<ref>..HEAD` (défaut `main`) contient `(<ID>)`. `sha` reste `git rev-parse
  HEAD`, et `commitSubject` reste le sujet **du HEAD**, apparié à ce `sha` : le
  diff relu est toute la branche, comme aujourd'hui. (b) est écarté
  (§ Hors-scope).
- **Prédicat inchangé** : `subjectMatchesTicket` (sous-chaîne `(<ID>)`), ni
  resserré en `feat|fix(<ID>):`, ni élargi. Ce qui change, c'est le
  **périmètre** (HEAD → plage), pas le prédicat.
- **Deux modes.** Same-repo : le scan des worktrees applique le prédicat de
  plage. Cross-repo : le `--worktree` fourni est vérifié sur sa plage, plus sur
  son seul HEAD. `prompts/impl-cross.md` prescrit le même commit
  `chore(backlog)` séparé, donc le bug est le même.
- **Ambiguïté constatée, arbitrée par le skill.** Quand plusieurs worktrees
  satisfont le prédicat, l'outil le **constate** (nouveau champ `candidates`) et
  ne choisit pas en silence.
- **(c) rétabli comme désambiguïsation** (§ Challenge, objection 1, tranchée
  par l'utilisateur) : en same-repo, `--worktree` est accepté et **filtre** les
  candidats. L'Étape 6.1 le passe quand le premier appel rend plusieurs
  candidats. Elle ne **stoppe** que si l'ambiguïté survit, ou si le chemin
  fourni n'est pas un candidat.

Pistes relevées à l'investigation (historique, avant arbitrage) :

- **(a) — préco.** Localiser par la **branche** : retenir un worktree dont un
  commit propre (`main..HEAD`) porte `(<ID>)` dans son sujet, et garder le HEAD
  comme SHA relu (le diff relu reste toute la branche). Couvre le cas
  d'aujourd'hui sans toucher au mode d'emploi, et réduit au passage le cas
  résiduel (une branche sans commit propre n'est plus retenue).
- **(b)** Imposer au mode d'emploi l'ordre « `chore(backlog)` d'abord, `feat`
  en dernier » : consigne de plus, fragile, et ne couvre pas un E2 ouvert en
  correction.
- **(c)** Honorer `--worktree` en same-repo comme recours explicite —
  complément de (a), pas un substitut.

À constater avant d'écrire la portée : les tests de `preflight` / `gate`
figent-ils le comportement « sujet du HEAD seulement » (contrat de `locate`,
CLI conservé — D1 de SKILL-125), et quels consommateurs lisent
`commitSubject` (le sujet rendu changerait de sens si ce n'est plus celui du
HEAD).

Constats faits à la maturation (moyens cités) :

- **Ce qui fige le comportement actuel** : `__tests__/sdd-gate-coherence.test.js`,
  test **39** (« worktree localisé dont la plage est VIDE → `found: true` ET
  `rangeCount: 0` ») et test **60** (l'Étape 6.1 porte la conduite
  `rangeCount: 0` → STOP, avec le mot « résiduel »), ainsi que le test **36**
  (ensemble **exact** des douze clés de `start`). Les cas (a) à (k) de
  `locateImplementer` / `locate` dans `__tests__/sdd-preflight-coherence.test.js`
  posent tous un commit **unique** sur la branche : ils restent vrais sous (a).
  Moyen : `grep -n "rangeCount\|commitSubject\|Object.keys(j)" __tests__/sdd-gate-coherence.test.js`.
- **Lecteurs de `commitSubject`** : le JSON de `start` (`tools/sdd/gate.mjs`,
  `mainStart`), celui de `locate` (`tools/sdd/preflight.mjs`, `mainLocate`) et
  le bloc d'exemple de l'Étape 6.1 du skill. Aucun ne s'en sert pour décider.
  Moyen : `grep -rn commitSubject commands prompts steps tools`.
- **Marge de taille nulle** : `commands/sdd-run-ticket.md` mesure exactement
  `PLAFOND_SKILL` (116745 octets LF au 2026-10-02,
  `__tests__/skill-size-ceiling-coherence.test.js`). Moyen :
  `node -e "const s=require('fs').readFileSync('commands/sdd-run-ticket.md','utf8').replace(/\r\n/g,'\n');console.log(Buffer.byteLength(s))"`.
- **Effet de bord voulu** : le point 3 de `specs/skill-162.md` (ticket
  `parked`), « `locateImplementer` peut retenir un worktree refusé quand […] le
  dernier commit de `main` cite l'id », est fermé par (a). La plage du checkout
  principal sur `main` est vide, et ce checkout n'est donc plus retenu.

## Portée

1. **`tools/sdd/preflight.mjs` : un calcul de plage unique.**
   - Exporter une fonction de plage, par exemple `branchRange(worktree, ref,
     run)` → `{ range, rangeError }`. Elle lit `git -C <w> log --format=%H %s
     <ref>..HEAD` et prend un `run` injectable, sur le modèle de
     `defaultRun` de `gate.mjs`. C'est désormais le **seul** site qui calcule
     « l'ensemble légitime ».
   - `rangeOf` de `tools/sdd/gate.mjs` y **délègue**, sans changer son contrat
     de retour. La garde D7 de `__tests__/sdd-gate-coherence.test.js`
     (« `git log` n'est invoqué qu'une fois ») est re-pointée sur ce site
     unique, et non supprimée (§ Tests).
2. **`tools/sdd/preflight.mjs` — `locateImplementer`.**
   - La signature gagne `ref` (défaut `'main'`) :
     `locateImplementer({ sessionRoot, ticketId, mode, worktreePath, ref })`.
   - **Ref d'abord.** `git -C <racine> rev-parse --verify <ref>^{commit}`, sur
     `sessionRoot` en same-repo et sur `worktreePath` en cross-repo. En cas
     d'échec : `found: false`, `candidates: []`, et le retour porte
     `refError` (message git), pour que « ref absente » ne se lise jamais
     comme « rien commité ».
   - Un worktree est **candidat** ssi sa plage (fonction du point 1) se calcule
     et qu'au moins un de ses sujets satisfait `subjectMatchesTicket`
     (prédicat **inchangé**). Un worktree **isolé** dont la plage échoue alors
     que la ref résout (worktree cassé, élagué) n'est pas candidat, sans
     erreur. `commitSubjectAt` reste là pour remplir `commitSubject` (le sujet
     du HEAD).
   - **Régimes**, chacun avec son issue :
     - ref non résolue → `found: false`, `refError` non nul ;
     - aucun candidat → `found: false`, `candidates: []`. Cela couvre le
       checkout principal sur `main`, dont la plage est vide : c'est l'ancien
       cas résiduel et le point 3 de SKILL-162 ;
     - un candidat → `found: true`, et `worktree`/`sha`/`commitSubject` sont
       les siens, `candidates: [<lui>]` ;
     - **plusieurs** candidats, sans `worktreePath` → `found: true`,
       `worktree`/`sha`/`commitSubject` du premier dans l'ordre de
       `git worktree list`, et `candidates` les liste **tous** dans cet ordre,
       en `toPosixPath`. L'outil constate, le skill arbitre (D4 de
       `specs/skill-125.md`) ;
     - same-repo **avec** `worktreePath` (désambiguïsation, (c)) : les
       candidats sont **filtrés** sur ce chemin, comparé par `normalizePath`.
       Un chemin qui en fait partie → `found: true`, `candidates: [<lui>]`.
       Un chemin qui n'en fait pas partie → `found: false`, `candidates: []`.
       Une faute de recopie aboutit donc à un arrêt, jamais au mauvais arbre ;
     - cross-repo : prédicat de plage sur le `worktreePath` fourni,
       `candidates` vaut `[<lui>]` ou `[]`. L'erreur levée sans `worktreePath`
       est inchangée (cas (g)).
   - Le retour gagne **`candidates`** (tableau, jamais `null`) et **`refError`**
     (`null` hors du premier régime). `notFound()` les porte aussi.
   - L'en-tête de la fonction (« retient le PREMIER dont le sujet HEAD
     porte », « `worktreePath` est ignoré », « on vérifie que son HEAD porte »)
     et l'**en-tête du fichier** (l. 18-25 : contrat CLI de `locate`, « Même
     contrat JSON ») sont réécrits sur la plage, `candidates`, `refError` et
     `--worktree` en same-repo.
   - Le verbe CLI `locate` (`mainLocate`) émet `candidates` et `refError`, et
     transmet `--worktree` en same-repo. Il ne gagne pas de `--ref` : il passe
     la valeur par défaut.
3. **`tools/sdd/gate.mjs` — verbe `start`.**
   - `mainStart` passe `ref: args.ref` et `worktreePath: args.worktree`, ce
     dernier **aussi en same-repo** désormais, à `locateImplementer`. La
     plage qui décide `found` est celle que mesure `rangeCount`, par la
     **même** fonction et contre la **même** ref.
   - Le JSON gagne **`candidates`** : `loc.candidates` recopié, `[]` quand
     `found: false`. C'est un constat fait et vide, pas un `null`. Total :
     **treize** clés.
   - Quand `found: false` vient d'un `refError`, celui-ci sort dans
     **`rangeError`**. Aucune clé de plus : c'est le même constat impossible,
     la plage contre `ref`.
   - Le commentaire de `rangeCount` (« ⛔ Ce ticket ne corrige PAS `locate` »)
     est réécrit. `rangeCount` reste un constat **défensif** : sous (a),
     `found: true` implique `rangeCount ≥ 1`, sauf si deux constats non
     atomiques ont vu des états différents.
   - L'en-tête du fichier (« Le contrat de `preflight.mjs` […] reste intact »)
     est amendé : SKILL-166 l'a étendu.
4. **`commands/sdd-run-ticket.md` — Étape 6.1.**
   - Le bloc JSON d'exemple gagne `"candidates": [...]`. Le paragraphe
     cross-repo sur `--worktree` dit qu'il sert aussi, en same-repo, à
     désambiguïser.
   - La puce **`found: false`** nomme ses causes : rien de commité, worktree
     disparu, commit du ticket **déjà sur `main`** (vestige d'un cycle
     livré). Si **`rangeError` est non nul**, la cause est la ref, pas
     l'implémenteur, et le message le dit.
   - **Conduite neuve**, lue **avant** `worktree`/`sha` : `found: true` mais
     `candidates` en compte **plus d'un** → rejouer **une fois** `start` avec
     `--worktree "<chemin du worktree de l'implémenteur, tel que la
     notification du harnais le nomme>"`. Puis :
     - `found: true` avec un seul candidat → suite nominale ;
     - tout autre résultat → **stopper**, en nommant les candidats du premier
       appel, sans spawner de relecteur. Pour débloquer, retirer le résidu
       (`/worktree-clean`).
   - La puce `rangeCount: 0` est **repliée** en une ligne défensive :
     `found: true` avec `rangeCount: 0` ou `rangeError` non nul → stopper, la
     plage n'est pas celle qui a localisé. Le motif « que la localisation
     retient sur le seul sujet de son `HEAD` » disparaît, parce qu'il devient
     faux.
   - **Budget de taille** : à budget constant si possible (le repli de la
     puce `rangeCount` libère de la place). Sinon, rehausser `PLAFOND_SKILL`
     du delta **mesuré**, dans le même commit, avec le commentaire daté que
     `__tests__/skill-size-ceiling-coherence.test.js` exige pour tout
     franchissement voulu, en citant `specs/skill-166.md`.
5. **`tools/sdd/points-d-arret.json`** — **chaque** ligne neuve ou réécrite de
   l'Étape 6.1 qu'attrape le filet de `__tests__/points-d-arret-coherence.test.js`
   reçoit son entrée (`anomalie` ou `mention`), avec une locution **unique**
   dans la section. Les entrées `found: false` et `rangeCount: 0`
   existantes voient leur locution et leur motif mis à jour.
6. **Bandeaux d'amendement gardés** (`⚠️ **Amendée par [[SKILL-166]]**`,
   helper `__tests__/helpers/bandeau-amendement.js`). Chacun est posé adjacent
   au point rendu faux, et chacun est une entrée de la table `POINTS` de
   `__tests__/preflight-contract-bandeau-coherence.test.js`, qui est le
   mécanisme de ce dépôt pour les amendements du contrat de `preflight.mjs` :
   - `specs/skill-14.md` § D2 (contrat de `locate`, « sujet du HEAD ») ;
   - `specs/skill-14.md` § D3 (`→ { found, worktree, sha, commitSubject }`,
     cas « dont le HEAD porte ») ;
   - `specs/skill-125.md` § D1 (« le CONTRAT de `preflight.mjs` intact »,
     « `POINTS` ne gagne aucune entrée ») ;
   - `specs/skill-125.md` § D3 (liste **fermée** des douze clés de `start`) ;
   - `specs/skill-125.md` § D6 (conduite `rangeCount: 0` motivée par le
     résiduel) ;
   - `specs/skill-125.md` § Hors-scope : la puce « Le défaut de `locate` […]
     ne corrige pas `locate` » et la puce « contrat de `preflight.mjs` — ni
     signature changée, ni champ JSON touché ».
7. **`specs/skill-162.md`** (parked), point 3 de son arbitrage : une ligne
   « → Fermé par SKILL-166 (localisation par la plage `main..HEAD`). » ajoutée
   à la fin de la puce, sans réécrire le reste.

## Hors-scope

- **(b)**, imposer au mode d'emploi l'ordre des commits : écarté par
  l'utilisateur. `prompts/impl-same.md` et `prompts/impl-cross.md` ne sont
  **pas** touchés.
- **Resserrer le prédicat** en `feat|fix(<ID>):` : écarté par l'utilisateur.
  Conséquence assumée (§ Challenge, objection 2) : un sujet d'une autre branche
  en vol qui cite `(<ID>)` en fait un candidat. Le faux arrêt qui en résulte
  est levé par le rejeu `--worktree` (§ Portée 4).
- **Un champ « commit qui a justifié la localisation »** : non ajouté
  (§ Challenge, objection 11).
- **Le candidat mémoire**
  `memory/candidates/candidate-locate-designe-un-worktree-residuel.md` : non
  touché, c'est l'affaire de `/reflect`.
- **`/sdd-run-lot`** : aucune modification. Le nouvel arrêt est une anomalie de
  `/sdd-run-ticket`, et la passe en hérite.

## Tests

Fichiers existants, nommés d'après leur sujet. Aucun fichier neuf.

`__tests__/sdd-preflight-coherence.test.js`, describe `locateImplementer` :

- **(l)** same-repo : branche `feat(FOO-01): …` **puis**
  `chore(backlog): new FOO-02`, donc le HEAD ne porte pas l'id →
  `found: true`, `sha` = HEAD (40 car.), `commitSubject` =
  `chore(backlog): new FOO-02`, `candidates` de longueur 1. C'est le symptôme
  de DECK-PAGE-24, rouge avant correction.
- **(m)** same-repo, résiduel : HEAD du checkout principal sur `main` =
  `feat(FOO-01): …`, aucun autre worktree ne porte l'id → `found: false`,
  `candidates: []`, `refError: null`. Rouge avant correction.
- **(n)** same-repo, ambiguïté : deux worktrees, chacun avec un commit propre
  portant `(FOO-01)` → `found: true`, `candidates` de longueur 2, et
  `worktree` = `candidates[0]`. L'ordre attendu est **dérivé dans le test**
  de `git worktree list --porcelain`, jamais codé en dur.
- **(o)** cross-repo : branche `feat(FOO-01)` puis `chore(backlog)` →
  `found: true`, `candidates` = `[ce worktree]`. Rouge avant correction.
- **(p)** ref non résolue (`ref: 'nosuchref'`), alors qu'un worktree porte le
  commit → `found: false`, `refError` non nul, aucune exception.
- **(q)** same-repo, désambiguïsation : la fixture de (n), avec
  `worktreePath` = le second candidat → `found: true`,
  `candidates` = `[lui]`, `worktree` = lui.
- **(r)** same-repo, `worktreePath` qui n'est pas candidat (worktree d'un
  autre ticket) → `found: false`, `candidates: []`.
- **(s)** fonction de plage du § Portée 1 : plage nominale (SHA de 40
  caractères + sujet), plage vide `[]`, ref absente → `range: null` et
  `rangeError` non nul. `run` injecté pour le cas « git en échec ».
- (a) à (k) : inchangés et verts. (a)/(c)/(d)/(e) gagnent l'assertion
  `candidates` de longueur 1, et (b)/(f) l'assertion `candidates: []`.
- verbe `locate` : le cas CLI same-repo existant gagne la présence de
  `candidates` et `refError: null`. Un cas CLI **neuf** couvre `--worktree`
  transmis en same-repo (fixture de (q)).

`__tests__/sdd-gate-coherence.test.js` :

- **36** : l'ensemble exact passe à **treize** clés (`candidates` ajouté).
  Assertion `candidates` de longueur 1.
- **35** : `found: false` → `candidates` vaut `[]`. Assertion séparée, `[]`
  n'est pas `null` : le champ ne rejoint pas la boucle des champs `null`.
- **39** est **invalidé** et réécrit : même fixture (commit `feat(GATE-01)`
  sur `main`, plage vide) → `found: false`, `candidates: []`. Le commentaire
  de mutation-témoin est réécrit.
- **neuf** : `start` sur une branche `feat(GATE-01)` puis
  `chore(backlog): new GATE-02` → `found: true`, `rangeCount: 2`,
  `commitSubject` = le sujet du `chore`.
- **neuf** : `start` sur deux worktrees candidats → `candidates` de longueur
  2, égal à la liste de `locateImplementer`. Mutation-témoin : émettre
  `[loc.worktree]` au lieu de `loc.candidates`, et le test rougit.
- **neuf** : `start --worktree <second candidat>` en same-repo →
  `found: true`, `candidates` de longueur 1.
- **neuf** : `start --ref nosuchref` → `found: false`, `rangeError` non nul,
  et code 0 (constat impossible, pas une panne).
- **neuf** : `start --ref <autre>` → la localisation utilise cette ref.
  Mutation-témoin : ne pas passer `ref` à `locateImplementer`, et le test
  rougit.
- **D7** (« `git log` n'est invoqué qu'une fois ») : re-pointé sur le site
  unique du § Portée 1. Une occurrence dans `preflight.mjs`, zéro dans
  `gate.mjs` hors délégation.
- **60** : ajusté à la puce repliée `rangeCount: 0` / `rangeError`. Un test
  **neuf** voisin vérifie que l'Étape 6.1 porte la conduite « `candidates` plus
  d'un → rejouer avec `--worktree`, sinon stopper » et la mention de la ref
  dans la puce `found: false`.
- Toutes les autres assertions restent vertes : `integrity`, `dispositions`,
  et les tests 37, 38, 40 et suivants.

`__tests__/preflight-contract-bandeau-coherence.test.js` : la table `POINTS`
gagne une entrée par bandeau du § Portée 6 (`id: 'SKILL-166'`,
`specRenvoi: 'specs/skill-166.md'`).

`__tests__/points-d-arret-coherence.test.js` et
`__tests__/skill-size-ceiling-coherence.test.js` : assertions inchangées et
vertes. Seules la donnée du registre et, le cas échéant, la constante
`PLAFOND_SKILL` changent.

## Vérification

Depuis le worktree du ticket, `npm install` préalable (CLAUDE.md global,
worktrees `claude-config`) :

```bash
npx vitest run __tests__/sdd-preflight-coherence.test.js __tests__/sdd-gate-coherence.test.js __tests__/preflight-contract-bandeau-coherence.test.js __tests__/points-d-arret-coherence.test.js __tests__/skill-size-ceiling-coherence.test.js
npm test
```

Rejeu du symptôme sur un dépôt jetable, jamais sur un dépôt réel. Le chemin
`D` est un dossier temporaire neuf ; `-c` fournit une identité absente de
certains postes, et `-b main` neutralise `init.defaultBranch` :

```bash
git init -b main "D/repo"
git -C "D/repo" -c user.name=t -c user.email=t@t commit --allow-empty -m init
git -C "D/repo" worktree add "D/wt" -b claude/foo-01
git -C "D/wt" -c user.name=t -c user.email=t@t commit --allow-empty -m "feat(FOO-01): x"
git -C "D/wt" -c user.name=t -c user.email=t@t commit --allow-empty -m "chore(backlog): new FOO-02"
node tools/sdd/gate.mjs start --ticket FOO-01 --mode same-repo --session-root "D/repo"
```

Attendu : `found: true`, `candidates` de longueur 1, `rangeCount: 2`. Avant
correction : `found: false`.

## Challenge

Dosage : cas 2 (lot de 1, changement de contrat JSON), deux challengers
vierges, archi et sceptique, le 2026-10-02. Objections fusionnées et
numérotées.

| # | Objection | Issue | Décidée par |
|---|---|---|---|
| 1 | Le STOP `candidates > 1` n'a aucune issue. La relance d'un cycle avorté (ancien worktree avec son `feat(<ID>)` + le nouvel implémenteur) en est le cas nominal, donc arrêt à chaque relance. Le motif d'exclusion de (c) était faux | **Révisée** : (c) rétabli comme désambiguïsation, l'Étape 6.1 rejoue `start --worktree` avec le chemin de la notification du harnais, l'outil filtre les candidats (option B) | tranchée par l'utilisateur |
| 2 | Le prédicat inchangé, élargi à la plage, fait candidat un sujet d'une autre branche en vol qui cite `(<ID>)` | **Défendue** : prédicat conservé, faux arrêt rare levé par le rejeu `--worktree` | préco non contestée |
| 3 | Une ref absente devient `found: false` muet, et le skill accuse « rien commité » | **Révisée** : ref vérifiée d'abord, `refError` → `rangeError`, puce `found: false` qui le nomme, test (p) réécrit | préco non contestée |
| 4 | Second calcul de `<ref>..HEAD` à côté de `rangeOf`, ce qui contourne D7 | **Révisée** : calcul unique exporté par `preflight.mjs`, `rangeOf` y délègue, D7 re-pointé | préco non contestée |
| 5 | Changement de contrat de `preflight.mjs` sans le mécanisme gardé (`POINTS` + bandeau « Amendée par ») | **Révisée** : § Portée 6, entrées `POINTS` | préco non contestée |
| 6 | Bandeaux incomplets (skill-14 § D3, skill-125 § D1/D3/D6, puce « contrat intact ») | **Révisée** : liste complétée | préco non contestée |
| 7 | En-tête du fichier `preflight.mjs` (contrat de `locate`) non visé | **Révisée** | préco non contestée |
| 8 | La puce `found: false` de l'Étape 6.1 et son motif au registre ignorent les nouvelles causes | **Révisée** | préco non contestée |
| 9 | Registre : chaque ligne attrapée par le filet doit avoir son entrée, avec une locution unique | **Révisée** : § Portée 5 | préco non contestée |
| 10 | Puce `rangeCount: 0` quasi morte, dans un fichier à marge nulle | **Révisée** : repliée en une ligne défensive avec `rangeError` | préco non contestée |
| 11 | `commitSubject` ne montre plus quel commit a justifié la localisation | **Défendue** : aucun lecteur ne décide sur ce champ, le relecteur lit toute la plage, une clé d'affichage alourdirait le contrat | préco non contestée |
| 12 | Point 3 de SKILL-162 laissé ouvert : report déguisé | **Révisée** : § Portée 7 | préco non contestée |
| 13 | `candidates` à 2 éléments jamais testé via `start` | **Révisée** : test neuf avec mutation-témoin | préco non contestée |
| 14 | Ordre du test (n) codé en dur, donc fragile | **Révisée** : ordre dérivé de `git worktree list` | préco non contestée |
| 15 | (d) et (f) sans assertion sur `candidates` | **Révisée** | préco non contestée |
| 16 | Rejeu non reproductible (`init.defaultBranch`, identité git) | **Révisée** : `git init -b main`, `-c user.*` | préco non contestée |
