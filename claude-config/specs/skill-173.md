---
id: SKILL-173
title: mature : sortir l'historique caduc et les branches conditionnelles (spawn challenger, inventaire, gate d'ouverture)
type: ticket
status: shipped
priority: should
blockedBy: SKILL-171
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-15
---

# SKILL-173

## Problème

Même constat de coût que SKILL-170 (la relecture du contexte domine). `commands/mature.md`
pèse 64 Ko (`wc -c`). `/sdd-run-lot` l'invoque **une fois par lot** (pas par ticket),
mais il séjourne ensuite dans le contexte de toute la passe.

Fréquences sur les 234 passes `kind: spawn` de `~/sdd-metrics/challenges/**/*.json`
(constat du 2026-10-14) : `challengers` = 0 dans 139 passes (59 %), 1 dans 15, 2 dans
77, 3 dans 3 ; `mode: cross-repo` dans 16 (7 %) ; `floorApplied` dans 5 ; `lotSize`
moyen 1,5.

Texte candidat (tailles par titre `##`/`###`, `awk`) :

| Sous-section | Taille | Inutilisée dans |
|---|---|---|
| 5 › « Deux conventions héritées d'un skill d'orchestration désormais caduc (SKILL-99) » | 1,7 Ko | toujours (historique) |
| 5.5 › Spawn + Template figé du prompt challenger + Arbitrage | 6,8 Ko | 59 % (aucun challenger) |
| 5 › « Profondeur ≥ 2 — une section `## Inventaire` » | 2,5 Ko | fréquence à établir — `floorApplied` ne la mesure pas directement |
| 4 › « Régime (d) » + « Le ticket traitant » | 3,4 Ko | fréquence inconnue |

