---
id: SKILL-193
title: CLAUDE.md global : une suite donnée par l'utilisateur, ou l'appel d'un skill, vaut feu vert — ne rendre la main qu'aux points prévus
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-24
---

# SKILL-193

## Problème

Ouvert par `/reflect` le 2026-10-24. L'agent rend la main sans raison au milieu
d'une suite que l'utilisateur a déjà donnée : il redemande l'accord d'une étape
convenue, s'arrête entre deux skills, ou annonce l'étape suivante puis termine son
tour. Le `CLAUDE.md` global, § Comportement — séquences d'instructions convenues,
interdit de **dévier** ou d'**ajouter** une étape, mais ne dit nulle part que la
suite convenue, ou l'appel explicite d'un skill, **vaut feu vert** et qu'on enchaîne.

23 occurrences dans 10 candidats du pool global, rangés après absorption dans
`$HOME/.claude/memory/_mines/2026-10-24/` (hors de la mine) :
`candidate-recap-defaut-oui-traite-comme-bloquant` (n=6),
`candidate-confirmation-apres-le-go` (n=2), `candidate_stop_before_agreed_step`
(n=3), `candidate_announce_then_yield_instead_of_executing` (n=3),
`candidate_skill_invocation_is_the_goahead` (n=2),
`candidate_mature_recap_blocking_gate` (n=2),
`candidate_sdd_run_ticket_recap_blocking`,
`candidate-gate-cross-repo-reposee-a-chaque-maillon` (« ces gate me saoulent »),
`candidate-rend-la-main-apres-avoir-annonce-la-suite` (« Pourquoi tu
t'arrêtes ? »), `candidate-recap-barriere-inobservable-en-un-tour` (n=2).

**Ce qui a déjà été corrigé, et ce qui ne l'est pas.** La plupart de ces occurrences
(entre le 2026-08-24 et le 2026-09-25) visaient des récaps « défaut oui » **dans les
skills**, que SKILL-134, 139, 141, 149 et 153 ont retirés ou rendus non
interrogatifs : plus aucun skill ne porte de « défaut oui ». Constat :
`grep -n "défaut oui\|(défaut « oui »)" commands/*.md` ne rend rien ; les seuls
`(oui / non)` restants sont des gates sur signal (`grep -n "(oui / non)" commands/*.md`).
Les occurrences **postérieures** à ces correctifs sont toutes **hors des skills** :
`candidate_stop_before_agreed_step`, le 2026-09-29 (une question de l'utilisateur
pendant le cycle prise pour un arrêt), le 2026-10-04, le 2026-10-09 et le 2026-10-15
(`/deploy` arrêté avant le push pour une question que le skill ne pose pas). Constat :
`grep -n "2026-09-29\|2026-10" "$HOME/.claude/memory/_mines/2026-10-24/candidate_stop_before_agreed_step.md"`.
C'est ce trou-là que le ticket ferme : entre les étapes, là où aucun instrument
n'exige de question.

## Décision

**D1 — Une puce de plus dans § Comportement du `CLAUDE.md` global**, placée **après**
« Challenger, oui — mais EN AMONT » et **avant** « Une étape « attendre » veut dire
attendre », au texte :

> - **Une suite que l'utilisateur a donnée, ou l'appel explicite d'un skill, vaut
>   feu vert.** On en enchaîne les étapes sans redemander l'accord. On ne rend la
>   main qu'aux points que la suite ou le skill prévoient : une question (gate,
>   arbitrage, choix que l'utilisateur s'est réservé), un arrêt écrit (échec,
>   anomalie), une attente (un agent ou une commande en arrière-plan, une étape
>   « attendre »). Une question de l'utilisateur en cours de route appelle une
>   réponse en mots ; si elle met en doute l'étape suivante, on attend sa réponse
>   avant de la jouer.

Texte retenu par l'utilisateur à la maturation du 2026-10-24 (§ Challenge, point 3).
Il nomme les **trois** sortes de fin de tour légitimes, pour coïncider avec les
listes fermées des skills : la question, l'arrêt écrit (le STOP d'anomalie de
`/sdd-run-ticket` et de `/sdd-run-lot`, items 4 et « Un arrêt sans question »),
l'attente (item 3 de la liste fermée de `/sdd-run-ticket`, dont la pause de
SKILL-162). Constat :
`grep -n "Où ton tour se termine" -A12 commands/sdd-run-ticket.md`. « Une suite que
l'utilisateur a donnée » borne la règle à l'utilisateur : le mode d'emploi qu'un
orchestrateur remet à un sous-agent n'est pas une suite convenue au sens de cette
puce.

