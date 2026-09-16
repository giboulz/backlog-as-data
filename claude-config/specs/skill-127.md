---
id: SKILL-127
title: Reecrire le plafond de taille de fichier sur sa vraie raison : cout de contexte mesure, pas navigation de l agent
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-09-12
---

# SKILL-127

## Problème

**Une décision a été prise le 2026-08-01, et elle n'a jamais été appliquée.**

`projects/C--Users-gibou-whereismycard/memory/feedback_800_line_rule_removed.md`
(type `feedback`, `modified: 2026-08-02`) :

> La règle « Fichier > 800 lignes à découper avant d'y ajouter » (CLAUDE.md global,
> § Règles de test) est **supprimée** (utilisateur, 2026-08-01).
>
> **Why:** elle avait été écrite **pour l'agent** (aide à la navigation), pas pour
> l'utilisateur qui n'écrit jamais de code. Un seuil dur force des refactors risqués sans
> valeur produit (ex. CART-11 sur whereismycard, parké).
>
> **How to apply:** découper un fichier est désormais au **jugement de l'agent** — quand
> *lui* peine à le lire/modifier, pas à un nombre de lignes. Ne plus ouvrir de ticket
> « fichier > N lignes » par automatisme ; ne plus disposer un finding de revue
> « > 800 lignes » comme obligatoire. **À répercuter dans le CLAUDE.md global (repo
> claude-config)** — le texte du seuil y vit encore ; tant qu'il n'est pas retiré, les
> sous-agents relecteurs continueront de le citer.

Le texte vit toujours en `CLAUDE.md` lignes 198-208 (538 octets). **Sa dernière phrase
s'est vérifiée à la lettre** : le 2026-09-12, six semaines plus tard, la gate `deep` de
SKILL-121 a ouvert une escalade E1 au seul motif que le module livré naissait à 953
lignes (`specs/skill-121.md`, § Escalades).

Deux faits achèvent le dossier :

1. **La raison écrite est fausse.** `CLAUDE.md:203` dit « seuil ergonomique pour l'agent
   […] navigue mal au-delà de 800 (offset/limit ciblés, repères perdus) ». Constat du
   2026-09-12 : `tools/sdd-telemetry/autostart.mjs` — **953 lignes, 43 684 octets (LF)** —
   revient en **un seul appel `Read`, complet** ; huit faits en ont été tirés et vérifiés
   un à un par `sed -n '<ligne>p'`, dont quatre pris après la ligne 700. La vraie limite
   est la **troncature** : `__tests__/telemetry-autostart-coherence.test.js` (1566 lignes,
   75 672 octets) est coupé à la ligne 935.
2. **Le périmètre est celui d'un autre projet.** `db/repo/*.ts`, `lib/**/*.ts`,
   `components/**/*.tsx` sont les chemins de `whereismycard`. Dans `claude-config` la
   règle ne s'applique littéralement à **rien**.

⚠️ **Pourquoi la décision s'est perdue** : elle est classée dans la mémoire du projet
`whereismycard`, et `projects/` est **gitignoré** (`.gitignore:16`). Elle n'a donc jamais
croisé ni un grep de `claude-config`, ni son historique git. `git log -S "800 lignes" --
CLAUDE.md` ne rend qu'un seul commit, celui de la mise sous suivi : la règle est restée
**par défaut**, jamais re-décidée.

## Décision

### D1 — Ce ticket applique la décision du 2026-08-01 : **plus aucun seuil chiffré**

⛔ La règle réécrite ne porte **aucun nombre** — ni lignes, ni octets, ni tokens.
Découper est au **jugement de l'agent**, exactement comme l'utilisateur l'a tranché.

Deux raisons, et la seconde a été mesurée pendant la maturation de ce ticket :

- **Un seuil dur force des refactors sans valeur produit** — le motif d'origine, et
  l'escalade de SKILL-121 en est l'illustration fraîche ;
- **aucun nombre ne serait vrai deux fois.** La troncature dépend de la densité
  octets/token, qui varie **de 1,70 à 2,13 dans ce dépôt** : les 935 lignes rendues avant
  la coupe pèsent 42 414 octets (1,70 o/token), alors que la moyenne du même fichier vaut
  2,13. Un seuil en octets serait donc faux de 25 % d'un fichier à l'autre, et le plafond
  de l'outil peut changer sans préavis. C'est ce qu'une première rédaction de ce ticket
  avait raté : elle dérivait « ≈53 Ko » de la moyenne du fichier entier au lieu de la
  densité de la partie réellement rendue.

### D2 — Ce que la règle énonce à la place : la contrainte réelle et son **signal**

