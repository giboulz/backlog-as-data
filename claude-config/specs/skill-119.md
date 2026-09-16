---
id: SKILL-119
title: Etape 6.5 injouable : le harnais sandboxe le correcteur sur le worktree de la session parente
type: ticket
status: shipped
priority: must
kind: bug
exec:
  model: opus
  effort: high
  review: light
  matured: 2026-09-11
---

# SKILL-119 — L'Étape 6.5 est injouable : le harnais sandboxe le correcteur

## Symptôme

**Constaté le 2026-09-11, cycle SDD de `NAV-21` (dépôt `whereismycard`), mode
`same-repo`, dosage `light`.**

L'Étape 6.5 de `/sdd-run-ticket` spawne un correcteur neuf **sans** `isolation`,
pour qu'il écrive dans le worktree de l'implémenteur. Le correcteur a lu son mode
d'emploi, localisé correctement le worktree cible, **lu** la spec et les trois
fichiers de test visés par les findings — puis sa première tentative d'`Edit` a
été refusée par le harnais :

> This session is running in an isolated git worktree at
> `…\.claude\worktrees\quirky-noether-d8e9f1`, but
> `…\.claude\worktrees\agent-a09a25c3fbf8c4577\…` belongs to a different
> worktree. Do not write to other worktrees' files from this session.

