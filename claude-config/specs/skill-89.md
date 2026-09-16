---
id: SKILL-89
title: E1 de SKILL-79 : le renvoi doit designer la section qui porte le bandeau du chemin cite
type: ticket
status: shipped
priority: should
kind: bug
blockedBy: SKILL-88
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-28
---

# SKILL-89

> Ouvert le 2026-08-28 pour porter l'arbitrage de l'escalade **E1 (finding 6) de
> [[SKILL-79]]** (`specs/skill-79.md` § Escalades). L'arbitrage est **rendu** — voir
> § Correction attendue.

> ⛔ **Dépend de [[SKILL-88]], qui doit être livré d'abord.** SKILL-88 déduplique les
> trois primitives (`decouperEnSections`, `bandeauxDe`, `porteUnRenvoi`), aujourd'hui
> en plusieurs exemplaires. Durcir `porteUnRenvoi` avant cette déduplication ne
> durcirait qu'une copie et laisserait l'autre appliquer l'ancienne règle — c'est
> exactement la divergence silencieuse que SKILL-88 ferme.

## Symptôme

Le prédicat d'exemption a deux branches. La première exige un **bandeau** dont un
bloc `>` contient littéralement l'ancien chemin — solide : il faut avoir écrit le nom.
La seconde, `porteUnRenvoi`, se contente de **n'importe quelle ligne de la section,
hors bloc `>`, contenant le mot « bandeau »**. Elle ne vérifie ni que l'ancien chemin
est nommé, ni qu'une cible existe quelque part.

Tant que le prédicat lisait le `status`, cette branche faible ne portait que sur des
specs **figées**. [[SKILL-79]] a retiré ce filtre — correctement, c'était son
arbitrage — et la branche faible s'est étendue aux specs **en cours d'écriture**,
c'est-à-dire au seul moment où un chemin mort peut être **introduit**.

Le motif 1 de l'arbitrage de SKILL-79 (« personne n'écrit un bandeau par accident »)
est vrai de la branche bandeau. Il est **faux** de la branche renvoi : on écrit le mot
« bandeau » sans y penser dès qu'on parle de la politique — donc précisément dans les
specs les plus exposées au copier-coller d'un nom de fichier de test.

### Mesures du 2026-08-28

Sur 582 sections de specs `type: ticket` scannées :

| Constat | Valeur |
|---|---|
| Sections exemptées par la seule branche renvoi | **42** |
| — dont dans des specs **non livrées** | 8 (`specs/skill-81.md`, `specs/skill-88.md`) |
| — dont dans des specs livrées | 34 |
| Sites de citation réels dépendant **uniquement** du renvoi | **26** (tous `shipped`) |

⚠️ **Le trou se déplace, il ne se referme pas.** La gate de SKILL-79 mesurait 18
sections non livrées ; il n'en restait que 8 quelques heures plus tard — non parce
qu'on avait corrigé quoi que ce soit, mais parce que trois des specs concernées
avaient été livrées entre-temps. Chaque nouveau ticket qui parle du mécanisme rouvre
ses propres sections pré-exemptées.

## Cause racine

La politique de [[SKILL-72]] posait **deux formes** légitimes de marqueur : « soit un
bandeau d'une ligne nommant l'ancien chemin et le ticket qui l'a renommé, **soit un
renvoi d'une ligne vers la section qui porte ce bandeau** ». La seconde moitié de
cette phrase — *vers la section qui porte ce bandeau* — n'a **jamais été
implémentée** : `porteUnRenvoi` cherche le mot, pas le renvoi.

Ce n'est donc pas une règle à inventer, c'est une règle écrite depuis SKILL-72 et
restée lettre morte. Le filtre sur le `status` la masquait ; SKILL-79 l'a révélée.

## Correction attendue

**Arbitrage rendu par l'utilisateur le 2026-08-28 : issue D — le renvoi doit désigner
une section qui porte effectivement le bandeau du chemin cité.**

`porteUnRenvoi` cesse d'être un test de présence de mot. Un renvoi n'exempte une
citation que si, **pour cet ancien chemin précis**, il désigne une section qui en
porte le bandeau.

Les quatre issues écartées, à consigner pour qu'elles ne soient pas rouvertes :

- **Ne rien changer** — le trou est structurel et se recrée à chaque ticket qui parle
  de bandeaux. Coût nul, 42 sections ouvertes en permanence.
