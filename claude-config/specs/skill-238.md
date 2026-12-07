---
id: SKILL-238
title: sdd-run-ticket : extraire en steps le refus d'agent et le dé-suivi en checkout live
type: ticket
status: shipped
priority: should
kind: feature
blockedBy: SKILL-233, SKILL-235
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-11-20
---

# SKILL-238

## Problème

`commands/sdd-run-ticket.md` pèse 2 107 lignes et il est rechargé à chaque ticket
d'un lot (`/sdd-run-lot` l'invoque par l'outil `Skill`), ce qui rapproche la
compaction. Deux blocs y sont chargés à chaque cycle sans servir au chemin
nominal :

- le traitement du refus du lancement `Agent` par le harnais (rejeux bornés,
  rollback), dans l'Étape 6 — environ 130 lignes ;
- l'exception de dé-suivi d'un fichier en checkout live, dans § Règles strictes —
  environ 60 lignes.

(Tailles issues d'un audit délégué ; à recompter à la maturation, après les
tickets bloquants.)

Le patron d'extraction existe : `preflight resolve` rend un champ `steps` qui
nomme les fichiers de `steps/` à lire selon le cas (`cross-repo.md`,
`review-deep.md`, `escalades.md`).

Arbitré avec l'utilisateur le 2026-11-19 (revue du workflow SDD, proposition 3,
réduite) : extraire ces deux blocs, et eux seuls. Le registre de revue
(Étape 6.6) et les détours du dosage `none` restent dans le tronc.

Point de conception à trancher : le refus d'agent survient en cours de cycle,
après `resolve` — le champ `steps` ne peut pas le garder. Le tronc doit conserver
le signal (le message d'erreur du harnais) et l'ordre de lire le step avant tout
geste ; sinon l'extraction reproduit la friction « étape sautée dans un skill
exécuté à la main ».

Bloqué par SKILL-233 et SKILL-235 : le premier supprime des branches
d'intégration, le second réduit le rollback à un appel de verbe. Extraire avant
eux déplacerait du texte voué à disparaître.

## Décision

**Constat d'entrée (2026-11-20, état observé — à re-mesurer au codage).**
SKILL-233 et SKILL-235 sont `shipped` (`grep -m1 '^status:' specs/skill-233.md specs/skill-235.md`).
`commands/sdd-run-ticket.md` : 2 009 lignes, 113 896 octets (`wc -l`, `wc -c`).
Le bloc du refus d'agent est l'extrait borné par `<!-- REFUS-AGENT -->` …
`<!-- /REFUS-AGENT -->` dans § Étape 6 (115 lignes, 6 926 octets) ; le bloc du
dé-suivi est le bullet `- **Exception au \`--only\`` de § Règles strictes, jusqu'au
bullet `- Si une étape échoue` exclu (62 lignes, 4 562 octets). Moyen : localiser
les bornes par `grep -n`, puis `sed -n '<début>,<fin>p' … | wc -c`.

**D1 — Deux fichiers d'étape neufs, nommés d'après leur sujet, chacun autonome.**
`steps/refus-agent.md` reçoit l'extrait REFUS-AGENT **paire de marqueurs
comprise** ; `steps/desuivi-checkout-live.md` reçoit le bullet du dé-suivi, sa
séquence prescrite et ses deux fenêtres résiduelles. Chacun se plie aux gardes que
`__tests__/commands-shape-coherence.test.js` applique à tout `steps/*.md` :

- il s'ouvre sur son titre `## …` (le registre des points d'arrêt et le balayage
  traitent ainsi tout `steps/*.md`), sur le modèle de `steps/escalades.md` ;
- il est **autonome** (garde O1, « `<fichier>` est autonome ») : aucune mention de
  `sdd-run-ticket.md`. Les auto-renvois du texte déplacé (« cette étape », « le
  bullet ci-dessus », « la règle générale ci-dessus ») sont réécrits en termes qui
  se lisent seuls — le nom de l'étape (« l'Étape 5.5 », « l'Étape 1.5 ») ou la
  règle elle-même, jamais le fichier du skill ;
- il porte un paragraphe **Substitutions** qui déclare chaque placeholder qu'il
  emploie (garde F3 : `<TICKET-ID>`, et `<racine_cible>` du bloc bash de
  `unstart`), sur le modèle du paragraphe « Substitutions déjà résolues à l'entrée
  de ce fichier » de `steps/escalades.md`.

Hors de ces retouches, le texte est déplacé à l'identique.

