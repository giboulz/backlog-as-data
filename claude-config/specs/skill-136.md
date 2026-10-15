---
id: SKILL-136
title: sdd-gate-coherence.test.js ne se charge plus : SyntaxError au transform vitest, zero test collecte
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: deep
  matured: 2026-09-16
---

# SKILL-136

## Symptôme

`npm test` (= `vitest run`) sort **rouge** : le fichier
`__tests__/sdd-gate-coherence.test.js` ne se charge pas, et **aucun** de ses
tests n'est collecté. Constaté le 2026-09-16 depuis
`claude-config-wt/skill-134` (`vitest` 2.1.9) :

```
npx vitest run
→ Test Files  1 failed | 42 passed (43)
  Tests       2030 passed (2030)
  FAIL __tests__/sdd-gate-coherence.test.js [ __tests__/sdd-gate-coherence.test.js ]
  SyntaxError: Invalid or unexpected token
   ❯ __tests__/sdd-gate-coherence.test.js:8:31
```

Rejoué **seul** — `npx vitest run __tests__/sdd-gate-coherence.test.js` →
`__tests__/sdd-gate-coherence.test.js (0 test)`, même `SyntaxError`.

⚠️ **Le fichier n'est pas invalide** — trois instruments le disent, et c'est ce
qui distingue ce bug d'une faute de frappe :

| Instrument | Verdict |
|---|---|
| `node --check __tests__/sdd-gate-coherence.test.js` | exit **0** |
| `node -e "import('./__tests__/sdd-gate-coherence.test.js')"` | passe le **parsing** — il échoue plus loin, à l'exécution, sur « Vitest failed to access its internal state », donc après l'évaluation des imports |
| `esbuild.transform(src, { loader: 'js', format: 'esm' })` | **réussit** ; sa sortie passe `node --check` (exit 0) |

Scan du fichier : aucun surrogate isolé, aucun `U+FFFD`, aucun `U+2028/2029`,
aucun BOM, aucun `NUL`, aucun espace insécable (0 suspect sur 52 590 octets).
Les fins de ligne sont **CRLF** (1104 `CR` pour 1105 lignes), comme
`__tests__/mature-skill-coherence.test.js` — qui, lui, se charge. La position
rapportée (`8:31`) tombe au milieu d'une **ligne de commentaire**. Ce n'est pas
un cache : `rm -rf node_modules/.vite` puis re-run rend le même échec.

**Ce que ça coûte.** Le dispositif de SKILL-125 (les deux moitiés de
`tools/sdd/gate.mjs` et du skill, testées ensemble parce que c'est **un** seul
dispositif) n'a **plus aucune assertion jouée** — un champ JSON sans lecteur, ou
une conduite de skill branchée sur un champ que le script ne rend pas, ne
rougirait nulle part. Et le rouge est porté au compte du ticket en cours par
quiconque lance la suite : c'est ce qui a failli arriver à SKILL-134, dont la
§ Vérification exige « suite complète verte ».

**Dette préexistante, pas une régression de SKILL-134** : le fichier est
inchangé depuis `ccfa2c0` (`fix(SKILL-125)`), et
`git diff main...HEAD -- __tests__/sdd-gate-coherence.test.js` est **vide** sur
la branche de SKILL-134.

> ⚠️ **Corrigé à la maturation (2026-09-16)** — la phrase « L'échec survient au
> **chargement** — il ne dépend d'aucun autre fichier du dépôt » est **fausse**,
> et la § Cause racine dit pourquoi : il dépend de la fin de ligne de
> `tools/sdd/gate.mjs`, que ce fichier importe. La preuve de non-régression
> ci-dessus reste valable, mais elle porte sur un fichier qui n'est pas le
> fichier fautif ; la vraie variable n'est dans aucun commit (voir ci-dessous),
> donc aucun `git diff` ne peut rien en dire.

⚠️ **Piste, pas cause établie** (à instruire à la maturation) : l'échec vient du
pipeline **vite/vitest** (transform SSR), pas d'esbuild ni du parseur de Node —
les trois lignes du tableau ci-dessus l'isolent là. Restent à trouver quel
construct du fichier le déclenche (bisection) et si un autre fichier du dépôt le
porte sans encore mordre.

### Instruction de la piste (maturation, 2026-09-16) — le fichier fautif n'est pas celui qui échoue

⚠️ **La bisection annoncée ci-dessus n'a pas lieu d'être : le déclencheur n'est pas
dans `__tests__/sdd-gate-coherence.test.js`, mais dans le module qu'il importe.**
Toute la § Symptôme scrute le fichier sur lequel vitest **attribue** l'erreur ;
l'attribution est fausse.

**Expérience rejouée dans les deux sens**, le 2026-09-16, dans
`claude-config-wt/skill-134`, sur un arbre propre restauré ensuite :

| État de `tools/sdd/gate.mjs` | `npx vitest run __tests__/sdd-gate-coherence.test.js` |
|---|---|
| CRLF (état du dépôt) | `Test Files 1 failed` · `SyntaxError: Invalid or unexpected token` · `no tests` |
| LF (converti dans le working tree) | `Test Files 1 passed` · **`Tests 63 passed`** |

