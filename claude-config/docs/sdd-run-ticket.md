# Référence de `/sdd-run-ticket` — hors du skill

Texte de référence de `commands/sdd-run-ticket.md` : l'exemple de bout en bout, la
note sur les agents parallèles, la Doctrine de frontière de session et les motifs
des règles des Étapes 6.6 et 6.8. Aucun cycle ne l'exécute ni ne le charge — il a
été sorti du skill par SKILL-170 et SKILL-172 (le skill est
réinjecté à chaque ticket par `/sdd-run-lot`, ce texte-ci n'a pas à l'être).

Substitutions : `<WORKTREE_IMPL>`, `<SHA_IMPL>`, `<R>`, `<U>`, `<n_relecteurs>`,
`<finding>` et `<sha_final>` ne sont pas des valeurs à résoudre ici : ce sont les
placeholders de l'orchestrateur, cités tels que le skill les emploie.

---

## Cas d'usage typique

```
[utilisateur] /sdd-run-ticket ANALYTICS-02S
[skill]      Lancement de ANALYTICS-02S en SDD :
             Modèle    : sonnet
             Effort    : high
             Revue     : light (1 relecteur vierge)
             Repo      : /c/dev/monprojet   ← même repo que la session
             Spec      : specs/analytics-02s-batch-compute-if-null.md (relatif au repo ci-dessus)
             Isolation : worktree
             Mode      : background
[skill]      ✓ Agent SDD lancé sur ANALYTICS-02S.
             ...
[notif]      Agent "SDD ANALYTICS-02S" completed. Commit d1f1ef7, 8 tests verts.
[skill]      → worktree + SHA relus programmatiquement, git status propre
             → 1 relecteur spawné (light), 2 remontées
             → correcteur neuf lancé avec les 2 findings, dispositions rendues
[skill]      ✓ ANALYTICS-02S livré.
             Revue : 1 relecteur · 2 remontées · 2 findings uniques après fusion
             | # | Finding                      | Relecteur | Disposition |
             |---|------------------------------|-----------|-------------|
             | 1 | batch vide non géré          | A         | escaladé — E1 : la spec ne dit pas quoi faire |
             | 2 | compteur non réinitialisé    | A         | corrigé (a3c9b21) |
             Contrôle : 2 uniques = 2 disposés ✓
             Escalade de spec (première passe) : aucune
             Constat d'orchestrateur : aucun
             git status pendant la revue : propre
             Régime de correction : correcteur neuf
             /send: ✓ intégré dans main
```

La variante cross-repo (ticket d'un autre repo) n'est pas recopiée ici : son exemple est dans `steps/cross-repo.md`, § « Variante cross-repo ».

---

## Note sur les agents parallèles

Tu peux invoquer ce skill plusieurs fois de suite avec des `TICKET-ID`
différents. Chaque implémenteur vit dans son propre worktree isolé → aucun conflit
sur les fichiers du repo principal. Comme aucun agent ne touche au backlog (le
statut vient des hooks, scopés par le commit `feat/fix(<ID>)`), les lancements
parallèles ne se marchent plus dessus sur `backlog.md`. Attention en revanche aux
tickets qui **partagent des fichiers de données** (ex. traductions, fixtures)
soumis à un test de cohérence : les lancer **par vagues** (le 2ᵉ après le merge du
1ᵉʳ).

En **cross-repo**, chaque ticket a son propre worktree monté (Étape 5.7) et son
propre suffixe : deux tickets du même repo cible ne se marchent pas dessus. Mais
tes `cd` successifs, eux, se marchent dessus — l'Étape 6.7 laisse ton shell dans le
worktree qu'elle vient d'intégrer. Repose-le systématiquement avant de reprendre le
ticket voisin, et n'utilise jamais l'implicite : `git -C` partout.

⚠️ En parallèle, tu tiens **une boucle en trois temps par ticket** (Étapes 6 →
6.1-6.4 → 6.5), pas un lancement qu'on oublie. Rattache chaque notification au bon
ticket avant d'agir : les Étapes 6.1 à 6.8 s'exécutent **entièrement** avec le
`<WORKTREE_IMPL>` et le `<SHA_IMPL>` du ticket concerné, jamais ceux du voisin —
et l'Étape 6.8, qui **écrit sur disque**, avec ses compteurs (`<R>`, `<U>`,
`<n_relecteurs>`, ses `<finding>`) et son `<sha_final>` à lui.

### Doctrine de frontière de session

Deux règles, pour une session qui enchaîne des tickets :

