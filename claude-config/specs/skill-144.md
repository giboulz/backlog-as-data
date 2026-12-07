---
id: SKILL-144
title: suivi : absorption incrémentale des tickets nés depuis le dernier point (patch de plan)
type: ticket
status: shipped
priority: should
blockedBy: SKILL-143
exec:
  model: opus
  effort: medium
  review: light
  matured: 2026-09-24
---

# SKILL-144

## Problème

Les conversations d'implémentation font naître des tickets (escalades, scissions,
suites) qui appartiennent au sujet d'un plan. `/suivi` sans argument les
**signale sans les insérer** (D10 de `specs/skill-118.md` ; `commands/suivi.md`,
§ Ce que ce skill ne fait jamais). La seule voie pour les ranger est `/suivi
--replan`, qui **refait toute l'analyse de disjonction** : réouverture de toutes
les specs du plan et redécoupage complet des vagues.

Conséquence constatée par l'utilisateur (conversation du 2026-09-24) : `--replan`
est devenu son mode **par défaut**, contre la consigne du skill (« À utiliser quand
la réalité a bougé sous le plan […] pas par routine », Étape 3bis). Il paie une
analyse complète, coûteuse et instable d'une passe à l'autre, pour un besoin local :
ranger deux ou trois tickets nés depuis le dernier point. Le même défaut est noté
côté méthode : l'arbre du plan sous-compte les tickets endogènes jusqu'au prochain
`--replan` (candidat mémoire `candidate-suivi-tickets-endogenes-traites-comme-derives.md`,
pool global `$HOME/.claude/memory/candidates/`).

## Décision

