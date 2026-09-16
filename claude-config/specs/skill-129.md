---
id: SKILL-129
title: send : l argument non repris cesse d etre un message ecarte, et l Etape 6 l honore
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-12
---

# SKILL-129

## Problème

Le 2026-09-12, sur whereismycard (branche
`claude/fetch-mtg-search-performance-0c8cff`), l'utilisateur a tapé
`/send /suivi initi` sur un working tree **propre**. La session a répondu ceci,
verbatim — transcript
`~/.claude/projects/C--Users-gibou-whereismycard--claude-worktrees-fetch-mtg-search-performance-0c8cff/4ff724d0-7cc4-4d04-8dda-9794cbd65a87.jsonl`,
entrée 723 :

> « `/suivi initi` ne matche pas la grammaire de message de commit et ne commence
> pas par `-m ` : ce n'est donc pas un message. Le working tree est déjà propre —
> je le traite comme une demande **après** le `/send`. »

Puis `/suivi init` n'a **jamais** été lancé : le `/send` s'est terminé à l'entrée
789 sur son message de confirmation, et l'utilisateur a retapé `/suivi init`
lui-même à l'entrée 798.

La session suivait le skill à la lettre : cette phrase est ce que prescrivent
`commands/send.md` l. 86-93 et l. 188-189. Deux défauts, tous deux dans le régime
**working tree propre**.

**P1 — l'annonce explique un arbitrage qui n'a pas eu lieu.** Sur working tree
propre, l'Étape 1 ne compose **aucun** message (elle passe directement à
l'étape 2). Dire « ce n'est pas un message de commit » y convoque le vocabulaire
d'une décision qui n'a jamais été prise, et fait passer une demande ordinaire
pour un message écarté. Le régime est de surcroît le plus fréquent : c'est celui
qui suit un `/sdd-run-ticket` dont l'implémenteur a déjà commité.

Ce n'est pas un accident de rédaction : c'est le finding 1 de la revue de
SKILL-116 (`a7feea5`) qui a **remonté** la clause D2bis avant l'aiguillage
propre/sale, pour empêcher la perte de la seconde moitié de la phrase. Le but
était juste ; le moyen a importé le vocabulaire du commit dans un régime qui n'en
a pas.

**P2 — la promesse n'est portée par aucune étape.** « Il sera traité comme une
demande après le `/send` » est écrit dans un **préambule**, jamais dans une étape
exécutable. Le skill s'arrête à son Étape 5 (Confirmation), qui clôt sur un
`git log` — constatable par :

```bash
grep -n "^## Étape\|^### Étape" ~/.claude/commands/send.md
```

Rien après elle ne dit d'**exécuter** la demande. L'utilisateur paie donc
l'annonce sans recevoir l'exécution.

## Décision

**D1 — Le régime « working tree propre » ne dit plus un mot du message de
commit.** `$ARGUMENTS` y est une **demande en attente**, point. La clause générale
reste **avant** l'aiguillage propre/sale (l'acquis du finding 1 de `a7feea5` :
sans elle, le régime nominal reperd la seconde moitié de la phrase), mais elle
cesse de la qualifier de message écarté : elle la qualifie de demande, et renvoie
à l'Étape 6 qui l'honore.

**D2 — L'annonce survit, et seulement, dans le régime « working tree sale ».** Là
un message a réellement été composé et l'argument était réellement un candidat
écarté : « il n'a pas été pris pour message » y est un constat vrai, pas du bruit.
Le point 3 de « Composer le message », qui la porte, n'est **pas** touché — il
n'est atteint que sur working tree sale.

**D3 — Une Étape 6 exécute la demande restée en attente.** C'est la décision
centrale : une promesse tenue par un préambule n'est tenue par personne. L'étape
est numérotée, placée **après** l'Étape 5, et prescrit deux gestes dans cet
ordre : afficher une ligne qui **nomme** la demande, puis l'**exécuter** comme si
l'utilisateur venait de la formuler. Une demande qui est un slash command
s'invoque par son skill.

**D4 — Un arrêt avant l'Étape 6 ne fait pas disparaître la demande.** `/send`
stoppe à plusieurs endroits (Prérequis, Étapes 0, 1, 3, 3.5, 4, et le push de
4.6) ; l'Étape 6 n'y est jamais atteinte. Elle porte donc la clause : sur tout
arrêt prescrit par le skill, la dernière ligne affichée **nomme** la demande
restée en attente, sans l'exécuter — l'utilisateur décide s'il la rejoue après
correction.

**D5 — Sans `$ARGUMENTS`, l'Étape 6 est un no-op silencieux.** C'est le cas de
l'invocation par `/sdd-run-ticket` (son Étape 6.7 lance `/send` sans argument :
`commands/sdd-run-ticket.md` l. 1541). Elle n'affiche alors **rien** — une ligne
« aucune demande en attente » serait du bruit de routine à chaque cycle SDD.

