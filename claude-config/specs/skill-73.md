---
id: SKILL-73
title: SKILL-65 finding 11 : mecaniser le controle des references pendantes apres renommage
type: ticket
status: shipped
priority: should
kind: feature
blockedBy: SKILL-72
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-08-25
---

# SKILL-73

## Problème

Le dépôt contrôle ses références pendantes après renommage de deux façons
incompatibles :

- **mécanisée**, pour un seul renommage (SKILL-57) : `git grep --untracked -l`
  sur l'ancien nom, avec une liste `EXEMPTED` motivée, dans
  `__tests__/commands-shape-coherence.test.js` (groupe M2) — un test joué à
  chaque livraison ;
- **manuelle**, pour les 18 renommages de SKILL-65 : un `grep -rn` ponctuel au
  § Vérification 4, sans témoin.

Le contrôle manuel **a déjà échoué sur le commit qui l'employait** : trois
références pendantes ont survécu au premier jet et ont été retrouvées par la
gate de revue, pas par la vérification. C'est exactement la forme que le
§ Problème 2 de `specs/skill-65.md` reproche à SKILL-10 — « le correctif était
ponctuel, sans garde, donc il s'est dégradé sans témoin ».

⚠️ Et il a échoué **deux fois** : l'escalade de SKILL-65 recensait trois sites
pendants dans `specs/skill-62.md` ; il y en a quatre (mesuré au 2026-08-25,
cf. `specs/skill-72.md`).

## Décision

Porter le contrôle mécanisé au niveau du dépôt : un test qui, pour chaque
renommage connu, assert qu'aucune référence à l'ancien nom ne subsiste hors des
exemptions déclarées.

**D1 — la liste d'exemptions applique la politique de SKILL-72**, elle ne la
réinvente pas. Ce ticket **dépend** de SKILL-72 : la politique « les chemins
d'une spec livrée désignent l'état à sa date » est ce qui dit *quoi* exempter.
Sans elle, la liste serait un jugement au cas par cas, c'est-à-dire le défaut
qu'on corrige.

**D2 — réutiliser le patron existant** (`commands-shape-coherence.test.js`,
groupe M2) plutôt que d'en écrire un second. Deux mécanismes recopiés divergent
en silence — le dépôt le documente déjà en tête de
`__tests__/helpers/prompt-blocks.js`. L'implémenteur décide s'il étend ce groupe
ou s'il extrait le patron dans un helper partagé, et **justifie son choix** ; ce
qui est interdit, c'est une troisième implémentation ad hoc.

**D3 — la source des renommages est une donnée, pas de la prose.** La liste des
couples `(ancien nom, nouveau nom)` est écrite une fois, à un endroit unique, et
le test la parcourt. Un 19ᵉ renommage doit se déclarer en ajoutant une ligne, et
sa non-déclaration doit être visible — pas silencieuse.

⚠️ **Le champ d'application est à trancher par l'implémenteur, et à écrire** :
les renommages de SKILL-65 (18) + celui de SKILL-57 (1) sont acquis. Faut-il
couvrir tout `specs/` et `__tests__/`, ou seulement les artefacts exécutables ?
Un balayage trop large transformerait chaque citation historique en dette ; trop
étroit, il rate le § Portée d'une spec. Décider, et dire pourquoi.

## Portée

| Fichier | Geste |
|---|---|
| `__tests__/commands-shape-coherence.test.js` **ou** un helper partagé | le contrôle mécanisé, selon D2 |
| l'emplacement retenu pour la table des renommages | les couples `(ancien, nouveau)`, selon D3 |
| `specs/skill-65.md` | marquer l'escalade « finding 11 » traitée, **par l'outil** (`backlog escalations close SKILL-65 --which "E1 (finding 11)" --by SKILL-73 --date <jour>`) |

## Hors-scope

- **Corriger les références pendantes existantes.** Elles relèvent de SKILL-72
  (exemption + bandeau). Ce ticket construit l'instrument ; il ne réécrit pas le
  corpus. Si le contrôle rougit sur des sites que SKILL-72 a exemptés, c'est la
  liste d'exemptions qui les accueille — pas les fichiers qu'on modifie.
- **Renommer quoi que ce soit.**
- ⛔ **Ne pas démarrer avant que SKILL-72 soit livré.** Construire la liste
  d'exemptions avant que la politique soit écrite, c'est faire décider par
  l'implémentation ce qui relève de l'arbitrage — le motif exact de l'escalade
  d'origine.

## Tests

1. Le contrôle rougit sur une référence pendante **non exemptée** : introduire,
   dans une copie jetable, une mention d'un ancien nom hors exemption → rouge,
   avec un message qui nomme le fichier, la ligne et l'ancien nom.
2. Le contrôle reste vert sur une référence pendante **exemptée** — les sites de
   `specs/skill-62.md` couverts par SKILL-72.
3. Un renommage non déclaré dans la table est visible : ajouter un couple
   `(ancien, nouveau)` réel absent de la table, et vérifier que le test le
   signale plutôt que de l'ignorer. ⚠️ C'est le test le plus important du lot :
   sans lui, la table devient un déversoir dont l'incomplétude ne coûte rien.
4. Non-régression : le groupe M2 existant (SKILL-57) passe toujours, avec ses
   exemptions d'origine.

Chaque assertion porte en commentaire la mutation qui doit la faire rougir.

## Vérification

1. `npm test` entièrement vert.
2. Le contrôle est **joué à la livraison** : le fichier qui le porte est
   sélectionné par `npm test -- coherence` (garde de symétrie de SKILL-65).
