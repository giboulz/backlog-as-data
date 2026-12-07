# /suivi — plan de vagues persistant (init + maj), rendu en page HTML locale

Skill de la conversation **méta** : celle qui ne code pas, mais **pilote le lot** —
ce qui est parallélisable, ce qui est séquentiel, ce qui tourne, ce qui bloque.
Les conversations d'implémentation (`/mature`, `/sdd-run-ticket`) restent limitées
à 3–5 tickets ; celle-ci les regarde d'au-dessus.

Six modes, et aucun autre :

| Invocation | Ce qu'elle fait |
|---|---|
| `/suivi init` | construit le plan et l'**écrit** aussitôt ; la page le montre, l'annulation reste offerte. Premier des quatre gestes qui écrivent le plan |
| `/suivi` | met à jour l'**état** et le rendu. **Ne rejoue pas l'analyse** de disjonction des fichiers ; **absorbe** les tickets en attente par un patch du plan, promu aussitôt, annulable (Étape 3ter). Ce rendu clôt le geste d'écriture précédent |
| `/suivi --replan` | refait cette analyse, sur demande explicite, et réécrit le plan aussitôt, annulable |
| `/suivi --annuler` | défait le dernier geste d'écriture (`init`, `--replan`, absorption ou `--maquette`) tant que la page en porte le bandeau (Étape 3quater) |
| `/suivi --fermer` | range un plan terminé dans `_termines/` ; refusé tant qu'il ne l'est pas — et recueille, ou reprend, le verdict facultatif sur la possibilité du plan (Étape 3quinquies) |
| `/suivi --maquette <chemin> [--titre "<t>"]` | rattache ou remplace la maquette du plan (Étape 3sexies) ; quatrième geste d'écriture, promu aussitôt, annulable |

**L'invariant qui commande tout le reste : le plan est écrit une fois, l'état est
dérivé à chaque appel.** Le fichier de plan ne porte aucun statut de ticket — le
fini / en cours / à faire est recalculé depuis le checkout `main` à chaque
invocation. Un plan qui stockerait l'état mentirait dès le lendemain.

Ce qui est **dérivable** (statut d'un ticket, dépendances `blockedBy`, tickets
nouvellement apparus, conversations ouvertes) est recalculé. Ce qui ne l'est pas
(**la disjonction des fichiers entre voies**, le découpage en vagues, les gestes
humains) est du **jugement** : il vit dans le plan, et n'y entre que par l'un des
quatre **gestes d'écriture** — `init`, `--replan`, absorption, `--maquette`.
Aucun n'attend de « ok » : l'utilisateur valide en lisant la page, de toute
façon. Le filet, c'est
que la version précédente du plan est gardée (`<slug>.prev.json`) et que la page
nomme l'annulation, `/suivi --annuler`, tant que le geste n'est pas clos.

Le périmètre d'un plan est **le sujet**, pas le dépôt : un plan couvre ce dont la
conversation méta a parlé (« menu + bandes cast-rate »), jamais l'ensemble du
backlog. Les tickets du dépôt hors sujet n'apparaissent nulle part.

---

## Substitutions

**Substitutions utilisées dans ce skill** : `<chemin_main>` — le chemin disque du
checkout `main` du dépôt hôte, résolu à l'Étape 0, jamais un worktree ; `<sujet>` —
le **libellé** du plan, celui qu'un humain lit (`menu + bandes cast-rate`) : il vit
dans la clé `sujet` du plan et s'affiche partout — titre de session, en-tête de la
page, ligne d'état ; `<slug>` — le **nom de fichier** du plan, dérivé du libellé
(`menu-bandes-cast-rate`) : il ne s'affiche jamais, il ne sert qu'à nommer les
fichiers de l'Étape 5 — le plan, son brouillon `<slug>.draft.json`, sa copie
précédente `<slug>.prev.json` et leurs pages ;
`<sha_precedent>` — le SHA court de `main` que portait la page du point précédent,
que l'outil de rendu lit (Étape 4) **avant** de la réécrire ; il n'existe pas au
premier rendu ; `<copie>` — le chemin **absolu natif** de la copie de travail du
contenu du brouillon (`<slug>.draft.json`), hors de tout dépôt : dans le dossier
scratchpad que le prompt système de la session nomme, ou, à défaut, dans un
dossier créé **une fois par session** par
`node -e "const fs=require('fs'),p=require('path'),o=require('os');console.log(fs.mkdtempSync(p.join(o.tmpdir(),'suivi-')))"`,
dont la sortie est réutilisée **telle quelle** par `Write`, `Edit` et le shell —
jamais un `/tmp/…` POSIX, que l'outil d'écriture et Git Bash ne résolvent pas au
même dossier sous Windows. ⛔ Jamais sous `<chemin_main>`, jamais dans le worktree
de la session (il y serait commitable) — interdit porté par la prose, l'outil ne
connaissant pas le worktree ; `<empreinte>` — la dernière empreinte imprimée par
`brouillon`, `extraire` ou `deposer` pour ce brouillon ; `<verdict>` — la réponse
de l'utilisateur à la question de verdict (Étape 3quinquies), l'une des quatre
valeurs exactes `tenu`, `partiel`, `pas tenu`, `trop tôt` ; `<phrase>` — le chemin
**absolu natif** du fichier qui porte la phrase du verdict, écrit avec l'outil
d'écriture de fichiers dans le même dossier hors dépôt que `<copie>`, jamais
passée en argument shell ; `<ID>` — un id : celui d'un ticket sous `--ecarter`
(Étapes 3ter et 3quater), celui d'une possibilité à l'Étape 3quinquies — tel
que `possibilites` l'imprime en tête de ligne, ou que `fermer` le nomme ;
`<VOIE>` — un id de voie du plan, tel que le plan l'écrit, dans le titre d'une
conversation lancée par `/go` (Étape 4, « Conversations ouvertes »).

Libellé et nom de fichier sont deux choses, et l'un se dérive de l'autre dans un seul
sens : `<slug>` se dérive de `<sujet>`, jamais l'inverse, et toujours par la même
règle — sinon deux appels sur le même sujet écrivent deux fichiers. La règle :
minuscules, accents retirés, toute suite de caractères hors `[a-z0-9]` remplacée par
un tiret, tirets de tête et de queue supprimés. `menu + bandes cast-rate` donne
`menu-bandes-cast-rate`. Le chemin de retour n'a pas besoin d'être calculé : le
fichier porte son propre libellé dans sa clé `sujet`, et c'est cette clé — jamais le
nom de fichier — qu'on affiche.

---

## Ce que ce skill ne fait jamais

- ⛔ **Il ne mute pas le backlog.** Aucun `new`, aucun `mature`, aucun `set`, aucun
  hook. Un ticket nouvellement apparu et rattachable au sujet est **signalé, et
  placé par un patch promu, annulable** (Étape 3ter) ; un ticket du plan disparu de
  `main` est **signalé, pas retiré**.
  L'utilisateur tranche, et le fait par les outils prévus pour ça.
- ⛔ **Il n'écrit jamais le plan sans garder sa version précédente ni nommer
  l'annulation.** C'est l'outil qui garde `<slug>.prev.json` et qui imprime la
  ligne `annuler : /suivi --annuler` ; la page porte le même bandeau (Étape 3quater).
- ⛔ **Il ne modifie jamais le `.gitignore` du dépôt hôte**, ni aucun autre fichier
  suivi par git : ni une spec, ni `backlog.json`, ni la config du projet — sauf
  la ligne de verdict de l'Étape 3quinquies, écrite et commitée par l'outil
  (`render.mjs verdict`), un seul fichier, `commit --only`, jamais poussée. Ses
  artefacts sont rendus invisibles à git par leur **propre** `.gitignore` (Étape 5).
- ⛔ **Il ne publie aucun Artifact.** La page est un fichier local. Les écrans de
  l'utilisateur sont sur une seule machine : le seul avantage d'un Artifact — l'accès
  distant — ne sert pas ici, et son prix est réel (le plan, les tickets et les
  fichiers touchés partiraient chez un tiers pour un usage local). Révisable si un
  accès mobile devient un besoin.
- ⛔ **Il ne rédige jamais la page.** Elle est rendue par
  `$HOME/.claude/tools/suivi/render.mjs` depuis un gabarit fixe (Étape 5) : l'agent
  lance une commande et relaie sa sortie. Rédiger la page à la main réintroduirait
  ce que l'outil a retiré — un squelette qui varie d'une passe à l'autre, et un
  calcul d'état refait en rédigeant.
- ⛔ **Il n'affiche pas le plan dans le fil** (Étape 7).
- ⛔ **Aucune métrique, aucune vélocité, aucun graphe.** La page est le gabarit du
  rendu en plus lisible, rien de plus.
- ⛔ **Il ne rafraîchit pas l'état tout seul.** La page recharge un fichier qui ne
  change qu'à l'appel du skill.

---

## Étape 0 — Résoudre le checkout `main` du dépôt hôte

L'état des tickets se lit dans le checkout `main`, **jamais dans un worktree** : un
worktree est en retard sur `main` par construction, et le lire (ou y régénérer le
backlog) propage l'état d'avant le dernier lot livré.

⛔ **Ne lis jamais l'état depuis le worktree courant**, même si la conversation méta
y est ouverte, même si `backlog.json` y existe et paraît frais.

```bash
git worktree list
```

La première ligne est le checkout **principal** : c'est `<chemin_main>`.

⚠️ **« Principal » ne veut pas dire « sur `main` ».** L'utilisateur laisse parfois son
checkout principal sur une branche de travail, le temps d'inspecter quelque chose. Le
constater est une commande, pas une supposition :

```bash
git -C "<chemin_main>" rev-parse --abbrev-ref HEAD
```

- La réponse est la branche d'intégration du dépôt hôte (`main`, ou le nom que ce
  dépôt lui donne) → continue.
- Autre chose → **arrête-toi et dis-le** : « le checkout principal est sur `X`, pas
  sur `main` — je ne peux pas lire l'état sans mentir sur son étiquette ». ⛔ Ne
  bascule **pas** la branche toi-même (§ Règles strictes : le skill ne touche à rien
  dans le dépôt hôte), et ne te rabats **pas** sur un worktree qui, lui, serait sur
  `main` : D9 interdit de lire l'état depuis un worktree, quelle que soit sa branche.
  C'est l'utilisateur qui décide de ramener son checkout principal sur `main`.

Sans cette vérification, le `pull` porterait sur la branche de travail, le
`backlog.json` lu serait celui d'avant le dernier lot livré, et l'Étape 7
l'afficherait quand même sous l'étiquette `main <sha>` — l'état d'avant propagé en
silence, exactement ce que D9 existe pour interdire.

Puis, dans ce checkout **et lui seul** :

```bash
git -C "<chemin_main>" pull --ff-only
git -C "<chemin_main>" rev-parse --short HEAD
```

Retiens si le `pull` a **réussi** ou **échoué** (son code de sortie) : l'Étape 4 le
passe à l'outil de rendu, `--pull-ok` ou `--pull-echoue`.

Le SHA court rendu ici est celui que la page affichera (Étape 5). Si le `pull` est
un no-op parce que `main` est déjà à jour, ce n'est pas une raison de s'arrêter : le
rendu est régénéré quand même.

Si le `pull` échoue (pas de remote, réseau absent, avance locale non poussée),
continue avec l'état local et **dis-le** dans la ligne d'état : un chiffre présenté
sans réserve est présumé frais. Écris alors le stderr du `pull`, **tel quel**, avec
`Write`, dans un fichier `pull-stderr.txt` du dossier scratchpad de `<copie>` —
jamais sous `<chemin_main>` — et retiens son chemin absolu natif : l'outil de rendu
le recevra avec `--pull-echoue` (Étape 4). La cause affichée sur la page est le
texte de l'erreur git, jamais un diagnostic que tu rédiges.

---

## Étape 1 — Localiser le plan

Les plans vivent dans le checkout `main`, un fichier par sujet — **une seule
adresse par dépôt**, pour qu'un plan ne se duplique pas d'un worktree à l'autre :

```bash
ls "<chemin_main>/.claude/suivi/" 2>/dev/null
```

Les brouillons `*.draft.json` ne comptent pas comme plans dans le décompte
ci-dessous : ce sont des propositions en cours (Étape 2), pas des plans figés. Les
copies précédentes `*.prev.json` ne comptent pas comme plans non plus : c'est la
version d'avant le dernier geste d'écriture, gardée pour `/suivi --annuler`
(Étape 3quater). Le sous-dossier `_termines/` n'est pas un plan : le décompte ne
voit que les `.json` du dossier lui-même, et un plan fermé (Étape 3quinquies) ne
se met plus à jour — hors du mode `--fermer`, ci-dessous.

- Aucun `.json` hors brouillons et copies précédentes (ou dossier absent) →
  **aucun plan n'existe** : dis-le, propose `/suivi init`, et **n'en crée pas**.
- Un seul → c'est `<sujet>`, continue.
- Plusieurs → **liste-les et demande lequel**. Ne devine pas, même si un seul a été
  touché récemment.

**En mode `--fermer`** (Étape 3quinquies), les plans fermés comptent aussi — mais
seulement sous une configuration de possibilités valide : les candidats sont alors
ceux du dossier **et** ceux de `.claude/suivi/_termines/*.json` (hors
`*.prev.json` et `*.draft.json`) — un plan déjà fermé reste candidat, pour la
reprise de son verdict. Plusieurs → liste-les, les fermés marqués « fermé », et
demande lequel, comme ci-dessus. Pour le savoir, lance `possibilites` (Étape 2,
point 1) avant le décompte : une sortie qui liste des possibilités, ou qui dit
« aucune dans … », vaut configuration valide. Sans configuration valide
(« aucune configuration », ou un refus), `_termines/` n'est pas lu : le décompte
est celui ci-dessus, et `/suivi --fermer` se comporte comme sur un dépôt qui ne
déclare pas de possibilités — un dépôt sans plan ouvert reçoit « aucun plan
n'existe ».