**D2 — La puce ne touche à aucune autre, et ne contredit ni l'une ni l'autre.**
« Une étape « attendre » veut dire attendre » reste : l'attente est l'une des trois
fins de tour que la puce nomme. « Ne pas fabriquer d'urgence » reste aussi : une
inquiétude de l'utilisateur reçoit des mots (les deux puces le disent), et quand
elle porte sur l'étape suivante, la nouvelle puce dit d'attendre sa réponse — ce
qui ne prend pas la main sur ce qu'il s'est réservé de décider.

**D3 — Rien n'est retouché dans les skills.** Leurs gates, leurs arrêts écrits et
leurs attentes sont exactement les points où la puce autorise à rendre la main.

## Portée

Fichiers touchés, tous dans `claude-config` :

1. `CLAUDE.md` (le global, à la racine du dépôt) : la puce de D1, au point de D1.
   Constat de la section et de l'ordre de ses puces :
   `awk '/^## Comportement/{f=1} /^## Workflow obligatoire/{f=0} f' CLAUDE.md`.
2. `__tests__/skill-size-ceiling-coherence.test.js`, `PLAFOND_CLAUDE_MD` :
   `CLAUDE.md` est **exactement** au plafond aujourd'hui (constaté le 2026-10-24 :
   13 589 octets LF pour `PLAFOND_CLAUDE_MD = 13589`). Moyens :
   `node -e "console.log(Buffer.byteLength(require('fs').readFileSync('CLAUDE.md','utf8').replace(/\r\n/g,'\n')))"`
   et `grep -n "const PLAFOND_CLAUDE_MD" __tests__/skill-size-ceiling-coherence.test.js`.
   La puce le franchit : le plafond est **re-mesuré exactement** sur le fichier
   écrit, dans le même commit, avec un commentaire daté qui nomme SKILL-193 — même
   doctrine de marge nulle que les rehaussements précédents (son commentaire en
   cite la lignée). Alternative écartée : loger la règle ailleurs (`rules/`, un
   skill) — elle vaut pour toute session, et seul le `CLAUDE.md` global est chargé
   partout.
3. `__tests__/sequence-convenue-coherence.test.js` — fichier **neuf**, nommé
   d'après son sujet (la règle de la suite convenue), jamais d'après ce ticket.

## Hors-scope

- Les skills et leurs gates (D3).
- Le `CLAUDE.md` des projets : la règle est globale.
- La mémoire durable `feedback_pas_d_encadre.md` (fin de tour sans encadré) : une
  autre friction.

## Tests

Dans `__tests__/sequence-convenue-coherence.test.js`, sur la section
`## Comportement — séquences d'instructions convenues` de `CLAUDE.md` — bornée de
son titre au titre `##` suivant —, chaque `it` avec sa mutation-témoin en
commentaire, rejouée avant commit :

Les phrases attendues sont déclarées **en dur** dans le test, assertées sur la puce
**aplatie** (retours à la ligne et indentation réduits à une espace), jamais un mot
isolé :

- **Cas 1** — la section porte une puce qui commence par
  `**Une suite que l'utilisateur a donnée, ou l'appel explicite d'un skill, vaut feu vert.**`.
  Témoin : retirer la puce → rouge.
- **Cas 2** — la puce contient chacune des phrases
  `une question (gate, arbitrage, choix que l'utilisateur s'est réservé)`,
  `un arrêt écrit (échec, anomalie)`,
  `une attente (un agent ou une commande en arrière-plan, une étape « attendre »)`,
  `appelle une réponse en mots` et
  `on attend sa réponse avant de la jouer` (D1). Témoin : retirer
  `un arrêt écrit (échec, anomalie)` → rouge ; retirer `gate, ` de la première
  phrase → rouge.
- **Cas 3** — ordre : la section porte, dans cet ordre, les puces
  « Challenger, oui », « Une suite que l'utilisateur a donnée », « Une étape
  « attendre » » et « Ne pas fabriquer d'urgence » (D1, D2). Témoin : supprimer la
  puce « attendre » → rouge ; placer la nouvelle puce en dernier → rouge. Un test de
  texte ne prouve pas que deux puces ne se contredisent pas : c'est le texte de D1
  qui règle ce point, et le cas 2 en asserte les phrases.
