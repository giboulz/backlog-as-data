---
id: SKILL-66
title: Desuivre un fichier dans un checkout live : le --only a une semantique fausse, exception documentee
type: ticket
status: shipped
priority: should
kind: bug
exec:
  model: sonnet
  effort: medium
  review: light
  matured: 2026-08-25
---

# SKILL-66

## Problème

**`git commit --only <chemin>` annule la suppression qu'il est censé porter.** Le
drapeau n'enregistre pas l'**index** : il enregistre le **contenu du working tree** des
chemins nommés. Un `git rm --cached <chemin>` — dont tout l'effet est dans l'index —
est donc défait par le commit suivant.

Mesuré au banc d'essai le 2026-08-21, sur un dépôt jetable reproduisant l'état live
(`settings.json` suivi **et** modifié, `.gitignore` le portant déjà) —
[`specs/skill-39.md`](skill-39.md) § Escalade E1 :

| Séquence | `git ls-files -- settings.json` | Blob commité |
|---|---|---|
| `git rm --cached` puis `git commit --only settings.json` | `settings.json` — **toujours suivi** | contenu live, `autoMode` compris |
| `git rm --cached` puis `git commit` (sans pathspec) | **vide** — dé-suivi | `1 file changed, 1 deletion(-)` |

Trois conséquences de la première forme, telles que la gate de SKILL-39 les a
formulées : le commit **modifie** le fichier au lieu de le retirer de l'arbre ; le push
qui suit envoie sur `origin` le contenu qu'on voulait précisément tenir hors du dépôt ;
et le contrôle final passe **faussement** — après ce commit `git status --porcelain`
rend vide, l'état annoncé comme « le résultat du ticket », alors que le fichier est
toujours suivi.

⚠️ **L'instance de SKILL-39 est réglée** : `git ls-files -- settings.json` rend vide
aujourd'hui, le fichier est dé-suivi. Ce ticket n'existe pas pour la réparer — il existe
parce que **le geste n'a toujours pas de forme prescrite**, et que le prochain dé-suivi
dans un checkout live retombera dans le même trou.

⚠️ Le problème n'est pas `--only`. Le drapeau est le garde-fou que le régime du checkout
live impose partout, pour une raison mesurée : 10 à 15 sessions partagent le checkout
`main`, et un commit nu embarque ce qu'une session voisine a stagé (vécu le 17/07/2026,
consigné dans `commands/sdd-run-ticket.md` § Étape 5.5 et `commands/send.md` § 4.5). Le
problème est que sa sémantique est **fausse pour un seul geste** : celui dont l'intention
est une suppression d'index.

## Décision

**Une exception documentée pour le dé-suivi, pas un changement de doctrine.**

### D1 — `--only` reste la règle générale, sans réserve

