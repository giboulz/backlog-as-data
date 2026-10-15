---
id: SKILL-98
title: Skill mature : maturation par lot et fermeture d escalade sous gate
type: ticket
status: shipped
priority: should
kind: feature
blockedBy: SKILL-97
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-02
---

# SKILL-98 — `/mature` : le geste réel, outillé

## Problème

La maturation d'un ticket n'a pas de skill. `/mature-epic` existe mais n'est
quasiment jamais invoqué. Constat sur 1 249 transcripts, via le champ
`attributionSkill` :

```bash
cd ~/.claude/projects
find . -name '*.jsonl' | wc -l
for s in sdd-run-ticket send mature-epic backlog reflect; do echo -n "$s "; grep -rl "\"attributionSkill\":\"$s\"" --include='*.jsonl' . | wc -l; done
grep -rlE '(backlog\.mjs|backlog --) mature [A-Z]{2,}-[0-9]+' --include='*.jsonl' . | wc -l
```

- `/sdd-run-ticket` : 189 sessions · `/send` : 163
- `/mature-epic` : **5** · `/backlog` : **4** · `/reflect` : 0
- exécution réelle de `mature <ID>` : **65** sessions

La maturation se fait donc ~13× plus souvent **hors** des deux skills censés la
porter que par eux.

La conversation whereismycard `claude/seo-release-pages-improvement-2c60ad`
(30-31 août) donne la forme réelle du geste : une conversation-pilote longue, où
l'utilisateur explore un besoin, obtient un découpage, puis fait revenir la
maturation **quatre fois**, **par lots** et **en milieu de conversation** — « mature
la première vague », « on mature le ticket 15 », « ok pour les 3, mature le » —
chaque fois en amont d'un `/sdd-run-ticket` lancé dans une autre conversation.

`/mature-epic` ne peut pas servir cette forme : il exige un id d'épic préexistant,
une intention déclarée en ouverture de session, et il fait un one-shot brief →
barrière → challenger → découpage, alors que le découpage est déjà fait quand la
maturation commence.

Le chemin de retour manque aussi. Dans cette même conversation, l'utilisateur
redemande systématiquement le même format d'arbitrage d'escalade (« donne moi le
problème, les solutions possibles, et ta préco »), et enchaîne escalade et maturation
dans une seule phrase (« on traite les escalades du 16 […] et on mature le
ticket 15 »).

## Décision

Un verbe, **`/mature`**, dont l'unité est le **lot** et non le ticket.

- `/mature <ID...>` accepte N ids ; sans argument, les tickets dont la conversation
  vient de parler.
- Il lit **toujours** `backlog escalations` d'abord : si le ticket porte des escalades
  ouvertes, il bascule en mode arbitrage sans qu'on le lui demande. Refermer une E1
  est une re-maturation — même méthode, même gate —, donc un seul verbe et pas deux.
- Format d'arbitrage figé : problème · options · préco, puis attente.
- **Gate de fermeture** : pas de `escalations close` sans la ligne de diagnostic dans
  `## Escalades (D10)`. Quand la réponse est `aucun`, le skill **ouvre lui-même** le
  ticket `SKILL-NN` dans `~/.claude`, avec l'id alloué à ce moment-là et jamais
  pré-écrit (contrôle 6).
- Il **pointe** vers `~/.claude/rules/maturation.md` ([SKILL-97](skill-97.md)) au lieu
  de recopier les contrôles : un seul domicile pour la méthode.
- Il est explicitement la prémisse de `/sdd-run-ticket`.

Le déclenchement en langage naturel compte autant que l'invocation explicite : la
description du skill doit matcher « mature la première vague », « mature le 15 »,
« ok pour les 3, mature le ».

## Portée

Quatre fichiers, dont deux neufs.

