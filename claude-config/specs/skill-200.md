---
id: SKILL-200
title: refonte-ecran : les écrans de référence de la question d'entrée viennent de la règle du site, tous
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-26
---

# SKILL-200

## Symptôme

`/refonte-ecran goldfish` (whereismycard, 2026-10-26) a mené toute la revue sur
**5 écrans de référence** (390×844, 820×1180, 1366×768, 1920×1080, 3440×1440).
Or la règle du site du projet (`.claude/rules/site.md`, § Paliers) en déclare
**8** : il manquait le téléphone tourné 844×390, la tablette tournée 1180×820 et
le 5120×1440 — alors que la même règle dit « Une maquette ou une revue montre
chaque écran de référence ». Le défaut n'a été vu qu'en phase 4, par les
relecteurs 3 (conformité) et 4 (avocat du diable) : au téléphone tourné, le
diagnostic du verdict finit à 397 px pour un écran de 390 px (principe G1
violé), sans qu'aucune capture ni mesure des phases 0 à 3.5 ne l'ait montré.
Trace : `design-preview/revues/goldfish-2026-10-26/` de whereismycard
(retours `3-conformite.md`, `4-avocat-du-diable.md`, synthèse groupe 14),
copiée en fin de revue ; en attendant, dossier de travail
`%TEMP%/refonte-goldfish-2026-10-26/`.

L'utilisateur, au groupe 14 de la phase 4 : « créer un ticket skill sur ce
sujet, c'est un défaut du skill ».

## Cause racine