**D2 — Lecture conditionnelle à l'exécution, hors du champ `steps`.** Les deux
événements surviennent en cours de cycle, après `resolve` : `preflight` ne peut pas
les prévoir. Précédent exact : `steps/escalades.md`, lu sur condition à l'Étape
6.6.5 et absent du champ `steps` (`tools/sdd/preflight.mjs`, commentaire « n'y
figure pas (D2) »). Les deux fichiers neufs n'entrent donc ni dans `steps`, ni dans
la ligne `Étapes lues` de l'Étape 7, qui énumère les seuls fichiers de `steps`.
`tools/sdd/preflight.mjs` n'est pas modifié. Conséquence : la garde R2 de
`commands-shape-coherence.test.js` (« émis par `stepsFor` ∪ `STEPS_EXCEPTIONS` =
les fichiers de `steps/` ») exige que les deux fichiers soient déclarés dans
`STEPS_EXCEPTIONS`, comme son commentaire le prescrit pour « tout futur fichier
hors de `stepsFor` ».

**D3 — Le tronc garde le signal et l'ordre de lecture (le point de conception du
§ Problème).** À la place de l'extrait, § Étape 6 porte un pointeur qui contient,
dans cet ordre :

1. **le signal** — l'outil `Agent` refuse l'appel, l'un ou l'autre mode : un
   message du harnais, aucun agent lancé ; le cas fondateur cité
   (`Refusing to use <worktree> as an isolation worktree … could not be verified`) ;
   et la frontière : un agent lancé qui échoue ensuite relève de l'Étape 6.1 ;
2. **l'ordre** — **avant tout geste** (aucune pause, aucun rejeu, aucun rollback,
   aucun nouvel appel `Agent`), lire `steps/refus-agent.md` **en entier** par
   `Read`, chemin résolu par
   `node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','refus-agent.md'))"`
   — jamais un `~` littéral, que PowerShell n'expanse pas ;
3. **l'arrêt** — fichier illisible → **ARRÊTE-TOI et signale-le**, sans deviner ni
   sauter, formule des autres pointeurs du skill.

Le pointeur reste **avant** `Puis **attends sa notification de fin**` : l'ordre
« refus traité, sinon attente » est inchangé. C'est ce qui empêche l'extraction de
reproduire la friction « étape sautée dans un skill exécuté à la main » : le
déclencheur et l'injonction de lecture restent dans le texte que l'orchestrateur a
sous les yeux au moment du refus.

**D4 — Même règle pour le dé-suivi.** § Règles strictes garde un bullet court
`- **Exception au \`--only\` — le dé-suivi d'un fichier.**` qui dit : le dé-suivi
(`git rm --cached`) dans un checkout live est le seul geste exempté du `--only` ;
**avant** tout `git rm --cached` dans un checkout live, lire
`steps/desuivi-checkout-live.md` en entier (chemin résolu par `homedir()`, comme
en D3) ; illisible → arrêt. Le bullet précédent (« Ne jamais écrire dans un
checkout live ») n'est pas retouché : il énumère « trois écritures » permises, et
le bullet court qui le suit reste, comme aujourd'hui, l'**exception nommée** à
cette énumération — l'extraction ne change rien à ce rapport, elle le garde lisible
dans le tronc.

**D5 — Le bullet « Si une étape échoue » ne contredit plus le refus.** Après
l'extraction, § Règles strictes porterait seul « Si une étape échoue (résolution,
validation, lancement Agent) : **stopper** », l'inverse du rejeu borné prescrit au
refus. La parenthèse est retouchée : un refus du lancement `Agent` suit le pointeur
de l'Étape 6 (rejeu borné, rollback, puis STOP), le reste inchangé. La locution
`: **stopper**,` reste (entrée du registre ancrée sur elle).

**D6 — Registre des points d'arrêt.** Toute entrée de
`tools/sdd/points-d-arret.json` dont la locution se trouve dans un texte déplacé
change de `fichier` (le step neuf) et de `section` (son titre `## …`), locution,
nature et motif inchangés. État observé : les entrées § Étape 6
`relancé sur confirmation`, `pause de 60 s`,
`**Attends sa notification de fin**, qui relance l'étape ;`, `Puis **STOP**`, et
les entrées § Règles strictes `: arrête-toi,`, `s'arrête alors`, `s'arrête sur`,
`— **arrête-toi**,`, `--short\`), **arrête-toi**`, `**arrête-toi** — mais`. La
règle fait foi, pas cette liste : l'implémenteur constate chaque locution dans le
texte déplacé. Restent au tronc, entre autres : `→ **stopper**,` (`effort` hors
énuméré) et `Puis **attends` en § Étape 6, `: **stopper**,` (« Si une étape
échoue ») en § Règles strictes. Les mots d'arrêt neufs des pointeurs
(« ARRÊTE-TOI ») et de D5 sont enregistrés comme ceux des pointeurs existants.

