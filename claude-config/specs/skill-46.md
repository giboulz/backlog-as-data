---
id: SKILL-46
title: Refs de findings verifiees par l ecrivain, SHA final releve apres rebase
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-22
---

# SKILL-46

## Problème

L'Étape 6.8 écrit, pour chaque cycle, un fichier **durable** dans `~/sdd-metrics`. Son
intérêt déclaré par l'épic : que `ticket` et `sha` permettent à un défaut découvert
plus tard de **pointer en arrière** — « seule contre-preuve possible ». Un SHA qui
n'existe pas casse exactement cette propriété, et il la casse en silence.

### Constaté à l'intégration de SKILL-28, le 2026-08-22

L'Étape 6.7 fait relever le `<sha_final>` par `git rev-parse HEAD` **avant** d'exécuter
`/send`. Or la première commande de `/send` est `git rebase main`, qui **réécrit tous
les commits de la branche**. Les SHA relevés juste avant sont donc morts au moment où
ils seraient enregistrés :

| | Avant `/send` | Après rebase (sur `main`) |
|---|---|---|
| SHA final | `7c55bab` | `891f064` |
| commit de correction (les `ref` des findings) | `0791076` | `cf1c0c8` |

Sur le cycle SKILL-26, le rebase était un **no-op** (`Current branch is up to date`) :
le défaut ne s'est pas manifesté, et le skill l'ignore encore. Il se manifeste dès que
`main` a avancé pendant le cycle — ce qui est le cas nominal quand plusieurs tickets
s'enchaînent.

L'orchestrateur a enregistré à la main les SHA **post-rebase**, mais c'est un écart
avec la lettre de l'Étape 6.7 : le skill prescrit le mauvais moment.

### Deux trous d'inégale gravité

1. **`<sha_final>`** — récupérable par discipline, et déjà **détectable** :
   `tools/review-log/write.mjs`:739 pose `shaVerified` en vérifiant que le SHA existe.
   Un SHA mort donnerait `shaVerified: false`. Le fichier serait quand même écrit, avec
   un identifiant inutilisable, mais **le constat serait enregistré**.
2. **Les `ref` des findings** — ⚠️ **vérifiés par rien.** `shaVerified` ne couvre que
   le `--sha` principal. Le `ref` de chaque `--finding` (`<i>|<relecteurs>|<disposition>|<ref>|<titre>`,
   le SHA pour une disposition `corrigé`) entre dans le fichier tel qu'il est passé,
   sans le moindre contrôle. C'est le trou réel : rien ne distingue un `ref` valide
   d'un `ref` réécrit par un rebase, ou simplement mal recopié.

### Ce qu'on en fait — deux leviers, un seul qui compte

- **Relever le `<sha_final>` après le rebase** plutôt qu'avant (le fast-forward, lui,
  ne réécrit rien). C'est une ligne de l'Étape 6.7 déplacée, coût nul. Mais ça reste
  une consigne adressée à l'**attention** de l'orchestrateur — la forme même que cet
  épic passe son temps à remplacer par de la mécanique.
- **Faire vérifier les `ref` par l'écrivain**, comme il vérifie déjà `--sha`. L'outil a
  le repo (`--repo`) : il peut contrôler chaque `ref` et marquer ceux qui n'existent
  pas, au lieu de laisser une donnée fausse s'écrire en silence dans un fichier que
  personne ne relira. C'est le levier qui compte : il rend le premier facultatif — si
  un `ref` est mort, l'outil le dit.

⚠️ **Ne pas ré-arbitrer ici l'un contre l'autre** : les deux sont peu coûteux et
complémentaires. Le premier évite de produire la donnée fausse, le second la détecte
quand elle passe quand même.

### Bornes

- ⛔ **Ne pas faire re-mapper les SHA d'avant/après rebase par l'orchestrateur.**
  Envisagé, écarté : il faudrait rapprocher les SHA annoncés par l'implémenteur de la
  plage post-rebase par sujet de commit. C'est faisable, mais c'est **encore** de la
  discipline manuelle, sur le geste qui a déjà échoué une fois. Si l'écrivain signale
  les `ref` morts, ce travail perd son objet.
- ⛔ **Ne pas faire échouer l'écrivain** sur un `ref` mort. Sa doctrine est écrite :
  « un transcript introuvable ou illisible ne fait jamais échouer l'écrivain : il
  enregistre des `null` **avec leurs motifs**. L'absence de mesure est une mesure. » Un
  `ref` invérifiable se traite pareil — constaté, jamais bloquant.
