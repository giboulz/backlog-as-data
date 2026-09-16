---
id: SKILL-03
title: Runner de test dans claude-config + test de forme sur commands/ (angle mort de l instrument)
type: ticket
status: shipped
priority: must
exec:
  model: sonnet
  effort: think-hard
  review: deep
  matured: 2026-07-20
---

# SKILL-03 — Fermer l'angle mort de l'instrument

## Problème

Deux défauts ont vécu dans `commands/sdd-run-ticket.md` jusqu'à ce qu'**un humain
les trouve par accident**, en lançant un ticket sans rapport (PROFILE-02, 2026-07-20).

**Défaut 1 — placeholders positionnels.** Le rendu du skill substitue les
placeholders positionnels (dollar + chiffre). Deux occurrences les subissaient :

- Étape 0 du prompt sous-agent : un champ awk positionnel dans le `substr` de
  localisation du worktree → l'ID du ticket s'y substituait → `MINE` vide →
  l'agent faisait un STOP « isolation mismatch » **avant de commencer**.
- Étape 5.5 : le champ awk qui localise le checkout `main` arrivait vide → le
  `hook start` tournait **dans le mauvais répertoire, sans erreur**. Pire que le
  premier : silencieux.

**Défaut 2 — sonde à nom fixe.** `.agent_worktree_probe` sans suffixe : en
lancement parallèle, chaque agent verrouille le worktree du voisin. Leçon déjà
connue et jamais reportée dans le fichier.

Corrigés à chaud (`fix(SKILL-01)`, commit `d3fd904`). **Ce ticket traite la cause,
pas les deux instances.**

## La cause : l'instrument n'a aucune couverture

La gate de revue ([[SKILL-01]], INFRA-31) fait relire le diff de chaque ticket par
des agents vierges. Mais **le skill n'est dans le diff d'aucun ticket** : aucun
relecteur ne le lit jamais. On a outillé la relecture du code produit et laissé
l'outil lui-même sans filet.

Faire relire le skill par un agent ne suffirait pas : la substitution de
placeholders est un **fait de plateforme**, pas un défaut de code. Un relecteur
générique lisant `awk` verrait du awk correct — il l'est. Le défaut n'existe qu'au
moment du rendu.

⚠️ **Ce ticket amende [[SKILL-01]]**, qui affirmait « pas de runner ici, vérification
manuelle, ce n'est pas une dégradation ». C'était faux : la vérification manuelle
n'a rien vu pendant toute une journée de travail sur ce même fichier.

## Décisions

> Ce chemin a été renommé par SKILL-10 : `commands-shape.test.js` est cité ici
> délibérément, comme nom mort — compte rendu daté (politique SKILL-72), pas une
> prescription active.

### D1 — Un runner minimal dans `claude-config`

`package.json` + `vitest` en devDependency, `node_modules/` ajouté au `.gitignore`.
Rien d'autre : pas de TypeScript, pas de build, pas de framework. Les tests sont en
JS pur (`.test.js`) et ne lisent que des fichiers markdown.

Script : `npm test`.

### D2 — Le test de forme sur `commands/*.md`

Fichier `__tests__/commands-shape.test.js`. Il scanne **tous** les `commands/*.md`
(pas une liste en dur : un skill ajouté demain est couvert automatiquement).

**F1 — aucun placeholder positionnel.** Aucun `commands/*.md` ne contient un dollar
suivi d'un chiffre. C'est le test qui aurait attrapé les deux instances du défaut 1.

⚠️ Le test lui-même ne peut pas écrire le motif en clair dans son propre fichier
source s'il devait un jour vivre dans `commands/` — il n'y vit pas, donc c'est sans
objet ici. Mais **le message d'erreur** doit expliquer le piège **sans** citer un
placeholder littéral (sinon le message serait mangé s'il était un jour recopié dans
un skill). Formuler « dollar suivi d'un chiffre ».

