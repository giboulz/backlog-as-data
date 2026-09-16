---
id: SKILL-37
title: CLAUDE.md global : retirer la regle de coherence du triplet, deplacee dans l outil (apres BLG-06)
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-24
---

# SKILL-37

## Problème

`CLAUDE.md:80-82` — donc une surface **chargée en entier, à chaque session, dans tous
les projets** — porte ceci :

> **Règle de cohérence du triplet** : `effort ≥ think-hard ⇒ opus` (et `effort ∈
> {none, think} ⇒ sonnet` par défaut). Tout écart (think-hard avec sonnet, ou
> l'inverse) doit être **justifié** — c'est l'override explicite.

**Trois des quatre valeurs d'effort qu'elle nomme n'existent plus.** BLG-01
(`backlog-cli`, livré) a retiré `none | think | think-hard | ultrathink` au profit de
`low | medium | high | xhigh | max`, en ne gardant les anciennes qu'en **alias de
lecture**. Un `mature` d'aujourd'hui ne peut plus écrire `think-hard` : la règle
prescrit donc contre un vocabulaire que l'outil n'émet plus.

### L'arbitrage est déjà rendu, et ce ticket en est la seconde moitié

`specs/skill-27.md:425-442` (E1-a, livré) a tranché le partage. La section mélange deux
moitiés de nature différente :

| Moitié | Contenu | Nature |
|---|---|---|
| les **déclencheurs** (cas 1/2/3) | cas → `sonnet` \| `opus` | jugement, non automatisable |
| la **règle de cohérence** | effort → model | mécanique |

« Seule la seconde a pourri, et c'est précisément celle qui n'a rien à faire dans de la
prose. » Et la suite y est nommée : « **BLG-06** (`backlog-cli` — la validation) puis
**SKILL-37** (`claude-config` — le retrait de la règle du `CLAUDE.md`), dans cet
ordre : on ne retire pas un garde-fou avant d'avoir posé son remplaçant. »

⚠️ **BLG-06 est maturé** (`sonnet / medium / deep`, 2026-08-23) et sa Décision est
écrite : D1 pose `high | xhigh | max ⇒ opus` sur l'effort **normalisé**, D2 range
`xhigh` du côté `opus`, D3 traite `fable` comme non classé (donc refusé au-dessus du
plancher, avec un message distinct de celui de `sonnet`), D4 pose
`--override-coherence` — un **geste**, sans justification écrite. Ce que la prose doit
devenir n'est donc plus une hypothèse.

### Pourquoi la pourriture a survécu ici et nulle part ailleurs

Ce n'est pas un oubli, c'est une **surface non testée**, et la mesure le montre.

`__tests__/commands-shape-coherence.test.js:1996` (famille L1, SKILL-27) affirme :

```js
it(`${BACKLOG_FILE} ne contient plus la chaîne "think-hard"`, …)
```

`commands/backlog.md` a donc été nettoyé et **reste** nettoyé, par un test. Aucune
assertion symétrique ne regarde `CLAUDE.md` : relevé le 2026-08-24, `grep -n
"think-hard" CLAUDE.md` rend les lignes 80 et 81, et le seul fichier de test qui
mentionne `CLAUDE.md` ne le fait qu'en tant que **chaîne**, dans une table de remèdes
(`:1357`) — jamais en tant que fichier à lire.

Le vocabulaire mort a survécu exactement là où rien ne le regardait — et c'est la
surface la plus chère du dépôt, puisqu'elle est payée par toutes les sessions de tous
les projets.

### Trois textes seront rendus faux par le retrait

Relevé, pas supposé (`grep -rn "règle de cohérence\|effort ⇒ model\|Choix du modèle"`) :

| Fichier | Ligne | Ce qui devient faux |
|---|---|---|
| `commands/backlog.md` | 87-89 | « Échelle écrite dans le `CLAUDE.md` global, section « Choix du modèle à la maturation » (table à 3 cas **+ règle de cohérence `effort ⇒ model`**) » — la parenthèse pointe vers un paragraphe retiré |
| `specs/skill-24.md` | 44, 92 | spec **livrée** qui décrit la règle comme son livrable |
| `commands/mature-epic.md` | 232 | pointe la **section** par son titre — reste vrai, la section survit |

⚠️ C'est la famille de défauts que ce dépôt paie en boucle (SKILL-48, SKILL-50,
SKILL-52 : « textes rendus faux par… »). ⛔ Ne pas la reproduire une fois de plus.

## Décision

### D1 — les trois lignes partent, remplacées par une phrase qui ne nomme aucun effort

Le remplacement dit **deux** choses et rien de plus : la cohérence du triplet est tenue
par l'outil au `mature`, et l'écart se prend en tapant `--override-coherence` — un
geste, pas une justification écrite.

