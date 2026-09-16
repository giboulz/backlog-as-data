---
id: SKILL-60
title: Grammaire des id de cycle : push.mjs ecarte des enregistrements legitimes
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-22
---

# SKILL-60

## Problème

`tools/sdd-push/push.mjs` (SKILL-55) filtre les fichiers de cycle par une expression
régulière, `CYCLE_ID_RE`, et **écarte silencieusement** ceux qui n'y répondent pas. Or
elle ne décrit pas ce que l'écrivain amont produit réellement. Trois écarts constatés en
lisant `recordPath` et `writeRecord` (`tools/review-log/write.mjs`) :

1. **Le suffixe de collision.** `writeRecord` n'écrase jamais un fichier existant : sur
   `EEXIST` il boucle et écrit `<base>-2.json`, `<base>-3.json`, jusqu'à 1000. Ces
   enregistrements sont **légitimes et voulus** — c'est la garantie « un constat déjà
   écrit ne se réécrit pas ». Leur nom se termine par `-2`, pas par `-s<NN>` : ils ne
   matchent jamais, donc ils ne sont **jamais poussés**.
2. **`spawnIndex` ≥ 100.** `String(record.spawnIndex).padStart(2, '0')` rend `100` pour
   100 — trois chiffres. `CYCLE_ID_RE` exige `\d{2}` exactement.
3. Le commentaire de `CYCLE_ID_RE` affirme que le segment médian n'est volontairement pas
   découpé « pour ne pas recréer ici une connaissance du format que seul `write.mjs` doit
   détenir » — puis encode ce format à un grain plus grossier, et se trompe deux fois.

**Conséquence.** Un enregistrement de cycle parfaitement lisible reste sur le disque que
`SKILL-55` existe pour sauvegarder. C'est le § Problème de ce ticket réintroduit, pour
exactement les enregistrements qu'une collision a produits — donc, le chemin réaliste,
ceux d'une session où `spawnIndex` n'a pas pu être mesuré (`sxx` deux fois pour le même
ticket, la même session, le même jour), c'est-à-dire là où la mesure est **déjà**
dégradée et où la perte coûte le plus cher.

Et la promesse n° 3 du contrat livré — « il émet **tout** le corpus lisible à chaque
appel » — est de ce fait **fausse**.

**État actuel : latent, pas actif.** La grammaire passée sur les 39 fichiers du corpus au
2026-08-22 : **0 hors grammaire**. Rien n'a été perdu à ce jour.

### D'où vient ce défaut

Le finding n° 3 de la gate de `SKILL-55` disait vrai — le producteur émettait des `id`
que le contrat déclarait impossibles. Deux remèdes existaient, et l'implémenteur a pris
le mauvais :

- **élargir la grammaire du contrat** = un changement du *quoi*, donc une escalade **E1**,
  hors de ses mains ;
- **écarter les fichiers** = un changement du *comment*, dans ses mains — retenu.

Le second échange un échec **visible chez le consommateur** (un `400`, un compteur
`skipped`) contre un échec **muet chez le producteur**, dont la seule trace est une ligne
de stderr dans un `/send` que personne ne lit. C'est la pathologie que la spec de
`SKILL-55` dénonce deux fois — « le déclencheur qui échoue en silence et donne une fausse
confiance » — et que le finding n° 4 de la même gate visait. Le correctif du n° 3 l'a
réintroduite sous un autre nom. La règle « un seul tour » de revue ne pouvait pas
l'attraper : c'est son prix assumé, pas un raté d'exécution.

## Décision

### Retirer `CYCLE_ID_RE`, ne pas l'élargir

L'`id` est le nom du fichier sans `.json`, **sans validation de forme**. C'est déjà la
définition qu'en donne le contrat ; le filtre est ce qui s'en écartait.

Deux remèdes ont été pesés :

| | Remède | Verdict |
|---|---|---|
| (a) | Élargir l'expression pour couvrir `-N`, `s\d+`, etc. | **Rejeté** |
| (b) | La retirer | **Retenu** |

