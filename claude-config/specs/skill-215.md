---
id: SKILL-215
title: /suivi --conv : signaler une session dont le libellé cite un ticket étranger à sa voie
type: ticket
status: shipped
priority: should
kind: feature
blockedBy: SKILL-214
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-31
---

# SKILL-215

## Problème

L'agent de `/suivi` rattache une session à une voie par `--conv voie=libellé` ;
`tools/suivi/render.mjs` (`preparerRendu`, parsing de `--conv` et contrôle
« voie inconnue du plan » — les l. 1578-1584 citées par la revue ont été
décalées par SKILL-213) ne vérifie que l'existence de la voie. Constaté dans la revue `/refonte-ecran page-plan-suivi` sur le plan
goldfish : la voie V9-a porte GOLDFISH-11, sa session s'appelle « SDD run lot
GOLDFISH-19 », un ticket déjà livré. Le pilote ne sait plus quelle fenêtre d'agent
correspond à la voie. Registre `docs/revues/page-plan-suivi-2026-10-30/decisions.md`,
groupe 10.

## Décision

Au rattachement `--conv`, signaler un libellé qui cite des identifiants de tickets
dont aucun n'appartient à la voie. La page affiche déjà la marque « session à
vérifier » (SKILL-211) ; ce ticket porte le contrôle **à la source**, dans
`/suivi`. Après SKILL-214, qui touche le même `render.mjs`.

**Amendée à la maturation (2026-10-31)** — le prédicat n'est pas « aucun ticket
de la voie » mais celui de P7 (`rules/page-plan-suivi.md`) : un libellé qui
cite **au moins un** id de ticket étranger à sa voie. SKILL-211 l'a arbitré
(`specs/skill-211.md`, § Challenge, objection 22, « Défendue » : « P7 est le
domicile du prédicat ; SKILL-215 […] s'y alignera à sa maturation ») — deux
prédicats pour la même frontière, la page marquant ce que la source tairait,
seraient vrais séparément et faux ensemble. Le titre du ticket a été aligné
(§ Challenge, objection 3).

## Portée

Dans `tools/suivi/render.mjs`, au parsing de `--conv` (`preparerRendu`, juste
après la construction de `conversations` et le contrôle « voie inconnue du
plan ») :

1. **Le prédicat** — celui de P7, calculé comme la page le calcule
   (`page.html`, « session à vérifier » : `RE_TICKET` sur le libellé, moins les
   ids de la voie) : les ids cités par le libellé (`MOTIF_ID`, le même motif que
   `RE_TICKET` de la page), dédupliqués dans l'ordre d'apparition, privés des
   `tickets` de la voie **dans le plan**. Non vide → la conversation est « à
   vérifier ». Un libellé qui ne cite aucun id (« Précons ») n'est jamais à
   vérifier : l'heuristique ne peut rien en dire. Une voie sans `tickets` (voie
   d'`etapes`) dont le libellé cite un id → à vérifier.
2. **Pas un refus.** Le rattachement reste fait ; la page garde sa marque
   « session à vérifier » (SKILL-211), inchangée. Le signal s'adresse à
   **l'agent**, qui a fait le rattachement.
3. **Sortie texte** (`sortie`) : une ligne par conversation à vérifier, après la
   ligne « à juger » et avant « dérives » :
   `session à vérifier : « <libellé> » (<voie>) nomme <ids étrangers>, la voie porte <ids de la voie>`
   — ou `…, la voie ne porte aucun ticket` (même formulation que la marque de la
   page). Tous les verbes qui passent par `sortie` l'impriment (`page`,
   `promouvoir`, `annuler`, `fermer`).
4. **`--rapport`** : `rapport` gagne une clé `sessionsAVerifier` :
   `[{ voie, libelle, etrangers }]`, `[]` quand il n'y en a pas. Contrat de
   SKILL-144 étendu d'une clé, aucune retirée.
5. **`commands/suivi.md`** — trois endroits, tous constatés à la maturation
   (`grep -n "au plus une\|aJuger\` et \`derives" commands/suivi.md`) :
   - **Étape 4** (« Conversations ouvertes ») : sur une ligne « session à
     vérifier », l'agent **rejuge** ce rattachement — la session appartient à
     une autre voie : relancer avec la bonne ; à aucune : `--conv-orpheline` ;
     légitime (un lot qui couvre plusieurs voies) : la garder, et la page la
     marquera. Il ne la retire jamais en silence.
   - **Étape 3** (mode mise à jour, rendu en `--rapport`, le chemin nominal) :
     le paragraphe qui dit quels champs du JSON se remettent en lignes (« ses
     `aJuger` et `derives` ses deux lignes facultatives ») gagne
     `sessionsAVerifier`, remis sous la même forme qu'en sortie texte, et le
     rejugement de l'Étape 4 s'y applique.
   - **Étape 7** : la phrase « L'outil ajoute au plus une ligne « à juger » […]
     et au plus une ligne de dérives » gagne « et une ligne « session à
     vérifier » par conversation concernée », dans l'ordre de l'outil ; le
     paragraphe `--rapport` de la même étape, s'il énumère les champs relayés,
     gagne `sessionsAVerifier`.

