---
id: SKILL-10
title: Rien ne declenche npm test dans claude-config : le test qui garde les skills ne tourne que si un agent y pense
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: think
  review: light
  matured: 2026-07-21
---

# SKILL-10 — Le test qui garde les skills n'est lancé par rien

## Problème

> Ce chemin a été renommé par ce ticket même (SKILL-10) : `commands-shape.test.js`
> est cité ici délibérément, comme nom mort — compte rendu daté (politique
> SKILL-72), pas une prescription active.

`__tests__/commands-shape.test.js` (124 tests, [[SKILL-03]] → [[SKILL-08]]) est la
seule protection automatique de ce repo. Il attrape les placeholders positionnels,
les blocs `bash` invalides, les substitutions orphelines, les vocabulaires divergents
et les chemins non portables — tous des défauts réellement vécus.

**Rien ne le lance.**

- Aucune section `hooks` dans `settings.json` (vérifié).
- L'Étape 0 de `/send` auto-détecte `__tests__/**/*-coherence.test.ts` — **aucun
  fichier ne matche ici** : le nôtre est en `.js` et ne s'appelle pas `coherence`.
  L'étape est donc « sautée silencieusement », ce qui est son comportement documenté
  et correct… mais laisse le repo sans filet.
- `/deploy` s'exécute dans le repo projet, pas ici.

Le seul appelant est « la discipline SDD du sous-agent ». Autrement dit : **le test
le plus important de ce repo ne tourne que si un agent pense à le lancer.**

**Scénario** : un ticket `SKILL-NN` modifie un skill sans lancer `npm test` — ou le
lance avant sa dernière retouche. F1 rougirait, mais personne ne l'exécute. Le commit
part, la gate ne voit qu'un diff markdown qu'un relecteur lit comme du texte.
Découvert au prochain `/sdd-run-ticket` qui plante — ou qui dérive en silence.

C'est exactement le mode de défaillance qui a produit [[SKILL-03]] : un défaut dans
l'instrument, trouvé par accident.

## D1 — La piste retenue : aligner le nom sur ce que `/send` détecte

> Ce chemin a été renommé par ce ticket même (SKILL-10) : `commands-shape.test.js`
> est cité ici délibérément, comme nom mort — compte rendu daté (politique
> SKILL-72), pas une prescription active.

`/send` détecte par glob puis lance `npm test -- coherence` (un **filtre de nom**
vitest, pas un glob). Donc :

1. **Renommer** `__tests__/commands-shape.test.js` →
   `__tests__/commands-shape-coherence.test.js`. Le filtre `coherence` de la commande
   le prendra alors.
2. **Élargir le glob de détection** de l'Étape 0 de `/send` :
   `__tests__/**/*-coherence.test.ts` → doit aussi matcher `.js`.

⚠️ **Vérifier les deux moitiés séparément.** Le renommage seul ne suffit pas (la
détection ne matche toujours pas) ; l'élargissement seul ne suffit pas (le nom ne
contient pas `coherence`). Les deux, ou rien — et le constater en réel, pas en
raisonnant.

## D2 — Modifier `/send` touche TOUS les projets

⚠️ C'est le vrai risque de ce ticket, et il doit être pesé, pas expédié.

`commands/send.md` est utilisé par whereismycard, pathexilemarket, cockpitLean et
tout projet adoptant. Élargir un glob y est **additif** — un projet sans test
`*-coherence.test.js` est strictement inchangé — mais il faut le **vérifier**, pas
le supposer :

- lister les projets qui ont des `__tests__/**/*-coherence.*` et confirmer qu'aucun
  ne se met à exécuter quelque chose de nouveau **contre son gré** ;
- s'assurer que la formulation reste lisible et n'introduit pas d'ambiguïté sur ce
  qui est exécuté (le glob **détecte**, la commande **filtre** — deux mécanismes
  distincts qu'il ne faut pas confondre dans la prose).

⚠️ Si l'analyse montre un effet non additif sur un autre projet → **arrêter et
signaler** plutôt que de livrer. Une modification de `/send` qui casse un projet
tiers est bien pire que l'absence de filet ici.

## D3 — L'alternative écartée, et pourquoi

Un **hook local** dans `settings.json` : écarté. Les hooks de `~/.claude/settings.json`
sont **globaux à toutes les sessions**, pas scopés à ce repo — ils tourneraient
partout, pour un test qui ne concerne qu'ici. Coût disproportionné, et effet de bord
sur chaque projet.

⚠️ Consigner ce raisonnement dans le ticket : sans lui, l'idée sera re-proposée.

## Tests

- `npm test` reste vert (124 tests attendus au départ, cf. [[SKILL-06]]).
- ⚠️ **Le renommage ne doit rien casser** : vérifier qu'aucune référence au nom du
  fichier ne subsiste (specs, prose de skill, commentaires). Une référence périmée
  est exactement la classe de défaut que ce repo corrige depuis deux jours.
- **Vérification de bout en bout, en réel** : depuis un worktree de ce repo avec une
  modification quelconque, lancer `/send` et **constater** que l'Étape 0 exécute la
  suite — sortie à l'appui dans le rapport. C'est le seul moyen de prouver que le
  filet est branché ; le raisonnement ne suffit pas.

## Hors périmètre

- Le contenu des contrôles F1-F4 : livrés et durcis ([[SKILL-04]], [[SKILL-08]]).
- Toute autre étape de `/send` : on ne touche qu'à la détection de l'Étape 0.
- Le lancement inter-repos : [[SKILL-09]].
