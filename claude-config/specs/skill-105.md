---
id: SKILL-105
title: Etape 6.6 : la troisieme source d escalade (constat) et la cellule du geste conventionnel
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-04
---

# SKILL-105 — Le constat de l'orchestrateur, et la cellule du geste conventionnel

## Problème

**Deux défauts d'une seule machine** : les **sources** et les **dispositions** de
l'Étape 6.6 de `commands/sdd-run-ticket.md`.

### (1) La troisième source d'escalade est pratiquée sans être écrite

L'Étape 6.6.5 n'admet que **deux** sources : une disposition `escaladé — E1`/`E3`
du registre (SKILL-31) et une déclaration de première passe de l'implémenteur
(SKILL-90). Il en existe une **troisième**, exercée trois fois. Constat à rejouer —
⚠️ **borné au titre `###` de l'entrée**, jamais à la locution nue : celle-ci vit
aussi dans les renvois d'autres specs, **et dans celle-ci**, donc un `grep` large
compterait ses propres références :

```bash
cd "$HOME/.claude" && grep -ln "^### E1 (constat d'Étape 6.6)" specs/*.md
```

→ exactement trois fichiers : `specs/skill-102.md`, `specs/skill-107.md`,
`specs/skill-86.md`. Les trois entrées portent la **même phrase d'excuse**, à un mot
près : « `/sdd-run-ticket` § Étape 6.6.5 n'énumère pas cette source ; l'escalade est
écrite quand même, parce que sans elle l'information se perdrait avec la session —
et le manque est signalé comme tel. » Trois orchestrateurs ont donc écrit **hors du
contrat**, par analogie, chacun signalant le trou. `specs/skill-102.md`
§ Escalades (D10) le qualifie en propre : « ce manque ne relève pas de la méthode de
maturation mais du skill d'exécution : il vaut son propre ticket, à ouvrir
séparément. » C'est ce ticket-ci, ouvert le 2026-09-03 par l'**objection 9** du
challenge de [SKILL-101](skill-101.md), qui constatait que le manque était renvoyé à
un ticket inexistant.

Le silence coûte **dans les deux sens**, et c'est ce qui rend le ticket nécessaire
plutôt que cosmétique :

- **rien n'autorise** le geste — un orchestrateur qui s'en tient au contrat perd le
  constat avec la session, précisément le défaut que l'Étape 6.6.5 existe pour
  fermer (« écrites, pas seulement publiées ») ;
- **rien ne le borne** — aucune condition d'admissibilité n'est écrite nulle part,
  et une source d'escalade sans garde-fou transforme l'Étape 6.6 en **quatrième
  relecture**, faite par celui qui n'a justement pas relu le diff.

### (2) Un finding levé sur un geste de portée conventionnelle n'a aucune cellule

C'est `SKILL-104 · E1 (finding 1)`, close le 2026-09-04 par ce ticket. La règle de
portée conventionnelle, projetée en tête de `## Si tu es repris avec des findings`
des deux modes d'emploi de l'implémenteur, écrit qu'un tel geste « ne s'escalade
pas ». La section qui l'accueille impose l'inverse pour **tout** finding :
`commands/sdd-run-ticket.md` § Étape 6.6 (« Chaque ligne a exactement une
disposition, jamais vide ») et § Étape 6.8 (« `disposition` est un énuméré fermé
(`corrigé` · `E1` · `E2` · `E3`) »). Constats à rejouer :

```bash
cd "$HOME/.claude" && grep -n "s'escalade pas" rules/maturation.md prompts/*.md
cd "$HOME/.claude" && grep -n "DISPOSITIONS" tools/review-log/write.mjs
```

→ la phrase vit dans le canonique **et ses trois projections** ; et l'énuméré n'est
pas que de la prose : `tools/review-log/write.mjs` le porte en constante et
**rejette** à l'exécution toute valeur hors de la liste.

Les deux défauts sont réunis ici parce qu'ils sont **la même machine** — ce qui peut
entrer dans le registre de l'Étape 6.6, et sous quelle étiquette en sortir — et
parce que le second était bloqué sur le premier : l'arbitrage de `SKILL-104 · E1`
écartait toute écriture au motif que « ça s'écrit dans `commands/`, dont D3 gèle le
plafond ». Ce ticket écrit précisément là et re-mesure `PLAFOND_SKILL`.

## Décision

Arbitrages rendus le 2026-09-04, en refermant quatre escalades E1 dont les entrées
portent le détail :

1. **La troisième source est écrite, et bornée par trois conditions cumulatives**
   (D1). Ce n'est pas seulement une autorisation : sans les conditions, le remède
   est pire que le mal.

2. ⚠️ **Amendée par [[SKILL-123]]** — « Aucune quatrième valeur n'est ouverte »
   a cessé d'être vrai : `écarté` est désormais la quatrième disposition, pour
   un finding **faux**. Ce qui reste entier, et que SKILL-123 reconduit
   explicitement, c'est l'arbitrage de cette puce : un finding levé sur un geste
   de **portée conventionnelle** se dispose toujours `escaladé — E1`, jamais
   `écarté` — il n'est pas faux, il est hors critère *de portée*. Le détail vit
   chez l'amendeur, [`specs/skill-123.md`](skill-123.md) § Portée, D1.

   **La phrase « ne s'escalade pas » est précisée, pas retirée** (D2), et
   l'Étape 6.6 **nomme** la cellule que l'énuméré fournissait déjà : `escaladé — E1`.
   Aucune quatrième valeur n'est ouverte.

3. **Quatre bandeaux d'amendement** (D3) portent les arbitrages là où les specs
   concernées, toutes `shipped`, restent lues.

⛔ **Ce que ce ticket ne décide pas** : il n'ouvre pas de quatrième disposition, ne
touche ni `tools/review-log/write.mjs` ni la version de schéma de la télémétrie, et
ne referme aucune des trois escalades restées ouvertes (§ Hors-scope).

## Portée

### D1 — La troisième source : le constat d'Étape 6.6

**Ce qu'elle est.** Le constat que l'orchestrateur forme **lui-même** à l'Étape 6.6,
en croisant la matière du registre (les findings, leurs dispositions, le contrôle
des `corrigé (<sha>)`) avec une clause de la spec du ticket.

**Trois conditions cumulatives d'admissibilité** — la forme, empruntée au critère de
portée conventionnelle de `rules/maturation.md`, est délibérée : une source
d'escalade se borne comme une règle de portée, par conjonction, jamais par une liste
d'exemples.

1. **Ancrage** — le constat naît d'un élément que le registre **porte déjà** (un
   finding et sa disposition, ou un `corrigé (<sha>)` que tu viens de vérifier),
   croisé avec une clause **nommée** de la spec (fichier, section, citation). Sans
   cet ancrage, ce n'est pas un constat mais une **relecture** : tu n'es pas
   relecteur, et l'Étape 6.6 n'est pas une seconde gate.
2. **Défaut d'autorité** — corriger la clause en cause serait **décider** : elle est
   hors du § Portée du ticket, ou la corriger reviendrait à réécrire le contrat en
   le mettant en œuvre. ⚠️ Ce n'est pas un défaut de **capacité** : tu peux
   parfaitement écrire dans cette spec, c'est même ce que l'Étape 6.6.5 te fait
   faire. La frontière est entre **écrire l'escalade** — rendre l'arbitrage
   possible — et **trancher** — le prendre à la place de l'utilisateur.
3. **Péremption** — sans l'écrire, l'information meurt avec la session : elle n'a ni
   finding, ni disposition, ni ticket qui la porte.

⛔ **Une condition qui manque ferme la source, elle ne l'assouplit pas.** En
particulier, un défaut que l'implémenteur **pouvait** corriger est un finding que la
gate a manqué : ce n'est pas une escalade, et fabriquer une escalade pour le loger
est l'inverse exact de ce dispositif.

⚠️ **Domicile de ces conditions et de la borne « pas une relecture » : un paragraphe
`⛔` propre, dans le § Étape 6.6.5, entre la condition de déclenchement et la liste
de contenu.** ⛔ **Jamais dans la puce de contenu de la troisième source** : les
trois puces sont découpées par `elementsApres`, qui **splitte sur tous les `;` de la
puce** (`__tests__/escalation-wiring-coherence.test.js`) — trois conditions rédigées
là feraient compter huit éléments au lieu de cinq, sur un texte pourtant conforme.

**Contenu requis — cinq éléments**, sur le modèle de la source « registre », dont le
**premier** et le **troisième** diffèrent : (a) **l'ancrage**, dit d'emblée — de quel
élément du registre le constat est sorti, et le fait que ce n'est **pas** une
disposition `escaladé` ; (b) **ce que le constat a trouvé**, avec ce qui le rend vrai
(fichier, section, citation, mesure rejouable) ; (c) **pourquoi ni l'implémenteur ni
toi n'aviez autorité pour le corriger** ; (d) **les issues possibles, non
tranchées** ; (e) le **diagnostic de méthode** quand la cause est une clause fausse
de la spec — un numéro (1 à 7) ou `aucun`, avec le **même interdit** que la source
« registre » : tu écris la réponse, jamais le ticket, et tu n'inventes aucun id.

⚠️ **La rédaction de cette puce porte exactement quatre `;`**, aucun de plus, y
compris dans ses parenthèses — c'est ce qui rend le compte de cinq mesurable
(§ Tests, cas 2).

