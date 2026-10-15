---
id: SKILL-165
title: suivi : fermer un plan terminé — verbe fermer (déplacement en _termines/, registre, index)
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-02
---

# SKILL-165

## Problème

`/suivi` sait créer, mettre à jour, replanifier et annuler un plan, mais pas le
**fermer**. Quand un plan est terminé (toutes ses voies faites), rien ne le sort
du dossier des plans actifs : `tools/suivi/render.mjs` n'expose que `page`,
`promouvoir`, `--replan`, `abandonner` (brouillon seulement), `extraire`,
`deposer` et `annuler`, et `commands/suivi.md` ne parle de fin de plan que pour
dire que l'index global grise un plan terminé.

La pratique a comblé le trou à la main : déplacer `<slug>.json` et `<slug>.html`
dans `.claude/suivi/_termines/`, puis réécrire à la main l'entrée du plan dans le
registre global (`$HOME/.claude/suivi/registre/<hash>.json`) pour que `plan` et
`page` pointent vers le nouvel emplacement. C'est arrivé au moins deux fois sur
whereismycard (« rôles de carte — breakdown par usage », « sets annoncés
Wizards » : leurs entrées de registre pointent en `_termines/`), et une troisième
fois le 2026-10-02 (« rôles de carte — couverture du mapping ») où la conversation
méta a dû répondre « `/suivi` n'a pas de commande pour fermer un plan ».

Un geste manuel sur deux emplacements (fichiers du dépôt + registre global) est
exactement ce que l'outil est censé tenir : l'oubli du registre laisse l'index
pointer vers une page qui n'existe plus.

## Décision

Ajouter un verbe **`fermer`** à `render.mjs`, exposé par le skill en
**`/suivi --fermer`** :

1. **Refus si le plan n'est pas terminé.** L'outil ne ferme qu'un plan dont le
   rendu dit « plan terminé » (toutes les voies faites, au sens du calcul d'état
   que `page` utilise déjà). Sinon refus, sans rien déplacer : fermer un plan en
   cours, c'est perdre son pilotage — l'abandon d'un sujet n'est pas ce ticket.
2. **`merged` suffit, signalé.** Un ticket `merged` compte comme fait (c'est déjà
   la règle de `/suivi`) : la fermeture n'attend pas `shipped`. Si des tickets du
   plan ne sont pas encore `shipped`, la sortie le dit en une ligne (lesquels),
   sans bloquer.