La contrainte n'est pas de se repérer dans un gros fichier : c'est qu'au-delà d'un
plafond de l'outil, **une lecture intégrale revient tronquée**.

Le signal n'est donc pas un nombre à maintenir, c'est un **fait que l'outil affiche** :
son message de troncature nomme la ligne de coupe et met en garde contre une réponse
formée sur la seule page rendue. La règle dit au lecteur de le prendre au sérieux —
paginer, ou constater que le fichier est devenu coûteux à lire d'un trait.

⚠️ **Honnêteté sur ce que ce signal prouve et ne prouve pas** : l'outil *prévient*, il ne
laisse pas répondre en silence. Le risque réel n'est donc pas une troncature invisible,
c'est de **passer outre l'avertissement**. La règle écrit cela, et rien de plus fort —
affirmer un mode de panne silencieux serait refaire à l'identique le défaut qu'on corrige.

⛔ **Ne pas transformer la troncature en seuil déguisé** (« découper dès que ça tronque »)
: c'est un constat qui informe le jugement, pas un déclencheur obligatoire. Un fichier
qu'on lit en deux pages et auquel personne ne touche ne demande rien.

### D3 — Le geste : au jugement, avec ses deux interdits opératoires

Ce que la règle prescrit :

- découper quand l'agent **peine réellement** à lire ou modifier le fichier ;
- ⛔ **ne plus ouvrir de ticket « fichier > N lignes » par automatisme** ;
- ⛔ **ne plus disposer un finding de revue « fichier trop gros » comme obligatoire** —
  c'est la moitié opératoire de la décision du 1ᵉʳ août, et c'est précisément elle qui a
  manqué le 2026-09-12 ;
- la réserve conservée, toujours vraie : **ne pas découper prématurément** un fichier
  cohérent — le coût (commit, redistribution des tests, refonte des imports) n'a pas
  changé.

### D4 — Domicile et **placement** : un `##`, déplacé hors des règles de test

La règle reste dans `CLAUDE.md` : elle n'est **pas path-scopable** (elle porte sur tout
fichier qu'on édite, quel que soit le dossier), donc `rules/` — dont le chargement dépend
d'un glob de chemins — ne peut pas l'accueillir.

⛔ Mais elle **ne peut pas rester un `###` là où elle est**. Elle est aujourd'hui coincée
entre `### Routes API` (l. 190) et `### Environnement de test` (l. 209), sous
`## Règles de test (non-négociables)` (l. 179) — un titre qu'elle rend faux, et qu'elle
rendrait plus faux encore en devenant une règle de jugement. La promouvoir **sur place**
casserait le bloc : `### Environnement de test` tomberait sous le nouveau `##`.

Elle est donc **déplacée** : sortie du bloc des règles de test, et posée en `##` **après**
`### Environnement de test`, avant `## Migrations Drizzle` (l. 230).

⚠️ Effet de bord voulu et utile : une section `##` est extractible par le helper partagé
`extractSection` de `__tests__/helpers/prompt-blocks.js`, qui s'arrête au prochain `^## `.
En `###` elle ne l'était pas — la tranche aurait avalé la section voisine, et une
assertion aurait pu passer au vert sur le texte du voisin.

### D5 — Budget d'octets : 554, et au-delà le plafond se rehausse **exactement**

`CLAUDE.md` pèse **13 109 octets (LF)** pour `PLAFOND_CLAUDE_MD = 13125` :
**16 octets de marge**. La section remplacée en pèse **538**. Le budget sans toucher au
plafond est donc de **554 octets**.

⚠️ Ce budget est **serré et probablement dépassé** : la règle réécrite dit plus de choses
(la contrainte, le signal, deux interdits, la réserve) que les 538 octets qu'elle
remplace. Si elle le dépasse, `__tests__/skill-size-ceiling-coherence.test.js` rougit, et
c'est le **comportement voulu** de ce fichier : son message d'échec prescrit de
« re-mesurer et rehausser `PLAFOND_CLAUDE_MD` dans TON commit — c'est une édition d'une
ligne, faite pour être visible dans le diff ».

⛔ **Re-mesuré EXACTEMENT, marge nulle** — c'est la doctrine constante de ce fichier
depuis SKILL-91 (91, 93, 94, 100, 109 : cinq re-mesures, toutes à marge nulle). Laisser
du mou ouvrirait la porte que la marge nulle existe pour fermer. ⛔ Et la valeur ne se
fige **pas ici** : elle se mesure sur le fichier réellement écrit, au moment de l'écrire.