- **Réserver le renvoi aux specs livrées** — coût nul lui aussi (les 26 sites
  dépendants sont tous `shipped`), mais réintroduit la lecture du `status` dans le
  prédicat quelques heures après que SKILL-79 l'en a retirée, et laisse 34 sections
  livrées ouvertes. Écartée pour ne pas défaire un arbitrage qui vient d'être rendu.
- **Durcir a minima** (le renvoi doit citer un `§` ou un `##`, sans vérifier la cible)
  — 6 sites à traiter dans un seul fichier, mais laisse 19 sections exemptées, dont
  celles de `specs/skill-81.md` et `specs/skill-88.md` : les deux tickets qui vont
  justement travailler sur ce mécanisme.
- **Supprimer la branche renvoi** — 26 sites à couvrir par un bandeau. La branche
  n'est pas morte ; la supprimer reviendrait sur l'arbitrage de SKILL-72, qui a
  délibérément posé deux formes.

## Portée

**1. `porteUnRenvoi` et sa signature.** Aujourd'hui `porteUnRenvoi(corps)` ne reçoit
que le corps d'une section : il ne peut pas, par construction, savoir de quel chemin
on parle ni ce que contiennent les autres sections. Le durcissement **change sa
signature** — il lui faut au minimum l'ancien chemin recherché et les sections du
document.

> **D1 — ce que « désigne une section qui porte le bandeau » veut dire, exactement.**
> La formulation retenue à l'arbitrage est fonctionnelle, pas littérale. Deux
> resserrements possibles, à trancher **par la mesure** au moment d'implémenter :
>
> - **(a) approximation par document** — il existe, ailleurs dans le **même
>   fichier**, une section dont un bandeau nomme cet ancien chemin. Simple, robuste,
>   ne dépend d'aucun parsing de titre. Mesuré le 2026-08-28 : **15** des 26 sites
>   dépendants rougiraient, sur **4** fichiers (`specs/skill-57.md`,
>   `specs/skill-62.md`, `specs/skill-65.md`, `specs/skill-72.md`).
> - **(b) résolution du renvoi** — la ligne de renvoi nomme une section (`§ X`,
>   `## X`), cette section existe, et **elle** porte le bandeau du chemin. Plus
>   fidèle à la lettre de SKILL-72, mais suppose de résoudre un titre écrit à la
>   main, et ne couvre pas le renvoi inter-fichiers.
>
> ⚠️ **Le chiffre de 15 vaut pour (a) et pour (a) seulement.** Il n'a **pas** été
> mesuré pour (b), qui peut coûter davantage. Re-mesurer avant de choisir, plutôt que
> de reporter ce nombre sur l'autre variante — c'est le geste que le § Vérification
> exige, pas une formalité.
>
> Préférence, non contraignante : **(a)**, sauf si la mesure de (b) la contredit. Une
> approximation par document tient la promesse de lisibilité (l'explication est
> atteignable dans le fichier) sans faire dépendre un contrôle mécanisé de
> l'orthographe d'un titre.
>
> **Mesure de (b), exécutée (gate de revue SKILL-89, finding 6).** Sur le même corpus
> et au même commit de départ (`4a6eef3`, avant durcissement) : une résolution
> heuristique du renvoi (extraction d'un `§ X`/`## X` cité dans le corps hors bandeau,
> correspondance de titre insensible à la casse, puis vérification que la section
> résolue porte le bandeau du chemin) laisse **26** des 29 sites exemptés uniquement
> par la branche renvoi rougir, sur les **4 mêmes fichiers** — contre **15** pour (a).
> (b) coûte donc significativement plus, confirmant la préférence non contraignante
> ci-dessus : **(a) retenue**, mesurée et non présumée. Détail dans
> `__tests__/helpers/legacy-path-policy.js`, commentaire de `porteUnRenvoi`.

**2. Les sites rendus rouges par le durcissement — un bandeau chacun.** Même geste
qu'à [[SKILL-83]] : sur chaque section concernée, un bandeau nommant **chaque** ancien
chemin qu'elle cite et le ticket qui l'a renommé. ⛔ **Ne réécrire aucun chemin** :
ce sont des comptes rendus datés et livrés (politique SKILL-72, moitié (a), que ce
ticket ne touche pas).

⚠️ Le compte de 15 sites / 4 fichiers date du 2026-08-28 et suppose la variante (a).
Le **re-mesurer à l'outil** après le choix de D1 et après la livraison de
[[SKILL-88]], plutôt que de le recopier d'ici.