Restent dans le tronc : Dosage (il faut le calculer pour savoir qu'il vaut 0),
Barrière, Mesure (écrite même à 0 challenger).

## Décision

Tranchée à la maturation (2026-10-15) : voir § Portée. Retenus de l'orientation
du 2026-10-14 : les branches conditionnelles sorties en fichiers d'étape, les
deux fréquences établies avant le découpage (ci-dessous), les tests repointés.
**Écartés**, motifs en D2 et D4 : la liste de fichiers émise par un outil ; la
sortie des deux conventions de l'Étape 5.

**Les deux fréquences inconnues, établies** (constat du 2026-10-15), sur les sept
dépôts backlog-as-data de `$HOME` — ceux qui portent `backlog.json` **et**
`specs/` (`for d in ~/*/ ~/.claude/; do [ -f "$d/backlog.json" ] && [ -d "$d/specs" ] && echo "$d"; done`) :

- **profondeur `2+`** (la section `## Inventaire`) : 41 des 848 tickets
  maturés, soit ~5 % ; 24 / 158 (15 %) dans `claude-config` seul ;
- **régime (d)** (ouverture d'un `SKILL-NN` sur diagnostic `aucun`) : 3 specs
  en tout (`grep -rlE "^\*?\*?[Dd]iagnostic.*\baucun\b" <dépôt>/specs` —
  `skill-95`, `skill-101`, `perf-cpu-08`). Le **ticket traitant** ne se compte
  pas séparément : un marqueur `→ Traitée par` ne dit pas si le traitant a été
  ouvert par l'arbitrage (`new`) ou existait déjà. Borne haute : les passes
  dont le lot porte une escalade ouverte (Étape 2), minorité des passes.

Moyen de constat de la profondeur — `node prof.js <dépôt>…` depuis `$HOME`,
avec ce script ; il rejoue la marche de la sonde d'origine de `/mature`
(§ Étape 1 : marqueurs ancrés, profondeur bornée à 2 sauts) et compte un ticket
« maturé » quand son frontmatter porte `matured:` :

```js
const fs = require('fs'), path = require('path');
const reBy = /^→ Traitée par ([A-Z][A-Z0-9]*-[0-9]+) \([0-9]{4}-[0-9]{2}-[0-9]{2}\)\.$/;
for (const root of process.argv.slice(2)) {
  const dir = path.join(root, 'specs'), mat = [], by = {};
  for (const nom of fs.readdirSync(dir, { recursive: true })) {
    if (typeof nom !== 'string' || !nom.endsWith('.md')) continue;
    const txt = fs.readFileSync(path.join(dir, nom), 'utf8');
    const fm = (txt.match(/^---\r?\n([\s\S]*?)\r?\n---/) || [])[1];
    if (!fm || !/^type:\s*ticket/m.test(fm)) continue;
    const id = (fm.match(/^id:\s*"?([^"\r\n]+)"?/m) || [])[1];
    if (/^\s+matured:/m.test(fm)) mat.push(id);
    for (const l of txt.split(/\r?\n/)) { const b = l.match(reBy); if (b) (by[b[1]] ||= []).push(id); }
  }
  const prof = (id, vu = new Set()) => vu.has(id) ? 0 :
    (vu.add(id), Math.max(0, ...(by[id] || []).map((p) => 1 + prof(p, vu))));
  const n2 = mat.filter((i) => prof(i) >= 2).length;
  console.log(root, 'maturés', mat.length, 'profondeur 2+', n2);
}
```

## Portée

Dans le dépôt `claude-config` (`$HOME/.claude`). `/mature` garde **toutes** ses
règles : ce ticket **déplace** du texte, n'en change aucune règle, et n'ajoute
qu'une ligne de compte au bandeau (D5).

- **D1 — trois fichiers d'étape neufs, sous `steps/`.** Chacun s'ouvre sur un
  titre `##` (O1 de `__tests__/commands-shape-coherence.test.js` accepte `#` à
  `###` ; `##` est prescrit ici, au modèle des trois `steps/*.md` existants) et
  porte le corps des sous-sections déplacées **verbatim**, à trois exceptions
  près, et elles seules : les déictiques de lieu (D3), les phrases dont la
  vérité dépend du fichier qui les porte (ci-dessous), et le paragraphe de
  substitutions (D6).

  | Fichier | Corps déplacé (sous-sections de `commands/mature.md`) | Condition de lecture |
  |---|---|---|
  | `steps/mature-challenge.md` | Étape 5.5 › « Spawn », « Template figé du prompt challenger », « Arbitrage — gardé, pas perdu avec la conversation » | le dosage décidé vaut **1, 2 ou 3** (plancher compris) |
  | `steps/mature-inventaire.md` | Étape 5 › « Profondeur ≥ 2 — une section `## Inventaire` avant le geste local » | `<PROFONDEUR>` vaut `2+` pour au moins un ticket du lot |
  | `steps/mature-ouverture.md` | Étape 4 › « Régime (d) — l'id du `SKILL-NN` est alloué au moment de l'ouverture », « Le ticket traitant — ouvert par l'arbitrage, pas par une gate » | un arbitrage de l'Étape 3 ferme en régime (d), **ou** produit du travail qui exige un ticket traitant |

  Phrase dépendante du lieu, constatée à la maturation : le corps de
  l'inventaire affirme que MAT4 et MAT60 rougissent sur une reprise de titre de
  contrôle « dans **ce fichier-ci** ». Elle est réécrite pour rester vraie
  **après** le geste 6 (qui étend MAT4/MAT60 aux fichiers d'étape) : elle nomme
  les fichiers que ces gardes lisent. Toute autre phrase de ce type que
  l'implémenteur constate suit la même règle et est nommée dans son rapport.

  Restent dans le tronc, parce que chaque passe les exécute : Barrière, Dosage
  et Mesure de l'Étape 5.5 ; le tableau de l'Étape 4, son paragraphe « sur
  place » et ses deux commandes `escalations close` ; tout le § Récap avant
  effets de bord.

- **D2 — un pointeur par fichier, critère en prose, aucune liste émise par un
  outil.** Chaque corps déplacé laisse dans le tronc un titre `###` qui nomme le
  passage, et sous lui un **pointeur** au modèle de ceux de
  `commands/sdd-run-ticket.md` (`grep -n "Pointeur — lecture conditionnelle"
  commands/sdd-run-ticket.md`), qui s'ouvre sur ce même gras : la condition de
  D1 ; la commande `node -e` qui résout le chemin par `homedir()` ; l'ordre de
  le lire **en entier** avec `Read` ; le STOP « ⛔ Si tu ne peux pas lire ce
  fichier, **ARRÊTE-TOI et signale-le** ». Aucun chemin littéral `$HOME/…` ou
  `~/…` vers le fichier d'étape dans le pointeur (`Read` n'expanse ni l'un ni
  l'autre). Le pointeur, c'est-à-dire la section sous ce titre, tient en ≤ 20
  lignes non vides (borne de `POINTEUR_MAX_LIGNES` de `/sdd-run-ticket`).

  Pas de champ `steps` : le mécanisme de SKILL-171 confronte la prose à une
  liste qu'un outil calcule **avant** la lecture, et aucune des trois conditions
  n'est connue d'un outil à ce moment-là — le dosage est une lecture sémantique
  de l'orchestrateur (`challenges.mjs spawn` s'appelle **après** le spawn,
  § Mesure), la profondeur sort d'une sonde `node -e` écrite dans le skill,
  l'ouverture d'un ticket sort d'un arbitrage. C'est le régime de
  `steps/escalades.md` (D2 de `specs/skill-171.md`). Ce qui en tient lieu : D5.

- **D3 — renvois, dans les deux sens.** (a) **Tronc → corps déplacé** :
  « le prompt du challenger (ci-dessous) » de la Barrière, « la ligne porteuse
  du template ci-dessous » du plancher, « l'arbitrage des objections
  (ci-dessus, « Arbitrage ») » de la Mesure, les renvois de la sonde et du
  § Substitutions vers « le template de l'Étape 5.5 », le régime (d) ou le
  ticket traitant — chacun nomme le fichier d'étape. (b) **Corps déplacé →
  tronc** : « le `--by` de `escalations close` ci-dessus », « la colonne de
  droite du tableau ci-dessus », « (§ Substitutions) », « le § Récap dit
  lesquels », et leurs pareils — chacun nomme `commands/mature.md` et sa
  section (« § Étape 4, tableau de la gate de fermeture »). Aucun
  « ci-dessus/ci-dessous », avec ou sans `§`, ne désigne plus un texte situé
  dans l'autre fichier. Moyen : `grep -n "ci-dessus\|ci-dessous" commands/mature.md steps/mature-*.md`,
  relu entrée par entrée. Un fichier d'étape se lit **sans deviner** : chaque
  renvoi au tronc nomme son fichier et sa section, que l'orchestrateur a en
  contexte puisqu'il lit le fichier d'étape depuis ce skill (même régime que
  `steps/escalades.md` → « Étape 6.6.5 »).

- **D4 — l'historique sort, les conventions restent.** Les deux conventions de
  l'Étape 5 (« Spec livrée = compte rendu daté » et « Fichier de test neuf »)
  sont **vivantes** : `rules/maturation.md` et ses projections citent le
  bandeau de supersession à `commands/mature.md`, § Étape 5
  (`grep -n "mature.md\`, § Étape 5" rules/maturation.md prompts/*.md`), et leur
  condition (« dès que la situation se présente ») ne se reconnaît qu'en
  connaissant la convention : elles **restent** dans l'Étape 5. Ce qui sort :
  - le titre perd « héritées d'un skill d'orchestration désormais caduc
    (SKILL-99) » — nouveau titre au choix de l'implémenteur, pourvu qu'il nomme
    les deux conventions ;
  - l'intro de l'Étape 5.5 perd « Repris d'un skill d'orchestration désormais
    caduc (SKILL-99) : » ;
  - la fin du paragraphe « ⛔ Rien de LA MÉTHODE… » (« ⚠️ Cet absolu ne porte
    QUE sur `rules/maturation.md` — il ne dit rien du sous-titre suivant, qui
    hérite d'un skill DIFFÉRENT (SKILL-57, désormais caduc), pas de la
    méthode. ») devient : « ⚠️ Cet absolu ne porte QUE sur
    `rules/maturation.md` : les deux conventions du sous-titre suivant ne sont
    pas la méthode, et leur domicile est ici. »

- **D5 — une ligne `Étapes lues` au bandeau.** Les trois conditions sont
  connues **avant** le rendu du bandeau du § Récap avant effets de bord (le
  dosage y est affiché, la profondeur vient de l'Étape 1, les arbitrages de
  l'Étape 3 précèdent le bandeau), et lire un fichier n'est pas une mutation :
  l'orchestrateur lit chaque fichier d'étape dont la condition tient **avant**
  de rendre le bandeau. Celui-ci gagne une ligne `Étapes lues : <les fichiers
  effectivement lus, ou « aucune »>`, qu'il ne remplit qu'avec les fichiers
  **lus** ; un fichier dont la condition tient et qui n'a pas été lu y apparaît
  marqué `non lu`, jamais omis — pendant de l'Étape 7 de `/sdd-run-ticket`.
  La ligne ne s'ajoute pas à la liste fermée des signaux de la gate : elle
  n'arme rien.

- **D6 — substitutions des fichiers d'étape.** F3 de `commands-shape`
  (placeholder déclaré dans un paragraphe « Substitutions » du **même**
  fichier, et utilisé hors de sa déclaration ; `grep -n "F3" __tests__/commands-shape-coherence.test.js`)
  parcourt `steps/`. Règle :
  - un trou utilisé **seulement** dans un fichier d'étape (constat à
    l'implémentation : `<CHEMINS_SPECS>`, présent aujourd'hui à sa déclaration
    et dans le template seul — `grep -n "<CHEMINS_SPECS>" commands/mature.md`)
    **déménage** : sa définition quitte le § Substitutions du tronc pour le
    fichier d'étape, qui devient son domicile ;
  - un trou utilisé dans les deux reste **défini** dans le tronc ; le fichier
    d'étape le liste dans un paragraphe « **Substitutions déjà résolues à
    l'entrée de ce fichier** » (modèle des `steps/*.md` existants), qui le
    **nomme** et renvoie à `commands/mature.md`, § Substitutions, sans le
    redéfinir. La phrase « cette définition est la **seule** que ce skill pose »
    du tronc (`<DEPOT_OUVERTURE>`) reste vraie.

Gestes :

1. **`commands/mature.md`** — D1 à D6.
2. **`steps/mature-challenge.md`, `steps/mature-inventaire.md`,
   `steps/mature-ouverture.md`** — créés (D1, D3, D6).
3. **`__tests__/commands-shape-coherence.test.js`** — `STEPS_EXCEPTIONS`
   (`grep -n "const STEPS_EXCEPTIONS" __tests__/commands-shape-coherence.test.js`)
   gagne les trois chemins, avec un commentaire : consommateur `/mature`, hors
   du cycle de `/sdd-run-ticket` et de `stepsFor`. Sans cela R2 rougit — c'est
   la déclaration explicite que D2 de SKILL-171 exige de tout fichier neuf de
   `steps/`.
4. **`PLAFOND_STEPS`** (`__tests__/skill-size-ceiling-coherence.test.js`,
   `grep -n "const PLAFOND_STEPS" __tests__/skill-size-ceiling-coherence.test.js`)
   — mesure **récursive** de `steps/`, augmentée de la taille des trois
   fichiers. Rehaussé **à la taille mesurée** après rédaction définitive, par
   `npx vitest run skill-size-ceiling`, avec son entrée de commentaire datée
   (convention du fichier) ; jamais estimé par delta. Le commentaire dit que
   `steps/` porte désormais aussi les fichiers d'étape de `/mature`.
5. **`tools/sdd/points-d-arret.json`** — (a) chaque entrée dont `section`
   désigne une sous-section déplacée change de `fichier` pour le fichier
   d'étape, `section` égal au titre qu'elle y porte ; l'entrée de la section des
   deux conventions suit son nouveau titre (D4). Moyen :
   `grep -n "Régime (d)\|Deux conventions\|Profondeur ≥ 2\|### Spawn\|Template figé\|Arbitrage — gardé" tools/sdd/points-d-arret.json`.
   (b) **Trois entrées neuves**, une par pointeur, pour la ligne
   « ARRÊTE-TOI » : nature `anomalie`, au modèle des entrées des pointeurs de
   `/sdd-run-ticket` (`grep -n "fichier, \*\*ARRÊTE-TOI" tools/sdd/points-d-arret.json`).
   `__tests__/points-d-arret-coherence.test.js` scanne déjà `steps/` : une ligne
   attrapée par le filet et classée par aucune entrée y rougit.
6. **Les fichiers de `__tests__/` qui lisent `commands/mature.md`** — 11 à la
   maturation (`grep -rl "mature.md" __tests__/`). Trois régimes :
   - **assertion de présence** sur un passage déplacé : **repointée** vers son
     fichier d'étape, son fond inchangé — jamais relâchée, jamais supprimée. Le
     lieu se constate en rejouant la suite après les gestes 1 et 2 ;
   - **assertion d'absence** sur `commands/mature.md` entier — elle reste verte
     quand le texte part, sans plus rien garder : son périmètre **s'étend** aux
     trois `steps/mature-*.md`. Constatées à la maturation : MAT4 et MAT60
     (aucun titre de contrôle de `rules/maturation.md` recopié), MAT16 (aucun
     id littéral dans un bloc bash — le bloc `new "<NOUVEL_ID>"` part dans
     `steps/mature-ouverture.md`), R8 de `recap-bandeau-gate-coherence` (aucun
     « l'aval » hors gate). Les autres se trouvent en relisant chaque
     assertion portée sur `MATURE_FILE` entier (`grep -n "MATURE_FILE\|commands/mature.md" __tests__/*.js`) ;
   - **borne de découpe** qui disparaît — un `sectionEntre(…, début, fin)` dont
     la borne était un titre déplacé (constaté : MAT59, `plancher()`, borne de
     fin `### Spawn`) : la nouvelle borne est le titre du tronc qui suit
     désormais le passage (D2), **jamais** la fin du fichier.

   L'extracteur du template figé est `templateFige` de
   `__tests__/mature-skill-coherence.test.js` (`grep -n "templateFige" __tests__/mature-skill-coherence.test.js`) :
   il lit le template dans `steps/mature-challenge.md`.
7. **Tests neufs** — § Tests.

## Hors-scope

- **Une liste `steps` émise par un outil pour `/mature`** (D2) : aucune des
  trois conditions n'est connue d'un outil avant la lecture. La rendre connue
  supposerait de déplacer l'appel `challenges.mjs spawn` avant le spawn (ce qui
  change ce que la fiche mesure, D3 de `specs/skill-151.md`) et de sortir la
  sonde en outil. Coût assumé : la ligne `Étapes lues` (D5) est déclarée par
  l'orchestrateur, sans contre-vérification par un outil.
- **Sortir d'autres passages** — la sonde (Étape 1), le § Récap, le tableau de
  l'Étape 4 : chaque passe les exécute. Séparer le quoi du pourquoi dans le
  tronc est SKILL-174.
- **Sortir les deux conventions de l'Étape 5** (D4).
- **Un plafond de taille sur `commands/mature.md`** : aucun aujourd'hui
  (`grep -n "PLAFOND_[A-Z_]* = " __tests__/skill-size-ceiling-coherence.test.js`),
  et SKILL-174 réécrit le tronc juste après — un plafond posé ici serait
  re-mesuré par lui. La ré-inflation du tronc est gardée par MS3 (ancres
  absentes du tronc) et par la borne des pointeurs (MS4), pas par un plafond.
- **Une mesure de gain `cacheRead`** : le gain se constate par `wc -c`
  (§ Vérification 4) ; aucun chiffre n'est visé, aucun test ne le fige.
- **Specs livrées** qui citent les sous-sections déplacées à leur ancien lieu
  (`specs/skill-99.md`, `specs/skill-140.md`…) : comptes rendus datés, aucun
  bandeau — le ticket ne supersède aucune de leurs décisions.

## Tests

Les comparaisons de texte de ce § se font sur du texte **aplati** : retours à
la ligne et blancs consécutifs réduits à une espace, `**` retirés — au modèle
d'`etape5Plat()` de `__tests__/mature-skill-coherence.test.js`.

**`__tests__/mature-skill-coherence.test.js`** (sujet : `commands/mature.md`) — un
`describe` neuf sur les fichiers d'étape de `/mature`, piloté par une table
unique `{ fichier, titreRe, conditionRe, ancreCorps }` aux trois entrées de D1 :

- **MS1** — chaque fichier existe sous `steps/`, n'est pas vide, et sa première
  ligne non vide est un titre `##`.
- **MS2** — la section du pointeur (titre `titreRe` du tronc) nomme le chemin
  du fichier et énonce sa condition. `conditionRe` : challenge
  `/cas\s*[123]|1, 2 ou 3/` ; inventaire `/<PROFONDEUR>`?\s*vaut\s*`?2\+/` ;
  ouverture `/régime \(d\)/` **et** `/ticket traitant/`.
- **MS3** — l'`ancreCorps` est **absente** du tronc et **présente** dans son
  fichier d'étape (texte aplati) : `Tu es un challenger VIERGE` (template),
  `armer sur le calcul, relâcher par l'écrit` (inventaire),
  `re-constater puis rejouer` (ouverture). L'implémenteur constate, sur le
  skill d'**avant** et en texte aplati, que chaque ancre y figure exactement une
  fois ; une ancre absente ou non unique est remplacée par une autre phrase du
  même corps, nommée dans son rapport.
- **MS4** — chaque pointeur porte `ARRÊTE-TOI`, la résolution par `homedir()`,
  aucun chemin littéral `$HOME/` ou `~/` vers `steps/`, et tient en ≤ 20 lignes
  non vides.
- **MS5** — D4 : le tronc ne contient plus « désormais caduc (SKILL-99) », ni
  « Repris d'un skill d'orchestration », ni « SKILL-57 » ; les deux conventions
  restent dans l'Étape 5 (MAT30, non-régression).
- **MS6** — `steps/mature-challenge.md` et `steps/mature-inventaire.md` portent
  chacun le renvoi « Récap avant effets de bord » de leur phrase « ⛔ Cette
  écriture est une mutation » (ce que MAT15 gardait dans le tronc).
- **MS7** — D5 : le bandeau du § Récap avant effets de bord porte une ligne
  `Étapes lues :`, et la prose qui la règle contient `non lu`.
- **MS8** — D6 : `<CHEMINS_SPECS>` n'est plus défini dans le § Substitutions
  du tronc ; chaque fichier d'étape porte un paragraphe « Substitutions » (F3
  vert dans les deux sens sur les quatre fichiers).

**`__tests__/commands-shape-coherence.test.js`** — R2 vert avec les trois
chemins dans `STEPS_EXCEPTIONS` (geste 3) ; F3 vert (D6) ; les gardes O1 qui
parcourent `stepsMarkdownFiles()` (titre d'ouverture, aucun « voir le skill »,
aucun « § ci-dessus/ci-dessous » nu, deixis des `APPEL:`) s'appliquent aux trois
fichiers neufs **sans retouche**.

Mutations-témoins, rejouées par l'implémenteur : remettre le template dans le
tronc → MS3 rouge ; retirer le pointeur de l'inventaire → MS2 rouge ; inverser
la condition du pointeur de challenge en « cas 0 » → MS2 rouge ; écrire
`$HOME/.claude/steps/mature-challenge.md` dans son pointeur → MS4 rouge ;
remettre `new "SKILL-NN"` dans le bloc bash de `steps/mature-ouverture.md` →
MAT16 rouge ; recopier un titre de contrôle dans `steps/mature-inventaire.md` →
MAT4 rouge ; retirer un chemin de `STEPS_EXCEPTIONS` → R2 rouge ; retirer la
ligne `Étapes lues` → MS7 rouge ; remettre « (SKILL-99) » dans le titre des
conventions → MS5 rouge.

Non-régression : MAT22 à MAT31, MAT15, MAT59 et les familles de
`mature-skill-coherence` qui portent sur Spawn, Template, Arbitrage, Inventaire,
régime (d) et ticket traitant restent vertes **sur le même fond**, repointées ou
étendues (geste 6) ; `points-d-arret-coherence` vert avec le registre suivi
(geste 5) ; `recap-bandeau-gate-coherence` vert avec la ligne de D5 (sa table de
lignes du bandeau, si elle en a une, gagne `Étapes lues`) ; `PLAFOND_STEPS` est
le seul plafond modifié (geste 4).

## Vérification

Dans le worktree d'implémentation de `claude-config` :

1. `npm install` — préalable explicite dans ce dépôt (`CLAUDE.md` global,
   § « Environnement de test ») ; constat :
   `node -e "console.log(require.resolve('vitest/package.json'))"`.
2. `npx vitest run mature-skill commands-shape points-d-arret skill-size-ceiling recap-bandeau-gate`
   — vert.
3. `npm test` — suite complète verte.
4. Taille avant/après, reportée au rapport — constat, pas cible :
   `git show main:commands/mature.md | wc -c` puis
   `wc -c commands/mature.md steps/mature-*.md`.

## Challenge

Cas 2 — deux challengers vierges (archi, sceptique), 2026-10-15. Objections
fusionnées sous une numérotation unique ; aucune n'était un choix produit ni ne
faisait subir de coût à l'utilisateur : toutes sont des **précos non
contestées**.

1. **Les assertions d'absence (MAT4, MAT16, MAT60, R8) cessent de garder le
   texte déplacé** (archi, sceptique) — **révisée** : geste 6, régime
   « assertion d'absence » étendu aux fichiers d'étape ; mutations-témoins MAT16
   et MAT4.
2. **« ce fichier-ci » du corps de l'inventaire devient faux** (archi,
   sceptique) — **révisée** : D1, exception au verbatim pour les phrases
   dépendantes du lieu.
