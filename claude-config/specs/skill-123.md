---
id: SKILL-123
title: Quatrieme disposition ecarte-hors-critere et champ de severite : rendre le compteur de findings falsifiable
type: ticket
status: shipped
priority: must
blockedBy: SKILL-122, SDD-25
exec:
  model: opus
  effort: xhigh
  review: deep
  matured: 2026-09-12
---

# SKILL-123

## Problème

`prompts/impl-same.md`, § « Si tu es repris avec des findings », point 1 : « Par défaut
**TOUT** finding est corrigé. Trois exceptions fermées, et aucune autre » — E1, E2, E3.
Et, au même endroit : « ⛔ **Aucun rejet silencieux.** Un finding a exactement deux
issues : corrigé, ou escaladé avec sa justification. Tu n'as pas le droit de classer
sans suite parce que "ce n'est pas grave" — **tu ne juges pas l'importance** ».

Il n'existe donc **aucune case pour un finding faux**, et aucun champ de sévérité.
Mesure sur les 226 fiches de cycle (2026-08-20 → 2026-09-11), 1 205 findings :

| Disposition | Nombre |
|---|---|
| `corrigé` | 1 084 |
| `E1` | 106 |
| `E2` | 15 |
| `E3` | 0 |
| écarté / faux positif | **la case n'existe pas** |

Le taux de 90 % de corrections est un **artefact de la grammaire**, pas un résultat :
il ne peut pas en être autrement. Deux conséquences :

1. l'unique indicateur disponible — le nombre de findings — **ne peut pas baisser**,
   donc il ne peut pas arbitrer `deep` contre `light`, ni 3 relecteurs contre 2 ;
2. un finding juste mais non bloquant (`« la commande suggérée n'est pas quotée »`,
   `« périphrase orpheline »` — deux titres réels du corpus) coûte le même tour de
   correcteur qu'un `« un deck à cheval sur deux chunks perd un commandant »`.

Le README de `sdd-metrics` pose la limite symétrique et l'assume : les fiches disent ce
que les relecteurs ont **trouvé**, jamais ce qu'ils ont **manqué**. Ce ticket ne ferme
pas cette limite-là ; il ferme celle du **faux positif**, qui est mesurable.

## Décision

**Deux ajouts distincts**, livrés dans le même cycle parce qu'ils partagent leurs
porteurs, et **jamais confondus** — c'est la ligne de fracture de tout ce ticket :

1. **Une quatrième disposition, `écarté`**, posée par le **correcteur** (Étape 6.5),
   pour un finding **faux** : son scénario ne se produit pas, ou son constat est
   démenti par le code. Forme au registre : `écarté — hors critère : <justification>`.
   ⛔ Ce n'est **pas** la case de « juste, mais pas grave » — ce cas-là reste `corrigé`.
2. **Un champ de sévérité**, posé par le **relecteur** dans son format de sortie,
   énuméré fermé à deux valeurs `bloquant` / `mineur`, qui qualifie la **conséquence**
   du scénario. Il ne dit rien de la disposition : un finding `mineur` et vrai se
   corrige comme les autres.

**Le ⛔ « Aucun rejet silencieux » est réécrit, pas contourné.** Ce qu'il protégeait —
un correcteur qui écarte par confort — est reporté sur le **critère**, pas abandonné :
« tu ne juges pas l'importance » reste écrit mot pour mot, et ce qui s'y ajoute est
que la seule fondation légitime d'un `écarté` est la **fausseté constatée**, dont la
justification **cite** le constat. Écarter parce que la correction coûte cher, parce
que l'enjeu est faible, ou parce que le relecteur a posé `mineur` reste interdit.

**La sévérité et la disposition ne se rabattent pas l'une sur l'autre.** C'est la
raison d'être des deux ajouts : aujourd'hui le taux de 90 % de `corrigé` est un
artefact de la grammaire (§ Problème), et deux quantités différentes — « ce finding
est-il vrai ? » et « ce finding coûte-t-il cher s'il passe ? » — sont écrasées dans
une seule colonne qui ne peut pas baisser. Chacune reçoit ici son champ.

**Schéma de la fiche de cycle : 5 → 6**, et le dépôt exige pour ce geste
**« consommateur d'abord »** : c'est une précondition, pas une recommandation (D4).

⛔ **Ce que ce ticket ne décide pas** : ni le passage à 2 relecteurs, ni une règle de
dosage sur `claude-config`. Ce ticket rend ces deux décisions **instruites** ; il ne
les prend pas (§ Hors-scope).

## Portée

### D0 — Où le travail a lieu, et ce que ce ticket ne commite pas

Le travail a lieu dans le **worktree** du ticket (`~/claude-config-wt/skill-123`),
monté par `/sdd-run-ticket` : les avertissements sur le checkout vivant de
`$HOME/.claude` ne portent pas sur ses commits. ⚠️ `node_modules` y est un préalable
explicite, pas un no-op (§ Vérification 1).

⛔ Ce ticket **n'écrit pas** dans `~/personal-hub` : sa dépendance y est un ticket
distinct (D4), pas un geste de ce § Portée.

### D1 — La quatrième disposition `écarté`

- `tools/review-log/write.mjs` : `DISPOSITIONS` devient
  `['corrigé', 'E1', 'E2', 'E3', 'écarté']`. Rien d'autre n'est à toucher pour la
  validation : `parseFindingSpec` rejette déjà toute valeur hors de cette constante
  (constat : `grep -n "DISPOSITIONS" tools/review-log/write.mjs`).
