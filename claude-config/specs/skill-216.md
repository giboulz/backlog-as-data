---
id: SKILL-216
title: Candidats site de /refonte-ecran : en liste, dans une section ## Candidats site
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-31
---

# SKILL-216

## Problème

Ticket traitant de l'escalade `SKILL-209 · E1 (finding 1)` (`specs/skill-209.md`,
§ Escalades). `commands/refonte-ecran.md`, § Phase 5, puce **Site**, fait écrire le principe
candidat site `**P<n> — Titre.** (candidat site)` dans la règle de l'écran, sans dire où.
SKILL-209 a posé dans `commands/axes-site.md`, § Les mouvements, « Les formats », qu'un
nouveau principe s'écrit dans la forme que son fichier emploie déjà, et qu'une définition en
titre est une section qui court jusqu'au titre suivant de niveau égal ou supérieur. Dans une
règle d'écran écrite en `### P5 — …` … `### P22 — …`, un candidat ajouté en fin de fichier
tombe dans le corps de `### P22`, et un retrait ou un déplacement de P22 par
`/axes-site --relire` l'emporte avec elle.

## Décision

Arbitrée le 2026-10-31 (issue 2 de l'escalade) : le candidat site garde la forme liste
`**P<n> — Titre.** (candidat site)` et s'écrit dans une section `## Candidats site` de la
règle de l'écran, quelle que soit la forme du fichier. « Les formats » de `/axes-site` nomme
cette exception à la règle « forme du fichier ».

Précisé à la maturation (2026-10-31) :

- **D1 — Niveau `##`, dernière section.** La section s'intitule exactement `## Candidats site`.
  Son niveau 2 ferme toute définition en titre `##`, `###` ou `####` qui la précède (règle
  « section » de SKILL-209 : une section court jusqu'au titre suivant de niveau égal ou
  supérieur). Elle est la **dernière** section du fichier : un nouveau principe d'écran ou de
  famille s'écrit **avant** elle, sinon un `### P<n>` ajouté en fin de fichier tomberait dans
  la section des candidats.
- **D2 — Créée à la demande.** `/refonte-ecran` la crée, en fin de fichier, au premier
  candidat site qu'une passe écrit dans la règle de l'écran ; aucune règle n'en porte une
  vide.
- **D3 — Forme et lecture inchangées.** Le candidat garde `**P<n> — Titre.** (candidat site)`
  en élément de liste. `regles.mjs` en lit déjà le titre `Titre.` sans le marqueur (le `**`
  le referme), et la montée dans la règle du site garde donc le même titre : aucun code ne
  change.
- **D4 — Les mouvements ne changent pas.** Une montée laisse, à la place de la ligne du
  candidat, le renvoi `P<n> (déplacé dans <fichier>, AAAA-MM-JJ)`, dans la section ; la
  section reste, même quand elle ne porte plus que des renvois.
- **D5 — On ne réécrit pas l'existant.** Un candidat site déjà écrit ailleurs dans une règle
  n'est pas déplacé par ce ticket (même régime que « les règles déjà écrites ne sont pas
  réécrites » de « Les formats ») ; `/axes-site --relire` le voit comme aujourd'hui, par son
  marqueur.

## Portée

Dépôt `claude-config` (`$HOME/.claude`). Porteurs de « candidat site », constat :
`grep -rnE "candidat site|Candidats site" commands steps tools __tests__ rules`. Les
écrivains : `commands/refonte-ecran.md` (§ Phase 5, puce **Site**) seul. Les lecteurs :
`commands/axes-site.md` (le signal du mouvement « monter », § Les mouvements, et la consigne
de relecteur qui cite le candidat), et le § Récap de fin de `refonte-ecran.md` — tous lisent
le **marqueur**, que ce ticket ne change pas. Aucun ticket `todo`/`wip` ne cite ces fichiers
(constat : `grep -lE "refonte-ecran\.md|axes-site\.md" specs/*.md` puis le `status:` de
chacun) ; SKILL-210, du même lot, touche § Question d'entrée, § Phase 0 et § Récap de fin de
`refonte-ecran.md`, et § Fondations de `axes-site.md` — pas les sections ci-dessous.

1. `commands/refonte-ecran.md`, § Phase 5, puce **Site** : le candidat s'écrit dans la section
   `## Candidats site` de la règle de l'écran (D1, D2), au format inchangé
   `**P<n> — Titre.** (candidat site)` (sous-chaîne exigée par le test 47 existant de
   `__tests__/refonte-ecran-coherence.test.js`).
2. `commands/axes-site.md`, § Les mouvements, « Les formats » : la puce de la définition nomme
   l'exception — le candidat site s'écrit toujours en élément de liste, dans la section
   `## Candidats site`, dernière section de la règle de l'écran, quelle que soit la forme du
   fichier — et que les autres principes s'écrivent avant elle (D1).

Rien d'autre ne bouge : `tools/axes-site/regles.mjs`, les six mouvements, le signal
« monter », les gabarits.

## Hors-scope

- **Déplacer les candidats déjà écrits** (D5) : la relecture `/axes-site --relire` les traite
  comme aujourd'hui.
- **Un contrôle mécanique de l'emplacement** (un verbe de `regles.mjs` qui signalerait un
  candidat hors de sa section) : rien ne le demande aujourd'hui ; ce serait un ticket à part.

## Tests

Fichiers existants : `__tests__/refonte-ecran-coherence.test.js`,
`__tests__/axes-site-coherence.test.js`, `__tests__/axes-site-regles-coherence.test.js`, chacun
dans un `describe('SKILL-216 — …')` (libellés locaux à ce ticket).

- T1 (`refonte-ecran-coherence`) — § Phase 5 contient `## Candidats site`, « dernière
  section » et garde `**P<n> — Titre.** (candidat site)`.
- T2 (`axes-site-coherence`) — § Les mouvements, « Les formats », contient `## Candidats site`
  et la phrase de l'exception (« quelle que soit la forme du fichier », dans la même puce que
  `candidat site`).
- T3 (`axes-site-regles-coherence`) — non-régression de lecture : sur
  `### P22 — Rythme` / corps / `## Candidats site` / `- **P23 — Contraste.** (candidat site)`,
  `lireRegle` rend les principes 22 et 23, P23 de titre `Contraste.` ; vert dès le départ
  (garde de D3, aucun code ne change), déclaré tel au run rouge.

Mutation-témoin (rejouée) : retirer `## Candidats site` de la puce **Site** → T1 rougit.

## Vérification

Dans le worktree du ticket, après avoir constaté ses `node_modules`
(`node -e "console.log(require.resolve('vitest/package.json'))"`, sinon `npm install`) :

```bash
npx vitest run refonte-ecran-coherence axes-site-coherence axes-site-regles
npm test
```
