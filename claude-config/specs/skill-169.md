---
id: SKILL-169
title: /suivi : rattacher un plan à une possibilité et recueillir un verdict à la fermeture (config .claude/suivi.md par dépôt)
type: ticket
status: shipped
priority: should
exec:
  model: opus
  effort: high
  review: deep
  matured: 2026-10-11
---

# SKILL-169

## Problème

Ouvert le 2026-10-11 depuis une conversation de pilotage de whereismycard,
avec son pendant projet PILOTAGE-09 (dépôt whereismycard,
`specs/pilotage-09.md`).

Dans whereismycard, une **possibilité** (`specs/epics/<id>.md`) est un sujet
durable qui se déroule en N plans `/suivi`, et qui porte la validation de sa
valeur dans trois sections de son corps : `## Valeur`, `## Verdicts`,
`## Pistes` (structure fixée par PILOTAGE-09). Aujourd'hui `/suivi` ignore
tout lien entre un plan et un sujet : un plan ne sait pas ce qu'il fait
avancer, et quand il se ferme, le jugement « ça valait le coup ou pas » n'est
écrit nulle part.

## Décision

- **D1 — Activation par un fichier de configuration du dépôt**, sur le modèle de
  `.claude/deploy.md` / `## Deploy` (lu par `/send` Étape 4.6 et `/deploy`
  Étape 0.1) : `.claude/suivi.md`, section `## Possibilités: <dossier>`
  (ex. `## Possibilités: specs/epics`), même parseur (valeur sur la ligne de
  titre ou sur la première ligne non vide en dessous). **Fichier ou section
  absents → comportement de `/suivi` strictement inchangé.** C'est la garantie
  d'absence d'impact sur les autres projets. La config déclare le **dossier**,
  pas un booléen : le skill global ne code en dur aucun chemin de
  whereismycard.
- **D2 — `/suivi init` (config présente) : rattachement facultatif.** Le skill
  propose de rattacher le plan à une possibilité du dossier déclaré ; la
  réponse « aucune » est valide (« une petite idée, 4 tickets, hop »). Le
  rattachement est un champ facultatif du plan JSON (nom à fixer à la
  maturation, ex. `possibilite`), ignoré quand il est absent ;
  `tools/suivi/render.mjs` doit l'accepter sans l'exiger.
- **D3 — `/suivi --fermer` (plan rattaché) : verdict facultatif.** Une question :
  « Verdict ? tenu / partiel / pas tenu / trop tôt / passer ». Hors « passer »,
  le skill ajoute **une ligne** à la section `## Verdicts` du fichier de la
  possibilité (la crée si absente, à la fin du corps), au format fixé par
  PILOTAGE-09 D2, cité ici à l'identique :
  `- AAAA-MM-JJ · <source> · <tenu|partiel|pas tenu|trop tôt> — <une ligne>`,
  avec `<source>` = `plan « <sujet du plan> »`.
- **D4 — Le verdict modifie un fichier versionné du checkout main partagé** :
  c'est le point le plus risqué. Aujourd'hui `/suivi` n'écrit que des fichiers
  ignorés par git. Le verdict doit être commité **dans le même geste**, avec un
  commit limité à ce seul fichier (`git -C <chemin_main> commit --only -- <fichier>`),
  sur le modèle du hook merge de `/send` Étape 4.5. Sinon un `/sync` ou un
  reset le perd. Message : `docs(<ID>): verdict plan « <sujet> »`.
- **D5 — Hors v1 : piocher dans les Pistes à l'init.** Proposer, au
  `/suivi init` d'un plan rattaché, les pistes non cochées de la possibilité
  est la suite naturelle, mais c'est un second geste, à ouvrir après.

## Portée

Constats faits à la maturation (2026-10-11), chacun avec son moyen de le
rejouer :

