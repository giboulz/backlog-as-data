---
id: SKILL-155
title: suivi : écrire le brouillon par l'outil — init inutilisable depuis un worktree isolé
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-09-26
---

# SKILL-155

## Symptôme

Constaté le 2026-09-26 depuis `whereismycard`, puis rejoué le même jour depuis
une session worktree de `backlog-cli` : `/suivi init` est **inutilisable** depuis
une session que l'app desktop a ouverte dans un worktree isolé.

L'outil `Write` refuse toute écriture dans le `.claude/` **partagé** du dépôt
principal. Message reçu, verbatim (chemins de la session de rejeu) :

> PreToolUse:Write hook error: This session is running in an isolated git
> worktree at `C:\Users\gibou\backlog-cli\.claude\worktrees\blg-11-skill-64-fcd415`,
> but `C:\Users\gibou\backlog-cli\.claude\sonde-skill-155.txt` is in the base
> repo's shared .claude/ directory. Edit the worktree's own .claude/ instead, or
> run that change from a non-worktree session.

Constats du 2026-09-26, chacun avec son moyen de le rejouer depuis une session
worktree de l'app desktop :

- `Write` vers `<chemin_main>/.claude/<fichier>` → refusé (message ci-dessus).
  `Edit` : refus rapporté par l'utilisateur depuis `whereismycard` (le message
  invite lui-même à « Edit the worktree's own .claude/ »), non rejoué ici.
- `Read` de `<chemin_main>/.claude/deploy.md` (dans `backlog-cli`) → **fonctionne** :
  la lecture de l'état et du plan dans `main` n'est pas touchée.
- `Write` dans le scratchpad de la session → **fonctionne**, apostrophe et
  accolades intactes à la relecture.
- Écriture par l'outil shell dans le même `.claude/` partagé
  (`node -e "require('fs').writeFileSync(process.argv[1],'x')" "<chemin_main>/.claude/sonde.txt"`,
  puis `rm`) → **fonctionne** ; c'est aussi pourquoi `render.mjs` et le mode mise
  à jour `/suivi` marchent depuis une telle session.
