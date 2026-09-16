---
id: SKILL-28
title: Doctrine de frontiere de session dans /sdd-run-ticket, avec sa condition de retrait
type: ticket
status: shipped
priority: should
epic: prompt-hors-skill
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-22
---

# SKILL-28

## Problème

L'épic a mesuré une dégradation du prompt d'implémenteur à partir du **10ᵉ lancement**
d'une même session, et conclu que la cause n'était pas la compaction mais la
**distance** entre l'injection du template et sa recopie. Rien, aujourd'hui, ne dit à
un orchestrateur d'arrêter d'enchaîner les tickets dans une session qui s'allonge.

### La doctrine n'existe nulle part — ce ticket l'écrit, il ne la déplace pas

Vérifié avant rédaction : ni le `CLAUDE.md` global, ni `commands/sdd-run-ticket.md`
ne portent de règle de frontière de session. Le seul « par vagues » du skill
(§ *Note sur les agents parallèles*) traite d'un **autre** sujet — les tickets qui
partagent des fixtures soumises à un test de cohérence — et ne dit rien du nombre de
lancements ni de la longueur de session.

C4 de l'épic (*« objection partiellement juste »*) n'a donc pas arbitré un
déplacement : il a écarté un **emplacement candidat**, le `CLAUDE.md` global, « payé
par tous les projets », au profit du skill — « seul endroit dont l'audience est
concernée et déjà chargé quand la règle s'applique ».

### ⚠️ Ce qui a changé sous la doctrine : sa cause mesurée est morte

La dégradation observée était celle d'un prompt **recopié** : il perdait 30 % de sa
masse, dont la section « Si tu es repris avec des findings ». Cette recopie n'existe
plus depuis SKILL-25. Mesure, sur le cycle SKILL-26 du 2026-08-22 :

| | Avant (baseline, spawn 0) | Aujourd'hui |
|---|---|---|
| `prompt.length` | 12 203 | **729** |
| `prompt.sections` | les 9 à `true` | les 9 à **`false`** |

Les sections ne sont plus dans le prompt : elles sont dans `prompts/impl-*.md`, que le
sous-agent lit lui-même. Un prompt de 729 caractères qui ne porte que des variables
**n'a plus de masse à perdre**. Écrire la doctrine en la fondant sur la mesure de
l'épic serait donc écrire une règle dont la justification est déjà périmée — et c'est
exactement l'objection que C4 anticipe (« personne ne repasse la retirer quand la
cause est morte »).

### Ce qui reste réellement à l'attention — le fondement honnête

La forme C a retiré la recopie **des templates**. Elle n'a pas retiré la boucle : par
ticket, l'orchestrateur tient encore trois temps (Étapes 6 → 6.1-6.4 → 6.5), et il
lui reste des gestes qu'aucun fichier ne porte à sa place :

1. **L'Étape 6.8 persiste des valeurs sur disque.** Le skill s'en avertit lui-même :
   « un `<sha_final>` emprunté au ticket voisin passe tous les contrôles (les deux SHA
   existent dans le même dépôt) et reste faux pour toujours ». C'est le seul geste du
   cycle dont l'erreur est **irrattrapable et silencieuse**.
2. **Le rattachement des notifications au bon ticket**, quand plusieurs implémenteurs
   tournent en background.
