---
id: SKILL-162
title: /sdd-run-ticket : rejouer le refus d'isolation par timeout de sonde avant unstart
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-10-24
---

# SKILL-162

## Symptôme

À l'Étape 6 de `/sdd-run-ticket`, l'appel `Agent` avec `isolation: "worktree"` est
refusé par le harnais, avec un message de la forme :

> Refusing to use <worktree> as an isolation worktree: the protected checkout <main>
> has git metadata that could not be resolved, so its git identity could not be
> verified. Isolation is refused rather than assumed — recreate the worktree (or
> remove the corrupt .git entry) and retry.

Le skill traite ce refus comme un arrêt dur : rollback `unstart` (SKILL-159), puis
STOP, sans rejeu. La passe `/sdd-run-lot` s'arrête avec lui.

Fréquence, constatée dans le candidat mémoire qui tient le journal des occurrences —
`$HOME/.claude/memory/candidates/candidate-isolation-worktree-refusee-metadonnees-git.md`
(ses lignes « n= ») et son voisin
`candidate-reprise-agent-refusee-transitoirement.md`, plus un troisième de la même
famille, `candidate-isolation-worktree-refusee-identite-git.md` (GROWTH-17,
2026-09-16). Le premier journal compte à lui seul **n=35** au 2026-10-23, dont deux
le 2026-10-23 (DECK-PAGE-139, DECK-PAGE-143) ; ce compte n'inclut pas les deux
autres. Le refus revient depuis la
migration des dépôts sur le Dev Drive `D:` (« protected checkout D:/whereismycard »,
2026-10-17 puis 2026-10-23) : la condition de dé-parcage posée au § Challenge du
2026-09-29 (point 1) est remplie.

Ce que le journal montre, et seulement ça :

- **Moment** : depuis le 2026-09-29, presque chaque refus tombe au **premier**
  lancement d'un cycle, **quelques secondes après** un `/send` (fast-forward, hook
  `merge`, parfois un rebase en conflit régénéré) puis le commit
  `chore(backlog): start` de l'Étape 5.5.
