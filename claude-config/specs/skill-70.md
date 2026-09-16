---
id: SKILL-70
title: Desuivi en checkout live : pre-assertion d index et issue de secours bornee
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

# SKILL-70

## Symptôme

La séquence de dé-suivi prescrite par [SKILL-66](skill-66.md) (D3, écrite dans
`commands/sdd-run-ticket.md` § Règles strictes) **mute l'index du checkout live avant
de l'avoir contrôlé**, et son échec n'a aucune issue légale.

```
git -C "$MAIN" rm --cached <chemin>          # ← écrit dans l'index PARTAGÉ
git -C "$MAIN" diff --cached --name-status   # ← constate seulement APRÈS
git -C "$MAIN" commit -m "…"
```

Quand l'assertion échoue **pour la raison même qu'elle annonce** — « une session
voisine a stagé autre chose » — l'opérateur s'arrête avec sa propre suppression stagée
dans `$HOME/.claude`, et le régime live lui interdit `reset`, `checkout` et `stash`
(même section). Il ne peut donc **rien** faire.

Conséquences, dans le checkout que l'utilisateur a sous les yeux pendant qu'il s'en
sert : son `git status` montre une suppression qu'il n'a pas demandée ; l'assertion
échouera de la même façon pour la prochaine session qui tentera un dé-suivi ; et un
`merge --ff-only` de `/send` touchant ce fichier sera refusé.

Origine : escalade **E1 (finding 4)** de la gate de revue de SKILL-66
([`specs/skill-66.md`](skill-66.md) § Escalades (D10)). L'implémenteur ne pouvait pas
la corriger — elle change la séquence que D3 énonce comme fermée, et touche aux
interdits que D1 refuse d'assouplir. C'est le *quoi*, pas le *comment*.

## Cause racine

Deux défauts distincts, qui se cumulent — les traiter séparément :

