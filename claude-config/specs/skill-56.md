---
id: SKILL-56
title: shaReachableFromBranch : atteignabilite des ref de findings, et schema deduplique
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-23
---

# SKILL-56

## Problème

Ce ticket ferme **trois escalades E1** ouvertes le 2026-08-22 : les findings 8 et 9 de
la gate de SKILL-46, et le finding 1 de la gate de SKILL-53. Elles se tiennent, et
c'est pourquoi elles sont traitées ensemble.

### 1. `verifyRef` mesure l'existence, pas la livraison

SKILL-46 a livré `verifyRef` (`tools/review-log/write.mjs`) : chaque `ref` de finding
en disposition `corrigé` est vérifié par `git rev-parse --verify --quiet <ref>^{commit}`,
et le constat est posé dans `refVerified`.

Un relecteur a **reproduit en réel** que ce contrôle ne voit pas le défaut visé : un
commit rendu orphelin par `git rebase` **survit dans la base d'objets** (protégé par le
reflog), donc `rev-parse --verify` sort en 0 et `refVerified` vaut `true` — sur le `ref`
mort que SKILL-46 existait précisément pour signaler. Dépôt jetable : commit `5035911`
sur `feat`, `main` avance, `git rebase main` → `8614dde` ; `verifyRef` sur `5035911`
rend `{"verified": true}`.

⛔ **Ne pas conclure que `verifyRef` est à jeter.** Il répond correctement à la question
qu'il pose (« ce `ref` existe-t-il ? ») et attrape un SHA inventé ou mal recopié. Ce qui
manque est une **seconde** question, distincte : « ce `ref` désigne-t-il quelque chose
qui a été livré ? »

### 2. Le `ref` d'un finding est relevé **avant** le rebase — vérifié

SKILL-46 a corrigé le moment du relevé de `<sha_final>` (Étape 6.7 : après le rebase de
`/send`, qui réécrit tous les commits de la branche). Il n'a **rien dit des `ref` de
findings**, qui viennent du registre de l'Étape 6.6 — donc d'avant `/send`. Dans le cas
nominal, ils sont pré-rebase, donc morts au moment où l'Étape 6.8 les persiste.

Constaté sur le cycle **SKILL-46 lui-même**, le 2026-08-22 : son `/send` a réécrit les
trois commits de la branche (`7500d50` → `c36ba6b`, `055afe0` → `47b85b8`).
L'orchestrateur a re-dérivé les `ref` à la main avant d'appeler l'écrivain — geste que
**rien ne prescrit** : le prochain orchestrateur passera les SHA pré-rebase, et
`refVerified` dira `true` dessus.

⚠️ **SKILL-46 a déjà arbitré contre le re-mapping manuel**, et cet arbitrage tient :

> ⛔ **Ne pas faire re-mapper les SHA d'avant/après rebase par l'orchestrateur.**
> Envisagé, écarté : il faudrait rapprocher les SHA annoncés par l'implémenteur de la
> plage post-rebase par sujet de commit. C'est faisable, mais c'est **encore** de la
> discipline manuelle, sur le geste qui a déjà échoué une fois. Si l'écrivain signale
> les `ref` morts, ce travail perd son objet.

Ce ticket ne rouvre pas cet arbitrage. Il fait ce que la citation annonce : **l'écrivain
signale**. Le `ref` pré-rebase reste ce qu'il est, et l'enregistrement dit qu'il ne
désigne plus rien de livré.

### 3. Le schéma de l'enregistrement existe en double, et les deux copies ont vieilli

`refVerified` est dans les fichiers de cycle depuis SKILL-46, et dans **aucun** des deux
documents qui décrivent le schéma :

| Document | Ce qu'il dit de lui-même |
|---|---|
| `specs/skill-29.md`:181 | « Schéma du fichier (**figé par ce ticket**) » |
| `~/sdd-metrics/README.md`:35 | « Schéma (**figé par SKILL-29**) » |

Un ticket a ajouté un champ ; les deux copies se sont périmées **en silence**. C'est,
au niveau documentaire, le défaut que l'en-tête de `write.mjs` interdit au niveau du
code — et que la gate de SKILL-46 a justement relevé sur `verifyRef`/`verifySha`
(finding 6) : « Réutilisation, pas réimplémentation … doit exister à UN SEUL endroit ;
une seconde implémentation dériverait ».

### 4. Personne ne portait la mesure — c'est ce ticket

