---
id: SKILL-201
title: refonte-ecran : parametres.md lisible par les relecteurs vierges
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-29
---

# SKILL-201

## Problème

`commands/refonte-ecran.md` § Question d'entrée prescrit d'écrire
`parametres.md` **dans `<DOSSIER_REVUE>`**, le dossier d'où travaillent les
relecteurs. Or ce fichier porte l'intention de la refonte (ticket visé,
décisions déjà prises, tâches du testeur) : tout relecteur qui liste le dossier
peut le lire, et la barrière des relecteurs vierges (« rien de la
conversation ») tombe.

Constaté le 2026-10-29, refonte de l'écran `shopping` de whereismycard
(phase 1) : le rôle 4 (avocat du diable) cite SHOPPING-12, ses décisions, et
la tâche T4 du testeur — aucune n'est dans le brief ni dans
`regles-et-choix.md` ; seul `parametres.md` les porte. Preuve :
`retours/existant/4-avocat-du-diable.md` de la trace
`design-preview/revues/shopping-2026-10-29/` (dépôt whereismycard), lignes
citant « SHOPPING-12 » et « tâche T4 dans `parametres.md` ».

Même risque pour tout autre fichier d'orchestration posé dans
`<DOSSIER_REVUE>` (`consignes-relecteurs.md` liste les consignes de tous les
rôles, `config*.json`), à examiner à la maturation.

## Décision

**D1 — Deux dossiers sous `os.tmpdir()`, un critère pour les séparer.** Le
dossier de revue `<DOSSIER_REVUE>` (`<tmp>/refonte-<écran>-<DATE>/`, résolution
inchangée) ne porte **que ce qu’un relecteur lit ou écrit** : le brief
(`brief-relecteurs.md`), `regles-et-choix.md`, la copie des maquettes, les
captures communes et leur `mesures.json` (écrits par le script), et `retours/`
(écrit par les relecteurs, `retours/existant/` et `retours/conformite-3-5.md`
compris). **Tout autre fichier que l’orchestrateur écrit pour lui-même** va dans
un dossier frère, `<DOSSIER_ORCHESTRATION>` =
`<tmp>/refonte-<écran>-<DATE>-orchestration/`, résolu par la même commande que
`<DOSSIER_REVUE>` avec ce suffixe. Ce qui y va, constaté par l’inventaire des
fichiers que le skill et ses gabarits écrivent
(`grep -n "parametres.md\|consignes-relecteurs\|config\|synthese\|decisions.md" commands/refonte-ecran.md steps/refonte-ecran-gabarits.md`) :

| Fichier | Qui l’écrit | Ce qu’il expose à un relecteur s’il reste dans `<DOSSIER_REVUE>` |
|---|---|---|
| `parametres.md` | question d’entrée | ticket visé, décisions prises, tâches du testeur (le cas constaté) |
| `consignes-relecteurs.md` | lancement (gabarit 2) | les consignes de **tous** les rôles, dont les profils et tâches du testeur |
| `config.json`, `config-maquette.json` | phases 0 et 4 | les états à capturer, choisis par l’orchestrateur |
| `synthese-existant.md`, `synthese.md` | phases 1 et 4 (gabarit 3) | le regroupement de l’orchestrateur, présent pendant la phase 3.5 et la phase 4 |
| `decisions.md` | phase 5 (gabarit 4) | rien aujourd’hui (aucun relecteur après la phase 5) ; rangé par le même critère, pour qu’il n’y ait pas d’exception |

Le critère est **qui écrit le fichier et pour qui**, pas sa sensibilité estimée :
un critère de sensibilité se rejugerait à chaque fichier ajouté.

**D2 — Les captures atterrissent toujours dans `<DOSSIER_REVUE>`.** La
configuration quittant le dossier de revue, sa `sortie` ne peut plus être
relative : `captures.mjs` la résout depuis le dossier du **fichier** de
configuration (`resoudreSortie`, `tools/refonte-ecran/captures.mjs`), elle
atterrirait dans `<DOSSIER_ORCHESTRATION>`. La `sortie` s’écrit donc en chemin
**absolu** — `<DOSSIER_REVUE>/captures/` en phase 0,
`<DOSSIER_REVUE>/captures-maquette/` en phase 4 —, que le script conserve tel
quel (constat : cas `7b` de `__tests__/refonte-ecran-captures-coherence.test.js`).
Le script n’est pas modifié.