## Hors-scope

- La marque dans la page : SKILL-211 (inchangée).
- Le choix du rattachement lui-même (heuristique de l'agent sur le titre de
  session) : ce ticket le contrôle, il ne le fait pas.

## Tests

Dans `__tests__/suivi-render-coherence.test.js`, au **prochain numéro de groupe
libre constaté au codage** (après ceux de SKILL-214). Chaque cas porte sa
mutation-témoin en commentaire, jouée au codage.

- **Le prédicat** (fonction pure exportée, nommée au codage) : libellé
  « SDD run lot GOLDFISH-19 » sur une voie qui porte `GOLDFISH-11` →
  `['GOLDFISH-19']` ; « SDD run ticket GOLDFISH-11 » → `[]` ; « run GOLDFISH-11
  GOLDFISH-19 » → `['GOLDFISH-19']` (mutation : prédicat « aucun ticket de la
  voie » → `[]` → rouge) ; « Précons » → `[]` ; voie d'`etapes` et libellé qui
  cite un id → cet id ; id répété dans le libellé → une fois.
- **Sur dépôt temporaire** (helpers d'A13 ; ⚠️ le helper `page` passe toujours
  `--rapport` : la sortie **texte** se lit par `lancer([...])`) :
  `lancer(['page', …, '--conv', 'V1-b=run NAV-99'])` → code 0, la sortie porte
  la ligne `session à vérifier : « run NAV-99 » (V1-b) nomme NAV-99, la voie
  porte …`, **après** une ligne « à juger » et **avant** la ligne « dérives »
  quand elles existent (mutation : pousser la ligne après « dérives » → rouge) ;
  avec `--rapport`, `sessionsAVerifier` la porte et la page écrite garde
  `conversations` de la voie (mutation : en faire un `Refus` → rouge) ;
  `--conv "V1-b=Précons"` → aucune ligne, `sessionsAVerifier: []` ; le même
  `--conv` passé à `fermer` sur un plan terminé → la ligne est imprimée
  (mutation : calculer dans `verbeRendu` de `page` seulement → rouge).
- **Un seul motif d'id** : la source de `MOTIF_ID` (`render.mjs`) égale celle de
  `RE_TICKET` dans le script de `page.html` (lu comme A72/A73). Mutation :
  élargir `MOTIF_ID` seul → rouge.
- **`rapport`** : `sessionsAVerifier` présent et à `[]` par défaut. Si A12 (ou un
  autre cas) compare l'ensemble des clés de `rapport` en exact, il est invalidé
  et mis à jour dans le même commit — à constater au codage par
  `grep -n "rapport(" __tests__/suivi-render-coherence.test.js`.

## Vérification

1. `npm install` dans le worktree, puis `npm test` — suite complète, code de
   sortie lu directement, sans pipe.
2. Sur une copie au scratchpad d'un plan de `D:/whereismycard/.claude/suivi/`
   (choisi au codage), depuis le worktree :
   `node tools/suivi/render.mjs page --plan "<scratchpad>/<plan>.json" --main "D:/whereismycard" --home "<scratchpad>/home" --pull-ok --conv "<voie>=SDD run lot <id d'une autre voie>"`
   → la ligne « session à vérifier » nomme cet id ; le même appel avec un id de
   la voie → aucune ligne.

## Challenge

Challenge du 2026-10-31, dosage 2 (lentilles archi et sceptique), lot SKILL-214,
SKILL-215. Numérotation unique sur le lot ; les objections de ce ticket :

- **3 — titre qui décrit le prédicat écarté** (sceptique). **Révisée** : titre
  aligné par `backlog set` sur le prédicat de P7. Préco acceptée par
  l'utilisateur.
- **11 — `sessionsAVerifier` perdu sur le chemin nominal en `--rapport`
  (Étape 3)** (les deux). **Révisée** : l'Étape 3 le remet en lignes. Préco non
  contestée.
- **12 — clause « l'Étape 7, s'il énumère » sur un fait déjà tranché** (les
  deux). **Révisée** : clause ferme sur l'Étape 7 et son paragraphe
  `--rapport`. Préco non contestée.
- **13 — prédicat recopié page / source sans garde** (archi). **Révisée** :
  test d'égalité de `MOTIF_ID` et `RE_TICKET`. Préco non contestée.
- **14 — tests sans `lancer`, sans ordre des lignes, sans autre verbe** (les
  deux). **Révisée**. Préco non contestée.
- **15 — repère de ligne périmé dans § Problème** (sceptique). **Révisée**.
  Préco non contestée.