**Tag et titre.** Toujours `E1`, jamais `E3` — un constat conteste le *quoi*, il n'a
aucun test à faire rougir. La forme de suffixe **déjà en usage** est
`(constat d'Étape 6.6)` : la reprendre garde les trois entrées existantes lisibles
par `backlog escalations` (BLG-08), qui ne reconnaît que le **préfixe**. Comme pour
la source « première passe », le suffixe est donné en exemple, pas verrouillé ; seul
le tag l'est.

⚠️ **Ce cas s'écrit dans la puce « Une seule contrainte de forme » — qui appartient à
[SKILL-64](skill-64.md) — et son test dédié est
`__tests__/escalation-tag-position-coherence.test.js`, pas `escalation-wiring`.** Ce
fichier borne ses assertions sur cette puce exacte (`paragrapheD1`, ancres
littérales) et l'une d'elles n'accepte que **40 caractères** entre deux jetons
(`/titre du\s*\n?\s*`###`[\s\S]{0,40}commence par son tag/`) : ajouter le cas de la
troisième source **au mauvais endroit de la puce** fait rougir un test que ce ticket
n'a pas écrit. Le fichier et son ticket propriétaire sont donc au tableau.

**Régimes, tous les régimes** — c'est le contrôle qui manquait aux deux sources
précédentes :

| Régime | Ce que fait la troisième source |
|---|---|
| dosage `none` | **aucun objet** : les Étapes 6.3 à 6.6 n'ont pas lieu, l'orchestrateur ne lit pas le diff. Le détour de l'Étape 6.2 reste borné à la **seconde** source, et le dit désormais explicitement |
| dosage `light` | disponible, à l'identique — le constat ne dépend pas du nombre de relecteurs |
| dosage `deep` | idem |
| registre à `0 finding` | **aucun objet** : la condition 1 n'a pas de matière. Voir § Challenge, défense **B** — c'est le régime où la borne coûte le plus cher, et où elle est le plus nécessaire |
| mode `same-repo` / `cross-repo` | **identiques**. Le constat s'écrit dans `<ABSOLUTE_SPEC_PATH>` résolue dans `<WORKTREE_IMPL>`, comme les deux autres sources ; le seul régime propre au cross-repo — l'interdit d'ouvrir un `SKILL-NN` dans le backlog d'un autre dépôt — est déjà porté par l'élément (e), qui renvoie à celui de la source « registre » plutôt que de le redire |

**Ce qui change dans le fichier**, section par section :

- **§ Étape 6.2** — le détour `none` dit pourquoi la troisième source n'y a pas
  d'objet. Une phrase, à l'endroit qui porte déjà la borne de la seconde.
  ⛔ **Ne pas ré-enrouler la phrase d'ouverture de l'étape.**
  `__tests__/sdd-reviewer-wiring-coherence.test.js` y applique une regex
  **mono-ligne** (`/Si le dosage vaut `none`.*saute le reste de cette étape/`, où
  `.` ne matche pas `\n`) : la faire passer à la ligne rougit un test d'un ticket
  non concerné. Ce fichier est au tableau **pour cette non-régression seule** — il
  n'est pas modifié.
- **§ Étape 6.6** — le gabarit du registre gagne **une ligne**,
  `Constat d'orchestrateur`, avec `aucun` par défaut, entre la ligne
  `Escalade de spec (première passe)` et la ligne `git status pendant la revue`. Le
  défaut explicite est le garde-fou : il oblige à répondre, donc à ne pas inventer.
  ⛔ **La puce « hors équation » existante est ÉTENDUE, jamais dupliquée.**
  `__tests__/escalation-wiring-coherence.test.js` (SKILL-90) isole cette puce par
  `section66.split(/\n(?=- )/).find((b) => /hors équation/i.test(b))` — un `find`,
  donc la **première**. Une seconde puce portant la même locution rendrait l'ancre
  ambiguë et ferait porter l'assertion de SKILL-90 sur le mauvais bloc.
  ⚠️ **Cette extension DOIT corriger une clause d'adjacence que l'insertion rend
  fausse** : la puce dit aujourd'hui que la ligne de première passe « **précède
  immédiatement** `git status pendant la revue` ». Après insertion, ce n'est plus
  vrai. Aucun test ne le voit ; la clause est nommée ici pour cette raison.
- **§ Étape 6.6.5** — la condition d'exécution gagne la troisième source **en
  jonction** avec les deux autres, dans la **même phrase** et **après** la seconde ;
  le paragraphe `⛔` des trois conditions s'insère ensuite ; la liste de contenu
  gagne une puce sœur `- **Source « constat d'orchestrateur »**`, de même forme que
  les deux autres ; la puce « Une seule contrainte de forme » gagne son cas.
  ⚠️ **Le préambule des puces de contenu compte les sources et devient faux** : il
  écrit « les éléments dépendent de LA SOURCE … ; dans les **deux cas**, tu
  n'arbitres pas ». Il passe à **trois**. C'est un compte, exactement la classe de
  défaut que `SKILL-101 · E1` a fait remonter.
  ⛔ **Les deux puces existantes ne sont pas retouchées** : « registre » garde ses
  cinq éléments, « première passe » ses trois et son absence de diagnostic.
- **§ Cas d'usage typique** — le registre d'exemple gagne la ligne
  `Constat d'orchestrateur : aucun`, sans quoi l'exemple contredit le gabarit. Il a
  son assertion (§ Tests, cas 6).

### D2 — La cellule du geste conventionnel

**Trois moitiés, et les deux dernières ne valent que par la première.**

**(a) La phrase est précisée dans le bloc canonique et ses trois projections, d'un
seul mouvement.** « ne s'escalade pas » devient « ne s'escalade pas **au titre de la
portée** ». ⛔ **Rien de plus dans le bloc** : pas de glose sur « l'exécutant » ni
sur l'avant-geste. Le bloc a **trois** audiences, dont le relecteur, et une glose
tournée vers l'implémenteur y serait fausse pour lui — c'est la conduite en reprise
qui s'écrit ailleurs, en (b) et (c). Ce que la phrase ne dit plus, c'est qu'un
finding levé dessus n'aurait pas de disposition.

⚠️ **Les quatre exemplaires changent à l'identique, mot pour mot** —
`rules/maturation.md` (le canonique, à amender **en premier**, comme son propre chapô
le prescrit), puis `prompts/impl-same.md`, `prompts/impl-cross.md` et
`prompts/reviewer.md`. `__tests__/portee-conventionnelle-coherence.test.js`, cas 5,
compare les blocs **caractère pour caractère** : un exemplaire oublié, ou un
enroulement de ligne divergent, rougit. C'est le garde de propagation, et il suffit —
n'en écris pas un second.

**(b) `commands/sdd-run-ticket.md` § Étape 6.6 NOMME la cellule.** Dans la puce qui
pose « Chaque ligne a exactement une disposition, jamais vide » : un finding levé
**malgré tout** sur un geste de portée conventionnelle se dispose `escaladé — E1`.

⚠️ **Ce n'est pas une cellule neuve, et la distinction est tout l'arbitrage.** La
table de tri de l'implémenteur définit déjà `E1` comme « la correction exige de
**changer la spec** » — et c'est exactement le cas : corriger supposerait de retirer
un geste que le dépôt prescrit sans latitude, ou d'élargir le § Portée. Deux
décisions de *quoi*. La cellule existait ; seule la phrase de (a) la rendait
inaccessible. ⛔ Pas `corrigé` — il n'y a rien à corriger, et un `corrigé` sans
correction brouille la seule colonne que le registre existe pour porter.

⚠️ **Le déclenchement de l'Étape 6.6.5 qui s'ensuit est VOULU, pas un effet de
bord.** Une disposition `escaladé — E1` fait écrire une entrée `###` et un commit
`docs(<TICKET-ID>): escalade` : c'est le comportement attendu, parce que « ce geste
est-il vraiment conventionnel ? » **est** un arbitrage que l'utilisateur doit rendre
une fois. La source applicable est « **registre** », avec ses cinq éléments — dont
(c) se lit ici « il n'y a rien à corriger : le dépôt prescrit ce geste sans latitude,
et en décider autrement est une question de *quoi* » — et dont (e) **est omis**, sa
condition n'étant pas remplie : la cause n'est pas une clause fausse de la spec.
⛔ Ce cas n'ouvre **aucun** régime nouveau en 6.6.5 ; il n'entre pas non plus dans la
troisième source, dont la condition 1 exclut ce qui est déjà un finding disposé.

**(c) La conduite en reprise s'écrit là où l'implémenteur la lit.** Dans les deux
`prompts/impl-*.md` **seulement** — jamais dans `prompts/reviewer.md`, à qui elle ne
s'adresse pas — et **hors du bloc projeté**, dans la prose qui le suit déjà : une
phrase renvoyant la ligne `E1` de la table de tri d'en dessous, la convention nommée
tenant lieu de justification. Sans elle, l'implémenteur applique sa table « trois
exceptions fermées » et retombe sur le défaut « TOUT finding est corrigé ».

⚠️ **La même prose porte une énumération qui devient fausse** : « ⚠️ **Deux
« bandeaux » cohabitent dans ce fichier** ». Avec D3, le bandeau d'**amendement**
(`⚠️ **Amendée par [[…]]**`) est une **troisième** famille, de régime de portée
différent. L'énumération passe à trois. ⛔ Sans ce geste, ce ticket livre le défaut
exact de `SKILL-104 · E1 (finding 8)` — une énumération rendue incomplète par le
ticket qui l'a rendue incomplète.

⛔ **Aucune quatrième valeur n'est ouverte.** L'énuméré reste `corrigé` · `E1` ·
`E2` · `E3`, dans le skill comme dans `tools/review-log/write.mjs` — que ce ticket ne
touche pas, et dont le § Tests (cas 12) verrouille désormais l'identité avec le
skill.

### D3 — Quatre bandeaux d'amendement

Les quatre specs concernées sont `shipped` (constaté dans `backlog.json`) : une spec
livrée est un **compte rendu daté**, on ne réécrit pas sa section, on pose un
bandeau adjacent nommant l'amendeur.

⚠️ **La convention appliquée ici est celle du bandeau d'AMENDEMENT, et son domicile
n'est pas `commands/mature.md`.** Deux conventions voisines cohabitent dans ce dépôt,
et les confondre a déjà produit une clause fausse (ci-dessous) :

| Convention | Forme | Domicile |
|---|---|---|
| **supersession** | blockquote `> ⚠️ **Supersédé par SKILL-NN**`, **en tête de la section** supersédée | `commands/mature.md` § Étape 5 |
| **amendement** | paragraphe `⚠️ **Amendée par [[SKILL-NN]]**`, **adjacent** au point amendé | [`specs/skill-81.md`](skill-81.md) § Correction attendue, appliquée depuis (SKILL-77/SKILL-106/SKILL-107) |

Constat : `grep -c "Amendée par" commands/mature.md` rend **0**.

⚠️ **Un bandeau d'amendement est un item de § Portée** — il figure donc au tableau.
La condition 1 du critère de portée conventionnelle exige une convention **citable
par l'exécutant** ; celle de l'amendement vit dans une **spec**, qu'aucun mode
d'emploi de sous-agent ne lit, et le bloc projeté ne qualifie nommément que le
bandeau de **supersession** (« Cas fondateur … `commands/mature.md`, § Étape 5 » ;
`prompts/impl-same.md` ajoute « Le bandeau de supersession ci-dessus remplit les
trois conditions »). C'est aussi la pratique constatée : `specs/skill-107.md`
§ Portée liste `specs/skill-85.md` comme une ligne à part entière.

⛔ **Une clause du dépôt dit le contraire, et ce ticket la corrige plutôt que de
l'ignorer.** `specs/skill-86.md` § ✅ Autorisation écrite porte « ⚠️ **Un bandeau
n'est pas un item de portée** … La ligne `specs/skill-13.md` du tableau est donc
**descriptive** » — en appliquant au bandeau d'**amendement** un critère dont le cas
fondateur est celui de **supersession**. Le bandeau que ce ticket pose sur cette même
section porte donc **deux** amendements, et c'est délibéré : les deux portent sur les
deux clauses de cette section-là.

| Spec | Où | Ce que le bandeau dit |
|---|---|---|
| `specs/skill-101.md` | § Portée, **immédiatement après le tableau** des trois fichiers (un bandeau est un paragraphe : il ne peut pas se poser dans une ligne de tableau) | il **nomme la ligne** `__tests__/mature-skill-coherence.test.js` et donne le compte réel : **six** familles neuves (§ Tests, cas 2, 4, 5, **7**, 8 et 9), le cas 7 n'étant compté nulle part |
| `specs/skill-107.md` | § Correction attendue, `### D1`, adjacent au ⚠️ `ssh://…:22/…` | les deux passes sont **commutatives** (mesuré sur les six URL du corpus) ; ce qui protège `ssh://…:<port>/…` n'est pas leur ordre mais le fait de ne pas **remplacer** le découpage `/` par le découpage `:` |
| `specs/skill-86.md` | § Portée, `### ✅ Autorisation écrite` | **deux** amendements : (i) ses deux clauses d'autorisation s'excluent — laquelle a été honorée, et pourquoi ; (ii) sa clause « un bandeau n'est pas un item de portée » ne vaut pas pour le bandeau d'**amendement**, dont la convention n'est pas citable par l'exécutant |
| `specs/skill-104.md` | § Portée, `### D2`, adjacent à la phrase citée | « ne s'escalade pas » est précisé « au titre de la portée » ; la cellule d'un finding levé dessus est `escaladé — E1` |

⚠️ **Chaque bandeau renvoie vers `specs/skill-105.md`** — le corps de l'amendement
reste chez l'amendeur (convention SKILL-50), le bandeau en donne la substance en une
à trois lignes et le renvoi pour le détail.

⚠️ **Déixis** : le bandeau vit chez l'amendé, donc il **nomme l'amendeur**
(`[[SKILL-105]]`) et n'écrit jamais « ce ticket amende … » — inversion corrigée par
SKILL-50 et verrouillée ailleurs dans le dépôt.

### D4 — Trois plafonds à marge nulle, tous trois franchis

Les cinq plafonds sont **exactement** égaux à la taille de ce qu'ils mesurent, ce qui
n'est pas une coïncidence mais la doctrine du dépôt (SKILL-91/93 : le plafond est un
constat, pas une cible). Trois sont franchis ici — `PLAFOND_SKILL` (D1 + D2b),
`PLAFOND_RULES` et `PLAFOND_PROMPTS` (D2a et D2c). `PLAFOND_STEPS` et
`PLAFOND_CLAUDE_MD` ne bougent pas.

