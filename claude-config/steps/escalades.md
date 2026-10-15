## Étape 6.6.5 — Escalades E1/E3 (écrites, pas seulement publiées)

⛔ **La troisième source — le constat que TU formes toi-même à l'Étape 6.6, en
croisant la matière du registre avec une clause de la spec — est bornée par
TROIS conditions cumulatives, et une condition qui manque la ferme : elle ne
l'assouplit pas.** (1) **Ancrage** — le constat naît d'un élément que le
registre porte **déjà** (un finding et sa disposition, ou un `corrigé (<sha>)`
que tu viens de vérifier), croisé avec une clause **nommée** de la spec
(fichier, section, citation) ; sans cet ancrage, ce n'est pas un constat mais
une **relecture** : tu n'es pas relecteur, et l'Étape 6.6 n'est pas une seconde
gate. (2) **Défaut d'autorité** — corriger la clause en cause serait
**décider** : elle est hors du § Portée du ticket, ou la corriger reviendrait à
réécrire le contrat en le mettant en œuvre. Ce n'est pas un défaut de
**capacité** : tu peux parfaitement écrire dans cette spec, c'est même ce que
cette étape te fait faire — la frontière est entre **écrire l'escalade**, donc
rendre l'arbitrage possible, et **trancher**, donc le prendre à la place de
l'utilisateur. (3) **Péremption** — sans l'écrire, l'information meurt avec la
session : elle n'a ni finding, ni disposition, ni ticket qui la porte. Un
défaut que l'implémenteur **pouvait** corriger, lui, est un finding que la gate
a manqué : ce n'est pas une escalade, et fabriquer une escalade pour le loger
est l'inverse exact de ce dispositif.

- **Où** : la spec du ticket (`<ABSOLUTE_SPEC_PATH>`), résolue dans
  `<WORKTREE_IMPL>` — jamais dans un checkout live. **En append dans le
  corps**, sous un titre `## Escalades (D10)` (une seule section pour tout
  le fichier ; si elle existe déjà d'un cycle précédent, ajoute une entrée
  dedans plutôt que d'en recréer une seconde), jamais dans le frontmatter :
  le frontmatter reste muté exclusivement par l'outil (Règles strictes du
  skill). **Chaque escalade est un titre de niveau 3 (`###`) sous ce
  conteneur** — jamais `##` (déjà pris par le conteneur), jamais `####` :
  `backlog escalations` (BLG-08) exige cette profondeur exacte.
- **Une escalade peut porter sur la spec elle-même, et c'est le cas
  nominal, pas une exception** : E1 signifie « il faut changer le *quoi* »,
  donc son objet le plus fréquent est un défaut **de la spec** — n'édulcore
  pas en « la spec devrait peut-être être revue », nomme le défaut constaté
  et cite ce qui le prouve. L'interdit qui borne E1 (« tu ne touches pas à
  la spec ») porte sur l'**implémenteur** ; toi, l'orchestrateur, es
  précisément celui à qui cette entrée revient — que tu l'écrives de ta main
  ou que tu la fasses écrire (§ « Comment » ci-dessous).
- **Comment** : un commit séparé, scopé à la seule spec —
  `docs(<TICKET-ID>): escalade E1` (ou `E3`, ou `E1/E3`) — jamais fondu dans le commit du ticket qui a traversé la gate : ce qui n'est pas du code relu
  doit rester visible comme tel. Ce commit précède le rebase du `/send` qui
  suit ; son SHA sera réécrit, sans conséquence — la trace est le contenu.
  **Qui l'écrit dépend du mode** (Étape 1.2) : les deux régimes ci-dessous
  s'excluent, et celui de `same-repo` ne se « tente » jamais par l'autre
  d'abord.
- **Régime `cross-repo` — tu écris et tu commites toi-même.**
  `<WORKTREE_IMPL>` est alors un AUTRE dépôt, hors de l'arborescence de ta
  session : rien ne s'oppose à ton écriture.

  ```bash
  git -C "<WORKTREE_IMPL>" add "<ABSOLUTE_SPEC_PATH>"
  git -C "<WORKTREE_IMPL>" commit -q --only -m "docs(<TICKET-ID>): escalade E1" -- "<ABSOLUTE_SPEC_PATH>"
  ```

  Comme pour toute commande de cette plage d'étapes (Étape 1.2), le repo est
  nommé **dans la commande elle-même** (`-C "<WORKTREE_IMPL>"`), jamais par
  un `cd` antérieur : une commande `git` nue commiterait dans le repo de ta
  session, pas dans le worktree relu.
