---
id: SKILL-150
title: Gates SDD : retirer (iv) et n armer (i) que sur un depot devine (ambigu) — plus aucune question sur le chemin nominal
type: ticket
status: shipped
priority: must
blockedBy: SKILL-151
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-26
---

# SKILL-150

## Problème

> ⚠️ **Amendé à la maturation (2026-09-26, § Décision D2/D4)** : l'énoncé ci-dessous
> (« aucune gate ne subsiste ») est le point de départ, pas la décision. Une gate à **un**
> signal survit — `(i) dépôt ambigu`, armée seulement quand le dépôt a été **deviné** —, et
> c'est une anomalie, plus une barrière. Le chemin nominal, lui, n'a plus aucune question.

⚠️ **Deux signaux, une seule décision.** Les listes de signaux de gate sont déclarées
**FERMÉES** dans les deux skills, et elles ne comptent que deux entrées au total :
**(i) cross-repo** et **(iv) proposition overridable**. Ce ticket les retire toutes les
deux ; après lui, **aucune gate ne subsiste** dans `/mature` ni dans `/sdd-run-ticket`,
et seul le **bandeau** — toujours rendu, jamais interrogatif — demeure.

### Le signal (iv) — l'utilisateur refuse d'arbitrer à ce niveau de détail

`commands/mature.md`, § Récap avant effets de bord :

> « **(iv) proposition overridable** — la proposition affichée porte un arbitrage réel :
> cas de dosage ≥ 1 (Étape 5.5), ou review `none` proposé (Étape 6) »

Arbitrage de l'utilisateur, 2026-09-25, verbatim :

> « Je ne veux pas valider ce niveau de détails. Par contre, je veux savoir a postériori
> combien de reviewer ont été posé pour voir si j'ajuste. »
>
> « Je ne voulais pas valider ou contre-valider tes propositions sur le nombre de
> reviewer de code / relecteur de spec. »

