---
id: SKILL-31
title: Escalades E1/E3 ecrites dans la spec du ticket, en commit separe
type: ticket
status: shipped
priority: should
epic: prompt-hors-skill
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-22
---

# SKILL-31

## Problème

Une escalade **E1** ou **E3** est ce qu'un implémenteur n'a **pas** le droit de
corriger seul : E1 parce que la correction exigerait de changer la spec, E3 parce
qu'elle casserait un test vert (`prompts/impl-cross.md` § Tri). C'est donc, par
construction, la seule sortie de la gate qui **demande un arbitrage humain**.

Or aujourd'hui, cet arbitrage n'a **aucun support durable** : le skill se contente de
la publier en conversation. L'Étape 7 dit
*« suivi du registre de l'Étape 6.6 et des escalades éventuelles (E1/E3), qui sont ce
que l'utilisateur doit arbitrer »* (`commands/sdd-run-ticket.md`:1260) — et c'est tout.
La conversation meurt ; l'escalade meurt avec elle, alors que le ticket, lui, est
`shipped` et que le défaut est toujours là.

**Vérifié avant rédaction** : `grep -n "escalade"` sur le skill ne rend que des
mentions de **publication** (registre l.1018, dispositions l.1069-1070, Étape 7
l.1260, exemple l.1375). Aucune n'écrit quoi que ce soit sur disque. **D10 n'est pas
implémenté.**

### Ce que D10 et C9 ont déjà tranché