⛔ **L'instrument de mesure est le test lui-même, jamais un `readdirSync` écrit à la
main.** L'oracle du dépôt est `listeMdRecursive` : un one-liner **à plat** sur
`prompts/` et `rules/` coïncide aujourd'hui (les deux dossiers sont plats) et
sous-mesurerait en silence le jour où l'un gagne un sous-dossier — c'est la porte
même que `PLAFOND_RULES` est né pour fermer. Le geste prescrit, dans le worktree :

```bash
cd "<worktree>" && npx vitest run skill-size-ceiling
```

Les messages d'échec portent les tailles réelles ; on y lit les trois nouveaux
chiffres. ⛔ **Ils ne sont pas figés ici** — ils dépendent du texte définitivement
rédigé — et se relèvent **après** rédaction, **dans le même commit**. Chaque
constante gagne son commentaire daté, disant ce qui a grandi et pourquoi, comme les
précédentes.

### Tableau des fichiers

| Fichier | Ticket propriétaire | Geste |
|---|---|---|
| `commands/sdd-run-ticket.md` | **SKILL-31 / SKILL-64 / SKILL-90** | §§ Étape 6.2, 6.6, 6.6.5 (condition, paragraphe des conditions, puce de contenu, puce « Une seule contrainte de forme », préambule des sources), Cas d'usage typique (D1) ; § Étape 6.6, puce des dispositions (D2b) |
| `rules/maturation.md` | **SKILL-104** | bloc `PROJECTION:portee-conventionnelle`, trois mots ajoutés (D2a) |
| `prompts/reviewer.md` | **SKILL-104** | la **même** substitution, mot pour mot (D2a) — **rien d'autre** |
| `prompts/impl-same.md` · `prompts/impl-cross.md` | **SKILL-104** | la même substitution (D2a) ; **hors du bloc**, la phrase de conduite en reprise et le passage de « deux bandeaux » à trois (D2c) |
| `__tests__/escalation-wiring-coherence.test.js` | **SKILL-31 / SKILL-90** | familles neuves pour D1 (§ Tests) ; **deux helpers locaux remontés** au module, corps inchangé (§ Autorisation écrite) |
| `__tests__/escalation-tag-position-coherence.test.js` | **SKILL-64** | une famille neuve pour le tag de la troisième source (§ Tests, cas 5) |
| `__tests__/escalade-arbitrage-bandeau-coherence.test.js` | **neuf, ce ticket** | les quatre bandeaux de D3 — nommé d'après son **sujet**, pas d'après ce ticket (§ Tests) |
| `__tests__/portee-conventionnelle-coherence.test.js` | **SKILL-104** | une famille neuve pour D2a (§ Tests) |
| `__tests__/dispositions-control-coherence.test.js` | **SKILL-80** | deux familles neuves pour D2b (§ Tests) |
| `__tests__/skill-size-ceiling-coherence.test.js` | **SKILL-27** | `PLAFOND_SKILL`, `PLAFOND_RULES` et `PLAFOND_PROMPTS` **re-mesurés** (D4) |
| `__tests__/sdd-reviewer-wiring-coherence.test.js` | **SKILL-34** | **non modifié** — cité pour sa regex mono-ligne sur le § Étape 6.2 (D1), à garder verte |
| `specs/skill-101.md` · `specs/skill-107.md` · `specs/skill-86.md` · `specs/skill-104.md` | eux-mêmes | un bandeau d'amendement chacun (D3) |

**Rien d'autre.**

- Pas de `specs/skill-105.md` — la spec du ticket lui-même n'est jamais un item de
  son propre § Portée (constat : `specs/skill-107.md` § Portée ne se liste pas, et
  son escalade y a pourtant été écrite). Les hooks du backlog et une éventuelle
  Étape 6.6.5 y écrivent hors du § Portée : ce n'est **pas** un chemin « hors
  tableau » au sens du « arrêter et signaler » ci-dessous.
- Pas de `tools/review-log/write.mjs` ni de version de schéma : l'énuméré ne gagne
  aucune valeur (D2).
- Pas de `commands/mature.md` : le rituel de fermeture d'escalade ne change pas ; ce
  ticket **l'applique**, il ne le réécrit pas. La convention du bandeau d'amendement
  n'y vit pas non plus (D3).
