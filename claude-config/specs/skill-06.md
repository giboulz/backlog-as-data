---
id: SKILL-06
title: Gate attestee : l orchestrateur spawne les relecteurs et reprend l implementeur
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: think-hard
  review: deep
  matured: 2026-07-21
---

# SKILL-06 — La gate doit être **attestée**, pas déclarée

## Problème

Aujourd'hui, l'implémenteur spawne ses propres relecteurs, trie leurs findings, et
**rédige lui-même** le rapport qui atteste de tout cela. Le registre, le nombre de
relecteurs, la ligne « `git status` propre » : toutes les preuves sont produites par
l'entité qu'elles sont censées contrôler.

Aucune trace machine ne relie `exec.review` du frontmatter au nombre d'agents
réellement spawnés. Le défaut par défaut aggrave le cas : `review` absent ⇒ `light`,
et le champ est `optional()` dans le schéma.

**Scénario** (audit du 2026-07-21) : un sous-agent en fin de contexte, sur un ticket
`review: deep`, spawne un relecteur au lieu de trois — ou zéro — et rédige un
registre parfaitement plausible : « 3 relecteurs · 0 finding · git status propre ».
`/send` merge. Le dispositif entier devient décoratif **sans qu'aucun voyant ne
change de couleur**, et le mode de découverte redevient l'accident humain : l'état
d'avant INFRA-31.

C'est l'hypothèse porteuse de tout le dispositif de revue, et elle n'est
aujourd'hui pas vérifiable.

## Décision structurante — inverser qui spawne

> **L'orchestrateur** (la session qui lance `/sdd-run-ticket`) spawne les
> relecteurs, pas l'implémenteur.

L'orchestrateur détient alors une preuve de **première main** : il a passé les
appels lui-même, il en connaît le nombre, il lit les rapports bruts. Le registre
cesse d'être une déclaration pour devenir un constat.

### L'objection qui tombe

À la conception d'INFRA-31, cette option avait été écartée : « l'implémenteur doit
corriger, car il a le contexte ; le faire revenir coûterait un rechargement complet ».

Cette objection **ne tient plus** : les sous-agents sont **reprenables**. L'orchestrateur
peut renvoyer les findings à l'implémenteur, qui reprend avec son contexte intact.
On gagne l'attestation externe **sans** perdre le correcteur.

### Séquence cible

```
1. Orchestrateur : spawn implémenteur (spec → tests → code → vérif → commit) → STOP
2. Orchestrateur : lit le SHA du commit, spawne N relecteurs (N selon exec.review)
3. Orchestrateur : git status avant/après — c'est LUI qui constate
4. Orchestrateur : renvoie les findings bruts à l'implémenteur (reprise)
5. Implémenteur : trie (E1/E2/E3), corrige, relance les tests → STOP
6. Orchestrateur : rédige le registre à partir des rapports qu'il a reçus, et intègre
```

L'implémenteur ne **voit** plus jamais le prompt relecteur ni le nombre de
relecteurs : il reçoit une liste de findings. Il ne peut donc plus attester de ce
qu'il n'a pas fait.

## Décisions de détail

### D1 — Le `git status` est constaté par l'orchestrateur

Avant et après la phase de revue. C'est la seule garantie réelle du read-only des
relecteurs (leur consigne est déclarative — ils conservent Write/Edit). La déplacer
côté orchestrateur la rend enfin indépendante de l'audité.

### D2 — Le registre est rédigé par l'orchestrateur

Format inchangé ([[SKILL-02]] D1) : `R` remontées, `U` findings uniques, contrôle
sur `U`. Mais il est désormais **construit à partir des rapports bruts** que
l'orchestrateur a reçus, pas recopié d'un résumé de l'implémenteur.

L'implémenteur, lui, rend la **disposition** de chaque finding (corrigé / escaladé
E1-E3 / ticket E2). L'orchestrateur croise les deux colonnes. Une disposition
manquante devient visible mécaniquement : il a la liste d'entrée.

### D3 — Bénéfice structurel : le template relecteur sort de l'imbrication

