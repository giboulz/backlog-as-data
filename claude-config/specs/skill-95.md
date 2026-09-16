---
id: SKILL-95
title: Controle 5 : nommer le mode d emploi de l implementeur comme source d interdiction
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-09-04
---

# SKILL-95

## Problème

La § Vérification de `I18N-FIX-07` (whereismycard) prescrivait : « **`npm run build`
est à lancer explicitement** sur ce ticket ». Le mode d'emploi de l'implémenteur SDD
le lui interdit — `prompts/impl-same.md:278`, « **Aucune commande qui touche un
service live ou peut prompter.** » La clause était donc **inexécutable par
construction** : le seul comportement correct était d'escalader, ce que
l'implémenteur a fait. Coût réel : un cycle d'escalade complet (section écrite dans
la spec, commit dédié, aller-retour d'arbitrage) pour un défaut de rédaction.

Le contrôle 5 n'a pas attrapé la clause, et **ne pouvait pas** : il ne nomme qu'une
seule source de permission — le `CLAUDE.md` du dépôt visé. Un maturateur l'appliquant
à la lettre ouvre `whereismycard/CLAUDE.md`, n'y trouve rien qui interdise
`npm run build`, et écrit la clause. Le contrôle passe au vert sur une clause
impossible.

Diagnostic de l'escalade (§ « Refermer une escalade E1 » de la méthode) : **`aucun`**
— d'où ce ticket, dont l'ouverture est **exigée** par cette règle et non
discrétionnaire.

⚠️ **Ce ticket a été maturé le 2026-08-31, puis re-maturé le 2026-09-04.** Sa
substance (D1/D2) n'a pas bougé ; ses **coordonnées**, si — SKILL-97 a sorti la
méthode de `CLAUDE.md` vers `rules/maturation.md`, SKILL-100 y a laissé une
projection de **titres**, SKILL-104 et SKILL-105 ont réécrit `PLAFOND_RULES`. Les
constats ci-dessous sont ceux du **2026-09-04**, et les commandes qui les
établissent sont citées à chaque fois.

## Décision

**D1 — Étendre le contrôle 5, ne pas ajouter un huitième contrôle.** La permission
d'une commande a **deux** sources, pas une : le `CLAUDE.md` du dépôt visé **et** les
garde-fous génériques du mode d'emploi de l'implémenteur SDD (`prompts/impl-same.md`
· `prompts/impl-cross.md`, dépôt `claude-config`). Une clause de § Vérification n'est
exécutable que si les deux la permettent.

**D2 — Router, jamais interdire.** ⛔ La formulation ne doit **pas** faire qu'une
spec cesse d'exiger un build, une migration ou un contrôle en conditions réelles :
ce serait pire que le défaut corrigé — des specs qui ne vérifient plus rien en aval
du merge. Ce qui change est le **destinataire** : une vérification qui exige
réellement un service live n'est pas adressée à l'implémenteur ; la spec la range
dans une rubrique adressée à l'orchestrateur ou à l'utilisateur (« à vérifier au
déploiement »). C'est l'issue 3 de l'escalade d'`I18N-FIX-07`, généralisée.

**D3 — Le plafond rehaussé est celui de `rules/`, pas celui de `CLAUDE.md`.**
Depuis SKILL-97 le texte de la méthode ne vit plus dans `CLAUDE.md` : l'item 5 est
dans `rules/maturation.md`, et c'est donc `PLAFOND_RULES` — **non**
`PLAFOND_CLAUDE_MD` — que l'ajout fait franchir. Mesuré le 2026-09-04 : `rules/`
pèse **9343** octets (LF, un seul fichier), et
`__tests__/skill-size-ceiling-coherence.test.js:599` pose `PLAFOND_RULES = 9343` —
**marge nulle**, la convention du fichier (SKILL-93 D3). Toute ligne ajoutée fait
rougir S7 : c'est le cliquet qui fonctionne comme prévu. `PLAFOND_CLAUDE_MD`
(`13125`, l. 532) ne bouge **pas** : `CLAUDE.md` n'est pas touché (D7), et sa marge
est nulle elle aussi. La nouvelle valeur de `PLAFOND_RULES` est la **taille mesurée
après écriture**, jamais un arrondi confortable ni un chiffre écrit d'avance.
Corollaire : l'ajout reste **court**, deux à quatre lignes.

Commandes qui établissent ces trois constats :

```
node -e "const fs=require('fs'),p=require('path');let t=0;for(const f of fs.readdirSync('rules')) if(f.endsWith('.md')) t+=Buffer.byteLength(fs.readFileSync(p.join('rules',f),'utf8').replace(/\r\n/g,'\n'),'utf8');console.log(t)"
grep -n "PLAFOND_RULES = \|PLAFOND_CLAUDE_MD = " __tests__/skill-size-ceiling-coherence.test.js
```

⚠️ La mesure du test (`mesureRules`) descend dans les **sous-dossiers** de `rules/` ;
la commande ci-dessus ne le fait pas, et ne coïncide avec elle que tant que `rules/`
reste plat — ce qu'il est aujourd'hui (`maturation.md` seul). C'est `npm test` qui
fait foi, pas cette commande.

**D4 — Le comptage reste à SEPT.** L'assertion « la méthode de maturation porte SEPT
contrôles distincts » vit dans `__tests__/commands-shape-coherence.test.js:2506` et
cible `MATURATION_FILE = 'rules/maturation.md'` (l. 2145) — **pas** `CLAUDE.md`. D1
étend le texte de l'item 5 sans créer d'item : le compte est inchangé, et **aucune**
retouche de cette assertion n'est au programme. ⚠️ Un huitième contrôle, lui,
l'aurait invalidée — avec elle la contiguïté « 1 à 7 » (l. 2612), la projection de
titres L1.4d (l. 3094) et la plage « 1 à N » du rituel de diagnostic sur ses deux
porteurs : c'est une raison de plus de préférer l'extension.

**D5 — Un seul porteur, et `prompts/` n'est pas touché.** SKILL-93 D4 interdit de
dupliquer la méthode hors de son domicile. Les deux modes d'emploi restent
**inchangés** : ils se sont comportés correctement — l'interdit a joué, l'implémenteur
a escaladé plutôt que d'obéir à la spec. Le défaut est en amont, à la maturation.

**D6 — `prompts/reviewer.md:71` porte un garde-fou voisin et reste hors-scope.**
Re-grepé le 2026-09-04 :

```
grep -n "service live" prompts/impl-same.md prompts/impl-cross.md prompts/reviewer.md
```

Trois porteurs (`impl-same.md:278`, `impl-cross.md:255`, `reviewer.md:71`), dont le
relecteur. Celui-ci n'exécute **jamais** la § Vérification d'une spec — il relit un
diff. Homonymie de garde-fou, pas de régime supplémentaire à traiter : le contrôle 5
étendu ne le cite pas.

**D7 — `CLAUDE.md` ne bouge pas, parce qu'il ne porte que les TITRES.** Depuis
SKILL-100, le noyau de `CLAUDE.md` (« ### Maturation — la méthode vit dans une règle,
pas ici ») projette **une ligne par contrôle, son titre seul**, et L1.4d
(`commands-shape-coherence.test.js:3094`) compare cette liste, dans l'ordre, aux
titres extraits de la règle — la première paire de `**…**` de chaque item. Étendre le
**corps** de l'item 5 sans toucher son intitulé (« **Ouvrir le dépôt que la spec
vise.** ») laisse la projection identique : `CLAUDE.md` reste intact, et
`PLAFOND_CLAUDE_MD` avec lui. ⛔ Corollaire : si le geste devait retoucher
l'intitulé, il deviendrait un ticket à deux fichiers de plus (`CLAUDE.md` +
`PLAFOND_CLAUDE_MD`, à marge nulle) — donc il ne le retouche pas.