- **Maturation continue.** Maturer au fil de l'eau, dans la session où la
  question se pose, plutôt que d'accumuler des tickets à maturer pour une
  session de lancement dédiée.
- **Lancer par vagues de 3 à 5 tickets** — un groupe de tickets lancés dans la
  même session —, puis ouvrir une session neuve. ⚠️ Ne pas confondre avec le
  « par vagues » ci-dessus (un ticket à la fois, à cause des fixtures
  partagées) : les deux règles répondent à des risques différents et se
  cumulent, la seconde ne relâchant jamais la première.

Le motif : ce n'est pas la taille d'un prompt recopié — ce prompt d'appel ne
porte plus que des variables, il n'y a plus de masse à y perdre. C'est la
boucle à trois temps par ticket ci-dessus, tenue sur une session qui
s'allonge : à chaque ticket, le rattachement des notifications au bon ticket,
le registre de l'Étape 6.6, et surtout l'Étape 6.8 — qui **écrit sur disque**
et dont l'erreur (un `<sha_final>` emprunté au ticket voisin, par exemple) est
irrattrapable et silencieuse. S'y ajoute le risque de conduite : la chaîne
peut réécrire `commands/sdd-run-ticket.md` lui-même sous la session qui
l'exécute (un `/send` en cours de session remplace ce fichier dans le checkout
live), désynchronisant la copie en contexte de l'orchestrateur du disque.

**Motif mesuré, en complément** : le coût d'un cycle tend à croître avec son
rang dans la session — mécanique, chaque tour relit un contexte qui grossit à
chaque ticket. Session `97cfdd24` du 2026-08-22, 5 cycles `deep`, en
`cache_read` (le terme dominant, très loin devant l'output) :

| rang | ticket | `cache_read` du cycle |
|---|---|---|
| 0 | SKILL-26 | 10,6 M |
| 1 | SKILL-28 | 14,7 M |
| 2 | SKILL-31 | 17,6 M — +66 % sur le premier |
| 3 | SKILL-48 | 15,4 M |

⚠️ Limites, à ne pas taire : la progression n'est **pas monotone** — le rang 3
retombe sous le rang 2 — donc « croît » se lit comme une tendance, pas une loi
vérifiée à chaque pas ; `tokens.scope` vaut `session-to-date`, ces chiffres
sont des deltas calculés à la main ; le 5ᵉ cycle de cette session est faussé
par un lancement parallèle ; un cycle d'une autre session porte un delta
négatif (transcript probablement compacté). Les ordres de grandeur tiennent
(+66 % entre le premier et le pire), pas une progression strictement
croissante — et ce motif explique **pourquoi** découper, jamais **où**
couper : le chiffre de 3 à 5 ci-dessous vient uniquement de la distribution
d'usage, pas de ce tableau.

⚠️ Ce chiffre de 3 à 5 est un ordre de grandeur assumé, pas un seuil mesuré : la
médiane observée est de 2 lancements par session, 87 % des sessions tiennent
déjà sous 5. La règle codifie une pratique déjà majoritaire et borne le cas
rare qui va au-delà.

**Prérequis de mesure — la condition de retrait n'est pas applicable** :
aucun champ enregistré aujourd'hui par `~/sdd-metrics` ne peut
distinguer un `<sha_final>` valide d'un `<sha_final>` emprunté au ticket
voisin. `shaVerified` constate seulement que le SHA existe et est bien formé
dans le dépôt (`true` sur la quasi-totalité des cycles, cf. plus bas) — jamais
sa **provenance** : un SHA emprunté au voisin existe tout autant, et vaudrait
`true` de la même façon. Sur les cycles minoritaires où il vaut `false`, son
motif (`shaVerifiedReason`, depuis SKILL-103) ne discrimine que deux modes de
défaillance disjoints — SHA mal formé (contrôle de format, git jamais
interrogé) ou SHA absent du dépôt (`git rev-parse --verify` en échec) —, sans
rapport avec le défaut de provenance visé ici. Et `controls` ne vérifie que la
cohérence interne du registre (`R ≥ U`), jamais la provenance de ses valeurs ;
pire, il confond structurellement un contrôle réussi et un contrôle jamais
exécuté (`null`). Vérifié sur les cycles enregistrés à ce jour
(`~/sdd-metrics/cycles`, pas de mémoire — ce compte grossit à chaque
lancement) : les deux champs sont déjà au vert sur la quasi-totalité d'entre
eux, ce qui achève de les rendre impropres à mesurer ce motif-là.

Le champ nommé comme manquant, à l'époque, pour ce prérequis : que le
`<sha_final>` persisté à l'Étape 6.8 soit **atteignable depuis la branche du
ticket concerné** — pas seulement qu'il existe dans le dépôt. Un champ nommé
`shaReachableFromBranch` existe désormais dans les fichiers de cycle
(SKILL-46/SKILL-56), mais il répond à une **autre** question : pour chaque
`ref` de finding en disposition `corrigé`, l'écrivain constate son
atteignabilité depuis `main` du dépôt cible, aux côtés de `refVerified`. Il
ne couvre pas `<sha_final>` lui-même, et ne le pourra jamais par ce moyen :
une branche de ticket est coupée depuis le `main` vivant du dépôt, donc tout
SHA déjà fusionné dans `main` avant cette naissance — y compris un
`<sha_final>` emprunté à un ticket voisin — est trivialement atteignable
depuis la branche née ensuite, tout comme depuis `main` lui-même
(specs/skill-56.md § Hors-scope).
**Ce n'est donc pas un instrument qui manque : c'est ce motif-là —
discriminer un `<sha_final>` emprunté au voisin — qui n'est mesurable par
atteignabilité, ni depuis `main`, ni depuis la branche du ticket.** La
doctrine n'a, à ce jour, aucun horizon de retrait mesurable. Le déclencheur
qui suit, écrit avant que cette limite soit connue, s'en trouve **non
exécutable en l'état** — conservé pour mémoire, pas comme procédure à
appliquer.

Une fois ce champ disponible : retirer la doctrine si, sur une population de
cycles à `spawnIndex` élevé, le `<sha_final>` reste atteignable depuis la
branche du ticket concerné aussi souvent en fin de session qu'en début. Ce
constat se fait sur les fichiers de cycle, pas de mémoire.

## Motifs des règles — Étapes 6.6 et 6.8

Sortis de `commands/sdd-run-ticket.md` par SKILL-172 : des passages qui ne
prescrivent rien (ni ⛔, ni conduite, ni STOP) et dont la règle reste énoncée à
l'impératif dans le skill. Une puce par passage, dans l'ordre de l'inventaire de
`specs/skill-172.md` ; chacune s'ouvre sur la règle justifiée, puis donne le passage
verbatim.

### Étape 6.6

- **Colonne Sévérité après « Disposition »** — « et cette position n'est pas une
  préférence de lecture : l'ordre des colonnes du registre épouse celui des clés d'un
  finding du fichier de findings de l'Étape 6.8 pour les champs communs (relecteur →
  disposition → sévérité), le titre restant en tête pour la seule lisibilité du
  registre publié. Une divergence d'ordre entre les deux artefacts que tu lis et
  écris est un décalage silencieux — tu composerais ton objet de finding en suivant
  un gabarit qui n'est plus le sien. » (Jusqu'à SKILL-235, ces champs étaient ceux de
  la chaîne `--finding`.)