**F2 — les blocs `bash` sont syntaxiquement valides.** Extraire chaque bloc ```` ```bash ````
et le passer à `bash -n` (parse sans exécuter). Les blocs contenant un placeholder
de substitution du skill (`<TICKET-ID>`, `<AXES>`, `<chemin_main>`, `<spec_path>`,
`<branche_courante>`, et — depuis SKILL-06, qui a supprimé `<REVIEW_MODE>` et
renommé `<TON_WORKTREE>`/`<TON_HEAD_SHA>` — `<WORKTREE_IMPL>`, `<SHA_IMPL>`)
sont **exclus** : ils ne sont pas exécutables en l'état, c'est normal.

⚠️ Piège à ne pas reproduire : `bash -n` n'est **pas** disponible partout. Si le
binaire est absent, le test doit **skip explicitement** (`it.skip` avec raison
visible), jamais passer en silence — un test vert qui n'a rien exécuté est
exactement le mode de défaillance que ce ticket combat.

**F3 — pas de placeholder de substitution orphelin.** Tout `<NOM_EN_MAJUSCULES>`
apparaissant dans un bloc de prompt doit être listé dans la section
« Substitutions » du même fichier. Inversement, toute substitution déclarée doit
apparaître au moins une fois dans le corps. C'est le test qui attrape « j'ai ajouté
`<REVIEW_MODE>` au template et oublié de le déclarer », ou l'inverse.

**F4 — cohérence des dosages de revue.** Les valeurs de revue citées dans
`commands/sdd-run-ticket.md` et `commands/backlog.md` sont exactement
`none`, `light`, `deep` — les mêmes que `EXEC_REVIEWS` côté whereismycard. Le test
ne peut pas importer la source (autre repo) : il vérifie la **liste littérale**, et
un commentaire pointe vers l'origine. Garde-fou contre une divergence de vocabulaire
entre le CLI et le skill qui le consomme.

### D3 — Chaque test doit prouver qu'il échoue

⚠️ Le risque central de ce ticket est un **test vacant** : vert, mais ne vérifiant
rien. C'est le défaut réellement vécu sur `N10` (whereismycard), qui n'assertait que
la présence du mot « mature » et a laissé passer l'oubli d'un flag pendant des mois.

Donc, pour **chacun** de F1-F4, le fichier de test contient en commentaire la
**mutation qui doit le faire échouer** (ex. F1 : « insérer un dollar suivi d'un
chiffre dans n'importe quel commands/*.md »). Et le développeur du ticket **exécute
réellement** chaque mutation, constate le rouge, revient au vert. Le rapport final
liste les 4 mutations et leur résultat.

Ce n'est pas du test de mutation automatisé — c'est une vérification manuelle
tracée, proportionnée à 4 tests.

### D4 — `/send` fonctionne déjà ici

`.claude/deploy.md` porte `## Deploy: push` ([[SKILL-01]]). L'étape 0 de `/send`
auto-détecte `__tests__/**/*-coherence.test.ts` — **aucun fichier ne matche ici**
(nos tests sont en `.js` et ne s'appellent pas `coherence`), donc l'étape est sautée
silencieusement. C'est le comportement correct et documenté : ne rien changer pour
forcer leur exécution au `/send`, `npm test` est lancé par la discipline SDD du
sous-agent, pas par `/send`.

## Tests

Les tests **sont** le livrable (F1-F4 ci-dessus). À vérifier en plus :

- `npm test` passe depuis `~/.claude` sur l'arbre courant.
- Les 4 mutations de D3 produisent bien du rouge, une par une.
- `node_modules/` est ignoré et n'entre pas dans le commit.

## Hors périmètre

- Relire le **contenu** des skills (sémantique, doctrine) — c'est de la forme
  uniquement. Le contenu relève de [[SKILL-02]] et de l'audit final.
- Tout test sur `tools/backlog/backlog.mjs` : artefact **compilé**, testé à la
  source dans whereismycard.
- Étendre le test aux `CLAUDE.md` ou aux `specs/` : `commands/` d'abord, on élargira
  si un défaut y apparaît.
