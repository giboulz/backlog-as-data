---
id: SKILL-36
title: Skill backlog : prescrire MSYS_NO_PATHCONV quand un titre commence par une barre
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-08-21
---

# SKILL-36

## Problème

**Le dépôt porte la preuve du défaut dans son propre backlog, et elle est
irréparable.** `specs/skill-20.md` déclare aujourd'hui :

```yaml
title: C:/Program Files/Git/reflect mode global + scan cross-projet (v2, différé)
```

Le titre voulu était « `/reflect` mode global + scan cross-projet (v2, différé) ».
Sous Git Bash / MSYS2 (la convention Windows de ce poste), un argument qui commence
par `/` est traité comme un **chemin POSIX** et converti en chemin Windows avant
d'atteindre le programme : `/reflect` est devenu
`C:/Program Files/Git/reflect`. Aucune erreur, aucun code non-zéro — le CLI a reçu
un titre parfaitement valide, simplement pas celui qu'on lui donnait.

Ce titre est visible aujourd'hui dans `specs/backlog.md` et dans `backlog.json`.

### Pourquoi ça mérite un ticket plutôt qu'une correction

Parce que **la correction n'existe pas**. L'outil de backlog n'expose aucun verbe
pour changer un titre — `set <ID> status=…` seulement. Le manque est ouvert dans
l'autre dépôt sous **BLG-05** (`backlog-cli`, `should`, non livré). Un titre
corrompu par MSYS est donc **définitif** tant que BLG-05 n'est pas livré : ni le
skill ni l'outil ne peuvent le corriger. Le frontmatter du `.md` *est* pourtant la
source de vérité, donc une retouche à la main **fonctionnerait** techniquement —
elle est interdite par la convention du dépôt (« muter exclusivement par l'outil »),
et c'est précisément ce genre de cas d'exception qui use une convention. Raison de
plus pour ne pas produire de nouveaux titres corrompus.

Un défaut silencieux **et** irréversible est exactement le profil qui justifie une
consigne écrite plutôt qu'une vigilance.

### Ce qui existe déjà, et ce qui manque

Le dépôt documente **déjà** le piège voisin — une valeur qui commence par un
**tiret** —, dans le `help` de l'outil et dans le `CLAUDE.md` global :

> Une valeur qui commence par un flag de la commande s'écrit `--flag=valeur`,
> quotée si elle contient des espaces : `new X --title="--review requis"`.

Le piège de la **barre** est de la même famille et n'est écrit **nulle part** :
ni dans `commands/backlog.md`, ni dans le `CLAUDE.md` global, ni dans le `help`.
Et il est plus vicieux que celui du tiret : le tiret produit une **erreur** (« flag
inconnu »), la barre produit un **succès silencieux**.

Deuxième absence, découverte en écrivant cette spec : la table de l'Étape 1 de
`commands/backlog.md:47` documente `new <ID> [--epic <e>] [--priority <…>]` — elle
**omet `--title`**, alors que le `help` de l'outil le porte et que c'est le drapeau
sur lequel le défaut s'est produit. La consigne n'a donc même pas de drapeau
documenté auquel s'accrocher.

## Décision

**Une consigne dans `commands/backlog.md`, et un test qui la garde.**

### 1. La règle, dans « Règles importantes » de l'Étape 1

Formulée sur la **cause** (MSYS convertit tout argument commençant par `/`), pas sur
le seul cas vécu (`--title`), parce que le même piège vaut pour n'importe quelle
valeur — un titre, un id d'épic, un jour un chemin :

```
- **Valeur qui commence par `/` — préfixer `MSYS_NO_PATHCONV=1`.** Sous Git Bash /
  MSYS2 (Windows), un argument commençant par une barre est converti en chemin
  Windows AVANT d'atteindre le CLI : `--title "/reflect mode global"` arrive comme
  `C:/Program Files/Git/reflect mode global`. Succès silencieux, exit 0, titre
  faux — et **irréparable**, l'outil n'ayant pas de verbe pour corriger un titre
  (BLG-05, non livré). Écrire :
  `MSYS_NO_PATHCONV=1 node "$TOOL" new SKILL-NN --title "/reflect mode global"`.
  Même famille que la règle du tiret (`--flag=valeur`), mais celle-ci ne produit
  aucune erreur : c'est pourquoi elle s'écrit.
```

### 2. `--title` entre dans la table de l'Étape 1

`new <ID> [--title <t>] [--epic <e>] [--priority <…>]` — repris tel que le `help`
de l'outil le publie. Sans ce drapeau dans la table, la règle ci-dessus flotte.

C'est une **correction d'omission**, pas une extension de portée : la table prétend
mapper l'intention vers le CLI, et il lui manquait un drapeau que l'outil accepte.

### 3. Un test de forme, parce que la violation est irréversible

Le dépôt ne garde pas, en général, la prose de `commands/backlog.md` — seules ses
**énumérations** le sont (F4, L1). L'exception se justifie ici par la nature du
défaut : un titre corrompu ne se répare pas. Une consigne qu'on peut perdre au
prochain remaniement de ce fichier, sur un défaut irréversible, n'est pas une
garantie.

Famille **O1**, fichier neuf `__tests__/backlog-skill-msys-coherence.test.js` — **pas**
`commands-shape-coherence.test.js`, propriété de SKILL-03/04 (amendé SKILL-27), pour
lequel aucune autorisation écrite n'est donnée ici.

## Portée

| Fichier | Nature | Geste |
|---|---|---|
| `commands/backlog.md` | source | +1 puce dans « Règles importantes » · `--title` ajouté à la ligne `new` de la table |
| `__tests__/backlog-skill-msys-coherence.test.js` | test neuf | créé (famille **O1**) |

Famille **O1** — première lettre libre (occupées : `D2`, `F0`–`F4`, `G1`, `H1`,
`I1`, `J1`, `K1`, `L1`, `M1`, `N1`, `R1`, `S1`–`S4`).

`commands/backlog.md` **n'est sous aucun plafond de taille** : `S2` ne couvre que
`commands/sdd-run-ticket.md`, `S3` que `prompts/`. La prose ajoutée ne coûte donc
aucun rehaussement de constante.

**Commit scopé, obligatoire** — `--only` sur les deux chemins nommés. `$HOME/.claude`
est un checkout vivant qui porte en permanence `settings.json` et
`scheduled-tasks/` (SKILL-39) ; ni `stash` ni `clean`.

⚠️ **Collision connue avec SKILL-40** : les deux tickets éditent
`commands/backlog.md` — SKILL-40 sur la ligne 49 (`--model`), celui-ci sur la ligne
`new` et sur la liste des règles. Ils se lancent **par vagues successives**, l'un
après le merge de l'autre, jamais en parallèle.

## Hors-scope

- **Réparer le titre de `specs/skill-20.md`.** Impossible avec l'outillage actuel
  (BLG-05, autre dépôt, non livré) et interdit à la main. Le titre corrompu reste,
  comme **pièce à conviction** : cette spec le cite, il ne se cache pas.
- **BLG-05 lui-même** (verbe `set <ID> title=…`). Autre dépôt, autre ticket. Ce
  ticket-ci empêche de **créer** de nouveaux titres corrompus ; il ne prétend pas
  réparer les anciens.
- **Le `help` du CLI et le `CLAUDE.md` global.** Le `help` est généré depuis
  `backlog-cli` (hors dépôt) ; le `CLAUDE.md` global porte déjà la règle du tiret et
  pourrait porter celle de la barre, mais c'est une décision d'utilisateur sur son
  propre fichier de consignes, pas un livrable d'ici.
- **Un garde-fou côté outil** (rejeter un titre ressemblant à un chemin Windows).
  Ce serait `backlog-cli`, et c'est douteux : un titre peut légitimement contenir un
  chemin. La bonne couche est la consigne d'appel.
- **`commands/sdd-run-ticket.md`.** Non concerné.

## Tests

Fichier unique : `__tests__/backlog-skill-msys-coherence.test.js`, famille **O1**.

**Préambule commun** — lecture normalisée (CRLF → LF) de `commands/backlog.md`.
Aucune découpe de section n'est nécessaire : les assertions portent sur le fichier
entier, dont c'est le seul propos.

### O1.1 — la règle MSYS est présente et nomme sa variable

- **Assertion** : le fichier contient `MSYS_NO_PATHCONV=1`.
- **Mutation-témoin** : retirer la puce → rouge.

### O1.2 — la règle nomme le symptôme, pas seulement la variable

- **Assertion** : la puce mentionne à la fois `MSYS_NO_PATHCONV` et le fait que la
  conversion vise une valeur commençant par une barre (motif portant `/` et
  `--title`, dans la même puce).
- **Mutation-témoin** : réduire la puce à « préfixer `MSYS_NO_PATHCONV=1` » sans
  dire quand ni pourquoi → rouge. Une consigne sans son déclencheur ne se déclenche
  pas.
- **Message d'échec** : il doit citer `specs/skill-20.md` comme cas vécu et rappeler
  qu'un titre corrompu est irréparable (BLG-05 non livré) — c'est le « pourquoi »
  que le lecteur qui vient de faire rougir ce test doit lire.

### O1.3 — `--title` figure dans la ligne `new` de la table

- **Assertion** : la ligne `new <ID>` de la table de l'Étape 1 porte `--title`.
- **Mutation-témoin** : retirer `[--title <t>]` de la table → rouge.

### Ce que ce fichier NE teste pas

- **Le comportement de MSYS lui-même.** C'est une propriété de l'environnement
  Windows/Git Bash, pas un invariant de ce dépôt : un test qui l'épinglerait serait
  rouge sur une autre machine sans qu'un seul fichier d'ici ait bougé. La preuve est
  documentaire (le titre de `specs/skill-20.md`), pas exécutable.
- **Le `help` du CLI.** Généré ailleurs (cf. § Hors-scope).

Chaque `it` porte en commentaire la mutation qui doit le faire échouer — D3
(SKILL-03), réaffirmé SKILL-04. Le rapport final liste les mutations **réellement
appliquées**, le rouge constaté et le retour au vert.

## Vérification

1. **Rouge d'abord (étape 2 du SDD).** Les trois `it` sont écrits **avant** la
   modification de `commands/backlog.md`, et sont **rouges** contre le fichier
   actuel — qui ne porte ni la règle ni `--title`. Contrairement à SKILL-34, le
   rouge initial est ici naturel : il n'y a pas de mutation à fabriquer pour
   l'obtenir.

2. **La règle est là où on la cherche** : dans la liste « Règles importantes » de
   l'Étape 1, pas en note de bas de fichier.

   ```bash
   grep -n "MSYS_NO_PATHCONV" commands/backlog.md
   ```

   attendu : une occurrence, entre la ligne `## Étape 1` et la ligne `## Étape 2`.

3. **La table documente `--title`** :

   ```bash
   grep -n 'new <ID>' commands/backlog.md
   ```

   attendu : la ligne porte `--title`, `--epic` et `--priority`.

4. **Les trois mutations-témoins** sont appliquées réellement, le rouge constaté,
   puis révoquées (`git checkout -- commands/backlog.md`) — dans le worktree du
   ticket, jamais dans le checkout principal.

5. **La suite entière ne bouge pas** :

   ```bash
   npm test
   ```

   ⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence
   (`<home>/claude-config-wt/<nom>`) et gitignore `node_modules/` : `npm install` y
   est un préalable **explicite** à `npm test`.

   ⚠️ **F4 et L1 lisent `commands/backlog.md`.** Elles n'y regardent que les
   énumérations `--model` / `--effort` / `--review`, que ce ticket ne touche pas —
   mais leur vert est la preuve que l'édition n'a pas dérapé sur la ligne voisine.

6. **Le commit est scopé** : `git show --stat HEAD` ne liste que
   `commands/backlog.md` et `__tests__/backlog-skill-msys-coherence.test.js`.

---

## Écart de portée — `__tests__/helpers/prompt-blocks.js`

Constaté par l'orchestrateur à la clôture de la gate (dosage `light`, 1 relecteur).
**Aucune escalade E1/E3 sur ce ticket** : les trois findings ont été corrigés.

La § Portée de cette spec nomme **deux** fichiers : `commands/backlog.md` et
`__tests__/backlog-skill-msys-coherence.test.js`. Le commit de correction en touche un
**troisième**, `__tests__/helpers/prompt-blocks.js` — **4 lignes de commentaire
d'en-tête**, aucune ligne de code.

Origine : le troisième finding de la revue. L'en-tête de ce helper partagé
**énumère ses importateurs**, et SKILL-34 avait lui-même amendé cette liste en
devenant le troisième — ce qui en fait une énumération tenue à jour, pas une note
d'ambiance. `backlog-skill-msys-coherence.test.js` importe `readNormalized` : ne pas l'ajouter
laissait l'en-tête faux dès ce commit.

Ce que l'écart coûte, et pourquoi il n'a pas été refusé : le fichier n'est sous
aucune autorisation écrite (contrairement au cas de SKILL-40 sur F4), mais la
modification est **strictement documentaire**, elle est **imposée par une convention
que le fichier s'applique à lui-même**, et la refuser aurait produit un en-tête
mensongère livrée par ce ticket même. Le refuser aurait donc échangé un écart de
portée de 4 lignes contre un défaut de justesse.

Consigné ici plutôt que corrigé, par la même conduite que
`docs(SKILL-34): … ecart de portee`.