⛔ Aucun assouplissement du `--only` ailleurs. Toutes les écritures de backlog, tous les
hooks, tous les commits scopés du régime live le gardent tel quel. Ce ticket **n'ouvre
pas** de licence « on peut commiter nu si on est prudent » : ce serait échanger un défaut
rare (le dé-suivi, quelques fois par an) contre un défaut fréquent (l'embarquement du
travail d'une session voisine, mesuré une fois déjà).

### D2 — le seul geste exempté, et pourquoi lui

Le dé-suivi d'un fichier — `git rm --cached <chemin>` — est **le seul cas** où working
tree et index divergent **par construction** : c'est précisément l'écart que le geste
crée. `--only`, qui rejoue le working tree, ne peut donc que l'effacer. Aucun autre geste
du régime live n'a cette propriété.

### D3 — ce qui remplace le drapeau : un constat, plus fort qu'un drapeau

⚠️ **Amendé par SKILL-74 (arbitrage du 2026-08-25, escalade E1 finding 4 ci-dessous)** :
la séquence à trois lignes qui suivait mutait l'index **avant** de rien
contrôler. Elle gagne une pré-assertion, en tête, et devient la séquence à
quatre lignes ci-dessous :

```
git diff --cached --name-status        # 0. DOIT rendre VIDE — sinon un voisin travaille : on s'arrête, rien n'a encore bougé
git rm --cached <chemin>
git diff --cached --name-status        # DOIT rendre EXACTEMENT : D<TAB><chemin> (une tabulation, PAS les deux espaces de `git status --short`)
git commit -m "…"                      # commit d'index, sans pathspec
```

**Pourquoi cet ordre.** Sans la ligne 0, seule la dernière assertion — jouée
**après** la seule écriture du geste — détecterait un voisin ; l'opérateur qui
s'arrête alors sur son échec a déjà sa propre suppression stagée dans l'index
partagé, sans aucun geste de réparation permis (`reset`, `checkout` et `stash`
restent interdits sans exception). La ligne 0, jouée **avant** toute écriture,
détecte le même voisin dans l'état où rien n'a encore bougé : l'opérateur qui
s'arrête sur elle n'a rien à défaire. Les deux assertions sont **obligatoires
et bloquantes** : si l'index n'est pas vide à la ligne 0, ou si la sortie de
l'assertion finale n'est pas exactement une ligne `D<TAB><chemin>`, on
s'arrête — soit la suppression n'est pas stagée, soit une session voisine a
stagé autre chose.

⚠️ **C'est un garde-fou plus fort que `--only`, pas un plus faible.** `--only` limite ce
qui part, sans jamais dire ce qui part ; l'assertion, elle, **prouve les deux** : que la
suppression est bien là, et qu'il n'y a rien d'autre dans l'index. Un commit nu précédé de
ce constat est plus sûr qu'un `--only` posé de confiance.

⚠️ **Deux fenêtres résiduelles distinctes restent, assumées et écrites, pas
fermées** — aucune assertion ne peut les fermer sans assouplir l'interdit du
régime live, écarté sans réserve par l'arbitrage :

1. **Entre la ligne 0 et le `rm --cached` (ligne 1).** Un voisin peut encore
   stager dans cette fenêtre — elle passe de plusieurs secondes (l'ancienne
   séquence à trois lignes) à quelques millisecondes, mais elle n'est pas
   nulle. Si elle se réalise, c'est l'assertion finale qui l'attrape et
   l'opérateur s'arrête — mais SANS geste de réparation, cet arrêt reproduit
   EXACTEMENT le symptôme d'origine (§ Problème) : la suppression reste
   stagée dans l'index partagé, indéfiniment, tant que personne ne la
   commite. **Ce ticket ne ferme pas ce cas — il en réduit seulement la
   fréquence.** L'issue de secours nommément envisagée (`git reset --
   <chemin>` pour défaire le `rm --cached` d'une assertion en échec) a été
   **examinée et écartée** à l'arbitrage du 2026-08-25 : elle rouvrirait une
   exception dans l'interdit posé par le régime live, et un interdit avec
   une exception se négocie ensuite.
2. **Entre l'assertion finale (ligne 2) et le commit (ligne 3).** Une session
   voisine peut encore stager entre le constat qui prouve « rien d'autre que
   la suppression » et le commit sans pathspec qui suit — aucune assertion ne
   rejoue après elle-même. Ce cas-ci reste **visible** avant tout dégât
   irréversible : le commit montrerait le fichier de trop, avant tout push,
   et se corrige par les moyens ordinaires d'un commit pas encore poussé
   (ex. l'amender pour en retirer ce fichier).

### D4 — où la prescription vit

Dans le texte qui porte déjà le régime du checkout live —
`commands/sdd-run-ticket.md` § Règles strictes, « Ne jamais écrire dans un checkout
live ». C'est là qu'un opérateur va lire ce qu'il a le droit de faire, et c'est là que
l'exception doit être visible, pas dans une spec qu'il faudrait connaître.

## Portée

| Fichier | Geste |
|---|---|
| `commands/sdd-run-ticket.md` (§ Règles strictes, régime du checkout live) | l'exception D2/D3 — le dé-suivi, sa séquence, son assertion bloquante |
| `__tests__/…` | le test de forme qui verrouille la présence de la prescription |

⚠️ Ce dépôt verrouille ses skills par des **tests de forme** sur le texte des
`commands/*.md` : sans test, la prescription est aussi fragile que ce qu'elle remplace.

✅ **Tranché à la maturation (2026-08-25) : `commands/send.md` ne porte rien.** Ses seuls
commits sur le checkout `main` sont les deux hooks de backlog — `chore(backlog): merge`
(§ Étape 4.5) et `chore(backlog): ship` (§ Étape 4.6) — déjà scopés `--only` sur des
chemins de backlog. Aucun n'est un dé-suivi, et `/send` n'en fait jamais : l'exception
n'y a donc **pas d'objet**, et l'y écrire diffuserait l'idée d'un « commit nu parfois
permis » dans un texte où chaque commit est un hook — précisément ce que D1 refuse.
`send.md` est **hors-scope** ; le diff ne doit pas le toucher.

## Hors-scope

- **Réparer `settings.json`** : déjà dé-suivi, `git ls-files` le confirme. Il n'y a rien
  à réparer, seulement une doctrine à écrire.
- **Assouplir `--only` ailleurs** — D1, explicitement.
- **Toucher `commands/send.md`** — tranché à la maturation (§ Portée) : ses deux commits
  live sont des hooks de backlog, jamais un dé-suivi. Un fichier `send.md` dans le diff
  est un défaut de portée.
- **Un garde-fou exécutable** (un script qui refuserait un commit nu hors dé-suivi) : la
  prescription est textuelle, comme le reste du régime live. Un verrou mécanique sur les
  gestes git de l'orchestrateur est un autre ticket, s'il se justifie un jour.
- **Généraliser l'assertion `git diff --cached --name-status` à tous les commits** du
  régime live : séduisant, mais c'est une charge sur chaque hook pour un bénéfice non
  mesuré. À rouvrir seulement si un incident le motive.

## Tests

1. Test de forme : `commands/sdd-run-ticket.md` § Règles strictes contient la séquence de
   D3 — `git rm --cached`, l'assertion `git diff --cached --name-status`, le commit sans
   pathspec. **Rouge avant** l'édition.
2. Test de forme : la prescription énonce que l'assertion est **bloquante** (on s'arrête
   si la sortie n'est pas exactement `D  <chemin>`).
3. Test de forme : la règle générale `--only` est **toujours** présente et non affaiblie
   — une mutation-témoin qui retirerait « `--only` » du § Règles strictes doit rougir.
4. Test de forme : l'exception est bornée au dé-suivi — le texte le dit, et ne parle pas
   de « commit nu » comme d'une option générale.

## Vérification

1. Les tests 1 et 2 sont **rouges avant** l'édition du skill ; le test 3 est **vert
   avant et après** (il verrouille ce qui ne doit pas bouger).
2. La séquence de D3 est **rejouée au banc d'essai** sur un dépôt jetable, en lecture
   seule vis-à-vis de tout dépôt réel : `git ls-files` doit rendre vide après, et le
   commit porter `1 file changed, 1 deletion(-)`. La mesure est rendue dans le commit,
   pas supposée d'après `specs/skill-39.md`.
3. ⚠️ **Aucun fichier de `~/.claude` n'est dé-suivi par ce ticket** — il écrit une
   prescription, il ne l'exécute pas. `git -C ~/.claude ls-files` inchangé avant/après.
4. Le diff ne contient **aucun** fichier hors du § Portée.
5. La suite entière est verte.

## Escalades (D10)

### E1 (finding 4) — la séquence D3 mute l'index partagé AVANT de le contrôler, et l'échec n'a pas d'issue légale
→ Traitée par SKILL-74 (2026-08-25).

**Ce que la gate a trouvé.** La séquence prescrite par D3 est une boîte fermée à trois
lignes, dans cet ordre : `git rm --cached <chemin>`, puis l'assertion
`git diff --cached --name-status`, puis le commit sans pathspec. Or la première ligne
**écrit dans l'index du checkout live** avant que quoi que ce soit ait été contrôlé.
Quand l'assertion échoue pour la raison même qu'elle annonce — « une session voisine a
stagé autre chose » — l'opérateur s'arrête avec sa propre suppression stagée dans
`$HOME/.claude`, et **aucun geste de réparation ne lui est permis** : `reset`,
`checkout` et `stash` sont interdits par le § Règles strictes du skill
(`commands/sdd-run-ticket.md`, bullet « Ne jamais écrire dans un checkout live »).

Scénario mesuré par la gate : la session B est entre son `git add -- $PATHS` et son
`commit --only` de l'Étape 5.5 ; la session A lance D3, l'assertion rend deux lignes
(`D<TAB>settings.json` + `M<TAB>backlog.json`), A s'arrête comme prescrit. Le
`D settings.json` reste stagé : le `git status` de l'utilisateur montre une suppression
qu'il n'a pas demandée, l'assertion échouera de la même façon pour la prochaine session
qui tentera un dé-suivi, et un `merge --ff-only` de `/send` touchant ce fichier sera
refusé.

**Pourquoi l'implémenteur ne pouvait pas le corriger.** Le correctif proposé par la gate
— contrôler que `git diff --cached --name-status` est **vide** *avant* le `rm --cached`,
ce qui détecte le voisin sans rien avoir touché — ajoute une **quatrième étape** à une
séquence que D3 énonce littéralement comme « la séquence prescrite », dans cet ordre.
C'est le *quoi* de la décision, pas son *comment*. Et la seconde moitié du problème — quel
geste de récupération est licite quand l'assertion échoue après le `rm` — touche à D1 et
aux interdits `reset`/`checkout`/`stash` du régime live, deux textes que ce ticket
s'interdit explicitement d'assouplir. L'implémenteur a donc laissé la séquence et la spec
intactes.

**Issues possibles, non tranchées** (l'arbitrage revient à l'utilisateur) :

1. **Pré-assertion** — ajouter en tête de D3 un `git diff --cached --name-status` qui doit
   rendre **vide**, et ne faire le `rm --cached` qu'ensuite. La séquence passe à quatre
   lignes ; le voisin est détecté avant toute écriture. Ne dit toujours rien du cas où le
   voisin stage *entre* la pré-assertion et le `rm` (fenêtre étroite, non nulle).
2. **Issue de secours nommément autorisée** — garder les trois lignes et ajouter au régime
   live une exception bornée : `git reset -- <chemin>` (le seul chemin nommé, jamais
   `reset` nu) est permis pour défaire un `rm --cached` dont l'assertion a échoué. C'est un
   assouplissement des interdits que D1 refuse par ailleurs — donc à trancher, pas à
   présumer.
3. **Les deux** — pré-assertion *et* issue de secours ; ceinture et bretelles, au prix de
   deux textes à maintenir.
4. **Statu quo assumé** — considérer la fenêtre comme acceptable (un dé-suivi arrive
   quelques fois par an, la collision demande un voisin exactement au mauvais moment) et
   écrire ce choix, plutôt que de le laisser implicite.