**D3 — La trace du dépôt ne change pas de forme.** § Trace dans le dépôt copie
**les deux** dossiers, à plat, dans `<DOSSIER_TRACE>/<écran>-<DATE>/` : la liste
des fichiers copiés et leur disposition dans la trace sont celles d’aujourd’hui.
La séparation n’existe que pendant le travail.

**D4 — Le prompt d’un relecteur ne nomme pas `<DOSSIER_ORCHESTRATION>`.** Lui
interdire ce dossier par son nom le lui désignerait. La barrière tient par
l’absence : le relecteur travaille depuis `<DOSSIER_REVUE>`, qui ne le contient
pas.

**Bandeau de supersession.** SKILL-199 est `shipped` ; sa décision D3
(`specs/skill-199.md`, § Décision) écrit `parametres.md` « dans le dossier de la
revue ». SKILL-201 la supersède sur ce point : un bandeau d’une ligne se pose en
tête du paragraphe D3, nommant SKILL-201, sans réécrire D3 — geste
conventionnel de `commands/mature.md`, § Étape 5, d’où son absence du § Portée.
SKILL-200 (`todo`, lancé après ce ticket dans le même lot) pose le sien en tête
du même paragraphe : les deux bandeaux coexistent, chacun sur sa ligne.

## Portée

Fichiers mis en écriture, et eux seuls :

1. **`commands/refonte-ecran.md`** :
   - **Substitutions** : déclarer `<DOSSIER_ORCHESTRATION>` (D1) ;
   - **§ Les relecteurs**, paragraphe « La barrière des relecteurs vierges » :
     la commande qui résout `<DOSSIER_ORCHESTRATION>` (même forme que celle de
     `<DOSSIER_REVUE>`, sous `os.tmpdir()`, suffixe `-orchestration`), et le
     critère de D1 en une phrase. La phrase « sous le dossier temporaire du
     système (`os.tmpdir()`) » et le bloc existant restent tels quels ;
   - **§ Question d’entrée**, dernière phrase seulement : `parametres.md` s’écrit
     dans `<DOSSIER_ORCHESTRATION>`. ⚠️ Même section que SKILL-200 (puce
     « écrans de référence » et paragraphe « Propose des valeurs ») : ce ticket
     ne touche ni l’une ni l’autre, et garde la locution `parametres.md` dans la
     section (cas 14, que SKILL-200 compte aussi « vert sans retouche ») ;
   - **§ Phase 0** : `config.json` dans `<DOSSIER_ORCHESTRATION>`, `sortie`
     absolue `<DOSSIER_REVUE>/captures/` (D2), en gardant la locution « dossier
     du fichier de configuration » (cas 28) ;
   - **§ Phase 1** : `synthese-existant.md` s’écrit dans
     `<DOSSIER_ORCHESTRATION>` ; l’écriture de `regles-et-choix.md` reste avant
     « lance les relecteurs » (cas 25) et le rangement dans `retours/existant/`
     reste en phase 1 (cas 26) ;
   - **§ Phase 4** : `config-maquette.json` dans `<DOSSIER_ORCHESTRATION>`,
     `sortie` absolue `<DOSSIER_REVUE>/captures-maquette/` ; la phrase sur le
     rangement de la phase 1 ne dit pas « range les rapports de la phase 1 »
     (cas 26) ;
   - **§ Trace dans le dépôt** : la copie part des deux dossiers, à plat (D3) ;
     la liste de fichiers est inchangée (cas 18).
