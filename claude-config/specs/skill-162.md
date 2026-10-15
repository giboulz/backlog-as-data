---
id: SKILL-162
title: /sdd-run-ticket : rejouer le refus d'isolation par timeout de sonde avant unstart
type: ticket
status: parked
priority: should
kind: bug
---

# SKILL-162

## Symptôme

À l'Étape 6 de `/sdd-run-ticket`, l'appel `Agent` avec `isolation: "worktree"` est
refusé par le harnais :

> Refusing to use <worktree> as an isolation worktree: the protected checkout <main>
> has git metadata that could not be resolved, so its git identity could not be
> verified. Isolation is refused rather than assumed — recreate the worktree (or
> remove the corrupt .git entry) and retry.

Le skill traite ce refus comme un arrêt dur (rollback `unstart` de SKILL-159, puis
stop). Fréquence croissante : le décompte vit dans le candidat mémoire
`$HOME/.claude/memory/candidates/candidate-isolation-worktree-refusee-metadonnees-git.md`
(ses lignes « n= » et « Récurrence »). Le 2026-09-29, DECK-PAGE-17 (whereismycard) a
été refusé trois fois en 19 min (12:41, 12:55, 13:00), le 3ᵉ après relance par
l'utilisateur : les échecs peuvent se suivre. D'autres relances faites quelques
minutes plus tard sont passées (INFRA-73, DECK-PAGE-11). Chaque refus laisse aussi un
worktree `agent-*` verrouillé, parce que le harnais crée le worktree **avant** de
vérifier.

## Cause racine

Constatée le 2026-09-29 depuis une session backlog-cli ; trace complète dans le
candidat mémoire `candidate-isolation-worktree-refusee-metadonnees-git` (pool global).

- **Code du harnais** (`claude.exe` 2.1.284, lu dans le binaire) : la sonde du checkout
  protégé est `git rev-parse --absolute-git-dir --show-toplevel --git-common-dir` avec
  `timeout: 2000` ms. Un code de sortie non nul, hors « not a git repository » et
  timeout compris, rend `"error"`, qui s'affiche avec ce message. Sous Windows, le
  repli « no-repo » est désactivé.
- **Mesure** (dépôt whereismycard) : 0 sonde au-dessus de 2 s sur 200 au repos. Pendant
  un `git worktree add` concurrent, 2 appels à ~5,2 s sur ~9 essais.
- **Trace2 de l'appel lent** : git lui-même finit en ≤ 0,24 s. Les ~5 s sont perdues
  avant le démarrage de git.exe (création de processus Windows). La signature
  probable est un scan antivirus (Defender temps réel actif) sous la rafale
  d'écritures du checkout et des `npm install`.

Donc : ce refus est un **timeout transitoire**. Ce n'est jamais une corruption, et le
dépôt n'appelle aucun geste de réparation.

## Correction attendue

Tranchée à la maturation du 2026-09-29.

**D1 — Le critère « transitoire » est une sous-chaîne littérale du message.** Un
refus de l'outil `Agent` est **transitoire** si son message contient
`so its git identity could not be verified`. C'est la fin commune de toute la
famille « invérifiable » du harnais : une vérification qui **n'a pas pu se faire**
(timeout, sortie illisible), par opposition à une vérification qui a **conclu à un
défaut**. Les deux messages constatés (`has git metadata that could not be
resolved`, `has a .git entry that could not be examined`) en font partie. Tout
autre refus reste un **arrêt dur**, sans rejeu, comme aujourd'hui : worktree qui
contient le checkout protégé, répertoire git partagé, worktree mal enregistré,
redirection `core.worktree`. Ces refus-là ont conclu, rejouer ne changerait rien.

Moyen de constater le texte et le délai, sur la version installée (observé :
2.1.284 ; le chemin change à chaque mise à jour du harnais) :

```bash
node -e 'const s=require("fs").readFileSync(process.argv[1]).toString("latin1");console.log(s.includes("so its git identity could not be verified"), /var SJ=2000,Tmt=\[\.\.\.mn,"rev-parse"/.test(s))' "$APPDATA/Claude/claude-code/2.1.284/claude.exe"
```

