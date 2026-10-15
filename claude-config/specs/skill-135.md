---
id: SKILL-135
title: Borner la sortie de l orchestrateur aux frontieres de gate : le tour ne se clot pas sur une intention
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-09-25
---

# SKILL-135

## Problème

L'orchestrateur annonce l'action suivante — « je lance l'agrégation puis le
correcteur » — puis **termine son tour** au lieu de l'exécuter. Phrase déclarative, au
futur proche, **aucun point d'interrogation, aucun gabarit de récap impliqué** : ce
n'est pas le défaut de [SKILL-134](skill-134.md), et le traitement de SKILL-134 ne le
couvre pas.

**Occurrence constatée** — session `8b0faa77` (whereismycard, worktree
`cast-rate-bands-comparison-0a34ef`, branche `claude/perf-cpu-09-mature-send-sdd-4fbb1d`),
gate de PERF-CPU-14 :

```
19:08:51  [assistant]   registre dense : R = 11, le bloquant cité, sa conséquence
                        « Je lance l'agrégation puis le correcteur. »   ← fin du tour
19:15:45  [utilisateur] « pourquoi tu t'arrete ? note la friction »
19:15:50  [assistant]   « j'ai annoncé l'action et rendu la main au lieu de
                          l'exécuter. Deuxième fois aujourd'hui. »
```

Sept minutes perdues, et l'appel `Agent` d'agrégation part à 19:16:01 — après relance
humaine. Le candidat écrit dans la foulée
(`memory/candidates/candidate_announce_then_yield_instead_of_executing.md`) porte les
**deux** occurrences du jour ; un candidat antérieur,
`candidate-rend-la-main-apres-avoir-annonce-la-suite`, porte la même friction sur une
autre session.

**Ce que les remèdes déjà tentés ne font pas.** Le `CLAUDE.md` global le prescrit
déjà — « Challenger, oui — mais EN AMONT. Une fois qu'on est d'accord sur la suite
d'actions, on l'exécute précisément » — et il était chargé dans les deux occurrences.
Une mémoire durable est de la même classe : `candidate-relecteurs-serialises` (n=4,
dont deux récidives **avec le candidat chargé au `MEMORY.md` du projet**) a établi
qu'« une mémoire qui décrit le défaut ne le prévient pas : elle n'agit qu'à la
relecture, jamais au moment d'émettre ». Ni règle de plus, ni mémoire de plus.

**Le mécanisme, constaté dans le skill.** À cette frontière, `commands/sdd-run-ticket.md`
ne dit pas ce que l'orchestrateur **rend à l'utilisateur** : l'Étape 6.4 (l. 854)
prescrit deux commandes `git` et un contrôle de recevabilité `TOTAL:` ; l'Étape 6.4.5
(l. 883) prescrit de lire `steps/review-deep.md` et de recopier le bloc
`<!-- APPEL:aggregator -->`. **Aucune des deux ne prescrit de compte rendu narratif** —
le bloc dense de 19:08:51 est une sortie que l'agent a composée de lui-même, dans un
vide, et c'est cette composition qui a consommé le tour. Le candidat le formule ainsi :
« la rédaction du compte rendu se substitue à l'action qu'il annonce ».

Corollaire qui généralise : les étapes qui ont un **garde-fou constatable** (6.4 :
`git status` + `rev-parse` + `TOTAL:`) prescrivent aussi **leur sortie**. Celles qui
n'en ont pas laissent l'agent composer — et la prose close le tour.

Trois clauses proposées, à arbitrer à la maturation :

1. **L'étape nomme ce qu'elle rend, et c'est un état, pas un récit.** 6.4 et 6.4.5
   gagnent une ligne de sortie fermée (`R = <n> · worktree intact · HEAD <sha>`). Tout
   ce qui est narratif — contenu des findings, conséquences — appartient au registre
   de l'**Étape 6.6**, qui existe déjà pour ça et vient *après* le correcteur. Retire
   l'occasion à l'endroit exact où le défaut tire.
