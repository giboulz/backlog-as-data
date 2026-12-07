---
id: SKILL-141
title: mature : demoter les signaux (ii) (iii) (v) de la gate en lignes de bandeau
type: ticket
status: shipped
priority: should
kind: bug
blockedBy: SKILL-139, SKILL-140
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-20
---

# SKILL-141

## Symptôme

La gate du § Récap avant effets de bord de `commands/mature.md` rend une question
bloquante sur trois signaux dont la réponse `oui` **n'achète rien**. Le skill le dit
lui-même, dans sa propre liste « Ce qu'« oui » autorise » :

```bash
cd "$HOME/.claude" && sed -n '/^- \*\*(ii)\*\*/,/^- \*\*(iv)\*\*/p' commands/mature.md
```

→ pour **(ii)** : « le `parked`/`wont` **reste** en STOP » ; pour **(iii)** : « les
escalades hors lot restent **signalées et non traitées** : « oui » n'en ferme
aucune ». Dans les deux cas, `oui` et `non` produisent le même effet sur le fait
signalé : la question ne peut que **stopper**.

Le fait lui-même est déjà visible sans elle, dans le bandeau rendu juste au-dessus :

```bash
cd "$HOME/.claude" && sed -n '/^Maturation du lot :/,/^```$/p' commands/mature.md
```

→ la ligne `Escalades` porte `hors lot, signalées et NON traitées : …` (fait de
(iii)) et la ligne `Triplet` porte `⛔ STOP — statut <parked|wont>` (fait de (ii)).

**(v)** est d'une autre nature : le fait qu'il signale — le lot a été **proposé** par
le skill, jamais nommé par l'utilisateur — n'apparaît **nulle part** dans le bandeau.
La ligne `Lot` affiche les ids, jamais leur provenance. C'est le seul des trois dont
la démotion, seule, perdrait de l'information.

⚠️ Constat borné à l'état du dépôt **après** SKILL-139 (shipped le 2026-09-18) : le
signal (iv), qui s'armait à chaque passe avant lui, ne s'arme plus qu'en cas de
dosage ≥ 1 ou de proposition `review none`. Ce ticket ne le rouvre pas.

## Cause racine

La liste fermée de la gate mélange **deux natures** sous un seul mécanisme.

1. Un signal qui gate une **décision** : un fait que l'utilisateur doit autoriser
   parce que la passe agira différemment selon sa réponse. `(i)` en est un — les
   mutations partent dans un autre dépôt que celui de la session, et « oui » achète
   exactement cela. `(iv)` aussi — la proposition que le skill a **inventée** est
   retenue telle quelle, et l'override n'a pas d'autre canal.
2. Un signal qui **rapporte un fait** que la passe traitera de la même façon quelle
   que soit la réponse. `(ii)` et `(iii)` en sont : leur conduite (maintenir le
   STOP, ne pas fermer les escalades hors lot) est fixée par le régime de l'Étape 6
   et par l'Étape 2, pas par la gate. `(v)` est un cas intermédiaire — le fait
   mérite d'être **vu**, mais il est constatable dans le bandeau dès qu'on l'y
   écrit.

Poser une question sans défaut sur la nature 2 n'ajoute aucun arbitrage : elle
transforme un constat en arrêt. Et comme elle s'arme sur des cas fréquents — `(v)`
s'arme **toujours** en invocation sans argument, qui est le mode d'entrée que le
titre du skill met lui-même en avant (« mature la première vague ») —, le chemin
nominal que SKILL-139 vient de rouvrir reste inatteignable dès qu'on n'énumère pas
les ids.

## Correction attendue

- **(ii)** et **(iii)** quittent la liste fermée de la gate, sans contrepartie : leur
  fait est déjà porté par le bandeau, et leur conduite par les étapes qui la fixent.
- **(v)** quitte la liste fermée, **et** le bandeau gagne ce qui rend son fait
  constatable : la ligne `Lot` dit comment le lot a été constitué — énuméré par
  l'utilisateur, ou proposé par le skill. Sans cet ajout, la démotion perdrait le
  seul fait des trois qui n'est écrit nulle part ailleurs.
- La liste fermée conserve les signaux de nature 1 : `(i)` et `(iv)` — plus `(vi)`
  s'il est déjà livré (voir § Portée, ordre).

  > ⚠️ **Supersédé par SKILL-142** — **borné à la réserve « plus `(vi)` s'il est
  > déjà livré »** : la question que le § Hors-scope de ce ticket lui laissait est
  > tranchée, et `profondeur d'escalade` est **démoté** à son tour. La liste
  > fermée ne conserve donc que `(i)` et `(iv)`. Reste vivant : le critère de
  > nature 1, qui explique désormais toute la liste.

