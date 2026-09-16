---
id: SKILL-15
title: /deploy refuse de tourner hors de main (garde de branche symetrique de /send) + test de forme
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: think
  review: light
  matured: 2026-07-24
---

# SKILL-15 — `/deploy` ne déploie que depuis `main`

> **Origine** : vécu le 2026-07-23. Le checkout `main` **partagé** (10-15
> sessions/worktrees en parallèle) a été laissé par une session voisine sur une
> branche `claude/…` étrangère, en plein milieu d'une série de commits inachevée
> (travail PROFILE-03/04). Un `/deploy` lancé dans cet état aurait poussé ce HEAD
> mi-fini vers `origin/main` — `/deploy` ne vérifie **jamais** sur quelle branche
> il tourne, il fait `git push origin HEAD:main` quel que soit le HEAD.

## Le défaut

**Asymétrie entre les deux skills.**

- `commands/send.md` a **déjà** sa garde (« Prérequis » en tête) :
  `git rev-parse --abbrev-ref HEAD` → si la branche **est** `main`, **stop**.
  `/send` va donc toujours d'une branche **vers** `main`, jamais l'inverse.
- `commands/deploy.md` n'a **aucune** garde miroir. Il enchaîne préflight → tsc →
  tests → `git push origin HEAD:main` sans jamais lire la branche courante.

Le `HEAD:main` de l'Étape 4.1 a été introduit précisément pour **pouvoir**
déployer depuis un worktree (avertissement de l'Étape 4.1, incident 2026-06-22).
C'est cette capacité qui rend l'accident possible : sur un checkout squatté, elle
pousse le HEAD étranger.

## La décision — le workflow acté

`/sdd-run-ticket` code sur une **branche** → `/send` intègre le résultat **sur
`main`** → `/deploy` pousse **depuis `main`**. Donc `/deploy` ne doit tourner
**que** depuis `main`. C'est la garde **symétrique** de celle de `/send` :

| Skill | Garde | Sens |
|---|---|---|
| `/send` | branche **==** `main` → STOP | on envoie d'une branche vers main |
| `/deploy` | branche **!=** `main` → STOP | on déploie depuis main |

**Choix explicite : pas de hook `pre-push` git.** La garde en prose suffit pour
ce workflow — c'est le même registre que toutes les gates de ces skills (« STOP
si… »). Un hook `pre-push` ne saurait de toute façon pas distinguer un `/deploy`
depuis une branche étrangère (à bloquer) d'un `/send` en mode `push` ou d'un
`/fastship` (légitimes, poussent aussi `HEAD:main`).

## Portée

### 1. `commands/deploy.md` — ajouter la garde

Ajouter un bloc **« Prérequis »** en tête (avant l'actuelle « Étape 0 »),
**calqué** sur celui de `send.md` mais de sens inverse :

- lire `git rev-parse --abbrev-ref HEAD` ;
- si la branche **n'est pas** `main` : **stopper immédiatement**, afficher un
  message clair renvoyant vers le workflow (« déploie depuis main ; pour envoyer
  le travail d'une branche, lance `/send` d'abord »).

### 2. `commands/deploy.md` — retravailler la justification de l'Étape 4.1

Le `git push origin HEAD:main` **reste** (sur `main`, `HEAD:main` ≡ `main:main`,
et on garde la forme unique par cohérence avec `/send` mode `push` et
`/fastship`). Mais la prose ne doit **plus** présenter `HEAD:main` comme un moyen
de « déployer depuis un worktree » : avec la garde de la Portée 1, ce cas
n'existe plus. Reformuler l'avertissement pour qu'il reste vrai (ne jamais
utiliser `git push origin main`, qui pousse le `main` local du dépôt parent) sans
vanter le déploiement depuis un worktree.

## Hors scope

- **`commands/send.md` n'est pas touché** — sa garde existe déjà (vérifiée).
- **Pas de hook `pre-push`** (décision ci-dessus).
- **`/fastship`** : ce ticket ne lui ajoute pas de garde. À auditer séparément
  s'il pousse `HEAD:main` sans vérifier la branche — hors périmètre ici.

## Tests

Nouveau `describe` dans `__tests__/commands-shape-coherence.test.js` (le fichier
qui teste déjà la **forme** de `commands/*.md` — F1..F4, R1, D2). But du ticket :
la garde ne doit pas pouvoir **disparaître en silence**. Helpers existants
réutilisés : `readCommandFile`, `extractBashBlocks`.

Chaque cas indique la **mutation** qui doit le faire rougir (convention D3 de ce
fichier).

1. **`deploy.md` porte la garde de branche.** Le fichier contient un bloc
   ```` ```bash ```` avec la commande `git rev-parse --abbrev-ref HEAD`.
   *Rouge aujourd'hui* (deploy.md ne l'a pas) → vert après Portée 1.
   *Mutation* : retirer le bloc de garde de `deploy.md` → rouge.

2. **La garde de `deploy.md` vise `main` et arrête.** Dans la section
   « Prérequis » de `deploy.md` (texte entre l'en-tête `Prérequis` et le premier
   `## ` suivant), on trouve à la fois : la commande `rev-parse --abbrev-ref
   HEAD`, le mot `main`, et un mot d'arrêt (`stop`/`stopper`, insensible à la
   casse). Garde contre une garde posée sans clause d'arrêt, ou décorrélée de
   `main`. *Mutation* : retirer le mot d'arrêt de la section → rouge.

3. **Symétrie `send`/`deploy`.** Les **deux** fichiers `commands/send.md` et
   `commands/deploy.md` contiennent la commande `git rev-parse --abbrev-ref
   HEAD`. Invariant structurel : les deux skills gardent leur branche. *Mutation*
   : retirer la garde de l'un **ou** l'autre → rouge.

4. **`deploy.md` ne vante plus le déploiement depuis un worktree.** La section
   Étape 4.1 (ou le fichier entier) ne contient plus de tournure présentant
   `HEAD:main` comme un moyen de « déployer depuis un worktree » — concrètement,
   le fichier ne doit plus contenir la sous-chaîne `depuis un worktree` **dans un
   contexte valorisant** (voir la formulation retenue à l'implémentation).
   ⚠️ *À affiner à l'implémentation* : ce test ne doit pas être un simple
   `!includes('worktree')` naïf — `deploy.md` mentionne légitimement les
   worktrees ailleurs (préflight, `HEAD:main`). Cibler la tournure précise, pas
   le mot `worktree`. Si aucune assertion robuste n'est trouvable sans faux
   positif, **escalader** plutôt que poser un test fragile : la Portée 2 est
   couverte par la revue humaine, la garde (tests 1-3) est l'invariant réellement
   protégé.

## Vérification

- `npm test -- coherence` (ces tests tournent dans le pipeline `/send` de
  claude-config). Les tests 1-3 doivent **rater avant** l'implémentation
  (deploy.md n'a pas encore la garde), passer après.
- Relecture manuelle de la reformulation de l'Étape 4.1 (Portée 2).
- ⚠️ **Environnement claude-config** : ses worktrees vivent **hors** de son
  arborescence et `node_modules/` y est gitignoré → `npm install` est un
  préalable explicite à `npm test` (cf. CLAUDE.md global, cas `claude-config`).
