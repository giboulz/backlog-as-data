# /axes-site [--relire] — poser les grands axes du site avant les refontes d’écran, ou ranger les règles d’interface entre niveaux

Invoqué **à la main**, sur un projet. Deux modes.

- **Par défaut, les fondations** : poser d’abord les grands axes du site, puis voir
  localement ce qu’ils veulent dire sur une page ou une famille de pages. C’est le
  début qui manque à `/refonte-ecran`, lequel part d’un écran (§ Fondations — mode par
  défaut, plus bas).
- **`--relire`** : sur un projet qui a déjà des règles d’interface — une règle pour le
  site, des règles de famille, des règles d’écran (celles que `/refonte-ecran` écrit à
  chaque refonte). Après plusieurs refontes, rien ne relit l’ensemble : des principes
  se recoupent, une règle recopie une règle plus haute, un numéro a été pris puis
  abandonné. Le mode `--relire` relit tout, propose des **mouvements de principes
  entre les niveaux** — ceux à enjeu un par message, ceux sans effet sur le site
  groupés, avec leurs preuves — et l’utilisateur tranche.

Ce skill est **générique** (comme `/mature` et `/refonte-ecran`) : il tourne dans le
projet courant et n’écrit aucun fait projet en dur. Un projet n’y figure que comme
**exemple**, dit tel. Le skill est le frère de `/refonte-ecran` : celui-ci écrit une
règle à chaque refonte, celui-là pose les axes avant la première et range l’ensemble
ensuite.

---

## Arguments

- `/axes-site` sans drapeau lance les fondations : les phases 0 à 5 du mode par défaut
  (§ Fondations — les phases).
- `/axes-site --relire` : les phases 0 à 3 de `--relire`.

Drapeau inconnu ou argument superflu : le skill s’arrête, sans rien créer, et affiche
la ligne d’usage.

```
✗ Usage : /axes-site [--relire]
```

**Substitutions** — les trous que TOI, orchestrateur, résous avant d’exécuter une
commande : `<RACINE_PROJET>` la racine du projet ; `<EMPLACEMENT_REGLES>` le dossier
des règles du projet, relatif à la racine ; `<EMPLACEMENT_SPECS>` le dossier des specs,
relatif à la racine (facultatif) ; `<AAAA-MM-JJ>` la date du jour ; `<DOSSIER_LECTURE>`
le dossier du relecteur vierge (§ Phase 1).

**Le script.** La part mécanique vit dans `tools/axes-site/regles.mjs`. Résous son
chemin absolu par `homedir()`, jamais par un `~/` littéral :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','axes-site','regles.mjs'))"
```

Trois verbes, chacun avec `--root <RACINE_PROJET> --regles <EMPLACEMENT_REGLES>` :

- `inventaire` (plus `--specs <EMPLACEMENT_SPECS>`) rend un JSON : par fichier ses
  `paths:`, ses principes, pierres tombales, renvois et citations ; puis les
  **anomalies** (un doublon de numéro, un motif `paths:` qui ne couvre aucun fichier)
  et les **informations** (un trou ; avec `--specs`, un numéro cité dans une spec sans
  définition, à vérifier — le motif attrape aussi des centiles comme P95) ;
- `prochain` rend le prochain numéro libre, en lisant **toutes** les copies des
  règles : le dossier courant, celui de chaque worktree (non commité compris) et la
  branche d’intégration ;
- `verifier` sort en code non nul sur un doublon, dans le dossier courant ou entre lui
  et la branche d’intégration.

`prochain` et `verifier` prennent `--ref <branche>` quand la branche d’intégration
n’est pas celle par défaut du dépôt. Le script ne juge de rien : ce qui est du
jugement, les mouvements, est ici.

---

## Les phases de `--relire`

| Phase | Contenu | Arrêt |
|---|---|---|
| 0. Entrée et inventaire | question d’entrée (dossier des règles, dossier des specs, dossier des revues, niveau de chaque règle), proposée d’après le dépôt ; puis `inventaire`, anomalies et informations présentées | l’utilisateur valide les dossiers et les niveaux |
| 1. Lecture vierge | un relecteur vierge lit une copie des seules règles, sous `os.tmpdir()`, sans rien de la conversation, et rend ses mouvements candidats | — |
| 2. Mouvements | les candidats de l’orchestrateur et du relecteur fusionnés, avec preuves : à enjeu d’abord, un par message ; sans effet sur le site ensuite, groupés | mouvement par mouvement pour ceux à enjeu, puis le message groupé |
| 3. Application | mouvements acceptés écrits, `verifier` joué, registre écrit | l’utilisateur relit le registre |

**Règle des arrêts.** Le skill ne passe jamais seul au-delà d’un arrêt du tableau :
seule une réponse de l’utilisateur lance la suite. Un silence, un « ok » sur autre
chose ou un enchaînement qui semble évident ne sont pas une réponse. Les phases sans
arrêt s’enchaînent ; le mouvement suivant ne se présente pas dans le message qui
rend la main.

---

## Phase 0 — Entrée et inventaire

Avant toute lecture, présente **en un bloc** :

- le **dossier des règles** du projet (`<EMPLACEMENT_REGLES>`) ;
- le **dossier des specs** (`<EMPLACEMENT_SPECS>`) : sans lui, le script ne signale pas
  les numéros cités dans les specs ;
- le **dossier des revues** du projet : le registre des mouvements y sera écrit ;
- le **niveau de chaque règle** : site, famille ou écran ;
- la **règle de marque** (`aucune`, ou un chemin relatif à la racine du projet), selon
  `## Le niveau marque` : le fichier désigné n’a pas de niveau à valider.

Propose des valeurs d’après ce que le dépôt montre (exemple, whereismycard : les
règles dans `.claude/rules`, les specs dans `specs`). Le **niveau** d’une règle n’est
pas une donnée du fichier : tu le proposes d’après son titre et ses `paths:` (la
règle qui couvre tout le code d’interface est celle du site, celle qui couvre une
famille de fonctionnalités est une famille, celle qui couvre un seul écran est un
écran) ; le script ne le calcule pas, et l’utilisateur le fait valider ici.

Puis joue `inventaire` et présente : les **anomalies** d’abord (un doublon de numéro
est à corriger avant tout mouvement), puis les **informations**. Un trou est un
numéro jamais livré : il devient un candidat au mouvement « retirer ». Les numéros
cités sans définition sont **à vérifier**, jamais présumés fautifs. Un doublon qui
vit déjà sur la branche d’intégration est la course décrite plus bas : dis-le.

**Arrêt** : l’utilisateur valide les dossiers et les niveaux. Rends la main.

## Phase 1 — Lecture vierge

Pour qu’un relecteur reste vierge, il lit depuis un dossier **hors de tout dépôt**,
sous le dossier temporaire du système (`os.tmpdir()`) : une règle dont les `paths:`
couvrent le dépôt s’injecterait chez lui. Le chemin se résout par :