Le moyen de rejouer :

```bash
git -C <worktree> ls-files --eol tools/sdd/gate.mjs     # i/lf  w/crlf  attr/
node -e "const f='tools/sdd/gate.mjs',fs=require('fs');fs.writeFileSync(f,fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n'))"
npx vitest run __tests__/sdd-gate-coherence.test.js      # vert
git -C <worktree> checkout -- tools/sdd/gate.mjs         # restaure
```

## Cause racine

**`tools/sdd/gate.mjs` n'a jamais reçu le verrou `text eol=lf` que ce dépôt pose,
depuis SKILL-14, sur les `.mjs` qu'un test importe.** Sur cette machine
(`core.autocrlf=true`, convention Windows du dépôt), il est donc **CRLF dans le
working tree** après tout checkout — et un `.mjs` CRLF importé en ESM fait
rapporter à vite/vitest une **fausse `SyntaxError`**, attribuée à l'**importateur**
à une position qui n'a aucun sens dans son texte (`8:31`, au milieu d'un
commentaire).

Ce n'est pas un comportement nouveau de la chaîne d'outils : `.gitattributes` le
**documente déjà deux fois**, en toutes lettres.

```bash
grep -n "fausse" .gitattributes
```

> « SKILL-14 : Vite/Vitest (import ESM d'un .mjs) rapporte une fausse SyntaxError
> sur ce fichier quand il est CRLF (vérifié en réel…) — LF forcé pour que
> `npm test` reste vert après un checkout avec `core.autocrlf=true` »
> · « SKILL-22 : même verrou CRLF que preflight.mjs — un .mjs CRLF fait rapporter
> à Vitest une fausse SyntaxError à l'import ESM. »

La cause racine est donc une **omission**, pas une découverte : SKILL-125 a déposé
`tools/sdd/gate.mjs` à côté de `tools/sdd/preflight.mjs` — verrouillé, lui, par
SKILL-14 — sans poser le même attribut. Le verrou est **nommé fichier par fichier**
pour `tools/sdd/`, donc le fichier suivant déposé dans ce dossier entre en CRLF
sans que rien ne le signale. C'est exactement le mode de récidive que
`.gitattributes` dit avoir voulu fermer par un GLOB pour `prompts/`, `steps/`,
`rules/` et `tools/backlog/` — « GLOB, pas des chemins nommés : tout mode d'emploi
ajouté ensuite est couvert sans action, alors que trois entrées par fichier
laisseraient le suivant entrer en CRLF ».

### Ce que l'attribut fait, et ce qu'il ne fait PAS — mesuré, pas supposé

C'est le point que la première rédaction de ce ticket avait faux, et il commande
toute la § Correction attendue. Rejoué le 2026-09-16 dans un dépôt jetable
(`core.autocrlf=true`, blob LF, working tree CRLF — l'état exact de ce dépôt) :

| Geste | Effet sur le working tree |
|---|---|
| poser `text eol=lf` et commiter | **aucun** — le fichier reste CRLF |
| `git add --renormalize .` | **aucun**, et il ne stage **rien** : le blob est déjà LF |
| `git checkout -- <fichier>` | **aucun** — git le voit non modifié (`clean(CRLF) == blob`) |
| `rm <fichier>` **puis** `git checkout -- <fichier>` | ✅ réécrit en **LF** |
| `git clone` / checkout **frais** du même commit | ✅ **LF** |

État du dépôt au moment de la maturation, qui explique le no-op :

```bash
git ls-files --eol | awk '{print $1}' | sort | uniq -c    # 283 i/lf · 1 i/none · 0 i/crlf
git ls-files --eol | grep -c "w/crlf"                     # 190
```

**Aucun blob n'est CRLF.** Le CRLF n'existe que dans les **working trees**, produit
au checkout par `core.autocrlf=true`. Trois conséquences, toutes structurantes :

1. **Le commit de ce ticket ne réparera aucun arbre existant.** L'attribut ne
   s'applique qu'aux checkouts **futurs**.
2. **Il n'y a rien à renormaliser** — `git add --renormalize` est une cérémonie
   vide ici, et le prescrire ferait croire le travail fait.
3. **Élargir le verrou ne coûte rien** : tous les blobs étant déjà LF, un verrou
   de n'importe quelle largeur change **zéro octet** du dépôt.

⛔ **Ce qui n'est PAS établi, et ne doit pas être écrit comme si ça l'était.** Le
dépôt porte **six autres** `.mjs` CRLF sous `tools/`, importés par **sept** tests
qui **passent** :

```bash
git ls-files --eol tools/ | grep "w/crlf"
grep -rn "from '\.\./tools/" __tests__/*.test.js
```

→ modules : `review-log/baseline.mjs`, `review-log/write.mjs`, `sdd-push/push.mjs`,
`sdd-telemetry/{autostart,collector,read}.mjs` ; tests : `dispositions-control`,
`review-log-baseline`, `review-log-write`, `sdd-push`, `sdd-telemetry`,
`severite-finding`, `telemetry-autostart` (2026-09-16). **CRLF n'est donc pas une
condition suffisante** : un second facteur, propre à `gate.mjs`, décide lequel
mord. Ce facteur n'est **pas identifié**, et ce ticket ne le cherche pas — il rend
la question sans objet en supprimant le CRLF. Les autres sont un défaut **latent**,
au sens exact où SKILL-33 employait déjà ce mot dans `.gitattributes` (« aucun test
n'importe backlog.mjs aujourd'hui — le défaut CRLF est latent, pas cassé. On gèle
quand même sa fin de ligne »).

⚠️ **Le périmètre du latent n'est pas `tools/`.** `package.json` porte
`"type": "module"` : **tout `.js` du dépôt est un module ESM**, chargé par vitest
exactement comme un `.mjs`. Constaté le 2026-09-16 : **42** fichiers
`__tests__/*.test.js` et les **4** `__tests__/helpers/*.js` sont CRLF et importés
en ESM. Un verrou borné à `tools/**/*.mjs` laisserait 46 porteurs du même latent.

## Correction attendue

1. **Un verrou universel, en une ligne : `* text=auto eol=lf`.** Il couvre
   `gate.mjs`, les six latents de `tools/`, les 42 fichiers de test, les 4 helpers,
   et **tout fichier déposé ensuite, où que ce soit**. C'est la seule forme qui
   ferme la récidive plutôt qu'un exemplaire : ce ticket existe parce qu'un verrou
   nommé n'a pas couvert le fichier suivant, et un glob borné à `tools/` reproduit
   la même promesse au niveau au-dessus.
   - **Coût nul, mesuré** : zéro blob CRLF (ci-dessus), donc zéro octet modifié.
   - `text=**auto**`, pas `text` : le dépôt porte un fichier non-texte
     (`__tests__/fixtures/review-log/empty-session.jsonl`, `i/none`), et `auto`
     laisse git détecter les binaires au lieu de les forcer.
   - **La dernière ligne gagne** — vérifié :
     `printf 'a.mjs text eol=lf\n* text=auto eol=lf\n' > .gitattributes` puis
     `git check-attr text eol -- a.mjs` rend `text: auto`, `eol: lf`. Posée en fin
     de fichier, cette ligne devient donc la règle effective pour tout le dépôt.
2. **Aucune renormalisation.** ⛔ Ne pas prescrire `git add --renormalize` : c'est
   un no-op mesuré ici, et le commit ne doit contenir que `.gitattributes` et le
   fichier de test neuf.
3. **La réparation des working trees existants est un geste LOCAL et NON VERSIONNÉ**,
   distinct du livrable : `rm <fichier>` puis `git checkout -- <fichier>`. Il doit
   être joué dans le worktree du ticket pour que sa § Vérification soit atteignable,
   et il est **nommé sans être joué** pour les autres arbres (§ Hors-scope).
4. **Un test de cohérence** qui asserte le verrou **versionné**, dérivé de la liste
   réelle des fichiers suivis — pas une liste nommée, et pas l'état de fin de ligne
   de la machine (§ Tests).

⛔ **L'entrée va en FIN de `.gitattributes`, jamais ailleurs**, pour deux raisons
cumulées. D'abord la précédence : posée avant les entrées nommées, elle serait
écrasée par elles et ne couvrirait rien de neuf. Ensuite `M2`
(`__tests__/commands-shape-coherence.test.js`) épingle deux exemptions aux lignes
**35** et **36** de ce fichier et **asserte qu'elles correspondent encore à une
occurrence réelle** ; toute insertion au-dessus les décale et rougit M2. C'est la
contrainte que SKILL-97 et SKILL-120 ont déjà rencontrée et écrite. Moyen de
constater :

```bash
grep -n "file: '.gitattributes'" __tests__/commands-shape-coherence.test.js
```

## Portée

1. **`.gitattributes`** — une ligne `* text=auto eol=lf`, **appendue en fin de
   fichier**, précédée de son commentaire daté sur le modèle des précédentes (le
   ticket, la raison, pourquoi universel plutôt que nommé, et le fait que la
   dernière ligne gagne). ⛔ Ne **rien** insérer ni retoucher au-dessus de la
   ligne 36. ⛔ Ne **retirer aucune** entrée existante devenue redondante : leurs
   commentaires sont le seul endroit du dépôt où le mode de défaillance est
   expliqué, et `tools/backlog/*` couvre aussi des non-`.mjs`.
2. **`__tests__/eol-lock-coherence.test.js`** — **fichier neuf**, nommé d'après son
   sujet (le verrou de fin de ligne du dépôt), jamais d'après ce ticket. Il porte
   les trois cas du § Tests.
3. **La réparation du working tree du ticket** — geste local, **hors commit**,
   pour rendre la § Vérification atteignable. Il porte sur les fichiers que le
   verrou couvre et qui sont encore CRLF, constatés au moment d'implémenter par
   `git ls-files --eol | grep "w/crlf"` — ⛔ **aucun compte n'est figé ici** : il
   valait 190 à la maturation et bouge à chaque fichier ajouté.

⛔ **Le commit ne contient que deux fichiers** : `.gitattributes` et le fichier de
test neuf. C'est le commit `fix(SKILL-136): …` lui-même qui porte cette
contrainte, pas la branche entière : `git show --stat <sha du commit fix>` le
montre, et c'est une assertion de la § Vérification.

> ⚠️ **Amendement (2026-09-17)** — la branche porte, en plus du commit `fix`,
> des commits `chore(backlog)`/`docs` légitimes et distincts : l'ouverture puis
> la clôture `wont` de `SKILL-137` (la référence pendante M2 que la première
> rédaction de cette spec avait laissée dans ses propres § Tests/§ Challenge —
> voir `specs/skill-137.md` § Caduc, arbitré avec l'utilisateur), et le bandeau
> d'exemption M2 posé directement dans cette spec (§ Tests, § Challenge) pour
> la fermer. Ces commits ne touchent ni `.gitattributes` ni le fichier de test
> neuf ; ils ne contredisent donc pas la contrainte ci-dessus, posée sur le
> commit `fix` lui-même. Ce qu'ils changent : `git diff main --stat` sur
> l'**ensemble** de la branche montre désormais plus de deux fichiers
> (`backlog.json`, `specs/backlog.md`, `specs/skill-136.md`, `specs/skill-137.md`
> en plus des deux attendus) — voir § Vérification 5, amendée en conséquence.

## Hors-scope

- **La réparation des autres arbres — nommée, pas faite.** Le merge de ce ticket
  ne réparera **ni** le checkout live `~/.claude`, **ni** aucun des **111** autres
  worktrees (`git worktree list | wc -l` → 112 au 2026-09-16), **ni** le worktree
  de SKILL-134 qu'il débloque. Un `/sync` n'y changera rien : git ne réécrit que
  les fichiers dont le blob change, et aucun blob ne change. Le geste est celui du
  § Correction attendue 3, et il appartient à **l'utilisateur** — ⛔ un agent n'a
  pas le droit de jouer `git checkout` dans le checkout live
  (`commands/sdd-run-ticket.md`, § Règles strictes). La § Vérification se termine
  donc par une **note de livraison** qui donne ce geste sans l'exécuter.
- **Identifier le construct de `gate.mjs` qui déclenche la fausse `SyntaxError`.**
  La § Symptôme le posait en piste ; la § Cause racine explique pourquoi la
  question devient sans objet. ⚠️ Report **assumé, pas déguisé** : le verrou
  universel du § Correction attendue 1 est précisément ce qui le rend sans objet
  **pour tout le dépôt**, et non pour le seul fichier constaté — c'est la raison
  pour laquelle le périmètre a été élargi plutôt que borné à `tools/`.
- **`tools/sdd/gate.mjs` et `__tests__/sdd-gate-coherence.test.js`** — aucune ligne
  de leur contenu ne change, et le commit ne les touche pas du tout (leur blob est
  déjà LF). ⛔ Ne pas écrire de contrôle `git diff -w` sur eux : il serait vrai
  même sans implémenter le ticket.
- **`vitest.config.ts`, `package.json`, la version de vitest** — inchangés. Le
  ticket ne contourne pas la chaîne d'outils, il supprime son entrée fautive.
- **SKILL-134** — reste sur sa branche. Son déblocage exige, **en plus** du merge
  de ce ticket, le geste local du § Correction attendue 3 dans son worktree.

## Tests

> ⚠️ **Exemption M2 (politique SKILL-72, corrigée par SKILL-79).** Le cas 3
> ci-dessous doit **nommer** les anciens noms de fichier de test qu'il interdit
> d'écrire, sans quoi il n'énonce rien : `aggregator-wiring.test.js` et
> `skill-size-ceiling.test.js` y sont des **exemples de ce qu'il ne faut pas
> écrire**, jamais des renvois vers un fichier qui existerait encore. Ce bandeau
> porte l'exemption — c'est la forme que le dépôt sanctionne pour une spec qui
> doit citer un ancien chemin (`__tests__/helpers/legacy-path-policy.js`).

Trois cas, dans le fichier neuf `__tests__/eol-lock-coherence.test.js`. Chacun
nomme sa **mutation-témoin** — la retouche du fichier qu'il lit, **rejouée** et non
seulement décrite.

⛔ **Deux cas ont été délibérément écartés, et ne doivent pas être réintroduits :**

- **« aucun fichier n'est `w/crlf` »** — c'est un état de **machine**, pas un fait
  du dépôt : vert par construction sur un clone Linux ou à `core.autocrlf=false`,
  et rouge sur tout checkout Windows antérieur au ticket **sans qu'aucune
  modification du dépôt ne puisse le réparer**. Deux postes, même commit, deux
  verdicts : ce n'est pas un test de cohérence.
- **« `sdd-gate-coherence.test.js` collecte ses tests »** — `npm test` le constate
  déjà, entièrement et gratuitement. L'asserter exigerait un vitest **imbriqué**
  (la § Symptôme établit qu'un `import()` du fichier meurt sur « Vitest failed to
  access its internal state »), donc rejouerait ses 63 tests dans chaque run, y
  compris dans le `npm test -- coherence` de `/send`, pour un verdict déjà rendu.

1. **Tout fichier suivi reçoit `eol: lf`, et la liste est DÉRIVÉE du dépôt.** Le
   test énumère les fichiers réellement suivis (`git ls-files`) et vérifie
   l'attribut de chacun via `git check-attr eol -- <chemins>` (en **un** appel
   groupé ou par lots — pas un `spawnSync` par fichier sur 283 chemins). Les
   fichiers que git détecte comme binaires sont tolérés à `unspecified` : c'est ce
   que `text=auto` fait, et c'est voulu.
   ⛔ Aucune liste de chemins écrite en dur : c'est la liste nommée qui a produit
   ce bug.
   ⚠️ Mutation-témoin : retirer la ligne `* text=auto eol=lf` de `.gitattributes`
   → rouge, en nommant les fichiers redevenus `unspecified`. C'est la mutation qui
   compte : elle prouve que le verrou **universel** est ce qui tient le cas, et non
   la somme des entrées nommées.
2. **La ligne universelle est la DERNIÈRE ligne active de `.gitattributes`.**
   Aucune entrée d'attribut ne la suit (les commentaires et les lignes vides ne
   comptent pas). C'est ce qui garantit la précédence — posée plus haut, elle
   serait écrasée par les entrées nommées et le cas 1 deviendrait faux sans que
   personne ne comprenne pourquoi.
   ⚠️ Mutation-témoin : insérer une entrée nommée **après** elle → rouge.
3. **Elle est située après la 36ᵉ ligne.** Assertion sur l'**indice** de la ligne,
   et sur lui seul.
   ⛔ **Ne cite le TEXTE d'aucune ligne de `.gitattributes`, et surtout pas les
   noms de fichiers de test qu'elles contiennent.** `M2` scanne le dépôt entier
   (`git grep --untracked`, sans pathspec) à la recherche de références pendantes
   à d'anciens noms de fichiers de test ; écrire `aggregator-wiring.test.js` ou
   `skill-size-ceiling.test.js` dans ce fichier neuf en ferait une référence
   pendante et **rougirait M2** — ce cas déclencherait le garde qu'il décrit.
   L'indice suffit : c'est le décalage des ancres que l'on veut interdire, pas
   leur contenu.
   ⚠️ Mutation-témoin : déplacer la ligne universelle avant la 36ᵉ → rouge ici,
   **et** rouge sur M2. Les deux, et c'est le but : ce cas rend le décalage lisible
   avant que M2 ne le rende cryptique.

**Non-régression — nommément, avec la raison de chaque survie.**

- **`M2` (`commands-shape-coherence.test.js`)** — reste vert **parce que** l'entrée
  est appendue en fin de fichier (cas 3 le garantit en amont) **et parce que** le
  fichier neuf ne cite aucun ancien nom de fichier de test (⛔ du cas 3). Les deux
  conditions sont nécessaires ; la seconde a failli être violée par la première
  rédaction de ce ticket.
- **`backlog-bundle-coherence.test.js`** — l'égalité octet pour octet entre le
  bundle exécuté et le bundle commité (SKILL-35) reste vraie : **aucun blob ne
  change** dans ce ticket, mesuré (`0` fichier `i/crlf`).
- **`test-selection-coherence.test.js`** — le fichier neuf satisfait les deux
  moitiés du garde de symétrie : il matche le glob `__tests__/**/*-coherence.test.js`
  **et** le filtre `npm test -- coherence`. Aucune inscription ailleurs n'est
  requise.
- **Les sept tests qui importent un `.mjs` CRLF** — `dispositions-control`,
  `review-log-baseline`, `review-log-write`, `sdd-push`, `sdd-telemetry`,
  `severite-finding`, `telemetry-autostart` : verts avant, verts après. Ils ne
  changent **pas** du fait du commit (aucun blob ne bouge) ; ils changent du fait
  du **geste local** du § Portée 3, qui met leurs modules en LF dans le worktree —
  c'est là, et là seulement, que se joue le risque « un module dont le contenu
  dépendrait de ses fins de ligne ». C'est `npm test` qui tranche, après ce geste.

## Vérification

Depuis la racine du worktree du ticket — ce dépôt monte ses worktrees **hors** de
son arborescence et gitignore `node_modules/` : le constat d'environnement précède
l'installation (§ Étape 0.5 du mode d'emploi que l'Étape 6 t'a envoyé,
`prompts/impl-same.md` ou `prompts/impl-cross.md` selon le mode — ⛔ ne présume pas
lequel, c'est le champ `mode` de l'Étape 1 qui le dit).