Le critère ne cite **aucun** chemin ni numéro de version : si le harnais change son
texte, le refus redevient un arrêt dur. C'est le repli sûr, celui d'aujourd'hui.

**D2 — Rejeu immédiat de l'appel identique, deux fois au plus.** Sur un refus
transitoire, l'orchestrateur rejoue l'appel `Agent` **identique** (mêmes
paramètres, même prompt), **dans le même message** que la lecture du refus, sans
pause. Au plus **deux** rejeux, soit trois tentatives en tout. Pas de pause, pour
trois raisons :

- le refus met déjà 5 à 11 s à revenir (transcripts du 2026-09-29 : appel à
  10:41:53Z, refus à 10:41:58Z ; 10:55:53Z → 10:56:04Z) ;
- le décrochage qui fait dépasser les 2 s est provoqué par la création du worktree
  de **chaque** tentative : attendre avant la tentative suivante ne l'évite pas ;
- une pause exigerait un nouveau type de fin de tour (un `sleep` en arrière-plan).
  La liste fermée des fins de tour (§ Règles strictes, item 3) ne connaît que les
  agents lancés en arrière-plan, et le harnais bloque le `sleep` au premier plan.

Le `wip` posé par l'Étape 5.5 **reste en place pendant les rejeux** : un
implémenteur lancé à la 2ᵉ ou 3ᵉ tentative voit le ticket `wip`, exactement comme
au chemin nominal.

**D3 — Le rollback `unstart` et le STOP de SKILL-159 n'ont lieu qu'après le
dernier refus.** Trois issues :

- une tentative réussit → le cycle continue normalement (« Puis attends sa
  notification de fin »), rien n'est défait. Les worktrees des tentatives
  refusées sont signalés dans le récap final du cycle (Étape 7), comme résidus ;