**Brouillon présent** (`<slug>.draft.json`) → **signale-le** : « proposition en
attente pour ce sujet ». Les gestes d'écriture promeuvent leur brouillon dès son
dépôt : un brouillon présent ne naît donc plus que d'un geste **interrompu** (dépôt
fait, promotion jamais jouée) ; il n'est jamais promu ni écrasé en silence.
Demande à l'utilisateur :

- **reprendre** — tirer la copie de travail par `extraire`, la relire, puis
  finir le geste là où il s'était arrêté — le promouvoir, comme à l'Étape 2
  point 5 :

```bash
node "$HOME/.claude/tools/suivi/render.mjs" extraire --plan "<chemin_main>/.claude/suivi/<slug>.draft.json" --vers "<copie>"
```

  Relis `<copie>` (`Read`) juste après : le shell vient de la réécrire, et `Edit`
  refuse un fichier modifié depuis sa dernière lecture. Puis promeus-la, avec
  l'empreinte qu'`extraire` vient d'imprimer :

```bash
node "$HOME/.claude/tools/suivi/render.mjs" promouvoir --plan "<chemin_main>/.claude/suivi/<slug>.draft.json" --main "<chemin_main>" --empreinte "<empreinte>"
```

- **abandonner** — supprimer le brouillon et sa page, et rien d'autre :

```bash
node "$HOME/.claude/tools/suivi/render.mjs" abandonner --plan "<chemin_main>/.claude/suivi/<slug>.draft.json"
```

En mode `init`, cette étape sert à l'inverse : si un plan porte déjà ce sujet,
dis-le et demande s'il faut le remplacer avant d'écrire quoi que ce soit. Si un
**brouillon** existe déjà pour ce sujet, n'écris pas le nouveau tant que
l'utilisateur n'a pas tranché entre reprendre et abandonner.

---

## Étape 2 — Mode initialisation : proposer, écrire, laisser annuler

`/suivi init` **écrit le plan sans attendre de « oui »** : la page le montre avec
son bandeau « plan modifié », et l'annulation (`/suivi --annuler`, Étape 3quater)
reste offerte tant que ce bandeau est affiché. L'ordre est : proposer dans la
copie de travail, déposer, promouvoir — puis amender ou annuler sur la page.

Chaîne complète du mode : **Étape 0** (résoudre `<chemin_main>`, vérifier sa branche,
`pull`, relever le SHA court), **Étape 1** (vérifier qu'aucun plan ni brouillon ne
porte déjà ce sujet), puis les six points ci-dessous, dont le cinquième enchaîne
les **Étapes 4 à 7**.

1. **Délimiter le sujet.** Reprends ce dont la conversation a parlé. Si le sujet
   n'est pas évident, demande-le en une phrase plutôt que de le déduire. Puis
   propose le **rattachement facultatif** du plan à une possibilité — le sujet
   durable qu'il fait avancer, si le dépôt en déclare (`.claude/suivi.md`,
   section `## Possibilités`) :

   ```bash
   node "$HOME/.claude/tools/suivi/render.mjs" possibilites --main "<chemin_main>"
   ```

   - La sortie liste des possibilités (une par ligne : l'id, puis le titre) →
     pose **une** question : « Rattacher ce plan à une possibilité ? », avec la
     liste et l'option `aucune`. Une possibilité choisie → son id dans la clé
     `possibilite` du plan, écrite dans `<copie>` au point 4 comme le reste du
     plan ; `aucune` → pas de clé — une petite idée de quatre tickets n'a pas à
     se rattacher.
   - `possibilités : aucune configuration …` ou `possibilités : aucune dans …` →
     ni question ni clé.
   - Refus (exit 1 : configuration invalide, dossier introuvable) → relaie le
     refus en une ligne et continue l'`init` sans rattachement : la
     configuration se corrige à part.
2. **Recenser les entrées.** Tickets du backlog rattachables au sujet ; **et** les
   entrées qui n'en sont pas : un geste de l'utilisateur (`POST /api/admin/…`), une
   étape hors-ligne, une commande à jouer à la main. Ces entrées-là sont des
   citoyens de première classe : elles occupent une voie et peuvent bloquer une
   vague.
3. **Faire l'analyse de disjonction.** Deux voies ne sont parallélisables que si les
   **fichiers qu'elles touchent sont disjoints** — pas parce qu'aucun `blockedBy` ne
   les relie. C'est le jugement le plus cher du plan : il se fait en **ouvrant les
   specs**, pas en lisant les métadonnées. Note pour chaque voie les chemins ou
   globs qu'elle touche : c'est ce qui justifie le parallélisme, et ce qui permettra
   de le rejouer plus tard.
4. **Proposer le découpage — dans une copie de travail, pas dans le fil.** Vagues
   numérotées, voies `V1-a` / `V1-b` / `V1-c`, ordre entre vagues, hors-vagues,
   gestes humains, alertes — toute alerte qui ne concerne qu'une ou quelques voies
   s'écrit en objet `{ texte, voies }` (§ Gabarit du plan), pour être rendue dans
   la carte de sa vague. Tout geste humain s'écrit en objet `{ id, texte }` :
   `id` = `G` + le plus petit entier libre parmi les ids de gestes du plan,
   constaté à l'écriture. Une alerte reçoit `nature` quand la déduction serait
   fausse — une alerte sans voie qui demande une action (`"nature": "alerte"`),
   une règle qui concerne une voie (`"nature": "regle"`) —, et
   `"gravite": "haute"` quand elle bloque une voie ou un déploiement. Quand une maquette du sujet est connue — citée par la
   conversation —, le plan la porte en `maquettes` (§ Gabarit du plan), sous le
   constat du point 1 de l'Étape 3sexies, pas en texte d'alerte. **Consigne de
   méthode — maturer toute la vague avant les runs** (sans mécanisme) : avant de
   lancer les voies d'une vague, ses tickets `maturing` se maturent en un seul
   `/mature`, puis la maturation est amenée sur `main` par la procédure de commit
   sous verrou de `commands/sdd-run-lot.md`, Étape 2 (SKILL-230). En cours de vague,
   seule la re-maturation qui répond à une escalade reste permise, par la même
   procédure ; la dérivation des commandes (statuts `todo` et `maturing`) n'est pas
   modifiée. D'abord le
   dossier et son `.gitignore` (Étape 5, point 1), **avant** toute écriture ; puis écris la proposition, au gabarit du plan, dans
   `<copie>` avec l'outil d'écriture de fichiers (Étape 5, point 3), puis
   dépose-la — première création, sans `--empreinte` :

   ```bash
   node "$HOME/.claude/tools/suivi/render.mjs" deposer --depuis "<copie>" --plan "<chemin_main>/.claude/suivi/<slug>.draft.json"
   ```

5. **Promouvoir sans attendre.** Pas de « oui » à attendre : l'outil renomme le
   brouillon en `<slug>.json`, supprime la page du brouillon, puis rend la page
   définitive — l'Étape 4 (dériver l'état depuis `main`) et l'Étape 5 (écrire la
   page) en une commande, avec l'empreinte que `deposer` vient d'imprimer :

   ```bash
   node "$HOME/.claude/tools/suivi/render.mjs" promouvoir --plan "<chemin_main>/.claude/suivi/<slug>.draft.json" --main "<chemin_main>" --empreinte "<empreinte>"
   ```

   Passe-lui les **mêmes drapeaux** qu'à `page` (Étape 4 : conversations,
   signalements, voies faites, `pull` en échec). La page porte alors le bandeau
   « plan modifié » — pour un `init`, « plan créé » — et la commande
   d'annulation ; c'est **elle** qui porte le rendu de contrôle. Le fil ne reçoit
   que ce que l'outil imprime (Étape 7) — jamais le plan. Puis Étape 6 (titre —
   c'est ici, et seulement ici, qu'il se pose) et Étape 7 (sortie). ⛔ **Ne saute
   pas l'Étape 4** : c'est elle qui dit ce que l'agent doit fournir à l'outil —
   les conversations ouvertes, qu'il ne peut pas voir — et qui énonce les règles
   de dérivation des marqueurs `○ ▶ ✔`, des commandes par voie et de l'état des
   vagues que la page rend. Improviser ce contenu installerait dès la **première**
   page l'instabilité de format que ce skill existe pour supprimer.
6. **Amender, ou annuler.** L'utilisateur lit la page, puis déplace, fusionne,
   retire. Un amendement reste **dans le même geste** — le bandeau montre alors le
   diff **cumulé** depuis le plan d'avant le geste : l'outil copie le plan en
   brouillon, tu en tires la copie de travail, tu y appliques une **édition
   ciblée**, jamais une réécriture complète — l'app desktop refuse `Write`/`Edit`
   dans le `.claude/` partagé depuis une session ouverte dans un worktree isolé,
   pas l'outil shell —, puis tu déposes et promeus à nouveau, sans attendre :

   ```bash
   node "$HOME/.claude/tools/suivi/render.mjs" brouillon --plan "<chemin_main>/.claude/suivi/<slug>.json"
   node "$HOME/.claude/tools/suivi/render.mjs" extraire --plan "<chemin_main>/.claude/suivi/<slug>.draft.json" --vers "<copie>"
   node "$HOME/.claude/tools/suivi/render.mjs" deposer --depuis "<copie>" --plan "<chemin_main>/.claude/suivi/<slug>.draft.json" --empreinte "<empreinte>"
   node "$HOME/.claude/tools/suivi/render.mjs" promouvoir --plan "<chemin_main>/.claude/suivi/<slug>.draft.json" --main "<chemin_main>" --empreinte "<empreinte>"
   ```

   Relis `<copie>` (`Read`) juste après l'`extraire` : le shell vient de la
   réécrire, et `Edit` refuse un fichier modifié depuis sa dernière lecture.
   « Pas d'accord » sur le plan écrit → `/suivi --annuler` (Étape 3quater) : pour un
   `init`, le plan et sa page sont supprimés.

---

## Étape 3 — Mode mise à jour : recalculer l'état, pas le plan

`/suivi` sans argument est le geste répété (« sync et mets à jour le suivi »). Il
met à jour **l'état et le rendu**, et rien d'autre.

⛔ Il **ne rejoue pas l'analyse** de disjonction des fichiers ; il place au plus
les tickets en attente et les entrées de `aMaturer` devenues plaçables (Étape
3ter). La recalculer à chaque appel serait coûteux,
et surtout **instable d'une fois sur l'autre** — ce qui détruirait l'uniformité
entre sessions que ce skill existe pour obtenir.

Enchaîne : Étape 0 (résoudre, vérifier la branche, `pull`), Étape 1 (localiser le
plan), Étape 4 (dériver l'état — l'outil, avec ce que toi seul peux lui fournir),
Étape 5 (la page qu'il écrit), Étape 3ter (absorber les tickets en attente et les
entrées de `aMaturer` devenues plaçables, convertir l'ancienne forme, retirer de
`aMaturer` les entrées `wont` — chacun de ces gestes la fait jouer à lui seul),
Étape 7 (sortie).

L'appel de rendu de ce mode passe `--rapport` : c'est de ce JSON que l'Étape 3ter
tire ses candidats. Ajoute-lui les drapeaux de l'Étape 4 :

```bash
node "$HOME/.claude/tools/suivi/render.mjs" page --plan "<chemin_main>/.claude/suivi/<slug>.json" --main "<chemin_main>" --rapport
```

Le JSON n'est pas une sortie à relayer : ses champs `ligne` et `lien` sont la
ligne d'état et le lien de l'Étape 7, ses `aJuger`, `sessionsAVerifier`, `aRevoir`
et `derives` ses lignes facultatives, mises sous la même forme que sans `--rapport`
(« à juger : A, B », « session à vérifier : … », « disjonction à refaire : V1-b »,
« dérives : … »). Le rejugement
des sessions à vérifier (Étape 4) s'y applique.

**Escalades, à chaque rendu de ce mode** (SKILL-231). Lance d'abord, depuis
`<chemin_main>`, `node "$HOME/.claude/tools/backlog/backlog.mjs" escalations`, puis
passe `--escalations-lues` et un `--escalade <ID>` par ticket **du plan** qui y
figure (table de l'Étape 4). Une voie arrêtée sur escalade libère sa place dans
la limite de 3 voies actives ; une escalade refermée par une re-maturation rend
sa voie « à revoir ».

**Disjonction à refaire.** Le rendu imprime `disjonction à refaire : <voie>`
(champ `aRevoir` du JSON) pour chaque voie dont l'escalade vient d'être refermée :
la nouvelle § Portée a pu toucher les fichiers d'une voie encore active, et la
disjonction du départ est peut-être fausse. Le jugement reste à toi — pour chaque
ligne, ouvre la § Portée re-maturée du ticket porteur **et**, si l'escalade a été
fermée par un ticket traitant (marqueur `→ Traitée par <ID>` de la spec porteuse),
la § Portée de ce traitant ; compare-les aux `fichiers` de toutes les voies non `✔`
du plan, bridées comprises ; puis relance le rendu avec `--disjoint <voie>` (aucun
recouvrement) ou `--recouvre <voie>=<concurrente>` (répétable : la voie attend la
fin de ses concurrentes). Un traitant hors plan entre par le mécanisme existant des
tickets « en attente » (Étape 3ter). Ce n'est pas un `--replan` : le plan ne change
pas.

Ce rendu **clôt** le geste d'écriture précédent, s'il y en avait un ouvert : la
page perd son bandeau « plan modifié », et `/suivi --annuler` n'est plus offert —
au-delà, revenir en arrière est un `--replan` (Étape 3quater).

⛔ **Pas d'Étape 6.** Le renommage de la conversation est un geste d'`init`, joué une
fois. Le rejouer à chaque « sync et mets à jour le suivi » ferait redemander une
approbation à chaque passe (Étape 6, § Réserve) sur un titre que l'utilisateur a déjà
tranché — cinq passes dans la journée, cinq interruptions, ou cinq refus à signaler
en session non surveillée, sur un skill dont l'Étape 7 promet une ligne d'état et
rien d'autre.

---

## Étape 3bis — `--replan`

`/suivi --replan` est le **seul** moyen de refaire l'analyse de disjonction. Il
enchaîne comme l'`init` — Étape 0, Étape 1, puis les points 2 à 6 de l'Étape 2 sur le
plan existant, à une différence près au point 4 : le brouillon n'est pas écrit de
zéro, l'outil le **copie** depuis le plan, avec `replan` mis à la date du jour (celle
du jour, que tu lui passes — l'outil n'en invente aucune) :

