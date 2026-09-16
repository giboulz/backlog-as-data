---
id: SKILL-114
title: collectConcurrency : regle unifiee d exclusion des correcteurs
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-05
---

# SKILL-114

## Problème

Traite l'escalade **E1 (finding 1)** de [`specs/skill-112.md`](skill-112.md),
refermée le 2026-09-05 par ce ticket.

SKILL-112 a retiré les lancements de correction des candidats de
`collectConcurrency` (`tools/review-log/write.mjs:1032`) :

```js
const candidats = withPositions.filter((s) => !s.isCorrection);
```

Le motif écrit à côté est « un correcteur ne représente jamais un cycle distinct —
le cycle auquel il appartient est déjà porté par son lancement d'implémentation,
qui chevauche de la même façon ». Ce motif **suppose ce lancement présent dans le
transcript**. Il ne l'est pas quand un ticket voisin est repris **à la gate seule**,
son implémentation ayant tourné dans une session antérieure — le régime que
SKILL-112 nomme lui-même pour le ticket courant (`write.mjs:694`), jamais pour le
voisin.

La borne est donc plus large que son motif, et éteint un chevauchement réel.
Constaté par exécution, sur
`__tests__/fixtures/review-log/correction-neighbour-session.jsonl` privé de sa seule
ligne `toolu_nei_impl_d2` :

```
avec impl voisin          : {"concurrentCycles":[{"ticket":"SKILL-D2","spawnIndex":1}],"reason":null}
sans impl voisin          : {"concurrentCycles":[],"reason":null}
sans impl + sans marqueur : {"concurrentCycles":[{"ticket":"SKILL-D2","spawnIndex":1}],"reason":null}
```

La troisième ligne établit que c'est une **régression de SKILL-112**, pas un défaut
préexistant. Un `[]` signifie « mesuré, rien trouvé » — un mensonge là où D1 de
`specs/skill-61.md` exige `null` + motif.

**Ce champ n'est pas dormant.** `personal-hub/lib/sdd/axes.ts:251` lit
`record.concurrentCycles` pour un axe de qualité (« concurrence déclarée : l'axe
orchestrateur enjamberait le travail… »). Un `[]` faux n'est donc pas une donnée
inerte : il fait conclure « delta non contaminé » à un consommateur vivant, sur un
cycle qui l'était.

Le diagnostic de méthode écrit dans l'entrée d'escalade est le **contrôle 3**
(« énumérer les branches et les régimes du mécanisme touché ») — et il porte une
leçon : la clause fautive est née d'une **objection de challenge retenue**, qui
fermait un vrai trou (deux entrées pour un même voisin) en élargissant la borne d'un
cran de trop.

## Décision

Quatre règles, arbitrées le 2026-09-05 au fil de **deux** passes de challenge
(§ Challenge). Elles se lisent ensemble : R1 dit **qui je suis**, R2 **qui est
balayé**, R3 **ce qui subsiste au plus une fois**, R4 **dans quel ordre**.

**R1 — deux populations, pas une.** Le choix de `moi` reste tiré des lancements
**non-correction** du ticket courant : un correcteur n'est jamais le lancement qu'on
mesure. La population des **voisins balayés**, elle, est celle que R2 définit.
⛔ Sans cette séparation, un correcteur redevenu candidat entre dans `mine`
(`write.mjs:1034`) et peut devenir `moi` : constaté par exécution sur
`correction-only-session.jsonl`, `{"concurrentCycles":null,"reason":"seuls des
lancements de correction…"}` devient `{"concurrentCycles":[],"reason":null}` — le
`[]` menteur que ce ticket existe pour supprimer, recréé par lui.

**R2 — la population des voisins, à deux étages.** Un lancement de correction sort
de cette population selon **son ticket**, jamais par une règle unique :

- **correcteur du ticket courant** (`c.ticketId === ticket`) → **exclu
  inconditionnellement**. Son cycle est déjà porté par `moi` ; c'est l'intuition
  juste de SKILL-112, et la seule chose que ce ticket lui conserve intacte.
  ⚠️ Cet étage ne touche **pas** les vraies **relances d'implémentation** de mon
  propre ticket, qui restent candidates — c'est la sémantique D2 que le JSDoc garde
  explicitement (`write.mjs:979-984`).