2. **`steps/refonte-ecran-gabarits.md`** — l’en-tête : déclarer le trou
   `<DOSSIER_ORCHESTRATION>`, et la phrase « avant d’écrire un gabarit dans le
   dossier de revue » qui deviendrait fausse ; la ligne « Fichier … » des
   gabarits 2, 3 et 4 (`consignes-relecteurs.md`, `synthese.md`,
   `decisions.md`) passe sous `<DOSSIER_ORCHESTRATION>`. Le gabarit 1 est
   inchangé. ⚠️ Le texte ajouté au gabarit 2 ne contient pas le mot
   « maquette » (cas 27).
3. **`__tests__/skill-size-ceiling-coherence.test.js`** — `PLAFOND_STEPS` :
   `steps/` est à marge nulle (constat :
   `grep -n "const PLAFOND_STEPS" __tests__/skill-size-ceiling-coherence.test.js`
   et son commentaire « marge nulle »), et le point 2 y ajoute du texte. Le
   plafond se **rehausse** à la valeur re-mesurée par
   `npx vitest run skill-size-ceiling` **après** rédaction définitive, jamais
   estimée par delta — valeur d’exécution, pas de spec (contrôle 6) —, avec un
   paragraphe de commentaire « Rehaussé le <date> (SKILL-201) » au modèle des
   précédents. Rehausser plutôt que scinder ou réduire : les quatre lignes
   touchées sont des chemins de fichier, pas de la prose déplaçable.
4. **`tools/refonte-ecran/captures.mjs`** — le docblock de `resoudreSortie` seul
   (constat : `grep -n "dossier de revue" tools/refonte-ecran/captures.mjs`) :
   il dit que le skill écrit `config.json` « dans le dossier de revue », ce que
   D1 rend faux. Aucune ligne de code.
5. **`__tests__/refonte-ecran-captures-coherence.test.js`** — le commentaire du
   cas 7, même phrase, même raison. Aucune assertion.
6. **`__tests__/refonte-ecran-coherence.test.js`** — un `describe` neuf
   (§ Tests). Le fichier existe et porte le sujet ; aucun fichier de test neuf.

Non-regression de `__tests__/refonte-ecran-coherence.test.js` (contrôle :
`grep -n "it('" __tests__/refonte-ecran-coherence.test.js`) :

- **restent verts sous condition**, chacun par la contrainte nommée au point 1
  ou 2 : 5 (la phrase de la barrière et le premier bloc `bash` contenant
  `require('os').tmpdir()` ; le bloc neuf ne contient pas `process.cwd()`), 14,
  18, 25, 26, 27, 28 ; 10 (aucun chemin `steps/` ou `tools/` neuf n’est cité) ;
  12 (aucun nom propre du projet d’origine : le cas constaté ne s’écrit pas
  dans le skill) ;
- **tous les autres cas** gardent des sections que le geste ne touche pas.

`__tests__/refonte-ecran-captures-coherence.test.js` : seul un commentaire
change, toutes ses assertions restent vertes.
`__tests__/commands-shape-coherence.test.js` déclare déjà
`steps/refonte-ecran-gabarits.md` (`STEPS_REFONTE`) : aucun `steps/*.md` neuf,
rien à déclarer.

Porteurs futurs (contrôle 1, `git -C "$HOME/.claude" grep -ln "refonte-ecran\|DOSSIER_REVUE" -- specs`) :
`specs/skill-199.md` (`shipped`, bandeau ci-dessus), `specs/skill-200.md`
(`todo`, nommé au point 1 : sa portée et la nôtre partagent § Question d’entrée
sans partager de phrase ; sa numérotation de cas est « constatée au codage » et
suivra la nôtre ; son constat « `PLAFOND_STEPS` à marge nulle » reste vrai après
le re-mesurage du point 3), la vue générée `specs/backlog.md`.

## Hors-scope

- **Les rapports des pairs.** `retours/existant/` reste dans `<DOSSIER_REVUE>` :
  un relecteur de la phase 4 peut lire le rapport de la phase 1 de son propre
  rôle. Ce sont des avis de relecteurs, pas de la conversation ; la barrière de
  ce ticket est celle de « rien de la conversation ». Même chose pour le
  relecteur vierge ad hoc de la phase 4 (« soumets le point à un relecteur
  vierge »), qui voit les rapports de la vague. Un ticket à part si l’on veut
  isoler les vagues entre elles.