3. **Le registre** (Étape 6.6) : `R`, `U`, l'attribution, le contrôle des `corrigé
   (<sha>)`.
4. **Le skill que la chaîne modifie sous elle.** L'épic le nomme « risque de conduite » :
   après une intégration, la copie en contexte de l'orchestrateur ne correspond plus au
   disque. Constaté en réel le 2026-08-22 — le `/send` de SKILL-26 a remplacé
   `commands/sdd-run-ticket.md` dans le checkout live au milieu de la session qui
   l'exécutait.

Aucun de ces quatre points ne dépend d'une recopie de template. Tous dépendent de la
longueur de la session.

### Portée réelle de la règle, mesurée

Baseline commité (`~/sdd-metrics/baseline/2026-08-17-transcripts.json`, 38 sessions
portant 108 lancements) — distribution du nombre de lancements par session :

| lancements | 1 | 2 | 3 | 4 | 6 | 9 | 10 | 18 |
|---|---|---|---|---|---|---|---|---|
| sessions | 18 | 7 | 5 | 3 | 2 | 1 | 1 | 1 |

Médiane **2**, maximum **18**. **33 sessions sur 38 (87 %) tiennent déjà sous 5
lancements.** La doctrine ne mord donc que sur 5 sessions, dont 2 au-delà de 10 — et
la dégradation elle-même n'a été observée que sur **une** (C12 : « la mesure est n=1 »).

C'est à assumer dans le texte, pas à masquer : la règle codifie une pratique déjà
majoritaire et borne un cas rare. Une doctrine qui se présenterait comme un correctif
majeur mentirait sur sa propre mesure.

## Décision

### 1. La doctrine vit dans `commands/sdd-run-ticket.md`

Conformément à C4. ⛔ **Pas dans le `CLAUDE.md` global** : il est chargé par tous les
projets, y compris ceux qui ne lancent jamais de ticket SDD.

Emplacement : la section **`## Note sur les agents parallèles`**, qui est déjà
l'endroit où le skill parle de vagues et de tickets concurrents — la doctrine y est
voisine de son sujet, pas parachutée dans une section neuve.

### 2. Ce que la doctrine dit

Deux règles, et leur raison — la raison **d'aujourd'hui**, pas celle de l'épic :

- **Maturation continue.** Maturer au fil de l'eau, dans la session où la question se
  pose, plutôt que d'accumuler des tickets à maturer pour une session de lancement.
- **Lancer par vagues de 3 à 5**, puis ouvrir une session neuve. Le motif est celui du
  § « Ce qui reste réellement à l'attention » : ce n'est plus la masse du prompt, c'est
  la boucle à trois temps par ticket, l'Étape 6.8 qui écrit sur disque, et le skill qui
  change sous la session.

⛔ **Ne pas réécrire la justification par la mesure de l'épic** (« 30 % du prompt perdu
au 10ᵉ spawn »). Ce mécanisme est fermé ; l'invoquer produirait une règle que le
premier lecteur qui vérifie trouvera fausse — et une règle prise en défaut ne protège
plus rien.

⚠️ **Le chiffre 3–5 est un ordre de grandeur assumé, pas un seuil mesuré.** La seule
mesure disponible est une distribution d'usage (87 % déjà sous 5) et un n=1 de
dégradation. Le texte doit le dire, et ne doit pas maquiller 3–5 en résultat
expérimental.

### 3. La condition de retrait — vérifiable, pas déclarative

> ⚠️ **Supersédé par SKILL-53** : la condition ci-dessous n'est plus prescriptive
> (spec livrée, arbitrage à sa date) — le skill n'en porte plus l'énoncé, retiré
> parce que vrai par construction. Le contrat vivant est le skill lui-même.

C4 exige qu'elle soit écrite. Une condition de retrait qui dirait « quand la cause
aura disparu » serait invérifiable : personne ne saurait constater la disparition.
Elle doit donc s'appuyer sur ce que `~/sdd-metrics` **enregistre déjà** pour chaque
cycle (vérifié sur le fichier du cycle SKILL-26) : `spawnIndex`, `session.id`,
`session.messageCount`, `prompt.length`, `prompt.sections`, `controls`, `findings`.

La condition, telle qu'elle doit être écrite dans le skill :

> Retirer cette doctrine quand les mesures de `~/sdd-metrics` montrent, sur une
> population de cycles à `spawnIndex` élevé, qu'aucun défaut ne leur est propre —
> c'est-à-dire que `prompt.length` et `prompt.sections` sont **indépendants de
> `spawnIndex`**, et que les contrôles de `controls` n'échouent pas plus souvent en
> fin de session qu'en début. Ce constat se fait sur les fichiers de cycle, pas de
> mémoire.