- les trois tentatives sont refusées de façon transitoire → rollback `unstart`
  (inchangé : même condition `todo` à l'Étape 1.5, même bloc), puis STOP ;
- un rejeu rend un refus **non** transitoire → STOP immédiat, sans nouveau rejeu,
  avec rollback. Le compte des tentatives s'arrête là.

**D4 — Le STOP dit combien de tentatives, et nomme chaque worktree cité.** Le
gabarit gagne une ligne `Tentatives : <n>/3`. La ligne `Worktree du harnais
(locked)` énumère **chaque** chemin cité par **chaque** refus (règle D4 de
SKILL-159 inchangée : jamais un chemin lu dans `git worktree list`).

**D5 — Le skill dit que ce refus n'est pas une corruption.** Le message du harnais
prescrit « recreate the worktree (or remove the corrupt .git entry) ». Le skill
dit qu'il ne faut **pas** le suivre : le refus transitoire vient d'un délai de 2 s
dépassé par la sonde git du harnais, pas d'un `.git` corrompu. On ne cherche pas
de `.git` fautif, on ne propose de supprimer aucun worktree. Les worktrees
`locked` laissés par les tentatives sont des résidus à ranger par
`/worktree-clean`, jamais un préalable à la relance.

**D6 — `/sdd-run-lot` n'ajoute aucun rejeu à celui de `/sdd-run-ticket`.** Sa
puce « Un arrêt **sans question** » dit que le rejeu borné vit dans
`/sdd-run-ticket`, § Étape 6, et que la passe n'en ajoute pas : un STOP rendu
après les rejeux reste un arrêt sans question.

**D7 — SKILL-159, livrée, est supersédée sur son D3.** Bandeau d'une ligne en
tête de son D3 (« Aucun rejeu automatique »), nommant SKILL-162 : la cause
racine, que D3 disait non établie, l'est désormais (§ Cause racine ci-dessus).

## Portée

Fichiers touchés, tous dans `claude-config` :

1. `commands/sdd-run-ticket.md`, § Étape 6, **dans** l'extrait
   `<!-- REFUS-AGENT -->` … `<!-- /REFUS-AGENT -->` :
   - la clause « ⛔ **Ne rejoue pas l'appel**, ni ici ni dans `/sdd-run-lot` : la
     cause du refus n'est pas établie, un rejeu serait un pari sur un
     transitoire » est remplacée par le régime D1 à D3 : critère littéral,
     rejeu immédiat de l'appel identique, deux fois au plus, et « Ne rejoue pas
     l'appel » conservé pour **tout autre** refus ;
   - l'ordre est : critère et rejeu **avant** le bloc bash du rollback, que la
     prose dit joué **après le dernier refus** ;
   - la clause D5 (pas de corruption, pas de `.git` à chercher, pas de worktree à
     supprimer) ;
   - le gabarit du STOP gagne `Tentatives : <n>/3`, et la ligne `Worktree du
     harnais (locked)` énumère chaque chemin cité (D4).

   Hors de l'extrait, seule l'**Étape 7 — Confirmation** bouge : elle gagne une
   ligne qui nomme les worktrees des tentatives refusées quand une tentative a
   fini par réussir (D3), avec `/worktree-clean`. Elle n'en a aucune aujourd'hui ;
   elle ne parle de worktree que pour celui de l'Étape 5.7 en cross-repo. Constat :
   `awk '/^## Étape 7/{f=1} /^## Règles strictes/{f=0} f' commands/sdd-run-ticket.md | grep -n -i worktree`.
2. `commands/sdd-run-lot.md`, § Ce qui interrompt la passe, puce « Un arrêt
   **sans question** » : la phrase « en est un : aucun rejeu automatique » devient
   la clause D6. Constat de la phrase actuelle :
   `grep -n "aucun rejeu automatique" commands/sdd-run-lot.md`.
3. `tools/sdd/points-d-arret.json` : toute ligne neuve ou modifiée des deux
   fichiers ci-dessus qu'attrape le filet (`filet.source` du même fichier) est
   classée. `__tests__/points-d-arret-coherence.test.js` rougit sinon. L'entrée
   `anomalie` « Puis **STOP** » de l'Étape 6 reste (test 9 de
   `agent-refusal-rollback-coherence.test.js`).
4. `__tests__/agent-refusal-rollback-coherence.test.js` — le fichier du sujet,
   nommé d'après lui : cas mis à jour et cas neufs du § Tests.
5. `__tests__/skill-size-ceiling-coherence.test.js`, `PLAFOND_SKILL` :
   `commands/sdd-run-ticket.md` est **exactement** au plafond aujourd'hui (116 441
   octets LF, constat :
   `node -e "console.log(Buffer.byteLength(require('fs').readFileSync('commands/sdd-run-ticket.md','utf8').replace(/\r\n/g,'\n')))"`).
   Toute ligne ajoutée le franchit. Le plafond est **re-mesuré** dans le même
   commit, avec son commentaire daté (D8 de SKILL-27 : franchissement voulu,
   visible dans le diff). Alternative écartée : sortir l'extrait vers `steps/`.
   Il est lu à chaque refus, pas conditionnellement à un mode, et les tests 1 à
   10 l'attendent dans l'Étape 6.
6. `specs/skill-159.md` : le bandeau de supersession de D7, une ligne, en tête de
   son D3. Rien d'autre n'y est réécrit.

## Hors-scope

- Les refus aux **Étapes 6.3, 6.5 et 6.6.5** : ce sont des appels `Agent` sans
  `isolation`, lancés sur le worktree de l'implémenteur, avec un travail déjà
  commité. Ils restent régis par la puce de `/sdd-run-lot` « Un refus aux
  Étapes 6.3, 6.5 ou 6.6.5 laisse le ticket `wip` », inchangée.
- La cause machine (Defender, Dev Drive) : traitée hors ticket, le 2026-09-29, par
  la migration des dépôts sur un Dev Drive.
- Le signalement du délai de 2 s au harnais : relève de l'utilisateur.
- Le nettoyage automatique des worktrees `locked` : reste à `/worktree-clean`
  (D4 de SKILL-159, inchangé).