⛔ Ce rehaussement est **dans le § Portée**, pas de la portée conventionnelle :
`rules/maturation.md` le nomme explicitement comme contre-exemple de sa condition 3 —
« rehausser un plafond de taille […] : scinder le fichier, réduire le contenu ou escalader
sont des alternatives réelles ».

### D6 — **Un** bandeau de supersession, et un seul

`specs/skill-121.md` § D4 (l. 160) justifie d'écrire dans `commands/send.md` plutôt que
dans `commands/sdd-run-ticket.md` par : « 1 867 lignes […] plus du double du plafond de
800 du `CLAUDE.md` global, dont la règle est “découper avant d'y ajouter”. Ce motif tient
**seul**, sur un fait mesurable du dépôt ». Après ce ticket, ce motif ne tient plus du
tout : il n'y a plus de plafond. → **bandeau en tête de `### D4`**, disant que la décision
ne bouge pas mais que son appui change (le fichier reste à 111 578 octets, et la collision
avec SKILL-122 subsiste).

⛔ **Pas de bandeau ailleurs**, et voici pourquoi pour chaque site où la règle est citée —
le déclencheur doit être déterminé, pas laissé au grep de l'implémenteur :

| Site | Décision |
|---|---|
| `specs/skill-121.md` § Escalades (E1) et § Challenge | **non** — ce sont les **comptes rendus** de l'arbitrage qui a produit ce ticket ; l'entrée E1 porte déjà son marqueur `→ Traitée par SKILL-127` |
| `specs/skill-108.md:213` (« la règle des 800 ne s'applique pas … pas `__tests__/*.js` ») | **non** — sa conclusion (ne pas scinder ce fichier de test) est **renforcée**, pas périmée : il n'y a plus de règle qui s'applique à quoi que ce soit par automatisme |
| `specs/skill-05.md:104` | **non** — raconte la suppression non commitée de 2026-08 ; c'est de l'histoire, pas une citation d'autorité |
| `specs/skill-112.md:178` (« 2800 lignes ») | **non** — remarque factuelle sur un fichier, sans lien avec la règle |

### D7 — Le fait distillé de `whereismycard` : hors livrable, mais à faire

Sa dernière phrase (« À répercuter dans le CLAUDE.md global […] tant qu'il n'est pas
retiré ») devient **accomplie** par ce ticket, et l'instruction en attente doit cesser de
l'être.

⛔ Mais `projects/` est **gitignoré** (`.gitignore:16`) : aucun diff de ticket ne peut
livrer ce fichier — même situation que `settings.json` depuis SKILL-39. C'est donc un
geste **post-livraison**, nommé au § Vérification, pas une entrée de portée.

## Portée

### `CLAUDE.md` — la section déplacée et réécrite, titre compris

La section `### Fichier > 800 lignes à découper avant d'y ajouter` (l. 198-208) est
**retirée de sa place** et réécrite en `##`, posée après `### Environnement de test`
(qui se termine l. 228) et avant `## Migrations Drizzle` (l. 230) — voir D4.

Ce qu'elle doit porter, et **rien de plus** :

- le **titre**, qui ne porte plus de nombre ;
- la **contrainte réelle** : au-delà d'un plafond de l'outil, une lecture intégrale revient
  tronquée, et l'outil le dit (D2) ;
- le **geste au jugement** et ses deux ⛔ (pas de ticket automatique, pas de finding de
  revue obligatoire) — D3 ;
- la **réserve** : ne pas découper prématurément ;
- la **date et la provenance** du constat (« constaté le 2026-09-12, SKILL-127 »), pour
  qu'un lecteur de 2027 sache ce qui est daté et ce qui ne l'est pas. C'est ce qui a
  manqué à la règle d'origine : personne ne pouvait savoir quand ni sur quoi son
  affirmation avait été formée.

⛔ **Aucun nombre** dans la section. ⛔ **Aucune commande** à recopier : le poste tourne
sous PowerShell autant que sous Git Bash, et une ligne `node -e` à guillemets imbriqués
n'est collable que dans l'un des deux.

### `__tests__/decoupe-fichier-coherence.test.js` — fichier neuf

Nommé d'après son **sujet** (la règle de découpe), jamais d'après le ticket. C'est la
garde qui a manqué pendant toute la vie de la règle : sa prose n'était tenue par **rien**,
et c'est pour ça qu'elle a pu affirmer le contraire du système pendant six semaines après
avoir été décidée supprimée.

⛔ Ne rien ajouter à `__tests__/skill-size-ceiling-coherence.test.js` : il est réservé aux
plafonds de taille.

### `__tests__/skill-size-ceiling-coherence.test.js` — une constante, **si et seulement si** le budget est dépassé

`PLAFOND_CLAUDE_MD` re-mesuré **exactement** sur le fichier écrit (D5), avec le
commentaire daté au-dessus de la constante que la convention de ce fichier impose :
ticket, date, et ce qui a grossi. ⛔ Aucune autre constante ne bouge. Si la section tient
dans les 554 octets, **ne pas toucher ce fichier**.

## Hors-scope

- **Découper, ou ouvrir un ticket de découpe, sur quelque fichier que ce soit.** C'est
  l'objet même de la décision appliquée : plus d'automatisme.
- **Le fait distillé de `whereismycard`** — `projects/` est gitignoré (D7). Geste
  post-livraison, au § Vérification.
- **Re-cadrer `SKILL-122`.** Son § Problème s'ouvre sur « plus du double du plafond de
  800 » **et** affirme « sans ce découpage, ils violent la règle » — deux phrases qui
  n'auront plus d'objet. ⚠️ Il est `maturing` et `must`, donc **à maturer après ce
  ticket**, pas avant : le maturer d'abord referait reposer un ticket `must` sur une règle
  en train de disparaître. ⚠️ Son vrai argument, lui, ne dépend pas de la règle et ne
  bouge pas : 7 cycles sur 10 chargent l'Étape 6.6.5 sans jamais l'exécuter. ⛔ Son
  **titre de frontmatter** porte aussi « plafond 800 », donc reproduit dans `backlog.json`
  et `specs/backlog.md` — artefacts générés sur lesquels aucun bandeau n'est possible : il
  se corrige par `backlog set SKILL-122 --title …` à sa maturation, pas ici.
- **Étendre un plafond de `skill-size-ceiling-coherence.test.js` à `tools/**` ou
  `__tests__/**`.** Ce fichier mesure autre chose — le coût de chargement du prompt — et
  son périmètre est arbitré ailleurs.
- **Toucher `rules/maturation.md`.** Sa clause « rehausser un plafond de taille » reste
  vraie mot pour mot.

⚠️ **Limite assumée, écrite parce qu'elle est réelle** : après ce ticket, la règle ne sera
applicable par **aucun test sur les fichiers** — seule sa prose est gardée. C'est le prix
d'une règle au jugement, et c'est un choix, pas un oubli. L'état actuel n'est pas
meilleur : la règle d'aujourd'hui n'est appliquée par rien **et** elle est fausse.

## Tests

> ⚠️ **Amendé à l'implémentation, voir § Escalades (E1)** : l'invariant « aucun entier ≥ 100 » et sa mutation-témoin « au-delà de 40 Ko » s'excluent (40 < 100) — le seuil a été retiré de l'invariant, qui attrape désormais tout entier hors dates et `SKILL-NN`. Section conservée telle qu'écrite : c'est un compte rendu daté, pas le contrat vivant.

Dans `__tests__/decoupe-fichier-coherence.test.js`, sur la prose de `CLAUDE.md`, avec les
helpers **partagés** de `__tests__/helpers/prompt-blocks.js` (`readNormalized`,
`extractSection`, `platir`) — ⛔ jamais une découpe recopiée. La promotion en `##` (D4) est
ce qui rend `extractSection` applicable : il s'arrête au prochain `^## `. Convention du
dépôt : chaque `it` porte en commentaire la **mutation-témoin** qui doit le faire rougir.

**La raison fausse a disparu**

- `CLAUDE.md` ne contient plus « navigue mal », « repères perdus », ni « 800 lignes ».
  ⚠️ Mutation : restaurer la section d'origine → rouge.

**La règle ne porte AUCUN nombre** — c'est la substance de la décision

- la section extraite ne contient **aucun entier ≥ 100** (ce qui laisse passer une date).
  ⛔ C'est l'assertion centrale du ticket : sans elle, un futur rédacteur réintroduit un
  seuil « pour être concret » et la décision du 1ᵉʳ août se reperd. ⚠️ Mutation : écrire
  « au-delà de 40 Ko » dans la section → rouge.

**La section dit ce qu'elle doit dire**

Une assertion par clause, chacune avec sa mutation-témoin (retirer la clause → rouge) :

- elle nomme la **troncature** d'une lecture intégrale comme la contrainte réelle ;
- elle renvoie au **message de l'outil** comme signal, pas à un seuil ;
- elle prescrit le **jugement de l'agent** ;
- elle porte les **deux ⛔** : pas de ticket « fichier > N lignes » par automatisme, pas de
  finding de revue obligatoire ;
- elle conserve la **réserve** « ne pas découper prématurément » ;
- elle porte une **date de constat**.

**Le placement (D4)**

- la section est un `##`, et elle **n'est plus** sous `## Règles de test (non-négociables)`.
  ⚠️ Mutation : la laisser en `###` à sa place d'origine → rouge. ⛔ Sans cette assertion,
  `extractSection` avalerait la section voisine et les assertions ci-dessus pourraient
  passer au vert sur le texte du voisin.

**Le bandeau de supersession (D6)**

- `specs/skill-121.md` porte, **en tête de `### D4`**, un bandeau de la forme
  conventionnelle exacte du dépôt — `/^>\s*⚠️\s*\*\*Supersédé par SKILL-127\*\*/` en
  première ligne non vide de la section, sur le modèle asserté par
  `__tests__/mature-skill-coherence.test.js:1871` ;
- ce bandeau **nomme ce qui ne bouge pas**, pas seulement ce qui périme : sans quoi il se
  lit comme une rétractation de la décision de D4. ⚠️ Mutation : un bandeau sans `>`, posé
  ailleurs dans le fichier, ou muet sur la conclusion conservée → rouge.

⛔ **Pas de garde « aucun octet NUL »** dans ce fichier. Chez SKILL-121 et SKILL-87 elle
avait une cause **constatée** (un NUL réintroduit dans le même commit, sur des modules qui
manipulent du NDJSON). Ce ticket livre de la prose Markdown et un test qui asserte sur de
la prose : la garde ne pourrait jamais rougir, et une assertion sans mutation-témoin
possible est du cargo — ce que la convention du dépôt proscrit.

⛔ **Aucune assertion sur `PLAFOND_CLAUDE_MD`** ici : il est gardé par
`skill-size-ceiling-coherence.test.js`, et une seconde garde du même invariant est la
divergence silencieuse que `specs/skill-88.md` proscrit.

## Vérification

### Étape 0.5 — environnement du worktree (préalable, pas un no-op)

Les worktrees de `claude-config` vivent en `<home>/claude-config-wt/<nom>`, **hors** de
l'arborescence du dépôt, et `node_modules/` y est gitignoré (constat :
`cd ~/.claude && git check-ignore -v node_modules` → `.gitignore:40`) :