```bash
node "$HOME/.claude/tools/suivi/render.mjs" brouillon --plan "<chemin_main>/.claude/suivi/<slug>.json" --replan-date 2026-09-24
node "$HOME/.claude/tools/suivi/render.mjs" extraire --plan "<chemin_main>/.claude/suivi/<slug>.draft.json" --vers "<copie>"
```

Relis `<copie>` (`Read`) juste après : le shell vient de la réécrire, et `Edit`
refuse un fichier modifié depuis sa dernière lecture. La nouvelle analyse s'y
écrit par **éditions ciblées** de `<copie>`, jamais par réécriture complète ; toute
alerte qui ne concerne qu'une ou quelques voies s'y écrit en objet
`{ texte, voies }` — c'est au `--replan` que les alertes en chaîne d'un plan
existant se rattachent. Gestes et alertes y suivent les règles du point 4 de
l'Étape 2 (geste en objet `{ id, texte }`, `nature` quand la déduction serait
fausse, `"gravite": "haute"` quand l'alerte bloque une voie ou un déploiement) ;
les gestes **en chaîne** d'un plan existant y reçoivent leur `id`, sans que ce
soit un mouvement (le texte d'un geste est sa clé). Quand une maquette du sujet est connue — citée par la
conversation, ou par une alerte du plan —, le plan la porte en `maquettes`, sous
le constat du point 1 de l'Étape 3sexies, pas en texte d'alerte : l'alerte en
chaîne qui la citait est retirée. Une entrée de `aMaturer` peut y être placée
dans une voie, ou rangée en `horsVagues` : retire-la alors de `aMaturer` dans le
même geste — un id n'a qu'un domicile, l'outil refuse sinon le plan. Hors du
retrait d'une entrée `wont` (Étape 3ter), c'est la seule façon de sortir une
entrée de `aMaturer` sans la placer. Puis dépose, et promeus sans attendre :

```bash
node "$HOME/.claude/tools/suivi/render.mjs" deposer --depuis "<copie>" --plan "<chemin_main>/.claude/suivi/<slug>.draft.json" --empreinte "<empreinte>"
node "$HOME/.claude/tools/suivi/render.mjs" promouvoir --plan "<chemin_main>/.claude/suivi/<slug>.draft.json" --main "<chemin_main>" --empreinte "<empreinte>"
```

Le fil reçoit ce que `promouvoir` imprime (Étape 7) : la ligne d'état, le lien, la
liste de ce qui bouge — une ligne `modifié : …` par mouvement, voies créées,
déplacées, retirées, tickets placés, **calculée par l'outil** en diffant le plan
d'avant et le nouveau — et la ligne `annuler : /suivi --annuler` ; jamais le plan.
Un amendement ensuite rejoue le point 6 de l'Étape 2 (même geste, diff cumulé) ;
« pas d'accord » → `/suivi --annuler` (Étape 3quater). Si un brouillon existe
déjà, l'outil refuse et nomme `abandonner` : c'est le régime « brouillon en
attente » de l'Étape 1.

Une seule différence avec l'`init` : le titre de la conversation a déjà été posé — ne
le rejoue pas (Étape 6).

À utiliser quand la réalité a bougé sous le plan — une vague finie, un ticket
scindé, un conflit de fichiers découvert à l'exécution, une disjonction cassée par
un ticket en attente (cas 5 de l'Étape 3ter) — pas par routine. Ranger des tickets
nés n'en est plus un : les tickets nés depuis le dernier point se rangent à
l'Étape 3ter, qui ne redécoupe rien.

---

## Étape 3ter — Absorption des tickets en attente (patch de plan)

Les conversations d'implémentation font naître des tickets qui appartiennent au
sujet. La mise à jour (Étape 3) les **place par un patch** du plan, après le
rendu : une édition locale, pas un redécoupage, promue sans attendre et
annulable. Sans candidat, sans entrée de l'ancienne forme (conversion
ci-dessous) et sans entrée `wont` dans `aMaturer`, cette étape ne fait rien : la
conversion et le retrait `wont`, qui ne sont pas des candidats, se jouent même
quand il n'y en a aucun.

**1. Les candidats** — tirés du `--rapport` de l'Étape 3, jamais d'une relecture de
la page ni d'un recalcul :

- les tickets de `enAttente` — nés et rattachés au sujet (automatiquement ou par
  `--signaler`), pas encore au plan. La liste est reportée de rendu en rendu : un
  patch annulé ou jamais promu ne perd pas le ticket, il redevient candidat au
  `/suivi` suivant — et, l'absorption promouvant sans attendre, il y est
  **replacé d'office**. Seul `--ecarter` (Étape 4) l'en sort pour de bon ;
- les entrées de `aMaturer` (posées par le cas 1 ci-dessous) dont la spec a
  **désormais** un § Portée rédigé (même critère unique, point 3) et dont le
  statut n'est ni `wont` ni `parked` — plus, une seule fois par plan, les
  entrées de l'ancienne forme (conversion ci-dessous). Le `--rapport` ne porte ni
  `aMaturer`, ni `horsVagues`, ni `alertes` : lis-les,
  avec les `apres` des vagues, dans le fichier de plan lui-même — c'est du jugement
  écrit, pas de l'état, et tu l'éditeras de toute façon par sa copie de travail (`<copie>`).

Un ticket **déjà au plan** — dans une voie, dans `horsVagues` hors de l'ancienne
forme, ou dans `aMaturer` sans § Portée rédigé — n'est jamais candidat.

**2. L'analyse est locale.** L'agent n'ouvre que les specs des tickets candidats.
Pour chacun, lis **sa** spec et relève les fichiers qu'il touche (son § Portée).
Compare-les aux `fichiers` déjà écrits dans le plan pour chaque voie non ✔ — ceux
que `--rapport` fournit —, jamais en rouvrant les specs des voies existantes :
leurs `fichiers` sont précisément la trace de l'analyse faite à l'`init` ou au
`--replan`. Une voie non ✔ **sans** `fichiers` est réputée recouvrir le candidat —
sa disjonction n'est pas démontrable — et elle est nommée dans la proposition.

**3. Le placement.** Une spec a un **§ Portée rédigé** quand sa section `## Portée`
existe et ne contient pas le placeholder `_(à remplir)_` — quel que soit le statut
du ticket. C'est le critère unique de rédaction.

| # | Cas | Placement proposé |
|---|---|---|
| 1 | § Portée non rédigé | `aMaturer` (ex. ANALYTICS-13), aucune entrée `alertes` |
| 2 | ses fichiers recoupent une seule voie non ✔ | ajouté en queue de ses `tickets` (avant un ticket existant si un `blockedBy` l'impose) ; ses fichiers unis aux `fichiers` de la voie |
| 3 | ils ne recoupent aucune voie non ✔ | nouvelle voie dans la première vague non entièrement ✔ que les `blockedBy` du ticket ne contredisent pas ; sinon nouvelle vague en fin de plan, `apres` = la dernière vague |
| 4 | ils recoupent des voies de plusieurs vagues, toutes ordonnées entre elles (chacune atteignable depuis l'autre par la chaîne des `apres`) | ajouté à la voie recoupée de la vague la plus tardive |
| 5 | ils recoupent deux voies d'une même vague, ou des voies de vagues non ordonnées entre elles | pas de patch : la disjonction est cassée, c'est un redécoupage — une ligne propose `--replan`, le ticket reste en attente |

Plusieurs candidats liés par `blockedBy` vont dans la même voie, ordonnés par
`blockedBy`. Une entrée de `aMaturer` rédigée entre-temps est **retirée** de
`aMaturer` au moment où elle est placée (cas 2 à 4) ; en cas 5, elle **reste**
dans `aMaturer`, avec sa ligne « pas de patch, --replan proposé ». Deux autres
sorties, sans § Portée à juger : une entrée dont le statut est `wont` est
**retirée de `aMaturer`** par l'absorption, avec sa ligne au fil
(`SKILL-255 → retiré de aMaturer (wont)`) ; une entrée `parked` **reste**,
affichée avec sa pastille, jamais placée, jamais comptée.

**Conversion de l'ancienne forme** (plans écrits avant SKILL-262). L'ancienne
forme est une entrée de `horsVagues` égale à un id nu `X`, **et** une alerte dont
le texte commence par `X : à maturer avant placement` — alerte en chaîne, ou
objet par son `texte`. Chacune est candidate comme une entrée de `aMaturer`,
mêmes exclusions de statut : § Portée rédigé → placée selon la table (son entrée
`horsVagues` et son alerte retirées) ; sinon, en cas 5, ou `parked` →
**convertie** : retirée de `horsVagues`, son alerte retirée d'`alertes`, l'id
ajouté en queue de `aMaturer` ; `wont` → entrée et alerte retirées. La
conversion est un placement : elle ouvre le brouillon à elle seule (point 4) et
a sa ligne au fil (`SKILL-252 → aMaturer (ancienne forme convertie)`).

**Nommage des voies et vagues créées** — déterministe, tiré du plan seul (le
brouillon est exclusif : l'outil refuse un second brouillon, donc aucune
allocation concurrente) :

- nouvelle voie = id de la vague + `-` + la première lettre de `a` à `z` absente
  des ids de voie **de tout le plan** — aucune voie, dans aucune vague, ne finit
  par `-` et cette lettre : dans une vague `V2` d'un plan dont les voies sont
  `V1-a`, `V1-b`, `V2-a`, la voie créée est `V2-c` ;
- nouvelle vague = `V` + (plus grand numéro des ids de vague et de voie de la forme
  `V` suivi d'un nombre, + 1) : un plan qui porte une vague `V1` et une voie `V3`
  crée `V4`.

Un id créé ne coïncide ainsi avec aucun id existant, de vague ni de voie — un plan
peut porter une vague `V1` et une voie `V1`.

**4. Le patch passe par le brouillon, jamais par une réécriture.** Le brouillon
n'est ouvert que s'il y a au moins un placement à proposer (cas 1 à 4), une
conversion de l'ancienne forme ou un retrait `wont` — chacun l'ouvre à lui
seul ; les lignes du fil — par candidat, par conversion, par retrait —, elles,
sont dues dans tous les cas (voir plus bas). Copie le
plan — **sans**
`--replan-date` : une absorption n'est pas un redécoupage, `replan` garde sa date,
puis tire la copie de travail :

```bash
node "$HOME/.claude/tools/suivi/render.mjs" brouillon --plan "<chemin_main>/.claude/suivi/<slug>.json"
node "$HOME/.claude/tools/suivi/render.mjs" extraire --plan "<chemin_main>/.claude/suivi/<slug>.draft.json" --vers "<copie>"
```

Relis `<copie>` (`Read`) juste après : le shell vient de la réécrire, et `Edit`
refuse un fichier modifié depuis sa dernière lecture. Applique une **édition
ciblée** de `<copie>` par ticket placé — une alerte que tu écris et qui ne
concerne qu'une ou quelques voies prend la forme objet `{ texte, voies }`, et
c'est ici que les alertes en chaîne d'un plan existant se rattachent ; un geste
humain ou une alerte que tu écris suit les règles du point 4 de l'Étape 2 (geste
en objet `{ id, texte }`, `nature`, `gravite`) —, dépose,
puis promeus sans attendre, avec les mêmes drapeaux qu'à `page` (Étape 4) :

```bash
node "$HOME/.claude/tools/suivi/render.mjs" deposer --depuis "<copie>" --plan "<chemin_main>/.claude/suivi/<slug>.draft.json" --empreinte "<empreinte>"
node "$HOME/.claude/tools/suivi/render.mjs" promouvoir --plan "<chemin_main>/.claude/suivi/<slug>.draft.json" --main "<chemin_main>" --empreinte "<empreinte>"
```

Le fil reçoit **une ligne par candidat** (Étape 7), même sans brouillon, plus une
par entrée de l'ancienne forme convertie et une par entrée `wont` retirée — quand
tous les candidats relèvent du cas 5, aucun brouillon n'est ouvert, mais chacun a
sa ligne « pas de patch, --replan proposé » — plus ce que `promouvoir` imprime s'il
y a eu un patch (les lignes `modifié : …` et `annuler : …`) ; jamais le plan :

```
BLG-14 → V2-b, après BLG-12
ANALYTICS-13 → aMaturer
NAV-20 → pas de patch, --replan proposé
```

« Pas d'accord » sur le patch : l'annulation seule ne tient pas. Elle remet les
tickets placés en attente, et le `/suivi` suivant les replace d'office, au même
endroit — la règle de placement est déterministe. Le refus ne tient que par le
geste qui vise ce que l'utilisateur refuse :

- **le placement** (autre voie, autre vague) : le geste est encore ouvert,
  amende-le (point 6 de l'Étape 2 : même geste, diff cumulé) plutôt que de
  l'annuler ;
- **le ticket** (il n'a rien à faire au plan) : `/suivi --annuler` avec
  `--ecarter <ID>` sur l'appel (Étape 3quater) — le plan d'avant revient, et le
  ticket écarté ne redevient pas candidat ;
- **le patch en bloc**, sans viser de ticket (un `--replan` va suivre, par
  exemple) : `/suivi --annuler` seul — et dis en une ligne que les tickets
  remis en attente seront replacés d'office au `/suivi` suivant, sauf écart.

Un brouillon resté sans promotion (geste interrompu) est traité au `/suivi`
suivant par l'Étape 1 (reprendre ou abandonner).

Seul le cas 5 est un redécoupage, donc seul lui renvoie à `--replan` (Étape 3bis).

---

## Étape 3quater — `--annuler`

`/suivi --annuler` défait **tout** le dernier geste d'écriture — `init`,
`--replan`, absorption ou `--maquette`, amendements compris — tant que la page
en porte le bandeau « plan modifié ». Le prochain `/suivi` simple clôt le geste : le bandeau
disparaît, l'annulation n'est plus offerte, et revenir en arrière est alors un
`--replan` (Étape 3bis).

Enchaîne : Étape 0 (résoudre, vérifier la branche, `pull`), Étape 1 (localiser le
plan), puis l'appel ci-dessous, avec les drapeaux de l'Étape 4 — conversations et
voies faites, que toi seul vois —, puis Étape 7 (sortie) :

```bash
node "$HOME/.claude/tools/suivi/render.mjs" annuler --plan "<chemin_main>/.claude/suivi/<slug>.json" --main "<chemin_main>"
```

L'outil restaure `<slug>.prev.json` sur le plan et rend la page avec l'état d'avant
le geste — un ticket placé par le geste revient en attente, une voie faite élaguée
revient faite ; après un `init`, il supprime le plan et sa page, et retire le plan
de l'index.

Un ticket qu'une absorption annulée remet en attente sera **replacé d'office**
au `/suivi` suivant (Étape 3ter). Si l'utilisateur refuse le ticket lui-même,
passe `--ecarter <ID>` sur cet appel : il est écarté au lieu d'être remis en
attente, et le refus tient. Sinon, dis-le en une ligne.

Il refuse — et tu relaies le refus **tel quel**, sans contourner :

- « rien à annuler — le geste est clos » : la page ne porte plus de bandeau ;
- un brouillon `<slug>.draft.json` est présent : l'Étape 1 le tranche d'abord
  (reprendre ou abandonner) ;
- la copie précédente est introuvable, ou le `--plan` n'est pas un `<slug>.json`.

⛔ **Pas d'Étape 6** : le titre de la conversation ne se rejoue pas à l'annulation.

---

## Étape 3quinquies — `--fermer`

`/suivi --fermer` range un plan **terminé** — le rendu dit « plan terminé », toutes
ses voies faites et plus aucune entrée de `aMaturer` qui le retienne (une entrée
livrée — `merged`, `shipped` —, `wont` ou `parked` ne le retient pas ; sans
états, toute entrée le retient) — dans `<chemin_main>/.claude/suivi/_termines/` : plan, copie
précédente éventuelle et page. L'outil met l'entrée du registre global à jour et
réécrit l'index, où le plan fermé reste grisé, avec son lien vers la page
déplacée.

Enchaîne : Étape 0 (résoudre, vérifier la branche, `pull`), Étape 1 (localiser le
plan), puis l'appel ci-dessous, avec les drapeaux de l'Étape 4 — conversations et
voies faites, que toi seul vois (une voie à étapes n'est comptée faite que si tu la
déclares) —, puis Étape 7 (sortie) :

```bash
node "$HOME/.claude/tools/suivi/render.mjs" fermer --plan "<chemin_main>/.claude/suivi/<slug>.json" --main "<chemin_main>"
```

**Plan déjà fermé — reprise du verdict.** Si le plan choisi à l'Étape 1 est
**déjà** dans `_termines/`, pas d'appel `fermer` — il refuserait, « plan déjà
fermé » —, et pas de rendu : reprends la sortie de `possibilites` que l'Étape 1
vient d'obtenir. Sans configuration valide (« aucune configuration », ou un
refus), dis « plan déjà fermé — aucun verdict à recueillir » et arrête-toi.
Sinon, déroule le verdict ci-dessous comme si `fermer` avait imprimé la ligne
correspondante : le plan fermé porte une clé `possibilite` qui reste une chaîne
non vide une fois ses espaces de bord retirés → `verdict à recueillir : <ID>`,
`<ID>` étant cette chaîne rognée — l'outil la lit ainsi ; sinon → `verdict à
recueillir : rattachement à choisir`. C'est ce qui
rattrape un verdict refusé, interrompu ou passé, et ce qui donne un verdict aux
plans fermés avant que le dépôt ne déclare ses possibilités. Un verdict déjà
consigné est refusé par l'outil — relaie le refus tel quel.

`merged` suffit : un ticket mergé compte comme fait, la fermeture n'attend pas
`shipped`. Si certains ne sont pas encore en production, l'outil le dit en une
ligne (`pas encore en production : …`) — relaie-la, elle ne bloque rien.

Il refuse — et tu relaies le refus **tel quel**, sans contourner :

- « plan non terminé » : rien à forcer, le plan reste en place — y compris
  « plan non terminé : N à maturer avant placement : <ids> », quand toutes les
  voies sont faites : il ne se ferme qu'une fois ces tickets placés, ou sortis
  par un `--replan` ;
- une cible existe déjà en `_termines/` : ne l'écrase pas, dis-le ;
- un brouillon `<slug>.draft.json` est présent : l'Étape 1 le tranche d'abord ;
- le plan est déjà fermé (sur un plan de `_termines/`, c'est la reprise
  ci-dessus qui s'applique, sans `fermer`), introuvable, ou le `--plan` n'est
  pas un `<slug>.json`.

**Le verdict facultatif.** Quand le dépôt déclare ses possibilités
(`.claude/suivi.md`, `## Possibilités`) et que cette configuration est valide,
`fermer` termine par une ligne `verdict à recueillir : …` — relaie-la, puis :

- `verdict à recueillir : <ID>` (plan rattaché) → pose **une** question :
  « Verdict sur <ID> ? tenu / partiel / pas tenu / trop tôt / passer », et, hors
  `passer`, demande une phrase — une ligne, le pourquoi ;
- `verdict à recueillir : rattachement à choisir` (plan non rattaché) → lance
  `possibilites` (Étape 2, point 1), pose « Rattacher ce plan à une possibilité
  pour un verdict ? » avec la liste et l'option `aucune`, puis, hors `aucune`, la
  question de verdict ci-dessus ; l'id choisi passe en `--possibilite` ;
- `passer` ou `aucune` → rien de plus ;
- pas de ligne `verdict à recueillir` → aucune question.

Sinon, écris la phrase dans `<phrase>` avec l'outil d'écriture de fichiers —
jamais par le shell : une phrase libre porte des guillemets, des `$`, des
backquotes, ou commence par `--` —, puis lance, pour un plan rattaché :

```bash
node "$HOME/.claude/tools/suivi/render.mjs" verdict --plan "<chemin_main>/.claude/suivi/_termines/<slug>.json" --main "<chemin_main>" --verdict "<verdict>" --ligne-depuis "<phrase>"
```

et, pour un plan non rattaché, avec l'id choisi :

```bash
node "$HOME/.claude/tools/suivi/render.mjs" verdict --plan "<chemin_main>/.claude/suivi/_termines/<slug>.json" --main "<chemin_main>" --verdict "<verdict>" --ligne-depuis "<phrase>" --possibilite "<ID>"
```

L'outil ajoute **une** ligne à la section `## Verdicts` du fichier de la
possibilité — `- AAAA-MM-JJ · plan « <sujet> » · <verdict> — <une ligne>` — et
la commite seule (`commit --only`, message `docs(<ID>): verdict plan « <sujet> »`),
jamais poussée : c'est la seule écriture d'un fichier suivi par git de ce skill
(§ Règles strictes). Le plan fermé, lui, n'est pas réécrit. Relaie sa sortie
telle quelle (Étape 7). Un refus — fichier de la possibilité modifié ou non
suivi, ou différent de sa version indexée alors que `git status` le dit propre
(fins de ligne), verdict déjà consigné, possibilité introuvable, commit en échec
(fichier restauré) — se relaie tel quel et **ne défait pas la fermeture** : le plan reste
fermé, et `/suivi --fermer` sur ce plan reprend le verdict plus tard.

Il n'y a pas de verbe pour rouvrir : remettre `<slug>.json` dans
`.claude/suivi/` (et son `<slug>.prev.json` éventuel), supprimer la page
`_termines/<slug>.html` laissée là — sans elle, la fermeture suivante est refusée —,
puis lancer `/suivi` réécrit la page et l'entrée de registre, et l'entrée de
`_termines/` s'élague d'elle-même.

⛔ **Pas d'Étape 6** : le titre de la conversation ne se rejoue pas à la fermeture.

---

## Étape 3sexies — `--maquette`

`/suivi --maquette <chemin> [--titre "<t>"]` rattache une maquette — typiquement
produite par `/refonte-ecran` — à un plan **déjà écrit**, sans rejouer
`--replan` : le plan la porte dans sa clé `maquettes` (§ Gabarit du plan), et la
page la rend en lien dans son en-tête. C'est le quatrième geste d'écriture : même
brouillon, promu sans attendre, annulable par `/suivi --annuler` tant que la page
porte le bandeau « plan modifié ».

Enchaîne : Étape 0 (résoudre, vérifier la branche, `pull`), Étape 1 (localiser le
plan), puis les cinq points ci-dessous.

1. **Constater le fichier**, par l'outil `Glob` — jamais par un argument shell :
   `<chemin>` vient de l'utilisateur, le shell n'a pas à le voir.
   - **d'abord, le worktree** : `<chemin>` — absolu, ou relatif résolu depuis
     `<chemin_main>` — qui tombe sous un autre checkout du même dépôt, un
     worktree que le `git worktree list` de l'Étape 0 nomme, → **arrêt** :
     « la maquette n'est pas encore sur main — `/send` d'abord ». Y compris un
     worktree rangé **sous** `<chemin_main>`
     (`<chemin_main>/.claude/worktrees/<nom>/…`) : c'est le checkout **le plus
     profond** qui contient le chemin qui décide, jamais le seul préfixe
     `<chemin_main>`. Le lien pointe dans `<chemin_main>`, qui survit aux
     worktrees ; l'outil refait ce constat au rendu (dérive
     `maquette pas encore sur main : …`, § Étape 4) ;
   - `<chemin>` absolu sous `<chemin_main>`, hors de tout worktree → ramené en
     relatif à `<chemin_main>`, en barres obliques `/` ;
   - absolu ailleurs, ou relatif qui sort du dépôt (`..`) → **arrêt** : la
     maquette doit vivre dans le dépôt ;
   - relatif absent de `<chemin_main>` → **arrêt**, avec le même message
     « `/send` d'abord » s'il existe dans le checkout de la session, sinon
     « maquette introuvable : <chemin> ».

   Aucun arrêt n'écrit rien : ni brouillon, ni page.
2. **Copier le plan en brouillon** — **sans** `--replan-date` : rattacher une
   maquette n'est pas un redécoupage, `replan` garde sa date —, puis tirer la
   copie de travail :

   ```bash
   node "$HOME/.claude/tools/suivi/render.mjs" brouillon --plan "<chemin_main>/.claude/suivi/<slug>.json"
   node "$HOME/.claude/tools/suivi/render.mjs" extraire --plan "<chemin_main>/.claude/suivi/<slug>.draft.json" --vers "<copie>"
   ```

   Relis `<copie>` (`Read`) juste après : le shell vient de la réécrire, et `Edit`
   refuse un fichier modifié depuis sa dernière lecture. Un brouillon déjà
   présent fait refuser `brouillon` : c'est le régime « brouillon en attente » de
   l'Étape 1.
3. **Appliquer les éditions ciblées** de `<copie>`, par `Edit`, jamais une
   réécriture complète. Le titre est celui de `--titre`, rogné, et vaut
   `référence` sans lui :
   - ce titre est déjà porté par une entrée de `maquettes` → son `chemin` est
     remplacé : la maquette refaite ne laisse pas une périmée à côté, et garder
     plusieurs maquettes exige un `--titre` à chacune ;
   - sinon l'entrée `{ "titre": …, "chemin": … }` s'ajoute en fin de
     `maquettes`, clé créée si absente ;
   - une alerte en **chaîne** dont le texte cite ce même `<chemin>` est retirée
     d'`alertes` : elle doublerait le lien ;
   - même titre **et** même `chemin`, sans alerte à retirer → rien à faire :
     abandonne le brouillon, dis-le en une ligne, et ne promeus **pas**.

   Le titre s'écrit dans `<copie>` par `Edit`, jamais par un argument shell ; un
   titre de plusieurs mots se passe entre guillemets, `--titre "page deck v2"`.
   L'abandon, quand il n'y a rien à faire :

   ```bash
   node "$HOME/.claude/tools/suivi/render.mjs" abandonner --plan "<chemin_main>/.claude/suivi/<slug>.draft.json"
   ```

4. **Déposer, puis promouvoir sans attendre**, avec les mêmes drapeaux qu'à
   `page` (Étape 4) :

   ```bash
   node "$HOME/.claude/tools/suivi/render.mjs" deposer --depuis "<copie>" --plan "<chemin_main>/.claude/suivi/<slug>.draft.json" --empreinte "<empreinte>"
   node "$HOME/.claude/tools/suivi/render.mjs" promouvoir --plan "<chemin_main>/.claude/suivi/<slug>.draft.json" --main "<chemin_main>" --empreinte "<empreinte>"
   ```

5. **Étape 7** — les lignes `modifié : …` et `annuler : /suivi --annuler`, telles
   que l'outil les imprime ; jamais le plan.

**Geste déjà ouvert : `--maquette` l'amende.** Lancé pendant qu'un geste
d'écriture est ouvert — après un `init`, un `--replan` ou une absorption, avant
un `/suivi` simple —, `--maquette` amende ce geste : c'est déjà la règle du point
6 de l'Étape 2 (même geste, diff cumulé). Coût assumé : la sortie relaie alors
**tous** les mouvements du geste, pas la seule maquette — après un `init`,
`modifié : plan créé : …` —, et `/suivi --annuler` défait le tout : après un
`init`, le plan entier.

⛔ **Pas d'Étape 6** : le titre de la conversation ne se rejoue pas au
rattachement d'une maquette.

---

## Étape 4 — Dériver l'état depuis `main`

Tout ce qui suit se lit dans `<chemin_main>`, jamais dans le plan. Le calcul est
**déterministe**, et il est fait par l'outil — pas par l'agent en rédigeant : deux
passes à état inchangé rendent donc la même page.

```bash
node "$HOME/.claude/tools/suivi/render.mjs" page --plan "<chemin_main>/.claude/suivi/<slug>.json" --main "<chemin_main>"
```

### Ce qui reste à l'agent, passé en drapeaux

L'outil ne voit pas le harnais, et il ne juge pas. Tout le reste, il le calcule.

| Drapeau | Ce qu'il porte | Exemple |
|---|---|---|
| `--conv` (répétable) | une conversation ouverte, rattachée à une voie | `--conv "V1-b=Précons"` |
| `--conv-orpheline` (répétable) | une conversation non rattachable | `--conv-orpheline "Escalades hors lot signalées"` |
| `--signaler` (répétable) | un ticket « à juger » que tu rattaches au sujet | `--signaler ANALYTICS-13` |
| `--ecarter` (répétable) | un ticket « à juger » ou en attente que tu écartes | `--ecarter PRICE-16` |
| `--fait` / `--pas-fait` (répétables) | une voie que l'utilisateur déclare faite, ou plus faite | `--fait V1-a` |
| `--geste-fait` / `--geste-pas-fait` (répétables) | un geste humain (par son `id`) que l'utilisateur déclare fait, ou plus fait — comme `--fait` pour une voie humaine | `--geste-fait G1` |
| `--escalations-lues` | tu as lancé `node "$HOME/.claude/tools/backlog/backlog.mjs" escalations` depuis `<chemin_main>` **pour ce rendu** ; sans lui, l'outil ne bascule rien (une escalade fermée ne se déduit pas d'une absence de drapeau) | |
| `--escalade` (répétable) | un ticket **du plan** qui figure dans cette sortie — son id est le premier champ de la ligne, jusqu'au premier ` · ` ; exige `--escalations-lues` | `--escalations-lues --escalade BREW-47` |
| `--disjoint` / `--recouvre` (répétables) | lève « disjonction à refaire » d'une voie, après le jugement de l'Étape 3 : `--disjoint <voie>` (aucun recouvrement), ou `--recouvre <voie>=<concurrente>` (la voie attend la fin de sa concurrente) | `--recouvre V1-b=V1-c` |
| `--pull-ok` | le `pull` de l'Étape 0 a **réussi** ; à passer à tout verbe de rendu qui suit l'Étape 0 | |
| `--pull-echoue` | le `pull` de l'Étape 0 a échoué : la ligne d'état dira « état local » ; à passer à tout verbe de rendu qui suit l'Étape 0 | |
| `--pull-cause-fichier` | le fichier où l'Étape 0 a écrit le stderr du `pull` échoué : l'outil en lit la ligne `fatal:` / `error:` ; exige `--pull-echoue`, refusé avec `--pull-ok` ; à passer à tout verbe de rendu qui suit l'Étape 0 | `--pull-echoue --pull-cause-fichier "/chemin/vers/pull-stderr.txt"` |
| `--rapport` | un JSON unique à la place des lignes (Étape 7) | |

Sans `--pull-ok` ni `--pull-echoue`, l'état du `pull` est **inconnu** et la page le
dit : un succès ne se déduit pas d'une absence de drapeau — passe l'un des deux dès
que tu as joué l'Étape 0.

**Conversations ouvertes** — via l'outil `list_sessions` du harnais. Une règle
**certaine** passe d'abord : une conversation lancée par `/go` (SKILL-273) est
titrée exactement `<VOIE> · <sujet>`, où `<VOIE>` est un id de voie de ce plan
et `<sujet>` le sujet de ce plan ; le titre fait au plus 59 caractères, le sujet
coupé à droite si besoin, sans points de suspension (la règle de l'Étape 6 de
`/go`). Elle va en `--conv`, la voie puis le titre entier :
`--conv "V3-a=V3-a · menu + bandes cast-rate"`. Une conversation titrée sur un
id de voie de ce plan mais un **autre** sujet (ni ce sujet, ni sa coupe)
appartient à un autre plan : elle est **écartée** de ce rendu, ni `--conv` ni
`--conv-orpheline`, et l'heuristique qui suit ne la reprend pas, même si son
titre nomme une voie de ce plan. Pour les conversations qu'aucune de ces deux règles ne traite, le
rattachement d'une conversation à une voie est une **heuristique** fondée sur le
titre de session : elle capte `SDD run ticket PARTNER-12`, elle rate
`Escalades hors lot signalées`. Ne présente jamais ce rattachement comme certain :
une conversation rattachée va en `--conv`, une conversation qui ne l'a pas pu en
`--conv-orpheline` (§ Régimes).

**Session à vérifier** (SKILL-215) — quand le libellé d'une `--conv` cite au moins
un id de ticket étranger à la voie, l'outil le dit sur une ligne « session à
vérifier : « <libellé> » (<voie>) nomme <ids>, la voie porte <ids> » (ou « la voie
ne porte aucun ticket »). Ce n'est pas un refus : le rattachement reste fait, et la
page marque la session. **Rejuge-le** : la session appartient à une autre voie →
relance avec la bonne ; à aucune → `--conv-orpheline` ; légitime (un lot qui couvre
plusieurs voies) → garde-la, la page la marquera. Ne la retire jamais en silence.

**À juger** — un ticket né dans la plage, que rien ne rattache au sujet. L'outil le
liste sur **une** ligne de sa sortie (« à juger : A, B, C ») et ne le met pas sur la
page. Trancher est du jugement : pose la question à l'utilisateur, puis relance
avec `--signaler` ou `--ecarter`.

Un id inconnu — voie absente du plan, geste sans cet `id` au plan, ticket absent
du backlog — fait échouer la commande en le nommant : corrige l'argument, ne le
retire pas en silence.

### Ce que l'outil calcule — son contrat

- **Statut des tickets** — lu dans `backlog.json` du checkout `main`. Sans
  `backlog.json`, la page est rendue sans les états, et la ligne d'état le dit.
- **La borne du dernier point.** La ligne « depuis le dernier point » est
  **différentielle** : sans borne, elle rendrait tout l'historique (plusieurs
  centaines de lignes sur un dépôt à 640 tickets `shipped`). La borne n'est pas dans
  le plan — il ne porte aucun état (invariant D1) : elle est dans **la page du point
  précédent**, qui porte le SHA de `main` de son rendu dans l'attribut `data-sha`
  (c'est `<sha_precedent>`), et la borne qu'elle a elle-même utilisée. Si `HEAD` n'a
  pas bougé depuis, l'outil réutilise cette borne ; sinon la nouvelle borne est
  `<sha_precedent>`. Deux appels sans commit entre eux rendent donc la même ligne :
  elle est une fonction de la borne, pas d'une narration.
- **Premier point.** Pas de page précédente (premier rendu après l'`init`, page
  effacée), ou un SHA que le dépôt ne connaît plus (page venue d'ailleurs,
  historique réécrit) : la ligne dit `premier point`, sans delta inventé, et un SHA
  mort est **dit**, pas tu.
- **Tickets nés** — les specs ajoutées sous `specs/` entre la borne et `HEAD`, id lu
  dans leur frontmatter, jamais dans le nom du fichier. Le message de commit porte
  déjà le pourquoi (`docs(ANALYTICS-11): ferme les deux escalades E1, ouvre
  ANALYTICS-13`) : un ticket est rattaché automatiquement quand le sujet du commit
  qui l'a ajouté cite un id du plan, **à frontière de mot** (`BLG-1` ne rattache pas
  un commit citant `BLG-13`) ; sinon il est « à juger ». Un ticket rattaché ou
  signalé, hors du plan, entre dans la liste **en attente** de la page, et y reste
  de rendu en rendu jusqu'à ce qu'il soit au plan ou écarté.
- **Tickets écartés** — un écart est reporté par la page, comme la liste en
  attente : un ticket écarté ne revient ni en attente ni « à juger » aux rendus
  suivants — un `--ecarter` ne se repasse pas — et seul un `--signaler` sur ce
  ticket lève l'écart. La page l'oublie quand la borne a dépassé son commit : il
  ne peut plus revenir.
- **Transitions** — `backlog.json` à la borne comparé au courant, restreint aux
  tickets **du plan** : c'est le `→ merged` de la ligne différentielle.
- **Voies déclarées faites** — reportées d'un rendu au suivant par la page
  elle-même, jusqu'à un `--pas-fait`.
- **Gestes déclarés faits** — reportés de même, jusqu'à un `--geste-pas-fait`,
  par la paire (`id`, `texte`) : un geste retiré du plan sort de la liste, un
  geste neuf qui reprendrait son `id` n'hérite pas de son état, et corriger le
  texte d'un geste fait le rend non fait — à redéclarer.
- **Limite : au plus 3 voies actives** (`VOIES_ACTIVES_MAX`, **par plan** : deux
  plans sur un même dépôt ont chacun leurs 3). Chaque `/send` délégué tient le
  verrou de `main` 10 à 25 min : au-delà, la file grossit plus vite qu'elle ne se
  vide. Une voie est *active* quand elle est non humaine, `▶`, et pas arrêtée sur
  escalade ; les voies humaines ne comptent pas. Des voies lançables, seules les
  places libres (3 moins les actives), **dans l'ordre du plan**, gardent leur
  commande active : les autres sont « en attente d'une voie libre », et la raison
  nomme les voies qui occupent les places — un `wip` résiduel se voit. Sans
  `backlog.json`, aucune commande n'existe : pas de limite.
- **Voie arrêtée sur escalade.** Une voie non `✔` dont un ticket est passé en
  `--escalade` est arrêtée : sa commande est inactive (« escalade ouverte sur
  <ID> — à arbitrer »), et elle libère sa place. Une voie `✔` ne l'est jamais :
  son escalade relève d'un ticket traitant, pas de la voie.
- **Disjonction à refaire.** L'outil reporte, de page en page, trois données :
  `escaladees` (les voies arrêtées), `aRevoir` (celles dont la disjonction est à
  refaire) et `recouvrements` (les paires voie → concurrentes), filtrées sur les
  voies du plan — `escaladees` n'est recalculée qu'avec `--escalations-lues` ;
  sans lui, elle est reportée telle quelle et ses voies restent arrêtées (la
  raison nomme alors les tickets non finis de la voie).
  Une voie arrêtée au rendu précédent, plus arrêtée avec `--escalations-lues` et
  pas `✔`, entre en `aRevoir` : l'outil imprime `disjonction à refaire :
  <voie>` et sa commande reste inactive jusqu'à `--disjoint` ou `--recouvre`
  (Étape 3). Un recouvrement tient tant qu'une concurrente n'est pas `✔` ; une
  concurrente retirée du plan est oubliée.

**Marqueurs de voie**, dérivés et non stockés. Une voie porte des `tickets`, des
`etapes`, ou les deux :

| Marqueur | Condition |
|---|---|
| `✔` fait | tous ses tickets sont `merged` ou `shipped` sur `main` **et**, si elle porte des `etapes`, l'utilisateur l'a déclarée faite |
| `▶` en cours | une conversation est rattachée à la voie, ou un de ses tickets est `wip` |
| `○` pas commencé | sinon |

Une voie à `etapes` n'est **jamais** dérivée finie par ses seules étapes : elle
reste `○` jusqu'à ce que l'utilisateur dise qu'elle est faite (`--fait`).

**Vagues.** `apres` cite des vagues ou des voies : un id se résout d'abord comme
vague (satisfaite quand toutes ses voies sont `✔`), sinon comme voie (satisfaite
quand elle est `✔`) ; un id qui ne résout ni l'un ni l'autre est une erreur de plan,
que l'outil nomme. Une vague est **débloquée** quand tout son `apres` est satisfait ;
son `attend` liste les ids de `apres` non satisfaits. Son **état**, première règle
qui s'applique : `faite` (au moins une voie, toutes `✔`) · `bloquee` (`attend` non
vide) · `ouverte`. Elle porte aussi ses tickets faits / total — les siens : un
ticket présent dans deux vagues compte dans chacune ; le score de la page reste
celui des tickets uniques du plan. « Voies libres » = voies lançables après la
limite, plus les voies humaines `○` des vagues débloquées (sans `backlog.json`, la
règle d'avant : voies `○` des vagues débloquées, humaines comprises). Les listes `maintenant` / `puis` / `fait`
restent dans les données ; la page, elle, rend par vagues (§ Gabarit du rendu).

**Commande par voie.** Pour chaque voie non humaine, l'outil dérive la commande
`/sdd-run-lot <ids>` : les tickets de la voie, dans son ordre, dont le statut est
`todo` ou `maturing` — `merged`, `shipped`, `wont`, `parked`, `wip` et un id absent
du backlog en sont exclus. Aucun id restant, voie humaine, ou plan sans états → pas
de commande. La commande est **active** seulement si la voie est libre (`○`, vague
débloquée), ni arrêtée sur escalade, ni à revoir, ni en recouvrement, et qu'une
place reste dans la limite de 3 voies actives ; la page ne montre que les commandes
actives, dans « À lancer » de Maintenant, chacune avec son bouton Copier (§ Gabarit
du rendu). Une commande non active n'est affichée nulle part : la carte de la voie,
dans « Vagues », porte à sa place sa **raison**, la première qui s'applique :
« escalade ouverte sur <ID> — à arbitrer », « X en cours — la suite attend » (un
ticket `wip`), « conversation « … » en cours », « attend V2-a » (vague bloquée),
« re-maturée après escalade — disjonction à refaire », « attend <concurrentes>
(recouvrement après re-maturation) », et en dernier « en attente d'une voie libre
(<voies actives> en cours, au plus 3) » — qui ne vaut que pour une voie lançable
sans la limite, et que la page ne range pas parmi les voies bloquées.
**Ordre des raisons** : `escalade` · `wip` · `conversation` · `vague bloquée` · `disjonction à refaire` · `recouvrement` · `en attente d'une voie libre`.
Une commande par voie, jamais par vague : `/sdd-run-lot` est
séquentiel, une voie parallèle = une session.

**Dérives à signaler** (jamais à corriger tout seul) : un ticket du plan absent de
`main`, un ticket nouveau rattachable au sujet, une conversation non rattachable, un
SHA mort, une maquette introuvable, invalide ou restée dans un worktree rangé sous
`<chemin_main>` (`maquette introuvable : …`, `maquette invalide : …`,
`maquette pas encore sur main : …` — le plan se rend quand même, sans son lien).
L'outil les imprime sur une ligne.

---

## Étape 5 — Les artefacts

Tous hors de git. Dans `<chemin_main>/.claude/suivi/` : le plan, son brouillon
éventuel, sa copie précédente éventuelle, leurs pages. Sous `$HOME/.claude/suivi/` :
l'index global des plans et son registre.

**1. Le dossier et son `.gitignore` auto-suffisant.** Une seule étoile : elle rend
le dossier entier invisible à git, **ce `.gitignore` compris**. C'est ce qui permet
de ne pas toucher au `.gitignore` du dépôt hôte, lequel n'ignore pas `.claude/` en
bloc.

```bash
mkdir -p "<chemin_main>/.claude/suivi"
printf '*\n' > "<chemin_main>/.claude/suivi/.gitignore"
```

L'outil garantit ce `.gitignore` avant chacune de ses écritures ; l'`init` le pose
quand même **lui-même**, par le shell — c'est le seul fichier que l'agent écrit
**dans `<chemin_main>`** avant l'outil : le contenu du brouillon, lui, s'écrit
d'abord dans `<copie>`, hors du dépôt (point 3 ci-dessous).

Vérifie-le une fois, à l'`init` :

```bash
git -C "<chemin_main>" check-ignore -v ".claude/suivi/<slug>.html"
git -C "<chemin_main>" status --porcelain
```

Le premier doit nommer `.claude/suivi/.gitignore` comme source de l'exclusion ; le
second ne doit rien montrer de nouveau. Si `status` fait apparaître un artefact du
skill, **arrête-toi et signale-le** : le dépôt hôte serait sur le point d'avaler du
pilotage jetable.

**2. Le plan** — `<chemin_main>/.claude/suivi/<slug>.json`, au gabarit ci-dessous.
Il n'est jamais écrit directement : il naît du **renommage** d'un brouillon, promu
dès son dépôt (`promouvoir`, Étape 2, point 5), à l'`init`, au `--replan`, à
l'absorption (Étape 3ter) et au `--maquette` (Étape 3sexies) seulement. Le fichier
est nommé par le **slug** ; le **libellé** vit à l'intérieur, dans sa clé `sujet`
(§ Substitutions).

**2 bis. La copie précédente** — `<chemin_main>/.claude/suivi/<slug>.prev.json`.
L'outil la pose à la **première** promotion d'un geste d'écriture — le plan tel
qu'il était avant —, et la page garde l'état d'avant (en attente, voies faites,
écartés) ; les promotions suivantes du même geste n'y touchent pas. Pour un
`init`, il n'y en a pas, et une copie orpheline est purgée. `/suivi --annuler` la
remet en place (Étape 3quater) ; une fois le geste clos, elle n'est plus
consultée, et la première promotion suivante l'écrase.