- **Relance quelques minutes plus tard** : passée à chaque fois qu'elle a été tentée
  (INFRA-73, DECK-PAGE-11, DECK-PAGE-17 à sa 4ᵉ tentative), **sauf** la série
  DECK-PAGE-17 du 2026-09-29 (trois refus en 19 min, sur l'ancien checkout `C:`).
  SEC-05 (2026-10-18) n'en est pas une preuve : son refus portait le libellé
  `config_unreadable`, que D1 exclut, et sa relance a eu lieu dans une autre
  conversation.
- **Relance immédiate, appel identique** : deux essais seulement — un passé (INFRA-53),
  un refusé (PKG-39, 2026-09-15).
- **Libellés** : trois formulations vues pour la même famille (« has git metadata
  that could not be resolved », « git could not be run to resolve it », et une fois
  « Could not read the repository git config to neutralize filter drivers »).
- **Résidus** : chaque tentative refusée laisse un worktree `agent-*` verrouillé
  (`locked`) — le harnais crée le worktree **avant** de vérifier.

## Cause racine

Constatée le 2026-09-29 sur le harnais 2.1.284, **re-constatée le 2026-10-24 sur le
harnais installé, 2.1.308** (lecture du binaire, moyen ci-dessous).

- La sonde du checkout protégé est
  `git rev-parse --absolute-git-dir --show-toplevel --git-common-dir`, avec un
  délai de **2 000 ms** (`var Hke=2000` en 2.1.308). Un code de sortie non nul, délai
  dépassé compris, rend `"error"`, et `"error"` devient l'un des refus de la famille
  « invérifiable » ci-dessous.
- Mesure du 2026-09-29 (dépôt whereismycard) : 0 sonde au-dessus de 2 s sur 200 au
  repos ; pendant un `git worktree add` concurrent, 2 appels à ~5,2 s sur ~9 essais.
  La trace2 de l'appel lent montre git fini en ≤ 0,24 s : le temps est perdu avant le
  démarrage de `git.exe` (création de processus Windows sous la rafale d'écritures,
  signature probable d'un scan antivirus).
- **Deux sources de rafale, pas une.** (1) Le `/send` et le commit `start` qui
  précèdent le lancement : le moment constaté au § Symptôme (quelques secondes
  après) les désigne. (2) Le checkout du worktree que le harnais crée **lui-même**,
  juste avant de vérifier (point 14 du Challenge du 2026-09-29) : chaque tentative,
  rejeu compris, refait cette rafale. La pause de D2 laisse retomber la première ;
  elle ne peut rien contre la seconde. C'est une limite assumée : les relances faites
  quelques minutes plus tard, qui subissaient la seconde mais plus la première, sont
  passées presque à chaque fois (§ Symptôme).

**La famille « invérifiable ».** En 2.1.308, tous ces refus passent par une même
fonction qui suffixe le motif par `, so its git identity could not be verified.`.
Elle porte **deux sortes** de motifs :

| Motif (texte du harnais) | Sorte |
|---|---|
| `the protected checkout <racine> has git metadata that could not be resolved` | **la vérification n'a pas pu se faire** — sonde git en erreur ou hors délai |
| `the protected checkout <racine> has a .git entry that could not be examined` | **n'a pas pu se faire** — lecture de l'entrée `.git` en erreur autre qu'« absente » |
| `git could not be run to resolve it` | **n'a pas pu se faire** — sonde git du worktree en erreur ou hors délai |
| `its .git entry exists but could not be examined` | **n'a pas pu se faire** — même lecture, côté worktree |
| `it is a symbolic link, so the tree it would isolate into cannot be pinned down` | **a conclu** — un défaut réel |
| `it is a bare repository, not a working tree` | **a conclu** |
| `a .git entry exists there but git could not resolve it` | **a conclu** — git a répondu « pas un dépôt » |
| `its git directory (<chemin>) could not be safely compared with the protected checkout's` | **indéterminé** — traité comme « a conclu » (repli sûr) |

Ce tableau n'est **pas** l'inventaire complet de la famille : il porte les quatre
motifs « n'a pas pu se faire » qu'on a vus ou qui en sont le pendant direct, et les
motifs qui concluent. Le binaire en porte d'autres, voisins et non classés ici (par
exemple `its ref storage could not be fully examined`, ou
`its working tree resolves to a path that cannot be safely compared`) : non
reconnus par D1, ils restent un arrêt dur, le repli sûr.

Le refus « Could not read the repository git config to neutralize filter drivers »
vient d'une **autre** fonction (création du worktree, raison `config_unreadable`) :
il n'est pas dans cette famille et n'a été vu qu'une fois.

Moyen de constater ces textes et le délai sur la version installée — le chemin du
binaire change à chaque mise à jour, le dossier de version se lit par `ls` :

```bash
ls "$LOCALAPPDATA/Claude-Data/"*/claude-code/
node -e 'const s=require("fs").readFileSync(process.argv[1]).toString("latin1");for(const n of ["so its git identity could not be verified","has git metadata that could not be resolved","has a .git entry that could not be examined","git could not be run to resolve it","its .git entry exists but could not be examined","var Hke=2000"])console.log(s.includes(n),n)' "$LOCALAPPDATA/Claude-Data/<dossier>/claude-code/<version>/<build>/claude.exe"
```

Donc : les quatre motifs « n'a pas pu se faire » sont un **délai ou une lecture
manqués**, pas une corruption, et rien dans le dépôt n'appelle de réparation. Les
autres motifs de la famille, eux, ont conclu : un rejeu ne changerait rien.

## Correction attendue

**D1 — Le critère « transitoire » est une liste fermée de quatre motifs.** Un refus
de l'outil `Agent` est **transitoire** si son message contient
`so its git identity could not be verified` **et** l'un des quatre motifs « n'a pas
pu se faire » du tableau de la § Cause racine, en sous-chaîne littérale :

1. `has git metadata that could not be resolved`
2. `has a .git entry that could not be examined`
3. `git could not be run to resolve it`
4. `its .git entry exists but could not be examined`

Tout autre refus reste un **arrêt dur** sans rejeu, comme aujourd'hui : les motifs
« a conclu » ou « indéterminé » de la même famille, le refus `config_unreadable`
(n=1, pas assez vu pour le classer), et tous les autres refus du harnais. Si le
harnais change ses textes, aucun motif ne correspond plus et le refus redevient un
arrêt dur : c'est le repli sûr, celui d'aujourd'hui. Les motifs ne citent ni chemin
ni numéro de version.

**D2 — Rejeu de l'appel identique, deux fois au plus, chacun après une pause de
60 s.** Sur un refus transitoire, l'orchestrateur lance une pause de 60 secondes —
la commande `sleep 60` par l'outil **Bash**, avec `run_in_background: true`, dont il
attend la notification — puis rejoue l'appel **identique** : mêmes paramètres, même
prompt, c'est-à-dire le prompt d'appel figé de l'Étape 6 rempli des mêmes valeurs.
Au plus **deux** rejeux, soit trois tentatives en tout. La pause n'est pas un
`sleep` au premier plan : la description de l'outil Bash du harnais le dit bloqué
(« Foreground `sleep` is blocked »), c'est le moyen de le constater. C'est une
attente `reprise-auto`, que la liste fermée des fins de tour connaît déjà (item 3,
« une commande lancée avec ce drapeau »). Une compaction pendant la pause relève de
la limite déjà déclarée de `/sdd-run-lot` (§ Compaction).

Pourquoi une pause et pas un rejeu immédiat, sur les données du § Symptôme : les
refus tombent dans les secondes qui suivent une rafale d'écritures ; les relances
faites quelques minutes plus tard sont passées, sauf une série ; les relances
immédiates n'ont que deux essais, un passé et un refusé. 60 s laisse retomber la
rafale du `/send` sans faire attendre plus de deux minutes au pire. Ce choix est
soumis à l'utilisateur au § Challenge du 2026-10-24 (point 1).

Le `wip` posé par l'Étape 5.5 **reste en place pendant les pauses et les rejeux** :
un implémenteur lancé à la 2ᵉ ou 3ᵉ tentative voit le ticket `wip`, exactement comme
au chemin nominal.

**D3 — Le rollback `unstart` et le STOP de SKILL-159 n'ont lieu qu'après le dernier
refus.** Trois issues, et seulement trois :

- une tentative réussit → le cycle continue normalement (« Puis attends sa
  notification de fin »), rien n'est défait. Dans le même message que ce lancement
  réussi, l'orchestrateur **nomme** les worktrees des tentatives refusées, comme
  résidus à retirer par `/cloture` (D4, D5) — au moment du succès, pas à l'Étape 7,
  qu'un STOP plus tard dans le cycle n'atteindrait pas. Ces résidus n'ont aucun
  commit au-delà de `main` : la localisation de l'implémenteur, qui cherche sur la
  plage `main..HEAD` (`tools/sdd/preflight.mjs`, en-tête, SKILL-166), ne les retient
  pas ;
- les trois tentatives sont refusées de façon transitoire → rollback `unstart`
  (inchangé : même condition `todo` lue à l'Étape 1.5, même bloc), puis STOP ;
- une tentative rend un refus **non** transitoire → rollback, puis STOP, sans
  nouvelle pause ni nouveau rejeu. Le compte des tentatives s'arrête là.

**D4 — Le STOP dit combien de tentatives, et nomme chaque worktree cité.** Le gabarit
du STOP gagne une ligne `Tentatives : <n>/3`. La ligne `Worktree du harnais (locked)`
énumère **chaque** chemin cité par **chaque** refus, jamais un chemin lu dans
`git worktree list` (règle D4 de SKILL-159, inchangée).

**D5 — Le skill dit que ces quatre motifs ne sont pas une corruption.** Le message du
harnais prescrit « recreate the worktree (or remove the corrupt .git entry) ». Pour
un refus **transitoire** au sens de D1, le skill dit de ne **pas** le suivre : la
vérification n'a pas pu se faire (délai ou lecture manqués), elle n'a rien trouvé de
cassé. On ne cherche pas de `.git` fautif, on ne propose de supprimer aucun
worktree, et les worktrees `locked` laissés par les tentatives sont des **résidus**,
jamais un préalable à la relance. Pour un refus non transitoire, le skill ne dit
rien de plus qu'aujourd'hui.

**D5 bis — Les résidus se retirent par `/cloture`, plus par `/worktree-clean`.**
Le skill envoyait jusqu'ici le worktree `locked` d'un refus vers `/worktree-clean`,
qui ne sait pas le retirer : il joue `git worktree remove` sans forçage, que git
refuse sur un worktree verrouillé (`commands/worktree-clean.md`, § Étape 5.1).
`/cloture`, lui, le sait déjà : il relève chaque refus « Refusing to use <chemin> as
an isolation worktree » du transcript de la conversation, déverrouille le worktree
puis le retire (`tools/cloture/cloture.mjs`, `agentsFromTranscript` et l'étape
« Verrou résiduel d'un refus »). Chaque tentative refusée est un appel distinct,
donc un résidu distinct qu'il relève. Toutes les mentions de ces résidus dans
l'extrait — prose, message du succès après rejeu, gabarit du STOP — nomment
`/cloture`. Décidé par l'utilisateur à la maturation du 2026-10-24.

**D6 — Le régime ne vaut que pour le lancement en `isolation: "worktree"`.** En
cross-repo, l'implémenteur est lancé **sans** `isolation` dans un worktree monté à
l'Étape 5.7 (`steps/cross-repo.md`) : la vérification d'isolation n'y a pas lieu, et
tout refus y reste un arrêt dur, sans rejeu.

**D7 — `/sdd-run-lot` n'ajoute aucun rejeu à celui de `/sdd-run-ticket`.** Sa puce
« Un arrêt **sans question** » dit que le rejeu borné vit dans `/sdd-run-ticket`,
§ Étape 6, et que la passe n'en ajoute pas : un STOP rendu après les rejeux reste un
arrêt sans question. La même puce cite le refus par un texte qui n'est pas le sien
(« worktree could not be verified » n'est pas une sous-chaîne du message) : elle
cite `so its git identity could not be verified`.

**D8 — SKILL-159, livrée, est supersédée sur son D3.** Bandeau d'une ligne en tête de
son D3 (« Aucun rejeu automatique »), nommant SKILL-162 : la cause racine, que ce D3
disait non établie, l'est désormais.

## Portée

Fichiers touchés, tous dans `claude-config` :

1. `commands/sdd-run-ticket.md`, § Étape 6, **dans** l'extrait
   `<!-- REFUS-AGENT -->` … `<!-- /REFUS-AGENT -->` :
   - la phrase « ⛔ **Ne rejoue pas l'appel**, ni ici ni dans `/sdd-run-lot` : la
     cause du refus n'est pas établie, un rejeu serait un pari sur un
     transitoire. » est remplacée par le régime D1 à D3 et D6 : les quatre motifs
     littéraux, la pause en arrière-plan, le rejeu de l'appel identique deux fois au
     plus, et « Ne rejoue pas l'appel » conservé pour **tout autre** refus et pour
     le cross-repo ;
   - ce régime se place **avant** le bloc bash du rollback, que la prose dit joué
     **après le dernier refus** ;
   - le paragraphe d'ouverture de l'extrait (« Ici, l'Étape 5.5 a déjà posé `wip`
     … Tu défais ce qu'elle a posé ») est réécrit pour que le rollback n'ait lieu
     qu'**après le dernier refus**, jamais dès le premier — sinon l'extrait porte
     deux consignes contraires ;
   - la clause D5, et D5 bis : la phrase « Tu ne le nettoies pas : `/worktree-clean`
     reste l'outil de l'utilisateur » et la flèche `→ /worktree-clean` du gabarit
     nomment `/cloture` ;
   - le gabarit du STOP gagne `Tentatives : <n>/3`, et sa ligne
     `Worktree du harnais (locked)` énumère chaque chemin cité (D4) ;
   - ⛔ **aucun nouveau bloc clôturé** dans l'extrait : les tests lisent
     `[bloc bash, gabarit du STOP]` par position (cas 6 et 10). La commande de pause
     s'écrit en ligne dans la prose (`` `sleep 60` ``) ;
   - ⛔ **une seule** occurrence de `Puis **STOP**` dans l'extrait : c'est la
     locution du registre (cas 9). Les trois issues de D3 y mènent toutes ;
   - ⛔ l'extrait ne cite **ni** le littéral `Agent({` **ni** la locution en gras
     `Puis **attends sa notification de fin**` : le cas 1 exige que le marqueur
     ouvrant suive le **dernier** `Agent({` de l'Étape 6 et que le marqueur fermant
     précède la **première** locution d'attente ; une citation de l'un ou l'autre
     dans l'extrait le ferait rougir. D3 cite l'attente sans gras.

   Hors de l'extrait, deux phrases bougent, et seulement elles :
   - § Règles strictes, « Où ton tour se termine — liste fermée », item 3 : la
     parenthèse gagne « Étape 6, pause avant un rejeu ». Constat de la ligne
     actuelle : `grep -n "Étape 6.7, \`/send\` délégué" commands/sdd-run-ticket.md` ;
   - aucune ligne à l'Étape 7 : D3 nomme les résidus au moment du succès.
2. `commands/sdd-run-lot.md`, § Ce qui interrompt la passe, puce « Un arrêt
   **sans question** » : la citation du refus et la phrase « en est un : aucun rejeu
   automatique » deviennent la clause D7. Constat :
   `grep -n "aucun rejeu automatique\|worktree could not be verified" commands/sdd-run-lot.md`.
3. `tools/sdd/points-d-arret.json` : toute ligne neuve ou modifiée des deux fichiers
   ci-dessus qu'attrape le filet (`filet.source` du même fichier) est classée ; la
   pause de D2 l'est en `reprise-auto`, sous la locution `pause de 60 s`, qui doit
   être **unique** dans « ## Étape 6 » (la section porte déjà les locutions
   « Puis **attends », « Puis **STOP** », « relancé sur confirmation » et
   « → **stopper**, »). La réécriture de l'item 3 de la liste fermée (§ Règles
   strictes) peut déplacer des locutions déjà inventoriées : l'implémenteur rejoue
   `__tests__/points-d-arret-coherence.test.js` après chaque des deux fichiers, qui
   rougit sinon. L'entrée `anomalie` « Puis **STOP** » de l'Étape 6 reste (cas 9).
4. `__tests__/agent-refusal-rollback-coherence.test.js` — le fichier du sujet : cas
   mis à jour et cas neufs du § Tests, et son commentaire d'en-tête, qui dit
   « D3 : aucun rejeu » (ligne à remplacer par le régime de SKILL-162).
5. `__tests__/skill-size-ceiling-coherence.test.js`, `PLAFOND_SKILL` :
   `commands/sdd-run-ticket.md` est **exactement** au plafond aujourd'hui (constaté
   le 2026-10-24 : 115 667 octets LF pour `PLAFOND_SKILL = 115667`). Moyens :
   `node -e "console.log(Buffer.byteLength(require('fs').readFileSync('commands/sdd-run-ticket.md','utf8').replace(/\r\n/g,'\n')))"`
   et `grep -n "const PLAFOND_SKILL" __tests__/skill-size-ceiling-coherence.test.js`.
   Toute ligne ajoutée le franchit : le plafond est **re-mesuré** dans le même commit,
   avec son commentaire daté. Alternative écartée : sortir l'extrait vers `steps/`,
   parce qu'il est lu à chaque refus et que les cas 1 à 10 l'attendent dans
   l'Étape 6.
6. `specs/skill-159.md` : le bandeau de supersession de D8, une ligne, en tête de son
   D3. Rien d'autre n'y est réécrit.

## Hors-scope

- Les refus aux **Étapes 6.3, 6.5 et 6.6.5** : appels `Agent` sans `isolation`, sur
  le worktree de l'implémenteur, avec du travail déjà commité. Ils restent régis par
  la puce de `/sdd-run-lot` « Un refus aux Étapes 6.3, 6.5 ou 6.6.5 laisse le ticket
  `wip` », inchangée.
- Le refus `config_unreadable` (« … to neutralize filter drivers ») : n=1, pas classé
  transitoire. À reprendre s'il revient.
- **`/worktree-clean` et les worktrees `locked`** : il joue `git worktree remove`
  sans forçage (constat : `grep -n "git worktree remove" commands/worktree-clean.md`),
  que git refuse sur un worktree verrouillé. Ce ticket ne le corrige pas : il cesse
  d'y envoyer les résidus de refus (D5 bis), que `/cloture` retire. Reste hors de
  portée le cas d'un résidu dont la conversation est déjà fermée, que `/cloture` ne
  relit plus : il se retire à la main (`git worktree unlock` puis
  `git worktree remove`). Coût assumé : jusqu'à trois résidus par cycle au lieu d'un.
- La cause machine (antivirus, Dev Drive) et le signalement du délai de 2 s au
  harnais : relèvent de l'utilisateur.

## Tests

Dans `__tests__/agent-refusal-rollback-coherence.test.js`, chacun avec sa
mutation-témoin nommée en commentaire et rejouée avant commit :

- **Cas 5 (mis à jour)** — la prose de l'extrait porte encore l'interdit de rejeu
  pour **tout autre** refus (`/ne rejoue pas/i`), et plus la justification « la cause
  du refus n'est pas établie ». Ses trois autres assertions (condition `todo`, chemin
  cité, Étape 6.1) restent. Témoin : retirer « Ne rejoue pas » → rouge.
Les littéraux attendus sont déclarés **en dur** dans le fichier de test, comme le
veut son en-tête — jamais lus de la source :

- **Cas 11 (neuf)** — la prose de l'extrait contient la sous-chaîne
  `so its git identity could not be verified` **et** chacun des quatre motifs de D1,
  littéralement, **et ne contient aucun** des motifs qui concluent
  (`it is a bare repository`, `it is a symbolic link`,
  `a .git entry exists there but git could not resolve it`). Témoin : retirer l'un
  des quatre → rouge ; ajouter `it is a bare repository` à la liste → rouge.
- **Cas 12 (neuf)** — la prose contient `` `sleep 60` ``, `run_in_background: true`,
  `l'appel identique` et `deux rejeux au plus` ; le gabarit du STOP contient
  `Tentatives : <n>/3` (D2, D4). Témoin : écrire `trois rejeux au plus`, ou
  `Tentatives : <n>/4` → rouge.
- **Cas 13 (neuf)** — dans l'extrait, la première occurrence de `deux rejeux au plus`
  **précède** le bloc bash du rollback ; la prose contient
  `après le dernier refus` et `sans nouvelle pause ni nouveau rejeu` (D3, refus non
  transitoire rendu par un rejeu) ; le paragraphe d'ouverture ne prescrit plus de
  défaire avant le dernier refus. Témoin : déplacer la clause après le bloc → rouge ;
  retirer `sans nouvelle pause ni nouveau rejeu` → rouge.
- **Cas 14 (neuf)** — la ligne `Worktree du harnais (locked)` du gabarit énumère
  chaque chemin cité et pointe `/cloture`, plus `/worktree-clean` (D4, D5 bis) ; la
  prose de l'extrait ne contient plus `/worktree-clean`. Témoin : remettre
  `→ /worktree-clean` → rouge.
- **Cas 14 bis (neuf)** — la prose dit que le `wip` **reste en place pendant les
  pauses et les rejeux** (D2). Témoin : retirer la phrase → rouge.
- **Cas 15 (neuf)** — la prose dit que ces refus ne sont pas une corruption, et
  interdit de chercher un `.git` fautif ou de supprimer un worktree (D5). Témoin :
  retirer la phrase → rouge.
- **Cas 16 (neuf)** — la prose dit que le cross-repo n'a pas de rejeu (D6). Témoin :
  retirer la phrase → rouge.
- **Cas 17 (neuf)** — la prose nomme les worktrees des tentatives refusées au moment
  du lancement réussi (D3, première issue). Témoin : retirer la phrase → rouge.
- **Cas 18 (neuf)** — l'extrait porte exactement **une** occurrence de
  `Puis **STOP**` et exactement **deux** blocs clôturés (Portée, point 1). Témoin :
  ajouter un bloc clôturé à l'extrait → rouge.
- **Cas 7 (réécrit)** — la puce de `/sdd-run-lot` vise l'implémenteur, renvoie à
  `/sdd-run-ticket`, § Étape 6, dit que le ticket figure dans la ligne de reprise,
  dit que la passe n'ajoute **aucun** rejeu à celui de `/sdd-run-ticket`, et cite
  `so its git identity could not be verified` (D7). Il **ne** cherche **plus**
  « aucun rejeu automatique » : c'est l'assertion que ce ticket invalide. Témoin :
  retirer la clause D7 → rouge.
- **Cas 19 (neuf)** — dans `specs/skill-159.md`, la dernière ligne **non vide** qui
  précède `**D3 — Aucun rejeu automatique` est un bandeau reconnu par
  `estBandeauDe(ligne, 'SKILL-162')` (`__tests__/helpers/bandeau-supersession.js`),
  séparé par une ligne vide du paragraphe de D2 au-dessus et de D3 au-dessous, pour
  ne fusionner avec aucun des deux en Markdown (D8). Témoin : retirer le bandeau →
  rouge.
- **Cas 20 (neuf)** — l'item 3 de la liste fermée des fins de tour nomme la pause de
  l'Étape 6. Témoin : la retirer → rouge.

Restent verts sans retouche : cas 1, 2, 3, 4, 6, 8, 9 et 10 — ils portent sur la
paire de marqueurs et sa place, le bloc bash, `MAIN`, `set`/`PATHS`, le cross-repo,
la puce « checkout live », le registre et l'arbre sale. Cas invalidés et réécrits :
5 et 7.

Hors de ce fichier :

- `__tests__/points-d-arret-coherence.test.js` : vert une fois les lignes neuves
  classées (Portée, point 3) ;
- `__tests__/skill-size-ceiling-coherence.test.js` : vert avec `PLAFOND_SKILL`
  re-mesuré (Portée, point 5) ;
- `__tests__/sdd-run-lot-coherence.test.js` : vert sans retouche. Constat qu'il
  n'assert ni la phrase remplacée ni la citation :
  `grep -n "aucun rejeu\|could not be verified" __tests__/sdd-run-lot-coherence.test.js`
  ne rend rien.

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

Vérification à l'usage : le refus ne se provoque pas à la demande (il dépend d'un
décrochage machine, § Cause racine). Critère, au prochain refus transitoire sur un
`/sdd-run-ticket` réel : soit le cycle continue après une ou deux pauses, et le
message de lancement nomme les worktrees refusés ; soit le STOP montre
`Tentatives : 3/3`. Dans les deux cas, ajouter l'occurrence au candidat du
§ Symptôme, avec le nombre de tentatives : c'est la donnée qui manque pour revoir la
pause de 60 s.