⛔ **Ce n'est PAS une décision de réduire le nombre de relecteurs**, et ce ticket ne doit
en aucun cas être lu comme tel. C'est une décision sur **qui tranche** : le skill
propose et applique, l'utilisateur regarde après coup. La contrepartie — la lecture a
posteriori — est [SKILL-151](specs/skill-151.md), et elle doit être livrée **avant ou
avec** ce ticket : retirer la question sans ouvrir la lecture, c'est supprimer le seul
endroit où le dosage était visible. (Constaté le 2026-09-26 : SKILL-151 est `shipped`,
`node tools/backlog/backlog.mjs list` — la contrainte d'ordre est satisfaite.)

⚠️ **Coût assumé, et déjà écrit dans le skill.** `commands/mature.md` prévient : « En
cas 0, le dosage cesse d'être overridable à la volée : demander un challenge sur un petit
lot devient un geste **avant** l'invocation, pas une réponse à une question. C'est le prix
du chemin nominal retrouvé, et il est écrit ici pour qu'il ne se re-litige pas au premier
agacement. » Retirer (iv) étend ce prix à **tous** les cas, pas seulement au cas 0.

### Le signal (i) — cross-repo

Il arme une gate bloquante dans **deux** skills :

- `commands/mature.md`, § Récap avant effets de bord — « (i) cross-repo — `<RACINE_CIBLE>`
  n'est pas le dépôt de la session » ;
- `commands/sdd-run-ticket.md`, Étape 5 — « Un **seul** signal arme cette gate à cette
  étape, et la liste est **fermée** : (i) cross-repo ».

Les deux portent la même clause : « Toute autre réponse, **y compris l'absence de
réponse** → arrêter. »

### Le régime nominal de l'utilisateur EST cross-repo

Les tickets `SKILL-NN` ont leur livrable dans `$HOME/.claude` (règle « où ouvrir le
ticket » du `CLAUDE.md` global : le repo propriétaire est celui où l'artefact est
versionné). L'utilisateur travaille depuis le repo d'un projet ; la cible est donc le
harnais. **Le signal (i) s'arme à 100 % de ce régime** : une fois au `/mature` du lot,
puis **une fois par ticket** au `/sdd-run-ticket`. Une passe de 4 tickets = **5 arrêts**,
tous sur une condition qui n'a rien d'anormal.

Une gate qui s'arme sur 100 % d'un régime n'est plus une gate : c'est un péage, auquel
on répond « oui » par réflexe — et c'est précisément ce qui la rend sans valeur le jour
où le dépôt est réellement le mauvais. (Même argument que celui retenu contre le faux
rouge du témoin de télémétrie, SKILL-146.)

### Le prédicat utile existe déjà dans le code, et il est jeté

`resolveTargetRoot(sessionRoot, id, repoFlag)` (`tools/sdd/preflight.mjs:141`) rend
`{ targetRoot, source }`, avec **`source` ∈ `flag` | `session` | `harness`** :

```js
if (repoFlag) {
  if (resolveTicket(repoFlag, id)) return { targetRoot: repoFlag, source: 'flag' };
  return null;
}
if (resolveTicket(sessionRoot, id)) return { targetRoot: sessionRoot, source: 'session' };
const harness = harnessRoot();
if (normalizePath(harness) !== normalizePath(sessionRoot) && resolveTicket(harness, id)) {
  return { targetRoot: harness, source: 'harness' };
}
return null;
```

Ligne 516 du même fichier, **seul `resolved.targetRoot` est lu**. `source` n'apparaît
nulle part ailleurs dans le fichier (constaté par grep le 2026-09-25) et **n'atteint
jamais le JSON** émis — le tableau des champs lus par le skill
(`commands/sdd-run-ticket.md:130`) ne le mentionne pas.

### ⚠️ Et le prédicat actuel est INVERSÉ par rapport au risque

Seules **deux racines** sont scannées sans `--repo` : la session, puis le harnais — et
**la session gagne, en silence** (lignes 148-152 ci-dessus). Donc :

| Cas | Résolution | Gate aujourd'hui |
|---|---|---|
| id présent **seulement** dans le harnais | **déterministe** — il n'est nulle part ailleurs | ⛔ **armée** |
| id présent dans les **deux** racines | **ambiguë** — la copie du harnais n'est jamais regardée | ✅ **aucune** (mode `same-repo`) |
| id nommé par `--repo` | **déclarée par l'utilisateur** | ⛔ **armée** — elle redemande ce qu'il vient d'écrire |

La gate s'arme exactement là où il n'y a rien à deviner, et se tait exactement là où il y
a une ambiguïté silencieuse. ⚠️ Le troisième cas est le motif du candidat de mémoire
`candidate-confirmation-apres-le-go` (n=2).

## Décision

**D1 — Le signal (iv) disparaît, sans remplaçant.** Le dosage de challenge (`/mature`
Étape 5.5) et la revue `none` (`/mature` Étape 6) deviennent des **décisions du skill**,
affichées au bandeau et appliquées dans le même tour. Il n'y a plus d'override à la volée :
un autre dosage se demande **avant** l'invocation (le « coût assumé » que `/mature` écrivait
déjà pour le cas 0 vaut désormais pour tous les cas). La lecture a posteriori est
[SKILL-151](specs/skill-151.md), déjà livrée (`tools/review-log/challenges.mjs`,
verbe `summary`).

> ⚠️ **Supersédé par SKILL-236** : borné à la dernière ligne du tableau — le prédicat
> reste, l'issue change : sans `--repo`, `resolve` échoue au lieu d'armer une gate.

**D2 — Le signal (i) change de prédicat : il s'arme sur un dépôt DEVINÉ, jamais sur un
dépôt différent.** Arbitrage utilisateur du 2026-09-25 (§ Matière) : « on pose une gate si
le repo a été deviné ». Forme 1 de la matière, la seule qui couvre la collision silencieuse :