**D6 — Écarté : détecter qu'un argument « ressemble à une instruction ».** Un
prédicat de forme (commence par une barre oblique, contient un verbe…) rouvrirait
exactement le défaut que D1 ferme, en le déplaçant d'un régime à l'autre. Le
critère retenu est le **régime**, qui est déterminé : working tree propre ⇒ aucun
message composé ⇒ rien à écarter. Ne pas re-proposer un prédicat sur le contenu
de l'argument.

## Portée

Deux fichiers modifiés, tous deux dans `claude-config` (`$HOME/.claude`).

### `commands/send.md` — § Étape 1, le bloc général et la puce « propre »

Le bloc d'avertissement qui ouvre l'Étape 1 (l. 86-93) et la puce « working tree
**propre** » (l. 95-97) sont réécrits ensemble. Contraintes de rédaction, chacune
imposée par un test existant de ce dépôt :

- la clause générale **reste avant** l'aiguillage et **conserve la locution
  littérale** `working tree propre compris` — c'est l'ancre positionnelle du cas 7
  de `__tests__/send-commit-message-coherence.test.js` (`iGeneral` <
  `iAiguillage`) ;
- la puce « propre » **conserve la locution littérale**
  `passer directement à l'étape 2` — seconde ancre du même couple positionnel ;
- ⛔ la puce « propre » et la clause générale ne contiennent plus **aucune**
  occurrence de `message` : c'est l'invariant neuf de D1, épinglé par le cas 11
  ci-dessous. La clause générale dit que l'argument non repris est une demande, et
  nomme l'Étape 6 comme celle qui l'honore ;
- ⛔ **n'introduire aucun placeholder neuf en majuscules** de quatre caractères ou
  plus entre chevrons : F3 de `__tests__/commands-shape-coherence.test.js` les
  cherche dans **tout le fichier** (pas seulement dans les blocs bash) et exige une
  déclaration en section Substitutions. Les trois substitutions du fichier
  (`<chemin_main>`, `<branche_courante>`, `<message>`) sont en minuscules et
  suffisent.

### `commands/send.md` — § Étape 6 (neuve)

Insérée **entre** le § Étape 5 et le § Règles strictes. Elle prescrit :

1. **Rien si `$ARGUMENTS` était absent** (D5) — pas de ligne, pas de mention.
2. Sinon, afficher une ligne qui **nomme** la demande restée en attente, puis
   l'**exécuter**. Une demande qui est un slash command s'invoque par son skill,
   jamais paraphrasée.
3. La clause de D4 : sur tout arrêt prescrit ailleurs dans le skill, la demande
   est **nommée** et **non exécutée**.

