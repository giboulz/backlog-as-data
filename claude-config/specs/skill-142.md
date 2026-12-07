---
id: SKILL-142
title: gate de mature : (vi) profondeur d'escalade est-il de nature 2 ? demoter ou justifier
type: ticket
status: shipped
priority: should
blockedBy: SKILL-141
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-24
---

# SKILL-142

## Problème

SKILL-141 pose un **critère** pour ce qui a sa place dans la liste fermée de la gate
du § Récap de `commands/mature.md` (son § Cause racine) : un signal de **nature 1**
gate une décision — la passe agira différemment selon la réponse ; un signal de
**nature 2** ne fait que rapporter un fait que le bandeau porte déjà, et dont la
conduite est fixée ailleurs. SKILL-141 démote `(ii)`, `(iii)` et `(v)` sur ce critère.

`(vi) profondeur d'escalade`, livré par SKILL-140, **satisfait la définition de la
nature 2** — et c'est sa propre puce qui le dit :

```bash
cd "$HOME/.claude" && sed -n '/^- \*\*(vi)\*\*/,/^$/p' commands/mature.md
```

→ « « oui » **n'approuve aucun contenu** : la gate est rendue **avant** toute mutation
et cette section s'écrit après — et il **n'autorise pas** davantage à la **sauter**. Le
fait sur lequel (vi) arme se lit dans la ligne `Profondeur` du bandeau […], jamais dans
la gate ».

Les deux moitiés du critère de nature 2 y sont : le fait est **déjà visible** dans le
bandeau (ligne `Profondeur`), et la conduite — rédiger une `## Inventaire` — est la
même quelle que soit la réponse. `oui` et `non` ne diffèrent que par l'arrêt.

⚠️ **Ce ticket ne présume pas l'issue.** SKILL-140 a explicitement arbitré que `(vi)`
rejoigne la liste fermée « plutôt que de créer un arrêt propre » (son D5) : c'est une
décision écrite et récente, pas un oubli. Deux issues, à trancher à la maturation :

- **démoter `(vi)`** comme ses trois voisins — la liste fermée tombe alors à `(i)` et
  `(iv)`, les deux seuls signaux de nature 1, et le critère de SKILL-141 devient
  réellement « le seul critère » ;
- **le garder**, et écrire dans `commands/mature.md` **pourquoi** un signal de nature 2
  y reste — une exception assumée, nommée, et bornée, plutôt qu'une contradiction
  silencieuse entre le critère et la liste qu'il est censé expliquer.

⛔ Ce ticket est ouvert **pendant** la maturation de SKILL-141 (le 2026-09-24) et
`blockedBy` lui : sans le critère livré, la question n'a pas d'énoncé. Il est cité au
§ Hors-scope de SKILL-141, qui s'interdit de trancher à sa place.

## Décision

> ⚠️ **Supersédé par SKILL-150** — **borné au motif de D1** : la chaîne
> « `<PROFONDEUR>` ≥ 2 ⟹ dosage ≥ 1 ⟹ `(iv)` armé » n'a plus de dernier
> maillon — `(iv)` a quitté la gate sans remplaçant, et le prédicat « cas de
> dosage ≥ 1 » a disparu de `commands/mature.md` avec lui (D1 de
> specs/skill-150.md). Le plancher relève toujours le dosage, mais n'arme plus
> aucun arrêt. La démotion de `(vi)` reste acquise, et son effet aussi : aucune
> question ne subsiste sur le dosage, relevé ou non. Reste vivant : D2 à D5.

**D1 — `(vi)` est démoté, et le geste ne retire AUCUN arrêt.** C'est le fait qui
tranche, et il est mécanique, pas esthétique. Deux clauses du même fichier le
prouvent, constatables :

```bash
cd "$HOME/.claude" && node -e "
const t=require('fs').readFileSync('commands/mature.md','utf8').replace(/\s+/g,' ');
for (const m of ['le cas 0 est interdit', 'relève à 1', 'cas de dosage ≥ 1'])
  console.log(m, '→', t.includes(m));"
```

- le **plancher** de l'Étape 5.5 : « À profondeur ≥ 2 sauts, le cas 0 est
  interdit […] le plancher le **relève à 1** s'il valait 0, et **ne fait rien
  sinon** » ;
- le **prédicat de `(iv)`** : « cas de dosage **≥ 1** (Étape 5.5), ou review
  `none` proposé ».