> ⚠️ **Supersédé par SKILL-262** : le cas 1 de D3 range désormais un ticket au § Portée non rédigé dans la clé `aMaturer`, sans alerte, et la seconde source de candidats de D1 devient les entrées de `aMaturer` désormais rédigées (plus l'ancienne forme `horsVagues` + alerte, convertie au premier `/suivi`). Voir specs/skill-262.md, D2 à D4.

> Amendé le 2026-09-25 — E1 (déclaration première passe) : l’état dérivé (marqueurs, `enAttente`) vient du `--rapport` ; les champs de jugement déjà écrits dans le plan (`horsVagues`, `alertes`, les `apres` des vagues) se lisent dans le fichier de plan lui-même, que le `--rapport` ne porte pas. L’interdit « jamais un recalcul » vise l’état, pas ce jugement.

**D1 — `/suivi` propose un patch pour les tickets en attente.**
Après le rendu, la mise à jour enchaîne une **Étape 3ter — Absorption**. Ses
candidats viennent du `--rapport` de `render.mjs` (SKILL-143, D6), jamais d'une
relecture de la page ni d'un recalcul :
- les tickets **`enAttente`** — nés et rattachés (automatiquement ou par
  `--signaler`), pas encore dans le plan. La liste est reportée d'un rendu à
  l'autre (SKILL-143, D2) : un patch refusé ou non répondu ne fait **pas** perdre
  le ticket, il est reproposé au `/suivi` suivant ;
- les entrées de **`horsVagues`** portant l'alerte « à maturer avant placement »
  (posée par le cas 1 de D3) dont la spec a **désormais** un § Portée rédigé.

Un ticket **déjà présent dans le plan** (dans une voie ou dans `horsVagues` sans
cette alerte) n'est jamais candidat. Sans candidat, l'Étape 3ter ne fait rien et
le mode reste celui d'aujourd'hui.

**D2 — L'analyse est locale : l'agent n'ouvre que les specs des tickets
candidats.** Pour chaque candidat, il lit **sa** spec et en tire les fichiers
qu'il touche (§ Portée). Il les compare aux `fichiers` **déjà écrits dans le
plan** pour chaque voie non ✔ (fournis par `--rapport`) — jamais en rouvrant les
specs des voies existantes : leurs `fichiers` sont précisément la trace de
l'analyse faite à l'`init` ou au `--replan`. Une voie non ✔ **sans** `fichiers`
est réputée recouvrir le candidat (prudence : sa disjonction n'est pas
démontrable) et elle est nommée dans la proposition.

**D3 — Règle de placement.** Critère unique de rédaction : **une spec a un
§ Portée rédigé** quand la section `## Portée` existe et ne contient pas le
placeholder `_(à remplir)_` — quel que soit le statut du ticket.

| # | Cas | Placement proposé |
|---|---|---|
| 1 | § Portée non rédigé | `horsVagues`, avec une entrée `alertes` « ID : à maturer avant placement » |
| 2 | les fichiers recoupent **une seule** voie non ✔ | ajouté en queue de ses `tickets` (avant un ticket existant si un `blockedBy` l'impose) ; ses fichiers unis aux `fichiers` de la voie |
| 3 | ils ne recoupent **aucune** voie non ✔ | nouvelle voie dans la **première vague non entièrement ✔** que les `blockedBy` du ticket ne contredisent pas ; sinon nouvelle vague en fin de plan, `apres` = la dernière vague |
| 4 | ils recoupent des voies de **plusieurs vagues**, toutes **ordonnées** entre elles (chacune atteignable depuis l'autre par la chaîne des `apres`) | ajouté à la voie recoupée de la vague la **plus tardive** |
| 5 | ils recoupent **deux voies d'une même vague**, ou des voies de vagues **non ordonnées** entre elles | **pas de patch** : la disjonction est cassée, c'est un redécoupage — une ligne propose `--replan`, le ticket reste en attente |

Plusieurs candidats liés par `blockedBy` vont dans la même voie, ordonnés par
`blockedBy`. Une entrée de `horsVagues` rédigée entre-temps est **retirée** de
`horsVagues` et de son alerte au moment où elle est placée.

**Nommage des voies et vagues créées** — déterministe, tiré du plan seul (le
brouillon est exclusif : SKILL-143 refuse un second brouillon, aucune allocation
concurrente) : nouvelle voie = id de la vague + `-` + la première lettre de `a` à
`z` absente des ids de voie **de tout le plan** ; nouvelle vague = `V` + (plus
grand numéro des ids de vague et de voie de forme `V<n>` + 1). Un id créé ne
coïncide ainsi avec aucun id existant, de vague ni de voie (constat de la
collision possible : `pilotage-v0.json` porte une vague `V1` et une voie `V1`).

**D4 — Le patch passe par le brouillon de SKILL-143, jamais par une réécriture.**

> ⚠️ **Supersédé par SKILL-155** : la clause « l'agent y applique des éditions
> ciblées » ci-dessous visait le brouillon lui-même — l'agent édite désormais
> une copie de travail hors du dépôt (`<copie>`), déposée par l'outil
> (`render.mjs deposer`). Voir specs/skill-155.md.

> ⚠️ **Supersédé par SKILL-163** : « Accord → `promouvoir`. Refus → `abandonner` » et « Aucun accord n'est présumé » ci-dessous — le patch est promu dès son dépôt, sans « ok » ; « pas d'accord » → `/suivi --annuler`, qui restaure le plan d'avant et remet les tickets placés en attente. Voir specs/skill-163.md, D1.

`render.mjs brouillon` **sans** `--replan-date` (une absorption n'est pas un
redécoupage : `replan` garde sa date) copie le plan ; l'agent y applique des
éditions ciblées, une par ticket placé ; `render.mjs page` rend le brouillon ; le
fil reçoit le lien et **une ligne par ticket** (`BLG-14 → V2-b, après BLG-12` ;
`ANALYTICS-13 → horsVagues, à maturer` ; `NAV-20 → pas de patch, --replan
proposé`). Accord → `promouvoir`. Refus → `abandonner` ; les tickets restent en
attente et reviendront. Aucun accord n'est présumé : sans réponse, rien n'est
promu, et le brouillon présent est traité au `/suivi` suivant par l'Étape 1
(reprendre ou abandonner).

**D5 — `--replan` reste le seul redécoupage.** Il sert quand une vague est finie,
qu'un ticket est scindé, qu'une disjonction casse (cas 5 de D3) — plus pour ranger
des tickets nés.

**D6 — Supersession partielle de D10 (SKILL-118).**

> ⚠️ **Supersédé par SKILL-163** : « inséré seulement après accord explicite » ci-dessous — un ticket nouvellement apparu est signalé, et placé par un patch promu, annulable (`/suivi --annuler`). Le reste de D6 tient. Voir specs/skill-163.md, D1.

« Un ticket nouvellement apparu […] est **signalé**, pas inséré » devient : signalé,
et **proposé en patch** ; inséré **seulement après accord explicite**. Le reste de
D10 tient : le skill ne mute jamais le backlog (aucun `new`, `mature`, `set`,
hook), et un ticket du plan disparu de `main` est toujours signalé, pas retiré.
Bandeau d'une ligne posé **en tête de la section `## Décision`** de
`specs/skill-118.md`, nommant SKILL-144 et D10 — la section elle-même n'est pas
réécrite (convention « spec livrée = compte rendu daté », `commands/mature.md`
§ Étape 5).

## Portée

Dans le dépôt `claude-config` (`$HOME/.claude`), après SKILL-143 livré :

1. **`commands/suivi.md`** :
   - tableau des trois modes : la ligne `/suivi` mentionne l'absorption ;
   - **§ Ce que ce skill ne fait jamais**, premier item : « signalé, pas inséré »
     **remplacé** par « signalé, et inséré seulement après accord (Étape 3ter) » ;
     « signalé, pas retiré » inchangé ;
   - **Étape 3** : la chaîne « Enchaîne : … » gagne l'Étape 3ter entre l'Étape 5
     et l'Étape 7 ; l'appel de rendu y passe `--rapport` ; la phrase « Il **ne
     rejoue pas l'analyse** de disjonction » reste, complétée par « il place au
     plus les tickets en attente (Étape 3ter) » ; toujours **pas d'Étape 6** dans
     cette chaîne ;
   - **Étape 3ter (neuve)** — D1 à D4, table de D3 et règle de nommage comprises,
     avec la phrase littérale « n'ouvre que les specs des tickets candidats » ;
   - **Étape 3bis** : la phrase « À utiliser quand… » cite le cas 5 de D3 comme
     déclencheur et dit que ranger des tickets nés n'en est plus un ;
   - **Étape 7** : quand l'Étape 3ter propose un patch, ses lignes (une par
     candidat) **s'ajoutent** aux deux lignes autorisées — c'est une décision à
     prendre, la catégorie même que l'Étape 7 autorise ;
   - **§ Régimes** : deux lignes neuves — « candidat dont la spec n'a pas de
     § Portée rédigé » (cas 1) et « candidat qui recoupe deux voies d'une même
     vague ou des vagues non ordonnées » (cas 5) ; la ligne « ticket nouveau
     rattachable au sujet » est réécrite pour renvoyer à l'Étape 3ter ;
   - aucun chevron hors des quatre jetons déclarés (garde S9, rappelée par
     SKILL-143) : exemples concrets.
2. **`specs/skill-118.md`** — le bandeau de D6, et rien d'autre.
3. **`__tests__/suivi-shape-coherence.test.js`** — § Tests.

Pas de code : `render.mjs` fournit (SKILL-143) `--rapport` (voies, marqueurs,
`fichiers`, `enAttente`), `brouillon` sans `--replan-date`, `page` sur brouillon,
`promouvoir` et `abandonner`. Si l'implémentation révèle qu'un élément du rapport
manque, c'est une escalade, pas un ajout silencieux.

## Hors-scope

- **Calcul automatique du recouvrement de fichiers** (globs contre globs) par
  l'outil : le placement reste un jugement de l'agent, comme l'analyse de
  disjonction initiale. À rouvrir si les placements s'avèrent instables.
- **Retrait automatique** d'un ticket du plan disparu de `main` : toujours signalé,
  pas retiré (D10 maintenu).
- **Placement des tickets « à juger »** sans `--signaler` : le périmètre reste le
  sujet (D2 de SKILL-118).
- **Toute modification de `tools/suivi/`** : le contrat dont ce ticket a besoin est
  écrit dans SKILL-143 (D6 et Portée 1 de SKILL-143), qui le livre avant.

## Tests

Tous dans `__tests__/suivi-shape-coherence.test.js` (sujet : le skill `/suivi`) ;
chaque test porte sa mutation-témoin (convention D3). **Limite assumée** : ce
ticket ne livre que de la prose prescriptive ; ces tests gardent la présence et
la cohérence des règles, pas la justesse d'un placement fait par un agent — c'est
le jeu à blanc de la § Vérification qui l'exerce.

Numérotation à la suite de SKILL-143 (qui pose S15–S18) :

- **S6, amendé** — l'assertion `signalé, pas inséré` est **remplacée** par deux
  assertions : présence de « inséré seulement après accord » **et absence** de
  « signalé, pas inséré ». `signalé, pas retiré` et l'interdiction des verbes
  mutateurs du CLI backlog dans les blocs bash sont **conservées**. Mutation :
  rétablir « signalé, pas inséré » à la place de la nouvelle phrase → rouge.
- **S7, étendu** — les deux régimes neufs s'ajoutent à la liste en dur, **en plus**
  de ceux que la liste porte après SKILL-143 (jamais un total figé ici) ; le régime
  « ticket nouveau rattachable au sujet » y est matché avec son renvoi à
  l'Étape 3ter.
- **S1, S11** — inchangés ; S11 re-vérifié : la chaîne de l'Étape 3 gagne
  l'Étape 3ter et ne contient toujours pas l'Étape 6.
- **S19 (neuf)** — l'Étape 3ter existe et porte : « n'ouvre que les specs des
  tickets candidats » (motif littéral, figé par cette spec) ; les `fichiers` du
  plan comme base de comparaison ; `render.mjs brouillon` **sans**
  `--replan-date` ; `promouvoir` après accord, `abandonner` au refus. Mutation :
  remplacer `brouillon` par « écris le plan » → rouge.
- **S20 (neuf)** — la table de placement porte les cinq cas de D3, leurs motifs
  déclarés **en dur** dans le test ; le cas 5 renvoie à `--replan` ; la règle de
  nommage des voies et vagues créées est présente. Mutation : retirer le cas 5 →
  rouge.
- **S21 (neuf)** — la chaîne de l'Étape 3 nomme l'Étape 3ter avant `(sortie)`, et
  son appel de rendu passe `--rapport`. Mutation : retirer l'Étape 3ter de la
  chaîne → rouge.
- **S22 (neuf)** — l'Étape 3bis cite le cas 5 comme déclencheur et dit que ranger
  des tickets nés n'en est plus un ; l'Étape 7 admet les lignes de patch.
  Mutation : retirer la phrase de l'Étape 3bis → rouge.
- **S23 (neuf)** — `specs/skill-118.md` porte, dans les lignes qui suivent
  `## Décision`, un bandeau citant `SKILL-144` et `D10`. Mutation : le retirer →
  rouge.
- Restent verts sans retouche, énumérés : S2, S3, S4, S5, S8, S9, S10, S12, S13,
  S14 et S15–S18 de SKILL-143. ⚠️ S17 (SKILL-143) et S6 amendé visent des phrases
  voisines de l'Étape 3bis et du § Ce que ce skill ne fait jamais : si
  l'implémentation reformule une phrase gardée par S17, c'est S17 qu'on amende en
  le disant, jamais en silence.

## Vérification

Dans le worktree du ticket :

```bash
node -e "console.log(require.resolve('vitest/package.json'))" || npm install
npx vitest run __tests__/suivi-shape-coherence.test.js
npm test
```

Mutations-témoins de S6, S19, S20, S21, S22 et S23 rejouées, rouge constaté puis
retour au vert, listées dans le rapport.

**Jeu à blanc d'une absorption**, sur une copie de plan, home temporaire, sans
écrire dans aucun dépôt hôte :

```bash
T="$(mktemp -d)"; mkdir -p "$T/plans" "$T/home"
cp "$HOME/whereismycard/.claude/suivi/menu-bandes-cast-rate.json" "$T/plans/"
node tools/suivi/render.mjs page --plan "$T/plans/menu-bandes-cast-rate.json" --main "$HOME/whereismycard" --home "$T/home" --rapport
node tools/suivi/render.mjs brouillon --plan "$T/plans/menu-bandes-cast-rate.json"
```

Puis, en suivant l'Étape 3ter telle qu'écrite : choisir dans le rapport un
ticket du dépôt absent du plan, le placer par une édition ciblée du brouillon,
rendre le brouillon (`page --plan "$T/plans/menu-bandes-cast-rate.draft.json"`),
`promouvoir`. Constater : `replan` inchangé dans le plan promu, le ticket placé
dans la voie que la table désigne, `$T/plans/*.draft.*` absents. Consigner le
déroulé dans le rapport.

## Challenge

Deux challengers vierges (lentilles archi et sceptique), 2026-09-24. Objections
regroupées ; arbitrées par l'utilisateur en bloc sur préconisation.

1. **Refus du patch ou fenêtre refermée : le ticket est perdu** (les deux) —
   **révisé** : candidats pris dans `enAttente`, reportée par SKILL-143 (D1).
2. **Recoupement avec deux voies de vagues différentes non couvert** (les deux) —
   **révisé** : cas 4 (vagues ordonnées → la plus tardive) et cas 5 (non
   ordonnées → `--replan`) (D3).
3. **Cas « à maturer » : deux critères pour la même frontière, aucun retour une
   fois maturé** (sceptique) — **révisé** : critère unique « § Portée rédigé » ;
   les entrées `horsVagues` « à maturer » redeviennent candidates (D1, D3).
4. **Aucune règle d'allocation des ids créés** (archi) — **révisé** : nommage
   déterministe, sans collision vague/voie (D3).
5. **Voie sans `fichiers` ; ticket déjà au plan** (sceptique) — **révisé** : voie
   réputée recouvrante ; ticket au plan exclu (D1, D2).
6. **`brouillon` pose `replan` : une absorption se ferait passer pour un
   redécoupage** (les deux) — **révisé** : `brouillon` sans `--replan-date`
   (SKILL-143 Portée 1) (D4).
7. **« Une ligne par ticket » contre la limite de l'Étape 7** (sceptique) —
   **révisé** : Étape 7 amendée (Portée 1, S22).
8. **Brouillon laissé sans réponse bloque la passe suivante** (archi) —
   **révisé** : `abandonner` et Étape 1 « reprendre ou abandonner » (SKILL-143),
   repris en D4.
9. **Contrat de sortie absent de SKILL-143** (archi) — **révisé** : `--rapport`
   ajouté à SKILL-143 (D6 de SKILL-143) ; Portée « pas de code » maintenue.
10. **Tests : mutation de S6 par ajout reste verte ; motif de S18 laissé à
    l'implémenteur ; Étape 3bis et renvoi du régime non gardés** (sceptique) —
    **révisé** : S6 avec assertion d'absence, motif littéral de S19, S22, S7
    étendu avec renvoi.
11. **S7 figé à « dix » alors que SKILL-143 ajoute des régimes** (sceptique) —
    **révisé** : extension relative, jamais un total.
12. **Numérotation des tests en collision avec SKILL-143** (constat à la
    révision : SKILL-143 prend S15–S18) — **révisé** : S19–S23.
13. **Aucun essai réel d'absorption** (les deux) — **révisé** : jeu à blanc en
    § Vérification.
14. **Hors-scope `tools/suivi/` : report déguisé** (les deux) — **défendu** : le
    contrat nécessaire est désormais écrit dans SKILL-143, qui le livre avant.
15. **Tests uniquement sur la prose** (archi) — **défendu** : c'est un skill ;
    limite écrite en tête du § Tests, exercée par le jeu à blanc.

## Escalades (D10)

### E1 (déclaration première passe) — le `--rapport` ne porte pas tout ce que l'Étape 3ter consomme
→ Traitée sur place (2026-09-25).

- **La contradiction** :
  - D1 (§ Décision) dit que les candidats viennent « du `--rapport` de `render.mjs` (SKILL-143, D6), jamais d'une relecture de la page ni d'un recalcul ». Or l'une des deux sources de candidats est l'ensemble des entrées de `horsVagues` qui portent l'alerte « à maturer avant placement ».
  - Les cas 3 et 4 de D3 exigent en outre de connaître les `apres` des vagues.
  - La fonction `rapport` de `tools/suivi/render.mjs` (livrée par SKILL-143) n'émet ni `horsVagues`, ni `alertes`, ni `apres`.
  - La § Portée de ce ticket dit : « Si l'implémentation révèle qu'un élément du rapport manque, c'est une escalade, pas un ajout silencieux. »
- **Le choix de l'implémenteur, et pourquoi c'est le plus conservatif** : l'Étape 3ter de `commands/suivi.md` lit ces trois champs dans le **fichier de plan** lui-même.
  - C'est du jugement déjà écrit, pas un calcul d'état : la lettre de D1, qui vise le recalcul et la page, reste respectée.
  - L'agent modifie de toute façon ce fichier par son brouillon.
  - `tools/suivi/` n'est pas touché (§ Hors-scope).
- **Issues possibles, non tranchées** :
  - (a) accepter la lecture du plan pour ces trois champs, et amender D1 pour le dire ;
  - (b) ouvrir un ticket de suite qui ajoute `horsVagues`, `alertes` et `apres` au `--rapport`, puis aligner l'Étape 3ter sur ce rapport.
- **Arbitrage (2026-09-25)** : issue (a) retenue — D1 amendé pour dire que ces trois champs se lisent dans le plan.
- **Diagnostic de méthode** : **4**. D1 de ce ticket et D6 de SKILL-143 (contenu du `--rapport`) ont été écrits dans la même passe sans être relus l’un contre l’autre.