2. **Le tour ne se clôt pas sur une intention.** Clause de forme nommant le signal que
   le candidat a isolé : une étape de gate ne se termine jamais par une phrase au futur
   proche (« je lance… », « j'enchaîne… ») ; si la phrase est vraie, l'appel part dans
   le **même** message. ⚠️ Seule, cette clause est de la classe qui a déjà échoué — elle
   ne vaut que **portée par la clause 1**.
3. **Rendre le défaut constatable après coup.** Il ne laisse aucune trace dans les
   artefacts du cycle — même angle mort que `candidate-relecteurs-serialises`, « une
   gate qui ne coûte que du mur ne laisse pas de trace ». Mais il en laisse une dans le
   transcript : **un message assistant sans appel d'outil, suivi d'un message
   utilisateur réel, à une frontière d'étape**. Minable par `/improve-skill` (SKILL-19).
   Ça ne prévient rien — ça mesure, et sans mesure on ne saura pas si 1 et 2 marchent.

⚠️ Aucune des trois n'est un garde-fou mécanique : le harnais ne peut pas refuser un
tour qui se termine. La 1 est structurelle (retire l'occasion), la 2 déclarative, la 3
instrumentale. C'est ce que cette surface permet, et le dire fait partie du ticket.

⛔ À ne pas confondre avec le défaut **inverse** — agir sans aval. La frontière est
l'arbitrage : s'il y en a un à rendre, on s'arrête ; s'il n'y en a pas et que l'aval
est donné, on exécute.

### Re-constat du 2026-09-25 (maturation)

Moyens, depuis `$HOME/.claude` :
`grep -n "^## Étape 6.4" commands/sdd-run-ticket.md` ·
`grep -n "run_in_background" commands/sdd-run-ticket.md` ·
`node -e "…Buffer.byteLength(fs.readFileSync(f,'utf8'))…"` sur
`commands/sdd-run-ticket.md` et la somme de `steps/*.md`, comparé à
`PLAFOND_SKILL` / `PLAFOND_STEPS` de
`__tests__/skill-size-ceiling-coherence.test.js`.

1. **Les numéros de ligne ci-dessus ont bougé** : l'Étape 6.4 est désormais
   l. 897, l'Étape 6.4.5 l. 946. Aucun numéro de ligne n'est repris comme clause
   ci-dessous — les sites se désignent par leur **section**.
2. **Les deux fichiers à éditer sont à marge nulle** : `commands/sdd-run-ticket.md`
   pèse exactement `PLAFOND_SKILL`, `steps/` exactement `PLAFOND_STEPS`. Toute
   ligne ajoutée rougit S2 / le plafond de `steps/` — voir P4.
3. **Le défaut a quatre occurrences constatées, pas deux**, et deux seulement
   tombent à la frontière 6.4 → 6.4.5 (PERF-CPU-14, INFRA-60). Les deux autres
   (candidat `candidate_announce_then_yield_instead_of_executing`) : entre
   `/mature` et `/sdd-run-ticket` (PERF-CPU-12), et à la **fin** d'un cycle
   quand la consigne en demandait un suivant (INFRA-64 → INFRA-65, « Je lance
   INFRA-65 (vague 2). »). La clause 1 seule n'en couvre que la moitié — d'où D2.
4. **Deux agents sont lancés en background** (`run_in_background: true`) :
   l'implémenteur (Étape 6) et le correcteur (Étape 6.5). Attendre leur
   notification est un point légitime où le tour se termine — D2 le nomme.

## Décision

Arbitrage du 2026-09-25, option **B** retenue sur trois (A : les trois clauses
telles quelles ; C : B plus la clause 3 dans ce ticket).

### D1 — Clause 1 retenue : 6.4 et 6.4.5 rendent un état, pas un récit

Les Étapes 6.4 et 6.4.5 gagnent chacune une **ligne de sortie fermée**, écrite
en gabarit, et une consigne : cette ligne est **tout** ce que l'étape rend à
l'utilisateur sur son chemin nominal, et **l'appel de l'étape suivante part
dans le même message**. Le contenu des findings, leurs conséquences, tout ce
qui est narratif appartient au registre de l'**Étape 6.6**.

Sur le chemin **STOP** (6.4 : `dirty`/`headIsShaImpl` défavorable ou constat
impossible ; 6.4.5 : contrôle 1 ou 2 en échec), la ligne fermée **n'est pas
rendue** : c'est le signalement du STOP, déjà prescrit par ces étapes, qui
sort. Le rapport irrecevable de 6.4 (respawn d'un relecteur) n'est pas un STOP :
la ligne n'est rendue qu'une fois tous les rapports recevables.

### D2 — Clause 2 retenue, reformulée : une liste FERMÉE des points où le tour se termine

La clause de forme proposée (« pas de phrase au futur proche ») est de la classe
qui a déjà échoué (§ Problème). Elle est remplacée par une **structure** :
les § Règles strictes de `commands/sdd-run-ticket.md` énumèrent les **seuls**
points où l'orchestrateur termine son tour. Critère, pas liste de sites :

1. une **confirmation demandée** par le skill — dépendance non livrée (Étape 4) ;
2. la **gate** de l'Étape 5, quand un signal l'arme ;
3. l'**attente de la notification** d'un agent que tu as lancé avec
   `run_in_background: true` ;
4. un **STOP** — étape en échec, garde défavorable, fichier illisible ;
5. la **fin de l'Étape 7**, quand la consigne reçue ne demande rien après ce
   cycle.

Hors de ces cinq, le tour ne se termine pas : l'étape suivante part dans le
**même message** que la sortie de l'étape courante. Une phrase qui annonce une
action (« je lance… ») sans l'appel correspondant dans le même message est le
défaut que cette liste ferme — la phrase est nommée comme **symptôme**, jamais
comme critère.

⚠️ Le point 3 est un **critère** (le drapeau), pas l'énumération des deux agents
constatés au re-constat n° 4 : un troisième lancement en background entrerait
dans la liste sans l'amender.

⚠️ Le point 5 couvre l'occurrence INFRA-64 → INFRA-65 **dans la mesure où ce
skill le peut** : il dit que la fin de l'Étape 7 n'est un point d'arrêt que si
la consigne ne demande rien d'autre. Ce que « la suite » exécute ensuite n'est
pas prescrit ici.

### D3 — Clause 3 sortie en SKILL-148

Instrumenter le défaut (détecteur dans les transcripts) touche un autre
sous-système que `/sdd-run-ticket` et exige un outil neuf avec ses tests :
ticket propre, [SKILL-148](skill-148.md), ouvert le 2026-09-25. Ce ticket-ci
ne mesure donc rien — il en hérite la limite énoncée au § Problème : aucune des
deux clauses retenues n'est un garde-fou mécanique.

### D4 — Plafonds rehaussés, pas de compression compensatoire

Les deux plafonds à marge nulle (re-constat n° 2) sont **rehaussés** à la
mesure post-édition : la croissance est une consigne légitime, la compenser en
comprimant une autre section serait un second ticket caché dans celui-ci. Les
additions restent **minimales** : une ligne de gabarit et une phrase par étape,
une puce à cinq items dans les Règles strictes.

## Portée

Dépôt : `claude-config` (`$HOME/.claude`). Quatre fichiers, pas un de plus.

- **P1 — `commands/sdd-run-ticket.md`, § Étape 6.4.** Après le paragraphe
  « Recevabilité des rapports », ajouter :
  - le gabarit fermé, dans un bloc de code :
    `Intégrité : R = <R> · worktree intact · HEAD = <SHA_IMPL>` — `<R>` la somme
    des `TOTAL:` des rapports recevables, `<SHA_IMPL>` celui de l'Étape 6.1 ;
  - une phrase : cette ligne est tout ce que l'étape rend ; le narratif va à
    l'Étape 6.6 ; l'appel suivant (agrégateur en `deep`, correcteur de
    l'Étape 6.5 en `light`) part **dans le même message** ; sur STOP, la ligne
    n'est pas rendue (D1).
  - Ajouter `<R>` à la déclaration de substitutions de l'étape (la ligne
    « **Substitutions résolues à cette étape** » existante), sans en créer une
    seconde.
- **P2 — `steps/review-deep.md`, § Étape 6.4.5**, après les deux contrôles
  obligatoires (c'est là qu'ils vivent, pas dans le pointeur du skill) :
  - le gabarit fermé : `Agrégation : R = <R> → U = <U> · correspondance complète` ;
  - la même phrase que P1, sur le correcteur de l'Étape 6.5 ; sur STOP d'un des
    deux contrôles, la ligne n'est pas rendue.
  - La section « Substitutions déjà résolues à l'entrée de ce fichier » gagne
    `<R>` et `<U>` s'ils n'y sont pas déclarés (à constater :
    `grep -n "<R>\|<U>" steps/review-deep.md`).
- **P3 — `commands/sdd-run-ticket.md`, § Règles strictes** : une puce neuve,
  « **Où ton tour se termine — liste fermée** », portant les cinq points de D2
  (chacun avec l'étape qu'il cite), la phrase « hors de ces cinq, l'étape
  suivante part dans le même message », et le symptôme nommé comme tel.
- **P4 — `__tests__/skill-size-ceiling-coherence.test.js`** : rehausser
  `PLAFOND_SKILL` et `PLAFOND_STEPS` à la **mesure post-édition** (jamais un
  delta estimé : `npx vitest run skill-size-ceiling` est le seul oracle, cf. le
  commentaire de `PLAFOND_STEPS`), chacun avec une ligne de commentaire citant
  SKILL-135, sur le modèle des rehausses précédentes. ⛔ Aucune valeur figée ici :
  si un voisin livré avant fait bouger le fichier, le second livré re-mesure
  (règle déjà écrite au-dessus de `PLAFOND_SKILL`).
- **P5 — fichier de test neuf** `__tests__/sdd-turn-boundaries-coherence.test.js`
  (nommé d'après son sujet — les frontières de tour de l'orchestrateur —, jamais
  d'après ce ticket ; § Tests).

Non-régression : les suites qui lisent les sections touchées restent vertes
sans retouche **attendue**, à constater au run complet —
`__tests__/sdd-gate-coherence.test.js` (câblage de 6.4),
`__tests__/aggregator-wiring-coherence.test.js`,
`__tests__/impl-fix-wiring-coherence.test.js` et
`__tests__/commands-shape-coherence.test.js` (lecteurs de `steps/review-deep.md`,
constaté par `grep -ln "review-deep" __tests__/*.js`). Le seul test que ce
ticket invalide est le couple de plafonds de P4 ; si une autre suite rougit,
c'est une ancre à ré-ancrer **nommée dans le commit**, pas une assertion à
affaiblir.

## Hors-scope

- **La clause 3** (mesure du défaut dans les transcripts) → SKILL-148 (D3).
- **La frontière entre skills** — `/mature` rendu, `/sdd-run-ticket` pas lancé
  (occurrence PERF-CPU-12). Elle n'appartient à aucun des deux skills : elle
  relève de la consigne de l'utilisateur et du `CLAUDE.md` global (« on
  l'exécute précisément »), déjà en place. Aucun des deux skills n'est modifié
  pour elle.
- **Les autres étapes de la gate** (6.1, 6.2, 6.3, 6.5, 6.6, 6.7, 6.8) ne
  gagnent pas de ligne de sortie fermée : la liste de D2 les couvre toutes par
  son « hors de ces cinq », et une ligne par étape grossirait le skill à marge
  nulle sans occurrence constatée. À rouvrir sur occurrence mesurée (SKILL-148).
- **`commands/mature.md`** et les autres skills : même famille de défaut
  possible, aucune occurrence constatée.
- **Le transcrit du § Cas d'usage** de `commands/sdd-run-ticket.md` : il ne
  montre aucune gate, il n'enseigne donc pas le défaut.

## Tests

Fichier neuf `__tests__/sdd-turn-boundaries-coherence.test.js`, lecture de
prose par les helpers existants (`readNormalized`, `sectionEntre`, `platir` de
`__tests__/helpers/prompt-blocks.js`). Convention du dépôt : chaque `it` porte
au-dessus de lui un commentaire `⚠️ Mutation témoin :` décrivant la mutation qui
le fait rougir — **rejouée**, pas seulement décrite.

1. **6.4 — gabarit présent.** La section `## Étape 6.4` (jusqu'à
   `## Étape 6.4.5`) contient la chaîne exacte
   `Intégrité : R = <R> · worktree intact · HEAD = <SHA_IMPL>`.
   Mutation témoin : retirer « worktree intact » du gabarit → rouge.
2. **6.4 — enchaînement dans le même message.** La même section, aplatie,
   contient « même message » **et** nomme l'Étape 6.6 comme domicile du narratif.
   Mutation témoin : supprimer la phrase de P1 → rouge.
3. **6.4 — la ligne n'est pas rendue sur STOP.** La même section contient
   l'exclusion du chemin STOP (ancre : « STOP » et « pas rendue » dans la même
   phrase aplatie). Mutation témoin : retirer l'exclusion → rouge.
4. **6.4.5 — gabarit présent** dans `steps/review-deep.md`, section
   `## Étape 6.4.5` : chaîne exacte
   `Agrégation : R = <R> → U = <U> · correspondance complète`, et elle se
   trouve **après** le contrôle 2 (index de chaîne supérieur à celui de
   « Aucun unique perdu »). Mutation témoin : déplacer le gabarit avant les
   contrôles → rouge.
5. **6.4.5 — enchaînement et exclusion STOP**, mêmes ancres que 2 et 3, dans
   `steps/review-deep.md`. Mutation témoin : supprimer la phrase → rouge.
6. **Règles strictes — la liste existe et compte cinq items.** Dans
   `## Règles strictes`, la puce « liste fermée » porte exactement cinq items
   numérotés. Mutation témoin : ajouter un sixième item → rouge.
7. **Règles strictes — chaque item cite un point qui existe.** Items 1, 2 et 5
   citent respectivement l'Étape 4, l'Étape 5 et l'Étape 7, et chacune de ces
   sections existe ; l'item 1 est confirmé par « demander confirmation » dans
   `## Étape 4`, l'item 2 par `Procéder ?` dans `## Étape 5`. Mutation témoin :
   renommer l'Étape 7 en « Étape 7 bis » dans l'item → rouge.
8. **Règles strictes — l'item 3 est un critère, pas une énumération.** L'item 3
   contient `run_in_background: true`, et le skill contient au moins une
   occurrence de ce drapeau hors des Règles strictes (sinon l'item serait mort).
   Mutation témoin : remplacer le drapeau par « l'implémenteur » → rouge.
9. **Règles strictes — « hors de ces cinq » et le même message.** La puce
   contient « même message ». Mutation témoin : la retirer → rouge.

Plus : les deux tests de plafond existants (S2 et celui de `steps/`) restent
verts après P4 — c'est leur rouge **avant** P4 qui prouve que P1-P3 ont bien
grossi les fichiers.

## Vérification

Depuis le worktree du ticket (dépôt `claude-config`, hors arborescence :
`npm install` y est un préalable, cf. `CLAUDE.md` global) :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
npx vitest run sdd-turn-boundaries
npx vitest run skill-size-ceiling
npm test
```

Les 9 tests de § Tests passent ; `npm test` complet vert. Chaque mutation
témoin a été rejouée (Edit temporaire → rouge constaté → retour) et le rouge
est cité dans le rapport de l'implémenteur.