**D8 — Ne pas confondre l'item 5 avec `### Portée conventionnelle`.**
`rules/maturation.md:83` porte, depuis SKILL-104, une section `###` distincte
(« Portée conventionnelle : ce qu'un § Portée fermé n'a pas à énumérer »), projetée
à l'identique dans les trois `prompts/` et gardée par
`__tests__/portee-conventionnelle-coherence.test.js`. Ce ticket **ne la touche pas**.
Elle est nommée ici parce qu'elle est le voisin le plus proche du geste et qu'elle
porte, elle aussi, une liste numérotée — une extension écrite au mauvais endroit y
serait invisible des tests de la méthode et rougirait chez elle.

Constat des deux adresses :

```
grep -n "^5\. \*\*Ouvrir le dépôt\|^### Portée conventionnelle" rules/maturation.md
```

## Portée

Trois fichiers, tous dans `claude-config`.

1. **`rules/maturation.md`** — item 5 de `### Méthode de maturation`, **lignes 40 à
   46** au 2026-09-04. Y ajouter la seconde source de permission (D1) et la règle de
   routage (D2), en deux à quatre lignes (D3).
   - Ces lignes sont des **continuations indentées** de l'item 5. ⛔ Jamais une ligne
     de la forme `N. **…**` : ce motif est lu comme un titre de contrôle par le
     comptage (l. 2506), par la contiguïté (l. 2612), par la projection L1.4d
     (l. 3094) et par `titresDeControle()` de
     `__tests__/mature-skill-coherence.test.js:154`, qui l'applique au fichier
     **entier**. Aucune **ligne vide** non plus à l'intérieur de l'item :
     `extractControle` borne un item sur la première ligne vide qui n'est pas suivie
     d'une continuation indentée.
   - Les deux modes d'emploi sont nommés **avec leur dépôt** (`claude-config`), comme
     le fait déjà le chapô de `### Portée conventionnelle` : la règle est lue depuis
     n'importe quel projet, où ces chemins relatifs ne résolvent rien.
   - L'intitulé de l'item (« **Ouvrir le dépôt que la spec vise.** ») et les six
     autres items sont **inchangés** (D7).
   - ⚠️ `### Portée conventionnelle` (l. 83) n'est **pas** l'item 5 (D8).
