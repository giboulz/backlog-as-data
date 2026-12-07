---
id: SKILL-206
title: /refonte-ecran : un niveau proposé (site, famille, écran) pour chaque principe de la phase 2
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-10-30
---

# SKILL-206

## Problème

En phase 2, `/refonte-ecran` (SKILL-199) propose des principes. En phase 5,
il les écrit tous dans la **règle de l'écran** (`commands/refonte-ecran.md`,
§ Phase 5). La seule voie vers un niveau supérieur est la remontée : le skill
la propose seulement si le principe figure déjà dans une autre règle du même
niveau (§ Les règles). Un principe qui vaut manifestement pour tout le site, ou
pour toute une famille d'écrans, est donc écrit d'abord au niveau écran. Sur
un projet sans autre règle d'écran, il n'en sort jamais.

Le trou vient de la maturation de SKILL-199 : la hiérarchie à trois niveaux a
été reprise de whereismycard, où `site.md` existait déjà, sans dérouler le cas
d'un projet qui part de zéro (constaté en conversation le 2026-10-26).

**Correction esquissée le 2026-10-30, à reprendre ou challenger à la
maturation :**
- en phase 2, chaque principe proposé porte un **niveau proposé** (site,
  famille ou écran), que l'utilisateur valide avec le principe ;
- en phase 5, chaque principe s'écrit dans la règle de son niveau. Si
  `site.md` ou la règle de famille n'existe pas, le skill la crée, avec des
  `paths:` à valider ;
- la remontée reste pour les principes déjà écrits au niveau écran qui se
  répètent ensuite. Le rangement global de l'ensemble des règles est
  SKILL-204 (`/axes-site --relire`).

## Décision

**Dépend de** : SKILL-204, qui réécrit § Les règles, § Phase 5 et § Récap de
fin de `commands/refonte-ecran.md` (numéros pris au script) et crée
`commands/axes-site.md` avec sa section `## Critère de la règle du site` ; ce
ticket touche les mêmes sections et cite ce critère.

**Arbitrage du 2026-10-30 (challenge, objection 1, option b, tranchée par
l'utilisateur).** Une refonte ne relit qu'un écran : elle ne peut pas établir
qu'un principe vaut pour tous les écrans sans dérogation. Elle **n'écrit donc
jamais dans la règle du site**. La règle du site ne bouge que par `/axes-site`,
qui voit plusieurs pages. L'esquisse du § Problème (« si `site.md` n'existe
pas, le skill le crée ») est écartée pour le niveau site ; elle reste pour le
niveau famille.

