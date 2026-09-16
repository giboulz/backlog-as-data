---
id: prompt-hors-skill
type: epic
kind: chain
title: Sortir les prompts recopies du skill : invariants dans les agent-defs, findings par fichier, log de revue
phase: à-venir
started: false
abandoned: false
order: 10
objective: Supprimer la recopie verbatim de templates par l'orchestrateur, cause mesuree d'une perte de 30% du prompt implementeur (dont le protocole de tri des findings) a partir du 10e spawn d'une meme session.
residue: (à préciser)
---

# Sortir les prompts recopies du skill : invariants dans les agent-defs, findings par fichier, log de revue

## Problème / besoin fixé

`/sdd-run-ticket` demande à l'orchestrateur d'être une **photocopieuse verbatim sur un
contexte long** : à chaque ticket il recopie ~10 000 caractères de template
implémenteur (Template A ou B, lignes 601–1088 du skill), puis relaie verbatim les
findings des relecteurs. C'est un travail de fichier confié à l'attention d'un LLM.

**Mesure, session réelle** (`whereismycard / i18n-03-04-05-analyse`, 2667 messages,
18 lancements de tickets dans une seule conversation) :

```
#288  corps du skill injecté (une seule fois)   93 000 caractères
#342  spawn 1   10k  [8/8 sections présentes]
...
#1084 spawn 9   10k  [8/8 sections présentes]
#1343 spawn 10   9k  ← « Si tu es repris avec des findings » DISPARAÎT
#1409 spawn 11   8k
#1513 spawn 12   7k
#1680 spawn 13   7k
#1712 *** COMPACTION ***
#2045 spawn 14   8k  … idem jusqu'au spawn 18, section toujours absente
```

Le skill a été invoqué **une seule fois** ; les 18 spawns ont été produits par
recopie. À partir du 10ᵉ, le prompt perd 30 % de sa masse, et la section perdue porte
le **protocole de tri des findings** : les exceptions fermées E1/E2/E3, l'interdiction
de rejet silencieux, le format de la table de dispositions. Les implémenteurs 10 à 18
ont donc été repris avec des findings **sans les règles qui encadrent leur
traitement**, et aucun mécanisme ne l'a signalé.

La dégradation commence au spawn 10 (message 1343), **avant** la compaction (message
1712). La cause n'est donc pas la compaction : c'est la **distance** (~1000 messages)
entre l'injection du template et sa recopie.

**Besoin fixé** : la fidélité du prompt ne doit plus dépendre de l'attention de
l'orchestrateur. Ce qui est invariant est porté par un fichier que le sous-agent lit
lui-même ; l'orchestrateur ne transmet que les variables. Corollairement, les findings
relayés cessent d'être de la recopie, et ce que produit une revue devient de la donnée
exploitable au lieu de mourir avec la session.

**Baseline chiffrée** (état avant travaux) : `commands/sdd-run-ticket.md` = 1708 lignes
/ 92 109 octets, soit ~26k tokens à chaque invocation ; prompt d'appel de
l'implémenteur ≈ 10 000 caractères ; rapports de relecteurs relayés intégralement ;
registre publié en conversation, jamais écrit.

Coût mesuré, **dépouillement commité** dans `sdd-metrics/baseline/2026-08-17-transcripts.json`
(SKILL-30, 117 transcripts depuis le 2026-07-19) : output 13 340k · `cache_read`
**2 581,3 M** · `cache_create` 101 221k · `subagentTokens` 138,3 M, sur 108 lancements de
ticket répartis dans 38 sessions. Sur la session de référence seule : output 764k ·
`cache_read` 242,7 M · 18 lancements. Le terme dominant n'est pas le travail produit mais
le contexte **relu à chaque tour** — ~193 fois le volume d'output.