| Cas | Après ce ticket |
|---|---|
| id trouvé seulement dans la session | aucune gate (inchangé) |
| id trouvé seulement dans `$HOME/.claude` | **aucune gate** — la résolution est déterministe ; le bandeau affiche `⚠️ CROSS-REPO` |
| id nommé par `--repo` | **aucune gate** — l'utilisateur a nommé le dépôt |
| id trouvé dans la session **et** dans `$HOME/.claude`, et ce sont deux dépôts git **distincts** | ⛔ **gate** — signal `(i) dépôt ambigu` ; la session reste retenue (comportement actuel), `oui` l'accepte, `--repo` est l'issue pour prendre l'autre |

⚠️ La condition « deux dépôts git distincts » n'est pas décorative : une session ouverte
dans un **worktree de `claude-config`** trouve le ticket dans son worktree **et** dans le
checkout `$HOME/.claude` — même dépôt, deux arbres. Sans elle, la gate s'armerait sur
chaque `SKILL-NN` lancé depuis un worktree de `claude-config`. La distinction réutilise le
critère que `determineMode` applique déjà (`git rev-parse --git-common-dir`,
`tools/sdd/preflight.mjs`).

> ⚠️ **Supersédé par SKILL-236** : borné à « la gate qui reste » — elle disparaît ; l'id
> résolu dans deux dépôts reste une `anomalie`, portée par l'échec de `resolve`.

**D3 — La gate qui reste est une ANOMALIE, plus une barrière.** Selon le prédicat D2 de
[SKILL-149](specs/skill-149.md) (`tools/sdd/points-d-arret.json`, `natures`), un id résolu
dans deux dépôts est un fait contraire à une précondition du chemin nominal (un id désigne
un ticket). Ses lignes y sont reclassées `anomalie`. Conséquence voulue : **après ce ticket,
aucune entrée `barriere` ne subsiste** dans l'inventaire, et c'est testé. La nature
`barriere` reste déclarée dans `natures` (T2 de SKILL-149 fixe les cinq `id`), avec
`arretePasseNonSurveillee: "oui"` — tranché, et cohérent avec le verbe de chaînage
([SKILL-153](specs/skill-153.md), D4 : la passe ne franchit aucun arrêt) : il n'existe plus
de barrière (T9d), et une barrière réintroduite arrêterait la passe comme les autres — son
retrait est une décision de spec, jamais une traversée par l'orchestrateur.

> ⚠️ **Supersédé par SKILL-236** : la section « La gate » disparaît des deux skills ; le
> bandeau reste seul, sans question.

**D4 — La section « La gate » survit dans les deux skills**, avec une liste fermée d'**un**
signal. Pas de mécanisme sans déclencheur (réserve du § Matière).

## Portée

> ⚠️ **Supersédé par SKILL-236** : borné au champ `ambiguous` (item 1) et aux gates
> qu'il armait (items 2 à 6) — le champ quitte le JSON, `resolve` échoue à sa place.

1. **`tools/sdd/preflight.mjs`** :
   - `resolveTargetRoot(sessionRoot, id, repoFlag)` reste une **fonction pure** (lecture
     de fichiers seule, aucun `git`) et rend `{ targetRoot, source, alsoInHarness }`. Sans
     `repoFlag`, elle cherche dans la session **et** dans le harnais (fin du
     court-circuit) ; `alsoInHarness` vaut `true` quand l'id est trouvé dans les deux, la
     garde existante `normalizePath(harness) !== normalizePath(sessionRoot)` étant
     conservée (session = harnais → `false`). La session reste retenue
     (`source: 'session'`). Avec `repoFlag`, `alsoInHarness` vaut `false`. Les cas (a)–(e)
     existants gardent leur `targetRoot` et leur `source`.
   - `mainResolve` calcule `ambiguous` : `true` si et seulement si `alsoInHarness` **et**
     que `gitCommonDir` rend une valeur pour les **deux** racines **et** que ces valeurs
     diffèrent. Un `gitCommonDir` illisible (session hors dépôt git) rend `false` — pas de
     repli sur la comparaison de chemins pour ce calcul-ci, contrairement à
     `determineMode`. Il émet deux clés de plus dans le JSON de `resolve` : `source` et
     `ambiguous`. Aucune autre clé ne change.