3. **Renvois corps déplacé → tronc non traités** (archi, sceptique) —
   **révisée** : D3 (b).
4. **F3 rougit dans les deux sens, et contredit « définition unique »**
   (archi, sceptique) — **révisée** : D6, MS8.
5. **Lignes « ARRÊTE-TOI » neuves sans entrée au registre** (archi,
   sceptique) — **révisée** : geste 5 (b), nature `anomalie`.
6. **Ancre d'inventaire coupée par un retour à la ligne** (archi, sceptique) —
   **révisée** : texte aplati, ancre constatée unique sur le skill d'avant,
   remplacement si absente.
7. **MAT15 ne garde plus le renvoi au Récap des corps déplacés** (archi) —
   **révisée** : MS6.
8. **Garde d'autonomie calibrée sur `sdd-run-ticket.md`** (archi) —
   **défendue** : un fichier d'étape de `/mature` est lu depuis ce skill, en
   cours d'exécution ; ses renvois au tronc nomment fichier et section, que
   l'orchestrateur a en contexte (D3) — le régime de `steps/escalades.md`, dont
   le renvoi à l'Étape 6.6.5 est même testé. Interdire de nommer
   `commands/mature.md` interdirait D3 (b).
9. **Moyen `grep "QUATRE"` bruité** (archi, sceptique) — **révisée** :
   `templateFige` nommé (geste 6).
