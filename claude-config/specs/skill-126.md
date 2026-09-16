---
id: SKILL-126
title: Carve-out d agregateur : fusionner les rapports soi-meme sous un seuil de findings
type: ticket
status: wont
priority: should
blockedBy: SKILL-122
---

# SKILL-126

## Problème

En dosage `deep`, l'Étape 6.4.5 spawne un **quatrième** agent (`subagent_type:
"sdd-reviewer"`, donc `opus`/`high`) dont le seul travail est de fusionner trois
rapports. Mesure sur les transcripts : **93 s médians, 105 lancements appariés** sur la
période, pour une gate `deep` complète de 12,3 min médians.

Le volume à fusionner est petit : **1 627 remontées brutes pour 931 uniques** sur 122
cycles `deep`, soit une médiane de 7 findings uniques par cycle.

Et l'argument d'isolement ne couvre pas cette étape : l'orchestrateur **détient déjà
les rapports bruts** — l'Étape 6.3 le lui ordonne (« Conserve les rapports **bruts** »)
et l'Étape 6.4 lui fait constater leur recevabilité, ligne `TOTAL:` comprise. Il
**reconstruit déjà** l'attribution relecteur → finding à l'Étape 6.6, à partir de la
correspondance que l'agrégateur lui rend. Ce que l'agrégateur protège réellement, c'est
que **l'implémenteur** ne sache rien du nombre de relecteurs — une propriété du prompt
de reprise, pas du fusionneur.

Cas voisin déjà relevé et non traité : quand les trois rapports rendent `TOTAL: 0`,
l'Étape 6.4.5 prescrit quand même le 4ᵉ spawn, alors que le chemin `light` porte un
carve-out explicite pour le cas sans matière.

## Décision

**Ticket écarté — `status: wont`, arbitré le 2026-09-13.** Les deux carve-outs que la
§ Matière proposait tombent, chacun pour une raison distincte, et aucun des deux ne
laisse de reste à livrer.

### Le carve-out `R = 0` ne se déclenche pas

La § Matière le donnait pour « coût nul à fermer » par symétrie avec le chemin `light`.
La symétrie n'existe pas : `light` a **un** relecteur, `deep` en a **trois décorrélés**,
et trois relecteurs ne rendent quasiment jamais tous les trois `TOTAL: 0`. Constaté sur
les fiches de `~/sdd-metrics/cycles` (champ `r`), 251 fiches couvrant 2026-08-20 →
2026-09-13 :

```bash
cd ~/sdd-metrics/cycles && node -e "const fs=require('fs'),p=require('path');const a=[];for(const m of fs.readdirSync('.'))for(const f of fs.readdirSync(m))a.push(JSON.parse(fs.readFileSync(p.join(m,f),'utf8')));const d=a.filter(x=>x.dosage==='deep'),l=a.filter(x=>x.dosage==='light');console.log('deep',d.length,'r=0',d.filter(x=>x.r===0).length,'| min r>0',Math.min(...d.filter(x=>x.r>0).map(x=>x.r)),'| light',l.length,'r=0',l.filter(x=>x.r===0).length)"
```

| Constat au 2026-09-13 | Valeur |
|---|---|
| cycles `deep` | 136 |
| dont `R = 0` | **1** (`2026-09-06-SKILL-115`, 3 relecteurs) |
| dont `R = 1`, `2` ou `3` | **0** — le plancher effectif de `R` en `deep` est `4` |
| cycles `light`, dont `R = 0` | 115, dont **9** (7,8 %) |

Une branche de plus dans `steps/review-deep.md` et une assertion de plus dans
`__tests__/aggregator-wiring-coherence.test.js` pour 93 s économisées **une fois sur
136 cycles** : le coût d'entretien de la garde dépasse ce qu'elle rachète. La gêne
réelle que ce cas produit — le skill prescrit un geste vide quand il tombe — reste une
gêne de lecture, pas un coût de cycle.

### Le carve-out « fusion par l'orchestrateur sous un seuil » n'a pas de seuil utile

La § Matière exigeait de **dériver** le seuil de la distribution réelle plutôt que de
poser un nombre plausible. Dérivé par la même commande que ci-dessus (champ `r`,
136 cycles `deep`), il n'existe pas :

| Seuil candidat | Couverture |
|---|---|
| `R ≤ 5` | 6 cycles — 4,4 % |
| `R ≤ 6` | 14 cycles — 10,3 % |
| `R ≤ 9` | 34 cycles — 25,0 % |
| médiane de `R` | **13** |

⚠️ Le § Problème ci-dessus cite « une médiane de 7 » : 7 est la médiane des findings
**uniques** (`U`), c'est-à-dire du *résultat* de la fusion, pas de sa *matière*. La
matière à fusionner a pour médiane 13. Et la déduplication est réelle jusqu'en bas de
la distribution (`4→2`, `6→2`, `6→4`) : il n'existe aucun palier « presque rien à
fusionner ».

Donc soit le seuil est bas et ne rachète presque aucun spawn, soit il est assez haut
pour rapporter et l'orchestrateur fusionne 9 à 13 findings dont il atteste lui-même.

### Le motif que le § Problème ne traite pas

Le § Problème réfute **un** des trois motifs de [SKILL-26](skill-26.md) — l'isolement —
et il a raison sur ce point : l'agrégateur ne lit aucun code non plus
(`prompts/aggregator.md`, « Tu ne relis aucun code »), il déduplique sur du texte. Mais
le troisième motif de SKILL-26 est intact et n'est mentionné nulle part ici : *« `R` et
`U` sont annoncés par celui qui les produit […] il atteste d'une opération dont il est
l'auteur »* — le trou que SKILL-06 a fermé un étage plus bas. Les deux contrôles
bloquants de `steps/review-deep.md` (« aucun brut perdu », « aucun unique perdu »)
existent pour détecter qu'un **tiers** a silencieusement jeté un finding ; confiés au
fusionneur lui-même, leur comptage reste mécanique mais leur pouvoir de détection
disparaît. Rouvrir ce carve-out suppose donc de superséder SKILL-26 sur le fond —
bandeau de supersession sur son § Décision, et amendement de l'assertion de
`__tests__/aggregator-wiring-coherence.test.js` qui verrouille que « la prescription de
fusion a disparu du skill ».

### Ce qui rouvrirait la question

Un ticket neuf, pas celui-ci : la distribution des `R` change (la commande ci-dessus se
rejoue), **ou** l'attestation cesse d'être un obstacle parce qu'un tiers mécanique
vérifie la fusion sans être son auteur.

## Portée

— **sans objet** : ticket écarté, voir § Décision.

## Hors-scope

— **sans objet** : ticket écarté, voir § Décision.

## Tests

— **sans objet** : ticket écarté, voir § Décision.

## Vérification

— **sans objet** : ticket écarté, voir § Décision.

## Matière pour la maturation (non arbitrée)

**Deux carve-outs candidats, à trancher séparément — ils n'ont pas le même risque.**

1. **R = 0** (les trois rapports vides). Aucune matière, aucun arbitrage possible : le
   spawn est un travail mort. Coût nul à fermer, et c'est la symétrie du carve-out que
   le dosage `light` porte déjà.
2. **R sous un seuil** (fusion par l'orchestrateur). Là il y a un vrai arbitrage : le
   seuil, et ce que l'orchestrateur a le droit de faire. Ne pas poser un nombre « qui
   semble raisonnable » — le dériver de la distribution réelle des `R` par cycle, que
   les fiches de `~/sdd-metrics/cycles` portent (champ `r`).

**Ce qui doit survivre au carve-out, et se vérifie dans le fichier.**

- `prompts/aggregator.md` impose une **correspondance** `Rapport → unique` dont
  l'Étape 6.6 se sert pour peupler la colonne « Relecteur » : « elle est calculable,
  pas devinable ». Un orchestrateur qui fusionne doit produire la même matière.
- Les findings partent chez le correcteur **verbatim, sans attribution ni comptage**
  (Étape 6.5). Une fusion faite par l'orchestrateur ne doit pas ré-injecter ce qu'elle
  vient de calculer.
- Les compteurs `R` et `U` du registre, et le contrôle `rAtLeastU` de la fiche de
  mesure, restent dus.
- Les chemins de rapport de l'Étape 6.3 sont **par relecteur, jamais communs**, avec un
  suffixe **neuf à chaque exécution** : un carve-out qui ne lit plus ces fichiers ne
  doit pas laisser croire qu'on peut les mutualiser.

**Interaction avec SKILL-122.** Le corps de l'Étape 6.4.5 vit déjà hors du skill, dans
`steps/review-deep.md` — l'aller-retour (corps là-bas, bloc d'appel ici) est voulu et
annoncé par une phrase du skill. Le ticket écrit donc dans les **deux** fichiers ;
`blockedBy: SKILL-122` parce que le second sera réorganisé d'ici là.

**Contrainte de séquence.** À la fin, le dosage `deep` doit tourner de bout en bout,
carve-out engagé comme non engagé.