2. **`commands/sdd-run-ticket.md`** :
   - tableau « Champs lus du JSON » (Étape 1) : deux lignes, `source` et `ambiguous` ;
   - Étape 1.1 : la confirmation n'est plus « conditionnée au mode » ; elle l'est à
     `ambiguous`. Le reste du paragraphe (le bandeau toujours rendu, seule trace d'un
     changement de dépôt) est conservé ;
   - Étape 5, gate : le signal devient `(i) dépôt ambigu — <TICKET-ID> existe aussi dans
     <l'autre racine> ; <racine_cible> a été retenue`. La règle de réponse (`oui` →
     continuer, toute autre réponse → arrêter) est conservée, et la phrase « ce que `oui`
     autorise » dit : le cycle entier dans `<racine_cible>` ; l'autre copie par `--repo` ;
   - Règles strictes, fin de tour 2 (« Étape 5 — la gate, quand un signal l'arme ») :
     inchangée, elle reste vraie.
3. **`commands/mature.md`** :
   - Étape 1 : la phrase qui nomme les champs lus du JSON de `resolve` (`targetRoot`,
     `absoluteSpecPath`) nomme aussi `ambiguous`, et dit qu'il arme la gate du § Récap ;
   - § Récap : gate à **un** signal, `(i) dépôt ambigu` (même forme que ci-dessus, pour
     chaque id du lot où `ambiguous` vaut `true`) ; « Deux signaux l'arment » → « Un
     signal l'arme » ; puce `(iv)` de « Ce qu'« oui » autorise » retirée ; paragraphes
     « Le cas 0 sans proposition `none` est le chemin nominal », « Le cas 0 ne désarme que
     (iv) » et « Coût assumé » réécrits sur D1 (le chemin nominal n'a **aucune** question,
     quel que soit le dosage ; le coût assumé couvre tous les cas) ; le paragraphe « règle
     visuelle » garde sa propriété (marquage et armement indépendants) avec des
     illustrations qui existent encore — la ligne `Repo` marquée `⚠️ CROSS-REPO` qui
     n'arme rien en est une ;
   - Étape 5.5 § Dosage : « tu **proposes** … l'utilisateur peut **override** » →
     tu **décides**, le bandeau l'affiche ; le paragraphe « Le plancher n'est pas
     overridable » est réduit à ce qui reste vrai sans canal d'override (le plancher
     s'applique, sans exception) ; § Mesure : la phrase « n'est **pas** ancrée sur la gate
     ni sur aucun signal nommé … signal (iv) compris » perd la mention de (iv) mais garde
     « après le spawn » et « n'est **pas** ancrée sur la gate » (MAT62) ;
   - Étape 6 : la proposition `none` devient une décision affichée (variante de la ligne
     `Triplet` : `review none — § Portée doc-only : …`, sans le mot « proposition ») ; le
     paragraphe `<REVUE>` dit que `<REVUE>` vaut `none` quand le critère tient ; le tableau
     du régime de re-maturation parle de décision, plus de proposition ;
   - § Arguments (sans argument), Étapes 3, 4, 5 et 5.5 « Arbitrage » : les renvois « et la
     **réponse** à la gate quand elle y est armée » restent vrais et restent en place.
4. **`steps/cross-repo.md`**, § Variante cross-repo : le transcrit d'exemple ne montre plus
   de question (le bandeau part, le cycle enchaîne).
5. **`tools/sdd/points-d-arret.json`** : entrées des lignes `Procéder ?` et `→ arrêter.**`
   des deux skills passées en `anomalie`, motifs réécrits ; entrées des lignes supprimées
   retirées, lignes nouvelles attrapées par le filet classées (couverture T7 de
   SKILL-149) ; `natures[barriere].arretePasseNonSurveillee` → `"oui"`.
6. **Tests** (§ Tests) et **plafonds** : `PLAFOND_SKILL` et `PLAFOND_STEPS`
   (`__tests__/skill-size-ceiling-coherence.test.js`) re-mesurés **après rédaction
   définitive** et posés à la valeur atteinte (doctrine marge nulle du fichier), avec un
   commentaire daté — abaissés si le fichier a rétréci, **relevés** s'il a grossi (la
   Portée 2 ajoute des lignes pendant que la Portée 3 n'en retire qu'ailleurs), le
   commentaire nommant alors ce qui a été ajouté.