**3. Le brouillon** — `<chemin_main>/.claude/suivi/<slug>.draft.json`, la proposition
en cours (Étape 2). Il n'est plus écrit directement par l'agent : à l'`init`,
l'agent écrit la proposition dans `<copie>`, hors du dépôt, avec l'outil
d'écriture de fichiers, pas par un heredoc shell — un plan contient des
apostrophes et des accolades qu'un heredoc mange en silence —, puis l'outil
(`deposer`) la dépose dans le brouillon. Au `--replan`, à l'absorption et au
`--maquette`, c'est l'outil qui copie le plan en brouillon (`brouillon`), puis en
`<copie>` (`extraire`) pour l'amendement (Étapes 3bis, 3ter et 3sexies). Sa page,
`<slug>.draft.html`, porte le bandeau « PROPOSITION — rien
n'est figé » ; elle lit `<slug>.html` comme page précédente, sans jamais l'écrire.

**4. La page** — `<chemin_main>/.claude/suivi/<slug>.html`, réécrite à chaque appel
**par l'outil**, jamais par l'agent. Son squelette est un gabarit fixe,
`tools/suivi/page.html` (dépôt `claude-config`) : l'outil y injecte les données et
renseigne `data-genere` / `data-sha` sur l'en-tête, le script du gabarit construit
la page. Elle rend le gabarit du rendu, en plus lisible, et **dit son âge** : une
page laissée sur un écran est présumée vraie.

