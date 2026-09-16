---
id: SKILL-81
title: SKILL-77 E1 : bandeau d amendement sur skill-53 et skill-56, phrase retiree du skill
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-08-28
---

# SKILL-81

> Ouvert le 2026-08-27 pour porter l'arbitrage de l'escalade **E1 (finding 4) de
> [[SKILL-77]]** (`specs/skill-77.md` § Escalades). L'arbitrage est **rendu** — voir
> § Correction attendue.

## Symptôme

SKILL-77 a retiré de `commands/sdd-run-ticket.md` la promesse « la condition de
retrait attend une **population de cycles**, pas un instrument ». Cette phrase
survit dans deux specs **livrées**, sous deux formes qu'aucune garde ne couvre — les
tests posés par SKILL-77 lisent le skill, jamais une spec :

- **`specs/skill-56.md` § Décision 4** la porte **à l'impératif**, comme une
  consigne encore à exécuter : « Réécrire cette phrase — et **elle seule** — pour
  dire que la mesure est disponible et que la condition attend maintenant une
  **population** de cycles, pas un instrument. » Le marqueur `→ Traitée par
  SKILL-77` posé par l'outil vit une centaine de lignes plus bas, sur le **titre de
  l'escalade**, jamais au point où la consigne est écrite.
- **`specs/skill-53.md` § Clôture** la porte comme **constat d'état du skill** :
  « `commands/sdd-run-ticket.md` § Doctrine de frontière de session est amendé en
  conséquence … : la condition de retrait attend désormais une **population de
  cycles**, pas un instrument. » Description devenue fausse, et sans aucun renvoi
  vers SKILL-77.

Le chemin de lecture qui fait mal n'est pas hypothétique : la doctrine livrée
**renvoie elle-même** à `specs/skill-56.md`. Le lecteur qui suit ce renvoi pour
comprendre pourquoi le champ ne couvre pas `<sha_final>` tombe sur une consigne qui
lui dit le contraire de ce qu'il vient de lire.

Précédent exact dans ce dépôt : l'escalade E1 finding 6 de SKILL-53, ouverte pour le
même motif (« `specs/skill-28.md` § Décision 3 prescrit toujours la condition
retirée »).

## Cause racine

Ni `specs/skill-53.md` ni le **corps** de `specs/skill-56.md` n'étaient au § Portée
de SKILL-77 — qui n'autorisait sur `skill-56.md` qu'un seul geste, « marquer
l'escalade traitée, **par l'outil** ». Les deux fichiers sont par ailleurs des specs
livrées, que la doctrine du dépôt traite comme des **comptes rendus datés**
(`specs/skill-57.md` § D1, politique reprise par SKILL-72). Leur corps ne se réécrit
pas ; c'est précisément pourquoi il faut un geste explicite, arbitré.

## Correction attendue

**Arbitrage rendu par l'utilisateur le 2026-08-27 : poser un bandeau
d'amendement sur les deux sites.**

La convention maison est déjà écrite et déjà appliquée : `⚠️ **Amendée par
[[SKILL-NN]]**` — cf. `specs/skill-13.md`, `specs/skill-24.md`, et surtout
`specs/skill-70.md`, à qui **SKILL-74 vient d'appliquer exactement ce geste, pour
exactement ce motif**, le même jour.

Le bandeau se pose **au point où la phrase est écrite**, pas ailleurs : c'est tout
le défaut du marqueur d'escalade actuel, qui vit à cent lignes de la consigne qu'il
est censé annuler.

⛔ **Ne pas réécrire les deux phrases.** Une spec livrée est un compte rendu daté :
la réécrire la rend fausse *en tant que compte rendu*. Le geste est d'**amender**,
pas de corriger — même principe que l'arbitrage de SKILL-72.

Les trois issues écartées, à consigner :

- **Un ticket dédié qui cherche aussi les autres occurrences** — plus sûr sur la
  couverture, mais un cycle de plus pour deux bandeaux. Si la maturation trouve que
  la phrase a essaimé au-delà de ces deux sites, ce ticket-ci absorbe les sites
  supplémentaires plutôt que d'en ouvrir un autre.
- **Mécaniser** (un contrôle interdisant qu'une phrase retirée du skill subsiste au
  présent dans une spec livrée sans bandeau) — la détection porterait sur de la
  **prose**, bien moins nette que la détection de noms de fichiers de SKILL-73.
  Écartée sur ce motif, pas par prudence.
- **Ne rien faire**, en tenant que le marqueur `→ Traitée par SKILL-77` suffit —
  c'est le statu quo que le finding décrit comme trompeur, et il ne dit rien du
  tout de `specs/skill-53.md`.

⚠️ **Ce que SKILL-77 a bien fermé, et qu'aucun geste ici ne doit rouvrir** : le skill
lui-même est corrigé et gardé par un test. Ce ticket ne porte que sur les **specs
livrées** qui décrivent son état d'avant.

## Décisions (maturation du 2026-08-28)

