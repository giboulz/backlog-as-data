---
id: SKILL-219
title: /axes-site --relire : un geste « enrichir » pour ajouter du texte acté à un principe existant
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-11-01
---

# SKILL-219

## Problème

Constaté le 2026-11-01 sur whereismycard. Une passe `/axes-site` (fondations) en
régime « complète » a acté quatre axes dont la destination est un **principe
existant à enrichir** plutôt qu'un principe neuf — choix de l'utilisateur, pour ne
pas brûler un numéro qui deviendrait aussitôt pierre tombale :

- P1 (`site.md`) : le cadre de page calqué sur la page de deck, en-tête compris ;
- P10 : « un mot, un sens », et un lexique de référence ;
- P11 : signes « ≥ » / « ≈ », couverture, seuil de 50 % d'inconnu, une source par chiffre ;
- § Système visuel : trois voix (titre, texte, étiquette mono courte).

Les fondations ne réécrivent rien (§ Fondations — les régimes) et renvoient ces
enrichissements à `--relire`. Or `--relire` ne connaît que six mouvements
(monter, descendre, scinder, fusionner, citer, retirer — § Les mouvements), et son
relecteur reçoit la consigne « ne propose aucun texte neuf ». **Aucun geste ne
porte un texte acté ailleurs vers un principe existant** : la passe du
2026-11-01 a dû les traiter hors des six mouvements, à la main, signalés comme
tels au registre (`design-preview/revues/regles-2026-11-01/mouvements.md` de
whereismycard).

Constat : `grep -n "monter|descendre|scinder|fusionner|citer|retirer" commands/axes-site.md`
(la table § Les mouvements ne porte que ces six) ; le registre des fondations
`design-preview/revues/site-2026-10-30/decisions.md` de whereismycard (les ↪
« enrichir P1 / P10 / P11 / § Système visuel »).

