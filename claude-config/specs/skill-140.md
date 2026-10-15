---
id: SKILL-140
title: Deux gardes contre les cascades d'escalade, armees sur la profondeur : challenger qui lit le porteur, inventaire du mecanisme
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-09-18
---

# SKILL-140

## Problème

Une escalade E1 fermée par un **ticket traitant** rouvre régulièrement une
escalade sur ce ticket traitant, qui en ouvre un troisième : une **cascade**. Le
constat d'ouverture, conservé en fin de fichier, en donne la forme sur
`whereismycard` ; les mesures ci-dessous, refaites à la maturation, portent sur
le dépôt que ce ticket modifie.

### Moyen de constat

Rejouable depuis `$HOME/.claude`. Il parse le marqueur **ancré** que le CLI
écrit, construit le graphe porteur → traitant, et mesure la profondeur
d'ascendance de chaque traitant :

```bash
cd "$HOME/.claude" && node -e "
const fs=require('fs'),path=require('path');
const re=/^→ Traitée par ([A-Z0-9-]+) \(\d{4}-\d{2}-\d{2}\)\.\$/;
const edges=[];
for(const f of fs.readdirSync('specs').filter(f=>f.endsWith('.md'))){
  const raw=fs.readFileSync(path.join('specs',f),'utf8');
  const id=(raw.match(/^id:\s*(.+)\$/m)||[])[1]?.trim(); if(!id)continue;
  for(const l of raw.split(/\r?\n/)){const m=l.match(re); if(m) edges.push([id,m[1]]);}
}
const liens=edges.filter(([p,t])=>p!==t);
const traitants=new Set(liens.map(([,t])=>t)), porteurs=new Set(liens.map(([p])=>p));
const parent={}; for(const [p,t] of liens)(parent[t]=parent[t]||[]).push(p);
const prof=(id,vu=new Set())=>{if(vu.has(id))return 0;vu.add(id);const ps=parent[id]||[];
  return ps.length?1+Math.max(...ps.map(p=>prof(p,vu))):0;};
console.log('specs',fs.readdirSync('specs').filter(f=>f.endsWith('.md')).length,
 '| marqueurs',edges.length,'| auto-fermés',edges.length-liens.length,
 '| traitants',traitants.size,'| maillons',[...traitants].filter(t=>porteurs.has(t)).length,
 '| profondeur>=2',[...traitants].filter(t=>prof(t)>=2).length);
"
```

### Ce qui est mesuré (2026-09-18)

| Dépôt | specs | traitants | maillons | profondeur ≥ 2 | part |
|---|---|---|---|---|---|
| `claude-config` | 140 | 48 | 23 | **23** | **16,4 %** |
| `whereismycard` | 977 | 45 | 13 | **15** | **1,5 %** |

Soit **~11×**, un ordre de grandeur — pas deux. ⚠️ Les deux colonnes de droite
comptent des **tickets**, jamais des **chaînes** : le constat d'ouverture parle
de « 11 chaînes », qui n'est pas commensurable avec ces 15. Profondeur maximale
relevée sur `claude-config` : **5**.

### Ce qui est mesuré et qui **contredit** le remède évident

Le remède évident — « forcer un challenger de plus sur tout traitant » — repose
sur l'idée que l'absence de challenge cause la re-escalade. Mesuré sur
`claude-config`, borné à l'ère où le challenge existe (l'Étape 5.5 date de
SKILL-99, donc les traitants `SKILL-100`+) :

| Traitants SKILL-100+ | n | ont re-escaladé | taux |
|---|---|---|---|
| avec une section `## Challenge` | 9 | 6 | **67 %** |
| sans | 9 | 2 | **22 %** |

Les traitants challengés ont re-escaladé **trois fois plus**. ⚠️ Cette mesure est
**confondue** : le dosage de challenge est indexé sur le risque, donc il est allé
sur les tickets durs. Elle ne prouve **pas** que le challenge nuit. Elle établit
ceci, et rien de plus : **aucune mesure observationnelle de ce backlog ne peut
soutenir « un challenger de plus réduit la cascade »**, la sélection étant plus
forte que l'effet cherché. Le constat B d'ouverture va dans le même sens
(INFRA-66 et INFRA-67 avaient **2** challengers et ont re-escaladé).

### Ce qui n'est pas mesurable

« Un ticket traitant est **toujours** un lot de 1 » est **invérifiable** : le lot
d'une passe `/mature` n'est enregistré nulle part. Seul proxy disponible, le jour
de maturation (`exec.matured`) : **45 des 48** traitants partagent leur date avec
d'autres tickets — compatible avec « même lot » comme avec « lots distincts le
même jour ». Aucune clause de ce ticket ne s'appuie sur cette prémisse.

### Les deux trous retenus

1. le **challenger vierge** ne reçoit que les specs du lot ; sans celle du
   porteur, il ne peut pas voir que le même invariant a déjà échoué une fois.
   C'est le seul mécanisme que le constat C décrit (« chaque maillon a fermé
   **un chemin** d'un invariant ; l'inventaire n'a jamais été écrit une fois »)
   et le seul qui n'ait **jamais été essayé** — ni INFRA-66 ni INFRA-67 n'avaient
   la spec de leur porteur ;
2. rien ne **compte** la profondeur, donc rien n'arrête la fuite en avant quand
   trois maillons se suivent.

⛔ Le troisième trou du constat d'ouverture — « le dosage est indexé sur la
taille du lot, un traitant est donc toujours au dosage le plus faible » — n'est
**pas** retenu comme tel : voir D2.

## Décision

⚠️ **Le titre a changé avec l'arbitrage.** Le ticket a été ouvert sur « trois
gardes … dosage indexé sur l'origine » ; D2 en écarte une et réindexe sur la
profondeur, le ticket en livre **deux**. Le titre a donc été repris **par
l'outil** (`set <ID> title=…`), jamais par une édition du frontmatter.

**D1 — Une seule sonde, à l'Étape 1, sert les deux gardes.** L'origine et la
profondeur d'un ticket sont **calculables** : le CLI écrit un marqueur de forme
fixe. Pour chaque id du lot, après `preflight resolve`, `/mature` constate dans
`<RACINE_CIBLE>`.

⛔ **L'instrument est `node -e`, jamais `grep`**, pour trois raisons cumulées et
toutes constatables : le shell par défaut est **PowerShell**, où `grep` n'existe
pas (raison pour laquelle tout le reste du skill passe déjà par `node -e`) ; un
motif ancré en `$` ne matche pas un fichier **CRLF**, or ce skill est générique
et son dépôt cible est arbitraire (`whereismycard/.gitattributes` dit
explicitement ne pas toucher l'EOL des specs legacy) ; et `grep` rend **1** quand
il ne trouve rien et **2** quand le chemin n'existe pas, deux cas qu'une sortie
vide ne distingue pas.

La sonde rend une liste de **chemins absolus**, normalisés comme
`absoluteSpecPath` l'est déjà, puis :

1. **retirer d'abord la spec du ticket lui-même** du résultat (comparaison sur
   chemins normalisés des deux côtés) ;
2. **ce qui reste est vide** → origine **ordinaire** ;
3. **ce qui reste n'est pas vide** → origine **traitant** ; chaque chemin est une
   `<CHEMIN_SPEC_PORTEUR>`.

⛔ Le cas **mixte** — la propre spec du ticket **et** d'autres — est le cas
**courant**, pas un cas limite : mesuré, `SKILL-50` → {skill-44, skill-49,
skill-50}, `SKILL-127` → {skill-121, skill-127}, `SKILL-53` → {skill-28,
skill-53}. C'est le retrait préalable de l'étape 1 qui l'absorbe, et c'est
pourquoi il n'y a pas de quatrième issue.