- **Interdire l’accès** à `<DOSSIER_ORCHESTRATION>` par une consigne ou une
  permission : D4.
- **`tools/refonte-ecran/captures.mjs`, code** : D2 — il accepte déjà une
  sortie absolue.
- **Le contenu de `parametres.md`** et son format : inchangés.

## Tests

Dans `__tests__/refonte-ecran-coherence.test.js`, un `describe` neuf
« SKILL-201 — le dossier de revue ne porte que ce que lit un relecteur », au
style du fichier : une locution par clause, en commentaire la mutation qui fait
rougir le cas. Les cas se numérotent à la suite du dernier cas du fichier,
constaté au codage (28 à la maturation).

| Cas | Ce qu’il garde | Mutation-témoin (rougit CE cas seul) |
|---|---|---|
| A | § Les relecteurs : un bloc `bash` résout `<DOSSIER_ORCHESTRATION>` sous `os.tmpdir()` avec le suffixe `-orchestration`, et la phrase du critère (D1) est présente | retirer la phrase du critère |
| B | § Question d’entrée : `parametres.md` s’écrit dans `<DOSSIER_ORCHESTRATION>` | remplacer `<DOSSIER_ORCHESTRATION>` par `<DOSSIER_REVUE>` dans cette phrase |
| C | § Phase 0 : `config.json` dans `<DOSSIER_ORCHESTRATION>`, sortie `<DOSSIER_REVUE>/captures/` | rendre la sortie relative (`captures/`) |
| D | § Phase 4 : sortie `<DOSSIER_REVUE>/captures-maquette/` | rendre la sortie relative (`captures-maquette/`) |
| E | gabarits : l’en-tête déclare `` `<DOSSIER_ORCHESTRATION>` `` ; les lignes « Fichier » des gabarits 2, 3, 4 sont sous `<DOSSIER_ORCHESTRATION>` | retirer le préfixe `<DOSSIER_ORCHESTRATION>/` de la ligne « Fichier » du gabarit 2 (la remettre sous `<DOSSIER_REVUE>/` rougirait aussi H) |
| F | § Phase 1 : `synthese-existant.md` s’écrit dans `<DOSSIER_ORCHESTRATION>` | retirer `<DOSSIER_ORCHESTRATION>` de cette phrase |
| G | § Trace dans le dépôt : la copie part des deux dossiers | retirer la mention de `<DOSSIER_ORCHESTRATION>` de la trace |
| H | aucune occurrence, dans le skill ni dans les gabarits, de `<DOSSIER_REVUE>/` suivi de `parametres`, `consignes-relecteurs`, `config`, `synthese` ou `decisions` | ajouter « `<DOSSIER_REVUE>/parametres.md` » dans § Trace dans le dépôt |

Chaque cas cherche une locution **propre à sa clause** ; les cas A à G sont
positifs et H seul est négatif, pour qu’une mutation ne rougisse qu’un cas. Les
huit cas sont **rouges** avant la retouche : pour H, à reconstater au codage
(`grep -n "<DOSSIER_REVUE>/" commands/refonte-ecran.md steps/refonte-ecran-gabarits.md`
rend à la maturation les lignes « Fichier » des gabarits 2, 3 et 4).

## Vérification

Dans le worktree de `claude-config` (`<home>/claude-config-wt/<nom>`, hors de
l’arborescence du dépôt) : `npm install` d’abord — préalable explicite du
`CLAUDE.md` global, `node_modules/` y est gitignoré.

1. Avant la retouche : `npx vitest run refonte-ecran-coherence` — les cas A à H
   sont rouges, les autres verts.
2. Après : la même commande, tout vert ; puis
   `npx vitest run refonte-ecran-captures-coherence`, tout vert.
3. Les huit mutations-témoins **rejouées**, une à la fois : chacune ne rougit
   que son cas ; restaurer par `Edit`, jamais par `git checkout` (il effacerait
   la retouche non commitée).