## Challenge

### Maturation du 2026-09-29

Cas 2 (lentilles archi et sceptique). Objections fusionnées et numérotées par
l'orchestrateur.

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
   → **Dé-parqué le 2026-10-24 (`/reflect`)** : le refus revient depuis D:
   (« protected checkout D:/whereismycard … could not be resolved », encore deux
   fois le 2026-10-23 sur DECK-PAGE-139 et DECK-PAGE-143) ; le candidat en est à
   n=35, chaque passe arrêtée sans rejeu, et une relance faite dans la conversation
   suivante a passé (SEC-05, 2026-10-18). Aucune donnée encore sur une relance
   **immédiate** : le choix rejeu immédiat / après pause reste à trancher à la
   maturation. Constat : la fin du candidat cité au § Symptôme.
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

**Reprise des points reportés, à la re-maturation du 2026-10-24** : 2 → § Hors-scope
et D5 bis (les résidus vont à `/cloture`, qui sait les retirer) ; 5 → D1, liste fermée de quatre motifs, constatée dans le
binaire 2.1.308 ; 6 → D5 borné aux refus transitoires ; 7 → D3, résidus nommés au
succès ; 8 → caduc, le rejeu suit désormais une pause en arrière-plan, donc un
message distinct ; 10 → D7 ; 11 → Portée point 1 (pas de nouveau bloc, un seul
`Puis **STOP**`) et cas 18 ; 12 → D6 ; 13 → cas 12, 13 et 18 ; 16 → § Vérification,
critère écrit. Le point 1 est soumis à l'utilisateur au challenge ci-dessous.

