---
id: SKILL-132
title: Telemetrie : attribution par role — agent.name rend custom pour tout agent-def maison, relecteur et implementeur indistinguables
type: ticket
status: wont
priority: should
---

# SKILL-132

## Problème

SKILL-78 puis SKILL-121 ont monté la télémétrie OTEL pour obtenir ce que le transcript
ne porte pas : le `cacheRead` des sous-agents, **ventilé par rôle**. La ventilation par
rôle est l'objet même du dispositif — `tools/sdd-telemetry/read.mjs` la décrit comme
« la ventilation `cacheRead` / `cacheCreation` des `query_source: subagent`, **par
`agent.name`** ».

Constat du 2026-09-13, sur 12 instantanés réellement captés (`~/sdd-metrics/telemetry/`) :
**`agent.name` vaut `custom` pour tous les agent-defs maison.** Seuls les agents
intégrés sont nommés (`Explore`, `general-purpose`). Moyen de constater :

```bash
node -e "const fs=require('fs');const d='C:/Users/gibou/sdd-metrics/telemetry/';const s=new Set();for(const f of fs.readdirSync(d).filter(x=>x.endsWith('.json')&&x.length===41)){const j=JSON.parse(fs.readFileSync(d+f,'utf8'));for(const x of j.series||[]){const a=x.attributes||{};if(a.query_source==='subagent')s.add((a['agent.name']||'(absent)')+' / '+(a.effort||'-')+' / '+(a.model||'-'))}}console.log([...s].sort().join('\n'))"
```

Rendu au 2026-09-13 :

```
custom / effort=high / claude-opus-5
custom / effort=low / claude-sonnet-5
custom / effort=medium / claude-sonnet-5
general-purpose / effort=high / claude-opus-5
```

`sdd-reviewer`, `sdd-impl-low|medium|high|xhigh|max` et `sdd-escalade` tombent donc
tous dans le **même seau**. Les seuls discriminants restants sont `model` et `effort`,
et ils ne séparent que **par accident** :

- ils ont séparé la gate de revue (`opus/high`, épinglé par l'agent-def) de
  l'implémenteur sur les cycles SKILL-124/130/131, parce que ceux-ci étaient maturés
  `sonnet/medium`. C'est ce qui a rendu la lecture de l'horloge A possible ;
- ⛔ sur un ticket maturé **`opus` + `high`**, l'implémenteur et le relecteur portent
  exactement les mêmes attributs et la coupe devient **impossible** ;
- l'**agrégateur** (4ᵉ spawn en `subagent_type: sdd-reviewer`, `steps/review-deep.md`)
  n'est séparable des trois relecteurs par **aucun** attribut, quel que soit le dosage.

Conséquence mesurée : la lecture du 2026-09-13 (orchestrateur 51 %, implémenteurs
28 %, gate 24 %) n'a été possible que par coïncidence de dosage. Elle n'est pas
reproductible sur une vague maturée `opus`.

## Décision

**Ticket écarté — `status: wont`, arbitré le 2026-09-14.** Le § Problème ci-dessus
reste **vrai** : `agent.name` vaut bien `custom` pour tout agent-def maison, et la
collision sur un ticket maturé `opus` + `high` reste possible. Ce qui a changé, c'est
que **les deux questions pour lesquelles ce ticket a été ouvert ont été répondues sans
lui**, par une coupe **temporelle** au lieu d'une coupe par attribut.

### La coupe temporelle sépare déjà les rôles, et sans perte

Les spawns de sous-agents sont **datés dans le transcript** de la session, et les
séries de télémétrie portent un `history[].at` à 10 s (temporalité `delta` : la somme
des points d'une fenêtre est exactement la consommation de cette fenêtre — vérifié,
`somme des points === series.value`). Le rôle se déduit donc de **quand** un
sous-agent tourne, pas de ce qu'il déclare être.

Mesuré le 2026-09-14 sur la session `c8ab4ec7` (SKILL-124, SKILL-130, SKILL-131 —
trois cycles `deep`), seau `subagent / custom / medium / claude-sonnet-5`, découpé par
les bornes `spawn impl → premier spawn relecteur` et `spawn correction → spawn impl
suivant` :

| | |
|---|---|
| implémenteur | **41 %** |
| correcteur neuf | **59 %** |
| **non attribué** | **0 %** |

Zéro non attribué : la coupe est **totale**, pas approximative. Et c'est la même
méthode qui a rendu la décomposition par poste de l'horloge A (gate 22-24 % sur deux
dosages opposés) et la découpe des 63 % hors fenêtre (93 % de tours SDD).

Moyen de constater, sur n'importe quelle session captée :

