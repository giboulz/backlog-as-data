---
id: SKILL-14
title: Outiller l Etape 6.1 : localisation du worktree implementeur + SHA dans le verbe locate de preflight
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: think-hard
  review: deep
  matured: 2026-07-22
---

# SKILL-14 — Outiller l'Étape 6.1 : `locate` dans `preflight.mjs`

**Dépend de** : SKILL-13 (l'outil `tools/sdd/preflight.mjs` doit exister — ce ticket
lui ajoute un second verbe `locate`).

## Problème

[[SKILL-13]] a sorti la mécanique déterministe **amont** (Étapes 1→4.5) du skill vers
`tools/sdd/preflight.mjs`, mais a **explicitement repoussé** l'Étape 6.1 pour borner
son diff (D4, « ticket suiveur à signaler »). Signalé par l'implémenteur **et** deux
relecteurs vierges à la revue.

L'Étape 6.1 de `commands/sdd-run-ticket.md` — **localiser le worktree de
l'implémenteur et lire son SHA** — est de la mécanique déterministe restée en prose :
deux blocs ```bash (une boucle `git worktree list … grep "(<TICKET-ID>)"` en
same-repo ; une vérification `git -C "<chemin_worktree>" …` en cross-repo) plus un
contrôle `printf … | wc -c` du SHA à 40 caractères. Cette étape est
**attestation-critique** : le SHA qu'elle produit est l'ancre que le relecteur vierge
vérifie (`test "$(git rev-parse HEAD)" = "<SHA_IMPL>"`). Le mode de défaillance
documenté — un SHA transcrit à 39 caractères qui fait échouer l'assertion du relecteur
— vient précisément de ce que la valeur transite par de la prose.

## D1 — Un verbe `locate`, dans l'outil existant

Le foyer naturel est un **second verbe** de `tools/sdd/preflight.mjs`, pas un nouveau
fichier : même domaine (mécanique déterministe de `/sdd-run-ticket`), même contrat
(entrées → JSON), même invariant d'autonomie ([[SKILL-13]] D1 — n'importe rien du
bundle backlog). `main(argv)` ne gère aujourd'hui que `resolve` : le dispatcher doit
brancher sur `args._[0]` (`resolve` **ou** `locate`), sans rien changer au chemin
`resolve` existant.

## D2 — Contrat du verbe `locate`

```
node tools/sdd/preflight.mjs locate --ticket <ID> --mode <same-repo|cross-repo> \
     --session-root <chemin> [--worktree <chemin>]