3. **Le geste** : déplacer `<slug>.json` et `<slug>.html` dans
   `<dépôt>/.claude/suivi/_termines/`, mettre à jour l'entrée du registre
   (`plan`, `page`, `termine: true`), régénérer l'index global. Refus si une
   cible existe déjà en `_termines/` (pas d'écrasement), et refus si un brouillon
   `<slug>.draft.*` est présent (à trancher d'abord, comme pour `annuler`).
4. Le plan fermé reste dans l'index, grisé, avec son lien vers la page déplacée —
   inchangé par rapport au comportement actuel des plans terminés.

5. **Le registre se re-clé, il ne s'édite pas.** Le nom d'une entrée de registre
   est l'empreinte du chemin du plan (`cleRegistre`, `tools/suivi/render.mjs`) :
   déplacer le plan change sa clé. La fermeture écrit donc une entrée **neuve** au
   chemin `_termines/`, et l'ancienne disparaît d'elle-même au réécrire de
   l'index — `lireRegistre` supprime toute entrée dont le plan n'existe plus.
   Aucune édition d'un fichier de registre existant.
6. **La fermeture clôt le geste d'écriture.** Elle rend la page comme `page`
   (bandeau `modification` à `null`) : un `annuler` ultérieur est refusé « rien à
   annuler » par le mécanisme existant, sans garde nouvelle.
7. **Réversible à la main, pas par un verbe.** Rouvrir = remettre `<slug>.json`
   dans `.claude/suivi/` puis lancer `/suivi` : le rendu y réécrit page et entrée
   de registre, et l'entrée `_termines/` s'élague (son plan n'existe plus). La
   section du skill le dit en une ligne.

## Portée

Constaté à la maturation (2026-10-02) par lecture de
`tools/suivi/render.mjs` (`grep -n "^const VERBES\|function verbe\|cleRegistre\|lireRegistre" tools/suivi/render.mjs`)
et de `commands/suivi.md` (`grep -n "^## \|Quatre modes" commands/suivi.md`).

### 1. `tools/suivi/render.mjs` — verbe `fermer`

- **Commentaire d'en-tête** : la liste fermée des verbes gagne `fermer` (une
  ligne, dans le style des autres).
- **`VERBES`** : entrée `fermer`, requis `--plan` et `--main`, drapeaux =
  ceux de `page` (`DRAPEAUX_PAGE`) **moins `--rapport`** — le rapport est le
  contrat d'absorption de l'Étape 3ter, sans objet à la fermeture ; `fermer
  --rapport` échoue en « drapeau inconnu » (invariant du `parseArgs` existant).
  Les autres drapeaux (`--conv`, `--fait`, `--pas-fait`, `--pull-echoue`,
  `--home`, …) restent : `termine` dépend des voies déclarées faites, que seul
  l'agent voit.
- **`verbeFermer(opts, ctx)`**, dispatché dans `main`. **Toutes** les
  vérifications et le calcul du rendu précèdent la première écriture (même
  discipline que `verbeAnnuler`). Refus (`Refus`, exit 1, rien écrit), dans cet
  ordre :
  1. `--plan` n'est pas un `<slug>.json` (brouillon `.draft.json` ou
     non-`.json`) ; `.prev.json` → `refuserPrev('fermer', …)` ;
  2. le plan est déjà sous un dossier nommé `_termines` (« plan déjà fermé ») ;
  3. plan introuvable ;
  4. brouillon `<slug>.draft.json` présent (même message de tranchage que
     `annuler`) ;
  5. une cible existe déjà dans `<dossier du plan>/_termines/` :
     `<slug>.json`, `<slug>.html`, ou `<slug>.prev.json` quand la `.prev` source
     existe — le message nomme le fichier ;
  6. après `preparerRendu` (état précédent lu sur la page **actuelle**, à
     l'emplacement d'origine — `faites` et `ecartes` conservés), `etat.termine`
     est faux → refus « plan non terminé : <progression> » ; plan **sans états**
     (pas de `backlog.json`) → même refus, l'état n'est pas constatable.
- **Le geste**, une fois tout vérifié : créer `_termines/` (avec
  `garantirGitignore`, déjà appelé par `ecrireRendu` sur le dossier de la page),
  renommer `<slug>.json` et, s'il existe, `<slug>.prev.json` vers `_termines/`,
  supprimer l'ancienne `<slug>.html`, puis écrire la page à
  `_termines/<slug>.html` et l'entrée de registre au chemin neuf, et réécrire
  l'index (`ecrireRendu` + `ecrireIndex` existants, alimentés avec les chemins
  neufs). Le lien `index` de la page et le `page` du registre pointent vers la
  page déplacée.
- **Sortie** (stdout), lignes de `page` d'abord (ligne d'état, lien — celui de
  la page **déplacée** —, « à juger », dérives : `sortie` existante), puis :
  - `fermé : <chemin de _termines/<slug>.json>` ;
  - **seulement si** au moins un ticket du plan est `merged` (fini mais pas
    `shipped`) : `pas encore en production : <IDS>` — ids dédoublonnés, triés par
    ordre de code unit (`a < b`, jamais `localeCompare`).
    Jamais bloquant.

### 2. `commands/suivi.md` — mode `/suivi --fermer`

- Table des modes : « Quatre modes » → **« Cinq modes »**, ligne
  `/suivi --fermer` (« range un plan terminé dans `_termines/` ; refusé tant
  qu'il ne l'est pas »).
- Nouvelle section **`## Étape 3quinquies — `--fermer``** juste après
  l'Étape 3quater, sur son modèle : enchaîne Étape 0, Étape 1, l'appel
  `render.mjs fermer --plan "<chemin_main>/.claude/suivi/<slug>.json" --main "<chemin_main>"`
  avec les drapeaux de l'Étape 4, puis Étape 7 ; liste les refus à relayer
  **tels quels** ; dit que `merged` suffit et que la ligne « pas encore en
  production » se relaie ; dit la réouverture à la main (Décision 7) ;
  « ⛔ Pas d'Étape 6 ».
- **Étape 1** : une phrase — le sous-dossier `_termines/` n'est pas un plan (le
  décompte ne voit que les `.json` du dossier lui-même) ; un plan fermé ne se
  met plus à jour.
- **Étape 5, point 5** (index global) : « un plan terminé est grisé, pas
  retiré » complété — un plan fermé aussi, sa page lue en `_termines/`.
- **Étape 7** : relayer `fermé : …` et `pas encore en production : …` telles
  que l'outil les imprime.