| Fichier | État | Ce qu'il porte |
|---|---|---|
| `commands/mature.md` | **neuf** | le skill (structure ci-dessous) |
| `__tests__/mature-skill-coherence.test.js` | **neuf** | les tests de forme du § Tests |
| `commands/sdd-run-ticket.md` | modifié | **une ligne** : le message d'arrêt `maturing` nomme `/mature` |
| `__tests__/skill-size-ceiling-coherence.test.js` | modifié | `PLAFOND_SKILL` re-mesuré |

### D1 — La description du skill EST sa première ligne

Un `commands/*.md` de ce dépôt n'a pas de frontmatter : la description offerte au
modèle pour le déclenchement en langage naturel est le **titre `#` de la ligne 1**.
Constat (les douze skills, ligne 1 contre l'entrée du listing de skills exposé à la
session) :

```bash
cd "$HOME/.claude" && head -1 commands/*.md
```

Conséquence directe sur ce ticket : les trois tournures du § Décision (« mature la
première vague », « mature le 15 », « ok pour les 3, mature le ») ne se placent
**nulle part ailleurs** que dans ce titre. Aucun frontmatter `description:` n'est
introduit — ce serait un motif neuf dans un dossier qui n'en a aucun, et le § Tests
n'a alors plus de porteur unique à ancrer.

### D2 — Structure de `commands/mature.md`

> ⚠️ **Supersédé par SKILL-134** — **borné à la seule ligne
> `## Récap avant effets de bord`** du tableau ci-dessous : son contenu n'est plus
> « récap + confirmation, défaut oui » mais **deux blocs** — un bandeau informatif
> jamais interrogatif, toujours rendu, puis une gate bloquante rendue seulement sur
> signal et sans aucun défaut. **Toutes les autres lignes du tableau restent
> vivantes**, titres exacts compris : SKILL-134 ne renomme aucune section.