3. Rejouer à la main le `grep -rn` du § Vérification 4 de `specs/skill-65.md` et
   confronter : le contrôle mécanisé doit trouver au moins autant de sites que
   lui. Un écart en moins se **justifie** — il ne se contourne pas.
4. `node tools/backlog/backlog.mjs escalations` : « finding 11 » de SKILL-65
   n'est plus listée parmi les ouvertes.

## Escalades (D10)

### E1 (finding 5) — une spec NON livrée ne peut plus citer un ancien chemin, donc un ticket de dette ne peut plus nommer son sujet
→ Traitée par SKILL-79 (2026-08-28).

**Ce que la gate a trouvé.** L'exemption de citation posée par ce ticket
(`estCitationSpecCouverte`) est indexée sur le statut du frontmatter : elle ne
couvre qu'une spec **livrée** (`merged` / `shipped`), parce que c'est le seul cas
que la politique de SKILL-72 tranche (« un chemin cité dans le corps d'une spec
**livrée** désigne l'état du dépôt à sa date »).

Conséquence non prévue par la spec : une spec en `maturing` / `todo` / `wip` qui
cite un ancien chemin fait **rougir la suite**. Or c'est précisément ce que doit
faire tout ticket dont le sujet *est* une référence pendante — il ne peut pas
décrire la dette sans nommer le chemin en cause.

Le cas s'est produit pendant ce cycle même, et il est mesuré, pas supposé :
l'implémenteur a d'abord ouvert un ticket de dette dont le titre nommait le
chemin visé ; le contrôle qu'il était en train de livrer l'a fait rougir sur sa
propre spec. Il a dû réécrire titre et corps pour scinder le nom, avec la mention
explicite « non recomposé ici pour ne pas être happé par le contrôle mécanisé ».
Aggravant : le titre d'un ticket se propage dans `backlog.json` et
`specs/backlog.md`, deux artefacts **générés** et scellés par sentinel, qu'aucun
bandeau ni aucune exemption ne peut accompagner — le site y est donc
structurellement incorrigible.

(Ce ticket de dette a ensuite été retiré de la branche par rebase, au titre du
finding 8 : ouvrir un ticket et muter le backlog depuis un worktree est interdit
à l'implémenteur. La dette qu'il traçait reste ouverte — voir le § « Dette
signalée » ci-dessous.)

**Pourquoi l'implémenteur ne pouvait pas le corriger.** La D1 de ce ticket lui
interdit explicitement de trancher seul : « la liste d'exemptions **applique** la
politique de SKILL-72, elle ne la réinvente pas. Sans elle, la liste serait un
jugement au cas par cas, c'est-à-dire le défaut qu'on corrige. » Étendre
l'exemption aux specs non livrées, c'est créer un **cas neuf** de politique
— « citation dans une spec en cours » — que SKILL-72 n'a pas arbitré. Le faire
depuis l'implémentation reproduirait exactement le motif de l'escalade d'origine.

**Issues possibles, non tranchées :**

1. **Exempter aussi les specs non livrées**, au motif qu'une spec est un document
   de travail tant qu'elle n'est pas livrée. Simple, mais ouvre un trou réel : une
   spec en cours peut citer un chemin mort par erreur, et plus rien ne le dira.
2. **Exempter une citation d'une spec non livrée seulement si elle porte le
   bandeau/renvoi local** que la politique de SKILL-72 exige déjà des specs
   livrées. Cohérent avec les deux moitiés de cette politique, mais impose au
   rédacteur d'un ticket de dette un geste de forme supplémentaire.
3. **Exempter par un marqueur explicite dans la spec** (une convention du type
   « citation délibérée d'un chemin renommé »), ce qui rend l'intention lisible
   mais crée une troisième forme à côté du bandeau et du renvoi.
4. **Ne rien changer** et assumer que ces tickets scindent le nom. À noter : cette
   issue-ci ne règle pas le site propagé dans les artefacts générés du backlog, et
   la circonlocution reste dans la spec après sa livraison, sans que rien ne
   signale qu'elle est devenue inutile.

⚠️ Quelle que soit l'issue retenue, elle touche une politique dont
`prompts/impl-same.md` et `prompts/impl-cross.md` portent l'énoncé : c'est là que
la modification atterrit, pas seulement dans le contrôle.

## Dette signalée (hors portée de ce ticket, sans ticket ouvert)

Relevée pendant le cycle, laissée délibérément sans ticket : ouvrir un ticket
depuis un worktree est interdit à l'implémenteur (finding 8), et l'ID serait
réservé à partir d'un backlog lu localement. À arbitrer après merge.

1. **Deux commentaires pendants** dans `__tests__/desuivi-only-exception-coherence.test.js`
   (lignes 23 et 40) et `__tests__/escalation-tag-position-coherence.test.js`
   (ligne 46), qui citent un ancien nom de fichier de test sans son suffixe
   actuel. Couverts aujourd'hui par une exemption motivée dans la table.
2. **13 citations dans des specs livrées** — `specs/skill-03.md`, `skill-07.md`,
   `skill-10.md`, `skill-46.md`, `skill-54.md`, `skill-57.md`, `skill-65.md` —
   qui n'ont jamais reçu le bandeau ou le renvoi local que la politique de
   SKILL-72 exige. SKILL-72 n'a traité que `specs/skill-62.md` ; généraliser sa
   couverture au reste du corpus est un ticket dédié.
