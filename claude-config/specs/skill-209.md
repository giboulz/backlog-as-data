---
id: SKILL-209
title: regles.mjs lit aussi les principes écrits en titres ### P<n> (format de /refonte-ecran)
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-31
---

# SKILL-209

## Symptôme

Constaté le 2026-10-30 sur personal-hub (`/axes-site`, fondations). `.claude/rules/filiere.md`,
écrite par `/refonte-ecran`, définit P5 à P22 en titres `### P5 — …`. Sur ce dépôt :

- `inventaire` ne rend **aucun** principe pour `filiere.md` (ses numéros n'apparaissent qu'en
  « citations ») ;
- `prochain` rendait **1** alors que P22 était pris (constat par
  `grep -rhoE "^#{2,4} P[0-9]+ —" .claude/rules .claude/worktrees/*/.claude/rules` et sur `main`) ;
- `verifier` liste P1–P22 en « trous » et ne peut détecter aucun doublon avec eux.

La numérotation des nouveaux principes a dû partir de P23 à la main, avec l'accord de
l'utilisateur ; le registre `docs/revues/site-2026-10-30/decisions.md` de personal-hub le
documente.

⚠️ **Relu à la maturation (2026-10-31)** : la troisième puce est **incompatible** avec la
deuxième dans le code tel quel. Sans aucune définition reconnue, `numerosEnService` est vide,
le maximum vaut 0 et `calculerInformations` ne rend **aucun** trou (`regles.mjs`,
`calculerInformations`). Les trous P1–P22 supposent qu'une autre copie lue définissait un
numéro ≥ 22 sous la forme liste, ce qui contredit `prochain` = 1. La puce est gardée telle que
le ticket l'a relevée ; elle n'est pas rejouable ici (personal-hub n'a pas de copie locale
joignable depuis cette maturation : `C:/Users/gibou/personal-hub` n'existe pas).

## Cause racine

Deux skills frères n'écrivent pas le même format : `tools/axes-site/regles.mjs` ne reconnaît une
définition que sous la forme d'un élément de liste `**P<n> — `, alors que `/refonte-ecran` (ses
règles d'écran) écrit des titres `### P<n> — titre`. À confirmer à la maturation : le format
exact prescrit par `commands/refonte-ecran.md` et ses gabarits.

**Confirmé à la maturation (2026-10-31)** — la cause est double :

1. **Le lecteur n'a qu'une forme.** `RE_DEFINITION` (`tools/axes-site/regles.mjs`, § « Lecture
   d'un fichier de règle ») n'accepte qu'un élément de liste dont le texte commence par
   `**P<n> — `. Un titre `### P5 — …` n'y répond pas : sa ligne ne produit qu'une **citation**
   de `P5`. Conséquences : `calculerProchain` ne voit pas ces numéros (seul, `prochain` rend
   `1`) ; `trouverDoublons` ne les compare à rien ; `calculerInformations` ne les compte pas en
   service — ils deviennent des trous dès qu'une autre définition reconnue porte un numéro plus
   grand. Constat : `grep -n "RE_DEFINITION" tools/axes-site/regles.mjs`.
2. **Les écrivains n'ont aucune forme prescrite pour l'écran et la famille.** Le format de
   définition n'est écrit qu'en un endroit, `commands/axes-site.md`, § Les mouvements,
   « Les formats ». Deux écrivains n'y renvoient pas :
   - `commands/refonte-ecran.md`, § Phase 5 : la puce **règle** de l'écran dit « les principes
     numérotés » sans forme ; les puces **Écran** et **Famille** n'en donnent pas non plus ;
     seul le **candidat site** a la sienne (`**P<n> — Titre.** (candidat site)`). Ses gabarits
     (`steps/refonte-ecran-gabarits.md`) ne portent que la citation `Principe : P<n>` du
     registre ;
   - `commands/axes-site.md`, § Fondations — phase 5 : il prescrit `**P<n> — titre**` pour la
     règle du **site** seulement, et écrit les règles de **famille** « avec leurs principes
     propres » sans forme.

   Constat :
   `grep -nE "P<n> —|principes numérotés|principes propres" commands/refonte-ecran.md commands/axes-site.md steps/refonte-ecran-gabarits.md`.
   On ne sait pas lequel des deux skills a écrit le `filiere.md` du symptôme : les deux portes
   sont fermées.

## Correction attendue

1. **`regles.mjs` lit une seconde forme de définition** : un titre Markdown de niveau **2 à 4**
   (`##`, `###`, `####`) dont le texte commence par `P<n> — ` ou `**P<n> — `. Le titre du
   principe est le reste de la ligne après `— `, `**` fermant retiré comme pour la forme liste
   (jusqu'au premier `**`, sinon le reste de la ligne), puis une **séquence de fermeture ATX**
   finale (`###` précédé d'un blanc) retirée. Une définition en titre est une **définition à
   part entière** : comptée par `prochain`, par les trous, par les doublons (forme liste et
   forme titre comparées entre elles, `comparerTitres` inchangée), masquée des citations de sa
   propre ligne, ignorée dans un bloc de code — exactement comme la forme liste. Un titre de
   niveau 1 (`#`, titre du fichier) ou 5–6 n'est **pas** une définition. Seul le tiret
   cadratin `—` compte, comme pour la forme liste.
2. **Le format s'écrit en un seul endroit, et les deux écrivains y renvoient.**
   `commands/axes-site.md`, § Les mouvements, « Les formats », nomme les deux formes lues et la
   règle d'écriture : **un nouveau principe s'écrit dans la forme que son fichier emploie
   déjà** — en titre si les définitions du fichier sont en titres, en élément de liste sinon
   (fichier neuf compris). Les règles déjà écrites ne sont pas réécrites (même régime que les
   « formes libres déjà présentes »). `/refonte-ecran` (§ Phase 5) et `/axes-site`
   (§ Fondations — phase 5, règles de famille) écrivent leurs principes **au format de
   définition de `/axes-site`** (§ Les mouvements, « Les formats »), cités et non recopiés.
3. **Une définition en titre est une section.** Pour les mouvements de `/axes-site`
   (fusionner, retirer, déplacer, scinder), la définition en titre couvre le titre **et son
   corps**, jusqu'au titre suivant de niveau égal ou supérieur : c'est cette section entière que
   la pierre tombale ou le renvoi remplace, ou qui part dans l'autre règle.

## Portée

Dépôt `claude-config` (`$HOME/.claude`). Grep de maturation, porteurs du nom « format de
définition » / `RE_DEFINITION` / `**P<n> — ` :
`grep -rnE "RE_DEFINITION|\*\*P<n> — |élément de liste" tools commands steps __tests__ docs` —
aucun ticket `todo`/`wip` ne cite `regles.mjs`, `refonte-ecran.md` ni `axes-site.md`
(constat : `grep -lE "regles\.mjs|refonte-ecran\.md|axes-site\.md" specs/*.md` puis le
`status:` de chacun). SKILL-210, du même lot, touche d'autres sections de `refonte-ecran.md` et
`axes-site.md`, et ajoute des cas aux mêmes fichiers de test.

1. `tools/axes-site/regles.mjs`
   - la reconnaissance de la forme titre (point 1 de § Correction attendue), dans `lireRegle`,
     traitée comme la forme liste (titre, ligne, masquage des citations de la ligne) ;
     l'implémenteur choisit entre élargir `RE_DEFINITION` et une seconde expression ;
   - le docblock de tête, § « Formats lus (D2) » : la ligne `définition` nomme les deux formes.
2. `commands/axes-site.md`
   - § Les mouvements, « Les formats » : la puce de la définition nomme les deux formes — elle
     contient la sous-chaîne `` `**P<n> — ` `` (exigée par le test 14 existant de
     `__tests__/axes-site-coherence.test.js`) et la sous-chaîne
     `` un titre `##` à `####` dont le texte commence par `P<n> — ` `` —, puis la règle
     d'écriture (point 2) et la définition en section (point 3) ;
   - § Fondations — phase 5 : les règles de famille écrivent leurs principes au format de
     définition (§ Les mouvements, « Les formats »), par renvoi.
3. `commands/refonte-ecran.md`, § Phase 5 : la puce **règle** de l'écran (« les principes
   numérotés ») et les puces **Écran** et **Famille** renvoient au format de définition de
   `/axes-site` (§ Les mouvements, « Les formats »).

Rien d'autre ne bouge : ni les pierres tombales, ni les renvois, ni les citations, ni les verbes
et leurs drapeaux, ni `comparerTitres`, ni `ecarterHerites`.

## Hors-scope

- **Une pierre tombale ou un renvoi écrits en titre** : leurs motifs (`RE_TOMBALE`,
  `RE_RENVOI`) ne sont pas ancrés en début de ligne et lisent déjà `### **P5 → retiré** (…)`.
  ⚠️ Risque déclaré, pas constaté : personal-hub n'a pas pu être lu. Une pierre tombale écrite
  à la main en titre **sans** la forme prescrite (`### P5 — retiré`) y serait lue comme une
  définition titrée « retiré » ; `verifier` la signalerait en doublon si le numéro est défini
  ailleurs.
- **Un titre de regroupement** (`## P1 — P5 : lecture`) : aucune règle ni aucun skill ne
  prescrit cette forme ; il serait lu comme la définition de P1, et un doublon éventuel se voit
  par `verifier`.
- **Réécrire les règles de personal-hub** : régime « on ne réécrit pas » (point 2) ; le registre
  de personal-hub (P23 posé à la main) n'est pas touché.

## Tests

Fichier existant dont le sujet est `regles.mjs` : `__tests__/axes-site-regles-coherence.test.js`,
nouveau `describe('SKILL-209 — définition en titre', …)`. Fichiers de prose existants :
`__tests__/axes-site-coherence.test.js`, `__tests__/refonte-ecran-coherence.test.js`, chacun dans
un `describe('SKILL-209 — …')` (les libellés ci-dessous sont locaux à ce ticket).

`lireRegle` :
- T1 — `### P5 — Lisibilité` rend un principe `{ numero: 5, titre: 'Lisibilité', ligne }` ;
  idem pour `## P6 — …` et `#### P7 — …`.
- T2 — `### **P8 — Contraste.**` rend le titre `Contraste.` ; `### P9 — Titre sans fermeture`
  prend le reste de la ligne ; `### P10 — Rythme ###` rend `Rythme`.
- T3 — `# P1 — …` et `##### P2 — …` ne rendent **aucun** principe (ils restent citations).
- T4 — un titre `### P5 — …` dans un bloc ```` ``` ```` n'est pas lu.
- T5 — la ligne d'une définition en titre ne produit **pas** de citation de son propre numéro ;
  `### P5 — Complète P7` rend la citation de `P7` seulement.
- T6 — `### P5 - tiret court` (trait d'union) n'est pas une définition.

Fonctions pures sur des règles mixtes :
- T7 — `calculerProchain` sur un fichier liste (`P1`) + un fichier titres (`P2`, `P22`) rend `23`.
- T8 — `trouverDoublons` : `P4` en liste « A » et `P4` en titre « B » → doublon ; `P4` en titre
  « A » dans un fichier et en liste « A. » dans un autre → pas de doublon.
- T9 — `calculerInformations` : P1–P3 tous définis en titres → aucun trou ; P1 en liste et P3 en
  titre → le seul trou est P2.

CLI, dans un dépôt git temporaire (même harnais que les cas 6 à 10 existants) :
- T10 — `prochain` sur un dossier de règles qui ne définit qu'en titres `### P5` … `### P22`
  (et pierres tombales de P1–P4) rend `23`.
- T11 — `inventaire` liste ces principes sous `principes` du fichier, pas sous `citations`.
- T12 — `verifier` sort en code non nul sur `P5` défini en titre dans le dossier avec un titre et
  en liste sur la branche d'intégration avec un autre titre.

Prose et docblock :
- T13 (`axes-site-coherence`) — § Les mouvements contient
  `` un titre `##` à `####` dont le texte commence par `P<n> — ` `` et garde
  `` `**P<n> — ` `` ; elle contient « dans la forme que son fichier emploie déjà ».
- T14 (`axes-site-coherence`) — § Fondations — phase 5 renvoie à « Les formats » pour les règles
  de famille.
- T15 (`refonte-ecran-coherence`) — § Phase 5 renvoie au format de définition de `/axes-site`
  (`§ Les mouvements`).
- T16 (`axes-site-regles-coherence`) — le docblock de `regles.mjs` (texte avant le premier
  `import`) nomme les deux formes : il contient `**P<n> — ` et `### P<n> — `.

Mutation-témoin (rejouée, pas seulement décrite) : **retirer la reconnaissance de la forme
titre** — l'expression ou la branche qui la porte, quelle que soit sa forme → T1, T7, T10
rougissent ; les cas existants restent verts.

## Vérification

Dans le worktree du ticket, après avoir constaté ses `node_modules`
(`node -e "console.log(require.resolve('vitest/package.json'))"`, sinon `npm install` —
`CLAUDE.md` global, § Environnement de test) :

```bash
npx vitest run axes-site-regles axes-site-coherence refonte-ecran-coherence
npm test
```

À vérifier au déploiement, par l'utilisateur, sur personal-hub :
`node "$HOME/.claude/tools/axes-site/regles.mjs" prochain --root <personal-hub> --regles .claude/rules`
rend un numéro strictement supérieur au plus grand `P<n>` défini.

## Challenge

Dosage cas 2 (archi, sceptique), 2026-10-31. Numérotation de l'arbitrage du lot.

- 3 — un nouveau principe dans un fichier déjà en titres : **révisée** (Correction attendue,
  point 2 : la forme du fichier) — préco acceptée par l'utilisateur.
- 4 — la puce « trous » contredit `prochain` = 1 : **révisée** (§ Symptôme, relecture ;
  § Cause racine, point 1) — préco non contestée.
- 5 — `/axes-site` Fondations écrit aussi des familles sans format : **révisée** (§ Cause
  racine, point 2 ; § Portée, 2) — préco non contestée.
- 6 — la phrase sans forme est dans la puce « règle » : **révisée** (§ Portée, 3) — préco non
  contestée.
- 7 — une définition en titre est une section, non déroulée pour les mouvements : **révisée**
  (Correction attendue, point 3) — préco non contestée.
- 8 — séquence de fermeture ATX : **révisée** (Correction attendue, point 1 ; T2) — préco non
  contestée.
- 9 — titre de regroupement ou pierre tombale manuscrite en titre lus comme définitions :
  **défendue** — aucune règle ni aucun skill ne prescrit ces formes, `verifier` en signale le
  doublon ; risque écrit en § Hors-scope — préco non contestée.
- 10 — « aucune règle constatée » non constatable : **révisée** (§ Hors-scope, risque déclaré)
  — préco non contestée.
- 11 — mutation-témoin liée à l'implémentation, T13 non rejouable, docblock sans test :
  **révisée** (§ Tests : mutation par comportement, sous-chaîne fixe, T16) — préco non
  contestée.
- 12 — `cd "$HOME/.claude"` testait `main` : **révisée** (§ Vérification, dans le worktree) —
  préco non contestée.
- 13 — libellés de tests en collision : **révisée** (`describe` préfixés par l'id) — préco non
  contestée.
- 21 — deux tickets du lot touchent les mêmes fichiers de test : **défendue** — `/sdd-run-lot`
  est séquentiel ; le second cycle part d'un `main` qui contient le premier — préco non
  contestée.

## Escalades (D10)

### E1 (finding 1) — le format fixe du candidat site contredit la règle « forme du fichier »
→ Traitée par SKILL-216 (2026-10-31).

- **Finding 1 du registre de revue, E1.**
- **Ce que la gate a trouvé.** `commands/refonte-ecran.md`, § Phase 5, puce **Site**
  (l. 374-375 au commit relu `d5d2567`), impose toujours au principe candidat site la forme
  `**P<n> — Titre.** (candidat site)`, écrite dans la règle de l'écran. Ce ticket pose dans
  `commands/axes-site.md`, § Les mouvements, « Les formats » (l. 174-181) deux règles qui s'y
  opposent : « un nouveau principe s'écrit dans la forme que son fichier emploie déjà », et une
  définition en titre est une section qui court « jusqu'au titre suivant de niveau égal ou
  supérieur ». Dans une règle d'écran déjà écrite en `### P5 — …` … `### P22 — …` (le cas même
  du § Symptôme), un `**P23 — X.** (candidat site)` ajouté en fin de fichier tombe dans le corps
  de la section `### P22` ; un retrait ou un déplacement de P22 par `/axes-site --relire`
  l'emporte avec elle.
- **Pourquoi l'implémenteur ne pouvait pas le corriger.** § Portée, point 3, ne vise que les
  puces **règle**, **Écran** et **Famille** de la Phase 5, et § Cause racine cite la forme du
  candidat site comme « la sienne » ; « Rien d'autre ne bouge ». Toucher la puce **Site** élargit
  la portée : c'est une décision de *quoi*.
- **Issues possibles, non tranchées.**
  1. La puce **Site** renvoie elle aussi à « Les formats » de `/axes-site` : le candidat s'écrit
     dans la forme du fichier (`### P23 — X. (candidat site)` dans un fichier en titres), le
     marqueur `(candidat site)` restant en fin de ligne. À vérifier : `regles.mjs` lit alors le
     titre `X. (candidat site)`, que `comparerTitres` distingue de `X.` au moment où le principe
     monte dans la règle du site.
  2. Garder la forme liste pour le candidat site, mais prescrire son placement hors de toute
     section en titre (par exemple dans une section `## Candidats site` dédiée).
  3. Restreindre la règle « forme du fichier » aux principes d'écran et de famille, en nommant
     l'exception du candidat site — sans traiter le rattachement à la section précédente.
- **Diagnostic de méthode** : la cause est une clause incomplète de la spec — la règle
  d'écriture ajoutée ne déroule pas son effet sur la prescription existante du candidat site,
  pourtant citée en § Cause racine. Contrôle qui aurait dû l'attraper : **2** (dérouler l'effet
  de bord du geste prescrit).
- **Arbitrage (2026-10-31, tranché par l'utilisateur)** : issue **2**. Le candidat site garde la
  forme liste `**P<n> — Titre.** (candidat site)`, déjà lue sans le marqueur dans le titre, et
  s'écrit dans une section `## Candidats site` de la règle de l'écran, quelle que soit la forme
  du fichier ; « Les formats » de `/axes-site` nomme cette exception à la règle « forme du
  fichier ». L'issue 1 est écartée : elle reposait sur un gras de fermeture que rien ne garde,
  faute duquel le titre lu porte le marqueur et la montée dans la règle du site devient un faux
  doublon. Travail porté par SKILL-216.