1. **Environnement — constater, pas présumer** :
   ```bash
   node -e "console.log(require.resolve('vitest/package.json'))"
   ```
   Échec (`MODULE_NOT_FOUND`) → `npm install` dans **ce** worktree, puis rejouer.

2. **Réparer le working tree du ticket** (§ Portée 3) — **avant** de lancer la
   suite, sinon l'étape 3 ne peut pas être verte :
   ```bash
   git ls-files --eol | grep "w/crlf" | sed 's/.*\t//' > /tmp/crlf.txt
   while IFS= read -r f; do rm -f "$f"; done < /tmp/crlf.txt
   git checkout -- .
   git ls-files --eol | grep -c "w/crlf"          # doit rendre 0
   ```
   ⚠️ Ce geste est **local et hors commit** — il ne doit apparaître dans aucun
   `git status`.

3. **Suite complète, aucun échec** — c'est le verdict du ticket, et il est
   atteignable pour la première fois depuis SKILL-125 :
   ```bash
   npm test
   ```
   Attendu : **aucun** `Test Files … failed`. ⛔ Le **nombre** de fichiers ne se
   recopie pas d'ici : `main` en portait 42 au 2026-09-16, le § Portée 2 en ajoute
   un, et tout ticket livré entre-temps le déplace encore. C'est « zéro échec » le
   critère, jamais un total.