```bash
cd "$HOME/claude-config-wt/skill-127" && node -e "console.log(require.resolve('vitest/package.json'))"
```

Échec → `npm install` dans **ce** worktree avant tout `npm test`.

### Rouge d'abord (étape 2 du SDD)

⛔ Avant la réécriture de `CLAUDE.md`, le fichier de test neuf doit **rougir** :

```bash
cd "$HOME/claude-config-wt/skill-127" && npm test -- decoupe-fichier
```

→ des tests **en échec**. S'il est vert avant la moindre ligne de réécriture, les
assertions ne portent pas sur ce qu'elles prétendent.

### Suite de tests

```bash
cd "$HOME/claude-config-wt/skill-127" && npm test
```

Doit être **intégralement verte**, et afficher **39 fichiers de test** (38 avant ce
ticket). ⚠️ Ce dépôt n'a **pas** de `vitest.config.js` : la collecte tient au glob par
défaut, donc un fichier neuf mal nommé ou mal placé rendrait « 38 passed » — vert, et
muet. Le compte est la seule preuve qu'il est joué.

### Constats sur le texte livré

```bash
cd "$HOME/claude-config-wt/skill-127" && grep -n "navigue mal\|repères perdus\|800 lignes" CLAUDE.md; echo "EXIT=$?"
```

