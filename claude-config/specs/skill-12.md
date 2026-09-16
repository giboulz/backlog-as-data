---
id: SKILL-12
title: Deux templates implementeur complets au lieu des 4 remplacements chirurgicaux de l Etape 6
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: think-hard
  review: deep
  matured: 2026-07-22
---

# SKILL-12 — Deux templates implémenteur complets, au lieu de la chirurgie de l'Étape 6'

## Problème

`commands/sdd-run-ticket.md` porte **un seul** template de prompt implémenteur
(Étape 6). Le mode cross-repo l'adapte par **quatre remplacements textuels**
décrits en prose à l'Étape 6' (« remplace ce passage par ce bloc ») :

1. Étape 0 du template (verrou du worktree isolé → assertion de branche) ;
2. Étape 0.1 (rebase main → no-op explicite) ;
3. Étape 0.5 (node_modules : vérifier-avant-présumer → `npm install` requis) ;
4. section « Outils de fichiers » (chemins relatifs sandboxés → chemins absolus).

C'est le geste le plus fragile du skill : l'orchestrateur — un LLM — doit exécuter
**de tête** quatre substitutions sur un texte de ~240 lignes, dans le bon ordre,
sans en oublier ni en fusionner. Le quatrième (chemins relatifs → absolus) est
explicitement signalé « le plus dangereux » : le rater fait écrire l'agent dans le
checkout **live** de `claude-config`.

⚠️ Ce n'est pas hypothétique : c'est exactement la classe de manipulation-texte-par-LLM
que ce skill combat chez les agents qu'il pilote. La faire faire à l'orchestrateur
lui-même est une incohérence de conception.

## D1 — Deux templates complets, matérialisés, choisis par le mode

Remplacer « un template + quatre remplacements » par **deux templates complets**,
chacun autonome et prêt à l'emploi :

- **Template A — « même repo »** : la version actuelle (isolation worktree attribuée
  par le harnais, sonde `.agent_worktree_probe_<TICKET-ID>`, `git rebase main`,
  Étape 0.5 « vérifier avant de présumer », chemins **relatifs** sandboxés).
- **Template B — « cross-repo »** : la version amendée (assertion de branche sur
  `<chemin_worktree>`, Étape 0.1 no-op, `npm install` requis, chemins **absolus**
  préfixés `<chemin_worktree>`, interdiction d'écrire dans le checkout live).

L'Étape 6 devient : **« mode `même repo` → recopie le Template A ; mode `cross-repo`
→ recopie le Template B »**, verbatim, placeholders substitués. Plus aucune chirurgie.
L'Étape 6' (« quatre remplacements ») **disparaît**.

⚠️ **Contenu inchangé, seulement réorganisé.** Le texte des deux templates est
exactement celui qui existe aujourd'hui (template de l'Étape 6 pour A ; ce même
template avec les quatre remplacements de l'Étape 6' déjà appliqués pour B). On ne
reformule rien : on **fige** le résultat de la chirurgie une fois pour toutes, dans
le fichier, au lieu de le refaire à chaque lancement. Si tu te surprends à réécrire
une instruction, tu es hors périmètre — arrête et signale.

## D2 — Où vivent les templates : INLINE, pas en fichiers séparés

Les deux templates restent **dans** `commands/sdd-run-ticket.md`, en deux blocs à
**quatre backticks** (ils contiennent des extraits à trois backticks — cf.
[[SKILL-11]] : une fence à trois se refermerait au premier extrait).

⛔ **Ne pas** les extraire en fichiers séparés sous `commands/`. Raisons :
- le découpage du skill en fichiers est **parqué** ([[SKILL-09]] hors périmètre) ;
- le skill est **un contrat auto-contenu** — le fragmenter disperse ce contrat ;
- le test de forme scanne `commands/**/*.md` récursivement : un fichier-template
  séparé devrait porter sa propre section « Substitutions » (F3) et sa propre
  cohérence de vocabulaire — couplage inutile.

## D3 — La duplication crée un risque de divergence : le tester

Les deux templates partagent ~80 % de contenu (Discipline SDD, « Outils de fichiers »
pour la partie commune, « Si tu es repris avec des findings », garde-fous génériques,
rapport final). Dupliquer, c'est risquer qu'une édition future corrige **un** template
et périme l'autre en silence.

**Antidote testé** (c'est le test qui doit rater d'abord — SDD étape 2) : un test de
forme, dans `__tests__/`, sur les deux templates extraits de `sdd-run-ticket.md`.