4. **Le verrou est effectif sur le fichier fautif d'origine** :
   ```bash
   git check-attr text eol -- tools/sdd/gate.mjs
   ```
   Attendu : `text: auto` et `eol: lf`.

5. **Le commit ne change aucun blob, et le commit `fix` ne touche que deux
   fichiers** — voir l'amendement du § Portée (2026-09-17) : la branche porte
   en plus des commits `chore(backlog)`/`docs` légitimes, donc `git diff main
   --stat` sur l'ensemble de la branche n'est plus limité à deux fichiers :
   ```bash
   git ls-files --eol | grep -c "^i/crlf"                      # 0
   git log --format='%H %s' | grep '^[0-9a-f]* fix(SKILL-136)' # isole le commit fix
   git show --stat <sha du commit fix>                         # .gitattributes + le test neuf, rien d'autre
   ```

6. **La ligne universelle est la dernière, et elle est après la 36ᵉ** :
   ```bash
   grep -n "text=auto eol=lf" .gitattributes
   tail -1 .gitattributes
   ```

7. **Note de livraison, à afficher — pas à exécuter** (§ Hors-scope). Le merge ne
   répare aucun arbre existant. Pour chaque checkout à rafraîchir — `~/.claude` en
   premier, puis tout worktree dont `npm test` reste rouge, dont celui de
   SKILL-134 :
   ```bash
   git -C <arbre> ls-files --eol | grep "w/crlf" | sed 's/.*\t//' | while IFS= read -r f; do rm -f "<arbre>/$f"; done
   git -C <arbre> checkout -- .
   ```
   ⛔ L'implémenteur ne le joue que dans **son** worktree. Dans `~/.claude`, c'est
   un geste de l'utilisateur.