Le sandbox `Write`/`Edit` d'un sous-agent lancé **sans** `isolation` est donc
ancré sur le worktree de la **session parente** (l'orchestrateur), pas sur le
worktree que son prompt lui désigne. `Read`, lui, traverse sans problème — d'où
un agent qui peut tout lire et rien corriger.

### Pourquoi c'est bloquant — et sur quel périmètre exactement

⚠️ **Le constat d'origine surestimait la portée** (« aucun cycle ne pourrait
fonctionner », « n'importe quel dépôt »). La maturation l'a mesuré : le garde ne
mord **que** sur le mode `same-repo`. Ce qui suit remplace cette affirmation.

En **`same-repo`**, le worktree de l'implémenteur est **créé par le spawn** de
l'Étape 6 (`isolation: "worktree"`), donc placé par le harnais sous
`<racine_cible>/.claude/worktrees/agent-*` — à l'intérieur du checkout de base,
et distinct du worktree de la session orchestratrice. C'est précisément la
géométrie que le garde refuse (§ Cause racine). Il n'existe **aucun** cycle
`same-repo` où l'Étape 6.5 puisse aboutir.

En **`cross-repo`**, le worktree est monté par l'orchestrateur (Étape 5.7) à
`$HOME/<slug>-wt/<id>` — **hors** de l'arborescence de la cible, par
construction de `deriveWorktreePath` (`tools/sdd/preflight.mjs`). Le garde n'y
mord pas, et l'Étape 6.5 **fonctionne toujours** dans ce mode.

Conséquence réelle : **tout cycle `same-repo` dont la revue remonte au moins un
finding se bloque là**. Passent quand même : les cycles `cross-repo`, ceux à
`U = 0`, et ceux en `review: none`.

### Ce qui rend la panne silencieuse : une clause fausse dans le mode d'emploi

`prompts/impl-same.md:216-221` affirme l'inverse du comportement observé :

> ⛔ **Et le § « Outils de fichiers » change de régime avec la sonde.** Sans
> `isolation`, **aucun sandbox ne borne** `Write`, `Edit`, `Read`, `Grep` ni
> `Glob` : ils résolvent leurs chemins **relatifs** sur le répertoire d'où tu as
> été lancé […]. Un chemin relatif ne sera pas refusé : il écrira ailleurs, en
> silence […].

Tout le paragraphe est construit sur « aucun sandbox », et en tire la consigne
« travaille en chemins **ABSOLUS** ». Or c'est exactement le chemin absolu qui
est refusé. Le document décrit un environnement qui n'existe plus, et sa consigne
mène droit dans le refus.

### Ce qui a bien marché, et qu'il ne faut pas casser en corrigeant

Le correcteur a eu la **bonne** conduite, celle que prescrit
`prompts/impl-same.md:402-412` : il s'est arrêté net, n'a pas rejoué l'effet
refusé par Bash/PowerShell (alors que `dangerouslyDisableSandbox` existe
techniquement), et a rendu en clair ce qu'il n'avait pas pu faire, avec les trois
corrections déjà identifiées. Les deux worktrees sont restés intacts. Cette
clause-là fonctionne et doit survivre à la correction.

### Régression, pas défaut d'origine

Le même dispositif a fonctionné **deux fois le 2026-09-06**, depuis la même
session orchestratrice et la même topologie de worktrees : les correcteurs de
`NAV-17` (commit `0172bc34`) et de `NAV-18` (commit `4097e434`) ont écrit sans
obstacle dans le worktree de leur implémenteur. La session a été relancée entre
les deux dates. Le changement est donc **côté harnais**, entre le 2026-09-06 et
le 2026-09-11 — aucun commit de `claude-config` n'a touché ce comportement dans
l'intervalle : `git log --oneline -- commands/sdd-run-ticket.md prompts/impl-same.md`
rend `07ad789` (SKILL-112) et `9784187` / `8794bb8` (SKILL-111) comme derniers
commits, tous du cycle de conception de l'Étape 6.5 et antérieurs au 2026-09-06.

⚠️ **Cette datation est un constat d'observation, pas une lecture du harnais** :
rien n'a été lu dans le code du harnais, et la version exacte où le sandbox a
changé n'est pas établie. La maturation l'a resserrée sans lever cette réserve
(§ Cause racine, « Datation »).

## Cause racine

### Le prédicat du garde : le CHEMIN de la cible, pas l'identité du dépôt

Mesuré à la maturation (2026-09-11) par quatre écritures `Write` depuis une
session ancrée sur `C:/Users/gibou/backlog-cli/.claude/worktrees/ecstatic-heyrovsky-8e562a` :

| Cible | Résultat |
|---|---|
| `…/backlog-cli/.claude/worktrees/eager-nobel-f7b4d6/` — worktree **frère** | ⛔ « belongs to a different worktree » |
| `…/backlog-cli/` — **checkout de base** | ⛔ « is in the base repo checkout » |
| `C:/Users/gibou/.claude/` — **autre dépôt** | ✅ |
| `C:/Users/gibou/backlog-cli-wt-probe/` — worktree du **même dépôt**, monté **hors** du répertoire de base | ✅ |

La quatrième sonde est la discriminante : même dépôt, chemin hors de
l'arborescence de base → **autorisé**. Le garde se déclenche donc quand la cible
est **sous le répertoire du checkout de base** et hors du worktree de la session,
pas sur une identité de dépôt. Les deux refus portent d'ailleurs **deux messages
distincts**, un par sous-cas.

**Moyen de le reconstater** (le 4ᵉ cas, celui qui porte la conclusion) — depuis
une session ancrée sur un worktree, monter un worktree jetable hors du répertoire
de base, y tenter un `Write` avec l'outil `Write`, puis le retirer :

```bash
git worktree add --detach "$HOME/<repo>-wt-probe" HEAD
# → Write vers "$HOME/<repo>-wt-probe/.sonde.tmp" : attendu AUTORISÉ
git worktree remove --force "$HOME/<repo>-wt-probe"
```

⚠️ Ce prédicat est un **comportement de dépendance tierce**, non documenté et
susceptible de changer. La correction retenue (§ Correction attendue) ne s'y
appuie **pas** : elle repose sur un contrat, lui, documenté.

### Ce que le harnais offre en regard : `EnterWorktree({path})`

Le schéma de l'outil `EnterWorktree` (lisible par `ToolSearch` avec la requête
`select:EnterWorktree`) documente exactement le geste manquant : le switch par
`path` fonctionne « from agents whose working directory was pinned at launch
(subagent isolation or explicit cwd) », la cible devant être « a worktree under
`.claude/worktrees/` of the same repository », et « from a pinned agent the
switch only affects this agent, not the parent session ».