Il vérifie, de façon **falsifiable** :

1. **Les deux templates existent et sont extractibles** — repérés par un marqueur
   stable que l'implémenteur choisit et documente (ex. un commentaire-titre
   `<!-- TEMPLATE:same-repo -->` / `<!-- TEMPLATE:cross-repo -->` juste avant chaque
   bloc à quatre backticks). Absence de l'un → rouge.
2. **Ancres communes présentes dans LES DEUX** — une liste d'invariants que ni A ni B
   ne doit perdre. Au minimum : `## Discipline SDD`, `Si tu es repris avec des
   findings`, `ARRÊTE-TOI` (l'arrêt post-commit), `Modèle utilisé :` (première ligne
   du rapport), l'interdiction `N'écris JAMAIS de fichiers via`. Une ancre manquante
   dans l'un des deux → rouge (c'est le mode « on a corrigé A, oublié B »).
3. **Ancres spécifiques au bon template, et absentes de l'autre** :
   - A **contient** `.agent_worktree_probe_` et `git rebase main` ; B **ne les
     contient pas**.
   - B **contient** l'assertion de branche (`<branche_cible>`), `npm install`, et
     l'avertissement chemins **absolus** / checkout **live** ; A **ne les contient
     pas** (A parle de chemins relatifs sandboxés).
   Un croisement (A qui gagne une ancre de B, ou vice-versa) → rouge : c'est la
   signature d'un copier-coller qui a mélangé les deux.

⚠️ **Le test liste explicitement, en commentaire, la mutation qui doit le faire
rougir** (convention de ce repo, cf. `__tests__/commands-shape-coherence.test.js`) :
« retirer `git rebase main` du Template A → test rouge » ; « ajouter `npm install`
au Template A → test rouge ». Le rapport final rejoue ces mutations (rouge constaté,
retour au vert).

Ce test **n'est pas** F1–F4 : c'est un test **nouveau et propre à SKILL-12**. Il peut
vivre dans un nouveau fichier `__tests__/impl-templates-coherence.test.js` ou être
ajouté au fichier de forme existant — choix de l'implémenteur, documenté.

## D4 — Ne pas casser le test de forme existant (F1–F4)

Les deux templates réunis contiennent les mêmes placeholders qu'aujourd'hui, plus
ceux que la chirurgie introduisait (`<chemin_worktree>`, `<branche_cible>`, déjà
déclarés à l'Étape 4.5). **F3** exige que tout placeholder ALL_CAPS du fichier — et
tout `<minuscule>` **utilisé dans un bloc ```bash** — soit déclaré dans un paragraphe
« Substitutions ». En figeant le Template B, `<chemin_worktree>` et `<branche_cible>`
apparaissent désormais **dans des blocs ```bash du template** : vérifier qu'ils
restent déclarés (ils le sont déjà à l'Étape 4.5 ; ne pas retirer cette déclaration).

**F1** (aucun dollar-chiffre), **F2** (blocs ```bash valides), **F4** (vocabulaires
model/effort/review) doivent rester verts sans modification.

## Tests

- **Nouveau test de cohérence des deux templates** (D3) : les trois familles
  d'assertions ci-dessus, chacune avec sa mutation-témoin en commentaire. C'est le
  test qui doit **rater d'abord** (avant que les deux templates existent).
- **`npm test` vert** au global après implémentation (F1–F4 + le nouveau test).
  ⚠️ Environnement : worktree **hors arborescence** de claude-config → `npm install`
  est un préalable explicite dans le worktree (cf. `CLAUDE.md` § environnement de
  test, et l'Étape 0.5 du Template B lui-même). Le cross-repo du lancement le pose.
- **Preuve avant/après** dans le rapport : le nouveau test rouge **avant** (aucun
  template matérialisé), vert **après** ; les mutations-témoins rejouées.

## Hors périmètre

- Le contenu métier des templates ([[SKILL-06]] D4 : template figé — on **réorganise**,
  on ne reformule pas).
- La sortie de la mécanique déterministe de l'orchestrateur en outil : c'est
  [[SKILL-13]], qui **consomme** les deux templates de ce ticket (il choisit A ou B
  selon le champ `mode` de son JSON, au lieu de la prose « compare les racines »).
- Le découpage du skill en fichiers séparés (parqué, [[SKILL-09]]).
- Toute autre non-conformité Markdown : signaler, ne pas corriger.