```bash
node -e "const fs=require('fs');const j=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));const s=(j.series||[]).find(x=>x.attributes&&x.attributes.query_source==='main'&&x.attributes.type==='cacheRead');const h=s.history||[];console.log('points',h.length,'| somme',h.reduce((a,p)=>a+Number(p.value||0),0),'| value',s.value)" "$HOME/sdd-metrics/telemetry/<sessionId>.json"
```

### Ce que ce ticket apporterait encore, et pourquoi ça ne suffit pas

De la **robustesse**, pas une capacité : ne plus dépendre d'un accident de dosage, ni
d'une jointure transcript ↔ télémétrie à refaire à chaque analyse. Réel, mais mince au
regard de son coût — et la jointure a désormais été jouée **trois fois** sans échec.

⚠️ **Et il instrumenterait peut-être ce qu'on s'apprête à retirer.** Le plan de vague
porte un arbitrage encore ouvert — « la télémétrie reste-t-elle ? » — dont l'issue A
démonte l'appareillage. Ouvrir ce ticket avant cet arbitrage était l'ordre retenu ;
l'arbitrage n'a pas eu lieu, mais la mesure l'a rendu sans objet **pour ce ticket-ci**.

### Ce qui rouvrirait la question

Un ticket neuf, pas celui-ci, et sur l'un de ces trois faits :

1. la coupe temporelle **échoue** sur un cas réel — un `non attribué` non nul, ou deux
   sous-agents du même seau qui se **chevauchent** dans le temps (aujourd'hui ils sont
   séquentiels par construction du cycle : un spawn de relecteur sépare l'implémenteur
   du correcteur) ;
2. la mesure devient **continue** et non plus ponctuelle — auquel cas refaire la
   jointure à chaque lecture cesse d'être tenable ;
3. Claude Code se met à renseigner `agent.name` pour les agent-defs maison, ce qui
   rendrait ce ticket **caduc** plutôt que résolu. Constatable par la commande
   d'inventaire du § Problème.

## Portée

— **sans objet** : ticket écarté, voir § Décision.

## Hors-scope

— **sans objet** : ticket écarté, voir § Décision.

## Tests

— **sans objet** : ticket écarté, voir § Décision.

## Vérification

— **sans objet** : ticket écarté, voir § Décision.

## Matière pour la maturation (non arbitrée)

⚠️ **La première question à trancher n'est pas technique : ce ticket a-t-il un objet ?**
Le plan de vague porte un ticket de **nettoyage** qui prévoit de retirer tout
l'appareillage de télémétrie une fois l'horloge A lue — et elle **l'a été** le
2026-09-13. Investir dans l'attribution n'a de sens que si la télémétrie **survit** à ce
nettoyage, c'est-à-dire si on veut continuer à chiffrer les autres postes :

- la part du **correcteur neuf** (Étape 6.5) dans les 44 % de l'implémenteur — aujourd'hui
  indistinguable, les deux étant `sonnet/medium` ;
- la part **maturation vs conversation** dans les 63 % de l'orchestrateur hors fenêtre de
  cycle — le plus gros poste identifié, et le seul qu'aucun ticket ne regarde.

Si la réponse est « on arrête de mesurer », ce ticket est **caduc** et se ferme en `wont`.
Le trancher **avant** d'écrire une portée.

**Pistes, à vérifier avant de prescrire — aucune n'a été ouverte.**

- `agent.name` est posé par Claude Code, pas par ce dépôt : vérifier d'abord s'il existe
  une clé de configuration qui le rend plus spécifique, ou un attribut voisin non lu par
  `read.mjs`. ⛔ Ne pas présumer que le trou est chez nous.
- À défaut, la séparation doit venir d'ailleurs : le **rapprochement temporel** avec les
  spawns du transcript (les fenêtres de chaque sous-agent sont datées côté orchestrateur,
  cf. la découpe du 2026-09-13 qui a séparé « dans la fenêtre de cycle » de « hors
  fenêtre » à partir des `history[].at` à 10 s). C'est une **jointure**, pas un attribut :
  elle vit dans le lecteur, pas dans le collecteur.
- ⚠️ `collector.mjs` et `read.mjs` portent un garde scopé en dur (`aucun lanceur de
  processus : ni import, ni appel`, `__tests__/sdd-telemetry-coherence.test.js`) — vérifier
  ce qu'il autorise avant de déplacer de la logique dans l'un des deux.
- L'invariant du dossier reste dû : **une absence de mesure reste une absence, jamais un
  zéro** (`read.mjs`, § états `captured` / `not-captured` / `undetermined`). Un rôle
  non attribuable rend `null` avec son motif, jamais une part inventée.

**Ce que ce ticket ne doit pas faire** : re-mesurer l'horloge A. Elle est lue, son
résultat est acquis (orchestrateur dominant, gate à 24 %), et SKILL-125 est dégelé sur
cette base.
