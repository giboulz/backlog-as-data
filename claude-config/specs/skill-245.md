---
id: SKILL-245
title: refonte-ecran : conformité doublée en 3.5, relecteurs épinglés, phase 4 allégée
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-11-20
---

# SKILL-245

## Problème

Trois constats sur les relecteurs de `/refonte-ecran`.

- **La conformité n'a qu'un évaluateur.** C'est un travail de liste, où ce qui
  compte est de ne rien rater. Le raté qui a fait naître la phase 3.5 (un panneau
  latéral passé de la v1 à la v2 de la maquette) est un oubli d'évaluateur unique.
  L'effet évaluateur est documenté : dans l'étude de Jacobsen, Hertzum et John
  (1998), 46 % des problèmes n'étaient vus que par un évaluateur sur quatre.
- **Les relecteurs héritent du modèle de la session.** Ce sont des agents
  `general-purpose` : la qualité de la revue change selon la session d'où on la
  lance.
- **La phase 4 refait ce qui n'a pas changé.** Le rôle 2 refait sa recherche de
  bonnes pratiques, les rôles 5 et 6 réétudient les concurrents, alors que seule
  la maquette est nouvelle.

Arbitré avec l'utilisateur le 2026-11-19 (revue des deux skills, point 4) :

1. Deux agents de conformité indépendants en phase 3.5, et là seulement : l'union
   de tout ce qui n'est pas `respecté`.
2. Le modèle et l'effort des relecteurs épinglés, au lieu d'hériter de la session
   (précédent : l'agent `sdd-reviewer`).
3. En phase 4, les rôles 2, 5 et 6 repartent de la section « Bonnes pratiques
   trouvées » et des captures de concurrents de la phase 1, et ne font que la
   confrontation. On extrait cette section et ces captures, rien d'autre : un
   rapport de phase 1 copié en entier donnerait au relecteur les défauts de
   l'existant, donc « où regarder ».

À trancher à la maturation : quel modèle et quel effort ; si l'épinglage vaut
aussi pour les relecteurs des fondations de `/axes-site` ; le nom des deux
rapports de conformité de la phase 3.5, qui renomme déjà le sien.

Écartés au même arbitrage, à ne pas rouvrir ici : deux exemplaires du rôle 1 sur
deux modèles différents ; doubler le rôle 7.

## Décision

**D1 — Un agent-def dédié, `relecteur-ecran`, épinglé `opus` / `high`.** Même
mécanique que `sdd-reviewer` (SKILL-23) : le seul levier d'un effort par
sous-agent est le frontmatter d'un agent-def (`tools/agent-defs/generate.mjs`,
commentaire d'en-tête). Le réglage est celui du précédent, pour la même raison :
une revue ne doit pas valoir ce que vaut la session qui la lance. L'agent-def est
**généré** par `tools/agent-defs/generate.mjs`, comme les autres, et vit dans
`agents/` de `claude-config` — un agent de niveau utilisateur, donc visible depuis
toute session, quel que soit le projet refondu (constat : `sdd-reviewer`, défini au
même endroit, figure dans la liste des types d'agent d'une session ouverte dans un
autre dépôt — liste « Available agent types » de l'outil `Agent`).

**Agent inconnu de la session → arrêt, jamais de repli.** Une session ouverte avant
la livraison de l'agent-def peut ne pas le connaître : l'appel `Agent` échoue. Le
skill s'arrête alors (arrêt d'anomalie) en disant de relancer la session ; il ne
retombe **jamais** sur `general-purpose`, qui ramènerait l'héritage que ce ticket
supprime (préco non contestée, `## Challenge`, objection 2).

**D2 — L'épinglage vaut pour tous les relecteurs de revue d'écran.** Le lancement
est déjà un socle commun (`steps/revue-commun.md`, § Le lancement des relecteurs) :
y remplacer `general-purpose` par `relecteur-ecran` épingle d'un seul geste les
relecteurs de `/refonte-ecran` et ceux des fondations de `/axes-site`. Garder deux
régimes demanderait une branche dans le socle pour une différence que rien ne
justifie. Le lecteur vierge de `/axes-site --relire` (phase 1, un agent lancé par
`commands/axes-site.md`, hors du socle) prend le même agent-def : c'est le dernier
relecteur de revue d'écran en `general-purpose` (grep au § Portée 5).

**D3 — Les deux rapports de la 3.5 : `retours/conformite-3-5-a.md` et
`retours/conformite-3-5-b.md`.** Les deux agents ne peuvent pas écrire sous le nom
que le brief et la consigne du rôle 3 donnent (`retours/3-conformite.md`), ni dans le
même `retours/scripts-3/` : lancés ensemble, ils s'écraseraient. Chacun reçoit donc
un **complément 3.5** qui lui donne son nom de rapport et de dossier de scripts, et
qui **l'emporte** sur le nom que donnent le brief commun et la consigne (le brief est
lu en premier : sans cette préséance écrite, l'agent obéirait au brief). Le renommage
a posteriori de l'ancien texte disparaît : il n'a plus d'objet.

**D4 — L'union, avec une clé.** Pour que deux tableaux indépendants se joignent,
chaque ligne à contrôler de `regles-et-choix.md` — chaque principe, chaque décision,
chaque point de la règle de marque — porte un **repère** `[C<n>]` (C1, C2…, dans
l'ordre du fichier), posé par l'orchestrateur à chaque écriture du fichier. Les
principes n'ont pas encore de numéro `P<n>` à ce stade : le repère n'en est pas un, il
ne vit que dans ce fichier. La consigne du rôle 3 indexe son tableau final par ces
repères : une ligne par repère, aucune ligne sans repère. Une ligne `[C<n>]` est un
écart dès qu'**au moins un** des deux agents ne la dit pas `respecté` ; la liste rendue
à l'utilisateur donne le statut de chacun des deux quand ils diffèrent (le désaccord
est une information) ; un repère absent d'un tableau compte comme `partiel` pour cet
agent (« non tranché »). Ce que l'un liste hors du tableau (une langue « non
vérifiée ») est retenu de même, par union. Les repères servent aussi au rôle 3 des
phases 1 et 4, qui a la même consigne.