**3. L'énoncé de la politique** dans `prompts/impl-same.md` et `prompts/impl-cross.md`
§ Discipline SDD point 1 — c'est là que la forme « renvoi » est décrite à tout
implémenteur, et elle y devient plus exigeante.

⚠️ **`PLAFOND_PROMPTS` n'a aucune marge structurelle** : c'est un plafond, re-mesuré
et rehaussé à chaque franchissement légitime, avec le commentaire daté que
`__tests__/skill-size-ceiling-coherence.test.js` exige. Le vérifier **avant** de
rédiger, pas au `npm test`.

**4. `specs/skill-79.md`** — marquer l'escalade traitée, **par l'outil**, jamais à la
main :

```bash
node "$HOME/.claude/tools/backlog/backlog.mjs" escalations close SKILL-79 --by SKILL-89 --date <jour>
```

⛔ **Hors portée** : la moitié (a) de la politique (« une spec livrée ne se réécrit
pas ») · la lecture du `status`, qui ne revient pas · la table `RENAMES` et le
mécanisme d'exemption locale · la déduplication des primitives et l'off-by-one de
`decouperEnSections` — c'est [[SKILL-88]], **prérequis** de ce ticket.

## Tests

**1. Le durcissement, sur fixtures** — dans le fichier de test du prédicat
(`__tests__/legacy-path-exemption-coherence.test.js`, livré par SKILL-79), en
étendant ses cas plutôt qu'en créant un fichier concurrent. Cas neufs, les deux sens
(⚠️ **mis à jour par la gate de revue, finding 4** : les fixtures « B » et « D »
initialement écrites dupliquaient ligne à ligne, respectivement, le Cas 3 retouché et
le Cas 1 existants — voir le point 2 ci-dessous — sans discriminer davantage ; retirées
au profit d'un cas E, distinct, couvrant le finding 5 de la même gate) :

| Cas | Fixture | Attendu |
|---|---|---|
| A | section sans bandeau, une ligne de prose contenant le mot « bandeau », **aucune** autre section ne nomme ce chemin | **non couverte** — c'est le trou que ce ticket ferme |
| C | même section, une autre section porte un bandeau nommant **un autre** chemin | **non couverte** — le renvoi ne vaut que pour le chemin qu'il explique |
| E | même section, le bandeau nommant ce chemin est dans le **préambule** (avant le premier `## `), pas dans une section | couverte — un bandeau réel compte où qu'il soit dans le document |

⚠️ **Mutation-témoin, en commentaire** : rétablir `porteUnRenvoi` en test de présence
du mot → les cas A et C rougissent. Mutation-témoin dédiée à E : restreindre la
recherche du bandeau-cible aux seules sections (en excluant le préambule) → E rougit.

**2. Non-régression** : les cinq cas existants de SKILL-79 restent verts. ⚠️ **Nuancé
par la gate de revue (finding 1)** : le Cas 3 exerce PRÉCISÉMENT la branche que ce
ticket durcit ; sa fixture d'origine (renvoi non résolu, aucune section-cible réelle)
rougit nécessairement sous TOUTE variante de D1 — ce n'est donc pas un débordement de
portée mais l'exercice attendu du prédicat durci. La consigne « s'arrêter et signaler »
reste la bonne réponse par défaut ; ici, la gate de revue a joué ce rôle de signal et
confirmé, après coup, que la retouche minimale (ajouter la section-cible que le renvoi
nommait déjà, pour en faire un renvoi qui se résout réellement) est correcte — voir
§ Escalades (D10) ci-dessous. Un test dont la fixture doit changer pour une raison qui
n'est PAS l'exercice direct du comportement qu'on durcit reste, lui, un signal
d'arrêt.

⛔ Ne verser **aucune** fixture dans `specs/` : les fixtures s'écrivent dans une
arborescence jetable (`fs.mkdtempSync`), comme celles de SKILL-79.

## Vérification

1. `npm test` entièrement vert depuis `~/.claude` (⚠️ `node_modules` y est gitignoré :
   cf. `CLAUDE.md` global, § « Environnement de test » — le vérifier plutôt que le
   présumer).
2. **La mesure qui atteste la fermeture du trou**, à rejouer après coup : le nombre de
   sections exemptées par la seule branche renvoi **sans qu'aucune section du document
   ne nomme le chemin** tombe à **zéro**. C'est ce compte-là, pas celui des sections
   contenant le mot « bandeau », qui dit si le défaut est fermé.
3. Le compte de sites rendus rouges par le durcissement, mesuré avant implémentation,
   **égale** le nombre de bandeaux posés. Un écart se **justifie**, il ne se contourne
   pas.
4. `escalations --all` montre l'escalade E1 de SKILL-79 close par SKILL-89.
5. Ouvrir deux des specs traitées au hasard et suivre un chemin mort comme le ferait
   un lecteur : l'explication doit être atteignable sans quitter le fichier.

## Escalades (D10)

### E1 (finding 1, gate de revue SKILL-89) — le Cas 3 de SKILL-79 a été retouché sans passer par le signal que le § Tests réservait à l'utilisateur
→ Traitée par SKILL-90 (2026-08-28).

> ⚠️ **Cette escalade est CLOSE, par SKILL-90 (2026-08-28)** — voir la ligne
> « → Traitée par SKILL-90 » ci-dessus, posée **par l'outil**
> (`backlog escalations close`), jamais à la main. Le premier jet portait ici
> une ligne « → Traitée par SKILL-89 », écrite à la main : une escalade ne se
> ferme pas elle-même, et `escalations` voyait bien cette entrée comme
> ouverte tant que l'outil ne l'avait pas close.
>
> Ce qui restait à arbitrer n'était pas la retouche du Cas 3 (le fond était
> établi ci-dessous, et confirmé par la gate) : c'était de savoir si le
> § Tests devait continuer d'écrire « restent verts **sans retouche** » sur
> une clause dont l'implémentation correcte impose la retouche. **Arbitrage
> rendu par SKILL-90** (issue C, specs/skill-90.md § Correction attendue) :
> plutôt que de réécrire au cas par cas les clauses de non-régression déjà
> écrites (option envisagée puis écartée pour ce ticket-là, hors de sa
> portée), le mode d'emploi implémenteur gagne une case dédiée — « spec
> contradictoire » — qui tranche au plus conservatif ET déclare, au lieu de
> perdre le signal. Le § Tests de CETTE spec n'est pas retouché (spec livrée,
> politique SKILL-72) : la garde reste écrite telle quelle, mais un futur
> implémenteur qui la retrouve en contradiction avec le reste de la spec a
> désormais où le dire.