- **correcteur d'un autre ticket** `c` → exclu **si et seulement si** il existe,
  parmi les lancements du transcript, une implémentation `i` telle que :
  - `i.ticketId === c.ticketId` **et** `c.ticketId !== null` — deux lancements dont
    `extractTicketId` n'a identifié ni l'un ni l'autre ne sont pas « le même
    ticket » ; sans cette borne, `null === null` ferait exclure un correcteur non
    identifié par une implémentation sans rapport ;
  - `!i.isCorrection` ;
  - `i.position < c.position` **et** `closureOf(i) > c.position`.

  Sinon `c` porte un cycle que rien d'autre ne porte, et il reste voisin candidat.

⛔ **Le premier étage n'est pas un cas particulier du second.** Constaté par
exécution, sur un R2 réduit au seul prédicat : `correcteur B1 · impl B1` mesuré sur
`SKILL-B1` rend `[{ticket:"SKILL-B1", spawnIndex:null}]` (le code d'aujourd'hui rend
`[]`), et `impl B1 · write B1 · correcteur B1 · relance impl B1` fait de même — le
cycle se déclare **concurrent de lui-même**, défaut d'origine de SKILL-112
réintroduit par le ticket censé le garder fermé. R3 ne rattrape rien : sans entrée à
rang entier pour `SKILL-B1`, le `null` est réduit à un, pas retiré.

**R3 — au plus une entrée `null` par voisin nommé.** Après la boucle de
chevauchement, et **pour un `ticket` non `null` uniquement** : si le tableau porte
déjà une entrée à `spawnIndex` entier pour ce ticket, ses entrées `spawnIndex: null`
sont retirées ; sinon elles sont réduites à une seule.

⛔ **Deux bornes, chacune contre un défaut mesuré :**

- **`ticket: null` est hors de R3.** Deux lancements non identifiés ne sont pas
  « le même ticket » — c'est la borne que R2 vient de poser, et R3 la renierait.
  Constaté sur `impl SKILL-Z1 · impl non identifiée (rang 1) · correcteur non
  identifié` : une R3 groupant les `null` rend `[{"ticket":null,"spawnIndex":1}]` et
  fait disparaître le correcteur orphelin. Et sur `impl SKILL-Z1 · correcteur ? ·
  correcteur ?`, elle compte **deux cycles voisins réels pour un**.
- **Ne jamais dédupliquer par ticket tout court.** Deux implémentations distinctes
  d'un même voisin (relance antérieure abandonnée) restent **deux** entrées. R3 ne
  collapse que ce qui n'a pas de rang pour se distinguer.

**R4 — les rangs connus d'abord, croissants ; les `null` en fin, dans l'ordre
d'insertion** (donc de position, `Array.prototype.sort` étant stable depuis ES2019).
Le comparateur trie sur un **rang de classe** (`null` ⇒ classe 1) avant de
soustraire, et ne soustrait que des entiers.

### Ce que R3 ferme, et que le seul prédicat de R2 laissait ouvert

Deux formes rouvraient le défaut d'origine de SKILL-112 (deux entrées pour un même
voisin), toutes deux rejouées :

- **double reprise à la gate** — un voisin repris deux fois sans implémentation dans
  le transcript → deux entrées `{ticket:'SKILL-D2', spawnIndex:null}` strictement
  identiques, indiscernables ;