- **Gabarit à appariement croisé** — « Un gabarit qui les alignerait (les correctives à
  `bloquant`, les autres à `mineur`) enseignerait, par l'exemple qu'on recopie ligne à
  ligne, exactement le rabattement que ces deux colonnes existent pour séparer. »
- **Ligne `Régime de correction`** — « Sans cette ligne, l'inversion de l'Étape 6.5 ne
  laisserait aucune trace dans les artefacts du cycle — le défaut même qu'elle corrige,
  un dispositif qui tourne sans que ses propres artefacts le disent. »
- **Défaut explicite des lignes `Escalade de spec` et `Constat d'orchestrateur`** —
  « Le défaut explicite est le garde-fou : il oblige à répondre, donc à ne pas
  inventer. »
- **`isShaImpl` indépendant d'`inRange`** — « c'est la disposition mensongère la plus
  facile à produire, et la seule que l'appartenance seule laisse passer. »
- **Ne pas vérifier sur la pointe** — « elle ne porte le bon commit que par
  coïncidence — un `chore(backlog): new <id>` licite, commité après un amend au titre
  d'un finding E2, l'occupe, et le contrôle conclurait « zéro correction » sur un
  travail correct. »
- **Vérifier les `corrigé (<sha>)`** — « Sans ce contrôle, le registre boucle sur des
  dispositions fausses — le contrôle sur `U` ne détecte qu'une ligne **manquante**,
  jamais une ligne **mensongère**. »
