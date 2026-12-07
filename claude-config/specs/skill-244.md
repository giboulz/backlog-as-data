---
id: SKILL-244
title: revues d'écran : fiabilité des constats (appui, vérification, gravité définie)
type: ticket
status: shipped
priority: should
blockedBy: SKILL-242, SKILL-243
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-11-20
---

# SKILL-244

## Problème

Les relecteurs de `/refonte-ecran` et des fondations de `/axes-site` sont des
agents. Ce qu'ils rendent arrive dans la synthèse sans contrôle ni pondération.

- Chaque retour cite une preuve (une capture ou une URL), mais personne ne vérifie
  que la preuve montre ce que le constat affirme. En phase 1, l'utilisateur lit la
  synthèse et enchaîne sur les principes : un constat faux peut fonder un principe.
- L'échelle `bloquant | important | mineur` n'est définie nulle part (gabarit 1
  des deux fichiers de gabarits) : chaque relecteur a la sienne.
- La synthèse garde la gravité maximale : un seul relecteur fixe le niveau du
  groupe.
- Une mesure, une pratique sourcée et l'avis d'un agent ont le même statut.

Ce que la recherche en dit : une étude trouve que GPT-4o ne retrouve que 21 % des
problèmes vus par des experts, avec des faux positifs par hallucination (Guerino
et al., INTERACT 2025), une autre le trouve meilleur que cinq experts (Zhong et
al., arXiv 2507.02306) ; la gravité attribuée est jugée peu fiable (Platt et al.,
arXiv 2512.04262). Les résultats divergent, ce qui interdit de tenir un constat
d'agent pour acquis.

Arbitré avec l'utilisateur le 2026-11-19 (revue des deux skills, points 2 et 3),
pour les deux skills :

1. Une colonne « Appui » dans la synthèse, à côté de « Qui » : mesure, source,
   usage, avis seul.
2. La vérification des constats avant la synthèse : pour chaque retour `bloquant`
   ou `important`, l'orchestrateur ouvre la preuve citée et répond à une question
   de fait — la capture montre-t-elle ce que le constat dit ? Un constat non
   retrouvé est écarté et listé en fin de synthèse, sous « Non retrouvés », jamais
   supprimé en silence.
3. L'échelle définie dans le brief, en termes de tâche et sans nommer la tâche :
   `bloquant` empêche de faire ce pour quoi on vient sur l'écran, `important` le
   rend nettement plus difficile, `mineur` le reste.
4. La répartition à la place de la gravité maximale (« bloquant ×1, mineur ×2 »),
   plus la gravité que l'orchestrateur recale sur la fiche d'objectif de
   SKILL-243, en disant quand elle s'écarte de celle des relecteurs.
5. Le 🔎 d'office : un défaut de conception `bloquant` ou `important` dont l'appui
   est « avis seul » prend 🔎, quel que soit le nombre de relecteurs qui le
   soulèvent. Un défaut de maquette, non.

Réserves connues, acceptées : la vérification coûte une lecture de capture par
retour grave ; le vérificateur est le même modèle que les relecteurs ; la règle 5
pose plus de 🔎.

À trancher à la maturation : comment la règle 5 s'applique aux fondations, qui ne
distinguent pas défaut de maquette et défaut de conception.

Écartée au même arbitrage, à ne pas rouvrir ici : la variante de la règle 5 qui
ne se déclenche que lorsqu'un seul relecteur soulève le point.

## Décision