⛔ Le motif est **ancré** (ligne entière, date comprise), jamais une
sous-chaîne : une spec qui **cite** un marqueur dans sa prose — ce fichier-ci en
cite un — deviendrait sinon un faux porteur.

⛔ **Un échec de sonde n'est pas une origine ordinaire.** Si `<RACINE_CIBLE>` n'a
pas de `specs/`, ou si la lecture échoue, la sonde **stoppe le lot** en le
disant. Sans cela, les deux gardes s'éteindraient en silence — le mode d'échec
exact que D6 existe pour fermer.

**D2 — Le plancher de dosage est armé sur la PROFONDEUR, pas sur l'origine.** La
garde du constat d'ouverture (« tout traitant passe au minimum en cas 1 ») est
**écartée** : elle pèse 48 tickets sur ce dépôt, pour un bénéfice que le
§ Problème montre non mesurable et que le constat B contredit. Retenu à la place,
**le même prédicat que la garde D4** :

> **À profondeur ≥ 2 sauts, le cas 0 est interdit.** Le tableau de l'Étape 5.5
> rend son cas comme aujourd'hui, indexé sur la taille du lot ; le plancher le
> relève à **1** s'il valait 0, et ne fait rien sinon.

Population : **23** tickets sur l'historique de ce dépôt au lieu de 48. Un seul
prédicat, partagé par les deux gardes — donc **une** règle, jamais deux critères
à composer sur la même frontière. Sur un **lot**, le plancher est celui du ticket
le plus profond : le dosage est une décision de lot, la profondeur une propriété
de ticket.

Ce que ce choix **abandonne**, sans l'enjoliver : la cascade n'est plus attrapée
au 2ᵉ maillon, seulement au 3ᵉ. Sur les quatre chaînes de 4 maillons du constat
d'ouverture, la garde écartée aurait armé sur les maillons 2-3-4, celle-ci sur
3-4. On paie un maillon de retard pour ne pas payer 25 spawns et un réarmement de
gate sur une hypothèse invérifiable.

**D3 — Garde 1 : le challenger d'un traitant reçoit aussi la spec du porteur.**
Le template figé gagne une ligne, alimentée par `<CHEMINS_SPECS_PORTEUSES>` (les
`<CHEMIN_SPEC_PORTEUR>` de tout le lot), et la mission gagne un point : *le même
invariant a-t-il déjà échoué chez le porteur, et la spec du lot ferme-t-elle un
chemin de plus, ou le mécanisme ?* Quand le lot n'a aucun porteur, la ligne et le
point **ne sont pas émis** — un template qui nomme un chemin vide dirait qu'un
porteur a été lu.

⚠️ **Cette garde ne crée aucun challenger ; elle enrichit celui qui existe.** Sa
portée utile est donc exactement celle des passes où un challenger est spawné —
et à profondeur ≥ 2, le plancher D2 en garantit un. C'est la raison pour laquelle
D2 et D3 se tiennent : la première crée le lecteur, la seconde lui donne à lire.

⚠️ **La barrière n'est pas entamée.** Un fichier de spec n'est pas un
transcript : le challenger reste vierge de la conversation de maturation, il lit
un artefact versionné de plus. C'est la même nature de source que
`<CHEMINS_SPECS>`.

⛔ Deux clauses de l'Étape 5.5 deviennent **fausses** et sont amendées avec :
« Chaque challenger ne reçoit **que** : les chemins des specs du lot, la racine
projet et sa lentille », et « Recopie le template figé ci-dessous, **verbatim**,
placeholders substitués — **rien d'autre** ». La seconde admet désormais
l'omission conditionnelle de la ligne porteuse, et **elle seule**.

**D4 — Garde 2 : à profondeur ≥ 2, une `## Inventaire` avant le geste local.**
La profondeur se constate en **rejouant la sonde D1 au plus deux fois** : deux
sauts suffisent à répondre « la chaîne fait-elle ≥ 3 maillons ? », et la borne
rend la marche insensible aux cycles. Deux points que la sonde seule ne donne
pas, et qui sont donc prescrits :

- la sonde consomme un **id** et rend des **chemins** : l'id du porteur se lit
  dans le champ `id:` du frontmatter de `<CHEMIN_SPEC_PORTEUR>`, jamais déduit du
  nom de fichier ;
- avec **plusieurs** porteurs, la profondeur est le **maximum** sur les branches.

Quand le seuil est atteint :

- l'Étape 5 rédige une section **`## Inventaire`** — le **mécanisme**, **tous ses
  chemins**, **ce qui est fermé** et **ce qui ne l'est pas** — **appendue en fin
  de corps**, comme `## Escalades (D10)` et `## Challenge`, mais **rédigée avant**
  que le § Portée soit écrit. L'ordre d'écriture est la garde ; la position dans
  le fichier suit la convention existante, et ces deux choses ne sont pas la même ;
- le § Portée qui suit **couvre** les chemins ouverts, ou **nomme** ceux qu'il
  laisse ouverts ;
- le **bandeau** du § Récap gagne une ligne `Profondeur`, et la gate arme un
  **signal (vi)**.

⚠️ **Le « même sujet » n'est pas calculé, et c'est délibéré.** Aucun prédicat
mécanique ne distingue trois maillons sur un même mécanisme de trois maillons
sans rapport, et la mesure du § Problème montre qu'à 16,4 % du dépôt une garde
purement calculée punirait le cas nominal. Régime retenu : **armer sur le calcul,
relâcher par l'écrit** — si la chaîne porte sur des sujets étrangers,
`## Inventaire` le dit en une ligne et le § Portée reprend son cours.

⛔ La rédaction de `## Inventaire` ne **recopie** aucun titre de contrôle de
`rules/maturation.md` : `__tests__/mature-skill-coherence.test.js` (MAT4) rougit
sur la reprise littérale d'un titre de contrôle dans un fichier de `commands/`.
Le geste prescrit est **voisin** du contrôle 3, il ne le cite pas.

**D5 — Les deux gardes ne créent aucun arrêt nouveau.** Le signal (vi) rejoint la
**liste fermée** de la gate (qui passe de cinq à six) plutôt que de créer un arrêt
propre ; et l'écriture de `## Inventaire` se range sous la mutation n° 4 déjà
énumérée (« les écritures de corps de spec »), de sorte que l'énumération reste à
**cinq** mutations et que le mot littéral « cinq » n'est pas touché.

> ⚠️ **Supersédé par SKILL-141** — **borné au COMPTE de la liste** (« qui passe
> de cinq à six ») : `(ii)` `parked/wont`, `(iii)` `escalades hors lot` et `(v)`
> `lot non énuméré` l'ont quittée, et plus aucun écrit ne fige ce nombre — le
> mot-compte se **dérive** des entrées réellement présentes. Reste vivant,
> intégralement : `(vi)` lui-même, son appartenance à la liste **fermée** plutôt
> qu'à un arrêt propre, les labels romains **non** renumérotés, et l'énumération
> des **cinq** mutations, que SKILL-141 ne touche pas non plus.

> ⚠️ **Supersédé par SKILL-142** — **borné à l'appartenance de `(vi)` à la liste
> fermée**, y compris le ⚠️ ci-dessous qui borne ce que « oui » y achète : le
> signal est **démoté**, et la liste fermée ne porte plus que `(i)` et `(iv)`.
> ⛔ L'**intention** de D5 n'est pas renversée, elle est satisfaite **sans lui** :
> à `2+` le plancher de l'Étape 5.5 relève le dosage, donc `(iv)` était armé
> partout où `(vi)` l'était — la démotion ne retire **aucun** arrêt, elle retire
> une ligne d'un bloc déjà rendu. Restent vivants : « les deux gardes ne créent
> aucun arrêt nouveau », les labels romains **non** renumérotés, l'énumération
> des **cinq** mutations, et la ligne `Profondeur` du bandeau — qui reste le seul
> endroit où la profondeur se constate, pour le plancher comme pour la
> `## Inventaire`.