10. **Aucune trace qu'un fichier d'étape a été lu** (archi) — **révisée** : D5,
    ligne `Étapes lues` au bandeau, MS7 ; coût résiduel écrit au Hors-scope.
11. **Pointeur sans titre propre, non délimitable** (sceptique) — **révisée** :
    D2, un titre `###` reste dans le tronc, le pointeur est sa section.
12. **Ré-inflation du tronc non gardée** (sceptique) — **révisée** pour les
    pointeurs (≤ 20 lignes, MS4) ; **défendue** pour le plafond de
    `commands/mature.md` (Hors-scope : SKILL-174 réécrit le tronc).
13. **`PLAFOND_STEPS` mêle deux budgets** (sceptique) — **défendue** : un
    plafond détecte une croissance du dossier, quel que soit le fichier qui
    grossit ; c'est déjà le cas des trois fichiers qu'il couvre. Son
    commentaire nomme le nouveau consommateur (geste 4).
14. **`conditionRe` de MS2 trop lâche** (sceptique) — **révisée** : motifs
    précis, mutation-témoin « cas 0 ».
15. **MS4 n'interdit pas un chemin littéral** (sceptique) — **révisée** : D2,
    MS4.
16. **MAT59 perd sa borne `### Spawn`** (sceptique) — **révisée** : geste 6,
    régime « borne de découpe », jamais la fin du fichier.
17. **O1 accepte `#` à `###`, la clause disait `##`** (sceptique) —
    **révisée** : D1 dit ce que O1 garde et ce qui est prescrit ; MS1 garde
    `##`.
18. **Retirer « SKILL-57 » vide le paragraphe de son objet** (sceptique) —
    **révisée** : D4 donne la phrase de remplacement.
19. **Script de constat des fréquences non cité** (sceptique) — **révisée** :
    § Décision, script inline.
20. **« Avant » impossible à mesurer après coup** (sceptique) — **révisée** :
    Vérification 4, `git show main:…`.