- **`tools/review-log/` appartient à SKILL-29**, `commands/sdd-run-ticket.md` n'a pas
  de propriétaire exclusif. Aucune surface D7 n'est touchée.

### Un troisième cas, découvert après la rédaction de ce § Problème

La gate de SKILL-31 (finding 6) en a exhibé un autre, **distinct des deux ci-dessus** :
l'Étape 6.6.5 insère un commit `docs(<TICKET-ID>): escalade` **entre** le dernier commit
relu et le `git rev-parse HEAD` de l'Étape 6.7.

Sur un cycle avec escalade et **zéro correction**, le `<sha_final>` persisté devient donc
le SHA d'un commit **qui ne contient aucun code et n'a jamais traversé la gate** — et
c'est lui que l'Étape 7 affiche sur la ligne `Commit :`. C'est le contraire du motif
invoqué par l'Étape 6.6.5 elle-même (« ce qui n'est pas du code relu doit rester visible
comme tel »).

⚠️ **Ce n'est pas le cas du rebase** : là, c'est le même contenu sous un autre
identifiant ; ici, c'est un **autre commit**. Et l'énumération de l'Étape 6.7 — « il
diffère de `<SHA_IMPL>` dès que l'implémenteur a corrigé » — est devenue incomplète : un
orchestrateur qui la lit conclura qu'il y a eu correction alors que personne n'a corrigé.

## Décision

**Trois gestes, du plus mécanique au plus prescriptif.** Arbitrage du 2026-08-22.

### 1. L'écrivain vérifie les `ref` des findings — le geste qui compte

`tools/review-log/write.mjs` vérifie déjà le `--sha` principal et pose `shaVerified`
(~l.739). Il a le dépôt sous la main (`--repo`) : il **peut** appliquer le même contrôle
à chaque `ref` de `--finding` dont la disposition est `corrigé`.

⛔ **Jamais bloquant.** La doctrine de l'écrivain est écrite et ne bouge pas : « un
transcript introuvable ou illisible ne fait jamais échouer l'écrivain : il enregistre des
`null` **avec leurs motifs**. L'absence de mesure est une mesure. » Un `ref` invérifiable
se traite pareil — **constaté dans l'enregistrement**, jamais un code de sortie non nul.

⚠️ **Un `ref` vide reste valide** : les dispositions `E1` et `E3` n'en portent pas, et
`E2` porte un identifiant de ticket, pas un SHA. Le contrôle ne s'applique qu'aux
`corrigé`. Vérifier un identifiant de ticket comme s'il était un SHA produirait un faux
négatif à chaque E2.

**C'est ce geste qui rend les deux autres facultatifs** : si l'outil signale un `ref`
mort, la discipline de l'orchestrateur cesse d'être le seul rempart.

### 2. Le `<sha_final>` se relève **après** le rebase

L'Étape 6.7 fait relever `HEAD` **avant** `/send`, dont la première commande est
`git rebase main`. Déplacer ce relevé **après** le rebase — le fast-forward, lui, ne
réécrit rien.

⚠️ **Ça reste une consigne adressée à l'attention**, donc un rempart faible : c'est
précisément la forme que l'épic `prompt-hors-skill` passe son temps à remplacer par de la
mécanique. Elle est retenue parce qu'elle coûte une ligne et évite de **produire** la
donnée fausse, pendant que le geste 1 la **détecte** si elle passe quand même.

### 3. L'Étape 6.7 énumère la nouvelle cause d'écart

Ajouter à l'énumération de l'Étape 6.7 le commit `docs(…)` de l'Étape 6.6.5 : le
`<sha_final>` peut différer de `<SHA_IMPL>` **sans qu'aucune correction n'ait eu lieu**.

⚠️ **Ne pas déplacer ni supprimer le commit d'escalade** pour « nettoyer » le
`<sha_final>` : sa séparation est une décision de D10, et l'enjeu ici est de **décrire**
correctement, pas de changer le flux.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `tools/review-log/write.mjs` | **SKILL-29** | vérification des `ref` de findings `corrigé`, enregistrée et **jamais bloquante** (D1) |
| `__tests__/review-log-write-coherence.test.js` | **SKILL-29** | cas de test du nouveau contrôle |
| `commands/sdd-run-ticket.md` | — | Étape 6.7 : relevé du `<sha_final>` après le rebase (D2) ; énumération complétée (D3) |
| `__tests__/skill-size-ceiling-coherence.test.js` | **SKILL-27** | re-mesure de `PLAFOND_SKILL` si franchi. Bornée à la constante et son commentaire |

### ✅ Autorisations écrites