- Pas de `specs/skill-81.md` : elle est le **domicile** de la convention
  d'amendement, citée en D3, jamais modifiée.
- Pas de `specs/skill-85.md` : lue par personne dans ce ticket (§ Tests, cas 9,
  n'y prend aucun point témoin — voir § Challenge, révision **19**).
- Pas de `steps/*.md` : aucun n'évoque l'Étape 6.6.5 ni la portée conventionnelle
  (`grep -rn "6\.6\.5\|s'escalade pas" steps/*.md` rend zéro ligne).
- Pas de `CLAUDE.md` global : `PLAFOND_CLAUDE_MD` ne bouge pas.
- Pas d'`__tests__/impl-templates-coherence.test.js` : son assertion sur « Escalade
  de spec (première passe) » porte sur la section « Rapport final attendu » des
  `prompts/`, que D2c ne touche pas.

Si l'implémenteur se trouve obligé de toucher un fichier hors de ce tableau,
**arrêter et signaler**.

### ✅ Autorisation écrite

**Donnée ici, explicitement.**

- **SKILL-31 / SKILL-90** autorisent l'ajout d'une troisième source à l'Étape 6.6.5,
  du paragraphe de conditions, et d'une ligne au gabarit de l'Étape 6.6. ⚠️ **Les
  deux puces de contenu existantes ne changent pas** — ni leur compte annoncé, ni
  leurs éléments. **Trois** retouches de texte existant sont autorisées, et elles
  seules : l'**extension** de la puce « hors équation » (dont la mention de
  `git status pendant la revue` reste **dans** la puce), la correction de la clause
  d'adjacence « précède immédiatement » que l'insertion rend fausse, et le passage
  du préambule des sources de « deux cas » à « trois ».
- **SKILL-64** autorise l'ajout du cas de la troisième source dans la puce « Une
  seule contrainte de forme », et l'ajout d'une famille dans
  `escalation-tag-position-coherence.test.js`. ⚠️ Ses assertions existantes ne
  changent pas — en particulier celle bornée à **40 caractères**, dont l'ancre ne
  doit pas être écartée par l'insertion.
- **SKILL-31 / SKILL-94** autorisent, dans
  `__tests__/escalation-wiring-coherence.test.js`, de **remonter au module** les deux
  helpers `puceSource` et `elementsApres`, aujourd'hui déclarés **à l'intérieur** du
  `describe` « les éléments requis du contenu » — leur **corps ne change pas**, seule
  leur portée lexicale. C'est la condition pour que le cas 2 les réutilise sans en
  recopier une variante, et le seul geste autorisé sur du code existant de ce
  fichier.
- **SKILL-104** autorise la précision de sa phrase dans les quatre exemplaires du
  bloc projeté, et, **hors du bloc**, les deux ajouts de D2c dans les seuls
  `prompts/impl-*.md`. ⚠️ **Rien d'autre du bloc ne change** : les trois conditions
  cumulatives, les quatre exclusions nommées et le cas fondateur restent mot pour mot
  ce qu'ils sont — les assertions des cas 1, 2, 3 et 4 de
  `portee-conventionnelle-coherence.test.js` restent vertes **sans modification**.
- **SKILL-80** autorise l'ajout de deux familles dans
  `dispositions-control-coherence.test.js` ; ses assertions existantes ne changent
  pas.
- **SKILL-27** autorise le rehaussement des **trois** plafonds nommés en D4, et
  d'eux seuls.
- **SKILL-101, SKILL-107, SKILL-86, SKILL-104** autorisent chacun le bandeau adjacent
  décrit en D3, **sans réécriture** du corps amendé : aucune ligne supprimée, aucune
  reformulation.

⚠️ `$HOME/.claude` est un checkout vivant, partagé avec d'autres sessions : commit
scopé `--only` sur les chemins nommés, ni `stash`, ni `clean`, ni `git add -A`.

## Hors-scope

- ⚠️ **Amendée par [[SKILL-123]]** — le report décrit par cette puce a été levé :
  la quatrième disposition `écarté` est **ouverte**, et son coût a été payé
  exactement là où cette puce l'annonçait — `tools/review-log/write.mjs`, ses
  tests, et un bump de schéma de la fiche de cycle (5 → 6), sous la précondition
  « consommateur d'abord ». Le garde nommé ci-dessous (cas 12 du § Tests) n'est
  pas touché : c'est lui, par son égalité à la constante, qui a rendu l'édition
  de l'énuméré du skill obligatoire dans le même commit. Le détail vit chez
  l'amendeur, [`specs/skill-123.md`](skill-123.md).

  **La quatrième disposition.** Écartée avec son coût mesuré, pas par omission :
  `tools/review-log/write.mjs` porte l'énuméré en constante et le valide à
  l'exécution ; l'ouvrir toucherait `tools/`, ses tests et une version de schéma de
  télémétrie sur laquelle `SKILL-69 · E1 (finding 6)` est **déjà** ouverte. Le détail
  vit dans `specs/skill-104.md` § Escalades (D10), `E1 (finding 1)`. ⚠️ Ce qui
  **entre** en revanche dans la portée, c'est le **garde** de cette frontière : le
  cas 12 du § Tests lit la constante de `write.mjs` et la compare à l'énuméré du
  skill, contrôle qui n'existait pas.
- **La population `E1` de la télémétrie change de sens, et rien ne l'annote.** Un
  finding disposé `escaladé — E1` au titre de D2b entre dans la même série que les
  escalades ordinaires de `~/sdd-metrics`. Reconduit **en connaissance de cause** :
  le cas est rare par construction (il suppose un relecteur qui lève un finding que
  sa propre projection lui dit de ne pas lever), et un champ de plus est un bump de
  schéma, sujet de `SKILL-69 · E1`. À rouvrir si la série devient bruyante.
- **L'Étape 7 n'est pas touchée, et c'est un constat, pas un oubli.** Sa seule
  mention d'une source d'escalade — « L'Étape 6.6.5 a pu s'exécuter quand même (sa
  seconde source, § Étape 6.2) » — vit dans le paragraphe du dosage `none`, où la
  troisième source n'a par construction **aucun objet** (D1, table des régimes). La
  phrase reste donc **vraie telle qu'écrite** ; la corriger la rendrait fausse.
  ⚠️ Cette clause ne couvre **que** l'Étape 7 : l'autre compte de sources devenu faux
  — le préambule des puces de contenu de 6.6.5 — est **dans** la portée (D1).
- **Une politique de test des bandeaux d'amendement.** Les quatre bandeaux de D3 ont
  leur fichier au § Tests, mais **aucune règle générale n'est écrite** : le dépôt en
  teste certains et pas d'autres, et `specs/skill-104.md` § Défenses, défense B, a
  explicitement refusé de trancher ce corollaire. Le fichier neuf couvre les points
  **qu'il énumère**, et aucun bandeau existant. Ne pas rouvrir la généralisation au
  passage.
- **La leçon de `SKILL-86 · E1` portée dans la méthode.** Écrire dans
  `rules/maturation.md` qu'une autorisation écrite doit dire ce qu'elle fait quand le
  geste qu'elle prescrit exige de toucher un mécanisme partagé y mettrait un **second
  texte du contrôle 2**, celui-là même que le diagnostic de cette escalade incrimine.
  Écarté avec son motif dans l'entrée d'escalade ; la friction est capturée au palier
  des candidats de mémoire, hors dépôt. ⚠️ Le **bandeau** de D3 n'en porte donc rien
  non plus : ses deux amendements sont ceux de la section qu'il touche, pas la leçon
  générale.
- **Les trois escalades restées ouvertes** — `SKILL-104 · E1 (finding 8)`,
  `SKILL-106 · E1 (finding 7)`, `SKILL-69 · E1 (finding 6)` — ne sont ni traitées ni
  refermées. État daté du 2026-09-04, à rejouer :
  `cd "$HOME/.claude" && node tools/backlog/backlog.mjs escalations`.
- **La symétrie « le registre publié = le registre mesuré ».** La ligne
  `Constat d'orchestrateur` du gabarit n'a **pas** de champ correspondant dans
  l'enregistrement de l'Étape 6.8, exactement comme la ligne de première passe livrée
  par SKILL-90. Reconduit en connaissance de cause : donner un champ à ces deux
  lignes est un sujet de télémétrie, pas de gate.

## Tests

⛔ **Les cas ci-dessous sont désignés par leur SUJET, jamais par un numéro d'ordre** :
ils s'ajoutent à des fichiers partagés dont les `describe` sont alloués
premier-arrivé. Chaque cas nomme sa **mutation-témoin**, convention de ce dépôt.

### Dans `__tests__/escalation-wiring-coherence.test.js` (D1)

1. **La condition de 6.6.5 nomme la TROISIÈME source, en jonction avec la seconde.**
   ⛔ **Une regex bornée à l'INCRÉMENT** — la seconde source suivie de la troisième —
   jamais la chaîne complète depuis la première : celle-là est déjà couverte deux
   fois (SKILL-31, puis SKILL-90), et SKILL-90 documente en propre qu'un troisième
   exemplaire ferait rougir trois `it()` aux justifications contradictoires sur la
   même ancre. ⚠️ Mutations : retirer la troisième source → rouge ; la déplacer dans
   un paragraphe séparé, hors de la phrase de jonction → rouge.