⚠️ La dernière puce du § Règles strictes — « Exit code non-zéro à n'importe quelle
étape → stopper, expliquer, ne pas continuer » — n'est **pas** amendée : elle reste
vraie, et D4 ne la contredit pas (nommer n'est pas continuer). C'est pourquoi la
clause de D4 vit dans l'Étape 6 et non dans les Règles strictes.

### `__tests__/send-commit-message-coherence.test.js` — deux cas neufs

Le fichier existe et porte **dix** cas, constatable par :

```bash
grep -c "^  it(" ~/.claude/__tests__/send-commit-message-coherence.test.js
```

Les deux cas neufs s'y ajoutent — ⛔ pas de fichier neuf : le sujet gardé est le
même (la prescription de l'Étape 1 de `/send`), et un second fichier sur le même
sujet diverge. Ajouter en tête du fichier un paragraphe de commentaire `SKILL-129`
disant ce que le ticket change, sur le modèle du paragraphe `SKILL-116` déjà
présent. Les helpers partagés `readNormalized` / `extractSection` / `platir` de
`__tests__/helpers/prompt-blocks.js` sont réutilisés — ⛔ aucune découpe recopiée
(`specs/skill-43.md`).

**Aucun des dix cas existants n'est supprimé ni affaibli.** Deux d'entre eux
restent verts **par construction**, et c'est ce qui est vérifié :

- **cas 7** — ses deux ancres positionnelles (`working tree propre compris` avant
  `passer directement à l'étape 2`) et ses assertions
  `n'a pas été pris pour message` / ``traité comme une demande après le `/send` ``
  portent sur la **section entière** de l'Étape 1. Le point 3, qui porte ces deux
  dernières, n'est pas touché (D2) : le cas reste vert sans retouche ;
- **cas 2** — son assertion `n'est pas pris pour message` porte sur le point 1 de
  « Composer le message », lui non plus pas touché.

Si l'un des deux rougit, c'est que la réécriture a débordé sur le régime sale :
c'est un signal, pas un test à amender.

## Hors-scope

- **`commands/fastship.md`**, qui prend `$ARGUMENTS` pour message sans contrôle de
  forme : divergence connue et déjà enregistrée par D6 de `specs/skill-116.md`.
  Elle n'est ni corrigée ni ré-ouverte ici.
- **Le régime « working tree sale »** dans son entier : grammaire, reprise
  verbatim, dérivation du type et du scope, repli, avertissement de non-promotion.
  Rien n'y bouge (D2).
- **Les Étapes 0, 3, 3.5, 4, 4.5, 4.6, 4.7, 4.8 et 5** : aucune n'est touchée. Le
  texte des trois messages de fin de l'Étape 5 (`MODE` vide / `none` / `push`)
  reste **identique** — l'Étape 6 s'affiche après lui, elle ne le réécrit pas.
- **Un prédicat sur le contenu de l'argument** (D6).

## Tests

`__tests__/send-commit-message-coherence.test.js`, deux `it` ajoutés à la suite du
cas 10. Chacun documente en commentaire sa mutation-témoin, convention D3 de ce
dépôt.

**Cas 11 — le régime « working tree propre » ne parle plus du message de commit.**
Extraire la tranche de l'Étape 1 qui va de la clause générale à l'aiguillage
inclus : de la locution `working tree propre compris` jusqu'à l'ancre littérale
`- Sinon :` qui ouvre la puce suivante. Trois assertions sur cette tranche, texte
aplati par `platir` :

- les deux bornes sont trouvées et la tranche est **non vide** — sans ce garde,
  l'absence de `message` serait vraie par accident de découpe, et c'est le mode
  d'échec à fermer en premier ;
- elle ne contient **aucune** occurrence de la sous-chaîne `message` ;
- elle contient `Étape 6` — la clause générale nomme l'étape qui honore la demande.

*Mutation-témoin* : réintroduire dans la puce « propre » la phrase « aucun message
n'est composé, donc l'argument entier tombe dans ce cas » → rouge sur la deuxième
assertion.

**Cas 12 — l'Étape 6 existe, exécute, et couvre l'arrêt.** Sur le fichier entier
(`raw`), et sur la section `## Étape 6` extraite par `extractSection` :

- la section `## Étape 6` existe (`extractSection` ne rend pas `null`) ;
- elle apparaît **après** `## Étape 5` et **avant** `## Règles strictes` — deux
  comparaisons d'index sur `raw` ;
- elle prescrit d'**exécuter** la demande : elle contient la sous-chaîne
  `exécuter` ;
- elle porte la clause de D4 : elle contient `reste en attente` ;
- elle porte le no-op de D5 : elle contient `sans argument` **ou**
  `aucun argument` — l'assertion est une disjonction, la rédaction garde le choix
  de la tournure.

*Mutation-témoin A* : supprimer la section `## Étape 6` → rouge sur la première
assertion.
*Mutation-témoin B* : déplacer la section après `## Règles strictes` → rouge sur
la seconde.
*Mutation-témoin C* : retirer la clause d'arrêt (D4) → rouge sur la quatrième.

⛔ **Ne pas ajouter de cas sur `commands/fastship.md`** : hors-scope, et le fichier
n'est pas dans le périmètre de ce test.

## Vérification

Depuis le worktree du ticket, la suite **entière** — jamais un filtre, sinon les
gardes de forme (`commands-shape-coherence`, F3 en particulier) ne sont pas jouées
alors que la réécriture les expose :

```bash
npm test
```

Attendu : vert. Relever le compte de fichiers et de tests **avant** la première
retouche, pour pouvoir comparer — la ligne de base n'est pas un nombre à deviner,
elle se mesure.

Puis jouer les **quatre** mutations-témoins une par une (celle du cas 11, puis A,
B et C du cas 12) : chacune doit rougir **son** cas, et lui seul. Une mutation qui
rougit aussi le cas 7 ou le cas 2 signale que la réécriture a débordé sur le
régime sale.

Enfin, constater qu'aucun porteur orphelin de l'ancienne formulation ne subsiste :

```bash
grep -rn "pris pour message" ~/.claude/commands ~/.claude/__tests__
```

Attendu : uniquement les occurrences du point 1 et du point 3 de « Composer le
message » dans `commands/send.md`, et celles des cas 2 et 7 du test.

⛔ Aucun plafond de taille ne couvre `commands/send.md` — constatable par :

```bash
grep -n "commands/send" ~/.claude/__tests__/skill-size-ceiling-coherence.test.js
```

qui ne rend rien. L'ajout de l'Étape 6 n'a donc aucun plafond à re-mesurer.
