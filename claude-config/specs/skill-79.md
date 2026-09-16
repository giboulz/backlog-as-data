---
id: SKILL-79
title: SKILL-73 E1 : l exemption des citations portee par le marqueur, pas par le statut
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-28
---

# SKILL-79

> Ouvert le 2026-08-27 pour porter l'arbitrage de l'escalade **E1 (finding 5) de
> [[SKILL-73]]** (`specs/skill-73.md` § Escalades). L'arbitrage est **rendu** — voir
> § Correction attendue. Reste à maturer : la portée exacte et les tests.

## Symptôme

Le contrôle mécanisé des références pendantes livré par SKILL-73
(`__tests__/commands-shape-coherence.test.js`, groupe M2) exempte la citation d'un
ancien chemin **uniquement dans une spec livrée** — son prédicat lit le `status` du
frontmatter et ne rend `true` que sur `merged` / `shipped`.

Conséquence : une spec en `maturing` / `todo` / `wip` qui cite un ancien chemin fait
**rougir la suite**. Or c'est exactement ce que doit faire tout ticket dont le sujet
*est* une référence pendante — il ne peut pas décrire la dette sans nommer le chemin
en cause.

Le cas s'est produit pendant le cycle de SKILL-73 lui-même, et il est mesuré :
l'implémenteur a ouvert un ticket de dette dont le titre nommait le chemin visé ; le
contrôle qu'il était en train de livrer l'a fait rougir sur sa propre spec. Il a dû
scinder le nom, avec la mention explicite « non recomposé ici pour ne pas être happé
par le contrôle mécanisé ».

⚠️ **La preuve est vivante dans ce dépôt** : `specs/skill-82.md`, ouvert le même jour
que ce ticket, doit encore employer la même circonlocution pour décrire son propre
sujet. Le jour où ce ticket est livré, cette circonlocution devient inutile — et
c'est le seul témoin qui dira que le défaut est fermé.

## Cause racine

La politique de SKILL-72 — « un chemin cité dans le corps d'une spec **livrée**
désigne l'état du dépôt à sa date » — ne tranche que le cas de la spec livrée.
SKILL-73 a appliqué cette politique à la lettre, donc indexé son exemption sur le
`status`. Le cas « spec en cours qui doit citer un ancien chemin » n'avait jamais
été arbitré, et la D1 de SKILL-73 interdisait explicitement à son implémenteur de
le trancher seul (« la liste d'exemptions **applique** la politique de SKILL-72,
elle ne la réinvente pas »).

## Correction attendue

**Arbitrage rendu par l'utilisateur le 2026-08-27 : l'exemption est portée par le
marqueur, pas par le statut.**

Concrètement : le prédicat d'exemption **cesse de lire le `status` du frontmatter**
et ne garde que le test déjà en place — « la section qui cite l'ancien chemin porte
un bandeau ou un renvoi ». Une règle au lieu de deux.

Motif de l'arbitrage, à consigner :

1. **Ça n'ouvre aucun trou.** Le cas que le contrôle doit attraper n'est pas le
   ticket de dette — c'est la spec écrite **aujourd'hui** qui cite un chemin mort
   par erreur (copier-coller périmé). Ce cas-là reste rouge : personne n'écrit un
   bandeau par accident. C'est même la meilleure prise du contrôle, parce qu'elle
   arrive **avant** livraison.
2. **Ça ne coûte aucun geste neuf.** Depuis la correction du finding 3 de la gate de
   SKILL-73, une spec livrée doit **déjà** porter le bandeau sur la section qui cite
   — le statut seul ne suffit plus. Un ticket de dette devra donc l'écrire de toute
   façon une fois livré ; on ne fait qu'avancer un geste obligatoire.
3. **Ça ne dit rien de faux.** Un bandeau « ce chemin a été renommé par SKILL-NN,
   cité ici délibérément » est exactement vrai dans un ticket de dette.

Les trois issues écartées, à consigner pour qu'elles ne soient pas rouvertes :

- **Exempter toutes les specs non livrées** — jette la meilleure prise du contrôle
  pour économiser une ligne de prose.