- **Un finding de portée conventionnelle se dispose `escaladé — E1`** — « , pas un
  effet de bord — « ce geste est-il vraiment conventionnel ? » est un arbitrage que
  l'utilisateur doit rendre une fois. »

### Étape 6.8

- **Sévérité absente : `"severity": null`, jamais de valeur choisie** (ni `""`, que
  l'écrivain refuse, ni `mineur` par défaut) — « : ce serait la
  coercition que tout ce dispositif refuse, déplacée du relecteur vers l'orchestrateur.
  L'écrivain enregistre `severity: null`, ce qui dit « ce rapport n'en portait pas »,
  et c'est la seule chose vraie que tu saches. »
- **Fichier de findings écrit par l'outil `Write`, jamais en shell** (SKILL-235 ;
  avant lui, guillemets simples autour de `--finding` et apostrophe typographique) —
  un titre de finding cite le code entre backquotes : « sur les titres réellement
  produits par ce dispositif, **près de la moitié en contiennent au moins une**,
  quelques-uns un guillemet double ou un `$`. » Passé en argument, un tel titre
  traversait le shell de l'orchestrateur : amputé en silence, ou commande exécutée.
  Lu dans un fichier JSON écrit par `Write`, il ne traverse plus aucun shell.
- **Valeurs du ticket enregistré, en vague** — « C'est la seule étape qui **persiste**
  ces valeurs sur disque : un `<sha_final>` emprunté au ticket voisin passe tous les
  contrôles (les deux SHA existent dans le même dépôt) et reste faux pour toujours dans
  un fichier que plus personne ne relira. »
- **Un transcript illisible ne fait pas échouer l'écrivain** — « L'absence de mesure
  est une mesure ; l'absence de fichier n'en est pas une. »
- **Ne rédige jamais le fichier à la main** — « : un enregistrement écrit de tête est
  le registre inventé que tout ce dispositif combat. »
- **Ne commite jamais dans `~/sdd-metrics`** — « : 10 à 15 sessions tournent en
  parallèle, et des commits concurrents y rouvriraient, sous forme d'`index.lock`, la
  panne que « un fichier par cycle » ferme. »
- **Ne saute pas cette étape en dosage `none`** — « L'y omettre biaiserait la
  population des mesures vers les seuls tickets relus. »

## Motifs des règles — verrou des commits `start` et `unstart` (Étapes 5.5 et 6)

Posés par SKILL-230 (`specs/skill-230.md`, § Décision et § Portée 3), révisés par
SKILL-235 (`specs/skill-235.md`, D2) : le verrou est désormais pris **par le
script** `tools/flow/backlog-transition.mjs` (verbes `start` et `unstart`), qui
joue aussi le hook (ou `set`) et le commit. Le skill ne porte que le geste : un
lancement du script, et la lecture de sa première ligne.

- **Pourquoi un verrou** — plusieurs conversations (une par voie d'une vague)
  écrivent sur le même `main` : commits `start`/`unstart`, commits de maturation,
  `/send` délégués, `ship`. Seuls les `/send` délégués étaient sérialisés
  (SKILL-203). Le verrou est le même fichier, `<git-common-dir>/flow-send.lock`,
  pris par `backlog-transition.mjs`, qui importe `verrou.mjs` : un seul
  protocole. Il vit dans le répertoire git commun, pas dans l'arbre de travail
  d'un checkout live.
- **Pourquoi ni bail ni jeton** — le script vit pendant toute la tenue : son PID
  la dit, et le jugement d'orphelin de `verrou.mjs` sur le PID suffit. Le bail
  et le jeton restent ceux de `tools/flow/verrou-cli.mjs`, dont le `prendre` sort
  aussitôt le verrou pris — le commit de maturation de `/sdd-run-lot` (Étape 2).
- **Pourquoi en arrière-plan** — le script peut patienter jusqu'à 30 min sur le
  verrou, au-delà du plafond d'un appel Bash au premier plan ; sa notification
  relance l'étape.
- **Pourquoi rien n'est tenu pendant le lancement de l'agent** — le refus
  d'isolation de Claude Code suit le commit `start` de la session elle-même : un
  verrou ne l'empêcherait pas, et il ferait attendre toute la vague pendant les
  pauses de 60 s et les rejeux. Seuls les commits `start` et `unstart` sont
  tenus, le temps du script ; le refus reste couvert par le rejeu borné.
- **Pourquoi le relâcher est inconditionnel** — il est dans le `finally` du
  script, quelle que soit l'issue du hook, de `set` ou du commit, exception
  comprise : un verrou laissé derrière un commit en échec bloquerait la vague.