2. **La puce « constat d'orchestrateur » énumère CINQ éléments**, le premier étant
   l'**ancrage** et le cinquième le **diagnostic de méthode**. Réutilise les helpers
   `puceSource` / `elementsApres` du fichier, remontés au module — ⛔ ne pas en
   recopier une variante. ⚠️ Mutations : retirer un élément en laissant « cinq » dans
   la prose → rouge sur le compte constaté ; le retirer avec son annonce → rouge sur
   l'annonce.
3. **Les trois conditions d'admissibilité, en trois `it()` distincts** — ancrage,
   défaut d'autorité, péremption. ⛔ Jamais une assertion unique : c'est leur
   **conjonction** qui borne la source, et une assertion unique en laisserait
   disparaître une sans rougir. L'assertion est bornée au **paragraphe `⛔`** qui les
   porte, jamais à la section — sinon le mot « ancrage » d'une puce voisine
   suffirait. ⚠️ Mutation : retirer l'une des trois → rouge sur celle-là seule.
4. **La section dit que le constat n'est pas une relecture.** L'orchestrateur n'est
   pas relecteur, l'Étape 6.6 n'est pas une seconde gate. ⚠️ Mutation : retirer cette
   borne → rouge. C'est la seule assertion qui garde le dispositif contre son propre
   effet de bord.
5. **Le préambule des puces de contenu compte TROIS sources.** ⚠️ Mutation :
   rétablir « dans les deux cas » → rouge. Un compte laissé à deux fait sauter la
   troisième puce à un lecteur qui suit le préambule.