La condition de retrait réécrite par SKILL-53 nomme le champ manquant
(`shaReachableFromBranch`) et renvoie à SKILL-46 pour l'instrumenter. SKILL-46 est
`shipped` et son § Hors-scope réserve nommément ce contrôle à SKILL-53. **Renvoi
circulaire** : aucun ticket ouvert ne portait le champ, donc la condition de retrait ne
pouvait jamais devenir applicable. Ce ticket est le propriétaire désigné par
l'arbitrage du 2026-08-23.

## Décision

**Quatre gestes.** Arbitrage utilisateur du 2026-08-23 (option 1 pour l'atteignabilité,
option 3 pour le schéma).

### 1. Le champ `shaReachableFromBranch` — le geste qui compte

Dans `tools/review-log/write.mjs`, à côté de `verifyRef` : pour chaque `ref` de finding
en disposition `corrigé`, constater qu'il est **atteignable depuis `main` du dépôt
cible** — typiquement `git merge-base --is-ancestor <ref> main`, code 0 = atteignable.

**Pourquoi `main`, et pourquoi ça marche.** L'Étape 6.8 s'exécute **après** l'Étape 6.7,
donc après le fast-forward de `/send` : les commits réellement livrés **sont** ancêtres
de `main` au moment où l'écrivain tourne. Un `ref` pré-rebase, lui, ne l'est pas — c'est
exactement la discrimination qui manque.

⛔ **Jamais bloquant.** La doctrine de l'écrivain ne bouge pas : « il enregistre des
`null` **avec leurs motifs**. L'absence de mesure est une mesure. » Un `ref`
invérifiable (dépôt absent, git indisponible, `main` introuvable) donne `null` **et son
motif dans `unmeasured`** — c'est le finding 1 de la gate de SKILL-46, corrigé, et il ne
doit pas être re-cassé par le champ neuf.

⚠️ **`shaReachableFromBranch` s'ajoute à `refVerified`, il ne le remplace pas.** Les deux
se lisent ensemble, et c'est la combinaison qui porte l'information :

| `refVerified` | `shaReachableFromBranch` | Lecture |
|---|---|---|
| `true` | `true` | nominal — le `ref` désigne un commit livré |
| `true` | `false` | **le cas visé** : le commit existe mais n'a pas été livré (réécrit par un rebase, ou emprunté à une autre branche) |
| `false` | `false` | SHA inventé ou mal recopié (déjà attrapé par SKILL-46) |

⛔ **Ne pas étendre le contrôle au `--sha` principal.** Deux raisons, et la seconde est
la vraie : `<sha_final>` est déjà relevé **après** le rebase depuis SKILL-46, donc
atteignable par construction ; et surtout, l'atteignabilité **ne discrimine pas** le
défaut que l'Étape 6.8 redoute pour lui — « un `<sha_final>` emprunté au ticket voisin
passe tous les contrôles ». Le SHA du voisin est lui aussi ancêtre de `main`. Ce
défaut-là reste ouvert, et ce ticket ne prétend pas le fermer.

### 2. Le skill dit que le `ref` d'un finding est relevé avant le rebase

Une phrase à l'Étape 6.8, là où les `--finding` sont décrits : le `ref` vient du
registre de l'Étape 6.6, donc d'avant le rebase de `/send` ; il peut ne plus désigner
le commit livré, et c'est `shaReachableFromBranch` qui le constate.

⛔ **Ne pas prescrire de re-mapping** (§ Problème 2) : l'arbitrage de SKILL-46 tient, et
le contredire ici réintroduirait la discipline manuelle qu'il a écartée. On **décrit**
correctement ce que le champ vaut, on ne change pas le geste.

### 3. Le schéma cesse d'exister en double

- `specs/skill-29.md` § Schéma : ajouter `refVerified` **et** `shaReachableFromBranch`
  au bloc JSON de référence et à la liste des champs. C'est la **seule** description
  normative.
- `~/sdd-metrics/README.md` § Schéma : remplacer le schéma recopié par un **pointeur**
  vers `specs/skill-29.md` de `claude-config`.

⛔ **Aucune commande `git` mutante dans `~/sdd-metrics`**, y compris `add` et `commit` —
la règle du skill est absolue et 10 à 15 sessions y tournent en parallèle. L'édition du
README atterrit dans l'arbre de travail et partira au commit **groupé de
l'utilisateur** : c'est le fonctionnement normal de ce dépôt, pas un oubli. ⛔ Ne pas
« réparer » cet état, ne pas le signaler comme un échec.

### 4. Les trois escalades sont closes, et le renvoi cesse d'être circulaire

- `specs/skill-46.md` § Escalades : les E1 des findings 8 et 9 portent leur **clôture**
  et le renvoi vers ce ticket.
