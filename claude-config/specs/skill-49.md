---
id: SKILL-49
title: Sequelles de SKILL-44 : prose du mode, contrat determineMode, commande de remede
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-22
---

# SKILL-49

## Problème

SKILL-44 a changé le critère qui tranche `same-repo` / `cross-repo`. Sa gate de revue
(`deep`, 3 relecteurs) a remonté **trois défauts nés de ce changement**, tous classés
**E1** — chacun exigeait d'éditer un fichier que sa § Portée excluait, ou de revenir
sur une de ses décisions. Les trois sont écrits dans `specs/skill-44.md` § Escalade E1.

⚠️ **Aucun n'est de la dette préexistante** : avant SKILL-44, ces trois textes étaient
**vrais**. C'est le correctif qui les a périmés. Et ⚠️ **vérifié avant rédaction : les
trois sont toujours vivants sur `main`**, aux lignes indiquées — les réécritures de
SKILL-26, 28 et 31 portaient plus bas dans le fichier.

### 1. La prose du skill décrit l'ancien critère (E1.a)

`commands/sdd-run-ticket.md`, trois énoncés qui survivent à leur prémisse :

- **l.153** — Étape 1.1 : « Ticket trouvé dans `$HOME/.claude` → `mode` vaut
  `cross-repo` ». L'outil ne le rend plus dans un cas atteignable : session dans un
  worktree de `claude-config`, ticket sur son main → désormais `same-repo`.
- **l.166** — Étape 1.2 : le mode est tranché par « comparaison **des racines** ».
- **l.180** — Étape 1.2 : « en mode “même repo”, `<racine_cible>` est la racine de la
  session, donc le `-C` est un no-op ».

⚠️ **Le troisième est le plus dangereux**, et c'est lui qui justifie la priorité de ce
ticket : SKILL-44 fait précisément naître des `same-repo` où
`targetRoot ≠ sessionRoot`. Un orchestrateur qui applique la licence « c'est un no-op »
à l'Étape 3 teste `test -f "<worktree-session>/<spec_path>"` → absent → **arrêt sur
faux négatif**. Appliquée à `absoluteSpecPath` (Étape 6), elle enverrait l'implémenteur
lire **la spec périmée de son propre arbre** — le piège que `prompts/impl-same.md`
décrit mot pour mot.

**Ce que la § Portée de SKILL-44 avait présumé, et qui était faux** : « le skill lit
déjà le champ `mode` du JSON et se comporte correctement dans les deux cas — c'est la
**valeur** qui était fausse, pas son traitement ». Le traitement est décrit par une
prose qui, elle, encode l'ancien critère.

### 2. Le contrat de `determineMode` est faux (E1.b)

- **Où** : `specs/skill-13.md`:118-121, propriété de **SKILL-13 / SKILL-14**.
- Sa D3 définit `determineMode` sur des chemins normalisés, cas « **(b) différentes →
  cross-repo** » — exactement ce que SKILL-44 invalide.
- Ce n'est pas de la prose d'ambiance : la § Portée de SKILL-44 désigne SKILL-13/14
  comme **propriétaire** du fichier modifié, donc comme contrat de référence pour
  quiconque y touchera. Un futur implémenteur y lira le cas (b), constatera que le code
  rend `same-repo` sur des racines différentes, et « rétablira » la comparaison de
  chemins : **littéralement la mutation-témoin du premier test de SKILL-44,
  réintroduite de bonne foi**.
- La convention du dépôt pour ce cas existe et n'a pas été appliquée :
  `specs/skill-03.md`:50 pose la forme « ⚠️ **Ce ticket amende [[SKILL-01]]** ».

### 3. La commande de remède du message d'erreur échoue (E1.c)

- **Où** : `tools/sdd/preflight.mjs`, branche « ticket introuvable » (~l.405) —
  **dictée mot pour mot par la § Décision 2 de SKILL-44**.
- Le message suggère `git -C "<sessionRoot>" merge main --ff-only`.

**Mesuré au banc d'essai, le 2026-08-22**, dépôt jetable reproduisant le cas courant
(worktree de session portant un `chore(backlog): new XX-01`, `main` ayant avancé) :

