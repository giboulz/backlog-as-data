---
id: SKILL-147
title: Chargement paresseux de prompts/impl-*.md : le correcteur d abord — il recharge le mode d emploi complet pour un diff deja connu
type: ticket
status: wont
priority: should
---

# SKILL-147

## Problème

Le mode d'emploi de l'implémenteur est un fichier **relu en entier** par chaque
sous-agent, et il est gros. Mesuré le 2026-09-25 (`wc -c -l`) :

| Fichier | Lignes | Octets |
|---|---|---|
| `prompts/impl-same.md` | 488 | 30 101 |
| `prompts/impl-cross.md` | 398 | 24 163 |

Un cycle `deep` nominal le fait lire **deux fois** : une fois par l'implémenteur
(Étape 6), une fois par le **correcteur neuf** (Étape 6.5), qui reçoit pourtant un
travail déjà fait, un worktree déjà monté, un commit déjà écrit, et n'a qu'une seule
section à appliquer — « Si tu es repris avec des findings », régime « relancé à neuf ».

Le prompt d'appel du correcteur (bloc `<!-- APPEL:impl-fix -->`,
`commands/sdd-run-ticket.md:1033`) le dit mot pour mot :

> « Ton mode d'emploi est un FICHIER, hors de ton worktree. Résous son chemin, lis-le
> **EN ENTIER** avec l'outil Read AVANT toute autre action, puis applique la section
> "Si tu es repris avec des findings" »

Soit : charger 30 Ko pour en appliquer une section. Le coût en jetons n'est **pas
estimé ici** — il se lit dans la télémétrie, pas dans une règle de trois sur les octets.

## Décision

**Ticket caduc — `status: wont`, arbitré le 2026-09-26.** Le critère de fermeture est
celui que la § Matière ci-dessous posait elle-même : « si la lecture du fichier est
marginale devant le travail de correction lui-même, le ticket est caduc ». Mesuré, il
l'est — et le levier qu'il visait est plus petit encore que cette part.

### Ce que pèse la lecture du mode d'emploi chez le correcteur

Mesuré le 2026-09-26 sur **173 correcteurs neufs** réels — tout transcript de
sous-agent sous `~/.claude/projects/*/*/subagents/` dont le premier message porte la
consigne du bloc `APPEL:impl-fix` (« applique la section "Si tu es repris avec des
findings" »). 11 autres n'ont aucun `Read` de `impl-*.md` identifiable et sont exclus.
Pour chacun : le poids de la lecture est le **saut de jetons d'entrée** (input +
cacheCreation + cacheRead) au tour qui suit le `Read`, multiplié par le nombre de tours
qui le portent ensuite en contexte ; rapporté à la somme des jetons d'entrée du
sous-agent.

| | |
|---|---|
| taille d'une lecture | 10,8 k à 16,6 k jetons |
| part de la lecture, cumulée sur les 173 | **10,8 %** |
| part par correcteur — p25 / médiane / p75 | 10,9 % / 13,8 % / 17,4 % |

Presque entièrement du **cacheRead** : le poste le moins cher du seau.

### Ce qu'un allègement retirerait réellement de cette part

La section que le correcteur applique **est** la moitié du fichier. Mesuré par
octets de section (`## ` à `## `) :

| Section | `impl-same.md` | `impl-cross.md` |
|---|---|---|
| « Si tu es repris avec des findings » | **49 %** | **43 %** |
| Étape 0.1 (synchronisation) | 2 % | 1 % |
| Étape 0.5 (node_modules) | 6 % | 4 % |

Et cette section **renvoie** elle-même à Substitutions, Étape 0, Outils de fichiers,
Discipline SDD (point 1) et « Si tu te trouves bloqué » ; le correcteur rend en outre
un rapport (§ Rapport final attendu) sous les garde-fous génériques. Seule l'Étape 0.1
lui est franchement inutile (pas de rebase dans le régime « relancé à neuf ») ; l'Étape
0.5 y ajoute au plus 4-6 %, et il en a besoin pour rejouer les tests. Un découpage
retirerait donc **1 à 8 % du fichier**, soit **0,1 à 0,9 % des jetons d'entrée du
correcteur** — du cacheRead.

En face : casser l'argument écrit de `commands/sdd-run-ticket.md`, Étape 6.5 (« une
voie jamais empruntée se dégrade sans témoin »), et rouvrir la substitution fermée
`<mode_emploi>`. Le gain ne paie pas ce prix.

### Moyen de constater

- la part de lecture : le script de mesure, rejouable, qui parcourt les transcripts
  ci-dessus — il sélectionne sur la regex
  `/applique la section\s+"?«?\s*Si tu es repris avec des findings/` au premier message
  `user`, déduplique les tours assistant par `message.id`, repère le premier `tool_use`
  `Read` dont l'input matche `impl-(same|cross)\.md`, et calcule
  `(tot[i+1] − tot[i]) × (tours restants) / Σ tot` ;
- la répartition par section :

```bash
cd "$HOME/.claude" && node -e "const L=require('fs').readFileSync(process.argv[1],'utf8').split('\n');const h=[];L.forEach((l,i)=>{if(/^## /.test(l))h.push(i)});h.push(L.length);const t=Buffer.byteLength(L.join('\n'));for(let k=0;k<h.length-1;k++){const b=Buffer.byteLength(L.slice(h[k],h[k+1]).join('\n'));console.log((b/t*100).toFixed(0)+'%',L[h[k]])}" prompts/impl-same.md
```

### Ce qui rouvrirait la question

