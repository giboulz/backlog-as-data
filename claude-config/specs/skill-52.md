---
id: SKILL-52
title: specs/skill-35.md et specs/skill-40.md : lever ce que SKILL-41 a perime
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: low
  review: light
  matured: 2026-08-22
---

# SKILL-52

## Problème

SKILL-41 a **levé M1.4** (qui interdisait de comparer l'énuméré `model`) et **installé
M1.5** (qui fait précisément cette comparaison). Deux specs décrivent encore l'état
d'avant, et se lisent l'une l'autre. Ce ticket ferme **deux escalades E1** de la gate de
SKILL-48 (findings 3 et 4), écrites dans `specs/skill-48.md` § Escalades.

⚠️ **Vérifié avant rédaction** : les passages sont toujours vivants sur `main`, et il y
en a **plus que la gate n'en avait signalé**.

### 1. `specs/skill-40.md` — trois passages, pas un

| Ligne | Ce qu'elle dit | Pourquoi c'est faux |
|---|---|---|
| ~277 | le pendant `model` de M1.2 « n'est pas ajouté ici uniquement parce que **M1.4 l'interdit** » | M1.4 est levée depuis SKILL-41, et **M1.5 a ajouté ce pendant** |
| ~285 | « le test dit désormais que le doublon existe et **qu'il n'est pas gardé ici** » | **SKILL-48 a inversé cette phrase** : le commentaire de F4 dit maintenant que l'écart est gardé, transitivement |
| ~289 | « **Ce qui reste à arbitrer** : ouvrir un `SKILL-NN` qui lève M1.4, ajoute le pendant `model` de M1.2… » | **SKILL-41 l'a fait.** La section réclame un travail livré |

Le troisième est d'une autre nature : c'est une **escalade fantôme**. Elle demande un
arbitrage qui a eu lieu, et rien ne le dit. Un lecteur qui la prend au sérieux ouvre un
ticket pour refaire SKILL-41.

**Scénario** : `commands-shape-coherence.test.js` renvoie explicitement à
`specs/skill-40.md` (« cf. specs/skill-40.md »). Un lecteur y part pour instruire l'écart
`MODELS_TOLERES_EN_LECTURE` / `LEGACY_EXEC_MODELS`, lit que le doublon n'est pas gardé,
ouvre le test et lit le contraire. Il ne peut trancher qu'en relisant M1.5 en entier — ou
il rouvre le « reste à arbitrer ».

### 2. `specs/skill-35.md` — la levée de M1.4 est posée, mais le § amont dit l'inverse

SKILL-48 a marqué M1.4 **levée** (~l.351-360). Mais **en amont du même fichier**, la
§ Décision maintient au présent que `model` est hors du verrou :

- `:112` — « `model` | **non** | prémisse expirée depuis BLG-01, arbitrage utilisateur
  **en cours** » ;
- `:182` — l'épingler « rendrait le test **rouge à sa naissance** » ;
- `:188-193` — comparer la doc à `READ_TOLERANT_MODELS` (= `EXEC_MODELS ∪
  LEGACY_EXEC_MODELS`) est « **rejeté** ».

Or c'est exactement ce que M1.5.2 fait aujourd'hui, **en vert**.

**Scénario** : le lecteur rencontre le § « `model` reste dehors » (l.180) **avant** le
§ M1.4 (l.351). Il conclut soit que M1.5 a été ajoutée contre une décision explicite de
SKILL-35 et propose de la retirer, soit que la levée est partielle. Ce sont les deux
mauvaises lectures que SKILL-48 cherchait à fermer, déplacées de deux cents lignes.

### Pourquoi SKILL-48 n'a pu corriger ni l'un ni l'autre

Sa § Portée bornait à deux fichiers, et dans `specs/skill-35.md` à la **seule** section
M1.4 (« Reste interdit : … toute autre section »). `specs/skill-40.md` n'y figurait pas
du tout. ⚠️ **C'était une erreur de cadrage, et elle est documentée** : sur quatre
findings, **trois** n'ont pas pu être corrigés pour cette seule raison. La leçon écrite
dans son § Escalades — « la péremption **se propage** : elle ne s'arrête pas aux fichiers
qu'on a listés » — est la raison d'être de la portée large ci-dessous.

## Décision

**Un ticket, un commit, deux fichiers, portée au niveau du fichier.** Arbitrage du
2026-08-22.

Cause unique : SKILL-41 a changé un verrou, deux specs ne l'ont pas su. Les séparer,
c'est deux gates pour un seul fait.

### 1. Le geste, partout : marquer **levé**, jamais réécrire

Chaque passage périmé reçoit une mention de levée et son **renvoi** (SKILL-41 pour M1.4
et M1.5 ; SKILL-48 pour le commentaire de F4).

⛔ **Ne rien supprimer.** Une décision retirée laisse une trace lisible : c'est ce qui
permet de comprendre plus tard pourquoi une mutation-témoin annoncée ne rougit plus. Le
texte d'origine reste, marqué comme dépassé.

### 2. `specs/skill-40.md` — les trois passages

Les trois du tableau ci-dessus, y compris la section « Ce qui reste à arbitrer », qui
doit porter **la mention que l'arbitrage a eu lieu** et par quel ticket.

⚠️ Sur le troisième point du « reste à arbitrer » — *« décider si
`MODELS_TOLERES_EN_LECTURE` doit être lu de `LEGACY_EXEC_MODELS` plutôt que recopié »* —
**la réponse est non, et elle est déjà prise** : `specs/skill-41.md` § Décision 3 la
refuse, et SKILL-48 l'a re-interdite. La clôture doit le dire, pas laisser croire que ce
point-là resterait ouvert.

### 3. `specs/skill-35.md` — le § amont

Les trois énoncés (`:112`, `:182`, `:188-193`) sont mis en accord avec la levée déjà
posée au § M1.4. ⚠️ **Le lecteur doit rencontrer la levée avant, ou en même temps que,
l'affirmation périmée** — c'est l'ordre de lecture qui a produit le défaut, pas le
contenu seul.

### 4. Ce que ce ticket ne fait pas

Il ne change **aucun comportement** : ni test, ni code. Les deux fichiers sont des specs.
C'est délibéré, et c'est le critère de non-débordement (§ Vérification).

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `specs/skill-40.md` | **SKILL-40** | les trois passages périmés marqués levés, avec renvois ; § « Ce qui reste à arbitrer » close (D2) |
| `specs/skill-35.md` | **SKILL-35** | le § amont mis en accord avec la levée de M1.4 déjà posée (D3) |

### ✅ Autorisations écrites

Données ici pour **SKILL-40** et **SKILL-35**, au niveau du **fichier entier** — pas de
la section.

⚠️ **C'est délibéré et c'est l'objet même de ce ticket.** Borner à une section a produit
trois escalades sur SKILL-48. Si la gate remonte un passage **de même nature** (un texte
qui affirme l'état d'avant M1.5) ailleurs dans l'un de ces deux fichiers, il est **dans**
la portée et se corrige sans escalader.

⛔ Reste interdit malgré tout : réécrire une décision au lieu de la marquer levée, et
toute spec autre que ces deux-là. Si un **troisième** fichier est concerné, **c'est une
escalade** — la portée large ne vaut que pour les deux fichiers nommés.

⚠️ **D7 — surfaces intouchables** : la sortie JSON de `preflight.mjs`, le contrat d'appel
de `/send`, les hooks backlog, les agent-defs et leur générateur. Aucune ne bouge.

⚠️ **Plafonds** : ni `commands/sdd-run-ticket.md` ni `prompts/` ne sont touchés —
`PLAFOND_SKILL` et `PLAFOND_PROMPTS` **inchangés**. Si l'un bouge, la portée a débordé.

**Commit scopé, obligatoire** — `--only` sur les chemins nommés. `$HOME/.claude` est un
checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **Toucher aux tests M1.4 / M1.5** : ils sont verts et corrects. Seules les specs qui
  les décrivent sont fausses.
- **Faire lire `LEGACY_EXEC_MODELS` à F4** : refusé par `specs/skill-41.md` § Décision 3,
  re-interdit par SKILL-48. Ce ticket **enregistre** ce refus, il ne le rouvre pas.
- **Généraliser la clôture des sections « Ce qui reste à arbitrer »** au-delà de
  `specs/skill-40.md` → `BLG-08` (`backlog-cli`), qui doit outiller « lister / relancer /
  fermer » et qui est débloqué depuis SKILL-31.
- **`EXPECTED_PROMPT_FILES`** (l'autre escalade de SKILL-48) : ticket distinct, aucun
  fichier en commun — parallélisable.

## Tests

Ce ticket ne touche que des specs : **aucun test n'est concerné**, et c'est le résultat
attendu.

- **La suite entière reste verte, au même compte** avant et après. C'est le **seul**
  signal mécanique de ce ticket : si un test bouge, la portée a débordé sur du code ou un
  test, et il faut s'arrêter.
- ⛔ **Ne pas écrire de test de forme sur la prose de ces specs.** Elles ne sont
  contrôlées par aucune famille aujourd'hui, et en créer une pour ce ticket dépasserait
  son objet — sans compter qu'un test figeant une formulation reproduirait le défaut
  qu'on corrige.

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence et gitignore
`node_modules/` : `npm install` y est un préalable **explicite**.

## Vérification

1. **Aucun passage des deux specs n'affirme plus l'état d'avant M1.5**, et c'est constaté
   par relecture, pas supposé. Chercher les marqueurs :
   ```bash
   grep -nE "M1\.4 l'interdit|n'est pas gardé ici|reste à arbitrer|rejeté|rouge à sa naissance" specs/skill-40.md specs/skill-35.md
   ```
   chaque occurrence restante doit porter sa mention de levée à proximité immédiate.
2. **Rien n'a été supprimé** : le texte d'origine subsiste, marqué. Le diff ne doit
   montrer que des **ajouts** et des marques, pas de suppression de décision.
   ```bash
   git diff main --stat -- specs/skill-40.md specs/skill-35.md
   ```
3. **L'ordre de lecture est corrigé** dans `specs/skill-35.md` : un lecteur qui parcourt
   le fichier de haut en bas ne rencontre pas une affirmation périmée sans sa levée.
4. **Aucun fichier de code ni de test n'est dans le diff**, et la suite est verte **au
   même compte** qu'avant.
5. **`PLAFOND_SKILL` et `PLAFOND_PROMPTS` inchangés**.
6. **Le commit est scopé** aux deux chemins du § Portée — `--only`, checkout vivant :
   ni `stash` ni `clean`.

## Escalades (D10)

### E1 — finding 3 de la gate : les escalades closes par ce ticket restent « non tranchées » dans `specs/skill-48.md`
→ Traitée par BLG-08 (2026-08-24).

**Ce que la gate a trouvé.** `specs/skill-48.md`:214-232 (E1, finding 3) et :234-241
(E1, finding 4) portent chacune un bloc « **Issues, non tranchées** : (1) élargir la
portée à `specs/skill-40.md` … (2) un ticket dédié ». Ce ticket **est** ce ticket
dédié : son § Problème annonce qu'il « ferme **deux escalades E1** … écrites dans
`specs/skill-48.md` § Escalades ». Le travail est livré, mais le registre d'escalades
du dépôt continue de l'annoncer ouvert — et rien dans le commit ne dit le contraire.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** `specs/skill-48.md` est un
**troisième fichier**. Le § Portée de ce ticket, qui élargit délibérément l'autorisation
au **fichier entier** pour `specs/skill-40.md` et `specs/skill-35.md`, la referme
explicitement au-delà : « ⛔ … toute spec autre que ces deux-là. Si un **troisième**
fichier est concerné, **c'est une escalade** — la portée large ne vaut que pour les deux
fichiers nommés. » Le relecteur l'a lui-même conclu : « le geste correct ici est une
escalade consignée, pas une édition du fichier. »

**Le défaut est structurel, pas propre à ce ticket.** C'est le troisième cycle
consécutif où le même motif remonte : un ticket ferme une escalade et ne peut pas
l'annoter là où elle est écrite, parce que ce « là » est hors de sa portée. La gate de
SKILL-51 a remonté exactement le même défaut sur le finding 2 de la même
`specs/skill-48.md`.

**Issues possibles, non tranchées.**

1. **Un ticket balai** sur `specs/skill-48.md` seul, qui marque closes les escalades des
   findings 2, 3 et 4 en une fois, avec renvoi vers SKILL-51 et SKILL-52.
2. **Élargir la convention de portée** : autoriser d'office, dans tout ticket qui ferme
   une escalade, l'annotation de clôture dans la spec **où cette escalade est écrite** —
   annotation bornée à la clôture, jamais une réécriture. Ferme la classe entière, au
   prix d'un troisième fichier systématiquement dans le diff.
3. **Outiller** : c'est l'objet déclaré de `BLG-08` (« lister / relancer / fermer » les
   escalades), débloqué depuis SKILL-31. La clôture cesserait d'être un geste d'édition
   manuelle et deviendrait une mutation d'outil.