Données ici pour **SKILL-29** (`write.mjs`, son test) et **SKILL-27**
(`skill-size-ceiling-coherence.test.js`), bornées aux gestes du tableau.

⚠️ **Le schéma de l'enregistrement change** : un champ s'ajoute pour porter le constat
par finding. ⛔ **Ne casser aucun champ existant** — les 20 cycles déjà écrits doivent
rester lisibles, et rien ne les réécrit. Si le geste demande de migrer les fichiers
existants : **arrêter et signaler**.

⚠️ **D7 — surfaces intouchables** : la sortie JSON de `preflight.mjs`, le contrat d'appel
de `/send`, les hooks backlog, les agent-defs et leur générateur. Aucune ne bouge.
`write.mjs` **n'est pas** `preflight.mjs`.

⚠️ **Plafond** : `PLAFOND_SKILL` sans marge — franchi → re-mesurer, dater, attribuer
(D8) ; non franchi → ne rien toucher, ⛔ jamais baisser (D9). `PLAFOND_PROMPTS` inchangé.

⛔ **Ne jamais commiter dans `~/sdd-metrics`** ni y lancer un `git` mutant, y compris pour
tester : les enregistrements s'accumulent dans l'arbre de travail, leur commit est un
geste groupé de l'utilisateur.

**Commit scopé, obligatoire** — `--only` sur les chemins nommés. `$HOME/.claude` est un
checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **Re-mapper les SHA d'avant/après rebase** (§ Problème, bornes) : encore de la
  discipline manuelle sur un geste qui a déjà échoué.
- **Réécrire les 20 enregistrements existants** : la mesure passée reste ce qu'elle est.
- **Vérifier que le `<sha_final>` est celui du bon ticket** (atteignable depuis la
  branche du ticket, pas seulement existant) : c'est le contrôle que **SKILL-53** nomme
  comme prérequis de sa condition de retrait. Il est plus ambitieux que celui-ci — le
  faire ici l'élargirait sans que la spec l'ait instruit. ⚠️ **Renvoi mutuel demandé**
  entre les deux specs.
- **Analyser les mesures** : hors-scope de l'épic, traité ailleurs.

## Tests

Dans `__tests__/review-log-write-coherence.test.js` :

- **Un `ref` qui existe** → constat positif enregistré. Mutation-témoin : passer un SHA
  inventé → le constat bascule, **et la commande sort toujours en 0**.
- **Un `ref` mort ne fait pas échouer l'écrivain** — mutation-témoin : rendre le contrôle
  bloquant → rouge. ⚠️ **C'est l'assertion la plus importante du ticket** : elle garde la
  doctrine « l'absence de mesure est une mesure ».
- **Les dispositions sans SHA** (`E1`, `E3`) et **`E2`** (identifiant de ticket) ne sont
  pas vérifiées comme des SHA — mutation-témoin : les inclure → rouge.
- **Les champs existants sont inchangés** : les assertions actuelles de ce fichier restent
  vertes **au même compte**.

Dans `__tests__/skill-size-ceiling-coherence.test.js` et sur le skill :

- **L'Étape 6.7 relève le `<sha_final>` après le rebase** — mutation-témoin : remettre le
  relevé avant → rouge.
- **L'énumération cite le commit d'escalade** — mutation-témoin : la retirer → rouge.

### ⛔ Comment écrire ces mutations-témoins

1. ⛔ Pas de `.*` en mode `s` reliant deux ancres éloignées.
2. ⛔ Pas d'`includes` qu'un titre de section suffit à satisfaire.
3. ⛔ Pas d'assertion satisfaite par de la prose préexistante : scoper à l'Étape 6.7,
   échec explicite si l'ancre manque.
4. ⛔ Pas de fenêtre glissante en octets.

⚠️ Le skill est **dur-wrappé à ~78 colonnes** : tester sur du texte aplati, ou garder la
phrase-clé sur une seule ligne source. **Utiliser le helper partagé**
`__tests__/helpers/prompt-blocks.js`.

⚠️ Chaque mutation est appliquée **réellement**, le rouge constaté, puis révoquée par
l'édition inverse. ⛔ Jamais par `git checkout -- <fichier>`.

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence et gitignore
`node_modules/` : `npm install` y est un préalable **explicite**.

## Vérification

1. **Rouge d'abord** pour chaque assertion nommée au § Tests.
2. **Le contrôle est non bloquant, constaté en réel** : un appel avec un `ref` inventé
   écrit son fichier, sort en **0**, et l'enregistrement porte le constat. Le vérifier en
   lançant l'écrivain, pas en le déduisant.