1. **L'ordre.** Le seul instrument de détection du voisin (`git diff --cached
   --name-status`) n'est joué qu'**après** la seule écriture du geste. L'information
   arrive trop tard pour servir à ne rien casser.
2. **L'absence d'inverse.** `git rm --cached <chemin>` n'a, dans le régime live, aucun
   geste de retour autorisé — l'interdit `reset`/`checkout`/`stash` est écrit sans
   exception, et il a été écrit pour les formes destructrices, jamais examiné pour la
   forme à pathspec.

⚠️ **Ce qui n'est PAS la cause racine : le fait de travailler dans le checkout live.**
La réponse réflexe — « sortir le dé-suivi vers un worktree, comme tout le reste » — est
**fausse, et destructrice**. Mesurée au banc d'essai le 2026-08-25 (dépôt jetable) :

| Le fichier live est… | `git merge <branche> --ff-only` dans le checkout live |
|---|---|
| **modifié** | refusé — `Your local changes to the following files would be overwritten by merge` |
| **propre** | **fast-forward accepté, et le fichier est SUPPRIMÉ du disque** (`delete mode 100644`) |

Le dé-suivi doit donc rester **dans le checkout live** : c'est le seul endroit où le
`rm --cached` retire l'entrée d'index sans que rien ne retire le fichier. Écrire cette
raison dans le skill fait partie de la correction — sans elle, le prochain lecteur
refera le raisonnement et prendra la mauvaise branche.

## Correction attendue

### C1 — une pré-assertion, avant toute écriture

La séquence gagne une ligne 0 : l'index du checkout live doit être **vierge**. Même
instrument que l'assertion existante, joué une fois de plus, **avant**. Il détecte le
voisin dans l'état où rien n'a encore bougé.

Mesuré au banc (2026-08-25) : voisin ayant stagé `backlog.json`, la pré-assertion rend
`M<TAB>backlog.json` et `git ls-files -- settings.json` est intact — la détection a eu
lieu sans aucune écriture.

### C2 — une issue de secours nommée, et une seule

⚠️ **Amendée par [[SKILL-74]] (arbitrage du 2026-08-25)** — cette issue de secours
est **retirée** : `git reset -- <chemin>` n'est plus un geste autorisé dans
`commands/sdd-run-ticket.md`. L'arbitrage a jugé qu'elle rouvrait une exception dans
l'interdit `reset` du régime live, et qu'« un interdit avec une exception se négocie
ensuite » (specs/skill-66.md § D3, qui consigne le geste comme examiné et écarté). Le
paragraphe ci-dessous n'est pas réécrit : il reste ce que ce ticket avait décidé et
mesuré à sa date — voir specs/skill-66.md § D3 pour la doctrine en vigueur.

Si l'assertion post-`rm` échoue malgré C1 (course), **`git reset -- <chemin>` est le
seul geste autorisé**, suivi d'un arrêt. Ce n'est pas une réouverture de `reset` : la
forme **à pathspec** est bornée par git lui-même.

Mesuré au banc (2026-08-25), voisin présent dans l'index :

| Constat | Mesure |
|---|---|
| le `D` du dé-suivi disparaît de l'index | ✅ |
| l'entrée stagée du **voisin survit** | ✅ `M<TAB>backlog.json` toujours là |
| le fichier de travail est intact | ✅ blob identique avant/après |
| `HEAD` ne bouge pas | ✅ |
| l'issue peut-elle escalader ? | ❌ `git reset --hard -- <chemin>` → `fatal: Cannot do hard reset with paths`, exit 128 |

C'est git, et non la prose du skill, qui empêche cette forme de devenir destructrice —
c'est ce qui rend l'exception tenable.

### C3 — l'interdit général reste entier

⛔ Aucun assouplissement de `reset` / `checkout` / `stash` ailleurs, et aucune
réouverture de `--only` (D1 de SKILL-66 reste intact, sans réserve). L'exception porte
sur **une forme** (`reset -- <chemin>`), pour **un usage** (défaire le `rm --cached`
de la ligne 1), dans **une séquence** (celle-ci).

### C4 — la séquence finale

⚠️ **Amendée par [[SKILL-74]] (arbitrage du 2026-08-25)** — la ligne « échec ici →
`git -C "$MAIN" reset -- <chemin>` » ci-dessous n'est **plus** la séquence en
vigueur : SKILL-74 retire cette issue de secours (cf. l'amendement de C2
ci-dessus). Sur un échec de la ligne 2, l'opérateur s'arrête **sans** ce geste —
voir specs/skill-66.md § D3 pour la séquence et les deux fenêtres résiduelles
qu'elle documente désormais. Le bloc ci-dessous n'est pas réécrit : il reste la
séquence que ce ticket avait mesurée et livrée à sa date.

```
# 0. l'index du checkout live doit être VIERGE — sinon un voisin travaille : STOP, rien n'a bougé
git -C "$MAIN" diff --cached --name-status        # DOIT rendre vide
# 1. la seule mutation d'index du geste
git -C "$MAIN" rm --cached <chemin>
# 2. constat bloquant : EXACTEMENT une ligne, D + TABULATION + <chemin>
git -C "$MAIN" diff --cached --name-status
#    échec ici → git -C "$MAIN" reset -- <chemin>   (seule forme autorisée), puis STOP
# 3. commit d'index, sans pathspec
git -C "$MAIN" commit -m "…"
```

### C5 — la fenêtre résiduelle est assumée, et écrite

⚠️ Il reste une fenêtre entre l'assertion 2 et le commit 3 : un voisin qui stage
exactement là verrait son travail embarqué dans le commit nu. **Aucune assertion ne
peut la fermer** — et ce ticket ne prétend pas le faire. Le texte doit dire que ce cas
résiduel est **visible** (le commit montre le fichier de trop, avant tout push) et se
traite par les moyens ordinaires, là où le défaut du § Symptôme laissait l'opérateur
**bloqué**. On passe d'un défaut sans issue à un défaut observable ; c'est le gain, et
il ne doit pas être annoncé comme davantage.

⛔ Un relecteur qui remonterait cette fenêtre comme un défaut du ticket lira ici
qu'elle est **arbitrée**, pas oubliée.

## Portée

| Fichier | Geste |
|---|---|
| `commands/sdd-run-ticket.md` (§ Règles strictes, bullet « Exception au `--only` ») | C1, C2, C4, C5 — la ligne 0, l'issue de secours bornée, la fenêtre résiduelle, et la raison pour laquelle le geste reste dans le checkout live (§ Cause racine) |
| `__tests__/desuivi-only-exception-coherence.test.js` | les tests de forme ci-dessous, **ajoutés au fichier existant** |
| `__tests__/skill-size-ceiling-coherence.test.js` | re-mesure de `PLAFOND_SKILL` — franchissement légitime (D8), le ticket AJOUTE une prescription |

⚠️ **Ne pas créer un second fichier de test.** Le fichier de SKILL-66 existe et porte
déjà cette famille ; et la convention du dépôt (SKILL-65, D2) veut que tout fichier de
test matche `__tests__/**/*-coherence.test.{js,ts}` — un nom hors convention sort du
filet joué par `/send`, et un test dédié l'attrape.

## Hors-scope

- **Fermer la fenêtre résiduelle** entre l'assertion 2 et le commit 3 — C5 : elle est
  arbitrée comme acceptable, pas oubliée. La rouvrir demande un incident, pas une
  intuition.
- **Assouplir `--only`** — D1 de SKILL-66 reste entier, sans réserve.
- **Assouplir `reset` / `checkout` / `stash` ailleurs** que la forme et l'usage de C2.
- **Un garde-fou exécutable** (un script qui refuserait un commit nu hors dé-suivi) :
  la prescription reste textuelle, comme le reste du régime live.
- **Déplacer le dé-suivi hors du checkout live** — mesuré destructeur (§ Cause racine).
- **Généraliser la pré-assertion à tous les commits** du régime live : charge sur
  chaque hook pour un bénéfice non mesuré.

## Tests

Tests de forme sur le texte de `commands/sdd-run-ticket.md`, ajoutés au fichier
existant. Chacun est annoncé avec sa **mutation-témoin** — ce qu'on retire ou
affaiblit dans le skill pour le faire rougir ; le témoin est **rejoué**, pas supposé.

1. La pré-assertion existe et son critère est **« vide »** : le bullet de l'exception
   contient un `git diff --cached --name-status` dont le texte dit qu'il doit rendre
   vide. **Rouge avant.**
2. La pré-assertion est **ANTÉRIEURE** au `git rm --cached` dans le texte — un test
   d'**ordre**, pas de présence : l'index de la première occurrence de l'assertion est
   inférieur à celui du `rm --cached`. Témoin : déplacer la ligne 0 après la ligne 1
   doit rougir. **Rouge avant.**
3. ⚠️ **Amendé par [[SKILL-74]] (arbitrage du 2026-08-25)** — ce test n'est plus dans
   la suite : SKILL-74 retire l'issue de secours qu'il verrouillait (`reset -- <chemin>`
   comme « seul geste autorisé »), cf. l'amendement de C2. Ce point n'est pas réécrit :
   il reste ce que ce ticket exigeait à sa date. L'énoncé original : « L'issue de
   secours est nommée **et bornée** : le texte contient `reset -- ` avec son chemin, et
   énonce qu'elle est la **seule** forme autorisée. **Rouge avant.** »
4. L'issue de secours n'ouvre pas `reset` en général : le texte ne présente jamais
   `reset` nu ni `--hard` comme une option. Témoin : ajouter « un `git reset` suffit à
   nettoyer » doit rougir.
5. **Non-régression** — l'interdit `reset` / `checkout` / `stash` du bullet « Ne jamais
   écrire dans un checkout live » est **toujours présent et non affaibli**. Témoin :
   retirer `reset` de cette liste doit rougir. **Vert avant et après.**
6. **Non-régression** — les quatre tests de SKILL-66 (exception bornée au dé-suivi,
   assertion bloquante, format `D<TAB><chemin>`, pas de licence « commit nu ») restent
   **verts avant et après**.

## Vérification

1. Les tests 1, 2 et 3 sont **rouges avant** l'édition du skill ; les tests 5 et 6 sont
   **verts avant et après** (ils verrouillent ce qui ne doit pas bouger).
2. Chaque mutation-témoin annoncée au § Tests est **réellement rejouée** et sa rougeur
   constatée — pas décrite en commentaire sans avoir été jouée.
3. Les mesures de C1 et C2 sont **rejouées au banc d'essai** sur un dépôt jetable, en
   lecture seule vis-à-vis de tout dépôt réel, et **rendues dans le message de commit** :
   pré-assertion qui détecte un voisin sans écrire · `reset -- <chemin>` qui laisse
   l'entrée du voisin, le fichier de travail et `HEAD` intacts · `reset --hard --
   <chemin>` qui échoue en 128.
4. `PLAFOND_SKILL` est **re-mesuré** sur le fichier réel (jamais estimé), avec sa raison
   en commentaire.
5. ⚠️ **Aucun fichier de `~/.claude` n'est dé-suivi par ce ticket** — il écrit une
   prescription, il ne l'exécute pas. `git -C ~/.claude ls-files` inchangé avant/après.
6. Le diff ne contient **aucun** fichier hors du § Portée.
7. La suite entière est verte.