Elle porte donc, toujours :

- l'horodatage de génération et le SHA court de `main` ;
- un compteur d'âge calculé **côté client**, qui avance seul et marque le
  vieillissement d'un plan **actif** rendu il y a plus d'une heure — jamais sur un
  plan terminé, qui n'a pas d'alerte de fraîcheur (P5), ni en rouge, réservé au
  cassé (P4) —, écrit dans son
  **propre** élément — jamais sur l'en-tête, qu'il effacerait ;
- un rechargement périodique. Il ne rend pas la page plus fraîche — seul un appel au
  skill la met à jour — mais le compteur, lui, continue de dire la vérité ;
- un lien vers l'index global des plans.

**5. L'index global** — `$HOME/.claude/suivi/index.html`, régénéré à chaque rendu
**définitif** (jamais d'un brouillon) depuis le gabarit fixe `tools/suivi/index.html` :
une ligne par plan, tous dépôts confondus, lien vers sa page, âge propre ; un plan
terminé est grisé, pas retiré — un plan fermé (Étape 3quinquies) aussi, sa page
lue en `_termines/`. Il relit un registre (`$HOME/.claude/suivi/registre/`,
un fichier par plan) et ne recalcule rien : aucun `pull`, aucun `backlog.json` d'un
autre dépôt. Le marqueur `▶` d'un plan y reflète donc son dernier `/suivi`, pas
l'instant présent — c'est son âge affiché qui le dit. Ce dossier porte son propre
`.gitignore` à une étoile, posé par l'outil.

---

## Étape 6 — Renommer la conversation méta

Une conversation méta qui s'appelle comme les autres se perd dans la barre latérale.
Renomme-la, une fois, à l'`init` :

- outil : `set_session_title`, avec `session_id` valant `self` ;
- forme du titre : `◆ SUIVI — <sujet>` — le **libellé**, jamais le slug.

⛔ **Ne le rejoue pas à la mise à jour** (Étape 3), ni au `--replan`, ni à
l'annulation : le titre est posé une fois. Si l'utilisateur demande explicitement de le reposer, c'est son geste,
pas une routine du skill.

**Réserve.** Si l'utilisateur a posé le titre lui-même, l'application lui demande
d'**approuver** le renommage : il n'est jamais silencieux. Et en session non
surveillée, la demande d'approbation ne peut aboutir — le renommage est alors
**refusé**. Dans les deux cas, **continue sans échouer** : le titre est un confort,
pas une précondition. Dis en une ligne que le renommage n'a pas eu lieu, et passe à
l'Étape 7.

---

## Étape 7 — Sortie terminal : un lien, une ligne, rien d'autre

⛔ **N'affiche jamais le plan dans le fil.** Le plan est un **état** ; le fil est un
**flux**. L'y déverser le fait défiler hors de vue au bout de trois messages — le
défaut exact que ce skill existe pour corriger, et que le plan ne serait pas plus à
l'abri parce qu'il vient d'être régénéré.

La sortie complète, c'est **la page** : `<chemin_main>/.claude/suivi/<slug>.html`.
Le terminal n'en porte que ce que l'outil imprime, **relayé tel quel**, dans cet
ordre : **une** ligne d'état, sur ce moule — le **libellé** s'affiche, le slug ne
sert qu'au chemin — puis le lien cliquable (`file:///…`, séparateurs en barres
obliques) :

