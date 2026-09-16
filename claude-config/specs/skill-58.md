---
id: SKILL-58
title: Materialiser le pool global de candidats : le dossier memoire de claude-config n existe pas
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: low
  review: deep
  matured: 2026-08-23
---

# SKILL-58

## Symptôme

Le palier `candidate` (SKILL-17) route chaque candidat de mémoire vers l'une de deux
destinations, `project` ou `global`. La destination `global` est décrite ainsi, dans le
`CLAUDE.md` global comme dans `specs/skill-17.md` :

> **`global`** → **pool global unique** = le dossier mémoire de **claude-config**
> (son propre `projects/<…>/memory/`). Les candidats globaux s'y accumulent au même
> endroit → le seuil ≥2 peut se déclencher.

**Ce dossier n'existe pas.** Relevé sur disque le 2026-08-23 :

```
12 candidats — projects/C--Users-gibou-whereismycard/memory/
 7 candidats — projects/C--Users-gibou-personal-hub/memory/
 3 candidats — projects/C--Users-gibou-backlog-cli/memory/
 0            — aucun dossier projects/*claude-config* ni C--Users-gibou--claude
```

**22 candidats, trois pools par-projet, zéro dans le pool global.** Le seuil ≥2 que
le pool unique devait rendre atteignable ne s'est donc **jamais** déclenché pour une
friction globale : chaque candidat `global` est retombé dans le pool du projet depuis
lequel il a été capturé, indiscernable d'un candidat `project`.

## Cause racine

**La destination `global` est spécifiée par une description, pas par un chemin.**

Le dossier mémoire d'une session est dérivé de son **cwd** : une session ouverte dans
`~/backlog-cli` écrit dans `projects/C--Users-gibou-backlog-cli/memory/`. « La mémoire
de claude-config » n'est donc pas un lieu — c'est le pool d'une session *dont le cwd
serait `~/.claude`*. Or ces sessions-là sont rares, et le travail sur `claude-config`
se fait dans ses worktrees (`~/claude-config-wt/<nom>`), qui reçoivent **encore
d'autres** clés (`projects/C--Users-gibou-claude-config-wt-…`). Vérifié : aucun de ces
dossiers n'existe non plus.

Conséquence : **il n'existe aucun chemin que deux sessions différentes résoudraient
vers le même dossier.** Un pool « unique » défini par dérivation du cwd ne peut pas
être unique — c'est une contradiction dans les termes, pas un oubli d'exécution.

⚠️ **Second effet, à ne pas confondre avec la cause** : une session lancée depuis un
**worktree** reçoit elle aussi sa propre clé (celle qui écrit ce ticket en est une).
Les candidats capturés en worktree n'atterrissent donc même pas dans le pool du projet
parent. C'est un **aggravant** du même défaut de dérivation, pas une cause distincte —
⛔ ne pas ouvrir un troisième chantier dessus ici.

## Correction attendue

**Donner au pool global un chemin absolu, indépendant de la session.**

Destination retenue : **`~/.claude/memory/candidates/`**. Justification du lieu :

- il est **absolu** — deux sessions quelconques le résolvent identiquement, ce qui est
  exactement la propriété qui manquait ;
- `~/.claude/memory/` **existe déjà** sur disque (trois fichiers datés d'avril, dormants
  depuis) — on n'invente pas une arborescence, on nomme une qui est là ;
- le **sous-dossier** `candidates/` évite toute collision avec ces trois fichiers
  dormants, dont ce ticket ne décide rien.

⚠️ **Réserve à vérifier avant d'écrire** : `~/.claude/memory/` pourrait être chargé
automatiquement par le harnais dans certaines formes de session. Ce n'est pas le cas
de la session qui rédige ce ticket (son dossier mémoire est
`projects/C--Users-gibou-backlog-cli/memory/`), mais le contrôle n'a pas été fait sur
les autres formes. **Si le dossier s'avère auto-chargé**, un pool de candidats bruts y
serait injecté dans chaque contexte — ce que le palier `candidate` ne veut surtout
pas. Dans ce cas : **arrêter et signaler**, ne pas choisir un autre lieu de son propre
chef.