- `specs/skill-53.md` § Escalades : l'E1 du finding 1 porte sa clôture et le renvoi.
- `commands/sdd-run-ticket.md` § *Doctrine de frontière de session* : le prérequis de
  mesure de SKILL-53 disait que le champ **n'existe pas encore**. Il existe désormais.
  Réécrire cette phrase — et **elle seule** — pour dire que la mesure est disponible et
  que la condition attend maintenant une **population** de cycles, pas un instrument.

  ⚠️ **Amendée par [[SKILL-77]] (2026-08-27)** — cette puce n'est plus vraie : le skill
  livré ne dit plus que la condition de retrait attend une population de cycles, cette
  phrase a été retirée de `commands/sdd-run-ticket.md` (voir `specs/skill-77.md` §
  Correction attendue). La puce ci-dessus n'est pas réécrite : elle reste ce que ce
  ticket avait décidé et livré à sa date. Bandeau posé par [[SKILL-81]] (arbitrage du
  2026-08-28).

⚠️ **C'est le geste le plus facile à rater du ticket.** Livrer le champ sans amender la
doctrine laisserait le skill affirmer qu'une mesure manque alors qu'elle est là — le
symétrique exact du défaut que SKILL-53 a corrigé. ⛔ Ne pas en profiter pour retoucher
le reste de la doctrine (motifs de fidélité, motif économique, chiffre « 3 à 5 »,
déclencheur de retrait) : ils viennent d'être arbitrés et ne sont pas rouverts.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `tools/review-log/write.mjs` | **SKILL-29** | `shaReachableFromBranch`, jamais bloquant, motif dans `unmeasured` (D1) |
| `__tests__/review-log-write-coherence.test.js` | **SKILL-29** | cas de test du nouveau contrôle |
| `specs/skill-29.md` | **SKILL-29** | § Schéma : les deux champs manquants (D3) |
| `~/sdd-metrics/README.md` | — (**hors dépôt**) | § Schéma → pointeur (D3) |
| `commands/sdd-run-ticket.md` | — | Étape 6.8 : le `ref` est pré-rebase (D2) · § Doctrine : le champ existe désormais (D4) |
| `__tests__/session-boundary-coherence.test.js` | **SKILL-28** | l'assertion du prérequis suit la phrase réécrite |
| `specs/skill-46.md` · `specs/skill-53.md` | **SKILL-46 · SKILL-53** | § Escalades : clôtures (D4) |
| `__tests__/skill-size-ceiling-coherence.test.js` | **SKILL-27** | re-mesure de `PLAFOND_SKILL` si franchi. Bornée à la constante et son commentaire |

### ✅ Autorisations écrites

Données ici pour **SKILL-29** (`write.mjs`, son test, `specs/skill-29.md`), **SKILL-28**
(`session-boundary-coherence.test.js`), **SKILL-46** et **SKILL-53** (leurs § Escalades **seuls**),
et **SKILL-27** (`skill-size-ceiling-coherence.test.js`, bornée à la constante), toutes bornées
aux gestes du tableau.

⚠️ **Le schéma de l'enregistrement change** : un champ s'ajoute. ⛔ **Ne casser aucun
champ existant** — les enregistrements déjà écrits doivent rester lisibles, et rien ne
les réécrit. Si le geste demande de migrer les fichiers existants : **arrêter et
signaler**.

⚠️ **D7 — surfaces intouchables** : la sortie JSON de `preflight.mjs`, le contrat d'appel
de `/send`, les hooks backlog, les agent-defs et leur générateur. Aucune ne bouge.
`write.mjs` **n'est pas** `preflight.mjs`.

⚠️ **Plafond** : `PLAFOND_SKILL` est sans marge — franchi → re-mesurer avec `mesure()`,
poser la valeur sans marge, dater et attribuer à SKILL-56 ; non franchi → ne rien
toucher, ⛔ **jamais baisser** (plafond de non-régression, pas une cible).
`PLAFOND_PROMPTS` ne bouge pas : rien n'est écrit dans `prompts/`.

⛔ **Ne jamais commiter dans `~/sdd-metrics`** ni y lancer un `git` mutant, y compris
pour tester (D3).

**Commit scopé, obligatoire** — `--only` sur les chemins nommés. `$HOME/.claude` est un
checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **Faire re-mapper les SHA pré/post-rebase par l'orchestrateur** : arbitrage de
  SKILL-46, maintenu (§ Problème 2, § Décision 2).
- **Détecter un `<sha_final>` emprunté au ticket voisin** : l'atteignabilité ne
  discrimine pas ce cas (§ Décision 1). Le défaut reste ouvert, sans ticket aujourd'hui.