```
◆ SUIVI — menu + bandes cast-rate · whereismycard main 3726cfef · 3/9 · 3 voies libres
  file:///C:/Users/…/whereismycard/.claude/suivi/menu-bandes-cast-rate.html
```

L'outil ajoute **au plus une** ligne « à juger : A, B, C », **une** ligne « session
à vérifier » par conversation concernée, **une** ligne « disjonction à refaire :
<voie> » par voie concernée (Étape 3) et **au plus une** ligne de dérives — dans
cet ordre —, et seulement si elles portent quelque chose (Étape 4). Tu ajoutes, toi,
au plus une ligne : un renommage refusé (Étape 6). Quand l'Étape 3ter a quelque
chose à traiter — un candidat, une entrée de l'ancienne forme à convertir, une
entrée `wont` à retirer de `aMaturer` —, ses lignes — **une par candidat**, même
sans patch (un candidat du cas 5 seul a sa ligne « pas de patch, --replan
proposé »), plus une par conversion de l'ancienne forme et une par retrait
`wont` — s'ajoutent à ces lignes-là : elles disent où chaque ticket a été placé par un patch **déjà
promu** — la page définitive en montre le résultat, il n'y a pas de brouillon à
relayer — et, pour le cas 5, le `--replan` qui reste à décider. Après une
promotion (Étapes 2, 3bis, 3ter, 3sexies), le fil reçoit aussi, **telles que l'outil les
imprime**, les lignes `modifié : …` — une par mouvement du geste, calculées par
l'outil, jamais rédigées par toi — puis la ligne `annuler : …`, qui nomme
`/suivi --annuler` (si la copie précédente a disparu en cours de geste, l'outil
imprime à la place `modifié : inconnu` et `annuler : impossible`, et c'est ce
que tu relaies) ; après une annulation (Étape 3quater), la ligne `annulé : …` de
l'outil, et, si une absorption annulée a remis des tickets en attente sans
`--ecarter`, ta ligne qui dit qu'ils seront replacés d'office au `/suivi`
suivant. Après une fermeture (Étape 3quinquies), les lignes `fermé : …` et
`pas encore en production : …` (cette dernière seulement si des tickets mergés ne
sont pas encore livrés), puis `verdict à recueillir : …` quand l'outil
l'imprime, telles qu'il les imprime — et l'`avertissement : …` de `fermer` sur
une configuration de possibilités invalide ; après un verdict, la ligne
`verdict : …` et, le cas échéant, l'`avertissement : …` d'un hook qui a
retouché le fichier, telles que `verdict` les imprime. Termine
par `Aucun fichier suivi
par git n'a été modifié.` — l'outil a écrit la page, le registre et l'index, tous
hors git ; c'est ce qui rend le skill sûr à rejouer. Après un `verdict` réussi, et
seulement là, termine à la place par `Un seul fichier suivi par git a été modifié
et commité : <fichier>.` — le fichier que nomme la ligne `verdict : …`. La page
`_termines/<slug>.html`, rendue avant le verdict, garde sa phrase de pied : elle
reste vraie pour ce qu'elle décrit.

Avec `--rapport`, l'outil imprime **à la place** un JSON unique — voies (id, vague,
marqueur, tickets, étapes, fichiers), tickets en attente, tickets à juger, dérives,
sessions à vérifier (`sessionsAVerifier`), voies à revoir (`aRevoir`), ligne d'état, lien, et, après une promotion, `mouvements` et `annulation` (leurs
équivalents des lignes `modifié : …` et `annuler : …`, `null` hors promotion — et
aussi sous une promotion dont la copie précédente a disparu : rien de calculable,
rien d'annulable).
C'est le contrat de l'outil pour un consommateur programmatique
— l'Étape 3ter —, pas une sortie à relayer : n'en recopie jamais le JSON dans le
fil. Seuls ses champs `ligne` et `lien`, et ses `aJuger`, `sessionsAVerifier`,
`aRevoir` et `derives` mis en lignes, en passent (Étape 3) — et, sous une promotion, ses `mouvements` et son
`annulation`, mis sous la même forme.

---

## Gabarit du plan

`<chemin_main>/.claude/suivi/<slug>.json`. Les clés ci-dessous, et elles seules —
**aucune n'est un statut** : le statut se dérive (Étape 4), il ne se stocke pas. La
clé `sujet` porte le **libellé** ; le nom du fichier en est le slug (§ Substitutions).

