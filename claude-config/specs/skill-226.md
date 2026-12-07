---
id: SKILL-226
title: axes-site --relire : une revue de mouvements lisible, qui rappelle ce que dit chaque règle et montre l'impact
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-11-06
---

# SKILL-226

## Problème

La phase 2 de `/axes-site --relire` est très pénible pour l'utilisateur (dit le 2026-11-06, passe whereismycard du 2026-11-05/06 : une quinzaine de mouvements, un par message).

- **Les numéros de règles ne parlent pas.** L'utilisateur ne connaît pas P45 ou P35 par cœur : chaque message doit rappeler ce que dit la règle, en clair, sans qu'il ouvre un fichier.
- **L'impact est difficile à voir.** Le message montre un avant/après de texte de règle et des renvois `fichier:ligne`, pas ce que ça change pour le site ni pour ses décisions. L'utilisateur répond « ok » sans pouvoir juger, sauf quand un mouvement touche vraiment le produit.
- **Tout pèse pareil.** Un mouvement qui décide du produit (le cadre du site, qui menaçait des colonnes de la page de deck) et une citation sans aucun effet demandent la même attention. Le seul mouvement à vrai enjeu de la passe s'est perdu au milieu.

À traiter à la maturation, avec l'utilisateur. Trace de la passe : `design-preview/revues/regles-2026-11-06/mouvements.md` dans whereismycard.

## Décision

**D1 — Chaque mouvement présenté dit ce que dit la règle, et ce que ça change.** Deux
éléments s’ajoutent à ceux de la phase 2 :

- **chaque numéro cité** (`P<n>`, celui qui bouge comme ceux qu’il cite) porte son sens
  **en clair**, en une phrase tirée de sa définition lue dans la passe, jamais de mémoire,
  pour que l’utilisateur n’ait aucun fichier à ouvrir ;
- **ce que ça change pour le site** et pour ses décisions : les écrans concernés, ce qu’ils
  gagnent ou perdent le droit de faire, une décision déjà prise qu’il menace ; ou, quand
  c’est le cas, « aucun effet sur le site ». Le sens et l’impact précèdent les preuves
  `fichier:ligne`, qui restent exigées.

**D2 — Deux paliers (tranché par l’utilisateur le 2026-11-06, option a).**

- **À enjeu** : l’écriture du mouvement change ce qu’une page, une spec ou une décision déjà
  prise a le droit ou l’obligation de faire. Ces mouvements passent **d’abord**, **un
  mouvement par message**, comme aujourd’hui.
- **Sans effet sur le site** : le texte change de place ou de forme, sans que rien de ce qui
  s’applique ne change (par exemple une copie exacte remplacée par une citation, ou le retrait
  d’un numéro jamais livré). Ils passent **ensuite**, groupés dans **un seul message**.

Le palier se juge sur l’**effet**, pas sur le type de mouvement : une fusion de deux textes
différents est à enjeu, un `citer` dont la copie s’écarte de l’original aussi. **Dans le
doute, le mouvement est à enjeu.**

**D3 — Le message groupé.** Une ligne numérotée par mouvement : le mouvement et ses numéros
avec leur sens en clair, **pourquoi il est sans effet**, la preuve `fichier:ligne`, ce qu’il
écrit et dans quel fichier, et l’avis de l’agent. L’utilisateur peut tout accepter d’un mot,
ou **refuser par numéro**, ou demander qu’une ligne repasse seule, à enjeu. Sa réponse
s’applique à ce message : « ok » y accepte toutes les lignes. Aucun groupe sans mouvement, et
le message n’est pas rendu tant qu’il reste un mouvement à enjeu à trancher.

**D4 — Le registre ne change pas de contenu.** `mouvements.md` porte l’issue de chaque
mouvement, y compris ceux d’un groupe : une ligne par mouvement, jamais une ligne pour le
groupe. C’est ce qui évite de reproposer un refus à la relecture suivante.

**D5 — Supersession partielle.** SKILL-204 (`specs/skill-204.md`, § Décision, le tableau des
phases de `--relire` : « un par message », « mouvement par mouvement ») reste vrai pour les
mouvements à enjeu. Bandeau d’une ligne en tête de sa section (convention de
`commands/mature.md`, § Étape 5).

## Portée

Sites constatés le 2026-11-06, à relire au codage :
`grep -n "un par message\|mouvement par message\|mouvement par mouvement\|mouvement suivant" commands/axes-site.md`.
Toute locution s’écrit avec l’apostrophe typographique du skill (’).

1. **`commands/axes-site.md`, présentation de `--relire`** (l. 14) : « un par message, avec ses
   preuves » devient « ceux à enjeu un par message, ceux sans effet sur le site groupés, avec
   leurs preuves ».