Effet de bord voulu. Aujourd'hui `commands/sdd-run-ticket.md` imbrique un template
de prompt **dans** un template de prompt, sur 749 lignes et 34 délimiteurs de bloc.
C'est ce qui rend le test F2 de [[SKILL-03]] illisible (il doit exclure les blocs
contenant un placeholder, soit 47 des 52 lignes bash du fichier) et ce qui a rendu
possible les deux défauts de placeholders positionnels.

Si l'orchestrateur spawne les relecteurs, le template relecteur **remonte à son
niveau** : profondeur d'imbrication 2 au lieu de 3.

⚠️ Cela **ne remplace pas** le découpage en fichiers séparés (`prompts/*.md` hors de
`commands/`, donc hors substitution de placeholders). Ce découpage reste à décider —
mais il devient beaucoup plus simple après ce ticket, et devrait être **instruit à
sa maturation** plutôt que traité ici : mieux vaut un changement structurant à la
fois.

### D4 — Ce qui ne change pas

- La **barrière E1/E2/E3** et la règle « tout est corrigé par défaut, aucun rejet
  silencieux » : validées sur SEO-39, inchangées.
- Le template relecteur lui-même (contenu, format imposé, interdiction de dire ce
  qui va bien) : inchangé, seul son **appelant** change.
- Le dosage `none | light | deep` et sa doctrine : inchangés.
- Les relecteurs restent spawnés **sans `isolation`**, dans le worktree de
  l'implémenteur, avec l'assertion de localisation sur le SHA.

## Risque levé — la reprise est prouvée (2026-07-21)

~~La reprise d'un sous-agent n'a pas été éprouvée sur ce workflow.~~

**Vérifié en conditions réelles**, sur deux tickets, sans sonde artificielle :

- **INFRA-35** — l'implémenteur s'est arrêté au milieu de sa gate. Repris avec les
  findings du relecteur, il a trié (dont un E2 correctement argumenté), corrigé,
  relancé les tests et rendu son rapport. Contexte intact.
- **SKILL-07** — même schéma. Repris **deux fois** : une pour lui signaler la fin du
  relecteur, une pour lui transmettre le rapport. Il a de plus **contredit son
  orchestrateur avec preuve** (« le relecteur tourne encore, son transcript
  grossit ») plutôt que d'obéir — donc la reprise ne dégrade pas son jugement.

La solution de repli (second agent correcteur, sans contexte) est **inutile** :
la supprimer de la conception.

⚠️ Un mode de défaillance observé au passage, à traiter dans ce ticket : le SHA
passé au relecteur a été **retranscrit à 39 caractères au lieu de 40**, et
l'assertion de localisation l'a attrapé (« le hash fourni est tronqué d'un
caractère »). Quand c'est l'**orchestrateur** qui spawne, il dispose du SHA
programmatiquement (`git rev-parse HEAD`) au lieu de le recopier — le mode de
défaillance disparaît. C'est un bénéfice supplémentaire de l'inversion, à noter
dans la conception.

⚠️ Ce ticket **allonge la boucle orchestrateur** : trois allers-retours au lieu d'un
lancement « fire and forget ». C'est le prix de l'attestation, et il faut l'assumer
explicitement — ou décider que l'auto-déclaration est acceptable, ce qui est un choix
légitime mais doit alors être **écrit** plutôt que subi.

## Vérification

Comportementale, en dogfooding, sur le premier ticket qui suit :

1. L'orchestrateur a bien spawné N relecteurs, N correspondant à `exec.review`.
2. Le `git status` avant/après a été constaté **par lui**.
3. Le registre boucle (`U` uniques = `U` disposés), et chaque ligne d'entrée provient
   d'un rapport que l'orchestrateur a lu.
4. L'implémenteur a repris et corrigé avec son contexte, sans rechargement complet.

## Hors périmètre

- Le découpage de `sdd-run-ticket.md` en fichiers séparés (cf. D3) : à instruire
  après, une fois l'imbrication déjà réduite.
- Le durcissement du test de forme : c'est [[SKILL-04]].
- Toute modification du contenu du template relecteur.
