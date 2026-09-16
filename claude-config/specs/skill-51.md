---
id: SKILL-51
title: Verrouiller EXPECTED_PROMPT_FILES par symetrie liste vs dossier
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-22
---

# SKILL-51

## Problème

`EXPECTED_PROMPT_FILES`, dans `__tests__/commands-shape-coherence.test.js` (~l.115),
déclare quels `prompts/*.md` la famille **F0** doit couvrir. **Rien ne la verrouille.**

Ce ticket ferme l'escalade E1 (finding 2) de la gate de SKILL-48, remontée
**indépendamment par les trois relecteurs** et écrite dans `specs/skill-48.md`
§ Escalades.

### Pourquoi la liste n'est verrouillée par rien

F0 **génère** un `it` par entrée :

```js
for (const rel of EXPECTED_PROMPT_FILES) { it(...) }
```

Retirer une entrée ne fait donc **pas rougir** un test — elle **supprime** ce test.
Mesuré : **688 tests avant, 687 après, zéro échec, exit 0**. `EXPECTED_PROMPT_FILES`
n'est lue nulle part ailleurs dans le dépôt (seules occurrences : les deux lignes de ce
fichier), il n'y a ni seuil de couverture ni assertion de cardinalité.

### Ce que ça coûte

`prompts/aggregator.md` vient d'être ajouté à cette liste par SKILL-48, précisément
parce qu'il n'était couvert que par **effet de bord** du `readdirSync` de
`listCommandFiles()`. Aujourd'hui, **un ticket ultérieur peut l'en retirer en silence** :
le fichier ressortirait de F1 (dollar-chiffre), F2 (`bash -n`), R1 et F3 sans qu'un seul
test ne bouge.

Le chemin est même *attractif* : le jour où un ticket restreint `SCAN_DIRS` ou le
`readdirSync`, l'`it` généré pour `prompts/aggregator.md` rougit — et **le geste le moins
cher pour repasser au vert est de retirer la ligne de la liste**. La régression que
l'entrée venait de fermer se rouvre, par le chemin de moindre effort.

### Et le § Vérification de SKILL-48 exigeait un rouge impossible

Sa prescription — « retirer l'entrée de `EXPECTED_PROMPT_FILES` → **rouge** » — ne peut
pas se produire. Un implémenteur qui aurait déclaré « rouge constaté » aurait déclaré un
fait impossible. ⚠️ L'implémenteur de SKILL-48 l'avait **signalé de lui-même** dès son
premier rapport et avait substitué la mutation réellement significative (retirer
`prompts/aggregator.md` du système de fichiers, entrée maintenue → rouge exploitable).
La gate l'a confirmé ensuite.

### Ce qui protège encore, et ce que ça ne couvre pas

F0 porte déjà une mutation-témoin qui, elle, **mord** : « retirer `prompts` de
`SCAN_DIRS` » → rouge. Elle protège le **balayage du dossier**, pas le **contenu de la
liste**. Les deux mutations sont distinctes ; seule la première est couverte.

## Décision

**Une assertion de symétrie entre la liste déclarée et le contenu réel du dossier
`prompts/`.** Arbitrage du 2026-08-22.

Les deux mutations mordent alors, et c'est le point :

| Mutation | Aujourd'hui | Après |
|---|---|---|
| retirer une entrée de la liste | vert (le test disparaît) | **rouge** — le fichier est sur le disque |
| déposer un `prompts/*.md` neuf sans l'ajouter à la liste | vert (il entre par effet de bord) | **rouge** — il manque à la liste |

### Ce patron existe déjà dans le dépôt, écrit pour ce défaut exact

⚠️ **Ne pas inventer une troisième façon.** `__tests__/skill-size-ceiling-coherence.test.js` (S3,
SKILL-27) porte déjà :

> *« la liste mesurée est exactement celle du dossier, pas un tableau de noms »* —
> commentaire : *« Mutation : figer la liste mesurée à un tableau de trois noms → rouge
> le jour où un quatrième mode d'emploi apparaît, alors qu'il entrerait autrement en
> silence, HORS plafond. »*

Même diagnostic, même remède. L'appliquer à F0 rend le dépôt cohérent avec lui-même.

### Pourquoi ça ne contredit pas D3