```bash
node -e "const p=require('path');console.log(p.join(require('os').tmpdir(), 'regles-' + p.basename(p.resolve(process.argv[1])) + '-' + process.argv[2]))" "<RACINE_PROJET>" "<AAAA-MM-JJ>"
```

Sa sortie est `<DOSSIER_LECTURE>`. Le nom ne dépend que du projet et de la date : une
relecture précédente du même jour, dans ce projet, y a laissé ses règles et son `retour.md`. **Vide-le avant la
copie** (supprime-le s’il existe, puis recrée-le), sinon le relecteur hérite des
mouvements d’une passe antérieure et d’éventuelles règles disparues depuis. Copies-y
ensuite les fichiers de `<EMPLACEMENT_REGLES>` : une copie des seules règles, ni specs,
ni code, ni inventaire, ni niveaux — à l’exception du fichier désigné comme règle de
marque (`## Le niveau marque`), qui n’est pas copié.

Lance **un** agent `relecteur-ecran`, en arrière-plan. Son prompt ne contient **rien
de la conversation** : le chemin de `<DOSSIER_LECTURE>` et la consigne ci-dessous,
rien d’autre. Un agent `relecteur-ecran` inconnu de la session (ouverte avant la
livraison de son agent-def : l’appel échoue) est un arrêt d’anomalie : dis de
relancer la session, sans repli sur un autre type d’agent, qui ramènerait l’héritage
du modèle de la session.

> Tu lis les règles d’interface d’un projet, un fichier par règle, dans le dossier
> indiqué. Chaque principe y porte un numéro (`P<n>`) qui ne change jamais. Le niveau
> d’une règle se lit à son titre et à ses `paths:` : site, famille de fonctionnalités,
> ou écran. Propose des mouvements de principes entre les niveaux, parmi : monter
> (le principe figure en substance dans au moins deux règles du même niveau, ou est
> marqué candidat site par une refonte),
> descendre (un principe du site connaît une dérogation écrite dans une règle plus
> basse), scinder (un principe porte deux règles qui ne valent pas au même niveau),
> fusionner (deux principes disent la même chose), citer (une règle basse recopie
> une règle haute), retirer (un principe que personne ne défend plus). Un principe
> n’entre dans la règle du site que s’il vaut pour tous les écrans, sans dérogation.
> Pour chaque mouvement : le mouvement, les numéros, les fichiers, et la preuve —
> les lignes citées, avec `fichier:ligne`. N’invente aucun principe, ne propose aucun
> texte neuf. Écris ton rapport dans `retour.md` de ce dossier et réponds en cinq
> lignes au plus.

Quand il a rendu, lis son rapport en entier.

## Les mouvements

Un principe peut changer de niveau, de règle, ou sortir du service, ou recevoir un
texte acté ailleurs. Les sept mouvements, chacun avec le signal à montrer :

| Mouvement | Signal à montrer |
|---|---|
| monter | le principe figure en substance dans au moins deux règles du même niveau, ou est marqué candidat site par une refonte |
| descendre | un principe du site connaît une dérogation écrite dans une règle plus basse (exemple constaté : une règle d’écran qui écrit « dérogation à P7 ») |
| scinder | un principe porte deux règles qui ne valent pas au même niveau |
| fusionner | deux principes disent la même chose : un numéro survit, l’autre devient pierre tombale |
| citer | une règle basse recopie une règle haute : la copie devient une citation |
| retirer | un principe que personne ne défend plus, ou un **trou** (un numéro jamais livré) : pierre tombale |
| enrichir | un registre du dossier des revues porte un contenu acté (✅) dont la destination est un principe **existant**, marqué `↪ enrichir P<n>` |

**Un principe qui bouge garde son numéro** : des specs le citent. Il quitte une
règle en y laissant un renvoi, et arrive dans l’autre avec le même numéro et le même
titre. Un numéro sorti du service — fusionné, retiré — laisse une **pierre tombale**
et n’est jamais réutilisé. Seule une scission crée un principe neuf : la part qui en
sort prend le numéro que rend `prochain`, au moment de l’écrire. Le mouvement enrichir garde le
numéro et le titre du principe, et ne crée aucun numéro neuf : ni `prochain`, ni pierre
tombale.

**Les formats** (le script les lit) :

- une définition est, au choix, un élément de liste dont le texte commence par
  `**P<n> — `, ou un titre `##` à `####` dont le texte commence par `P<n> — ` (ou
  `**P<n> — `) ; un titre de niveau 1 ou 5-6 n’en est pas une. **Un nouveau principe
  s’écrit dans la forme que son fichier emploie déjà** : en titre si les définitions
  du fichier sont en titres, en élément de liste sinon (fichier neuf compris).
  **Exception : le candidat site** (`**P<n> — Titre.** (candidat site)`) s’écrit
  toujours en élément de liste, dans la section `## Candidats site`, dernière section
  de la règle de l’écran, quelle que soit la forme du fichier ; les autres principes
  s’écrivent avant elle. Les règles déjà écrites ne sont pas réécrites. Une définition en titre est une
  **section** : pour les mouvements (fusionner, retirer, déplacer, scinder), elle
  couvre le titre **et son corps**, jusqu’au titre suivant de niveau égal ou
  supérieur — c’est cette section entière que la pierre tombale ou le renvoi
  remplace, ou qui part dans l’autre règle. Une définition en élément de liste porte
  parfois des sous-éléments (les lignes « Interdit : » de règles existantes, les lignes
  ci-dessous) : pour les mouvements (monter, descendre, fusionner, retirer, scinder), elle
  couvre l’élément et tous ses sous-éléments (les lignes indentées qui le suivent,
  jusqu’à l’élément suivant de même niveau ou une ligne non indentée), et un
  enrichissement s’écrit après le dernier de ces sous-éléments : sans cela, un mouvement
  déplacerait la ligne `**P<n> — ` et laisserait ses sous-éléments sous le principe
  voisin ;
- le **corps d’un principe neuf** porte deux lignes, après son énoncé : la tâche qu’il
  sert et ce qu’il fait céder. Définition en élément de liste : deux sous-éléments,
  `- Tâche servie : <tâche>` (ou `aucune — <raison>`) puis, aux niveaux site et famille
  seulement, `- L’emporte sur : <Y>` ; définition en titre : les deux mêmes lignes, en
  paragraphes du corps de la section. Un principe de niveau écran ne porte pas
  « L’emporte sur » : la décision suffit. Quand Y n’a pas de nom, la ligne s’écrit
  « L’emporte sur : aucune qualité nommée » : elle est toujours là, pour qu’un principe de
  site sans tension se voie. Ces lignes ne commencent jamais par `**P<n> — ` ni par un
  titre `P<n> — ` (elles deviendraient des définitions) ; un `P<n>` qu’elles contiennent
  est une citation, jamais une anomalie. Les règles déjà écrites ne sont pas réécrites :
  un principe existant n’a pas ces lignes, et rien ne les lui ajoute ;