- **Un marqueur dédié** (une troisième forme à côté du bandeau et du renvoi) — le
  bandeau dit déjà la bonne chose.
- **Ne rien changer** — la circonlocution survit dans la spec après sa livraison,
  sans que rien ne signale qu'elle est devenue inutile.

⚠️ **Le volet « artefacts générés » est déjà réglé** et ne fait PAS partie de ce
ticket : `backlog.json` et `specs/backlog.md` sont structurellement exemptés depuis
la reprise de SKILL-73. Un ticket de dette peut donc déjà nommer son chemin dans son
**titre** ; ce ticket-ci ne débloque que le **corps** de sa spec.

## Portée

Quatre fichiers touchés, dont un créé.

**1. `__tests__/helpers/legacy-path-policy.js` (nouveau).** `estCitationSpecCouverte()`
et ses trois fonctions internes (`decouperEnSections`, `bandeauxDe`, `porteUnRenvoi`)
quittent le corps du `describe` M2 de `__tests__/commands-shape-coherence.test.js`
pour ce helper, avec **la racine du dépôt en paramètre** — aujourd'hui `REPO_ROOT`
est capturé par fermeture, ce qui interdit d'appeler le prédicat sur une
arborescence de fixtures.

> **D1 — pourquoi extraire.** La convention du dépôt (en-tête D3 de
> `__tests__/helpers/prompt-blocks.js`) ne promeut un mécanisme qu'au **deuxième
> appelant réel**. Ce deuxième appelant, c'est le fichier de test du § Tests
> ci-dessous, et il n'existe que parce que ce ticket exige de couvrir le prédicat
> **dans les deux sens**. Sans extraction, le seul test possible serait un `grep` de
> forme sur le corps de la fonction — qui n'atteste rien du sens « non livrée, sans
> bandeau → rouge ». L'extraction n'est pas un embellissement : c'est ce qui rend le
> § Tests exécutable.

**2. `__tests__/commands-shape-coherence.test.js`, groupe M2.** Importer le helper ;
retirer du prédicat les deux lignes qui lisent `status:` et rejettent hors
`merged`/`shipped`. Tout le reste — section porteuse, bandeau qui nomme l'ancien
chemin, renvoi — est **inchangé**. Mettre à jour l'en-tête `D1` du groupe, qui énonce
aujourd'hui la politique en deux moitiés dont la première est indexée sur le statut.

**3. `prompts/impl-same.md` et `prompts/impl-cross.md`, § Discipline SDD point 1.**
C'est là que SKILL-72 a posé la politique, donc là qu'elle change. Les deux fichiers
portent aujourd'hui le **même** paragraphe, mot pour mot : ils doivent le porter
encore après.

> **D2 — ce qui change dans l'énoncé, et ce qui n'y change pas.** Le paragraphe fond
> deux règles distinctes en une seule phrase indexée sur « spec livrée ». Ce ticket
> les dissocie :
>
> - **Ne pas réécrire** un chemin cité reste attaché à la spec **livrée**. C'est une
>   règle éditoriale — un compte rendu daté qu'on réécrit devient faux — et non la
>   condition d'exemption du contrôle. ⛔ Ne pas la supprimer dans le même geste :
>   c'est l'issue que l'arbitrage de SKILL-72 avait écartée, et [[SKILL-83]] repose
>   dessus.
> - **Le bandeau ou le renvoi** devient la condition **unique et universelle** :
>   toute section qui cite un ancien chemin le porte, que la spec soit livrée ou non.

⚠️ **`PLAFOND_PROMPTS` est à zéro de marge.** Mesuré le 2026-08-28 : la somme des
`prompts/*.md` vaut **exactement** `PLAFOND_PROMPTS = 45827`
(`__tests__/skill-size-ceiling-coherence.test.js`). Un octet ajouté rougit. Deux
issues, au choix de l'implémenteur : reformuler à taille égale ou moindre — l'énoncé
passe de deux règles à une, donc c'est atteignable — ou re-mesurer et rehausser la
constante **dans le même commit**, avec le commentaire daté que ce fichier exige de
tout rehaussement. Ne pas découvrir ce plafond au `npm test`.