⚠️ **Ce ticket n'exécute pas cette analyse** : elle est hors-scope de l'épic (« aucun
rapport, aucune agrégation, aucun ajustement de dosage n'est livré ici »). Il écrit la
condition ; quelqu'un la vérifiera plus tard, avec de la donnée qui n'existe pas encore
en quantité suffisante — un seul cycle est enregistré à ce jour.

## Portée

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `commands/sdd-run-ticket.md` | — | § *Note sur les agents parallèles* : la doctrine (2 règles + motif actuel) et sa condition de retrait |
| `__tests__/session-boundary-coherence.test.js` | **créé par ce ticket** | tests de forme de la doctrine et de sa condition de retrait |
| `__tests__/skill-size-ceiling-coherence.test.js` | **SKILL-27** | re-mesure de `PLAFOND_SKILL` — voir « Plafond » ci-dessous. Autorisation bornée à **cette constante** et à son commentaire |

⚠️ **Un fichier de test NEUF, délibérément.** La leçon de la gate de SKILL-26 (escalade
E1) : ce ticket-là a buté sur une autorisation que sa spec croyait avoir donnée, parce
qu'elle nommait `impl-templates-coherence.test.js` là où le test visé vivait dans
`commands-shape-coherence.test.js`. Un fichier neuf n'a besoin d'aucune autorisation
croisée, et `commands-shape-coherence.test.js` — propriété de SKILL-27, et objet d'une
escalade encore **non arbitrée** — n'est pas touché.

### Plafond de taille

Ce ticket **ajoute** de la prose à `commands/sdd-run-ticket.md`. La marge est de **zéro
octet**, par construction (`PLAFOND_SKILL = 75872`, mesure = 75872 au 2026-08-22, après
SKILL-26) : le plafond rougira.

⛔ **Ce n'est pas un motif d'arrêt** — SKILL-27 l'a écrit en tête de son propre test :
« SKILL-26, SKILL-28 et SKILL-31 écrivent tous dans ce skill — chacun contredira le
plafond et devra le RE-MESURER dans son propre commit. C'est le comportement voulu
(D8), pas un accident. » Re-mesurer avec la fonction `mesure()` du test, poser la
valeur obtenue **sans marge**, dater le commentaire et l'attribuer à SKILL-28.

- **`PLAFOND_PROMPTS` ne bouge pas** : ce ticket ne crée ni ne modifie aucun
  `prompts/*.md`. S'il devait bouger, c'est que de la prose aurait été **déménagée**
  au lieu d'être écrite — ce que S3 existe précisément pour attraper. Dans ce cas :
  arrêter et signaler.
- **S4 est déjà retiré** (par SKILL-26, le skill ayant dépassé sa taille d'avant
  compression). Il n'y a rien à en faire.

⚠️ **D7 — surfaces intouchables** : la sortie JSON de `preflight.mjs`, le contrat
d'appel de `/send`, les hooks backlog, les agent-defs et leur générateur. Aucune ne
bouge. L'exception bornée accordée à SKILL-26 (`REVIEWER_SHARED.body`) **est
consommée** : elle ne s'étend pas à ce ticket.

**Commit scopé, obligatoire** — `--only` sur les chemins nommés. `$HOME/.claude` est un
checkout vivant ; ni `stash` ni `clean`.

## Hors-scope

- **Analyser les mesures** pour vérifier la condition de retrait (§ Décision 3) : hors
  périmètre de l'épic, et la donnée n'existe pas encore.
- **Modifier le `CLAUDE.md` global** — c'est l'emplacement que C4 a écarté. Un ticket
  `SKILL-37` distinct existe déjà pour ce fichier ; il n'est pas dans cette chaîne.
- **Toucher au dosage de revue, au nombre de relecteurs, ou aux Étapes 6.x** : la
  doctrine parle de la frontière de session, pas de la conduite d'un cycle.
- **`prompts/*.md`** : rien à y écrire, et les faire grossir serait un déménagement
  (voir « Plafond »).
- **SKILL-31** (escalades) : suivant dans la chaîne, il réécrit le même fichier.
  **Jamais en parallèle.**
- **L'escalade E1 de SKILL-26** (`prompts/aggregator.md` hors de F0) : elle attend un
  arbitrage utilisateur et **n'est pas reprise ici** — la traiter en passant
  élargirait ce ticket à un fichier qu'il n'a pas le droit d'éditer, exactement le
  geste que SKILL-26 a refusé de faire.

## Tests

Dans `__tests__/session-boundary-coherence.test.js`, selon la convention D3 : la liste des
ancres est déclarée **dans le test**, un commentaire-témoin par assertion.

- **La doctrine est présente** dans le skill : les deux règles (maturation continue ·
  vagues de 3–5) — mutation-témoin : retirer la phrase de vague → rouge.
- **La condition de retrait est présente** et nomme les champs de mesure sur lesquels
  elle se vérifie — mutation-témoin : la remplacer par une formule invérifiable
  (« quand la cause aura disparu ») → rouge.
- **La doctrine ne se justifie plus par le mécanisme mort** — mutation-témoin :
  réintroduire une justification par la perte de masse du prompt recopié → rouge.
- **`PLAFOND_SKILL` est re-mesuré** : la suite est verte **et** ajouter un octet au
  skill la fait rougir.

### ⛔ Comment ces mutations-témoins doivent être écrites

Deux findings de la gate de SKILL-26 (4 et 5) ont montré des mutations-témoins
**vertes après mutation** — c'est-à-dire des tests qui n'attrapaient pas ce que leur
commentaire annonçait. Les deux causes, à ne pas reproduire :

1. ⛔ **Pas de `.*` en mode `s` reliant deux ancres éloignées.** La regex
   `/R.*bruts.*≠.*lignes de correspondance.*STOP/s` restait verte parce que son `STOP`
   était accroché **350 lignes plus loin**, dans une autre étape. Ancrer sur une phrase
   **continue**, ou scoper l'extraction à la section avant de tester.
2. ⛔ **Pas d'`includes` qu'un titre de section suffit à satisfaire.** Tester
   ``section.includes('`deep`')`` sur une section dont le **titre** contient déjà
   `deep` ne teste rien.

⚠️ **Chaque mutation-témoin est appliquée réellement au fichier, le rouge constaté,
puis révoquée** — pas simulée, pas déduite. Une mutation « vérifiée » par
raisonnement est précisément ce que ces deux findings ont pris en défaut.

⚠️ **Ne pas utiliser `git checkout -- <fichier>` pour révoquer une mutation** dans un
fichier qui porte aussi du travail non commité : lors du cycle SKILL-26, ce geste a
effacé toutes les corrections en cours sur `commands/sdd-run-ticket.md`, détectées et
réappliquées de justesse. Révoquer par l'édition inverse, ou committer avant de muter.

```bash
npm test
```

⚠️ `claude-config` monte ses worktrees **hors** de sa propre arborescence et gitignore
`node_modules/` : `npm install` y est un préalable **explicite**.

## Vérification

1. **Rouge d'abord** : `session-boundary-coherence.test.js` est écrit et rouge avant que la
   doctrine soit ajoutée au skill.
2. **Les mutations-témoins** sont appliquées réellement, le rouge constaté, puis
   révoquées — selon le § ⛔ ci-dessus, et sans `git checkout --`.
3. **La doctrine ne réintroduit pas le mécanisme mort** :
   ```bash
   grep -nE "30 ?%|10ᵉ spawn|perd.*masse" commands/sdd-run-ticket.md
   ```
   attendu : **rien** dans la section de la doctrine.
4. **`PLAFOND_SKILL` re-mesuré**, sans marge, daté et attribué à SKILL-28 en
   commentaire ; `PLAFOND_PROMPTS` **inchangé** (sinon : arrêter, c'est un
   déménagement).
5. **La suite entière est verte** et **le commit est scopé** aux chemins du § Portée —
   `--only`, sur un `$HOME/.claude` qui est un checkout vivant : ni `stash` ni `clean`.

## Escalades (D10) — arbitrage utilisateur requis

> ⚠️ **Note de suite (SKILL-59, 2026-08-24)** : le passage ci-dessous affirmant
> qu'« aucun ticket ouvert ne porte aujourd'hui cette mesure » et qu'« un ticket
> dédié […] reste à poser » (fin de la clôture SKILL-53) est **partiellement**
> supersédé — voir la clôture de suite en fin de section, qui précise ce qui est
> fermé et ce qui reste ouvert.

Écrites par l'orchestrateur après la fermeture de la gate, avant `/send`, en commit
séparé. Gate `deep` du 2026-08-22 : R = 16 remontées → U = 9 uniques, 8 corrigés,
1 escaladé.

### E1 — la condition de retrait est déjà satisfaite par construction, et c'est cette spec qui l'impose
→ Traitée par SKILL-53 (2026-08-24).

**Ce que la gate a trouvé** (finding 6) : la condition de retrait prescrite au
§ Décision 3 demande de constater que `prompt.length` et `prompt.sections` sont
« indépendants de `spawnIndex` ». Or **cette spec écrit elle-même**, deux sections plus
haut, que ce prompt « ne porte que des variables » et « n'a plus de masse à perdre »
depuis SKILL-25. Ces deux champs sont donc constants à **tout** `spawnIndex` dès le
premier enregistrement — par construction, pas par mesure.

Conséquence, si quelqu'un applique la condition telle qu'écrite : il constate
« indépendants de `spawnIndex` : oui » immédiatement, et **retire la doctrine** — pour
une raison que la doctrine elle-même a déclarée morte. La condition ne teste alors plus
que sa troisième clause (`controls`).

**Pourquoi l'implémenteur ne pouvait pas le corriger** : le § Décision 3 impose ce
texte **littéralement**, sous forme de blockquote à recopier. En changer la logique
aurait été modifier ce que la spec prescrit, pas la manière de l'implémenter. L'escalade
est le bon geste — et le défaut est **dans cette spec**, pas dans le livrable.

**Le fond du défaut** : la doctrine, telle que le § Problème la refonde, s'appuie sur
quatre raisons — l'Étape 6.8 qui persiste des valeurs, le rattachement des
notifications au bon ticket, le registre, et le skill qui change sous la session.
**Aucune des quatre** n'est observable dans `prompt.length` ni `prompt.sections`. La
condition mesure donc le mécanisme **mort** (la masse du prompt), pas les motifs
vivants — exactement l'erreur que le § Décision 2 interdisait à la doctrine, reproduite
dans sa condition de retrait.

**Piste, non tranchée** : les champs qui toucheraient réellement ces motifs existent
déjà dans les fichiers de cycle — vérifié sur l'enregistrement de SKILL-26 :
`shaVerified` (booléen — le `<sha_final>` emprunté au ticket voisin, motif nº 1) et
`controls` (`uMatchesFindings`, `rAtLeastU`, `lightRequalsU` — le registre, motif nº 3),
tous deux corrélables à `spawnIndex`. Les motifs nº 2 et nº 4 ne sont mesurés par
**rien** aujourd'hui, et il faut décider si la condition peut s'en passer ou si elle
doit l'écrire.

**Ce qui reste à arbitrer** — deux issues, aucune prise ici :

1. **Corriger la condition dans cette spec** puis la reporter dans le skill : remplacer
   les deux clauses `prompt.*` par `shaVerified` et `controls`, et dire explicitement
   que deux des quatre motifs ne sont pas mesurables en l'état.
2. **Ouvrir un ticket dédié.** ⛔ Non fait : le point d'arrêt en vigueur veut qu'une
   escalade ne devienne pas un ticket sans arbitrage.

⚠️ En attendant, la condition de retrait **est livrée telle quelle** dans le skill :
elle est vérifiable, mais elle vérifierait la mauvaise chose. Elle ne peut pas
déclencher de retrait accidentel toute seule — c'est un humain qui la lit et l'applique
— mais elle l'orienterait mal.

**Clôture (SKILL-53, arbitrage du 2026-08-22)** : ni l'une ni l'autre des deux issues
listées ci-dessus. La piste « corriger sur `shaVerified`/`controls` » a été testée
contre les cycles réels enregistrés à ce jour avant d'être retenue et s'est révélée
**fausse aussi** : ces deux champs sont déjà au vert sur la quasi-totalité d'entre eux,
alors qu'ils **ne peuvent pas voir** le défaut invoqué (un `<sha_final>` emprunté au
voisin passe les deux, et `controls` confond un contrôle réussi et un contrôle jamais
exécuté). La remplacer par cette formule aurait donc reproduit le même défaut, en plus
discret. SKILL-53 (`commands/sdd-run-ticket.md` § *Note sur les agents parallèles*)
réécrit la condition en **prérequis de mesure** : elle nomme ce qui manque (un
`<sha_final>` **atteignable depuis la branche du ticket**, par exemple un champ
`shaReachableFromBranch`, pas seulement existant), constate que `shaVerified`/`controls`
n'y suffisent pas, et renvoie vers SKILL-46. SKILL-53 ajoute aussi le motif que son
§ Problème 3 établit : le coût d'un cycle tend à croître avec son rang dans la
session, motif qui s'ajoute aux motifs de fidélité ci-dessus sans les remplacer.