- le texte d’un enrichissement s’écrit à la **fin de la définition** du principe (la fin
  de l’élément de liste, après son dernier sous-élément, ou la fin de la section quand la
  définition est un titre, jusqu’au titre suivant de niveau égal ou supérieur), recopié
  **tel que le registre le porte** ; rien du texte existant n’est réécrit ;
- la pierre tombale d’une fusion : `**P<n> → fusionné dans P<m>** (AAAA-MM-JJ)` ;
- la pierre tombale d’un retrait : `**P<n> → retiré** (AAAA-MM-JJ, raison)` ;
- le renvoi qu’une règle laisse quand un de ses principes monte ou descend :
  `P<n> (déplacé dans <fichier>, AAAA-MM-JJ)` ;
- la citation d’un principe qui vit dans une autre règle : `P<n> (vit dans <fichier>)`.

Les formes libres déjà présentes (« Complète P7. ») ne sont pas réécrites : le script
les compte comme des citations.

## Phase 2 — Mouvements

Fusionne les candidats : les tiens, tirés de l’inventaire et de ta lecture (les trous,
les doublons, les principes cités ailleurs), et ceux du relecteur. Écarte ceux qui
n’ont pas de preuve.

**Classe chaque mouvement en deux paliers**, sur son **effet**, pas sur son type :

- **à enjeu** : l’écriture du mouvement change ce qu’une page, une spec ou une décision
  déjà prise a le droit ou l’obligation de faire ;
- **sans effet sur le site** : le texte change de place ou de forme, sans que rien de ce
  qui s’applique ne change (une copie exacte remplacée par une citation, le retrait d’un
  numéro jamais livré).

Une fusion de deux textes différents est à enjeu ; un `citer` dont la copie s’écarte de
l’original aussi. Dans le doute, le mouvement est à enjeu. C’est toi, l’orchestrateur,
qui juges le palier : tu vois les specs et les décisions, le relecteur vierge non.

Passe d’abord les mouvements à enjeu : **un mouvement par message**, avec ses preuves :

1. le mouvement, et les numéros qu’il touche — **chaque numéro cité** (`P<n>`, celui qui
   bouge comme ceux qu’il cite) avec son sens en clair, en une phrase tirée de sa
   définition lue dans la passe, jamais de mémoire : l’utilisateur n’a aucun fichier à
   ouvrir ;
2. ce que ça change pour le site et pour ses décisions : les écrans concernés, ce
   qu’ils gagnent ou perdent le droit de faire, une décision déjà prise qu’il menace ;
   ou « aucun effet sur le site » (le sens et l’impact précèdent les preuves) ;
3. le signal, avec les preuves — chaque ligne citée par `fichier:ligne` ;
4. ce que le mouvement écrit, et dans quel fichier ;
5. **l’avis de l’agent**, rendu avant que l’utilisateur tranche — y compris contre le
   relecteur ;
6. ce que tu proposes d’acter.

Passe ensuite les mouvements sans effet sur le site, groupés dans **un seul message** :
une ligne numérotée par mouvement, avec le mouvement et ses numéros (chacun avec son sens
en clair), pourquoi il est sans effet, la preuve `fichier:ligne`, ce qu’il écrit et dans
quel fichier, et ton avis. L’utilisateur peut tout accepter d’un mot, refuser par numéro,
ou demander qu’une ligne repasse seule, à enjeu. Sa réponse s’applique à ce message :
« ok » y accepte toutes les lignes. Pas de message groupé sans mouvement, et il n’est pas
rendu tant qu’il reste un mouvement à enjeu à trancher.

Le mouvement `enrichir` est **à l’orchestrateur seul** : son signal vit dans les
registres du dossier des revues validé en phase 0, que le relecteur vierge ne voit pas.
Tire donc tes candidats « enrichir » des `↪ enrichir` lus dans les registres du dossier
des revues, et la preuve de chacun est la ligne du registre, citée par `fichier:ligne`.
Écarte, en le signalant, un `↪ enrichir` sans contenu ✅ au-dessus (🔎 à constater, ❌
refusé : rien n’est acté) et un candidat dont le texte figure déjà dans le principe
(appliqué à la main, ou par une relecture précédente — constaté en lisant la définition).
Une destination qui n’est pas un principe numéroté (« le § Système visuel ») se traite
pareil : `P<n>` est remplacé par la section nommée, que l’utilisateur confirme ici.
Rapatrier une phrase d’un **autre** principe n’est pas un enrichissement : c’est un
mouvement existant (citer, ou fusionner), proposé à part.

Le chevauchement de `paths:` entre deux niveaux est normal (la règle du site couvre
tout) : ce n’est pas un mouvement. Le relecteur et toi le jugez ; le script ne le
signale pas.

Le mouvement `enrichir` ajoute un texte à un principe : il est à enjeu, sauf si l’effet
est nul.

**Arrêt** : mouvement par mouvement pour ceux à enjeu, puis le message groupé.
L’utilisateur accepte, modifie ou refuse.

## Phase 3 — Application

Écris les mouvements acceptés, un à un, dans les fichiers de `<EMPLACEMENT_REGLES>` :
un principe qui bouge garde son numéro, la fusion et le retrait posent leur pierre
tombale au format ci-dessus, avec la date `<AAAA-MM-JJ>`. La pierre tombale d’un trou
va dans la règle que l’utilisateur désigne. Une scission numérote sa part neuve par
`prochain`, jamais d’avance. Le mouvement `enrichir` écrit le texte acté à la fin de la
définition du principe (§ Les mouvements, « Les formats »), et son entrée du registre
nomme le registre source.

Puis joue `verifier`. Un code non nul interdit de rendre la main : corrige le doublon
que le mouvement vient de créer, ou dis-le à l’utilisateur.

Écris ensuite le **registre**, dans le dossier des revues du projet :
`<dossier des revues>/regles-<AAAA-MM-JJ>/mouvements.md`. Pour chaque mouvement
proposé, y compris ceux d’un groupe, son issue (✅ acté, ❌ refusé avec sa raison) et sa
date : une ligne par mouvement, jamais une ligne pour le groupe. Les refus y
figurent : c’est ce qui évite de reproposer le même mouvement à la relecture suivante.
Le chemin ne dépend que de la date : si le registre du jour existe déjà (une
relecture précédente), **complète-le à la suite** sans rien en retirer, au lieu de
l’écraser.

Le skill n’ouvre aucun ticket et ne commite pas : les règles et le registre sont
laissés en arbre de travail, et tu rends la liste des fichiers touchés.

**Arrêt** : l’utilisateur relit le registre. Rends la main.

---

## Critère de la règle du site

Un principe n’entre dans la règle du site, et n’y reste, que s’il vaut pour **tous les
écrans, sans dérogation**. La règle du site est injectée dès qu’on touche un fichier
d’interface : chaque ligne y coûte à chaque session, donc elle reste courte. Ce qui
vaut pour une famille de fonctionnalités, ou pour un écran, vit dans la règle de sa
famille ou de son écran. Un principe du site qui connaît une dérogation écrite plus
bas ne remplit plus le critère : c’est le signal du mouvement « descendre ».