7. **Bandeaux de supersession** (`> ⚠️ **Supersédé par SKILL-150**`, forme de
   `__tests__/helpers/bandeau-supersession.js`) en tête de chaque section de spec livrée
   dont la décision sur (i) ou (iv) est remplacée. Liste constatée par
   `grep -ln "(iv) proposition overridable\|(i) cross-repo" specs/skill-*.md` —
   `skill-134.md`, `skill-139.md`, `skill-149.md` au 2026-09-26, à rejouer à
   l'implémentation, **en excluant** les specs non livrées que le grep ramène aussi
   (`skill-150.md` lui-même, `skill-153.md`) : un bandeau ne se pose que sur une spec
   `merged`/`shipped`. Dans `skill-149.md`, le bandeau vise § Décision (colonne de droite
   de `barriere`).

## Hors-scope

- Les arrêts sur anomalie existants (branche `main`, worktree sale, exit non nul,
  `found: false`, confirmations des Étapes 1.5 et 4 de `/sdd-run-ticket`) : inchangés.
- L'attente d'arbitrage de `/mature` Étape 3 et l'arbitrage des objections de challenge :
  des vraies demandes (SKILL-149, `arbitrage`), inchangées.
- `/send` : aucun signal de gate, rien à retirer.
- Le verbe de chaînage : [SKILL-153](specs/skill-153.md), qui consomme D3.
- Un sélecteur interactif « session ou harnais » en cas d'ambiguïté : `--repo` existe déjà.

## Tests

> ⚠️ **Supersédé par SKILL-236** : borné à P1 (inversé : code 1), aux assertions sur
> `ambiguous` (P2 à P7, retirées avec le champ), et aux tests de la gate (R2, R3, G2).

Convention du dépôt : chaque `it` neuf ou réécrit porte son commentaire `⚠️ Mutation
témoin :`, rejouée.

**`__tests__/sdd-preflight-coherence.test.js`**
- P1 — id dans la session **et** dans un harnais d'un autre dépôt git → `targetRoot` =
  session, `source: 'session'`, `ambiguous: true`.
- P2 — id dans un worktree de session **et** dans le harnais du **même** dépôt git →
  `ambiguous: false`.
- P3 — `repoFlag` fourni, id aussi dans la session → `ambiguous: false`, `source: 'flag'`.
- P4 — cas (a), (b), (e) existants : `ambiguous: false` ajouté aux assertions.
- P5 — `main(['resolve', …])` (cas (a) CLI) : le JSON porte `source` et `ambiguous`.
- P6 — le test existant « ne confond pas harness et session quand ils sont identiques »
  (`describe('resolveTargetRoot…')`) : `alsoInHarness: false` ajouté à ses assertions.
- P7 — id dans la session (hors dépôt git) **et** dans le harnais → `ambiguous: false`.

