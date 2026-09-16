---
id: SKILL-39
title: Etat live non versionne de claude-config : trancher settings.json et scheduled-tasks/
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-08-21
---

# SKILL-39

## Symptôme

Ouvert pendant la revue de SKILL-33, sur constat direct de l'orchestrateur. C'est la
**troisième instance** du défaut que SKILL-33 décrit — des fichiers qui n'existent que
dans le working tree du checkout live `$HOME/.claude`, jamais commités — après le
bundle backlog (réglé par SKILL-33) et `specs/skill-20.md` (réglé par `e445755`).

État de `git -C "$HOME/.claude" status --porcelain` une fois SKILL-33 livré et poussé
(2026-08-21) :

```
 M settings.json
?? scheduled-tasks/
```

**`settings.json` — modifié, jamais commité.** Delta mesuré : `+45/-2`. Le fichier
commité s'arrête à `skipWorkflowUsageWarning` ; le fichier **actif** porte en plus
`agentPushNotifEnabled` et un bloc `autoMode` complet (`environment`, `allow`,
`soft_deny`), posé par le harnais.

**`scheduled-tasks/` — ni suivi, ni ignoré.** Trois répertoires
(`checkpoint-createurs-15juil`, `fetch-creator-relance-jun28`,
`relance-youtube-createurs-12juil`), d'où un `??` permanent dans le `status` de tout
checkout live. Le `.gitignore` ne le mentionne pas : ce n'est pas une exclusion
décidée, c'est une absence de décision.

**Le symptôme qui coûte** : c'est `settings.json` qui a bloqué le fast-forward de
SKILL-33. `git merge --ff-only` refuse dès qu'un chemin qu'il fait bouger est modifié
dans le working tree ; tant que ce fichier reste dans cet état, tout ticket futur qui
y toucherait rejouera le même blocage. SKILL-33 n'a été débloqué que parce que ses
deux fichiers à lui étaient octet pour octet identiques au commit entrant — ce qui a
été **prouvé** (comparaison de blobs) avant d'agir. `settings.json`, lui, ne l'est
pas : le débloquer par un `checkout` détruirait pour de bon la config active.

## Cause racine

`~/.claude` est à la fois **un dépôt git** et **la configuration que le harnais
charge en direct**. Tout ce que le harnais y écrit de sa propre initiative atterrit
donc dans un working tree, sans que personne ait décidé si c'est de la donnée
versionnée ou de l'état de poste. Rien ne force cette décision : un fichier ni
commité ni gitignoré ne produit aucune erreur, seulement un `status` sale permanent —
jusqu'au jour où un fast-forward le rencontre.

Le dépôt a d'ailleurs déjà tranché le cas voisin sans trancher celui-ci :
`.gitignore:2` ignore `settings.local.json`, pas `settings.json`.

**La question est unique, d'où un seul ticket pour les deux entrées** :
*qu'est-ce qui, de l'état live de `~/.claude`, est de la donnée versionnée, et
qu'est-ce qui est de l'état de poste ?* Y répondre, c'est choisir pour chacune entre
**commiter** et **gitignorer** — le statu quo (« ni l'un ni l'autre ») étant la seule
réponse qui garantit que le blocage se reproduira.

## Correction attendue

**Arbitrage rendu par l'utilisateur le 2026-08-21 : gitignorer les deux.** La
décision porte sur le **producteur**, pas sur le contenu. Ces deux entrées sont
écrites par le harnais de sa propre initiative — `settings.json` l'a déjà été depuis
son dernier commit, et le sera encore au prochain réglage touché. Les commiter ne
supprimerait pas la saleté : ça la convertirait en flux permanent de commits de
bruit, et surtout ça **réarmerait le blocage de fast-forward** à chaque réécriture.

Le contenu confirme la nature : le `settings.json` **commité** ne contient que
`extraKnownMarketplaces` (un enregistrement de marketplace) et
`skipWorkflowUsageWarning` (un « ne me repose plus la question »). Aucune ligne n'y a
jamais été rédigée à la main — ni hooks, ni permissions, ni la moindre décision de
configuration. C'est de l'état de poste de bout en bout.

Deux lignes de `.gitignore`, à ranger avec `settings.local.json` (ligne 2), qui pose
déjà le précédent — et avec le commentaire justificatif que ce dépôt exige de ses
entrées de config :

```
settings.json
scheduled-tasks/
```