- Le mot de dénombrement qui ouvre le paragraphe de la gate (« **Cinq** signaux
  l'arment ») est **re-dérivé** de la liste réellement présente, jamais recopié
  d'ici.

⛔ Ce ticket ne relâche **aucune** conduite : le STOP `parked`/`wont` reste un STOP
(régime de l'Étape 6), les escalades hors lot restent signalées et non traitées
(Étape 2), et le lot proposé reste ce qu'il est — le changement porte **uniquement**
sur le fait que ces trois faits cessent de produire un arrêt bloquant.

## Portée

Dépôt : `claude-config` (`$HOME/.claude`). **Trois fichiers.**

⚠️ **Ordre — ce ticket est le SECOND livré, et il l'est effectivement.** Ses deux
`blockedBy` sont levés : SKILL-139 et SKILL-140 sont `shipped` —
`cd "$HOME/.claude" && node tools/backlog/backlog.mjs list`. SKILL-140 a **ajouté**
le signal `(vi)` à la même liste fermée et porté le mot de dénombrement de « cinq » à
« six » ; ce ticket en **retire** trois. Les deux se disputaient donc la même valeur,
et ⛔ **elle ne se fige pas ici** (`rules/maturation.md`, contrôle 6) : ce § Portée ne
nomme **aucun** nombre final, et l'implémenteur **re-dérive** le mot de dénombrement
des entrées réellement présentes dans le bloc de gate au moment où il écrit. Même règle
que le dépôt applique déjà à deux tickets sous un même plafond à marge nulle :
`grep -n "Ne PAS pré-additionner" __tests__/skill-size-ceiling-coherence.test.js`.

⚠️ **Péremption — aucun numéro de ligne n'est cité dans ce § Portée**, et c'est
délibéré : entre la maturation de ce ticket et son implémentation, SKILL-140 a décalé
`commands/mature.md` d'environ 210 lignes. Chaque porteur se **re-localise** par le
grep de son item, jamais par un numéro.

**1. `commands/mature.md` — § Récap avant effets de bord.** Quatre endroits, tous
re-localisés par :

```bash
cd "$HOME/.claude" && grep -n "signaux l'arment\|(ii) parked\|(iii) escalades\|(v) lot non\|Sans argument\|cas 0 ne désarme\|cinq mutations" commands/mature.md
```

⚠️ Le motif dit `signaux l'arment`, jamais `Cinq signaux` : le mot de dénombrement est
précisément ce que ce ticket change, et un motif qui le contient serait muet le jour où
il a déjà bougé — ce qui est arrivé avec SKILL-140.

- le **bloc de gate** perd ses lignes `(ii)`, `(iii)` et `(v)` ;
  `(i)` et `(iv)` sont inchangés, clés comprises ;
- la phrase d'ouverture du paragraphe de la gate voit son mot de
  dénombrement re-dérivé — voir l'⚠️ d'ordre ci-dessus. Le reste de la phrase
  (« La liste est **fermée**, et c'est le **seul** critère ») est **inchangé** :
  ce ticket raccourcit la liste, il ne touche pas au régime qui la lit ;
- la liste « Ce qu'« oui » autorise » perd ses puces **(ii)**, **(iii)** et **(v)**
  — six puces aujourd'hui, pas cinq. Les puces `(i)`, `(iv)` et `(vi)` sont inchangées — y compris les deux
  ⚠️ que SKILL-139 a posées dans celle de `(iv)` ;

  > ⚠️ **Supersédé par SKILL-142** — **borné à la puce `(vi)`**, déclarée
  > inchangée ici : elle est **supprimée** avec son signal, et `(iv)` clôt
  > désormais la liste — ce qui déplace la borne de fin qu'un test y prenait.
  > Restent vivantes, intactes : la puce `(i)`, celle de `(iv)`, et les deux ⚠️
  > que SKILL-139 a posées dans cette dernière.

- le **bandeau** : la ligne `Lot` gagne la mention de constitution du lot
  (énuméré / proposé), qui est ce qui rend la démotion de `(v)` sans perte.

⛔ **Ce que ce ticket ne touche pas dans ce même §**, et qu'il serait tentant de
« nettoyer par symétrie » : l'énumération « **les cinq mutations** que la suite
produira » n'a **aucun** rapport avec le nombre de signaux —
c'est le compte des effets de bord, que SKILL-140 laisse lui aussi à cinq. Vérifier
avant de toucher : `grep -n "cinq mutations" commands/mature.md`.

**2. `commands/mature.md` — § Arguments et clause du cas 0.** Deux clauses nomment
`(v)` comme un signal armé, et deviennent fausses avec lui :

- § Arguments, puce « Sans argument » : « ne mute rien avant le rendu du
  bandeau […] ni avant la **réponse** à la gate, que ce régime arme **toujours** par
  le signal (v) ». Elle est réécrite sur le régime neuf — ce mode d'entrée n'arme
  plus la gate, et ce qu'il produit est la **mention de constitution** dans le
  bandeau. La deuxième moitié de la puce (« Il ne devine **jamais** un lot depuis le
  backlog ») est **inchangée** : c'est une conduite, pas un armement ;
- la clause ⛔ « Le cas 0 ne désarme que (iv) », posée par SKILL-139,
  prend `(v)` et `(i)` comme ses **deux exemples** de signaux orthogonaux au dosage.
  L'exemple `(v)` disparaît avec le signal ; l'exemple `(i)` reste. ⛔ La clause
  elle-même **ne disparaît pas** — elle borne le cas 0 au seul `(iv)`, ce qui reste
  vrai et reste nécessaire.

**3. `__tests__/recap-bandeau-gate-coherence.test.js`.** Fichier existant, nommé
d'après son sujet. Les familles à amender, re-localisées par :

```bash
cd "$HOME/.claude" && grep -n "SIGNAUX_MATURE\|signaux\`\|sans argument" __tests__/recap-bandeau-gate-coherence.test.js
```

- `SIGNAUX_MATURE` — **six** entrées depuis SKILL-140 — et le commentaire ⛔ qui le
  précède (« Elle est passée de CINQ à SIX avec SKILL-140 (D5) ») — ce commentaire
  porte une affirmation que ce ticket rend fausse, et il est amendé **avec** la
  constante :
  une constante corrigée sous un commentaire périmé est le mode d'échec que ce dépôt
  attrape le plus souvent ;
- **R2**, qui asserte l'exhaustivité de la liste via `attendreSignaux` ;
- le cas « § Arguments : « sans argument » nomme le bandeau ET la gate que (v) arme »
  — son sujet disparaît, il est **réécrit** sur le régime neuf, jamais
  supprimé : c'est lui qui empêche que la puce redevienne muette sur ce que fait ce
  mode d'entrée ;
- le cas posé par SKILL-139, dont SKILL-140 a déjà amendé le titre (« … et la liste
  vaut toujours **six** signaux ») — sa moitié « clé de (iv) » reste, sa moitié de
  dénombrement est re-dérivée. ⚠️ Ce titre a déjà changé une fois : l'ancrer sur le
  mot de dénombrement le re-périmerait au ticket suivant ;
- les **messages d'échec et commentaires** qui énumèrent les signaux **sans les
  asserter**. Ils restent **verts** après la démotion et deviennent **faux** : celui
  qui tombera sur ce rouge lira que « un `/mature` sans argument arme TOUJOURS (v) ».
  C'est le mode d'échec que ce dépôt répète le plus — on corrige la clause, jamais le
  commentaire qui la porte. Les localiser par :

  ```bash
  cd "$HOME/.claude" && grep -n "(ii)\|(iii)\|(v)\b" __tests__/recap-bandeau-gate-coherence.test.js
  ```

  ⛔ **Deux des occurrences rendues ne sont PAS de ce ticket** : celles qui proposent
  d'ajouter un signal `(ii)` au bloc de gate de **`/sdd-run-ticket`** (mutations-témoins
  de R3, dont l'unique signal est `cross-repo`). Leur `(ii)` est une étiquette
  hypothétique, pas le signal `parked/wont` de `/mature`. Les toucher serait le geste
  « nettoyer par symétrie » que le § Hors-scope interdit. Le critère de tri :
  l'occurrence parle-t-elle de la gate de `/mature` ou de celle de `/sdd-run-ticket` ?

⛔ **Hors § Portée par convention** (`rules/maturation.md`, § « Portée
conventionnelle ») : les **bandeaux de supersession** à poser dans `specs/skill-134.md`
(§ D2, qui décide la liste à cinq signaux) et dans `specs/skill-139.md` (§ Tests,
item 2, qui asserte « exactement cinq signaux »). Les deux tickets sont `shipped` —
`node -e "const b=require('/c/Users/gibou/.claude/backlog.json');console.log(b.tickets.filter(t=>/SKILL-(134|139)/.test(t.id)).map(t=>t.id+':'+t.status).join(' '))"` —
donc des comptes rendus datés. Le dépôt prescrit ce geste sans latitude
(`commands/mature.md`, § Étape 5) ; leur présence au diff n'est pas un dépassement.

⚠️ **Aucun plafond de taille n'est en jeu.** Les cinq plafonds couvrent
`commands/sdd-run-ticket.md`, `prompts/`, `steps/`, `CLAUDE.md` et `rules/` — aucun ne
couvre `commands/mature.md`, `__tests__/` ni `specs/`. Constat :
`grep -n "^const PLAFOND_[A-Z_]* =\|^const [A-Z_]*FILE = " __tests__/skill-size-ceiling-coherence.test.js`.
⛔ Ne pas en déduire qu'il n'y a rien à re-mesurer si une passe ultérieure élargit la
portée : le geste serait alors une décision de portée, pas un geste conventionnel.

## Hors-scope

- **Le signal `(iv)` et son prédicat d'armement.** Livrés par SKILL-139, intacts ici —
  clé, prose, les deux renvois d'étape et les deux ⚠️ de sa puce. Hors-scope **actif** :
  le § Tests l'asserte positivement.
- **Le signal `(vi)`** et tout ce que SKILL-140 a livré (ligne `Profondeur`, sonde,
  section `## Inventaire`). Ce ticket ne le touche pas ; il se contente de ne pas figer
  le nombre qui le compte.

  ⚠️ **Et c'est un hors-scope qui coûte, assumé ici plutôt que passé sous silence.**
  `(vi)` satisfait la définition de la **nature 2** que le § Cause racine ci-dessus
  pose — sa propre puce dit que « oui » n'approuve aucun contenu, n'autorise pas à
  sauter la section, et que le fait sur lequel il arme se lit dans le bandeau :
  `sed -n '/^- \*\*(vi)\*\*/,/^$/p' commands/mature.md`. Le démoter avec les trois
  autres reviendrait pourtant à renverser une décision que SKILL-140 a prise
  **explicitement** (son D5 : rejoindre la liste fermée « plutôt que de créer un arrêt
  propre »), livrée quelques jours plus tôt, dans un ticket qui ne la nomme pas. Cette
  question a donc son propre ticket — [SKILL-142](skill-142.md), `blockedBy` celui-ci —,
  et ⛔ **ce ticket ne la tranche pas** : il ne démote pas `(vi)`, et il n'écrit pas non
  plus la justification de son maintien. Tant que SKILL-142 n'est pas tranché, le
  critère de nature n'explique pas toute la liste ; c'est écrit ici plutôt que
  découvert à la revue.

  > ⚠️ **Supersédé par SKILL-142** — **borné au maintien de `(vi)`** : la question
  > est tranchée, et le signal est **démoté** comme ses trois voisins. Le critère
  > de nature explique désormais toute la liste, qui ne porte plus que `(i)` et
  > `(iv)`. ⛔ Ce qui a clos l'arbitrage n'est pas le seul critère de nature, mais
  > un fait mécanique : à `2+`, le plancher de l'Étape 5.5 relève le dosage, donc
  > `(iv)` était armé partout où `(vi)` l'était — l'intention du D5 de SKILL-140
  > (« ne créer aucun arrêt propre ») est satisfaite **sans** lui. Reste vivant :
  > tout le reste de ce que SKILL-140 a livré — la sonde de l'Étape 1, la ligne
  > `Profondeur` du bandeau, le plancher de dosage et la section
  > `## Inventaire` —, qu'aucun des deux tickets ne touche.
- **La gate de `/sdd-run-ticket`** (§ Étape 5), dont l'unique signal est déjà
  `cross-repo`. Rien à y démoter — et c'est précisément le modèle dont ce ticket
  rapproche `/mature`. Hors-scope **actif** : R3 l'asserte déjà.
- **Les conduites que les trois signaux rapportaient** : le STOP `parked`/`wont` de
  l'Étape 6, le « signalées et non traitées » de l'Étape 2, et l'interdit de deviner
  un lot depuis le backlog. Aucune n'est relâchée, aucune n'est réécrite.
- **Le bandeau comme bloc informatif** (jamais interrogatif) et la règle d'arrêt de la
  gate (« toute autre réponse, y compris l'absence de réponse → arrêter »), tous deux
  posés par SKILL-134. Inchangés.
- **`commands/reflect.md` et `commands/improve-skill.md`** — hors-scope actif de
  SKILL-134 (D8), asserté par son § Tests 7. Le geste « nettoyer par symétrie » est le
  même piège ici.

## Tests

> ⚠️ **Supersédé par SKILL-150** — **borné aux cas 2, 9 et 11** : la clé
> `/^proposition overridable$/` n'existe plus — `(iv)` a quitté la gate sans
> remplaçant (D1 de specs/skill-150.md) — et celle de `(i)` n'est plus
> `/^cross-repo$/` mais `/^dépôt ambigu$/`, dans les deux skills (D2). La clause
> ⛔ « le cas 0 ne désarme que (iv) » (cas 9) est réécrite : le dosage ne
> désarme pas la gate, `(i)` lui est orthogonal ; et R3 (cas 11) est amendée sur
> la nouvelle clé. Reste vivant : l'égalité d'ensembles, le mot de dénombrement
> dérivé, et les autres cas.

> ⚠️ **Supersédé par SKILL-236** : la gate disparaît avec `(i)`, son dernier
> signal — plus d'égalité d'ensembles, de mot de dénombrement, de puce « oui »
> ni de clause du dosage à garder (R140.1-2, R141.1, R141.3-4, R141.6 retirés).

Tous dans `__tests__/recap-bandeau-gate-coherence.test.js`. Chaque cas nomme en
commentaire la mutation-témoin qui doit le faire rougir, et cette mutation est
**rejouée** (rouge constaté, puis révertie), pas seulement décrite.

1. **La liste fermée ne porte plus `(ii)`, `(iii)` ni `(v)`.** `SIGNAUX_MATURE` est
   réduit, et `attendreSignaux` (R2) asserte l'exhaustivité : ni signal manquant, ni
   signal en trop. ⚠️ Témoin : réintroduire une ligne `(ii) parked/wont — …` dans le
   bloc de gate → rouge.
2. **Les clés de `(i)` et `(iv)` sont inchangées.** Motifs ancrés `/^cross-repo$/` et
   `/^proposition overridable$/`. ⚠️ Témoin : élargir l'une des deux → rouge. C'est ce
   qui empêche qu'une renumérotation des romains emporte les deux survivants.
3. **Le mot de dénombrement s'accorde avec la liste réellement présente** — assertion
   **dérivée**, jamais littérale : le nombre écrit en toutes lettres dans la phrase
   d'ouverture est comparé au nombre d'entrées comptées dans le bloc de gate.
   ⚠️ Témoin : retirer une ligne de signal sans toucher au mot → rouge. C'est
   l'assertion qui rend l'ordre de livraison avec SKILL-140 sans conséquence, et sans
   laquelle le § Portée aurait dû figer un nombre (contrôle 6).
4. **La liste « Ce qu'« oui » autorise » a exactement une puce par signal armé, et
   aucune de plus.** Les labels des puces sont comparés aux labels du bloc de gate.
   ⚠️ Témoin : laisser la puce `(iii)` en place après avoir retiré son signal → rouge.
   Sans ce cas, la démotion pourrait ne se faire qu'à moitié, du côté invisible.
5. **Le bandeau porte la mention de constitution du lot sur sa ligne `Lot`.**
   ⚠️ Témoin : retirer la mention → rouge : le fait que `(v)` portait ne serait plus
   constatable nulle part, et la démotion deviendrait une perte.
6. **Le bandeau ne pose toujours aucune question** — R1 rejouée contre la section
   amendée. ⚠️ Témoin : supprimer ce cas → une régression de R1 introduite par cet
   amendement passerait inaperçue.
7. **Le § Arguments ne dit plus que le régime sans argument arme la gate**, et dit ce
   qu'il produit à la place (la mention de constitution). Deux assertions, une par
   moitié — une assertion unique laisserait passer la moitié muette. ⚠️ Témoin :
   rétablir « que ce régime arme **toujours** par le signal (v) » → rouge.
8. **Le § Arguments continue d'interdire de deviner un lot depuis le backlog.**
   Hors-scope actif, assertion positive. ⚠️ Témoin : retirer la phrase → rouge : c'est
   la conduite que ce ticket ne relâche pas, et le geste le plus probable d'un
   implémenteur pressé est de réécrire la puce en entier.
9. **La clause ⛔ « le cas 0 ne désarme que (iv) » survit, et ne cite plus que des
   signaux existants.** ⚠️ Témoin : y laisser l'exemple `(v)` → rouge. ⚠️ Le motif
   **aplatit les blancs** (`\s+`) : la prose de ce fichier est enroulée à la main et
   un motif littéral serait vert d'office.
10. **Le régime de la gate est inchangé** : « La liste est **fermée**, et c'est le
    **seul** critère », et la règle d'arrêt sans défaut. R4 rejouée. ⚠️ Témoin :
    réécrire « Sinon **continuer** » sous la gate → rouge.
11. **`/sdd-run-ticket` garde son signal unique** — R3 rejouée sans amendement.
    ⚠️ Témoin : supprimer ce cas → une démotion appliquée par symétrie au mauvais
    skill passerait.
12. **Les deux bandeaux de supersession sont posés**, détectés par le helper partagé
    `__tests__/helpers/bandeau-supersession.js` — jamais par un motif recopié, que Q1
    de `commands-shape-coherence.test.js` interdit déjà à ce fichier. Une assertion
    **par site** (`specs/skill-134.md` § D2, `specs/skill-139.md` § Tests). ⚠️ Témoin :
    retirer l'un des deux → rouge, en nommant le site.
13. **Le commentaire de `SIGNAUX_MATURE` ne contredit plus la constante.** Assertion
    sur le **texte du fichier de test** : il ne doit plus affirmer que la liste reste à
    cinq. ⚠️ Témoin : laisser le ⛔ « Elle reste à CINQ » → rouge. Sans ce cas, la
    constante serait juste sous un commentaire faux — et c'est le commentaire que le
    prochain implémenteur lira.

**Rejoués, non modifiés, et nommés comme condition de sortie** : R1 (le bandeau ne
pose pas de question), R3 (`/sdd-run-ticket`, signal unique), R4 (aucun défaut
« oui »), les familles R139.* (prédicat d'armement de `(iv)`), MAT25 (le tableau de
dosage), et Q1 de `commands-shape-coherence.test.js`.

## Vérification

Dans le worktree du ticket. ⚠️ Les worktrees de ce dépôt vivent **hors** de son
arborescence (`CLAUDE.md` global, § « Environnement de test ») et `node_modules/` y
est gitignoré : `npm install` y est un **préalable réel**. Constater plutôt que
présumer, depuis le worktree :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

Échec → `npm install` dans CE worktree, puis :

```bash
npm test
```

Suite **entière** verte, sans exception. Les fichiers concernés, à jouer aussi
isolément pendant le cycle :

```bash
npm test -- recap-bandeau-gate
npm test -- commands-shape
npm test -- mature-skill
```

Aucun plafond n'étant en jeu (§ Portée), `npm test -- skill-size-ceiling` doit rester
vert **sans retouche** — et son échec serait le signe que la portée a débordé, pas
qu'un plafond est à rehausser.

Enfin, le régime neuf est **rejoué sur une invocation réelle**, puisque aucun test ne
peut observer un agent en train de ne pas s'arrêter (limite déclarée en tête du
fichier de test) — deux constats, depuis une session ouverte **dans** `claude-config`
pour que `(i)` ne s'arme pas :

- `/mature <un ticket ordinaire>`, lot de 1 énuméré, cas 0 → le bandeau s'affiche, sa
  ligne `Lot` dit « énuméré », **aucune question**, la passe enchaîne dans le même
  tour ;
- `/mature` **sans argument** → le bandeau s'affiche, sa ligne `Lot` dit « proposé »,
  et **aucune question** n'est posée non plus. C'est le constat qui distingue ce
  ticket d'une simple suppression : le fait que `(v)` portait est toujours devant
  l'utilisateur, il ne l'arrête plus.