**Dépend de** : SKILL-242 (le fichier commun `steps/revue-commun.md`) et SKILL-243
(la fiche d'objectif, sur laquelle la gravité se recale, et les données d'usage,
qui donnent l'appui « usage »).

**D1 — Une section commune, citée aux étapes de synthèse.** `steps/revue-commun.md`
gagne `## La fiabilité des constats`, domicile des quatre gestes ci-dessous.
`/refonte-ecran` la cite en § Phase 1 et § Phase 4 (avant d'écrire chaque
synthèse) ; les fondations de `/axes-site`, en § Fondations — phase 1.

**D2 — L'échelle de gravité, définie dans le brief.** Le champ « Gravité » du
format de rendu (gabarit 1 des **deux** fichiers de gabarits) porte sa définition,
en termes de tâche et sans la nommer, en mots qui valent pour un écran comme pour
un site : `bloquant` empêche de faire ce pour quoi on est venu ; `important` le
rend nettement plus difficile ; `mineur` : le reste. Le texte est identique dans
les deux fichiers (le test 35 de `axes-site-coherence` garde déjà l'identité des
six champs).

**D3 — La preuve, puis sa vérification avant la synthèse.** Le champ « Preuve »
du format de rendu (gabarit 1 des deux fichiers, texte identique) devient :
« capture (chemin relatif à `<DOSSIER_REVUE>`, la tienne ou une du jeu commun) qui
montre ce que tu constates ; plus une source (URL) quand le constat invoque une
pratique ». Pour chaque retour `bloquant` ou `important` — gravité du relecteur,
**ou** retour d'un groupe que l'orchestrateur recale en `bloquant` ou `important`
(D5) —, l'orchestrateur ouvre la **capture** citée (outil `Read` sur l'image) et
répond à une question de fait : la capture montre-t-elle ce que le constat dit ?
La source, elle, ne se vérifie pas contre l'écran : elle soutient la pratique
invoquée, et ne sert qu'à poser l'appui « source » (D4). Trois issues :
**retrouvé** → le retour entre dans la synthèse ; **non retrouvé** (la capture ne
le montre pas, aucune capture n'est citée, ou le chemin cité ne s'ouvre pas) → le
retour est écarté et listé en fin de synthèse, sous **« Non retrouvés »**, avec le
relecteur, le titre, la preuve et ce qu'elle montre (ou le motif) — jamais
supprimé en silence. Les retours `mineur` d'un groupe resté `mineur` ne sont pas
vérifiés. Un retour non retrouvé ne compte ni dans « Qui » ni dans la répartition
de son groupe.