- **Cas 4** — la puce est **hors** de toute autre section : elle n'apparaît qu'une
  fois dans `CLAUDE.md`. Témoin : la dupliquer sous `## Workflow obligatoire (SDD)`
  → rouge.

Hors de ce fichier :

- `__tests__/skill-size-ceiling-coherence.test.js` : vert avec `PLAFOND_CLAUDE_MD`
  re-mesuré (Portée, point 2) ;
- les autres tests restent verts sans retouche. `grep -ln "CLAUDE.md" __tests__/*.js`
  rend douze fichiers, mais trois seulement **lisent** le `CLAUDE.md` du dépôt : ce
  plafond, `decoupe-fichier-coherence` (§ Découper un fichier et sa place) et
  `commands-shape-coherence` (les sept titres de maturation sous § Workflow
  obligatoire) ; les neuf autres ne font que citer le nom dans du texte. Constat :
  `grep -cE "(readNormalized|readFileSync|join)\([^)]*'CLAUDE\.md'|CLAUDE_FILE|= 'CLAUDE.md'" __tests__/*.js`.
  Aucun des trois ne lit § Comportement :
  `grep -n "Comportement\|Challenger, oui\|fabriquer d'urgence" __tests__/*.js` ne
  rend qu'une ligne, dans `suivi-shape-coherence.test.js` (une cellule « Comportement »
  d'un tableau de `/suivi`, sans rapport avec `CLAUDE.md`).

## Vérification

Depuis le worktree de l'implémenteur (`<home>/claude-config-wt/<nom>`, hors de
l'arborescence de `claude-config`) : `npm install` d'abord, préalable explicite du
`CLAUDE.md` global pour ce dépôt. Puis :

```bash
npx vitest run __tests__/sequence-convenue-coherence.test.js __tests__/skill-size-ceiling-coherence.test.js
```

```bash
npm test
```

Vérification à l'usage : la règle porte sur un comportement, que seuls des tests de
texte couvrent. Critère : au premier `/reflect` après la livraison, compter les
nouveaux candidats de cette famille (arrêt entre deux étapes d'une suite donnée,
accord redemandé) capturés **après** la date de livraison. Zéro sur plusieurs
semaines d'usage : la règle tient. Au moins deux : la règle est lue et pas suivie,
et il faudra un garde mécanique plutôt qu'une phrase de plus.

## Challenge

### Maturation du 2026-10-24

Cas 2 (lentilles archi et sceptique), lot SKILL-162 + SKILL-193. Numérotation unique
pour le lot ; les points 1, 2, 4 à 14 visent SKILL-162 et sont consignés dans sa
spec, le point 19 vise le lot (consigné dans SKILL-162).

3. **La puce ne reconnaissait que les arrêts à question**, oubliait les arrêts écrits
   (STOP d'anomalie) et les attentes, et « un obstacle réel se signale en exécutant
   ce qui reste possible » aurait poussé `/sdd-run-lot` à enchaîner après un STOP ;
   la frontière avec « Ne pas fabriquer d'urgence » n'était écrite que dans la spec ;
   la règle ne disait pas qui donne la suite (un sous-agent pourrait lire son mode
   d'emploi comme une suite convenue) — les deux challengers. → **Tranchée par
   l'utilisateur : texte révisé** (D1), qui nomme les trois fins de tour légitimes,
   borne la règle à une suite donnée par l'utilisateur, et dit d'attendre sa réponse
   quand sa question met en doute l'étape suivante ; D2 et D3 réécrits.
15. **Cas 2 satisfait par le seul mot « gate »** (sceptique). → Révisée (préco non
    contestée) : phrases entières déclarées en dur, sur la puce aplatie.
16. **Liste des tests qui lisent `CLAUDE.md` incomplète, moyen de constat qui ne la
    prouve pas** (archi). → Révisée (préco non contestée), § Tests « Hors de ce
    fichier ».
17. **Aucun critère à l'usage** (sceptique). → Révisée (préco non contestée),
    § Vérification.
18. **Le cas 3 teste l'ordre, pas la non-contradiction** (les deux challengers). →
    Défendue (préco non contestée) : un test de texte ne prouve pas une
    non-contradiction ; c'est le texte révisé de D1 qui la règle, et le cas 2 en
    asserte les phrases.