Cette section est le domicile du critère. Les autres skills qui l’appliquent la
citent par son chemin (`commands/axes-site.md`) et son titre, sans le recopier.

## Le niveau marque

Au-dessus du site, un niveau **optionnel** : la marque du projet. Il porte le
positionnement, la personnalité (quelques adjectifs, et ce que le projet n’est pas), les
actifs distinctifs désignés et la voix. Il ne porte aucune règle d’interface : celles-ci
restent aux trois niveaux, site, famille et écran. Il ne porte aussi aucun principe
numéroté : ses traits se citent par leur section (« la personnalité », « les actifs
distinctifs »), et le script des numéros n’en est pas affecté.

**Contrainte n°1.** Sans règle de marque retenue, rien de ce que cette section décrit ne
s’applique : `/axes-site` et `/refonte-ecran` se déroulent comme sans elle — mêmes phases,
mêmes relecteurs, mêmes livrables. Le seul écart est une ligne dans le récapitulatif des
paramètres : « pas de règle de marque : niveau absent ». Le skill ne pousse jamais à en
créer une.

**Détection : un seul canal.** Le paramètre « règle de marque » de la question d’entrée,
dans chaque mode (phase 0 de `--relire`, question d’entrée des fondations, question
d’entrée de `/refonte-ecran`), jamais un nom de fichier conventionnel, un champ de
frontmatter ni une valeur de niveau : comme le niveau d’une règle, il n’est pas une
donnée du fichier, le skill le propose et l’utilisateur le valide. Il vaut un chemin de
fichier relatif à la racine du projet, ou `aucune`. Valeur proposée : celle d’une revue
précédente du même projet (son `parametres.md`), sinon un fichier Markdown du dépôt dont
le titre nomme la marque ; à défaut, `aucune`. Le fichier désigné est écarté des niveaux
d’interface partout : il n’est ni l’un des trois niveaux lus par `/refonte-ecran`, ni une
règle dont `/axes-site` valide le niveau, ni une règle copiée avec les règles d’interface
pour un relecteur (rôle 5 des fondations, `<DOSSIER_LECTURE>` de `--relire`), ni une
règle qui compte dans une condition de retrait de rôle ou dans les régimes des
fondations. `/refonte-ecran` la porte à part dans `regles-et-choix.md`, pour les rôles 3
et 4 seuls, quand une règle de marque est retenue. Avec `aucune`, tout fichier de
`<EMPLACEMENT_REGLES>` est une règle comme sans ce niveau.

**Placement refusé.** Quand la règle de marque retenue est dans un dossier `.claude/rules`
(à n’importe quelle profondeur du chemin) et que son frontmatter ne porte pas de `paths:`,
le skill s’arrête à la question d’entrée (arrêt d’anomalie), le dit, et propose de lui
donner des `paths:` ou de la ranger hors de `.claude/rules` (par exemple `docs/`) : une
telle règle est chargée dans toutes les sessions du projet, relecteurs vierges compris, et
le test à l’aveugle de `/refonte-ecran` ne mesurerait rien. Il ne déplace ni ne modifie
rien. Une règle avec des chemins déclarés reste admise : la barrière des relecteurs
(dossier sous `os.tmpdir()`) la tient déjà à l’écart, comme toute règle à chemins.

**Jamais écrite.** Sur ce point les deux skills s’accordent : ni `/axes-site` ni
`/refonte-ecran` n’écrivent jamais dans la règle de marque ; ils signalent un écart à
l’utilisateur, qui décide. Elle est hors du rangement de
`--relire` : aucun mouvement ne la vise ni n’en part, elle n’a pas de niveau à valider, et
la phase 1 ne la copie pas dans `<DOSSIER_LECTURE>`.

Cette section est le domicile du niveau marque. Les autres skills qui l’appliquent la
citent par son chemin (`commands/axes-site.md`) et son titre, sans la recopier.

## La course qui reste

Le verbe `prochain` lit toutes les copies des règles, non commitées comprises : deux
refontes en cours dans deux worktrees se voient l’une l’autre. Mais deux refontes qui
appellent `prochain` à quelques secondes d’écart prennent le même numéro. Chacune
passe son `verifier`, puisque la branche d’intégration n’a pas encore ce numéro. Rien
ne rattrape ce doublon en aval : le skill ne touche pas au pipeline des projets. Il
vit alors sur la branche d’intégration jusqu’au prochain `/axes-site --relire`, dont
la phase 0 le signale, et que cette relecture corrige.

---

## Fondations — mode par défaut

`/axes-site` sans drapeau lance les fondations : **poser d’abord les grands axes du
site, puis voir localement ce qu’ils veulent dire sur une page ou une famille de
pages**. `/refonte-ecran` part d’un écran ; sur un projet sans règle de site, un
principe qui vaut pour tout le site reste dans la règle du premier écran refondu, et
ne remonte qu’à partir de la deuxième refonte, et seulement s’il se répète. Les
fondations le posent avant. Le skill tourne dans le projet courant, un projet à la
fois (exemple : whereismycard).

Le mode réutilise ce que `/refonte-ecran` livre déjà : le script de captures et le brief
commun avec son format de rendu. La barrière et le lancement des relecteurs vierges, l’accès
au site et les écrans de référence sont ceux de `steps/revue-commun.md`. Il lit le
critère de la règle du site dans la section `## Critère de la règle du site` de ce
fichier et le cite, sans le recopier.

**Substitutions du mode** — les trous que TOI, orchestrateur, résous en plus de ceux
d’en haut : `<ADRESSE_BASE>` l’adresse de base du site ; `<DOSSIER_REVUE>` le dossier
de revue de la barrière et `<DOSSIER_ORCHESTRATION>` son dossier frère (§ Fondations —
les relecteurs) ; `<PAGE>` le nom d’une page de l’échantillon sous forme de nom de
fichier (minuscules, sans espace) ; `<NOTE_ACCES>` la note d’accès des gabarits, vide, ou
la phrase « site derrière connexion : tâches et mesures sur captures » sur un accès par
état de session (§ Fondations — phase 1) ; `<TACHES_PARCOURS>` les tâches du rôle 3,
validées à la question d’entrée (§ Fondations — question d’entrée). Les gabarits de
`steps/axes-site-gabarits.md` ont leurs propres trous, déclarés en tête de ce fichier-là.

**Les gabarits, le socle commun et le script de captures.** Le socle que ce mode partage
avec `/refonte-ecran` (la barrière et le lancement des relecteurs, l’accès au site, les
écrans de référence) est `steps/revue-commun.md`. Résous leurs chemins absolus par
`homedir()`, jamais par un `~/` littéral ; le script des numéros de principe est celui
de § Le script, plus haut :