**D4 — Une colonne « Appui ».** À côté de « Qui », la synthèse porte l'appui du
groupe, une ou plusieurs valeurs parmi quatre, la plus forte d'abord :
**mesure** (un chiffre de `mesures.json`, ou une mesure qu'un relecteur donne avec
sa méthode) ; **source** (une étude, un guide ou une référence du domaine, citée par
URL dans le champ « Preuve ») ; **usage** (un fait d'usage de la fiche — SKILL-243,
« ce qu'elle dit » de chaque source — corrobore le groupe ; posé par
l'orchestrateur seul, qui seul le détient) ; **avis seul** (aucune des trois). Un
groupe qui réunit plusieurs retours — par problème en phase 4, **par thème** en
phase 1 et dans les fondations — porte la **réunion** des appuis de ses retours
retrouvés.

**D5 — La répartition remplace la gravité maximale, et l'orchestrateur recale.**
La colonne « Gravité max » du gabarit 3 devient **« Gravité (répartition) »**
(« bloquant ×1, mineur ×2 », retours retrouvés seulement) et une colonne **« Gravité
retenue »**, que l'orchestrateur pose en relisant le groupe contre la fiche
d'objectif — la tâche principale de l'écran (`/refonte-ecran`) ou les tâches clés
du site (fondations), avec l'échelle de D2. Quand la gravité retenue diffère de la
plus haute gravité des relecteurs, la cellule le dit (« ⚠️ écart : <raison en une
phrase> »). C'est la gravité retenue qui ordonne les groupes.

**D6 — Le 🔎 d'office.** Un groupe dont la **gravité retenue** est `bloquant` ou
`important` et dont l'appui est **avis seul** prend 🔎 (« à constater avant de
s'en servir »), quel que soit le nombre de relecteurs qui le soulèvent. Pour un
groupe qui en réunit plusieurs (D4), la règle vaut quand **tous** ses retours
`bloquant` ou `important` retrouvés sont « avis seul ». Le 🔎 s'écrit dans la
cellule « Appui » (« avis seul 🔎 ») : la synthèse n'a pas d'autre marqueur. Il a
le **même sens** que le 🔎 du registre (gabarit 4, « à constater ») : un groupe
🔎 qui aboutit à une décision en phase 4 y entre en 🔎, jamais en ✅, tant qu'il
n'est pas constaté. Un **défaut
de maquette** (phase 4 de `/refonte-ecran`), non : il se corrige, il ne fonde rien.
Application par étape :
- **Phase 4 de `/refonte-ecran`** : sur les défauts de conception seulement (la
  distinction de la phase 4 existe déjà).
- **Phase 1 de `/refonte-ecran`, et phase 1 des fondations** (point « à trancher »
  du Problème) : il n'y a pas de maquette — on relit l'existant —, donc pas de
  défaut de maquette : la règle s'applique à **tout** groupe qui la remplit. Le 🔎
  y est porté dans la synthèse, et un principe (phase 2 de `/refonte-ecran`) ou un
  axe (phase 2 des fondations) qui ne s'appuie que sur des groupes 🔎 le dit en le
  proposant : « fondé sur un avis seul, à constater ». Rien n'est retiré :
  l'utilisateur tranche en le sachant.

## Portée

Dépôt : `claude-config` (`$HOME/.claude`). Ce ticket s'applique **sur** l'état
livré par SKILL-242 et SKILL-243.

1. **`steps/revue-commun.md`** : nouvelle section `## La fiabilité des constats`,
   en dernière position, portant D3 à D6 (l'échelle de D2 y est rappelée par
   renvoi au champ « Gravité » du brief, sans recopie).
2. **`steps/refonte-ecran-gabarits.md`** :
   1. Gabarit 1 : la ligne `- Gravité : bloquant | important | mineur` porte la
      définition de D2, et la ligne `- Preuve : …` le texte de D3, chacune sur sa
      ligne de champ, au texte identique à celui de `steps/axes-site-gabarits.md`.
   2. Gabarit 3 : la phrase d'ouverture « note qui le soulève et la gravité
      maximale » devient « note qui le soulève, l'appui, la répartition des
      gravités et la gravité retenue, après la vérification de
      `steps/revue-commun.md`, § La fiabilité des constats » ; le tableau devient
      `| # | Groupe | Qui | Appui | Gravité (répartition) | Gravité retenue |`,
      la ligne exemple en conséquence ; la ligne « À protéger » garde « — » dans les
      colonnes de gravité ; une section **« Non retrouvés »**, après le tableau et
      après la section de SKILL-243, avec son format (relecteur, titre, preuve, ce
      qu'elle montre).
3. **`steps/axes-site-gabarits.md`**, gabarit 1 : mêmes lignes « Gravité » et
   « Preuve » que 2.1.
4. **`commands/refonte-ecran.md`** :
   1. § Phase 1 et § Phase 4 : avant d'écrire la synthèse, « vérifie les constats
      (`steps/revue-commun.md`, § La fiabilité des constats) ».
   2. § Phase 4 : la phrase du 🔎 (« Marque 🔎 ce qui doit être constaté avant la
      spec plutôt que présumé ») gagne le 🔎 d'office de D6, sur les défauts de
      conception ; chaque groupe présenté dit son appui et sa gravité retenue.
   3. § Phase 2 : la phrase de D6 sur un principe fondé sur des groupes 🔎.
   4. § Règles strictes : une puce — aucun constat `bloquant` ou `important`
      n'entre dans une synthèse sans que sa preuve ait été ouverte.
5. **`commands/axes-site.md`** : § Fondations — phase 1, la vérification avant
   `synthese.md` ; § Fondations — phase 2, la phrase de D6 sur un axe ; § Fondations
   — mode par défaut, la puce de lecture du gabarit 3 dit que ses colonnes
   d'appui et de gravité, et « Non retrouvés », valent tels quels pour ce mode.
6. **Tests touchés**, constat :
   `grep -nE "Gravité max|gravité maximale|bloquant \| important \| mineur|Preuve :" __tests__/*.js commands/*.md steps/*.md`.
   Le rendu au 2026-11-20 : les deux gabarits 1 et 3 et `axes-site-coherence`
   cas 35 (identité des six champs, qui compare la ligne entière : elle reste
   verte si les deux lignes changent à l'identique). Toute autre assertion que le
   grep rend au codage est mise à jour avec sa mutation rejouée.
7. **`PLAFOND_STEPS`** rehaussé au poids mesuré après rédaction définitive, marge
   nulle, commentaire au format des précédents.
8. **Pas de bandeau de supersession** : aucune clause de § Décision d'une spec
   livrée ne fixe la gravité maximale (constat : `grep -niE "gravit" specs/skill-199.md`
   ne rend rien au 2026-11-20 ; la règle vit dans le seul gabarit 3). Si le grep
   élargi `grep -nliE "gravité max" specs/skill-*.md` rend une clause de § Décision
   au codage, elle reçoit un bandeau d'une ligne nommant SKILL-244.

## Hors-scope

- La variante du 🔎 qui ne se déclenche que lorsqu'un seul relecteur soulève le
  point (écartée le 2026-11-19).
- Un vérificateur distinct de l'orchestrateur (autre modèle, agent vierge) : la
  réserve « même modèle que les relecteurs » est acceptée.
- Vérifier les retours `mineur`.
- Rejouer une mesure pour vérifier un constat chiffré : la vérification lit la
  preuve citée, elle ne remesure pas.

## Tests

Dans `__tests__/revue-commun-coherence.test.js` :

- **V1** — `## La fiabilité des constats` existe et nomme les trois issues de D3 et
  « Non retrouvés » ; elle dit « jamais supprimé en silence ». *Mutation : retirer
  « Non retrouvés » → rouge.*
- **V2** — les quatre valeurs d'appui, dans l'ordre mesure, source, usage, avis
  seul. *Mutation : retirer « usage » → rouge.*
- **V3** — le 🔎 d'office : « avis seul », « quel que soit le nombre de
  relecteurs », l'exception du défaut de maquette, et l'application aux phases 1.
  *Mutation : retirer l'exception du défaut de maquette → rouge.*
- **V4** — l'écart de gravité se dit (« ⚠️ écart »). *Mutation : retirer → rouge.*
- **V5** — un retour non retrouvé ne compte ni dans « Qui » ni dans la
  répartition ; la gravité retenue ordonne les groupes ; un retour d'un groupe
  recalé en `bloquant` ou `important` est vérifié. *Mutation : retirer l'une des
  trois phrases → rouge.*
- **V6** — la réunion des appuis pour un groupe de plusieurs retours, et le 🔎
  quand **tous** ses retours graves sont « avis seul ». *Mutation : remplacer
  « tous » par « un » → rouge.*

Dans `__tests__/refonte-ecran-coherence.test.js`, un `describe('SKILL-244 …')` :

- **G1** — gabarit 1 : la ligne « Gravité » porte les trois définitions de D2.
  *Mutation : retirer celle de `important` → rouge.*
- **G1b** — gabarit 1 : la ligne « Preuve » porte « chemin relatif à
  `<DOSSIER_REVUE>` » et la source « quand le constat invoque une pratique ».
  *Mutation : retirer le chemin relatif → rouge.*
- **G2** — gabarit 3 : l'en-tête du tableau porte « Appui », « Gravité
  (répartition) » et « Gravité retenue », et **ne contient plus** « Gravité max » ;
  la section « Non retrouvés » existe. *Mutation : remettre « Gravité max » →
  rouge.*
- **G5** — § Règles strictes : la puce « aucun constat `bloquant` ou `important`
  n'entre dans une synthèse sans que sa preuve ait été ouverte ». *Mutation :
  retirer → rouge.*
- **G3** — § Phase 1 et § Phase 4 citent `§ La fiabilité des constats`.
  *Mutation : retirer la citation de la phase 1 → rouge.*
- **G4** — § Phase 4 : le 🔎 d'office sur les défauts de conception ; § Phase 2 :
  « fondé sur un avis seul ». *Mutation : retirer la phrase de la phase 2 → rouge.*

Dans `__tests__/axes-site-coherence.test.js`, un `describe('SKILL-244 …')` :

- **A1** — la ligne « Gravité » du gabarit 1 est identique à celle de
  `steps/refonte-ecran-gabarits.md` (comparaison de ligne). *Mutation : changer un
  mot dans l'une → rouge* (ce que le cas 35 garde déjà pour le champ ; A1 garde la
  définition si elle passe sur une ligne à part).
- **A1b** — même comparaison pour la ligne « Preuve ». *Mutation : changer un mot
  dans l'une → rouge.*
- **A2** — § Fondations — phase 1 cite `§ La fiabilité des constats` ; § Fondations
  — phase 2 porte « fondé sur un avis seul ». *Mutation : retirer l'une → rouge.*
- **A3** — § Fondations — mode par défaut : la puce de lecture du gabarit 3 dit
  que les colonnes d'appui et de gravité, et « Non retrouvés », valent pour ce mode.
  *Mutation : retirer → rouge.*

## Vérification

Depuis le worktree du ticket (après `npm install`) :

```bash
npx vitest run revue-commun-coherence refonte-ecran-coherence axes-site-coherence skill-size-ceiling
npm test
```

Les deux en code 0. Puis
`grep -c "Gravité max" steps/refonte-ecran-gabarits.md` rend `0` (et sort en code
1, attendu pour un compte nul).

## Challenge

Dosage cas 1 (un challenger, lentilles archi + sceptique combinées), 2026-11-20.
L'item « À trancher » du lot sur l'usage (SKILL-243, option a, **tranchée par
l'utilisateur**) fonde l'appui « usage » de D4, maintenu. Les autres issues sont des
**précos non contestées**.

1. *Portée 8 — constat faux, aucune clause de SKILL-199 sur la gravité.*
   **Révisée** : pas de bandeau, grep rejoué et cité.
2. *D3/D5 — un groupe recalé en `important` échappe à la vérification.*
   **Révisée** : ses retours sont vérifiés aussi.
3. *D3 — une preuve « source » ne se vérifie pas contre l'écran.* **Révisée** : la
   preuve est une capture ; la source ne pose que l'appui.
4. *D3 — un nom de capture nu ne s'ouvre pas.* **Révisée** : chemin relatif à
   `<DOSSIER_REVUE>` exigé par le format de rendu.
5. *D6 — où écrire le 🔎 en synthèse, et collision de sens avec le registre.*
   **Révisée** : cellule « Appui », même sens que le 🔎 du registre.
6. *D4/D5 — synthèses par thème sans règle d'agrégation ; « mesure du rôle 3 ».*
   **Révisée** : réunion des appuis, 🔎 si tous les retours graves sont avis seul,
   « mesure d'un relecteur ».
7. *D2 — « l'écran » dans le brief des fondations.* **Révisée** : « ce pour quoi
   on est venu ».
8. *Tests — clauses sans garde.* **Révisée** : V5, V6, G5, A3, et G1b/A1b pour la
   preuve.
9. *Tests G2 ambigu.* **Révisée** : « ne contient plus ».
10. *Vérification — `grep -c` à zéro sort en code 1.* **Révisée** : dit
    explicitement.