**`__tests__/recap-bandeau-gate-coherence.test.js`** — `SIGNAUX_MATURE` et `SIGNAUX_SDD`
valent `[['i', /^dépôt ambigu$/]]`. Réécrits sur cette base : R2 (titre « UN signal »,
témoin « deuxième signal »), R3, R6 (le transcrit de `steps/cross-repo.md` ne porte plus
`Procéder ?` ni `[utilisateur] oui`), R8 (Étape 1.1 : conditionnée à `ambiguous`), R140.1,
R140.2 (« Un signal l'arme »), R141.1, R141.3, R141.4, R142.1, R142.2. Retirés, parce
qu'ils gardent (iv) : le `it` de R4 intitulé « l'override de (iv) ARRÊTE la passe… »,
R139.1–4, R140.5, et la partie (iv) de R142.2 (puce `⛔ … plancher`). Nouveaux :
- G1 — la chaîne `(iv)` est absente de `commands/mature.md` et de
  `commands/sdd-run-ticket.md`.
- G2 — la prose du signal `(i)` des deux skills nomme les **deux** racines et `--repo`.
- G3 — un bandeau de supersession par site de la Portée 7 (`estBandeauDe(ligne,
  'SKILL-150')`, `__tests__/helpers/bandeau-supersession.js`), **une assertion par site**,
  sur le modèle de R141.5.

**`__tests__/mature-skill-coherence.test.js`** — MAT45 (Étape 6 : `/propose/` → la
décision), MAT46 (variante `none` de la ligne `Triplet`), MAT59 (plancher sans canal
d'override) réécrits ; MAT62 reste vert sans retouche d'assertion.

**`__tests__/points-d-arret-coherence.test.js`**
- T9a réécrit : les lignes `Procéder ?` du § Récap de `mature.md` et de l'Étape 5 de
  `sdd-run-ticket.md` sont `anomalie`, et leur section porte `(i) dépôt ambigu`.
- T9d nouveau : **aucune** entrée de `points` n'a la nature `barriere`.
- T2 : `barriere` → `arretePasseNonSurveillee: "oui"`.

**`__tests__/sdd-turn-boundaries-coherence.test.js`** L147 (`Procéder ?` dans l'Étape 5) :
reste vert, sans retouche.

**`__tests__/assertion-fenetre-coherence.test.js`** : `SITES_CONNUS` ajusté aux
occurrences supprimées de `mature-skill-coherence` (F5 « aucune entrée périmée »).

## Vérification

Dans le worktree de `claude-config` (hors arborescence, `node_modules/` gitignoré :
`npm install` est un préalable, `CLAUDE.md` global § Environnement de test) :

```bash
node -e "console.log(require.resolve('vitest/package.json'))" || npm install
npx vitest run __tests__/sdd-preflight-coherence.test.js __tests__/recap-bandeau-gate-coherence.test.js __tests__/points-d-arret-coherence.test.js __tests__/mature-skill-coherence.test.js
npm test
node -e "const p=require('./tools/sdd/points-d-arret.json').points;console.log(p.filter(x=>x.nature==='barriere').length)"
```

La dernière commande doit afficher `0`.

## Matière pour la maturation (non arbitrée)

**Arbitrage utilisateur du 2026-09-25, à respecter** : « on pose une gate si le repo a
été deviné. Dans le cas des skills, c'est évident que c'est sur un autre repo, et c'est
mon seul cas d'utilisation cross-repo, j'insiste. » ⛔ Le but n'est donc **pas** de
supprimer la gate cross-repo, mais de la faire porter sur le bon prédicat.

**Pistes, à vérifier avant de prescrire — aucune n'a été ouverte.**

- Faire remonter `source` dans le JSON de `preflight.mjs`, puis l'ajouter au tableau des
  champs de `commands/sdd-run-ticket.md:130`. ⚠️ Ce tableau se dit exhaustif : un champ
  ajouté sans y être inscrit sera invisible au lecteur du skill.
- Le prédicat d'armement à trancher — **une seule forme**, pas un cumul :
  1. armer sur `source === 'harness'` **et** collision (l'id existe aussi dans la
     session) — c'est-à-dire sur l'ambiguïté réelle ; ⚠️ mais `resolveTargetRoot`
     **court-circuite** dès qu'il trouve dans la session : il faudrait le faire chercher
     dans les deux racines pour pouvoir détecter la collision. Ce n'est plus un simple
     passe-plat de champ, c'est un changement de la fonction de résolution ;
  2. ne plus armer sur `source === 'flag'` (l'utilisateur a nommé le dépôt) et garder
     l'armement sur `'harness'` — le plus petit changement, mais il ne rend **aucun**
     des 5 arrêts de la passe SKILL-NN, puisque ceux-là sont tous en `'harness'` ;
  3. ne plus armer du tout sur `'harness'` ni `'flag'`, le bandeau (toujours rendu)
     restant la seule trace. ⚠️ C'est ce que l'arbitrage utilisateur demande en pratique
     pour son usage — mais il faut dire alors **ce qui reste** pour couvrir un dépôt
     réellement inattendu, et la collision silencieuse ci-dessus.
  ⛔ Ne pas retenir la forme 3 sans avoir répondu à sa réserve : le motif d'origine de la
  gate (un changement de dépôt ne doit jamais être silencieux) est adossé à un dommage
  réel — cf. `candidate-maturation-prescrit-sans-verifier-le-depot-cible` (**n=7**) et
  `candidate-implementeur-ecrit-dans-le-checkout-live`.
- **Les deux skills, ou un seul ?** Le signal (i) de `/mature` et celui de
  `/sdd-run-ticket` sont écrits séparément, dans deux listes déclarées **fermées**. Les
  changer d'un côté seulement laisserait la passe s'arrêter quand même. Greper les deux,
  et vérifier s'il existe un test de cohérence qui lie ces listes.
- ⚠️ **Le signal (iv) EST dans ce ticket** (§ Problème). Il est indépendant du dépôt, donc
  le retirer touche `/mature` seul — mais les deux retraits doivent sortir **ensemble** :
  livrer (i) sans (iv) laisserait `/mature` interroger l'utilisateur en même-repo, ce qui
  est précisément ce qu'il refuse.
- **Que devient la section « La gate » une fois les deux signaux retirés ?** Les deux
  skills la décrivent longuement (armement, liste fermée, « ce qu'`oui` autorise, signal
  par signal », override qui fait rejouer la gate). ⛔ Ne pas laisser une section vide ni
  un mécanisme sans déclencheur : soit elle disparaît entièrement, soit elle devient un
  garde explicite (« la liste des signaux est vide, et c'est voulu »). ⚠️ Un mécanisme
  conservé sans déclencheur est exactement ce que
  `candidate-extraction-publiee-sans-garde-de-derive` décrit.
- **⛔ Les tests de cohérence existants scannent ces sections.**
  `__tests__/recap-bandeau-gate-coherence.test.js` porte « gate » dans son nom même, et
  `__tests__/helpers/bandeau-supersession.js` l'accompagne. Les ouvrir **avant** d'écrire
  la portée : ils énoncent probablement des invariants sur l'existence de la gate, qui
  deviendraient faux. Même chose pour `__tests__/assertion-fenetre-coherence.test.js`.

**Ce que ce ticket ne doit pas faire** : toucher aux arrêts **sur anomalie** (branche
`main`, worktree sale, exit non nul, `found: false`). Ils ne sont pas des barrières de
conception, et leur classement est l'objet de [SKILL-149](specs/skill-149.md).

## Challenge

Maturation du 2026-09-26, cas 2 (challengers vierges archi · sceptique). Objections
dédoublonnées, arbitrées par l'utilisateur en un lot (« ok » sur les issues proposées).

- **Titre et § Problème contredisent D2/D4** (« aucune gate ne subsiste ») → **révisée** :
  titre changé, bandeau d'amendement en tête du § Problème.
- **§ Problème : SKILL-151 « avant ou avec », alors que livré** → **révisée** : constat ajouté.
- **`resolveTargetRoot` pure appellerait `git` ; hors dépôt git, faux `ambiguous`** →
  **révisée** : la fonction rend `alsoInHarness`, `mainResolve` calcule `ambiguous`
  (`false` si un `gitCommonDir` est illisible) ; tests P6, P7.
- **`/mature` Étape 1 ne déclare pas lire `ambiguous`** → **révisée** (Portée 3).
- **`barriere → "non"` contredit SKILL-153 D4** → **révisée** : `"oui"`, motif en D3.
- **G1 non mécanisable** → **révisée** : `(iv)` absent des deux skills.
- **Aucun test des bandeaux de supersession** → **révisée** : G3, une assertion par site.
- **Le grep de la Portée 7 ramène `skill-150.md`** → **révisée** : exclusion des specs non
  livrées.
- **`PLAFOND_SKILL` peut monter** → **révisée** : re-mesure, abaissé ou relevé, commentaire daté.
- **Test « session = harnais » non repris** → **révisée** : P6.
- **« R4 L602 » désigne un test par sa ligne** → **révisée** : désigné par son titre.
