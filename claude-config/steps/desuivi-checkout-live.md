## Dé-suivi d'un fichier dans un checkout live

Ce fichier se lit seul : l'orchestrateur y arrive juste avant un `git rm --cached`
dans un checkout live (le `main` du repo cible, quand c'est la configuration
active de l'utilisateur). La règle « Ne jamais écrire dans un checkout live »
reste en vigueur : l'exception ci-dessous n'en lève que le `--only`, pour ce seul
geste.

**Substitutions** : `<chemin>` — le fichier à dé-suivre, relatif à la racine du
checkout ; `$MAIN` n'est pas un placeholder du skill mais la variable shell de la
séquence, la racine du checkout live où elle se joue.

- **Exception au `--only` — le seul geste exempté est le dé-suivi d'un fichier.**
  `git commit --only <chemin>` rejoue le WORKING TREE des chemins nommés, pas
  l'INDEX : après un `git rm --cached <chemin>` — dont tout l'effet est dans
  l'index — `--only` efface cet effet et ressuivrait le fichier
  (specs/skill-66.md, § Problème). Le dé-suivi est le SEUL geste du régime live
  où working tree et index divergent par construction ; `--only` ne peut donc
  que l'effacer. La règle générale (`--only` du commit de backlog,
  Étape 5.5) reste entière, sans réserve — ceci n'ouvre PAS de licence « commit
  nu si prudent ». Le geste reste dans CE checkout live, jamais dans un
  worktree : mesuré (specs/skill-70.md, § Cause racine), un `merge --ff-only`
  de `/send` sur un live PROPRE **supprime le fichier du disque** — c'est ici,
  et seulement ici, que `rm --cached` retire l'entrée d'index sans que rien ne
  retire le fichier. Séquence prescrite, dans le checkout live, par **toi**
  uniquement :
  ```
  git -C "$MAIN" diff --cached --name-status        # 0. DOIT rendre VIDE — sinon un voisin travaille : arrête-toi, rien n'a encore bougé
  git -C "$MAIN" rm --cached <chemin>                # 1. la seule mutation d'index du geste
  git -C "$MAIN" diff --cached --name-status        # 2. DOIT rendre EXACTEMENT une ligne : D<TAB><chemin>
  git -C "$MAIN" commit -q -m "…"                    # 3. commit d'index, SANS pathspec, SANS --only
  ```
  Pourquoi la ligne 0 précède le `rm --cached` (specs/skill-66.md, § D3) :
  sans elle, seule la ligne 2 — jouée APRÈS la seule écriture du geste —
  détecterait un voisin, et l'opérateur qui s'arrête alors sur son échec a
  déjà sa propre suppression stagée dans l'index PARTAGÉ, sans aucun geste de
  réparation permis (interdits sans exception par la règle « Ne jamais écrire
  dans un checkout live »). La ligne 0, jouée avant toute écriture, détecte le
  même voisin dans l'état où rien n'a encore bougé : l'opérateur qui s'arrête sur
  elle n'a rien à défaire. La
  ligne 0 est **bloquante** : si l'index n'est pas vide, une session voisine
  travaille — **arrête-toi**, rien n'a encore bougé. La ligne 2 est **bloquante** : si
  la sortie n'est pas exactement une ligne `D` suivie d'une tabulation puis
  `<chemin>` (le format de `--name-status` — ne pas confondre avec les deux
  espaces de `git status --short`), **arrête-toi** —
  soit la suppression n'est pas stagée, soit une session voisine a stagé
  autre chose dans l'index, qu'un commit nu embarquerait. Cette assertion est
  un garde-fou PLUS fort que `--only`, pas plus faible : `--only` limite ce
  qui part sans jamais dire ce qui part ; l'assertion prouve les deux — que
  la suppression est bien là, et qu'il n'y a rien d'autre dans l'index.

  ⚠️ **Deux fenêtres résiduelles distinctes, assumées et écrites, pas
  fermées** (specs/skill-66.md, § D3) — aucune assertion ne peut les fermer
  sans assouplir l'interdit de la règle « Ne jamais écrire dans un checkout
  live », écarté sans réserve par l'arbitrage du 2026-08-25 :
  1. **Entre la ligne 0 et la ligne 1.** Un voisin peut encore staguer dans
     cette fenêtre — elle passe de plusieurs secondes (l'ancienne séquence à
     trois lignes) à quelques millisecondes, mais elle n'est pas nulle. Si
     elle se réalise, c'est la ligne 2 qui l'attrape et l'opérateur
     **arrête-toi** — mais SANS geste de réparation, cet arrêt reproduit
     EXACTEMENT le symptôme d'origine (specs/skill-66.md, § Problème) : la
     suppression reste stagée dans l'index PARTAGÉ, indéfiniment, tant que
     personne ne la commite. **Ce ticket ne ferme pas ce cas — il en réduit
     seulement la fréquence.** L'issue de secours nommément envisagée
     (`git reset -- <chemin>` pour défaire le `rm --cached` d'une assertion
     en échec) a été **examinée et écartée** à l'arbitrage : elle rouvrirait
     une exception dans l'interdit posé par la règle « Ne jamais écrire dans
     un checkout live », et un interdit avec une exception se négocie ensuite.
  2. **Entre la ligne 2 et la ligne 3.** Une session voisine peut encore
     staguer entre le constat qui prouve « rien d'autre que la suppression »
     et le commit sans pathspec qui suit — aucune assertion ne rejoue après
     elle-même. Ce cas-ci reste **visible** avant tout dégât irréversible : le
     commit montrerait le fichier de trop, avant tout push, et se corrige par les
     moyens ordinaires d'un commit pas encore poussé (ex. l'amender pour en
     retirer ce fichier).