6. **L'Étape 6.6 porte la ligne `Constat d'orchestrateur`, au gabarit ET dans
   l'exemple du § Cas d'usage typique, et la puce « hors équation » couvre les DEUX
   lignes hors registre.** ⚠️ Mutations : retirer la ligne du gabarit → rouge ; la
   retirer de l'exemple seulement → rouge (c'est le seul instrument qui voit
   l'exemple) ; ajouter les lignes mais laisser la puce ne parler que de la première
   passe → rouge.
   ⛔ **Une assertion d'unicité en plus** : **exactement une** puce de la section 6.6
   porte la locution « hors équation ». Sans elle, une seconde puce rendrait le
   `find` de SKILL-90 silencieusement ambigu — le défaut est invisible tant qu'il ne
   rougit pas.
   ⚠️ **Et une assertion sur la clause d'adjacence corrigée** : la puce ne dit plus
   que la ligne de première passe « précède immédiatement » `git status pendant la
   revue`. ⚠️ Mutation : rétablir la formule → rouge.
7. **Le détour `none` de l'Étape 6.2 borne la troisième source.** Il dit qu'un dosage
   `none` n'a pas d'Étape 6.6, donc pas de constat. ⚠️ Mutation : étendre le détour à
   la troisième source → rouge.
8. **Non-régression SKILL-31 / SKILL-90, nommée et non réécrite.** Les familles
   existantes — « la puce registre compte cinq éléments », « la puce première passe
   compte trois éléments, non contaminés », « le bullet hors équation rattache sa
   ligne à `git status pendant la revue` » — restent **inchangées** et doivent rester
   vertes. Aucune assertion neuve ici : c'est une clause de vérification, pas un cas
   de test.

### Dans `__tests__/escalation-tag-position-coherence.test.js` (D1, tag)

9. **La troisième source est toujours taguée `E1`, et sa forme de suffixe est
   citée.** Deux assertions, **bornées à la phrase de la troisième source** à
   l'intérieur de `paragrapheD1` — jamais à la puce entière : `E3` et `E1/E3` y
   figurent déjà légitimement pour les autres sources, et une assertion large
   resterait verte sous sa propre mutation (le finding 3 de SKILL-64 est exactement
   ce piège). ⚠️ Mutations : autoriser `E3` pour cette source → rouge ; retirer
   `(constat d'Étape 6.6)` → rouge.
   ⛔ **Non-régression à constater, pas à ré-assertionner** : l'assertion existante
   bornée à **40 caractères** reste verte. Si elle rougit, c'est l'insertion qui est
   au mauvais endroit, pas elle.

### Dans `__tests__/escalade-arbitrage-bandeau-coherence.test.js` — **fichier neuf** (D3)

Sujet : **les bandeaux posés par l'arbitrage d'une escalade**. Nommé d'après ce
sujet, jamais d'après ce ticket — il survivra au prochain arbitrage, qui y ajoutera
ses lignes.

10. **Les quatre bandeaux de D3 sont posés, nomment leur amendeur, disent quelque
    chose, renvoient, et n'ont rien réécrit.** Une table de points consommée par
    `it.each`, sur le modèle de la `POINTS` de
    `preflight-contract-bandeau-coherence.test.js` **une fois SKILL-86 corrigé** —
    chaque ligne portant son propre `amendeur`, son `specRenvoi`, une **sonde** de
    contenu et un `corpsIntact`. Quatre familles d'assertions :
    - le bandeau est présent, **dans sa section** (jamais le fichier entier), via le
      helper **partagé** `__tests__/helpers/bandeau-amendement.js`
      (`portesLeBandeauDe`) — ⛔ pas un détecteur local recopié ;
    - il **renvoie** vers `specs/skill-105.md` ;
    - il porte sa **sonde** — la substance que D3 lui prescrit : `six` et
      `mature-skill-coherence.test.js` pour skill-101, `commutatives` pour skill-107,
      les deux amendements pour skill-86, `au titre de la portée` pour skill-104.
      ⛔ Sans elle, quatre bandeaux vides passent le test **et** le § Vérification 5 ;
    - `corpsIntact` — le corps amendé reste lisible tel quel, et la **déixis** n'est
      pas inversée (aucun « ce ticket amende »).
    La découpe en sections reste **locale à ce fichier** : le helper partagé n'exporte
    que le motif et son prédicat, délibérément.
    ⚠️ Mutations : retirer un bandeau → rouge sur ce point seul ; le poser hors de sa
    section → rouge ; le vider de sa substance → rouge sur la sonde ; réécrire le
    corps amendé au lieu d'ajouter le bandeau → rouge sur `corpsIntact`.
    ⚠️ **Aucune mutation-témoin ne peut prouver que l'`amendeur` est lu par ligne** —
    les quatre points nomment le même. C'est une contrainte de **conception**, écrite
    avec sa raison (`SKILL-86 · E1` : une table consommée par des `it.each` câblés en
    dur sur un amendeur unique rend toute entrée suivante rouge par construction),
    pas une assertion. ⛔ **Ne pas fabriquer de point témoin pour la rendre
    falsifiable** : le seul candidat évident (`specs/skill-85.md` § D1, amendé par
    SKILL-107) est **déjà** couvert par `preflight-contract-bandeau-coherence.test.js`
    et n'est pas un bandeau d'arbitrage d'escalade — l'ajouter ferait deux textes du
    même contrôle et rouvrirait la généralisation que le § Hors-scope refuse.

    ⚠️ **Amendée par [[SKILL-110]]** — la contrainte de **conception** énoncée
    ci-dessus est **tombée**. SKILL-110 a ajouté à la table un **cinquième**
    point (`specs/skill-27.md`) dont l'`amendeur` est `SKILL-106`, distinct de
    celui des quatre premiers : câbler l'amendeur en dur rend désormais ce point
    rouge, donc la lecture par ligne du champ est **falsifiable** — ce n'est plus
    une contrainte de conception seule. ⛔ Le « ne pas fabriquer de point
    témoin » ci-dessus n'est **pas** levé pour autant : ce cinquième point est
    exigé par un arbitrage d'escalade, la falsifiabilité en est l'**effet**, pas
    le motif. Corps de l'amendement : `specs/skill-110.md`, § D3.

### Dans `__tests__/portee-conventionnelle-coherence.test.js` (D2a)

11. **Le bloc canonique précise « au titre de la portée ».** Assertion sur
    `platir(blocProjection(REGLE))`, comme ses voisines — la prose est enroulée à la
    main. ⚠️ Mutation : rétablir « ne s'escalade pas, » nu → rouge.
    ⛔ **Pas d'assertion neuve sur les trois projections** : le cas 5 existant
    (identité mot pour mot) est le garde de propagation, et il rougit déjà si un
    exemplaire est oublié. En écrire une seconde ferait deux textes du même contrôle.
12. **Les deux ajouts de D2c vivent dans les deux `prompts/impl-*.md` et NULLE PART
    ailleurs.** Trois assertions : la phrase de conduite en reprise est présente dans
    les deux, **hors** du bloc projeté (donc dans `proseApresBloc`) ; elle est
    **absente** de `prompts/reviewer.md` ; l'énumération des bandeaux cohabitants y
    compte désormais **trois** familles. ⚠️ Mutations : la placer dans le bloc →
    rouge (sur le cas 5, identité) ; l'ajouter chez le relecteur → rouge ; laisser
    « deux bandeaux » → rouge.

### Dans `__tests__/dispositions-control-coherence.test.js` (D2b)

13. **L'Étape 6.6 nomme la cellule du geste conventionnel.** Trois assertions : la
    disposition est `escaladé — E1` ; `corrigé` est explicitement écarté avec son
    motif ; le déclenchement de 6.6.5 est déclaré **voulu**, avec la source
    applicable (« registre ») et l'omission de son cinquième élément. ⚠️ Mutations :
    retirer la cellule → rouge ; la rabattre sur `corrigé` → rouge sur la deuxième ;
    retirer la clause de déclenchement → rouge sur la troisième.
14. **L'énuméré du skill est IDENTIQUE à la constante de `tools/review-log/write.mjs`.**
    Le test **importe** `DISPOSITIONS` depuis `write.mjs` (module ESM, déjà exporté)
    et vérifie que chacune de ses valeurs figure dans l'énuméré littéral du
    § Étape 6.8, et qu'il n'en porte aucune autre. ⛔ Écrit comme une **égalité**,
    jamais comme une présence : un test qui vérifie seulement que les quatre valeurs
    sont là reste vert quand une cinquième s'ajoute. ⚠️ Mutations : ajouter une
    valeur à l'énuméré du § 6.8 → rouge ; en ajouter une à `DISPOSITIONS` → rouge.
    C'est le garde de la frontière sur laquelle repose tout le refus de la quatrième
    disposition, et il n'existait pas.

### Dans `__tests__/skill-size-ceiling-coherence.test.js` (D4)

15. **Les trois plafonds re-mesurés**, chacun avec son commentaire daté. Ce n'est pas
    un cas de test neuf : les `it()` existent, ce sont les **constantes** qui
    changent. ⛔ Ne pas y mêler d'assertion de prose — ce fichier reste réservé aux
    tailles (`commands/mature.md` § Étape 5).

## Vérification

1. **Environnement, avant tout le reste.** Le worktree vit hors de l'arborescence du
   dépôt et `node_modules/` y est gitignoré : ni présumer résolu, ni installer à
   l'aveugle. ⚠️ **Depuis le worktree**, sans quoi `require.resolve` remonte
   l'arborescence et peut résoudre le `node_modules` d'un autre arbre :

   ```bash
   cd "<worktree>" && node -e "console.log(require.resolve('vitest/package.json'))"
   ```

   Si la résolution échoue, `npm install` **dans ce worktree**.

2. **La suite complète est verte** — `cd "<worktree>" && npm test` (soit
   `vitest run`, seul script du `package.json`). ⛔ Pas de run partiel comme preuve
   finale : trois plafonds bougent, et c'est la suite entière qui les constate.

3. **Les trois plafonds sont re-mesurés dans le même commit**, par l'instrument du
   dépôt et **dans le worktree** — `cd "<worktree>" && npx vitest run
   skill-size-ceiling`, dont les messages d'échec portent les tailles réelles.
   ⛔ Jamais un `readdirSync` à plat écrit à la main, jamais depuis
   `$HOME/.claude` : le premier sous-mesure un dossier à sous-dossiers, le second
   mesure l'arbre d'**avant** le ticket. Les deux plafonds non concernés
   (`PLAFOND_STEPS`, `PLAFOND_CLAUDE_MD`) sont **inchangés** : le `git diff` du
   fichier de test ne montre que trois constantes modifiées, plus leurs commentaires.

4. **La substitution de D2a est constatée dans les quatre exemplaires, et l'ancienne
   forme a disparu.** ⚠️ Deux commandes, parce qu'une seule ne peut pas rougir — la
   première rend quatre lignes avant comme après le ticket :

   ```bash
   cd "<worktree>" && grep -c "s'escalade pas \*\*au titre de la portée\*\*" rules/maturation.md prompts/impl-same.md prompts/impl-cross.md prompts/reviewer.md
   cd "<worktree>" && grep -n "s'escalade pas, et sa présence" rules/maturation.md prompts/*.md
   ```

   → la première rend `1` pour chacun des quatre fichiers ; la seconde rend
   **zéro ligne**. Un exemplaire oublié se voit sur l'une ou l'autre.

5. **Les quatre bandeaux sont constatés**, un par spec :

   ```bash
   cd "<worktree>" && grep -c "Amendée par \[\[SKILL-105\]\]" specs/skill-101.md specs/skill-107.md specs/skill-86.md specs/skill-104.md
   ```

   → `1` pour chacun des quatre fichiers. Un `0` est un échec, même si `grep` sort
   en 0 sur les autres.

6. **Les trois régressions mécaniques réelles ont chacune leur test — les nommer, ne
   pas se contenter du vert global.** Un total vert ne dit pas *lesquels* ont couru,
   et ces trois-là cassent sur un ré-enroulement de ligne, sans que le texte ait
   changé de sens :
   - `sdd-reviewer-wiring-coherence.test.js`, regex **mono-ligne** sur l'ouverture du
     § Étape 6.2 (`.` ne matche pas `\n`) ;
   - `escalation-tag-position-coherence.test.js`, assertion bornée à **40
     caractères** dans la puce « Une seule contrainte de forme » ;
   - `escalation-wiring-coherence.test.js`, assertion d'unicité de la puce « hors
     équation ».

   ⚠️ **Les deux regex de jonction de SKILL-31 et SKILL-90 ne sont PAS de
   celles-là** : elles s'écrivent `\s*\n?\s*`, et `\s` matche `\n` en JS — elles
   tolèrent n'importe quelle quantité de blancs. Ne pas les annoncer comme le garde
   de l'enroulement ; elles n'en sont pas un.

   ```bash
   cd "<worktree>" && npx vitest run sdd-reviewer-wiring escalation-tag-position escalation-wiring
   ```

7. **Les mutations-témoins des cas 1 à 7 et 9 à 14** sont appliquées une à une,
   chacune constatée **rouge**, puis annulée — retour au vert vérifié. Le rapport
   final les liste avec leur résultat **réel**, jamais annoncé sans avoir été
   observé. Le cas 8 n'a pas de mutation propre : c'est une clause de non-régression,
   vérifiée par le fait que ses familles restent vertes sans avoir été touchées.

8. **Le commit est scopé** : les chemins de la **branche**, pas de la pointe —
   `git -C "<worktree>" diff --name-only main...HEAD` ne liste que des chemins du
   tableau du § Portée. ⛔ Pas `git show --stat HEAD` : il ne voit que le dernier
   commit, et le skill lui-même interdit ce raisonnement (§ Étape 6.6, « Ne le
   vérifie pas sur la pointe »). ⚠️ Pas de **compte** attendu — seule l'appartenance
   au tableau se contrôle.

## Challenge

Passe du **2026-09-04**, dosage **cas 2** (lot de 1 ticket ; signal retenu :
multi-sous-systèmes — `commands/`, `rules/`, `prompts/`, plus une gate). Deux
challengers vierges, lentilles **archi** et **sceptique**, sur la spec seule — jamais
la conversation. ~35 objections, chacune avec son issue.

### Révisions — le challenge avait raison

| # | Objection | Ce qui a été révisé |
|---|---|---|
| 1 | D3 attribue la convention du bandeau d'amendement à `commands/mature.md` § Étape 5, qui ne porte que la **supersession** (`grep -c "Amendée par" commands/mature.md` → **0**) | D3 : tableau des **deux** conventions, avec leurs formes et leurs domiciles ; le domicile de l'amendement est `specs/skill-81.md` |
| 2 | L'arbitrage invoqué (`specs/skill-101.md` objection 35 / D5bis) porte sur le bandeau de **supersession**, et D5bis écrit « ⛔ Ne pas confondre avec la convention `Amendée par` » | D3 : la citation est retirée ; le motif est redérivé du critère lui-même (condition 1 non remplie, la convention vivant dans une spec) et de la pratique de `specs/skill-107.md` § Portée |
| 3 | Contradiction frontale non signalée avec `specs/skill-86.md` § ✅ Autorisation écrite (« ⚠️ Un bandeau n'est pas un item de portée ») — la section même où le bandeau va être posé | D3 : la contradiction est nommée, sa cause écrite (un critère de supersession appliqué à un amendement), et le bandeau de skill-86 porte **deux** amendements |
| 4 | Les trois conditions cumulatives et la borne « pas une relecture » n'ont **aucun domicile** dans le découpage section par section | D1 : domicile écrit — un paragraphe `⛔` propre, entre la condition de déclenchement et la liste de contenu, ⛔ jamais dans la puce (que `elementsApres` splitte sur `;`) |
| 5 | La puce « Une seule contrainte de forme » appartient à **SKILL-64**, et `escalation-tag-position-coherence.test.js` la borne littéralement — ni l'un ni l'autre n'est au tableau | D1 + tableau + § Autorisation + § Tests cas 9 : les deux sont nommés, avec la contrainte des 40 caractères |
| 6 | La puce « hors équation » dit que la ligne de première passe « **précède immédiatement** `git status pendant la revue` » — l'insertion rend la clause fausse, et seule l'« extension » est autorisée | D1 + § Autorisation : la correction de cette clause est **nommée** comme l'une des trois retouches autorisées ; § Tests cas 6 lui donne une assertion |
| 7 | Le préambule des puces de contenu écrit « dans les **deux cas** » — un compte qui devient faux | D1 : passage à trois, écrit comme item de portée ; § Tests cas 5 |
| 8 | D2b prescrit `escaladé — E1`, ce qui **déclenche** 6.6.5, dont la source « registre » exige « pourquoi l'implémenteur ne pouvait pas le corriger » — alors que D2b dit qu'il n'y a rien à corriger ; et D1 interdit de fabriquer une escalade | D2b réécrit : le déclenchement est déclaré **voulu**, la source applicable nommée (« registre »), l'élément (c) explicité pour ce cas, l'élément (e) **omis** faute de clause fausse, et le cas exclu de la troisième source |
| 9 | La cellule est écrite dans un fichier que son exécutant ne lit jamais : l'implémenteur applique sa table « trois exceptions fermées » et retombe sur « TOUT finding est corrigé » | **D2c ajouté** : une phrase de conduite en reprise dans les deux `prompts/impl-*.md`, **hors** du bloc projeté ; § Tests cas 12 |
| 10 | La glose neuve du bloc (« son exécutant », « avant de poser le geste ») ne concerne pas le relecteur, et « rien d'autre ne change » lui interdit une glose propre | D2a : la glose est **retirée** du bloc — trois mots seulement (`au titre de la portée`), la conduite passe en D2c, chez la seule audience concernée |
| 11 | La table des régimes s'annonce exhaustive et omet l'axe `same-repo` / `cross-repo`, celui qui a forcé un régime propre à la source « registre » | D1 : cinquième ligne, avec le motif (le seul régime propre au cross-repo est déjà porté par l'élément (e)) |
| 12 | La condition 2 (« ni l'implémenteur ni toi ne pouviez le corriger ») contredit l'Étape 6.6.5 (« toi es précisément celui qui écrit ici ») | D1 : condition 2 réécrite sur l'**autorité**, pas la capacité, avec la frontière écrire/trancher |
| 13 | La ligne du § Cas d'usage typique est prescrite sans test ni vérification | § Tests cas 6 : assertion sur l'exemple, avec sa mutation propre |
| 14 | Le § Hors-scope laisse croire qu'il a balayé l'axe « comptes de sources devenus faux » alors qu'il n'en traite qu'une occurrence | § Hors-scope : la clause de l'Étape 7 dit explicitement qu'elle ne couvre qu'elle, et renvoie le préambule de 6.6.5 vers D1 |
| 15 | Rien ne garde l'identité entre l'énuméré du skill et `DISPOSITIONS` de `write.mjs` — la frontière sur laquelle repose tout le refus de la quatrième disposition | § Tests cas 14 réécrit : le test **importe** la constante et compare ; § Hors-scope le dit |
| 16 | L'effet sur la population `E1` de la télémétrie n'est pas arbitré | § Hors-scope : puce neuve, reconduit en connaissance de cause, avec sa condition de réouverture |
| 17 | `specs/skill-105.md` n'est pas au tableau, alors que les hooks et 6.6.5 y écrivent — faux positif du « arrêter et signaler » | § Portée, « Rien d'autre » : la spec du ticket n'est jamais item de son propre § Portée, constat à l'appui |
| 18 | La note « Deux « bandeaux » cohabitent » des `prompts/impl-*.md` devient incomplète : D3 fait du bandeau d'amendement une troisième famille | **D2c** : l'énumération passe à trois — sans quoi ce ticket livre le défaut exact de `SKILL-104 · E1 (finding 8)` |
| 19 | Le point témoin (`specs/skill-85.md` § D1) est **déjà** couvert par `preflight-contract-bandeau-coherence.test.js`, et n'est pas un bandeau d'arbitrage d'escalade | § Tests cas 10 : le témoin est **retiré** ; la contrainte de conception est écrite comme telle, avec le constat qu'aucune mutation-témoin ne peut la prouver aujourd'hui |
| 20 | Le **contenu** des quatre bandeaux n'est vérifié par rien : quatre bandeaux vides passent le test et le § Vérification 5 | § Tests cas 10 : `sonde`, `specRenvoi` et `corpsIntact` par ligne, plus la déixis — quatre familles d'assertions |
| 21 | Le point `specs/skill-101.md` a l'adjacence la plus dégradée (ancre = ligne de tableau) et aucun contrôle de compensation | D3 : le bandeau **nomme la ligne** ; § Tests cas 10 : la sonde inclut `mature-skill-coherence.test.js` |
| 22 | Cas 11 et 12 portaient sur la même puce, et l'« égalité de liste » n'était pas écrivable | § Tests : les deux cas sont séparés et réécrits (cas 13 sur la puce, cas 14 sur l'identité avec `write.mjs`) |
| 23 | Le cas du tag relève de `escalation-tag-position-coherence.test.js` (SKILL-64), pas de `escalation-wiring` | § Tests : le cas est **déplacé** (cas 9) dans son fichier de sujet |
| 24 | La mutation « autoriser `E3` → rouge » est inatteignable : la puce nomme déjà légitimement `E3` et `E1/E3` (piège documenté par le finding 3 de SKILL-64) | § Tests cas 9 : assertions bornées à la **phrase de la troisième source**, pas à la puce |
| 25 | « Le suffixe **prescrit** » contredit la puce, qui donne le sien « par exemple » ; et aucune mutation ne porte sur le suffixe | D1 : le suffixe est donné comme **forme déjà en usage**, seul le tag est verrouillé ; § Tests cas 9 : une mutation par assertion |
| 26 | Le cas 1 recopiait la regex de jonction de SKILL-90 — troisième texte de la même ancre, ce que SKILL-90 documente comme un défaut | § Tests cas 1 : regex bornée à l'**incrément** (seconde → troisième source), avec le motif |
| 27 | Rien ne dit que la puce neuve doit porter exactement quatre `;` — un `;` de ponctuation ferait rougir un texte conforme | D1 : la contrainte est écrite, rattachée au cas 2 |
| 28 | La commande de re-mesure part de `$HOME/.claude` — le checkout **vivant**, pas le worktree : elle rend les tailles d'**avant** | D4 + § Vérification 3 : `cd "<worktree>"`, et l'interdit écrit |
| 29 | L'instrument prescrit (`readdirSync` à plat) n'est pas l'oracle du test (`listeMdRecursive`) : il sous-mesurerait un `rules/` à sous-dossiers | D4 : l'instrument devient `npx vitest run skill-size-ceiling`, dont les messages portent les tailles ; le one-liner est retiré |
| 30 | `grep -n "s'escalade pas"` rend quatre lignes avant comme après : le § Vérification 4 ne peut pas rougir | § Vérification 4 : deux commandes, dont une qui cherche l'**ancienne** forme et doit rendre zéro |
| 31 | « elles ne tolèrent qu'un seul retour à la ligne » est **faux** : `\s*\n?\s*` tolère n'importe quel blanc, `\s` matchant `\n` | § Vérification 6 : la clause est corrigée et l'avertissement inversé — ces deux regex ne sont **pas** un garde d'enroulement |
| 32 | Les vraies régressions d'enroulement sont ailleurs : `sdd-reviewer-wiring-coherence.test.js` (regex **mono-ligne** sur le § 6.2) et l'assertion à 40 caractères de SKILL-64 | § Vérification 6 réécrit sur les **trois** vraies ; D1 nomme la contrainte du § 6.2 ; le fichier entre au tableau en non-régression |
| 33 | `git show --stat HEAD` ne voit que la pointe, alors que le skill interdit ce raisonnement et que l'ancre du dépôt est `main..HEAD` | § Vérification 8 : `git diff --name-only main...HEAD`, avec le motif |
| 34 | `require.resolve` sans `cd "<worktree>"` peut résoudre le `node_modules` d'un autre arbre | § Vérification 1 : `cd "<worktree>"` ajouté, avec la raison |
| 35 | Le constat du § Problème (`grep -n "constat d'Étape 6.6" specs/*.md`) rend **cinq** fichiers, dont cette spec elle-même : il se contredit dès qu'il est commité | § Problème : constat borné au **titre `###`** (`grep -ln "^### E1 (constat d'Étape 6.6)"`), qui rend exactement trois fichiers, avec l'avertissement |

### Défenses — l'objection est à côté, et voici pourquoi

| # | Objection | Défense |
|---|---|---|
| A | « Le bandeau de `specs/skill-101.md` ne remplit pas la condition 3 (péremption) : le compte réel est déjà écrit dans le commentaire de `mature-skill-coherence.test.js` » | **Défendu** : les trois conditions bornent la **source d'escalade**, pas les livrables de son arbitrage. L'escalade a été écrite et close ; le bandeau est la trace de l'arbitrage chez l'amendé, dont le régime est celui de D3, pas de D1. Appliquer les conditions de D1 à un bandeau reviendrait à exiger qu'un arbitrage ne laisse de trace que là où rien d'autre n'en porte |
| B | « Le régime `0 finding` ferme la source précisément là où la péremption est maximale : sans finding, il n'y a ni disposition, ni E2, ni escalade — donc rien de durable » | **Défendu, et c'est la borne la plus chère du ticket.** En `0 finding`, l'orchestrateur ne détient **rien** que la gate lui ait fait ouvrir : ni diff, ni SHA à vérifier. Tout constat y suppose d'aller lire le diff — c'est-à-dire de relire, ce que la condition 1 interdit et que le § Problème compte comme le coût du remède. Le scénario décrit (un fichier hors § Portée que la revue n'a pas vu) est un **manque de la gate**, pas de cette source ; y répondre par une source d'escalade ferait de l'Étape 6.6 la quatrième relecture. Le précédent de `specs/skill-102.md` ne contredit pas cette borne : son constat est sorti de la correction d'un finding, donc d'un ancrage réel |
| C | « Le § Hors-scope dit la leçon de `SKILL-86 · E1` capturée *hors dépôt*, et le tableau D3 prescrit de l'écrire dans le bandeau : contradiction de domicile » | **Corrigé par le fond, pas par une défense** : la leçon générale est **retirée** du bandeau de skill-86, qui ne porte plus que les deux amendements de la section qu'il touche. Le § Hors-scope le dit désormais explicitement |
| D | « D2a livre au relecteur une précision qui ne lui dit pas quoi faire : soit il ne lève rien et la cellule de D2b n'existe jamais, soit il lève et D2b répond à la question qu'il déclare non tranchée » | **Défendu** : c'est le régime voulu. La projection chez le relecteur **borne son axe 1** — elle ne lui interdit rien, elle lui dit qu'un tel fichier n'est pas un dépassement ; il reste libre de contester que le geste soit conventionnel, et c'est **cette** contestation que D2b loge. La justification que D2b prescrit (« la convention nommée ») n'est pas la réponse à l'arbitrage : c'est ce qui le rend arbitrable, exactement comme les cinq éléments d'une escalade ordinaire |
| E | « L'argument *les scinder paierait deux fois le même franchissement de plafond* ne tient pas sur D3, qui ne touche aucun fichier mesuré » | **Défendu, et l'argument est resserré dans le § Problème** : il porte sur D1 + D2, pas sur D3. D3 n'est pas dans le lot pour économiser un plafond mais parce que c'est le geste que la fermeture des quatre escalades produit — sa place est déterminée par l'arbitrage, pas par la portée |

## Escalades (D10)

### E1 (finding 6) — l'assertion de SKILL-90 sur la puce « hors équation » est vide de sens, et trois clauses de cette spec l'affirment vivante
→ Traitée par SKILL-108 (2026-09-04).

**Le finding et son type.** Finding **6** du registre de l'Étape 6.6, disposé
`escaladé — E1` par l'implémenteur. Sa moitié amont — la *cause* fausse écrite en
commentaire de test — avait été remontée séparément (finding 4) et a, elle, été
**corrigée**. Ce qui reste ici est ce qu'aucun des deux ne pouvait toucher.

**Ce que la gate a trouvé, avec ce qui le rend vrai.** L'`it()` de SKILL-90
« le bullet « hors équation » de la section 6.6 rattache lui-même sa ligne du
gabarit à `git status pendant la revue` » isole son bloc par
`section66.split(/\n(?=- )/).find((b) => /hors équation/i.test(b))`. Ce `find` ne
rend **pas** une puce : il rend le **préambule** de la section — le bloc d'indice
0, celui qui précède la première `- `, et qui porte déjà la locution dans les
lignes `… | <résumé — hors équation, Étape 6.6.5>` du gabarit du registre **ainsi
que** `git status pendant la revue`. L'assertion est donc verte quelle que soit la
mutation, y compris la suppression intégrale de la puce qu'elle prétend garder.
Constat rejouable depuis le worktree :

```bash
node -e "const fs=require('fs');const raw=fs.readFileSync('commands/sdd-run-ticket.md','utf8').replace(/\r\n/g,'\n');const s=raw.slice(raw.indexOf('## Étape 6.6 '),raw.indexOf('## Étape 6.6.5'));const b=s.split(/\n(?=- )/);console.log('indice du find :',b.findIndex(x=>/hors équation/i.test(x)),'| ce bloc commence par un tiret ?',b[0].startsWith('- '));"
```

→ `indice du find : 0 | ce bloc commence par un tiret ? false`. Mesuré le
2026-09-04 par l'orchestrateur, et **déjà vrai sur le commit parent** : la vacuité
préexiste à ce ticket, elle n'est pas née de lui.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Les deux remèdes
concevables lui sont fermés par cette spec même :

- **réparer le `find` chez SKILL-90** — le § ✅ Autorisation écrite déclare que la
  remontée des deux helpers au module est « le seul geste autorisé sur du code
  existant de ce fichier », et le § Tests cas 8 recense cette famille comme une
  non-régression **inchangée** ;
- **corriger la clause fausse** — elle vit dans la **spec** : § Portée D1
  (« `escalation-wiring-coherence.test.js` (SKILL-90) isole cette puce par
  `section66.split(…).find(…)` — un `find`, donc la **première** »), § Tests cas 6
  (« Sans elle, une seconde puce rendrait le `find` de SKILL-90 silencieusement
  ambigu ») et § Tests cas 8. L'implémenteur ne touche pas à la spec.

⚠️ **Ce n'est pas un E2, et la distinction compte.** La vacuité préexiste bien au
ticket — critère habituel du E2 — mais sa correction n'est pas « libre, puis
reportable » : elle est **interdite** par le contrat. Un ticket créé n'aurait rien
levé de cet interdit ; c'est le *quoi* qu'il faut changer, donc E1.

**Les issues possibles, non tranchées.**

1. **Amender les trois clauses de cette spec** (D1, § Tests cas 6, § Tests cas 8)
   pour dire ce que le `find` de SKILL-90 couvre réellement — rien de la puce — et
   laisser son `it()` en l'état, reconduit comme non-régression **consciemment
   vide**. Coût : une spec livrée porte une famille de test dont on sait qu'elle
   ne mesure rien.
2. **Réparer l'assertion de SKILL-90 chez elle**, par un ticket dont c'est le
   sujet : borner le `find` aux vraies puces (`/^- /`), comme le fait déjà
   `puceHorsEquation`, local à ce fichier. Coût : un ticket de plus pour une
   assertion ; bénéfice : la puce gagne enfin la couverture que son `it()` annonce
   depuis SKILL-90.
3. **Retirer l'`it()` de SKILL-90** plutôt que le réparer, la puce étant désormais
   couverte par les assertions de ce ticket (`puceHorsEquation`). Coût : on perd
   la trace de ce que SKILL-90 voulait garder, et la décision se prendrait sur un
   fichier dont ce ticket n'est pas propriétaire.
4. **Ne rien faire.** Le risque est nommé par le relecteur, et il est réel : un
   ticket ultérieur lit D1, conclut que SKILL-90 couvre la puce, et retire les
   assertions de ce ticket comme doublons — la puce perdrait alors **toute**
   couverture, sans qu'aucun test ne rougisse.

**Diagnostic de méthode — contrôle 7.** « Une clause qui énonce un fait
constatable — état du dépôt ou comportement d'une dépendance tierce — cite le
moyen de le constater : la commande […] pas sa sortie, le moyen, pour que le
lecteur le rejoue. » La clause de D1 énonce un fait parfaitement constatable — ce
que rend un `find` sur une découpe donnée — et **cite le code au lieu de la
mesure** : elle a été dérivée en lisant l'expression, jamais en l'exécutant. Les
trois lignes de constat ci-dessus l'auraient renversée en une seconde. Le contrôle
existe et couvre exactement ce cas : aucun ticket `SKILL-NN` sur la méthode n'est
requis pour refermer cette escalade.

⚠️ **Récidive à noter, parce qu'elle porte le même numéro.** `SKILL-107 · E1`,
close le 2026-09-04 par ce ticket même, portait déjà le diagnostic **contrôle 7**,
sur le même geste : une expression lue et non jouée, présentée comme un
comportement constaté.

**Arbitrage (2026-09-04).** Issue **2** retenue : **réparer l'assertion chez
SKILL-90**, en filtrant sur les vraies puces avant le `find`. Portée par
[SKILL-108](skill-108.md).

**Ce qui a décidé l'arbitrage, et qui a été mesuré avant de le rendre** — le
remède ne fait pas que documenter le défaut, il rend **vraies** les trois clauses
que cette escalade déclare fausses. Une fois le `find` borné aux blocs qui
commencent par `- `, il isole bien la puce, et cette puce contient bien la
mention attendue :

```bash
cd "$HOME/.claude" && node -e "const fs=require('fs');const raw=fs.readFileSync('commands/sdd-run-ticket.md','utf8').replace(/\r\n/g,'\n');const s=raw.slice(raw.indexOf('## Étape 6.6 '),raw.indexOf('## Étape 6.6.5'));const p=s.split(/\n(?=- )/).filter(b=>b.startsWith('- ')).find(b=>/hors équation/i.test(b));console.log('puce trouvée ?',!!p,'| mentionne « git status pendant la revue » ?',p?p.includes('git status pendant la revue'):'n/a');"
```

→ `puce trouvée ? true | mentionne « git status pendant la revue » ? true`. Mesuré
le 2026-09-04, **avant** de trancher : l'assertion réparée passe, elle ne rougit
pas. § Portée D1, § Tests cas 6 et § Tests cas 8 redeviennent donc exacts sans
qu'aucune de leurs phrases ne soit réécrite — c'est le motif de ce choix plutôt
que de l'issue 1.

**Les trois autres issues, et pourquoi elles sont écartées.** L'issue **1**
(amender les trois clauses par bandeau) devient **sans objet** sous l'issue 2 : il
n'y a plus rien à amender. L'issue **3** (retirer l'`it()`) perdrait une assertion
réelle — SKILL-90 lie la puce à `git status pendant la revue`, quand
`puceHorsEquation` (SKILL-105) lui fait couvrir les deux lignes hors registre :
deux sujets, pas un doublon. L'issue **4** (ne rien faire) laisserait se réaliser
le risque nommé ci-dessus.

⚠️ **Résidu assumé, à ne pas taire.** Le § Portée D1 cite l'expression
**d'avant** le filtre (`section66.split(…).find(…)`). Après SKILL-108, la citation
sera légèrement périmée dans sa lettre, exacte dans son fond. Aucun bandeau n'est
posé pour ce seul écart : une spec livrée est un compte rendu daté, et le geste
que ce ticket a lui-même prescrit — réparer plutôt que documenter — rend la
clause vraie.