**D7 — Plafonds de taille** (`__tests__/skill-size-ceiling-coherence.test.js`) :
`PLAFOND_SKILL` est **abaissé** (du contenu quitte réellement le fichier — seul
motif de baisse admis par ce fichier) et `PLAFOND_STEPS` **rehaussé**, chacun à la
valeur mesurée par l'instrument du dépôt **après** rédaction définitive, sans marge,
jamais estimée par delta, avec un commentaire daté qui nomme SKILL-238 (convention
du fichier). Le poids des pointeurs, en-têtes et paragraphes Substitutions ajoutés
est compté, pas supposé.

**D8 — Renvois externes inchangés.** `commands/sdd-run-lot.md` renvoie au refus
par « `/sdd-run-ticket`, § Étape 6 » : le pointeur y reste, le renvoi tient.
Constaté par `git grep -n -E "REFUS-AGENT|Exception au|dé-suivi" -- commands steps prompts docs rules`
(hors `commands/sdd-run-ticket.md`) : aucun autre porteur que `sdd-run-lot.md`.

## Portée

1. `steps/refus-agent.md` — neuf (D1).
2. `steps/desuivi-checkout-live.md` — neuf (D1).
3. `commands/sdd-run-ticket.md` — § Étape 6 : extrait remplacé par le pointeur
   (D3) ; § Règles strictes : bullet du dé-suivi remplacé par le bullet court (D4),
   parenthèse de « Si une étape échoue » retouchée (D5).
4. `tools/sdd/points-d-arret.json` — entrées déplacées, entrées neuves (D6).
5. `__tests__/commands-shape-coherence.test.js` — `STEPS_EXCEPTIONS` (D2).
6. `__tests__/agent-refusal-rollback-coherence.test.js`,
   `__tests__/flow-verrou-cli-coherence.test.js`,
   `__tests__/desuivi-only-exception-coherence.test.js`,
   `__tests__/skill-size-ceiling-coherence.test.js` — retargetés et complétés
   (§ Tests).
