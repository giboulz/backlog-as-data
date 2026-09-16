---
id: SKILL-45
title: Depot du rapport de relecteur : imposer Write, ou heredoc quote si shell
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: low
  review: light
  matured: 2026-08-22
---

# SKILL-45

## Problème

Depuis SKILL-26, un relecteur en dosage `deep` **dépose son rapport dans un fichier**
(`<CHEMIN_RAPPORT>`, hors de tout dépôt), lu ensuite par l'agrégateur.
`prompts/reviewer.md` § *Dépôt du rapport* prescrit l'outil `Write` — mais ne dit pas
**pourquoi**, et ne dit rien de ce qu'il faut faire si l'agent passe par le shell.

### Ce qui a été observé, le 2026-08-22 (gate `deep` de SKILL-28)

Les trois relecteurs ont reçu, par leur environnement de lancement, une consigne
étrangère à leur mode d'emploi leur demandant de faire leurs lectures et écritures
**par Bash** (`cat`, heredoc, `sed`) plutôt que par `Read`/`Write`. **Deux des trois
l'ont explicitement signalée** — chacun dans une note hors rapport, sans y avoir été
invité — et l'ont écartée au motif qu'elle ne venait ni de l'orchestrateur ni de leur
mode d'emploi. Les trois ont déposé par `Write`, les trois dépôts sont intacts.

C'est le bon comportement, et il n'a rien coûté cette fois. Mais il a reposé sur le
**jugement** de l'agent, pas sur une règle écrite : `prompts/reviewer.md` ne lui
donnait aucun argument à opposer.

### Ce qui casserait si un relecteur suivait la consigne

Le risque dépend entièrement de la forme employée, et le mode d'emploi ne le dit pas :

| Forme | Effet |
|---|---|
| `Write` | intact |
| heredoc **quoté** (`cat > f <<'EOF'`) | intact — rien n'est interprété |
| heredoc **non quoté**, `echo "…"` | `$` et backquotes **substitués** par le shell |

Un rapport de relecture est le pire contenu possible pour la troisième forme : le
format de sortie impose des titres et des scénarios qui **citent du code**. Sur les
trois rapports de cette gate, on trouve des backquotes en quantité, des `$` de regex
(`/^const PLAFOND/`), des `${…}`, des accolades et des parenthèses.

**Ce que le dispositif rattrape déjà** — et qu'il ne faut donc pas re-spécifier : `R`
est lu dans la **sortie** du relecteur (`TOTAL: <n>`, Étape 6.4) tandis que la
correspondance est produite depuis le **fichier**. Une corruption qui ferait
disparaître un finding entier fait diverger les deux comptes, et le contrôle 1 de
l'Étape 6.4.5 s'arrête dessus (STOP). C'est le finding 11 de la gate de SKILL-26 qui
a fait ajouter ce contrôle.

**Ce qui passerait sans être vu** : une corruption **à l'intérieur** d'un finding —
une substitution qui remplace un fragment de phrase sans changer le nombre de
findings. Les comptes bouclent, l'implémenteur est repris avec un texte altéré, et
rien ne le signale. C'est le seul trou réel, et il est étroit.

⚠️ **Ne pas surdimensionner ce ticket.** Rien ne s'exécute hors du shell du relecteur,
ses écritures dans le worktree restent surveillées par le `git status` de la gate
(Étapes 6.2 / 6.4), et l'incident **n'a pas eu lieu** : trois relecteurs sur trois ont
bien fait. Le livrable attendu est de l'ordre de quelques lignes dans
`prompts/reviewer.md` — dire que le dépôt se fait par `Write`, et que si l'agent passe
malgré tout par le shell, l'heredoc doit être **quoté**. Pas un mécanisme.

## Décision

**Quelques lignes dans `prompts/reviewer.md` § Dépôt du rapport.** Rien d'autre.

### 1. Dire l'outil, et dire pourquoi

