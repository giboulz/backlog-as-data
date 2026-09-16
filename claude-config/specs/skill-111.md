---
id: SKILL-111
title: Etape 6.5 de sdd-run-ticket : inverser — correcteur neuf en mode nominal, SendMessage retire
type: ticket
status: shipped
priority: should
kind: feature
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-05
---

# SKILL-111

## Problème

L'Étape 6.5 de `commands/sdd-run-ticket.md` prescrit un verbe unique pour reprendre
l'implémenteur après la gate : `SendMessage`. Ce verbe **n'existe pas** sur la seule
surface de travail de l'utilisateur (application Claude Code de bureau, Windows).

Moyen de le constater, depuis une session de cette surface :

- `ToolSearch` avec la requête `select:SendMessage` rend `No matching deferred tools
  found` — le verbe n'est ni chargé ni différé ;
- `ListAgents` ne rend que les **sessions paires**, jamais les sous-agents de la
  session : la voie d'adressage que la description de l'outil `Agent` documente
  (« Use SendMessage with the agent's ID or name ») n'a pas de destinataire ;
- aucune configuration ne le refuse : ni `disallowedTools` ni entrée `deny` le
  concernant dans `~/.claude/settings.json`, et le projet n'a pas de
  `.claude/settings.json`. Ce n'est donc pas une permission, c'est une absence.

Le harnais est incohérent avec lui-même : `Agent` et `ListAgents` renvoient tous
deux à `SendMessage` dans leur propre description, mais le verbe n'est pas livré.

**Deux formes du symptôme**, documentées par
`memory/candidates/candidate-sendmessage-desactive-casse-la-reprise.md` :

| Forme | Ce que voit l'orchestrateur |
|---|---|
| refus annoncé | `No such tool available: SendMessage. SendMessage is disabled for this session, in subagents as well as here.` |
| **absence muette** | rien — le verbe n'est pas dans l'inventaire |

La seconde ne laisse aucun message à reconnaître. Un garde-fou qui chercherait la
chaîne `disabled for this session` ne se déclencherait jamais.

**Pourquoi ça casse là et nulle part ailleurs.** L'Étape 6.5 est le seul point du
skill dont le mécanisme n'a qu'un verbe : les Étapes 6, 6.3 et 6.4.5 passent toutes
par `Agent`, disponible. Et le skill **verrouille** ce point unique
(`commands/sdd-run-ticket.md`, § Étape 6) : « Garde l'identifiant de l'agent : tu le
reprendras à l'Étape 6.5 avec `SendMessage`, et c'est cette reprise — contexte
intact — qui **remplace** le rechargement complet d'un correcteur neuf. » Le repli
est nommé pour être écarté ; il n'est écrit nulle part comme légitime.

**Le coût de l'arrêt y est maximal.** Les règles du skill disent « si une étape
échoue → stopper ». Appliqué à 6.5, l'état laissé est : ticket `wip`, implémentation
commitée, **findings constatés et non disposés** (le travail des relecteurs, payé,
jeté), registre de l'Étape 6.6 inécrivable faute de colonne « dispositions »,
worktree monté et orphelin.

**Ce qui se pratique déjà, sans être écrit.** Le candidat recense ≥ 3 sessions et
≥ 4 cycles menés au bout par un implémenteur **neuf** relancé sur le même worktree
(SKILL-95, SKILL-108, SKILL-109, SKILL-110, plus NAV-14 par une autre voie). Aucun
registre de l'Étape 6.6 n'en porte trace : le dispositif tourne en régime non écrit
et ses propres artefacts ne le disent pas.

**Ce que le repli perd réellement — moins que 6.5 ne le prétend.** Le message de
reprise ordonne lui-même de relire le mode d'emploi EN ENTIER « plutôt que de te
fier à ta mémoire » : le mode d'emploi n'est donc pas ce qu'un agent neuf perd. Les
choix d'interprétation sur spec ambiguë sont, eux, déjà sur disque — `prompts/impl-same.md`,
§ « Si tu te trouves bloqué » : « choisir l'interprétation la plus conservative,
**documenter le choix dans le commit** » —, donc relisibles par `git log` dans le
worktree. Reste un angle mort étroit : un arbitrage délibéré qui ne relève ni d'une
ambiguïté (→ commit) ni d'une contradiction (→ § « Escalade de spec (première
passe) » du rapport) arrive au correcteur sans son motif.