⚠️ **Qui instrumente le champ manquant reste un point ouvert, non arbitré ici** : au
moment de cette clôture, SKILL-46 est déjà `shipped` et son § Hors-scope réserve
nommément ce contrôle à SKILL-53 (« c'est le contrôle que SKILL-53 nomme comme
prérequis de sa condition de retrait ») — tandis que le § Hors-scope de SKILL-53
renvoie la même instrumentation à SKILL-46 (« Instrumenter la mesure manquante →
SKILL-46. Ce ticket écrit le besoin, il ne le comble pas »). Les deux specs se
renvoient donc l'une à l'autre : **aucun ticket ouvert ne porte aujourd'hui cette
mesure.** Un ticket dédié (ou un arbitrage rouvrant l'un des deux hors-scope) reste à
poser — hors du rôle d'un implémenteur.

⚠️ **§ Décision 3 et le paragraphe ci-dessus (« la condition de retrait est livrée
telle quelle ») sont superseded par cette clôture**, pas remplacés à la lettre :
le blockquote de § Décision 3 (`prompt.length`/`prompt.sections` « indépendants de
`spawnIndex` ») n'est plus le contrat en vigueur — c'est cette clôture, avec le texte
réellement livré dans `commands/sdd-run-ticket.md`, qui fait foi. Réécrire § Décision 3
et ce paragraphe à la lettre pour lever la contradiction reste **hors du périmètre
autorisé de SKILL-53** (son § Portée borne son autorisation sur ce fichier au seul
§ Escalades) : la mise en cohérence littérale de ces deux endroits reste, elle aussi,
à faire par un ticket qui en aurait l'autorisation.

**Clôture de suite (SKILL-59, 2026-08-24)** : le renvoi circulaire décrit ci-dessus —
*qui instrumente le champ manquant* — est fermé, mais **seulement lui**. SKILL-56
(livré le 2026-08-23) porte `shaReachableFromBranch` dans
`tools/review-log/write.mjs`, aux côtés de `refVerified`, et
`commands/sdd-run-ticket.md` § Doctrine de frontière de session le reflète : un
ticket ouvert (et désormais livré) porte la mesure, le renvoi entre § Hors-scope de
`specs/skill-46.md` et de `specs/skill-53.md` cesse donc d'être circulaire. Dans
cette seule mesure, les deux phrases ci-dessus (« aucun ticket ouvert ne porte
aujourd'hui cette mesure », « un ticket dédié […] reste à poser ») décrivent un état
révolu — pas réécrites à la lettre, même geste que la clôture SKILL-53 qui précède.

⚠️ **Ce que `shaReachableFromBranch` ne ferme pas** : il porte sur les `ref` de
findings, jamais sur `<sha_final>` lui-même (`specs/skill-56.md` § Décision 1,
§ Hors-scope) — il ne discrimine donc pas un `<sha_final>` emprunté au ticket
voisin, qui reste le défaut nommé au § Problème de cette escalade. Ce point précis
reste **ouvert, sans ticket**, et porte lui-même une escalade **non arbitrée**
(`specs/skill-56.md` § Escalades, finding 2, E1) : les trois issues qu'elle propose
— étendre la mesure à `<sha_final>`, réécrire le déclencheur de retrait, ou
reformuler la condition pour dire qu'elle reste non applicable — attendent toujours
un arbitrage utilisateur. `commands/sdd-run-ticket.md`:1602-1606 documente la même
limite en clair. Cette clôture de suite ne prétend donc pas que « tout est fermé » :
elle ferme le renvoi circulaire sur l'instrumentation demandée par SKILL-46/
SKILL-53, sans toucher à l'escalade E1 de SKILL-56, qui reste à poser.