| Commande | Résultat |
|---|---|
| `merge main --ff-only` *(prescrite aujourd'hui)* | **exit 128** — `fatal: Not possible to fast-forward, aborting.` |
| `rebase main` | exit 0 — commit local conservé et rejoué au-dessus, ticket de `main` visible |
| `merge main` | exit 0 — commit local conservé, ticket visible, **plus un commit de merge** |

L'opérateur reçoit donc une erreur fatale, n'a plus d'issue proposée, et retombe sur
`--repo` : la branche que SKILL-44 voulait dépeupler.

## Décision

**Un seul ticket pour les trois** : ils viennent du même changement de critère, et deux
d'entre eux se lisent l'un l'autre (la prose du skill et le contrat de SKILL-13 doivent
dire la même chose).

### 1. Les trois énoncés du skill

Les réécrire pour qu'ils décrivent le critère **actuel**. Le troisième (l.180) est le
seul à devoir changer de **sens**, pas seulement de formulation : ⛔ **`-C` n'est plus
un no-op en `same-repo`**, puisque `targetRoot` peut différer de la racine de la
session. Dire explicitement que le `-C` reste **obligatoire dans les deux modes**.

### 2. La note d'amendement dans `specs/skill-13.md`

Poser la forme conventionnelle du dépôt (`specs/skill-03.md`:50) : ⚠️ **Ce ticket
amende [[SKILL-44]]**, avec la correction du cas (b). ⛔ **Ne pas réécrire la D3 comme
si elle avait toujours dit ça** : l'amendement doit rester lisible comme un amendement,
sinon on perd la trace de ce que le contrat disait quand le code a été écrit.

### 3. La commande de remède — `rebase main`, tranché

Remplacer, dans le message d'erreur de `preflight.mjs` :

- `git -C "<sessionRoot>" merge main --ff-only` → **`git -C "<sessionRoot>" rebase main`**

**Arbitrage du 2026-08-22, sur mesure et non sur opinion.** Les deux alternatives
fonctionnent (table ci-dessus) ; `rebase` est retenu pour une raison que l'escalade
n'avait pas relevée : **ce worktree de session sera lui-même `/send`-é plus tard, et
`/send` commence par `git rebase main`**. Un commit de merge créé ici serait aplati par
ce rebase — on paierait une précaution (« ne pas réécrire de commits ») qui ne protège
rien, contre un historique moins lisible.

Le coût assumé est écrit : `rebase` **réécrit les SHA** des commits locaux du worktree
de session. Sans conséquence ici — ce sont des `chore(backlog): …` locaux, non poussés.

⚠️ **La commande retenue a été essayée avant d'être prescrite**, sur un dépôt jetable.
C'est la règle que les deux ratés du 2026-08-21 ont installée (`specs/skill-39.md`
§ Vérification 4, et cette escalade même) : une commande écrite dans une spec est du
code non exécuté.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `commands/sdd-run-ticket.md` | — | les trois énoncés (l.153, l.166, l.180) décrivent le critère actuel ; `-C` obligatoire dans les deux modes |
| `specs/skill-13.md` | **SKILL-13 / SKILL-14** | note d'amendement conventionnelle + correction du cas (b) de D3 |
| `tools/sdd/preflight.mjs` | **SKILL-13 / SKILL-14 · SKILL-44** | la commande suggérée devient `rebase main`. **Cette chaîne de message, rien d'autre** |
| `__tests__/skill-size-ceiling-coherence.test.js` | **SKILL-27** | re-mesure de `PLAFOND_SKILL` si le skill grossit. Bornée à la constante et son commentaire |

### ✅ Autorisations écrites