## Décision

**Inverser.** Le correcteur **neuf** devient le mode nominal de l'Étape 6.5, et
`SendMessage` sort du skill.

Pas de dispositif à deux voies. Une branche jamais empruntée sur la seule surface de
travail réelle se dégrade sans témoin — c'est l'argument que le skill oppose déjà
lui-même à la recopie des modes d'emploi (§ Étape 6 : « passé le 10ᵉ lancement d'une
session, perdait 30 % de sa masse … sans que rien ne le signale ») —, elle ferait
passer la seule voie réelle pour un mode dégradé, et elle laisserait le point unique
de défaillance en place avec un filet.

L'angle mort nommé au § Problème se ferme par une rubrique **arbitrages délibérés**
dans le rapport de l'Étape 6, que l'orchestrateur détient déjà et repasse au
correcteur. Cela ne perce aucune barrière : l'interdit d'attribution de l'Étape 6.5
porte sur les **relecteurs** (« sans attribution ni comptage »), pas sur le propre
rapport de l'implémenteur.

## Portée

**Contrainte transverse, à traiter d'abord — les trois plafonds de taille sont à
marge zéro.** Constaté le 2026-09-04 par :

```bash
cd "$HOME/.claude" && for f in commands/sdd-run-ticket.md; do LC_ALL=C tr -d '\r' < "$f" | wc -c; done
cd "$HOME/.claude" && t=0; for f in prompts/*.md; do t=$((t+$(LC_ALL=C tr -d '\r' < "$f" | wc -c))); done; echo "$t"
cd "$HOME/.claude" && s=0; for f in steps/*.md; do s=$((s+$(LC_ALL=C tr -d '\r' < "$f" | wc -c))); done; echo "$s"
```

`commands/sdd-run-ticket.md` = 100203 pour `PLAFOND_SKILL` = 100203 ; `prompts/` =
60435 pour `PLAFOND_PROMPTS` = 60435 ; `steps/` = 10525 pour `PLAFOND_STEPS` = 10525
(constantes dans `__tests__/skill-size-ceiling-coherence.test.js`). Aucun octet
disponible nulle part. ⛔ Ces cinq valeurs sont l'**état constaté à la maturation**,
pas des données de spec : `commands/` et `prompts/` sont écrits par d'autres tickets
entre cette maturation et l'implémentation. La règle d'allocation est **re-mesurer
par les commandes ci-dessus au moment d'implémenter**, poser chaque plafond à la
taille constatée **après** écriture, et ne relever que les plafonds effectivement
franchis.

1. **`commands/sdd-run-ticket.md`, § Étape 6.5** — remplacer le message de reprise
   `SendMessage` par un **bloc d'appel** `<!-- APPEL:impl-fix -->` sur le modèle des
   blocs existants : outil `Agent`, `subagent_type` du palier du ticket, `model` du
   ticket, **sans `isolation`**, `run_in_background: true`, sur `<WORKTREE_IMPL>`.
   Le bloc pointe vers le mode d'emploi (jamais recopié), transmet les findings
   verbatim, et porte la clause « si tu ne peux pas lire ce fichier, arrête-toi ».
   Liste de substitutions **fermée**, comme les autres blocs. Contenu ≤ 25 lignes
   (contrainte D9 déjà assertée par `__tests__/impl-templates-coherence.test.js`,
   § 7). Les clauses de l'étape qui ne dépendent pas du verbe sont **conservées** :
   verbatim, sans attribution ni comptage, `U = 0` → pas de relance, attente
   bloquante de la table de dispositions, un seul tour.

2. **`commands/sdd-run-ticket.md`, § Étape 6** — retirer le paragraphe « Garde
   l'identifiant de l'agent … `SendMessage` … remplace le rechargement complet d'un
   correcteur neuf » (ligne 541 à la maturation ; l'ancre est la chaîne
   `SendMessage`, pas le numéro de ligne). Ce qu'il faut retenir devient
   `<WORKTREE_IMPL>` et le nom du mode d'emploi envoyé — les deux valeurs que le
   bloc du point 1 substitue.

