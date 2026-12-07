---
id: SKILL-224
title: /refonte-ecran : facteur d'échelle des captures -reduit (index, mesures.json, brief)
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-11-06
---

# SKILL-224

## Problème

Ticket traitant de l’escalade E1 (finding 1) de SKILL-223 (`specs/skill-223.md`,
§ Escalades (D10)), arbitrée le 2026-11-02 en option (a).

SKILL-223 a ajouté à `/refonte-ecran` l’accès « navigateur de l’utilisateur » : un écran
de référence plus grand que la zone visible de l’onglet y est capturé **réduit**
(`transform: scale`), et sa capture porte le suffixe `-reduit`
(`commands/refonte-ecran.md`, § Phase 0, paragraphe « Un accès par le navigateur de
l’utilisateur »). Deux textes disent pourtant le contraire, ou ne disent rien :

- le brief commun des relecteurs affirme « Un jeu de captures commun à taille réelle »
  (`steps/refonte-ecran-gabarits.md`, gabarit 1) ;
- le **facteur** de réduction n’est écrit nulle part (§ Phase 1 ne fait porter à l’index
  des captures que le suffixe `-reduit`).

Or, sur une page derrière connexion, `<NOTE_ACCES>` fait faire aux relecteurs « tâches et
mesures sur captures ». Un relecteur qui mesure une capture réduite à 0,65 lit 29 px pour
un bouton de 44 px et signale une cible tactile trop petite qui n’existe pas.

Constat : `grep -n "taille réelle\|-reduit\|index des captures" commands/refonte-ecran.md
steps/refonte-ecran-gabarits.md`.

## Décision

**D1 — L’échelle se constate sur le fichier rendu, jamais sur le geste.** L’échelle d’une
capture vaut la **largeur du PNG** divisée par la largeur de l’écran de référence,
arrondie à deux décimales. Elle n’est pas celle du `transform` posé sur le cadre : le
rapport entre pixels du fichier et pixels de la page dépend aussi de la densité
d’affichage du navigateur et du redimensionnement que l’action `zoom` peut appliquer
(schéma de `mcp__claude-in-chrome__computer`, propriété `scale` :
`ToolSearch "select:mcp__claude-in-chrome__computer"`). Constat du 2026-11-06 sur le
geste du 2026-10-30 : `ecran1-01-mobile.png` (écran 390 × 844) fait 287 × 621, soit 0,74
(`design-preview/revues/site-2026-10-30/captures/magic/` du dépôt whereismycard ; la
largeur d’un PNG se lit dans son en-tête, `readUInt32BE(16)` sur le fichier).

**D2 — L’échelle s’écrit dans l’index des captures, et seulement là.** Pour l’accès
navigateur, la ligne de l’index (`<INDEX_CAPTURES>`, gabarit 1, « ce qu’on voit ») de
**chaque** capture dont l’échelle n’est pas 1.00 donne cette échelle et la règle de
lecture : « une longueur lue sur la capture se divise par l’échelle ». Une échelle de
1.00 ne s’indique pas. C’est le seul fichier que les relecteurs lisent à ce sujet.
`mesures.json` ne gagne **aucune clé** : ses mesures restent en pixels de la page, et une
copie de l’échelle n’y aurait aucun lecteur (tranché par l’utilisateur, § Challenge, 1).

**D3 — Les mesures de `mesures.json` restent non réduites.** Elles se prennent dans le
document du cadre, en pixels de la page. Le moyen de le constater pendant la passe : après
réduction, la `innerWidth` de la fenêtre du cadre reste égale à la largeur de l’écran.
Écart : les mesures ne valent pas, arrêt d’anomalie de la phase 0.

**D4 — Le brief cesse d’affirmer « à taille réelle » sans réserve.** La puce du gabarit 1
devient : « Un jeu de captures commun, à taille réelle sauf échelle indiquée dans l’index
(index ci-dessous, chemins relatifs à <DOSSIER_REVUE>). » Elle reste vraie sur une passe
sans aucune échelle indiquée.

**D5 — Le plafond `PLAFOND_STEPS` se rehausse, motif écrit.** Le dossier `steps/` est à
2 octets sous son plafond (constat : `npx vitest run skill-size-ceiling` ; le 2026-11-06,
`cat steps/*.md | wc -c` rend 68694 pour un plafond de 68696) ; D4 le fait croître. Même
motif que les rehaussements de SKILL-210 et SKILL-220 : une phrase de gabarit, pas de la
prose déplaçable — elle ne peut vivre que là où le relecteur lit son brief. Rehaussé de la
croissance **mesurée après rédaction définitive**, sans marge, jamais estimée par delta.
Aucun ticket `todo` ou `wip` ne touche ce plafond ni `/refonte-ecran` (constat du
2026-11-06, à relire au codage : les specs à ces statuts qui citent `PLAFOND_STEPS` ou
`refonte-ecran`, par `grep -l` croisé avec leur `status:`).

