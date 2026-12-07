# /sync — Mettre à jour le worktree avec main

Récupère les derniers commits de `main` et rebase la branche courante dessus.
Exécuter dans l'ordre exact, sans sauter d'étape.

---

## Prérequis

Vérifier que la branche courante n'est pas `main` :

```bash
git rev-parse --abbrev-ref HEAD
```

- Si la branche est `main` : **stopper immédiatement**, afficher une erreur.

Vérifier que le working tree est propre :

```bash
git status --porcelain
```

- Si des modifications non committées existent : **stopper immédiatement**, afficher :
  ```
  ✗ Working tree non propre. Committe ou stash avant de sync.
  ```

---

## Étape 1 — Mettre à jour main

**Substitutions utilisées dans ce skill** : `<chemin_main>` — le chemin du
worktree principal (celui dont la branche est `main`), résolu ci-dessous et
réutilisé tel quel, jamais retapé.

Trouver le chemin du worktree principal :

```bash
git worktree list
```

Puis mettre à jour `main` depuis l'origin :

```bash
git -C <chemin_main> pull origin main
```

- Si l'exit code est non-zéro : **stopper immédiatement**, afficher l'erreur.

---

## Étape 2 — Rebase sur main

```bash
git rebase main
```

Si l'exit code est non-zéro (conflits), lancer d'abord l'outil de régénération
(SKILL-158), qui résout un conflit limité aux artefacts générés du backlog
(`backlog.json`, `specs/backlog.md`, `epics.json`) et laisse tout autre conflit
en place :

```bash
node "$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','rebase','regen-generated.mjs'))")"
```

- Outil en exit 0 : rebase terminé → Étape 3.
- Outil en exit non-zéro — outil `regen-generated.mjs` absent compris : **stopper
  immédiatement**, afficher son message puis :
  ```
  ✗ Conflits de rebase. Résoudre manuellement, puis `git rebase --continue`.
  ```
  Si son message demande de relancer l'outil (artefacts du backlog encore en
  conflit), c'est cette relance, pas `git rebase --continue`, qui suit la
  résolution des fichiers qu'il nomme.

---

## Étape 3 — Confirmation

Afficher :

```
✓ <branche> rebasée sur main.
  <N> commits locaux au-dessus de main.
```

Calculer N avec `git rev-list main..HEAD --count`.

---

## Règles strictes

- Ne **jamais** pousser (`git push`).
- Ne **jamais** modifier `lib/changelog.ts`.
- Exit code non-zéro à n'importe quelle étape → stopper, expliquer, ne pas continuer.
  Seule exception : l'exit du `git rebase main` de l'Étape 2, qui passe d'abord
  par `regen-generated.mjs` — c'est l'exit de cet outil qui compte.
- **Une étape décisive, un appel shell** (SKILL-177). Une commande dont le code de
  sortie décide de la suite se lance dans son propre appel shell : jamais enchaînée
  à la commande de l'étape suivante (`;`, `&&`, saut de ligne dans le même appel),
  jamais suivie d'un pipe (`| tail`, `| grep`, `| head`…) qui remplace son code de
  sortie par celui du filtre. Lire le code de sortie avant de lancer l'étape
  suivante. Pour lire une sortie longue sans pipe : la rediriger vers un fichier
  (`> <fichier> 2>&1`, `<fichier>` dans le dossier temporaire du système, jamais dans l'arbre de travail où un `git add -A` le commiterait), lire le code de sortie, puis lire le fichier.
- **Ce qui n'est pas un enchaînement d'étapes** : un préfixe `cd "<dossier>" &&
  <commande>` (il fixe le répertoire de la commande) ; l'affectation d'une variable
  que la commande lit, dans le même appel (l'outil shell ne garde pas les variables
  d'un appel à l'autre) ; un bloc que le skill écrit lui-même comme une seule unité, tant qu'aucune de ses lignes ne dépend du code de sortie d'une ligne précédente (un `|| …` ou un bloc de hook écrit tel quel dans l'étape).