**4. `specs/skill-73.md`.** Marquer l'escalade traitée **par l'outil**, jamais à la
main :

```bash
node "$HOME/.claude/tools/backlog/backlog.mjs" escalations close SKILL-73 --by SKILL-79 --date <jour>
```

⛔ **Hors portée**, chacun ayant son ticket ou sa raison : les trois commentaires
pendants ([[SKILL-82]]) · les 13 citations sans bandeau dans des specs livrées
([[SKILL-83]]) · la table `RENAMES` et ses 22 entrées · le mécanisme d'exemption
locale (`exemptions[]`) et son contrôle de consommation · l'exemption structurelle de
`backlog.json` et `specs/backlog.md`.

⛔ **Hors portée aussi, et il faut le nommer pour ne pas y glisser** : le prédicat ne
rattache une citation qu'à une section `## `, donc une citation placée **avant le
premier titre de niveau 2** — le préambule d'une spec — n'est couverte par aucun
bandeau, fût-il juste au-dessus d'elle. Ce ticket ne touche pas ce point : il ne
retire que la lecture du `status`. Conséquence pratique, à consigner pour
[[SKILL-82]] : un nom littéral rendu écrivable par ce ticket doit l'être **dans une
section**, pas dans le bandeau de tête d'une spec.

## Tests

**`__tests__/legacy-path-exemption-coherence.test.js` (nouveau).** Le prédicat
extrait, appelé sur une arborescence de **fixtures écrites par le test**
(`fs.mkdtempSync` + `specs/<nom>.md`), une spec par cas. C'est le seul dispositif qui
atteste le sens « rouge » : le corpus réel ne contient, par construction, aucune spec
non livrée fautive — s'il en contenait une, la suite serait déjà rouge.

Cinq cas, les deux sens dans les deux régimes de statut :

| # | Fixture | Attendu |
|---|---|---|
| 1 | `status: maturing`, section citant l'ancien chemin, **bandeau** qui le nomme | couverte — c'est le déblocage que ce ticket achète |
| 2 | `status: maturing`, même section, **ni bandeau ni renvoi** | **non couverte** — la prise qu'on refuse de perdre |
| 3 | `status: maturing`, même section, **renvoi** seul (ligne hors bloc `>` contenant « bandeau ») | couverte — seconde branche du prédicat, que rien d'autre n'exercerait hors statut livré |
| 4 | `status: shipped`, section avec bandeau | couverte — non-régression du cas SKILL-72 |
| 5 | `status: shipped`, section sans bandeau ni renvoi | **non couverte** — non-régression du finding 3 de la gate SKILL-73 |

⚠️ **Mutation-témoin, à écrire en commentaire dans le nouveau fichier** : remettre la
lecture du `status` dans le prédicat → les cas 1 et 3 rougissent, les cas 2/4/5
restent verts. Sans elle, ce fichier ne prouve pas qu'il garde la correction de ce
ticket.

⛔ Ne **pas** verser de fixture dans le corpus réel (`specs/`) : une spec bidon
versionnée pour faire tourner un test serait happée par les autres contrôles du dépôt,
M2 en tête.

Le groupe M2 existant ne reçoit **pas** de test neuf : il change de source d'import,
pas de comportement, et c'est la suite entière qui atteste que l'import n'a rien
cassé.

## Vérification

1. `npm test` entièrement vert, lancé depuis `~/.claude` (⚠️ `node_modules` y est
   gitignoré — cf. `CLAUDE.md` global, § « Environnement de test » ; vérifié
   résolvable le 2026-08-28, mais le vérifier plutôt que le présumer).