7. `__tests__/assertion-fenetre-coherence.test.js` — seulement si le détecteur
   signale un site neuf ou déplacé : c'est alors la tranche du test qu'on corrige
   (ligne de titre ou d'ancre retirée) ; un site **déplacé** de la liste close
   `SITES_CONNUS` (lecture de `desuivi-only-exception-coherence.test.js`) y est mis
   à jour, pas dupliqué.

## Hors-scope

- Le registre de revue (Étape 6.6) et les détours du dosage `none` : écartés à
  l'arbitrage du 2026-11-19 (§ Problème).
- Un garde mécanique (outil) qui forcerait la lecture du step au moment du refus :
  le refus est un événement du harnais, aucun outil du dépôt ne le voit passer.
- `tools/sdd/preflight.mjs` et son champ `steps` (D2).

## Tests

Chaque `it()` nomme sa mutation-témoin en commentaire ; ancres déclarées en dur ;
chaque tranche assertée par locution est lue sans sa ligne de titre ou d'ancre
(`__tests__/assertion-fenetre-coherence.test.js`).

`__tests__/agent-refusal-rollback-coherence.test.js` :

1. `extrait()` lit `steps/refus-agent.md` ; les cas 2 à 6, 10 à 18 et 19
   s'y appliquent sans changer d'assertion.
2. **Cas 1 réécrit (invalidé)** : la paire de marqueurs existe **une fois** dans
   `steps/refus-agent.md` et **zéro** fois dans `commands/sdd-run-ticket.md`.
   Mutation : recopier un marqueur dans le tronc → rouge.
3. **Cas 9 réécrit (invalidé)** : l'entrée `anomalie` `Puis **STOP**` est cherchée
   avec `fichier === 'steps/refus-agent.md'` et la section titre de ce fichier, et
   sa locution est lue dans l'extrait du step. Mutation : laisser l'entrée sur
   l'ancien fichier → rouge.
4. **Cas 21 réécrit (invalidé)** : le renvoi « item N » du STOP, lu dans le step,
   désigne toujours l'item STOP de la liste fermée des fins de tour du tronc.
   Mutation : changer N → rouge.
5. **Neuf — le pointeur du tronc** : dans § Étape 6 de `commands/sdd-run-ticket.md`,
   avant `Puis **attends sa notification de fin**`, un même paragraphe contient le
   signal (`Refusing to use` et `could not be verified`), `avant tout geste`,
   `ARRÊTE-TOI`, et la résolution `homedir()` du chemin `'steps','refus-agent.md'`.
   Mutations : retirer le pointeur → rouge ; le placer après l'attente → rouge ;
   retirer « avant tout geste » → rouge ; remplacer la résolution par
   `~/.claude/steps/refus-agent.md` → rouge.
6. Cas 7 (puce de `commands/sdd-run-lot.md`) : inchangé, vert.

`__tests__/desuivi-only-exception-coherence.test.js` :

7. `exceptionBullet` lit `steps/desuivi-checkout-live.md`, de son ouverture à la
   **fin du fichier** (l'ancre de fin `- Si une étape échoue` reste dans le tronc
   et n'existe pas dans le step) ; les assertions sur la séquence (lignes 0 à 3,
   tabulation, fenêtres résiduelles) s'y appliquent sans changer.
8. Les assertions sur le bullet « Ne jamais écrire dans un checkout live » lisent
   toujours le tronc.
9. **Neuf — le bullet court du tronc** : § Règles strictes contient, dans un même
   bullet, `Exception au \`--only\``, `git rm --cached` et la résolution
   `homedir()` du chemin `'steps','desuivi-checkout-live.md'`. Mutation : retirer
   le renvoi → rouge.
10. **Neuf — D5** : le bullet « Si une étape échoue » nomme le refus du lancement
   `Agent` et renvoie à l'Étape 6. Mutation : rétablir la parenthèse d'origine →
   rouge.

`__tests__/flow-verrou-cli-coherence.test.js` :

11. L'extrait REFUS-AGENT est lu dans `steps/refus-agent.md`. Mutation : marqueurs
   absents du step → rouge.

`__tests__/commands-shape-coherence.test.js` :

12. R2 vert avec les deux fichiers dans `STEPS_EXCEPTIONS` ; O1 (autonomie) et F3
   (Substitutions) verts sur les deux fichiers neufs. Mutations : retirer un chemin
   de `STEPS_EXCEPTIONS` → R2 rouge ; écrire `sdd-run-ticket.md` dans un step neuf
   → O1 rouge.

`__tests__/skill-size-ceiling-coherence.test.js` :

13. `PLAFOND_SKILL` et `PLAFOND_STEPS` mis aux valeurs mesurées (D7) ; les deux
   tests de plafond verts.

`__tests__/points-d-arret-coherence.test.js` : aucun changement de test ; il doit
rester vert avec le registre de D6 (T4 fichier du périmètre, T5 section = titre du
fichier, filet mot à mot sur `steps/`).

## Vérification

1. Worktree `claude-config` : `npm install` (préalable explicite), puis `npm test`
   — suite complète verte, code de sortie lu directement.
2. Sur le disque, après rédaction (fichiers neufs suivis ou non) :
   `grep -c "REFUS-AGENT" commands/sdd-run-ticket.md` rend `0` (code 1 attendu),
   `grep -c "REFUS-AGENT" steps/refus-agent.md` rend `2`.
3. `wc -c commands/sdd-run-ticket.md` et `cat steps/*.md | wc -c` comparés aux
   plafonds écrits (D7).
4. Mutations-témoins des cas 2, 3, 5, 9, 10, 11 et 12 rejouées, chacune rouge puis
   restaurée par `Edit`.

## Challenge

Passe `/mature` du 2026-11-20, lot SKILL-237 · SKILL-238 · SKILL-241, cas 2
(lentilles archi et sceptique). Numérotation unique du lot.

- **11** — D1 prescrivait des renvois vers `commands/sdd-run-ticket.md`, interdits
  par la garde d'autonomie O1 des `steps/*.md`. **Révisée** (D1 : renvois par nom
  d'étape) — préco non contestée.
- **12** — R2 exige la déclaration des deux fichiers dans `STEPS_EXCEPTIONS`.
  **Révisée** (D2, Portée 5) — préco non contestée.
- **13** — F3 exige un paragraphe Substitutions par fichier. **Révisée** (D1) —
  préco non contestée.
- **14** — cas 9 et 21 du test de refus invalidés, non listés. **Révisée** (Tests 3
  et 4) — préco non contestée.
- **15** — l'ancre de fin de `exceptionBullet` n'existe pas dans le step.
  **Révisée** (Tests 7 : jusqu'à la fin du fichier) — préco non contestée.
- **16** — la résolution `homedir()` des pointeurs n'était gardée par aucun test,
  et `SECTIONS_DEPLACEES` ne couvre que des sections entières. **Révisée** (Tests 5
  et 9, mutation `~` littéral) — préco non contestée.
- **6** (lot) — `assertion-fenetre-coherence` absent du périmètre. **Révisée**
  (Portée 7) — préco non contestée.
- **17** — « Si une étape échoue (… lancement Agent) : stopper » contredisait le
  rejeu une fois le bloc sorti. **Révisée** (D5, Tests 10) — préco non contestée.
- **18** — « trois écritures reste vraie » affirmé sans constat. **Défendue,
  reformulée** (D4 : l'exception nommée suit l'énumération, rapport inchangé) —
  préco non contestée.
- **19** — `git grep -c` muet sur un fichier non suivi et sans correspondance.
  **Révisée** (Vérification 2 : `grep -c` sur le disque, code 1 attendu) — préco
  non contestée.
- **25** (lot) — `points-d-arret.json` aussi muté par SKILL-237. **Défendue** :
  passe séquentielle, SKILL-237 intégré avant — préco non contestée.