⛔ **Ne pas recopier la table `effort → modèle plancher`** dans la phrase de
remplacement, ni sous forme de rappel, ni « pour information ». Ce serait rétablir le
couplage exact que ce ticket coupe : la table vivrait à deux endroits, l'un testé et
l'autre non, et c'est ce dernier qui pourrirait. Le texte qui reste ne doit nommer
**aucune valeur d'effort**, pour ne plus jamais pouvoir se périmer.

⛔ **Ne pas mentionner de justification écrite.** BLG-06 D4 et
`commands/backlog.md:92-98` écartent tous deux l'idée, avec la même preuve empirique
(« demander à un modèle de justifier son choix produit une **rationalisation a
posteriori**, pas une délibération »).

### D2 — le cas 3 de la table garde `effort max`, et c'est volontaire

`CLAUDE.md:78` lit : « **3 — exceptionnel** | `opus` + effort max ». La phrase de
SKILL-27 qui range les déclencheurs du côté « ne nomme aucun effort » est donc
**approximative** — le cas 3 en nomme un.

Il reste. `max` est du vocabulaire **officiel** (post-BLG-01) : il ne peut pas pourrir
comme `think-hard` l'a fait, et il porte une information de jugement (ce cas mérite le
palier haut), pas une mécanique. ⛔ **Ne pas le retirer** au nom de la phrase de
SKILL-27 : la phrase est imprécise, la valeur est juste.

### D3 — le paragraphe `haiku` reste

`CLAUDE.md:84-85` (« ne pas l'inclure dans l'échelle ; 0 usage observé ; plancher =
`sonnet` ») ne nomme aucun effort et porte un **motif éditorial** que le message
d'erreur de l'outil ne porte pas : *pourquoi* le plancher est là. Son retrait serait un
arbitrage distinct. ⛔ Ne pas l'emporter au passage.

### D4 — `fable` : nommer la conséquence, ne pas le classer

BLG-06 D3 le traite comme **non classé**, donc refusé au-dessus du plancher, et renvoie
explicitement le classement ici : « le classer est une décision de `claude-config`, pas
de l'outil ».

Ce ticket **ne le classe pas**. Il en énonce la conséquence en une phrase — `fable`
n'est pas dans l'échelle, l'outil le refuse donc au-dessus du plancher — et s'arrête là.
Raison, identique à celle qui a retiré `haiku` : classer demande de l'usage observé, et
il n'y en a pas. ⛔ Ne pas inventer un classement pour « compléter » la table ; le faire
un jour sera un ticket, avec des données.

### D5 — un test verrouille le retrait, dans la famille L1

Assertion symétrique de celle qui garde `commands/backlog.md` : `CLAUDE.md` ne contient
plus `think-hard` ni `ultrathink`. Elle va dans **L1**
(`__tests__/commands-shape-coherence.test.js`), la famille dont le sujet **est** le
vocabulaire d'effort officiel. ⚠️ `readCommandFile(rel)` joint `REPO_ROOT` et non
`commands/` malgré son nom (`:68-70`) — il lit donc `CLAUDE.md` sans modification.

Deux bornes :

- ⛔ **Asserter l'absence, jamais la présence d'une formulation.** Une formule
  verrouillée empêche sa propre correction (précédent SKILL-31 : « une formule
  verrouillée empêche sa propre correction si sa logique se révèle fausse »).
- ⚠️ **`none` et `think` nus ne sont pas assertables** — trop génériques, ils
  apparaissent légitimement ailleurs, en français comme en anglais. Le test ne garde donc
  que la moitié **non ambiguë** du vocabulaire mort ; c'est le retrait du paragraphe qui
  traite l'autre. Le dire dans le commentaire du test, sinon le prochain lecteur croira
  la garde complète.

### D6 — ⛔ condition d'ordre : que BLG-06 soit **exécutable ici**, pas seulement mergé

C'est le point le plus facile à rater, et le seul qui coûte cher.

BLG-06 mergé sur le `main` de `backlog-cli` ne change **rien** sur cette machine : le
`mature` qui tourne ici est le bundle `tools/backlog/backlog.mjs` de **ce** dépôt. Tant
qu'un `npm run backlog:install` (rebuild + `self-update`) n'a pas copié le nouveau
bundle **et** que cette sortie n'est pas commitée dans `claude-config`, la règle n'est
tenue par personne.

Retirer la prose avant ce moment ouvre une fenêtre où **aucun** garde-fou n'existe : ni
le texte, ni l'outil. Et rien ne la signale — c'est exactement le défaut que SKILL-33 a
mis dix-huit jours à voir.

**Contrôle, avant la première ligne modifiée** : le bundle installé refuse bien
`mature <ID> --effort high --model sonnet` sur un ticket jetable. ⛔ Ne pas se fier au
statut du ticket BLG-06 dans un backlog — se fier à l'outil qui répond.

⚠️ Si le contrôle échoue, ce ticket **s'arrête et le rapporte**. Il ne se contourne pas
en retirant la prose « puisque BLG-06 est livré ».

## Portée