**D5 — L'extraction de la phase 4 et le rangement des rapports.** Aujourd'hui, la
phase 1 range ses rapports dans `<DOSSIER_REVUE>/retours/existant/` : un relecteur de
phase 4, qui travaille depuis `<DOSSIER_REVUE>`, peut donc y lire les rapports
entiers de l'existant — le contraire de ce que le point 3 de l'arbitrage veut
empêcher. Le critère de la barrière (`steps/revue-commun.md`, § La barrière : « qui
écrit le fichier et pour qui ») tranche : une fois lus par l'orchestrateur, ces
rapports ne servent plus qu'à lui. La phase 1 déplace donc **tout** le contenu de
`<DOSSIER_REVUE>/retours/` (rapports et dossiers de travail) dans
`<DOSSIER_ORCHESTRATION>/retours/existant/`, et la 3.5 déplace de même **tout** ce que
ses deux agents ont écrit (rapports et `scripts-3-5-a/`, `scripts-3-5-b/`) dans
`<DOSSIER_ORCHESTRATION>/retours/`. Avant de lancer la phase 4, l'orchestrateur écrit
dans `<DOSSIER_REVUE>/acquis-phase-1/` ce que les rôles 2, 5 et 6 reçoivent, et rien
d'autre :

- `bonnes-pratiques.md` : la section « Bonnes pratiques trouvées » du rapport du
  rôle 2 de la phase 1, recopiée telle quelle, de son titre au titre suivant de même
  niveau ou supérieur ;
- `concurrent-a/` et `concurrent-b/` : les seules images (`.png`, `.jpg`, `.jpeg`,
  `.webp`) des dossiers de captures que les rôles 5 et 6 ont écrits en phase 1, sans
  leurs scripts.

Les rôles 2, 5 et 6 de la phase 4 reçoivent, en complément de leur consigne, l'ordre
de partir de ces fichiers et de ne faire que la confrontation. **Repli** : un rôle
retenu en phase 4 dont l'acquis manque — rôle non lancé en phase 1, section absente
du rapport, dossier de captures sans image — fait sa consigne entière, sans
complément, et la synthèse de la phase 4 le dit dans sa légende.

**Limite assumée** (préco non contestée, `## Challenge`, objection 1) :
`acquis-phase-1/` est dans `<DOSSIER_REVUE>`, d'où travaillent **tous** les rôles de
la phase 4 ; seule leur consigne dit à qui il est destiné. La fuite possible vers les
rôles 1, 3, 4 et 7 se borne à des bonnes pratiques et à des captures d'autres sites —
pas aux défauts de l'écran. Un dossier par rôle refondrait la mécanique des dossiers
pour ce seul gain.