Pistes, à trancher à la maturation : un septième geste « enrichir » réservé à un
texte **déjà acté** ailleurs (registre des fondations ou d'une refonte), jamais
inventé par `--relire` ; ou bien laisser les fondations écrire elles-mêmes ces
enrichissements actés, en dérogation explicite au régime « complète ».

## Décision

Constats de maturation (2026-11-01), chacun avec son moyen :

- Le registre des fondations existe, mais **pas sur `main`** de whereismycard : il
  vit sur la branche `claude/axe-site-regles-fondations-cb147d` (commit `361abaaf6`,
  `git -C D:/whereismycard branch --contains 361abaaf6`). Ses quatre renvois
  s'écrivent `- ↪ enrichir P10 ; …`, `- ↪ enrichir P1 (…)`, `- ↪ enrichir P11 (…)`,
  `- ↪ enrichir le § Système visuel.`, chacun sous une puce `- ✅ contenu acté,
  destination **P<n>** …` qui porte le texte acté entre guillemets
  (`grep -n "enrichi" design-preview/revues/site-2026-10-30/decisions.md` dans ce
  worktree).
- Le registre `regles-2026-11-01/mouvements.md` que cite le § Problème est
  **introuvable** : ni dans `D:/whereismycard`, ni dans ses worktrees, ni dans
  l'historique git (`git -C D:/whereismycard log --all --oneline --
  'design-preview/revues/regles-2026-11-01/*'` ne rend rien). Ce ticket n'en
  dépend pas.
- Le marqueur `↪` n'est prescrit **nulle part** dans `claude-config`
  (`grep -n "↪" commands/axes-site.md steps/axes-site-gabarits.md
  steps/refonte-ecran-gabarits.md commands/refonte-ecran.md` ne rend rien) : la
  passe des fondations l'a improvisé. Un mouvement qui le lit doit donc d'abord le
  faire prescrire.

**D1 — Piste retenue : un septième mouvement « enrichir », dans `--relire`.** La
seconde piste est écartée : elle abrogerait la règle stricte « le régime
« complète » ne réécrit rien » (§ Règles strictes, gardée par test), et ferait
écrire dans un principe existant sans l'arbitrage mouvement par mouvement que
`--relire` porte déjà (phase 2). La première garde les fondations intactes et
range le geste là où vivent tous les gestes sur l'existant.

**D2 — Le mouvement.** Signal : un registre du dossier des revues porte un contenu
**acté** (✅) dont la destination est un principe **existant**, marqué
`↪ enrichir P<n>`. Ce qu'il écrit : le texte acté, **tel que le registre le
porte**, ajouté à la fin de la définition du principe (la fin de l'élément de
liste, ou la fin de la section quand la définition est un titre — jusqu'au titre
suivant de niveau égal ou supérieur, comme § Les mouvements le définit déjà). Le
principe **garde son numéro et son titre**, et rien de son texte existant n'est
réécrit. Aucun numéro neuf, donc ni `prochain` ni pierre tombale.

**D3 — Le mouvement est à l'orchestrateur seul.** Son signal vit dans les
registres, que le relecteur vierge ne voit pas (il ne lit qu'une copie des règles,
phase 1) : la consigne du relecteur **reste inchangée**, à six mouvements, avec
« ne propose aucun texte neuf ». C'est l'orchestrateur qui, en phase 2, lit les
registres du dossier des revues validé en phase 0 et en tire les candidats
« enrichir ».

**D4 — Ce qui n'est pas un candidat.** Un `↪ enrichir` sans contenu ✅ au-dessus
(🔎 à constater, ❌ refusé) n'en est pas un : rien n'est acté. Un candidat dont le
texte figure déjà dans le principe (appliqué à la main, ou par une relecture
précédente — constaté en lisant la définition) est écarté et signalé, pas
reproposé. Une destination qui n'est pas un principe numéroté (« le § Système
visuel ») se traite pareil : `P<n>` est remplacé par la section nommée, que
l'utilisateur confirme en phase 2.

**D5 — Les fondations prescrivent le marqueur.** Le registre de la phase 5 des
fondations (`decisions.md`) écrit, pour un axe acté dont la destination est un
principe existant, la ligne `↪ enrichir P<n>` sous son contenu ✅ — la forme que
D2 lit. C'est le relais que § Fondations — les régimes promet (« un mouvement à
faire par `/axes-site --relire` ») sans le nommer aujourd'hui.

**D6 — Hors du geste « enrichir ».** Rapatrier une phrase d'un **autre** principe
(« y rapatrier … de P11 », dans le registre de whereismycard) n'est pas un
enrichissement : c'est un mouvement existant (citer, ou fusionner), proposé à part.

## Portée

1. **`commands/axes-site.md`** :
   - § Les mouvements : « Les six mouvements » devient « Les sept mouvements », et
     le tableau gagne la ligne `enrichir` avec son signal (D2). Sous le tableau, le
     paragraphe « Un principe qui bouge garde son numéro » nomme le cas d'enrichir
     (numéro et titre gardés, aucun numéro neuf). Dans « Les formats », une puce
     dit où le texte acté s'écrit (fin de la définition, D2) et qu'il est recopié
     tel que le registre le porte ;
   - § Phase 2 — Mouvements : les candidats de l'orchestrateur comprennent les
     `↪ enrichir` lus dans les registres du dossier des revues, filtrés par D4 ;
     et la phrase qui dit que le mouvement est à l'orchestrateur seul (D3). Le
     point 2 (« le signal, avec les preuves ») vaut pour enrichir : la preuve est
     la ligne du registre, citée par `fichier:ligne` ;
   - § Phase 3 — Application : enrichir écrit le texte acté à la fin de la
     définition ; le registre des mouvements nomme, pour lui, le registre source ;
   - § Fondations — phase 5 : la puce du registre (`decisions.md`) prescrit
     `↪ enrichir P<n>` sous le contenu ✅ d'un axe dont la destination est un
     principe existant (D5) ;
   - § Fondations — les régimes : la phrase « un conflit … présenté comme un
     mouvement à faire par `/axes-site --relire` » gagne le cas de
     l'enrichissement, renvoyé au mouvement `enrichir` ;
   - § Règles strictes : une puce — `enrichir` n'écrit qu'un texte acté dans un
     registre, jamais un texte rédigé par `--relire`.
   - **Inchangés**, et c'est voulu : la consigne citée du relecteur (§ Phase 1,
     six mouvements, « ne propose aucun texte neuf », D3) ; le tableau
     § Les phases de `--relire` ; la règle stricte « le régime « complète » ne
     réécrit rien ».
2. **`__tests__/axes-site-coherence.test.js`** (fichier existant, nommé d'après
   son sujet) : le test 13 et son `describe` passent de six à sept mouvements ;
   les cas neufs du § Tests y sont ajoutés.
3. **`specs/skill-204.md`** (shipped) : un bandeau de supersession d'une ligne,
   juste avant **D4 — Le mode `--relire`**, nommant SKILL-219 (les mouvements
   passent de six à sept). Le corps de D4 n'est pas réécrit.

## Hors-scope

- `tools/axes-site/regles.mjs` : enrichir ne crée ni ne retire aucun numéro ;
  `inventaire`, `prochain` et `verifier` n'ont rien à voir.
- Les registres de `/refonte-ecran` (gabarit 4 de `steps/refonte-ecran-gabarits.md`) :
  D2 lit tout registre du dossier des revues qui porte le marqueur, mais
  prescrire ce marqueur côté refonte est un autre ticket.
- L'application des quatre enrichissements de whereismycard : c'est une passe
  `/axes-site --relire` sur ce dépôt, pas ce ticket.
- La consigne du relecteur vierge (D3).

## Tests

Dans `__tests__/axes-site-coherence.test.js`, chaque cas avec sa mutation-témoin,
rejouée à l'implémentation :

1. **Sept mouvements** — le test 13 tient pour `monter`, `descendre`, `scinder`,
   `fusionner`, `citer`, `retirer`, `enrichir`, chacun avec un signal de plus de
   10 caractères. Mutation : retirer la ligne `enrichir` du tableau → rouge.
2. **Signal d'enrichir** — la ligne `enrichir` du tableau nomme `↪ enrichir` et un
   contenu acté (✅). Mutation : retirer `↪ enrichir` de la cellule → rouge.
3. **Numéro gardé, texte recopié** — § Les mouvements dit qu'enrichir garde le
   numéro et le titre du principe et recopie le texte tel que le registre le porte.
   Mutation : retirer la phrase → rouge.
4. **À l'orchestrateur seul** — § Phase 2 nomme les `↪ enrichir` lus dans les
   registres du dossier des revues comme candidats de l'orchestrateur. Mutation :
   retirer la phrase → rouge.
5. **Consigne du relecteur inchangée** — le bloc cité de § Phase 1 contient
   toujours « ne propose aucun texte neuf » et **ne contient pas** « enrichir ».
   Mutation : ajouter « enrichir » à la liste du relecteur → rouge.
6. **Filtre D4** — § Phase 2 écarte un `↪ enrichir` sans contenu ✅ et un texte
   déjà présent dans le principe. Mutation : retirer la clause du texte déjà
   présent → rouge.
7. **Marqueur prescrit aux fondations** — § Fondations — phase 5 contient
   `↪ enrichir P<n>`. Mutation : le retirer → rouge.
8. **Règle stricte** — § Règles strictes porte la puce d'enrichir. Mutation : la
   retirer → rouge.

Restent verts sans retouche (constaté à l'implémentation par la suite complète,
pas présumé) : les tests du fichier qui gardent la règle stricte « le régime
« complète » ne réécrit rien », « un mouvement par message », le registre des
mouvements (17), le signal « monter » (51), les formats (T2, T13) — ceux-ci
lisent § Les mouvements, que ce ticket complète : une assertion qui casserait sur
l'ajout est une escalade, pas une retouche silencieuse.

## Vérification

- `npm test` complet dans le worktree de `claude-config`, après `npm install`
  (préalable explicite, `CLAUDE.md` global § Environnement de test) : vert, dont
  `skill-size-ceiling-coherence` et `commands-shape-coherence`.
- `grep -n "enrichir" commands/axes-site.md` montre le tableau, la phase 2, la
  phase 3, la phase 5 des fondations, les régimes et les règles strictes.
- `grep -n "SKILL-219" specs/skill-204.md` montre le bandeau, juste avant **D4**.