Constaté à la maturation, dans la géométrie exacte de l'Étape 6.5 (sous-agent
spawné **sans** `isolation` depuis une session elle-même ancrée sur un worktree) :

1. `Write` vers le worktree frère **avant** ré-ancrage → **refusé** (le garde) ;
2. `EnterWorktree({path: <worktree frère>})` → **réussi** : « This agent's working
   directory and write access now point at the worktree; the previous directory
   was left untouched » ;
3. **même** `Write`, après → **réussi** ;
4. la session parente n'a **pas** bougé (`git rev-parse --show-toplevel` y rend
   toujours son propre worktree).

Deux propriétés en découlent, et la § Portée en dépend :

- le ré-ancrage **déplace** le droit d'écriture, il ne l'ajoute pas — les
  worktrees précédemment visités cessent d'être writables. Sans effet ici : le
  correcteur n'écrit que dans le worktree de l'implémenteur, et `Read` traverse ;
- la cible doit être **sous `.claude/worktrees/` du même dépôt** — donc le geste
  vaut **pour `same-repo` seulement**. En `cross-repo`, la cible est
  `$HOME/<slug>-wt/<id>` dans un autre dépôt : `EnterWorktree` la refuserait, et
  il n'y a de toute façon rien à y réparer.

### Le blocage résiduel : la liste d'outils des agent-defs est terminale

Un `sdd-impl-*` **ne peut pas** atteindre `EnterWorktree` : sa liste `tools:` est
un allowlist, et `ToolSearch` ne la contourne pas. Constaté dans la même passe —
une sonde `sdd-impl-low` lançant `ToolSearch` avec `select:EnterWorktree` reçoit
`No matching deferred tools found`.

L'origine est unique : `SHARED.tools` (`tools/agent-defs/generate.mjs`), dont les
six agent-defs de `agents/` sont des artefacts générés.

### Datation — resserrée, et toujours une observation

La fenêtre du constat d'origine se resserre par lecture des transcripts
(`~/.claude/projects/<slug>/*.jsonl`), sans rien lire du code du harnais :

- **dernière** écriture cross-worktree **réussie** : `2026-09-06T13:03Z` — le
  sous-agent `agent-a70de25b93d17cf1c`, spawné sans `isolation` depuis la session
  ancrée sur `quirky-noether-d8e9f1`, a écrit dans
  `…/whereismycard/.claude/worktrees/agent-aa1b79f8515b93af5/…` ;
- **première** occurrence du message de refus, tous transcripts confondus :
  `2026-09-10T21:34Z`.

Moyens de le reconstater :

```bash
grep -rl "belongs to a different worktree" --include="*.jsonl" "$HOME/.claude/projects"
```

⚠️ La version exacte du harnais où le comportement a changé **reste inconnue** —
ce ticket ne la cherche pas, et aucune de ses clauses n'en dépend.

## Correction attendue

**Piste 1 retenue, sous la forme d'un ré-ancrage explicite du correcteur.** Le
correcteur de l'Étape 6.5, en mode `same-repo` uniquement, appelle
`EnterWorktree({path: <sa ligne Worktree>})` **avant sa première écriture**, puis
confirme par `git rev-parse --show-toplevel`. Le mode nominal de SKILL-111 — un
correcteur **neuf**, sans voie de repli — est conservé intact : c'est le même
agent, au même endroit du cycle, avec un geste de plus.

Les deux autres pistes du constat sont **écartées**, chacune pour une raison
mesurée :

| Piste | Sort |
|---|---|
| 2 — faire porter les corrections par l'orchestrateur | **réfutée**. L'orchestrateur est lui aussi ancré sur un worktree du même dépôt : sonde 1 du § Cause racine, refus identique. Écrire par `sed`/heredoc serait « rejouer par un autre outil l'effet refusé », que `prompts/impl-same.md` interdit explicitement (§ « Si tu te trouves bloqué ») |
| 3 — reprise de l'agent d'origine par `SendMessage` | **sans objet**. Le verbe est bien redevenu disponible (`ToolSearch` avec `select:SendMessage` rend son schéma, contrairement au constat de SKILL-111 du 2026-09-05), mais la piste 1 suffit et ne rouvre pas ce que SKILL-111 a fermé |