## Tests

Dans `__tests__/agent-refusal-rollback-coherence.test.js`, chacun avec sa
mutation-témoin nommée en commentaire, rejouée avant commit :

- **Cas 5 (mis à jour)** — la prose de l'extrait porte encore l'interdit de rejeu
  pour **tout autre** refus (`/ne rejoue pas/i`), et plus la justification
  « la cause du refus n'est pas établie ». Témoin : retirer « Ne rejoue pas » →
  rouge.
- **Cas 11 (neuf)** — la prose de l'extrait contient la sous-chaîne littérale
  `so its git identity could not be verified` (D1). Témoin : la tronquer → rouge.
- **Cas 12 (neuf)** — la prose prescrit un rejeu de l'appel **identique**, borné
  à **deux** rejeux, **sans pause** (D2). Témoin : remplacer « deux » par
  « trois », ou retirer « identique » → rouge.
- **Cas 13 (neuf)** — la clause de rejeu **précède** le bloc bash du rollback dans
  l'extrait, et la prose dit que le rollback a lieu après le **dernier** refus
  (D3) ; la prose couvre aussi le refus non transitoire rendu par un rejeu (STOP
  immédiat). Témoin : déplacer la clause après le bloc → rouge.
- **Cas 14 (neuf)** — le gabarit du STOP porte `Tentatives :` et une ligne de
  worktree qui énumère chaque chemin cité (D4). Témoin : retirer `Tentatives` du
  gabarit → rouge.
- **Cas 15 (neuf)** — la prose dit que ce refus n'est pas une corruption, et
  interdit de chercher un `.git` fautif ou de supprimer un worktree (D5). Témoin :
  retirer la phrase → rouge.
- **Cas 7 (mis à jour)** — la puce de `/sdd-run-lot` renvoie au rejeu de
  `/sdd-run-ticket`, § Étape 6, et dit que la passe n'en ajoute aucun (D6). Les
  trois autres assertions du cas (implémenteur, renvoi à l'Étape 6, « figure dans
  la ligne de reprise ») restent. Témoin : retirer la clause D6 → rouge.
- **Cas 16 (neuf)** — `specs/skill-159.md` porte, sur la ligne qui précède
  `**D3 — Aucun rejeu automatique`, un bandeau qui nomme `SKILL-162` (D7).
  Témoin : retirer le bandeau → rouge.
- **Cas 17 (neuf)** — l'Étape 7 — Confirmation porte la ligne des worktrees
  laissés par des tentatives refusées, avec `/worktree-clean` (D3, Portée 1).
  Témoin : retirer la ligne → rouge.

Restent verts sans retouche : cas 1 à 4, 6, 8, 9 et 10 (ils portent sur le bloc
bash, les marqueurs, la prose de D4/D5 de SKILL-159, le registre et la puce
« checkout live »). Cas invalidés et réécrits : 5 et 7.

Hors de ce fichier :

- `__tests__/points-d-arret-coherence.test.js` : vert, une fois les lignes
  neuves classées (Portée, point 3) ;
- `__tests__/skill-size-ceiling-coherence.test.js` : vert avec `PLAFOND_SKILL`
  re-mesuré (Portée, point 5) ;
- `__tests__/sdd-run-lot-coherence.test.js` : vert sans retouche. Constat qu'il
  n'assert pas la phrase remplacée :
  `grep -n "aucun rejeu" __tests__/sdd-run-lot-coherence.test.js` ne rend rien.

## Vérification

Depuis le worktree de l'implémenteur (`<home>/claude-config-wt/<nom>`, hors de
l'arborescence de `claude-config`) : `npm install` d'abord, préalable explicite du
`CLAUDE.md` global pour ce dépôt. Puis :

```bash
npx vitest run __tests__/agent-refusal-rollback-coherence.test.js __tests__/points-d-arret-coherence.test.js __tests__/skill-size-ceiling-coherence.test.js __tests__/sdd-run-lot-coherence.test.js
```