- **Régime `same-repo` — tu délègues l'écriture, SANS CONDITION.**
  `<WORKTREE_IMPL>` vaut ici `<racine>/.claude/worktrees/agent-*` : un chemin
  **sous le checkout de base** et **hors** du worktree de ta session — la
  géométrie même que le harnais REFUSE à l'écriture. Tu ne peux donc pas
  écrire cette escalade toi-même ; tu la fais écrire par un sous-agent qui se
  ré-ancre (`sdd-escalade`). ⛔ **Ne tente pas l'écriture pour voir** : rejouer
  par un autre acteur un effet qui vient d'être refusé est exactement le geste
  que les modes d'emploi interdisent, et « le garde va-t-il mordre ? » n'est
  pas un prédicat calculable sans écrire. Une session qui aurait pu écrire paie
  donc un spawn pour rien — c'est le prix du déterminisme, et il ne tombe que
  sur les cycles qui escaladent.
  1. **Calcule `<CHEMIN_ESCALADE>`** : un fichier **hors de tout dépôt** (un
     répertoire temporaire, ex.
     `<tmpdir>/sdd-escalade-<TICKET-ID>-<suffixe>.md`), dont le **suffixe est
     NEUF à chaque exécution** (horodatage, PID ou valeur aléatoire) — même
     raison qu'au `<CHEMIN_RAPPORT>` de l'Étape 6.3 : une reprise du même
     ticket après un arrêt ne doit jamais retomber sur le chemin d'une
     tentative antérieure, où un texte périmé pourrait traîner. Le sous-agent
     n'a aucun moyen de distinguer un fichier frais d'un fichier mort.
  2. **Écris dedans, avec l'outil `Write`, la ou les entrées que tu viens de
     composer**, EN ENTIER, telles qu'elles doivent apparaître dans la spec —
     titre `###` de chacune compris. Elles passent par ce FICHIER et jamais en
     prose dans le prompt : un texte passé en prose se fait reformuler, un
     `cat` ne paraphrase pas. Le sous-agent recopie **verbatim** et ne complète
     rien : ce que tu n'écris pas là n'existera nulle part.
     - **Pourquoi `Write` précisément**, et pas le shell — même raison qu'au
       `<CHEMIN_RAPPORT>` du relecteur (`prompts/reviewer.md`, § Dépôt du
       rapport) : une entrée d'escalade **cite du code** (backquotes, `$`,
       accolades), qu'un shell substituerait avant écriture. Le sous-agent
       recopierait alors un texte amputé sans aucun moyen de s'en apercevoir —
       recopier sans juger EST son contrat. Si tu passes quand même par le
       shell, heredoc **quoté** (`<<'EOF'`) : rien n'y est interprété.
       ⛔ **Jamais `<<EOF` non quoté ni `echo "…"`** : `$` et backquotes y sont
       substitués, et l'escalade arrive amputée — silencieusement.
     - **Plusieurs escalades d'un même cycle vont dans CE MÊME fichier**, à la
       suite, chacune avec son titre `###` — la gate peut disposer un finding
       en `escaladé — E1` et un autre en `escaladé — E3`, et les suffixes de
       titre (`E1-a`, `E1.b`, `E1 (finding 2)`, cf. la puce sur la contrainte
       de forme du titre) existent pour les distinguer. ⛔ **Un seul fichier,
       un seul spawn, un seul commit**, dont `<TAG_ESCALADE>` vaut alors
       `E1/E3` : deux spawns produiraient deux commits là où le bullet
       « Comment » n'en prescrit qu'un.
  3. **Spawne** avec l'outil `Agent` : `subagent_type: "sdd-escalade"` —
     l'agent-def **généré** par `tools/agent-defs/generate.mjs`, seul à porter
     `EnterWorktree` dans sa liste `tools:` (un allowlist d'agent-def est
     TERMINAL : `ToolSearch` ne le contourne pas) —, `run_in_background: false`,
     `description: "SDD <TICKET-ID> (escalade)"`, `prompt` = le bloc
     `<!-- APPEL:escalade -->`, resté dans le skill. **Sans paramètre
     `model`** : son réglage est épinglé par son agent-def, comme le relecteur
     de l'Étape 6.3.
     ⛔ Et **SANS paramètre `isolation`** : un worktree isolé le ferait écrire
     dans un arbre vierge, où la spec du ticket n'existe pas.
  4. **Attends son rapport** avant de continuer : il rend le SHA du commit
     qu'il a produit.

  ⚠️ Ce troisième lancement n'entre pas dans la mesure de l'Étape 6.8, qui ne
  retient que les `subagent_type` préfixés `sdd-impl-` — ce que `sdd-escalade`
  n'est pas. Sa `description` n'a donc rien à marquer, contrairement au
  `(correction)` de l'Étape 6.5.