| Fichier | Geste |
|---|---|
| `CLAUDE.md` | § « Choix du modèle à la maturation » : les 3 lignes de la règle → une phrase sans valeur d'effort (D1). Table et paragraphe `haiku` **intacts** (D2, D3) ; une phrase sur `fable` (D4) |
| `commands/backlog.md` | `:87-89` — la parenthèse du pointeur perd « + règle de cohérence `effort ⇒ model` » et renvoie à l'outil pour la cohérence |
| `specs/skill-24.md` | **note d'amendement** datée, en fin de la section concernée : la règle a déménagé dans l'outil (BLG-06), ce ticket l'a retirée du `CLAUDE.md`. ⛔ Ne pas réécrire le texte d'origine — geste des clôtures du dépôt (précédent SKILL-50 ; SKILL-59 pour la forme) |
| `__tests__/commands-shape-coherence.test.js` | famille **L1** : absence de `think-hard` et `ultrathink` dans `CLAUDE.md` (D5) |

⛔ **`commands/mature-epic.md:232` n'est pas touché** — il pointe la section par son
titre, et la section survit. Le vérifier, ne pas le modifier.

⛔ **Rien dans `backlog-cli`.** La validation est BLG-06, dans son dépôt.

## Hors-scope

- **BLG-06 lui-même** — autre dépôt, prérequis (D6).
- **Le paragraphe `haiku`** (D3) et **le cas 3 de la table** (D2) : nommément conservés.
- **Classer `fable`** dans l'échelle (D4) — ticket futur, avec des données d'usage.
- **Les déclencheurs (cas 1/2/3)** de la table : c'est du jugement, ils restent en
  prose. SKILL-27 l'a tranché, ce ticket ne le rouvre pas.
- **Le dosage `--review`** : il n'entre dans aucune règle de cohérence — « le triplet a
  trois champs, la cohérence n'en lie que deux » (BLG-06 § Hors-scope).
- **Étendre L1 à tout le dépôt** (asserter le vocabulaire officiel sur `prompts/`,
  `agents/`, `specs/`). D5 ajoute **une** assertion sur **un** fichier ; généraliser est
  un ticket, et probablement une mauvaise idée sur `specs/`, où les vieilles specs citent
  légitimement l'ancien vocabulaire.
- **Un plafond de taille pour `CLAUDE.md`.** `__tests__/skill-size-ceiling-coherence.test.js` ne
  couvre que `commands/sdd-run-ticket.md` et `prompts/` ; en poser un ici est un autre
  ticket. ⚠️ Ce ticket **réduit** le fichier, il ne risque aucun plafond.
- **Rejouer `npm run backlog:install`** et commiter le bundle : c'est le prérequis D6, et
  son commit appartient à `claude-config` par SKILL-33 — mais **pas à ce ticket**, qui ne
  doit pas mélanger un artefact généré à une correction de prose.

## Tests

`__tests__/commands-shape-coherence.test.js`, famille **L1** :

- **`CLAUDE.md` ne contient plus `think-hard`** — mutation-témoin : remettre la règle
  d'origine → rouge. C'est l'assertion qui empêche la rechute, et son absence est la
  cause du défaut (§ Problème) ;
- **`CLAUDE.md` ne contient plus `ultrathink`** — le second jeton non ambigu ;
- le message d'échec **nomme le geste correctif** (la règle vit dans l'outil depuis
  BLG-06, `--override-coherence` est l'écart), convention du dépôt ;
- ⚠️ le commentaire dit que `none`/`think` nus sont **hors** de la garde, et pourquoi
  (D5).

Les assertions L1 existantes sur `commands/backlog.md` restent **vertes sans retouche** —
ce ticket ne touche pas la moitié testée de ce fichier.

```bash
npm test
```

## Vérification

1. **D6 d'abord, avant toute édition** : le bundle installé refuse
   `mature <ID> --effort high --model sonnet` sur un ticket jetable. ⛔ Si non → ce
   ticket s'arrête et le rapporte.
2. **Rouge d'abord** : les deux assertions L1 écrites et **rouges** contre le `CLAUDE.md`
   actuel — elles doivent l'être, il porte encore les deux jetons — puis vertes après le
   retrait.
3. `npm test` vert en entier.
4. **Relire le § Choix du modèle en entier** : la table a toujours ses 3 cas, le cas 3
   dit toujours `max`, le paragraphe `haiku` est là, et **aucune valeur d'effort**
   n'apparaît dans la phrase de remplacement. ⚠️ Le vérifier à la lecture, pas au
   `grep` : c'est une cohérence de sens, pas une recherche de jeton.
5. `commands/backlog.md:87-89` ne promet plus une règle absente, et son pointeur reste
   exact sur ce qui subsiste.
6. `commands/mature-epic.md:232` est **inchangé** et toujours vrai.
7. Le diff ne contient **aucun fichier hors du § Portée** — en particulier ni
   `tools/backlog/`, ni quoi que ce soit de `backlog-cli`.