Donc `<PROFONDEUR>` ≥ 2 ⟹ dosage ≥ 1 ⟹ `(iv)` armé. **`(vi)` armé implique
`(iv)` armé, sans exception** : `(vi)` n'ajoute jamais une passe où la gate serait
rendue et ne l'aurait pas été sans lui. Il n'ajoute qu'une **ligne** dans le bloc,
et la question qu'il pose est déjà posée par `(iv)`.

⚠️ Ce n'est pas le critère de nature qui décide seul — il aurait suffi à motiver
la question, pas à la clore contre une décision explicite de SKILL-140 (son D5 :
rejoindre la liste fermée « plutôt que de créer un arrêt propre »). Ce qui la clôt,
c'est que **l'intention de D5 est intégralement satisfaite sans `(vi)`** : il ne
crée déjà aucun arrêt propre, puisque `(iv)` est toujours armé en même temps.

**D2 — le fait reste devant l'utilisateur, au même endroit qu'aujourd'hui.** Rien
n'est déplacé : la ligne `Profondeur` du bandeau porte déjà le nombre de sauts et
la chaîne porteuse, et la continuation `signaux` de la ligne `Challenge` nomme déjà
le plancher quand il s'applique. La puce `(vi)` de « Ce qu'« oui » autorise » disait
elle-même que le fait « se lit dans la ligne `Profondeur` du bandeau […], jamais
dans la gate ». C'est ce qui rend la démotion sans perte — à la différence du signal
`(v)` de SKILL-141, dont l'un des deux faits n'était écrit nulle part ailleurs et
avait dû être ajouté au bandeau.

**D3 — la conduite que `(vi)` annonçait est fixée ailleurs, et n'est pas
relâchée.** « La passe rédige une `## Inventaire` pour chaque ticket à `2+` » est
prescrit par le § Étape 5 (« Profondeur ≥ 2 — une section `## Inventaire` avant le
geste local »), sur le **même prédicat**, et « oui » n'autorisait déjà pas à la
sauter. Le § Tests l'asserte positivement : c'est un hors-scope **actif**.

**D4 — l'exemple de la clause ⛔ « pas de second critère » cesse de nommer un
signal.** Cette clause justifie l'interdiction d'une règle visuelle en citant un
signal qui arme sans marqueur. Elle a déjà dû être réécrite **deux fois** pour cette
seule raison — l'exemple était `(iii)`, SKILL-141 l'a passé à `(vi)`, et ce ticket
le périmerait une troisième fois :

```bash
cd "$HOME/.claude" && git log --oneline -S"n'a aucun marqueur" -- commands/mature.md
```

Le geste prescrit n'est donc **pas** de re-choisir un troisième exemple, mais de
faire porter la clause par la **propriété** — un signal peut armer sans qu'aucune
ligne du bandeau porte `⚠️` ou `⛔` — et de ne citer une instance qu'en
illustration, jamais comme la partie portante. ⛔ Ce n'est pas un élargissement de
portée : c'est la seule façon d'écrire cette clause qui ne la rende pas fausse au
prochain ticket qui touche la liste.

**D5 — le mot de dénombrement est re-dérivé, jamais figé** (`rules/maturation.md`,
contrôle 6). Le § Portée ci-dessous ne nomme **aucun** nombre final ; l'assertion
dérivée que SKILL-141 a livrée (R140.2, qui compare le mot aux entrées réellement
présentes) le vérifie sans retouche. C'est la deuxième fois que ce mécanisme sert :
il a déjà absorbé le passage de « cinq » à « six » entre la maturation de SKILL-141
et son implémentation.

## Portée

Dépôt : `claude-config` (`$HOME/.claude`). **Deux fichiers.**

⚠️ **Péremption — aucun numéro de ligne n'est cité**, et c'est délibéré : la
maturation de SKILL-141 a vu ses dix citations de ligne périmées par la livraison de
SKILL-140. Chaque porteur se **re-localise** par :

```bash
cd "$HOME/.claude" && grep -n "signaux l'arment\|(vi)\|n'a aucun marqueur\|Profondeur" commands/mature.md
cd "$HOME/.claude" && grep -n "'vi'\|(vi)\|profondeur d.escalade" __tests__/recap-bandeau-gate-coherence.test.js
```

**1. `commands/mature.md` — § Récap avant effets de bord.** Quatre endroits :

- le **bloc de gate** perd sa ligne `(vi)` et ses deux lignes de continuation ;
  `(i)` et `(iv)` sont inchangés, clés comprises ;