3. **Les 20 enregistrements existants restent lisibles** — en ouvrir au moins un d'avant
   ce ticket et constater qu'aucun champ n'a disparu.
4. **`E1`/`E3`/`E2` ne produisent aucun faux négatif** : un cycle avec escalade et un
   cycle avec `E2` sont rejoués, aucun `ref` n'y est signalé mort à tort.
5. **`PLAFOND_SKILL`** re-mesuré si et seulement si franchi ; jamais baissé.
   `PLAFOND_PROMPTS` inchangé.
6. **Aucun commit ni `git` mutant dans `~/sdd-metrics`**.
7. **La suite entière est verte** et **le commit est scopé** aux chemins du § Portée —
   `--only`, checkout vivant : ni `stash` ni `clean`.

## Escalades (D10)

> Chemins cités dans cette section, renommés depuis : `skill-size-ceiling.test.js`
> → `skill-size-ceiling-coherence.test.js` par SKILL-65 ; `skill-46-sha-final-timing.test.js`
> → `sha-final-timing.test.js` par SKILL-57 ; `sha-final-timing.test.js` →
> `sha-final-timing-coherence.test.js` par SKILL-65. Section non réécrite (compte
> rendu daté, politique SKILL-72).

Trois escalades E1 issues de la gate `deep` du 2026-08-22 (3 relecteurs, 18
remontées, 10 findings uniques). Elles ne sont **pas** tranchées ici : elles
demandent un arbitrage sur le *quoi*.

### E1 — finding 5 : le § Tests et le § Portée se contredisent sur l'emplacement des mutations-témoins du skill
→ Traitée par SKILL-57 (2026-08-24).