### Maturation du 2026-10-24

Cas 2 (lentilles archi et sceptique), lot SKILL-162 + SKILL-193. Objections
fusionnées sous une numérotation unique pour le lot ; les points 3, 15 à 18 visent
SKILL-193 et sont consignés dans sa spec, le point 19 vise le lot.

1. **Pause, rejeu immédiat, ou pas de rejeu** (D2) — les deux challengers : chaque
   tentative recrée son propre worktree, donc sa propre rafale, et une pause
   n'enlève qu'une partie de la cause. → **Tranchée par l'utilisateur : pause de
   60 s puis rejeu, deux fois au plus** (D2 maintenue) ; la limite est écrite à la
   § Cause racine (point 7).
2. **Jusqu'à trois worktrees `locked` par cycle, que `/worktree-clean` ne sait pas
   retirer** — les deux challengers. → **Tranchée par l'utilisateur : « `/cloture`
   doit pouvoir fermer ces worktrees ».** Constaté que `/cloture` le fait déjà
   (`tools/cloture/cloture.mjs`, `agentsFromTranscript` et « Verrou résiduel d'un
   refus ») : révisée, D5 bis et § Hors-scope ; aucun ticket séparé.
4. **SEC-05 cité comme relance passée**, alors que son refus était
   `config_unreadable` et sa relance dans une autre conversation (sceptique). →
   Révisée (préco non contestée), § Symptôme.