⚠️ Une première mesure de ces chiffres, faite à la main avant SKILL-30, les donnait
gonflés de **1,84×** sur la session de référence (output 1 632k, `cache_read` 435,8 M) :
elle sommait les blocs `usage` ligne par ligne, alors qu'un tour d'assistant s'écrit sur
plusieurs lignes répétant le même bloc. Le facteur varie d'une session à l'autre, ce qui
rendait toute comparaison avant/après inexploitable — défaut trouvé par la gate de revue
de SKILL-30 et corrigé avant intégration. Les chiffres ci-dessus sont dédupliqués par
`message.id`.

## Alternatives écartées

- **Forme A — comprimer le skill et le réinvoquer à chaque ticket.** Remet la distance
  à zéro et devient bon marché après compression (~6k tokens). Écartée comme correctif
  principal : c'est une **règle de conduite**, rien ne la rend obligatoire. Conservée
  comme palliatif tant que la forme C n'est pas livrée.
- **Forme B — recopier l'invariant dans dix agent-defs générés** (`sdd-impl-<mode>-<palier>`).
  Écartée : le renommage casse le registre d'agents des sessions déjà ouvertes (10-15 en
  parallèle est la norme), impose une troncature `same-repo` → `same` au point même où
  elle prétend supprimer la dérive, et contredit deux tests verts qui interdisent la
  duplication du prompt dans un agent-def.
- **Un invariant unique portant les deux modes derrière une condition.** Écartée :
  réintroduit une évaluation dans le prompt. L'acquis de SKILL-12 était de supprimer
  toute chirurgie sur le template.
- **Compteurs de revue dans le frontmatter du ticket.** Écartée : l'unité d'analyse est
  **la revue**, pas le ticket. La population serait éclatée dans N dépôts et le backlog
  produit porterait de la donnée de harnais.
- **Journal append-only mutualisé (un seul JSONL).** Écartée : 10 à 15 sessions
  parallèles → conflits de fusion et lignes perdues.
- **Mesures rangées dans `claude-config`.** Écartée : son `main` est la configuration
  **live**, et cette donnée croît sans borne dans un dépôt qu'on lit. D'où `~/sdd-metrics`.
- **Trailers de commit pour les compteurs.** Écartée : otage de la forme du commit
  d'intégration (un fast-forward n'offre aucun commit porteur).
- **Commiter le registre de revue en prose.** Écartée : le code corrigé est déjà la
  meilleure trace d'un finding corrigé, et une prose figée peut mentir (un
  `corrigé (<sha>)` gelé alors que le commit a été amendé).
- **Relayer les findings par chemins de fichiers, un par relecteur.** Écartée : donner
  `findings-1..3.md` apprend à l'implémenteur le nombre de relecteurs et le dosage, que
  l'Étape 6.5 lui retire exprès. Remplacée par l'agrégation (D6).

## Contraintes & risques archi

Décisions **transverses** : chaque ticket les respecte, aucun ne les rouvre. Elles sont
rangées ici faute de section dédiée — manque traité par un ticket `backlog-cli`.

- **D1 — L'invariant est un fichier source, pointé par le prompt d'appel.**
  `prompts/impl-same.md`, `prompts/impl-cross.md`, `prompts/reviewer.md`,
  `prompts/aggregator.md` sont **maintenus à la main**, pas générés. Les agent-defs
  restent générés et ne portent que leur `effort:` — c'est leur seul rôle. Les deux
  assertions `not.toContain('## Discipline SDD')` de `__tests__/effort-mapping-coherence.test.js`
  (:123 et :226) **restent vraies** et deviennent le garde-fou contre une
  re-duplication du prompt dans un agent-def.

- **D2 — Retirée** par l'arbitrage C1 (voir `## Challenge`). Aucune nomenclature
  d'agent-def ne change ; le registre d'agents des sessions en vol n'est pas cassé.

- **D3 — La liste des sections obligatoires est déclarée dans le TEST, pas exportée de
  la source.** Une liste exportée par le fichier qu'elle contrôle valide celui-ci contre
  lui-même : une seule édition retire la section **et** son entrée, test vert, prompt
  amputé. Chaque assertion porte en commentaire la mutation qu'elle attrape —
  convention déjà en usage dans `__tests__/impl-templates-coherence.test.js`.