**Une variante plus large a été instruite et écartée** : unifier les deux modes en
faisant monter le worktree `same-repo` hors de l'arborescence de base, comme le
`cross-repo`. Elle fonctionnerait (4ᵉ sonde), mais elle toucherait
`tools/sdd/preflight.mjs` — dont la **D1 de `specs/skill-106.md`** arbitre
explicitement le `worktreePath: null` en `same-repo` —, `locateImplementer`, les
Étapes 4.5/5.7/6/6.1, la sonde `.agent_worktree_probe_`, et
`commands/worktree-clean.md:20` qui scanne `.claude/worktrees/` en dur. Elle
reposerait en outre sur le prédicat **non documenté** du § Cause racine, là où le
ré-ancrage repose sur un contrat écrit dans le schéma de l'outil. Si l'unification
des modes est souhaitée un jour, elle relève d'un ticket propre, sur son propre
motif — pas de ce correctif.

**Deux corrections de prose accompagnent le geste**, et elles ne sont pas
optionnelles : c'est ce qui rendait la panne muette.

1. `prompts/impl-same.md` — le ⛔ du régime « relancé à neuf » affirme qu'aucun
   sandbox ne borne `Write`/`Edit`, et en tire la consigne des chemins absolus.
   La prémisse est fausse et la consigne mène droit au refus. Elle est remplacée
   par le prédicat réel et par le geste de ré-ancrage.
2. `prompts/impl-cross.md` — **rien à corriger**. Sa clause jumelle (« Aucun
   sandbox ne te protège ici », § Outils de fichiers) reste **vraie** dans son
   mode : la cible est un autre dépôt, hors arborescence de la session. La
   toucher introduirait une clause fausse là où il n'y en a pas.

⛔ **Ne pas casser ce qui a marché.** La conduite d'arrêt sur refus d'outil
(§ Symptôme, « Ce qui a bien marché ») est ce qui a préservé les deux worktrees
le 2026-09-11. Elle reste **inchangée** : le ré-ancrage s'ajoute **avant** la
première écriture, il ne transforme pas un refus en geste à contourner. Un refus
de `Write` **après** ré-ancrage réussi reste un arrêt.

## Portée

1. **`tools/agent-defs/generate.mjs`** — deux gestes, et le second n'est pas
   optionnel :
   - `SHARED.tools` gagne `EnterWorktree` ;
   - `REVIEWER_SHARED.tools`, aujourd'hui **aliasé** sur `SHARED.tools`, reçoit
     son **propre littéral**, sans `EnterWorktree`.

   ⛔ **Sans ce découplage, le relecteur hériterait du verbe** — et avec lui du
   droit d'écrire dans le worktree qu'il relit, alors que
   `commands/sdd-run-ticket.md` pose qu'il « est spawné **sans `isolation`** et
   n'écrit **jamais dans le worktree** ». L'alias est le piège de ce ticket.

2. **`agents/*.md`** — régénérés, jamais édités à la main (ils portent le
   sentinel « GÉNÉRÉ … NE PAS ÉDITER À LA MAIN ») :

   ```bash
   node tools/agent-defs/generate.mjs
   ```

   Attendu : les **cinq** `sdd-impl-*.md` gagnent `EnterWorktree` dans leur ligne
   `tools:` ; `sdd-reviewer.md` **ne bouge pas**.