- **Régimes** : trois lignes — `fermer` refusé (plan non terminé : relayer,
  rien à forcer), `fermer` refusé (cible déjà en `_termines/` : ne pas écraser,
  le dire), `fermer` refusé (brouillon présent : Étape 1 d'abord).

## Hors-scope

- **Un verbe `rouvrir`.** La réouverture est un déplacement à la main suivi d'un
  `/suivi` (Décision 7) ; un verbe dédié se justifiera s'il sert plus d'une fois.
- **Fermer un plan non terminé** (abandon d'un sujet). Autre geste, autre
  ticket si le besoin apparaît.
- **Migrer les plans déjà rangés à la main** en `_termines/` (whereismycard) :
  leur page et leur registre sont déjà cohérents, rien à reprendre.
- **`/suivi` sur un plan fermé** (plan désigné sous `_termines/`) : l'Étape 1 ne
  le trouve pas, aucun chemin ne l'y mène — pas de garde ajoutée dans `page`.
- **Absorber les tickets « à juger » avant de fermer** : la page déplacée les
  liste toujours ; les traiter est une décision de l'utilisateur, pas une
  précondition de fermeture.

## Tests

Fichiers existants, nommés d'après leur sujet — pas de fichier neuf. Identifiants
`A35+` / `S39+` : prochains libres constatés au moment d'implémenter
(`grep -n "^describe('A[0-9]*" __tests__/suivi-render-coherence.test.js | tail -1`,
idem `S` dans `suivi-shape-coherence`), pas figés ici.

### `__tests__/suivi-render-coherence.test.js` (outil, par `lancer`/`depot`/`poserPlan`)

1. **Happy path, plan terminé (tous `shipped`)** : exit 0 ; `<slug>.json` et
   `<slug>.html` absents de l'origine, présents en `_termines/` ; `fermé : …` en
   sortie ; aucune ligne `pas encore en production` ; registre : une entrée dont
   `plan` est sous `_termines/`, `termine: true`, et **aucune** entrée pour
   l'ancien chemin ; `index.html` lie la page déplacée.
2. **Tickets `merged` non `shipped`** : exit 0, ligne
   `pas encore en production : <IDS>` exacte (ids triés, sans doublon).
3. **Plan non terminé** (un ticket `todo`) → exit ≠ 0, stderr nomme « non
   terminé », **disque intact** (plan, page, registre aux mêmes octets).
4. **Sans `backlog.json`** → refus, disque intact.
5. **Brouillon présent** → refus, disque intact.
6. **Cible déjà en `_termines/`** (`.json` pré-posé) → refus nommant le fichier,
   disque intact, cible pré-posée inchangée.
7. **Plan déjà sous `_termines/`** → refus « déjà fermé ».
8. **`.prev.json` présente** → déplacée avec le plan ; `fermer` sur un
   `.prev.json` ou un `.draft.json` → refus.
9. **Geste ouvert** (page portant `modification` après un `promouvoir`) puis
   `fermer` → la page déplacée a `modification: null` ; `annuler` sur le plan
   déplacé → refus « rien à annuler ».
10. **Voie à étapes déclarée faite** par `--fait` : `fermer` la compte (terminé),
    sans `--fait` et sans page précédente qui la porte → refus.
11. **`parseArgs`** : `fermer` exige `--plan` et `--main` ; `--rapport` et
    `--empreinte` → « drapeau inconnu ».
12. **Test invalidé, à mettre à jour** : A26 « verbe inconnu nomme les sept
    verbes » → huit, `fermer` ajouté à la liste.

Chaque test de refus porte sa mutation-témoin en commentaire (`⚠️ Mutation : …`),
comme les tests voisins.

### `__tests__/suivi-shape-coherence.test.js` (skill)

13. La table des modes déclare `/suivi --fermer` ; **test invalidé** : celui qui
    exige « Quatre modes » (`la table des modes déclare --annuler`) passe à
    « Cinq modes ».
14. La section `Étape 3quinquies — --fermer` existe, cite
    `render.mjs fermer`, enchaîne Étape 0, Étape 1 et Étape 7, et porte
    « Pas d'Étape 6 ».
15. L'Étape 7 cite `fermé :` et `pas encore en production`.

Restent verts sans retouche : tous les autres tests des deux fichiers — `fermer`
n'altère ni `page`, ni `promouvoir`, ni `annuler`, ni le format du registre.

## Vérification

Dans le worktree du ticket (`claude-config`, hors arborescence : `npm install`
préalable, cf. `CLAUDE.md` global § Environnement de test) :

```bash
npx vitest run suivi-render-coherence suivi-shape-coherence
npm test
```

Les deux doivent passer. Sur un vrai plan, la fermeture de bout en bout se
constate au premier `/suivi --fermer` (whereismycard, « couverture du
mapping ») — geste de l'utilisateur, hors cycle.