- **D4 — Le prompt d'appel a une liste fermée de variables.**
  `TICKET_ID` · `ABSOLUTE_SPEC_PATH` · `EFFORT` · `WORKTREE_PATH` · `TARGET_BRANCH`
  (les deux derniers en cross-repo seulement), plus l'index attribué au relecteur en
  dosage `deep`. Le **chemin du fichier de prompt** n'est pas une variable : il est
  écrit dans l'invariant. Toute variable supplémentaire est un ticket.

- **D5 — Le registre reste autoportant sur ce qu'il atteste.** Compteurs, attribution,
  dispositions, contrôles. Il cite les findings par **titre court** ; leur texte
  intégral n'a jamais été durable et ne le devient pas.

- **D6 — Les findings sont agrégés après les relecteurs, jamais relayés par relecteur.**
  Les relecteurs finissent → un **agrégateur vierge** lit leurs fichiers, écrit une
  liste **dédupliquée et renumérotée** (sans attribution) plus une table d'attribution
  séparée. L'implémenteur reçoit la liste : il ne sait ni combien de relecteurs l'ont
  relu, ni à quel dosage. ⛔ L'agrégation ne peut pas se faire au fil de l'eau dans un
  fichier commun : le 3ᵉ relecteur lirait le 1ᵉʳ et l'indépendance des lentilles — toute
  la valeur du `deep` — serait détruite. En `light` il n'y a pas d'agrégateur : R = U.
  **Ce que l'orchestrateur calcule lui-même** (donc l'attestation tient) : `R` = somme
  des comptes annoncés par les relecteurs · `U` = nombre d'entrées de la liste agrégée,
  qu'il lit de toute façon pour la relayer · `U = disposés`, inchangé. L'agrégateur doit
  rendre une correspondance « finding brut k du relecteur j → unique i », et
  l'orchestrateur vérifie que les R bruts ont tous une destination — la discipline
  « aucun rejet silencieux », appliquée un étage plus haut.
  ⚠️ **À vérifier avant d'écrire SKILL-25** : un sous-agent en `isolation: "worktree"`
  peut-il **lire** un chemin absolu hors de son worktree, et **écrire** hors de tout
  dépôt ? Le Template A documente le refus des chemins absolus en écriture ; la lecture
  n'est pas vérifiée. La forme C en dépend.

- **D7 — Surfaces intouchables** : la sortie JSON de `preflight.mjs`, le contrat d'appel
  de `/send`, les hooks backlog, les agent-defs et leur générateur.

- **D8 — Chaque ticket est livrable seul**, et **réécrit dans son propre commit** les
  tests dont il contredit l'assertion. Non négociable : le `main` de `claude-config` est
  un checkout **live**, et un `npm test` rouge y est une panne, pas un avertissement.

- **D9 — Assertions chiffrées.** Prompt d'appel ≤ 25 lignes. Retour d'un relecteur
  ≤ 500 tokens. Taille du skill : **pas de cible inventée** — un plafond de
  non-régression **mesuré** après le retrait des templates, accroché à un test, pour que
  le fichier ne puisse pas regrossir sans que rien ne rougisse.

- **D10 — Les escalades E1/E3 s'écrivent dans la spec du ticket**, en append dans le
  corps (jamais le frontmatter), par l'orchestrateur — qui atteste écrit. **Quand** :
  après la fermeture de la gate, **avant** `/send`. **Où** : dans le worktree, jamais
  dans un checkout live. **Comment** : en commit séparé `docs(<TICKET-ID>): escalade
  E1/E3`, pour que ce qui n'est pas du code relu reste visible comme tel. Foyer
  additionnel si l'arbitrage change le cadrage : la section `## Challenge` de l'épic —
  mais la spec du ticket est le foyer par défaut, parce que `epic:` est optionnel.