→ `EXIT=1` : aucune occurrence.

```bash
cd "$HOME/claude-config-wt/skill-127" && grep -n "^## \|^### " CLAUDE.md | sed -n '/Règles de test/,/Migrations Drizzle/p'
```

→ la section de découpe apparaît en `## `, **après** `### Environnement de test`, et les
trois `###` de `## Règles de test (non-négociables)` sont intacts.

```bash
cd "$HOME/claude-config-wt/skill-127" && node -e "const fs=require('fs');console.log(Buffer.byteLength(fs.readFileSync('CLAUDE.md','utf8').replace(/\r\n/g,'\n'),'utf8'))"
cd "$HOME/claude-config-wt/skill-127" && grep -n "PLAFOND_CLAUDE_MD = " __tests__/skill-size-ceiling-coherence.test.js
```

→ **les deux nombres sont ÉGAUX** si le plafond a été rehaussé (marge nulle, D5), ou le
premier est ≤ 13125 et le second vaut encore `13125` si le budget a tenu. ⛔ Toute autre
combinaison — du mou entre les deux — invalide la livraison.

### Geste post-livraison (D7) — par l'utilisateur, hors diff

`projects/` est gitignoré : le fait distillé de `whereismycard` ne peut être livré par
aucun commit de ce ticket. Une fois la branche intégrée, amender
`projects/C--Users-gibou-whereismycard/memory/feedback_800_line_rule_removed.md` pour que
sa clause « À répercuter dans le CLAUDE.md global — le texte du seuil y vit encore »
devienne un **pointeur vers le texte livré**, et non plus une instruction en attente.