```bash
npm test
```

Vérification manuelle, **à l'usage** : au prochain refus transitoire sur un
`/sdd-run-ticket` réel, le récap montre les tentatives. Aucun moyen de provoquer
le refus à la demande : il dépend d'un décrochage machine (§ Cause racine).

## Challenge

Maturation du 2026-09-29, cas 2 (lentilles archi et sceptique). Objections
fusionnées et numérotées par l'orchestrateur.

1. **Rejeu immédiat, pause, ou pas de rejeu** (D2). Les succès consignés sont des
   relances à quelques minutes ; DECK-PAGE-17 a été refusé trois fois en 19 min ;
   aucune donnée depuis la migration des dépôts sur Dev Drive (le refus de
   DECK-PAGE-23 du même soir venait encore de l'ancien checkout sur C:).
   → **Tranchée par l'utilisateur : ticket `parked`.** On attend de voir si le
   refus se reproduit depuis D:. S'il ne revient pas, le ticket est caduc. S'il
   revient, on regarde si une relance immédiate passe, puis on tranche entre rejeu
   immédiat et rejeu après pause, sur données. Tant que ce point n'est pas
   tranché, les § Correction attendue, Portée, Tests et Vérification ci-dessus
   sont un **brouillon** : à reprendre à la dé-parcage, avec les points 2 à 13.
2. **`/worktree-clean` ne sait pas supprimer un worktree `locked`**
   (`git worktree remove` sans forçage, `commands/worktree-clean.md`, § Étape 5.1).
   → Reporté avec le ticket.
3. **`locateImplementer` (`tools/sdd/preflight.mjs`) peut retenir un worktree
   refusé** quand le ticket était déjà `wip` (pas de commit `start`) et que le
   dernier commit de `main` cite l'id entre parenthèses. → Reporté avec le ticket.
   → Fermé par SKILL-166 (localisation par la plage `main..HEAD`).
4. **Symptôme** : « presque toujours » et un compte non sourcé. → Révisée (préco
   non contestée).
5. **Critère D1 trop large** : la fin `so its git identity could not be verified`
   couvre aussi des défauts conclus (dépôt nu, lien symbolique, `.git` présent
   que git ne résout pas). → Reporté : à resserrer aux deux messages du checkout
   protégé.
6. **D5 « jamais une corruption »** faux pour cette même famille. → Reporté : à
   remplacer par un diagnostic (rejouer la sonde exacte du harnais).
7. **Résidus nommés à l'Étape 7 seulement**, qu'un STOP en cours de cycle
   n'atteint pas. → Reporté : les nommer au moment du succès.
8. **« Dans le même message »** ambigu (appels parallèles). → Reporté.
9. **Hors-scope** : il citait `SendMessage`, que le skill n'emploie pas. →
   Révisée (préco non contestée).
10. **Citation fausse** dans la puce de `commands/sdd-run-lot.md`
    (« worktree could not be verified » n'est pas le texte de ce refus). →
    Reporté.
11. **Pièges de test** : second `Puis **STOP**`, littéral `Agent({` dans
    l'extrait, commentaire d'en-tête du fichier de test. → Reporté.
12. **Cross-repo** : ce refus n'y survient pas (pas d'`isolation`). → Reporté.
13. **Tests imprécis** (`wip` pendant les rejeux, lien « deux » ↔ `/3`, deux
    littéraux, portée de « Ne rejoue pas », ligne vide avant le bandeau). →
    Reporté.
14. **Le commit `start` de l'Étape 5.5 comme déclencheur.** → Défendue (préco non
    contestée) : il n'écrit que deux fichiers ; la rafale d'écritures est le
    checkout du worktree créé par le harnais (0 décrochage sur 200 sondes au
    repos, 2 sur ~9 pendant un `git worktree add`).
15. **Frontmatter sans triplet.** → Défendue (préco non contestée) : le triplet se
    pose à la fin de `/mature`, et le ticket est parqué avant.
16. **Vérification « à l'usage » sans critère.** → Reporté avec le point 1.