- **D11 — Les mesures vivent dans `~/sdd-metrics`**, un dépôt de données dédié : chemin
  **dérivé** (jamais configuré), écrivain **no-op si le dépôt est absent** — comme le
  hook backlog no-op quand l'outil manque. Un fichier par cycle de ticket, jamais un
  journal partagé. ⛔ Pas de `backlog init` dans ce dépôt.

**Propriété de fichier** — qui **écrit** quoi, donc ce qui peut être parallélisé :

| Fichier | Écrit par |
|---|---|
| `commands/sdd-run-ticket.md` | 25 · 26 · 27 · 28 · 29 · 31 · 32 |
| `prompts/*.md` | 25 (impl + relecteur) · 26 (agrégateur) |
| `__tests__/impl-templates-coherence.test.js` | 25 |
| `__tests__/sdd-reviewer-wiring-coherence.test.js` | 25 · 27 |
| `__tests__/commands-shape-coherence.test.js` | 27 |
| `.gitattributes` | 25 (verrou LF sur `prompts/*.md`, s'il est jugé utile) |
| `tools/review-log/` | 29 |
| `~/sdd-metrics` (autre dépôt) | 29 (écrivain) · 30 (baseline) |

Sept tickets écrivent dans le même skill : **la chaîne est stricte**, une session neuve
par maillon. Seul SKILL-30 était parallélisable (livré).

**Risque de conduite** : cette chaîne modifie le skill qui l'exécute. Après SKILL-25, la
copie en contexte d'une session orchestratrice ne correspond plus au disque. Le
palliatif est la réinvocation du skill à chaque maillon — c'est-à-dire la forme A, qui
reste utile pendant la livraison de la forme C.

## Hors-scope

- **La migration des frontmatters d'effort** vers le vocabulaire officiel (231
  occurrences, tous dépôts). SKILL-27 corrige seulement la **documentation** périmée
  (l'énumération de l'Étape 2, `commands/backlog.md`) ; réécrire la donnée est un autre
  geste, dans `backlog-cli`.
- **L'analyse** des mesures. SKILL-29 écrit, SKILL-30 pose le baseline ; aucun rapport,
  aucune agrégation, aucun ajustement de dosage n'est livré ici.
- **Le taux de faux négatifs des dosages.** Les mesures disent ce que les relecteurs ont
  trouvé, jamais ce qu'ils ont manqué. `ticket` et `sha` sont là pour qu'un défaut
  découvert plus tard puisse pointer en arrière — seule contre-preuve possible.
- **La section « décisions transverses » et le verbe `blockedBy`** : dans `backlog-cli`,
  où vivent les sections d'épic (`EPIC_BRIEF_SECTIONS` est dans le bundle CLI).
- **Le nettoyage** des fichiers de findings.

## Découpage