Pourquoi (a) est rejeté : il maintient dans `push.mjs` une **seconde copie** de la
grammaire que `recordPath` détient — la duplication qui vient déjà de produire trois
erreurs dans dix lignes, et que `SKILL-56` a justement supprimée du README de
`~/sdd-metrics` pour ce motif (« deux copies d'une même description dérivent en
silence »). Une expression élargie serait fausse au prochain changement de `recordPath`,
et fausse **de la même manière** : en écartant sans bruit.

Pourquoi (b) ne perd aucune garde : un fichier étranger déposé sous `cycles/` est déjà
écarté **en amont** par le contrôle qui le précède — `typeof record.schema !== 'number'`
→ ignoré avec motif. La grammaire ne protégeait donc de rien que ce contrôle ne couvre.
Le dédoublonnage par `id` (finding n° 5) est **conservé tel quel** : lui protège d'un vrai
risque, deux fichiers de même basename dans deux dossiers.

### Le consommateur n'est pas affecté — vérifié, pas supposé

`app/api/sdd/ingest/route.ts` de `personal-hub` ne valide l'`id` que par
`typeof id !== 'string' || id.trim() === ''`. Il ne connaît aucune grammaire. Élargir ou
retirer celle du producteur lui est donc **invisible**.

Corollaire : **aucun incrément de `schema`**. Le format de `record` ne change pas, et la
version sert à protéger le consommateur d'un format qu'il ne saurait pas lire — ce n'est
pas le cas ici. Incrémenter forcerait une mise à jour de `SUPPORTED_SCHEMAS` là-bas pour
un changement qui ne le concerne pas.

### Corriger le contrat lui-même

La ligne `cycles[].id` du § Corps de `specs/skill-55.md` annonce la grammaire
`<AAAA-MM-JJ>-<TICKET>-<session8>-s<NN>`. Elle était déjà incomplète à la livraison : elle
ne couvre ni `date-inconnue`, ni `nosession`, ni `sxx` — trois sorties que `recordPath`
produit et que l'implémentation livrée tolère pourtant. La corriger pour dire ce qui est
vrai :

- l'`id` est **le nom du fichier sans `.json`**, produit par `recordPath` de
  `tools/review-log/write.mjs` ;
- la forme donnée est **indicative**, jamais une règle que le consommateur doit faire
  respecter ;
- le producteur ne la valide pas et n'écarte aucun enregistrement sur ce motif.

⚠️ C'est une **précision d'une description déjà fausse**, pas une évolution du contrat :
elle ne change ni le payload, ni les codes de retour, ni ce que le consommateur doit
faire. Le § Évolution de `skill-55.md` (incrément de `schema`) n'a donc pas à être suivi.
Ne pas non plus toucher au reste du contrat.

## Portée

- `tools/sdd-push/push.mjs` : retrait de `CYCLE_ID_RE` (constante exportée **et** son
  usage dans `collectCycles`), et du commentaire de 9 lignes qui la justifie.
- `__tests__/sdd-push-coherence.test.js` : retrait ou retournement des assertions qui verrouillaient
  l'écart, plus les cas ci-dessous.
- `specs/skill-55.md` : correction de la ligne `cycles[].id` du § Corps, et de rien
  d'autre.

## Hors-scope

- **Le dédoublonnage par `id`** (finding n° 5 de la gate SKILL-55) : conservé à
  l'identique, motifs compris. Il ne repose pas sur la grammaire.
- **Tout autre contrôle de `collectCycles`** : `schema` non numérique, JSON illisible,
  fichier illisible, sous-dossier illisible. Aucun ne change.
- **`tools/review-log/write.mjs`** : ni `recordPath`, ni `writeRecord`, ni le suffixe de
  collision. C'est le lecteur qui est faux, pas l'écrivain.
- **`personal-hub`** : rien. Vérifié ci-dessus, le changement lui est invisible.
- **Le § Évolution et l'incrément de `schema`** : sans objet.
- Toute modification de `~/sdd-metrics`.

## Tests

`__tests__/sdd-push-coherence.test.js`, groupe `collectCycles`. Toutes les entrées/sorties restent
injectées : aucun test ne lit le vrai `~/sdd-metrics`.

### Les formes que `recordPath` produit passent toutes