## Portée

Sites constatés le 2026-11-06, à relire au codage :
`grep -n "taille réelle\|-reduit\|mesures.json\|index des captures" commands/refonte-ecran.md steps/refonte-ecran-gabarits.md`.
Toute locution s’écrit avec l’apostrophe typographique du skill (’).

1. **`commands/refonte-ecran.md`, § Phase 0, paragraphe « Un accès par le navigateur de
   l’utilisateur »** :
   - après la copie du PNG sous `captures/`, une phrase : l’échelle de chaque capture est
     la largeur du PNG (`readUInt32BE(16)` sur le fichier) divisée par la largeur de
     l’écran, arrondie à deux décimales ; toute échelle différente de 1.00 se note dans
     l’index des captures (§ Phase 1) ;
   - après la phrase de `mesures.json` : ces mesures sont non réduites ; après réduction,
     la `innerWidth` du cadre reste égale à la largeur de l’écran, sinon arrêt d’anomalie.
     La forme de `mesures.json` est inchangée, aucune clé ajoutée.
2. **`commands/refonte-ecran.md`, § Phase 1**, phrase de l’index des captures pour cet
   accès (« … `-reduit`, bannière qui couvre le cadre ») : elle ajoute, pour chaque
   capture dont l’échelle n’est pas 1.00, cette échelle et la règle de lecture (une
   longueur lue sur la capture se divise par l’échelle).
3. **`steps/refonte-ecran-gabarits.md`, gabarit 1** : la puce prend la forme de D4. Le
   reste du gabarit est inchangé.
4. **`__tests__/skill-size-ceiling-coherence.test.js`** : `PLAFOND_STEPS` rehaussé de la
   croissance mesurée, avec un paragraphe « Rehaussé le <date> (SKILL-224, § Portée 3) :
   <avant> → <après> (+<n>) », sur le modèle de ceux qui le précèdent.
5. **`__tests__/refonte-ecran-coherence.test.js`** : un
   `describe('SKILL-224 — échelle des captures dans l’index')` en fin de fichier, cas de
   § Tests.

## Hors-scope

- **`tools/refonte-ecran/captures.mjs`** : aucun changement. Il ne réduit jamais, et ses
  captures Playwright sont à l’échelle 1 (aucun `deviceScaleFactor` dans le fichier).
- **`/axes-site`** (`steps/axes-site-gabarits.md`, puce « Un jeu de captures commun à
  taille réelle, une sortie par page ») : il n’a pas d’accès « navigateur de
  l’utilisateur » dans son texte. Coût assumé : il a pourtant capturé des écrans réduits le
  2026-10-30 hors skill, et ce défaut y reste. Le futur ticket qui lui donnera cet accès
  (Hors-scope de SKILL-223) **reprend D1 à D4 d’ici**. Aucun test ne garde les deux puces
  identiques (constat : `grep -n "taille réelle" __tests__/*.js` ne rend rien).
- **Les captures de la maquette** (phases 3.5 et 4, Playwright, `file://`) : à l’échelle 1.
- **Le rôle 7, « échelle 100 % »** (gabarit 2) : ce texte décrit son propre Playwright. Sur
  une page derrière connexion, `<NOTE_ACCES>` l’emporte déjà sur tout ordre de jouer à
  l’adresse : il travaille sur les captures et lit l’index.

## Tests

Fichier : `__tests__/refonte-ecran-coherence.test.js`, nouveau `describe('SKILL-224 —
échelle des captures dans l’index')`. Prose gardée par locutions sur texte aplati
(`platir`), cherchées par section (`section(/^## Phase 0\b/)`, etc.), sans extraction de
paragraphe : chaque locution est **unique** et **absente de sa section aujourd’hui**
(constat du 2026-11-06, à reconstater au codage).

- **E1** — § Phase 0 : `largeur du PNG`. Mutation : retirer la phrase → rouge.
- **E2** — § Phase 0 : `arrondie à deux décimales`. Mutation : la retirer → rouge.
- **E3** — § Phase 0 : `non réduites`. Mutation : la retirer → rouge.
- **E4** — § Phase 0 : `reste égale à la largeur`. Mutation : la retirer → rouge.
- **E5** — § Phase 1 : `se divise par l’échelle`. Mutation : la retirer → rouge.
- **E6** — `## Gabarit 1` de `steps/refonte-ecran-gabarits.md` : contient `sauf échelle
  indiquée dans l’index`. Mutation : remettre l’ancienne puce → rouge.