```bash
node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','axes-site-gabarits.md'))"
node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','refonte-ecran-gabarits.md'))"
node -e "console.log(require('path').join(require('os').homedir(),'.claude','steps','revue-commun.md'))"
node -e "console.log(require('path').join(require('os').homedir(),'.claude','tools','refonte-ecran','captures.mjs'))"
```

Lis `steps/axes-site-gabarits.md` et `steps/revue-commun.md`, chacun en entier et une seule
fois, à la question d’entrée des fondations ; reviens au premier à chaque phase qui
remplit un gabarit.

**Les gabarits 3 et 4 de `steps/refonte-ecran-gabarits.md`, lus pour ce mode.** La
synthèse suit le gabarit 3, le registre le gabarit 4. Ils sont écrits pour un écran ; ce
mode les lit ainsi, et seulement ainsi :

- Substitutions de ces gabarits : `<ECRAN>` devient « le site » ; `<DATE>` est
  `<AAAA-MM-JJ>` ; `<MAQUETTES>` devient « les captures de l’échantillon et la planche
  de la phase 4 » ; `<LISTE_RELECTEURS>` est la liste validée à la question d’entrée. La
  légende des relecteurs ne nomme que les cinq rôles de ce mode (R1 incohérences · R2
  vocabulaire · R3 parcours · R4 recherche · R5 avocat du diable), sans aucun des deux
  relecteurs concurrents du gabarit, qui n’existent pas ici ;
- la synthèse regroupe par **thème** (phase 1), pas par problème : une ligne du tableau
  par thème, dont la cellule « Groupe » résume les problèmes qu’il porte ;
- le registre porte une section par axe, puis une par famille, puis « À protéger » —
  pas par groupe de la synthèse. Le « quoi vivant » va dans la règle du site ou de
  famille, jamais dans « la règle de l’écran ». Le reste du gabarit 4 (légende, un ❌
  porte sa raison, un 🔎 dit comment le constater, un 🎫 n’est jamais ouvert) vaut tel
  quel ;
- l’appui et la gravité : les colonnes « Appui », « Gravité (répartition) » et « Gravité
  retenue » du gabarit 3, et sa section « Non retrouvés », valent tels quels pour ce mode ;
  la gravité retenue se recale sur les tâches clés de la fiche du site
  (`steps/revue-commun.md`, § La fiabilité des constats) ;
- la fiche d’objectif : ce mode n’écrit pas la section « Objectif lu à l’aveugle contre
  fiche » du gabarit 3, car son rôle 1 ne reçoit pas la question « À quoi sert cet écran,
  et pour qui ? » ; sa ligne « Usage » porte l’usage de la fiche du site, ou « aucune » ;
- la marque (`## Le niveau marque`) : ce mode n’écrit pas la section « Impression contre
  personnalité » du gabarit 3, car ses relecteurs n’ont pas reçu la question des trois
  mots ; la mention du trait de la marque au gabarit 4 (« la ligne ✅ d’un principe acté
  porte aussi le trait… ») s’y applique aux axes.

## Fondations — question d’entrée

Avant la phase 0, présente **en un bloc** :

- l’**adresse de base** du site (`<ADRESSE_BASE>`) ;
- l’**accès** au site : public ou état de session, selon `steps/revue-commun.md`,
  § L’accès au site, cité sans le recopier (la commande qui produit le fichier, son
  emplacement, la recommandation hors production, le sélecteur propre à la page
  connectée, l’accès jamais repris d’une revue précédente). Les fondations n’en
  retiennent que ces deux : le navigateur de l’utilisateur, que ce fichier décrit aussi,
  n’y est pas offert ;
- les **tailles d’écran** de référence : un nom, une largeur, une hauteur chacune,
  selon `steps/revue-commun.md`, § Les écrans de référence, que ce mode cite sans
  le recopier. Ces régimes lisent la règle du site : propose-la d’après les niveaux
  que ce même bloc propose, et recalcule les tailles si la réponse corrige un niveau ;
- les **références du domaine** à consulter, lues par le rôle 4 ;
- le **dossier des règles** (`<EMPLACEMENT_REGLES>`) et le **dossier des revues** du
  projet ;
- le **niveau de chaque règle existante** : site, famille ou écran, proposé d’après son
  titre et ses `paths:` comme en phase 0 de `/axes-site --relire`, validé par
  l’utilisateur ; le fichier désigné comme règle de marque n’y figure pas ;
- la **règle de marque** (`aucune`, ou un chemin relatif à la racine du projet), selon
  `## Le niveau marque` : valeur proposée, refus de placement et ligne « pas de règle de
  marque : niveau absent » y sont décrits ;
- la **fiche du site** : les utilisateurs, les tâches clés, et ce qu’on sait de l’usage
  (ce que dit chaque source disponible, ou `aucune`), selon `steps/revue-commun.md`,
  § La fiche d’objectif et l’usage, cité sans le recopier. Elle se propose d’après les
  paramètres de la passe de fondations la plus récente
  (`<dossier des revues>/site-<AAAA-MM-JJ>/parametres.md`, la date la plus grande),
  sinon d’après ce que le dépôt montre ; la question d’entrée affiche la source ;
- les **tâches du rôle 3**, dérivées des tâches clés de la fiche et **validées** ici, dans
  la même réponse que la fiche : elles arrivent au rôle 3 par le trou
  `<TACHES_PARCOURS>`, il ne les choisit plus. Recalcule-les si la réponse corrige la
  fiche ;
- la **liste des relecteurs** : les cinq rôles de § Fondations — les relecteurs, avec le
  rôle 5 retiré si les niveaux proposés ne laissent aucune règle, et le rôle 4 signalé
  « sans point de départ » si aucune référence du domaine n’est donnée. La liste des
  relecteurs et les régimes (§ Fondations — les régimes) se calculent sans le fichier de
  marque : une marque seule dans `<EMPLACEMENT_REGLES>` laisse le régime « aucune règle
  d’interface » et le rôle 5 retiré. Recalcule-la si la réponse corrige un niveau, une
  référence ou la règle de marque.

« Page » désigne ici un écran du site (une adresse), et « taille d’écran » une largeur et
une hauteur : les deux mots ne se confondent pas.

Propose des valeurs d’après ce que le dépôt montre (exemple, whereismycard : les règles
dans `.claude/rules`). Puis **attends la réponse** : on se met d’accord sur les
relecteurs retenus et les paramètres **avant** de lancer quoi que ce soit. Seule la
réponse lance la phase 0.

À la réponse, et avant d’y écrire quoi que ce soit : résous `<DOSSIER_REVUE>` et
`<DOSSIER_ORCHESTRATION>` (§ Fondations — les relecteurs), vide-les puis recrée-les,
puis écris les paramètres retenus dans `parametres.md` de `<DOSSIER_ORCHESTRATION>`.
Ce vidage est le seul de la passe : la phase 0 ne le rejoue pas.