Le dépôt se fait par **`Write`**. Le § actuel le prescrit déjà, mais **sans raison** — et
une consigne sans raison est celle qu'un agent écarte quand son environnement lui dit
autre chose. C'est exactement ce qui s'est produit : deux relecteurs sur trois ont dû
**arbitrer eux-mêmes** entre leur mode d'emploi et une consigne d'environnement, sans
qu'aucun argument ne leur soit fourni.

La raison tient en une phrase : un rapport de relecture **cite du code**, donc contient
des backquotes, des `$`, des accolades — que le shell substitue.

### 2. Le cas où l'agent passe quand même par le shell

Si le relecteur emploie le shell malgré tout, l'heredoc doit être **quoté**
(`<<'EOF'`) : rien n'y est interprété. ⛔ **Jamais `<<EOF` non quoté ni `echo "…"`** :
`$` et backquotes y sont substitués, et le rapport arrive amputé — silencieusement.

⚠️ **Écrire les deux formes, pas seulement l'interdit.** Un mode d'emploi qui dit
« n'utilise pas le shell » sans donner la forme sûre pousse à désobéir en silence ; celui
qui donne la forme sûre est suivi même quand la consigne principale est contournée.

### 3. Ce que le dispositif rattrape déjà — à ne pas re-spécifier

`R` est lu dans la **sortie** du relecteur (`TOTAL: <n>`, Étape 6.4), la correspondance
est produite depuis le **fichier**. Une corruption qui ferait disparaître un finding
entier fait diverger les deux comptes, et le contrôle 1 de l'Étape 6.4.5 s'arrête dessus.

⛔ **Ne rien ajouter côté skill.** Le seul trou réel — une corruption **à l'intérieur**
d'un finding, qui laisse les comptes justes — ne se ferme pas par un contrôle de comptage,
et le fermer autrement dépasserait de très loin l'enjeu.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `prompts/reviewer.md` | **SKILL-25 · SKILL-26** | § Dépôt du rapport : l'outil (`Write`), sa raison, et la forme shell sûre si elle est employée |
| `__tests__/reviewer-report-drop-coherence.test.js` | — (**fichier neuf**) | les assertions du § Tests, scopées au § Dépôt du rapport |
| `__tests__/skill-size-ceiling-coherence.test.js` | **SKILL-27** | re-mesure de `PLAFOND_PROMPTS`. Bornée à la constante et son commentaire |

### ✅ Autorisations écrites

Données ici pour **SKILL-25 / SKILL-26**, bornées au **seul** § Dépôt du rapport, et
pour **SKILL-27**, bornée à `PLAFOND_PROMPTS` et son commentaire.
Reste interdit : les axes de relecture, le format de sortie imposé, les interdictions
absolues, et l'Étape 0 d'assertion de localisation.

⚠️ **Les assertions vont dans un fichier NEUF, pas dans un fichier existant.** Les deux
fichiers qui liraient naturellement `prompts/reviewer.md` — `sdd-reviewer-wiring-coherence.test.js`
(SKILL-23/25) et `reviewer-spawn-shape-coherence.test.js` (SKILL-34) — **appartiennent à d'autres
tickets et ne sont pas autorisés ici**. C'est le précédent explicite de SKILL-34 (« ce
fichier est NEUF […] pas d'autorisation écrite pour y toucher »). ⛔ Motif supplémentaire,
propre à ce lancement : **SKILL-47 réécrit ces deux fichiers** (promotion du wrapper
`extractBetween` vers le helper partagé) — y écrire ici produirait un conflit
d'intégration là où un fichier neuf n'en produit aucun. ⚠️ Utiliser le helper partagé
`__tests__/helpers/prompt-blocks.js`, jamais une copie locale.