⛔ Tant que ce geste n'est pas fait, la mémoire du projet et le `CLAUDE.md` global
racontent deux choses différentes — l'état exact qui a produit ce ticket.

## Challenge

Deux challengers vierges (lentilles **archi** et **sceptique**), Étape 5.5 de `/mature`,
le 2026-09-12, sur une **première** rédaction de ce ticket qui réinstallait un seuil dur
de 40 Ko. Les deux ont trouvé, indépendamment, les deux objections qui l'ont fait tomber.

### Les deux objections décisives

| Objection | Issue |
|---|---|
| **La décision utilisateur du 2026-08-01 existe, elle est datée, et elle dit le seuil dur SUPPRIMÉ** (`projects/C--Users-gibou-whereismycard/memory/feedback_800_line_rule_removed.md`) — le ticket la contredisait sans le signaler | **Juste, vérifié, et décisif.** Le ticket a été **entièrement rebâti** : il applique la décision au lieu de la renverser. Elle est désormais le § Problème lui-même |
| **La dérivation du seuil était fausse** : le point de troncature observé est à **42 414 octets** (lignes 1-935 réellement rendues), pas 53 Ko — la marge annoncée « ~13 Ko » valait ~1,5 Ko | **Juste, re-mesuré moi-même.** L'erreur était de diviser 25 000 tokens par la densité **moyenne du fichier entier** (2,13 o/token) au lieu de celle de la partie rendue (1,70). Le chiffre a disparu avec le seuil, et l'écart 1,70↔2,13 est devenu un **argument de D1** contre tout nombre |

### Objections dissoutes par le changement de décision

Elles portaient toutes sur le seuil, son périmètre ou son arithmétique. **Elles n'ont pas
été écartées : leur objet a disparu.** Écrites ici parce qu'elles redeviendraient valides
si quelqu'un rouvrait l'idée d'un seuil chiffré.

- le périmètre « tout fichier édité à la main » avalait `specs/*.md`, que l'invariant
  backlog-as-data fige à **un fichier par ticket** — le geste prescrit y était
  structurellement impossible ;
- le recensement sous-comptait de moitié : **22 fichiers** > 40 Ko sur le dépôt entier, pas
  15 — la commande de constat n'énumérait que cinq dossiers ;
- les trois fichiers les plus édités du dépôt étaient tous au-dessus du seuil
  (`commands-shape-coherence.test.js` 60 touches, `skill-size-ceiling` 53,
  `sdd-run-ticket.md` 50 sur six semaines) : « gate, pas dette » était vrai du diff et faux
  de l'effet ;
- **le ticket violait sa propre règle dans son propre commit** : D6 prescrivait d'ajouter
  à `skill-size-ceiling-coherence.test.js` (71 986 o) et à `specs/skill-121.md` (51 758 o) ;
- `PLAFOND_SKILL = 111578` **autorise** explicitement `sdd-run-ticket.md` à peser ce
  qu'il pèse, quand la nouvelle règle l'aurait interdit : deux instructions opposées, toutes
  deux du dépôt ;
- l'exemption des artefacts générés nommait **un chemin** et aucun critère, en s'adossant à
  la convention d'un **autre** dépôt ;
- l'octet n'était pas un meilleur proxy que la ligne : `Read` lit aussi **jusqu'à 2000
  lignes**, donc un fichier de 3 000 lignes courtes se fait tronquer *par lignes* — un
  second régime que la règle niait ;
- la forme littérale du seuil n'était jamais arrêtée (« 40 Ko » / `40960` / l'espace fine
  insécable du dépôt), alors qu'un test devait l'extraire par regex ;
- la garde comparait la prose à une constante écrite dans le même commit par le même
  auteur : elle attrapait une dérive future, jamais une valeur fausse d'origine ;
- la commande `node -e` à recopier dans `CLAUDE.md` n'avait qu'une forme **bash**, sur un
  poste dont le shell primaire est PowerShell — et elle était assertée présente, jamais
  exécutée.

### Objections retenues et corrigées — elles survivent au changement de décision