Second argument, indépendant et convergent : le bloc `autoMode.environment` est un
**inventaire de posture** du projet `whereismycard` — noms de secrets
(`DATABASE_URL`, `CLERK_SECRET_KEY`, `E2E_TEST_EMAIL` / `E2E_TEST_PASSWORD`), base
Neon de production, domaine de prod, emplacements de données sensibles. Aucune
**valeur** de secret, mais une carte d'attaque, dans un dépôt dont l'objet est la
config **portable** du harnais. `claude-config` étant privé (vérifié :
`gh repo view giboulz/claude-config --json isPrivate` → `true`), le versionner
n'aurait pas été une fuite publique — ça n'en fait pas pour autant sa place.

Ce qu'on accepte de perdre : un clone frais n'aura pas de `settings.json`. Vu son
contenu, la perte est nulle. Si une base portable devient souhaitable un jour, ce
sera un `settings.example.json` — un artefact délibéré, pas ce fichier-ci.

### ⚠️ Piège central : les deux entrées n'appellent PAS le même geste

C'est le point sur lequel ce ticket peut détruire quelque chose, et il doit être
tranché avant d'écrire une ligne.

- **`scheduled-tasks/` est NON SUIVI** → une ligne de `.gitignore` suffit, effet
  immédiat, aucun risque.
- **`settings.json` est SUIVI** → une ligne de `.gitignore` n'a **aucun effet** sur
  un fichier déjà suivi. Il faut le dé-suivre : `git rm --cached settings.json`, qui
  laisse le fichier sur le disque et met la suppression dans l'index.

Et c'est là que ça devient dangereux. Le commit qui en résulte **retire
`settings.json` de l'arbre git**. Quand `/send` fast-forwarde ce commit dans le
checkout **live** `$HOME/.claude`, git applique cette suppression au working tree :

- si le fichier live est **propre**, git le **supprime du disque** — la
  configuration active de l'utilisateur, effacée ;
- s'il est **modifié** (son état actuel), git **refuse** le fast-forward, comme il
  l'a fait sur SKILL-33.

⛔ Ne jamais traiter ce refus comme le filet de sécurité : il ne tient que tant que
le fichier est sale. La spec doit choisir explicitement son geste — par exemple
dé-suivre depuis le checkout live lui-même (où `git rm --cached` préserve le fichier
par construction), ou sauvegarder / restaurer autour du fast-forward. Le choix se
fait ici, à la maturation, pas en pleine intégration.

Rappel du régime en vigueur : sur ce checkout, le `stash` et le `clean` sont
interdits, et un fast-forward bloqué s'arrête et se demande — il ne se débloque pas
à l'initiative de l'agent.

## Le geste, tranché à la maturation

Le § « Piège central » posait la question ; voici la réponse, et elle est **la
seule sûre** : les deux entrées ne se livrent pas au même endroit.

**Fait mesuré le 2026-08-21**, qui débloque le choix :

```
$ git -C ~/.claude rm --dry-run --cached settings.json
rm 'settings.json'
exit=0
```