```json
{
  "sujet": "menu + bandes cast-rate",
  "cree": "2026-09-06",
  "replan": "2026-09-06",
  "possibilite": "COMBO",
  "maquettes": [{ "titre": "référence", "chemin": "design-preview/deck-page-02-maquette.html" }],
  "vagues": [
    {
      "id": "V1",
      "titre": "parallèle complet",
      "apres": [],
      "voies": [
        {
          "id": "V1-a",
          "titre": "calibration deux passes",
          "humain": true,
          "etapes": ["relais calibration avec puis sans manaCost"],
          "fichiers": ["marketing/seo-data/"]
        },
        {
          "id": "V1-b",
          "titre": "précons",
          "tickets": ["PRECON-06"],
          "fichiers": ["app/precons/**", "discover-tab-nav.tsx"]
        }
      ]
    }
  ],
  "horsVagues": ["GROWTH-15", "PRICE-16"],
  "aMaturer": ["ANALYTICS-13"],
  "gestesHumains": [{ "id": "G1", "texte": "POST /api/admin/recompute-cast-rate-all — après déploiement de PRICE-15" }],
  "alertes": [
    "ANALYTICS-12 : prémisse fausse (analyzeDeck est pip-agnostique), re-qualifier avant de maturer",
    { "texte": "V1-b : PRECON-06 touche le cache des précons, relancer la purge après livraison", "voies": ["V1-b"] },
    { "texte": "Gel des déploiements : rien en prod avant la bascule des prix", "nature": "alerte", "gravite": "haute" }
  ]
}
```

Un geste humain est une chaîne, ou un objet `{ id, texte }` : `id` non vide et
**unique** parmi les gestes du plan, `texte` non vide ; toute autre forme fait
échouer l'outil en nommant le geste. Un geste en chaîne reste valide, sans
migration — son état n'est pas dit. L'**état** d'un geste (fait ou non) n'est
**pas** dans le plan : l'`id` est une clé de structure, et c'est
`--geste-fait <id>` (Étape 4) qui déclare un geste fait, reporté ensuite de page
en page — comme `--fait` pour une voie humaine.

`possibilite` est facultative ; absente = plan non rattaché. Ne la recopie dans un
plan que sur une réponse de l'Étape 2 — la valeur du gabarit n'est qu'un exemple.
Elle porte l'**id** d'une possibilité (son `id:` de frontmatter), jamais un nom de
fichier ; elle ne sert qu'au verdict de la fermeture (Étape 3quinquies). Une
valeur qui n'est pas une chaîne non vide est ignorée, avec un avertissement.

`maquettes` est facultative ; absente = aucune maquette, sans migration. Chaque
entrée est `{ titre, chemin }` : `chemin` est **relatif** à `<chemin_main>`, sans
en sortir ; `titre` est unique dans le plan (comparé rogné). La page rend chaque
maquette en lien dans son en-tête. Une entrée invalide (forme, chemin absolu ou
hors du dépôt, titre en double), un fichier absent de `<chemin_main>` ou un
fichier d'un worktree rangé sous `<chemin_main>` (`.claude/worktrees/<nom>/…`)
n'est **pas** rendu et devient une dérive — jamais un échec : le plan se rend, se
promeut et se ferme quand même. La valeur du gabarit n'est qu'un **exemple, à ne
pas recopier** : la clé ne s'écrit que sur une maquette constatée (Étape 3sexies,
point 1).

`horsVagues` et `aMaturer` ne portent pas la même population. `horsVagues` :
ce que l'`init` ou un `--replan` a jugé **hors du découpage** — on le connaît, on
ne le planifie pas ici. `aMaturer` : les tickets **rattachés au plan et à
faire**, que l'absorption n'a pas pu placer faute de § Portée rédigé (Étape
3ter, cas 1) ; la page les montre sous « À maturer avant placement », et un plan
n'est pas terminé tant qu'il y reste une entrée ni livrée, ni `wont`, ni
`parked` (sans états, toute entrée le retient). Chaque entrée de `aMaturer` est un **id nu**
(`"SKILL-252"`, rien d'autre) ; toute autre forme fait échouer l'outil en
nommant `aMaturer`. Un id a **un seul domicile** dans le plan — une voie,
`horsVagues` ou `aMaturer` — : l'outil refuse un plan qui en donne deux, en
nommant l'id. `aMaturer` est facultative ; absente = vide, sans migration.

`tickets` est **ordonné** : c'est la séquence interne à la voie. `apres` porte la
dépendance **entre** vagues. Une voie sans `tickets` mais avec `etapes` est une
entrée non-ticket ; `humain: true` marque celles que seul l'utilisateur peut faire.

Une alerte est une chaîne, ou un objet `{ texte, voies, nature, gravite }` dont
seul `texte` est requis : `voies`, présent, cite au moins une **voie** du plan ;
`nature` vaut `alerte` (elle demande une action) ou `regle` (elle se consulte) ;
`gravite` vaut `haute` ou `normale`. Toute autre forme fait échouer l'outil en
nommant l'alerte ; les plans aux alertes toutes en chaîne restent valides sans
migration. `nature` absente se **déduit** : `voies` non vide → `alerte`, sinon
`regle` — une chaîne est une règle. Une `gravite` sur une règle, nature écrite
ou déduite, fait échouer l'outil : une règle n'a pas de gravité, écris
`"nature": "alerte"` si elle demande une action. La page range une alerte selon
sa nature. Une `alerte` à voies vit dans la carte d'**une seule** vague : celle
de sa **première voie** (`voies[0]`), ou la vague en attente (⏸) que son texte
nomme par son id — le seul cas où la page lit un id dans le texte pour la
ranger ; ses autres voies ne la répètent pas. Elle y est active, en clair, ou
historique — sa voie est faite, ou son texte nomme un ticket clos — et alors
repliée derrière « ▸ N alertes sur du travail fait » ; l'index des alertes,
sous Maintenant, renvoie à sa voie. Une `alerte` sans voie ne vit que dans
l'index des alertes, libellé sans lien, comptée par ⚠ tant qu'elle est active.
Parmi les actives, d'une carte comme de l'index, une `haute` passe d'abord,
précédée de « prioritaire ». Une `regle`, avec ou sans voies, est une **règle
du plan** : neutre, repliée en bas de page sous « Règles du plan », hors des
cartes et de l'index. Une alerte en chaîne n'apparaît donc ni dans une
carte de vague ni dans l'index des alertes.

---

## Gabarit du rendu

Règles de l'écran : `rules/suivi.md` (principes de la famille) et
`rules/page-plan-suivi.md` (principes de la page d'un plan) — à **ouvrir** avant
de toucher `tools/suivi/page.html`. Elles sont path-scopées sur `tools/suivi/**`
et `tools/suivi/page.html` : elles ne s'injectent pas d'elles-mêmes hors d'une
session lancée dans `~/.claude`.

La structure que le gabarit fixe `tools/suivi/page.html` rend, pour la page
définitive comme pour la page d'un brouillon ; la page en est la seule sortie
complète. Tenue identique au gabarit par le groupe A19 bis de
`__tests__/suivi-render-coherence.test.js`.

```
← index des plans
menu + bandes cast-rate   actif                                            9 / 14
whereismycard · à jour avec main 3726cfef · pull OK · généré à 08:14 (il y a 4 min) · maquette : référence
✋ 5 à toi · ○ 1 à lancer · ▶ 1 en cours · ⊘ 1 bloquée · ⏸ 3 attendent · ⚠ 2 alertes
Depuis le dernier point (9b1e0c42) : 1 livré · 2 ouverts ▾        tickets livrés dans les vagues
depuis le dernier point (9b1e0c42) : PARTNER-12 → merged · ANALYTICS-13, PRICE-16 ouverts
              hors vagues : 1 todo · 1 à maturer · à maturer avant placement : 1 · en attente : 2

  Dérive. maquette introuvable : design-preview/ancienne.html
    Signalée, jamais corrigée seule.
  Dérive. conversation non rattachée : « Escalades hors lot signalées »
    Signalée, jamais corrigée seule.

MAINTENANT
À TOI   ✋ gestes que personne ne fera à ta place
  V1-a  calibration deux passes                                    → débloque V2
        /relais-calibration --deux-passes                               [Copier]
        avec puis sans manaCost
  ✋    POST /api/admin/recompute-cast-rate-all, après PRICE-15   de tout le plan
  ✋    vérifier le cron de purge en prod                         de tout le plan
  ✋    relire la page tarifs                                     de tout le plan
        + 1 autre ↓
À LANCER   1 voie · une session par voie
  V1-c  nav                                          → débloque V3 · 1 fichier
        /sdd-run-lot NAV-13                                             [Copier]
EN COURS
  V1-b  précons   PRECON-05 ✓ · PRECON-06 ▶ wip · PRECON-07 todo · ▶ depuis 2 j · session « Précons »

  ↻ modifié le 06/09 · 1 voie · 1 autre mouvement          détail  /suivi --annuler

ALERTES   2 alertes actives                (grand écran ; en deçà : « ▸ ⚠ 2 alertes actives », replié)
  prioritaire Gel des déploiements                                   sans voie : sans lien
  PRECON-06 touche le cache des précons, relancer la purge…          → lien vers V1-b
  ▸ 1 alerte sur du travail fait

VAGUES   4 vagues · 1 faite
  ███ ██░░░░░░ ░░░░ ░░░░   un segment cliquable par vague, largeur ∝ ses tickets
  V0 ✓  V1 ▶     V2 ⏸  V3 ⏸   étiquette d'une vague faite omise si trop étroite, jamais coupée
  ▸ tout déplier
  ▸ V0  ✓ quick wins · 3 tickets · finie il y a 2 j
  ◉ V1  parallèle complet — sans prérequis · 4 voies ∥, fichiers disjoints   ▶ en cours · 1/5
      ▬▬▬▬▬▬▬▬▬▬▬░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ jauge de 4 px
      V1-a  calibration deux passes                                    ✋ à toi
            → débloque V2
      V1-b  précons                                                 ▶ en cours
            PRECON-05 ✓ → PRECON-06 ▶ wip → PRECON-07 todo
            → débloque V3
      V1-c  nav                                                     ○ à lancer
            NAV-13 todo
            → débloque V3
            ▸ 1 fichier
      V1-d  tarifs                                                  ⊘ bloquée
            PRICE-15 todo
            aucune commande générée
      ⚠ PRECON-06 touche le cache des précons, relancer la purge après livraison
      ▸ 1 alerte sur du travail fait
  ⏸ V2  analytics — attend V1-a · 2 voies ∥, fichiers disjoints               ⏸ attend
      V2-a  analytics                                                  ⏸ attend
            ANALYTICS-13 todo → ANALYTICS-10 todo
      V2-b  seo                                                        ⏸ attend
            SEO-53 todo
  ⏸ V3  nav suite — attend V1-b, V1-c                                         ⏸ attend
      V3-a  nav suite                                                  ⏸ attend
            NAV-17 todo → NAV-18 todo → NAV-04 todo

⚠ GESTE HUMAIN   de tout le plan, au-delà des trois de « À toi »
  ✋ prévenir le support avant la bascule des prix

GESTES FAITS   1 geste · déclarés faits                                     ▸ replié
  ✓ fait  purger les données de recette

EN ATTENTE   nés depuis un point précédent, rattachés au sujet — pas encore placés
  NAV-30 (4f2a9c1) · PRICE-40 (e5d2a07) — signalé

À MATURER AVANT PLACEMENT   rattachés au sujet — pas encore dans une voie
  SEO-61 à maturer

HORS VAGUES
  GROWTH-15 todo · PRICE-16 à maturer

RÈGLES DU PLAN   1 règle · à consulter                                        ▸ replié
  ANALYTICS-12 : prémisse fausse (analyzeDeck est pip-agnostique)

○ à lancer · ▶ en cours · ✓ fait · ⏸ attend · ⊘ bloquée · ✋ à toi · ⚠ alerte     Aucun fichier suivi par git n'a été modifié.
```

La page répond d'abord à « que dois-je faire maintenant ? » (P1). L'**en-tête**
porte le fil d'Ariane vers l'index, le sujet et son mot d'état (« actif »,
« terminé », « terminé · reste hors vagues » — jamais « terminé » tant qu'une
entrée de `aMaturer` retient le plan ; « PROPOSITION — rien n'est figé »
sur un brouillon), la **ligne d'état** explicite — « à jour avec main `<sha>` ·
pull OK » (`--pull-ok`), « pull en échec · état local `<sha>` »
(`--pull-echoue`), « état du pull inconnu » sans l'un ni l'autre —, l'heure de
génération (date complète au survol, âge entre parenthèses), « régénère avant de
décider : `/suivi` » sur un plan actif rendu il y a plus d'une heure, un lien
`maquette : <titre>` par maquette du plan présente dans `main` (aucun sans la
clé) ; puis la ligne de **compteurs** par état, chacun lien vers sa section et
gris à 0, le grand compteur « N / M tickets livrés dans les vagues » (jamais de
pourcentage) avec le reste du sujet par statut, et « Depuis le dernier point »
résumé par transition, la phrase complète dépliable, suivi de « → devenu
lançable : … » quand le générateur le sait. Au-dessus de **Maintenant**, et
seulement là, le **bandeau d'anomalies**, rouge : pull en échec (avec la cause
quand `--pull-cause-fichier` l'a transmise, et le remède), plan sans états (pas
de `backlog.json`), chaque dérive avec les voies qu'elle bloque — il n'y a plus
de section « Dérives » en bas. **Maintenant** est toujours présent, trois
groupes dans cet ordre : **À toi** (les voies humaines débloquées avec ce
qu'elles débloquent et leurs étapes — une étape `/…` copiable —, les gestes
humains qui nomment une voie ouverte, puis jusqu'à trois gestes de tout le plan
en clair et « + N autres ↓ »), **À lancer** (les voies lançables seules, celles
qui débloquent une vague suivante d'abord, chacune avec sa commande et son
bouton Copier — leur seul domicile), **En cours** (une ligne par voie : ses
tickets, « ▶ depuis <durée> » quand la donnée existe, en ambre au-delà d'un
jour, puis sa session, marquée « session à vérifier » quand elle cite un ticket
étranger à la voie) ; un groupe vide dit pourquoi (« Rien à lancer : … », « Rien
en cours », « Rien à toi »). Sur un plan terminé, le bloc devient le bandeau
« ✓ Plan terminé · … », qui garde les trois gestes de tout le plan. Le
**bandeau de modification**, tant qu'un geste d'écriture est ouvert, tient en
une ligne neutre : le résumé compté, « détail » (les mouvements regroupés par
voie, repliés) et `/suivi --annuler`, sans bouton. Une copie affiche « Copié ✓ »
et laisse « copiée à HH:MM » sur la ligne atténuée jusqu'à la génération
suivante (stockage local du navigateur). L'**index des alertes** suit : en grand
écran, les alertes actives en clair puis « ▸ N alertes sur du travail fait »
replié ; en portable et demi, un index compact replié (« ⚠ N alertes actives ») ;
sur un plan terminé, tout replié ; chaque libellé est un lien vers la voie de
l'alerte, sans en répéter l'identifiant — sauf pour une alerte de nature
`alerte` **sans voie**, qui ne vit que là : libellé sans lien, et le compteur ⚠
mène à la première active qui a une voie. Parmi les actives, de l'index comme
d'une carte, une alerte de gravité `haute` passe d'abord, précédée de
« prioritaire » ; à gravité égale, l'ordre du plan ; l'historique ignore la
gravité. Au-delà de ~1500 px de large, ces blocs
forment une colonne de gauche, collante si elle tient dans l'écran, et le reste
la colonne de droite ; une seule colonne en deçà et sur un plan terminé.
**Vagues** s'ouvre sur la frise (absente sans états) : un segment cliquable par
vague, largeur proportionnelle à ses tickets, rempli à sa fraction, et dessous
l'identifiant et le symbole d'état de la vague, le même que sa pastille — ▶ en
cours, ○ à lancer, ✋ à toi, ⊘ bloquée (raison au survol), ⏸ attend (ses
prérequis directs non faits), ✓ faite ; une étiquette trop étroite est omise,
jamais coupée, et jamais celle d'une vague non faite ni de la dernière. Les
segments suivent dans la barre collante. Une note dit l'ordre d'exécution quand
un `apres` cite une vague de numéro supérieur. Puis la ligne de vie, dans l'ordre
du plan : une carte par vague non faite — la vague courante (la première non
faite) a son point plus gros, cerclé de la couleur de son état —, avec sa
pastille d'état et son compte, et une jauge de 4 px quand elle est ouverte ; une
vague faite tient en une ligne `<details>` (« V0 ✓ titre · 3 tickets », « finie
il y a … » quand la donnée existe), dépliable seule, sous « tout déplier / tout
replier » ; ses tickets restent dans la page, trouvables par Ctrl+F. Une ancre
vers une vague repliée (frise, compteur, index) l'ouvre ; ce qui est déplié
survit à la régénération (stockage local du navigateur). Les voies d'une vague
sont en grille : une colonne sous ~720 px de contenu, deux jusqu'à ~1100 px,
trois au-delà. Une carte de voie est compacte : identifiant, titre, libellé
d'état (lien vers sa ligne de Maintenant quand elle y figure), ses tickets en
pastilles colorées par statut — le titre du ticket en survol, et un lien
`vscode://file/<racine>/<fichier>` vers le fichier du ticket quand la page
connaît la racine du checkout et le `file` du ticket —, « → débloque Vn », la
raison d'une voie bloquée (avec un renvoi au bandeau quand c'est une dérive),
ses `fichiers` repliés ; ni commande ni session, qui vivent dans Maintenant ;
les étapes d'une voie faite, et les gestes non faits qui la nomment, repliés
dans sa carte. Une alerte de nature `alerte` à voies vit dans la carte de la
vague de sa première voie (ou de la vague bloquée que son texte nomme) : active,
en clair, accroche en gras ; historique — sa voie est faite, ou elle nomme un
ticket clos —, repliée derrière « ▸ N alertes sur du travail fait ». Le bas de
page suit un ordre fixe : **⚠ Geste humain** (les gestes à faire de tout le plan
au-delà des trois de « À toi »), **Gestes faits** (les gestes déclarés faits par
`--geste-fait`, libres ou rattachés à une voie, repliés, chacun marqué « ✓ fait »
— leur seul domicile : ils ne sont plus ni dans « À toi », ni dans une carte, ni
comptés par ✋), **En attente**, **À maturer avant placement** (une pastille par
entrée de `aMaturer`, avec son statut et son lien), **Hors vagues** (des puces, ou une liste dès
qu'une entrée dépasse ~30 caractères), **Règles du plan** (les alertes de nature
`regle`, explicite ou déduite d'une alerte sans voie, avec ou sans voies,
neutres, repliées), puis la légende en pied. Un texte qui nomme un ticket
clos — alerte, étape, geste, règle — est marqué « à revoir ». Une section vide
n'est pas rendue. La page ne porte que ce que l'outil dérive ou reçoit en
drapeau (P9) : ni durée ni cause inventée, ni annotation de jugement sur une
voie.