Données ici pour **SKILL-13/14** (`specs/skill-13.md`, `preflight.mjs`), **SKILL-44**
(la chaîne qu'il avait dictée) et **SKILL-27** (`skill-size-ceiling-coherence.test.js`),
**bornées** aux gestes du tableau.

⚠️ **D7 — la sortie JSON de `preflight.mjs` est intouchable.** Ce ticket ne modifie
qu'une **chaîne de message d'erreur sur stderr**, jamais la forme du JSON de `resolve`
ni de `locate`, ni le code de sortie. Si le geste demande de toucher au JSON :
**arrêter et signaler**. Les autres surfaces D7 (contrat de `/send`, hooks backlog,
agent-defs et leur générateur) ne bougent pas non plus.

### Plafond de taille

Ce ticket **réécrit** de la prose du skill plutôt que d'en ajouter : le solde peut être
nul, négatif ou légèrement positif. `PLAFOND_SKILL` est **sans marge** par construction.

- S'il est **franchi** : re-mesurer avec `mesure()`, poser la valeur sans marge, dater
  et attribuer à SKILL-49. ⛔ Pas un motif d'arrêt (D8).
- S'il **n'est pas franchi** : ne rien toucher. ⛔ **Ne pas baisser le plafond** parce
  que le fichier a maigri — S2 est un plafond de non-régression, pas une cible (D9).
- **`PLAFOND_PROMPTS` ne bouge pas** : rien n'est écrit dans `prompts/`.

**Commit scopé, obligatoire** — `--only` sur les chemins nommés. `$HOME/.claude` est un
checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **Revenir sur le critère de mode lui-même** : SKILL-44 l'a tranché et livré. Ce
  ticket met les textes en accord avec lui, il ne le rouvre pas.
- **Changer le comportement de `determineMode`** : seul son **contrat écrit** est
  corrigé, pas son code.
- **Les escalades de SKILL-26 et SKILL-41** : traitées par un ticket distinct, sans
  aucun fichier en commun — les deux sont parallélisables.
- **Le `<sha_final>` et les `ref` de findings** : c'est SKILL-46, autre sujet.

## Tests

- **Les trois énoncés du skill** ne décrivent plus l'ancien critère — mutation-témoin :
  réintroduire « le `-C` est un no-op » → rouge. C'est l'assertion qui compte : elle
  garde le seul des trois qui peut faire lire le mauvais arbre.
- **La commande suggérée est `rebase main`** — mutation-témoin : remettre
  `merge main --ff-only` → rouge. L'assertion porte sur la chaîne de `preflight.mjs`.
- **Le JSON de `preflight.mjs` est inchangé** : les tests existants de `resolve` et
  `locate` restent verts, au même compte. C'est la preuve que D7 n'a pas été entamée.
- **`specs/skill-13.md` porte la note d'amendement** dans la forme du dépôt.

### ⛔ Comment écrire ces mutations-témoins

Quatre pièges déjà pris en défaut sur la chaîne `prompt-hors-skill` :

1. ⛔ Pas de `.*` en mode `s` reliant deux ancres éloignées.
2. ⛔ Pas d'`includes` qu'un titre de section suffit à satisfaire.
3. ⛔ Pas d'assertion satisfaite par de la prose préexistante : scoper l'extraction à la
   section visée, échec explicite si l'ancre manque.
4. ⛔ Pas de fenêtre glissante en octets : ancrer sur des délimiteurs littéraux.

⚠️ Le skill est **dur-wrappé à ~78 colonnes** : une phrase-clé peut être coupée par un
retour à la ligne. Tester sur du texte **aplati** (`\s+` → un espace), ou garder la
phrase sur une seule ligne source.

⚠️ **Chaque mutation est appliquée réellement, le rouge constaté, puis révoquée par
l'édition inverse.** ⛔ Jamais par `git checkout -- <fichier>`.

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence et gitignore
`node_modules/` : `npm install` y est un préalable **explicite**.

## Vérification

1. **Rouge d'abord** pour les deux mutations-témoins nommées au § Tests.
2. **La commande retenue est re-essayée** dans le worktree, sur un dépôt jetable, avant
   d'être commitée — même banc que celui du § Problème. Une commande prescrite se
   vérifie, elle ne se relit pas.
3. **Le JSON de `preflight.mjs` est inchangé** : `resolve` et `locate` rendent les mêmes
   champs, les tests existants sont verts au même compte.
4. **`PLAFOND_SKILL`** : re-mesuré **si et seulement si** franchi ; jamais baissé.
   `PLAFOND_PROMPTS` inchangé.
5. **La suite entière est verte** et **le commit est scopé** aux chemins du § Portée —
   `--only`, checkout vivant : ni `stash` ni `clean`.

## Escalades (D10)

Gate `deep` du 2026-08-22 : R = 14 remontées → U = 9 uniques, 7 corrigés, **2 escaladés
en E1**.

### E1 (finding 1) — cette spec a dicté un texte au mot près, et ce texte est faux
→ Traitée par SKILL-50 (2026-08-24).

**Ce que la gate a trouvé** — deux relecteurs sur trois, et l'un d'eux a lui-même
qualifié le finding d'escalade avant l'implémenteur. Le § Décision 2 de cette spec dicte
littéralement, pour `specs/skill-13.md`, la note « ⚠️ **Ce ticket amende [[SKILL-44]]** ».

Or la convention du dépôt (`specs/skill-03.md`:50) place cette formule dans la spec du
ticket **amendeur** : dans `specs/skill-03.md`, « ce ticket » résout vers SKILL-03, qui
amende SKILL-01. Recopiée dans `specs/skill-13.md`, **la déixis s'inverse** : « ce
ticket » y résout vers SKILL-13, et la note se lit « SKILL-13 amende SKILL-44 » —
l'inverse de la réalité. SKILL-44 est l'amendeur, SKILL-49 l'auteur de la note, et
aucun des deux n'est identifiable dans le texte livré. La phrase suivante, « le cas (b)
est faux depuis ce ticket », se lit alors « faux depuis SKILL-13 », c'est-à-dire depuis
le ticket qui l'énonce.

**Le scénario est exactement celui que la note devait empêcher** : un mainteneur ouvre
`specs/skill-13.md`, lit D3 puis la note, en déduit que SKILL-13 est postérieur à
SKILL-44, retient donc D3 comme contrat en vigueur, et « rétablit » la comparaison de
chemins dans `preflight.mjs` — la régression décrite au § Problème/2.

**Pourquoi l'implémenteur ne pouvait pas le corriger** : la formulation est **dictée
verbatim** par le § Décision 2. En changer la direction, c'est changer ce que la spec
prescrit, pas la manière de l'implémenter.

⚠️ **C'est une erreur de cette spec, et une erreur qui aurait dû être évitée.** SKILL-31,
écrit et livré **le même jour, avant celle-ci**, pose exactement l'interdit :
« ⛔ Ne pas imposer ce contenu sous forme de blockquote à recopier littéralement — une
formule verrouillée empêche sa propre correction si sa logique se révèle fausse ». Cette
spec a dicté une formule au mot près, sa logique s'est révélée fausse, et l'implémenteur
n'a pas pu la corriger. La leçon existait ; elle n'a pas été appliquée à la spec
suivante.

**Issues, non tranchées** : (1) corriger le § Décision 2 pour prescrire l'**intention**
(la note doit nommer qui amende, qui est amendé, et depuis quand) au lieu d'une formule,
puis faire réécrire la note ; (2) écrire la note dans `specs/skill-44.md` — le ticket
amendeur, ce que la convention veut, et que `specs/skill-44.md`:293 reconnaît lui-même
n'avoir pas fait ; (3) un ticket dédié.

### E1 (finding 5) — `specs/skill-44.md` prescrit toujours la commande mesurée en exit 128
→ Traitée par SKILL-50 (2026-08-24).

**Ce que la gate a trouvé** : la § Portée de cette spec désigne **SKILL-44** comme
propriétaire de la chaîne modifiée dans `preflight.mjs` (« la chaîne qu'il avait
dictée »). Mais `specs/skill-44.md`:109 § Décision 2 continue de dicter mot pour mot
`git -C <sessionRoot> merge main --ff-only`, sans aucune marque d'amendement — alors que
ce ticket vient de mesurer au banc d'essai que cette commande sort en **128**.

**Scénario** : un futur ticket touchant ce message d'erreur ouvre le contrat
propriétaire, `specs/skill-44.md`, lit la rédaction prescrite en § Décision 2, et
rétablit `merge main --ff-only` de bonne foi — la § Escalade E1.c qui documente le
défaut vit 190 lignes plus bas et se termine sur « Ce qui reste à arbitrer », sans dire
que l'arbitrage a eu lieu. L'opérateur retombe sur `fatal: Not possible to fast-forward`
puis sur `--repo`, la branche que SKILL-44 voulait dépeupler.

C'est **la même situation** que celle traitée pour `specs/skill-13.md` D3 — un contrat
propriétaire devenu faux — laissée en l'état pour l'autre propriétaire.

**Pourquoi l'implémenteur ne pouvait pas le corriger** : la § Portée autorise « la
chaîne qu'il avait dictée » **dans `preflight.mjs`**, pas le fichier `specs/skill-44.md`.

**Issues, non tranchées** : (1) élargir la portée à `specs/skill-44.md` pour y marquer
la § Décision 2 amendée **et** clore sa § Escalade E1.c (l'arbitrage a eu lieu :
`rebase main`, sur mesure) ; (2) un ticket dédié qui ferme les trois escalades de
SKILL-44 dans leur spec d'origine.

### Leçon, à ne pas perdre

Les deux escalades disent la même chose sous deux formes : **un contrat écrit ailleurs
survit au code qu'il décrit**. Ce ticket a corrigé la prose du skill et le contrat de
SKILL-13, mais il a lui-même laissé un contrat faux (SKILL-44) et introduit une note
mal orientée. Corriger un critère ne se limite jamais au fichier qui l'implémente : il
faut lister **tous** les documents qui l'énoncent, et le faire à la maturation — pas
après la gate.