## Portée

1. **`tools/agent-defs/generate.mjs`** — une troisième entrée spéciale, après
   `REVIEWER` et `ESCALADE`, sur le modèle d'`ESCALADE` (un `tools:` propre et court) :
   `RELECTEUR_ECRAN` (`name: 'relecteur-ecran'`, `model: 'opus'`, `effort: 'high'`,
   une `description` qui dit « relecteur vierge de revue d'écran », son épinglage, et
   ses invocateurs : `steps/revue-commun.md` et `/axes-site --relire`),
   `RELECTEUR_ECRAN_SHARED` dont `tools:` est un **littéral propre** (jamais un alias
   d'un autre `*_SHARED`, même raison que SKILL-119/120) :
   `Read, Grep, Glob, Bash, PowerShell, Write, Edit, WebFetch, WebSearch, ToolSearch`
   — Bash pour son propre Playwright en Node, Write pour son rapport, WebFetch et
   WebSearch pour la recherche (rôle 2) et les références du domaine ; ni `Agent`, ni
   `Skill`, ni `EnterWorktree`. Son corps porte le sentinel et dit que sa tâche
   arrive dans le prompt d'invocation (il n'a **pas** de `prompts/*.md` à lire,
   contrairement au relecteur SDD), que ce fichier ne fixe que `model` / `effort`,
   et qu'il n'écrit que dans le dossier que ce prompt lui donne.
   `buildRelecteurEcranDef` et `writeRelecteurEcranDef` (même contrat que leurs
   jumeaux) ; le bloc d'exécution directe l'écrit aussi. Le commentaire du bloc cite
   `specs/skill-245.md`.
2. **`agents/relecteur-ecran.md`** — généré par `node tools/agent-defs/generate.mjs`,
   jamais écrit à la main ; les autres fichiers d'`agents/` ressortent identiques
   (constat avant commit : `git status --porcelain agents/` ne nomme que lui).
   **Aucune ligne `.gitattributes`** : le verrou universel `* text=auto eol=lf` (dernière
   ligne active) le couvre déjà (constat : `git check-attr eol -- agents/relecteur-ecran.md`
   rend `lf`), et une ligne nommée insérée près des autres agent-defs décalerait les
   lignes que les exemptions M2 de `__tests__/commands-shape-coherence.test.js`
   épinglent par numéro.
3. **`steps/revue-commun.md`, § Le lancement des relecteurs** — « Les relecteurs
   sont des agents `general-purpose` » devient : des agents `relecteur-ecran`
   (`subagent_type: "relecteur-ecran"`), dont le modèle et l'effort sont épinglés
   par leur agent-def, quel que soit le réglage de la session ; un agent inconnu de la
   session est un arrêt d'anomalie, sans repli (D1). « Le complément que la commande
   prévoit pour ce rôle, rien d'autre » devient « **les** compléments que la commande
   prévoit pour ce rôle, rien d'autre ».
4. **`commands/axes-site.md`, § Phase 1 — Lecture vierge** — « Lance **un** agent
   `general-purpose` » devient « Lance **un** agent `relecteur-ecran` ».
5. **Grep de contrôle** — après les points 3 et 4,
   `grep -rn "general-purpose" commands/refonte-ecran.md commands/axes-site.md steps/revue-commun.md steps/refonte-ecran-gabarits.md steps/axes-site-gabarits.md`
   ne rend rien. Les autres occurrences du dépôt (`commands/improve-skill.md`,
   `steps/mature-challenge.md`, commentaires de `tools/`) ne sont pas des relecteurs
   de revue d'écran et restent.
6. **`commands/refonte-ecran.md`, § Les relecteurs, « Le lancement »** — « le
   complément que cette section prévoit pour un rôle est le complément marque de son
   rôle ; sans règle de marque, le prompt n'en porte aucun » devient : les
   compléments d'un rôle sont, selon la phase, le complément marque (quand une règle
   de marque est retenue), le complément 3.5 (les deux agents de conformité) et le
   complément phase 4 (rôles 2, 5, 6, quand leur acquis existe) ; sans aucun de ces
   cas, le prompt n'en porte aucun.
7. **`commands/refonte-ecran.md`, tableau des phases** — ligne 1 : le livrable
   `retours/existant/` devient `<DOSSIER_ORCHESTRATION>/retours/existant/` ; ligne
   3.5 : « deux agents de conformité » ; ligne 4 : le livrable `retours/` reste.