```

émet **un seul objet JSON** sur stdout, ou sort en erreur (code non nul + message) :

```
{
  "ticket": "SKILL-14",
  "found": true,
  "worktree": "/c/Users/moi/claude-config-wt/skill-14",  // le worktree localisé
  "sha": "d810326d5b412f573d5a3768c184da06faf5f543",       // 40 car., lu par git
  "commitSubject": "feat(SKILL-14): ..."                    // le sujet du HEAD
}
```

- **`found: false`** (pas d'erreur de code) quand aucun worktree ne porte, en HEAD, un
  commit dont le **sujet** contient `(<TICKET-ID>)` : c'est le cas « rien commité /
  worktree disparu » de l'Étape 6.1, que le skill traite en stoppant.
- **`sha`** est **toujours lu par `git rev-parse HEAD`**, donc 40 caractères **par
  construction**. C'est le cœur du ticket : la valeur ne transite plus par une prose
  recopiable. L'orchestrateur la lit dans ce champ JSON — le contrôle `wc -c` du skill
  devient sans objet **côté obtention** (voir D4 pour la nuance transcription).

Sélection du worktree selon `--mode` :

- **`same-repo`** : scanner `git -C <session-root> worktree list --porcelain`, et pour
  chaque worktree lire `git -C <w> log -1 --pretty=%s` ; retenir le **premier** dont
  le sujet contient `(<TICKET-ID>)`. `--worktree` est ignoré (le harnais a attribué
  l'isolé, on le découvre).
- **`cross-repo`** : `--worktree` est **requis** (le skill l'a créé, Étape 5.7) ; on
  ne scanne pas — on **vérifie** que le HEAD de ce worktree porte bien
  `(<TICKET-ID>)`. `--worktree` manquant en cross-repo → erreur d'argument.

⚠️ **Amendée par [[SKILL-166]]** — la sélection ne lit plus le seul sujet du
HEAD : un worktree est retenu ssi **au moins un** sujet de sa plage `main..HEAD`
porte `(<TICKET-ID>)` (un `chore(backlog): new …` licite peut occuper la
pointe). En same-repo, `--worktree` n'est plus ignoré : il **filtre** les
candidats. En cross-repo, c'est la plage du worktree fourni qui est vérifiée.
`found: false` couvre aussi le commit déjà sur `main` (plage vide), et le JSON
gagne `candidates` et `refError`. `sha` et `commitSubject` restent ceux du HEAD.
Voir `specs/skill-166.md` § Portée 2. Le corps ci-dessus n'est pas réécrit.

⚠️ **Symétrie avec l'Étape 6.1 actuelle** : en cross-repo, un `git worktree list` nu
énumérerait les worktrees du repo de la **session**, où le commit n'existe pas — d'où
le `--worktree` explicite. La règle « une commande git vise son repo » de [[SKILL-09]]
est reprise **en code** ici (chaque `git` porte son `-C`).

## D3 — Fonction exportée et ses cas de test (SDD : lister chaque cas)

`export function locateImplementer({ sessionRoot, ticketId, mode, worktreePath })`
→ `{ found, worktree, sha, commitSubject }`. Tests dans
`__tests__/sdd-preflight-coherence.test.js` (le fichier de SKILL-13, étendu), sur des **dépôts
git jetables** avec worktrees réels (même pattern de fixtures que `checkSpecOnMain`).

⚠️ **Amendée par [[SKILL-166]]** — la signature gagne `ref` (défaut `main`) et le
retour gagne `candidates` (tableau, jamais `null`) et `refError` ; les cas
« dont le HEAD porte » se lisent désormais « dont la plage `main..HEAD` porte ».
Les cas (a) à (k) restent vrais (commit unique sur la branche) ; les cas (l) à
(s) s'y ajoutent. Voir `specs/skill-166.md` § Portée 2 et § Tests. Le corps
ci-dessous n'est pas réécrit.

- **same-repo** : (a) un worktree dont le HEAD porte `(<TICKET-ID>)` → `found:true`,
  `worktree` = ce chemin, `sha` = 40 caractères, `commitSubject` exact ; (b) aucun
  worktree ne matche → `found:false` ; (c) plusieurs worktrees, un seul porte le bon
  scope → sélectionne le bon (pas un homonyme d'un autre ticket) ; (d) le `sha` rendu
  fait **exactement 40 caractères** (assertion de longueur explicite).
- **cross-repo** : (e) `worktreePath` fourni, son HEAD porte `(<TICKET-ID>)` →
  `found:true` + `sha` ; (f) `worktreePath` fourni mais son HEAD ne matche pas →
  `found:false` (le dernier commit n'est pas celui du ticket) ; (g) `worktreePath`
  absent en cross-repo → erreur (levée ou `found:false` documenté — l'implémenteur
  tranche et teste le comportement choisi).
- **`main(argv)` verbe `locate`** : (h) CLI same-repo → JSON attendu ; (i) CLI
  cross-repo → JSON avec `worktree`/`sha` ; (j) `--ticket`/`--mode` manquant → code
  non nul + message ; (k) le verbe `resolve` **reste inchangé** — un test existant de
  `resolve` doit rester vert (garde anti-régression du dispatcher).

## D4 — Rewiring de l'Étape 6.1, borné

> ⚠️ **Supersédé par SKILL-125** : l'Étape 6.1 n'appelle plus
> `node tools/sdd/preflight.mjs locate …` mais le verbe `start` de
> `tools/sdd/gate.mjs`, qui IMPORTE `locateImplementer` et y ajoute le constat
> d'état de départ de l'Étape 6.2. Le verbe CLI `locate` n'est pas retiré pour
> autant, et le reste de cette section vaut toujours — la nuance transcription
> en particulier.

Réécrire **la seule Étape 6.1** de `commands/sdd-run-ticket.md` : remplacer les deux
blocs ```bash (boucle same-repo + vérification cross-repo) **et** le contrôle
`wc -c` par un unique appel `node tools/sdd/preflight.mjs locate …`, dont le skill lit
`found` / `worktree` / `sha`.

