---
id: SKILL-02
title: Registre de findings, axes non partitionnes, prose de reassurance interdite, doctrine deep
type: ticket
status: shipped
priority: should
blockedBy: SKILL-03
exec:
  model: opus
  effort: think-hard
  review: light
  matured: 2026-07-20
---

# SKILL-02 — Quatre corrections de la gate, tirées de trois runs réels

## Contexte

La gate de revue ([[SKILL-01]], conçue sous INFRA-31) a tourné trois fois :

| Run | Dosage | Résultat |
|---|---|---|
| INFRA-32 | `deep` | « 0 finding » — 2 relecteurs avaient vu la doc périmée, dite **hors format**. Défaut livré. |
| INFRA-33 | — | un commit `fix` de suivi : la gate a produit une correction |
| SEO-39 | `deep` | 3 findings, 2 corrigés, 1 escaladé en E1. Comportement nominal. |

L'amendement issu du run 1 (scénario d'**usage** recevable, rien hors format) est
**validé par le run 3** : le finding (c) de SEO-39 — un commentaire devenu faux,
sans crash à décrire — est exactement la classe qui s'était échappée, et cette fois
il est passé au format et a été corrigé.

Ce ticket traite les **quatre défauts restants**, tous observés dans les
transcriptions des trois relecteurs de SEO-39.

## D1 — Le rapport devient un REGISTRE (priorité 1)

**Observé** : 3 findings entrent, 2 corrections et 1 escalade sortent, et le récit
qui remonte à l'utilisateur annonce « une correction, une escalade ». Le finding (c)
s'évapore du **récit** — il avait pourtant bien été corrigé (`d1f1ef7b`).

**Pourquoi c'est la priorité** : sans conservation, la gate n'est pas **auditable**.
Toutes les questions ouvertes — « `deep` paie-t-il ? », « le 3ᵉ relecteur
rapporte-t-il encore ? », « les relecteurs tamponnent-ils ? » — exigent de savoir ce
qui est entré et ce qu'il est devenu. Aujourd'hui la donnée fuit dès le premier
résumé, et aucun instrument de mesure ne peut être construit dessus.

**Changement** dans la section « Rapport final attendu » de
`commands/sdd-run-ticket.md` : remplacer la description en prose par un **registre
obligatoire**, une ligne par finding reçu :

```
Revue : <n> relecteur(s), <N> findings reçus
| # | Finding (titre court) | Relecteur | Disposition |
|---|---|---|---|
| 1 | …                     | A         | corrigé (<sha>) |
| 2 | …                     | A, C      | escaladé — E1 : <justification> |
| 3 | …                     | B         | ticket créé — E2 : <ID> |
Contrôle : 3 reçus = 3 disposés ✓
```

- La ligne « Contrôle » est **obligatoire** et doit être vérifiée par le sous-agent.
  Entrées ≠ sorties → il le signale explicitement au lieu de publier un total faux.
- Un finding remonté par plusieurs relecteurs est **une seule ligne**, avec la liste
  des relecteurs — c'est cette colonne qui mesurera la redondance entre dosages.
- `0 finding` reste une sortie valide : registre vide, contrôle `0 = 0`.

⚠️ **Deux compteurs distincts, pas un** (défaut constaté au run [[SKILL-03]]).
Le sous-agent y a écrit `Contrôle : 5 reçus (fusionnés en 3 lignes) = 3 disposés ✓` —
une équation qui ne boucle pas, parce que le mot « reçus » désigne tantôt les
**remontées brutes**, tantôt les **findings uniques**. Le registre doit nommer les
deux et ne contrôler que le second :

```
Revue : <n> relecteur(s) · <R> remontées · <U> findings uniques après fusion
…
Contrôle : U uniques = U disposés ✓
```