- Ce n'est pas un hook utilisateur, malgré le préfixe `PreToolUse` :
  `grep -n "hooks" ~/.claude/settings.json` ne rend rien, et le seul bloc `hooks`
  de `whereismycard/.claude/settings.json` est un `PostToolUse` sur
  `EnterWorktree` (copie d'env), sans rapport. La garde vient de l'app desktop.

Ce qui casse, donc — tout geste que `commands/suivi.md` confie à `Write`/`Edit` sur
`<chemin_main>/.claude/suivi/<slug>.draft.json` :

- `init` : l'écriture du brouillon (Étape 2 point 4, Étape 5 point 3) ;
- les amendements du brouillon par « édition ciblée » (Étape 2 point 5 — donc
  `init` **et** `--replan`, Étape 3bis) ;
- l'absorption (Étape 3ter point 4, « une édition ciblée par ticket placé ») ;
- la reprise d'un brouillon en attente (Étape 1, « reprendre ») : elle continue
  l'amendement, donc des `Edit`.

## Cause racine

Le skill mêle deux canaux d'écriture vers `<chemin_main>/.claude/suivi/` : l'outil
de rendu (shell) pour la page, la copie, la promotion et l'abandon ; les outils
d'édition de l'agent (`Write`/`Edit`) pour le **contenu** du brouillon. Le second
canal présume que l'agent peut éditer le checkout principal — alors que le skill
exige de résoudre ce checkout **même** depuis un worktree (Étape 0 : l'état se lit
dans `main` « même si la conversation méta y est ouverte »). Le skill prévoit donc
le cas worktree pour la lecture, et l'ignore pour l'écriture.

Décision d'origine : D4 de `specs/skill-143.md` (l'agent écrit la proposition
« directement dans `<chemin_main>/.claude/suivi/<slug>.draft.json` (outil
d'écriture de fichiers) », puis « éditions ciblées »), reprise par D4 de
`specs/skill-144.md` pour l'absorption. Le motif « outil d'écriture, pas heredoc »
reste juste — un plan contient des apostrophes et des accolades qu'un heredoc
mange —, c'est la **cible** de l'écriture qui est fausse.

## Correction attendue

Le contenu du brouillon passe, lui aussi, par l'outil. L'agent rédige et amende
une **copie de travail** hors de tout dépôt, avec `Write`/`Edit` — qui y
fonctionnent —, et c'est `render.mjs` qui la dépose dans
`<chemin_main>/.claude/suivi/<slug>.draft.json`. Un seul parcours, que la session
soit ou non dans un worktree : le skill ne détecte pas le worktree, et n'a pas à
le faire.

**D1 — Deux verbes neufs, symétriques.**

- `extraire --plan <…>.draft.json --vers <fichier>` : copie le brouillon existant
  vers la copie de travail, et imprime son chemin et l'**empreinte** du brouillon.
- `deposer --depuis <fichier> --plan <…>.draft.json [--empreinte <hex>]` : valide
  la copie de travail (`lirePlan`), puis écrit ses **octets tels quels** (jamais un
  JSON re-sérialisé) comme brouillon ; imprime le chemin du brouillon et sa
  nouvelle empreinte.

`page` et `abandonner` sont inchangés. `brouillon` continue de copier le plan
vers le brouillon ; sa sortie gagne l'empreinte. `promouvoir` gagne un
`--empreinte` optionnel (D2). L'agent tire sa copie de travail par `extraire`.

**D2 — L'exclusivité du brouillon, mécanique à chaque écriture.**
`brouillon` refuse déjà un second brouillon (création exclusive `wx`). `deposer`
étend cette garde aux deux autres écritures :

- **sans** `--empreinte`, il crée : création exclusive `wx`, comme `brouillon` —
  deux `init` concurrents sur le même sujet ne s'écrasent pas, le second est
  refusé ;
- **avec** `--empreinte`, il remplace : refus si le brouillon est absent, ou si
  son empreinte actuelle diffère de celle passée — le brouillon a changé depuis
  que la copie en a été tirée (autre session, `abandonner` puis nouveau contenu).
  Puis écriture atomique (`ecrireAtomique`).

`promouvoir --empreinte <hex>` refuse, **avant toute écriture**, si l'empreinte du
brouillon diffère : on ne fige jamais un contenu que l'utilisateur n'a pas vu
rendu. Le skill passe toujours l'empreinte ; sans le drapeau, le comportement
d'aujourd'hui est gardé.

Empreinte = les 12 premiers caractères hexadécimaux du SHA-256 des **octets** du
fichier brouillon. `brouillon`, `extraire` et `deposer` l'impriment. Deux contenus
aux octets identiques ont la même empreinte — c'est voulu : l'empreinte atteste le
contenu, pas l'historique.

**D3 — Les parcours du skill.**

| Parcours | Gestes |
|---|---|
| `init` | `Write` de `<copie>` → `deposer` (sans empreinte) → `page` |
| amendement (`init`, `--replan`, absorption, reprise) | `Edit` ciblé de `<copie>` → `deposer --empreinte <dernière imprimée>` → `page` |
| `--replan` / absorption | `brouillon --plan <slug>.json [--replan-date]` → `extraire` → `Read` de `<copie>` → amendements |
| reprise (Étape 1) | `extraire` → `Read` de `<copie>` → amendements |
| ok | `promouvoir --empreinte <dernière imprimée>` |
| refus | `abandonner`, inchangé |

Après **chaque** `extraire`, l'agent relit `<copie>` avec `Read` avant tout
`Edit` : le shell vient de réécrire le fichier, et `Edit` refuse un fichier
modifié depuis sa dernière lecture.

« Édition ciblée, jamais réécriture complète » s'applique désormais à `<copie>` ;
« outil d'écriture, pas heredoc » aussi. La copie de travail n'est lue par l'outil
que par `deposer` ; `promouvoir` et `abandonner` ne la touchent pas.

## Portée

1. **`tools/suivi/render.mjs`**
   - `VERBES` : ajout de `extraire` (`--plan` et `--vers` requis) et de `deposer`
     (`--depuis` et `--plan` requis, `--empreinte` optionnel) ; `promouvoir`
     gagne `--empreinte` optionnel. Liste fermée maintenue : drapeau inconnu,
     drapeau valué sans valeur, positionnel superflu → refus (invariant de
     `parseArgs`). Le message « verbe inconnu » liste les six verbes (il dérive de
     `Object.keys(VERBES)`).
   - `--empreinte` : refus dans `parseArgs` si la valeur ne matche pas
     `^[0-9a-f]{12}$`.
   - Fonction exportée `empreinte(octets)` → 12 hex du SHA-256.
   - Garde commune à `extraire --vers` et `deposer --depuis` : refus si le chemin
     résout dans le dossier du brouillon (`path.dirname` de `--plan`), comparaison
     par `normaliserChemin` (insensible à la casse sous win32) — la copie de
     travail n'est jamais un artefact du dossier de suivi, où l'Étape 1 la
     compterait comme un second plan.
   - `extraire` : `--plan` doit finir par `.draft.json` et exister (sinon refus
     nommant le chemin) ; `--vers` doit finir par `.json`. Un `--vers` existant
     est écrasé (copie dérivée) ; son dossier est créé s'il manque. Copie octet
     pour octet. Sortie : une ligne `<chemin --vers>`, puis `empreinte <hex>`.
   - `deposer` : `--plan` doit finir par `.draft.json` ; `--depuis` doit exister
     et ne pas résoudre sur `--plan`. Le contenu passe `lirePlan` **avant** toute
     écriture (plan invalide → refus, disque intact ; clés inconnues →
     avertissements stderr, comme `page`). Puis `garantirGitignore` du dossier.
     Sans `--empreinte` : `writeFileSync(…, { flag: 'wx' })`, `EEXIST` → refus
     nommant `extraire` et `abandonner`. Avec `--empreinte` : refus si le
     brouillon est absent, ou si son empreinte diffère (message nommant les deux
     empreintes et `extraire`) ; sinon `ecrireAtomique`. Aucun `.tmp` résiduel
     après un refus. Sortie : `<chemin du brouillon>`, puis `empreinte <hex>`.
   - `brouillon` : sa sortie gagne une seconde ligne `empreinte <hex>` (la
     première, le chemin, est inchangée).
   - `promouvoir --empreinte` : comparée à l'empreinte du brouillon **avant** le
     renommage ; différente → refus, disque intact.
   - En-tête du fichier (liste des verbes) : les deux verbes ajoutés.
2. **`commands/suivi.md`**
   - § Substitutions : deux jetons neufs (six au total).
     - `<copie>` — chemin **absolu natif** de la copie de travail :
       `<slug>.draft.json` dans le dossier scratchpad que le prompt système de la
       session nomme ; à défaut, dans un dossier créé **une fois par session** par
       `node -e "const fs=require('fs'),p=require('path'),o=require('os');console.log(fs.mkdtempSync(p.join(o.tmpdir(),'suivi-')))"`,
       dont la sortie est réutilisée **telle quelle** par `Write`, `Edit` et le
       shell (jamais un `/tmp/…` POSIX : l'outil d'écriture et Git Bash ne le
       résolvent pas au même dossier sous Windows). ⛔ Jamais sous
       `<chemin_main>`, jamais dans le worktree de la session (il y serait
       commitable) — interdit porté par la prose, l'outil ne connaissant pas le
       worktree.
     - `<empreinte>` — la dernière empreinte imprimée par `brouillon`, `extraire`
       ou `deposer` pour ce brouillon.
   - § Étape 1, « reprendre » : `extraire` vers `<copie>`, `Read` de `<copie>`,
     puis l'amendement.
   - § Étape 2, point 4 : la proposition s'écrit dans `<copie>` avec l'outil
     d'écriture de fichiers, puis `deposer` (sans empreinte), puis `page`. Le
     `.gitignore` (Étape 5 point 1) reste nommé avant la première mention de
     `<slug>.draft.json`. Point 5 : l'édition ciblée porte sur `<copie>`, suivie
     de `deposer --empreinte "<empreinte>"` puis `page`. Dire pourquoi, en une
     phrase : l'app desktop refuse `Write`/`Edit` dans le `.claude/` partagé
     depuis un worktree, pas l'outil shell. Point 6 : `promouvoir` porte
     `--empreinte "<empreinte>"`.
   - § Étape 3bis : après `brouillon --plan … --replan-date`, `extraire` vers
     `<copie>` et `Read` ; « éditions ciblées » de `<copie>`, puis
     `deposer --empreinte`.
   - § Étape 3ter : point 1, la phrase « tu l'éditeras de toute façon par son
     brouillon » vise désormais `<copie>` ; point 4, même parcours que 3bis
     après `brouillon` sans `--replan-date` ; `promouvoir` avec `--empreinte`.
   - § Étape 5 : point 1, la phrase « le seul fichier que l'agent écrit avant
     l'outil » devient fausse (l'agent écrit aussi `<copie>`, hors du dépôt,
     avant `deposer`) — la réécrire pour dire que le `.gitignore` est le seul
     fichier que l'agent écrit **dans `<chemin_main>`**, et par le shell. Point 3 :
     le brouillon n'est plus écrit par l'agent ; il est déposé par l'outil depuis
     `<copie>` (ou copié depuis le plan). Le motif « pas un heredoc » est gardé,
     rattaché à l'écriture de `<copie>`.
   - § Régimes : une ligne « session ouverte dans un worktree isolé » → même
     parcours, rien à détecter ; une ligne « `deposer` ou `promouvoir` refusé pour
     empreinte périmée » → ne pas forcer : `extraire` à nouveau, dire à
     l'utilisateur que le brouillon a changé ailleurs, rendre la page, et
     reprendre sur la copie fraîche.
   - Aucune autre étape ne change : Étapes 0, 4, 6, 7, gabarits du plan et du
     rendu.
3. **Tests** — voir § Tests.

Bandeaux de supersession (geste conventionnel, `commands/mature.md` § Étape 5) :
D4 de `specs/skill-143.md` et D4 de `specs/skill-144.md`, pour la seule clause
« le brouillon s'écrit / s'amende dans `<chemin_main>` par les outils d'édition de
l'agent ». Un test les verrouille (§ Tests).

**Ticket concurrent.** SKILL-154 (`maturing`) touche aussi `tools/suivi/render.mjs`
(`deriverEtat`, `STATUTS_FINIS`), `commands/suivi.md` et les mêmes fichiers de
test. Aucune dépendance fonctionnelle : zones distinctes du code. Celui des deux
qui passe second rebase sur l'autre, et prend ses numéros de groupe de test au
moment d'implémenter (ci-dessous).

## Hors-scope

- Détecter le worktree ou brancher le skill dessus : le parcours unique le rend
  inutile, et la détection suivrait un comportement tiers mouvant.
- Faire rendre la page par `deposer` (enchaîner `page`) : deux commandes, chacune
  son rôle ; `page` garde ses drapeaux (Étape 4) sans que `deposer` doive les
  accepter.
- Un verrou entre la vérification d'empreinte et le renommage atomique du
  remplacement : fenêtre de quelques millisecondes, qui suppose deux sessions
  méta amendant le même sujet au même instant. La création, elle, est exclusive.
- `--empreinte` sur `abandonner` : jeter un brouillon ne fige rien ; l'autre
  session verra son prochain `deposer` refusé (brouillon absent).
- Nettoyer la copie de travail : elle vit hors de tout dépôt, dans un dossier
  jetable.
- Tout autre skill qui ferait écrire l'agent dans un `.claude/` partagé : à la
  maturation, `grep -rn "chemin_main>/\.claude" commands/` ne rend que
  `commands/suivi.md` (`send.md` et `sync.md` n'utilisent `<chemin_main>` qu'en
  `git -C` et en shell). À ouvrir s'il en apparaît un.

## Tests

Fichiers existants, nommés d'après leur sujet — pas de fichier neuf. Les numéros
des groupes neufs sont les **prochains libres** de chaque fichier, constatés au
moment d'implémenter (SKILL-154 écrit dans les mêmes fichiers) ; ci-dessous, les
groupes sont désignés par leur sujet.

**`__tests__/suivi-render-coherence.test.js`** (groupe A, sur dossiers
temporaires, comme A13–A17) :

- **`empreinte`** : 12 hex ; deux contenus identiques → même valeur ; un octet de
  différence → autre valeur.
- **`main extraire`** : copie octet pour octet vers `--vers`, imprime le chemin et
  `empreinte <hex>` égale à `empreinte(brouillon)` ; dossier de `--vers` créé s'il
  manque ; `--vers` existant écrasé ; refus sur un `--plan` non `.draft.json`, sur
  un brouillon absent, sur un `--vers` sans `.json`, sur un `--vers` dans le
  dossier du brouillon, y compris en casse différente sous win32 (test conditionné
  à la plateforme, ou sur `normaliserChemin` avec `plateforme` injectée).
- **`main deposer` — création** : brouillon absent → écrit, octets identiques à
  `--depuis`, `.gitignore` garanti, sortie chemin + empreinte ; brouillon présent
  sans `--empreinte` → refus, brouillon intact, message nommant `extraire` **et**
  `abandonner` ; création concurrente simulée (brouillon posé entre la validation
  et l'écriture, via le `fs` injecté) → refus, contenu de l'autre intact ;
  `--depuis` invalide (JSON cassé, `sujet` absent) → refus, aucun fichier écrit ;
  clé inconnue → avertissement stderr, écrit ; `--plan` sans `.draft.json` →
  refus ; `--depuis` égal à `--plan`, dans le dossier du brouillon, ou absent du
  disque → refus. Aucun `.tmp` résiduel dans le dossier après chaque refus.
- **`main deposer` — remplacement** : `--empreinte` juste → remplacé, nouvelle
  empreinte imprimée ; `--empreinte` périmée → refus, brouillon intact, les deux
  empreintes nommées ; brouillon absent avec `--empreinte` → refus.
- **`main promouvoir --empreinte`** : juste → promotion comme aujourd'hui ;
  périmée → refus, brouillon et plan intacts, aucune page écrite ; sans le drapeau
  → comportement d'A16 inchangé.
- **parcours complet** : `brouillon` → `extraire` → modification de la copie →
  `deposer --empreinte` → `page` sur le brouillon → `promouvoir --empreinte` : le
  plan final porte la modification ; la copie de travail existe encore, inchangée.
- **A15 amendé** : la sortie de `brouillon` porte la ligne `empreinte <hex>`, égale
  à l'empreinte du brouillon écrit.
- **`parseArgs`** : pour `extraire` et `deposer`, drapeau inconnu, valeur
  manquante, requis manquants (`--plan`, `--vers`, `--depuis`) ; `--empreinte`
  mal formée (sur `deposer` et `promouvoir`) → refus ; le message « verbe
  inconnu » nomme les six verbes.

**`__tests__/suivi-shape-coherence.test.js`** :

- **S9 amendé** : `JETONS_ATTENDUS` gagne `<copie>` et `<empreinte>` (six jetons) ;
  le libellé du test suit.
- **Écriture de l'agent hors de `<chemin_main>`** (neuf) — oracle, phrase par
  phrase, sur la prose aplatie des § Étape 1, 2, 3bis, 3ter et 5, blocs de code
  exclus : toute phrase qui contient « outil d'écriture » ou « édition(s)
  ciblée(s) » ne contient **pas** `<chemin_main>`, et chacune de ces sections qui
  en contient une nomme `<copie>`. Mutation-témoin : rétablir « écris-le … dans
  `<chemin_main>/.claude/suivi/<slug>.draft.json` avec l'outil d'écriture » en
  § Étape 2 → rouge.
- **Commandes des parcours** (neuf) — lues dans les blocs ```bash extraits (rouge
  explicite si l'extraction est vide) : § Étape 2 porte un
  `render.mjs" deposer --depuis "<copie>" --plan "…<slug>.draft.json"` **sans**
  `--empreinte` et un **avec** `--empreinte "<empreinte>"`, et un `promouvoir …
  --empreinte "<empreinte>"` ; § Étape 3bis et § Étape 3ter portent, après leur
  `brouillon`, un `render.mjs" extraire --plan "…<slug>.draft.json" --vers "<copie>"`
  et un `deposer … --empreinte` ; § Étape 1 porte `extraire`.
- **Relecture après `extraire`** (neuf) — § Étape 1, 3bis et 3ter prescrivent un
  `Read` de `<copie>` après `extraire`.
- **Le motif « pas de heredoc » survit** (neuf) — § Étape 5 porte `heredoc` dans
  une phrase qui nomme `<copie>` (compatible avec l'oracle ci-dessus : cette
  phrase ne contient pas `<chemin_main>`).
- **Bandeaux de supersession** (neuf, modèle de S23, helper partagé
  `__tests__/helpers/bandeau-supersession.js`) : `specs/skill-143.md` et
  `specs/skill-144.md` portent chacun, en tête de leur D4, un bandeau nommant
  SKILL-155.
- **S7** : les deux lignes neuves du § Régimes (worktree isolé, empreinte périmée).
- Restent verts sans retouche, à vérifier : S16, S17 (en § Étape 2, la première
  mention de `.gitignore` précède la première de `<slug>.draft.json`), S19 (le
  `brouillon` de l'Étape 3ter reste sans `--replan-date`), S23, S24. Tout rouge
  ailleurs est une conséquence à nommer dans le rapport, pas à absorber en
  silence.

Chaque test neuf documente sa mutation-témoin en commentaire (convention du
fichier), et le rapport liste les mutations rejouées.

`__tests__/commands-shape-coherence.test.js` (F2/R1 `bash -n`, F3 jetons
déclarés) doit rester vert : `<copie>` et `<empreinte>` sont déclarés en
§ Substitutions et toujours écrits **entre guillemets** dans les blocs bash.

## Vérification

Dans le worktree du ticket (hors de l'arborescence de `claude-config`,
`node_modules/` gitignoré — préalable explicite du `CLAUDE.md` global) :

```bash
node -e "console.log(require.resolve('vitest/package.json'))" || npm install
npx vitest run __tests__/suivi-render-coherence.test.js __tests__/suivi-shape-coherence.test.js __tests__/commands-shape-coherence.test.js
npm test
```

Parcours réel, rejouable tel quel depuis le worktree, sans toucher aucun dépôt
hôte ni le vrai home : un plan réel **copié** dans un dossier temporaire, `--main`
sur son dépôt en lecture seule. Sur un autre poste, remplacer `$HOME/whereismycard`
par n'importe quel dépôt doté d'un `.claude/suivi/*.json` et d'un `backlog.json`.

```bash
R=tools/suivi/render.mjs; T="$(mktemp -d)"; mkdir -p "$T/suivi" "$T/home" "$T/scratch"
P="$(ls "$HOME/whereismycard/.claude/suivi/"*.json | grep -v '\.draft\.json$' | head -1)"; cp "$P" "$T/suivi/plan.json"
modif() { node -e "const fs=require('fs'),f=process.argv[1],j=JSON.parse(fs.readFileSync(f,'utf8'));j.vagues[0].titre=(j.vagues[0].titre||'')+' +';fs.writeFileSync(f,JSON.stringify(j,null,2)+'\n')" "$1"; }
emp() { sed -n 's/^empreinte //p'; }
# init : création, puis refus d'une seconde création
cp "$T/suivi/plan.json" "$T/scratch/essai.draft.json"
node "$R" deposer --depuis "$T/scratch/essai.draft.json" --plan "$T/suivi/essai.draft.json"; echo "création: $?"
node "$R" deposer --depuis "$T/scratch/essai.draft.json" --plan "$T/suivi/essai.draft.json"; echo "seconde création (attendu 1): $?"
# --replan / absorption : brouillon, extraire, amender, déposer, rendre
node "$R" brouillon --plan "$T/suivi/plan.json"
E0="$(node "$R" extraire --plan "$T/suivi/plan.draft.json" --vers "$T/scratch/plan.draft.json" | emp)"
modif "$T/scratch/plan.draft.json"; E1="$(node "$R" deposer --depuis "$T/scratch/plan.draft.json" --plan "$T/suivi/plan.draft.json" --empreinte "$E0" | emp)"; echo "dépôt: E0=$E0 E1=$E1"
node "$R" page --plan "$T/suivi/plan.draft.json" --main "$HOME/whereismycard" --home "$T/home"; echo "page: $?"
# empreinte périmée : refus, brouillon intact
modif "$T/scratch/plan.draft.json"; node "$R" deposer --depuis "$T/scratch/plan.draft.json" --plan "$T/suivi/plan.draft.json" --empreinte "$E0"; echo "périmée (attendu 1): $?"
node "$R" promouvoir --plan "$T/suivi/plan.draft.json" --main "$HOME/whereismycard" --home "$T/home" --empreinte "$E0"; echo "promouvoir périmé (attendu 1): $?"
node "$R" abandonner --plan "$T/suivi/plan.draft.json"; node "$R" abandonner --plan "$T/suivi/essai.draft.json"
```

Attendu : `création: 0`, `seconde création … : 1`, `E0` et `E1` deux empreintes de
12 hex distinctes, `page: 0`, les deux refus en `1`, les deux `abandonner` en
succès ; `git -C "$HOME/whereismycard" status --porcelain` inchangé.

À vérifier au déploiement (voie humaine — l'implémenteur n'a pas de session
worktree de l'app desktop à sa main) : depuis une session worktree de l'app
desktop, `/suivi init` (brouillon déposé, amendé, promu), `/suivi --replan`, une
absorption (Étape 3ter) et une reprise de brouillon (Étape 1) vont au bout sans
aucun refus « shared .claude/ directory » ; le même `init` depuis une session
**non worktree** suit le même parcours et réussit de la même façon.

## Challenge

2026-09-26 — deux challengers vierges (archi, sceptique), cas 2 (dépendance
externe : la garde worktree de l'app desktop). 17 objections révisées, 2
défendues ; arbitrage de l'utilisateur : précos de l'orchestrateur acceptées en
bloc.

Révisées :

1. Création `deposer` en check-then-rename (écrase) → création exclusive `wx` ;
   la phrase « tenu par la seule prose » corrigée (`brouillon` est déjà `wx`).
2. `promouvoir` sans empreinte → `--empreinte` optionnel, toujours passé par le
   skill.
3. « `brouillon` rejoué » détecté par l'empreinte : faux (mêmes octets) →
   formulation corrigée (l'empreinte atteste le contenu).
4. Octets tels quels ou JSON re-sérialisé : tranché, octets tels quels.
5. Garde `--vers` étroite et sensible à la casse, `deposer --depuis` sans garde →
   garde commune par `normaliserChemin`.
6. Repli « dossier temporaire » flou (`/tmp` POSIX ≠ natif, partage entre
   sessions) → `mkdtempSync` une fois par session, chemin absolu natif réutilisé.
7. `Edit` refusé après `extraire` sans relecture → `Read` prescrit après chaque
   `extraire`.
8. Étape 5 point 1 « le seul fichier que l'agent écrit avant l'outil » devenue
   fausse → réécriture prescrite.
9. Numéros de groupes de test figés en concurrence avec SKILL-154 → prochains
   libres à l'implémentation ; SKILL-154 nommé.
10. § Vérification non rejouable (plan déplacé en `_termines/`, placeholder,
    refus confondu avec `abandonner`, `init` non exercé) → script autonome.
11. Voie humaine limitée à `init` → `--replan`, absorption, reprise ajoutés.
12. Cas de test manquants (dossier `--vers`, suffixe `deposer --plan`, six verbes,
    message nommant `abandonner`, requis, `.tmp` résiduel, création concurrente)
    → ajoutés.
13. Valeur d'empreinte dans les blocs bash coincée entre S9 et F3 → jeton
    `<empreinte>` déclaré, S9 à six.
14. Oracle de S25 flou, en conflit possible avec S27 → oracle phrase par phrase.
15. Symptôme : hooks projet inexact, `Read` non rejoué, contrôle 7 → constats
    rejoués et cités (`Read` fonctionne ; hook `whereismycard` sans rapport).
16. Bandeaux de supersession non verrouillés → test neuf sur le modèle de S23.
17. Étape 3ter point 1 « tu l'éditeras … par son brouillon » → ajouté à la Portée.

Défendues :

- `--empreinte` sur `abandonner` : jeter ne fige rien ; l'autre session voit son
  prochain `deposer` refusé (brouillon absent). Écrit en § Hors-scope.
- Garde mécanique « pas dans le worktree » sur `--vers` : l'outil ne connaît pas
  le worktree de la session ; l'interdit reste en prose (§ Substitutions de
  `<copie>`), la garde mécanique couvre le dossier de suivi, seul cas où la copie
  fausserait l'état du skill.