C9 (*« D10 ne dit ni quand, ni où, ni comment se commite l'escalade »*) est arbitrée
« objection juste, retenue », et D10 porte désormais la réponse complète : **quand** —
après la fermeture de la gate, avant `/send` ; **où** — dans le worktree, jamais dans
un checkout live ; **comment** — en commit séparé
`docs(<TICKET-ID>): escalade E1/E3`, « pour que ce qui n'est pas du code relu reste
visible comme tel ». Il ne reste donc rien à concevoir : ce ticket **transcrit** D10
dans le skill.

### ⚠️ Levée d'ambiguïté sur C5 — ce ticket n'est pas celui que C5 déclare infaisable

C5 dit « **SKILL-31 est infaisable comme spécifié (2/3)** » et conclut « le ticket sort
de cet épic et devient un ticket `backlog-cli` ». Cet arbitrage porte sur un **contenu
antérieur** de ce numéro — la section « décisions transverses » d'un épic et le verbe
`blockedBy` — dont C5 a montré qu'il vivait dans le bundle CLI (`EPIC_BRIEF_SECTIONS`),
pas dans `commands/mature-epic.md`. Ce contenu est **effectivement sorti** : le
§ Hors-scope de l'épic le renvoie à `backlog-cli`, où il est suivi.

Le SKILL-31 **actuel** porte les escalades E1/E3 (son titre le dit, et le § Découpage
de l'épic l'inscrit comme tel : « l'escalade et son arbitrage écrits dans la spec du
ticket, selon D10 », dépend de 28). ⛔ **Ne pas lire C5 comme un verdict sur ce
ticket-ci** : rien ici ne touche au bundle CLI ni à `blockedBy`.

### Retour d'expérience — la procédure a été exercée deux fois à la main

Le 2026-08-22, les gates de SKILL-26 et SKILL-28 ont chacune produit **une** escalade
E1, écrite à la main selon D10. Les deux ont fonctionné, et l'exercice a fait
apparaître trois points que la transcription doit porter :

1. **L'escalade est écrite par l'orchestrateur, jamais par l'implémenteur.** E1 lui
   interdit explicitement de toucher la spec (« Tu ne touches pas à la spec »). Il
   *déclare* l'escalade dans sa table de dispositions ; c'est l'orchestrateur qui
   l'écrit — même partage que pour le registre.
2. **Une escalade peut porter sur la spec elle-même**, et c'est un cas nominal. E1 de
   SKILL-28 disait que la condition de retrait prescrite par sa propre spec était
   défectueuse : la spec s'auto-critique dans son § Escalades. Rien à interdire là —
   c'est même le cas le plus utile, puisque E1 signifie « il faut changer le *quoi* ».
3. **Le contenu utile n'est pas la justification seule.** Ce qui a rendu les deux
   escalades exploitables, c'est d'y avoir mis le **numéro du finding** (donc le lien
   vers le registre et vers la mesure), ce que l'implémenteur ne pouvait pas corriger
   **et pourquoi**, et les **issues possibles non tranchées**. Une escalade réduite à
   « escaladé — E1 : la spec ne dit pas quoi faire » n'aurait rien laissé d'actionnable.

## Décision

**Transcription de D10.** Une étape neuve, **6.6.5**, entre le registre (6.6) et
l'intégration (6.7) — l'emplacement que D10 impose (« après la fermeture de la gate,
avant `/send` »).

### 1. Déclencheur, et son cas nul

L'étape s'exécute **si et seulement si** le registre de l'Étape 6.6 porte au moins une
disposition `escaladé — E1` ou `escaladé — E3`.

⛔ **Aucune escalade → aucune section, aucun commit.** D10 est explicite : « Aucune
escalade → pas de section vide ». Une section `## Escalades` vide dirait « un arbitrage
a été demandé » là où rien ne l'a été — c'est le même défaut qu'un registre fabriqué en
dosage `none`, que l'Étape 7 interdit déjà nommément.

⚠️ **E2 n'est pas concernée** : elle a déjà sa trace durable, le ticket créé et son id
dans le registre. Seules E1 et E3 sont sans support.

### 2. Où : la spec du ticket, dans le worktree

- **Le fichier** : `<ABSOLUTE_SPEC_PATH>` **résolu dans `<WORKTREE_IMPL>`** — le même
  exemplaire que celui relu par les relecteurs, jamais la copie du checkout de
  l'orchestrateur.
- **En append dans le corps**, jamais dans le frontmatter. Le frontmatter est de la
  donnée de backlog, mutée **exclusivement** par l'outil : y écrire à la main
  contredirait la première des Règles strictes du skill.
- ⛔ **Jamais dans un checkout live.** En cross-repo, l'écriture va dans le worktree et
  arrive sur `main` par le `/send` qui suit — comme le code du ticket.

### 3. Comment : un commit séparé

`docs(<TICKET-ID>): escalade E1` (ou `E3`, ou `E1/E3` si les deux sont présentes),
scopé à la seule spec. La raison est celle de D10 : **ce qui n'est pas du code relu
doit rester visible comme tel** — l'escalade n'a pas traversé la gate, elle ne doit pas
se fondre dans le commit qui l'a traversée.

⚠️ **Ce commit précède le rebase du `/send`**, qui réécrira son SHA. C'est sans
conséquence — la trace est le **contenu**, pas l'identifiant du commit.

### 4. Ce que l'escalade contient

Pas de gabarit littéral imposé : la matière varie trop d'une escalade à l'autre. Ce qui
est **exigé**, en revanche, ce sont quatre éléments — ceux dont l'absence a été
identifiée comme rendant une escalade inexploitable (§ Problème, point 3) :

- le **numéro du finding** dans le registre de la revue, et son type (E1 ou E3) ;
- **ce que la gate a trouvé**, avec ce qui le rend vrai (fichier, ligne, citation) ;
- **pourquoi l'implémenteur ne pouvait pas le corriger** — la raison de l'exception,
  pas une opinion sur la gravité ;
- **les issues possibles, non tranchées.** ⛔ L'orchestrateur n'arbitre pas : il rend
  l'arbitrage possible.

⚠️ **Ne pas imposer ce contenu sous forme de blockquote à recopier littéralement.**
Leçon directe de l'escalade E1 de SKILL-28 : sa spec imposait un texte au mot près, sa
logique s'est révélée fausse, et l'implémenteur n'a pas pu la corriger sans sortir de
son rôle. Prescrire des **éléments requis** laisse la correction possible ; prescrire
une **formule** la verrouille.

### 5. Ce que l'étape ne change pas

Le registre (6.6) continue d'exposer les escalades dans sa colonne Disposition, et
l'Étape 7 continue de les publier en conversation. L'écriture dans la spec **s'ajoute**
à ces deux-là, elle ne les remplace pas : la publication sert l'arbitrage immédiat, le
fichier sert celui qui vient après la session.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `commands/sdd-run-ticket.md` | — | Étape 6.6.5 neuve (déclencheur, cas nul, emplacement, commit, contenu requis) ; l'Étape 7 renvoie vers elle |
| `__tests__/escalation-wiring-coherence.test.js` | **créé par ce ticket** | tests de forme de l'Étape 6.6.5 |
| `__tests__/skill-size-ceiling-coherence.test.js` | **SKILL-27** | re-mesure de `PLAFOND_SKILL`. Autorisation bornée à **cette constante** et à son commentaire |

⚠️ **Fichier de test neuf**, même raison qu'à SKILL-28 : aucune autorisation croisée à
demander. Et — leçon de la gate de SKILL-28, findings 2 et 3 — **ce fichier ne doit
figer ni l'identité du re-mesureur, ni sa date** : le protocole de
`skill-size-ceiling-coherence.test.js` veut que chaque ticket qui écrit dans le skill re-mesure
et s'attribue la mesure. Contrôler la **forme** de l'attribution
(`Re-mesuré le AAAA-MM-JJ (SKILL-NN)`), jamais sa valeur.

### Plafond de taille

Marge **zéro** par construction (`PLAFOND_SKILL = 78054`, mesure = 78054 au
2026-08-22, après SKILL-28) : ce ticket ajoute une étape au skill, le plafond rougira.

⛔ **Ce n'est pas un motif d'arrêt** — SKILL-27 nomme SKILL-31 parmi les tickets qui
« contrediront le plafond et devront le RE-MESURER dans leur propre commit (D8) ».
Re-mesurer avec `mesure()`, poser la valeur **sans marge**, dater et attribuer à
SKILL-31.

- **`PLAFOND_PROMPTS` ne bouge pas** : rien n'est écrit dans `prompts/`. S'il bougeait,
  c'est que de la prose aurait été **déménagée** — arrêter et signaler.
- **S4 est déjà retiré** (SKILL-26). Rien à en faire.

⚠️ **D7 — surfaces intouchables** : la sortie JSON de `preflight.mjs`, le contrat
d'appel de `/send`, les hooks backlog, les agent-defs et leur générateur. Aucune ne
bouge — l'exception accordée à SKILL-26 était bornée et est consommée.

**Commit scopé, obligatoire** — `--only` sur les chemins nommés. `$HOME/.claude` est un
checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **Changer la barrière E1/E2/E3 elle-même** (`prompts/impl-cross.md`,
  `prompts/impl-same.md`) : ce ticket écrit ce qu'on fait **d'une** escalade, il ne
  redéfinit pas ce qui en est une.
- **E2 et sa tension avec le point d'arrêt.** La barrière prescrit à l'implémenteur de
  **créer un ticket** en E2 (`backlog new`), ce que le point d'arrêt du 2026-08-21
  interdit. La contradiction est réelle mais elle est **ailleurs** — dans la barrière,
  pas dans l'écriture des escalades — et son arbitrage appartient à l'utilisateur.
  ⛔ Ne pas la « régler » en passant.
- **Outiller la lecture des escalades** (les lister, les relancer, les fermer) : c'est
  `BLG-08` dans `backlog-cli`, qui déclare dépendre de ce ticket.
- **Ce que C5 a fait sortir** : la section « décisions transverses » et le verbe
  `blockedBy` vivent dans `backlog-cli` (§ Hors-scope de l'épic).
- **Revenir sur le `<sha_final>` réécrit par le rebase** : constaté à l'intégration de
  SKILL-28, réel, mais c'est l'Étape 6.7/6.8 et `tools/review-log/`, pas l'écriture des
  escalades.

## Tests

Dans `__tests__/escalation-wiring-coherence.test.js`, convention D3 : ancres déclarées **dans le
test**, un commentaire-témoin par assertion.

- **L'Étape 6.6.5 existe** et se situe **entre** 6.6 et 6.7 — mutation-témoin : la
  déplacer après 6.7 → rouge (D10 : avant `/send`).
- **Le cas nul est prescrit** : aucune escalade → pas de section, pas de commit —
  mutation-témoin : retirer cette clause → rouge.
- **L'emplacement est le worktree**, et l'interdiction du frontmatter est écrite —
  mutation-témoin : retirer l'une ou l'autre → rouge.
- **Le commit est séparé et son motif est donné** — mutation-témoin : autoriser
  l'escalade dans le commit du ticket → rouge.
- **Les quatre éléments requis** du § Décision 4 sont prescrits — mutation-témoin : en
  retirer un → rouge.
- **`PLAFOND_SKILL` re-mesuré** : suite verte **et** un octet de plus au skill la fait
  rougir ; l'attribution est contrôlée en **forme**, pas en valeur.

### ⛔ Comment ces mutations-témoins doivent être écrites

Quatre pièges déjà pris en défaut sur cette chaîne — les deux gates de SKILL-26 et
SKILL-28 ont produit **quatre** findings sur des tests qui n'attrapaient pas ce qu'ils
annonçaient. À ne reproduire sous aucune forme :

1. ⛔ **Pas de `.*` en mode `s` reliant deux ancres éloignées** — il accroche un mot
   situé des centaines de lignes plus loin (SKILL-26, finding 4).
2. ⛔ **Pas d'`includes` qu'un titre de section suffit à satisfaire** (SKILL-26,
   finding 5).
3. ⛔ **Pas d'assertion satisfaite par de la prose préexistante** : scoper l'extraction
   à la **section neuve**, avec échec explicite si elle est absente (SKILL-28,
   finding 1 — un test restait vert alors que toute la doctrine avait disparu).
4. ⛔ **Pas de fenêtre glissante en octets** pour extraire un bloc de commentaire :
   ancrer sur des délimiteurs littéraux (SKILL-28, finding 4 — une fenêtre de 1200
   octets avalait l'en-tête du fichier et rendait l'assertion vraie par accident).

⚠️ **Chaque mutation est appliquée réellement au fichier, le rouge constaté, puis
révoquée par l'édition inverse.** ⛔ Jamais par `git checkout -- <fichier>` : lors du
cycle SKILL-26, ce geste a effacé tout le travail de correction en cours sur
`commands/sdd-run-ticket.md`. Une mutation « vérifiée » par raisonnement n'est pas
vérifiée.

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence et gitignore
`node_modules/` : `npm install` y est un préalable **explicite**.

## Vérification

1. **Rouge d'abord** : `escalation-wiring-coherence.test.js` est écrit et rouge avant que
   l'Étape 6.6.5 soit ajoutée au skill.
2. **Les mutations-témoins** sont appliquées réellement, le rouge constaté, puis
   révoquées — selon le § ⛔ ci-dessus, et sans `git checkout --`.
3. **L'ordre des étapes est constaté**, pas supposé : 6.6 puis 6.6.5 puis 6.7 dans le
   fichier livré.
4. **`PLAFOND_SKILL` re-mesuré**, sans marge, daté et attribué à SKILL-31 ;
   `PLAFOND_PROMPTS` **inchangé** (sinon : arrêter, c'est un déménagement).
5. **La suite entière est verte** et **le commit est scopé** aux chemins du § Portée —
   `--only`, sur un `$HOME/.claude` qui est un checkout vivant : ni `stash` ni `clean`.