⚠️ **Plafond `PLAFOND_PROMPTS`** : ce ticket **ajoute** à `prompts/reviewer.md`, et la
marge est de **zéro octet** par construction. Le plafond rougira. ⛔ **Ce n'est pas un
motif d'arrêt** (D8) : re-mesurer avec `mesure()`, poser la valeur sans marge, dater et
attribuer à SKILL-45. `PLAFOND_SKILL` ne bouge pas — `commands/sdd-run-ticket.md` n'est
pas touché ; s'il bougeait, la portée aurait débordé.

⚠️ **D7 — surfaces intouchables** : la sortie JSON de `preflight.mjs`, le contrat d'appel
de `/send`, les hooks backlog, les agent-defs et leur générateur. Aucune ne bouge — en
particulier, ⛔ **l'agent-def `sdd-reviewer` n'est pas retouché** : son exception a été
consommée par SKILL-26 et n'est pas rouverte.

**Commit scopé, obligatoire** — `--only` sur le chemin nommé. `$HOME/.claude` est un
checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **Tout mécanisme de vérification d'intégrité du rapport déposé** (checksum, relecture
  croisée, comptage de findings dans le fichier) : disproportionné (§ Décision 3).
- **Le nettoyage des fichiers de rapport** dans le répertoire temporaire : explicitement
  hors-scope de l'épic `prompt-hors-skill`.
- **`prompts/impl-*.md` et `prompts/aggregator.md`** : ils n'ont pas de § Dépôt, et
  l'agrégateur ne dépose rien.
- **Neutraliser la consigne d'environnement** qui a déclenché ce ticket : elle ne vient
  pas du dépôt et ne s'y corrige pas. On rend seulement la consigne du mode d'emploi
  assez argumentée pour tenir face à elle.

## Tests

- **Le § Dépôt nomme `Write`** — mutation-témoin : retirer la mention → rouge.
- **Il donne une raison** (la substitution shell sur du code cité) — mutation-témoin :
  retirer la raison en gardant l'outil → rouge. ⚠️ C'est **l'assertion qui compte** : le
  défaut n'était pas l'absence de consigne, c'était l'absence d'argument.
- **La forme shell sûre est nommée, et la forme dangereuse interdite** — mutation-témoin :
  retirer la mention du quotage → rouge.
- **`PLAFOND_PROMPTS` re-mesuré**, sans marge ; `PLAFOND_SKILL` **inchangé**.

### ⛔ Comment écrire ces mutations-témoins

1. ⛔ Pas de `.*` en mode `s` reliant deux ancres éloignées.
2. ⛔ Pas d'`includes` qu'un titre de section suffit à satisfaire.
3. ⛔ Pas d'assertion satisfaite par de la prose préexistante : scoper l'extraction au
   § Dépôt du rapport, échec explicite si l'ancre manque.
4. ⛔ Pas de fenêtre glissante en octets.

⚠️ **Utiliser le helper partagé** `__tests__/helpers/prompt-blocks.js` — ne pas en
réimplémenter une copie (finding 9 de la gate de SKILL-49).

⚠️ Chaque mutation est appliquée **réellement**, le rouge constaté, puis révoquée par
l'édition inverse. ⛔ Jamais par `git checkout -- <fichier>`.

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence et gitignore
`node_modules/` : `npm install` y est un préalable **explicite**.

## Vérification

1. **Rouge d'abord** : les assertions sont écrites et rouges avant l'édition du mode
   d'emploi.
2. **Les mutations-témoins** sont appliquées réellement, chaque rouge constaté, puis
   révoquées — sans `git checkout --`.
3. **Le § reste court** : le livrable est de l'ordre de quelques lignes. Si le § Dépôt
   double de taille, l'enjeu a été surdimensionné — **arrêter et signaler**.
4. **`PLAFOND_PROMPTS` re-mesuré** sans marge, daté et attribué ; **`PLAFOND_SKILL`
   inchangé**.
5. **La suite entière est verte** et **le commit est scopé** au chemin du § Portée —
   `--only`, checkout vivant : ni `stash` ni `clean`.