**Ce que la gate a trouvé.** Le § Tests, point 2, pose une garde explicite : « les
cinq cas existants de SKILL-79 restent verts **sans retouche**. Si l'un d'eux doit
être modifié pour passer, c'est que le durcissement a débordé — **s'arrêter et
signaler** ». Le premier passage d'implémentation a retouché le Cas 3
(`fixture-3-maturing-renvoi`, ajout d'une section-cible avec bandeau) pour le garder
vert, et a justifié ce choix dans un commentaire de code — sans qu'aucun artefact du
dépôt (spec, escalade ouverte) n'enregistre l'écart avant le commit.

**Ce qui le rend vrai.** Le Cas 3 exerce exactement la seconde branche du prédicat
(renvoi seul) que ce ticket durcit ; sa fixture d'origine (mot « bandeau » présent,
aucune section-cible réelle dans le document) est structurellement le même scénario
que le nouveau Cas A, qui doit désormais rendre `false`. Aucune implémentation
correcte de la Correction attendue ne peut laisser cette fixture verte sans la
toucher — la garde « sans retouche » et l'implémentation de D1 sont donc, sur ce cas
précis, mathématiquement incompatibles.

**Pourquoi c'est une escalade et non une simple correction.** La garde a été écrite
pour que ce type de collision remonte à l'utilisateur AVANT d'être tranchée — c'est le
seul signal prévu pour distinguer « débordement de portée » de « exercice normal du
prédicat », et cette distinction lui était explicitement réservée. La trancher en
silence, même avec un raisonnement correct, prive l'utilisateur de ce point de
contrôle.

**Arbitrage.** Le fond de la retouche d'origine était juste (confirmé par la gate de
revue elle-même) : minimale, elle préserve l'intention du Cas 3 (« la seconde branche,
seule, doit couvrir ») en ajoutant la section-cible que le renvoi nommait déjà en
toutes lettres — un renvoi qui se résout réellement, ce que la fixture prétendait déjà
tester. Retenue telle quelle. Ce qui manquait n'était pas la décision, mais sa
traçabilité : cette section l'enregistre, a posteriori, comme le § Tests l'exigeait.