8. **`commands/refonte-ecran.md`, § Phase 1** — la phrase « Range ensuite les
   rapports dans `retours/existant/` (tout le contenu de `retours/`, dossiers de
   travail compris) » devient : déplace tout le contenu de `<DOSSIER_REVUE>/retours/`,
   dossiers de travail compris, dans `` `<DOSSIER_ORCHESTRATION>/retours/existant/` ``,
   avec la raison en une phrase (D5). La phase 1 écrit aussi les repères `[C<n>]` de
   `regles-et-choix.md` (D4).
9. **`commands/refonte-ecran.md`, § Phase 3.5** — « Puis un agent de conformité
   vierge » devient **deux** agents de conformité vierges, lancés dans un seul
   message, chacun avec la consigne du rôle 3 et le complément 3.5, l'un écrivant
   `retours/conformite-3-5-a.md`, l'autre `retours/conformite-3-5-b.md` (ces deux
   noms littéraux sont écrits dans la section). La mise à jour de
   `regles-et-choix.md` repose les repères `[C<n>]`. Le paragraphe du renommage
   (« Quand il a rendu, renomme son rapport … ») est remplacé par : quand les deux ont
   rendu, lis les deux rapports en entier, puis déplace tout ce qu'ils ont écrit dans
   `<DOSSIER_ORCHESTRATION>/retours/` (D5). « Corrige ensuite **chaque** écart (tout ce
   qui n'est pas `respecté`) » porte l'union de D4, clé comprise. Le complément marque
   du rôle 3 s'applique à chacun des deux agents de conformité (la section garde la
   locution au singulier « à chaque agent de conformité », que le cas 2.8 lit).
10. **`commands/refonte-ecran.md`, § Phase 4** — « Les rapports de la phase 1 sont
    déjà dans `retours/existant/` » devient : ils sont dans
    `<DOSSIER_ORCHESTRATION>/retours/existant/`. La mise à jour de `regles-et-choix.md`
    repose les repères. Avant de lancer, l'orchestrateur écrit
    `<DOSSIER_REVUE>/acquis-phase-1/` (D5, liste fermée : `bonnes-pratiques.md`,
    `concurrent-a/`, `concurrent-b/`) ; les rôles 2, 5 et 6 reçoivent le complément
    phase 4 de leur rôle ; le repli de D5 est écrit avec ses trois cas, et la limite
    assumée en une phrase.