2. **`__tests__/skill-size-ceiling-coherence.test.js`** — `PLAFOND_RULES` (l. 599)
   passe de `9343` à la taille de `rules/` **mesurée après écriture** (D3), marge
   nulle. Le rehaussement porte le bloc de commentaire daté que la convention de ce
   fichier impose sur chacun de ses plafonds : date, ticket, ce qui rentre et
   pourquoi, et la valeur d'avant. `PLAFOND_CLAUDE_MD` (l. 532) n'est pas touché.
   ⚠️ Ce rehaussement **reste dans ce § Portée** : la règle de portée conventionnelle
   (`rules/maturation.md:83`) exclut nommément « rehausser un plafond de taille » de
   ce qu'un § Portée fermé peut omettre.
3. **`__tests__/commands-shape-coherence.test.js`** — deux `it()` neufs (T1, T2) dans
   le bloc L1.4c, à côté du test du contrôle 5 (l. 2587). **Et**, dans le même
   commit, la ligne de comptage de ce bloc (l. 2218 : « Ce bloc porte donc DIX-SEPT
   `it()` déclarés, DIX-HUIT tests exécutés ») passe à **DIX-NEUF déclarés, VINGT
   exécutés** — recompté à l'écriture, pas recopié d'ici. Ce commentaire est un
   porteur de nombre, et son propre texte dit qu'un `it()` ajouté sans le mettre à
   jour est exactement le défaut que le contrôle 2 existe pour attraper.

**Inchangés, et nommés comme tels** :

- **`CLAUDE.md`** et **`PLAFOND_CLAUDE_MD`** — D7 : le noyau ne projette que les
  titres, et le titre de l'item 5 ne bouge pas.
- `prompts/impl-same.md`, `prompts/impl-cross.md` (D5), `prompts/reviewer.md` (D6).
- **`__tests__/mature-skill-coherence.test.js`** (MAT4) — il ne lit de l'item 5 que
  son titre en gras, et ses deux ancres de vie sont les titres des contrôles 1 et 6.
- **`__tests__/portee-conventionnelle-coherence.test.js`** — il n'assère, sur
  `rules/maturation.md`, que l'absence de ligne « numéro + gras » **hors** de
  `### Méthode de maturation`, et l'identité des quatre exemplaires du bloc
  canonique : une continuation indentée de l'item 5 lui est invisible.
- l'assertion « SEPT contrôles distincts » et celle de la contiguïté (D4).
- `commands/mature.md` et les autres `commands/*.md` — la méthode y est pointée,
  jamais recopiée.

## Hors-scope

- **Rendre le routage de D2 mécanique** (un test qui refuserait une § Vérification
  citant une commande interdite) : il faudrait un inventaire des commandes « live »
  par projet, qui n'existe pas. Ce ticket agit sur la méthode écrite, pas sur un
  garde-fou exécutable.
- **Amender la § Vérification d'`I18N-FIX-07`** : ce ticket est `shipped`, son
  escalade est close. Le correctif est prospectif.
- **`prompts/reviewer.md`** (D6) et **`### Portée conventionnelle`** (D8).
- **Retoucher l'intitulé de l'item 5**, donc `CLAUDE.md` (D7).

## Tests

Fichier hôte des deux tests neufs : `__tests__/commands-shape-coherence.test.js`,
bloc L1.4c, où vivent déjà les assertions de contenu des contrôles 1, 4, 5, 6 et 7.
Aucun fichier de test neuf n'est créé ; le fichier de plafonds reste réservé aux
plafonds.