- **correcteur postérieur à l'écriture** — sur `impl D1 · impl D2 · write D2 ·
  correcteur D2`, `closureOf(impl D2)` s'arrête à `write D2`, antérieure au
  correcteur : le prédicat ne l'exclut pas, et le tableau porte, **dans l'ordre
  d'insertion**, `[{D2,1},{D2,null}]`. ⚠️ R3 s'applique **avant** le tri (§ Portée,
  point 3) : c'est cet ordre-là qu'elle voit, pas l'ordre trié. Or l'ordre `6.5
  correcteur → 6.8 écriture` de `/sdd-run-ticket` fait de cette configuration le cas
  nominal d'une **gate de reprise**, pas une curiosité.

### D1 — `spawnIndex: null` dans une entrée est un constat, pas une mesure ratée

`assertUnmeasuredInvariant` balaie les entrées imbriquées de `concurrentCycles` et
n'exempte aujourd'hui que `.ticket`
(`__tests__/review-log-write-coherence.test.js:2348-2361`) :

```js
if (!prefix && k === 'concurrentCycles' && Array.isArray(v)) {
  for (let i = 0; i < v.length; i++) {
    if (Number.isInteger(v[i]?.spawnIndex) === false) out.push(`concurrentCycles[${i}].spawnIndex`);
```

**L'exemption est étendue à `.spawnIndex`**, avec le motif de l'exemption `.ticket`
écrite deux lignes plus haut : ce `null` est **délibérément constaté**, jamais
manqué. C'est l'arbitrage de SKILL-112 (`baseline.mjs:226`, `spawnIndex:
isCorrection ? null : spawnIndex`) — lui donner le rang de son voisin
d'implémentation fabriquerait un rang au lieu de constater son absence. Émettre une
entrée `unmeasured` à la place serait un **motif faux** : rien n'a été non mesuré.

⛔ **L'exemption nomme `.spawnIndex`, elle ne vide pas la branche.** Une entrée ne
porte aujourd'hui que `ticket` et `spawnIndex` : exempter les deux ferait dégénérer
le bloc en `continue` nu, et **plus rien** ne balaierait l'intérieur du tableau —
une entrée elle-même `null`, ou un champ `null` ajouté demain, deviendraient
invisibles à D1 sans qu'aucun test ne rougisse. La forme à écrire exempte les deux
clés **par leur nom** et continue de balayer tout le reste.

### Supersessions (conventionnelles, hors § Portée)

Deux specs livrées énoncent la doctrine que ce ticket renverse. Le **bandeau de
supersession** en tête de la section concernée est une convention du dépôt
(`commands/mature.md`, § Étape 5), donc une **portée conventionnelle** : elle ne
figure pas au § Portée, mais l'implémenteur doit savoir **où** :

- [`specs/skill-112.md`](skill-112.md), § Portée point 5 — « quel que soit son
  ticket » ;
- [`specs/skill-61.md`](skill-61.md), § D1, l. 109-112 — « `spawnIndex` est toujours
  connu (il est compté) » et « Liste triée par `spawnIndex` croissant ». **Les
  deux** clauses cessent d'être vraies : R4 met les `null` en fin.

### Deux affirmations de la rédaction initiale, retirées

- **Il n'y a pas de `NaN`.** `null - 3 === -3`, `null - null === 0`, et le tri est
  stable. Rejouable :

  ```bash
  node -e "console.log(JSON.stringify([{s:0},{s:null},{s:2},{s:null},{s:1}].sort((a,b)=>a.s-b.s).map(e=>e.s)))"
  ```

  → `[0,null,null,1,2]`. R4 n'existe donc **pas** pour éviter un `NaN` qui n'arrive
  pas, mais pour rendre l'ordre des `null` **intentionnel** au lieu d'accidentel :
  sans elle, un `null` se range à la place d'un rang 0.
- **`(a ?? Infinity) - (b ?? Infinity)` n'est pas une mutation-témoin.** Elle rend
  exactement l'ordre que R4 prescrit (`Infinity - Infinity === NaN`, et un `NaN` de
  comparateur est traité comme `+0`, l'ordre stable faisant le reste). Elle reste
  une écriture à **ne pas** retenir — un comparateur qui rend `NaN` est fragile —
  mais elle ne prouve rien, et le § Tests ne s'en sert pas.

## Portée

1. **`tools/review-log/write.mjs`, `collectConcurrency` — séparer les deux
   populations (R1).** `mine` (l. 1034) se tire des lancements **non-correction**,
   comme aujourd'hui ; c'est le filtre global de la l. 1032 qui cesse de servir de
   population unique. ⚠️ La l. 1034 **change** : l'affirmation « `moi` reste le
   dernier lancement non-correction du ticket » est conservée, mais elle cesse
   d'être vraie *par accident* de la population commune.

2. **`tools/review-log/write.mjs`, `collectConcurrency` — la population des voisins
   (R2, ses deux étages).** ⚠️ Le second étage a besoin de `closureOf`, définie
   l. 1044, **après** la l. 1032 : le corps de la fonction doit donc être réordonné
   (les `writes` et `closureOf` remontent avant le calcul de la population), ou la
   population être calculée là où `closureOf` existe. « Remplacer le filtre l. 1032 »
   n'est pas exécutable en l'état. ⚠️ `closureOf` est **réutilisée telle quelle** —
   ce ticket ne touche ni sa définition ni le modèle d'intervalle de D2.

3. **`tools/review-log/write.mjs`, `collectConcurrency` — l'invariant de sortie
   (R3)**, appliqué au tableau après la boucle (l. 1054-1063) et **avant** le tri.

4. **`tools/review-log/write.mjs`, `collectConcurrency` — le comparateur (R4)**,
   l. 1066. Il remplace `(a, b) => a.spawnIndex - b.spawnIndex`.

5. **`tools/review-log/write.mjs`, le JSDoc de `collectConcurrency` (l. 942-996) et
   le commentaire de bloc qui précède la population (l. 1020-1031).** Les l. 985-992
   énoncent la doctrine renversée — « Les correcteurs sont donc retirés des candidats
   — **tous, quel que soit leur ticket** » — et le bloc la répète. Les deux disent
   R1 à R4 après ce ticket. ⛔ Les laisser tels quels livrerait un commentaire qui
   ment sur le code d'à côté.

6. **`__tests__/review-log-write-coherence.test.js`, l'exemption
   d'`assertUnmeasuredInvariant`** (l. 2348-2361) : `.spawnIndex` rejoint `.ticket`,
   **nommément** (§ Décision, D1), le reste de l'entrée restant balayé.

7. **`__tests__/review-log-write-coherence.test.js`, le commentaire du cas 8 de
   SKILL-112** (l. 1704-1708). Il énonce la doctrine renversée — « un correcteur ne
   représente JAMAIS un cycle distinct, quel que soit son ticket » — et sa
   mutation-témoin (« n'exclure que les correcteurs de MON ticket → rougit ») décrit
   exactement ce que R2 fait désormais : elle ne rougirait plus. Le test lui-même
   reste vert et inchangé ; c'est son commentaire qui doit dire R2.

8. **`__tests__/fixtures/review-log/`, fixtures neuves.** Six cas du § Tests en
   exigent. Elles sont **nommées d'après leur situation**, jamais d'après ce ticket,
   selon la convention du dossier.

9. **`tools/review-log/baseline.mjs` — aucun octet.** `extractSpawns`,
   `isCorrectionDescription`, `CORRECTION_DESCRIPTION_SUFFIX` et la numérotation
   restent tels quels : le `null` est déjà produit là et déjà accepté par le
   consommateur.

10. **Le régime orphelin du ticket courant — inchangé.** `write.mjs:694`
    (`spawnAbsenceReason`) et ses deux motifs gardent exactement leur comportement.
    C'est R1 qui le préserve ; le nommer ici est une clause de non-régression, pas
    une invitation à y toucher.

11. **Aucun plafond de taille rehaussé, et aucun fichier mesuré touché.**
    ⚠️ `PLAFOND_SKILL` est à **marge zéro** — `commands/sdd-run-ticket.md` mesure
    104320 octets pour une constante à 104320 (§ Vérification). Corollaire : ce
    ticket **ne peut pas ajouter un octet** à `commands/`, et n'a pas à le faire —
    la nouvelle règle se documente dans le JSDoc de `write.mjs` (point 5), pas dans
    un skill ; aucun `.md` de `commands/`, `steps/`, `prompts/` ni `rules/` ne
    mentionne `concurrentCycles`. Les **cinq** constantes de
    `__tests__/skill-size-ceiling-coherence.test.js` restent inchangées, et
    `commands/`, `prompts/`, `steps/`, `rules/` et `CLAUDE.md` ne sont pas touchés.

## Hors-scope

- **La variante nommée dans le finding** — un voisin dont l'implémentation *et*
  l'écriture d'enregistrement sont antérieures au cycle courant, mais dont un
  **second** passage de gate relance un correcteur pendant ce cycle. R3 empêche le
  doublon, mais le correcteur reste voisin candidat là où l'implémentation aurait dû
  le couvrir. ⚠️ **Nommé et non traité** : l'atteindre exige de changer `closureOf`,
  donc le modèle d'intervalle de **D2 de `specs/skill-61.md`**, que SKILL-112 a
  déclaré hors-scope deux fois et que ce ticket ne rouvre pas davantage.
- **La sensibilité au point de troncature du transcript.** Le second étage de R2
  fait dépendre l'appartenance d'un correcteur à la population de ce que
  `closureOf(i)` vaut `Infinity` ou une position finie — donc de l'endroit où le
  transcript est tronqué. La précondition de rejeu documentée dans le JSDoc
  (l. 970-977) couvre `moi` et les chevauchements, pas une appartenance à une
  population. **Nommé, non traité** : le corriger demanderait de distinguer « pas
  d'écriture » de « écriture hors fenêtre », ce qu'aucune donnée du transcript ne
  permet aujourd'hui.
- **Bumper `SCHEMA_VERSION`.** Motif décisif, et il n'est pas « le type tolère
  déjà » : le consommateur **vivant** n'accepte que `SUPPORTED_SCHEMAS = [1,2,3,4,5]`
  (`personal-hub/app/api/sdd/ingest/route.ts:32`) et rendrait `400 unknown schema`
  sur un `6`. Un bump n'est donc pas « inutile », il est **refusé en aval**. Le
  domaine, lui, est déjà légal côté types : `personal-hub/lib/sdd/types.ts:83-88`
  déclare `{ ticket: string | null; spawnIndex: number | null }`, et
  `route.ts:15` note que `concurrentCycles` « n'est ni lu ni validé ici (SDD-06) ».
  Si l'implémentation fait néanmoins apparaître qu'un champ **change de forme**,
  c'est une **escalade E1**, jamais un bump décidé en chemin.
- **`collectTranscriptMetrics`** (`spawnIndex`, `prompt`, `tokensAtSpawn`) — sa
  sélection `matching = spawns.filter(… && !s.isCorrection)` (l. 768) est correcte
  et le reste : elle choisit **le lancement du ticket courant**, question à laquelle
  un correcteur n'est jamais la réponse. Le défaut traité ici est propre à la
  population des **voisins**.
- **`personal-hub` — aucun fichier de ce dépôt n'est touché**, et sa prose devient
  pourtant fausse : `lib/sdd/types.ts:87` dit de `spawnIndex` « toujours connu côté
  producteur — il est compté, pas déclaré ». Ce ticket rend le contraire nominal.
  **Ticket ouvert le 2026-09-05 dans `personal-hub` : `SDD-24`.** ⚠️ Ne pas y joindre
  `lib/sdd/format.ts:85-87` : `neighbourLabel` rend le `ticket` dès qu'il est une
  chaîne non vide, donc son « repli final » n'est pas atteint par le cas nominal
  `{ticket:'SKILL-D2', spawnIndex:null}` — il ne l'est que par le régime du
  correcteur **non identifié**, qui est un autre sujet.
- **Réparer les enregistrements déjà écrits.** Les cycles écrits **depuis la
  livraison de SKILL-112** peuvent porter un `[]` faux ; ceux d'avant portent des
  `[]` légitimes. Borner, ne pas supposer :

  ```bash
  LIVR="$(git -C "$HOME/.claude" log -1 --format=%cs --grep='fix(SKILL-112): distinguer' main)"
  for f in "$HOME"/sdd-metrics/cycles/*/*.json; do
    d="$(basename "$f" | cut -c1-10)"
    [ "$d" '<' "$LIVR" ] && continue
    grep -q '"concurrentCycles": *\[\]' "$f" && echo "$f"
  done
  ```

  ⚠️ Cette borne **sur-approxime de deux façons**, et sert à *dimensionner*, jamais
  à prouver : (a) elle est à la **journée**, or le correctif de SKILL-112 est arrivé
  sur `main` en cours de journée — des enregistrements du même jour lui sont
  antérieurs ; (b) un `[]` postérieur n'est faux que si un voisin repris à la gate
  seule chevauchait réellement.
- **Le corpus déjà poussé chez le consommateur reste faux, définitivement.**
  L'ingestion insère sans mettre à jour (`specs/skill-103.md`), et **sans bump de
  `SCHEMA_VERSION`** un `[]` d'avant et un `[]` d'après sont indiscernables côté
  consommateur. Aucun enregistrement n'est réécrit, et **aucun `git` n'est lancé dans
  `~/sdd-metrics`** (interdit de `/sdd-run-ticket`, § Étape 6.8). ⛔ Assumé : le
  bump qui rendrait la fenêtre discriminable est refusé en aval (ci-dessus), et
  réécrire le corpus coûterait plus que l'axe ne vaut sur une fenêtre d'un jour.

## Tests

Pas de fichier de test neuf : `collectConcurrency` a déjà son domicile. Les fixtures,
elles, le sont — sous `__tests__/fixtures/review-log/`, **nommées d'après leur
situation**, jamais d'après ce ticket (point 8 de la portée).

**`__tests__/review-log-write-coherence.test.js`** :

1. **Le cas qui a produit ce ticket** — voisin repris à la gate seule (un correcteur
   marqué pour `SKILL-D2`, aucune implémentation de `SKILL-D2` dans le transcript),
   chevauchant le cycle de `SKILL-D1` → **une** entrée
   `{ ticket: 'SKILL-D2', spawnIndex: null }`. Mutation-témoin : rétablir le filtre
   global `!s.isCorrection` → l'entrée disparaît.
2. **Non-régression de l'acquis de SKILL-112** — sur
   `correction-neighbour-session.jsonl`, `SKILL-D1` → `[{ SKILL-D2, 1 }]`. C'est le
   cas 8 de SKILL-112 ; il reste vert **et inchangé** (seul son commentaire bouge,
   point 7 de la portée).
3. **Le cycle courant ne se déclare pas concurrent de lui-même — les trois formes.**
   ⛔ Les trois, pas une : c'est R2 premier étage, et la forme (a) seule était déjà
   verte avant le ticket.
   - (a) `impl + correcteur` du même ticket → `[]` ;
   - (b) `correcteur B1 · impl B1` (correcteur **avant** son implémentation),
     mesuré sur `SKILL-B1` → `[]` ;
   - (c) `impl B1 · write B1 · correcteur B1 · relance impl B1` → `[]`.
   Mutation-témoin commune : retirer le premier étage de R2 (ne garder que le
   prédicat) → (b) et (c) rendent `[{ SKILL-B1, null }]`.
4. **R1, le régime orphelin** — `correction-only-session.jsonl` → `concurrentCycles:
   null` et le motif « seuls des lancements de correction… », **mot pour mot**
   inchangé. Mutation-témoin : tirer `mine` de la population des voisins → `[]` +
   `reason: null`. ⛔ Sans ce cas, R1 n'est gardé par rien, et c'est le cas 9 de
   SKILL-112 qui rougirait en aval.
5. **R1, second effet** — `impl B1 · impl V9 · write V9 · write B1 · correcteur B1`,
   mesuré sur `SKILL-B1` → **une** entrée pour `SKILL-V9`. Mutation-témoin :
   population commune → `moi` devient le correcteur et `SKILL-V9` disparaît (`[]`).
6. **R2, le correcteur non identifié reste voisin** — fixture **neuve** : un
   correcteur dont `extractTicketId` rend `null`, et une implémentation d'un autre
   ticket dont l'id est `null` aussi, tous deux chevauchants → le correcteur
   **reste**, avec son entrée `{ ticket: null, spawnIndex: null }`.
   ⚠️ `concurrency-unidentified-session.jsonl` ne porte **aucun** lancement de
   correction : elle documente le régime, elle ne l'exerce pas. Mutation-témoin :
   retirer `c.ticketId !== null` du prédicat → le correcteur est exclu.
7. **R3, double reprise à la gate** — deux correcteurs de `SKILL-D2` sans aucune
   implémentation de `SKILL-D2`, tous deux chevauchants → **une** entrée
   `{ SKILL-D2, null }`, pas deux.
8. **R3, correcteur postérieur à l'écriture** — `impl D1 · impl D2 · write D2 ·
   correcteur D2` → **une** entrée `{ SKILL-D2, 1 }`, l'entrée `null` retirée au
   profit du rang connu.
9. **R3 ne touche pas `ticket: null`** — deux cas, deux défauts distincts :
   - `impl SKILL-Z1 · impl non identifiée (rang 1) · correcteur non identifié` →
     **deux** entrées, `{ null, 1 }` et `{ null, null }` ;
   - `impl SKILL-Z1 · correcteur ? · correcteur ?` → **deux** entrées
     `{ null, null }`, deux cycles voisins réels.
   Mutation-témoin : appliquer R3 sans exclure `ticket: null` → la seconde entrée
   disparaît dans les deux cas.
10. **R3 ne collapse pas deux vraies relances** — `concurrency-relaunch-session.jsonl`
    mesuré sur **`SKILL-92`** → `[{ SKILL-90, 0 }, { SKILL-90, 2 }]` : **deux**
    entrées du **même** ticket, rangs 0 et 2. ⛔ Mesurer sur `SKILL-90` ne
    discrimine rien — ce point rend `[{ SKILL-90, 0 }, { SKILL-92, 3 }]`, une entrée
    par ticket, et une R3 « dédupliquer par ticket » y resterait verte.
11. **R4, l'ordre** — un voisin à rang connu et deux voisins repris à la gate seule
    → rangs entiers en tête, croissants, puis les `null` en fin dans l'ordre de
    position. Mutation-témoin : **le comparateur d'aujourd'hui**
    (`a.spawnIndex - b.spawnIndex`) → les `null` se rangent à la place d'un rang 0
    (`[0,null,null,1,2]`), l'ordre attendu rougit. ⚠️ Ne pas prendre
    `(a ?? Infinity) - (b ?? Infinity)` comme mutation : elle rend le **bon** ordre
    (§ Décision), et « aucune comparaison ne rend `NaN` » n'est pas observable
    depuis l'API publique de `collectConcurrency`.
12. **Aucun lancement du ticket** → `noSpawnReason` et `concurrentCycles: null`
    inchangés.
13. **D1, l'exemption étendue, de bout en bout.** ⛔ Sur un record produit par le
    **vrai pipeline** (`collectConcurrency` → `buildRecord`), pas fabriqué à la
    main : le transcript du cas 1 rend un record dont `concurrentCycles` porte
    `{ ticket, spawnIndex: null }`, et `assertUnmeasuredInvariant` passe **sans**
    entrée `unmeasured` correspondante. Un `concurrentCycles: null` **global** en
    réclame toujours une. Mutation-témoin : retirer le nom `.spawnIndex` de
    l'exemption → le premier rougit. ⚠️ Ne pas satisfaire cette mutation en
    supprimant tout le bloc (§ Décision, D1).

**Non-régression, cas par cas** :

- `__tests__/review-log-baseline-coherence.test.js` — reste vert : le point 9 de la
  portée n'écrit rien dans `baseline.mjs`, y compris le `toEqual` exhaustif de
  `buildSessionRecord`.
- `__tests__/review-log-wiring-coherence.test.js` — reste vert : le marqueur de
  correction et sa clause dans le skill ne bougent pas (point 11 de la portée).
- `__tests__/sdd-telemetry-coherence.test.js` — reste vert : il importe
  `SCHEMA_VERSION` (l. 73) et grave sa valeur, `5`. C'est **lui** qui garde
  l'interdit de bump du § Hors-scope ; un bump en chemin y rougit, et ce rouge-là
  est la **borne du ticket**, pas un test à ajuster.
- `__tests__/skill-size-ceiling-coherence.test.js` — les **cinq** plafonds
  (`PLAFOND_SKILL`, `PLAFOND_PROMPTS`, `PLAFOND_STEPS`, `PLAFOND_CLAUDE_MD`,
  `PLAFOND_RULES`) restent inchangés, et aucun fichier qu'ils mesurent n'est touché.

## Vérification

Depuis le worktree du ticket, dans `claude-config` (`$HOME/.claude`).

**Préalable — `node_modules`.** Les worktrees de ce dépôt vivent en
`<home>/claude-config-wt/<nom>`, **hors** de son arborescence, et `node_modules/`
est gitignoré. Constater, ne pas présumer :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

Échec → `npm install` dans **ce** worktree.

```bash
npm test
```

Suite **complète** : `package.json:6` déclare `"test": "vitest run"` et ce dépôt n'a
**aucun** `vitest.config.*` (constaté le 2026-09-05) — donc aucune exclusion, à la
différence de `backlog-cli`. Pas de `typecheck` : ce dépôt n'en déclare pas.

⚠️ **`npm test` couvre déjà deux des constats qui suivaient ici.**
`sdd-telemetry-coherence.test.js` grave `SCHEMA_VERSION = 5`, et
`skill-size-ceiling-coherence.test.js` mesure `commands/sdd-run-ticket.md` contre un
plafond à marge zéro : un octet ajouté y rougit sans qu'on ait rien à taper. Ce qui
reste ci-dessous n'est donc **pas** une redite de la suite, mais ce qu'elle ne voit
pas : le périmètre du diff, et deux obligations **positives** de prose.

```bash
git diff --stat main...HEAD -- commands/ prompts/ steps/ rules/ CLAUDE.md __tests__/skill-size-ceiling-coherence.test.js tools/review-log/baseline.mjs
git status --porcelain -- commands/ prompts/ steps/ rules/ CLAUDE.md __tests__/skill-size-ceiling-coherence.test.js tools/review-log/baseline.mjs
```

→ **les deux vides**. Constat des points 9 et 11 de la portée. ⚠️ Trois pièges,
chacun payé par une part de cette commande : un diff `main` **deux points** rougirait
sur un commit étranger arrivé sur `main` depuis la création du worktree (d'où
`main...HEAD`) ; un diff seul ne voit que le travail **commité**, or la vérification
tourne avant le commit (d'où `git status --porcelain`) ; et `rules/`, `CLAUDE.md` et
le fichier de plafonds y figurent nommément, faute de quoi un plafond rehaussé ou un
fichier mesuré modifié passerait sans rouge.

```bash
grep -c "quel que soit leur ticket" tools/review-log/write.mjs
grep -n "concurrentCycles\[\${i}\]" __tests__/review-log-write-coherence.test.js
```

→ le premier rend **0** (le JSDoc et le bloc ne portent plus la doctrine renversée,
point 5 de la portée) ; le second doit **encore** rendre une ligne — l'exemption
nomme `.spawnIndex` sans supprimer le balayage (§ Décision, D1). ⛔ Ces deux-là sont
les seules obligations du ticket qu'aucun test ne peut rattraper : `npm test` ne lit
pas les commentaires.

## Challenge

### Passe 1 — 2026-09-05, deux challengers vierges (archi · sceptique)

Conclusion : « spec non maturable en l'état » — trois défauts structurels invalidant
le § Portée, treize constats faux. **Les treize ont été corrigés** dans la rédaction
ci-dessus. **Les trois défauts ont été arbitrés** :

- **A — la règle unique cassait le régime orphelin.** Tranché : **deux populations**
  (R1). Le § Portée dit désormais que la l. 1034 change, au lieu d'affirmer
  l'inverse.
- **B — `assertUnmeasuredInvariant` balaie les entrées imbriquées.** Tranché :
  **étendre l'exemption** à `.spawnIndex` (§ Décision, D1). L'option écartée —
  émettre une entrée `unmeasured` — aurait porté un motif faux et fait entrer un
  chemin indexé dans un champ qui ne porte que des champs de record.
- **C — deux formes rouvraient l'acquis de SKILL-112.** Tranché : **un invariant de
  sortie** (R3), qui ferme les deux sans toucher `closureOf` ni la sémantique D2.

### Passe 2 — 2026-09-05, deux challengers vierges (archi · sceptique)

Passée sur la spec réécrite. Les deux ont **implémenté R1→R4 en prototype** et
rejoué sur les fixtures réelles : leurs constats sont des sorties de programme.
Dix-neuf objections, **toutes retenues**, aucune défendue. Deux ont demandé un
arbitrage, tranché le 2026-09-05 :

- **D — le correcteur du ticket courant redevenait voisin.** Les deux challengers
  l'ont trouvé, par deux transcrits différents (`correcteur B1 · impl B1` ;
  `impl B1 · write B1 · correcteur B1 · relance impl B1`), tous deux rendant
  `[{SKILL-B1, null}]` là où le code livré rend `[]` — le défaut d'origine de
  SKILL-112 réintroduit. Tranché : **R2 à deux étages**. Écartée, la variante
  « filtrer à la sortie » : elle construit une entrée pour la jeter, et déplace le
  motif hors de l'endroit où il s'applique. Gardé par le cas 3 du § Tests, dont les
  formes (b) et (c) sont **neuves**.
- **E — le ticket `personal-hub` prescrit sans porteur.** Une prescription sans id
  n'a jamais de porteur (« escalade traitée mais jamais refermée »). Tranché :
  **ouvert le jour même**, `SDD-24`, cité au § Hors-scope. La citation de
  `format.ts:85-87` y était de surcroît mal appariée — corrigée.

Les dix-sept autres, corrigées sans arbitrage : R3 reniait la borne `ticket !== null`
de R2 (deux régimes mesurés) ; le cas 6 s'appuyait sur une fixture **sans correcteur** ;
le cas 9 (devenu 10) ne discriminait pas sur `SKILL-90` — seul `SKILL-92` rend deux
entrées du même ticket, rangs **0 et 2** ; la mutation-témoin du tri était **vacue**
et « aucun `NaN` » n'était pas observable ; l'exemption D1 telle qu'écrite **vidait**
la branche de `nullPaths` ; le commentaire du cas 8 de SKILL-112 (l. 1704-1708) et
`specs/skill-61.md` § D1 restaient faux, hors portée ; les fixtures neuves manquaient
au § Portée ; « trois constats que la suite ne fait pas » en comptait deux de trop ;
`git diff main...HEAD` ne voyait pas le non-commité, et sa liste omettait `rules/` et
`CLAUDE.md` ; le motif décisif de l'interdit de bump était `SUPPORTED_SCHEMAS` chez le
consommateur vivant, pas la tolérance du type ; la borne de dimensionnement
sur-approximait aussi **par la journée** ; l'ordre décrit en « Ce que R3 ferme » était
l'ordre post-tri alors que R3 s'applique avant ; le cas D1 était satisfaisable sur un
record fabriqué à la main ; et `sdd-telemetry-coherence.test.js` manquait à la
non-régression alors qu'il est le seul garde de l'interdit de bump.

**Sans objection, aux deux passes** : le § Problème (constat rejoué à l'identique,
champ bien consommé par `personal-hub/lib/sdd/axes.ts:250-253`) ; le maintien de
`spawnIndex: null` sur un correcteur (`baseline.mjs:226`) ; `baseline.mjs` intact ;
le § Hors-scope sur `collectTranscriptMetrics`, sur la variante `closureOf`, sur la
troncature et sur l'interdit de `git` dans `~/sdd-metrics` ; l'exactitude de **toutes**
les ancres de ligne du § Portée ; et le préalable `node_modules` / `npm test`, rejoué
vert (35 fichiers, 1580 tests) sur l'état de départ.