D3 interdit qu'une liste de contrôle soit **exportée par la source qu'elle contrôle** —
« une liste exportée par le fichier qu'elle contrôle valide celui-ci contre lui-même :
une seule édition retire la section **et** son entrée, test vert, prompt amputé ».

Ici, `EXPECTED_PROMPT_FILES` contrôle le **contenu** des prompts (dollar-chiffre, syntaxe
bash, fences). La comparer au **dossier** dit seulement qu'aucun fichier n'échappe au
balayage — le dossier n'est pas la source contrôlée. C'est exactement le distinguo que S3
fait déjà. ⛔ **La liste reste déclarée en dur dans le test** ; elle n'est pas générée
depuis le disque.

### Alternatives écartées

- **Assertion de cardinalité** (`toHaveLength(4)`) : à bumper à chaque ajout, et ne dit
  jamais **quel** fichier manque.
- **Assertion nominative** (`toContain('prompts/aggregator.md')`) : verrouille ce
  fichier-là seulement — le prochain prompt passera au travers, ce qui est le défaut
  qu'on corrige.
- **Ne rien faire** : s'appuyer sur la mutation `SCAN_DIRS`, qui ne couvre pas la liste.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `__tests__/commands-shape-coherence.test.js` | **SKILL-27 · SKILL-03/04** | une assertion de symétrie `EXPECTED_PROMPT_FILES` ↔ `prompts/*.md` du disque, avec son commentaire-témoin |

### ✅ Autorisations écrites

Données ici pour **SKILL-27 / SKILL-03/04**, bornées à la famille **F0** de ce fichier —
sa liste **et le corps de ses `it`**, cette fois. ⚠️ C'est l'élargissement précis que
l'escalade réclamait : SKILL-48 interdisait « le corps des `it` de F0 autres que sa
liste », ce qui rendait la correction impossible.

Reste interdit : les autres familles du fichier (F1, F2, F3, F4, R1, K1…).

⚠️ **D7 — surfaces intouchables** : la sortie JSON de `preflight.mjs`, le contrat d'appel
de `/send`, les hooks backlog, les agent-defs et leur générateur. Aucune ne bouge.

⚠️ **Plafonds** : ni `commands/sdd-run-ticket.md` ni `prompts/` ne sont touchés —
`PLAFOND_SKILL` et `PLAFOND_PROMPTS` **inchangés**. Si l'un bouge, la portée a débordé :
arrêter et signaler.

**Commit scopé, obligatoire** — `--only` sur le chemin nommé. `$HOME/.claude` est un
checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **Générer la liste depuis le disque** : elle reste déclarée en dur (D3, § Décision).
- **Toucher `SCAN_DIRS`** ou la mutation-témoin existante de F0, qui mord déjà.
- **Étendre le patron aux autres listes du dépôt** : un seul défaut est escaladé, un seul
  est traité.
- **Les autres escalades de SKILL-48** (`specs/skill-40.md`, `specs/skill-35.md`) : ticket
  distinct, aucun fichier en commun — parallélisable.

## Tests

- **La symétrie est asserted dans les deux sens** — mutations-témoins, **toutes deux à
  appliquer réellement** :
  - retirer `'prompts/aggregator.md'` de la liste → **rouge** (c'est le rouge que
    SKILL-48 ne pouvait pas produire) ;
  - créer un `prompts/zzz-temoin.md` sans l'ajouter à la liste → **rouge**, puis le
    supprimer.
- **La mutation-témoin existante de F0** (« retirer `prompts` de `SCAN_DIRS` ») **reste
  rouge** : la nouvelle assertion s'ajoute, elle ne la remplace pas.
- **La suite entière est verte**, à un compte **supérieur** d'exactement le nombre d'`it`
  ajoutés — et ce compte est constaté, pas supposé.

### ⛔ Comment écrire ces mutations-témoins

Quatre pièges déjà pris en défaut sur la chaîne `prompt-hors-skill` :

1. ⛔ Pas de `.*` en mode `s` reliant deux ancres éloignées.
2. ⛔ Pas d'`includes` qu'un titre de section suffit à satisfaire.
3. ⛔ Pas d'assertion satisfaite par de la prose préexistante.
4. ⛔ Pas de fenêtre glissante en octets : ancrer sur des délimiteurs littéraux.

