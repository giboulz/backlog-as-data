---
id: SKILL-09
title: sdd-run-ticket ne sait pas lancer un ticket d un autre repo que celui de la session
type: ticket
status: shipped
priority: must
exec:
  model: opus
  effort: think-hard
  review: deep
  matured: 2026-07-21
---

# SKILL-09 — Lancer un ticket d'un **autre** repo que celui de la session

## Problème (vécu 6 fois le 2026-07-21)

`isolation: "worktree"` de l'outil `Agent` crée un worktree **du repo de la
session**. Depuis une session ouverte dans `whereismycard`, un ticket
`SKILL-NN` — dont le livrable vit dans `claude-config` — obtient donc un worktree
de **whereismycard** : mauvais repo, mauvaise spec, mauvais code.

Le skill ne détecte rien : il présume que le ticket appartient au repo courant.

**Conséquence pratique** : chaque ticket `SKILL-NN` a dû être lancé **à la main** —
worktree monté manuellement, prompt construit sans le skill. Six fois dans la même
journée, pour SKILL-02 à SKILL-08.

⚠️ Ce n'est pas un cas marginal. La **règle de propriété** de [[SKILL-01]] garantit
que la classe entière des tickets « livrable = skill global » tombe dedans, quel que
soit le repo depuis lequel on travaille. Et cette classe ne peut pas être lancée
depuis `claude-config` non plus : y ouvrir une session perd la mémoire de projet
(elle est indexée sur le répertoire de travail).

## D1 — Détecter le décalage

Après l'Étape 1 (résolution du ticket via son frontmatter), le skill sait deux
choses : la racine du repo de la **session** (`git rev-parse --show-toplevel`) et le
chemin de la spec trouvée.

⚠️ **Le résolveur de l'Étape 1 scanne `specs/` du répertoire courant.** Il ne
trouvera donc **jamais** un ticket d'un autre repo — c'est le premier symptôme, et
il faut le traiter avant tout le reste : aujourd'hui le skill s'arrête sur
« Ticket introuvable », ce qui est vrai mais trompeur.

**Décision à instruire** : comment le skill apprend-il où chercher ? Deux pistes,
à trancher à la maturation en pesant le coût pour l'utilisateur :

- **(a)** un **registre de repos connus** (fichier de config listant les racines à
  scanner). Robuste, mais introduit un fichier de configuration de plus, à tenir.
- **(b)** un **argument optionnel** au skill (`/sdd-run-ticket SKILL-09 --repo <chemin>`),
  avec un message d'erreur qui le suggère quand l'id n'est pas trouvé localement.
  Zéro configuration, mais l'utilisateur doit connaître le chemin.

⚠️ Préférer **(b)** sauf raison contraire : (a) crée exactement le genre de fichier
de configuration qui se périme en silence, ce que ce chantier a passé la journée à
corriger ailleurs. Mais **instruire** le choix, ne pas le décréter — vérifier
notamment si le message d'erreur de (b) suffit à rendre le chemin découvrable.

## D2 — Monter le worktree soi-même

Quand le ticket appartient à un autre repo, `isolation: "worktree"` devient
**inutilisable**. La procédure de remplacement est **déjà éprouvée** — c'est celle
appliquée à la main aujourd'hui, six fois sans incident :

1. `git -C <racine_repo_cible> worktree add <chemin_worktree> -b claude/<ticket-en-minuscules>`
2. synchroniser le worktree sur `main` du repo cible
3. spawner l'agent **sans** `isolation`, en lui donnant le chemin absolu du worktree
4. l'agent verrouille son shell par **assertion de branche**, pas par la sonde
   `.agent_worktree_probe_<TICKET-ID>` (qui suppose un worktree isolé attribué)

⚠️ **Où placer le worktree.** Convention retenue aujourd'hui :
`<home>/claude-config-wt/<nom>` — **hors** de l'arborescence du repo cible.
Instruire si cette convention doit être généralisée (« hors du repo ») ou dérivée du
repo cible. Un worktree imbriqué sous `~/.claude` serait scanné, sauvegardé et
nettoyé par des outils qui n'ont rien à y faire.

⚠️ **Conséquence sur `node_modules`** : un worktree hors arborescence ne remonte
vers rien. L'Étape 0.5 du prompt actuel affirme « RIEN à faire, la résolution
remonte » — **faux dans ce cas**. Le prompt doit brancher : worktree imbriqué → rien
à faire ; worktree hors arborescence → `npm install` requis. Vérifié aujourd'hui sur
`claude-config`.

## D3 — Les garde-fous qui changent de nature

- **Étape 0** (« pas sur main ») : porte sur le repo de la **session**. Quand le
  ticket est ailleurs, c'est la branche du **worktree cible** qui compte. Instruire.
- **Étape 3.5** (spec présente sur `main`) : doit interroger le `main` du **repo
  cible**, pas celui de la session.
- **Étape 5.5** (`hook start`) : tourne avec cwd = checkout `main` **du repo cible**.
- **Étape 6.7** (intégration) : `/send` est worktree-scopé — vérifier qu'il opère
  bien sur le bon repo, ou documenter l'intégration manuelle comme aujourd'hui.

⚠️ Chacun de ces quatre points est un endroit où le skill peut **silencieusement**
agir sur le mauvais repo. C'est le mode de défaillance central de ce ticket :
tout marche, mais dans le mauvais arbre.

## D4 — Interdiction absolue : écrire dans un checkout live

⚠️ `~/.claude` est la **configuration active** de l'utilisateur. Un agent qui y
écrit modifie son environnement en direct, pas une branche. Le skill doit poser
cette interdiction explicitement dans le prompt qu'il génère, comme elle l'a été à
la main dans chacun des six lancements d'aujourd'hui.

## Vérification

Aucun test comportemental possible (prose de prompt). Le test de forme doit rester
vert, F3 compris (ce ticket ajoute des substitutions).

**Vérification de fond = dogfooding** : le prochain ticket `SKILL-NN` doit pouvoir
être lancé par `/sdd-run-ticket` **sans intervention manuelle**. C'est le critère
d'acceptation, et il est falsifiable.

## Hors périmètre

- Le découpage du skill en fichiers séparés : parqué (les dangers qu'il visait sont
  désormais gardés par F1/F2/F3, cf. [[SKILL-04]]).
- Toute modification de la gate de revue elle-même ([[SKILL-06]], livré).
- Le déclenchement de `npm test` : [[SKILL-10]].