## Challenge

> ⚠️ **Exemption M2 (politique SKILL-72, corrigée par SKILL-79).** L'objection
> reprise plus bas cite `aggregator-wiring.test.js` pour dire précisément que
> l'écrire était l'erreur : la mention est un **exemple**, jamais un renvoi. Ce
> bandeau porte l'exemption, au même titre que celui du § Tests.

Deux challengers vierges (cas 2 du dosage — signal « dépendance externe » : la
cause est un comportement de vite/vitest et le correctif repose entièrement
dessus), lancés le 2026-09-16 sur la première rédaction de cette spec. Les deux
ont rejoué leurs constats en dépôts jetables. Chaque objection a une issue écrite ;
celles marquées **révisée** ont modifié le texte ci-dessus.

### Le trou central — le geste prescrit ne produisait pas l'effet annoncé

- **archi + sceptique · § Correction attendue 2 / § Portée 2 · `git add --renormalize`
  est un no-op : les blobs sont déjà LF, il ne stage rien, et il ne réécrit jamais
  le working tree.** → **Révisée**, et c'est la révision qui commande tout le
  reste. Re-mesuré moi-même en dépôt jetable (`core.autocrlf=true`, blob LF,
  working tree CRLF — l'état exact de ce dépôt) : `--renormalize` ne stage rien ·
  `git checkout -- <f>` seul est un no-op · seul `rm` **puis** `git checkout --`
  réécrit en LF · un clone frais est LF. Le ticket serait sorti « livré » avec le
  symptôme intact. La § Cause racine porte désormais la table de mesure, et la
  § Correction attendue **interdit** de prescrire `--renormalize`.
- **archi + sceptique · § Portée · le commit ne répare aucun checkout existant, et
  rien ne le dit — 112 worktrees, le checkout live, et celui de SKILL-134 que ce
  ticket est censé débloquer.** → **Révisée** : § Hors-scope (nommé, avec le
  compte constaté) et § Vérification 7 (note de livraison qui donne le geste sans
  l'exécuter — un agent n'a pas le droit de jouer `git checkout` dans le checkout
  live).
- **archi + sceptique · § Portée 2 · « dans le même commit » est inatteignable :
  le seul geste qui répare est local et non versionné.** → **Révisée** : § Portée 3
  le déclare explicitement hors commit, et § Vérification 2 le place **avant** la
  suite de tests, sans quoi l'étape suivante ne peut pas être verte.

### La frontière du verrou

- **archi + sceptique · § Portée 1 / § Hors-scope · la frontière est tracée sur le
  lieu du BUG (`tools/**/*.mjs`), pas sur le lieu du RISQUE : `package.json` porte
  `"type": "module"`, donc tout `.js` est un module ESM, et 42 fichiers de test
  plus 4 helpers sont CRLF.** → **Révisée**, en élargissant jusqu'au bout : le
  verrou devient `* text=auto eol=lf`. L'argument décisif est une mesure — **zéro
  blob CRLF** dans le dépôt (283 `i/lf`, 1 `i/none`) —, donc élargir ne change
  aucun octet. Le coût de migration qui aurait justifié de borner n'existe pas.
- **archi · § Cause racine / § Correction attendue · le glob n'aurait pas sauvé
  SKILL-125 : git ne réécrit pas le working tree à l'`add`, donc un fichier écrit
  CRLF par l'éditeur de son auteur serait resté CRLF chez lui — la hiérarchie des
  corrections est inversée.** → **Révisée par l'élargissement**, qui répond à
  l'objection sans la contourner : avec un verrou **universel**, il n'y a plus
  d'entrée à omettre, et c'est exactement ce que SKILL-125 a omis — une entrée,
  pas un geste. Ce que le verrou ne garantit pas (l'arbre local de l'auteur) est
  désormais écrit noir sur blanc dans la table « ce que l'attribut fait, et ce
  qu'il ne fait PAS ».
- **archi · § Portée 2 · « sept fichiers concernés » mélange deux périmètres (10
  `.mjs` couverts, 7 CRLF aujourd'hui).** → **Révisée** : plus aucun compte n'est
  figé dans une clause ; le périmètre se constate au moment d'implémenter.
- **sceptique · § Hors-scope · « ne pas bisecter » est un report déguisé : la
  question revient dès qu'un fichier hors glob mord.** → **Révisée** : le report
  devient **assumé** et sa raison est écrite — c'est précisément l'élargissement
  du verrou qui rend la bisection sans objet pour **tout** le dépôt, et non pour
  le seul fichier constaté.

### Les cas de test

- **archi + sceptique · cas 1 · la mutation-témoin « celle qui compte » est
  impossible : `tools/**/*.mjs` couvre déjà toute profondeur, il n'existe aucun
  emplacement « hors du glob ».** → **Révisée** : la mutation-témoin devient
  « retirer la ligne universelle de `.gitattributes` », qui prouve que c'est bien
  elle — et non la somme des entrées nommées — qui tient le cas.
- **sceptique · cas 1 · les deux instruments offerts (`git ls-files` / parcours du
  dossier) ne sont pas équivalents, et la spec les donne comme interchangeables.**
  → **Révisée** : `git ls-files` est prescrit, avec l'exigence d'un `check-attr`
  groupé plutôt que d'un `spawnSync` par fichier sur 283 chemins.
- **archi + sceptique · cas 2 · assertion sur l'état de la MACHINE (« aucun
  `w/crlf` »), pas sur un fait du dépôt : verte par construction sur Linux, rouge
  sur tout checkout Windows antérieur sans qu'aucune modification du dépôt ne la
  répare ; et plus large que le verrou qu'elle garde.** → **Révisée** : le cas est
  **écarté**, et le § Tests écrit pourquoi — pour qu'il ne soit pas réintroduit.
- **archi + sceptique · cas 4 · aucun instrument nommé, et le seul viable est un
  vitest imbriqué : +21 s mesurées sur un fichier comparable, un `testTimeout`
  par défaut de 5 s, 63 tests rejoués dans chaque `npm test -- coherence` de
  `/send`, pour un verdict que `npm test` rend déjà.** → **Révisée** : le cas est
  **écarté**, avec sa raison.
- **archi + sceptique · cas 3 · recopie les numéros 35/36 dans un TROISIÈME site,
  et — en citant le texte des ancres — écrirait `aggregator-wiring.test.js` dans
  un fichier suivi, ce que le scan de références pendantes de M2 rougirait.** →
  **Révisée**, et c'est la seconde objection la plus lourde : le cas 3 n'asserte
  plus que l'**indice** de la ligne, avec un ⛔ explicite interdisant de citer le
  texte de quelque ligne de `.gitattributes` que ce soit. La spec déclenchait le
  garde qu'elle décrit.
- **sceptique · cas 3 · « le texte que les exemptions de M2 citent » n'est pas
  dérivable — la table de M2 ne porte que `file`/`line`/`motif`, aucun texte.** →
  **Révisée** par la même correction : l'indice suffit, et c'est le décalage qu'on
  veut interdire, pas le contenu.
- **archi · cas 3 · fige un nombre là où le critère est « en fin de fichier » ; et
  aucun cas ne couvre la propriété réellement voulue.** → **Révisée** : un cas 2
  neuf asserte que la ligne universelle est la **dernière ligne active** du
  fichier — ce qui est aussi ce qui lui donne sa précédence (vérifié : la dernière
  ligne gagne).
- **archi + sceptique · § Tests, non-régression · « les six tests » suivi de sept
  noms — le six compte des modules, pas des tests.** → **Révisée** : sept tests,
  six modules, les deux comptes nommés séparément.
- **archi · § Tests · aucun cas ne couvre les neuf autres `.mjs` importés par un
  test.** → **Révisée par l'élargissement** : le cas 1, dérivé de `git ls-files`,
  les couvre tous, et tout fichier futur avec eux.
- **archi · § Tests · aucun cas ne couvre l'exigence du § Portée 1 (commentaire
  daté, ticket, raison).** → **Défendue.** Un commentaire daté est une convention
  de prose, pas un invariant mécanique ; l'asserter figerait sa forme et
  empêcherait sa propre correction. Le dépôt ne teste aucun des commentaires de
  `.gitattributes`, alors qu'il en porte sept — l'objection demanderait une
  exception locale à une pratique constante.