- **Réécrire les enregistrements existants** : la mesure passée reste ce qu'elle est.
- **Retirer la doctrine de frontière de session** : la mesure devient disponible, la
  **population** ne l'est pas. ⛔ Ne pas confondre « la condition est applicable » et
  « la condition est satisfaite ».
- **Toucher au reste de la doctrine** (motifs de fidélité, motif économique, « 3 à 5 »,
  déclencheur de retrait) : arbitrés par SKILL-53, non rouverts.
- **Analyser les mesures** : hors-scope de l'épic `prompt-hors-skill`, traité ailleurs.
- **Renommer `refVerified`** : il mesure correctement ce qu'il annonce une fois le
  second champ à côté (§ Décision 1, tableau de lecture).

## Tests

Dans `__tests__/review-log-write-coherence.test.js` :

- **Un `ref` atteignable depuis `main`** → constat positif. Mutation-témoin : passer un
  SHA d'un commit existant mais **non ancêtre** de `main` → le constat bascule, **et la
  commande sort toujours en 0**.
- **Le cas central, monté pour de vrai** : un dépôt jetable où une branche est rebasée,
  puis le SHA **pré-rebase** est passé en `ref`. Attendu : `refVerified: true` **et**
  `shaReachableFromBranch: false`. ⚠️ C'est l'assertion qui porte le ticket — sans
  rebase réel, on ne teste que le cas facile (SHA inventé), qui était déjà couvert.
- **Un `ref` invérifiable ne fait pas échouer l'écrivain** — mutation-témoin : rendre le
  contrôle bloquant → rouge. ⚠️ Garde la doctrine « l'absence de mesure est une mesure ».
- **Un `null` porte son motif dans `unmeasured`** — mutation-témoin : jeter le motif →
  rouge. C'est le finding 1 de la gate de SKILL-46 ; il ne doit pas se rouvrir.
- **Les dispositions sans SHA** (`E1`, `E3`) et **`E2`** ne sont pas vérifiées comme des
  SHA — mutation-témoin : les inclure → rouge.
- **Les champs existants sont inchangés** : les assertions actuelles restent vertes **au
  même compte**.

Sur le skill et `__tests__/session-boundary-coherence.test.js` :

- **L'Étape 6.8 dit que le `ref` est relevé avant le rebase** — mutation-témoin : le
  retirer → rouge.
- **Le prérequis de mesure dit que le champ existe** — mutation-témoin : remettre « ce
  champ n'existe pas encore » → rouge.
- **Le déclencheur de retrait et les motifs (fidélité, économique) sont inchangés** :
  leurs assertions restent vertes **au même compte**. ⚠️ Un rouge ici signifie que la
  portée a débordé sur ce que SKILL-53 vient d'arbitrer.

Sur le schéma :

- **`specs/skill-29.md` nomme les deux champs** — mutation-témoin : en retirer un →
  rouge. ⚠️ Assertion **scopée au § Schéma**, échec explicite si l'ancre manque.
- ⛔ **Aucune assertion sur `~/sdd-metrics/README.md`** : ce fichier est hors du dépôt,
  son état dépend d'un commit de l'utilisateur, et un test qui le lit rougirait sur une
  machine neuve. Sa vérification est **manuelle** (§ Vérification 5).

### ⛔ Comment écrire ces mutations-témoins

1. ⛔ Pas de `.*` en mode `s` reliant deux ancres éloignées.
2. ⛔ Pas d'`includes` qu'un titre de section suffit à satisfaire.
3. ⛔ Pas d'assertion satisfaite par de la prose préexistante : scoper l'extraction à la
   section, échec explicite si l'ancre manque.
4. ⛔ Pas de fenêtre glissante en octets : ancrer sur des délimiteurs littéraux.

⚠️ Le skill est **dur-wrappé à ~78 colonnes** : tester sur du texte **aplati**, ou garder
la phrase-clé sur une seule ligne source. ⚠️ **Utiliser le helper partagé**
`__tests__/helpers/prompt-blocks.js` (`extractSection`, `readNormalized`) — ⛔ ne pas en
réimplémenter une copie : c'est le finding 9 de la gate de SKILL-49 et le finding 10 de
celle de SKILL-53.

⚠️ Chaque mutation est appliquée **réellement**, le rouge constaté, puis révoquée par
l'édition inverse. ⛔ Jamais par `git checkout -- <fichier>`.

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence et gitignore
`node_modules/` : `npm install` y est un préalable **explicite**.

## Vérification

1. **Rouge d'abord** pour chaque assertion nommée au § Tests.
2. **Le cas central est monté en réel** : un dépôt jetable, une branche rebasée, le SHA
   pré-rebase passé en `ref` → `refVerified: true`, `shaReachableFromBranch: false`,
   sortie **0**. Le constater en lançant l'écrivain, pas en le déduisant.