## Fondations — les régimes

Le régime se lit dans les niveaux validés à la question d’entrée, pas dans le script :
le script ne calcule pas les niveaux (§ Le script, plus haut). Deux régimes, constatés
une fois la réponse reçue.

- **Aucune règle d’interface** : le mode pose les axes. Il n’y a rien à citer, rien à
  ménager.
- **Au moins une règle existe, quel que soit son niveau** (site, famille ou écran) : le
  mode **complète** et ne réécrit rien. Un axe proposé qui recoupe un principe existant
  le cite au format de citation `P<n> (vit dans <fichier>)` au lieu de le redire. Un
  conflit avec un principe existant est présenté comme un mouvement à faire par
  `/axes-site --relire`, sans être tranché ici ; un axe acté dont la destination est
  un principe existant à enrichir est renvoyé au mouvement `enrichir`.

Exemple, whereismycard : le constat de départ se refait par
`grep -n -E "\*\*P[0-9]+ — " <dossier des règles>/*.md` ; la règle du site y porte des
principes, d’autres vivent dans la règle d’un écran. Régime « complète ».

## Fondations — les phases

| Phase | Contenu | Arrêt |
|---|---|---|
| 0. Inventaire | `inventaire` des règles ; liste des pages du projet ; échantillon proposé : une page par famille pressentie, plus la page la plus visitée si elle est connue ; familles pressenties | l’utilisateur valide l’échantillon et les familles pressenties |
| 1. Relecture transversale | captures de l’échantillon, relecteurs vierges aux cinq rôles transversaux, synthèse par thème | l’utilisateur lit la synthèse |
| 2. Axes | les axes proposés, chacun avec ce qu’il interdit et une capture de l’échantillon où une page actuelle le viole | axe par axe |
| 3. Familles | les familles de pages, avec leurs `paths:` proposés et leurs principes propres | famille par famille |
| 4. Planche | une page qui montre chaque axe appliqué aux pages de l’échantillon où il mord, avant et après | l’utilisateur accepte la planche |
| 5. Recap | règle du site et règles de famille écrites, numéros pris par `prochain`, `verifier` joué, registre, carte des pages à refondre | l’utilisateur valide |

**Règle des arrêts.** Le skill ne passe jamais seul au-delà d’un arrêt du tableau :
seule une réponse de l’utilisateur lance la suite. Un silence, un « ok » sur autre chose
ou un enchaînement qui semble évident ne sont pas une réponse. L’axe suivant, la famille
suivante, la phase suivante ne se présentent pas dans le message qui rend la main.

## Fondations — phase 0

`<DOSSIER_REVUE>` et `<DOSSIER_ORCHESTRATION>` existent déjà : la réponse à la question
d’entrée les a vidés puis recréés, et `parametres.md` est dans le second : ne les vide pas.
Joue `inventaire` (`--root <RACINE_PROJET> --regles <EMPLACEMENT_REGLES>`) et présente
ses anomalies, puis ses informations : un doublon de numéro se corrige avec
`/axes-site --relire`, pas ici. Dresse ensuite la **liste des pages** du projet, d’après
ce que le dépôt montre (routes, plan du site), avec leur adresse.

Propose l’**échantillon** : une page par famille pressentie, plus la page la plus visitée
si l’utilisateur la connaît. Une famille pressentie est un ensemble de pages qui se
ressemblent par leur fonction (listes, fiches, formulaires, tableaux de bord…) ; tu les
proposes d’après les pages, l’utilisateur les valide. Ces familles pressenties
deviennent la liste des thèmes du format de rendu, plus « global ».

**Arrêt** : l’utilisateur valide l’échantillon et les familles pressenties. Rends la
main.

## Fondations — phase 1

Joue les captures de l’échantillon (§ Fondations — les captures), écris le brief et les
consignes (gabarits 1 et 2 de `steps/axes-site-gabarits.md`), copie les règles
existantes dans `<DOSSIER_REVUE>/regles/` si le rôle 5 est retenu — sans le fichier
désigné comme règle de marque, qui n’y est pas copié : la consigne du rôle 5 n’en change
pas —, puis lance les relecteurs (§ Fondations — les relecteurs). Sur un accès par état de session,
`<NOTE_ACCES>` des gabarits 1 et 2 vaut « site derrière connexion : tâches et mesures sur
captures » (les relecteurs n’ont pas de session) ; sinon, vide. Quand tous les rapports
sont là, lis-les en entier, vérifie les constats (`steps/revue-commun.md`, § La fiabilité
des constats), puis écris `synthese.md` dans `<DOSSIER_ORCHESTRATION>`, regroupé par **thème**,
avec le groupe « À protéger », l’appui et la gravité retenue de chaque thème et la section
« Non retrouvés ». Dans le gabarit 3, `<ECRAN>` et `<DATE>` se lisent comme
l’énonce § Fondations — mode par défaut. Présente la synthèse.

**Arrêt** : l’utilisateur lit la synthèse. Rends la main.

## Fondations — phase 2

Propose les axes, **un par message**. Chacun est une proposition de principe du site, et
porte les trois choses de § Fondations — un axe doit mordre : son énoncé, ce qu’il
interdit, et au moins une capture de l’échantillon où une page actuelle le viole. Dis
aussi qui l’a soulevé dans la relecture et ce que le recoupement avec les règles
existantes donne (§ Fondations — les régimes). Un axe n’a pas de numéro à ce stade
(§ Fondations — phase 5). Un axe qui ne s’appuie que sur des thèmes 🔎 de la synthèse le
dit en le proposant : « fondé sur un avis seul, à constater » ; rien n’est retiré,
l’utilisateur tranche en le sachant.

Chaque axe porte aussi deux lignes, qu’il est proposé avec : la **tâche clé du site** qu’il
sert (celles de la fiche du site, § Fondations — question d’entrée), ou « aucune » et
pourquoi (cohérence, accessibilité, marque), et ce qu’il fait céder, sous la forme « X, même
au détriment de Y » (la ligne « L’emporte sur », § Les mouvements, « Les formats »). Quand
tu ne sais pas nommer Y, dis-le en proposant : l’utilisateur tranche, et la ligne s’écrit
« L’emporte sur : aucune qualité nommée ». Ces deux lignes ne sont pas des conditions
d’admission : elles n’ajoutent pas une quatrième condition aux trois choses de § Fondations
— un axe doit mordre.

Quand une règle de marque est retenue (`## Le niveau marque`), lis-la avant de proposer
le premier axe : chaque axe proposé dit alors quel trait de la marque il traduit, ou
qu’il n’en traduit aucun. Sans règle de marque, cette phase est inchangée.

Un axe qui ne passe pas le critère de la règle du site (`## Critère de la règle du site`,
plus haut) n’est pas écarté pour autant : il part en phase 3, dans la famille qu’il
concerne.

**Arrêt** : axe par axe. L’utilisateur accepte, modifie ou refuse.

## Fondations — phase 3