11. **`steps/refonte-ecran-gabarits.md`** :
    - en-tête des substitutions : le trou `<X>` (`a` ou `b`, complément 3.5) ;
    - gabarit 2, en-tête : « le complément marque de son rôle (…), **rien d'autre** »
      devient : les compléments de son rôle (marque, 3.5, phase 4 : chacun dit quand
      il s'applique), rien d'autre ;
    - gabarit 2, consigne du rôle 3 : son tableau final est indexé par les repères
      `[C<n>]` de `<PRINCIPES_ET_DECISIONS>` : une ligne par repère, aucune sans ;
    - gabarit 2, consigne du rôle 6 : « Même consigne que le rôle 5, avec
      `<CONCURRENT_B>` » précise que ses captures vont dans `retours/concurrent-b/`
      (aujourd'hui, la consigne du rôle 5 recopiée lui donne `retours/concurrent-a/`) ;
    - deux sous-sections neuves, après `### Compléments marque`, sur son modèle :
      `### Complément phase 3.5` (deux agents du rôle 3) : « Ton rapport s'écrit dans
      `retours/conformite-3-5-<X>.md` et tes scripts dans `retours/scripts-3-5-<X>/` :
      ces noms l'emportent sur ceux du brief et de ta consigne. » ;
      `### Compléments phase 4` (rôles 2, 5, 6, seulement quand leur acquis existe) :
      rôle 2 : « La recherche est faite : lis `acquis-phase-1/bonnes-pratiques.md` et
      ne refais pas le temps 1 ; fais seulement la confrontation, et recopie la section
      lue en tête de ton rapport. » ; rôle 5 : « La page équivalente chez
      `<CONCURRENT_A>` est déjà capturée dans `acquis-phase-1/concurrent-a/` : ne refais
      pas le temps 1, compare. » ; rôle 6 : la même, avec `<CONCURRENT_B>` et
      `concurrent-b/`.
    - gabarit 3 : la légende ne gagne pas de colonne ; le repli de D5 s'y dit en une
      mention après le rôle (« R2 recherche (recherche refaite : acquis absent) »).
12. **`commands/refonte-ecran.md`, § Trace dans le dépôt** — la liste des copies dit
    que `retours/` se copie depuis les deux dossiers (phase 1 et 3.5 depuis
    `<DOSSIER_ORCHESTRATION>`, phase 4 depuis `<DOSSIER_REVUE>`), et ajoute
    `acquis-phase-1/bonnes-pratiques.md` ; l'exclusion des captures propres à chaque
    relecteur vaut aussi pour `acquis-phase-1/concurrent-*/`.
13. **`commands/refonte-ecran.md`, § Règles strictes** — une puce : les relecteurs
    sont des agents `relecteur-ecran`, jamais `general-purpose`, et un agent inconnu
    arrête la passe.
14. **Plafond de `steps/`** — `__tests__/skill-size-ceiling-coherence.test.js` borne
    la somme des octets de `steps/*.md` ; elle était **à l'octet du plafond** à la
    maturation (constat le 2026-11-20 : `cat steps/*.md | wc -c` rendait 101366, la
    valeur du plafond du test ; à refaire au codage, une autre session a pu le
    bouger). Les points 3 et 11 ajoutent du texte de gabarit et de procédure **neuf** :
    le plafond se rehausse, avec un commentaire daté sur le modèle des rehaussements
    SKILL-242 à SKILL-244 (mesure par `npx vitest run skill-size-ceiling` **après**
    rédaction définitive, marge nulle, jamais estimée par delta).

**Ordre du lot.** SKILL-246 et SKILL-247 réécrivent les mêmes fichiers (phase 3.5,
gabarit 2) : ils dépendent de celui-ci (`blockedBy`) et partent de l'état qu'il livre.

## Hors-scope

- Les autres agents `general-purpose` du dépôt (`/improve-skill`, challengers de
  `/mature`) : ils ne relisent pas un écran ; leur épinglage serait un autre ticket.
- Le modèle des relecteurs choisi par rôle : écarté à l'arbitrage du 2026-11-19.
- Les traces déjà écrites dans les projets (`docs/revues/*/` de `claude-config`
  compris) : comptes rendus datés, jamais réécrits ; elles citent encore
  `retours/conformite-3-5.md`.
- Le doublement de la conformité hors de la 3.5 : le rôle 3 de la phase 1 et de la
  phase 4 reste seul (arbitrage, point 1).
- Un dossier de revue par rôle (fermer la limite assumée de D5).
- SKILL-248 (en maturation, hors du lot) touche aussi la trace, le gabarit 3 et le
  plafond de `steps/`, sans dépendance envers ce lot : à ordonner à sa maturation.

## Tests

Fichiers existants, complétés (nommés par leur sujet) :
`__tests__/agent-defs-coherence.test.js`, `__tests__/refonte-ecran-coherence.test.js`,
`__tests__/axes-site-coherence.test.js`, `__tests__/revue-commun-coherence.test.js`
(s'il porte les cas du socle ; sinon le fichier qui les porte, constaté par
`grep -ln "revue-commun.md" __tests__/*.test.js`),
`__tests__/skill-size-ceiling-coherence.test.js`. Les chaînes attendues reprennent
l'apostrophe typographique ’ des fichiers relus.

Agent-def (`agent-defs-coherence`) :

1. `agents/relecteur-ecran.md` sur disque == `buildRelecteurEcranDef().content`
   (fins de ligne normalisées). Mutation-témoin : éditer une ligne du fichier → rouge.
2. Son frontmatter porte `model: opus` et `effort: high`, littéraux attendus déclarés
   dans le test (pas importés de la constante contrôlée). Mutation : `effort: medium`
   dans `RELECTEUR_ECRAN` puis régénérer → rouge.
3. Sa ligne `tools:` est exactement la liste du § Portée 1, en ensemble ; elle ne
   porte ni `Agent`, ni `Skill`, ni `EnterWorktree`. Mutation : aliaser sur
   `SHARED.tools` → rouge.
4. Il porte le sentinel de génération.
5. `writeRelecteurEcranDef(dir)` dans un dossier temporaire écrit un seul fichier,
   `relecteur-ecran.md`, de contenu égal à `buildRelecteurEcranDef().content` ; deux
   appels successifs donnent le même contenu octet à octet (idempotence).

Socle et skills :

6. `steps/revue-commun.md`, § Le lancement des relecteurs, contient
   `relecteur-ecran`, « les compléments » et l'arrêt sans repli, et ne contient pas
   `general-purpose`. Mutation : remettre `general-purpose` → rouge. Le cas 2.4
   existant, qui épingle « le complément que la commande prévoit pour ce rôle, rien
   d'autre », est **réécrit** sur la phrase au pluriel.
7. `commands/axes-site.md`, § Phase 1 — Lecture vierge, contient `relecteur-ecran`
   et pas `general-purpose`.
8. Aucun des cinq fichiers du § Portée 5 ne contient `general-purpose`.
9. § Phase 3.5 : contient `retours/conformite-3-5-a.md`, `retours/conformite-3-5-b.md`,
   « au moins un », `[C<n>]`, et ne contient plus `renomme son rapport`. Le cas 26
   existant est **réécrit** : sa ligne sur `retours/conformite-3-5.md` devient
   l'assertion sur les deux noms. Le cas 2.8 (`agent de conformité`) reste vert par la
   locution au singulier du § Portée 9.
10. § Phase 1 : nomme `<DOSSIER_ORCHESTRATION>/retours/existant/`. La garde du cas 26
    `toContain('\`retours/existant/\`')` sur la phase 1 ne tient **plus** telle quelle
    (la phrase prescrite écrit `` `<DOSSIER_ORCHESTRATION>/retours/existant/` ``, où
    aucun accent grave ne précède `retours`) : elle est **réécrite** sur la nouvelle
    chaîne. § Phase 4 ne dit plus que les rapports sont dans `<DOSSIER_REVUE>`.
11. § Phase 4 : nomme `acquis-phase-1/`, ses trois entrées, les trois cas de repli et
    la limite assumée.
12. § Les relecteurs, « Le lancement » : nomme les trois compléments ; ne dit plus
    « le complément marque de son rôle ; sans règle de marque, le prompt n'en porte
    aucun ».
13. Tableau des phases : la ligne 1 nomme `<DOSSIER_ORCHESTRATION>/retours/existant/`,
    la ligne 3.5 « deux agents de conformité ».
14. Gabarits : l'en-tête des substitutions déclare `<X>` ; l'en-tête du gabarit 2 nomme
    les compléments au pluriel (le cas M18 existant, qui lit « rien d'autre », est
    réécrit s'il épingle « le complément marque de son rôle ») ; `### Complément phase
    3.5` dit que ses noms l'emportent sur le brief ; `### Compléments phase 4` nomme les
    rôles 2, 5 et 6 et aucun autre ; la consigne du rôle 3 nomme les repères `[C<n>]` ;
    celle du rôle 6 nomme `retours/concurrent-b/`.
15. § Trace dans le dépôt : nomme les deux dossiers comme source de `retours/` et
    `acquis-phase-1/bonnes-pratiques.md`.
16. § Règles strictes : nomme `relecteur-ecran`.

Plafond (`skill-size-ceiling-coherence`) :

17. Le plafond de `steps/` rehaussé à la mesure exacte, commentaire daté citant
    `specs/skill-245.md` ; le test passe à l'octet.

Les tests 1 à 16 rougissent avant l'implémentation (fichier ou phrase absents). Les cas
existants réécrits (2.4, 26, M18 s'il y a lieu) sont nommés dans le message de commit.

## Vérification

Depuis la racine du worktree du ticket dans `claude-config`, `npm install` fait
(`CLAUDE.md` global, § Environnement de test) :

```bash
node tools/agent-defs/generate.mjs
git status --porcelain agents/
npx vitest run agent-defs refonte-ecran axes-site revue-commun skill-size-ceiling
npm test
grep -rn "general-purpose" commands/refonte-ecran.md commands/axes-site.md steps/revue-commun.md steps/refonte-ecran-gabarits.md steps/axes-site-gabarits.md
```

Attendu : la génération écrit tous les agent-defs ; **avant le commit**, `git status`
ne nomme dans `agents/` que `relecteur-ecran.md` ; les fichiers de test que le filtre
retient (dont `axes-site-regles-coherence`) et la suite complète sont verts ; le grep
ne rend rien (code 1).

## Challenge

Dosage cas 2, deux challengers vierges (archi, sceptique), 2026-11-20. Numérotation
unique du lot.

- **1** (À regarder) `acquis-phase-1/` lisible de tous les rôles de phase 4 →
  **révisé** : limite assumée écrite (D5) et hors-scope. Préco non contestée.
- **2** (À regarder) aucun repli si `relecteur-ecran` est inconnu → **révisé** :
  arrêt d'anomalie, jamais de repli (D1, Portée 3, 13). Préco non contestée.
- **5** ligne `.gitattributes` qui décalerait les lignes épinglées par M2, verrou
  universel déjà présent → **révisé** : pas de ligne (Portée 2), test supprimé.
  Préco non contestée.
- **6** trois clauses « un seul complément / rien d'autre » non amendées, et brief qui
  impose `retours/3-conformite.md` → **révisé** : Portée 3, 6, 11 ; préséance écrite
  dans le complément 3.5. Préco non contestée.
- **7** `scripts-3-5-*` laissés dans `<DOSSIER_REVUE>` → **révisé** : tout est
  déplacé (D5, Portée 9). Préco non contestée.
- **8** rôle 6 sans dossier de captures propre → **révisé** : Portée 11. Préco non
  contestée.
- **9** union sans clé de jointure → **révisé** : repères `[C<n>]` (D4). Préco non
  contestée.
- **10** littéraux des deux noms absents de la Portée ; cas 26 et 2.8 mal annoncés
  verts → **révisé** : Portée 9, Tests 9 et 10. Préco non contestée.
- **11** « quatrième entrée spéciale » et modèle `REVIEWER` → **révisé** : troisième
  entrée, modèle `ESCALADE` (Portée 1). Préco non contestée.
- **12** extraction limitée à `.png`/`.jpg` → **révisé** : quatre extensions. Préco
  non contestée.
- **13** ligne 1 du tableau des phases non amendée → **révisé** : Portée 7. Préco non
  contestée.
- **14** Vérification : nombre de fichiers et `git status` après commit → **révisé**.
  Préco non contestée.
- **31** plafond figé dans une spec → **révisé** : constat daté, à refaire au codage.
  Préco non contestée.
- **32** SKILL-248 hors chaîne → **révisé** : noté en hors-scope. Préco non contestée.

## Escalades (D10)

### E1 (déclaration première passe) — la puce de § Règles strictes contre le grep vide
→ Traitée sur place (2026-11-20).

- **La contradiction.** § Portée 13 (`specs/skill-245.md:241`) demande, dans
  § Règles strictes de `commands/refonte-ecran.md`, une puce disant que les
  relecteurs sont des agents `relecteur-ecran`, « jamais `general-purpose` ». Or
  § Portée 5 (`specs/skill-245.md:172`), § Tests 8 (`specs/skill-245.md:304`) et
  § Vérification (`specs/skill-245.md:356`) exigent qu'un `grep -rn "general-purpose"`
  sur cinq fichiers, dont `commands/refonte-ecran.md`, ne rende rien. Écrire le
  littéral dans la puce fait rougir le test 8 et la vérification.
- **Le choix de l'implémenteur, et pourquoi il est le plus conservatif.** Les trois
  clauses de grep sont tenues, parce qu'elles sont vérifiables mécaniquement. La puce
  dit « jamais un autre type d’agent (il ramènerait le modèle de la session, que
  l’agent-def épingle) », sans le littéral (`commands/refonte-ecran.md:632`). Le sens
  de Portée 13 est gardé, seule sa lettre cède.
- **Issues possibles, non tranchées.** (a) Garder la formulation livrée et amender
  Portée 13 pour qu'elle ne prescrive plus le littéral. (b) Réintroduire le littéral
  dans la puce et exclure `commands/refonte-ecran.md`, § Règles strictes, du grep de
  Portée 5, du test 8 et de la Vérification. (c) Garder le littéral hors de ce fichier
  et le porter par un autre texte qui ne serait pas grepé.
- **Diagnostic de méthode** (clause fausse de la spec) : contrôle **4** — relire ses
  propres clauses les unes contre les autres.
- **Arbitrage** (tranché par l'utilisateur, 2026-11-20) : issue (a), sans amender la
  spec livrée. La puce livrée (`commands/refonte-ecran.md:632`) tient le sens de
  Portée 13 mieux que sa lettre — elle interdit tout autre type d'agent — et les trois
  clauses de grep restent entières. Rien à reprendre dans le code ni dans les tests ;
  la spec, livrée, reste un compte rendu daté, et cette entrée en porte l'arbitrage.