3. **Le contrôle n'est jamais bloquant** et **aucun `null` n'est écrit sans motif** :
   ouvrir l'enregistrement produit et le constater.
4. **Un enregistrement d'avant ce ticket reste lisible** — en ouvrir au moins un et
   constater qu'aucun champ n'a disparu.
5. **Le README de `~/sdd-metrics` ne recopie plus le schéma** : le lire et constater
   qu'il pointe. ⛔ Vérifier aussi qu'**aucun `git` mutant** n'y a été lancé — le dépôt
   doit être exactement dans l'état où il était, aux fichiers modifiés près.
6. **La doctrine ne dit plus que la mesure manque**, et le reste de la section est
   **mot pour mot** ce que SKILL-53 a livré.
7. **`PLAFOND_SKILL`** re-mesuré si et seulement si franchi ; jamais baissé.
   `PLAFOND_PROMPTS` inchangé.
8. **La suite entière est verte** et **le commit est scopé** aux chemins du § Portée —
   `--only`, checkout vivant : ni `stash` ni `clean`.

## Escalades (D10)

### E1 — Finding 2 de la gate
→ Traitée par SKILL-77 (2026-08-27).

**Ce que la gate a trouvé.** Les trois relecteurs ont remonté la même contradiction,
interne au § « Doctrine de frontière de session » de `commands/sdd-run-ticket.md` tel
que ce ticket le réécrit :

- la phrase livrée dit « Le champ qui manquait : que le **`<sha_final>`** persisté à
  l'Étape 6.8 soit atteignable depuis la branche du ticket concerné … **Ce champ existe
  désormais** », puis conclut « la condition de retrait attend une **population de
  cycles**, pas un instrument » ;
- or le champ livré, `shaReachableFromBranch`, porte sur les **`ref` de findings**,
  jamais sur `<sha_final>` — c'est le ⛔ explicite de la § Décision 1 de ce ticket, et
  la phrase l'admet elle-même trois lignes plus bas ;
- et le **déclencheur de retrait**, laissé intact deux lignes après, est formulé sur
  `<sha_final>` : « retirer la doctrine si … le `<sha_final>` reste atteignable depuis
  la branche du ticket concerné … Ce constat se fait sur les fichiers de cycle ».

Conséquence mesurable : l'opérateur qui appliquera cette procédure ouvrira
`~/sdd-metrics/cycles/*.json` et n'y trouvera **aucune** atteignabilité de
`<sha_final>`. Soit il reste bloqué, soit il lit `findings[].shaReachableFromBranch` à
sa place — une autre quantité, absente des cycles sans finding `corrigé` — et retire la
doctrine sur la mauvaise preuve. C'est le symétrique exact du défaut que SKILL-53 avait
corrigé sur `shaVerified`/`controls`.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Les deux issues sortent de son
périmètre, et ce ticket-ci les lui ferme toutes deux :

- étendre `shaReachableFromBranch` à `<sha_final>` rouvrirait le ⛔ de la § Décision 1 ;
- réécrire le déclencheur de retrait est nommément **hors-scope** (« Toucher au reste de
  la doctrine … déclencheur de retrait : arbitrés par SKILL-53, non rouverts »).

Or la § Décision 4 du **même** ticket lui demande d'écrire que la condition « attend une
population de cycles, pas un instrument » — ce qui n'est vrai que si le déclencheur
porte sur ce que le champ mesure réellement. **Deux décisions du même ticket se
contredisent sur le texte à produire.** C'est un arbitrage sur le *quoi*, pas sur le
*comment*.

**Issues possibles, non tranchées.**

1. **Étendre la mesure** : un second champ portant l'atteignabilité de `<sha_final>`
   lui-même, ce qui rendrait le déclencheur applicable tel quel. Rouvre la § Décision 1.
2. **Réécrire le déclencheur** pour qu'il porte sur ce qui est mesuré (les `ref` de
   findings), en assumant que ce n'est pas le défaut d'origine que SKILL-53 visait.
   Rouvre un arbitrage de SKILL-53.
3. **Reformuler la § Décision 4 seule** : dire que l'instrument existe *pour son objet
   propre* mais que la condition de retrait, elle, reste **non applicable** faute
   d'instrument sur `<sha_final>` — c'est-à-dire retirer « attend une population de
   cycles, pas un instrument ». Ne rouvre rien, mais laisse la doctrine sans horizon de
   retrait.

⛔ Aucune de ces trois n'est retenue ici : le choix appartient à l'utilisateur.