Titres de section **exacts** (le § Tests s'y ancre) :

| Section | Contenu |
|---|---|
| `# /mature …` | la description-déclencheur (D1) |
| préambule | ce que le skill est, et qu'il est la **prémisse** de `/sdd-run-ticket` |
| `## Pré-requis` | résolution de l'outil backlog **et** du fichier de méthode (D4) |
| `## Arguments` | `/mature <ID...>` · sans argument (D3) |
| `## Étape 1 — Constituer le lot` | résoudre les ids, les afficher, ne rien muter |
| `## Étape 2 — Escalades d'abord` | `escalations` **toujours**, avant toute autre lecture (D5) |
| `## Étape 3 — Arbitrage` | le format figé, puis l'attente (D6) |
| `## Étape 4 — Gate de fermeture` | les cinq régimes de D7 |
| `## Étape 5 — Maturer` | renvoi à la méthode (D4), jamais sa recopie |
| `## Étape 6 — Poser le triplet` | l'appel `mature` de l'outil (D8) |
| `## Récap avant effets de bord` | récap + confirmation, défaut oui (D9) |

Le skill est **générique**, comme `/reflect` et `/sdd-run-ticket` : il tourne dans
le projet courant et lit **son** backlog. Aucun projet n'est écrit en dur.

### D3 — Le lot est l'unité, dans les deux régimes d'appel

Les deux régimes sont écrits, aucun n'est laissé à l'inférence :

- **`/mature <ID...>`** — N ids séparés par des espaces, dans l'ordre donné.
- **Sans argument** — le skill **propose** la liste des tickets dont la conversation
  vient de parler, et ne mute rien avant le récap de D9. Il ne devine jamais un lot
  depuis le backlog (« tous les `maturing` » n'est pas ce que l'utilisateur a dit).

Un id absent du backlog du projet courant fait **stopper** en le nommant, sans
toucher au reste du lot : le lot n'est pas exécuté à moitié en silence.

### D4 — La méthode est ailleurs, et le skill l'ouvre lui-même

`## Étape 5` **pointe** `rules/maturation.md` du dépôt de config globale et
n'en recopie ni les sept contrôles, ni le rituel de fermeture E1, ni l'échelle de
choix du modèle. Le chemin se résout par `homedir()`, jamais par un `~/` littéral
(le contrôle D2 de `commands-shape-coherence.test.js` refuse le tilde) :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','rules','maturation.md'))"
```

⚠️ Le skill **ordonne de le lire**, il ne présume pas qu'il est chargé : la règle
est path-scopée sur `specs/**/*.md` **relativement au cwd de la session**, donc elle
ne s'injecte pas quand on mature depuis un autre dépôt — le cas nominal de ce skill
(`rules/maturation.md`, § d'ouverture, et `CLAUDE.md` global § Maturation).

### D5 — `escalations` d'abord, toujours

`## Étape 2` s'exécute **inconditionnellement**, avant l'Étape 5 et avant tout appel
à `mature` — y compris quand l'utilisateur n'a parlé que de maturation :

```bash
cd "<RACINE_PROJET>" && node "$HOME/.claude/tools/backlog/backlog.mjs" escalations
```

Sortie vide → le lot n'a aucune escalade ouverte, sauter les Étapes 3 et 4. Sortie
non vide → **intersecter** avec le lot : seules les escalades des ids du lot
basculent en arbitrage ; celles des autres tickets sont **signalées et non traitées**
(le lot est ce que l'utilisateur a nommé, pas ce que l'outil a trouvé).

### D6 — Format d'arbitrage figé

Trois blocs, dans cet ordre, un par escalade : **le problème** (ce que l'escalade
constate, avec ce qui le prouve — fichier, ligne, citation, repris de l'entrée
`###`) · **les options** (les issues possibles, chacune avec son coût) · **la préco**
(ton choix, en une phrase, et pourquoi).

Puis **attendre**. Le skill rend la main et ne referme rien tant que l'utilisateur
n'a pas tranché : c'est le seul point d'arrêt bloquant du skill, et il n'a pas de
défaut implicite (contrairement au récap de D9).

### D7 — Gate de fermeture : les cinq régimes

`## Étape 4` dit ce qu'elle fait de **chacun** de ces cas — le rituel de
`rules/maturation.md` ne porte que sur le premier :

| Régime | Ce que la gate exige avant `escalations close` |
|---|---|
| (a) **E1 dont la cause est une clause fausse de la spec** | la **ligne de diagnostic** présente dans l'entrée `###` de `## Escalades (D10)` : **un numéro (1 à 7)** ou **`aucun`** |
| (b) **E1 qui conteste une décision produit** (pas une clause fausse) | l'arbitrage écrit dans l'entrée, **pas** de diagnostic : la méthode n'est pas en cause |
| (c) **E3** (la correction cassait un test vert) | l'arbitrage écrit, **pas** de diagnostic — même raison qu'en (b) |
| (d) réponse **`aucun`** en (a) | **en plus** : un ticket `SKILL-NN` ouvert dans `~/.claude`, dont l'id est **cité dans la même ligne**, **avant** le `close` |
| (e) escalade **déjà close** (visible en `escalations --all`) | ne rien faire, ne pas re-fermer |

En (a), (b) et (c), si la ligne manque, le skill **ne la fabrique pas** : il la
demande via le format de D6, écrit ce que l'utilisateur tranche, puis ferme.

**Où** : l'entrée `###` concernée de la section `## Escalades (D10)` de la spec du
ticket, en édition de **corps** — le frontmatter reste muté exclusivement par
l'outil, et l'insertion du marqueur de fermeture appartient au verbe :

```bash
cd "<RACINE_PROJET>" && node "$HOME/.claude/tools/backlog/backlog.mjs" escalations close "<ID>" --by "<ID>" --date "<YYYY-MM-DD>" --which "<tag>"
```

`--which` est **requis** dès qu'un ticket porte plus d'une escalade — sans lui, la
cible est ambiguë.

### D8 — L'id du `SKILL-NN` de (d) est alloué au moment de l'ouverture

Jamais pré-écrit, jamais dérivé d'un `list` lu plus tôt dans la conversation :
entre les deux, une session parallèle peut avoir pris le numéro (contrôle 6 de la
méthode). Le skill constate le prochain libre **juste avant** d'appeler `new`, et
si `new` refuse — il refuse un id déjà pris dans le worktree **et** sur `main`, et
propose alors le prochain libre — il **reprend l'id proposé** au lieu d'incrémenter
de lui-même :

```bash
cd "$HOME/.claude" && ls specs/skill-*.md | sort -V | tail -3
cd "$HOME/.claude" && node tools/backlog/backlog.mjs new "SKILL-NN" --title "…" --priority should
```

C'est la **seule** mutation cross-dépôt du skill, et elle est prescrite par la
méthode elle-même (`~/.claude` est le domicile des tickets dont le livrable est un
skill global — `CLAUDE.md` global, § « Où ouvrir le ticket »).

### D9 — Triplet posé par l'outil, date jamais inventée, récap avant effets

> ⚠️ **Supersédé par SKILL-134** — **borné à la seule clause de récap** de cette
> section : le `Procéder ? (oui / non — défaut oui)` et son « sinon continuer ».
> `## Récap avant effets de bord` porte désormais **deux** blocs — un bandeau
> informatif jamais interrogatif, toujours rendu, et une gate bloquante rendue
> seulement sur signal, sans aucun défaut. Les **deux autres clauses de cette
> section restent vivantes** : l'appel `mature` par l'outil et son `--date`
> obligatoire, que MAT12 tient vertes en se réclamant nommément de « SKILL-98,
> D9 ».

`## Étape 6` appelle l'outil, jamais une édition à la main, et passe la date du jour
explicitement (contexte `currentDate` de la session) :

```bash
cd "<RACINE_PROJET>" && node "$HOME/.claude/tools/backlog/backlog.mjs" mature "<ID>" --model "<m>" --effort "<e>" --review "<none|light|deep>" --date "<YYYY-MM-DD>"
```

`## Récap avant effets de bord` liste, **avant** toute mutation : le lot résolu, les
escalades trouvées et leur issue, et le triplet proposé pour chaque ticket. Il se
ferme sur `Procéder ? (oui / non — défaut oui)` : réponse explicitement `non`/`n` →
arrêter ; sinon continuer — un skill invoqué explicitement ne redemande pas
l'autorisation qu'il vient de recevoir.

⛔ Le skill **ne commite pas**. Comme `/backlog` (§ Étape 2), il rappelle en fin de
course que le commit des `.md` mutés + `backlog.json` reste à faire.

### D10 — Ce que touche `commands/sdd-run-ticket.md`

**Une seule ligne** : la cellule `maturing` du tableau de l'Étape 1.5, qui propose
aujourd'hui la commande CLI nue, nomme **`/mature <TICKET-ID>`** en tête, la commande
restant derrière comme équivalent. Rien d'autre n'est touché dans ce fichier.

⚠️ **Ce fichier est à marge nulle sous son plafond de taille.** Constat au moment
d'écrire cette spec — à **rejouer** au moment d'implémenter, la valeur ayant pu
bouger :

```bash
cd "$HOME/.claude" && node -e "const fs=require('fs');const s=fs.readFileSync('commands/sdd-run-ticket.md','utf8').replace(/\r\n/g,'\n');console.log(Buffer.byteLength(s,'utf8'))" && grep -n 'const PLAFOND_SKILL' __tests__/skill-size-ceiling-coherence.test.js
```

À l'écriture : `94775` octets pour un `PLAFOND_SKILL` de `94775` — **zéro octet de
marge**. Toute addition, si courte soit-elle, fait rougir S2. `PLAFOND_SKILL` est
donc re-mesuré et rehaussé **dans le même commit**, en une ligne, comme le message
d'échec de S2 le prescrit.

Les quatre autres plafonds (`PLAFOND_PROMPTS`, `PLAFOND_STEPS`, `PLAFOND_CLAUDE_MD`,
`PLAFOND_RULES`) sont **également à marge nulle** (même commande, adaptée) : ce
ticket n'écrit dans aucun de leurs dossiers, donc aucun ne bouge — c'est une
non-régression **énumérée**, pas un « rien d'autre ne change ».

## Hors-scope

- **Aucun plafond de taille pour `commands/mature.md`.** Les plafonds existants
  gardent des surfaces chargées à **chaque** session (`CLAUDE.md`, `rules/`) ou le
  poste fixe le plus lourd d'un orchestrateur (`sdd-run-ticket.md`) ; un skill lu à
  l'invocation n'est ni l'un ni l'autre. Le jour où il le devient, c'est un ticket.
- **`/backlog` n'est pas absorbé ni modifié.** Il reste le wrapper mince du CLI ;
  `/mature` est l'orchestration de la **méthode** par-dessus. La doctrine « quand
  choisir `deep` » et le renvoi à l'échelle de modèle restent chez lui — `/mature`
  n'en pose pas une seconde copie.
- **Pas de résolution cross-repo du ticket à maturer.**
  > ⚠️ **Supersédé par SKILL-102** : `/mature` branche désormais son Étape 1 sur le
  > verbe `resolve` de `tools/sdd/preflight.mjs` — le cas nominal identifié par
  > SKILL-102 § Problème (un `SKILL-NN` vit dans `$HOME/.claude`, quel que soit le
  > dépôt d'où l'on mature) était précisément ce que cette clause excluait à tort.
  > Le paragraphe ci-dessous décrit l'arbitrage pris à la date de SKILL-98 ; il ne
  > prescrit plus.

  `/mature` mature les tickets du **projet courant** ; il n'a pas l'équivalent de
  l'outil `preflight` de `/sdd-run-ticket`. L'unique geste cross-dépôt est
  l'ouverture du `SKILL-NN` de D7 (d). Maturer le ticket d'un autre dépôt = ouvrir
  une session dans ce dépôt.
- **Ni barrière, ni challenger vierge, ni dosage.** Ils arrivent par
  [SKILL-99](skill-99.md), qui les récupère de `/mature-epic` en les indexant sur la
  taille du lot. Ce ticket-ci livre le squelette qui les accueillera ; il n'anticipe
  pas leur forme.
- **`commands/mature-epic.md` n'est pas touché** — ni supprimé, ni amendé, ni
  re-pointé. Il reste invocable et ses deux describes (H1, M1 de
  `commands-shape-coherence.test.js`) restent verts. Sa mise en caduc est
  [SKILL-99](skill-99.md), et elle seule.
- **Les specs livrées ne sont pas réécrites.** Une spec `merged`/`shipped` est un
  compte rendu daté ; aucune n'est retouchée pour mentionner `/mature`.

## Tests

Fichier neuf `__tests__/mature-skill-coherence.test.js` — nommé d'après son
**sujet** (le skill `/mature`), jamais d'après un ticket : il survivra à celui-ci et
[SKILL-99](skill-99.md) y écrira. ⛔ Ne pas les loger dans
`skill-size-ceiling-coherence.test.js` (réservé aux plafonds) ni dans
`commands-shape-coherence.test.js` (déjà >4 200 lignes).

Chaque cas nomme la **mutation-témoin** qui doit le faire rougir ; le rapport final
liste celles réellement appliquées et leur résultat.

1. **Le skill existe et n'est pas vide.** `commands/mature.md` est présent et son
   contenu non blanc. ⚠️ Mutation : supprimer le fichier → rouge.
2. **La description porte les déclencheurs (D1).** La **ligne 1** du fichier est un
   titre `# `, elle contient `/mature`, et elle contient au moins un mot de lot
   (`lot` · `vague` · `plusieurs`). ⚠️ Mutation : réduire la ligne 1 à
   `# /mature — maturer un ticket` → rouge. **Deux assertions séparées** (le titre,
   les déclencheurs) : une seule les laisserait disparaître à moitié.
3. **Les deux régimes d'appel sont écrits (D3).** La section `## Arguments` porte la
   forme variadique (`<ID...>` ou équivalent explicite « N ids ») **et** le cas sans
   argument. Une assertion par régime. ⚠️ Mutation : retirer le paragraphe « sans
   argument » → rouge.
4. **La méthode est pointée, pas recopiée (D4).** `rules/maturation.md` est cité
   **et** aucun des sept titres de contrôle n'apparaît en toutes lettres dans
   `commands/mature.md` (ancrer sur deux d'entre eux, littéraux, extraits de
   `rules/maturation.md`). ⚠️ Mutation : recopier les sept contrôles dans le skill
   → rouge.
5. **Aucun `~/` littéral pour résoudre le fichier de méthode (D4).** Le skill
   résout par `homedir()` ou `$HOME`. ⚠️ Mutation : écrire `~/.claude/rules/maturation.md`
   → rouge. (Redondant avec D2 de `commands-shape-coherence.test.js`, et
   délibérément : ce test-ci nomme la raison, l'autre balaie le dossier.)
6. **`escalations` précède la maturation (D5).** L'index du titre
   `## Étape 2 — Escalades d'abord` est **antérieur** à celui de
   `## Étape 6 — Poser le triplet`, et la section 2 appelle réellement
   `backlog.mjs … escalations`. ⚠️ Mutation : déplacer l'étape des escalades après
   l'étape du triplet → rouge. Ancrer sur l'appel CLI, pas sur la sous-chaîne
   « escalations » en prose (même ancrage que H1/test 1 pour `epic brief`).
7. **Le format d'arbitrage est figé, attente comprise (D6).** La section
   `## Étape 3` porte les trois blocs (problème · options · préco) **et** l'attente.
   Quatre assertions séparées. ⚠️ Mutation : retirer « préco » → rouge ; retirer
   l'attente → rouge.
8. **La gate conditionne réellement le `close` (D7 a).** La section `## Étape 4`
   réunit, ensemble : `escalations close`, `Escalades (D10)`, et l'exigence du
   diagnostic. ⚠️ Mutation : garder l'appel `close` en retirant la phrase qui le
   conditionne → rouge (une gate sans son geste bloquant est exactement ce que ce
   ticket refuse de livrer).
9. **Les DEUX issues du diagnostic sont écrites (D7 a).** Une assertion pour
   « un numéro (1 à 7) », une pour `aucun`. ⚠️ Mutation : retirer `aucun` → rouge.
   Deux `it()` distincts, pour la raison exacte de D3 de SKILL-94 : une assertion
   unique les laisserait disparaître à moitié sans rougir.
10. **Les régimes (b), (c) et (e) sont couverts (D7).** La section `## Étape 4`
    dit, pour chacun, ce qu'elle en fait — E1 de décision produit, E3, escalade déjà
    close. Une assertion par régime. ⚠️ Mutation : supprimer la ligne E3 → rouge.
11. **L'id de (d) n'est pas figé (D8).** La section porte à la fois l'interdit
    (« jamais pré-écrit » / « n'invente aucun id ») **et** la règle d'allocation
    (constat au moment d'ouvrir, reprise de l'id proposé par `new`). Deux
    assertions. ⚠️ Mutation : remplacer la règle d'allocation par un id littéral
    → rouge.
12. **Le triplet passe par l'outil, avec `--date` (D9).** La section `## Étape 6`
    appelle `backlog.mjs … mature` avec les quatre drapeaux `--model`, `--effort`,
    `--review`, `--date`. ⚠️ Mutation : retirer `--date` → rouge (le CLI n'invente
    jamais une date ; sans le drapeau la commande échoue à l'exécution, et rien ne
    l'aurait dit avant).
13. **Récap + confirmation à défaut oui (D9).** La section `## Récap avant effets de
    bord` existe et porte `défaut oui`. ⚠️ Mutation : retirer la ligne de
    confirmation → rouge.
    > ⚠️ **Supersédé par SKILL-134** : cet item est rendu **faux**. Le bandeau du
    > § Récap ne porte plus aucune question, donc aucun défaut ; la gate, rendue
    > seulement sur signal, n'en a pas non plus. MAT13 est **réécrit** — pas
    > supprimé : la mutation-témoin « réintroduire la question dans le bandeau »
    > garde son domicile historique.
14. **La prémisse est écrite dans les deux sens (D10).** `commands/mature.md` nomme
    `/sdd-run-ticket`, **et** `commands/sdd-run-ticket.md` nomme `/mature` dans sa
    cellule `maturing`. Deux assertions. ⚠️ Mutation : retirer `/mature` de la
    cellule → rouge.

**Non-régression, énumérée** (ces suites restent vertes, sans retouche) :
`commands-shape-coherence.test.js` — le fichier neuf `commands/mature.md` entre dans
le périmètre de `listCommandFiles()` et doit passer F1 (pas de dollar-chiffre), F2
(`bash -n` sur chaque bloc ```` ```bash ````), F3/R1 (placeholders déclarés, jamais
nus en fin de ligne) et D2 (pas de `~/`) ; les describes H1 et M1 (`/mature-epic`)
sont **hors d'atteinte** de ce ticket (§ Hors-scope). `skill-size-ceiling-coherence.test.js`
— S2 **change** (`PLAFOND_SKILL` rehaussé, D10) ; S1, S3, S5, S6 et S7 restent
verts à valeur inchangée, aucun de leurs dossiers n'étant écrit.

## Vérification

1. **Environnement.** Un worktree de `claude-config` vit en
   `<home>/claude-config-wt/<nom>`, **hors** de l'arborescence du dépôt, et
   `node_modules/` y est gitignoré : `npm install` y est un préalable explicite à
   `npm test`, pas un no-op (`CLAUDE.md` global, § « Environnement de test »).
   Constater plutôt que présumer :

   ```bash
   node -e "console.log(require.resolve('vitest/package.json'))"
   ```

2. **Suite complète verte**, depuis la racine du worktree :

   ```bash
   npm install && npm test
   ```

   `claude-config` n'exclut aucun fichier de test (pas de `vitest.config.*` ;
   `npm test` = `vitest run`) — la suite entière tourne, `commands-shape-coherence`
   et `skill-size-ceiling-coherence` compris.

3. **Les mutations-témoins des 14 cas** sont appliquées une à une, chacune constatée
   **rouge**, puis annulée — retour au vert vérifié. Le rapport final les liste avec
   leur résultat réel (jamais annoncé sans avoir été observé).

4. **Le plafond a bien mordu.** Avant de rehausser `PLAFOND_SKILL`, constater que
   S2 rougit sur l'ajout de D10 — un plafond rehaussé sans avoir vu son rouge est un
   plafond dont rien ne prouve qu'il mesurait le bon fichier.

5. **Zéro citation pendante.** Aucun `.md` suivi par git ne cite une section de
   `commands/mature.md` sous un titre qui n'existe pas :

   ```bash
   cd "$HOME/.claude" && git grep -n "commands/mature\.md" -- '*.md' '*.js'
   ```

## Escalades (D10)

### E1 (finding 10) — deux clauses de cette spec affirment verte une suite qui était déjà rouge
→ Traitée par SKILL-99 (2026-09-02).

**Finding 10 du registre de l'Étape 6.6**, remonté par deux relecteurs sur trois,
type **E1**. L'implémenteur l'avait déjà déclaré en **première passe**, avant la
gate ; c'est la même contradiction, et elle n'a qu'une entrée ici.

**Ce que la gate a trouvé.** Deux clauses de `specs/skill-98.md` énoncent un état
du dépôt qui était faux au moment où elles ont été écrites :

- § Vérification 2 — « **Suite complète verte**, depuis la racine du worktree :
  `npm install && npm test` » ;
- § Tests, non-régression énumérée — « `commands-shape-coherence.test.js` […]
  reste vert, sans retouche ».

Constat sur le commit relu (`676b288`), dans
`C:/Users/gibou/claude-config-wt/skill-98` :

```bash
npx vitest run
```

→ `Test Files 1 failed | 30 passed` · `Tests 1 failed | 1277 passed`. L'échec est
`__tests__/commands-shape-coherence.test.js`, describe **L1** — celui qui interdit
à tout `.md` du dépôt de citer l'**ancien nombre** de contrôles de la méthode de
maturation (la méthode en porte sept depuis SKILL-94). Porteur :
**`specs/skill-99.md`:227**, qui écrit — en décrivant une mutation-témoin — la
chaîne littérale que ce garde interdit.

⚠️ Cette entrée-ci ne l'épelle donc pas non plus. Écrite en toutes lettres, la
première version de cette section a **elle-même** fait rougir L1 (deux porteurs au
lieu d'un, constaté à l'Étape 0 du `/send`) : un compte rendu d'escalade est un
`.md` du dépôt comme un autre, et le garde ne fait aucune exception pour la prose
qui parle de lui.

Ce rouge est **antérieur au ticket** : il est arrivé par `545ae88`
(`docs(SKILL-98): maturation`), déjà sur `main`, et `specs/skill-99.md` est
identique entre `main` et la branche du ticket
(`git diff main...HEAD -- specs/skill-99.md` est vide).

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Le correctif tient en une
phrase — reformuler la citation de `specs/skill-99.md` § D6 sans épeler le nombre
périmé — mais il porte sur un **cinquième fichier**, hors du § Portée de ce
ticket, qui se ferme explicitement à quatre. L'exemption du garde L1 est une
**liste fermée de deux chemins** et son message interdit de l'élargir : il n'y a
donc aucune issue à l'intérieur du périmètre. Élargir soi-même la portée
rejouerait mot pour mot l'escalade E1 (finding 5) de
[`specs/skill-94.md`](skill-94.md) — un § Portée fermé à quatre fichiers, un
ticket qui en touche cinq sans arbitrage.

**Issues possibles, non tranchées.**

1. Corriger `specs/skill-99.md` § D6 **hors de ce ticket**, en commit séparé, comme
   réparation de la maturation qui a introduit la phrase (elle n'est le livrable
   d'aucun ticket).
2. Élargir le § Portée de ce ticket à un cinquième fichier, et le corriger dans son
   commit.
3. Amender les deux clauses de cette spec pour qu'elles disent le vrai — « la suite
   est verte à l'exception de L1, rouge avant ce ticket » — et laisser le rouge.

**Diagnostic de méthode — contrôle 7.** La clause « la suite reste verte » est une
clause qui **énonce un fait constatable sur l'état du dépôt** : le contrôle 7 exige
qu'elle soit constatée **avant** d'être écrite, et que la spec **cite le moyen** de
la constater. Le moyen était cité (`npm install && npm test`) ; le constat, lui,
n'a pas été fait — la commande n'a jamais été lancée avant la maturation. Le
contrôle existe, il est correctement formulé, et il n'a pas été appliqué : aucun
ticket `SKILL-NN` sur la méthode n'est donc requis pour refermer cette escalade.

**Arbitrage (2026-09-02).** Issue **1** retenue et **déjà appliquée** pendant le
cycle, hors de ce ticket : `c38abf4` reformule la clause de `specs/skill-99.md`
§ D6 sans épeler le nombre périmé. La suite est repassée verte (31 fichiers, 1295
tests) avant l'intégration. Les deux clauses de cette spec (§ Vérification 2 et
§ Tests) sont dès lors satisfaisables telles qu'écrites, et ne sont pas amendées.
Escalade refermée `--by SKILL-99` : la réparation a atterri sous ce scope, et le
porteur ne peut pas se déclarer traitant de lui-même.