3. **`prompts/impl-same.md` et `prompts/impl-cross.md`, § « Si tu es repris avec des
   findings »** — préambule **commun aux deux fichiers** distinguant deux régimes :
   *repris en contexte* et *relancé à neuf*. Pour le régime neuf : l'implémentation
   est **déjà commitée** (ne pas la refaire), le worktree est **déjà monté**, il n'y
   a **pas** de rebase, et les motifs des choix d'interprétation conservatifs se
   relisent par `git log` sur le ou les commits d'implémentation.

4. **`prompts/impl-same.md` uniquement** — dire explicitement que la sonde
   d'isolation `.agent_worktree_probe_` **ne s'applique pas** au régime « relancé à
   neuf » : le lancement se fait sans `isolation`, la sonde ne trouverait rien.
   C'est le fait faux que le contournement de NAV-14 avait dû neutraliser à la main.
   ⚠️ Ancre propre au mode « même repo » : `impl-cross.md` ne porte pas cette sonde
   (`__tests__/impl-templates-coherence.test.js`, § 4 et 5, l'assertent exclusive) —
   n'y écris rien qui la nomme.

5. **`prompts/impl-same.md` et `prompts/impl-cross.md`, § « Rapport final
   attendu »** — rubrique **arbitrages délibérés**, optionnelle, absente si rien à
   déclarer : les choix de conception faits sciemment et **non** couverts par les
   deux canaux existants (spec ambiguë → message de commit ; spec contradictoire →
   § « Escalade de spec (première passe) »). Ancre **commune** aux deux fichiers.

6. **`commands/sdd-run-ticket.md`, § Étape 6.6** — une ligne du gabarit de registre
   attestant le **régime de correction** employé. Sans elle, l'inversion reste
   invisible dans les artefacts du cycle, ce qui est le défaut constaté au
   § Problème.

7. **`__tests__/skill-size-ceiling-coherence.test.js`** — relever les plafonds
   effectivement franchis, chacun avec son **commentaire de re-mesure daté** selon
   la convention déjà en place dans ce fichier (motif de la hausse, valeur
   précédente, ticket). ⛔ Explicitement dans cette portée, et non conventionnel :
   `rules/maturation.md`, § Portée conventionnelle, classe « rehausser un plafond de
   taille » parmi ce qui **reste** dans le § Portée, condition 3 — scinder, réduire
   ou escalader sont des alternatives réelles.

8. **`__tests__/impl-templates-coherence.test.js`** — enregistrer
   `<!-- APPEL:impl-fix -->` dans le registre des blocs d'appel (celui qui porte
   déjà `APPEL:impl-same`, `APPEL:impl-cross`, `APPEL:reviewer-light`,
   `APPEL:reviewer-deep`), pour qu'il hérite des assertions génériques : fence à
   quatre backticks, ≤ 25 lignes, nomme son mode d'emploi, dit quoi faire s'il ne
   peut pas le lire.

## Hors-scope

- **Créer un troisième mode d'emploi** (`prompts/impl-fix.md`). Arbitré : deux
  fichiers, un régime de plus dans chacun (points 3 à 5). Un troisième fichier
  ajouterait un accusé de lecture, une entrée de registre de test et de la masse à
  un dossier déjà à marge zéro, pour une conduite qui est à 90 % celle des deux
  existants.
- **Rétablir ou contourner `SendMessage`.** En particulier, ne pas lui substituer
  `mcp__ccd_session_mgmt__send_message` : son schéma adresse une **session** par
  `session_id`, jamais un sous-agent, et sa propre description dit « *not to
  orchestrate background work* ».
- **`candidate-reprise-agent-refusee-transitoirement`** — le refus transitoire
  d'`Agent` / `isolation` (« worktree could not be verified »). Friction distincte,
  qui porte sur un autre verbe et **survit** à l'inversion : le skill ne distingue
  toujours pas un échec transitoire d'une panne dure. Ticket séparé.