| Objection | Issue |
|---|---|
| `extractSection` **ne sait pas isoler un `###`** (il s'arrête à `^## `) : la tranche aurait avalé `### Environnement de test`, et une assertion aurait pu passer au vert sur le texte du voisin | **Juste, et décisif sur la forme.** D4 : la section est promue en `##` **et déplacée** hors du bloc des règles de test. Le helper partagé redevient le bon outil, sans copie locale |
| Le **niveau de titre** et le `##` d'accueil n'étaient pas tranchés ; la règle réécrite ne porte plus sur les tests, donc son `##` parent devenait faux | **Juste.** Tranché en D4, et gardé par une assertion de placement |
| Le **déclencheur des bandeaux** n'était pas déterminé : `specs/skill-121.md` cite la règle à **quatre** endroits, l'exclusion n'en nommait que deux autres specs | **Juste.** D6 tranche **site par site**, dans un tableau — un seul bandeau, et le pourquoi de chaque « non » |
| La **forme** du bandeau n'était pas assertée (le dépôt exige `> ⚠️ **Supersédé par SKILL-NN**` en blockquote, en tête de section) | **Juste.** Le § Tests asserte la regex exacte, sur le modèle de `mature-skill-coherence.test.js:1871` |
| D7 exigeait du bandeau une **qualification sur mesure**, incompatible avec « une ligne, ne réécrit pas la section » | **Juste en partie, et défendu sur le fond** : la qualification tient en une ligne et elle est **nécessaire** — sans elle, le bandeau se lit comme une rétractation de la décision de SKILL-121 § D4, qui, elle, ne bouge pas. Le § Tests la garde |
| **Qui pose les bandeaux, et quand** : posés au commit de maturation, deux assertions naissent vertes (rouge-d'abord vidé) ; posés par l'implémenteur, il écrit dans un checkout live | **Juste.** Tranché : l'implémenteur, **dans son worktree**. Et le § Vérification gagne une étape **rouge d'abord** explicite |
| Rien ne constatait que le fichier de test neuf est **collecté** (pas de `vitest.config.js` ; « 38 passed » reste vert avec un fichier mal nommé) | **Juste.** Le § Vérification exige **39 fichiers**, et dit pourquoi le compte est la seule preuve |
| « le second ≥ le premier » sur `PLAFOND_CLAUDE_MD` **contredisait la doctrine du fichier** (marge nulle à chaque re-mesure depuis SKILL-91) | **Juste.** D5 et le § Vérification exigent l'égalité exacte, et refusent le mou |
| Le `grep -c` des bandeaux vérifiait le **compte**, pas le **placement** que le § Tests exige | **Juste.** Le verdict de placement est passé au test ; le § Vérification ne le double plus |
| « Le constat qui ferme la boucle » (relire et juger) **n'avait ni critère ni verdict**, et contredisait le ⛔ qui interdisait la dérivation dans `CLAUDE.md` | **Juste.** Clause supprimée. Ce qu'elle cherchait — une section qui se tient seule — est devenu des assertions : date de constat, signal nommé, aucune commande à aller chercher ailleurs |
| La liste de ce que la section doit porter **omettait la date et la provenance** du constat | **Juste.** Ajoutées au § Portée et gardées par un test — c'est exactement ce qui a manqué à la règle d'origine |
| La règle ne pose jamais la question de son **domicile**, alors que SKILL-97 a sorti ~8 Ko de `CLAUDE.md` vers `rules/` | **Juste sur la question, tranché en sens inverse** : la règle n'est **pas path-scopable** (elle porte sur tout fichier qu'on édite), et `rules/` se charge sur un glob de chemins. D4 l'écrit désormais, au lieu de laisser la question muette |
| Le défaut nº 2 du § Problème (« aucun test ne l'applique ») n'avait **ni décision ni portée** : le nouveau test garde la prose, jamais un fichier | **Juste, et assumé par écrit.** C'est le prix d'une règle au jugement, désormais nommé en § Hors-scope — avec la comparaison honnête : l'état actuel n'est pas meilleur, la règle d'aujourd'hui n'est appliquée par rien **et** elle est fausse |
| `SKILL-122` : sa phrase « sans ce découpage, ils violent la règle » n'était vraie sous **aucun** périmètre, et le ticket la rendait vraie pour la première fois ; sa prémisse fausse est aussi dans son **titre de frontmatter**, donc dans `backlog.json` et `specs/backlog.md`, artefacts générés | **Juste sur les deux points.** § Hors-scope le dit, prescrit `backlog set --title` à sa maturation plutôt qu'un bandeau impossible, **et** pose l'ordre : SKILL-122 se mature **après** ce ticket |
| La garde « aucun octet NUL » était importée **sans son motif** et ne pourrait jamais rougir sur de la prose | **Juste.** Retirée, avec la raison écrite |
| D1 affirmait « un agent tronqué répond sur une page partielle **sans toujours le dire** » — asséné, non constaté, exactement le défaut reproché à l'ancienne règle | **Juste, et c'est la plus utile des objections.** D2 dit maintenant ce qui est vrai : l'outil **prévient**, le risque est de passer outre. Affirmer un mode de panne silencieux aurait refait le défaut à l'identique |

### Objections défendues — la spec ne bouge pas

- **« Le point de troncature varie d'un fichier à l'autre, donc l'octet n'est pas un
  meilleur proxy que la ligne »** — exact, et c'est précisément pourquoi la règle ne porte
  plus **aucune** unité. L'objection est retenue sur le fond et ne demande aucune clause de
  plus.
- **« Il faut un pointeur de `CLAUDE.md` vers `specs/skill-127.md` »** — non. Sous D1 il
  n'y a plus de dérivation à loger ailleurs : la section porte son constat et sa date, et
  elle se lit seule. Un pointeur vers une spec `shipped` coûterait des octets sur la
  surface la plus chère du dépôt pour une information que personne n'ira chercher.

## Escalades (D10)

### E1 (constat d'Étape 6.6) — le § Tests pose un invariant et une mutation-témoin qui s'excluent
→ Traitée par SKILL-127 (2026-09-12).

**Ancrage.** Ce constat n'est **pas** une disposition `escaladé` du registre : les trois
findings uniques de la gate `light` sont tous disposés `corrigé (1390b3a)`. Il sort du
croisement entre le **finding nº 1** et sa disposition, et deux clauses nommées de cette
spec même — `specs/skill-127.md` § Tests, lignes 268 et 271.

**Ce que le constat a trouvé.** Les deux clauses sont **mutuellement exclusives**, et le
§ Tests qualifie pourtant la première d'« assertion centrale du ticket » :

- l. 268 — « la section extraite ne contient **aucun entier ≥ 100** (ce qui laisse passer
  une date) » ;
- l. 271 — « ⚠️ Mutation : écrire « au-delà de **40 Ko** » dans la section → rouge ».

40 est inférieur à 100. La mutation prescrite ne peut donc pas faire rougir l'invariant
prescrit, et l'assertion qui doit empêcher la réintroduction d'un seuil laisse passer
exactement la forme qu'avait prise la **première rédaction de ce ticket** (§ Challenge).
Moyen de constater, sur le texte livré :

```bash
cd "$HOME/.claude" && sed -n '268p;271p' specs/skill-127.md
```

**Pourquoi ni l'implémenteur ni l'orchestrateur n'avaient autorité pour le corriger.**
La contradiction est dans le **contrat**, pas dans le code. La trancher, c'est choisir
laquelle des deux clauses est la vraie : garder « ≥ 100 » rendrait la mutation-témoin
inopérante ; garder la mutation oblige à retirer le seuil de l'invariant — ce que
l'implémentation a fait (`contientUnSeuilChiffre` attrape désormais **tout** entier
restant après exemption des dates et des `SKILL-NN`). Ce choix est le bon, et il est
livré ; mais **amender le § Tests d'un ticket pendant qu'on le met en œuvre**, c'est
réécrire le contrat en l'exécutant. D'où l'escalade plutôt qu'une retouche silencieuse.

**Issues possibles, non tranchées.**

1. **Amender le § Tests** pour qu'il décrive ce qui a été livré (« aucun entier, dates et
   identifiants de ticket exemptés ») — la spec redevient un compte rendu exact, au prix
   d'une édition d'une spec en cours de livraison.
2. **Laisser la divergence** et la considérer comme un raffinement d'implémentation
   ordinaire : le test livré est plus strict que la clause, donc l'invariant de la clause
   reste satisfait. Coût : un lecteur qui compare la spec au test trouve deux règles
   différentes sans savoir laquelle fait foi.
3. **Ne rien faire du tout** : les deux clauses restent dans une spec `shipped`, qui est
   par convention un compte rendu daté — mais celui-ci enregistrerait une contradiction
   au lieu d'un arbitrage.

**Diagnostic de méthode : contrôle 4.** « Relire ses propres clauses les unes contre les
autres. » L'invariant et sa mutation-témoin ont été écrits dans le même § Tests, à
quelques lignes d'écart ; les lire l'un contre l'autre était exactement le geste prescrit,
et il aurait suffi. ⛔ Ce n'est **pas** `aucun` : la méthode n'a pas de trou ici, elle n'a
pas été appliquée sur ce point précis. Aucun ticket `SKILL-NN` sur la méthode n'est donc
requis pour refermer cette escalade.