1. **T1 — l'item 5 nomme la seconde source de permission.** Assertion **bornée** au
   bloc de l'item 5 par `extractControle(corps, 5)`, comme les tests existants des
   contrôles 1, 4 et 5 : une prescription qui glisserait à l'item 4 ou 6 doit rester
   détectable. Marqueur asserté : le bloc cite `impl-same.md` (et son jumeau
   cross-repo), pas seulement « le mode d'emploi » en prose. Opérande **aplati** par
   `platir` (importé de `helpers/prompt-blocks.js`, comme les assertions de contenu
   ajoutées par SKILL-94 et SKILL-96) : la prose du dépôt est enroulée à la main à
   ~78 colonnes, et une assertion sur une chaîne longue y est verte ou rouge selon
   le point de coupure. ⛔ `platir` ne touche **aucune** assertion de structure.
   **Mutation-témoin** : retirer la phrase ajoutée → rouge.
2. **T2 — l'item 5 énonce le routage, pas l'interdiction.** Même bornage, même
   aplatissement. Marqueur asserté : le bloc porte la conduite de repli — la
   vérification change de **destinataire** (orchestrateur / utilisateur, « à vérifier
   au déploiement ») — et non une formule d'interdiction sèche. Le mot
   « destinataire » est donc écrit dans l'item 5, pas seulement sous-entendu.
   **Mutation-témoin** : remplacer la phrase de routage par « ne jamais exiger de
   build dans une spec » → rouge. C'est le test qui garde D2, le risque principal du
   ticket.
3. **T3 — non-régression du contrôle 5 lui-même.** Le test existant « le contrôle 5
   nomme CLAUDE.md et package.json » (l. 2587) reste vert **sans retouche** :
   l'extension ajoute, elle ne retire aucun des deux porteurs déjà nommés.
4. **T4 — non-régression du comptage et de la structure (D4).** Restent verts **sans
   retouche** : « SEPT contrôles distincts » (l. 2506), la contiguïté « 1 à 7 »
   (l. 2612), et les deux `it()` générés de la plage « 1 à N » du rituel de
   diagnostic. Aucun item 8 n'apparaît.
5. **T5 — non-régression des projections (D7).** L1.4d (l. 3094) reste vert **sans
   toucher `CLAUDE.md`**, le titre en gras de l'item 5 étant inchangé ; les trois
   `it()` de MAT4 (`mature-skill-coherence.test.js:135`) restent verts — l'extraction
   rend toujours sept titres, les deux ancres de vie y sont, et `commands/mature.md`
   n'en recopie aucun ; le garde « aucun faux titre de contrôle » de
   `portee-conventionnelle-coherence.test.js` reste vert, l'ajout vivant **sous**
   `### Méthode de maturation`.
6. **T6 — non-régression des plafonds (D3).** S7 (`rules/`) est vert **après** mise à
   jour de `PLAFOND_RULES`, et la valeur écrite égale la taille mesurée (marge
   nulle) ; S6 (`CLAUDE.md`) est vert **sans retouche** de `PLAFOND_CLAUDE_MD` ;
   l'assertion « la liste mesurée égale le dossier » reste verte, `rules/` ne gagnant
   aucun fichier.
7. **T7 — non-régression du nombre périmé.** Aucun `.md` du dépôt, **ce fichier de
   spec compris**, ne ressuscite le nombre périmé de contrôles — le test de la
   l. 2950 l'interdit hors `specs/skill-93.md` et `specs/skill-94.md`, qui restent
   les **seules** exemptions (`EXEMPTS_CINQ_CONTROLES`, l. 2916, n'est pas allongé).

## Vérification

```
npm test
```

(`vitest run` — seul script de `package.json`, re-vérifié le 2026-09-04 par
`node -e "console.log(JSON.stringify(require('./package.json').scripts))"`.)

⚠️ **Préalable en worktree** : les worktrees de `claude-config` vivent **hors** de son
arborescence et `node_modules/` y est gitignoré — `npm install` y est donc un
prérequis explicite à `npm test`, pas un no-op. `prompts/impl-cross.md` le fait déjà
inconditionnellement ; rien à prescrire de plus ici.

La suite couvre les trois fichiers touchés et les cinq familles de non-régression du
§ Tests : aucune vérification manuelle complémentaire, et **aucune commande de cette
§ Vérification ne touche un service live** — ce qui est la moindre des choses pour ce
ticket-ci.