⚠️ **Et le piège propre à ce ticket** : une assertion générée dans une boucle ne rougit
pas quand on retire son entrée — c'est le défaut même qu'on corrige. L'assertion de
symétrie doit vivre dans **son propre `it`**, hors de la boucle. Sinon on écrit une
seconde fois le bug.

⚠️ Chaque mutation est appliquée **réellement** au fichier, le rouge constaté, puis
révoquée par l'édition inverse. ⛔ Jamais par `git checkout -- <fichier>` : lors du cycle
SKILL-26, ce geste a effacé tout le travail de correction en cours.

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence et gitignore
`node_modules/` : `npm install` y est un préalable **explicite**.

## Vérification

1. **Rouge d'abord** : l'assertion de symétrie est écrite et rouge (liste incomplète)
   avant d'être satisfaite.
2. **Les deux mutations-témoins** du § Tests sont appliquées réellement, chaque rouge
   constaté, puis révoquées — sans `git checkout --`.
3. **La mutation `SCAN_DIRS` mord toujours** : constatée rouge, puis révoquée.
4. **L'assertion est hors de la boucle** `for (const rel of EXPECTED_PROMPT_FILES)` —
   sinon elle hérite du défaut qu'elle corrige.
5. **`PLAFOND_SKILL` et `PLAFOND_PROMPTS` inchangés** (aucun des deux fichiers n'est dans
   la portée).
6. **La suite entière est verte** et **le commit est scopé** au chemin du § Portée —
   `--only`, checkout vivant : ni `stash` ni `clean`.

## Escalades (D10)

### E1 — finding 2 de la gate : `specs/skill-48.md` déclare toujours ouverte l'escalade que ce ticket ferme
→ Traitée par BLG-08 (2026-08-24).

**Ce que la gate a trouvé.** `specs/skill-48.md` § Escalades, E1 (finding 2), affirme au
présent que la mutation « retirer une entrée de `EXPECTED_PROMPT_FILES` → rouge » est
**mécaniquement impossible**, et liste trois « issues, non tranchées » dont l'issue (2)
« un ticket dédié ». Ce ticket **est** ce ticket dédié, et son assertion de symétrie rend
cette mutation rouge — vérifiée réellement, deux fois. Le texte qui la déclare impossible
n'est ni corrigé ni marqué levé.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Le § Portée de ce ticket
n'autorise **qu'un seul fichier**, `__tests__/commands-shape-coherence.test.js`, et exige
un commit `--only` sur ce seul chemin. `specs/skill-48.md` en est hors. Le relecteur l'a
conclu lui-même : « Hors § Portée de SKILL-51 (qui n'autorise que le fichier de test) :
c'est une escalade, pas une correction à faire ici. »

**Le défaut n'est pas propre à ce ticket.** Le cycle SKILL-52, mené en parallèle, a
remonté **le même défaut sur la même spec** (`specs/skill-48.md`, findings 3 et 4) et l'a
escaladé pour la même raison. Deux tickets ferment trois escalades de `specs/skill-48.md`
sans qu'aucun ne puisse le dire là où c'est écrit. ⚠️ **Voir `specs/skill-52.md`
§ Escalades (D10)** : les issues y sont les mêmes, et l'arbitrage devrait être unique.

**Issues possibles, non tranchées.**

1. **Un ticket balai** sur `specs/skill-48.md` seul, qui marque closes les escalades des
   findings 2, 3 et 4 en une fois, avec renvoi vers SKILL-51 et SKILL-52.
2. **Élargir la convention de portée** : autoriser d'office, dans tout ticket qui ferme
   une escalade, l'annotation de clôture dans la spec **où cette escalade est écrite** —
   bornée à la clôture, jamais une réécriture.
3. **Outiller** — objet déclaré de `BLG-08` (« lister / relancer / fermer »), débloqué
   depuis SKILL-31.

⛔ **L'issue (3) de `specs/skill-48.md` — « accepter que la couverture repose sur la
mutation `SCAN_DIRS` » — est caduque** : ce ticket a livré la couverture. La laisser
lisible comme une option ouverte est précisément ce qui risque de faire retirer
l'assertion.