2. **`commands/axes-site.md`, § Les phases de `--relire`**, ligne de la phase 2 : le contenu
   dit « à enjeu d’abord, un par message ; sans effet sur le site ensuite, groupés » ; son
   arrêt devient « mouvement par mouvement pour ceux à enjeu, puis le message groupé ». La
   phrase « le mouvement suivant ne se présente pas dans le message qui rend la main » reste.
3. **`commands/axes-site.md`, § Phase 2 — Mouvements** :
   - avant la liste, le classement de D2, critère et « dans le doute » compris ;
   - « Passe **un mouvement par message**, avec ses preuves » reste, pour les mouvements à
     enjeu (test « un mouvement par message »), et la liste devient, dans l’ordre : (1) le
     mouvement et ses numéros, chaque numéro cité avec son sens en clair ; (2) ce que ça
     change pour le site et ses décisions ; (3) le signal et ses preuves ; (4) ce que le
     mouvement écrit, et dans quel fichier ; (5) l’avis de l’agent ; (6) ce que tu proposes
     d’acter ;
   - après la liste, le message groupé de D3 ;
   - l’**Arrêt** de fin de section reflète les deux paliers. Le passage sur `enrichir` et celui
     sur les `paths:` sont inchangés : `enrichir` ajoute un texte à un principe, il est à enjeu
     sauf si l’effet est nul.
4. **`commands/axes-site.md`, § Phase 3 — Application**, phrase du registre : « Pour chaque
   mouvement proposé, y compris ceux d’un groupe, son issue … ».
5. **`commands/axes-site.md`, § Règles strictes** : une puce — « Un mouvement n’est groupé que
   s’il est sans effet sur le site ; dans le doute, il est à enjeu et passe seul. »
6. **`specs/skill-204.md`, en tête de § Décision** : « > Le « un par message » de la phase 2 de
   `--relire` supersédé en partie par SKILL-226 : il ne vaut plus que pour les mouvements à
   enjeu. »
7. **`__tests__/axes-site-coherence.test.js`** : un `describe('SKILL-226 — une revue de
   mouvements lisible')` en fin de fichier, cas de § Tests.

## Hors-scope

- **`/axes-site`, § Fondations — phase 2** (« Propose les axes, **un par message** ») et
  **`/refonte-ecran`, § Phase 2** (« principe par principe, un par message ») : ce sont des
  propositions neuves, chacune à décider, pas des mouvements ; ils ne sont pas concernés, et
  leurs locutions restent.
- **`tools/axes-site/regles.mjs`** : aucun changement, il ne voit pas les messages.
- **Le relecteur vierge** (§ Phase 1) : sa consigne ne change pas. Le palier est jugé par
  l’orchestrateur, qui voit les specs et les décisions : le relecteur ne les a pas.

## Tests

Fichier : `__tests__/axes-site-coherence.test.js`, nouveau `describe('SKILL-226 — une revue de
mouvements lisible')`. Prose gardée par locutions sur texte aplati, cherchées par section.
Chaque locution est absente aujourd’hui (constat du 2026-11-06, à reconstater au codage).

- **A1** — § Phase 2 : `en clair`. Mutation : la retirer → rouge.
- **A2** — § Phase 2 : `ce que ça change pour le site`. Mutation : la retirer → rouge.
- **A3** — § Phase 2 : `à enjeu` et `sans effet sur le site`. Mutation (une par locution) : la
  retirer → rouge.
- **A4** — § Phase 2 : `Dans le doute`. Mutation : la retirer → rouge.
- **A5** — § Phase 2 : `pourquoi il est sans effet` et `refuser par numéro`. Mutation (une par
  locution) : la retirer → rouge.
- **A6** — § Les phases de `--relire` : `à enjeu d’abord`. Mutation : la retirer → rouge.
- **A7** — § Phase 3 : `y compris ceux d’un groupe`. Mutation : la retirer → rouge.
- **A8** — § Règles strictes : `n’est groupé que`. Mutation : la retirer → rouge.
- **A9** — `specs/skill-204.md`, § Décision : une ligne commençant par `>` cite `SKILL-226`.
  Mutation : retirer le bandeau → rouge.

Non-régression, nommée : restent verts **sans retouche** le test « un mouvement par message »
(locution gardée, Portée 3), les tests SKILL-219 du `## Phase 2` (`↪ enrichir`, `à
l’orchestrateur seul`, passages inchangés). Aucun test existant n’est invalidé : aucun ne garde
la ligne du tableau ni l’arrêt (constat : `grep -n "mouvement par mouvement\|un par message"
__tests__/*.js` ne rend que `un mouvement par message`). `commands/axes-site.md` n’a pas de
plafond de taille (constat : `grep -n "^const PLAFOND_" __tests__/skill-size-ceiling-coherence.test.js`
et ce que chacun mesure).

## Vérification

Dans le worktree du ticket, `npm install` d’abord (`CLAUDE.md` global) :

```bash
npx vitest run axes-site-coherence
npm test
```

Les deux en exit 0 ; A1 à A9 rouges avant le codage (constat écrit dans le rapport de
l’implémenteur), verts après.