2. **Le témoin de bout en bout, sur le corpus réel.** Ajouter *temporairement*, dans
   une section de `specs/skill-82.md` (spec en `maturing`), le nom littéral de
   l'ancien fichier de test que cette spec décrit aujourd'hui en morceaux, **plus un
   bandeau d'une ligne** sur cette même section → la suite reste **verte**. Retirer
   ce seul bandeau, le nom littéral restant → M2 **rougit**. Les deux sens mesurés,
   **rétablir `specs/skill-82.md` dans son état d'origine** : le retrait effectif de
   sa circonlocution appartient à [[SKILL-82]], qui le porte à son § Portée.
   ⚠️ Consigner le résultat des deux mesures dans le rapport final — c'est ce que
   l'implémenteur de SKILL-82 lira pour savoir que sa circonlocution est levée.
3. `escalations --all` montre l'escalade E1 de SKILL-73 close par SKILL-79.

## Escalades (D10)

### E1 (finding 6) — la branche « renvoi », rendue universelle, affaiblit la prise au moment même où elle devait la garder
→ Traitée par SKILL-89 (2026-08-28).

**Ce que la gate a trouvé.** Le prédicat a deux branches d'exemption. La première
exige un **bandeau qui nomme** l'ancien chemin. La seconde, `porteUnRenvoi`
(`__tests__/helpers/legacy-path-policy.js`), se contente d'**une ligne quelconque de
la section, hors bloc `>`, contenant le mot « bandeau »** — elle n'exige jamais que
l'ancien chemin soit nommé où que ce soit. Tant que le prédicat lisait le `status`,
cette branche laxiste ne s'appliquait qu'à des specs **figées**. Depuis ce ticket,
elle s'applique aussi aux specs **en cours d'écriture**.

**Ce qui le prouve, mesuré sur le corpus au SHA relu** : **18 sections** de 4 specs
non livrées portent déjà un « renvoi » au sens du prédicat, et sont donc désormais
exemptées sans condition — `specs/skill-79.md` (4 sections), `specs/skill-81.md` (3),
`specs/skill-82.md` (3), `specs/skill-83.md` (5), plus `specs/backlog.md` (3). Ce
sont exactement les specs dont le **sujet est la politique des chemins morts**, donc
celles où le mot « bandeau » apparaît dans presque chaque section — et celles où un
nom de fichier de test est copié-collé le plus souvent.

Concrètement : l'implémenteur de [[SKILL-83]] colle un ancien chemin dans son
§ Portée — section qui contient déjà le mot « bandeau » — et la suite reste
**verte**. Avant ce commit, elle rougissait.

**Pourquoi c'est une escalade et non une correction.** Le motif 1 de l'arbitrage
(§ Correction attendue) fonde tout le ticket sur « ça n'ouvre aucun trou : personne
n'écrit un bandeau par accident ». Ce motif est **vrai de la branche bandeau, faux de
la branche renvoi** — on écrit le mot « bandeau » par accident dès qu'on parle de la
politique. Corriger reviendrait donc à trancher, dans l'implémentation, la question
même que l'arbitrage a réputé close ; et le § Portée point 2 impose explicitement que
« tout le reste — section porteuse, bandeau qui nomme l'ancien chemin, renvoi — est
**inchangé** ». L'implémenteur ne pouvait ni retoucher `porteUnRenvoi`, ni amender la
spec.

**Issues possibles, non tranchées :**

1. **Durcir `porteUnRenvoi`** — exiger que la ligne de renvoi **nomme** l'ancien
   chemin, ou nomme la section qui porte le bandeau. Coût : les specs livrées qui
   s'appuient aujourd'hui sur un renvoi vague devraient être reformulées, et le
   compte des sites de [[SKILL-83]] changerait.
2. **Supprimer la branche renvoi** — ne garder que le bandeau nommant. Le plus net,
   mais SKILL-72 a délibérément posé **deux** formes ; ce serait revenir dessus.
3. **Dissocier les deux branches sur le statut** — bandeau nommant partout (l'acquis
   de ce ticket), renvoi réservé aux specs livrées. Garde le déblocage sans étendre
   le repli laxiste au moment de l'écriture ; réintroduit une lecture du `status`,
   mais sur une seule des deux branches, ce que l'arbitrage n'a pas examiné.
4. **Ne rien changer** — accepter que la prise soit affaiblie sur la poignée de specs
   qui parlent de la politique, au motif que ce sont aussi celles dont les auteurs
   sont les plus avertis.
