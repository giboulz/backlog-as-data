---
id: SKILL-220
title: Niveau marque optionnel au-dessus du site pour /axes-site et /refonte-ecran
type: ticket
status: shipped
priority: should
exec:
  model: sonnet
  effort: high
  review: light
  matured: 2026-11-01
---

# SKILL-220

> Ouvert le 2026-11-01 depuis une session whereismycard (charte graphique). Option
> retenue par l'utilisateur : un niveau dédié, connu des deux skills (et non une section
> glissée en tête de la règle du site). Maturé le 2026-11-01 : les quatre questions
> ouvertes sont tranchées en § Décision (D1 à D6), après challenge (§ Challenge).

## Problème

`/refonte-ecran` lit trois niveaux de règles d'interface : le site, une famille
d'écrans, l'écran (`commands/refonte-ecran.md` § Les règles). `/axes-site` pose les
axes du site à partir de l'observation des pages. **Ni l'un ni l'autre ne connaît
l'image de marque** d'un projet : son positionnement, sa personnalité, ses actifs
distinctifs, sa voix. `grep -nE "marque|identit|voix" commands/axes-site.md` ne rend
qu'une occurrence, et sans rapport : le verbe « elle marque ce qui est factice »
(§ Fondations — phase 4). Le même grep sur `commands/refonte-ecran.md` ne rend rien.

Conséquences sur un projet qui a une marque :

- les axes du site et les principes d'écran ne disent pas quelle part de la marque ils
  traduisent ; deux refontes peuvent tirer l'identité dans deux sens ;
- les maquettes partent neutres, puis la signature est rajoutée après coup ;
- aucun relecteur ne vérifie que l'écran porte la signature, ni que le ton est juste ;
- une règle de marque posée à côté des trois niveaux serait lue au hasard, ou pas du
  tout. **Constaté à la maturation** : le script `tools/axes-site/regles.mjs` ne classe
  **aucune** règle dans un niveau — « le niveau d'une règle est proposé par le skill et
  validé par l'utilisateur ; le script ne le calcule pas » (`commands/axes-site.md`,
  § Règles strictes ; commentaire d'en-tête du script, lignes 12-13). Il lit **tous**
  les `.md` de `--regles` (`listerMd`, récursif) et n'y compte que les définitions
  `**P<n> — `, pierres tombales, renvois et citations ; une anomalie n'y naît que d'un
  doublon de numéro ou d'un motif `paths:` qui ne couvre aucun fichier
  (`calculerAnomalies`). Moyen :
  `grep -n "listerMd\|calculerAnomalies\|le niveau d'une règle" tools/axes-site/regles.mjs`.

Exemple (whereismycard) : le système visuel est maîtrisé (tokens, trois règles, gardes
hex), mais la couche marque (positionnement, actifs distinctifs désignés, voix en
4 langues) n'est écrite nulle part ; les refontes d'écran ne peuvent donc pas s'y
référer.

## Décision

Un **niveau « marque » optionnel**, au-dessus du site, connu explicitement de
`/axes-site` et de `/refonte-ecran`.

**Contrainte n°1, non négociable : un projet sans marque ne voit aucune différence.**
Les deux skills tournent aussi sur des sites qui ne sont pas des marques (outils
personnels, sites internes). Sans règle de marque, leur comportement, leurs phases,
leurs relecteurs et leurs livrables sont **strictement ceux d'aujourd'hui**. Le seul
écart toléré : une ligne dans le récapitulatif des paramètres (la question d'entrée et
`parametres.md`), « pas de règle de marque : niveau absent », sur le modèle des rôles 3
et 4 retirés faute de règle (`commands/refonte-ecran.md` § Les relecteurs). Le skill ne
pousse jamais à en créer une.

