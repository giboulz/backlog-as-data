---
id: SKILL-92
title: SKILL-80 E1 : le tableau de D5 nomme la mauvaise section de skill-76
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: low
  review: light
  matured: 2026-08-28
---

# SKILL-92

> Ouvert le 2026-08-28 pour porter l'arbitrage de l'escalade **E1 (déclaration
> première passe) de [[SKILL-80]]** (`specs/skill-80.md` § Escalades). L'arbitrage
> est **rendu** — voir § Correction attendue.

## Symptôme

Le § D5 de `specs/skill-80.md` annonce « **trois sites mesurés** » de
`specs/skill-76.md` à bandeauter, dans un tableau. Sa troisième ligne dit :

> | **§ Vérification**, points 3 / 4 / 5 | l'ordre prédicat-avant-plage, « les deux
> régimes sont écrits », et la non-régression de `log --oneline "<SHA_IMPL>..HEAD"` |

**Les deux moitiés de cette ligne désignent des sections différentes.** Mesuré sur le
fichier livré :

- `specs/skill-76.md` § **Vérification** points 3/4/5 = (3) rejouer les constats au
  banc d'essai, (4) re-mesurer `PLAFOND_SKILL`, (5) le diff ne sort pas du § Portée.
  **Aucun** des trois ne parle des deux régimes ni de la plage.
- `specs/skill-76.md` § **Tests** points 3/4/5 = « **Ordre** — le prédicat est
  ANTÉRIEUR à l'exploitation de la plage », « Les deux régimes sont écrits, chacun
  avec sa conduite », « **Non-régression** — … la commande
  `log --oneline "<SHA_IMPL>..HEAD"` ». **Mot pour mot** la colonne de droite.

Le grep de re-mesure que D5 rend lui-même obligatoire pointe la **ligne 178**, qui est
dans le § **Tests** : l'instrument prescrit par la clause contredit le nom que la
clause donne au site.

L'implémenteur de SKILL-80 a tranché au plus conservatif — bandeau au § Tests, aucun
au § Vérification — et l'a **déclaré** au lieu de choisir en silence (case « spec
contradictoire » ouverte par [[SKILL-90]], première mise en œuvre réelle).

## Cause racine

Erreur de **maturation**, pas d'exécution : le rédacteur du § D5 a lu les bons
contenus dans `specs/skill-76.md` et les a rattachés au mauvais titre de section, sans
confronter le nom qu'il écrivait à la sortie du grep qu'il prescrivait dans la même
décision. C'est le contrôle 4 de [[SKILL-91]] (« relire ses propres clauses les unes
contre les autres »), appliqué à l'intérieur d'une seule clause.

## Correction attendue

**Arbitrage rendu par l'utilisateur le 2026-08-28 : issue 2 de l'escalade — amender
le tableau de D5 par un bandeau, dans `specs/skill-80.md`.**

### La couverture de `specs/skill-76.md` est complète — ⛔ ne pas y toucher

Mesuré le 2026-08-28 sur le livré : `specs/skill-76.md` porte **quatre** bandeaux
`⚠️ **Amendée par [[SKILL-80]] (2026-08-28)**` — lignes 94 (§ C2), 124 (§ C3), 162
(§ Portée) et 195 (§ Tests). Le § Vérification n'en porte **aucun**, et n'en a pas
besoin : ses points 3/4/5 ne prescrivent pas la construction retirée, et son point 3
énonce des constats sur la sémantique de `git` (`A..HEAD` après un amend,
`merge-base --is-ancestor`) qui **restent vrais** — c'est même la raison pour laquelle
D2 de SKILL-80 conserve le prédicat.

⛔ **Ce ticket ne touche pas `specs/skill-76.md`.** L'issue 1 de l'escalade (y
bandeauter aussi le § Vérification) est **écartée** : elle poserait un avis
d'amendement sur un texte qui n'est pas devenu faux, et rendrait vraie une phrase
fausse en dégradant le fichier sain. Le défaut est dans `skill-80.md`.

### Le geste : un bandeau, adjacent au tableau

`specs/skill-80.md` est une spec **livrée** (`shipped` depuis le 2026-08-28) : la
doctrine du dépôt (`specs/skill-57.md` § D1, reprise par SKILL-72 et SKILL-81) en
interdit la réécriture. Le geste est donc d'**amender**, pas de corriger.

Bandeau posé **adjacent au tableau du § D5**, au point où la ligne fautive est
écrite — jamais en tête de fichier ni en tête de section (exigence de forme n° 1 de
`specs/skill-81.md` § D2). Il doit dire, en propre :

1. que la troisième ligne du tableau nomme « § Vérification » alors que les contenus
   qu'elle décrit sont ceux du § **Tests** ;
2. les sites **réellement** bandeautés dans `specs/skill-76.md` : § C2, § C3,
   § Portée, § Tests ;
3. que le § Vérification n'en reçoit **pas**, délibérément, et pourquoi (§ ci-dessus).

⛔ **Ajout seul.** Le tableau reste **intact, mot pour mot** — le nom fautif reste
visible : c'est la trace de l'erreur de maturation, et l'effacer était l'objection
que l'escalade opposait elle-même à une correction en place.

### L'issue écartée restante