⚠️ **Ce que (vi) achète est borné à ce qui est observable quand la question est
posée.** La gate est rendue **avant** toute mutation ; `## Inventaire` s'écrit
après. « Oui » n'approuve donc **pas** un contenu — il approuve que **la passe
rédigera une `## Inventaire`**, et n'autorise pas à la sauter. Le fait sur lequel
(vi) arme, lui, est rendu visible **dans le bandeau** (ligne `Profondeur` :
nombre de sauts et chaîne), pas dans la gate : sans cette ligne, l'utilisateur
répondrait à un fait qu'il ne peut pas constater.

**D6 — La garde de dérive s'exerce sur l'ÉCRIVAIN, et par exécution.** Les deux
gardes reposent sur une chaîne dont le format est **possédé par un autre dépôt**
(`backlog-cli`, qui produit le bundle). Or le bundle porte **deux** littéraux
distincts, et un test textuel se tromperait de cible :

```bash
cd "$HOME/.claude" && grep -n "CLOSURE_RE = \|Trait\\\\xE9e par" tools/backlog/backlog.mjs
```

— le **lecteur** (`CLOSURE_RE = /^→ Traitée par …/`) et l'**écrivain**
(`` `→ Trait\xE9e par ${opts.by} (${opts.date}).` ``, échappé par le
bundler, donc **invisible** à un `grep "Traitée par"`). La sonde D1 lit ce que le
CLI **écrit**.

Le verrou est donc **exécutable, pas textuel** : un test dédié monte une fixture
de projet backlog minimale (un `backlog.json`, un `specs/` avec une spec portant
une escalade ouverte) dans un dossier temporaire, y lance réellement
`escalations close` par le bundle commité, relit la ligne produite, et asserte
que le motif prescrit par `commands/mature.md` l'accepte. Sans cela, un
renommage côté écrivain laisse le test vert et éteint les deux gardes en
silence.

**D7 — Séquencement : après SKILL-139.** SKILL-139 (`maturing` au 2026-09-18) est
lui-même le traitant des deux E1 de SKILL-134 ; il réécrit le signal (iv) de
cette même gate et le même fichier de test. Constat :
`grep -n "signal (iv)" specs/skill-139.md`. Les deux tickets ne se traitent pas
en parallèle ; SKILL-140 se pose **sur** l'état que SKILL-139 laisse. Le choix D2
réduit aussi le frottement entre eux : le plancher n'arme que sur 23 tickets
(16 %), pas sur les 48 traitants (34 %), et sur la classe où un arrêt se défend.

**D8 — Deux angles morts, écrits plutôt que tus.**

- **Porteur cross-repo.** La sonde est bornée à `<RACINE_CIBLE>/specs`. Ce n'est
  pas une limite théorique : mesuré, `whereismycard/specs/onboard-03.md` et
  `whereismycard/specs/perf-cpu-07.md` portent `→ Traitée par SKILL-94` et
  `→ Traitée par SKILL-96` — deux traitants dont le porteur vit dans un **autre**
  dépôt que celui où le ticket est maturé (`$HOME/.claude`), soit **2 des 73**
  marqueurs de ce dépôt. Pour eux, les deux gardes ne s'arment jamais.
- **Le `SKILL-NN` du régime (d).** Ouvert par la gate de fermeture quand le
  diagnostic vaut `aucun`, il est **cité** dans la ligne de diagnostic, jamais
  passé en `--by` : il ne porte donc aucun marqueur et reste « ordinaire »,
  bien qu'il soit rédigé dans le même état de conviction qu'un traitant.

## Portée

Dépôt : `claude-config` (`$HOME/.claude`). **Quatre fichiers**, dont un neuf.