4. `npx vitest run skill-size-ceiling` re-mesuré après rédaction définitive :
   `PLAFOND_STEPS` égal à la mesure.
5. `npm test` complet, sans pipe sur la commande.
6. Lecture : le bandeau de supersession est en tête du paragraphe D3 de
   `specs/skill-199.md`, et D3 n’est pas réécrit.
7. À constater hors cycle, à la prochaine invocation de `/refonte-ecran` : un
   `ls` de `<DOSSIER_REVUE>` après le lancement ne montre ni `parametres.md`, ni
   `consignes-relecteurs.md`, ni `config*.json`, ni `synthese*.md`.

## Escalades (D10)

### E1 (constat d'Étape 6.6) — la mutation-témoin prescrite pour le cas E fait aussi rougir le cas H
→ Traitée sur place (2026-10-29).

- **Ancrage** : le finding 1 du registre de revue du 2026-10-29, disposé
  `corrigé (94d08a5)`. Ce n'est **pas** une disposition `escaladé` : le
  correcteur a corrigé le commentaire du test, et il signale que la spec reste
  fausse. L'implémenteur l'avait déjà relevé dans son rapport de première passe
  (« inatteignable pour E avec H »), sans modifier la spec.
- **Ce que le constat a trouvé** : § Tests, ligne du cas E, colonne
  « Mutation-témoin (rougit CE cas seul) », prescrit « remettre la ligne
  « Fichier » du gabarit 2 sous `<DOSSIER_REVUE>` ». Or le cas H, du même
  tableau, interdit toute occurrence de `<DOSSIER_REVUE>/` suivie de
  `consignes-relecteurs`. Cette mutation rougit donc E **et** H. Le paragraphe
  qui suit le tableau (« pour qu’une mutation ne rougisse qu’un cas ») et le
  § Vérification, point 3 (« chacune ne rougit que son cas »), sont faux pour E.
  Pour le rejouer, il suffit de remplacer, dans `steps/refonte-ecran-gabarits.md`,
  `<DOSSIER_ORCHESTRATION>/consignes-relecteurs.md` par
  `<DOSSIER_REVUE>/consignes-relecteurs.md`, puis de lancer
  `npx vitest run refonte-ecran-coherence` : les cas 33 et 36 sont rouges.
  Le commentaire du cas 33 prescrit déjà, depuis 94d08a5, une mutation qui ne
  rougit que lui : retirer le préfixe `<DOSSIER_ORCHESTRATION>/`.
- **Pourquoi ni l'implémenteur ni l'orchestrateur n'avaient autorité pour le
  corriger** : la clause fausse est le contrat de test du ticket lui-même (§ Tests,
  § Vérification). La corriger reviendrait à réécrire le contrat en le mettant
  en œuvre, ce qui revient à l'utilisateur, par re-maturation.
- **Issues possibles, non tranchées** :
  - re-maturer : remplacer la mutation du cas E par celle que porte déjà le
    commentaire du cas 33 (retirer le préfixe `<DOSSIER_ORCHESTRATION>/` de la
    ligne « Fichier » du gabarit 2), et laisser le reste tel quel ;
  - ou admettre l'écart tel quel : le test garde la bonne mutation en
    commentaire, et seule la spec, livrée comme compte rendu daté, garde
    l'énoncé faux.
- **Diagnostic de méthode** : clause fausse de la spec. Contrôle **4** (relire
  ses propres clauses les unes contre les autres) : la garde négative H et la
  mutation de E sont écrites dans le même tableau, et elles s'excluent.
- **Arbitrage (2026-10-29, utilisateur)** : re-maturer. La colonne
  « Mutation-témoin » du cas E, dans le § Tests, prescrit désormais celle du
  commentaire du cas 33 : retirer le préfixe `<DOSSIER_ORCHESTRATION>/`. Le
  paragraphe qui suit le tableau et le § Vérification, point 3, redeviennent
  vrais sans retouche. Aucun ticket traitant.