---

## Régimes — ce que le skill fait de chacun

| Régime | Comportement |
|---|---|
| `/suivi` **sans plan existant** pour ce dépôt | dis qu'aucun plan n'existe, propose `init`, n'en crée pas |
| **plusieurs plans** dans `.claude/suivi/` | liste-les et demande lequel, ne devine pas |
| **brouillon en attente** (`<slug>.draft.json` présent) | il ne naît plus que d'un geste interrompu (dépôt fait, promotion jamais jouée) : signale-le ; l'utilisateur choisit reprendre ou abandonner (Étape 1) — jamais promu ni écrasé en silence |
| dépôt hôte **sans `backlog.json`** | l'état des tickets est indisponible : l'outil rend le plan **sans les états** plutôt que d'inventer, et la ligne d'état le dit |
| **page précédente absente ou SHA mort** | il n'y a pas de dernier point : la ligne dit `premier point`, sans delta inventé — et un SHA mort est dit, pas tu |
| **ticket du plan absent de `main`** | signale la dérive, ne le retire pas du plan |
| **ticket nouveau rattachable au sujet** | signale-le avec son commit d'origine (liste en attente de la page), et place-le par un patch promu aussitôt, annulable par `/suivi --annuler` (Étape 3ter) ; un refus du ticket lui-même passe par `--ecarter` — l'annulation seule le remet en attente, et il serait replacé d'office au `/suivi` suivant |
| **candidat dont la spec n'a pas de § Portée rédigé** | rangé en `aMaturer`, sans alerte (cas 1 de l'Étape 3ter) : la page le montre sous « À maturer avant placement », et le plan n'est pas terminé tant qu'il y reste une entrée ni livrée, ni `wont`, ni `parked` ; redevient candidat une fois son § Portée rédigé |
| **candidat qui recoupe deux voies d'une même vague ou des vagues non ordonnées** | pas de patch : la disjonction est cassée — une ligne propose `--replan`, le ticket reste en attente (cas 5 de l'Étape 3ter) |
| **conversation non rattachable à une voie** | liste-la à part, avec la proposition de renommer la session |
| **plus de 3 voies lançables** | l'outil n'en laisse que 3 actives, dans l'ordre du plan : les autres sont « en attente d'une voie libre » (leur carte le dit, elles ne sont pas bloquées) et passent lançables à mesure que des places se libèrent. Rien à forcer : la limite vaut par plan |
| **voie arrêtée sur une escalade** | `--escalations-lues --escalade <ID>` à chaque rendu (Étape 3) : sa commande est inactive (« escalade ouverte sur <ID> — à arbitrer ») et elle libère sa place. Une voie `✔` n'est jamais arrêtée |
| **voie dont la disjonction est à refaire** | l'escalade s'est refermée : ligne `disjonction à refaire : <voie>`, commande inactive jusqu'à ton jugement (Étape 3) puis `--disjoint` ou `--recouvre`. Pas de `--replan` : le plan ne change pas |
| **voie en recouvrement** | `--recouvre <voie>=<concurrente>` posé : « attend <concurrentes> (recouvrement après re-maturation) » tant qu'une concurrente n'est pas `✔` ; une concurrente retirée du plan est oubliée ; un interblocage est refusé (cycle de recouvrements de deux voies ou plus, ou concurrente qui attend déjà la voie par l'ordre des vagues) |
| **`main` déjà à jour** | le `pull` est un no-op ; régénère le rendu quand même |
| **session non surveillée, ou titre posé par l'utilisateur** | le renommage de l'Étape 6 peut être refusé ou demander approbation : continue sans échouer |
| **session ouverte dans un worktree isolé** | même parcours que toute session : le contenu du brouillon passe par `<copie>`, hors du dépôt — rien à détecter |
| **`deposer` ou `promouvoir` refusé pour empreinte périmée** | ne force pas : `extraire` à nouveau, dis à l'utilisateur que le brouillon a changé ailleurs, rends la page, reprends l'amendement sur la copie fraîche |
| **`annuler` refusé : le geste est clos** | un `/suivi` simple a rendu la page depuis la promotion : le bandeau a disparu, l'annulation n'est plus offerte. Relaie le refus tel quel ; revenir en arrière est un `--replan` (Étape 3bis) |
| **`annuler` refusé : brouillon présent** | un geste interrompu a laissé `<slug>.draft.json` : l'Étape 1 le tranche d'abord (reprendre ou abandonner), puis l'annulation se rejoue |
| **`fermer` refusé : plan non terminé** | relaie le refus tel quel : rien à forcer, le plan reste en place et se pilote comme avant |
| **`fermer` refusé : cible déjà en `_termines/`** | ne pas écraser : dis quel fichier existe déjà, l'utilisateur tranche (un résidu d'une réouverture à la main — la page `<slug>.html` — se supprime sans danger) |
| **`fermer` refusé : brouillon présent** | l'Étape 1 tranche le brouillon d'abord (reprendre ou abandonner), puis la fermeture se rejoue |
| **pas de configuration de possibilités** (`.claude/suivi.md` ou sa section `## Possibilités` absents) | comportement inchangé : aucune question de rattachement à l'`init`, aucune ligne de verdict à la fermeture, et `/suivi --fermer` ne compte pas les plans de `_termines/` parmi ses candidats (Étape 1) |
| **configuration de possibilités invalide** (chemin absolu ou hors du dépôt, `## Filtre` mal formé) | `fermer` ferme quand même, avec un `avertissement : …` et aucun verdict ; à l'`init`, le refus de `possibilites` est relayé en une ligne et le plan reste sans rattachement. La configuration se corrige à part |
| **plan fermé avant la configuration** | `/suivi --fermer` sur ce plan, déjà en `_termines/`, reprend le verdict seul — rattachement à choisir, puis verdict (Étape 3quinquies) |
| **`verdict` refusé** | relaie le refus tel quel, la fermeture tient : fichier de la possibilité modifié ou non suivi (committe-le ou range-le, puis reprends par `/suivi --fermer`) ; fichier différent de sa version indexée alors que `git status` le dit propre — typiquement un working tree en CRLF sur un index en LF : `commit --only` en réécrirait toutes les lignes, l'outil nomme la commande qui le réaligne, l'utilisateur la lance ou non ; verdict déjà consigné ; possibilité introuvable, ou id porté par plusieurs fichiers ; commit en échec — le fichier est restauré, rien n'est écrit. Un hook qui retouche le fichier pendant le commit n'est pas un refus : le verdict est commité, et l'outil imprime un `avertissement : …` à relayer |
| **maquette introuvable, invalide ou hors de main au rendu** (fichier absent de `<chemin_main>`, dossier, forme, chemin absolu ou hors du dépôt, titre en double, fichier d'un worktree rangé sous `<chemin_main>`) | dérive signalée (`maquette introuvable : …`, `maquette invalide : …`, `maquette pas encore sur main : …`), jamais corrigée seule : le plan se rend, se promeut et se ferme quand même, sans le lien de cette maquette |
| **`--maquette` arrêté** (fichier absent, hors du dépôt, ou pas encore sur main — dans un worktree) | relaie l'arrêt de l'Étape 3sexies, point 1 — « `/send` d'abord » pour une maquette encore dans un worktree : aucun brouillon ouvert, rien d'écrit |
| **`--maquette` sur un geste ouvert** (après `init`, `--replan` ou une absorption, avant un `/suivi` simple) | il amende ce geste (Étape 3sexies) : la sortie relaie tous les mouvements du geste, et `/suivi --annuler` défait le tout — après un `init`, le plan entier |

---

## Règles strictes

- Le plan s'écrit : ses quatre gestes — `init`, `--replan`, l'absorption
  (Étape 3ter) et `--maquette` (Étape 3sexies) — promeuvent
  sans attendre ; sa version précédente est gardée (`<slug>.prev.json`) et
  l'annulation reste offerte (`/suivi --annuler`) jusqu'à la clôture du geste.
- Avant de lancer les voies d'une vague, mature ses tickets `maturing` en un seul
  `/mature`, puis amène la maturation sur `main` par la procédure de commit sous
  verrou de `commands/sdd-run-lot.md`, Étape 2 (SKILL-230) : consigne de méthode,
  sans mécanisme. En cours de vague, seule la re-maturation qui répond à une
  escalade reste permise, par la même procédure.
- Ne **jamais** stocker un statut de ticket dans le plan.
- Ne **jamais** lire l'état ailleurs que dans le checkout `main`.
- Ne **jamais** toucher un fichier suivi par git dans le dépôt hôte — sauf la
  ligne de verdict de l'Étape 3quinquies, écrite et commitée par l'outil
  (`render.mjs verdict`), un seul fichier, `commit --only`, jamais poussée.
- Ne **jamais** pousser (`git push`), ni committer quoi que ce soit — sauf la
  même ligne de verdict de l'Étape 3quinquies, écrite et commitée par l'outil
  (`render.mjs verdict`), un seul fichier, `commit --only`, jamais poussée.