### La § Vérification

- **archi + sceptique · étape 6 · tautologie : `git diff main --stat -w` sur
  `gate.mjs` est vide que le ticket soit implémenté ou non, puisque son blob est
  déjà LF et qu'aucun commit ne le touche.** → **Révisée** : le contrôle est
  supprimé et remplacé par deux assertions qui, elles, peuvent rougir — aucun blob
  `i/crlf`, et un `git diff main --stat` limité à deux fichiers.
- **archi + sceptique · étape 2 · fige « 43 fichiers sur 43 », alors que `main` en
  porte 42 et que le 43 venait du worktree de SKILL-134.** → **Révisée** : le
  critère devient « aucun échec », jamais un total, avec le ⛔ correspondant.
- **archi + sceptique · étape 5 · `sed -n '35,36p'` sans attendu : la spec ne
  reproduit nulle part le texte de référence, donc le contrôle n'est pas
  constatable depuis la spec seule.** → **Révisée** : remplacée par un `grep -n`
  sur la ligne universelle et un `tail -1`, tous deux à verdict explicite — et
  sans citer le texte des ancres (⛔ du cas 3).
- **sceptique · chapeau · cite `prompts/impl-cross.md` alors que le mode dépend de
  la session qui lancera le cycle.** → **Révisée** : le chapeau devient
  mode-agnostique et renvoie au champ `mode` de l'Étape 1. ⚠️ L'objection est juste
  sur la forme mais se trompe sur le fond — elle conclut « donc c'est
  `impl-same.md` » ; le mode ne se déduit pas du dépôt où vit l'artefact, mais du
  dépôt git commun entre la cible et la session.