- la liste « Ce qu'« oui » autorise » perd sa puce **(vi)**. ⚠️ Cette puce porte un
  ⛔ qui renvoie au plancher pour l'override de `(iv)` — **ce renvoi vit dans la
  puce `(iv)`, pas dans celle-ci** : vérifier avant de supprimer, et ne pas
  emporter ce qui n'appartient pas à `(vi)` ;
- le **mot de dénombrement** de la phrase d'ouverture est re-dérivé (D5). Le reste
  de la phrase (« La liste est **fermée**, et c'est le **seul** critère ») est
  **inchangé** ;
- la clause ⛔ « pas de second critère » est réécrite sur la **propriété** (D4).

**2. `commands/mature.md` — § Étape 5.5, dernier paragraphe du plancher.** Son ⛔
se termine par « alors même que **la gate venait d'annoncer** que le plancher
s'applique ». Avec `(vi)` démoté, ce n'est plus la gate qui l'annonce mais la
continuation `signaux` de la ligne `Challenge` du bandeau. La phrase est corrigée
sur ce point **et sur lui seul** : l'interdit qu'elle porte — l'override ne redescend
jamais sous le plancher — est **inchangé**, et le § Tests l'asserte.

**3. `__tests__/recap-bandeau-gate-coherence.test.js`.** Les familles à amender,
re-localisées par le grep ci-dessus :

- `SIGNAUX_MATURE` perd son entrée `['vi', …]`, et le commentaire qui le précède est
  amendé **avec** la constante — une constante corrigée sous un commentaire périmé
  est le mode d'échec que ce fichier a déjà subi deux fois ;
- **R140.4** (« la puce (vi) est bornée à l'OBSERVABLE ») : son sujet disparaît. Elle
  est **retirée**, pas vidée — et son motif de retrait est écrit dans le commentaire
  de la famille voisine qui survit, pour qu'un lecteur ne la croie pas perdue ;
- **R2**, **R140.1**, **R140.2**, **R141.1** : déjà **dérivées** de `SIGNAUX_MATURE`
  par SKILL-141. Elles doivent passer **sans retouche** — c'est la condition de
  sortie qui prouve que la dérivation tient, et toute retouche nécessaire est le
  signe qu'elle ne tenait pas ;
- **R141.4** (« aucune PROSE du § Récap ne nomme un signal que la gate n'a plus ») :
  c'est elle qui attrape les restes de `(vi)` dans la prose. Elle doit **rougir**
  avant correction — le § Tests en fait une condition de sortie explicite ;
- les **messages d'échec et commentaires** qui nomment `(vi)` sans l'asserter :
  ils restent verts et deviennent faux. ⛔ Garde de tri, la même que SKILL-141 :
  ceux qui parlent de la **ligne `Profondeur`** ou du **plancher** restent vrais et
  ne se touchent pas ; seuls ceux qui parlent de `(vi)` **comme signal de la gate**
  sont concernés.

⛔ **Hors § Portée par convention** (`rules/maturation.md`, § « Portée
conventionnelle ») : les **bandeaux de supersession** dans `specs/skill-140.md` (D5,
§ Portée item 5, § Tests 25 à 29) et `specs/skill-141.md` (son § Hors-scope, qui
déclare `(vi)` maintenu et nomme ce ticket). Les deux sont `shipped` —
`cd "$HOME/.claude" && node tools/backlog/backlog.mjs list`. Le dépôt prescrit ce
geste sans latitude ; leur présence au diff n'est pas un dépassement. ⚠️ SKILL-141
a livré un finding de revue sur exactement ce point : ses bandeaux avaient été posés
sur **deux** sites au lieu de neuf. Se fier au helper partagé
`__tests__/helpers/bandeau-supersession.js` et à la table site par site de R141.5,
jamais à une liste recopiée.

⚠️ **Aucun plafond de taille n'est en jeu** : les cinq plafonds couvrent
`commands/sdd-run-ticket.md`, `prompts/`, `steps/`, `CLAUDE.md` et `rules/` —
aucun ne couvre `commands/mature.md` ni `__tests__/`. Constat :
`grep -n "^const PLAFOND_[A-Z_]* =" __tests__/skill-size-ceiling-coherence.test.js`.
Ce ticket **retire** du texte des deux côtés, il n'en ajoute pas.

## Hors-scope

- **La ligne `Profondeur` du bandeau.** Elle reste, et c'est ce qui rend la démotion
  sans perte (D2). Hors-scope **actif** : R140.3 l'asserte déjà, et le § Tests la
  nomme comme condition de sortie.
- **Le régime `## Inventaire` de l'Étape 5** — prédicat, quatre contenus, position,
  ordre d'écriture, clause de relâchement. Inchangé (D3), hors-scope **actif**.
- **Le plancher de dosage lui-même** — son prédicat, son interdit, sa
  non-overridabilité. Seule la phrase qui nomme *qui annonce* le plancher est
  corrigée (§ Portée item 2) ; R140.5 doit rester verte.
- **La sonde d'origine et de profondeur de l'Étape 1**, ses deux angles morts écrits
  et la ligne porteuse du template de challenger. Rien ici ne les concerne.
- **Les signaux `(i)` et `(iv)`**, leurs clés, la prose du prédicat de `(iv)` et les
  deux ⚠️ de sa puce.
- **La gate de `/sdd-run-ticket`**, dont l'unique signal est `cross-repo`.
  Hors-scope **actif** : R3 l'asserte.
- **Le bandeau comme bloc informatif** et la règle d'arrêt sans défaut de la gate,
  posés par SKILL-134. Inchangés.
- **La question de savoir si la gate doit exister**. Ce ticket la réduit à ses deux
  signaux de nature 1 ; il ne propose pas de la supprimer.

## Tests

> ⚠️ **Supersédé par SKILL-150** — **borné aux cas 2, 6, 8 et 11** : la clé de
> `(iv)` n'existe plus et celle de `(i)` est `/^dépôt ambigu$/` (cas 2, D1 et D2
> de specs/skill-150.md) ; la puce `(iv)` et son ⛔ de renvoi au plancher sont
> partis avec le signal (cas 6, seconde moitié) ; le plancher n'a plus de canal
> d'override à fermer — il s'applique, sans exception, et R140.5 est retirée
> (cas 8) ; R3 est amendée sur la nouvelle clé (cas 11). Reste vivant : la
> première moitié du cas 6 (la puce `(vi)` reste absente), et les autres cas.

> ⚠️ **Supersédé par SKILL-236** : la gate disparaît avec `(i)`, son dernier
> signal — plus de liste fermée, de clause « marquage et armement » ni de
> « Ce qu'« oui » autorise » à garder (R142.1, R142.2 retirés).

Tous dans `__tests__/recap-bandeau-gate-coherence.test.js`. Chaque cas nomme en
commentaire la mutation-témoin qui doit le faire rougir, et cette mutation est
**rejouée** (rouge constaté, puis révertie), pas seulement décrite.

1. **La liste fermée ne porte plus `(vi)`.** `SIGNAUX_MATURE` est réduit, et
   `attendreSignaux` (R2) asserte l'exhaustivité. ⚠️ Témoin : réintroduire une ligne
   `(vi) profondeur d'escalade — …` dans le bloc de gate → rouge.
2. **Les clés de `(i)` et `(iv)` sont inchangées**, motifs ancrés. ⚠️ Témoin :
   élargir l'une des deux → rouge.
3. **Les quatre familles dérivées passent SANS RETOUCHE** — R2, R140.1, R140.2,
   R141.1. Ce n'est pas un cas neuf : c'est une **condition de sortie** nommée ici
   parce qu'une retouche nécessaire prouverait que la dérivation livrée par
   SKILL-141 ne tenait pas.
4. **R141.4 rougit avant correction.** Elle asserte qu'aucune prose du § Récap ne
   nomme un signal absent de la gate ; elle doit être vue **rouge** sur l'état
   intermédiaire (ligne retirée, prose pas encore nettoyée) puis verte. C'est la
   seule preuve que ce garde fonctionne sur un signal réellement retiré — il n'a
   jamais été éprouvé que sur `(ii)`, `(iii)` et `(v)`.
5. **La clause ⛔ « pas de second critère » porte la PROPRIÉTÉ, pas un signal
   nommé** (D4). Deux assertions : la propriété est énoncée ; et aucune instance
   citée n'est un signal absent de `SIGNAUX_MATURE`. ⚠️ Témoin : réécrire la clause
   avec `(vi)` comme exemple portant → rouge sur la seconde.
6. **La puce `(vi)` a disparu de « Ce qu'« oui » autorise », et le renvoi au
   plancher a survécu dans la puce `(iv)`.** Deux assertions — une par moitié : une
   assertion unique laisserait passer l'emport du renvoi avec la puce voisine.
   ⚠️ Témoin : retirer le ⛔ de renvoi au plancher de la puce `(iv)` → rouge.
7. **La ligne `Profondeur` du bandeau est intacte** — R140.3 rejouée sans
   amendement. ⚠️ Témoin : supprimer ce cas → une régression introduite par la
   démotion passerait inaperçue, et le fait sur lequel le plancher s'appuie ne serait
   plus constatable nulle part.
8. **Le plancher et sa non-overridabilité sont intacts** — R140.5 rejouée. Une
   assertion s'ajoute sur la phrase corrigée du § Portée item 2 : elle ne dit plus
   que c'est la **gate** qui annonce le plancher. ⚠️ Témoin : rétablir « la gate
   venait d'annoncer » → rouge.
9. **Le régime `## Inventaire` de l'Étape 5 est intact** : prédicat, quatre
   contenus, ordre d'écriture. Hors-scope actif, assertion **positive**. ⚠️ Témoin :
   retirer la clause de prédicat → rouge. Sans ce cas, la démotion de `(vi)`
   pourrait emporter la conduite qu'il annonçait.
10. **Aucun message d'échec ni commentaire ne présente `(vi)` comme un signal de la
    gate**, tout en laissant intacts ceux qui parlent de la ligne `Profondeur` ou du
    plancher. ⚠️ Témoin : rétablir un message disant « (vi) arme la gate » → rouge ;
    ⚠️ témoin inverse : retirer un commentaire qui parle de la ligne `Profondeur` →
    **vert**, ce qui est le résultat attendu et prouve que le garde de tri ne
    déborde pas.
11. **`/sdd-run-ticket` garde son signal unique** — R3 rejouée.
12. **Les bandeaux de supersession sont posés sur TOUS les sites**, détectés par le
    helper partagé, une assertion par site, sur le modèle de la table de R141.5.
    ⚠️ Témoin : retirer l'un d'eux → rouge, en nommant le site.

**Rejoués, non modifiés, et nommés comme condition de sortie** : R1, R3, R4, R140.3,
R140.5, R141.2, R141.3, R141.6, MAT25, et Q1 de `commands-shape-coherence.test.js`.

## Vérification

> ⚠️ **Supersédé par SKILL-150** — **borné au dernier constat** (les trois
> chaînes de `commands/mature.md`) : `'cas de dosage ≥ 1'` en a disparu
> **volontairement** — c'était le prédicat de `(iv)`, retiré sans remplaçant
> (D1 de specs/skill-150.md). Un `false` sur cette chaîne n'est donc **pas** la
> régression que le dernier paragraphe annonce : il n'existe plus d'arrêt sur le
> dosage, donc aucun à retirer. Les deux autres chaînes (`le cas 0 est
> interdit`, `relève à 1`) rendent toujours `true`. Reste vivant : le reste de
> la section.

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

Suite **entière** verte, sans exception. Isolément pendant le cycle :

```bash
npm test -- recap-bandeau-gate
npm test -- commands-shape
npm test -- mature-skill
npm test -- skill-size-ceiling
```

`skill-size-ceiling` doit rester vert **sans retouche** : ce ticket ne fait que
retirer du texte, et son échec signalerait un débordement de portée.

Enfin, le fait qui porte D1 est **re-constaté sur le fichier livré**, pas repris de
cette spec — la démotion ne doit pas avoir déplacé le prédicat du plancher ni celui
de `(iv)` :

```bash
cd "$HOME/.claude" && node -e "
const t=require('fs').readFileSync('commands/mature.md','utf8').replace(/\s+/g,' ');
for (const m of ['le cas 0 est interdit', 'relève à 1', 'cas de dosage ≥ 1'])
  console.log(m, '→', t.includes(m));"
```

Les trois doivent rendre `true`. Si l'un passe à `false`, l'implication « `(vi)`
armé ⟹ `(iv)` armé » n'est plus garantie par le texte, et la démotion retire alors
un arrêt réel — ce que ce ticket affirme ne pas faire.

⛔ Aucun rejeu sur invocation réelle n'est prescrit ici, contrairement à SKILL-139 et
SKILL-141 : leur chemin nominal était **atteignable** sur un lot ordinaire, alors
que `(vi)` exige une chaîne d'escalades à deux sauts, qu'on ne fabrique pas pour
l'occasion. Ce que la suite de tests ne couvre pas — qu'un agent réel ne s'arrête
plus sur `(vi)` — reste donc **non observé**, et c'est écrit ici plutôt que présumé.