- **`candidate-sdd-orphan-cycle-resume`** (Étape 1.5, cycle dont la session
  d'origine est morte) — le bloc du point 1 le rend mécaniquement traitable, mais
  **aucune clause de l'Étape 1.5 n'est écrite ici** : la reprise d'un cycle orphelin
  reste sans procédure.
- Les Étapes 6.1 à 6.4.5 (relecteurs, agrégateur, dosage `light`/`deep`), l'Étape
  6.6.5 (escalades) et l'Étape 6.7 (`/send`) — **aucune modification**.

## Tests

Fichier neuf : `__tests__/impl-fix-wiring-coherence.test.js` — nommé d'après son
sujet (le câblage du correcteur), pas d'après le ticket. Il porte les cas 1 à 7.
Les cas 8 et 9 étendent des fichiers existants.

1. `commands/sdd-run-ticket.md` ne contient **plus** la chaîne `SendMessage`.
   Mutation-témoin : la réintroduire dans l'Étape 6.5 → rouge.
2. Le bloc `<!-- APPEL:impl-fix -->` existe dans `commands/sdd-run-ticket.md`, entre
   un marqueur et une fence à quatre backticks. Mutation-témoin : retirer le
   marqueur → rouge.
3. Le contenu de ce bloc ne contient **pas** la chaîne `isolation`. Mutation-témoin :
   ajouter `isolation: "worktree"` au bloc → rouge. (Motif : un `isolation` ici
   créerait un worktree parasite au lieu de corriger dans `<WORKTREE_IMPL>`.)
4. Ce bloc nomme un mode d'emploi (`impl-same.md` **ou** `impl-cross.md`, ou le
   placeholder qui les substitue) **et** contient la clause d'arrêt en cas
   d'illisibilité.
5. `prompts/impl-same.md` **et** `prompts/impl-cross.md` portent l'ancre commune du
   préambule à deux régimes, dans leur section « Si tu es repris avec des findings ».
   Mutation-témoin : la retirer d'un seul des deux → rouge.
6. `prompts/impl-same.md` contient une clause nommant `.agent_worktree_probe_` et le
   régime « relancé à neuf » ; `prompts/impl-cross.md` ne contient **pas** la chaîne
   `.agent_worktree_probe_`. Mutation-témoin : écrire la clause dans `impl-cross.md`
   → rouge (et rouge aussi dans `impl-templates-coherence.test.js` § 4 — c'est
   voulu, les deux assertions se recouvrent).
7. Les deux modes d'emploi portent la rubrique « arbitrages délibérés » sous leur
   § « Rapport final attendu », et `commands/sdd-run-ticket.md` porte la ligne de
   régime de correction dans le gabarit de registre de l'Étape 6.6.