- `commands/sdd-run-ticket.md` § Étape 6.8 : l'**énuméré littéral** de `disposition`
  (aujourd'hui `` (`corrigé` · `E1` · `E2` · `E3`) ``) est **édité** pour porter la
  cinquième valeur. ⛔ Ce n'est pas une non-régression qui suivrait toute seule :
  `__tests__/dispositions-control-coherence.test.js:537` compare cette prose à la
  constante par `toEqual`, donc le premier commit qui touche `DISPOSITIONS` **rougit**
  tant que cette ligne n'est pas éditée. C'est un item de portée, pas un effet de bord.
- `commands/sdd-run-ticket.md` § Étape 6.6, puce « Chaque ligne a exactement une
  disposition » : la liste des cellules gagne `écarté — hors critère : <justification>`.
  Le gabarit du registre, plus haut dans la même section, gagne une ligne d'exemple.
  ⚠️ Les trois clauses que `__tests__/dispositions-control-coherence.test.js` ancre
  **dans cette même puce** — le geste de portée conventionnelle qui « se dispose
  `escaladé — E1` », le « Pas `corrigé` » avec son motif (« brouille la seule colonne
  que le registre existe pour porter »), et le déclenchement de 6.6.5 déclaré
  **voulu** avec sa source « registre » et son diagnostic **omis** — restent **mot
  pour mot**. La cellule s'ajoute ; rien n'est reformulé ni déplacé hors des bornes
  `- Chaque ligne a exactement une disposition` … `- \`0 finding\` est une sortie`.
- **Clause de non-confusion, écrite dans la même puce** : un finding levé sur un geste
  de **portée conventionnelle** reste `escaladé — E1`. Il n'est pas faux — il est hors
  critère *de portée*, ce qui est une décision de *quoi*. `écarté` ne l'absorbe pas.
  Sans cette clause, la cellule neuve périme l'arbitrage de
  [SKILL-105](skill-105.md) (D2b) au commit suivant.
- **`commands/sdd-run-ticket.md` § Règles strictes** (la puce « Aucun finding n'est
  **rejeté en silence** … : corrigé, ou escaladé avec justification. Personne ne juge
  la gravité — on classe (E1/E2/E3) ou on corrige ») devient **fausse sur ses deux
  moitiés** — quatre dispositions désormais, et un relecteur qui pose bien une
  sévérité. Elle est réécrite : le rejet silencieux reste interdit, « personne ne juge
  la gravité » devient « la gravité se **constate** (le relecteur la pose), elle ne
  décide d'aucune disposition », et l'énumération des cases est **retirée** plutôt que
  rallongée — le mode d'emploi de l'implémenteur en est le domicile, une troisième
  copie divergerait.
- **Le bloc `<!-- APPEL:impl-fix -->`** (§ Étape 6.5) ordonne littéralement
  « trie (E1/E2/E3) ». Le parenthésage est **retiré** : « trie » suffit, le tri est
  décrit dans le mode d'emploi que ce même bloc fait lire. ⛔ Sans cette retouche, le
  correcteur reçoit une consigne d'appel à trois cases et un mode d'emploi à quatre :
  la case `écarté` reste inatteignable pour qui suit son prompt.
- **Collision de vocabulaire, à fermer dans le même commit.** Le mot « écarter » désigne
  aujourd'hui, dans deux fichiers touchés par ce ticket, l'acte exactement **interdit** :
  `commands/sdd-run-ticket.md` (puce **Verbatim** du bloc `APPEL:impl-fix` : « n'en
  écartes aucun … un finding écarté ici est un rejet silencieux ») et
  `prompts/aggregator.md` (⛔ « tu n'écartes aucun finding … un finding écarté ici est un
  rejet silencieux »). Le verbe devient **retirer** aux deux endroits : le sens est
  inchangé, et `écarté` cesse de nommer deux actes opposés dans le même corpus.
- **`écarté` ne déclenche pas l'Étape 6.6.5**, et c'est un **constat**, pas un oubli :
  le ⛔ de déclenchement de cette étape est borné à `escaladé — E1` / `escaladé — E3`
  et au rapport de première passe (constat :
  `grep -n "Ne s'exécute que si le registre" -A 4 commands/sdd-run-ticket.md`). Aucune
  retouche là, ni dans `steps/escalades.md`, dont les trois sources restent les mêmes.
- **`écarté` entre dans l'équation `U uniques = U disposés`** — il *est* une
  disposition — et **ne compte pas** comme valeur trouvée. Aucun compteur nouveau n'est
  ajouté au registre ni à la fiche : la falsifiabilité vient de ce que
  `disposition: "écarté"` est enregistré **par finding**, ce qu'un dépouillement
  calcule (§ Vérification). Écrire un compteur de plus dupliquerait une donnée dérivable.
- **Contrôle de forme de l'orchestrateur.** Un `écarté` dont la justification ne **cite**
  aucun constat — un `fichier:ligne`, ou une commande et ce qu'elle rend — est réclamé au
  correcteur. Le geste est celui de la disposition manquante (rejeu du bloc
  `<!-- APPEL:impl-fix -->` sur les seuls numéros concernés), mais sa clause d'ouverture
  **ne le permet pas en l'état** : la puce **Contrôle** de l'Étape 6.6 écrit « Pour ça, et
  pour ça seulement … avec les seuls numéros restés **sans disposition** », et ce
  finding-ci *a* une disposition. Cette clause est donc **élargie à un second motif
  nommé** — une disposition présente mais **informe** — et à lui seul. ⛔ L'interdit
  « un seul tour » porte sur les **relecteurs** et reste intact : aucun relecteur n'est
  respawné. ⛔ Et ce n'est **pas** une relecture du fond : l'orchestrateur n'a pas lu le
  diff et ne juge pas si le finding est réellement faux — il constate qu'une
  justification sans constat n'est pas une justification.

### D2 — Le champ de sévérité

- `prompts/reviewer.md` § Format de sortie IMPOSÉ : le gabarit du finding gagne une
  ligne `- **Sévérité** : <bloquant|mineur>`, après `**Axe**`, plus la définition des
  deux valeurs **ancrée sur la conséquence du scénario** (`bloquant` : le scénario
  produit un résultat faux, une perte, ou met en échec un lecteur ou un opérateur ·
  `mineur` : le scénario tient, et le coût de ne pas corriger est une gêne), plus un ⛔
  disant que la sévérité **n'autorise rien** au correcteur. La ligne finale `TOTAL:`,
  les quatre axes, l'interdiction d'écrire et celle des remarques « en passant » sont
  **inchangées** — ce sont les ancres de `__tests__/sdd-reviewer-wiring-coherence.test.js`.
- `prompts/aggregator.md` : les **quatre** endroits qui énumèrent les champs d'un
  finding gagnent `Sévérité` — l'**Étape 1** (« au format imposé de `prompts/reviewer.md`
  (numéro, titre, Où, Ce qui casse, Scénario, Axe) », qui décrit l'**entrée** que
  l'agrégateur lit), l'Étape 2 (« recopie **verbatim** le reste du texte (titre, Où, Ce
  qui casse, Scénario, Axe) »), le gabarit du § Format de sortie IMPOSÉ, et le ⛔ « S'il
  te manque un champ (Où, Scénario, Axe) ». ⛔ Une seule de ces quatre retouchée laisse
  un agrégateur littéral perdre le champ en silence — et l'Étape 1 est celle qu'on
  oublie, parce qu'elle décrit ce qu'il lit et non ce qu'il rend.
- **Deux relecteurs qui posent deux sévérités différentes** : l'agrégateur **n'arbitre
  pas**. La sévérité suit la règle qui gouverne déjà tout le corps du finding — recopiée
  **verbatim de l'occurrence source retenue** — et son ⛔ « Ne juge pas le fond des
  findings » reste intact. Prendre le maximum serait un jugement que ce fichier lui
  interdit, et l'écrire ici ouvrirait une exception à un interdit sans la nommer.
  Conséquence assumée, et son **biais** : le critère de sélection de l'occurrence est
  « la mieux formulée » — orthogonal à la conséquence du scénario (§ Hors-scope).
- `commands/sdd-run-ticket.md` § Étape 6.6 : le gabarit du registre gagne une colonne
  **Sévérité**, **après « Disposition »**. Motif de cette position, et il est écrit dans
  la puce : l'ordre des colonnes du registre suit celui des champs de `--finding` pour
  les champs communs (relecteur → disposition → sévérité), le titre restant en tête
  pour la lisibilité du registre publié. Une divergence d'ordre entre les deux
  artefacts que l'orchestrateur lit et écrit est un décalage silencieux. La colonne est
  **recopiée** du rapport (dosage `light`) ou de la liste agrégée (dosage `deep`) —
  l'orchestrateur ne la forme pas, au même titre qu'il ne forme pas le titre court.
- `commands/sdd-run-ticket.md` § Étape 6.8 : la grammaire de `--finding` devient
  `<i>|<relecteurs>|<disposition>|<severite>|<ref>|<titre court>`. La sévérité s'insère
  **avant** `ref` ; le titre reste **en dernier**, pour la raison déjà écrite là (une
  barre verticale dans un titre ne doit rien décaler). L'**exemple littéral** de la même
  puce est mis à jour — ⛔ pas seulement la grammaire abstraite : c'est l'exemple que
  l'orchestrateur recopie. L'énuméré fermé de `severite` (`bloquant` · `mineur`) est
  écrit sous la **même forme littérale** que celui de `disposition`, pour qu'un test
  d'égalité puisse le lire (§ Tests).
- **Sévérité absente : la conduite de l'ORCHESTRATEUR est écrite, pas seulement celle de
  l'écrivain.** Un rapport peut arriver sans ligne `**Sévérité**` — relecteur hors
  format, cas que `prompts/aggregator.md` prévoit explicitement. Le § Étape 6.8 dit
  alors, comme il le dit déjà pour `ref` (« vide sinon ») : **champ laissé vide**, et la
  cellule du registre porte `—`. ⛔ Jamais `mineur` par défaut : ce serait la coercition
  que tout ce dispositif refuse, déplacée de l'écrivain vers l'orchestrateur.
- `tools/review-log/write.mjs` :
  - export `SEVERITES = ['bloquant', 'mineur']`, jumeau de `DISPOSITIONS` ;
  - `parseFindingSpec` découpe sur les **5** premiers séparateurs au lieu de 4
    (`splitOnFirst(spec, '|', 5)`), et le message d'erreur du mauvais compte annonce
    **6** champs ;
  - une sévérité **vide** est **légitime** et rend `severity: null` — un rapport
    antérieur à ce champ n'en porte pas, et un `bloquant` inventé serait la coercition
    que cet outil refuse partout. Exactement le régime de `ref` aujourd'hui ;
  - une sévérité **non vide et hors énuméré** est un **échec**, même forme de message
    que pour `disposition` ;
  - **une `ref` non vide sur une disposition autre que `corrigé` ou `E2` est un échec.**
    Le § Étape 6.8 écrit déjà « vide sinon » ; l'écrivain ne le vérifiait pas. Ce n'est
    pas un durcissement gratuit : c'est ce qui ferme le dernier décalage silencieux de
    la grammaire — un appel resté à **5** champs dont le titre contient une barre rend
    6 parties, la sévérité lue vide (donc légitime) et le titre tronqué, sans aucune
    erreur. Constat que la règle ne casse rien d'existant :
    `grep -n "|E1|\||E3|" __tests__/review-log-write-coherence.test.js` — toutes les
    `ref` y sont déjà vides sur ces dispositions.
- **`severity` ne rejoint pas l'invariant `unmeasured`**, et c'est un constat, pas une
  omission : le balayage de `nullPaths`
  (`__tests__/review-log-write-coherence.test.js`) n'entre dans un finding que pour
  `refVerified` et `shaReachableFromBranch` — les deux seuls champs que l'écrivain
  **mesure**. Le reste du finding est **recopié** de l'orchestrateur, donc hors
  invariant ; `severity` en relève. ⛔ Ne pas ajouter `severity` au balayage, et ne pas
  lui fabriquer d'entrée `unmeasured` : un `null` recopié n'est pas une mesure ratée.
- **Les deux commentaires normatifs de `write.mjs` qui énoncent l'ancienne grammaire
  sont mis à jour** : celui de `splitOnFirst` (« sur ses **4 PREMIERS** séparateurs
  seulement ») et celui de `parseFindingSpec`
  (`"<i>|<relecteurs>|<disposition>|<ref>|<titre court>"`). Aucun test ne les lit ;
  laissés tels quels, le fichier documenterait à deux endroits une grammaire que son
  propre code rejette.

### D3 — Le ⛔ « Aucun rejet silencieux » et la table de tri, à l'identique dans les deux modes d'emploi

- `prompts/impl-same.md` et `prompts/impl-cross.md`, § « Si tu es repris avec des
  findings » :
  - la table de tri gagne une **quatrième ligne**, dont le libellé de première colonne
    est **`écarté`** et non `E4` : ce n'est pas une escalade, et lui donner un numéro de
    la série E la ferait lire comme telle. Son cas : « Le finding est **faux** : son
    scénario ne se produit pas, ou son constat est démenti par le code » ; ce qu'on fait :
    « Écarte-le, avec une justification qui **cite** le constat (`fichier:ligne`, ou une
    commande et ce qu'elle rend) » ;
  - la phrase d'entrée « Trois exceptions fermées » devient **quatre** ;
  - le ⛔ « Aucun rejet silencieux » passe de **deux** issues à **trois** — corrigé,
    escaladé avec sa justification, écarté sur un constat de fausseté — en **gardant
    mot pour mot** « tu ne juges pas l'importance », et en ajoutant que ni le coût de
    la correction, ni l'enjeu, ni une sévérité `mineur` posée par le relecteur
    n'autorisent un `écarté` ;
  - la table de dispositions du point 3 gagne la ligne
    `| 4 | écarté — hors critère : <justification> |`.
- **Le bloc devient commun et verrouillé.** Ces deux copies sont **déjà strictement
  identiques** — constat, à rejouer avant d'éditer :
  `diff <(sed -n '239,290p' prompts/impl-cross.md) <(sed -n '329,380p' prompts/impl-same.md)`
  (silencieux au 2026-09-12) — et **rien ne garde cette identité** : aucun marqueur, aucun
  test. Ce ticket l'ajoute, sur le modèle **déjà en place dans ces mêmes deux fichiers**
  pour `<!-- COMMUN:regimes-de-reprise -->` : une paire de marqueurs
  `<!-- COMMUN:tri-findings -->` / `<!-- /COMMUN:tri-findings -->`.
  **Bornes, et elles coïncident exactement avec la plage du constat ci-dessus** : de
  `1. **Tri.**` jusqu'à la **fin du point 3 incluse** — le paragraphe « Puis
  **ARRÊTE-TOI**, working tree propre. Toujours pas de `/send`, pas de `/deploy`, et
  **pas de seconde revue** : tu n'en spawnes aucune. » ⛔ Ne pas refermer le bloc à la
  fin de la table de dispositions : la borne serait plus étroite que la preuve, et
  couperait l'item 3 en deux. Le marqueur fermant se pose **après la fin de la liste
  numérotée**, au niveau racine, avant le titre `##` suivant — comme celui de
  `COMMUN:regimes-de-reprise`, qui n'est jamais posé au milieu d'un item.
  ⛔ Marqueurs `COMMUN:`, pas `PROJECTION:` : les deux copies sont à égalité, il n'y a
  pas de domicile canonique — c'est le motif déjà écrit dans
  `__tests__/impl-fix-wiring-coherence.test.js`.

### D4 — Schéma 6 de la fiche de cycle, et sa précondition « consommateur d'abord »

⛔ **Précondition bloquante, constatée et non supposée.**
`__tests__/sdd-telemetry-coherence.test.js` porte le test `le schéma de la fiche de
cycle reste 5`, dont le message est « le schéma de la fiche de cycle a bougé —
consommateur d'abord (SDD-23) » et dont le commentaire nomme **ce bump-ci** : « le
prochain bump légitime pour CE changement-ci est donc `6` […] Le reposer sans vérifier
que le consommateur accepte `6` referait courir le même risque (rejet en `400`, avalé en
silence par `sdd-push`, et `~/sdd-metrics/cycles/` n'est pas suivi par git) ». Le
consommateur est `~/personal-hub/app/api/sdd/ingest/route.ts`, qui portait au
2026-09-12 `const SUPPORTED_SCHEMAS = [1, 2, 3, 4, 5] as const` et rend
`badRequest('unknown schema')` pour toute autre valeur (constat :
`cd "$HOME/personal-hub" && grep -n "SUPPORTED_SCHEMAS" app/api/sdd/ingest/route.ts`).

- **La dépendance est un ticket, dans son dépôt propriétaire** : `SDD-25`, ouvert dans
  `~/personal-hub` le 2026-09-12 (`specs/sdd-25.md`), et posé en `blockedBy: SKILL-122,
  SDD-25` dans le frontmatter de ce ticket. ⚠️ `blockedBy` est une **annotation sans
  gating** ; l'Étape 4 de `/sdd-run-ticket` ne scanne pas `personal-hub` et rendra
  « introuvable », donc une demande de confirmation — c'est pourquoi le **dépôt** de
  `SDD-25` est nommé ici, et pas seulement son id. Même précédent que
  [SKILL-103](skill-103.md), qui dépendait de `SDD-23` de la même façon.
- `tools/review-log/write.mjs` : `SCHEMA_VERSION = 6`.
- `__tests__/sdd-telemetry-coherence.test.js` : le test devient `le schéma de la fiche
  de cycle reste 6`, et son commentaire **re-pose la précondition constatée** (SDD-25
  livré, `SUPPORTED_SCHEMAS` incluant `6`) au lieu de recopier celle de SDD-23 — le
  garde doit nommer la preuve de SON bump, sinon il transmet un fait périmé au suivant.
- `specs/skill-29.md` § « Schéma du fichier » : la description **normative** est amendée
  **en place** — c'est ce que son propre en-tête prescrit (« amendée par tout ticket qui
  ajoute un champ à l'enregistrement »), donc **pas** un bandeau de supersession. Quatre
  porteurs dans cette seule section, et les quatre sont dus : le **titre** de la section
  (liste des amendeurs) ; la **phrase d'énumération** des amendeurs et de leurs champs ;
  la **clausule** « Un enregistrement (`schema: 5`) : » qui introduit le bloc JSON ; et
  le bloc lui-même (`"schema": 6`, et son finding gagnant `"severity": "bloquant"`).
  Plus une **puce** décrivant `severity` : les deux valeurs, le `null` d'un rapport qui
  n'en portait pas, et le fait qu'il est **recopié** donc hors de l'invariant
  `unmeasured`.
- **Les 233 fiches existantes (constat du 2026-09-12, § Vérification) restent en schéma
  ≤ 5 et ne sont jamais réécrites** : c'est le numéro de `schema`, pas une entrée
  `unmeasured`, qui distingue « ce champ n'existe pas dans ce format » de « ce champ n'a
  pas pu être mesuré ». La règle est **déjà écrite** dans `specs/skill-29.md` pour
  `tokensAtSpawn` (SKILL-63) ; ce ticket ne fait que s'y ranger, il ne la réénonce pas
  ailleurs. ⛔ Aucune migration, aucun script de reprise.
- **`specs/skill-105.md` reçoit un bandeau d'amendement**, et c'est la convention du
  dépôt appliquée à la lettre : cette spec est `shipped`, elle reste lue (c'est celle du
  garde D2b que ce ticket réutilise), et elle affirme le contraire de ce qui est décidé
  ici — « **Aucune quatrième valeur n'est ouverte** » dans sa § Décision, et « **La
  quatrième disposition.** Écartée avec son coût mesuré, pas par omission » dans son
  § Hors-scope. Un bandeau d'une ligne `Amendée par [[SKILL-123]]` en tête de **chacune
  de ces deux puces**, sans réécrire ni supprimer leur corps : une spec livrée est un
  compte rendu daté, on ne la refait pas parler. ⛔ Ne pas toucher au reste de
  `skill-105.md`, et surtout pas au garde D2b lui-même.

### D5 — Les deux plafonds de taille franchis, re-mesurés

`commands/sdd-run-ticket.md` (`PLAFOND_SKILL`) et le dossier `prompts/`
(`PLAFOND_PROMPTS`) sont tous deux **à marge nulle** au 2026-09-12 (constat :
`cd "$HOME/.claude" && npx vitest run skill-size-ceiling`, vert, et la mesure elle-même
dans `__tests__/skill-size-ceiling-coherence.test.js`). Ce ticket écrit dans les deux :
les deux constantes sont **re-mesurées** avec l'instrument du dépôt **après** rédaction
définitive — jamais estimées par delta — et chacune reçoit son commentaire de
franchissement (ce qui est entré, et pourquoi).

⚠️ **`PLAFOND_SKILL` est disputé.** `specs/skill-122.md` § Problème déclare que **trois**
tickets de la vague (SKILL-123, SKILL-125, SKILL-126) écrivent dans
`commands/sdd-run-ticket.md`. La valeur re-mesurée peut donc être périmée par un voisin
livré entre le commit et le merge. Geste prescrit : **re-jouer
`npx vitest run skill-size-ceiling` après le rebase de `/send`, avant le push** ; si
rouge, re-mesurer et ajouter un commit. ⛔ Ne **pas** pré-additionner la croissance d'un
voisin non livré : ce serait figer une valeur allouée en premier-arrivé.

⛔ **`PLAFOND_STEPS` ne bouge pas** : `steps/` n'est pas touché. `steps/review-deep.md`
ne décrit que les **compteurs** de l'agrégation (`R` bruts, `TOTAL_UNIQUES`), jamais les
champs d'un finding — ceux-ci vivent dans `prompts/aggregator.md` (D2). `steps/escalades.md`
ne connaît que les sources de l'Étape 6.6.5, que `écarté` ne rejoint pas (D1).
⛔ **`PLAFOND_CLAUDE_MD` et `PLAFOND_RULES` ne bougent pas** non plus : ni `CLAUDE.md`
ni `rules/maturation.md` ne sont touchés — la fausseté d'un finding n'est pas un
contrôle de maturation.

### D6 — Les chemins du commit

Liste fermée, et elle **inclut le fichier de test neuf** — un fichier laissé non suivi
arrête l'Étape 6.7 sur un `git status --porcelain` non vide :

```
tools/review-log/write.mjs
commands/sdd-run-ticket.md
prompts/reviewer.md
prompts/aggregator.md
prompts/impl-same.md
prompts/impl-cross.md
specs/skill-29.md
specs/skill-105.md
specs/skill-123.md
__tests__/review-log-write-coherence.test.js
__tests__/dispositions-control-coherence.test.js
__tests__/impl-fix-wiring-coherence.test.js
__tests__/sdd-telemetry-coherence.test.js
__tests__/skill-size-ceiling-coherence.test.js
__tests__/severite-finding-coherence.test.js   ← NEUF
```

## Hors-scope

- **Le passage à 2 relecteurs, et une règle de dosage sur `claude-config`.** Ce ticket
  rend ces deux décisions instruites ; il ne les prend pas et ne pré-écrit aucun seuil.
  Toucher `review`/`deep` ici reviendrait à arbitrer sur la donnée que ce ticket vient
  tout juste de rendre mesurable. ⚠️ **Aucun porteur, aucun rappel** : rien dans le dépôt
  ne déclenchera la relecture de cette donnée — c'est le dépouillement du § Vérification 5,
  lancé à la main, qui la rouvrira. Reconduit en connaissance de cause plutôt que remplacé
  par un ticket fantôme dont personne ne connaît la date.
- **Le corpus historique n'est pas un terme de comparaison.** Les 1 253 findings déjà
  enregistrés n'ont ni `severity` ni `écarté` (et n'en auront jamais, D4) : l'arbitrage
  « 2 relecteurs vs 3 » se prendra sur les **seules** fiches post-schéma 6. Conséquence
  assumée : il faudra attendre une population suffisante, et ce ticket ne dit pas
  laquelle — le critère se posera sur la donnée, pas d'avance.
- **L'abus de la case `écarté` reste non détectable, et c'est le risque résiduel de ce
  ticket.** Le contrôle de D1 est un contrôle de **forme** : l'orchestrateur n'a pas lu
  le diff. Un correcteur qui écrit un constat formellement cité mais faux passe. C'est le
  ⛔ « Aucun rejet silencieux » qui protégeait contre ça, et ce ticket en échange la
  protection absolue contre une protection de forme. À rouvrir si le dépouillement montre
  une population d'`écarté` du **même ordre** que celle des `E1` — pas à un seuil chiffré
  d'avance, qui serait inventé.
- **La limite symétrique : ce que les relecteurs ont MANQUÉ.** Assumée et reconduite —
  les fiches disent ce qui a été trouvé, jamais ce qui est passé. Ce ticket ferme la
  seule moitié mesurable, le **faux positif**. Ne pas rouvrir la généralisation au passage.
- **La divergence de sévérité entre relecteurs n'est pas enregistrée, et la sévérité
  retenue est biaisée.** L'agrégateur recopie l'occurrence « la mieux formulée » (D2) :
  en dosage `deep`, la sévérité enregistrée est donc celle du relecteur le mieux écrit,
  critère orthogonal à la conséquence du scénario, et rien dans la fiche ne le dit.
  Reconduit **en connaissance de cause** : l'enregistrer supposerait soit un arbitrage que
  le ⛔ « Ne juge pas le fond » interdit à l'agrégateur, soit un champ par relecteur, donc
  un second bump de schéma et un second ticket dans `personal-hub`. À rouvrir si la
  population des `mineur` se révèle instable d'un relecteur à l'autre.
- **La justification d'un `écarté` ne descend pas dans la fiche.** La fiche ne porte que
  le **titre court** d'un finding (D5 de `specs/skill-29.md` : le texte intégral n'a jamais
  été durable) ; la justification vit dans le registre publié en conversation, exactement
  comme celle d'un `escaladé — E1` aujourd'hui. Aucun champ neuf pour elle.
- **Le registre ne gagne pas de compteur dérivé** (« U trouvés utiles », « taux
  d'écart »). Ces quantités se calculent depuis les dispositions enregistrées ; les
  figer dans le gabarit ajouterait une valeur à tenir à jour et une occasion de plus de
  la fausser.
- **L'affichage côté `personal-hub`.** `SDD-25` ouvre la porte au schéma 6 ; qu'il
  **déclare** ou **affiche** `severity` et `écarté` (`lib/sdd/types.ts`, la page `/sdd`)
  est un arbitrage de sa propre maturation, pas de ce ticket-ci.

## Tests

### `tools/review-log/write.mjs` — `__tests__/review-log-write-coherence.test.js`

Fichier **existant**, où vivent déjà les cas de `parseFindingSpec`, de `buildRecord` et
de `SCHEMA_VERSION`. ⚠️ **Tous les littéraux `--finding` du fichier passent à 6 champs** —
c'est une réécriture mécanique, pas un cas de test. Cas ajoutés ou amendés :

- `DISPOSITIONS` vaut exactement `['corrigé', 'E1', 'E2', 'E3', 'écarté']` — **égalité**,
  jamais une présence : un test de présence reste vert quand une sixième valeur s'ajoute.
- `SEVERITES` vaut exactement `['bloquant', 'mineur']` — même forme d'égalité.
- **`DISPOSITIONS` et `SEVERITES` sont disjoints** — ⛔ c'est la ligne de fracture de la
  § Décision, tenue par un test et pas seulement par de la prose : sans lui, une valeur
  pourrait un jour être légale aux deux positions de `--finding`.
- `parseFindingSpec` : un spec à **6** champs bien formé rend
  `{ i, title, reviewers, disposition, severity, ref }` ; la sévérité est lue à la
  **4ᵉ** position, la `ref` à la 5ᵉ, le titre en dernier.
- `parseFindingSpec` : un titre **contenant une barre verticale** n'est toujours pas
  décalé (non-régression du motif « titre en dernier », avec le champ de plus).
- `parseFindingSpec` : disposition `écarté` **acceptée** ; disposition hors énuméré
  toujours refusée, message citant les **cinq** valeurs.
- `parseFindingSpec` : sévérité **vide** → `severity: null`, succès ; sévérité non vide
  hors énuméré → **échec**, message citant les deux valeurs ; ⛔ mutation-témoin :
  coercer une sévérité vide en `mineur` → rouge.
- `parseFindingSpec` : `ref` **non vide** sur une disposition autre que `corrigé`/`E2`
  → **échec**. ⚠️ Mutation-témoin, et c'est le cas qui compte : le spec à l'ancienne
  grammaire `3|B|E1||le pipe | casse le découpage | deux fois` (déjà présent dans ce
  fichier) rendrait, sans cette règle, `severity: ''` → `null` et un titre **tronqué**,
  en succès silencieux. Retirer la règle → ce cas repasse au vert en produisant une
  donnée fausse.
- `parseFindingSpec` : un spec à **5** champs **sans** barre dans le titre échoue,
  message annonçant 6 champs — la grammaire n'est pas rétro-tolérante.
- `SCHEMA_VERSION` vaut **6**, et un record produit porte `schema: 6` (les deux
  assertions existantes, qui épinglent `5`, sont **amendées**, pas doublées).
- `buildRecord` : un finding porte `severity` dans l'enregistrement ; un finding à
  `severity: null` **ne produit aucune entrée `unmeasured`** et
  `assertUnmeasuredInvariant` reste vert — ⛔ mutation-témoin : ajouter `severity` au
  balayage de `nullPaths` → rouge, ce qui est la preuve que la clause de D2 est tenue par
  un test et pas seulement par de la prose.
- `buildRecord` : un finding disposé `écarté` est enregistré tel quel, et **n'entraîne ni
  `refVerified` ni `shaReachableFromBranch`** — ces deux mesures restent bornées à
  `corrigé` (non-régression de SKILL-46 / SKILL-56).
- **`specs/skill-29.md` § Schéma nomme `severity` et porte `schema: 6`** — deux
  assertions, sur le modèle **déjà présent dans ce fichier** pour `refVerified` et
  `shaReachableFromBranch` (groupe « SKILL-56 — `specs/skill-29.md` § Schéma nomme … »).
  ⚠️ Sans elles, rien ne rougit si la section normative reste muette sur `severity`, ni
  si son exemple garde `"schema": 5` pendant que la constante vaut 6.

### La quatrième disposition côté prose — `__tests__/dispositions-control-coherence.test.js`

Fichier **existant**, dont le sujet est exactement le contrôle des dispositions à
l'Étape 6.6. Cas ajoutés :

- ⚠️ Le test d'égalité SKILL-105 · D2b n'est **pas** modifié — il importe la constante —
  mais il **exige** que la prose du § 6.8 suive. Ce n'est donc **pas** une non-régression
  à constater : c'est l'oracle de l'édition prescrite en D1. Le dire ici évite d'envoyer
  l'implémenteur chercher une régression là où il manque une édition.
- la puce des dispositions nomme la cellule `écarté — hors critère` ;
- la puce dit que la justification d'un `écarté` **cite** un constat, et ce qu'il faut
  faire quand elle ne le fait pas ;
- la puce **Contrôle** nomme ses **deux** motifs de rejeu — disposition manquante, et
  disposition présente mais informe — et rien de plus ; ⚠️ mutation-témoin : retirer le
  « et pour ça seulement » → rouge, la clause deviendrait une boucle de polissage ;
- la puce **maintient** la clause de non-confusion : le geste de portée conventionnelle
  se dispose `escaladé — E1`, pas `écarté` — ⚠️ mutation-témoin : rabattre ce cas sur
  `écarté` → rouge ;
- les **trois** assertions SKILL-105 déjà présentes sur cette puce (portée
  conventionnelle, « Pas `corrigé` » + motif, déclenchement de 6.6.5 voulu) restent
  vertes sans retouche — non-régression à constater ;
- le ⛔ de déclenchement de l'Étape 6.6.5 **ne mentionne pas** `écarté` — ⚠️
  mutation-témoin : y ajouter la disposition → rouge ;
- le § Règles strictes **n'énumère plus** `E1/E2/E3` et ne dit plus « personne ne juge la
  gravité » ; le bloc `APPEL:impl-fix` n'ordonne plus « trie (E1/E2/E3) » — ⚠️
  mutations-témoins : remettre l'une ou l'autre → rouge, c'est la divergence à trois
  cases contre un mode d'emploi à quatre ;
- le mot « écarté » ne désigne plus le rejet silencieux dans `commands/sdd-run-ticket.md` —
  ⚠️ mutation-témoin : restaurer « n'en écartes aucun » → rouge.

### Le champ de sévérité — `__tests__/severite-finding-coherence.test.js` (fichier NEUF)

Nommé d'après son **sujet**, jamais d'après ce ticket : il survivra au prochain ticket sur
la sévérité. ⛔ Ne pas le verser dans
`__tests__/skill-size-ceiling-coherence.test.js`, réservé aux plafonds de taille.

- `prompts/reviewer.md` § Format de sortie IMPOSÉ porte la ligne `**Sévérité**` dans le
  gabarit du finding, et les deux valeurs `bloquant` et `mineur` ;
- il porte la définition **ancrée sur la conséquence** et le ⛔ disant que la sévérité
  n'autorise rien au correcteur — ⚠️ mutation-témoin : retirer ce ⛔ → rouge ;
- `prompts/aggregator.md` porte `Sévérité` aux **quatre** endroits énumérant les champs —
  une assertion par endroit, ⚠️ mutation-témoin : n'en retoucher que trois sur quatre →
  rouge sur le quatrième. ⛔ Les quatre assertions sont **indépendantes** : c'est un
  garde de présence, pas d'identité — rien n'attache aujourd'hui la liste de champs de
  `aggregator.md` au gabarit de `reviewer.md`, et ce ticket ne l'ouvre pas
  (§ Hors-scope n'en parle pas parce que la question est **posée ici** : le prochain
  champ ajouté retombera dans le même trou) ;
- `prompts/aggregator.md` dit que la sévérité est **recopiée verbatim**, et son ⛔
  « Ne juge pas le fond des findings » est **intact** ;
- le mot « écarté » ne désigne plus le rejet silencieux dans `prompts/aggregator.md` ;
- `commands/sdd-run-ticket.md` § Étape 6.6 : le gabarit du registre porte la colonne
  `Sévérité` **en dernière position**, assertion sur la **ligne d'en-tête entière** —
  ⛔ pas sur la présence du mot : c'est l'**ordre** qui casse silencieusement, puisque
  l'orchestrateur lit ce gabarit positionnellement pour composer son `--finding` ;
- `commands/sdd-run-ticket.md` § Étape 6.8 : la grammaire de `--finding` est exactement
  `<i>|<relecteurs>|<disposition>|<severite>|<ref>|<titre court>` — assertion sur la
  **chaîne entière**, même motif que ci-dessus ;
- l'**exemple littéral** du § Étape 6.8 compte exactement **6** champs — ⚠️
  mutation-témoin : laisser l'exemple à 5 champs pendant que la grammaire en annonce 6
  → rouge. L'orchestrateur recopie plus volontiers l'exemple que la grammaire ;
- le § Étape 6.8 dit qu'une sévérité **absente** laisse le champ **vide** (et la cellule
  du registre à `—`) — ⚠️ mutation-témoin : retirer cette phrase → rouge, l'orchestrateur
  n'aurait plus que le choix d'inventer ou de s'arrêter ;
- l'énuméré littéral de `severite` du § Étape 6.8 est **exactement** `SEVERITES`, importé
  de `tools/review-log/write.mjs` — même forme d'égalité que le garde D2b existant pour
  `disposition`, et même motif : une divergence ici, c'est un cycle qui écrit une
  sévérité que l'écrivain refusera.

### Le bloc de tri commun aux deux modes d'emploi — `__tests__/impl-fix-wiring-coherence.test.js`

Fichier **existant**, qui porte déjà le jumeau de ce test pour
`<!-- COMMUN:regimes-de-reprise -->` ; le dispositif (helper `extractBetween`, comptage
des marqueurs, égalité symétrique) s'y réutilise sans être réécrit.

- chacun des deux fichiers porte les **deux** marqueurs `COMMUN:tri-findings`, **une fois
  chacun**, seuls sur leur ligne — ⚠️ mutation : retirer un marqueur d'un seul fichier →
  rouge. ⛔ Ce cas est ce qui rend la commande 4 du § Vérification non vacue : sans lui,
  deux fichiers **sans** marqueurs passeraient pour identiques ;
- le bloc délimité est **mot pour mot** le même dans les deux — ⚠️ mutation-témoin :
  ajouter la quatrième ligne de tri dans `impl-same.md` **seulement** → rouge, et vert
  partout ailleurs. C'est exactement la divergence silencieuse que ce test existe pour
  attraper ;
- le bloc **se termine** par le paragraphe du point 3 (« pas de seconde revue : tu n'en
  spawnes aucune ») — ⚠️ mutation-témoin : remonter le marqueur fermant au-dessus de ce
  paragraphe → rouge. La borne est ce qui rend la couverture complète ;
- le bloc contient la ligne `écarté`, la mention de **quatre** exceptions, et le ⛔ à
  **trois** issues gardant « tu ne juges pas l'importance » — ⚠️ mutation-témoin :
  retirer cette dernière locution → rouge.

### Le schéma et sa précondition — `__tests__/sdd-telemetry-coherence.test.js`

Fichier **existant**, et c'est lui qui **rougira le premier** : son test `le schéma de la
fiche de cycle reste 5` importe `SCHEMA_VERSION`. Il devient `reste 6`, et son
commentaire re-pose la précondition **constatée pour ce bump-ci** (SDD-25 livré,
`SUPPORTED_SCHEMAS` incluant `6`). ⚠️ Ce fichier n'apparaît dans **aucun** filtre du
§ Vérification 3 par hasard : la commande 0 l'y ajoute explicitement.

### Les plafonds — `__tests__/skill-size-ceiling-coherence.test.js`

`PLAFOND_SKILL` et `PLAFOND_PROMPTS` sont re-mesurés, chacun avec son commentaire de
franchissement. `PLAFOND_STEPS`, `PLAFOND_CLAUDE_MD` et `PLAFOND_RULES` ne bougent pas —
les dossiers correspondants ne sont pas touchés (D5).

## Vérification

⚠️ **Ces commandes sont en syntaxe POSIX** (`$HOME`, `&&`, substitution de processus
`<(…)`) : elles se lancent avec l'outil **Bash**, pas dans PowerShell, où `&&` est une
erreur de parseur et `<(…)` n'existe pas. Sauf mention contraire, le répertoire courant
est le **worktree du ticket** ; les deux commandes qui visent un autre dépôt le disent.

0. **La précondition, avant tout le reste** — le bump du schéma ne se pose pas tant que
   cette sortie ne contient pas `6` :

   ```bash
   cd "$HOME/personal-hub" && git log --oneline -1 && grep -n "SUPPORTED_SCHEMAS" app/api/sdd/ingest/route.ts
   ```

   État au 2026-09-12 : `const SUPPORTED_SCHEMAS = [1, 2, 3, 4, 5] as const` — **non
   remplie**. `SDD-25` la porte.

1. **Suite complète** — c'est l'instrument du dépôt, et le seul verdict qui compte :

   ```bash
   npm test
   ```

   État **avant** ce ticket, constaté le 2026-09-12 dans le checkout live : **39
   fichiers, 1886 tests, verts**. Ce compte **bougera** avec ce ticket (un fichier de
   test neuf, des cas ajoutés) : il est donné comme point de départ, pas comme cible.

   ⚠️ `node_modules` : ce dépôt en relève (`CLAUDE.md` global, § Environnement de test),
   et un worktree de `claude-config` vit **hors** de son arborescence. **Constater
   d'abord**, `npm install` ensuite si besoin :

   ```bash
   node -e "console.log(require.resolve('vitest/package.json'))"
   ```

2. **Les deux plafonds, re-mesurés APRÈS rédaction définitive** — jamais estimés par
   delta — puis **re-joués après le rebase de `/send`, avant le push** (D5) :

   ```bash
   npx vitest run skill-size-ceiling
   ```

3. **Les cinq fichiers de test directement visés.** ⛔ `vitest` **ignore en silence** un
   motif sans correspondance : la commande reste verte si le fichier neuf n'a jamais été
   créé. Constater d'abord son existence, puis lancer :

   ```bash
   ls __tests__/severite-finding-coherence.test.js && npx vitest run review-log-write dispositions-control severite-finding impl-fix-wiring sdd-telemetry
   ```

4. **L'identité des deux copies du bloc de tri.** ⛔ Le `diff` seul est **vacu** : il est
   silencieux aussi bien quand les blocs sont identiques que quand **aucun** des deux
   fichiers ne porte les marqueurs (`sed` ne rend rien des deux côtés). Compter les
   marqueurs d'abord — la sortie attendue est `2` puis `2`, puis un `diff` silencieux :

   ```bash
   grep -c "COMMUN:tri-findings" prompts/impl-same.md prompts/impl-cross.md && diff <(sed -n '/<!-- COMMUN:tri-findings -->/,/<!-- \/COMMUN:tri-findings -->/p' prompts/impl-same.md) <(sed -n '/<!-- COMMUN:tri-findings -->/,/<!-- \/COMMUN:tri-findings -->/p' prompts/impl-cross.md)
   ```

5. **Le dépouillement qui rend le compteur falsifiable** — c'est lui que ce ticket
   existe pour permettre. Il ne s'exécute **pas** contre `~/sdd-metrics` en écriture
   (⛔ aucun `git` mutant, aucun commit dans ce dépôt) ; il ne fait que lire :

   ```bash
   cd "$HOME/sdd-metrics" && node -e "const fs=require('fs'),p=require('path');let n=0,f=0;const d={},s={};for(const m of fs.readdirSync('cycles'))for(const x of fs.readdirSync(p.join('cycles',m))){n++;const r=JSON.parse(fs.readFileSync(p.join('cycles',m,x),'utf8'));for(const g of (r.findings||[])){f++;d[g.disposition]=(d[g.disposition]||0)+1;const k=g.severity===undefined?'(absent)':String(g.severity);s[k]=(s[k]||0)+1;}}console.log(n,'fiches',f,'findings',d,s)"
   ```

   **État observé à la maturation, étiqueté comme tel** (2026-09-12) : `233 fiches`,
   `1253 findings`, `{ corrigé: 1129, E1: 109, E2: 15 }`, sévérité `(absent)` partout.
   ⛔ Ce n'est pas un attendu du ticket : le dénominateur **bouge à chaque cycle** —
   le § Problème en cite 226/1205, mesurés quelques jours plus tôt. L'attendu est de
   **forme** : après ce ticket, une fiche neuve porte une clé `severity` par finding,
   et `écarté` est une valeur que le dépouillement **peut** rendre. Ni l'une ni l'autre
   n'a de seuil à atteindre dans ce ticket.

6. ⚠️ **Le cycle qui livre ce ticket enregistre sa PROPRE fiche avec la NOUVELLE
   grammaire.** L'Étape 6.8 s'exécute **après** l'Étape 6.7 (`/send`) : à ce moment, le
   `write.mjs` que l'orchestrateur résout depuis `$HOME/.claude` est déjà celui à 6
   champs, alors que la grammaire qu'il a lue en début de session en annonçait 5. Un
   `--finding` composé à l'ancienne sortira en échec (« 6 champs attendus ») et ce cycle
   n'écrira pas sa fiche. L'orchestrateur de CE cycle compose donc ses `--finding` avec
   la grammaire **de ce ticket**.

7. **L'écrivain ne se lance pas à la main contre le dépôt de données** pour vérifier :
   il écrit un fichier réel dans `~/sdd-metrics`, que personne n'a demandé. Son
   comportement est couvert par ses tests, qui **injectent** le home (`deps`) — c'est
   leur dispositif existant, pas un contournement.

## Matière pour la maturation (non arbitrée)

**Deux ajouts distincts, à ne pas confondre.**

1. Une **4ᵉ disposition** — forme pressentie `écarté — hors critère : <justification>`,
   jamais silencieuse, toujours motivée. Elle s'oppose frontalement au ⛔ « Aucun rejet
   silencieux » cité ci-dessus : ce ⛔ **doit être réécrit**, pas contourné. Le risque
   à énoncer est celui que ce ⛔ protégeait — un correcteur qui écarte par confort.
2. Un champ de **sévérité** posé par le **relecteur**, dans son format de sortie
   (`prompts/reviewer.md`, § Format de sortie IMPOSÉ). Distinct de la disposition, qui
   est posée par le correcteur. Ne pas les fusionner.

**Les porteurs, tous à ouvrir — la liste est à vérifier, pas à recopier de confiance.**

- `prompts/reviewer.md` — format de sortie, et la ligne `TOTAL:` dont dépend la
  recevabilité constatée à l'Étape 6.4 ;
- `prompts/impl-same.md` **et** `prompts/impl-cross.md` — la table de tri E1/E2/E3 et
  le ⛔ « Aucun rejet silencieux » sont dans les deux. Un seul modifié = deux régimes
  divergents selon le mode ;
- `commands/sdd-run-ticket.md` § Étape 6.6 — le gabarit du registre, la ligne
  `Contrôle : U uniques = U disposés`, et la phrase « Chaque ligne a exactement une
  disposition » avec sa liste fermée ;
- `steps/review-deep.md` et `prompts/aggregator.md` — l'agrégateur fusionne des
  findings : que devient une sévérité quand deux relecteurs la posent différemment ?
- `tools/review-log/write.mjs` — le schéma passe en **6** ; `specs/skill-29.md`
  § « Schéma du fichier » est la **seule** description qui fait foi (le README de
  `sdd-metrics` a été vidé de sa copie exprès, SKILL-56) ;
- les 226 fiches existantes restent en schéma ≤ 5 : l'invariant « une absence de
  mesure reste une absence, jamais un zéro » vaut ici aussi — un cycle antérieur n'a
  pas « zéro écarté », il n'a **pas le champ**.

**L'équation du registre est en jeu.** `U uniques = U disposés` doit continuer à
boucler avec la 4ᵉ case. Vérifier comment un `écarté` compte : il est disposé, donc
il compte — mais il ne doit pas gonfler le compteur de valeur de la gate.

**Ce que ce ticket rend possible, et qui reste hors-lot.** Une fois quelques semaines
de données accumulées, deux décisions deviennent instruites : passer à 2 relecteurs
(B+C couvrent 88 % des 931 uniques, A+B 79 %, A+C 83 % ; un relecteur seul, 53 à 64 %)
et poser une règle de dosage sur `claude-config`. Ni l'une ni l'autre n'est dans ce
ticket.

**Contrainte de séquence.** À la fin de ce ticket, la gate doit tourner sur les deux
dosages sans qu'aucun mode d'emploi ne se contredise. C'est le ticket de la vague qui
touche le plus de fichiers lus à chaud — une édition prend effet au **prochain**
lancement, jamais sur un agent en vol.

## Challenge

Dosage **cas 2** (`/mature` § Étape 5.5) : deux challengers vierges, lentilles **archi**
et **sceptique**, spawnés le 2026-09-12 sur le seul fichier de spec, sans rien de la
conversation de maturation. Signaux ayant déclenché le cas 2 : changement de schéma de la
fiche de cycle, et portée transverse (six porteurs de prose, un outil, cinq fichiers de
test, deux plafonds à marge nulle).

⚠️ Les deux ont **convergé** sur le bloquant cross-repo. La convergence n'est pas la
preuve : elle a été **re-constatée** ici — `__tests__/sdd-telemetry-coherence.test.js`
ouvert, `~/personal-hub/app/api/sdd/ingest/route.ts:32` ouvert — avant d'être retenue.

### Objections retenues → révision de la spec

| # | Section visée | Objection | Issue |
|---|---|---|---|
| 1 | § Portée D4 | Le bump `SCHEMA_VERSION = 6` est prescrit sans sa précondition « consommateur d'abord », que le dépôt a pourtant écrite avec un numéro de ticket : `SUPPORTED_SCHEMAS = [1..5]` côté `personal-hub`, `400` avalé par `sdd-push`, `cycles/` non suivi par git → donnée perdue à la source | **Révisé — c'est le trou majeur.** D4 réécrit autour de la précondition ; `SDD-25` ouvert dans `~/personal-hub` le 2026-09-12 ; `blockedBy: SKILL-122, SDD-25` posé. Le **dépôt** de la dépendance est nommé, `blockedBy` étant sans gating et l'Étape 4 ne scannant pas `personal-hub` |
| 2 | § Tests | `__tests__/sdd-telemetry-coherence.test.js` (`le schéma … reste 5`) rougira et n'est cité nulle part ; son commentaire est écrit **pour ce ticket-ci** | **Révisé** : § Tests lui donne sa sous-section, et le § Vérification 3 l'ajoute à ses filtres. Son commentaire re-pose la précondition **de ce bump**, au lieu de recopier celle de SDD-23 |
| 3 | § Portée D1 | L'énuméré littéral du § Étape 6.8 n'est prescrit à l'édition nulle part, alors que le test D2b le compare à `DISPOSITIONS` par `toEqual` | **Révisé** : c'est désormais un item de § Portée explicite, et le § Tests dit que ce test est l'**oracle de l'édition**, pas une non-régression qui suivrait |
| 4 | § Portée D2 | `prompts/aggregator.md` a **quatre** énumérations de champs, pas trois : l'Étape 1 (l. 39-41), celle qui décrit l'**entrée** | **Révisé** : quatre partout (§ Portée et § Tests), avec le motif de l'oubli — c'est la seule qui décrit ce qu'il lit, pas ce qu'il rend |
| 5 | § Portée | `commands/sdd-run-ticket.md` § Règles strictes redit la règle réécrite (« Personne ne juge la gravité — on classe (E1/E2/E3) ») et n'est dans aucun D | **Révisé** : item de D1. L'énumération des cases y est **retirée** plutôt que rallongée — une troisième copie divergerait |
| 6 | § Portée | Le bloc `APPEL:impl-fix` ordonne « trie (E1/E2/E3) » : consigne d'appel à trois cases, mode d'emploi à quatre | **Révisé** : item de D1, parenthésage retiré |
| 7 | § Portée D1 | Le « geste déjà écrit » est borné par son propre texte au cas « restés **sans disposition** » — un `écarté` informe *a* une disposition | **Révisé** : la clause est **élargie à un second motif nommé** (disposition présente mais informe), et à lui seul ; l'interdit « un seul tour » sur les relecteurs est redit intact. Un cas de test l'ancre |
| 8 | § Portée D1/D2 | Le mot « écarté » désigne déjà, dans deux fichiers touchés, l'acte exactement **interdit** (`aggregator.md:115`, `sdd-run-ticket.md:1010`) | **Révisé** : le verbe devient **retirer** aux deux endroits, sens inchangé. Deux cas de test l'ancrent |
| 9 | § Portée D3 | Les bornes du bloc `COMMUN:` sont plus étroites que la plage du constat d'identité, et le marqueur fermant tomberait **au milieu de l'item 3** | **Révisé** : bornes recalées sur la plage prouvée (jusqu'à « pas de seconde revue »), marqueur fermant **après** la fin de la liste, au niveau racine. Un cas de test ancre la borne |
| 10 | § Portée D2 | L'ordre des champs diverge entre le registre (Sévérité entre Relecteur et Disposition) et `--finding`, sans motif | **Révisé** : colonne placée **après Disposition**, l'ordre du registre épousant celui de `--finding` pour les champs communs, **et le motif est écrit** |
| 11 | § Portée D2 | Aucune conduite d'**orchestrateur** pour une sévérité absente : la coercition refusée chez l'écrivain est déplacée, pas fermée | **Révisé** : champ laissé vide, cellule à `—`, ⛔ jamais `mineur` par défaut. Écrit au § 6.8, ancré par un cas de test |
| 12 | § Portée D2 | Les deux commentaires normatifs de `write.mjs` (l. 112 et 129) énoncent l'ancienne grammaire et ne sont pas prescrits | **Révisé** : item de D2 |
| 13 | § Portée D4 | L'amendement en place de `specs/skill-29.md` oublie la phrase d'énumération des amendeurs et la clausule « Un enregistrement (`schema: 5`) : » qui introduit le bloc JSON | **Révisé** : les **quatre** porteurs de la section sont nommés |
| 14 | Cohérence | `specs/skill-105.md` (`shipped`, toujours lue) affirme « Aucune quatrième valeur n'est ouverte » et « La quatrième disposition. Écartée » — sans bandeau | **Révisé** : bandeau `Amendée par [[SKILL-123]]` en tête des **deux** puces concernées, sans réécrire leur corps. ⛔ Le garde D2b lui-même n'est pas touché |
| 15 | § Portée D5 | Trois tickets de la vague écrivent dans `sdd-run-ticket.md` (`specs/skill-122.md`) : la valeur re-mesurée peut être périmée entre le commit et le merge | **Révisé** : re-jouer le test de plafond **après le rebase de `/send`**, et ⛔ ne pas pré-additionner la croissance d'un voisin non livré — ce serait figer une valeur allouée en premier-arrivé |
| 16 | § Portée D5 | Le fichier de test neuf est nommé au § Tests et jamais au § Portée : un commit `--only` littéral le laisse non suivi, et l'Étape 6.7 s'arrête | **Révisé** : **D6** ajouté, liste fermée des chemins du commit, fichier neuf inclus |
| 17 | § Portée / § Vérification | La spec ne dit pas dans quel arbre le travail a lieu ; l'⚠️ « checkout vivant » et le § Vérification 1 se contredisent | **Révisé** : **D0** ajouté — le travail a lieu dans le worktree du ticket, et ce ticket n'écrit pas dans `personal-hub` |
| 18 | § Tests | Le cas « un spec à 5 champs échoue » n'est **pas universel** : `3\|B\|E1\|\|titre avec \| dedans` rend 6 parties, sévérité vide (légitime) et titre **tronqué**, en succès silencieux | **Révisé** : une règle ferme le trou — **`ref` non vide interdite hors `corrigé`/`E2`**, ce que le § 6.8 écrivait déjà (« vide sinon ») sans que l'écrivain le vérifie. Constat que rien d'existant ne casse : les `ref` des cas `E1` du fichier de test sont toutes vides |
| 19 | § Tests | Aucun cas n'ancre D4 dans `specs/skill-29.md`, alors que le précédent existe dans le fichier même (groupe SKILL-56) | **Révisé** : deux assertions ajoutées (`severity` nommé, `schema: 6`) |
| 20 | § Tests | Rien ne verrouille la non-confusion **côté écrivain** : `DISPOSITIONS` et `SEVERITES` pourraient un jour se recouvrir | **Révisé** : cas de disjonction ajouté |
| 21 | § Tests | L'**exemple littéral** du § 6.8 peut rester à 5 champs pendant que la grammaire en annonce 6 ; c'est l'exemple qu'on recopie | **Révisé** : cas de test sur le compte de champs de l'exemple |
| 22 | § Tests | La colonne Sévérité du registre n'est testée qu'en présence, alors que la spec en fixe la position et argumente l'inverse trois lignes plus bas | **Révisé** : assertion sur la ligne d'en-tête **entière** |
| 23 | § Vérification 4 | Le `diff` est **vacu** : silencieux aussi quand aucun des deux fichiers ne porte les marqueurs | **Révisé** : `grep -c` des marqueurs **avant** le diff, sortie attendue écrite ; et un cas de test compte les marqueurs |
| 24 | § Vérification 3 | « Les **trois** tests » suivi de **quatre** motifs, et `vitest` **ignore en silence** un motif sans correspondance : la commande reste verte si le fichier neuf n'existe pas | **Révisé** : cinq fichiers, `ls` du fichier neuf en préalable dans la même commande |
| 25 | § Vérification | Aucune commande ne constate l'état du **consommateur** | **Révisé** : commande **0**, bloquante, avec l'état constaté au 2026-09-12 |
| 26 | § Vérification | Rien ne couvre le cycle qui livre ce ticket : son Étape 6.8 tourne après `/send`, donc avec le `write.mjs` à 6 champs, tandis que l'orchestrateur a lu la grammaire à 5 | **Révisé** : point **6** ajouté. Le choix « pas de rétro-tolérance » en fait un arrêt dur, pas une dégradation — donc il doit être écrit |
| 27 | § Vérification | Toutes les commandes sont POSIX alors que le shell primaire déclaré est PowerShell | **Révisé** : préambule du § Vérification |
| 28 | § Vérification | « Toutes les commandes se lancent depuis `$HOME/.claude` » est démenti dès la 5ᵉ (`cd "$HOME/sdd-metrics"`) | **Révisé** : le préambule dit « le worktree du ticket, sauf les deux commandes qui visent un autre dépôt et le disent » |
| 29 | § Hors-scope | La nouvelle quantité non falsifiable — un `écarté` **faussement motivé** — n'est pas reconduite, alors que sa jumelle l'est | **Révisé** : puce ajoutée, nommée comme **le risque résiduel du ticket**, avec son critère de réouverture — une population d'`écarté` du même **ordre** que celle des `E1`. ⛔ Pas de seuil chiffré d'avance : il serait inventé |
| 30 | § Hors-scope | Le critère de sélection de l'agrégateur (« la mieux formulée ») biaise la sévérité enregistrée, et rien ne le dit | **Révisé** : le biais est nommé dans D2 **et** au § Hors-scope |
| 31 | § Hors-scope | Le corpus historique restant sans `severity` ni `écarté` ne peut pas servir de terme de comparaison au « 2 relecteurs vs 3 » | **Révisé** : puce ajoutée — l'arbitrage se prendra sur les seules fiches post-schéma 6 |
| 32 | § Hors-scope | Le report « instruit dans quelques semaines » n'a ni critère, ni date, ni porteur | **Révisé en partie** : la puce dit désormais **explicitement** qu'il n'y a aucun porteur et que c'est le dépouillement lancé à la main qui rouvrira. Un ticket de rappel sans date n'aurait été qu'un fantôme |

### Objections défendues → aucune révision

- **« Les quatre assertions sur `aggregator.md` sont indépendantes ; le jour où un 5ᵉ champ
  arrive, elles restent vertes et le champ se reperd — le ticket reproduit la structure
  qu'il diagnostique. »** L'objection est **juste sur le fond** : il n'existe aujourd'hui
  aucun test attachant la liste de champs de `aggregator.md` au gabarit de `reviewer.md`
  (vérifié : rien dans `__tests__/` n'ancre `Où` / `Ce qui casse` / `Scénario` / `Axe`).
  Elle est pourtant **défendue ici** : fermer cette classe suppose de choisir un domicile
  canonique du gabarit de finding et d'en faire une projection vérifiée — le dispositif
  `PROJECTION:` — sur un texte qui n'a jamais eu de domicile. C'est un ticket, pas une
  puce de celui-ci, et l'ouvrir au passage élargirait la portée de trois fichiers. La
  question est **écrite** dans le § Tests pour que le prochain ne la redécouvre pas.
- **« Prendre le maximum des sévérités divergentes serait mécanique, pas un jugement. »**
  Défendu : le ⛔ de `aggregator.md` est écrit sans exception, et l'exception qu'on y
  ouvrirait — « sauf pour la sévérité » — est exactement le genre de dérogation qui se
  généralise sans qu'on la relise. Le coût est nommé au § Hors-scope, avec sa condition
  de réouverture.
- **« `écarté` devrait s'appeler `E4` pour rester dans la série. »** Défendu : la série
  `E` désigne des **escalades**, qui remontent à l'utilisateur et déclenchent l'Étape
  6.6.5. `écarté` ne remonte rien et ne déclenche rien ; lui donner un numéro de la série
  le ferait lire comme une escalade, et la première chose qu'un lecteur ferait serait de
  chercher pourquoi 6.6.5 ne s'exécute pas.