### D1 — Le balayage du corpus a été fait, et il confirme les deux sites

Balayage joué à la maturation le 2026-08-28 :

```bash
grep -rn "population" specs/*.md commands/*.md prompts/*.md
```

Dépouillement — **deux** sites à bandeauter, et seulement deux :

| Occurrence | Statut | Geste |
|---|---|---|
| `specs/skill-56.md` § Décision 4, 3ᵉ puce | **consigne à l'impératif** dans une spec livrée | **bandeau** |
| `specs/skill-53.md` § Clôture | **constat d'état** faux dans une spec livrée | **bandeau** |
| `specs/skill-56.md` § Escalades (E1, trois occurrences) | **citations** du texte litigieux, dans une section déjà marquée `→ Traitée par SKILL-77 (2026-08-27)` en tête | ⛔ **rien** — ce sont des citations dans un compte rendu d'escalade close, pas des consignes au présent ; les bandeauter reviendrait à amender le récit de l'escalade par lui-même |
| `specs/skill-77.md` (plusieurs) | le ticket **qui a fait le retrait** — ses occurrences décrivent le geste, elles sont vraies | ⛔ rien |
| `commands/sdd-run-ticket.md` (3 occurrences) | prose **amendée** par SKILL-77, gardée par ses tests | ⛔ rien — c'est ce que SKILL-77 a fermé |
| `specs/skill-20.md`, `specs/skill-26.md`, `specs/skill-28.md`, `commands/reflect.md` | **autre** phrase (« population » au sens statistique, sans rapport avec la condition de retrait) | ⛔ rien |

⚠️ **Rejoue quand même ce balayage** avant d'écrire : le corpus a pu bouger depuis
la maturation (SKILL-80 et SKILL-84 tournent dans le même lot). Si un **nouveau**
site apparaît, ce ticket l'absorbe — c'est ce que dit la 1ʳᵉ issue écartée du
§ Correction attendue — et le § Portée s'étend d'autant, en le disant dans le
message de commit.

### D2 — Forme exacte du bandeau : il nomme SKILL-77, pas SKILL-81

Le bandeau attribue **ce qui a rendu le texte faux**, et le ticket qui porte la
vérité courante est **SKILL-77**. `specs/skill-77.md` § Escalades E1, issue 1, écrit
lui-même la forme attendue : `⚠️ **Amendée par [[SKILL-77]]**`.

Forme retenue, aux deux sites, en une ligne d'ouverture puis la raison :

> ⚠️ **Amendée par [[SKILL-77]] (2026-08-27)** — … *(ce qui n'est plus vrai, en une
> phrase, avec le renvoi)*. Bandeau posé par [[SKILL-81]] (arbitrage du 2026-08-28).

Deux exigences de forme, non négociables :

1. **Au point où la phrase est écrite**, pas en tête de fichier ni en tête de
   section longue — c'est tout le défaut du marqueur d'escalade actuel, qui vit à
   cent lignes de la consigne qu'il annule (§ Symptôme). Concrètement : le bandeau
   est **adjacent** au bullet de `specs/skill-56.md` § Décision 4 et au paragraphe
   de `specs/skill-53.md` § Clôture.
2. **La phrase amendée reste intacte**, mot pour mot. ⛔ Rappel du § Correction
   attendue : on amende, on ne corrige pas.

**Effet de bord mesuré à la maturation** (contrôle 2 de [[SKILL-91]]) :
`__tests__/escalation-tag-position-coherence.test.js` assertionne sur
`specs/skill-56.md` — mais uniquement sur la **forme des titres d'escalade**
(`### E1 — …`, tag en tête). Un bandeau adjacent à la § Décision 4 ne les touche
pas. ⛔ Ne pas poser de bandeau dans un **titre** de section : ce test rougirait, et
c'est la seule manière de le casser depuis ce ticket. À reconfirmer par `npm test`.

### D3 — Un seul test, et il ne récite pas le bandeau

Le § Tests d'origine pose la bonne question ; l'arbitrage la tranche ainsi :

- ⛔ **Aucune assertion qui récite le texte du bandeau** — écrire une chaîne dans le
  même commit que le test qui la cherche ne verrouille rien (findings 3 et 4 de la
  revue de SKILL-64).
- ✅ **Un test d'invariant, borné aux deux fichiers de ce ticket** : dans
  `specs/skill-53.md` et `specs/skill-56.md`, toute **section** qui porte au présent
  la phrase retirée porte aussi un bandeau `Amendée par [[SKILL-77]]` — **ou** est
  la section d'escalade déjà marquée `→ Traitée par SKILL-77` (l'exemption de D1).
  Le test rougit si l'un des deux bandeaux disparaît, et rougit si une **nouvelle**
  occurrence au présent apparaît dans ces deux fichiers sans couverture.
- ⛔ **Ne pas généraliser à tout `specs/`** : c'est la mécanisation générale, que le
  § Correction attendue a **écartée** (détection sur de la prose). Le test est borné
  à deux fichiers **nommés en dur**, et son en-tête dit pourquoi.

