---
id: SKILL-170
title: sdd-run-ticket : sortir du skill le texte de référence (agents parallèles, cas d'usage)
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-15
---

# SKILL-170

## Problème

Le coût d'un cycle SDD est dominé par la **relecture du contexte**, pas par ce qu'on y
ajoute. Sur toute la télémétrie de `sdd-metrics` (constat du 2026-10-14 : somme de
`claude_code.token.usage` par `attributes.type` sur `~/sdd-metrics/telemetry/*.json`),
`cacheRead` = 7,70 G tokens, `cacheCreation` = 206 M, `output` = 36 M, `input` = 2,3 M —
pondéré aux ratios tarifaires usuels (×0,1 / ×1,25 / ×5 / ×1), environ 64 % / 21 % /
15 % / 0 % du coût. Un texte coûte donc par **taille × durée de séjour** dans le
contexte.

`commands/sdd-run-ticket.md` pèse 117 Ko (`wc -c`) et `/sdd-run-lot` le **réinjecte à
chaque ticket** (invocation par l'outil `Skill`, `commands/sdd-run-lot.md` ligne 14).
Deux de ses sections ne sont jamais exécutées — ce sont de l'explication :

- `## Note sur les agents parallèles` — 7,4 Ko ;
- `## Cas d'usage typique` — 2,3 Ko.

(tailles : `awk` par titre `## `, octets ligne + saut.)

## Décision

À trancher à la maturation ; orientation discutée le 2026-10-14 :

- déplacer ces deux sections hors du skill (spec du skill ou doc dédiée), le tronc
  gardant un lien d'une ligne ;
- c'est le **premier** ticket de la série SKILL-170..174 parce qu'il est sans risque
  d'étape sautée (rien ne s'y exécute) et qu'il rode le **repointage des tests** :
  35 fichiers de `__tests__/` lisent `sdd-run-ticket.md` (`grep -rl` au 2026-10-14) —
  ceux qui citent ces sections doivent viser leur nouveau domicile.

Gain attendu : ~9,7 Ko par ticket et par réinjection (≈ 2 800 tokens, estimé à
~3,5 caractères/token — à mesurer, pas à recopier).

Contexte de la série : SKILL-171 (branches conditionnelles), SKILL-172 (quoi/pourquoi),
SKILL-173 et SKILL-174 (même traitement sur `/mature`).

## Portée

Tranché à la maturation (2026-10-15) :

- **D1 — domicile : un dossier neuf `docs/`, fichier `docs/sdd-run-ticket.md`**,
  nommé d'après le skill qu'il documente. Pas `steps/` : `steps/` est lu par
  l'orchestrateur **pendant** un cycle, sous un plafond (`PLAFOND_STEPS`) et des
  gardes d'autonomie (O1 de `__tests__/commands-shape-coherence.test.js` : un
  `steps/*.md` ne nomme jamais `sdd-run-ticket.md`) que le texte déplacé ne
  satisfait pas — la Doctrine cite `commands/sdd-run-ticket.md` en toutes
  lettres (constat : `grep -n "sdd-run-ticket.md" commands/sdd-run-ticket.md`
  après la ligne `## Note sur les agents parallèles`). Pas la spec du skill non
  plus : une spec livrée est un compte rendu daté, et la Doctrine est un texte
  **vivant**, renvoyé comme domicile par `commands/sdd-run-lot.md`.
- **D2 — déplacement verbatim**, titres compris, sauf le seul sous-titre
  `### Variante cross-repo` et son pointeur (D3). Aucune reformulation du
  contenu : ce ticket rode le déplacement et le repointage, pas une réécriture.
- **D3 — le pointeur `### Variante cross-repo` sort du skill sans être recopié.**
  Il ne fait que pointer vers l'exemple cross-repo, qui vit déjà dans
  `steps/cross-repo.md`, § « Variante cross-repo » — fichier que le mode
  cross-repo lit de toute façon à l'Étape 4.5. Dans `docs/sdd-run-ticket.md`, il
  est remplacé par une phrase d'une ligne qui nomme ce fichier et ce §. La
  phrase de l'Étape 4.5 du skill (« l'exemple de la Variante cross-repo — vit
  dans `steps/cross-repo.md` », `grep -n "Variante cross-repo"
  commands/sdd-run-ticket.md`) reste vraie et n'est pas touchée.

Gestes, dans le dépôt `claude-config` (`$HOME/.claude`) :