| Ticket | Livrable | Dépend de |
|---|---|---|
| **SKILL-30** — baseline | dépouille les transcripts existants, écrit la table d'« avant » dans `~/sdd-metrics`. Le seul avec une **échéance** : les transcripts sont locaux, gitignorés et nettoyés | — |
| **SKILL-32** — `cd` local à chaque commande | l'Étape 6.7 prescrit un `cd` d'état puis des `git` nus, et interdit `-C` : faux dès que le shell réinitialise son cwd (constaté à l'intégration de SKILL-30). **Premier de la chaîne** : les six intégrations cross-repo qui suivent en dépendent | — |
| **SKILL-29** — écrivain de mesures | l'outil `tools/review-log/` : un fichier par cycle dans `~/sdd-metrics` (R, U, attribution, dosage, `spawnIndex`, tokens), no-op si le dépôt manque. Livré **tôt** pour que les tickets suivants soient mesurés | 32 |
| **SKILL-25** — `prompts/` | sort les trois templates du skill vers des fichiers pointés ; prompt d'appel = pointeur + ≤ 25 lignes de variables ; réécrit les tests contredits dans le même commit. **Correctif central** | 29 |
| **SKILL-27** — compression | retire la prose dont le piège est mort dans le code, corrige l'énumération d'effort périmée, pose le plafond de non-régression de taille | 25 |
| **SKILL-26** — findings agrégés | relecteurs → agrégateur vierge → liste dédupliquée sans attribution ; R/U et attribution vers les mesures | 27 |
| **SKILL-28** — frontière de session | la doctrine (maturation continue, run par vagues de 3–5) **dans le skill**, avec sa condition de retrait | 26 |
| **SKILL-31** — escalades E1/E3 | l'escalade et son arbitrage écrits dans la spec du ticket, selon D10 | 28 |

## Fini quand

- Aucun template recopié par l'orchestrateur : les trois prompts vivent dans
  `prompts/*.md` et le prompt d'appel ne porte que les variables de D4, ≤ 25 lignes.
- Les tests qui exigeaient la **présence** des templates dans le skill sont réécrits, et
  la suite est verte à chaque commit (D8).
- Un plafond de taille du skill, **mesuré** et accroché à un test (D9).
- Un implémenteur repris avec des findings reçoit **une liste dédupliquée sans
  attribution** ; `R`, `U` et `U = disposés` restent calculés par l'orchestrateur (D6).
- Un fichier de mesures dans `~/sdd-metrics` pour chaque cycle de ticket, y compris en
  dosage `none` (`reviewed: false`) — enregistrer l'absence de revue est un constat, pas
  un registre fabriqué.
- La table de baseline est commitée, donc la comparaison avant/après est possible même
  après nettoyage des transcripts.
- Chaque escalade E1/E3 présente dans la spec de son ticket, en commit séparé (D10).

## Challenge

Trois challengers vierges (lentilles archi · sceptique · découpage/séquencement),
R ≈ 60 remontées → **U = 17 uniques** après fusion. Chaque objection porte son issue.

### C1 — Le rejet de « réinvoquer le skill » repose sur un coût que l'épic divise par quatre (3/3)

*Objection* : l'alternative est rejetée à 26k tokens × N, or la compression ramène le
skill à ~6k : l'argument de coût s'évapore au sein de la même chaîne, et rien ne
re-évalue l'alternative contre l'état final. Une famille entière était absente :
l'invariant dans un **fichier que le sous-agent lit lui-même**.

*Arbitrage : objection juste, retenue.* L'épic passe en **forme C**. Fidélité
**structurelle** — il n'y a plus de recopie, donc plus rien à rater — sans les coûts de
la forme B. Conséquences : **D2 retirée** ; les agent-defs, le générateur et
`agent-defs-coherence.test.js` ne sont plus touchés ; les deux assertions
`not.toContain('## Discipline SDD')` cessent d'être contredites et deviennent un
garde-fou. La forme A reste le palliatif pendant la livraison.

### C2 — « mapEffortToTier jette, donc l'épic ne peut pas lancer son premier ticket » (3/3)

*Arbitrage : objection écartée, défense gardée.* Vérifié : `mapEffortToTier` n'est
appelé que par le générateur d'agent-defs et par son test — **jamais sur le chemin
d'exécution d'un ticket**. Les autres projets tournent déjà avec le vocabulaire officiel
dans leurs frontmatters (whereismycard : 84 occurrences), et `high` est déjà le nom du
palier cible. Le challenger a confondu une fonction de build avec le runtime.
*Reste réel mais mineur* : l'énumération de l'Étape 2 et `commands/backlog.md` sont
périmés, et l'incohérence reste verte parce que le test de forme compare ces deux
documents entre eux. Corrigé par SKILL-27.

### C3 — La table de propriété omet les tests qui vont rougir (3/3)

*Arbitrage : objection juste, retenue.* Inventaire vérifié et intégré à la table :
`impl-templates-coherence.test.js` (exige la présence des marqueurs `<!-- TEMPLATE: -->`),
`sdd-reviewer-wiring-coherence.test.js` (7 ancres, dont `not.toContain('general-purpose')` sur tout
le fichier), `commands-shape-coherence.test.js` (structure, énumérés, fences imbriquées),
`.gitattributes`. Sous la forme C l'inventaire est **plus petit** que ce que les
challengers annonçaient : les agent-defs et leur générateur ne sont pas touchés.

### C4 — SKILL-30 est exactement ce que l'épic rejette : une consigne adressée à l'attention (3/3)

*Arbitrage : objection partiellement juste.* Il n'existe pas de version mécanique — rien
ne peut compter de façon fiable les lancements d'une session. Ce qui est réparable est
**l'endroit** : la doctrine va dans `/sdd-run-ticket`, seul endroit dont l'audience est
concernée et déjà chargé quand la règle s'applique, au lieu du `CLAUDE.md` global payé
par tous les projets. Plus une condition de retrait écrite dans le texte, pour répondre
à « personne ne repasse la retirer quand la cause est morte ».

### C5 — SKILL-31 est infaisable comme spécifié (2/3)

*Arbitrage : objection juste, retenue.* `EPIC_BRIEF_SECTIONS` est codé dans le bundle
CLI, pas dans `commands/mature-epic.md`, et `blockedBy` existe au schéma sans verbe pour
le poser. Le ticket **sort de cet épic** et devient un ticket `backlog-cli`.

### C6 — Le relais des findings par relecteur rouvre le trou fermé par SKILL-06 (2/3)

*Arbitrage : objection juste, conception refaite.* Voir D6 : agrégation après les
relecteurs, liste dédupliquée sans attribution, R/U et attribution à part. Résout aussi
l'objection « le retour ≤ 500 tokens est incompatible avec la fusion R→U » : ce que
l'orchestrateur doit constater, il le calcule sur des données qu'il détient.

### C7 — D3 est auto-annulante (2/3)

*Arbitrage : objection juste, retenue.* La liste des sections est déclarée **dans le
test**, plus un commentaire-témoin par assertion. Voir D3.

### C8 — « < 400 lignes » ne résiste pas à l'arithmétique, et aucun seuil n'est testé (3/3)

*Arbitrage : objection juste, retenue.* Le chiffre est retiré, remplacé par un plafond
de non-régression mesuré et accroché à un test. Voir D9.

### C9 — D10 ne dit ni quand, ni où, ni comment se commite l'escalade (2/3)

*Arbitrage : objection juste, retenue.* Voir D10 : après la gate, avant `/send`, dans le
worktree, en commit séparé.

### C10 — SKILL-32 ne dit jamais dans quel dépôt vit un fichier de revue (3/3)

*Arbitrage : objection juste, retenue.* Réponse : `~/sdd-metrics`, dépôt de données
dédié (D11). Le ticket est aussi scindé en deux — l'écrivain (SKILL-29) et le baseline
(SKILL-30) — parce qu'un maillon doit être livrable seul.

### C11 — Le backfill parse une prose que l'épic supprime (2/3)

*Arbitrage : objection juste, portée réduite.* SKILL-30 ne reconstruit que ce qui est
mécaniquement lisible dans les transcripts : les blocs `usage` (tokens, exacts) et les
tailles de prompts. Les compteurs R/U des revues passées ne sont récupérés **que**
lorsque le registre est présent et lisible ; les lignes incomplètes sont marquées comme
telles, jamais complétées par inférence.

### C12 — La mesure est n=1 et le préjudice est inféré (2/3)

*Arbitrage : objection juste, défense gardée.* Le préjudice — des implémenteurs repris
sans leur protocole de tri — est constaté sur les prompts eux-mêmes, mais aucun finding
mal classé n'est exhibé. L'hypothèse concurrente « copie de copie » (l'orchestrateur
recopiant son dernier spawn plutôt que le corps du skill) n'a pas été testée et
prédirait la même courbe. C'est précisément pourquoi SKILL-29 et SKILL-30 passent
**devant** le correctif : après eux, la prochaine affirmation de ce type sera mesurée,
pas inférée.