**Ne rien faire** (issue 3) — tenir que la couverture étant complète et la mesure
rejouée, le nom fautif est sans effet. Écartée : elle laisse une **spec livrée
affirmer un fait faux sur l'état d'un autre fichier**, ce qui est exactement la
famille de défauts que [[SKILL-81]] vient de traiter dans le même lot, et qui avait
coûté une escalade E1 à SKILL-77. Le coût réel est identifié : un ticket futur qui
rouvre l'ancrage lira D5 comme le registre des sites traités, ira au § Vérification,
n'y trouvera rien, et conclura soit que SKILL-80 n'a pas fait ce qu'il annonçait, soit
qu'il manque un bandeau — les deux conclusions étant fausses.

## Portée

| Fichier | Geste |
|---|---|
| `specs/skill-80.md` § D5, **adjacent au tableau des sites** | le bandeau ci-dessus. ⛔ Aucune autre retouche du corps, aucune ligne modifiée |
| `specs/skill-80.md` § Escalades | marquer l'escalade traitée **par l'outil**, rien d'autre : `node tools/backlog/backlog.mjs escalations close SKILL-80 --by SKILL-92 --date 2026-08-28` |

**Mesures d'effet de bord, jouées à la maturation le 2026-08-28** (contrôles 1 et 2
de [[SKILL-91]]) :

- **Aucun fichier hors de `specs/skill-80.md` ne cite la liste de sites de son D5.**
  Grep `D5\b` sur `specs/`, `__tests__/`, `commands/`, `prompts/` : les autres
  occurrences sont des décisions `D5` d'autres tickets, sans rapport.
- **Aucun test ne lit `specs/skill-80.md` comme donnée.** Les occurrences dans
  `dispositions-control-coherence.test.js`, `skill-size-ceiling-coherence.test.js` et
  `amended-phrase-bandeau-coherence.test.js` sont toutes des **citations en
  commentaire**. Le test de SKILL-81 est borné en dur à `specs/skill-53.md` et
  `specs/skill-56.md` : ajouter un bandeau à `skill-80.md` ne l'atteint pas. À
  reconfirmer par `npm test`, pas à présumer.

### Hors-scope

- **`specs/skill-76.md`** — ⛔ n'y toucher sous aucun prétexte (issue 1 écartée).
- **Réécrire le tableau de D5**, ou l'une de ses lignes.
- **Toute mécanisation** d'un contrôle croisé « une spec dit vrai sur une autre
  spec » — voir § Tests.
- `commands/sdd-run-ticket.md`, `prompts/*.md`, et les trois plafonds de
  `__tests__/skill-size-ceiling-coherence.test.js` : **inchangés**, aucun n'est touché
  par ce ticket.

## Tests

**Arbitrage : aucun test n'est ajouté.** Le motif est écrit ici parce qu'un « pas de
test » se justifie, il ne se constate pas.

Le critère du dépôt est qu'un test vaut quand il existe une **édition future
plausible** qui casserait l'invariant. Ici, les deux fichiers concernés sont des
**comptes rendus datés et livrés**, que la doctrine gèle : il n'y a pas de chemin de
régression à garder.

Les deux formes envisagées, et pourquoi aucune ne tient :

1. **Asserter le texte du bandeau** — récitation d'une chaîne écrite dans le même
   commit, qui ne verrouille rien (findings 3 et 4 de la revue de SKILL-64).
2. **Un contrôle croisé « chaque site nommé dans le tableau de D5 porte un bandeau
   dans `skill-76.md` »** — c'est le test qui aurait attrapé l'erreur d'origine, et il
   est réellement mécanisable. Mais **il rougirait sur le livré de ce ticket** : le
   tableau continue, à dessein, de nommer « § Vérification », qui n'a pas de bandeau.
   Le rendre vert exigerait soit de réécrire le tableau (⛔ du § Correction attendue),
   soit de coder l'exemption dans le test — c'est-à-dire d'y recopier la décision
   qu'on vient d'écrire à côté.

⚠️ **Ce que ce ticket ne fait pas, et à qui ça revient** : l'idée généralisable —
*un contrôle croisé qui vérifie qu'une spec dit vrai sur une autre spec* — est
réelle, et c'est celle qui aurait attrapé le défaut **à l'écriture**. Elle relève de
la méthode de maturation, donc de [[SKILL-91]], pas d'un ticket d'un bandeau. Ne pas
l'amorcer ici.

## Vérification

1. **Le diff de `specs/skill-80.md` ne contient que des lignes AJOUTÉES**, plus le
   marqueur posé par l'outil. Une seule ligne modifiée = le tableau a été réécrit,
   c'est le ⛔ du ticket. Contrôle : `git diff --stat` puis lecture du diff complet.
2. **Le chemin de lecture est rejoué, comme le ferait un lecteur** : ouvrir
   `specs/skill-80.md` § D5 → lire le bandeau → aller vérifier dans
   `specs/skill-76.md` que les quatre sites annoncés portent bien leur bandeau (§ C2,
   § C3, § Portée, § Tests) et que le § Vérification n'en porte pas. **Rendu en une
   ligne dans le message de commit**, pas seulement coché.
3. **`specs/skill-76.md` est intact** : `git diff --name-only` ne doit pas le faire
   apparaître.
4. **La suite entière est verte** (`npm test`) — en particulier
   `amended-phrase-bandeau-coherence.test.js`, `escalation-tag-position-coherence.test.js`
   et `dispositions-control-coherence.test.js`, qui vivent à côté du sujet.
5. `node tools/backlog/backlog.mjs escalations` : l'escalade de SKILL-80 n'est plus
   listée parmi les ouvertes.
6. **Le commit est scopé** au seul `specs/skill-80.md` — `--only`, checkout vivant :
   ni `stash` ni `clean`.