5. **Troisième journal non cité, compte sans source unique** (sceptique). → Révisée
   (préco non contestée), § Symptôme.
6. **Tableau de la famille affirmé complet** alors que le binaire porte d'autres
   motifs voisins (archi). → Révisée (préco non contestée), § Cause racine.
7. **Cause racine contre point 14** : deux sources de rafale (les deux
   challengers). → Révisée (préco non contestée), § Cause racine.
8. **Comportement du harnais sur `sleep` affirmé sans moyen de constat, outil non
   nommé** (sceptique). → Révisée (préco non contestée), D2.
9. **Pièges du cas 1** : `Agent({` et la locution d'attente en gras cités dans
   l'extrait (les deux challengers). → Révisée (préco non contestée), § Portée
   point 1.
10. **Paragraphe d'ouverture qui prescrit le rollback dès le refus** (sceptique). →
    Révisée (préco non contestée), § Portée point 1 et cas 13.
11. **Locution de la pause dans le registre, et locutions déplacées par l'item 3**
    (archi). → Révisée (préco non contestée), § Portée point 3.
12. **Tests imprécis** : témoin « deux → trois » sans ancre, lien « deux » ↔ `/3`,
    fermeture de la liste non testée, `wip` pendant la pause non testé, ligne vide
    avant le bandeau de SKILL-159 (les deux challengers). → Révisée (préco non
    contestée), cas 11 à 14 bis et 19.
13. **« Appel identique » après une fin de tour ou une compaction** (archi). →
    Défendue (préco non contestée) : le prompt est le bloc figé de l'Étape 6 rempli
    des mêmes valeurs, et la compaction relève de la limite déclarée de
    `/sdd-run-lot`. Une phrase l'écrit dans D2.
14. **Un résidu pris pour le worktree de l'implémenteur à l'Étape 6.1** (archi). →
    Défendue (préco non contestée) : un résidu n'a aucun commit au-delà de `main`,
    et la localisation cherche sur `main..HEAD` (`tools/sdd/preflight.mjs`,
    en-tête). Une phrase l'écrit dans D3.
19. **Le lot** : les deux tickets re-mesurent chacun un plafond dans
    `__tests__/skill-size-ceiling-coherence.test.js`, sur des constantes distinctes ;
    la pause de SKILL-162 n'était pas une fin de tour reconnue par la première
    version de SKILL-193 (les deux challengers). → Défendue pour le fichier partagé
    (pas de conflit de fond) ; le second volet est réglé par le point 3 (SKILL-193
    nomme les attentes).
