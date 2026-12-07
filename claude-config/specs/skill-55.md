---
id: SKILL-55
title: Contrat de poussee des mesures SDD vers un consommateur externe, cable dans send et deploy
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-22
---

# SKILL-55

## Problème

Les enregistrements de cycle écrits par SKILL-29 vivent dans `~/sdd-metrics/cycles/`,
et **`cycles/` est untracked** — le dépôt a bien un remote et trois commits, mais la
règle « aucun `git` en écriture » de l'écrivain (D11 : 10-15 sessions en parallèle,
`index.lock`) fait que rien de ce qui est produit depuis le 2026-08-19 n'a jamais quitté
ce disque. Le baseline, lui, est committé. La donnée la plus récente est la seule non
sauvegardée.

Deuxième manque, distinct du premier : vingt fichiers JSON ne se consultent pas. Le
dépouillement du 2026-08-22 (20 cycles) a demandé une session dédiée et des scripts
jetables ; il n'existe aucun endroit où *regarder* les mesures au fil de l'eau.

L'utilisateur veut donc un consommateur externe — sa base personnelle, `personal-hub` —
qui **stocke** les enregistrements et les **affiche**. Et il veut pouvoir faire évoluer
ce consommateur (table, colonnes, page) **sans revenir ici**.

C'est cette dernière exigence qui décide de la forme. Un script local qui écrirait
directement dans la base du consommateur connaîtrait ses credentials, son schéma et ses
colonnes : chaque changement de table ramènerait le travail dans `claude-config`. Le
découpage ne tiendrait pas.

Ce ticket livre donc la **moitié productrice** de la frontière, et rien d'autre :
le contrat, l'outil qui l'émet, et son câblage. La moitié consommatrice (route, table,
page) est un travail séparé, dans `personal-hub`, qui n'a besoin que de ce document.

## Décision

### Sens de la frontière : le producteur pousse, le consommateur ne tire pas

`claude-config` **POSTe** vers un endpoint HTTP. Il ne sait pas ce qu'il y a derrière :
ni base, ni schéma, ni colonnes, ni credentials de stockage. Le contrat est **l'endpoint
et son payload**, jamais le format de stockage.

Conséquence recherchée : le consommateur peut refaire sa table entière sans qu'une ligne
change ici.

Le sens inverse — le consommateur lit `~/sdd-metrics` — a été écarté : il obligerait
`/send` à appeler un script du consommateur, ce qui recouple exactement ce que le
découpage cherche à séparer.

### Le fichier de cycle reste la source ; le payload en est une projection

⚠️ Règle de sens de lecture, non négociable : `schema: 1` (SKILL-29) existe pour une
raison qui n'est pas ce contrat — c'est le fichier sur disque qui a permis l'analyse du
2026-08-22, y compris sur des champs que personne n'avait prévu d'exploiter
(`findings[].reviewers`). Le payload est une **projection** du fichier — aujourd'hui
l'identité. Le contrat ne doit **jamais** dicter ce que l'écrivain met sur disque.

---

## LE CONTRAT

> Ce bloc est la promesse faite au consommateur. Il se lit seul, sans le reste de cette
> spec. Toute évolution du contrat passe par un incrément de `schema` (voir *Évolution*).

### Transport

```
POST <SDD_PUSH_URL>
Authorization: Bearer <SDD_PUSH_TOKEN>
Content-Type: application/json
```

Les deux valeurs sont lues dans l'environnement du producteur. **Si l'une des deux est
absente, le producteur ne fait rien et sort 0** — la poussée est désactivée par défaut,
et un poste sans consommateur ne voit jamais d'erreur.

### Corps

```json
{
  "schema": 1,
  "cycles": [
    { "id": "2026-08-22-SKILL-26-97cfdd24-s00", "record": { "schema": 1, "ticket": "SKILL-26", "…": "…" } }
  ]
}
```

