---
id: SKILL-194
title: sdd-metrics : mesurer les relectures de cache des sous-agents (subagentCacheReadTokens toujours null)
type: ticket
status: maturing
priority: should
kind: bug
---

# SKILL-194

## Symptôme

Les fiches de cycle de `~/sdd-metrics/cycles/` ne mesurent pas ce que relisent les
sous-agents (implémenteur, relecteurs, escalade). Sur les 330 cycles `whereismycard`
d'octobre 2026, `tokens.subagentCacheReadTokens` vaut `null` **330 fois sur 330** :

```bash
cd ~/sdd-metrics/cycles/2026-10 && python -c "import json,glob; r=[json.load(open(f,encoding='utf-8')) for f in glob.glob('*.json')]; r=[x for x in r if x.get('project')=='whereismycard' and x.get('tokens')]; print(len(r), sum(x['tokens'].get('subagentCacheReadTokens') is None for x in r))"
```

Ce n'est pas un détail de comptage : c'est le premier poste de coût des gros lots.
Relevé à la main dans les transcripts des sous-agents (`<session>/subagents/agent-*.jsonl`,
somme de `cache_read_input_tokens` dédoublonnée par `message.id`), sur les lots
whereismycard du 21 au 24 octobre 2026 :

| Lot | Orchestrateur | Implémenteurs | Relecteurs |
|---|---|---|---|
| DECK-PAGE-102 + 105 + 110 | 158 M | 189 M | 30 M |
| DECK-PAGE-129 + 121 + COMBO-30/31 | 163 M | 137 M | 36 M |

`subagentReportedTokens` (le seul compteur de sous-agent rempli) ne porte que les tokens
hors cache : 0,29 M en médiane par cycle `light`, soit deux ordres de grandeur sous la
réalité. Conséquence : toute amélioration côté implémenteur ou relecteur est
**invisible** dans les mesures — c'est le prérequis de SKILL-195 et des chantiers
implémenteur qui suivront.

## Cause racine

_(à établir à la maturation)_ — pistes à constater, pas acquises : le champ existe
depuis SKILL-69 (renommage `subagentTokens`), la télémétrie OTEL de SKILL-78 devait le
remplir ; vérifier ce que l'écrivain de mesures (SKILL-29) lit réellement, et si les
transcripts `subagents/` sont accessibles au moment où la fiche s'écrit.

## Correction attendue

`subagentCacheReadTokens` (et `subagentCacheCreateTokens`) remplis pour chaque cycle,
par rôle comme `subagentReportedTokensByRole`, en `session-to-date` et à l'instant du
spawn (`tokensAtSpawn`), pour que le coût d'un cycle se calcule par différence comme
celui de l'orchestrateur.

## Portée

_(à remplir)_

## Tests

_(à remplir)_

## Vérification

_(à remplir)_