8. `__tests__/impl-templates-coherence.test.js` — le registre des blocs d'appel
   compte `APPEL:impl-fix`, qui passe les assertions génériques § 7 (≤ 25 lignes) et
   § 8 (pointe et dit quoi faire s'il ne peut pas lire).
9. `__tests__/skill-size-ceiling-coherence.test.js` — les assertions de taille
   passent avec les plafonds re-mesurés. `PLAFOND_STEPS` reste **inchangé** : aucun
   point de la portée n'écrit dans `steps/`.

**Non-régression, cas par cas** (pas « tous, sans retouche ») :

- `__tests__/impl-templates-coherence.test.js` § 1 à 3 (les deux modes d'emploi
  existent, sections et ancres **communes**) — restent verts : les points 3 et 5
  ajoutent des ancres communes, jamais un troisième fichier.
- § 4 et 5 (ancres **exclusives** same ↔ cross) — restent verts, à la condition
  explicite du point 4 : la clause de sonde ne va que dans `impl-same.md`.
- § 6 (anti-re-duplication : le skill ne porte plus le corps d'un mode d'emploi) —
  reste vert : le bloc du point 1 **pointe**, il ne recopie rien.
- `__tests__/agent-defs-coherence.test.js` et `__tests__/effort-mapping-coherence.test.js`
  — non touchés : le `subagent_type` et le `model` du bloc reprennent ceux de
  l'Étape 6, aucun palier n'est ajouté ni renommé.
- `__tests__/dispositions-control-coherence.test.js` et les tests de registre de
  revue (`review-log-*`) — **à vérifier explicitement** : le point 6 ajoute une
  ligne au gabarit de registre, et ces fichiers assertent sur ce gabarit. Si l'un
  d'eux fige la liste des lignes, il entre dans la portée du point 6 ; le constater
  avant d'écrire, par
  `grep -rn "Contrôle : U uniques\|git status pendant la revue" __tests__/`.

## Vérification

Depuis le worktree du ticket, dans le dépôt `claude-config` (`$HOME/.claude`).

**Préalable — `node_modules`.** Les worktrees de ce dépôt vivent en
`<home>/claude-config-wt/<nom>`, **hors** de son arborescence, et `node_modules/`
est gitignoré : `npm install` y est un préalable réel, pas un no-op. Constater
d'abord, ne pas présumer :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

Échec → `npm install` dans **ce** worktree.

```bash
npm test
```

`package.json` de `claude-config` déclare `"test": "vitest run"` (constaté le
2026-09-04 par `node -e "console.log(JSON.stringify(require('./package.json').scripts))"`).
Suite **complète**, pas une sélection : les tests de cohérence de ce dépôt se
recouvrent volontairement.

Puis les deux constats que la suite ne fait pas :

```bash
grep -rn "SendMessage" commands/ prompts/ steps/
```

→ doit ne **rien** rendre (exit 1). Le cas 1 ne couvre que `commands/sdd-run-ticket.md` ;
ce grep étend le constat aux modes d'emploi et aux étapes déportées.

```bash
for f in commands/sdd-run-ticket.md; do LC_ALL=C tr -d '\r' < "$f" | wc -c; done
t=0; for f in prompts/*.md; do t=$((t+$(LC_ALL=C tr -d '\r' < "$f" | wc -c))); done; echo "$t"
s=0; for f in steps/*.md; do s=$((s+$(LC_ALL=C tr -d '\r' < "$f" | wc -c))); done; echo "$s"
```

→ chaque valeur doit **égaler** la constante correspondante de
`__tests__/skill-size-ceiling-coherence.test.js` après re-mesure, et la valeur de
`steps/` doit être identique à celle d'avant le ticket.

## Escalades (D10)

### E1 (findings 2 et 3) — le second lancement `sdd-impl-*` change le référent de la mesure de l'Étape 6.8
→ Traitée par SKILL-112 (2026-09-05).

**Findings 2 et 3 du registre de revue** (type E1), escaladés **ensemble** : ils
ont une racine unique et une seule décision les referme.

**Ce que la gate a trouvé.** Le point 1 du § Portée fait de l'Étape 6.5 un second
appel `Agent` en `subagent_type: sdd-impl-<effort>`, portant la même
`description: "SDD <TICKET-ID>"` que celui de l'Étape 6. Deux consommateurs de
`tools/review-log/write.mjs` retiennent le **dernier** lancement dont le ticket
correspond :

- `collectTranscriptMetrics`, `matching[matching.length - 1]` (l. 731) — donc
  `spawnIndex`, `prompt.length` / `prompt.sections` et `tokensAtSpawn` désignent
  désormais le **correcteur**, pas l'implémenteur. `tokens − tokensAtSpawn`, que
  `specs/skill-63.md` définit comme le coût de conduite du cycle, n'inclut plus ni
  l'implémentation ni la gate ;
- `collectConcurrency`, qui exclut `moi` **par identité d'objet** et non par ticket
  (l. 981) — donc le lancement d'implémentation du même ticket reste candidat et
  chevauche toujours : `concurrentCycles` devient non vide sur **tout** cycle où
  `U > 0`, y compris un ticket lancé seul.

Constaté par exécution du code du dépôt sur un transcript synthétique, pas déduit :
`collectConcurrency(messages, 'SKILL-111')` rend
`[{ ticket: 'SKILL-111', spawnIndex: 0 }]`. Aucun champ `unmeasured` n'est poussé :
l'enregistrement est plausible et faux.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** `tools/` ne figure dans
aucun des 8 points du § Portée ci-dessus, ni dans son § Tests. Corriger exige de
trancher **ce que la mesure doit désigner** quand un cycle nominal porte deux
lancements `sdd-impl-*` pour le même ticket — une décision de *quoi*, déjà prise en
sens inverse par des specs livrées (`specs/skill-61.md`, D2 « une relance remplace
le cycle précédent », et la disposition de sa gate qui a explicitement choisi
« par objet, pas par ticket » ; `specs/skill-63.md` pour `tokensAtSpawn`). Les deux
contournements côté skill sont fermés : le `subagent_type` est imposé par le point 1
(palier du ticket), et une `description` non reconnue donnerait `ticketId: null` —
strictement pire.

**Issues possibles, non tranchées.**

1. Discriminer dans `write.mjs` sur autre chose que le rang : marquer le lancement
   de correction (nouveau champ, ou motif de prompt), et faire retenir aux deux
   consommateurs le **premier** lancement du ticket. Coût : rouvrir D2 de SKILL-61.
2. Exclure de `collectConcurrency` les lancements de même ticket, et prendre
   `matching[0]` dans `collectTranscriptMetrics`. Coût : périme la couverture du cas
   « relance antérieure abandonnée » que la gate de SKILL-61 avait explicitement
   voulue.
3. Redéfinir les champs plutôt que le code : acter que `tokensAtSpawn` mesure
   désormais la phase de correction, et poser une **borne de rupture** dans les
   données pour que les cycles d'avant et d'après ne soient plus comparés au même
   titre. Coût : les enregistrements antérieurs à SKILL-111 deviennent une
   population distincte.

**Diagnostic de méthode** — contrôle **2** (« dérouler l'effet de bord du geste
prescrit »). Le § Portée prescrit d'insérer un appel `Agent` sans avoir ouvert ce
qui **consomme** la liste des lancements ; `extractSpawns` et ses deux
consommateurs étaient greppables depuis le nom `sdd-impl-`. La fermeture de cette
escalade n'exigera donc **pas** l'ouverture d'un ticket sur la méthode : la réponse
n'est pas `aucun`.

### E1 (findings 8 et 9, part `steps/`) — le § Tests et le § Vérification interdisent la correction que les findings exigent
→ Traitée par SKILL-113 (2026-09-05).

**Findings 8 et 9 du registre de revue** (type E1), pour leur seule part
`steps/review-deep.md` ; leurs autres sites, dans `commands/sdd-run-ticket.md`,
sont corrigés par `9784187`.

**Ce que la gate a trouvé.** `steps/review-deep.md` porte deux clauses périmées par
ce ticket : l. 29, « avant de reprendre l'implémenteur », et l. 66,
« `<FINDINGS_BRUTS>` — ce que l'Étape 6.5 passe à l'implémenteur **repris** ». Ce
fichier est lu par l'orchestrateur en dosage `deep`, **juste avant** d'exécuter
l'Étape 6.5 : il y rencontre donc le geste que ce ticket supprime, au moment précis
où il doit l'appliquer.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Le § Tests, cas 9, énonce
« `PLAFOND_STEPS` reste **inchangé** : aucun point de la portée n'écrit dans
`steps/` », et le § Vérification exige que « la valeur de `steps/` [soit] identique
à celle d'avant le ticket ». Toute correction de ces deux lignes change la taille du
dossier. Aucune rédaction ne satisfait les deux clauses à la fois sans padding
artificiel — et un padding serait précisément la valeur inventée que ce dépôt
proscrit. L'implémenteur a donc laissé `steps/` intact : 10525 octets, `PLAFOND_STEPS`
inchangé, les deux clauses tenues.

**Issues possibles, non tranchées.**

1. Amender le § Tests cas 9 et le § Vérification de cette spec, corriger les deux
   lignes de `steps/review-deep.md`, et relever `PLAFOND_STEPS` dans le même geste.
2. Laisser `steps/review-deep.md` tel quel et fermer le risque ailleurs : rendre
   l'Étape 6.5 du skill assez explicite pour qu'un orchestrateur qui a lu la ligne
   périmée n'en tire pas la mauvaise conduite.
3. Traiter `steps/review-deep.md` dans un ticket séparé, dont ce serait la seule
   portée.

**Diagnostic de méthode** — contrôle **1** (« grep le nom, pas seulement ses
porteurs connus »). Le § Vérification de cette spec ne cherche que la chaîne
`SendMessage`. Le **geste** — « reprendre l'implémenteur » — n'a jamais été grepé,
alors qu'il est le vrai objet du ticket : c'est lui qui survit dans
`steps/review-deep.md` comme dans six sites du skill. La fermeture de cette escalade
n'exigera donc **pas** l'ouverture d'un ticket sur la méthode : la réponse n'est pas
`aucun`.