| Champ | Règle |
|---|---|
| `schema` | Entier. Version du format de `record`, recopiée du champ `schema` des fichiers. **Un lot ne mêle jamais deux versions** : le producteur groupe et émet un POST par version. |
| `cycles` | Tableau non vide, au plus **500** éléments. Au-delà, le producteur découpe en plusieurs POST. Le consommateur peut donc borner son corps à ~4 Mo. |
| `cycles[].id` | Le nom du fichier sans `.json`, produit par `recordPath` (`tools/review-log/write.mjs`), **non vide**. La forme habituelle (`<AAAA-MM-JJ>-<TICKET>-<session8>-s<NN>`) est **indicative**, jamais une règle que le producteur OU le consommateur doivent faire respecter — `recordPath` produit aussi `date-inconnue`, `nosession`, `sxx`, et le suffixe `-2`/`-3`… d'une collision (`writeRecord`). Le producteur ne la valide pas et n'écarte aucun enregistrement sur ce motif ; **le consommateur ne doit pas non plus l'exiger** — son seul contrôle légitime est la non-vacuité. **C'est la clé d'identité au sein du lot envoyé.** Le nom de fichier n'est garanti unique que **PAR RÉPERTOIRE** côté écrivain (`writeRecord` n'écrase jamais un fichier existant, mais deux dossiers peuvent porter le même basename) — ce n'est donc **pas** une unicité globale ; c'est pourquoi le producteur dédoublonne par `id` avant l'émission (§ « Ce que le producteur promet », n° 1), en conservant la première occurrence rencontrée. |
| `cycles[].record` | Le contenu du fichier, **verbatim**. Aucun champ ajouté, aucun retiré, aucun réordonné, aucune valeur normalisée. |

`id` est délibérément **à côté** de `record`, jamais dedans : c'est ce qui permet à
`record` de rester strictement verbatim.

### Réponses attendues du consommateur

| Code | Corps | Signification |
|---|---|---|
| `200` | `{ "ingested": N, "skipped": M }` | Lot accepté. `N` nouveaux, `M` dont l'`id` était déjà connu. |
| `400` | `{ "error": "unknown schema", "supported": [1] }` | `schema` inconnu du consommateur. |
| `401` | — | Token absent ou invalide. |

**Le consommateur ne met jamais à jour une ligne existante** (`ON CONFLICT DO NOTHING`).
Un `id` déjà reçu est un doublon, pas une correction : les fichiers de cycle ne sont
jamais réécrits en amont. C'est ce qui rend le POST rejouable sans effet de bord.

**Le consommateur refuse en `400` toute version de `schema` qu'il ne connaît pas.**
C'est la seule règle du contrat qui lui soit imposée, et elle n'est pas négociable :
sans elle, un futur `schema: 2` remplirait la base de lignes à moitié vides sans que
rien ne rougisse. Un contrôle qui ne peut pas rougir n'est pas un contrôle.

### Ce que le producteur promet

1. Un `id` n'est jamais réémis avec un `record` différent.
2. `record` valide le `schema` numéroté (`1`, ou une version ultérieure — `2` depuis
   SKILL-61, `3` depuis SKILL-63, `4` depuis SKILL-69) tel que décrit par `specs/skill-29.md` de ce dépôt (la
   description qui fait foi ; le tableau du README de `~/sdd-metrics` en est le résumé). Le
   producteur ne promet PAS `schema: 1` en particulier — voir *Évolution* — seulement que
   `record` est conforme à la version qu'il porte.
3. Il émet **tout** le corpus lisible à chaque appel — c'est un rattrapage complet, pas
   un delta. Le consommateur doit donc tolérer de recevoir N fois les mêmes `id`.
4. Il n'attend **rien** du consommateur. Toute réponse, tout échec réseau, tout timeout
   est écrit sur stderr et le code de sortie reste **0**.

### Ce que le contrat ne dit pas

Rien sur les colonnes, les index, les politiques RLS, la pagination, l'affichage, les
agrégats, ni le moment auquel le consommateur les calcule. Le consommateur est libre —
c'est l'objet même du découpage.

Recommandation non contraignante, à l'usage de qui écrira la table : conserver
`record` entier dans une colonne `jsonb`. C'est ce qui laisse projeter de nouvelles
colonnes plus tard sans jamais revenir ici, et c'est la propriété qui rend le découpage
réel plutôt que théorique.

### Ce qui est hors contrat

`~/sdd-metrics/baseline/` n'est **pas** poussé. Ce n'est pas un cycle, il ne suit pas
`schema: 1`, il est unique, périssable — et déjà committé, donc déjà sauvegardé. Le
faire entrer dans un contrat conçu pour un flux serait de la complexité sans contrepartie.

### Évolution

Un changement du format des cycles incrémente `schema` chez l'écrivain (SKILL-29), pas
ici. Le producteur groupe par version et émet un POST par version ; le consommateur
refuse celles qu'il ne connaît pas. Une rupture est donc toujours **visible et bornée** :
les versions connues continuent d'entrer.

Versions émises à ce jour : `schema: 1` (posé par SKILL-29), `schema: 2` (SKILL-61, champ
`concurrentCycles`), `schema: 3` (SKILL-63, champ `tokensAtSpawn`), `schema: 4` (SKILL-69,
couple `subagentReportedTokens`/`subagentReportedTokensByRole` — renommé de
`subagentTokens`/`subagentTokensByRole` — et deux champs `null` nommant le contexte relu des
sous-agents, non mesuré), `schema: 5` (SKILL-103, champs `shaVerifiedReason` à la racine et
`refVerifiedReason`/`shaReachableFromBranchReason` dans `findings[]`, présents uniquement
quand le champ mesuré qu'ils accompagnent vaut `false`), `schema: 6` (SKILL-123, champ
`severity` dans `findings[]` — `bloquant`/`mineur`, ou `null` quand le rapport de
relecteur n'en portait pas —, plus une **quatrième valeur** de `disposition`, `écarté`,
qui n'ajoute aucun champ mais élargit un énuméré que le consommateur lit) et `schema: 7`
(SKILL-251, champs `axis` dans `findings[]` — un entier de `1` à `4`, ou `null` — et
`lenses` à la racine — un tableau d'entiers de `1` à `4` ou de `null`, ou `null` entier
quand les lentilles sont inconnues ; l'accepter chez le consommateur est SDD-30).
Le consommateur qui n'accepte
encore qu'une version antérieure refuse la plus récente en `400` — non bloquant pour le
producteur (§ Ce que le producteur promet, n° 4) — jusqu'à ce qu'un ticket dédié
de `personal-hub` l'accepte.

⚠️ **Cette liste n'est pas facultative** : c'est la seule page du dépôt qui énumère les
versions émises et leur ticket porteur. Tout ticket qui bouge `SCHEMA_VERSION` la met à
jour **dans le même commit** — un lecteur qui y trouve une dernière version périmée en
déduit un « prochain incrément légitime » déjà consommé, et deux formats incompatibles
portent alors le même numéro chez le consommateur. Un garde mécanise l'exigence :
`__tests__/review-log-write-coherence.test.js` rougit si la version émise par
`tools/review-log/write.mjs` n'est pas nommée ici (repris par SKILL-251 : le garde
d'origine, dans un fichier de test de télémétrie, a été retiré avec lui par SKILL-156).

Échappatoire prévue mais **non livrée** ici : quand le corpus dépassera le millier de
cycles, ré-émettre tout à chaque appel deviendra bête. Le remède est un `GET` rendant
les `id` connus, que le producteur diffe en local. À ne pas construire avant d'en avoir
besoin.

---

### `tools/sdd-push/push.mjs`

Un outil de harnais, du même genre que `tools/review-log/write.mjs` et
`tools/backlog/backlog.mjs`, et soumis aux mêmes principes :

- **Chemin dérivé, jamais configuré.** Le corpus est `<home>/sdd-metrics/cycles`, dérivé
  de `os.homedir()`. Les tests injectent le home, ils ne le configurent pas. Seules
  `SDD_PUSH_URL` et `SDD_PUSH_TOKEN` viennent de l'environnement — parce que ce sont des
  coordonnées d'un système tiers, pas un chemin local.
- **No-op silencieux si rien à faire.** Config absente, dépôt absent, `cycles/` vide :
  message sur stderr, sortie 0, aucune requête.
- **Lecture seule sur `~/sdd-metrics`.** Aucun `git`, aucune écriture, aucun fichier de
  marque. ⛔ Aucun `backlog init`, jamais.
- **Ne bloque jamais l'appelant.** Toute erreur — réseau, timeout, `4xx`, `5xx`, JSON
  illisible — est rapportée sur stderr et le code de sortie reste 0. C'est la tolérance
  qui autorise le câblage dans `/send` et `/deploy`.

Un fichier de cycle illisible ou sans champ `schema` numérique est **ignoré avec un
motif sur stderr**, jamais envoyé et jamais bloquant : un fichier corrompu ne doit pas
priver les dix-neuf autres de sauvegarde.

Sortie nominale, une ligne par version émise :

```
[sdd-push] schema 1 : 20 cycles envoyés en 1 lot — 20 ingérés, 0 déjà connus
```

### Câblage

Même forme que le hook backlog de l'Étape 4.5 de `/send` : résolution du chemin par
`node -e`, garde `[ -f "$TOOL" ]` → no-op total si absent.

```bash
TOOL="$(node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','sdd-push','push.mjs'))")"
[ -f "$TOOL" ] && node "$TOOL" || true
```

- **`commands/send.md`** — après l'Étape 4.6, avant l'Étape 5 (Confirmation). À ce point
  les statuts `merged`/`shipped` sont posés et le push éventuel est fait : le cycle est
  terminé.
- **`commands/deploy.md`** — après l'Étape 4.1 (Push), avant l'affichage de confirmation.

Dans les deux skills, la prose accompagnant le bloc doit dire **explicitement** que le
hook ne peut pas faire échouer la commande, et pourquoi : c'est la même règle que le
hook backlog (tolérance INFRA-11), et c'est ce qui interdit à une panne de `personal-hub`
de bloquer une livraison.

⚠️ Chaque commande porte son propre `cd` ou n'en a pas besoin (SKILL-32 : le `cwd`
n'est pas persistant entre les appels shell). Ici l'outil résout son corpus par
`os.homedir()`, donc il est indifférent au `cwd` — ne pas ajouter de `cd`.

### Ce qui n'est pas câblé, et pourquoi

- **Étape 6.8 de `/sdd-run-ticket`** (juste après l'écriture du fichier) : rejeté. Cela
  mettrait un appel réseau dans le chemin critique du cycle. Tout D11 consiste à garantir
  que le cycle ne casse pas parce que le magasin de mesures se comporte mal.
- **Un hook `Stop` / `SessionEnd`** : rejeté. Il tirerait à vide sur toutes les sessions
  sans cycle, et déclencherait 10-15 poussées concurrentes du même contenu.
- **Une tâche planifiée** : rejetée. C'est le déclencheur qui échoue en silence et donne
  une fausse confiance — on croit la donnée sauvegardée alors qu'elle ne l'est plus
  depuis des semaines.

Le déclencheur n'a pas besoin d'être fiable, seulement assez fréquent : l'outil balaie
tout le corpus et le consommateur ignore les doublons, donc rater dix déclenchements ne
coûte rien — le onzième rattrape tout.

## Portée

- Ce document — le contrat est le livrable principal, `personal-hub` sera construit
  contre lui.
- `tools/sdd-push/push.mjs`.
- `__tests__/sdd-push-coherence.test.js`.
- Câblage dans `commands/send.md` et `commands/deploy.md`, avec leur prose de tolérance.
- Mention des deux variables `SDD_PUSH_URL` / `SDD_PUSH_TOKEN` là où ce dépôt documente
  déjà son état local non versionné (cf. SKILL-39) — **sans jamais y écrire de valeur**.

## Hors-scope

- **Tout ce qui vit dans `personal-hub`** : route `/api/sdd/ingest`, entrée dans
  `API_TOKEN_EXCEPTIONS` de `proxy.ts`, migration `sdd_cycles`, page. Tickets séparés,
  dans ce dépôt-là.
- **Toute modification de `~/sdd-metrics`** : pas de commit, pas de fichier, pas de
  README retouché. Le dépôt de données reste ce qu'il est.
- **Toute modification de `tools/review-log/write.mjs`** ou du schéma des cycles. Le
  contrat consomme `schema: 1`, il ne le fait pas évoluer.
- **L'échappatoire incrémentale** (`GET` des `id` connus) : décrite dans le contrat comme
  extension prévue, non livrée.
- **Le baseline.**
- L'analyse et les agrégats : ils se font en conversation, à partir de la donnée. Ce
  ticket ne livre aucun rapport.

## Tests

`__tests__/sdd-push-coherence.test.js`. Toutes les entrées/sorties sont injectées (`deps`) :
aucun test ne lit le vrai `~/sdd-metrics`, aucun n'émet de requête réelle.

### `resolveConfig(env)`

- `SDD_PUSH_URL` et `SDD_PUSH_TOKEN` présents → `{ url, token }`.
- L'une des deux absente → `null` (et non un objet à champ vide).
- Les deux absentes → `null`.
- Valeur présente mais vide ou uniquement des espaces → traitée comme absente.

### `collectCycles(root, deps)`

- Deux mois de sous-dossiers → tous les fichiers sont ramassés, `id` = nom sans `.json`.
- `record` est **strictement** égal au contenu du fichier (comparaison profonde, y
  compris l'ordre des clés préservé par le parse).
- Fichier au JSON illisible → ignoré, motif sur stderr, les autres passent.
- Fichier sans `schema` numérique → ignoré, motif sur stderr, les autres passent.
- `cycles/` absent → tableau vide, pas d'exception.
- Racine absente → tableau vide, pas d'exception.
- Un fichier qui n'est pas `.json` → ignoré sans motif.

### `groupBySchema(cycles)`

- Corpus mono-version → une seule entrée.
- Corpus mêlant `schema: 1` et `schema: 2` → deux entrées, chacune ne contenant que
  ses propres cycles.
- Corpus vide → aucune entrée.

### `chunk(items, size)`

- Longueur exactement `size` → un seul lot.
- Longueur `size + 1` → deux lots, le second à un élément.
- Longueur 0 → aucun lot (et non un lot vide).

### `buildPayload(schema, cycles)`

- Fonction **pure**. Rend `{ schema, cycles }`, `cycles` inchangé.
- Ne recopie ni ne mute les `record` reçus.

### `postBatch(url, token, payload, deps)`

- `200` avec `{ ingested, skipped }` → rend ces compteurs.
- `200` au corps illisible → rend un résultat marqué en erreur, ne jette pas.
- `400 unknown schema` → rend un résultat en erreur portant le motif du corps.
- `401` → rend un résultat en erreur portant le code.
- `5xx` → rend un résultat en erreur.
- Le transport jette (réseau coupé, timeout) → rend un résultat en erreur, **ne
  propage jamais**.
- L'en-tête `Authorization: Bearer <token>` est bien posé (assertion sur l'appel injecté).

### `main(argv, deps)` — l'orchestrateur

Il est testé au même titre que le reste : c'est ici que passent la tolérance et le code
de sortie, et les omettre serait l'anti-pattern documenté dans le `CLAUDE.md` global.

- Config absente → sortie `0`, **aucune** requête émise, motif sur stderr.
- Corpus vide → sortie `0`, aucune requête, motif sur stderr.
- Corpus mono-version de 3 cycles → une requête, sortie `0`, ligne de bilan sur stdout.
- Corpus de 501 cycles → **deux** requêtes, sortie `0`.
- Corpus à deux versions → **une requête par version**, sortie `0`.
- Une requête échoue (`5xx`), une autre réussit → sortie **`0`**, les deux résultats
  rapportés.
- Toutes les requêtes échouent → sortie **`0`**.
- Le transport jette → sortie **`0`**.
- Aucun chemin de `main` ne rend un code non nul. Un test énumère les scénarios d'échec
  et assert `0` sur chacun : c'est la promesse n° 4 du contrat, et c'est elle qui rend
  le câblage dans `/send` et `/deploy` acceptable.

### Câblage — `__tests__/sdd-push-wiring-coherence.test.js`

- `commands/send.md` contient le bloc d'appel, et il est situé **après** l'Étape 4.6 et
  **avant** l'Étape 5.
- `commands/deploy.md` contient le bloc d'appel, situé **après** l'Étape 4.1.
- Les deux blocs portent la garde `[ -f "$TOOL" ]`.
- Aucun des deux blocs ne contient de `cd` (SKILL-32 : inutile ici, et un `cd` erroné
  serait silencieux).
- Le chemin `tools/sdd-push/push.mjs` cité dans les skills existe réellement sur le
  disque — symétrie liste/dossier, dans l'esprit de SKILL-51.

## Vérification

```bash
cd ~/.claude && npm install && npm test
```

⚠️ Les worktrees de `claude-config` vivent **hors** de son arborescence
(`<home>/claude-config-wt/<nom>`) et `node_modules/` y est gitignoré : `npm install` est
un préalable **explicite** à `npm test`, pas un no-op.

Puis, à la main, la vérification qui compte — que le no-op est réel :

```bash
env -u SDD_PUSH_URL -u SDD_PUSH_TOKEN node tools/sdd-push/push.mjs; echo "exit=$?"
```

Doit afficher un motif sur stderr, aucune requête, et `exit=0`.
