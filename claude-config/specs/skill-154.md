---
id: SKILL-154
title: suivi : annoter une voie debranche sa derivation d etat, en silence — etapes est le seul texte libre, et il vaut travail hors-ticket
type: ticket
status: maturing
priority: should
---

# SKILL-154

## Problème

`tools/suivi/render.mjs`, `deriverEtat` :

```js
const aDesEtapes = estTableau(voie.etapes) && voie.etapes.length > 0;
const ticketsFinis = tickets.every((t) => STATUTS_FINIS.has(t.statut));
const fini = ticketsConnus && ticketsFinis && (!aDesEtapes || declarees.has(voie.id)) &&
  (tickets.length > 0 || declarees.has(voie.id));
```

**Une voie qui porte des `etapes` n'est jamais `✔` par dérivation**, même quand *tous*
ses tickets sont `shipped` : il lui faut un `--fait` explicite.

La règle est **délibérée et juste** : `etapes` signifie « travail hors-ticket », donc des
tickets livrés ne suffisent pas à clore la voie. ⛔ Ce ticket ne doit pas la casser.

### Le défaut n'est pas la règle, c'est qu'on ne peut pas l'éviter

La fiche d'une voie n'a **aucun champ pour annoter** : `titre`, `tickets`, `etapes`,
`fichiers`, `humain`. `etapes` est **le seul texte libre**. Donc écrire un constat sur une
voie porteuse de tickets — « ce que la maturation a tranché », « le recouvrement n'a pas
eu lieu », « la dépendance est levée » — **oblige** à le mettre dans `etapes`, ce qui
débranche sa dérivation. L'annotation et la déclaration de travail hors-ticket partagent
le même champ, et n'ont pas le même sens.

### Et rien ne le signale

Le marqueur rendu est `○`, **indiscernable** de « il reste du travail à faire ». Le rendu
ne dit jamais « cette voie attend un `--fait` ».

**Deux occurrences le 2026-09-25, par deux mécanismes différents, toutes deux relevées par
l'utilisateur et non par l'agent :**

1. **V5-a et V6-b** — voies humaines dont les `etapes` disaient elles-mêmes « LUE le
   2026-09-13 […] **Acquis** » et « **FAITE** le 2026-09-14 […] Acquis, ne pas rejouer ».
   Rendues `○` pendant des jours. Relevé par « V5-a : je ne comprends pas ce qu'on fait ».
2. **V9-d, V13-a, V13-b** — voies porteuses de tickets **tous `shipped`** (SKILL-135,
   SKILL-148, SKILL-149, SKILL-151, vérifié dans `backlog.json` de `main`), rendues `○`
   parce que l'agent y avait ajouté des `etapes` de commentaire. L'agent a annoncé « V13
   est entièrement ✔ » pendant que la page affichait le contraire.

Le second cas est le plus coûteux : **l'agent a annoté, donc cassé, une voie qui se
dérivait correctement avant son passage.**

## Décision

_(à remplir)_

## Portée

_(à remplir)_

## Hors-scope

_(à remplir)_

## Tests

_(à remplir)_

## Vérification

_(à remplir)_

## Matière pour la maturation (non arbitrée)

**Pistes, à vérifier avant de prescrire — aucune n'a été ouverte.**

- **Deux formes, à trancher, pas à cumuler :**
  1. **Séparer les champs** — un `constats` (ou `notes`) distinct d'`etapes`, qui
     n'entre pas dans `aDesEtapes`. L'annotation redevient libre, la règle reste intacte.
     ⚠️ Touche le gabarit du plan, donc tous les plans existants et la validation de
     `render.mjs` (qui a déjà refusé un `apres` non-tableau : la validation est stricte).
  2. **Rendre l'attente visible** — un marqueur ou une ligne distincte pour « tickets
     tous finis, attend `--fait` ». Ne résout pas l'ambiguïté du champ, mais supprime le
     silence, qui est ce qui a coûté dans les deux occurrences.
  ⚠️ La forme 2 est la plus petite et couvre **les deux** occurrences ; la forme 1 couvre
  la cause. Les deux ensemble sont peut-être le bon lot — le dire explicitement plutôt
  que d'en livrer une en espérant l'autre.
- **⛔ Ne pas dériver l'état depuis la prose des `etapes`.** Un lecteur qui chercherait
  « Acquis » ou « FAITE » dans le texte se tromperait : c'est un geste **déclaratif** de
  l'utilisateur. Au plus, le **proposer**. Cf.
  `candidate-voie-humaine-faite-dans-son-propre-texte`.
- **Où vit la règle écrite ?** Le skill `/suivi` (`commands/suivi.md`) décrit le
  comportement des voies non-ticket (« elle reste `○` jusqu'à ce que l'utilisateur dise
  qu'elle est faite »). ⚠️ Vérifier s'il dit quoi que ce soit du cas « voie AVEC tickets
  ET étapes » — c'est le cas qui a mordu, et il n'est peut-être écrit nulle part.
- **`faitesGardees` existe et fonctionne** — la persistance d'un `--fait` d'un rendu au
  suivant a été constatée le 2026-09-25 (V5-a et V6-b conservées à la promotion). ⛔ Ne
  pas rouvrir ce point : cf. `candidate-suivi-human-lane-state-lost`, qui décrit l'état
  **avant** ce mécanisme.
- ⚠️ **Un `--fait` sur une voie porteuse de tickets est plus risqué qu'il n'en a l'air** :
  la déclaration persiste, donc un ticket ajouté plus tard à cette voie la laisserait `✔`
  alors qu'il n'est pas livré. À couvrir, ou à interdire, mais pas à ignorer.

- ⛔ **SECOND TROU DE DÉRIVATION, constaté le 2026-09-26 — plus grave que le premier.**
  `STATUTS_FINIS` (`tools/suivi/render.mjs:60`) vaut `{merged, shipped}` : **`wont` n'en
  est pas**. Or `fini` exige `ticketsFinis`, que `--fait` ne lève **pas**. Donc **une voie
  qui porte un ticket écarté ne peut jamais être `✔`**, par aucun moyen. Vécu sur `V14-a`
  du plan `vitesse du cycle SDD` : SKILL-150 et SKILL-153 `shipped`, SKILL-152 `wont` →
  voie figée en `○`. Contournée en **retirant** SKILL-152 des `tickets` de la voie, ce qui
  perd le lien entre la voie et un ticket qui a bel et bien fait partie de son histoire.
  ⚠️ Un ticket `wont` est du travail **résolu** — « on a décidé de ne pas le faire », dit
  le `CLAUDE.md` global — pas du travail en attente. Trancher s'il entre dans
  `STATUTS_FINIS`, ou si les voies ont besoin d'une autre issue.

**Ce que ce ticket ne doit pas faire** : supprimer la règle `aDesEtapes`. Une voie peut
légitimement porter du travail hors-ticket que des tickets livrés ne closent pas — c'est
tout l'objet des voies `humain: true`.