**D1 — Un niveau proposé pour chaque principe, en phase 2.** Chaque principe
proposé porte un **niveau proposé** (site, famille ou écran), avec sa raison.
L'utilisateur valide le niveau avec le principe, dans le même arrêt. Pour le
niveau site, la raison s'appuie sur la section `## Critère de la règle du site`
de `commands/axes-site.md`, que l'orchestrateur **lit** à ce moment, par son
chemin résolu avec `homedir()` :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','commands','axes-site.md'))"
```

`/refonte-ecran` cite cette section, il ne recopie pas le critère.

**D2 — Où chaque principe s'écrit, en phase 5.**

- **Écran** : dans la règle de l'écran, comme aujourd'hui.
- **Famille** : dans la règle de la famille. Si elle n'existe pas, le skill la
  crée, avec des `paths:` proposés d'après les fichiers que le dépôt montre et
  validés par l'utilisateur.
- **Site** : dans la règle de l'écran, marqué **candidat site** au format
  `**P<n> — Titre.** (candidat site)`. Il n'est pas écrit dans la règle du
  site.

Les numéros se prennent au script (`prochain`, SKILL-204), au moment d'écrire,
quel que soit le fichier. La règle de l'écran cite les principes de famille qui
s'appliquent à elle, au **format de citation** de SKILL-204
(`P<n> (vit dans <fichier>)`), jamais au format de renvoi d'un principe
déplacé.

**D3 — Le récap renvoie à `--relire`.** Quand la passe a écrit au moins un
candidat site, ou a écrit à plus d'un niveau, le récap de fin les liste et
renvoie à `/axes-site --relire`, qui jugera de monter les candidats. La
remontée de `/refonte-ecran` (un principe qui se répète dans une autre règle
du même niveau) est inchangée.

**D4 — `/axes-site --relire` reconnaît le candidat.** Dans
`commands/axes-site.md`, le signal du mouvement « monter » s'étend : « ou
marqué candidat site par une refonte ». Le script n'en a pas besoin : le
marqueur suit la définition, que le script lit déjà.

**D5 — Le mode `--audit` suit la même règle.** Ses principes s'écrivent eux
aussi au niveau validé, candidats site compris ; « la règle ne porte que ses
principes » devient « les règles touchées ne portent que ces principes ».

**D6 — L'arrêt de la phase 5 passe au pluriel.** L'utilisateur valide les
règles touchées, les `paths:` de chaque règle créée, le registre et les
remontées.

## Portée

1. **`commands/refonte-ecran.md`** : § Les règles (le niveau proposé, le
   renvoi au critère), § Phase 2 (le niveau dans la proposition et dans
   l'arrêt, la lecture du critère), § Phase 5 (l'écriture par niveau, la
   création d'une règle de famille absente, le candidat site, l'arrêt au
   pluriel), § Récap de fin (le cas `--audit`, le renvoi à `--relire`).
2. **`commands/axes-site.md`** : D4, une ligne dans le signal du mouvement
   « monter ».
3. **`__tests__/refonte-ecran-coherence.test.js`** : nouveaux tests du
   § Tests, numérotés à la suite des existants. Le test 16 reste vert (la
   phrase des trois niveaux et « propose de remonter » restent). Le test 3
   (`--audit` s'arrête après la phase 2) reste vert. Le test 17 (la règle de
   l'écran porte des `paths:`) reste vert. Le test 10 (chemins `steps/` et
   `tools/` cités) est étendu aux chemins `commands/` (test 48 ci-dessous).
4. **`__tests__/axes-site-coherence.test.js`** : le test 49 ci-dessous.

## Hors-scope

- Écrire dans la règle du site depuis `/refonte-ecran` : écarté par
  l'arbitrage (option b).
- Ranger les règles déjà écrites : `/axes-site --relire` (SKILL-204).
- Les fondations du site : SKILL-205.
- Les numéros : SKILL-204 les fait prendre au script ; ce ticket n'y touche pas.

## Tests

Les numéros partent de 44 : `refonte-ecran-coherence.test.js` en porte déjà
jusqu'à 43, et SKILL-204 n'en ajoute pas (il modifie le test 8). Constat :
`grep -n "it('4[0-9]\." __tests__/refonte-ecran-coherence.test.js`.
L'implémenteur reconstate le dernier numéro et décale la suite si un autre
ticket en a ajouté entre-temps.

**`__tests__/refonte-ecran-coherence.test.js`** — chaque test documente la
mutation qui le fait rougir :

44. § Phase 2 : chaque principe porte un niveau proposé (site, famille, écran)
    avec sa raison, validé dans le même arrêt. Mutation : retirer « niveau
    proposé » → rouge.
45. § Phase 2 : le critère du site se lit dans `## Critère de la règle du
    site` de `commands/axes-site.md`, par un bloc qui résout ce chemin par
    `homedir()`. Mutation : retirer le bloc → rouge.
46. § Phase 5 : un principe de niveau site s'écrit dans la règle de l'écran,
    marqué `(candidat site)`, et le skill n'écrit jamais dans la règle du
    site. Mutation : retirer « candidat site » → rouge.
47. § Phase 5 : une règle de famille absente est créée avec des `paths:`
    validés ; la règle de l'écran cite au format `(vit dans <fichier>)` ;
    l'arrêt porte sur les règles touchées. Mutation : remettre l'arrêt au
    singulier → rouge.
48. Chaque chemin `commands/` cité par le skill existe. Mutation : citer un
    `commands/` inexistant → rouge.
49. § Récap de fin : le cas `--audit` écrit au niveau validé, et le récap
    renvoie à `/axes-site --relire` quand la passe a écrit un candidat site ou
    à plus d'un niveau. Mutation : retirer le renvoi → rouge.

**`__tests__/axes-site-coherence.test.js`** :

50. le signal du mouvement « monter » nomme le candidat site. Mutation :
    retirer la mention → rouge.

## Vérification

1. `npm test` dans le worktree de `claude-config`, après `npm install` : suite
   complète verte.
2. **À vérifier au premier usage, hors cycle** : une `/refonte-ecran` sur un
   écran de whereismycard propose un niveau par principe en phase 2, et un
   principe validé « site » sort en candidat dans la règle de l'écran.

## Challenge

Challenge vierge du 2026-10-30 (cas 1, une lentille archi + sceptique) sur le
lot SKILL-204, SKILL-205, SKILL-206. Numérotation unique du lot.

| # | Objection | Issue | Décidée par |
|---|---|---|---|
| 1 | un seul écran relu ne peut pas établir le critère du site | révisée : la refonte n'écrit jamais dans la règle du site ; un principe « site » sort en candidat, monté par `--relire` (option b) | tranchée par l'utilisateur |
| 23 | le format de renvoi « déplacé » décrit mal un principe écrit directement plus haut | révisée : format de citation de SKILL-204 (D2) | préco non contestée |
| 24 | le critère du site n'a ni chemin ni lecture prescrite au moment de l'exécution | révisée : section de SKILL-204, lue par son chemin `homedir()` (D1, test 45, test 48) | préco non contestée |
| 25 | l'arrêt de la phase 5 reste au singulier quand la passe crée plusieurs règles | révisée : D6, test 47 | préco non contestée |
| 22 | numéros de tests en collision avec les tests 1 à 43 existants | révisée : numérotés à partir de 44 | préco non contestée |