**Ce que la gate a trouvé.** Le § Tests place les deux assertions sur le skill
« Dans `__tests__/skill-size-ceiling.test.js` et sur le skill » (citation verbatim
— renommé depuis en `__tests__/skill-size-ceiling-coherence.test.js` par SKILL-65,
sans rapport avec cette escalade). Le § Portée, lui,
n'autorise dans ce fichier que « la constante et son commentaire » (propriété
SKILL-27). Les deux lectures possibles sont l'une et l'autre hors des clous :
écrire les mutations-témoins dans `skill-size-ceiling-coherence.test.js` déborde
l'autorisation écrite et détourne un fichier dédié au plafond ; créer un fichier
dédié produit un chemin que le tableau du § Portée ne nomme pas — ce que la
Vérification 7 (« le commit est scopé aux chemins du § Portée ») rejette à la lettre.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Les deux issues exigent
d'élargir une autorisation écrite ; aucune ne peut être prise sans sortir du rôle.
Il a livré `__tests__/skill-46-sha-final-timing.test.js` (convention crue du
dépôt à l'époque : un fichier dédié par ticket touchant le skill) en le
signalant, plutôt que de trancher en silence. ⚠️ **Renommé depuis en
`__tests__/sha-final-timing.test.js` par SKILL-57**, qui a posé la convention
réelle — un fichier dédié se nomme d'après son SUJET, jamais d'après le ticket
qui le crée — et corrigé cette escalade en l'appliquant : c'est le nom
d'origine, contesté ici, qui explique pourquoi le § Portée ne le nommait pas.
Renommé une seconde fois en `__tests__/sha-final-timing-coherence.test.js` par
SKILL-65 (suffixe d'entrée dans le filet de `/send`, specs/skill-65.md § D3) —
sans rapport avec la convention de SKILL-57, déjà appliquée au premier
renommage.

**Issues possibles, non tranchées.**
1. Entériner le fichier dédié et compléter le § Portée a posteriori (le geste est
   déjà livré, il ne resterait qu'à le nommer).
2. Déplacer les assertions dans `skill-size-ceiling-coherence.test.js` et élargir
   l'autorisation SKILL-27 à autre chose que la seule constante.
3. Poser la convention une fois pour toutes ailleurs qu'au cas par cas — un
   ticket de doctrine sur « où vivent les mutations-témoins d'un skill », qui
   dispenserait chaque spec de la re-trancher.

### E1 — finding 8 : `verifyRef` rend `true` sur un `ref` réécrit par le rebase
→ Traitée par SKILL-56 (2026-08-24).

**Ce que la gate a trouvé.** Reproduit en réel sur un dépôt jetable : un commit
rendu orphelin par `git rebase` survit dans la base d'objets (reflog), donc
`git rev-parse --verify --quiet <ref>^{commit}` sort en 0 et le contrôle enregistre
`refVerified: true`. C'est exactement le `ref` mort que ce ticket existe pour
signaler. En cycle réel c'est le cas **nominal** : les `ref` du registre sont
relevés avant `/send`, `/send` rebase, et l'écrivain tourne sur un dépôt qui partage
la base d'objets du worktree relu. Seul un SHA **inventé** bascule à `false` — et
c'est le seul cas que les tests exercent.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Le contrôle qui fermerait ce
trou — « atteignable depuis la branche du ticket, pas seulement existant » — est
nommément réservé à **SKILL-53** par le § Hors-scope de cette spec, avec son motif
(« plus ambitieux que celui-ci — le faire ici l'élargirait sans que la spec l'ait
instruit »). Le corriger ici reviendrait à annuler ce renvoi.

**Issues possibles, non tranchées.**
1. Laisser tel quel et le traiter dans SKILL-53, dont c'est le prérequis de mesure
   déclaré — mais alors `refVerified` mesure aujourd'hui quelque chose de plus
   faible que ce que son nom promet, et le § Décision 1 de cette spec (« si un `ref`
   est mort, l'outil le dit ») n'est pas tenu dans le cas nominal.
2. Resserrer `verifyRef` ici même sur l'atteignabilité (`git merge-base --is-ancestor`
   ou `rev-list`), en élargissant explicitement le § Hors-scope.
3. Garder `verifyRef` en l'état mais **écrire dans l'enregistrement** ce qu'il
   mesure réellement (« existe dans la base d'objets »), pour qu'un dépouillement
   ultérieur ne surinterprète pas un `true`.

**Clôture (SKILL-56, arbitrage du 2026-08-23)** : option 1, avec un correctif —
`verifyRef` reste en l'état (il répond correctement à « ce `ref` existe-t-il ? »),
et un **second** champ, `shaReachableFromBranch`, s'ajoute à côté de `refVerified`
dans `tools/review-log/write.mjs`. Il constate, pour chaque `ref` de finding en
disposition `corrigé`, l'atteignabilité depuis `main` du dépôt cible
(`git merge-base --is-ancestor`) — jamais bloquant, `null` + motif si invérifiable.
Sur le `ref` pré-rebase reproduit en réel par cette gate : `refVerified: true`
(inchangé — le commit survit dans la base d'objets) **et**
`shaReachableFromBranch: false` (le constat qui manquait). `verifyRef` mesure donc
toujours ce que son nom promet (« existe dans la base d'objets »), sans
réinterprétation ; c'est la combinaison des deux champs qui porte l'information
que ce finding demandait. Cf. `specs/skill-56.md` § Décision 1 pour le détail
(tableau de lecture des deux champs, et la limite explicite : ce contrôle ne
s'étend jamais à `<sha_final>`).

### E1 — finding 9 : le schéma « figé » de `specs/skill-29.md` ignore `refVerified`
→ Traitée par SKILL-56 (2026-08-24).

**Ce que la gate a trouvé.** L'enregistrement porte désormais un champ absent de sa
seule description normative : `specs/skill-29.md` (bloc JSON de référence, « Schéma
du fichier (**figé par ce ticket**) ») liste `findings[] = {i, title, reviewers,
disposition, ref}` et ne connaît pas `refVerified`. Le consommateur désigné de ce
signal — SKILL-53, qui s'appuie explicitement sur SKILL-46 — lira donc un schéma où
le seul apport de ce ticket est invisible.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Le § Portée et le §
Autorisations écrites ne nomment que `write.mjs`, son test, et
`skill-size-ceiling-coherence.test.js`. `specs/skill-29.md` n'y figure pas.

**Issues possibles, non tranchées.**
1. Mettre à jour `specs/skill-29.md` dans un geste séparé (ticket de suite, ou
   autorisation écrite ajoutée ici).
2. Le faire porter par SKILL-53, qui touche déjà de la doctrine de mesure et est
   le lecteur immédiat du champ.
3. Rendre le schéma non-normatif et faire du code la source de vérité — décision
   de fond, qui dépasse ce ticket.

**Clôture (SKILL-56, arbitrage du 2026-08-23)** : option 1. `specs/skill-29.md`
§ Schéma nomme désormais `refVerified` **et** `shaReachableFromBranch` (le second,
ajouté par SKILL-56 — cf. clôture du finding 8 ci-dessus), dans le bloc JSON de
référence et la liste des champs. `~/sdd-metrics/README.md`, qui recopiait ce
même schéma et avait dérivé en silence pendant plusieurs tickets (constat qui a
motivé cette clôture), cesse de le recopier : il pointe désormais vers
`specs/skill-29.md` de ce dépôt comme seule description normative.
