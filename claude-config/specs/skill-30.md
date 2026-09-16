---
id: SKILL-30
title: Baseline : depouiller les transcripts existants avant qu ils soient nettoyes
type: ticket
status: shipped
priority: should
epic: prompt-hors-skill
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-08-17
---

# SKILL-30

## Problème

L'épic `prompt-hors-skill` veut réduire le coût en tokens du cycle SDD. Démontrer
l'effet exige un « avant », et cet « avant » n'existe aujourd'hui que dans les
transcripts de sessions (`~/.claude/projects/<slug>/*.jsonl` — 117 fichiers, le plus
ancien du 19/07/2026). Ces fichiers sont **locaux, gitignorés et soumis à un
nettoyage** : sans dépouillement maintenant, l'état antérieur au changement disparaît
et l'épic ne pourra jamais montrer autre chose qu'une impression.

Ce ticket est donc le seul de l'épic à porter une **échéance** : il passe en premier.

## Décision

Un script de dépouillement **en lecture seule**, `tools/review-log/baseline.mjs`, qui
lit les transcripts et **émet un JSON structuré sur stdout**. Il n'écrit dans aucun
dépôt et ne commite rien.

L'exécution du script et le commit de son résultat dans `~/sdd-metrics` sont faits par
**l'orchestrateur**, après intégration. Ce découplage est délibéré : l'implémenteur
travaille dans un worktree et n'a donc à lire ni à écrire hors de celui-ci, ce qui
évite une question de bac à sable non tranchée à ce stade (cf. D6 du brief d'épic).

Ce qui est extrait — **uniquement ce qui est mécaniquement lisible** :

- **par session** : projet, identifiant de session, horodatage min/max, nombre de
  messages, somme des champs `usage` (`output_tokens`, `input_tokens`,
  `cache_read_input_tokens`, `cache_creation_input_tokens`), nombre d'appels de
  sous-agents et somme de leurs `subagent_tokens` ;
- **par lancement de ticket détecté dans une session** : rang du lancement dans la
  session (`spawnIndex`), taille en caractères du prompt implémenteur émis, présence ou
  absence de chacune des sections attendues du prompt, identifiant du ticket si
  extractible ;
- **`R` / `U` d'une revue** : seulement si un registre est présent et lisible dans le
  message. Sinon `null` **avec un motif**. Jamais inféré, jamais complété, jamais 0 par
  défaut — un compteur absent et un compteur nul ne sont pas la même information.

## Portée

- `tools/review-log/baseline.mjs` — le dossier `tools/review-log/` est **créé par ce
  ticket** ; l'écrivain go-forward (SKILL-29) s'y ajoutera ensuite.
- Fonctions exportées attendues : `parseSession(raw)`, `extractSpawns(messages)`,
  `extractRegistry(text)`, `summarize(sessions)`.
- Le format de sortie suit les champs définis dans le `README.md` de `~/sdd-metrics`
  (`tokens`, `spawnIndex`, `r`, `u`).
- Robustesse exigée : une ligne corrompue n'interrompt pas le dépouillement d'une
  session, et une session illisible n'interrompt pas le lot.

## Hors-scope

- **L'écriture dans `~/sdd-metrics` et son commit** — faits par l'orchestrateur après
  intégration.
- L'écrivain go-forward (SKILL-29).
- Toute **analyse** : agrégation par dosage, médianes, conclusion sur l'utilité du
  `deep`. Ce ticket produit de la donnée, pas un avis.
- La reconstruction d'une **attribution par lentille** pour les revues passées : elle
  n'est pas dans les registres, et l'inventer serait pire que l'absence.

## Tests

Sur des **fixtures synthétiques** écrites dans `__tests__/fixtures/` — jamais sur les
transcripts réels, qui sont hors du dépôt et non reproductibles.

- `parseSession` : lignes JSON valides → messages ; **ligne corrompue ignorée sans faire
  échouer la session** ; fichier vide → session vide, pas d'exception.
- `extractSpawns` : détecte les lancements ; rend le rang dans la session ; rend la
  taille en caractères du prompt ; **une section manquante est rapportée absente, jamais
  déduite ou complétée**.
- `extractRegistry` : registre bien formé → `{ r, u }` ; registre absent → `null` + motif ;
  registre présent mais compteurs illisibles → `null` + motif (**et surtout pas 0**).
- `summarize` : somme les quatre champs `usage` ; une session sans aucun bloc `usage`
  rend des zéros **et** un drapeau `noUsage: true`, pour qu'on ne confonde pas « pas
  mesuré » avec « n'a rien coûté ».
- Bout en bout : une fixture à trois messages → JSON attendu, comparé en entier.

## Vérification

`npm test` et le typecheck du projet **verts avant commit**.

⚠️ `claude-config` place ses worktrees **hors** de son arborescence et `node_modules/` y
est gitignoré : `npm install` est un préalable **explicite** dans le worktree, pas un
no-op (cf. `CLAUDE.md` § environnement de test).

Vérification manuelle attendue dans le rapport : le script exécuté sur un transcript
réel rend un JSON, et `git status` de `~/.claude` reste **inchangé** — la lecture seule
est une propriété du livrable, pas une intention.