- **Vérification, dans les DEUX régimes** — c'est TOI qui constates que
  l'escalade est écrite, jamais le rapport d'un sous-agent (même doctrine qu'à
  l'Étape 6.4) :

  ```bash
  git -C "<WORKTREE_IMPL>" log -1 --format=%H%n%s -- "<ABSOLUTE_SPEC_PATH>"
  ```

  ⛔ **Échec → STOP, en PUBLIANT le texte.** Si le spawn échoue, si le
  sous-agent ne peut pas se ré-ancrer, ou si cette commande ne rend pas le
  commit d'escalade : n'enchaîne pas sur l'Étape 6.7, et **publie l'entrée
  d'escalade EN ENTIER dans la conversation** — toutes les entrées, s'il y en a
  plusieurs —, en disant qu'elle n'a pas pu être écrite. **En `same-repo`
  seulement**, dis aussi où se trouve `<CHEMIN_ESCALADE>` : ce fichier n'existe
  que dans ce régime (point 1 ci-dessus). ⛔ **En `cross-repo`, ne cite aucun
  chemin** et n'en invente surtout pas un : tu n'as composé aucun fichier hors
  dépôt, et le texte que tu publies EST la seule copie. Une escalade ni écrite
  ni affichée est exactement la **péremption** que cette étape existe pour
  empêcher : un repli qui perd le texte serait pire que pas de repli du tout.
- **Contenu requis, pas de gabarit littéral** à recopier au mot près (une
  formule verrouillée empêche sa propre correction si sa logique se révèle
  fausse) — **les éléments dépendent de LA SOURCE** qui a déclenché cette
  étape (§ « Étape 6.6.5 » **du skill** — pas le titre identique qui ouvre CE
  fichier : son ⛔ local, juste au-dessus, n'énumère QUE la troisième source ;
  l'énumération complète des trois vit au niveau du skill) ; dans les trois
  cas, tu n'arbitres pas, tu rends l'arbitrage possible :
  - **Source « registre »** (une disposition `escaladé — E1`/`E3`) — cinq
    éléments : le **numéro du finding** dans le registre de l'Étape 6.6 et
    son type (E1 ou E3) ; **ce que la gate a trouvé**, avec ce qui le rend
    vrai (fichier, ligne, citation) ; **pourquoi l'implémenteur ne pouvait pas le corriger** ;
    **les issues possibles, non tranchées** ; et, quand la cause de l'escalade
    est une **clause fausse de la spec** (par opposition à une contestation de
    décision produit), le **diagnostic de méthode** que `rules/maturation.md`
    exige pour refermer une E1 — quel contrôle de la maturation aurait dû
    l'attraper : **un numéro (1 à 7)** ou **`aucun`**. ⛔ Tu écris la RÉPONSE,
    jamais le ticket : quand elle est `aucun`, `rules/maturation.md` fait de
    l'ouverture d'un `SKILL-NN` sur la méthode une condition de la **fermeture**
    de l'escalade (`backlog escalations close`), qui n'a pas lieu à cette étape
    et ne t'appartient pas — écris que cette fermeture l'exigera, et **n'invente
    aucun id** : un `SKILL-NN` littéral se lirait comme une référence réelle.
    L'ouverture, en cross-repo, viserait de toute façon le backlog d'un AUTRE
    dépôt (`~/.claude`, § « Où ouvrir le ticket » du `CLAUDE.md` global) — que
    cette étape ne t'autorise pas à muter.
  - **Source « première passe »** (la déclaration du rapport initial,
    hors registre) — trois éléments, PAS les cinq ci-dessus : cette source
    n'a ni numéro de finding (l'Étape 6.6 l'exclut explicitement de `U`) ni
    « ce que la gate a trouvé » (la gate n'a pas encore eu lieu au moment de
    la déclaration) — ne les invente pas. À la place : **la contradiction
    elle-même**, citant les deux clauses qui s'excluent (fichier, ligne) ;
    **le choix tranché par l'implémenteur**, et pourquoi il est le plus
    conservatif ; **les issues possibles, non tranchées**.
  - **Source « constat d'orchestrateur »** (le constat que tu as formé
    toi-même à l'Étape 6.6, sous les trois conditions du paragraphe ⛔
    ci-dessus) — sur le modèle de la source « registre », dont le **premier**
    et le **troisième** diffèrent, cinq éléments : l'**ancrage**, dit
    d'emblée — de quel élément du registre le constat est sorti, et le fait
    que ce n'est **pas** une disposition `escaladé` ; **ce que le constat a
    trouvé**, avec ce qui le rend vrai (fichier, section, citation, mesure
    rejouable) ; **pourquoi ni l'implémenteur ni toi n'aviez autorité pour le
    corriger** ; **les issues possibles, non tranchées** ; et, quand la cause
    est une **clause fausse de la spec**, le **diagnostic de méthode**, un
    numéro (1 à 7) ou `aucun`, avec le même interdit que la source
    « registre » : tu écris la réponse, jamais le ticket, et tu n'inventes
    aucun id.
- **Une seule contrainte de forme, sur le titre du `###`** — ce désaveu de
  gabarit porte sur les **trois** listes de contenu ci-dessus, pas de gabarit
  littéral non plus pour ce point, mais un préfixe verrouillé : le titre du
  `###` commence par son tag — `E1`, `E3` ou `E1/E3`, éventuellement suffixé
  (`E1-a`, `E1.b`, `E1 (finding 2)`) — suivi du reste du titre. Une escalade
  de source « première passe » est **toujours** taguée `E1` (elle conteste
  toujours le *quoi*, jamais un test) ; son suffixe nomme alors la
  déclaration plutôt qu'un finding absent, par exemple `E1 (déclaration
  première passe)`. Une escalade de source « constat d'orchestrateur » est
  elle aussi **toujours** taguée `E1` — un constat conteste le *quoi*, il n'a
  aucun test à faire rougir — et sa forme de suffixe déjà en usage dans le
  corpus est `E1 (constat d'Étape 6.6)`.
  Un lecteur mécanique (`backlog escalations`, BLG-08)
  reconnaît une escalade à ce préfixe ; ce que ce dépôt produit doit le
  garantir, pas le laisser à son inférence.

  ```
  ### E1 (finding 2) — la position du tag dans le titre
  ```

---

## Substitutions déjà résolues à l'entrée de ce fichier

Trois valeurs utilisées ci-dessus sans y être résolues : elles le sont plus tôt
dans le cycle et arrivent ici telles quelles, jamais redéduites. Déclarées ici
pour que ce fichier se lise seul.

**Substitutions** : `<TICKET-ID>` — l'argument du cycle ; `<WORKTREE_IMPL>` — la
racine du worktree où l'implémenteur a travaillé, lue à l'Étape 6.1 et reprise
**verbatim** du JSON ; `<ABSOLUTE_SPEC_PATH>` — le chemin de la spec du ticket,
résolu **dans ce worktree-là** et jamais dans le checkout de la session.

⚠️ **Trois autres placeholders du corps ci-dessus ne sont PAS des valeurs
d'entrée** ; ce paragraphe de substitutions les nomme pour que le lecteur de ce
fichier les identifie, et ne leur donne aucun contrat. `<CHEMIN_RAPPORT>` n'est
ni résolu ni utilisé par cette étape : il n'est cité qu'en **précédent** (le
chemin de dépôt du rapport d'un relecteur, que l'Étape 6.3 attribue indexé par
relecteur), jamais comme une valeur qui arriverait ici. `<CHEMIN_ESCALADE>` et
`<TAG_ESCALADE>`, eux, ne viennent d'aucun amont : cette étape-ci les PRODUIT,
et le prompt d'appel qui les consomme porte déjà leur contrat dans sa liste
FERMÉE — le redire ici en ferait deux contrats concurrents du même objet.