`git rm --cached` **passe sur un fichier modifié** — sa garde compare l'index à
`HEAD` (identiques ici, rien n'est stagé), pas le disque à l'index. Et le fichier
reste sur le disque **par construction**, puisqu'on opère dans le working tree qui
doit le conserver.

### Deux commits, deux domiciles

| | Où | Quoi | Pourquoi là |
|---|---|---|---|
| **A** | worktree du ticket, cycle SDD normal | `.gitignore` +2 lignes commentées | `.gitignore` n'est pas sale dans le checkout live → son fast-forward passe sans histoire. Effet **immédiat** sur `scheduled-tasks/` (non suivi) : le `??` disparaît. Effet **nul** sur `settings.json`, qui est suivi — c'est attendu, pas un échec. |
| **B** | checkout **live** `$HOME/.claude`, par l'**orchestrateur**, **après** le `/send` de A | `git rm --cached settings.json`, `git commit --only settings.json`, puis `git push origin HEAD:main` | Il n'y a **pas de fast-forward** à traverser : la suppression naît dans le working tree où le fichier doit survivre, donc rien ne peut l'effacer. |

### Pourquoi B ne peut PAS être fait dans le worktree

C'est le cœur du ticket, et c'est mécanique, pas prudentiel. Si l'implémenteur
commite `git rm --cached settings.json` sur sa branche, le commit porte une
**suppression** de ce chemin. Au `/send`, `git merge --ff-only` doit l'appliquer au
checkout live — où le fichier est **modifié**. Git refuse : le ticket ne peut pas
s'intégrer. Ce n'est pas un risque, c'est une **certitude**, lisible d'avance dans
le `status` du § Symptôme.

Et si, un jour, le fichier live se trouvait **propre** au moment du fast-forward,
git ne refuserait plus : il **supprimerait du disque** la configuration active. Le
refus n'est donc pas un filet de sécurité — c'est l'un de deux mauvais résultats.

⛔ **Consigne à l'implémenteur** : il ne touche **jamais** à `settings.json`, ni par
`git rm`, ni autrement. Son diff est `.gitignore`, et rien d'autre. Un implémenteur
qui « finit le travail » en dé-suivant le fichier rend son propre ticket
non-intégrable.

### Ordre imposé : A avant B

`.gitignore` doit porter `settings.json` **avant** que B ne le dé-suive — sinon le
fichier réapparaît en `??` entre les deux gestes. L'ordre inverse n'a aucun
avantage.

## Portée

| Fichier | Dépôt | Commit | Geste |
|---|---|---|---|
| `.gitignore` | claude-config | **A** (worktree) | +2 lignes, avec leur commentaire justificatif |
| `settings.json` | claude-config | **B** (live, orchestrateur) | dé-suivi de l'index ; **le fichier reste sur le disque, inchangé** |

Contenu de A, rangé avec `settings.local.json` (ligne 2), qui pose déjà le
précédent, et commenté comme ce dépôt l'exige de ses entrées de config :

```
# SKILL-39 : état de poste écrit par le harnais lui-même, jamais rédigé à la
# main — le versionner convertirait la saleté du working tree en flux de commits
# de bruit, et réarmerait à chaque réécriture le blocage de fast-forward vécu sur
# SKILL-33. `settings.json` était SUIVI : `.gitignore` seul n'a aucun effet sur
# lui, son dé-suivi est un geste séparé, fait sur le checkout live (cf. spec).
settings.json
scheduled-tasks/
```

**Rien d'autre.** Pas de `settings.example.json` (§ Correction attendue : ce serait
un artefact délibéré, donc un autre ticket), pas de `commands/`, pas de test.

**Commit A scopé, obligatoire** — `--only .gitignore`. **Commit B scopé,
obligatoire** — `--only settings.json`. Ni `stash` ni `clean` sur le checkout live,
et un fast-forward bloqué s'arrête et se demande.

## Tests

**Aucun test unitaire n'est ajouté par ce ticket, et c'est délibéré.**

Le livrable de A est **deux lignes de `.gitignore`**. Ce dépôt n'a aucun précédent
de test sur `git check-attr` ou `git check-ignore` : les entrées de `.gitattributes`
posées par SKILL-14, SKILL-22, SKILL-23, SKILL-25 et SKILL-33 le sont toutes avec un
commentaire justificatif et laissées non-gardées. Inventer ici un test isolé serait
une divergence de convention sans demandeur (raisonnement repris de
`specs/skill-33.md` § Tests).

Le livrable de B est un **état d'index du checkout live**, que par définition aucun
test de la branche ne peut observer.

### Le verrou anti-récidive existe, et il n'est pas ici

Un test « `settings.json` n'est pas suivi » (`git ls-files -- settings.json` rend
vide) serait fondé, et il verrouillerait exactement ce que ce ticket établit. Mais
il serait **rouge à sa naissance** s'il était livré dans A : dans le worktree de
l'implémenteur, le fichier est encore suivi, et il ne cesse de l'être qu'au commit
B, qui vit ailleurs.

C'est la même relation qu'entre SKILL-33 et SKILL-35 : le ticket qui pose l'état,
puis le ticket qui le garde, dans cet ordre et pas l'autre. À ouvrir après SKILL-39
si l'utilisateur le veut — ce n'est pas décidé ici.

Reste donc une seule exigence côté tests : **la suite existante ne bouge pas.**

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence
(`<home>/claude-config-wt/<nom>`) et gitignore `node_modules/` : `npm install` y est
un préalable **explicite** à `npm test`, pas un no-op comme sur un worktree imbriqué.

## Vérification

Dans l'ordre. Les points 1 à 3 portent sur A, les points 4 à 7 sur B.

1. **Le commit A est scopé** : `git show --stat HEAD` sur la branche ne liste que
   `.gitignore`. ⚠️ Si `settings.json` y apparaît, **ne pas intégrer** : l'Étape 6.7
   s'arrête là.

2. **`scheduled-tasks/` a disparu du `status`**, immédiatement après le
   fast-forward de A :

   ```bash
   git -C ~/.claude status --porcelain
   ```

   attendu : plus de `?? scheduled-tasks/`. `settings.json` reste ` M` — c'est
   **normal** à ce stade, `.gitignore` n'agit pas sur un fichier suivi.

3. **Le fast-forward de A n'a pas été bloqué.** S'il l'a été, c'est que le commit
   portait autre chose que `.gitignore` : revenir au point 1.