3. **`prompts/impl-same.md`** — dans le régime « relancé à neuf » uniquement, le
   ⛔ qui commence par « Et le § "Outils de fichiers" change de régime avec la
   sonde » est remplacé. Le texte de remplacement doit porter, au minimum :
   - le prédicat réel (une écriture sous le répertoire du checkout de base, hors
     du worktree de la session qui t'a lancé, est **refusée**) ;
   - le geste : `EnterWorktree({path: <ta ligne Worktree>})` **avant la première
     écriture**, puis `git rev-parse --show-toplevel` pour confirmer ;
   - que ce geste vaut **en mode `same-repo`** — le régime que ce fichier décrit ;
   - que la consigne des **chemins absolus** reste due (elle protège d'un autre
     mode de défaillance : un chemin relatif se résout sur le répertoire de
     lancement) ;
   - que le ré-ancrage **déplace** le droit d'écriture, et que `Read` traverse
     sans lui.

4. **Plafonds de taille** — `__tests__/skill-size-ceiling-coherence.test.js`
   porte `PLAFOND_PROMPTS` (somme des octets de `prompts/*.md`). Le rehausser
   **si et seulement si** l'instrument le réclame, avec la valeur **qu'il
   affiche**, et la ligne de commentaire datée que ce fichier exige. Rehausser un
   plafond reste dans la portée (ce n'est pas de la portée conventionnelle : le
   critère 3 n'est pas rempli — réduire le texte est une alternative réelle).

### Hors-scope — chacun par sa raison

- **`prompts/impl-cross.md`** — sa clause jumelle est **vraie** dans son mode
  (§ Correction attendue). Ne pas la « corriger par symétrie ».
- **`commands/sdd-run-ticket.md`** — aucun changement. Le bloc
  `<!-- APPEL:impl-fix -->` ne porte que des **variables** et pointe déjà vers le
  bon mode d'emploi ; le ⛔ « Pas d'`isolation` ici » reste vrai. Recopier la
  conduite dans le prompt d'appel est précisément ce que l'Étape 6 interdit.
- **`tools/sdd/preflight.mjs`, `locateImplementer`, les Étapes 4.5/5.7/6/6.1, la
  sonde `.agent_worktree_probe_`, `commands/worktree-clean.md`** — c'est la
  variante d'unification des modes, écartée (§ Correction attendue).
- **Le régime « repris en contexte »** de `prompts/impl-same.md` — il ne subit
  pas le garde (l'agent y est ancré sur son propre worktree) : ne pas y toucher.
- **La version du harnais** où le comportement a changé — non instruite, et
  aucune clause n'en dépend.

## Tests

Tous dans des fichiers **existants**, nommés d'après leur sujet. ⛔ Ne rien
ajouter à `__tests__/skill-size-ceiling-coherence.test.js` : il est réservé aux
plafonds, et n'accueille pas d'assertion de prose.

**`__tests__/agent-defs-coherence.test.js`** — le domicile des agent-defs :

1. `SHARED.tools` **contient** `EnterWorktree`.
2. `REVIEWER_SHARED.tools` **ne contient pas** `EnterWorktree` — l'assertion qui
   pince le découplage ; elle rougit si quelqu'un ré-aliase les deux.
3. Chacun des **cinq** `agents/sdd-impl-*.md` porte `EnterWorktree` dans sa ligne
   `tools:`.
4. `agents/sdd-reviewer.md` **ne le porte pas**.
5. Non-régression : le reste de la liste d'outils est inchangé dans les six
   fichiers — énumérer les verbes attendus, pas se contenter d'un « inchangé ».

⚠️ `__tests__/effort-mapping-coherence.test.js:109` lit déjà `SHARED.tools` pour
composer son attendu : il reste vert **par construction** et n'a pas à être
touché. Le constater plutôt que le présumer.

**`__tests__/impl-fix-wiring-coherence.test.js`** — le domicile du câblage de
l'Étape 6.5 :

6. `prompts/impl-same.md` **ne contient plus** la chaîne `aucun sandbox ne borne`.
7. `prompts/impl-same.md` **contient** `EnterWorktree`.
8. `prompts/impl-cross.md` est **inchangé** sur ce point : il ne contient pas
   `EnterWorktree`.

⛔ **Borner les assertions 6 à 8 au fichier nommé**, par lecture directe de ce
fichier — **jamais** par un grep sur le dépôt. Cette spec-ci cite la chaîne
interdite pour la décrire : un test qui balaierait `specs/` ou la racine
rougirait sur le document qui explique le garde.

## Vérification

Dans l'ordre, **depuis le worktree du ticket** (pas le checkout live).

**Étape 0 — `node_modules`.** Les worktrees de `claude-config` vivent en
`$HOME/claude-config-wt/<id>`, **hors** de l'arborescence du dépôt, et
`node_modules/` y est gitignoré : `npm test` y échoue tant qu'un `npm install`
n'y a pas tourné. Constater avant d'installer, ne pas présumer :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

**Étape 1 — régénération idempotente.** Après le geste 2 de la § Portée, une
seconde exécution ne doit plus rien produire :

```bash
node tools/agent-defs/generate.mjs
git diff --exit-code -- agents/
```

Exit non nul sur le `git diff` = les artefacts ne sont pas à jour.

**Étape 2 — suite complète.**

```bash
npm test
```

**Étape 3 — plafonds, mesurés et non estimés.**

```bash
npx vitest run skill-size-ceiling
```

⛔ Si ce run rougit, reprendre la **valeur que l'instrument affiche** et la
reporter dans la constante. Ne jamais calculer un plafond par delta, ni
l'annoncer avant de l'avoir mesuré — la convention du fichier est explicite :
re-mesure **après** rédaction définitive.

**Étape 4 — le mécanisme lui-même.** Il est déjà constaté (§ Cause racine,
quatre sondes puis la séquence en trois temps) ; **aucun test automatisé ne peut
le rejouer**, un test ne pouvant ni se faire spawner sans `isolation` ni
s'ancrer. La preuve de bout en bout est donc le **prochain cycle `same-repo`
réel avec `U > 0`** : le correcteur doit rendre une table de dispositions non
vide au lieu de s'arrêter sur un refus. `NAV-21` (§ Reproduction) est resté non
intégré et fournit cet état rejouable.

⚠️ Ce ticket vit dans `claude-config` : le lancer **depuis une session ouverte
sur `claude-config`** serait un cycle `same-repo`, donc précisément le mode
cassé. Le maturer et l'implémenter **cross-repo**, depuis un autre dépôt, où
l'Étape 6.5 fonctionne (§ Symptôme).

## Reproduction — artefacts encore sur disque au 2026-09-11

| | |
|---|---|
| Ticket porteur | `NAV-21` (`whereismycard`), statut `wip` |
| Worktree implémenteur | `C:/Users/gibou/whereismycard/.claude/worktrees/agent-a09a25c3fbf8c4577` |
| Branche | `worktree-agent-a09a25c3fbf8c4577` |
| Commit relu | `87a3bfdfcc9f586ad33b9e33f0ffd7b8cf5f1ca0` |
| Session orchestratrice | worktree `quirky-noether-d8e9f1` |
| Dosage | `light` — 1 relecteur, 3 findings, 3 dispositions **manquantes** |

Le cycle est resté **non intégré** : registre incomplet, `/send` non exécuté,
`NAV-21` toujours `wip`, les deux worktrees propres. L'état est donc rejouable
tel quel pour instruire la cause racine.

## Escalades (D10)

### E1 (finding 1) — l'Étape 6.6.5 reste bloquée par le même garde : c'est l'ORCHESTRATEUR qui y écrit
→ Traitée par SKILL-120 (2026-09-11).

**Arbitrage (2026-09-11) — issue (b) retenue.** L'écriture de l'escalade est
déléguée à un **sous-agent ré-ancré**, sur le modèle de l'Étape 6.5 :
l'orchestrateur continue de **composer** le texte (c'est le jugement, il lui
reste), le sous-agent ne fait que l'écrire et le committer. Motif : c'est la
seule issue qui repose sur un mécanisme **déjà constaté** dans ce dépôt
(§ Cause racine, séquence en trois temps). Les trois autres issues listées plus
bas sont **écartées** — (a) repose sur un comportement non mesuré (une session
orchestratrice n'est pas *pinned at launch*, le switch la déplacerait
elle-même) ; (c) casse l'ordre des étapes, 6.6.5 précédant `/send` par
conception ; (d) était déjà écartée par le § Correction attendue. La liste
« non tranchées » qui suit est conservée telle qu'écrite au cycle : elle
enregistre l'état au moment de l'escalade, elle ne prescrit plus.

**Ce que la gate a trouvé.** `commands/sdd-run-ticket.md`, § Étape 6.6.5 :

> **Où** : la spec du ticket (`<ABSOLUTE_SPEC_PATH>`), résolue dans
> `<WORKTREE_IMPL>` — jamais dans un checkout live. **En append dans le corps** […]

suivi de `git -C "<WORKTREE_IMPL>" commit`. En mode `same-repo`, `<WORKTREE_IMPL>`
vaut `<racine>/.claude/worktrees/agent-*` : exactement la géométrie que la
**sonde 1** du § Cause racine mesure comme refusée. Or la correction livrée par ce
ticket ne déplace le droit d'écriture que du **correcteur** (Étape 6.5). Le cycle
`same-repo` reste donc bloqué **une étape plus loin**, avec le même message, dès
que la revue produit au moins un `escaladé — E1` ou `E3`.

**Conséquence sur le critère de succès de ce ticket.** L'Étape 4 du § Vérification
(« le correcteur doit rendre une table de dispositions non vide ») serait **verte**
alors que le cycle resterait bloqué : le critère ne couvre pas ce cas.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Le § Hors-scope de cette
spec nomme `commands/sdd-run-ticket.md` et l'exclut en bloc (« aucun changement »).
Son motif écrit ne porte pourtant que sur le bloc `<!-- APPEL:impl-fix -->` de
l'Étape 6.5 — pas sur l'Étape 6.6.5. L'exclusion est plus large que sa
justification, et l'élargir est une décision de *quoi*.

**Issues possibles — aucune tranchée, aucune constatée.**

1. Prescrire à l'orchestrateur le même ré-ancrage. ⚠️ Le schéma d'`EnterWorktree`
   cité au § Cause racine réserve le confinement de l'effet aux agents « pinned at
   launch » ; une session orchestratrice n'en est pas une, et l'effet sur elle
   **n'a pas été mesuré**. À constater avant de retenir cette issue.
2. Déléguer l'écriture de l'escalade à un sous-agent ré-ancré, sur le modèle de
   l'Étape 6.5.
3. Écrire l'escalade ailleurs qu'en `<WORKTREE_IMPL>` — par exemple dans le
   checkout qui possède le ticket, une fois le `/send` passé.
4. La variante d'unification des modes, déjà instruite et **écartée** par le
   § Correction attendue.

**Diagnostic de méthode** (exigé par `rules/maturation.md` pour refermer une E1
dont la cause est une clause fausse de la spec — ici le § Hors-scope, plus large
que son propre motif) : **contrôle 3** — « énumérer les branches et les régimes du
mécanisme touché ». Le mécanisme touché n'était pas « le correcteur », mais **tous
les acteurs qui écrivent dans `<WORKTREE_IMPL>` au cours d'un cycle**. La
maturation a énuméré le correcteur (6.5) et le relecteur (read-only, Étape 6.3) ;
elle a omis l'orchestrateur à l'Étape 6.6.5 — dont le titre figurait pourtant dans
la sortie du grep de portée, sans être suivi.

⚠️ Cette réponse étant un **numéro** et non `aucun`, la fermeture n'exige pas
l'ouverture d'un ticket sur la méthode. Elle exigera en revanche un ticket
**traitant** si l'arbitrage retient l'une des issues 1 à 3 — ticket qui n'est pas
ouvert ici, et dont l'id ne peut pas être pré-écrit.