**1. `commands/mature.md` — § Substitutions.** Trois placeholders ajoutés :
`<CHEMIN_SPEC_PORTEUR>` (le chemin **absolu** de la spec d'un porteur),
`<CHEMINS_SPECS_PORTEUSES>` (leur ensemble pour tout le lot) et `<PROFONDEUR>`
(le nombre de sauts, 0, 1 ou 2+). Forme des trous existants : aucune valeur par
défaut, résolu avant exécution.

⛔ **Chacun doit avoir un site d'usage hors de sa déclaration**, sans quoi
`__tests__/commands-shape-coherence.test.js` rougit (« toute substitution
déclarée apparaît au moins une fois hors de sa déclaration ») : `<CHEMIN_SPEC_PORTEUR>`
à l'Étape 1, `<CHEMINS_SPECS_PORTEUSES>` dans le template de l'Étape 5.5,
`<PROFONDEUR>` dans la ligne `Profondeur` du bandeau. Un quatrième token
(`<ORIGINE>`) a été écarté pour cette raison : aucun site ne l'emploie.

**2. `commands/mature.md` — § Étape 1 « Constituer le lot ».** La sonde D1 y est
écrite, recopiable, en `node -e`, **après** la résolution de `<RACINE_CIBLE>`
(elle s'exécute dans le dépôt cible, jamais dans celui de la session) et
**avant** l'affichage du lot. Y figurent : le retrait préalable de la propre spec
du ticket, les deux issues qui restent, la justification de l'ancrage, le refus
de confondre échec et vide, la marche de profondeur bornée à deux sauts, la
lecture de l'`id:` du frontmatter pour passer d'un chemin au ticket suivant, et
le `max` sur branches multiples. Les deux angles morts de D8 y sont écrits.

**3. `commands/mature.md` — § Étape 5 « Maturer ».** Le régime `## Inventaire`
(D4) : prédicat (profondeur ≥ 2), quatre contenus énumérés, position (appendue en
fin de corps) distinguée de l'ordre d'écriture (avant le § Portée), clause de
relâchement, et l'interdit de recopie d'un titre de contrôle. Comme les autres
écritures de cette étape, elle attend le rendu du bandeau et, quand la gate est
armée, la réponse à cette gate.

**4. `commands/mature.md` — § Étape 5.5 « Challenge (dosage puis spawn) ».**
- le **plancher** D2 est écrit en une règle, immédiatement sous le tableau ;
- la **ligne du cas 0** du tableau **renvoie** à ce plancher (elle ne le redit
  pas) ; les lignes des cas 1, 2 et 3 gardent leurs déclencheurs actuels ;
- le **template figé** gagne la ligne `<CHEMINS_SPECS_PORTEUSES>` et le point de
  mission de D3, tous deux **conditionnels** à l'existence d'un porteur ;
- les **deux clauses rendues fausses** par D3 (« ne reçoit **que** … » et
  « verbatim … **rien d'autre** ») sont amendées ;
- la ligne `Challenge` du bandeau nomme le plancher dans ses `signaux` quand il
  s'applique.

⛔ Ce qui **ne** change **pas** : le spawn groupé en un seul message,
`run_in_background: false`, l'absence d'attente de notification, le renvoi à
`specs/skill-34.md`, l'interdit de transcript, l'exigence qu'une spec se tienne
seule, et les trois sections d'un ticket `bug` attaquées par le template.

**5. `commands/mature.md` — § Récap avant effets de bord.**
- le **bandeau** gagne une ligne `Profondeur : <PROFONDEUR> saut(s)` avec la
  chaîne porteuse quand elle existe ;
- la gate gagne `(vi) profondeur d'escalade — …`, et « **Cinq** signaux l'arment »
  devient « **Six** » ;
- la liste « Ce qu'« oui » autorise » gagne sa puce **(vi)**, bornée à ce qui est
  observable au moment de la question (D5) : « oui » autorise que la passe
  **rédige** une `## Inventaire`, et n'autorise pas à la sauter ;
- l'énumération des mutations reste à **cinq** : `## Inventaire` est nommée
  **dans** l'item 4, jamais comme un sixième item.

> ⚠️ **Supersédé par SKILL-142** — **borné aux deux puces de la gate** : la ligne
> `(vi) profondeur d'escalade — …` et la puce **(vi)** de « Ce qu'« oui »
> autorise » sont **retirées**, et le mot-compte de la phrase d'ouverture se
> **dérive** (il ne vaut plus « Six »). Restent vivantes, intactes : la ligne
> `Profondeur` du bandeau (première puce) et l'énumération des **cinq**
> mutations (dernière puce).

**6. `__tests__/mature-skill-coherence.test.js`.** Famille neuve (sonde D1,
plancher D2, template D3, régime `## Inventaire` D4) ; famille **MAT15 amendée**
sur la seule moitié qui la concerne — `## Inventaire` nommée dans l'item 4 —, le
compte des mutations et le mot-compte « cinq » restant chez elle, à leur domicile
actuel ; famille **MAT25 amendée** (son titre et son commentaire disent
« indexés sur la taille du LOT », ce que le plancher rend incomplet). Les
assertions existantes de MAT25 restent **vertes et inchangées** : le plancher
s'écrit hors du tableau, et le cas 0 conserve son « lot de ».

**7. `__tests__/recap-bandeau-gate-coherence.test.js` — famille R2 amendée.**
`SIGNAUX_MATURE` passe à six paires, avec la clé ancrée du signal (vi) ; le titre
du `it` (« les **CINQ** signaux de D2 et aucun autre ») et le commentaire de
mutation-témoin n° 2 (« ajouter un **sixième** signal ») sont corrigés — sans
quoi le fichier décrirait un état qu'il n'asserte plus. La fermeture de la liste
(`attendreSignaux`, égalité d'ensembles) est **conservée**.

> ⚠️ **Supersédé par SKILL-141** — **borné au COMPTE et à la FORME de ses
> assertions** : `SIGNAUX_MATURE` ne vaut plus six paires, et ni le titre du
> `it` ni le commentaire de mutation-témoin n° 2 n'écrivent plus un compte à la
> main — ils le **dérivent** de la constante (mot-compte pour le titre, ordinal
> **suivant** pour le témoin). Reste vivant : la clé ancrée de `(vi)`, et la
> fermeture de la liste (`attendreSignaux`, égalité d'ensembles).

> ⚠️ **Supersédé par SKILL-142** — **borné à la clé ancrée de `(vi)`**, que le
> bandeau ci-dessus déclarait encore vivante : le signal est **démoté**, son
> entrée quitte `SIGNAUX_MATURE`, et R140.4 (« la puce (vi) est bornée à
> l'observable ») est **retirée** faute de sujet. Reste vivant : la fermeture de
> la liste (`attendreSignaux`, égalité d'ensembles), et la DÉRIVATION du titre
> de `it` comme du témoin, qui absorbe ce changement de compte sans retouche.

**8. `__tests__/marqueur-fermeture-coherence.test.js` — fichier neuf.** Nommé
d'après son **sujet**, jamais d'après ce ticket, et en `*-coherence.test.js` sous
`__tests__/` — les deux moitiés qu'exige la garde de symétrie de
`__tests__/test-selection-coherence.test.js`. Il porte la garde de dérive D6, par
exécution du bundle sur fixture, et rien d'autre.

⛔ **Hors § Portée par convention** (`rules/maturation.md`, § « Portée
conventionnelle ») : le **bandeau de supersession** posé dans `specs/skill-134.md`.
⚠️ Il y a **deux** sites, pas un — `grep -rn "cinq signaux\|CINQ signaux" specs/skill-134.md`
rend sa **§ Tests** en plus de sa décision : la convention s'applique aux deux,
sans quoi une clause périmée survit dans le fichier même qu'on supersède.

## Hors-scope

- **La garde « tout traitant passe au minimum en cas 1 »** du constat
  d'ouverture. Écartée, pas reportée : le § Problème mesure qu'elle pèse 48
  tickets ici pour un bénéfice non mesurable, et D2 lui substitue le seuil de
  profondeur. Rouvrir cette option demanderait une mesure que ce backlog ne peut
  pas produire (le lot n'est pas enregistré).
- **Toute modification de `backlog-cli`** — verbe `escalations chain`, drapeau
  `--depth`, exposition du graphe par le CLI. Les deux gardes se satisfont d'une
  sonde `node` sur un marqueur ancré dont le format est verrouillé par D6. Rien
  dans ce ticket n'attend ce verbe pour fonctionner.
- **Les deux angles morts de D8** (porteur cross-repo, `SKILL-NN` du régime (d)).
  Écrits dans le skill, non corrigés ici. Le premier est chiffré : 2 marqueurs
  sur 73 dans `whereismycard`.
- **La détection du « même sujet ».** D4 tranche : armer sur le calcul, relâcher
  par l'écrit. Aucun classifieur, aucune heuristique de similarité.
- **Le dosage de revue (`--review`) de `/sdd-run-ticket`.** Ce ticket ne touche
  que le dosage de **challenge** de `/mature` ; `commands/backlog.md` garde le
  domicile de « quand choisir `deep` ».
- **Les plafonds de taille.** `commands/mature.md` n'est pas sous plafond.
  Constat :
  `grep -n "^const PLAFOND_[A-Z_]* =\|^const [A-Z_]*FILE = " __tests__/skill-size-ceiling-coherence.test.js`
  rend `commands/sdd-run-ticket.md` et cinq constantes dont les périmètres
  (`CLAUDE.md`, `prompts/`, `steps/`, `rules/`) se lisent à leur site de
  définition — `commands/mature.md` n'y figure pas. Aucun plafond à re-mesurer,
  aucun à poser.
- **`rules/maturation.md`.** Non amendée : ce ticket ajoute des gardes au
  **skill**, pas un huitième contrôle à la méthode. Son plafond reste intact.
- **Les chaînes déjà closes.** Aucune reprise rétroactive, aucune `## Inventaire`
  posée a posteriori.

## Tests

Trois fichiers, tous en `__tests__/**/*-coherence.test.js`. **Chaque cas** nomme
en commentaire la mutation qui doit le faire rougir — y compris les cas de
non-régression, dont le témoin est la suppression de l'assertion protégée.

**`__tests__/mature-skill-coherence.test.js`**

1. **§ Étape 1 porte la sonde, en `node`, jamais en `grep`.** ⚠️ Témoin :
   remplacer le bloc par un `grep` → rouge.
2. **§ Étape 1 justifie l'instrument par ses trois motifs** (PowerShell, CRLF,
   code de sortie). Une assertion par motif. ⚠️ Témoin : retirer le motif CRLF →
   rouge.
3. **Le motif de la sonde est ancré** sur la ligne entière, date comprise. ⚠️
   Témoin : désancrer → rouge.
4. **§ Étape 1 prescrit le retrait préalable de la propre spec du ticket**, et
   nomme le cas mixte. ⚠️ Témoin : supprimer le retrait → rouge.
5. **§ Étape 1 énumère les DEUX issues restantes** (vide → ordinaire ; non vide →
   traitant). Une assertion par issue. ⚠️ Témoin : en retirer une → rouge.
6. **§ Étape 1 distingue échec de sonde et origine ordinaire**, et stoppe le lot
   sur échec. ⚠️ Témoin : remplacer le stop par un repli « ordinaire » → rouge.
7. **§ Étape 1 borne la marche de profondeur à deux sauts.** ⚠️ Témoin : marche
   non bornée → rouge.
8. **§ Étape 1 prescrit la lecture de l'`id:` du frontmatter** pour passer d'un
   chemin au ticket suivant. ⚠️ Témoin : déduire l'id du nom de fichier → rouge.
9. **§ Étape 1 prescrit le `max` sur branches multiples.** ⚠️ Témoin : « la
   première branche » → rouge.
10. **§ Étape 1 écrit les deux angles morts de D8**, celui du cross-repo avec son
    chiffre. Une assertion par angle mort. ⚠️ Témoin : supprimer l'angle mort du
    régime (d) → rouge.
11. **§ Étape 5.5 arme le plancher sur la PROFONDEUR ≥ 2, pas sur l'origine.** ⚠️
    Témoin : réécrire le déclencheur en « origine traitant » → rouge. C'est
    l'assertion qui grave l'arbitrage D2.
12. **§ Étape 5.5 écrit le plancher en UNE règle** (« le cas 0 est interdit ;
    relevé à 1 s'il valait 0 »), et la ligne du cas 0 y **renvoie** au lieu de le
    redire. ⚠️ Témoin : rétablir la ligne du cas 0 sans renvoi → rouge.
13. **§ Étape 5.5 dit que le plancher d'un LOT est celui du ticket le plus
    profond.** ⚠️ Témoin : supprimer la clause → rouge (le quantificateur
    manquant est le trou d'origine).
14. **§ Étape 5.5 : le template nomme `<CHEMINS_SPECS_PORTEUSES>`** et son point
    de mission. ⚠️ Témoin : retirer la ligne → rouge.
15. **§ Étape 5.5 : la ligne porteuse du template est CONDITIONNELLE.** ⚠️
    Témoin : la rendre inconditionnelle → rouge.
16. **§ Étape 5.5 : les deux clauses rendues fausses par D3 sont amendées** — ni
    « ne reçoit que … » fermé sur trois éléments, ni « verbatim … rien d'autre »
    sans son exception. Une assertion par clause. ⚠️ Témoin : rétablir l'une des
    deux formes actuelles → rouge.
17. **§ Étape 5.5 : la barrière est préservée.** Les assertions de MAT24/MAT27
    (interdit du transcript, absence de « voici le contexte », « se tenir
    seule », les trois sections d'un ticket `bug`) rejouées explicitement contre
    la section amendée. ⚠️ Témoin : supprimer ce cas → la régression de barrière
    redevient invisible.
18. **§ Étape 5 porte le régime `## Inventaire`** sur le prédicat profondeur ≥ 2
    et énumère ses **quatre** contenus. Une assertion par contenu. ⚠️ Témoin :
    retirer « ce qui ne l'est pas » → rouge.
19. **§ Étape 5 distingue la POSITION (appendue en fin de corps) de l'ORDRE
    (rédigée avant le § Portée).** ⚠️ Témoin : fusionner les deux en « insérée
    avant le § Portée » → rouge.
20. **§ Étape 5 porte la clause de relâchement** (sujets étrangers → une ligne).
    ⚠️ Témoin : la supprimer → rouge : sans elle la garde punit le cas nominal.
21. **§ Étape 5 interdit la recopie d'un titre de contrôle de la méthode**, et
    **MAT4 est rejouée** contre la section amendée. ⚠️ Témoin : recopier le titre
    du contrôle 3 → rouge (MAT4).
22. **MAT15 amendée — `## Inventaire` est nommée DANS l'item 4 du récap**, jamais
    comme sixième item ; le compte « cinq » et l'énumération restent à cinq. ⚠️
    Témoin : promouvoir `## Inventaire` en sixième item → rouge.
23. **MAT25 amendée — le titre et le commentaire de la famille nomment le
    plancher** en plus de la taille du lot. ⚠️ Témoin : rétablir « indexés sur la
    taille du LOT » seul → rouge.
24. **MAT25 — ses assertions existantes restent vertes**, rejouées et non
    supposées : les quatre lignes de cas présentes, « lot de » présent, « tickets
    de l'épic » absent, « 3 à 5 », ligne du cas 3 sans « cas 2 » ni qualificatif
    de dépendance. ⚠️ Témoin : supprimer ce cas → une régression de MAT25
    introduite par l'amendement 23 passerait inaperçue.

**`__tests__/recap-bandeau-gate-coherence.test.js`**

25. **La gate porte EXACTEMENT six signaux**, `(vi)` compris, clé ancrée,
    `attendreSignaux` et l'égalité d'ensembles conservés. ⚠️ Témoin 1 : retirer
    l'un des six → rouge. ⚠️ Témoin 2 : ajouter un **septième**, ou élargir la
    clé de (vi) → rouge.

    > ⚠️ **Supersédé par SKILL-141** — **borné au COMPTE** (« EXACTEMENT six »,
    > « l'un des six », le témoin 2 qui vise « un **septième** ») : `(ii)`,
    > `(iii)` et `(v)` ont quitté la liste, et le témoin 2 vise désormais
    > l'ordinal **suivant**, dérivé de `SIGNAUX_MATURE`. Reste vivant : `(vi)`
    > dans la liste, sa clé ancrée, `attendreSignaux` et l'égalité d'ensembles.

    > ⚠️ **Supersédé par SKILL-142** — **borné à la présence de `(vi)`** : le
    > signal est **démoté**, son entrée quitte `SIGNAUX_MATURE`, et sa clé
    > ancrée n'a plus d'objet. Reste vivant : `attendreSignaux`, l'égalité
    > d'ensembles, et la clé ancrée de `(iv)`.
26. **Le titre du `it` et le commentaire de témoin de R2 disent « six ».**
    Assertion sur le **texte du fichier de test**, pas sur son exécution. ⚠️
    Témoin : rétablir « CINQ » dans le titre → rouge.

    > ⚠️ **Supersédé par SKILL-141** — **borné au littéral « six »** : le titre
    > du `it` et la mutation-témoin de R2 ne nomment plus de compte écrit à la
    > main, ils le **dérivent** de `SIGNAUX_MATURE`. Reste vivant : l'assertion
    > porte bien sur le **texte du fichier de test**, pas sur son exécution.

    > ⚠️ **Supersédé par SKILL-142** — **borné à la VALEUR que ces deux textes
    > dérivent** : la démotion de `(vi)` la change une fois de plus (le titre
    > annonce désormais deux signaux, le témoin en vise un de plus que la liste).
    > ⛔ C'est la dérivation livrée par SKILL-141 qui l'absorbe **sans retouche** :
    > un lecteur qui « réparerait » ces textes en y réécrivant un compte en dur
    > la casserait. Reste vivant : l'assertion porte sur le **texte du fichier de
    > test**, pas sur son exécution.
27. **`commands/mature.md` dit « Six signaux l'arment »** — le mot-compte
    littéral, distinct de l'égalité d'ensembles. ⚠️ Témoin : laisser « Cinq » →
    rouge.

    > ⚠️ **Supersédé par SKILL-141** — **borné à la forme LITTÉRALE de
    > l'assertion** : le mot-compte de la phrase d'ouverture est désormais
    > comparé au nombre d'entrées **comptées dans le bloc de gate**, jamais à un
    > littéral. ⛔ « Réparer » ce test en y réécrivant un mot en dur casserait la
    > dérivation qu'exige le § Tests 3 de [SKILL-141](skill-141.md) — c'est elle
    > qui rend l'ordre de livraison entre les deux tickets sans conséquence.
    > Reste vivant : le mot-compte du skill **est** asserté, et distinctement de
    > l'égalité d'ensembles.

    > ⚠️ **Supersédé par SKILL-142** — **borné à la VALEUR du mot-compte** : la
    > démotion de `(vi)` la fait passer de « Six » à « Deux », et la dérivation
    > livrée par SKILL-141 l'absorbe **sans retouche** du test. Reste vivant : le
    > mot-compte du skill **est** asserté, distinctement de l'égalité
    > d'ensembles.
28. **Le bandeau porte une ligne `Profondeur`**, et elle n'est pas
    interrogative. ⚠️ Témoin : supprimer la ligne → rouge : (vi) armerait sur un
    fait que l'utilisateur ne peut pas constater.

    > ⚠️ **Supersédé par SKILL-142** — **borné au MOTIF du témoin**, jamais à
    > l'assertion : `(vi)` est **démoté** et n'arme plus rien. La ligne
    > `Profondeur`, elle, **reste due** — hors-scope actif — et son motif est
    > désormais le **plancher** de dosage (Étape 5.5) et le régime
    > `## Inventaire` (Étape 5), qui s'arment tous deux sur la profondeur qu'elle
    > est seule à rendre constatable.
29. **La puce (vi) est bornée à l'observable** : elle dit que « oui » autorise
    que la passe **rédige** une `## Inventaire`, et **pas** qu'il en approuve le
    contenu. ⚠️ Témoin : réécrire la puce en « avec la `## Inventaire` telle
    qu'elle est rédigée » → rouge.

    > ⚠️ **Supersédé par SKILL-142** — **intégralement** : la puce `(vi)` est
    > **supprimée** avec son signal, et la famille R140.4 qui la gardait est
    > **retirée** faute de sujet. ⛔ Ce qu'elle bornait n'est pas relâché pour
    > autant : le régime `## Inventaire` (prédicat, quatre contenus, ordre
    > d'écriture) reste prescrit par le § Étape 5 et asserté positivement — c'est
    > ce qui rend le retrait sans perte.
30. **Les cinq sections mutantes nomment toujours « rendu du bandeau » et la
    condition de gate** — la boucle existante rejouée contre les sections
    amendées.

**`__tests__/marqueur-fermeture-coherence.test.js` (neuf)**

31. **Le marqueur est obtenu en EXÉCUTANT le bundle commité.** Le test monte une
    fixture de projet backlog minimale dans un dossier temporaire (`backlog.json`
    + `specs/` + une spec portant une escalade ouverte), y lance
    `escalations close … --by … --date …` par `tools/backlog/backlog.mjs`, puis
    relit la ligne insérée. ⚠️ Témoin : altérer le gabarit d'**écriture** dans le
    bundle → rouge. C'est l'arête que l'extraction textuelle de `CLOSURE_RE`
    **ne** ferme **pas**.
32. **Le motif prescrit par `commands/mature.md` accepte cette ligne réelle.** ⚠️
    Témoin : changer « Traitée » en « Traité » dans le skill → rouge.
33. **Le motif REJETTE une occurrence en prose** — la même chaîne précédée de
    texte sur la ligne. C'est la seule assertion qui prouve l'ancrage. ⚠️
    Témoin : désancrer le motif du skill → rouge.
34. **Le régime `--on-site` ne produit pas de traitant.** Même fixture, fermeture
    sur place : la ligne produite ne doit **pas** être acceptée par le motif de
    la sonde. ⚠️ Témoin : élargir le motif à `→ Traitée sur place` → rouge.
35. **Le test ne s'auto-valide pas** : rien n'est lu depuis un fichier du dépôt
    qui contiendrait déjà la ligne attendue, et la fixture est détruite en fin de
    test. ⚠️ Témoin : remplacer l'exécution du bundle par une chaîne écrite en
    dur dans le test → le test resterait vert après un renommage côté bundle,
    donc la garde D6 serait perdue.

**`__tests__/commands-shape-coherence.test.js`** et
**`__tests__/test-selection-coherence.test.js`** — non modifiés, mais **rejoués**
et nommés ici comme condition de sortie : le premier certifie que les trois
placeholders ajoutés ont chacun un site d'usage, le second que le fichier neuf du
point 8 est réellement joué par le pipeline de `/send`.

## Vérification

Dans le worktree du ticket. ⚠️ Les worktrees de ce dépôt vivent **hors** de son
arborescence — `CLAUDE.md` global, § « Environnement de test », le prescrit
nommément pour `claude-config` (`<home>/claude-config-wt/<nom>`) — et
`node_modules/` y est gitignoré : `npm install` y est un **préalable réel**, pas
un no-op.

⛔ Ne **pas** chercher cette preuve dans `preflight resolve` : son champ
`worktreePath` n'est calculé qu'en **cross-repo** et vaut **`null`** en same-repo
— le mode nominal d'un `SKILL-NN` maturé depuis `claude-config`. Constat correct :

```bash
cd "$HOME/.claude" && git worktree list
```

Puis, dans le worktree, constater plutôt que présumer :

```bash
node -e "console.log(require.resolve('vitest/package.json'))"
```

Échec → `npm install` dans CE worktree, puis :

```bash
npm test
```

Suite **entière** verte, sans exception. Les fichiers concernés, à jouer aussi
isolément pendant le cycle :

```bash
npm test -- mature-skill
npm test -- recap-bandeau-gate
npm test -- marqueur-fermeture
npm test -- commands-shape
npm test -- test-selection
```

Enfin, la sonde de D1 est **rejouée à la main** sur trois cas réels, pour
vérifier qu'elle discrimine — un traitant, un ordinaire, un mixte :

⛔ **Le motif se dérive d'un LITTÉRAL de regex, jamais d'une chaîne** — et c'est
le seul point délicat de ce bloc. Un motif construit par `new RegExp('… \\( …')`
exige des antislashs **doublés**, et ce doublement ne survit pas au transport
jusqu'à `node` : le `\(` attendu arrive en `(`, le motif cesse d'être ancré et
accepte n'importe quoi — la sonde rend alors `[]` sur les trois cas, en exit 0,
sans rien signaler. Un littéral n'a besoin que d'antislashs **simples**, qui
passent intacts ; sa `source` se paramètre ensuite par un simple `replace`.
C'est la même forme que celle réellement livrée à l'Étape 1 du skill.

```bash
cd "$HOME/.claude" && node -e "
const fs=require('fs');
const modele = /^→ Traitée par <ID> \([0-9]{4}-[0-9]{2}-[0-9]{2}\)\.\$/;
for(const t of ['SKILL-139','SKILL-140','SKILL-127']){
  const re = new RegExp(modele.source.replace('<ID>', t));
  const hits = fs.readdirSync('specs').filter(f=>f.endsWith('.md'))
    .filter(f=>fs.readFileSync('specs/'+f,'utf8').split(/\r?\n/).some(l=>re.test(l)));
  console.log(t, JSON.stringify(hits));
}
"
```

Attendu, relevé le 2026-09-18 : `SKILL-139 ["skill-134.md"]` (traitant),
`SKILL-140 []` (ordinaire), `SKILL-127 ["skill-121.md","skill-127.md"]` (mixte —
c'est le cas que le retrait préalable de D1 doit absorber). ⚠️ Si SKILL-140 rend
un fichier au moment d'implémenter, c'est qu'il est lui-même devenu un maillon,
et la garde D4 s'applique alors à lui.

---

## Challenge

Dosage **cas 2** : deux challengers vierges (lentilles *archi* et *sceptique*),
spawnés en un message sur la seule spec du lot. ~40 objections rendues, fortement
recouvrantes. **Toutes les objections vérifiables ont été re-mesurées avant
arbitrage** — la convergence de deux relecteurs n'est pas une preuve — et aucune
n'a été réfutée par la mesure.

⚠️ Format d'arbitrage : les objections touchant la **conception** ont été
présentées nommément à l'utilisateur (6) ; les corrections de clause ont reçu un
verdict groupé et appliqué. Ce tri est explicite, pas silencieux.

### Objections retenues — conception (arbitrées avec l'utilisateur)

1. *archi + sceptique · D6* — la garde de dérive verrouille le **lecteur**
   (`CLOSURE_RE`) alors que la sonde grepe ce que le CLI **écrit**, et le
   littéral d'écriture est échappé par le bundler (`Trait\xE9e par`), donc
   invisible à un grep textuel. **Retenue.** D6 devient un verrou **exécutable** :
   le test lance le bundle sur fixture et lit la ligne réellement produite
   (§ Tests 31-35).
2. *archi + sceptique · D1* — « trois issues et trois seulement » n'est pas une
   partition ; le cas **mixte** est courant (mesuré : SKILL-50, SKILL-127,
   SKILL-53). **Retenue.** D1 retire d'abord la propre spec du ticket, puis ne
   garde que deux issues.
3. *archi + sceptique · D2* — le bénéfice de la garde de dosage est chiffré faux
   (« au lieu de zéro » : 9 des 48 traitants et 6 des 23 maillons portaient déjà
   un `## Challenge`) et le constat B du ticket la contredit. **Retenue, et
   décisive.** Mesure ajoutée au § Problème (67 % vs 22 % sur l'ère du
   challenge, confondue par la sélection) ; la garde indexée sur l'**origine**
   est **écartée** et remplacée par un plancher sur la **profondeur ≥ 2**
   (48 tickets → 23). Arbitré avec l'utilisateur, option 3.
4. *sceptique · D2 vs SKILL-139* — le plancher réarme le signal (iv) sur la
   classe que SKILL-139 existe pour libérer. **Retenue** ; l'option 3 la réduit
   de 34 % à 16 % des tickets, et D7 l'écrit.
5. *archi + sceptique · puce (vi)* — « oui autorise la passe avec la
   `## Inventaire` **telle qu'elle est rédigée** » est inobservable en un tour, et
   (vi) arme sur un fait qu'aucune ligne du bandeau ne montre. **Retenue.** Le
   bandeau gagne une ligne `Profondeur` ; la puce (vi) est bornée à « la passe
   rédigera une `## Inventaire` » (D5, § Tests 28-29).
6. *archi + sceptique · § Hors-scope cross-repo* — la limite est réelle et
   mesurable, pas théorique (`onboard-03.md` → SKILL-94, `perf-cpu-07.md` →
   SKILL-96). **Retenue** : reste hors-scope, mais **chiffrée** (2/73) et écrite
   dans le skill (D8).

### Objections retenues — clause (verdict groupé, appliqué)

7. *archi + sceptique* — « cinq fichiers, dont un neuf » alors que l'énumération
   en compte quatre. **Retenue** : quatre.
8. *archi + sceptique* — « deux ordres de grandeur » compare des **chaînes** à
   des **tickets** et se trompe d'un facteur 10. **Retenue** : whereismycard
   rejoué (15/977 = 1,5 % contre 16,4 %), **~11×**, un ordre, unités alignées.
9. *archi* — « les 23 **chaînes** déjà closes » : ce sont des maillons.
   **Retenue.**
10. *sceptique* — « les cinq assertions existantes de MAT25 » : MAT25 porte neuf
    `it()`. **Retenue** : le compte est retiré au profit de l'énumération des
    assertions protégées (§ Tests 24).
11. *archi + sceptique* — `<ORIGINE>` déclaré sans site d'usage ferait rougir
    `commands-shape` (« toute substitution déclarée apparaît hors de sa
    déclaration »). **Retenue** : le token est **supprimé** ; les trois retenus
    ont chacun leur site nommé (§ Portée 1).
12. *archi + sceptique* — `<CHEMIN_SPEC_PORTEUR>` déclaré « absolu » alors que la
    sonde rendait un chemin relatif, et comparaison avec `absoluteSpecPath` sur
    deux formats. **Retenue** : la sonde rend des chemins absolus, normalisés des
    deux côtés avant comparaison.
13. *archi + sceptique* — la marche de profondeur consomme un id et la sonde rend
    des chemins ; conversion non prescrite, branches multiples non arbitrées.
    **Retenue** : lecture de l'`id:` du frontmatter, `max` sur les branches
    (D4, § Tests 8-9).
14. *archi + sceptique* — le plancher est par ticket, le dosage par lot ; le lot
    mixte n'a pas de règle. **Retenue** : le plancher d'un lot est celui du
    ticket le plus profond (D2, § Tests 13).
15. *archi + sceptique* — une ligne **conditionnelle** dans un template dont
    l'instruction dit « verbatim … rien d'autre », et la clause « ne reçoit
    **que** … » devenue fausse. **Retenue** : les deux clauses sont amendées
    (§ Portée 4, § Tests 16).
16. *archi + sceptique* — la sonde `grep` ne lit pas son code de sortie, n'existe
    pas sous PowerShell, et rate un dépôt CRLF. **Retenue** : instrument `node -e`,
    et échec ≠ origine ordinaire (D1, § Tests 1-2, 6).
17. *archi + sceptique* — `worktreePath` vaut `null` en same-repo : la preuve
    citée au § Vérification était fabriquée. **Retenue** : remplacée par
    `git worktree list` et la clause du `CLAUDE.md` global.
18. *sceptique* — la commande citée au § Hors-scope pour les plafonds ne rend pas
    ce qu'elle annonce. **Retenue** : commande corrigée, et la conclusion est
    dite se lire au site de définition des constantes.
19. *archi + sceptique* — `## Inventaire` : deux modèles cités (`## Challenge` vs
    `## Escalades`) et contradiction entre « appendue » et « avant le § Portée ».
    **Retenue** : position (fin de corps) et ordre d'écriture (avant le § Portée)
    sont explicitement distingués (D4, § Tests 19).
20. *sceptique* — `## Inventaire` est une mise en écriture voisine du contrôle 3,
    dans un skill dont l'Étape 5 interdit de recopier la méthode ; MAT4 rougit sur
    un titre de contrôle littéral. **Retenue** : interdit écrit et MAT4 rejouée
    (D4, § Tests 21).
21. *sceptique* — le cas « les mutations restent cinq » était domicilié chez R2
    alors que MAT15 le porte déjà. **Retenue** : MAT15 reste le domicile du
    compte ; seule la moitié neuve (« nommée dans l'item 4 ») l'amende
    (§ Portée 6, § Tests 22).
22. *sceptique* — `specs/skill-134.md` porte un **second** « cinq signaux », dans
    sa § Tests. **Retenue** : la convention de bandeau s'applique aux deux sites
    (§ Portée, clause finale).
23. *archi* — le `SKILL-NN` du **régime (d)** ne porte aucun marqueur et échappe
    donc aux gardes, bien qu'il soit rédigé dans le même état de conviction.
    **Retenue** : écrit comme angle mort (D8), non corrigé ici.
24. *archi* — le § Tests annonçait « chaque cas nomme sa mutation-témoin » alors
    que quatre cas n'en avaient pas. **Retenue** : tous les cas en portent une,
    y compris les cas de non-régression.
25. *archi + sceptique* — trois prescriptions sans cas de test (ligne `Challenge`
    du bandeau, placeholders, bandeau de supersession). **Partiellement
    retenue** : les placeholders sont couverts par `commands-shape` rejoué
    (§ Tests, condition de sortie) et la ligne de bandeau par le § Tests 28. Le
    **bandeau de supersession** reste non testé — **défendue** : c'est une portée
    conventionnelle (`rules/maturation.md`), et lui poser un test propre le
    ferait rentrer par la fenêtre dans un § Portée que la convention en sort.

### Objections défendues

26. *archi · § Problème, script du moyen de constat* — le partage du `Set` `vu`
    entre branches sœurs dans `prof()` est un défaut latent de l'instrument.
    **Défendue** : le sceptique a rejoué une version corrigée et elle rend le
    **même** 23. Le défaut est réel et sans effet sur la conclusion ; le script
    est conservé tel quel pour rester recopiable, la réserve n'est pas écrite
    dans la spec parce qu'elle ne change aucune décision.
27. *sceptique · D1, ancrage* — une spec qui citerait la ligne canonique complète
    **en début de ligne** (dans une fence) resterait un faux porteur.
    **Défendue** : vérifié sur `whereismycard`, les 7 fichiers que le motif non
    ancré ajoute sont tous des citations inline ou en blockquote, toutes
    correctement rejetées. Le cas fence n'existe dans aucun des deux dépôts ; le
    fermer demanderait de parser le markdown, coût sans contrepartie mesurée.
28. *archi · § Hors-scope `backlog-cli`* — « report déguisé ». **Défendue** :
    rien dans ce ticket n'attend un verbe CLI pour fonctionner, et la sonde D1 est
    verrouillée par D6. La dépendance serait créée par le report, pas révélée.
29. *archi · D2, « un maillon de retard »* — l'option retenue n'attrape plus la
    cascade au 2ᵉ maillon. **Défendue, et écrite** : c'est le coût assumé de
    l'arbitrage (D2, dernier paragraphe), pas un oubli. L'alternative coûtait 25
    spawns et un réarmement de gate sur une hypothèse que le backlog ne peut pas
    trancher.

### Sections sans objection

Les deux challengers ont explicitement déclaré « rien à signaler » sur : le
nommage et l'emplacement du fichier de test neuf (conforme aux deux moitiés de la
garde de symétrie) ; le détail des amendements MAT25 et R2, vérifiés ligne à
ligne ; la rejouabilité du script du § Problème et des sondes du § Vérification,
qui rendent exactement les attendus annoncés ; et les sections `bug`, sans objet
pour un ticket `feature`.

---

## Constat d'ouverture (2026-09-18) — matière, pas maturation

⚠️ Section écrite à l'**ouverture**, avant la maturation : c'est le constat qui a
motivé le ticket, gardé pour ne pas être perdu. Les six sections ci-dessus ont
depuis été rédigées et **priment**. Deux divergences assumées, tranchées en
maturation : la comparaison inter-dépôts est de **~11×**, pas de deux ordres de
grandeur (§ Problème) ; et la garde n° 1 proposée ci-dessous — dosage indexé sur
l'**origine** — a été **écartée** au profit d'un plancher sur la **profondeur**
(§ Décision D2). Ouvert depuis une session whereismycard, à la fin d'une chaîne
d'escalades de 4 maillons.

### Les chiffres, calculés sur le dépôt whereismycard (977 specs)

Moyen de constat — un script qui parse les marqueurs `→ Traitée par <ID>` de
`specs/*.md`, construit le graphe porteur → traitant, et cherche les tickets qui
sont **à la fois** traitant et porteur :

- **73** marqueurs `→ Traitée par` (dont **10** auto-fermés, porteur = traitant) ;
- **45** tickets distincts ouverts **comme traitants** — soit **5 %** du backlog ;
- **13** tickets sont à la fois traitant **et** porteur = vrais maillons de cascade ;
- **11** chaînes de ≥ 3 maillons, dont **4** à 4 maillons :

```
ANALYTICS-11 → ANALYTICS-13 → ANALYTICS-14 → ANALYTICS-15
DECK-VERSION-WIZARD-20 → DVW-22 → INFRA-57 → INFRA-59
INFRA-55 → INFRA-58 → INFRA-60 → INFRA-61
INFRA-64 → INFRA-66 → INFRA-69 → INFRA-70
```

Diagnostics de méthode invoqués à la fermeture, tous fichiers confondus :
contrôle 4 (×9), 2 (×5), 1 (×5), 7 (×2), 5 (×2), 3 (×2).

### Trois constats

**A — nommer le contrôle après coup n'empêche pas le maillon suivant.** La chaîne
INFRA-64→70 a diagnostiqué successivement les contrôles **3**, **4**, **2** :
trois contrôles différents, chacun nommé une fois le défaut découvert.

**B — le challenge vierge n'a pas arrêté la cascade.** INFRA-66 et INFRA-67 ont eu
**2 challengers chacun** (cas 2) et ont re-escaladé quand même. INFRA-69 et
INFRA-70 sont en **cas 0** — un lot de 1 sans signal. Or **un ticket traitant est
toujours un lot de 1**, donc systématiquement au dosage le plus faible, alors que
c'est la spec rédigée dans l'état de conviction le plus fort : l'orchestrateur
vient d'argumenter l'option en arbitrage, et rédige juste après.

**C — la cause est structurelle.** Chaque maillon a fermé **un chemin** d'un
invariant global (« le test E2E ne doit pas joindre Scryfall ») : chemin par nom
→ chemin par impression → rafraîchissement de fond. L'inventaire des chemins n'a
jamais été écrit **une fois**. C'est exactement le contrôle 3, invoqué au premier
maillon puis non appliqué au suivant.

### Les trois gardes proposées

1. **Dosage de challenge indexé sur l'ORIGINE, pas sur la taille du lot.** Un
   ticket traitant d'escalade passe au minimum en **cas 1**, quelle que soit la
   taille du lot. Une ligne dans le tableau de dosage de `commands/mature.md`,
   § Étape 5.5.
2. **Le challenger d'un traitant lit AUSSI la spec du porteur.** Aujourd'hui il ne
   reçoit que `<CHEMINS_SPECS>` du lot ; sans le parent, il ne peut pas voir que
   le même invariant a déjà échoué une ou deux fois.
3. **Une garde de profondeur.** À la 3ᵉ escalade consécutive sur le même sujet,
   `/mature` refuse le geste local et impose d'abord une **§ Inventaire** : le
   mécanisme, tous ses chemins, ce qui est fermé et ce qui ne l'est pas. La
   profondeur est **calculable** — `escalations` connaît déjà les marqueurs
   `→ Traitée par`, et le script ci-dessus le démontre.

### Réserves à ne pas perdre à la maturation

- ⚠️ **5 % du backlog vient d'une escalade, et 32 des 45 traitants n'ont rien
  re-escaladé.** Le mécanisme d'escalade **fonctionne** ; c'est sa cascade qui est
  le sujet. Une garde trop raide punirait le cas nominal.
- ⚠️ La garde 3 ajoute un arrêt dans un skill qui en a déjà deux (arbitrage
  Étape 3, gate du § Récap). Vérifier qu'elle ne se surajoute pas à eux plutôt que
  de s'y intégrer.
- ⚠️ Les gardes 1 et 2 **coûtent des spawns** sur chaque traitant, y compris ceux
  qui n'auraient jamais cascadé (32 cas sur 45). Le dosage retenu doit dire ce
  qu'il achète.