4. **Dé-suivi, sur le checkout live, par l'orchestrateur** :

   ```bash
   git -C ~/.claude rm --cached settings.json
   git -C ~/.claude commit --only settings.json -m "chore(SKILL-39): desuivre settings.json (etat de poste)"
   git -C ~/.claude push origin HEAD:main
   ```

5. **Le fichier est toujours là, et c'est bien la version vivante** — le contrôle
   qui compte :

   ```bash
   node -e "const p=require('os').homedir()+'/.claude/settings.json';const j=JSON.parse(require('fs').readFileSync(p,'utf8'));console.log('JSON valide · autoMode:', 'autoMode' in j)"
   ```

   attendu : `JSON valide · autoMode: true` — c'est-à-dire l'état live du § Symptôme,
   pas la version qui était commitée (laquelle s'arrêtait à
   `skipWorkflowUsageWarning`).

6. **Il n'est plus suivi, et il est bien ignoré** :

   ```bash
   git -C ~/.claude ls-files -- settings.json      # attendu : VIDE
   git -C ~/.claude check-ignore -v settings.json  # attendu : la ligne de .gitignore
   ```

7. **Le `status` du checkout live est enfin propre** :

   ```bash
   git -C ~/.claude status --porcelain
   ```

   attendu : **vide**. C'est le résultat du ticket : la troisième instance du défaut
   « ni commité ni gitignoré » est éteinte, et plus aucun fast-forward futur ne
   butera sur ces deux entrées.

---

## Escalade E1 — la séquence du geste B, telle qu'écrite, fait l'inverse de ce qu'elle annonce
→ Traitée par SKILL-66 (2026-08-24).

Remontée par la gate de revue de ce ticket (dosage `light`, 1 relecteur), classée
**E1** par l'implémenteur : le finding conteste le **quoi** — une prescription qui
vit dans cette spec, hors du périmètre de son commit (son diff est `.gitignore`, et
le geste B est explicitement réservé à l'orchestrateur).

### Le défaut

`git commit` avec un **pathspec** — donc `--only settings.json` — n'enregistre pas
l'index : il enregistre le **contenu du working tree** des chemins nommés. La
suppression stagée par `git rm --cached settings.json` est donc **annulée** par le
commit censé la porter.

Conséquence de la séquence de la § Vérification 4 exécutée telle qu'écrite :

1. le commit B **modifie** `settings.json` au lieu de le retirer de l'arbre ;
2. le `git push origin HEAD:main` du même bloc envoie sur `origin` le bloc
   `autoMode.environment` — l'inventaire de posture de `whereismycard` que la
   § Correction attendue veut précisément tenir hors du dépôt ;
3. la § Vérification 7 passe **faussement** : après ce commit, working tree ≡ index
   ≡ `HEAD` et `scheduled-tasks/` est ignoré par A, donc `git status --porcelain`
   rend vide — l'état annoncé comme « le résultat du ticket », alors que
   `settings.json` est toujours suivi et le blocage de fast-forward intact.

### Confirmation expérimentale (orchestrateur, 2026-08-21)

Sur un dépôt jetable reproduisant l'état live (`settings.json` suivi **et**
modifié, `.gitignore` le portant déjà) :

| Séquence | `git ls-files -- settings.json` | Blob commité |
|---|---|---|
| `git rm --cached` puis `git commit --only settings.json` | `settings.json` — **toujours suivi** | contenu live, `autoMode` compris |
| `git rm --cached` puis `git commit` (sans pathspec) | **vide** — dé-suivi | `1 file changed, 1 deletion(-)` |

La seconde forme conserve le fichier sur le disque et **n'embarque pas** les
modifications non stagées d'un voisin (un `other.txt` en ` M` est resté ` M`).

### Ce qui reste à arbitrer

Le remplacement `--only settings.json` → commit d'index nu **abandonne le `--only`**,
c'est-à-dire le garde-fou que le régime du checkout live impose partout ailleurs. Sa
contrepartie proposée est un **constat vérifié** au lieu d'un drapeau : exiger que
`git diff --cached --name-status` rende exactement `D  settings.json` — une seule
ligne — immédiatement avant de commiter. Plus fort qu'un drapeau dont la sémantique
est ici fausse, mais c'est un changement de doctrine sur un checkout live : il
revient à l'utilisateur, pas à l'agent qui l'a découvert.

**Le geste B n'a donc pas été exécuté.** Le commit A est livré ; le checkout live
reste avec ` M settings.json` — état explicitement prévu par la § Vérification 2 à
ce stade.