- `found:false` → le skill stoppe (« rien commité / worktree disparu »), exactement
  comme aujourd'hui.
- `<WORKTREE_IMPL>` = `worktree` du JSON ; `<SHA_IMPL>` = `sha` du JSON.

⚠️ **Nuance transcription — ne pas sur-vendre le fix.** L'outil **supprime** le risque
à l'**obtention** (le SHA sort de `git`, plus d'une prose d'implémenteur). Mais
l'orchestrateur **recopie** ensuite `<SHA_IMPL>` dans le prompt du relecteur (Étape
6.3) : cette copie-là reste manuelle et hors périmètre (elle vit dans la composition
du prompt, domaine des templates). Le skill doit donc continuer d'exiger que le SHA
soit repris **verbatim du champ JSON** — la garantie « 40 caractères par
construction » ne dispense pas de copier juste. Documenter ce point là où vivait le
`wc -c`, pour que sa disparition ne se lise pas comme « le risque a disparu ».

⛔ **Hors du rewiring** (ce ticket n'y touche pas) : les Étapes 6.2 à 6.7 (gate de
revue, prose de jugement), les deux templates ([[SKILL-12]]), et le verbe `resolve`
([[SKILL-13]], inchangé).

## D5 — Garder F1–F4 vert

Le rewiring retire des blocs ```bash de l'Étape 6.1 et en ajoute un court (`node …
locate …`). F2 : les blocs restants valides ; le compte de blocs baisse
mécaniquement (attendu, comme [[SKILL-13]]). F1 : aucun `$`+chiffre introduit. F3 :
si un placeholder n'est plus utilisé après le rewiring, retirer sa déclaration
« Substitutions » (sens 2) ; `<WORKTREE_IMPL>` et `<SHA_IMPL>` restent utilisés
(Étapes 6.2→6.7) donc leur déclaration reste. ⚠️ `preflight.mjs` n'est pas scanné par
F1–F4 — sa sécurité vient de ses tests vitest (D3).

## Vérification de fond — dogfooding

Comme [[SKILL-13]] : le verbe `locate` doit fonctionner en réel des deux côtés.
Le rapport montre sa sortie JSON sur au moins un cas (idéalement le worktree d'un
ticket réellement en cours, ou une fixture équivalente).

## Tests

- `__tests__/sdd-preflight-coherence.test.js` **étendu** : tous les cas de D3. C'est le test qui
  doit **rater d'abord** (le verbe `locate` n'existe pas encore).
- **`npm test` vert** au global (nouveaux cas + `resolve` inchangé + F1–F4 après
  rewiring). ⚠️ `npm install` préalable dans le worktree (hors arborescence).
- **Preuve avant/après** : les blocs ```bash de l'Étape 6.1 disparus comptés
  avant/après ; nouveaux cas rouges avant le verbe, verts après.

## Hors périmètre

- La gate de revue (Étapes 6.2–6.7) et les templates ([[SKILL-12]]).
- Le verbe `resolve` de [[SKILL-13]] (inchangé — seul le dispatcher gagne une branche).
- Toute modification du bundle `backlog.mjs` : interdit (l'outil est autonome, D1).