1. **Créer `docs/sdd-run-ticket.md`.** Il s'ouvre sur un en-tête court : ce que
   c'est (texte de référence de `/sdd-run-ticket`, jamais exécuté par un cycle,
   sorti du skill par SKILL-170), puis un paragraphe contenant le mot
   « Substitutions » qui déclare, entre backticks, chaque placeholder
   `<ALL_CAPS>` d'au moins 4 caractères que le texte déplacé cite — au moins
   `<WORKTREE_IMPL>` et `<SHA_IMPL>` à la maturation, mais la liste qui fait foi
   est celle que rend le garde F3 (geste 5) sur le fichier, pas celle-ci. Puis,
   dans cet ordre : `## Cas d'usage typique` (transcrit same-repo, sans
   `### Variante cross-repo`, remplacé par la phrase de D3) et
   `## Note sur les agents parallèles` avec sa sous-section
   `### Doctrine de frontière de session`, verbatim (D2). Les deux sections sont
   les deux dernières `## ` du skill (constat : `grep -n '^## '
   commands/sdd-run-ticket.md`) : le bloc à déplacer va de la ligne
   `## Cas d'usage typique` à la fin du fichier, séparateur `---` qui le précède
   compris.
2. **`commands/sdd-run-ticket.md`** — retirer ce bloc ; à sa place, après
   `## Règles strictes`, une section `## Référence hors du skill` d'au plus
   **4 lignes non vides** sous le titre : le chemin
   `$HOME/.claude/docs/sdd-run-ticket.md` (jamais `~/`, que le garde D2 de
   `commands-shape-coherence` refuse), son contenu (exemple de bout en bout,
   note sur les agents parallèles, Doctrine de frontière de session), et sa
   condition de lecture : jamais nécessaire au déroulé d'un cycle ; à lire si
   tu tiens plusieurs tickets dans la même session. ⚠️ Le titre est neuf : c'est
   la nouvelle ancre de fin de `## Règles strictes` (geste 6, test e).
3. **`commands/sdd-run-lot.md`** — ses deux renvois à la Doctrine (préambule,
   « risque écrit dans `commands/sdd-run-ticket.md`, § Doctrine de frontière de
   session » ; § Compaction, « la § Doctrine de frontière de session de
   `commands/sdd-run-ticket.md`, son domicile ») visent désormais
   `docs/sdd-run-ticket.md`. Constat : `grep -n "frontière de session"
   commands/*.md` — deux lignes à la maturation, toutes deux dans ce fichier.
4. **Commentaires qui citent la Doctrine dans le skill** —
   `tools/review-log/baseline.mjs` (« repose la doctrine de frontière de session
   de `commands/sdd-run-ticket.md` ») et
   `__tests__/review-log-baseline-coherence.test.js` (même phrase), plus l'en-tête
   de `__tests__/session-boundary-coherence.test.js` (« vit dans
   `commands/sdd-run-ticket.md`, § « Note sur les agents parallèles » ») :
   repointés sur `docs/sdd-run-ticket.md`. Constat : `grep -rn "frontière de
   session\|agents parallèles" tools/ __tests__/` — toute ligne qui situe ce
   texte dans `commands/sdd-run-ticket.md` est à repointer.
5. **`__tests__/commands-shape-coherence.test.js`** — `docs` entre dans
   `SCAN_DIRS`, avec un paragraphe de commentaire sur le modèle de ceux de
   SKILL-25 / SKILL-54 / SKILL-97 (même raison : déplacer du texte ne doit pas
   le faire sortir en silence de F1, F2, R1, F3 et D2).
6. **Tests repointés** — énumérés au § Tests (a à g).
7. **`PLAFOND_SKILL`** (`__tests__/skill-size-ceiling-coherence.test.js`) —
   **abaissé** à la taille mesurée du skill après rédaction définitive, avec
   son entrée de commentaire datée (convention du fichier, « marge nulle » :
   précédent « ABAISSÉ » de `PLAFOND_STEPS`, SKILL-150). Mesure par
   `npx vitest run skill-size-ceiling`, jamais estimée par delta.
   `PLAFOND_STEPS` n'est pas touché : `steps/` ne reçoit rien.

## Hors-scope

- **SKILL-171 à SKILL-174** — les autres sorties de la série (branches
  conditionnelles, quoi/pourquoi, `/mature`).
- **Plafond de taille pour `docs/`** — aucun. Les plafonds existants bornent ce
  qu'un cycle **charge** (`PLAFOND_SKILL`, `PLAFOND_STEPS`, `PLAFOND_PROMPTS`,
  `PLAFOND_RULES`) ; `docs/` n'est chargé par aucun cycle, sa taille n'a pas de
  coût de contexte. Si un ticket futur y fait lire un fichier à chaque cycle,
  c'est ce ticket-là qui lui pose un plafond.