`commands/refonte-ecran.md`, § Question d'entrée : le skill demande de
proposer « les écrans de référence : un nom, une largeur, une hauteur
chacun », pris « d'une revue précédente du même projet […], sinon ce que le
dépôt montre ». Il ne dit pas que la liste **est** celle des paliers de la
règle du site quand le projet en a une, ni qu'elle doit être **complète**.
L'orchestrateur a repris une liste partielle (celle de la revue précédente,
sans les écrans tournés), et rien dans les phases suivantes (captures,
gabarit 5 « bascule d'écran », phase 3.5) ne confronte la liste retenue à la
règle — contrôle constatable à la question d'entrée, par lecture du § Paliers.

## Correction attendue

> ⚠️ **Complété par SKILL-202** : dans le régime 4, la promesse que les relecteurs ne découvrent pas le retrait en phase 4 ne repose plus sur `parametres.md` seul ; l'écran retiré s'écrit aussi dans `regles-et-choix.md`, que lisent les rôles 3 et 4.

> ⚠️ **Supersédé par SKILL-242** (sur le seul domicile des quatre régimes) : ils ne sont plus à `commands/refonte-ecran.md`, § Question d’entrée, mais à `steps/revue-commun.md`, § Les écrans de référence, que les deux skills lisent ; les quatre régimes ne changent pas, et la suite du régime 4 (`regles-et-choix.md`) reste dans `/refonte-ecran`.

`commands/refonte-ecran.md`, § Question d’entrée — la puce « écrans de
référence » et le paragraphe « Propose des valeurs » — dit d’où vient la liste
des écrans, et qu’elle est complète. Quatre régimes, et seulement quatre :

1. **La règle du site déclare des écrans de référence.** La liste proposée
   **est** cette liste, **entière** : chaque écran qu’elle déclare, avec sa
   largeur et sa hauteur, ni plus ni moins. La question d’entrée cite le
   fichier et la section d’où elle la tient (exemple, whereismycard :
   `site.md`, § Paliers, huit écrans). « La règle du site » est le niveau
   site du § Les règles du skill, lu dans `<EMPLACEMENT_REGLES>`.
2. **Préséance sur une revue précédente.** Dans le régime 1, le `parametres.md`
   d’une revue précédente ne fournit plus les écrans. S’il en listait
   d’autres, la question d’entrée **nomme l’écart** (écrans absents de la revue
   précédente, ou en trop) ; la règle l’emporte. Les autres champs de la puce
   — adresse, états, sélecteur du premier élément utile — gardent la source
   actuelle : revue précédente, sinon ce que le dépôt montre.
3. **Aucune règle du site, ou une règle du site sans écrans de référence.** Le
   repli actuel s’applique (revue précédente, sinon le dépôt), et la question
   d’entrée **dit** qu’aucune règle du site n’en déclare — l’absence se voit,
   elle ne se présume pas.
4. **La réponse de l’utilisateur retire un écran de la règle.** La question
   attend toujours la réponse et l’utilisateur garde la main sur la liste.
   Un écran de la règle retiré à la réponse est écrit dans `parametres.md`
   avec la raison donnée, à côté de la source de la liste : les relecteurs 3
   et 4, qui lisent la règle, ne le découvrent plus en phase 4.

**Bandeau de supersession.** SKILL-199 est `shipped` ; sa décision D3
(`specs/skill-199.md`, § Décision) fait venir **tous** les paramètres d’une
revue précédente, sinon du dépôt. SKILL-200 la supersède pour les écrans de
référence : un bandeau d’une ligne se pose en tête du paragraphe D3, nommant
SKILL-200, sans réécrire D3 — geste conventionnel de `commands/mature.md`,
§ Étape 5, d’où son absence du § Portée.

## Portée

Fichiers mis en écriture, et eux seuls :

1. **`commands/refonte-ecran.md`** — § Question d’entrée seulement : la puce
   « écrans de référence » et le paragraphe « Propose des valeurs », selon les
   régimes 1 à 4 de § Correction attendue. Aucune autre section. Ce fichier n’a
   pas de plafond de taille (constat :
   `git -C "$HOME/.claude" grep -n "refonte-ecran" -- __tests__/skill-size-ceiling-coherence.test.js`
   ne nomme que `steps/refonte-ecran-gabarits.md`).
2. **`__tests__/refonte-ecran-coherence.test.js`** — un `describe` neuf
   (§ Tests). Le fichier existe et porte le sujet ; aucun fichier de test neuf.

Hors portée, chacun constaté :

- **`steps/refonte-ecran-gabarits.md`** — inchangé. Le gabarit 5 (« Bascule
  d’écran : un contrôle par écran de référence ») et le trou
  `<ECRANS_REFERENCE>` lisent la liste **retenue** : la corriger à la source
  suffit. Le fichier est de plus sous `PLAFOND_STEPS` à marge nulle (constat :
  `grep -n "const PLAFOND_STEPS" __tests__/skill-size-ceiling-coherence.test.js`) :
  y écrire forcerait un rehaussement que ce ticket ne prescrit pas.
- **`tools/refonte-ecran/captures.mjs`** — inchangé : il lit le champ `ecrans`
  de `config.json`, que la phase 0 écrit déjà d’après `parametres.md`.
- **Phases 0 à 5** — inchangées. Le défaut est en amont de la phase 0 ; aucune
  phase n’ajoute de contrôle de liste.

Non-régression du fichier de test (contrôle : `grep -n "it('" __tests__/refonte-ecran-coherence.test.js`) :

- **reste vert sans retouche** : le cas 14 (la question d’entrée porte
  `écrans de référence` et `parametres.md`, et précède la phase 0) — le geste
  garde ces deux locutions et ne déplace pas la section ;
- **reste vert sous condition** : le cas 12 (aucun nom propre du projet
  d’origine) — l’exemple ajouté ne contient ni `D:/`, ni `Beorn`, ni
  `deck-review`, ni concurrent hors ligne d’exemple ; et le cas 10 (chaque
  chemin `steps/` ou `tools/` cité existe) — le geste ne cite aucun nouveau
  chemin `steps/` ni `tools/` ;
- **tous les autres cas** gardent des sections que le geste ne touche pas.

Porteurs futurs (contrôle 1, `git -C "$HOME/.claude" grep -ln "refonte-ecran" -- specs`) :
`specs/skill-199.md` (`shipped`), cette spec et la vue générée
`specs/backlog.md` — aucun ticket `todo`/`wip`.

## Tests

Dans `__tests__/refonte-ecran-coherence.test.js`, un `describe` neuf
« SKILL-200 — les écrans de référence viennent de la règle du site », sur le
texte aplati de `section(/^## Question d’entrée\b/)`, au style du fichier : une
locution par clause, et en commentaire la mutation qui fait rougir le cas. Les
cas se numérotent à la suite du dernier cas du fichier, constaté au codage
(28 à la maturation).

| Cas | Ce qu’il garde | Mutation-témoin (rougit CE cas seul) |
|---|---|---|
| A | régime 1 : la liste est celle de la règle du site, entière, et la question cite le fichier et la section d’où elle vient | retirer la phrase du régime 1 |
| B | régime 2 : une revue précédente ne fournit pas les écrans quand la règle en déclare, et l’écart se nomme | retirer la phrase du régime 2 |
| C | régime 3 : sans règle du site qui en déclare, le repli s’applique et la question le dit | retirer la phrase du régime 3 |
| D | régime 4 : `parametres.md` porte la source de la liste et chaque écran de la règle retiré, avec sa raison | retirer la phrase du régime 4 |

Chaque cas cherche une locution **propre à son régime** : une mutation qui
retire un régime ne doit rougir que son cas, sans quoi la mutation-témoin ne
prouve rien. Les quatre cas sont **rouges** avant la retouche du skill (les
locutions n’y existent pas).

## Vérification

Dans le worktree de `claude-config` (`<home>/claude-config-wt/<nom>`, hors de
l’arborescence du dépôt) : `npm install` d’abord — préalable explicite du
`CLAUDE.md` global, `node_modules/` y est gitignoré.

1. Avant la retouche du skill : `npx vitest run refonte-ecran-coherence` — les
   cas A à D sont rouges, les autres verts.
2. Après : la même commande, tout vert.
3. Les quatre mutations-témoins **rejouées**, une à la fois : chacune ne rougit
   que son cas ; restaurer par `Edit`, jamais par `git checkout` (il effacerait
   la retouche non commitée).
4. `npm test` complet, sans pipe sur la commande.
5. Lecture : le bandeau de supersession est en tête du paragraphe D3 de
   `specs/skill-199.md`, et D3 n’est pas réécrit.
6. À constater hors cycle, à la prochaine invocation de `/refonte-ecran` sur
   whereismycard : la question d’entrée propose les huit écrans de
   `.claude/rules/site.md`, § Paliers, et cite cette source.

## Escalades (D10)

### E1 (finding 1) — le régime 4 écrit l'écran retiré dans un fichier qu'aucun relecteur ne lit
→ Traitée par SKILL-202 (2026-10-30).

- **Finding** : n° 1 du registre de revue du 2026-10-30, type E1, sévérité
  bloquant.
- **Ce que la gate a trouvé** : § Correction attendue, régime 4, prescrit
  qu'« un écran de la règle retiré à la réponse est écrit dans `parametres.md`
  avec la raison donnée […] : les relecteurs 3 et 4, qui lisent la règle, ne le
  découvrent plus en phase 4 ». L'implémentation le reprend telle quelle
  (`commands/refonte-ecran.md`, § Question d'entrée, régime 4). Or SKILL-201,
  livrée le 2026-10-29, a sorti `parametres.md` du dossier des relecteurs : il
  s'écrit dans `<DOSSIER_ORCHESTRATION>`, et `<DOSSIER_REVUE>` « ne porte que ce
  qu'un relecteur lit » (`commands/refonte-ecran.md`, § Les relecteurs). Les
  rôles 3 et 4 ne lisent que le brief (gabarit 1, `<ECRANS_REFERENCE>`) et
  `regles-et-choix.md`. Conséquence : avec un écran de la règle retiré à la
  réponse, le relecteur 3 voit huit paliers dans la règle et sept écrans dans le
  brief, sans la raison du retrait, et signale l'écran manquant. C'est
  exactement ce que le régime 4 prétend empêcher.
- **Pourquoi l'implémenteur ne pouvait pas le corriger** : la correction change
  le fichier que la spec prescrit, donc le *quoi*. Pour que les rôles 3 et 4
  lisent la raison du retrait, il faut de plus écrire dans le brief
  (`steps/refonte-ecran-gabarits.md`, gabarit 1) ou dans `regles-et-choix.md`
  (phase 1). Les deux sont hors du § Portée, qui exclut nommément
  `steps/refonte-ecran-gabarits.md`, à marge nulle sous `PLAFOND_STEPS`.
- **Issues possibles, non tranchées** :
  - écrire aussi le retrait, avec sa raison, dans `regles-et-choix.md` au moment
    où la phase 1 l'écrit : seul `commands/refonte-ecran.md` change, et la
    portée s'élargit à la phase 1 ;
  - le porter dans le brief (gabarit 1, à côté de `<ECRANS_REFERENCE>`) : il est
    lu par tous les rôles, mais cela touche `steps/` et impose de rehausser
    `PLAFOND_STEPS` ;
  - abandonner la promesse : `parametres.md` garde le retrait pour la trace,
    et la clause ne dit plus que les relecteurs ne le découvriront pas.
- **Diagnostic de méthode** : clause fausse de la spec, vraie à sa maturation
  (2026-10-26) et rendue fausse par un ticket livré ensuite. Contrôle **1**
  (« Grep le nom », volet porteurs futurs), manqué à la maturation de
  SKILL-201 : cette spec y était nommée comme porteur futur `todo`, et la
  clause du régime 4 citant `parametres.md` y a été jugée compatible sans que
  l'effet de son déménagement sur le régime 4 soit déroulé.
- **Arbitrage (2026-10-30, utilisateur)** : option 1. La phase 1 écrit aussi
  chaque écran de la règle retiré à la réponse, avec sa raison, dans
  `regles-et-choix.md`, que les rôles 3 et 4 lisent. Le travail est porté par
  SKILL-202.