- **sceptique · étape 2 · inatteignable tel quel tant qu'aucune étape ne prescrit
  la réécriture de l'arbre.** → **Révisée** : cette réécriture est désormais
  l'étape 2, avant la suite.
- **archi · étapes 1, 3, 4 · rejouables telles quelles.** → Confirmation, conservée.

### La § Symptôme

- **archi + sceptique · contradiction laissée debout : « il ne dépend d'aucun autre
  fichier du dépôt » est démenti par l'encart d'instruction juste en dessous ; et
  la preuve de non-régression porte sur le fichier dont l'encart dit que
  l'attribution est fausse.** → **Révisée** : un bandeau de correction **borné**
  est posé sur la phrase fautive, à la convention du dépôt — la phrase n'est pas
  réécrite, elle est marquée, et le bandeau dit ce que la preuve prouve encore et
  ce qu'elle ne prouve pas.

### Confirmations — « rien à signaler » est une information

- **archi + sceptique · § Cause racine** — citation de `.gitattributes` exacte,
  omission de SKILL-125 constatable (`git log -1 -- tools/sdd/gate.mjs`),
  expérience CRLF↔LF rejouable, et « CRLF n'est pas une condition suffisante »
  confirmé par les six modules CRLF importés par des tests verts.
- **archi + sceptique · § Portée 1 (choix technique)** — `**/` matche zéro dossier
  ou plus, les ancres 35/36 correspondent bien aux deux commentaires attendus, et
  l'ordre « dernier match gagne » ne crée aucun conflit.
- **sceptique · § Portée 3 (nommage)** — `__tests__/eol-lock-coherence.test.js`
  satisfait les deux moitiés du garde de symétrie de
  `test-selection-coherence.test.js`, sans inscription ailleurs.
- **archi · § Hors-scope (verrous existants)** — la non-suppression de
  `tools/backlog/*` et de `preflight.mjs` est exacte et justifiée.