Un ticket neuf, pas celui-ci : si la section « Si tu es repris avec des findings » cesse
d'être la moitié du fichier (le reste grossit), ou si la part de lecture mesurée
ci-dessus dépasse nettement ses 10,8 % actuels. Les relecteurs (`prompts/reviewer.md`)
et l'agrégateur ne sont **pas** mesurés ici — autre fichier, autre question.

## Portée

— **sans objet** : ticket écarté, voir § Décision.

## Hors-scope

— **sans objet** : ticket écarté, voir § Décision.

## Tests

— **sans objet** : ticket écarté, voir § Décision.

## Vérification

— **sans objet** : ticket écarté, voir § Décision.

## Matière pour la maturation (non arbitrée)

⛔ **Ce dépôt a DÉJÀ tranché contre ce ticket, par écrit.** Ne pas écrire de portée
avant d'avoir lu et cassé — ou accepté — l'argument de `commands/sdd-run-ticket.md`,
Étape 6.5, qui justifie précisément la relecture intégrale :

> « C'est le mode nominal, et le seul : il n'y a pas de voie de repli, parce qu'**une
> voie jamais empruntée se dégrade sans témoin** — le même argument qui interdit de
> recopier un mode d'emploi dans un prompt d'appel (§ Étape 6). Le contexte de l'agent
> de l'Étape 6 n'est pas ce qui manque à un correcteur neuf : son mode d'emploi, il le
> relit EN ENTIER, et les motifs des choix conservatifs sont dans les messages de
> commit, qu'il relit par `git log`. »

Deux principes sont en jeu, et ils ne sont pas négociables à la légère :

1. **Une voie jamais empruntée se dégrade sans témoin.** Un chemin « allégé » réservé
   au correcteur ne serait exercé que là, donc mal exercé, donc faux le jour où il
   compte. C'est l'argument qui a fermé d'autres allègements dans ce dépôt.
2. **⛔ Ne jamais recopier un mode d'emploi dans un prompt d'appel** (§ Étape 6). Toute
   forme de « chargement paresseux » qui reviendrait à inliner la section utile dans le
   bloc `APPEL:impl-fix` franchit cet interdit et crée une **seconde copie** qui
   divergera. Le skill nomme déjà ce risque à propos de la liste des dispositions
   (`commands/sdd-run-ticket.md:1686` : « une troisième copie divergerait »).

**Ce que la maturation doit donc établir en premier — dans cet ordre.**

1. **La taille du gain, mesurée, pas estimée.** ⛔ Ne pas convertir 30 Ko en jetons de
   tête. La part du correcteur dans la consommation d'un cycle est lisible : la coupe
   **temporelle** (bornes `spawn correction → spawn impl suivant`, cf. specs/skill-132.md
   § Décision) l'a donnée à **59 %** du seau implémenteur sur la session `c8ab4ec7`, avec
   0 % de non attribué. Refaire cette coupe et isoler ce que pèse la **lecture** du mode
   d'emploi dans ces 59 % — c'est le seul chiffre qui autorise ou interdit ce ticket.
   ⚠️ Si la lecture du fichier est marginale devant le travail de correction lui-même,
   le ticket est **caduc** et se ferme en `wont`.
2. **Le résultat de `V11-a`** (plan « vitesse du cycle SDD ») — « le batch a-t-il produit
   son effet ? ». Ce ticket est ordonné **après** lui : si le batch de SKILL-125 n'a pas
   rendu ce qu'on croit, la taille du prix change, et l'ordre des leviers avec.

**Pistes, à vérifier avant de prescrire — aucune n'a été ouverte.**

- **Découper le fichier plutôt que le charger paresseusement.** Si « Si tu es repris avec
  des findings » vivait dans son propre fichier, le correcteur lirait un fichier
  **entier**, petit, et l'interdit nº 2 serait respecté sans copie. ⚠️ Mais il faut alors
  vérifier ce que cette section référence du reste du mode d'emploi (Étape 0.5
  « Environnement (node_modules) », interdits d'écriture en checkout live, format du
  rapport) : une section extraite qui perd ses renvois est pire que le statu quo. Et le
  `CLAUDE.md` global comme `commands/sdd-run-ticket.md` citent `impl-same.md` /
  `impl-cross.md` **par leur nom** à plusieurs endroits (`CLAUDE.md:210`, `:216`,
  `sdd-run-ticket.md:563`, `:577`, `:1064`, `:1688`, `:1712`) — greper avant de scinder.
- **⚠️ Le nom du fichier est une substitution fermée** (`<mode_emploi>`,
  `commands/sdd-run-ticket.md:1064`) : « le nom du fichier envoyé à l'Étape 6
  (`impl-same.md` / `impl-cross.md`) — **le même**, jamais l'autre ». Tout découpage
  change ce que cette substitution doit porter, et sa liste est déclarée FERMÉE.
- **Le correcteur n'est pas le seul gros lecteur.** Vérifier, avant de se focaliser sur
  lui, si le même geste vaut pour les relecteurs (blocs `APPEL:reviewer-light` /
  `reviewer-deep`) et pour l'agrégateur — et si oui, le dire, plutôt que de livrer un
  allègement qui ne couvre qu'un tiers du problème.
- **⛔ Deux candidats de mémoire s'appliquent directement ici** :
  `candidate-preco-sans-verifier-arbitrages` (recommander un geste que le dépôt a déjà
  écarté par écrit — c'est exactement le cas) et
  `candidate-clause-qui-fige-un-nombre-au-lieu-d-un-critere` (ne pas borner par un
  nombre d'octets ce qu'un critère borne).

**Ce que ce ticket ne doit pas faire** : recopier tout ou partie du mode d'emploi dans le
bloc `APPEL:impl-fix`. C'est l'interdit explicite de l'Étape 6, et aucune mesure de gain
ne le lève.