`R` est la donnée qui mesurera la redondance entre dosages (3 relecteurs qui
remontent tous le même finding → `R=3, U=1`, signal fort que le 2ᵉ et le 3ᵉ
n'apportent rien). `U` est le seul compteur sur lequel porte la conservation.

## D2 — Les axes ne sont plus présentés comme une partition

**Observé** : le finding (b) de SEO-39 est étiqueté « Axe 1 » par un relecteur et
« Axe 2 » par un autre. Aucun n'est resté dans son couloir ; tous ont lu le diff
entier. Le relecteur qui s'est le plus tenu à son axe (B, axes 2+4) a trouvé **le
moins** (1 finding sur 3).

Donc `deep` n'est pas « trois lunettes complémentaires » — c'est **trois tirages
indépendants**, et c'est la redondance, pas la complémentarité, qui a rattrapé les
findings (b) et (c) que le relecteur B avait manqués.

**Changement** : chaque relecteur reçoit **les 4 axes**, plus **une lentille
prioritaire** désignée (« commence par l'axe N, puis balaie les autres »). On garde
la diversité — elle décorrèle les tirages, l'écart 1 vs 3 findings le prouve — mais
on supprime la fausse promesse d'une couverture partitionnée, et on cesse
d'encourager un relecteur à ignorer trois axes sur quatre.

Mettre à jour en conséquence la ligne « relecteur A = axes 1 + 4 … » et la table de
l'étape 2 de la section « Gate de revue ».

## D3 — La prose de réassurance tombe sous « rien hors format »

**Observé** : le relecteur B a écrit un long « le reste du contrat est tenu, vérifié
point par point », listant **D9/D10/D11 comme conformes** — alors que le finding (b)
portait précisément sur la juxtaposition de D9 et D11.

Cette prose est **activement nuisible** : elle fabrique de la confiance fausse, et
elle est plus dangereuse qu'un silence parce qu'elle a l'air d'une vérification.

**Changement** : la règle « rien hors format » existe déjà (amendement INFRA-31)
mais ne vise que les remarques *en passant*. L'étendre nommément :

> ⛔ **Ne dis pas ce qui va bien.** Pas de récapitulatif de conformité, pas de
> « le reste est tenu », pas de liste de décisions validées. Ton rapport ne
> contient que des findings et le `TOTAL:`. Une confirmation exhaustive n'est pas
> une preuve — elle a déjà accompagné un rapport qui laissait passer un défaut sur
> les décisions mêmes qu'elle déclarait conformes.

## D4 — Écrire la doctrine `deep`, et enterrer le `--review-why`

Rien, aujourd'hui, ne dit quand choisir `deep`. Le skill liste les trois valeurs
sans critère ; `commands/backlog.md` dit seulement « demander à l'utilisateur ».

**Changement** — ajouter dans `commands/backlog.md`, à côté de la règle
`--review` requis :

> `light` est le défaut. `deep` s'achète quand **rater un défaut coûte cher** —
> un relecteur unique a une **variance élevée**, et on paie trois échantillons pour
> la réduire. Critère décisif : *si ce défaut passait, serait-il détecté ensuite ?*
> Un défaut qu'aucun test ne rattraperait, ou qui deviendrait publiquement visible,
> justifie `deep`. Un défaut qui pétera au prochain usage ne le justifie pas.
>
> Ne justifient **pas** `deep` : la taille du ticket, la longueur de la spec, le
> nombre de fichiers touchés.

⚠️ **Consigner comme écartée** l'idée d'un `--review-why` obligatoire, sinon elle
sera re-proposée : demander à un modèle de justifier un choix produit une
**rationalisation a posteriori**, pas une délibération. Preuve empirique — sur
SEO-39 l'agent de maturation a choisi `deep` et **avait raison** ; un second avis
argumenté a dit `light` et **avait tort**. Une justification écrite n'aurait
distingué aucun des deux.

## Vérification

Pas de test comportemental possible (prose de prompt). [[SKILL-03]] livre le runner
et les tests de **forme** ; ce ticket doit les laisser verts, en particulier F3
(placeholders déclarés) puisque D2 touche les substitutions du template relecteur.

Vérification de fond = **le prochain run réel de la gate**, dont le registre D1 est
précisément l'instrument de mesure.

## Hors périmètre

- La barrière E1/E2/E3 : validée sur SEO-39, le finding (b) est correctement remonté
  au lieu d'être tranché en solo. **Ne pas y toucher.**
- Le `git status` avant/après, le spawn sans `isolation`, le template figé,
  l'assertion de localisation : tous validés en réel sur deux runs. Inchangés.
- Le méta-relecteur (« `deep` paie-t-il ? ») : il n'a rien de fiable à auditer tant
  que le registre D1 n'existe pas. Ticket ultérieur, après 4-5 runs mesurés.