- **Specs livrées qui citent les sections déplacées** (`specs/skill-27.md`,
  `skill-28.md`, `skill-53.md`, `skill-54.md`, `skill-105.md`, `skill-134.md` —
  constat : `grep -ln "agents parallèles\|Cas d'usage typique" specs/`) : comptes
  rendus datés, non retouchés. Ce ticket déplace, il ne supersède aucune
  décision : pas de bandeau de supersession.
- **`prompts/impl-same.md`** — « agents parallèles » y désigne autre chose (pas
  de contention entre worktrees) ; hors sujet.
- **Le contenu déplacé** — aucune reformulation, aucune correction (D2), même
  là où il est daté.

## Tests

Tests d'abord, rouges avant le déplacement :

- **Fichier neuf `__tests__/reference-hors-skill-coherence.test.js`** (nommé
  d'après son sujet). Chaque cas porte en commentaire sa mutation-témoin :
  1. `docs/sdd-run-ticket.md` existe et porte `## Cas d'usage typique`,
     `## Note sur les agents parallèles` et `### Doctrine de frontière de
     session` — *mutation : supprimer l'un des titres → rouge* ;
  2. le skill ne porte plus aucun de ces trois titres, ni
     `### Variante cross-repo` — *mutation : remettre l'un d'eux → rouge* ;
  3. le skill porte `## Référence hors du skill`, qui nomme
     `docs/sdd-run-ticket.md`, en au plus 4 lignes non vides sous son titre —
     *mutations : retirer le chemin → rouge ; ajouter une 5ᵉ ligne → rouge* ;
  4. `docs/sdd-run-ticket.md` renvoie l'exemple cross-repo à
     `steps/cross-repo.md` (D3) — *mutation : retirer la phrase → rouge* ;
  5. `commands/sdd-run-lot.md` situe la Doctrine dans `docs/sdd-run-ticket.md`,
     et aucune de ses lignes ne la situe encore dans `commands/sdd-run-ticket.md`
     — *mutation : restaurer l'ancien renvoi du § Compaction → rouge* ;
  6. une ancre du corps déplacé, unique dans le skill d'avant (à constater par
     `grep -c` à l'écriture, ex. `97cfdd24`), est absente du skill et présente
     dans `docs/sdd-run-ticket.md` — *mutation : la recopier dans le skill →
     rouge*.
- **Repointages** — chaque lecture du texte déplacé vise désormais
  `docs/sdd-run-ticket.md` ; ce qui reste dans le skill reste lu dans le skill :
  - a. `session-boundary-coherence.test.js` — `readDoctrine()` et toute
    assertion sur le texte de la Note lisent le fichier `docs/` ;
    `readEtape68()` reste sur le skill ;
  - b. `review-log-wiring-coherence.test.js` (SKILL-29) — `Étapes 6.1 à 6.8` se
    cherche dans `docs/` ; `Étapes 6.2 à 6.8` reste dans le skill ; les deux
    `not.toContain` (`… à 6.7`) s'appliquent aux **deux** fichiers ;
  - c. `escalation-wiring-coherence.test.js` — `casUsage` lit `docs/`, fenêtre
    `## Cas d'usage typique` → `## Note sur les agents parallèles` ;
  - d. `recap-bandeau-gate-coherence.test.js` — même fenêtre, même fichier ;
  - e. `desuivi-only-exception-coherence.test.js` — l'ancre de fin de
    `## Règles strictes` devient `## Référence hors du skill` ;
  - f. `assertion-fenetre-coherence.test.js` — les entrées du registre qui
    recopient les lignes modifiées en c, d, e suivent, extraits verbatim ;
  - g. `commands-shape-coherence.test.js`, O1 — l'entrée `Variante cross-repo`
    sort de `SECTIONS_DEPLACEES` et de la boucle « même fichier / déjà lu » (D3 ;
    le cas 2 du fichier neuf couvre son absence du skill).
- **Inventaire de repointage, au-delà de a–g** — un `npm test` rouge désigne
  les lectures positives perdues, pas les assertions **négatives** sur le skill
  qui restent vertes à vide une fois le texte parti. Constat avant de
  conclure : pour chaque fichier de `grep -l "sdd-run-ticket" __tests__/*.js`,
  chercher les ancres du texte déplacé (titres, `Étapes 6.1 à 6.8`,
  `Constat d.orchestrateur`, `boucle en trois temps`, `vagues de 3 à 5`,
  `Une fois ce champ disponible`) ; chaque assertion trouvée qui lisait ce texte
  dans le skill vise désormais `docs/`.
- `sdd-run-lot-coherence.test.js` L6 cherche la chaîne `Doctrine de frontière de
  session` dans `commands/sdd-run-lot.md` : reste vert sans retouche (le
  geste 3 garde cette chaîne).

## Vérification

```bash
cd "$HOME/.claude" && node -e "console.log(require.resolve('vitest/package.json'))"
```

En worktree `claude-config`, `npm install` d'abord si la commande échoue
(`CLAUDE.md` global, § Environnement de test). Puis :

```bash
cd "$HOME/.claude" && npm test
```

Vert intégral. Puis :

```bash
cd "$HOME/.claude" && wc -c commands/sdd-run-ticket.md docs/sdd-run-ticket.md
cd "$HOME/.claude" && grep -rn "Note sur les agents parallèles\|Cas d'usage typique\|Doctrine de frontière de session" commands/ steps/ prompts/ rules/ tools/
```

Le gain réel (octets retirés du skill) est rapporté **mesuré** dans le rapport,
pas l'estimation du § Décision. Le `grep` ne rend que des lignes de
`docs/sdd-run-ticket.md`, ou des renvois qui le nomment.

## Escalades (D10)

### E1 (déclaration première passe) — l'inventaire des points d'arrêt n'est pas nommé par le § Portée
→ Traitée sur place (2026-10-15).

- **Le défaut.** D3 (§ Portée) fait sortir du skill le pointeur
  `### Variante cross-repo`, sans recopie. Mais `tools/sdd/points-d-arret.json`
  (SKILL-149) porte une entrée pour l'arrêt de ce pointeur :
  `{ "fichier": "commands/sdd-run-ticket.md", "section": "### Variante cross-repo
  (ticket d'un autre repo)", "locution": "fichier, **ARRÊTE-TOI", "nature":
  "anomalie", … }`. Le § Portée n'énumère pas ce fichier parmi ses gestes, et le
  § Tests ne le cite pas parmi les repointages a–g. Pourtant, laisser l'entrée
  fait rougir `__tests__/points-d-arret-coherence.test.js` : T5 (section
  absente de son fichier) et T6 (locution introuvable). Ce n'est pas une
  contradiction entre deux clauses, c'est un consommateur omis.
- **Le choix de l'implémenteur, et pourquoi c'est le plus conservatif.** Il a
  retiré cette seule entrée du JSON, dans le commit `feat(SKILL-170)`. Le
  pointeur n'existe plus nulle part : il n'est pas recopié dans `docs/`, et
  `docs/` n'entre pas dans le `perimetre` de l'inventaire. Aucune entrée n'est
  donc à créer ailleurs. Le plancher « le périmètre ne se rétrécit jamais » porte
  sur les **fichiers**, pas sur les entrées : il reste tenu.
- **Les issues possibles, non tranchées.** (a) Entériner le retrait tel quel et
  refermer en amendant le § Portée, qui nommerait alors le JSON. (b) Faire
  entrer `docs/` dans le `perimetre` de l'inventaire : le texte de référence y
  porterait alors ses propres points d'arrêt, que ce ticket n'a pas classés.
  (c) Refermer sans amendement, au motif que le rouge de T5/T6 suffisait à
  guider le repointage.
- **Arbitrage (2026-10-15, tranché par l'utilisateur) : (a).** Le retrait de
  l'entrée est entériné. Le § Portée aurait dû compter, parmi ses gestes, le
  retrait de l'entrée `### Variante cross-repo` de `tools/sdd/points-d-arret.json`.
  Ce bandeau en tient lieu : la spec est livrée, son § Portée n'est pas réécrit.
  (b) est écartée : `docs/` ne porte aucun point d'arrêt (constat :
  `grep -n -i "arrête-toi\|stopper\|\bSTOP\b" docs/sdd-run-ticket.md` ne rend
  rien), et un texte de référence que rien n'exécute n'a pas d'arrêt à classer.
- **Diagnostic de méthode : 1.** À la maturation, le nom `Variante cross-repo` a
  été grepé dans `commands/`, `steps/`, `prompts/`, `rules/` et `__tests__/`,
  pas dans `tools/` : le porteur `tools/sdd/points-d-arret.json` n'a pas été vu.