Découpe les pages du site en **familles**. Pour chaque famille : son nom, les pages
qu’elle regroupe, les `paths:` proposés d’après les fichiers que le dépôt montre
(l’utilisateur les valide), et ses principes propres, c’est-à-dire les axes de la
phase 2 qui ne valent que pour elle, plus ceux que la relecture a montrés.
Une famille qui a déjà une règle : complète-la (§ Fondations — les régimes).

Chaque principe propre d’une famille porte les mêmes deux lignes que les axes (§ Fondations
— phase 2) : la tâche qu’il sert (une tâche clé de la fiche du site, ou « aucune » et
pourquoi) et « L’emporte sur », proposées avec lui dans l’arrêt de sa famille.

**Arrêt** : famille par famille, une par message. L’utilisateur accepte, modifie ou
refuse.

## Fondations — phase 4

Fais une **planche** : une page qui montre chaque axe accepté appliqué aux pages de
l’échantillon où il mord, avant (la capture) et après. Le skill décrit ses exigences,
pas un outil : la planche dépend des pages et des données, comme la maquette de
`/refonte-ecran`. Elle est autonome (un fichier ouvrable sans serveur, données réelles),
elle laisse basculer d’une taille d’écran de référence à l’autre, et elle marque ce qui
est factice (reprends sur ces points le gabarit 5 de `steps/refonte-ecran-gabarits.md`).
Tout chiffre que tu annonces dessus se mesure. Ce que tu mesures ou captures
toi-même passe par Playwright en Node (le script de captures, ou un script à toi),
jamais par le navigateur de l’utilisateur : le redimensionner gênerait une autre
passe lancée en parallèle. Range-la là où le projet range ses
maquettes (le dépôt le montre ; demande-le s’il n’y en a pas), jamais dans
`<EMPLACEMENT_REGLES>`.

**Arrêt** : l’utilisateur accepte la planche. Rends la main.

## Fondations — phase 5

Écris les artefacts, séparés :

- la **règle du site** : les axes acceptés qui passent le critère, au format de
  définition `**P<n> — titre**` avec ses lignes (§ Les mouvements, « Les formats » :
  « Tâche servie » et « L’emporte sur »). Les `paths:` qui l’injectent sur les fichiers
  d’interface se proposent d’après le dépôt ;
- les **règles de famille**, une par famille acceptée, avec leurs `paths:` et leurs
  principes propres, écrits au format de définition avec ses lignes (§ Les mouvements,
  « Les formats ») ;
- le **registre** (`decisions.md`, gabarit 4 de `steps/refonte-ecran-gabarits.md`, lu
  pour ce mode : § Fondations — mode par défaut) : par axe et par famille, ✅ acté, ❌
  refusé avec sa raison, 🔎 à constater ; pour un axe acté dont la destination est un
  principe existant, la ligne `↪ enrichir P<n>` sous son contenu ✅ (la forme que le
  mouvement `enrichir` lit). Ses trous `<MAQUETTES>` et `<LISTE_RELECTEURS>`
  se lisent comme cette section l’énonce ;
- la **carte des pages à refondre**, `carte-ecrans.md` (§ Fondations — la carte des
  pages à refondre). Propose **une tâche principale par page**, tirée des tâches clés de
  la fiche du site et de ce que la page fait (son adresse, la relecture si elle est dans
  l’échantillon) : l’utilisateur la valide avec la carte, dans l’arrêt de cette phase.

Quand une règle de marque est retenue (`## Le niveau marque`), l’écriture ne touche
jamais la règle de marque. Le registre porte alors, sur la ligne ✅ de chaque axe acté, le
trait de la marque qu’il traduit (ou « aucun trait ») ; un écart constaté entre un axe
acté et la marque est signalé dans la liste des fichiers rendue, jamais corrigé dans la
marque.

Les numéros se prennent au script, **au moment d’écrire** : écris un principe, puis
rappelle `prochain` (`prochain --root <RACINE_PROJET> --regles <EMPLACEMENT_REGLES>`)
pour le suivant — un numéro que tu as écrit est déjà pris, et un numéro n’est jamais
retenu d’avance, jamais déduit d’un numéro lu plus tôt dans la conversation. Sous le
régime « complète », rien de l’existant n’est réécrit : les principes neufs s’ajoutent,
les recoupements se citent.

Avant de rendre la main, joue `verifier` : un code non nul est un doublon de numéro,
à corriger avant le récap. Rends ensuite la liste des fichiers écrits.

**Arrêt** : l’utilisateur valide les règles, leurs `paths:`, le registre et la carte.

## Fondations — un axe doit mordre

Un axe proposé porte trois choses : son énoncé, ce qu’il interdit, et au moins une
capture de l’échantillon où une page actuelle le viole. Sans capture qui le montre
violé, ce n’est pas un axe et il n’est pas proposé : un axe qui n’interdit rien non
plus. Le nombre d’axes n’est pas fixé : il suit ce critère, et celui de la règle du
site (`## Critère de la règle du site`). Ce qui ne passe pas ce critère va dans une règle
de famille.

## Fondations — les relecteurs

Cinq rôles, transversaux ; la liste retenue se valide à la question d’entrée. Leurs
consignes sont dans `steps/axes-site-gabarits.md`, gabarit 2.

| # | Rôle | Lit les règles ? | But |
|---|---|---|---|
| 1 | **Incohérences entre pages** | ⛔ non | un même objet montré ou nommé de plusieurs façons d’une page à l’autre |
| 2 | **Vocabulaire** | ⛔ non | les libellés d’une page à l’autre, les mots du domaine |
| 3 | **Parcours inter-pages** | ⛔ non | des tâches de la fiche du site qui traversent plusieurs pages |
| 4 | **Recherche** | ⛔ non | les principes reconnus du domaine, sources à l’appui, avant de regarder le site |
| 5 | **Avocat du diable** | ✅ oui | challenger les règles existantes |

Les rôles de `/refonte-ecran` ne sont pas lancés : ce mode lance ces cinq-là, et
eux seuls. Seul le rôle 5 lit les règles. Le rôle 5 est retiré quand il n’y a aucune
règle d’interface (régime « aucune règle »), et la liste le dit. Sans référence du
domaine, le rôle 4 cherche sans point de départ ; dis-le dans la liste.

**La barrière des relecteurs vierges.** Elle est écrite dans `steps/revue-commun.md`,
§ La barrière des relecteurs vierges ; ce qui suit n’en garde que ce qui est propre à ce
mode. Le dossier de revue de ce mode est `<tmp>/axes-site-<projet>-<AAAA-MM-JJ>/`, où
`<tmp>` est le dossier temporaire du système : deux projets, ou deux worktrees, lancés
le même jour ne partagent ainsi pas de dossier (et le vidage de l’un n’efface pas le
travail de l’autre). Le chemin se résout par :