- `tools/suivi/render.mjs` n'écrit aujourd'hui **aucun** fichier suivi par git
  et ne lance **aucun** `git` en écriture : `grep -n "'commit'\|'add'" tools/suivi/render.mjs`
  ne rend rien ; ses seuls appels git passent par `gitLecture`. Son en-tête
  (commentaire de tête du fichier : liste des verbes, invariants « aucun
  fichier suivi par git n'est écrit », « `git` en lecture seule ») l'affirme.
- `commands/suivi.md` interdit en trois endroits ce que D4 prescrit :
  § Ce que ce skill ne fait jamais (« Il ne modifie jamais […] aucun autre
  fichier suivi par git »), § Règles strictes (« Ne **jamais** toucher un
  fichier suivi par git dans le dépôt hôte », « Ne **jamais** pousser
  (`git push`), ni committer quoi que ce soit »), et § Étape 7 (« Termine par
  `Aucun fichier suivi par git n'a été modifié.` », phrase **coupée sur deux
  lignes** dans le source). Moyen : `grep -n "modifie jamais\|jamais\*\* toucher\|committer" commands/suivi.md`
  pour les deux premiers ; pour l'Étape 7,
  `node -e "const t=require('fs').readFileSync('commands/suivi.md','utf8');const s=t.indexOf('## Étape 7');console.log(t.slice(s,t.indexOf('## Gabarit du plan')).replace(/\s+/g,' ').includes('Aucun fichier suivi par git'))"`
  rend `true`.
- `CLES_PLAN` (`tools/suivi/render.mjs`) est tenu **égal** aux clés du bloc
  ```` ```json ```` du § Gabarit du plan par le groupe A2 de
  `__tests__/suivi-render-coherence.test.js` (« les clés du gabarit égalent
  CLES_PLAN », « le gabarit passe lirePlan sans avertissement ») : ajouter une
  clé d'un seul côté rougit A2.
- Le seul lecteur de frontmatter de l'outil, `idDuFrontmatter`
  (`grep -n "export function idDuFrontmatter" -A16 tools/suivi/render.mjs`),
  rend `null` dès que `type:` n'est pas `ticket` : il **ne convient pas** aux
  possibilités, qui portent `type: epic`.
- Dans whereismycard (`D:\whereismycard`, sur `main`), une possibilité est un
  fichier de `specs/epics/` dont le frontmatter porte `id:` (ex. `id: COMBO`
  dans `specs/epics/combo.md`), `type: epic`, `phase:` et `abandoned:` ; le nom
  du fichier n'est pas l'id. Moyen : `head -10 specs/epics/combo.md`,
  `grep -h "^phase:" specs/epics/*.md | sort | uniq -c`. `.claude/suivi.md`
  n'y existe pas encore : `ls .claude/`. Le dépôt a 2 plans en cours et 13
  fermés : `ls .claude/suivi/*.json .claude/suivi/_termines/*.json`.

### D1 — la configuration

1. **`tools/suivi/render.mjs`** — nouvelle fonction exportée pure
   `configPossibilites(texte)` : prend le contenu de `.claude/suivi.md` (ou
   `null`) et rend `{ dossier, filtre, erreur }`.
   - **Grammaire** — celle du parseur de `## Deploy` de `commands/send.md`
     (Étape 4.6) pour la forme : titre `## <Nom>` suivi de `:` facultatif ;
     valeur sur la ligne de titre, sinon première ligne non vide en dessous
     avant le prochain `## `. Fins de ligne `\r?\n` et BOM tolérés. Le **nom**
     du titre se compare sans casse et sans accent (`Possibilités`,
     `possibilites` : même section) ; la **valeur** est gardée **telle
     quelle** — jamais mise en minuscules (le parseur de Deploy, lui, l'abaisse :
     ne pas le recopier sur ce point).
   - **`## Possibilités: <dossier>`** — chemin relatif à `<chemin_main>`, barre
     finale retirée. Absent ou vide → `{ dossier: null, filtre: null, erreur: null }` :
     **pas de configuration**. Absolu, ou qui sort du dépôt après
     normalisation (`../x`, `a/../../x`) → `{ dossier: null, …, erreur: "<message qui cite la valeur>" }` :
     **configuration invalide**, jamais confondue avec l'absence.
   - **`## Filtre: <clé>=<valeur>`** — facultatif (whereismycard :
     `## Filtre: phase=possibilité`, ligne posée par PILOTAGE-09). Absent →
     `filtre: null`. Présent → `filtre: { cle, valeur }`, découpé au premier
     `=`, `cle` et `valeur` rognées, aucune des deux vide. Sans `=`, ou un côté
     vide → `erreur` qui cite la ligne. Un `## Filtre` sans `## Possibilités`
     est sans effet (pas de configuration).
2. **Lecteur de frontmatter des possibilités** — nouvelle fonction exportée
   pure `frontmatterPossibilite(texte)` : rend un objet `{ cle: valeur }` des
   lignes `cle: valeur` du bloc `---` de tête (BOM et CRLF tolérés, guillemets
   simples ou doubles autour d'une valeur retirés), ou `null` sans bloc.
   **Aucun filtre sur `type:`.** ⛔ Ne pas réutiliser `idDuFrontmatter` (constat
   ci-dessus). Une **possibilité** est un `.md` du dossier (non récursif) dont
   le frontmatter porte un `id:` non vide ; elle est **proposable** si en plus
   `abandoned` ne vaut pas `true` et, quand un filtre est configuré, si
   `frontmatter[cle] === valeur` (comparaison exacte après retrait des
   guillemets).
3. **Pas de configuration → comportement strictement inchangé** : aucun verbe
   existant ne change de sortie, ni de code, ni d'écriture — y compris sur un
   plan qui porte déjà `possibilite`.

### D2 — le rattachement

4. **Clé de plan `possibilite`** — facultative, au niveau racine du plan :
   l'**id** d'une possibilité, jamais un nom de fichier. Ajoutée **à la fois**
   à `CLES_PLAN` et au bloc ```` ```json ```` du § Gabarit du plan (contrainte
   A2), avec, sous le gabarit, la phrase : « `possibilite` est facultative ;
   absente = plan non rattaché. Ne la recopie dans un plan que sur une réponse
   de l'Étape 2 — la valeur du gabarit n'est qu'un exemple. » `lirePlan` :
   absente → rien ; présente et pas une chaîne non vide → **avertissement**
   (`clé \`possibilite\` invalide — ignorée`), jamais une `Error` : un plan
   ainsi abîmé continue de se rendre et de se fermer, et seul `verdict` le
   refuse (point 9). `lirePlan` ne vérifie pas l'existence de la possibilité.
   Limite assumée : une clé `possibilite` posée par erreur **dans une voie**
   n'est plus signalée comme « clé inconnue » (`CLES_PLAN` est global — même
   limite déjà acceptée pour `texte`). Les verbes `brouillon`, `extraire`,
   `deposer`, `promouvoir`, `annuler`, `fermer` la copient octet pour octet,
   comme toute clé.
5. **Nouveau verbe `possibilites --main <chemin_main>`** — liste fermée de
   drapeaux (`--main` requis, rien d'autre), via `parseArgs` / `VERBES`.
   - pas de configuration → imprime
     `possibilités : aucune configuration (.claude/suivi.md, ## Possibilités)`, exit 0 ;
   - configuration invalide → refus (exit 1) qui relaie `erreur` ;
   - dossier déclaré absent du disque → refus (exit 1) qui nomme le chemin ;
   - sinon, une ligne par possibilité **proposable** :
     `<id> · <title>` (`title` absent → `<id>` seul), triées en ordre code
     unit de l'id (`<`, jamais `localeCompare`). Aucune → 
     `possibilités : aucune dans <dossier>` (suivi de ` (filtre <cle>=<valeur>)`
     quand un filtre est configuré), exit 0.
6. **`commands/suivi.md` § Étape 2, point 1** — après « Délimiter le sujet » :
   lancer `render.mjs possibilites --main "<chemin_main>"`.
   - La sortie liste des possibilités → **poser une question** : « Rattacher ce
     plan à une possibilité ? » avec la liste et l'option `aucune` ; `aucune`
     laisse le plan sans `possibilite`. La clé est écrite dans `<copie>` au
     point 4, comme le reste du plan.
   - « aucune configuration » ou « aucune dans … » → ni question ni clé.
   - Refus (exit 1) → relayer le refus en une ligne et **continuer l'`init`
     sans rattachement** : la config se corrige à part.
   La question n'emploie aucune des formules que bannit S32 (`après accord`,
   `sans accord`, `accord explicite`, `Aucun accord`).

### D3 / D4 — le verdict, à la fermeture et en reprise

7. **`fermer` signale le verdict à recueillir** — quand une configuration
   **valide** existe, `fermer` ajoute à ses lignes de fin, après `fermé : …`
   et `pas encore en production : …` :
   - plan rattaché → `verdict à recueillir : <possibilite>` ;
   - plan non rattaché (ou `possibilite` invalide) → `verdict à recueillir : rattachement à choisir`.
   Configuration invalide → aucune de ces lignes, et un
   `avertissement : <erreur>` sur stderr. Pas de configuration → sortie de
   `fermer` **inchangée** octet pour octet. `fermer` n'écrit rien de plus et
   ne lance aucun git en écriture.
8. **Nouveau verbe `verdict`** :
   `render.mjs verdict --plan <chemin_main>/.claude/suivi/_termines/<slug>.json --main <chemin_main> --verdict <tenu|partiel|pas tenu|trop tôt> --ligne-depuis <fichier> [--possibilite <ID>]`.
   Liste fermée de drapeaux ; `--plan`, `--main`, `--verdict`,
   `--ligne-depuis` requis ; `--possibilite` facultatif. La phrase vient d'un
   **fichier** (écrit par l'agent avec l'outil d'écriture de fichiers, hors de
   tout dépôt, comme `<copie>`), jamais d'un argument shell : une phrase libre
   porte des `"`, `$`, backquotes, ou commence par `--`.
9. **Contrôles de `verdict`**, dans cet ordre, **sans rien écrire avant le
   dernier** ; chaque refus sort en exit 1 avec un message qui nomme la cause :
   1. `--plan` résolu doit être `<main résolu>/.claude/suivi/_termines/<nom>.json`,
      ni `.prev.json` ni `.draft.json` ; sinon refus « verdict ne s'écrit que
      sur un plan fermé de ce dépôt ». Fichier absent → refus « plan
      introuvable ».
   2. `lirePlan` ; `sujet` contenant un saut de ligne ou `»` → refus (la ligne
      et le sujet du commit seraient cassés).
   3. `configPossibilites` : pas de configuration → refus « aucune
      configuration de possibilités » ; invalide → refus qui relaie `erreur`.
   4. La possibilité visée : `--possibilite` absent → la clé `possibilite`
      valide du plan ; ni l'un ni l'autre → refus « plan non rattaché :
      passe --possibilite ». `--possibilite` présent alors que le plan porte
      une autre `possibilite` valide → refus qui nomme les deux.
      `--possibilite` présent (plan non rattaché) → l'id doit être
      **proposable** (point 2, filtre compris), sinon refus. Clé du plan →
      l'id doit être une **possibilité** (point 2), proposable ou non : un
      rattachement valide à l'`init` ne se perd pas parce que la possibilité a
      été abandonnée depuis.
   5. Aucun fichier du dossier à cet id → refus qui nomme l'id et le dossier ;
      plusieurs → refus qui les nomme.
   6. `--verdict` hors des quatre valeurs exactes (`tenu`, `partiel`,
      `pas tenu`, `trop tôt`) → refus qui liste les quatre. Contenu de
      `--ligne-depuis` rogné vide, ou contenant un saut de ligne après rognage
      → refus. Fichier illisible → refus.
   7. `git -C <main> status --porcelain -- <fichier>` non vide → refus
      « fichier de possibilité modifié ou non suivi : committe ou range-le
      d'abord » — `commit --only` rejoue le **working tree** du chemin nommé
      (constat en tête de `__tests__/desuivi-only-exception-coherence.test.js`).
   8. Anti-doublon : la section `## Verdicts` contient déjà une ligne qui
      commence par `- ` et contient ` · plan « <sujet> » · ` → refus
      « verdict déjà consigné ». Clé **sans date** : un plan de même sujet ne
      peut pas être fermé deux fois (`fermer` refuse une cible déjà présente
      en `_termines/`), et une reprise le lendemain ne doit pas doubler la
      ligne.
10. **Écriture de `verdict`** — la ligne est
    `- <AAAA-MM-JJ> · plan « <sujet> » · <verdict> — <phrase>` (format
    PILOTAGE-09 D2, cité à l'identique en D3), la date valant
    `dateLocale(now)` (horloge injectable). Sections : un titre `## ` n'est
    reconnu **hors** d'un bloc de code clôturé (```` ``` ```` ou `~~~`).
    - `## Verdicts` présente → insérée après sa dernière ligne non vide
      (avant le `## ` suivant ou la fin du fichier) ;
    - absente et `## Pistes` présente → `## Verdicts\n\n<ligne>\n\n` inséré
      **juste avant** `## Pistes` (ordre Valeur / Verdicts / Pistes de
      PILOTAGE-09) ;
    - absente sans `## Pistes` → `\n## Verdicts\n\n<ligne>\n` ajouté en fin de
      fichier, un seul saut de ligne final garanti avant.
    Fins de ligne du fichier (CRLF ou LF, constatées sur la première ligne)
    conservées. Commit borné au seul fichier :
    `git -C <main> commit --only -m "docs(<id>): verdict plan « <sujet> »" -- <fichier relatif>`
    — `docs`, jamais `feat`/`fix`, pour que le hook `merge` de `/send` ne
    promeuve rien. **Commit en échec → fichier restauré** octet pour octet,
    refus avec le stderr de git : jamais un verdict écrit et non commité.
    Succès → imprime `verdict : <fichier> · commit <sha court>`, exit 0 ; si
    `status --porcelain -- <fichier>` n'est pas vide après le commit (un hook a
    retouché le fichier), imprime en plus
    `avertissement : <fichier> modifié par un hook pendant le commit`. Aucun
    `push`. Le plan fermé n'est **pas** réécrit (le `--possibilite` d'une
    reprise n'y est pas gravé : la ligne de verdict suffit à l'anti-doublon).
11. **`commands/suivi.md` § Étape 3quinquies** — après l'appel `fermer` :
    - `verdict à recueillir : <ID>` → poser **une** question : « Verdict sur
      <ID> ? tenu / partiel / pas tenu / trop tôt / passer » (et, hors
      `passer`, une phrase) ;
    - `verdict à recueillir : rattachement à choisir` → lancer
      `possibilites`, poser « Rattacher ce plan à une possibilité pour un
      verdict ? » (liste / `aucune`), puis, hors `aucune`, la question de
      verdict ; l'id choisi passe en `--possibilite` ;
    - `passer` ou `aucune` → rien. Sinon : écrire la phrase dans un fichier
      hors dépôt (outil d'écriture de fichiers), lancer `verdict`, relayer sa
      sortie. Un refus se relaie tel quel et ne défait pas la fermeture.
    - pas de ligne `verdict à recueillir` → aucune question.
12. **Reprise du verdict sur un plan déjà fermé** — `/suivi --fermer` sur un
    plan qui est **déjà** dans `_termines/` ne refuse plus sec : il reprend le
    verdict seul. C'est ce qui rattrape un verdict refusé, interrompu ou passé,
    et ce qui donne un verdict aux plans fermés **avant** la configuration
    (whereismycard : 13). Concrètement, § Étape 1 en mode `--fermer` :
    - les plans candidats sont ceux de `.claude/suivi/*.json` **et** de
      `.claude/suivi/_termines/*.json` (hors `*.prev.json`, `*.draft.json`) ;
      plusieurs → lister (les fermés marqués « fermé ») et demander lequel,
      comme aujourd'hui ;
    - plan choisi en `_termines/` → **pas** d'appel `fermer`, pas de rendu :
      sans configuration valide (`possibilites` le dit), dire « plan déjà
      fermé — aucun verdict à recueillir » et s'arrêter ; sinon dérouler le
      point 11 comme si `fermer` avait imprimé la ligne correspondante
      (plan rattaché → question de verdict ; sinon → rattachement puis
      verdict). Un verdict déjà consigné est refusé par l'outil (point 9.8),
      relayé tel quel.
    Ce n'est **pas** un sixième mode : « Cinq modes, et aucun autre » reste
    vrai, la ligne `/suivi --fermer` de la table mentionne « et recueille, ou
    reprend, le verdict facultatif ». Le refus « plan déjà fermé » de
    `render.mjs fermer` est **inchangé** (A35/A36 restent verts) : c'est le
    skill qui ne l'appelle plus sur un plan fermé.
13. **Les trois interdits** (constat ci-dessus) reçoivent une **exception
    bornée et nommée**, au lieu d'être retirés : « sauf la ligne de verdict de
    l'Étape 3quinquies, écrite et commitée par l'outil (`render.mjs verdict`),
    un seul fichier, `commit --only`, jamais poussée ». Sites : § Ce que ce
    skill ne fait jamais, § Règles strictes (les deux puces), § Étape 7 —
    dont la phrase `Aucun fichier suivi par git n'a été modifié.` **reste**
    (S18 l'exige dans § Étape 7 et § Gabarit du rendu) et gagne la variante :
    après un `verdict` réussi, terminer à la place par
    `Un seul fichier suivi par git a été modifié et commité : <fichier>.`. La
    page `_termines/<slug>.html` est rendue avant le verdict ; sa phrase de
    pied reste vraie pour ce qu'elle décrit — non modifiée.
14. **En-tête de `tools/suivi/render.mjs`** — liste des verbes complétée
    (`possibilites`, `verdict`), et l'invariant « lecture seule / aucun
    fichier suivi » reçoit la même exception bornée que le point 13.
15. **`commands/suivi.md`, autres sites** : § Étape 7 relaie
    `verdict à recueillir : …`, `verdict : …` et `avertissement : …` telles que
    l'outil les imprime ; § Régimes gagne les lignes : pas de configuration
    (inchangé) ; configuration invalide (avertissement, aucun verdict) ; plan
    fermé avant la configuration (reprise par `/suivi --fermer`) ; `verdict`
    refusé — fichier modifié, verdict déjà consigné, possibilité introuvable,
    commit en échec (fichier restauré), hook qui retouche le fichier
    (avertissement).

Effets de bord déroulés : `possibilite` traverse `brouillon`/`extraire`, donc
un `--replan` la garde ; `mouvements()` ne la compare pas (changer de
rattachement n'est pas un mouvement de voie — assumé) ; registre et index ne
la portent pas. Rien ne change pour un dépôt sans `.claude/suivi.md`.

**Dépendance cross-repo** — PILOTAGE-09 (whereismycard) crée
`.claude/suivi.md` avec `## Possibilités: specs/epics` et
`## Filtre: phase=possibilité`, et son test de cohérence doit **accepter
exactement** ce que le point 10 écrit : la ligne au format D2, avec
`<une ligne>` en texte libre (` · ` et ` — ` compris), et `## Verdicts` placée
avant `## Pistes`. Livrer SKILL-169 avant PILOTAGE-09 est sans effet (pas de
configuration → inchangé).

## Hors-scope

- La structure du corps d'une possibilité, son test de cohérence et la création
  de `.claude/suivi.md` dans whereismycard : PILOTAGE-09.
- D5 (pistes à l'init).
- Afficher la possibilité rattachée sur la page, dans le registre ou dans
  l'index : le rattachement ne sert qu'au verdict en v1.
- Rattacher un plan **en cours** sans le fermer : la fermeture (point 11) et
  la reprise (point 12) proposent le rattachement là où il sert ; un plan en
  cours qu'on veut rattacher plus tôt passe par un `--replan`.
- Un verdict intermédiaire sur un plan en cours (« trop tôt » à mi-parcours) :
  la porte est `--fermer`, fermeture ou reprise.

## Tests

Fichiers existants, aucun fichier neuf. Numéros de groupe : le **prochain libre
constaté** dans chaque fichier au moment d'implémenter (à la maturation : A37
et suivants dans le render, S40 et suivants dans le shape) — jamais un numéro
pris entre-temps.

**`__tests__/suivi-render-coherence.test.js`** (dépôts git jetables, comme
A35 ; chaque dépôt jetable pose `git config core.hooksPath .git/hooks` pour
neutraliser un `core.hooksPath` global). Chaque cas porte sa mutation-témoin
en commentaire.

- **`configPossibilites`** — valeur sur la ligne de titre ; sur la première
  ligne non vide en dessous ; CRLF ; BOM ; barre finale retirée ; titre en
  `possibilites` (casse et accent) reconnu ; valeur `specs/Epics` gardée telle
  quelle (mutation : `toLowerCase` → rouge) ; section absente / `null` /
  valeur vide puis `## Autre` → pas de configuration (`erreur: null`) ;
  `/abs`, `../x`, `a/../../x` → `erreur` non nulle qui cite la valeur ;
  `## Filtre: phase=possibilité` → `{ cle: 'phase', valeur: 'possibilité' }` ;
  `## Filtre: phase` et `## Filtre: =x` → `erreur` ; filtre sans
  `## Possibilités` → pas de configuration.
- **`frontmatterPossibilite`** — `type: epic` lu (mutation : réutiliser
  `idDuFrontmatter` → rouge) ; CRLF ; BOM ; `title: "A · b"` guillemets
  retirés ; pas de bloc → `null`.
- **A2 (existant)** reste vert avec `possibilite` des deux côtés.
- **`lirePlan`** — `possibilite: "COMBO"` → aucun avertissement ;
  `possibilite: ""` ou `42` → avertissement qui nomme `possibilite`, pas
  d'`Error` ; absente → OK.
- **parseArgs** — `possibilites` exige `--main`, refuse un drapeau inconnu ;
  `verdict` exige ses quatre drapeaux requis, accepte `--possibilite`, refuse
  un drapeau inconnu, un drapeau sans valeur, un positionnel superflu.
  L'intitulé du test « verbe inconnu nomme les huit verbes » (groupe A26) est
  corrigé au nouveau compte, toujours dérivé de `Object.keys(VERBES)`.
- **verbe `possibilites`** — pas de configuration → ligne « aucune
  configuration », exit 0 ; configuration invalide → exit 1 ; dossier absent
  → exit 1 ; dossier de fixtures au frontmatter réel (`type: epic`,
  `phase:`, `abandoned: false` explicite, `title` entre guillemets, un fichier
  CRLF) : `b.md` (`id: ZZ`), `a.md` (`id: AA`), `c.md` sans frontmatter,
  `d.md` `abandoned: true`, `e.md` `phase: à-venir` → sans filtre :
  `AA · …`, `ZZ`, `EE` triés ; avec `## Filtre: phase=possibilité` : seuls
  ceux à `phase: possibilité`, et `aucune dans … (filtre …)` quand il n'en
  reste aucun.
- **`fermer`** — plan rattaché + config → `verdict à recueillir : <ID>` ;
  plan non rattaché + config → `verdict à recueillir : rattachement à choisir` ;
  config invalide → aucune ligne verdict, avertissement sur stderr ; pas de
  config → stdout identique à celui d'aujourd'hui (rattaché ou non). Dans
  tous les cas `git status --porcelain` du dépôt est inchangé.
- **verbe `verdict`** :
  - nominal, section absente sans `## Pistes` → section créée en fin de
    fichier, ligne au format exact (date de l'horloge injectée), un commit de
    plus, sujet `docs(<ID>): verdict plan « <sujet> »`, `git show --name-only`
    ne nomme **que** le fichier, working tree propre ;
  - section absente avec `## Pistes` → `## Verdicts` insérée juste avant ;
  - section présente suivie d'une autre → ligne en fin de `## Verdicts`,
    lignes existantes intactes ;
  - `## Verdicts` dans un bloc de code clôturé seulement → ignorée (section
    traitée comme absente) ;
  - fichier CRLF → CRLF conservé sur toutes les lignes ;
  - phrase lue par `--ligne-depuis` contenant `"`, `$`, une backquote et
    commençant par `--` → écrite telle quelle ;
  - un **autre** fichier modifié et indexé → hors du commit, reste indexé ;
  - plan non rattaché + `--possibilite` proposable → écrit ; non proposable
    (hors filtre, ou abandonnée) → refus ; plan rattaché à une possibilité
    abandonnée depuis, sans `--possibilite` → écrit ; `--possibilite`
    contraire à la clé du plan → refus ;
  - refus, chacun avec fichier et HEAD intacts : fichier modifié avant
    l'appel ; plan hors `_termines/` ; `.prev.json` en `_termines/` ; plan
    d'un **autre** dépôt passé avec ce `--main` ; plan introuvable ; sujet à
    saut de ligne ; pas de config ; config invalide ; plan non rattaché sans
    `--possibilite` ; id introuvable ; deux fichiers au même id ;
    `--verdict bof` (message liste les quatre) ; phrase vide ou multi-ligne ;
  - rejouer la commande avec l'horloge avancée d'un jour → refus « déjà
    consigné », une seule ligne ;
  - hook `pre-commit` qui sort 1 → exit 1, fichier restauré octet pour octet,
    HEAD inchangé ;
  - hook `pre-commit` qui réécrit le fichier puis sort 0 → exit 0 et ligne
    `avertissement : … modifié par un hook`.

**`__tests__/suivi-shape-coherence.test.js`** :

- § Étape 2 cite `render.mjs" possibilites --main "<chemin_main>"`, l'option
  `aucune` et la conduite sur refus (continuer sans rattachement).
- § Étape 3quinquies cite les deux formes de `verdict à recueillir`, les cinq
  réponses (`tenu`, `partiel`, `pas tenu`, `trop tôt`, `passer`) et l'appel
  `render.mjs" verdict --plan "[^"]*_termines/<slug>\.json" --main "<chemin_main>"`
  avec `--ligne-depuis` ; et la **reprise** sur un plan déjà en `_termines/`
  (sans appel `fermer`).
- § Étape 1 compte les `_termines/*.json` comme candidats en mode `--fermer`.
- La ligne `/suivi --fermer` de la table des modes mentionne le verdict ;
  « Cinq modes » reste.
- § Ce que ce skill ne fait jamais et § Règles strictes nomment l'exception
  (`render.mjs verdict`, `commit --only`) — mutation : retirer l'exception
  d'un site → rouge.
- § Étape 7 porte `Aucun fichier suivi par git n'a été modifié.` (S18) **et**
  `Un seul fichier suivi par git a été modifié et commité`.
- § Régimes porte une ligne pour : pas de configuration, configuration
  invalide, plan fermé avant la configuration, `verdict` refusé.
- § Gabarit du plan documente `possibilite` comme facultative, avec la
  consigne de ne pas recopier l'exemple.

Restent verts sans retouche d'assertion : A2, A35, A36, S18, S32, S39 et le
test « Cinq modes » ; seul l'intitulé d'A26 change.

## Vérification

Depuis le worktree de `claude-config` (`npm install` préalable — worktree hors
de l'arborescence, `CLAUDE.md` global, § Environnement de test) :

```bash
npx vitest run __tests__/suivi-render-coherence.test.js __tests__/suivi-shape-coherence.test.js
npm test
```

Puis, à la main, avec le `render.mjs` **du worktree** (`R="$(pwd)/tools/suivi/render.mjs"`,
jamais celui de `$HOME/.claude`, qui est l'ancien code) et un `--home` jetable
(`H="$(mktemp -d)"`, pour ne pas toucher au registre et à l'index réels), dans
un dépôt jetable `D` (jamais whereismycard tant que PILOTAGE-09 n'est pas
livré) :

1. `git init -b main` ; `backlog.json` dont le ticket `X-01` est `merged` ;
   `specs/epics/x.md` à frontmatter `id: X`, `type: epic`,
   `phase: possibilité` ; tout commité ;
2. `.claude/suivi.md` à `## Possibilités: specs/epics` et
   `## Filtre: phase=possibilité` ;
3. `.claude/suivi/t.json` : `{"sujet":"t","possibilite":"X","vagues":[{"id":"V1","voies":[{"id":"V1-a","tickets":["X-01"]}]}]}` ;
4. `node "$R" possibilites --main "$D"` → `X` ;
5. `node "$R" fermer --plan "$D/.claude/suivi/t.json" --main "$D" --home "$H"`
   → dernière ligne `verdict à recueillir : X` ;
6. phrase `ok` dans un fichier `P` hors de `D`, puis
   `node "$R" verdict --plan "$D/.claude/suivi/_termines/t.json" --main "$D" --verdict tenu --ligne-depuis "$P"`
   → `verdict : … · commit <sha>` ; `git -C "$D" log -1 --name-only` ne nomme
   que `specs/epics/x.md` ;
7. rejouer l'étape 6 → refus « verdict déjà consigné ».

## Challenge

Maturation du 2026-10-11, cas 2 : deux challengers vierges (archi, sceptique).
25 objections après fusion ; numérotation unique.

1. **Ce qu'est une possibilité** (tout épic non abandonné ≠ `phase:
   possibilité` de PILOTAGE-09). — **Révisée, tranchée par l'utilisateur** :
   filtre déclaré par dépôt, ligne exacte `## Filtre: phase=possibilité` dans
   `.claude/suivi.md`, posée par PILOTAGE-09 (Portée points 1, 2, 5).
2. **Verdict jamais rattrapé, plans existants jamais rattachés.** —
   **Révisée, tranchée par l'utilisateur** : rattachement proposé à la
   fermeture, et `/suivi --fermer` sur un plan déjà fermé reprend le verdict
   seul ; doit marcher sur les plans de `_termines/` (whereismycard : 13)
   (Portée points 7, 11, 12).
3. Lecteur de frontmatter non désigné, `idDuFrontmatter` filtre
   `type: ticket`. — Révisée, préco non contestée (point 2, fixtures réelles).
4. Fonction « pure » qui doit émettre un avertissement. — Révisée, préco non
   contestée (`{ dossier, filtre, erreur }`, point 1).
5. Valeur mise en minuscules si le parseur Deploy est recopié. — Révisée,
   préco non contestée (point 1).
6. « Strictement inchangé » contredit par une `Error` de `lirePlan`. —
   Révisée, préco non contestée (avertissement, point 4) ; clé imbriquée
   non signalée : défendue, limite déjà acceptée pour `texte`.
7. Phrase libre passée en argument shell. — Révisée, préco non contestée
   (`--ligne-depuis`, point 8).
8. Sujet multi-ligne ou à `»`. — Révisée, préco non contestée (point 9.2,
   contrat cross-repo).
9. Anti-doublon indexé sur la date. — Révisée, préco non contestée (clé sans
   date, point 9.8).
10. `--plan` non lié à `--main`, `.prev.json` accepté. — Révisée, préco non
    contestée (point 9.1).
11. Refus de `possibilites` sans conduite à l'`init`. — Révisée, préco non
    contestée (point 6).
12. En-tête de `render.mjs` hors Portée. — Révisée, préco non contestée
    (point 14).
13. Lignes de Régimes et table des modes sans test. — Révisée, préco non
    contestée (§ Tests, shape).
14. Intitulé d'A26 « huit verbes ». — Révisée, préco non contestée.
15. Vérification manuelle non rejouable (render du worktree, `backlog.json`,
    `--home`). — Révisée, préco non contestée.
16. `## Verdicts` reconnue dans un bloc de code. — Révisée, préco non
    contestée (point 10).
17. Section créée après `## Pistes`. — Révisée, préco non contestée
    (insertion avant `## Pistes`).
18. Hook qui reformate le fichier. — Révisée, préco non contestée
    (avertissement après succès).
19. `core.hooksPath` global ignorant le hook de test. — Révisée, préco non
    contestée.
20. Moyen de constat qui rate le site de l'Étape 7. — Révisée, préco non
    contestée.
21. Clé d'exemple du gabarit recopiée à l'`init`. — Révisée, préco non
    contestée (phrase sous le gabarit, point 4).
22. Filtre `abandoned` au verdict non tranché. — Révisée, préco non
    contestée (rattachement du plan : possibilité, proposable ou non ;
    `--possibilite` : proposable).
23. Contrat cross-repo limité au gabarit de ligne. — Révisée, préco non
    contestée (§ Dépendance cross-repo).
24. Concept divergent avec PILOTAGE-09. — Doublon du 1, révisée par lui.
25. Id rattaché par `--replan` vérifié trop tard. — Doublon du 2, révisée par
    lui (la reprise donne un rattrapage).