Un cas par sortie réelle de `recordPath` — c'est la liste qui verrouille le défaut :

- `2026-08-22-SKILL-26-97cfdd24-s00` (nominal) → ramassé.
- `2026-08-22-SKILL-26-97cfdd24-s00-2` (**suffixe de collision**) → ramassé. ⚠️ Ce cas
  seul rougirait si `CYCLE_ID_RE` était réintroduite : c'est le test qui porte le ticket.
- `2026-08-22-SKILL-26-97cfdd24-s99-1000` (dernière tentative de la boucle `wx`) → ramassé.
- `2026-08-22-SKILL-26-97cfdd24-s100` (`spawnIndex` ≥ 100) → ramassé.
- `date-inconnue-SKILL-26-97cfdd24-sxx` (date et `spawnIndex` non mesurés) → ramassé.
- `2026-08-22-SKILL-26-nosession-s00` (session absente) → ramassé.
- `2026-08-22-SKILL_26-97cfdd24-s00` (ticket assaini, `_` au lieu de `-`) → ramassé.

### Aucun enregistrement n'est écarté sur la forme de son nom

- Un nom arbitraire (`notes`, `2026-truc`, `a`) **avec** un `schema` numérique → ramassé,
  **aucun motif** sur stderr. Le producteur ne juge pas les noms.
- Le même nom arbitraire **sans** `schema` numérique → ignoré, motif sur stderr. C'est le
  contrôle amont qui écarte, et lui seul.

### Ce qui ne change pas — assertions de non-régression

- Deux fichiers de même basename dans deux dossiers → **un seul** ramassé, motif sur
  stderr distinguant « doublon identique » de « DOUBLON AVEC UN CONTENU DIFFÉRENT »,
  première occurrence conservée.
- JSON illisible → ignoré avec motif ; les autres passent.
- Fichier illisible (`readFileSync` jette) → ignoré avec motif ; `main` sort **0**.
- Sous-dossier illisible → motif sur stderr, le corpus restant est traité.
- Racine absente / `cycles/` absent → tableau vide, **sans** motif, pas d'exception.
- Un fichier qui n'est pas `.json` → ignoré sans motif.

### Surface exportée

- `CYCLE_ID_RE` n'est plus exportée par `tools/sdd-push/push.mjs`. Un test le constate —
  sinon une réintroduction passerait inaperçue.

### Cohérence spec ↔ code — `__tests__/sdd-push-wiring-coherence.test.js`

- `specs/skill-55.md` ne contient plus la forme `-s<NN>` présentée comme une grammaire à
  faire respecter, et sa ligne `cycles[].id` dit que la forme est **indicative**.
- `tools/sdd-push/push.mjs` ne contient plus l'identifiant `CYCLE_ID_RE` (grep littéral).

## Vérification

```bash
cd ~/.claude && npm install && npm test
```

⚠️ Les worktrees de `claude-config` vivent **hors** de son arborescence
(`<home>/claude-config-wt/<nom>`) et `node_modules/` y est gitignoré : `npm install` est
un préalable **explicite**, pas un no-op.

Puis, à la main, la vérification qui porte le ticket — fabriquer un fichier au nom
suffixé dans un dépôt de mesures jetable et constater qu'il est ramassé :

```bash
node -e '
const fs=require("fs"),os=require("os"),path=require("path");
const root=fs.mkdtempSync(path.join(os.tmpdir(),"sdd60-"));
fs.mkdirSync(path.join(root,"cycles","2026-08"),{recursive:true});
const rec={schema:1,ticket:"T-1"};
for (const n of ["2026-08-22-T-1-abcd1234-s00.json","2026-08-22-T-1-abcd1234-s00-2.json"])
  fs.writeFileSync(path.join(root,"cycles","2026-08",n), JSON.stringify(rec));
const m=require(path.join(os.homedir(),".claude","tools","sdd-push","push.mjs"));
console.log(root);
'
```

(le chemin rendu sert d'entrée à `collectCycles` ; les **deux** fichiers doivent en
ressortir). ⛔ Ne jamais faire cette vérification dans le vrai `~/sdd-metrics`.