- **E7** (garde, verte par construction) — § Phase 0 ne contient pas la clé `` `echelle` ``.
  Mutation : l’ajouter à la liste des clés de `mesures.json` → rouge.

Non-régression, nommée : restent verts **sans retouche** SKILL-223 N5 (locutions du
paragraphe navigateur, dont `-reduit` et `même forme que celui du script`, que ce ticket
garde), N7 et N9, SKILL-210 T17 et T17b (déclaration de `<NOTE_ACCES>`, non touchée), le
test 31 (`config.json`, sortie), et, dans `axes-site-coherence.test.js`, le test 35 du
format de rendu (non touché ; un second test 35 y porte sur les thèmes, non touché non
plus). **Le seul test existant que ce ticket invalide** : le plafond de `steps/` dans
`skill-size-ceiling-coherence.test.js`, rouge avant la Portée 4, vert avec elle. Constat :
`grep -n "it('N5\|it('N7\|it('N9\|it('T17\|it('31\." __tests__/refonte-ecran-coherence.test.js`
et `grep -n "it('35\." __tests__/axes-site-coherence.test.js`.

## Vérification

Dans le worktree du ticket, `npm install` d’abord (`CLAUDE.md` global : les worktrees de
ce dépôt ne résolvent pas le `node_modules` de `main`) :

```bash
npx vitest run refonte-ecran-coherence
npx vitest run skill-size-ceiling
npm test
```

Les trois en exit 0 ; E1 à E6 rouges avant le codage (constat écrit dans le rapport de
l’implémenteur), verts après ; E7 verte, sa mutation rejouée.

## Challenge

Dosage : cas 2 (lot de 1 ; changement de format de données envisagé ; porteur SKILL-223),
deux challengers vierges, lentilles archi et sceptique, 2026-11-02. Objections fusionnées
et numérotées par l’orchestrateur.

1. **Clé `echelle` de `mesures.json` sans lecteur, seconde source** (archi, sceptique).
   **Révisée** — retirée, l’échelle ne vit que dans l’index (D2). *Tranchée par
   l’utilisateur* (option a).
2. **`/axes-site` hors-scope, report déguisé** (sceptique). **Révisée** — reste hors
   périmètre, coût et reprise écrits au Hors-scope. *Préco non contestée.*
3. **Échelle déduite du `transform`, sans constat : densité d’affichage, `zoom`** (archi,
   sceptique). **Révisée** — constatée sur le fichier (D1). *Préco non contestée.*
4. **La puce du brief promettait encore « taille réelle » aux captures non suffixées**
   (archi, sceptique). **Révisée** — « sauf échelle indiquée dans l’index » (D4). *Préco
   non contestée.*
5. **Rôle 7, « échelle 100 % »** (archi). **Défendue** — décrit son propre Playwright,
   `<NOTE_ACCES>` l’emporte (Hors-scope). *Préco non contestée.*
6. **E2 : locutions déjà dans le paragraphe, mutation non isolée** (archi, sceptique).
   **Révisée** — locutions uniques (§ Tests). *Préco non contestée.*
7. **E1 : `echelle` en double occurrence** (archi). **Révisée** — locutions uniques.
   *Préco non contestée.*
8. **E2 : extraction de paragraphe sans instrument** (archi, sceptique). **Révisée** —
   recherche par section. *Préco non contestée.*
9. **E4 : extraction de puce sans instrument** (archi). **Révisée** — recherche dans
   `## Gabarit 1`. *Préco non contestée.*
10. **Mesures « non réduites » sans moyen de constat** (sceptique). **Révisée** — D3.
    *Préco non contestée.*
11. **Arrondi absent de la prose du skill, cas 0,996** (sceptique). **Révisée** — arrondi
    dans la Portée 1, 1.00 non indiquée (D2). *Préco non contestée.*
12. **`wc -c` et CRLF** (archi). **Défendue** — D5 s’appuie sur la mesure de vitest, les
    fichiers sont en LF. *Préco non contestée.*
13. **Plafond : porteurs concurrents non constatés** (sceptique). **Révisée** — D5. *Préco
    non contestée.*
14. **Deux tests 35 dans `axes-site-coherence`** (sceptique). **Révisée** — nommés (§ Tests).
    *Préco non contestée.*
15. **Vérification : répertoire et `npm install` non dits** (sceptique). **Révisée** —
    § Vérification. *Préco non contestée.*