⚠️ Le dépôt a déjà l'outillage exact de cette forme : `decouperEnSections`,
`bandeauxDe` et `porteUnRenvoi` dans `__tests__/helpers/legacy-path-policy.js`
(SKILL-72/79/88), qui font précisément « une section porte-t-elle un bandeau qui
nomme X ». **Réutilise-les si elles collent** ; ⛔ ne les recopie pas, ⛔ ne les
modifie pas pour les faire coller (SKILL-88 vient de dédupliquer ce helper — une
quatrième divergence serait une régression immédiate). Si elles ne collent pas,
écris la découpe **localement** dans le nouveau fichier de test et dis-le en
commentaire : la promotion n'a lieu qu'au deuxième appelant réel (convention
`prompt-blocks.js`, en-tête D3).

## Portée

| Fichier | Geste |
|---|---|
| `specs/skill-56.md` § Décision 4 | bandeau D2, **adjacent** à la 3ᵉ puce. ⛔ Aucune autre retouche du corps |
| `specs/skill-53.md` § Clôture | bandeau D2, **adjacent** au paragraphe. ⛔ Aucune autre retouche du corps |
| `__tests__/` — un fichier neuf, nommé selon la convention du dépôt (`*-coherence.test.js`) | le test d'invariant de D3, borné à ces deux fichiers |
| `specs/skill-77.md` | marquer l'escalade traitée **par l'outil**, rien d'autre : `node tools/backlog/backlog.mjs escalations close SKILL-77 --by SKILL-81 --date 2026-08-28` |

### Hors-scope

- **Réécrire les deux phrases** (⛔ du § Correction attendue).
- **`commands/sdd-run-ticket.md`** : SKILL-77 l'a corrigé et gardé par un test —
  ⛔ n'y touche pas. Aucune re-mesure de `PLAFOND_SKILL` n'est donc attendue.
- **La mécanisation générale** sur tout `specs/` (D3).
- **`specs/skill-56.md` § Escalades** et les autres occurrences dépouillées en D1.
- **`prompts/*.md`** et **l'Étape 6.6 du skill** : SKILL-84 et SKILL-80 y travaillent
  dans le même lot.

## Tests

Un seul fichier de test neuf, portant l'invariant de **D3** :

1. **Couverture** : dans `specs/skill-53.md` et `specs/skill-56.md`, toute section
   qui porte au présent la phrase retirée porte un bandeau nommant `SKILL-77`, ou
   est la section d'escalade déjà marquée `→ Traitée par SKILL-77`.
   *Mutation-témoin : retirer l'un des deux bandeaux → rouge.*
2. **Non-vacuité** : le test échoue aussi si **zéro** occurrence n'est trouvée dans
   ces deux fichiers. Sans cette assertion, une reformulation future de la phrase
   rendrait le test vert **en ne cherchant plus rien** — c'est le mode de panne
   documenté de ce dépôt (finding 5 de la gate de SKILL-72 : le bandeau se comptait
   comme sa propre preuve ; finding 3 de SKILL-90 : `expect('').toEqual('')`).
   *Mutation : réduire le motif de recherche à une chaîne absente → rouge.*
3. **Le bandeau ne se compte pas lui-même** : la détection d'occurrence s'opère sur
   le corps **hors blocs `>`** — reprise directe de `sansBandeaux` /
   `legacy-path-policy.js`, dont c'est exactement le motif d'existence.
   *Mutation : compter le texte brut, bandeau compris → le test ne peut plus
   rougir au retrait du bandeau.*
4. Chaque assertion porte en commentaire **sa** mutation-témoin (convention du
   dépôt), **rejouée** avant le commit, pas seulement décrite.

## Vérification

1. **Le contrôle qui vaut** (§ d'origine) : suivre le renvoi que la doctrine de
   `commands/sdd-run-ticket.md` pose vers `specs/skill-56.md`, comme le ferait un
   lecteur, et vérifier qu'on n'en ressort **plus** avec une consigne qui contredit
   le skill. Même chose pour `specs/skill-53.md` § Clôture. **Rendu en une ligne
   dans le message de commit**, pas seulement coché.
2. **Le balayage de D1 est rejoué** sur le corpus au moment du commit, et son
   dépouillement rendu : deux sites, ou davantage — et alors le § Portée s'étend.
3. Chaque mutation-témoin du § Tests **rejouée**, rouge constaté, restaurée.
4. **La suite entière est verte** (`npm test`), pas seulement le fichier neuf.
5. **Le commit est scopé** aux chemins du § Portée — `--only`, checkout vivant : ni
   `stash` ni `clean`.
6. `node tools/backlog/backlog.mjs escalations` : l'escalade de SKILL-77 n'est plus
   listée parmi les ouvertes.
7. **Diff des deux specs livrées relu ligne à ligne** : il ne doit contenir *que*
   des lignes **ajoutées** (les bandeaux). Une seule ligne modifiée = la phrase a
   été réécrite, c'est le ⛔ du ticket.