```bash
node -e "const p=require('path');console.log(p.join(require('os').tmpdir(), 'axes-site-' + p.basename(p.resolve(process.argv[1])) + '-' + process.argv[2]))" "<RACINE_PROJET>" "<AAAA-MM-JJ>"
```

Sa sortie est `<DOSSIER_REVUE>`. Il contient les captures communes, la copie des règles
(`regles/`, lue par le seul rôle 5) et le brief commun `brief-relecteurs.md`, avec le
`retours/` que les relecteurs y écrivent.

`<DOSSIER_ORCHESTRATION>` est le dossier frère, résolu par :

```bash
node -e "const p=require('path');console.log(p.join(require('os').tmpdir(), 'axes-site-' + p.basename(p.resolve(process.argv[1])) + '-' + process.argv[2] + '-orchestration'))" "<RACINE_PROJET>" "<AAAA-MM-JJ>"
```

Il contient `parametres.md`, `consignes-relecteurs.md`, les configurations du script de
captures, les synthèses, `decisions.md` et `carte-ecrans.md`. Le nom des deux dossiers ne
dépend que du projet et de la date : une revue précédente du même jour, dans ce projet,
y a laissé ses fichiers.
**Vide les deux dossiers avant d’écrire** (supprime-les s’ils existent, puis recrée-les),
sinon un relecteur hérite des rapports d’une passe antérieure. Ce vidage a lieu une seule
fois par passe, à la réponse à la question d’entrée, avant l’écriture de `parametres.md` :
le rejouer plus tard effacerait ce qui est déjà écrit.

**Le lancement.** Il suit `steps/revue-commun.md`, § Le lancement des relecteurs, avec
les gabarits 1 et 2 de `steps/axes-site-gabarits.md` : ce mode n’ajoute aucun complément
au prompt d’un relecteur.

## Fondations — les captures

Le script de captures de `/refonte-ecran` (`tools/refonte-ecran/captures.mjs`) prend une
seule adresse par configuration, et ses « écrans » sont des tailles d’écran (constat :
`grep -n "url\|largeur" tools/refonte-ecran/captures.mjs`). La phase 1 écrit donc
**une configuration par page de l’échantillon**, `<PAGE>.json` dans
`<DOSSIER_ORCHESTRATION>`, chacune avec sa propre sortie : `captures/<page>/` sous
`<DOSSIER_REVUE>`, pour que les `mesures.json` ne s’écrasent pas. Chaque configuration
porte l’adresse de la page, les tailles d’écran de la question d’entrée, les états à
capturer et le sélecteur du premier élément utile s’il y en a un, et une sortie
absolue : une sortie relative se lirait depuis le dossier du fichier de configuration,
pas depuis le répertoire d’où tu lances `node`. Quand l’accès retenu est un état de
session, chaque configuration porte aussi `etatSession` (le chemin du fichier, dans le
dossier des sessions) et le sélecteur du premier élément utile y est obligatoire, propre
à la page connectée.

Joue le script une fois par configuration, avec `node`, en lui passant la configuration
puis `<RACINE_PROJET>`. Il résout Playwright depuis le `node_modules` du **projet** :
s’il en est absent, dis-le et arrête-toi, sans rien installer — c’est à l’utilisateur de
décider. Mesurer plutôt qu’estimer : toute hauteur et toute position que tu avances vient
d’un `mesures.json`.

Le script contrôle `etatSession` avant de charger Playwright : un fichier absent ou hors
du dossier des sessions le fait sortir en code non nul, en nommant le chemin ; dis-le et
arrête-toi, sans produire le fichier toi-même. Sur chaque page ouverte, un premier
élément utile introuvable écrit un avertissement sur la sortie d’erreur (écran et état
nommés, « session expirée ou page de connexion ? » avec un état de session) ; le code de
sortie ne change pas. Lis-le : regarde la capture, et si c’est la page de connexion,
arrête-toi et dis-le (arrêt d’anomalie) — ne lance pas les relecteurs sur elle.

## Fondations — la carte des pages à refondre

Le recap rend `carte-ecrans.md` (gabarit 3 de `steps/axes-site-gabarits.md`) : chaque
page du site, sa famille, sa tâche principale, les axes qu’elle viole d’après la
relecture, et un ordre proposé. La colonne « Tâche principale » vient de la proposition de
la phase 5, validée avec la carte ; « non établie » ne reste que pour une page qu’aucune
tâche clé ne couvre. C’est l’entrée des `/refonte-ecran` qui suivent : chacun part d’une ligne de la
carte. Les pages hors de l’échantillon, que la relecture n’a pas vues, portent « non
vérifié » plutôt qu’une liste vide.

La carte se range avec la trace, dans `<dossier des revues>/site-<AAAA-MM-JJ>/`.

## Fondations — la trace

Les deux dossiers de `os.tmpdir()` servent au travail. Ce qui reste est copié depuis
`<DOSSIER_REVUE>` et `<DOSSIER_ORCHESTRATION>`, à plat, dans
`<dossier des revues>/site-<AAAA-MM-JJ>/` : `parametres.md`, le brief, les consignes
données, `retours/` (les rapports `.md`), `synthese.md`, `decisions.md`,
`carte-ecrans.md`, les captures communes en JPEG, les `mesures.json` et les
configurations du script de captures. Les captures que chaque relecteur fait pour
lui-même ne sont **pas** copiées.

Le skill n’ouvre aucun ticket et ne commite pas : la trace et les règles sont laissées
en arbre de travail, et le récap de fin liste les fichiers touchés. La décision d’ouvrir
un ticket reste à l’utilisateur.

Sur un accès par état de session, le récap de fin nomme aussi le **fichier d’état**
employé et son environnement, et rappelle la suppression d’une session de production,
comme `/refonte-ecran`, § Récap de fin.

Avec un usage `aucune` à la fiche du site, la synthèse et le récap de fin le disent :
« aucune donnée d’usage : la synthèse ne s’appuie que sur la relecture ».

---

## Règles strictes

- Le skill ne passe jamais seul au-delà d’un arrêt du tableau (§ Les phases de
  `--relire`, § Fondations — les phases).
- Le skill n’ouvre aucun ticket et ne commite pas.
- Un mouvement n’est groupé que s’il est sans effet sur le site ; dans le doute, il est à
  enjeu et passe seul.
- Le relecteur vierge ne reçoit rien de la conversation.
- Un principe qui bouge garde son numéro ; un numéro n’est jamais réutilisé.
- `enrichir` n’écrit qu’un texte acté dans un registre, jamais un texte rédigé par
  `--relire`.
- Le niveau d’une règle est proposé par le skill et validé par l’utilisateur ; le
  script ne le calcule pas.
- Le skill n’écrit jamais dans la règle de marque ; sans règle de marque retenue, il se
  déroule comme sans elle (§ Le niveau marque).
- Fondations : un axe sans capture qui le montre violé n’est pas proposé ; les sept
  rôles de `/refonte-ecran` ne sont pas lancés ; le régime « complète » ne réécrit rien.