**Ce que porte le niveau marque** : le positionnement, la personnalité (quelques
adjectifs, et ce que le projet n'est pas), les actifs distinctifs désignés, la voix.
Pas de règle d'interface : celles-ci restent aux trois niveaux existants.

**Quand une règle de marque existe :**

- `/axes-site`, fondations : la marque est lue **avant** de proposer les axes ; chaque
  axe proposé dit quel trait de la marque il traduit, ou qu'il n'en traduit aucun.
- `/refonte-ecran`, phase 2 : la marque est lue avec les trois niveaux, avant de
  proposer un principe.
- `/refonte-ecran`, phase 3 : la maquette applique d'office les actifs distinctifs et
  la voix.
- Relecteur **conformité** (rôle 3) : il vérifie aussi que l'écran porte la signature
  (actifs présents, ton juste, dans chaque langue que l'écran montre — D5).
- Relecteur **avocat du diable** (rôle 4) : il peut challenger la marque elle-même
  quand elle gêne l'écran.
- **Test à l'aveugle** : les relecteurs vierges (rôles 1 et 2) ne lisent toujours pas
  la marque. On ajoute une question à leur consigne : « quelle impression dégage cet
  écran, en trois mots ? ». La synthèse compare leurs réponses à la personnalité
  déclarée. C'est la seule façon de mesurer si la marque passe, sans la souffler.
- Comme pour la règle du site, une refonte **n'écrit jamais** dans la règle de marque :
  elle peut seulement signaler un écart à l'utilisateur.

### Questions tranchées à la maturation (2026-11-01)

> Amendée le 2026-12-05 (escalade E1 ci-dessous) : « ni une règle copiée pour un
> relecteur » est contredit par la Portée 2.5 ; le contrat vivant est
> `commands/axes-site.md`, § Le niveau marque (« ni une règle copiée avec les règles
> d'interface pour un relecteur »).

- **D1 — Détection : un seul canal, un paramètre « règle de marque » de la question
  d'entrée, dans chaque mode** (`/refonte-ecran` ; fondations et `--relire` de
  `/axes-site`). Jamais un nom de fichier conventionnel, un champ de frontmatter, ni une
  valeur de niveau. Les deux skills ont déjà le motif : le niveau d'une règle « n'est
  pas une donnée du fichier », le skill le propose et l'utilisateur le valide
  (`commands/axes-site.md`, § Phase 0). Le paramètre vaut un chemin de fichier relatif à
  la racine du projet, ou **`aucune`**. Valeur **proposée** : celle d'une revue
  précédente du même projet (son `parametres.md`), sinon un fichier **Markdown** du
  dépôt dont le titre nomme la marque ; à défaut, `aucune`. Un projet sans marque n'a
  donc rien à déclarer : il valide le bloc comme aujourd'hui, et `aucune` s'écrit « pas
  de règle de marque : niveau absent » — la ligne tolérée par la contrainte n°1.
  **Le fichier désigné est écarté des niveaux d'interface partout** : il n'est ni l'un
  des trois niveaux lus par `/refonte-ecran`, ni une règle dont `/axes-site` valide le
  niveau, ni une règle copiée pour un relecteur, ni une règle qui compte dans une
  condition de retrait de rôle ou dans les régimes des fondations. Avec `aucune`, tout
  fichier de `<EMPLACEMENT_REGLES>` est une règle comme aujourd'hui.
- **D2 — `regles.mjs` : aucune modification.** La marque ne porte **aucun principe
  numéroté** (pas de `**P<n> — `) : ses traits se citent par leur section (« la
  personnalité », « les actifs distinctifs »). Le script ne calculant aucun niveau, un
  fichier de marque rangé dans `<EMPLACEMENT_REGLES>` n'y ajoute ni principe ni numéro :
  `prochain` et `verifier` n'en sont pas affectés. Ses `paths:`, s'il en porte, sont
  traités comme ceux de toute règle — un motif qui ne couvre aucun fichier reste une
  anomalie de l'`inventaire`, et c'est juste. Une citation `P<n>` dans sa prose compte
  comme citation, sans effet sur `prochain`. Un garde le fixe (§ Tests, M10).
- **D3 — `/axes-site --relire` : la marque reste hors du rangement.** Elle n'est pas un
  niveau d'interface : aucun mouvement ne la vise ni n'en part. Désignée à la phase 0
  (D1), elle n'a pas de niveau à valider et la phase 1 ne la copie **pas** dans
  `<DOSSIER_LECTURE>`. Signaler un principe d'interface qui relèverait de la marque
  n'est pas fait (§ Hors-scope).
- **D4 — Le test à l'aveugle sans marque : retiré.** Sans règle de marque, aucune
  consigne de rôle ne change (contrainte n°1) : la question des trois mots n'est posée
  que quand une règle de marque est retenue.
- **D5 — Les langues vérifiées sont celles que l'écran relu montre** (préco non
  contestée, § Challenge 3). Le rôle 3 vérifie la voix dans chaque langue que <OBJET>
  montre ; une langue que la marque déclare et que <OBJET> ne montre pas est listée
  « non vérifiée » **hors** du tableau aux quatre statuts — la phase 3.5 n'a donc pas à
  la corriger.
- **D6 — Placement refusé : une règle sans `paths:` sous `.claude/rules`** (préco non
  contestée, § Challenge 1). Un tel fichier est chargé dans toutes les sessions du
  projet, sous-agents relecteurs compris : les rôles 1 et 2 connaîtraient la marque et
  le test à l'aveugle ne mesurerait rien. Quand la règle de marque retenue est dans un
  dossier `.claude/rules` (à n'importe quelle profondeur du chemin) **et** que son
  frontmatter ne porte pas de `paths:`, le skill s'arrête à la question d'entrée (arrêt
  d'anomalie), le dit, et propose de lui donner des `paths:` ou de la ranger hors de
  `.claude/rules` (par exemple `docs/`) — il ne déplace ni ne modifie rien. Une règle
  avec `paths:` reste admise : la barrière des relecteurs (dossier sous `os.tmpdir()`)
  la tient déjà à l'écart, comme toute règle à `paths:`.

## Portée

Dépôt cible : `claude-config` (`$HOME/.claude`). Le domicile du niveau marque est
`commands/axes-site.md` ; `commands/refonte-ecran.md` le **cite** par son chemin et son
titre, sans le recopier — exactement comme il cite déjà `## Critère de la règle du
site` (`commands/refonte-ecran.md`, § Phase 2).

### 1. `commands/axes-site.md`

1. **Nouvelle section `## Le niveau marque`**, placée juste après
   `## Critère de la règle du site`. Elle porte, et elle seule : ce que le niveau porte
   (positionnement, personnalité, actifs distinctifs, voix — pas de règle
   d'interface) ; la phrase « elle ne porte aucun principe numéroté » (D2) ; sa
   détection (D1 : le paramètre « règle de marque », sa valeur proposée, `aucune` =
   « pas de règle de marque : niveau absent », et l'exclusion du fichier désigné des
   niveaux d'interface) ; le refus de placement de D6 ; que **ni `/axes-site` ni
   `/refonte-ecran` n'écrivent jamais dans la règle de marque** — ils signalent un
   écart à l'utilisateur ; qu'elle est hors du rangement de `--relire` (D3) ; que le
   skill ne pousse jamais à en créer une ; et la **contrainte n°1**, énoncée comme une
   règle : sans règle de marque retenue, rien de ce que cette section décrit ne
   s'applique, et les deux skills se déroulent comme sans elle. Elle se clôt, comme la
   section du critère, par : « Cette section est le domicile du niveau marque. Les
   autres skills qui l'appliquent la citent par son chemin (`commands/axes-site.md`)
   et son titre, sans la recopier. »
2. **`--relire`, Phase 0** : le bloc d'entrée gagne la puce **règle de marque** (D1),
   avec renvoi à `## Le niveau marque` ; le fichier désigné n'a pas de niveau à valider.
3. **`--relire`, Phase 1** : la copie des fichiers de `<EMPLACEMENT_REGLES>` exclut le
   fichier désigné comme règle de marque.
4. **Fondations — question d'entrée** : une puce **règle de marque** (D1). Le fichier
   désigné n'apparaît pas dans la puce « niveau de chaque règle existante ». La liste
   des relecteurs et les régimes se calculent **sans** lui : une marque seule dans
   `<EMPLACEMENT_REGLES>` laisse le régime « aucune règle d'interface » et le rôle 5
   retiré. Le recalcul existant (« Recalcule-la si la réponse corrige un niveau ou une
   référence ») couvre aussi une réponse qui corrige la règle de marque.
5. **Fondations — mode par défaut, « Les gabarits 3 et 4 … lus pour ce mode »** : ce
   mode n'écrit **pas** la section « Impression contre personnalité » du gabarit 3
   (Portée 3.2) — ses relecteurs n'ont pas reçu la question des trois mots ; et la
   mention du trait au gabarit 4 (Portée 3.3) s'y applique aux axes.
6. **Fondations — phase 1** : la copie des règles existantes dans
   `<DOSSIER_REVUE>/regles/` (rôle 5) exclut le fichier de marque — la consigne du
   rôle 5 reste celle d'aujourd'hui.
7. **Fondations — phase 2** : quand une règle de marque est retenue, l'orchestrateur la
   lit **avant** de proposer le premier axe, et chaque axe proposé dit **quel trait de
   la marque il traduit, ou qu'il n'en traduit aucun**. Sans règle de marque, la
   phase 2 est inchangée.
8. **Fondations — phase 5** : l'écriture ne touche jamais la règle de marque ; le
   registre porte, sur la ligne ✅ de chaque axe acté, le trait qu'il traduit (Portée
   3.3) ; un écart constaté entre un axe acté et la marque est signalé dans la liste
   des fichiers rendue, jamais corrigé dans la marque.
9. **Règles strictes** : une puce « Le skill n'écrit jamais dans la règle de marque ;
   sans règle de marque retenue, il se déroule comme sans elle (§ Le niveau marque). »

### 2. `commands/refonte-ecran.md`

1. **§ Les règles** : une phrase après les trois niveaux — au-dessus du site, un
   **niveau marque optionnel**, défini dans `commands/axes-site.md`,
   `## Le niveau marque`, cité sans recopie ; lu en phase 2 avec les trois niveaux
   quand une règle de marque est retenue ; jamais écrit ; le fichier désigné n'est
   aucun des trois niveaux.
2. **§ Question d'entrée** : une puce **règle de marque** (D1), avec renvoi à la
   section de 1.1. Elle **n'entre pas** dans les régimes des écrans de référence, qui
   restent ceux d'aujourd'hui ; contrairement à l'accès, elle **peut** être reprise
   d'une revue précédente ; D6 s'y applique (arrêt d'anomalie). Si la réponse corrige la
   règle de marque, la liste des relecteurs se recalcule (règle de retrait, 2.3), comme
   la liste des écrans se recalcule déjà quand la réponse corrige l'emplacement des
   règles.
3. **§ Les relecteurs** : la règle de retrait devient « Sans règle écrite à aucun des
   trois niveaux (§ Les règles) ni règle de marque retenue, les rôles 3 et 4 sont
   retirés et la liste le dit. » — une marque seule leur donne de quoi lire. Le
   tableau des rôles et « Seuls les rôles 3 et 4 lisent les règles » sont inchangés :
   la marque n'entre chez eux que par `regles-et-choix.md`.
4. **§ Les relecteurs, « Le lancement »** : la phrase « le socle commun et la consigne
   de son rôle, le chemin de `<DOSSIER_REVUE>`, son rôle, rien d'autre » gagne « et,
   quand une règle de marque est retenue, le complément marque de son rôle
   (gabarit 2) » avant « rien d'autre ».
5. **§ Phase 1** : `regles-et-choix.md` porte aussi la règle de marque quand elle est
   retenue (copiée telle quelle, sous un titre qui la nomme), et une seule fois — elle
   n'est pas parmi « les règles des trois niveaux ». Les compléments marque du gabarit 2
   sont collés aux consignes des rôles 1 à 4 retenus quand une règle de marque est
   retenue, et seulement alors.
6. **§ Phase 2** : la marque est lue avec les trois niveaux, avant de proposer un
   principe ; un principe qui traduit un trait de la marque le dit, et ce trait est
   noté au registre (Portée 3.3).
7. **§ Phase 3** : quand une règle de marque est retenue, la maquette applique d'office
   les actifs distinctifs et la voix ; la liste `<FACTICE>` ne les déclare pas factices.
8. **§ Phase 3.5** et **§ Phase 4** : `regles-et-choix.md` garde la règle de marque à
   chaque mise à jour ; le complément marque du rôle 3 s'applique à l'agent de
   conformité de la phase 3.5 comme au rôle 3 de la phase 4. Une langue « non
   vérifiée » (D5) n'est pas un écart à corriger.
9. **§ Phase 5** : la refonte n'écrit jamais dans la règle de marque.
10. **§ Récap de fin** : quand une règle de marque est retenue, le récap rend les
    **écarts à la marque signalés** pendant la passe (par le rôle 3, le rôle 4 ou la
    comparaison des impressions) et les langues non vérifiées, pour que l'utilisateur
    décide ; le skill n'y écrit rien.
11. **§ Règles strictes** : la puce « seuls les rôles 3 et 4 lisent les règles » est
    complétée — « la règle de marque comprise ; les rôles 1 et 2 n'en reçoivent que la
    question des trois mots ».

### 3. `steps/refonte-ecran-gabarits.md`

1. **Gabarit 2** :
   - la phrase d'en-tête « le socle commun, puis la consigne de son rôle, rien
     d'autre » gagne la même mention qu'en 2.4 ;
   - un bloc **`### Compléments marque`**, placé après la consigne du rôle 7, ouvert
     par la phrase : « Collé à la fin de la consigne du rôle, seulement quand une règle
     de marque est retenue ; sans elle, aucune consigne ne change. » Trois puces, chacune
     un texte cité entre guillemets à coller tel quel :
     - **rôles 1 et 2** : « Termine ton rapport par une section « Impression » : quelle
       impression dégage <OBJET>, en trois mots ? » — ce texte ne nomme pas la marque,
       que ces rôles ne connaissent pas ;
     - **rôle 3** : vérifier aussi que <OBJET> porte la signature décrite par la règle
       de marque de `<PRINCIPES_ET_DECISIONS>` — actifs distinctifs présents, ton juste,
       dans chaque langue que <OBJET> montre —, chaque point ayant une ligne du tableau
       final aux quatre statuts ; une langue que la marque déclare et que <OBJET> ne
       montre pas est listée « non vérifiée », hors du tableau (D5) ;
     - **rôle 4** : il peut challenger la marque elle-même quand elle gêne <OBJET>.
   - Les consignes `### Rôle 1` à `### Rôle 7` ne sont **pas** modifiées.
2. **Gabarit 3** : une section **« Impression contre personnalité »**, annoncée par
   « seulement quand une règle de marque est retenue » : pour R1 et R2, les trois mots
   rendus, la personnalité déclarée, et l'écart (concordant · partiel · écart). Un
   écart part dans les écarts à la marque du récap (2.10).
3. **Gabarit 4** : une phrase « Quand une règle de marque est retenue, la ligne ✅ d'un
   principe acté porte aussi le trait de la marque qu'il traduit, ou « aucun trait ». »
4. La déclaration des substitutions en tête ne gagne aucun trou : les compléments
   emploient `<OBJET>` et `<PRINCIPES_ET_DECISIONS>`, déjà déclarés.

`steps/axes-site-gabarits.md` n'est **pas** touché : les rôles des fondations ne
changent pas (§ Hors-scope), et le format de rendu partagé (gardé identique par le
test 35 de `axes-site-coherence.test.js`) reste intact.

### 4. Plafond de `steps/`

`PLAFOND_STEPS` (`__tests__/skill-size-ceiling-coherence.test.js`) est à marge nulle :
`steps/refonte-ecran-gabarits.md` grandit, le plafond se **rehausse**, au même motif que
SKILL-210 (texte de gabarit, pas de prose déplaçable — les compléments ne peuvent vivre
que là où l'orchestrateur colle les consignes). Valeur **re-mesurée** avec
`npx vitest run skill-size-ceiling` APRÈS rédaction définitive, jamais estimée par
delta ; commentaire daté sur le modèle des rehaussements précédents. État observé à la
maturation (non figé, une autre session peut bouger `steps/`) : 67112.

### Non-régression (contrôle 4)

Restent verts **sans retouche** : `refonte-ecran-coherence.test.js` cas 4 (tableau des
rôles inchangé), 15 (le motif `Sans règle écrite[^.]*rôles 3 et 4 sont retirés` tient
avec « ni règle de marque retenue », sans point dans l'intervalle), 16 et 43 (phrases
conservées) ; `axes-site-coherence.test.js` cas 35 (format de rendu non touché) et
SKILL-219 cas 5 (la consigne du relecteur de `--relire` n'est pas modifiée, seule la
copie est filtrée) ; `axes-site-regles-coherence.test.js` en entier (script non
modifié). ⚠️ À constater au codage : tout test qui découpe le gabarit 2 par
`split(/^### Rôle /m)` (idiome de `refonte-ecran-coherence.test.js`, cas T17) voit
désormais la part « Rôle 7 » courir jusqu'au bloc `### Compléments marque` exclu — le
bloc commence par `### `, pas par `### Rôle ` : la part s'arrête donc **au bout du
gabarit 2**, bloc compris ; si un test existant s'en trouve rougi, il se borne au
prochain `### ` (comme M12), sans retouche de son assertion. **Invalidé** :
`skill-size-ceiling-coherence.test.js` S5 (plafond de `steps/`), rehaussé en Portée 4.
Porteurs futurs (contrôle 1) : aucun ticket `todo`/`wip` ne cite `refonte-ecran`,
`axes-site` ni `regles.mjs` — moyen (sortie vide attendue) :
`for f in $(grep -rl "refonte-ecran\|axes-site\|regles.mjs" specs/*.md); do grep -H -m1 "^status:" $f; done | grep -E "status: (todo|wip)$"`.

## Hors-scope

- Écrire la marque d'un projet. Ce ticket apprend aux skills à **lire** un niveau
  marque ; le produire (inventaire, positionnement, actifs, voix) est un travail de
  projet, ou un futur skill dédié.
- Toute règle propre à un projet dans les skills : un projet n'y figure que comme
  exemple, dit tel.
- Les gardes mécaniques de la marque dans le code d'un projet (tokens, hex) : elles
  relèvent du projet.
- Le test à l'aveugle et un complément marque pour les **cinq rôles des fondations**
  de `/axes-site` : la décision ne les prévoit pas. En fondations, la marque n'agit que
  par l'orchestrateur (Portée 1.7) : **aucun relecteur ne confronte les axes à la
  marque**, à la différence du rôle 4 de `/refonte-ecran` — limite assumée.
- Signaler, dans `--relire`, un principe d'interface qui relèverait de la marque (D3).
- Toute modification de `tools/axes-site/regles.mjs` (D2).
- 🎫 **Durcir la barrière des rôles 1 et 2** (§ Challenge 2) : `regles-et-choix.md`,
  qui porte désormais la marque, vit dans `<DOSSIER_REVUE>`, le dossier même d'où
  travaillent les rôles 1 et 2 ; seul l'interdit de leur consigne (« N'ouvre aucun
  fichier de règles ») les en sépare. C'est déjà le cas pour les règles d'interface ;
  un dossier séparé pour les rôles 3 et 4 est un ticket à part. **Limite assumée** : le
  test à l'aveugle repose sur cet interdit déclaratif.

## Tests

Fichiers existants, nommés d'après leur sujet, chacun complété d'un `describe` SKILL-220.
Les locutions se cherchent sur le texte aplati (`platir`), comme dans le reste de ces
fichiers ; chaque cas documente sa **mutation-témoin**, rejouée au codage (elle rougit,
puis est restaurée par Edit, jamais par `git checkout`).

### `__tests__/axes-site-coherence.test.js`

- **M1** — `commands/axes-site.md` a une section `## Le niveau marque` qui nomme les
  quatre contenus (positionnement, personnalité, actifs distinctifs, voix), porte
  « aucun principe numéroté » et la phrase de domicile (« domicile du niveau marque »).
  Mutations, une par locution : retirer « actifs distinctifs » ; retirer « aucun
  principe numéroté » → rouge.
- **M2** — la même section énonce la contrainte n°1 (« comme sans elle »), la ligne
  « pas de règle de marque : niveau absent » et « ne pousse jamais à en créer une ».
  Mutations : retirer chacune → rouge.
- **M3** — la même section dit que ni `/axes-site` ni `/refonte-ecran` n'écrivent dans
  la règle de marque, qu'elle est « hors du rangement », et porte le refus de D6
  (`.claude/rules` et `paths:` nommés dans la même phrase). Mutations : retirer « hors
  du rangement » ; retirer la phrase de D6 → rouge.
- **M4** — le bloc d'entrée de la phase 0 de `--relire` et la question d'entrée des
  fondations portent chacun la puce « règle de marque ». Mutations : retirer l'une, puis
  l'autre → rouge.
- **M5** — la phase 1 de `--relire` et la phase 1 des fondations excluent le fichier de
  marque de leur copie. Mutations : retirer l'exclusion de chacune → rouge.
- **M6** — la phase 2 des fondations lit la marque avant le premier axe et fait dire à
  chaque axe le trait qu'il traduit « ou qu'il n'en traduit aucun ». Mutation : retirer
  « n'en traduit aucun » → rouge.
- **M7** — les règles strictes portent la puce de la marque. Mutation : la retirer →
  rouge.
- **M15** — § Fondations — mode par défaut exclut la section « Impression contre
  personnalité » pour ce mode ; la phase 5 des fondations porte le trait au registre et
  ne touche jamais la règle de marque. Mutations : retirer l'exclusion ; retirer « jamais
  la règle de marque » de la phase 5 → rouge.
- **M16** — la question d'entrée des fondations calcule relecteurs et régimes sans le
  fichier de marque. Mutation : retirer cette clause → rouge.

### `__tests__/refonte-ecran-coherence.test.js`

- **M8** — `commands/refonte-ecran.md` cite `## Le niveau marque` et
  `commands/axes-site.md`, et **ne recopie pas** la liste de contenus : le mot
  « positionnement » (propre à la liste, que la Portée 2 n'emploie nulle part) n'y figure
  pas. Mutations : retirer la citation du titre → rouge ; écrire « le positionnement »
  dans § Les règles → rouge.
- **M9** — une assertion par clause, chacune avec sa mutation (retirer la clause →
  rouge) : la puce « règle de marque » de la question d'entrée (2.2) ; « ni règle de
  marque retenue » (2.3) ; « le complément marque de son rôle » dans « Le lancement »
  (2.4) ; § Phase 1 fait porter la marque à `regles-et-choix.md` et colle les
  compléments (2.5) ; § Phase 2 lit la marque avec les trois niveaux (2.6) ; § Phase 3
  applique d'office actifs distinctifs et voix (2.7) ; § Phase 3.5 applique le
  complément du rôle 3 à l'agent de conformité (2.8) ; § Phase 5 n'écrit jamais dans la
  règle de marque (2.9) ; § Récap de fin rend les écarts à la marque et les langues non
  vérifiées (2.10) ; § Règles strictes complète la puce des rôles 3 et 4 (2.11).
- **M17** — § Question d'entrée : la règle de marque peut être reprise d'une revue
  précédente, n'entre pas dans les régimes des écrans de référence, et son changement
  recalcule la liste des relecteurs. Mutation : retirer le recalcul → rouge.
- **M11** — `steps/refonte-ecran-gabarits.md` a un bloc `### Compléments marque` ouvert
  par « seulement quand une règle de marque est retenue », avec « en trois mots » (rôles
  1 et 2), « dans chaque langue que <OBJET> montre » et « non vérifiée » (rôle 3), le
  challenge de la marque (rôle 4). Mutation : retirer « en trois mots » → rouge.
- **M12** — garde de la **contrainte n°1** côté gabarits : chaque section `### Rôle 1`
  à `### Rôle 7` du gabarit 2, **bornée au prochain titre `### ` ou `## `**, ne
  contient pas le mot « marque ». Mutation : ajouter « marque » dans la consigne du
  rôle 3 → rouge.
- **M13** — garde de la **barrière** : le **texte cité entre guillemets** de la puce des
  rôles 1 et 2 du bloc `### Compléments marque` (la glose qui le suit est hors du test)
  ne contient pas le mot « marque ». Mutation : écrire « la marque » dans ce texte cité
  → rouge (et seulement ce cas).
- **M14** — le gabarit 3 porte la section « Impression contre personnalité » annoncée
  par « seulement quand une règle de marque est retenue », et le gabarit 4 la phrase du
  trait. Mutations : retirer « seulement quand une règle de marque est retenue » du
  gabarit 3 ; retirer la phrase du trait → rouge.
- **M18** — l'en-tête du gabarit 2 (« rien d'autre ») mentionne le complément marque.
  Mutation : la retirer → rouge.

### `__tests__/axes-site-regles-coherence.test.js`

- **M10** — D2 fixé : `lireRegle` d'un texte de marque (titre, sections Positionnement,
  Personnalité, Actifs distinctifs, Voix, sans `**P<n> — ` ni frontmatter `paths:`)
  rend `principes`, `pierresTombales` et `paths` vides, et `calculerAnomalies` /
  `calculerProchain` sur `[règle de site avec P1, P2] + marque` rendent les mêmes
  valeurs qu'avec la seule règle de site. Mutation : ajouter un `**P9 — ` au texte de
  marque → rouge (prochain passe à 10).

### `__tests__/skill-size-ceiling-coherence.test.js`

- S5 (existant) : vert au nouveau `PLAFOND_STEPS` re-mesuré (Portée 4).

## Vérification

Depuis le worktree du ticket (`node_modules/` y est gitignoré, `CLAUDE.md` global,
§ Environnement de test) :

```bash
npm install
node -e "console.log(require.resolve('vitest/package.json'))"
npx vitest run axes-site-coherence refonte-ecran-coherence axes-site-regles-coherence skill-size-ceiling
npm test
git diff main...HEAD -- tools/axes-site/regles.mjs steps/axes-site-gabarits.md
git diff main...HEAD -- steps/refonte-ecran-gabarits.md
```

Les deux suites rendent un code de sortie 0, lu sur la commande elle-même (sans pipe).
Le premier `git diff` (contre la base de fusion, pas le bout de `main`) est **vide**
(D2, Portée 3). Le second est relu : aucun de ses hunks ne touche une ligne des
sections `### Rôle 1` à `### Rôle 7` (M12 n'en garde que l'absence du mot « marque »).

## Challenge

Dosage : cas 2 (deux challengers vierges, lentilles archi et sceptique), 2026-11-01.
Objections fusionnées sous une numérotation unique. Les items 1 à 3 (« À regarder »)
ont été soumis à l'utilisateur : **préco non contestée** (« Ok pour tes précos »).
Les items 4 à 23 (« Le reste ») : **préco non contestée**.

1. **Placement de la marque qui rompt la barrière** (archi, sceptique) — une règle sans
   `paths:` sous `.claude/rules` est chargée chez tous les sous-agents. **Révisée** :
   D6, M3.
2. **`regles-et-choix.md` lisible par les rôles 1 et 2** (archi) — interdit
   déclaratif. **Défendue** : barrière inchangée dans ce ticket, limite écrite et 🎫 en
   § Hors-scope.
3. **« Dans chaque langue du projet » sans donnée** (archi, sceptique). **Révisée** :
   D5, Portée 2.8 et 3.1, M11.
4. **Le gabarit 3 lu par les fondations** écrirait « Impression » pour des relecteurs
   sans la question (archi, sceptique). **Révisée** : Portée 1.5, M15.
5. **Deux canaux, et la marque non écartée des trois niveaux** dans `/refonte-ecran`,
   des niveaux, du rôle 5 et des régimes des fondations (archi, sceptique).
   **Révisée** : D1 canal unique et exclusion, Portée 1.4, 2.1, 2.5, M16.
6. **D1 contre la Portée de `--relire`** (archi). **Révisée** : Portée 1.2, M4.
7. **« rien d'autre » contredit les compléments** (sceptique). **Révisée** : Portée 2.4
   et 3.1, M9, M18.
8. **Liste des relecteurs non recalculée** quand la marque change (sceptique).
   **Révisée** : Portée 1.4 et 2.2, M17.
9. **Trait traduit jamais écrit** (sceptique). **Révisée** : Portée 1.8, 2.6, 3.3,
   M14, M15.
10. **Contrainte n°1 contre la puce d'entrée, et `brand.css` proposé** (sceptique).
    **Défendue** pour la puce (c'est la ligne tolérée, précisée dans la contrainte),
    **révisée** pour la proposition (fichier Markdown dont le titre nomme la marque, D1)
    et la garde « ne pousse jamais » (M2).
11. **Grep du § Problème démenti** par « elle marque ce qui est factice » (sceptique).
    **Révisée** : § Problème.
12. **Fondations sans contre-regard sur la marque** (archi). **Révisée** : limite dite en
    § Hors-scope.
13. **M8 non mécanisable** (archi, sceptique). **Révisée** : garde sur « positionnement ».
14. **M12 sans bornage** (sceptique). **Révisée** : borné au prochain `### ` ou `## `,
    et note de non-régression sur l'idiome `split(/^### Rôle /m)`.
15. **M13 et la glose qui contient le mot interdit** (sceptique). **Révisée** : le test
    ne lit que le texte cité.
16. **M14 sans locution** (sceptique). **Révisée**.
17. **Clauses de Portée sans test** (archi, sceptique). **Révisée** : M9 étendu, M15 à
    M18.
18. **M1 sans locution pour D2** (sceptique). **Révisée**.
19. **M10 et une marque à `paths:`** (sceptique). **Révisée** : D2 dit ce que deviennent
    ses `paths:` et ses citations.
20. **Invariance des consignes de rôle non constatée par commande** (archi,
    sceptique). **Défendue** : M12 plus relecture du second `git diff` ; un test
    d'invariance figerait du texte que d'autres tickets doivent pouvoir amender.
21. **`git diff main` contre le bout de `main`** (sceptique). **Révisée** :
    `main...HEAD`.
22. **`npm install` hors du bloc** (sceptique). **Révisée**.
23. **Filtre des porteurs futurs** qui laisse passer `parked`/`wont` et le ticket
    lui-même (archi, sceptique). **Révisée** : filtre positif `todo|wip`.

## Escalades (D10)

### E1 (constat d'Étape 6.6) — D1 interdit de copier la marque pour un relecteur, la Portée 2.5 la copie pour les rôles 3 et 4
→ Traitée sur place (2026-12-05).

- **Ancrage** : le finding 2 du registre de revue (« la section « Le niveau marque »
  dit que la marque n'est jamais « une règle copiée pour un relecteur », alors que
  /refonte-ecran la copie pour les rôles 3 et 4 »), disposé `corrigé (8790013)` —
  ce n'est **pas** une disposition `escaladé` : le correcteur a corrigé le skill, et ce
  constat porte sur la spec que le finding cite.
- **Ce que le constat a trouvé** : dans cette spec, § Décision, D1 dit que le fichier
  désigné n'est « ni l'un des trois niveaux lus par `/refonte-ecran`, ni une règle dont
  `/axes-site` valide le niveau, ni une règle copiée pour un relecteur, … » ; la
  Portée 2.5 prescrit que « `regles-et-choix.md` porte aussi la règle de marque quand
  elle est retenue (copiée telle quelle …) », lu par les rôles 3 et 4. Les deux clauses
  fixent la même frontière dans des sens opposés. Le skill livré (`commands/axes-site.md`,
  § Le niveau marque, après 8790013) suit la Portée 2.5 : « ni une règle copiée avec
  les règles d'interface pour un relecteur (rôle 5 des fondations, `<DOSSIER_LECTURE>`
  de `--relire`) ». Moyen : `grep -n "ni une règle copiée" specs/skill-220.md
  commands/axes-site.md`.
- **Pourquoi ni l'implémenteur ni l'orchestrateur n'avaient autorité** : l'implémenteur
  ne touche pas à la spec ; l'orchestrateur, à cette étape, rend l'arbitrage possible
  et ne réécrit pas le contrat qu'il fait mettre en œuvre.
- **Issues possibles, non tranchées** : (a) amender D1 sur place, à la re-maturation
  (`/mature SKILL-220`), dans les termes du skill livré, et fermer en `--on-site` ;
  (b) laisser D1 tel quel, la spec livrée étant un compte rendu daté et le skill le
  contrat vivant, et fermer en `--on-site` avec cette raison.
- **Diagnostic de méthode** : contrôle **4** (« Relire ses propres clauses les unes
  contre les autres ») — la clause D1 a été réécrite au challenge (objection 5) sans
  être relue contre la Portée 2.5 révisée dans le même passage.
- **Arbitrage (2026-12-05, tranché par l'utilisateur)** : issue (a), sous la forme
  d'un bandeau d'amendement d'une ligne en tête de D1, qui renvoie au skill livré —
  la décision n'est pas réécrite. Écartée : (b), qui laissait D1 contredire le skill
  pour qui le lit seul.