⛔ **Ne pas migrer les 22 candidats existants.** Ils ont été capturés sans que la
distinction projet/global soit opérante ; les re-router après coup demanderait de
re-trancher chacun, ce qui est le travail de `/reflect`, pas celui de ce ticket. La
correction vaut **pour l'avenir**. Le relevé ci-dessus reste au dossier comme mesure
d'ouverture.

⛔ **Ne pas toucher au seuil ≥2, ni au tri promotion/rejet.** Ce ticket rend le pool
atteignable ; il ne décide de rien de ce qu'on en fait.

## Portée

| Fichier | Geste |
|---|---|
| `~/.claude/CLAUDE.md`, § mémoire | la destination `global` devient le chemin absolu, à la place de la description par dérivation |
| `commands/reflect.md` | le mineur sait lire ce chemin ; le § « Mode projet uniquement » reste tel quel |
| `~/.claude/memory/candidates/README.md` | création du dossier, avec un README qui dit ce qu'il contient et qui l'écrit |

⚠️ `commands/reflect.md` est un skill : rester **terse**. La convention tient en
quelques lignes. Si la section double de taille, la règle a été surdimensionnée —
**arrêter et signaler**.

⚠️ `CLAUDE.md` global est chargé à **chaque** session : la correction s'insère dans la
prose existante sans la réécrire, et ne l'allonge pas.

⚠️ **Aucun plafond n'est concerné.** `PLAFOND_SKILL` porte sur
`commands/sdd-run-ticket.md`, `PLAFOND_PROMPTS` sur `prompts/*.md` ; ce ticket ne
touche ni l'un ni l'autre. ⛔ Ne pas les re-mesurer « au cas où ».

## Hors-scope

- **Le scan cross-projet** — c'est SKILL-20, qui ne se lance qu'après ce ticket.
- **La clé mémoire des sessions de worktree** (l'aggravant ci-dessus) — même famille,
  aucun ticket aujourd'hui, ⛔ ne pas le commencer « tant qu'on y est ».
- **Re-router les 22 candidats existants** (§ Correction attendue).
- **Les trois fichiers dormants de `~/.claude/memory/`** — ni lus, ni déplacés, ni
  supprimés par ce ticket.
- **Les 4 types durables** (`user`/`feedback`/`project`/`reference`) et `MEMORY.md` —
  SKILL-17 ne les touchait pas, celui-ci non plus.

## Tests

`__tests__/commands-shape-coherence.test.js` — famille dédiée, réutilisant
`readCommandFile` :

- `commands/reflect.md` nomme le chemin absolu du pool global ;
- il ne décrit **plus** la destination `global` par dérivation d'un `projects/<…>/`
  (assertion **négative** : c'est la formulation fautive qu'on interdit) ;
- le § « Mode projet uniquement » et le renvoi à SKILL-20 sont **intacts** — ce ticket
  ne livre pas le scan.

Tournures **robustes**, pas d'`includes` naïf (cf. SKILL-15/16) : escalader plutôt
qu'un test fragile.

⚠️ Le `CLAUDE.md` global est **hors** du périmètre de `commands-shape-coherence`
(SKILL-17 l'avait constaté) : sa correction n'est pas couverte par un test automatisé.
C'est assumé, pas oublié.

## Vérification

- `npx vitest run __tests__/commands-shape-coherence.test.js` vert ;
- `npm test` vert (aucune autre famille ne doit bouger) ;
- le dossier `~/.claude/memory/candidates/` existe et porte son `README.md` ;
- contrôle manuel de la réserve : constater si `~/.claude/memory/` est auto-chargé
  dans une session dont le cwd est `~/.claude`. **Si oui → arrêter et signaler.**

**Commit scopé, obligatoire** — `--only` sur les chemins nommés. `$HOME/.claude` est un
checkout vivant ; ni `stash` ni `clean`.
